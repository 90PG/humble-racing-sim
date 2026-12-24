import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {join,resolve} from 'node:path';

export const output=process.env.OUT||'/tmp/rally-rooms';
export const report=(name,data)=>{
  mkdirSync(output,{recursive:true});
  writeFileSync(join(output,name+'.json'),JSON.stringify(data,null,2));
};
export async function roomPages(run,{env={},road=false,relayUrl=null,solo=false}={}){
  const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
  const sites=(process.env.SITE||'').split(',').filter(Boolean);
  for(const s of sites)assert.ok(['127.0.0.1','localhost'].includes(new URL(s).hostname));
  const staged=road&&process.env.ROOM_STAGE==='1';
  if(staged)assert.ok(process.env.BASE&&!sites.length&&!relayUrl,'use a local NZ stage with its own WebSocket');
  const child=spawn(staged?resolve(process.env.BASE,'start.sh'):process.execPath,
    staged?[]:['server/relay.mjs',process.env.BASE||'tests'],{
    env:{...process.env,PORT:'0',RELAY_HOST:'127.0.0.1',RELAY_ROAD_ROOMS:'1',
      RELAY_ORIGINS:sites.map(s=>new URL(s).origin).join(','),...env}});
  child.stderr.pipe(process.stderr);
  let browser;
  const pages=[],diagnostics=[];
  try{
    const [line]=await once(child.stdout,'data');
    const address='127.0.0.1:'+String(line).match(/ready on :(\d+)/)[1];
    const relay='ws://'+address+'/ws',site=sites[0]||'http://'+address,expectedRelay=relayUrl||relay;
    browser=await chromium.launch({executablePath:process.env.CHROME||undefined,headless:true,
      args:[...(process.env.ROAD_METAL==='1'?['--enable-gpu','--use-angle=metal']:['--enable-unsafe-swiftshader']),
        '--disable-background-timer-throttling','--disable-renderer-backgrounding','--enable-precise-memory-info']});
    async function open(query={},options={},target=site,init){
      const ctx=await browser.newContext({viewport:{width:980,height:660},...options});
      if(init)await ctx.addInitScript(init);
      const page=await ctx.newPage();
      pages.push(page);
      const log={sockets:[],errors:[],stage:query.stage};
      diagnostics.push(log);
      page.on('websocket',ws=>log.sockets.push(ws.url()));
      page.on('pageerror',err=>log.errors.push(String(err.stack||err).slice(0,800)));
      const url=new URL(target);
      url.search=new URLSearchParams({stage:road?'nz-wellington':'goldenport',drive:'manual',q:'low',fast:'1',
        imagery:'0',traffic:'off',light:'day',weather:'dry',
        ...staged?{}:{roomV2:'1',roadRoom:road?'1':'0',relay:expectedRelay},...query});
      await page.goto(String(url),{waitUntil:'domcontentloaded',timeout:120000});
      await page.waitForFunction(()=>window.__RALLY&&document.querySelector('#boot.hidden')||
        !document.querySelector('#fatal').classList.contains('hidden'),null,{timeout:150000});
      assert.equal(await page.locator('#fatal').isVisible(),false,await page.locator('#fatal').textContent());
      console.log('Page ready',url.searchParams.get('stage'),pages.length);
      return page;
    }
    await run({open,site,sites,relay,pages,browser});
    for(const [i,page] of pages.entries()){
      if(!page.isClosed())assert.deepEqual(await page.evaluate(()=>window.__frameErrs||[]),[]);
      assert.deepEqual(diagnostics[i].errors,[]);
      for(const actual of diagnostics[i].sockets)assert.equal(actual,expectedRelay);
    }
    assert.equal(diagnostics.some(d=>d.sockets.length>0),!solo);
  }catch(error){
    for(const [i,page] of pages.entries())if(!page.isClosed()){
      diagnostics[i].last=await page.evaluate(()=>({status:typeof net==='undefined'?null:[net.state,net.role,net.version,net.err],
        fatal:document.querySelector('#fatal')?.innerText,panel:document.querySelector('#net-body')?.innerText.replace(/[A-Z2-9]{5}/g,'…'),
        frames:window.__frameErrs})).catch(()=>null);
    }
    throw error;
  }finally{
    try{
      report('browser',{version:browser?.version(),diagnostics});
    }finally{
      child.kill();
      await browser?.close();
    }
  }
}
export async function lobby(page){
  if(await page.locator('#quick-net').isVisible())return;
  // 5abd7b1 主机式菜单把联机按钮挪进 setup 页签，location 页签下它是零尺寸不可见
  const setup=page.locator('#home-view-main .home-mode-nav [data-home-mode="setup"]');
  if(!await page.locator('#home-net').isVisible()&&await setup.isVisible())await setup.click({timeout:15000});
  const button=page.locator('#home-net');
  assert.ok(await button.isVisible(),'Multiplayer is available before picking a circuit');
  await button.click({timeout:15000});
  await page.waitForSelector('#quick-net:not(.hidden)',{timeout:10000});
}
export const action=(p,a)=>p.locator('[data-net="'+a+'"]').first().click({timeout:15000});
export async function create(p,stage){
  await lobby(p);
  if(stage)await p.selectOption('#net-stage',stage);
  await action(p,'create');
  await p.waitForFunction(()=>net.role==='host'&&net.members.length===1,null,{timeout:30000});
  console.log('Created');
  return p.evaluate(()=>net.code);
}
export async function joinRoom(p,code){
  await lobby(p);
  await p.fill('#net-code',code);
  await action(p,'join');
  await p.waitForFunction(()=>net.role==='guest'&&net.members.length>=2,null,{timeout:60000});
  console.log('Joined');
}
export async function configure(host,patch){
  for(const [k,v] of Object.entries(patch)){
    console.log('Config',k,v);
    await host.selectOption('[data-room-field="'+k+'"]',String(v));
    await host.waitForFunction(([k,v])=>net.config[k]===v,[k,v],{timeout:15000});
  }
}
export async function readyAll(group){
  for(const p of group){
    await action(p,'ready');
    await p.waitForFunction(()=>net.members.find(m=>m.id===net.id)?.ready);
  }
  await group[0].waitForFunction(()=>net.members.every(p=>p.ready));
}
