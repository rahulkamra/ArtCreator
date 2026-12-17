// Local desktop bridge. Log the exact generation parameters before submission.
const fs=require("node:fs");
function logVideo({dir,action,params,images=[],job,error,file,credits}){
  if(action==="request"){
    if(!params?.prompt?.trim()||!params.model)throw Error("Missing video brief");
  }
  if(!/^requests\/[a-f0-9-]{36}$/.test(dir)||JSON.parse(fs.readFileSync(dir+"/prompt.json")).kind!=="Higgsfield video")throw Error("Invalid video request");
  const timeline=dir+"/timeline.jsonl";
  const events=fs.existsSync(timeline)?fs.readFileSync(timeline,"utf8").trim().split("\n").map(s=>JSON.parse(s)):[];
  const last=events.at(-1);
  const event={type:"video",time:Date.now(),action,attempt:last?.attempt||0};
  if(action==="request"){
    if(last?.status==="Running")throw Error("Attempt still running");
    event.attempt++;
    event.params=params;
    if(Number.isFinite(credits))event.credits=credits;
    event.images=images.map((src,i)=>{
      if(src===dir+"/ref-1.png"||src===dir+"/ref-1.jpg"||src===dir+"/ref-1.webp")return src;
      if(!/^uploads\/[a-f0-9-]+\.(png|jpg|webp)$/.test(src))throw Error("Invalid source");
      const dest=dir+"/ref-"+(events.reduce((n,e)=>n+(e.images?.length||0),0)+i+1)+"."+src.split(".").pop();
      fs.copyFileSync(src,dest);
      return dest;
    });
    event.status="Running";
  }else{
    if(last?.status!=="Running"||(last.job&&job!==last.job))throw Error("No matching active attempt");
    event.job=job;
    if(action==="submitted"&&job)event.status="Running";
    else if(action==="failed"&&error){event.status="Failed";event.error=error}
    else if(action==="complete"&&file){
      event.video=dir+"/video-"+event.attempt+".mp4";
      fs.copyFileSync(file,event.video);
      event.status="Complete";
    }else throw Error("Invalid video event");
  }
  fs.appendFileSync(timeline,JSON.stringify(event)+"\n");
  return dir;
}
if(require.main===module)console.log(logVideo(JSON.parse(fs.readFileSync(0,"utf8"))));
module.exports=logVideo;
