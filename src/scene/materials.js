// Material factory. Every call returns a NEW material so each part can be highlighted / x-rayed independently.
// Rule: never share one material between a casing (userData.shell) and an inner mesh: "See inside" fades materials.
// The key doubles as the material's name: studio/render.py maps the same names to path-traced shaders.
import * as THREE from 'three';
import {
  grainNormal, brushedNormal, dimpleNormal, pcbColor, pcbSurface, pcbNormal, flexBlack, flexAmber, meshColor,
} from './artwork.js';

const std = (o) => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...o });
const phys = (o) => new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, ...o });
const v2 = (n) => new THREE.Vector2(n, n);
/** mm: the surface texture is tiled in millimetres (buildPart projects matching UVs). */
const mm = { mm: true };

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
  midnight: { band: '#2c3a57', glass: '#111a2d', fill: '#1f2a40' },
  burgundy: { band: '#6d2233', glass: '#430f1d', fill: '#511826' },
  ivory:    { band: '#ddd2bb', glass: '#e2d9c6', fill: '#cdc3ad' },
};
let finish = FINISHES.midnight;
export const setFinish = (k) => { finish = FINISHES[k] || FINISHES.midnight; };
export const getFinish = () => finish;

const factories = {
  // ── outside ──
  alu:        () => phys({ // bead-blasted, anodised band
    color: finish.band, metalness: 1, roughness: 0.34, clearcoat: 0.25, clearcoatRoughness: 0.3,
    normalMap: grainNormal(2.4, { amp: 1.6, seed: 21 }), normalScale: v2(0.16), userData: { finish: 'band', ...mm },
  }),
  aluKey:     () => phys({ color: finish.band, metalness: 1, roughness: 0.24, clearcoat: 0.4, clearcoatRoughness: 0.15, userData: { finish: 'band' } }),
  aluPolish:  () => phys({ color: finish.band, metalness: 1, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04, userData: { finish: 'band' } }), // diamond-cut edges
  backAlu:    () => phys({ // nano-grain anodised back
    color: finish.band, metalness: 0.95, roughness: 0.44, normalMap: grainNormal(3, { amp: 2, seed: 5 }), normalScale: v2(0.22), userData: { finish: 'band', ...mm },
  }),
  rfGlass:    () => phys({ // satin-etched glass over the Qi2 coils
    color: finish.glass, metalness: 0, roughness: 0.46, sheen: 0.35, sheenRoughness: 0.5, sheenColor: '#8c9cc4',
    normalMap: grainNormal(2.6, { amp: 2.6, seed: 9 }), normalScale: v2(0.2), userData: { finish: 'glass', ...mm },
  }),
  camGlass:   () => phys({ color: finish.glass, metalness: 0, roughness: 0.04, specularIntensity: 1, clearcoat: 0.4, clearcoatRoughness: 0.02, userData: { finish: 'glass' } }), // glossy camera panel
  logo:       (map) => phys({ // laser-polished wordmark in the etched glass
    color: finish.glass, metalness: 0.55, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.03, alphaMap: map, transparent: true,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, userData: { finish: 'glass' },
  }),
  fill:       () => phys({ color: finish.fill, metalness: 0, roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.3, userData: { finish: 'fill' } }), // antenna splits
  coverGlass: () => glassBlend(phys({ color: '#05070a', metalness: 0, roughness: 0.015, opacity: 0.1, specularIntensity: 0.8, side: THREE.FrontSide })),
  sapphire:   () => glassBlend(phys({ color: '#020304', metalness: 0, roughness: 0.02, specularIntensity: 0.45, opacity: 0.06, side: THREE.FrontSide })), // AR-coated cover
  // coated optical glass: green-violet residual reflections, clear in the middle
  lensGlass:  () => glassBlend(phys({ color: '#04060c', metalness: 0, roughness: 0.02, specularIntensity: 0.7, ior: 1.7, iridescence: 1, iridescenceIOR: 1.75, iridescenceThicknessRange: [0, 390], opacity: 0.22, side: THREE.FrontSide })),
  diffuser:   () => glassBlend(phys({ color: '#b9b4a6', metalness: 0, roughness: 0.22, opacity: 0.3, specularIntensity: 0.6, normalMap: dimpleNormal(0.32, 0.5, 5), normalScale: v2(0.6), userData: mm })), // Fresnel flash lens
  phosphor:   () => std({ color: '#f2c53d', roughness: 0.65, metalness: 0, emissive: '#3a2c04' }),
  ink:        () => std({ color: '#040405', roughness: 0.4, metalness: 0 }),
  baffle:     () => std({ color: '#0a0a0b', roughness: 0.62, metalness: 0 }),
  lens:       () => phys({ color: '#05070c', metalness: 0.1, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 0.7, iridescence: 0.5, iridescenceIOR: 1.6, iridescenceThicknessRange: [0, 380] }),
  // ── structure ──
  magnesium:  () => std({ color: '#a7abaf', metalness: 0.92, roughness: 0.52, normalMap: grainNormal(5, { amp: 2.4, blur: 2, seed: 31 }), normalScale: v2(0.3), userData: mm }),
  magMachined: () => std({ color: '#c9ccd0', metalness: 1, roughness: 0.27, normalMap: brushedNormal(3), normalScale: v2(0.12), userData: mm }),
  screw:      () => std({ color: '#2b2d32', roughness: 0.3, metalness: 0.95 }),
  screwSteel: () => std({ color: '#c3c7cc', roughness: 0.25, metalness: 1 }),
  bracket:    () => std({ color: '#b3b8be', roughness: 0.3, metalness: 1, normalMap: brushedNormal(4), normalScale: v2(0.16), userData: mm }),
  tape:       () => std({ color: '#1c1d20', roughness: 0.75, metalness: 0 }),
  gasket:     () => std({ color: '#141518', roughness: 0.8, metalness: 0 }),
  paste:      () => std({ color: '#9da2a8', roughness: 0.42, metalness: 0.25, normalMap: grainNormal(7, { amp: 5, blur: 4, seed: 3 }), normalScale: v2(0.8), userData: mm }),
  gel:        () => phys({ color: '#7fa6c9', roughness: 0.5, metalness: 0, clearcoat: 0.3, normalMap: grainNormal(2, { amp: 3, seed: 6 }), normalScale: v2(0.4), userData: mm }),
  // ── electronics ──
  pcb:        () => std({ color: '#ffffff', map: pcbColor(), roughness: 1, metalness: 1, roughnessMap: pcbSurface(), metalnessMap: pcbSurface(), bumpMap: pcbNormal(), bumpScale: 1.2, userData: mm }),
  pcbDark:    () => std({ color: '#10191c', roughness: 0.55, metalness: 0.1 }),
  mlcc:       () => std({ color: '#8d6f4e', roughness: 0.5, metalness: 0 }),
  resistor:   () => std({ color: '#131416', roughness: 0.35, metalness: 0 }),
  inductor:   () => std({ color: '#4b4e54', roughness: 0.55, metalness: 0.35 }),
  tin:        () => std({ color: '#c9cbcd', roughness: 0.3, metalness: 1 }),
  underfill:  () => phys({ color: '#0c0c0e', roughness: 0.22, metalness: 0, clearcoat: 0.6 }),
  chip:       (map) => std({ color: '#ffffff', map, roughness: 0.52, metalness: 0.05, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
  chipBlack:  () => std({ color: '#141517', roughness: 0.5, metalness: 0.05 }),
  shield:     () => std({ color: '#c2c5c6', roughness: 0.27, metalness: 1, normalMap: brushedNormal(5, { amp: 2, seed: 14 }), normalScale: v2(0.14), userData: mm }), // nickel silver
  etch:       (map, color = '#4c5055') => std({ color, roughness: 0.6, metalness: 0.4, alphaMap: map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  steel:      () => std({ color: '#9aa0a6', roughness: 0.3, metalness: 1 }),
  copper:     () => std({ color: '#c77d4f', roughness: 0.3, metalness: 1, normalMap: brushedNormal(4, { seed: 4 }), normalScale: v2(0.14), userData: mm }),
  copperStamped: () => std({ color: '#c98357', roughness: 0.34, metalness: 1, normalMap: dimpleNormal(2.4, 0.2, 9), normalScale: v2(0.5), userData: mm }),
  litz:       () => phys({ color: '#b4622f', roughness: 0.28, metalness: 1, clearcoat: 0.5, clearcoatRoughness: 0.2 }), // enamelled winding wire
  gold:       () => std({ color: '#dcb161', roughness: 0.24, metalness: 1 }),
  flex:       () => phys({ color: '#ffffff', map: flexBlack(), roughness: 0.42, metalness: 0, clearcoat: 0.25, clearcoatRoughness: 0.35, userData: mm }),
  flexAmber:  () => phys({ color: '#ffffff', map: flexAmber(), roughness: 0.34, metalness: 0.25, clearcoat: 0.6, clearcoatRoughness: 0.2, userData: mm }),
  plastic:    () => std({ color: '#1b1d20', roughness: 0.55, metalness: 0, normalMap: grainNormal(3, { amp: 2, seed: 8 }), normalScale: v2(0.25), userData: mm }),
  rubber:     () => std({ color: '#111214', roughness: 0.85, metalness: 0 }),
  pullTab:    () => std({ color: '#2464d8', roughness: 0.5, metalness: 0 }),
  magnet:     () => std({ color: '#a9adb2', roughness: 0.28, metalness: 1 }), // nickel-plated NdFeB
  ferrite:    () => std({ color: '#1d1e21', roughness: 0.45, metalness: 0.4, normalMap: grainNormal(9, { amp: 4, blur: 3, seed: 17 }), normalScale: v2(0.35), userData: mm }), // cracked nanocrystalline sheet
  battery:    (map) => phys({ color: map ? '#ffffff' : '#131416', map, roughness: 0.46, metalness: 0, clearcoat: 0.18, clearcoatRoughness: 0.4, normalMap: map ? null : grainNormal(26, { amp: 7, blur: 6, seed: 2 }), normalScale: v2(0.05), userData: map ? {} : mm }),
  foil:       () => std({ color: '#b9bcc0', roughness: 0.3, metalness: 1, normalMap: grainNormal(6, { amp: 4, blur: 3, seed: 12 }), normalScale: v2(0.4), userData: mm }),
  oledBack:   () => std({ color: '#141518', roughness: 0.42, metalness: 0.5, normalMap: brushedNormal(6), normalScale: v2(0.1), userData: mm }),
  // opaque (alpha-tested corners) so it is always drawn before the cover glass
  screen:     (map) => new THREE.MeshStandardMaterial({ color: '#000000', emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 1.15, roughness: 0.5, envMapIntensity: 0.1, alphaTest: 0.5, map }),
  led:        () => std({ color: '#f3e6b8', roughness: 0.2, metalness: 0, emissive: '#3a3320' }),
  speaker:    () => std({ color: '#202226', roughness: 0.6, metalness: 0, normalMap: grainNormal(3, { amp: 2.4, seed: 18 }), normalScale: v2(0.3), userData: mm }),
  mesh:       () => std({ color: '#ffffff', map: meshColor(), roughness: 0.7, metalness: 0.3, userData: mm }),
  hole:       () => std({ color: '#030304', roughness: 1, metalness: 0 }),
  foam:       () => std({ color: '#26282c', roughness: 1, metalness: 0, normalMap: grainNormal(2, { amp: 6, seed: 40 }), normalScale: v2(0.8), userData: mm }),
  // internals (seen in section and "See inside")
  silicon:    () => phys({ color: '#4a5170', roughness: 0.16, metalness: 0.75, iridescence: 0.5, iridescenceIOR: 1.6 }),
  sensorDie:  () => phys({ color: '#1f2a44', roughness: 0.12, metalness: 0.6, iridescence: 1, iridescenceIOR: 1.8 }),
  ceramic:    () => std({ color: '#cfc6b0', roughness: 0.6, metalness: 0 }),
  lensEl:     () => phys({ color: '#b9d8ea', roughness: 0.03, metalness: 0, transparent: true, opacity: 0.38, clearcoat: 1, iridescence: 0.5 }),
  irFilter:   () => phys({ color: '#4fb3c8', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.5, iridescence: 1 }),
  zeolite:    () => std({ color: '#ddd5c4', roughness: 0.95, metalness: 0 }),
  tungsten:   () => std({ color: '#6c6f73', roughness: 0.36, metalness: 1 }),
  anode:      () => std({ color: '#2a2c31', roughness: 0.7, metalness: 0.2 }),
  cathode:    () => std({ color: '#9aa0a8', roughness: 0.4, metalness: 0.8 }),
  separator:  () => std({ color: '#ece9e1', roughness: 0.9, metalness: 0 }),
  graphite:   () => std({ color: '#2f3136', roughness: 0.38, metalness: 0.65, normalMap: grainNormal(12, { amp: 5, blur: 4, seed: 23 }), normalScale: v2(0.05), userData: mm }),
  diaphragm:  () => std({ color: '#b9bdc3', roughness: 0.35, metalness: 0.6 }),
  oledLayer:  () => std({ color: '#7b3fa0', roughness: 0.4, metalness: 0.2, emissive: '#2a0f3a' }),
};

/** Section view: what you see of a cut solid is its inner side. Painting that flat makes the cut face look filled. */
export const cut = { value: 0 };
function capCuts(shader) {
  shader.uniforms.uCut = cut;
  shader.fragmentShader = 'uniform float uCut;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
    if (uCut > 0.5 && !gl_FrontFacing) {
      vec3 face = max(diffuseColor.rgb, vec3(0.012)) * 0.85;
      float hatch = smoothstep(0.35, 0.65, abs(fract((gl_FragCoord.x + gl_FragCoord.y) / 9.0) - 0.5) * 2.0);
      gl_FragColor = vec4(face * mix(0.86, 1.14, hatch), gl_FragColor.a);
    }`);
}

export const M = Object.fromEntries(Object.entries(factories).map(([name, make]) => [name, (...a) => { const m = make(...a); m.name = name; m.onBeforeCompile = capCuts; return m; }]));
