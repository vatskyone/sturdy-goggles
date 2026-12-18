// Procedural 3D models for every part in src/data/parts.js.
// Coordinates in mm. X = width (+ is the right edge seen from the screen), Y = height (top +),
// Z = thickness (display +, back −). Structural meshes carry a density (userData.rho, g/mm³) so their masses
// are computed from the geometry: npm run mass.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  rrShape, rrHole, rrRing, circleHole, polyShape, polyHole, stadiumShape, stadiumHole, slab, box, cyl, cylY, ring, decal,
  group, prism, prismGeo, sweepGeo, csg, chipTexture, paintTexture,
} from './geometry.js';
import { M } from './materials.js';
import { PHONE } from '../data/phone.js';

const { width: W, height: H, cornerRadius: CR } = PHONE.body;
const HX = W / 2, HY = H / 2;                  // 35.5, 74.3
const ZB = -6.0, ZF = 4.3, ZM = (ZB + ZF) / 2; // back face, front face and mid-plane (−0.85)

// Back layout: camera panel and Qi2 glass panel keep the same margin to the outer edge of the phone,
// and their corners are concentric with the body corners (R11 − 3.5 = R7.5).
const BM = 3.5;
const BACK_R = CR - BM;
const CAM_BOTTOM = 40.5;            // lower edge of the camera panel
const GLASS_TOP = CAM_BOTTOM - BM;  // upper edge of the Qi2 glass panel
// Flat part of the top/bottom edges: |x| < W/2 − R = 24.5 mm. Openings stay inside it.

// Densities, g/mm³
export const RHO = {
  al7075: 2.81e-3, al6013: 2.71e-3, mg: 1.81e-3, glass: 2.43e-3, sapphire: 3.98e-3, steel: 7.93e-3,
  pbt: 1.53e-3, pc: 1.35e-3, tape: 1.0e-3, paste: 2.6e-3, gel: 3.2e-3, graphite: 1.9e-3,
};
const rho = (m, r) => { m.userData.rho = r; return m; };

// Layout constants shared between parts (one place, so the stack stays consistent).
export const L = {
  glassW: 67.0, glassH: 144.6, glassR: 9.0,
  // flat back (D13): back surface flush with the camera covers
  zBack: ZB, zBackGlassIn: -5.35, zMidframe: [2.0, 2.6], zPanel: [2.6, 3.55], zCover: [3.75, 4.3],
  // full-width camera panel: 3.5 mm from the top and side edges
  island: { cx: 0, cy: (HY - BM + CAM_BOTTOM) / 2, w: W - 2 * BM, h: HY - BM - CAM_BOTTOM, r: BACK_R },
  // frosted glass Qi2/NFC panel down to the bottom, 3.5 mm from the side and bottom edges
  rfPanel: { cx: 0, cy: (GLASS_TOP + (-HY + BM)) / 2, w: W - 2 * BM, h: GLASS_TOP - (-HY + BM), r: BACK_R },
  // D20: cameras on the right seen from the screen (top-left seen from the back, like most phones);
  // SIM tray on the right edge between the two logic boards, power key below it
  simY: 31,
  keys: {
    power: { side: 1, y: 16, len: 13 },
    volUp: { side: -1, y: 30, len: 10 }, volDown: { side: -1, y: 17, len: 10 }, action: { side: -1, y: 44, len: 6 },
  },
  topSpeaker: { x: -25.5, y: 66.5, w: 13, h: 9.5 },
  camMain: { x: 24.5, y: 62.5 }, camUltra: { x: 24.5, y: 48 }, camTele: { x: 10, y: 62.5 },
  flash: { x: 10, y: 47.5 }, tof: { x: 5, y: 47.5 }, rearMic: { x: 3.5, y: 67 },
  frontCam: { x: 0, y: 65.5 }, prox: { x: -6.5, y: 66 }, fingerprint: { x: 0, y: -49 },
  // 6000 mAh cell: sits on the Qi2 stack, 0.5 mm swelling gap under the mid-frame graphite
  battery: { cx: 0, cy: -14.65, w: 62, h: 71.3, z0: -4.7, z1: 1.45 },
  jackX: -14,
  zMid: ZM,
  coil: { x: 0, y: -10 },
};

// Side band cross-section: distances inwards from the outer outline. Offsets of the R11 outline stay
// concentric, so every ledge follows the corners.
const BAND = { seat: 1.7, wall: 1.4, backLedge: 2.3, flange: 2.7, zFlange: [1.4, 2.0], zBackLedge: [-5.3, -4.85] };
// Mid-frame outline: drops into the band from the front and sits on the flange (0.15 mm clearance)
const MF = { w: 67.3, h: 144.9, r: 9.15 };

// Main boards (counter-clockwise). L-shaped around the camera cluster on the right.
const LOWER_BOARD = [
  [-32.3, 22.5], [32.5, 22.5], [32.5, 38.5], [2.5, 38.5], [2.5, 70.5], [-10, 70.5],
  [-10, 58.5], [-18, 58.5], [-18, 61], [-32.3, 61], // notch for the jack; top-left corner left free for the top speaker
];
const UPPER_BOARD = [[-32.3, 22.5], [32.5, 22.5], [32.5, 38.5], [2.5, 38.5], [2.5, 57.5], [-32.3, 57.5]];
const VC_POLY = [[-31.8, 23], [32, 23], [32, 38], [2, 38], [2, 57], [-31.8, 57]];
const VC_TIM = [[-30, 24.8], [30.2, 24.8], [30.2, 36.2], [0.2, 36.2], [0.2, 55.2], [-30, 55.2]];

// Fasteners (all driven from the back, heads facing the back cover)
const BOARD_SCREWS = [[-31.55, 23.25], [31.75, 23.25], [31.75, 37.75], [1.75, 39.25], [1.75, 56.75], [-31.55, 56.75]];
const FLANGE_SCREWS = [58, 30, -10, -45].flatMap((y) => [[-32.6, y], [32.6, y]]);
const CAM_SCREWS = [[16.2, 68.8], [31.6, 46], [16.8, 42.5]];
const USB_SCREWS = [[-8, -69], [8, -69]];
const BTB_SCREWS = [[-10.6, 23.6], [24.6, 23.6]];

// Mid-frame cut-out at the bottom: fingerprint window, pocket for the display-driver tail and the channel
// that takes the display flex down to the battery (one outline, so the holes never overlap).
const MF_BOTTOM_CUT = [
  [-6, -72], [6, -72], [6, -62], [10.5, -62], [10.5, -50.7], [5.5, -50.7], [5.5, -51.75], [4.75, -51.75],
  [4.75, -44.25], [-4.75, -44.25], [-4.75, -53.75], [5.5, -53.75], [5.5, -60], [-6, -60],
];

const disc = (r, x, y) => new THREE.Shape().absarc(x, y, r, 0, Math.PI * 2, false);
const annulus = (ro, ri, x, y) => { const s = disc(ro, x, y); s.holes.push(circleHole(ri, x, y)); return s; };
/** x range on the given side, for a range a…b given on the right (+x) side. */
const sideX = (side, a, b) => (side > 0 ? [a, b] : [-b, -a]);
/** In the exploded view, move this sub-group with another part (plus an extra pull-out) instead of with its own part. */
const explodeWith = (obj, partId, add = [0, 0, 0]) => { obj.userData.explode = { with: partId, add }; return obj; };

/** Distance from a point to the nearest edge of a polygon. */
function edgeDist(x, y, poly) {
  let d = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i], [bx, by] = poly[(i + 1) % poly.length];
    const vx = bx - ax, vy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy)));
    d = Math.min(d, Math.hypot(x - ax - t * vx, y - ay - t * vy));
  }
  return d;
}

/** Mark a mesh as an outer casing: it turns see-through in "See inside" mode. */
const shell = (m) => { m.userData.shell = true; return m; };

/** Shield can between x0…x1, y0…y1 (a casing: see-through in "See inside"). */
const can = (x0, x1, y0, y1, z0, z1) => shell(box(x1 - x0, y1 - y0, (x0 + x1) / 2, (y0 + y1) / 2, z0, z1, M.shield(), 0.25));

/** Instanced spheres filling boxes [x0, x1, y0, y1, z0, z1] (zeolite beads in speaker back chambers). */
function beads(regions, r, step, mat) {
  const pts = [];
  for (const [x0, x1, y0, y1, z0, z1] of regions)
    for (let x = x0 + r; x <= x1 - r; x += step)
      for (let y = y0 + r; y <= y1 - r; y += step)
        for (let z = z0 + r; z <= z1 - r; z += step) pts.push([x + ((y * 7) % 1) * 0.1, y, z]);
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(r, 1), mat, pts.length);
  const m4 = new THREE.Matrix4();
  pts.forEach((p, i) => mesh.setMatrixAt(i, m4.makeTranslation(...p)));
  return mesh;
}

/** Stack of lens elements along Z inside a barrel: radii shrink from rFront to rBack. */
function lensStack(x, y, z0, z1, n, rFront, rBack) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0 : i / (n - 1);
    const z = z0 + (z1 - z0) * t;
    const r = rFront + (rBack - rFront) * t;
    out.push(cyl(r, x, y, z, z + 0.16, M.lensEl(), 32));
    out.push(ring(r + 0.25, r - 0.05, x, y, z + 0.16, z + 0.3, M.chipBlack())); // spacer
  }
  return out;
}

