// Detect the actual image rectangle inside the transparent studio padding.
'use strict'
const matteCache=new WeakMap()
function matteInfo(source){
 if(matteCache.has(source))return matteCache.get(source)
 const pixels=source.getContext('2d').getImageData(0,0,W,H).data
 let l=W,r=-1,u=H,d=-1,count=0
 for(let k=0;k<W*H;k++)if(pixels[k*4+3]>48){
 const x=k%W,y=Math.floor(k/W)
 l=Math.min(l,x);r=Math.max(r,x);u=Math.min(u,y);d=Math.max(d,y);count++
 }
 const border=[]
 if(count){
 for(let x=l;x<=r;x++)border.push(u*W+x,d*W+x)
 for(let y=u+1;y<d;y++)border.push(y*W+l,y*W+r)
 }
 const rgb=[0,1,2].map(c=>border.map(i=>pixels[i*4+c]).sort((a,b)=>a-b)[border.length>>1])
 const distance=i=>Math.max(...rgb.map((v,c)=>Math.abs(pixels[i*4+c]-v)))
 const result={opaque:count>0&&count/((r-l+1)*(d-u+1))>.98&&border.filter(i=>pixels[i*4+3]>48).length>border.length*.9,
 uniform:border.filter(i=>distance(i)<26).length>border.length*.65,rgb,border,count}
 matteCache.set(source,result);return result
}
function stripBorder(source,tolerance){
 const {border,rgb}=matteInfo(source),out=surface(),g=out.getContext('2d')
 const image=source.getContext('2d').getImageData(0,0,W,H),a=image.data
 const queue=new Int32Array(W*H)
 let end=0
 function push(i){
 const j=i*4
 if(!a[j+3]||Math.max(Math.abs(a[j]-rgb[0]),Math.abs(a[j+1]-rgb[1]),Math.abs(a[j+2]-rgb[2]))>tolerance)return
 a[j+3]=0;queue[end++]=i
 }
 border.forEach(push)
 for(let k=0;k<end;k++){
 let i=queue[k]
 if(i%W)push(i-1)
 if(i%W<W-1)push(i+1)
 if(i>=W)push(i-W)
 if(i<W*(H-1))push(i+W)
 }
 // Undo the matte on antialiased silhouette pixels using nearby interior ink.
 const edge=new Set()
 for(let k=0;k<end;k++){
 const i=queue[k]
 for(const delta of [-W,W,-1,1]){
 const j=i+delta
 if(!a[j*4+3]||edge.has(j))continue
 let inside=j+2*delta
 if(!a[inside*4+3])continue
 let contrast=0,projection=0
 for(let c=0;c<3;c++){
 const v=a[inside*4+c]-rgb[c]
 contrast+=v*v;projection+=v*(a[j*4+c]-rgb[c])
 }
 if(contrast<6400||projection<=0||projection>=contrast)continue
 const alpha=projection/contrast
 if(rgb.some((v,c)=>Math.abs(a[j*4+c]-v-alpha*(a[inside*4+c]-v))>24))continue
 for(let c=0;c<3;c++)a[j*4+c]=rgb[c]+(a[j*4+c]-rgb[c])/alpha
 a[j*4+3]*=alpha
 edge.add(j)
 }
 }
 g.putImageData(image,0,0)
 return out
}
function foreground(source,next,force=false){
 const info=matteInfo(source)
 if(!info.opaque&&!force)return next(source)
 aiOpen();note('Split background · review cutout','h2')
 note(info.uniform?'A solid background was detected. Check the silhouette before continuing.':'This background varies. Only matching pixels connected to the border are removed. Check the preview carefully.')
 const preview=surface(),g=preview.getContext('2d')
 preview.style.cssText='max-height:42vh;object-fit:contain;background:repeating-conic-gradient(#344458 0 25%,#51657b 0 50%) 0/24px 24px'
 aiModal.append(preview)
 const label=note('','label'),slider=document.createElement('input')
 slider.type='range';slider.min=0;slider.max=125;slider.value=36
 slider.setAttribute('aria-label','Background tolerance')
 let cut
 const apply=btn('Use cutout →',()=>{aiModal.close();next(cut)},true)
 function update(){
 cut=stripBorder(source,+slider.value)
 g.clearRect(0,0,W,H);g.drawImage(cut,0,0)
 const left=matteInfo(cut).count
 label.textContent='Tolerance '+slider.value+' · '+(info.count-left).toLocaleString()+' pixels removed'
 apply.disabled=!left||left>=info.count
 }
 slider.oninput=update;update()
 aiModal.append(slider,apply,btn('Keep background',()=>{aiModal.close();next(source)}),btn('Cancel',aiClose))
}
function repairMatte(){
 foreground(ref,async source=>{
 if(source===ref)return
 const name=(window.projectName||kind)+' · Cutout'
 if(typeof persist==='function'&&!await persist())return
 ref=source;artImported=true
 bones=bones.map(({name,parent,x,y,X,Y})=>({name,parent,x,y,X,Y,angle:0,soft:0,visible:true,img:surface()}))
 kind='custom';sel=0;clip={name:'Setup',duration:1,power:1,offsets:{},keys:{},frames:60,blank:true};clips=[clip]
 historyLog=['Cleaned background · original saved separately'];split();unlockedStage=1
 if(typeof enter==='function')enter(name,crypto.randomUUID())
 go(1)
 if(typeof persist==='function')await persist()
 })
}


