// Rigged CC0 Quaternius body + Universal Animation Library clips, dressed in code:
//  - knights: rusted plate, great helm, wrapped chains, glowing blue chest battery pack, cross shield / big sword, purple cape (lead)
//  - SpaceNet troopers: long coat, steel face mask, red goggle eyes, tall top hat, blue-lit mechanical parts
//  - the SpaceNet boss machine is fully procedural (no skeleton), animated in main.js
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const base = new URL('../assets/models/', import.meta.url).href;
const [bodyG, animG] = await Promise.all(['hero_body.glb', 'anims.glb'].map((f) => loader.loadAsync(base + f)));
export const CLIPS = {};
for (const c of animG.animations) {
  c.tracks = c.tracks.filter((t) => !t.name.startsWith('root.') && (t.name.endsWith('.quaternion') || t.name === 'pelvis.position'));
  CLIPS[c.name] = c;
}

export class Rig {
  constructor(model) { this.mixer = new THREE.AnimationMixer(model); this.cur = null; this.name = ''; }
  play(name, { fade = 0.12, loop = true, speed = 1, restart = false, at = 0 } = {}) {
    if (this.name === name && !restart) { this.cur.timeScale = speed; return; }
    const a = this.mixer.clipAction(CLIPS[name]);
    const prev = this.cur;
    if (prev === a) { a.reset(); a.time = at; a.timeScale = speed; return; }
    a.reset(); a.time = at; a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = !loop;
    a.timeScale = speed; a.setEffectiveWeight(1); a.play();
    if (prev) a.crossFadeFrom(prev, fade, false);
    this.cur = a; this.name = name;
  }
  update(dt) { this.mixer.update(dt); }
}

// ------------------------------------------------------------ helpers
export const furyU = { value: 0 }; // shared crack-glow amount for the lead knight
export function texCanvas(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
export function mk(geo, mat, parent, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) {
  const m = new THREE.Mesh(geo, mat); m.position.set(...pos); m.rotation.set(...rot); m.scale.set(...scl);
  m.castShadow = true; if (parent) parent.add(m); return m;
}
// glowing blue cracks spreading over a material when furyU rises
const CRACK = `
  float crN = sin(vCrP.x * 38.0 + sin(vCrP.y * 23.0) * 3.0) * sin(vCrP.y * 31.0 + sin(vCrP.z * 27.0 + vCrP.x * 9.0) * 3.0);
  float crL = 1.0 - smoothstep(0.0, 0.07, abs(crN));
  totalEmissiveRadiance += vec3(0.25, 1.1, 3.2) * crL * uFury * 1.6 + vec3(0.02, 0.08, 0.25) * uFury;`;
export function crackable(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uFury = furyU;
    sh.vertexShader = 'varying vec3 vCrP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvCrP = position;');
    sh.fragmentShader = 'varying vec3 vCrP;\nuniform float uFury;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + CRACK);
  };
  mat.customProgramCacheKey = () => 'crack';
  return mat;
}
function rustTex(r, g, b) {
  return texCanvas(256, 256, (c, w, h) => {
    c.fillStyle = `rgb(${r},${g},${b})`; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { const t = Math.random(); c.fillStyle = t < 0.3 ? 'rgba(110,52,22,0.22)' : t < 0.6 ? 'rgba(0,0,0,0.18)' : 'rgba(160,160,165,0.10)'; c.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 10, 2 + Math.random() * 8); }
    for (let i = 0; i < 40; i++) { c.strokeStyle = 'rgba(90,40,15,0.35)'; c.lineWidth = 1 + Math.random() * 3; const x = Math.random() * w; c.beginPath(); c.moveTo(x, Math.random() * h); c.lineTo(x + Math.random() * 6 - 3, Math.random() * h); c.stroke(); }
  });
}
const RUST = rustTex(60, 60, 64), RUST2 = rustTex(42, 42, 46);
function instance() {
  const model = SkeletonUtils.clone(bodyG.scene);
  const bones = {}; let body = null, best = 0; const meshes = [];
  model.traverse((o) => { if (o.isBone) bones[o.name] = o; if (o.isSkinnedMesh) { meshes.push(o); o.frustumCulled = false; o.castShadow = true; const n = o.geometry.attributes.position.count; if (n > best) { best = n; body = o; } } });
  for (const m of meshes) if (m !== body) m.visible = false; // face/eyes hidden under helms & masks
  model.updateMatrixWorld(true);
  const attach = (bone, obj) => {
    const b = bones[bone]; const inv = b.matrixWorld.clone().invert();
    obj.updateMatrix(); obj.matrix.premultiply(inv); obj.matrix.decompose(obj.position, obj.quaternion, obj.scale);
    b.add(obj); return obj;
  };
  const piece = (bone, pos, build) => { const g = new THREE.Group(); g.position.set(...pos); build(g); attach(bone, g); return g; };
  return { model, bones, body, attach, piece };
}

