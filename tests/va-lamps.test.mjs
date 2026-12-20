import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {GameContext,CAR_ORDER,CAR_SHAPES,clamp,lerp} from '../src/js/application/runtime.mjs';

const read=name=>readFileSync(new URL('../src/'+name+'.js',import.meta.url),'utf8');
const T=new Function('window',read('vendor/three')+';return window.THREE')({});
const game=new GameContext();
game.scene=new T.Scene();
const {CAR_SPECS,factoryWheel,resetPowertrain}=game.simulation;
const makeCar=vm.runInNewContext(read('js/presentation/three-renderer/300-car-body').split('function contactShadow(')[0]+
  read('js/presentation/three-renderer/311-mountain-bike')+
  read('js/presentation/three-renderer/320-car-object')+'\nmakeCar',{
    T,game,settings:game.settings,clamp,lerp,CAR_ORDER,CAR_SHAPES,CAR_SPECS,factoryWheel,resetPowertrain,
    carColorOf:()=>0x306ac1,contactShadow:()=>new T.Texture()
  });

function surfaceComponents(mesh){
  const position=mesh.geometry.getAttribute('position');
  const vertices=[];
  for(let i=0;i<position.count;i++)vertices.push([
    position.getX(i),position.getY(i),position.getZ(i)
  ]);
  const edges=new Map();
  for(let face=0;face<vertices.length/3;face++)for(let j=0;j<3;j++){
    const a=vertices[face*3+j].map(v=>v.toFixed(3)).join(','),
      b=vertices[face*3+(j+1)%3].map(v=>v.toFixed(3)).join(','),
      edge=a<b?`${a}|${b}`:`${b}|${a}`;
    if(!edges.has(edge))edges.set(edge,[]);
    edges.get(edge).push(face);
  }
  const neighbors=Array.from({length:vertices.length/3},()=>[]);
  for(const faces of edges.values()){
    assert.ok(faces.length<=2,'lamp has a non-manifold edge');
    if(faces.length===2){neighbors[faces[0]].push(faces[1]);neighbors[faces[1]].push(faces[0]);}
  }
  const seen=new Set(),components=[];
  for(let face=0;face<neighbors.length;face++){
    if(seen.has(face))continue;
    const queue=[face],component=[];seen.add(face);
    while(queue.length){
      const current=queue.pop();component.push(current);
      for(const next of neighbors[current])if(!seen.has(next)){seen.add(next);queue.push(next);}
    }
    components.push(component.flatMap(i=>vertices.slice(3*i,3*i+3)));
  }
  return components;
}

test('VA headlamps use the clear-lens boundary and remain solid white',()=>{
  const car=makeCar('wrxsti');
  for(const id of ['wrxsti','wrx']){
    const shell=car.models[id].shell,head=shell.userData.headlamps.head;
    const meshes=[];shell.traverse(node=>{if(node.isMesh&&node.material===head)meshes.push(node);});
    assert.equal(meshes.length,1,id+' headlamp mesh');
    assert.equal(head.color.getHex(),0xffffff,id+' headlamp color');
    assert.equal(head.emissive.getHex(),0xffffff,id+' headlamp emission');
    const components=surfaceComponents(meshes[0]);
    assert.equal(components.length,2,id+' left/right headlamp surfaces');
    for(const side of components){
      const xs=side.map(p=>p[0]),ys=side.map(p=>p[1]);
      assert.ok(xs.every(x=>x>0)||xs.every(x=>x<0),id+' lamps meet across the centre');
      assert.ok(Math.min(...xs.map(Math.abs))>.44,id+' lamp includes the grille/bumper crease');
      assert.ok(Math.max(...ys)<.80&&Math.min(...ys)>.61,id+' lamp excludes the hood and bumper folds');
      assert.ok(side.length>20,id+' complete clear-lens surface');
      assert.ok(Math.max(...xs.map(Math.abs))>.80,id+' outer wing corner');
      assert.ok(Math.max(...ys)-Math.min(...ys)>.14,id+' full upper-to-lower lens height');
    }
  }
});

test('VA tail lamps remain one red surface per side and wrap onto the quarter panels',()=>{
  const car=makeCar('wrxsti');
  for(const id of ['wrxsti','wrx']){
    const shell=car.models[id].shell,meshes=[];
    shell.traverse(node=>{if(node.isMesh&&node.material===car.tail)meshes.push(node);});
    assert.equal(meshes.length,1,id+' tail-lamp mesh');
    assert.equal(meshes[0].geometry.getAttribute('position').count/3,26,id+' tail-lamp faces');
    assert.equal(car.tail.color.getHex(),0xe32032,id+' tail-lamp color');
    const components=surfaceComponents(meshes[0]);
    assert.equal(components.length,2,id+' left/right tail-lamp surfaces');
    for(const side of components){
      const xs=side.map(p=>p[0]),zs=side.map(p=>p[2]);
      assert.ok(xs.every(x=>x>0)||xs.every(x=>x<0),id+' tail lamps meet across the centre');
      assert.ok(Math.min(...zs)<-2.17,id+' lamp misses the rear face');
      assert.ok(Math.max(...zs)>-1.80,id+' lamp misses the side-quarter wrap');
    }
  }
});

test('VA rear waist reaches the leading corner of the lens from both sides',()=>{
  const car=makeCar('wrxsti'),ray=new T.Raycaster();
  for(const id of ['wrxsti','wrx']){
    const {shell,paint}=car.models[id];
    shell.updateMatrixWorld(true);
    for(const side of [-1,1]){
      const hit=(z,y)=>{
        ray.set(new T.Vector3(side*2,y/1000,-z/1000),new T.Vector3(-side,0,0));
        return ray.intersectObjects(shell.children,true)[0];
      };
      // Type S side elevation. The line reaches the red lens at (1616,264).
      for(const z of [1640,1720,1788]){
        const y=955.3+(z-1325)*38.7/472;
        const above=hit(z,y+3),below=hit(z,y-3);
        assert.equal(above.object.material,paint);
        assert.equal(below.object.material,paint);
        assert.ok(above.face.normal.y>below.face.normal.y+.01,id+' lost waist fold at '+z);
      }
      assert.equal(hit(1810,990).object.material,car.tail);
      assert.equal(hit(1795,940).object.material,paint);
      assert.equal(hit(1830,940).object.material,car.tail);
    }
  }
});
