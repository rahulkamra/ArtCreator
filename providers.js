const fs=require("node:fs"),path=require("node:path"),os=require("node:os"),{execFile,spawn}=require("node:child_process");
const filename=".local/provider.json";
function choice(){return fs.existsSync(filename)?JSON.parse(fs.readFileSync(filename)).reasoning:"codex"}
const cli=process.env.CLAUDE_CODE_EXE||path.join(os.homedir(),".local","bin","claude.exe");
function env(){
 const e={...process.env};
 for(const k of Object.keys(e))if(/^(ANTHROPIC_|OPENAI_|RESEARCH_TOKEN|CODEX_API_KEY|CLAUDE_CODE_USE_)/.test(k))delete e[k];
 return e;
}
async function probe(file,args){
 try{
 const result=await require("node:util").promisify(execFile)(file,args,{windowsHide:true,timeout:6500,env:env()});
 return result.stdout+result.stderr;
 }catch(e){return e.stdout||""}
}
const logins=new Map();
async function connect(provider){
 if(!["codex","claude"].includes(provider))throw Error("Unknown sign-in provider");
 if(logins.has(provider))return {waiting:true};
 const claude=provider==="claude";
 const exe=claude?cli:require("./codex-path").resolveCli();
 if(!fs.existsSync(exe)&&process.platform==="win32")throw Error("Install "+(claude?"Claude Code":"Codex")+" first.");
 const args=claude?["auth","login","--claudeai"]:["login"];
 // The provider owns the interactive browser and terminal. Never relay OAuth output.
 return new Promise((resolve,reject)=>{
  const child=spawn(exe,args,{env:env(),windowsHide:false,detached:true,stdio:"ignore",timeout:300000});
  logins.set(provider,child);
  child.once("error",()=>{logins.delete(provider);reject(Error("Could not open provider sign-in."))});
  child.once("spawn",()=>resolve({waiting:true}));
  child.once("close",()=>logins.delete(provider));
 });
}


async function settings(data){
 const research=require("./research-client");
 const [login,auth,service]=await Promise.all([
  Promise.resolve().then(()=>probe(require("./codex-path").resolveCli(),["login","status"])).catch(()=>""),
  probe(cli,["auth","status","--json"]),
  research.handshake(true).then(()=>"Connected · API v1 · DNA v1").catch(e=>"Unavailable · "+e.message)
 ]);
 const connected=/logged in using chatgpt/i.test(login);
 let claude=false;
 try{claude=JSON.parse(auth).loggedIn===true}catch{}
 if(data.reasoning){
  if(!(data.reasoning==="codex"?connected:data.reasoning==="claude"&&claude))throw Error("Sign in to the selected provider first.");
  fs.mkdirSync(".local",{recursive:true});
  fs.writeFileSync(filename,JSON.stringify({reasoning:data.reasoning}));
 }
 return {signingIn:[...logins.keys()],reasoning:choice(),codex:connected,claude,claudeInstalled:fs.existsSync(cli),service,endpoint:research.base,higgsfield:fs.existsSync(".local/higgsfield-check")?fs.statSync(".local/higgsfield-check").mtime.toISOString():null};
}
async function reason(input,images=[],signal){
 const content=[{type:"text",text:input}];
 for(const file of images){
  const data=file.startsWith("data:image/")?Buffer.from(file.split(",")[1],"base64"):fs.readFileSync(file);
  content.push({type:"image",source:{type:"base64",media_type:data[0]===137?"image/png":data[0]===255?"image/jpeg":"image/webp",data:data.toString("base64")}});
 }
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"ArtReason-"));
 try{return await new Promise((resolve,reject)=>{
  const child=spawn(cli,["--print","--input-format","stream-json","--output-format","json","--tools","","--strict-mcp-config","--no-session-persistence","--setting-sources",""],{cwd:dir,env:env(),windowsHide:true,timeout:300000,signal});
  let output="";
  child.stdout.setEncoding("utf8").on("data",c=>output+=c);
  child.stderr.resume();child.on("error",reject);child.stdin.on("error",()=>{});
  child.on("close",code=>{
   try{
    const r=JSON.parse(output);
    if(code||r.is_error||!r.result)throw Error();
    resolve(r.result.trim().replace(/^\x60{3}json\s*([\s\S]+?)\x60{3}$/i,"$1"));
   }catch{reject(Error("Claude Code reasoning failed. Check login and subscription."))}
  });
  child.stdin.end(JSON.stringify({type:"user",message:{role:"user",content}})+"\n");
 })}finally{fs.rmSync(dir,{recursive:true,force:true})}
}
module.exports={choice,reason,settings,connect};
