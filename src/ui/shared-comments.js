// Shared comments on the hosted (claude.ai) viewer.
//
// When the page runs as a claude.ai artifact with the `comments` capability, threads live in the
// artifact's shared comment store and the claude.ai shell draws every pin, card and list. This
// module only names the spots and says where their pins go:
//   part:<id>       a hardware part (pinned on the part in 3D)
//   decision:<id>   a decision-log card
//   _project        the project as a whole (inspector overview)
// Anywhere else (local dev, public-link visitors) `claude.use` is missing or resolves null, and the
// localStorage comment store in store.js stays in charge.
import { partById } from '../data/parts.js';
import { DECISIONS } from '../data/phone.js';
import { comments } from './store.js';

const decisionById = Object.fromEntries(DECISIONS.map((d) => [d.id, d]));

/** Human label + longer detail for an anchor name (shown as the thread's location, and to Claude). */
export function describeAnchor(anchor) {
  if (anchor === '_project') return { label: 'Talo — whole project' };
  const [kind, id] = anchor.split(':');
  if (kind === 'part' && partById[id]) return { label: `Part: ${partById[id].name}`.slice(0, 120), detail: partById[id].summary?.slice(0, 500) };
  if (kind === 'decision' && decisionById[id]) return { label: `${id}: ${decisionById[id].title}`.slice(0, 120), detail: decisionById[id].detail?.slice(0, 500) };
  return { label: anchor.slice(0, 120) };
}

export async function initSharedComments(viewer, { openTab, activeTab }) {
  let ca = null;
  try { ca = await window.claude?.use?.('comments'); } catch { ca = null; }
  if (!ca) return; // not hosted, or this viewer cannot comment through the page: keep local comments

  let anchors = null; // CustomAnchors handle, when the shell lets the page place pins itself
  let threads = [];
  let lastPlaced = '';

  // Where each spot is on the page right now (null = not on screen).
  const spotPoint = (anchor) => {
    const [kind, id] = anchor.split(':');
    if (kind === 'part') {
      if (activeTab() !== 'viewer') {
        // pin onto the inspector when it shows this part, else nowhere
        const el = viewer.selected === id && document.querySelector('#inspector [data-anchor]');
        return el ? elementPoint(el) : null;
      }
      return viewer.partScreenPoint(id);
    }
    if (kind === 'decision') {
      if (activeTab() !== 'decisions') return null;
      const el = document.querySelector(`[data-anchor="${CSS.escape(anchor)}"]`);
      return el ? elementPoint(el) : null;
    }
    if (anchor === '_project') {
      const el = !viewer.selected && document.querySelector('#inspector [data-anchor="_project"]');
      return el ? elementPoint(el) : null;
    }
    return null; // anchors this page does not recognise stay in the shell's list
  };
  const elementPoint = (el) => {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    return { x: r.right + window.scrollX - 14, y: r.top + window.scrollY + 14 };
  };

  const place = (force = false) => {
    if (!anchors) return;
    const map = {};
    for (const t of threads) map[t.id] = spotPoint(t.anchor);
    const key = JSON.stringify(map);
    if (!force && key === lastPlaced) return;
    lastPlaced = key;
    try { anchors.placed(map); } catch { /* shell gone */ }
  };
  // pins follow the orbiting / exploding model
  const tick = () => { if (threads.length) place(); requestAnimationFrame(tick); };

  const compose = async (anchor, at) => {
    const opts = describeAnchor(anchor);
    try {
      if (anchors) return (await anchors.compose(anchor, at, opts)).opened;
      if (at instanceof Element) return (await ca.openComposer({ element: at })).opened;
    } catch (err) {
      if (err?.code === 'unavailable' || err?.code === 'not_granted') comments.setShared(null);
    }
    return false;
  };

  const reveal = (id) => {
    const t = threads.find((x) => x.id === id);
    if (!t) return;
    const [kind, ref] = t.anchor.split(':');
    if (kind === 'part' && partById[ref]) { openTab('viewer'); viewer.select(ref); viewer.focus(ref); }
    else if (kind === 'decision') { openTab('decisions'); document.querySelector(`[data-anchor="${CSS.escape(t.anchor)}"]`)?.scrollIntoView({ block: 'center' }); }
    else if (t.anchor === '_project') { openTab('viewer'); viewer.select(null); }
    setTimeout(() => place(true), 650);
  };

  // In the shell's comment mode, clicks pick a spot instead of acting.
  const onCommentClick = (e) => {
    if (!viewer.commentMode) return;
    if (e.target.closest('#viewport')) return; // 3D picks arrive through 'commentpick'
    const spot = e.target.closest('[data-anchor]');
    const row = !spot && e.target.closest('[data-id]');
    const anchor = spot ? spot.dataset.anchor : row && partById[row.dataset.id] ? `part:${row.dataset.id}` : null;
    if (!anchor) return; // toolbar, tabs etc. keep working
    e.preventDefault();
    e.stopPropagation();
    compose(anchor, { x: e.pageX, y: e.pageY });
  };
  document.addEventListener('click', onCommentClick, true);
  viewer.addEventListener('commentpick', (e) => {
    const { id, x, y } = e.detail;
    compose(id ? `part:${id}` : '_project', { x, y });
  });

  if (typeof ca.customAnchors === 'function') {
    try {
      anchors = await ca.customAnchors({
        mode: (on) => {
          viewer.commentMode = on;
          document.body.classList.toggle('comment-mode', on);
          if (!on) threads = [];
        },
        threads: (list) => { threads = list || []; place(true); },
        reveal,
      });
      requestAnimationFrame(tick);
      viewer.addEventListener('select', () => setTimeout(() => place(true), 0));
      window.addEventListener('resize', () => place(true));
    } catch { anchors = null; }
  }

  comments.setShared({ compose });
}
