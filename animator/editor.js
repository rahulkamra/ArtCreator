'use strict'
let testPose={},tool='Rotate',sheetDrag=null,copyPose=null,ghost=false
let testRun=null
function stopTest(){
 if(!testRun)return
 testPose=testRun.before;testRun=null;dirty=true
 if($('sweep'))$('sweep').textContent='Test motion'
}
function testMotion(){
 if(testRun)return stopTest()
 if(!bones[sel].visible)return tell('Show the selected layer first.')
 showBones=true;tool='Rotate';editMode=''
 testRun={before:structuredClone(testPose),i:sel,start:performance.now()}
 ui()
}
function advanceTest(now){
 if(!testRun)return
 let {i,start,before}=testRun,f=(now-start)/2200
 if(f>=1||step!==3||sel!==i)return stopTest()
 let base=before[i]||{a:0,x:0,y:0}
 testPose[i]={...base,a:base.a+25*Math.sin(f*2*Math.PI)*Math.sin(f*Math.PI)}
 dirty=true
}
function newMotion(){
 let name=prompt('Name this animation','Motion '+(clips.length+1))?.trim()
 if(!name)return
 if(clips.some(c=>c.name===name)||['__proto__','prototype','constructor'].includes(name))return tell('Choose a different animation name.')
 snapshot()
 clip={name,duration:1,frames:60,keys:{},power:1,offsets:{},blank:true}
 clips.push(clip);go(4)
}
const sheet=document.createElement('div')
sheet.id='dopesheet';document.querySelector('section').after(sheet)
function frame(){return Math.round(t*clip.frames)}
function ensureKeys(c){
 if(c.keys)return
 if(kind==='custom'&&c.name==='Setup'){c.name='Motion';c.power=1}
 let n=c.frames=kind==='tomato'||kind==='custom'?60:Math.ceil(30*c.duration)
 let tracks={}
 bones.forEach((b,i)=>{
 if(kind==='tomato'){tracks[i]=attackTrack(i);return}
 if(kind==='custom'){tracks[i]=[];return}
 let base={...c,power:1,offsets:{}}
 let row=Array.from({length:n+1},(_,j)=>{let l=local(i,j/n,base);return [j,l.x,l.y,l.a-b.angle]})
 tracks[i]=row.every(k=>k.slice(1).every(v=>Math.abs(v)<.000001))?[]:row
 })
 c.keys=tracks
}
function pauseEditor(){
 playing=false;$('play').textContent='▶ Play'
 if(step===4)t=frame()/clip.frames
 dirty=true
}
function seekFrame(f){
 pauseEditor();t=Math.max(0,Math.min(clip.frames,Math.round(f)))/clip.frames
 dirty=true
}
function currentTransform(){
 if(step===3)return testPose[sel]||{a:0,x:0,y:0}
 let l=local(sel,t,clip);return {x:l.x,y:l.y,a:l.a-bones[sel].angle}
}
function putTransform(l){
 if(step===3)testPose[sel]={...l}
 else{
 if(!clip.power)clip.power=1
 let row=clip.keys[sel]??=[],f=frame(),p=clip.power
 let item=[f,l.x/p,l.y/p,(l.a-(clip.offsets[sel]||0))/p]
 let k=row.findIndex(v=>v[0]===f)
 if(k===-1){row.push(item);row.sort((a,b)=>a[0]-b[0])}else row[k]=item
 }
 dirty=true
}
function insertKey(l){
 pauseEditor();snapshot();putTransform(l||currentTransform());ui()
}
function deleteKey(){
 pauseEditor();let row=clip.keys[sel]||[],j=row.findIndex(v=>v[0]===frame())
 if(j===-1)return tell('Select a diamond to delete a key.')
 snapshot();row.splice(j,1);ui()
}
function poseDown(x,y){
 stopTest()
 if(!showBones)return
 if(step===4)pauseEditor()
 let m=pose(t,step===4?clip:null),hits=[]
 bones.forEach((b,i)=>{
 let p=m[i],[X,Y]=boneTip(b,p,i)
 let dx=X-p.x,dy=Y-p.y,len=dx*dx+dy*dy||1
 let u=Math.max(0,Math.min(1,((x-p.x)*dx+(y-p.y)*dy)/len))
 let dist=Math.hypot(x-p.x-u*dx,y-p.y-u*dy)
 if(dist<17)hits.push({i,dist:dist-(sel===i?3:0),u})
 })
 if(!hits.length){tell('Drag a colored bone or select its row below.');return}
 let {i,u}=hits.sort((a,b)=>a.dist-b.dist)[0]
 sel=i;side=0;let p=m[i],parent=m[bones[i].parent]
 drag={posing:true,move:tool==='Move'||u<.16,x,y,px:p.x,py:p.y,angle:Math.atan2(y-p.y,x-p.x),base:currentTransform(),parent:parent?.a||0}
 ui();revealRow()
}
function poseMove(x,y){
 let d=drag,dx=x-d.x,dy=y-d.y
 if(!d.moved){
 if(Math.hypot(dx,dy)<1.5)return
 snapshot();d.moved=true
 }
 let l={...d.base}
 if(d.move){
 l.x+=dx*Math.cos(d.parent)+dy*Math.sin(d.parent)
 l.y+=dy*Math.cos(d.parent)-dx*Math.sin(d.parent)
 }else{
 let delta=Math.atan2(y-d.py,x-d.px)-d.angle
 l.a+=Math.atan2(Math.sin(delta),Math.cos(delta))/rad
 }
 putTransform(l)
}
function revealRow(){
 let row=$('track'+sel),list=$('trackList')
 if(!row||!list)return
 let y=row.getBoundingClientRect().top-list.getBoundingClientRect().top
 if(y<25||y>list.clientHeight-27)list.scrollTop+=y-list.clientHeight/2
}
function toolBar(tools){
 if(step<3)return
 for(let s of step===3?['Rotate','Move','Fit joints']:['Rotate','Move'])
 tools.append(btn(s,()=>{if(s==='Fit joints'){testPose={};if(bones.some(b=>b.angle))return tell('Reset setup rotations before fitting joints.')}tool=s;editMode='';showBones=true;pauseEditor();ui()},tool===s&&!editMode))
 if(step===4)tools.append(btn('Onion skin',()=>{ghost=!ghost;dirty=true;ui()},ghost))
}
function poseInspector(add){
 let heading=add('b',bones[sel].name+'  /  '+(step===3?'Test pose':'Auto key'))
 heading.id='selectedBone'
 let fields=add('div','','poseFields')
 for(let [prop,title] of [['a','Rotation °'],['x','X · px'],['y','Y · px']]){
 let label=document.createElement('label'),input=document.createElement('input')
 label.textContent=title;input.type='number';input.step=.1;input.id='pose-'+prop
 input.onfocus=pauseEditor
 input.onchange=()=>{if(!Number.isFinite(input.valueAsNumber))return;let l=currentTransform();l[prop]=input.valueAsNumber;snapshot();putTransform(l);ui()}
 label.append(input);fields.append(label)
 }
 if(step===3){
 let row=add('div','','row')
 let run=btn(testRun?'Stop test':'Test motion',testMotion,true);run.id='sweep'
 row.append(run,btn('Reset test pose',()=>{stopTest();snapshot();testPose={};ui()}))
 if(unlockedStage===4)row.append(btn('Animate →',confirmRig))
 }else{
 let row=add('div','','row')
 let interpolation=document.createElement('select')
 interpolation.setAttribute('aria-label','Interpolation')
 for(let c of ['linear','ease','flow'])interpolation.add(new Option(c[0].toUpperCase()+c.slice(1),c))
 interpolation.value=clip.curves?.[sel]??(kind==='tomato'?(sel===8?'flow':'ease'):'linear')
 interpolation.onchange=()=>{snapshot();(clip.curves??={})[sel]=interpolation.value;dirty=true}
 row.append(interpolation,btn('Copy pose',()=>{pauseEditor();copyPose=currentTransform();tell('Copied bone transform')}),btn('Paste pose',()=>copyPose?insertKey(copyPose):tell('Copy a bone pose first.')))
 }
}
function refreshFrame(){
 if(artworkOnly())return
 if(step<3)return
 const bend=$('bowBend')
 if(step===4&&clip.bow&&bend){
  bend.value=16-local(clip.bow.upper,t,clip).a
  bend.previousElementSibling.textContent='Bow bend · '+bend.value
 }
 let z=currentTransform()
 for(let a of ['x','y','a']){
 let input=$('pose-'+a)
 if(input&&document.activeElement!==input)input.value=+z[a].toFixed(2)
 }
 if(step!==4||!$('cursorFrame'))return
 $('trackList').style.setProperty('--at',t*100+'%')
 if(document.activeElement!==$('cursorFrame'))$('cursorFrame').value=frame()
 $('keyButton').textContent=clip.keys[sel]?.some(k=>k[0]===frame())?'◆ Keyed':'◇ Add key'
}
function markers(m){
 let b=bones[sel],p=m[sel],q=boneTip(b,p,sel)
 ctx.save()
 ctx.strokeStyle='#fff1ab';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(...q);ctx.stroke()
 for(let [x,y] of [[p.x,p.y],q]){ctx.beginPath();ctx.arc(x,y,8,0,tau);ctx.fillStyle='#f7b84a';ctx.fill();ctx.strokeStyle='#152433';ctx.lineWidth=2;ctx.stroke()}
 ctx.font='bold 14px Segoe UI';let w=ctx.measureText(b.name).width+16,x=Math.max(0,Math.min(W-w,q[0]+13)),y=Math.max(48,Math.min(H-28,q[1]-13))
 ctx.fillStyle='#ffe099';ctx.fillRect(x,y,w,24);ctx.fillStyle='#17202b';ctx.fillText(b.name,x+8,y+17);ctx.restore()
}
function onion(){
 if(!ghost||step!==4||playing)return
 ctx.save();ctx.globalAlpha=.2
 for(let f of [frame()-4,frame()+4])if(f>=0&&f<=clip.frames){
 let m=pose(f/clip.frames,clip)
 for(let i of order)if(bones[i].visible&&(!solo||i===sel))renderPart(i,m,false,false)
 }
 ctx.restore()
}
function buildSheet(){
 if(artworkOnly()){sheet.hidden=true;sheet.replaceChildren();document.body.classList.remove('posing');return}
 sheet.hidden=step<3
 document.body.classList.toggle('posing',step>=3)
 if(step<3){sheet.replaceChildren();return}
 let anim=step===4
 let scroll=$('trackList')?.scrollTop||0
 sheet.innerHTML='<div class="row bar"></div><div id="trackList"></div>'
 let bar=sheet.firstChild,list=$('trackList')
 let title=document.createElement('b');title.textContent=anim?'Dopesheet':'Skeleton · Test pose'
 bar.append(title)
 if(anim){
 ensureKeys(clip)
 let select=document.createElement('select');select.setAttribute('aria-label','Active clip')
 clips.forEach((c,i)=>select.add(new Option(c.name,i)));select.value=clips.indexOf(clip)
 select.onchange=()=>{clip=clips[+select.value];go(4)}
 let input=document.createElement('input');input.id='cursorFrame';input.type='number';input.min=0;input.max=clip.frames;input.setAttribute('aria-label','Current frame')
 input.onchange=()=>seekFrame(+input.value)
 let key=btn('◇ Add key',()=>insertKey());key.id='keyButton'
 bar.append(select,btn('+ Clip',newMotion),btn('⏮',()=>seekFrame(0)),btn('◀ −1',()=>seekFrame(frame()-1)),input,'/ '+clip.frames,btn('+1 ▶',()=>seekFrame(frame()+1)),btn('⏭',()=>seekFrame(clip.frames)),key,btn('Delete key',deleteKey),btn(clip.once?'Once':'Loop',()=>{clip.once=!clip.once;ui()}))
 let hint=document.createElement('span');hint.textContent='Space  Play    ·    K  Key    ·    ← →  Step';bar.append(hint)
 }else{
 bar.append('Choose a bone, then click Test motion. The original pose returns automatically.')
 }
 function makeRow(i,name,depth){
 let row=document.createElement('div'),label=btn(name,()=>{if(i>=0){pauseEditor();select(i);revealRow()}})
 row.className='track'+(i===sel?' chosen':'')+(i<0?' ruler':'')
 row.id='track'+i
 label.style.paddingLeft=(10+Math.min(depth,7)*13)+'px'
 label.title=name
 row.append(label)
 let lane=document.createElement('div');lane.className='lane'
 if(anim){
 if(i<0){
 let gap=Math.max(1,Math.ceil(clip.frames/(innerWidth<700?6:12)))
 for(let f=0;f<clip.frames;f+=gap){
 let span=document.createElement('span');span.textContent=f;span.style.left=f/clip.frames*100+'%';lane.append(span)
 }
 }else for(let [f] of clip.keys[i]||[]){
 let mark=document.createElement('i');mark.dataset.frame=f;mark.title=bones[i].name+' · frame '+f
 mark.style.left=f/clip.frames*100+'%';lane.append(mark)
 }
 lane.onpointerdown=e=>{
 e.preventDefault();if(i>=0)sel=i
 let time=e.target.dataset.frame
 let at=ev=>{let rect=lane.getBoundingClientRect();return Math.max(0,Math.min(clip.frames,Math.round((ev.clientX-rect.left)/rect.width*clip.frames)))}
 seekFrame(time===undefined?at(e):+time)
 lane.setPointerCapture(e.pointerId)
 sheetDrag={lane,at,i,key:time===undefined?null:+time,mark:e.target}
 for(let r of list.children)r.classList.toggle('chosen',r.id==='track'+sel)
 }
 lane.onpointermove=e=>{
 if(sheetDrag?.lane!==lane)return
 seekFrame(sheetDrag.at(e))
 if(sheetDrag.key!=null)sheetDrag.mark.style.left=t*100+'%'
 }
 lane.onlostpointercapture=()=>{
 if(sheetDrag?.lane!==lane)return
 let {key}=sheetDrag;sheetDrag=null
 if(key!=null&&key!==frame()){
 let row=clip.keys[i]
 if(row.some(v=>v[0]===frame())){tell('That frame already has a key.');seekFrame(key)}
 else{snapshot();row.find(v=>v[0]===key)[0]=frame();row.sort((a,b)=>a[0]-b[0])}
 }
 side=0;ui()
 }
 lane.ondblclick=()=>{if(i>=0)insertKey()}
 }else{
 lane.textContent=bones[i].parent<0?'Root':'Parent · '+bones[bones[i].parent].name
 lane.onclick=label.onclick
 }
 row.append(lane);list.append(row)
 }
 if(anim)makeRow(-1,'Bone / frame',0)
 function branch(parent,depth){bones.forEach((b,i)=>{if(b.parent===parent){makeRow(i,b.name,depth);branch(i,depth+1)}})}
 branch(-1,0)
 list.scrollTop=scroll
 refreshFrame()
}
document.addEventListener('keydown',e=>{
 if(document.querySelector('main.hidden')||canvas.closest('main').hidden||step!==4||e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]')||e.target.matches('textarea,select,input:not([type=range]),[contenteditable]'))return
 if(e.code==='Space')$('play').click()
 else if(e.key==='ArrowRight'||e.key==='ArrowLeft')seekFrame(frame()+(e.key==='ArrowRight'?1:-1))
 else if(e.key.toLowerCase()==='k')insertKey()
 else if(e.key==='Delete')deleteKey()
 else return
 e.preventDefault()
})
let editorCSS=document.createElement('style')
editorCSS.textContent=`
.posing main{width:97%;max-width:1740px}
#toast{bottom:auto;top:12px;pointer-events:none}
body.posing header{padding:7px 0}
body.posing h1{display:inline-block;font-size:19px;margin:6px 16px 6px 0}
body.posing #hint{display:inline-block;font-size:13px;margin:5px 0}
body.posing #stage,body.posing #panel{height:clamp(324px,calc(100vh - 460px),760px)}
body.animating #stage,body.animating #panel{height:clamp(304px,calc(100vh - 518px),760px)}
body.animating #trackList{max-height:clamp(132px,calc(100vh - 571px),250px)}
body.posing #panel{padding:12px;gap:8px}
body.posing #panel h2{font-size:17px;margin:0}
body.posing #panel .card{padding:9px}
.poseFields{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.poseFields input{width:100%;padding:5px}
#dopesheet{background:#172331;color:#d2e2ec;border-radius:9px;margin-top:7px;overflow:hidden;font-size:13px}
#dopesheet .bar{padding:7px 12px;gap:7px;border-bottom:1px solid #465568}
#dopesheet .bar span{margin-left:auto;color:#b5c5d5;font-size:12px}
#dopesheet .bar button,#dopesheet input,#dopesheet select{padding:5px 9px;border:1px solid #49586a;background:#243448;color:white}
#dopesheet .bar button:hover{background:#365676}
#dopesheet #keyButton{color:#ffdb8c}
#cursorFrame{width:64px}
#trackList{max-height:clamp(160px,27vh,335px);overflow:auto;overscroll-behavior:contain;--at:0%}
.track{display:grid;grid-template-columns:min(175px,31%) 1fr;align-items:center;border-bottom:1px solid #334250;height:25px}
.track button{background:none;border:none;border-radius:0;text-align:left;padding:2px;color:#c8daea;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.track:hover,.track.chosen{background:#2a4457}
.track.chosen button{color:#ffda81}
.ruler{position:sticky;top:0;z-index:2;background:#1e2c3b}
.lane{height:100%;margin:0 16px;position:relative;touch-action:none;cursor:crosshair;line-height:24px;font-size:12px;color:#b6c6d7}
body.animating .lane{background:repeating-linear-gradient(90deg,#ffffff15 0 1px,transparent 1px 10%)}
body.animating .lane:after{content:'';position:absolute;left:var(--at);width:2px;background:#ff8c62;top:0;bottom:-1px;pointer-events:none}
.lane i,.lane span{position:absolute;transform:translateX(-50%);font-style:normal}
.lane i{width:10px;height:10px;background:#8bdad2;top:7px;transform:translateX(-50%) rotate(45deg);border:1px solid #162432;cursor:grab}
.lane i:hover,.chosen .lane i{background:#ffda83}
@media(max-width:850px){body.posing #panel{height:auto;max-height:320px}body.posing #stage{height:380px}body.animating #panel{height:auto}.posing #tools{gap:4px}.posing #tools button{padding:4px}}
`
document.head.append(editorCSS)

