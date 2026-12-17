// Timed loops for the 15-layer armored sword rig. Author targets in canvas space.
function knightCycles(bones,order,slash=false){
 const sword=bones[14],dx=sword.X-sword.x,dy=sword.Y-sword.y
 const deg=Math.PI/180,down=90-Math.atan2(dy,dx)/deg-360
 return ['Idle','Walk'].map((name,index)=>{
  const walk=index===1,attack=slash&&walk,frames=attack?54:walk?48:144
  const keys={},curves={},partScales={14:[]},orderFrames=[]
  for(let f=0;f<=frames;f++){
   const t=attack?0:2*Math.PI*(f%frames)/frames,s=Math.sin(t),c=Math.cos(t),lift=Math.sin(t*2),bounce=Math.cos(2*t)
   let x=403+(walk?4*s:1.3*s),y=370+(walk?5*bounce:2.5*c),lean=walk?4+2*s:0.6*s
   const ease=v=>{v=Math.min(1,Math.max(0,v));return v*v*(3-2*v)}
   const back=ease(f/30),drive=ease((f-30)/16),cut=ease((f-31)/17),step=ease((f-26)/15)
   if(attack){
    x=403-22*back+54*drive
    y=375-7*back+13*drive
    lean=4-14*back+28*drive
   }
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
    if(attack&&f){
     const lead=i===2,roll=Math.sin(step*Math.PI)
     place(i,bones[i].x-side*25+(lead?40*step:6*drive),bones[i].y-(lead?20*roll:9*drive),lead?-12*roll:15*drive)
     continue
    }
    place(i,bones[i].x+(walk?-side*25*c:0),bones[i].y-24*h,walk?side*c*h*20:0)
   }
   for(let i=3;i<=11;i++){
    const b=bones[i],p=world[b.parent],par=bones[b.parent],r=p.a*deg
    const u=b.x-par.x,v=b.y-par.y
    let a=p.a
    if(i===3)a=walk?4*s:0
    if(i===4)a+=walk?3*Math.sin(t-.65):.7*s
    if(i===10)a=walk?1.5*lift:1.2*Math.sin(t-.4)
    if(attack&&f){
     if(i===3)a=3*back-6*drive
     if(i===4)a=3*Math.sin(-.65)+4*back-8*ease((f-34)/18)
     if(i===10)a=-5*back+18*drive
    }
    place(i,p.x+u*Math.cos(r)-v*Math.sin(r),p.y+u*Math.sin(r)+v*Math.cos(r)+(i===10?(walk?2*lift:-1.5*c):0),a)
   }
   const angle=attack?-3-32*back+190*cut:walk?-9+6*c:down
   const handX=attack?297-29*back+208*drive:walk?278+19*c:404,handY=attack?357-79*back+94*cut:walk?351+6*bounce+4*s:307
   const free= bones[12],a=walk?12*c:-18
   const ux=free.x-530,uy=free.y-357
   place(12,(attack?507-9*back+42*drive:walk?531-24*c:434)+ux*Math.cos(a*deg)-uy*Math.sin(a*deg),(attack?362-26*back+23*drive:walk?356+6*bounce:301)+ux*Math.sin(a*deg)+uy*Math.cos(a*deg),a)
   place(13,handX,handY,angle)
   place(14,handX,handY,angle)
   partScales[14].push(attack?1-.19*ease((f-29)/7)+.07*ease((f-40)/8):walk?1:(519-handY)/Math.hypot(dx,dy))
   orderFrames.push([...order.filter(i=>![12,13,14].includes(i)),14,13,12])
  }
  return {name,frames,duration:frames/60,once:false,blank:true,keys,curves,orderFrames,partScales,offsets:{},power:1}
 })
}
if(typeof module!=='undefined')module.exports={knightCycles,walkEntry,directSlash}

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

function directSlash(bones,walk){
 const a=knightCycles(bones,walk.orderFrames[0],true)[1]
 for(const [i,track] of Object.entries(a.keys))track[0]=walk.keys[i][0].slice()
 return {...a,name:'Sword attack',once:true,entryFrom:'Walk',windupEnd:30}
}