/** Walls of a polygon outline (thickness t, inside the outline), skipping [x, from, to] gaps on vertical edges. */
function walls(poly, t, z0, z1, mat, gaps = []) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i], [bx, by] = poly[(i + 1) % poly.length];
    const len = Math.hypot(bx - ax, by - ay), dx = (bx - ax) / len, dy = (by - ay) / len;
    const nx = -dy, ny = dx; // inward normal for a counter-clockwise outline
    let segs = [[0, len]];
    for (const [gx, from, to] of gaps) {
      if (Math.abs(dx) < 0.5 && Math.abs(ax - gx) < 0.01) {
        const a = (Math.min(from, to) - ay) * Math.sign(dy), b = (Math.max(from, to) - ay) * Math.sign(dy);
        segs = segs.flatMap(([s0, s1]) => [[s0, Math.min(s1, Math.min(a, b))], [Math.max(s0, Math.max(a, b)), s1]]).filter(([s0, s1]) => s1 - s0 > 0.5);
      }
    }
    for (const [s0, s1] of segs) {
      const cx = ax + dx * (s0 + s1) / 2 + nx * t / 2, cy = ay + dy * (s0 + s1) / 2 + ny * t / 2;
      const horiz = Math.abs(dx) > 0.5;
      out.push(box(horiz ? s1 - s0 : t, horiz ? t : s1 - s0, cx, cy, z0, z1, mat, 0.1));
    }
  }
  return out;
}

// Deterministic PRNG for passive-component scatter
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function pointInPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Scatter of tiny SMD passives merged into one mesh. avoid = [[x, y, w, h], …] */
function passives(seed, count, test, z0, avoid = [], down = false) {
  const r = rng(seed);
  const geos = [];
  let tries = 0;
  while (geos.length < count && tries++ < count * 20) {
    const x = -33 + r() * 66, y = -72 + r() * 144;
    if (!test(x, y)) continue;
    if (avoid.some(([ax, ay, aw, ah]) => Math.abs(x - ax) < aw / 2 + 0.6 && Math.abs(y - ay) < ah / 2 + 0.6)) continue;
    const big = r() > 0.85;
    const w = big ? 1.6 : 0.6 + r() * 0.4, h = big ? 0.8 : 0.3 + r() * 0.2, d = big ? 0.7 : 0.3;
    const g = new THREE.BoxGeometry(r() > 0.5 ? w : h, r() > 0.5 ? h : w, d);
    g.translate(x, y, down ? z0 - d / 2 : z0 + d / 2);
    geos.push(g);
  }
  if (!geos.length) return null;
  return new THREE.Mesh(mergeGeometries(geos), M.passive());
}
const keepOut = (pts, s) => pts.map(([x, y]) => [x, y, s, s]);

/** Package with a printed top marking; inside: substrate, solder bumps layer and the silicon die. */
function chip(w, h, x, y, z0, z1, lines, opts = {}) {
  const d = z1 - z0;
  const body = shell(box(w, h, x, y, z0, z1, M.chipBlack(), 0.12));
  const top = decal(w * 0.96, h * 0.96, x, y, z1 + 0.006, M.chip(chipTexture(lines, opts)));
  const sub = box(w * 0.98, h * 0.98, x, y, z0, z0 + d * 0.28, M.pcbDark(), 0.05);
  const die = box(w * 0.62, h * 0.62, x, y, z0 + d * 0.36, z0 + d * 0.7, M.silicon(), 0.02);
  return group(body, top, sub, die);
}

/** PCB outline with screw holes [x, y, r]. */
function boardShape(poly, holes) {
  const s = polyShape(poly);
  holes.forEach(([x, y, r]) => s.holes.push(circleHole(r, x, y)));
  return s;
}

