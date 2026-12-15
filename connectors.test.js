const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path");
const {EventEmitter}=require("node:events");
test("Atlas testing is live, saves only valid catalogs and persists across restarts",async t=>{
 const cwd=process.cwd(),tmp=fs.mkdtempSync(path.join(os.tmpdir(),"atlas-check-"));
 const key=require.resolve("./research-client");
 const old=process.env.RESEARCH_TOKEN;
 process.chdir(tmp);
 process.env.RESEARCH_TOKEN="fake-private-test-key";
 t.after(()=>{process.chdir(cwd);if(old===undefined)delete process.env.RESEARCH_TOKEN;else process.env.RESEARCH_TOKEN=old;delete require.cache[key];fs.rmSync(tmp,{recursive:true,force:true})});
 const axes=require("node:crypto").createHash("sha256").update(JSON.stringify(require("./public/rubric").axes)).digest("hex");
 let dna=1,broken=false;
 t.mock.method(global,"fetch",async (url,opts)=>{
  assert(!opts.headers.authorization.includes(process.env.RESEARCH_TOKEN));
  assert.equal(opts.redirect,"error");
  return Response.json(url.endsWith("handshake")?{dna,axes,api:1}:broken?{}:[{key:"game-test",title:"Test"}]);
 });
 const client=require("./research-client"),original=client.base;
 const url="https://atlas.example.test/v1/";
 await client.configure({url});
 assert.equal(client.base,original);
 assert(!fs.existsSync(".local/atlas.json"));
 await assert.rejects(client.configure({url:"http://example.test",save:true}),/HTTPS/);
 dna=2;await assert.rejects(client.configure({url,save:true}),/Incompatible/);
 dna=1;broken=true;await assert.rejects(client.configure({url,save:true}),/catalog/);
 assert.equal(client.base,original);
 broken=false;await client.configure({url,save:true});
 assert.equal(client.base,"https://atlas.example.test");
 delete require.cache[key];
 assert.equal(require("./research-client").base,client.base);
});
test("Connect uses subscription login commands and never launches arbitrary providers",async t=>{
 const cp=require("node:child_process"),calls=[];
 t.mock.method(cp,"spawn",(file,args,options)=>{
  calls.push(args);
  const child=new EventEmitter();
  process.nextTick(()=>{child.emit("spawn");child.emit("close",0)});
  return child;
 });
 for(const mod of ["./providers"]){
 const provider=require(mod);
 await assert.rejects(provider.connect("other"),/Unknown/);
 t.mock.method(fs,"existsSync",()=>true);
 t.mock.method(require("./codex-path"),"resolveCli",()=>"codex.exe");
 await provider.connect("codex");await provider.connect("claude");
 assert.deepEqual(calls,[["login"],["auth","login","--claudeai"]]);
 }
});
