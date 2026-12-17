const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const draft=require("./video-draft"),log=require("./video-log"),{history}=require("./history");
test("video drafts stay local and each attempted prompt survives a retry",async()=>{
  const cwd=process.cwd(),tmp=fs.mkdtempSync(require("node:path").join(require("node:os").tmpdir(),"video-"));
  try{
    process.chdir(tmp);
    fs.mkdirSync("uploads");fs.writeFileSync("uploads/abc.png","fixture");
    fs.writeFileSync("state.json",JSON.stringify({games:[{name:"Demo",items:[{id:"x",image:"uploads/abc.png",name:"Hero"}]}]}));
    const {dir}=draft({id:"x",prompt:"first"});
    const read=async()=> (await history({dir})).summary;
    assert.equal((await read()).status,"Draft");
    assert.equal((await read()).attempts,0);
    assert.equal(fs.existsSync(dir+"/timeline.jsonl"),false);
    const queue=require("./video-queue");
    assert.equal(queue({dir,queued:true}).queued,true);
    assert.equal(queue({dir}).queued,true);
    assert.equal(queue({dir,queued:false}).queued,false);
    assert.equal((await read()).attempts,0);
    for(const job of ["first","second"]){
      log({dir,action:"request",params:{prompt:job,model:"happy_wan"},images:["uploads/abc.png"]});
      log({dir,action:"submitted",job});
      log({dir,action:"failed",job,error:"fixture failure"});
    }
    const result=await read();
    assert.equal(result.attempts,2);
    assert.match(result.search,/first.*second/);
    assert.equal(result.status,"Failed");
  }finally{process.chdir(cwd)}
});

test("only timed poses go to reasoning and the temporary study is removed",async()=>{
  const {describeMotion}=require("./motion-description");
  const header=Buffer.alloc(24);
  header.write("89504e470d0a1a0a","hex");
  header.writeUInt32BE(1280,16);header.writeUInt32BE(1024,20);
  const clip={duration:1,samples:Array.from({length:16},(_,i)=>i/15),sheet:"data:image/png;base64,"+header.toString("base64")};
  let image;
  const result=await describeMotion(clip,async(input,files,plan)=>{
    assert.equal(plan,true);assert.equal(files.length,1);
    image=files[0];assert.deepEqual(fs.readFileSync(image),header);
    return "Spring up then settle.";
  });
  assert.equal(result.description,"Spring up then settle.");
  assert.equal(fs.existsSync(image),false);
  await assert.rejects(describeMotion({...clip,samples:[]}),/16 timed poses/);
});
