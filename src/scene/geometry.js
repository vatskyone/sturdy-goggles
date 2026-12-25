// Small procedural-geometry toolkit. Units: millimetres. Phone axes:
//   X = width (−35.5 … +35.5), Y = height (−74.3 … +74.3), Z = thickness (back −6.0 … front +4.3)
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Brush, Evaluator, ADDITION, SUBTRACTION, INTERSECTION } from 'three-bvh-csg';

// ── Paths ────────────────────────────────────────────────────────────────
// Continuous-curvature body corner: a superellipse that starts bending 1.5 R before the corner, so highlights flow
// round it without the visible kink of a plain arc. Its diagonal matches an R11 arc. Every body-sized outline
// (glass, mid-frame, panels, band ledges) is a parallel offset of this one master curve, so all gaps stay constant.
const MASTER_R = 11, REACH = MASTER_R * 1.5;
const EXPO = Math.LN2 / -Math.log(1 - (MASTER_R * (1 - Math.SQRT1_2)) / REACH);
/** Top-right corner, from the right edge to the top edge: [insetX, insetY, normalX, normalY] from the sharp corner. */
export function masterCorner(n = 28) {
  const out = [];
  for (let k = 0; k <= n; k++) {
    const a = (k / n) * Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
    const u = Math.pow(c, 2 / EXPO), v = Math.pow(s, 2 / EXPO);
    const nx = Math.pow(u, EXPO - 1), ny = Math.pow(v, EXPO - 1), l = Math.hypot(nx, ny);
    out.push([REACH * (1 - u), REACH * (1 - v), k === n ? 0 : nx / l, k === 0 ? 0 : ny / l]);
  }
  return out;
}
/** Points of a body-sized outline (counter-clockwise from the right edge): [x, y, nx, ny]. */
export function bodyOutline(w, h, r, cx = 0, cy = 0, n = 28) {
  const d = MASTER_R - r, m = masterCorner(n), X = w / 2 + d, Y = h / 2 + d, pts = [];
  const corner = (sx, sy, list) => list.forEach(([ix, iy, nx, ny]) => pts.push([cx + sx * (X - ix - nx * d), cy + sy * (Y - iy - ny * d), sx * nx, sy * ny]));
  const rev = [...m].reverse();
  corner(1, 1, m); corner(-1, 1, rev); corner(-1, -1, m); corner(1, -1, rev);
  return pts;
}

export function roundedRectPath(path, w, h, r, cx = 0, cy = 0) {
  if (r >= 6 && r <= MASTER_R && w >= 58 && h >= 25) { // body-sized: follow the master corner
    bodyOutline(w, h, r, cx, cy).forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
    path.closePath();
    return path;
  }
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

export function polyHole(points) {
  const p = new THREE.Path();
  points.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  p.closePath();
  return p;
}

/** Stadium (pill): a rounded rectangle whose short ends are full half-circles. */
export const stadiumShape = (w, h, cx = 0, cy = 0) => rrShape(w, h, Math.min(w, h) / 2, cx, cy);
export const stadiumHole = (w, h, cx = 0, cy = 0) => rrHole(w, h, Math.min(w, h) / 2, cx, cy);
/** Flat ring between two concentric rounded rectangles. */
export function rrRing(w, h, r, wi, hi, ri, cx = 0, cy = 0) {
  const s = rrShape(w, h, r, cx, cy);
  s.holes.push(rrHole(wi, hi, ri, cx, cy));
  return s;
}

// ── Meshes ───────────────────────────────────────────────────────────────
/**
 * Vertex normals for extrusions (extrusion axis = z): flat faces stay perfectly flat right up to their edge, bevels
 * and round walls blend into them, real edges (> 32°) stay crisp. Weighted by area, so thin triangles do not smear.
 */
export function smooth(src, crease = Math.cos(0.56)) {
  const geo = src.index ? src.toNonIndexed() : src, p = geo.attributes.position.array, nT = p.length / 9;
  const fn = new Float32Array(nT * 3), ar = new Float32Array(nT), at = new Map(), key = new Array(nT * 3);
  for (let t = 0; t < nT; t++) {
    const o = t * 9, ax = p[o + 3] - p[o], ay = p[o + 4] - p[o + 1], az = p[o + 5] - p[o + 2], bx = p[o + 6] - p[o], by = p[o + 7] - p[o + 1], bz = p[o + 8] - p[o + 2];
    const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = Math.hypot(x, y, z) || 1;
    fn.set([x / l, y / l, z / l], t * 3); ar[t] = l;
    for (let k = 0; k < 3; k++) {
      const q = `${Math.round(p[o + k * 3] * 2e3)},${Math.round(p[o + k * 3 + 1] * 2e3)},${Math.round(p[o + k * 3 + 2] * 2e3)}`;
      key[t * 3 + k] = q;
      at.has(q) ? at.get(q).push(t) : at.set(q, [t]);
    }
  }
  const out = new Float32Array(p.length);
  for (let t = 0; t < nT; t++) {
    const a = fn[t * 3], b = fn[t * 3 + 1], c = fn[t * 3 + 2], flat = Math.abs(c) > 0.9999;
    for (let k = 0; k < 3; k++) {
      let x = a, y = b, z = c;
      if (!flat) {
        x = y = z = 0;
        let cap = 0;
        for (const f of at.get(key[t * 3 + k])) {
          const u = fn[f * 3], v = fn[f * 3 + 1], w = fn[f * 3 + 2];
          if (u * a + v * b + w * c < crease) continue;
          if (Math.abs(w) > 0.9999) cap = Math.sign(w);
          x += u * ar[f]; y += v * ar[f]; z += w * ar[f];
        }
        if (cap) { x = y = 0; z = cap; }
        const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
      }
      out.set([x, y, z], (t * 3 + k) * 3);
    }
  }
  geo.setAttribute('normal', new THREE.BufferAttribute(out, 3));
  return geo;
}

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
  const m = new THREE.Mesh(smooth(geo), mat);
  m.position.z = z0 + bevel;
  return m;
}

