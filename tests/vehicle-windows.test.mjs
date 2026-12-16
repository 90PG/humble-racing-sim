import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {GameContext,CAR_SHAPES} from '../src/js/application/runtime.mjs';

const source=readFileSync(new URL('../src/js/presentation/three-renderer/300-car-body.js',import.meta.url),'utf8');
const three=readFileSync(new URL('../src/vendor/three.js',import.meta.url),'utf8');
const T=new Function('window',three+';return window.THREE')({});
const game=new GameContext();
const {buildCarCabin,buildUtilityShell}=vm.runInNewContext(source+'\n({buildCarCabin,buildUtilityShell})',{
  game,factoryWheel:game.simulation.factoryWheel,
  T,lerp:(a,b,t)=>a+(b-a)*t,clamp:(x,a,b)=>Math.min(b,Math.max(a,x))
});

test('each closed cabin has a single glass panel covering each full side window',()=>{
  const roof=new T.MeshBasicMaterial(),glass=new T.MeshBasicMaterial();
  for(const [type,shape] of Object.entries(CAR_SHAPES)){
    if(shape.cockpit)continue;
    const cabin=new T.Group();
    // Use the same cabin mesh as makeCar. Utility bodies build the glass with the shell.
    if(shape.tailgate)buildUtilityShell(cabin,shape,game.simulation.CAR_SPECS[type],null,null,roof,glass);
    else buildCarCabin(cabin,shape,roof,glass);
    const outline=(shape.sideGlass??shape.roofline).slice();
    if(shape.rearPillar!=null){
      const [z,y]=outline[0],[back,height]=outline.pop();
      outline.push([shape.rearPillar,y+(height-y)*(shape.rearPillar-z)/(back-z)]);
    }
    const area=Math.abs(T.ShapeUtils.area(outline.map(([z,y])=>new T.Vector2(z,y))));
    for(const side of [-1,1]){
      let covered=0,frame=0;
      for(const mesh of cabin.children){
        if(mesh.material!==glass&&mesh.material!==roof)continue;
        const p=mesh.geometry.attributes.position;
        for(let i=0;i<p.count;i+=3){
          if(![i,i+1,i+2].every(j=>side*p.getX(j)>0))continue;
          if(shape.tailgate){
            // Only the outer roof edge borders the window. The bevel turns inwards.
            const [[y0,w0],[y1,w1]]=shape.cabin;
            const onSide=j=>Math.abs(side*p.getX(j)-w0-(w1-w0)*(p.getY(j)-y0)/(y1-y0))<1e-5;
            if(![i,i+1,i+2].every(onSide))continue;
          }
          const yz=[i,i+1,i+2].map(j=>new T.Vector2(p.getZ(j),p.getY(j)));
          if(mesh.material===glass)covered+=Math.abs(T.ShapeUtils.area(yz));
          else frame+=Math.abs(T.ShapeUtils.area(yz));
        }
      }
      assert.ok(area>0&&Math.abs(covered-area)<1e-5,type+' side '+side);
      const total=Math.abs(T.ShapeUtils.area(shape.roofline.map(([z,y,,,drop=0])=>new T.Vector2(z,shape.tailgate?y-drop:y))));
      assert.ok(Math.abs(covered+frame-total)<1e-5,type+' unbroken cabin '+side);
    }
  }
});
