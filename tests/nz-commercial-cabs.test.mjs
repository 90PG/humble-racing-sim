import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {GameContext,CAR_SHAPES,CAR_ORDER,clamp,lerp} from '../src/js/application/runtime.mjs';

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
const {models}=makeCar('fp1640');
const family=['fp1640','fv2653','logtruck','stocktruck','milktruck'];
const localVertices=(mesh,front)=>{
  const p=mesh.geometry.attributes.position,result=[];
  for(let i=0;i<p.count;i++)result.push([p.getX(i),p.getY(i),p.getZ(i)-front]
    .map(v=>Math.round(v*1e5)).join(','));
  return result.sort();
};

test('NZ Shogun rigid bodies and tractors reuse the same cab fittings and bumper lamps',()=>{
  let fixtures,lamps;
  for(const type of family){
    const {shell}=models[type],front=CAR_SHAPES[type].body.at(-1)[0];
    assert.equal(shell.userData.cabFamily,'shogun',type);
    const fittings=shell.children.find(m=>m.name==='Shogun cab fittings');
    assert.ok(fittings,type+' shared cab fittings');
    const next=localVertices(fittings,front);
    if(fixtures)assert.deepEqual(next,fixtures,type+' identical fittings');
    fixtures=next;
    const head=shell.userData.headlamps;
    assert.ok(Math.abs(head.center.x-.91)<1e-8,type+' lamp position');
    const light=shell.children.find(m=>m.material===head.head);
    const vertices=localVertices(light,front);
    if(lamps)assert.deepEqual(vertices,lamps,type+' identical lamp geometry');
    lamps=vertices;
  }
});

test('NZ rigid trucks retain tandem duals with independently selected bodies',()=>{
  for(const type of ['logtruck','stocktruck','milktruck']){
    const {shell,wheels}=models[type],d=CAR_SPECS[type].dimensions;
    assert.equal(d.cabFamily,'shogun');
    assert.equal(wheels.length,6,type);
    assert.equal(wheels.filter(w=>w.innerTyre).length,4,type+' dual rear wheels');
    const bounds=new T.Box3().setFromObject(shell,true);
    assert.ok(Math.abs(bounds.max.y-d.height/1000)<1e-5,type+' body height');
    assert.ok(Number.isFinite(bounds.min.x+bounds.min.y+bounds.min.z+bounds.max.x+bounds.max.y+bounds.max.z),type);
  }
  assert.ok(models.stocktruck.shell.livestock.loads.cattle);
  const tank=models.milktruck.shell.children.find(m=>m.name==='Insulated milk tank');
  const fittings=models.milktruck.shell.children.find(m=>m.name==='Tank access fittings');
  assert.ok(tank.material.metalness>.6);
  assert.ok(fittings.material.metalness>.6);
  const size=new T.Box3().setFromObject(tank,true).getSize(new T.Vector3());
  for(const [axis,mm] of [['z',8250],['x',2320],['y',2180]])assert.ok(Math.abs(size[axis]*1000-mm)<.01,axis);
});

test('Shogun cab glass, roof deck and intake follow the three NZ chassis drawings',()=>{
  const mesh=CAR_SHAPES.logtruck.commercial.cabMesh;
  assert.ok(mesh);
  for(const type of family){
    const {shell,roof}=models[type],shape=CAR_SHAPES[type];
    assert.equal(shape.commercial.cabMesh,mesh,type+' shared Blender cab');
    const front=shape.body.at(-1)[0];
    // Exclude the fifth wheel and bodybuilder's work behind the intake.
    const cab=new T.Box3(),lid=new T.Box3(),glass=new T.Box3();
    for(const part of shell.children){
      const p=part.geometry.attributes.position;
      for(let i=0;i<p.count;i++){
        const v=new T.Vector3().fromBufferAttribute(p,i);
        if(v.z<front-2.13)continue;
        cab.expandByPoint(v);
        if(part.material===roof)lid.expandByPoint(v);
        if(part.material.roughness===.19)glass.expandByPoint(v);
      }
    }
    const [top,gap]=type==='fv2653'?[3605,225]:type==='fp1640'?[3155,205]:[3175,205];
    assert.equal(Math.round(cab.max.y*1000),top,type+' intake top');
    assert.equal(Math.round((cab.max.y-lid.max.y)*1000),gap,type+' roof clearance');
    assert.equal(Math.round((front-glass.max.z)*1000),72,type+' windscreen foot');
    assert.equal(Math.round((cab.max.x-cab.min.x)*1000),2840,type+' mirror span');
  }
});
