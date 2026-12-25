// Procedural 3D models for every part in src/data/parts.js.
// Coordinates in mm. X = width (+ is the right edge seen from the screen), Y = height (top +),
// Z = thickness (display +, back −). Structural meshes carry a density (userData.rho, g/mm³) so their masses
// are computed from the geometry: npm run mass.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  rrShape, rrHole, rrRing, circleHole, polyShape, polyHole, stadiumShape, stadiumHole, slab, box, cyl, cylY, ring, decal,
  group, prism, prismGeo, sweepGeo, csg, mmUV,
} from './geometry.js';
import {
  disc, annulus, shell, merged, pointInPoly, edgeDist, mark, flexYZ, flexXZ, connector, shieldCan, chip, smd, spiralCoil,
  lensElement, lensStack, lensFront, baffle, beads,
} from './detail.js';
import { chipTexture, markTexture, screenTexture, batteryTexture } from './artwork.js';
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

/** x range on the given side, for a range a…b given on the right (+x) side. */
const sideX = (side, a, b) => (side > 0 ? [a, b] : [-b, -a]);
/** In the exploded view, move this sub-group with another part (plus an extra pull-out) instead of with its own part. */
const explodeWith = (obj, partId, add = [0, 0, 0]) => { obj.userData.explode = { with: partId, add }; return obj; };
const keepOut = (pts, s) => pts.map(([x, y]) => [x, y, s, s]);
/** PCB outline with screw holes [x, y, r]. */
function boardShape(poly, holes) {
  const s = polyShape(poly);
  holes.forEach(([x, y, r]) => s.holes.push(circleHole(r, x, y)));
  return s;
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

// ── Builders ─────────────────────────────────────────────────────────────
const B = {};

// Side band: a swept cross-section with ledges, then real cut-outs (CSG)
function bandProfile() {
  const ex = 1.15, ez = 1.9, seg = 12; // softly rounded front and back edges (elliptical)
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
  const c = [], rims = [], opt = { curveSegments: 16 }; // rims overlap the holes, so they are cut in a second pass
  // stadium key holes and SIM slot through the side walls (0.12 mm clearance round the keys)
  for (const k of Object.values(L.keys)) c.push(prismGeo(stadiumShape(k.len + 0.24, 2.84, k.y, ZM), 'x', ...sideX(k.side, 33.4, 37), opt));
  c.push(prismGeo(stadiumShape(10.84, 2.64, L.simY, ZM), 'x', 33.4, 37, opt));
  // bottom edge: USB-C (stadium) with a diamond-cut chamfer, speaker grille right, microphone + matching blind holes left
  c.push(prismGeo(stadiumShape(9.2, 3.5, 0, ZM), 'y', -76, -72.3, opt));
  rims.push(prismGeo(stadiumShape(9.8, 4.1, 0, ZM), 'y', -74.62, -74.0, { bevel: 0.3, bevelSegments: 1, curveSegments: 16 }));
  const hole = (r, x, y0, y1) => prismGeo(disc(r, x, ZM), 'y', y0, y1, { curveSegments: 12 });
  const sink = (x, s, r) => new THREE.CylinderGeometry(s > 0 ? r + 0.17 : r, s > 0 ? r : r + 0.17, 0.2, 24).translate(x, s * (HY - 0.04), ZM); // countersunk rim
  for (let i = 0; i < 6; i++) { c.push(hole(0.6, 11 + i * 2.2, -76, -72.3)); rims.push(sink(11 + i * 2.2, -1, 0.6)); }
  for (let i = 0; i < 6; i++) { c.push(hole(0.6, -11 - i * 2.2, -76, i ? -73.4 : -72.3)); rims.push(sink(-11 - i * 2.2, -1, 0.6)); }
  // top edge: headphone jack, top speaker grille, noise microphone
  c.push(hole(1.85, L.jackX, 72.3, 76)); rims.push(sink(L.jackX, 1, 1.85));
  for (let i = 0; i < 4; i++) { c.push(hole(0.55, -18.4 - i * 1.7, 72.3, 76)); rims.push(sink(-18.4 - i * 1.7, 1, 0.55)); }
  c.push(hole(0.4, 4, 72.3, 76));
  return [c, rims];
}

// Antenna splits: 1 mm slots through the band just past the flat edges, filled with glass-filled PBT
const antennaSlits = () => [-25.5, 25.5].flatMap((x) => [1, -1].map((s) => new THREE.BoxGeometry(1, 6, 12).translate(x, s * 73, ZM)));

let bandGeo = null;
function bandGeometry() {
  if (!bandGeo) {
    const base = sweepGeo(bandProfile(), W, H, CR, 32);
    const slits = antennaSlits(), [cuts, rims] = bandCutters();
    // PBT overmould behind each split locks the two aluminium segments together
    const lock = sweepGeo([[1.42, -4.7, 0], [1.42, 1.3, 0], [2.2, 1.3, 0], [2.2, -4.7, 0]], W, H, CR, 16);
    const zones = [-1, 1].flatMap((sx) => [-1, 1].map((sy) => new THREE.BoxGeometry(3.6, 5, 8).translate(sx * 26.9, sy * 73, -1.7)));
    bandGeo = { body: csg(base, [['sub', [...cuts, ...slits]], ['sub', rims]]), fills: csg(base, [['and', slits]]), locks: csg(lock, [['and', zones]]) };
  }
  return bandGeo;
}

B.frame = () => {
  const { body, fills, locks } = bandGeometry();
  const al = M.alu();
  const band = rho(new THREE.Mesh(body, al), RHO.al7075);
  const fill = rho(new THREE.Mesh(fills, M.fill()), RHO.pbt);
  // screw tabs on the flange: the mid-frame is screwed down at 8 points
  const tabs = FLANGE_SCREWS.map(([x, y]) => rho(prism(annulus(1.2, 0.55, x, y), 'z', ...BAND.zFlange, al), RHO.al7075));
  // laser-cleared, gold-plated antenna feed pads on the inner wall
  const feeds = [-25, -40].flatMap((y) => [-1, 1].map((s) => new THREE.BoxGeometry(0.05, 2.6, 1.6).translate(s * 34.08, y, -1)));
  return group(band, fill, rho(new THREE.Mesh(locks, M.fill()), RHO.pbt), tabs, merged(feeds, M.gold()));
};

B.midframe = () => {
  const mg = M.magnesium(), cut = M.magMachined();
  // 0.3 mm web across the whole phone (under the display)…
  const web = rrShape(MF.w, MF.h, MF.r);
  web.holes.push(
    circleHole(3.4, L.frontCam.x, L.frontCam.y), rrHole(3.6, 2.6, 0.6, L.prox.x, L.prox.y),
    rrHole(8, 2.6, 1, 0, 70.4), // earpiece acoustic port
    polyHole(MF_BOTTOM_CUT),
  );
  const parts = [rho(prism(web, 'z', 2.3, 2.6, mg), RHO.mg)];
  // …with a machined 1.4 mm rim, a pad over the vapour chamber and ribs underneath (z 2.0 … 2.3)
  const rim = csg(prismGeo(rrRing(MF.w, MF.h, MF.r, MF.w - 2.8, MF.h - 2.8, MF.r - 1.4), 'z', 2.0, 2.3, { curveSegments: 16 }),
    [['sub', new THREE.BoxGeometry(8.4, 2.6, 1).translate(0, 71.4, 2.15)]]);
  parts.push(rho(new THREE.Mesh(rim, cut), RHO.mg));
  parts.push(rho(prism(polyShape(VC_POLY), 'z', 2.0, 2.3, cut), RHO.mg));
  const ribs = [
    [64.5, 1, 0, -26.5], [64.5, 1, 0, -2.5], [64.5, 1, 0, 21.5], // across the battery
    [1, 66.6, 0, -10.7],                                         // along the middle, fingerprint window to the pad
    [25.6, 1, -19.4, -51], [21.2, 1, 21.6, -51],                 // below the battery
  ];
  ribs.forEach(([w, h, x, y]) => parts.push(rho(box(w, h, x, y, 2.0, 2.3, mg, 0.05), RHO.mg)));
  // bosses: board-stack screws, camera-bracket stand-offs, USB-C bracket
  BOARD_SCREWS.forEach(([x, y]) => parts.push(rho(prism(annulus(1.1, 0.5, x, y), 'z', 0.5, 2.0, cut, { bevel: 0.06 }), RHO.mg)));
  CAM_SCREWS.forEach(([x, y]) => parts.push(rho(prism(annulus(1.0, 0.45, x, y), 'z', -3.62, 2.3, cut, { bevel: 0.06 }), RHO.mg)));
  USB_SCREWS.forEach(([x, y]) => parts.push(rho(prism(annulus(0.95, 0.45, x, y), 'z', 1.03, 2.3, cut), RHO.mg)));
  // display side: shallow stamped pockets, ejector-pin witness marks and the casting code
  const pins = [];
  for (const x of [-27, -9, 9, 27]) for (const y of [-38, -14, 10, 34, 58]) pins.push(prismGeo(annulus(1.5, 1.38, x, y), 'z', 2.6, 2.612, { curveSegments: 10 }));
  parts.push(merged(pins, cut));
  parts.push(mark('midframe', 26, 6, -14, -30, 2.6, [{ t: 'TALO TL1  MID-FRAME', x: -12.6, y: 1.5, s: 1.3, w: 600 }, { t: 'AZ91D  CAV 04  REV B', x: -12.6, y: -0.6, s: 1.05 }], { codes: [[7.6, 2.6, 5, 9]], shellMark: false, px: 30 }));
  return group(parts);
};

B.backPlate = () => {
  const i = L.island, g = L.rfPanel;
  const s = rrShape(L.glassW, L.glassH, L.glassR);
  s.holes.push(rrHole(i.w + 0.12, i.h + 0.12, i.r + 0.06, i.cx, i.cy), rrHole(g.w + 0.12, g.h + 0.12, g.r + 0.06, g.cx, g.cy));
  return group(rho(prism(s, 'z', L.zBack, L.zBackGlassIn, M.backAlu(), { bevel: 0.07 }), RHO.al6013));
};

B.rfWindow = () => {
  const { cx, cy, w, h, r } = L.rfPanel;
  const panel = rho(prism(rrShape(w, h, r, cx, cy), 'z', L.zBack, L.zBackGlassIn, M.rfGlass(), { bevel: 0.14, bevelSegments: 5 }), RHO.glass);
  // laser-polished wordmark in the etched glass, centred on the Qi2 coil
  const logo = decal(17, 5.3, L.coil.x, L.coil.y, L.zBack - 0.004, M.logo(markTexture('logo', 17, 5.3, [{ t: 'talo', s: 4.4, w: 350, a: 'center', sp: 0.32, x: 0.16 }])), true);
  return group(panel, logo);
};

/** Polished, chamfered ring round a camera window (lathe profile, flush with the back). */
function lensRing(ri, ro, x, y, mat) {
  const pts = [[ri, -5.55], [ri, -5.72], [ri + 0.1, -5.82], [ri + 0.34, -5.985], [ri + 0.42, -6.0], [ro - 0.2, -6.0], [ro - 0.06, -5.95], [ro, -5.82], [ro, -5.55], [ri, -5.55]];
  const geo = new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), 96).rotateX(Math.PI / 2);
  geo.translate(x, y, 0);
  return rho(new THREE.Mesh(geo, mat), RHO.al7075);
}

