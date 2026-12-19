const test=require('node:test'),assert=require('node:assert/strict')
const {archerRig}=require('./animator/archer-rig')
test('shared bow stays on the grip and bends without triangle inversions',()=>{
 const r=archerRig(Array.from({length:14},(_,i)=>'layer'+i))
 assert.deepEqual(r.clips.map(c=>c.name),['Idle','Walk','Attack'])
 const b=r.bones[10],{V,T}=b.manual
 assert.ok(r.order.indexOf(10)>r.order.indexOf(0)&&r.order.indexOf(11)>r.order.indexOf(10))
 assert.ok(b.weights.some(w=>w===1)&&b.weights.some(w=>w===0))
 for(const c of r.clips){
 assert.deepEqual(c.keys[10][0].slice(1,3),[0,0])
 assert.deepEqual(c.keys[11][0].slice(1,3),[0,0])
 }
 for(let a=-5;a<=16;a++){
 const u=Math.cos(a*Math.PI/180),v=Math.sin(a*Math.PI/180)
 const P=V.map(([x,y],k)=>{const s=v*(1-2*b.weights[k]);return [(x-b.x)*u-(y-b.y)*s,(x-b.x)*s+(y-b.y)*u]})
 for(let [i,j,k] of T){let [x,y]=P[i];assert.ok((P[j][0]-x)*(P[k][1]-y)>(P[j][1]-y)*(P[k][0]-x))}
 }
})
test('editor exposes a paired bow control',()=>{
 assert.match(require('fs').readFileSync('animator/studio.js','utf8'),/range\('Bow bend'/)
})
test('bow control writes two keys and exports hidden arrow slots',()=>{
 const s=require('fs').readFileSync('animator/studio.js','utf8')
 assert.match(s,/keyBowBend/)
 assert.match(s,/c\.visibility/)
})
test('bow mesh stays inside the stage through full bend range',()=>{
 const r=archerRig([])
 for(const clip of r.clips){
 const world=[]
 for(const [i,b] of r.bones.entries()){
 const [,x,y,a]=clip.keys[i][0],p=world[b.parent],q=r.bones[b.parent],u=b.x+x-(q?.x||0),v=b.y+y-(q?.y||0),z=p?.a||0
 world.push({x:(p?.x||0)+u*Math.cos(z)-v*Math.sin(z),y:(p?.y||0)+u*Math.sin(z)+v*Math.cos(z),a:z+a*Math.PI/180})
 }
 const g=world[8],b=r.bones[10]
 for(let k=-5;k<=16;k++)for(let [j,[x,y]] of b.manual.V.entries()){
 const offset=(1-2*b.weights[j])*k*Math.PI/180
 const Y=g.y+(x-b.x)*Math.sin(g.a-offset)+(y-b.y)*Math.cos(g.a-offset)
 assert.ok(Y>=0&&Y<=560,clip.name+' '+Y)
 }
 }
})
