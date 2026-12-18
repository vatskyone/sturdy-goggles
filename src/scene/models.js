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
  battery: { cx: 0, cy: -18, w: 62, h: 78, z0: -3.78, z1: 1.85 }, // 5.63 mm, 6000 mAh
  jackX: 14,
  zMid: (-6.0 + 4.3) / 2, // mid-plane of the band (−0.85)
  coil: { x: 0, y: -10 },
};

// Main board outlines
const LOWER_BOARD = [
  [-32.5, 22.5], [32.3, 22.5], [32.3, 61], [18, 61], [18, 58.5], // top-right corner left free for the top speaker
  [10, 58.5], [10, 70.5], [-2.5, 70.5], [-2.5, 38.5], [-32.5, 38.5],
];
const UPPER = { cx: 14.9, cy: 40, w: 34.8, h: 35 };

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
function passives(seed, count, test, z0, avoid = []) {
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
    g.translate(x, y, z0 + d / 2);
    geos.push(g);
  }
  if (!geos.length) return null;
  const mesh = new THREE.Mesh(mergeGeometries(geos), new THREE.MeshStandardMaterial({ color: '#4a4d52', roughness: 0.5, metalness: 0.5 }));
  return mesh;
}

/** Package with a printed top marking. */
function chip(w, h, x, y, z0, z1, lines, opts = {}) {
  const body = box(w, h, x, y, z0, z1, M.chipBlack(), 0.12);
  const top = decal(w * 0.96, h * 0.96, x, y, z1 + 0.006, M.chip(chipTexture(lines, opts)));
  return group(body, top);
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
  return group(extrude(s, ...L.zMidframe, M.aluRaw()));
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
  strips.push(box(6, 1.2, -29, 36.8, -1.2, -1.0, lds, 0.05));
  return group(strips);
};

B.coverGlass = () => group(slab(L.glassW, L.glassH, L.glassR, ...L.zCover, M.coverGlass(), { bevel: 0.15, bevelSize: 0.1 }));

B.oled = () => {
  const body = slab(65.6, 143.2, 8.2, ...L.zPanel, M.oledBack());
  const screen = decal(63.4, 141.0, 0, 0, L.zPanel[1] + 0.01, M.screen(screenTexture()));
  return group(body, screen);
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
  const vc = slab(30, 34, 3, 1.55, 1.95, M.copper(), { cx: 15, cy: 40 });
  const graphite = slab(44, 60, 4, 1.95, 1.99, M.plastic(), { cx: 4, cy: -20 });
  graphite.material.color.set('#3c3f45');
  return group(vc, graphite);
};

B.boardLower = () => {
  const pcb = extrude(polyShape(LOWER_BOARD), -3.2, -2.4, M.pcb());
  const smd = passives(7, 140, (x, y) => pointInPoly(x, y, LOWER_BOARD), -2.4, [
    [-27, 30, 7, 9.5], [-18, 30, 7, 9.5], [6, 40, 8, 8], [24, 32, 7, 6], [-9, 33, 4.5, 4.5], [-9, 27, 4, 4],
  ]);
  // board-to-board connectors (battery, display, cameras)
  const btb = [
    box(6, 2.2, 20, 23.6, -2.4, -1.7, M.plastic(), 0.1),
    box(7, 2.2, -14, 23.6, -2.4, -1.7, M.plastic(), 0.1),
    box(2.2, 6, -28, 44, -2.4, -1.7, M.plastic(), 0.1),
  ];
  return group(pcb, smd, btb);
};

B.interposer = () => {
  // 1.5 mm ring of walls; the right wall has a gap for the SIM tray
  const { cx, cy, w, h } = UPPER, t = 1.5, m = M.pcbDark();
  const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2;
  const gap = [L.simY - 5.5, L.simY + 5.5];
  return group(
    box(w, t, cx, y0 + t / 2, -2.4, -0.3, m, 0.1),
    box(w, t, cx, y1 - t / 2, -2.4, -0.3, m, 0.1),
    box(t, h - 2 * t, x0 + t / 2, cy, -2.4, -0.3, m, 0.1),
    box(t, gap[0] - (y0 + t), x1 - t / 2, (gap[0] + y0 + t) / 2, -2.4, -0.3, m, 0.1),
    box(t, y1 - t - gap[1], x1 - t / 2, (gap[1] + y1 - t) / 2, -2.4, -0.3, m, 0.1),
  );
};

B.boardUpper = () => {
  const pcb = slab(UPPER.w, UPPER.h, 2, -0.3, 0.5, M.pcb(), { cx: UPPER.cx, cy: UPPER.cy });
  const test = (x, y) => Math.abs(x - UPPER.cx) < UPPER.w / 2 - 1 && Math.abs(y - UPPER.cy) < UPPER.h / 2 - 1;
  const smd = passives(42, 120, test, 0.5, [
    [13, 44, 14, 14], [11.5, 28.5, 12, 11], [27, 46, 7, 7], [27, 36, 6, 6], [2.5, 50, 8, 8], [27, 27.5, 5, 5],
  ]);
  return group(pcb, smd);
};

