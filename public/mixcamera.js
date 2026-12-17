const mixViews = [
  ["Front", 0, 0],
  ["Three-quarter", 45, 0],
  ["Side", 90, 0],
  ["Elevated", 0, 30],
  ["Isometric", 45, 35.3],
  ["Overhead", 0, 90],
];
function mixCamera(f) {
  const angle = f.viewAngle;
  if (!angle) return;
  const { yaw, elevation } = angle;
  const facing =
    yaw === 0
      ? "front view"
      : Math.abs(yaw) === 180
        ? "rear view"
        : Math.abs(yaw) +
          "° from front toward screen " +
          (yaw > 0 ? "right" : "left");
  const tilt =
    elevation === 90
      ? "directly overhead, subject facing toward the bottom at zero rotation"
      : elevation === 0
        ? "eye level"
        : "looking down " + elevation + "° from horizontal";
  return {
    yaw,
    elevation,
    text:
      (yaw===45 ? "Three-quarter southeast (toward viewer and screen right), " : "Camera, ") +
      facing +
      ", " +
      tilt +
      ". Use this same angle for every subject.",
  };
}
// Orthographic projection. Local +z points through the face.
function viewModel(yaw, elevation) {
  const rad = Math.PI / 180,
    c = Math.cos(yaw * rad),
    s = Math.sin(yaw * rad),
    u = Math.cos(elevation * rad),
    v = Math.sin(elevation * rad);
  const project = ([x, y, z]) => [
    100 + 38 * (x * c + z * s),
    99 + 38 * (-y * u + (z * c - x * s) * v),
    y * v + (z * c - x * s) * u,
  ];
  const faces = [];
  function block(x, y, z, w, h, d, color) {
    const pts = Array.from({ length: 8 }, (_, i) =>
      project([
        x + (i & 1 ? 0.5 : -0.5) * w,
        y + (i & 2 ? 0.5 : -0.5) * h,
        z + (i & 4 ? 0.5 : -0.5) * d,
      ]),
    );
    for (const [ids, light] of [
      [[4, 5, 7, 6], 1],
      [[1, 0, 2, 3], 0.79],
      [[0, 4, 6, 2], 0.83],
      [[5, 1, 3, 7], 0.72],
      [[6, 7, 3, 2], 1.14],
    ]) {
      const p = ids.map((i) => pts[i]);
      const [a, b, q] = p;
      if ((b[0] - a[0]) * (q[1] - a[1]) >= (b[1] - a[1]) * (q[0] - a[0]) - 1e-6)
        continue;
      const fill = color
        .map((k) => Math.min(255, Math.round(k * light)))
        .join(",");
      faces.push([
        // Draw the face details together, in front of the head when facing us.
        y > 1.5
          ? 6
          : y > 0 && z > 0.78
            ? c >= 0
              ? 4 + z
              : -5 + z
            : y > 0
              ? 2
              : p.reduce((n, t) => n + t[2], 0) / 4,
        '<polygon points="' +
          p.map((t) => t.slice(0, 2).join(",")).join(" ") +
          '" fill="rgb(' +
          fill +
          ')" stroke="#332e35" stroke-width=".9" stroke-linejoin="round"/>',
      ]);
    }
  }
  const orange = [247, 139, 61],
    ink = [50, 42, 51],
    white = [255, 232, 187],
    green = [36, 132, 119];
  block(0, -0.64, 0, 1.45, 1.24, 1.05, green);
  block(0, 0.74, 0, 2.22, 1.55, 1.55, orange);
  for (const side of [-1, 1]) {
    block(side * 0.76, 1.73, -0.24, 0.45, 0.46, 0.55, orange);
    block(side * 0.55, 0.77, 0.81, 0.18, 0.32, 0.11, ink);
    block(side * 0.43, -1.5, 0.13, 0.55, 0.5, 0.85, ink);
    block(side * 0.94, -0.53, 0.04, 0.42, 0.86, 0.65, orange);
  }
  block(0, 0.36, 0.91, 0.85, 0.43, 0.3, white);
  block(0, 0.52, 1.1, 0.32, 0.2, 0.16, ink);
  block(0, -0.18, 0.04, 1.57, 0.32, 1.22, [246, 183, 57]);
  return (
    '<svg viewBox="0 0 200 190" aria-hidden="true"><ellipse cx="100" cy="' +
    (99 + 66 * u) +
    '" rx="50" ry="' +
    (10 + 27 * v) +
    '" fill="#243c3120"/>' +
    faces
      .sort((a, b) => a[0] - b[0])
      .map((f) => f[1])
      .join("") +
    "</svg>"
  );
}
function cameraDial(camera) {
  const angle = camera?.yaw ?? 0;
  const point = (degrees,r) => {
    const a=degrees*Math.PI/180;
    return [100+r*Math.sin(a),100+r*Math.cos(a)];
  };
  const [x,y]=point(angle,78);
  return '<svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="78" fill="#fff" stroke="#ced8cf" stroke-width="3"/>'+
    Array.from({length:36},(_,i)=>{
      const [a,b]=point(i*10,78);
      return `<circle cx="${a}" cy="${b}" r="1" fill="#82978a"/>`;
    }).join("")+
    ["S","SE","E","NE","N","NW","W","SW"].map((label,i)=>{
      const [a,b]=point(i*45,93);
      return `<text x="${a}" y="${b}" fill="#244f39" font-size="10" font-weight="600" text-anchor="middle" dominant-baseline="central">${label}</text>`;
    }).join("")+
    '<g transform="translate(32 35) scale(.68)">'+viewModel(angle,camera?.elevation??0).replace(/^<svg[^>]*>|<\/svg>$/g,"")+'</g>'+
    `<circle cx="${x}" cy="${y}" r="6" fill="${camera?"#245d40":"#98a79e"}" stroke="white" stroke-width="2"/></svg>`;
}
function cameraPicker(f, entity = false) {
  const camera = mixCamera(f);
  return (
    '<details class="mixCamera" ' +
    (camera || entity ? "open" : "") +
    '><summary>Viewing angle · <span id="viewLabel">' +
    esc(
      camera
        ? camera.yaw + "° turn, " + camera.elevation + "° down"
        : "Follow references",
    ) +
    "</span></summary>" +
    "<p>Click a compass direction or drag around the ring for a full 360° turn. Drag the model sideways to rotate or vertically to tilt.</p>" +
    '<div class="cameraLayout"><div id="viewModel" tabindex="0" role="group" aria-label="Camera angle, drag the compass or use arrow keys" onpointerdown="beginViewDrag(event)" onkeydown="viewKey(event)">' +
    cameraDial(camera) +
    "</div>" +
    '<div class="cameraPresets">' +
    mixViews
      .map(
        ([name, y, t], i) =>
          '<button aria-pressed="' +
          (camera?.yaw === y && camera?.elevation === t) +
          '" onclick="setMixView(' +
          y +
          "," +
          t +
          ')">' +
          viewModel(y, t) +
          name +
          "</button>",
      )
      .join("") +
    "</div></div>" +
    '<div class="row"><button id="viewReset" aria-pressed="' +
    !camera +
    '" onclick="setMixView(null)">'+(entity?"Use art style angle":"Follow references")+'</button><button onclick="flipMixView()">Mirror view</button></div></details>'
  );
}
function viewForm(){
  return page===1 ? {viewAngle:entityAngle(rootPlan())} : researchForm();
}
function setMixView(yaw, elevation, commit = true) {
  const f = viewForm();
  f.viewAngle =
    yaw === null
      ? null
      : {
          yaw: ((((Math.round(yaw) + 180) % 360) + 360) % 360) - 180,
          elevation: Math.min(90, Math.max(0, elevation)),
        };
  const camera = mixCamera(f);
  $("#viewModel").innerHTML = cameraDial(camera);
  $("#viewLabel").textContent = camera
    ? camera.yaw + "° turn, " + camera.elevation + "° down"
    : "Follow references";
  document
    .querySelectorAll(".cameraPresets button")
    .forEach((b, i) =>
      b.setAttribute(
        "aria-pressed",
        camera?.yaw === mixViews[i][1] && camera?.elevation === mixViews[i][2],
      ),
    );
  $("#viewReset").setAttribute("aria-pressed", !camera);
  if(page===1){
    const el=$("#viewModel");
    if(!commit){el.draftView=camera;return;}
    const focused=document.activeElement===el;
    setCamera(rootPlan(),camera);
    if(focused)$("#viewModel")?.focus({preventScroll:true});
    return;
  }
  invalidateMix();
  if (commit) save();
}
function flipMixView() {
  const a = mixCamera(viewForm());
  if (a) setMixView(-a.yaw, a.elevation);
}
function beginViewDrag(e) {
  if(e.button!==0 || !e.isPrimary)return;
  const el = e.currentTarget,
    a = mixCamera(viewForm());
  const rect=el.querySelector("svg").getBoundingClientRect();
  const cx=rect.left+rect.width/2,cy=rect.top+rect.height/2;
  const size=Math.min(rect.width,rect.height);
  const radius=m=>Math.hypot(m.clientX-cx,m.clientY-cy);
  const ring=radius(e)>=size*.34 && radius(e)<=size*.55;
  el.setPointerCapture(e.pointerId);
  el.onpointermove = (m) => {
    if(m.pointerId!==e.pointerId)return;
    if(ring){
      if(radius(m)<size*.1)return;
      const angle=Math.atan2(m.clientX-cx,m.clientY-cy)*180/Math.PI;
      setMixView(radius(m)>size*.43?Math.round(angle/45)*45:angle,a?.elevation??0,false);
    }else{
      setMixView(
        (a?.yaw ?? 0) + (m.clientX-e.clientX)*360/size,
        Math.round((a?.elevation ?? 0) + (e.clientY - m.clientY) * 0.6),
        false,
      );
    }
  };
  if(ring)el.onpointermove(e);
  el.onlostpointercapture = () => {
    el.onpointermove = null;
    if(el.draftView && el.isConnected && page===1){
      const value=el.draftView;
      delete el.draftView;
      setCamera(rootPlan(),value);
      return;
    }
    save();
  };
}
function viewKey(e) {
  const delta = {
    ArrowUp: [0, 1],
    ArrowDown: [0, -1],
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
  }[e.key];
  if (!delta) return;
  e.preventDefault();
  const a = mixCamera(viewForm());
  setMixView(
    (a?.yaw ?? 0) + delta[0],
    Math.round(a?.elevation ?? 0) + delta[1],
  );
}
