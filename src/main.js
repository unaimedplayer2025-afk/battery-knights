// BatteryCore: over-the-top fury brawler + orb-swarm command.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import Snd from './audio.js';
import { buildKnight, buildTrooper, buildBoss, updateCape, furyU, CLIPS } from './chars.js';
import { buildOrbs } from './orbs.js';
import { buildWorld, ARENA_R } from './world.js';
import { buildFX } from './fx.js';

const $ = (id) => document.getElementById(id);
const QP = new URLSearchParams(location.search);
const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
window.__capDirect = /(?:^|[?&])cap=/.test(location.search);
if (isTouch) document.body.classList.add('touch');
// ------------------------------------------------------------ renderer + quality
const QS = ['low', 'med', 'high'];
let qi = QS.indexOf(QP.get('q')); const qForced = qi >= 0; if (qi < 0) qi = isTouch ? 1 : 2;
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.35;
const camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 900);
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.8, 0.5, 0.82); composer.addPass(bloom);
composer.addPass(new OutputPass());
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }
function applyQuality() {
  const q = QS[qi];
  renderer.setPixelRatio(window.__capDirect ? Math.min(1, q === 'low' ? 0.7 : 0.85) : (q === 'high' ? Math.min(devicePixelRatio, 1.5) : q === 'med' ? Math.min(devicePixelRatio, 1) : 0.65));
  renderer.shadowMap.enabled = !window.__capDirect && q !== 'low'; if (typeof bloom !== 'undefined') bloom.enabled = !window.__capDirect && q !== 'low';
  scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => { m.needsUpdate = true; }); });
  resize();
}
addEventListener('resize', resize);
const world = buildWorld(scene);
const orbR = buildOrbs(scene, 48);
const fx = buildFX(scene);
// ------------------------------------------------------------ juice
let shake = 0, fovKick = 0, hitstop = 0, slowmo = 1, slowT = 0, flashA = 0, flashC = '#fff', hurtA = 0;
function addShake(a) { shake = Math.min(1.6, shake + a); }
function flash(c, a) { flashC = c; flashA = Math.max(flashA, a); }
function stop(t) { hitstop = Math.max(hitstop, t); }
function slow(s, t) { slowmo = s; slowT = t; }
const WORDS = ['SMASH!', 'CRACK!', 'WRECKED!', 'BOOM!', 'CRUSH!', 'SHATTER!', 'KRAKOOM!'];
const _v = new THREE.Vector3();
let popCount = 0;
function pop(text, p, color = '#fff', size = 40) {
  _v.copy(p).project(camera); if (_v.z > 1 || popCount > 10) return;
  const d = document.createElement('div'); d.className = 'pop'; d.textContent = text;
  d.style.left = ((_v.x * 0.5 + 0.5) * innerWidth + (Math.random() - 0.5) * 40) + 'px'; d.style.top = ((-_v.y * 0.5 + 0.5) * innerHeight) + 'px';
  d.style.color = color; d.style.fontSize = size + 'px'; document.body.appendChild(d); popCount++; setTimeout(() => { d.remove(); popCount--; }, 820);
}
let bannerT = 0;
function banner(html, color = '#cfe6ff', t = 2) { const b = $('banner'); b.innerHTML = html; b.style.color = color; b.classList.add('on'); bannerT = t; }
// ------------------------------------------------------------ input
const keys = {}, pressed = {};
const mouse = new THREE.Vector2(), ray = new THREE.Raycaster(), groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
let mouseAim = false, mashCount = 0;
addEventListener('keydown', (e) => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
  Snd.start();
  if (!e.repeat) { pressed[e.code] = true; if (e.code === 'Space') mashCount++; } keys[e.code] = true;
  if (e.code === 'KeyM') { const m = Snd.toggleMute(); $('mute').textContent = m ? 'M: music off' : 'M: music on'; }
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('mousemove', (e) => { mouse.set(e.clientX / innerWidth * 2 - 1, -e.clientY / innerHeight * 2 + 1); });
addEventListener('mousedown', (e) => { Snd.start(); mouse.set(e.clientX / innerWidth * 2 - 1, -e.clientY / innerHeight * 2 + 1); if (e.button === 0) pressed.Mouse0 = true; if (e.button === 2) { pressed.Mouse2 = true; mouseAim = true; } });
const stick = { x: 0, y: 0, id: null };
if (isTouch) {
  const st = $('stick'), knob = st.querySelector('i');
  st.addEventListener('touchstart', (e) => { stick.id = e.changedTouches[0].identifier; e.preventDefault(); Snd.start(); });
  addEventListener('touchmove', (e) => { for (const t of e.changedTouches) if (t.identifier === stick.id) { const r = st.getBoundingClientRect(); let x = (t.clientX - r.left - 60) / 50, y = (t.clientY - r.top - 60) / 50; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick.x = x; stick.y = y; knob.style.transform = `translate(${x * 40}px,${y * 40}px)`; } }, { passive: false });
  addEventListener('touchend', (e) => { for (const t of e.changedTouches) if (t.identifier === stick.id) { stick.id = null; stick.x = stick.y = 0; knob.style.transform = ''; } });
  for (const b of document.querySelectorAll('#touch .btn')) { b.addEventListener('touchstart', (e) => { e.preventDefault(); Snd.start(); pressed[b.dataset.k] = true; keys[b.dataset.k] = true; }); b.addEventListener('touchend', () => { keys[b.dataset.k] = false; }); }
  for (const s of document.querySelectorAll('.screen')) s.addEventListener('touchstart', () => { pressed.Enter = true; });
}
const took = (...codes) => { for (const c of codes) if (pressed[c]) { pressed[c] = false; return true; } return false; };
// ------------------------------------------------------------ actors
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const yawTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
const K = buildKnight({ lead: true }); scene.add(K.root);
const P = { pos: V(0, 0, 6), vel: V(), yaw: Math.PI, hp: 100, max: 100, bat: 60, fury: 0, furyT: 0, act: null, actT: 0, actDur: 1, comboQ: false, comboN: 0, comboT: 0, iframe: 0, hitDone: false, dead: false, lunge: 0, chainI: 0 };
const allies = [];
for (let i = 0; i < 4; i++) { const ch = buildKnight(); scene.add(ch.root); allies.push({ ch, pos: V(), yaw: Math.PI, hp: 150, cd: 0, act: 0, dead: false, deadT: 0, slot: i }); }
const POOL = { trooper: [], runner: [], gunner: [] };
const enemies = [];
for (const [kind, n] of [['trooper', 8], ['runner', 5], ['gunner', 5]]) for (let i = 0; i < n; i++) { const ch = buildTrooper(kind); ch.root.visible = false; scene.add(ch.root); POOL[kind].push(ch); }
const ST = { trooper: { hp: 45, spd: 2.6, dmg: 8, range: 1.7, cd: 1.5, anim: 'Walk_Loop' }, runner: { hp: 28, spd: 6.2, dmg: 6, range: 1.5, cd: 1.0, anim: 'Sprint_Loop' }, gunner: { hp: 36, spd: 2.4, dmg: 9, range: 12, cd: 2.6, anim: 'Walk_Loop' } };
const B = buildBoss(); B.root.visible = false; scene.add(B.root);
const boss = { on: false, pos: V(), yaw: 0, hp: 1, max: 2400, st: 'idle', t: 0, cd: 2, walkPh: 0, summoned70: false, summoned40: false, clashDone: false, lift: 0, liftV: 0, stag: 0, beamYaw: 0, target: V(), flash: 0, dying: false, dieT: 0, hitDone: false, tick: 0, roared: false };
const orbs = [];
let orbId = 0;
function addOrb(near) { const a = Math.random() * 6.28; orbs.push({ id: orbId++, x: near.x + Math.cos(a) * 2, y: 0, z: near.z + Math.sin(a) * 2, yaw: 0, phase: Math.random() * 6, spd: 0, alive: true, hp: 24, mode: 'follow', target: null, tp: null, atk: 0, cd: 0, flash: 0, jx: 0, jz: 0, jt: 0, hop: 0, burst: 1 }); }
const aliveOrbs = () => orbs.filter((o) => o.alive);
// ------------------------------------------------------------ game state
let mode = 'title', wave = 1, spawnQ = [], spawnT = 0, waveClearT = 0, stats = { t0: 0, maxCombo: 0, wrecked: 0 }, orbCmd = 'FOLLOW', cineT = 0, cineFocus = null, endT = 0, qte = null, endWon = false, endShownAt = 0;
const WAVES = { 1: [['trooper', 9]], 2: [['trooper', 8], ['runner', 6]], 3: [['trooper', 7], ['runner', 5], ['gunner', 6]], 4: [['trooper', 3]] };
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }
function startWave(n) {
  wave = n; spawnQ = []; for (const [k, c] of WAVES[n]) for (let i = 0; i < c; i++) spawnQ.push(k); shuffle(spawnQ); spawnT = 1.0;
  if (n === 4) { banner('FINAL WAVE<small>SPACENET PRIME IS COMING</small>', '#ff6a50', 2.4); bossTimer = 2.6; }
  else banner('WAVE ' + n + '<small>' + ['', 'SPACENET TROOPERS MARCH IN', 'RUNNERS INCOMING', 'RED-LASER GUNNERS'][n] + '</small>', '#cfe6ff', 2.2);
}
let bossTimer = 0;
function freeEnemy(e) { e.ch.root.visible = false; POOL[e.kind].push(e.ch); enemies.splice(enemies.indexOf(e), 1); for (const m of fx.aims) if (m.userData.e === e) { m.visible = false; m.userData.e = null; } }
function spawnEnemy(kind) {
  const ch = POOL[kind].pop(); if (!ch) return false;
  const ex = world.exits[(Math.random() * 4) | 0];
  const e = { kind, ch, s: ST[kind], pos: V(ex.x + (Math.random() - 0.5) * 3, 0, ex.z + (Math.random() - 0.5) * 3), vel: V(), yaw: 0, hp: ST[kind].hp, st: 'move', t: 0, cd: 1 + Math.random(), air: false, vy: 0, y: 0, spin: 0, dead: false, deadT: 0, target: null, stun: 0, flashT: 0, hitDone: false };
  ch.root.visible = true; ch.root.rotation.set(0, 0, 0); ch.rig.play(e.s.anim, { restart: true, at: Math.random() });
  enemies.push(e); return true;
}
function resetRun(startAt = 1) {
  for (const e of [...enemies]) freeEnemy(e);
  P.pos.set(0, 0, 6); P.vel.set(0, 0, 0); P.yaw = Math.PI; P.hp = P.max; P.bat = 60; P.fury = startAt >= 4 ? 40 : 0; P.furyT = 0; P.act = null; P.dead = false; P.iframe = 0;
  if (QP.has('fury')) P.fury = 100;
  K.root.rotation.set(0, 0, 0); K.rig.play('Sword_Idle', { restart: true });
  for (const a of allies) { a.dead = false; a.hp = 150; a.pos.set(-3 + a.slot * 2, 0, 9 + (a.slot % 2)); a.ch.root.visible = true; a.ch.root.position.y = 0; a.ch.root.rotation.set(0, 0, 0); a.ch.rig.play('Sword_Idle', { restart: true }); }
  orbs.length = 0; const n = 16 + (startAt - 1) * 6; for (let i = 0; i < n; i++) addOrb(P.pos);
  boss.on = false; boss.dying = false; B.root.visible = false; B.root.position.y = 0; boss.summoned70 = boss.summoned40 = boss.clashDone = false; bossTimer = 0;
  fx.tel.visible = false; fx.beam.visible = false; for (const b of fx.bolts) { b.on = false; b.m.visible = false; } for (const c of fx.cells) { c.on = false; c.m.visible = false; }
  stats = { t0: performance.now(), maxCombo: 0, wrecked: 0 }; P.comboN = 0; orbCmd = 'FOLLOW'; qte = null; $('qte').style.display = 'none'; document.body.classList.remove('cine');
  furyU.value = 0; mode = 'play'; slowmo = 1; waveClearT = 0; startWave(startAt);
}
// ------------------------------------------------------------ combat
const ACT = {
  slash1: { clip: 'Sword_Regular_A', dur: 0.36, hit: 0.14, dmg: 14, range: 2.7, arc: 1.1, portion: 0.75 },
  slash2: { clip: 'Sword_Regular_B', dur: 0.36, hit: 0.14, dmg: 14, range: 2.7, arc: 1.1, portion: 0.8 },
  slash3: { clip: 'Sword_Regular_C', dur: 0.52, hit: 0.24, dmg: 24, range: 3.0, arc: 1.3, launch: true, portion: 0.85 },
  jab: { clip: 'Punch_Jab', dur: 0.22, hit: 0.08, dmg: 16, range: 2.4, arc: 1.0, portion: 0.6 },
  cross: { clip: 'Punch_Cross', dur: 0.26, hit: 0.1, dmg: 20, range: 2.6, arc: 1.0, launch: true, portion: 0.6 },
  heavy: { clip: 'Punch_Cross', dur: 0.62, hit: 0.32, dmg: 32, range: 2.6, arc: 1.0, launch: true, big: true, portion: 0.9 },
  slam: { clip: 'Sword_Attack', dur: 0.75, hit: 0.42, dmg: 70, range: 8, arc: 9, launch: true, big: true, slam: true, portion: 1.0 },
  roll: { clip: 'Roll', dur: 0.5, portion: 1.0 },
  hurt: { clip: 'Hit_Chest', dur: 0.35, portion: 0.6 },
  furyOn: { clip: 'Spell_Simple_Enter', dur: 1.0, portion: 0.9 },
};
const FURY_CHAIN = ['slash1', 'jab', 'slash2', 'cross', 'slash3'];
function doAct(name) {
  const a = ACT[name]; P.act = name; P.actT = 0; P.hitDone = false; P.comboQ = false;
  const fast = P.furyT > 0 && name !== 'furyOn' ? 1.6 : 1;
  P.actDur = a.dur / fast;
  K.rig.play(a.clip, { restart: true, loop: false, fade: 0.06, speed: CLIPS[a.clip].duration * a.portion / P.actDur });
  P.lunge = 0;
  if (a.dmg) { const t = softTarget(); if (t) P.yaw = yawTo(P.pos, t); Snd.whoosh(a.big ? 0.6 : 1 + Math.random() * 0.3); P.lunge = a.slam ? 0 : (P.furyT > 0 ? 9 : 5); }
}
function softTarget() {
  let best = null, bd = 1e9; const fwd = P.yaw;
  const consider = (p, r) => { const d = p.distanceTo(P.pos) - r; if (d > 5.5) return; const ad = Math.abs(angDiff(yawTo(P.pos, p), fwd)); const sc = d + ad * 2.2; if (sc < bd) { bd = sc; best = p; } };
  for (const e of enemies) if (!e.dead) consider(e.pos, 0);
  if (boss.on && boss.hp > 0) consider(boss.pos, 2.5);
  return best;
}
function hitEnemy(e, dmg, dir, { launch = false, big = false, src = 'p' } = {}) {
  if (e.dead && !e.air) return;
  e.hp -= dmg; e.flashT = 0.12;
  const chest = V(e.pos.x, e.y + 1.3, e.pos.z);
  if (src === 'p' || src === 'oc') {
    fx.burst(chest, big ? 34 : 14, P.furyT > 0 ? 0x5fc8ff : 0xffc070, big ? 13 : 8, big ? 0.18 : 0.12);
    fx.burst(chest, 6, 0xff3010, 6, 0.08);
    if (src === 'p') {
      Snd.hit(big); Snd.metal();
      stop(big ? 0.11 : 0.055); addShake(big ? 0.55 : 0.18); fovKick = Math.max(fovKick, big ? 5 : 2);
      if (P.furyT <= 0) P.fury = Math.min(100, P.fury + dmg * 0.9);
      P.comboN++; P.comboT = 2.2; stats.maxCombo = Math.max(stats.maxCombo, P.comboN);
      if (big || Math.random() < 0.18) pop(WORDS[(Math.random() * WORDS.length) | 0], chest, P.furyT > 0 ? '#7fd8ff' : '#ffd27a', big ? 52 : 34);
    }
  } else if (Math.random() < 0.3) fx.burst(chest, 3, 0xff4020, 4, 0.06);
  if (launch || (P.furyT > 0 && src === 'p')) {
    e.air = true; e.vy = big ? 13 : 9; e.vel.copy(dir).multiplyScalar(big ? 14 : 9); e.spin = (Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 6);
    e.ch.rig.play('Hit_Knockback', { restart: true, loop: false, fade: 0.05 }); e.st = 'air';
  } else if (!e.air) { e.vel.copy(dir).multiplyScalar(src === 'orb' ? 0.5 : 4); e.stun = Math.max(e.stun, src === 'orb' ? 0.05 : 0.35); if (src !== 'orb' || Math.random() < 0.2) e.ch.rig.play('Hit_Head', { restart: true, loop: false, fade: 0.05 }); }
  if (e.hp <= 0 && !e.dead) killEnemy(e);
}
function killEnemy(e) {
  e.dead = true; e.deadT = 0; stats.wrecked++;
  if (!e.air) e.ch.rig.play('Death01', { restart: true, loop: false, fade: 0.08 });
  if (Math.random() < 0.55) fx.dropCell(e.pos);
  fx.burst(V(e.pos.x, e.y + 1.2, e.pos.z), 20, 0x4aa8ff, 7, 0.1);
  for (const m of fx.aims) if (m.userData.e === e) { m.visible = false; m.userData.e = null; }
}
function bossDamage(dmg) {
  if (!boss.on || boss.hp <= 0 || qte || boss.dying || mode !== 'play' || boss.st === 'enter') return;
  boss.hp -= dmg;
  if (!boss.clashDone && boss.hp < boss.max * 0.5) { boss.clashDone = true; startQTE('clash'); return; }
  if (boss.hp <= 0) { boss.hp = 1; startQTE('finisher'); }
}
function hitBoss(dmg, big) {
  if (!boss.on || boss.hp <= 0 || qte || boss.dying || mode !== 'play' || boss.st === 'enter') return;
  boss.flash = 0.1;
  const p = V(boss.pos.x, 3.5, boss.pos.z).lerp(P.pos.clone().setY(2.5), 0.4);
  fx.burst(p, big ? 40 : 16, P.furyT > 0 ? 0x5fc8ff : 0xffb060, big ? 14 : 9, big ? 0.2 : 0.13); Snd.hit(big); Snd.metal();
  stop(big ? 0.13 : 0.06); addShake(big ? 0.6 : 0.22); fovKick = Math.max(fovKick, big ? 6 : 2);
  if (P.furyT <= 0) P.fury = Math.min(100, P.fury + dmg * 0.4);
  P.comboN++; P.comboT = 2.2; stats.maxCombo = Math.max(stats.maxCombo, P.comboN);
  if (big) { pop(WORDS[(Math.random() * WORDS.length) | 0], p, '#ffd27a', 56); boss.stag = Math.max(boss.stag, 0.35); }
  bossDamage(dmg);
}
function playerStrike(a) {
  const dmg = a.dmg * (P.furyT > 0 ? 2.2 : 1), range = a.range * (P.furyT > 0 && !a.slam ? 1.3 : 1);
  if (a.slam) {
    fx.ring(P.pos, range, 0x66ccff, 0.6); fx.ring(P.pos, range * 0.6, 0xffffff, 0.4); fx.burst(V(P.pos.x, 0.3, P.pos.z), 80, 0x5fc8ff, 16, 0.2, 4);
    Snd.slam(); addShake(1.1); flash('#9fdcff', 0.55); stop(0.16); fovKick = 9; pop('GROUND SLAM!', V(P.pos.x, 2.5, P.pos.z), '#9fe4ff', 64);
  } else if (P.furyT > 0) fx.ring(P.pos.clone().add(V(Math.sin(P.yaw) * 1.5, 0, Math.cos(P.yaw) * 1.5)), 2.5, 0x66ccff, 0.25);
  let any = false;
  for (const e of [...enemies]) {
    if (e.dead && !e.air) continue;
    const d = e.pos.distanceTo(P.pos); if (d > range) continue;
    if (!a.slam && Math.abs(angDiff(yawTo(P.pos, e.pos), P.yaw)) > a.arc) continue;
    const dir = e.pos.clone().sub(P.pos).setY(0).normalize();
    hitEnemy(e, dmg, dir, { launch: a.launch || a.slam, big: a.big || (P.furyT > 0 && a.launch) }); any = true;
  }
  if (boss.on && boss.hp > 0) { const d = boss.pos.distanceTo(P.pos) - 2.4; if (d < range && (a.slam || Math.abs(angDiff(yawTo(P.pos, boss.pos), P.yaw)) < a.arc + 0.4)) { hitBoss(dmg, a.big || a.launch); any = true; } }
  if (!any && !a.slam) Snd.whoosh(0.8);
}
function hurtPlayer(dmg, from, big) {
  if (P.dead || P.iframe > 0 || mode !== 'play') return false;
  if (P.furyT > 0) dmg *= 0.45;
  P.hp -= dmg; P.fury = Math.min(100, P.fury + dmg * (P.furyT > 0 ? 0 : 1.6)); hurtA = 0.7; Snd.hurt(); addShake(big ? 0.7 : 0.3); stop(big ? 0.09 : 0.04);
  fx.burst(V(P.pos.x, 1.3, P.pos.z), 12, 0xff3020, 6, 0.1);
  if (from) { const d = P.pos.clone().sub(from).setY(0).normalize(); P.vel.addScaledVector(d, big ? 12 : 5); }
  if (P.hp <= 0) { P.hp = 0; P.dead = true; P.act = 'dead'; K.rig.play('Death01', { restart: true, loop: false }); P.furyT = 0; furyU.value = 0; Snd.lose(); endT = 2.6; mode = 'dying'; slow(0.35, 1.2); }
  else if (P.furyT <= 0 && (!P.act || P.act === 'hurt' || big)) doAct('hurt');
  P.iframe = big ? 0.6 : 0.25;
  return true;
}
function activateFury() {
  P.fury = 0; P.furyT = 14; doAct('furyOn'); P.iframe = 1.2;
  Snd.fury(); flash('#bfeaff', 0.9); addShake(1.2); slow(0.25, 0.9); fovKick = 12; stop(0.12);
  fx.ring(P.pos, 10, 0x66ccff, 0.8); fx.ring(P.pos, 6, 0xffffff, 0.5); fx.burst(V(P.pos.x, 1.4, P.pos.z), 120, 0x5fc8ff, 14, 0.18, 6, 10, 0.9);
  banner('FURY!<small>THE BATTERY PACK OVERLOADS</small>', '#8fdcff', 1.6);
  for (const e of [...enemies]) if (!e.dead && e.pos.distanceTo(P.pos) < 7) hitEnemy(e, 10, e.pos.clone().sub(P.pos).setY(0).normalize(), { launch: true, src: 'oc' });
  for (const o of orbs) if (o.alive) { o.flash = 1; const dx = o.x - P.pos.x, dz = o.z - P.pos.z, d = Math.hypot(dx, dz) || 1; o.x += dx / d * 4.5; o.z += dz / d * 4.5; }
}
// ------------------------------------------------------------ orb commands
function aimPoint() { ray.setFromCamera(mouse, camera); const p = V(); return ray.ray.intersectPlane(groundPlane, p) ? p : null; }
function sendOrbs(point) {
  let tgt = null;
  if (!point) {
    let bd = 1e9; for (const e of enemies) if (!e.dead) { const d = e.pos.distanceTo(P.pos) + Math.abs(angDiff(yawTo(P.pos, e.pos), P.yaw)) * 4; if (d < bd) { bd = d; tgt = e; } }
    if (!tgt && boss.on) tgt = 'boss';
    point = tgt ? (tgt === 'boss' ? boss.pos.clone() : tgt.pos.clone()) : P.pos.clone().add(V(Math.sin(P.yaw) * 8, 0, Math.cos(P.yaw) * 8));
  }
  for (const o of orbs) if (o.alive) { o.mode = 'attack'; o.tp = point.clone(); o.target = tgt; }
  orbCmd = 'ATTACK'; P.bat = Math.max(0, P.bat - 4); Snd.orbGo(); fx.ring(point, 2.5, 0xff3020, 0.5);
}
function recallOrbs() { for (const o of orbs) if (o.alive) { o.mode = 'follow'; o.target = null; } orbCmd = 'FOLLOW'; Snd.orbBack(); }
function overcharge() {
  if (P.bat < 50) { pop('LOW BATTERY', V(P.pos.x, 2.4, P.pos.z), '#7ab', 26); return; }
  P.bat -= 50; Snd.overcharge(); flash('#ff6040', 0.35); addShake(0.8); stop(0.1);
  pop('OVERCHARGE!', V(P.pos.x, 2.6, P.pos.z), '#ff6a4a', 56);
  let k = 0, bossHits = 0;
  for (const o of orbs) {
    if (!o.alive) continue; o.flash = 1.5;
    const p = V(o.x, 0, o.z);
    if (k++ < 14) fx.ring(p, 3.4, 0xff4020, 0.45);
    fx.burst(V(o.x, 0.7, o.z), 10, 0xff5020, 9, 0.12);
    for (const e of [...enemies]) if (!(e.dead && !e.air) && e.pos.distanceTo(p) < 3.4) hitEnemy(e, 45, e.pos.clone().sub(p).setY(0).normalize(), { launch: true, src: 'oc' });
    if (boss.on && boss.pos.distanceTo(p) < 4.5) bossHits++;
  }
  if (bossHits) bossDamage(bossHits * 9);
}
// ------------------------------------------------------------ QTE (boss clash + cinematic finisher)
const QTE_STEPS = {
  clash: [{ key: 'Space', mash: 12, time: 3.2, msg: 'HE GRABS YOU! MASH SPACE' }],
  finisher: [
    { key: 'KeyJ', time: 2.2, msg: 'SLASH HIS EYES', label: 'J' },
    { key: 'KeyK', time: 1.9, msg: 'SKYWARD UPPERCUT', label: 'K' },
    { key: 'Space', mash: 14, time: 3.6, msg: 'FURY BARRAGE! MASH SPACE' },
    { key: 'KeyF', time: 1.8, msg: 'END HIM', label: 'F' },
  ],
};
function startQTE(kind) {
  qte = { kind, step: 0, t: 0, n: 0, wait: 0.7 };
  mode = 'qte'; document.body.classList.add('cine'); P.act = null; P.iframe = 99;
  fx.tel.visible = false; fx.beam.visible = false; boss.st = 'qte'; boss.stag = 0;
  for (const k in pressed) pressed[k] = false;
  const d = kind === 'clash' ? 3.2 : 4;
  P.pos.copy(boss.pos).add(V(Math.sin(boss.yaw) * d, 0, Math.cos(boss.yaw) * d));
  if (kind === 'clash') { Snd.roar(false); banner('CLASH!', '#ff7a50', 1.0); K.rig.play('Idle_Shield_Break', { restart: true }); }
  else { Snd.roar(true); flash('#fff', 0.6); slow(0.2, 0.8); banner('FINISH IT', '#bfe6ff', 1.2); K.rig.play('Sword_Idle'); }
  P.yaw = yawTo(P.pos, boss.pos);
}
function showQTE(s) {
  $('qte').style.display = 'block';
  $('qteKey').textContent = s.mash ? 'SPACE' : s.label; $('qteMsg').textContent = s.msg; $('qteMash').style.display = s.mash ? 'block' : 'none'; $('qteMashI').style.width = '0%';
}
function qteSuccessStep() {
  const k = qte.kind, i = qte.step, bp = V(boss.pos.x, 4.2 + boss.lift, boss.pos.z);
  Snd.qteOk();
  if (k === 'clash') {
    K.rig.play('Sword_Dash', { restart: true, loop: false }); boss.hp -= 140; boss.stag = 1.2; P.fury = Math.min(100, P.fury + 50);
    fx.burst(bp, 60, 0x6fd0ff, 15, 0.2); flash('#9fdcff', 0.6); addShake(1); stop(0.2); Snd.slam(); pop('BREAK FREE!', bp, '#9fe4ff', 60);
  } else if (i === 0) {
    K.rig.play('Sword_Regular_C', { restart: true, loop: false, speed: 1.5 }); fx.burst(bp, 70, 0xffffff, 16, 0.2); fx.burst(bp, 30, 0xff3010, 10, 0.15);
    flash('#ffffff', 0.8); addShake(1); stop(0.25); slow(0.25, 0.8); Snd.metal(); Snd.hit(true); pop('SHATTER!', bp, '#ffffff', 72); B.red.color.setRGB(0.6, 0.05, 0.02);
  } else if (i === 1) {
    K.rig.play('Punch_Cross', { restart: true, loop: false, speed: 1.6 }); boss.liftV = 9; Snd.slam(); flash('#9fdcff', 0.6); addShake(1.3); stop(0.2); slow(0.3, 1.2); pop('LAUNCH!', bp, '#9fe4ff', 72);
    fx.ring(boss.pos, 8, 0x66ccff, 0.6); fx.burst(V(boss.pos.x, 0.5, boss.pos.z), 80, 0x6fd0ff, 14, 0.2);
  } else if (i === 2) {
    pop('x' + qte.n + ' BARRAGE!', bp, '#bfe9ff', 64); furyU.value = 1;
  } else if (i === 3) {
    K.rig.play('Sword_Attack', { restart: true, loop: false, speed: 1.4 }); boss.dying = true; boss.dieT = 0;
    flash('#ffffff', 1); addShake(1.6); stop(0.35); slow(0.2, 2.0); Snd.boom(); Snd.slam(); pop('SPACENET: DELETED', bp, '#ffffff', 64);
    fx.ring(boss.pos, 16, 0xffffff, 1.0); fx.ring(boss.pos, 10, 0x66ccff, 0.8); fx.burst(bp, 200, 0x6fd0ff, 22, 0.25, 6, 8, 1.2); fx.burst(bp, 120, 0xff5020, 16, 0.2, 4, 10, 1.0);
  }
}
function updateQTE(dt) {
  const s = QTE_STEPS[qte.kind][qte.step];
  if (qte.wait > 0) { qte.wait -= dt; if (qte.wait <= 0) { showQTE(s); Snd.qte(); qte.t = 0; qte.n = 0; mashCount = 0; for (const k in pressed) pressed[k] = false; } return; }
  qte.t += dt;
  $('qteT').style.width = Math.max(0, 100 - qte.t / s.time * 100) + '%';
  if (s.mash) {
    const presses = mashCount; mashCount = 0; pressed.Space = false;
    for (let m = 0; m < presses && qte.n < s.mash; m++) {
      qte.n++; $('qteMashI').style.width = Math.min(100, qte.n / s.mash * 100) + '%';
      const bp = V(boss.pos.x, 3.5 + boss.lift, boss.pos.z);
      fx.burst(bp, 10, Math.random() < 0.5 ? 0x6fd0ff : 0xffc070, 10, 0.13); Snd.hit(qte.n % 3 === 0); addShake(0.25); stop(0.03);
      if (qte.kind === 'finisher') { K.rig.play(qte.n % 2 ? 'Punch_Jab' : 'Punch_Cross', { restart: true, loop: false, speed: 2.4, fade: 0.03 }); furyU.value = Math.min(1, qte.n / s.mash); }
      if (qte.n % 4 === 0) pop(qte.n + ' HITS', bp, '#9fe4ff', 36);
    }
    if (qte.n >= s.mash) return nextQTE(true);
  } else {
    for (const c of ['KeyJ', 'KeyK', 'KeyF', 'Space']) if (pressed[c] && c !== s.key) pressed[c] = false;
    if (took(s.key)) return nextQTE(true);
  }
  if (qte.t > s.time) nextQTE(false);
}
const qteLog = [];
function nextQTE(ok) {
  qteLog.push(qte.kind + ':' + qte.step + ':' + (ok ? 'ok' : 'miss'));
  $('qte').style.display = 'none';
  const steps = QTE_STEPS[qte.kind];
  if (ok) { qteSuccessStep(); qte.step++; if (qte.step < steps.length) { qte.wait = 0.9; return; } }
  const kind = qte.kind;
  qte = null; document.body.classList.remove('cine'); boss.lift = 0; boss.liftV = 0;
  if (P.furyT <= 0) furyU.value = 0;
  if (!ok) {
    Snd.roar(false); pop('COUNTERED!', V(P.pos.x, 2.5, P.pos.z), '#ff6a4a', 56); B.red.color.setRGB(4, 0.3, 0.15);
    if (kind === 'finisher') boss.hp = boss.max * 0.12;
    mode = 'play'; P.iframe = 0; hurtPlayer(kind === 'clash' ? 28 : 18, boss.pos, true);
    if (P.dead) return;
  }
  if (kind === 'finisher' && ok) { mode = 'won'; endT = 3.6; for (const e of [...enemies]) if (!e.dead) hitEnemy(e, 999, e.pos.clone().sub(boss.pos).setY(0).normalize(), { launch: true, src: 'oc' }); return; }
  mode = 'play'; P.iframe = Math.max(P.iframe, 1.0); boss.st = 'idle'; boss.cd = 1.5; if (!P.dead) K.rig.play('Sword_Idle');
}
// ------------------------------------------------------------ boss
function bossEnter() {
  boss.on = true; boss.hp = boss.max * Math.min(1, +(QP.get('bosshp') || 1)); boss.pos.set(0, 0, -14); boss.yaw = 0; boss.st = 'enter'; boss.t = 0; boss.lift = 30; boss.dying = false; boss.liftV = 0; boss.stag = 0;
  B.root.visible = true; B.root.rotation.set(0, 0, 0); B.root.position.y = 0; B.red.color.setRGB(4, 0.3, 0.15);
  document.body.classList.add('cine'); cineT = 3.4; cineFocus = boss.pos;
}
function bossUpdate(dt, t) {
  const b = boss; if (!b.on) return;
  const toP = P.pos.clone().sub(b.pos).setY(0), dist = toP.length();
  b.flash = Math.max(0, b.flash - dt);
  if (b.dying) {
    b.dieT += dt; b.lift = Math.max(0, b.lift - dt * 6);
    B.root.rotation.x = -Math.min(1.4, b.dieT * 0.8);
    if (Math.random() < dt * 14) { const p = V(b.pos.x + (Math.random() - 0.5) * 4, 1 + Math.random() * 6, b.pos.z + (Math.random() - 0.5) * 4); fx.burst(p, 16, Math.random() < 0.5 ? 0xff5020 : 0x6fd0ff, 9, 0.18); if (Math.random() < 0.3) Snd.boom(); }
    poseBoss(t, 0, 0); B.root.position.y = -b.dieT * 0.5; return;
  }
  if (b.st === 'enter') {
    b.lift = Math.max(0, b.lift - dt * 30);
    if (b.lift === 0 && b.t === 0) { b.t = 0.001; Snd.boom(); addShake(1.5); flash('#ff8060', 0.5); fx.ring(b.pos, 14, 0xff4020, 0.8); fx.burst(V(b.pos.x, 0.5, b.pos.z), 100, 0xbcbcbc, 12, 0.25, 3, 10, 1); pop('SPACENET PRIME', V(b.pos.x, 7, b.pos.z), '#ff6a4a', 60); for (const o of orbs) if (o.alive && Math.hypot(o.x - b.pos.x, o.z - b.pos.z) < 4) killOrb(o); }
    if (b.t > 0) { b.t += dt; if (b.t > 0.6 && !b.roared) { b.roared = true; Snd.roar(true); addShake(0.8); } if (b.t > 2.4) { b.st = 'idle'; b.cd = 1.2; b.roared = false; } }
    poseBoss(t, 0, b.t > 0.6 ? Math.min(1, b.t - 0.6) : 0); return;
  }
  if (b.st === 'qte') {
    if (b.liftV) { b.lift += b.liftV * dt * 3; b.liftV -= 14 * dt * 3; if (b.lift <= 0) { b.lift = 0; b.liftV = 0; Snd.slam(); addShake(0.8); } }
    b.yaw = yawTo(b.pos, P.pos); poseBoss(t, 0, 0.3); return;
  }
  if (b.stag > 0) { b.stag -= dt; poseBoss(t, 0, -0.4); return; }
  if (!b.summoned70 && b.hp < b.max * 0.72) { b.summoned70 = true; for (let i = 0; i < 4; i++) spawnQ.push(i % 2 ? 'gunner' : 'trooper'); pop('REINFORCEMENTS', V(b.pos.x, 7, b.pos.z), '#ff6a4a', 40); }
  if (!b.summoned40 && b.hp < b.max * 0.4) { b.summoned40 = true; for (let i = 0; i < 5; i++) spawnQ.push(i % 2 ? 'runner' : 'trooper'); pop('REINFORCEMENTS', V(b.pos.x, 7, b.pos.z), '#ff6a4a', 40); }
  b.t += dt;
  const enr = b.hp < b.max * 0.5 ? 1.3 : 1;
  if (b.st === 'idle') {
    b.yaw += angDiff(yawTo(b.pos, P.pos), b.yaw) * Math.min(1, dt * 3);
    if (dist > 6) { b.pos.addScaledVector(toP.clone().normalize(), dt * 2.4 * enr); b.walkPh += dt * 4 * enr; }
    b.cd -= dt;
    if (b.cd <= 0 && !P.dead) {
      const r = Math.random();
      b.st = dist < 7 ? (r < 0.5 ? 'stomp' : 'smash') : (r < 0.45 ? 'laser' : r < 0.8 ? 'smash' : 'charge'); b.t = 0; b.hitDone = false;
      if (b.st === 'smash') { b.target.copy(P.pos); fx.tel.visible = true; fx.tel.position.set(P.pos.x, 0.05, P.pos.z); fx.tel.scale.setScalar(2.8); Snd.chitter(); }
      if (b.st === 'stomp') { fx.tel.visible = true; fx.tel.position.set(b.pos.x, 0.05, b.pos.z); fx.tel.scale.setScalar(7); }
      if (b.st === 'laser') { b.beamYaw = yawTo(b.pos, P.pos) - 0.9; Snd.laser(); }
      if (b.st === 'charge') { b.target.copy(P.pos); Snd.roar(false); }
    }
    poseBoss(t, dist > 6 ? 1 : 0, 0);
  } else if (b.st === 'smash') {
    const wind = 1.0 / enr; b.yaw += angDiff(yawTo(b.pos, b.target), b.yaw) * Math.min(1, dt * 4);
    fx.tel.material.opacity = 0.25 + 0.35 * Math.abs(Math.sin(b.t * 14));
    const reach = b.target.clone().sub(b.pos).setY(0); if (reach.length() > 5) b.pos.addScaledVector(reach.normalize(), dt * 3);
    poseBoss(t, 0, 0, b.t < wind ? -b.t / wind : Math.min(1, (b.t - wind) * 8));
    if (b.t > wind && !b.hitDone) {
      b.hitDone = true; fx.tel.visible = false; Snd.slam(); addShake(0.9); fx.ring(b.target, 4, 0xff5030, 0.5); fx.burst(V(b.target.x, 0.3, b.target.z), 50, 0xbbbbbb, 10, 0.2);
      if (P.pos.distanceTo(b.target) < 2.9) hurtPlayer(24, b.target, true);
      for (const a of allies) if (!a.dead && a.pos.distanceTo(b.target) < 2.9) a.hp -= 40;
      for (const o of orbs) if (o.alive && Math.hypot(o.x - b.target.x, o.z - b.target.z) < 2.9) killOrb(o);
    }
    if (b.t > wind + 0.9) { b.st = 'idle'; b.cd = 1.4 / enr; }
  } else if (b.st === 'stomp') {
    const wind = 0.9 / enr; fx.tel.material.opacity = 0.2 + 0.3 * Math.abs(Math.sin(b.t * 14));
    poseBoss(t, 0, 0, 0, b.t < wind ? b.t / wind : Math.max(0, 1 - (b.t - wind) * 4));
    if (b.t > wind && !b.hitDone) {
      b.hitDone = true; fx.tel.visible = false; Snd.slam(); addShake(1.1); fx.ring(b.pos, 7, 0xff5030, 0.6); fx.burst(V(b.pos.x, 0.3, b.pos.z), 60, 0xbbbbbb, 12, 0.2);
      if (dist < 7) hurtPlayer(17, b.pos, true);
      for (const o of orbs) if (o.alive && Math.hypot(o.x - b.pos.x, o.z - b.pos.z) < 7 && Math.random() < 0.4) killOrb(o);
    }
    if (b.t > wind + 0.8) { b.st = 'idle'; b.cd = 1.3 / enr; }
  } else if (b.st === 'laser') {
    const charge = 0.9; poseBoss(t, 0, 0.2);
    B.eyeLight.intensity = 6 + Math.min(1, b.t / charge) * 30;
    if (b.t > charge) {
      const k = (b.t - charge) / 1.6; b.beamYaw += dt * 1.15 * enr; b.yaw = b.beamYaw;
      const head = V(b.pos.x + Math.sin(b.yaw) * 1.4, 7.4, b.pos.z + Math.cos(b.yaw) * 1.4);
      const endP = V(b.pos.x + Math.sin(b.beamYaw) * 22, 0.3, b.pos.z + Math.cos(b.beamYaw) * 22);
      fx.beam.visible = true; fx.beam.position.copy(head); fx.beam.lookAt(endP); fx.beam.scale.set(1, 1, head.distanceTo(endP));
      if (Math.random() < 0.6) { const q = head.clone().lerp(endP, 0.7 + Math.random() * 0.3); fx.burst(q.setY(0.2), 4, 0xff4020, 6, 0.1); }
      const ad = Math.abs(angDiff(yawTo(b.pos, P.pos), b.beamYaw));
      b.tick -= dt;
      if (ad < 0.1 && dist < 23 && b.tick <= 0) { b.tick = 0.25; hurtPlayer(10, b.pos, false); }
      for (const o of orbs) if (o.alive && Math.random() < 0.3 && Math.abs(angDiff(yawTo(b.pos, V(o.x, 0, o.z)), b.beamYaw)) < 0.06) killOrb(o);
      addShake(0.04);
      if (k > 1) { fx.beam.visible = false; b.st = 'idle'; b.cd = 1.5 / enr; B.eyeLight.intensity = 6; }
    }
  } else if (b.st === 'charge') {
    if (b.t < 0.6) { b.yaw += angDiff(yawTo(b.pos, b.target), b.yaw) * Math.min(1, dt * 6); poseBoss(t, 0, 0.4); }
    else {
      const f = V(Math.sin(b.yaw), 0, Math.cos(b.yaw)); b.pos.addScaledVector(f, dt * 15); b.walkPh += dt * 10; poseBoss(t, 1, 0.3); addShake(0.05);
      if (dist < 3.2 && !b.hitDone) { b.hitDone = true; hurtPlayer(20, b.pos, true); }
      for (const o of orbs) if (o.alive && Math.hypot(o.x - b.pos.x, o.z - b.pos.z) < 2.6) killOrb(o);
      if (b.t > 1.6 || b.pos.length() > ARENA_R - 4) { b.st = 'idle'; b.cd = 1.3; Snd.step(); }
    }
  }
  if (b.pos.length() > ARENA_R - 3) b.pos.setLength(ARENA_R - 3);
  if (b.st !== 'laser') fx.beam.visible = false;
}
let lastStepSign = 0;
function poseBoss(t, walk, roar, smash = 0, stomp = 0) {
  const b = boss;
  B.root.position.set(b.pos.x, 0, b.pos.z); B.root.rotation.y = b.yaw;
  const sw = Math.sin(b.walkPh) * 0.45 * walk;
  B.legs[0].hip.rotation.x = sw - stomp * 0.9; B.legs[1].hip.rotation.x = -sw;
  B.legs[0].knee.rotation.x = Math.max(0, -sw) * 0.6 + stomp * 1.1; B.legs[1].knee.rotation.x = Math.max(0, sw) * 0.6;
  B.hips.position.y = 3.6 + Math.abs(Math.cos(b.walkPh)) * 0.15 * walk + b.lift + Math.sin(t * 2) * 0.05;
  const sg = Math.sign(Math.sin(b.walkPh)); if (walk && sg !== lastStepSign) { lastStepSign = sg; Snd.step(); addShake(0.12); }
  B.hips.position.y -= Math.max(0, smash) * 1.4 + stomp * 0.3;
  B.torso.rotation.x = -roar * 0.3 + Math.max(0, smash) * 0.6 + (b.flash > 0 ? 0.08 : 0);
  B.head.rotation.x = -roar * 0.25;
  if (smash !== 0) { B.arms[0].sh.rotation.x = smash < 0 ? smash * 2.8 : -2.8 + smash * 1.8; B.arms[0].el.rotation.x = smash < 0 ? smash * 0.8 : -0.2; }
  else { B.arms[0].sh.rotation.x = Math.sin(b.walkPh) * 0.3 * walk - roar * 1.2; B.arms[0].el.rotation.x = -0.2; }
  B.arms[1].sh.rotation.x = -Math.sin(b.walkPh) * 0.3 * walk - roar * 1.2 + (qte && qte.kind === 'clash' ? -1.3 : 0);
  B.arms[0].sh.rotation.z = roar * 0.6; B.arms[1].sh.rotation.z = -roar * 0.6;
  B.coreM.material.color.setRGB(0.4, 1.4 + Math.sin(t * 6) * 0.4, 3.6);
}
// ------------------------------------------------------------ orbs AI
function killOrb(o) { if (!o.alive) return; o.alive = false; fx.burst(V(o.x, 0.6, o.z), 18, 0xff5020, 7, 0.12); fx.burst(V(o.x, 0.6, o.z), 8, 0x3a4a2a, 5, 0.15); Snd.orbDie(); }
function nearestEnemy(p, maxD) { let best = null, bd = maxD; for (const e of enemies) if (!e.dead) { const d = e.pos.distanceTo(p); if (d < bd) { bd = d; best = e; } } return best; }
function orbsUpdate(dt, t) {
  const berserk = P.furyT > 0 && mode !== 'title'; const list = aliveOrbs(); const n = list.length;
  let chit = 0;
  const playing = mode === 'play';
  list.forEach((o, i) => {
    o.cd -= dt; o.flash = Math.max(0, o.flash - dt * 2); o.atk = Math.max(0, o.atk - dt * 4);
    let goal = null, tEnemy = null, tBoss = false;
    if (playing && (berserk || o.mode === 'attack')) {
      if (o.target === 'boss' && boss.on && boss.hp > 0 && !boss.dying && boss.st !== 'enter') tBoss = true;
      else if (o.target && o.target !== 'boss' && !o.target.dead) tEnemy = o.target;
      else {
        const from = berserk ? V(o.x, 0, o.z) : (o.tp || P.pos);
        tEnemy = nearestEnemy(from, berserk ? 16 : 9);
        if (!tEnemy && boss.on && boss.hp > 0 && boss.pos.distanceTo(from) < 14) tBoss = true;
        o.target = tEnemy || (tBoss ? 'boss' : null);
        if (!tEnemy && !tBoss && !berserk) { if (o.tp && Math.hypot(o.x - o.tp.x, o.z - o.tp.z) > 1.5) goal = o.tp; else o.mode = 'follow'; }
      }
      if (tEnemy) goal = tEnemy.pos; if (tBoss) goal = boss.pos;
    }
    if (!goal) {
      const ringR = i < 12 ? 1.5 : i < 28 ? 2.4 : 3.2, cnt = i < 12 ? 12 : i < 28 ? 16 : 20;
      const a = (i / cnt) * Math.PI * 2 + t * 0.15 + (i < 12 ? 0 : 0.3);
      goal = V(P.pos.x + Math.cos(a) * ringR - Math.sin(P.yaw) * 0.8, 0, P.pos.z + Math.sin(a) * ringR - Math.cos(P.yaw) * 0.8);
    }
    o.jt -= dt; if (o.jt <= 0) { o.jt = 0.12 + Math.random() * 0.25; o.jx = (Math.random() - 0.5) * 0.9; o.jz = (Math.random() - 0.5) * 0.9; o.burst = Math.random() < 0.25 ? 0.1 : 0.7 + Math.random() * 0.9; if (Math.random() < 0.05) chit++; }
    const gx = goal.x + o.jx, gz = goal.z + o.jz;
    const dx = gx - o.x, dz = gz - o.z, d = Math.hypot(dx, dz);
    const stopD = tBoss ? 2.8 : tEnemy ? 0.8 : 0.15;
    const sp = (berserk ? 11 : 7.5) * o.burst * (d > 6 ? 1.6 : 1);
    if (d > stopD) { const m = Math.min(d - stopD, sp * dt); o.x += dx / d * m; o.z += dz / d * m; o.spd = Math.min(2, sp / 6); o.yaw += angDiff(Math.atan2(dx, dz), o.yaw) * Math.min(1, dt * 14); }
    else { o.spd *= 0.8; if (tEnemy || tBoss) o.yaw += angDiff(Math.atan2(goal.x - o.x, goal.z - o.z), o.yaw) * Math.min(1, dt * 10); }
    o.phase += dt * (6 + o.spd * 14);
    o.hop = berserk ? Math.abs(Math.sin(t * 9 + o.id)) * 0.18 : 0;
    if ((tEnemy || tBoss) && d < stopD + 0.7 && o.cd <= 0) {
      o.cd = berserk ? 0.25 : 0.5; o.atk = 1;
      if (tEnemy) hitEnemy(tEnemy, berserk ? 5 : 2, tEnemy.pos.clone().sub(V(o.x, 0, o.z)).setY(0).normalize(), { src: 'orb' });
      else { bossDamage(berserk ? 2.2 : 0.8); if (Math.random() < 0.2) fx.burst(V(o.x, 1.2, o.z), 3, 0xff5020, 4, 0.06); }
      if (Math.random() < 0.12) Snd.zap();
    }
  });
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const a = list[i], b = list[j]; const dx = b.x - a.x, dz = b.z - a.z, d2 = dx * dx + dz * dz; if (d2 < 0.36 && d2 > 1e-6) { const d = Math.sqrt(d2), p = (0.6 - d) * 0.5; a.x -= dx / d * p; a.z -= dz / d * p; b.x += dx / d * p; b.z += dz / d * p; } }
  if (chit && mode !== 'title') Snd.chitter();
  orbR.update(orbs, t, berserk);
}
// ------------------------------------------------------------ enemies + allies AI
function enemiesUpdate(dt) {
  for (const e of [...enemies]) {
    const ch = e.ch; e.flashT -= dt;
    if (e.air) {
      e.vy -= 26 * dt; e.y += e.vy * dt; e.pos.addScaledVector(e.vel, dt); e.vel.multiplyScalar(1 - dt * 0.6);
      ch.root.rotation.x += e.spin * dt;
      if (e.vel.length() > 5) for (const o of [...enemies]) if (o !== e && !o.dead && !o.air && o.pos.distanceTo(e.pos) < 1.3) hitEnemy(o, 12, e.vel.clone().normalize(), { launch: true, src: 'bowl' });
      if (e.pos.length() > ARENA_R + 2) { e.pos.setLength(ARENA_R + 2); e.vel.multiplyScalar(-0.3); }
      if (e.y <= 0 && e.vy < 0) {
        e.y = 0; e.air = false; ch.root.rotation.x = 0; addShake(0.1); fx.burst(V(e.pos.x, 0.2, e.pos.z), 10, 0xaaaaaa, 5, 0.15); Snd.step();
        if (e.dead) ch.rig.play('Death01', { restart: true, loop: false, at: 0.6 });
        else { e.st = 'getup'; e.t = 0; ch.rig.play('LayToIdle', { restart: true, loop: false, speed: 1.6 }); }
      }
    } else if (e.dead) {
      e.deadT += dt; if (e.deadT > 1.6) e.y -= dt * 0.6; if (e.deadT > 3.2) { freeEnemy(e); continue; }
    } else if (e.stun > 0) { e.stun -= dt; e.pos.addScaledVector(e.vel, dt); e.vel.multiplyScalar(Math.max(0, 1 - dt * 8)); if (e.stun <= 0) { ch.rig.play(e.s.anim); e.st = 'move'; } }
    else if (e.st === 'getup') { e.t += dt; if (e.t > 1.2) { e.st = 'move'; ch.rig.play(e.s.anim); } }
    else {
      if (!e.target || Math.random() < dt * 0.5) {
        let best = { p: P.pos, ref: 'P' }, bd = P.dead ? 1e9 : P.pos.distanceTo(e.pos) * 0.8;
        for (const a of allies) if (!a.dead) { const d = a.pos.distanceTo(e.pos); if (d < bd) { bd = d; best = { p: a.pos, ref: a }; } }
        for (const o of orbs) if (o.alive && Math.random() < 0.15) { const d = Math.hypot(o.x - e.pos.x, o.z - e.pos.z) * 1.2; if (d < bd) { bd = d; best = { o, ref: o }; } }
        e.target = best;
      }
      const tg = e.target;
      if ((tg.o && !tg.o.alive) || (tg.ref !== 'P' && !tg.o && tg.ref.dead)) { e.target = null; continue; }
      const tp = tg.o ? V(tg.o.x, 0, tg.o.z) : tg.p;
      const to = tp.clone().sub(e.pos).setY(0), d = to.length();
      e.yaw += angDiff(Math.atan2(to.x, to.z), e.yaw) * Math.min(1, dt * 8);
      e.cd -= dt;
      if (e.st === 'atk') {
        e.t += dt;
        const wind = e.kind === 'gunner' ? 0.85 : 0.42;
        if (e.kind === 'gunner') { const am = fx.aims.find((m) => m.userData.e === e) || fx.aims.find((m) => !m.userData.e); if (am) { am.userData.e = e; am.visible = e.t < wind; am.position.set(e.pos.x, 1.4, e.pos.z); am.lookAt(tp.x, 1.2, tp.z); am.scale.set(1, 1, Math.min(25, d)); } }
        if (e.t > wind && !e.hitDone) {
          e.hitDone = true;
          if (e.kind === 'gunner') { const from = V(e.pos.x + Math.sin(e.yaw) * 0.6, 1.45, e.pos.z + Math.cos(e.yaw) * 0.6); fx.fireBolt(from, tp.clone().setY(1.2).sub(from).normalize()); Snd.zap(); for (const m of fx.aims) if (m.userData.e === e) { m.visible = false; m.userData.e = null; } }
          else if (d < e.s.range + 0.5) {
            if (tg.ref === 'P') hurtPlayer(e.s.dmg, e.pos, false);
            else if (tg.o) { tg.o.hp -= 12; tg.o.flash = 0.5; if (tg.o.hp <= 0) killOrb(tg.o); }
            else { tg.ref.hp -= e.s.dmg; fx.burst(V(tg.ref.pos.x, 1.3, tg.ref.pos.z), 6, 0xffb060, 5, 0.08); Snd.metal(); }
          }
        }
        if (e.t > wind + 0.5) { e.st = 'move'; e.cd = e.s.cd * (0.8 + Math.random() * 0.4); ch.rig.play(e.s.anim); }
      } else {
        const want = e.kind === 'gunner' ? 10 : e.s.range * 0.9;
        if (d > want) { e.pos.addScaledVector(to.clone().normalize(), e.s.spd * dt); if (ch.rig.name !== e.s.anim) ch.rig.play(e.s.anim); }
        else if (e.kind === 'gunner' && d < 6) { e.pos.addScaledVector(to.clone().normalize(), -e.s.spd * dt); }
        else if (ch.rig.name !== 'Idle_Loop') ch.rig.play('Idle_Loop');
        if (e.cd <= 0 && d < (e.kind === 'gunner' ? 16 : e.s.range + 0.3)) { e.st = 'atk'; e.t = 0; e.hitDone = false; ch.rig.play(e.kind === 'gunner' ? 'Spell_Simple_Shoot' : e.kind === 'runner' ? 'Punch_Cross' : 'Punch_Jab', { restart: true, loop: false, speed: e.kind === 'gunner' ? 0.9 : 1.1 }); }
      }
    }
    if (!e.air && !e.dead) {
      for (const o of enemies) if (o !== e && !o.dead && !o.air) { const dx = e.pos.x - o.pos.x, dz = e.pos.z - o.pos.z, d2 = dx * dx + dz * dz; if (d2 < 1.0 && d2 > 1e-5) { const d = Math.sqrt(d2); e.pos.x += dx / d * (1 - d) * 0.5; e.pos.z += dz / d * (1 - d) * 0.5; } }
      const pd = e.pos.distanceTo(P.pos); if (pd < 0.9 && pd > 1e-4) e.pos.addScaledVector(e.pos.clone().sub(P.pos).normalize(), 0.9 - pd);
      for (const c of world.colliders) { const dx = e.pos.x - c.x, dz = e.pos.z - c.z, d = Math.hypot(dx, dz); if (d < c.r + 0.4) { e.pos.x = c.x + dx / d * (c.r + 0.4); e.pos.z = c.z + dz / d * (c.r + 0.4); } }
      if (boss.on && !boss.dying) { const d = e.pos.distanceTo(boss.pos); if (d < 2.2 && d > 1e-4) e.pos.addScaledVector(e.pos.clone().sub(boss.pos).normalize(), 2.2 - d); }
      if (e.pos.length() > ARENA_R + 6) e.pos.setLength(ARENA_R + 6);
    }
    ch.root.position.set(e.pos.x, e.y, e.pos.z); ch.root.rotation.y = e.yaw;
    ch.eyeMat.color.setRGB(e.flashT > 0 ? 6 : 3.5, e.flashT > 0 ? 6 : 0.25, e.flashT > 0 ? 6 : 0.15);
  }
  for (const b of fx.bolts) {
    if (!b.on) continue; b.t += dt; b.m.position.addScaledVector(b.v, dt);
    const p = b.m.position;
    if (b.t > 2 || p.y < 0) { b.on = false; b.m.visible = false; continue; }
    if (!P.dead && Math.hypot(p.x - P.pos.x, p.z - P.pos.z) < 0.6 && p.y < 2.2) { b.on = false; b.m.visible = false; hurtPlayer(9, p, false); continue; }
    for (const o of orbs) if (o.alive && Math.hypot(p.x - o.x, p.z - o.z) < 0.45 && p.y < 1.2) { b.on = false; b.m.visible = false; killOrb(o); break; }
    for (const a of allies) if (b.on && !a.dead && Math.hypot(p.x - a.pos.x, p.z - a.pos.z) < 0.6) { b.on = false; b.m.visible = false; a.hp -= 9; }
  }
}
function alliesUpdate(dt) {
  if (dt <= 0) return;
  allies.forEach((a, i) => {
    const ch = a.ch;
    if (a.dead) { a.deadT += dt; if (a.deadT > 3) ch.root.position.y = -Math.min(1.5, (a.deadT - 3) * 0.5); return; }
    if (a.hp <= 0) { a.dead = true; a.deadT = 0; ch.rig.play('Death01', { restart: true, loop: false }); pop('KNIGHT DOWN', V(a.pos.x, 2.2, a.pos.z), '#ff8a7a', 28); return; }
    a.cd -= dt; a.act -= dt;
    let tgt = nearestEnemy(a.pos, 10); if (tgt && tgt.pos.distanceTo(P.pos) > 16) tgt = null;
    let goal, onBoss = false;
    if (tgt) goal = tgt.pos; else if (boss.on && boss.hp > 0 && !boss.dying && boss.pos.distanceTo(a.pos) < 14) { goal = boss.pos; onBoss = true; }
    else goal = V(P.pos.x - Math.sin(P.yaw) * 3 + (i - 1.5) * 2.2, 0, P.pos.z - Math.cos(P.yaw) * 3);
    const to = goal.clone().sub(a.pos).setY(0), d = to.length();
    const reach = tgt ? 1.6 : onBoss ? 4 : 0.5;
    if (a.act <= 0) {
      if (d > reach) { a.pos.addScaledVector(to.clone().normalize(), Math.min(d - reach, 4.2 * dt)); a.yaw += angDiff(Math.atan2(to.x, to.z), a.yaw) * Math.min(1, dt * 8); if (ch.rig.name !== 'Jog_Fwd_Loop') ch.rig.play('Jog_Fwd_Loop'); }
      else {
        a.yaw += angDiff(Math.atan2(to.x, to.z), a.yaw) * Math.min(1, dt * 8);
        if ((tgt || onBoss) && a.cd <= 0) {
          a.cd = 1.1 + Math.random() * 0.6; a.act = 0.5; a.pending = { t: 0.22, tgt, onBoss };
          ch.rig.play(Math.random() < 0.5 ? 'Sword_Regular_A' : 'Sword_Regular_B', { restart: true, loop: false, speed: 1.2 });
        } else if (ch.rig.name !== 'Sword_Idle') ch.rig.play('Sword_Idle');
      }
    }
    if (a.pending) { a.pending.t -= dt; if (a.pending.t <= 0) { const p = a.pending; a.pending = null; if (p.tgt && !p.tgt.dead && p.tgt.pos.distanceTo(a.pos) < 2.4) hitEnemy(p.tgt, 11, p.tgt.pos.clone().sub(a.pos).setY(0).normalize(), { src: 'ally' }); else if (p.onBoss && boss.pos.distanceTo(a.pos) < 5) bossDamage(6); } }
    for (const b of allies) if (b !== a && !b.dead) { const dx = a.pos.x - b.pos.x, dz = a.pos.z - b.pos.z, d2 = dx * dx + dz * dz; if (d2 < 1 && d2 > 1e-5) { const dd = Math.sqrt(d2); a.pos.x += dx / dd * (1 - dd) * 0.5; a.pos.z += dz / dd * (1 - dd) * 0.5; } }
    if (boss.on && !boss.dying) { const db = a.pos.distanceTo(boss.pos); if (db < 2.6 && db > 1e-4) a.pos.addScaledVector(a.pos.clone().sub(boss.pos).normalize(), 2.6 - db); }
    if (a.pos.length() > ARENA_R) a.pos.setLength(ARENA_R);
    ch.root.position.set(a.pos.x, 0, a.pos.z); ch.root.rotation.y = a.yaw;
  });
}
// ------------------------------------------------------------ player
const camFwd = V(0, 0, -1), camRight = V(1, 0, 0);
const C_FURY = new THREE.Color(1.5, 4, 9), C_PACK = new THREE.Color(0.4, 1.6, 4.0);
function playerUpdate(dt, t) {
  if (P.dead) { K.rig.update(dt); return; }
  P.iframe = Math.max(0, P.iframe - dt); P.comboT -= dt; if (P.comboT <= 0) P.comboN = 0;
  P.bat = Math.min(100, P.bat + dt * 3.2);
  if (P.furyT > 0) {
    P.furyT -= dt; furyU.value = Math.min(1, furyU.value + dt * 3); if (P.furyT < 1.5) furyU.value = 0.6 + 0.4 * Math.sin(t * 20);
    if (Math.random() < dt * 30) fx.burst(V(P.pos.x + (Math.random() - 0.5), 0.3 + Math.random() * 1.8, P.pos.z + (Math.random() - 0.5)), 1, 0x5fc8ff, 1.5, 0.12, 3, -2, 0.6);
    if (P.furyT <= 0) { furyU.value = 0; pop('FURY SPENT', V(P.pos.x, 2.4, P.pos.z), '#8ab', 28); }
  }
  K.packLight.intensity = P.furyT > 0 ? 9 + Math.sin(t * 25) * 3 : 2.4;
  K.packMat.color.lerp(P.furyT > 0 ? C_FURY : C_PACK, Math.min(1, dt * 4));
  let ix = 0, iz = 0;
  if (keys.KeyW || keys.ArrowUp) iz -= 1; if (keys.KeyS || keys.ArrowDown) iz += 1; if (keys.KeyA || keys.ArrowLeft) ix -= 1; if (keys.KeyD || keys.ArrowRight) ix += 1;
  ix += stick.x; iz += stick.y;
  const il = Math.hypot(ix, iz); if (il > 1) { ix /= il; iz /= il; }
  const move = V().addScaledVector(camRight, ix).addScaledVector(camFwd, -iz);
  const spd = P.furyT > 0 ? 10.5 : 6.5;
  const a = P.act ? ACT[P.act] : null;
  if (took('KeyF')) { if (P.fury >= 100 && P.furyT <= 0) activateFury(); else if (P.furyT <= 0) pop('FURY ' + Math.floor(P.fury) + '%', V(P.pos.x, 2.4, P.pos.z), '#7ab', 24); }
  else if (took('ShiftLeft', 'ShiftRight', 'KeyL') && (!P.act || P.act === 'hurt' || (P.act !== 'roll' && P.act !== 'furyOn' && P.actT > (a.hit || 0) / a.dur * P.actDur + 0.03))) { doAct('roll'); P.iframe = 0.38; if (move.lengthSq() > 0.01) P.yaw = Math.atan2(move.x, move.z); Snd.roll(); }
  else if (took('KeyJ', 'Mouse0')) { if (!P.act) { P.chainI = 0; doAct(P.furyT > 0 ? FURY_CHAIN[0] : 'slash1'); } else P.comboQ = true; }
  else if (took('KeyK')) { if (!P.act || (a && a.dmg && P.actT > a.hit / a.dur * P.actDur)) doAct(P.furyT > 0 ? 'slam' : 'heavy'); }
  if (took('KeyQ', 'Mouse2')) { sendOrbs(mouseAim ? aimPoint() : null); mouseAim = false; }
  if (took('KeyE')) recallOrbs();
  if (took('KeyR')) overcharge();
  if (P.act) {
    const A = ACT[P.act]; P.actT += dt;
    if (A.dmg) {
      if (P.lunge) { const f = V(Math.sin(P.yaw), 0, Math.cos(P.yaw)); P.pos.addScaledVector(f, P.lunge * dt * Math.max(0, 1 - P.actT / P.actDur * 1.6)); }
      const hitAt = A.hit / A.dur * P.actDur;
      if (!P.hitDone && P.actT >= hitAt) { P.hitDone = true; playerStrike(A); }
      if (P.comboQ && P.actT > hitAt + 0.03) {
        if (P.furyT > 0) { P.chainI = (P.chainI + 1) % FURY_CHAIN.length; doAct(FURY_CHAIN[P.chainI]); }
        else if (P.act === 'slash1') doAct('slash2'); else if (P.act === 'slash2') doAct('slash3');
        else if (P.actT >= P.actDur) doAct('slash1');
      }
    } else if (P.act === 'roll') { const f = V(Math.sin(P.yaw), 0, Math.cos(P.yaw)); P.pos.addScaledVector(f, (P.furyT > 0 ? 15 : 11) * dt * (1 - P.actT / P.actDur * 0.6)); }
    else if (P.act === 'hurt' && move.lengthSq() > 0.01 && P.actT > 0.2) P.actT = P.actDur;
    if (P.act && P.actT >= P.actDur) { P.act = null; P.lunge = 0; }
  }
  if (!P.act) {
    if (move.lengthSq() > 0.01) { P.pos.addScaledVector(move, spd * dt); P.yaw += angDiff(Math.atan2(move.x, move.z), P.yaw) * Math.min(1, dt * 14); K.rig.play(P.furyT > 0 ? 'Sprint_Loop' : 'Jog_Fwd_Loop', { speed: P.furyT > 0 ? 1.3 : 1.15 }); }
    else K.rig.play('Sword_Idle');
  }
  P.pos.addScaledVector(P.vel, dt); P.vel.multiplyScalar(Math.max(0, 1 - dt * 7));
  for (const c of world.colliders) { const dx = P.pos.x - c.x, dz = P.pos.z - c.z, d = Math.hypot(dx, dz); if (d < c.r + 0.5) { P.pos.x = c.x + dx / d * (c.r + 0.5); P.pos.z = c.z + dz / d * (c.r + 0.5); } }
  if (boss.on && !boss.dying) { const d = P.pos.distanceTo(boss.pos); if (d < 2.4 && d > 1e-4) P.pos.addScaledVector(P.pos.clone().sub(boss.pos).setY(0).normalize(), 2.4 - d); }
  if (P.pos.length() > ARENA_R - 1) P.pos.setLength(ARENA_R - 1);
  for (const c of fx.cells) if (c.on && Math.hypot(c.m.position.x - P.pos.x, c.m.position.z - P.pos.z) < 1.4) { c.on = false; c.m.visible = false; P.bat = Math.min(100, P.bat + 15); Snd.pickup(); pop('+BATTERY', V(P.pos.x, 2.2, P.pos.z), '#7fd0ff', 24); }
  K.root.position.set(P.pos.x, 0, P.pos.z); K.root.rotation.y = P.yaw;
  K.rig.update(dt);
  updateCape(K, P.act === 'roll' ? 9 : move.length() * spd, t);
  fx.trailU.uC.value.setRGB(P.furyT > 0 ? 0.6 : 1.4, P.furyT > 0 ? 1.8 : 1.6, P.furyT > 0 ? 4.5 : 2.0);
  fx.trailSample(!!(P.act && ACT[P.act].dmg && ACT[P.act].clip.startsWith('Sword')), K.tipA, K.tipB);
}
// ------------------------------------------------------------ camera
const camPos = V(0, 8, 16), camLook = V();
function cameraUpdate(rdt) {
  let off = V(0, 6.0, 8.4), look = P.pos.clone().add(V(0, 1.3, -1.2)), fov = 55;
  if (boss.on && !boss.dying) { off = V(0, 8.5, 12.5); look.lerp(boss.pos.clone().setY(2), 0.25); }
  if (P.furyT > 0) { off.multiplyScalar(0.9); fov = 60; }
  if (P.act === 'furyOn') { off = V(Math.sin(P.yaw) * 4, 2.6, Math.cos(P.yaw) * 4 + 1); look = P.pos.clone().setY(1.3); fov = 50; }
  let target = P.pos.clone().add(off);
  if (cineT > 0 && cineFocus) { target = cineFocus.clone().add(V(5, 3.5, 19)); look = cineFocus.clone().setY(6 + boss.lift * 0.6); }
  if (qte) {
    const mid = P.pos.clone().lerp(boss.pos, 0.5); const side = V(Math.cos(boss.yaw), 0, -Math.sin(boss.yaw));
    const st = qte.kind === 'finisher' ? qte.step : 0;
    const fwd = V(Math.sin(boss.yaw), 0, Math.cos(boss.yaw));
    target = P.pos.clone().addScaledVector(fwd, 4.5).addScaledVector(side, st % 2 ? -3 : 3).add(V(0, 2.0 + boss.lift * 0.3, 0));
    look = boss.pos.clone().lerp(P.pos, 0.25).setY(2.9 + boss.lift * 0.8); fov = 60;
  }
  if ((mode === 'won' || (mode === 'end' && endWon)) && boss.on) { const dir = P.pos.clone().sub(boss.pos).setY(0).normalize(); target = P.pos.clone().addScaledVector(dir, 9).add(V(dir.z * 5, 4, -dir.x * 5)); look = boss.pos.clone().lerp(P.pos, 0.3).setY(2.5); }
  camPos.lerp(target, Math.min(1, rdt * (qte ? 3 : 5))); camLook.lerp(look, Math.min(1, rdt * 6));
  camera.position.copy(camPos);
  const s = shake * shake; camera.position.x += (Math.random() - 0.5) * s * 0.9; camera.position.y += (Math.random() - 0.5) * s * 0.9; camera.position.z += (Math.random() - 0.5) * s * 0.5;
  camera.lookAt(camLook);
  camera.fov += (fov - fovKick - camera.fov) * Math.min(1, rdt * 10); camera.updateProjectionMatrix();
  shake = Math.max(0, shake - rdt * 1.8); fovKick = Math.max(0, fovKick - rdt * 25);
  camFwd.set(camLook.x - camPos.x, 0, camLook.z - camPos.z).normalize(); camRight.set(-camFwd.z, 0, camFwd.x);
}
// ------------------------------------------------------------ HUD
const hud = { hp: $('hpBar').firstElementChild, bat: $('batBar').firstElementChild, fury: $('furyBar').firstElementChild, boss: $('bossBar').firstElementChild };
function hudUpdate() {
  hud.hp.style.width = (P.hp / P.max * 100) + '%'; $('hpN').textContent = Math.ceil(P.hp);
  hud.bat.style.width = P.bat + '%'; $('batN').textContent = Math.floor(P.bat) + (P.bat >= 50 ? ' · R READY' : '');
  hud.fury.style.width = (P.furyT > 0 ? P.furyT / 14 * 100 : P.fury) + '%';
  $('furyBar').classList.toggle('full', P.fury >= 100 || P.furyT > 0);
  $('furyHint').textContent = P.furyT > 0 ? 'FURY MODE  ' + P.furyT.toFixed(1) + 's' : P.fury >= 100 ? 'FURY READY! PRESS [F]' : '';
  $('orbN').textContent = aliveOrbs().length; $('orbMode').textContent = P.furyT > 0 ? 'BERSERK' : orbCmd;
  const left = enemies.filter((e) => !e.dead).length + spawnQ.length;
  $('waveTxt').firstChild.textContent = 'WAVE ' + wave + '/4'; $('waveSub').textContent = wave === 4 && boss.on ? 'DESTROY SPACENET PRIME' : left + ' SPACENET LEFT';
  $('bossWrap').style.display = boss.on && !boss.dying ? 'block' : 'none'; hud.boss.style.width = Math.max(0, boss.hp / boss.max * 100) + '%';
  $('combo').style.opacity = P.comboN >= 3 ? 1 : 0; $('comboN').textContent = P.comboN;
  $('furyVig').style.opacity = P.furyT > 0 ? 1 : 0;
}
// ------------------------------------------------------------ main loop
let last = performance.now(), T = 0, fpsAcc = 0, fpsN = 0, slowSecs = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const rdt = Math.min(0.08, (now - last) / 1000); last = now;
  if (!qForced && mode === 'play') { fpsAcc += rdt; fpsN++; if (fpsAcc > 2) { const fps = fpsN / fpsAcc; if (fps < 32 && qi > 0) { if (++slowSecs >= 2) { qi--; applyQuality(); slowSecs = 0; } } else slowSecs = 0; fpsAcc = 0; fpsN = 0; } }
  if (slowT > 0) { slowT -= rdt; if (slowT <= 0) slowmo = 1; }
  let dt = rdt * slowmo; if (hitstop > 0) { hitstop -= rdt; dt *= 0.03; }
  if (mode === 'qte') dt *= 0.35;
  T += dt;
  if (bannerT > 0) { bannerT -= rdt; if (bannerT <= 0) $('banner').classList.remove('on'); }
  if (cineT > 0) { cineT -= rdt; if (cineT <= 0 && !qte) document.body.classList.remove('cine'); }
  if (mode === 'title') {
    titleIdle(rdt, now / 1000);
    if (took('Enter', 'Space', 'KeyJ', 'Mouse0')) { Snd.start(); Snd.setScene('game'); Snd.ui(); $('title').classList.add('off'); $('hud').classList.add('on'); resetRun(Math.min(4, Math.max(1, +(QP.get('wave') || 1)))); }
  } else if (mode !== 'end') {
    if (mode === 'qte') updateQTE(rdt);
    if (mode === 'play' && cineT <= 0) playerUpdate(dt, T);
    else { K.rig.update(dt); K.root.position.set(P.pos.x, 0, P.pos.z); K.root.rotation.y = P.yaw; updateCape(K, 0, T); fx.trailSample(mode === 'qte', K.tipA, K.tipB); }
    if (mode !== 'qte') enemiesUpdate(dt);
    alliesUpdate(mode === 'qte' ? 0 : dt);
    orbsUpdate(mode === 'qte' ? dt * 0.3 : dt, T);
    bossUpdate(dt, T);
    for (const e of enemies) e.ch.rig.update(mode === 'qte' ? 0 : dt);
    for (const a of allies) a.ch.rig.update(dt);
    if (mode === 'play') {
      if (bossTimer > 0) { bossTimer -= dt; if (bossTimer <= 0 && wave === 4) bossEnter(); }
      spawnT -= dt;
      const alive = enemies.filter((e) => !e.dead).length;
      if (spawnQ.length && spawnT <= 0 && alive < 12) { if (spawnEnemy(spawnQ[0])) spawnQ.shift(); spawnT = 0.6; }
      if (wave < 4 && !spawnQ.length && alive === 0 && waveClearT <= 0) { waveClearT = 3; banner('WAVE CLEARED<small>+6 ORBS · KNIGHTS REGROUP</small>', '#9fe4ff', 2.6); Snd.win(); P.hp = Math.min(P.max, P.hp + 25); }
      if (waveClearT > 0) { waveClearT -= dt; if (waveClearT <= 0) { orbs.splice(0, orbs.length, ...orbs.filter((o) => o.alive)); for (let i = 0; i < 6 && orbs.length < 44; i++) addOrb(P.pos); for (const al of allies) if (!al.dead) al.hp = Math.min(150, al.hp + 50); startWave(wave + 1); } }
    }
    if (mode === 'dying' || mode === 'won') { endT -= rdt; if (endT <= 0) showEnd(mode === 'won'); }
    fx.update(dt);
    world.update(T, dt, camera.position, P.pos);
    cameraUpdate(rdt);
    hudUpdate();
  } else {
    fx.update(dt); world.update(T, dt, camera.position, P.pos); orbsUpdate(dt, T); cameraUpdate(rdt);
    for (const e of enemies) e.ch.rig.update(dt); K.rig.update(dt);
    if (endWon) bossUpdate(dt, T);
    if (performance.now() - endShownAt > 900 && took('Enter', 'Space')) { Snd.ui(); $('end').classList.add('off'); $('hud').classList.add('on'); resetRun(endWon ? 1 : wave); }
    if (took('KeyT', 'Escape')) location.reload();
  }
  Snd.update(rdt);
  flashA = Math.max(0, flashA - rdt * 2.2); $('flash').style.background = flashC; $('flash').style.opacity = flashA;
  hurtA = Math.max(0, hurtA - rdt * 1.5); $('vig').style.opacity = hurtA + (P.hp < 30 && mode === 'play' ? 0.25 + 0.15 * Math.sin(now / 150) : 0);
  const r0 = performance.now();
  if (window.__capDirect) renderer.render(scene, camera); else composer.render();
  perf.render = perf.render * 0.9 + (performance.now() - r0) * 0.1; perf.frame = perf.frame * 0.9 + (performance.now() - now) * 0.1;
}
const perf = { render: 0, frame: 0 }; let lastMode = ''; const modeLog = [];
function showEnd(won) {
  mode = 'end'; endShownAt = performance.now(); for (const k in pressed) pressed[k] = false; endWon = won; $('hud').classList.remove('on'); document.body.classList.remove('cine');
  const secs = Math.round((performance.now() - stats.t0) / 1000);
  $('endTitle').textContent = won ? 'SPACENET IS DOWN' : 'THE KNIGHT HAS FALLEN'; $('endTitle').className = won ? 'win' : 'lose';
  $('endStats').innerHTML = `Wave ${wave}/4 · ${stats.wrecked} SpaceNet wrecked · best combo ${stats.maxCombo} · ${aliveOrbs().length} orbs left · ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  $('endPress').textContent = won ? 'ENTER: PLAY AGAIN · T: TITLE' : 'ENTER: RETRY WAVE ' + wave + ' · T: TITLE';
  $('end').classList.remove('off'); if (won) Snd.win();
}
function titleIdle(rdt, t) {
  K.root.position.set(0, 0, 0); K.root.rotation.y = 0; K.rig.update(rdt); updateCape(K, 0, t);
  allies.forEach((a, i) => { a.ch.root.position.set([-2.4, -1.3, 1.3, 2.4][i], 0, -1.4 - (i % 2) * 0.7); a.ch.root.rotation.y = 0; a.ch.rig.update(rdt); });
  P.pos.set(0, 0, 0); P.yaw = 0;
  orbsUpdate(rdt, t);
  world.update(t, rdt, camera.position, P.pos); fx.update(rdt);
  const a = Math.sin(t * 0.15) * 0.45;
  camera.position.set(Math.sin(a) * 6.5, 1.3, Math.cos(a) * 6.5); camera.lookAt(0, 1.6, 0); camera.fov = 50; camera.updateProjectionMatrix();
}
for (let i = 0; i < 30; i++) addOrb(V(0, 0, 1.2));
applyQuality();
requestAnimationFrame(frame);
window.__ready = true; $('pressTxt').textContent = isTouch ? 'TAP TO START' : 'PRESS ENTER';
// read-only state snapshot for the automated play tests
window.__dbg = {
  snapshot: () => ({ mode, wave, qte: qte ? { kind: qte.kind, step: qte.step, wait: qte.wait > 0, key: QTE_STEPS[qte.kind][qte.step].key } : null,
    p: { hp: P.hp, bat: P.bat, fury: P.fury, furyT: P.furyT, act: P.act, x: P.pos.x, z: P.pos.z, yaw: P.yaw, combo: P.comboN, dead: P.dead },
    enemies: enemies.filter((e) => !e.dead).map((e) => ({ kind: e.kind, x: e.pos.x, z: e.pos.z, hp: e.hp, air: e.air })), spawnQ: spawnQ.length, orbs: aliveOrbs().length,
    orbsAttacking: orbs.filter((o) => o.alive && o.mode === 'attack').length, airborne: enemies.filter((e) => e.air).length,
    boss: boss.on ? { hp: boss.hp, max: boss.max, st: boss.st, x: boss.pos.x, z: boss.pos.z, dying: boss.dying } : null, allies: allies.filter((a) => !a.dead).length, stats, q: QS[qi], cine: cineT > 0, furyGlow: furyU.value, perf, modeLog: modeLog.slice(-8), qteLog: qteLog.slice(-10) }),
};
