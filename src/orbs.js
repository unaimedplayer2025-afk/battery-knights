// Orb robots, fully procedural + instanced: riveted dark-green sphere, big red eye, two amber lights,
// spikes/bolts, two thin claw arms and two bird legs with talons. One draw call per part for the whole swarm.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const ORB_R = 0.3;
export function buildOrbs(scene, MAX = 48) {
  const R = ORB_R;
  const parts = [];
  const body = new THREE.SphereGeometry(R, 16, 12);
  parts.push(body);
  const band = new THREE.TorusGeometry(R * 1.0, R * 0.06, 5, 20); band.rotateX(Math.PI / 2); parts.push(band);
  const band2 = new THREE.TorusGeometry(R * 1.0, R * 0.05, 5, 20); band2.rotateY(Math.PI / 2); parts.push(band2);
  const dirs = [];
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; dirs.push(new THREE.Vector3(Math.cos(a), 0.55, Math.sin(a)).normalize()); }
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + 0.3; dirs.push(new THREE.Vector3(Math.cos(a) * 0.7, -0.2, Math.sin(a) * 0.7).normalize()); }
  dirs.push(new THREE.Vector3(0, 1, 0));
  for (const d of dirs) {
    if (d.z > 0.6 && Math.abs(d.y) < 0.5) continue; // keep the eye clear
    const c = new THREE.ConeGeometry(R * 0.07, R * 0.32, 4); c.translate(0, R * 1.08, 0);
    c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)); parts.push(c);
  }
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; const r = new THREE.SphereGeometry(R * 0.05, 4, 3); r.translate(Math.cos(a) * R * 1.02, 0, Math.sin(a) * R * 1.02); parts.push(r); }
  const bodyGeo = mergeGeometries(parts.map((g) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return n; }));
  const rim = new THREE.TorusGeometry(R * 0.4, R * 0.08, 6, 16); rim.translate(0, 0.0, R * 0.9);
  const eyeGeo = new THREE.SphereGeometry(R * 0.34, 12, 8); eyeGeo.scale(1, 1, 0.45); eyeGeo.translate(0, 0, R * 0.92);
  const amber = mergeGeometries([-1, 1].map((s) => { const g = new THREE.SphereGeometry(R * 0.08, 6, 4); g.translate(s * R * 0.55, R * 0.12, R * 0.82); return g; }));
  const seg = new THREE.CylinderGeometry(1, 1, 1, 5); seg.translate(0, 0.5, 0);
  const claw = new THREE.ConeGeometry(1, 1, 4); claw.translate(0, 0.5, 0);

  const green = new THREE.MeshStandardMaterial({ color: 0x2c3a22, metalness: 0.75, roughness: 0.42 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x3a3c38, metalness: 0.9, roughness: 0.35 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 0.25, 0.1), toneMapped: false });
  const ambMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.7, 0.1), toneMapped: false });
  const mkI = (g, m, n) => { const im = new THREE.InstancedMesh(g, m, n); im.count = 0; im.frustumCulled = false; im.castShadow = true; scene.add(im); return im; };
  const iBody = mkI(bodyGeo, green, MAX), iRim = mkI(rim, metal, MAX), iEye = mkI(eyeGeo, eyeMat, MAX), iAmb = mkI(amber, ambMat, MAX);
  iEye.castShadow = iAmb.castShadow = false;
  const iSeg = mkI(seg, metal, MAX * 8), iClaw = mkI(claw, metal, MAX * 6);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), D = new THREE.Vector3();
  let si = 0, ci = 0;
  function segment(im, idx, a, b, r) {
    D.subVectors(b, a); const len = D.length(); if (len < 1e-4) return;
    Q.setFromUnitVectors(UP, D.multiplyScalar(1 / len)); S.set(r, len, r); M.compose(a, Q, S); im.setMatrixAt(idx, M);
  }
  const local = (o, x, y, z, out) => { // orb-local -> world
    const c = Math.cos(o.yaw), s = Math.sin(o.yaw);
    return out.set(o.x + x * c + z * s, o.y + y, o.z - x * s + z * c);
  };
  function update(list, t, berserk) {
    let n = 0; si = 0; ci = 0;
    for (const o of list) {
      if (!o.alive || n >= MAX) continue;
      const bob = Math.abs(Math.sin(o.phase)) * 0.06;
      const bodyY = o.y + 0.62 + bob + (o.hop || 0);
      Q.setFromAxisAngle(UP, o.yaw); const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.min(0.35, o.spd * 0.06) + (o.atk || 0) * 0.5);
      Q.multiply(tilt);
      const sc = 1 + (o.flash || 0) * 0.25;
      M.compose(P.set(o.x, bodyY, o.z), Q, S.set(sc, sc, sc));
      iBody.setMatrixAt(n, M); iRim.setMatrixAt(n, M); iAmb.setMatrixAt(n, M);
      const es = sc * (berserk ? 1.25 + Math.sin(t * 30 + o.id) * 0.15 : 1);
      M.compose(P, Q, S.set(es, es, es)); iEye.setMatrixAt(n, M);
      // legs: hip under body sides, knee forward-up (bird-like), foot steps with phase
      for (const s of [-1, 1]) {
        const ph = o.phase + (s > 0 ? Math.PI : 0);
        const lift = Math.max(0, Math.sin(ph)) * 0.14 * Math.min(1, o.spd);
        const stride = Math.cos(ph) * 0.16 * Math.min(1, o.spd);
        const hip = local(o, s * R * 0.45, bodyY - o.y - R * 0.55, 0, tmpA);
        const foot = local(o, s * R * 0.62, lift, stride, tmpB);
        const knee = local(o, s * R * 0.75, (bodyY - o.y) * 0.45 + lift * 0.6, -0.12 + stride * 0.5, new THREE.Vector3());
        segment(iSeg, si++, hip, knee, 0.022); segment(iSeg, si++, knee, foot, 0.018);
        for (const tz of [-0.7, 0, 0.7]) { const f2 = local(o, s * R * 0.62 + Math.sin(tz) * 0.08, lift, stride + Math.cos(tz) * 0.1, new THREE.Vector3()); segment(iClaw, ci++, foot, f2, 0.014); }
        // claw arms reaching forward, snapping when attacking
        const sh = local(o, s * R * 0.85, bodyY - o.y - R * 0.1, R * 0.2, new THREE.Vector3());
        const reach = 0.25 + (o.atk || 0) * 0.35;
        const el = local(o, s * R * 1.25, bodyY - o.y - R * 0.3, R * 0.5 + reach * 0.4, new THREE.Vector3());
        const hand = local(o, s * R * (0.7 - (o.atk || 0) * 0.3), bodyY - o.y - R * 0.45, R * 0.9 + reach, new THREE.Vector3());
        segment(iSeg, si++, sh, el, 0.02); segment(iSeg, si++, el, hand, 0.017);
      }
      n++;
    }
    for (const im of [iBody, iRim, iEye, iAmb]) { im.count = n; im.instanceMatrix.needsUpdate = true; }
    iSeg.count = si; iSeg.instanceMatrix.needsUpdate = true; iClaw.count = ci; iClaw.instanceMatrix.needsUpdate = true;
    eyeMat.color.setRGB(berserk ? 5 : 4, berserk ? 0.6 : 0.25, berserk ? 0.3 : 0.1);
  }
  return { update, MAX };
}
