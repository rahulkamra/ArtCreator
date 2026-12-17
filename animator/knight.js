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
if(typeof module!=='undefined')module.exports={knightCycles,walkEntry}

function walkEntry(attack,walk){
 const result=structuredClone(attack),end=28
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
   if(+id===13)k[1]-=19*Math.sin(Math.PI*t)**2
  }
 }
 for(const [id,values] of Object.entries(result.partScales)){
  const start=walk.partScales?.[id]?.[0]??1
  for(let i=0;i<end;i++)values[i]=start+(values[end]-start)*ease(i/end)
 }
 result.orderFrames[0]=walk.orderFrames[0].slice()
 result.entryFrom='Walk'
 return result
}
