let connectorSeq=0;
async function connectorPanel(reasoning){
 const seq=++connectorSeq;
 if(!dlg.open)modal("Settings · Connectors",'<p>Checking connections…</p>');
 try{
 const s=JSON.parse(await post("connectors",JSON.stringify({reasoning})));
 if(!dlg.open||seq!==connectorSeq)return;
 const row=(name,value)=>'<div class="connection"><b>'+name+'</b><span>'+esc(value)+'</span></div>';
 const provider=(id,name,detail)=>'<div class="connection"><div><b>'+name+'</b><p>'+detail+'</p></div>'+
  (s[id]?'<strong class="online">Connected</strong>':'<button type="button" data-provider="'+id+'">Connect</button>')+'</div>';
 const atlas=s.endpoint.startsWith("http");
 const info=()=>{const missing=db.profiles.filter(g=>g.designReady===false).map(g=>g.title);
 return db.profiles.length+" games loaded"+(missing.length?" · Missing Design DNA for "+missing.join(", "):"")};
 modal("Settings · Connectors",'<section class="connections"><h3>Atlas</h3>'+
 (atlas?'<label for="atlasUrl">Endpoint URL</label><input id="atlasUrl" type="url" spellcheck="false" autocomplete="off" value="'+esc(s.endpoint)+'"><div class="chips"><button id="atlasTest">Test connection</button><button class="primary" id="atlasSave">Save endpoint</button></div><p id="atlasResult" role="status"></p>':row("SQLite database",s.endpoint))+
 '<p id="atlasCurrent">'+esc(s.service)+'</p><p id="atlasGames">'+esc(info())+'</p>'+
 '<h3>AI providers</h3>'+
 provider("codex","OpenAI · ChatGPT","One login for Codex reasoning and ChatGPT Images.")+
 provider("claude","Claude Code",s.claudeInstalled?"Claude subscription · reasoning and reviews":"Claude Code installation required")+
 '<p role="status" id="loginStatus"></p>'+
 row("Higgsfield",s.higgsfield?"Desktop plugin verified "+new Date(s.higgsfield).toLocaleString():"No desktop check recorded")+
 '<label for="reasoner">Reasoning and reviews</label><select id="reasoner">'+
 ["codex","claude"].map(k=>'<option value="'+k+'" '+(s.reasoning===k?"selected ":"")+(s[k]?"":"disabled")+'>'+(k==="codex"?"Codex":"Claude Code")+'</option>').join("")+
 '</select><p>New reasoning requests and their attached images go to your selected provider. Image generation stays with ChatGPT.</p><div class=chips>'+
 btn("Refresh status","connectorPanel()","refresh-cw")+
 btn("Save provider","connectorPanel(document.getElementById('reasoner').value)","check","primary")+'</div></section>');
 if(reasoning)toast("Reasoning provider saved");
 if(atlas){
  const field=$("#atlasUrl"),out=$("#atlasResult"),buttons=[$("#atlasTest"),$("#atlasSave")];
  field.oninput=()=>out.textContent=field.value===s.endpoint?"":"Unsaved address. Test it before switching.";
  buttons.forEach((button,i)=>button.onclick=async()=>{
   const save=i===1;
   field.disabled=true;buttons.forEach(x=>x.disabled=true);
   out.textContent="Checking Atlas and the live game catalog…";
   try{
    const v=JSON.parse(await post("atlas-settings",JSON.stringify({url:field.value,save})));
    if(save){
     db.profiles=v.profiles;
     s.endpoint=field.value=v.url;
     if(seq===connectorSeq){
       $("#atlasCurrent").textContent="Connected · API v1 · DNA v1";
       $("#atlasGames").textContent=info();
     }
    }
    out.textContent=(save?"Saved and connected":"Test passed · no changes saved")+" · "+v.count+" games · API v1 · DNA v1";
   }catch(e){out.textContent="Connection failed. "+e.message+" Saved endpoint unchanged."}
   finally{field.disabled=false;buttons.forEach(x=>x.disabled=false)}
  });
 }
 for(const button of dlg.querySelectorAll("[data-provider]")){
  button.onclick=async()=>{
   const id=button.dataset.provider,notice=$("#loginStatus");
   button.disabled=true;
   try{
    await post("provider-login",JSON.stringify({provider:id}));
    notice.textContent="Complete sign-in in the provider window. This page will check automatically.";
    for(let i=0;i<75;i++){
      await new Promise(done=>setTimeout(done,4000));
      if(!dlg.open||seq!==connectorSeq)return;
      const status=JSON.parse(await post("connectors","{}"));
      if(status[id]){await connectorPanel();return}
      if(!status.signingIn.includes(id))break;
    }
    notice.textContent="Sign-in was not confirmed. Try again or refresh status.";
   }catch(e){notice.textContent=e.message}
   finally{button.disabled=false}
  };
 }
 }catch(e){toast(e.message)}
}
