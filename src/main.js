import './fonts.css';
import { Viewer } from './scene/viewer.js';
import { partById } from './data/parts.js';
import { initSidebar } from './ui/sidebar.js';
import { initInspector } from './ui/inspector.js';
import { renderSpec, renderBom, renderDecisions, download, toast, framed } from './ui/panels.js';
import { comments } from './ui/store.js';
import { initSharedComments } from './ui/shared-comments.js';
import { renderOverview } from './ui/overview.js';

const $ = (id) => document.getElementById(id);

await Promise.race([document.fonts?.load('600 16px "Inter Variable"'), new Promise((r) => setTimeout(r, 1200))]).catch(() => {}); // part markings use it
const viewer = new Viewer($('viewport'));
window.viewer = viewer; // handy for debugging from the console

// ── Pages / tabs ─────────────────────────────────────────────────────────
const panels = { overview: $('panel-overview'), spec: $('panel-spec'), bom: $('panel-bom'), decisions: $('panel-decisions') };
let currentTab = 'overview';
let overview;
function openTab(name) {
  if (!(name in panels) && name !== 'viewer') return;
  currentTab = name;
  document.body.dataset.tab = name;
  document.querySelectorAll('.tab').forEach((t) => {
    const on = t.dataset.tab === name;
    t.classList.toggle('active', on);
    t.setAttribute('aria-selected', on);
  });
  for (const [k, el] of Object.entries(panels)) el.hidden = k !== name;
  if (name === 'viewer') window.dispatchEvent(new Event('resize'));
  else document.querySelector('.pages').scrollTop = 0;
  if (name === 'overview') overview?.paint();
}
document.addEventListener('click', (e) => {
  const t = e.target.closest('header [data-tab]');
  if (t) openTab(t.dataset.tab);
});

// ── Colour ───────────────────────────────────────────────────────────────
let finish = 'midnight';
function setFinish(f) {
  finish = f;
  viewer.setFinish(f);
  $('finish').value = f;
  document.querySelectorAll('#swatches .swatch').forEach((b) => {
    b.classList.toggle('active', b.dataset.finish === f);
    b.setAttribute('aria-checked', b.dataset.finish === f);
  });
  overview?.sync();
  if (currentTab === 'overview') overview?.paint();
}
$('swatches').addEventListener('click', (e) => { const b = e.target.closest('.swatch'); if (b) setFinish(b.dataset.finish); });

renderSpec(panels.spec);
renderBom(panels.bom, (id) => { openTab('viewer'); viewer.select(id); viewer.focus(id); });
renderDecisions(panels.decisions);
overview = renderOverview(panels.overview, viewer, {
  openTab, setFinish, getFinish: () => finish,
  openPart: (id) => { openTab('viewer'); viewer.setExplode(1); viewer.setView('isoBack'); viewer.select(id); },
  exploreInside: () => { openTab('viewer'); setInside(true); viewer.setExplode(1); viewer.setView('iso'); },
});
overview.sync();

initSidebar(viewer);
initInspector(viewer, { openTab });

// ── Toolbar ──────────────────────────────────────────────────────────────
const explode = $('explode');
const explodeVal = $('explode-val');
const setExplodeUI = (v) => { explode.value = Math.round(v * 100); explodeVal.textContent = `${Math.round(v * 100)}%`; };
explode.addEventListener('input', () => { viewer.setExplode(explode.value / 100, false); setExplodeUI(explode.value / 100); });
viewer.addEventListener('explode', (e) => setExplodeUI(e.detail));
const toggleExplode = () => viewer.setExplode(viewer.explodeTarget > 0.5 ? 0 : 1);
$('btn-explode').addEventListener('click', toggleExplode);
$('explode-scale').addEventListener('change', (e) => viewer.setExplodeScale(+e.target.value));

const toggleBtn = (btn, on) => btn.classList.toggle('active', on);
const xray = () => { viewer.setXray(!viewer.xray); toggleBtn($('btn-xray'), viewer.xray); };
viewer.addEventListener('xray', (e) => toggleBtn($('btn-xray'), e.detail));
const labels = () => { viewer.setLabels(!viewer.labels); toggleBtn($('btn-labels'), viewer.labels); };
$('btn-xray').addEventListener('click', xray);
$('btn-labels').addEventListener('click', labels);
const setInside = (on) => viewer.setInside(on);
viewer.addEventListener('inside', (e) => toggleBtn($('btn-inside'), e.detail));
const inside = () => setInside(!viewer.inside);
$('btn-inside').addEventListener('click', inside);

