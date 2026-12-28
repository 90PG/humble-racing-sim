import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GameContext,CAR_ORDER} from '../src/js/application/runtime.mjs';
import {bindThree} from '../src/js/presentation/three-renderer/three-context.mjs';
import {createCarObject} from '../src/js/presentation/three-renderer/car-object.mjs';
import {measureDetails,detailViews} from '../reference/blueprints/Toyota-Chaser-JZX100/docs/measure.mjs';

function assembleChaser(){
  const three=readFileSync(new URL('../src/vendor/three.js',import.meta.url),'utf8');
  const T=new Function('window',three+';return window.THREE')({});
  bindThree(T);
  const game=new GameContext();
  game.scene=new T.Scene();
  const {applySpec,CAR_SPECS,resetPowertrain}=game.simulation;
  applySpec('tour01');
  const {makeCar}=createCarObject({game,settings:game.settings,CAR_ORDER,CAR_SPECS,resetPowertrain,
    carColorOf:()=>0xffffff,contactShadow:()=>new T.Texture()});
  const {shell}=makeCar('tour01',false).models.tour01;
  shell.updateMatrixWorld(true);
  return {T,shell};
}
const {T,shell}=assembleChaser();

test('JZX100 matches the common Chaser shell and the Tourer V lamp and bumper profiles',()=>{
  const measurements=Object.groupBy(measureDetails(shell),r=>r.group);

  // Sample count, mean absolute error, worst error. Compare each view at its
  // own scale. Foreshortened corners and the shadow under the lip are less precise.
  const photos={
    'av-side':[38,5,11],'s-side':[38,4,10],'av-front':[58,6,14],'s-front':[52,5,11],
    's-catalog':[36,10,23],'av-catalog':[36,9,21],'avg-catalog':[45,9,22],
    'tour-glass':[18,8,18],'tour-side-glass':[26,10,21],'tour-back-glass':[34,9,18],
    'tour-mirror':[11,5,10],'tour-head':[24,6,14],'tour-tail':[20,3,10],
    'tour-bumper':[20,7,25],'tour-slots':[43,15,38],'tour-rear-bumper':[19,14,29],
    'ae-nose':[38,6,15],'bf-front':[63,5,16],'bf-quarter':[48,5,16],
    'bf-side':[20,6,12],'bf-tail':[26,3,8],'bf-bumper':[23,4,9],
    'jc-front':[82,6,20],'jc-fl':[64,4,16],'jc-fr':[70,4.5,18],
    'jc-left':[46,7,18],'jc-right':[47,7,18],'jc-rear':[61,7,20],
    'jc-rl':[45,5,16],'jc-rr':[45,6,20],
    'bf-rl':[44,5,17],'bf-rr':[46,7,21],'bf-right':[40,6,17],'bf-fr':[47,8,24],
    'green-fl':[40,4.5,13],'green-side':[40,4.5,17],'green-rl':[46,6,20]
  };
  const drawings={
    'side-nose':[19,28,50],'top-nose':[17,16,39],
    'front-lights':[28,20,55],'rear-lights':[18,17,36]
  };
  assert.equal(detailViews.length,Object.keys(photos).length+Object.keys(drawings).length);
  for(const {id,pose,group} of detailViews){
    const [count,mean,max]=(pose?photos:drawings)[id];
    const rows=measurements[group];
    assert.equal(rows.length,count,id);
    const error=rows.reduce((sum,r)=>sum+Math.abs(r.delta),0)/count;
    assert.ok(error<=mean,id+' mean error '+error);
    for(const {line,edge,delta} of rows)assert.ok(Math.abs(delta)<=max,id+' '+[line,edge,delta]);
  }
});

test('JZX100 low rear photographs measure the rear lip independently of the front overhang',()=>{
  const rearEdge=car=>measureDetails(car).filter(p=>p.group==='detail-jc-rear'&&p.part==='rearBumper');
  const copy=shell.clone();
  const paint=copy.children[0];
  paint.geometry=paint.geometry.clone();
  const p=paint.geometry.getAttribute('position');
  // From below the boot the front valance can project beneath the rear lip.
  // Exaggerate its depth on the disposable copy, then move the rear lip too.
  const target=rearEdge(shell);
  assert.equal(target.length,9);
  for(let i=0;i<p.count;i++)if(p.getZ(i)>1.8&&p.getY(i)<.32)p.setY(i,.14);
  assert.deepEqual(rearEdge(copy),target);
  for(let i=0;i<p.count;i++)if(p.getZ(i)<-2.2&&p.getY(i)<.33)p.setY(i,p.getY(i)-.02);
  const moved=rearEdge(copy);
  for(let i=0;i<moved.length;i++)assert.ok(moved[i].value>target[i].value+7);
});

// Probe the visible game mesh. The old flat rear plate and solid fog
// recesses could pass the silhouette checks with no change to the outline.
function probe(x,y,z,dx,dy,dz){
  const ray=new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(dx,dy,dz));
  const hits=ray.intersectObjects(shell.children,true);
  assert.ok(hits.length,'missing surface at '+[x,y,z]);
  return hits;
}

