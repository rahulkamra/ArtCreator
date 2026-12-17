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
test('part creator teaches garment depth during both split and label',async()=>{
  for(const route of ['parts','labels']){
    await generate(route,body,async r=>{
      assert.match(r.instructions,/boots.*behind.*coat/i)
      return {model:r.model,image:png,text:JSON.stringify({layers})}
    })
  }
})
test('fill knows sheet cells independently of back-to-front order',async()=>{
  await generate('complete',{...body,layers},async r=>{
    assert.match(r.instructions,/cell 2.*Boot.*behind.*cell 1.*Coat/i)
    return {model:r.model,image:png}
  })
})
test('inverted cover order stops before sending artwork',async()=>{
  await assert.rejects(run('complete',{...body,layers:[...layers].reverse()}),/depth/i)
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
