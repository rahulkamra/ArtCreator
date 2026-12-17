const fs=require("node:fs");
function videoQueue({dir,queued}){
  if(!/^requests\/[a-f0-9-]{36}$/.test(dir)||JSON.parse(fs.readFileSync(dir+"/prompt.json")).kind!=="Higgsfield video")throw Error("Invalid video draft");
  const file=dir+"/codex-queue.json";
  if(queued===false)fs.rmSync(file,{force:true});
  if(queued===true){
    if(fs.existsSync(dir+"/timeline.jsonl"))throw Error("Already attempted. Use a fresh draft.");
    fs.writeFileSync(file,JSON.stringify({queuedAt:Date.now()}));
  }
  return {queued:fs.existsSync(file)&&!fs.existsSync(dir+"/timeline.jsonl")};
}
if(require.main===module){
  const queued=[];
  for(const id of fs.readdirSync("requests")){
    const dir="requests/"+id;
    if(!fs.existsSync(dir+"/codex-queue.json")||!videoQueue({dir}).queued)continue;
    const {subject,project}=JSON.parse(fs.readFileSync(dir+"/prompt.json"));
    queued.push({dir,subject,project,...JSON.parse(fs.readFileSync(dir+"/codex-queue.json"))});
  }
  console.log(JSON.stringify(queued.sort((a,b)=>b.queuedAt-a.queuedAt),null,2));
}
module.exports=videoQueue;
