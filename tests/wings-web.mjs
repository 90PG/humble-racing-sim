// Run with Playwright installed as for wheels-web.mjs. Capture both garage entry points.
import {mkdirSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {customizeHomeCar} from './garage-browser.mjs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');

const folder=process.argv[2]??'.map-cache/wing-browser';
mkdirSync(folder,{recursive:true});
const rx8Wings=['rx8ms','rx8rs','rx8spirit'];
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
    const choose=style=>page.locator('#wing-styles [data-wing-style="'+style+'"]').click();
    const open=async id=>{
      // Reload may restore the previous car detail above the directory.
      if(await page.locator('#car-back').isVisible())await click('#car-back');
      await customizeHomeCar(page,id);
      await click('[data-jump-wing]');
    };
    const check=async(id,style,entry='home')=>{
      // 实时 3D 预览就绪：选中碎片（.on）与模型样式已同步、#car-spin 渲染器在跑且结构重建（spinDirty）已收尾
      await page.waitForFunction(([id,style])=>{
        const canvas=document.getElementById('car-spin');
        return document.querySelector('#wing-styles [data-wing-style].on')?.dataset.wingStyle===style&&
          game.car.models[id].wingStyle===style&&
          typeof spinType!=='undefined'&&spinType===id&&spinRenderer&&!canvas.hidden&&!spinDirty;
      },[id,style]);
      const result=await page.evaluate(id=>{
        const panel=document.querySelector('.wing-editor'),m=game.car.models[id],canvas=document.getElementById('car-spin');
        // 尾翼指纹：各网格的几何包围盒+局部变换（跨 reload 稳定；换样式必变；拆掉为空串）
        const r=v=>Math.round(v*500)/500,desc=o=>'p '+[o.position.x,o.position.y,o.position.z].map(r).join(',')+
          ' q '+[o.quaternion.x,o.quaternion.y,o.quaternion.z,o.quaternion.w].map(r).join(',');
        const fp=[],uuids=new Set();
        if(m.wing){
          const boxes=new Map();
          m.wing.traverse(o=>{
            if(!o.geometry)return;
            uuids.add(o.geometry.uuid);
            if(!boxes.has(o.geometry)){o.geometry.computeBoundingBox();boxes.set(o.geometry,o.geometry.boundingBox)}
            const b=boxes.get(o.geometry);
            fp.push(desc(o)+' g '+[b.min.x,b.min.y,b.min.z,b.max.x,b.max.y,b.max.z].map(r).join(','));
          });
        }
        // On an integrated spoiler the factory and bare versions both
        // have no separate wing object. Compare the actual painted shell.
        const skin=CAR_SHAPES[id].wingFit?.barePanel&&m.shell.children[0].geometry;
        if(skin)fp.push('panel '+skin.attributes.position.count);
        fp.sort();
        let shown=0;
        if(spinInner)spinInner.traverse(o=>{if(o.geometry&&uuids.has(o.geometry.uuid))shown++});
        return {fp:fp.join(';'),shown,panelVisible:!skin||!!spinInner?.getObjectByProperty('geometry',skin),
          over:panel.scrollWidth-panel.clientWidth,
          attached:!!m.wing&&m.wing.parent===m.shell,remove:!document.querySelector('[data-wing-remove]').disabled,
          reset:!document.querySelector('[data-wing-reset]').disabled,saved:settings.appearance[id]?.wing??'factory',
          live:!!spinRenderer&&!canvas.hidden&&!spinDirty};
      },id);
      assert.ok(result.over<=1,[width,id,style,result.over].join(' '));
      assert.equal(result.saved,style);
      assert.ok(result.live,id+' '+style+' live preview off');
      assert.ok(result.panelVisible,id+' '+style+' panel in live preview');
      const factoryPart=rx8Wings.includes(id)||id==='zc32s'||id==='zc33s'||id==='nd'||id==='gt86'||id==='dc5s'||id==='dc5saunz'||id==='gtir'||id==='fd2'||id==='fl5'||id==='e90m3'||id==='e92m3';
      const moulded=['dc2r96','dc2','db8r96','db8','dc5','dc5raunz','dc5fl','sport95','r34','r35'].includes(id)||id==='ek9';
      assert.equal(result.attached,style!=='none'&&(style!=='factory'||factoryPart));
      assert.equal(result.shown>0,result.attached,id+' '+style+' wing in live preview');
      assert.equal(result.remove,result.attached||(style==='factory'&&moulded));
      assert.equal(result.reset,style!=='factory');
      if(width===1440)writeFileSync(folder+'/'+id+'-'+style+'.png',await page.locator('#car-spin').screenshot());
      await page.screenshot({path:folder+'/'+width+'-'+entry+'-'+id+'-'+style+'.png'});
      return result.fp;
    };
    try{
      await page.goto((process.env.SITE??'http://127.0.0.1:8137')+'/?stage=nz-wellington&imagery=0&car=gt86&lang='+lang+
        '&fast=1&traffic=off&drive=manual',{waitUntil:'domcontentloaded'});
      await boot();
      const baseline=()=>page.evaluate(()=>JSON.stringify([settings.setup,settings.upgrades,settings.carColor]));
      const original=await baseline();
      await open('gt86');
      const factory=await check('gt86','factory');
      await click('[data-wing-remove]');
      const clean=await check('gt86','none');
      await choose('street');
      const low=await check('gt86','street');
      await choose('gt');
      const high=await check('gt86','gt');
      const designs=new Set([factory,clean,low,high]);
      for(const style of ['originM6','aprGtc200','originEagle']){
        await choose(style);
        designs.add(await check('gt86',style));
      }
      assert.equal(designs.size,7);
      assert.equal(await page.locator('[data-wing-style="originSnake"]').count(),0);
      await open('e90');
      await choose('originSnake');
      const snake=await check('e90','originSnake');
      await open('gt86');
      await click('[data-wing-reset]');
      assert.ok(await check('gt86','factory')===factory);
      await choose('none');
      assert.ok(await check('gt86','none')===clean);
      await open('gr86');
      const rz=await check('gr86','factory');
      await choose('gt');
      await check('gr86','gt');
      await click('[data-wing-remove]');
      assert.ok(await check('gr86','factory')===rz);
      await choose('street');
      await check('gr86','street');
      if(width===1440){
        for(const id of ['nd115','nd220','nd','cayman98727','dc5is','rx8','rx8spiritat']){
          await open(id);
          const stock=await check(id,'factory');
          await choose('gt');
          assert.notEqual(await check(id,'gt'),stock);
          await click('[data-wing-reset]');
          assert.ok(await check(id,'factory')===stock);
        }
        for(const id of [...rx8Wings,'zc32s','zc33s','dc2r96','dc2','db8r96','db8','dc5','dc5raunz','dc5fl','dc5s','dc5saunz','ek9','gtir','fd2','fl5','sport95','r34','r35','e90m3','e92m3']){
          await open(id);
          const stock=await check(id,'factory');
          await click('[data-wing-remove]');
          assert.ok(await check(id,'none')!==stock);
          if(rx8Wings.includes(id)||['dc2r96','dc2','db8r96','db8','dc5','dc5raunz','dc5fl','sport95','r34','r35','e90m3','e92m3'].includes(id)||id==='dc5s'||id==='dc5saunz'||id==='fd2'){
            await choose('gt');
            await check(id,'gt');
          }else assert.equal(await page.locator('#wing-styles [data-wing-style]').count(),2);
          await click('[data-wing-reset]');
          assert.ok(await check(id,'factory')===stock);
        }
      }
      assert.equal(await baseline(),original);
      await page.reload({waitUntil:'domcontentloaded'});
      await boot();
      await open('e90');
      assert.equal(await check('e90','originSnake'),snake);
      await open('gr86');
      await check('gr86','street');
      await open('gt86');
      assert.ok(await check('gt86','none')===clean);
      await click('[data-deploy]');
      await page.waitForFunction(()=>game.race.state==='racing'&&game.car.type==='gt86',null,{timeout:75000});
      await page.evaluate(()=>openDriveGarage('paint'));
      await check('gt86','none','drive');
      await click('[data-drive-section="wheels"]');
      assert.ok(await page.locator('#wing-styles').isHidden());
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
