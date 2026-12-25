// Generated artwork: every printed, etched or routed surface of the phone. Tiled textures use millimetre UVs
// (repeat = 1 / tile size). Everything is drawn once and cached.
import * as THREE from 'three';

const cache = new Map();
const memo = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };
const FONT = '"Inter Variable", Inter, "Helvetica Neue", system-ui, sans-serif';

export function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function canvasTexture(w, h, paint, { srgb = true, tile = 0 } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (tile) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / tile, 1 / tile); }
  return t;
}

// ── Normal maps (data textures: no DOM needed) ───────────────────────────
function heightToNormal(h, size, amp, tile) {
  const at = (x, y) => h[((y + size) % size) * size + ((x + size) % size)];
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) * amp, dy = (at(x, y + 1) - at(x, y - 1)) * amp, l = Math.hypot(dx, dy, 1), o = (y * size + x) * 4;
    data[o] = (-dx / l * 0.5 + 0.5) * 255; data[o + 1] = (-dy / l * 0.5 + 0.5) * 255; data[o + 2] = (0.5 / l + 0.5) * 255; data[o + 3] = 255;
  }
  const t = new THREE.DataTexture(data, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8;
  t.repeat.set(1 / tile, 1 / tile);
  t.needsUpdate = true;
  return t;
}
function blurWrap(h, size, rx, ry) {
  const o = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let s = 0;
    for (let j = -ry; j <= ry; j++) for (let i = -rx; i <= rx; i++) s += h[((y + j + size) % size) * size + ((x + i + size) % size)];
    o[y * size + x] = s / ((2 * rx + 1) * (2 * ry + 1));
  }
  return o;
}
/** Bead-blasted metal, frosted glass, cast magnesium: isotropic grain. */
export const grainNormal = (tile, { size = 256, amp = 2.2, blur = 1, seed = 5 } = {}) => memo(`grain${tile}|${size}|${amp}|${blur}|${seed}`, () =>
  heightToNormal(blurWrap(Float32Array.from({ length: size * size }, rng(seed)), size, blur, blur), size, amp * blur, tile));
/** Brushed or rolled sheet metal: long streaks along one direction. */
export const brushedNormal = (tile, { size = 256, amp = 3, seed = 9 } = {}) => memo(`brush${tile}|${amp}|${seed}`, () =>
  heightToNormal(blurWrap(Float32Array.from({ length: size * size }, rng(seed)), size, 24, 0), size, amp, tile));
/** Regular round dimples (vapour-chamber pillars, foam cells). */
export const dimpleNormal = (tile, radius = 0.3, amp = 14) => memo(`dimple${tile}|${radius}|${amp}`, () => {
  const size = 128, h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const d = Math.hypot(x / size - 0.5, y / size - 0.5) / radius;
    h[y * size + x] = d < 1 ? -0.5 - 0.5 * Math.cos(d * Math.PI) : 0;
  }
  return heightToNormal(h, size, amp, tile);
});

