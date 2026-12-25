// HDR render pipeline.
//   moving:  scene (4× MSAA, linear HDR) → ambient occlusion → bloom → grade
//   at rest: up to 48 jittered frames are averaged, which resolves clean edges, area-light shadows,
//            noise-free occlusion and a shallow depth of field, then rendering stops until something changes.
// Colours are premultiplied by alpha all the way, so the page background shows through.
import * as THREE from 'three';

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const pass = (fragmentShader, uniforms, defines = {}) => new THREE.ShaderMaterial({
  vertexShader: VERT, fragmentShader, defines, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false,
  uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])),
});

const AO = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tDepth; uniform vec2 texel; uniform vec2 proj; uniform float near, far, radius, seed;
#define PI 3.14159265
float viewZ(float d) { return near * far / (far - d * (far - near)); }
vec2 snap(vec2 uv) { return (floor(uv / texel) + 0.5) * texel; } // read depth at pixel centres only
vec3 posAt(vec2 uv) { float z = viewZ(texture2D(tDepth, uv).r); return vec3((uv * 2.0 - 1.0) * proj * z, z); }
void main() {
  vec2 uv0 = (floor(gl_FragCoord.xy) * 2.0 + 0.5) * texel;
  float d = texture2D(tDepth, uv0).r;
  if (d >= 0.99999) { gl_FragColor = vec4(1.0); return; }
  vec3 p = posAt(uv0);
  // normal from the nearer neighbour on each axis, so silhouettes do not bleed
  vec3 l = posAt(uv0 - vec2(texel.x, 0.0)), r = posAt(uv0 + vec2(texel.x, 0.0)), b = posAt(uv0 - vec2(0.0, texel.y)), t = posAt(uv0 + vec2(0.0, texel.y));
  vec3 dx = abs(r.z - p.z) < abs(p.z - l.z) ? r - p : p - l, dy = abs(t.z - p.z) < abs(p.z - b.z) ? t - p : p - b;
  vec3 v = -normalize(p), n = normalize(cross(dx, dy));
  if (dot(n, v) < 0.0) n = -n;
  float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.588238 * seed, vec2(0.06711056, 0.00583715))));
  float ign2 = fract(52.9829189 * fract(dot(gl_FragCoord.yx + 3.17 * seed + 11.0, vec2(0.06711056, 0.00583715))));
  vec2 rad = min(radius / (p.z * proj * 2.0), vec2(0.22));
  float sum = 0.0;
  for (int i = 0; i < SLICES; i++) {
    float phi = (float(i) + ign) * PI / float(SLICES);
    vec2 dir = vec2(cos(phi), sin(phi));
    vec3 sd = vec3(dir, 0.0), axis = normalize(cross(sd, v)), od = sd - dot(sd, v) * v, pn = n - axis * dot(n, axis);
    float pl = length(pn), sg = sign(dot(od, pn)), gn = sg * acos(clamp(dot(pn, v) / max(pl, 1e-4), -1.0, 1.0));
    float h[2];
    for (int s = 0; s < 2; s++) {
      float side = s == 0 ? -1.0 : 1.0, hc = cos(gn + side * PI * 0.5);
      for (int k = 0; k < STEPS; k++) {
        float q = (float(k) + 0.25 + ign2 * 0.75) / float(STEPS);
        vec2 uv = snap(uv0 + side * dir * rad * q * q);
        if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
        vec3 w = posAt(uv) - p; float len = length(w);
        hc = max(hc, mix(cos(gn + side * PI * 0.5), dot(w, v) / max(len, 1e-4), clamp(1.6 - 1.6 * len / radius, 0.0, 1.0)));
      }
      h[s] = side * acos(clamp(hc, -1.0, 1.0));
    }
    float cn = cos(gn), sn = sin(gn);
    sum += pl * 0.25 * ((cn + 2.0 * h[0] * sn - cos(2.0 * h[0] - gn)) + (cn + 2.0 * h[1] * sn - cos(2.0 * h[1] - gn)));
  }
  gl_FragColor = vec4(vec3(clamp(sum / float(SLICES), 0.0, 1.0)), 1.0);
}`;

// Scene × occlusion (with a small depth-aware blur), averaged into the history buffer.
const RESOLVE = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tScene, tDepth, tAO, tHistory; uniform vec2 aoTexel; uniform float near, far, ao, weight;
float viewZ(float d) { return near * far / (far - d * (far - near)); }
void main() {
  vec4 c = texture2D(tScene, vUv);
  c.rgb = min(c.rgb, vec3(24.0));
  if (ao > 0.0 && c.a > 0.0) {
    float z = viewZ(texture2D(tDepth, vUv).r), sum = 0.0, ws = 1e-4;
    for (int x = -BLUR; x <= BLUR; x++) for (int y = -BLUR; y <= BLUR; y++) {
      vec2 uv = vUv + vec2(float(x), float(y)) * aoTexel;
      float w = exp(-abs(viewZ(texture2D(tDepth, uv).r) - z) / (z * 0.004));
      sum += texture2D(tAO, uv).r * w; ws += w;
    }
    float o = mix(1.0, sum / ws, ao);
    // bright surfaces bounce light back into their own crevices (coloured multi-bounce approximation)
    vec3 alb = clamp(c.rgb / max(c.a, 1e-3), 0.0, 1.0) * 0.8;
    c.rgb *= max(vec3(o), ((o * (2.0404 * alb - 0.3324) + (0.6417 - 4.7951 * alb)) * o + (2.7552 * alb + 0.6903)) * o);
  }
  gl_FragColor = weight >= 1.0 ? c : mix(texture2D(tHistory, vUv), c, weight);
}`;

