// Local examples are deliberately independent of a project's source art and prompt.
const exampleCache = new Map();
function traitImage(key, high) {
  const id = key + Number(high);
  if (exampleCache.has(id)) return exampleCache.get(id);
  const c = document.createElement("canvas");
  c.width = 480;
  c.height = 360;
  const g = c.getContext("2d");
  g.scale(3, 3);
  const on = (...keys) => high && keys.includes(key),
    off = (...keys) => !high && keys.includes(key);
  let seed = 17;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const ink = off("inkColor")
      ? "#080809"
      : on("inkColor")
        ? "#b14e2b"
        : "#322139",
    paper = "#fbf5e8";
  const bg = "#eceae2";
  function draw(p, fill, stroke, width = 2) {
    if (fill) {
      g.fillStyle = fill;
      g.fill(p);
    }
    if (stroke && width) {
      g.strokeStyle = stroke;
      g.lineWidth = width;
      g.stroke(p);
    }
  }
  function box(x, y, w, h, r, ...s) {
    const p = new Path2D();
    p.roundRect(x, y, w, h, r);
    draw(p, ...s);
  }
  function oval(x, y, w, h, ...s) {
    const p = new Path2D();
    p.ellipse(x, y, w, h, 0, 0, 7);
    draw(p, ...s);
  }
  function path(d, ...s) {
    draw(new Path2D(d), ...s);
  }
  function star(x, y, r, col, n = 4) {
    const p = new Path2D();
    for (let i = 0; i < 2 * n; i++) {
      let a = (i * Math.PI) / n,
        l = i % 2 ? r * 0.4 : r;
      p.lineTo(x + l * Math.sin(a), y - l * Math.cos(a));
    }
    p.closePath();
    draw(p, col);
  }
  function grad(x, y, u, v, ...colors) {
    let a = g.createLinearGradient(x, y, u, v);
    colors.forEach((v, i) => a.addColorStop(i / (colors.length - 1), v));
    return a;
  }
  function group(x, y, s, fn) {
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    fn();
    g.restore();
  }
  function fox() {
    const red = on("neutral") ? "#ada99f" : off("hues") ? "#dd7836" : "#f58939";
    const teal = on("neutral")
      ? "#757379"
      : off("hues")
        ? "#914228"
        : on("hues")
          ? "#824fc5"
          : "#148783";
    const gold = on("neutral") ? "#dbbd99" : "#ffcf52";
    const dark = off("outerWeight")
      ? 1.5
      : on("outerWeight")
        ? 5
        : on("outline")
          ? 5
          : off("outline")
            ? 0
            : 2.1;
    const thin = off("outline", "innerLine") ? 0 : 1.5;
    const angular = on("shape", "geometry", "sharpness");
    const textured = on(
      "textures",
      "brush",
      "grain",
      "micro",
      "surfaceAge",
    );
    const volume = on("shading");
    const elaborate =
      on("detail", "costume", "innerLine", "motif") || off("simplicity");
    const simple = off("detail", "costume") || on("simplicity");
    const fur = volume ? grad(62, 12, 98, 65, "#ffda84", red, "#a63932") : red;
    const long = on("limbRatio"),
      wide = on("spacing", "asymmetry");
    g.lineJoin = angular ? "miter" : "round";
    g.lineCap = "round";
    if (on("lineBreak")) g.setLineDash([9, 4]);
    if (on("rim")) {
      g.shadowBlur = 15;
      g.shadowColor = "#ffef8b";
    }
    if (on("occlusion")) {
      g.shadowColor = "#251423";
      g.shadowBlur = 10;
      g.shadowOffsetY = 6;
    }
    const head = on("headShare", "weight", "stylization")
      ? 1.25
      : off("headShare", "weight", "stylization")
        ? 0.65
        : long
          ? 0.82
          : 1;
    const neck = on("headShare", "weight", "stylization")
      ? 76
      : off("headShare", "weight", "stylization")
        ? 48
        : long
          ? 54
          : 66;
    if (on("abstraction")) {
      path("M35 20L80 44L125 20L116 76L80 106L44 76Z", red, ink, 4);
      path("M44 60L80 77L116 60L80 102Z", paper);
      path("M69 82H91L80 94Z", ink);
      return;
    }
    if (!on("spacing") && !off("asymmetry")) {
      path(
        angular
          ? "M75 98L35 101L17 76L20 46L55 70Z"
          : "M78 94Q21 115 20 48Q25 62 46 65Q65 66 78 94Z",
        fur,
        ink,
        dark,
      );
      path("M22 55Q26 65 45 66L36 71L41 76L29 80Z", paper);
    }
    let hem = long ? 79 : on("limbRatio") ? 86 : off("limbRatio") ? 100 : 94;
    for (let side of [-1, 1]) {
      let x = 80 + side * (wide ? 22 : 12);
      box(x - 7, hem - 6, 14, 109 - hem, 5, "#453047", ink, dark);
      box(x - 10, 101, 20, 10, 4, "#633c38", ink, dark);
      if (!simple) box(x - 8, 101, 16, 3, 1, gold);
    }
    let bottom = off("weight") ? 37 : on("weight") ? 16 : 24;
    path(
      `M64 ${neck - 5}L96 ${neck - 5}L${80 + bottom} ${hem}Q80 ${hem + 6} ${80 - bottom} ${hem}Z`,
      volume ? grad(65, 65, 95, 95, "#85dbb6", teal, "#1b3949") : teal,
      ink,
      dark,
    );
    if (!simple) {
      path(
        `M80 ${neck}V${hem}M${84 - bottom} ${hem - 4}Q80 ${hem + 1} ${76 + bottom} ${hem - 4}`,
        null,
        ink,
        thin,
      );
      for (let y = neck + 7; y < hem - 4; y += 7)
        oval(80, y, 2, 2, gold, ink, thin * 0.6);
    }
    if (elaborate) for (let x = 64; x < 100; x += 8) star(x, hem - 8, 4, gold);
    for (const side of [-1, 1]) {
      const reach = (long ? 35 : wide ? 32 : off("spacing") ? 11 : 22) * side;
      const y =
        neck + (long ? 37 : off("limbRatio") ? 9 : wide ? side * 9 : 17);
      const d = `M${80 + side * 13} ${neck + 3} L${80 + reach} ${y}`;
      if (dark) path(d, null, ink, 12 + dark * 2);
      path(d, null, teal, 12);
      oval(80 + reach, y, 7, 7, fur, ink, dark);
    }
    if (on("asymmetry"))
      path("M90 64L144 73L129 82L136 93L99 82Z", "#df3544", ink, dark);
    box(60, neck - 5, 40, 12, 5, on("accent") ? "#fb345c" : gold, ink, dark);
    group(80, neck, head, () => {
      const face = angular
        ? "M-35 -17L-31 -56L-12 -43L12 -43L31 -56L35 -17L19 -4L0 0L-19 -4Z"
        : "M-32 -26Q-37 -59 -30 -56Q-19 -52 -12 -43Q0 -47 12 -43Q21 -54 31 -56Q36 -54 32 -26C48 4 -48 4 -32 -26Z";
      const paint = volume
        ? grad(-12, -48, 21, -3, "#ffdc88", red, "#ad3d2d")
        : red;
      path(face, paint, ink, dark);
      g.save();
      g.clip(new Path2D(face));
      for (let side of [-1, 1]) {
        g.save();
        g.scale(side, 1);
        path("M19 -40L29 -50L28 -32Z", on("hues") ? "#ec4981" : "#933f33");
        g.restore();
      }
      path(
        angular
          ? "M-38 -20L-9 -18L0 -11L9 -18L38 -20L30 1H-30Z"
          : "M-38 -21Q-17 -22 0 -12Q15 -23 38 -21V4H-38Z",
        paper,
      );
      if (on("separation"))
        path("M17 -50L8 2H42V-45Z", "#631d4a55");
      if (key === "shadowEdge" || key === "shadowArea" || on("bounce")) {
        const x = on("shadowArea") ? -17 : off("shadowArea") ? 26 : 4;
        if (off("shadowEdge")) g.filter = "blur(18px)";
        path(
          `M${x + 8} -62L${x - 8} 3H42V-62Z`,
          on("bounce") ? "#7251d590" : "#57244e88",
        );
        g.filter = "none";
      }
      if (on("rim")) path(face, null, "#fff283", 6);
      if (on("specular")) {
        oval(-12, -37, 9, 3, "#fffbd5");
        oval(1, -38, 2, 2, "white");
      }
      if (textured)
        for (let i = 0; i < 320; i++) {
          const x = random() * 80 - 40,
            y = random() * 60 - 55;
          path(
            `M${x} ${y}l${on("brush") ? 10 : 2} ${on("surfaceAge") ? -5 : 1}`,
            null,
            i % 2 ? "#54213065" : "#fffce194",
            on("brush") ? 2 : 0.85,
          );
        }
      if (on("surfaceAge"))
        path(
          "M-24 -38L-19 -31L-22 -27L-14 -21M16 -42L10 -33",
          null,
          "#672738",
          2,
        );
      g.restore();
      for (let s of [-1, 1]) {
        const x = 15 * s;
        if (!simple) {
          path(`M${x - 6} -31l12 ${-s * 2}`, null, ink, thin);
        }
        const eye = off("stylization") ? 2.8 : on("stylization") ? 7 : 4.7;
        oval(x, -23, eye, eye * 1.32, ink);
        oval(x - 1.2, -25, eye * 0.36, eye * 0.36, "white");
        if (elaborate) {
          path(`M${s * 14} -12l${s * 10} -3m-8 6l${s * 8} -2`, null, ink, 1);
          star(s * 26, -24, 3, gold);
        }
      }
      path("M-4 -15Q0 -17 4 -15L0 -11Z", ink, ink, 1);
      if (!simple) path("M-6 -9Q-2 -6 0 -11Q2 -6 6 -9", null, ink, thin);
      if (elaborate || on("accent")) {
        box(-31, -43, 62, 8, 3, on("accent") ? "#fb345c" : teal, ink, thin);
        for (let x = -24; x <= 24; x += 8) star(x, -39, 3, gold);
      }
    });
    if (key === "motif")
      for (let i = 0; i < 5; i++) {
        let x = 64 + 8 * i,
          y = neck + 2;
        if (off("motif") && i % 2) oval(x, y, 3, 3, ink);
        else star(x, y, 3, ink);
      }
  }
  function field() {
    const horizon = on("horizon")
      ? 24
      : off("horizon")
        ? 91
        : on("sky")
          ? 96
          : off("sky")
            ? -8
            : 55;
    box(0, 0, 160, 120, 0, grad(0, 0, 0, 110, "#85c7db", "#fff3b8"));
    oval(123, 21, 12, 12, "#fff7c7");
    path(`M0 ${horizon + 3}l36 -22 35 18 34 -21 55 28V120H0Z`, "#739c95");
    box(0, horizon + 3, 160, 122, 0, "#89ac6b");
    if (on("haze"))
      box(0, 0, 160, 78, 0, grad(0, 0, 0, 78, "#fff7df70", "#fff7dfed"));
    const road = on("perspective") ? 5 : 20;
    path(
      `M${80 - road} ${horizon + 3}h${road * 2} L${on("perspective") ? 137 : 105} 120H${on("perspective") ? 23 : 55}Z`,
      "#e7ca91",
    );
    for (let i = 0; i < (on("scenery") ? 24 : off("scenery") ? 2 : 8); i++) {
      let y = on("repeat")
        ? 70 + Math.floor(i / 4) * 36
        : Math.max(30, horizon + 8) + (i % 4) * 12;
      const x = on("repeat")
        ? [16, 46, 112, 142][i % 4]
        : 10 + random() * 39 + 100 * (i % 2);
      group(
        x,
        y,
        on("perspective")
          ? 0.35 + (i % 4) * 0.35
          : on("repeat")
            ? 0.9
            : 0.55 + random() * 0.56,
        () => {
          box(-2, -14, 4, 18, 1, "#634437");
          if (off("repeat") && i % 2) oval(0, -17, 13, 12, "#dc935b");
          else
            path(
              "M0 -39L-13 -9H13Z",
              i % 2 && !on("repeat") ? "#296959" : "#457556",
            );
        },
      );
    }
  }
  function panel() {
    if (key === "transparency") field();
    g.globalAlpha = on("transparency") ? 0.56 : 1;
    if (on("depth")) {
      g.shadowColor = "#33263c88";
      g.shadowBlur = 10;
      g.shadowOffsetY = 10;
    }
    box(
      10,
      10,
      140,
      100,
      off("corners") ? 0 : on("corners") ? 24 : 10,
      "#293b5a",
      on("frames") ? "#efad4c" : null,
      4,
    );
    g.shadowBlur = 0;
    g.shadowOffsetY = 0;
    g.globalAlpha = 1;
    if (on("frames"))
      for (let x of [18, 142])
        for (let y of [18, 102]) star(x, y, 10, "#ffe398");
    g.textAlign = "center";
    g.fillStyle = paper;
    g.font =
      (off("typeWeight") ? "normal" : "bold") +
      " " +
      (on("typeContrast") ? 23 : off("typeContrast") ? 12 : 16) +
      "px sans-serif";
    g.fillText("Rewards", 80, 37);
    const count = on("density") ? 8 : off("density") ? 2 : 3;
    const size = count > 3 ? 25 : 38;
    for (let j = 0; j < count; j++) {
      let x =
          80 +
          ((j % (count > 3 ? 4 : count)) -
            (count > 3 ? 1.5 : (count - 1) / 2)) *
            (size + 4),
        y = count > 3 ? 55 + Math.floor(j / 4) * 29 : 66;
      if (on("depth"))
        box(x - size / 2, y - size / 2 + 4, size, size, 6, "#091e38");
      box(
        x - size / 2,
        y - size / 2,
        size,
        size,
        off("corners") ? 0 : 6,
        ["#317e92", "#9768bd", "#458371"][j % 3],
      );
      if (on("icons")) group(x - 18, y - 14, 0.23, fox);
      else
        star(
          x,
          y,
          off("spacingUI") ? 19 : on("spacingUI") ? 6 : size * 0.33,
          "#ffe075",
          5,
        );
    }
    if (count < 4) {
      g.font =
        (on("typeWeight") ? "900 " : "") +
        (off("typeContrast") ? 12 : 10) +
        "px sans-serif";
      g.fillText("LEVEL  4", 80, 101);
    }
  }
  function burst() {
    g.globalAlpha = on("fxAlpha") ? 0.35 : 1;
    if (on("glow")) {
      g.shadowBlur = 46;
      g.shadowColor = "#5ffaff";
    }
    const n = on("sparks") ? 55 : off("sparks") ? 5 : 12;
    if (!off("fxLayers"))
      for (let i = 0; i < n; i++) {
        const a = (i * 6.283) / n,
          r = on("fxSymmetry") ? 41 : 26 + random() * 28;
        group(80 + r * Math.sin(a), 60 + r * Math.cos(a), 1, () => {
          g.rotate(-a);
          const fill = on("fxColor")
            ? "hsl(" + (i * 360) / n + " 90% 68%)"
            : "#59dfff";
          if (on("fxShape")) path("M0 15L-7 -5L0 0L3 -12L7 4Z", fill);
          else oval(0, 0, on("sparks") ? 1.7 : 5, on("sparks") ? 4 : 10, fill);
        });
      }
    if (on("fxLayers"))
      for (let i = 0; i < 3; i++)
        oval(80, 60, 33 + i * 7, 33 + i * 7, null, "#dbffca", 1);
    star(80, 60, 33, "#58dcff", on("fxShape") ? 9 : 4);
    if (on("fxCore", "fxLayers")) star(80, 60, 21, "white", 4);
  }
  const inGroup = (name) => axisGroups[name].includes(key);
  box(0, 0, 160, 120, 0, inGroup("VFX") || key === "rim" ? "#20293e" : bg);
  if (inGroup("UI")) panel();
  else if (inGroup("VFX")) burst();
  else if (inGroup("Backgrounds")) field();
  else if (inGroup("Composition") || key === "roster") {
    if (key !== "roster")
      box(0, 0, 160, 120, 0, off("figureGround") ? "#d58a55" : "#bdd7bb");
    const count =
      key === "roster"
        ? 3
        : off("empty")
          ? 15
          : on("empty") || key === "frameScale" || key === "balance"
            ? 1
            : 5;
    for (let j = 0; j < count; j++) {
      const scale =
        key === "roster"
          ? 0.39
          : on("frameScale")
            ? 0.96
            : off("frameScale")
              ? 0.12
              : on("focal") && j === 2
                ? 0.56
                : 0.29;
      const x = on("balance")
          ? 132
          : 80 +
            (((j % 5) - (Math.min(5, count) - 1) / 2) * 160) /
              Math.min(5, count),
        y = count > 5 ? 20 + 40 * Math.floor(j / 5) : 60;
      group(x, y, scale, () => {
        if (key === "teamColor")
          g.filter = j < 2 ? "hue-rotate(320deg)" : "hue-rotate(190deg)";
        if (on("roster")) g.scale([0.76, 1.22, 0.92][j], [1.52, 0.77, 1][j]);
        if (on("cameraHeight")) {
          oval(0, 0, 39, 39, "#eb7d31", ink);
          oval(0, 21, 14, 10, paper);
          oval(0, 26, 5, 4, ink);
        } else {
          g.translate(-80, -60);
          if (off("teamColor")) g.filter = "none";
          fox();
          if (key === "teamColor")
            box(
              59,
              on("teamColor") ? 53 : 66,
              42,
              on("teamColor") ? 41 : 8,
              4,
              j < 2 ? "#da3542" : "#325adb",
            );
        }
      });
    }
    if (on("hud")) {
      box(0, 0, 160, 26, 0, ink);
      box(8, 8, 100, 10, 5, "#68dbaa");
      for (let x = 10; x < 150; x += 30)
        box(x, 88, 26, 28, 5, tealColor(), ink);
    }
  } else if(key==="sharpness"){
    g.lineJoin=high?"miter":"round";
    path(high?"M20 88L54 29L99 88L140 29":"M20 88L42 50Q53 29 68 49L85 70Q99 88 113 68L140 29",null,ink,10);
  } else if(key==="geometry"){
    path(high?"M80 10L138 44L138 76L80 110L22 76L22 44Z":"M55 19C90 -5 104 42 128 43C160 54 122 111 76 103C35 99 9 79 26 53Q35 30 55 19Z","#32ac9f",ink,3);
  } else if(key==="grain"||key==="micro"){
    box(13,12,134,96,14,"#d79354",ink,2);
    if(high){
      g.save();
      const clip=new Path2D();
      clip.roundRect(14,13,132,94,13);
      g.clip(clip);
      if(key==="grain"){
        for(let i=0;i<6600;i++)box(13+random()*134,12+random()*96,1.3,1.3,0,random()<.5?"#4a261d77":"#fff8da99");
      }else{
        for(let i=0;i<140;i++){
          const x=13+random()*134,y=12+random()*96;
          oval(x,y+1,1.45,1.2,"#ffe6ac");
          oval(x,y,1.45,1.2,"#95502f");
        }
      }
      g.restore();
    }
  } else if(key==="costume"){
    path("M59 14Q80 39 101 14L141 34L129 64L113 57L116 105H44L47 57L31 64L19 34Z","#23867e",ink,3);
    if(high){
      path("M59 14L80 44L101 14M80 44V103M44 90H116M26 49L45 41M134 49L115 41",null,"#ffd46b",5);
      for(let i=0;i<3;i++)oval(80,52+i*14,4,4,"#ffd46b",ink,1.5);
      for(const x of [61,99])star(x,66,10,"#ffd46b");
    }
  } else if (key === "dimension" || key === "directionality") {
    const depth = key==="dimension";
    const cx=depth||high?59:80, cy=depth||high?34:59;
    const paint=g.createRadialGradient(cx,cy,0,cx,cy,depth||high?78:50);
    paint.addColorStop(0,depth||high?"#ffdc85":"#ffba60");
    paint.addColorStop(.52,"#f38b34");
    paint.addColorStop(1,depth||high?"#912944":"#dc6534");
    oval(80,59,47,47,depth&&!high?"#f38b34":paint,ink,3);
  } else if(key==="fidelity"){
    for(const x of [43,117]){
      const fill=!high?"#34a99e":x===43
        ?grad(24,35,62,85,"#77cabf","#319d96","#20695f")
        :grad(90,24,144,92,"#093c44","#c4ffff","#228e96","#082e40","#62dcd5");
      box(x-32,23,64,74,14,fill,ink,2.5);
      if(high&&x===117)path("M96 48V41Q96 34 103 34H120",null,"white",4);
    }
  } else if (key === "steps") {
    const tones=["#c0f5ec","#30b7ac","#104158"];
    function shade(ramp){
      if(high) tones.forEach((color,i)=>ramp.addColorStop(i/2,color));
      else tones.forEach((color,i)=>{
        ramp.addColorStop(i/3,color);
        ramp.addColorStop((i+1)/3,color);
      });
      return ramp;
    }
    oval(80,87,37,4,"#10415822");
    oval(80,46,41,41,shade(g.createRadialGradient(63,27,0,63,27,66)));
    box(13,98,134,14,4,shade(g.createLinearGradient(13,0,147,0)));
  } else if (key === "lineFinish" || key === "taper") {
    box(0,0,160,120,0,paper);
    const swoop="M20 58C48 2 106 86 140 23";
    const straight="M20 89H140";
    const width=key==="taper"?16:22;
    g.lineCap=key==="taper"?"butt":"round";
    for(const d of [swoop,straight]){
      if(on("taper")){
        const guide=document.createElementNS("http://www.w3.org/2000/svg","path");
        guide.setAttribute("d",d);
        const length=guide.getTotalLength(), ribbon=new Path2D();
        for(const side of [1,-1])for(let j=0;j<=200;j++){
          const t=side===1?j/200:1-j/200;
          const a=guide.getPointAtLength(t*length-0.1);
          const b=guide.getPointAtLength(t*length+0.1);
          const p=guide.getPointAtLength(t*length);
          const k=side*width/2*Math.min(1,t*3,(1-t)*3)/Math.hypot(b.x-a.x,b.y-a.y);
          ribbon.lineTo(p.x-(b.y-a.y)*k,p.y+(b.x-a.x)*k);
        }
        draw(ribbon,ink);
      }else path(d,null,ink,width);
      if(on("lineFinish")){
        const guide=document.createElementNS("http://www.w3.org/2000/svg","path");
        guide.setAttribute("d",d);
        const length=guide.getTotalLength();
        for(let j=0;j<1150;j++){
          const s=random()*length,p=guide.getPointAtLength(s),q=guide.getPointAtLength(s+0.3);
          const edge=j%3===0;
          g.save();
          g.translate(p.x,p.y);
          g.rotate(Math.atan2(q.y-p.y,q.x-p.x));
          oval(0,(random()-.5)*(edge?26:23),.35+random()*1.6,.2+random()*.55,
            edge?ink:random()<.48?paper:paper+"85");
          g.restore();
        }
        for (const end of [0,length]) {
          const p=guide.getPointAtLength(end);
          for(let j=0;j<65;j++){
            const a=random()*Math.PI*2, r=Math.sqrt(random())*11;
            oval(p.x+Math.cos(a)*r,p.y+Math.sin(a)*r,.4+random(),.25+random()*.45,paper);
          }
        }
      }
    }
  } else if (key === "regularity") {
    box(6,6,148,108,12,"#165c5b");
    const variations = [[-2,3,18,-.31],[5,-3,23,.19],[-1,4,14,.48],
      [4,1,22,.21],[-2,4,15,-.38],[-3,-3,21,-.18]];
    for(let i=0;i<6;i++){
      const [dx,dy,r,angle]=high?variations[i]:[0,0,19,0];
      group(35+45*(i%3)+dx,37+46*Math.floor(i/3)+dy,1,()=>{
        g.rotate(angle);
        if(high)g.scale(1+0.12*Math.sin(i*3.5),1-0.13*Math.cos(i*2));
        star(0,0,r,"#ffda77",5);
      });
    }
  } else if (key==="brightness" || key==="contrast") {
    const mid=key==="contrast"?128:high?190:65;
    const step=key==="brightness"?54:high?111:26;
    const shades=[mid-step,mid,mid+step].map(v=>"rgb("+[v,v,v].join(",")+")");
    const [dark,middle,light]=shades;
    box(0,0,160,120,0,middle);
    path("M17 7L55 23Q80 16 105 23L143 7L132 48Q138 77 80 90Q22 77 28 48Z",dark);
    path("M28 20L57 30Q80 22 103 30L132 20L124 49Q129 70 80 82Q31 70 36 49Z",middle);
    path("M36 49Q52 43 80 64Q108 43 124 49Q129 70 80 82Q31 70 36 49",light);
    for(const x of [58,102])oval(x,44,4,7,dark);
    path("M71 61Q80 58 89 61Q80 77 71 61",dark);
    box(14,95,132,20,5,"#444");
    shades.forEach((s,i)=>box(16+i*43,97,42,16,3,s));
  } else if (key === "inkChange") {
    // Identical centerlines at both endpoints. Only the brush pressure changes.
    const guide = document.createElementNS("http://www.w3.org/2000/svg","path");
    function pressure(d, cycles, phase=0) {
      guide.setAttribute("d",d);
      const length=guide.getTotalLength();
      const stroke=new Path2D();
      for(let i=0;i<=Math.ceil(length*3);i++){
        const t=i/Math.ceil(length*3);
        const {x,y}=guide.getPointAtLength(t*length);
        const radius=high ? 0.48+4.35*Math.sin(Math.PI*(cycles*t+phase))**4 : 2.1;
        stroke.moveTo(x+radius,y);
        stroke.arc(x,y,radius,0,Math.PI*2);
      }
      draw(stroke,ink);
    }
    const head="M80 21Q92 21 103 25L130 7Q137 26 130 43Q141 62 119 77Q80 96 41 77Q19 62 30 43Q23 26 30 7L57 25Q68 21 80 21Z";
    draw(new Path2D(head),"#f58939");
    path("M35 18L50 30L36 37ZM125 18L110 30L124 37Z","#ad4633");
    const cheeks="M27 52Q50 43 80 67Q110 43 133 52";
    g.save();
    g.clip(new Path2D(head));
    path(cheeks+"L146 95H14Z",paper);
    g.restore();
    pressure(head,4,0.5);
    pressure(cheeks,2);
    oval(58,45,4,7,ink);
    oval(102,45,4,7,ink);
    path("M72 62Q80 59 88 62Q80 77 72 62",ink);
    pressure("M14 106C53 78 102 133 146 101",2);
  } else {
    oval(80, 110, 43, 5, "#52362322");
    fox();
    if (key === "lineBreak") {
      g.setLineDash(on("lineBreak") ? [8, 4] : []);
      path(
          "M9 102Q4 48 18 14M151 102Q156 48 142 14",
          null,
          ink,
          4,
        );
    }
  }
  function tealColor() {
    return "#40898c";
  }
  const filters = {
    saturation: ["saturate(.13)", "saturate(1.9)"],
    warmth: ["hue-rotate(185deg)", "sepia(.65) saturate(2)"],
    edges: ["blur(5px)", "none"],
    separation: ["blur(5px)", "none"],
    uiColor: ["grayscale(1)", "saturate(2)"],
    bgColor: ["saturate(.15)", "saturate(2)"],
    bgContrast: ["contrast(.6)", "contrast(1.6)"],
    figureGround: ["contrast(.7)", "contrast(1.3)"],
  };
  if (filters[key] || on("pixelGrid")) {
    const tmp = document.createElement("canvas");
    tmp.width = on("pixelGrid") ? 48 : 480;
    tmp.height = tmp.width * 0.75;
    tmp.getContext("2d").drawImage(c, 0, 0, tmp.width, tmp.height);
    g.resetTransform();
    g.shadowColor = "transparent";
    g.globalAlpha = 1;
    g.imageSmoothingEnabled = false;
    g.filter = filters[key]?.[Number(high)] || "none";
    g.drawImage(tmp, 0, 0, 480, 360);
  }
  const url = c.toDataURL();
  exampleCache.set(id, url);
  return url;
}
function traitExamples(key, large = false) {
  const hint = {
    geometry:"Organic shapes have uneven flowing contours. Geometric shapes follow a regular construction.",
    sharpness:"Look at the turns in the line. Soft corners bend gradually. Sharp corners meet at a point.",
    grain:"Grain adds a fine scatter of lighter and darker specks across the surface.",
    micro:"Look closely at the surface. Fine marks are tiny features such as pores or fibers.",
    costume:"The shirt keeps its shape. Only the trim, buttons and embroidery change.",
    dimension:"The same circle can look like a flat disc or a round ball. Volume changes how solid the shape feels. It adds no extra parts or texture.",
    shading:"Look at the fox’s fur. Flat fills use one color per area. Modeled light adds lighter and darker tones to show the form.",
    directionality:"Diffuse light comes from all around. A single light from the upper left puts the opposite side in shadow.",
    fidelity:"Both blocks start with the same finish. On the right, one looks matte and the other reflects light like polished metal.",
    steps:"Follow the color from light to dark. On the left you can count three distinct shades. On the right they blend smoothly. Both use the same lightest and darkest colors.",
    lineFinish:"Look inside the ink. A smooth brush fills the stroke evenly. A grainy brush leaves tiny flecks of paper showing through.",
    taper:"Look at the ends of the straight line. Blunt strokes stop at full width. Tapered strokes narrow to a point.",
    inkChange:"Follow the curve below each face. On the left it stays the same width. On the right it widens and narrows along the same stroke.",
    regularity:"The six stars start identical and evenly spaced. More handmade variation changes their size, tilt and spacing.",
    contrast:"The middle gray stays fixed. Higher contrast makes the darks darker and the lights lighter.",
    brightness:"All three shades shift together. The whole face gets lighter while the gap between shades stays the same."
  }[key];
  return (
    '<div class="traitPair' +
    (large ? " expanded" : "") +
    '">' +
    [false, true]
      .map((high, i) => {
        const text = esc(axes[key][i + 1]);
        const img =
          '<img alt="' +
          text +
          '" src="' +
          traitImage(key, high) +
          '"><span><b>' +
          (i*100) +
          "</b> " +
          text +
          "</span>";
        return large
          ? "<div>" + img + "</div>"
          : '<button type="button" title="Enlarge examples" onclick="showTraitExamples(\'' +
              key +
              "')\">" +
              img +
              "</button>";
      })
      .join("") +
    (hint ? '<p style="grid-column:1/-1;margin:0">' + hint + "</p>" : "") + "</div>"
  );
}
function showTraitExamples(key) {
  modal(
    axes[key][0],
    traitExamples(key, true) +
      "<p>These examples show the slider endpoints. Your project stays unchanged.</p>",
  );
}
