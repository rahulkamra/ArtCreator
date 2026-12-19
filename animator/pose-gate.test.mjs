import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
const read=name=>fs.readFileSync(new URL(name,import.meta.url),'utf8')
test('preparation only redraws from reference and never launches animation',()=>{
 assert.equal(read('ai.js').includes("askAI('parts'"),false)
 assert.equal(read('studio.js').includes('Split & fill'),false)
 assert.equal(read('native-end.js').includes('startJob(bridge.launchOptions)'),false)
 assert.ok(read('review.js').includes('posesReady('))
})
test('approval survives saving and becomes stale on pose, stacking or joint edits',()=>{
 const code=read('studio.js').split('// Pose approval start')[1]?.split('// Pose approval end')[0]
 const ctx={bones:[{x:2}],order:[0],clips:[{name:'Idle',blank:true,keys:{0:[[0,1,1,0]]}},{name:'Attack',blank:true,keys:{0:[[0,3,1,0]]}}]}
 vm.runInNewContext(code,ctx)
 const run=s=>vm.runInNewContext(s,ctx)
 assert.equal(run('posesReady()'),false)
 run('clips[0].approval=poseStamp(clips[0])')
 assert.equal(run('posesReady()'),false)
 run('clips[1].approval=poseStamp(clips[1]);clips=JSON.parse(JSON.stringify(clips))')
 assert.equal(run('posesReady()'),true)
 for(const edit of ['order.push(1)','bones[0].x++','clips[1].keys[0][0][1]++']){
 const saved=run('JSON.stringify([order,bones,clips])')
 run(edit);assert.equal(run('posesReady()'),false)
 run('[order,bones,clips]='+saved)
 }
})
test('an untouched setup cannot authorize motion',()=>{
 const ctx={bones:[],order:[],clips:[{name:'Setup',blank:true,keys:{}}]}
 vm.runInNewContext(read('studio.js').split('// Pose approval start')[1].split('// Pose approval end')[0],ctx)
 assert.equal(vm.runInNewContext('clips[0].approval=poseStamp(clips[0]);posesReady()',ctx),false)
})