const DOWN = /* glsl */ `
varying vec2 vUv; uniform sampler2D tMap; uniform vec2 texel; uniform float threshold;
vec3 tap(vec2 o) { vec3 c = texture2D(tMap, vUv + o * texel).rgb; if (threshold <= 0.0) return c; float l = max(c.r, max(c.g, c.b)); c *= max(0.0, l - threshold) / max(l, 1e-4); return c / (1.0 + 0.12 * l); }
void main() { gl_FragColor = vec4(tap(vec2(0.0)) * 0.5 + (tap(vec2(-1.0)) + tap(vec2(1.0)) + tap(vec2(1.0, -1.0)) + tap(vec2(-1.0, 1.0))) * 0.125, 1.0); }`;
const UP = /* glsl */ `
varying vec2 vUv; uniform sampler2D tMap, tAdd; uniform vec2 texel; uniform float spread;
void main() {
  vec3 s = vec3(0.0);
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) s += texture2D(tMap, vUv + vec2(float(x), float(y)) * texel).rgb * (x == 0 ? 2.0 : 1.0) * (y == 0 ? 2.0 : 1.0) / 16.0;
  gl_FragColor = vec4(texture2D(tAdd, vUv).rgb + s * spread, 1.0);
}`;

const GRADE = /* glsl */ `
varying vec2 vUv; uniform sampler2D tMap, tBloom; uniform vec2 texel; uniform float bloom, exposure, sharpen, seed;
vec3 neutral(vec3 c) { // true colours up to 72 %, then a long shoulder that desaturates towards white
  float peak = max(c.r, max(c.g, c.b)); if (peak < 0.72) return c;
  float d = 0.28, np = 1.0 - d * d / (peak + d - 0.72); c *= np / peak;
  return mix(c, vec3(np), 1.0 - 1.0 / (0.15 * (peak - np) + 1.0));
}
vec3 srgb(vec3 c) { return mix(12.92 * c, 1.055 * pow(max(c, vec3(1e-5)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
vec3 look(vec4 s) { vec3 c = srgb(clamp(neutral(s.rgb / max(s.a, 1e-3) * exposure), 0.0, 1.0)); return c; }
void main() {
  vec4 s = texture2D(tMap, vUv);
  vec3 c = look(s);
  if (sharpen > 0.0 && s.a > 0.98) { // contrast-limited sharpening on finished (display-referred) colour
    vec4 a = texture2D(tMap, vUv + vec2(texel.x, 0.0)), b = texture2D(tMap, vUv - vec2(texel.x, 0.0)), d = texture2D(tMap, vUv + vec2(0.0, texel.y)), e = texture2D(tMap, vUv - vec2(0.0, texel.y));
    if (min(min(a.a, b.a), min(d.a, e.a)) > 0.98) { vec3 blur = (look(a) + look(b) + look(d) + look(e)) * 0.25; c += clamp((c - blur) * sharpen, -0.05, 0.05); }
  }
  // gentle filmic S-curve with slightly cool shadows
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.16);
  c += (1.0 - c) * vec3(-0.004, 0.0, 0.006) * (1.0 - smoothstep(0.0, 0.5, dot(c, vec3(0.3333))));
  float g = fract(sin(dot(gl_FragCoord.xy + seed, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  c += g * 0.011;
  vec3 glow = texture2D(tBloom, vUv).rgb * bloom;
  gl_FragColor = vec4(clamp(clamp(c, 0.0, 1.0) * s.a + srgb(glow * 0.5) * (1.0 - c * s.a) * 0.9, 0.0, 1.0), clamp(s.a, 0.0, 1.0));
}`;

