// Real-time Playwright play test with REAL keyboard events (no autopilot inside the game).
// A small bot reads the game state and presses keys like a player would.
// Usage: node tools/play-tests.js [baseUrl]   (default http://127.0.0.1:8811/index.html)
const { chromium } = require('playwright-core');
const FS = require('fs'), PATH = require('path');
const BASE = process.argv[2] || 'http://127.0.0.1:8811/index.html';
const W = +(process.env.W || 640), H = +(process.env.H || 360);
const SHOT = PATH.resolve(__dirname, '../shots'); FS.mkdirSync(SHOT, { recursive: true });
const ONLY = process.env.ONLY || 'waves,boss,lose';
let failed = 0;
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const pass = (n, x) => log('PASS  ' + n + (x ? '  ' + x : ''));
const fail = (n, x) => { failed++; log('FAIL  ' + n + (x ? '  ' + x : '')); };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function session(query, fn) {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(BASE + query); await page.waitForFunction(() => window.__ready, null, { timeout: 90000 });
  await sleep(1500);
  const kb = page.keyboard;
  const st = () => page.evaluate(() => window.__dbg.snapshot());
  const snap = (n) => page.screenshot({ path: PATH.join(SHOT, n + '.png') });
  const held = new Set();
  const hold = async (keys) => { for (const k of [...held]) if (!keys.includes(k)) { await kb.up(k); held.delete(k); } for (const k of keys) if (!held.has(k)) { await kb.down(k); held.add(k); } };
  // bot: walk to the nearest target and fight with real keys
  const bot = { lastQ: 0, lastK: 0, furyUsed: 0, slams: 0, oc: 0, qMashes: 0, qKeys: [] };
  async function step(s, opts = {}) {
    if (s.mode === 'qte' && s.qte) {
      await hold([]);
      if (!s.qte.wait) {
        if (s.qte.key === 'Space') { for (let i = 0; i < 4; i++) { await kb.press('Space'); bot.qMashes++; await sleep(45); } }
        else { await kb.press(s.qte.key); bot.qKeys.push(s.qte.key); await sleep(150); }
      }
      return;
    }
    if (s.mode !== 'play') { await hold([]); return; }
    let tx = null, tz = null, tr = 2.0;
    if (opts.idle) { await hold([]); return; }
    let best = 1e9;
    for (const e of s.enemies) { const d = Math.hypot(e.x - s.p.x, e.z - s.p.z); if (d < best && Math.hypot(e.x, e.z) < 31) { best = d; tx = e.x; tz = e.z; } }
    if (s.boss && !s.boss.dying) { const d = Math.hypot(s.boss.x - s.p.x, s.boss.z - s.p.z) - 2.5; if (d < best || tx === null) { best = d; tx = s.boss.x; tz = s.boss.z; tr = 4.2; } }
    const now = Date.now();
    if (s.p.fury >= 100 && s.p.furyT <= 0 && !opts.noFury && now - (bot.lastF || 0) > 2000) { bot.lastF = now; await hold([]); await kb.press('KeyF'); bot.furyUsed++; log('  bot: F (fury)'); return; }
    if (s.p.bat >= 50 && !opts.noOC && now - (bot.lastR || 0) > 2500 && s.enemies.filter(e => Math.hypot(e.x - s.p.x, e.z - s.p.z) < 7).length >= 2) { bot.lastR = now; await kb.press('KeyR'); bot.oc++; log('  bot: R (overcharge)'); }
    if (now - bot.lastQ > 7000 && tx !== null) { await kb.press('KeyQ'); bot.lastQ = now; }
    if (tx === null) { await hold([]); return; }
    const dx = tx - s.p.x, dz = tz - s.p.z, d = Math.hypot(dx, dz);
    if (d > tr) {
      const keys = []; if (dz < -0.5) keys.push('KeyW'); if (dz > 0.5) keys.push('KeyS'); if (dx < -0.5) keys.push('KeyA'); if (dx > 0.5) keys.push('KeyD');
      await hold(keys);
    } else {
      await hold([]);
      if (s.p.furyT > 0 && now - bot.lastK > 1200) { await kb.press('KeyK'); bot.lastK = now; bot.slams++; }
      else if (now - bot.lastK > 2500 && Math.random() < 0.3) { await kb.press('KeyK'); bot.lastK = now; }
      else { await kb.press('KeyJ'); await sleep(60); await kb.press('KeyJ'); }
      if (s.p.hp < 45 && Math.random() < 0.15) await kb.press('ShiftLeft');
    }
  }
  try { await fn({ page, kb, st, snap, step, bot, hold, errs }); }
  finally { await hold([]); if (errs.length) fail('console errors', errs.slice(0, 5).join(' | ')); else pass('no console errors'); await browser.close(); }
}
async function until(st, cond, ms, every) { const t0 = Date.now(); let s; while (Date.now() - t0 < ms) { s = await st(); if (cond(s)) return s; if (every) await every(s); else await sleep(150); } return null; }

