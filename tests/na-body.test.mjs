import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {GameContext,CAR_SHAPES,CAR_ORDER,clamp,lerp} from '../src/js/application/runtime.mjs';

const read=name=>readFileSync(new URL('../src/'+name+'.js',import.meta.url),'utf8');
const T=new Function('window',read('vendor/three')+';return window.THREE')({});
const game=new GameContext();
game.scene=new T.Scene();
const {CAR_SPECS,factoryWheel,resetPowertrain}=game.simulation;
const {makeCar}=vm.runInNewContext(read('js/presentation/three-renderer/300-car-body').split('function contactShadow(')[0]+
  read('js/presentation/three-renderer/311-mountain-bike')+read('js/presentation/three-renderer/320-car-object')+
  '\n({makeCar})',{
    T,game,settings:game.settings,clamp,lerp,CAR_ORDER,CAR_SHAPES,CAR_SPECS,factoryWheel,resetPowertrain,
    carColorOf:()=>0x164d39,contactShadow:()=>new T.Texture()
  });
const models=Object.fromEntries(['na6','na8'].map(id=>[id,makeCar(id,true).models[id]]));
const close=(a,b,label)=>assert.ok(Math.abs(a-b)<1e-6,label+' '+a+' / '+b);
const vector=(attribute,i)=>new T.Vector3().fromBufferAttribute(attribute,i);
const key=v=>v.toArray().map(n=>n.toFixed(6)).join(',');

test('NA windscreen follows the top-view arcs with shared glass and frame boundaries',()=>{
  for(const [id,{shell}] of Object.entries(models)){
    const frame=shell.getObjectByName('NA windscreen frame');
    const glass=shell.getObjectByName('NA curved windscreen');
    assert.ok(frame&&glass,id);
    const f=frame.geometry.attributes.position,p=glass.geometry.attributes.position;
    const framePoints=new Set(Array.from({length:f.count},(_,i)=>key(vector(f,i))));
    const points=new Map(Array.from({length:p.count},(_,i)=>[key(vector(p,i)),vector(p,i)]));
    assert.equal(points.size,27,id+' nine columns and three rows');
    const rows=Array.from({length:3},()=>[]);
    const ys=[...new Set([...points.values()].filter(v=>Math.abs(v.x)<1e-7).map(v=>v.y))].sort((a,b)=>a-b);
    for(const v of points.values()){
      const row=ys.reduce((best,y,j)=>Math.abs(y-v.y)<Math.abs(ys[best]-v.y)?j:best,0);
      rows[row].push(v);
    }
    let boundary=0;
    rows.forEach((row,j)=>{
      row.sort((a,b)=>a.x-b.x);
      assert.equal(row.length,9,id+' horizontal row');
      const half=row.at(-1).x,edge=row[0].z,centre=row[4].z;
      for(const [i,v] of row.entries()){
        close(v.z,edge+(centre-edge)*(1-(v.x/half)**2),id+' parabolic glass');
        if(j===0||j===2||i===0||i===8){
          assert.ok(framePoints.has(key(v)),id+' glass/frame gap');
          boundary++;
        }
      }
    });
    assert.equal(boundary,20,id+' closed glass boundary');
    // Archived top view, 556 px per 3955 mm. Allow the raster drawing's line width.
    const baseZ=Math.max(...Array.from({length:f.count},(_,i)=>f.getZ(i)));
    const topZ=Array.from({length:f.count},(_,i)=>vector(f,i)).sort((a,b)=>b.y-a.y)[0].z;
    const drawingX=z=>284.35-z*556/3.955;
    assert.ok(Math.abs(drawingX(baseZ)-191)<7,id+' lower arc on top view');
    assert.ok(Math.abs(drawingX(topZ)-267)<5,id+' upper arc on top view');
  }
});

test('NA glass shares smooth normals across triangles and is visible from both sides',()=>{
  for(const [id,{shell}] of Object.entries(models)){
    shell.updateMatrixWorld(true);
    const glass=shell.getObjectByName('NA curved windscreen');
    const {position:p,normal:n}=glass.geometry.attributes,seen=new Map();
    for(let i=0;i<p.count;i++){
      const v=vector(p,i),normal=vector(n,i),k=key(v);
      close(normal.length(),1,id+' unit normal');
      assert.ok(normal.z>0,id+' front-facing glass');
      if(seen.has(k))assert.ok(seen.get(k).distanceTo(normal)<1e-6,id+' normal seam');
      seen.set(k,normal);
    }
    for(let i=0;i<p.count;i+=3){
      for(const j of [1,2])assert.ok(vector(n,i).angleTo(vector(n,i+j))<.26,id+' sharp glass fold');
    }
    const ray=new T.Raycaster();
    for(const side of [-1,1]){
      ray.set(new T.Vector3(0,1.02,side*3),new T.Vector3(0,0,-side));
      assert.ok(ray.intersectObject(glass).length,id+' glass side '+side);
    }
  }
});

test('NA nose and Blender front clip share the entire bumper crease',()=>{
  for(const id of Object.keys(models)){
    const shape=CAR_SHAPES[id],{xyz,paint}=shape.bonnetMesh;
    const source=[...new Set(paint)].map(i=>new T.Vector3(...xyz.slice(i*3,i*3+3)).multiplyScalar(.001));
    const hood=z=>{
      const [za,,ya]=shape.body.at(-2),[zb,,yb]=shape.body.at(-1);
      return lerp(ya,yb,(z-za)/(zb-za));
    };
    for(const [x,z] of shape.noseEdge.slice(1)){
      const y=hood(z)-shape.noseSlope[0];
      const point=new T.Vector3(x-(hood(z-shape.noseSlope[1])-y)*shape.sideTaper,y,z);
      assert.ok(source.some(p=>p.distanceTo(point)<2e-6),id+' bumper seam at '+x);
    }
  }
});

test('NA lower intake stays continuous and follows each painted bumper triangle',()=>{
  const ray=new T.Raycaster();
  for(const [id,{shell,paint}] of Object.entries(models)){
    shell.popups.setTravel(1);
    shell.updateMatrixWorld(true);
    for(const y of [.27,.29,.31,.34,.355])for(let i=-17;i<=17;i++){
      const x=i*.02;
      if(Math.abs(x)>.30&&(y<.29||y>.35))continue;
      ray.set(new T.Vector3(x,y,3),new T.Vector3(0,0,-1));
      const [surface]=ray.intersectObject(shell,true);
      const [body]=ray.intersectObject(shell.children[0]);
      assert.ok(surface&&body,id+' front surface');
      assert.notEqual(surface.object.material,paint,id+' intake occluded at '+[x,y]);
      close(surface.point.z-body.point.z,.005,id+' intake follows bumper');
    }
  }
});
