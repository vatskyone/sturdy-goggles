// Component toolkit: the recurring building blocks of the interior (shield cans, chips, SMD arrays, connectors,
// folded flex ribbons, wound coils, lens elements). Units: millimetres, same axes as geometry.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rrShape, rrRing, circleHole, box, cyl, ring, decal, group, prism, prismGeo, smooth, geoVolume } from './geometry.js';
import { rng, chipTexture, markTexture } from './artwork.js';
import { M } from './materials.js';

export const disc = (r, x, y) => new THREE.Shape().absarc(x, y, r, 0, Math.PI * 2, false);
export const annulus = (ro, ri, x, y) => { const s = disc(ro, x, y); s.holes.push(circleHole(ri, x, y)); return s; };
/** Mark a mesh as an outer casing: it turns see-through in "See inside" mode. */
export const shell = (m) => { m.userData.shell = true; return m; };
export const merged = (geos, mat) => new THREE.Mesh(mergeGeometries(geos.map((g) => (g.index ? g.toNonIndexed() : g))), mat);

/** Distance from a point to the nearest edge of a polygon. */
export function edgeDist(x, y, poly) {
  let d = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i], [bx, by] = poly[(i + 1) % poly.length];
    const vx = bx - ax, vy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy)));
    d = Math.min(d, Math.hypot(x - ax - t * vx, y - ay - t * vy));
  }
  return d;
}
export function pointInPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// ── Printed / etched marks ───────────────────────────────────────────────
/** Laser mark or print on a face at height z. back = the face points to −Z. */
export function mark(key, w, h, x, y, z, items, { back = false, color, codes, lines, px, shellMark = true } = {}) {
  const m = decal(w, h, x, y, back ? z - 0.012 : z + 0.012, M.etch(markTexture(key, w, h, items, { codes, lines, px }), color), back);
  return shellMark ? shell(m) : m;
}

// ── Flex circuits ────────────────────────────────────────────────────────
/** Ribbon of thickness t along a polyline with rounded folds (radius r): the side profile of a bent flex. */
export function ribbonShape(pts, t = 0.12, r = 0.45) {
  const line = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const [px, py] = pts[i], a = pts[i - 1], b = pts[i + 1];
    const la = Math.hypot(a[0] - px, a[1] - py), lb = Math.hypot(b[0] - px, b[1] - py);
    const ua = [(a[0] - px) / la, (a[1] - py) / la], ub = [(b[0] - px) / lb, (b[1] - py) / lb];
    const k = Math.min(r, la * 0.49, lb * 0.49);
    for (let s = 0; s <= 6; s++) { // quadratic fillet
      const q = s / 6, p0 = [px + ua[0] * k, py + ua[1] * k], p2 = [px + ub[0] * k, py + ub[1] * k];
      line.push([(1 - q) ** 2 * p0[0] + 2 * q * (1 - q) * px + q * q * p2[0], (1 - q) ** 2 * p0[1] + 2 * q * (1 - q) * py + q * q * p2[1]]);
    }
  }
  line.push(pts[pts.length - 1]);
  const L = [], R = [];
  line.forEach(([x, y], i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / l * t / 2, ny = (b[0] - a[0]) / l * t / 2;
    L.push([x + nx, y + ny]); R.push([x - nx, y - ny]);
  });
  const s = new THREE.Shape();
  [...L, ...R.reverse()].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  return s;
}
/** Flex running in the Y–Z plane: pts = [[y, z], …], centred at x, w wide. */
export const flexYZ = (x, w, pts, { t = 0.12, r = 0.45, mat = M.flex() } = {}) => prism(ribbonShape(pts, t, r), 'x', x - w / 2, x + w / 2, mat);
/** Flex running in the X–Z plane: pts = [[x, z], …], centred at y, h tall. */
export const flexXZ = (y, h, pts, { t = 0.12, r = 0.45, mat = M.flex() } = {}) => prism(ribbonShape(pts, t, r), 'y', y - h / 2, y + h / 2, mat);

