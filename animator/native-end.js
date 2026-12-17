const fflate=self.fflate
const skin=document.createElement('style')
skin.textContent=`
:host{display:block;min-width:0;--brand:#214b34}
.studioBody{font:inherit;background:transparent;color:inherit}
main{width:100%;max-width:none}
header{justify-content:flex-start;border:0;padding:0 0 12px}
button,select,input,textarea{font:inherit;border-radius:9px;background:white;border-color:#d7dcd2}
button{font-weight:600}
section{border:1px solid #d7dcd2;background:white;border-radius:14px}
nav,#tools,footer,#panel{background:white;border-color:#d7dcd2}
#workflow{background:#edf4ef;color:#214b34;border-radius:10px}
#workflow small,#workflow strong,#workflow b{color:#214b34}
button.active,button.primary{background:var(--brand);color:white}
#title{display:none}
#artProgressPill{position:fixed;bottom:24px;right:24px;z-index:90;background:#214b34;color:white;padding:12px 18px;border-radius:24px;box-shadow:0 5px 16px #14161130}
#jobBox,#jobPill{background:white;color:#252622;border-color:#d7dcd2;box-shadow:0 8px 32px #14161122}
#jobBox small,#jobPill strong,#jobBox li.done,#jobBox li.done span{color:#214b34}
#jobBox li,#jobBox p{color:#535b51}
#jobBox li.now{color:#214b34}
#jobBox li.now span{background:#edf4ef;color:#214b34;box-shadow:none}
#jobBox button{background:white;color:#252622;border-color:#d7dcd2}
#jobBox button.main{background:#214b34;color:white}
#jobBox progress{accent-color:#214b34}
#jobBox .error{color:#9d341a}
dialog{font:inherit;color:inherit;background:white;border:1px solid #d7dcd2;border-radius:16px;padding:25px;box-shadow:0 18px 60px #14161125}
dialog::backdrop{background:#14161199}
dialog h2{font-size:20px;line-height:1.3;margin:0 0 16px;color:#252622}
dialog p{color:#454a42;line-height:1.5}
dialog button{color:#252622;padding:10px 14px;text-align:center}
dialog button:hover:not(.primary){background:#edf4ef}
#aiReview:has([data-stage]){width:min(480px,94vw)!important}
#aiReview [data-stage]{opacity:1!important;color:#687064;padding:9px 12px;margin:4px 0;border-radius:8px}
#aiReview [data-stage=current]{background:#edf4ef;color:#214b34;font-weight:600}
#aiReview [data-stage=done]{color:#214b34}
@container(max-width:840px){section{grid-template-columns:1fr}#panel{height:auto}}
`
root.append(skin)
const toolbar=document.querySelector('header')
toolbar.replaceChildren($('save'),$('export'))
$('save').textContent='Save animation'
$('save').onclick=async()=>{if(await persist())bridge.notice('Animation saved')}
const footerLinks=document.querySelector('main > footer')
if(footerLinks)footerLinks.remove()
if(bridge.record){
  await restoreProject(structuredClone(bridge.record))
}else if(bridge.template){
  start('person')
  const hand=bones.find(b=>b.name==='Right hand')
  const g=hand.img.getContext('2d')
  g.save();g.translate(hand.X,hand.Y);g.rotate(.55)
  g.lineWidth=8;g.strokeStyle='#241e29';g.lineJoin='round'
  for(const [d,color] of [['M-14 -20L-14 -158L0 -191L14 -158L14 -20Z','#d5ddeb'],['M-33 -30H33V-15H-33Z','#d49b38']]){
    const shape=new Path2D(d);g.fillStyle=color;g.fill(shape);g.stroke(shape)
  }
  g.restore();bounds(hand)
  ref=surface()
  for(const i of order)ref.getContext('2d').drawImage(bones[i].img,0,0)
  clip=clips[1];go(4)
}else{
  const response=await fetch('/'+bridge.source.file)
  if(!response.ok)throw Error('Source artwork unavailable')
  const im=await loadImage(await read(await response.blob()))
  const scale=Math.min(650/im.width,500/im.height)
  ref=surface();ref.getContext('2d').drawImage(im,(W-im.width*scale)/2,(H-im.height*scale)/2,im.width*scale,im.height*scale)
  kind='custom';bones=[{name:'Reference',unbound:true,rgb:[100,200,210],img:surface(),visible:true}]
  bones[0].img.getContext('2d').drawImage(ref,0,0);bounds(bones[0])
  order=[0];clips=[{name:'Setup',duration:1,power:0,offsets:{}}];clip=clips[0]
  sel=0;historyLog=['Created from project artwork'];artImported=true;undo=[];redo=[];unlockedStage=0;go(0)
}
if(bridge.preview){
  toolbar.replaceChildren()
  for(const node of root.querySelectorAll('#workflow,#hint,nav,#tools,#panel,#layers,#dopesheet,main>footer'))node.removeAttribute('open')
  skin.textContent+='#workflow,#hint,nav,#tools,#panel,#layers,#dopesheet,main>footer,header{display:none!important}section{display:block}#stage{pointer-events:none;height:310px;min-height:0}'
  showBones=false
  for(const c of clips){
    const b=btn(c.name,()=>{clip=c;t=0;playing=true;dirty=true})
    body.prepend(b)
  }
  playing=true
}else if(!bridge.record)await persist()
if(!bridge.preview&&bridge.record){
  if(bridge.motionGuide?.seconds)toolbar.append(btn('Use saved motion',()=>{
    if(job)return expand()
    restoreMotionJob()
    if(!job)startJob(resumeOptions(bridge.motionGuide))
  }))
  restoreMotionJob()
  if(!job&&bridge.launchOptions)startJob(bridge.launchOptions)
}
if(!bridge.preview&&bones.length===15&&bones[14].name==='Straight knight sword'&&bones[14].parent===13&&bones[13].x===272&&bones[14].x===265){
 if(!clips.some(c=>c.name==='Death')){
  const death=btn('Add death',async()=>{
   if(clips.some(c=>c.name==='Death'))return
   snapshot()
   clip=knightDeath(bones,clips.find(c=>c.name==='Walk'&&c.orderFrames)||knightCycles(bones,order)[1])
   clips.push(clip);go(4);showBones=false;playing=true;ui()
   if(await persist()){death.remove();bridge.notice('Death saved')}
  })
  toolbar.append(death)
 }
 const missing=()=>knightCycles(bones,order).filter(c=>!clips.some(old=>old.name===c.name))
 if(missing().length){
  const addCycles=btn('Add idle and walk',async()=>{
   const created=missing()
   if(!created.length)return
   snapshot();clips.push(...created);clip=created[0];go(4);showBones=false;playing=true;ui()
   if(await persist()){addCycles.remove();bridge.notice('Animation loops saved')}
  })
  toolbar.append(addCycles)
 }
}
if(!bridge.preview&&step===4){
 const attack=clips.find(c=>c.name==='Sword attack'&&c.orderFrames&&c.partScales)
 const walk=clips.find(c=>c.name==='Walk'&&c.orderFrames)
 if(attack&&walk&&!attack.entryFrom){
  const align=btn('Start attack from walk',async()=>{
   try{
    const next=walkEntry(attack,walk)
    snapshot();clips[clips.indexOf(attack)]=next;clip=next;go(4);showBones=false;ui()
    if(await persist()){align.remove();bridge.notice('Sword attack starts from Walk')}
   }catch(e){bridge.error(e)}
  })
  toolbar.append(align)
 }
}
if(!bridge.preview&&step===4&&bones[14]?.name==='Straight knight sword'){
 const walk=clips.find(c=>c.name==='Walk'&&c.orderFrames)
 if(walk)toolbar.append(btn('Battlefield preview',()=>{
  const panel=document.createElement('dialog'),field=document.createElement('canvas')
  panel.style.cssText='width:min(890px,94vw,124vh);max-height:94vh;box-sizing:border-box;margin:auto;inset:0;height:fit-content;padding:14px;border:0;border-radius:15px;background:white'
  field.width=900;field.height=520
  field.style.cssText='position:static;transform:none;width:100%;height:auto;display:block;margin:10px 0;aspect-ratio:auto'
  const g=field.getContext('2d'),hop=clips.find(c=>c.name==='Light hop')||lightHop(walk)
  const old={clip,t,playing,showBones,mesh,solo}
  playing=showBones=mesh=solo=false
  const frames=[]
  try{
   clip=walk
   for(let f=0;f<walk.frames;f++){
    t=f/walk.frames;draw(true)
    const img=document.createElement('canvas')
    img.width=W/2;img.height=H/2;img.getContext('2d').drawImage(canvas,0,0,W/2,H/2)
    frames.push(img)
   }
  }finally{
   ;({clip,t,playing,showBones,mesh,solo}=old);dirty=true
  }
  let count=1,paused=false,elapsed=0,lastTime=performance.now()
  const controls=document.createElement('div')
  controls.style.cssText='display:flex;gap:6px;flex-wrap:wrap'
  for(const [n,title] of [[1,'Solo'],[5,'Squad'],[15,'15 vs 15']])controls.append(btn(title,()=>{count=n;elapsed=0}))
  const pause=btn('Pause',()=>{paused=!paused;pause.textContent=paused?'Play':'Pause'})
  controls.append(pause,btn('Close',()=>panel.close()))
  if(!clips.includes(hop))controls.append(btn('Save light hop',async()=>{
   if(clips.some(c=>c.name===hop.name))return
   snapshot();clips.push(hop);ui()
   if(await persist()){panel.close();bridge.notice('Light hop added. Walk unchanged.')}
  }))
  for(const button of controls.children)button.style.cssText="width:auto;flex:1 1 auto"
  panel.append(controls,field,'Same pace and stride. Opposing troops are mirrored copies for scale.')
  document.body.append(panel);panel.onclose=()=>panel.remove();panel.showModal()
  function paint(now){
   if(!panel.open||!host.isConnected)return
   if(!paused)elapsed+=Math.min(80,Math.max(0,now-lastTime))
   lastTime=now
   for(let side=0;side<2;side++){
    g.save();g.translate(450*side,0);g.beginPath();g.rect(0,0,448,520);g.clip()
    g.fillStyle='#abc285';g.fillRect(0,0,448,520)
    g.fillStyle='#c5c78e';g.fillRect(0,154,448,210)
    g.fillStyle='#253c34';g.fillRect(0,0,448,44)
    g.fillStyle='white';g.font='bold 19px system-ui';g.fillText(side?'Light hop':'Original walk',18,29)
    const size=count===1?168:count===5?84:54
    const travel=(elapsed%3550)/3550
    for(let j=0;j<count;j++)for(let team=0;team<(count===15?2:1);team++){
     const row=Math.floor(j/3),col=j%3
     const x=count===1?72+travel*285:count===5?55+col*77+travel*176:23+col*55+travel*65
     const y=count===1?358:count===5?265+row*89+col*6:132+row*79+col*6
     const f=(Math.floor(elapsed*frames.length/(1000*walk.duration))+j*13+team*7)%frames.length
     const lift=side?(walk.keys[0][f][2]-hop.keys[0][f][2])*size/H:0
     g.save();if(team){g.translate(448,0);g.scale(-1,1)}
     g.fillStyle=team?'#993c36aa':'#28496599';g.beginPath();g.ellipse(x,y,size*.235,size*.055,0,0,Math.PI*2);g.fill()
     g.drawImage(frames[f],x-size*403/H,y-size*520/H-lift,size*W/H,size);g.restore()
    }
    g.restore()
   }
   globalThis.requestAnimationFrame(paint)
  }
  paint(lastTime)
 }))
}
function routeUndo(event){
  if(!active||!host.isConnected||bridge.preview||globalThis.document.querySelector('dialog[open]'))return
  if(event.target!==globalThis.document.body&&!event.composedPath().includes(host))return
  animatorHistoryKey(event)
}
if(!bridge.preview)globalThis.document.addEventListener('keydown',routeUndo)
return {persist, pause(){globalThis.document.removeEventListener('keydown',routeUndo);active=false;playing=false;globalThis.cancelAnimationFrame(animationFrame)},
  focusStage(){
    if(artProgress)return artProgress.restore()
    if(step!==unlockedStage)go(unlockedStage)
    if(step!==4)tell("Complete the current step to unlock Animation.")
    canvas.tabIndex=0;canvas.focus({preventScroll:true})
  },
  resume(){if(!active){if(!bridge.preview)globalThis.document.addEventListener('keydown',routeUndo);active=true;dirty=true;requestAnimationFrame(tick)}}}
