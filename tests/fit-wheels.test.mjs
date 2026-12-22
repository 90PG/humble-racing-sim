import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GameContext} from '../src/js/application/runtime.mjs';
import {resolveSettings,settingsForSave} from '../src/js/application/settings.mjs';
import {bindThree} from '../src/js/presentation/three-renderer/three-context.mjs';
import {wheelGeometry} from '../src/js/presentation/three-renderer/car-wheels.mjs';

const three=readFileSync(new URL('../src/vendor/three.js',import.meta.url),'utf8');
const T=new Function('window',three+';return window.THREE')({});
bindThree(T);

// Count real openings and bare machined faces, including a spoke crossing zero.
// The local +Y axis points out of the rim. Ignore the separate brake mesh.
function scan(rim,radius){
  const mesh=new T.Mesh(rim),ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
  const ring=Array.from({length:360},(_,i)=>{
    const angle=(i+.5)*Math.PI/180;
    ray.ray.origin.set(radius*Math.cos(angle),.2,-radius*Math.sin(angle));
    const hit=ray.intersectObject(mesh,false)[0];
    if(!hit)return 0;
    const {a,b,c}=hit.face;
    return [a,b,c].every(k=>rim.attributes.color.getW(k)===0)?2:1;
  });
  const runs=hits=>hits.filter((hit,i)=>hit&&!hits.at(i-1)).length;
  return [runs(ring),runs(ring.map(v=>v===2))];
}

for(const [id,trim,size,spokes,cut] of [
  ['fit01','1.5S','185/55 R15',10,0],
  ['fit08','RS','185/55 R16',10,0],
  ['fit14','RS','185/55 R16',15,10],
  ['fit20','RS','185/55 R16',10,10]
]){
  test(id+' starts with its own sport alloy and matching factory tyres',()=>{
    const sim=new GameContext().simulation,sp=sim.CAR_SPECS[id];
    sim.applySpec(id);
    assert.ok(sp.wheelFit.stock);
    const face=sim.wheelFace(sp,0),design=sim.rimDesigns[face];
    assert.equal(design.oemName,trim);
    assert.equal(design.lugs,4);
    assert.equal(design.pcd,.1);
    for(const [i,w] of sp.wheelFit.axles.entries()){
      assert.equal(w.size,size);
      assert.equal(w.j,6);
      assert.equal(sim.tyreWidthMm(id,i?'R':'F'),185);
      assert.ok(Math.abs(w.rolling-w.radius)<.0001);
    }
    const front=sp.wheelFit.axles[0],radius=front.rimRadius+design.flangeHeight;
    const {rim}=wheelGeometry(front,face,sp,0);
    assert.deepEqual(scan(rim,radius*.74),[spokes,cut]);
    if(id==='fit01'){
      assert.deepEqual(sp.axleTracks,[1.44,1.43]);
      assert.equal(sp.wheelFit.axles[1].discRadius*2000,239);
      assert.equal(scan(rim,radius*.915)[1],10,'recess on each spoke tip');
    }
    if(id==='fit08')assert.equal(scan(rim,radius*.915)[1],0);
  });
}

for(const [id,trim,size,j,spokes] of [
  ['fit01','1.5W','175/65 R14',5.5,5],
  ['fit20','HOME','185/60 R15',6,10]
]){
  test(id+' original smaller package can be selected, saved and reset independently of the face',()=>{
    const game=new GameContext(),sim=game.simulation,sp=sim.CAR_SPECS[id],s=game.settings.setup[id];
    sim.applySpec(id);
    const original=structuredClone(sp.wheelFit);
    s.rimStyle=25;
    sim.applySpec(id);
    assert.deepEqual(sp.wheelFit,original);
    const smaller=sim.wheelChange(sp,s,'rimStep',-1);
    s.setIdx=sim.wheelSets(sp,false).indexOf(smaller);
    sim.applySpec(id);
    assert.equal(s.setIdx,1);
    assert.equal(s.rimStep,-1);
    const saved=settingsForSave(resolveSettings({fitWheelsV2:true,setup:{[id]:s}}));
    assert.deepEqual(resolveSettings(JSON.parse(JSON.stringify(saved))).setup[id],s);
    const face=sim.wheelFace(sp,s.rimStyle),design=sim.rimDesigns[face];
    assert.equal(design.oemName,trim);
    for(const w of sp.wheelFit.axles){
      assert.equal(w.size,size);
      assert.equal(w.j,j);
    }
    const front=sp.wheelFit.axles[0],{rim}=wheelGeometry(front,face,sp,0);
    assert.deepEqual(scan(rim,(front.rimRadius+design.flangeHeight)*.74),[spokes,0]);
    assert.equal(scan(rim,.05)[1],id==='fit01'?4:0,'exposed nuts at 4×100 or fully covered');
    s.rimStyle=s.setIdx=0;
    sim.applySpec(id);
    assert.deepEqual(sp.wheelFit,original);
  });
}

test('old Fit wheel packages migrate once, including legacy axle pairs and free width tuning',()=>{
  const sim=new GameContext().simulation;
  for(const [id,rows] of Object.entries({
    // Order in the former catalogue. The first entry is an untouched stock car.
    fit01:[[0,0,0,0],[0,1,1,2],[1,1,1,0],[1,2,2,3],[0,0,1,5],[0,1,0,6],[1,1,2,4],[1,2,1,7]],
    fit20:[[0,0,0,0],[0,-1,-1,2],[0,1,1,3],[1,0,0,0],[0,0,-1,6],[0,0,1,1],[0,-1,0,7],[0,1,0,1]]
  })){
    const sets=sim.wheelSets(sim.CAR_SPECS[id],false);
    for(const [setIdx,[rimStep,wF,wR,target]] of rows.entries()){
      for(const setup of [{setIdx,rimStep},{rimStep,wF,wR}]){
        const saved=resolveSettings({setup:{[id]:setup}}),s=saved.setup[id];
        assert.equal(s.setIdx,target,id+' '+setIdx);
        assert.equal(s.rimStep,sets[target].rimStep);
        assert.deepEqual(resolveSettings(settingsForSave(saved)).setup[id],s);
        if(setIdx){
          const [front,rear]=sets[target].axles,base=id==='fit01'?175:185;
          assert.equal(front.mm+10*s.wF,base+10*wF);
          assert.equal(rear.mm+10*s.wR,base+10*wR);
        }
      }
    }
    const tuned=resolveSettings({setup:{[id]:{setIdx:0,wF:2,wR:-1,rimStyle:25,rimR:6}}}).setup[id];
    assert.deepEqual([tuned.setIdx,tuned.rimStep,tuned.wF,tuned.wR,tuned.rimStyle,tuned.rimR],[1,-1,2,-1,25,6]);
  }
});
