const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs')
const create=require('./video-direct')
for(const mode of ['success','price change','changed prompt','missing approval','missing log','wrong token']){
test('Direct video '+mode, async t=>{
 const cwd=process.cwd(),tmp=fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(),'video-test-'))
 process.chdir(tmp)
 t.after(()=>{process.chdir(cwd);if(t.passed!==false)fs.rmSync(tmp,{recursive:true,force:true})})
 const dir='requests/'+require('node:crypto').randomUUID()
 fs.mkdirSync(dir,{recursive:true})
 const prompt={kind:'Higgsfield video',references:[{file:'ref-1.png'}],params:{prompt:'Swing',model:'happy_wan',duration:4,resolution:'480p',generate_audio:false}}
 fs.writeFileSync(dir+'/prompt.json',JSON.stringify(prompt))
 fs.writeFileSync(dir+'/ref-1.png','fixture')
 let uploads=0,submitted=0
 const provider={quote:async p=>({credits:p.medias&&mode==='price change'?6:4,ref:'quoted'}),
 upload:async()=>{uploads++;return 'media'},submit:async ref=>{
 assert.equal(ref,'quoted');assert.match(fs.readFileSync(dir+'/timeline.jsonl','utf8'),/media/);submitted++;return 'job'},
 check:async()=>({bytes:Buffer.from('clip')}),close(){}}
 const api=create(async()=>provider)
 const q=await api({dir,action:'quote'})
 assert.equal(q.credits,4);assert.equal(uploads,0)
 if(mode==='changed prompt')fs.appendFileSync(dir+'/prompt.json',' ')
 if(mode==='missing log')fs.mkdirSync(dir+'/timeline.jsonl')
 const send=()=>api({dir,action:'submit',token:mode==='wrong token'?'bad':q.token,confirmed:mode!=='missing approval'})
 if(mode==='success'){
 await Promise.all([send(),assert.rejects(send())])
 assert.equal(submitted,1)
 const restored=create(async()=>provider)
 assert.equal((await restored({dir,action:'status'})).status,'Complete')
 assert.equal(fs.readFileSync(dir+'/video-1.mp4','utf8'),'clip')
 await assert.rejects(send())
 }else{await assert.rejects(send());assert.equal(submitted,0);if(mode!=='price change')assert.equal(uploads,0)}
})
}
test("Animation window checks price and refreshes the same view after confirmation",async()=>{
 const button={style:{}},message={},panel={isConnected:true,querySelector:s=>s==="button"?button:message}
 const calls=[],ctx={window:{confirm:()=>true},post:async(_,s)=>{
  const {action}=JSON.parse(s);calls.push(action)
  return JSON.stringify({credits:4,image:"draft/ref-1.png",prompt:"Swing",token:"once"})
 }}
 require("node:vm").runInNewContext(fs.readFileSync("public/video.js","utf8"),ctx)
 await ctx.videoActions("draft",{params:{prompt:"Swing"},references:[{file:"ref-1.png"}]},[],{panel,active:()=>true,autoQuote:true,refresh:()=>calls.push("inline")})
 assert.deepEqual(calls,["quote"])
 assert.match(button.textContent,/4 credits/)
 await button.onclick({isTrusted:true})
 assert.deepEqual(calls,["quote","submit","inline"])
})
test("A running animation hides pricing while polling",async()=>{
 const button={style:{}},message={},panel={isConnected:true,querySelector:s=>s==="button"?button:message}
 const ctx={post:async()=>JSON.stringify({status:"Running"}),setTimeout(){}}
 require("node:vm").runInNewContext(fs.readFileSync("public/video.js","utf8"),ctx)
 await ctx.videoActions("draft",{},[{job:"job"}],{panel,active:()=>true})
 assert.equal(button.style.display,"none")
 assert.match(message.textContent,/generating/)
})
