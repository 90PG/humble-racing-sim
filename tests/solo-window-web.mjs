// 单机任何车流档位下，路网窗口重建与行程区边界都不清场：车流对象不换，
// 在途车辆按原行程继续，只有新行程的来源随之变化。
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {roomPages,report} from './fixtures/room-pages.mjs';
import {roadQuery,point} from './fixtures/road-page.mjs';

// 惠灵顿高清窗的全量重建在无头软件渲染下要三四分钟（远郊窗几秒），等待上限按它给。
const wait=420000;
// 每步留时间戳，30 分钟没有结论就带退出码结束，不让一次挂起吞掉整条队列。
const began=Date.now();
const mark=step=>console.log(((Date.now()-began)/1000).toFixed(0)+'s',step);
setTimeout(()=>{console.error('WATCHDOG: solo-window-web did not finish in 30 minutes');process.exit(2)},30*60*1000).unref();
const A=point('A').position,G=point('G').position;
const settled=page=>page.waitForFunction(()=>!NATIONS.nz.building&&tileHeightAt(game.car.position.x,game.car.position.z)!=null,
  null,{timeout:wait});
const snap=page=>page.evaluate(()=>{
  const f=game.traffic;
  return {same:f===window.__flow,elapsed:f.elapsed,scheduled:!!f.scheduled,feed:!!f.tripFeed,
    moved:game.track!==window.__track,role:f.role,
    ids:f.population.map(c=>c.tripId),cars:f.cars.length,capacity:f.tripCapacity(),
    residents:f.population.filter(c=>c.residentId!=null).length,
    locals:f.population.filter(c=>c.residentId==null).length};
});
// 记住当前流程与路网，并在它的 rebind / switchRegion 上挂探针：交换那一刻车流对象自己
// 报告"交换前后在场车辆集合"，重建耗时几分钟期间的常规收班不混进保留率。整层重建会换掉
// 车流对象（流程同一性失败）且不会经过这两个入口，二者一起证明没有走清场路径。
const tag=page=>page.evaluate(()=>{
  const f=window.__flow=game.traffic;window.__track=game.track;window.__swap=null;
  if(f.__swapHooked)return;
  f.__swapHooked=true;
  for(const name of ['rebind','switchRegion']){
    const orig=f[name];
    if(typeof orig!=='function')continue;
    f[name]=function(...args){
      const ids=f.population.map(c=>c.tripId),set=new Set(ids);
      const result=orig.apply(this,args);
      window.__swap={method:name,resident:args[1],total:ids.length,
        kept:f.population.filter(c=>set.has(c.tripId)).length,ids,result};
      return result;
    };
  }
});
const swap=page=>page.evaluate(()=>window.__swap);
const kept=(before,after)=>before.ids.filter(id=>after.ids.includes(id)).length/Math.max(1,before.ids.length);
function intact(s,mode,what){
  assert.ok(s?.result===true&&s.method==='rebind',mode+': '+what+' bypassed the in-place rebind');
  assert.equal(s.kept,s.total,mode+': cars were dropped at the moment of '+what);
}
// 路网窗口原地重建（玩家不动，身边的车必须还在）。
async function rebuild(page,mode,log){
  await tag(page);
  const before=await snap(page),wall=Date.now();
  const rebuilt=page.waitForFunction(()=>window.__swap&&game.track!==window.__track,null,{timeout:wait}).catch(error=>error);
  // 同中心重复 refresh 会被"窗已就位"短路：清掉建图签名，强制走一次全量重建。
  mark(mode+' window rebuild requested (population '+before.ids.length+')');
  await page.evaluate(async()=>{
    const p=game.car.position,n=NATIONS.nz;
    n.builtSig='';
    await n.refresh(p.x,p.z,null,true);
  });
  mark(mode+' window rebuild resolved');
  const swapped=await rebuilt;
  if(swapped instanceof Error)throw swapped;
  const at=await swap(page);
  await settled(page);
  await delay(600);
  const after=await snap(page);
  mark(mode+' window rebuild checked: swap '+at.total+'/'+at.kept+' after '+after.ids.length);
  log.push({mode,step:'window',method:at.method,swap:[at.total,at.kept],after:after.ids.length,
    kept:+kept(at,after).toFixed(3),clock:[before.elapsed,after.elapsed],
    cars:after.cars,capacity:[before.capacity,after.capacity],residents:after.residents,locals:after.locals});
  intact(at,mode,'the window rebuild');
  assert.ok(after.moved,mode+': the window was not rebuilt');
  assert.ok(after.same,mode+': the flow object was replaced at the window rebuild');
  assert.equal(after.role,'solo');
  assert.equal(after.scheduled,mode==='live');
  // 重建期间页面照常出帧，车流时钟只应向前走：不归零，也不超过实际墙钟。
  assert.ok(after.elapsed>before.elapsed&&after.elapsed-before.elapsed<(Date.now()-wall)/1000+5,
    mode+': flow clock restarted '+[before.elapsed,after.elapsed]);
  assert.ok(kept(at,after)>=.8,mode+": "+kept(at,after).toFixed(2)+' of the cars were still on the road after the window rebuild');
  assert.equal(new Set(after.ids).size,after.ids.length,mode+': duplicate trips');
  // 地址流随窗口重放，发车站与终点重新登记；人口已到目标时不必有新车，只记不判。
  assert.ok(after.capacity>0,mode+': no address stops after the rebuild');
  Object.assign(log[log.length-1],{fresh:after.ids.filter(id=>!at.ids.includes(id)).length});
}
// 原地挪 100 m：行程区按位置评估（75 m 滞回），路网窗口不变。
async function nudge(page){
  const ok=await page.evaluate(()=>{
    const t=game.track,p=game.car.position;
    const i=citySamplesNear(p.x,p.z,170,[],t).find(k=>{const d=Math.hypot(t.positions[4*k]-p.x,t.positions[4*k+2]-p.z);return d>90&&d<150});
    return i==null?false:game.race.teleportTo(i);
  });
  assert.ok(ok,'nudge did not land');
}

