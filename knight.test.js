const test=require('node:test'),assert=require('node:assert/strict')
const {knightCycles}=require('./animator/knight')
test('idle sword stays vertical and grounded, walk alternates foot lifts, both loop',()=>{
 const bones=Array.from({length:15},(_,i)=>({x:300,y:300,X:170,Y:50,angle:0,parent:i===0?-1:i===14?13:0}))
 const [idle,walk]=knightCycles(bones,Array.from(bones.keys()))
 for(const clip of [idle,walk])for(const track of Object.values(clip.keys)){
  assert.deepEqual(track[0].slice(1),track.at(-1).slice(1))
 }
 for(let k=0;k<=idle.frames;k++){
 const r=[0,13,14].reduce((v,i)=>v+idle.keys[i][k][3],0)*Math.PI/180
 assert.ok(Math.abs(-130*Math.cos(r)+250*Math.sin(r))<1e-6)
 }
 assert.ok(walk.keys[1][12][2]<walk.keys[2][12][2])
 assert.ok(walk.keys[2][36][2]<walk.keys[1][36][2])
})
