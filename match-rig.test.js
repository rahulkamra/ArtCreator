const test=require('node:test'),assert=require('node:assert/strict')
test('rig replay uses saved artwork with matching owner and bone order',()=>{
 const {rigParts}=require('./public/match.js')
 const bones=[{name:'Hand',img:'data:image/png;base64,AA=='}]
 const rig={source:{id:'unit'},bones},meta={entity:'unit',parts:[{name:'Hand'},{name:'Shield'}]}
 assert.equal(rigParts(rig,meta)[0].img,bones[0].img)
 assert.throws(()=>rigParts(rig,{...meta,entity:'other'}))
 assert.throws(()=>rigParts({...rig,bones:[]},meta))
})
test('attack-only replay needs no additional shield artwork',()=>{
 const {rigParts}=require('./public/match.js')
 const bones=[{name:'Hand',img:'data:image/png;base64,AA=='}]
 assert.equal(rigParts({source:{id:'unit'},bones},{entity:'unit',parts:[{name:'Hand'}]}),bones)
})
test('trim the reference clock and timeline to the same attack range',()=>{
 const {clipRange}=require('./public/match.js')
 assert.deepEqual(clipRange({startPose:21,rate:24,strikePose:56},40),{start:0.875,end:99,strike:87.5})
})
test('armor keeps its rest dimensions through a compressed attack pose',()=>{
 const {restoreBody}=require('./public/match.js')
 const points=new Float32Array([0,0,86,0,0,89,86,89,200,70])
 const parts=[{crop:[0,0,100,100],offset:0,nx:2,ny:2}]
 restoreBody(points,parts,{scale:1,waist:[50,100],armor:[0]})
 assert.deepEqual([...points],[-7,-11,93,-11,-7,89,93,89,200,70])
})
test('grounded pose holds both boots without changing weapon vertices',()=>{
 const {groundPose}=require('./public/match.js')
 const parts=Array.from({length:15},(_,i)=>({nx:1,ny:1,offset:i}))
 const x=new Float32Array(30).fill(17)
 groundPose(x,parts,[[1,215,599],[2,420,599]])
 assert.deepEqual([...x.slice(2,6)],[215,599,420,599])
 assert.deepEqual([...x.slice(26)],[17,17,17,17])
})
test('native keys compensate for parent rotation and unwrap angles',()=>{
 const {relativeKey}=require('./public/match.js')
 const k=relativeKey(4,{x:10,y:0,angle:0},{x:0,y:0},{x:40,y:65,a:-80},{x:40,y:50,a:90},185)
 assert.deepEqual(k.map(Math.round),[4,5,0,190])
})
test('editable playback keeps weapon scale and depth on keyed frames',()=>{
 const fs=require('node:fs')
 assert.ok(fs.readFileSync('animator/studio.js','utf8').includes('clip.orderFrames'))
 assert.ok(fs.readFileSync('animator/mesh.js','utf8').includes('clip?.partScales'))
})
test('grip follows the rotating hilt with no changes to sword vertices',()=>{
 const {gripPose}=require('./public/match.js')
 const p=[{offset:0,nx:2,ny:2,crop:[0,0,2,2]},{offset:4,nx:2,ny:2,crop:[0,0,2,2]}]
 const x=new Float32Array([0,0,2,0,0,2,2,2,20,10,20,14,16,10,16,14])
 gripPose(x,p,{hand:0,weapon:1,palm:[1,1],grip:[1,1],scale:1})
 assert.deepEqual([...x],[19,11,19,13,17,11,17,13,20,10,20,14,16,10,16,14])
})
test('foot moves during a step then holds its landing',()=>{
 const {stepTrack}=require('./public/match.js'),keys=[[0,0,0,0],[2,6,-4,15],[4,12,0,0]]
 assert.deepEqual(stepTrack(keys,1),[3,-2,7.5])
 assert.deepEqual(stepTrack(keys,8),[12,0,0])
})
test('new matched attack creates editable meshes and a shared grip pivot',()=>{
 const {prepareBones}=require('./public/match.js')
 const b=prepareBones([{},{},{}],{cloth:[0],hand:1,weapon:2,palm:[10,15],grip:[9,13],tip:[2,5]})
 assert.ok(b.every(p=>p.mode==='contour'))
 assert.ok(b[0].soft>0)
 assert.equal(b[2].soft,0)
 assert.deepEqual([b[2].x,b[2].y,b[2].X,b[2].Y],[9,13,2,5])
})
test('weapon endpoint follows keyed scale around its grip',()=>{
 const code=require('node:fs').readFileSync('animator/mesh.js','utf8')
 const ctx={surface:()=>({getContext:()=>({})}),step:4,clip:{frames:1,partScales:{0:[1,.6]}},t:.5,transform:(_,p,x,y)=>[p.x-y,p.y+x]}
 require('node:vm').runInNewContext(code,ctx)
 assert.deepEqual(Array.from(ctx.boneTip({x:0,y:0,X:100,Y:0},{x:5,y:6},0)),[5,86])
})
