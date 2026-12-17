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
