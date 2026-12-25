import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GameContext,CAR_SHAPES,CAR_ORDER} from '../src/js/application/runtime.mjs';
import {bindThree} from '../src/js/presentation/three-renderer/three-context.mjs';
import {createCarObject} from '../src/js/presentation/three-renderer/car-object.mjs';
import {crvLowMesh} from '../src/js/simulation/vehicle-dynamics/crv-low-mesh.mjs';

const three=readFileSync(new URL('../src/vendor/three.js',import.meta.url),'utf8');
const T=new Function('window',three+';return window.THREE')({});
bindThree(T);

function buildCar(settings=gameSettings()){
  const game=new GameContext();
  Object.assign(game.settings,settings);
  game.scene=new T.Scene();
  const {CAR_SPECS,resetPowertrain,applySpec}=game.simulation;
  applySpec('crv');
  const {makeCar}=createCarObject({
    game,settings:game.settings,CAR_ORDER,CAR_SPECS,resetPowertrain,
    carColorOf:(id,part)=>part==='rim'?CAR_SHAPES[id].rimColor:CAR_SPECS[id].paintColor,
    contactShadow:()=>new T.Texture(),
  });
  return {game,makeCar};
}
function gameSettings(){return new GameContext().settings;}

function countMeshTris(group){
  let tris=0;
  group.traverse(o=>{
    if(!o.isMesh||!o.geometry?.attributes?.position)return;
    const count=o.geometry.index?o.geometry.index.count:o.geometry.attributes.position.count;
    tris+=count/3;
  });
  return tris;
}

test('two-tier design standard section and rules are present',()=>{
  const doc=readFileSync(new URL('../reference/车辆设计规范.md',import.meta.url),'utf8');
  assert.match(doc,/## 两级车身建模（高档 \/ 低档）/);
  assert.match(doc,/顺滑而有棱角/);
  assert.match(doc,/严格 `< 50` 个三角面/);
  assert.match(doc,/轮系必须基于真实尺寸/);
  assert.match(doc,/setBodyTier/);
});

test('CR-V low tier has under 50 assembled body triangles and shares official real-size wheels',()=>{
  const {makeCar}=buildCar();
  const car=makeCar('crv',false),m=car.models.crv;
  assert.ok(m.lowShell,'CR-V must provide a low-tier body shell');

  const exportedLowTris=Object.entries(crvLowMesh)
    .filter(([k])=>k!=='xyz')
    .reduce((sum,[,idx])=>sum+idx.length/3,0);
  const assembledLowTris=countMeshTris(m.lowShell);
  assert.ok(assembledLowTris<50,'low shell assembled triangles '+assembledLowTris+' >= 50');
  assert.equal(assembledLowTris,exportedLowTris,'low shell must not hide extra child triangles outside lowMesh');

  const exportHighTris=countMeshTris(m.shell);
  assert.ok(exportHighTris>50&&exportHighTris<1000,'high tier body tris '+exportHighTris);

  assert.ok(m.wheels.length===4);
  const xs=m.wheels.map(w=>w.pivot.position.x),zs=m.wheels.map(w=>w.pivot.position.z),ys=m.wheels.map(w=>w.pivot.position.y);
  assert.ok(Math.abs(Math.max(...xs)-Math.min(...xs)-1.565)<1e-9,'track 1565 mm');
  assert.ok(Math.abs(Math.max(...zs)-Math.min(...zs)-2.62)<1e-9,'wheelbase 2620 mm');
  for(const y of ys)assert.ok(Math.abs(y-0.36215)<1e-9,'tyre centre height 362.15 mm');

});

test('CR-V tier switching, setType persistence and initial appearance tier work end-to-end',()=>{
  const {game,makeCar}=buildCar();
  const car=makeCar('crv',false),m=car.models.crv;
  assert.equal(m.bodyTier,'high');
  assert.equal(m.shell.visible,true);
  assert.equal(m.lowShell.visible,false);

  assert.equal(car.setBodyTier('crv','low'),true);
  assert.equal(m.shell.visible,false);
  assert.equal(m.lowShell.visible,true);
  assert.equal(m.wheelsGroup.visible,true);
  assert.equal(car.activeShell(m),m.lowShell);
  assert.ok(car.headlamps?.head,'low tier headlamps handle updated');
  const lowHead=car.activeShell(m).children.find(n=>n.material===car.headlamps.head);
  assert.ok(lowHead&&lowHead.geometry.attributes.position.count>0,'low tier head lamp mesh present');

  car.setType('fit20');
  assert.equal(m.lowShell.visible,false);
  assert.equal(m.shell.visible,false);
  assert.equal(car.models.fit20.shell.visible,true);
  car.setType('crv');
  assert.equal(m.lowShell.visible,true,'low tier choice persists across setType');
  assert.equal(m.shell.visible,false);

  assert.equal(car.setBodyTier('crv','high'),true);
  assert.equal(m.shell.visible,true);
  assert.equal(m.lowShell.visible,false);
  assert.equal(car.activeShell(m),m.shell);

  assert.equal(car.setBodyTier('fit20','low'),false,'cars without lowMesh reject low tier cleanly');

  const settings=new GameContext().settings;
  settings.appearance={crv:{bodyTier:'low'}};
  const built=buildCar(settings);
  const car2=built.makeCar('crv',false),m2=car2.models.crv;
  assert.equal(m2.bodyTier,'low');
  assert.equal(m2.lowShell.visible,true,'initial low tier from appearance settings visible');
  assert.equal(m2.shell.visible,false);
});

function pointTriDistSq(p,a,b,c){
  const sub=(u,v)=>[u[0]-v[0],u[1]-v[1],u[2]-v[2]];
  const dot=(u,v)=>u[0]*v[0]+u[1]*v[1]+u[2]*v[2];
  const ab=sub(b,a),ac=sub(c,a),ap=sub(p,a);
  const d1=dot(ab,ap),d2=dot(ac,ap);
  if(d1<=0&&d2<=0)return dot(ap,ap);
  const bp=sub(p,b),d3=dot(ab,bp),d4=dot(ac,bp);
  if(d3>=0&&d4<=d3)return dot(bp,bp);
  const vc=d1*d4-d3*d2;
  if(vc<=0&&d1>=0&&d3<=0){const v=d1/(d1-d3);const q=[a[0]+v*ab[0],a[1]+v*ab[1],a[2]+v*ab[2]];return dot(sub(p,q),sub(p,q));}
  const cp=sub(p,c),d5=dot(ab,cp),d6=dot(ac,cp);
  if(d6>=0&&d5<=d6)return dot(cp,cp);
  const vb=d5*d2-d1*d6;
  if(vb<=0&&d2>=0&&d6<=0){const w=d2/(d2-d6);const q=[a[0]+w*ac[0],a[1]+w*ac[1],a[2]+w*ac[2]];return dot(sub(p,q),sub(p,q));}
  const va=d3*d6-d5*d4;
  if(va<=0&&(d4-d3)>=0&&(d5-d6)>=0){const w=(d4-d3)/((d4-d3)+(d5-d6));const bc=sub(c,b);const q=[b[0]+w*bc[0],b[1]+w*bc[1],b[2]+w*bc[2]];return dot(sub(p,q),sub(p,q));}
  const n=[ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]];
  const nn=dot(n,n)||1e-30;const t=dot(sub(p,a),n);
  return (t*t)/nn;
}

