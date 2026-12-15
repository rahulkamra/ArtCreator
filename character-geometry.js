const sharp = require("sharp");
const pct = (n, d) => Math.round((100 * n) / d);
const color = (rgb) =>
  "#" + rgb.map((x) => x.toString(16).padStart(2, "0")).join("");
function contour(data, w, h, bg, height, left, top, width, landmarks) {
  const groups = new Map();
  if (height < 40) return null;
  const widths = [],
    colors = new Map();
  let rays = 0;
  const light = (i) =>
    0.299 * data[i * 3] + 0.587 * data[i * 3 + 1] + 0.114 * data[i * 3 + 2];
  function scan(start, step, length) {
    let n = 0;
    while (n < length && bg[start + n * step]) n++;
    if (n === length) return;
    rays++;
    const first = start + n * step;
    let j = 0;
    while (
      j < 2 &&
      n + j + 1 < length &&
      light(first + (j + 1) * step) < light(first + j * step) - 10
    )
      j++;
    const edge = first + j * step,
      base = light(edge);
    const x = (100 * ((first % w) - left)) / width,
      y = (100 * (Math.floor(first / w) - top)) / height;
    const parts = landmarks.filter(
      ({ box: [l, t, r, b] }) =>
        x >= l - 2 && x <= r + 2 && y >= t - 2 && y <= b + 2,
    );
    if (parts.length === 1 && base < 180) {
      const name = parts[0].part;
      if (!groups.has(name)) groups.set(name, []);
      groups.get(name).push([0, 1, 2].map((c) => data[edge * 3 + c]));
    }
    if (base > 155) return;
    for (let k = j + 1; k < height * 0.09 && n + k < length; k++) {
      const i = first + k * step;
      if (bg[i]) break;
      if (light(i) > base + 40) {
        widths.push(k - j + Math.max(0, j - 0.5));
        const hex = color([0, 1, 2].map((c) => data[edge * 3 + c]));
        colors.set(hex, (colors.get(hex) || 0) + 1);
        break;
      }
    }
  }
  for (let y = 0; y < h; y++) {
    scan(y * w, 1, w);
    scan(y * w + w - 1, -1, w);
  }
  for (let x = 0; x < w; x++) {
    scan(x, w, h);
    scan(x + (h - 1) * w, -w, h);
  }
  if (widths.length < rays * 0.35) return null;
  widths.sort((a, b) => a - b);
  const exposedEdges = {};
  for (const [part, rgbs] of groups)
    if (rgbs.length >= 12)
      exposedEdges[part] = color(
        [0, 1, 2].map(
          (c) =>
            rgbs.map((rgb) => rgb[c]).sort((a, b) => a - b)[
              Math.floor(rgbs.length / 2)
            ],
        ),
      );
  return {
    exposedEdges,
    outerWidthPctHeight: +(
      (100 * widths[Math.floor(widths.length * 0.35)]) /
      height
    ).toFixed(2),
    edgeSamples: [...colors]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map((x) => x[0]),
  };
}

