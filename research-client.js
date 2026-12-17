const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto");
const config=".local/atlas.json";
const local="http://127.0.0.1:4378";
function normalize(raw){
 let url;
 try{url=new URL(raw.trim())}catch{throw Error("Enter the full Atlas URL including https:// or http://.")}
 if(url.hostname==="localhost")url.hostname="127.0.0.1";
 if(url.username||url.password||url.search||url.hash||!url.hostname||
   (url.protocol!=="https:"&&!(url.protocol==="http:"&&url.hostname==="127.0.0.1")))
   throw Error("Use HTTPS or local HTTP. Omit credentials, query and fragment.");
 return url.href.replace(/\/+$/,"").replace(/\/v1$/,"");
}
function sameTunnel(base,latest){
 return /^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(base)&&base===latest.trim()
}
let loopback
function nearby(base){
 if(base===local)return
 try{
  const latest=fs.readFileSync('../GameResearch/.local/atlas-public-url.txt','utf8')
  if(sameTunnel(base,latest))return loopback??=client(local)
 }catch{}
}
function client(base){
const axes=crypto.createHash("sha256").update(JSON.stringify(require("./public/rubric").axes)).digest("hex");
const cache=".cache/"+crypto.createHash("sha256").update(base+axes).digest("hex").slice(0,20);
fs.mkdirSync(cache,{recursive:true});
const media=/^uploads\/[a-f0-9-]+\.(png|jpg|webp)$/;
let checked=0;
async function call(route,options={},timeout=8000){
 const token=process.env.RESEARCH_TOKEN||(fs.existsSync(".local/key")?fs.readFileSync(".local/key","utf8").trim():"");
 const stamp=Date.now()+"."+crypto.randomUUID();
 const digest=crypto.createHash("sha256").update(options.body||"").digest("hex");
 const signed=token&&crypto.createHmac("sha256",token).update([stamp,options.method||"GET","/v1/"+route,digest].join("|")).digest("hex");
 const r=await fetch(base+"/v1/"+route,{...options,signal:AbortSignal.timeout(timeout),redirect:"error",headers:{...options.headers,...(signed?{authorization:"Atlas "+stamp+"."+digest+"."+signed}:{})}});
 if(!r.ok&&r.status!==304)throw Error("Research HTTP "+r.status);
 return r;
}
async function handshake(force=false){
 if(!force&&Date.now()-checked<30000)return;
 const v=await (await call("handshake",{},7500)).json();
 if(v.api!==1||v.dna!==1||v.axes!==axes)throw Error("Incompatible research API, Design DNA or axes");
 checked=Date.now();
}
const active=new Map();
function once(key,fn){
 if(!active.has(key))active.set(key,fn().finally(()=>active.delete(key)));
 return active.get(key);
}
function put(name,bytes){
 const tmp=name+"."+crypto.randomUUID()+".tmp";
 fs.writeFileSync(tmp,bytes);fs.renameSync(tmp,name);
}
function get(route){
 return once(route,async()=>{
 const name=cache+"/"+route.replace("/","-")+".json";
 const prev=fs.existsSync(name)?JSON.parse(fs.readFileSync(name,"utf8")):null;
 try{
  await handshake();
  const r=await call(route,{headers:prev?{"If-None-Match":prev.etag}:{}},30000);
  if(r.status===304)return prev.data;
  const data=await r.json();
  put(name,JSON.stringify({etag:r.headers.get("etag"),data}));return data;
 }catch(e){
   if(prev&&(e.name==="TimeoutError"||e.message==="fetch failed"))return prev.data;
   throw e;
 }
 });
}
function asset(file){
 if(!media.test(file))throw Error("Invalid research asset");
 return once(file,async()=>{
  if(fs.existsSync(file))return;
  const peer=nearby(base);if(peer)try{return await peer.asset(file)}catch{}
  await handshake();
  const r=await call(file,{},30000);
  if(!r.headers.get("content-type")?.startsWith("image/"))throw Error("Invalid research media");
  put(file,Buffer.from(await r.arrayBuffer()));
 });
}
async function design(key,images=false){
 if(!/^game-[a-z0-9-]{1,100}$/.test(key))throw Error("Invalid research key");
 const {catalog,dna}=await get("design/"+key);
 if(!catalog){if(images)throw Error("This game has no Design DNA catalog. Run character analysis in Game Research.");return null;}
 const root=path.join(require("./profiles").folder(key),"research","design");
 fs.mkdirSync(root,{recursive:true});
 for(const [file,kinds] of Object.entries(dna)){
   if(!media.test("uploads/"+file))continue;
   for(const kind of ["precision","geometry","visual"])if(kinds[kind]){
     const dir=path.join(root,"identity-v1",kind);
     fs.mkdirSync(dir,{recursive:true});
     const dest=path.join(dir,file+".json"),bytes=JSON.stringify(kinds[kind]);
     if(!fs.existsSync(dest)||fs.readFileSync(dest,"utf8")!==bytes)put(dest,bytes);
   }
 }
 put(path.join(root,"catalog.json"),JSON.stringify(catalog));
 if(images){
  const files=catalog.profiles.map(x=>x.file);
  await Promise.all(Array.from({length:6},async()=>{while(files.length)await asset(files.pop())}));
 }
 return catalog;
}
const recent=new Map()
async function forward(route,data){
 if(route!=="rigs"||!data.id||data.scan)return send(route,data)
 const key=JSON.stringify(data),hit=recent.get(key)
 if(hit&&Date.now()-hit.time<60000)return hit.body
 return once("clip:"+key,async()=>{
   const peer=nearby(base)
   let body
   if(peer)try{body=await peer.forward(route,data)}catch{}
   body??=await send(route,data)
   if(body.length<12000000){
     recent.delete(key)
     if(recent.size>=4)recent.delete(recent.keys().next().value)
     recent.set(key,{time:Date.now(),body})
   }
   return body
 })
}
async function send(route,data){
 await handshake();
 return (await call(route,{method:"POST",body:JSON.stringify(data)},120000)).text();
}
const api={handshake,asset,design,forward,base,games:()=>get("games"),live:async()=>{await handshake(true);const rows=await (await call("games")).json();if(!Array.isArray(rows)||rows.some(g=>!g.key||!g.title))throw Error("Invalid Atlas catalog");return rows}};

api.report=key=>{const f=cache+"/games.json";return fs.existsSync(f)?JSON.parse(fs.readFileSync(f)).data.find(g=>g.key===key)?.report:undefined};

 return api;
}
let current=client(normalize(fs.existsSync(config)?JSON.parse(fs.readFileSync(config)).url:process.env.RESEARCH_ENDPOINT||local));
async function configure({url,save}){
 const base=normalize(url),candidate=client(base);
 let rows;
 try{rows=await candidate.live()}
 catch(e){throw Error(e.message==="fetch failed"?"Cannot reach Atlas. Check the address and server.":e.message.includes("401")?"Atlas rejected the pairing key.":e.message)}
 if(save===true){
   fs.mkdirSync(".local",{recursive:true});
   fs.writeFileSync(config+".tmp",JSON.stringify({url:base}));
   fs.renameSync(config+".tmp",config);
   current=candidate;
 }
 return {url:base,count:rows.length,profiles:save===true?rows:undefined};
}
module.exports=new Proxy({configure,sameTunnel},{get:(target,key)=>target[key]??current[key]});
