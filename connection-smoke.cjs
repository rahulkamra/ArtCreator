const launchTest=require("./run-tests.cjs");
if(!process.env.STUDIO_TEST_RUN)process.exit(launchTest(["connection-smoke.cjs"])?0:1);
const assert=require("node:assert/strict"),fs=require("node:fs"),{chromium}=require("playwright");
delete process.env.RESEARCH_TOKEN;
 if(fs.existsSync(".local/atlas.json"))process.env.RESEARCH_ENDPOINT=JSON.parse(fs.readFileSync(".local/atlas.json")).url;
 process.chdir(process.env.STUDIO_TEST_RUN);
 fs.mkdirSync("uploads",{recursive:true});
 const research=require("./research-client");
(async()=>{
 const base=research.base+"/v1/";
 const headers={};
 assert.equal((await fetch(base+"games")).status,200);
 for(const endpoint of ["state","folder","blue","generate","upload","prepare"])assert.equal((await fetch(base+endpoint,{headers,method:"POST"})).status,404);
 await research.handshake(true);
 const games=await research.games();
 assert(games.length>0);
 const r=await fetch(base+"games",{headers});
 assert.equal((await fetch(base+"games",{headers:{...headers,"If-None-Match":r.headers.get("etag")}})).status,304);
 const g=games.find(g=>g.designReady);
 assert((await research.design(g.key)).profiles.length);
 console.log("Public read access, restricted routes, API/DNA, catalog and cache OK");
 const b=await chromium.launch({channel:"chrome"});
 try{
 for(const port of [4376,4377]){
  const page=await b.newPage({serviceWorkers:"block"});
  await page.route("**/*",r=>{
   const req=r.request();
   if(req.method()==="POST"&&["/prepare","/generate","/plan","/upload","/state","/provider-login","/atlas-settings"].includes(new URL(req.url()).pathname))return r.abort();
   return r.continue();
  });
  page.setDefaultTimeout(13000);
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.goto("http://127.0.0.1:"+port);
  await page.getByText("Settings",{exact:true}).click();
  await page.waitForSelector("#reasoner");
  console.log(port,(await page.innerText("dialog")).split("\n").slice(3,8));
  await page.keyboard.press("Escape");
  if(port===4376){
   await page.evaluate(()=>openPlayground(0));await page.waitForSelector("#playStyle");
   await page.evaluate(()=>showCompare());await page.getByText("Swap sides",{exact:true}).waitFor();
   await page.evaluate(()=>openProfiles(2,"preview"));await page.waitForSelector("#labSource");
   const results=JSON.parse(await research.forward("explorer",{q:"horse",offset:0,tags:[],type:"Animations"}));
   const x=results.items.find(x=>x.rig&&x.clips?.length);
   const clip=JSON.parse(await research.forward("rigs",{key:x.key,id:x.rig,clip:0}));
   for(const f of clip.atlasFiles||[])await research.asset(f);
   console.log("Playground, compare, preview and motion OK");
  }else{
   await page.evaluate(()=>openProfiles(2,"characters"));
   await page.locator(".researchTabs").waitFor();
   await page.evaluate(()=>openExplorer());
   await page.waitForFunction(()=>document.querySelector("#findResults img"));
   console.log(await page.innerText("#findStatus"));
  }
  assert.deepEqual(errors,[]);
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
