'use strict'
function requestsBurst(text){return kind==='tomato'&&/\b(burst\w*|explod\w*|splatt?\w*|pop\w*)\b/i.test(text)}
function burstAt(c,t){return c.burst&&Math.floor(t*c.frames+1e-6)>=c.burst.frame}
function prepareBurst(c,frame){
 c.burst={frame:Math.max(Math.ceil(.2*c.frames),Math.min(Math.floor(.45*c.frames),Number.isInteger(frame)?frame:Math.round(c.frames*.32))),spread:1}
 c.once=true
}
function drawBurst(g,c,t){
 let start=c.burst.frame,at=Math.floor(t*c.frames+1e-6),u=Math.min(1,(at-start)/(c.frames-start))
 let m=pose(start/c.frames,c),center=transform(bones[2],m[2],319,280)
 let cx=Math.max(286,Math.min(409,center[0])),cy=Math.max(207,Math.min(325,center[1]))
 let seed=3721,rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 let ease=v=>1-(1-Math.min(1,v))**3,red='#ef3433',dark='#8f1216',light='#ff7860',floor=435
 function oval(x,y,w,h,col,rot=0){g.beginPath();g.ellipse(x,y,w,h,rot,0,tau);g.fillStyle=col;g.fill()}
 function radial(n,size,depth,color){
 g.beginPath();for(let i=0;i<2*n;i++){let a=i*pi/n,d=size*(i%2?depth:1)*(.83+.24*rnd());g.lineTo(Math.cos(a)*d,Math.sin(a)*d)}
 g.closePath();g.fillStyle=color;g.fill()
 }
 g.save()
 oval(cx,452,158+46*ease(u*2),24,'#19203939')
 let spread=ease(Math.max(0,(u-.1)*2.7))
 if(spread>0){
 g.save();g.translate(cx,443);g.scale(spread,spread)
 for(let i=0;i<19;i++){let x=rnd()*390-195,y=rnd()*54-27,s=6+rnd()*32;oval(x,y,s,s*.29,dark);oval(x,y-3,s*.91,s*.25,red)}
 oval(0,0,171,33,dark);oval(0,-6,166,29,red);oval(-49,-15,61,5,light,-.06);g.restore()
 }else for(let i=0;i<57;i++)rnd()
 g.save();g.translate(cx,cy)
 if(u<.28){
 let k=1-u/.28
 g.globalAlpha=Math.min(1,k*2)
 radial(16,160+100*(1-k),.48,'#ffb82e');radial(13,148+30*(1-k),.42,'#fff2a5')
 radial(14,139*k,.61,red)
 }else for(let i=0;i<86;i++)rnd()
 g.restore()
 // Each piece follows a stable ballistic arc, then flattens on landing.
 for(let j=0;j<57;j++){
 let a=tau*j/57,dx=Math.cos(a),dy=Math.sin(a),v=Math.min(1,u/(.46+rnd()*.43))
 let travel=(130+rnd()*122)*c.burst.spread
 let y0=cy+dy*83,target=floor+rnd()*70-34
 let x=cx+dx*(69+(travel-69)*(1-(1-v)**2))
 let y=y0+(target-y0)*v-4*v*(1-v)*(40+rnd()*100-43*dy)
 let spin=rnd()*7,r=rnd(),s=(j%5===0?27:5)+r*11
 let landed=v===1,seedPiece=j%4===2
 g.save();g.translate(x,y)
 if(landed)g.scale(1.22,.32)
 else g.rotate(a+spin*v)
 if(seedPiece){oval(0,0,9,5,'#ffce62');oval(1,-1,4,2,'#fffaab')}
 else if(j%5===0){
 g.beginPath();g.moveTo(-s,-s*.45);g.quadraticCurveTo(-s*.1,-s*1.4,s,-s*.25);g.lineTo(s*.52,s*.65);g.quadraticCurveTo(-s*.3,s*.38,-s,s*.7);g.closePath()
 g.fillStyle=red;g.fill();g.lineWidth=5;g.strokeStyle=dark;g.stroke()
 oval(0,-s*.25,s*.5,4,light,.1)
 }else{oval(0,0,s,s*.68,dark);oval(0,-1,s*.89,s*.54,red);oval(-.22*s,-.26*s,.36*s,.12*s,light)}
 g.restore()
 }
 for(let [i,X,Y,turn,lift,delay] of [[8,526,415,1.38,43,.59],[7,130,414,-.64,69,.54],[6,317,414,2.94,90,.78]]){
 let b=bones[i];if(!b?.visible)continue
 let p=m[i],v=Math.min(1,u/delay),r=ease(v)
 let x=p.x+(X-p.x)*r,y=p.y+(Y-p.y)*v-4*v*(1-v)*lift
 if(i===8){x=Math.min(x,463);y=Math.max(y,242)}
 y-=Math.max(0,Math.sin((u-delay)*pi/.15))*13*(u>=delay&&u<delay+.15)
 g.save();g.translate(x,y);g.rotate(p.a*(1-r)+turn*r);g.drawImage(b.img,-b.x,-b.y);g.restore()
 }
 g.restore()
}
function exportBurst(c,files,slots,attachments,animation,index){
 const slot='burst'+index
 let timelines=animation.slots??={}
 for(let s of slots)if(s.name.startsWith('part'))timelines[s.name]={attachment:[{time:c.duration*c.burst.frame/c.frames,name:null}]}
 slots.push({name:slot,bone:bones[0].name});attachments[slot]={}
 let keys=[];timelines[slot]={attachment:keys}
 let atlas='',sheet
 for(let k=c.burst.frame;k<=c.frames;k++){
 let j=k-c.burst.frame,page=slot+'p'+Math.floor(j/9),u=j%3*W,v=Math.floor(j%9/3)*H,id=slot+'f'+k
 if(j%9===0){sheet=surface(W*3,H*3);atlas+='\nimages/'+page+'.png\nsize: '+W*3+','+H*3+'\nfilter: Linear,Linear\n'}
 let g=sheet.getContext('2d');g.save();g.translate(u,v);g.beginPath();g.rect(0,0,W,H);g.clip();drawBurst(g,c,k/c.frames);g.restore()
 let p=pose(k/c.frames,c)[0],b=bones[0],angle=p.a+Math.atan2(b.Y-b.y,b.X-b.x),x=W/2-p.x,y=H/2-p.y
 attachments[slot][id]={x:x*Math.cos(angle)+y*Math.sin(angle),y:x*Math.sin(angle)-y*Math.cos(angle),rotation:angle/rad,width:W,height:H}
 keys.push({time:c.duration*k/c.frames,name:id});atlas+=id+'\nbounds: '+u+','+v+','+W+','+H+'\n'
 if(j%9===8||k===c.frames)files['images/'+page+'.png']=png(sheet)
 }
 return atlas
}