/** Board-to-board connector: moulded housing with two rows of gold contacts and steel hold-downs. */
export function connector(x, y, w, h, z0, z1, { vertical = false } = {}) {
  const long = vertical ? h : w, short = vertical ? w : h, n = Math.max(6, Math.floor((long - 1.1) / 0.35));
  const geo = (l, s, a, b, dl = 0, ds = 0) => new THREE.BoxGeometry(vertical ? s : l, vertical ? l : s, b - a).translate(x + (vertical ? ds : dl), y + (vertical ? dl : ds), (a + b) / 2);
  const e = 0.03, pins = [];
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
    const dl = (i - (n - 1) / 2) * 0.35;
    pins.push(geo(0.16, 0.5, z0 - e, z0 + 0.12, dl, s * (short / 2 + 0.05)), geo(0.16, 0.3, z0 - e, z1 + e, dl, s * (short / 2 - 0.42)));
  }
  return group(
    prism(vertical ? rrRing(short, long, 0.18, short - 0.9, long - 0.9, 0.12, x, y) : rrRing(long, short, 0.18, long - 0.9, short - 0.9, 0.12, x, y), 'z', z0, z1, M.chipBlack(), { bevel: 0.05 }),
    merged([geo(long - 0.8, short - 0.8, z0, z0 + (z1 - z0) * 0.55), geo(long - 1.4, 0.35, z0, z1)], M.chipBlack()),
    merged(pins, M.gold()),
    merged([geo(0.35, short + 0.12, z0 - e, z1 + 0.02, -(long / 2 - 0.12)), geo(0.35, short + 0.12, z0 - e, z1 + 0.02, long / 2 - 0.12)], M.steel()),
  );
}

// ── Shield cans ──────────────────────────────────────────────────────────
/**
 * Two-piece shield can: a soldered fence and a snap-on lid (rounded edges, vent holes, spring dimples, laser code).
 * The lid is on the +Z side, or on the −Z side with down = true.
 */
export function shieldCan(x0, x1, y0, y1, z0, z1, { down = false, id = 'SC', vents = true } = {}) {
  const w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, t = 0.13, mat = M.shield();
  const lid = rrShape(w, h, 0.55, cx, cy);
  if (vents) {
    const horiz = w >= h || w > 4.5, n = Math.max(3, Math.min(12, Math.floor((horiz ? w : h) * (w >= h ? 0.42 : 0.6) / 0.9)));
    for (let i = 0; i < n; i++) for (const s of [0, 1]) {
      const a = (i - (n - 1) / 2) * 0.9 + s * 0.45 - 0.22, b = (horiz ? h : w) / 2 - 1.1 - s * 0.75;
      if (b > 0.6) lid.holes.push(circleHole(0.21, cx + (horiz ? a : -b), cy + (horiz ? -b : a)));
    }
  }
  const [a, b] = down ? [z0, z0 + t] : [z1 - t, z1];
  const [f0, f1] = down ? [z0 + t * 0.6, z1] : [z0, z1 - t * 0.6];
  const dimples = [], dg = new THREE.SphereGeometry(0.2, 10, 6), zc = down ? z0 + (z1 - z0) * 0.55 : z0 + (z1 - z0) * 0.45;
  for (let d = 1.8; d < w - 1; d += 2.6) dimples.push(dg.clone().scale(1, 0.45, 1).translate(x0 + d, y0, zc), dg.clone().scale(1, 0.45, 1).translate(x0 + d, y1, zc));
  for (let d = 1.8; d < h - 1; d += 2.6) dimples.push(dg.clone().scale(0.45, 1, 1).translate(x0, y0 + d, zc), dg.clone().scale(0.45, 1, 1).translate(x1, y0 + d, zc));
  const foot = down ? [z1 - 0.1, z1] : [z0, z0 + 0.1];
  const mw = Math.min(7.5, w - 1.2), s = Math.min(0.62, mw / 11);
  return group(
    shell(prism(lid, 'z', a, b, mat, { bevel: 0.05, curveSegments: 8 })),
    shell(prism(rrRing(w, h, 0.55, w - 2 * t, h - 2 * t, 0.42, cx, cy), 'z', f0, f1, mat, { curveSegments: 8 })),
    shell(prism(rrRing(w + 0.3, h + 0.3, 0.6, w - 0.1, h - 0.1, 0.5, cx, cy), 'z', ...foot, M.tin(), { curveSegments: 6 })), // solder fillet
    shell(merged(dimples, mat)),
    mark(`can-${id}`, mw, 2.4, cx, cy + (h > 5 ? h * 0.12 : 0.4), down ? z0 : z1,
      [{ t: `TL1-${id}`, x: -mw / 2 + 0.2, y: 0.45, s, w: 600 }, { t: '2651 A3', x: -mw / 2 + 0.2, y: 0.45 - s * 1.35, s: s * 0.82 }],
      { back: down, codes: [[mw / 2 - 1.7, 0.95, 1.5, id.length * 7 + id.charCodeAt(0)]] }),
  );
}