// ── Circuit boards: black solder mask over routed copper (32 mm tile) ─────
/** Parallel copy of a polyline (mitred), used for buses of traces. */
function offsetLine(pts, d) {
  return pts.map(([x, y], i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], p = pts[i];
    const u1 = Math.atan2(p[1] - a[1], p[0] - a[0]), u2 = Math.atan2(b[1] - p[1], b[0] - p[0]);
    const s = i === 0 ? u2 : u1, e = i === pts.length - 1 ? u1 : u2, m = (s + Math.atan2(Math.sin(e - s), Math.cos(e - s)) / 2) + Math.PI / 2;
    const k = d / Math.max(0.4, Math.cos((Math.atan2(Math.sin(e - s), Math.cos(e - s))) / 2));
    return [x + Math.cos(m) * k, y + Math.sin(m) * k];
  });
}
function pcbArt() {
  return memo('pcbArt', () => {
    const r = rng(77), W = 2048, buses = [], vias = [], pads = [], text = [], pours = [];
    for (let i = 0; i < 26; i++) pours.push([r() * W, r() * W, 120 + r() * 520, 90 + r() * 380]);
    for (let i = 0; i < 120; i++) {
      let a = Math.floor(r() * 4) * Math.PI / 2, x = r() * W, y = r() * W;
      const pts = [[x, y]], n = 2 + Math.floor(r() * 4), lanes = r() > 0.6 ? 4 + Math.floor(r() * 9) : 1 + Math.floor(r() * 3);
      for (let k = 0; k < n; k++) {
        const len = 90 + r() * 420;
        x += Math.cos(a) * len; y += Math.sin(a) * len; pts.push([x, y]);
        a += (r() > 0.5 ? 1 : -1) * Math.PI / 4;
      }
      const pitch = 11 + r() * 5, lw = 4.5 + (lanes < 3 ? r() * 9 : 0);
      for (let l = 0; l < lanes; l++) {
        const line = offsetLine(pts, (l - lanes / 2) * pitch);
        buses.push([line, lw]);
        vias.push([...line[0], 5.5], [...line[line.length - 1], 5.5]);
      }
    }
    for (let i = 0; i < 900; i++) vias.push([r() * W, r() * W, 4.5 + r() * 2]);           // stitching vias
    for (let i = 0; i < 46; i++) pads.push([r() * W, r() * W, 13 + r() * 14, r() > 0.45]);  // gold test points
    for (let i = 0; i < 70; i++) text.push([r() * W, r() * W, 'CRULTD'[Math.floor(r() * 6)] + Math.floor(1000 + r() * 8999), r() > 0.5]);
    return { W, buses, vias, pads, text, pours };
  });
}
function pcbPaint(g, w, c) {
  const { W, buses, vias, pads, text, pours } = pcbArt(), k = w / W;
  g.fillStyle = c.base; g.fillRect(0, 0, w, w);
  g.scale(k, k);
  const wrap = (fn) => { for (const dx of [-W, 0, W]) for (const dy of [-W, 0, W]) { g.save(); g.translate(dx, dy); fn(); g.restore(); } };
  wrap(() => {
    g.fillStyle = c.pour; pours.forEach(([x, y, ww, hh]) => { g.beginPath(); g.roundRect(x, y, ww, hh, 14); g.fill(); });
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [style, extra] of [[c.gap, 7], [c.trace, 0]]) {
      g.strokeStyle = style;
      buses.forEach(([pts, lw]) => { g.lineWidth = lw + extra; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); });
    }
    vias.forEach(([x, y, rad]) => { g.fillStyle = c.via; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill(); g.fillStyle = c.hole; g.beginPath(); g.arc(x, y, rad * 0.45, 0, 7); g.fill(); });
    pads.forEach(([x, y, rad, round]) => { g.fillStyle = c.pad; g.beginPath(); if (round) g.arc(x, y, rad, 0, 7); else g.roundRect(x - rad, y - rad * 0.6, rad * 2, rad * 1.2, 3); g.fill(); });
    if (c.text) {
      g.fillStyle = c.text; g.font = `500 21px ${FONT}`;
      text.forEach(([x, y, t, v]) => { g.save(); g.translate(x, y); if (v) g.rotate(-Math.PI / 2); g.fillText(t, 0, 0); g.restore(); });
    }
  });
}
export const pcbColor = () => memo('pcbColor', () => canvasTexture(2048, 2048, (g, w) => pcbPaint(g, w, {
  base: '#0b1216', pour: '#101b20', gap: '#0a1013', trace: '#19292f', via: '#26373c', hole: '#07090a', pad: '#d9b066', text: 'rgba(214,222,224,0.62)',
}), { tile: 32 }));
/** Green channel = roughness, blue channel = metalness (glTF convention). */
export const pcbSurface = () => memo('pcbSurface', () => canvasTexture(1024, 1024, (g, w) => pcbPaint(g, w, {
  base: 'rgb(0,118,0)', pour: 'rgb(0,104,0)', gap: 'rgb(0,125,0)', trace: 'rgb(0,96,20)', via: 'rgb(0,110,40)', hole: 'rgb(0,220,0)', pad: 'rgb(0,64,255)', text: 'rgb(0,160,0)',
}), { srgb: false, tile: 32 }));
export const pcbNormal = () => memo('pcbNormal', () => {
  // cheap relief: traces raised under the mask
  const t = canvasTexture(1024, 1024, (g, w) => pcbPaint(g, w, { base: '#666', pour: '#808080', gap: '#5a5a5a', trace: '#a8a8a8', via: '#b8b8b8', hole: '#222', pad: '#c8c8c8' }), { srgb: false, tile: 32 });
  return t; // used as a bump map
});

