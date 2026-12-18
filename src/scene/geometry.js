// Small procedural-geometry toolkit. Units: millimetres. Phone axes:
//   X = width (−35.5 … +35.5), Y = height (−74.3 … +74.3), Z = thickness (back −4.3 … front +4.3)
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// ── Paths ────────────────────────────────────────────────────────────────
export function roundedRectPath(path, w, h, r, cx = 0, cy = 0) {
  r = Math.max(0.01, Math.min(r, w / 2 - 0.01, h / 2 - 0.01));
  const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2;
  path.moveTo(x0 + r, y0);
  path.lineTo(x1 - r, y0);
  path.absarc(x1 - r, y0 + r, r, -Math.PI / 2, 0, false);
  path.lineTo(x1, y1 - r);
  path.absarc(x1 - r, y1 - r, r, 0, Math.PI / 2, false);
  path.lineTo(x0 + r, y1);
  path.absarc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, false);
  path.lineTo(x0, y0 + r);
  path.absarc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, false);
  return path;
}

export const rrShape = (w, h, r, cx, cy) => roundedRectPath(new THREE.Shape(), w, h, r, cx, cy);
export const rrHole = (w, h, r, cx, cy) => roundedRectPath(new THREE.Path(), w, h, r, cx, cy);
export const circleHole = (rad, cx, cy) => new THREE.Path().absarc(cx, cy, rad, 0, Math.PI * 2, true);

export function polyShape(points) {
  const s = new THREE.Shape();
  points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  return s;
}

// ── Meshes ───────────────────────────────────────────────────────────────
/** Extrude a 2D shape between z0 and z1. */
export function extrude(shape, z0, z1, mat, opts = {}) {
  const depth = Math.max(0.01, z1 - z0);
  const bevel = opts.bevel || 0;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, depth - 2 * bevel),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: opts.bevelSize ?? bevel,
    bevelSegments: opts.bevelSegments ?? 4,
    curveSegments: opts.curveSegments ?? 24,
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.z = z0 + bevel;
  return m;
}

/** Rounded-rectangle slab centred at (cx, cy) spanning z0…z1. */
export function slab(w, h, r, z0, z1, mat, { cx = 0, cy = 0, holes = [], bevel = 0, bevelSize } = {}) {
  const s = rrShape(w, h, r, cx, cy);
  holes.forEach((hp) => s.holes.push(hp));
  return extrude(s, z0, z1, mat, { bevel, bevelSize });
}

/** Box with rounded edges. Centre (x, y), z range z0…z1. */
export function box(w, h, x, y, z0, z1, mat, radius = 0.25) {
  const d = Math.max(0.02, z1 - z0);
  const r = Math.min(radius, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001);
  const geo = r > 0.01 ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, (z0 + z1) / 2);
  return m;
}

/** Cylinder whose axis is Z. */
export function cyl(r, x, y, z0, z1, mat, segs = 40) {
  const geo = new THREE.CylinderGeometry(r, r, Math.max(0.02, z1 - z0), segs);
  geo.rotateX(Math.PI / 2);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, (z0 + z1) / 2);
  return m;
}

/** Cylinder whose axis is Y (e.g. jack barrel). */
export function cylY(r, x, y0, y1, z, mat, segs = 32) {
  const geo = new THREE.CylinderGeometry(r, r, Math.abs(y1 - y0), segs);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, (y0 + y1) / 2, z);
  return m;
}

/** Flat annulus extruded along Z. */
export function ring(rOut, rIn, x, y, z0, z1, mat) {
  const s = new THREE.Shape().absarc(x, y, rOut, 0, Math.PI * 2, false);
  s.holes.push(new THREE.Path().absarc(x, y, rIn, 0, Math.PI * 2, true));
  return extrude(s, z0, z1, mat, { curveSegments: 48 });
}

/** Flat plane facing +Z (or −Z if back=true) carrying a texture. */
export function decal(w, h, x, y, z, mat, back = false) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y, z);
  if (back) m.rotation.y = Math.PI;
  return m;
}

/** Group helper. */
export function group(...children) {
  const g = new THREE.Group();
  children.flat().forEach((c) => c && g.add(c));
  return g;
}

// ── Canvas textures ──────────────────────────────────────────────────────
const texCache = new Map();

/** A chip-top marking texture. lines: [[text, sizeRatio]] */
export function chipTexture(lines, { bg = '#17181b', fg = '#c9ccd2', w = 512, h = 512, logo = false } = {}) {
  const key = JSON.stringify([lines, bg, fg, w, h, logo]);
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  const total = lines.reduce((a, [, s]) => a + s, 0);
  let y = h / 2 - (total * h) / 2 + (lines[0]?.[1] * h) / 2;
  lines.forEach(([t, s]) => {
    g.font = `600 ${Math.round(s * h * 0.8)}px Inter, system-ui, sans-serif`;
    g.fillText(t, w / 2, y);
    y += s * h;
  });
  if (logo) { g.beginPath(); g.arc(w * 0.12, h * 0.12, w * 0.035, 0, Math.PI * 2); g.fill(); }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  texCache.set(key, tex);
  return tex;
}

/** Generic canvas texture painter. */
export function paintTexture(key, w, h, paint) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  paint(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  texCache.set(key, tex);
  return tex;
}