B.cameraDeco = () => {
  const { cx, cy, w, h, r } = L.island;
  const { camMain: m, camUltra: u, camTele: t, flash: f, tof, rearMic } = L;
  // glossy glass panel, flush with the back plate (contrasts with the etched Qi2 panel)
  const s = rrShape(w, h, r, cx, cy);
  s.holes.push(
    circleHole(6.64, m.x, m.y), circleHole(5.04, u.x, u.y), circleHole(4.84, t.x, t.y),
    circleHole(1.95, f.x, f.y), circleHole(1.35, tof.x, tof.y), circleHole(0.45, rearMic.x, rearMic.y),
  );
  const plate = rho(prism(s, 'z', L.zBack, L.zBackGlassIn, M.camGlass(), { bevel: 0.12, bevelSegments: 5, curveSegments: 40 }), RHO.glass);
  const polish = M.aluPolish();
  const rings = [lensRing(5.6, 6.6, m.x, m.y, polish), lensRing(4.2, 5.0, u.x, u.y, polish), lensRing(4.0, 4.8, t.x, t.y, polish)];
  const sap = M.sapphire();
  const covers = [[m, 5.6], [u, 4.2], [t, 4.0]].map(([p, rr]) => rho(cyl(rr, p.x, p.y, -5.95, -5.75, sap, 96), RHO.sapphire));
  return group(plate, rings, covers,
    cyl(1.9, f.x, f.y, -5.96, -5.8, M.diffuser(), 48),          // Fresnel flash lens
    ring(1.95, 1.62, f.x, f.y, -5.78, -5.74, M.ink()),
    cyl(1.3, tof.x, tof.y, -5.96, -5.78, M.sapphire(), 40),     // dToF / spectral window
    ring(1.35, 0.75, tof.x, tof.y, -5.77, -5.73, M.ink()),
    cyl(0.45, rearMic.x, rearMic.y, -5.5, -5.35, M.hole(), 16), // rear mic port
  );
};

B.antennas = () => {
  // the 4 band segments between the plastic splits are the cellular antennas (fed from the boards);
  // laser-structured antennas for Wi-Fi / GNSS inside
  const g = M.gold();
  const meander = (x, y, z, n, w, h, axis) => { // printed meander line
    const out = [];
    for (let i = 0; i < n; i++) {
      const o = (i - (n - 1) / 2) * w;
      if (axis === 'z') out.push(new THREE.BoxGeometry(0.28, h, 0.03).translate(x + o, y, z), new THREE.BoxGeometry(w + 0.28, 0.28, 0.03).translate(x + o + w / 2, y + (i % 2 ? -1 : 1) * (h / 2 - 0.14), z));
      else out.push(new THREE.BoxGeometry(0.03, 0.28, h).translate(x, y + o, z), new THREE.BoxGeometry(0.03, w + 0.28, 0.28).translate(x, y + o + w / 2, z + (i % 2 ? -1 : 1) * (h / 2 - 0.14)));
    }
    return out;
  };
  return group(
    box(9.6, 2.4, -24, 66.5, 1.42, 1.52, M.plastic(), 0.04),
    merged(meander(-24.4, 66.5, 1.54, 9, 0.95, 2, 'z'), g),  // Wi-Fi/BT on top of the top speaker box
    box(0.25, 8.4, 33.0, 52, -2.1, 0.1, M.plastic(), 0.04), box(0.25, 8.4, -33.0, 4, -2.1, 0.1, M.plastic(), 0.04),
    merged([...meander(32.86, 51.7, -1, 8, 0.95, 1.8, 'x'), ...meander(-32.86, 3.7, -1, 8, 0.95, 1.8, 'x')], g), // GNSS right, UWB-ready left
  );
};

B.coverGlass = () => {
  const glass = rho(prism(rrShape(L.glassW, L.glassH, L.glassR), 'z', ...L.zCover, M.coverGlass(), { bevel: 0.2, bevelSegments: 6 }), RHO.glass);
  glass.renderOrder = 2; // drawn after the other see-through meshes it covers
  // black ink border printed inside the glass, just outside the active area
  const ink = prism(rrRing(L.glassW - 0.3, L.glassH - 0.3, L.glassR - 0.15, 63.6, 141.2, 7.3), 'z', 3.745, 3.75, M.ink());
  // display frame: glass-filled PC rim bonded round the glass, sits on the mid-frame (notch = earpiece path)
  const frameGeo = csg(prismGeo(rrRing(MF.w, MF.h, MF.r, 66.0, 143.6, 8.5), 'z', 2.6, 3.7, { curveSegments: 16 }),
    [['sub', new THREE.BoxGeometry(10, 3, 1.4).translate(0, 72, 3.15)]]);
  const frame = rho(new THREE.Mesh(frameGeo, M.plastic()), RHO.pc);
  return group(glass, ink, frame, box(8, 0.35, 0, 71.75, 3.74, 3.78, M.mesh(), 0.02)); // earpiece slot mesh
};

B.oled = () => {
  const [z0, z1] = L.zPanel, cam = () => [circleHole(1.95, L.frontCam.x, L.frontCam.y)];
  const body = shell(slab(65.6, 143.2, 8.2, z0, z1, M.oledBack(), { holes: cam() }));
  const screen = decal(63.4, 141.0, 0, 0, z1 + 0.01, M.screen(screenTexture()));
  // panel stack, back to front: cushion, copper heat-spread film, LTPO backplane, RGB emitters,
  // thin-film encapsulation, circular polariser
  const layer = (a, b, mat, inset = 0.4) => slab(65.6 - inset * 2, 143.2 - inset * 2, 8.2 - inset, a, b, mat, { holes: cam() });
  // chip-on-panel tail bent under the panel, display driver IC, and the flex to the main board: through the
  // mid-frame pocket and channel, down past the battery's lower edge, along the battery in its swelling gap
  const f = M.flexAmber(), x = 8, w = 4.6;
  const tail = [
    flexYZ(0, 10, [[-71.7, 2.75], [-71.7, 2.5], [-60.2, 2.5]], { t: 0.1, r: 0.2, mat: f }),
    chip(9, 1.3, 0, -66, 2.2, 2.45, [['TALO DDI-6', 0.6]], { w: 1024, h: 148, code: false, bare: true }),
    smd(5, 7, (px, py) => Math.abs(px) < 4.6 && py < -62.2 && py > -64.8, 2.45, [], { down: true, maxH: 0.3, bounds: [-5, 5, -65, -62] }),
    box(10.3, 2.0, 5.15, -61, 2.45, 2.55, f, 0.05),
    flexYZ(x, w, [[-60.2, 2.5], [-51.5, 2.5], [-51.5, 1.56], [21.8, 1.56], [21.8, -3.97], [24.1, -3.97]], { t: 0.11, r: 0.4, mat: f }),
  ];
  return group(body, screen, tail,
    mark('oled', 34, 9, 0, 8, z0, [{ t: 'TALO 6.1 LTPO AMOLED', x: -16, y: 2.6, s: 1.7, w: 600 }, { t: '2640 × 1216  1–120 Hz', x: -16, y: 0.2, s: 1.35 }, { t: 'LOT 2651-07  PANEL B', x: -16, y: -1.9, s: 1.2 }], { back: true, color: '#9ea3a9', codes: [[10, 3.6, 6.4, 23]], px: 30 }),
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
    prism(rrShape(8.6, 8.6, 0.5, x, y), 'z', 2.25, 2.55, M.chipBlack(), { bevel: 0.04 }),
    prism(rrShape(7.6, 7.6, 0.3, x, y), 'z', 2.55, 2.58, M.silicon()),
    mark('fps', 7, 3, x, y - 1.6, 2.58, [{ t: '3D SONIC GEN 2', x: -3.2, y: 0.2, s: 0.62, w: 600 }], { color: '#c6ccd6', shellMark: false, px: 60 }),
    box(3.0, 2.0, 5.5, -52.75, 2.45, 2.55, M.flexAmber(), 0.05), // joins the display flex in the channel
  );
};

const VC_CUTS = [...BOARD_SCREWS, [-32.6, 30], [32.6, 30], [-32.6, 58]];

