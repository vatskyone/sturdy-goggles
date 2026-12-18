// Comment store (per part + project-level) persisted in localStorage, with JSON export/import
// so the team can commit review threads to the repo (e.g. docs/comments.json).
const KEY = 'kestrel.comments.v1'; // storage key kept from the codename era so saved comments survive
const AUTHOR_KEY = 'kestrel.author';

const safe = (fn, fallback) => { try { return fn(); } catch { return fallback; } };

class CommentStore extends EventTarget {
  constructor() {
    super();
    this.data = safe(() => JSON.parse(localStorage.getItem(KEY)) || {}, {});
  }
  #save() {
    safe(() => localStorage.setItem(KEY, JSON.stringify(this.data)));
    this.dispatchEvent(new Event('change'));
  }
  /** Set by shared-comments.js on the hosted viewer: { compose(anchor, at) } or null. */
  shared = null;
  setShared(v) { this.shared = v; this.dispatchEvent(new Event('change')); }
  get author() { return safe(() => localStorage.getItem(AUTHOR_KEY), null) || ''; }
  set author(v) { safe(() => localStorage.setItem(AUTHOR_KEY, v)); }

  list(target) { return this.data[target] || []; }
  count(target) { return this.list(target).filter((c) => !c.resolved).length; }
  add(target, text, author) {
    const c = { id: crypto.randomUUID?.() || String(Date.now() + Math.random()), author: author || 'Anonymous', text, ts: new Date().toISOString(), resolved: false };
    (this.data[target] ||= []).push(c);
    this.#save();
    return c;
  }
  toggleResolved(target, id) {
    const c = this.list(target).find((x) => x.id === id);
    if (c) { c.resolved = !c.resolved; this.#save(); }
  }
  remove(target, id) {
    this.data[target] = this.list(target).filter((x) => x.id !== id);
    if (!this.data[target].length) delete this.data[target];
    this.#save();
  }
  exportJSON() {
    return JSON.stringify({ format: 'talo-comments', version: 1, exported: new Date().toISOString(), comments: this.data }, null, 2);
  }
  importJSON(text) {
    const obj = JSON.parse(text);
    const incoming = obj.comments || obj;
    let added = 0;
    for (const [target, arr] of Object.entries(incoming)) {
      if (!Array.isArray(arr)) continue;
      const cur = (this.data[target] ||= []);
      for (const c of arr) if (c && c.id && c.text && !cur.some((x) => x.id === c.id)) { cur.push(c); added++; }
    }
    this.#save();
    return added;
  }
}

export const comments = new CommentStore();