// ── Chips ────────────────────────────────────────────────────────────────
/** BGA package on underfill, laser-marked top; inside: substrate, solder balls and the silicon die. */
export function chip(w, h, x, y, z0, z1, lines, opts = {}) {
  const d = z1 - z0, balls = [], n = Math.min(12, Math.floor(w / 0.65)), m = Math.min(12, Math.floor(h / 0.65)), bg = new THREE.IcosahedronGeometry(Math.min(0.14, d * 0.12), 0);
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) balls.push(bg.clone().translate(x + (i - (n - 1) / 2) * (w * 0.9 / n), y + (j - (m - 1) / 2) * (h * 0.9 / m), z0 + d * 0.1));
  return group(
    shell(prism(rrShape(w, h, 0.09, x, y), 'z', z0 + d * 0.12, z1, M.chipBlack(), { bevel: 0.035, bevelSegments: 2, curveSegments: 4 })),
    shell(decal(w - 0.12, h - 0.12, x, y, z1 + 0.004, M.chip(chipTexture(lines, opts)))),
    opts.bare ? null : shell(prism(rrShape(w + 0.42, h + 0.42, 0.4, x, y), 'z', z0, z0 + d * 0.3, M.underfill(), { bevel: Math.min(0.14, d * 0.13), curveSegments: 6 })),
    box(w * 0.97, h * 0.97, x, y, z0 + d * 0.17, z0 + d * 0.34, M.pcbDark(), 0.02),
    merged(balls, M.tin()),
    box(w * 0.62, h * 0.62, x, y, z0 + d * 0.4, z0 + d * 0.72, M.silicon(), 0.01),
  );
}

// ── SMD population ───────────────────────────────────────────────────────
const SMD = [ // [length, width, height, body, weight]
  [0.6, 0.3, 0.3, 'mlcc', 34], [1.0, 0.5, 0.45, 'mlcc', 22], [0.6, 0.3, 0.22, 'resistor', 20], [1.6, 0.8, 0.6, 'mlcc', 7], [2.0, 1.6, 0.62, 'inductor', 6], [1.0, 0.6, 0.5, 'inductor', 11],
];
/**
 * Component population the way layout engineers place it: rows and small arrays of equal parts on a common grid,
 * never overlapping. test(x, y) limits the area, avoid = [[x, y, w, h], …].
 */