// ── Artwork ──────────────────────────────────────────────────────────────
function screenTexture() {
  return paintTexture('screen', 600, 1334, (g, w, h) => {
    g.beginPath(); g.roundRect(0, 0, w, h, 66); g.clip();
    const grad = g.createLinearGradient(0, 0, w * 0.4, h);
    grad.addColorStop(0, '#060c24'); grad.addColorStop(0.42, '#1c2a6e'); grad.addColorStop(0.72, '#5b3a9a'); grad.addColorStop(1, '#e07a5a');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    // soft light ribbons
    g.globalAlpha = 0.16; g.strokeStyle = '#ffffff'; g.lineWidth = 2;
    for (let i = 0; i < 16; i++) {
      g.beginPath(); g.moveTo(-40, h * 0.58 + i * 16);
      g.bezierCurveTo(w * 0.3, h * 0.4 + i * 9, w * 0.62, h * 0.84 - i * 11, w + 40, h * 0.5 + i * 13);
      g.stroke();
    }
    g.globalAlpha = 1; g.fillStyle = '#fff';
    g.font = '600 30px Inter, system-ui, sans-serif';
    g.textAlign = 'left'; g.fillText('10:08', 40, 58);
    g.textAlign = 'right'; g.fillText('5G ▮▮▮ 87%', w - 36, 58);
    g.textAlign = 'center';
    g.font = '200 170px Inter, system-ui, sans-serif'; g.fillText('10:08', w / 2, 330);
    g.font = '500 34px Inter, system-ui, sans-serif'; g.fillText('Friday, December 18', w / 2, 392);
    // notification from the on-device security model
    const y = 470;
    g.globalAlpha = 0.2; g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(34, y, w - 68, 128, 30); g.fill();
    g.globalAlpha = 1; g.fillStyle = '#7cf2c8'; g.beginPath(); g.arc(84, y + 64, 22, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#0b1530'; g.font = '700 24px Inter, system-ui, sans-serif'; g.fillText('✓', 84, y + 73);
    g.fillStyle = '#fff'; g.textAlign = 'left';
    g.font = '600 27px Inter, system-ui, sans-serif'; g.fillText('Scam call blocked', 124, y + 54);
    g.globalAlpha = 0.85; g.font = '400 23px Inter, system-ui, sans-serif'; g.fillText('tOS Shield · checked on this phone', 124, y + 90);
    // assistant pill
    const py = h - 196;
    g.globalAlpha = 0.18; g.fillStyle = '#fff'; g.beginPath(); g.roundRect(70, py, w - 140, 76, 38); g.fill();
    g.globalAlpha = 1;
    const orb = g.createRadialGradient(118, py + 38, 2, 118, py + 38, 24);
    orb.addColorStop(0, '#ffffff'); orb.addColorStop(0.35, '#9be7ff'); orb.addColorStop(0.75, '#a98bff'); orb.addColorStop(1, 'rgba(255,140,120,0)');
    g.fillStyle = orb; g.beginPath(); g.arc(118, py + 38, 24, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; g.globalAlpha = 0.9;
    g.font = '500 28px Inter, system-ui, sans-serif'; g.fillText('Ask anything', 156, py + 48);
    g.globalAlpha = 0.6; g.fillRect(w / 2 - 70, h - 40, 140, 6);
    g.globalAlpha = 1;
    // punch hole (5 mm from top, 1.8 mm radius)
    g.fillStyle = '#000'; g.beginPath(); g.arc(w / 2, 47, 18, 0, Math.PI * 2); g.fill();
  });
}

function batteryTexture() {
  return paintTexture('battery', 620, 780, (g, w, h) => {
    g.fillStyle = '#23262c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2f343c'; g.fillRect(24, 24, w - 48, h - 48);
    g.fillStyle = '#7bdc65'; g.fillRect(24, 24, 12, h - 48);
    g.fillStyle = '#e8eaed'; g.textAlign = 'left';
    g.font = '700 44px Inter, system-ui, sans-serif'; g.fillText('Li-ion Si-C', 70, 110);
    g.font = '500 30px Inter, system-ui, sans-serif';
    ['6000 mAh  ·  23.3 Wh', '3.88 V nominal  ·  4.48 V max', 'Model KB-6000SC', '', 'Do not puncture · Do not heat above 60 °C', 'Stretch-release tabs: pull slowly ↓']
      .forEach((t, i) => g.fillText(t, 70, 180 + i * 48));
    g.strokeStyle = '#7bdc65'; g.lineWidth = 6; g.strokeRect(70, 520, 150, 80); g.fillRect(220, 545, 14, 30);
    g.fillStyle = '#7bdc65'; g.fillRect(80, 530, 100, 60);
  });
}

function logoTexture() {
  return paintTexture('logo', 512, 160, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '300 118px "Helvetica Neue", Inter, system-ui, sans-serif';
    if ('letterSpacing' in g) g.letterSpacing = '10px';
    g.fillText('talo', w / 2, h / 2 + 4);
  });
}

// ── Builders ─────────────────────────────────────────────────────────────
const B = {};

// Side band: a swept cross-section with ledges, then real cut-outs (CSG)
function bandProfile() {
  const ex = 0.9, ez = 1.5, seg = 8; // rounded front and back edges (elliptical, 0.9 × 1.5 mm)
  const p = [[0, ZB + ez, 1], [0, ZF - ez, 1]];
  for (let k = 1; k <= seg; k++) { const t = (k / seg) * Math.PI / 2; p.push([ex * (1 - Math.cos(t)), ZF - ez + ez * Math.sin(t), 1]); }
  p.push(
    [BAND.seat, ZF, 0], [BAND.seat, BAND.zFlange[1], 0],                              // glass / mid-frame seat
    [BAND.flange, BAND.zFlange[1], 0], [BAND.flange, BAND.zFlange[0], 0],             // mid-frame flange
    [BAND.wall, BAND.zFlange[0], 0], [BAND.wall, BAND.zBackLedge[1], 0],              // 1.4 mm wall (internal pocket)
    [BAND.backLedge, BAND.zBackLedge[1], 0], [BAND.backLedge, BAND.zBackLedge[0], 0], // back-plate ledge
    [BAND.seat, BAND.zBackLedge[0], 0], [BAND.seat, ZB, 0],
  );
  for (let k = 0; k < seg; k++) { const t = (k / seg) * Math.PI / 2; p.push([ex * (1 - Math.sin(t)), ZB + ez - ez * Math.cos(t), 1]); }
  return p;
}

function bandCutters() {
  const c = [], opt = { curveSegments: 10 };
  // stadium key holes and SIM slot through the side walls (0.15 mm clearance round the keys)
  for (const k of Object.values(L.keys)) c.push(prismGeo(stadiumShape(k.len + 0.3, 3.0, k.y, ZM), 'x', ...sideX(k.side, 33.4, 37), opt));
  c.push(prismGeo(stadiumShape(10.9, 2.7, L.simY, ZM), 'x', 33.4, 37, opt));
  // bottom edge: USB-C (stadium), speaker grille right, microphone + matching blind holes left
  c.push(prismGeo(stadiumShape(9.2, 3.5, 0, ZM), 'y', -76, -72.3, opt));
  const hole = (r, x, y0, y1) => prismGeo(disc(r, x, ZM), 'y', y0, y1, opt);
  for (let i = 0; i < 6; i++) c.push(hole(0.55, 11 + i * 2.2, -76, -72.3));
  for (let i = 0; i < 6; i++) c.push(hole(0.55, -11 - i * 2.2, -76, i ? -73.4 : -72.3));
  // top edge: headphone jack, top speaker grille, noise microphone
  c.push(hole(1.85, L.jackX, 72.3, 76));
  for (let i = 0; i < 4; i++) c.push(hole(0.55, -18.4 - i * 1.7, 72.3, 76));
  c.push(hole(0.4, 4, 72.3, 76));
  return c;
}

// Antenna splits: 1 mm slots through the band just past the flat edges, filled with glass-filled PBT
const antennaSlits = () => [-25.5, 25.5].flatMap((x) => [1, -1].map((s) => new THREE.BoxGeometry(1, 6, 12).translate(x, s * 73, ZM)));

let bandGeo = null;
function bandGeometry() {
  if (!bandGeo) {
    const base = sweepGeo(bandProfile(), W, H, CR, 24);
    const slits = antennaSlits();
    bandGeo = { body: csg(base, [['sub', [...bandCutters(), ...slits]]]), fills: csg(base, [['and', slits]]) };
  }
  return bandGeo;
}

B.frame = () => {
  const { body, fills } = bandGeometry();
  const al = M.alu();
  const band = rho(new THREE.Mesh(body, al), RHO.al7075);
  const fill = rho(new THREE.Mesh(fills, M.fill()), RHO.pbt);
  // screw tabs on the flange: the mid-frame is screwed down at 8 points
  const tabs = FLANGE_SCREWS.map(([x, y]) => rho(prism(annulus(1.2, 0.55, x, y), 'z', ...BAND.zFlange, al), RHO.al7075));
  return group(band, fill, tabs);
};

B.midframe = () => {
  const mg = M.magnesium();
  // 0.3 mm web across the whole phone (under the display)…
  const web = rrShape(MF.w, MF.h, MF.r);
  web.holes.push(
    circleHole(3.4, L.frontCam.x, L.frontCam.y), rrHole(3.6, 2.6, 0.6, L.prox.x, L.prox.y),
    rrHole(8, 2.6, 1, 0, 70.4), // earpiece acoustic port
    polyHole(MF_BOTTOM_CUT),
  );
  const parts = [rho(prism(web, 'z', 2.3, 2.6, mg), RHO.mg)];
  // …with a 1.4 mm rim, a pad over the vapour chamber and ribs underneath (z 2.0 … 2.3)
  const rim = csg(prismGeo(rrRing(MF.w, MF.h, MF.r, MF.w - 2.8, MF.h - 2.8, MF.r - 1.4), 'z', 2.0, 2.3, { curveSegments: 16 }),
    [['sub', new THREE.BoxGeometry(8.4, 2.6, 1).translate(0, 71.4, 2.15)]]);
  parts.push(rho(new THREE.Mesh(rim, mg), RHO.mg));
  parts.push(rho(prism(polyShape(VC_POLY), 'z', 2.0, 2.3, mg), RHO.mg));
  const ribs = [
    [64.5, 1, 0, -26.5], [64.5, 1, 0, -2.5], [64.5, 1, 0, 21.5], // across the battery
    [1, 66.6, 0, -10.7],                                         // along the middle, fingerprint window to the pad
    [25.6, 1, -19.4, -51], [21.2, 1, 21.6, -51],                 // below the battery
  ];
  ribs.forEach(([w, h, x, y]) => parts.push(rho(box(w, h, x, y, 2.0, 2.3, mg, 0.05), RHO.mg)));
  // bosses: board-stack screws, camera-bracket stand-offs, USB-C bracket
  BOARD_SCREWS.forEach(([x, y]) => parts.push(rho(prism(annulus(1.1, 0.5, x, y), 'z', 0.5, 2.0, mg), RHO.mg)));
  CAM_SCREWS.forEach(([x, y]) => parts.push(rho(prism(annulus(1.0, 0.45, x, y), 'z', -3.62, 2.3, mg), RHO.mg)));
  USB_SCREWS.forEach(([x, y]) => parts.push(rho(prism(annulus(0.95, 0.45, x, y), 'z', 1.03, 2.3, mg), RHO.mg)));
  return group(parts);
};

B.backPlate = () => {
  const i = L.island, g = L.rfPanel;
  const plate = slab(L.glassW, L.glassH, L.glassR, L.zBack, L.zBackGlassIn, M.backAlu(), {
    holes: [rrHole(i.w + 0.2, i.h + 0.2, i.r + 0.1, i.cx, i.cy), rrHole(g.w + 0.2, g.h + 0.2, g.r + 0.1, g.cx, g.cy)],
  });
  return group(rho(plate, RHO.al6013));
};

B.rfWindow = () => {
  const { cx, cy, w, h, r } = L.rfPanel;
  const panel = rho(prism(rrShape(w, h, r, cx, cy), 'z', L.zBack, L.zBackGlassIn, M.rfGlass(), { bevel: 0.08 }), RHO.glass);
  // laser-polished wordmark in the frosted glass, centred on the Qi2 coil
  const logo = decal(17, 5.3, L.coil.x, L.coil.y, L.zBack - 0.004, M.logo(logoTexture()), true);
  return group(panel, logo);
};

/** Polished, chamfered ring round a camera window (lathe profile, flush with the back). */
function lensRing(ri, ro, x, y, mat) {
  const pts = [[ri, -5.55], [ri, -5.74], [ri + 0.26, -6.0], [ro - 0.14, -6.0], [ro, -5.86], [ro, -5.55], [ri, -5.55]];
  const geo = new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), 64).rotateX(Math.PI / 2);
  geo.translate(x, y, 0);
  return rho(new THREE.Mesh(geo, mat), RHO.al7075);
}

B.cameraDeco = () => {
  const { cx, cy, w, h, r } = L.island;
  const { camMain: m, camUltra: u, camTele: t, flash: f, tof, rearMic } = L;
  // glossy glass panel, flush with the back plate (contrasts with the frosted Qi2 panel)
  const s = rrShape(w - 0.2, h - 0.2, r, cx, cy);
  s.holes.push(
    circleHole(5.6, m.x, m.y), circleHole(4.2, u.x, u.y), circleHole(4.0, t.x, t.y),
    circleHole(1.9, f.x, f.y), circleHole(1.3, tof.x, tof.y), circleHole(0.5, rearMic.x, rearMic.y),
  );
  const plate = rho(prism(s, 'z', L.zBack, L.zBackGlassIn, M.camGlass(), { bevel: 0.08 }), RHO.glass);
  const polish = M.aluPolish();
  const rings = [lensRing(5.6, 6.6, m.x, m.y, polish), lensRing(4.2, 5.0, u.x, u.y, polish), lensRing(4.0, 4.8, t.x, t.y, polish)];
  const sap = M.sapphire();
  const covers = [[m, 5.6], [u, 4.2], [t, 4.0]].map(([p, rr]) => rho(cyl(rr, p.x, p.y, -5.95, -5.75, sap, 64), RHO.sapphire));
  return group(plate, rings, covers,
    cyl(1.9, f.x, f.y, -5.98, -5.7, M.diffuser(), 40),         // flash diffuser
    cyl(1.3, tof.x, tof.y, -5.98, -5.7, M.sapphire(), 32),     // dToF / spectral window
    cyl(0.5, rearMic.x, rearMic.y, -5.5, -5.35, M.hole(), 16), // rear mic port
  );
};

B.antennas = () => {
  // the 4 band segments between the plastic splits are the cellular antennas (fed from the boards);
  // LDS antennas for Wi-Fi / GNSS inside
  const lds = M.flex(); lds.color.set('#a07a3a');
  return group(
    box(9, 1.2, -24, 66.5, 1.45, 1.65, lds, 0.05), // Wi-Fi/BT on top of the top speaker box
    box(0.3, 8, 33.0, 52, -2.0, 0.0, lds, 0.05),   // GNSS L1/L5 on the right inner wall
    box(0.3, 8, -33.0, 4, -2.0, 0.0, lds, 0.05),   // diversity / UWB-ready, left wall
  );
};

