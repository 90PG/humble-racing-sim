import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {GameContext,CAR_SHAPES,CAR_ORDER,clamp,lerp,trafficMeshes} from '../src/js/application/runtime.mjs';

const read=name=>readFileSync(new URL('../src/'+name+'.js',import.meta.url),'utf8');
const T=new Function('window',read('vendor/three')+';return window.THREE')({});
const game=new GameContext();
game.scene=new T.Scene();
const {CAR_SPECS,factoryWheel,resetPowertrain}=game.simulation;
const renderer=name=>read('js/presentation/three-renderer/'+name);
const {makeCar}=vm.runInNewContext(renderer('300-car-body').split('function contactShadow(')[0]+
  renderer('311-mountain-bike')+renderer('320-car-object')+'\n({makeCar})',{
    T,game,settings:game.settings,clamp,lerp,CAR_ORDER,CAR_SHAPES,CAR_SPECS,factoryWheel,resetPowertrain,
    carColorOf:()=>0xffffff,contactShadow:()=>new T.Texture()
  });
const models={...makeCar('bus',true).models,...makeCar('campervan',true).models};
const types=['bus','campervan'];
const bounds=node=>new T.Box3().setFromObject(node,true);
const close=(actual,expected,label)=>assert.ok(Math.abs(actual-expected)<1e-5,label+' '+actual+' / '+expected);
const cast=(shell,origin,direction)=>{
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster(new T.Vector3(...origin),new T.Vector3(...direction));
  const hit=ray.intersectObject(shell)[0];
  assert.ok(hit,'visible surface at '+origin);
  return hit;
};

for(const type of types)test(type+' has visible outward-facing headlamps and rear windows',()=>{
  const {shell}=models[type],front=CAR_SHAPES[type].body.at(-1)[0],rear=CAR_SHAPES[type].body[0][0];
  const head=shell.userData.headlamps.head;
  for(const side of [-1,1]){
    const [x,y]=type==='bus'?[.91,.75]:[.66,.99];
    const lamp=cast(shell,[side*x,y,front+1],[0,0,-1]);
    assert.equal(lamp.object.material,head,type+' unobstructed lamp on side '+side);
    assert.ok(lamp.face.normal.z>.9,type+' front lamp normal');
    const pane=cast(shell,[side*.42,1.8,rear-1],[0,0,1]);
    assert.equal(pane.object.material.roughness,.19,type+' rear glass on side '+side);
    assert.ok(pane.face.normal.z<-.9,type+' rear glass normal');
  }
});

test('NZ passenger entrances occupy the left side and leave the axle arches clear',()=>{
  const {shell}=models.bus,layout=shell.userData.commercialLayout,sp=CAR_SPECS.bus;
  assert.equal(layout.family,'enviro200');
  assert.equal(layout.boardingSide,1);
  assert.equal(layout.doors.length,2);
  for(const [front,rear] of layout.doors){
    assert.ok(front>rear);
    const centre=(front+rear)/2;
    const entry=cast(shell,[sp.dimensions.width/2000+1,.7,centre+.2],[-1,0,0]);
    assert.equal(entry.object.material.roughness,.19,'low entrance glazing');
    assert.ok(entry.face.normal.x>.9,'left door glass faces the pavement');
    for(const axle of [0,1]){
      const z=sp.wheelbase*(axle?-.5:.5),radius=factoryWheel(sp,axle).radius;
      assert.ok(front<z-radius-.08||rear>z+radius+.08,'door avoids axle '+axle);
    }
  }
  const camper=models.campervan.shell,camperSpec=CAR_SPECS.campervan;
  assert.equal(camper.userData.commercialLayout.family,'sprinter');
  assert.equal(camper.userData.commercialLayout.accessSide,1);
  const front=CAR_SHAPES.campervan.body.at(-1)[0],handleZ=front-2.570;
  const handle=cast(camper,[camperSpec.dimensions.width/2000+1,1.23,handleZ],[-1,0,0]);
  assert.ok(handle.point.x>camperSpec.dimensions.width/2000,'left sliding-door handle');
  for(const axle of [0,1])assert.ok(Math.abs(handleZ-camperSpec.wheelbase*(axle?-.5:.5))>
    factoryWheel(camperSpec,axle).radius+.08,'camper access stays between the arches');
});

