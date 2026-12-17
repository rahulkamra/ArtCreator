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
test('attack enters from walk contact with matching scale and depth, preserving the strike',()=>{
 const {walkEntry}=require('./animator/knight')
 const make=x=>({frames:99,keys:{0:Array.from({length:100},(_,i)=>[i,x+i,0,0])},partScales:{0:Array(100).fill(x)},orderFrames:Array.from({length:100},()=>[x])})
 const a=make(2),w=make(1),before=structuredClone(a)
 const result=walkEntry(a,w)
 assert.deepEqual(result.keys[0][0],w.keys[0][0])
 assert.deepEqual(result.orderFrames[0],w.orderFrames[0])
 assert.equal(result.partScales[0][0],1)
 assert.deepEqual(result.keys[0].slice(28),before.keys[0].slice(28))
 assert.deepEqual(a,before)
})
test('slash has one change of direction and stays joined to the grip',()=>{
 const {directSlash}=require('./animator/knight')
 const bones=Array.from({length:15},(_,i)=>({x:300,y:300,X:134,Y:95,angle:0,parent:i===0?-1:i===14?13:i===13?6:0}))
 Object.assign(bones[14],{x:265,y:343})
 const walk=knightCycles(bones,Array.from(bones.keys()))[1]
 const a=directSlash(bones,walk)
 let prev
 for(let f=0;f<=a.frames;f++){
  const poses=[]
  for(const [i,b] of bones.entries()){
   const [,x,y,r]=a.keys[i][f],p=poses[b.parent],parent=bones[b.parent]
   const t=(p?.r||0)*Math.PI/180,u=x+b.x-(parent?.x||0),v=y+b.y-(parent?.y||0)
   poses.push({x:(p?.x||0)+u*Math.cos(t)-v*Math.sin(t),y:(p?.y||0)+v*Math.cos(t)+u*Math.sin(t),r:(p?.r||0)+r})
   if(!f)assert.deepEqual(a.keys[i][0],walk.keys[i][0])
  }
  const sword=poses[14]
  assert.ok(Math.hypot(sword.x-poses[13].x,sword.y-poses[13].y)<.001)
  if(prev)for(const k of ['x','r'])assert.ok((sword[k]-prev[k])*(f<=a.windupEnd?-1:1)>=-1e-6)
  prev=sword
 }
 assert.ok(prev.x>460&&prev.r>140)
})