B.vaporChamber = () => {
  const cut = (r, z0, z1) => VC_CUTS.map(([x, y]) => prismGeo(disc(r, x, y), 'z', z0, z1, { curveSegments: 16 }));
  // L-shaped vapour chamber over the whole board sandwich: thin welded flange, raised lid with pillar dimples
  const cu = M.copper();
  const flange = shell(new THREE.Mesh(csg(prismGeo(polyShape(VC_POLY), 'z', 1.68, 1.78), [['sub', cut(1.3, 1.5, 2.0)]]), cu));
  const inset = [[-31, 23.8], [31.2, 23.8], [31.2, 37.2], [1.2, 37.2], [1.2, 56.2], [-31, 56.2]];
  const lidGeo = (z0, z1) => csg(prismGeo(polyShape(inset), 'z', z0, z1, { bevel: 0.08, bevelSegments: 2 }), [['sub', cut(1.9, 1.5, 2.0)]]);
  const lid = shell(new THREE.Mesh(lidGeo(1.76, 1.95), M.copperStamped())), base = shell(new THREE.Mesh(lidGeo(1.55, 1.7), M.copperStamped()));
  const inner = [[-30.7, 24.1], [30.9, 24.1], [30.9, 36.9], [0.9, 36.9], [0.9, 55.9], [-30.7, 55.9]];
  const wick = new THREE.Mesh(csg(prismGeo(polyShape(inner), 'z', 1.6, 1.65), [['sub', cut(2.1, 1.55, 1.7)]]), M.foam());
  const pts = [];
  for (let x = -30.2; x < 31; x += 2.4) for (let y = 24.6; y < 56; y += 2.4)
    if (pointInPoly(x, y, inner) && VC_CUTS.every(([cx, cy]) => Math.hypot(x - cx, y - cy) > 2.4)) pts.push([x, y]);
  const pg = new THREE.CylinderGeometry(0.22, 0.22, 0.24, 8); pg.rotateX(Math.PI / 2);
  const pillars = new THREE.InstancedMesh(pg, M.copper(), pts.length);
  const m4 = new THREE.Matrix4();
  pts.forEach(([x, y], i) => pillars.setMatrixAt(i, m4.makeTranslation(x, y, 1.79)));
  // graphite: under the mid-frame over the battery, and inside the Qi2 panel (hole over the coils)
  const top = slab(60, 70, 4, 1.95, 1.99, M.graphite(), { cx: 0, cy: L.battery.cy });
  const back = slab(62, 104, 6.5, -5.29, -5.25, M.graphite(), { cx: 0, cy: L.rfPanel.cy, holes: [circleHole(30.6, L.coil.x, L.coil.y)] });
  return group(flange, lid, base, wick, pillars, top, explodeWith(group(back), 'rfWindow', [0, 0, 7]),
    mark('vc', 22, 5, 18, 29, 1.95, [{ t: 'VAPOUR CHAMBER  0.40', x: -10.6, y: 1.1, s: 1.15, w: 600 }, { t: 'CU C1020  LOT 118', x: -10.6, y: -0.7, s: 0.95 }], { color: '#5d3218', codes: [[7.2, 1.8, 3.4, 77]], px: 36 }),
    mark('vcb', 22, 5, 14, 30.5, 1.55, [{ t: 'VAPOUR CHAMBER  0.40', x: -10.6, y: 1.1, s: 1.15, w: 600 }, { t: 'CU C1020  LOT 118', x: -10.6, y: -0.7, s: 0.95 }], { back: true, color: '#5d3218', codes: [[7.2, 1.8, 3.4, 77]], px: 36 }),
  );
};

B.boardLower = () => {
  const holes = [...BOARD_SCREWS.map(([x, y]) => [x, y, 0.6]), ...BTB_SCREWS.map(([x, y]) => [x, y, 0.55])];
  const pcb = prism(boardShape(LOWER_BOARD, holes), 'z', -3.2, -2.4, M.pcb());
  const inPoly = (x, y) => pointInPoly(x, y, LOWER_BOARD) && edgeDist(x, y, UPPER_BOARD) > 1.9 && edgeDist(x, y, LOWER_BOARD) > 0.5; // clear of the interposer
  // Double-sided and fully shielded, like a production board: cans between the boards (top side)…
  const topCans = [
    [-30.75, -13.75, 25, 36, 'PA'],   // cellular power amplifiers
    [-12, -1.5, 25, 36.5, 'NFC'],     // NFC + secure element
    [0, 18, 25, 35.6, 'CHG'],         // charging (65 W switched-cap); the SIM tray slides in to its right
    [-17, 0, 38, 55.6, 'RF'],         // RF transceiver
  ];
  // …and on the bottom side, facing the back (0.7 mm insulating gap + graphite keep the back cool)
  const underCans = [
    [-31, -1.5, 26, 37.5, 'M1'], [0, 30.5, 26, 37, 'M2'], [-17, 0, 39, 57, 'M3'], [-30.2, -19, 39, 59.6, 'M4'], [-8.8, 1.3, 59, 69.5, 'M5'],
  ];
  const rect = ([x0, x1, y0, y1]) => [(x0 + x1) / 2, (y0 + y1) / 2, x1 - x0 + 0.5, y1 - y0 + 0.5];
  const chipKeep = [[-22.5, 30, 17, 10], [9, 30, 7.4, 6.4], [-9, 33, 5, 5], [-9, 27, 4.5, 4.5], [-6, 41, 9, 9], [26, 31, 16, 12]];
  const top = smd(7, 90, inPoly, -2.4, chipKeep, { maxH: 0.7 });
  const under = (x, y) => pointInPoly(x, y, LOWER_BOARD) && edgeDist(x, y, LOWER_BOARD) > 0.4;
  const bottom = smd(71, 150, under, -3.2, [[20, 23.6, 7, 3], [-6, 23.6, 7, 3], [8, 23.6, 7, 3], ...underCans.map(rect), ...keepOut([...BOARD_SCREWS, ...BTB_SCREWS], 2.6)], { down: true, maxH: 0.7 });
  const insideM = smd(33, 90, (x, y) => underCans.some(([a, b, c, d]) => x > a + 0.7 && x < b - 0.7 && y > c + 0.7 && y < d - 0.7), -3.2, [[-12, 46, 6, 6], [18.5, 31, 5, 5], [-20, 30, 7, 5]], { down: true, maxH: 0.7 });
  const flip = (g) => { g.rotation.y = Math.PI; g.position.set(0, 0, 0); return g; };
  // chips on the bottom side are built face-up and turned over (x and z mirrored)
  const chips = [chip(5, 5, 12, 46, 3.2, 4.05, [['PM8750B', 0.2], ['TL 2651', 0.13]]), chip(4, 4, -18.5, 31, 3.2, 4.0, [['BUCK', 0.24], ['12A', 0.18]]), chip(6, 4, 20, 30, 3.2, 3.9, [['SAW ×8', 0.24], ['2651', 0.17]], { h: 512 })].map(flip);
  const btb = [20, -6, 8].map((x) => connector(x, 23.6, 6, 2.2, -3.9, -3.2)); // battery, main flex, display
  const gold = M.gold();
  const screwPads = BOARD_SCREWS.map(([x, y]) => ring(1.1, 0.6, x, y, -3.22, -3.2, gold)); // grounded screw pads
  return group(pcb, top, bottom, insideM, topCans.map(([a, b, c, d, id]) => shieldCan(a, b, c, d, -2.4, -1.35, { id })),
    underCans.map(([a, b, c, d, id]) => shieldCan(a, b, c, d, -4.6, -3.2, { id, down: true })), chips, btb, screwPads);
};

// Interposer ring between the two boards (open where the SIM tray slides in): castellated copper contacts on both
// faces, and a clearance hole wherever a board screw passes through it on its way to the mid-frame boss.
B.interposer = () => {
  const mat = M.pcbDark();
  const segs = walls(UPPER_BOARD, 1.5, -2.38, -0.32, mat, [[32.5, L.simY - 5.5, L.simY + 5.5]]);
  const pads = [], pg = new THREE.CylinderGeometry(0.2, 0.2, 2.1, 10).rotateX(Math.PI / 2);
  const body = segs.map((m) => {
    const g = m.geometry.clone().translate(m.position.x, m.position.y, m.position.z);
    g.computeBoundingBox();
    const { min, max } = g.boundingBox, horiz = max.x - min.x > max.y - min.y;
    for (let a = 0.7; a < (horiz ? max.x - min.x : max.y - min.y) - 0.6; a += 0.75) for (const b of [0.45, 1.05]) {
      const x = horiz ? min.x + a : min.x + b, y = horiz ? min.y + b : min.y + a;
      if (BOARD_SCREWS.every(([sx, sy]) => Math.hypot(x - sx, y - sy) > 1.05)) pads.push(pg.clone().translate(x, y, -1.35));
    }
    const through = BOARD_SCREWS.filter(([x, y]) => x > min.x - 0.7 && x < max.x + 0.7 && y > min.y - 0.7 && y < max.y + 0.7);
    if (!through.length) return m;
    const drills = through.map(([x, y]) => new THREE.CylinderGeometry(0.62, 0.62, 4, 24).rotateX(Math.PI / 2).translate(x, y, -1.35));
    return new THREE.Mesh(csg(g, [['sub', drills]]), mat);
  });
  return group(body, merged(pads, M.gold()));
};

