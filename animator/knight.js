// Timed loops for the 15-layer armored sword rig. Author targets in canvas space.
function knightCycles(bones,order){
 const sword=bones[14],dx=sword.X-sword.x,dy=sword.Y-sword.y
 const deg=Math.PI/180,down=90-Math.atan2(dy,dx)/deg-360
 return ['Idle','Walk'].map((name,index)=>{
  const walk=index===1,frames=walk?48:144
  const keys={},curves={},partScales={14:[]},orderFrames=[]
  for(let f=0;f<=frames;f++){
   const t=2*Math.PI*(f%frames)/frames,s=Math.sin(t),c=Math.cos(t),lift=Math.sin(t*2),bounce=Math.cos(2*t)
   const x=403+(walk?4*s:1.3*s),y=370+(walk?5*bounce:2.5*c),lean=walk?4+2*s:0.6*s
   const world=[]
   const place=(i,X,Y,a)=>{
    const b=bones[i],p=world[b.parent],parent=bones[b.parent]
    const r=(p?.a||0)*deg,u=Math.cos(r),v=Math.sin(r)
    const tx=X-(p?.x||0),ty=Y-(p?.y||0)
    world[i]={x:X,y:Y,a}
    ;(keys[i]??=[]).push([f,tx*u+ty*v-b.x+(parent?.x||0),ty*u-tx*v-b.y+(parent?.y||0),a-(p?.a||0)-b.angle])
    curves[i]='linear'
   }
   place(0,x,y,lean)
   for(const i of [1,2]){
    const side=i===1?1:-1,h=walk?Math.max(0,s*side):0
    place(i,bones[i].x+(walk?-side*25*c:0),bones[i].y-24*h,walk?side*c*h*20:0)
   }
   for(let i=3;i<=11;i++){
    const b=bones[i],p=world[b.parent],par=bones[b.parent],r=p.a*deg
    const u=b.x-par.x,v=b.y-par.y
    let a=p.a
    if(i===3)a=walk?4*s:0
    if(i===4)a+=walk?3*Math.sin(t-.65):.7*s
    if(i===10)a=walk?1.5*lift:1.2*Math.sin(t-.4)
    place(i,p.x+u*Math.cos(r)-v*Math.sin(r),p.y+u*Math.sin(r)+v*Math.cos(r)+(i===10?(walk?2*lift:-1.5*c):0),a)
   }
   const angle=walk?-9+6*c:down
   const handX=walk?278+19*c:404,handY=walk?351+6*bounce+4*s:307
   const free= bones[12],a=walk?12*c:-18
   const ux=free.x-530,uy=free.y-357
   place(12,(walk?531-24*c:434)+ux*Math.cos(a*deg)-uy*Math.sin(a*deg),(walk?356+6*bounce:301)+ux*Math.sin(a*deg)+uy*Math.cos(a*deg),a)
   place(13,handX,handY,angle)
   place(14,handX,handY,angle)
   partScales[14].push(walk?1:(519-handY)/Math.hypot(dx,dy))
   orderFrames.push([...order.filter(i=>![12,13,14].includes(i)),14,13,12])
  }
  return {name,frames,duration:frames/60,once:false,blank:true,keys,curves,orderFrames,partScales,offsets:{},power:1}
 })
}
if(typeof module!=='undefined')module.exports={lightHop,knightCycles,walkEntry,shownAt,knightDeath,bowShot}

function walkEntry(attack,walk){
 const result=structuredClone(attack),end=attack.keys[13]?38:28
 const ease=t=>t*t*(3-2*t)
 for(const [id,track] of Object.entries(result.keys)){
  const a=walk.keys[id][0]
  if(!a||track.length<=end||track.slice(0,end+1).some((k,i)=>k[0]!==i))throw Error('Expected a fully keyed opening.')
  for(let i=0;i<end;i++){
   const t=i/end,u=ease(t),k=track[i]
   const target=track[end]
   for(let d=1;d<=3;d++){
    const delta=d===3?(walk.offsets?.[id]||0)-(attack.offsets?.[id]||0):0
    const start=a[d]+delta
    const dest=Number(id)>=13?target[d]:k[d]
    k[d]=start+(dest-start)*u
   }
   if(+id===2)k[2]-=18*Math.sin(Math.PI*t)**2

  }
 }
 for(const [id,values] of Object.entries(result.partScales)){
  const start=walk.partScales?.[id]?.[0]??1
  for(let i=0;i<end;i++)values[i]=start+(values[end]-start)*ease(i/end)
 }
 result.orderFrames[0]=walk.orderFrames[0].slice()
 result.entryFrom='Walk';result.preserveFrom=end
 return result
}

