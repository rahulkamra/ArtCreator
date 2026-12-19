// 720 x 560 archer template. Layer coordinates are in the bind pose.
// Two coincident pivots allow opposite rotations with a single weighted skin.
function archerRig(images,{redrawn=false}={}){
 const spec=[
 ['Torso and belt',-1,350,373,350,293],['Head',0,355,286,355,184],
 ['Ponytail',1,299,150,221,163],['Robe',0,350,373,350,473],
 ['Rear boot',0,286,486,270,498],['Lead boot',0,410,486,426,498],
 ['Quiver',0,304,331,252,241],['Draw mitten',0,313,358,294,350],
 ['Bow grip',0,450,276,480,276],['Upper limb',8,450,276,359,40],
 ['Bow mesh',9,450,276,330,476],['Grip mitten',8,450,276,469,266],
 ['Arrow',0,300,270,658,270]]
 const bones=spec.map(([name,parent,x,y,X,Y],i)=>({name,parent,x,y,X,Y,img:images[i],angle:0,soft:0,visible:true,mode:'rigid'}))
 if(redrawn){
   bones[9].X=345;bones[9].Y=81;bones[10].X=345;bones[10].Y=471;bones[12].X=598
 }
 const rows=redrawn?Array.from({length:20},(_,i)=>[76+i*400/19,333,492]):[[18,312,404],[47,312,413],[66,313,439],[90,350,466],[120,388,484],[150,408,498],[175,420,498],[206,420,492],[235,421,475],[263,421,475],[276,421,475],[289,421,475],[318,417,475],[350,405,489],[376,396,489],[408,378,474],[438,344,454],[456,299,441],[480,299,413],[499,299,390]]
 const V=[],T=[],last=rows.length-1,ids=rows.map(()=>[])
 function point(j,k){
  const [y,l,r]=rows[j];ids[j][k]=V.length;V.push([l+(r-l)*k/4,y])
 }
 for(let j=0;j<=last;j++)point(j,0)
 for(let k=1;k<4;k++)point(last,k)
 for(let j=last;j>=0;j--)point(j,4)
 for(let k=3;k>0;k--)point(0,k)
 const n=V.length
 for(let j=1;j<last;j++)for(let k=1;k<4;k++)point(j,k)
 for(let j=0;j<last;j++)for(let k=0;k<4;k++){
  const a=ids[j],b=ids[j+1]
  T.push([a[k],a[k+1],b[k]],[b[k],a[k+1],b[k+1]])
 }
 Object.assign(bones[10],{mode:'contour',manual:{V,T,n,box:{x:296,y:16,w:205,h:486}},
 weights:V.map(([,y])=>Math.max(0,Math.min(1,.5+(276-y)/118)))})
 const clips=['Idle','Walk','Attack'].map((name,index)=>{
  const walk=index===1,attack=index===2
  const keys={},world=[]
  function place(i,x,y,a){
   const b=bones[i],par=bones[b.parent],p=world[b.parent]
   const r=(p?.a||0)*Math.PI/180,c=Math.cos(r),s=Math.sin(r)
   const dx=x-(p?.x||0),dy=y-(p?.y||0)
   world[i]={x,y,a}
   keys[i]=[[0,c*dx+s*dy-b.x+(par?.x||0),c*dy-s*dx-b.y+(par?.y||0),a-(p?.a||0)]]
  }
  function attach(i,angle){
   const b=bones[i],par=bones[b.parent],p=world[b.parent],r=p.a*Math.PI/180
   const x=b.x-par.x,y=b.y-par.y
   place(i,p.x+x*Math.cos(r)-y*Math.sin(r),p.y+x*Math.sin(r)+y*Math.cos(r),p.a+angle)
  }
  place(0,attack?305:350,373,attack?-14:walk?12:0)
  attach(1,attack?-10:walk?-6:0);attach(2,walk?34:attack?-16:0)
  attach(3,walk?6:attack?9:0)
  place(4,walk?242:attack?210:286,walk?452:486,walk?45:0)
  place(5,walk?392:attack?377:410,attack?478:486,walk?7:0)
  attach(6,0)
  const [x,y,rot,bend]=attack?[518,196,-25,0]:walk?[390,350,-110,13]:[333,290,151,14]
  place(8,x,y,rot);attach(9,bend);attach(10,-2*bend);attach(11,0)
  const a=-25*Math.PI/180
  const reach=redrawn?220:262
  const nx=x-reach*Math.cos(a)+20*Math.sin(a),ny=y-reach*Math.sin(a)-20*Math.cos(a)
  place(7,attack?nx:walk?(redrawn?268:225):353,attack?ny:walk?306:328,attack?-18:0)
  place(12,nx,ny,-25)
  return {name,poseStudy:true,once:true,frames:60,duration:1,blank:true,power:1,offsets:{},keys,curves:{},
   bow:{upper:9,lower:10,relax:bend},visibility:attack?{}:{12:[0,0]}}
 })
 // Register all layers to the same stage, reserving clearance for the relaxed upper tip.
 const scale=.82,X=x=>65+x*scale,Y=y=>68+y*scale
 for(const b of bones){b.x=X(b.x);b.X=X(b.X);b.y=Y(b.y);b.Y=Y(b.Y)}
 for(const v of V){v[0]=X(v[0]);v[1]=Y(v[1])}
 bones[10].manual.box=redrawn?{x:337,y:129,w:133,h:331}:{x:306,y:79,w:172,h:404}
 for(const c of clips)for(const row of Object.values(c.keys)){row[0][1]*=scale;row[0][2]*=scale}
 clips[1].keys[5][0][2]=0
 return {bones,clips,order:[4,5,6,3,0,2,1,8,9,10,12,11,7]}
}
module.exports={archerRig}
