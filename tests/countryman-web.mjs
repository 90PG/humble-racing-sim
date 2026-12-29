// Run on the local preview, like tests/mini-stripes-web.mjs.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdirSync} from 'node:fs';
import {customizeHomeCar} from './garage-browser.mjs';

const {chromium}=createRequire(import.meta.url)('playwright');
const out=process.argv[2]??'.map-cache/countryman';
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
    page.on('console',m=>{if(/Garage portrait|preview Error|Shader Error|GL_INVALID|failed.*f60jcw/i.test(m.text()))errors.push(m.text())});
    const boot=()=>page.waitForSelector('#boot.hidden',{state:'attached',timeout:90000});
    const click=selector=>page.locator(selector).click({timeout:9000});
    const ready=()=>page.waitForFunction(()=>spinType==='f60jcw'&&!spinDirty&&(typeof garageTween==='undefined'||!garageTween));
    const section=async name=>{
      const tab='[data-drive-section="'+name+'"]';
      if(await page.locator(tab).isVisible())await click(tab);
    };
    const part=name=>click('[data-dpart-tab="'+name+'"]');
    const paint=hex=>click('.paint-swatches:not(.wheel-paint) [data-dpaint="'+hex+'"]');
    const ink=color=>click('[data-stripe-color="'+color+'"]');
    const portrait=()=>page.evaluate(()=>garagePhoto('f60jcw','card'));
    const snap=async name=>{
      await ready();
      await page.screenshot({path:out+'/'+width+'-'+name+'.png'});
    };
    const state=()=>page.evaluate(()=>{
      const id='f60jcw',model=game.car.models[id];
      return {
        colors:[model.paint,model.roof,model.rim].map(m=>m.color.getHexString()),
        stripe:settings.appearance[id]?.racingStripe??'none',
        wing:model.wingStyle,style:settings.setup[id].rimStyle,
        tyres:CAR_SPECS[id].wheelFit.axles.map(w=>[w.size,w.j]),
        body:model.shell.children.map(o=>o.geometry?.uuid),
        mirror:model.shell.getObjectByName('Mirror housings').material===model.roof,
        wingPaint:model.factoryWing.material===model.roof
      };
    });
    try{
      await page.goto((process.env.SITE??'http://127.0.0.1:8137')+'/?stage=nz-wellington&imagery=0&car=f60jcw&lang='+lang+
        '&fast=1&traffic=off&drive=manual',{waitUntil:'domcontentloaded'});
      await boot();
      await customizeHomeCar(page,'f60jcw');
      await snap('factory');
      const stock=await state();
      assert.deepEqual(stock.colors,['153730','bc2028','25292e']);
      assert.ok(stock.mirror&&stock.wingPaint);
      assert.equal(stock.stripe,'none');
      assert.equal(await page.locator('[data-rim-card]').count(),5);
      assert.deepEqual(await page.locator('[data-rim-card] small').allTextContents(),
        lang==='zh'?['标配','选装','选装','原厂附件','原厂附件']:['Standard','Optional','Optional','Accessories','Accessories']);
      for(const [i,color] of [[25,'65676b'],[26,'17191b'],[27,'eaebe8'],[28,'46484b'],[0,'25292e']]){
        await click('[data-rim-card="'+i+'"]');
        const current=await state();
        assert.equal(current.colors[2],color);
        assert.equal(current.style,i);
        const tyre=i>25?['225/45 R19',8]:['225/50 R18',7.5];
        assert.deepEqual(current.tyres,[tyre,tyre]);
        if(width===1440)await snap('rim-'+i);
      }
      await click('[data-wing-remove]');
      assert.equal((await state()).wing,'none');
      await snap('no-wing');
      await click('[data-wing-reset]');
      assert.equal((await state()).wing,'factory');
      await section('paint');await part('paint');
      assert.equal(await page.locator('[data-dpart=paint] .paint-sw').count(),20);
      if(width===1440){
        const shades=await page.evaluate(()=>CAR_SPECS.f60jcw.paintOptions);
        assert.equal(shades.length,10);
        for(const {hex,press,code} of shades){
          await paint(press?'factory':hex);
          assert.deepEqual((await state()).colors.slice(0,2),[hex.slice(1),'bc2028'],code);
        }
        await paint('factory');
        await part('roof');
        await paint('#f2f2ee');
        assert.deepEqual((await state()).colors.slice(0,2),['153730','f2f2ee']);
        await paint('factory');
        await part('paint');
      }
      assert.equal(await page.locator('[data-stripe-style]').count(),2);
      assert.equal(await page.locator('[data-stripe-color]').count(),2);
      assert.match(await page.locator('[data-stripe-color=black]').innerText(),/3A7/);
      assert.match(await page.locator('[data-stripe-color=red]').innerText(),/3A8/);
      const plainCard=await portrait();
      await click('[data-stripe-style=sport]');
      await snap('sport-red');
      const red=await state();
      assert.deepEqual(red.colors,stock.colors);
      assert.equal(red.stripe,'sport-red');
      assert.deepEqual(red.body,stock.body);
      if(width===1440){
        const redCard=await portrait();
        await ink('black');
        assert.equal(new Set([plainCard,redCard,await portrait()]).size,3);
        await click('[data-stripe-style=none]');
        assert.ok(await portrait()===plainCard);
        await click('[data-stripe-style=sport]');
        await ready();
      }
      const layout=await page.evaluate(()=>{
        const row=document.querySelector('.racing-stripes');
        const p=new T.Vector3();
        let extent=0;
        spinInner.children[0].children[0].traverseVisible(o=>{
          const v=o.geometry?.attributes.position;
          for(let i=0;i<v?.count;i++){
            p.fromBufferAttribute(v,i).applyMatrix4(o.matrixWorld).project(spinCam);
            extent=Math.max(extent,Math.abs(p.x),Math.abs(p.y));
          }
        });
        return {over:Math.max(...[row,...row.querySelectorAll('div,button')].map(o=>o.scrollWidth-o.clientWidth)),extent};
      });
      console.log(width,layout);
      assert.ok(layout.over<=1&&layout.extent>.6&&layout.extent<.98);
      await part('roof');
      await paint('body');
      await part('paint');
      await paint('#e8e6df');
      assert.deepEqual((await state()).colors.slice(0,2),['e8e6df','e8e6df']);
      await part('roof');await paint('#181b20');
      await ink('black');
      await snap('sport-black');
      await part('rim');await paint('#255fb8');
      await section('style');
      await click('[data-rim-card="26"]');
      assert.equal((await state()).colors[2],'255fb8');
      await section('paint');await part('rim');await paint('factory');
      const saved=await state();
      assert.equal(saved.colors[2],'17191b');
      assert.equal(saved.stripe,'sport-black');
      assert.equal(saved.colors[1],'181b20');
      if(width===1440){
        await page.reload({waitUntil:'domcontentloaded'});await boot();
        await customizeHomeCar(page,'f60jcw');await ready();
        const restored=await state();
        assert.deepEqual(restored,{...saved,body:restored.body});
        await click('#garage-share-open');await click('#gs-receive');
        await page.locator('#gs-input').fill(JSON.stringify({
          format:'feichi.garage',version:1,revision:2,car:'f60jcw',
          paint:{roof:'body'},appearance:{racingStripe:'sport-red'},setup:{rimStyle:'factoryD'}
        }));
        await click('#gs-preview');
        const diff=await page.locator('#gs-diff').innerText();
        assert.match(diff,/跟随车身颜色/);
        assert.match(diff,/机盖和车侧.*红色.*3A8/);
        assert.match(diff,/原厂附件.*536/);
        await click('#gs-apply');
        const applied=await state();
        assert.deepEqual(applied.colors,['e8e6df','e8e6df','eaebe8']);
        assert.equal(applied.stripe,'sport-red');
        await click('#gs-undo');await click('#gs-close');
        assert.deepEqual(await state(),restored);
        await click('[data-deploy]');
        await page.waitForFunction(()=>game.race.state==='racing'&&game.car.type==='f60jcw',null,{timeout:75000});
        await page.keyboard.down('ArrowUp');
        await page.waitForFunction(()=>game.car.speed>4);
        await page.keyboard.up('ArrowUp');
        await page.screenshot({path:out+'/driving.png'});
        await page.evaluate(()=>openDriveGarage('paint'));
        await ink('red');
        assert.equal((await state()).stripe,'sport-red');
        await snap('drive-garage');
        await page.evaluate(()=>closeDriveGarage());
        await page.waitForFunction(()=>game.race.state==='racing');
      }
      assert.deepEqual(errors,[]);
    }catch(e){
      await page.screenshot({path:out+'/'+width+'-failure.png'});
      console.log(errors);
      throw e;
    }finally{await page.close()}
  }
}finally{await browser.close()}
