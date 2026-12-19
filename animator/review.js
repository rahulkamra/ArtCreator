'use strict'
const jobBox=document.createElement('aside'),jobPill=document.createElement('button')
jobBox.id='jobBox';jobPill.id='jobPill';jobBox.hidden=jobPill.hidden=true
document.body.append(jobBox,jobPill)
const jobStyle=document.createElement('style')
jobStyle.textContent=`
#jobBox,#jobPill{position:fixed;z-index:18;right:16px;bottom:18px;box-shadow:0 12px 50px #121c3640;border:1px solid #46556a;background:#152333;color:#f9fbff}
#jobBox{padding:19px;border-radius:16px;width:min(364px,94vw);max-height:85vh;overflow:auto}
#jobPill{border-radius:30px;background:#142637;padding:12px 18px}
#jobPill strong,#jobBox small{color:#81e6cb}
#jobBox .row{justify-content:space-between}
#jobBox button{background:#283b50;border:1px solid #476078;color:#eef4ff;padding:6px 11px}
#jobBox button.main{background:#8ae6cc;color:#162633}
#jobBox ol{list-style:none;margin:14px 0;padding:0}
#jobBox li{display:flex;gap:12px;align-items:center;min-height:38px;color:#92a1b4}
#jobBox li span{display:grid;place-items:center;border:1px solid #506275;border-radius:100%;width:24px;height:24px;font-size:12px}
#jobBox li.done{color:#bcdad9}#jobBox li.done span{color:#83eacc;border-color:#54a497}
#jobBox li.now{font-weight:650;color:white}
#jobBox li.now span{color:#182836;background:#ffdb86;box-shadow:0 0 0 4px #ffdb8622}
#jobBox progress{display:block;width:100%;height:5px;accent-color:#70e6c7}
#jobBox p{color:#d4e1ed;margin:9px 0;overflow-wrap:anywhere}
#jobBox .error{color:#ffb5a2}
#aiReview .reviewGrid{display:grid;grid-template-columns:1.35fr 1fr;gap:16px}
#aiReview .reviewGrid p{white-space:pre-line;overflow-wrap:anywhere}
#aiReview .reviewGrid canvas{background:#e0e7f0}
#aiReview .verdict{background:#dcf2dd;color:#275f44;padding:8px 12px;border-radius:6px}
#aiReview .revise{background:#ffebbc;color:#803c21}
@media(max-width:680px){#aiReview .reviewGrid{display:block}}
`
document.head.append(jobStyle)
let job=null,hideTimer,reviewTick
const steps=['Prepare artwork and skeleton','Connect to Codex','Generate bone keyframes','Validate keys and timing','Render the preview frames','Independent Astra review','Your final decision']
function projectIdentity(){return typeof currentId==='undefined'?'standalone':currentId}
function rigStamp(){return JSON.stringify(bones.map(b=>[b.name,b.parent,b.x,b.y,b.X,b.Y,b.angle,b.visible,b.box]))}
function sameProject(j){return projectIdentity()===j.id&&!canvas.closest('main').hidden&&j.stamp===rigStamp()&&j.ref===ref.toDataURL()}
function minimize(){jobBox.hidden=true;jobPill.hidden=false}
function expand(){clearTimeout(hideTimer);jobBox.hidden=false;jobPill.hidden=true}
jobPill.onclick=expand
function finishJob(){
 if(job?.requestId){
  if(JSON.parse(localStorage.getItem(pendingKey())||'null')?.id===job.requestId)localStorage.removeItem(pendingKey())
 }
 clearTimeout(hideTimer);job?.ctl.abort();job=null;jobBox.hidden=jobPill.hidden=true;workflowStatus()}
