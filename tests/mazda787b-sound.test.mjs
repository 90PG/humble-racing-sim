import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// Measure a shaft order at its exact frequency, including fractional Hz.
function amplitude(buffer,rpm,order){
  const samples=buffer.getChannelData(0);
  const step=2*Math.PI*order*rpm/(60*buffer.sampleRate);
  let x=0,y=0;
  for(let i=0;i<samples.length;i++){
    x+=samples[i]*Math.cos(i*step);
    y+=samples[i]*Math.sin(i*step);
  }
  return Math.hypot(x,y)/samples.length;
}

test('the shipped 787B bank plays four firing pulses per revolution at every load',()=>{
  const read=file=>readFileSync(new URL('../src/'+file,import.meta.url),'utf8');
  const audio=JSON.parse(read('audio/revforge-banks.json'));
  assert.equal(audio.vehicles['787b'],'R26B');
  const decode=new Function('REVFORGE_AUDIO',read('js/presentation/audio/473-engine-lab-audio.js')+
    '\nreturn revforgeBuffers;')(audio);
  const clips=decode({
    createBuffer(channels,length,sampleRate){
      const data=new Float32Array(length);
      return {sampleRate,getChannelData:()=>data};
    }
  },audio.vehicles['787b']);
  assert.equal(new Set(clips.map(c=>c.rpm)).size,10);
  assert.equal(new Set(clips.map(c=>c.load)).size,3);
  assert.equal(new Set(clips.map(c=>c.rpm+'/'+c.load)).size,30);
  for(const {rpm,load,closed} of clips){
    // The four-rotor firing order should dominate the two-rotor frequency.
    assert.ok(amplitude(closed,rpm,4)>amplitude(closed,rpm,2),rpm+' rpm at load '+load);
  }
});
