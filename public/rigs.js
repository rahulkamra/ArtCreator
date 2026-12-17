// The catalog stays small. Only the selected animation is decoded.
let rigState;
async function loadRigs(g, scan = false) {
  const s = (rigState = { scanning: scan, key: g.key, selected: 0, clip: 0 });
  if (scan) draw();
  try {
    Object.assign(
      s,
      JSON.parse(await post("rigs", JSON.stringify({ key: g.key, scan }))),
    );
  } catch (e) {
    s.error = e.message;
  }
  if (rigState === s && profile === g && profileGroup === "rigs") draw();
}
function rigPanel(g, s = rigState) {
  if (!s || s.key !== g.key || !s.items)
    return (
      "<section>" + esc(s?.error || "Reading animation library…") + "</section>"
    );
  if (!s.items.length && s.indexed)
    return "<section>No confirmed character rigs or variants in this download.</section>";
  if (!s.items.length)
    return '<section>No playable rigs indexed for this download yet. <button onclick="loadRigs(profile,true)">Scan local files</button></section>';
  requestAnimationFrame(() => mountRigs(s));
  return `<section id="rigLibrary"><style>
 #rigLibrary{display:grid;grid-template-columns:minmax(190px,28%) minmax(0,1fr);gap:18px}
 #rigLibrary select,#rigLibrary input{min-width:0;max-width:100%}
 #rigLibrary .catalog{max-height:475px;overflow:auto;margin-top:10px}
 #rigLibrary .catalog button{width:100%;text-align:left;justify-content:flex-start;margin-bottom:4px;overflow-wrap:anywhere;white-space:normal;height:auto}
 #rigLibrary button[aria-current=true]{background:#244932;color:white}
 #rigLibrary small{display:block;opacity:.8}
 #rigLibrary canvas{width:100%;height:clamp(260px,44vh,540px);display:block;background:radial-gradient(#fff,#e5eae6);border-radius:12px;margin:12px 0;touch-action:none}
 #rigLibrary .transport{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
 #rigLibrary input[type=range]{flex:1;min-width:80px}
 #rigLibrary input[type=checkbox]{width:auto}
 @media(max-width:720px){#rigLibrary{grid-template-columns:1fr}#rigLibrary .catalog{max-height:150px}}
 </style><div><strong>${s.items.length} characters & variants · ${s.items.reduce((n, i) => n + i.clips.length, 0).toLocaleString()} clips</strong>
 <input type=search placeholder="Search names or clips" aria-label="Search names or clips">
 <select aria-label="Format"><option value="">All formats</option>${[...new Set(s.items.map((x) => x.kind))].map((x) => "<option>" + esc(x) + "</option>").join("")}</select>
 <div class=catalog></div>${s.skipped ? "<small>" + s.skipped + " sources could not be indexed.</small>" : ""}</div>
 <div style="min-width:0"><h3></h3><div class=transport><button title="Previous clip">‹</button><select aria-label="Animation" style="flex:1"></select><button title="Next clip">›</button></div>
 <select hidden aria-label="Skin"></select><small role=status></small><canvas width=900 height=650></canvas>
 <div class=transport><button>Pause</button><input type=range aria-label="Timeline" min=0 max=1000 value=0><output></output>
 <select aria-label="Speed">${[0.25, 0.5, 1, 1.5, 2].map((v) => '<option value="' + v + '" ' + (v === 1 ? "selected" : "") + ">" + v + "×</option>").join("")}</select>
 <label><input type=checkbox> Skeleton</label></div></div></section>`;
}
function mountRigs(s) {
  const el = document.getElementById("rigLibrary");
  if (!el || el.dataset.ready || (!s.inline && s !== rigState)) return;
  el.dataset.ready = 1;
  const q = (x) => el.querySelector(x),
    [format, clips, , speed] = el.querySelectorAll("select"),
    [search, slider, bones] = el.querySelectorAll("input");
  const [prev, next, play] = el.querySelectorAll(".transport button"),
    list = q(".catalog"),
    canvas = q("canvas"),
    msg = q("[role=status]");
  const skins = q('[aria-label="Skin"]');
  let serial = 0,
    view,
    t = 0,
    last = 0,
    playing = true,
    rotation = 0;
  function catalog() {
    list.replaceChildren();
    const term = search.value.toLowerCase().trim();
    if (s.inline) {
      const x = s.items[0];
      format.hidden = true;
      search.placeholder = "Filter clips";
      q("strong").textContent = x.clips.length + " animations";
      x.clips.forEach((name, i) => {
        if (!name.toLowerCase().includes(term)) return;
        const b = document.createElement("button");
        b.textContent = name;
        b.setAttribute("aria-current", String(i === s.clip));
        b.onclick = () => {
          clips.value = i;
          change();
        };
        list.append(b);
      });
      if (!list.children.length) list.textContent = "No matching clips";
      return;
    }
    s.items.forEach((x, i) => {
      if (
        (format.value && format.value !== x.kind) ||
        (term &&
          ![x.name, ...x.clips].some((n) => n.toLowerCase().includes(term)))
      )
        return;
      const b = document.createElement("button");
      b.setAttribute("aria-current", String(i === s.selected));
      b.innerHTML =
        (x.poster
          ? '<img loading=lazy width=44 height=48 style="object-fit:contain;width:44px;flex:none" src="' +
            esc(x.poster) +
            '">'
          : "") +
        "<span>" +
        esc(x.name) +
        "<small>" +
        esc(x.kind) +
        " · " +
        x.clips.length +
        " clips</small></span>";
      b.onclick = () => {
        s.skin = undefined;
        s.selected = i;
        s.clip = Math.max(
          0,
          x.clips.findIndex((n) =>
            term ? n.toLowerCase().includes(term) : /idle/i.test(n),
          ),
        );
        select();
      };
      list.append(b);
    });
    if (!list.children.length) list.textContent = "No matches";
  }
  function select() {
    const x = s.items[s.selected];
    q("h3").textContent = x.name + " · " + x.kind;
    clips.replaceChildren(...x.clips.map((n, i) => new Option(n, i)));
    clips.value = s.clip;
    catalog();
    change();
  }
  function pause(v) {
    playing = !v;
    play.textContent = v ? "Play" : "Pause";
  }
  let pending
  async function change() {
    const id = ++serial,
      x = s.items[s.selected];
    s.clip = +clips.value;
    el.closest(".referencePlayer")?.querySelector(".motionConfirm")?.remove()
    if (s.inline) {
      const y = list.scrollTop;
      catalog();
      list.scrollTop = y;
      const current = list.querySelector("[aria-current=true]");
      if (
        current &&
        (current.offsetTop - list.offsetTop < y ||
          current.offsetTop - list.offsetTop + current.offsetHeight >
            y + list.clientHeight)
      )
        list.scrollTop = current.offsetTop - list.offsetTop;
    }
    view?.dispose();
    view = null;
    canvas.style.visibility = "hidden";
    pending?.abort()
    const controller=pending=new AbortController()
    const retry=document.createElement("button")
    retry.textContent="Retry clip"
    retry.onclick=()=>change()
    const started=performance.now()
    let phase="Downloading motion"
    const update=()=>{if(id===serial)msg.replaceChildren(phase+" · "+Math.floor((performance.now()-started)/1000)+"s ",retry)}
    update()
    const tickStatus=setInterval(update,1000)
    const deadline=setTimeout(()=>controller.abort(),45000)
    const stopped=new Promise((_,reject)=>controller.signal.addEventListener("abort",()=>reject(Error("Clip timed out. Retry or choose another clip.")),{once:true}))

    stopped.catch(()=>{})
    try {
      const response=await fetch("rigs",{method:"POST",body:JSON.stringify({key:s.key,id:x.id,clip:s.clip,skin:s.skin}),signal:controller.signal})
      const raw=await response.text()
      if(!response.ok)throw Error(raw)
      const d=JSON.parse(raw)
      if (id !== serial || !el.isConnected) return;
      skins.hidden = !d.skins?.length;
      if (!skins.hidden) {
        skins.replaceChildren(
          ...[...new Set([d.selected || "", ...d.skins])].map(
            (n) => new Option("Skin · " + (n || "Default"), n),
          ),
        );
        skins.onchange = () => {
          s.skin = skins.value || undefined;
          change();
        };
      }
      phase="Loading artwork";update()
      const task=rigView(canvas,d)
      task.then(v=>{if(controller.signal.aborted)v.dispose()},()=>{})
      const v=await Promise.race([task,stopped]);
      if (id !== serial || !el.isConnected) {
        v.dispose();
        return;
      }
      view = v;
      t = v.start;
      rotation = 0;
      pause(false);
      canvas.style.visibility = "";
      bones.disabled = !x.bones;
      msg.textContent = x.bones
        ? x.bones +
          (d.nodes ? " transforms" : " bones") +
          (d.parts ? " · Drag to rotate · Approximate timing" : "")
        : d.estimated
          ? "Original atlas frames · Estimated sequence and timing"
          : d.sprites
            ? "Sprite sequence · Estimated 15 fps · No bones"
            : "Baked mesh · No bones";
    } catch (e) {
      if(id===serial)msg.replaceChildren(controller.signal.aborted?"Clip timed out. ":"Clip unavailable · "+String(e?.message||"Artwork failed to load").slice(0,150)+" ",retry)
    }finally{
      clearTimeout(deadline);clearInterval(tickStatus)
      if(pending===controller)pending=null
    }
  }
  s.captureMotion=()=>{
    if(!view||!el.isConnected)return
    const sheet=Object.assign(document.createElement('canvas'),{width:1280,height:1024})
    const g=sheet.getContext("2d"),samples=[]
    g.fillStyle="#e7ece9";g.fillRect(0,0,1280,1024)
    try{
      for(let i=0;i<16;i++){
        const u=i/15,x=i%4*320,y=Math.floor(i/4)*256
        view.draw(u,false,rotation)
        g.drawImage(canvas,x,y,320,232)
        samples.push(+(view.duration*u).toFixed(4))
        g.fillStyle="#20352b";g.fillRect(x,y+232,320,24)
        g.fillStyle="white";g.font="15px sans-serif"
        g.fillText((i+1)+"   "+samples[i]+"s",x+10,y+250)
      }
      return {sheet:sheet.toDataURL(),index:s.clip,duration:view.duration,samples}
    }finally{view.draw(t,bones.checked&&!bones.disabled,rotation)}
  }
  function tick(now) {
    if (!el.isConnected) {
      pending?.abort();view?.dispose();
      return;
    }
    if (view) {
      if (playing)
        t =
          (t +
            (Math.min(0.1, (now - last) / 1000) * +speed.value) /
              view.duration) %
          1;
      slider.value = t * 1000;
      q("output").textContent =
        (t * view.duration).toFixed(2) + " / " + view.duration.toFixed(2) + "s";
      view.draw(t, bones.checked && !bones.disabled, rotation);
    }
    last = now;
    requestAnimationFrame(tick);
  }
  canvas.onpointerdown = (e) => canvas.setPointerCapture(e.pointerId);
  canvas.onpointermove = (e) => {
    if (canvas.hasPointerCapture(e.pointerId)) rotation += e.movementX * 0.013;
  };
  slider.oninput = () => {
    pause(true);
    t = slider.value / 1000;
  };
  play.onclick = () => pause(playing);
  prev.onclick = next.onclick = (e) => {
    clips.selectedIndex =
      (clips.selectedIndex +
        (e.currentTarget === prev ? -1 : 1) +
        clips.length) %
      clips.length;
    change();
  };
  clips.onchange = change;
  format.onchange = search.oninput = catalog;
  select();
  requestAnimationFrame(tick);
}
function unityFrames(d, textures) {
  function sample(keys, t, fallback) {
    if (!keys?.length) return fallback;
    let i = 0;
    while (i + 1 < keys.length && keys[i + 1][0] <= t) i++;
    const [start, v, x, y, z] = keys[i],
      u = Math.max(0, t - start);
    if (i === keys.length - 1) return v;
    if (x != null) return v + u * (z + u * (y + u * x));
    return v + ((keys[i + 1][1] - v) * u) / (keys[i + 1][0] - start);
  }
  const frames = [],
    count = Math.max(1, Math.min(180, Math.ceil(d.duration * 30)));
  for (let f = 0; f < count; f++) {
    const nodes = d.nodes.map((n) => ({
        ...n,
        pos: { ...n.pos },
        rot: { ...n.rot },
        scale: { ...n.scale },
      })),
      mat = [],
      lines = [],
      layers = [];
    for (const [i, k, curves] of d.bindings) {
      const n = nodes[i],
        key = ["", "pos", "rot", "scale", "euler"][k];
      if (!key) continue;
      const v = (n[key] ||= {});
      curves.forEach((curve, j) => {
        const a = "xyzw"[j];
        v[a] = sample(
          curve,
          (d.duration * f) / count,
          v[a] ?? (k === 3 ? 1 : 0),
        );
      });
    }
    nodes.forEach((n, i) => {
      const { x = 0, y = 0, z = 0, w = 1 } = n.rot || {},
        p = n.pos || {},
        s = n.scale || {};
      const angle = n.euler
        ? n.euler.z
        : (Math.atan2(2 * (w * z + x * y), 1 - 2 * (y * y + z * z)) * 180) /
          Math.PI;
      const parent = mat[n.parent] || new DOMMatrix();
      const m = (mat[i] = parent
        .translate(p.x || 0, p.y || 0)
        .rotate(angle)
        .scale(s.x ?? 1, s.y ?? 1));
      if (n.parent >= 0) lines.push([parent.e, -parent.f, m.e, -m.f]);
    });
    nodes.forEach((n, i) => {
      const m = mat[i];
      if (!n.file) return;
      if (n.skin) {
        const xy = n.skin.verts.flatMap((pt) => {
          let X = 0,
            Y = 0;
          for (const [j, w, x, y] of pt) {
            const b = mat[j];
            X += w * (b.a * x + b.c * y + b.e);
            Y -= w * (b.b * x + b.d * y + b.f);
          }
          return [X, Y];
        });
        layers.push([
          xy,
          n.skin.uv,
          n.skin.tri,
          n.color?.a ?? 1,
          n.file,
          n.order,
        ]);
        return;
      }
      const im = textures[n.file].image;
      const xy = [0, 0, 1, 0, 1, 1, 0, 1].map((_, j, a) => {
        const X = ((a[j & ~1] - n.pivot.x) * im.width * (n.fx ? -1 : 1)) / n.pp,
          Y = ((n.pivot.y - a[j | 1]) * im.height * (n.fy ? -1 : 1)) / n.pp;
        return j % 2 ? -(m.b * X + m.d * Y + m.f) : m.a * X + m.c * Y + m.e;
      });
      layers.push([
        xy,
        [0, 0, 1, 0, 1, 1, 0, 1],
        [0, 1, 2, 0, 2, 3],
        n.color?.a ?? 1,
        n.file,
        n.order,
      ]);
    });
    frames.push([lines, layers.sort((a, b) => a[5] - b[5])]);
  }
  return frames;
}
async function rigView(canvas, d) {
  const T = THREE,
    tex = {},
    loader = new T.TextureLoader(),
    is3 = !!d.parts;
  const files = [
    ...new Set(
      [
        d.file,
        ...(d.atlasFiles || []),
        ...(d.nodes || d.sprites || d.parts || []).map((n) => n.file),
      ].filter(Boolean),
    ),
  ];
  await Promise.all(
    files.map(async (f) => {
      const map = (tex[f] = await loader.loadAsync(f));
      map.flipY = false;
      map.colorSpace = T.SRGBColorSpace;
    }),
  );
  let frames = d.frames;
  if (d.nodes) frames = unityFrames(d, tex);
  if (d.sprites)
    frames = d.sprites.map(({ file, x, y }) => {
      const { width: w, height: h } = tex[file].image;
      return [
        [],
        [
          [
            [x, y, x + w, y, x + w, y + h, x, y + h],
            [0, 0, 1, 0, 1, 1, 0, 1],
            [0, 1, 2, 0, 2, 3],
            1,
            file,
          ],
        ],
      ];
    });
  const box = new T.Box3();
  for (const [, layers] of frames)
    for (const layer of layers) {
      const a = is3 ? layer : layer[0];
      for (let i = 0; i < a.length; i += is3 ? 3 : 2)
        box.expandByPoint(
          new T.Vector3(a[i], is3 ? a[i + 2] : -a[i + 1], is3 ? -a[i + 1] : 0),
        );
    }
  if (box.isEmpty()) {
    Object.values(tex).forEach((x) => x.dispose());
    throw Error("No visible geometry in this pose. Try another clip or skin.");
  }
  const center = box.getCenter(new T.Vector3()),
    size = box.getSize(new T.Vector3());
  const ratio = canvas.clientWidth / canvas.clientHeight;
  const h = Math.max(0.001, size.y, size.x / ratio, size.z / ratio) * 0.63;
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  renderer.setSize(Math.round(700 * ratio), 700, false);
  const camera = new T.OrthographicCamera(
    -h * ratio,
    h * ratio,
    h,
    -h,
    0.01,
    h * 30 + 10,
  );
  camera.position.z = h * 10 + 1;
  const scene = new T.Scene(),
    group = new T.Group(),
    world = new T.Group();
  group.position.copy(center).negate();
  world.add(group);
  scene.add(world);
  const light = new T.DirectionalLight(0xffffff, 2);
  light.position.set(-3, 5, 4);
  scene.add(light, new T.AmbientLight(0xffffff, 1.9));
  const meshes = [],
    line = new T.LineSegments(
      new T.BufferGeometry(),
      new T.LineBasicMaterial({
        color: 0xe22f72,
        depthTest: false,
        transparent: true,
      }),
    );
  line.renderOrder = 10000;
  group.add(line);
  let last = "";
  function coords(a) {
    const result = [];
    for (let j = 0; j < a.length; j += is3 ? 3 : 2)
      result.push(a[j], is3 ? a[j + 2] : -a[j + 1], is3 ? -a[j + 1] : 0);
    return new T.Float32BufferAttribute(result, 3);
  }
  return {
    start:
      Math.max(
        0,
        frames.findIndex((f) => f[1].length),
      ) / frames.length,
    duration: d.duration || 1,
    dispose() {
      for (const x of [...meshes, line]) {
        x.geometry.dispose();
        x.material.dispose();
      }
      Object.values(tex).forEach((t) => t.dispose());
      renderer.dispose();
    },
    draw(t, bones, angle) {
      const index = Math.min(frames.length - 1, Math.floor(t * frames.length)),
        key = [index, bones, angle].join();
      if (key === last) return;
      last = key;
      const [lines, layers] = frames[index];
      world.rotation.y = is3 ? angle : 0;
      meshes.forEach((m) => (m.visible = false));
      layers.forEach((a, i) => {
        const [v, uv, tri, alpha, file] = is3
          ? [a, d.parts[i].uv, d.parts[i].tri, 1, d.parts[i].file]
          : a;
        let m = meshes[i];
        if (!m) {
          const Material = is3 ? T.MeshLambertMaterial : T.MeshBasicMaterial;
          m = meshes[i] = new T.Mesh(
            new T.BufferGeometry(),
            new Material({
              side: T.DoubleSide,
              transparent: !is3,
              depthTest: is3,
              depthWrite: is3,
              alphaTest: 0.01,
            }),
          );
          m.renderOrder = i;
          m.frustumCulled = false;
          group.add(m);
        }
        m.visible = true;
        m.material.map = tex[file || d.file];
        m.material.opacity = alpha?.value ?? alpha ?? 1;
        m.geometry.dispose();
        m.geometry = new T.BufferGeometry();
        m.geometry.setAttribute("position", coords(v));
        m.geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
        m.geometry.setIndex(tri);
        if (is3) m.geometry.computeVertexNormals();
      });
      line.visible = bones;
      if (bones) {
        line.geometry.dispose();
        line.geometry = new T.BufferGeometry();
        line.geometry.setAttribute("position", coords(lines.flat()));
      }
      renderer.render(scene, camera);
    },
  };
}
