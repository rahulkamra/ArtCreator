const {spawn}=require('node:child_process')
async function connect(){
 const proc=spawn(require('./codex-path').resolveCli(),['app-server','-c','features.apps=true'],{windowsHide:true,stdio:['pipe','pipe','ignore']})
 const pending=new Map()
 let id=0
 const send=m=>proc.stdin.write(JSON.stringify(m)+'\n')
 const close=()=>proc.kill()
 function rpc(method,params){return new Promise((resolve,reject)=>{
 const key=++id,timeout=setTimeout(()=>{pending.delete(key);reject(Error('Plugin timed out during '+method))},90000)
 pending.set(key,msg=>{clearTimeout(timeout);pending.delete(key);if(msg.error)reject(Error('Failed '+method));else resolve(msg.result)})
 send({method,id:key,params})
 })}
 require('node:readline').createInterface({input:proc.stdout}).on('line',line=>{
 let m;try{m=JSON.parse(line)}catch{return}
 if(m.method&&m.id!=null)send({id:m.id,error:{code:-32601,message:'Unsupported'}})
 else pending.get(m.id)?.(m)
 })
 function stop(){for(const done of pending.values())done({error:{message:'Codex stopped'}})}
 proc.on('error',stop);proc.on('exit',stop);proc.stdin.on('error',stop)
 try{
 await rpc('initialize',{clientInfo:{name:'artcreator',version:'1.0.0'},capabilities:{experimentalApi:true}})
 send({method:'initialized'})
 const {thread}=await rpc('thread/start',{ephemeral:true,sandbox:'read-only'})
 const threadId=thread.id
 const inventory=await rpc('mcpServerStatus/list',{threadId,serverName:'codex_apps'})
 const names=Object.keys(inventory.data[0]?.tools||{})
 const call=async (tool,args)=>{
 const r=await rpc('mcpServer/tool/call',{threadId,server:'codex_apps',tool:'higgsfield.'+tool,arguments:args})
 if(r.isError)throw Error('Higgsfield failed during '+tool)
 return r.structuredContent||r.content
 }
 return {names,call,close}
 }catch(e){close();throw e}
}
module.exports=connect
