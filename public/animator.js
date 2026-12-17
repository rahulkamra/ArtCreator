const animationStores=new Map(), motionSessions=new Map()
let entityView, activeMotion, entityKind="All", shelfSeq=0
function animationStore(scope){
  if(!animationStores.has(scope))animationStores.set(scope,new Promise((resolve,reject)=>{
    const req=indexedDB.open("AnimatorLibrary:"+scope,1)
    req.onupgradeneeded=()=>req.result.createObjectStore("characters",{keyPath:"id"})
    req.onsuccess=()=>resolve(req.result)
    req.onerror=()=>reject(req.error)
  }))
  return animationStores.get(scope)
}
async function rigRecords(game){
  if(game.animatorId)return readRigScope(game.animatorId)
  if(!game.items?.length||!indexedDB.databases||!db.games.includes(game))return []
  const owners=new Set(game.items.map(x=>x.id).filter(Boolean))
  const used=new Set([...db.games,...(db.trash||[]).map(t=>t.game)].map(g=>g?.animatorId))
  const matches=[]
  for(const {name} of await indexedDB.databases()){
    if(!name?.startsWith("AnimatorLibrary:"))continue
    const scope=name.slice("AnimatorLibrary:".length)
    if(!scope||used.has(scope))continue
    const rows=await readRigScope(scope)
    if(rows.some(r=>owners.has(r.source?.id)))matches.push({scope,rows})
  }
  if(matches.length!==1)return []
  if(!game.animatorId)await ensureRigLink(game,matches[0].scope)
  return game.animatorId===matches[0].scope?matches[0].rows:readRigScope(game.animatorId)
}
async function ensureRigLink(game,scope=game.routeId||crypto.randomUUID()){
  if(game.animatorId)return
  game.animatorId=scope
  await save()
  if(saveFailed){
    delete game.animatorId
    throw Error("Could not save the animation link. Refresh this tab before starting a motion.")
  }
}
async function readRigScope(scope){
  const database=await animationStore(scope)
  return new Promise((resolve,reject)=>{
    const req=database.transaction("characters").objectStore("characters").getAll()
    req.onsuccess=()=>resolve(req.result.sort((a,b)=>b.updated-a.updated))
    req.onerror=()=>reject(req.error)
  })
}
async function mutateRig(game,id,update){
  const database=await animationStore(game.animatorId)
  return new Promise((resolve,reject)=>{
    const tx=database.transaction("characters","readwrite"),store=tx.objectStore("characters"),req=store.get(id)
    let reason
    req.onsuccess=()=>{
      try{const value=update(req.result);if(value)store.put(value);else store.delete(id)}
      catch(e){reason=e;tx.abort()}
    }
    tx.oncomplete=()=>resolve()
    tx.onabort=()=>reject(reason||tx.error)
  })
}
function entityShelf(){
  return '<div class=row><h1>Entities</h1>'+(p.lock?.ruleSubject==="Characters"||p.savedPlan?.castMode?btn("Generate character","lockedCharacters()","sparkles","push"):"")+btn("New entity","newEntity()","plus","primary")+'</div><div id=entityShelf></div>'
}
function entitiesReady(game){return !!game?.lock && !game.editing}
function canAnimateResult(style,row){
  return !!style?.lock && entitiesReady(style.project) && !!row?.lockedVersion &&
    row.lockedVersion===style.project.playStyleId
}
async function projectArt(game){
  const files=new Map()
  function add(file,name,id,dir){
    if((file==="sample.png"||/^uploads\/[\w-]+\.(png|jpg|webp)$/.test(file))&&!files.has(id))
      files.set(id,{file,name:(name||'Artwork').split(' — ')[0].slice(0,65),id,dir})
  }
  if(!entitiesReady(game))return []
  for(const x of game.items)if(!x.archived&&!x.cast&&!x.demo&&usableVariant(x)&&
    Number.isInteger(x.prompt?.style_version))add(x.image,x.name,x.id,x.dir)
  return [...files.values()]
}
function entityCard(src,title,label,open){
  const b=document.createElement("button")
  b.className="entityTile"
  const im=new Image()
  im.alt="";im.loading="lazy";if(src)im.src=src
  const tag=document.createElement("small"),name=document.createElement("strong")
  tag.textContent=label;name.textContent=title
  b.append(im,tag,name);b.onclick=open
  return b
}
function animationOwner(game,record){
  const src=record.source
  if(!src)return null
  const candidates=game.items.filter(x=>usableVariant(x)&&!x.archived)
  if(src.id)return candidates.find(x=>x.id===src.id)
  const matches=candidates.filter(x=>x.image===src.file)
  return matches.length===1?matches[0]:null
}
function animationCard(game,r,linked){
  const wrap=document.createElement('article')
  if(r.redraw){
    const state=document.createElement('p');state.id="redraw-"+r.id;state.textContent=r.redraw.error||"Preparing artwork…"
    const title=document.createElement("strong");title.textContent=r.name+(r.motionGuide?.game?" · "+r.motionGuide.game:"");wrap.append(title,state)
    if(r.redraw.error){
      const retry=document.createElement('button');retry.textContent='Retry redraw'
      retry.onclick=()=>{delete r.redraw.error;retry.remove();followRedraw(game,r,true)}
      wrap.append(retry)
    }else followRedraw(game,r)
    return wrap
  }
  const clips=(r.clips||[]).filter(c=>c.name!=="Setup").map(c=>c.name)
  const pending=localStorage.getItem("animation-pending:"+r.id)
  const label=pending?"Open generation":r.launchOptions?"Start animation":clips.length?clips.join(" · "):["Reference","Split","Fill","Rig","Setup"][r.stage]
  const tile=entityCard(r.ref,linked&&clips.length>1?r.source?.name||r.name:r.name,r.motionGuide?.game?r.motionGuide.game+" · "+label:linked?label:"Animation · "+label,()=>openMotion(r))
  const del=document.createElement("button");del.textContent="Move to Trash"
  del.onclick=()=>trashMotion(game,r)
  wrap.append(tile,del)
  return wrap
}
async function fillUnitAnimations(){
  const game=p,unit=getParent(),box=$("#unitAnimations")
  try{
    const records=(await rigRecords(game)).filter(r=>!r.trashed&&animationOwner(game,r)===unit)
    if(!box.isConnected)return
    box.replaceChildren()
    const matches=await post("generation-history","{}").then(s=>JSON.parse(s).filter(r=>r.video&&r.entityId===unit.id)).catch(()=>[])
    if(!box.isConnected||getParent()!==unit)return
    box.parentElement.querySelector("details.videoReferences")?.remove()
    const references=document.createElement("details")
    references.className="videoReferences"
    const summary=document.createElement("summary")
    summary.textContent="Video references ("+matches.length+")"
    references.append(summary)
    if(matches.length)box.after(references)
    for(const m of matches){
      const card=document.createElement("button")
      card.textContent="Video · "+m.status+" · "+historyDate(m.time)
      card.onclick=()=>showUnitVideo(m.dir)
      references.append(card)
      if(!m.match)continue
      const link=document.createElement("a")
      link.className="button primary"
      link.href="/match.html#"+m.dir.split("/")[1]
      link.textContent="Compare video and rig · "+m.title
      references.append(link)
    }
    if(!records.length){box.append("Choose a motion to create the first animation.");return}
    for(const r of records)box.append(animationCard(game,r,true))
  }catch(e){box.textContent=e.message}
}
function showUnitAnimations(source){
  const item=animationOwner(p,{source})
  if(!item)return openSource(source)
  openDetail(p.items.indexOf(item),true)
  subview="Animations";draw()
}
async function fillEntityShelf(){
  const box=$("#entityShelf"),game=p,seq=++shelfSeq
  for(const [i,root] of game.concepts.entries()){
    const cover=(root.children||[]).map(unitCover).find(Boolean)
    const tile=entityCard(cover?.image||"",root.title||root.type,"",()=>selectConcept(i))
    tile.querySelector("small").remove()
    if(cover?.choice)tile.querySelector("img").outerHTML=choicePreview(cover.choice)
    if(!cover)tile.querySelector("img").outerHTML='<span class=folderCover>'+icon("folder")+'</span>'
    box.append(tile)
  }
  try{
    const records=await rigRecords(game)
    if(!box.isConnected||seq!==shelfSeq)return
    for(const r of records.filter(x=>!x.trashed&&(!game.firstStyleLock||x.updated>=game.firstStyleLock))){
      if(!animationOwner(game,r))box.append(animationCard(game,r,false))
    }
  }catch(e){box.textContent=e.message}
}
async function chooseAnimationSource(){
  const game=p,assets=await projectArt(game)
  if(game!==p)return
  modal("Choose character",'<div class=conceptGrid id=motionChoices></div>')
  const box=$("#motionChoices")
  for(const art of assets)box.append(entityCard(art.file,art.name,"Artwork",()=>{dlg.close();animateArtwork(art)}))
  if(!assets.length)box.textContent="Approve artwork first."
}
function startMotionEntity(){
  if(!entitiesReady(p))return go(1)
  chooseAnimationSource()
}
function openSource(art){
  const i=p.items.indexOf(animationOwner(p,{source:art}))
  if(i>=0&&usableVariant(p.items[i]))return openDetail(i,true)
  entityView={art};go(9)
}
function itemSource(x){return {file:x.image,id:x.id,name:x.name,dir:x.dir}}
async function animateItem(x){
  const game=p,records=await rigRecords(game)
  if(game!==p||getParent()!==x)return
  if(records.some(r=>!r.trashed&&animationOwner(game,r)===x)){
    subview="Animations";draw();return
  }
  return conceptMotion()
}
function animatePlayResult(){
  const v=playgrounds.get(playGame.key),row=v.rows[v.selected]
  if(!canAnimateResult(playGame,row))return go(1)
  if(p!==playGame.project)switchTo(db.games.indexOf(playGame.project))
  animateArtwork({file:row.image,dir:row.dir,name:row.subjects.split(" — ")[0].slice(0,65)})
}
async function animateArtwork(source){
  if(!entitiesReady(p))return go(1)
  const game=p,records=await rigRecords(game)
  if(game!==p)return
  if(animationOwner(game,{source})){showUnitAnimations(source);return}
  const prior=records.find(x=>!x.trashed&&x.source?.file===source.file&&x.source?.id===source.id&&!x.derivedFrom)
  openMotion(prior||{id:crypto.randomUUID(),name:source.name,source})
}
function openMotion(record){
  if(!entitiesReady(p))return go(1)
  if(!p.animatorId){p.animatorId=crypto.randomUUID();save()}
  entityView={record};go(9)
}
function leaveMotionEditor(){
  if(!activeMotion)return
  const view=activeMotion
  activeMotion=null
  view.editor?.pause()
  if(view.editor)view.saving=view.editor.persist()
}
function goToCategory(index){
  page=1
  selectConcept(index)
}
async function focusAnimator(){
  const view=activeMotion
  if(!view)return
  await view.loading
  if(activeMotion!==view)return
  view.editor.focusStage()
  view.host.scrollIntoView({block:"start"})
}
async function rigFromMap(source,map){
  if(!Array.isArray(map.parts)||map.parts.length<2||map.parts.length>80)throw Error("Invalid layer count")
  const surface=()=>Object.assign(document.createElement("canvas"),{width:720,height:560})
  const image=new Image();image.src=source.ref;await image.decode()
  const base=surface().getContext("2d");base.drawImage(image,0,0)
  const pixels=base.getImageData(0,0,720,560)
  const parts=map.parts.map((part,i)=>{
    if(!part.name||!Number.isInteger(part.parent)||part.parent>=i||part.parent<(i?0:-1)||part.joint?.length!==4||!part.joint.every(Number.isFinite))throw Error("Invalid joint "+i)
    const mask=surface().getContext("2d")
    if(part.mask)mask.fill(new Path2D(part.mask))
    return {part,mask:part.mask?mask.getImageData(0,0,720,560).data:null,out:base.createImageData(720,560)}
  })
  for(let j=0;j<pixels.data.length;j+=4){
    if(!pixels.data[j+3])continue
    const dest=parts.findLast(p=>p.mask?.[j+3]>=128)||parts.find(p=>!p.mask)
    if(!dest)throw Error("Layer map leaves uncovered pixels")
    dest.out.data.set(pixels.data.subarray(j,j+4),j)
  }
  const bones=parts.map(({part,out},i)=>{
    const layer=surface(),g=layer.getContext("2d")
    g.putImageData(out,0,0);g.globalCompositeOperation="destination-over"
    for(const [color,path] of part.underlay||[]){g.fillStyle=color;g.fill(new Path2D(path))}
    const [x,y,X,Y]=part.joint
    return {name:String(part.name),parent:part.parent,x,y,X,Y,angle:0,soft:0,visible:true,rgb:[50+i*59%199,50+i*79%199,50+i*109%199],img:layer.toDataURL()}
  })
  return {version:1,id:crypto.randomUUID(),derivedFrom:source.id,source:source.source,updated:Date.now(),kind:"custom",name:map.name||source.name+" copy",ref:source.ref,stage:4,unlockedStage:4,bones,order:bones.map((_,i)=>i),clips:[{name:"Setup",duration:1,power:1,offsets:{},blank:true,keys:{},curves:{}}],current:0,artImported:true,historyLog:["Created separate rig from "+source.name]}
}
async function inspectParts(){
  const session=activeMotion
  if(!session?.editor)return
  await session.editor.persist()
  const source=(await rigRecords(p)).find(x=>x.id===entityView.record.id)
  if(!source?.bones)return toast("Finish rigging to inspect bound layers.")
  modal("Inspect layers",'<div id=partList style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px"></div>')
  const list=$("#partList")
  list.insertAdjacentHTML("afterend",'<details><summary>Build a separate rig from a layer map</summary><p>Use artwork coordinates (720 × 560). List parts back to front with name, parent index, joint [x,y,X,Y] and optional SVG mask. A part without a mask takes the remaining pixels. The new rig starts with a setup pose.</p><textarea aria-label="Layer map" rows=4></textarea><button>Create rig copy</button></details>')
  list.nextElementSibling.querySelector("button").onclick=async()=>{
    try{
      const map=JSON.parse(list.nextElementSibling.querySelector("textarea").value)
      const copy=await rigFromMap(source,map)
      await mutateRig(session.game,copy.id,()=>copy)
      dlg.close();openMotion(copy)
    }catch(error){toast(error.message)}
  }
  for(const [i,b] of source.bones.entries()){
    const card=document.createElement("div")
    const im=new Image();im.src=b.img;im.style.cssText="width:100%;background:#d6dce1"
    card.append(im,(i+1)+" "+b.name);list.append(card)
  }
}
async function drawEntityEditor(){
  const game=p,{record,art}=entityView,main=workspaceMain()
  const source=record?.source||art
  const item=source&&animationOwner(game,{source})
  const concept=item&&variantRoot(item)?.concept
  const folder=concept?game.concepts.findIndex(r=>r.id===concept||r.children?.some(c=>c.id===concept)):-1
  const crumbs=[btn("Entities","go(1)","folder")]
  if(folder>=0)crumbs.push(btn(game.concepts[folder].title,"goToCategory("+folder+")"))
  if(source)crumbs.push(btn(source.name||record?.name||"Artwork","openSource(entityView.record?.source||entityView.art)"))
  else crumbs.push(btn(record.name,"go(1)"))
  if(record&&item)crumbs.push(btn("Animations","showUnitAnimations(entityView.record.source)"))
  crumbs.push(art?btn("Artwork","document.querySelector('.entityArt')?.scrollIntoView()"):btn(item?(record.name===source.name?"Rig":record.name.replace(source.name+" · ","")):"Animation","focusAnimator()"))
  main.innerHTML='<header><nav class=crumbs aria-label="Breadcrumb">'+crumbs.join(icon("chevron-right"))+'</nav>'+(record?.source?btn('Inspect layers','inspectParts()','layers','push'):'')+'</header>'
  if(art){
    main.innerHTML+='<section class=entityArt>'+pic(art.file)+'<div class=chips>'+btn("Animate","animateArtwork(entityView.art)","person-standing","primary")+
      (art.dir?btn("Generation history","openGenerations(entityView.art.dir)","history"):"")+'</div></section>'
    return
  }
  const key=game.animatorId+":"+record.id
  let session=motionSessions.get(key)
  if(!session){
    const host=document.createElement("div")
    host.style.containerType="inline-size"
    session={host,game,key}
    motionSessions.set(key,session)
    session.loading=import("/animator/native.js").then(async m=>{
      const editor=await m.createStudio(host,{...record,record:record.version?record:null,
        save:data=>mutateRig(game,record.id,prior=>{
          if(prior?.trashed||session.deleted)throw Error("Animation is in Trash")
          return data
        }),notice:toast,error:e=>toast("Save failed. "+e.message)})
      session.editor=editor
      if(activeMotion!==session)editor.pause()
    })
  }
  activeMotion=session
  main.append(session.host)
  try{await session.loading;if(activeMotion===session)session.editor.resume()}
  catch(e){motionSessions.delete(key);session.host.textContent="Animation unavailable. "+e.message;console.error(e)}
}

