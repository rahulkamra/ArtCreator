function manualLabels(f) {
  return f.labelOverrides ?? Object.fromEntries(mixLabels(f.styleLabels).map(t=>[t,true]));
}
function labelState(f) {
  const games=(f.catalog||[]).filter(g=>g.use), manual=manualLabels(f);
  const selected=new Map(), targets=f.targets||{};
  const groups=[
    ["Flat fills","Two-tone shadows","Gradient shading","Painterly values","Cel shading"],
    ["Pixel art","Vector shapes","Photographic"],
    ["Cartoon","Naturalistic","Photorealistic","Stylized realism"],
    ["High key","Low key"],["Grayscale","Pastel","Neon"]
  ];
  function add(tag,reason){
    const group=groups.find(row=>row.includes(tag));
    for(const other of group||[]) selected.delete(other);
    selected.set(tag,reason);
  }
  if(games.length>=2){
    for(const family of mixTagGroups){
      const votes=vocab[family].map(tag=>({tag,count:games.filter(g=>g.labels?.includes(tag)).length}))
        .filter(v=>v.count>games.length/2).sort((a,b)=>b.count-a.count);
      for(const {tag,count} of votes.slice(0,2).reverse()) add(tag,count+" of "+games.length+" games");
    }
    function score(k){
      if(Number.isFinite(targets[k]))return targets[k];
      const values=games.map(g=>g.scores?.[k]);
      return values.every(Number.isFinite)?values.reduce((a,b)=>a+b,0)/games.length:undefined;
    }
    function infer(tag,...keys){
      add(tag,keys.filter(k=>score(k)!=null).map(k=>axes[k][0]+" "+Math.round(score(k))+(Number.isFinite(targets[k])?"":" avg")).join(" · "));
    }
    if(score("pixelGrid")>=70)infer("Pixel art","pixelGrid");
    if(score("pixelGrid")<=15)selected.delete("Pixel art");
    if(score("stylization")>=75)infer("Cartoon","stylization");
    if(score("stylization")<=15)infer("Naturalistic","stylization");
    if(styleSubject(f)==="Characters" && score("headShare")>=70 && score("limbRatio")<=40 && score("stylization")>45)
      infer("Chibi","headShare","limbRatio");
    if(styleSubject(f)!=="Characters" || score("headShare")<45 || score("limbRatio")>60 || score("stylization")<=30)selected.delete("Chibi");
    if(score("shading")<=18)infer("Flat fills","shading");
    else if(score("steps")<=35 && score("shadowEdge")>=60)infer("Cel shading","steps","shadowEdge");
    else if(score("steps")>=65 && score("shading")>=45)infer("Gradient shading","steps","shading");
    else {
      if(score("shading")>=55)selected.delete("Flat fills");
      if(score("steps")>=65 || score("shadowEdge")<=20)selected.delete("Cel shading");
      if(score("steps")<=25)selected.delete("Gradient shading");
    }
    if(score("saturation")<=4)infer("Grayscale","saturation");
    else if(score("saturation")<=40 && score("brightness")>=75)infer("Pastel","brightness","saturation");
    else if(score("saturation")>=65){selected.delete("Pastel");selected.delete("Grayscale")}
    if(score("hues")<=20)infer("Limited palette","hues");
    if(score("hues")>=75)selected.delete("Limited palette");
    if(score("brightness")>=85)infer("High key","brightness");
    if(score("brightness")<=15)infer("Low key","brightness");
    if(score("directionality")<=15)infer("Diffuse ambient","directionality");
  }
  for(const [tag,on] of Object.entries(manual)){
    if(!mixTags.has(tag))continue;
    if(on){
      const group=groups.find(row=>row.includes(tag));
      for(const other of group||[])if(!manual[other])selected.delete(other);
      selected.set(tag,"Manual");
    }else selected.delete(tag);
  }
  return {labels:[...selected.keys()],selected,manual};
}