// shared geometries / materials
const G = {
  link: new THREE.TorusGeometry(0.032, 0.011, 5, 8),
  box: new THREE.BoxGeometry(1, 1, 1),
};
const linkMat = new THREE.MeshStandardMaterial({ color: 0x55504a, metalness: 0.9, roughness: 0.45 });
function chain(parent, a, b, n) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  for (let i = 0; i < n; i++) {
    const p = A.clone().lerp(B, i / (n - 1));
    const m = mk(G.link, linkMat, parent, [p.x, p.y, p.z]); m.castShadow = false;
    m.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), B.clone().sub(A).normalize()); if (i % 2) m.rotateX(Math.PI / 2);
  }
}
function crossTex(bg, fg) {
  return texCanvas(128, 160, (c, w, h) => {
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 200; i++) { c.fillStyle = `rgba(0,0,0,${Math.random() * 0.2})`; c.fillRect(Math.random() * w, Math.random() * h, 4, 4); }
    c.fillStyle = fg; c.fillRect(w / 2 - 9, 18, 18, h - 40); c.fillRect(18, h * 0.36, w - 36, 18);
  });
}
const SHIELD_TEX = crossTex('#1d1d20', '#7c7a74');
const packBars = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 1.6, 4.0), toneMapped: false });

// ------------------------------------------------------------ KNIGHT
export function buildKnight({ lead = false } = {}) {
  const root = new THREE.Group();
  const I = instance(); root.add(I.model);
  const plate = new THREE.MeshStandardMaterial({ map: lead ? RUST : RUST2, color: 0xffffff, metalness: 0.75, roughness: 0.55 });
  const dark = new THREE.MeshStandardMaterial({ map: RUST2, color: 0x9a9a9a, metalness: 0.7, roughness: 0.6 });
  const mail = new THREE.MeshStandardMaterial({ color: 0x3c3c40, metalness: 0.85, roughness: 0.5 });
  if (lead) { crackable(plate); crackable(dark); }
  I.body.material = new THREE.MeshStandardMaterial({ map: RUST2, color: 0x77777c, metalness: 0.8, roughness: 0.5 });
  if (lead) crackable(I.body.material);
  const { piece } = I;
  // great helm
  piece('Head', [0, 1.68, 0.0], (g) => {
    mk(new THREE.CylinderGeometry(0.135, 0.13, 0.27, 12), plate, g, [0, 0.0, 0.0]);
    mk(new THREE.CylinderGeometry(0.135, 0.135, 0.03, 12), dark, g, [0, 0.13, 0]);
    mk(new THREE.BoxGeometry(0.2, 0.018, 0.02), new THREE.MeshBasicMaterial({ color: 0x050505 }), g, [0, 0.03, 0.13]);
    mk(new THREE.BoxGeometry(0.018, 0.16, 0.02), dark, g, [0, -0.03, 0.135]);
    for (let i = 0; i < 6; i++) mk(new THREE.SphereGeometry(0.008, 4, 3), dark, g, [-0.05 + i * 0.02, -0.07, 0.13]);
  });
  // pauldrons, gorget, bracers, knees, chest
  for (const s of [-1, 1]) {
    const R = s < 0 ? '_r' : '_l';
    piece('upperarm' + R, [0.25 * s, 1.47, -0.04], (g) => {
      mk(new THREE.SphereGeometry(0.14, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), plate, g, [0, 0, 0], [0, 0, -0.45 * s], [1.2, 0.9, 1.15]);
      mk(new THREE.SphereGeometry(0.125, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.45), dark, g, [0.06 * s, -0.07, 0], [0, 0, -0.85 * s], [1.1, 0.8, 1.1]);
    });
    piece('lowerarm' + R, [0.6 * s, 1.455, -0.07], (g) => mk(new THREE.CylinderGeometry(0.055, 0.048, 0.22, 8), plate, g, [0, 0, 0], [0, 0, Math.PI / 2]));
    piece('calf' + R, [0.114 * s, 0.54, 0.03], (g) => mk(new THREE.SphereGeometry(0.07, 8, 6), plate, g, [0, 0, 0], [0, 0, 0], [1, 1.1, 0.75]));
    piece('calf' + R, [0.114 * s, 0.3, 0.01], (g) => mk(new THREE.CylinderGeometry(0.068, 0.058, 0.3, 8), dark, g));
    piece('thigh' + R, [0.11 * s, 0.78, 0.0], (g) => mk(new THREE.CylinderGeometry(0.09, 0.08, 0.3, 8), mail, g));
  }
  piece('pelvis', [0, 0.95, -0.02], (g) => {
    mk(new THREE.CylinderGeometry(0.19, 0.24, 0.3, 12), mail, g, [0, -0.08, 0], [0, 0, 0], [1, 1, 0.85]);
    mk(new THREE.CylinderGeometry(0.18, 0.185, 0.07, 12), new THREE.MeshStandardMaterial({ color: 0x241c16, roughness: 0.9 }), g, [0, 0.06, 0], [0, 0, 0], [1.05, 1, 0.85]);
  });
  let pack, packMat;
  piece('spine_03', [0, 1.3, 0.0], (g) => {
    mk(new THREE.SphereGeometry(0.21, 12, 8), plate, g, [0, 0.0, 0.02], [0, 0, 0], [1.1, 1.05, 0.8]);
    mk(new THREE.CylinderGeometry(0.11, 0.17, 0.1, 12), dark, g, [0, 0.18, -0.02]);
    // battery pack: rectangular housing + glowing blue light bars
    pack = new THREE.Group(); pack.position.set(0, 0.0, 0.19); g.add(pack);
    mk(new THREE.BoxGeometry(0.2, 0.22, 0.07), dark, pack);
    packMat = packBars.clone();
    for (let i = 0; i < 4; i++) { const b = mk(new THREE.BoxGeometry(0.15, 0.025, 0.02), packMat, pack, [0, 0.07 - i * 0.047, 0.04]); b.castShadow = false; }
    for (const s of [-1, 1]) mk(new THREE.CylinderGeometry(0.012, 0.012, 0.26, 5), linkMat, pack, [0.115 * s, 0, 0.02]);
    // chains wrapped over the body
    chain(g, [-0.22, 0.2, 0.12], [0.2, -0.22, 0.17], 12);
    chain(g, [0.22, 0.2, 0.12], [-0.18, -0.2, 0.17], 11);
    chain(g, [-0.24, 0.14, -0.1], [0.22, -0.2, -0.14], 10);
  });
  piece('pelvis', [0, 0.98, 0.0], (g) => chain(g, [-0.2, 0.04, 0.16], [0.2, -0.06, 0.16], 10));
  const packLight = new THREE.PointLight(0x3aa0ff, lead ? 2.4 : 0, 3.2, 2); packLight.position.set(0, 1.3, 0.45); root.add(packLight);

  let sword, tipA, tipB, shield = null, cape = null, bladeMat;
  sword = new THREE.Group(); sword.position.set(-0.79, 1.44, -0.03); sword.rotation.set(0, Math.PI / 2, 0);
  const steel = new THREE.MeshStandardMaterial({ color: 0x8c9096, metalness: 0.95, roughness: 0.3 });
  bladeMat = steel;
  mk(new THREE.CylinderGeometry(0.02, 0.02, lead ? 0.28 : 0.18, 6), new THREE.MeshStandardMaterial({ color: 0x1b1612 }), sword, [0, 0, -0.03], [Math.PI / 2, 0, 0]);
  mk(new THREE.BoxGeometry(0.04, lead ? 0.36 : 0.24, 0.04), dark, sword, [0, 0, 0.1]);
  const bl = new THREE.BoxGeometry(0.02, lead ? 0.1 : 0.07, lead ? 1.25 : 0.8); bl.translate(0, 0, lead ? 0.75 : 0.52);
  mk(bl, steel, sword);
  tipA = new THREE.Object3D(); tipA.position.set(0, 0, 0.2); sword.add(tipA);
  tipB = new THREE.Object3D(); tipB.position.set(0, 0, lead ? 1.35 : 0.9); sword.add(tipB);
  I.attach('hand_r', sword);
  if (!lead) {
    shield = new THREE.Group(); shield.position.set(0.66, 1.42, 0.12);
    const sh = new THREE.BoxGeometry(0.5, 0.62, 0.04);
    mk(sh, [dark, dark, dark, dark, new THREE.MeshStandardMaterial({ map: SHIELD_TEX, metalness: 0.6, roughness: 0.6 }), dark], shield, [0, -0.05, 0.05]);
    I.attach('lowerarm_l', shield);
  } else {
    // long dark purple cape
    const capeTex = texCanvas(128, 256, (c, w, h) => {
      c.fillStyle = '#2a1234'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 50; i++) { c.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '80,40,90'},0.12)`; c.fillRect(Math.random() * w, 0, 2 + Math.random() * 6, h); }
      for (let i = 0; i < 14; i++) { c.fillStyle = '#000'; c.beginPath(); const x = Math.random() * w; c.moveTo(x - 6, h); c.lineTo(x, h - 10 - Math.random() * 26); c.lineTo(x + 6, h); c.fill(); }
    });
    const capeMat = new THREE.MeshStandardMaterial({ map: capeTex, roughness: 0.95, side: THREE.DoubleSide, alphaTest: 0.5, transparent: false });
    const hold = new THREE.Group(); hold.position.set(0, 1.47, -0.15);
    const cg = new THREE.PlaneGeometry(0.55, 1.4, 6, 12); cg.translate(0, -0.7, 0);
    cape = mk(cg, capeMat, hold); cape.frustumCulled = false; cape.userData.rest = Float32Array.from(cg.attributes.position.array);
    I.attach('spine_03', hold);
  }
  const rig = new Rig(I.model); rig.play('Sword_Idle');
  return { root, model: I.model, rig, sword, tipA, tipB, cape, pack, packMat, packLight, plate };
}
export function updateCape(k, speed, t) {
  if (!k.cape) return;
  const geo = k.cape.geometry, p = geo.attributes.position, rest = k.cape.userData.rest;
  const sw = Math.min(1, speed / 7);
  for (let i = 0; i < p.count; i++) {
    const x = rest[i * 3], y = rest[i * 3 + 1], v = -y / 1.4;
    const fl = Math.sin(t * (5 + sw * 9) + v * 5 + x * 6) * 0.035 * v * (0.5 + sw);
    p.setXYZ(i, x * (1 + v * 0.7), y + v * v * sw * 0.3, -(0.06 + v * v * (0.12 + sw * 0.55)) + fl - Math.abs(x) * 0.22 * v);
  }
  p.needsUpdate = true; geo.computeVertexNormals();
}

// ------------------------------------------------------------ SPACENET TROOPER
const coatTex = texCanvas(128, 256, (c, w, h) => {
  c.fillStyle = '#1a1716'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 300; i++) { c.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '70,60,55'},0.15)`; c.fillRect(Math.random() * w, Math.random() * h, 2, 8 + Math.random() * 20); }
});
const steelMask = new THREE.MeshStandardMaterial({ color: 0x6b6e74, metalness: 0.95, roughness: 0.35 });
const hatMat = new THREE.MeshStandardMaterial({ color: 0x101012, roughness: 0.55, metalness: 0.2 });
const brass = new THREE.MeshStandardMaterial({ color: 0x8a6a34, metalness: 0.9, roughness: 0.4 });
const blueLit = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.2, 3.0), toneMapped: false });
export function buildTrooper(kind = 'trooper') {
  const root = new THREE.Group();
  const I = instance(); root.add(I.model);
  const s = kind === 'runner' ? 0.92 : kind === 'gunner' ? 1.0 : 1.04;
  I.model.scale.setScalar(s);
  const coat = new THREE.MeshStandardMaterial({ map: coatTex, color: kind === 'runner' ? 0x6a5a50 : 0xffffff, roughness: 0.85, metalness: 0.1 });
  I.body.material = new THREE.MeshStandardMaterial({ color: 0x24201e, roughness: 0.8, metalness: 0.2 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.5, 0.25, 0.15), toneMapped: false });
  const { piece } = I;
  piece('Head', [0, 1.68, 0.0], (g) => {
    mk(new THREE.SphereGeometry(0.12, 10, 8), steelMask, g, [0, 0, 0.0], [0, 0, 0], [0.95, 1.08, 1.0]);
    for (const x of [-1, 1]) {
      mk(new THREE.CylinderGeometry(0.035, 0.035, 0.04, 10), brass, g, [0.045 * x, 0.02, 0.105], [Math.PI / 2, 0, 0]);
      mk(new THREE.CircleGeometry(0.027, 10), eyeMat, g, [0.045 * x, 0.02, 0.127]).castShadow = false;
    }
    mk(new THREE.BoxGeometry(0.11, 0.035, 0.03), brass, g, [0, -0.07, 0.1]);
    // tall top hat
    const tall = kind === 'gunner' ? 0.34 : 0.3;
    mk(new THREE.CylinderGeometry(0.2, 0.2, 0.018, 16), hatMat, g, [0, 0.105, 0]);
    mk(new THREE.CylinderGeometry(0.115, 0.105, tall, 14), hatMat, g, [0, 0.11 + tall / 2, 0]);
    mk(new THREE.CylinderGeometry(0.108, 0.108, 0.03, 14), kind === 'runner' ? new THREE.MeshBasicMaterial({ color: 0x7a1010 }) : blueLit, g, [0, 0.14, 0]).castShadow = false;
  });
  piece('pelvis', [0, 0.98, 0.0], (g) => {
    const cg = new THREE.CylinderGeometry(0.2, kind === 'runner' ? 0.3 : 0.38, 0.85, 12, 1, true); cg.translate(0, -0.38, 0);
    mk(cg, new THREE.MeshStandardMaterial({ map: coatTex, roughness: 0.9, side: THREE.DoubleSide }), g, [0, 0, -0.02], [0, 0, 0], [1, 1, 0.8]);
  });
  piece('spine_03', [0, 1.3, 0], (g) => {
    mk(new THREE.SphereGeometry(0.21, 10, 8), coat, g, [0, 0, 0], [0, 0, 0], [1.05, 1.1, 0.8]);
    mk(new THREE.BoxGeometry(0.16, 0.2, 0.08), brass, g, [0, 0.02, -0.19]);
    for (let i = 0; i < 3; i++) mk(new THREE.BoxGeometry(0.1, 0.02, 0.02), blueLit, g, [0, 0.08 - i * 0.06, -0.235]).castShadow = false;
    mk(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 6), steelMask, g, [0.08, 0.15, -0.2]);
    for (let i = 0; i < 4; i++) mk(new THREE.SphereGeometry(0.014, 5, 4), brass, g, [0.05, 0.12 - i * 0.07, 0.17]);
  });
  for (const sd of [-1, 1]) {
    const R = sd < 0 ? '_r' : '_l';
    piece('upperarm' + R, [0.24 * sd, 1.47, -0.03], (g) => mk(new THREE.SphereGeometry(0.11, 8, 6), coat, g, [0, 0, 0], [0, 0, 0], [1.2, 0.9, 1.1]));
    piece('lowerarm' + R, [0.58 * sd, 1.455, -0.07], (g) => { mk(new THREE.CylinderGeometry(0.05, 0.045, 0.2, 8), steelMask, g, [0, 0, 0], [0, 0, Math.PI / 2]); mk(new THREE.BoxGeometry(0.06, 0.02, 0.02), blueLit, g, [0, 0.05, 0]).castShadow = false; });
  }
  let muzzle = null;
  if (kind === 'gunner') {
    piece('lowerarm_r', [-0.66, 1.45, -0.05], (g) => {
      mk(new THREE.CylinderGeometry(0.06, 0.07, 0.36, 10), brass, g, [-0.12, 0, 0.02], [0, 0, Math.PI / 2]);
      mk(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 8), steelMask, g, [-0.33, 0, 0.02], [0, 0, Math.PI / 2]);
      mk(new THREE.SphereGeometry(0.03, 8, 6), eyeMat, g, [-0.4, 0, 0.02]);
      muzzle = new THREE.Object3D(); muzzle.position.set(-0.42, 0, 0.02); g.add(muzzle);
    });
  }
  const rig = new Rig(I.model); rig.play('Idle_Loop', { at: Math.random() });
  return { root, model: I.model, rig, muzzle, eyeMat };
}

