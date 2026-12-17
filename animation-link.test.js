const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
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
