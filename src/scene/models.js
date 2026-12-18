// Procedural 3D models for every part in src/data/parts.js.
// Coordinates in mm. X = width, Y = height (top +), Z = thickness (display +, back −).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  rrShape, rrHole, circleHole, polyShape, extrude, slab, box, cyl, cylY, ring, decal, group,
  chipTexture, paintTexture,
} from './geometry.js';
import { M } from './materials.js';
import { PHONE } from '../data/phone.js';

const { width: W, height: H } = PHONE.body;
const HX = W / 2, HY = H / 2; // 35.5, 74.3
// Back layout: camera panel and Qi2 glass panel keep the same margin to the outer edge of the phone,
// and their corners are concentric with the body corners (R11 − 3.5 = R7.5).
const BM = 3.5;
const BACK_R = PHONE.body.cornerRadius - BM;
const CAM_BOTTOM = 40.5; // lower edge of the camera panel
const GLASS_TOP = CAM_BOTTOM - BM; // upper edge of the Qi2 glass panel: same 3.5 mm gap as every other margin
// Flat part of the top/bottom edges: |x| < W/2 − cornerRadius = 24.5 mm. Openings stay inside it.

// Layout constants shared between parts (keep in one place so the stack stays consistent).
export const L = {
  glassW: 67.0, glassH: 144.6, glassR: 9.0,
  innerW: 66.0, innerH: 143.6, innerR: 8.4,
  // flat back (D13): back surface flush with the camera covers
  zBack: -6.0, zBackGlassIn: -5.35, zMidframe: [2.0, 2.6], zPanel: [2.6, 3.55], zCover: [3.6, 4.3],
  // full-width camera panel: 3.5 mm from the top and side edges
  island: { cx: 0, cy: (HY - BM + CAM_BOTTOM) / 2, w: W - 2 * BM, h: HY - BM - CAM_BOTTOM, r: BACK_R },
  // frosted glass Qi2/NFC panel down to the bottom, 3.5 mm from the side and bottom edges
  rfPanel: { cx: 0, cy: (GLASS_TOP + (-HY + BM)) / 2, w: W - 2 * BM, h: GLASS_TOP - (-HY + BM), r: BACK_R },
  simY: 46, // SIM tray on the right edge, above the power button
  topSpeaker: { x: 25.5, y: 66.5, w: 13, h: 9.5 },
  camMain: { x: -24.5, y: 62.5 }, camUltra: { x: -24.5, y: 48 }, camTele: { x: -10, y: 62.5 },
  frontCam: { x: 0, y: 65.5 }, prox: { x: 6.5, y: 66 }, fingerprint: { x: 0, y: -49 },
  // 6000 mAh cell reshaped to fill the depth: sits on the Qi2 stack, 0.5 mm swelling gap under the
  // mid-frame graphite; the shorter footprint frees a 7 mm strip at the bottom for audio + haptics
  battery: { cx: 0, cy: -14.65, w: 62, h: 71.3, z0: -4.7, z1: 1.45 },
  jackX: 14,
  zMid: (-6.0 + 4.3) / 2, // mid-plane of the band (−0.85)
  coil: { x: 0, y: -10 },
};

// Main board outlines
const LOWER_BOARD = [
  [-32.5, 22.5], [32.3, 22.5], [32.3, 61], [18, 61], [18, 58.5], // top-right corner left free for the top speaker
  [10, 58.5], [10, 70.5], [-2.5, 70.5], [-2.5, 38.5], [-32.5, 38.5],
];
// Upper board of the sandwich: L-shaped, so the RF/Wi-Fi area left of the cameras is double-stacked too
const UPPER_BOARD = [[-32.5, 22.5], [32.3, 22.5], [32.3, 57.5], [-2.5, 57.5], [-2.5, 38.5], [-32.5, 38.5]];

const VC_POLY = [[-32, 23], [31.8, 23], [31.8, 57], [-2, 57], [-2, 38], [-32, 38]];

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

/** Shield can between x0…x1, y0…y1 (a casing: see-through in "See inside"). */
const can = (x0, x1, y0, y1, z0, z1) => shell(box(x1 - x0, y1 - y0, (x0 + x1) / 2, (y0 + y1) / 2, z0, z1, M.shield(), 0.25));

/** Mark a mesh as an outer casing: it turns see-through in "See inside" mode. */
const shell = (m) => { m.userData.shell = true; return m; };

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

/** Walls of a polygon outline (thickness t, inside the outline), skipping [axis, from, to] gaps. */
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

/** Scatter of tiny SMD passives merged into one mesh. */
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
  const mesh = new THREE.Mesh(mergeGeometries(geos), new THREE.MeshStandardMaterial({ color: '#4a4d52', roughness: 0.5, metalness: 0.5 }));
  return mesh;
}

