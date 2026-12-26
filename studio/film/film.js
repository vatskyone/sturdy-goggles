// Talo launch film: every frame is a pure function of its number. capture.mjs calls film(f) and photographs the stage.
export const LENGTH = 1440; // 60 s at 24 fps; 120 BPM, so a beat is 12 frames and a bar 48
const W = 1080, H = 1920, DPR = window.devicePixelRatio; // laid out at 1080 × 1920; a ratio of 2 gives 4K
const stage = document.getElementById('stage');

// ── Helpers ──────────────────────────────────────────────────────────────
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t, a = 0, b = 1) => { const u = clamp((t - a) / (b - a)); return u * u * (3 - 2 * u); };
const out = (t, a = 0, b = 1, p = 4) => 1 - (1 - clamp((t - a) / (b - a))) ** p;
const el = (parent, cls, html = '', css = {}) => {
  const d = document.createElement('div');
  d.className = cls; d.innerHTML = html;
  for (const [k, v] of Object.entries(css)) d.style[k] = typeof v === 'number' ? `${v}px` : v;
  parent.append(d);
  return d;
};
const NS = 'http://www.w3.org/2000/svg';
const pad = (n) => String(n).padStart(3, '0');

const images = new Map();
const image = (src) => {
  if (!images.has(src)) {
    const i = new Image();
    i.src = src;
    images.set(src, i.decode().then(() => i));
    if (images.size > 60) images.delete(images.keys().next().value);
  }
  return images.get(src);
};

/** A rendered shot: draws frame n, plus a soft bloom of its highlights. */
function shot(parent, name, { bloom = 0.32, blur = 26 } = {}) {
  const c = document.createElement('canvas');
  c.className = 'shot'; c.width = W * DPR; c.height = H * DPR;
  parent.append(c);
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  c.go = async (n, { alpha = 1, zoom = 1, x = 0, y = 0, clip = null } = {}) => {
    const img = await image(`/fr/${name}/${pad(n)}.webp`);
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.filter = 'none';
    g.clearRect(0, 0, W, H);
    g.save();
    if (clip) { g.beginPath(); g.rect(0, clip[0], W, clip[1] - clip[0]); g.clip(); }
    g.translate(W / 2 + x, H / 2 + y); g.scale(zoom, zoom); g.translate(-W / 2, -H / 2);
    g.globalAlpha = alpha;
    g.drawImage(img, 0, 0, W, H);
    if (bloom) {
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = alpha * bloom;
      g.filter = `blur(${blur * DPR}px) contrast(1.5) brightness(0.75)`;
      g.drawImage(img, 0, 0, W, H);
    }
    g.restore();
  };
  return c;
}

const haze = (parent, x, y, w, h, color) => el(parent, 'haze', '', { left: x - w, top: y - h, width: w * 2, height: h * 2, background: `radial-gradient(closest-side, ${color}, transparent)` });

/** Text that arrives word by word out of a blur and leaves together. */
function type(parent, cls, text, css, { from = 0, to = 1e9, gap = 3, len = 13, rise = 46, leave = 8 } = {}) {
  const d = el(parent, `l ${cls}`, '', css);
  const words = text.split('\n').flatMap((line, i, all) => {
    const parts = line.split(/ (?![^<]*>)/).map((w) => { const s = document.createElement('span'); s.className = 'w'; s.innerHTML = w; return s; });
    parts.forEach((s, k) => { d.append(s); if (k < parts.length - 1) d.append(' '); });
    if (i < all.length - 1) d.append(document.createElement('br'));
    return parts;
  });
  d.go = (f) => {
    const bye = ease(f, to - leave, to);
    d.style.display = f < from || f >= to ? 'none' : '';
    d.style.opacity = 1 - bye;
    words.forEach((w, i) => {
      const u = out(f, from + i * gap - 1, from + i * gap + len);
      w.style.opacity = u;
      w.style.transform = `translateY(${(1 - u) * rise - bye * 18}px)`;
      const b = (1 - u) * 16 + bye * 8;
      w.style.filter = b > 0.2 ? `blur(${b}px)` : 'none';
    });
  };
  return d;
}

