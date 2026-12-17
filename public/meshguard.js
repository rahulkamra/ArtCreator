"use strict";
// Both triangles of each regular UV cell. Coordinates are in output pixels.
function inspectMesh(x,p,start=0) {
 const row=2*p.nx;
 let bad=0,min=Infinity,max=0;
 function tri(i,j,k){
  const a=x[j]-x[i],b=x[j+1]-x[i+1],c=x[k]-x[i],d=x[k+1]-x[i+1];
  const area=a*d-b*c;
  const hi=(Math.hypot(a+d,b-c)+Math.hypot(a-d,b+c))*.5;
  const lo=area/(hi||1);
  if(!(lo>=p.floor&&hi<=p.ceiling))bad++;
  min=Math.min(min,lo);max=Math.max(max,hi);
 }
 for(let y=0;y<p.ny-1;y++)for(let i=start+y*row;i<start+(y+1)*row-2;i+=2){
  tri(i,i+2,i+row);tri(i+row+2,i+row,i+2);
 }
 return {bad,min,max};
}
function constrainMesh(x,p) {
 const {nx,ny}=p, n=nx*ny, dx=p.width/(nx-1),dy=p.height/(ny-1);
 const clip=(v,l,h)=>Math.max(l,Math.min(h,v));
 const mat=new Float64Array(6);
 // Iteratively downweight source vertices dragged onto another object.
 for(let pass=0;pass<4;pass++){
  let w=0,u=0,v=0,a=0,b=0,uu=0,vv=0,uv=0,au=0,av=0,bu=0,bv=0;
  for(let i=0;i<n;i++){
   const h=(i%nx-(nx-1)/2)*dx,k=(Math.floor(i/nx)-(ny-1)/2)*dy;
   const r=x[i*2],s=x[i*2+1];
   const g=pass?1/(1+((r-mat[0]-mat[2]*h-mat[4]*k)**2+(s-mat[1]-mat[3]*h-mat[5]*k)**2)/144):1;
   w+=g;u+=g*h;v+=g*k;a+=g*r;b+=g*s;uu+=g*h*h;uv+=g*h*k;vv+=g*k*k;
   au+=g*r*h;av+=g*r*k;bu+=g*s*h;bv+=g*s*k;
  }
  uu-=u*u/w;uv-=u*v/w;vv-=v*v/w;au-=a*u/w;av-=a*v/w;bu-=b*u/w;bv-=b*v/w;
  const det=uu*vv-uv*uv;
  mat[2]=(au*vv-av*uv)/det;mat[3]=(bu*vv-bv*uv)/det;
  mat[4]=(av*uu-au*uv)/det;mat[5]=(bv*uu-bu*uv)/det;
  mat[0]=(a-u*mat[2]-v*mat[4])/w;mat[1]=(b-u*mat[3]-v*mat[5])/w;
 }
 const angle=Math.atan2(mat[3]-mat[4],mat[2]+mat[5]),co=Math.cos(angle),si=Math.sin(angle);
 const sx=clip(mat[2]*co+mat[3]*si,.48,1.55),sy=clip(mat[5]*co-mat[4]*si,.38,1.55);
 const ref=new Float32Array(n*2);
 for(let i=0;i<n;i++){
  const h=(i%nx-(nx-1)/2)*dx*sx,k=(Math.floor(i/nx)-(ny-1)/2)*dy*sy;
  ref[i*2]=mat[0]+co*h-si*k;ref[i*2+1]=mat[1]+si*h+co*k;
 }
 if(p.mode==="rigid"){x.set(ref);return}
 if(!inspectMesh(x,p).bad)return;
 if(p.mode==="cloth"){
  // Resample the two fabric contours as continuous rails with positive separation.
  const rail=y=>Array.from({length:nx},(_,i)=>{
   let a=0,b=0,w=0;
   for(let z=-6;z<=6;z++){
    const u=clip(i+z,0,nx-1),g=Math.exp(-z*z/10);
    const k=2*(y*nx+u);
    a+=x[k]*g;b+=x[k+1]*g;w+=g;
   }
   return [a/w,b/w];
  });
  const top=rail(2),bottom=rail(ny-3);
  const trail=/trailing/i.test(p.name);
  const start=trail?top[2][0]:(top[2][0]+bottom[2][0])/2,end=trail?top[nx-3][0]:(top[nx-3][0]+bottom[nx-3][0])/2;
  if(end-start>nx){
   const sample=(r,u)=>{
    let i=1;
    while(i<nx-1&&r[i][0]<u)i++;
    return r[i-1][1]+(r[i][1]-r[i-1][1])*clip((u-r[i-1][0])/Math.max(.1,r[i][0]-r[i-1][0]),0,1);
   };
   const step=(end-start)/(nx-5);
   let lastA,lastB;
   for(let i=0;i<nx;i++){
    const u=start+(i-2)*step;
    let a=sample(top,u),b=sample(bottom,u);
    if(trail&&top[2][1]>380)b=sample(bottom,bottom[2][0]+(u-start)*(bottom[nx-3][0]-bottom[2][0])/(end-start));
    if(i){a=clip(a,lastA-1.65*step,lastA+1.65*step);b=clip(b,lastB-1.65*step,lastB+1.65*step)}
    const mid=(a+b)/2,h=Math.max(b-a,32);
    lastA=mid-h/2;lastB=mid+h/2;
    for(let y=0;y<ny;y++){
     const j=2*(y*nx+i);
     x[j]=u;x[j+1]=mid+h*((y-2)/(ny-5)-.5);
    }
   }
  }
 }
 if(!inspectMesh(x,p).bad)return;
 // Project both triangle gradients into bounded singular values. Hold compliant vertices fixed.
 function project(i,j,k){
  const a=x[j]-x[i],b=x[j+1]-x[i+1],c=x[k]-x[i],d=x[k+1]-x[i+1];
  const l=Math.hypot(a+d,b-c),r=Math.hypot(a-d,b+c);
  if(l-r>2*p.floor+.45&&l+r<2*p.ceiling-.45)return;
  const hi=clip((l+r)/2,p.floor+.5,p.ceiling-.4),lo=clip((l-r)/2,p.floor+.4,hi);
  const f=(hi+lo)/(l||1),g=(hi-lo)/(r||1);
  const da=((a+d)*f+(a-d)*g)/2-a,db=((b-c)*f+(b+c)*g)/2-b;
  const dc=((b+c)*g-(b-c)*f)/2-c,dd=((a+d)*f-(a-d)*g)/2-d;
  const mx=(da+dc)/3,my=(db+dd)/3;
  x[i]-=mx;x[i+1]-=my;x[j]+=da-mx;x[j+1]+=db-my;x[k]+=dc-mx;x[k+1]+=dd-my;
 }
 for(let pass=0;pass<80;pass++){
  for(let y=0;y<ny-1;y++)for(let z=0;z<nx-1;z++){
   const i=2*(y*nx+z),row=2*nx;
   project(i,i+2,i+row);project(i+row+2,i+row,i+2);
  }
  if(pass%5===4&&!inspectMesh(x,p).bad)return;
 }
 for(let t=0;t<24&&inspectMesh(x,p).bad;t++)
  for(let i=0;i<x.length;i++)x[i]+=.1*(ref[i]-x[i]);
 if(inspectMesh(x,p).bad)x.set(ref);
}

