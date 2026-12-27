// Run with Playwright installed. SITE overrides the game URL, CHROME points to a local Chrome binary.
import {mkdirSync} from 'node:fs';
import {createRequire} from 'node:module';
import {customizeHomeCar} from './garage-browser.mjs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({
  ...(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'}),
  args:['--use-angle=metal','--enable-gpu']
});
const folder=process.argv[2]||'.map-cache/wheel-browser';
mkdirSync(folder,{recursive:true});
try{
for(const [width,height,lang] of [[1440,960,'zh'],[844,390,'en'],[667,375,'zh'],[568,320,'en']]){
 const page=await browser.newPage({viewport:{width,height},hasTouch:width<1000});
 const errors=[];
 page.setDefaultTimeout(20000);
 page.on('pageerror',e=>{console.error('PAGE '+e.stack);errors.push(e.message)});
 page.on('console',m=>{
   if(/Garage portrait|Wheel preview|TypeError|ReferenceError|Shader Error/.test(m.text())){
     console.error(m.text().slice(0,280));errors.push(m.text());
   }
 });
 const shot=async suffix=>page.screenshot({path:folder+'/garage-'+width+suffix+'.png'});
 try{
  await page.goto((process.env.SITE||'http://127.0.0.1:8137')+'/?stage=nz-wellington&imagery=0&lang='+lang+'&fast=1&traffic=off&drive=manual',{waitUntil:'domcontentloaded'});
  async function open(){
    await page.waitForSelector('#boot.hidden',{state:'attached',timeout:65000});
    if (await page.locator('#car-back').isVisible()) await page.locator('#car-back').click();
    await customizeHomeCar(page,'e90');
    // 实时 3D 预览就绪：#car-spin 已渲染 e90 且结构重建（spinDirty）收尾（无单独轮毂特写图）
    await page.waitForFunction(()=>{
      const c=document.getElementById('car-spin');
      return typeof spinType!=='undefined'&&spinType==='e90'&&!spinDirty&&c&&!c.hidden&&c.clientWidth>0;
    });
    await page.waitForTimeout(200);
  }
  const state=()=>page.evaluate(()=>{
    const g=game.car.models.e90,el=document.querySelector('#wheel-controls');
    return {wheel:g.wheels.map(w=>[w.width,w.radius,w.rolling]),
     labels:Object.fromEntries([...el.querySelectorAll('select')].map(sel=>[sel.dataset.wheel,sel.selectedOptions[0].textContent])),
     rim:g.rim.color.getHexString(),
     keys:[...new Set(g.wheels.map(w=>w.wheelKey))],
     config:[settings.setup.e90.rimStep,settings.setup.e90.rimStyle,settings.carColor.e90?.rim],overflow:el.scrollWidth-el.clientWidth};
  });
  await open();
  const initial=await state();
  const star=lang==='zh'?'原厂 A':'Stock A';
  assert.equal(initial.labels.rimStyle,star);
  assert.ok(initial.overflow<=1);
  for(const [field,min] of [['rimStep',60],['tyres',166],['rimF',56],['rimR',56]]){
    const rect=await page.locator('[data-wheel="'+field+'"]').boundingBox();
    assert.ok(rect.width>=min,field+' too narrow: '+rect.width);
  }
  await shot('-stock');
  const choose=(field,value)=>page.locator('[data-wheel="'+field+'"]').selectOption(String(value));
  const styleId=name=>page.evaluate(name=>game.simulation.rimStyles.indexOf(name),name);
  const cycle=async dir=>page.locator('#wheel-controls > .menu-choice [data-choice-step="'+(dir==='next'?1:-1)+'"]').click();
  const groups=await page.locator('#wheel-style optgroup').evaluateAll(groups=>groups.map(g=>g.label));
  assert.deepEqual(groups,[lang==='zh'?'原厂':'Stock','BBS','RAYS','ENKEI','OZ Racing','WORK','YOKOHAMA','RS Watanabe']);
  assert.equal(await page.locator('#wheel-style option').count(),22);
  assert.deepEqual(await page.locator('#wheel-style optgroup').first().locator('option').allTextContents(),
    ['A','B','C','D'].map(letter=>groups[0]+' '+letter));
  // Opening the grouped controller list must not apply the first option.
  await page.locator('#wheel-style').focus();
  await page.evaluate(()=>confirmOverlayFocus());
  assert.deepEqual(await page.locator('.pad-grid h3').allTextContents(),groups);
  assert.equal(await page.locator('.pad-grid :focus').textContent(),star);
  await page.keyboard.press('Escape');
  await page.waitForSelector('.pad-sheet',{state:'detached'});
  await page.waitForSelector('#wheel-style:focus');
  await page.evaluate(()=>confirmOverlayFocus());
  await page.locator('.pad-grid button').nth(1).click();
  await page.waitForSelector('#wheel-style:focus');
  assert.equal(await page.locator('#wheel-style option:checked').textContent(),groups[0]+' B');
  await cycle('previous');
  for(const letter of ['B','C','D']){
    await cycle('next');
    const picked=await state();
    assert.ok(picked.keys.every(key=>key.includes('/oem-e90-'+letter+'/')));
    assert.equal(picked.labels.rimStyle,groups[0]+' '+letter);
  }
  const changeCar=async id=>{
    await page.locator('#car-back').click();
    await customizeHomeCar(page,id);
    await page.waitForFunction(id=>{
      const c=document.getElementById('car-spin');
      return typeof spinType!=='undefined'&&spinType===id&&!spinDirty&&c&&!c.hidden&&c.clientWidth>0;
    },id);
  };
  const wheelKeys=()=>page.evaluate(()=>JSON.stringify(game.car.models[carDetailType].wheels.map(w=>w.wheelKey)));
  if(width>1000){
    await page.waitForFunction(()=>document.querySelector('#wheel-style option:checked')?.textContent.endsWith(' D'));
    const e90D=await wheelKeys();
    await changeCar('ek9');
    assert.equal(await page.locator('#wheel-style').inputValue(),'0');
    assert.deepEqual(await page.locator('#wheel-style optgroup').first().locator('option').allTextContents(),[groups[0]+' A']);
    assert.equal(await page.locator('#wheel-style option:is([value="25"],[value="26"],[value="27"])').count(),0);
    assert.match(await wheelKeys(),/oem-ek9-A/);
    // A change to one CP9A trim must survive switching to the other.
    await changeCar('evo5');
    assert.match(await wheelKeys(),/225\/45 R17.*oem-evo5-A/);
    await cycle('next');
    assert.match(await wheelKeys(),/oem-evo5-B/);
    await changeCar('evo6');
    assert.match(await wheelKeys(),/225\/45 R17.*oem-evo6-A/);
    await changeCar('evo5');
    assert.match(await wheelKeys(),/oem-evo5-B/);
    await cycle('previous');
    assert.match(await wheelKeys(),/oem-evo5-A/);
    await changeCar('e90');
    assert.equal(await wheelKeys(),e90D);
    assert.equal((await state()).labels.rimStyle,groups[0]+' D');
  }
  await cycle('next');
  const name='BBS · LM';
  await page.waitForFunction(label=>document.querySelector('#wheel-style option:checked')?.textContent.includes(label),name);
  const mesh=await state();
  assert.equal(mesh.labels.rimStyle,name);
  assert.equal(mesh.config[1],await styleId('deepMesh'));
  assert.equal(mesh.rim,'d1ab66');
  assert.deepEqual(mesh.wheel,initial.wheel);
  assert.equal(mesh.overflow,0);
  // 实时缩放冒烟：滚轮放大 → 相机 zoom 生效（细节探索全在 3D 画布内）；双击回整车
  const zoomState=()=>page.evaluate(()=>({zoom:spinZoom,pan:[spinPanX,spinPanY],cam:spinCam.zoom}));
  await page.locator('#car-spin').hover();
  await page.mouse.wheel(0,-480);
  await page.waitForFunction(()=>spinZoom>1);
  assert.ok((await zoomState()).cam>1);
  await shot('-mesh');
  await page.locator('#car-spin').dblclick();
  await page.waitForFunction(()=>spinZoom===1);
  assert.deepEqual((await zoomState()).pan,[0,0]);
  for(let i=0;i<4;i++)await cycle('previous');
  assert.equal((await state()).rim,initial.rim);
  await cycle('previous');
  assert.equal((await state()).config[1],await styleId('roundEight'));
  await cycle('next');
  assert.equal((await state()).config[1],0);
  if(width>1000){
    const brake=dir=>page.locator('[data-dupg="b"] [data-ddir="'+dir+'"]');
    const brakeLevel=()=>page.evaluate(()=>settings.upgrades.e90.b);
    await choose('rimStep',-1);
    assert.ok(await page.locator('[data-dpack="track"]').isDisabled());
    await brake(1).click();
    assert.ok(await brake(1).isDisabled());
    assert.equal(await brakeLevel(),1);
    await choose('rimStep',0);
    await brake(1).click();
    assert.equal(await brakeLevel(),2);
    assert.equal(await page.locator('[data-wheel="rimStep"] option[value="-1"]').count(),0);
    await choose('rimStyle',await styleId('deepMesh'));
    await page.locator('[data-wheel-reset]').click();
    assert.equal(await brakeLevel(),2);
    assert.ok((await state()).keys.every(k=>k.endsWith('/oem-e90-A/1/0')));
    await brake(-1).click();
    await brake(-1).click();
    assert.equal(await brakeLevel(),0);
    await page.locator('#car-detail').evaluate(el=>el.closest('.car-scroll').scrollTop=0);
    await page.locator('[data-dpart-tab="rim"]').click();
    // The brake warning shifts the button under the pointer. Release must still stop auto-repeat.
    await page.waitForTimeout(750);
    assert.equal(await brakeLevel(),0);
    const indices=await page.locator('#wheel-style option').evaluateAll(opts=>opts.map(o=>Number(o.value)));
    assert.deepEqual(indices,[0,25,26,27,...Array.from({length:18},(_,i)=>i+7)]);
    const renders=new Set();
    for(const i of indices.slice(1)){
      const before=await wheelKeys();
      await choose('rimStyle',i);
      await page.waitForFunction(prev=>JSON.stringify(game.car.models.e90.wheels.map(w=>w.wheelKey))!==prev,before);
      renders.add(await wheelKeys());
      const name=await page.evaluate(i=>game.simulation.wheelFace(CAR_SPECS.e90,i),i);
      const picked=await state();
      assert.ok(picked.keys.every(k=>k.includes('/'+name+'/')));
      const swatches=await page.locator('[data-dpick="rim"]').evaluateAll(inputs=>inputs.map(el=>el.value));
      assert.deepEqual(swatches,['#'+picked.rim,'#'+picked.rim]);
      assert.equal(picked.overflow,0);
    }
    assert.equal(renders.size,indices.length-1);
  }
  await choose('rimStep',1);
  await choose('rimF',8.5);
  await choose('rimR',9);
  await page.waitForFunction(()=>game.car.models.e90.wheels.some(w=>w.width>=.25));
  await choose('rimStyle',await styleId('twinSix'));
  await page.locator('.wheel-paint [data-dpaint="#e8b32a"]').click();
  const broadSix=await styleId('broadSix');
  await choose('rimStyle',broadSix);
  await page.waitForTimeout(450);
  await page.locator('#car-detail').evaluate(el=>el.closest('.car-scroll').scrollTop=0);
  const after=await state();
  assert.equal(after.overflow,0);
  assert.deepEqual(after.config,[1,broadSix,'#e8b32a']);
  assert.equal(after.rim,'e8b32a');
  assert.match(after.keys[0],/R19.*broadSix/);assert.notEqual(after.wheel[0][1],initial.wheel[0][1]);
  await shot('-tuned');
  await page.reload({waitUntil:'domcontentloaded'});
  await open();
  assert.deepEqual((await state()).config,after.config);
  assert.deepEqual((await state()).keys,after.keys);
  if(width>1000){
    await changeCar('ek9');
    assert.equal(await page.locator('#wheel-style option:checked').textContent(),groups[0]+' A');
    await changeCar('e90');
    assert.deepEqual((await state()).keys,after.keys);
  }
  assert.deepEqual([after.labels.rimF,after.labels.rimR],['8.5J','9J']);
  assert.equal((await state()).labels.rimStyle,'RAYS · VOLK RACING TE37 SAGA S-plus');
  await page.locator('[data-wheel-reset]').click();
  await page.waitForTimeout(250);
  assert.ok(await page.locator('#quick-car').isVisible());
  const stock=await state();
  assert.deepEqual(stock.config,initial.config);assert.deepEqual(stock.wheel,initial.wheel);
  assert.equal(stock.rim,initial.rim);
  assert.deepEqual(stock.keys,initial.keys);
  await choose('rimStep',1);
  await choose('rimStyle',broadSix);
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
    assert.match(k,/R19.*broadSix/);
  }
  assert.deepEqual(errors,[]);
  console.log('PASS',width);
 }catch(e){await shot('-issue');console.error(e.stack);process.exitCode=1}
 finally{await page.close()}
}
}finally{await browser.close()}
