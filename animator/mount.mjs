import {handleJob} from './jobs.mjs'
import {server} from './ai-server.mjs'
import {runCodex} from './codex-bridge.mjs'
import fs from 'node:fs'
import history from '../history.js'
import {randomUUID} from 'node:crypto'

// Reuse Studio's request validation, abort handling and streamed progress.
// No second listening port, background launcher or separate credentials.
export async function send(request, signal, progress) {
  if (!request.imageTask) return runCodex(request,signal,progress)
  const dir='requests/'+randomUUID(), call=randomUUID(), role='Image generation'
  fs.mkdirSync(dir)
  try {
    const references=request.images.map((url,i)=>{
      const file='ref-'+(i+1)+'.png'
      fs.writeFileSync(dir+'/'+file,Buffer.from(url.split(',')[1],'base64'))
      return {file,role:request.name==='parts' || i ? 'Character' : 'Layer sheet'}
    })
    const {images,...data}=request
    const prompt={kind:'Animator',subjects:request.name==='parts'?'Animator · Split character':request.name==='motion_atlas'?'Animator · Redraw separate parts':'Animator · Complete layers',...data,references}
    fs.writeFileSync(dir+'/prompt.json',JSON.stringify(prompt,null,2))
    history.record(dir,{type:'input',call,role,input:JSON.stringify(data),images:references.map(r=>dir+'/'+r.file)})
    const result=await runCodex(request,signal,progress)
    const image='uploads/'+randomUUID()+'.png'
    fs.writeFileSync(image,Buffer.from(result.image.split(',')[1],'base64'),{flag:'wx'})
    history.record(dir,{type:'output',call,role,image})
    history.record(dir,{type:'selected',image})
    return result
  } catch(error) {
    history.record(dir,{type:'failed',call,role,error:error.message})
    throw error
  }
}
const studio=server(send)
// The editor tools share a lexical scope. Instantiate one per entity, without
// installing Animator's globals, standalone project browser or navigation.
function nativeModule() {
  const read = file => fs.readFileSync(new URL(file,import.meta.url),'utf8')
  const page=read('studio.html')
  const template=page.slice(page.indexOf('<style>'),page.indexOf('<script'))
    .replace(/\bbody\b(?=[.{ ])/g,'.studioBody')
  const tools=[...page.matchAll(/<script src="([\w.-]+)"/g)]
    .map(x=>x[1]).filter(x=>x!=='library.js').map(read)
  return 'export async function createStudio(host,bridge){\nconst markup='+JSON.stringify(template)+';\n'+
    read('native-start.js')+'\n;'+tools.join('\n;')+'\n;'+read('native-end.js')+'\n}'
}
export function handle(req,res){
  if(req.url==='/api/job')return handleJob(req,res,send)
  if(req.method==='GET' && req.url==='/native.js'){
    res.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'no-store'})
    return res.end(nativeModule())
  }
  if(/^\/(?:studio\.html|library\.js|$)/.test(req.url)){
    res.writeHead(302,{Location:'/#animator'});return res.end()
  }
  studio.emit('request',req,res)
}