function bindAttachments(x,parts,links,at=0){
 for(const {parent,child,along,ratio=0,rotate} of links||[]){
  const p=parts[parent],q=parts[child],s=at+2*p.offset,k=at+2*q.offset;
  const m=s+2*(p.ny-1)*p.nx;
  const ax=x[m]-x[s],ay=x[m+1]-x[s+1],len=Math.hypot(ax,ay);
  const u=ax/len,v=ay/len;
  const cx=(x[s]+x[m+2*p.nx-2])/2+(along+ratio*len)*u;
  const cy=(x[s+1]+x[m+2*p.nx-1])/2+(along+ratio*len)*v;
  const end=k+2*q.nx*q.ny;
  const ox=(x[k]+x[end-2])/2,oy=(x[k+1]+x[end-1])/2;
  const h=k+2*(q.ny-1)*q.nx;
  const a=rotate?Math.atan2(ay,ax)-Math.atan2(x[h+1]-x[k+1],x[h]-x[k]):0;
  const c=Math.cos(a),d=Math.sin(a);
  for(let i=k;i<end;i+=2){
   const dx=x[i]-ox,dy=x[i+1]-oy;
   x[i]=cx+c*dx-d*dy;x[i+1]=cy+d*dx+c*dy;
  }
 }
}
if(typeof module!=="undefined")module.exports={bindAttachments,inspectMesh,constrainMesh};
