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
test("returning to approval restores the locked lineup without losing the experiment",()=>{
  const game={editing:true,lock:{refs:[file]},forms:[{castId:"redraw"}],savedPlan:{castId:"original"}};
  app.showApprovedStyle(game);
  assert.equal(game.editing,false);
  assert.equal(game.forms[0].castId,"original");
  assert.equal(game.pausedStyle.form.castId,"redraw");
  app.resumeStyleDraft(game);
  assert.equal(game.forms[0].castId,"redraw");
  assert.equal(game.savedPlan.castId,"original");
});
test("explicit save creates one linked unit from a legacy preview, never from drafts",()=>{
  const g=fixture(),row={image:"uploads/unit.png",dir:"requests/test",subjects:"archer"};
  Object.assign(g.project,{concepts:[],items:[],rev:1});
  assert.throws(()=>app.storePlayUnit({...g,lock:null},row,"Scout"));
  const unit=app.storePlayUnit(g,row,"Scout");
  assert.equal(app.storePlayUnit(g,row,"Scout").id,unit.id);
  assert.equal(g.project.concepts[0].children[0].id,unit.concept);
  assert.equal(g.project.items.length,1);
  assert.equal(unit.prompt.style_version,1);
  assert.equal(unit.dir,row.dir);
  assert.equal(unit.approved,true);
});
Object.assign(app,{structuredClone,crypto,entitiesReady:g=>!!g.lock&&!g.editing});
