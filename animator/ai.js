'use strict'
const aiModal=document.createElement('dialog')
aiModal.id='aiReview';aiModal.style.cssText='width:min(860px,94vw);max-height:94vh;overflow:auto'
document.body.append(aiModal)
const aiCSS=document.createElement('style')
aiCSS.textContent='#aiReview button{width:auto;margin:6px 8px 6px 0}#aiReview canvas{position:static;width:100%;height:auto;background:#253443;border-radius:8px;cursor:default}#aiReview .pair{display:grid;grid-template-columns:1fr 1fr;gap:10px}#aiReview input[type=number]{width:90px}#aiReview label{display:block;margin:8px 0}#aiReview summary{cursor:pointer}'
document.head.append(aiCSS)
let apiOK=false,aiMessage='Checking Codex…',controller
async function connectCodex(){
 if(location.protocol==='file:'){aiMessage='This is an offline copy. Open the connected editor to use Codex.';return}
 try{
 const status=await (await fetch('api/status')).json()
 apiOK=status.provider==='Codex'&&status.ready&&status.model==='gpt-6.3-astra'
 aiMessage=apiOK?'Connected to Codex · ChatGPT account · GPT-6.3 Astra':'Sign in to Codex with ChatGPT and reopen this dialog.'
 }catch{apiOK=false;aiMessage='Animator is disconnected. Reopen Animator.cmd to restart the local service.'}
}
connectCodex()
function aiPanel(mode,action){
 if(mode==='fill'){
 action('Fill all layers · ImageGen',()=>prepareArt(ref,true),true)
 }else action('✦ Generate with GPT-6.3 Astra',()=>aiForm(),true)
}
function aiOpen(){
 if(!aiModal.open)aiModal.showModal()
 aiModal.replaceChildren()
}
function aiClose(){controller?.abort();aiModal.close()}
aiModal.oncancel=()=>controller?.abort()
function note(text,tag='p'){
 let el=document.createElement(tag);el.textContent=text;aiModal.append(el);return el
}
async function askAI(mode,data){
 if(!apiOK)throw Error(aiMessage)
 let ctl=controller=new AbortController()
 let r=await fetch('api/'+mode,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:ctl.signal})
 let value=await r.json()
 if(!r.ok)throw Error(value.error||'Generation failed.')
 return value
}
function aiForm(){if(job)return expand()
 pauseEditor();aiOpen()
 note('Describe an animation','h2')
 note('GPT-6.3 Astra · Editable bone keyframes','b')
 let connection=note(aiMessage);connection.className=apiOK?'muted':'notice'
 if(location.protocol==='file:'){
 let link=note('Open Animator with Codex ↗','a');link.href='http://127.0.0.1:4317/';link.target='_blank';link.rel='noopener'
 note('Download your project and open it there to keep edits from this offline copy.')
 }
 let prompt=note('','textarea');prompt.placeholder='Example: a shy little hop, then look around. Let the leaves settle a beat later.'
 prompt.maxLength=3500
 const guide=typeof bridge!=='undefined'?bridge.motionGuide:null
 if(guide){note('Motion reference · '+guide.clip+' · '+guide.duration+'s');prompt.value='Match '+guide.clip+' using the attached movement study.'}
 let duration,loop
 let options=note('','div')
 options.innerHTML='<label>Duration (seconds) <input id="aiSeconds" type="number" min=".5" max="6" step=".1" value="1.5"></label><label><input id="aiLoop" type="checkbox"> Seamless loop</label>'
 duration=$('aiSeconds');loop=$('aiLoop')
 if(guide){duration.value=guide.seconds;loop.checked=guide.loop}
 note('Sends your prompt, artwork and bone layout to Codex. A separate Astra reviewer will inspect the rendered frames before you approve a new clip.')
 const status=note('')
 let run=btn('Generate animation',async()=>{
 if(!prompt.value.trim()||!duration.valueAsNumber||!duration.checkValidity()){status.textContent='Enter a description and a duration from 0.5 to 6 seconds.';return}
 let seconds=+duration.value,frames=Math.round(seconds*30),once=!loop.checked,description=prompt.value
 aiModal.close();startJob({seconds,frames,once,description,motionGuide:guide})
 },true)
 run.disabled=!apiOK
 connectCodex().then(()=>{connection.textContent=aiMessage;connection.className=apiOK?'muted':'notice';run.disabled=!apiOK})
 aiModal.append(run,btn('Cancel',aiClose))
}
function visiblePixels(i){
 let a=surface(),g=a.getContext('2d');g.drawImage(bones[i].img,0,0);g.globalCompositeOperation='destination-out'
 for(let j of order.slice(order.indexOf(i)+1))if(bones[j].visible)g.drawImage(bones[j].img,0,0)
 return a
}
function separateArtwork(source,maskImage){
 const map=surface(),g=map.getContext('2d',{willReadFrequently:true})
 g.drawImage(maskImage,0,0,W,H)
 const rgba=c=>c.getContext('2d').getImageData(0,0,W,H).data
 const src=rgba(source),raw=rgba(map),bins=new Map()
 let x0=W,y0=H,x1=0,y1=0
 for(let k=0;k<W*H;k++){
 const j=k*4,r=raw[j],v=raw[j+1],b=raw[j+2]
 if(Math.max(r,v,b)<85||raw[j+3]<150)continue
 const x=k%W,y=k/W|0
 x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y)
 const key=(r>>4)*256+(v>>4)*16+(b>>4)
 if(!bins.has(key))bins.set(key,{rgb:[r,v,b],count:0})
 bins.get(key).count++
 }
 const palette=[]
 for(const {rgb,count} of [...bins.values()].sort((a,b)=>b.count-a.count)){
 if(count<Math.max(90,matteInfo(source).count*.001))break
 if(!palette.some(c=>Math.hypot(...rgb.map((v,i)=>v-c[i]))<68))palette.push(rgb)
 }
 if(palette.length<2||palette.length>28)throw Error('ImageGen did not return distinct part colors. Try Split again.')
 let box={img:source};bounds(box)
 const {x,y,w,h}=box.box
 g.clearRect(0,0,W,H);g.imageSmoothingEnabled=false
 g.drawImage(maskImage,x0*maskImage.width/W,y0*maskImage.height/H,(x1-x0+1)*maskImage.width/W,(y1-y0+1)*maskImage.height/H,x,y,w,h)
 const mask=rgba(map),ids=new Uint8Array(W*H),queue=new Int32Array(W*H)
 let n=0
 for(let i=0;i<ids.length;i++){
 let k=4*i
 if(!src[k+3])continue
 let best=95**2
 for(let j=0;j<palette.length;j++){
 const c=palette[j],d=(mask[k]-c[0])**2+(mask[k+1]-c[1])**2+(mask[k+2]-c[2])**2
 if(d<best){ids[i]=j+1;best=d}
 }
 if(ids[i])queue[n++]=i
 }
 if(n<matteInfo(source).count*.75)throw Error('Mask does not align with this reference. Check the background and retry.')
 // Mixed edge colors sometimes masquerade as a completely unrelated part.
 // Start propagation only at pixels supported by a solid neighborhood.
 const seeds=ids.slice()
 n=0
 for(let i=0;i<ids.length;i++)if(seeds[i]){
 const id=seeds[i]
 if(seeds[i-1]===id&&seeds[i+1]===id&&seeds[i-W]===id&&seeds[i+W]===id)queue[n++]=i
 else ids[i]=0
 }
 if(!n)throw Error('No solid mask regions detected')
 // Extend confident color labels through unclassified edge pixels only.
 for(let q=0;q<n;q++){
 let k=queue[q]
 for(const j of [k-1,k+1,k-W,k+W])if(j>=0&&j<ids.length&&!ids[j]&&Math.abs(j%W-k%W)<=1){ids[j]=ids[k];queue[n++]=j}
 }
 const data=palette.map(()=>new ImageData(W,H))
 for(let i=0;i<ids.length;i++)if(src[i*4+3])data[ids[i]-1].data.set(src.subarray(i*4,i*4+4),i*4)
 return data.map((d,i)=>{
 const part={img:surface(),rgb:palette[i]}
 part.img.getContext('2d').putImageData(d,0,0);bounds(part);return part
 }).filter(p=>p.box)
}
function partSheet(parts){
 const grid=Math.ceil(Math.sqrt(parts.length)),size=320,c=surface(size*grid,size*grid),g=c.getContext('2d')
 g.fillStyle='#ff00ff';g.fillRect(0,0,c.width,c.height)
 parts.forEach((p,i)=>{
 const {x,y,w,h}=p.box,s=size*.68/Math.max(w,h)
 const u=(i%grid+.5)*size,v=(Math.floor(i/grid)+.5)*size
 g.drawImage(p.img,x,y,w,h,u-w*s/2,v-h*s/2,w*s,h*s)
 p.cell={s,u,v,x:x+w/2,y:y+h/2}
 })
 return {grid,size,sheet:c.toDataURL()}
}
function partLabels(parts){
 const c=surface(),g=c.getContext('2d')
 const list=parts.map(({img,box,rgb},id)=>{
 const layer=surface(),d=layer.getContext('2d')
 d.drawImage(img,0,0);d.globalCompositeOperation='source-in';d.fillStyle='rgb('+rgb.join(',')+')';d.fillRect(0,0,W,H)
 g.drawImage(layer,0,0)
 return {id,rgb,box}
 })
 return {masks:c.toDataURL(),parts:list}
}
// Layer records have no pivots, weights, parents or joints before Spine.
function artworkOnly(){return !!bones?.[0]?.unbound}
function completeArtwork(parts,sheet,image,layers){
 const front=surface(),fg=front.getContext('2d'),result=[]
 for(const layer of layers.slice().reverse()){
 const part=parts[layer.id],{x,y,s,u,v}=part.cell
 const tile=surface(sheet.size,sheet.size),tg=tile.getContext('2d'),half=sheet.size/2
 tg.drawImage(image,(u-half)*image.width/(sheet.size*sheet.grid),(v-half)*image.height/(sheet.size*sheet.grid),image.width/sheet.grid,image.height/sheet.grid,0,0,sheet.size,sheet.size)
 const pixels=tg.getImageData(0,0,sheet.size,sheet.size),p=pixels.data
 for(let k=0;k<p.length;k+=4)if(p[k]>150&&p[k+1]<110&&p[k+2]>150)p[k+3]=0
 tg.putImageData(pixels,0,0)
 const region={img:tile},out=surface(),g=out.getContext('2d')
 let left=sheet.size,top=sheet.size,right=-1,bottom=-1
 for(let k=0;k<p.length;k+=4)if(p[k+3]>127){
 let a=k/4%sheet.size,b=Math.floor(k/4/sheet.size)
 left=Math.min(a,left);top=Math.min(b,top);right=Math.max(a,right);bottom=Math.max(b,bottom)
 }
 if(right<=left||bottom<=top)throw Error('ImageGen omitted '+layer.name+'. Retry Fill.')
 // Undo partSheet's transform. The completed silhouette is larger than the visible mask.
 g.drawImage(tile,x-half/s,y-half/s,sheet.size/s,sheet.size/s)
 // Explicit overlap paths constrain new pixels. Manual Fill keeps the artist's stack.
 if(Array.isArray(layer.covers)){
   fg.clearRect(0,0,W,H)
   const hidden=new Set([layer.id])
   for(const upper of layers){
     if(upper.covers?.some(id=>hidden.has(id))){
       hidden.add(upper.id)
       fg.drawImage(parts[upper.id].img,0,0)
     }
   }
 }
 const d=g.getImageData(0,0,W,H),covered=fg.getImageData(0,0,W,H).data,a=d.data
 const base=part.img.getContext('2d').getImageData(0,0,W,H).data
 let added=0
 for(let k=0;k<a.length;k+=4){
 if(covered[k+3]!==255||base[k+3])a[k+3]=0
 else if(a[k+3])added++
 }
 g.putImageData(d,0,0);g.drawImage(part.img,0,0)
 if(!Array.isArray(layer.covers))fg.drawImage(part.img,0,0)
 const record={name:layer.name,img:out,unbound:true,visible:true,rgb:part.rgb,fillSource:added?'ImageGen':null,added}
 bounds(record);result.unshift(record)
 }
 return result
}
let artProgress=null
async function artTask(title,steps,work,retry){
 if(job)return expand()
 if(artProgress)return artProgress.restore()
 pauseEditor();aiOpen();note(title,'h2')
 const list=steps.map(s=>note(s)),elapsed=note(''),start=Date.now()
 const main=document.querySelector("main")
 const pill=btn(title,restore);pill.id="artProgressPill";pill.hidden=true
 document.body.append(pill)
 const task=artProgress={restore}
 let current=0
 function minimizeTask(){
   main.inert=true
   aiModal.close();pill.hidden=false;pill.focus()
 }
 function restore(){
   main.inert=false;pill.hidden=true
   if(!aiModal.open&&aiModal.isConnected)aiModal.showModal()
 }
 const live=()=>artProgress===task&&(aiModal.open||!pill.hidden)
 function stage(n){
   if(!live())throw Error('Cancelled')
   current=n
   list.forEach((el,i)=>{el.dataset.stage=i<n?'done':i===n?'current':'pending';el.textContent=(i<n?'✓ ':i===n?'● ':'○ ')+steps[i]})
   update()
 }
 function update(){
   const seconds=Math.floor((Date.now()-start)/1000)
   elapsed.textContent=seconds+' s elapsed'
   pill.textContent=title+' · '+(current+1)+'/'+steps.length+' · '+seconds+'s  ↗'
   pill.title=steps[current]+' · Restore progress'
 }
 const timer=setInterval(update,1000)
 aiModal.append(btn('Minimize',minimizeTask,true),btn('Cancel',aiClose))
 try{
   stage(0);await connectCodex();stage(0)
   await work(stage)
   if(live()){if(!pill.hidden)tell(title+' complete');aiModal.close()}
 }catch(e){
   if(!live())return
   if(!aiModal.isConnected){tell(e.message);return}
   aiOpen();note('Processing stopped','h2');note(e.message);aiModal.append(btn('Retry',retry),btn('Close',aiClose))
 }finally{
   clearInterval(timer);pill.remove();main.inert=false;artProgress=null
 }
}
function prepareArt(input,fillOnly=false,resume=null){
 const info=matteInfo(input)
 if(!resume&&!fillOnly&&info.opaque&&!info.uniform)return foreground(input,source=>prepareArt(source,false,{source}))
 const source=resume?.source||(!fillOnly&&info.opaque?stripBorder(input,36):input)
 const state=resume||{source}
 return artTask('Preparing artwork',['Split · ImageGen masks','Name and order artwork','Fill · ImageGen hidden areas','Assemble and save'],async stage=>{
 const reference=source.toDataURL()
 if(!state.parts){
 if(fillOnly){
 state.parts=order.map((id,i)=>{
 const part={name:bones[id].name,img:visiblePixels(id),rgb:bones[id].rgb||[30+(i*77)%219,50+(i*101)%199,60+(i*49)%195]}
 bounds(part);return part
 }).filter(b=>b.box)
 state.layers=state.parts.map((p,id)=>({id,name:p.name}))
 }else{
 const answer=await askAI('parts',{reference,prompt:''})
 stage(0);state.parts=separateArtwork(source,await loadImage(answer.image))
 }
 }
 stage(1)
 const parts=state.parts
 if(parts.length<2||parts.length>25)throw Error('Expected 2–25 visible layers. Run Split & fill from Reference.')
 if(!state.layers)state.layers=(await askAI('labels',{reference,prompt:'',...partLabels(parts)})).layers
 stage(2)
 const sheet=partSheet(parts)
 const image=await loadImage((await askAI('complete',{reference,prompt:'',...sheet,layers:state.layers})).image)
 stage(3)
 const result=completeArtwork(parts,sheet,image,state.layers)
 const name=(window.projectName||kind)+' · Artwork'
 if(typeof persist==='function'&&!await persist())throw Error('Could not save original')
 stage(3)
 ref=source;kind='custom';artImported=true;bones=result;order=result.map((_,i)=>i);sel=0;undo=[];redo=[]
 clip={name:'Setup',duration:1,power:1,offsets:{},keys:{},frames:60,blank:true};clips=[clip]
 unlockedStage=2
 historyLog=['ImageGen filled '+result.filter(b=>b.added).length+' of '+result.length+' layers',fillOnly?'Used existing cutouts':'ImageGen split the reference into '+result.length+' layers']
 go(2)
 if(typeof enter==='function'){enter(name,crypto.randomUUID());await persist()}
 },()=>prepareArt(input,fillOnly,state))
}
function bindArtwork(){
 return artTask('Generate rig · Astra 6.3',['Fit joints to completed layers','Bind artwork'],async stage=>{
 const parts=bones.map((b,i)=>({...b,img:visiblePixels(i)}))
 const {layers}=await askAI('bind',{prompt:'',reference:ref.toDataURL(),...partLabels(parts)})
 stage(1)
 const index=new Map(layers.map((b,i)=>[b.id,i]))
 const result=layers.map(b=>{
 const {unbound,...part}=bones[b.id]
 return {...part,x:b.x,y:b.y,X:b.X,Y:b.Y,parent:index.get(b.parent)??-1,angle:0,soft:0}
 })
 bones=result;order=order.map(id=>index.get(id));sel=0;undo=[];redo=[]
 log('Generated fresh joints for completed artwork');go(3)
 if(typeof persist==='function')await persist()
 },bindArtwork)
}