// ── Flexible circuits: traces run along the ribbon (4 mm tile) ───────────
const flexPaint = (base, trace, edge) => (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 16; i++) { g.fillStyle = i % 5 === 4 ? edge : trace; g.fillRect(0, (i + 0.3) * h / 16, w, h / 16 * (i % 5 === 4 ? 0.7 : 0.42)); }
};
export const flexBlack = () => memo('flexBlack', () => canvasTexture(64, 256, flexPaint('#101113', '#191b1e', '#1f2125'), { tile: 4 }));
export const flexAmber = () => memo('flexAmber', () => canvasTexture(64, 256, flexPaint('#8a4a16', '#b8702c', '#c98338'), { tile: 4 }));

// ── Meshes and foams ─────────────────────────────────────────────────────
/** Woven acoustic mesh (0.5 mm tile). */
export const meshColor = () => memo('mesh', () => canvasTexture(64, 64, (g, w) => {
  g.fillStyle = '#030303'; g.fillRect(0, 0, w, w);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#2b2d31' : '#1b1c1f'; g.fillRect(i * 16 + 2, j * 16 + 2, 12, 12); }
}, { tile: 0.5 }));

// ── Data matrix (decorative) ─────────────────────────────────────────────
function dataMatrix(g, x, y, s, n, seed) {
  const r = rng(seed), q = s / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++)
    if (i === 0 || j === n - 1 || (j === 0 && i % 2 === 0) || (i === n - 1 && j % 2) || (i > 0 && j > 0 && i < n - 1 && j < n - 1 && r() > 0.5)) g.fillRect(x + i * q, y + j * q, q + 0.4, q + 0.4);
}

// ── Chip packages: laser-marked mould compound ───────────────────────────
/** lines: [[text, size ratio], …]; the first is the brand/part name. */
export function chipTexture(lines, { bg = '#17181a', fg = '#9ba0a6', w = 768, h = 768, seed = 1, code = true, center = false } = {}) {
  return memo(JSON.stringify(['chip', lines, bg, fg, w, h, code, center]), () => canvasTexture(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    const r = rng(seed * 31 + lines.length + (lines[0]?.[0].length || 0) * 7);
    for (let i = 0; i < 5200; i++) { const v = r(); g.fillStyle = v > 0.5 ? 'rgba(255,255,255,0.028)' : 'rgba(0,0,0,0.12)'; g.fillRect(r() * w, r() * h, 2 + r() * 2, 2 + r() * 2); }
    g.fillStyle = fg; g.textBaseline = 'middle';
    const m = Math.min(w, h) * 0.1, total = lines.reduce((a, [, s]) => a + s, 0);
    let y = h / 2 - (total * h) / 2 + (lines[0]?.[1] * h) / 2 - (code && h >= w * 0.7 ? h * 0.05 : 0);
    g.textAlign = center ? 'center' : 'left';
    lines.forEach(([t, s], i) => {
      let px = s * h * 0.74;
      g.font = `${i ? 500 : 650} ${px}px ${FONT}`;
      const wide = g.measureText(t).width;
      if (wide > w - 2 * m) { px *= (w - 2 * m) / wide; g.font = `${i ? 500 : 650} ${px}px ${FONT}`; }
      g.fillText(t, center ? w / 2 : m, y);
      y += s * h;
    });
    g.beginPath(); g.arc(m * 0.85, h - m * 0.85, m * 0.26, 0, 7); g.globalAlpha = 0.6; g.fill(); g.globalAlpha = 1; // pin 1
    if (code && h >= w * 0.7) dataMatrix(g, w - m - w * 0.15, h - m - w * 0.15, w * 0.15, 12, 5 + lines.length * 3 + Math.round(lines[0][1] * 100));
  }));
}

// ── Etched / printed marks: white on black alpha maps ────────────────────
/** items: [{ t, x, y, s, w (weight), a (align) }] in millimetres from the centre, on a w × h mm decal. */
export function markTexture(key, wmm, hmm, items, { codes = [], lines = [], px = 48 } = {}) {
  return memo(`mark-${key}`, () => {
    const t = canvasTexture(Math.round(wmm * px), Math.round(hmm * px), (g, w, h) => {
      g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#fff'; g.textBaseline = 'middle';
      items.forEach(({ t: txt, x = 0, y = 0, s = 1, w: wt = 500, a = 'left', sp = 0 }) => {
        g.font = `${wt} ${s * px}px ${FONT}`; g.textAlign = a;
        if ('letterSpacing' in g) g.letterSpacing = `${sp * px}px`;
        g.fillText(txt, w / 2 + x * px, h / 2 - y * px);
      });
      codes.forEach(([x, y, s, seed]) => dataMatrix(g, w / 2 + x * px, h / 2 - y * px, s * px, 16, seed));
      lines.forEach(([x, y, ww, hh]) => g.fillRect(w / 2 + x * px, h / 2 - y * px, ww * px, hh * px));
    }, { srgb: false });
    return t;
  });
}

