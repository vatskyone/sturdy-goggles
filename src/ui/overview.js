// Overview: a product page built from the project data, with product shots rendered from the live 3D model.
import { PARTS } from '../data/parts.js';
import { PHONE, DECISIONS } from '../data/phone.js';
import { esc } from './format.js';

const FINISH_NAMES = { midnight: 'Midnight Blue', burgundy: 'Burgundy', ivory: 'Ivory' };
const SWATCHES = { midnight: '#22304f', burgundy: '#5e1f2e', ivory: '#dcd3bf' };

const tileGrid = (tiles) => `<div class="tiles">${tiles.map(([big, t, d, g]) => `
  <div class="tile"><div class="big ${g ? 'grad' : ''}">${esc(big)}</div><div class="t">${esc(t)}</div><div class="d">${esc(d)}</div></div>`).join('')}</div>`;

export function renderOverview(el, viewer, { openTab, setFinish, getFinish, exploreInside }) {
  const mass = PARTS.reduce((a, p) => a + (p.mass || 0), 0);
  const price = PHONE.targetPrice.split('(')[0].trim();
  const decided = DECISIONS.filter((d) => d.status === 'decided').length;

  const os = [
    ['On device', 'Private by design', 'Models run on the Hexagon NPU inside Snapdragon 8 Elite. Most requests never leave the phone.', true],
    ['Across apps', 'It does things, not just answers', 'Reply, book, sort and summarise across your apps. tOS shows every step and waits for your OK.'],
    ['Memory', 'Context you control', 'What tOS learns about you stays on the device, encrypted. See it, edit it, erase it.'],
    ['Opt-in', 'Cloud only when you ask', 'Larger models run in an encrypted cloud only if you turn it on, and nothing is kept afterwards.'],
    ['AOSP', 'Your apps just work', 'Built on the Android Open Source Project, so Android apps run unchanged.'],
    ['7 years', 'Of security updates', 'Six OS upgrades and seven years of security patches.', true],
  ];
  const shield = [
    ['Calls', 'Scam call & message shield', 'Recognises scam patterns in calls and texts as they happen, on the phone, without sending your conversations anywhere.', true],
    ['Links', 'Link & QR guard', 'Checks every link and QR code before it opens.'],
    ['Apps', 'App behaviour watch', 'Flags apps that suddenly act out of character: hidden recording, location grabs, data bursts.'],
    ['Agents', 'AI firewall', 'Screens what the assistant reads and does, so no web page or message can trick it into acting for someone else.'],
    ['Silicon', 'OpenTitan root of trust', 'An open-source security chip checks every boot and guards your keys. Its design is public, so anyone can audit it.', true],
    ['PQC', 'Post-quantum ready', 'Backups and sync use hybrid ML-KEM encryption, built for the next generation of attacks.'],
    ['Theft', 'Theft protection', 'Locks down when snatched; sensitive changes need your fingerprint and a security delay.'],
    ['Private', 'No ads. No data sales.', 'Analytics stay off until you turn them on.'],
  ];
  const highlights = [
    ['6000 mAh', 'Battery that lasts', 'Silicon-carbon cell: about 1.75 days of typical use in a 6.1-inch phone.', true],
    ['10.3 mm', 'Completely flat back', 'The cameras sit flush, so Talo lies flat on a table and never wobbles.'],
    ['3 × 50 MP', 'Main, ultrawide, 3.5× periscope', '1/1.3-inch main sensor with sensor-shift stabilisation.'],
    ['8 Elite', 'Snapdragon 8 Elite', '12 or 16 GB of unified memory and UFS 4.1 storage.', true],
    ['130 dB', 'Hi-fi headphone jack', 'A Cirrus Logic CS43131 DAC and amplifier drive the 3.5 mm jack.'],
    ['Stereo', 'Balanced speakers', 'Matched top and bottom speakers; a 3 cc chamber for deeper bass.'],
    [`${Math.round(mass)} g`, 'Under 200 grams', 'Aluminium band and back, magnesium mid-frame. Every structural gram computed from the model.', true],
    ['65 W', 'Fast charging', 'USB-C PD with any good charger, plus 15 W Qi2 magnetic charging.'],
  ];

  el.innerHTML = `
    <div class="hero">
      <p class="eyebrow">Introducing Talo</p>
      <h1>${esc(PHONE.codename)}</h1>
      <p class="sub">The first phone engineered by AI.<sup>1</sup></p>
      <p class="hero-lede">Designed with AI from the first sketch to the last screw. Powered by tOS, the OS with intelligence at its core.
        Protected by security you can inspect, down to the silicon.</p>
      <p class="price">From ${esc(price)}</p>
      <div class="ctas">
        <button class="pill big" data-go="viewer">Explore in 3D</button>
        <button class="link chev" data-go="spec" style="font-size:17px">Tech specs</button>
      </div>
      <div class="hero-shot"><img id="ov-hero" alt="Talo, back three-quarter view" hidden /><div class="placeholder" id="ov-hero-ph">Rendering…</div></div>
    </div>
    <div class="finish-picker">
      <div class="swatches" role="radiogroup" aria-label="Colour">
        ${Object.entries(FINISH_NAMES).map(([k, n]) => `<button class="swatch" data-finish="${k}" title="${n}" role="radio" style="--sw:${SWATCHES[k]}"></button>`).join('')}
      </div>
      <div class="name" id="ov-finish-name"></div>
    </div>

    <div class="band">
      <p class="kicker">AI-engineered</p>
      <h2>Every millimetre, reasoned.</h2>
      <p class="lede">Talo was engineered in a continuous dialogue with AI. Every part was chosen, placed and checked against its neighbours:
        the frame cut-outs, the screws, the seals, the path the heat takes. Weight is computed from the geometry, not guessed.
        <b>Every decision is written down</b>, with its trade-offs.</p>
      <div class="stats">
        <div class="stat"><div class="n">${PARTS.length}</div><div class="l">parts modelled, inside and out</div></div>
        <div class="stat"><div class="n">${decided}</div><div class="l">design decisions on record</div></div>
        <div class="stat"><div class="n">${Math.round(mass)} g</div><div class="l">weight, structure computed from the 3D model</div></div>
        <div class="stat"><div class="n">8.9 cm³</div><div class="l">of empty space found and put to work (D18)</div></div>
      </div>
      <div class="ctas"><button class="pill" data-go="decisions">Read the decision log</button><button class="link chev" data-go="viewer">Explore in 3D</button></div>
    </div>

    <div class="band dark">
      <p class="kicker grad-os">tOS</p>
      <h2><span class="grad">Intelligence at the core.</span><br />Not bolted on.</h2>
      <p class="lede">tOS is Talo's own operating system. It is built on AOSP, so your Android apps just work, with an AI layer woven through
        the whole system: it understands what is on screen, works across your apps and <b>asks before it acts</b>.</p>
      <div class="shot front"><img id="ov-front" alt="Talo, front view with the tOS lock screen" hidden /></div>
      ${tileGrid(os)}
    </div>

    <div class="band white">
      <p class="kicker grad-shield">tOS Shield</p>
      <h2>Security that thinks ahead.</h2>
      <p class="lede">On-device AI stops scams and threats before they reach you. <b>An open-source security chip</b> anchors it all in
        hardware that anyone can audit.</p>
      ${tileGrid(shield)}
    </div>

    <div class="band">
      <h2>Highlights.</h2>
      ${tileGrid(highlights)}
    </div>

    <div class="band white">
      <h2>Look inside.</h2>
      <p class="lede">Every part is modelled the way it would be built: <b>21 screws</b>, steel brackets, adhesive seals, thermal paste and gel pads,
        and a real cut-out in the frame for every key and port. Nothing wasted: the battery, a 3 cc speaker chamber and a full-size vibration motor
        fill the 10.3 mm body.</p>
      <div class="shot"><img id="ov-inside" alt="Talo exploded, casings see-through" hidden /></div>
      <div class="ctas"><button class="pill" data-go="inside">See every part</button><button class="link chev" data-go="bom">Parts and costs</button></div>
    </div>

    <div class="band">
      <h2>Designed to lie flat.</h2>
      <p class="lede">A full-width glossy camera panel and a frosted glass panel, each <b>3.5 mm from every edge</b>, with corners concentric to the body.
        The cameras sit in the corner, flush with the back. Nano-textured aluminium resists fingerprints; the glass lets Qi2 and NFC through.</p>
      <div class="shot"><img id="ov-back" alt="Talo, back view" hidden /></div>
    </div>

    <div class="band white closing">
      <h2>Talo. <span class="grad">Intelligence, engineered.</span></h2>
      <p class="lede">The phone, the OS and the security chip, designed as one.</p>
      <div class="ctas"><button class="pill big" data-go="viewer">Explore in 3D</button><button class="link chev" data-go="spec" style="font-size:17px">Tech specs</button></div>
    </div>

    <div class="foot">
      <p><sup>1</sup> Concept positioning. “First” claims are design goals for this concept and must be verified before any public use.</p>
      <p>${esc(PHONE.codename)} · ${esc(PHONE.version)} · Concept: prices, weights and battery life are engineering estimates, not quotes.
        Talo and tOS still need a trademark check.</p>
    </div>`;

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
      show('#ov-front', shot(`front-${f}`, { view: 'front', finish: f, w: 1200, h: 1600, zoom: 1.35, crop: 0.03 }));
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
