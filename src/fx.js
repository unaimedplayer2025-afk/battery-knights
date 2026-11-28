// Sparks, shockwave rings, sword trail, red laser bolts, battery cells, boss telegraphs.
import * as THREE from 'three';
export function buildFX(scene) {
  const N = 900, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N);
  const vel = new Float32Array(N * 3), life = new Float32Array(N), grav = new Float32Array(N); let head = 0;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const pts = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
    vertexShader: 'attribute float size; varying vec3 vC; void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * 300.0 / -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 vC; void main(){ float d = length(gl_PointCoord-0.5); if (d>0.5) discard; gl_FragColor = vec4(vC * (1.0 - d*1.6), 1.0); }',
  }));
  pts.frustumCulled = false; scene.add(pts);
  const C = new THREE.Color();
  function burst(p, n, color, spd = 8, sz = 0.12, up = 2, gr = 18, lt = 0.5) {
    C.set(color);
    for (let k = 0; k < n; k++) {
      const i = head; head = (head + 1) % N;
      pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
      const a = Math.random() * 6.28, b = Math.random() * 2 - 1, s = spd * (0.3 + Math.random()), q = Math.sqrt(1 - b * b);
      vel[i * 3] = Math.cos(a) * q * s; vel[i * 3 + 1] = b * s + up; vel[i * 3 + 2] = Math.sin(a) * q * s;
      const f = 2 + Math.random() * 2; col[i * 3] = C.r * f; col[i * 3 + 1] = C.g * f; col[i * 3 + 2] = C.b * f;
      size[i] = sz * (0.5 + Math.random()); life[i] = lt * (0.5 + Math.random()); grav[i] = gr;
    }
  }
  const rings = [];
  const ringGeo = new THREE.RingGeometry(0.85, 1, 48); ringGeo.rotateX(-Math.PI / 2);
  for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0x66ccff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false })); m.visible = false; scene.add(m); rings.push({ m, t: 0, d: 0, r: 0 }); }
  let ri = 0;
  function ring(p, r, color = 0x66ccff, d = 0.5) { const R = rings[ri]; ri = (ri + 1) % rings.length; R.m.position.set(p.x, 0.08, p.z); R.m.material.color.set(color).multiplyScalar(3); R.t = 0; R.d = d; R.r = r; R.m.visible = true; }
  // sword trail ribbon
  const TN = 14, trailPos = new Float32Array(TN * 2 * 3), trailA = new Float32Array(TN * 2);
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(trailPos, 3)); tg.setAttribute('a', new THREE.BufferAttribute(trailA, 1));
  const idx = []; for (let i = 0; i < TN - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } tg.setIndex(idx);
  const trailU = { uC: { value: new THREE.Color(1.5, 1.8, 2.4) } };
  const trail = new THREE.Mesh(tg, new THREE.ShaderMaterial({ uniforms: trailU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'attribute float a; varying float vA; void main(){ vA = a; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 uC; varying float vA; void main(){ gl_FragColor = vec4(uC * vA, vA); }' }));
  trail.frustumCulled = false; scene.add(trail);
  const samples = []; const tA = new THREE.Vector3(), tB = new THREE.Vector3();
  const boltGeo = new THREE.CapsuleGeometry(0.06, 0.7, 2, 6); boltGeo.rotateX(Math.PI / 2);
  const boltMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 0.3, 0.2), toneMapped: false });
  const bolts = []; for (let i = 0; i < 24; i++) { const m = new THREE.Mesh(boltGeo, boltMat); m.visible = false; scene.add(m); bolts.push({ m, v: new THREE.Vector3(), t: 0, on: false }); }
  const cellGeo = new THREE.BoxGeometry(0.22, 0.34, 0.22), cellMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 1.6, 4), toneMapped: false });
  const cells = []; for (let i = 0; i < 20; i++) { const m = new THREE.Mesh(cellGeo, cellMat); m.visible = false; scene.add(m); cells.push({ m, on: false, t: 0 }); }
  const tel = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 0.2, 0.1), transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false }));
  tel.visible = false; scene.add(tel);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1, 8).translate(0, 0.5, 0).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 0.4, 0.2), toneMapped: false, transparent: true, opacity: 0.9 }));
  beam.visible = false; scene.add(beam);
  const aimProto = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1, 4).translate(0, 0.5, 0).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.1, 0.1), toneMapped: false, transparent: true, opacity: 0.6 }));
  const aims = []; for (let i = 0; i < 8; i++) { const m = aimProto.clone(); m.visible = false; scene.add(m); aims.push(m); }
  return {
    burst, ring, tel, beam, aims, bolts, cells, trailU,
    fireBolt(from, dir) { const b = bolts.find((x) => !x.on); if (!b) return; b.on = true; b.t = 0; b.m.visible = true; b.m.position.copy(from); b.v.copy(dir).multiplyScalar(19); b.m.lookAt(from.clone().add(dir)); },
    dropCell(p) { const c = cells.find((x) => !x.on); if (!c) return; c.on = true; c.t = 0; c.m.visible = true; c.m.position.set(p.x, 0.4, p.z); },
    trailSample(on, a, b) {
      if (on) { a.getWorldPosition(tA); b.getWorldPosition(tB); samples.unshift([tA.clone(), tB.clone(), 1]); }
      for (const s of samples) s[2] -= 0.12;
      while (samples.length > TN || (samples.length && samples[samples.length - 1][2] <= 0)) samples.pop();
      for (let i = 0; i < TN; i++) {
        const s = samples[Math.min(i, samples.length - 1)];
        if (!s) { trailA[i * 2] = trailA[i * 2 + 1] = 0; continue; }
        trailPos.set([s[0].x, s[0].y, s[0].z, s[1].x, s[1].y, s[1].z], i * 6);
        const al = i < samples.length ? Math.max(0, s[2]) * (1 - i / TN) : 0; trailA[i * 2] = al * 0.3; trailA[i * 2 + 1] = al;
      }
      tg.attributes.position.needsUpdate = true; tg.attributes.a.needsUpdate = true;
    },
    update(dt) {
      for (let i = 0; i < N; i++) {
        if (life[i] <= 0) { size[i] = 0; continue; }
        life[i] -= dt; vel[i * 3 + 1] -= grav[i] * dt;
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        if (pos[i * 3 + 1] < 0.02) { pos[i * 3 + 1] = 0.02; vel[i * 3 + 1] *= -0.3; }
        if (life[i] < 0.15) size[i] *= 0.85;
      }
      g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; g.attributes.size.needsUpdate = true;
      for (const R of rings) { if (!R.m.visible) continue; R.t += dt; const k = R.t / R.d; if (k >= 1) { R.m.visible = false; continue; } const s = R.r * (0.2 + 0.8 * Math.sqrt(k)); R.m.scale.set(s, 1, s); R.m.material.opacity = 1 - k; }
      for (const c of cells) if (c.on) { c.t += dt; c.m.rotation.y += dt * 3; c.m.position.y = 0.4 + Math.sin(c.t * 4) * 0.1; if (c.t > 14) { c.on = false; c.m.visible = false; } }
    },
  };
}