function segment(data, w, h, landmarks = []) {
  const bg = new Uint8Array(w * h),
    queue = [];
  const similar = (n) =>
    Math.max(...[0, 1, 2].map((i) => Math.abs(data[3 * n + i] - data[i]))) <=
    28;
  function visit(n) {
    if (bg[n] || !similar(n)) return;
    bg[n] = 1;
    queue.push(n);
  }
  for (let x = 0; x < w; x++) {
    visit(x);
    visit((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    visit(y * w);
    visit(y * w + w - 1);
  }
  for (let i = 0; i < queue.length; i++) {
    let n = queue[i];
    if (n % w) visit(n - 1);
    if (n % w < w - 1) visit(n + 1);
    if (n >= w) visit(n - w);
    if (n < w * h - w) visit(n + w);
  }
  let left = w,
    top = h,
    right = -1,
    bottom = -1,
    count = 0;
  for (let i = 0; i < w * h; i++)
    if (!bg[i]) {
      let x = i % w,
        y = Math.floor(i / w);
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
      count++;
    }
  const width = right - left + 1,
    height = bottom - top + 1;
  if (
    width < 8 ||
    height < 8 ||
    count < width * height * 0.1 ||
    count > w * h * 0.95 ||
    ![w - 1, w * h - 1, w * (h - 1)].every((i) => bg[i])
  )
    return null;
  const rows = Array.from({ length: 10 }, () => ({
    left: width,
    right: -1,
    count: 0,
  }));
  const buckets = new Map();
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = (top + y) * w + left + x;
      if (bg[i]) continue;
      const row = rows[Math.floor((y * 10) / height)];
      row.left = Math.min(row.left, x);
      row.right = Math.max(row.right, x);
      row.count++;
      const r = data[3 * i],
        g = data[3 * i + 1],
        b = data[3 * i + 2],
        id = (r >> 4) * 256 + (g >> 4) * 16 + (b >> 4);
      let v = buckets.get(id);
      if (!v) {
        v = { rgb: [r, g, b], n: 0, x: 0, y: 0 };
        buckets.set(id, v);
      }
      v.n++;
      v.x += x;
      v.y += y;
    }
  const colors = [];
  for (const b of [...buckets.values()].sort((a, b) => b.n - a.n)) {
    let c = colors.find(
      (v) => Math.hypot(...v.rgb.map((n, i) => n - b.rgb[i])) < 42,
    );
    if (c) {
      c.n += b.n;
      c.x += b.x;
      c.y += b.y;
    } else if (colors.length < 12) colors.push({ ...b });
  }
  const palette = colors
    .sort((a, b) => b.n - a.n)
    .slice(0, 7)
    .filter((b) => b.n / count >= 0.015)
    .map((b) => ({
      hex: color(b.rgb),
      share: pct(b.n, count),
      center: [pct(b.x / b.n, width), pct(b.y / b.n, height)],
    }));
  const mask = Buffer.alloc((128 * 128) / 8),
    side = Math.max(width, height);
  for (let i = 0; i < 128 * 128; i++) {
    const x = Math.round(
        (left + right) / 2 + (((i % 128) - 63.5) * side) / 128,
      ),
      y = Math.round(
        (top + bottom) / 2 + ((Math.floor(i / 128) - 63.5) * side) / 128,
      );
    if (x >= 0 && x < w && y >= 0 && y < h && !bg[y * w + x])
      mask[i >> 3] |= 1 << (i & 7);
  }
  return {
    aspect: +(width / height).toFixed(3),
    fill: pct(count, width * height),
    bounds: [pct(left, w), pct(top, h), pct(right + 1, w), pct(bottom + 1, h)],
    bands: rows.map((r) =>
      r.count
        ? [
            pct(r.left, width),
            pct(r.right + 1, width),
            pct(r.count * 10, width * height),
          ]
        : null,
    ),
    contour: contour(data, w, h, bg, height, left, top, width, landmarks),
    palette,
    mask: mask.toString("base64"),
  };
}
async function geometry(file, landmarks) {
  const { data, info } = await sharp(file)
    .resize(400, 400, { fit: "inside", withoutEnlargement: true })
    .flatten({ background: "white" })
    .removeAlpha()
    .toColourspace("srgb")
    .raw()
    .toBuffer({ resolveWithObject: true });
  return segment(data, info.width, info.height, landmarks);
}
function overlap(a, b) {
  if (!a?.mask || !b?.mask) return null;
  const x = Buffer.from(a.mask, "base64"),
    y = Buffer.from(b.mask, "base64");
  let both = 0,
    total = 0;
  for (let i = 0; i < x.length; i++)
    for (let j = 1; j < 256; j *= 2) {
      if (x[i] & y[i] & j) both++;
      if ((x[i] | y[i]) & j) total++;
    }
  return total ? pct(both, total) : null;
}
function describe(m) {
  if (!m?.mask) return;
  const { mask, ...fields } = m;
  return {
    units:
      "Bounding box on original canvas in percent [left,top,right,bottom]. Other positions relative to tight silhouette, origin upper left. Aspect=width/height. Ten equal bands from top to bottom: [left edge %,right edge %,filled %]. Palette: sampled RGB, approximate area % and center [x%,y%]. Do not draw grids, labels or swatches.",
    ...fields,
  };
}
module.exports = { geometry, segment, overlap, describe };
