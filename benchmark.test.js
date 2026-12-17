const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const app=vm.createContext({save(){},draw(){},entitiesReady:()=>false});
vm.runInContext(fs.readFileSync(__dirname+"/public/playground.js","utf8"),app);
const file="uploads/approved.png";
function fixture(){
  const lock={refs:[file],camera:"southeast",construction:"detached fists"};
  return {key:"style-v1",project:{name:"Test",lock,forms:[{}],textOnlyCharacters:true},lock,version:"Locked v1",file:"uploads/later.png"};
}
test("benchmark takes the approved reference, never a later redraw or conflicting slider goals",()=>{
  const g=fixture(),p={subjects:"an archer",references:[]};
  app.setPlaySource(g,"benchmark");
  app.applyProjectStyle(p,g);
  assert.equal(p.references.length,1);
  assert.equal(p.references[0].file,file);
  assert.equal(p.style.camera,"southeast");
  assert.equal(p.subjects,"an archer");
  assert.equal(p.visualTargets,undefined);
  assert.equal(p.sliderInstructions,undefined);
  assert.equal(app.playReference({...g,file:undefined}),file);
});
test("unpin and replacing a lock both prevent stale artwork being sent",()=>{
  const g=fixture();
  app.setPlaySource(g,"benchmark");
  assert.equal(app.playReference({...g,lock:{refs:[]},project:{...g.project,lock:{refs:[]}}}),g.file);
  app.setPlaySource(g,"settings");
  assert.equal(app.playReference(g),g.file);
});
