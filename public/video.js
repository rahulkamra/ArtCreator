function videoDraftPrompt(name,motion,notes=""){
  return ["Animate the supplied "+name+".",motion.trim(),notes.trim()?"Direction: "+notes.trim():"",
    "Preserve the original proportions, colors, outlines, costume, equipment and facing. Fixed camera, entire character visible with generous margins. Keep the same background. No cuts, trails, effects, text, added characters or redesign."].filter(Boolean).join("\n");
}
function prepareVideo(draft={}){
  const item=getParent();
  const state={motion:"",notes:"",...draft};
  modal("Video first · "+item.name,`
    <div class="row"><img width="112" src="${esc(item.image)}" alt="Starting frame">
    <div><b>Happy Wan · 480p · 4 seconds · Silent</b><p>Higgsfield via the Codex plugin · Only the starting frame and final prompt are used for generation.</p></div></div>
    <div class="row"><h3>Motion</h3><button id="pickVideoMotion" class="push">${state.clip?"Replace":"Pick"} motion</button></div>
    ${state.clip?`<details><summary>${esc(state.clip.name)} · ${esc(state.clip.clip)} · ${state.clip.duration.toFixed(2)}s · 16 poses</summary>
      <img style="width:100%" src="${state.clip.sheet}" alt="Motion study in time order"></details>
      <div class="row"><button id="describeVideo">Describe poses with AI</button><button id="removeClip">Remove clip</button></div>
      <small>Analysis sends the pose sheet to your configured reasoning provider. You can also describe it yourself.</small>`:""}
    <p role="status" id="videoStatus"></p>
    <label for="videoMotion">Describe the movement</label><textarea rows="4" id="videoMotion" placeholder="Example: Pause, take one quick step, then return to the starting pose."></textarea>
    <label for="videoNotes">Your changes (optional)</label><textarea rows="2" id="videoNotes" placeholder="Hold the last pose longer…"></textarea>
    <button id="composeVideo">Build prompt</button>
    <div id="videoReview" hidden><label for="videoBrief">Final editable prompt</label><textarea rows="7" id="videoBrief"></textarea>
    <p>Check the price in History before confirming one video. Saving a draft costs nothing.</p>
    <button type="button" class="primary" id="saveVideoDraft">Save and review price</button></div>`);
  const el=id=>dlg.querySelector("#"+id), motion=el("videoMotion"),notes=el("videoNotes"),status=el("videoStatus"),
    brief=el("videoBrief"),review=el("videoReview"),saveBtn=el("saveVideoDraft");
  motion.value=state.motion;notes.value=state.notes;
  if(state.final){brief.value=state.final;review.hidden=false}
  if(typeof routeDialog==="function")routeDialog("video");
  const snapshot=()=>({...state,motion:motion.value,notes:notes.value});
  const persist=()=>typeof rememberVideo==="function"&&rememberVideo({...snapshot(),final:review.hidden?"":brief.value});
  motion.oninput=notes.oninput=()=>{review.hidden=true;persist()};
  brief.oninput=persist;
  persist();
  el("pickVideoMotion").onclick=()=>{
    const prior={...snapshot(),final:review.hidden?"":brief.value};
    conceptMotion(null,clip=>{
      if(!clip)return prepareVideo(prior);
      prepareVideo({clip,notes:[prior.notes,prior.motion===prior.analysis?"":prior.motion].filter(Boolean).join("\n")});
    });
  };
  if(state.clip){
    el("removeClip").onclick=()=>prepareVideo({...snapshot(),clip:null,final:""});
    el("describeVideo").onclick=async e=>{
      const button=e.currentTarget;
      button.disabled=true;status.textContent="Reading 16 poses in time order…";
      const before=motion.value;
      try{
        const {description}=JSON.parse(await post("describe-motion",JSON.stringify(state.clip)));
        if(!status.isConnected)return;
        if(motion.value!==before||before&&before!==state.analysis){
          status.textContent=description;
          const use=document.createElement("button");use.textContent="Use description";
          use.onclick=()=>{motion.value=state.analysis=description;review.hidden=true;persist();status.textContent=""};
          status.append(use);
        }else{
          motion.value=state.analysis=description;review.hidden=true;persist();status.textContent="Check the description and add any changes below.";
        }
      }catch(err){status.textContent=err.message}
      finally{button.disabled=false}
    };
  }
  el("composeVideo").onclick=()=>{
    if(!motion.value.trim()){status.textContent="Describe the motion first or use AI to read a clip.";return}
    if(review.hidden)brief.value=videoDraftPrompt(item.name,motion.value,notes.value);
    review.hidden=false;persist();brief.focus();
  };
  saveBtn.onclick=async()=>{
    saveBtn.disabled=true;
    try{
      const {dir}=JSON.parse(await post("video-draft",JSON.stringify({id:item.id,prompt:brief.value,motion:motion.value,notes:notes.value,clip:state.clip})));
      if(saveBtn.isConnected&&dlg.open){dlg.close();openGenerations(dir)}
    }catch(e){saveBtn.disabled=false;status.textContent=e.message}
  };
}
function videoTimeline(events){
  const controls='<section id="videoActions"><b>Higgsfield · Happy Wan</b><p>Check the price before uploading or generating.</p><button class="primary" disabled>Check price</button></section>';
  if(!events.length)return controls;
  return (events.at(-1).status==="Running"?controls:"")+events.map(e=>'<section><small>'+esc(historyDate(e.time))+' · Attempt '+Number(e.attempt)+'</small><h3>'+
    esc(({request:"Request prepared",submitted:"Submitted to Higgsfield",complete:"Video received",failed:"Failed"})[e.action])+'</h3>'+
    (Number.isFinite(e.credits)?"<p>Confirmed · "+e.credits+" credits</p>":"")+(e.params?'<p style="white-space:pre-wrap">'+esc(e.params.prompt)+'</p>'+historyJSON(e.params,"Video parameters")+historyImages(e.images):"")+
    (e.job?'<p>Job '+esc(e.job)+'</p>':"")+(e.error?'<p>'+esc(e.error)+'</p>':"")+
    (e.video?'<video controls preload="metadata" style="width:100%" src="'+esc(e.video)+'"></video>':"")+'</section>').join("");
}


