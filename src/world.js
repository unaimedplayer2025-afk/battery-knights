// Ruined, rain-soaked grey stone town: wet cobbles, broken houses, cross banners, pikes, rubble, rain, ash and fog.
import * as THREE from 'three';
import { texCanvas, mk } from './chars.js';

export const ARENA_R = 30;
export function buildWorld(scene) {
  const upd = [];
  const tl = new THREE.TextureLoader();
  const tex = (f, rep, srgb) => { const t = tl.load(new URL('../assets/tex/' + f, import.meta.url).href); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  scene.background = new THREE.Color(0x3a3f45);
  scene.fog = new THREE.FogExp2(0x4a5058, 0.022);
  // sky dome: overcast gradient
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'varying vec3 vP; void main(){ float h = normalize(vP).y; vec3 c = mix(vec3(0.29,0.31,0.34), vec3(0.16,0.17,0.2), smoothstep(0.0,0.6,h)); gl_FragColor = vec4(c,1.0); }',
  }));
  scene.add(sky);
  scene.add(new THREE.HemisphereLight(0x8a96a8, 0x1c1e22, 0.9));
  const sun = new THREE.DirectionalLight(0xb8c4d8, 1.6); sun.position.set(-20, 35, 15); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); const sc = sun.shadow.camera; sc.left = sc.bottom = -25; sc.right = sc.top = 25; sc.far = 100; sun.shadow.bias = -0.0008;
  scene.add(sun); scene.add(sun.target);
  // wet cobbles
  const cob = new THREE.MeshStandardMaterial({ map: tex('Rock051_Color.jpg', 26, true), normalMap: tex('Rock051_NormalGL.jpg', 26), roughnessMap: tex('Rock051_Roughness.jpg', 26), color: 0x6d7075, roughness: 0.35, metalness: 0.25, envMapIntensity: 1.6 });
  cob.normalScale.set(1.4, 1.4);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), cob); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  // puddles: mirror-ish dark patches
  const pud = new THREE.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.04, metalness: 0.7, envMapIntensity: 2.5, transparent: true, opacity: 0.45 });
  for (let i = 0; i < 26; i++) { const r = 1 + Math.random() * 2.5, a = Math.random() * 6.28, d = Math.random() * ARENA_R; const p = mk(new THREE.CircleGeometry(r, 20), pud, scene, [Math.cos(a) * d, 0.012, Math.sin(a) * d], [-Math.PI / 2, 0, 0], [1, 0.5 + Math.random() * 0.6, 1]); p.castShadow = false; p.receiveShadow = true; }
  // houses
  const wallMat = new THREE.MeshStandardMaterial({ map: tex('Rock035_Color.jpg', 2, true), color: 0x8d8f94, roughness: 0.75 });
  const wallDark = new THREE.MeshStandardMaterial({ map: tex('Rock035_Color.jpg', 2, true), color: 0x55575c, roughness: 0.8 });
  const voidMat = new THREE.MeshBasicMaterial({ color: 0x07080a });
  const beam = new THREE.MeshStandardMaterial({ color: 0x1e1a17, roughness: 0.9 });
  const exits = [0, Math.PI / 2, Math.PI, Math.PI * 1.5].map((a) => a + 0.4);
  const house = (x, z, rot, w, d, h, far) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; scene.add(g);
    const m = far ? wallDark : wallMat;
    mk(new THREE.BoxGeometry(w, h, d), m, g, [0, h / 2, 0]).receiveShadow = true;
    // broken jagged top
    for (let i = 0; i < 4; i++) { const bw = w / 4; const bh = Math.random() * 2.5; if (Math.random() < 0.6) mk(new THREE.BoxGeometry(bw * 0.95, bh, d * 0.9), m, g, [-w / 2 + bw * (i + 0.5), h + bh / 2, 0]); }
    // gable remains
    if (Math.random() < 0.5) { const tri = new THREE.CylinderGeometry(0.01, w * 0.6, 2.4, 3, 1); mk(tri, m, g, [w * 0.15, h + 1.2, 0], [Math.PI / 2, 0, Math.PI / 6], [1, d * 0.4, 1]); }
    // windows & door facing arena (+z local)
    const rows = Math.floor(h / 3);
    for (let r = 0; r < rows; r++) for (let c = 0; c < Math.floor(w / 2.4); c++) {
      if (Math.random() < 0.2) continue;
      const wx = -w / 2 + 1.2 + c * 2.4, wy = 2 + r * 3;
      mk(new THREE.PlaneGeometry(0.9, 1.5), voidMat, g, [wx, wy, d / 2 + 0.02]).castShadow = false;
      if (r === 0 && Math.random() < 0.4) mk(new THREE.PlaneGeometry(0.9, 1.5), new THREE.MeshBasicMaterial({ color: 0x2c6cff, transparent: true, opacity: 0.25 }), g, [wx, wy, d / 2 + 0.03]).castShadow = false;
    }
    mk(new THREE.BoxGeometry(w + 0.2, 0.25, 0.25), beam, g, [0, 3.2, d / 2 + 0.1]);
    return g;
  };
  for (let i = 0; i < 26; i++) {
    const a = i / 26 * Math.PI * 2;
    if (exits.some((e) => Math.abs(Math.atan2(Math.sin(a - e), Math.cos(a - e))) < 0.17)) continue;
    const r = ARENA_R + 4 + Math.random() * 3;
    house(Math.cos(a) * r, Math.sin(a) * r, -a - Math.PI / 2, 6 + Math.random() * 3, 5, 5 + Math.random() * 6);
    if (Math.random() < 0.8) house(Math.cos(a) * (r + 10), Math.sin(a) * (r + 10), -a - Math.PI / 2, 7, 6, 8 + Math.random() * 8, true);
  }
  // distant cathedral spire in fog
  const spire = new THREE.Group(); spire.position.set(-20, 0, -75); scene.add(spire);
  mk(new THREE.BoxGeometry(10, 22, 10), wallDark, spire, [0, 11, 0]); mk(new THREE.ConeGeometry(5, 18, 4), wallDark, spire, [0, 31, 0], [0, Math.PI / 4, 0]);
  mk(new THREE.BoxGeometry(6, 16, 6), wallDark, spire, [14, 8, 4]);
  // rubble (instanced)
  const rubG = new THREE.DodecahedronGeometry(0.5, 0);
  const rub = new THREE.InstancedMesh(rubG, wallMat, 260); rub.castShadow = rub.receiveShadow = true;
  const M = new THREE.Matrix4();
  for (let i = 0; i < 260; i++) {
    const a = Math.random() * 6.28, d = i < 180 ? ARENA_R - 2 + Math.random() * 7 : Math.random() * ARENA_R * 0.9;
    const s = i < 180 ? 0.4 + Math.random() * 1.5 : 0.15 + Math.random() * 0.4;
    M.compose(new THREE.Vector3(Math.cos(a) * d, s * 0.2, Math.sin(a) * d), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 3, Math.random() * 3, 0)), new THREE.Vector3(s, s * 0.7, s));
    rub.setMatrixAt(i, M);
  }
  scene.add(rub);
  // broken columns / walls inside the square (also colliders)
  const colliders = [];
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * 6.28 + 0.2, d = 15 + Math.random() * 7, x = Math.cos(a) * d, z = Math.sin(a) * d;
    const h = 1.5 + Math.random() * 4;
    mk(new THREE.CylinderGeometry(0.7, 0.8, h, 10), wallMat, scene, [x, h / 2, z]).receiveShadow = true;
    colliders.push({ x, z, r: 1.0 });
  }
  // banners: dark cloth with a pale cross, on tall poles; pikes and halberds stuck in the rubble
  const banTex = texCanvas(128, 256, (c, w, h) => {
    c.fillStyle = '#18171a'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 80; i++) { c.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '70,70,70'},0.18)`; c.fillRect(Math.random() * w, Math.random() * h, 3, 20); }
    c.fillStyle = '#8b8780'; c.fillRect(w / 2 - 8, 30, 16, 150); c.fillRect(26, 70, w - 52, 16);
    c.clearRect(0, h - 30, w, 30); c.fillStyle = '#18171a'; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(i * 32, h - 30); c.lineTo(i * 32 + 16, h - 4); c.lineTo(i * 32 + 32, h - 30); c.fill(); }
  });
  const banMat = new THREE.MeshStandardMaterial({ map: banTex, side: THREE.DoubleSide, roughness: 0.9, alphaTest: 0.5, transparent: false });
  const pole = new THREE.MeshStandardMaterial({ color: 0x241f1b, roughness: 0.8 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x777b80, metalness: 0.9, roughness: 0.35 });
  const banners = [];
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * 6.28 + 0.15, d = ARENA_R - 3 - Math.random() * 3;
    const g = new THREE.Group(); g.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); g.rotation.y = -a + Math.PI / 2; scene.add(g);
    mk(new THREE.CylinderGeometry(0.06, 0.07, 9, 6), pole, g, [0, 4.5, 0]);
    mk(new THREE.ConeGeometry(0.1, 0.5, 4), steel, g, [0, 9.2, 0]);
    mk(new THREE.CylinderGeometry(0.04, 0.04, 1.8, 5), pole, g, [0, 8.4, 0], [0, 0, Math.PI / 2]);
    const bg = new THREE.PlaneGeometry(1.7, 3.6, 4, 8); bg.translate(0, -1.8, 0);
    const b = mk(bg, banMat, g, [0, 8.4, 0.05]); b.userData.rest = Float32Array.from(bg.attributes.position.array); b.userData.ph = Math.random() * 6; banners.push(b);
  }
  for (let i = 0; i < 24; i++) {
    const a = Math.random() * 6.28, d = ARENA_R - 1 + Math.random() * 4;
    const g = new THREE.Group(); g.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); g.rotation.set((Math.random() - 0.5) * 0.5, Math.random() * 6, (Math.random() - 0.5) * 0.5); scene.add(g);
    mk(new THREE.CylinderGeometry(0.035, 0.04, 5, 5), pole, g, [0, 2.5, 0]);
    if (Math.random() < 0.5) mk(new THREE.ConeGeometry(0.07, 0.6, 4), steel, g, [0, 5.2, 0]);
    else mk(new THREE.BoxGeometry(0.5, 0.5, 0.03), steel, g, [0.2, 4.7, 0]);
  }
  upd.push((t) => {
    for (const b of banners) {
      const p = b.geometry.attributes.position, r = b.userData.rest;
      for (let i = 0; i < p.count; i++) { const y = r[i * 3 + 1], v = -y / 3.6; p.setZ(i, Math.sin(t * 1.6 + b.userData.ph + v * 3 + r[i * 3] * 1.5) * 0.25 * v); }
      p.needsUpdate = true;
    }
  });
  // rain: GPU-animated streaks around the camera
  const RN = (typeof location !== "undefined" && /(?:^|[?&])cap=/.test(location.search)) ? 1600 : 5000, rp = new Float32Array(RN * 6), rs = new Float32Array(RN * 2);
  for (let i = 0; i < RN; i++) { const x = (Math.random() - 0.5) * 60, y = Math.random() * 30, z = (Math.random() - 0.5) * 60; rp.set([x, y, z, x, y, z], i * 6); rs[i * 2] = 0; rs[i * 2 + 1] = 1; }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rg.setAttribute('aEnd', new THREE.BufferAttribute(rs, 1));
  const rainU = { uT: { value: 0 }, uC: { value: new THREE.Vector3() } };
  const rain = new THREE.LineSegments(rg, new THREE.ShaderMaterial({
    uniforms: rainU, transparent: true, depthWrite: false, fog: false,
    vertexShader: `uniform float uT; uniform vec3 uC; attribute float aEnd; varying float vA;
      void main(){ vec3 p = position; p.y = mod(p.y - uT * 22.0, 30.0); p.x = uC.x + mod(p.x - uC.x + 30.0, 60.0) - 30.0; p.z = uC.z + mod(p.z - uC.z + 30.0, 60.0) - 30.0;
        p += vec3(0.25, 0.9, 0.12) * aEnd; vA = 1.0 - smoothstep(10.0, 40.0, distance(p, uC)); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: 'varying float vA; void main(){ gl_FragColor = vec4(0.72,0.78,0.86, 0.32 * vA); }',
  }));
  rain.frustumCulled = false; scene.add(rain);
  // ash / embers drifting
  const AN = (typeof location !== "undefined" && /(?:^|[?&])cap=/.test(location.search)) ? 180 : 700, ap = new Float32Array(AN * 3); for (let i = 0; i < AN * 3; i++) ap[i] = (Math.random() - 0.5) * 60;
  const ag = new THREE.BufferGeometry(); ag.setAttribute('position', new THREE.BufferAttribute(ap, 3));
  const ash = new THREE.Points(ag, new THREE.ShaderMaterial({
    uniforms: rainU, transparent: true, depthWrite: false, fog: false,
    vertexShader: `uniform float uT; uniform vec3 uC; varying float vA; void main(){ vec3 p = position; p.y = mod(p.y + 30.0 - uT * 0.6, 20.0); p.x = uC.x + mod(p.x + sin(uT*0.3+p.y)*2.0 - uC.x + 30.0, 60.0) - 30.0; p.z = uC.z + mod(p.z - uC.z + 30.0, 60.0) - 30.0;
      vec4 mv = viewMatrix * vec4(p,1.0); gl_PointSize = min(5.0, 50.0 / -mv.z); vA = (1.0 - smoothstep(10.0, 35.0, -mv.z)) * smoothstep(2.0, 5.0, -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(0.6,0.6,0.62, (0.5 - d) * vA); }',
  }));
  ash.frustumCulled = false; scene.add(ash);
  // low fog sprites hugging the ground
  const fogT = texCanvas(128, 128, (c, w, h) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  const fogs = [];
  const FOGN = (typeof location !== "undefined" && /(?:^|[?&])cap=/.test(location.search)) ? 8 : 18;
  for (let i = 0; i < FOGN; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: fogT, color: 0x9aa2ac, transparent: true, opacity: 0.18, depthWrite: false })); const a = Math.random() * 6.28, d = 6 + Math.random() * 28; sp.position.set(Math.cos(a) * d, 1.2, Math.sin(a) * d); sp.scale.set(16, 5, 1); sp.userData.v = (Math.random() - 0.5) * 0.6; scene.add(sp); fogs.push(sp); }
  upd.push((t, dt) => { for (const f of fogs) { f.position.x += f.userData.v * dt; if (Math.abs(f.position.x) > 40) f.userData.v *= -1; } });
  const exitPts = exits.map((a) => new THREE.Vector3(Math.cos(a) * (ARENA_R + 6), 0, Math.sin(a) * (ARENA_R + 6)));
  return {
    sun, exits: exitPts, colliders,
    update(t, dt, cam, focus) {
      rainU.uT.value = t; rainU.uC.value.copy(cam);
      for (const f of upd) f(t, dt);
      sun.position.set(focus.x - 20, 35, focus.z + 15); sun.target.position.copy(focus);
    },
  };
}
