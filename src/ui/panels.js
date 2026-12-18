// Overlay panels: spec sheet, bill of materials, decision log.
import { PARTS } from '../data/parts.js';
import { PHONE, SPEC_SHEET, CATEGORIES, DECISIONS } from '../data/phone.js';
import { esc, money, grams } from './format.js';
import { comments } from './store.js';

export function renderSpec(el) {
  el.innerHTML = `
    <h1>${esc(PHONE.codename)} — spec sheet</h1>
    <p class="lead">${esc(PHONE.tagline)} Target price ${esc(PHONE.targetPrice)}.</p>
    <table class="spec-table">${SPEC_SHEET.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table>`;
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
    el.innerHTML = `
      <h1>Bill of materials</h1>
      <p class="lead">Estimated per-unit costs for the 12 GB / 256 GB SKU at ~500k units/year. Excludes assembly/test (~$18), packaging (~$4), royalties (~$12) and logistics.
        Typical retail ≈ 1.8–2.1× BOM → supports the ${esc(PHONE.targetPrice.split('·')[0].trim())} price point.</p>
      <div class="bom-tools">
        <select id="bom-filter"><option value="">All systems</option>${Object.entries(CATEGORIES).map(([k, v]) => `<option value="${k}" ${k === filter ? 'selected' : ''}>${esc(v.label)}</option>`).join('')}</select>
        <button class="btn" id="bom-csv">Download CSV</button>
        <span class="muted">${rows.length} parts · click a row to inspect it in 3D</span>
      </div>
      <table class="bom"><thead><tr>${cols.map(([k, l, n]) => `<th class="${n ? 'num' : ''}" data-k="${k}">${l}${sortKey === k ? (dir > 0 ? ' ↑' : ' ↓') : ''}</th>`).join('')}</tr></thead>
      <tbody>${rows.map((p) => `<tr data-id="${p.id}">
        <td>${esc(p.name)}${comments.count(p.id) ? ` <span class="muted">💬${comments.count(p.id)}</span>` : ''}</td>
        <td><span class="dot" style="--c:${CATEGORIES[p.cat].color};display:inline-block;margin-right:6px"></span>${esc(CATEGORIES[p.cat].label)}</td>
        <td><span class="badge ${p.status}">${p.status}</span></td>
        <td class="muted">${esc(p.suppliers?.[0] || '—')}</td>
        <td class="num">${p.cost ? p.cost.toFixed(2) : '—'}</td>
        <td class="num">${p.mass ? p.mass.toFixed(1) : '—'}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td colspan="4">Total</td><td class="num">${money(cost)}</td><td class="num">${grams(mass)}</td></tr></tfoot></table>`;
  };
  el.addEventListener('click', (e) => {
    const th = e.target.closest('th[data-k]');
    if (th) { const k = th.dataset.k; dir = sortKey === k ? -dir : 1; sortKey = k; draw(); return; }
    const tr = e.target.closest('tbody tr');
    if (tr) onSelect(tr.dataset.id);
    if (e.target.id === 'bom-csv') {
      const lines = [['id', 'name', 'system', 'status', 'supplier', 'cost_usd', 'mass_g'].join(',')];
      PARTS.forEach((p) => lines.push([p.id, p.name, CATEGORIES[p.cat].label, p.status, p.suppliers?.[0] || '', p.cost || 0, p.mass || 0].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')));
      download('kestrel-bom.csv', lines.join('\n'), 'text/csv');
    }
  });
  el.addEventListener('change', (e) => { if (e.target.id === 'bom-filter') { filter = e.target.value; draw(); } });
  comments.addEventListener('change', draw);
  draw();
}

export function renderDecisions(el) {
  const card = (d) => `<div class="decision">
      <div class="head"><span class="id">${d.id}</span><span class="badge ${d.status === 'open' ? 'open' : 'selected'}">${d.status}</span></div>
      <h4>${esc(d.title)}</h4><p>${esc(d.detail)}</p>
      <div class="muted" style="font-size:11px">💬 ${comments.count('decision:' + d.id)} open comment(s) ·
        <button class="linkish" data-comment="${d.id}">Comment</button></div></div>`;
  const draw = () => {
    el.innerHTML = `
      <h1>Decision log</h1>
      <p class="lead">What has been agreed, and what still needs a call. Open items carry a recommendation; comment to push back or decide.</p>
      <h3 class="muted" style="margin:0 0 10px">Open</h3>
      <div class="decisions">${DECISIONS.filter((d) => d.status === 'open').map(card).join('')}</div>
      <h3 class="muted" style="margin:24px 0 10px">Decided</h3>
      <div class="decisions">${DECISIONS.filter((d) => d.status !== 'open').map(card).join('')}</div>`;
  };
  el.addEventListener('click', (e) => {
    const id = e.target.dataset.comment;
    if (!id) return;
    const text = prompt(`Comment on ${id}:`);
    if (text?.trim()) comments.add('decision:' + id, text.trim(), comments.author || 'Anonymous');
  });
  comments.addEventListener('change', draw);
  draw();
}

export function download(name, content, type = 'application/json') {
  const a = document.createElement('a');
  a.href = typeof content === 'string' && content.startsWith('data:') ? content : URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
