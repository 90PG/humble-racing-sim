import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GameContext} from '../src/js/application/runtime.mjs';
import {bindThree} from '../src/js/presentation/three-renderer/three-context.mjs';
import {wheelGeometry} from '../src/js/presentation/three-renderer/car-wheels.mjs';

const source=readFileSync(new URL('../src/vendor/three.js',import.meta.url),'utf8');
const T=new Function('window',source+';return window.THREE')({});
bindThree(T);

// Read the nut and recess centres from the actual indexed mesh. A six-sided
// nut has six incident triangles, the dark recess underneath has ten.
function checkStuds(rim,count,label){
  const {position:p,color}=rim.attributes;
  const uses=new Uint8Array(p.count),nuts=[],holes=[];
  for(const index of rim.index.array)uses[index]++;
  for(let i=0;i<p.count;i++){
    if(color.getW(i)||Math.abs(Math.hypot(p.getX(i),p.getZ(i))-.1143/2)>1e-7)continue;
    if(uses[i]===6)nuts.push(i);
    if(uses[i]===10)holes.push(i);
  }
  assert.equal(nuts.length,count,label+' nuts on the 114.3 mm pitch circle');
  assert.equal(holes.length,count,label+' recesses');
  const mesh=new T.Mesh(rim),ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
  const angles=nuts.map(i=>Math.atan2(p.getZ(i),p.getX(i))).sort((a,b)=>a-b);
  for(const [k,i] of nuts.entries()){
    const x=p.getX(i),z=p.getZ(i);
    const step=(angles[k+1]??angles[0]+2*Math.PI)-angles[k];
    assert.ok(Math.abs(step-2*Math.PI/count)<1e-6,label+' spacing');
    assert.ok(holes.some(j=>p.getX(j)===x&&p.getZ(j)===z&&p.getY(j)<p.getY(i)),label+' concentric recess');
    // Shoot slightly off the shared centre vertex to check for a covering face.
    ray.ray.origin.set(x*.994,.2,z*.994);
    const hit=ray.intersectObject(mesh,false)[0];
    assert.ok(hit&&Math.abs(hit.point.y-p.getY(i))<1e-6,label+' visible nut '+k);
  }
  mesh.material.dispose();
}

for(const [id,count] of [['dc2r96',4],['db8r96',4],['dc2',5],['db8',5]]){
  test(id+' retains its stud pattern through wheel style and diameter changes',()=>{
    const sim=new GameContext().simulation,sp=sim.CAR_SPECS[id];
    sim.applySpec(id);
    const sizes=new Map(sim.wheelSets(sp,false).map(({axles:[front]})=>[front.inches,front]));
    const styles=new Set(sim.rimStyles.map((_,i)=>sim.wheelFace(sp,i)));
    assert.deepEqual([...sizes.keys()],count===4?[15,16,17]:[16,17,18]);
    assert.ok(styles.has('oem-'+id+'-A')&&styles.has('broadSix'));
    for(const [size,fit] of sizes)for(const style of styles){
      const {rim,tyre,brake}=wheelGeometry(fit,style,sp,0);
      checkStuds(rim,count,id+' '+size+'″ '+style);
      rim.dispose();
      tyre.dispose();
      brake.dispose();
    }
  });
}
