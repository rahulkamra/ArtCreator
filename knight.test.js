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
test('single windup preserves every original strike and ending key',()=>{
 const {walkEntry}=require('./animator/knight')
 const clip={keys:{13:Array.from({length:100},(_,i)=>[i,320,230,i<38?145:-14])},orderFrames:Array.from({length:100},()=>[14,13]),partScales:{14:Array(100).fill(.8)},frames:99}
 const walk={keys:{13:[[0,280,320,-3]]},orderFrames:[[14,13]],partScales:{14:[1]}}
 const result=walkEntry(clip,walk)
 assert.deepEqual(result.keys[13].slice(38),clip.keys[13].slice(38))
 assert.deepEqual(result.orderFrames.slice(38),clip.orderFrames.slice(38))
 assert.deepEqual(result.partScales[14].slice(38),clip.partScales[14].slice(38))
 assert.ok(result.keys[13].slice(0,38).every(k=>k[3]<=-3&&k[3]>=-14))
})
