import {redraw} from './redraw.mjs'
import fs from 'node:fs'
import {generate} from './ai-server.mjs'
import history from '../history.js'
const active=new Map()
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'))
function write(file,data){
  fs.writeFileSync(file+'.tmp',JSON.stringify(data))
  fs.renameSync(file+'.tmp',file)
}
export function requestJob({id,route,action,payload,name},send){
  if(!/^[0-9a-f-]{36}$/.test(id)||!['motion','review','redraw'].includes(route))throw Error('Invalid animation job')
  const dir='requests/'+id,file=dir+'/'+route+'.json',key=file
  let state=fs.existsSync(file)?read(file):null
  const role=route==='redraw'?'Redraw parts':route==='motion'?'Animation':'Animation review'
  function update(status,fields={}){
    state={status,...fields}
    write(file,state)
    const log=route==='redraw'&&fields.result?{result:{timing:fields.result.timing,parts:fields.result.bones.map(b=>b.name)}}:fields
    history.record(dir,{type:'animation',role,status,...log})
  }
  if(action==='cancel'){
    if(active.has(key)){active.get(key).abort();active.delete(key);update('Cancelled')}
    return {status:'Cancelled'}
  }
  if(state?.status==='Running'&&!active.has(key))update('Failed',{error:'Server restarted during generation. Retry this step.'})
  if(state&&!(state.status==='Failed'&&action==='retry'))return state
  if(!payload||typeof payload.prompt!=='string'||typeof payload.reference!=='string')throw Error('Missing animation input')
  if(payload.motionGuide){
    const source=payload.motionGuide.id
    if(!/^[0-9a-f-]{36}$/.test(source))throw Error("Invalid motion reference")
    if(route!=='redraw')payload.motionSheet='data:image/png;base64,'+fs.readFileSync('requests/'+source+'/ref-2.png').toString('base64')
    if(!/^data:image\/png;base64,[a-zA-Z0-9+/]+=*$/.test(payload.motionSheet))throw Error('Motion sheet missing')
  }
  const promptFile=dir+'/prompt.json'
  if(!fs.existsSync(dir)){
    fs.mkdirSync(dir)
    const {reference,sheets,motionSheet,...input}=payload
    const references=[{file:'ref-1.png',role:'Character'}]
    if(motionSheet){
      fs.writeFileSync(dir+'/ref-2.png',Buffer.from(motionSheet.split(',')[1],'base64'))
      references.push({file:'ref-2.png',role:'Motion · 16 ordered samples'})
    }
    fs.writeFileSync(dir+'/ref-1.png',Buffer.from(reference.split(',')[1]||'','base64'))
    write(promptFile,{kind:'Animator motion',subjects:String(name||'Character').slice(0,90)+' · '+payload.prompt.slice(0,60),references,...input})
  }else if(read(promptFile).kind!=='Animator motion')throw Error('Invalid animation request')
  const ctl=new AbortController()
  active.set(key,ctl)
  update('Running',{stage:route==='review'?5:1})
  const signal=AbortSignal.any([ctl.signal,AbortSignal.timeout(route==="redraw"?1500000:300000)])
  const planFile=dir+'/parts-plan.json'
  const cache={
    plan:fs.existsSync(planFile)?read(planFile):null,
    savePlan:plan=>write(planFile,plan),
    readAtlas:start=>fs.existsSync(dir+'/atlas-'+start+'.png')?'data:image/png;base64,'+fs.readFileSync(dir+'/atlas-'+start+'.png').toString('base64'):null,
    saveAtlas:(start,image)=>{const file=dir+'/atlas-'+start+'.png';fs.writeFileSync(file+'.tmp',Buffer.from(image.split(',')[1],'base64'));fs.renameSync(file+'.tmp',file)}
  }
  const run=route==="redraw"?(...args)=>redraw(...args,cache):(...args)=>generate(route,...args)
  run(payload,send,signal,stage=>{
    if(active.get(key)===ctl&&state.stage!==stage)update('Running',{stage})
  }).then(result=>{
    if(active.get(key)===ctl)update('Complete',{result})
  }).catch(err=>{
    if(active.get(key)===ctl)update('Failed',{error:signal.aborted?'Animation timed out. Retry this step.':err.message})
  }).finally(()=>{if(active.get(key)===ctl)active.delete(key)})
  return state
}
export async function handleJob(req,res,send){
  res.setHeader('Content-Type','application/json')
  res.setHeader('Cache-Control','no-store')
  try{
    if(req.method!=='POST'||req.headers.origin!=='http://127.0.0.1:'+req.socket.localPort||req.headers['content-type']!=='application/json')throw Error('Forbidden')
    let size=0,chunks=[]
    for await(const chunk of req){size+=chunk.length;if(size>10000000)throw Error('Request too large');chunks.push(chunk)}
    res.end(JSON.stringify(requestJob(JSON.parse(Buffer.concat(chunks)),send)))
  }catch(e){res.statusCode=400;res.end(JSON.stringify({error:e.message}))}
}

