import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({
  ...(process.env.CHROME?{executablePath:process.env.CHROME}:{}),
  args:['--enable-gpu','--use-angle=metal','--ignore-gpu-blocklist']
});
const url=new URL(process.env.SITE||'http://127.0.0.1:8137/');
url.search=new URLSearchParams({car:'c6z06',drive:'manual',traffic:'off',weather:'dry',light:'day',imagery:0,fast:1,q:'medium'});
const page=await browser.newPage({viewport:{width:1440,height:920},locale:'zh-CN'});
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
const loaded=()=>page.waitForFunction(()=>window.__RALLY?.race.state==='racing'&&document.querySelector('#boot.hidden'),null,{timeout:90000});
const state=()=>page.evaluate(()=>{
  const {car,track,settings,demo}=window.__RALLY,{x,y,z}=car.position;
  const h=track.park.nearest(x,z,40,y);
  return {type:car.type,choice:settings.car,road:car.distance,surface:car.surface,
    trail:h?.name,d:h?.distance,dy:y-h?.y,s:h?.metres,deck:h?.s.deck,manual:!demo.on,
    driver:car.models[car.type].driver?.group.visible,frameErrors:window.__frameErrs||[]};
});
try{
  await page.goto(url.href,{waitUntil:'domcontentloaded'});
  const query=page.locator('#nz-query');
  await query.waitFor({timeout:40000});
  await query.fill('Makara');
  await page.locator('#nz-destinations button').filter({hasText:'Mountain Bike Park'}).first().click();
  await page.locator('#home-start').click();
  await loaded();
  const road=await state();
  assert.equal(road.type,'c6z06');
  const aids=()=>page.locator('[data-assist]:visible').evaluateAll(nodes=>nodes.map(n=>n.dataset.assist).sort());
  const roadAids=await aids();
  assert.ok(roadAids.includes('esc')&&roadAids.includes('tc'));
  assert.ok(road.road<4&&road.d>4&&road.d<30&&road.surface==='tarmac');
  const q=page.locator('#bigmap-coord');
  const search=async(text,match)=>{
    await q.fill(text);
    await page.locator('.bigmap-res-item').filter({hasText:match}).first().click();
  };
  await page.keyboard.press('Escape');
  await search('马卡拉','Peak Mountain Bike Park');
  assert.ok(await page.locator('#bigmap-tp-nav').isVisible());
  await page.locator('#bigmap-tp-no').click();
  assert.equal((await state()).type,'c6z06');
  await search('Makara','Peak Mountain Bike Park');
  await page.locator('#bigmap-tp-mtb').click();
  await loaded();
  const start=await state();
  assert.equal(start.type,'mtb');
  assert.deepEqual(await aids(),[]);
  assert.equal(start.choice,start.type);
  assert.ok(start.manual&&start.trail==='Koru'&&Math.abs(start.dy)<.2);
  await page.keyboard.down('w');
  await page.waitForFunction(()=>window.__RALLY.car.speed>3.4&&window.__RALLY.car.cadence>50,null,{timeout:25000});
  await page.keyboard.up('w');
  await page.keyboard.down('s');
  await page.waitForFunction(()=>window.__RALLY.car.speed<.1);
  await page.keyboard.up('s');
  const stop=await state();
  assert.ok(stop.s>start.s+1&&stop.d<.65&&stop.trail==='Koru');
  assert.equal(await page.evaluate(()=>window.__RALLY.audio._state().mode),'pedal');
  await page.keyboard.down('Space');
  await page.waitForFunction(()=>window.__RALLY.car.rb.travel.every(x=>!x),null,{timeout:5000});
  await page.keyboard.up('Space');
  await page.waitForFunction(()=>window.__RALLY.car.rb.travel.every(x=>x>0)&&!window.__RALLY.car.hopTime);
  await page.keyboard.press('c');
  await page.waitForFunction(()=>!window.__RALLY.car.models.mtb.driver.group.visible);
  await page.keyboard.press('c');
  await page.waitForFunction(()=>window.__RALLY.car.models.mtb.driver.group.visible);
  await page.keyboard.press('Escape');
  await search('Peak Flow','Peak Flow');
  await page.locator('#bigmap-tp-plan').click();
  assert.match(await page.locator('#bigmap-status').textContent(),/环线.*km.*↑.*↓/);
  await page.locator('#bigmap-nav-cancel').click();
  assert.ok(await page.locator('#bigmap-nav-cancel').isHidden());
  await search('Wild at Heart','Upswing');
  assert.equal(await page.locator('#bigmap-tp-nav').isVisible(),false);
  await page.locator('#bigmap-tp-yes').click();
  await loaded();
  const bridge=await state();
  assert.equal(bridge.trail,'Upswing');
  assert.ok(Math.abs(bridge.dy)<.22);
  assert.deepEqual(bridge.frameErrors,[]);
  assert.deepEqual(errors,[]);
  console.log({road,start,stop,bridge});
  await page.evaluate(()=>selectCar('c6z06'));
  assert.deepEqual(await aids(),roadAids);
  // Drive from central Wellington. Navigation should finish on South
  // Karori Road, leaving the singletrack for the separate ride action.
  url.searchParams.set('autostart','1');
  url.searchParams.set('stage','nz-wellington');
  url.searchParams.set('at','-41.28655,174.77564');
  await page.goto(url.href,{waitUntil:'domcontentloaded'});
  await loaded();
  await page.keyboard.press('Escape');
  await search('Makara','Peak Mountain Bike Park');
  await page.locator('#bigmap-tp-nav').click();
  await page.locator('#bigmap-nav-cancel').waitFor({timeout:20000});
  const dest=await page.evaluate(()=>({active:nav.active,length:nav.route?.length,
    x:nav.goal?.x,z:nav.goal?.z,poi:nav.poi,name:ROAM.pois[nav.poi]?.model}));
  console.log({dest});
  assert.ok(dest.active&&dest.name==='makarapeak');
  assert.ok(Math.hypot(dest.x-160727.64,dest.z+20750.53)<5);
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