await roomPages(async({open})=>{
  // 工作树预览（node build.js）不带行程数据时只跑 auto：live 需要 /trips/。
  for(const mode of (process.env.MODES||'auto,live').split(',')){
    mark(mode+' page opening');
    const page=await open(roadQuery('A',{car:'c6z06',traffic:'off'}));
    mark(mode+' page open');
    await page.waitForFunction(()=>game.race.state==='racing'&&!NATIONS.nz.building&&
      tileHeightAt(game.car.position.x,game.car.position.z)!=null,null,{timeout:120000});
    const log=[];
    if(mode==='live'){
      // 钉在工作日早晨：排班随真实日历变化，节假日的班次表不保证有车。
      const start=Date.parse('2026-12-16T19:00:00Z'); // Wellington 08:00
      await page.evaluate(start=>{
        const then=performance.now();
        Date.now=()=>start+Math.round(performance.now()-then);
        settings.traffic='live';
      },start);
    }else await page.evaluate(()=>{settings.traffic='auto'});
    await page.waitForFunction(mode=>game.traffic?.population.length>=12&&game.traffic.cars.length>0&&
      (mode!=='live'||game.traffic.cars.some(c=>c.residentId!=null)),mode,{timeout:90000});

    await rebuild(page,mode,log);

    if(mode==='live'){
      await tag(page);
      const before=await snap(page);
      assert.ok(before.residents>0,'residents on the road before leaving');
      // 行程区边界：把大区轮廓换成远处的小三角形，下一次位置评估即"驶出惠灵顿大区"。
      await page.evaluate(()=>{const r=NZ_INDEX.find(row=>row.id==='wellington');window.__outline=r.outline;r.outline=[[0,0,10,0,0,10]]});
      mark('leaving the region');
      await nudge(page);
      await page.waitForFunction(()=>game.traffic.scheduled===false&&game.traffic.tripFeed===null,null,{timeout:60000});
      const left=await swap(page);
      await delay(600);
      const outside=await snap(page);
      mark('left the region: swap '+left.total+'/'+left.kept);
      log.push({mode,step:'leave',before:before.ids.length,swap:[left.total,left.kept],after:outside.ids.length,
        kept:+kept(left,outside).toFixed(3),residents:outside.residents,locals:outside.locals,cars:outside.cars});
      assert.ok(left?.method==='switchRegion'&&left.result===true&&left.resident===false,'leaving bypassed the in-place source switch');
      assert.equal(left.kept,left.total,'cars were dropped at the region boundary');
      assert.ok(outside.same&&!outside.moved&&!outside.feed,'the flow was rebuilt at the region boundary');
      assert.ok(kept(left,outside)>=.9,'leaving the region dropped the cars: '+kept(left,outside).toFixed(2));
      assert.ok(outside.residents>0,'residents vanished at the boundary');
      // 区域外由本地生成器接手新行程。
      await page.waitForFunction(()=>game.traffic.population.some(c=>c.residentId==null),null,{timeout:60000});
      assert.ok((await snap(page)).residents>0,'residents did not carry on outside the region');
      // 驶回大区：时刻表数据恢复供给，本地的车照旧在街上。
      await page.evaluate(()=>{NZ_INDEX.find(row=>row.id==='wellington').outline=window.__outline});
      await tag(page);
      mark('re-entering the region');
      await nudge(page);
      await page.waitForFunction(()=>game.traffic.scheduled===true&&!!game.traffic.tripFeed,null,{timeout:60000});
      const back=await swap(page);
      await delay(600);
      const home=await snap(page);
      mark('re-entered: swap '+back.total+'/'+back.kept);
      log.push({mode,step:'enter',swap:[back.total,back.kept],after:home.ids.length,kept:+kept(back,home).toFixed(3),
        residents:home.residents,locals:home.locals,cars:home.cars});
      assert.ok(back?.method==='switchRegion'&&back.result===true&&back.resident===true,'entering bypassed the in-place source switch');
      assert.equal(back.kept,back.total,'cars were dropped when re-entering the region');
      assert.ok(home.same&&home.feed,'the flow was rebuilt when re-entering the region');
      assert.ok(kept(back,home)>=.9,'re-entering dropped the cars: '+kept(back,home).toFixed(2));
      await page.waitForFunction(()=>game.traffic.tripFeed?.stats.accepted>=1&&game.traffic.cars.length>0,null,{timeout:60000});
      const resumed=await snap(page);
      log.push({mode,step:'resumed',locals:resumed.locals,residents:resumed.residents,cars:resumed.cars});
      assert.ok(resumed.locals>0,'local cars were cleared when the trips feed resumed');
      assert.ok(resumed.residents>0,'no residents after the trips feed resumed');
    }

    // 真出远门：69 km 外的马斯特顿。远处的车按常规收班，这里只看不清场、对象不换。
    await tag(page);
    mark(mode+' long trip requested');
    const rebuilt=page.waitForFunction(()=>window.__swap&&game.track!==window.__track,null,{timeout:wait}).catch(error=>error);
    assert.ok(await page.evaluate(async p=>await NATIONS.nz.teleport(p.x,p.z,p.y??null),G),mode+': teleport to G did not land');
    const swapped=await rebuilt;
    if(swapped instanceof Error)throw swapped;
    const far=await swap(page);
    mark(mode+' long trip landed: swap '+far.total+'/'+far.kept);
    await settled(page);
    const away=await snap(page);
    log.push({mode,step:'far',swap:[far.total,far.kept],after:away.ids.length,capacity:away.capacity,
      residents:away.residents,locals:away.locals});
    intact(far,mode,'the long-trip rebuild');
    assert.ok(away.same&&away.moved,mode+': the flow did not follow the long trip in place');
    assert.ok(away.capacity>0,mode+': no address stops at the destination');

    report('solo-window-'+mode,{log});
    console.log('SOLO-WINDOW',mode,JSON.stringify(log));
    await page.context().close();
    mark(mode+' page closed');
  }
},{road:true,solo:true});
console.log('SOLO-WINDOW-WEB ALL OK');
