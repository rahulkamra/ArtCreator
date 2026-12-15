// Static preview of Unity's text-serialized UI subset. No general YAML evaluation,
// prefab code, project settings, external URLs or handlers are loaded.
window.renderPrefabs = async function renderPrefabs(files) {
  const list = Array.from(files),
    prefabs = list.filter((f) => /\.prefab$/i.test(f.name));
  if (!prefabs.length)
    throw Error(
      "Choose a text-format Unity .prefab and its image files with .meta files.",
    );
  if (prefabs.length > 100) throw Error("Choose up to 100 prefabs at a time.");
  const key = (f) =>
    (f.webkitRelativePath || f.name).replaceAll("\\", "/").toLowerCase();
  const textures = new Map(
    list.filter((f) => /\.(png|jpe?g)$/i.test(f.name)).map((f) => [key(f), f]),
  );
  const byGuid = new Map();
  for (const file of list.filter((f) => /\.(png|jpe?g)\.meta$/i.test(f.name))) {
    const tex = textures.get(key(file).slice(0, -5));
    if (!tex || file.size > 8e6) continue;
    const meta = await file.text(),
      guid = meta.match(/^guid:\s*([a-f0-9]{32})/im)?.[1];
    if (guid)
      byGuid.set(guid.toLowerCase(), {
        tex,
        sheet: /^\s*spriteMode: 2\s*$/m.test(meta),
      });
  }
  const num = (value, fallback = 0) =>
    Number.isFinite(parseFloat(value)) ? parseFloat(value) : fallback;
  const id = (v) => v?.match(/fileID:\s*(-?\d+)/)?.[1] || "0";
  const fields = (s) =>
    Object.fromEntries(
      [...String(s || "").matchAll(/(\w+):\s*([-+.\deE]+)/g)].map((m) => [
        m[1],
        num(m[2]),
      ]),
    );
  function string(v = "") {
    if (v.startsWith('"')) {
      try {
        return JSON.parse(v);
      } catch {}
    }
    return v
      .replace(/^'(.*)'$/, "$1")
      .replaceAll("''", "'")
      .replace(/<[^>]{1,80}>/g, "");
  }
  function parse(text) {
    const nodes = new Map(),
      components = new Map();
    for (const part of text.replaceAll("\r", "").split(/^--- !u!/m)) {
      const header = part.match(/^(\d+) &(-?\d+)/);
      if (!header) continue;
      const n = { kind: +header[1], id: header[2], children: [] };
      for (const m of part.matchAll(/^  (m_\w+): *(.*)$/gm)) n[m[1]] = m[2];
      for (const m of part.matchAll(/^    (m_FontSize|m_Alignment): *(\d+)$/gm))
        n[m[1]] ??= m[2];
      const children = part.match(/^  m_Children: *\n((?:  - .*(?:\n|$))+)/m);
      if (children) n.children = children[1].trim().split("\n").map(id);
      nodes.set(n.id, n);
      if (n.m_GameObject) {
        const k = id(n.m_GameObject);
        if (!components.has(k)) components.set(k, []);
        components.get(k).push(n);
      }
    }
    return { nodes, components };
  }
  const output = [],
    skipped = [];
  for (const file of prefabs) {
    if (file.size > 16000000) {
      skipped.push(file.name + " exceeds 16 MB.");
      continue;
    }
    const { nodes, components } = parse(await file.text());
    const rects = [...nodes.values()].filter((n) => n.kind === 224);
    if (!rects.length) {
      skipped.push(file.name + " has no readable RectTransform.");
      continue;
    }
    const warnings = new Set(),
      warn = (s) => {
        if (warnings.size < 40) warnings.add(s);
        else warnings.add("Further warnings omitted.");
      };
    const roots = rects.filter((n) => nodes.get(id(n.m_Father))?.kind !== 224);
    const root = roots[0];
    if (!root) {
      skipped.push(file.name + " has no root RectTransform.");
      continue;
    }
    const byParent = new Map();
    for (const rect of rects) {
      const k = id(rect.m_Father);
      if (!byParent.has(k)) byParent.set(k, []);
      byParent.get(k).push(rect.id);
    }
    const scaler = [...nodes.values()].find((n) => n.m_ReferenceResolution);
    const fixed = fields(root.m_SizeDelta),
      reference = fields(scaler?.m_ReferenceResolution);
    const sized = fixed.x > 0 && fixed.y > 0;
    const rw = reference.x > 0 ? reference.x : sized ? fixed.x : 1920;
    const rh = reference.y > 0 ? reference.y : sized ? fixed.y : 1080;
    if (!sized && !scaler)
      warn("No reference resolution. Assumed a 1920 × 1080 canvas.");
    const scale = Math.min(
      1,
      4096 / Math.max(rw, rh),
      Math.sqrt(8000000 / (rw * rh)),
    );
    if (scale < 1) warn("Large canvas downscaled for preview.");
    const canvas = document.createElement("canvas");
    const width = (canvas.width = Math.max(1, Math.round(rw * scale))),
      height = (canvas.height = Math.max(1, Math.round(rh * scale)));
    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);
    const visited = new Set();
    if ([...nodes.values()].some((n) => n.kind === 1001))
      warn("Nested prefab overrides are not expanded.");
    const bitmapCache = new Map();
    function placeholder(label, w, h) {
      ctx.save();
      ctx.fillStyle = "#93b7d838";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#43739b";
      ctx.setLineDash([5, 3]);
      ctx.strokeRect(0, 0, w, h);
      if (w > 24 && h > 12) {
        ctx.font = Math.min(16, h * 0.65) + "px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#315877";
        ctx.fillText(label, w / 2, h / 2, w - 8);
      }
      ctx.restore();
    }
    async function graphic(c, label, w, h) {
      const source = c.m_Sprite || c.m_Texture;
      const color = fields(c.m_fontColor || c.m_Color);
      const rgb = ["r", "g", "b"].map((k) =>
        Math.round(255 * Math.max(0, Math.min(1, color[k] ?? 1))),
      );
      ctx.fillStyle = "rgb(" + rgb.join(",") + ")";
      ctx.globalAlpha *= Math.min(1, Math.max(0, color.a ?? 1));
      if (c.m_Text !== undefined || c.m_text !== undefined) {
        const text = string(c.m_Text ?? c.m_text).slice(0, 4096);
        if (!text || text.startsWith("{fileID:")) return;
        warn("Text uses a fallback font and approximate alignment.");
        const size = Math.min(
          h,
          Math.max(
            1,
            num(
              c.m_fontSize || c.m_FontSize || c.m_PointSize,
              Math.min(32, h * 0.65),
            ),
          ),
        );
        ctx.font = size + "px sans-serif";
        const align = num(c.m_Alignment, 4) % 3;
        ctx.textAlign = ["left", "center", "right"][align] || "center";
        ctx.textBaseline = "middle";
        const lines = text.split("\n");
        lines.forEach((line, i) =>
          ctx.fillText(
            line,
            (w * align) / 2,
            h / 2 + (i - (lines.length - 1) / 2) * size * 1.1,
            w,
          ),
        );
      } else if (source) {
        if (id(source) === "0") {
          ctx.fillRect(0, 0, w, h);
          return;
        }
        const guid = source
          .match(/guid:\s*([a-f0-9]{32})/i)?.[1]
          ?.toLowerCase();
        const item = byGuid.get(guid);
        if (!item || item.sheet) {
          warn(
            (item ? "Sprite sheet unsupported: " : "Missing image or .meta: ") +
              label,
          );
          placeholder(label, w, h);
          return;
        }
        try {
          if (!bitmapCache.has(guid)) {
            const bitmap = await createImageBitmap(item.tex);
            if (bitmapCache.size >= 20) {
              const first = bitmapCache.keys().next().value;
              bitmapCache.get(first).close();
              bitmapCache.delete(first);
            }
            bitmapCache.set(guid, bitmap);
          }
          const img = bitmapCache.get(guid);
          const ratio = Math.min(w / img.width, h / img.height),
            fit = c.m_PreserveAspect === "1";
          const dw = fit ? img.width * ratio : w,
            dh = fit ? img.height * ratio : h;
          ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
          if (num(c.m_Type) !== 0 || rgb.some((v) => v !== 255))
            warn("Tint, nine-slice and fill modes are approximated.");
        } catch {
          warn("Unreadable image: " + label);
          placeholder(label, w, h);
        }
      }
    }
    async function paint(rect, pw, ph, depth = 0) {
      if (!rect || rect.kind !== 224 || visited.has(rect.id) || depth > 100) {
        warn("Incomplete hierarchy.");
        return;
      }
      visited.add(rect.id);
      const go = id(rect.m_GameObject),
        obj = nodes.get(go);
      if (obj?.m_IsActive === "0") return;
      const pivot = { x: 0.5, y: 0.5, ...fields(rect.m_Pivot) };
      const min = { x: 0.5, y: 0.5, ...fields(rect.m_AnchorMin) },
        max = { ...min, ...fields(rect.m_AnchorMax) };
      const delta = fields(rect.m_SizeDelta),
        pos = fields(rect.m_AnchoredPosition);
      const w = depth ? pw * (max.x - min.x) + (delta.x || 0) : pw;
      const h = depth ? ph * (max.y - min.y) + (delta.y || 0) : ph;
      const x = depth
        ? pw * min.x + pw * (max.x - min.x) * pivot.x + (pos.x || 0)
        : w * pivot.x;
      const y = depth
        ? ph * (1 - min.y) - ph * (max.y - min.y) * pivot.y - (pos.y || 0)
        : h * (1 - pivot.y);
      const rot = fields(rect.m_LocalRotation),
        s = fields(rect.m_LocalScale);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-2 * Math.atan2(rot.z || 0, rot.w ?? 1));
      ctx.scale(s.x ?? 1, s.y ?? 1);
      ctx.translate(-w * pivot.x, -h * (1 - pivot.y));
      const parts = (components.get(go) || []).filter(
        (c) => c.m_Enabled !== "0",
      );
      for (const c of parts)
        if (c.kind === 225) ctx.globalAlpha *= num(c.m_Alpha, 1);
      for (const c of parts) {
        if (
          c.m_Spacing !== undefined ||
          c.m_ChildAlignment !== undefined ||
          c.m_GridSize
        )
          warn("Layout components use saved RectTransform positions.");
        if (
          w > 0 &&
          h > 0 &&
          (c.m_Sprite ||
            c.m_Texture ||
            c.m_Text !== undefined ||
            c.m_text !== undefined)
        ) {
          ctx.save();
          await graphic(c, string(obj?.m_Name) || "Missing artwork", w, h);
          ctx.restore();
        }
      }
      for (const k of new Set([
        ...rect.children,
        ...(byParent.get(rect.id) || []),
      ]))
        await paint(nodes.get(k), w, h, depth + 1);
      ctx.restore();
    }
    try {
      for (const r of roots) await paint(r, rw, rh);
      const blob = await new Promise((resolve) =>
        canvas.toBlob(resolve, "image/png"),
      );
      if (!blob) throw Error("Cannot export " + file.name);
      output.push({
        name: file.name.replace(/\.prefab$/i, ""),
        blob,
        width,
        height,
        warnings: [...warnings],
      });
    } finally {
      for (const image of bitmapCache.values()) image.close();
      canvas.width = canvas.height = 1;
    }
  }
  if (!output.length)
    throw Error(
      "No renderable UI. Export text-mode Unity prefabs under 16 MB with a root RectTransform.",
    );
  if (skipped.length)
    output[0].warnings.push(
      "Skipped " +
        skipped.length +
        " prefabs. " +
        skipped.slice(0, 3).join(" "),
    );
  return output;
};