function videoActions(dir,prompt,events){
  const panel=$("#videoActions")
  if(!panel)return
  const button=panel.querySelector("button"),message=panel.querySelector("p")
  const request=async(action,data={})=>JSON.parse(await post("video-direct",JSON.stringify({dir,action,...data})))
  const active=()=>panel.isConnected&&generationSelected===dir
  function ready(label,fn){
    button.textContent=label
    button.disabled=false
    button.onclick=async event=>{
      if(!event.isTrusted||!active())return
      button.disabled=true
      try{await fn()}catch(e){
        message.textContent=e.message
        ready("Refresh status",()=>openGenerations(dir))
      }
    }
  }
  async function poll(){
    if(!active())return
    try{
      const r=await request("status")
      if(!active())return
      if(r.status!=="Running")return openGenerations(dir)
      message.textContent="Higgsfield is generating your video. You can leave and return here."
      setTimeout(poll,10000)
    }catch(e){message.textContent=e.message;ready("Check again",poll)}
  }
  if(events.length){
    if(events.at(-1).job)poll()
    else{message.textContent="Waiting for submission confirmation. Check Higgsfield before retrying.";ready("Refresh status",()=>openGenerations(dir))}
    return
  }
  async function quote(){
    message.textContent="Checking the price without uploading artwork…"
    const q=await request("quote")
    if(!active())return
    if(q.prompt!==prompt.params.prompt||q.image!==dir+"/"+prompt.references[0].file)throw Error("Draft changed. Refresh before continuing.")
    message.textContent="Happy Wan · 480p · 4 seconds · Silent · "+q.credits+" credits. Only the starting frame and prompt will be sent. Quote valid for five minutes."
    ready("Generate video · "+q.credits+" credits",async()=>{
      if(!window.confirm("Generate one "+prompt.subject+" video for "+q.credits+" credits?\nHappy Wan · 480p · 4 seconds · Silent\nUpload the displayed starting frame and use this prompt?\n\n"+q.prompt)){
        button.disabled=false
        return
      }
      message.textContent="Uploading the starting frame and checking the final price…"
      await request("submit",{token:q.token,confirmed:true})
      if(active())openGenerations(dir)
    })
  }
  ready("Check price",quote)
}