B.boardUpper = () => {
  const pcb = prism(boardShape(UPPER_BOARD, BOARD_SCREWS.map(([x, y]) => [x, y, 0.6])), 'z', -0.3, 0.5, M.pcb());
  const inPoly = (x, y) => pointInPoly(x, y, UPPER_BOARD) && edgeDist(x, y, UPPER_BOARD) > 0.4;
  const field = smd(42, 210, inPoly, 0.5, [
    [-13, 44, 13.6, 13.6], [-11.5, 28.5, 12, 10], [-26.7, 37.15, 10.2, 25.6], [-2.5, 50, 8.2, 8.2], [21.75, 28.75, 18.3, 10.3],
    [28.5, 35.5, 5.2, 3], [20, 35.5, 5.2, 3], [10, 35.5, 5.2, 3], [2, 29, 7.2, 7.2], ...keepOut(BOARD_SCREWS, 2.8),
  ], { maxH: 0.7 });
  const canned = smd(142, 60, (x, y) => (x > -30.7 && x < -22.7 && y > 25.5 && y < 48.8) || (x > 13.7 && x < 29.8 && y > 24.7 && y < 32.8), 0.5,
    [[-27, 46, 7, 7], [-27, 36, 6, 6], [-27, 27.5, 5, 5], [25, 30, 6, 5], [16, 30, 6, 5]], { maxH: 0.6 });
  // underside, inside the sandwich (clear of the interposer walls and the SIM tray)
  const under = smd(43, 110, (x, y) => inPoly(x, y) && edgeDist(x, y, UPPER_BOARD) > 1.9, -0.3, [[25.5, 31, 15, 12]], { down: true, maxH: 0.5 });
  const underCans = [[-30.5, -14, 24.6, 36.5, 'U1'], [-12, -1.5, 24.6, 36.5, 'U2'], [0, 17, 24.6, 36, 'U3'], [-17, 0, 38, 55.6, 'U4']].map(([a, b, c, d, id]) => shieldCan(a, b, c, d, -1.15, -0.3, { id, down: true, vents: false }));
  // nano-SIM reader on the underside: spring contacts press on the card from above
  const gold = M.gold();
  const reader = [box(10, 9, 25.5, 31, -0.55, -0.3, M.plastic(), 0.1)];
  for (let i = 0; i < 6; i++) reader.push(box(0.5, 2.4, 22.5 + (i % 3) * 3, 31 + (i < 3 ? -2 : 2), -0.6, -0.55, gold, 0.02));
  const btb = [28.5, 20, 10].map((x) => connector(x, 35.5, 4.4, 2.2, 0.5, 1.15)); // camera connectors
  return group(pcb, field, canned, under, underCans, reader, btb,
    shieldCan(-31.4, -22, 24.8, 49.5, 0.5, 1.45, { id: 'PWR' }),  // PMIC / DAC
    shieldCan(13, 30.5, 24, 33.5, 0.5, 1.45, { id: 'WLAN' }),     // Wi-Fi front-end modules
    mark('bu', 15, 3, -12, 55, 0.5, [{ t: 'TALO TL1-MLB-U  REV B', x: -7.2, y: 0, s: 0.95, w: 600 }], { color: '#d5dbdc', shellMark: false }),
  );
};

B.soc = () => group(
  box(12.6, 12.6, -13, 44, 0.62, 0.85, M.pcbDark(), 0.03),
  chip(12.2, 12.2, -13, 44, 0.5, 1.05, [['SNAPDRAGON', 0.13], ['8 ELITE', 0.12], ['SM8750', 0.09], ['TW 2651 A', 0.08]]),
);

B.ram = () => chip(12.0, 12.0, -13, 44, 1.08, 1.5, [['LPDDR5X', 0.13], ['12 GB  96 Gb', 0.095], ['10667 MT/s', 0.085], ['K3L 2651', 0.08]], { seed: 4, bare: true });

B.ufs = () => {
  const x = -11.5, y = 28.5, z0 = 0.5, z1 = 1.3;
  // 4 stacked NAND dies (staircase for wire bonds) + controller
  const dies = [0, 1, 2, 3].map((i) => box(8, 6.6, x + 0.6 - i * 0.35, y + 0.4, z0 + 0.26 + i * 0.12, z0 + 0.34 + i * 0.12, M.silicon(), 0.01));
  const wires = [];
  for (let i = 0; i < 14; i++) wires.push(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(x - 4.5, y - 2.4 + i * 0.42, z0 + 0.24), new THREE.Vector3(x - 4.4, y - 2.4 + i * 0.42, z0 + 0.72), new THREE.Vector3(x - 3.9, y - 2.4 + i * 0.42, z0 + 0.5)), 8, 0.018, 5));
  return group(
    shell(prism(rrShape(11, 9, 0.09, x, y), 'z', z0 + 0.1, z1, M.chipBlack(), { bevel: 0.04 })),
    shell(decal(10.8, 8.8, x, y, z1 + 0.004, M.chip(chipTexture([['UFS 4.1', 0.17], ['256 GB', 0.13], ['V9 TLC  2651', 0.1]], { seed: 8, w: 940 })))),
    shell(prism(rrShape(11.4, 9.4, 0.4, x, y), 'z', z0, z0 + 0.22, M.underfill(), { bevel: 0.1 })),
    box(10.7, 8.7, x, y, z0 + 0.12, z0 + 0.24, M.pcbDark(), 0.02), dies, merged(wires, M.gold()), box(2.2, 2.2, x - 3.8, y - 3, z0 + 0.25, z0 + 0.36, M.silicon(), 0.01));
};

B.pmic = () => group(
  chip(6, 6, -27, 46, 0.5, 1.0, [['PM8750', 0.2], ['2651 C', 0.13]]),
  chip(5, 5, -27, 36, 0.5, 0.95, [['PMK8750', 0.18], ['2651 C', 0.13]]),
);

B.wifi = () => group(
  shieldCan(-6.2, 1.2, 46.3, 53.7, 0.5, 1.4, { id: 'FC7900', vents: false }),
  box(5, 5, -2.5, 50, 0.5, 0.95, M.silicon(), 0.05),
  chip(5, 4, 25, 30, 0.5, 1.05, [['QPF 5/6', 0.22], ['2650', 0.16]], { h: 614 }), // Wi-Fi 7 front-end modules
  chip(5, 4, 16, 30, 0.5, 1.05, [['QPF 2.4', 0.22], ['2650', 0.16]], { h: 614 }),
);

B.dac = () => chip(4, 4, -27, 27.5, 0.5, 0.9, [['CS43131', 0.19], ['CIRRUS', 0.14], ['2650', 0.12]], { code: false });

// OpenTitan discrete root of trust (D21), in its own shield can next to the storage
B.secureChip = () => group(
  shieldCan(-1.2, 5.2, 25.8, 32.2, 0.5, 1.3, { id: 'RoT', vents: false }),
  chip(4.2, 4.2, 2, 29, 0.5, 0.95, [['OpenTitan', 0.17], ['EARL GREY', 0.12], ['A2 2650', 0.1]], { code: false }),
);

B.rfTransceiver = () => chip(7.6, 7.6, -6, 41.6, -2.4, -1.6, [['SDR875', 0.16], ['X80 5G', 0.12], ['2651', 0.1]]);

B.pam = () => group(
  chip(6.5, 9, -26.6, 30.4, -2.4, -1.6, [['PAMiD', 0.13], ['MHB n77', 0.1]], { h: 1060 }),
  chip(6.5, 9, -18.4, 30.4, -2.4, -1.6, [['PAMiD', 0.13], ['LB n28', 0.1]], { h: 1060 }),
);

B.charger = () => group(
  chip(6, 5, 9, 30, -2.4, -1.8, [['SC 2:1', 0.2], ['65 W', 0.16]], { h: 640 }),
  chip(4, 4, -9, 33, -2.4, -1.9, [['NFC', 0.24], ['2650', 0.14]], { code: false }),
  chip(3.5, 3.5, -9, 27.5, -2.4, -1.95, [['eSE', 0.26], ['2650', 0.14]], { code: false }),
);

B.battery = () => {
  const { cx, cy, w, h, z0, z1 } = L.battery;
  // soft pouch: rounded, slightly pillowed edges, sealed terrace at the top under black tape
  const pouch = shell(prism(rrShape(w, h - 3.2, 3, cx, cy - 1.6), 'z', z0, z1, M.battery(null), { bevel: 1.15, bevelSegments: 7 }));
  const terrace = shell(prism(rrShape(w - 2, 4.4, 0.6, cx, cy + h / 2 - 2.2), 'z', z0 + 1.0, z0 + 3.2, M.tape(), { bevel: 0.3 }));
  const label = shell(decal(w - 3, h - 6.4, cx, cy - 1.6, z0 - 0.01, M.battery(batteryTexture()), true));
  // stacked electrodes: graphite/Si-C anode on copper, separator, NMC cathode on aluminium
  const layers = [];
  const n = 13, a = z0 + 0.35, b = z1 - 0.35, st = (b - a) / n, ly = cy - 1.7;
  for (let i = 0; i < n; i++) {
    const zz = a + i * st;
    layers.push(slab(w - 2.6, h - 6.2, 1.6, zz, zz + st * 0.38, M.anode(), { cx, cy: ly }));
    layers.push(slab(w - 2.2, h - 5.8, 1.6, zz + st * 0.38, zz + st * 0.5, M.separator(), { cx, cy: ly }));
    layers.push(slab(w - 3.0, h - 6.6, 1.6, zz + st * 0.5, zz + st * 0.88, M.cathode(), { cx, cy: ly }));
  }
  const top = cy + h / 2;
  const tabs = [-8, 8].map((x, i) => box(5, 3.2, x, top - 2.6, z0 + 1.6, z0 + 1.75, i ? M.steel() : M.copper(), 0.05));
  const pcm = box(36, 1.8, 0, top - 1.2, z0 + 1.4, z0 + 2.0, M.pcbDark(), 0.08);
  const pcmParts = smd(61, 16, (x, y) => Math.abs(x) < 17.6 && Math.abs(y - (top - 1.2)) < 0.8, z0 + 2.0, [], { maxH: 0.5, bounds: [-18, 18, top - 2.2, top - 0.2] });
  const tab = flexYZ(20, 6, [[top - 1.6, z0 + 1.3], [top + 0.75, z0 + 1.3], [top + 0.75, -3.97], [24.2, -3.97]], { t: 0.13, r: 0.25 }); // to the board's bottom-side connector
  // stretch-release adhesive strips between cell and mid-frame, with blue pull tabs at the bottom
  const blue = M.pullTab(), tape = M.tape();
  const strips = [-14, 14].flatMap((x) => [
    box(9, h - 8, x * 1.35, cy - 1.5, z1 - 0.02, z1 + 0.05, tape, 0.02),
    box(9, 1.3, x * 1.35, cy - h / 2 - 0.6, z0 - 0.05, z0 + 0.05, blue, 0.02),
  ]);
  return group(pouch, terrace, label, layers, tabs, pcm, pcmParts, tab, strips);
};

