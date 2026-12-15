const test=require('node:test'),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),os=require("node:os"),{spawnSync}=require("node:child_process");
test("only failed runs retain test requests and logs",()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"lifecycle-"));
 try{
  fs.copyFileSync(path.join(__dirname,"run-tests.cjs"),path.join(tmp,"run-tests.cjs"));
  const run=code=>spawnSync(process.execPath,["-e","const run=require('./run-tests.cjs');if(!run(['-e',"+JSON.stringify("const fs=require('fs');const dir=process.env.STUDIO_TEST_RUN+'/requests';fs.mkdirSync(dir);fs.writeFileSync(dir+'/ref-1.png','test');console.error('diagnostic');process.exit("+code+")")+"]))process.exitCode=1"],{cwd:tmp,encoding:"utf8"});
  const runs=path.join(tmp,".local","test-runs");
  assert.equal(run(0).status,0);
  assert.deepEqual(fs.readdirSync(runs),[]);
  assert.equal(run(1).status,1);
  const [failed]=fs.readdirSync(runs);
  assert.match(fs.readFileSync(path.join(runs,failed,"test.log"),"utf8"),/diagnostic/);
  assert(fs.existsSync(path.join(runs,failed,"requests","ref-1.png")));
  assert.equal(run(0).status,0);
  assert.deepEqual(fs.readdirSync(runs),[failed]);
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
});