B.soc = () => group(
  box(12.6, 12.6, 13, 44, 0.5, 0.85, M.pcbDark(), 0.1),
  chip(11.6, 11.6, 13, 44, 0.85, 1.05, [['SNAPDRAGON', 0.12], ['8 ELITE', 0.16], ['SM8750', 0.1]], { fg: '#e9e1d2', logo: true }),
);

B.ram = () => chip(12.0, 12.0, 13, 44, 1.08, 1.5, [['LPDDR5X', 0.14], ['12 GB', 0.2], ['10667 MT/s', 0.09]], { fg: '#cfd4da' });

B.ufs = () => chip(11, 9, 11.5, 28.5, 0.5, 1.3, [['UFS 4.1', 0.18], ['256 GB', 0.22]], { fg: '#cfd4da' });

B.pmic = () => group(
  chip(6, 6, 27, 46, 0.5, 1.0, [['PM8750', 0.22]]),
  chip(5, 5, 27, 36, 0.5, 0.95, [['PMK8750', 0.2]]),
);

B.wifi = () => group(
  box(7.4, 7.4, 2.5, 50, 0.5, 1.4, M.shield(), 0.2),
  decal(5, 2.2, 2.5, 50, 1.41, M.chip(chipTexture([['FC7900', 0.6]], { bg: '#aeb3ba', fg: '#2a2d31', w: 256, h: 112 }))),
);

B.dac = () => chip(4, 4, 27, 27.5, 0.5, 0.9, [['CS43131', 0.24]]);

B.rfTransceiver = () => group(
  box(7.6, 7.6, 6, 40, -2.4, -1.5, M.shield(), 0.2),
  decal(5, 2, 6, 40, -1.49, M.chip(chipTexture([['SDR', 0.6]], { bg: '#aeb3ba', fg: '#2a2d31', w: 256, h: 102 }))),
);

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
  const cell = slab(w, h, 2.5, z0, z1, M.battery(null), { cx, cy, bevel: 0.4, bevelSize: 0.3 });
  cell.material.color.set('#2a2e35');
  const label = decal(w - 4, h - 4, cx, cy, z0 - 0.01, M.battery(batteryTexture()), true);
  const pcm = box(36, 2.2, 0, cy + h / 2 - 0.6, z0 + 1.2, z0 + 3.0, M.pcbDark(), 0.2);
  const tab = box(6, 4, 20, cy + h / 2 + 1.5, -2.0, -1.8, M.flex(), 0.05);
  const pulls = [-18, 18].map((x) => box(5, 8, x, cy - h / 2 - 2, z0 - 0.05, z0 + 0.05, M.rubber(), 0.02));
  pulls.forEach((p) => p.material.color.set('#2d6cdf'));
  return group(cell, label, pcm, tab, pulls);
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
  return group(parts);
};

B.camMain = () => {
  const { x, y } = L.camMain;
  return group(
    box(12.5, 12.5, x, y, -3.6, 1.3, M.plastic(), 0.6),
    box(12.9, 12.9, x, y, -0.2, 1.3, M.shield(), 0.5),
    cyl(5.2, x, y, -5.7, -3.6, M.chipBlack()),
    cyl(4.4, x, y, -5.78, -5.6, M.lens()),
    ring(5.2, 4.4, x, y, -5.75, -5.7, M.gold()),
    box(5, 9, x + 6, y - 9.5, 0.6, 0.8, M.flex(), 0.05),
  );
};

B.camUltra = () => {
  const { x, y } = L.camUltra;
  return group(
    box(9.5, 9.5, x, y, -3.4, 0.6, M.plastic(), 0.5),
    cyl(3.9, x, y, -5.7, -3.4, M.chipBlack()),
    cyl(3.0, x, y, -5.78, -5.6, M.lens()),
    box(4, 6, x + 6, y - 6, 0.0, 0.2, M.flex(), 0.05),
  );
};

B.camTele = () => {
  const { x, y } = L.camTele;
  const housing = box(8.6, 28, x, 53.5, -3.4, 1.4, M.plastic(), 0.5);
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
  return group(housing, prism, lenses, sensor, window_, glass, coils);
};

B.camFront = () => {
  const { x, y } = L.frontCam;
  return group(
    box(6.6, 6.6, x, y, 0.4, 1.4, M.plastic(), 0.4),
    cyl(2.9, x, y, 1.4, 2.55, M.chipBlack()),
    cyl(1.6, x, y, 2.55, 2.6, M.lens()),
    box(3, 6, x, y - 6, 0.4, 0.55, M.flex(), 0.05),
  );
};