B.coverGlass = () => {
  const glass = rho(prism(rrShape(L.glassW, L.glassH, L.glassR), 'z', ...L.zCover, M.coverGlass(), { bevel: 0.12 }), RHO.glass);
  glass.renderOrder = 2; // drawn after the other see-through meshes it covers
  // black ink border printed inside the glass, just outside the active area
  const ink = prism(rrRing(L.glassW - 0.3, L.glassH - 0.3, L.glassR - 0.15, 63.6, 141.2, 7.1), 'z', 3.745, 3.75, M.ink());
  // display frame: glass-filled PC rim bonded round the glass, sits on the mid-frame (notch = earpiece path)
  const frameGeo = csg(prismGeo(rrRing(MF.w, MF.h, MF.r, 66.0, 143.6, 8.5), 'z', 2.6, 3.7, { curveSegments: 16 }),
    [['sub', new THREE.BoxGeometry(10, 3, 1.4).translate(0, 72, 3.15)]]);
  const frame = rho(new THREE.Mesh(frameGeo, M.plastic()), RHO.pc);
  return group(glass, ink, frame);
};

B.oled = () => {
  const [z0, z1] = L.zPanel;
  const body = shell(slab(65.6, 143.2, 8.2, z0, z1, M.oledBack()));
  const screen = decal(63.4, 141.0, 0, 0, z1 + 0.01, M.screen(screenTexture()));
  // panel stack, back to front: cushion, copper heat-spread film, LTPO backplane, RGB emitters,
  // thin-film encapsulation, circular polariser
  const layer = (a, b, mat, inset = 0.4) => slab(65.6 - inset * 2, 143.2 - inset * 2, 8.2 - inset, a, b, mat);
  // chip-on-panel tail bent under the panel, display driver IC, and the flex to the main board: through the
  // mid-frame pocket and channel, down past the battery's lower edge, along the battery in its swelling gap
  const f = M.flex(), x = 8, w = 4.6;
  const tail = [
    box(10, 0.22, 0, -71.66, 2.45, 2.72, f, 0.05),
    box(10, 9.6, 0, -66.8, 2.45, 2.55, f, 0.05),
    chip(9, 1.3, 0, -66, 2.2, 2.45, [['DDIC', 0.6]], { w: 512, h: 96 }),
    box(10.3, 2.0, 5.15, -61, 2.45, 2.55, f, 0.05),
    box(w, 8.65, x, -55.675, 2.45, 2.55, f, 0.05),
    box(w, 0.3, x, -51.5, 1.5, 2.55, f, 0.05),
    box(w, 73.6, x, -14.85, 1.5, 1.62, f, 0.05),
    box(w, 0.3, x, 21.8, -4.05, 1.62, f, 0.05),
    box(w, 2.5, x, 22.9, -4.05, -3.9, f, 0.05),
  ];
  return group(body, screen, tail,
    layer(z0 + 0.05, z0 + 0.30, M.foam()),
    layer(z0 + 0.32, z0 + 0.50, M.copper()),
    layer(z0 + 0.52, z0 + 0.62, M.silicon()),
    layer(z0 + 0.64, z0 + 0.70, M.oledLayer()),
    layer(z0 + 0.72, z0 + 0.80, M.lensEl()),
    layer(z0 + 0.82, z0 + 0.92, M.chipBlack()),
  );
};

B.fingerprint = () => {
  const { x, y } = L.fingerprint;
  return group(
    box(8.6, 8.6, x, y, 2.25, 2.58, M.chipBlack(), 0.1),
    decal(8, 8, x, y, 2.585, M.chip(chipTexture([['3D SONIC', 0.18], ['GEN 2', 0.14]], { bg: '#202226' }))),
    box(3.0, 2.0, 5.5, -52.75, 2.45, 2.55, M.flex(), 0.05), // joins the display flex in the channel
  );
};

const VC_CUTS = [...BOARD_SCREWS, [-32.6, 30], [32.6, 30], [-32.6, 58]];

B.vaporChamber = () => {
  const cut = (r, z0, z1) => VC_CUTS.map(([x, y]) => prismGeo(disc(r, x, y), 'z', z0, z1, { curveSegments: 16 }));
  // L-shaped vapour chamber over the whole board sandwich, notched round the screw bosses
  const env = shell(new THREE.Mesh(csg(prismGeo(polyShape(VC_POLY), 'z', 1.55, 1.95), [['sub', cut(1.3, 1.5, 2.0)]]), M.copper()));
  const inner = [[-31.3, 23.5], [31.5, 23.5], [31.5, 37.5], [1.5, 37.5], [1.5, 56.5], [-31.3, 56.5]];
  const wick = new THREE.Mesh(csg(prismGeo(polyShape(inner), 'z', 1.6, 1.65), [['sub', cut(1.7, 1.55, 1.7)]]), M.foam());
  const pts = [];
  for (let x = -31; x < 31; x += 2.4) for (let y = 24; y < 56.5; y += 2.4)
    if (pointInPoly(x, y, inner) && VC_CUTS.every(([cx, cy]) => Math.hypot(x - cx, y - cy) > 2)) pts.push([x, y]);
  const pg = new THREE.CylinderGeometry(0.22, 0.22, 0.24, 8); pg.rotateX(Math.PI / 2);
  const pillars = new THREE.InstancedMesh(pg, M.copper(), pts.length);
  const m4 = new THREE.Matrix4();
  pts.forEach(([x, y], i) => pillars.setMatrixAt(i, m4.makeTranslation(x, y, 1.79)));
  // graphite: under the mid-frame over the battery, and inside the Qi2 panel (hole over the coils)
  const top = slab(60, 70, 4, 1.95, 1.99, M.graphite(), { cx: 0, cy: L.battery.cy });
  const back = slab(63, 104, 6, -5.29, -5.25, M.graphite(), { cx: 0, cy: L.rfPanel.cy, holes: [circleHole(30.6, L.coil.x, L.coil.y)] });
  return group(env, wick, pillars, top, back);
};

B.boardLower = () => {
  const holes = [...BOARD_SCREWS.map(([x, y]) => [x, y, 0.6]), ...BTB_SCREWS.map(([x, y]) => [x, y, 0.55])];
  const pcb = prism(boardShape(LOWER_BOARD, holes), 'z', -3.2, -2.4, M.pcb());
  const inPoly = (x, y) => pointInPoly(x, y, LOWER_BOARD) && edgeDist(x, y, UPPER_BOARD) > 2.4; // clear of the interposer walls
  const top = passives(7, 190, inPoly, -2.4, [[-22.25, 30.5, 18, 12], [9, 30, 7, 6], [-3.5, 64.5, 13, 10], [26, 31, 16, 12]]);
  const bottom = passives(71, 220, (x, y) => pointInPoly(x, y, LOWER_BOARD), -3.2,
    [[20, 23.6, 7, 3], [-6, 23.6, 7, 3], [8, 23.6, 7, 3], ...keepOut([...BOARD_SCREWS, ...BTB_SCREWS], 2.6)], true);
  // Double-sided and fully shielded, like a production board: cans between the boards (top side)…
  const cavity = [
    can(-30.75, -13.75, 25, 36, -2.4, -1.35), // cellular power amplifiers
    can(-12, -1.5, 25, 36.5, -2.4, -1.35),    // NFC + secure element
    can(0, 18, 25, 35.6, -2.4, -1.35),        // charging (65 W switched-cap); the SIM tray slides in to its right
    can(-17, 0, 37, 56, -2.4, -1.35),         // RF transceiver
  ];
  // …and on the bottom side, facing the back (0.7 mm insulating gap + graphite keep the back cool)
  const under = [
    can(-31, -1.5, 25.5, 37.5, -4.6, -3.2), can(0, 30.5, 25.5, 37, -4.6, -3.2), can(-17, 0, 39, 57, -4.6, -3.2),
    can(-30.2, -19, 39, 60, -4.6, -3.2), can(-9.5, 1.5, 59, 69.5, -4.6, -3.2),
  ];
  const chips = [chip(5, 5, -12, 46, -4.55, -4.05, [['PMIC', 0.3]]), chip(4, 4, 18.5, 31, -4.55, -4.1, [['BUCK', 0.3]]), chip(6, 4, -20, 30, -4.55, -4.1, [['FILTERS', 0.22]])];
  const btb = [20, -6, 8].map((x) => box(6, 2.2, x, 23.6, -3.9, -3.2, M.plastic(), 0.1)); // battery, main flex, display
  const gold = M.gold();
  const screwPads = BOARD_SCREWS.map(([x, y]) => ring(1.1, 0.6, x, y, -3.22, -3.2, gold)); // grounded screw pads
  return group(pcb, top, bottom, cavity, under, chips, btb, screwPads);
};

// Interposer ring between the two boards (open where the SIM tray slides in), with a clearance hole wherever a
// board screw passes through it on its way to the mid-frame boss.
B.interposer = () => group(walls(UPPER_BOARD, 1.5, -2.4, -0.3, M.pcbDark(), [[32.5, L.simY - 5.5, L.simY + 5.5]]).map((m) => {
  const g = m.geometry.clone().translate(m.position.x, m.position.y, m.position.z);
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  const through = BOARD_SCREWS.filter(([x, y]) => x > min.x - 0.7 && x < max.x + 0.7 && y > min.y - 0.7 && y < max.y + 0.7);
  if (!through.length) return m;
  const drills = through.map(([x, y]) => new THREE.CylinderGeometry(0.62, 0.62, 4, 24).rotateX(Math.PI / 2).translate(x, y, -1.35));
  return new THREE.Mesh(csg(g, [['sub', drills]]), m.material);
}));