export function smd(seed, clusters, test, z0, avoid = [], { down = false, maxH = 9, bounds = [-33, 33, -72, 72] } = {}) {
  const r = rng(seed), used = new Set(), geos = { mlcc: [], resistor: [], inductor: [], tin: [] }, cell = 0.3, dir = down ? -1 : 1;
  const free = (x, y, w, h) => {
    const cells = [];
    for (let i = Math.floor((x - w / 2) / cell); i <= Math.floor((x + w / 2) / cell); i++) for (let j = Math.floor((y - h / 2) / cell); j <= Math.floor((y + h / 2) / cell); j++) { const k = i * 4096 + j; if (used.has(k)) return null; cells.push(k); }
    return cells;
  };
  const ok = (x, y, w, h) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].every(([a, b]) => test(x + a * (w / 2 + 0.25), y + b * (h / 2 + 0.25)))
    && !avoid.some(([ax, ay, aw, ah]) => Math.abs(x - ax) < aw / 2 + w / 2 + 0.25 && Math.abs(y - ay) < ah / 2 + h / 2 + 0.25);
  const kinds = SMD.filter((k) => k[2] <= maxH), sum = kinds.reduce((a, k) => a + k[4], 0);
  let made = 0;
  for (let tries = 0; made < clusters && tries < clusters * 60; tries++) {
    const cx = Math.round((bounds[0] + r() * (bounds[1] - bounds[0])) / 0.2) * 0.2, cy = Math.round((bounds[2] + r() * (bounds[3] - bounds[2])) / 0.2) * 0.2;
    if (!test(cx, cy)) continue;
    let pick = r() * sum, kind = kinds[0];
    for (const k of kinds) { pick -= k[4]; if (pick <= 0) { kind = k; break; } }
    const [l, w, h, body] = kind, turn = r() > 0.5, small = l < 1.5;
    const cols = small ? 1 + Math.floor(r() * 7) : 1 + Math.floor(r() * 2.4), rows = small ? 1 + Math.floor(r() * 2.6) : 1;
    let any = false;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const a = (i - (cols - 1) / 2) * (w + 0.22), b = (j - (rows - 1) / 2) * (l + 0.3);
      const x = cx + (turn ? b : a), y = cy + (turn ? a : b), bw = turn ? l : w, bh = turn ? w : l;
      if (!ok(x, y, bw, bh)) continue;
      const cells = free(x, y, bw + 0.12, bh + 0.12);
      if (!cells) continue;
      cells.forEach((k) => used.add(k));
      any = true;
      const put = (list, ww, hh, dd, dx = 0, dy = 0, dz = 0) => list.push(new THREE.BoxGeometry(ww, hh, dd).translate(x + dx, y + dy, z0 + dir * (dd / 2 + dz)));
      const e = l * 0.24, o = l / 2 - e / 2;
      put(geos[body], turn ? l - 0.06 : w, turn ? w : l - 0.06, h - 0.03, 0, 0, 0.03);
      for (const s of [-1, 1]) {
        put(geos.tin, turn ? e : w + 0.02, turn ? w + 0.02 : e, body === 'resistor' ? h + 0.012 : h + 0.02, turn ? s * o : 0, turn ? 0 : s * o);
        put(geos.tin, turn ? e + 0.12 : w + 0.06, turn ? w + 0.06 : e + 0.12, 0.05, turn ? s * (o + 0.06) : 0, turn ? 0 : s * (o + 0.06)); // solder pad
      }
    }
    if (any) made++;
  }
  return group(Object.entries(geos).filter(([, g]) => g.length).map(([k, g]) => merged(g, M[k]())));
}

// ── Coils ────────────────────────────────────────────────────────────────
/** Flat spiral winding of rounded wire: strands wound side by side from r0 to r1. */
export function spiralCoil(x, y, r0, r1, turns, z0, z1, { strands = 2, gap = 0.12, mat = M.litz() } = {}) {
  const pitch = (r1 - r0) / turns, sw = pitch / strands - gap, seg = 84, zc = (z0 + z1) / 2, hz = (z1 - z0) / 2, prof = 8;
  const geos = [];
  for (let s = 0; s < strands; s++) {
    const N = Math.round((turns - 0.05) * seg), pos = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const th = (i / seg) * Math.PI * 2, rc = r0 + (th / (Math.PI * 2)) * pitch + (s + 0.5) * (pitch / strands), c = Math.cos(th), n = Math.sin(th);
      for (let k = 0; k < prof; k++) {
        const a = (k / prof) * Math.PI * 2 + Math.PI / prof, q = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.6);
        const rr = rc + q(Math.cos(a)) * sw / 2;
        pos.push(x + c * rr, y + n * rr, zc + q(Math.sin(a)) * hz);
      }
    }
    for (let i = 0; i < N; i++) for (let k = 0; k < prof; k++) {
      const a = i * prof + k, b = i * prof + (k + 1) % prof, c = a + prof, d = b + prof;
      idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
    geos.push(g);
  }
  return new THREE.Mesh(mergeGeometries(geos), mat);
}

