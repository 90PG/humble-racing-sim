// node tests/fixtures/replay-queue.mjs <pressure.json> [vehicle ID]
// Use the recorded neighbourhood with stationary human obstacles. Re-run
// the browser separately for changes of window, inputs and new arrivals.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {advanceTraffic} from '../../src/js/world/road-network/traffic-control.mjs';
import {trafficSameLevel} from '../../src/js/world/road-network/traffic-route.mjs';
import {footprintContact} from '../../src/js/simulation/collision-system/car-pair.mjs';
import {restoreTrafficScene} from './traffic-scene.mjs';

export function replayQueue({scene,ids},reverse=false){
  assert.ok(scene,'Missing full traffic scene');
  const {cars,players,track,tick}=restoreTrafficScene(scene);
  const watched=cars.filter(c=>ids.includes(c.id));
  assert.ok(watched.length&&watched.length===ids.length,'Missing queue members');
  const active=reverse?cars.slice().reverse():cars.slice();
  const start=new Map(cars.map(c=>[c,c.at])),crossings=new Set();
  const arrived=c=>c.path.length-c.at<.4;
  const clear=c=>arrived(c)||c.at-start.get(c)>12;
  let steps=0;
  while(steps<3600&&!watched.every(clear)){
    steps++;
    advanceTraffic(active,players,track,(tick+steps)/60,1/60,e=>{
      // Routes may cross the same node again after circling the block.
      const car=active.find(c=>c.id===e.id);
      const node=car.path.nodes.findLast(n=>n.id===e.node&&n.at<=car.at);
      const key=[e.id,e.node,node.at].join('/');
      assert.ok(!crossings.has(key),'Repeated crossing '+key);
      crossings.add(key);
    });
    const others=active.concat(players);
    for(const [i,c] of active.entries())for(let j=i+1;j<others.length;j++){
      const b=others[j];
      if(trafficSameLevel(c,b,1.65))assert.ok(!footprintContact(c,b),'Contact '+c.id+'/'+b.id+' at '+(tick+steps));
    }
    for(let i=active.length-1;i>=0;i--)if(arrived(active[i]))active.splice(i,1);
  }
  return {tick,reverse,steps,cleared:watched.every(clear),crossings:crossings.size,
    movements:watched.map(c=>({id:c.id,metres:c.at-start.get(c),arrived:arrived(c)}))};
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const run=JSON.parse(readFileSync(process.argv[2],'utf8'));
  const captures=run.trace.flatMap(t=>t.rows[0].cycles||[])
    .filter(c=>!process.argv[3]||c.ids.includes(Number(process.argv[3])));
  assert.ok(captures.length,'No matching queue captures');
  for(const capture of captures)for(const reverse of [false,true]){
    const result=replayQueue(capture,reverse);
    console.log(JSON.stringify(result));
    if(!result.cleared)process.exitCode=1;
  }
}
