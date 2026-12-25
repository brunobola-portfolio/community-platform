// The 3D court of this film: light, ground, steel boules and the lens that photographs them.
// Every frame is the average of many samples, each with a slightly moved lens, sun and instant:
// that gives real depth of field, soft shadows, motion blur and clean edges at once.
import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { TexturePass } from "three/addons/postprocessing/TexturePass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { boulePattern, groundTextures, softDisc, puff, skyScene, seeded } from "./textures.mjs";

export { THREE };
// One unit is ten centimetres
export const R = 0.37, JACK_R = 0.15;
const W = 1920, H = 1080;
const SUN = new THREE.Vector3(-9, 5.2, -11);

const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
export const canvas = renderer.domElement;

export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(30, W / H, 0.05, 400);
const sky = skyScene(SUN);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(sky, 0, 0.1, 500).texture;
scene.environmentIntensity = 0.8;
scene.add(skyScene(SUN, { ground: false }));
scene.fog = new THREE.Fog("#a8602f", 24, 120);

const sun = new THREE.DirectionalLight("#ffc58a", 5.2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { near: 1, far: 60, left: -9, right: 9, top: 9, bottom: -9 });
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.01;
scene.add(sun, sun.target);

// ---- ground: sand with loose gravel on top
const grit = groundTextures();
for (const t of [grit.color, grit.bump]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(44, 44); t.anisotropy = 16; }
const ground = new THREE.Mesh(new THREE.PlaneGeometry(300, 300).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ map: grit.color, bumpMap: grit.bump, bumpScale: 2.2, roughness: 0.96 }));
ground.receiveShadow = true;
scene.add(ground);

function gravel(count, w, d, cx, cz) {
  const rnd = seeded(7), g = new THREE.IcosahedronGeometry(1, 1);
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 1 + 0.22 * Math.sin(v.x * 5.1 + 1) * Math.cos(v.y * 4.3) + 0.12 * Math.sin(v.z * 7.7);
    p.setXYZ(i, v.x * k, v.y * k * 0.7, v.z * k);
  }
  g.computeVertexNormals();
  const mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: 0.92 }), count);
  const m = new THREE.Object3D(), c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const s = 0.012 + 0.05 * rnd() ** 4.2;
    m.position.set(cx + (rnd() - 0.5) * w, s * 0.15, cz + (rnd() - 0.5) * d);
    m.rotation.set(rnd() * 0.6, rnd() * 6.3, rnd() * 0.6);
    m.scale.setScalar(s); m.updateMatrix();
    mesh.setMatrixAt(i, m.matrix);
    mesh.setColorAt(i, c.setHSL(0.075 + rnd() * 0.03, 0.18 + rnd() * 0.2, 0.34 + rnd() * 0.36));
  }
  mesh.receiveShadow = true; mesh.castShadow = true; mesh.frustumCulled = false;
  return mesh;
}
scene.add(gravel(90000, 34, 17, 6, 0));

// ---- things on the court
const pattern = boulePattern();
const shade = softDisc("rgba(20,10,4,");
function grounded(mesh, r) {
  mesh.castShadow = mesh.receiveShadow = true;
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(r * 3.4, r * 3.4).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false, opacity: 0.85, toneMapped: false }));
  contact.renderOrder = 1;
  scene.add(mesh, contact);
  return {
    mesh, r,
    /** Places it: x and z on the court, y above the ground, and how it has rolled. */
    at(x, z, y = 0, roll) {
      mesh.position.set(x, r * 0.965 + y, z);
      if (roll) mesh.quaternion.copy(roll);
      contact.position.set(x, 0.03, z);
      contact.material.opacity = 0.85 * Math.max(0, 1 - y / (r * 2.5));
      contact.visible = mesh.visible = true;
    },
    hide() { mesh.visible = contact.visible = false; },
  };
}
export function boule(tint = "#cfd2d6", roughness = 0.24, turn = 0) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(R, 128, 96),
    new THREE.MeshPhysicalMaterial({ color: tint, metalness: 1, roughness, roughnessMap: pattern.rough, bumpMap: pattern.bump, bumpScale: 4.5, envMapIntensity: 1.5 }));
  mesh.rotation.set(turn, turn * 1.7, turn * 0.6);
  return grounded(mesh, R);
}
export function jack(color = "#e8b266") {
  return grounded(new THREE.Mesh(new THREE.SphereGeometry(JACK_R, 64, 48),
    new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.3, bumpMap: pattern.wood, bumpScale: 0.5 })), JACK_R);
}
/** The string that separates two courts, held by nails. */
export function cord(x1, z1, x2, z2, color = "#f1e7d6") {
  const a = new THREE.Vector3(x1, 0.07, z1), b = new THREE.Vector3(x2, 0.07, z2), len = a.distanceTo(b);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, len, 10), new THREE.MeshStandardMaterial({ color, roughness: 0.8 }));
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  mesh.castShadow = true;
  scene.add(mesh);
  return mesh;
}

