// Three.js viewer: scene setup, part instancing, explode, selection, x-ray, section and labels.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { PARTS, explodeVector } from '../data/parts.js';
import { CATEGORIES } from '../data/phone.js';
import { buildPart } from './models.js';
import { setFinish, getFinish } from './materials.js';
import { studioEnvironment, ContactShadow } from './studio.js';

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export class Viewer extends EventTarget {
  constructor(container) {
    super();
    this.container = container;
    this.parts = new Map(); // id -> { def, root, meshes[], explode: Vector3, label }
    this.explode = 0;            // displayed explode amount (0..1)
    this.explodeTarget = 0;
    this.explodeScale = 1.5;
    this.xray = false;
    this.inside = false;
    this.selected = null;
    this.hovered = null;
    this.isolated = null;
    this.hiddenCats = new Set();
    this.hiddenParts = new Set();
    this.section = { enabled: false, axis: 'y', offset: 44, flip: false };
    this.labels = true;
    this.anim = null;

    this.#initRenderer();
    this.#initScene();
    this.#buildParts();
    this.#initPicking();
    this.setView('iso', false);
    this.#loop();
  }

  // ── setup ──────────────────────────────────────────────────────────────
  #initRenderer() {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    r.toneMapping = THREE.NeutralToneMapping; // keeps the anodised colours true, unlike ACES
    r.toneMappingExposure = 1.1;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.localClippingEnabled = true;
    r.shadowMap.enabled = false; // no ground receiver; self-shadowing only produced acne on the screen
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(r.domElement);
    this.renderer = r;

    const lr = new CSS2DRenderer();
    lr.domElement.className = 'label-layer';
    this.container.appendChild(lr.domElement);
    this.labelRenderer = lr;

    this.camera = new THREE.PerspectiveCamera(32, 1, 8, 3000);
    this.controls = new OrbitControls(this.camera, r.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 20;
    this.controls.maxDistance = 1200;
    this.controls.addEventListener('start', () => { this.anim = null; });

    new ResizeObserver(() => this.#resize()).observe(this.container);
    this.#resize();
  }

  #initScene() {
    const s = new THREE.Scene();
    // studio lighting: softbox environment for reflections, a key and a cool rim light for shape
    s.environment = studioEnvironment(this.renderer);
    this.scene = s;

    const key = new THREE.DirectionalLight('#fff8f0', 1.25);
    key.position.set(120, 160, 220);
    s.add(key);
    const rim = new THREE.DirectionalLight('#a9c8ff', 0.6);
    rim.position.set(-200, -80, -160);
    s.add(rim);
    s.add(new THREE.AmbientLight('#ffffff', 0.08));

    // soft contact shadow on an invisible floor
    this.shadow = new ContactShadow(this.renderer);
    s.add(this.shadow.group);
    this.shadowDirty = true;

    // phone root: rotate so the phone stands upright facing the camera
    this.root = new THREE.Group();
    s.add(this.root);

    // floor grid
    const grid = new THREE.GridHelper(600, 60, '#3a4250', '#252b35');
    grid.position.y = -120;
    grid.material.transparent = true;
    grid.material.opacity = 0.35;
    grid.visible = false; // light product-page look: the phone floats on a soft gradient
    s.add(grid);
    this.grid = grid;

    // clipping plane (section view) + visual helper
    this.clipPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0);
    const helperMat = new THREE.MeshBasicMaterial({ color: '#0a84ff', transparent: true, opacity: 0.06, side: THREE.DoubleSide, depthWrite: false });
    this.clipHelper = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), helperMat);
    this.clipHelper.visible = false;
    s.add(this.clipHelper);
  }

  #buildParts() {
    for (const def of PARTS) {
      const root = buildPart(def.id);
      root.userData.partId = def.id;
      const meshes = [];
      root.traverse((o) => {
        if (o.isMesh) {
          o.userData.partId = def.id;
          meshes.push(o);
          if (o.material.transparent || o.material.emissiveMap) o.receiveShadow = false;
          const m = o.material;
          m.userData.base = {
            opacity: m.opacity, transparent: m.transparent, depthWrite: m.depthWrite,
            emissive: m.emissive ? m.emissive.clone() : null, emissiveIntensity: m.emissiveIntensity,
          };
        }
      });
      const ev = explodeVector(def.id);
      // sub-groups that follow another part in the exploded view (screws with the part they hold, etc.)
      const subs = [];
      root.traverse((o) => {
        const e = o.userData.explode;
        if (!e || o === root) return;
        const v = new THREE.Vector3(...explodeVector(e.with)).add(new THREE.Vector3(...e.add)).sub(new THREE.Vector3(...ev));
        subs.push({ obj: o, base: o.position.clone(), v });
      });
      const box = new THREE.Box3().setFromObject(root);
      const center = box.getCenter(new THREE.Vector3());

      let label = null;
      if (def.label) {
        const el = document.createElement('button');
        el.className = 'part-label';
        el.style.setProperty('--c', CATEGORIES[def.cat].color);
        el.textContent = def.name;
        el.addEventListener('pointerdown', (e) => e.stopPropagation());
        el.addEventListener('click', (e) => { e.stopPropagation(); this.select(def.id); });
        label = new CSS2DObject(el);
        label.position.copy(center);
        root.add(label);
      }

      this.root.add(root);
      this.parts.set(def.id, { def, root, meshes, subs, explode: new THREE.Vector3(...ev), center, size: box.getSize(new THREE.Vector3()), label });
    }
    this.#applyExplode();
  }

  #initPicking() {
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const el = this.renderer.domElement;
    let down = null;
    const pick = (e) => {
      const r = el.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, this.camera);
      const targets = [];
      for (const p of this.parts.values()) if (p.root.visible) targets.push(...p.meshes);
      const hits = ray.intersectObjects(targets, false);
      let fallback = null;
      for (const h of hits) {
        if (this.section.enabled && this.clipPlane.distanceToPoint(h.point) < 0) continue;
        const id = h.object.userData.partId;
        // see-through things (cover glass, x-rayed parts) only win if nothing solid is behind them
        const faint = this.xray ? id !== this.selected : h.object.material.opacity < 0.35;
        if (faint) { fallback ??= id; continue; }
        return id;
      }
      return fallback;
    };
    el.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
    el.addEventListener('pointerup', (e) => {
      if (!down) return;
      const moved = Math.hypot(e.clientX - down[0], e.clientY - down[1]);
      down = null;
      if (moved > 4) return;
      const id = pick(e);
      if (this.commentMode) { this.dispatchEvent(new CustomEvent('commentpick', { detail: { id, x: e.pageX, y: e.pageY } })); return; }
      this.select(id);
    });
    el.addEventListener('pointermove', (e) => {
      if (e.buttons) return;
      const id = pick(e);
      if (id !== this.hovered) {
        this.hovered = id;
        el.style.cursor = id ? 'pointer' : '';
        this.#applyLook();
        this.dispatchEvent(new CustomEvent('hover', { detail: id }));
      }
    });
    el.addEventListener('pointerleave', () => {
      if (this.hovered) { this.hovered = null; this.#applyLook(); this.dispatchEvent(new CustomEvent('hover', { detail: null })); }
    });
    el.addEventListener('dblclick', () => { if (this.selected) this.focus(this.selected); });
  }

  #resize() {
    const { clientWidth: w, clientHeight: h } = this.container;
    if (!w || !h) return;
    this.renderer.setSize(w, h);
    this.labelRenderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  // ── state application ─────────────────────────────────────────────────
  #applyExplode() {
    const t = ease(this.explode) * this.explodeScale;
    for (const p of this.parts.values()) {
      p.root.position.copy(p.explode).multiplyScalar(t);
      for (const s of p.subs) s.obj.position.copy(s.base).addScaledVector(s.v, t);
    }
    this.shadowDirty = true;
    const labelsOn = this.explode > 0.15;
    if (labelsOn !== this._labelsOn) { this._labelsOn = labelsOn; this.#applyLook(); }
  }

  #visible(id) {
    const p = this.parts.get(id);
    if (this.isolated) return this.isolated.has(id);
    return !this.hiddenParts.has(id) && !this.hiddenCats.has(p.def.cat);
  }

  #applyLook() {
    const sel = this.selected, hov = this.hovered;
    const accent = new THREE.Color('#0a84ff');
    const hover = new THREE.Color('#7fb8ff');
    for (const [id, p] of this.parts) {
      p.root.visible = this.#visible(id);
      if (p.label) {
        const world = p.center.clone().add(p.root.position);
        const clipped = this.section.enabled && this.clipPlane.distanceToPoint(world) < 0;
        const shown = id === sel || (this.labels && this.explode > 0.15);
        p.label.visible = shown && p.root.visible && !clipped;
      }
      const faded = this.xray && id !== sel;
      // "See inside": casings of every part (or only the selected one) turn see-through
      const opened = this.inside && (!sel || id === sel || this.isolated);
      for (const mesh of p.meshes) {
        const m = mesh.material, b = m.userData.base;
        if (faded) {
          m.transparent = true;
          m.opacity = Math.min(b.opacity, 0.14);
          m.depthWrite = false;
        } else if (opened && mesh.userData.shell) {
          m.transparent = true;
          m.opacity = Math.min(b.opacity, 0.16);
          m.depthWrite = false;
        } else {
          m.transparent = b.transparent;
          m.opacity = b.opacity;
          m.depthWrite = b.depthWrite;
        }
        if (m.emissive && b.emissive) {
          if (id === sel) { m.emissive.copy(accent); m.emissiveIntensity = 0.22; }
          else if (id === hov) { m.emissive.copy(hover); m.emissiveIntensity = 0.12; }
          else { m.emissive.copy(b.emissive); m.emissiveIntensity = b.emissiveIntensity; }
        }
        m.clippingPlanes = this.section.enabled ? [this.clipPlane] : null;
        m.needsUpdate = true;
      }
      if (p.label) p.label.element.classList.toggle('active', id === sel);
    }
  }

  // ── public API ─────────────────────────────────────────────────────────
  setExplode(v, animate = true) {
    this.explodeTarget = THREE.MathUtils.clamp(v, 0, 1);
    if (!animate) {
      this.explode = this.explodeTarget;
      this.#applyExplode();
      this.dispatchEvent(new CustomEvent('explode', { detail: this.explode }));
    }
  }

  setExplodeScale(s) { this.explodeScale = s; this.#applyExplode(); }

  select(id) {
    if (id === this.selected) return;
    this.selected = id;
    this.#applyLook();
    this.dispatchEvent(new CustomEvent('select', { detail: id }));
  }

  setXray(on) { this.xray = on; this.#applyLook(); }
  setInside(on) { this.inside = on; this.#applyLook(); this.dispatchEvent(new CustomEvent('inside', { detail: on })); }
  setLabels(on) { this.labels = on; this.#applyLook(); }
  setCategoryVisible(cat, vis) { vis ? this.hiddenCats.delete(cat) : this.hiddenCats.add(cat); this.shadowDirty = true; this.#applyLook(); }
  setPartVisible(id, vis) { vis ? this.hiddenParts.delete(id) : this.hiddenParts.add(id); this.shadowDirty = true; this.#applyLook(); }
  isPartVisible(id) { return this.#visible(id); }

  isolate(ids) {
    this.isolated = ids && ids.length ? new Set(ids) : null;
    this.shadowDirty = true;
    this.#applyLook();
    this.dispatchEvent(new CustomEvent('isolate', { detail: this.isolated }));
  }

  setSection(opts) {
    Object.assign(this.section, opts);
    const { axis, offset, flip, enabled } = this.section;
    const n = { x: [-1, 0, 0], y: [0, -1, 0], z: [0, 0, -1] }[axis];
    const sgn = flip ? -1 : 1;
    this.clipPlane.normal.set(n[0] * sgn, n[1] * sgn, n[2] * sgn);
    this.clipPlane.constant = offset * sgn;
    // helper plane
    const h = this.clipHelper;
    h.visible = enabled;
    h.position.set(0, 0, 0);
    h.rotation.set(0, 0, 0);
    if (axis === 'x') { h.rotation.y = Math.PI / 2; h.scale.set(60, 200, 1); h.position.x = offset; }
    if (axis === 'y') { h.rotation.x = Math.PI / 2; h.scale.set(110, 60, 1); h.position.y = offset; }
    if (axis === 'z') { h.scale.set(110, 200, 1); h.position.z = offset; }
    this.shadowDirty = true;
    this.#applyLook();
  }

  setFinish(key) {
    this.finishKey = key;
    setFinish(key);
    const f = getFinish();
    for (const p of this.parts.values())
      for (const mesh of p.meshes) {
        const tag = mesh.material.userData.finish;
        if (tag === 'band') mesh.material.color.set(f.band);
        if (tag === 'glass') mesh.material.color.set(f.glass);
        if (tag === 'fill') mesh.material.color.set(f.fill);
      }
  }

  /** Bounding box of a part at its current (exploded) position. */
  partBox(id) {
    const p = this.parts.get(id);
    p.root.updateMatrixWorld(true);
    const b = new THREE.Box3();
    p.root.traverse((o) => { if (o.isMesh) b.expandByObject(o); });
    return b;
  }

  /** Local (unexploded) dimensions of a part in mm. */
  /** Page coordinates of a part's centre (exploded position included), or null when off-screen or hidden. */
  partScreenPoint(id) {
    const p = this.parts.get(id);
    if (!p || !this.#visible(id)) return null;
    const v = p.root.localToWorld(p.center.clone());
    if (this.section.enabled && this.clipPlane.distanceToPoint(v) < 0) return null;
    v.project(this.camera);
    if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) return null;
    const r = this.renderer.domElement.getBoundingClientRect();
    return { x: r.left + window.scrollX + ((v.x + 1) / 2) * r.width, y: r.top + window.scrollY + ((1 - v.y) / 2) * r.height };
  }
  partSize(id) { return this.parts.get(id).size; }

  setView(name, animate = true) {
    const d = 430;
    const views = {
      front: [0, 0, d], back: [0, 0, -d], left: [-d, 0, 0], right: [d, 0, 0],
      top: [0, d, 0.01], bottom: [0, -d, 0.01], iso: [d * 0.72, d * 0.3, d * 0.62], isoBack: [-d * 0.72, d * 0.3, -d * 0.62],
    };
    const sec = { x: [150, 25, 60], y: [45, 150, 70], z: [50, 40, 160] }[this.section.axis];
    const v = name === 'section' ? sec.map((c, i) => c + (i === 'xyz'.indexOf(this.section.axis) ? this.section.offset : 0)) : views[name] || views.iso;
    if (name === 'section') {
      const t = new THREE.Vector3();
      t[this.section.axis] = this.section.offset;
      this.#animateCamera(new THREE.Vector3(...v), t, animate);
      return;
    }
    // pull back further when exploded
    const k = 1 + this.explodeTarget * 0.25 * this.explodeScale;
    this.#animateCamera(new THREE.Vector3(v[0] * k, v[1] * k, v[2] * k), new THREE.Vector3(0, 0, 0), animate);
  }

  focus(id) {
    const outer = ['frame', 'backPlate', 'rfWindow', 'coverGlass', 'cameraDeco', 'btnPower', 'btnVolUp', 'btnVolDown', 'btnAction', 'antennas'];
    if (!outer.includes(id) && !this.xray && !this.isolated) {
      this.setXray(true);
      this.dispatchEvent(new CustomEvent('xray', { detail: true }));
    }
    const b = this.partBox(id);
    if (b.isEmpty()) return;
    const c = b.getCenter(new THREE.Vector3());
    const r = Math.max(b.getSize(new THREE.Vector3()).length() / 2, 6);
    const dir = this.camera.position.clone().sub(this.controls.target).normalize();
    const dist = (r / Math.sin(THREE.MathUtils.degToRad(this.camera.fov / 2))) * 1.15;
    this.#animateCamera(c.clone().add(dir.multiplyScalar(Math.max(dist, 30))), c, true);
  }

  #animateCamera(pos, target, animate) {
    if (!animate) {
      this.camera.position.copy(pos);
      this.controls.target.copy(target);
      this.controls.update();
      return;
    }
    this.anim = {
      t: 0,
      p0: this.camera.position.clone(), p1: pos,
      t0: this.controls.target.clone(), t1: target,
    };
  }

  /**
   * Render a product shot off-screen (transparent background) without disturbing the live view:
   * { view, explode 0…1, finish, inside, w, h, zoom, crop } → PNG data URL.
   * crop (a fraction, e.g. 0.04) trims the empty margin to the phone's bounds plus that padding.
   */
  snapshot({ view = 'iso', explode = 0, finish, inside = false, w = 1400, h = 1000, zoom = 1, crop } = {}) {
    const r = this.renderer, cam = this.camera;
    const prev = {
      pos: cam.position.clone(), tgt: this.controls.target.clone(), aspect: cam.aspect, near: cam.near,
      explode: this.explode, target: this.explodeTarget, sel: this.selected, hov: this.hovered, inside: this.inside,
      finish: this.finishKey || 'midnight', size: r.getSize(new THREE.Vector2()), ratio: r.getPixelRatio(), xray: this.xray,
    };
    this.selected = null; this.hovered = null; this.xray = false; this.inside = inside;
    this.explode = this.explodeTarget = explode;
    this.#applyExplode();
    this.#applyLook();
    if (finish) this.setFinish(finish);
    for (const p of this.parts.values()) if (p.label) p.label.visible = false;
    this.setView(view, false);
    cam.position.sub(this.controls.target).multiplyScalar(1 / zoom).add(this.controls.target);
    r.setPixelRatio(1);
    r.setSize(w, h, false);
    cam.aspect = w / h;
    cam.near = 8;
    cam.updateProjectionMatrix();
    this.#updateShadow();
    r.render(this.scene, cam);
    const url = crop == null ? r.domElement.toDataURL('image/png') : cropToContent(r.domElement, crop);
    // restore
    r.setPixelRatio(prev.ratio);
    r.setSize(prev.size.x, prev.size.y);
    cam.aspect = prev.aspect; cam.near = prev.near; cam.updateProjectionMatrix();
    cam.position.copy(prev.pos); this.controls.target.copy(prev.tgt); this.controls.update();
    this.selected = prev.sel; this.hovered = prev.hov; this.xray = prev.xray; this.inside = prev.inside;
    this.explode = prev.explode; this.explodeTarget = prev.target;
    if (finish) this.setFinish(prev.finish);
    this.#applyExplode();
    this.#applyLook();
    this.shadowDirty = true;
    return url;
  }

  /** Re-render the contact shadow for the visible parts (clipped like them in section view). */
  #updateShadow() {
    const box = new THREE.Box3();
    for (const p of this.parts.values()) if (p.root.visible) box.expandByObject(p.root);
    this.shadow.update(this.scene, box, { hide: [this.clipHelper], clippingPlanes: this.section.enabled ? [this.clipPlane] : null });
    this.shadowDirty = false;
  }

  /** Hide any label that would overlap one already shown (the selected part's first, then in parts-list order). */
  #declutterLabels() {
    const shown = [...this.parts.values()].filter((p) => p.label?.visible);
    if (!shown.length) return;
    shown.sort((a, b) => (b.def.id === this.selected) - (a.def.id === this.selected));
    const placed = [];
    for (const { label } of shown) {
      const el = label.element;
      el.style.visibility = '';
      const r = el.getBoundingClientRect();
      if (!r.width) continue;
      const hit = placed.some((q) => r.left < q.right + 4 && r.right > q.left - 4 && r.top < q.bottom + 2 && r.bottom > q.top - 2);
      if (hit) el.style.visibility = 'hidden';
      else placed.push(r);
    }
  }

  screenshot() {
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL('image/png');
  }

  #loop() {
    let last = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.25, (now - last) / 1000);
      last = now;
      if (Math.abs(this.explode - this.explodeTarget) > 1e-4) {
        const step = dt * 1.6;
        this.explode += THREE.MathUtils.clamp(this.explodeTarget - this.explode, -step, step);
        this.#applyExplode();
        this.dispatchEvent(new CustomEvent('explode', { detail: this.explode }));
      }
      if (this.anim) {
        const a = this.anim;
        a.t = Math.min(1, a.t + dt * 1.8);
        const k = ease(a.t);
        this.camera.position.lerpVectors(a.p0, a.p1, k);
        this.controls.target.lerpVectors(a.t0, a.t1, k);
        if (a.t >= 1) this.anim = null;
      }
      this.controls.update();
      // keep depth precision high: near plane follows the viewing distance
      const near = THREE.MathUtils.clamp(this.camera.position.distanceTo(this.controls.target) * 0.06, 2, 30);
      if (Math.abs(near - this.camera.near) > 0.5) { this.camera.near = near; this.camera.updateProjectionMatrix(); }
      if (this.shadowDirty) this.#updateShadow();
      this.renderer.render(this.scene, this.camera);
      this.labelRenderer.render(this.scene, this.camera);
      if (now - (this._declutterAt || 0) > 120) { this._declutterAt = now; this.#declutterLabels(); }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}

/** Copy the canvas, trimmed to its non-transparent pixels plus `pad` (a fraction of the larger side). */
function cropToContent(src, pad) {
  const c = document.createElement('canvas');
  c.width = src.width; c.height = src.height;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(src, 0, 0);
  const { data, width: W, height: H } = g.getImageData(0, 0, c.width, c.height);
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (data[(y * W + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < 0) return c.toDataURL('image/png');
  const p = Math.round(Math.max(x1 - x0, y1 - y0) * pad);
  x0 = Math.max(0, x0 - p); y0 = Math.max(0, y0 - p); x1 = Math.min(W - 1, x1 + p); y1 = Math.min(H - 1, y1 + p);
  const o = document.createElement('canvas');
  o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
  o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
  return o.toDataURL('image/png');
}
