import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GameContext,CAR_ORDER,CAR_SHAPES,clamp,lerp} from '../src/js/application/runtime.mjs';
import {bindThree} from '../src/js/presentation/three-renderer/three-context.mjs';
import {createCarObject} from '../src/js/presentation/three-renderer/car-object.mjs';

const read=name=>readFileSync(new URL('../src/'+name+'.js',import.meta.url),'utf8');
const T=new Function('window',read('vendor/three')+';return window.THREE')({});
bindThree(T);
const game=new GameContext();
game.scene=new T.Scene();
const {CAR_SPECS,resetPowertrain}=game.simulation;
const {makeCar}=createCarObject({
  game,settings:game.settings,CAR_ORDER,CAR_SPECS,resetPowertrain,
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

test('VA lamp outlines and adjoining paint avoid slivers at the brow and lower edge',()=>{
  const car=makeCar('wrxsti');
  for(const id of ['wrxsti','wrx']){
    const {shell}=car.models[id];
    const lamp=shell.children.find(m=>m.material===shell.userData.headlamps.head);
    const vertices=new Set();
    for(const mesh of [lamp,shell.children[0]]){
      const {position}=mesh.geometry.attributes;
      for(let i=0;i<position.count;i+=3){
        const tri=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(position,i+j));
        const keys=tri.map(p=>p.toArray().join(','));
        if(mesh===lamp)keys.forEach(k=>vertices.add(k));
        else if(!keys.some(k=>vertices.has(k)))continue;
        // Measure the actual 3D angles. A front projection foreshortens
        // the outer lens where it turns around the fender.
        const edges=tri.map((p,j)=>tri[(j+1)%3].clone().sub(p));
        const angles=edges.map((e,j)=>Math.PI-e.angleTo(edges[(j+1)%3]));
        assert.ok(Math.min(...angles)>(mesh===lamp?12:8)*Math.PI/180,
          id+' thin triangle at '+keys.join(' / '));
      }
    }
  }
});

test('VA headlamp folds continue into the brow and all four front intakes have depth',()=>{
  const car=makeCar('wrxsti'),ray=new T.Raycaster();
  for(const id of ['wrxsti','wrx']){
    const {shell,paint}=car.models[id];
    shell.updateMatrixWorld(true);
    for(const side of [-1,1]){
      const hit=(x,y)=>{
        ray.set(new T.Vector3(side*x/1000,y/1000,3),new T.Vector3(0,0,-1));
        return ray.intersectObjects(shell.children,true)[0];
      };
      const planes=[];
      for(const [x,y,bx,by] of [[552,649,508,686],[650,690,655,767],[756,651,760,802]]){
        const lens=hit(x,y),brow=hit(bx,by);
        assert.equal(lens.object.material,shell.userData.headlamps.head);
        assert.equal(brow.object.material,paint);
        assert.ok(brow.face.normal.dot(lens.face.normal)>.99999,id+' twisted brow at '+bx);
        planes.push(lens.face.normal);
      }
      assert.ok(planes[0].angleTo(planes[1])>.08&&planes[1].angleTo(planes[2])>.35,id+' lost lamp fold');
      // Stroke 457 runs from the upper grille corner to the lens.
      // Sample both faces of the crease, then follow the upper flat
      // towards the bonnet. A radial fan at the grille loses this fold.
      for(const [x,y] of [[445,678],[465,684],[490,693],[508,699]]){
        const high=hit(x,y+3),low=hit(x,y-3);
        assert.equal(high.object.material,paint);
        assert.equal(low.object.material,paint);
        assert.ok(high.face.normal.dot(planes[1])>.99999,id+' split brow at '+x);
        assert.ok(low.face.normal.y<0,id+' grille crease stops before the lamp at '+x);
      }
      assert.ok(hit(505,708).face.normal.dot(planes[1])>.99999,id+' twisted upper brow');
      const ledge=hit(530,565);
      assert.equal(ledge.object.material,paint);
      for(const [x,y] of [[640,570],[615,541]]){
        const other=hit(x,y);
        assert.equal(other.object.material,paint);
        assert.ok(ledge.face.normal.dot(other.face.normal)>.99999,id+' diagonal ridge under lamp');
      }
      // Compare each back wall to the painted surround, along the car axis.
      for(const [x,y,rimY] of [[130,625,710],[130,342,440],[722,432,520]]){
        const inside=hit(x,y),rim=hit(x,rimY);
        assert.equal(inside.object.material.color.getHex(),0x0b1016);
        assert.equal(rim.object.material,paint);
        assert.ok(rim.point.z-inside.point.z>.018,id+' flush opening at '+x+','+y);
      }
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
      // 2014 S4 side elevation, sampled from the two consecutive vector
      // strokes. Check the entire crease, including both sides of the axle.
      for(const [z,y] of [[-800,825],[-600,843],[-300,868],[0,891],[300,911],
                          [618,928],[1000,947],[1325,965],[1500,975],
                          [1640,983],[1720,988],[1788,992]]){
        const above=hit(z,y+6),below=hit(z,y-6);
        assert.equal(above.object.material,paint);
        assert.equal(below.object.material,paint);
        assert.ok(above.face.normal.y>below.face.normal.y+.4,id+' lost waist fold at '+z);
      }
      const lamp=hit(1810,990).object;
      assert.equal(lamp.material,car.tail);
      const lens=lamp.geometry.attributes.position;
      const {position:body,normal}=shell.children[0].geometry.attributes;
      const tip=new T.Vector3(),vertex=new T.Vector3();
      tip.z=-Infinity;
      for(let i=0;i<lens.count;i++){
        if(side*lens.getX(i)>0&&lens.getZ(i)>tip.z)tip.fromBufferAttribute(lens,i);
      }
      assert.ok(Math.abs(tip.y-.993)<.005&&Math.abs(tip.z+1.798)<.005,id+' lamp corner');
      // At the tip, both the upper and lower painted faces must actually
      // share the vertex with the lens, even at oblique viewing angles.
      const ny=[];
      for(let i=0;i<body.count;i++){
        if(tip.equals(vertex.fromBufferAttribute(body,i)))ny.push(normal.getY(i));
      }
      assert.ok(Math.max(...ny)-Math.min(...ny)>.4,id+' waist ends short of the lens');
      assert.equal(hit(1795,940).object.material,paint);
      assert.equal(hit(1830,940).object.material,car.tail);
    }
  }
});

test('VA quarter panel runs flat from below the waist to the rear wheel lip',()=>{
  const car=makeCar('wrxsti'),ray=new T.Raycaster();
  for(const id of ['wrxsti','wrx']){
    const {shell,paint}=car.models[id];
    shell.updateMatrixWorld(true);
    for(const side of [-1,1]){
      const sample=(z,y)=>{
        ray.set(new T.Vector3(side*2,y/1000,-z/1000),new T.Vector3(-side,0,0));
        const [hit]=ray.intersectObjects(shell.children,true);
        assert.equal(hit?.object.material,paint,id+' quarter panel at '+z+','+y);
        return hit;
      };
      // Span all three triangles of the same panel. Geometric normals and
      // positions catch a raised apex even if the renderer hides the crease.
      const first=sample(1440,850),normal=first.face.normal;
      for(const [z,y] of [[1475,756],[1535,728],[1580,865],[1610,680],[1650,865],[1710,790],[1750,825]]){
        const {face,point}=sample(z,y);
        assert.ok(face.normal.dot(normal)>.99999,id+' diagonal crease at '+z+','+y);
        assert.ok(Math.abs(normal.dot(point.sub(first.point)))<.0001,id+' raised corner at '+z+','+y);
      }
      // Carry the flat under the lens around its leading corner. A separate
      // plane here creates an isolated specular triangle on the silver S4.
      const ledge=sample(1900,830);
      for(const [z,y] of [[1845,854],[1773,909]]){
        const {face,point}=sample(z,y);
        assert.ok(face.normal.dot(ledge.face.normal)>.99999,id+' broken lamp reflection at '+z);
        assert.ok(Math.abs(ledge.face.normal.dot(point.sub(ledge.point)))<.0001,id+' raised lamp seat at '+z);
      }
      // The upper bumper continues inward below the lamp without reversing
      // the slope or projecting a ledge above the back of the tyre.
      const lower=sample(1750,766);
      assert.ok(lower.face.normal.dot(normal)>.995,id+' abrupt bumper transition');
      assert.ok(side*(sample(1580,810).point.x-sample(1800,810).point.x)>.012,
        id+' quarter stays too wide up to the lamp');
    }
  }
});
