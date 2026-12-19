import {roomPages,report} from './fixtures/room-pages.mjs';
import {openDriver,roadStart,drive,onAll} from './fixtures/road-room.mjs';
import assert from 'node:assert/strict';

await roomPages(async({open})=>{
  const pages=await Promise.all(['G','D'].map(id=>openDriver(open,id)));
  const [h,b]=pages;
  await roadStart(pages,null,{meeting:'lambton',traffic:'off'});
  await b.waitForFunction(()=>game.roadWorld.lastTick>=0);
  const start=await onAll(pages,drive,{steps:2});
  report('meeting',start);
  for(const row of start){
    assert.equal(row.windows.count,1);
    const [one,two]=row.players;
    assert.ok(Math.hypot(one.x-two.x,one.z-two.z)>7);
    for(const p of row.players)assert.ok(Math.hypot(p.x-165275,p.z+22536)<100);
  }
  const view=await onAll(pages,()=>{
    game.race.update=window.runRoadStep;
    const w=game.roadWorld,c=game.car,p=c.position;
    return {road:game.track.roads[game.track.roadOf[c.trackIndex]].label,
      dy:Math.abs(p.y-contactHeight(p.x,p.z,c.trackIndex,c.refY)),
      other:w.players.find(o=>!o.local).car.root.visible};
  });
  report('view',view);
  for(const v of view){
    assert.equal(v.road,'Lambton Quay');
    assert.ok(v.dy<.35);
    assert.equal(v.other,true);
  }
  await h.evaluate(()=>game.race.pause());
  const tick=await h.evaluate(()=>game.roadWorld.clock.tick);
  await b.waitForFunction(t=>game.roadWorld.lastTick>t+30,tick,{timeout:60000});
  assert.equal(await b.evaluate(()=>net.hostPaused),false);
  await h.evaluate(()=>game.race.resume());
  await b.evaluate(()=>netLeave());
  await h.evaluate(()=>netLeave());
  assert.deepEqual(await onAll(pages,()=>!!game.roadWorld||!!game.traffic),[false,false]);
  console.log('Natural frame loop with personal map',view);
},{road:true});
