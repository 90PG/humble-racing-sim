// Run beside a Playwright installation with Chrome. SITE overrides the local game URL.
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu']});
const folder=process.argv[2]||'.map-cache/wheel-browser';
mkdirSync(folder,{recursive:true});
try{
for(const [width,height,lang] of [[1440,960,'zh'],[844,390,'en'],[667,375,'zh']]){
 const page=await browser.newPage({viewport:{width,height},hasTouch:width<1000});
 const errors=[];
 page.setDefaultTimeout(20000);
 page.on('pageerror',e=>{console.error('PAGE '+e.stack);errors.push(e.message)});
 page.on('console',m=>{if(/Garage|Wheel preview|TypeError|ReferenceError/.test(m.text()))console.error(m.text().slice(0,220))});
 const shot=async suffix=>page.screenshot({path:folder+'/garage-'+width+suffix+'.png'});
 try{
  await page.goto((process.env.SITE||'http://127.0.0.1:8147')+'/?stage=nz-wellington&imagery=0&lang='+lang+'&fast=1&traffic=off&drive=manual',{waitUntil:'domcontentloaded'});
  async function open(){
    await page.waitForSelector('#boot.hidden',{state:'attached',timeout:65000});
    await page.locator('#home-garage').click();
    await page.locator('[data-garage="e90"]').click();
    await page.waitForFunction(()=>document.querySelector('#wheel-preview img[data-view="wheel"]')?.naturalWidth>0);
    await page.waitForTimeout(200);
  }
  const state=()=>page.evaluate(()=>{
    const g=game.car.models.e90,el=document.querySelector('#wheel-controls'),strip=document.querySelector('#wheel-preview'),w=strip.querySelector('img[data-view=wheel]');
    const can=document.createElement('canvas');can.width=180;can.height=180;
    const ctx=can.getContext('2d');ctx.drawImage(w,0,0,180,180);
    const data=ctx.getImageData(0,0,180,180).data;
    let pixels=0,edge=0;
    for(let i=3;i<data.length;i+=4)if(data[i]>0){
       pixels++;
       const p=(i-3)/4;
       if(p%180<2||p%180>177||p<360||p>=178*180)edge++;
    }
    return {wheel:g.wheels.map(w=>[w.width,w.radius,w.rolling]),pixels,edge,
     labels:[...el.querySelectorAll('select')].map(sel=>sel.selectedOptions[0].textContent),
     stats:el.querySelector('.wheel-deltas').innerText,keys:[...new Set(g.wheels.map(w=>w.wheelKey))],
     config:[settings.setup.e90.rimStep,settings.setup.e90.rimStyle,settings.carColor.e90?.rim],overflow:el.scrollWidth-el.clientWidth};
  });
  await open();
  const initial=await state();
  assert.ok(initial.pixels>16000&&initial.edge===0&&initial.overflow<=1);
  await shot('-stock');
  const choose=(field,value)=>page.locator('[data-wheel="'+field+'"]').selectOption(String(value));
  if(width>1000){
    await choose('rimStep',-1);
    assert.ok(await page.locator('[data-dpack="track"]').isDisabled());
    await page.locator('[data-dupg="b"] [data-ddir="1"]').click();
    assert.ok(await page.locator('[data-dupg="b"] [data-ddir="1"]').isDisabled());
    await choose('rimStep',0);
    await page.locator('[data-dupg="b"] [data-ddir="1"]').click();
    assert.equal(await page.locator('[data-wheel="rimStep"] option[value="-1"]').count(),0);
    await page.locator('[data-dupg="b"] [data-ddir="-1"]').click();
    await page.locator('[data-dupg="b"] [data-ddir="-1"]').click();
    await page.locator('#car-detail').evaluate(el=>el.closest('.car-scroll').scrollTop=0);
    for(const i of [1,2,3,4,5,6]){
      await choose('rimStyle',i);
      const name=await page.evaluate(i=>game.simulation.rimStyles[i],i);
      assert.ok((await state()).keys.every(k=>k.includes('/'+name+'/')));
    }
  }
  await choose('rimStep',1);
  await choose('rimF',8.5);
  await choose('rimR',9);
  await page.waitForFunction(()=>document.querySelector('[data-view="wheel"]').alt.includes('255/30'));
  await page.locator('[data-view-axle="0"]').click();
  await page.waitForFunction(()=>document.querySelector('[data-view="wheel"]').alt.includes('225/35'));
  await page.locator('[data-wheel="rimStyle"]').selectOption('4');
  await page.locator('.wheel-paint [data-dpaint="#e8b32a"]').click();
  await page.waitForTimeout(450);
  await page.locator('#car-detail').evaluate(el=>el.closest('.car-scroll').scrollTop=0);
  const after=await state();
  assert.equal(after.overflow,0);
  assert.deepEqual(after.config,[1,4,'#e8b32a']);
  assert.match(after.keys[0],/R19.*split/);assert.notEqual(after.wheel[0][1],initial.wheel[0][1]);
  await shot('-tuned');
  await page.reload({waitUntil:'domcontentloaded'});
  await open();
  assert.deepEqual((await state()).config,after.config);
  assert.deepEqual((await state()).keys,after.keys);
  assert.deepEqual(after.labels.slice(2,4),['8.5J','9J']);
  await page.locator('[data-wheel-reset]').click();
  await page.waitForTimeout(250);
  assert.ok(await page.locator('#quick-car').isVisible());
  const stock=await state();
  assert.deepEqual(stock.config,initial.config);assert.deepEqual(stock.wheel,initial.wheel);
  await choose('rimStep',1);
  await choose('rimStyle',4);
  await page.locator('.wheel-paint [data-dpaint="#e8b32a"]').click();
  await page.locator('[data-deploy]').click();
  await page.waitForFunction(()=>game.race.state==='racing'&&game.car.type==='e90',null,{timeout:65000});
  await page.keyboard.down('ArrowUp');
  await page.waitForFunction(()=>game.car.speed>3);
  const rolling=()=>page.evaluate(()=>({
    speed:game.car.speed,rim:game.car.models.e90.rim.color.getHexString(),
    wheels:game.car.wheels.map(w=>[w.spin.rotation.x,w.radius,w.wheelKey])
  }));
  const start=await rolling();
  await page.waitForTimeout(480);
  const end=await rolling();
  await page.keyboard.up('ArrowUp');
  await shot('-drive');
  assert.equal(start.rim,'e8b32a');
  assert.ok(end.speed>start.speed);
  for(const [i,[angle,radius,k]] of end.wheels.entries()){
    assert.ok(angle>start.wheels[i][0]);
    assert.equal(radius,after.wheel[i][1]);
    assert.match(k,/R19.*split/);
  }
  assert.equal(errors.length,0);
  console.log('PASS',width);
 }catch(e){await shot('-issue');console.error(e.stack);process.exitCode=1}
 finally{await page.close()}
}
}finally{await browser.close()}