const secRanges = { x: 37, y: 76, z: 7 };
const sectionSync = () => {
  const axis = $('section-axis').value;
  const r = secRanges[axis];
  const off = $('section-offset');
  off.min = -r; off.max = r;
  $('section-val').textContent = `${(+off.value).toFixed(1)} mm`;
  viewer.setSection({ axis, offset: +off.value });
};
const section = () => {
  const on = !viewer.section.enabled;
  viewer.setSection({ enabled: on });
  toggleBtn($('btn-section'), on);
  $('section-ctl').hidden = !on;
  sectionSync();
  if (on) viewer.setView('section');
};
$('btn-section').addEventListener('click', section);
$('section-axis').addEventListener('change', (e) => { $('section-offset').value = e.target.value === 'y' ? 44 : 0; sectionSync(); viewer.setView('section'); });
$('section-offset').addEventListener('input', sectionSync);
$('section-flip').addEventListener('click', () => viewer.setSection({ flip: !viewer.section.flip }));

const isoExit = $('btn-isolate-exit');
isoExit.addEventListener('click', () => viewer.isolate(null));
viewer.addEventListener('isolate', (e) => { isoExit.hidden = !e.detail; });

const reset = () => {
  if (viewer.section.enabled) section();
  viewer.isolate(null);
  viewer.hiddenParts.clear();
  viewer.hiddenCats.clear();
  viewer.select(null);
  viewer.setXray(false); toggleBtn($('btn-xray'), false);
  setInside(false);
  viewer.setExplode(0);
  viewer.setView('iso');
};
$('btn-reset').addEventListener('click', reset);

$('view-pad').addEventListener('click', (e) => { const v = e.target.dataset.view; if (v) viewer.setView(v); });

// ── HUD hover readout ───────────────────────────────────────────────────
const hud = $('hud-hover');
const hudDefault = hud.textContent;
viewer.addEventListener('hover', (e) => {
  const p = e.detail && partById[e.detail];
  hud.textContent = p ? `${p.name} — ${p.summary}` : hudDefault;
});

// ── Top actions ─────────────────────────────────────────────────────────
$('finish').addEventListener('change', (e) => setFinish(e.target.value));
$('btn-shot').addEventListener('click', () => download(`talo-${Date.now()}.png`, viewer.screenshot()));
$('btn-export').addEventListener('click', () => download('talo-comments.json', comments.exportJSON()));
if (framed) { $('btn-shot').hidden = true; $('btn-export').textContent = 'Copy comments'; }
// Hosted on claude.ai with shared comments: the local export/import no longer applies.
comments.addEventListener('change', () => {
  const shared = !!comments.shared;
  $('btn-export').hidden = shared;
  $('btn-import').hidden = shared;
});
initSharedComments(viewer, { openTab, activeTab: () => currentTab });
openTab(location.hash === '#explore' ? 'viewer' : 'overview');
$('file-import').addEventListener('change', async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  try { toast(`Imported ${comments.importJSON(await f.text())} new comment(s)`); }
  catch (err) { toast(`Could not import: ${err.message}`); }
  e.target.value = '';
});

// ── Keyboard shortcuts ──────────────────────────────────────────────────
const views = ['front', 'back', 'left', 'right', 'top', 'bottom', 'iso', 'isoBack'];
window.addEventListener('keydown', (e) => {
  if (e.target.matches('input, textarea, select') || e.metaKey || e.ctrlKey || e.altKey) return;
  if (currentTab !== 'viewer' && e.key !== 'Escape') return;
  const k = e.key.toLowerCase();
  if (k === 'e') toggleExplode();
  else if (k === 'x') xray();
  else if (k === 'n') inside();
  else if (k === 'l') labels();
  else if (k === 's') section();
  else if (k === 'r') reset();
  else if (k === 'f' && viewer.selected) viewer.focus(viewer.selected);
  else if (k === 'i' && viewer.selected) viewer.isolate(viewer.isolated ? null : [viewer.selected]);
  else if (k === 'escape') { viewer.select(null); if (currentTab !== 'overview') openTab('viewer'); }
  else if (/^[1-8]$/.test(k)) viewer.setView(views[+k - 1]);
});
