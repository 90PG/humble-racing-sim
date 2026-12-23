// Run with Playwright installed as for wheels-web.mjs. Capture both garage entry points.
import {mkdirSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {customizeHomeCar} from './garage-browser.mjs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');

const folder=process.argv[2]??'.map-cache/wing-browser';
mkdirSync(folder,{recursive:true});
const browser=await chromium.launch({
  ...(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'}),
  args:['--use-angle=metal','--enable-gpu']
});
try{
  for(const [width,height,lang] of [[1440,960,'zh'],[844,390,'en'],[568,320,'zh']]){
    const page=await browser.newPage({viewport:{width,height},hasTouch:width<1000});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(/Garage portrait|preview Error|wing preview|Shader Error/.test(m.text()))errors.push(m.text())});
    const boot=()=>page.waitForSelector('#boot.hidden',{state:'attached',timeout:85000});
    const click=selector=>page.locator(selector).click();
    const choose=style=>page.locator('#wing-style').selectOption(style);
    const open=async(id,first=false)=>{
      if(!first)await click('#car-back');
      await customizeHomeCar(page,id);
      await click('[data-jump-wing]');
    };
    const fronts=new Map();
    const check=async(id,style,entry='home')=>{
      await page.waitForFunction(([id,style])=>{
        const img=document.getElementById('wing-preview'),select=document.getElementById('wing-style');
        return img?.complete&&img.naturalWidth&&select.value===style&&img.alt.endsWith(select.selectedOptions[0].textContent)&&
          game.car.models[id].wingStyle===style;
      },[id,style]);
      const result=await page.evaluate(id=>{
        const panel=document.querySelector('.wing-editor'),m=game.car.models[id];
        // Changing the wing must not zoom or move the unchanged front wheel.
        const image=document.querySelector('#wing-preview'),crop=document.createElement('canvas');
        crop.width=Math.floor(image.naturalWidth*.35);
        crop.height=image.naturalHeight;
        crop.getContext('2d').drawImage(image,0,0);
        return {src:image.src,front:crop.toDataURL(),over:panel.scrollWidth-panel.clientWidth,
          attached:!!m.wing&&m.wing.parent===m.shell,remove:!document.querySelector('[data-wing-remove]').disabled,
          reset:!document.querySelector('[data-wing-reset]').disabled,saved:settings.appearance[id]?.wing??'factory'};
      },id);
      assert.ok(result.over<=1,[width,id,style,result.over].join(' '));
      assert.equal(result.saved,style);
      if(!fronts.has(id))fronts.set(id,result.front);
      assert.ok(result.front===fronts.get(id),id+' '+style+' preview moved');
      const factoryPart=id==='gt86'||id==='gtir'||id==='fd2';
      const moulded=id==='dc5'||id==='ek9';
      assert.equal(result.attached,style!=='none'&&(style!=='factory'||factoryPart));
      assert.equal(result.remove,result.attached||(style==='factory'&&moulded));
      assert.equal(result.reset,style!=='factory');
      if(width===1440)writeFileSync(folder+'/'+id+'-'+style+'.png',Buffer.from(result.src.split(',')[1],'base64'));
      await page.screenshot({path:folder+'/'+width+'-'+entry+'-'+id+'-'+style+'.png'});
      return result.src;
    };
    try{
      await page.goto((process.env.SITE??'http://127.0.0.1:8147')+'/?stage=nz-wellington&imagery=0&car=gt86&lang='+lang+
        '&fast=1&traffic=off&drive=manual',{waitUntil:'domcontentloaded'});
      await boot();
      const baseline=()=>page.evaluate(()=>JSON.stringify([settings.setup,settings.upgrades,settings.carColor]));
      const original=await baseline();
      await open('gt86',true);
      const factory=await check('gt86','factory');
      await click('[data-wing-remove]');
      const clean=await check('gt86','none');
      await click('[data-wing-cycle="next"]');
      const low=await check('gt86','street');
      await choose('gt');
      const high=await check('gt86','gt');
      assert.equal(new Set([factory,clean,low,high]).size,4);
      await click('[data-wing-reset]');
      assert.ok(await check('gt86','factory')===factory);
      await click('[data-wing-cycle="next"]');
      assert.ok(await check('gt86','none')===clean);
      await open('gr86');
      const rz=await check('gr86','factory');
      await click('[data-wing-cycle="previous"]');
      await check('gr86','gt');
      await click('[data-wing-remove]');
      assert.ok(await check('gr86','factory')===rz);
      await choose('street');
      await check('gr86','street');
      if(width===1440){
        for(const id of ['nd115','nd220','nd','cayman98727']){
          await open(id);
          const stock=await check(id,'factory');
          await choose('gt');
          assert.notEqual(await check(id,'gt'),stock);
          await click('[data-wing-reset]');
          assert.ok(await check(id,'factory')===stock);
        }
        for(const id of ['dc5','ek9','gtir','fd2']){
          await open(id);
          const stock=await check(id,'factory');
          await click('[data-wing-remove]');
          assert.ok(await check(id,'none')!==stock);
          if(id==='dc5'||id==='fd2'){
            await choose('gt');
            await check(id,'gt');
          }else assert.equal(await page.locator('#wing-style option').count(),2);
          await click('[data-wing-reset]');
          assert.ok(await check(id,'factory')===stock);
        }
      }
      assert.equal(await baseline(),original);
      await page.reload({waitUntil:'domcontentloaded'});
      await boot();
      await open('gr86',true);
      await check('gr86','street');
      await open('gt86');
      assert.ok(await check('gt86','none')===clean);
      await click('[data-deploy]');
      await page.waitForFunction(()=>game.race.state==='racing'&&game.car.type==='gt86',null,{timeout:75000});
      await page.evaluate(()=>openDriveGarage('paint'));
      await check('gt86','none','drive');
      await click('[data-drive-section="wheels"]');
      assert.ok(await page.locator('#wing-style').isHidden());
      assert.ok(await page.locator('#wheel-style').isVisible());
      await click('[data-drive-section="paint"]');
      await click('[data-wing-reset]');
      await check('gt86','factory','drive');
      assert.equal(await baseline(),original);
      assert.deepEqual(errors,[]);
      console.log(width,lang,'both garage entry points and reload OK');
    }catch(e){
      await page.screenshot({path:folder+'/'+width+'-error.png'});
      console.error(errors);
      throw e;
    }finally{await page.close()}
  }
}finally{await browser.close()}
