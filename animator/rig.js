'use strict'
const W=720,H=560,$=id=>document.getElementById(id),pi=Math.PI,tau=2*pi,rad=pi/180
const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d')
function surface(w=W,h=H){let c=document.createElement('canvas');c.width=w;c.height=h;return c}
let bones,order,kind,ref,clips,clip,sel,artImported,historyLog
function makeRig(type){
 kind=type;bones=[];order=[];artImported=false
 let g
 function part(name,parent,x,y,X,Y,z){
 let b={name,parent,x,y,X,Y,z,angle:0,soft:0,img:surface(),visible:true}
 bones.push(b);g=b.img.getContext('2d');g.lineCap=g.lineJoin='round';return bones.length-1}
 function shape(d,c){g.fillStyle=c;g.fill(new Path2D(d))}
 function line(d,c,w){g.lineWidth=w;g.strokeStyle=c;g.stroke(new Path2D(d))}
 function oval(x,y,a,b,c){g.fillStyle=c;g.beginPath();g.ellipse(x,y,a,b,0,0,tau);g.fill()}
 const ink='#232036',milk='#ffefd2',red='#ef653e',gold='#ffb64a',teal='#30bbad',skin='#dd895e'
 if(type==='cat'){
 part('Body',-1,340,325,465,315,5)
 shape('M204 317 Q212 262 278 270 Q393 307 449 230 L493 283 Q481 393 376 375 Q310 366 248 386 Q183 370 204 317',red)
 shape('M354 370 Q452 351 451 259 L491 292 Q481 394 354 370',milk)
 for(let x of [273,302,331])shape('M'+x+' 283 q22 -4 27 4 l-3 32 Z','#bb4434')
 part('Tail base',0,240,329,143,269,0)
 line('M240 329 Q161 339 143 269',red,48)
 part('Tail tip',1,143,269,184,135,1)
 line('M143 269 Q116 188 184 135',red,48);line('M156 166 Q168 146 184 135',milk,49)
 for(let i=0;i<4;i++){
 let rear=i<2,far=i%2===0,x=[276,247,422,453][i],a=x+(rear?25:-9),f=x+(far?16:-10),c=far?'#ad4234':red,z=far?2:7
 let id=part(['Back far','Back near','Front far','Front near'][i],0,x,330,a,392,z)
 line('M'+x+' 330 L'+a+' 392',c,rear?61:40)
 part('Paw '+(i+1),id,a,392,f,451,z+1)
 line('M'+a+' 392 L'+f+' 451',c,36);oval(f+7,451,25,15,far?'#dea875':milk)
 }
 part('Head',0,459,272,507,187,10)
 shape('M408 210 L397 114 Q403 103 462 157 L506 152 L561 110 L553 200 Q597 274 510 290 Q408 299 397 236Z',gold)
 shape('M413 136 L448 168 L420 188Z M543 137 L514 165 L543 182Z','#ce573d')
 oval(484,248,61,36,milk)
 for(let x of [455,525]){oval(x,214,15,21,ink);oval(x+5,207,5,6,'white');line('M'+(x-12)+' 184 l19 -5',ink,4)}
 shape('M475 235 Q486 229 497 235 L486 246Z',ink);line('M486 244 q-10 15 -20 5 M486 244 q8 15 20 5',ink,3)
 line('M420 273 Q467 304 509 287','#19a69e',15);oval(477,299,12,13,gold);oval(477,304,3,4,ink)
 }else if(type==='person'){
 part('Torso',-1,360,321,360,195,5)
 shape('M309 213 Q360 179 411 213 L426 321 Q362 350 294 321Z',teal)
 shape('M309 296 Q358 309 415 296 L423 320 Q352 343 296 320Z','#188e8a')
 line('M390 207 L320 315',ink,12);oval(365,246,10,10,gold)
 for(let i=0;i<2;i++){
 let s=i?1:-1,x=360+s*31,a=360+s*43
 let id=part(i?'Right thigh':'Left thigh',0,x,312,a,386,1)
 line('M'+x+' 312 L'+a+' 386',ink,51)
 part(i?'Right boot':'Left boot',id,a,386,a,465,2)
 line('M'+a+' 386 v76',ink,40);line('M'+a+' 429 v31 l'+s*16+' 4',red,42)
 line('M'+(a-19)+' 476 h38 l'+s*14+' 0',milk,8)
 let u=360+s*48,v=360+s*79
 let arm=part(i?'Right arm':'Left arm',0,u,227,v,280,6)
 line('M'+u+' 227 L'+v+' 280',teal,45)
 part(i?'Right hand':'Left hand',arm,v,280,v+s*16,338,7)
 line('M'+v+' 280 l'+s*16+' 57',teal,38);oval(v+s*16,342,18,21,skin)
 line('M'+(v+s*13)+' 320 l'+s+' 3',gold,39)
 }
 part('Head',0,360,200,360,118,9)
 oval(360,142,77,74,ink);oval(360,154,60,53,skin)
 shape('M294 158 Q281 85 356 89 Q431 91 425 151 Q388 136 380 117 Q365 153 294 158',ink)
 for(let x of [338,386]){oval(x,158,6,10,ink);oval(x+2,155,2,3,milk)}
 line('M352 177 q10 9 20 -1',ink,4)
 oval(356,96,74,45,red);line('M289 108 Q353 92 426 108',gold,23)
 oval(350,51,17,16,gold);line('M316 201 Q355 222 402 199',red,24)
 }else{
 for(let i=0;i<8;i++){let x=570-i*60,y=263+Math.sin(i*.85)*35
 part(i?'Segment '+i:'Head',i-1,x,y,x-60,263+Math.sin((i+1)*.85)*35,8-i)
 let b=bones[i];line('M'+x+' '+y+' L'+b.X+' '+b.Y,teal,66-i*6)
 oval(x,y-9,10,6,gold)
 if(!i){oval(570,y,56,47,teal);oval(578,y+17,43,24,milk);oval(591,y-11,9,13,ink);oval(594,y-15,3,4,'white');line('M593 285 l42 0 l12 -7 M635 285 l12 8',red,4)}
 }}
 order=bones.map((_,i)=>i).sort((a,b)=>bones[a].z-bones[b].z)
 ref=surface();for(let i of order)ref.getContext('2d').drawImage(bones[i].img,0,0)
 clips=['Idle',type==='snake'?'Slither':type==='cat'?'Trot':'Walk'].map((name,i)=>({name,duration:i?1.25:3,power:1,offsets:{}}));clip=clips[0];sel=0;historyLog=['Created '+type+' template']
}
// In-place gait. The planted target travels backwards at a constant speed.
function stride(i,t,p,bob){
 let cat=kind==='cat',upper=cat?i-(i+1)%2:i-(i-1)%4
 let b=bones[upper],d=bones[upper+1]
 let shift=cat?([3,9].includes(upper)?0:.5):upper===1?0:.5
 let phase=(t+shift)%1,swing=Math.max(0,(phase-.5)*2)
 let travel=phase<=.5?1-4*phase:-Math.cos(pi*swing)
 let x=d.X-b.x+travel*(cat?24:13)*p,y=d.Y-b.y-bob-Math.sin(pi*swing)**2*19*p
 let A=Math.hypot(d.x-b.x,d.y-b.y),B=Math.hypot(d.X-d.x,d.Y-d.y)
 if(A*B<1)return 0
 let r1=Math.atan2(d.y-b.y,d.x-b.x),r2=Math.atan2(d.Y-d.y,d.X-d.x)
 let sign=Math.sign(Math.sin(r2-r1))||1
 let bend=sign*Math.acos(Math.max(-1,Math.min(1,(x*x+y*y-A*A-B*B)/(2*A*B))))
 let a=i===upper?Math.atan2(y,x)-Math.atan2(B*Math.sin(bend),A+B*Math.cos(bend))-r1:bend-r2+r1
 return Math.atan2(Math.sin(a),Math.cos(a))/rad
}
// Frames at 60 Hz. Separate curves allow the crown to trail the body.
function sampleTrack(keys,f,curve){
 if(!keys.length)return [0,0,0]
 if(f<=keys[0][0])return keys[0].slice(1,4);if(f>=keys.at(-1)[0])return keys.at(-1).slice(1,4)
 for(let k=1;k<keys.length;k++){
 let [end,...q]=keys[k],[start,...v]=keys[k-1]
 if(f<=end){
 let u=(f-start)/(end-start),ease=u*u*(3-2*u)
 return q.map((z,j)=>{
 let value=v[j]+(z-v[j])*ease
 if(curve==="linear")return v[j]+(z-v[j])*u;if(curve==="flow"){
 // Carry velocity across intermediate poses, easing to rest at both ends.
 let prev=keys[k-2],next=keys[k+1]
 let m0=prev?(z-prev[j+1])/(end-prev[0]):0
 let m1=next?(next[j+1]-v[j])/(next[0]-start):0
 value+=(end-start)*u*(1-u)*((1-u)*m0-u*m1)
 }
 return value
 })
 }
 }
 return [0,0,0]
 }
