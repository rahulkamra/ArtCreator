const test = require("node:test");
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {render} = require("./slider-review");
const camera = require("node:vm").runInNewContext(
  readFileSync(__dirname+"/public/mixcamera.js","utf8")+"\nmixCamera"
);
const aligned = {body:true,head:true,eyes:true,nearFoot:true,farFoot:true};
const {sliderGuide}=require("./public/rubric");
const targets=[{trait:"outline",target:65},{trait:"geometry",target:15},{trait:"shape",target:57}];
test("large unrelated differences cannot bury the closer line and construction match",async()=>{
  let n=0;
  const result=await render(async(input,files,json)=>{
    if(!json)return "image"+(++n);
    return JSON.stringify({subjectsPass:true,facing:[aligned],scores:n===1?
      {outline:49,geometry:55,shape:0}:{outline:37,geometry:54,shape:57}});
  },{...prompt,visualTargets:targets},[],()=>{},()=>{});
  assert.equal(result.image,"image1");
});
test("organic construction and angular accents do not compete for the main masses",()=>{
  const guide=sliderGuide(targets);
  assert.match(guide.instructions.find(x=>x.trait==="shape").instruction,/secondary/i);
  assert.match(guide.instructions[0].instruction,/64 px/);
});
test("strong outline and organic construction survive the thumbnail scale",()=>{
  const guide=sliderGuide(targets);
  assert.match(guide.instructions[0].instruction,/1\.87 px.*continuous/i);
  assert.match(guide.instructions[1].instruction,/asymmetric.*silhouette.*rigid.*movement/i);
});
test("a failed stance then a large construction miss must leave a correction opportunity",async()=>{
  const requests=[],reviews=[];
  const result=await render(async(input,files,json)=>{
    if(!json){requests.push(input);return "image"+requests.length}
    reviews.push(input);
    return JSON.stringify({subjectsPass:true,facing:[{...aligned,eyes:requests.length!==1}],
      scores:{outline:requests.length===2?36:65,geometry:requests.length===2?65:15,shape:57}});
  },{...prompt,visualTargets:targets},[],()=>{},()=>{});
  assert.equal(result.image,"image3");
  assert.match(requests[2],/1.8/);
  assert.match(reviews[0],/primary masses/);
  assert.doesNotMatch(reviews[0],/target":65/);
});
const prompt = {
  subject:"Cast lineup", characters:["guard"], style:{camera:camera({viewAngle:{yaw:45,elevation:10}}).text},
  visualTargets:[{trait:"outline",target:44}]
};
function simulate(rows, options={}) {
  let attempt=0;
  return render(async (input,files,json)=>{
    if(!json) return "image"+(++attempt);
    return JSON.stringify({scores:{outline:44},subjectsPass:true,facing:rows[attempt-1]});
  },{...prompt,...options},[],()=>{},()=>{});
}
test("tilt preserves southeast heading",()=>{
  assert.match(prompt.style.camera,/southeast.*45°.*10°/);
  assert.doesNotMatch(camera({viewAngle:{yaw:-45,elevation:10}}).text,/southeast/);
});
for(const part of Object.keys(aligned)) test(part+" failure outweighs perfect slider scores",async()=>{
  const result=await simulate([[{...aligned,[part]:false}],[aligned]]);
  assert.equal(result.image,"image2");
});
test("every character needs a complete independent review",async()=>{
  await assert.rejects(simulate([[aligned],[aligned,{...aligned,eyes:null}]],{characters:["guard","archer"]}),/No lineup passed/);
});
test("missing review cannot produce a selection",async()=>{
  await assert.rejects(simulate([]),/No lineup passed/);
});
test("redraw gets specific toe evidence even when the general reason omits it",async()=>{
  let attempt=0;
  const result=await render(async(input,files,json)=>{
    if(json)return JSON.stringify({scores:{outline:44},subjectsPass:true,
      facing:[attempt===1?{...aligned,nearFoot:false,evidence:"near toe is horizontal"}:aligned]});
    if(++attempt===2) assert.match(input,/near toe is horizontal/);
    return "image"+attempt;
  },prompt,[],()=>{},()=>{});
  assert.equal(result.image,"image2");
});
test("no camera requirement for prop studies",async()=>{
  assert.equal((await simulate([],{subject:"Props study"})).image,"image1");
});
