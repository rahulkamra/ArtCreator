'use strict';
// Recover the waist and orientation from the tracked plate. Only the cloth may shear.
function restoreBody(points,parts,{scale,waist,armor,head=[],cloth=[],neck,hand}){
 const root=parts[armor[0]], [x,y,w,h]=root.crop
 const a=root.offset*2,b=a+2*(root.nx-1),d=a+2*root.nx*(root.ny-1)
 const u=(points[b]-points[a])/w,v=(points[b+1]-points[a+1])/w
 const j=(points[d]-points[a])/h,k=(points[d+1]-points[a+1])/h
 const c=u*scale/Math.hypot(u,v),s=v*scale/Math.hypot(u,v)
 const X=points[a]+u*(waist[0]-x)+j*(waist[1]-y)
 const Y=points[a+1]+v*(waist[0]-x)+k*(waist[1]-y)
 const lift=Math.min(0, (neck?.maxWaistY??Infinity)-Y)
 const move=(index,dx,dy)=>{
  const p=parts[index]
  for(let i=2*p.offset;i<2*(p.offset+p.nx*p.ny);i+=2){points[i]+=dx;points[i+1]+=dy}
 }
 for(const index of head){
  const dist=waist[1]-neck.y
  move(index,(s+j)*dist,lift-(c-k)*dist)
 }
 if(hand!==undefined)move(hand,(c-u)*90+(s+j)*65,lift+(v-s)*-90-(c-k)*65)
 for(const index of [...armor,...cloth]){
  const p=parts[index],[left,top,width,height]=p.crop
  for(let row=0;row<p.ny;row++)for(let col=0;col<p.nx;col++){
   const i=2*(p.offset+row*p.nx+col)
   const dx=left+width*col/(p.nx-1)-waist[0],dy=top+height*row/(p.ny-1)-waist[1]
   if(cloth.includes(index)){
    const hem=Math.max(0,Math.min(1,dy/130))
    points[i]=X+dx*scale+(points[i]-X-dx*scale)*.36
    points[i+1]=Y+lift+dy*scale+hem*(neck.hemY-Y-lift-130*scale)*.85
   }else{
    points[i]=X+c*dx-s*dy
    points[i+1]=Y+lift+s*dx+c*dy
   }
  }
 }
}
function groundPose(points,parts,feet){
 for(const [id,x,y] of feet){
  const p=parts[id],start=p.offset*2,size=p.nx*p.ny*2,mid=start+size/2-1
  const dx=x-points[mid],dy=y-points[mid+1]
  for(let k=start;k<start+size;k+=2){points[k]+=dx;points[k+1]+=dy}
 }
}
function relativeKey(frame,b,parent,m,p,prev){
 const radians=(p?.a||0)*Math.PI/180,c=Math.cos(radians),s=Math.sin(radians)
 const x=m.x-(p?.x||0),y=m.y-(p?.y||0)
 let r=m.a-(p?.a||0)-b.angle
 if(Number.isFinite(prev))r+=360*Math.round((prev-r)/360)
 return [frame,c*x+s*y-b.x+(parent?.x||0),-s*x+c*y-b.y+(parent?.y||0),r]
}
function stepTrack(keys,f){
 const i=keys.findIndex(k=>k[0]>=f)
 if(i<0)return keys.at(-1).slice(1)
 if(!i)return keys[0].slice(1)
 const a=keys[i-1],b=keys[i],v=(f-a[0])/(b[0]-a[0]),u=v*v*(3-2*v)
 return a.slice(1).map((x,j)=>x+(b[j+1]-x)*u)
}
function gripPose(points,parts,{hand,weapon,palm,grip,scale}){
 const p=parts[weapon],a=p.offset*2,b=a+2*(p.nx-1),[left,top,w]=p.crop
 const u=(points[b]-points[a])/w,v=(points[b+1]-points[a+1])/w
 const x=points[a]+u*(grip[0]-left)-v*(grip[1]-top)
 const y=points[a+1]+v*(grip[0]-left)+u*(grip[1]-top)
 const mag=Math.hypot(u,v),c=u*scale/mag,s=v*scale/mag
 const h=parts[hand],[l,t,width,height]=h.crop
 for(let j=0;j<h.ny;j++)for(let i=0;i<h.nx;i++){
  const k=(h.offset+j*h.nx+i)*2,dx=l+i*width/(h.nx-1)-palm[0],dy=t+j*height/(h.ny-1)-palm[1]
  points[k]=x+dx*c-dy*s;points[k+1]=y+dx*s+dy*c
 }
}
function prepareBones(bones,lock){
 return bones.map((b,i)=>{
  const p={...b,visible:true,mode:'contour',soft:lock.cloth.includes(i)?.22:0}
  if(i===lock.hand)[p.x,p.y,p.X,p.Y]=[...lock.palm,lock.palm[0]-16,lock.palm[1]+18]
  if(i===lock.weapon)[p.x,p.y,p.X,p.Y]=[...lock.grip,...lock.tip]
  return p
 })
}
function footPose(points,parts,lock,f){
 for(const [id,keys] of lock.steps){
  const [x,y,angle]=stepTrack(keys,f),p=parts[id],start=p.offset*2,size=p.nx*p.ny*2,mid=start+size/2-1
  const ox=points[mid],oy=points[mid+1],c=Math.cos(angle*Math.PI/180),s=Math.sin(angle*Math.PI/180)
  for(let k=start;k<start+size;k+=2){
   const dx=points[k]-ox,dy=points[k+1]-oy
   points[k]=x+c*dx-s*dy;points[k+1]=y+s*dx+c*dy
  }
 }
}