B.boardUpper = () => {
  const pcb = prism(boardShape(UPPER_BOARD, BOARD_SCREWS.map(([x, y]) => [x, y, 0.6])), 'z', -0.3, 0.5, M.pcb());
  const inPoly = (x, y) => pointInPoly(x, y, UPPER_BOARD);
  const smd = passives(42, 210, inPoly, 0.5, [
    [-13, 44, 14, 14], [-11.5, 28.5, 12, 11], [-26.7, 37.15, 10.5, 26], [-2.5, 50, 8, 8], [21.75, 28.75, 18.5, 10.5],
    [28.5, 35.5, 5, 3], [20, 35.5, 5, 3], [10, 35.5, 5, 3], [2, 29, 7.4, 7.4], ...keepOut(BOARD_SCREWS, 2.8),
  ]);
  // underside, inside the sandwich (clear of the interposer walls and the SIM tray)
  const under = passives(43, 160, (x, y) => inPoly(x, y) && edgeDist(x, y, UPPER_BOARD) > 1.9, -0.3, [[25.5, 31, 15, 12]], true);
  const underCans = [
    can(-30.5, -14, 24.5, 36.5, -1.15, -0.3), can(-12, -1.5, 24.5, 36.5, -1.15, -0.3),
    can(0, 17, 24.5, 36, -1.15, -0.3), can(-17, 0, 38, 56, -1.15, -0.3),
  ];
  // nano-SIM reader on the underside: spring contacts press on the card from above
  const gold = M.gold();
  const reader = [box(10, 9, 25.5, 31, -0.55, -0.3, M.plastic(), 0.1)];
  for (let i = 0; i < 6; i++) reader.push(box(0.5, 2.4, 22.5 + (i % 3) * 3, 31 + (i < 3 ? -2 : 2), -0.6, -0.55, gold, 0.02));
  const btb = [28.5, 20, 10].map((x) => box(4.4, 2.2, x, 35.5, 0.5, 1.15, M.plastic(), 0.1)); // camera connectors
  const topCans = [
    can(-31.4, -22, 24.8, 49.5, 0.5, 1.45), // PMIC / DAC
    can(13, 30.5, 24, 33.5, 0.5, 1.45),     // Wi-Fi front-end modules
  ];
  return group(pcb, smd, under, underCans, reader, btb, topCans);
};

B.soc = () => group(
  box(12.6, 12.6, -13, 44, 0.5, 0.85, M.pcbDark(), 0.1),
  chip(11.6, 11.6, -13, 44, 0.85, 1.05, [['SNAPDRAGON', 0.12], ['8 ELITE', 0.16], ['SM8750', 0.1]], { fg: '#e9e1d2', logo: true }),
);

B.ram = () => chip(12.0, 12.0, -13, 44, 1.08, 1.5, [['LPDDR5X', 0.14], ['12 GB', 0.2], ['10667 MT/s', 0.09]], { fg: '#cfd4da' });

B.ufs = () => {
  const x = -11.5, y = 28.5, z0 = 0.5, z1 = 1.3;
  const body = shell(box(11, 9, x, y, z0, z1, M.chipBlack(), 0.12));
  const top = decal(10.5, 8.6, x, y, z1 + 0.006, M.chip(chipTexture([['UFS 4.1', 0.18], ['256 GB', 0.22]], { fg: '#cfd4da' })));
  // 4 stacked NAND dies (staircase for wire bonds) + controller
  const dies = [0, 1, 2, 3].map((i) => box(8, 6.6, x + 0.6 - i * 0.35, y + 0.4, z0 + 0.14 + i * 0.14, z0 + 0.24 + i * 0.14, M.silicon(), 0.02));
  return group(body, top, box(10.8, 8.8, x, y, z0, z0 + 0.12, M.pcbDark(), 0.05), dies, box(2.2, 2.2, x - 3.8, y - 3, z0 + 0.14, z0 + 0.26, M.silicon(), 0.02));
};

B.pmic = () => group(
  chip(6, 6, -27, 46, 0.5, 1.0, [['PM8750', 0.22]]),
  chip(5, 5, -27, 36, 0.5, 0.95, [['PMK8750', 0.2]]),
);

B.wifi = () => group(
  shell(box(7.4, 7.4, -2.5, 50, 0.5, 1.4, M.shield(), 0.2)),
  decal(5, 2.2, -2.5, 50, 1.41, M.chip(chipTexture([['FC7900', 0.6]], { bg: '#aeb3ba', fg: '#2a2d31', w: 256, h: 112 }))),
  box(5, 5, -2.5, 50, 0.5, 0.95, M.silicon(), 0.05),
  chip(5, 4, 25, 30, 0.5, 1.05, [['FEM', 0.3], ['5/6 GHz', 0.18]]), // Wi-Fi 7 front-end modules
  chip(5, 4, 16, 30, 0.5, 1.05, [['FEM', 0.3], ['2.4 GHz', 0.18]]),
);

B.dac = () => chip(4, 4, -27, 27.5, 0.5, 0.9, [['CIRRUS', 0.2], ['CS43131', 0.2]]);

// OpenTitan discrete root of trust (D21), in its own shield can next to the storage
B.secureChip = () => group(
  can(-1.2, 5.2, 25.8, 32.2, 0.5, 1.3),
  chip(4.2, 4.2, 2, 29, 0.5, 0.95, [['OPENTITAN', 0.13], ['EARL GREY', 0.11], ['RoT', 0.16]], { fg: '#d9dde3' }),
);

B.rfTransceiver = () => chip(7.6, 7.6, -6, 41, -2.4, -1.6, [['SDR', 0.3], ['X80 RF', 0.18]]);

B.pam = () => group(
  chip(6.5, 9, -27, 30, -2.4, -1.6, [['PAMiD', 0.2], ['MHB', 0.14]]),
  chip(6.5, 9, -18, 30, -2.4, -1.6, [['PAMiD', 0.2], ['LB', 0.14]]),
);

B.charger = () => group(
  chip(6, 5, 9, 30, -2.4, -1.8, [['SC 2:1', 0.22], ['65W', 0.18]]),
  chip(4, 4, -9, 33, -2.4, -1.9, [['NFC', 0.3]]),
  chip(3.5, 3.5, -9, 27, -2.4, -1.95, [['eSE', 0.3]]),
);

B.battery = () => {
  const { cx, cy, w, h, z0, z1 } = L.battery;
  const pouch = shell(slab(w, h, 2.5, z0, z1, M.battery(null), { cx, cy, bevel: 0.4, bevelSize: 0.3 }));
  pouch.material.color.set('#2a2e35');
  const label = decal(w - 4, h - 4, cx, cy, z0 - 0.01, M.battery(batteryTexture()), true);
  // stacked electrodes: graphite/Si-C anode on copper, separator, NMC cathode on aluminium
  const layers = [];
  const n = 13, a = z0 + 0.35, b = z1 - 0.35, st = (b - a) / n, ly = cy - 0.6;
  for (let i = 0; i < n; i++) {
    const zz = a + i * st;
    layers.push(slab(w - 2.4, h - 4.6, 1.6, zz, zz + st * 0.38, M.anode(), { cx, cy: ly }));
    layers.push(slab(w - 2.0, h - 4.2, 1.6, zz + st * 0.38, zz + st * 0.5, M.separator(), { cx, cy: ly }));
    layers.push(slab(w - 2.8, h - 5.0, 1.6, zz + st * 0.5, zz + st * 0.88, M.cathode(), { cx, cy: ly }));
  }
  const tabs = [-8, 8].map((x, i) => box(5, 3.2, x, cy + h / 2 - 2.0, z0 + 1.6, z0 + 1.75, i ? M.steel() : M.copper(), 0.05));
  const pcm = box(36, 2.2, 0, cy + h / 2 - 0.6, z0 + 1.2, z0 + 3.0, M.pcbDark(), 0.2);
  const tab = box(6, 3.8, 20, cy + h / 2 + 2.1, -4.05, -3.9, M.flex(), 0.05); // to the board's bottom-side connector
  // stretch-release adhesive strips under the cell, with blue pull tabs at the bottom
  const blue = M.rubber(); blue.color.set('#2d6cdf');
  const tape = M.tape();
  const strips = [-3, 3].flatMap((x) => [
    box(5, h - 6, x, cy - 1.5, -4.78, -4.71, tape, 0.02),
    box(5, 1.3, x, cy - h / 2 - 0.75, z0 - 0.05, z0 + 0.05, blue, 0.02),
  ]);
  return group(pouch, label, layers, tabs, pcm, tab, strips);
};

B.wireless = () => {
  const { x, y } = L.coil;
  const parts = [ring(22, 8.5, x, y, -4.84, -4.78, M.ferrite())];
  const cu = M.copper();
  for (let i = 0; i < 9; i++) { const r0 = 9 + i * 1.4; parts.push(ring(r0 + 1.05, r0, x, y, -5.10, -4.84, cu)); }
  // segmented magnet ring
  const mag = M.magnet();
  for (let i = 0; i < 18; i++) {
    const a0 = (i / 18) * Math.PI * 2 + 0.03, a1 = ((i + 1) / 18) * Math.PI * 2 - 0.03;
    const s = new THREE.Shape();
    s.absarc(x, y, 27.6, a0, a1, false);
    s.absarc(x, y, 25.4, a1, a0, true);
    parts.push(prism(s, 'z', -5.12, -4.80, mag));
  }
  parts.push(box(7, 2.6, x, y - 31.5, -5.12, -4.80, M.magnet(), 0.2)); // orientation magnet
  parts.push(box(3, 14, x + 23, y + 18, -4.92, -4.84, M.flex(), 0.05)); // coil flex
  // NFC loop antenna around the Qi2 magnets, on its own flex ring
  parts.push(ring(29.8, 28.6, x, y, -5.0, -4.95, M.copper()));
  parts.push(ring(30.2, 28.2, x, y, -5.05, -5.0, M.flex()));
  return group(parts);
};