B.wireless = () => {
  const { x, y } = L.coil;
  const mag = M.magnet(), magnets = [];
  for (let i = 0; i < 36; i++) { // segmented, alternating magnet ring
    const a0 = (i / 36) * Math.PI * 2 + 0.012, a1 = ((i + 1) / 36) * Math.PI * 2 - 0.012, s = new THREE.Shape();
    s.absarc(x, y, 27.6, a0, a1, false);
    s.absarc(x, y, 25.4, a1, a0, true);
    magnets.push(prismGeo(s, 'z', -5.12, -4.80, { bevel: 0.05, bevelSegments: 2, curveSegments: 5 }));
  }
  const nfc = [28.55, 29.05, 29.55].map((r) => prismGeo(annulus(r + 0.32, r, x, y), 'z', -5.075, -5.05, { curveSegments: 72 }));
  return group(
    prism(disc(23.6, x, y), 'z', -4.84, -4.78, M.ferrite(), { curveSegments: 64 }),            // nanocrystalline shield
    prism(annulus(30.3, 25.1, x, y), 'z', -4.80, -4.77, M.tape(), { curveSegments: 64 }),       // carrier film
    spiralCoil(x, y, 9, 22, 12, -5.10, -4.85),
    merged(magnets, mag),
    prism(rrShape(7, 2.6, 0.3, x, y - 31.6), 'z', -5.12, -4.80, mag, { bevel: 0.06 }),          // orientation magnet
    prism(annulus(30.2, 28.25, x, y), 'z', -5.05, -5.0, M.flexAmber(), { curveSegments: 72 }), // NFC loop round the magnets
    merged(nfc, M.copper()),
    // coil leads and flex up to the main board
    prism(rrShape(3.4, 26, 0.6, x + 21, y + 24.4), 'z', -4.92, -4.85, M.flexAmber()),
    box(1.2, 14.4, x + 20.2, y + 5.2, -4.93, -4.86, M.litz(), 0.03),
    [[0, 36.4], [1.6, 36.4], [0, 34.8], [1.6, 34.8]].map(([a, b]) => box(1.1, 1.1, x + 20.2 + a, y + b, -4.95, -4.92, M.gold(), 0.05)),
    mark('coil', 15, 3.4, x, y - 4.2, -4.84, [{ t: 'Qi2 · 15 W', a: 'center', y: 0.6, s: 1.5, w: 600 }, { t: 'TL1-WPC  2651', a: 'center', y: -1, s: 0.95 }], { back: true, color: '#a9adb3', shellMark: false }),
  );
};

/** Camera voice-coil housing: metal cover with a round opening, sticker with code. */
function vcm(x, y, s, hole, z0, z1, id) {
  const top = rrShape(s, s, 0.7, x, y);
  top.holes.push(circleHole(hole, x, y));
  const m = M.shield(); m.color.set('#8f9398');
  return [
    shell(prism(top, 'z', z0, z0 + 0.18, m, { bevel: 0.06, curveSegments: 32 })),
    shell(prism(rrRing(s, s, 0.7, s - 0.4, s - 0.4, 0.5, x, y), 'z', z0 + 0.1, z1, m)),
    mark(`cam-${id}`, 3.2, 1.2, x - s / 2 + 2.1, y - s / 2 + 1.0, z0, [{ t: id, x: -1.5, y: 0.2, s: 0.5, w: 600 }, { t: '2651', x: -1.5, y: -0.35, s: 0.4 }], { back: true, codes: [[0.55, 0.5, 0.9, id.length * 3]], px: 96 }),
  ];
}
const barrel = (x, y, ro, ri, z0, z1) => shell(prism(annulus(ro, ri, x, y), 'z', z0, z1, M.chipBlack(), { bevel: 0.05, curveSegments: 40 }));

B.camMain = () => {
  const { x, y } = L.camMain;
  return group(
    vcm(x, y, 12.5, 5.3, -3.6, -0.2, 'OV50H'),
    shell(prism(rrRing(12.9, 12.9, 0.6, 12.4, 12.4, 0.45, x, y), 'z', -0.2, 1.3, M.shield())), shell(prism(rrShape(12.9, 12.9, 0.6, x, y), 'z', 1.2, 1.3, M.shield())),
    barrel(x, y, 5.2, 4.85, -5.7, -1.7),
    lensFront(x, y, 5.6, 3.7, -5.74, 1.9),
    ring(5.8, 5.25, x, y, -5.35, -5.0, M.foam()),                       // dust gasket under the camera panel
    lensStack(x, y, -3.55, -1.75, 6, 3.2, 3.9),                         // rest of the 8P lens
    [-1, 1].flatMap((s) => [box(0.9, 7, x + s * 5.55, y, -3.3, -1.9, M.magnet(), 0.1), box(7, 0.9, x, y + s * 5.55, -3.3, -1.9, M.magnet(), 0.1)]),
    ring(5.5, 5.22, x, y, -3.2, -2.2, M.litz()),                        // AF voice coil
    box(8.2, 8.2, x, y, -1.45, -1.25, M.irFilter(), 0.05),              // IR-cut filter
    box(9.8, 7.4, x, y, -1.0, -0.86, M.sensorDie(), 0.02),              // 1/1.3" sensor
    box(11, 10, x, y, -0.86, -0.55, M.ceramic(), 0.1),                  // sensor substrate
    slab(11.8, 11.8, 0.6, -0.55, -0.42, M.steel(), { cx: x, cy: y, holes: [rrHole(10.6, 10.6, 0.4, x, y)] }), // sensor-shift OIS stage
    flexYZ(28.5, 3.6, [[56, 1.36], [34.6, 1.36]], { t: 0.12 }), box(4.4, 2.4, 28.5, 35.5, 1.15, 1.32, M.chipBlack(), 0.05), box(4.2, 2.2, 28.5, 35.5, 1.42, 1.5, M.bracket(), 0.03),
  );
};

B.camUltra = () => {
  const { x, y } = L.camUltra;
  return group(
    vcm(x, y, 9.5, 4.0, -3.4, 0.5, 'JN5-UW'), shell(prism(rrShape(9.5, 9.5, 0.6, x, y), 'z', 0.5, 0.6, M.shield())),
    barrel(x, y, 3.9, 3.6, -5.7, -1.4),
    lensFront(x, y, 4.2, 2.75, -5.74, 1.5),
    ring(4.5, 3.95, x, y, -5.35, -5.0, M.foam()),
    lensStack(x, y, -3.9, -1.7, 5, 2.4, 2.9),
    [-1, 1].map((s) => box(0.6, 5, x + s * 4.2, y, -3.0, -1.6, M.magnet(), 0.1)),
    box(6.2, 6.2, x, y, -1.15, -0.95, M.irFilter(), 0.05),
    box(5.6, 4.4, x, y, -0.6, -0.48, M.sensorDie(), 0.02),
    box(8, 7.5, x, y, -0.48, -0.2, M.ceramic(), 0.1),
    flexYZ(20, 3.5, [[47, 0.66], [42.6, 0.66], [41.6, 1.36], [34.6, 1.36]], { t: 0.12, r: 0.6 }), box(4.4, 2.4, 20, 35.5, 1.15, 1.32, M.chipBlack(), 0.05), box(4.2, 2.2, 20, 35.5, 1.42, 1.5, M.bracket(), 0.03),
  );
};

