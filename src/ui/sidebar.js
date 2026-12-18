// Left panel: searchable, collapsible part tree grouped by category, with visibility toggles.
import { PARTS } from '../data/parts.js';
import { CATEGORIES } from '../data/phone.js';
import { comments } from './store.js';
import { esc, money, grams } from './format.js';

export function initSidebar(viewer) {
  const tree = document.getElementById('part-tree');
  const search = document.getElementById('search');
  const foot = document.getElementById('side-foot');
  const collapsed = new Set();

  const matches = (p, q) => {
    if (!q) return true;
    const hay = [p.name, p.summary, p.cat, ...(p.suppliers || []), ...(p.specs || []).flat(), ...(p.notes || [])].join(' ').toLowerCase();
    return q.split(/\s+/).every((w) => hay.includes(w));
  };

  function render() {
    const q = search.value.trim().toLowerCase();
    const html = [];
    for (const [cat, meta] of Object.entries(CATEGORIES)) {
      const parts = PARTS.filter((p) => p.cat === cat && matches(p, q));
      if (!parts.length) continue;
      const catOn = !viewer.hiddenCats.has(cat);
      html.push(`<div class="cat ${collapsed.has(cat) && !q ? 'collapsed' : ''}" data-cat="${cat}" style="--c:${meta.color}">
        <div class="cat-head"><span class="caret">▾</span><span class="dot"></span>${esc(meta.label)}
          <span class="count">${parts.length}</span>
          <button class="eye ${catOn ? '' : 'off'}" data-cat-eye="${cat}" title="Show/hide category">${catOn ? 'show' : 'hide'}</button></div>
        <div class="cat-body">`);
      for (const p of parts) {
        const on = !viewer.hiddenParts.has(p.id);
        const n = comments.count(p.id);
        html.push(`<div class="row ${viewer.selected === p.id ? 'active' : ''}" data-id="${p.id}" style="--c:${meta.color}">
          <span class="name" title="${esc(p.name)}">${esc(p.name)}</span>
          ${n ? `<span class="cmt" title="${n} open comment(s)">💬${n}</span>` : ''}
          <span class="badge ${p.status}">${p.status}</span>
          <button class="eye ${on ? '' : 'off'}" data-eye="${p.id}" title="Show/hide part">${on ? '◉' : '○'}</button>
        </div>`);
      }
      html.push('</div></div>');
    }
    tree.innerHTML = html.join('') || '<div class="empty" style="padding:12px">No parts match.</div>';
    renderFoot();
  }

  function renderFoot() {
    const cost = PARTS.reduce((a, p) => a + (p.cost || 0), 0);
    const mass = PARTS.reduce((a, p) => a + (p.mass || 0), 0);
    foot.innerHTML = `
      <div class="kpi"><div class="k">Parts</div><div class="v">${PARTS.length}</div></div>
      <div class="kpi"><div class="k">BOM est.</div><div class="v">${money(cost, 0)}</div></div>
      <div class="kpi"><div class="k">Mass est.</div><div class="v">${grams(mass)}</div></div>`;
  }

  tree.addEventListener('click', (e) => {
    const eye = e.target.closest('[data-eye]');
    if (eye) { const id = eye.dataset.eye; viewer.setPartVisible(id, viewer.hiddenParts.has(id)); render(); return; }
    const ceye = e.target.closest('[data-cat-eye]');
    if (ceye) { const c = ceye.dataset.catEye; viewer.setCategoryVisible(c, viewer.hiddenCats.has(c)); render(); return; }
    const head = e.target.closest('.cat-head');
    if (head) { const c = head.parentElement.dataset.cat; collapsed.has(c) ? collapsed.delete(c) : collapsed.add(c); render(); return; }
    const row = e.target.closest('.row');
    if (row) viewer.select(row.dataset.id === viewer.selected ? null : row.dataset.id);
  });
  tree.addEventListener('dblclick', (e) => {
    const row = e.target.closest('.row');
    if (row) { viewer.select(row.dataset.id); viewer.focus(row.dataset.id); }
  });
  search.addEventListener('input', render);

  viewer.addEventListener('select', () => {
    render();
    const el = tree.querySelector('.row.active');
    el?.scrollIntoView({ block: 'nearest' });
  });
  viewer.addEventListener('hover', (e) => {
    tree.querySelectorAll('.row.hover3d').forEach((r) => r.classList.remove('hover3d'));
    if (e.detail) tree.querySelector(`.row[data-id="${e.detail}"]`)?.classList.add('hover3d');
  });
  comments.addEventListener('change', render);

  render();
  return { render };
}
