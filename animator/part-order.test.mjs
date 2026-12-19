import test from 'node:test'
import assert from 'node:assert/strict'
import {generate} from './ai-server.mjs'
import {redraw} from './redraw.mjs'
test('motion atlas gets paint order independent of parent-first rig order',async()=>{
  const plan={parts:[{name:'Coat',parent:-1,depth:1},{name:'Boot',parent:0,depth:0}]}
  const send=async req=>{assert.match(req.instructions,/back to front.*Boot.*Coat/i);throw Error('verified atlas')}
  await assert.rejects(redraw({},send,null,()=>{},{plan}),/verified atlas/)
  plan.parts[1].depth=1
  await assert.rejects(redraw({},send,null,()=>{},{plan}),/Invalid drawing depth/)
})
import {chromium} from 'playwright'
import {readFile} from 'node:fs/promises'
const png='data:image/png;base64,AAAA'
const body={prompt:'',reference:png,masks:png,parts:[{},{}],sheet:png,grid:2}
const layers=[{id:1,name:'Boot',covers:[]},{id:0,name:'Coat',covers:[1]}]
const run=(route,data=body)=>generate(route,data,async r=>({model:r.model,image:png,text:JSON.stringify({layers:[...layers].reverse()})}))
test('labeler sorts shuffled mask ids behind the coat',async()=>{
  assert.deepEqual((await run('labels')).layers,layers)
})
test('retired mask and fill endpoints cannot send a request',async()=>{
 for(const route of ['parts','complete'])await assert.rejects(run(route),/Use redraw/)
})
test('still-only plans receive the reference once and generate rear pieces first',async()=>{
 const plan={parts:[{name:'Coat',parent:-1,depth:1},{name:'Boot',parent:0,depth:0}]}
 await assert.rejects(redraw({reference:png},async r=>{
   assert.deepEqual(r.images,[png])
   if(r.name==='motion_parts'){
     assert.match(r.instructions,/boots.*behind.*coat/i)
     assert.doesNotMatch(r.instructions,/Image 2/)
     return {text:JSON.stringify(plan)}
   }
   assert.match(r.instructions,/row-major order.*1,"Boot".*2,"Coat"/)
   throw Error('checked')
 },null,()=>{}),/checked/)
})
test('boot extends under coat at original scale, never into an unrelated foreground prop',async()=>{
  const browser=await chromium.launch({channel:'chrome'})
  try{
    const page=await browser.newPage()
    const code=await readFile(new URL('./ai.js',import.meta.url),'utf8')
    await page.addScriptTag({content:'const W=24,H=24;function surface(w=W,h=H){return Object.assign(document.createElement("canvas"),{width:w,height:h})} function bounds(){}\n'+code.slice(code.indexOf('function partSheet('),code.indexOf('let artProgress='))})
    const pixels=await page.evaluate(()=>{
      const parts=['red','blue','green'].map((color,id)=>{
        const img=surface(),g=img.getContext('2d'),y=[9,12,8][id]
        g.fillStyle=color;g.fillRect(6,y,12,id===2?1:3)
        return {img,box:{x:6,y,w:12,h:id===2?1:3}}
      })
      const sheet=partSheet(parts),image=surface(640,640),g=image.getContext('2d')
      for(const {cell:{u,v,s}} of parts){g.fillStyle='blue';g.fillRect(u-6*s,v-6*s,12*s,8*s)}
      const result=completeArtwork(parts,sheet,image,[{id:1,name:'Boot',covers:[]},{id:0,name:'Coat',covers:[1]},{id:2,name:'Prop',covers:[]}])
      const ctx=result[0].img.getContext('2d')
      return [8,9,11,13].map(y=>ctx.getImageData(10,y,1,1).data[3])
    })
    assert.deepEqual(pixels,[0,255,255,255])
  }finally{await browser.close()}
})
