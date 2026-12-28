import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {vehicles} from '../src/js/simulation/vehicle-dynamics/vehicle-records.mjs';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const audio=JSON.parse(read('src/audio/revforge-banks.json'));
const groups={
  N53B30U0:['e91325i','e92325i','e93325i'],
  N53B30O0:['e91330i','e92330i','e93330i'],
  S65B40:['e90m3','e92m3','e93m3']
};

test('E9x engine variants share the correct bank and use the profile firing angles',()=>{
  for(const [engine,ids] of Object.entries({...groups,
    N54B30:['e90','e91335i','e92335i','e93335i'],'M57D30TU2-TOP':['e92335d']})){
    assert.ok(audio.engines[engine]);
    for(const id of ids)assert.equal(audio.vehicles[id],engine,id);
    if(!groups[engine])continue;
    const profile=JSON.parse(read('tools/ek9-sound-lab/profiles/engines-detail/'+engine+'.json'));
    const banks=[[],[]];
    profile.referenceFiringOrder.forEach((cylinder,i)=>{
      banks[profile.referenceExhaustGroups[cylinder-1]].push(profile.referenceFiringDegrees[i]);
    });
    if(engine==='S65B40')assert.deepEqual(banks,[[0,180,450,630],[90,270,360,540]]);
    for(const id of ids)assert.deepEqual(vehicles[id].sound.banks.map(([angles])=>angles),banks,id);
  }
});

test('E9x N53 and S65 recordings play at all three loads from idle through peak power',()=>{
  const decode=new Function('REVFORGE_AUDIO',read('src/js/presentation/audio/473-engine-lab-audio.js')+
    '\nreturn revforgeBuffers;')(audio);
  const ctx={createBuffer(channels,length,sampleRate){
    const samples=new Float32Array(length);
    return {sampleRate,getChannelData:()=>samples};
  }};
  for(const [engine,[id]] of Object.entries(groups)){
    const clips=decode(ctx,engine),rpms=[...new Set(clips.map(c=>c.rpm))];
    assert.equal(rpms[0],vehicles[id].spec.idleRpm,engine);
    if(engine==='N53B30O0'){
      // Sample either side of each DISA change so both blends stay local.
      for(const [before,after] of [[3550,4200],[4850,5500]]){
        assert.equal(rpms[rpms.indexOf(before)+1],after);
      }
    }
    assert.ok(rpms.at(-1)>=(engine==='S65B40'?8300:6700),engine);
    for(const rpm of rpms){
      const row=clips.filter(c=>c.rpm===rpm);
      assert.deepEqual(row.map(c=>c.load),[.15,.5,1]);
      for(const {closed} of row){
        const samples=closed.getChannelData(0);
        assert.ok(samples.some(x=>Math.abs(x)>.001)&&samples.every(x=>Math.abs(x)<1),engine+' at '+rpm);
      }
    }
  }
  const full=engine=>audio.engines[engine].clips.at(-1)[2];
  assert.ok(full('N53B30U0')!==full('N53B30O0'),'distinct N53 intake profiles');
});
