const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
function reviewContext(){
  const source=fs.readFileSync(__dirname+"/animator/review.js","utf8")
  const ctx=vm.createContext({job:{requestId:"one",stage:2,route:"motion",ctl:{abort(){}}},confirm:()=>false,
    localStorage:{getItem:()=>'{"id":"two"}',removeItem(){throw Error("removed newer request")}},
    pendingKey:()=>"key",fetch(){throw Error("unexpected cancellation")},clearTimeout(){},hideTimer:0,jobBox:{},jobPill:{},workflowStatus(){}})
  vm.runInContext(source.slice(source.indexOf("function finishJob("),source.indexOf("function stageJob(")),ctx)
  return ctx
}
test("closing a job cannot cancel generation or clear a newer pending job",()=>reviewContext().finishJob())
test("rejecting Cancel leaves the live job intact",()=>{
  const c=reviewContext()
  c.cancelMotionJob()
  assert.equal(c.job.requestId,"one")
})
test("resume uses the stored rig guide and duration",()=>{
  const c=reviewContext(),guide={clip:"Attack",id:"source",seconds:.6,loop:false}
  const opts=c.resumeOptions(guide)
  assert.equal(opts.motionGuide,guide)
  assert.equal(opts.frames,18)
  assert.equal(opts.once,true)
})
function studio(fail=false){
  const ctx=vm.createContext({saveFailed:fail,save:async()=>{},crypto,db:{games:[]},indexedDB:{databases:async()=>[{name:"AnimatorLibrary:lost"},{name:"AnimatorLibrary:other"}]}});
  vm.runInContext(fs.readFileSync(__dirname+"/public/animator.js","utf8"),ctx);
  ctx.readRigScope=async id=>[{source:{id:id==="lost"?"cael":"someone-else"}}];
  return ctx;
}
test("restore a missing animation library only by an exact source entity ID",async()=>{
  const ctx=studio(),game={items:[{id:"cael"}]};
  ctx.db.games.push(game);
  assert.equal((await ctx.rigRecords(game)).length,1);
  assert.equal(game.animatorId,"lost");
});
test("never attach another project's library",async()=>{
  const ctx=studio(),game={items:[{id:"cael"}]};
  ctx.db.games.push(game,{animatorId:"lost"});
  assert.equal((await ctx.rigRecords(game)).length,0);
  assert.equal(game.animatorId,undefined);
});
test("failed link save blocks generation and can retry",async()=>{
  const ctx=studio(true),game={routeId:"stable",items:[]};
  await assert.rejects(ctx.ensureRigLink(game),/save/i);
  assert.equal(game.animatorId,undefined);
  ctx.saveFailed=false;
  await ctx.ensureRigLink(game);
  assert.equal(game.animatorId,"stable");
});