// Shape-plane → world mapping for prisms (pure rotations, so faces keep pointing outwards).
const AXIS_X = new THREE.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1); // shape (u, v) = (y, z), depth → +x
const AXIS_Y = new THREE.Matrix4().makeRotationX(Math.PI / 2);                          // shape (u, v) = (x, z), depth → −y

/**
 * Extrude a 2D shape along an axis between a0 and a1, with an exact footprint (the optional bevel rounds the
 * edges inwards). The shape is drawn in (y, z) for axis 'x', in (x, z) for 'y' and in (x, y) for 'z'.
 */
export function prismGeo(shape, axis, a0, a1, { bevel = 0, bevelSegments = 3, curveSegments = 24 } = {}) {
  const depth = Math.max(0.01, a1 - a0);
  bevel = Math.min(bevel, depth / 2 - 0.005);
  let geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, depth - 2 * Math.max(0, bevel)), bevelEnabled: bevel > 0, bevelThickness: bevel,
    bevelSize: bevel, bevelOffset: -bevel, bevelSegments, curveSegments,
  });
  geo = smooth(geo);
  if (bevel > 0) geo.translate(0, 0, bevel);
  if (axis === 'x') { geo.applyMatrix4(AXIS_X); geo.translate(a0, 0, 0); }
  else if (axis === 'y') { geo.applyMatrix4(AXIS_Y); geo.translate(0, a1, 0); }
  else geo.translate(0, 0, a0);
  return geo;
}
export const prism = (shape, axis, a0, a1, mat, opts) => new THREE.Mesh(prismGeo(shape, axis, a0, a1, opts), mat);

/**
 * Sweep a closed cross-section around a rounded-rectangle outline (w × h, corner radius r, centred on 0, 0):
 * used for the side band. profile = [[d, z, smooth], …], d = distance inwards from the outline. Offsets follow
 * the outline's normals, so ledges and walls stay parallel to the outer corners.
 * Vertices flagged smooth share normals (curved edges); the rest are creases. Returns a closed, non-indexed
 * geometry with outward-facing triangles and UVs in millimetres.
 */
