import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=path=>readFileSync(new URL('../src/'+path,import.meta.url),'utf8');
const T=new Function('window',read('vendor/three.js')+'\nreturn window.THREE')({});
const kit=read('js/world/170-props-kit.js');
const backdrop=read('js/world/streaming/232-stream-backdrop.js');
const update=new Function('T','game','cityApi','asset',
  kit.slice(kit.indexOf('function xform('),kit.indexOf('const propMat='))+
  backdrop+'\nreturn updateWellingtonWind'
)(T,{camera:{far:12000}},{terrain:()=>300},(_,make)=>make());

test('Mākara wind farms share two batches and rotate around fixed hub axes',()=>{
  const stream={root:new T.Group()};
  update(stream,0,0,0);
  assert.equal(stream.root.children.length,0);
  update(stream,0,159512,-21780);
  const {rotors,towers}=stream.wind;
  assert.equal(stream.root.children.length,2);
  assert.equal(rotors.count,89);
  const blade=rotors.geometry.attributes.position;
  let radius=0;
  for(let i=0;i<blade.count;i++)radius=Math.max(radius,Math.hypot(blade.getX(i),blade.getY(i)));
  assert.ok(Math.abs(radius-41.2)<.05);
  const fixed=towers.instanceMatrix.array.slice(),start=rotors.instanceMatrix.array.slice();
  update(stream,1,159512,-21780);
  assert.deepEqual(towers.instanceMatrix.array,fixed);
  const heights={};
  for(let i=0;i<rotors.count;i++){
    const k=i*16,end=rotors.instanceMatrix.array;
    assert.deepEqual(end.slice(k+8,k+16),start.slice(k+8,k+16));
    assert.notDeepEqual(end.slice(k,k+8),start.slice(k,k+8));
    const h=end[k+13]-300;
    heights[h]=(heights[h]||0)+1;
  }
  assert.deepEqual(heights,{44:1,68:62,80:26});
  update(stream,2,0,0);
  assert.ok(!rotors.visible&&!towers.visible);
});

test('NZ backdrop owns the summit mast without a bike or trail tile',async()=>{
  const runtime=await import('../src/js/presentation/three-renderer/makara-mesh.mjs');
  const build=new Function('T','RallyRuntime','cityApi','asset',backdrop+'\nreturn buildNzSummitTower')(
    T,runtime,{terrain:()=>404},(_,make)=>make());
  const stream={root:new T.Group(),geos:[]};
  build(stream);
  const [tower]=stream.root.children;
  assert.deepEqual(tower.position.toArray(),[159512,404,-21780]);
  assert.equal(tower.geometry,stream.geos[0]);
  tower.geometry.computeBoundingBox();
  assert.equal(tower.geometry.boundingBox.max.y,30);
  assert.ok(tower.geometry.attributes.normal.array.every(Number.isFinite));
});
