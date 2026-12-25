// Exports the 3D model of the viewer (all parts, assembled position) to a GLB for the path-traced studio.
// Usage: npx vite --port 5199 &  then  node studio/export.mjs out.glb [http://localhost:5199]
// Needs Playwright with Chromium.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [out = 'talo.glb', url = 'http://localhost:5199'] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 900, height: 600 } });
page.on('pageerror', (e) => console.error(e.message));
await page.goto(`${url}/#explore`);
await page.waitForFunction(() => window.viewer);
await page.waitForTimeout(1500); // wallpaper and fonts
const b64 = await page.evaluate(async () => {
  const { GLTFExporter } = await import('/node_modules/three/examples/jsm/exporters/GLTFExporter.js');
  const THREE = await import('/node_modules/.vite/deps/three.js');
  const { buildPart } = await import('/src/scene/models.js');
  const { PARTS, explodeVector } = await import('/src/data/parts.js');
  const root = new THREE.Group();
  root.name = 'talo';
  for (const { id } of PARTS) {
    const g = buildPart(id);
    g.name = id;
    g.userData = { explode: explodeVector(id) };
    const drop = [];
    let n = 0;
    g.traverse((o) => {
      const e = o.userData.explode;
      if (o !== g && e?.with) { o.name = `${id}-sub${n++}`; o.userData = { explode: explodeVector(e.with).map((v, i) => v + e.add[i]) }; }
      if (!o.isMesh) return;
      if (o.isInstancedMesh || o.material.name === 'zeolite') { drop.push(o); return; } // never visible from outside
      const m = o.material, image = m.emissiveMap || m.alphaMap || (m.name === 'chip' || m.name === 'battery' ? m.map : null);
      const flat = new THREE.MeshStandardMaterial({ color: m.color, map: image }); // shaders are rebuilt by name in render.py
      flat.name = m.name;
      o.material = flat;
      o.userData = {};
    });
    drop.forEach((o) => o.removeFromParent());
    root.add(g);
  }
  const buf = await new GLTFExporter().parseAsync(root, { binary: true, maxTextureSize: 4096 });
  let s = '';
  const u = new Uint8Array(buf);
  for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
  return btoa(s);
});
writeFileSync(out, Buffer.from(b64, 'base64'));
// board artwork (tiled, 32 mm) as separate images
for (const [name, fn] of [['color', 'pcbColor'], ['surface', 'pcbSurface']]) {
  const png = await page.evaluate(async (f) => (await import('/src/scene/artwork.js'))[f]().image.toDataURL('image/png'), fn);
  writeFileSync(join(dirname(out), `pcb-${name}.png`), Buffer.from(png.split(',')[1], 'base64'));
}
console.log(out, (b64.length * 0.75 / 1e6).toFixed(1), 'MB');
await browser.close();