// ------------------------------------------------------------ SPACENET BOSS MACHINE (procedural)
export function buildBoss() {
  const root = new THREE.Group();
  const iron = new THREE.MeshStandardMaterial({ map: RUST2, color: 0x8a8a90, metalness: 0.85, roughness: 0.45 });
  const ironD = new THREE.MeshStandardMaterial({ color: 0x1c1c20, metalness: 0.8, roughness: 0.5 });
  const red = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 0.3, 0.15), toneMapped: false });
  const core = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 1.4, 3.6), toneMapped: false });
  const hips = new THREE.Group(); hips.position.y = 3.6; root.add(hips);
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(1.05 * s, 0, 0); hips.add(hip);
    mk(new THREE.SphereGeometry(0.55, 12, 8), iron, hip);
    mk(new THREE.CylinderGeometry(0.42, 0.34, 1.9, 10), iron, hip, [0, -1.0, 0]);
    const knee = new THREE.Group(); knee.position.set(0, -1.9, 0); hip.add(knee);
    mk(new THREE.SphereGeometry(0.42, 10, 8), ironD, knee);
    mk(new THREE.CylinderGeometry(0.33, 0.48, 1.6, 10), iron, knee, [0, -0.8, 0]);
    mk(new THREE.BoxGeometry(1.0, 0.3, 1.4), ironD, knee, [0, -1.6, 0.2]);
    for (let i = 0; i < 3; i++) mk(new THREE.BoxGeometry(0.06, 0.06, 0.06), core, knee, [-0.25 + i * 0.25, -0.75, 0.37]).castShadow = false;
    legs.push({ hip, knee });
  }
  const torso = new THREE.Group(); torso.position.y = 0.6; hips.add(torso);
  mk(new THREE.BoxGeometry(2.6, 2.3, 1.7), iron, torso, [0, 1.2, 0]);
  mk(new THREE.BoxGeometry(2.8, 0.4, 1.9), ironD, torso, [0, 0.1, 0]);
  // long coat tails (steel plates)
  for (const s of [-1, 1]) mk(new THREE.BoxGeometry(1.1, 2.4, 0.1), ironD, torso, [0.62 * s, -1.0, -0.8], [0.15, 0, 0.06 * s]);
  // reactor core window
  const coreM = mk(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 16), core, torso, [0, 1.3, 0.87], [Math.PI / 2, 0, 0]); coreM.castShadow = false;
  mk(new THREE.TorusGeometry(0.48, 0.08, 6, 16), brass, torso, [0, 1.3, 0.9]);
  for (let i = 0; i < 5; i++) mk(new THREE.BoxGeometry(0.5, 0.06, 0.04), core, torso, [-0.85, 2.0 - i * 0.18, 0.86]).castShadow = false;
  for (let i = 0; i < 5; i++) mk(new THREE.BoxGeometry(0.5, 0.06, 0.04), core, torso, [0.85, 2.0 - i * 0.18, 0.86]).castShadow = false;
  for (let i = 0; i < 2; i++) mk(new THREE.CylinderGeometry(0.12, 0.12, 1.2, 8), brass, torso, [-0.6 + i * 1.2, 2.6, -0.7]); // smoke stacks
  // head: steel face with red goggles + giant top hat
  const head = new THREE.Group(); head.position.set(0, 2.55, 0.15); torso.add(head);
  mk(new THREE.BoxGeometry(1.1, 0.9, 0.9), steelMask, head, [0, 0.4, 0]);
  for (const s of [-1, 1]) {
    mk(new THREE.CylinderGeometry(0.22, 0.22, 0.25, 14), brass, head, [0.27 * s, 0.5, 0.45], [Math.PI / 2, 0, 0]);
    mk(new THREE.CircleGeometry(0.17, 14), red, head, [0.27 * s, 0.5, 0.58]).castShadow = false;
  }
  mk(new THREE.BoxGeometry(0.7, 0.12, 0.1), ironD, head, [0, 0.12, 0.46]);
  mk(new THREE.CylinderGeometry(1.0, 1.0, 0.08, 20), hatMat, head, [0, 0.88, 0]);
  mk(new THREE.CylinderGeometry(0.62, 0.58, 1.7, 18), hatMat, head, [0, 1.75, 0]);
  mk(new THREE.CylinderGeometry(0.6, 0.6, 0.16, 18), core, head, [0, 1.05, 0]).castShadow = false;
  const eyeLight = new THREE.PointLight(0xff2010, 6, 12, 1.6); eyeLight.position.set(0, 0.5, 1.2); head.add(eyeLight);
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(1.65 * s, 2.0, 0); torso.add(sh);
    mk(new THREE.SphereGeometry(0.6, 12, 8), iron, sh);
    mk(new THREE.CylinderGeometry(0.3, 0.28, 1.5, 10), iron, sh, [0, -0.85, 0]);
    const el = new THREE.Group(); el.position.set(0, -1.6, 0); sh.add(el);
    mk(new THREE.SphereGeometry(0.34, 10, 8), ironD, el);
    mk(new THREE.CylinderGeometry(0.28, 0.4, 1.4, 10), iron, el, [0, -0.75, 0]);
    // hammer fist
    const fist = mk(new THREE.BoxGeometry(0.95, 0.85, 0.95), ironD, el, [0, -1.75, 0]);
    for (let i = 0; i < 4; i++) mk(new THREE.ConeGeometry(0.1, 0.3, 5), brass, el, [-0.32 + i * 0.21, -2.25, 0.3], [Math.PI, 0, 0]);
    mk(new THREE.BoxGeometry(0.4, 0.06, 0.04), core, el, [0, -1.6, 0.49]).castShadow = false;
    arms.push({ sh, el, fist });
  }
  root.scale.setScalar(1.15);
  return { root, hips, torso, head, legs, arms, coreM, eyeLight, red, core };
}
