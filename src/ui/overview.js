// Overview: product page built from the project data. The photographs are path-traced from the same 3D model as the
// viewer (studio/export.mjs + studio/render.py), so every part you see is a part you can open.
import { PARTS } from '../data/parts.js';
import { PHONE, DECISIONS } from '../data/phone.js';
import { esc } from './format.js';

const FINISH_NAMES = { midnight: 'Midnight Blue', burgundy: 'Burgundy', ivory: 'Ivory' };
const SWATCHES = { midnight: '#2c3a57', burgundy: '#6d2233', ivory: '#ddd2bb' };
const SEQ = 36; // frames of the opening animation
const still = (name) => `./shots/${name}.webp`;

const tileGrid = (tiles) => `<div class="tiles">${tiles.map(([big, t, d, g]) => `
  <div class="tile"><div class="big ${g ? 'grad' : ''}">${esc(big)}</div><div class="t">${esc(t)}</div><div class="d">${esc(d)}</div></div>`).join('')}</div>`;

export function renderOverview(el, viewer, { openTab, setFinish, getFinish, exploreInside, openPart }) {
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
    ['8 Elite', 'Snapdragon 8 Elite', '12 or 16 GB of unified memory and UFS 4.1 storage.', true],
    [`${Math.round(mass)} g`, 'Under 200 grams', 'Aluminium band and back, magnesium mid-frame. Every structural gram computed from the model.', true],
    ['65 W', 'Fast charging', 'USB-C PD with any good charger, plus 15 W Qi2 magnetic charging.'],
  ];

  // Captions of the opening animation: [from, to, title, text] in scroll progress
  const chapters = [
    [0.0, 0.2, 'One solid object.', 'Scroll to open it.'],
    [0.26, 0.46, 'Back off, seals first.', 'Etched glass, camera glass and a nano-textured aluminium plate, sealed with adhesive rings.'],
    [0.52, 0.72, 'Everything earns its place.', '6000 mAh, two stacked logic boards, a vapour chamber, a 3 cc speaker chamber. No dead space.'],
    [0.78, 1.01, `${PARTS.length} parts. 21 screws. One driver.`, 'Every one modelled, weighed and documented.'],
  ];
  // Hotspots on the interior photograph: [part id, x %, y %, label, side]
  const spots = [
    ['camMain', 33, 13.5, 'Main camera, 50 MP', 'l'], ['boardLower', 57, 23, 'Logic boards', 'r'], ['speakerTop', 69, 11.5, 'Top speaker', 'r'],
    ['wireless', 60, 58, 'Qi2 coil and magnets', 'r'], ['battery', 30, 74, 'Battery, 6000 mAh', 'l'], ['haptics', 68, 86, 'Vibration motor', 'r'],
    ['speakerBottom', 33, 87, 'Bottom speaker', 'l'],
  ];

  el.innerHTML = `
    <div class="hero">
      <p class="eyebrow">Introducing Talo</p>
      <h1>${esc(PHONE.codename)}</h1>
      <p class="sub">The first phone engineered by AI.<sup>1</sup></p>
      <div class="hero-shot shot-stack" data-shot="hero" data-alt="Talo, screen and back"></div>
      <div class="finish-picker">
        <div class="swatches" role="radiogroup" aria-label="Colour">
          ${Object.entries(FINISH_NAMES).map(([k, n]) => `<button class="swatch" data-finish="${k}" title="${n}" role="radio" style="--sw:${SWATCHES[k]}"></button>`).join('')}
        </div>
        <div class="name" id="ov-finish-name"></div>
      </div>
      <p class="hero-lede">Designed with AI from the first sketch to the last screw. Powered by tOS, the OS with intelligence at its core.
        Protected by security you can inspect, down to the silicon.</p>
      <p class="price">From ${esc(price)}</p>
      <div class="ctas">
        <button class="pill big" data-go="viewer">Explore in 3D</button>
        <button class="link chev" data-go="spec">Tech specs</button>
      </div>
    </div>

    <div class="opening" id="ov-opening">
      <div class="opening-stage">
        <canvas id="ov-seq" width="1300" height="768" role="img" aria-label="Talo opening up into its parts"></canvas>
        <div class="captions">${chapters.map(([, , t, d]) => `<div class="caption"><h2>${esc(t)}</h2><p>${esc(d)}</p></div>`).join('')}</div>
      </div>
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
      <div class="ctas"><button class="pill" data-go="decisions">Read the decision log</button></div>
    </div>

    <div class="feature flip">
      <div class="shot-stack macro" data-shot="macro_camera" data-alt="Close-up of the camera panel"></div>
      <div class="feature-copy">
        <h2>Three lenses.<br />Zero bump.</h2>
        <p>The cameras sit flush under one sheet of polished glass, so Talo lies flat on a table and never wobbles. Panels keep
          <b>3.5 mm from every edge</b>, with corners concentric to the body.</p>
        <ul class="facts">
          <li><b>50 MP</b> main, 1/1.3-inch sensor, sensor-shift stabilisation</li>
          <li><b>50 MP</b> ultrawide</li>
          <li><b>50 MP</b> periscope, 3.5× optical</li>
        </ul>
      </div>
    </div>

    <div class="feature">
      <div class="shot-stack macro" data-shot="macro_edge" data-alt="Close-up of the bottom edge with USB-C and speaker"></div>
      <div class="feature-copy">
        <h2>Milled.<br />Then mirrored.</h2>
        <p>Every opening is cut into the aluminium band and centred in its thickness. Six speaker holes on one side, a matching
          microphone row on the other, each with a countersunk rim.</p>
        <ul class="facts">
          <li><b>Balanced stereo</b> from matched top and bottom speakers</li>
          <li><b>130 dB</b> headphone jack, Cirrus Logic CS43131</li>
          <li><b>65 W</b> USB-C PD, and Qi2 on the back</li>
        </ul>
      </div>
    </div>

    <div class="band dark">
      <p class="kicker grad-os">tOS</p>
      <h2><span class="grad">Intelligence at the core.</span><br />Not bolted on.</h2>
      <p class="lede">tOS is Talo's own operating system. It is built on AOSP, so your Android apps just work, with an AI layer woven through
        the whole system: it understands what is on screen, works across your apps and <b>asks before it acts</b>.</p>
      <div class="shot front"><img src="${still('front-midnight')}" alt="Talo, front view with the tOS lock screen" loading="lazy" /></div>
      ${tileGrid(os)}
    </div>

    <div class="band white">
      <p class="kicker grad-shield">tOS Shield</p>
      <h2>Security that thinks ahead.</h2>
      <p class="lede">On-device AI stops scams and threats before they reach you. <b>An open-source security chip</b> anchors it all in
        hardware that anyone can audit.</p>
      ${tileGrid(shield)}
    </div>

    <div class="board">
      <img src="${still('boards-midnight')}" alt="Close-up of the upper logic board" loading="lazy" />
      <div class="board-copy">
        <h2>Two boards.<br />One sandwich.</h2>
        <p>Processor, memory and storage on top. Radios, charging and NFC below. A ring of copper contacts joins them in 3.7 mm.</p>
        <button class="pill" data-part="boardUpper">Open the boards in 3D</button>
      </div>
    </div>

    <div class="band white inside">
      <h2>Look inside.</h2>
      <p class="lede">Every part is modelled the way it would be built, with real fasteners, seals and thermal paste.
        <b>Tap a point</b> to open that part in 3D.</p>
      <div class="inside-shot">
        <div class="shot-stack" data-shot="interior" data-alt="Talo with its back removed"></div>
        ${spots.map(([id, x, y, t, side]) => `<button class="spot ${side}" data-part="${id}" aria-label="${esc(t)}" style="left:${x}%;top:${y}%;--d:${side === 'r' ? 79 - x : x - 21}cqw"><i></i><span>${esc(t)}</span></button>`).join('')}
      </div>
      <div class="ctas"><button class="pill" data-go="inside">See every part</button><button class="link chev" data-go="bom">Parts and costs</button></div>
    </div>

    <div class="band">
      <h2>Highlights.</h2>
      ${tileGrid(highlights)}
    </div>

    <div class="band white closing">
      <h2>Talo. <span class="grad">Intelligence, engineered.</span></h2>
      <p class="lede">Midnight Blue, Burgundy or Ivory. The same aluminium, the same flat back.</p>
      <div class="shot wide"><img src="${still('lineup-midnight')}" alt="Talo in Midnight Blue, Burgundy and Ivory" loading="lazy" /></div>
      <div class="ctas"><button class="pill big" data-go="viewer">Explore in 3D</button><button class="link chev" data-go="spec">Tech specs</button></div>
    </div>

    <div class="foot">
      <p><sup>1</sup> Concept positioning. “First” claims are design goals for this concept and must be verified before any public use.</p>
      <p>Images are computer renderings of the concept model. Screen image simulated.</p>
      <p>${esc(PHONE.codename)} · ${esc(PHONE.version)} · Concept: prices, weights and battery life are engineering estimates, not quotes.
        Talo and tOS still need a trademark check.</p>
    </div>`;

  // ── Photographs per finish: cross-fade when the colour changes ───────────
  const stacks = [...el.querySelectorAll('.shot-stack')];
  function showFinish(stack, f) {
    let img = stack.querySelector(`[data-f="${f}"]`);
    if (!img) {
      img = new Image();
      img.dataset.f = f;
      img.alt = `${stack.dataset.alt}, ${FINISH_NAMES[f]}`;
      img.src = still(`${stack.dataset.shot}-${f}`);
      stack.append(img);
    }
    stack.dataset.want = f;
    const swap = () => { if (stack.dataset.want === f) stack.querySelectorAll('img').forEach((i) => i.classList.toggle('on', i === img)); };
    (img.decode ? img.decode() : Promise.resolve()).then(swap, swap);
  }
  const seen = new WeakSet();
  const near = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting || seen.has(e.target)) return;
    seen.add(e.target);
    if (e.target === opening) loadFrames(); else showFinish(e.target, getFinish());
  }), { root: el.closest('.pages'), rootMargin: '900px 0px' });
  const sync = () => {
    const f = getFinish();
    el.querySelectorAll('.finish-picker .swatch').forEach((b) => { b.classList.toggle('active', b.dataset.finish === f); b.setAttribute('aria-checked', b.dataset.finish === f); });
    el.querySelector('#ov-finish-name').textContent = FINISH_NAMES[f];
    stacks.forEach((s) => { if (seen.has(s)) showFinish(s, f); });
  };

  // ── Opening animation: scroll position → frame ───────────────────────────
  const pages = el.closest('.pages');
  const opening = el.querySelector('#ov-opening');
  const ctx = el.querySelector('#ov-seq').getContext('2d');
  const captions = [...el.querySelectorAll('.caption')];
  const frames = [];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  opening.classList.toggle('calm', calm);
  let drawn = -1;
  function loadFrames() {
    const load = (i) => new Promise((ok) => { const im = new Image(); im.onload = () => { frames[i] = im; scroll(); ok(); }; im.onerror = ok; im.src = `./shots/seq/seq-${String(i).padStart(2, '0')}.webp`; });
    // coarse to fine, so scrubbing works before everything has arrived
    const order = [...new Set([0, SEQ - 1, ...[8, 4, 2, 1].flatMap((st) => Array.from({ length: Math.ceil(SEQ / st) }, (_, k) => k * st))])];
    (async () => { for (let i = 0; i < order.length; i += 4) await Promise.all(order.slice(i, i + 4).map(load)); })();
  }
  function scroll() {
    if (!opening.offsetParent) return;
    const r = opening.getBoundingClientRect(), v = pages.getBoundingClientRect();
    const p = calm ? 1 : Math.min(1, Math.max(0, (v.top - r.top) / Math.max(1, r.height - v.height)));
    let want = Math.round(p * (SEQ - 1)), best = -1;
    for (let d = 0; d < SEQ && best < 0; d++) best = frames[want - d] ? want - d : frames[want + d] ? want + d : -1;
    if (best >= 0 && best !== drawn) {
      drawn = best;
      ctx.clearRect(0, 0, 1300, 768);
      ctx.drawImage(frames[best], 0, 0, 1300, 768);
    }
    captions.forEach((c, i) => c.classList.toggle('on', p >= chapters[i][0] && p < chapters[i][1]));
  }
  let ticking = false;
  pages.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; scroll(); }); } }, { passive: true });
  window.addEventListener('resize', scroll);

  // ── Sections rise in as they arrive ──────────────────────────────────────
  if (!calm) {
    const rise = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); rise.unobserve(e.target); } }), { root: pages, rootMargin: '0px 0px -8% 0px' });
    el.querySelectorAll('.band > *, .feature > *, .board-copy').forEach((n) => { n.classList.add('rise'); rise.observe(n); });
  }
  [...stacks, opening].forEach((n) => near.observe(n));
  const paint = () => requestAnimationFrame(scroll);

  el.addEventListener('click', (e) => {
    const sw = e.target.closest('.swatch');
    if (sw) { setFinish(sw.dataset.finish); return; }
    const part = e.target.closest('[data-part]')?.dataset.part;
    if (part) { openPart(part); return; }
    const go = e.target.closest('[data-go]')?.dataset.go;
    if (go === 'inside') exploreInside();
    else if (go) openTab(go);
  });

  return { paint, sync };
}