let step=3,side=0,playing=false,t=0,showBones=true,mesh=false,list=false,solo=false,mask=true,drag=null,redo=[],undo=[],timer,dirty=true
const stages=['Reference','Split','Fill','Spine','Animation'],tips=['Choose a sample or import a transparent character. Drag the gold handles to fit the template.','Check the color masks. Paint over the character to assign pixels to the selected layer.','Isolate a layer and paint behind its visible pixels to cover gaps.','Drag gold joints to adjust the skeleton. Rotate a part to test the bind.','Play a loop, refine its motion and inspect each layer in the preview.']
const btn=(name,cb,active=false)=>{let e=document.createElement('button');e.textContent=name;e.classList.toggle('active',active);e.onclick=cb;return e}
function tell(s){$('toast').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('toast').textContent='',3400)}
function log(s){historyLog.unshift(s);dirty=true}
let paintingLayer=false,unlockedStage=4
function projectProgress(p){
 // Older editors saved full access even for untouched single-layer imports.
 if(p.stage===0&&p.kind==='custom'&&p.bones?.length===1&&p.clips.length===1&&['Setup','Motion'].includes(p.clips[0].name)&&!p.clips[0].description&&
    p.historyLog.length===2&&p.historyLog.includes('Created from image')&&p.historyLog.includes('Split image by distance to bones')&&
    (p.unlockedStage===4||p.unlockedStage==null))return 0
 if(Number.isInteger(p.unlockedStage)&&p.unlockedStage>=0&&p.unlockedStage<=4)return p.unlockedStage
 if(!p.artImported||p.kind==='tomato'||p.historyLog.includes('Confirmed skeleton')||p.clips.some(c=>c.description||c.blank))return 4
 return Number.isInteger(p.stage)&&p.stage>=0&&p.stage<=4?p.stage:3
}
function workflowStatus(){
 const bar=$('workflow'),progress=document.createElement('div'),info=document.createElement('div')
 const label=document.createElement('b'),count=document.createElement('small'),status=document.createElement('strong'),detail=document.createElement('small')
 const n=unlockedStage,one=bones.length===1,active=job&&job.id===projectIdentity()
 label.textContent='Step '+(n+1)+' of 5 · '+stages[n]
 count.textContent=n+' stages confirmed'+(step!==n?' · Viewing '+stages[step]:'')
 status.textContent=n===4?'Ready to animate':'Waiting for you'
 detail.textContent=[
 one?'Select Split & fill to process this image automatically.':'Fit the gold handles to the reference, then confirm to create the split.',
 one?'Only one layer. Return to Reference for separate body parts, or confirm to continue.':'Check the layer masks, then confirm the split to unlock Fill.',
 'Check hidden areas and apply any fills, then confirm to unlock Spine.',
 'Test joint movement, then confirm the rig to unlock Animation.',
 'Edit a clip or generate a new animation. No generation running.'
 ][n]
 if(step===1||step===2){
 label.textContent='Step '+(step+1)+' of 5 · '+stages[step]
 count.textContent='Unlocked through '+stages[n]
 status.textContent=paintingLayer?'Editing · '+bones[sel].name:'Inspect only · idle'
 detail.textContent=step===1?'Review layer boundaries with Masks or Solo. Enable Edit masks to paint.':'Review hidden areas. Apply a fill or explicitly skip this step.'
 if(matteInfo(ref).opaque){status.textContent='Opaque background';detail.textContent='The background is included in the layers. Clean it in a new copy before continuing.'}
 }
 if(artworkOnly()&&step===0){status.textContent="Ready to split";detail.textContent="Choose Split & fill · ImageGen to prepare the artwork."}
 if(artworkOnly()&&step>=2){
 status.textContent=step===2?'Artwork ready':'Waiting for you'
 detail.textContent=step===2?bones.length+' layers · '+bones.filter(b=>b.added).length+' extended behind overlaps. No rig yet.':'Generate the skeleton from the finished artwork.'
 }
 progress.append(label,count);info.append(status,detail);bar.replaceChildren(progress,info)
 if(active){
 status.textContent=job.error?'Stopped':job.stage===6?'Review ready':'Astra working'
 detail.textContent=job.error||steps[job.stage]
 bar.append(btn('View job',expand))
 }else if((step===1||step===2)&&matteInfo(ref).opaque)bar.append(btn('Clean background in copy',repairMatte))
 else if(step!==n||side!==0)bar.append(btn('Return to '+stages[n],()=>go(n)))
}
function completeStage(){
 if(step===unlockedStage&&!(step===2&&historyLog[0]==="Skipped fill"))log('Confirmed '+stages[step])
 if(step===unlockedStage&&step<4)unlockedStage++
 go(step+1)
}
function confirmRig(){log('Confirmed skeleton');completeStage()}
const hiddenPreview=new Set()
let fillView='After'
function fillInspector(){return step===2&&(artworkOnly()||bones.some(b=>b.fillSource==='ImageGen'))}
function inspectPart(i){
 const nearby=$('panel').scrollTop
 sel=i
 if(!solo&&!paintingLayer){
 if(hiddenPreview.has(i))hiddenPreview.delete(i)
 else hiddenPreview.add(i)
 }
 ui();$('panel').scrollTop=nearby
}
function drawFillPreview(){
 const before=fillView==='Before',highlight=fillView==='Highlight fill'
 const front=surface(),fg=front.getContext('2d'),overlay=surface(),color=overlay.getContext('2d')
 if(!before&&!highlight){
 for(const i of order)if(bones[i].visible&&(solo?sel===i:!hiddenPreview.has(i)))ctx.drawImage(bones[i].img,0,0)
 return
 }
 // Reconstruct the full occluder stack even for a hidden preview tile.
 const cuts=new Map()
 for(const i of order.slice().reverse()){
 const part=bones[i],show=part.visible&&(solo?sel===i:!hiddenPreview.has(i))
 if(show&&part.added){
 const c=surface(),g=c.getContext('2d')
 g.drawImage(part.img,0,0)
 g.globalCompositeOperation=before?'destination-out':'destination-in'
 g.drawImage(front,0,0)
 if(highlight)color.drawImage(c,0,0)
 else cuts.set(i,c)
 }
 fg.drawImage(part.img,0,0)
 }
 for(const i of order)if(bones[i].visible&&(solo?sel===i:!hiddenPreview.has(i)))ctx.drawImage(cuts.get(i)||bones[i].img,0,0)
 if(highlight){
 color.globalCompositeOperation='source-in';color.fillStyle='#00ffd0';color.fillRect(0,0,W,H)
 ctx.save();ctx.globalAlpha=.78;ctx.drawImage(overlay,0,0);ctx.restore()
 }
}
function go(n){if(!Number.isInteger(n)||n<0||n>unlockedStage)return;hiddenPreview.clear();fillView="After";drag=null;paintingLayer=false;if(n===1)mask=false;stopTest();testPose={};tool="Rotate";editMode="";eraseMode=false;step=n;side=0;showBones=n===4&&clip?.bow?false:n>=3||n===0;list=false;solo=false;mesh=false;playing=false;t=0;ui()}
function start(type){unlockedStage=4;makeRig(type);bones.forEach(bounds);undo=[];redo=[];$('chooser').close();go(3)}
function select(i){stopTest();editMode="";sel=i;ui()}
function ui(){document.body.classList.toggle("animating",step===4);buildSheet();workflowStatus()
 dirty=true
 $('title').textContent=({tomato:'Tomato · Non-humanoid',person:'Courier · Humanoid',cat:'Ember · Non-humanoid',snake:'Ripple · Non-humanoid'})[kind]+(artImported?' / Imported':'')
 $('hint').textContent=tips[step]
 $('tabs').replaceChildren(...stages.map((n,i)=>{
 const tab=btn(n,()=>go(i),step===i)
 tab.disabled=i>unlockedStage
 tab.classList.toggle('done',i<unlockedStage)
 if(tab.disabled)tab.title='Complete '+stages[i-1]+' to unlock '+n
 if(step===i)tab.setAttribute('aria-current','step')
 return tab
 }))
 $('side').replaceChildren(...[step===4?'Motion':stages[step],step===4?'Animations':'Layers','Log'].map((n,i)=>btn(n,()=>{side=i;ui()},side===i)))
 let tools=$('tools');tools.replaceChildren()
 if(step!==0)tools.append(btn('Layers',()=>{list=!list;ui()},list),btn('Solo',()=>{solo=!solo;ui()},solo))
 if(fillInspector()){
 for(const mode of ['Before','After','Highlight fill']){
 const button=btn(mode,()=>{fillView=mode;ui()},fillView===mode)
 button.setAttribute('aria-pressed',String(fillView===mode));tools.append(button)
 }
 }
 if(step===1||step===2){
 $('hint').textContent=paintingLayer?'Brush active · Drag to edit the selected layer.':'Preview only · Dragging will not change the artwork.'
 tools.append(btn(paintingLayer?'Done editing':step===1?'Edit masks':'Paint fill',()=>{paintingLayer=!paintingLayer;eraseMode=false;hiddenPreview.clear();fillView='After';ui()},paintingLayer))
 }
 if(step===1)tools.append(btn('Masks',()=>{mask=!mask;ui()},mask))
 if(!artworkOnly()&&step!==1&&step!==2)tools.append(btn('Bones',()=>{showBones=!showBones;ui()},showBones))
 if(!artworkOnly()&&step>=3)tools.append(btn('Mesh',()=>{mesh=!mesh;editMode="";ui()},mesh))
 if(!artworkOnly())toolBar(tools);let full=btn('⛶',()=>document.fullscreenElement?document.exitFullscreen():$('stage').requestFullscreen());full.style.marginLeft='auto';tools.append(full)
 $('layers').replaceChildren()
 function row(i){let d=document.createElement('div');d.className='row';d.append(btn(bones[i].visible?'◉':'○',()=>{snapshot();bones[i].visible=!bones[i].visible;ui()}),btn(bones[i].name,()=>select(i),i===sel));return d}
 if(list)order.slice().reverse().forEach(i=>$('layers').append(row(i)))
 $('play').textContent=playing?'Ⅱ Pause':'▶ Play'
 let setup=unlockedStage<4
 $('export').disabled=setup
 if(step>=3)$('hint').textContent='Drag a bone to rotate it. Drag its base to move it. In Animation, changes automatically set a key.'
 if(window.projectName)$('title').textContent=window.projectName
 if(kind==='tomato'&&step===1)$('hint').textContent='Select a layer and turn on Solo to see the visible cutout. Switch to Fill to see the completed layer.'
 $('play').disabled=$('time').disabled=$('speed').disabled=setup
 if(setup)$('play').textContent='Animation locked'
 let panel=$('panel'),b=bones[sel];panel.replaceChildren()
 function add(tag,text,cls=''){let e=document.createElement(tag);e.textContent=text;e.className=cls;panel.append(e);return e}
 function action(s,f,primary=false){panel.append(btn(s,f,primary))}
 function range(title,v,min,max,inc,f){let l=add('label',''),s=document.createElement('span'),r=document.createElement('input');r.type='range';r.min=min;r.max=max;r.step=inc;r.value=v;let adjusting=false;r.onchange=()=>adjusting=false;r.oninput=()=>{if(!adjusting&&title!=="Brush radius"){snapshot();adjusting=true}s.textContent=title+' · '+r.value;f(+r.value);dirty=true};s.textContent=title+' · '+v;l.append(s,r)}
 function picker(){let s=add('select','');s.setAttribute('aria-label','Selected part');bones.forEach((a,i)=>s.add(new Option(a.name,i)));s.value=sel;s.onchange=()=>select(+s.value)}
 if(artworkOnly()){
 showBones=false
 $('hint').textContent=step===3?'No skeleton yet. Generate a fresh rig for these layers.':'Artwork only · Skeleton generation starts in Spine.'
 if(step===3&&side===0){
 add('h2','Spine · '+bones.length+' artwork layers')
 action('Generate rig · Astra 6.3',bindArtwork,true);return
 }
 }
 if(fillInspector()&&side===0){
 add('h2','ImageGen · Fill')
 $('hint').textContent=fillView==='Highlight fill'?'Mint shows hidden artwork through the layers above it.':fillView==='Before'?'Before fill · Hide a foreground part to see the original gaps.':'After fill · Hide a foreground part to reveal the artwork beneath it.'
 action('Continue to Spine →',completeStage,true)
 add('p',paintingLayer?'Choose the layer to paint.':solo?'Solo · Select a tile to inspect one part.': 'Click a tile to hide or restore that part. Solo isolates one layer.')
 const reset=btn('Show assembled character',()=>{solo=false;hiddenPreview.clear();fillView='After';ui()},!solo&&!hiddenPreview.size&&fillView==='After')
 panel.append(reset)
 const details=add('details','')
 const summary=document.createElement('summary')
 summary.textContent='How ImageGen fills hidden areas'
 details.append(summary,'ImageGen redraws a sheet of cutouts using the original picture for context. Only additions behind opaque front layers are kept. Highlight fill shows the overlap in mint. Visibility changes here are preview only.')
 if(!solo&&hiddenPreview.size)add('small','Hidden · '+[...hiddenPreview].map(i=>bones[i].name).join(', '))
 const gallery=add('div','')
 gallery.style.cssText='display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px'
 bones.forEach((part,i)=>{
 const hidden=!solo&&hiddenPreview.has(i)
 const tile=btn('',()=>inspectPart(i),sel===i&&(solo||paintingLayer)),im=new Image(),box=part.box
 tile.setAttribute('aria-label',(solo||paintingLayer?'Select ':hidden?'Show ':'Hide ')+part.name)
 tile.setAttribute('aria-pressed',String(solo?sel===i:!hidden))
 tile.style.cssText='font-size:11px;overflow-wrap:anywhere;white-space:normal;padding:4px'
 if(box){const c=surface(86,76),scale=Math.min(82/box.w,72/box.h)
 c.getContext('2d').drawImage(part.img,box.x,box.y,box.w,box.h,(86-box.w*scale)/2,(76-box.h*scale)/2,box.w*scale,box.h*scale)
 im.src=c.toDataURL();im.style.cssText='width:100%;display:block;background:#243342';tile.append(im)}
 if(hidden){im.style.opacity='.3';tile.style.borderStyle='dashed'}
 const caption=document.createElement('span')
 caption.style.cssText='display:block;font-size:10px;margin-top:3px'
 caption.textContent=hidden?'Hidden':part.added?'+'+part.added.toLocaleString()+' px':'Original'
 tile.append(part.name,caption);gallery.append(tile)
 })
 if(!paintingLayer){action('Fill all layers again · ImageGen',()=>prepareArt(ref,true));return}
 }
 if(side===2){add('h2','Project log');historyLog.forEach(s=>add('div',s,'card'));return}
 if(side===1){
 if(step===4){add('h2','Saved motions');clips.forEach(c=>action(c.name+' · '+c.duration+' s',()=>{clip=c;go(4)},c===clip));return}
 add('h2','Layer order');add('p','Front to back. Hidden parts are excluded from export.')
 const moves=add('div','','row')
 for(const [name,delta] of [['Forward one',1],['Back one',-1]]){
 const at=order.indexOf(sel),to=at+delta
 const control=btn(name,()=>{snapshot();[order[at],order[to]]=[order[to],order[at]];ui()})
 control.disabled=to<0||to>=order.length
 moves.append(control)
 }
 action('Bring selected to front',()=>{snapshot();order=order.filter(i=>i!==sel).concat(sel);ui()})
 action('Send selected to back',()=>{snapshot();order=[sel,...order.filter(i=>i!==sel)];ui()})
 order.slice().reverse().forEach(i=>panel.append(row(i)));return
 }
 if(step===0){
 if(kind==='tomato'){add('h2','Original illustration');add('p','Hand-fitted layer masks and completed contours.');action('Review split →',()=>go(1),true);return}add('div',kind==='custom'?'Custom · '+bones.length+' layer(s)':kind==='person'?'Humanoid · paired arms and legs':kind==='cat'?'Non-humanoid · four legs and tail':'Non-humanoid · flexible chain','card')
 action('Split & fill · ImageGen',()=>prepareArt(ref),true)
 add('p','Creates and fills all artwork layers. Generate the skeleton later in Spine.')
 if(kind==='custom'&&bones.length===1)for(const [type,label] of [['person','Humanoid'],['cat','Four legs'],['snake','Flexible chain']]){
   action('Fit template · '+label,()=>{
     const source=ref
     makeRig(type);ref=source;artImported=true;undo=[];redo=[];unlockedStage=0
     split();go(0)
   })
 }
 if(artworkOnly()||kind==='custom'&&bones.length===1)return
 add('p','Manual split uses the current bones. With one bone the entire image stays together.')

 if(unlockedStage===0){
 action('Manual split by current bones →',()=>foreground(ref,source=>{ref=source;split();completeStage()}),true)
 return
 }
 action('Split by fitted bones →',()=>{if(confirm('Replace all layers with a new split from the reference?')){split();unlockedStage=1;go(1)}},true)
 action('Keep existing layers →',()=>go(1))
 }else if(step<=2){
 if(step===1)action('Split & fill · ImageGen',()=>prepareArt(ref),true)
 add('h2',step===1?'Refine the split':'Complete hidden areas');picker()
 add('p',step===1?'Use Solo to check this part. Edit masks enables reassignment of original pixels.':'Use Paint fill or generate a layer. Continuing alone does not generate a fill.')
 if(paintingLayer)range('Brush radius',brush,2,60,1,v=>brush=v)
 if(step===2){
 aiPanel('fill',action)
 action(eraseMode?'✓ Eraser · switch to paint':'Erase pixels',()=>{paintingLayer=true;eraseMode=!eraseMode;ui()},eraseMode)
 action('Reset selected layer',()=>{
 if(!b.original)return tell('No brush edits since this layer was loaded.')
 snapshot([sel]);b.img=surface();b.img.getContext('2d').drawImage(b.original,0,0);bounds(b);ui()
 })
 action('Clear entire layer',()=>{if(confirm('Clear '+b.name+'? Undo is available.')){snapshot([sel]);b.img=surface();bounds(b);ui()}})
 if(!artworkOnly())action('Extend joint edges · 6 px',()=>extendJoint(b))
 let input=add('input','');input.type='color';input.value=paint;input.oninput=()=>paint=input.value;input.setAttribute('aria-label','Fill color');add('p','Shift-click the artwork to sample a color. Edge extension copies nearby colors around the pivot.')}

 action('Replace with aligned PNG',()=>pick('image/png',async f=>{let im=await loadImage(await read(f));snapshot([sel]);b.img=surface();b.img.getContext('2d').drawImage(im,0,0,W,H);bounds(b);log('Replaced '+b.name);ui()}))
 add('p','Replacement layers use the full 720 × 560 canvas.','muted')
 const filled=bones.some(b=>b.fillSource||b.filled)
 action(step===1?'Confirm split & continue to Fill →':filled?'Confirm fill & continue to Spine →':'Skip fill & continue to Spine →',()=>{if(step===2&&!filled)log('Skipped fill');completeStage()},true)
 if(step===unlockedStage&&step===1)panel.prepend(panel.lastChild)
 }else if(step===3){
 poseInspector(add);add('h2','Setup · bind settings');add('div',bones.length+' bones · '+bones.filter(b=>b.visible&&b.box).length+' visible parts','card');picker()
 range('Setup rotation in degrees',b.angle,-100,100,1,v=>b.angle=v)
 meshPanel(b,add,range,action)
 add('p','Softness blends the selected part with its parent near the pivot. Move joints in the rest pose.')
 action('Reset rotations',()=>{snapshot();bones.forEach(b=>b.angle=0);ui()})
 action('Add child bone',()=>{snapshot();let id=bones.length;bones.push({name:'Extra '+id,parent:sel,x:b.X,y:b.Y,X:b.X+40,Y:b.Y-35,angle:0,soft:0,img:surface(),box:null,visible:true});order.push(id);select(id);tell('Use Split to assign pixels to the new bone.')})
 action('Confirm rig & animate →',confirmRig,true)
 if(step===unlockedStage)panel.prepend(panel.lastChild)
 }else{
 aiPanel('motion',action);action('Review current animation',reviewCurrent)
 if(requestsBurst(clip.description||'')&&!clip.burst)action('Create burst version',repairBurst,true)
 if(clip.burst){
 add('div','Tomato burst · frame '+clip.burst.frame+' · baked effect after this point','card')
 range('Burst frame',clip.burst.frame,1,clip.frames-1,1,v=>clip.burst.frame=v)
 }
 poseInspector(add);picker();if(kind==='tomato'&&!clip.blank){
 add('h2','Attack · Trident spell')
 add('div','Charge → cast → burst → settle','card')
 action('Replay attack',()=>{go(4);playing=true;ui()},true)
 action('Inspect impact',()=>{playing=false;t=.4;ui()})
 action(clip.once?'Playback · once':'Playback · loop',()=>{clip.once=!clip.once;ui()})
 }else{
 add('h2',clip.name+(clip.once?' · Once':' · Loop'))
 if(clip.bow){
 const {upper,lower}=clip.bow
 function keyBowBend(value){
  pauseEditor()
  const original=sel
  try{
   for(const [i,angle] of [[upper,16-value],[lower,-2*(16-value)]]){
    sel=i;putTransform({...currentTransform(),a:angle})
   }
  }finally{sel=original}
 }
 range('Bow bend',16-local(upper,t,clip).a,0,21,1,keyBowBend)
 panel.lastElementChild.querySelector('input').id='bowBend'
 action('Inspect bow mesh',()=>{sel=lower;mesh=true;showBones=false;ui()})
 }
 for(const pose of clip.poses||[])action(pose.name,()=>seekFrame(pose.frame))
 if(clip.model)add('p',clip.model+' · '+clip.description,'card')
 else if(!clip.blank)add('p','Existing sample clip. Use Generate for a new Astra animation.')
 }range('Seconds',clip.duration,.5,6,.05,v=>clip.duration=v)
 range('Strength',clip.power,0,kind==='tomato'?1.1:1.6,.05,v=>clip.power=v)
 range('Clip rotation offset',clip.offsets[sel]||0,-90,90,1,v=>clip.offsets[sel]=v)
 action('Save transparent frame',()=>{draw(true);download('frame.png',png(canvas));dirty=true})
 }
}
let brush=17,paint='#ef653e',eraseMode=false
function extendJoint(b){
 if(!b.box)return tell('Assign pixels to this layer first.')
 snapshot([sel])
 let g=b.img.getContext('2d'),x=Math.max(0,Math.round(b.x)-45),y=Math.max(0,Math.round(b.y)-45)
 let im=g.getImageData(x,y,91,91),d=im.data,added=0
 for(let pass=0;pass<6;pass++){
 let prev=d.slice()
 for(let v=1;v<90;v++)for(let u=1;u<90;u++){
 let k=4*(v*91+u)
 if(prev[k+3]||Math.hypot(x+u-b.x,y+v-b.y)>38)continue
 for(let q of [k-4,k+4,k-364,k+364])if(prev[q+3]>100){
 d.set(prev.subarray(q,q+4),k);added++;break
 }
 }
 }
 g.putImageData(im,x,y);bounds(b);if(added)b.filled=true;log('Extended '+b.name+' near pivot');tell(added+' edge pixels added');ui()
}

