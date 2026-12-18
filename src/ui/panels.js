// Overlay panels: spec sheet, bill of materials, decision log.
import { PARTS } from '../data/parts.js';
import { PHONE, SPEC_SHEET, CATEGORIES, DECISIONS } from '../data/phone.js';
import { esc, money, grams, when } from './format.js';
import { comments } from './store.js';

export function renderSpec(el) {
  el.innerHTML = `<div class="doc">
    <h1>${esc(PHONE.codename)} — Tech Specs</h1>
    <p class="lead">${esc(PHONE.tagline)} Target price ${esc(PHONE.targetPrice)}.</p>
    <table class="spec-table">${SPEC_SHEET.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table></div>`;
}

export function renderBom(el, onSelect) {
  let sortKey = 'cat', dir = 1, filter = '';
  const cols = [
    ['name', 'Part'], ['cat', 'System'], ['status', 'Status'], ['suppliers', 'Primary supplier'], ['cost', 'Cost (USD)', true], ['mass', 'Mass (g)', true],
  ];
  const draw = () => {
    const catOrder = Object.keys(CATEGORIES);
    const rows = PARTS.filter((p) => !filter || p.cat === filter).slice().sort((a, b) => {
      let x = a[sortKey], y = b[sortKey];
      if (sortKey === 'cat') { x = catOrder.indexOf(x); y = catOrder.indexOf(y); }
      if (sortKey === 'suppliers') { x = a.suppliers?.[0] || ''; y = b.suppliers?.[0] || ''; }
      return (x > y ? 1 : x < y ? -1 : 0) * dir;
    });
    const cost = rows.reduce((a, p) => a + (p.cost || 0), 0);
    const mass = rows.reduce((a, p) => a + (p.mass || 0), 0);
    el.innerHTML = `<div class="doc">
      <h1>Parts</h1>
      <p class="lead">Estimated per-unit costs for the 12 GB / 256 GB SKU at ~500k units/year. Excludes assembly/test (~$18), packaging (~$4), royalties (~$12) and logistics.
        Typical retail ≈ 1.8–2.1× BOM → supports the ${esc(PHONE.targetPrice.split('·')[0].trim())} price point.</p>
      <div class="bom-tools">
        <select id="bom-filter"><option value="">All systems</option>${Object.entries(CATEGORIES).map(([k, v]) => `<option value="${k}" ${k === filter ? 'selected' : ''}>${esc(v.label)}</option>`).join('')}</select>
        <button class="btn" id="bom-csv">${framed ? 'Copy CSV' : 'Download CSV'}</button>
        <span class="muted">${rows.length} parts · click a row to inspect it in 3D</span>
      </div>
      <div class="card"><table class="bom"><thead><tr>${cols.map(([k, l, n]) => `<th class="${n ? 'num' : ''}" data-k="${k}">${l}${sortKey === k ? (dir > 0 ? ' ↑' : ' ↓') : ''}</th>`).join('')}</tr></thead>
      <tbody>${rows.map((p) => `<tr data-id="${p.id}">
        <td>${esc(p.name)}${!comments.shared && comments.count(p.id) ? ` <span class="muted">💬${comments.count(p.id)}</span>` : ''}</td>
        <td><span class="dot" style="--c:${CATEGORIES[p.cat].color};display:inline-block;margin-right:6px"></span>${esc(CATEGORIES[p.cat].label)}</td>
        <td><span class="badge ${p.status}">${p.status}</span></td>
        <td class="muted">${esc(p.suppliers?.[0] || '—')}</td>
        <td class="num">${p.cost ? p.cost.toFixed(2) : '—'}</td>
        <td class="num">${p.mass ? p.mass.toFixed(1) : '—'}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td colspan="4">Total</td><td class="num">${money(cost)}</td><td class="num">${grams(mass)}</td></tr></tfoot></table></div></div>`;
  };
  el.addEventListener('click', (e) => {
    const th = e.target.closest('th[data-k]');
    if (th) { const k = th.dataset.k; dir = sortKey === k ? -dir : 1; sortKey = k; draw(); return; }
    const tr = e.target.closest('tbody tr');
    if (tr) onSelect(tr.dataset.id);
    if (e.target.id === 'bom-csv') {
      const lines = [['id', 'name', 'system', 'status', 'supplier', 'cost_usd', 'mass_g'].join(',')];
      PARTS.forEach((p) => lines.push([p.id, p.name, CATEGORIES[p.cat].label, p.status, p.suppliers?.[0] || '', p.cost || 0, p.mass || 0].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')));
      download('talo-bom.csv', lines.join('\n'), 'text/csv');
    }
  });
  el.addEventListener('change', (e) => { if (e.target.id === 'bom-filter') { filter = e.target.value; draw(); } });
  comments.addEventListener('change', draw);
  draw();
}

export function renderDecisions(el) {
  const open = new Set(); // decision ids whose comment form is expanded
  const card = (d) => {
    const list = comments.shared ? [] : comments.list('decision:' + d.id);
    return `<div class="decision" data-anchor="decision:${d.id}">
      <div class="head"><span class="id">${d.id}</span><span class="badge ${d.status === 'open' ? 'open' : 'selected'}">${d.status}</span></div>
      <h4>${esc(d.title)}</h4><p>${esc(d.detail)}</p>
      ${list.map((c) => `<div class="comment"><div class="meta"><b>${esc(c.author)}</b><span>${when(c.ts)}</span></div><div class="body">${esc(c.text)}</div></div>`).join('')}
      ${comments.shared
        ? `<div><button class="linkish" data-compose="decision:${d.id}">Comment</button></div>`
        : open.has(d.id)
        ? `<form class="comment-form" data-decision="${d.id}"><textarea name="text" placeholder="Comment on ${d.id}…" required></textarea>
            <div class="row2"><input name="author" placeholder="Your name" value="${esc(comments.author)}" />
            <button class="btn primary" type="submit">Comment</button></div></form>`
        : `<div><button class="linkish" data-comment="${d.id}">Add comment</button></div>`}
    </div>`;
  };
  const draw = () => {
    const openItems = DECISIONS.filter((d) => d.status === 'open');
    el.innerHTML = `
      <div class="doc">
      <h1>Decisions</h1>
      <p class="lead">What has been agreed, and what still needs a call. Open items carry a recommendation; comment to push back or decide.</p>
      <h3 class="sec">Open</h3>
      ${openItems.length ? `<div class="decisions">${openItems.map(card).join('')}</div>` : '<p class="empty">No open decisions — everything below is locked.</p>'}
      <h3 class="sec">Decided</h3>
      <div class="decisions">${DECISIONS.filter((d) => d.status !== 'open').map(card).join('')}</div></div>`;
  };
  el.addEventListener('click', (e) => {
    const comp = e.target.closest('[data-compose]');
    if (comp && comments.shared) { comments.shared.compose(comp.dataset.compose, comp); return; }
    const id = e.target.dataset.comment;
    if (!id) return;
    open.add(id);
    draw();
    el.querySelector(`form[data-decision="${id}"] textarea`)?.focus();
  });
  el.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target, id = f.dataset.decision, text = f.text.value.trim();
    if (!text) return;
    const author = f.author.value.trim() || 'Anonymous';
    comments.author = author;
    open.delete(id);
    comments.add('decision:' + id, text, author);
  });
  comments.addEventListener('change', draw);
  draw();
}

/** True when running inside a sandboxed host frame (e.g. a shared claude.ai link), where downloads are blocked. */
export const framed = (() => { try { return window.self !== window.top; } catch { return true; } })();

export function download(name, content, type = 'application/json') {
  if (framed) {
    // Downloads are blocked in the hosted viewer: copy text to the clipboard instead.
    if (typeof content === 'string' && !content.startsWith('data:')) {
      navigator.clipboard.writeText(content).then(
        () => toast(`${name} copied to clipboard`),
        () => toast('Saving files is blocked here — run the app locally to download'),
      );
    } else toast('Saving images is not available in the hosted viewer');
    return;
  }
  const a = document.createElement('a');
  a.href = typeof content === 'string' && content.startsWith('data:') ? content : URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

let toastTimer;
export function toast(msg) {
  let t = document.getElementById('toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
}