function stageBody(points,parts,lock,f){
 const {feet,beats}=lock
 if(lock.steps)footPose(points,parts,lock,f);else groundPose(points,parts,feet)
 const n=beats.findIndex(k=>k[0]>=f),a=beats[Math.max(0,n-1)],b=beats[n<0?beats.length-1:n]
 let u=(f-a[0])/(b[0]-a[0]||1);u=u*u*(3-2*u)
 const [,x,y,rot,nod,drag,gx,gy]=a.map((v,i)=>v+(b[i]-v)*u)
 const rad=Math.PI/180
 for(const i of [...lock.armor,...lock.head,...lock.cloth,lock.free]){
  const p=parts[i],[left,top,w,h]=p.crop
  let angle=rot,px=x,py=y,ox=lock.waist[0],oy=lock.waist[1]
  if(lock.cloth.includes(i))angle=drag
  if(lock.head.includes(i)){
   px+=Math.sin(rot*rad)*148;py-=Math.cos(rot*rad)*148
   oy-=148/lock.scale;angle=nod
  }
  if(i===lock.free){px+=gx;py+=gy;ox=530;oy=357;angle=-rot}
  const c=lock.scale*Math.cos(angle*rad),s=lock.scale*Math.sin(angle*rad)
  for(let j=0;j<p.ny;j++)for(let k=0;k<p.nx;k++){
   const ii=(p.offset+j*p.nx+k)*2,dx=left+w*k/(p.nx-1)-ox,dy=top+h*j/(p.ny-1)-oy
   points[ii]=px+c*dx-s*dy;points[ii+1]=py+s*dx+c*dy
  }
 }
}
function keyClip(bones,meta,samples){
 const keys={},curves={},scales={},orderFrames=[]
 samples.forEach((points,frame)=>{
  const world=[]
  orderFrames.push(meta.order[Math.min(meta.order.length-1,Math.round(frame*meta.rate/60))])
  bones.forEach((b,i)=>{
   const p=meta.parts[i],start=2*p.offset,end=start+2*(p.nx-1),[left,top,w]=p.crop
   const c=(points[end]-points[start])/w,s=(points[end+1]-points[start+1])/w
   const dx=b.x-left,dy=b.y-top
   const m={x:(points[start]+dx*c-dy*s)/meta.bodyLock.scale+110,y:(points[start+1]+dx*s+dy*c)/meta.bodyLock.scale+30,a:Math.atan2(s,c)*180/Math.PI}
   world.push(m)
   const track=keys[i]??=[]
   track.push(relativeKey(frame,b,bones[b.parent],m,world[b.parent],track.at(-1)?.[3]))
   curves[i]='linear'
   if(i===meta.bodyLock.weapon)(scales[i]??=[]).push(Math.hypot(c,s)/meta.bodyLock.scale)
  })
 })
 return {name:'Sword attack',duration:samples.length/60,frames:samples.length-1,once:true,power:1,offsets:{},blank:true,keys,curves,partScales:scales,orderFrames}
}