export function sweepGeo(profile, w, h, r, arcSegs = 24) {
  const path = [];
  let s = 0, px, py;
  for (const [x, y, nx, ny] of bodyOutline(w, h, r, 0, 0, arcSegs)) {
    if (path.length) s += Math.hypot(x - px, y - py);
    path.push([x, y, nx, ny, s]); px = x; py = y;
  }
  const total = s + Math.hypot(path[0][0] - px, path[0][1] - py);
  const n = profile.length, N = path.length;
  let area = 0;
  for (let j = 0; j < n; j++) { const [d0, z0] = profile[j], [d1, z1] = profile[(j + 1) % n]; area += d0 * z1 - d1 * z0; }
  const sg = area > 0 ? 1 : -1;
  const segN = profile.map(([d0, z0], j) => {
    const [d1, z1] = profile[(j + 1) % n], l = Math.hypot(d1 - d0, z1 - z0);
    return [(sg * (z1 - z0)) / l, (-sg * (d1 - d0)) / l];
  });
  const avgN = profile.map((_, j) => {
    const a = segN[(j - 1 + n) % n], b = segN[j], x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y) || 1;
    return [x / l, y / l];
  });
  const vAt = [0];
  for (let j = 0; j < n; j++) { const [d0, z0] = profile[j], [d1, z1] = profile[(j + 1) % n]; vAt.push(vAt[j] + Math.hypot(d1 - d0, z1 - z0)); }
  // positions computed once so shared vertices are bit-identical (watertight for CSG)
  const grid = path.map(([x, y, nx, ny]) => profile.map(([d, z]) => [x - nx * d, y - ny * d, z]));
  const pos = [], nor = [], uv = [];
  const put = (p, nrm, u, v) => { pos.push(...p); nor.push(...nrm); uv.push(u, v); };
  for (let j = 0; j < n; j++) {
    const j1 = (j + 1) % n;
    const nA = profile[j][2] ? avgN[j] : segN[j], nB = profile[j1][2] ? avgN[j1] : segN[j];
    for (let i = 0; i < N; i++) {
      const i1 = (i + 1) % N, [, , ax, ay, sa] = path[i], [, , bx, by] = path[i1], sb = i1 ? path[i1][4] : total;
      const n00 = [-ax * nA[0], -ay * nA[0], nA[1]], n10 = [-bx * nA[0], -by * nA[0], nA[1]];
      const n11 = [-bx * nB[0], -by * nB[0], nB[1]], n01 = [-ax * nB[0], -ay * nB[0], nB[1]];
      put(grid[i][j], n00, sa, vAt[j]); put(grid[i1][j], n10, sb, vAt[j]); put(grid[i1][j1], n11, sb, vAt[j + 1]);
      put(grid[i][j], n00, sa, vAt[j]); put(grid[i1][j1], n11, sb, vAt[j + 1]); put(grid[i][j1], n01, sa, vAt[j + 1]);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (geoVolume(geo) < 0) flipWinding(geo);
  return geo;
}

function flipWinding(geo) {
  for (const name of ['position', 'normal', 'uv']) {
    const a = geo.attributes[name], k = a.itemSize, arr = a.array;
    for (let t = 0; t < a.count; t += 3)
      for (let c = 0; c < k; c++) { const i1 = (t + 1) * k + c, i2 = (t + 2) * k + c, tmp = arr[i1]; arr[i1] = arr[i2]; arr[i2] = tmp; }
    a.needsUpdate = true;
  }
}

/** Signed volume (mm³) of a closed mesh geometry: positive when its faces point outwards. */
export function geoVolume(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position.array;
  let v = 0;
  for (let i = 0; i < p.length; i += 9)
    v += p[i] * (p[i + 4] * p[i + 8] - p[i + 5] * p[i + 7]) - p[i + 1] * (p[i + 3] * p[i + 8] - p[i + 5] * p[i + 6]) + p[i + 2] * (p[i + 3] * p[i + 7] - p[i + 4] * p[i + 6]);
  return v / 6;
}

// ── Constructive solid geometry (three-bvh-csg) ─────────────────────────
const csgEval = new Evaluator();
csgEval.attributes = ['position', 'normal', 'uv'];
csgEval.useGroups = false;

function brushGeo(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  g.clearGroups();
  return g;
}

/** Bake a mesh's own transform into a copy of its geometry (for use as a CSG operand). */
export const baked = (mesh) => { mesh.updateMatrix(); return mesh.geometry.clone().applyMatrix4(mesh.matrix); };

/**
 * Boolean operations on geometries (transforms already baked in). ops = [['sub' | 'add' | 'and', geo | geo[]], …];
 * the geometries of one step are merged, so a whole list of cutters costs a single subtraction.
 */
export function csg(base, ops) {
  let res = new Brush(brushGeo(base));
  res.updateMatrixWorld();
  for (const [op, input] of ops) {
    const list = (Array.isArray(input) ? input : [input]).map(brushGeo);
    const b = new Brush(list.length > 1 ? mergeGeometries(list) : list[0]);
    b.updateMatrixWorld();
    res = csgEval.evaluate(res, b, op === 'sub' ? SUBTRACTION : op === 'add' ? ADDITION : INTERSECTION);
  }
  return res.geometry;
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
  children.flat(Infinity).forEach((c) => c && g.add(c));
  return g;
}

/** Texture coordinates in millimetres, projected along each triangle's main axis (for tiled surface textures). */
export function mmUV(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position.array, uv = new Float32Array((p.length / 3) * 2);
  for (let i = 0; i < p.length; i += 9) {
    const ax = p[i + 3] - p[i], ay = p[i + 4] - p[i + 1], az = p[i + 5] - p[i + 2], bx = p[i + 6] - p[i], by = p[i + 7] - p[i + 1], bz = p[i + 8] - p[i + 2];
    const nx = Math.abs(ay * bz - az * by), ny = Math.abs(az * bx - ax * bz), nz = Math.abs(ax * by - ay * bx);
    const [u, v] = nz >= nx && nz >= ny ? [0, 1] : nx >= ny ? [1, 2] : [0, 2];
    for (let k = 0; k < 3; k++) { uv[((i / 3) + k) * 2] = p[i + k * 3 + u]; uv[((i / 3) + k) * 2 + 1] = p[i + k * 3 + v]; }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
