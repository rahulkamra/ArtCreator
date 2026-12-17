module.exports=async function provider(){
 const {call,close}=await require('./video-plugin')()
 async function media(url,options){
 if(new URL(url).protocol!=='https:')throw Error('Invalid media URL')
 const res=await fetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(60000)})
 if(!res.ok)throw Error('Higgsfield media transfer failed')
 return res
 }
 return {close,
 async quote(params){
 const q=await call('estimate_video_cost',{params})
 if(q.error||Object.keys(q.adjustments||{}).length||params.medias&&q.input_check?.required_media_present===false)throw Error('Higgsfield could not quote these exact settings.')
 return {credits:q.cost?.credits,ref:q.quote_ref}
 },
 async upload(filename,bytes){
 const u=(await call('media_upload',{filename})).uploads?.[0]
 if(!u?.media_id||u.method.toUpperCase()!=='PUT')throw Error('No image upload available')
 await media(u.upload_url,{method:'PUT',headers:{'Content-Type':u.content_type},body:bytes})
 const result=await call('media_confirm',{media_id:u.media_id,type:'image'})
 if(result.results?.[0]?.media_id!==u.media_id)throw Error('Starting frame was not confirmed')
 return u.media_id
 },
 async submit(ref){
 const r=await call('generate_video',{params:{ref}})
 if(!r.results?.[0]?.id)throw Error(r.unlim_choice?'Higgsfield requires an allowance choice.':'No video job ID returned.')
 return r.results[0].id
 },
 async check(job){
 const r=await call('jobs_wait',{jobs:[{index:0,job_id:job}],timeout_seconds:0})
 const j=r.jobs?.[0]
 if(j?.job_id!==job)throw Error('Could not verify job status')
 if(j.status==='completed'&&j.result_url){
 const bytes=Buffer.from(await (await media(j.result_url)).arrayBuffer())
 if(bytes.toString('ascii',4,8)!=='ftyp')throw Error('Expected an MP4 result')
 return {bytes}
 }
 if(r.all_terminal&&!j.retryable)return {error:'Higgsfield reported '+j.status}
 return {}
 }}
}
