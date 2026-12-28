import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=file=>readFileSync(new URL('../src/'+file,import.meta.url),'utf8');
const T=new Function('window',read('vendor/three.js')+';return window.THREE')({});
const build=new Function('T','asset',read('js/world/170-props-kit.js')+'\n'+
  read('js/world/062-wellington-landmarks.js')+';return brooklynLookout')(T,(_,make)=>make());

test('Brooklyn parking and lookout follow the grade and recess only their footprints',()=>{
  const root=new T.Group(),lotBeds=[];
  const yardSurface=(x,z)=>374+.021*(x-162642)-.015*(z+19225);
  build({root,lotBeds,yardSurface,toWorld:()=>({x:162642,z:-19225})});
  root.updateMatrixWorld(true);
  const site=root.children[0],yard=site.children[0],[bed]=lotBeds;
  for(const [u,v] of [[-143,29],[-121,27],[-65,49],[-41,21],[-24,12],[-12,5],[0,0]]){
    const {x,z}=site.localToWorld(new T.Vector3(u,0,v));
    const hit=new T.Raycaster(new T.Vector3(x,400,z),new T.Vector3(0,-1,0)).intersectObject(yard,false)[0];
    assert.ok(hit&&Math.abs(hit.point.y-yardSurface(x,z))<.035,String([u,v]));
    assert.ok(bed.clearTree(x,z)&&bed.clearLamp(x,z));
    const raw=new Float32Array([0,376,0,0,376,.1,.1,376,0]);
    const cut=bed(x,z,.1,raw,[0,1,2]);
    assert.ok(cut[1]<hit.point.y-.02);
    assert.equal(raw[1],376);
  }
  const {x,z}=site.localToWorld(new T.Vector3(-93,4,0));
  assert.equal(bed.clearTree(x,z),false);
  assert.equal(new T.Raycaster(new T.Vector3(x,400,z),new T.Vector3(0,-1,0)).intersectObject(yard,true).length,0);
});

test('summit paving preserves trail contact and leaves adjacent tracks alone',()=>{
  const root=new T.Group(),lotBeds=[];
  const park={nearest:()=>null,height:(x,z,base)=>Math.abs(x-162601)<4?374.2:base};
  build({root,lotBeds,park,toWorld:()=>({x:162642,z:-19225}),yardSurface:()=>374});
  assert.ok(Math.abs(root.children[0].yardGrade(-41,21)-.212)<.001);
  const soil={pos:[41,374.2,156,41,374.2,156,9,374,140],color:Array(9).fill(.1),
    routes:[{id:'1217.0',start:0,count:2},{id:'919.0',start:2,count:1}],index:[0,2,1]};
  const before=soil.pos.slice();
  lotBeds[0].finishTrail({x0:162560,z0:-19360,soil});
  assert.deepEqual(soil.pos,before);
  assert.ok(soil.color[0]>.5);
  assert.deepEqual(soil.color.slice(3),Array(6).fill(.1));
});