B.camMain = () => {
  const { x, y } = L.camMain;
  return group(
    shell(box(12.5, 12.5, x, y, -3.6, -0.2, M.plastic(), 0.6)),
    shell(box(12.9, 12.9, x, y, -0.2, 1.3, M.shield(), 0.5)),
    shell(cyl(5.2, x, y, -5.7, -1.7, M.chipBlack())),
    cyl(4.4, x, y, -5.74, -5.6, M.lens()),
    ring(5.2, 4.4, x, y, -5.74, -5.7, M.chipBlack()),                  // lens retainer
    ring(5.8, 5.25, x, y, -5.35, -5.0, M.foam()),                       // dust gasket under the camera panel
    lensStack(x, y, -5.45, -2.3, 8, 4.3, 3.2),                          // 8P lens
    [-1, 1].flatMap((s) => [box(1.0, 7, x + s * 5.65, y, -3.4, -1.9, M.magnet(), 0.1), box(7, 1.0, x, y + s * 5.65, -3.4, -1.9, M.magnet(), 0.1)]),
    ring(5.75, 5.3, x, y, -3.2, -2.2, M.copper()),                      // AF voice coil
    box(8.2, 8.2, x, y, -1.45, -1.25, M.irFilter(), 0.05),              // IR-cut filter
    box(9.8, 7.4, x, y, -1.0, -0.86, M.sensorDie(), 0.02),              // 1/1.3" sensor
    box(11, 10, x, y, -0.86, -0.55, M.ceramic(), 0.1),                  // sensor substrate
    slab(11.8, 11.8, 0.6, -0.55, -0.42, M.steel(), { cx: x, cy: y, holes: [rrHole(10.6, 10.6, 0.4, x, y)] }), // sensor-shift OIS stage
    box(3.6, 21, 28.5, 45.5, 1.3, 1.42, M.flex(), 0.05),                // flex to the board connector
  );
};

B.camUltra = () => {
  const { x, y } = L.camUltra;
  return group(
    shell(box(9.5, 9.5, x, y, -3.4, 0.6, M.plastic(), 0.5)),
    shell(cyl(3.9, x, y, -5.7, -1.4, M.chipBlack())),
    cyl(3.0, x, y, -5.74, -5.6, M.lens()),
    ring(4.5, 3.95, x, y, -5.35, -5.0, M.foam()),
    lensStack(x, y, -5.45, -2.0, 6, 3.1, 2.3),
    [-1, 1].map((s) => box(0.8, 5, x + s * 4.3, y, -3.0, -1.6, M.magnet(), 0.1)),
    box(6.2, 6.2, x, y, -1.15, -0.95, M.irFilter(), 0.05),
    box(5.6, 4.4, x, y, -0.6, -0.48, M.sensorDie(), 0.02),
    box(8, 7.5, x, y, -0.48, -0.2, M.ceramic(), 0.1),
    box(3.5, 13, 20, 41.5, 1.3, 1.42, M.flex(), 0.05),
  );
};

B.camTele = () => {
  const { x, y } = L.camTele;
  const housing = shell(box(8.6, 28, x, 53.5, -3.4, 1.4, M.plastic(), 0.5));
  housing.material.transparent = true; housing.material.opacity = 0.55; housing.material.depthWrite = false;
  // prism under the window, lens elements along Y, sensor at the far end
  const wedge = new THREE.BufferGeometry();
  const p = [[-3, 2.8, -3.0], [3, 2.8, -3.0], [-3, -2.8, -3.0], [3, -2.8, -3.0], [-3, -2.8, 1.0], [3, -2.8, 1.0]];
  wedge.setAttribute('position', new THREE.Float32BufferAttribute(p.flat(), 3));
  wedge.setIndex([0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5, 0, 4, 2, 1, 3, 5, 0, 1, 4, 1, 5, 4]);
  wedge.computeVertexNormals();
  const prismMat = M.lens(); prismMat.color.set('#3a5a7a'); prismMat.transparent = true; prismMat.opacity = 0.8;
  const prismMesh = new THREE.Mesh(wedge, prismMat);
  prismMesh.position.set(x, y, 0);
  const lensMat = M.lens(); lensMat.color.set('#4a6e8e');
  const lenses = [56, 53, 50.5, 48].map((ly, i) => cylY(2.2 - i * 0.1, x, ly - 0.5, ly + 0.5, -1.0, lensMat)); // inside the 4.8 mm housing
  return group(housing, prismMesh, lenses,
    box(7.4, 1.2, x, 41, -3.0, 1.0, M.chipBlack(), 0.1),   // sensor
    box(8.2, 0.5, x, 40.35, -3.1, 1.1, M.ceramic(), 0.05), // sensor substrate
    cyl(3.8, x, y, -5.7, -3.4, M.chipBlack()),             // window barrel
    cyl(3.2, x, y, -5.74, -5.6, M.lens()),
    ring(4.3, 3.85, x, y, -5.35, -5.0, M.foam()),
    [-1, 1].map((s) => box(1.2, 4, x + s * 3.4, y, -2.6, 0.6, M.copper(), 0.2)), // prism-shift OIS coils
    box(3.5, 4.4, x, 37.2, 1.3, 1.42, M.flex(), 0.05),
  );
};

B.camFront = () => {
  const { x, y } = L.frontCam;
  return group(
    shell(box(6.6, 6.6, x, y, 0.4, 1.4, M.plastic(), 0.4)),
    shell(cyl(2.9, x, y, 1.4, 2.55, M.chipBlack())),
    cyl(1.6, x, y, 2.55, 2.6, M.lens()),
    lensStack(x, y, 2.3, 1.5, 4, 1.7, 1.3),
    box(4.6, 3.6, x, y, 0.75, 0.85, M.sensorDie(), 0.02),
    box(5.6, 5.6, x, y, 0.45, 0.75, M.ceramic(), 0.1),
    box(3, 4, x, y - 5, 0.4, 0.55, M.flex(), 0.05),
  );
};

B.flash = () => {
  const { flash: f, tof } = L;
  return group(
    cyl(1.8, f.x, f.y, -5.65, -4.6, M.led()),
    box(2.0, 2.0, tof.x, tof.y, -5.65, -4.6, M.chipBlack(), 0.2),
    box(10, 3, (f.x + tof.x) / 2 + 0.5, f.y, -4.6, -4.4, M.flex(), 0.05),
  );
};

B.speakerBottom = () => {
  const dx = 16.5, dy = -63.5; // 1115 driver
  return group(
    // enclosure fills the bottom-right corner and reaches over the USB board: ≈ 3 cc back volume
    shell(box(21.4, 20.2, 19.7, -60.9, -5.0, 1.8, M.speaker(), 3.5)),
    shell(box(6.8, 6.2, -12.6, -67.4, -2.55, 1.8, M.speaker(), 1.2)), // chamber section left of the USB-C bracket
    shell(box(23, 12, -4.5, -58.3, -2.55, 1.8, M.speaker(), 1.5)),
    shell(box(3, 4, 8, -55, -2.55, 1.8, M.speaker(), 0.4)),
    shell(box(15.2, 11.2, dx, dy, -3.6, 0.8, M.chipBlack(), 0.6)),     // driver basket
    box(9, 5.5, dx, dy, -3.4, -1.9, M.magnet(), 0.3),
    box(9.4, 5.9, dx, dy, -1.9, -1.6, M.steel(), 0.1),
    slab(10.6, 7.0, 1.0, -1.6, -0.4, M.copper(), { cx: dx, cy: dy, holes: [rrHole(10.0, 6.4, 0.8, dx, dy)] }), // voice coil
    slab(13.4, 9.4, 2, 0.4, 0.55, M.diaphragm(), { cx: dx, cy: dy }),
    box(12.6, 3.7, dx, -71.05, ZM - 1.0, ZM + 1.0, M.speaker(), 0.3),  // port to the grille in the band
    box(12.6, 0.06, dx, -72.86, ZM - 0.9, ZM + 0.9, M.mesh(), 0.02),   // IP68 acoustic mesh
    beads([[24.5, 30, -70, -51.5, -4.6, 1.3], [9.5, 23.5, -57.5, -51.5, -4.6, 1.3], [-15.5, -9.7, -70, -64.6, -2.2, 1.3], [-15.5, 6.5, -63.8, -52.8, -2.2, 1.3]], 0.32, 0.9, M.zeolite()),
  );
};

// Top stereo speaker (balanced stereo, D16): boxed driver in the top-left corner (seen from the screen),
// firing through a grille in the top edge, centred in the thickness like the jack.
B.speakerTop = () => {
  const { x, y, w, h } = L.topSpeaker;
  const dx = x + 1, dy = y - 0.3;
  return group(
    shell(box(w, h, x, y, -5.0, 1.4, M.speaker(), 3)),
    shell(box(9.4, 7.4, dx, dy, -2.4, 0.9, M.chipBlack(), 0.5)),
    box(6, 3.6, dx, dy, -2.2, -1.1, M.magnet(), 0.2),
    box(6.3, 3.9, dx, dy, -1.1, -0.9, M.steel(), 0.1),
    slab(7, 4.8, 0.8, -0.9, 0.1, M.copper(), { cx: dx, cy: dy, holes: [rrHole(6.5, 4.3, 0.6, dx, dy)] }),
    slab(8.8, 6.8, 1.6, 0.65, 0.78, M.diaphragm(), { cx: dx, cy: dy }),
    beads([[x - 5.8, x + 6, y - 4.2, y + 4.2, -4.7, -2.6]], 0.3, 0.85, M.zeolite()),
    box(7, 2.2, -21.1, 71.8, ZM - 0.9, ZM + 0.9, M.speaker(), 0.4), // port to the grille
    box(7, 0.06, -21.1, 72.86, ZM - 0.8, ZM + 0.8, M.mesh(), 0.02),
  );
};