function clipRange(meta,count){
 const first=meta.startPose||0,rate=meta.rate||24
 const end=Math.ceil(count*60/rate)-1
 return {start:first/rate,end,strike:Math.min(end,Math.max(0,((meta.strikePose??(meta.record?56:44))-first)*60/rate))}
}
function rigParts(r,meta){
 if(!r)throw Error("Rig missing from this browser")
 if(r.source?.id!==meta.entity)throw Error("Rig belongs to another entity")
 if(r.trashed&&meta.readOnlySource!==r.id)throw Error("Saved rig is in Trash")
 if(!r.bones||r.bones.length!==meta.parts.length-(meta.front||meta.parts.at(-1)?.name==="Shield"?1:0))throw Error("Expected "+(meta.parts.length-(meta.front||meta.parts.at(-1)?.name==="Shield"?1:0))+" parts, found "+(r.bones?.length||0))
 for(const [i,b] of r.bones.entries())if(b.name!==meta.parts[i].name||!b.img.startsWith('data:image/png'))throw Error("Artwork mismatch on layer "+i+" "+b.name)
 return r.bones
}
async function savedParts(meta){
 const r=await new Promise((resolve,reject)=>{
 const req=indexedDB.open('AnimatorLibrary:'+meta.store)
 req.onupgradeneeded=()=>req.transaction.abort()
 req.onerror=()=>reject(Error('Open this comparison in the original ArtCreator browser.'))
 req.onsuccess=()=>{const db=req.result,read=db.transaction('characters').objectStore('characters').get(meta.record)
 read.onsuccess=()=>resolve(read.result);read.onerror=()=>reject(read.error);db.close()}
 })
 return {bones:rigParts(r,meta),source:r}
}
if(typeof module!=='undefined')module.exports={gripPose,stepTrack,prepareBones,relativeKey,groundPose,keyClip,rigParts,clipRange,restoreBody}
else{
const el=id=>document.getElementById(id);
const id=location.hash.slice(1),root='/requests/'+id+'/',path=root+'attack/';
async function start(){
 if(!/^[a-f0-9-]{36}$/.test(id))throw Error("Choose an animation from its history entry.");
 const url=new URL(location.href),options={attack:"1 · Current mesh",ik:"2 · Skeletal IK",track:"3 · Video tracking",dynamics:"4 · Physics",sparse:"5 · Sparse key poses"};
 const compare=url.searchParams.get("method")==="all";
 const choice=compare?"attack":url.searchParams.get("method")||"attack";
 if(!Object.hasOwn(options,choice))throw Error("Unknown method");
 const get=async file=>{const res=await fetch(root+choice+"/"+file,{cache:"no-store"});if(!res.ok)throw Error("Rig unavailable");return res};
 const meta=await (await get("rig.json")).json();
 if(meta.methods){
  const lab=document.createElement("a");
  lab.href="/lab.html#"+id;lab.textContent="Five independent methods";
  el("strategy").before(lab);
  const studies=document.createElement("a");
  studies.href="/studies.html#"+id;studies.textContent="Six PNG studies";
  lab.after(studies);
  for(const key of meta.methods)el("strategy").add(new Option(options[key],key));
  el("strategy").add(new Option("Compare all five","all"));
  el("strategy").hidden=false;el("strategy").value=compare?"all":choice;
  el("strategy").onchange=()=>{url.searchParams.set("method",el("strategy").value);url.searchParams.set("frame",frame);location.assign(url)};
 }
 const video=el("ref"), gl=el("rig").getContext("webgl2",{alpha:false,antialias:true,preserveDrawingBuffer:true});
 if(!gl)throw Error("Enable WebGL 2 to render the mesh.");
 el("back").href="/#project/"+meta.project+"/entities/"+meta.entity+"/animations";
 el("history").href="/#history/"+id;
 el("title").textContent=meta.title;
 const response=await fetch(root+"video-1.mp4");
 if(!response.ok)throw Error("Reference video unavailable");
 video.src=URL.createObjectURL(await response.blob());
 await new Promise((resolve,reject)=>{video.onloadeddata=resolve;video.onerror=()=>reject(Error("Reference could not be decoded"))});
 const prog=gl.createProgram();
 function shader(type,src){
   const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));gl.attachShader(prog,s);
 }
 shader(gl.VERTEX_SHADER,`#version 300 es
 layout(location=0) in vec2 v;layout(location=1) in vec2 uv;out vec2 t;
 void main(){gl_Position=vec4(v.x/320.-1.,1.-v.y/320.,0,1);t=uv;gl_PointSize=6.;}`);
 shader(gl.FRAGMENT_SHADER,`#version 300 es
 precision highp float;in vec2 t;uniform sampler2D src;uniform int line;out vec4 color;
 void main(){vec4 a=texture(src,t);if(line==1&&a.a<.3)discard;color=line==2?vec4(1.,.35,.05,1.):line==1?vec4(.05,.42,.34,.5):a;}`);
 gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
 gl.useProgram(prog);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
 const line=gl.getUniformLocation(prog,"line"),parts=meta.parts,indices=[],edges=[],coords=[];
 const raw=new Int16Array(await (await get("pose.bin")).arrayBuffer()),stride=meta.vertices*2,N=raw.length/stride;
 const range=clipRange(meta,N);el("seek").max=range.end;
 if(N!==meta.order.length)throw Error("Pose count mismatch");
 const base=Float32Array.from(raw,n=>n/16),current=new Float32Array(stride);
 if(meta.bodyLock){
  for(let i=0;i<N;i++)restoreBody(base.subarray(i*stride,(i+1)*stride),parts,meta.bodyLock)
  for(const i of meta.bodyLock.armor)parts[i].mode='rigid'
 }
 const record=meta.record?await savedParts(meta):null,saved=record?.bones
 if(meta.bodyLock?.beats){
  el("loop").checked=false
  for(let i=0;i<N;i++)stageBody(base.subarray(i*stride,(i+1)*stride),parts,meta.bodyLock,i)
 }
 const load=async src=>{const im=new Image();im.src=src;await im.decode();return im}
 if(saved)el("stats").parentElement.querySelector("small").textContent="Motion fitted to the video with interpolated poses. The left panel shows the original footage. No numerical similarity score has been calculated."
 const reverse=saved&&meta.front?await load(path+'1.png'):null
 const images=await Promise.all(parts.map(async(p,i)=>{
   if(!saved)return load(path+i+'.png')
   if(i===saved.length)return load(path+'0.png')
   const im=await load(saved[i].img),[x,y,w,h]=p.crop,c=document.createElement('canvas')
   c.width=w;c.height=h;c.getContext('2d').drawImage(im,-x,-y)
   return load(c.toDataURL())
 }))
 const upgrade=meta.guard!==1;
 if(upgrade){
  el("state").textContent="Checking mesh integrity…";
  delete meta.scores;delete meta.smoothed;delete meta.protected;
  let first=0;
  for(const [i,p] of parts.entries()){
   await new Promise(resolve=>setTimeout(resolve,0));
   p.width=images[i].naturalWidth;p.height=images[i].naturalHeight;
   p.mode??=/blade|handle|hand|sword|shield/i.test(p.name)?"rigid":/cape/i.test(p.name)?"cloth":"flex";
   const unit=Math.min(p.width/(p.nx-1),p.height/(p.ny-1));
   p.floor=unit*.035;p.ceiling=unit*3.4;
   p.offset=first/2;
   for(let j=0;j<N;j++){
    const k=j*stride+first;
    constrainMesh(base.subarray(k,k+2*p.nx*p.ny),{...p,floor:p.floor+.18,ceiling:p.ceiling-.18});
   }
   first+=2*p.nx*p.ny;
  }
  for(let j=0;j<N;j++)bindAttachments(base,parts,meta.links,j*stride);
  meta.guard=1;
 }
 const guarded=meta.guard===1;
 const rigid=new Uint8Array(stride);
 let pos=0;
 for(const p of parts){
   const size=p.nx*p.ny*2;
   if(guarded){
    if(p.mode==="rigid")rigid.fill(1,pos,pos+size);
    for(let i=0;i<N;i++)if(inspectMesh(base,p,i*stride+pos).bad)
      throw Error("Unsafe mesh before smoothing · "+p.name+" · pose "+i);
   }
   pos+=size;
 }
 if(pos!==stride)throw Error("Mesh size mismatch");
 let poses=base,stage=0;
 function smooth(times){
  poses=base;
  for(let pass=0;pass<times;pass++){
   const copy=poses.slice();
   for(let i=1;i<N-1;i++){
    if(!saved&&i>=41&&i<=47)continue;
    if(meta.protected?.[pass]?.includes(i)){
     copy.set(base.subarray(i*stride,(i+1)*stride),i*stride);
     continue;
    }
    for(let k=i*stride;k<(i+1)*stride;k+=2){
     if(rigid[k-i*stride])continue;
     const dist=Math.hypot(poses[k+stride]-poses[k-stride],poses[k+1+stride]-poses[k+1-stride]);
     const w=.245/(1+dist*dist/900);
     for(let j=k;j<=k+1;j++)copy[j]+=w*(poses[j-stride]+poses[j+stride]-2*poses[j]);
     const dx=copy[k]-base[k],dy=copy[k+1]-base[k+1],den=Math.max(1,Math.hypot(dx,dy)/.7);
     copy[k]=base[k]+dx/den;copy[k+1]=base[k+1]+dy/den;
    }
   }
   if(guarded)for(let i=0;i<N;i++)for(const p of parts){
    const at=i*stride+2*p.offset;
    if(inspectMesh(copy,p,at).bad)copy.set(poses.subarray(at,at+2*p.nx*p.ny),at);
   }
   poses=copy;
  }
 }
 function buffer(target,values){
   const b=gl.createBuffer();gl.bindBuffer(target,b);gl.bufferData(target,values,gl.DYNAMIC_DRAW);return b;
 }
 const boxes=[];
 for(const [i,p] of parts.entries()){
  const {nx,ny}=p,off=coords.length/2;p.offset=off;p.center=off+Math.floor(ny/2)*nx+Math.floor(nx/2);
  p.start=indices.length;p.edge=edges.length;
  for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
   coords.push(x/(nx-1),y/(ny-1));
   const a=off+x+y*nx;
   if(x+1<nx&&y+1<ny)indices.push(a,a+1,a+nx,a+nx+1,a+nx,a+1);
   if(x+1<nx&&y%3===0)edges.push(a,a+1);
   if(y+1<ny&&x%3===0)edges.push(a,a+nx);
  }
  p.count=indices.length-p.start;p.lines=edges.length-p.edge;
  p.tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,p.tex);
  for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,images[i]);
  const row=document.createElement("div");row.className="part";
  const check=document.createElement("input");check.type="checkbox";check.checked=true;check.ariaLabel=p.name;
  const label=document.createElement("span");label.textContent=p.name;
  const solo=document.createElement("button");solo.textContent="Solo";solo.onclick=()=>visible([i]);
  row.append(check,images[i],label,solo);boxes.push(check);check.onchange=()=>paint();el("parts").append(row);
 }
 const triangles=buffer(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices)),grid=buffer(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(edges));
 const skeleton=buffer(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(parts.flatMap(p=>p.parent>=0?[parts[p.parent].center,p.center]:[])));
 buffer(gl.ARRAY_BUFFER,new Float32Array(coords));gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,2,gl.FLOAT,false,0,0);
 buffer(gl.ARRAY_BUFFER,current);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
 gl.clearColor(251/255,251/255,251/255,1);
 let frame=0,playing=false,raf=0,anchor=0,initial=0;
 function visible(list){boxes.forEach((b,i)=>b.checked=!list||list.includes(i));paint()}
 const studies=[];
 if(compare&&meta.methods){
  const panel=el("rig").closest("article"),pair=panel.parentElement;
  panel.hidden=true;pair.classList.add("studies");
  for(const name of ["raw","smooth","passes","export"])el(name).hidden=true;
  el("stats").parentElement.hidden=true;
  for(const key of meta.methods){
   if(!Object.hasOwn(options,key))throw Error("Unknown comparison");
   const dir=root+key+"/";
   const info=key===choice?meta:await (await fetch(dir+"rig.json")).json();
   const coords=key===choice?base:Float32Array.from(new Int16Array(await (await fetch(dir+"pose.bin")).arrayBuffer()),n=>n/16);
   if(coords.length!==base.length||info.parts.some((p,j)=>p.nx!==parts[j].nx||p.ny!==parts[j].ny))throw Error("Rig mismatch");
   for(let i=0;i<N;i++)for(const p of info.parts)if(inspectMesh(coords,p,i*stride+2*p.offset).bad)throw Error("Invalid pose in "+key);
   const tile=document.createElement("article");
   const head=document.createElement("div");head.className="head";
   const label=document.createElement("a");label.textContent=options[key];label.href="?method="+key+"#"+id;
   label.onclick=e=>{e.preventDefault();url.searchParams.set("method",key);url.searchParams.set("frame",frame);location.assign(url)};
   const score=document.createElement("small");
   score.textContent=info.scores?(info.scores.reduce((s,q)=>s+q[0],0)/N).toFixed(1)+"% silhouette":"";
   head.append(label,score);
   const canvas=document.createElement("canvas");canvas.width=canvas.height=640;
   tile.append(head,canvas);pair.append(tile);
   studies.push({info,coords,ctx:canvas.getContext("2d")});
  }
 }
 function paint(){
  if(!studies.length)return drawPose(meta);
  for(const item of studies){
   poses=item.coords;drawPose(item.info);
   item.ctx.drawImage(el("rig"),0,0);
  }
  poses=base;
  el("integrity").textContent="Five raw fits · Same source time and textures. Select a name for individual playback and smoothing.";
 }
 function drawPose(meta,sample=false){
  const t=Math.min(N-1,frame*meta.rate/60),a=Math.floor(t),b=Math.min(N-1,a+1),u=t-a;
  for(const p of parts){
   const i=a*stride+2*p.center,k=b*stride+2*p.center;
   const half=2*Math.floor((p.nx-1)/2);
   const angle=l=>Math.atan2(poses[l+half+1]-poses[l-half+1],poses[l+half]-poses[l-half]);
   const diff=angle(k)-angle(i),r=Math.atan2(Math.sin(diff),Math.cos(diff));
   const ca=Math.cos(u*r),sa=Math.sin(u*r),cb=Math.cos((u-1)*r),sb=Math.sin((u-1)*r);
   for(let j=2*p.offset;j<2*(p.offset+p.nx*p.ny);j+=2){
    const m=a*stride+j,n=b*stride+j;
    const x=poses[m]-poses[i],y=poses[m+1]-poses[i+1],X=poses[n]-poses[k],Y=poses[n+1]-poses[k+1];
    current[j]=(poses[i]+ca*x-sa*y)*(1-u)+(poses[k]+cb*X-sb*Y)*u;
    current[j+1]=(poses[i+1]+sa*x+ca*y)*(1-u)+(poses[k+1]+sb*X+cb*Y)*u;
   }
  }
  if(u)bindAttachments(current,parts,meta.links);
  if(meta.bodyLock?.grip)gripPose(current,parts,meta.bodyLock)
  const repaired=[];
  if(guarded)for(const p of parts){
   const start=p.offset*2;
   if(!inspectMesh(current,p,start).bad)continue;
   const piece=current.subarray(start,start+p.nx*p.ny*2);
   constrainMesh(piece,p);
   if(inspectMesh(piece,p).bad)throw Error("Unsafe interpolation · "+p.name);
   repaired.push(p.name);
  }
  if(sample)return current.slice()
  el("integrity").textContent=guarded?
    "Mesh integrity · "+parts.length+" parts checked · "+(repaired.length?"Adjusted "+repaired.join(", "):"No inverted or overstretched triangles"):
    "Mesh checks unavailable for this rig";
  gl.bufferSubData(gl.ARRAY_BUFFER,0,current);gl.clear(gl.COLOR_BUFFER_BIT);
  const order=meta.order[Math.round(t)];
  if(reverse){
    const p=parts.at(-1),front=meta.front[Math.round(t)]
    if(p.front!==front){gl.bindTexture(gl.TEXTURE_2D,p.tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,front?images.at(-1):reverse);p.front=front}
  }
  gl.uniform1i(line,0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,triangles);
  for(const i of order)if(boxes[i].checked){
   const p=parts[i];gl.bindTexture(gl.TEXTURE_2D,p.tex);gl.drawElements(gl.TRIANGLES,p.count,gl.UNSIGNED_SHORT,p.start*2);
  }
  if(el("wire").checked){
   gl.uniform1i(line,1);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,grid);
   for(const i of order)if(boxes[i].checked){
    const p=parts[i];gl.bindTexture(gl.TEXTURE_2D,p.tex);gl.drawElements(gl.LINES,p.lines,gl.UNSIGNED_SHORT,p.edge*2);
   }
  }
  if(el("bones").checked){
   gl.uniform1i(line,2);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,skeleton);
   gl.drawElements(gl.LINES,(parts.length-1)*2,gl.UNSIGNED_SHORT,0);
   for(const p of parts)gl.drawArrays(gl.POINTS,p.center,1);
  }
  el("seek").value=frame;
  el("time").textContent=(frame/60).toFixed(3)+" s";
  el("readout").textContent="Frame "+frame+" / "+range.end+" · "+(Number.isInteger(t)?"Source pose "+a:"Between poses "+a+" and "+b);
  const scores=stage?meta.smoothed?.[stage-1]:meta.scores;
  if(!scores){el("stats").textContent=saved?"Saved rig · "+saved.length+" parts"+(reverse?" + shield":"")+" · 24 fps source":"Measurements unavailable";el("fit").textContent="";return}
  const avg=j=>(scores.reduce((sum,row)=>sum+row[j],0)/N).toFixed(2);
  el("stats").textContent=(stage?"Smooth × "+stage:"Frame match")+" · "+avg(0)+"% silhouette · "+avg(1)+"% color";
  const score=scores[a];
  el("fit").textContent="Source pose "+a+" · "+score[0].toFixed(2)+"% silhouette · "+score[1].toFixed(2)+"% color";
 }
 function seek(n){
  frame=Math.max(0,Math.min(range.end,n));
  video.currentTime=range.start+frame/60+.0001;paint();
 }
 function stop(){
  playing=false;video.pause();cancelAnimationFrame(raf);el("play").textContent="▶ Play";
 }
 function tick(now){
  if(!playing)return;
  let f=video.ended?range.end+1:Math.max(0,Math.floor((video.currentTime-range.start)*60));
  if(f>range.end){
   if(!el("loop").checked){stop();seek(range.end);return}
   f=0;initial=0;anchor=now;video.currentTime=range.start;video.play();
  }
  if(f!==frame){frame=f;paint()}raf=requestAnimationFrame(tick);
 }
 async function play(){
  if(playing)return stop();
  if(frame>=range.end)seek(0);
  playing=true;el("play").textContent="Ⅱ Pause";video.playbackRate=+el("speed").value;
  try{await video.play();if(!playing)return;anchor=performance.now();initial=frame;raf=requestAnimationFrame(tick)}catch{stop()}
 }
 el("speed").onchange=()=>{initial=frame;anchor=performance.now();video.playbackRate=+el("speed").value};
 el("play").onclick=play;
 function step(n,pose=false){
  stop();const s=pose?2.5:1;
  seek((n>0?Math.floor(frame/s)+1:Math.ceil(frame/s)-1)*s);
 }
 el("prev").onclick=()=>step(-1);el("next").onclick=()=>step(1);
 el("prevKey").onclick=()=>step(-1,true);el("nextKey").onclick=()=>step(1,true);
 el("strike").onclick=()=>{stop();seek(range.strike)};
 el("seek").oninput=e=>{stop();seek(Math.round(+e.target.value))};
 el("all").onclick=()=>visible();el("cloth").onclick=()=>visible(saved?[3,4,9]:[6,8,13]);
 el("wire").onchange=el("bones").onchange=paint;
 el("wire").checked=url.searchParams.get("mesh")==="1";
 el("bones").checked=url.searchParams.get("bones")==="1";
 function setStage(n){
  stage=n;smooth(n);el("mode").textContent=n?"Smooth · "+n+"×":"Frame match";
  el("raw").ariaPressed=String(!n);el("smooth").ariaPressed=String(!!n);paint();
 }
 el("raw").onclick=()=>setStage(0);el("smooth").onclick=el("passes").onchange=()=>setStage(+el("passes").value);
 el("export").onclick=()=>{
  const a=document.createElement("a");a.download="attack-"+stage+"-passes.json";
  a.href=URL.createObjectURL(new Blob([JSON.stringify({passes:stage,sourceFPS:24,playbackFPS:60,parts,links:meta.links,guard:meta.guard,order:meta.order,positions:Array.from(poses)})],{type:"application/json"}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 };
 document.onkeydown=e=>{
  if(["INPUT","SELECT"].includes(e.target.tagName))return;
  if(e.key===" "||e.key.startsWith("Arrow"))e.preventDefault();
  if(e.key===" ")play();
  if(e.key==="ArrowRight"||e.key==="ArrowLeft")step(e.key==="ArrowRight"?1:-1,e.shiftKey);
 };
 if(saved&&meta.bodyLock?.beats){
  const save=document.createElement('button');save.textContent='Create editable attack'
  el('title').after(save)
  save.onclick=async()=>{
   stop();save.disabled=true
   const original=frame
   try{
    const samples=Array.from({length:range.end+1},(_,n)=>{frame=n;return drawPose(meta,true)})
    const bones=prepareBones(saved,meta.bodyLock),clip=keyClip(bones,meta,samples),src=record.source
    const copy={id:crypto.randomUUID(),version:1,stage:4,unlockedStage:4,name:meta.title,source:src.source,derivedFrom:src.id,kind:'custom',updated:Date.now(),ref:src.ref,artImported:true,bones,order:clip.orderFrames[0],current:0,clips:[clip],historyLog:['Created editable attack from timed rig poses']}
    await new Promise((resolve,reject)=>{
     const req=indexedDB.open('AnimatorLibrary:'+meta.store)
     req.onerror=()=>reject(req.error)
     req.onsuccess=()=>{const db=req.result,tx=db.transaction('characters','readwrite');tx.oncomplete=()=>{db.close();resolve()};tx.onabort=()=>reject(tx.error);tx.objectStore('characters').add(copy)}
    })
    location.assign('/#project/'+meta.project+'/animator/'+copy.id)
   }catch(e){el('state').textContent=e.message;save.disabled=false}
   finally{frame=original;paint()}
  }
 }
 el("state").textContent="";seek(Math.max(0,Math.min(range.end,Number(url.searchParams.get("frame"))||0)));
}
start().catch(e=>el("state").textContent=e.message);
}
