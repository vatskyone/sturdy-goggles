// Material factory. Every call returns a NEW material so each part can be highlighted / x-rayed independently.
// Rule: never share one material between a casing (userData.shell) and an inner mesh: "See inside" fades materials.
import * as THREE from 'three';
import { paintTexture } from './geometry.js';

const std = (o) => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...o });
const phys = (o) => new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, ...o });

/** Glass blending: reflections are added at full strength, whatever lies behind is dimmed by the opacity. */
function glassBlend(m) {
  m.transparent = true;
  m.depthWrite = false;
  m.blending = THREE.CustomBlending;
  m.blendSrc = THREE.OneFactor;
  m.blendDst = THREE.OneMinusSrcAlphaFactor;
  return m;
}

export const FINISHES = {
  // band = anodised aluminium (frame, back plate, keys, lens rings); glass = tint of the camera and Qi2 glass panels;
  // fill = glass-filled PBT in the antenna splits, moulded to match the band
  midnight: { band: '#22304f', glass: '#1d2a47', fill: '#1b2539' },
  burgundy: { band: '#5e1f2e', glass: '#561b29', fill: '#45161f' },
  ivory:    { band: '#dcd3bf', glass: '#e4dccb', fill: '#cbc2ae' },
};
let finish = FINISHES.midnight;
export const setFinish = (k) => { finish = FINISHES[k] || FINISHES.midnight; };
export const getFinish = () => finish;

// ── Procedural textures (UVs are in millimetres, so repeat = 1 / tile size in mm) ──────────
const cache = new Map();
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/** Tileable fine-grain normal map (bead-blasted metal, frosted glass). A DataTexture: no DOM needed. */
function grainNormal(key, tileMm, { size = 256, amp = 2.2, blur = 1, seed = 5 } = {}) {
  if (!cache.has(key)) {
    const r = rng(seed);
    let h = Float32Array.from({ length: size * size }, r);
    const at = (a, x, y) => a[((y + size) % size) * size + ((x + size) % size)];
    for (let p = 0; p < blur; p++) {
      const o = new Float32Array(size * size);
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        let s = 0;
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) s += at(h, x + i, y + j);
        o[y * size + x] = s / 9;
      }
      h = o;
    }
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const dx = (at(h, x + 1, y) - at(h, x - 1, y)) * amp, dy = (at(h, x, y + 1) - at(h, x, y - 1)) * amp, l = Math.hypot(dx, dy, 1);
      const o = (y * size + x) * 4;
      data[o] = (-dx / l * 0.5 + 0.5) * 255; data[o + 1] = (-dy / l * 0.5 + 0.5) * 255; data[o + 2] = (0.5 / l + 0.5) * 255; data[o + 3] = 255;
    }
    const t = new THREE.DataTexture(data, size, size);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
    t.repeat.set(1 / tileMm, 1 / tileMm);
    t.needsUpdate = true;
    cache.set(key, t);
  }
  return cache.get(key);
}

