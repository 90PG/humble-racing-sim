import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {clamp,lerp} from '../src/js/simulation/math.mjs';
import {vehicles} from '../src/js/simulation/vehicle-dynamics/vehicle-records.mjs';

const read=file=>readFileSync(new URL('../src/'+file,import.meta.url),'utf8');
const audio=JSON.parse(read('audio/revforge-banks.json'));
const specs={f56:vehicles.f56.spec,f60jcw:vehicles.f60jcw.spec};
const {revforgeBuffers,createRevforgeVoice}=new Function('REVFORGE_AUDIO','CAR_SPECS','clamp','lerp',
  read('js/presentation/audio/473-engine-lab-audio.js')+'\nreturn {revforgeBuffers,createRevforgeVoice};'
)(audio,specs,clamp,lerp);

function createBuffer(channels,length,sampleRate){
  const data=new Float32Array(length);
  return {length,sampleRate,getChannelData:()=>data};
}
const clips=revforgeBuffers({createBuffer},audio.vehicles.f56);

// Project at exact multiples of the B48's two firings per crank revolution.
function harmonic({closed,rpm},n){
  const samples=closed.getChannelData(0),step=2*Math.PI*n*rpm/(30*closed.sampleRate);
  let x=0,y=0;
  for(let i=0;i<samples.length;i++){
    x+=samples[i]*Math.cos(i*step);
    y+=samples[i]*Math.sin(i*step);
  }
  return {level:Math.hypot(x,y)/samples.length,phase:Math.atan2(y,x)};
}

test('F56 loops preserve whole four-stroke cycles and blend without firing pulse cancellation',()=>{
  assert.equal(audio.vehicles.f56,'B48-CooperS');
  assert.notEqual(audio.vehicles.f60jcw,audio.vehicles.f56);
  const rpms=[...new Set(clips.map(c=>c.rpm))];
  assert.equal(rpms.length,12);
  assert.equal(rpms[0],specs.f56.idleRpm);
  assert.equal(rpms.at(-1),specs.f56.redline);
  let previousPhases=[];
  for(const rpm of rpms){
    const row=clips.filter(c=>c.rpm===rpm);
    assert.deepEqual(row.map(c=>c.load),[.15,.5,1]);
    const phases=[];
    for(const clip of row){
      const {closed,load}=clip;
      const label=rpm+' rpm at load '+load;
      assert.equal(closed.length*rpm%(120*closed.sampleRate),0,label);
      assert.ok(closed.getChannelData(0).every(x=>Math.abs(x)<1),label);
      const {level,phase}=harmonic(clip,1);
      assert.ok(level>.001,label);
      // Any two corners of an adjacent pair of rows may sound together.
      for(const other of [...previousPhases,...phases])assert.ok(Math.cos(phase-other)>.8,label);
      phases.push(phase);
    }
    previousPhases=phases;
  }
});

test('F56 idle emphasizes the firing pulse and loaded exhaust retains its upper harmonics',()=>{
  const ratio=(rpm,load,n)=>{
    const clip=clips.find(c=>c.rpm===rpm&&c.load===load);
    return harmonic(clip,n).level/harmonic(clip,1).level;
  };
  assert.ok(ratio(specs.f56.idleRpm,.15,2)<.6);
  assert.ok(ratio(2500,1,3)>.7);
  for(const rpm of [4500,5000]){
    assert.ok(ratio(rpm,1,2)>.25);
    assert.ok(ratio(rpm,1,3)>.12);
    assert.ok(ratio(rpm,1,2)>ratio(rpm,.15,2));
  }
});

test('F56 uses synchronous linear blends while the unaligned JCW bank retains equal power',()=>{
  function checkBlends(type,weight){
    const sources=[];
    const param=()=>({setTargetAtTime(value){this.value=value}});
    function connect(output){this.output=output;return output}
    const ctx={currentTime:1,createBuffer,
      createGain:()=>({gain:param(),connect}),
      createBufferSource(){
        const source={playbackRate:param(),connect,start(at){this.at=at}};
        sources.push(source);
        return source;
      }
    };
    const grid=revforgeBuffers(ctx,audio.vehicles[type]);
    const points=[...new Set(grid.map(c=>c.rpm))];
    const voice=createRevforgeVoice(ctx,{},type);
    if(type==='f56')assert.ok(sources[0].at>ctx.currentTime);
    for(let i=1;i<points.length;i++){
      const rpm=(points[i-1]+points[i])/2;
      voice.update(rpm,.75);
      const gains=sources.map(s=>s.output.gain.value).filter(value=>value>0);
      assert.deepEqual(gains,Array(4).fill(weight),type+' at '+rpm+' rpm');
      for(const source of sources){
        assert.equal(source.at,sources[0].at);
        const clip=grid.find(c=>c.closed===source.buffer);
        assert.equal(source.playbackRate.value,rpm/clip.rpm);
      }
    }
  }
  checkBlends('f56',.25);
  checkBlends('f60jcw',.5);
});
