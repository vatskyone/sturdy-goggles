// Masses of the structural parts, computed from their 3D geometry: volume of every mesh tagged with a density
// (userData.rho in src/scene/models.js) × that density. Compares with the masses listed in src/data/parts.js.
// Run: npm run mass
import { PARTS } from '../src/data/parts.js';

// Minimal DOM stand-ins so the model code (canvas textures) runs in Node: every 2D-context call is a no-op.
const noop = () => noopObject;
const noopObject = new Proxy(function () {}, { get: () => noop, set: () => true, has: () => true, apply: () => noopObject });
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; }, has: () => true });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };

const { BUILDERS } = await import('../src/scene/models.js');
const { geoVolume } = await import('../src/scene/geometry.js');

const rows = [];
let listed = 0, adjusted = 0;
for (const p of PARTS) {
  const root = BUILDERS[p.id]();
  let g = 0, tagged = 0;
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || !o.userData.rho) return;
    const v = geoVolume(o.geometry);
    if (v <= 0) console.warn(`${p.id}: mesh with non-positive volume ${v.toFixed(2)} mm³`);
    g += v * o.userData.rho;
    tagged++;
  });
  listed += p.mass || 0;
  adjusted += tagged ? g : p.mass || 0;
  if (tagged) rows.push([p.id, tagged, g, p.mass || 0]);
}
console.log('part'.padEnd(16), 'meshes', 'geometry g', ' listed g');
for (const [id, n, g, m] of rows) console.log(id.padEnd(16), String(n).padStart(6), g.toFixed(2).padStart(10), m.toFixed(2).padStart(9), Math.abs(g - m) > 0.15 ? '  ← update' : '');
console.log(`\nTotal listed ${listed.toFixed(1)} g · with geometry masses ${adjusted.toFixed(1)} g`);
let tri = 0, meshes = 0;
for (const p of PARTS) BUILDERS[p.id]().traverse((o) => { if (o.isMesh) { meshes++; tri += ((o.geometry.index || o.geometry.attributes.position).count / 3) * (o.isInstancedMesh ? o.count : 1); } });
console.log(`${meshes} meshes · ${(tri / 1e6).toFixed(2)} M triangles`);
