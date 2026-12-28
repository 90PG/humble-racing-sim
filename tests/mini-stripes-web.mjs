// Run against the local preview using the same Playwright setup as wings-web.mjs.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdirSync} from 'node:fs';
import {customizeHomeCar} from './garage-browser.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const out=process.argv[2]??'.map-cache/mini-stripes';
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({
  ...(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'}),
  args:['--enable-gpu','--use-angle=metal']
});
try{
  for(const [width,height,lang] of [[1440,960,'zh'],[844,390,'en'],[568,320,'zh']]){
    const page=await browser.newPage({viewport:{width,height},hasTouch:width<1000});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(/Garage portrait|preview Error|Shader Error|GL_INVALID/.test(m.text()))errors.push(m.text())});
    const boot=()=>page.waitForSelector('#boot.hidden',{state:'attached',timeout:90000});
    const click=selector=>page.locator(selector).click();
    const style=s=>click('[data-stripe-style="'+s+'"]');
    const ink=c=>click('[data-stripe-color="'+c+'"]');
    const open=async id=>{
      if(await page.locator('#car-back').isVisible())await click('#car-back');
      await customizeHomeCar(page,id);
      if(await page.locator('[data-drive-section="paint"]').isVisible())await click('[data-drive-section="paint"]');
      await page.waitForFunction(id=>spinType===id&&spinRenderer&&!spinDirty,id);
    };
    const check=async(id,stripe)=>{
      const state=await page.evaluate(id=>{
        const row=document.querySelector('.racing-stripes');
        const model=game.car.models[id];
        return {
          saved:settings.appearance[id]?.racingStripe??'none',
          buttons:[...row.querySelectorAll('[aria-pressed=true]')].map(b=>b.dataset.stripeStyle||b.dataset.stripeColor).join('-'),
          over:Math.max(...[row,...row.querySelectorAll('div,button')].map(o=>o.scrollWidth-o.clientWidth)),
          geometry:model.shell.children.map(p=>p.geometry?.uuid),
          paint:[model.paint,model.roof].map(m=>m.color.getHexString()),
          portrait:garagePhoto(id,'card')
        };
      },id);
      assert.equal(state.saved,stripe,id);
      assert.equal(state.buttons,stripe,id);
      assert.ok(state.over<=1,id+' overflows at '+width);
      assert.equal(await page.locator('[data-stripe-row=color]').isVisible(),stripe!=='none');
      return state;
    };
    try{
      await page.goto((process.env.SITE??'http://127.0.0.1:8137')+'/?stage=nz-wellington&imagery=0&car=f56jcw&lang='+lang+
        '&fast=1&traffic=off&drive=manual',{waitUntil:'domcontentloaded'});
      await boot();
      const expected={},ids=width===1440?['r53','r53jcw','r56','r56jcw','f56','f56jcw']:['r56jcw','f56jcw'];
      for(const [i,id] of ids.entries()){
        await open(id);
        const stock=await check(id,'none');
        const color=['white','red','white','black','black','white'][i];
        await style('bonnet');await ink(color);
        const bonnet=await check(id,'bonnet-'+color);
        await style('full');
        const full=await check(id,'full-'+color);
        for(const change of [bonnet,full]){
          assert.deepEqual(change.geometry,stock.geometry);
          assert.deepEqual(change.paint,stock.paint);
        }
        assert.equal(new Set([stock.portrait,bonnet.portrait,full.portrait]).size,3,id+' needs three distinct renders');
        await style('none');
        assert.ok((await check(id,'none')).portrait===stock.portrait,id+' reset changed the original finish');
        const layout=i%2?'full':'bonnet';
        await style(layout);await ink(color);
        expected[id]=layout+'-'+color;
        await page.waitForFunction(()=>!spinDirty&&(spinCam.userData.stripeView||
          (typeof garageShot!=='undefined'&&garageShot==='stripes'&&!garageTween)));
        const extent=await page.evaluate(()=>{
          // Check the projected shell, including the wing, without the studio floor.
          const p=new T.Vector3();
          let max=0;
          spinInner.children[0].children[0].traverseVisible(o=>{
            const points=o.geometry?.attributes.position;
            if(!points)return;
            for(let i=0;i<points.count;i++){
              p.fromBufferAttribute(points,i).applyMatrix4(o.matrixWorld).project(spinCam);
              max=Math.max(max,Math.abs(p.x),Math.abs(p.y));
            }
          });
          return max;
        });
        assert.ok(extent>.6&&extent<.98,id+' stripe preview extent '+extent+' at '+width);
        console.log(width,id,expected[id]);
      }
      await page.screenshot({path:out+'/'+width+'-garage.png'});
      if(width===1440){
        const view=()=>page.evaluate(()=>[spinYaw,spinPitch,spinZoom,spinPanX,spinPanY]);
        const initial=await view();
        const {x,y,width:w,height:h}=await page.locator('#car-spin').boundingBox();
        await page.mouse.move(x+w*.2,y+h*.5);await page.mouse.down();
        await page.mouse.move(x+w*.6,y+h*.4,{steps:12});await page.mouse.up();
        const turned=await view();
        assert.notEqual(turned[0],initial[0]);
        await ink('red');await page.waitForFunction(()=>!spinDirty&&(typeof garageTween==='undefined'||!garageTween));
        assert.deepEqual(await view(),turned);
        await ink('white');
      }
      await page.reload({waitUntil:'domcontentloaded'});await boot();
      assert.deepEqual(await page.evaluate(ids=>Object.fromEntries(ids.map(id=>[id,settings.appearance[id]?.racingStripe])),ids),expected);
      await open('f56jcw');
      await check('f56jcw',expected.f56jcw);
      if(width===1440){
        await click('#garage-share-open');await click('#gs-receive');
        await page.locator('#gs-input').fill(JSON.stringify({format:'feichi.garage',version:1,revision:1,
          car:'f56jcw',appearance:{racingStripe:'bonnet-red',wing:'none'}}));
        await click('#gs-preview');
        assert.match(await page.locator('#gs-diff').innerText(),/机盖.*红色/);
        await click('#gs-apply');
        assert.equal(await page.evaluate(()=>settings.appearance.f56jcw.racingStripe),'bonnet-red');
        assert.equal(await page.evaluate(()=>game.car.models.f56jcw.wingStyle),'none');
        await click('#gs-undo');await click('#gs-close');
        assert.equal(await page.evaluate(()=>settings.appearance.f56jcw.racingStripe),expected.f56jcw);
        assert.equal(await page.evaluate(()=>game.car.models.f56jcw.wingStyle),'factory');
        await click('[data-deploy]');
        await page.waitForFunction(()=>game.race.state==='racing'&&game.car.type==='f56jcw',null,{timeout:75000});
        await page.keyboard.down('ArrowUp');
        await page.waitForFunction(()=>game.car.speed>4);
        await page.keyboard.up('ArrowUp');
        await page.screenshot({path:out+'/driving.png'});
        await page.evaluate(()=>openDriveGarage('paint'));
        await check('f56jcw',expected.f56jcw);
        await ink('red');await check('f56jcw','full-red');
        await page.evaluate(()=>closeDriveGarage());
        await page.waitForFunction(()=>game.race.state==='racing');
        await page.screenshot({path:out+'/changed.png'});
      }
      assert.deepEqual(errors,[]);
    }catch(e){
      await page.screenshot({path:out+'/'+width+'-failure.png'});
      throw e;
    }finally{await page.close()}
  }
}finally{await browser.close()}
