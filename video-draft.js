const fs=require("node:fs"),crypto=require("node:crypto");
function draftVideo({id,prompt,clip,motion,notes}){
  const games=JSON.parse(fs.readFileSync("state.json")).games;
  const game=games.find(g=>g.items.some(i=>i.id===id));
  const item=game?.items.find(i=>i.id===id);
  if(!item?.image || !/^uploads\/[a-f0-9-]+\.(png|jpg|webp)$/.test(item.image))throw Error("Select saved artwork");
  if(typeof prompt!=="string"||!prompt.trim())throw Error("Describe the motion");
  const sheet=clip&&require("./motion-description").study(clip);
  const dir="requests/"+crypto.randomUUID();
  fs.mkdirSync(dir,{recursive:true});
  const file="ref-1."+item.image.split(".").pop();
  fs.copyFileSync(item.image,dir+"/"+file);
  const data={kind:"Higgsfield video",project:game.name,subject:item.name,entityId:id,
    references:[{file,role:"Happy Wan start frame"}],
    params:{model:"happy_wan",resolution:"480p",duration:4,generate_audio:false,prompt}};
  if(sheet){
    fs.writeFileSync(dir+"/ref-2.png",sheet);
    const {name,key,rig,duration,samples}=clip;
    data.motionStudy={name,key,rig,duration,samples,clip:clip.clip,file:"ref-2.png"};
  }
  data.description=motion;data.notes=notes;
  fs.writeFileSync(dir+"/prompt.json",JSON.stringify(data,null,2));
  return {dir};
}
module.exports=draftVideo;