let trashedMotions=[]
async function trashMotion(game,record){
  const key=game.animatorId+":"+record.id
  const session=motionSessions.get(key)
  try{
    await session?.saving
    await mutateRig(game,record.id,prior=>{
      if(!prior)throw Error("Animation not found")
      return {...prior,trashed:true,deletedAt:Date.now()}
    })
    if(session){session.deleted=true;session.editor?.pause();motionSessions.delete(key)}
    trashedMotions=await readMotionTrash()
    draw();toast("Animation moved to Trash")
  }catch(e){toast(e.message)}
}
async function readMotionTrash(){
  const rows=[]
  for(const game of db.games)if(game.animatorId){
    for(const x of await rigRecords(game))if(x.trashed)rows.push({game,id:x.id,name:x.name,deletedAt:x.deletedAt})
  }
  return rows
}
async function restoreMotion(i){
  const {game,id}=trashedMotions[i]
  let restored
  await mutateRig(game,id,x=>{
    if(!x?.trashed)throw Error("Trash changed")
    restored={...x,trashed:false,deletedAt:null};return restored
  })
  trashedMotions=await readMotionTrash()
  dlg.close();db.current=db.games.indexOf(game);p=game;save();
  if(animationOwner(game,restored))showUnitAnimations(restored.source);else go(1)
}
async function purgeMotions(rows,projects){
  for(const {game,id,deletedAt} of rows)await mutateRig(game,id,x=>{
    if(!x?.trashed||x.deletedAt!==deletedAt)throw Error("Trash changed. Review it again.")
    return null
  })
  for(const {game} of projects)if(game.animatorId){
    const database=await animationStore(game.animatorId)
    await new Promise((ok,no)=>{
      const tx=database.transaction("characters","readwrite")
      tx.objectStore("characters").clear()
      tx.oncomplete=ok;tx.onabort=()=>no(tx.error)
    })
    for(const [key,s] of motionSessions)if(s.game===game){s.deleted=true;motionSessions.delete(key)}
  }
}
const suggestions = new Map()
function motionContext(target){
  const item=target.image?target:p.items.find(x=>x.concept===target.id&&x.image&&!x.archived&&x.kind!==8)
  const text=[target.name,target.title,target.brief,target.prompt?.direction,typeof target.prompt==="string"?target.prompt:""].filter(Boolean).join(" ")
  return {file:item?.image,text}
}
function motionSection(target){
  if(!target||(!target.kind&&!humanType(target.type))||(target.kind&&![1,8].includes(target.kind)))return ""
  if(!motionContext(target).file)return ""
  return '<div class="motionSection"><div class=row><h3>Motion references</h3>'+btn("Explore motion","conceptMotion()","search","push")+'</div><div id=motionSuggestions>Finding clips for this character…</div></div>'
}
function motionOwner(){return getParent()||planForm()}
async function findMotion(target,query=""){
  const {file,text}=motionContext(target)
  const key=JSON.stringify([file,text,query])
  if(suggestions.has(key))return suggestions.get(key)
  const task=(async()=>{
    const req={type:"Animations",tags:[],offset:0,q:query||text.slice(0,120)}
    if(!query&&file){
      const im=new Image();im.src=file;await im.decode()
      const c=document.createElement("canvas")
      const scale=Math.min(1,360/Math.max(im.width,im.height))
      c.width=Math.round(im.width*scale);c.height=Math.round(im.height*scale)
      c.getContext('2d').drawImage(im,0,0,c.width,c.height)
      req.image=c.toDataURL('image/png')
    }
    const r=JSON.parse(await post("explorer",JSON.stringify(req)))
    return r.items.filter(x=>x.rig&&x.clips?.length)
  })()
  suggestions.set(key,task)
  try{return await task}catch(e){suggestions.delete(key);throw e}
}
function motionTile(x,fn){
  const info=x.bones?x.bones+" bones":"frames"
  const tile=entityCard(x.file,x.name,x.game.split(":")[0]+" · "+x.clips.length+" clips · "+info,fn)
  tile.title=x.clips.join(", ")
  return tile
}
async function suggestMotion(){
  const target=motionOwner(),box=$("#motionSuggestions")
  try{
    const items=target.motionRefs?.length?target.motionRefs:await findMotion(target)
    if(!box.isConnected)return
    box.textContent=!items.length?"No playable references found. Try a search.":target.motionRefs?.length?"Saved for this character":"Suggested from this concept"
    const grid=document.createElement("div");grid.className="conceptGrid"
    for(const x of items.slice(0,3))grid.append(motionTile(x,()=>conceptMotion(x)))
    box.append(grid)
  }catch{box.textContent="Motion suggestions unavailable. Search clips manually."}
}
function prepareMotionReference(x,s,target,view){
  const captured=s.captureMotion()
  if(!captured)throw Error("Wait for a playable clip first.")
  const name=x.clips[s.clip],seconds=Math.max(.5,Math.min(6,Math.round(captured.duration*10)/10))
  const loop=/idle|walk|run|fly|swim|loop/i.test(name)
  const panel=document.createElement("section")
  panel.className="motionConfirm"
  panel.innerHTML='<h3>'+esc(name)+'</h3><p>Redraw the approved character as separate parts, fit a new rig and animate it to match this clip. The existing artwork and rigs stay unchanged.</p><img style="max-height:260px;object-fit:contain" alt="16 motion samples"><label>Duration in seconds</label><input aria-label="Motion duration" type=number min=.5 max=6 step=.1 value="'+seconds+'"><label><input type=checkbox '+(loop?'checked':'')+'> Loop</label><label>Optional direction</label><textarea rows=2 placeholder="What should change?"></textarea><button class="primary wide">Redraw and animate</button><p role=status></p>'
  panel.querySelector("img").src=captured.sheet
  view.querySelector('.motionConfirm')?.remove()
  view.prepend(panel);panel.scrollIntoView({block:'nearest'})
  const start=panel.querySelector("button")
  start.onclick=async()=>{
    const duration=panel.querySelector('input[type=number]')
    if(!duration.value||!duration.reportValidity()||s.clip!==captured.index)return
    const game=p,source=itemSource(target),id=crypto.randomUUID()
    const guide={id,game:x.game,character:x.name,rig:x.rig,clip:name,index:captured.index,duration:captured.duration,seconds:duration.valueAsNumber,loop:panel.querySelector('[type=checkbox]').checked,samples:captured.samples,notes:panel.querySelector('textarea').value.trim().slice(0,900)}
    start.disabled=true
    try{
      await ensureRigLink(game)
      const im=new Image();im.src=source.file;await im.decode()
      const canvas=Object.assign(document.createElement('canvas'),{width:720,height:560})
      const scale=Math.min(650/im.width,500/im.height)
      canvas.getContext('2d').drawImage(im,(720-im.width*scale)/2,(560-im.height*scale)/2,im.width*scale,im.height*scale)
      const record={id,name:source.name+' · '+name,source,ref:canvas.toDataURL(),updated:Date.now(),motionGuide:guide,redraw:{sheet:captured.sheet}}
      await mutateRig(game,id,()=>record)
      if(panel.isConnected){dlg.close();showUnitAnimations(source)}
      followRedraw(game,record)
    }catch(e){panel.querySelector('[role=status]').textContent=e.message;start.disabled=false}
  }
}
const activeRedraws=new Map()
async function followRedraw(game,record,retry=false){
  if(activeRedraws.has(record.id)||record.trashed)return
  const id=record.id
  activeRedraws.set(id,true)
  const status=()=>document.getElementById("redraw-"+id)
  try{
    let action=retry?"retry":"start"
    const guide=record.motionGuide
    for(;;){
      const payload=action==="poll"?undefined:{reference:record.ref,motionSheet:record.redraw.sheet,motionGuide:guide,prompt:"Redraw for "+guide.clip}
      const r=await fetch('/animator/api/job',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,route:'redraw',action,payload,name:record.name})})
      const state=await r.json()
      if(state.error)throw Error(state.error)
      if(state.result){
        const {bones,order,timing}=state.result
        const motionGuide={...guide,timing}
        const options={motionGuide,seconds:guide.seconds,frames:Math.round(guide.seconds*30),once:!guide.loop,description:'Match the reference motion '+guide.clip+'. '+guide.notes}
        const ready={...record,version:1,kind:'custom',motionGuide,bones,order,stage:4,unlockedStage:4,current:0,artImported:true,historyLog:['Redrawn for '+guide.clip],clips:[{name:'Setup',blank:true,keys:{},curves:{},duration:1,power:1,offsets:{}}],launchOptions:options}
        delete ready.redraw
        let installed=false
        await mutateRig(game,id,old=>{if(!old?.redraw||old.trashed)return old;installed=true;return ready})
        if(installed&&status()&&game===p)openMotion(ready)
        return
      }
      if(state.status!=="Running")throw Error("Redraw interrupted.")
      if(status())status().textContent=["Preparing","Planning separate parts","Redrawing artwork","Fitting joints","Repairing mismatched parts"][state.stage]||"Processing"
      action="poll";await new Promise(resolve=>setTimeout(resolve,1800))
    }
  }catch(e){
    record.redraw.error=e.message
    await mutateRig(game,id,old=>old?.redraw?{...old,redraw:record.redraw}:old)
    if(status())fillUnitAnimations()
  }finally{activeRedraws.delete(id)}
}
async function conceptMotion(selected,onPick,forPose=false){
  const target=motionOwner(),{text}=motionContext(target)
  modal("Motion · "+(target.name||target.title||"Character"),(onPick?'<button id="backVideo">'+(forPose?'Back to poses':'Back to video draft')+'</button><p>Preview a clip and use its poses to describe the motion.</p>':'<p>Choose a clip to guide a new animation. Save a clip to bookmark it.</p>')+
    '<form id="motionQuery" class="row"><input type=search aria-label="Find character motion" placeholder="Search characters or clips"><button>Search</button></form><div id="motionMatches" class=conceptGrid></div>')
  if(!forPose&&(onPick||getParent()))routeDialog(onPick?"picker":"motion")
  if(onPick)dlg.querySelector("#backVideo").onclick=()=>onPick(null)
  const box=dlg.querySelector('#motionMatches')
  let seq=0
  function play(x){
    box.querySelector('.referencePlayer')?.remove()
    const view=document.createElement('div');view.className='referencePlayer explorerPlayer'
    view.style.gridColumn="1/-1";box.prepend(view)
    const s={key:x.key,inline:true,selected:0,clip:x.clip??Math.max(0,x.clips.findIndex(n=>/idle|stand/i.test(n))),items:[{...x,id:x.rig,kind:x.format}]}
    view.innerHTML='<b>'+esc(x.name)+' · '+esc(x.format)+'</b>'+rigPanel(x,s)
    const pin=document.createElement('button')
    const matches=r=>r.key===x.key&&r.rig===x.rig&&r.clip===s.clip
    const update=()=>pin.textContent=target.motionRefs?.some(matches)?"Remove saved clip":"Save clip for this character"
    pin.onclick=()=>{
      if(target.motionRefs?.some(matches))target.motionRefs=target.motionRefs.filter(r=>!matches(r))
      else (target.motionRefs??=[]).push({...x,clip:s.clip})
      save();update()
    }
    for(const event of ['click','change'])view.addEventListener(event,()=>queueMicrotask(update))
    update();view.prepend(pin)
    if(onPick){
      const choose=document.createElement("button");choose.className="primary";choose.textContent=forPose?"Use for pose":"Use for video"
      choose.onclick=()=>{
        try{
          const captured=s.captureMotion?.()
          if(!captured||captured.index!==s.clip)throw Error("Wait for the clip to load.")
          onPick({...captured,key:x.key,rig:x.rig,name:x.name,clip:x.clips[s.clip]})
        }catch(e){toast(e.message)}
      }
      view.prepend(choose)
    }else if(usableVariant(target)){
      const use=document.createElement("button");use.className="primary";use.textContent="Use this motion"
      use.onclick=()=>{try{prepareMotionReference(x,s,target,view)}catch(e){toast(e.message)}}
      view.prepend(use)
    }
    view.scrollIntoView({block:"nearest"})
  }
  async function load(q){
    const token=++seq
    box.textContent="Searching Atlas…"
    try{
      const rows=await findMotion(target,q)
      if(token!==seq||!box.isConnected)return
      box.replaceChildren()
      for(const x of [...(q?[]:target.motionRefs||[]),...rows])box.append(motionTile(x,()=>play(x)))
      if(!box.childElementCount)box.textContent="No matching clips."
      if(selected&&!q)play(selected)
    }catch(e){box.textContent=e.message}
  }
  dlg.querySelector('#motionQuery').onsubmit=e=>{e.preventDefault();load(e.target.querySelector('input').value.trim())}
  dlg.addEventListener('close',()=>{box.remove();if($("#motionSuggestions"))suggestMotion()},{once:true})
  await load("")
}
