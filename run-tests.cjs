const fs=require("node:fs"),path=require("node:path"),{spawnSync}=require("node:child_process");
const root=path.join(__dirname,".local","test-runs");
function run(args){
 fs.mkdirSync(root,{recursive:true});
 const dir=fs.mkdtempSync(path.join(root,new Date().toISOString().replaceAll(":","-")+"-"));
 const log=path.join(dir,"test.log");
 fs.writeFileSync(log,"node "+args.join(" ")+"\n");
 const fd=fs.openSync(log,"a");
 let outcome;
 try{
  outcome=spawnSync(process.execPath,args,{cwd:__dirname,windowsHide:true,stdio:["ignore",fd,fd],env:{...process.env,TEMP:dir,TMP:dir,TMPDIR:dir,STUDIO_TEST_RUN:dir}});
 }finally{fs.closeSync(fd)}
 process.stdout.write(fs.readFileSync(log,"utf8"));
 if(outcome.status!==0||outcome.error){
  fs.appendFileSync(log,"\n"+(outcome.error?.message||outcome.signal||"Failed with exit code "+outcome.status));
  console.error("Failure diagnostics retained in "+dir);
  return false;
 }
 if(path.dirname(dir)!==root||fs.lstatSync(dir).isSymbolicLink())throw Error("Unexpected test directory");
 fs.rmSync(dir,{recursive:true,force:true,maxRetries:4,retryDelay:150});
 return true;
}
if(require.main===module){
 const art=fs.existsSync(path.join(__dirname,"research-client.js"));
 const jobs=art?[["--test","animation-link.test.js","animator/part-order.test.mjs","animator/redraw-test.mjs","facing.test.js","video.test.js","video-direct.test.js","match-rig.test.js","test-lifecycle.test.js","connectors.test.js","character-dna.test.js","sprite-metrics.test.js"],["workspace-smoke.cjs"]]:[["--test","recovery.test.js","character-dna.test.js","study.test.js"]];
 for(const args of jobs)if(!run(args)){process.exitCode=1;break}
}
module.exports=run;