B.camTele = () => {
  const { x, y } = L.camTele;
  // sealed periscope housing with a square light entry
  const lid = rrShape(8.6, 28, 0.6, x, 53.5);
  lid.holes.push(circleHole(3.82, x, y));
  const met = M.shield(); met.color.set('#8f9398');
  const housing = [
    shell(prism(lid, 'z', -3.4, -3.22, met, { bevel: 0.05, curveSegments: 32 })), shell(prism(rrRing(8.6, 28, 0.6, 8.2, 27.6, 0.4, x, 53.5), 'z', -3.3, 1.3, met)),
    shell(prism(rrShape(8.6, 28, 0.6, x, 53.5), 'z', 1.3, 1.4, met)),
    mark('cam-tele', 7, 3, x, 50, -3.4, [{ t: 'LYT-600 3.5×', x: -3.2, y: 0.7, s: 0.8, w: 600 }, { t: 'PERISCOPE 2651', x: -3.2, y: -0.4, s: 0.6 }], { back: true, codes: [[1.6, 0.9, 1.7, 88]], px: 72 }),
  ];
  // prism under the window, lens elements along Y, sensor at the far end
  const wedge = new THREE.BufferGeometry();
  const p = [[-3, 2.8, -3.0], [3, 2.8, -3.0], [-3, -2.8, -3.0], [3, -2.8, -3.0], [-3, -2.8, 1.0], [3, -2.8, 1.0]];
  wedge.setAttribute('position', new THREE.Float32BufferAttribute([0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5, 0, 1, 5, 0, 5, 4, 0, 4, 2, 1, 3, 5].flatMap((i) => p[i]), 3));
  wedge.computeVertexNormals();
  wedge.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(48), 2));
  const prismMesh = new THREE.Mesh(wedge, M.lens());
  prismMesh.position.set(x, y, 0);
  const lenses = [56.4, 54, 51.4, 48.6].map((ly, i) => { const e = lensElement(2.2 - i * 0.08, 0, 0, 0, 0.9, 0.3 * (i % 2 ? -1 : 1), 0.22, M.lensEl(), 10); e.geometry.rotateX(Math.PI / 2); e.position.set(x, ly, -1.0); return e; });
  const tubes = [55.2, 52.7, 50].map((ly) => prism(annulus(2.36, 2.0, x, -1.0), 'y', ly - 0.5, ly + 0.5, M.chipBlack()));
  const mask = disc(3.98, x, y); mask.holes.push(rrHole(4.7, 4.7, 0.7, x, y));
  return group(housing, prismMesh, lenses, tubes,
    box(7.4, 1.2, x, 41, -3.0, 1.0, M.chipBlack(), 0.1), box(6.0, 0.1, x, 41.66, -2.6, 0.6, M.sensorDie(), 0.02), // sensor
    box(7.8, 0.5, x, 40.35, -3.1, 1.1, M.ceramic(), 0.05),                                                       // sensor substrate
    barrel(x, y, 3.8, 3.45, -5.7, -3.3),
    prism(mask, 'z', -5.74, -5.71, M.ink()),                                                                      // square aperture mask
    prism(rrRing(5.0, 5.0, 0.8, 4.7, 4.7, 0.7, x, y), 'z', -5.7, -4.9, M.baffle()), prism(rrRing(5.0, 5.0, 0.8, 4.2, 4.2, 0.6, x, y), 'z', -4.9, -3.4, M.baffle()),
    prism(rrShape(4.68, 4.68, 0.6, x, y), 'z', -5.0, -4.86, M.lensGlass(), { bevel: 0.04 }),
    ring(4.3, 3.85, x, y, -5.35, -5.0, M.foam()),
    [-1, 1].map((s) => box(0.9, 4, x + s * 3.55, y, -2.6, 0.6, M.litz(), 0.2)),                                    // prism-shift OIS coils
    flexYZ(x, 3.5, [[40, 1.36], [34.6, 1.36]], { t: 0.12 }), box(4.4, 2.4, x, 35.5, 1.15, 1.32, M.chipBlack(), 0.05), box(4.2, 2.2, x, 35.5, 1.42, 1.5, M.bracket(), 0.03),
  );
};

B.camFront = () => {
  const { x, y } = L.frontCam;
  return group(
    shell(prism(rrShape(6.6, 6.6, 0.5, x, y), 'z', 0.4, 1.4, M.plastic(), { bevel: 0.08 })),
    shell(prism(annulus(2.9, 1.95, x, y), 'z', 1.4, 2.55, M.chipBlack(), { bevel: 0.05 })),
    prism(annulus(1.95, 1.1, x, y), 'z', 2.5, 2.55, M.ink()),
    lensElement(1.5, x, y, 2.5, -0.35, -0.2, -0.1, M.lensGlass(), 14),
    cyl(1.9, x, y, 1.55, 1.6, M.lens()),
    lensStack(x, y, 1.45, 0.95, 4, 1.5, 1.3),
    box(4.6, 3.6, x, y, 0.75, 0.85, M.sensorDie(), 0.02),
    box(5.6, 5.6, x, y, 0.45, 0.75, M.ceramic(), 0.1),
    flexYZ(x, 3, [[y - 3, 0.5], [y - 7, 0.5]], { t: 0.12 }),
  );
};

B.flash = () => {
  const { flash: f, tof } = L;
  const leds = [-0.62, 0.62].map((d) => prismGeo(rrShape(1.05, 1.05, 0.12, f.x + d, f.y), 'z', -5.3, -5.1, { bevel: 0.03 }));
  return group(
    prism(annulus(1.85, 1.55, f.x, f.y), 'z', -5.65, -4.6, M.ceramic(), { bevel: 0.05 }), cyl(1.6, f.x, f.y, -5.08, -4.6, M.ceramic()),
    merged(leds, M.phosphor()),
    prism(rrShape(2.0, 2.0, 0.2, tof.x, tof.y), 'z', -5.5, -4.6, M.chipBlack(), { bevel: 0.05 }),
    [-0.4, 0.4].map((d) => cyl(0.28, tof.x + d, tof.y, -5.54, -5.5, M.lens(), 20)),
    box(10, 3, (f.x + tof.x) / 2 + 0.5, f.y, -4.6, -4.48, M.flex(), 0.05),
  );
};

/** Speaker enclosure section: moulded shell with a welded seam. */
const spkBox = (w, h, x, y, z0, z1, r) => {
  const m = M.speaker(), zs = (z0 + z1) / 2;
  return [shell(prism(rrShape(w, h, r, x, y), 'z', z0, z1, m, { bevel: 0.35, bevelSegments: 4 })), shell(prism(rrShape(w + 0.12, h + 0.12, r, x, y), 'z', zs - 0.06, zs + 0.06, m))];
};

B.speakerBottom = () => {
  const dx = 16.5, dy = -63.5; // 1115 driver
  const steel = M.steel();
  return group(
    // enclosure fills the bottom-right corner and reaches over the USB board: ≈ 3 cc back volume
    spkBox(21.4, 20.2, 19.7, -60.9, -5.0, 1.8, 3.5),
    spkBox(6.8, 6.2, -12.6, -67.4, -2.55, 1.8, 1.2), // chamber section left of the USB-C bracket
    spkBox(23, 12, -4.5, -58.3, -2.55, 1.8, 1.5),
    shell(box(3, 4, 8, -55, -2.5, 1.75, M.speaker(), 0.4)),
    shell(prism(rrShape(15.4, 11.4, 1.2, dx, dy), 'z', -5.06, -5.0, steel, { bevel: 0.02 })), // steel back cover of the driver
    mark('spk', 13, 4, dx, dy, -5.06, [{ t: 'TALO 1115 STEREO B', x: -6.2, y: 0.9, s: 0.95, w: 600 }, { t: '8 Ω  1.2 W  2651', x: -6.2, y: -0.6, s: 0.8 }], { back: true, codes: [[3.8, 1.2, 2.2, 5]] }),
    shell(prism(rrRing(15.2, 11.2, 0.8, 14.2, 10.2, 0.5, dx, dy), 'z', -3.6, 0.8, M.chipBlack())),     // driver basket
    box(9, 5.5, dx, dy, -3.4, -1.9, M.magnet(), 0.3),
    box(9.4, 5.9, dx, dy, -1.9, -1.6, steel, 0.1),
    slab(10.6, 7.0, 1.0, -1.6, -0.4, M.litz(), { cx: dx, cy: dy, holes: [rrHole(10.0, 6.4, 0.8, dx, dy)] }), // voice coil
    prism(rrShape(13.4, 9.4, 2, dx, dy), 'z', 0.4, 0.62, M.diaphragm(), { bevel: 0.08 }),
    prism(rrShape(9.6, 6, 1.4, dx, dy), 'z', 0.6, 0.78, M.diaphragm(), { bevel: 0.08 }),
    box(12.6, 3.7, dx, -71.05, ZM - 1.0, ZM + 1.0, M.speaker(), 0.3),  // port to the grille in the band
    box(12.6, 0.06, dx, -72.86, ZM - 0.9, ZM + 0.9, M.mesh(), 0.02),   // IP68 acoustic mesh
    prism(rrRing(13.0, 2.3, 0.6, 12.0, 1.4, 0.4, dx, ZM), 'y', -72.95, -72.7, M.foam()),
    [-1, 1].map((s) => box(1.4, 0.9, 10.4, -54 + s * 0.8, -5.04, -4.98, M.gold(), 0.05)), // spring-contact pads
    beads([[24.5, 30, -70, -51.5, -4.6, 1.3], [9.5, 23.5, -57.5, -51.5, -4.6, 1.3], [-15.5, -9.7, -70, -64.6, -2.2, 1.3], [-15.5, 6.5, -63.8, -52.8, -2.2, 1.3]], 0.32, 0.9, M.zeolite()),
  );
};

// Top stereo speaker (balanced stereo, D16): boxed driver in the top-left corner (seen from the screen),
// firing through a grille in the top edge, centred in the thickness like the jack.
B.speakerTop = () => {
  const { x, y, w, h } = L.topSpeaker;
  const dx = x + 1, dy = y - 0.3;
  return group(
    spkBox(w, h, x, y, -5.0, 1.4, 3),
    shell(prism(rrShape(9.4, 6.6, 0.8, x, y), 'z', -5.06, -5.0, M.steel(), { bevel: 0.02 })),
    mark('spkt', 8.6, 3, x, y, -5.06, [{ t: 'TALO STEREO T', x: -4.1, y: 0.6, s: 0.8, w: 600 }, { t: '8 Ω  2651', x: -4.1, y: -0.5, s: 0.66 }], { back: true, codes: [[2.5, 0.9, 1.6, 6]] }),
    shell(prism(rrRing(9.4, 7.4, 0.6, 8.8, 6.8, 0.4, dx, dy), 'z', -2.4, 0.9, M.chipBlack())),
    box(6, 3.6, dx, dy, -2.2, -1.1, M.magnet(), 0.2),
    box(6.3, 3.9, dx, dy, -1.1, -0.9, M.steel(), 0.1),
    slab(7, 4.8, 0.8, -0.9, 0.1, M.litz(), { cx: dx, cy: dy, holes: [rrHole(6.5, 4.3, 0.6, dx, dy)] }),
    prism(rrShape(8.8, 6.8, 1.6, dx, dy), 'z', 0.65, 0.82, M.diaphragm(), { bevel: 0.06 }),
    beads([[x - 5.8, x + 6, y - 4.2, y + 4.2, -4.7, -2.6]], 0.3, 0.85, M.zeolite()),
    box(7, 2.2, -21.1, 71.8, ZM - 0.9, ZM + 0.9, M.speaker(), 0.4), // port to the grille
    box(7, 0.06, -21.1, 72.86, ZM - 0.8, ZM + 0.8, M.mesh(), 0.02),
  );
};

