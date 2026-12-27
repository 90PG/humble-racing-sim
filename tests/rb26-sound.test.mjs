import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const audio=JSON.parse(read('src/audio/revforge-banks.json'));
const decode=new Function('REVFORGE_AUDIO',read('src/js/presentation/audio/473-engine-lab-audio.js')+
  '\nreturn revforgeBuffers;')(audio);
const ctx={
  createBuffer(channels,length,sampleRate){
    const samples=new Float32Array(length);
    return {sampleRate,getChannelData:()=>samples};
  }
};

function amplitude({closed,rpm},order){
  const samples=closed.getChannelData(0);
  const step=2*Math.PI*order*rpm/(60*closed.sampleRate);
  let x=0,y=0;
  for(let i=0;i<samples.length;i++){
    x+=samples[i]*Math.cos(step*i);
    y+=samples[i]*Math.sin(step*i);
  }
  return Math.hypot(x,y)/samples.length;
}

test('RB26 exhaust groups retain the six-cylinder firing tone at 4100 and 5600 rpm under load',()=>{
  for(const [car,generation] of [['r32','R32'],['sport95','R33'],['r34','R34']]){
    const engine=audio.vehicles[car];
    assert.equal(engine,'RB26DETT-'+generation);
    const clips=decode(ctx,engine);
    for(const rpm of [4100,5600]){
      const clip=clips.find(c=>c.rpm===rpm&&c.load===1);
      const label=generation+' at '+rpm+' rpm';
      assert.ok(clip,label);
      // Three events per revolution across both groups, 1.5 in either group.
      assert.ok(amplitude(clip,3)>amplitude(clip,1.5),label);
    }
  }
});

test('R33 retains its mean exhaust path with the 45 mm effective difference',()=>{
  const profile=JSON.parse(read('tools/ek9-sound-lab/profiles/engines-detail/RB26DETT-R33.json'));
  const [a,b]=profile.referencePipeM;
  assert.ok(Math.abs((a+b)/2-3.98)<1e-6);
  assert.ok(Math.abs(b-a-.045)<1e-6);
});
