const fs=require('node:fs'),crypto=require('node:crypto'),log=require('./video-log')
function read(dir){
 if(!/^requests\/[a-f0-9-]{36}$/.test(dir))throw Error('Invalid draft')
 const raw=fs.readFileSync(dir+'/prompt.json','utf8'),p=JSON.parse(raw),a=p.params,file=p.references?.[0]?.file
 if(p.kind!=='Higgsfield video'||!/^ref-1\.(png|jpg|webp)$/.test(file)||!a?.prompt?.trim()||a.model!=='happy_wan'||a.duration!==4||a.resolution!=='480p'||a.generate_audio!==false)throw Error('Unsupported video draft')
 const image=dir+'/'+file,bytes=fs.readFileSync(image)
 const timeline=dir+'/timeline.jsonl'
 const last=fs.existsSync(timeline)?JSON.parse(fs.readFileSync(timeline,'utf8').trim().split('\n').at(-1)):null
 return {params:{model:a.model,duration:4,resolution:'480p',generate_audio:false,prompt:a.prompt},image,file,bytes,last,hash:crypto.createHash('sha256').update(raw).update(bytes).digest('hex')}
}
function create(connect=require('./video-provider')){
 const quotes=new Map(),busy=new Set()
 return async function handle({dir,action,confirmed,token}){
 const d=read(dir),last=d.last
 if(busy.has(dir))throw Error('Video request already in progress')
 if(action==='status'&&(!last?.job||last.status!=='Running'))return {status:last?.status||'Draft'}
 if(action!=='status'&&last)throw Error('Already attempted. Check history before creating another draft.')
 if(action==='submit'){
 const q=quotes.get(dir)
 if(confirmed!==true||!q||q.token!==token||q.hash!==d.hash||q.expires<Date.now())throw Error('Get a fresh price and confirm this draft.')
 quotes.delete(dir)
 d.price=q.credits
 }else if(!['quote','status'].includes(action))throw Error('Invalid action')
 busy.add(dir)
 let api
 try{
 api=await connect()
 if(action==='quote'){
 const {credits}=await api.quote({...d.params,prompt:undefined})
 if(!Number.isFinite(credits)||credits<0)throw Error('No price available')
 const q={credits,token:crypto.randomUUID(),expires:Date.now()+300000,hash:d.hash}
 quotes.set(dir,q)
 return {credits,token:q.token,prompt:d.params.prompt,image:d.image}
 }
 if(action==='status'){
 const job=last.job,r=await api.check(job)
 if(r.error){log({dir,action:'failed',job,error:r.error});return {status:'Failed'}}
 if(!r.bytes)return {status:'Running'}
 const file=dir+'/download.tmp'
 fs.writeFileSync(file,r.bytes)
 try{log({dir,action:'complete',file,job})}finally{fs.rmSync(file,{force:true})}
 return {status:'Complete'}
 }
 const id=await api.upload(d.file,d.bytes)
 const params={...d.params,medias:[{role:'start_image',value:id}]}
 const priced=await api.quote(params)
 if(priced.credits!==d.price||!priced.ref)throw Error('Price changed or unavailable. Get a new quote. No video submitted.')
 const current=read(dir)
 if(current.hash!==d.hash||current.last)throw Error('Draft changed. Refresh history.')
 log({dir,action:'request',params,images:[d.image],credits:d.price})
 let job
 try{job=await api.submit(priced.ref)}
 catch(e){log({dir,action:'failed',error:'Submission unconfirmed. Check Higgsfield before retrying. '+e.message});throw e}
 log({dir,action:'submitted',job})
 return {status:'Running',job}
 }finally{busy.delete(dir);api?.close()}
 }
}
module.exports=create