/** Solder mask with copper pours, traces, vias and silkscreen; tiles every 32 mm. */
function pcbTexture() {
  const t = paintTexture('pcb', 512, 512, (g, w, h) => {
    const r = rng(7);
    const wrap = (fn) => { for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { g.save(); g.translate(dx, dy); fn(); g.restore(); } };
    g.fillStyle = '#123627'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 7; i++) {
      const x = r() * w, y = r() * h, ww = 40 + r() * 120, hh = 30 + r() * 90;
      wrap(() => { g.fillStyle = '#16402e'; g.fillRect(x, y, ww, hh); });
    }
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (let i = 0; i < 80; i++) {
      let x = r() * w, y = r() * h;
      const pts = [[x, y]];
      for (let k = 0; k < 3; k++) { const d = 20 + r() * 90, a = Math.floor(r() * 8) * Math.PI / 4; x += Math.cos(a) * d; y += Math.sin(a) * d; pts.push([x, y]); }
      const lw = r() > 0.8 ? 5 : 2.2;
      wrap(() => {
        g.strokeStyle = 'rgba(74,150,106,0.5)'; g.lineWidth = lw; g.beginPath();
        pts.forEach(([px, py], j) => (j ? g.lineTo(px, py) : g.moveTo(px, py))); g.stroke();
      });
    }
    for (let i = 0; i < 170; i++) {
      const x = r() * w, y = r() * h;
      wrap(() => {
        g.fillStyle = '#bf9d55'; g.beginPath(); g.arc(x, y, 3.2, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#1d211c'; g.beginPath(); g.arc(x, y, 1.4, 0, Math.PI * 2); g.fill();
      });
    }
    g.font = '600 13px Inter, system-ui, sans-serif';
    for (let i = 0; i < 18; i++) {
      const x = r() * w, y = r() * h, label = (r() > 0.5 ? 'C' : 'R') + Math.floor(100 + r() * 900);
      wrap(() => { g.fillStyle = 'rgba(232,238,230,0.65)'; g.fillText(label, x, y); });
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / 32, 1 / 32);
  return t;
}

export const M = {
  // ── outside ──
  alu:        () => phys({ color: finish.band, metalness: 1, roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.12, userData: { finish: 'band' } }),
  aluPolish:  () => phys({ color: finish.band, metalness: 1, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.03, userData: { finish: 'band' } }), // diamond-cut lens rings
  backAlu:    () => phys({ // nano-grain anodised back
    color: finish.band, metalness: 0.9, roughness: 0.5, sheen: 0.25, sheenRoughness: 0.8, sheenColor: '#ffffff',
    normalMap: grainNormal('grain-alu', 5), normalScale: new THREE.Vector2(0.18, 0.18), userData: { finish: 'band' },
  }),
  rfGlass:    () => phys({ // frosted glass over the Qi2 coils
    color: finish.glass, metalness: 0, roughness: 0.62, clearcoat: 1, clearcoatRoughness: 0.42,
    normalMap: grainNormal('grain-glass', 4, { amp: 3, seed: 9 }), normalScale: new THREE.Vector2(0.22, 0.22), userData: { finish: 'glass' },
  }),
  camGlass:   () => phys({ color: finish.glass, metalness: 0, roughness: 0.05, specularIntensity: 0.8, userData: { finish: 'glass' } }), // glossy camera panel
  logo:       (map) => phys({ // laser-polished wordmark in the frosted glass
    color: finish.glass, metalness: 0, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.02, alphaMap: map, transparent: true,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, userData: { finish: 'glass' },
  }),
  fill:       () => phys({ color: finish.fill, metalness: 0, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.2, userData: { finish: 'fill' } }), // antenna splits
  antennaLine: () => std({ color: finish.glass, roughness: 0.85, metalness: 0, userData: { finish: 'glass' } }),
  coverGlass: () => glassBlend(phys({ color: '#0d1218', metalness: 0, roughness: 0.02, opacity: 0.22, clearcoat: 1, clearcoatRoughness: 0.02, side: THREE.FrontSide })),
  // AR-coated sapphire: weak, neutral reflections so the lens shows through
  sapphire:   () => glassBlend(phys({ color: '#07090c', metalness: 0, roughness: 0.03, specularIntensity: 0.3, opacity: 0.25, side: THREE.FrontSide })),
  diffuser:   () => phys({ color: '#efeadc', metalness: 0, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.05, emissive: '#16140c' }),
  ink:        () => std({ color: '#060607', roughness: 0.5, metalness: 0 }),
  lens:       () => phys({ color: '#030406', metalness: 0.2, roughness: 0.08, clearcoat: 0.5, envMapIntensity: 0.35, iridescence: 0.18, iridescenceIOR: 1.35, iridescenceThicknessRange: [0, 420] }),
  // ── structure ──
  magnesium:  () => std({ color: '#b4b8bc', metalness: 0.9, roughness: 0.48 }),
  aluRaw:     () => std({ color: '#a9b0b8', metalness: 1, roughness: 0.42 }),
  screw:      () => std({ color: '#2a2c31', roughness: 0.32, metalness: 0.85 }),
  bracket:    () => std({ color: '#a8aeb5', roughness: 0.24, metalness: 1 }),
  tape:       () => std({ color: '#e4e0d6', roughness: 0.9, metalness: 0 }),
  gasket:     () => std({ color: '#18191c', roughness: 0.85, metalness: 0 }),
  paste:      () => std({ color: '#a3a8ae', roughness: 0.55, metalness: 0.35 }),
  gel:        () => std({ color: '#8db3d6', roughness: 0.8, metalness: 0 }),
  // ── electronics ──
  pcb:        () => std({ color: '#ffffff', map: pcbTexture(), roughness: 0.55, metalness: 0.1 }),
  pcbDark:    () => std({ color: '#0f2a20', roughness: 0.7, metalness: 0.1 }),
  passive:    () => std({ color: '#8a7a5e', roughness: 0.55, metalness: 0.15 }),
  chip:       (map) => std({ color: '#ffffff', map, roughness: 0.55, metalness: 0.15 }),
  chipBlack:  () => std({ color: '#18191c', roughness: 0.5, metalness: 0.2 }),
  shield:     () => std({ color: '#b9bec5', roughness: 0.3, metalness: 1 }),
  steel:      () => std({ color: '#8d939a', roughness: 0.3, metalness: 1 }),
  copper:     () => std({ color: '#c27a4a', roughness: 0.35, metalness: 1 }),
  gold:       () => std({ color: '#d6a84c', roughness: 0.28, metalness: 1 }),
  flex:       () => std({ color: '#c8862a', roughness: 0.45, metalness: 0.2 }),
  plastic:    () => std({ color: '#26282c', roughness: 0.6, metalness: 0 }),
  rubber:     () => std({ color: '#111214', roughness: 0.9, metalness: 0 }),
  magnet:     () => std({ color: '#7d838b', roughness: 0.45, metalness: 0.9 }),
  ferrite:    () => std({ color: '#2b2c2f', roughness: 0.8, metalness: 0.1 }),
  battery:    (map) => std({ color: '#ffffff', map, roughness: 0.55, metalness: 0.3 }),
  oledBack:   () => std({ color: '#1b1c20', roughness: 0.5, metalness: 0.4 }),
  // opaque (alpha-tested corners) so it is always drawn before the cover glass
  screen:     (map) => new THREE.MeshStandardMaterial({ color: '#000000', emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 1, roughness: 0.5, envMapIntensity: 0.15, alphaTest: 0.5, map }),
  led:        () => std({ color: '#f3e6b8', roughness: 0.2, metalness: 0, emissive: '#3a3320' }),
  antenna:    () => std({ color: '#1f2226', roughness: 0.7, metalness: 0 }),
  speaker:    () => std({ color: '#2b2e34', roughness: 0.65, metalness: 0.2 }),
  mesh:       () => std({ color: '#0c0d0f', roughness: 0.9, metalness: 0.2 }),
  hole:       () => std({ color: '#050506', roughness: 1, metalness: 0 }),
  foam:       () => std({ color: '#3a3d44', roughness: 1, metalness: 0 }),
  // internals (seen in section and "See inside")
  silicon:    () => std({ color: '#3b3f5c', roughness: 0.25, metalness: 0.6 }),
  sensorDie:  () => phys({ color: '#2a2f4a', roughness: 0.15, metalness: 0.5, iridescence: 1, iridescenceIOR: 1.8 }),
  ceramic:    () => std({ color: '#d8cfb8', roughness: 0.6, metalness: 0 }),
  lensEl:     () => phys({ color: '#a8d0ea', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.55, clearcoat: 1 }),
  irFilter:   () => phys({ color: '#4a6fd0', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.6 }),
  zeolite:    () => std({ color: '#ddd5c4', roughness: 0.95, metalness: 0 }),
  tungsten:   () => std({ color: '#6c6f73', roughness: 0.4, metalness: 1 }),
  anode:      () => std({ color: '#33363d', roughness: 0.7, metalness: 0.2 }),
  cathode:    () => std({ color: '#9aa0a8', roughness: 0.4, metalness: 0.7 }),
  separator:  () => std({ color: '#ece9e1', roughness: 0.9, metalness: 0 }),
  graphite:   () => std({ color: '#3c3f45', roughness: 0.8, metalness: 0.2 }),
  diaphragm:  () => std({ color: '#c9ccd1', roughness: 0.5, metalness: 0.3 }),
  oledLayer:  () => std({ color: '#7b3fa0', roughness: 0.4, metalness: 0.2, emissive: '#2a0f3a' }),
};