function minDistSqToTris(p,tris){
  let best=Infinity;
  for(const t of tris)best=Math.min(best,pointTriDistSq(p,t[0],t[1],t[2]));
  return best;
}

test('CR-V low tier exterior surface and lamp triangles are left-right mirror symmetric',()=>{
  const {makeCar}=buildCar();
  const car=makeCar('crv',false),m=car.models.crv;
  m.lowShell.updateMatrixWorld(true,true);
  const invGroup=new T.Matrix4().copy(m.lowShell.matrixWorld).invert();
  const tris=[];
  m.lowShell.traverse(o=>{
    if(!o.isMesh||!o.geometry?.attributes?.position)return;
    const pos=o.geometry.attributes.position,idx=o.geometry.index;
    const n=idx?idx.count:pos.count;
    const mat=new T.Matrix4().multiplyMatrices(invGroup,o.matrixWorld);
    const v=new T.Vector3();
    for(let i=0;i<n;i+=3){
      tris.push([0,1,2].map(k=>{v.fromBufferAttribute(pos,idx?idx.getX(i+k):i+k).applyMatrix4(mat);return [v.x,v.y,v.z];}));
    }
  });
  assert.ok(tris.length<50);
  const bary=[[1/3,1/3,1/3],[0.5,0.25,0.25],[0.25,0.5,0.25],[0.25,0.25,0.5],[0.6,0.2,0.2],[0.2,0.6,0.2],[0.2,0.2,0.6]];
  let maxSelf=0,maxMirror=0;
  for(const t of tris){
    for(const [w0,w1,w2] of bary){
      const p=[0,1,2].map(k=>w0*t[0][k]+w1*t[1][k]+w2*t[2][k]);
      const pm=[-p[0],p[1],p[2]];
      maxSelf=Math.max(maxSelf,Math.sqrt(minDistSqToTris(p,tris)));
      maxMirror=Math.max(maxMirror,Math.sqrt(minDistSqToTris(pm,tris)));
    }
  }
  assert.ok(maxSelf<1e-4,'low surface self coverage error (m) '+maxSelf);
  assert.ok(maxMirror<1e-4,'low surface left-right mirror error (m) '+maxMirror);

  // Exact triangle-level mirror for low-tier head and tail lamp groups (catches asymmetric lamp quad params).
  const {xyz}=crvLowMesh;
  const triKey=pts=>JSON.stringify(pts.map(p=>p.map(v=>Math.round(v*10))).sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2]));
  for(const key of ['head','tail']){
    const idx=crvLowMesh[key];
    const set=new Set();
    for(let i=0;i<idx.length;i+=3)set.add(triKey([0,1,2].map(k=>{const vi=idx[i+k]*3;return [xyz[vi],xyz[vi+1],xyz[vi+2]];})));
    for(let i=0;i<idx.length;i+=3){
      const pts=[0,1,2].map(k=>{const vi=idx[i+k]*3;return [-xyz[vi],xyz[vi+1],xyz[vi+2]];});
      assert.ok(set.has(triKey(pts)),key+' triangle mirror missing: '+triKey(pts));
    }
  }
});
