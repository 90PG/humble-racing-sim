// Optional real LINZ/CORS test. Run with Playwright against the unpacked NZ site.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const {chromium} = createRequire(import.meta.url)('playwright');
const url = process.env.SITE || 'http://127.0.0.1:3000/';
const local = process.argv.includes('--local');
const profile = mkdtempSync(join(tmpdir(), 'nz-dem-'));
const linz = /^https:\/\/nz-elevation\./;
const tg = ['wellington','-41.001504,174.963414'];
const south = ['southland','-46.411,168.35'];

async function visit([region, at], mode) {
  const context = await chromium.launchPersistentContext(profile, {
    executablePath:process.env.CHROME, viewport:{width:932,height:430}, isMobile:true, hasTouch:true,
    args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist'],
  });
  const page = context.pages()[0];
  page.setDefaultTimeout(250000);
  const errors = [], requests = [], responses = [], packages = [];
  let blocked = mode !== 'online';
  await context.route(linz, route => {
    requests.push(route.request().headers().range);
    return blocked ? route.abort('internetdisconnected') : route.continue();
  });
  context.on('response', response => {
    if (linz.test(response.url())) responses.push([response.status(), Number(response.headers()['content-length'])]);
    if (response.url().includes('/data/dem8/')) packages.push(response.status());
  });
  page.on('pageerror', error => errors.push(error.message));
  try {
    const started = Date.now(), target = new URL(url);
    target.search = new URLSearchParams({stage:'nz-'+region,at,drive:'manual',autostart:1,fast:1,
      light:'day',weather:'dry',traffic:'off',noaudio:1,imagery:0,q:'low'});
    await page.goto(target.href, {waitUntil:'domcontentloaded'});
    await page.waitForFunction(() => window.__RALLY?.race.state === 'racing' && document.querySelector('#boot.hidden'));
    await page.evaluate(() => { settings.autoGas = false; });
    const ready = Date.now() - started;
    const snapshot = () => page.evaluate(() => {
      const n = __RALLY.nations.nz, {x,y,z} = game.car.position, dem = n.detail?.dem;
      return {x,y,z,ground:n.terrain(x,z),blocks:dem?.keys,retry:Number.isFinite(dem?.retryAt),
        native:dem?.native||0,nativeRetry:Number.isFinite(dem?.nativeRetry),
        installed:Object.keys(window.NZ_DEM8.local).length,corridor:!!window.CORRIDOR_PACKS};
    });
    await page.waitForFunction(() => {
      const n = __RALLY.nations.nz;
      return !n.building && !n.demJob && n.detail?.dem;
    });
    const first = await snapshot();
    assert.ok(Number.isFinite(first.y) && Number.isFinite(first.ground));
    assert.equal(first.installed > 0, local);
    if (!local) assert.equal(first.corridor, false);
    if (mode === 'recover') {
      assert.ok(first.retry && !first.blocks.length && requests.length > 0);
      console.log('LINZ blocked', region, first.ground, requests.length);
      blocked = false;
    }
    if (mode === 'recover' || (mode === 'online' && first.retry)) {
      await page.waitForFunction(() => {
        const n = __RALLY.nations.nz;
        return !n.building && n.detail?.dem?.keys.length && !Number.isFinite(n.detail.dem.retryAt);
      });
    }
    if (!local) await page.waitForFunction(() => {
      const n = __RALLY.nations.nz;
      return !n.building && n.detail?.dem?.native && !Number.isFinite(n.detail.dem.nativeRetry);
    }, {timeout:250000});
    const state = await snapshot();
    console.log(region, mode, {ready,elapsed:Date.now()-started,remote:requests.length,
      bytes:responses.reduce((sum,[,size]) => sum+size,0),files:packages.length,...state});
    assert.ok(state.blocks.length && !state.retry);
    if (local) {
      // This build ships the overview. Only the optional native TIFF
      // directories may be attempted while the network is blocked.
      assert.ok(requests.every(range => /^bytes=0-(16383|65535)$/.test(range)));
      assert.equal(responses.length, 0);
      assert.equal(state.native, 0);
    } else if (mode === 'cached') assert.equal(requests.length, 0);
    else {
      assert.ok(responses.length > 0 && responses.every(([status]) => status === 206));
      assert.ok(requests.every(range => /^bytes=\d+-\d+$/.test(range)));
    }
    if (local) assert.ok(packages.length && packages.every(status => status === 200));
    else assert.equal(packages.length, 0);
    await page.keyboard.down('ArrowUp');
    await page.waitForFunction(p => Math.hypot(game.car.position.x-p.x, game.car.position.z-p.z) > 5, state);
    await page.keyboard.up('ArrowUp');
    assert.deepEqual(errors, []);
    return state;
  } finally { await context.close(); }
}

try {
  const cold = await visit(tg, local ? 'local' : 'online');
  if (!local) {
    const warm = await visit(tg, 'cached');
    assert.deepEqual(warm.blocks, cold.blocks);
    assert.equal(warm.native, cold.native);
    assert.ok(Math.abs(warm.ground-cold.ground) < .02);
    await visit(south, 'recover');
  }
} finally { rmSync(profile, {recursive:true, force:true}); }
