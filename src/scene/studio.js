// Product-photography lighting: a studio environment (gradient sweep, softboxes and strip lights) for
// reflections, and a soft contact shadow on an invisible floor under the phone.
import * as THREE from 'three';
import { HorizontalBlurShader } from 'three/addons/shaders/HorizontalBlurShader.js';
import { VerticalBlurShader } from 'three/addons/shaders/VerticalBlurShader.js';

// Default studio: light cove with a dark floor, softboxes for highlights and black flags for contrast lines on metal.
export const STUDIO = {
  sweep: ['#e6e8ec', '#8a8f97', '#25272c'], // ceiling, horizon, floor
  panels: [
    // [width, height, intensity, [x, y, z]]: emissive softboxes, all aimed at the phone
    [44, 26, 5, [0, 34, 12]],       // overhead key softbox
    [7, 50, 7, [-38, 2, 10]],       // left strip: long highlight down the band (kept out of the screen's reflection)
    [34, 21, 2.6, [29, -2, -28]],   // back-right softbox: gradient across the back in the hero view
    [44, 20, 2, [0, 16, -40]],      // back rim
    [7, 50, 4, [36, 0, 14]],        // right strip
    [30, 14, 1.2, [-16, -12, 36]],  // low front fill: soft gradient across the glass
  ],
  sigma: 0.03,
};

/** Prefiltered (PMREM) studio environment map. Y is up; the phone faces +Z. */
export function studioEnvironment(renderer, { sweep: [topHex, midHex, lowHex], panels, sigma } = STUDIO) {
  const scene = new THREE.Scene();
  // gradient sweep: light ceiling, horizon, dark floor
  const geo = new THREE.SphereGeometry(50, 64, 32);
  const top = new THREE.Color(topHex), mid = new THREE.Color(midHex), low = new THREE.Color(lowHex);
  const pos = geo.attributes.position, colors = [];
  for (let i = 0; i < pos.count; i++) {
    const t = pos.getY(i) / 50;
    const c = t > 0 ? mid.clone().lerp(top, Math.pow(t, 0.7)) : mid.clone().lerp(low, Math.min(1, -t * 1.8));
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  scene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  // softbox fabric: bright centre, soft falloff towards the frame (this is what makes highlights look photographed)
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), img = g.createImageData(128, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
    const u = Math.abs(x / 63.5 - 1), v = Math.abs(y / 63.5 - 1), e = (q) => 1 - Math.pow(q, 5), k = Math.max(0, e(u) * e(v)) * (0.72 + 0.28 * Math.exp(-(u * u + v * v) * 1.6));
    img.data.set([k * 255, k * 255, k * 255, 255], (y * 128 + x) * 4);
  }
  g.putImageData(img, 0, 0);
  const fabric = new THREE.CanvasTexture(c);
  // emissive panels (HDR intensities) become the crisp highlights on metal and glass; flags (0) cut dark lines
  for (const [w, h, intensity, [x, y, z]] of panels) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: fabric, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.material.color.setScalar(Math.max(0, intensity));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    scene.add(m);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const texture = pmrem.fromScene(scene, sigma).texture;
  pmrem.dispose();
  fabric.dispose();
  scene.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  return texture;
}

/**
 * Soft contact shadow (after three.js' webgl_shadow_contact example): the visible parts are rendered from
 * below into a depth-darkness texture, blurred twice and shown on a transparent floor plane.
 */
export class ContactShadow {
  constructor(renderer, { size = 512, height = 40, darkness = 1.1, blur = 3, opacity = 0.5 } = {}) {
    this.renderer = renderer;
    this.blur = blur;
    this.group = new THREE.Group();
    this.rt = new THREE.WebGLRenderTarget(size, size);
    this.rt.texture.generateMipmaps = false;
    this.rtBlur = new THREE.WebGLRenderTarget(size, size);
    this.rtBlur.texture.generateMipmaps = false;
    const geo = new THREE.PlaneGeometry(1, 1).rotateX(Math.PI / 2);
    this.plane = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: this.rt.texture, transparent: true, opacity, depthWrite: false }));
    this.plane.scale.y = -1; // the texture's y is flipped
    this.group.add(this.plane);
    this.blurPlane = new THREE.Mesh(geo);
    this.blurPlane.visible = false;
    this.group.add(this.blurPlane);
    this.cam = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0, height);
    this.cam.rotation.x = Math.PI / 2; // look up at the parts
    this.group.add(this.cam);

    this.depthMat = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
    const darknessUniform = { value: darkness };
    this.depthMat.onBeforeCompile = (shader) => {
      shader.uniforms.darkness = darknessUniform;
      shader.fragmentShader = 'uniform float darkness;\n' + shader.fragmentShader.replace(
        'gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );',
        'gl_FragColor = vec4( vec3( 0.0 ), ( 1.0 - fragCoordZ ) * darkness );',
      );
    };
    this.hBlur = new THREE.ShaderMaterial(HorizontalBlurShader);
    this.hBlur.depthTest = false;
    this.vBlur = new THREE.ShaderMaterial(VerticalBlurShader);
    this.vBlur.depthTest = false;
  }

  /** Re-render the shadow of `scene` for content bounded by `box`; `hide` = objects to leave out. */
  update(scene, box, { hide = [], clippingPlanes = null } = {}) {
    if (box.isEmpty()) { this.plane.visible = false; return; }
    const r = this.renderer;
    const size = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) + 90;
    this.group.position.set((box.min.x + box.max.x) / 2, box.min.y - 0.5, (box.min.z + box.max.z) / 2);
    Object.assign(this.cam, { left: -size / 2, right: size / 2, top: size / 2, bottom: -size / 2 });
    this.cam.updateProjectionMatrix();
    this.plane.scale.set(size, -1, size);
    this.blurPlane.scale.set(size, 1, size);
    this.group.updateMatrixWorld(true);

    const shown = hide.map((o) => o.visible);
    hide.forEach((o) => { o.visible = false; });
    this.plane.visible = false;
    const prev = { target: r.getRenderTarget(), alpha: r.getClearAlpha(), background: scene.background };
    scene.background = null;
    this.depthMat.clippingPlanes = clippingPlanes;
    scene.overrideMaterial = this.depthMat;
    r.setClearAlpha(0);
    r.setRenderTarget(this.rt);
    r.clear();
    r.render(scene, this.cam);
    scene.overrideMaterial = null;
    this.#blurPass(this.blur);
    this.#blurPass(this.blur * 0.4);
    r.setRenderTarget(prev.target);
    r.setClearAlpha(prev.alpha);
    scene.background = prev.background;
    hide.forEach((o, i) => { o.visible = shown[i]; });
    this.plane.visible = true;
  }

  #blurPass(amount) {
    const r = this.renderer, bp = this.blurPlane;
    bp.visible = true;
    bp.material = this.hBlur;
    this.hBlur.uniforms.tDiffuse.value = this.rt.texture;
    this.hBlur.uniforms.h.value = amount / 256;
    r.setRenderTarget(this.rtBlur);
    r.render(bp, this.cam);
    bp.material = this.vBlur;
    this.vBlur.uniforms.tDiffuse.value = this.rtBlur.texture;
    this.vBlur.uniforms.v.value = amount / 256;
    r.setRenderTarget(this.rt);
    r.render(bp, this.cam);
    bp.visible = false;
  }
}
