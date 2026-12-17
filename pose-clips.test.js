const test=require('node:test'),assert=require('node:assert/strict')
const {knightCycles,knightDeath,bowShot,shownAt}=require('./animator/knight')
test('drop starts at walk exactly, releases sword and leaves only horizontal sword',()=>{
 const bones=Array.from({length:15},(_,i)=>({x:300,y:300,X:170,Y:50,angle:0,parent:i===0?-1:i===14?13:0}))
 const walk=knightCycles(bones,Array.from(bones.keys()))[1],before=JSON.stringify(walk)
 const d=knightDeath(bones,walk)
 for(let i=0;i<15;i++){
 assert.deepEqual(d.keys[i][0],walk.keys[i][0])
 assert.equal(shownAt(d,i,48),i===14)
 }
 assert.equal(JSON.stringify(walk),before)
 assert.ok(d.keys[14].at(-1)[2]>100)
 assert.ok(Math.abs([0,13,14].reduce((a,i)=>a+d.keys[i].at(-1)[3],0)+62.5256)<.01)
})
test('archer has independently editable poses, arrow follows draw until loose and disappears',()=>{
 const c=bowShot()
 for(const k of Object.values(c.keys).slice(0,5))assert.deepEqual(k.map(a=>a[0]),c.poses.map(p=>p.frame))
 assert.equal(shownAt(c,4,0),false)
 assert.equal(shownAt(c,4,36),true)
 assert.equal(shownAt(c,4,60),false)
 assert.ok(c.keys[4].find(k=>k[0]===46)[1]>c.keys[4].find(k=>k[0]===36)[1]+200)
})

test('hop is optional, grounded at contacts, and leaves walk untouched',()=>{
 const w={name:'Walk',frames:48,keys:{0:[[0,0,0,0],[10,0,0,0],[24,0,0,0],[48,0,0,0]]}}
 const h=require('./animator/knight').lightHop(w)
 assert.deepEqual(h.keys[0].map(k=>k[2]),[0,-18,0,0])
 assert.equal(w.keys[0][1][2],0)
})
test('video references are outside the animation grid',()=>{
 const s=require('fs').readFileSync('public/animator.js','utf8').split('async function fillUnitAnimations')[1].split('function showUnitAnimations')[0]
 assert.ok(s.includes('box.after(references)')&&!s.includes('box.append(card)'))
})
test('raised bow always fits the stage',()=>{
 for(const [,x,y] of bowShot().keys[1])assert.ok(y+39>=5&&y+536<=555)
})
test('pose workflow has only three choices with independent notes',()=>{
 const s=require('fs').readFileSync('public/app.js','utf8')
 assert.ok(s.includes('["Attack", "Move", "Idle"]')&&s.includes('poseNotes'))
})
test('video samples describe one attack still without copying the source',async()=>{
 const b=Buffer.alloc(24);b.write('89504e470d0a1a0a','hex');b.writeUInt32BE(1280,16);b.writeUInt32BE(1024,20)
 await require('./motion-description').describeMotion({pose:'Attack',sheet:'data:image/png;base64,'+b.toString('base64'),duration:1,samples:Array.from({length:16},(_,i)=>i/15)},async s=>{
 assert.match(s,/one still Attack pose/)
 assert.doesNotMatch(s,/four-second video/)
 return 'Drawn bow'
 })
})
test('single image describes an idle pose without invented video frames',async()=>{
 const b=Buffer.alloc(24);b.write('89504e470d0a1a0a','hex');b.writeUInt32BE(1280,16);b.writeUInt32BE(1024,20)
 const result=await require('./motion-description').describeMotion({pose:'Idle',still:true,sheet:'data:image/png;base64,'+b.toString('base64')},async s=>{
 assert.match(s,/one still Idle pose/)
 assert.doesNotMatch(s,/16 chronological/)
 return 'At ease'
 })
 assert.equal(result.description,'At ease')
})
test('pose picker uses Atlas capture and routes back to poses',()=>{
 const a=require('fs').readFileSync('public/animator.js','utf8')
 assert.ok(a.includes('Use for pose')&&a.includes('Back to poses'))
 assert.match(require('fs').readFileSync('public/app.js','utf8'),/Pick from Atlas/)
})
test('battlefield viewer clamps the first animation tick and keeps canvas in layout',()=>{
 const code=require('fs').readFileSync('animator/native-end.js','utf8')
 assert.ok(code.includes('Math.max(0,now-lastTime)')&&code.includes('position:static'))
})