(async () => {
  if (ONLY.includes('waves')) await session('?q=low', async ({ kb, st, snap, step, bot, hold }) => {
    log('--- session 1: waves 1-2, controls, orbs, fury, overcharge');
    await snap('01-title');
    if ((await st()).mode === 'title') pass('title screen');
    await kb.press('Enter');
    let s = await until(st, s => s.mode === 'play', 10000); if (s) pass('game starts on Enter', 'orbs=' + s.orbs + ' allies=' + s.allies); else fail('start');
    // movement check
    const z0 = (await st()).p.z; await kb.down('KeyW'); await sleep(1200); await kb.up('KeyW');
    const z1 = (await st()).p.z; if (z1 < z0 - 1) pass('W moves the knight', z0.toFixed(1) + ' -> ' + z1.toFixed(1)); else fail('W move', z0 + '->' + z1);
    // orb command
    await until(st, s => s.enemies.length > 0, 20000);
    await kb.press('KeyQ');
    s = (await until(st, s => s.orbsAttacking > 0, 3000)) || await st(); if (s.orbsAttacking > 0) pass('Q sends the orb swarm', s.orbsAttacking + ' orbs attacking'); else fail('Q orbs', JSON.stringify(s.orbsAttacking));
    await sleep(2500); await snap('02-orbs-attack');
    await kb.press('KeyE');
    s = (await until(st, s => s.orbsAttacking === 0, 3000)) || await st(); if (s.orbsAttacking === 0) pass('E recalls the orbs'); else fail('E recall', s.orbsAttacking);
    // dodge
    await kb.press('ShiftLeft'); s = await until(st, s => s.p.act === 'roll', 1500, () => sleep(30)); if (s) pass('Shift dodge roll'); else fail('roll');
    // fight wave 1 with real keys
    let sawGround = false, shotFight = false, shotFury = false, sawFury = false, sawSlam = false, sawOC = false, ocBefore = 0;
    const t0 = Date.now();
    s = await until(st, s => s.wave >= 2 || s.mode !== 'play' && s.mode !== 'qte', 420000, async (s) => {
      if (!shotFight && s.stats.maxCombo >= 3) { shotFight = true; await snap('03-combo'); pass('J sword combo hits', 'best combo=' + s.stats.maxCombo); }
      if (s.p.furyT > 0 && !sawFury) { sawFury = true; pass('F activates FURY MODE', 'furyT=' + s.p.furyT.toFixed(1) + ' crack glow=' + s.furyGlow.toFixed(2)); await sleep(500); await snap('04-fury'); }
      if (s.p.furyT > 0 && !sawGround && !s.p.act && s.enemies.some(e => Math.hypot(e.x - s.p.x, e.z - s.p.z) < 6)) {
        await hold([]); await kb.press('KeyK');
        const g = await until(st, s => s.p.act === 'slam', 3000, () => sleep(15));
        if (g) { sawGround = true; pass('K in fury = GROUND SLAM shockwave', 'glow=' + g.furyGlow.toFixed(2)); await sleep(350); await snap('05b-ground-slam'); }
      }
      if (s.p.furyT > 0 && s.airborne > 0 && !sawSlam) { sawSlam = true; pass('fury hits launch enemies flying', 'airborne=' + s.airborne); await snap('05-fury-launch'); }
      if (!sawOC && s.p.bat < ocBefore - 40) { sawOC = true; pass('R Overcharge orb burst', 'battery ' + ocBefore.toFixed(0) + ' -> ' + s.p.bat.toFixed(0)); await sleep(200); await snap('06-overcharge'); }
      ocBefore = s.p.bat;
      await step(s); await sleep(80);
    });
    if (s && s.wave >= 2) pass('wave 1 cleared -> wave 2', ((Date.now() - t0) / 1000).toFixed(0) + 's, wrecked=' + s.stats.wrecked + ' orbs=' + s.orbs); else fail('wave 1 clear', JSON.stringify(await st()).slice(0, 300));
    // keep fighting into wave 2 until fury used if not yet
    s = await until(st, s => (sawFury && sawSlam && sawOC && sawGround) || s.mode !== 'play' && s.mode !== 'qte' || s.wave >= 3, 300000, async (s) => {
      if (s.p.furyT > 0 && !sawFury) { sawFury = true; pass('F activates FURY MODE', 'furyT=' + s.p.furyT.toFixed(1) + ' crack glow=' + s.furyGlow.toFixed(2)); await sleep(500); await snap('04-fury'); }
      if (s.p.furyT > 0 && !sawGround && !s.p.act && s.enemies.some(e => Math.hypot(e.x - s.p.x, e.z - s.p.z) < 6)) {
        await hold([]); await kb.press('KeyK');
        const g = await until(st, s => s.p.act === 'slam', 3000, () => sleep(15));
        if (g) { sawGround = true; pass('K in fury = GROUND SLAM shockwave', 'glow=' + g.furyGlow.toFixed(2)); await sleep(350); await snap('05b-ground-slam'); }
      }
      if (s.p.furyT > 0 && s.airborne > 0 && !sawSlam) { sawSlam = true; pass('fury hits launch enemies flying', 'airborne=' + s.airborne); await snap('05-fury-launch'); }
      if (!sawOC && s.p.bat < ocBefore - 40) { sawOC = true; pass('R Overcharge orb burst', 'battery ' + ocBefore.toFixed(0) + ' -> ' + s.p.bat.toFixed(0)); await snap('06-overcharge'); }
      if (s.p.act === 'slam' && !sawGround) { sawGround = true; pass('K in fury = GROUND SLAM shockwave', 'airborne=' + s.airborne); await sleep(250); await snap('05b-ground-slam'); }
      ocBefore = s.p.bat;
      await step(s); await sleep(80);
    });
    s = await st();
    log('  state after session 1:', 'wave', s.wave, 'mode', s.mode, 'hp', s.p.hp.toFixed(0), 'wrecked', s.stats.wrecked, 'bestCombo', s.stats.maxCombo, 'bot', JSON.stringify(bot));
    if (!sawFury) fail('fury mode not reached'); if (!sawOC) fail('overcharge not seen');
  });
  if (ONLY.includes('boss')) await session('?q=low&wave=4' + (process.env.BOSSHP ? '&bosshp=' + process.env.BOSSHP : ''), async ({ kb, st, snap, step, bot }) => {
    log('--- session 2: boss wave, clash QTE, cinematic finisher QTE -> win');
    await kb.press('Enter');
    let s = await until(st, s => s.boss && s.boss.st === 'enter', 30000); if (s) pass('SpaceNet Prime drops in'); else fail('boss enter');
    await sleep(1800); await snap('07-boss-enter');
    let clash = false, fin = false, shotQ = 0;
    s = await until(st, s => s.mode === 'end' || s.mode === 'dying' || s.mode === 'won', 900000, async (s) => {
      if (s.qte && s.qte.kind === 'clash' && !clash) { clash = true; pass('clash QTE at half health'); }
      if (s.qte && s.qte.kind === 'finisher' && !fin) { fin = true; pass('finisher QTE starts at 0 HP'); }
      if (s.qte && !s.qte.wait && shotQ < 3 && (s.qte.kind === 'finisher' || shotQ === 0)) { shotQ++; await snap('08-qte-' + shotQ); }
      await step(s); await sleep(s.mode === 'qte' ? 20 : 80);
    });
    s = await until(st, s => s.mode === 'end', 30000);
    await sleep(800); await snap('09-win-or-end');
    log('  QTE keys pressed:', bot.qKeys.join(','), 'mashes', bot.qMashes); const fsnap = await st(); log('  qteLog', fsnap.qteLog.join(' '), 'modeLog', fsnap.modeLog.join(' '));
    if (s && s.stats && (await st()).boss && (await st()).boss.dying) pass('finisher QTE completed -> SPACENET IS DOWN win screen', 'best combo ' + s.stats.maxCombo); else fail('boss win', JSON.stringify(await st()).slice(0, 300));
  });
  if (ONLY.includes('lose')) await session('?q=low&wave=4', async ({ kb, st, snap, step }) => {
    log('--- session 3: stand in front of the boss and do nothing -> loss');
    await kb.press('Enter');
    await until(st, s => s.boss && s.boss.st === 'idle', 40000);
    let s = await until(st, s => s.mode === 'end' || s.mode === 'dying', 400000, async (s) => { await step(s, { idle: true }); await sleep(200); });
    s = await until(st, s => s.mode === 'end', 20000);
    await sleep(800); await snap('10-lose');
    if (s && s.p.dead) pass('loss -> THE KNIGHT HAS FALLEN screen'); else fail('lose', JSON.stringify(await st()).slice(0, 200));
    await kb.press('Enter'); s = await until(st, s => s.mode === 'play' && s.p.hp === 100, 10000);
    if (s) pass('Enter retries the wave', 'wave ' + s.wave); else fail('retry');
  });
  log(failed ? failed + ' FAILED' : 'ALL PASSED'); process.exit(failed ? 1 : 0);
})();
