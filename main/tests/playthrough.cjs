const fs = require('fs');
const launch = require('./browser.cjs');
const mode = process.argv[2] || 'menu',
  base = process.env.BASE || 'http://127.0.0.1:3000';
const assert = require('node:assert/strict');
(async () => {
  const browser = await launch();
  try {
    const p = await browser.newPage({ viewport: { width: 1440, height: 864 } }),
      errors = [];
    fs.mkdirSync('checks', { recursive: true });
    p.on('console', (m) => {
      if (m.type() === 'error') {
        errors.push(m.text());
        console.log('BROWSER ERROR', m.text().slice(-1354));
      }
    });
    p.on('pageerror', (e) => {
      console.log('BROWSER ERROR', e.stack);
      errors.push(e.message);
    });
    p.on('requestfailed', (r) => {
      if (!r.url().includes('font')) console.log('FAILED', r.url().slice(-70), r.failure()?.errorText);
    });
    if (mode === 'offline') await p.routeWebSocket('**/orbit', (ws) => ws.close());
    await p.goto(base);
    const wait = (ms) => p.waitForTimeout(ms),
      click = async (selector) => p.locator(selector).first().click({ timeout: 8500 }),
      key = (k) => p.keyboard.press(k);
    const waitFor = (q, t = 9500) => p.locator(q).first().waitFor({ timeout: t });
    const shot = async (name, delay = 560) => {
      await wait(delay);
      await p.screenshot({ path: `checks/${name}.jpg`, quality: 93, timeout: 12000 });
      console.log(
        name,
        await p.evaluate(() => document.querySelector('.game')?.dataset.network),
        await p.evaluate(() => document.body.innerText.slice(0, 120).replaceAll('\n', '/')),
      );
    };
    await waitFor('.game:not([data-network=boot])');
    assert.equal(
      await p.locator('.game').getAttribute('data-network'),
      mode === 'offline' ? 'local' : 'live',
    );
    await p.evaluate(() => document.fonts.ready);
    await wait(1150);
    console.log('Canvas', await p.evaluate(() => document.querySelector('canvas').outerHTML));
    if (mode === 'menu') {
      await shot('main');
      await click('.main-actions .secondary');
      await shot('parts');
      await key('Escape');
      await click('.navigation button:nth-child(2)');
      await shot('research');
      await click('.research-tabs button:nth-child(2)');
      await shot('theory');
      await click('.navigation button:nth-child(3)');
      await shot('map');
      await click('.chart-object');
      await shot('galaxy');
      await click('.chart-object');
      await shot('system');
      await key('Escape');
      await p.setViewportSize({ width: 1280, height: 720 });
      await shot('small');
      await p.setViewportSize({ width: 393, height: 852 });
      await shot('mobile');
      await click('.main-actions .secondary');
      await shot('m-parts');
      await key('Escape');
      await click('.navigation button:nth-child(2)');
      await shot('m-research');
      await click('.navigation button:nth-child(3)');
      await click('.locate');
      await shot('m-map');
    } else if (mode === 'flight') {
      await click('.launch');
      await waitFor('.survey');
      await shot('cockpit', 1450);
      await click('.survey .hud-action');
      await waitFor('.landing-info', 8000);
      await shot('survey');
      await click('.survey .hud-action');
      await waitFor('.flight-warning');
      await shot('entry', 12300);
      await waitFor('.construction', 31000);
      await shot('land', 1850);
      await click('.build-list button:nth-child(1)');
      await p.mouse.move(910, 454);
      await shot('grid');
      await p.mouse.click(910, 454);
      await shot('built');
      await click('.takeoff');
      await waitFor('.survey');
      await key('Escape');
      await shot('paused');
      await click('.pause-actions button:last-child');
      await waitFor('.launch');
    } else if (mode === 'research' || mode === 'offline') {
      await click('.system-menu button');
      await click('.pilot button');
      await p.locator('.pilot input').fill('航行者');
      await key('Enter');
      await shot('account');
      await key('Escape');
      await click('.navigation button:nth-child(2)');
      await click('.workbench .primary');
      await waitFor('.engine-list');
      await shot('inventory');
      assert.match(await p.locator('.engine-name b').first().innerText(), /^跃迁引擎 /);
      const design = (await p.locator('.eng-specs dd').first().innerText()).split(' ')[0];
      await click('.engine-list button:not(:disabled)');
      await wait(390);
      await click('.navigation button:first-child');
      await shot('upgraded');
      const stats = await p.locator('.metrics dd').first().innerText();
      assert(stats.startsWith(design) && !stats.includes('1,280'));
      await p.reload();
      await waitFor('.game:not([data-network=boot])');
      await wait(950);
      assert.equal(await p.locator('.metrics dd').first().innerText(), stats);
      await click('.system-menu button');
      await waitFor('.pilot');
      assert((await p.locator('.pilot').innerText()).includes('航行者'));
      await key('Escape');
      await click('.navigation button:nth-child(3)');
      await click('.locate');
      await click('.target-title button:last-child');
      await click('.target-box .cut');
      await click('.launch');
      await waitFor('.survey');
      await click('.survey .hud-action');
      await waitFor('.landing-info.unsafe', 8000);
      await shot('hostile');
    } else if (mode === 'controls') {
      await click('[aria-label="设置"]');
      await click('[aria-label="动态星尘与镜头晃动"]');
      await key('Escape');
      const nose = p.locator('[aria-label^="外壳装甲："]');
      const x = async () => Math.round((await nose.boundingBox()).x);
      const start = await x();
      await p.mouse.move(701, 588);
      await p.mouse.down();
      await p.mouse.move(846, 667, { steps: 6 });
      await p.mouse.up();
      await wait(920);
      assert(Math.abs(start - (await x())) > 32);
      await shot('rotated', 150);
      await key('r');
      await wait(630);
      assert(Math.abs(start - (await x())) <= 3);
      await p.mouse.move(753, 551);
      await p.mouse.wheel(0, -236);
      await wait(620);
      assert((await x()) < start - 25);
      await key('r');
      await wait(720);
      await nose.hover();
      await shot('hover', 300);
      await nose.click();
      await waitFor('.parts-panel');
      assert.equal(await p.locator('.slot-switcher [aria-pressed=true]').innerText(), '外壳装甲');
      await click('.part-item:not(:disabled)');
      await wait(700);
      await click('.slot-switcher button:nth-child(6)');
      await click('.part-item:not(:disabled)');
      await wait(500);
      await key('Escape');
      assert((await p.locator('.metrics dd').last().innerText()).startsWith('580'));
      await click('.launch');
      await waitFor('.sleep-btn');
      await p.keyboard.down('w');
      await wait(1150);
      await p.keyboard.up('w');
      await wait(350);
      assert(parseInt(await p.locator('.velocity-read b').innerText()) > 12);
      await key('c');
      await waitFor('.pod-cover');
      await shot('cryo');
      await key('c');
      await wait(430);
      await key('m');
      await waitFor('.chart-head');
      await key('m');
      await waitFor('.survey');
      await key('Escape');
      await click('.pause-actions button:last-child');
      await waitFor('.launch');
    } else if (mode === 'sizes') {
      for (const [width, height] of [
        [1536, 864],
        [1366, 768],
        [1152, 768],
        [1024, 768],
        [768, 1024],
        [844, 390],
        [375, 667],
      ]) {
        await p.setViewportSize({ width, height });
        await shot(`s-${width}`);
      }
    } else throw Error('Unknown test');
    assert(!errors.length, errors.join(' ').slice(-1300));
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
