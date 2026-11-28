// quick smoke: title + a few seconds of play, screenshots + console errors
const { chromium } = require('playwright-core');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
(async () => {
  const url = process.argv[2] || 'http://127.0.0.1:8811/index.html?q=med';
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width: +(process.env.W||960), height: +(process.env.H||540) } });
  page.on('pageerror', e => console.log('PAGEERR', e.message)); page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('CONSOLE', m.text()); });
  await page.goto(url); await page.waitForFunction(() => window.__ready, null, { timeout: 90000 });
  await sleep(2500); await page.screenshot({ path: 'shots/p-title.png' });
  await page.keyboard.press('Enter'); await sleep(5000);
  await page.screenshot({ path: 'shots/p-play.png' });
  const fps = await page.evaluate(() => new Promise(r => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else r(n / 2); }; requestAnimationFrame(f); }));
  console.log('fps', fps, JSON.stringify((await page.evaluate(() => window.__dbg.snapshot()))).slice(0, 600));
  await browser.close();
})();
