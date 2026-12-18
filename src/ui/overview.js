// Overview: a product page built from the project data, with product shots rendered from the live 3D model.
import { PARTS } from '../data/parts.js';
import { PHONE } from '../data/phone.js';
import { esc } from './format.js';

const FINISH_NAMES = { midnight: 'Midnight Blue', burgundy: 'Burgundy', ivory: 'Ivory' };

export function renderOverview(el, viewer, { openTab, setFinish, getFinish, exploreInside }) {
  const mass = PARTS.reduce((a, p) => a + (p.mass || 0), 0);
  const price = PHONE.targetPrice.split('(')[0].trim();
  const tiles = [
    ['6000 mAh', 'Battery that lasts', 'Silicon-carbon cell: about 1.75 days of typical use in a 6.1-inch phone.', true],
    ['10.3 mm', 'Completely flat back', 'The cameras sit flush, so Talo lies flat on a table and never wobbles.'],
    ['3 × 50 MP', 'Main, ultrawide, 3.5× periscope', '1/1.3-inch main sensor with sensor-shift stabilisation.'],
    ['8 Elite', 'Snapdragon 8 Elite', '12 or 16 GB of unified memory and UFS 4.1 storage.', true],
    ['3.5 mm', 'Headphone jack', 'With a dedicated hi-fi DAC and headphone amplifier.'],
    ['Stereo', 'Balanced speakers', 'Matched top and bottom speakers; a 3 cc chamber for deeper bass.'],
    [`${Math.round(mass)} g`, 'Under 200 grams', 'Aluminium band and back, magnesium mid-frame, glass Qi2 panel.', true],
    ['65 W', 'Fast charging', 'USB-C PD with any good charger, plus 15 W Qi2 magnetic charging.'],
  ];

  el.innerHTML = `
    <div class="hero">
      <p class="eyebrow">New concept</p>
      <h1>${esc(PHONE.codename)}</h1>
      <p class="sub">Flat back. Big battery. Real headphone jack.</p>
      <p class="price">From ${esc(price)}</p>
      <div class="ctas">
        <button class="pill big" data-go="viewer">Explore in 3D</button>
        <button class="link chev" data-go="spec" style="font-size:17px">Tech specs</button>
      </div>
      <div class="hero-shot"><img id="ov-hero" alt="Talo, back three-quarter view" hidden /><div class="placeholder" id="ov-hero-ph">Rendering…</div></div>
    </div>
    <div class="finish-picker">
      <div class="swatches" role="radiogroup" aria-label="Colour">
        ${Object.entries(FINISH_NAMES).map(([k, n]) => `<button class="swatch" data-finish="${k}" title="${n}" role="radio" style="--sw:${{ midnight: '#22304f', burgundy: '#5e1f2e', ivory: '#dcd3bf' }[k]}"></button>`).join('')}
      </div>
      <div class="name" id="ov-finish-name"></div>
    </div>

    <div class="band">
      <h2>Highlights.</h2>
      <div class="tiles">${tiles.map(([big, t, d, g]) => `<div class="tile"><div class="big ${g ? 'grad' : ''}">${esc(big)}</div><div class="t">${esc(t)}</div><div class="d">${esc(d)}</div></div>`).join('')}</div>
    </div>

    <div class="band white">
      <h2>Look inside.</h2>
      <p class="lede">Every part is modelled, down to the lens elements, the battery's electrode stack and the beads in the speaker chambers.
        <b>Nothing wasted:</b> the battery, a 3 cc speaker chamber and a full-size vibration motor fill the 10.3 mm body.</p>
      <div class="shot"><img id="ov-inside" alt="Talo exploded, casings see-through" hidden /></div>
      <div class="ctas"><button class="pill" data-go="inside">See every part</button><button class="link chev" data-go="bom">Parts and costs</button></div>
    </div>

    <div class="band">
      <h2>Designed to lie flat.</h2>
      <p class="lede">A full-width camera panel and a frosted glass panel, each <b>3.5 mm from every edge</b>, with corners that follow the curve of the body.
        Nano-textured aluminium resists fingerprints; the glass lets Qi2 and NFC through.</p>
      <div class="shot"><img id="ov-back" alt="Talo, back view" hidden /></div>
    </div>

    <div class="foot">${esc(PHONE.codename)} · ${esc(PHONE.version)} · Concept: prices, weights and battery life are engineering estimates, not quotes.</div>`;

  const cache = new Map();
  const shot = (key, opts) => {
    if (!cache.has(key)) cache.set(key, viewer.snapshot(opts));
    return cache.get(key);
  };
  const show = (id, url) => { const img = el.querySelector(id); img.src = url; img.hidden = false; };
  const sync = () => {
    const f = getFinish();
    el.querySelectorAll('.finish-picker .swatch').forEach((b) => b.classList.toggle('active', b.dataset.finish === f));
    el.querySelector('#ov-finish-name').textContent = FINISH_NAMES[f];
  };

  // Shots render after the page is on screen; each takes one off-screen frame.
  let queued = false;
  const paint = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => setTimeout(() => {
      queued = false;
      const f = getFinish();
      show('#ov-hero', shot(`hero-${f}`, { view: 'isoBack', finish: f, w: 1600, h: 1600, zoom: 1.3, crop: 0.03 }));
      el.querySelector('#ov-hero-ph').hidden = true;
      show('#ov-inside', shot(`inside-${f}`, { view: 'iso', finish: f, explode: 1, inside: true, w: 1800, h: 1400, zoom: 1.1, crop: 0.03 }));
      show('#ov-back', shot(`back-${f}`, { view: 'back', finish: f, w: 1600, h: 1600, zoom: 1.3, crop: 0.03 }));
    }, 30));
  };

  el.addEventListener('click', (e) => {
    const sw = e.target.closest('.swatch');
    if (sw) { setFinish(sw.dataset.finish); return; }
    const go = e.target.closest('[data-go]')?.dataset.go;
    if (go === 'inside') exploreInside();
    else if (go) openTab(go);
  });

  return { paint, sync };
}
