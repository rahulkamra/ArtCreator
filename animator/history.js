// The timeline holds immutable texture references. Only painted layers need new canvases.

function record(){
 return {test:structuredClone(testPose),time:t,stage:step,bones:bones.map(b=>({...b,original:b.original})),order:order.slice(),sel,clips:structuredClone(clips),current:clips.indexOf(clip)}
}
function snapshot(ids=[]){
 undo.push(record());redo=[]
 if(undo.length>16)undo.shift()
 for(let i of ids){
 let b=bones[i],a=surface()
 a.getContext('2d').drawImage(b.img,0,0)
 if(!b.original)b.original=b.img
 resetTopology(b);b.img=a
 }
}
function travelHistory(forward=false){
 if(drag)return;stopTest();editMode=""
 let from=forward?redo:undo,to=forward?undo:redo
 if(!from.length)return tell(forward?'Nothing to redo':'Nothing to undo')
 to.push(record())
 let s=from.pop()
 playing=false;testPose=s.stage===step?s.test:{};if(step===s.stage)t=s.time;bones=s.bones;order=s.order;sel=s.sel;clips=s.clips;clip=clips[s.current]
 ui();tell(forward?'Redone':'Undone')
}
function animatorHistoryKey(e){
 if(e.defaultPrevented||typeof artProgress!=='undefined'&&artProgress)return
 if(!(e.ctrlKey||e.metaKey)||e.altKey||document.querySelector('dialog[open]')||document.querySelector('canvas').closest('main').hidden)return
 const target=e.composedPath()[0];if(target.isContentEditable||target.matches?.('textarea,select,input:not([type=range])'))return
 let k=e.key.toLowerCase()
 if(k!=='z'&&k!=='y')return
 e.preventDefault()
 travelHistory(k==='y'||e.shiftKey)
}
if(typeof host==='undefined')document.addEventListener('keydown',animatorHistoryKey)
$('play').before(btn('↶ Undo',()=>travelHistory()),btn('↷ Redo',()=>travelHistory(true)))