// ---- far away: the trees and the lights of the party, always out of focus
const party = new THREE.Group();
{
  const rnd = seeded(21), trunk = new THREE.MeshStandardMaterial({ color: "#3a2718", roughness: 1 });
  const leaf = new THREE.MeshStandardMaterial({ color: "#3d4a1c", roughness: 1 });
  for (let i = 0; i < 16; i++) {
    const x = -58 + i * 8 + rnd() * 3, z = -34 - rnd() * 12, h = 11 + rnd() * 4;
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.75, h, 10), trunk);
    t.position.set(x, h / 2, z); party.add(t);
    for (let k = 0; k < 7; k++) {
      const l = new THREE.Mesh(new THREE.SphereGeometry(2.6 + rnd() * 2, 14, 10), leaf);
      l.position.set(x + (rnd() - 0.5) * 8, h + (rnd() - 0.2) * 5, z + (rnd() - 0.5) * 4); party.add(l);
    }
  }
  const board = new THREE.Mesh(new THREE.BoxGeometry(160, 1.6, 0.5), new THREE.MeshStandardMaterial({ color: "#7a4f2b", roughness: 0.8 }));
  board.position.set(0, 0.8, -15); board.receiveShadow = true; party.add(board);
  const bulb = softDisc("rgba(255,255,255,", 0.82);
  for (let row = 0; row < 3; row++) for (let i = 0; i < 26; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: bulb, color: new THREE.Color("#ffb45e").multiplyScalar(2.6 + rnd() * 2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    const x = -48 + i * 4 + row * 1.3;
    s.position.set(x, 6.4 + row * 1.7 + 1.5 * Math.cos((i % 13) / 13 * 6.28), -24 - row * 3);
    s.scale.setScalar(0.75); party.add(s);
  }
}
scene.add(party);

// ---- dust and small stones thrown up where a boule lands
const puffMap = puff();
export function burst(seed, n = 46, stones = 40) {
  const rnd = seeded(seed), group = new THREE.Group();
  const clouds = Array.from({ length: n }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffMap, color: "#e09a62", transparent: true, depthWrite: false, opacity: 0, rotation: rnd() * 6.3 }));
    s.userData = { a: rnd() * 6.283, v: 0.5 + rnd() * 1.6, up: 0.25 + rnd() * 1.1, size: 0.35 + rnd() * 0.9, life: 0.9 + rnd() * 1.6 };
    group.add(s); return s;
  });
  const bits = Array.from({ length: stones }, () => {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.008 + 0.026 * rnd() ** 2, 0), new THREE.MeshStandardMaterial({ color: "#b98e62", roughness: 0.9 }));
    m.userData = { a: rnd() * 6.283, v: 0.7 + rnd() * 2.4, up: 1.6 + rnd() * 3.4 };
    m.castShadow = true; group.add(m); return m;
  });
  scene.add(group);
  /** age in seconds since the impact; push bends the cloud along x */
  return (x, z, age, push = 0, strength = 1) => {
    group.visible = age > 0 && age < 3;
    if (!group.visible) return;
    for (const s of clouds) {
      const { a, v, up, size, life } = s.userData, k = age / life, out = v * (1 - Math.exp(-age * 2.6)) / 1.6;
      s.position.set(x + Math.cos(a) * out + push * age * 0.4, 0.06 + up * (1 - Math.exp(-age * 2)) * 0.55, z + Math.sin(a) * out);
      s.scale.setScalar(size * (0.35 + 1.5 * Math.sqrt(Math.min(k, 1))));
      s.material.opacity = strength * 0.15 * Math.max(0, 1 - k) * Math.min(1, age * 16);
    }
    for (const m of bits) {
      const { a, v, up } = m.userData, y = up * age - 4.9 * age * age;
      m.visible = y > -0.05;
      m.position.set(x + Math.cos(a) * v * age + push * age, 0.05 + Math.max(0, y), z + Math.sin(a) * v * age);
      m.rotation.set(age * 9 * v, age * 7, 0);
    }
  };
}
// Motes drifting in the low sun
const motes = new THREE.Group();
{
  const rnd = seeded(5), dot = softDisc("rgba(255,255,255,");
  for (let i = 0; i < 90; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: "#ffd9a8", transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.userData = { x: rnd() * 18 - 5, y: rnd() * 2.4, z: rnd() * 9 - 5, p: rnd() * 6.3 };
    s.scale.setScalar(0.012 + rnd() * 0.022); motes.add(s);
  }
  scene.add(motes);
}
const drift = (t) => { for (const s of motes.children) { const u = s.userData; s.position.set(u.x + Math.sin(t * 0.3 + u.p) * 0.4, u.y + Math.sin(t * 0.5 + u.p * 2) * 0.15, u.z + t * 0.06); } };