test('JZX100 retains the pressed rear plate tray, bumper undercut and lower lip',()=>{
  for(const side of [-1,1]){
    const rear=(x,y)=>probe(side*x,y,-3,0,0,1)[0];
    for(const y of [.71,.78,.84]){
      const plate=rear(.12,y),floor=rear(.17,y),trunk=rear(.235,y);
      assert.equal(plate.object.material.color.getHex(),0x212832);
      assert.equal(floor.object,trunk.object);
      const depth=floor.point.z-trunk.point.z;
      assert.ok(depth>.04&&depth<.055,'plate recess '+depth);
      assert.ok(plate.point.z<floor.point.z&&floor.point.z-plate.point.z<.005);
    }
    for(const x of [.03,.43,.70,.75]){
      const upper=rear(x,.614),fold=rear(x,.405),lip=rear(x,.360),under=rear(x,.328);
      // The rib is shallowest where it wraps around the last corner.
      const corner=x>.72;
      assert.ok(fold.point.z-upper.point.z>.048,'bumper return at '+x);
      assert.ok(fold.point.z-lip.point.z>(corner ? .005 : .014),'missing lower lip at '+x);
      assert.ok(under.point.z-lip.point.z>.014,'missing lower bevel at '+x);
      assert.ok(fold.face.normal.y<-.4&&lip.face.normal.y>(corner ? .08 : .3)&&under.face.normal.y<-.3);
    }
  }
});

test('JZX100 fog lenses and four door pulls follow the underlying panels',()=>{
  const samePlane=(a,b)=>{
    const gap=b.distance-a.distance;
    assert.ok(gap>.001&&gap<.003,'offset from panel '+gap);
    assert.ok(a.face.normal.dot(b.face.normal)>.99999,'decal must follow the panel');
  };
  for(const side of [-1,1]){
    for(const x of [.68,.72,.745]){
      const [lens,recess,bumper]=probe(side*x,.348,3,0,0,-1);
      assert.equal(lens.object.name,'Fog lamps');
      assert.equal(lens.object.material.color.getHex(),0xffffff);
      assert.equal(recess.object.material.color.getHex(),0x0b1016);
      samePlane(lens,recess);
      samePlane(recess,bumper);
    }
    for(const [z,y] of [[-.123,.781],[-1.141,.802]]){
      const sideAt=dz=>probe(side*2,y,z+dz,-side,0,0);
      for(const dz of [-.04,0,.04]){
        const [pull,door]=sideAt(dz);
        assert.equal(pull.object.material.color.getHex(),0x212832);
        samePlane(pull,door);
        assert.equal(sideAt(dz<0?-.08:.08)[0].object,door.object);
      }
    }
  }
});

test('JZX100 bonnet ribs taper to the grille and the fender highlights stay continuous',()=>{
  for(const side of [-1,1]){
    for(const [z,x1,x2] of [[1.977,.38,.425],[1.56,.47,.53]]){
      const height=x=>probe(side*x,2,z,0,-1,0)[0].point.y;
      const relief=height(x1)-height(x2);
      assert.ok(relief>.015&&relief<.03,'bonnet rib at '+z+' has relief '+relief);
    }
    const normal=(z,h)=>probe(side*2,h,z,-side,0,0)[0].face.normal;
    for(const [h,z0,z1] of [[.736,1.59,1.78],[.736,-2.21,-1.69],[.82,-1.2,1.15]]){
      const first=normal(z0,h);
      for(let z=z0+.02;z<=z1;z+=.02){
        assert.ok(first.dot(normal(z,h))>.99999,'diagonal crease at '+[side,h,z]);
      }
    }
  }
});

test('JZX100 windscreens bow out and reflect a continuous highlight across each pane',()=>{
  const glass=shell.children.find(m=>m.material?.color.getHex()===0x34495b);
  const {position,normal}=glass.geometry.attributes;
  const seen=new Map(),slopes=[[],[]];
  for(let i=0;i<position.count;i++){
    const p=new T.Vector3().fromBufferAttribute(position,i);
    const n=new T.Vector3().fromBufferAttribute(normal,i);
    const key=p.toArray().join(',');
    assert.ok(Math.abs(n.length()-1)<1e-5);
    if(seen.has(key))assert.ok(n.dot(seen.get(key))>.99999,'split glass normal at '+key);
    seen.set(key,n);
    // Separate the sloping screens from the more upright side windows.
    if(Math.abs(n.z)<.2)continue;
    assert.ok(n.y>.8&&n.z*p.z>0,'reversed glass normal at '+key);
    if(Math.abs(p.x)<.001)assert.ok(Math.abs(n.x)<.001,'centreline kink');
    else slopes[Number(p.z<0)].push(n.x/p.x);
  }
  for(const [i,z] of [.525,-1.529].entries()){
    const height=x=>probe(x,2,z,0,-1,0)[0].point.y;
    assert.ok(height(0)>height(.42)+.015&&height(0)>height(-.42)+.015);
    // A parabolic cross-section has an almost linear change in normal.
    // A fan averaged at the centre previously produced radial streaks.
    const values=slopes[i];
    assert.ok(values.length>=6&&Math.min(...values)>.2);
    assert.ok(Math.max(...values)-Math.min(...values)<.04,'uneven curvature at '+z);
  }
});