function lines(parent) {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('class', 'draw'); s.setAttribute('viewBox', `0 0 ${W} ${H}`);
  parent.append(s);
  s.path = (d, color = '#fff', width = 2.5, extra = {}) => {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', d); p.setAttribute('fill', 'none'); p.setAttribute('stroke', color); p.setAttribute('stroke-width', width); p.setAttribute('stroke-linecap', 'round');
    p.setAttribute('pathLength', 1);
    for (const [k, v] of Object.entries(extra)) p.setAttribute(k, v);
    s.append(p);
    p.draw = (u) => { p.style.strokeDasharray = 1; p.style.strokeDashoffset = 1 - clamp(u); p.style.opacity = u > 0 ? 1 : 0; };
    return p;
  };
  return s;
}

// ── Scenes: [start, end, build(root) → update(f local, F global)] ─────────
const scenes = [];
const scene = (a, b, build) => scenes.push({ a, b, build });
const BLUE = 'rgba(40, 76, 170, 0.34)';

scene(0, 96, (r) => {
  const hz = haze(r, 760, 1000, 500, 1500, 'rgba(40, 80, 190, 0.20)');
  const s = shot(r, 'edge', { bloom: 0.18 });
  const t = type(r, 'h left', 'What if\nnothing\nstuck\nout?', { top: 640, fontSize: 118 }, { from: 16, to: 66, gap: 7, len: 18 });
  return async (f) => { hz.style.opacity = ease(f, 10, 60); t.go(f); await s.go(f); };
});

scene(96, 144, (r) => {
  haze(r, 540, 960, 620, 1500, 'rgba(46, 84, 190, 0.26)');
  const s = shot(r, 'profile');
  const l = lines(r);
  const a = l.path('M 372 800 H 470', '#8fb0ff'), b = l.path('M 708 800 H 610', '#8fb0ff');
  const n = type(r, 'num left', '10.3', { top: 640, right: 'auto', left: 74, fontSize: 150 }, { from: 4 });
  const m = type(r, 'num left', 'mm', { top: 640, left: 696, fontSize: 150 }, { from: 8 });
  const c = type(r, 'h', 'Completely', { top: 1070, left: 0, right: 'auto', width: 450, padding: 0, fontSize: 80, textAlign: 'right' }, { from: 20 });
  const d = type(r, 'h', 'flat.', { top: 1070, left: 636, padding: 0, fontSize: 80, textAlign: 'left' }, { from: 24 });
  return async (f) => { [n, m, c, d].forEach((x) => x.go(f)); a.draw(out(f, 4, 18)); b.draw(out(f, 4, 18)); await s.go(f); };
});

scene(144, 216, (r) => {
  haze(r, 540, 940, 1000, 1500, BLUE);
  const word = () => [el(r, 'l word', '<span class="silver">Ta</span>', { top: 690, right: 'auto', left: 28, padding: '0 20px' }), el(r, 'l word', '<span class="silver">lo</span>', { top: 690, left: 'auto', right: 40, padding: '0 20px' })];
  const back = word();
  const s = shot(r, 'reveal');
  const front = word(); // the name starts behind the phone and closes up in front of it
  const flash = el(r, 'scene', '', { background: '#dfe8ff' });
  return async (f) => {
    const u = ease(f, 7, 20), bye = ease(f, 25, 32);
    [...back, ...front].forEach((w, i) => {
      w.style.transform = `translateX(${(i % 2 ? -1 : 1) * 96 * u}px) scale(${mix(1.05, 1, out(f, 0, 14))})`;
      w.style.opacity = i < 2 ? (f < 16 ? 1 : 0) : ease(f, 7, 15) * (1 - bye);
      w.style.filter = i > 1 && bye > 0 ? `blur(${bye * 14}px)` : 'none';
    });
    flash.style.opacity = 0.75 * (1 - out(f, 0, 7, 2)) * (f < 7);
    await s.go(f, { zoom: mix(1.05, 1, out(f, 0, 12)) });
  };
});