function attackTrack(i){let z=[0,0,0,0],end=[60,0,0,0]
 return ({
 0:[z,[14,-65,0,0],[18,-65,0,0],[24,-24,0,0],[29,-25,0,0],[38,-30,0,0],[50,4,0,0],end],
 2:[z,[15,0,7,-9],[18,0,3,-7],[24,0,-21,8],[28,0,-18,7],[36,0,5,-4],[47,0,-5,2],end],
 4:[z,[15,1,5,11],[24,7,1,6],[32,6,1,6],[46,0,0,-3],end],
 5:[z,[15,1,5,-11],[24,7,1,-6],[32,6,1,-6],[46,0,0,3],end],
 6:[z,[12,0,0,12],[19,0,0,-15],[24,0,0,-24],[31,0,0,17],[43,0,0,-8],[53,0,0,4],end],
 7:[z,[16,-12,-9,-10],[24,-19,0,-13],[33,-10,4,-7],[44,4,-6,7],end],
 8:[z,[7,12,6,6],[15,12,-13,-10],[18,7,-26,-14],[21,-14,-35,9],
 [24,-34,-22,43],[26,-39,-10,51],[31,-33,-18,39],[36,-10,-27,26],
 [44,12,-10,-15],[49,9,4,-8],[54,2,2,6],end]
 })[i]||[]

}
function local(i,t,c){
 let b=bones[i],a=b.angle+(c?.offsets[i]||0),x=0,y=0
 if(c&&(c.keys||kind==='tomato'||kind==='custom')){
 let keys=c.keys?.[i]??(kind==='tomato'&&!c.blank?attackTrack(i):[])
 let [x,y,r]=sampleTrack(keys,t*(c.frames||60),c.curves?.[i]??(kind==='tomato'?(i===8?'flow':'ease'):'linear'))
 return {x:x*c.power,y:y*c.power,a:a+r*c.power}
 }
 if(c){
 let u=t*tau,p=c.power,w=Math.sin(u)*p,idle=c.name==='Idle',wave=c.name==='Wave'
 let bob=kind==='snake'?8*w:idle?1.6*(1+Math.sin(u))*p:wave?0:(5+2*Math.cos(2*u))*p
 if(!i)y=bob
 if(kind==='snake')a+=Math.sin(u-i*.8)*p*(idle?2:8)
 else if(b.name==='Head')a+=Math.sin(u-.8)*p*(idle?3:4)
 else if(kind==='cat'){
 if(i===1||i===2)a+=Math.sin(u-i*.8)*p*(wave?27:10)
 if(i>=3&&i<=10)a+=stride(i,t,idle||wave?0:p,bob)
 }else if(i&&i<9){
 let j=(i-1)%4,s=i>4?1:-1
 if(j<2)a+=stride(i,t,idle||wave?0:p,bob)
 else if(wave&&i>=7)a+=i===7?-92*p:-55*p+20*w
 else if(!idle&&!wave)a+=j===2?-s*20*w:-10*p
 else if(j>=2)a+=s*w*3
 }
 }
 return {a,x,y}
}
function transform(b,m,x,y){let dx=x-b.x,dy=y-b.y;return [m.x+dx*m.c-dy*m.s,m.y+dx*m.s+dy*m.c]}
function pose(t,c){
 let out=[]
 bones.forEach((b,i)=>{let l=local(i,t,c);if(!c&&step===3&&testPose[i])l={...testPose[i],a:l.a+testPose[i].a};let p=out[b.parent],a=l.a*rad+(p?.a||0),[x,y]=p?transform(bones[b.parent],p,b.x,b.y):[b.x,b.y]
 out.push({a,c:Math.cos(a),s:Math.sin(a),x:x+(p?p.c*l.x-p.s*l.y:l.x),y:y+(p?p.s*l.x+p.c*l.y:l.y)})})
 return out
}
function bounds(b){
 let data=b.img.getContext('2d').getImageData(0,0,W,H).data,x=W,y=H,r=-1,d=-1
 for(let i=3;i<data.length;i+=4)if(data[i]){let k=i>>2,u=k%W,v=Math.floor(k/W);x=Math.min(x,u);y=Math.min(y,v);r=Math.max(r,u);d=Math.max(d,v)}
 b.box=r<0?null:{x,y,w:r-x+1,h:d-y+1}
}
function grid(b){
 let {x,y,w,h}=b.box,N=6,V=[],T=[]
 for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){
 let X=x+w*i/N,Y=y+h*j/N,D=Math.hypot(X-b.x,Y-b.y)
 V.push([X,Y,b.parent<0?0:b.soft*.5*Math.max(0,1-D/55)])
 let k=j*(N+1)+i;if(i*j)T.push([k-N-2,k-N-1,k],[k-N-2,k,k-1])
 }
 return {V,T}
}