B.earpiece = () => group(
  shell(box(11, 2.4, 0, 70.3, 0.6, 2.0, M.speaker(), 0.6)),
  box(8, 1.8, 0, 70.3, 2.0, 2.04, M.mesh(), 0.02),
  box(7, 1.4, 0, 70.2, 0.75, 1.1, M.magnet(), 0.1),
  box(9.4, 1.9, 0, 70.2, 1.6, 1.68, M.diaphragm(), 0.05),
  shell(box(12, 9, -3.5, 64.5, -2.3, 0.3, M.speaker(), 1.2)), // back chamber under the front camera
  beads([[-9.2, 2.2, 60.3, 68.7, -2.0, 0.0]], 0.3, 0.85, M.zeolite()),
  box(2.5, 1.2, 0, 69.4, -0.5, 0.9, M.speaker(), 0.2),       // duct to the receiver
);

B.jack = () => {
  const x = L.jackX, z = ZM; // opening centred between the front and back edges of the top face
  return group(
    shell(box(6.2, 13.5, x, 65.8, z - 2.1, z + 2.1, M.plastic(), 0.6)),
    prism(annulus(2.05, 1.78, x, z), 'y', 71.4, 72.55, M.gold()),
    cylY(1.75, x, 60.5, 72.5, z, M.hole(), 28),                    // plug cavity
    prism(annulus(2.7, 1.86, x, z), 'y', 72.55, 72.9, M.gasket()), // silicone seal against the band
    [61, 63, 65, 67].map((yy) => box(6.8, 0.6, x, yy, z + 1.3, z + 1.6, M.gold(), 0.05)),
    [61.5, 64, 66.5].map((yy, i) => box(0.3, 1.6, x + (i % 2 ? 1.9 : -1.9), yy, z - 0.6, z + 1.3, M.steel(), 0.05)), // spring contacts
  );
};

B.mics = () => {
  // MEMS microphones: metal lid, MEMS membrane die and ASIC inside; side-port mics face their band holes
  const mems = (x, y, w, h, z0, z1) => [
    shell(box(w, h, x, y, z0, z1, M.shield(), 0.15)),
    box(w * 0.4, h * 0.6, x - w * 0.2, y, z0, z0 + (z1 - z0) * 0.6, M.silicon(), 0.02),
    box(w * 0.3, h * 0.5, x + w * 0.22, y, z0, z0 + (z1 - z0) * 0.4, M.chipBlack(), 0.02),
  ];
  const f = M.flex();
  return group(
    mems(-11, -72.4, 2.75, 0.9, ZM - 0.93, ZM + 0.93), // voice mic, behind the left grille on the bottom edge
    box(2.4, 0.12, -11, -71.88, -3.65, ZM - 0.93, f, 0.03),
    box(2.4, 1.0, -11, -71.4, -3.65, -3.53, f, 0.03),
    mems(4, 72.4, 2.75, 0.9, ZM - 0.93, ZM + 0.93),    // noise mic, top edge
    box(2.4, 0.12, 4, 71.88, -2.4, ZM - 0.93, f, 0.03),
    box(3.2, 1.6, 2.4, 71.1, -2.4, -2.28, f, 0.03),
    mems(L.rearMic.x, L.rearMic.y, 2.4, 2, -4.2, -3.6), // rear mic (video / zoom audio), port in the camera panel
    box(1.6, 1.8, 2.0, L.rearMic.y, -3.6, -3.48, f, 0.03),
  );
};

B.usbc = () => {
  // USB-C receptacle: stadium steel shell (8.94 × 3.26 mm), centred in width and thickness
  const z = ZM, steel = M.steel(), cover = M.steel();
  const outline = stadiumShape(8.94, 3.26, 0, z);
  outline.holes.push(stadiumHole(8.34, 2.66, 0, z));
  const gold = M.gold(), contacts = [];
  for (let i = 0; i < 12; i++) {
    const cx = -2.75 + i * 0.5;
    contacts.push(box(0.25, 3.0, cx, -71.9, z + 0.35, z + 0.42, gold, 0.02), box(0.25, 3.0, cx, -71.9, z - 0.42, z - 0.35, gold, 0.02));
  }
  return group(
    shell(prism(outline, 'y', -74.0, -66.6, cover)),
    shell(prism(stadiumShape(8.94, 3.26, 0, z), 'y', -66.6, -66.3, cover)),           // closed back
    shell(box(6.69, 7.0, 0, -70.15, z - 0.35, z + 0.35, M.plastic(), 0.12)),           // tongue
    box(6.3, 6.4, 0, -70.3, z - 0.06, z + 0.06, steel, 0.02),                         // mid-plate
    contacts,
    [-1, 1].flatMap((s) => [box(0.8, 1.6, s * 4.85, -67.4, -3.65, z - 1.2, steel, 0.1), box(0.8, 1.6, s * 4.85, -72.2, -3.65, z - 1.2, steel, 0.1)]), // shell legs
    prism(rrRing(9.9, 4.2, 2.1, 8.98, 3.3, 1.65, 0, z), 'y', -72.9, -72.5, M.gasket()), // seal against the band
  );
};

B.subBoard = () => {
  const cx = -4.5, cy = -61.5, w = 25, h = 19; // x −17 … 8, y −71 … −52
  const z0 = -4.45, z1 = -3.65; // sits low so the speaker back chamber fits above it
  const pcb = slab(w, h, 1.5, z0, z1, M.pcb(), { cx, cy });
  const test = (x, y) => Math.abs(x - cx) < w / 2 - 1 && Math.abs(y - cy) < h / 2 - 1;
  const top = passives(99, 40, test, z1, [[0, -69.5, 11, 8], [-9.5, -57, 13, 7], [-6, -53, 6, 3], [-10, -66, 4, 4], [-17.5, -60.5, 3, 5], [-11, -71, 3, 2], [4.85, -67.4, 2, 2.5], [-4.85, -67.4, 2, 2.5]]);
  const bottom = passives(98, 45, test, z0, [], true);
  return group(pcb, top, bottom,
    can(-15.5, -3.5, -60, -54, z1, z1 + 1.0),                // smart-amp shield can
    chip(3, 3, -12.5, -57, z1, z1 + 0.65, [['AMP L', 0.3]]), // one smart amp per speaker
    chip(3, 3, -6.5, -57, z1, z1 + 0.65, [['AMP R', 0.3]]),
    chip(3, 3, -10, -66, z1, z1 + 0.55, [['PD', 0.3]]),      // USB-PD / ESD
  );
};

B.simTray = () => {
  // right edge (seen from the screen), above the power key; slides in between the two logic boards
  const z = ZM, y = L.simY, steel = M.steel(), al = M.alu();
  const frame = rrShape(14.4, 10, 1, 26.8, y);
  frame.holes.push(rrHole(12.5, 9.0, 0.8, 26.6, y));
  const capShape = stadiumShape(10.6, 2.4, y, z);
  capShape.holes.push(circleHole(0.45, y - 3.6, z)); // eject pin hole
  return group(
    box(14.4, 10, 26.8, y, -1.3, -1.2, steel, 0.05),
    prism(frame, 'z', -1.2, -0.6, steel),
    box(12.3, 8.8, 26.6, y, -1.2, -0.53, M.chipBlack(), 0.3),                         // nano-SIM card
    box(5, 6, 27.5, y, -0.535, -0.525, M.gold(), 0.1),                                 // card contacts
    prism(capShape, 'x', 34.0, 35.48, al, { bevel: 0.25 }),                            // stadium cap, flush with the band
    prism(stadiumShape(10.0, 1.8, y, z), 'x', 33.6, 34.0, al),                         // cap neck
    prism(rrRing(11.0, 2.8, 1.4, 10.6, 2.4, 1.2, y, z), 'x', 34.3, 34.65, M.gasket()), // silicone gasket
  );
};

B.mainFlex = () => {
  const f = M.flex(), x = -6, w = 5;
  return group(
    box(w, 72.0, x, -14.6, 1.5, 1.62, f, 0.05),   // over the battery, in its swelling gap
    box(w, 0.35, x, 21.8, -4.05, 1.62, f, 0.05),  // fold past the battery top edge
    box(w, 2.5, x, 22.9, -4.05, -3.9, f, 0.05),   // onto the board's bottom-side connector
    box(w, 0.35, x, -51.0, -3.65, 1.62, f, 0.05), // fold past the battery bottom edge
    box(w, 2.6, x, -52.4, -3.65, -3.5, f, 0.05),  // onto the USB board
  );
};