// ── Lock screen (tOS) ────────────────────────────────────────────────────
export function screenTexture() {
  return memo('screen', () => {
    const W = 1216, H = 2640;
    let img = null;
    const paint = (g) => {
      g.clearRect(0, 0, W, H);
      g.save();
      if (img) g.drawImage(img, 0, 0, W, H);
      else { const d = g.createLinearGradient(0, 0, W * 0.4, H); d.addColorStop(0, '#02040c'); d.addColorStop(0.55, '#101a55'); d.addColorStop(1, '#8a4a9a'); g.fillStyle = d; g.fillRect(0, 0, W, H); }
      g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
      // status bar
      g.font = `600 44px ${FONT}`; g.textAlign = 'left'; g.fillText('10:08', 92, 112);
      for (let i = 0; i < 4; i++) { g.beginPath(); g.roundRect(W - 306 + i * 15, 112 - 12 - i * 7, 10, 12 + i * 7, 3); g.fill(); }
      g.textAlign = 'right'; g.font = `600 38px ${FONT}`; g.fillText('5G', W - 172, 111);
      g.globalAlpha = 0.45; g.lineWidth = 3; g.strokeStyle = '#fff'; g.beginPath(); g.roundRect(W - 156, 79, 62, 31, 10); g.stroke(); g.globalAlpha = 1;
      g.beginPath(); g.roundRect(W - 151, 84, 45, 21, 6); g.fill(); g.beginPath(); g.roundRect(W - 90, 89, 5, 12, 2.5); g.fill();
      // date and clock
      g.textAlign = 'center';
      g.globalAlpha = 0.82; g.font = `500 54px ${FONT}`; g.fillText('Friday, December 18', W / 2, 396);
      g.globalAlpha = 1; g.font = `250 330px ${FONT}`;
      if ('letterSpacing' in g) g.letterSpacing = '-8px';
      g.fillText('10:08', W / 2, 700);
      if ('letterSpacing' in g) g.letterSpacing = '0px';
      // notification card: frosted glass
      const card = (y, h) => {
        const f = g.createLinearGradient(0, y, 0, y + h); f.addColorStop(0, 'rgba(255,255,255,0.17)'); f.addColorStop(1, 'rgba(255,255,255,0.10)');
        g.fillStyle = f; g.beginPath(); g.roundRect(56, y, W - 112, h, 58); g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = 2; g.stroke();
      };
      const y = 1560;
      card(y, 226);
      const s = g.createLinearGradient(100, y + 50, 226, y + 176); s.addColorStop(0, '#3ce0b0'); s.addColorStop(1, '#0c9f8c');
      g.fillStyle = s; g.beginPath(); g.roundRect(100, y + 50, 126, 126, 34); g.fill();
      g.strokeStyle = '#fff'; g.lineWidth = 10; g.lineJoin = g.lineCap = 'round';
      g.beginPath(); g.moveTo(163, y + 74); g.bezierCurveTo(178, y + 86, 192, y + 88, 200, y + 88); g.bezierCurveTo(200, y + 126, 188, y + 142, 163, y + 154);
      g.bezierCurveTo(138, y + 142, 126, y + 126, 126, y + 88); g.bezierCurveTo(134, y + 88, 148, y + 86, 163, y + 74); g.stroke();
      g.fillStyle = '#fff'; g.textAlign = 'left';
      g.font = `600 46px ${FONT}`; g.fillText('Scam call blocked', 262, y + 98);
      g.globalAlpha = 0.76; g.font = `400 42px ${FONT}`; g.fillText('tOS Shield · checked on this phone', 262, y + 158);
      g.textAlign = 'right'; g.font = `400 36px ${FONT}`; g.fillText('now', W - 104, y + 94); g.globalAlpha = 1;
      // assistant field with a live orb
      const py = H - 372;
      g.fillStyle = 'rgba(255,255,255,0.14)'; g.beginPath(); g.roundRect(150, py, W - 300, 142, 71); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.2)'; g.lineWidth = 2; g.stroke();
      const o = g.createRadialGradient(216, py + 60, 4, 222, py + 71, 46);
      o.addColorStop(0, '#fff'); o.addColorStop(0.3, '#a8ecff'); o.addColorStop(0.65, '#9a7dff'); o.addColorStop(1, '#ff7d62');
      g.fillStyle = o; g.beginPath(); g.arc(222, py + 71, 42, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.globalAlpha = 0.86; g.textAlign = 'left'; g.font = `450 48px ${FONT}`; g.fillText('Ask anything', 294, py + 88);
      g.globalAlpha = 0.85; g.beginPath(); g.roundRect(W / 2 - 200, H - 44, 400, 12, 6); g.fill(); g.globalAlpha = 1;
      // punch hole
      g.fillStyle = '#000'; g.beginPath(); g.arc(W / 2, 95, 36, 0, 7); g.fill();
      g.restore();
    };
    let ctx;
    const t = canvasTexture(W, H, (g) => { ctx = g; paint(g); });
    t.userData = { ready: Promise.resolve() };
    if (typeof Image !== 'undefined') {
      t.userData.ready = Promise.all([new Promise((ok) => {
        const im = new Image(); im.onload = () => { img = im; ok(); }; im.onerror = ok;
        im.src = new URL('../assets/wallpaper.webp', import.meta.url).href;
      }), document.fonts?.ready]).then(() => { paint(ctx); t.needsUpdate = true; t.dispatchEvent({ type: 'painted' }); });
    }
    return t;
  });
}

