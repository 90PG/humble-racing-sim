import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const engine='4G63T-CP9A';
const read=file=>readFileSync(new URL('../'+file,import.meta.url));
const json=file=>JSON.parse(read(file));
const lab='tools/ek9-sound-lab/';
const audio=json('src/audio/revforge-banks.json');
const grid=[900,2500,3900,5300,6450,7450].flatMap(rpm=>[.15,.5,1].map(load=>[rpm,load]));

test('CP9A GSR keeps the single twin-scroll 4G63 geometry and complete Revforge A/B banks',()=>{
  const p=json(lab+'profiles/engines-detail/'+engine+'.json');
  assert.deepEqual([p.displacementCc,p.boreMm,p.compressionRatio],[1997,85,8.8]);
  assert.deepEqual(p.referenceFiringOrder,[1,3,4,2]);
  assert.equal(p.turboLayout,'single');
  assert.equal(p.referenceTwinScroll,true);
  assert.deepEqual(p.referenceTurboGeometry.slice(0,2),[68,56]);
  assert.deepEqual(p.referenceCamGeometry,[9.5,10,9.5,10,30.7,34.2,2,2]);
  for(const variant of ['oem','detail']){
    const dir=lab+'generated/engines-'+variant+'/'+engine+'/';
    const bank=json(dir+'bank.json');
    assert.equal(bank.engine,engine);
    assert.deepEqual(bank.clips.map(c=>[c.rpm,c.load]),grid);
    for(const {stems5:{file,frames}} of bank.clips){
      const data=read(dir+file);
      assert.equal(data.length,5*frames*2,file);
      for(let stem=0;stem<5;stem++){
        const pcm=data.subarray(stem*frames*2,(stem+1)*frames*2);
        assert.ok(pcm.some(byte=>byte!==0),file+' silent stem '+stem);
      }
    }
  }
});

test('Evo V and VI share one distinct bank with two firing pulses per revolution under load',()=>{
  assert.equal(audio.vehicles.evo5,engine);
  assert.equal(audio.vehicles.evo6,engine);
  assert.notEqual(audio.vehicles.evo3,engine);
  const decode=new Function('REVFORGE_AUDIO',read('src/js/presentation/audio/473-engine-lab-audio.js')+
    '\nreturn revforgeBuffers;')(audio);
  const clips=decode({createBuffer(channels,length,sampleRate){
    const samples=new Float32Array(length);
    return {sampleRate,getChannelData:()=>samples};
  }},engine);
  assert.deepEqual(clips.map(c=>[c.rpm,c.load]),grid);
  for(const {closed,rpm,load} of clips){
    const samples=closed.getChannelData(0);
    assert.ok(samples.every(x=>Math.abs(x)<1)&&samples.some(x=>Math.abs(x)>.001));
    if(rpm===900||load!==1)continue;
    // Compare the inline-four firing order to a single pulse per revolution.
    const amplitude=order=>{
      const step=2*Math.PI*order*rpm/(60*closed.sampleRate);
      let x=0,y=0;
      for(let i=0;i<samples.length;i++){
        x+=samples[i]*Math.cos(i*step);
        y+=samples[i]*Math.sin(i*step);
      }
      return Math.hypot(x,y)/samples.length;
    };
    assert.ok(amplitude(2)>amplitude(1),rpm+' rpm');
  }
});
