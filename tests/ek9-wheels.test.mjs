import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GameContext} from '../src/js/application/runtime.mjs';
import {bindThree} from '../src/js/presentation/three-renderer/three-context.mjs';
import {wheelGeometry} from '../src/js/presentation/three-renderer/car-wheels.mjs';

const source=readFileSync(new URL('../src/vendor/three.js',import.meta.url),'utf8');
const T=new Function('window',source+';return window.THREE')({});
bindThree(T);

// Sample the finished face from the outside, excluding the stationary brake disc.
function openings(mesh,radius){
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
  const open=Array.from({length:240},(_,i)=>{
    const angle=(i+.5)*Math.PI/120;
    ray.ray.origin.set(radius*Math.cos(angle),.2,radius*Math.sin(angle));
    return !ray.intersectObject(mesh,false).length;
  });
  return open.filter((hole,i)=>hole&&!open.at(i-1)).length;
}

test('EK9 road wheels have a red H and seven spokes, base cars have punched steel discs',()=>{
  const sim=new GameContext().simulation;
  for(const id of ['ek9','ek9race','ek9fl','ek9flrace','ek9rx']){
    sim.applySpec(id);
    const sp=sim.CAR_SPECS[id],steel=id.endsWith('race');
    for(const w of sp.wheelFit.axles){
      assert.equal(w.j,steel?5.5:6);
      assert.equal(w.size,'195/55 R15');
    }
    const front=sp.wheelFit.axles[0];
    for(const [index,count] of [[0,steel?16:7],[25,5],[26,8],[27,10]]){
      const key=sim.wheelFace(sp,index),design=sim.rimDesigns[key];
      assert.equal(design.pcd,.1143);
      assert.equal(design.lugs,5);
      const {rim}=wheelGeometry(front,key,sp,0);
      const mesh=new T.Mesh(rim),r=front.rimRadius+design.flangeHeight;
      assert.equal(openings(mesh,r*.686),count,key);
      if(!index){
        if(steel)assert.equal(openings(mesh,r*.53),0);
        const colors=rim.attributes.color;
        const red=Array.from({length:colors.count},(_,i)=>i).filter(i=>
          colors.getW(i)===0&&colors.getX(i)>.4&&colors.getY(i)<.04&&colors.getZ(i)<.04);
        assert.equal(red.length,steel?0:12,key+' centre emblem');
      }
      rim.dispose();
    }
  }
});
