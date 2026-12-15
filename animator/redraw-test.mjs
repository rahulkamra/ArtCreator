import {redraw} from './redraw.mjs'
import {generate} from './ai-server.mjs'
import sharp from 'sharp'
import assert from 'node:assert/strict'
const png=async svg=>'data:image/png;base64,'+(await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400">'+svg+'</svg>')).png().toBuffer()).toString('base64')
const art=await png('<circle cx="100" cy="100" r="80"/>')
const guide=await png('<circle cx="150" cy="150" r="50"/>')
const atlas=await png('<rect width="400" height="400" fill="magenta"/><circle cx="100" cy="100" r="80"/><circle cx="300" cy="100" r="80" fill="red"/>')
const body={reference:art,motionSheet:guide,motionGuide:{duration:1,clip:"Wave"},frames:30,loop:false,prompt:"Wave",duration:1}
const mock=async req=>{
 if(req.imageTask){assert.deepEqual(req.images,[art]);return {image:atlas}}
 assert.equal(req.images[0],art)
 const reply=data=>({text:JSON.stringify(data),model:'gpt-6.3-astra'})
 if(req.name==='motion_parts'){assert.equal(req.images[1],guide);return reply({parts:[{name:'body',parent:-1,depth:1},{name:'arm',parent:0,depth:0}],timing:'Wave twice'})}
 if(req.name==='motion_fit'){assert.deepEqual(req.images,[art,guide,atlas]);return reply({slots:[0,1].map(slot=>({slot,valid:true,x:50,y:50,X:60,Y:60,left:60+slot*70,top:50,width:120,height:120}))})}
 assert.equal(req.images.at(-1),guide)
 assert.equal(JSON.parse(req.text).motionGuide.clip,'Wave')
 if(req.name==='motion_review')return reply({verdict:'pass',summary:'ok',issues:[]})
 return reply({name:'Wave',tracks:[{bone:1,curve:'linear',keys:[{frame:0,x:0,y:0,rotation:0},{frame:30,x:1,y:0,rotation:2}]}]})
}
const result=await redraw(body,mock,undefined,()=>{})
assert.deepEqual(result.order,[1,0])
assert.equal(result.bones.length,2)
await generate('motion',{...body,rig:result.bones},mock)
await generate('review',{...body,sheets:['data:image/jpeg;base64,YQ==']},mock)
await assert.rejects(redraw(body,req=>req.imageTask?{image:art}:mock(req.name==='motion_fit'?{...req,images:[art,guide,atlas]}:req),undefined,()=>{}),/clipped/)
console.log('Independent artwork, layer order, guide routing, reviewer and bad atlas checks passed')
let checks=0,repairs=0,packed
const corrected=await png('<rect width="400" height="400" fill="magenta"/><circle cx="200" cy="200" r="160" fill="gold"/>')
const recover=async req=>{
 if(req.imageTask){assert.match(req.instructions,/bare scalp/);repairs++;return {image:corrected}}
 assert.equal(req.name,'motion_fit')
 const fit=JSON.parse((await mock({...req,images:[art,guide,atlas]})).text)
 if(checks++===0)Object.assign(fit.slots[0],{valid:false,content:'Head with hair already attached'})
 return {text:JSON.stringify(fit)}
}
const cache={plan:{parts:[{name:'Head',parent:-1,depth:0},{name:'Hair',parent:0,depth:1}],timing:'QA'},readAtlas:()=>atlas,saveAtlas:(_,img)=>{packed=img}}
const fixed=await redraw(body,recover,undefined,()=>{},cache)
assert.equal(repairs,1);assert.equal(checks,2);assert.equal(fixed.bones.length,2)
const good=img=>sharp(Buffer.from(img.split(',')[1],'base64')).extract({left:200,top:0,width:200,height:200}).raw().toBuffer()
assert.ok((await good(packed)).equals(await good(atlas)))
console.log('Duplicate hair repaired; unaffected slot pixel-identical')