B.flash = () => group(
  cyl(1.8, -10, 47.5, -5.65, -4.6, M.led()),
  box(2.0, 2.0, -5, 47.5, -5.65, -4.6, M.chipBlack(), 0.2),
  box(10, 3, -7.5, 47.5, -4.6, -4.4, M.flex(), 0.05),
);

B.speakerBottom = () => {
  const spk = box(21, 13, 20, -64.5, -3.2, 1.8, M.speaker(), 4);
  const membrane = slab(10, 6, 2.5, 1.8, 1.85, M.foam(), { cx: 20, cy: -64.5 });
  const holes = [];
  // grille on the flat part of the bottom edge (|x| < 24.5)
  for (let i = 0; i < 6; i++) holes.push(cylY(0.55, 11 + i * 2.2, -74.5, -73.6, L.zMid, M.hole(), 16));
  return group(spk, membrane, holes);
};

// Top stereo speaker (balanced stereo, see D16): boxed driver in the top-right corner,
// firing through a grille in the top edge, centred in the thickness like the jack.
B.speakerTop = () => {
  const { x, y, w, h } = L.topSpeaker;
  const spk = box(w, h, x, y, -4.8, 1.4, M.speaker(), 3);
  const membrane = slab(7, 4.5, 1.8, 1.4, 1.44, M.foam(), { cx: x - 1, cy: y - 1 });
  // port routes left so the grille sits on the flat part of the top edge, between jack and corner
  const port = box(7, 2.4, 21.1, 71.9, L.zMid - 0.9, L.zMid + 0.9, M.speaker(), 0.4);
  const holes = [];
  for (let i = 0; i < 4; i++) holes.push(cylY(0.55, 18.4 + i * 1.7, 72.6, 74.5, L.zMid, M.hole(), 16));
  return group(spk, membrane, port, holes);
};

B.earpiece = () => group(
  box(11, 2.4, 0, 70.6, 0.6, 2.0, M.speaker(), 0.6),
  box(9, 0.5, 0, 72.0, 1.4, 1.9, M.mesh(), 0.1),
);

B.jack = () => {
  const x = L.jackX, z = L.zMid; // opening centred between front and back edges of the top face
  const housing = box(6.2, 13.5, x, 65.8, z - 2.1, z + 2.1, M.plastic(), 0.6);
  const sleeve = cylY(2.05, x, 70, 72.8, z, M.gold(), 28);
  const hole = cylY(1.78, x, 71, 74.45, z, M.hole(), 28);
  const contacts = [61, 63, 65, 67].map((yy) => box(6.8, 0.6, x, yy, z + 1.3, z + 1.6, M.gold(), 0.05));
  return group(housing, sleeve, hole, contacts);
};

B.mics = () => group(
  box(3, 2, 5.5, -70.8, L.zMid - 0.4, L.zMid + 0.4, M.shield(), 0.2),
  cylY(0.4, 5.5, -74.45, -72, L.zMid, M.hole(), 12),
  box(3, 2, -4, 70.8, L.zMid - 0.5, L.zMid + 0.5, M.shield(), 0.2),
  cylY(0.4, -4, 72, 74.45, L.zMid, M.hole(), 12),
  box(2.4, 2, -5, 67, -4.2, -3.6, M.shield(), 0.2),
);

B.usbc = () => group(
  // centred in the 10.3 mm thickness (L.zMid), like the jack on the top edge
  box(9.0, 7.8, 0, -69.9, L.zMid - 1.65, L.zMid + 1.65, M.steel(), 1.5),
  box(8.4, 0.7, 0, -74.15, L.zMid - 1.3, L.zMid + 1.3, M.hole(), 1.2),
  box(6.6, 5.5, 0, -70.5, L.zMid - 0.35, L.zMid + 0.35, M.plastic(), 0.1),
);

B.subBoard = () => {
  const pcb = slab(25, 13, 1.5, -3.65, -2.85, M.pcb(), { cx: -4.5, cy: -65 }); // lowered with the centred USB-C
  const test = (x, y) => Math.abs(x + 4.5) < 11.5 && Math.abs(y + 65) < 5.5 && Math.abs(x) > 5.5 && !(x < -5 && x > -17);
  const smd = passives(99, 25, test, -2.85);
  return group(pcb, smd);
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
  const f = M.flex();
  return group(
    box(5, 80, 28.5, -18, 1.86, 1.98, f, 0.05),
    box(5, 4, 28.5, 23.5, 0.4, 0.55, f, 0.05),
    box(5, 4, 28.5, -59.5, -1.95, -1.8, f, 0.05),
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

B.haptics = () => group(
  box(13, 9.5, -24, -63.5, -3.2, 0.6, M.steel(), 0.6),
  box(3, 4, -16.5, -63.5, -1.5, -1.2, M.flex(), 0.05),
);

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