const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const LEVELS = 5;

export class Pipeline {
  constructor(renderer) {
    this.renderer = renderer;
    this.samples = 48;        // frames averaged at rest
    this.sample = 0;
    this.ao = 0.92;
    this.aperture = 0.0042;   // lens radius ÷ focus distance
    this.cost = 16;           // smoothed frame time, ms
    const hdr = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: false };
    this.scene = new THREE.WebGLRenderTarget(1, 1, { ...hdr, depthBuffer: true, samples: 4, depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) });
    this.aoRT = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
    this.acc = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, hdr));
    this.down = Array.from({ length: LEVELS }, () => new THREE.WebGLRenderTarget(1, 1, hdr));
    this.up = Array.from({ length: LEVELS - 1 }, () => new THREE.WebGLRenderTarget(1, 1, hdr));
    this.mAO = pass(AO, { tDepth: this.scene.depthTexture, texel: new THREE.Vector2(), proj: new THREE.Vector2(), near: 1, far: 10, radius: 7, seed: 0 }, { SLICES: 3, STEPS: 5 });
    this.mResolve = pass(RESOLVE, { tScene: this.scene.texture, tDepth: this.scene.depthTexture, tAO: this.aoRT.texture, tHistory: null, aoTexel: new THREE.Vector2(), near: 1, far: 10, ao: 1, weight: 1 }, { BLUR: 2 });
    this.mDown = pass(DOWN, { tMap: null, texel: new THREE.Vector2(), threshold: 0 });
    this.mUp = pass(UP, { tMap: null, tAdd: null, texel: new THREE.Vector2(), spread: 0.85 });
    this.mGrade = pass(GRADE, { tMap: null, tBloom: this.up[0].texture, texel: new THREE.Vector2(), bloom: 0.16, exposure: 1.1, sharpen: 0.35, seed: 0 });
    this.quad = new THREE.Mesh(new THREE.BufferGeometry()
      .setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
      .setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)), this.mGrade);
    this.quad.frustumCulled = false;
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }

  setSize(w, h) {
    w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h));
    if (w === this.w && h === this.h) return;
    this.w = w; this.h = h;
    this.scene.setSize(w, h);
    this.acc.forEach((t) => t.setSize(w, h));
    const aw = Math.ceil(w / 2), ah = Math.ceil(h / 2);
    this.aoRT.setSize(aw, ah);
    this.mAO.uniforms.texel.value.set(1 / w, 1 / h);
    this.mResolve.uniforms.aoTexel.value.set(1 / aw, 1 / ah);
    this.mGrade.uniforms.texel.value.set(1 / w, 1 / h);
    for (let i = 0, x = w, y = h; i < LEVELS; i++) {
      x = Math.max(2, Math.ceil(x / 2)); y = Math.max(2, Math.ceil(y / 2));
      this.down[i].setSize(x, y); this.up[i]?.setSize(x, y);
    }
    this.sample = 0;
  }

  /** Something changed: start again from a single frame. */
  reset() { this.sample = 0; }
  get converged() { return this.sample >= this.samples; }

  #draw(material, target) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quad, this.quadCam);
  }

  /** Draw one frame. onSample(i, n) lets the caller move the key light for soft shadows; focus = distance in mm. */
  render(scene, camera, { focus, moving = false, ao = true, dof = true, onSample } = {}) {
    const r = this.renderer, i = this.sample, u = this.mAO.uniforms, v = this.mResolve.uniforms;
    const jitter = i > 0 && !moving;
    const pos = camera.position.clone();
    onSample?.(i, this.samples);
    if (jitter) {
      const jx = halton(i, 2) - 0.5, jy = halton(i, 3) - 0.5; // sub-pixel offset
      let sx = 0, sy = 0;
      if (dof) { // thin lens: shift the camera on a disc, keep the focal plane fixed
        const rad = Math.sqrt(halton(i, 5)) * this.aperture * focus, a = halton(i, 7) * Math.PI * 2, x = Math.cos(a) * rad, y = Math.sin(a) * rad;
        camera.position.addScaledVector(new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion), x).addScaledVector(new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion), y);
        const px = this.h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * focus); // pixels per mm in the focal plane
        sx = -x * px; sy = y * px;
      }
      camera.setViewOffset(this.w, this.h, jx + sx, jy + sy, this.w, this.h);
      camera.updateMatrixWorld(true);
    }
    r.setRenderTarget(this.scene);
    r.setClearColor(0x000000, 0);
    r.clear();
    r.render(scene, camera);

    v.ao.value = ao ? this.ao : 0;
    u.near.value = v.near.value = camera.near; u.far.value = v.far.value = camera.far;
    if (ao) {
      const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      u.proj.value.set(t * camera.aspect, t);
      u.radius.value = THREE.MathUtils.clamp(focus * 0.022, 0.8, 9);
      u.seed.value = i;
      this.#draw(this.mAO, this.aoRT);
    }
    const [dst, src] = this.acc;
    v.tHistory.value = src.texture;
    v.weight.value = 1 / (i + 1);
    this.#draw(this.mResolve, dst);
    this.acc.reverse();
    if (jitter) { camera.clearViewOffset(); camera.position.copy(pos); camera.updateMatrixWorld(true); }

    // bloom pyramid
    let tex = dst.texture, tw = this.w, th = this.h;
    this.down.forEach((t, k) => {
      const d = this.mDown.uniforms;
      d.tMap.value = tex; d.texel.value.set(1 / tw, 1 / th); d.threshold.value = k ? 0 : 1.1;
      this.#draw(this.mDown, t);
      tex = t.texture; tw = t.width; th = t.height;
    });
    for (let k = LEVELS - 2; k >= 0; k--) {
      const q = this.mUp.uniforms, from = k === LEVELS - 2 ? this.down[LEVELS - 1] : this.up[k + 1];
      q.tMap.value = from.texture; q.tAdd.value = this.down[k].texture; q.texel.value.set(1 / from.width, 1 / from.height);
      this.#draw(this.mUp, this.up[k]);
    }
    this.mGrade.uniforms.tMap.value = dst.texture;
    this.mGrade.uniforms.seed.value = i % 7;
    this.#draw(this.mGrade, null);
    this.sample = i + 1;
  }
}
