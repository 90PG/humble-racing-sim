// Run against the local preview; SITE can override the URL.
// SITE=http://127.0.0.1:8137/ node tests/controls-web.mjs
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const output=process.argv[2]||'.map-cache/controls';
mkdirSync(output,{recursive:true});
const browser=await chromium.launch({...(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'}),args:['--enable-gpu','--use-angle=metal']});

async function run(width,height){
  const page=await browser.newPage({viewport:{width,height}});
  const errors=[];page.on('pageerror',error=>errors.push(String(error)));
  await page.addInitScript(()=>{
    const pad={index:0,id:'Automated mapping test pad',mapping:'standard',connected:true,axes:[0,0,0,0],
      buttons:Array.from({length:18},()=>({value:0,pressed:false}))};
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]});
    window.__padId=id=>{pad.id=id};
    window.__padButton=(index,value=1)=>{pad.buttons[index].value=value;pad.buttons[index].pressed=value>.5};
    window.__padAxis=(index,value)=>{pad.axes[index]=value};
  });
  const url=new URL(process.env.SITE||'http://127.0.0.1:8137/');
  url.searchParams.set('lang','zh');url.searchParams.set('traffic','off');url.searchParams.set('imagery','0');
  const boot=async()=>{
    await page.waitForSelector('#boot.hidden',{state:'attached',timeout:80000});
    await page.waitForFunction(()=>window.__RALLY?.input);
  };
  const tap=async(index)=>{
    await page.evaluate(i=>window.__padButton(i,1),index);await page.waitForTimeout(150);
    await page.evaluate(i=>window.__padButton(i,0),index);await page.waitForTimeout(150);
  };
  try{
    await page.goto(url.href,{waitUntil:'domcontentloaded'});await boot();
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.hero),'browse');
    assert.equal(await page.locator('.home-controls').count(),1);
    await page.keyboard.press('h');await page.waitForSelector('#panel.open');
    if(width===1280){
      const outlines=new Set();
      for(const [id,model,labels] of [
        ['Xbox Wireless Controller','xbox',['A','B','X','Y']],
        ['Xbox One Controller','xbox-one',['A','B','X','Y']],
        ['Wireless Controller (Vendor: 054c Product: 0ce6)','dualsense',['×','○','□','△']],
        ['Nintendo Switch Pro Controller','switch-pro',['B','A','Y','X']],
      ]){
        await page.evaluate(id=>window.__padId(id),id);
        const figure=page.locator('.pad-figure-'+model);
        await figure.waitFor();
        const confirm=model==='switch-pro'?1:0;
        assert.equal(await page.locator('.menu-pad-keys').nth(2).textContent(),labels[confirm]);
        assert.equal(await page.locator('.menu-pad-keys').nth(3).textContent(),labels[1-confirm]);
        outlines.add(await figure.locator('.pad-shell').getAttribute('d'));
        for(const [index,label] of labels.entries()){
          assert.equal(await figure.locator(`[data-pad-spot="${index}"]`).getAttribute('data-pad-label'),label);
        }
        assert.match(await page.locator('[data-pad-remap="upshift"]').textContent(),new RegExp('^'+labels[3]));
        await page.evaluate(()=>{window.__padButton(2,1);window.__padButton(17,1);window.__padAxis(0,.8)});
        await figure.locator('[data-pad-spot="2"].on').waitFor();
        if(model!=='xbox-one')await figure.locator('[data-pad-spot="17"].on').waitFor();
        await figure.locator('[data-pad-spot="10"].tilted').waitFor();
        await page.locator('#pad-diagram-box').screenshot({path:`${output}/${model}.png`});
        await page.evaluate(()=>{window.__padButton(2,0);window.__padButton(17,0);window.__padAxis(0,0)});
      }
      assert.equal(outlines.size,4);
      assert.equal(await page.locator('[data-pad-clear="reset"]').textContent(),'清除');
      await page.evaluate(()=>window.__padId('Automated mapping test pad'));
      await page.waitForSelector('.pad-figure-generic');
      await tap(8);
      await page.waitForSelector('.pad-figure-xbox');
      assert.equal(await page.locator('[data-pad-remap="throttle"]').textContent(),'RT');
      for(let i=0;i<4;i++)await tap(8);
      await page.waitForSelector('.pad-figure-generic');
    }
    await tap(1);assert.equal(await page.locator('#panel.open').count(),0);
    await tap(5);await tap(5); // 进入出发准备
    if(await page.evaluate(()=>document.activeElement.id)!=='home-start')await tap(15); // 移到出发按钮
    assert.equal(await page.evaluate(()=>document.activeElement.id),'home-start');
    await tap(0); // 确认出发；地图可能需要先加载。
    await page.waitForFunction(()=>['countdown','racing'].includes(window.__RALLY.race.state),null,{timeout:80000});
    await page.keyboard.press('h');await page.waitForSelector('#panel.open');
    assert.equal(await page.locator('[data-pad-remap]').count(),32);
    assert.equal(await page.locator('#pad-family').textContent(),'通用手柄');
    await tap(4);
    assert.equal(await page.locator('#pad-test').isVisible(),true);
    await page.evaluate(()=>window.__padButton(12,1));
    await page.waitForSelector('[data-pad-spot="12"].on');
    assert.equal(await page.locator('[data-pad-spot="13"].on').count(),0);
    await page.evaluate(()=>{window.__padButton(12,0);window.__padAxis(0,-1)});
    await page.waitForSelector('[data-pad-spot="10"].tilted[transform="translate(-6.00 0.00)"]');
    const diagramFits=await page.locator('#panel').evaluate(panel=>{
      panel.scrollTop=0;
      return panel.querySelector('#pad-diagram-box').getBoundingClientRect().bottom<=panel.getBoundingClientRect().bottom;
    });
    assert.equal(diagramFits,true,'The entire diagram should fit when the panel opens');
    await page.locator('#panel').screenshot({path:`${output}/${width}-controller.png`});
    await page.evaluate(()=>window.__padAxis(0,0));
    await page.waitForSelector('[data-pad-spot="10"].tilted',{state:'detached'});

    await tap(5);
    assert.equal(await page.locator('#pad-profile').textContent(),'汽车');
    await page.locator('#panel').screenshot({path:`${output}/${width}-settings.png`});
    await tap(5);
    assert.equal(await page.locator('#pad-mapping').isVisible(),true);
    await page.locator('[data-pad-remap="camera"]').click();
    assert.equal(await page.evaluate(()=>window.__RALLY.input.capturing),'camera');
    assert.equal(await page.locator('[data-pad-remap="camera"]').textContent(),'等待输入…');
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    await page.evaluate(()=>window.__padButton(2,1));
    await page.waitForFunction(()=>window.__RALLY.settings.padBindings.camera?.index===2);
    await page.evaluate(()=>window.__padButton(2,0));
    assert.deepEqual(await page.evaluate(()=>window.__RALLY.settings.padBindings.camera),{type:'button',index:2});
    assert.equal(await page.locator('[data-pad-remap="camera"]').textContent(),'B2');
    await page.screenshot({path:`${output}/${width}-mapping.png`});
    await tap(1);assert.equal(await page.locator('#panel.open').count(),0);
    const before=await page.evaluate(()=>cameraMode);await tap(2);
    assert.notEqual(await page.evaluate(()=>cameraMode),before);
    if(!await page.locator('[data-flyout-toggle="view"]').isVisible())await page.locator('#hud-more').click();
    await page.locator('[data-flyout-toggle="view"]').click();await page.waitForSelector('#quick-view:not(.hidden)');
    await page.evaluate(()=>{window.__padButton(7,1);window.__padButton(13,1)});
    await page.waitForTimeout(180);
    assert.equal(await page.evaluate(()=>window.__RALLY.input.state.throttle),0);
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.action),'close-flyout');
    await page.evaluate(()=>{window.__padButton(7,0);window.__padButton(13,0)});
    await tap(1);assert.equal(await page.locator('#quick-view:not(.hidden)').count(),0);
    await page.reload({waitUntil:'domcontentloaded'});await boot();
    assert.deepEqual(await page.evaluate(()=>window.__RALLY.settings.padBindings.camera),{type:'button',index:2});
    assert.deepEqual(errors,[]);
    assert.deepEqual(await page.evaluate(()=>window.__frameErrs||[]),[]);
    console.log(`controls ${width}x${height}: OK`);
  }finally{await page.close()}
}
try{for(const [width,height] of [[1280,720],[667,375]])await run(width,height)}finally{await browser.close()}
