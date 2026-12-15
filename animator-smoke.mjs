import launchTest from "./run-tests.cjs";
if(!process.env.STUDIO_TEST_RUN)process.exit(launchTest(["animator-smoke.mjs"])?0:1);
import {chromium} from "playwright"
import assert from "node:assert/strict"
const b=await chromium.launch({channel:"chrome"})
try {
 const t=await b.newPage({serviceWorkers:"block"}),errors=[]
 await t.route("**/*",r=>r.request().method()==="GET"?r.continue():r.abort())
 await t.route("**/explorer",r=>r.fulfill({json:{items:[]}}))
 t.on("pageerror",e=>{errors.push(e.message);console.error(e.stack.slice(0,330))})
 t.on("console",m=>{if(m.type()==="error")console.error(m.text().slice(0,220))})
 t.setDefaultTimeout(4400)
 await t.route('**/animator/native.js',async route=>{
   const response=await route.fetch()
   const script=(await response.text()).replace("return {persist, pause()",`host.historyCheck=()=>[undo.length,redo.length];host.editCheck=()=>{snapshot();bones[0].x+=1};
    host.progressCheck=title=>artTask(title,['First','Second'],async stage=>{await new Promise(done=>host.advance=done);stage(1);await new Promise(done=>host.finish=done)},()=>{})
    return {persist, pause()`)
   await route.fulfill({response,body:script})
 })
 if(process.env.TEST_NATIVE){
  const {handle}=await import('./animator/mount.mjs')
  await t.route('**/animator/native.js',route=>handle({url:'/native.js',method:'GET'},{writeHead(){},end(body){return route.fulfill({body,contentType:'text/javascript'})}}))
 }
 let state={games:[{name:"Animation QA",style:{refs:[]},items:[],forms:[{castMode:true},{},{},{}]}],current:0,profiles:[],trash:[]}
 await t.route('**/state',async r=>{
   if(r.request().method()==='POST'){state=r.request().postDataJSON();return r.fulfill({body:'ok'})}
   return r.fulfill({json:state})
 })
 await t.goto('http://127.0.0.1:4376/#entities')
 const click=name=>t.getByRole('button',{name,exact:true}).first().click()
 await t.getByText("Lock your art style first").waitFor()
 assert.equal(await t.locator('#entityShelf').count(),0)
 await t.evaluate(async()=>{
   p.items.push({name:"Rejected study",id:"study",approved:true,kind:1,image:"sample.png",prompt:{style_version:"draft"}})
   p.lock={...p.style};p.rev=1;p.editing=false;save();await pending;draw()
 })
 assert.equal(await t.evaluate(async()=> (await projectArt(p)).length),0)
 await click('New entity');await click('New animation')
 await t.getByText('Approve artwork first.').waitFor()
 await t.evaluate(()=>{dlg.close();openMotion({id:crypto.randomUUID(),name:'QA',template:true})})
 await t.locator('#stage').waitFor()
 const canvas=t.locator('#stage canvas').first()
 await t.waitForTimeout(300)
 await t.route('**/animator/api/**',r=>r.fulfill({json:{ok:true}}))

 const before=await canvas.evaluate(c=>c.toDataURL())
 await t.locator('#play').click()
 await t.waitForTimeout(405)
 assert.ok(await canvas.evaluate(c=>c.toDataURL())!==before)
 if(!process.env.TEST_NATIVE){
   await t.evaluate(()=>{activeMotion.host.editCheck();document.activeElement?.blur()})
   await t.keyboard.press('Control+z')
   assert.deepEqual(await t.evaluate(()=>activeMotion.host.historyCheck()),[0,1])
   await t.keyboard.press('Control+y')
   assert.deepEqual(await t.evaluate(()=>activeMotion.host.historyCheck()),[1,0])
   for(const title of ['Preparing artwork','Generate rig']){
     await t.evaluate(title=>{activeMotion.host.progressCheck(title)},title)
     await click('Minimize')
     await t.waitForFunction(()=>!!activeMotion.host.advance)
     await t.evaluate(()=>activeMotion.host.advance())
     await t.locator('#artProgressPill').filter({hasText:'2/2'}).click()
     assert.equal(await t.locator('#aiReview').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 255, 255)')
     await click('Minimize')
     await t.evaluate(()=>{activeMotion.host.finish();delete activeMotion.host.advance})
     await t.locator('#artProgressPill').waitFor({state:'detached'})
   }
 }
 if(!process.env.TEST_NATIVE){
   const model='gpt-6.3-astra'
   let firstId,starts=0
   await t.route('**/animator/api/status',r=>r.fulfill({json:{provider:'Codex',ready:true,model}}))
   await t.route('**/animator/api/job',r=>{
     const {id,route}=r.request().postDataJSON()
     if(!firstId){firstId=id;return r.fulfill({json:{status:'Running',stage:2}})}
     assert.equal(firstId,id)
     const result=route==='motion'?{model,motion:{name:'QA attack',tracks:[{bone:0,curve:'linear',keys:[{frame:0,x:0,y:0,rotation:0},{frame:45,x:2,y:1,rotation:1}]}]}}:{model,review:{verdict:'pass',summary:'ok',issues:[]}}
     return r.fulfill({json:{status:'Complete',result}})
   })
   await click('✦ Generate with GPT-6.3 Astra')
   await t.locator('#aiReview textarea').fill('QA attack')
   await click('Generate animation')
   await t.getByText(/Step 3 of 7/).waitFor()
   await t.reload()
   await t.locator('.entityTile').first().click()
   await click('Open final review')
   await click('Approve and add clip')
   await t.locator('#aiReview').waitFor({state:'hidden'})
   await t.reload()
   await t.locator('.entityTile').first().click()
   await t.getByRole('option',{name:'QA attack'}).first().waitFor({state:'attached'})
 }
 const down=t.waitForEvent("download")
 await t.locator("#export").click()
 assert.match((await down).suggestedFilename(),/zip$/i)
 await t.locator('main > header button').first().click()
 await t.locator('.entityTile').first().waitFor()
 await t.reload()
 await t.locator('.entityTile').first().click()
 await t.locator('#stage').waitFor()
 await click('Art style')
 await click('Entities')
 await click('Move to Trash')
 await t.locator('.sidebarFooter button').first().click()
 await click('Restore')
 await t.locator('.entityTile').first().click()
 await t.locator('#stage').waitFor()
 await click('Entities')
 await click('Move to Trash')
 await t.locator('.sidebarFooter button').first().click()
 await click('Empty Trash')
 await click('Delete permanently')
 await t.locator('dialog[open]').waitFor({state:'hidden'})
 assert.equal(await t.evaluate(async()=> (await rigRecords(p)).length),0)
 await t.evaluate(()=>{
   p.items.push({name:"Swordsman",id:"source",image:"sample.png",approved:true,kind:1,prompt:{direction:"Swordsman",style_version:1}})
   organize(p);entityKind="All";go(1)
 })
 await t.evaluate(()=>openDetail(p.items.findIndex(x=>x.id==='source')))
 await click("Animate")
 await t.getByRole("heading",{name:"Motion · Swordsman"}).waitFor()
 await t.evaluate(()=>{dlg.close();openMotion({id:crypto.randomUUID(),name:"Swordsman",source:itemSource(getParent())})})
 await t.getByText("Fit template · Humanoid").waitFor()
 await t.locator('.crumbs').getByRole('button',{name:'Animations',exact:true}).click()
 await t.locator('#unitAnimations .entityTile').click()
 await t.locator('.crumbs').getByRole('button',{name:'Swordsman',exact:true}).click()
 await click("Animate")
 await t.locator('#unitAnimations .entityTile').click()
 await t.getByText("Fit template · Humanoid").waitFor()
 assert.deepEqual(await t.evaluate(async()=> (await rigRecords(p)).map(x=>x.source.id)),["source"])
 await t.locator('.crumbs').getByRole('button',{name:'Character',exact:true}).click()
 await t.locator('.roster').getByText('Swordsman').waitFor()
 await click("Entities")
 assert.equal(await t.locator("#entityShelf article").count(),0)
 await t.locator("#entityShelf .entityTile").click()
 await t.locator(".roster button").first().click()
 await click("Animations")
 await t.locator("#unitAnimations .entityTile").waitFor()
 assert.equal(await t.locator("iframe").count(),0)
 assert.deepEqual(errors,[])
 console.log("Native character, preview, export, save, reload and shared Trash passed")
}catch(e){for(const p of b.contexts().flatMap(c=>c.pages()))await p.screenshot({path:process.env.STUDIO_TEST_RUN+"/failure.png"}).catch(()=>{});throw e}finally{await b.close()}