scene(216, 264, (r) => {
  const looks = [['Burgundy', '#ffe9ea', 'rgba(150, 24, 48, 0.42)'], ['Ivory', '#5c5344', 'rgba(190, 172, 138, 0.34)'], ['Midnight', '#e6edff', 'rgba(40, 80, 190, 0.42)']];
  const hz = looks.map(([, , c]) => haze(r, 540, 900, 1100, 1700, c));
  const s = shot(r, 'finishes', { bloom: 0.2 });
  const t = looks.map(([n, c], i) => type(r, 'h', n, { top: 1230, fontSize: 142, color: c }, { from: i * 16, to: (i + 1) * 16, leave: 0, len: 9, rise: 30 }));
  return async (f) => {
    const k = Math.min(2, Math.floor(f / 16));
    hz.forEach((h, i) => { h.style.opacity = i === k ? 1 : 0; });
    t.forEach((x) => x.go(f));
    await s.go(f, { zoom: mix(1.05, 1, out(f % 16, 0, 9)) });
  };
});

scene(264, 312, (r) => {
  haze(r, 700, 500, 900, 700, 'rgba(50, 90, 190, 0.30)');
  const s = shot(r, 'lenses');
  const a = type(r, 'h left', 'Three 50 MP\ncameras.', { top: 180, fontSize: 112 }, { from: 0, to: 28, leave: 4, gap: 1, len: 8 });
  const b = type(r, 'h left', 'One flat\nsurface.', { top: 180, fontSize: 112 }, { from: 28, gap: 1, len: 8 });
  return async (f) => { a.go(f); b.go(f); await s.go(f, { zoom: 1.02, y: 120 }); };
});

const callout = (r, x, y, big, small, css = {}) => { const c = el(r, 'call', `<b>${big}</b><span>${small}</span>`, { left: x, top: y, ...css }); c.go = (f, a) => { const u = out(f, a, a + 12); c.style.opacity = u; c.style.transform = `translateX(${(1 - u) * 30}px)`; }; return c; };

scene(312, 360, (r) => {
  haze(r, 540, 900, 900, 1500, 'rgba(60, 84, 150, 0.26)');
  const s = shot(r, 'modules');
  const c = [callout(r, 640, 230, 'Main', '1/1.3″ sensor, f/1.7'), callout(r, 84, 960, '3.5× periscope', '85 mm, stabilised'), callout(r, 640, 1270, 'Ultrawide', '14 mm, macro')];
  return async (f) => { c.forEach((x, i) => x.go(f, 9 + i * 6)); await s.go(f); };
});

scene(360, 408, (r) => {
  haze(r, 540, 900, 1000, 1700, BLUE);
  const a = shot(r, 'outside'), b = shot(r, 'inside');
  const bar = el(r, 'l', '', { height: 5, background: '#bcd0ff', boxShadow: '0 0 50px 12px rgba(120,160,255,.75)' });
  const t = type(r, 'h', 'Look inside.', { top: 1690, fontSize: 84 }, { from: 14 });
  return async (f) => {
    const y = mix(60, 1800, ease(f, 7, 27));
    const live = f > 7 && f < 27;
    bar.style.top = `${y}px`; bar.style.opacity = live ? 1 : 0;
    a.style.display = f < 27 ? '' : 'none';
    t.go(f);
    if (f < 27) await a.go(f, { clip: [y, H] });
    if (f > 7) await b.go(f, { clip: [0, f < 27 ? y : H] }); else b.style.display = 'none';
    if (f > 7) b.style.display = '';
  };
});

scene(408, 504, (r) => {
  haze(r, 540, 960, 1000, 1300, 'rgba(48, 74, 150, 0.26)');
  const s = shot(r, 'teardown', { bloom: 0.24 });
  const a = type(r, 'h', '50 parts.', { top: 130, fontSize: 124 }, { from: 14 });
  const b = type(r, 'h', 'No dead space.', { top: 1690, fontSize: 104 }, { from: 48 });
  return async (f) => { a.go(f); b.go(f); await s.go(f, { y: 40 }); };
});

