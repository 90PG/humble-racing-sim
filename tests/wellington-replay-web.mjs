// Offline two-page replay. Each browser context computes its own fixed route.
// No relay or shared game objects are used for this prerequisite.
import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {WELLINGTON_ROOM} from './fixtures/wellington-room.mjs';
import {firstWorldDivergence} from '../src/js/world/road-network/world-replay.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const url=new URL(process.env.SITE||'http://127.0.0.1:8151');
url.search=new URLSearchParams({stage:'nz-wellington',at:'-41.280619,174.775813',drive:'manual',lang:'zh',
  traffic:'off',imagery:'0',weather:'dry',light:'day',q:'low',fast:'1',autostart:'1'});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||undefined,args:['--enable-unsafe-swiftshader']});
const dir=process.env.OUT||'/tmp/wellington-replay';
mkdirSync(dir,{recursive:true});
const errors=[];
async function run(role,fps){
  const page=await browser.newPage({viewport:{width:920,height:560}});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('websocket',socket=>errors.push('unexpected connection '+socket.url()));
  try{
    await page.goto(String(url),{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.__RALLY?.race.state==='racing'&&!NATIONS.nz.building&&
      tileHeightAt(game.car.position.x,game.car.position.z)!=null,null,{timeout:150000});
    const result=await page.evaluate(({role,fps,a})=>{
      game.race.pause();
      const clock=RallyRuntime.createWorldClock({round:2});
      const log=game.worldReplay=RallyRuntime.createWorldRecorder({enabled:true});
      const p={id:0,...a,roadLayer:0},q={id:1,...a,roadLayer:0};
      const world=game.roadWorld={clock,players:role==='host'?[p,q]:[q,p],entities:[],room:'local-fixture',
        mapVersion:JSON.stringify(Object.entries(window.CITY_WEB_PACKS).filter(([k])=>k.startsWith('nz-')).sort())};
      net.on=true;net.role=role;
      for(let i=0;i<12*fps;i++){
        clock.paused=i>=4*fps&&i<6*fps;
        clock.advance(1/fps,({tick})=>{
          q.x=a.x+600-tick*2;
          if(tick===120)clock.environmentVersion++;
          if(tick===1)world.entities.push({id:21,tripId:'21-AM',generation:3,x:a.x,y:0,z:a.z,roadLayer:0});
          if(tick===520)world.entities.length=0;
          if(world.entities[0])world.entities[0].z=a.z+tick*.02;
          const type=({1:'spawn',225:'window',300:'collision',520:'remove'})[tick];
          if(type)trafficReplaySnapshot(type,[{type,id:21,reason:'fixed-route'}]);
          trafficReplaySnapshot();
        });
      }
      log.setEnabled(false);
      trafficReplaySnapshot('disabled');
      return log.records();
    },{role,fps,a:WELLINGTON_ROOM.samples[0].position});
    writeFileSync(join(dir,role+'.json'),JSON.stringify(result));
    assert.equal(result.length,14);
    assert.equal(result.at(-1).tick,600);
    assert.ok(result.every(r=>r.role===role&&r.mapVersion.length>2&&r.environmentVersion===(r.tick<120?1:2)));
    return result;
  }finally{await page.close()}
}
try{
  const left=await run('host',30),right=await run('replica',144);
  assert.deepEqual(errors,[]);
  assert.equal(firstWorldDivergence(left,right),null);
  for(const [tick,reason,mutate] of [
    [60,'duplicate',rows=>rows.find(r=>r.tick===60).entities.push(rows.find(r=>r.tick===60).entities[0])],
    [120,'environmentVersion',rows=>rows.find(r=>r.tick===120).environmentVersion=1],
    [520,'missingTick',rows=>rows.splice(rows.findIndex(r=>r.reason==='remove'),1)]]){
    const changed=structuredClone(right);
    mutate(changed);
    const diff=firstWorldDivergence(left,changed);
    assert.deepEqual(diff,{tick,reason,entity:tick===120?null:21});
    console.log(diff);
  }
  console.log(browser.version(),left.length,right.length,'records matched',errors);
}finally{await browser.close()}
