import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {CAR_SHAPES} from '../src/js/simulation/vehicle-dynamics/body-shapes.mjs';

const source=readFileSync(new URL('../src/js/presentation/three-renderer/300-car-body.js',import.meta.url),'utf8');
const three=readFileSync(new URL('../src/vendor/three.js',import.meta.url),'utf8');
const T=new Function('window',three+';return window.THREE')({});
const build=vm.runInNewContext(source+'\nbuildCarCabin',{
  T,lerp:(a,b,t)=>a+(b-a)*t,clamp:(x,a,b)=>Math.min(b,Math.max(a,x))
});

test('each closed cabin has a single glass panel covering each full side window',()=>{
  const roof=new T.MeshBasicMaterial(),glass=new T.MeshBasicMaterial();
  for(const [type,shape] of Object.entries(CAR_SHAPES)){
    if(shape.cockpit)continue;
    const cabin=new T.Group();
    build(cabin,shape,roof,glass);
    const outline=(shape.sideGlass??shape.roofline).slice();
    if(shape.rearPillar!=null){
      const [z,y]=outline[0],[back,height]=outline.pop();
      outline.push([shape.rearPillar,y+(height-y)*(shape.rearPillar-z)/(back-z)]);
    }
    const area=Math.abs(T.ShapeUtils.area(outline.map(([z,y])=>new T.Vector2(z,y))));
    for(const side of [-1,1]){
      let covered=0,frame=0;
      for(const mesh of cabin.children){
        const p=mesh.geometry.attributes.position;
        for(let i=0;i<p.count;i+=3){
          if(![i,i+1,i+2].every(j=>side*p.getX(j)>0))continue;
          const yz=[i,i+1,i+2].map(j=>new T.Vector2(p.getZ(j),p.getY(j)));
          if(mesh.material===glass)covered+=Math.abs(T.ShapeUtils.area(yz));
          else frame+=Math.abs(T.ShapeUtils.area(yz));
        }
      }
      assert.ok(area>0&&Math.abs(covered-area)<1e-5,type+' side '+side);
      const total=Math.abs(T.ShapeUtils.area(shape.roofline.map(([z,y])=>new T.Vector2(z,y))));
      assert.ok(Math.abs(covered+frame-total)<1e-5,type+' unbroken cabin '+side);
    }
  }
});
