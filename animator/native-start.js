const root = host.attachShadow({mode:'open'})
const body = globalThis.document.createElement('div')
root.append(body)
body.className='studioBody'
body.innerHTML=markup
const document={
  body,head:root,
  createElement:tag=>globalThis.document.createElement(tag),
  querySelector:s=>root.querySelector(s),
  querySelectorAll:s=>root.querySelectorAll(s),
  getElementById:id=>root.getElementById(id),
  addEventListener:(...args)=>root.addEventListener(...args),
  get activeElement(){return root.activeElement},
  get fullscreenElement(){return root.fullscreenElement},
  exitFullscreen:()=>globalThis.document.exitFullscreen()
}
const self={}, window={projectName:bridge.name,scrollTo:globalThis.scrollTo.bind(globalThis)}
const fetch=(url,options)=>globalThis.fetch(url.startsWith('api/')?'/animator/'+url:url,options)
let currentId=bridge.id, active=true, animationFrame
function requestAnimationFrame(callback){
  if(active)animationFrame=globalThis.requestAnimationFrame(callback)
}
function enter(){ui()}
async function persist(){
  try{
    await bridge.save({version:1,motionGuide:bridge.motionGuide,derivedFrom:bridge.derivedFrom,id:currentId,name:bridge.name,source:bridge.source,
      updated:Date.now(),stage:step,unlockedStage,kind,order:[...order],ref:ref.toDataURL(),
      [artworkOnly()?'layers':'bones']:bones.map(b=>({...b,img:b.img.toDataURL(),original:b.original?.toDataURL()})),
      clips:structuredClone(clips),current:clips.indexOf(clip),historyLog:[...historyLog],artImported})
    return true
  }catch(error){bridge.error(error);return false}
}
