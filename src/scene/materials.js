// Material factory. Every call returns a NEW material so each part can be
// highlighted / x-rayed independently.
import * as THREE from 'three';

const std = (o) => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...o });
const phys = (o) => new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, ...o });

export const FINISHES = {
  // band = anodised aluminium (frame, back plate, camera island); glass = tint of the Qi2 window and antenna lines.
  midnight: { band: '#22304f', glass: '#1d2a47' },
  burgundy: { band: '#5e1f2e', glass: '#561b29' },
  ivory:    { band: '#dcd3bf', glass: '#e4dccb' },
};
let finish = FINISHES.midnight;
export const setFinish = (k) => { finish = FINISHES[k] || FINISHES.midnight; };
export const getFinish = () => finish;

export const M = {
  alu:        () => phys({ color: finish.band, metalness: 1, roughness: 0.34, clearcoat: 0.3, clearcoatRoughness: 0.4, userData: { finish: 'band' } }),
  magnesium:  () => std({ color: '#b4b8bc', metalness: 0.9, roughness: 0.5 }),
  aluRaw:     () => std({ color: '#a9b0b8', metalness: 1, roughness: 0.42 }),
  backAlu:    () => phys({ color: finish.band, metalness: 0.9, roughness: 0.62, sheen: 0.25, sheenRoughness: 0.9, sheenColor: '#ffffff', userData: { finish: 'band' } }), // nano-grain anodised
  rfGlass:    () => phys({ color: finish.glass, metalness: 0, roughness: 0.7, clearcoat: 0.3, clearcoatRoughness: 0.8, userData: { finish: 'glass' } }),
  antennaLine: () => std({ color: finish.glass, roughness: 0.85, metalness: 0, userData: { finish: 'glass' } }),
  coverGlass: () => phys({ color: '#0d1218', metalness: 0, roughness: 0.04, transparent: true, opacity: 0.28, clearcoat: 0.6, envMapIntensity: 0.45, depthWrite: false }),
  sapphire:   () => phys({ color: '#0b0e12', metalness: 0.2, roughness: 0.03, clearcoat: 1 }),
  lens:       () => phys({ color: '#05070a', metalness: 0.6, roughness: 0.05, clearcoat: 1, iridescence: 0.7, iridescenceIOR: 1.6 }),
  pcb:        () => std({ color: '#163a2c', roughness: 0.7, metalness: 0.1 }),
  pcbDark:    () => std({ color: '#0f2a20', roughness: 0.7, metalness: 0.1 }),
  chip:       (map) => std({ color: '#ffffff', map, roughness: 0.55, metalness: 0.15 }),
  chipBlack:  () => std({ color: '#18191c', roughness: 0.5, metalness: 0.2 }),
  shield:     () => std({ color: '#b9bec5', roughness: 0.32, metalness: 1 }),
  steel:      () => std({ color: '#8d939a', roughness: 0.3, metalness: 1 }),
  copper:     () => std({ color: '#c27a4a', roughness: 0.35, metalness: 1 }),
  gold:       () => std({ color: '#d6a84c', roughness: 0.3, metalness: 1 }),
  flex:       () => std({ color: '#c8862a', roughness: 0.45, metalness: 0.2 }),
  plastic:    () => std({ color: '#26282c', roughness: 0.6, metalness: 0 }),
  rubber:     () => std({ color: '#111214', roughness: 0.9, metalness: 0 }),
  magnet:     () => std({ color: '#7d838b', roughness: 0.45, metalness: 0.9 }),
  ferrite:    () => std({ color: '#2b2c2f', roughness: 0.8, metalness: 0.1 }),
  battery:    (map) => std({ color: '#ffffff', map, roughness: 0.55, metalness: 0.3 }),
  oledBack:   () => std({ color: '#1b1c20', roughness: 0.5, metalness: 0.4 }),
  screen:     (map) => new THREE.MeshStandardMaterial({ color: '#000000', emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 1, roughness: 0.2, transparent: true, alphaTest: 0.5, map }),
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