// ---- the lens
const half = { type: THREE.HalfFloatType, colorSpace: THREE.LinearSRGBColorSpace };
const shotTarget = new THREE.WebGLRenderTarget(W, H, half);
const sum = new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType, depthBuffer: false });
const addMaterial = new THREE.ShaderMaterial({
  uniforms: { map: { value: shotTarget.texture }, k: { value: 1 } }, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false, transparent: true,
  vertexShader: "varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }",
  // A glint seen by a wide lens would break into one dot per sample: what is brighter than the scene
  // is spread over a few pixels, the rest of the picture stays as sharp as it was drawn
  fragmentShader: `uniform sampler2D map; uniform float k; varying vec2 u;
    vec3 glint(vec2 at){ return max(min(texture2D(map,u+at/vec2(${W}.,${H}.)).rgb,vec3(20.))-1.2,0.); }
    void main(){
      vec3 c=min(texture2D(map,u).rgb,vec3(1.2)), g=glint(vec2(0.))*.14;
      for(int i=0;i<6;i++){ float a=float(i)*1.0472; vec2 d=vec2(cos(a),sin(a)); g+=glint(d*2.)*.09+glint(vec2(-d.y,d.x)*4.)*.0533; }
      gl_FragColor=vec4((c+g)*k,k); }`,
});
const addQuad = new FullScreenQuad(addMaterial);
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W, H, half));
composer.addPass(new TexturePass(sum.texture));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), 0.3, 0.8, 1.05));
composer.addPass(new OutputPass());

const GOLDEN = Math.PI * (3 - Math.sqrt(5));
/**
 * One frame. pose(t) places everything and sets the camera; the shutter stays open for `shutter`
 * seconds; `aperture` is the lens radius and `focus` the point that stays sharp.
 */
export function photograph(pose, t, { samples = 48, shutter = 1 / 60, exposure = 1 } = {}) {
  renderer.toneMappingExposure = exposure;
  renderer.setRenderTarget(sum); renderer.setClearColor(0, 0); renderer.clear();
  addMaterial.uniforms.k.value = 1 / samples;
  const right = new THREE.Vector3(), up = new THREE.Vector3(), eye = new THREE.Vector3(), dir = new THREE.Vector3();
  for (let i = 0; i < samples; i++) {
    const s = t + ((i * 0.618034) % 1 - 0.5) * shutter;
    const { focus, aperture } = pose(s);
    drift(s);
    camera.updateMatrixWorld();
    camera.matrixWorld.extractBasis(right, up, dir);
    const dist = Math.abs(eye.copy(focus).sub(camera.position).dot(dir));
    const r = aperture * Math.sqrt((i + 0.5) / samples), a = i * GOLDEN, dx = Math.cos(a) * r, dy = Math.sin(a) * r;
    camera.position.addScaledVector(right, dx).addScaledVector(up, dy);
    const px = H / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / dist;
    camera.setViewOffset(W, H, -dx * px + ((i * 0.7549) % 1) - 0.5, dy * px + ((i * 0.5698) % 1) - 0.5, W, H);
    sun.target.position.copy(focus).setY(0);
    const sa = i * GOLDEN * 1.7, sr = 0.32 * Math.sqrt(((i * 7) % samples + 0.5) / samples);
    sun.position.copy(SUN).add(sun.target.position).add(eye.set(Math.cos(sa) * sr, Math.sin(sa) * sr, 0));
    renderer.setRenderTarget(shotTarget); renderer.setClearColor(0, 1); renderer.clear(); renderer.render(scene, camera);
    renderer.autoClear = false; renderer.setRenderTarget(sum); addQuad.render(renderer); renderer.autoClear = true;
  }
  camera.clearViewOffset();
  renderer.setRenderTarget(null);
  composer.render();
  return canvas;
}
