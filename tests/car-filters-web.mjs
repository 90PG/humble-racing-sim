// Run with Playwright installed. Set SITE and CHROME for a different build or Chromium executable.
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {createRequire} from 'node:module';
const {chromium} = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({
  ...(process.env.CHROME ? {executablePath:process.env.CHROME} : {channel:'chrome'}),
  args:['--enable-gpu', '--use-angle=metal'],
});
const output = process.argv[2] || '.map-cache/car-filters';
mkdirSync(output, {recursive:true});

async function run(width, height, lang) {
  const mobile = width < 1000;
  const page = await browser.newPage({viewport:{width,height}, hasTouch:mobile, isMobile:mobile});
  const errors = [];
  page.on('pageerror', err => errors.push(String(err)));
  page.on('console', msg => {
    if (/Garage portrait|Wheel preview|TypeError|ReferenceError|Shader Error/.test(msg.text())) errors.push(msg.text().slice(0,250));
  });
  page.setDefaultTimeout(20000);
  const home = page.locator('#home-car-browser'), garage = page.locator('#quick-car');
  const input = root => root.locator('.car-query input');
  const facet = (root, field) => root.locator('[data-facet="' + field + '"]');
  const sort = root => root.locator('.car-sort select');
  const group = (root, key) => root.locator('[data-car-filter="' + key + '"]');
  const toggle = root => root.locator('.car-toggle');
  const ids = root => root.locator('[data-home-car],.car-card').evaluateAll(cards => cards.map(c => c.dataset.homeCar || c.dataset.car));
  const shot = name => page.screenshot({path:output + '/' + width + '-' + name + '.png'});
  const click = loc => mobile ? loc.tap() : loc.click();
  const overflow = root => root.evaluate(el => [el, ...el.querySelectorAll('.car-tools,.car-filters,.car-facets,.car-scroll,.car-card,.car-actions, .car-actions button')].filter(n => n.scrollWidth > n.clientWidth + 1).map(n => n.className));
  let all;
  const result = async (root, expected) => {
    assert.deepEqual(await ids(root), expected);
    assert.equal(await root.locator('.car-count').innerText(), expected.length + ' / ' + all.length);
    assert.deepEqual(await overflow(root), []);
  };
  const act = async (root, field, value) => {
    await facet(root, field).selectOption(value);
    assert.equal(await facet(root, field).inputValue(), value);
  };
  try {
    const url = new URL(process.env.SITE || 'http://127.0.0.1:8147/');
    url.search = new URLSearchParams({stage:'nz-wellington', lang, imagery:0, fast:1, traffic:'off', drive:'manual', car:'c6z06'});
    await page.goto(url.href, {waitUntil:'domcontentloaded'});
    await page.waitForSelector('#boot.hidden', {state:'attached', timeout:80000});
    all = await page.evaluate(() => [...CAR_ORDER]);
    assert.ok(all.length > 0 && new Set(all).size === all.length);
    await result(home, all);
    const initial = await page.evaluate(() => [settings.car,homeStage,settings.muted]);
    const portraits = await home.locator('img').evaluateAll(images => images.map(image => {
      const canvas = document.createElement('canvas');
      canvas.width = 88; canvas.height = 50;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image,0,0,88,50);
      return ctx.getImageData(0,0,88,50).data.filter((v,i) => i % 4 === 3 && v).length;
    }));
    assert.equal(portraits.length, all.length);
    assert.ok(portraits.every(n => n > 400 && n < 4000));
    await shot('initial');
    await click(group(home,'utility'));
    await result(home, ['pickup15','van20','hiace200','containertruck','bus','fv2653','fp1640','tractor','campervan','logtruck','stocktruck','milktruck']);
    await click(group(home,'bike'));
    await result(home, ['monkey125','mc22','r1','mt03','sv650','gsxr750','vstrom650','cf450sr','zx820rr']);
    await click(group(home,'bicycle'));
    await result(home, ['mtb']);
    await click(group(home,'all'));
    await click(toggle(home));
    await act(home,'drive','awd');
    await act(home,'body','suv');
    await result(home,['sq7','x6mf96','prado14','broncoraptor','x7g07','f60jcw','utility16']);
    await sort(home).selectOption('light');
    await result(home,['f60jcw','utility16','prado14','broncoraptor','sq7','x6mf96','x7g07']);
    await shot('filters');
    await click(toggle(home));
    await click(home.locator('[data-remove="body"]'));
    const awdByWeight = await page.evaluate(() => CAR_ORDER.filter(id => CAR_SPECS[id].drive === 'awd')
      .sort((a,b) => CAR_SPECS[a].mass - CAR_SPECS[b].mass));
    await result(home, awdByWeight);
    await input(home).fill('m3');
    await input(home).press('Enter');
    await page.waitForTimeout(150);
    await result(home,[]);
    assert.ok(await home.locator('.car-empty').isVisible());
    assert.equal(await page.evaluate(() => game.race.state), 'title');
    assert.deepEqual(await page.evaluate(() => [settings.car,homeStage,settings.muted]), initial);
    await click(home.locator('.car-empty button'));
    await result(home, all);
    await input(home).fill('X7 30d G07');
    await result(home,['x7g07']);
    assert.ok((await home.locator('[data-home-car="x7g07"]').innerText()).includes('265 PS · 2370 kg'));
    await input(home).fill(lang==='zh'?'普锐斯':'Prius');
    await result(home,['nhw20','liftback10']);
    await shot('prius');
    await input(home).fill(lang==='zh'?'二代普锐斯':'Prius Gen 2');
    await result(home,['nhw20']);
    await input(home).fill(lang==='zh'?'Aqua':'Prius c');
    await result(home,['hybrid12']);
    await input(home).fill('WRX 6MT');
    await result(home,['wrxsti','wrx']);
    for (const [id,info] of [['wrxsti','308 PS · 1490 kg'],['wrx','300 PS · 1540 kg']]) {
      assert.ok((await home.locator('[data-home-car="'+id+'"]').innerText()).includes(info));
    }
    await shot('va');
    await input(home).fill('MX5');
    await result(home,['na6','na8','nb1','nb8','nc1','nc2','nc','nd']);
    await input(home).fill('NA');
    await result(home,['na6','na8']);
    for (const [id,info] of [['na6','120 PS · 940 kg'],['na8','130 PS · 990 kg']]) {
      assert.ok((await home.locator('[data-home-car="'+id+'"]').innerText()).includes(info));
    }
    await input(home).fill('MX5');
    const nd = await home.locator('[data-home-car="nd"]').innerText();
    assert.match(nd, /ND 2\.0 SP/);
    assert.match(nd, /184 PS · 1064 kg/);
    await input(home).fill('ND 2.0');
    await result(home,['nd']);
    await input(home).fill('CF moto 450R');
    await result(home,['cf450sr']);
    await input(home).fill('宝马 335i');
    await result(home,['e90']);
    await input(home).press('Escape');
    await result(home,all);
    await input(home).fill('E90');
    const other = lang === 'en' ? 'zh' : 'en';
    await click(page.locator('.home-lang [data-lang="' + other + '"]'));
    await result(home,['e90','e90323']);
    await click(page.locator('.home-lang [data-lang="' + lang + '"]'));
    assert.equal(await page.locator('#home-garage').count(), 0);
    assert.equal(await home.locator('#home-car-title').innerText(), lang === 'zh' ? '车库' : 'Garage');
    await click(home.locator('[data-home-custom="e90"]'));
    assert.ok(await garage.isVisible());
    assert.ok(await garage.locator('#car-detail').isVisible());
    assert.ok(await garage.locator('.car-tools').isHidden());
    assert.equal(await page.evaluate(() => carDetailType), 'e90');
    await click(garage.locator('[data-dupg="w"] [data-ddir="1"]'));
    assert.equal(await page.evaluate(() => settings.upgrades.e90.w), 1);
    await click(garage.locator('[data-dupg="w"] [data-ddir="-1"]'));
    assert.equal(await page.evaluate(() => settings.upgrades.e90.w), 0);
    await shot('garage-detail');
    await click(page.locator('#car-back'));
    assert.ok(await garage.isHidden());
    assert.equal(await page.evaluate(() => settings.car), initial[0]);
    await result(home, ['e90','e90323']);
    await click(home.locator('[data-home-custom="e90323"]'));
    assert.equal(await page.evaluate(() => carDetailType), 'e90323');
    await click(garage.locator('#car-deploy [data-car="e90323"]:not([data-deploy])'));
    assert.ok(await garage.isHidden());
    assert.equal(await page.evaluate(() => settings.car), 'e90323');
    assert.equal(await home.locator('.home-card.on [data-home-car]').getAttribute('data-home-car'), 'e90323');
    await click(home.locator('.car-tools .car-reset'));
    await result(home,all);
    await input(home).fill('WRX');
    await result(home,['wrxsti','wrx']);
    await click(home.locator('[data-home-custom="wrxsti"]'));
    await click(garage.locator('[data-action="home-garage-close"]'));
    assert.ok(await garage.isHidden());
    await click(home.locator('.car-tools .car-reset'));
    await result(home,all);
    await sort(home).selectOption('sprint');
    const times = await home.locator('.hc-txt span').allInnerTexts();
    // Vehicles that cannot reach 100 km/h have no time and sort last.
    const sorted = await ids(home);
    const seconds = times.map((s,i) => {
      // A bicycle card shows rider power and bike mass in place of the 0–100 time.
      if (sorted[i] === 'mtb') {
        assert.match(s, /W · [0-9.]+ kg$/);
        return Infinity;
      }
      return s.endsWith('—') ? Infinity : Number(s.split(' · ')[1].split(' ')[0]);
    });
    assert.ok(Number.isFinite(seconds[0]) && seconds.at(-1) === Infinity);
    assert.ok(seconds.every((v,i) => v > 0 && (!i || v >= seconds[i-1])));
    await sort(home).selectOption('default');
    await input(home).fill('Civic');
    await result(home,['eg6','ek9','fd2']);
    await click(home.locator('[data-home-car="eg6"]'));
    assert.equal(await page.evaluate(() => settings.car), 'eg6');
    await click(page.locator('#home-start'));
    await page.waitForFunction(() => !$('menu').classList.contains('open') && game.car.spec.id === 'eg6', null, {timeout:60000});
    await page.keyboard.down('ArrowUp');
    await page.waitForFunction(() => game.car.speed > 1, null, {timeout:40000});
    const first = await page.evaluate(() => [game.car.position.x,game.car.position.z]);
    await page.waitForFunction(([x,z]) => Math.hypot(game.car.position.x-x,game.car.position.z-z)>2, first);
    await page.keyboard.up('ArrowUp');
    const frame = await page.locator('#view').screenshot({path:output + '/' + width + '-drive.png'});
    const colors = await page.evaluate(async src => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
      ctx.drawImage(image,0,0,300,150);
      return new Set(new Uint32Array(ctx.getImageData(0,0,300,150).data.buffer)).size;
    }, 'data:image/png;base64,' + frame.toString('base64'));
    assert.ok(colors > 200);
    await page.keyboard.down('KeyV');
    await page.waitForTimeout(120);
    await page.keyboard.up('KeyV');
    await page.waitForSelector('#drive-garage[open]', {state:'attached', timeout:10000});
    assert.ok(await garage.locator('#car-choices').isVisible());
    await click(garage.locator('.car-actions [data-car="ek9"]'));
    assert.ok(await garage.isHidden());
    assert.equal(await page.evaluate(() => settings.car), 'ek9');
    assert.deepEqual(errors,[]);
    console.log(width, height, lang, 'OK', portraits.length, 'portraits,',colors,'frame colors');
  } catch (err) {
    await shot('failure');
    console.error(width, errors, await page.locator('#fatal').textContent());
    throw err;
  } finally {
    await page.close();
  }
}
try {
  for (const args of [[1440,900,'zh'], [844,390,'en'], [667,375,'zh']]) await run(...args);
} finally {
  await browser.close();
}
