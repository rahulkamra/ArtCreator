'use strict'
const geometryCache=new WeakMap()
const modeOf=b=>b.mode||'contour'
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
function hull(points){
 const sorted=points.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1])
 function half(seq){let out=[];for(let p of seq){while(out.length>1&&cross(out.at(-2),out.at(-1),p)<=0)out.pop();out.push(p)}out.pop();return out}
 return half(sorted).concat(half(sorted.reverse()))
}
function contains(r,x,y){
 let inside=false
 for(let i=0,j=r.length-1;i<r.length;j=i++){
 let [a,b]=r[i],[c,d]=r[j]
 if((b>y)!=(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside
 }
 return inside
}
function coverage(r,alpha,w,h){
 // Collect scan-line spans and check every non-transparent texel center.
 for(let y=0;y<h;y++){
 let xs=[],v=y+.5
 for(let i=0;i<r.length;i++){
 let [a,b]=r[i],[c,d]=r[(i+1)%r.length]
 if((b>v)!=(d>v))xs.push(a+(v-b)*(c-a)/(d-b))
 }
 xs.sort((a,b)=>a-b)
 let j=0
 for(let x=0;x<w;x++)if(alpha[(y*w+x)*4+3]){
 while(j<xs.length&&xs[j]<x+.5)j++
 if(j%2===0)return false
 }
 }
 return true
}
function triangulate(V,n){
 let edges=Array.from({length:n},(_,i)=>[i,(i+1)%n])
 let T=geometry.triangulate(V.map(p=>p.slice(0,2)),edges,{exterior:false})
 return T.map(([i,j,k])=>cross(V[i],V[j],V[k])<0?[i,k,j]:[i,j,k])
}
function contour(b,pad,spacing){
 let {x,y,w,h}=b.box
 x-=pad;y-=pad;w+=2*pad;h+=2*pad
 let data=b.img.getContext('2d').getImageData(x,y,w,h).data
 let mask=new Uint8Array(w*h),s=w+1,integral=new Int32Array(s*(h+1))
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
 let k=j*s+i
 integral[k+s+1]=(data[(j*w+i)*4+3]?1:0)+integral[k+s]+integral[k+1]-integral[k]
 }
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
 let l=Math.max(i-pad,0),r=Math.min(i+pad+1,w),u=Math.max(j-pad,0)*s,d=Math.min(j+pad+1,h)*s
 mask[j*w+i]=+(integral[d+r]-integral[u+r]-integral[d+l]+integral[u+l]>0)
 }
 let rings=geometry.contours().size([w,h]).contour(mask,.5).coordinates.map(p=>p[0])
 let multi=rings.length!==1,raw=multi?hull(rings.flat()):rings[0].slice(0,-1)
 let pts=raw.concat([raw[0]]).map(([x,y])=>({x,y}))
 let r=geometry.simplify(pts,Math.min(pad*.8+.25,spacing/13),true).slice(0,-1).map(p=>[p.x,p.y])
 if(r.length<3||!coverage(r,data,w,h))r=raw
 if(r.length>850||!coverage(r,data,w,h)){r=hull(raw);multi=true}
 if(r.reduce((sum,p,i)=>sum+cross([0,0],p,r[(i+1)%r.length]),0)<0)r.reverse()
 let V=[]
 r.forEach((a,i)=>{
 let q=r[(i+1)%r.length],n=Math.ceil(distance(a,q)/spacing)
 for(let j=0;j<n;j++)V.push([x+a[0]+(q[0]-a[0])*j/n,y+a[1]+(q[1]-a[1])*j/n])
 })
 let n=V.length
 function seed(X,Y,gap){
 if(!contains(r,X-x,Y-y)||V.some(p=>distance(p,[X,Y])<gap))return
 V.push([X,Y])
 }
 let gap=spacing*.45
 for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++)seed(b.x+i*gap,b.y+j*gap,gap*.84)
 for(let j=0;j<h/spacing/.866;j++)for(let i=0;i<w/spacing;i++)seed(x+(i+.5*(j%2)+.25)*spacing,y+(j+.5)*spacing*.866,spacing*.62)
 let T=triangulate(V,n)
 if(!T.length||T.length!==2*V.length-n-2||T.some(([a,b,c])=>cross(V[a],V[b],V[c])<1e-6)){
 V=hull(V);n=V.length;T=triangulate(V,n);multi=true
 }
 return {V,T,n,box:{x,y,w,h},multi}
}
function topology(b){
 let key=[modeOf(b),b.pad??3,b.density||'Medium',b.x,b.y].join('/')
 let cache=geometryCache.get(b.img)
 if(!cache||cache.key!==key){
 let model
 if(modeOf(b)==='grid'){
 let {V,T}=grid(b),ids=[0,1,2,3,4,5,6,13,20,27,34,41,48,47,46,45,44,43,42,35,28,21,14,7]
 V.forEach((_,k)=>{if(!ids.includes(k))ids.push(k)})
 model={V:ids.map(i=>V[i].slice(0,2)),T:T.map(t=>t.map(k=>ids.indexOf(k))),n:24,box:b.box}
 }else model=contour(b,b.pad??3,({Low:55,Medium:32,High:18})[b.density]||32)
 cache={key,model};geometryCache.set(b.img,cache)
 }
 let m=b.manual||cache.model
 return {...m,V:m.V.map(([x,y],i)=>[x,y,b.parent<0?0:b.weights?.[i]??(b.soft*.5*Math.max(0,1-Math.hypot(x-b.x,y-b.y)/55))])}
}
function resetTopology(b){delete b.manual;delete b.weights;geometryCache.delete(b.img)}
function deformed(i,m,V){
 let b=bones[i]
 return V.map(([x,y,w])=>{let q=transform(b,m[i],x,y)
 if(!w)return q
 let r=transform(bones[b.parent],m[b.parent],x,y)
 return q.map((z,k)=>z*(1-w)+w*r[k])})
}
function animationScale(i){
 const track=step===4&&clip?.partScales?.[i]
 if(!track)return 1
 const frame=t*clip.frames,k=Math.floor(frame),scale=track[k]+((track[k+1]??track[k])-track[k])*(frame-k)
 return Number.isFinite(scale)?scale:1
}
function boneTip(b,p,i){
 const s=animationScale(i)
 return transform(b,p,b.x+(b.X-b.x)*s,b.y+(b.Y-b.y)*s)
}
function renderPart(i,m,show,color){
 let b=bones[i],p=m[i],g=ctx
 if(!b.box)return
 let image=b.img
 if(color){let t=surface(),h=t.getContext('2d');h.drawImage(image,0,0);h.globalCompositeOperation='source-in';h.fillStyle='hsl('+i*137+' 62% 59%)';h.fillRect(0,0,W,H);image=t}
 let weighted=modeOf(b)!=='rigid'&&b.parent>=0&&(b.soft||b.weights)&&Math.abs(p.a-m[b.parent].a)>1e-7
 let factor=1
 if(!weighted){
 g.save();g.translate(p.x,p.y);g.rotate(p.a)
 factor=animationScale(i);g.scale(factor,factor)
 g.drawImage(image,-b.x,-b.y);g.restore()
 if(!show||modeOf(b)==='rigid')return
 }
 let {V,T,n,box}=topology(b),v=deformed(i,m,V)
 if(factor!==1)for(const q of v){q[0]=p.x+(q[0]-p.x)*factor;q[1]=p.y+(q[1]-p.y)*factor}
 if(weighted)warp(image,box,V,T,v)
 if(!show)return
 let flips=0
 g.save()
 for(let [a,c,d] of T){
 let bad=cross(v[a],v[c],v[d])<=0
 g.beginPath();g.moveTo(...v[a]);g.lineTo(...v[c]);g.lineTo(...v[d]);g.closePath()
 if(bad){flips++;g.fillStyle='#ff305488';g.fill()}
 g.strokeStyle=bad?'#ff4368':i===sel?'#84ffeabd':'#89cbd75c';g.lineWidth=i===sel?1:.65;g.stroke()
 }
 if(i===sel){
 g.beginPath();for(let j=0;j<n;j++)g.lineTo(...v[j]);g.closePath();g.strokeStyle='#ffdd86';g.lineWidth=1.6;g.stroke()
 v.forEach(([x,y],j)=>{g.beginPath();g.arc(x,y,editMode?4:2,0,tau)
 g.fillStyle=editMode==='Paint weights'?'hsl('+(185+145*V[j][2])+' 90% 62%)':j<n?'#ffdc82':'#7bffed';g.fill();g.strokeStyle='#152333';g.lineWidth=.8;g.stroke()})
 let label=$('meshStats');if(label)label.textContent=V.length+' vertices · '+T.length+' triangles · '+flips+' flipped'
 }
 g.restore()
}
// Inverse barycentric mapping samples each destination pixel once, avoiding triangle seams.
const warpCanvas=surface(),warpCtx=warpCanvas.getContext('2d')
function warp(image,box,V,T,v){
 let {x,y,w,h}=box,cache=geometryCache.get(image)
 let src=cache.src??=image.getContext('2d').getImageData(x,y,w,h).data
 let l=Math.floor(Math.min(...v.map(p=>p[0]))),u=Math.floor(Math.min(...v.map(p=>p[1])))
 let width=Math.ceil(Math.max(...v.map(p=>p[0])))-l,height=Math.ceil(Math.max(...v.map(p=>p[1])))-u
 if(!width||!height||width>W||height>H){l=0;u=0;width=W;height=H}
 let out=warpCtx.createImageData(width,height),dst=out.data
 for(let [a,b,c] of T){
 let A=v[a],B=v[b],C=v[c],det=cross(A,B,C)
 if(Math.abs(det)<1e-8)continue
 let right=Math.min(l+width,Math.ceil(Math.max(A[0],B[0],C[0]))),bottom=Math.min(u+height,Math.ceil(Math.max(A[1],B[1],C[1])))
 let start=Math.max(l,Math.floor(Math.min(A[0],B[0],C[0])))
 for(let j=Math.max(u,Math.floor(Math.min(A[1],B[1],C[1])));j<bottom;j++)for(let i=start;i<right;i++){
 let dx=i+.5-A[0],dy=j+.5-A[1],q=(dx*(C[1]-A[1])-dy*(C[0]-A[0]))/det,r=((B[0]-A[0])*dy-(B[1]-A[1])*dx)/det,s=1-q-r
 if(Math.min(s,q,r)<-1e-7)continue
 let X=s*V[a][0]+q*V[b][0]+r*V[c][0]-x-.5,Y=s*V[a][1]+q*V[b][1]+r*V[c][1]-y-.5
 let k=4*((j-u)*width+i-l),R=0,G=0,D=0,alpha=0
 for(let yy=Math.floor(Y);yy<=Math.floor(Y)+1;yy++)for(let xx=Math.floor(X);xx<=Math.floor(X)+1;xx++){
 if(xx<0||yy<0||xx>=w||yy>=h)continue
 let z=4*(yy*w+xx),f=(1-Math.abs(X-xx))*(1-Math.abs(Y-yy))*src[z+3]
 alpha+=f;R+=src[z]*f;G+=src[z+1]*f;D+=src[z+2]*f
 }
 if(alpha){dst[k]=R/alpha;dst[k+1]=G/alpha;dst[k+2]=D/alpha;dst[k+3]=alpha}
 }
 }
 warpCtx.putImageData(out,0,0);ctx.drawImage(warpCanvas,0,0,width,height,l,u,width,height)
}
let editMode='',paintWeight=.5,weightRadius=24
function meshPanel(b,add,range,action){
 if(!b.box){add('p','Assign pixels in Split to generate a mesh.');return}
 function menu(label,values,value,change){
 let l=add('label',label),s=document.createElement('select');l.append(s);s.setAttribute('aria-label',label)
 for(let [k,v] of Object.entries(values))s.add(new Option(v,k))
 s.value=value;s.onchange=()=>change(s.value)
 }
 function rebuild(key,value){
 if((b.manual||b.weights)&&!confirm('Rebuild this mesh and reset its manual edits? You can undo this.'))return ui()
 snapshot();b[key]=value;resetTopology(b);mesh=true;editMode='';ui()
 }
 menu('Geometry',{contour:'Adaptive contour',grid:'Square grid',rigid:'Rigid attachment'},modeOf(b),v=>rebuild('mode',v))
 if(modeOf(b)==='rigid')return
 if(b.parent>=0)range('Joint softness',b.soft,0,1,.05,v=>{b.soft=v;mesh=true;dirty=true})
 if(!mesh){action('Inspect mesh',()=>{mesh=true;ui()});return}
 if(modeOf(b)==='contour'){
 menu('Density',{Low:'Low',Medium:'Medium',High:'High'},b.density||'Medium',v=>rebuild('density',v))
 menu('Edge padding',Object.fromEntries([0,1,2,3,4,6,8].map(i=>[i,i+' px'])),b.pad??3,v=>rebuild('pad',+v))
 }
 let M=topology(b)
 add('div','Show the layer to inspect it.','card').id='meshStats'
 if(M.multi)add('p','One outer hull spans separated or complex contours. Split disconnected pieces for independent motion.','notice')
 let modes=['Inspect','Add vertex','Remove vertex','Flip diagonal']
 if(b.parent>=0)modes.push('Paint weights')
 menu('Mesh tool',Object.fromEntries(modes.map(v=>[v,v])),editMode||'Inspect',v=>{editMode=v==='Inspect'?'':v;showBones=!editMode;ui()})
 if(editMode==='Paint weights'){
 range('Parent influence',paintWeight,0,1,.05,v=>paintWeight=v)
 range('Paint radius',weightRadius,5,70,1,v=>weightRadius=v)
 add('p','Cyan follows this part. Violet follows its parent. Brush vertices to set their influence.')
 }else add('p',editMode?'Click inside the mesh to edit. Boundary vertices stay locked.':'Gold marks the contour. Pink triangles have flipped. Rotate a weighted part to test it.')
 action('Auto mesh · reset edits',()=>rebuild('mode',modeOf(b)))
}
function meshClick(x,y){
 let b=bones[sel]
 if(!b.box||!b.visible||modeOf(b)==='rigid')return
 if(bones.some(a=>a.angle))return tell('Reset rotations to edit the rest mesh.')
 let m=topology(b),{n,box,multi}=m,V=m.V.map(p=>p.slice(0,2)),T=m.T.map(t=>t.slice()),p=[x,y]
 let nearest=V.map((v,k)=>[distance(v,p),k]).sort((a,b)=>a[0]-b[0])
 let weights={...b.weights}
 if(editMode==='Paint weights'){
 snapshot();b.manual={V,T,n,box,multi};drag={painting:true};paintMesh(x,y);return
 }
 if(editMode==='Add vertex'){
 if(nearest[0][0]<3||!contains(V.slice(0,n),x,y))return tell('Choose a point inside the contour away from existing vertices.')
 V.push(p);T=triangulate(V,n)
 }else if(editMode==='Remove vertex'){
 let [d,k]=nearest[0]
 if(d>13||k<n)return tell('Select an interior vertex.')
 V.splice(k,1);T=triangulate(V,n)
 weights={};for(let [i,r] of Object.entries(b.weights||{}))if(+i!==k)weights[i>k?i-1:i]=r
 }else if(editMode==='Flip diagonal'){
 let edges=[]
 T.forEach((t,j)=>t.forEach((a,k)=>{
 let c=t[(k+1)%3],A=V[a],B=V[c],d=distance(A,B),u=((x-A[0])*(B[0]-A[0])+(y-A[1])*(B[1]-A[1]))/(d*d)
 if(u>=0&&u<=1)edges.push([Math.abs(cross(A,B,p))/d,j,a,c,t[(k+2)%3]])
 }))
 let [d,j,a,c,f]=edges.sort((a,b)=>a[0]-b[0])[0]||[]
 let k=T.findIndex((tri,i)=>i!==j&&tri.includes(a)&&tri.includes(c))
 if(k<0||d>10)return tell('Choose a shared interior edge.')
 let h=T[k].find(i=>i!==a&&i!==c)
 if(cross(V[f],V[h],V[a])*cross(V[f],V[h],V[c])>=0)return tell('That diagonal would fold the surface.')
 T[j]=[f,h,c];T[k]=[h,f,a]
 T=T.map(([i,j,k])=>cross(V[i],V[j],V[k])<0?[i,k,j]:[i,j,k])
 }else return
 if(T.length!==2*V.length-n-2||T.some(([a,c,d])=>cross(V[a],V[c],V[d])<1e-5))return tell('That edit would collapse a triangle.')
 snapshot();b.manual={V,T,n,box,multi};b.weights=weights;ui()
}
function paintMesh(x,y){
 let b=bones[sel],m=topology(b),weights={...b.weights}
 m.V.forEach((v,i)=>{if(distance([x,y],v)<weightRadius)weights[i]=paintWeight})
 b.weights=weights;dirty=true
}
