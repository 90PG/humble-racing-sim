import assert from 'node:assert/strict';
import {launchRoadBrowser,openRoadPage} from './fixtures/road-page.mjs';
import {report} from './fixtures/room-pages.mjs';
const browser=await launchRoadBrowser();
try{
  const page=await openRoadPage(browser,'D');
  const result=await page.evaluate(async()=>{
    game.race.pause();
    const windows=NATIONS.nz.createRoadWindows();
    const x=176370.3395,z=-29774.9299;
    await windows.update([{seat:2,x,z}]);
    const track=windows.get(2),y=track.samples[track.nearest(x,z).index].p.y;
    const player={seat:2,spec:CAR_SPECS.c6z06,position:{x,y,z},yaw:Math.PI,speed:0};
    const trials=[];
    for(let trial=0;trial<10;trial++){
    const flow=roomTraffic({role:'host',round:1,seed:4172907234,windows});
    await flow.addressesLoaded;
    const initial={...player.position},candidates=[];
    const changes=[],seen=new Map(),blocked=new Set();
    for(let i=1;i<=7200;i++){
      if(i===6001)player.position.x+=60;
      flow.tickPlayers(1/60,i/60,[player],'busy',{hour:12,serviceHour:12+i/216000});
      for(const c of flow.cars){
        if(!trial&&i>600&&i<3000){
          const n=c.path.nodes.find(n=>n.at>c.at+40&&n.at<c.at+110);
          const q=n&&c.path.points.find(q=>q.at>n.at+12);
          if(q&&Math.hypot(q.x-x,q.z-z)<180&&!c.busLine&&!c.trailer&&!c.trip.partial&&
            !candidates.some(p=>Math.hypot(p.x-q.x,p.z-q.z)<15))candidates.push({x:q.x,y:q.y,z:q.z});
        }
        if(c.leaderId===-3&&c.speed<.1)blocked.add(c.id);
        const old=seen.get(c.id);
        if(old&&old.trip!==c.trip)changes.push({tick:i,id:c.id,road:c.edge.road.label,
          destination:c.destination,previous:old.destination,step:Math.hypot(c.x-old.x,c.z-old.z)});
        seen.set(c.id,{trip:c.trip,destination:c.destination,x:c.x,z:c.z});
      }
    }
    const data={trial,candidates,...initial,blocked:[...blocked],changes,seen:seen.size};
    flow.dispose();trials.push(data);
    if(changes.length||!trials[0].candidates[trial])break;
    player.position={...trials[0].candidates[trial]};
    }
    windows.clear();return trials;
  });
  report('parked',result);
  console.log(result);
  assert.ok(result.some(t=>t.changes.length));
  assert.ok(result.flatMap(t=>t.changes).every(r=>r.tick<6001&&r.previous===r.destination&&r.step<1));
}finally{await browser.close()}