/** Package with a printed top marking; inside: substrate, solder bumps layer and the silicon die. */
function chip(w, h, x, y, z0, z1, lines, opts = {}) {
  const d = z1 - z0;
  const body = shell(box(w, h, x, y, z0, z1, M.chipBlack(), 0.12));
  const top = decal(w * 0.96, h * 0.96, x, y, z1 + 0.006, M.chip(chipTexture(lines, opts)));
  const sub = box(w * 0.98, h * 0.98, x, y, z0, z0 + d * 0.28, M.pcbDark(), 0.05);
  const die = box(w * 0.62, h * 0.62, x, y, z0 + d * 0.36, z0 + d * 0.7, M.silicon(), 0.02);
  return group(body, top, sub, die);
}

// ── Screen & battery artwork ─────────────────────────────────────────────
function screenTexture() {
  return paintTexture('screen', 600, 1334, (g, w, h) => {
    const r = 66;
    g.beginPath();
    g.roundRect(0, 0, w, h, r);
    g.clip();
    const grad = g.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#0b1530');
    grad.addColorStop(0.45, '#2a1f5c');
    grad.addColorStop(0.75, '#7a2f5e');
    grad.addColorStop(1, '#e0794a');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    // abstract wing curves
    g.globalAlpha = 0.18; g.strokeStyle = '#ffffff'; g.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      g.beginPath();
      g.moveTo(-40, h * 0.55 + i * 18);
      g.bezierCurveTo(w * 0.3, h * 0.35 + i * 10, w * 0.6, h * 0.8 - i * 12, w + 40, h * 0.45 + i * 14);
      g.stroke();
    }
    g.globalAlpha = 1;
    g.fillStyle = '#fff'; g.textAlign = 'center';
    g.font = '600 30px Inter, system-ui, sans-serif';
    g.textAlign = 'left'; g.fillText('10:08', 40, 58);
    g.textAlign = 'right'; g.fillText('5G ▮▮▮ 87%', w - 36, 58);
    g.textAlign = 'center';
    g.font = '200 170px Inter, system-ui, sans-serif'; g.fillText('10:08', w / 2, 360);
    g.font = '500 34px Inter, system-ui, sans-serif'; g.fillText('Friday, December 18', w / 2, 420);
    g.globalAlpha = 0.85; g.font = '700 30px Inter, system-ui, sans-serif';
    g.fillText('T A L O', w / 2, h - 110);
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

// ── Builders ─────────────────────────────────────────────────────────────
const B = {};

B.frame = () => {
  const bev = 1.2, bs = 0.8;
  const outer = rrShape(W - 2 * bs, H - 2 * bs, PHONE.body.cornerRadius - bs);
  outer.holes.push(rrHole(L.glassW + 0.6, L.glassH + 0.6, L.glassR + 0.3));
  const band = extrude(outer, L.zBack, 4.3, M.alu(), { bevel: bev, bevelSize: bs, bevelSegments: 8 });
  return group(band);
};

B.midframe = () => {
  const s = rrShape(L.innerW, L.innerH, L.innerR);
  s.holes.push(circleHole(3.4, L.frontCam.x, L.frontCam.y));
  s.holes.push(rrHole(3.6, 2.6, 0.6, L.prox.x, L.prox.y));
  s.holes.push(rrHole(9.5, 9.5, 1, L.fingerprint.x, L.fingerprint.y));
  s.holes.push(rrHole(8, 3, 1, 0, 70.6)); // earpiece acoustic port
  return group(extrude(s, ...L.zMidframe, M.magnesium()));
};

B.backPlate = () => {
  const i = L.island, g = L.rfPanel;
  const plate = slab(L.glassW, L.glassH, L.glassR, L.zBack, L.zBackGlassIn, M.backAlu(), {
    holes: [rrHole(i.w + 0.2, i.h + 0.2, i.r + 0.1, i.cx, i.cy), rrHole(g.w + 0.2, g.h + 0.2, g.r + 0.1, g.cx, g.cy)],
  });
  return group(plate);
};

B.rfWindow = () => {
  const { cx, cy, w, h, r } = L.rfPanel;
  return group(slab(w, h, r, L.zBack, L.zBackGlassIn, M.rfGlass(), { cx, cy }));
};

B.cameraDeco = () => {
  const { cx, cy, w, h, r } = L.island;
  const holes = [
    circleHole(5.6, L.camMain.x, L.camMain.y), circleHole(4.2, L.camUltra.x, L.camUltra.y),
    circleHole(4.0, L.camTele.x, L.camTele.y), circleHole(1.9, -10, 47.5), circleHole(1.3, -5, 47.5), circleHole(0.5, -5, 67),
  ];
  // flush inlay (same level as the back plate), tinted like the Qi2 window
  const plate = slab(w - 0.2, h - 0.2, r, L.zBack, L.zBackGlassIn, M.antennaLine(), { cx, cy, holes });
  const rings = [
    ring(6.6, 5.6, L.camMain.x, L.camMain.y, -6.0, -5.6, M.steel()),
    ring(5.0, 4.2, L.camUltra.x, L.camUltra.y, -6.0, -5.6, M.steel()),
    ring(4.8, 4.0, L.camTele.x, L.camTele.y, -6.0, -5.6, M.steel()),
  ];
  const covers = [
    cyl(5.6, L.camMain.x, L.camMain.y, -5.95, -5.75, M.sapphire()),
    cyl(4.2, L.camUltra.x, L.camUltra.y, -5.95, -5.75, M.sapphire()),
    cyl(4.0, L.camTele.x, L.camTele.y, -5.95, -5.75, M.sapphire()),
  ];
  covers.forEach((c) => { c.material.transparent = true; c.material.opacity = 0.45; c.material.depthWrite = false; });
  return group(plate, rings, covers);
};

B.antennas = () => {
  const m = M.antenna();
  const strips = [];
  for (const x of [-25.5, 25.5]) { // splits sit just past the flat edge, clear of the speaker grilles
    strips.push(box(1.2, 2.8, x, HY - 1.35, -4.7, 3.0, m, 0.1));
    strips.push(box(1.2, 2.8, x, -HY + 1.35, -4.7, 3.0, m, 0.1));
  }
  // LDS antennas (Wi-Fi/GNSS) near the top inside
  const lds = M.flex(); lds.color.set('#a07a3a');
  strips.push(box(9, 1.2, 24, 66.5, 1.45, 1.65, lds, 0.05)); // on top of the top speaker box
  strips.push(box(0.3, 8, 32.6, 30, -2.0, 0.0, lds, 0.05)); // GNSS LDS on the right inner wall
  return group(strips);
};

B.coverGlass = () => group(slab(L.glassW, L.glassH, L.glassR, ...L.zCover, M.coverGlass(), { bevel: 0.15, bevelSize: 0.1 }));

B.oled = () => {
  const [z0, z1] = L.zPanel;
  const body = shell(slab(65.6, 143.2, 8.2, z0, z1, M.oledBack()));
  const screen = decal(63.4, 141.0, 0, 0, z1 + 0.01, M.screen(screenTexture()));
  // panel stack, back to front: cushion, copper heat-spread film, LTPO backplane, RGB emitters,
  // thin-film encapsulation, circular polariser
  const layer = (a, b, mat, inset = 0.4) => slab(65.6 - inset * 2, 143.2 - inset * 2, 8.2 - inset, a, b, mat);
  return group(body, screen,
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
    box(4, 10, x, y - 9, 2.25, 2.35, M.flex(), 0.05),
  );
};

B.vaporChamber = () => {
  // L-shaped stainless/copper vapour chamber over the whole board sandwich (was 30 × 34 mm over the SoC only)
  const env = shell(extrude(polyShape(VC_POLY), 1.55, 1.95, M.copper()));
  const wick = extrude(polyShape(VC_POLY), 1.6, 1.65, M.foam());
  const pts = [];
  for (let x = -31; x < 31; x += 2.4) for (let y = 24; y < 56.5; y += 2.4) if (pointInPoly(x, y, VC_POLY)) pts.push([x, y]);
  const pg = new THREE.CylinderGeometry(0.22, 0.22, 0.24, 8); pg.rotateX(Math.PI / 2);
  const pillars = new THREE.InstancedMesh(pg, M.copper(), pts.length);
  const m4 = new THREE.Matrix4();
  pts.forEach(([x, y], i) => pillars.setMatrixAt(i, m4.makeTranslation(x, y, 1.79)));
  // graphite sheets: under the mid-frame over the battery, and on the back plate (hole over the Qi2/NFC coils)
  const top = slab(60, 70, 4, 1.95, 1.99, M.graphite(), { cx: 0, cy: L.battery.cy });
  const back = slab(64, 110, 6, -5.33, -5.29, M.graphite(), { cx: 0, cy: -15, holes: [circleHole(30.6, L.coil.x, L.coil.y)] });
  return group(env, wick, pillars, top, back);
};

B.boardLower = () => {
  const pcb = extrude(polyShape(LOWER_BOARD), -3.2, -2.4, M.pcb());
  const inPoly = (x, y) => pointInPoly(x, y, LOWER_BOARD) && edgeDist(x, y, UPPER_BOARD) > 1.0;
  const top = passives(7, 190, inPoly, -2.4, [[-22.25, 30.5, 18, 12], [24, 32, 7, 6], [3.5, 64.5, 13, 10], [27, 46, 16, 11]]);
  const bottom = passives(71, 220, (x, y) => pointInPoly(x, y, LOWER_BOARD), -3.2, [[20, 23.6, 7, 3], [-6, 23.6, 7, 3], [8, 23.6, 7, 3]], true);
  // Double-sided and fully shielded, like a production board: cans between the boards (top side)…
  const cavity = [
    can(-30.75, -13.75, 25, 36, -2.4, -1.35),  // cellular power amplifiers
    can(-12, -1.5, 25, 36.5, -2.4, -1.35),     // NFC + secure element
    can(0, 30.5, 25, 35.6, -2.4, -1.35),       // charging (65 W switched-cap)
    can(0, 17, 36, 56, -2.4, -1.35),           // RF transceiver
  ];
  // …and on the bottom side, facing the back (0.7 mm insulating gap + graphite keep the back cool)
  const under = [
    can(-31, -1.5, 25.5, 37.5, -4.6, -3.2), can(0, 31, 25.5, 37.5, -4.6, -3.2), can(0, 17, 39, 57, -4.6, -3.2),
    can(19, 31.3, 39, 60, -4.6, -3.2), can(-1.5, 9.5, 59, 69.5, -4.6, -3.2),
  ];
  const chips = [chip(5, 5, 12, 46, -4.55, -4.05, [['PMIC', 0.3]], {}), chip(4, 4, 18.5, 31, -4.55, -4.1, [['BUCK', 0.3]]), chip(6, 4, -20, 30, -4.55, -4.1, [['FILTERS', 0.22]])];
  const btb = [20, -6, 8].map((x) => box(6, 2.2, x, 23.6, -3.9, -3.2, M.plastic(), 0.1)); // battery, main flex, display
  return group(pcb, top, bottom, cavity, under, chips, btb);
};

B.interposer = () => group(walls(UPPER_BOARD, 1.5, -2.4, -0.3, M.pcbDark(), [[32.3, L.simY - 5.5, L.simY + 5.5]]));

B.boardUpper = () => {
  const pcb = extrude(polyShape(UPPER_BOARD), -0.3, 0.5, M.pcb());
  const inPoly = (x, y) => pointInPoly(x, y, UPPER_BOARD);
  const smd = passives(42, 210, inPoly, 0.5, [
    [13, 44, 14, 14], [11.5, 28.5, 12, 11], [27, 36.75, 11, 26.5], [2.5, 50, 8, 8],
    [-25, 30, 6, 5], [-16, 30, 6, 5], [-29.5, 35.5, 5, 3], [-20, 35.5, 5, 3], [-10, 35.5, 5, 3],
  ]);
  // underside, inside the sandwich (clear of the interposer walls and the SIM tray)
  const under = passives(43, 160, (x, y) => inPoly(x, y) && edgeDist(x, y, UPPER_BOARD) > 1.9, -0.3, [[27, 46, 17, 12]], true);
  const underCans = [
    can(-30.5, -14, 24.5, 36.5, -1.15, -0.3), can(-12, -1.5, 24.5, 36.5, -1.15, -0.3),
    can(0, 17, 24.5, 36, -1.15, -0.3), can(0, 17, 38, 56, -1.15, -0.3), can(19, 30.5, 24.5, 39, -1.15, -0.3),
  ];
  const btb = [-29.5, -20, -10].map((x) => box(4.4, 2.2, x, 35.5, 0.5, 1.15, M.plastic(), 0.1)); // camera connectors
  const topCans = [
    can(22, 32, 24, 49.5, 0.5, 1.45),       // PMIC / DAC
    can(-30.5, -13, 24, 33.5, 0.5, 1.45),   // Wi-Fi front-end modules
  ];
  return group(pcb, smd, under, underCans, btb, topCans);
};

B.soc = () => group(
  box(12.6, 12.6, 13, 44, 0.5, 0.85, M.pcbDark(), 0.1),
  chip(11.6, 11.6, 13, 44, 0.85, 1.05, [['SNAPDRAGON', 0.12], ['8 ELITE', 0.16], ['SM8750', 0.1]], { fg: '#e9e1d2', logo: true }),
);

B.ram = () => chip(12.0, 12.0, 13, 44, 1.08, 1.5, [['LPDDR5X', 0.14], ['12 GB', 0.2], ['10667 MT/s', 0.09]], { fg: '#cfd4da' });

B.ufs = () => {
  const x = 11.5, y = 28.5, z0 = 0.5, z1 = 1.3;
  const body = shell(box(11, 9, x, y, z0, z1, M.chipBlack(), 0.12));
  const top = decal(10.5, 8.6, x, y, z1 + 0.006, M.chip(chipTexture([['UFS 4.1', 0.18], ['256 GB', 0.22]], { fg: '#cfd4da' })));
  // 4 stacked NAND dies (staircase for wire bonds) + controller
  const dies = [0, 1, 2, 3].map((i) => box(8, 6.6, x - 0.6 + i * 0.35, y + 0.4, z0 + 0.14 + i * 0.14, z0 + 0.24 + i * 0.14, M.silicon(), 0.02));
  return group(body, top, box(10.8, 8.8, x, y, z0, z0 + 0.12, M.pcbDark(), 0.05), dies, box(2.2, 2.2, x + 3.8, y - 3, z0 + 0.14, z0 + 0.26, M.silicon(), 0.02));
};

B.pmic = () => group(
  chip(6, 6, 27, 46, 0.5, 1.0, [['PM8750', 0.22]]),
  chip(5, 5, 27, 36, 0.5, 0.95, [['PMK8750', 0.2]]),
);

B.wifi = () => group(
  shell(box(7.4, 7.4, 2.5, 50, 0.5, 1.4, M.shield(), 0.2)),
  decal(5, 2.2, 2.5, 50, 1.41, M.chip(chipTexture([['FC7900', 0.6]], { bg: '#aeb3ba', fg: '#2a2d31', w: 256, h: 112 }))),
  box(5, 5, 2.5, 50, 0.5, 0.95, M.silicon(), 0.05),
  chip(5, 4, -25, 30, 0.5, 1.05, [['FEM', 0.3], ['5/6 GHz', 0.18]]), // Wi-Fi 7 front-end modules
  chip(5, 4, -16, 30, 0.5, 1.05, [['FEM', 0.3], ['2.4 GHz', 0.18]]),
);

B.dac = () => chip(4, 4, 27, 27.5, 0.5, 0.9, [['CS43131', 0.24]]);

B.rfTransceiver = () => chip(7.6, 7.6, 6, 40, -2.4, -1.6, [['SDR', 0.3], ['X80 RF', 0.18]]);

B.pam = () => group(
  chip(6.5, 9, -27, 30, -2.4, -1.6, [['PAMiD', 0.2], ['MHB', 0.14]]),
  chip(6.5, 9, -18, 30, -2.4, -1.6, [['PAMiD', 0.2], ['LB', 0.14]]),
);

B.charger = () => group(
  chip(6, 5, 24, 32, -2.4, -1.8, [['SC 2:1', 0.22], ['65W', 0.18]]),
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
  const pulls = [-3, 3].map((x) => box(5, 1.3, x, cy - h / 2 - 0.75, z0 - 0.05, z0 + 0.05, M.rubber(), 0.02));
  pulls.forEach((p) => p.material.color.set('#2d6cdf'));
  return group(pouch, label, layers, tabs, pcm, tab, pulls);
};

B.wireless = () => {
  const { x, y } = L.coil;
  const parts = [];
  const ferrite = ring(22, 8.5, x, y, -4.84, -4.78, M.ferrite());
  parts.push(ferrite);
  for (let i = 0; i < 9; i++) {
    const r0 = 9 + i * 1.4;
    parts.push(ring(r0 + 1.05, r0, x, y, -5.10, -4.84, M.copper()));
  }
  // segmented magnet ring
  const mag = M.magnet();
  for (let i = 0; i < 18; i++) {
    const a0 = (i / 18) * Math.PI * 2 + 0.03, a1 = ((i + 1) / 18) * Math.PI * 2 - 0.03;
    const s = new THREE.Shape();
    s.absarc(x, y, 27.6, a0, a1, false);
    s.absarc(x, y, 25.4, a1, a0, true);
    parts.push(extrude(s, -5.12, -4.80, mag));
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
    cyl(4.4, x, y, -5.78, -5.6, M.lens()),
    ring(5.2, 4.4, x, y, -5.75, -5.7, M.gold()),
    lensStack(x, y, -5.45, -2.3, 8, 4.3, 3.2),                          // 8P lens
    [-1, 1].flatMap((s) => [box(1.0, 7, x + s * 5.65, y, -3.4, -1.9, M.magnet(), 0.1), box(7, 1.0, x, y + s * 5.65, -3.4, -1.9, M.magnet(), 0.1)]),
    ring(5.75, 5.3, x, y, -3.2, -2.2, M.copper()),                      // AF voice coil
    box(8.2, 8.2, x, y, -1.45, -1.25, M.irFilter(), 0.05),              // IR-cut filter
    box(9.8, 7.4, x, y, -1.0, -0.86, M.sensorDie(), 0.02),              // 1/1.3" sensor
    box(11, 10, x, y, -0.86, -0.55, M.ceramic(), 0.1),                  // sensor substrate
    slab(11.8, 11.8, 0.6, -0.55, -0.42, M.steel(), { cx: x, cy: y, holes: [rrHole(10.6, 10.6, 0.4, x, y)] }), // sensor-shift OIS stage
    box(4, 21, x - 5, 45.5, 1.3, 1.42, M.flex(), 0.05),                 // flex to the board connector
  );
};

B.camUltra = () => {
  const { x, y } = L.camUltra;
  return group(
    shell(box(9.5, 9.5, x, y, -3.4, 0.6, M.plastic(), 0.5)),
    shell(cyl(3.9, x, y, -5.7, -1.4, M.chipBlack())),
    cyl(3.0, x, y, -5.78, -5.6, M.lens()),
    lensStack(x, y, -5.45, -2.0, 6, 3.1, 2.3),
    [-1, 1].map((s) => box(0.8, 5, x + s * 4.3, y, -3.0, -1.6, M.magnet(), 0.1)),
    box(6.2, 6.2, x, y, -1.15, -0.95, M.irFilter(), 0.05),
    box(5.6, 4.4, x, y, -0.6, -0.48, M.sensorDie(), 0.02),
    box(8, 7.5, x, y, -0.48, -0.2, M.ceramic(), 0.1),
    box(3.5, 13, x + 4.5, 41.5, 1.3, 1.42, M.flex(), 0.05),
  );
};

B.camTele = () => {
  const { x, y } = L.camTele;
  const housing = shell(box(8.6, 28, x, 53.5, -3.4, 1.4, M.plastic(), 0.5));
  housing.material.transparent = true; housing.material.opacity = 0.55; housing.material.depthWrite = false;
  // prism under the window, lens elements along Y, sensor at the far end
  const prismGeo = new THREE.BufferGeometry();
  const p = [
    [-3, 2.8, -3.0], [3, 2.8, -3.0], [-3, -2.8, -3.0], [3, -2.8, -3.0], [-3, -2.8, 1.0], [3, -2.8, 1.0],
  ];
  const idx = [0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5, 0, 4, 2, 1, 3, 5, 0, 1, 4, 1, 5, 4];
  prismGeo.setAttribute('position', new THREE.Float32BufferAttribute(p.flat(), 3));
  prismGeo.setIndex(idx); prismGeo.computeVertexNormals();
  const prismMat = M.lens(); prismMat.color.set('#3a5a7a'); prismMat.transparent = true; prismMat.opacity = 0.8;
  const prism = new THREE.Mesh(prismGeo, prismMat);
  prism.position.set(x, y, 0);
  const lenses = [56, 53, 50.5, 48].map((ly, i) => cylY(2.8 - i * 0.15, x, ly - 0.5, ly + 0.5, -1.0, M.lens()));
  lenses.forEach((m) => { m.material.color.set('#4a6e8e'); });
  const sensor = box(7.4, 1.2, x, 41, -3.0, 1.0, M.chipBlack(), 0.1);
  const window_ = cyl(3.8, x, y, -5.7, -3.4, M.chipBlack());
  const glass = cyl(3.2, x, y, -5.78, -5.6, M.lens());
  const coils = [-1, 1].map((s) => box(1.2, 4, x + s * 3.4, y, -2.6, 0.6, M.copper(), 0.2));
  const substrate = box(8.2, 0.5, x, 40.35, -3.1, 1.1, M.ceramic(), 0.05);
  const flex = box(3.5, 4.4, x, 37.2, 1.3, 1.42, M.flex(), 0.05);
  return group(housing, prism, lenses, sensor, substrate, window_, glass, coils, flex);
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

B.flash = () => group(
  cyl(1.8, -10, 47.5, -5.65, -4.6, M.led()),
  box(2.0, 2.0, -5, 47.5, -5.65, -4.6, M.chipBlack(), 0.2),
  box(10, 3, -7.5, 47.5, -4.6, -4.4, M.flex(), 0.05),
);

B.speakerBottom = () => {
  const dx = 16.5, dy = -63.5; // 1115 driver
  const holes = [];
  // grille on the flat part of the bottom edge (|x| < 24.5)
  for (let i = 0; i < 6; i++) holes.push(cylY(0.55, 11 + i * 2.2, -74.5, -73.6, L.zMid, M.hole(), 16));
  return group(
    // enclosure fills the bottom-right corner and reaches over the USB board: ≈ 3 cc back volume
    shell(box(21.5, 20.2, 19.75, -60.9, -5.0, 1.8, M.speaker(), 3.5)),
    shell(box(10.5, 6.2, -10.75, -67.4, -2.55, 1.8, M.speaker(), 1.2)),   // chamber section left of the USB-C port
    shell(box(23, 12, -4.5, -58.3, -2.55, 1.8, M.speaker(), 1.5)),
    shell(box(3, 4, 8, -55, -2.55, 1.8, M.speaker(), 0.4)),
    shell(box(15.2, 11.2, dx, dy, -3.6, 0.8, M.chipBlack(), 0.6)),          // driver basket
    box(9, 5.5, dx, dy, -3.4, -1.9, M.magnet(), 0.3),
    box(9.4, 5.9, dx, dy, -1.9, -1.6, M.steel(), 0.1),
    slab(10.6, 7.0, 1.0, -1.6, -0.4, M.copper(), { cx: dx, cy: dy, holes: [rrHole(10.0, 6.4, 0.8, dx, dy)] }), // voice coil
    slab(13.4, 9.4, 2, 0.4, 0.55, M.diaphragm(), { cx: dx, cy: dy }),
    box(12, 1.8, dx, -70.1, -1.8, 1.4, M.hole(), 0.3),                       // port to the grille
    beads([[24.5, 30, -70, -51.5, -4.6, 1.3], [9.5, 23.5, -57.5, -51.5, -4.6, 1.3], [-15.5, -6, -70, -64.6, -2.2, 1.3], [-15.5, 6.5, -63.8, -52.8, -2.2, 1.3]], 0.32, 0.9, M.zeolite()),
    holes,
  );
};

// Top stereo speaker (balanced stereo, see D16): boxed driver in the top-right corner,
// firing through a grille in the top edge, centred in the thickness like the jack.
B.speakerTop = () => {
  const { x, y, w, h } = L.topSpeaker;
  const dx = x - 1, dy = y - 0.3;
  // port routes left so the grille sits on the flat part of the top edge, between jack and corner
  const port = box(7, 2.4, 21.1, 71.9, L.zMid - 0.9, L.zMid + 0.9, M.speaker(), 0.4);
  const holes = [];
  for (let i = 0; i < 4; i++) holes.push(cylY(0.55, 18.4 + i * 1.7, 72.6, 74.5, L.zMid, M.hole(), 16));
  return group(
    shell(box(w, h, x, y, -5.0, 1.4, M.speaker(), 3)),
    shell(box(9.4, 7.4, dx, dy, -2.4, 0.9, M.chipBlack(), 0.5)),
    box(6, 3.6, dx, dy, -2.2, -1.1, M.magnet(), 0.2),
    box(6.3, 3.9, dx, dy, -1.1, -0.9, M.steel(), 0.1),
    slab(7, 4.8, 0.8, -0.9, 0.1, M.copper(), { cx: dx, cy: dy, holes: [rrHole(6.5, 4.3, 0.6, dx, dy)] }),
    slab(8.8, 6.8, 1.6, 0.65, 0.78, M.diaphragm(), { cx: dx, cy: dy }),
    beads([[x - 6, x + 5.8, y - 4.2, y + 4.2, -4.7, -2.6]], 0.3, 0.85, M.zeolite()),
    port, holes,
  );
};

B.earpiece = () => group(
  shell(box(11, 2.4, 0, 70.6, 0.6, 2.0, M.speaker(), 0.6)),
  box(9, 0.5, 0, 72.0, 1.4, 1.9, M.mesh(), 0.1),
  box(7, 1.4, 0, 70.5, 0.75, 1.1, M.magnet(), 0.1),
  box(9.4, 1.9, 0, 70.5, 1.6, 1.68, M.diaphragm(), 0.05),
  shell(box(12, 9, 3.5, 64.5, -2.3, 0.3, M.speaker(), 1.2)), // back chamber under the front camera
  beads([[-2.2, 9.2, 60.3, 68.7, -2.0, 0.0]], 0.3, 0.85, M.zeolite()),
  box(2.5, 1.2, 0, 69.2, -0.5, 0.9, M.speaker(), 0.2),      // duct to the receiver
);

B.jack = () => {
  const x = L.jackX, z = L.zMid; // opening centred between front and back edges of the top face
  return group(
    shell(box(6.2, 13.5, x, 65.8, z - 2.1, z + 2.1, M.plastic(), 0.6)),
    cylY(2.05, x, 70, 72.8, z, M.gold(), 28),
    cylY(1.78, x, 71, 74.45, z, M.hole(), 28),
    cylY(1.75, x, 60.5, 70, z, M.chipBlack(), 24), // plug cavity
    [61, 63, 65, 67].map((yy) => box(6.8, 0.6, x, yy, z + 1.3, z + 1.6, M.gold(), 0.05)),
    [61.5, 64, 66.5].map((yy, i) => box(0.3, 1.6, x + (i % 2 ? 1.9 : -1.9), yy, z - 0.6, z + 1.3, M.steel(), 0.05)), // spring contacts
  );
};

B.mics = () => {
  // MEMS microphones: metal lid, MEMS membrane die and ASIC inside
  const mems = (x, y, z0, z1, w = 3, h = 2) => [
    shell(box(w, h, x, y, z0, z1, M.shield(), 0.2)),
    box(w * 0.4, h * 0.6, x - w * 0.2, y, z0, z0 + (z1 - z0) * 0.6, M.silicon(), 0.02),
    box(w * 0.3, h * 0.5, x + w * 0.22, y, z0, z0 + (z1 - z0) * 0.4, M.chipBlack(), 0.02),
  ];
  return group(
    mems(5.5, -70.8, L.zMid - 0.4, L.zMid + 0.4),
    cylY(0.4, 5.5, -74.45, -72, L.zMid, M.hole(), 12),
    mems(-4, 70.8, L.zMid - 0.5, L.zMid + 0.5),
    cylY(0.4, -4, 72, 74.45, L.zMid, M.hole(), 12),
    mems(-5, 67, -4.2, -3.6, 2.4, 2),
  );
};

B.usbc = () => {
  // centred in the 10.3 mm thickness (L.zMid), like the jack on the top edge
  const z = L.zMid;
  const contacts = [];
  for (let i = 0; i < 12; i++) {
    const cx = -2.75 + i * 0.5;
    contacts.push(box(0.25, 4.2, cx, -71.4, z + 0.35, z + 0.42, M.gold(), 0.02), box(0.25, 4.2, cx, -71.4, z - 0.42, z - 0.35, M.gold(), 0.02));
  }
  return group(
    shell(box(9.0, 7.8, 0, -69.9, z - 1.65, z + 1.65, M.steel(), 1.5)),
    box(8.4, 0.7, 0, -74.15, z - 1.3, z + 1.3, M.hole(), 1.2),
    shell(box(6.6, 5.5, 0, -70.5, z - 0.35, z + 0.35, M.plastic(), 0.1)), // tongue
    box(6.2, 5.0, 0, -70.6, z - 0.08, z + 0.08, M.steel(), 0.02),         // mid-plate
    contacts,
    [-1, 1].map((s) => box(0.8, 2.0, s * 4.9, -67.2, -3.65, z - 0.6, M.steel(), 0.1)), // through-hole legs
  );
};

B.subBoard = () => {
  const cx = -4.5, cy = -61.5, w = 25, h = 19; // x −17 … 8, y −71 … −52
  const z0 = -4.45, z1 = -3.65; // sits low so the speaker back chamber fits above it
  const pcb = slab(w, h, 1.5, z0, z1, M.pcb(), { cx, cy });
  const test = (x, y) => Math.abs(x - cx) < w / 2 - 1 && Math.abs(y - cy) < h / 2 - 1;
  const top = passives(99, 40, test, z1, [[0, -69, 10, 9], [-9.5, -57, 13, 7], [5.5, -70.8, 4, 3], [-6, -53, 6, 3], [-10, -66, 4, 4], [-17.5, -60.5, 3, 5]]);
  const bottom = passives(98, 45, test, z0, [], true);
  return group(pcb, top, bottom,
    can(-15.5, -3.5, -60, -54, z1, z1 + 1.0),                       // smart-amp shield can
    chip(3, 3, -12.5, -57, z1, z1 + 0.65, [['AMP L', 0.3]]),        // one smart amp per speaker
    chip(3, 3, -6.5, -57, z1, z1 + 0.65, [['AMP R', 0.3]]),
    chip(3, 3, -10, -66, z1, z1 + 0.55, [['PD', 0.3]]),             // USB-PD / ESD
  );
};

B.simTray = () => {
  // right edge (seen from the screen), above the power button; slides in between the two
  // stacked logic boards, centred in the thickness
  const z = L.zMid, y = L.simY;
  const tray = slab(15, 10, 1, z - 0.6, z + 0.4, M.steel(), { cx: 27, cy: y });
  const seam = box(1.4, 11.0, HX - 0.68, y, z - 1.7, z + 1.7, M.hole(), 0.6); // visible split line around the cap
  const cap = box(1.4, 10.6, HX - 0.64, y, z - 1.5, z + 1.5, M.alu(), 0.5);
  const pin = cyl(0.45, HX - 0.1, y - 3.5, z - 0.25, z + 0.25, M.hole(), 12);
  pin.rotation.y = Math.PI / 2;
  const sim = box(12.3, 8.8, 26.5, y, z + 0.4, z + 0.44, M.gold(), 0.3);
  return group(tray, seam, cap, pin, sim);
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

const sideKey = (side, yc, len, knurl = false) => {
  const x = side * (HX - 0.05);
  const parts = [box(1.6, len, x, yc, -2.2, 0.5, M.alu(), 0.55)];
  if (knurl) for (let i = -2; i <= 2; i++) parts.push(box(1.62, 0.25, x + side * 0.02, yc + i * 0.9, -1.85, 0.15, M.steel(), 0.05));
  return group(parts);
};

B.btnPower = () => sideKey(1, 25, 14);
B.btnVolUp = () => sideKey(-1, 30, 10);
B.btnVolDown = () => sideKey(-1, 17, 10);
B.btnAction = () => sideKey(-1, 44, 6, true);

B.keyFlex = () => {
  const f = M.flex();
  const domes = [44.9, 43.1, 30, 17].map((yy) => cyl(0.9, -32.5, yy, -1.25, -0.45, M.steel(), 16));
  domes.forEach((d) => d.rotation.set(0, Math.PI / 2, 0));
  return group(box(0.25, 40, -32.8, 30, -2.35, 0.65, f, 0.05), domes);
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