for(const type of types)test(type+' preserves its dimensional envelope, roof fittings and finite normals',()=>{
  const model=models[type],{shell}=model,sp=CAR_SPECS[type],d=sp.dimensions;
  shell.updateMatrixWorld(true);
  const full=bounds(shell),body=bounds(shell.children[0]);
  close(body.max.z-body.min.z,d.length/1000,type+' body length');
  close(body.max.x-body.min.x,d.width/1000,type+' body width');
  close(full.max.y,d.height/1000,type+' complete height including fittings');
  assert.ok(full.max.z-body.max.z<=.05,type+' front accessory clearance');
  close(model.wheels[0].z-model.wheels[2].z,d.base/1000,type+' wheelbase');
  assert.equal(model.wheels.filter(w=>w.innerTyre).length,type==='bus'?2:0);
  for(const axle of [0,1])close(factoryWheel(sp,axle).halfTrack*2,d.tracks[axle]/1000,type+' track');
  let roofFitting=0;
  shell.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const {position:p,normal:n}=mesh.geometry.attributes;
    assert.equal(n.count,p.count,type+' vertex normal count');
    for(let i=0;i<p.count;i++){
      assert.ok(Number.isFinite(p.getX(i)+p.getY(i)+p.getZ(i)),type+' finite position');
      const normal=new T.Vector3().fromBufferAttribute(n,i);
      assert.ok(Number.isFinite(normal.length())&&Math.abs(normal.length()-1)<1e-5,type+' unit normal');
      assert.ok(p.getY(i)<=d.height/1000+1e-5,type+' upper envelope');
      if(type==='campervan'&&p.getY(i)>d.height/1000-.08&&Math.abs(p.getX(i))<.34)roofFitting++;
    }
  });
  if(type==='campervan')assert.ok(roofFitting>0,'camper skylight is part of the complete height');
});

function triangles(geometry,matrix,out){
  const p=geometry.attributes.position,v=new T.Vector3();
  for(let i=0;i<(geometry.index?.count??p.count);i+=3){
    const face=[];
    for(let j=i;j<i+3;j++){
      v.fromBufferAttribute(p,geometry.index?.getX(j)??j);
      if(matrix)v.applyMatrix4(matrix);
      face.push(...v.toArray().map(value=>Math.round(Math.fround(value)*10000)));
    }
    out.push(face.join(','));
  }
}
function atRest(root,out){
  const copy=root.clone();
  copy.traverse(node=>{if(!node.isMesh)node.rotation.set(0,0,0)});
  copy.updateMatrixWorld(true);
  copy.traverse(node=>{if(node.isMesh&&!node.name.startsWith('Fleet marking '))triangles(node.geometry,node.matrixWorld,out)});
}

test('NPC buses and campers retain every stock shell and wheel triangle at both viewing distances',()=>{
  const fleet=trafficMeshes({T,scene:new T.Scene(),models,shapes:CAR_SHAPES,capacity:2,
    shadow:new T.Texture(),ground:()=>0});
  try{
    for(const type of types){
      const model=models[type],shape=CAR_SHAPES[type],expected=[],actual=[];
      const halfWidth=Math.max(...shape.body.map(row=>row[1]));
      const halfLength=Math.max(-shape.body[0][0],shape.body.at(-1)[0]);
      const near={id:1,type,x:0,y:0,z:0,at:0,fx:0,fz:1,yaw:0,style:0,edge:{from:0},halfWidth,halfLength};
      fleet.render([near,{...near,id:2,x:200}],{x:0,z:0},0,0);
      atRest(model.shell,expected);
      const wheels=model.wheelsGroup.clone();
      wheels.children.forEach((pivot,i)=>{pivot.position.y=model.wheels[i].stock.radius});
      atRest(wheels,expected);
      const parts=fleet.meshes.filter(mesh=>mesh.name.startsWith('Traffic '+type+' '));
      for(const part of parts){
        if(['Traffic bus orbus','Traffic bus busit'].includes(part.name)){
          assert.equal(part.count,0,'unassigned buses have no operator decal');
          continue;
        }
        assert.equal(part.count,2,type+' identical near and far batches');
        triangles(part.geometry,null,actual);
      }
      assert.ok(parts.some(part=>part.name.endsWith(' glass')),type+' passenger glazing');
      assert.ok(parts.some(part=>part.name.endsWith(' head')),type+' headlamps');
      assert.ok(parts.some(part=>part.name.endsWith(' tail')),type+' tail lamps');
      assert.ok(expected.length>0,type+' complete stock geometry');
      assert.deepEqual(actual.sort(),expected.sort(),type+' stock triangles survive NPC baking');
    }
  }finally{fleet.dispose()}
});

test('W906 retains all Blender body triangles and only the left sliding door gets a handle',()=>{
  const {shell}=models.campervan,shape=CAR_SHAPES.campervan,source=shape.w906Mesh;
  const parts=Object.keys(source).filter(key=>key!=='xyz');
  assert.equal(shell.children.length,parts.length,'no generic shell under the W906 mesh');
  for(const key of parts){
    const name=key==='glass'?'Sprinter glazing':'Sprinter '+key;
    const pos=shell.getObjectByName(name).geometry.attributes.position;
    assert.equal(pos.count,source[key].length,name+' vertex count');
    for(const [i,v] of source[key].entries()){
      for(let axis=0;axis<3;axis++)
        close(pos.array[i*3+axis],source.xyz[v*3+axis]/1000,name+' exported position');
    }
  }
  const z=shape.body.at(-1)[0]-2.57;
  const driver=cast(shell,[-2,1.23,z],[1,0,0]);
  close(driver.point.x,-.9965,'plain driver-side skin');
  const passenger=cast(shell,[2,1.23,z],[-1,0,0]);
  assert.equal(passenger.object.name,'Sprinter trim','left door handle');
  const lens=cast(shell,[.66,.99,shape.body.at(-1)[0]+1],[0,0,-1]);
  assert.ok(lens.point.z<shape.body.at(-1)[0]-.10,'headlamp sweeps back behind the bumper');
});