function split(){
 undo=[];redo=[];let src=ref.getContext('2d').getImageData(0,0,W,H),buf=bones.map(()=>new ImageData(W,H))
 for(let k=0;k<W*H;k++)if(src.data[k*4+3]){
 let x=k%W,y=Math.floor(k/W),min=Infinity,id=0
 bones.forEach((b,i)=>{let a=b.X-b.x,d=b.Y-b.y,q=Math.max(0,Math.min(1,((x-b.x)*a+(y-b.y)*d)/(a*a+d*d||1))),v=(x-b.x-q*a)**2+(y-b.y-q*d)**2;if(v<min){min=v;id=i}})
 buf[id].data.set(src.data.subarray(k*4,k*4+4),k*4)
 }
 bones.forEach((b,i)=>{resetTopology(b);delete b.original;b.img.getContext('2d').putImageData(buf[i],0,0);b.visible=true;b.angle=0;bounds(b)});log('Split image by distance to bones')
}
function draw(clean=false){
 ctx.clearRect(0,0,W,H)
 let m=artworkOnly()?[]:step<3?bones.map(b=>({x:b.x,y:b.y,c:1,s:0,a:0})):pose(t,step===4?clip:null)
 let broken=step===4&&burstAt(clip,t);if(!broken)onion();if(broken)drawBurst(ctx,clip,t);else if(step===0)ctx.drawImage(ref,0,0)
 else if(fillInspector()&&!clean)drawFillPreview()
 else if(artworkOnly()){
 for(const i of order)if(bones[i].visible&&(!solo||sel===i)){
 let img=step===1?visiblePixels(i):bones[i].img
 if(step===1&&mask){let d=img.getContext('2d');d.globalCompositeOperation='source-in';d.fillStyle='rgb('+bones[i].rgb.join(',')+')';d.fillRect(0,0,W,H)}
 ctx.drawImage(img,0,0)
 }
 }
 else if(kind==='tomato'&&step===1&&solo&&bones[sel].visible){
 ctx.drawImage(tomatoVisible(sel),0,0)
 if(mask){ctx.globalCompositeOperation='source-in';ctx.fillStyle='hsl('+sel*137+' 62% 59%)';ctx.fillRect(0,0,W,H);ctx.globalCompositeOperation='source-over'}
 }
 else for(let i of (step===4&&clip.orderFrames?.[Math.round(t*clip.frames)]||order))if((step!==4||shownAt(clip,i,t*clip.frames))&&bones[i].visible&&(clean||!solo||i===sel))renderPart(i,m,!clean&&mesh&&step>=3,!clean&&step===1&&mask)
 if(step===4&&!clip.blank&&kind==='tomato'&&bones[8]?.visible&&(!solo||sel===8||clean)&&sparkIndex(t)>=0){
 let p=m[8];ctx.save();ctx.translate(...transform(bones[8],p,509,110));ctx.rotate(p.a)
 ctx.drawImage(spark(sparkIndex(t)),-80,-80);ctx.restore()
 }
 if(!broken&&!clean&&showBones)bones.forEach((b,i)=>{
 if(step===4&&!shownAt(clip,i,t*clip.frames))return
 let p=m[i],end=boneTip(b,p,i)
 ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(...end);ctx.lineWidth=5;ctx.strokeStyle='#102333aa';ctx.stroke();ctx.lineWidth=2;ctx.strokeStyle=i===sel?'#ffdd8c':'#89e9ed';ctx.stroke()
 for(let [x,y] of [[p.x,p.y],end]){ctx.beginPath();ctx.arc(x,y,i===sel?7:5,0,tau);ctx.fillStyle='#16202c';ctx.fill();ctx.strokeStyle='#ffdb80';ctx.stroke()}
 })
 $('time').value=t*1000;refreshFrame();if(!broken&&!clean&&showBones&&step>=3&&(step!==4||shownAt(clip,sel,t*clip.frames)))markers(m);$('counter').textContent=(t*clip.duration).toFixed(2)+' / '+clip.duration.toFixed(2)+' s'
}
function point(e){let r=canvas.getBoundingClientRect(),s=Math.min(r.width/W,r.height/H);return [(e.clientX-r.left-r.width/2)/s+W/2,(e.clientY-r.top-r.height/2)/s+H/2]}
canvas.onpointerdown=e=>{
 let [x,y]=point(e);canvas.setPointerCapture(e.pointerId);if(step===3&&mesh&&editMode){meshClick(x,y);return}
 if(step===1||step===2){
 if(!paintingLayer)return
 if(step===2&&e.shiftKey){paint='#'+Array.from(ctx.getImageData(x,y,1,1).data.slice(0,3),v=>v.toString(16).padStart(2,'0')).join('');ui();return}
 snapshot(step===1?order:[sel]);drag={brush:true};canvas.onpointermove(e);return
 }
 if(!showBones)return;if(step>=3&&tool!=="Fit joints"){poseDown(x,y);return}
 let m=step<3?bones.map(b=>({x:b.x,y:b.y,c:1,s:0})):pose(t,step===4?clip:null),min=18
 bones.forEach((b,i)=>{let p=m[i];[[p.x,p.y],boneTip(b,p,i)].forEach(([a,d],j)=>{let h=Math.hypot(a-x,d-y);if(h<min||h===min&&!j){min=h;drag={i,j}}})})
 if(drag){select(drag.i);if(step===4)drag=null;else if(step===3&&bones.some(b=>b.angle)){tell('Reset rotations before moving rest joints.');drag=null}else snapshot()}
}
canvas.onpointermove=e=>{
 if(!drag)return
 let [x,y]=point(e);x=Math.max(0,Math.min(W,x));y=Math.max(0,Math.min(H,y))
 if(drag.posing){poseMove(x,y);return}if(drag.painting){paintMesh(x,y);return}if(drag.brush){
 for(let i of step===1?order:[sel]){
 let b=bones[i],g=b.img.getContext('2d');g.save();g.beginPath()
 let old=drag.last||[x,y],a=Math.atan2(y-old[1],x-old[0])
 g.arc(x,y,brush,a-pi/2,a+pi/2);g.arc(...old,brush,a+pi/2,a+1.5*pi);g.closePath();g.clip()
 if(step===1){g.clearRect(0,0,W,H);if(i===sel)g.drawImage(ref,0,0)}
 else if(eraseMode)g.clearRect(0,0,W,H)
 else{g.globalCompositeOperation='destination-over';g.fillStyle=paint;g.fillRect(0,0,W,H)}
 g.restore();if(i===sel)b.box={x:0,y:0,w:W,h:H}
 }
 drag.last=[x,y]
 }else{
 let b=bones[drag.i],u=drag.j?'X':'x',v=drag.j?'Y':'y'
 for(let a of bones){if(a.parent===drag.i&&a.x===b[u]&&a.y===b[v]){a.x=x;a.y=y}}
 let p=bones[b.parent];if(!drag.j&&p&&p.X===b.x&&p.Y===b.y){p.X=x;p.Y=y}
 b[u]=x;b[v]=y
 }
 dirty=true
}
canvas.onlostpointercapture=()=>{if(drag?.brush)bones.forEach(bounds);if(drag?.brush&&step===2&&!eraseMode){bones[sel].filled=true;ui()}let posed=drag?.posing;drag=null;dirty=true;if(posed){ui();revealRow()}}
$('play').onclick=()=>{if(step!==4)go(4);if(t>=1)t=0;playing=!playing;ui()}
$('time').oninput=()=>{let v=+$('time').value;if(step!==4)go(4);playing=false;t=v/1000;ui()}
$('newBtn').onclick=()=>$('chooser').showModal()
for(let k of ['cat','person','snake'])$(k).onclick=()=>start(k)
let last=0
function tick(now){advanceTest(now);if(playing){t+=Math.min(.08,(now-last)/1000)*parseFloat($('speed').value)/clip.duration;if(t>=1&&clip.once){t=1;playing=false;$('play').textContent='▶ Replay';dirty=true}else t%=1}last=now;if(playing||dirty){draw();dirty=false}requestAnimationFrame(tick)}
$('tomato').onclick=()=>{ $('chooser').close();tomatoRig() }
if(location.hash==='#tomato'||document.body.dataset.rig==='tomato')tomatoRig().then(()=>requestAnimationFrame(tick))
else {start('cat');requestAnimationFrame(tick)}
function download(name,data){
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data]));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function png(c){return Uint8Array.from(atob(c.toDataURL().split(',')[1]),s=>s.charCodeAt(0))}
function read(f){return new Promise((resolve,reject)=>{let r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(f)})}
async function loadImage(url){if(!/^data:image\/(png|jpeg|webp);base64,/.test(url))throw Error('Invalid image');let im=new Image();im.src=url;await im.decode();return im}
function pick(accept,callback){let f=document.createElement('input');f.type='file';f.accept=accept;f.onchange=async()=>{try{if(f.files[0])await callback(f.files[0])}catch(e){tell('Could not open file. '+e.message)}};f.click()}
$('save').onclick=()=>download('Animator-'+kind+'.json',JSON.stringify({version:1,stage:step,unlockedStage,kind,order,ref:ref.toDataURL(),bones:bones.map(b=>({...b,img:b.img.toDataURL()})),clips,current:clips.indexOf(clip),historyLog,artImported}))
$('open').onclick=()=>pick('.json',async f=>{
 await restoreProject(JSON.parse(await f.text()))
})
async function restoreProject(p){
 if(p.layers)p={...p,bones:p.layers}
 function check(ok){if(!ok)throw Error('Invalid Animator project')}
 check(p.version===1&&['custom','tomato','cat','person','snake'].includes(p.kind)&&p.bones.length>=(p.kind==='custom'?1:8)&&p.bones.length<=80&&p.order.length===p.bones.length&&new Set(p.order).size===p.bones.length&&p.order.every(i=>Number.isInteger(i)&&p.bones[i]))
 check(p.clips.length>=1&&p.clips[p.current]&&p.clips.every(c=>c.duration>=.5&&c.duration<=6&&Number.isFinite(c.power)&&Object.values(c.offsets).every(Number.isFinite))&&Array.isArray(p.historyLog))
 async function restore(url){let im=await loadImage(url),a=surface();a.getContext('2d').drawImage(im,0,0,W,H);return a}
 let source=await restore(p.ref)
 for(let [i,b] of p.bones.entries()){
 check((p.layers&&b.unbound&&p.unlockedStage<=3&&Array.isArray(b.rgb))||Number.isInteger(b.parent)&&b.parent<i&&b.parent>=(i?0:-1)&&[b.x,b.y,b.X,b.Y,b.soft,b.angle].every(Number.isFinite));b.img=await restore(b.img);if(b.original)Object.defineProperty(b,'original',{value:await restore(b.original),enumerable:false,configurable:true});bounds(b)
 }
 if(p.kind==='tomato'&&p.clips[0].name==='Setup'){p.clips=[tomatoAttack()];p.current=0}
 ;({kind,bones,order,clips,artImported,historyLog}=p);ref=source;clip=clips[p.current];sel=0;undo=[];redo=[]
 unlockedStage=projectProgress(p)
 go(Number.isInteger(p.stage)&&p.stage>=0&&p.stage<=unlockedStage?p.stage:Math.min(3,unlockedStage))
}
function pack(){
 let files={},attachments={},slots=[],atlas='',animations={}
 const dir=b=>Math.atan2(b.Y-b.y,b.X-b.x),coord=(b,x,y)=>{let a=dir(b),u=x-b.x,v=y-b.y;return [u*Math.cos(a)+v*Math.sin(a),u*Math.sin(a)-v*Math.cos(a)]}
 let skeleton={skeleton:{spine:'4.3.0',images:'./images/'},bones:bones.map((b,i)=>{
 let p=bones[b.parent],[x,y]=p?coord(p,b.x,b.y):[b.x-360,460-b.y]
 return {name:b.name,parent:p?.name,x,y,length:Math.hypot(b.X-b.x,b.Y-b.y),rotation:((p?dir(p):0)-dir(b))/rad-b.angle}
 }),slots,skins:[{name:'default',attachments}],animations}
 for(let i of order){
 let b=bones[i];if(!b.visible||!b.box)continue
 let model=modeOf(b)==='rigid'?null:topology(b);let {x,y,w,h}=model?.box||b.box,id='part'+i,c=surface(w,h)
 c.getContext('2d').drawImage(b.img,-x,-y)
 files['images/'+id+'.png']=png(c)
 atlas+='images/'+id+'.png\nsize: '+w+','+h+'\nfilter: Linear,Linear\n'+id+'\nbounds: 0,0,'+w+','+h+'\n\n'
 slots.push({name:id,bone:b.name,attachment:id})
 let [u,v]=coord(b,x+w/2,y+h/2),data={x:u,y:v,width:w,height:h,rotation:dir(b)/rad}
 if(model){
 let {V,T,n}=model,uvs=[],vertices=[],indices=V.map((_,i)=>i)
 for(let k=0;k<V.length;k++)if(!indices.includes(k))indices.push(k)
 for(let k of indices){let [X,Y,r]=V[k];uvs.push((X-x)/w,(Y-y)/h);vertices.push(r?2:1,i,...coord(b,X,Y),1-r);if(r)vertices.push(b.parent,...coord(bones[b.parent],X,Y),r)}
 data={type:'mesh',width:w,height:h,uvs,vertices,hull:n,triangles:T.flat()}
 }
 attachments[id]={[id]:data}
 }
 if(!slots.length)throw Error('Show at least one painted layer.')
 for(let c of clips){ensureKeys(c);
 let tracks={};animations[c.name]={bones:tracks}
 for(const [i,[start,end]] of Object.entries(c.visibility||{})){
  const id='part'+i
  if(!attachments[id])continue
  const attachment=[{time:0,name:start===0&&end>0?id:null}]
  if(start>0&&start<end)attachment.push({time:start*c.duration/c.frames,name:id})
  if(end>start&&end<=c.frames)attachment.push({time:end*c.duration/c.frames,name:null})
  ;(animations[c.name].slots??={})[id]={attachment}
 }
 bones.forEach((b,i)=>{
 let rotate=[],translate=[],n=c.frames*(c.curves?3:1)
 let parent=bones[b.parent]
 for(let k=0;k<=n;k++){
 let time=c.duration*k/n,l=local(i,k/n,c)
 rotate.push({time,value:b.angle-l.a})
 let [x,y]=parent?coord(parent,parent.x+l.x,parent.y+l.y):[l.x,-l.y]
 translate.push({time,x,y})
 }
 tracks[b.name]=translate.some(v=>v.x||v.y)?{rotate,translate}:{rotate}
 })
 }
 if(kind==='tomato'&&bones[8]?.visible){
 let b=bones[8],[x,y]=coord(b,509,110),sheet=surface(960,800),g=sheet.getContext('2d')
 slots.push({name:'spell',bone:b.name});attachments.spell={}
 atlas+='images/spell.png\nsize: 960,800\nfilter: Linear,Linear\n'
 for(let k=9;k<39;k++){
 let id='light'+k,u=(k-9)%6*160,v=Math.floor((k-9)/6)*160
 g.drawImage(spark(k),u,v);atlas+=id+'\nbounds: '+u+','+v+',160,160\n'
 attachments.spell[id]={x,y,width:160,height:160,rotation:dir(b)/rad}
 }
 files['images/spell.png']=png(sheet)
 for(let c of clips)if(!c.blank)animations[c.name].slots={spell:{attachment:Array.from({length:31},(_,j)=>({time:(9+j)*c.duration/60,name:j===30?null:'light'+(9+j)}))}}
 }
 clips.forEach((c,i)=>{if(c.burst)atlas+=exportBurst(c,files,slots,attachments,animations[c.name],i)})
 files['character.json']=fflate.strToU8(JSON.stringify(skeleton));files['character.atlas']=fflate.strToU8(atlas)
 return fflate.zipSync(files,{level:1})
}
$('export').onclick=()=>{try{download(kind+'-spine.zip',pack());log('Exported visible artwork and '+clips.length+' clips');tell('Spine JSON, atlas and images packaged.')}catch(e){tell(e.message)}}









 

