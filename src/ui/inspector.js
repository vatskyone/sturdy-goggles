// Right panel: project overview (nothing selected) or full part details + comments.
import { PARTS, partById } from '../data/parts.js';
import { PHONE, CATEGORIES, DECISIONS } from '../data/phone.js';
import { comments } from './store.js';
import { esc, money, grams, mm, when } from './format.js';

export function initInspector(viewer, { openTab }) {
  const el = document.getElementById('inspector');

  const commentBlock = (target, title = 'Comments') => {
    if (comments.shared) {
      return `<section data-anchor="${target === '_project' ? '_project' : 'part:' + target}"><h3>${title}</h3>
        <p class="muted shared-note">Comments are shared with everyone who can open this page. Use the comment button in the
        claude.ai toolbar to see every thread; in comment mode, click any part in 3D to pin a comment on it.</p>
        <button class="btn primary" data-compose="${target === '_project' ? '_project' : 'part:' + target}">Comment on ${target === '_project' ? 'the project' : 'this part'}</button></section>`;
    }
    const list = comments.list(target);
    const items = list.length
      ? list.map((c) => `<div class="comment ${c.resolved ? 'resolved' : ''}">
          <div class="meta"><b>${esc(c.author)}</b><span>${when(c.ts)}</span><span class="sp"></span>
            <button class="linkish" data-resolve="${c.id}">${c.resolved ? 'Reopen' : 'Resolve'}</button>
            <button class="linkish" data-delete="${c.id}">Delete</button></div>
          <div class="body">${esc(c.text)}</div></div>`).join('')
      : '<div class="empty">No comments yet. Add a question, idea or review note.</div>';
    return `<section><h3>${title} (${list.length})</h3>
      <div class="comments" data-target="${target}">${items}
        <form class="comment-form">
          <textarea name="text" placeholder="Write a comment… (Ctrl+Enter to post)" required></textarea>
          <div class="row2"><input name="author" placeholder="Your name" value="${esc(comments.author)}" />
          <button class="btn primary" type="submit">Comment</button></div>
        </form></div></section>`;
  };

  function overview() {
    const cost = PARTS.reduce((a, p) => a + (p.cost || 0), 0);
    const mass = PARTS.reduce((a, p) => a + (p.mass || 0), 0);
    const open = DECISIONS.filter((d) => d.status === 'open').length;
    const byCat = Object.entries(CATEGORIES)
      .map(([k, v]) => ({ k, label: v.label, cost: PARTS.filter((p) => p.cat === k).reduce((a, p) => a + (p.cost || 0), 0) }))
      .filter((r) => r.cost > 0)
      .sort((a, b) => b.cost - a.cost);
    const max = byCat[0]?.cost || 1;
    const bars = byCat.map((r) => `<div class="bar-row" title="${esc(r.label)}: ${money(r.cost)} (${((r.cost / cost) * 100).toFixed(1)}% of BOM)">
        <span class="lab">${esc(r.label)}</span>
        <span class="track"><span class="fill" style="width:${(r.cost / max) * 100}%"></span></span>
        <span class="num">${money(r.cost, 0)}</span></div>`).join('');
    const openParts = PARTS.filter((p) => p.status !== 'selected');
    return `<div class="insp">
      <div>
        <div class="chips"><span class="chip">Project overview</span><span class="chip">${esc(PHONE.version)}</span></div>
        <h2 style="margin-top:10px">${esc(PHONE.codename)}</h2>
        <p class="summary">${esc(PHONE.tagline)}</p>
      </div>
      <div class="metrics">
        <div class="metric"><div class="k">BOM est.</div><div class="v">${money(cost, 0)}</div><div class="s">${esc(PHONE.targetPrice.split('·')[0])}</div></div>
        <div class="metric"><div class="k">Mass est.</div><div class="v">${grams(mass)}</div><div class="s">target < 200 g</div></div>
        <div class="metric"><div class="k">Open items</div><div class="v">${open}</div><div class="s">decisions</div></div>
      </div>
      <section><h3>BOM cost by system</h3><div class="bars">${bars}</div>
        <p class="muted" style="margin:8px 0 0;font-size:11px">Estimated unit costs at volume — for budgeting, not quotes.
        <button class="linkish" data-tab="bom">Open full BOM</button></p></section>
      <section><h3>Not yet locked (${openParts.length})</h3>
        <ul class="plain">${openParts.map((p) => `<li><button class="chip" data-select="${p.id}"><span class="badge ${p.status}">${p.status}</span>${esc(p.name)}</button></li>`).join('')}</ul></section>
      <section><h3>How to use</h3><ul class="notes">
        <li>Click a part in 3D or in the list. Double-click to fly to it.</li>
        <li><b>E</b> explode · <b>N</b> see inside · <b>X</b> x-ray · <b>L</b> labels · <b>S</b> section · <b>F</b> focus · <b>I</b> isolate · <b>R</b> reset · <b>Esc</b> clear · <b>1–8</b> views</li>
        <li>${comments.shared ? 'Comments are shared: they live on this page for everyone who can open it.' : 'Comments are saved in this browser. Use <i>Export comments</i> to share or commit them.'}</li>
      </ul></section>
      ${commentBlock('_project', 'Project discussion')}
    </div>`;
  }

  function partView(id) {
    const p = partById[id];
    const cat = CATEGORIES[p.cat];
    const size = viewer.partSize(id);
    const children = PARTS.filter((c) => c.mount === id);
    const mount = p.mount ? partById[p.mount] : null;
    return `<div class="insp">
      <div>
        <div class="chips">
          <span class="chip"><span class="dot" style="--c:${cat.color}"></span>${esc(cat.label)}</span>
          <span class="badge ${p.status}">${p.status}</span>
        </div>
        <h2 style="margin-top:10px">${esc(p.name)}</h2>
        <p class="summary">${esc(p.summary)}</p>
      </div>
      <div class="actions">
        <button class="btn" data-act="inside">${viewer.inside ? 'Close casing' : 'See inside'}</button>
        <button class="btn" data-act="focus">Focus</button>
        <button class="btn" data-act="isolate">${viewer.isolated ? 'Show all' : 'Isolate'}</button>
        <button class="btn" data-act="hide">Hide</button>
        <button class="btn ghost" data-act="clear">Close</button>
      </div>
      <div class="metrics">
        <div class="metric"><div class="k">Cost</div><div class="v">${money(p.cost)}</div><div class="s">${p.cost ? 'est. unit' : 'in parent'}</div></div>
        <div class="metric"><div class="k">Mass</div><div class="v">${grams(p.mass)}</div><div class="s">est.</div></div>
        <div class="metric"><div class="k">Envelope</div><div class="v" style="font-size:12px">${mm(size.x)} × ${mm(size.y)} × ${mm(size.z)}</div><div class="s">mm (W×H×T)</div></div>
      </div>
      ${p.specs?.length ? `<section><h3>Specifications</h3><table class="kv">${p.specs.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table></section>` : ''}
      ${p.notes?.length ? `<section><h3>Engineering notes</h3><ul class="notes">${p.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul></section>` : ''}
      ${p.suppliers?.length ? `<section><h3>Suppliers / candidates</h3><ul class="plain">${p.suppliers.map((s) => `<li class="chip">${esc(s)}</li>`).join('')}</ul></section>` : ''}
      ${mount || children.length ? `<section><h3>Assembly</h3><ul class="notes">
        ${mount ? `<li>Mounted on <button class="linkish" data-select="${mount.id}">${esc(mount.name)}</button></li>` : ''}
        ${children.map((c) => `<li>Carries <button class="linkish" data-select="${c.id}">${esc(c.name)}</button></li>`).join('')}
      </ul></section>` : ''}
      ${commentBlock(id)}
    </div>`;
  }

  function render() {
    const id = viewer.selected;
    const scroll = el.scrollTop;
    el.innerHTML = id ? partView(id) : overview();
    el.scrollTop = scroll;
  }

  el.addEventListener('click', (e) => {
    const t = e.target;
    const sel = t.closest('[data-select]');
    if (sel) { viewer.select(sel.dataset.select); return; }
    const tab = t.closest('[data-tab]');
    if (tab) { openTab(tab.dataset.tab); return; }
    const act = t.closest('[data-act]')?.dataset.act;
    const id = viewer.selected;
    if (act === 'focus') viewer.focus(id);
    if (act === 'inside') { viewer.setInside(!viewer.inside); if (viewer.inside) viewer.focus(id); }
    if (act === 'isolate') {
      if (viewer.isolated) viewer.isolate(null);
      else viewer.isolate([id, ...PARTS.filter((p) => p.mount === id).map((p) => p.id)]);
      render();
    }
    if (act === 'hide') { viewer.setPartVisible(id, false); viewer.select(null); }
    if (act === 'clear') viewer.select(null);
    const comp = t.closest('[data-compose]');
    if (comp && comments.shared) { comments.shared.compose(comp.dataset.compose, comp); return; }
    const box = t.closest('.comments');
    if (box) {
      const target = box.dataset.target;
      if (t.dataset.resolve) comments.toggleResolved(target, t.dataset.resolve);
      if (t.dataset.delete) {
        // two-step delete (no confirm() dialogs: they are blocked in the hosted viewer)
        if (t.dataset.armed) comments.remove(target, t.dataset.delete);
        else { t.dataset.armed = '1'; t.textContent = 'Confirm delete'; setTimeout(() => { if (t.isConnected) { delete t.dataset.armed; t.textContent = 'Delete'; } }, 3000); }
      }
    }
  });
  el.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    const text = f.text.value.trim();
    if (!text) return;
    const author = f.author.value.trim() || 'Anonymous';
    comments.author = author;
    comments.add(f.closest('.comments').dataset.target, text, author);
  });
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && e.target.name === 'text') e.target.form.requestSubmit();
  });

  viewer.addEventListener('select', render);
  viewer.addEventListener('isolate', render);
  viewer.addEventListener('inside', render);
  comments.addEventListener('change', render);
  render();
  return { render };
}
