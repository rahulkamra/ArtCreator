// Texture coordinates are in the original 512px reference.
async function tomatoRig(){
 const im=new Image();im.src=tomatoTexture;await im.decode()
 const ox=104,oy=24
 kind='tomato';artImported=true;undo=[];redo=[];sel=2;order=[];bones=[]
 clips=[tomatoAttack()];clip=clips[0]
 ref=surface();ref.getContext('2d').drawImage(im,ox,oy)
 historyLog=['Attack · one-second trident spell','Completed occluded contours and face','Fitted eight illustrated parts to source texture']
 function part(name,parent,x,y,X,Y){
 let i=bones.length
 bones.push({name,parent,x:x+ox,y:y+oy,X:X+ox,Y:Y+oy,angle:0,soft:0,img:surface(),visible:true});order.push(i)
 }
 part('Ground',-1,215,413,215,449)
 part('Shadow',0,215,412,300,412)
 part('Tomato',0,215,354,219,191)
 part('Gold band',2,224,355,326,343)
 part('Left eye',2,177,225,174,280)
 part('Right eye',2,243,231,238,284)
 part('Leaf crown',2,223,178,219,94)
 part('Shield',2,143,343,106,309)
 part('Trident',2,378,305,404,112)
 for(let i of [4,5,7,8])bones[i].mode='rigid'
 bones[6].soft=.45
 const path=(i,d,color)=>{let g=bones[i].img.getContext('2d');g.save();g.translate(ox,oy);g.fillStyle=color;g.fill(new Path2D(d));g.restore()}
 const brown='#5b3000',red='#e53838',maroon='#700000'
 path(1,'M88 405 C88 344 355 344 355 405 C355 466 88 466 88 405','#9ca1a8')
 path(2,'M55 249 C55 176 138 116 215 117 C308 117 371 188 371 262 C371 340 307 398 215 398 C118 398 53 341 55 249',maroon)
 path(2,'M78 254 C78 193 142 140 214 140 C289 140 349 192 349 265 C349 330 285 374 215 374 C139 374 76 333 78 254',red)
 path(3,'M68 294 C143 328 271 334 365 298 C347 376 287 409 214 409 C136 409 85 368 68 294',brown)
 path(3,'M104 332 Q219 361 328 334 C305 367 267 387 215 387 Q145 386 104 332','#ffc814')
 path(4,'M164 229 Q166 214 181 218 Q193 219 191 232 L187 278 Q186 288 173 287 Q160 286 161 274Z',maroon)
 const raw=ref.getContext('2d').getImageData(ox,oy,512,512)
 const maps=bones.map(()=>new ImageData(512,512))
 // Keep the original texture within each mapped region. Unmix the pale backdrop at exposed edges.
 const pal=[[222,229,240],[156,161,168],[229,56,56],[112,0,0],[91,48,0],[255,200,20],[230,158,2],[39,67,26],[104,174,71],[255,82,82]]
 for(let y=55;y<456;y++)for(let x=30;x<480;x++){
 let k=(y*512+x)*4,[r,g,b]=raw.data.subarray(k,k+3)
 let best=1e6,c=0
 pal.forEach(([R,G,B],j)=>{let d=(r-R)**2+(g-G)**2+(b-B)**2;if(d<best){best=d;c=j}})
 if(c<2)continue
 let id=0
 if((c===7||c===8)&&x>141&&x<305&&y<204)id=6
 else if(x>318&&x> (y<225?315:355-(y-230)*.125)&&[4,5,6].includes(c))id=8
 else if(x<205&&y>262&&x<Math.min(200,177+(y-267)*.27,200-(y-364)*.72)&&[4,5,6].includes(c))id=7
 else if(y>298&&[4,5,6].includes(c)&&x>105&&x<350)id=3
 else if(c===3&&x>151&&x<200&&y>210&&y<289)id=4
 else if(c===3&&x>220&&x<266&&y>215&&y<295)id=5
 else if(c===2||c===9||c===3)id=2
 if(!id)continue
 let dst=maps[id].data
 if(best>900)[r,g,b]=pal[c]
 if(id===7&&x>188&&c!==4)continue
 dst.set([r,g,b,255],k)
 }
 for(let i=1;i<bones.length;i++){
 let a=surface(512,512);a.getContext('2d').putImageData(maps[i],0,0)
 let g=bones[i].img.getContext('2d')
 if(i===2){
 g.save();g.beginPath();g.rect(ox+248,oy+205,70,94);g.clip()
 for(let k=0;k<maps[i].data.length;k+=4)if(maps[i].data[k]<200)maps[i].data[k+3]=0
 a.getContext('2d').putImageData(maps[i],0,0);g.drawImage(a,ox,oy);g.restore()
 }else if(i===3){
 path(3,'M216 376 Q236 366 243 355 Q275 356 305 347 Q272 377 216 376','#e69e02')
 }else if(i===4){
 path(4,'M164 229 Q165 214 181 218 Q193 219 191 232 L187 278 Q186 288 173 287 Q160 286 161 274Z',maroon)
 }else g.drawImage(a,ox,oy)
 bounds(bones[i])
 }
 unlockedStage=4;go(1);mask=false;list=false;ui()
}
function tomatoAttack(){return {name:'Attack',duration:1,power:1,offsets:{},once:true}}
function tomatoVisible(i){
 let visible=surface(),g=visible.getContext('2d')
 g.drawImage(bones[i].img,0,0)
 g.globalCompositeOperation='destination-out'
 for(let j of order.slice(order.indexOf(i)+1))g.drawImage(bones[j].img,0,0)
 return visible
}



const sparkFrames=new Map()
function sparkIndex(t){let k=Math.floor(t*60+.00001);return k>=9&&k<39?k:-1}
function spark(k){
 if(sparkFrames.has(k))return sparkFrames.get(k)
 let c=surface(160,160),g=c.getContext('2d')
 g.translate(80,80)
 let burst=k>=24,q=burst?(k-24)/15:(k-9)/15
 let r=burst?49*(1-q)**1.7:3+q*18
 let glow=g.createRadialGradient(0,0,0,0,0,r*1.65)
 glow.addColorStop(0,'#ffffeb');glow.addColorStop(.4,'#ffe760c0');glow.addColorStop(1,'#ff992100')
 g.fillStyle=glow;g.fillRect(-80,-80,160,160)
 function star(x,y,size,n,fill,spin){
 g.beginPath()
 for(let i=0;i<2*n;i++){let a=spin+i*pi/n,d=size*(i%2?.31:1);g.lineTo(x+Math.cos(a)*d,y+Math.sin(a)*d)}
 g.closePath();g.fillStyle=fill;g.fill()
 }
 star(0,0,r,burst?8:4,'#ffbb18',q*1.6)
 star(0,0,r*.8,burst?8:4,'#ffffe4',q*1.6)
 for(let j=0;j<7;j++){
 let a=tau*j/7+.25*q,d=burst?31+35*q:48-24*q
 star(d*Math.cos(a),d*Math.sin(a),(burst?1-q:q)*(j%2?9:6),4,j%2?'#ffbc1b':'#fffdda',a)
 }
 sparkFrames.set(k,c);return c
}