function resumeOptions(guide){
 return {motionGuide:guide,seconds:guide.seconds,frames:Math.round(guide.seconds*30),once:!guide.loop,description:'Match the reference motion '+guide.clip+'. '+(guide.notes||'')}
}
function cancelMotionJob(){
 if(!job||!confirm('Stop this generation? Minimize instead to keep it running. Your rig and motion reference will stay saved.'))return
 if(job.requestId&&job.route&&job.stage!==6&&!job.error)fetch('api/job',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:job.requestId,route:job.route,action:'cancel'})}).catch(()=>{})
 finishJob();tell('Generation canceled. No clip added.')
}
function stageJob(j,n){
 if(job!==j)return
 j.stage=n
 workflowStatus()
 jobBox.replaceChildren()
 let title=document.createElement('div');title.className='row'
 let label=document.createElement('small');label.textContent='ASTRA 6.3   /   '+j.name
 title.append(label,btn('Minimize',minimize));jobBox.append(title)
 let head=document.createElement('p');head.textContent=j.error?'Generation stopped':n===6?'Review ready':'Step '+(n+1)+' of 7 · '+steps[n];head.setAttribute('role','status')
 let progress=document.createElement('progress');progress.max=7;progress.value=n;jobBox.append(head,progress)
 let list=document.createElement('ol')
 steps.forEach((name,i)=>{
 let li=document.createElement('li'),mark=document.createElement('span')
 li.className=i<n?'done':i===n?'now':''
 mark.textContent=i<n?'✓':j.error&&i===n?'!':i+1
 li.append(mark,i===2&&j.existing?'Use current animation':name);list.append(li)
 })
 jobBox.append(list)
 let msg=document.createElement('p')
 msg.textContent=j.error||['Reading the current character.','Checking your ChatGPT sign-in.','You can minimize this panel and continue editing.','Checking the skeleton and loop endpoints.','Sampling the start, action and ending.','A separate reviewer is comparing the rendered frames with your prompt.',j.review?.verdict==='pass'?'Reviewer passed · waiting for approval':'Reviewer requests changes'][n]
 if(j.error)msg.className='error'
 let row=document.createElement('div');row.className='row'
 jobBox.append(msg,row)
 let elapsed=document.createElement('span');elapsed.id='jobTime';row.append(elapsed)
 if(j.error){
 row.append(btn('Dismiss',finishJob),btn(j.draft?'Retry review':'Retry',()=>{if(!sameProject(j))return tell('Reopen the original character first.');if(j.draft){j.retry=true;j.error=null;j.ctl=new AbortController();reviewDraft(j).catch(e=>fail(j,e))}else{finishJob();startJob(j.options)}}))
 }else if(n===6)row.append(btn('Open final review',()=>showReview(j)))
 else row.append(btn('Cancel',cancelMotionJob))
 let badge=j.error?'Failed':n===6?'Review ready':(n+1)+'/7 · '+steps[n]
 jobPill.textContent='✦  '+badge+'   ↑'
}
setInterval(()=>{if(job&&$('jobTime')&&job.stage<6&&!job.error){let n=Math.floor((Date.now()-job.started)/1000);$('jobTime').textContent=Math.floor(n/60)+':'+String(n%60).padStart(2,'0')+' elapsed'}},500)
function fail(j,e){
 if(job!==j)return
 j.error=e.message||'Connection interrupted.';stageJob(j,j.stage)
}
function pendingKey(){return 'animation-pending:'+projectIdentity()}
function restoreMotionJob(){
 const saved=JSON.parse(localStorage.getItem(pendingKey())||'null')
 if(!saved||job)return
 if(clips.some(c=>c.generationId===saved.id)){localStorage.removeItem(pendingKey());return}
 if(saved.stamp!==rigStamp()){tell('Saved animation draft belongs to a different rig. Restore the original rig first.');return}
 startJob(saved.options,saved.existing,saved)
}
async function durableRequest(j,route,payload){
 if(j.options.motionGuide)payload.motionGuide=j.options.motionGuide
 j.route=route
 let action=j.retry?'retry':'start'
 delete j.retry
 while(job===j){
   const res=await fetch('api/job',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:j.requestId,name:j.name,route,action,payload:action==='poll'?undefined:payload}),signal:j.ctl.signal})
   const state=await res.json()
   if(state.error||state.status==='Cancelled')throw Error(state.error||'Cancelled')
   if(state.result)return state.result
   if(state.status!=='Running')throw Error('Invalid animation status')
   if(Number.isInteger(state.stage)&&state.stage!==j.stage)stageJob(j,state.stage)
   action='poll'
   await new Promise(done=>setTimeout(done,1200))
 }
 throw Error('Cancelled')
}
async function jobRequest(j,route,data){
 if(j.requestId)return durableRequest(j,route,data)
 const res=await fetch('api/'+route,{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/x-ndjson'},body:JSON.stringify(data),signal:j.ctl.signal})
 let result
 if(res.headers.get('content-type')?.includes('ndjson')){
 let stream=res.body.pipeThrough(new TextDecoderStream()).getReader(),buf=''
 while(true){
 let {value,done}=await stream.read();if(done)break
 buf+=value;let lines=buf.split('\n');buf=lines.pop()
 for(let line of lines){if(!line.trim())continue;let v=JSON.parse(line);if(Number.isInteger(v.stage))stageJob(j,v.stage);else result=v}
 }
 }else result=await res.json()
 if(result?.error||!result)throw Error(result?.error||'The service disconnected.')
 if(!/^gpt-6\.3-astra(-\d{4}-\d{2}-\d{2})?$/.test(result.model))throw Error('Unexpected model. Result rejected.')
 return result
}
function renderDraft(j){
 if(!sameProject(j))throw Error('Return to the original character and restore its rig to resume review.')
 let c=j.draft,saved={clip,t,step,sel},frames=[]
 try{
 clip=c;step=4
 for(let k=0;k<=c.frames;k++){
 t=k/c.frames;draw(true)
 let frame=surface(432,336);frame.getContext('2d').drawImage(canvas,0,0,432,336);frames.push(frame)
 }
 }finally{clip=saved.clip;t=saved.t;step=saved.step;sel=saved.sel;draw()}
 return frames
}
function contactSheets(j){
 let frames=j.frames,n=frames.length,indices=Array.from({length:Math.min(48,n)},(_,i)=>Math.round(i*(n-1)/(Math.min(48,n)-1)))
 let sheets=[]
 for(let start=0;start<indices.length;start+=16){
 let part=indices.slice(start,start+16),s=surface(1280,Math.ceil(part.length/4)*270),g=s.getContext('2d')
 part.forEach((k,i)=>{
 let x=(i%4)*320,y=Math.floor(i/4)*270;g.fillStyle='#dee5f0';g.fillRect(x,y,320,250);g.drawImage(frames[k],x,y,320,249)
 g.fillStyle='#162434';g.fillRect(x,y+249,320,21);g.fillStyle='white';g.font='bold 16px sans-serif';g.fillText('Frame '+k,x+9,y+265)
 })
 sheets.push(s.toDataURL('image/jpeg',.9))
 }
 return sheets
}
async function reviewDraft(j){
 stageJob(j,4)
 if(!j.frames)j.frames=renderDraft(j)
 let sheets=contactSheets(j)
 stageJob(j,5)
 let c=j.draft,res=await jobRequest(j,'review',{prompt:j.options.description,frames:c.frames,duration:c.duration,loop:!c.once,reference:j.ref,sheets})
 if(job!==j)return
 j.review=res.review;j.draft.review=res.review;stageJob(j,6)
 clearTimeout(hideTimer);if(!jobBox.hidden)hideTimer=setTimeout(minimize,5500)
}
async function startJob(options,existing,saved){
 if(!saved&&!posesReady())return tell('Review and approve the static rig poses first.')
 if(job){expand();return}
 let {seconds,frames,once,description}=options
 let j=job={id:projectIdentity(),stamp:rigStamp(),ref:ref.toDataURL(),name:window.projectName||kind,options,started:Date.now(),ctl:new AbortController(),existing}
 expand();stageJob(j,0);hideTimer=setTimeout(minimize,6500)
 try{
 if(typeof bridge!=='undefined'&&bridge.id){
   j.requestId=saved?.id||crypto.randomUUID()
   if(!saved){
     if(!await persist())throw Error('Save failed. Generation has not started.')
     if(job!==j)return
     localStorage.setItem(pendingKey(),JSON.stringify({id:j.requestId,stamp:j.stamp,options,existing}))
   }
 }
 if(existing){j.draft=structuredClone(existing);return await reviewDraft(j)}
 let rig=bones.map(({name,parent,x,y,X,Y,angle,box},id)=>({id,name,parent,x,y,X,Y,angle,box}))
 let res=await jobRequest(j,'motion',{rig,approvedPoses:clips.filter(isRigPose).map(c=>({name:c.name,keys:c.keys,visibility:c.visibility})),duration:seconds,frames,loop:!once,prompt:options.revision?description+'\nReviewer corrections: '+options.revision:description,reference:j.ref})
 if(job!==j)return
 let m=res.motion,keys={},curves={}
 for(let track of m.tracks){keys[track.bone]=track.keys.map(k=>[k.frame,k.x,k.y,k.rotation]);curves[track.bone]=track.curve}
 j.draft={name:m.name.trim(),duration:seconds,frames,once,power:1,offsets:{},blank:true,keys,curves,model:res.model,description,motionGuide:options.motionGuide}
 if(requestsBurst(description))prepareBurst(j.draft,m.burstFrame)
 await reviewDraft(j)
 }catch(e){fail(j,e)}
}
function showReview(j){
 if(!sameProject(j))return tell('Return to the original character and rig to review the clip.')
 pauseEditor();aiOpen();minimize()
 let c=j.draft,r=j.review
 note('Final review · '+c.name,'h2')
 note(j.options.description)
 let grid=note('','div');grid.className='reviewGrid'
 let left=document.createElement('div'),right=document.createElement('div');grid.append(left,right)
 let view=surface(432,336),slider=document.createElement('input'),count=document.createElement('b')
 slider.type='range';slider.min=0;slider.max=c.frames;slider.value=0;slider.setAttribute('aria-label','Review frame')
 let k=0,show=v=>{k=v;slider.value=v;count.textContent='Frame '+k+' / '+c.frames;let g=view.getContext('2d');g.clearRect(0,0,432,336);g.drawImage(j.frames[k],0,0)}
 let play=btn('▶ Play',()=>{if(reviewTick)return stop();if(k===c.frames)show(0);play.textContent='Pause';reviewTick=setInterval(()=>{if(k===c.frames&&c.once)return stop();show((k+1)%(c.frames+1))},c.duration*1000/c.frames)})
 function stop(){clearInterval(reviewTick);reviewTick=null;play.textContent='▶ Play'}
 aiModal.addEventListener('close',stop,{once:true});slider.oninput=()=>{stop();show(+slider.value)}
 left.append(view,slider,play,count);show(0)
 let verdict=document.createElement('b');verdict.className='verdict'+(r.verdict==='revise'?' revise':'');verdict.textContent=r.verdict==='pass'?'Passed · Astra review':'Changes requested'
 let summary=document.createElement('p');summary.textContent=r.summary;right.append(verdict,summary)
 for(let issue of r.issues){
 let text=document.createElement('p');text.textContent=issue.observation+'\n'+issue.fix
 right.append(btn('Frame '+issue.frame,()=>{stop();show(issue.frame)}),text)
 }
 let notes=note('','textarea');notes.placeholder='Additional changes for the next version…'
 function finish(){stop();aiModal.close();finishJob()}
 if(!j.existing&&r.verdict==='pass')aiModal.append(btn('Approve and add clip',async()=>{
 if(!sameProject(j))return
 let n=2,base=c.name;while(clips.some(old=>old.name===c.name))c.name=base+' '+n++
 snapshot();c.generationId=j.requestId;clips.push(c);clip=c;log('Approved '+c.name+' after frame review');go(4);showBones=false;playing=true;ui()
 if(typeof persist==='function'&&!await persist()){travelHistory();tell('Save failed. Draft retained.');return}
 finish()
 },true))
 aiModal.append(btn('Generate revision',()=>{
 let revision=[r.summary,...r.issues.map(x=>'Frame '+x.frame+' '+x.fix),notes.value].join(' ').slice(0,1500)
 finish();startJob({...j.options,revision})
 }),btn('Review later',()=>aiModal.close()),btn(j.existing?'Close':'Discard draft',finish))
 play.click()
}
function reviewCurrent(){
 if(job)return expand()
 if(!apiOK)return tell(aiMessage)
 pauseEditor()
 let source=clip
 aiOpen();note('Review this animation','h2')
 note('A separate Astra reviewer will compare your request with numbered frames, including the final pose.')
 let prompt=note('','textarea');prompt.value=clip.description||'';prompt.placeholder='What should happen on screen?';prompt.maxLength=3200
 aiModal.append(btn('Start review',()=>{
 if(!prompt.value.trim())return prompt.focus()
 aiModal.close();startJob({description:prompt.value.trim(),motionGuide:source.motionGuide,frames:source.frames,seconds:source.duration,once:source.once},source)
 },true),btn('Cancel',aiClose))
}
function repairBurst(){
 let c=structuredClone(clip)
 c.name='Tomato Burst';let n=2;while(clips.some(old=>old.name===c.name))c.name='Tomato Burst '+n++
 delete c.review;prepareBurst(c);snapshot();clips.push(c);clip=c;go(4);showBones=false;playing=true;ui()
}