// ── Battery wrap (back side faces the back cover) ────────────────────────
export function batteryTexture() {
  return memo('battery', () => canvasTexture(1180, 1366, (g, w, h) => {
    g.fillStyle = '#101113'; g.fillRect(0, 0, w, h);
    const r = rng(12);
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.022})`; g.fillRect(r() * w, r() * h, 3, 1.5); }
    g.fillStyle = '#d8dadd'; g.textAlign = 'left';
    const T = (t, x, y, s, wt = 500, a = 1) => { g.globalAlpha = a; g.font = `${wt} ${s}px ${FONT}`; g.fillText(t, x, y); g.globalAlpha = 1; };
    T('talo', 78, 170, 104, 350);
    T('Rechargeable Li-ion battery', 80, 236, 32, 600);
    T('Silicon-carbon anode · Model KB-6000SC', 80, 282, 27, 450, 0.7);
    T('6000', 78, 470, 168, 650); T('mAh', 498, 470, 58, 600);
    T('23.3 Wh    3.88 V nominal    4.48 V max charge', 80, 540, 31, 500);
    g.globalAlpha = 0.35; g.fillRect(80, 586, w - 160, 2); g.globalAlpha = 1;
    ['CAUTION  Risk of fire if damaged. Do not puncture, crush, bend or heat', 'above 60 °C. Replace only with the same model. Disconnect the battery',
      'before servicing the phone. To remove: pull each blue tab slowly, flat', 'and straight, until the adhesive strip releases.'].forEach((t, i) => T(t, 80, 640 + i * 38, 25, 450, 0.62));
    // pictograms: no bin, no fire, read manual
    g.strokeStyle = '#d8dadd'; g.lineWidth = 4; g.globalAlpha = 0.8;
    [[116, 880], [226, 880], [336, 880]].forEach(([x, y], i) => {
      g.beginPath(); g.arc(x, y, 38, 0, 7); g.stroke();
      if (i === 0) { g.strokeRect(x - 13, y - 12, 26, 28); g.beginPath(); g.moveTo(x - 18, y - 16); g.lineTo(x + 18, y - 16); g.stroke(); }
      if (i === 1) { g.beginPath(); g.moveTo(x, y - 20); g.bezierCurveTo(x + 22, y, x + 14, y + 20, x, y + 20); g.bezierCurveTo(x - 14, y + 20, x - 18, y + 2, x, y - 20); g.stroke(); }
      if (i === 2) { g.strokeRect(x - 17, y - 16, 34, 32); g.beginPath(); g.moveTo(x, y - 16); g.lineTo(x, y + 16); g.stroke(); }
      if (i < 2) { g.beginPath(); g.moveTo(x - 27, y - 27); g.lineTo(x + 27, y + 27); g.stroke(); }
    });
    g.globalAlpha = 0.92; g.fillStyle = '#d8dadd'; dataMatrix(g, w - 270, 806, 180, 22, 41);
    T('SN TL6K 2651 0047 118', w - 400, 1030, 26, 450, 0.7);
    T('Concept cell. Not for sale.', 80, 1030, 26, 450, 0.7);
  }));
}
