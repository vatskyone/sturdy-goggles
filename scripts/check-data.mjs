// Validates the component database: ids unique, categories valid, mounts resolve,
// every part has a 3D builder. Run: npm run check
import { readFileSync } from 'node:fs';
import { PARTS } from '../src/data/parts.js';
import { CATEGORIES } from '../src/data/phone.js';

const src = readFileSync(new URL('../src/scene/models.js', import.meta.url), 'utf8');
const builders = new Set([...src.matchAll(/^B\.(\w+)\s*=/gm)].map((m) => m[1]));
const errors = [];
const ids = new Set();
for (const p of PARTS) {
  if (ids.has(p.id)) errors.push(`duplicate id ${p.id}`);
  ids.add(p.id);
  if (!CATEGORIES[p.cat]) errors.push(`${p.id}: unknown category ${p.cat}`);
  if (!builders.has(p.id)) errors.push(`${p.id}: no builder in models.js`);
  if (!['selected', 'candidate', 'open'].includes(p.status)) errors.push(`${p.id}: bad status ${p.status}`);
  if (!Array.isArray(p.explode) || p.explode.length !== 3) errors.push(`${p.id}: explode must be [x,y,z]`);
}
for (const p of PARTS) if (p.mount && !ids.has(p.mount)) errors.push(`${p.id}: mount ${p.mount} not found`);
for (const b of builders) if (!ids.has(b)) errors.push(`builder ${b} has no part entry`);
const cost = PARTS.reduce((a, p) => a + (p.cost || 0), 0);
const mass = PARTS.reduce((a, p) => a + (p.mass || 0), 0);
console.log(`${PARTS.length} parts · BOM $${cost.toFixed(2)} · mass ${mass.toFixed(1)} g`);
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log('OK');