scene(504, 576, (r) => {
  const s = shot(r, 'board', { bloom: 0.2 });
  const shade = el(r, 'scene', '', { background: 'linear-gradient(180deg, rgba(0,0,0,.0) 62%, rgba(0,0,0,.92) 92%)' });
  const t = type(r, 'h left', 'Full power\ninside.', { top: 1430, fontSize: 100 }, { from: 12, gap: 4 });
  const w = el(r, 'scene', '', { background: '#cfdcff' });
  return async (f) => {
    const z = ease(f, 60, 72) ** 2;
    t.go(f); t.style.opacity = 1 - ease(f, 60, 68); shade.style.opacity = 1 - z;
    w.style.opacity = 0.9 * ease(f, 68, 72) ** 2;
    await s.go(f, { zoom: 1 + 1.6 * z });
  };
});

scene(576, 624, (r) => {
  const hz = haze(r, 540, 960, 1000, 1000, 'rgba(70, 90, 230, 0.42)');
  const a = type(r, 'h', 'Snapdragon\n8 Elite', { top: 190, fontSize: 118 }, { from: 2 });
  const b = type(r, 's', 'Two prime cores. Six performance cores.\nAI that runs on the phone.', { top: 1420 }, { from: 14, gap: 1 });
  const d = el(r, 'die');
  const P = '#8fb0ff', C = '#6fd3ff', G = '#ffb27a', N = '#c59bff', X = '#5c6480';
  const blocks = [ // x, y, w, h (percent), colour, label
    [2, 2, 23, 27, P, 'Prime'], [27, 2, 23, 27, P, 'Prime'],
    ...[0, 1, 2].flatMap((i) => [[2 + i * 16.3, 31, 15.3, 16, C, i ? '' : 'Core'], [2 + i * 16.3, 49, 15.3, 16, C, '']]),
    [53, 2, 45, 44, G, 'Adreno 830 GPU'], [53, 48, 45, 30, N, 'Hexagon NPU'],
    [2, 67, 24, 31, X, 'Camera'], [27.5, 67, 23.5, 31, X, 'Modem'], [53, 80, 45, 18, X, 'Memory'],
  ];
  const parts = blocks.map(([x, y, w, h, c, label]) => {
    const i = document.createElement('i');
    Object.assign(i.style, { left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%`, borderColor: c });
    d.append(i);
    if (label) { const e = document.createElement('em'); e.textContent = label; Object.assign(e.style, { left: '16px', top: '12px', color: '#fff', fontSize: label.length < 7 ? '27px' : '30px' }); i.append(e); }
    return [i, c, x, y];
  });
  return async (f) => {
    a.go(f); b.go(f);
    hz.style.opacity = 0.6 + 0.4 * Math.sin(f / 7);
    d.style.transform = `scale(${mix(1.5, 1, out(f, 0, 16))}) rotate(${mix(-7, 0, out(f, 0, 18))}deg)`;
    parts.forEach(([i, c, x, y], k) => {
      const u = out(f, 2 + k * 1.2, 14 + k * 1.2), pulse = 0.5 + 0.5 * Math.sin(f * 0.42 - (x + y) * 0.055);
      i.style.opacity = u;
      const glow = (c === X ? 0.25 : 1) * u * (0.35 + 0.65 * pulse);
      i.style.background = `color-mix(in srgb, ${c} ${Math.round(12 + 30 * glow)}%, transparent)`;
      i.style.boxShadow = `0 0 ${Math.round(60 * glow)}px color-mix(in srgb, ${c} ${Math.round(65 * glow)}%, transparent)`;
    });
  };
});

scene(624, 672, (r) => {
  const hz = haze(r, 640, 560, 900, 700, 'rgba(255, 110, 50, 0.34)');
  const s = shot(r, 'heat', { bloom: 0.55, blur: 40 });
  const t = type(r, 'h left', 'Heat,\nspread out.', { top: 1180, fontSize: 124 }, { from: 6 });
  const b = type(r, 's left', 'Vapour chamber cooling', { top: 1460 }, { from: 18 });
  return async (f) => { hz.style.opacity = ease(f, 0, 34); t.go(f); b.go(f); await s.go(f); };
});

scene(672, 720, (r) => {
  haze(r, 540, 1050, 1000, 1100, 'rgba(210, 110, 50, 0.24)');
  const s = shot(r, 'power');
  const n = el(r, 'l num', '', { top: 200, fontSize: 280 });
  const b = type(r, 'h', '65 W wired.\n15 W Qi2 wireless.', { top: 1570, fontSize: 84 }, { from: 12, gap: 2, len: 9 });
  return async (f) => {
    const v = Math.round(6000 * out(f, 0, 16, 3) / 10) * 10;
    n.innerHTML = `${v}<small>mAh</small>`; n.style.opacity = out(f, 0, 6);
    b.go(f); await s.go(f, { y: 70 });
  };
});

// tOS: the interface runs on a rendered phone
const ICON = {
  cal: ['#ff5c5c', '<rect x="6" y="9" width="28" height="25" rx="6"/><path d="M6 17h28M14 5v7M26 5v7"/>'],
  map: ['#36b37e', '<path d="M20 35s11-10 11-19a11 11 0 0 0-22 0c0 9 11 19 11 19z"/><circle cx="20" cy="16" r="4"/>'],
  msg: ['#4c7dff', '<path d="M7 9h26a3 3 0 0 1 3 3v14a3 3 0 0 1-3 3H18l-8 6v-6H7a3 3 0 0 1-3-3V12a3 3 0 0 1 3-3z"/>'],
  shield: ['#2f9e6e', '<path d="M20 4l13 5v10c0 9-6 14-13 17C13 33 7 28 7 19V9z"/><path d="M14 20l4.500 4.500L27 15"/>'],
};
const icon = (k) => `<p class="ic" style="background:${ICON[k][0]}"><svg viewBox="0 0 40 40" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">${ICON[k][1]}</svg></p>`;
const tick = '<svg class="ok" viewBox="0 0 44 44" fill="none"><circle cx="22" cy="22" r="20" fill="#49d392"/><path d="M13 23l6.500 6.500L32 16.500" stroke="#06281a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" pathLength="1"/></svg>';

scene(720, 912, (r) => {
  haze(r, 540, 1200, 1100, 1300, 'rgba(110, 80, 220, 0.36)');
  const p = el(r, 'phone');
  const s = shot(p, 'screen', { bloom: 0 });
  const ui = el(p, 'ui', '', { left: 199, top: 206, width: 682, height: 1508, borderRadius: '68px' });
  const wall = document.createElement('img'); wall.src = '/wall.webp'; wall.className = 'wall'; ui.append(wall);
  const dim = el(ui, 'scene', '', { background: 'rgba(5, 6, 16, 0.46)' });
  // request
  const home = el(ui, 'scene');
  const ask = el(home, 'ask glass', '', { top: 118 });
  const TEXT = 'Dinner with Sam and Ana on Friday. Book a table and tell them.';
  const plan = el(home, 'plan glass', `<h4>tOS assistant</h4>
    <div class="row">${icon('cal')}<div><b>Friday, 19:30 is free</b><span>Calendar</span></div>${tick}</div>
    <div class="row">${icon('map')}<div><b>Table for three found</b><span>Nearby, good reviews</span></div>${tick}</div>
    <div class="row">${icon('msg')}<div><b>Invite written</b><span>To Sam and Ana</span></div>${tick}</div>
    <div class="btns"><p>Edit</p><p class="go">Book and send</p></div>`, { top: 400 });
  const rows = [...plan.querySelectorAll('.row')], btns = plan.querySelector('.btns'), go = plan.querySelector('.go');
  // call
  const call = el(ui, 'scene');
  const who = el(call, 'caller', '<b>Unknown number</b><span>Incoming call</span>', { top: 190 });
  const ring = lines(call); ring.setAttribute('viewBox', '0 0 682 1508'); ring.style.width = '682px'; ring.style.height = '1508px';
  const rings = [0, 1, 2].map(() => { const c = ring.path('M 341 500 m -80 0 a 80 80 0 1 0 160 0 a 80 80 0 1 0 -160 0', '#fff', 3); c.style.transformOrigin = '341px 500px'; return c; });
  const shield = el(call, 'plan glass', `<div class="row">${icon('shield')}<div><b>Scam call blocked</b><span>Asked for a bank code</span></div></div><div class="row"><div><b style="font-weight:520;font-size:29px">Checked on this phone. Nothing was sent anywhere.</b></div></div>`, { top: 400 });
  el(ui, 'status', '<span>10:08</span><span>5G</span>'); el(ui, 'hole');
  const edge = el(ui, 'scene', '', { borderRadius: '68px' });
  // titles
  const t1 = type(r, 'h', '<span class="os">tOS</span>', { top: 176, fontSize: 190 }, { from: 0, to: 108 });
  const s1 = type(r, 's', 'Gets things done across your apps.', { top: 404, fontSize: 46, color: '#d5d7df' }, { from: 8, to: 74 });
  const s2 = type(r, 's', 'And waits for your OK.', { top: 404, fontSize: 46, color: '#d5d7df' }, { from: 75, to: 108 });
  const t2 = type(r, 'h', '<span class="os">tOS&nbsp;Shield</span>', { top: 206, fontSize: 150 }, { from: 109 });
  const s3 = type(r, 's', 'Stops scams, on the phone itself.', { top: 404, fontSize: 46, color: '#d5d7df' }, { from: 118 });
  return async (f) => {
    [t1, s1, s2, t2, s3].forEach((x) => x.go(f));
    const up = out(f, 0, 18);
    p.style.transform = `translateY(${mix(1400, 385, up)}px) scale(${mix(0.98, 1.05, f / 192)})`;
    const n = Math.round(TEXT.length * clamp((f - 10) / 26));
    ask.style.opacity = out(f, 6, 14); ask.innerHTML = TEXT.slice(0, n) + (f < 44 ? '<span style="opacity:.6">|</span>' : '') + `<span style="opacity:0">${TEXT.slice(n)}</span>`;
    const pu = out(f, 36, 48);
    plan.style.opacity = pu; plan.style.transform = `translateY(${(1 - pu) * 70}px) scale(${mix(0.96, 1, pu)})`;
    rows.forEach((row, i) => {
      const a = 40 + i * 12, u = out(f, a - 2, a + 8), k = row.querySelector('.ok');
      row.style.opacity = u; row.style.transform = `translateY(${(1 - u) * 24}px)`;
      k.style.transform = `scale(${out(f, a + 3, a + 12)})`;
    });
    btns.style.opacity = out(f, 72, 82);
    const press = ease(f, 84, 87) - ease(f, 87, 92), done = f >= 96;
    go.style.transform = `scale(${1 - 0.07 * press})`;
    go.textContent = done ? 'Booked. Sent.' : 'Book and send';
    go.style.background = done ? '#49d392' : '#f5f5f7';
    btns.firstElementChild.style.opacity = 1 - 0.6 * out(f, 92, 98);
    const flip = ease(f, 106, 114);
    home.style.opacity = 1 - flip; home.style.transform = `translateY(${-60 * flip}px)`;
    call.style.opacity = flip;
    who.style.transform = `translateY(${(1 - flip) * 40}px)`;
    const safe = out(f, 148, 160);
    who.style.opacity = 1 - 0.75 * safe;
    rings.forEach((c, i) => { const q = ((f - 114) / 26 + i / 3) % 1; c.style.opacity = f > 112 ? (1 - q) * 0.8 * (1 - safe) : 0; c.style.transform = `scale(${mix(0.7, 2.6, q)})`; });
    shield.style.opacity = safe; shield.style.transform = `translateY(${(1 - safe) * 80}px) scale(${mix(0.94, 1, safe)})`;
    dim.style.background = `rgba(5, 6, 16, ${mix(0.46, 0.62, flip)})`;
    const g = safe * (1 - ease(f, 160, 190) * 0.55);
    edge.style.boxShadow = `inset 0 0 ${90 * g}px ${10 * g}px rgba(73, 211, 146, ${0.75 * g})`;
    await s.go(1);
  };
});

const JACK = [532, 950];
scene(912, 960, (r) => {
  haze(r, 540, 950, 1100, 900, BLUE);
  const s = shot(r, 'jack');
  const l = lines(r);
  const rings = [0, 1, 2, 3].map(() => { const c = l.path(`M ${JACK[0]} ${JACK[1]} m -60 0 a 60 60 0 1 0 120 0 a 60 60 0 1 0 -120 0`, '#a9c1ff', 3); c.style.transformOrigin = `${JACK[0]}px ${JACK[1]}px`; return c; });
  const a = type(r, 'h', 'And yes,', { top: 330, fontSize: 124 }, { from: 2, to: 1e9 });
  const b = type(r, 'h', 'a headphone jack.', { top: 470, fontSize: 112 }, { from: 23, gap: 2, len: 9 });
  const c = type(r, 's', '3.5 mm, with its own 130 dB audio chip', { top: 1500, fontSize: 46 }, { from: 26, gap: 0.5, len: 7 });
  return async (f) => {
    [a, b, c].forEach((x) => x.go(f));
    rings.forEach((q, i) => { const u = out(f, 24 + i * 3, 46 + i * 3, 2); q.style.opacity = f < 24 + i * 3 ? 0 : (1 - u) * 0.8; q.style.transform = `scale(${mix(0.9, 7 + i, u)})`; });
    await s.go(f, { zoom: f < 24 ? 1 : mix(1.05, 1, out(f, 24, 36)) });
  };
});

scene(960, 1008, (r) => { // eight facts, one per half beat
  const cards = [['120<small>Hz</small>', 'LTPO display', 'reveal', 66], ['3000<small>nits</small>', 'peak brightness', null], ['IP68', 'water and dust', 'edge', 90], ['Wi-Fi 7', 'and 5G', null],
    ['196<small>g</small>', 'aluminium body', 'trio', 40], ['16<small>GB</small>', 'memory, up to 512 GB storage', null], ['32<small>MP</small>', 'front camera', 'lenses', 10], ['7<small>years</small>', 'of security updates', null]];
  const views = cards.map(([big, small, name], i) => {
    const v = el(r, 'scene', '', { background: name ? '#000' : i % 4 === 1 ? '#f5f5f7' : '#2f55d4', color: i % 4 === 1 ? '#0a0b12' : '#fff' });
    v.s = name && shot(v, name);
    if (name) el(v, 'scene', '', { background: 'rgba(0,0,0,.45)' });
    v.n = el(v, 'l num', big, { top: 770, fontSize: big.length > 22 ? 270 : 300 });
    el(v, 'l s', small, { top: 1080, fontSize: 52, color: 'inherit', opacity: '0.85' });
    return v;
  });
  return async (f) => {
    const k = Math.min(7, Math.floor(f / 6)), u = (f % 6) / 6;
    views.forEach((v, i) => { v.style.display = i === k ? '' : 'none'; });
    views[k].n.style.transform = `scale(${mix(1.12, 1, out(u, 0, 0.8))})`;
    if (views[k].s) await views[k].s.go(cards[k][3] + (f % 6), { zoom: 1.15 });
  };
});

scene(1008, 1104, (r) => {
  haze(r, 540, 960, 1000, 1500, 'rgba(50, 70, 170, 0.22)');
  const g = el(r, 'grid');
  const T = (c, rows, big, small, bg = '', extra = '') => { const t = el(g, 'tile', `${extra}<b>${big}</b><span>${small}</span>`, { gridColumn: `span ${c}`, gridRow: `span ${rows}` }); if (bg) t.style.background = bg; return t; };
  const pic = (n, css) => `<img src="/shots/${n}.webp" style="${css}"><div class="scene" style="background:linear-gradient(180deg,transparent 30%,#101219 72%)"></div>`;
  const tiles = [
    T(6, 2, '<span style="font:inherit;color:#fff;letter-spacing:inherit">Snapdragon 8 Elite</span>', '12 or 16 GB LPDDR5X, 256 or 512 GB UFS 4.1', 'linear-gradient(150deg, #20307c, #11152c 70%)'),
    T(3, 3, '6.1″', 'LTPO AMOLED, 1–120 Hz, 3000 nits peak', '', pic('front-midnight', 'width:330px;right:-22px;top:40px')),
    T(3, 3, '3 × 50<small>MP</small>', 'Main, ultrawide and 3.5× periscope', '', pic('macro_camera-midnight', 'height:100%;left:50%;top:-22%;transform:translateX(-50%)')),
    T(2, 2, '6000<small></small>', 'mAh, silicon-carbon', 'linear-gradient(160deg, #4a2413, #17100d)'),
    T(2, 2, '65<small>W</small>', 'USB-C, 15&nbsp;W Qi2 wireless'),
    T(2, 2, '196<small>g</small>', '10.3 mm, flat on both sides'),
    T(6, 2, 'OpenTitan', 'Open-source security chip, post-quantum encrypted backups', 'linear-gradient(150deg, #0f4634, #0d1714 70%)'),
    T(2, 2, 'IP68', 'Water and dust resistant'),
    T(2, 2, '3.5<small>mm</small>', 'Jack and stereo speakers'),
    T(2, 2, '7<small>years</small>', 'of security updates'),
  ];
  return async (f) => {
    tiles.forEach((t, i) => { const u = out(f, i * 1.5 - 5, i * 1.5 + 11); t.style.opacity = u; t.style.transform = `translateY(${(1 - u) * 130}px) scale(${mix(0.92, 1, u)})`; });
    g.style.transform = `scale(${mix(1, 1.02, f / 96) * mix(1, 0.86, ease(f, 88, 96))})`; g.style.opacity = 1 - ease(f, 89, 96);
  };
});

scene(1104, 1152, (r) => {
  haze(r, 540, 960, 1100, 1700, 'rgba(60, 80, 140, 0.28)');
  const s = shot(r, 'layout', { bloom: 0.14 });
  const t = type(r, 'h', 'Every part earns its place.', { top: 1715, fontSize: 62 }, { from: 14 });
  return async (f) => { t.go(f); await s.go(f, { y: -50 }); };
});

scene(1152, 1224, (r) => {
  const hz = haze(r, 540, 960, 1000, 1500, BLUE);
  const s = shot(r, 'assemble');
  return async (f) => { hz.style.opacity = mix(0.4, 1, f / 72); await s.go(f, { zoom: mix(1, 1.03, ease(f, 60, 72)) }); };
});

scene(1224, 1296, (r) => {
  haze(r, 540, 1050, 1200, 1500, 'rgba(64, 80, 170, 0.36)');
  const a = type(r, 'h', 'All flagship.', { top: 190, fontSize: 140 }, { from: 3 });
  const b = type(r, 'h', 'No bump.', { top: 336, fontSize: 140, color: '#9fb6ff' }, { from: 24 });
  const s = shot(r, 'trio');
  const flash = el(r, 'scene', '', { background: '#dfe8ff' });
  return async (f) => { a.go(f); b.go(f); flash.style.opacity = f < 7 ? 0.7 * (1 - out(f, 0, 7, 2)) : 0; await s.go(f, { y: 130, zoom: mix(1.05, 1, out(f, 0, 12)) }); };
});

scene(1296, 1440, (r) => {
  const a = type(r, 'h', '<span class="silver">Talo</span>', { top: 790, fontSize: 210 }, { from: 0, len: 22, rise: 0 });
  const b = type(r, 's', 'Build it for $499', { top: 1046, fontSize: 64, color: '#e6e8ee' }, { from: 14 });
  const c = type(r, '', 'Estimated cost to make one phone at 500,000 a year:\nparts, assembly, testing, licences and packaging. Not a retail price.\nDesign concept. Images and interface are simulated.\nTalo and tOS are working names.', {}, { from: 22, gap: 0 });
  c.className = 'fine';
  const k = el(r, 'scene', '', { background: '#000' });
  return async (f) => { [a, b, c].forEach((x) => x.go(f)); k.style.opacity = ease(f, 128, 142); };
});

for (const s of scenes) { s.root = el(stage, 'scene', '', { display: 'none' }); s.go = s.build(s.root); }

let last = null;
window.film = async (F) => {
  const s = scenes.find((q) => F >= q.a && F < q.b);
  if (last && last !== s) last.root.style.display = 'none';
  s.root.style.display = ''; last = s;
  await s.go(F - s.a, F);
};
window.ready = Promise.all([document.fonts.load('600 40px Inter'), document.fonts.load('470 40px Inter')]).then(() => Promise.all([...document.images].map((i) => i.decode()))).then(() => true);
window.LENGTH = LENGTH;
if (new URLSearchParams(location.search).has('play')) { // quick look in a browser
  const t0 = performance.now(); const loop = async () => { await film(Math.floor((performance.now() - t0) / 1000 * 24) % LENGTH); requestAnimationFrame(loop); }; loop();
}
