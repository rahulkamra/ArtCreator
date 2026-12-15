const launchTest=require("./run-tests.cjs");
if(!process.env.STUDIO_TEST_RUN)process.exit(launchTest(["workspace-smoke.cjs"])?0:1);
const fs=require("node:fs"),os=require("node:os"),path=require("node:path"),assert=require("node:assert/strict");
const {chromium}=require("playwright");
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"studio-save-"));
 const port=24376,url="http://127.0.0.1:"+port;
 const browser=await chromium.launch({channel:"chrome"});
 let child;
 try{
  fs.writeFileSync(path.join(dir,"server.js"),fs.readFileSync("server.js","utf8").replaceAll("4376",String(port)));
  fs.writeFileSync(path.join(dir,"research-client.js"),"module.exports={games:async()=>[]}");
  fs.mkdirSync(path.join(dir,"public"));
  for(const name of fs.readdirSync("public").filter(n=>/\.(js|html|css)$/.test(n)))fs.copyFileSync("public/"+name,path.join(dir,"public",name));
  fs.cpSync("public/examples",path.join(dir,"public/examples"),{recursive:true});
  child=require("node:child_process").spawn(process.execPath,["server.js"],{cwd:dir,env:{...process.env,NODE_PATH:path.resolve("node_modules")},windowsHide:true});
  await new Promise((resolve,reject)=>{child.once("exit",reject);setTimeout(resolve,500)});
  const a=await browser.newPage(),b=await browser.newPage();
  for(const page of [a,b]){
   page.setDefaultTimeout(4000);
   await page.goto(url);
   await page.waitForSelector(".projectActions button");
  }
  await a.evaluate(async()=>{db.games.push(fresh("Test draft"));switchTo(db.games.length-1);await pending});
  let message="";
  b.on("dialog",async d=>{message=d.message();await d.dismiss()});
  await b.evaluate(async()=>{await save()});
  assert.match(message,/another tab/);
  await a.reload();
  await a.waitForSelector(".projectActions button");
  assert.equal(await a.evaluate(()=>p.name),"Test draft");
  console.log("Stale save blocked and new project retained after refresh");
  const errors=[];
  a.on("pageerror",e=>errors.push(e.message));
  await a.evaluate(async()=>{p.forms[0].castMode=true;await save();draw()});
  const labels=a.locator(".visualLabels");
  await labels.locator(":scope > summary").click();
  const families=labels.locator(".labelFamily");
  assert.equal(await families.count(),8);
  const images=await labels.locator(".labelPick img").evaluateAll(imgs=>imgs.map(x=>x.src));
  assert.equal(new Set(images).size,110);
  await a.evaluate(async sources=>{
   for(const src of sources){
    const image=new Image();image.src=src;await image.decode();
    if(image.width!==image.height||image.width<300)throw Error(src);
   }
  },images);
  await families.first().locator("summary").click();
  await a.getByRole("button",{name:"Preview Pixel art",exact:true}).click();
  await a.keyboard.press("ArrowRight");
  assert.equal(await a.locator(".labelViewer h3").textContent(),"Vector shapes");
  assert.equal(await a.evaluate(()=>p.forms[0].styleLabels?.length||0),0);
  await a.getByText("Select label",{exact:true}).click();
  await a.keyboard.press("Escape");
  await a.evaluate(()=>pending);
  await a.reload();
  await a.waitForSelector(".visualLabels");
  assert.equal(await a.locator('.labelPick[aria-label="Vector shapes"]').getAttribute("aria-pressed"),"true");
  await a.locator(".visualLabels > summary").click();
  await families.first().locator("summary").click();
  await a.locator('.labelPick[aria-label="Vector shapes"]').click();
  assert.deepEqual(await a.evaluate(async()=>{await pending;return p.forms[0].styleLabels}),[]);
  assert.deepEqual(errors,[]);
  await a.evaluate(()=>{
    const f=researchForm();
    f.catalog=["A","B"].map(title=>({title,use:true,labels:["Heroic","Gradient shading"],scores:{shading:70,steps:80}}));
    f.targets={shading:10};
    refreshLabels(f);
  });
  const flat=labels.locator('.labelPick[aria-label="Flat fills"]');
  await flat.locator("xpath=ancestor::details[1]/summary").click();
  assert.equal(await flat.getAttribute("aria-pressed"),"true");
  await flat.click();
  await a.evaluate(async()=>{await pending;const f=researchForm();f.targets.shading=80;refreshLabels(f)});
  assert.deepEqual(await a.evaluate(()=>labelState(researchForm()).labels.sort()),["Gradient shading","Heroic"]);
  await a.evaluate(()=>{const f=researchForm();f.targets.shading=10;refreshLabels(f)});
  assert.equal(await flat.getAttribute("aria-pressed"),"false");
  await flat.locator("..").locator(".labelAuto").click();
  assert.equal(await flat.getAttribute("aria-pressed"),"true");
  await a.evaluate(()=>pending);
  console.log("110 local examples, keyboard preview, selection, reload and deselection passed");
 }finally{
  await browser.close();
  if(child&&child.exitCode===null){child.kill();await new Promise(resolve=>child.once("exit",resolve))}
  if(!process.env.STUDIO_TEST_RUN)fs.rmSync(dir,{recursive:true,force:true});
 }
})().catch(e=>{console.error(e);process.exitCode=1});