// ── Optics ───────────────────────────────────────────────────────────────
function lathe(pts, x, y, z, mat, segs = 72) {
  const g = new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(Math.max(0.0001, r), h)), segs).rotateX(Math.PI / 2);
  if (geoVolume(g) < 0) { const i = g.index.array; for (let k = 0; k < i.length; k += 3) { const t = i[k]; i[k] = i[k + 1]; i[k + 1] = t; } g.computeVertexNormals(); }
  return new THREE.Mesh(g.translate(x, y, z), mat);
}
/** Lens element with true spherical faces. z = vertex of the front (−Z) face; sags > 0 bulge to the front / rear. */
export function lensElement(r, x, y, z, t, sagFront, sagRear, mat, n = 14) {
  const cap = (sag) => (q) => { if (Math.abs(sag) < 1e-4) return 0; const R = (r * r + sag * sag) / (2 * Math.abs(sag)); return Math.sign(sag) * (R - Math.sqrt(R * R - q * q)); };
  const f = cap(sagFront), b = cap(sagRear), pts = [];
  for (let i = 0; i <= n; i++) pts.push([(i / n) * r, f((i / n) * r)]);
  for (let i = n; i >= 0; i--) pts.push([(i / n) * r, t - b((i / n) * r)]);
  return lathe(pts, x, y, z, mat);
}
/** Conical, finely ridged light baffle from radius r0 at z0 down to r1 at z1 (z1 > z0: into the phone). */
export function baffle(x, y, r0, z0, r1, z1, steps, mat = M.baffle()) {
  const pts = [[r0 + 0.12, z0]];
  for (let i = 0; i < steps; i++) {
    const a = i / steps, b = (i + 1) / steps, R = (t) => r0 + (r1 - r0) * t, Z = (t) => z0 + (z1 - z0) * t;
    pts.push([R(a), Z(a)], [R(a), Z(b) - (z1 - z0) / steps * 0.25], [R(b), Z(b)]);
  }
  pts.push([r0 + 0.12, z1], [r0 + 0.12, z0]);
  return lathe(pts, x, y, 0, mat, 80);
}
/** Lens group along Z: elements with alternating curvature and black spacers. */
export function lensStack(x, y, z0, z1, n, rFront, rBack) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0 : i / (n - 1), z = z0 + (z1 - z0) * t, r = rFront + (rBack - rFront) * t, step = Math.abs(z1 - z0) / Math.max(1, n - 1);
    const s = Math.min(0.16, step * 0.35) * (i % 2 ? -1 : 1);
    out.push(lensElement(r, x, y, z, Math.sign(z1 - z0) * Math.max(0.1, step * 0.45), s, s * 0.6, M.lensEl(), 8));
    out.push(ring(r + 0.25, r - 0.12, x, y, Math.min(z + step * 0.5, z + step * 0.8), z + step * 0.8, M.chipBlack()));
  }
  return out;
}
/** What the eye sees through a camera window: black surround, ridged baffle, coated front element, iris, depth. */
export function lensFront(x, y, rWin, rLens, zWin, depth = 1.2) {
  const zf = zWin + depth * 0.42;
  return [
    ring(rWin - 0.02, rLens + 0.55, x, y, zWin, zWin + 0.03, M.ink()),                       // black print inside the cover glass
    baffle(x, y, rLens + 0.6, zWin + 0.03, rLens, zf + 0.35, 5),
    lensElement(rLens, x, y, zf, 0.32, rLens * 0.13, -rLens * 0.05, M.lensGlass(), 20),       // coated front element
    baffle(x, y, rLens, zf + 0.42, rLens * 0.5, zf + 0.95, 4),
    lensElement(rLens * 0.52, x, y, zf + 0.78, 0.22, rLens * 0.1, rLens * 0.04, M.lensGlass(), 14), // second group behind the iris
    cyl(rLens * 0.52, x, y, zf + 1.12, zf + 1.15, M.lens(), 40),
  ];
}

/** Instanced spheres filling boxes [x0, x1, y0, y1, z0, z1] (zeolite beads in speaker back chambers). */
export function beads(regions, r, step, mat) {
  const pts = [], q = rng(3);
  for (const [x0, x1, y0, y1, z0, z1] of regions)
    for (let x = x0 + r; x <= x1 - r; x += step)
      for (let y = y0 + r; y <= y1 - r; y += step)
        for (let z = z0 + r; z <= z1 - r; z += step) pts.push([x + (q() - 0.5) * 0.18, y + (q() - 0.5) * 0.18, z]);
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(r, 1), mat, pts.length);
  const m4 = new THREE.Matrix4();
  pts.forEach((p, i) => mesh.setMatrixAt(i, m4.makeTranslation(...p)));
  return mesh;
}
export { smooth, prismGeo };