B.earpiece = () => group(
  shell(prism(rrShape(11, 2.4, 0.6, 0, 70.3), 'z', 0.6, 2.0, M.speaker(), { bevel: 0.12 })),
  box(8, 1.8, 0, 70.3, 2.0, 2.04, M.mesh(), 0.02),
  box(7, 1.4, 0, 70.2, 0.75, 1.1, M.magnet(), 0.1),
  box(9.4, 1.9, 0, 70.2, 1.6, 1.68, M.diaphragm(), 0.05),
  spkBox(12, 9, -3.5, 64.5, -2.3, 0.3, 1.2), // back chamber under the front camera
  beads([[-9.2, 2.2, 60.3, 68.7, -2.0, 0.0]], 0.3, 0.85, M.zeolite()),
  box(2.5, 1.2, 0, 69.4, -0.5, 0.9, M.speaker(), 0.2),       // duct to the receiver
);

B.jack = () => {
  const x = L.jackX, z = ZM; // opening centred between the front and back edges of the top face
  const plastic = M.plastic();
  const body = rrShape(6.2, 4.2, 0.6, x, z);
  body.holes.push(circleHole(1.78, x, z));
  return group(
    shell(prism(body, 'y', 59.05, 72.5, plastic, { bevel: 0.12 })),
    shell(box(6.2, 0.6, x, 58.9, z - 2.1, z + 2.1, plastic, 0.1)),
    prism(annulus(2.05, 1.78, x, z), 'y', 71.4, 72.56, M.gold(), { bevel: 0.05 }),
    prism(annulus(1.76, 1.7, x, z), 'y', 59.4, 71.4, M.hole()),    // plug cavity
    prism(annulus(2.7, 1.86, x, z), 'y', 72.55, 72.9, M.gasket()), // silicone seal against the band
    [60.6, 63.2, 65.8, 68.4].map((yy, i) => [ // spring contacts, soldered legs
      flexXZ(yy, 0.7, [[x - 3.45, z - 2.15], [x - 3.15, z - 2.15], [x - 3.15, z + 1.2 - (i % 2) * 0.5], [x - 1.45, z + 0.3 - (i % 2) * 0.4]], { t: 0.13, r: 0.35, mat: M.gold() }),
    ]),
    mark('jack', 5.6, 7, x, 65, z - 2.1, [{ t: 'TRRS', a: 'center', y: 1, s: 1.1, w: 600 }, { t: 'IP68', a: 'center', y: -0.5, s: 0.9 }], { back: true, color: '#6d7278' }),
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
  const contacts = [];
  for (let i = 0; i < 12; i++) for (const s of [-1, 1])
    contacts.push(new THREE.BoxGeometry(0.25, i % 3 === 0 ? 3.6 : 3.1, 0.05).translate(-2.75 + i * 0.5, i % 3 === 0 ? -72.0 : -71.75, z + s * 0.36));
  return group(
    shell(prism(outline, 'y', -74.0, -66.6, cover, { bevel: 0.08 })),
    shell(prism(stadiumShape(8.94, 3.26, 0, z), 'y', -66.6, -66.3, cover)),                       // closed back
    prism(stadiumShape(8.3, 2.6, 0, z), 'y', -67.6, -66.7, M.chipBlack()),                          // moulded base
    shell(prism(rrShape(6.69, 0.7, 0.18, 0, z), 'y', -73.65, -66.65, M.plastic(), { bevel: 0.1 })), // tongue
    box(6.86, 1.1, 0, -68.3, z - 0.48, z + 0.48, steel, 0.05),                                    // EMI collar
    box(6.3, 6.4, 0, -70.3, z - 0.06, z + 0.06, steel, 0.02),                                     // mid-plate
    merged(contacts, M.gold()),
    [-1, 1].flatMap((s) => [box(0.8, 1.6, s * 4.85, -67.4, -3.65, z - 1.2, steel, 0.1), box(0.8, 1.6, s * 4.85, -72.2, -3.65, z - 1.2, steel, 0.1)]), // shell legs
    prism(rrRing(9.9, 4.2, 2.1, 8.98, 3.3, 1.65, 0, z), 'y', -72.9, -72.5, M.gasket()), // seal against the band
  );
};

B.subBoard = () => {
  const cx = -4.5, cy = -61.5, w = 25, h = 19; // x −17 … 8, y −71 … −52
  const z0 = -4.45, z1 = -3.65; // sits low so the speaker back chamber fits above it
  const pcb = prism(rrShape(w, h, 1.5, cx, cy), 'z', z0, z1, M.pcb());
  const test = (x, y) => Math.abs(x - cx) < w / 2 - 0.6 && Math.abs(y - cy) < h / 2 - 0.6, bounds = [-17, 8, -71, -52];
  const top = smd(99, 34, test, z1, [[0, -69.5, 11, 8], [-9.5, -57, 12.6, 6.6], [-6, -53, 6, 3], [-10, -66, 4, 4], [-17.5, -60.5, 3, 5], [-11, -71, 3, 2], [4.85, -67.4, 2, 2.5], [-4.85, -67.4, 2, 2.5]], { maxH: 0.6, bounds });
  const bottom = smd(98, 46, test, z0, [[-4, -62, 13, 3]], { down: true, maxH: 0.25, bounds });
  return group(pcb, top, bottom,
    shieldCan(-15.5, -3.5, -60, -54, z1, z1 + 1.0, { id: 'AMP' }), // smart-amp shield can
    chip(3, 3, -12.5, -57, z1, z1 + 0.65, [['AMP L', 0.2], ['2650', 0.15]], { code: false }), // one smart amp per speaker
    chip(3, 3, -6.5, -57, z1, z1 + 0.65, [['AMP R', 0.2], ['2650', 0.15]], { code: false }),
    chip(3, 3, -10, -66, z1, z1 + 0.55, [['PD 3.1', 0.2], ['2650', 0.15]], { code: false }),  // USB-PD / ESD
    connector(-6, -53.2, 6, 2.2, z1, z1 + 0.12),
    mark('sub', 12, 2.4, -4, -62, z0, [{ t: 'TALO TL1-IO  REV B', x: -5.8, s: 0.95, w: 600 }], { back: true, color: '#d5dbdc', shellMark: false }),
  );
};

B.simTray = () => {
  // right edge (seen from the screen), above the power key; slides in between the two logic boards
  const z = ZM, y = L.simY, steel = M.bracket(), al = M.aluKey();
  const frame = rrShape(14.4, 10, 1, 26.8, y);
  frame.holes.push(rrHole(12.5, 9.0, 0.8, 26.6, y));
  const capShape = stadiumShape(10.6, 2.4, y, z);
  capShape.holes.push(circleHole(0.42, y - 3.6, z)); // eject pin hole
  const card = polyShape([[20.45, y - 4.4], [32.75, y - 4.4], [32.75, y + 4.4], [22.1, y + 4.4], [20.45, y + 2.75]]);
  const contacts = [];
  for (let i = 0; i < 6; i++) contacts.push(new THREE.BoxGeometry(2.6, 1.55, 0.02).translate(25.6 + (i % 2) * 3.4, y - 1.9 + Math.floor(i / 2) * 1.9, -0.52));
  return group(
    box(14.4, 10, 26.8, y, -1.3, -1.2, steel, 0.05),
    prism(frame, 'z', -1.2, -0.6, steel, { bevel: 0.05 }),
    prism(card, 'z', -1.2, -0.53, M.ceramic(), { bevel: 0.04 }),                       // nano-SIM card
    merged(contacts, M.gold()),
    prism(capShape, 'x', 34.0, 35.5, al, { bevel: 0.22, bevelSegments: 5 }),           // stadium cap, flush with the band
    prism(stadiumShape(10.0, 1.8, y, z), 'x', 33.6, 34.0, al),                         // cap neck
    prism(rrRing(11.0, 2.8, 1.4, 10.6, 2.4, 1.2, y, z), 'x', 34.0, 34.35, M.gasket()), // silicone gasket
  );
};

B.mainFlex = () => {
  const x = -6, w = 5;
  return group(
    // connector on the board's bottom side → over the battery in its swelling gap → down to the USB board
    flexYZ(x, w, [[24.6, -3.97], [21.75, -3.97], [21.75, 1.56], [-51.0, 1.56], [-51.0, -3.57], [-54.2, -3.57]], { r: 0.45 }),
    box(6, 2.4, x, 23.6, -4.05, -4.03, M.bracket(), 0.01), box(6, 2.4, x, -53.1, -3.5, -3.4, M.bracket(), 0.02), // steel stiffeners
    mark('mainflex', 4.4, 14, x, -20, 1.62, [{ t: 'TL1-FPC', a: 'center', y: 1.2, s: 0.9, w: 600 }, { t: 'MAIN 2651', a: 'center', y: 0, s: 0.7 }], { color: '#d5dbdc', shellMark: false }),
  );
};

/** Stadium key: cap through the band (0.5 mm proud), retention flange inside, O-ring, actuator nub(s). */
function sideKey({ side, y, len }, { knurl = false, twoStage = false } = {}) {
  const al = M.aluKey();
  const parts = [
    prism(stadiumShape(len, 2.6, y, ZM), 'x', ...sideX(side, 34.0, 36.0), al, { bevel: 0.3, bevelSegments: 7 }),
    prism(stadiumShape(len + 0.8, 3.4, y, ZM), 'x', ...sideX(side, 33.6, 34.0), al, { bevel: 0.08 }),
    prism(rrRing(len + 0.24, 2.84, 1.42, len, 2.6, 1.3, y, ZM), 'x', ...sideX(side, 34.2, 34.5), M.gasket()),
  ];
  const nub = M.plastic();
  (twoStage ? [y + 0.9, y - 0.9] : [y]).forEach((ny) => parts.push(prism(stadiumShape(1.4, 1.0, ny, ZM), 'x', ...sideX(side, 33.3, 33.6), nub)));
  if (knurl) { // fine cross-ribs you can find by touch
    const g = [];
    for (let i = -4; i <= 4; i++) g.push(prismGeo(stadiumShape(0.17, 1.3, y + i * 0.42, ZM), 'x', ...sideX(side, 35.9, 36.05), { bevel: 0.05, curveSegments: 6 }));
    parts.push(merged(g, al));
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
  const x = -25, y = -58.4, steel = M.bracket();
  const weld = [];
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) weld.push(new THREE.CylinderGeometry(0.32, 0.36, 0.04, 14).rotateX(Math.PI / 2).translate(x - 5 + i * 2, y + s * 6.9, -4.92));
  return group(
    shell(prism(rrShape(14, 15.2, 0.9, x, y), 'z', -4.9, 1.6, steel, { bevel: 0.18, bevelSegments: 4 })),
    shell(merged(weld, M.steel())),
    mark('lra', 12, 8, x, y, -4.9, [{ t: 'talo', x: -5.6, y: 2.2, s: 2.2, w: 400 }, { t: 'X-AXIS LRA 0815', x: -5.6, y: 0.1, s: 1.0, w: 600 }, { t: '150 Hz  2651', x: -5.6, y: -1.3, s: 0.85 }], { back: true, codes: [[2.4, -0.6, 3, 19]] }),
    box(9.5, 8.2, x, y, -3.6, 0.3, M.tungsten(), 0.4),                         // moving mass
    [-1, 1].map((s) => box(9, 1.3, x, y + s * 5.4, -3.4, 0.1, M.magnet(), 0.1)),
    box(6, 6, x, y, -4.5, -3.8, M.litz(), 0.3),                                // drive coil
    [-1, 1].map((s) => box(0.25, 9, x + s * 6.3, y, -3.2, -0.2, M.steel(), 0.05)), // leaf springs
    box(2.2, 4, -17.5, -60.5, -3.65, -3.5, M.flex(), 0.05),
  );
};

B.proxAls = () => group(
  prism(rrShape(3.2, 2.2, 0.25, L.prox.x, L.prox.y), 'z', 1.0, 2.5, M.chipBlack(), { bevel: 0.05 }),
  [-0.8, 0.8].map((d) => cyl(0.5, L.prox.x + d, L.prox.y, 2.5, 2.55, M.lens(), 24)),
);

// ── Mechanical: fasteners, brackets, seals, thermal interface ─────────────
// In the exploded view each set follows the part it holds (explodeWith), like an assembly drawing.
B.screws = () => {
  // M1.2 pan-head screws (black-coated heads, six-lobe drive, 0.25 mm pitch thread), all driven from the back
  const lobe = new THREE.Shape();
  for (let i = 0; i <= 72; i++) { const a = (i / 72) * Math.PI * 2, r = 0.42 + 0.07 * Math.cos(6 * a); i ? lobe.lineTo(r * Math.cos(a), r * Math.sin(a)) : lobe.moveTo(r, 0); }
  const blank = new THREE.LatheGeometry([[0, 0], [0.55, 0], [0.78, 0.04], [0.92, 0.13], [0.95, 0.2], [0.95, 0.3], [0, 0.3]].map(([r, z]) => new THREE.Vector2(r, z)), 28).rotateX(Math.PI / 2);
  const head = csg(blank, [['sub', prismGeo(lobe, 'z', -0.1, 0.21)]]);
  const shank = (len) => {
    const p = [[0, 0], [0.5, 0]];
    for (let z = 0.12; z < len - 0.2; z += 0.25) p.push([0.6, z + 0.03], [0.6, z + 0.06], [0.47, z + 0.13], [0.47, z + 0.2]);
    p.push([0.34, len], [0, len]);
    return new THREE.LatheGeometry(p.map(([r, z]) => new THREE.Vector2(r, z)), 14).rotateX(Math.PI / 2);
  };
  const mat = M.screw(), steel = M.screwSteel();
  const set = (pts, zHead, len, withId, add) => {
    const heads = [], threads = [], s = shank(len);
    pts.forEach(([x, y], i) => { heads.push(head.clone().rotateZ(i * 1.7).translate(x, y, zHead)); threads.push(s.clone().translate(x, y, zHead + 0.3)); });
    return explodeWith(group(rho(merged(heads, mat), RHO.steel), rho(merged(threads, steel), RHO.steel)), withId, add);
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
  [[7.6, 53.4], [10.4, 53.4], [13.2, 53.4]].forEach(([x, y]) => cam.holes.push(stadiumHole(1.1, 5.4, x, y))); // weight-saving slots
  // USB-C bracket: takes the plug insertion force into the mid-frame
  const usb = rrShape(17.8, 4.6, 1.2, 0, -69.0);
  USB_SCREWS.forEach(([x, y]) => usb.holes.push(circleHole(0.6, x, y)));
  // board-to-board connector bracket: keeps the battery, main-flex and display connectors mated
  const btb = rrShape(37.2, 2.6, 0.8, 7, 23.6);
  BTB_SCREWS.forEach(([x, y]) => btb.holes.push(circleHole(0.6, x, y)));
  const o = { bevel: 0.04, bevelSegments: 2 };
  return group(
    explodeWith(group(rho(prism(cam, 'z', -3.82, -3.62, st, o), RHO.steel),
      mark('brk-cam', 7, 3.4, 9.6, 46.6, -3.82, [{ t: 'TL1-CAM', x: -3.2, y: 0.8, s: 0.95, w: 600 }, { t: 'SUS304 2651', x: -3.2, y: -0.5, s: 0.72 }], { back: true, shellMark: false })), 'camMain', [0, 0, -8]),
    explodeWith(rho(prism(usb, 'z', 0.83, 1.03, st, o), RHO.steel), 'usbc', [0, 0, 5]),
    explodeWith(group(rho(prism(btb, 'z', -4.25, -4.05, st, o), RHO.steel),
      mark('brk-btb', 9, 1.4, 1, 23.6, -4.25, [{ t: 'TL1-BTB SUS304', x: -4.3, y: 0, s: 0.85, w: 600 }], { back: true, shellMark: false })), 'boardLower', [0, 0, -4]),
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
  const gel = M.gel(), pad = (w, h, z0, z1, cx, cy) => rho(prism(rrShape(w, h, 0.8, cx, cy), 'z', z0, z1, gel, { bevel: 0.03 }), RHO.gel);
  const pads = group(
    pad(9.0, 24.2, 1.45, 1.55, -26.7, 37.15), // PMIC / DAC can
    pad(17, 9, 1.45, 1.55, 21.75, 28.75),     // Wi-Fi front-end can
    pad(10.4, 8.4, 1.3, 1.55, -11.5, 28.5),   // storage
    pad(7, 7, 1.4, 1.55, -2.5, 50),           // Wi-Fi
  );
  // dispensed paste spreads to an uneven rounded square
  const blob = new THREE.Shape();
  for (let i = 0; i <= 96; i++) {
    const a = (i / 96) * Math.PI * 2, r = 5.55 / Math.pow(Math.abs(Math.cos(a)) ** 5 + Math.abs(Math.sin(a)) ** 5, 1 / 5) * (1 + 0.02 * Math.sin(5 * a + 1) + 0.014 * Math.sin(11 * a));
    const p = [-13 + r * Math.cos(a), 44 + r * Math.sin(a)];
    i ? blob.lineTo(...p) : blob.moveTo(...p);
  }
  return group(
    explodeWith(rho(prism(blob, 'z', 1.5, 1.55, M.paste()), RHO.paste), 'ram', [0, 0, 2]), // memory → vapour chamber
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
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = true;
    if (o.material.userData.mm && !o.isInstancedMesh) o.geometry = mmUV(o.geometry); // tiled surface textures
  });
  batch(g);
  return g;
}

/** Merge meshes of one group that look the same (material, casing flag): far fewer draw calls. */
function batch(root) {
  const groups = [];
  root.traverse((o) => { if (!o.isMesh && o.children.length) groups.push(o); });
  for (const g of groups) {
    const buckets = new Map();
    for (const o of g.children) {
      if (!o.isMesh || o.isInstancedMesh || o.material.transparent) continue;
      const m = o.material, key = [m.name, m.color?.getHexString(), m.map?.uuid, !!o.userData.shell, o.renderOrder].join('|');
      buckets.has(key) ? buckets.get(key).push(o) : buckets.set(key, [o]);
    }
    for (const list of buckets.values()) {
      if (list.length < 2) continue;
      const geos = list.map((o) => {
        o.updateMatrix();
        const q = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrix);
        for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k);
        q.clearGroups();
        return q;
      });
      const m = new THREE.Mesh(mergeGeometries(geos), list[0].material);
      m.castShadow = m.receiveShadow = true;
      m.renderOrder = list[0].renderOrder;
      if (list[0].userData.shell) m.userData.shell = true;
      g.remove(...list);
      g.add(m);
    }
  }
}