/** Stadium key: cap through the band (0.55 mm proud), retention flange inside, O-ring, actuator nub(s). */
function sideKey({ side, y, len }, { knurl = false, twoStage = false } = {}) {
  const al = M.alu();
  const parts = [
    prism(stadiumShape(len, 2.6, y, ZM), 'x', ...sideX(side, 34.0, 36.05), al, { bevel: 0.38, bevelSegments: 5 }),
    prism(stadiumShape(len + 0.8, 3.4, y, ZM), 'x', ...sideX(side, 33.6, 34.0), al, { bevel: 0.08 }),
    prism(rrRing(len + 0.5, 3.1, 1.55, len, 2.6, 1.3, y, ZM), 'x', ...sideX(side, 34.45, 34.8), M.gasket()),
  ];
  const nub = M.plastic();
  (twoStage ? [y + 0.9, y - 0.9] : [y]).forEach((ny) => parts.push(prism(stadiumShape(1.4, 1.0, ny, ZM), 'x', ...sideX(side, 33.3, 33.6), nub)));
  if (knurl) {
    const groove = M.hole();
    for (let i = -3; i <= 3; i++) parts.push(box(0.04, 0.14, side * 36.04, y + i * 0.62, ZM - 0.75, ZM + 0.75, groove, 0.01));
  }
  return group(parts);
}

B.btnPower = () => sideKey(L.keys.power);
B.btnVolUp = () => sideKey(L.keys.volUp);
B.btnVolDown = () => sideKey(L.keys.volDown);
B.btnAction = () => sideKey(L.keys.action, { knurl: true, twoStage: true });

B.keyFlex = () => {
  // left: Action (two domes for the two stages) and volume; right: power. Each on a steel stiffener.
  const f = M.flex(), st = M.steel(), dome = M.steel();
  const strip = (side, y0, y1, domes) => group(
    prism(rrShape(y1 - y0, 3.0, 0.5, (y0 + y1) / 2, ZM), 'x', ...sideX(side, 32.675, 32.925), f),
    prism(rrShape(y1 - y0, 2.6, 0.4, (y0 + y1) / 2, ZM), 'x', ...sideX(side, 32.475, 32.675), st),
    domes.map((yy) => prism(disc(1.0, yy, ZM), 'x', ...sideX(side, 32.925, 33.175), dome, { bevel: 0.1 })),
  );
  return group(
    explodeWith(strip(-1, 12, 49, [44.9, 43.1, 30, 17]), 'btnVolUp', [6, 0, 0]),
    explodeWith(strip(1, 9, 22.3, [16]), 'btnPower', [-6, 0, 0]),
  );
};

B.haptics = () => {
  // large X-axis linear motor filling the bottom-left corner
  const x = -25, y = -58.4;
  return group(
    shell(box(14, 15.2, x, y, -4.9, 1.6, M.steel(), 0.8)),
    box(9.5, 8.2, x, y, -3.6, 0.3, M.tungsten(), 0.4),                         // moving mass
    [-1, 1].map((s) => box(9, 1.3, x, y + s * 5.4, -3.4, 0.1, M.magnet(), 0.1)),
    box(6, 6, x, y, -4.5, -3.8, M.copper(), 0.3),                              // drive coil
    [-1, 1].map((s) => box(0.25, 9, x + s * 6.3, y, -3.2, -0.2, M.steel(), 0.05)), // leaf springs
    box(2.2, 4, -17.5, -60.5, -3.65, -3.5, M.flex(), 0.05),
  );
};

B.proxAls = () => group(box(3.2, 2.2, L.prox.x, L.prox.y, 1.0, 2.55, M.chipBlack(), 0.2));

// ── Mechanical: fasteners, brackets, seals, thermal interface ─────────────
// In the exploded view each set follows the part it holds (explodeWith), like an assembly drawing.
B.screws = () => {
  // M1.2 pan-head screws (black-coated steel), all driven from the back
  const head = new THREE.LatheGeometry([[0, 0], [0.72, 0], [0.95, 0.12], [0.95, 0.3], [0, 0.3]].map(([r, z]) => new THREE.Vector2(r, z)), 24).rotateX(Math.PI / 2);
  const mat = M.screw(), dark = M.hole();
  const set = (pts, zHead, len, withId, add) => {
    const body = [], recess = [];
    for (const [x, y] of pts) {
      body.push(head.clone().translate(x, y, zHead));
      body.push(new THREE.CylinderGeometry(0.5, 0.5, len, 12).rotateX(Math.PI / 2).translate(x, y, zHead + 0.3 + len / 2));
      recess.push(new THREE.BoxGeometry(1.0, 0.2, 0.1).translate(x, y, zHead + 0.04), new THREE.BoxGeometry(0.2, 1.0, 0.1).translate(x, y, zHead + 0.04));
    }
    return explodeWith(group(rho(new THREE.Mesh(mergeGeometries(body), mat), RHO.steel), new THREE.Mesh(mergeGeometries(recess), dark)), withId, add);
  };
  return group(
    set(BOARD_SCREWS, -3.5, 3.9, 'boardLower', [0, 0, -8]), // board stack → mid-frame bosses
    set(FLANGE_SCREWS, 1.1, 0.95, 'frame', [0, 0, -8]),    // band flange → mid-frame
    set(CAM_SCREWS, -4.12, 1.8, 'camMain', [0, 0, -14]),   // camera bracket → stand-offs
    set(USB_SCREWS, 0.53, 1.2, 'usbc', [0, 0, -5]),        // USB-C bracket → bosses
    set(BTB_SCREWS, -4.55, 1.9, 'boardLower', [0, 0, -8]), // connector bracket → board
  );
};

B.brackets = () => {
  const st = M.bracket();
  // camera bracket: 0.2 mm stainless plate over the back of the three modules, holes for the lens barrels
  const cam = rrShape(27.6, 29.6, 2.5, 18.8, 55.5);
  cam.holes.push(circleHole(5.45, L.camMain.x, L.camMain.y), circleHole(4.15, L.camUltra.x, L.camUltra.y), circleHole(4.05, L.camTele.x, L.camTele.y));
  CAM_SCREWS.forEach(([x, y]) => cam.holes.push(circleHole(0.6, x, y)));
  // USB-C bracket: takes the plug insertion force into the mid-frame
  const usb = rrShape(17.8, 4.6, 1.2, 0, -69.0);
  USB_SCREWS.forEach(([x, y]) => usb.holes.push(circleHole(0.6, x, y)));
  // board-to-board connector bracket: keeps the battery, main-flex and display connectors mated
  const btb = rrShape(37.2, 2.6, 0.8, 7, 23.6);
  BTB_SCREWS.forEach(([x, y]) => btb.holes.push(circleHole(0.6, x, y)));
  return group(
    explodeWith(rho(prism(cam, 'z', -3.82, -3.62, st), RHO.steel), 'camMain', [0, 0, -8]),
    explodeWith(rho(prism(usb, 'z', 0.83, 1.03, st), RHO.steel), 'usbc', [0, 0, 5]),
    explodeWith(rho(prism(btb, 'z', -4.25, -4.05, st), RHO.steel), 'boardLower', [0, 0, -4]),
  );
};

B.seals = () => {
  const tape = M.tape();
  const psa = (p) => rrRing(p.w + 1.2, p.h + 1.2, p.r + 0.6, p.w - 1.8, p.h - 1.8, p.r - 0.9, p.cx, p.cy);
  // display adhesive on the display frame (open at the earpiece path)
  const disp = csg(prismGeo(rrRing(67.0, 144.6, 9.0, 66.0, 143.6, 8.5), 'z', 3.7, 3.75, { curveSegments: 16 }),
    [['sub', new THREE.BoxGeometry(10, 3, 1).translate(0, 72, 3.72)]]);
  return group(
    explodeWith(rho(new THREE.Mesh(disp, tape), RHO.tape), 'coverGlass', [0, 0, -4]),
    explodeWith(rho(prism(rrRing(67.0, 144.6, 9.0, 66.4, 144.0, 8.7), 'z', -5.35, -5.3, tape), RHO.tape), 'backPlate', [0, 0, 4]), // → band ledge
    explodeWith(rho(prism(psa(L.island), 'z', -5.35, -5.3, tape), RHO.tape), 'cameraDeco', [0, 0, 4]),
    explodeWith(rho(prism(psa(L.rfPanel), 'z', -5.35, -5.3, tape), RHO.tape), 'rfWindow', [0, 0, 4]),
  );
};

B.tim = () => {
  const gel = M.gel();
  const pads = group(
    rho(slab(9.0, 24.2, 0.6, 1.45, 1.55, gel, { cx: -26.7, cy: 37.15 }), RHO.gel), // PMIC / DAC can
    rho(slab(17, 9, 0.6, 1.45, 1.55, gel, { cx: 21.75, cy: 28.75 }), RHO.gel),     // Wi-Fi front-end can
    rho(slab(10.4, 8.4, 0.6, 1.3, 1.55, gel, { cx: -11.5, cy: 28.5 }), RHO.gel),   // storage
    rho(slab(7, 7, 0.6, 1.4, 1.55, gel, { cx: -2.5, cy: 50 }), RHO.gel),           // Wi-Fi
  );
  return group(
    explodeWith(rho(slab(11, 11, 1.2, 1.5, 1.55, M.paste(), { cx: -13, cy: 44 }), RHO.paste), 'ram', [0, 0, 2]), // memory → vapour chamber
    explodeWith(pads, 'boardUpper', [0, 0, 8]),
    explodeWith(rho(prism(polyShape(VC_TIM), 'z', 1.95, 2.0, M.graphite()), RHO.graphite), 'vaporChamber', [0, 0, 2.5]), // → mid-frame
  );
};

export const BUILDERS = B;

export function buildPart(id) {
  const fn = B[id];
  if (!fn) {
    console.warn(`No builder for part "${id}"`);
    return new THREE.Group();
  }
  const g = fn();
  g.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}
