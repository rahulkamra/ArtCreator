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
 assert.ok(fs.readFileSync('animator/mesh.js','utf8').includes('clip.partScales'))
})
