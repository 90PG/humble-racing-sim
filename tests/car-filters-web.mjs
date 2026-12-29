// Run with Playwright installed. Set SITE and CHROME for a different build or Chromium executable.
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {createRequire} from 'node:module';
import {CAR_BRAND_ORDER,CAR_CATALOG,CAR_FAMILIES,carFamilyId} from '../src/js/presentation/hud/car-catalog.mjs';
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
  const ids = root => root.locator('[data-home-car],.car-card:not(.family-card),[data-car-family]').evaluateAll(cards => cards.map(c => c.dataset.carFamily || c.dataset.homeCar || c.dataset.car));
  const shot = name => page.screenshot({path:output + '/' + width + '-' + name + '.png'});
  const checkSummary = async () => {
    if (!mobile) return;
    const clear = await page.evaluate(() => {
      const bounds = id => document.getElementById(id).getBoundingClientRect();
      const button=bounds('home-start'),car=bounds('home-car-detail');
      return car.width>0&&car.height>0&&button.width>0&&button.height>0&&
        (button.top>=car.bottom||button.left>=car.right);
    });
    assert.ok(clear, 'The start button must not obscure the selected vehicle');
  };
  const click = loc => mobile ? loc.tap() : loc.click();
  const overflow = root => root.evaluate(el => [el, ...el.querySelectorAll('.car-tools,.car-filters,.car-facets,.car-scroll,.car-card,.car-actions, .car-actions button')].filter(n => n.scrollWidth > n.clientWidth + 1).map(n => n.className));
  let all;
  const popup = page.locator('#car-variants');
  const cover = (root,family) => root.locator('[data-car-family="'+family+'"]');
  const pick = id => popup.locator('[data-variant="'+id+'"]');
  const custom = id => popup.locator('[data-variant-custom="'+id+'"]');
  const open = async (root,family,expected) => {
    await click(cover(root,family));
    await popup.waitFor();
    const variants = popup.locator('[data-variant]');
    assert.deepEqual(await variants.evaluateAll(rows=>rows.map(row=>row.dataset.variant)),expected);
    assert.equal(await popup.locator('[data-variant-custom]').count(),expected.length);
    assert.ok(await variants.evaluateAll(rows=>rows.every(r=>r.querySelector('img')?.naturalWidth>0)));
    assert.deepEqual(await popup.evaluate(el => [el,...el.querySelectorAll('.variant-list,.variant-row,.variant-select,.variant-stats,.variant-custom')].filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.className)),[]);
  };
  const garageSpecs = async () => {
    const tab=garage.locator('[data-drive-section="specs"]');
    if(await tab.isVisible())await click(tab);
    return garage.locator('#car-detail .detail-body dl').innerText();
  };
  const focusId = () => page.evaluate(()=>document.activeElement.dataset.variant || document.activeElement.dataset.variantCustom || document.activeElement.dataset.carFamily);
  const result = async (root, expected) => {
    // Inputs are individual ids in catalog or sort order. The default
    // view preserves that order within each brand and collapses siblings.
    const byMake = CAR_BRAND_ORDER.flatMap(make=>expected.filter(id=>CAR_CATALOG[id].make===make));
    const shown = [...new Set(byMake.map(id=>{
      const family=carFamilyId(id);
      return family && expected.some(x=>x!==id&&carFamilyId(x)===family) ? family : id;
    }))];
    assert.deepEqual(await ids(root), shown);
    const n=expected.length, models=shown.length;
    const label=await root.locator('.car-count').textContent();
    const en=await root.locator('[data-car-view="make"]').textContent();
    assert.equal(label,n===models ? n+' / '+all.length : /[A-Za-z]/.test(en)
      ? models+' model'+(models===1?'':'s')+' · '+n+' variants' : models+' 款 · '+n+' 版');
    assert.deepEqual(await overflow(root), []);
  };
  const act = async (root, field, value) => {
    await facet(root, field).selectOption(value);
    assert.equal(await facet(root, field).inputValue(), value);
  };
  try {
    const url = new URL(process.env.SITE || 'http://127.0.0.1:8137/');
    url.search = new URLSearchParams({stage:'nz-wellington', lang, imagery:0, fast:1, traffic:'off', drive:'manual', car:'c6z06'});
    await page.goto(url.href, {waitUntil:'domcontentloaded'});
    await page.waitForSelector('#boot.hidden', {state:'attached', timeout:80000});
    const tab=mode=>page.locator('.home-mode-nav [data-home-mode="'+mode+'"]');
    // The selected vehicle and start button now remain below both tabs.
    await checkSummary();
    await click(tab('garage'));
    await click(page.locator('[data-hero="directory"]'));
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
    assert.equal(portraits.length, (await ids(home)).length);
    assert.equal(portraits.length, all.length-Object.values(CAR_FAMILIES).reduce((sum,f)=>sum+f.versions.length-1,0));
    assert.ok(portraits.every(n => n > 400 && n < 4000));
    await shot('initial');
    await click(group(home,'utility'));
    await result(home, ['pickup15','van20','hiace200','containertruck','bus','fv2653','fp1640','tractor','campervan','logtruck','stocktruck','milktruck']);
    await click(group(home,'bike'));
    await result(home, ['monkey125','mc22','r1','mt03','sv650','gsxr750','vstrom650','cf450sr','zx820rr']);
    await click(group(home,'bicycle'));
    await result(home, ['mtb','xtrada7']);
    await click(group(home,'all'));
    await click(toggle(home));
    await act(home,'drive','awd');
    await act(home,'body','suv');
    await result(home,['sq7','x6mf96','prado14','broncoraptor','x7g07','f60jcw','utility16','crv']);
    await sort(home).selectOption('light');
    await result(home,['crv','f60jcw','utility16','prado14','broncoraptor','sq7','x6mf96','x7g07']);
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
    await input(home).fill('Swift Sports');
    await result(home,['zc31s','zc32s','zc33s']);
    for (const [id,summary] of [['zc32s','136 PS · 1050 kg'],['zc33s','140 PS · 970 kg']]) {
      const card=home.locator('[data-home-car="'+id+'"]');
      assert.ok((await card.innerText()).includes(summary));
      assert.ok(await card.locator('img').evaluate(img=>img.naturalWidth>0));
    }
    await input(home).fill('X7 30d G07');
    await result(home,['x7g07']);
    assert.ok((await home.locator('[data-home-car="x7g07"]').innerText()).includes('265 PS · 2370 kg'));
    await input(home).fill('M5');
    await result(home,['e60m5']);
    await input(home).fill('E60');
    await result(home,['e60535d','e60m5']);
    await open(home,'e60',['e60535d','e60m5']);
    const frames=[];
    for(const id of ['e60535d','e60m5']){
      await click(custom(id));
      await page.waitForFunction(id=>spinType===id&&spinRenderer&&!spinDirty&&spinCanvas.clientWidth>0,id);
      frames.push(await page.evaluate(()=>[
        ...spinCenter.toArray(),...spinInner.children[0].position.toArray(),spinHalf,spinCam.zoom
      ]));
      await click(garage.locator('#car-back'));
      await popup.waitFor();
    }
    assert.deepEqual(frames[0],frames[1],'E60 variants use the same camera centre and scale');
    await click(popup.locator('.variant-close'));
    await input(home).fill(lang==='zh'?'普锐斯':'Prius');
    await result(home,['nhw20','liftback10']);
    await shot('prius');
    await input(home).fill(lang==='zh'?'二代普锐斯':'Prius Gen 2');
    await result(home,['nhw20']);
    await input(home).fill(lang==='zh'?'Aqua':'Prius c');
    await result(home,['hybrid12']);
    await input(home).fill('GC8');
    await result(home,['gc8wrx','gc8sti','gc8r']);
    await shot('gc8-bodies');
    await open(home,'gc8',['gc8wrx','gc8sti']);
    await shot('gc8-variants');
    for(const [id,nm] of [['gc8wrx',338],['gc8sti',353]]){
      const label=await pick(id).textContent();
      for(const text of ['1999','5MT','280 PS',nm+' N·m','1270 kg'])assert.ok(label.includes(text),label);
      await click(custom(id));
      await page.waitForFunction(id=>spinType===id&&spinRenderer&&!spinDirty&&spinCanvas.clientWidth>0,id);
      await shot(id+'-garage');
      for(const style of ['none','gt','factory']){
        await click(garage.locator('[data-wing-style="'+style+'"]'));
        await page.waitForFunction(([id,style])=>game.car.models[id].wingStyle===style&&!spinDirty,[id,style]);
      }
      const specs=await garageSpecs();
      for(const text of ['205/50 R16','280 PS','6500 rpm'])assert.ok(specs.includes(text),id+' '+text);
      await click(garage.locator('#car-back'));
      await popup.waitFor();
    }
    await click(popup.locator('.variant-close'));
    await input(home).fill('GC8 Type R');
    await result(home,['gc8r']);
    const coupe=home.locator('[data-home-car="gc8r"]');
    assert.ok((await coupe.innerText()).includes('280 PS · 1260 kg'));
    await click(home.locator('[data-home-custom="gc8r"]'));
    await page.waitForFunction(()=>spinType==='gc8r'&&spinRenderer&&!spinDirty&&spinCanvas.clientWidth>0);
    await shot('gc8r-garage');
    assert.ok((await garageSpecs()).includes('205/50 R16'));
    await click(garage.locator('#car-back'));
    await input(home).fill('WRX 6MT');
    await result(home,['wrxsti','wrx']);
    for (const [id,info] of [['wrxsti','308 PS · 1490 kg'],['wrx','300 PS · 1540 kg']]) {
      assert.ok((await home.locator('[data-home-car="'+id+'"]').innerText()).includes(info));
    }
    await shot('va');
    await input(home).fill('CP9A');
    await result(home,['evo5','evo6']);
    await open(home,'cp9a',['evo5','evo6']);
    for(const [id,year] of [['evo5',1998],['evo6',1999]]){
      const label=await pick(id).textContent();
      for(const text of [year,'5MT','280 PS','373 N·m','1360 kg'])assert.ok(label.includes(text),label);
    }
    await shot('cp9a-variants');
    await page.keyboard.press('End');
    assert.equal(await focusId(),'evo6');
    for(const id of ['evo6','evo5']){
      await click(custom(id));
      await page.waitForFunction(id=>spinType===id&&spinRenderer&&!spinDirty&&spinCanvas.clientWidth>0,id);
      await shot(id+'-garage');
      const specs=await garageSpecs();
      for(const text of ['5 × 114.3 mm','225/45 R17','280 PS','6500 rpm'])assert.ok(specs.includes(text),id+' '+text);
      await click(garage.locator('#car-back'));
      await popup.waitFor();
      assert.equal(await focusId(),id);
    }
    await click(popup.locator('.variant-close'));
    await input(home).fill(lang==='zh'?'进化五代':'EV05');
    await result(home,['evo5']);
    await input(home).fill('EVO VI');
    await result(home,['evo6']);
    const rx8Ids=['rx8base','rx8e','rx8','rx8ms','rx8e06','rx840mt','rx840at',
      'rx8base08','rx8e08','rx8s08','rx8rs','rx8spirit','rx8spiritat'];
    await input(home).fill('RX-8');
    await result(home,rx8Ids);
    await open(home,'rx8',rx8Ids);
    for(const [id,year,gear,ps,mass] of [
      ['rx8base',2003,'5MT',210,1310],['rx8e',2003,'4AT',210,1330],['rx8',2003,'6MT',250,1310],
      ['rx8ms',2004,'6MT',250,1340],['rx8e06',2006,'6AT',215,1340],['rx840at',2007,'6AT',215,1350],
      ['rx8rs',2008,'6MT',235,1350],['rx8spirit',2011,'6MT',235,1350],['rx8spiritat',2011,'6AT',215,1370]
    ]){
      const label=await pick(id).textContent();
      for(const text of [year,gear,ps+' PS',mass+' kg'])assert.ok(label.includes(text),id+' '+label);
    }
    assert.ok((await pick('rx8base').textContent()).includes(lang==='zh'?'标准版':'Standard'));
    assert.ok((await pick('rx840mt').textContent()).includes(lang==='zh'?'转子 40 周年':'40th Anniversary'));
    await page.keyboard.press('Home');
    assert.equal(await focusId(),'rx8base');
    await shot('rx8-early');
    await page.keyboard.press('End');
    assert.equal(await focusId(),'rx8spiritat');
    await shot('rx8-late');
    for(const [id,gear,ports,power] of [['rx8spiritat',6,6,215],['rx8e',4,4,210]]){
      await click(custom(id));
      assert.equal(await page.evaluate(()=>carDetailType),id);
      const title=garage.locator('#quick-car-title');
      assert.ok(await title.evaluate(el=>el.scrollHeight<=el.clientHeight+1),id+' title clipped');
      if(id==='rx8spiritat')assert.ok((await title.innerText()).includes('6AT'));
      await click(garage.locator('[data-drive-section="specs"]'));
      const specs=await garage.locator('[data-drive-pane="specs"]').innerText();
      for(const text of ['13B-MSP RENESIS','654 cm³ × 2',power+' PS',
        lang==='zh'?gear+' 速自动':gear+'-speed automatic',
        lang==='zh'?ports+' 个进气口':ports+' intake ports'])assert.ok(specs.includes(text),id+' '+text);
      await click(garage.locator('#car-back'));
      assert.equal(await focusId(),id);
    }
    await click(popup.locator('.variant-close'));
    await input(home).fill(lang==='zh'?'RX8 40周年':'RX8 40th');
    await result(home,['rx840mt','rx840at']);
    await input(home).fill('RX8 2012 6MT');
    await result(home,['rx8spirit']);
    await input(home).fill('B18C');
    await result(home,['dc2r96','dc2','db8r96','db8']);
    await shot('integra');
    for(const [family,base] of [['dc2',1060],['db8',1100]]){
      await open(home,family,[family+'r96',family]);
      for(const [id,year,badge,stud,torque,mass] of [
        [family+'r96',1995,'96 spec.R',lang==='zh'?'四孔':'4-stud',181,base],
        [family,1998,'98 spec.R',lang==='zh'?'五孔':'5-stud',186,base+40]
      ]){
        const label=await pick(id).textContent();
        for(const text of [year,badge,stud,'5MT','200 PS',torque+' N·m',mass+' kg'])assert.ok(label.includes(text),label);
      }
      await shot(family+'-variants');
      if(width===1440){
        for(const [id,pattern] of [[family+'r96','4 × 114.3 mm'],[family,'5 × 114.3 mm']]){
          await click(custom(id));
          assert.equal(await page.evaluate(()=>carDetailType),id);
          const specs=await garageSpecs();
          assert.ok(specs.includes(pattern),id+' '+specs);
          await click(garage.locator('#car-back'));
          assert.equal(await focusId(),id);
        }
      }
      await click(popup.locator('.variant-close'));
    }
    await input(home).fill('Integra 4stud');
    await result(home,['dc2r96','db8r96']);
    await input(home).fill('Integra 1998');
    await result(home,['dc2','db8']);
    for(const [id,mass] of [['dc2',1100],['db8',1140]]){
      const info=await home.locator('[data-home-car="'+id+'"]').innerText();
      for(const text of [id.toUpperCase(),'200 PS',mass+' kg'])assert.ok(info.includes(text),info);
    }
    await shot('integra98');
    await input(home).fill('DC5');
    await result(home,['dc5','dc5raunz','dc5fl','dc5is','dc5s','dc5saunz']);
    await open(home,'dc5',['dc5','dc5raunz','dc5fl','dc5is','dc5s','dc5saunz']);
    for(const [id,year,mass,zh,en] of [['dc5',2001,1180,'前期','Pre-facelift'],['dc5fl',2004,1190,'后期','Facelift']]){
      const info=await pick(id).textContent();
      for(const text of [year,lang==='zh'?zh:en,'6MT','220 PS','206 N·m',mass+' kg'])assert.ok(info.includes(text),info);
    }
    const earlyAU=await pick('dc5raunz').textContent();
    for(const text of ['2001',lang==='zh'?'澳新':'AU/NZ','Type R','6MT','200 PS','192 N·m','1190 kg'])assert.ok(earlyAU.includes(text),earlyAU);
    const earlyIS=await pick('dc5is').textContent();
    for(const text of ['2001','iS','5MT','160 PS','191 N·m','1170 kg'])assert.ok(earlyIS.includes(text),earlyIS);
    const typeS=await pick('dc5s').textContent();
    for(const text of ['2004','Type S','5MT','160 PS','191 N·m','1200 kg'])assert.ok(typeS.includes(text),typeS);
    const auNz=await pick('dc5saunz').textContent();
    for(const text of ['2005',lang==='zh'?'澳新':'AU/NZ','Type S','6MT','209 PS','194 N·m','1230 kg'])assert.ok(auNz.includes(text),auNz);
    await shot('dc5-variants');
    for(const [id,market,code] of [['dc5raunz',lang==='zh'?'澳新':'AU/NZ','R81'],['dc5is','iS','NH623M'],['dc5s',lang==='zh'?'日规':'JDM','YR552M'],
        ['dc5saunz',lang==='zh'?'澳新':'AU/NZ','B520P']]){
      await click(custom(id));
      const title=garage.locator('#quick-car-title');
      assert.ok((await title.innerText()).includes(market),id+' market');
      assert.ok(await title.evaluate(el=>{
        const style=getComputedStyle(el),box=el.getBoundingClientRect(),header=el.closest('header').getBoundingClientRect();
        return box.left>=header.left-1&&box.right<=header.right+1&&box.top>=header.top-1&&box.bottom<=header.bottom+1&&
          (style.overflowX==='visible'||el.scrollWidth<=el.clientWidth+1)&&
          (style.overflowY==='visible'||el.scrollHeight<=el.clientHeight+1);
      }),id+' title clipped');
      const paintTab=garage.locator('[data-drive-section="paint"]');
      if(await paintTab.isVisible())await click(paintTab);
      const bodyPaint=garage.locator('.paint-swatches[data-dpart="paint"]');
      const selected=bodyPaint.locator('[data-paint-current]');
      const factory=bodyPaint.locator('[data-dpaint="factory"]');
      assert.ok((await selected.innerText()).includes(code),id+' paint code');
      assert.equal(await selected.innerText(),await factory.getAttribute('aria-label'));
      await click(garage.locator('#car-back'));
      assert.equal(await focusId(),id);
    }
    await click(popup.locator('.variant-close'));
    await input(home).fill(lang==='zh'?'DC5 前期':'DC5 pre-facelift');
    await result(home,['dc5','dc5raunz','dc5is']);
    await input(home).fill('DC5 Type R 2001');
    await result(home,['dc5','dc5raunz']);
    await open(home,'dc5',['dc5','dc5raunz']);
    await shot('dc5-type-r-markets');
    await click(popup.locator('.variant-close'));
    await input(home).fill(lang==='zh'?'DC5 Type R 澳新':'DC5 Type R NZ');
    await result(home,['dc5raunz']);
    await input(home).fill('DC5 iS');
    await result(home,['dc5is']);
    await input(home).fill(lang==='zh'?'DC5 后期':'DC5 facelift');
    await result(home,['dc5fl','dc5s','dc5saunz']);
    await input(home).fill('DC5 Type-R 2004');
    await result(home,['dc5fl']);
    await input(home).fill('DC5 Type S');
    await result(home,['dc5s','dc5saunz']);
    await open(home,'dc5',['dc5s','dc5saunz']);
    await shot('dc5-type-s-markets');
    await click(popup.locator('.variant-close'));
    await input(home).fill('DC5 Type S 5MT');
    await result(home,['dc5s']);
    await input(home).fill(lang==='zh'?'DC5 澳新':'DC5 AU/NZ');
    await result(home,['dc5raunz','dc5saunz']);
    await open(home,'dc5',['dc5raunz','dc5saunz']);
    await shot('dc5-au-nz');
    await click(popup.locator('.variant-close'));
    await input(home).fill('DC5 Type S NZ');
    await result(home,['dc5saunz']);
    const ndIds = ['nd115','nd120','nd215','nd220','nd315','nd320','nd','nd12r'];
    const rfIds = ['nd1rf','nd2rf','nd3rf'];
    await input(home).fill('MX5');
    await result(home,['na6','na8','nb1','nb8','nc1','nc2','nc','nc1rht','nc2rht','nc3rht',...ndIds,...rfIds]);
    assert.ok(await home.locator('.family-card').evaluateAll(cards=>cards.every(card=>
      card.querySelector('.hc-custom')?.dataset.homeCustom===card.querySelector('img').dataset.carImg)));
    await shot('mx5');
    await open(home,'ndrf',rfIds);
    for (const [id,year,ps,kg] of [['nd1rf',2016,158,1100],['nd2rf',2018,184,1100],['nd3rf',2024,184,1110]]) {
      const info=await pick(id).textContent();
      assert.ok(info.includes('RF RS')&&info.includes(year)&&info.includes(ps+' PS')&&info.includes(kg+' kg'),info);
    }
    await shot('nd-rf');
    await click(popup.locator('.variant-close'));
    await open(home,'nc',['nc1','nc2','nc']);
    await click(popup.locator('.variant-close'));
    await open(home,'ncrht',['nc1rht','nc2rht','nc3rht']);
    await click(popup.locator('.variant-close'));
    await input(home).fill('NC2');
    await result(home,['nc2','nc2rht']);
    await input(home).fill('NA');
    await result(home,['na6','na8']);
    await open(home,'na',['na6','na8']);
    for (const [id,ps,kg] of [['na6',120,940],['na8',130,990]]) {
      const info=await pick(id).textContent();
      assert.ok(info.includes(ps+' PS')&&info.includes(kg+' kg'));
    }
    await click(popup.locator('.variant-close'));
    await input(home).fill('MX5');
    await open(home,'nd',ndIds);
    assert.equal(await focusId(),'nd');
    for (const [i,ps,nm,kg] of [[0,131,150,990],[1,160,200,1033],[2,132,152,990],[3,184,205,1058],[4,136,152,1010],[5,184,205,1064],[6,184,205,1070],[7,200,215,1050]]) {
      const info=await pick(ndIds[i]).textContent();
      const jp=i!==1&&i!==3&&i!==5;
      assert.ok(info.includes(jp?(lang==='zh'?'日规':'Japan'):(lang==='zh'?'新西兰':'NZ')),info);
      assert.ok(info.includes([2015,2016,2019,2021,2024,2026,2025,2025][i]),info);
      assert.ok(info.includes(ps+' PS')&&info.includes(nm+' N·m')&&info.includes(kg+' kg'),info);
    }
    await shot('nd-variants');
    await page.keyboard.press('End');
    assert.equal(await focusId(),'nd12r');
    await page.keyboard.press('ArrowDown');
    assert.equal(await focusId(),'nd115');
    await page.keyboard.press('ArrowRight');
    assert.ok(await custom('nd115').evaluate(n=>n===document.activeElement));
    await page.keyboard.press('Escape');
    assert.ok(await popup.isHidden());
    assert.equal(await focusId(),'nd');
    assert.equal(await page.evaluate(()=>settings.car),initial[0]);
    await input(home).fill('ND 2.0');
    await result(home,['nd120','nd220','nd320','nd','nd12r',...rfIds]);
    await open(home,'nd',['nd120','nd220','nd320','nd','nd12r']);
    await shot('nd-matched');
    await page.keyboard.press('Escape');
    await input(home).fill('ND2 1.5');
    await result(home,['nd215']);
    await input(home).fill('987');
    await result(home,['cayman98727','cayman987']);
    await open(home,'cayman',['cayman98727','cayman987']);
    assert.match(await pick('cayman98727').textContent(),/5MT.*248 PS/s);
    assert.match(await pick('cayman987').textContent(),/6MT.*299 PS/s);
    await shot('987');
    await click(popup.locator('.variant-close'));
    await input(home).fill('Fit');
    await result(home,['fit08','fit14','fit01','fit20']);
    await input(home).fill('458');
    await result(home,['f458italia','f458speciale']);
    await input(home).fill('CF moto 450R');
    await result(home,['cf450sr']);
    const e9x = {
      e91:['e91325i','e91330i','e91335i'],
      e92:['e92325i','e92330i','e92335i','e92335d','e92m3'],
      e93:['e93325i','e93330i','e93335i','e93m3']
    };
    await input(home).fill('E9x');
    await result(home,['e90','e90323','e90m3',...Object.values(e9x).flat()]);
    await shot('e9x');
    for(const [family,versions] of Object.entries(e9x)){
      await open(home,family,versions);
      await shot(family);
      await page.keyboard.press('Escape');
    }
    await input(home).fill('E9x 330i LCI');
    await result(home,['e91330i','e92330i','e93330i']);
    await input(home).fill('S65');
    await result(home,['e90m3','e92m3','e93m3']);
    await input(home).fill('宝马 335i');
    await result(home,['e90','e91335i','e92335i','e93335i']);
    await input(home).press('Escape');
    await result(home,all);
    await input(home).fill('E90');
    const other = lang === 'en' ? 'zh' : 'en';
    await click(page.locator('.home-lang [data-lang="' + other + '"]'));
    await result(home,['e90','e90323','e90m3']);
    await click(page.locator('.home-lang [data-lang="' + lang + '"]'));
    assert.equal(await page.locator('#home-garage').count(), 0);
    assert.equal(await home.locator('#home-car-title').innerText(), lang === 'zh' ? '车库' : 'Garage');
    await click(group(home,'street'));
    await result(home,['e90323']);
    await click(group(home,'race'));
    await result(home,['e90','e90m3']);
    await click(group(home,'all'));
    await open(home,'e90',['e90323','e90','e90m3']);
    await shot('e90');
    await click(custom('e90'));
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
    await result(home, ['e90','e90323','e90m3']);
    assert.equal(await focusId(),'e90');
    await click(custom('e90323'));
    assert.equal(await page.evaluate(() => carDetailType), 'e90323');
    await click(garage.locator('#car-deploy [data-car="e90323"]:not([data-deploy])'));
    assert.ok(await garage.isHidden());
    assert.equal(await page.evaluate(() => settings.car), 'e90323');
    assert.equal(await cover(home,'e90').getAttribute('aria-current'),'true');
    assert.match(await cover(home,'e90').textContent(),/323i/);
    await click(home.locator('.car-tools .car-reset'));
    await result(home,all);
    await input(home).fill('WRX');
    await result(home,['gc8wrx','gc8sti','gc8r','wrxsti','wrx']);
    await click(home.locator('[data-home-custom="wrxsti"]'));
    await click(garage.locator('[data-action="home-garage-close"]'));
    assert.ok(await garage.isHidden());
    await click(home.locator('.car-tools .car-reset'));
    await result(home,all);
    await sort(home).selectOption('sprint');
    // Sprint order is local to the selected section. A family is
    // positioned using its quickest visible trim.
    const times = await home.locator('.car-sec').evaluateAll(sections=>sections.map(section=>
      [...section.querySelectorAll('.hc-txt span')].map(node=>[
        node.closest('[data-home-car]')?.dataset.homeCar,node.innerText
      ])));
    for (const section of times) {
      // Bicycle cards show frame and tyre sizes in place of a sprint time.
      const seconds=section.map(([id,s])=>s.includes('—')||CAR_CATALOG[id]?.group==='bicycle'
        ? Infinity : Number(s.match(/· ([0-9.]+) s/)?.[1]));
      assert.ok(seconds.every((v,i)=>v>0&&(!i||v>=seconds[i-1])),section.join(' / '));
    }
    await input(home).fill('ND');
    const sortedIds = await page.evaluate(()=>CAR_ORDER.filter(id=>id.startsWith('nd'))
      .sort((a,b)=>benchmarkAcceleration(CAR_SPECS[a],'tarmac').zeroTo100-benchmarkAcceleration(CAR_SPECS[b],'tarmac').zeroTo100));
    for(const family of ['nd','ndrf']){
      const variants=sortedIds.filter(id=>carFamilyId(id)===family);
      await open(home,family,variants);
      const best=(await pick(variants[0]).textContent()).match(/0–100 ([0-9.]+) s/)[1];
      assert.ok((await cover(home,family).textContent()).includes(best+' s'));
      await page.keyboard.press('Escape');
    }
    await sort(home).selectOption('default');
    await input(home).fill('FL5 Type R');
    await result(home,['fl5']);
    const typeR = home.locator('[data-home-car="fl5"]');
    assert.match(await typeR.innerText(),/330 PS · 1430 kg/);
    await click(typeR);
    assert.equal(await page.evaluate(() => settings.car), 'fl5');
    await shot('fl5');
    await click(page.locator('[data-hero="directory"]'));
    await input(home).fill('B16A');
    await result(home,['ef8','ef9','eg6']);
    for(const [id,mass] of [['ef8',970],['ef9',990]]){
      const card=home.locator('[data-home-car="'+id+'"]');
      assert.ok((await card.innerText()).includes('160 PS · '+mass+' kg'));
    }
    await shot('ef-sir');
    await input(home).fill('Civic');
    await result(home,['ef8','ef9','eg6','ek9','ek9race','ek9fl','ek9flrace','ek9rx','ep3','ep3fl','fd2','fl5']);
    await open(home,'ep3',['ep3','ep3fl']);
    await page.keyboard.press('Escape');
    await click(home.locator('[data-home-car="eg6"]'));
    assert.equal(await page.evaluate(() => settings.car), 'eg6');
    await click(page.locator('[data-hero="directory"]'));
    await input(home).fill('MX5');
    await open(home,'nd',ndIds);
    await click(pick('nd215'));
    assert.equal(await page.evaluate(()=>settings.car),'nd215');
    await click(page.locator('[data-hero="directory"]'));
    await open(home,'nd',ndIds);
    assert.equal(await focusId(),'nd215');
    await shot('nd-selected');
    await page.keyboard.press('Escape');
    await checkSummary();
    await click(page.locator('#home-start'));
    await page.waitForFunction(() => !$('menu').classList.contains('open') && game.car.spec.id === 'nd215', null, {timeout:60000});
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
    await open(garage,'nd',ndIds);
    assert.equal(await focusId(),'nd215');
    await click(custom('nd220'));
    await click(garage.locator('#car-back'));
    assert.equal(await focusId(),'nd220');
    await page.keyboard.press('Escape');
    assert.ok(await garage.isVisible());
    await input(garage).fill('987');
    await result(garage,['cayman98727','cayman987']);
    await shot('drive-987');
    await open(garage,'cayman',['cayman98727','cayman987']);
    await click(pick('cayman98727'));
    await page.waitForFunction(()=>game.car.spec.id==='cayman98727'&&game.race.state==='racing');
    assert.ok(await garage.isHidden());
    await page.keyboard.press('KeyV');
    await garage.waitFor();
    await input(garage).fill('Civic');
    await open(garage,'ek9',['ek9','ek9race','ek9fl','ek9flrace','ek9rx']);
    await click(pick('ek9'));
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
  for (const args of [[1440,900,'zh'], [844,390,'en'], [667,375,'zh'], [568,320,'en']]) await run(...args);
} finally {
  await browser.close();
}