function shownAt(c,i,f){
 const span=c.visibility?.[i]
 return !span||(f>=span[0]&&f<span[1])
}
function knightDeath(bones,walk){
 const keys={},visibility={},frames=48
 for(let i=0;i<bones.length;i++){
  keys[i]=[walk.keys[i][0].slice()]
  if(i!==14)visibility[i]=[0,33]
 }
 const sword=bones[14],r=3*Math.PI/180
 const flat=-180-Math.atan2(sword.Y-sword.y,sword.X-sword.x)*180/Math.PI
 const [,x,y,a]=keys[14][0]
 for(let f=1;f<=frames;f++){
  const u=Math.min(1,f/25),dx=43*u,dy=135*u*u-(f>25&&f<33?10*Math.sin((f-25)*Math.PI/8):0)
  keys[14].push([f,x+dx*Math.cos(r)-dy*Math.sin(r),y+dy*Math.cos(r)+dx*Math.sin(r),a+(flat+3)*u])
 }
 return {name:'Death',frames,duration:frames/60,once:true,blank:true,power:1,offsets:{},keys,visibility,
 orderFrames:Array.from({length:frames+1},()=>walk.orderFrames[0].slice()),
 poses:[{name:'Release',frame:0},{name:'Ground',frame:25},{name:'Disappear',frame:33}]}
}

// Forest archer. Canvas-space grip and nock targets. Both string halves
// terminate at the same moving nock, including between authored poses.
function bowShot(){
 const rows=[
 [0,'Ready',444,314,409,354,0],
 [12,'Nock',453,300,406,290,0],
 [24,'Raise',503,294,360,284,0],
 [36,'Full draw',519,283,302,273,0],
 [40,'Hold',519,283,302,273,0],
 [43,'Loose',515,284,468,274,0],
 [46,'Flight',510,287,715,275,0],
 [54,'Follow through',499,295,760,276,0],
 [78,'Recover',444,314,409,354,0]]
 const keys={},curves={},partScales={5:[],6:[]}
 const add=(i,f,x,y,a=0)=>{(keys[i]??=[]).push([f,x,y,a]);curves[i]='linear'}
 for(const [f,,x,y,n,h] of rows){
  const pulling=f>=12&&f<=40
  add(0,f,0,0)
  add(1,f,x-441,y-314)
  add(2,f,x-441,y-314)
  add(3,f,...(pulling?[n-425,h-357]:f===0||f===78?[-16,-3]:[f===43?-151:-133,f===54?-55:-80]))
  add(4,f,n-302,h-230)
 }
 for(let f=0;f<=78;f++){
  const j=Math.max(1,rows.findIndex(row=>row[0]>=f)),a=rows[j-1],b=rows[j]
  const [, ,x,y,n,h]=a.map((v,k)=>k===1?v:v+(b[k]-v)*(f-a[0])/(b[0]-a[0]))
  for(const i of [5,6]){
   const top=i===5,sx=x+(top?-1:-28),sy=y+(top?-266:212)
   const dx=(f>=12&&f<43?n:x-47)-sx,dy=(f>=12&&f<43?h:y-10)-sy
   add(i,f,sx-(top?440:413),sy-(top?48:526),Math.atan2(dy,dx)*180/Math.PI-(top?90:-90))
   partScales[i].push(Math.hypot(dx,dy)/240)
  }
 }
 return {name:'Bow shot',frames:78,duration:1.3,once:true,blank:true,power:1,keys,curves,partScales,offsets:{},visibility:{4:[12,47]},
 poses:rows.map(([frame,name])=>({frame,name}))}
}

function lightHop(walk){
 const hop=structuredClone(walk)
 hop.name='Light hop'
 for(const k of hop.keys[0]){
  const u=(k[0]%(walk.frames/2))/(walk.frames*5/12)
  if(u<1)k[2]-=72*u*(1-u)
 }
 return hop
}
