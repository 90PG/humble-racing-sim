import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {vehicles} from '../src/js/simulation/vehicle-dynamics/vehicle-records.mjs';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const audio=JSON.parse(read('src/audio/revforge-banks.json'));
const {decode,mode}=new Function('REVFORGE_AUDIO','CAR_SPECS',
  read('src/js/presentation/audio/473-engine-lab-audio.js')+
  '\nreturn {decode:revforgeBuffers,mode:engineAudioMode};')(audio,vehicles);
const ctx={createBuffer(channels,length,sampleRate){
  const samples=new Float32Array(length);
  return {sampleRate,getChannelData:()=>samples};
}};

for(const [id,engine,aspiration,peak] of [
  ['zc32s','M16A-ZC32S','natural',6900],['zc33s','K14C','turbo',5500]
]){
  test(id+' uses its own front-drive Revforge profile at idle, part load and full load',()=>{
    const car=vehicles[id];
    const profile=JSON.parse(read('tools/ek9-sound-lab/profiles/engines-detail/'+engine+'.json'));
    assert.equal(mode(id),'revforge');
    assert.equal(audio.vehicles[id],engine);
    assert.equal(profile.drive,'front');
    assert.equal(profile.aspiration,aspiration);
    assert.equal(profile.valveTiming,'phased');
    if(aspiration==='turbo')assert.equal(profile.fuelSystem,'direct');
    assert.equal(profile.displacementCc,car.engineLab.litres*1000);
    assert.equal(profile.massKg,car.spec.mass);
    assert.deepEqual(profile.referenceFiringDegrees,car.sound.banks[0][0]);
    const clips=decode(ctx,engine),rpms=[...new Set(clips.map(c=>c.rpm))];
    assert.equal(rpms[0],car.spec.idleRpm);
    assert.ok(rpms.at(-1)>=peak);
    for(const rpm of rpms){
      const row=clips.filter(c=>c.rpm===rpm);
      assert.deepEqual(row.map(c=>c.load),[.15,.5,1]);
      for(const {closed} of row){
        const samples=closed.getChannelData(0);
        assert.ok(samples.some(x=>Math.abs(x)>.001)&&samples.every(x=>Math.abs(x)<1),engine+' at '+rpm);
      }
      assert.notDeepEqual(row[0].closed.getChannelData(0),row[2].closed.getChannelData(0));
    }
    const full=key=>audio.engines[audio.vehicles[key]].clips.at(-1)[2];
    assert.notEqual(full(id),full('zc31s'));
  });
}
