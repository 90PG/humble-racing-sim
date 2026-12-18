import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {GameContext,CAR_SHAPES,CAR_ORDER,clamp,lerp} from '../src/js/application/runtime.mjs';
import {nzBusLiveryAt} from '../src/js/presentation/three-renderer/nz-bus-livery.mjs';
import {trafficMeshes} from '../src/js/presentation/three-renderer/traffic-cars.mjs';

const read=name=>readFileSync(new URL('../src/'+name+'.js',import.meta.url),'utf8');
const source=readFileSync(new URL('../src/data/nz.js',import.meta.url),'utf8');
const indexStart=source.indexOf('const NZ_INDEX='),indexEnd=source.indexOf(';',indexStart);
const NZ_INDEX=vm.runInNewContext(source.slice(indexStart+6,indexEnd)+';NZ_INDEX');
const T=new Function('window',read('vendor/three')+';return window.THREE')({});

const start=id=>NZ_INDEX.find(region=>region.id===id).start;
const cities={auckland:'at-metro',wellington:'metlink',canterbury:'metro',waikato:'busit',otago:'orbus'};
test('bus liveries use the national outlines and preserve a scheduled operator',()=>{
  for(const [id,operator] of Object.entries(cities)){
    const [x,z]=start(id);
    assert.equal(nzBusLiveryAt(x,z,NZ_INDEX).id,operator);
    assert.equal(nzBusLiveryAt(x,z,[...NZ_INDEX].reverse()).id,operator);
  }
  const [x,z]=start('wellington');
  assert.equal(nzBusLiveryAt(x,z,NZ_INDEX,'AT Metro 70').id,'at-metro');
  assert.equal(nzBusLiveryAt(x,z,NZ_INDEX,'AT Metro 造访线').id,'innerlink');
  assert.equal(nzBusLiveryAt(x,z,[],'Metlink 21').id,'metlink');
  assert.equal(nzBusLiveryAt(NaN,0,NZ_INDEX).id,'regional');
  assert.equal(nzBusLiveryAt(0,0,[]).id,'regional');
});

test('player, local traffic and reordered replica rows retain matching panel colours',()=>{
  const game=new GameContext();
  game.scene=new T.Scene();game.track={nation:'nz'};
  const {CAR_SPECS,factoryWheel,resetPowertrain}=game.simulation;
  const liveryApi={nzBusLiveryAt};
  const makeCar=new Function('window','T','NZ_INDEX','RallyRuntime','game','settings','clamp','lerp',
    'CAR_ORDER','CAR_SHAPES','CAR_SPECS','factoryWheel','resetPowertrain','carColorOf','contactShadow',
    read('js/presentation/three-renderer/300-car-body').split('function contactShadow(')[0]+
    read('js/presentation/three-renderer/311-mountain-bike')+
    read('js/presentation/three-renderer/320-car-object')+'\nreturn makeCar;')(
    {THREE:T},T,NZ_INDEX,liveryApi,game,game.settings,clamp,lerp,CAR_ORDER,CAR_SHAPES,CAR_SPECS,
    factoryWheel,resetPowertrain,()=>0xffffff,()=>new T.Texture());
  const car=makeCar('bus',true);
  const model=car.models.bus;
  const materials={body:model.paint,...model.shell.busPaint};
  const fleet=trafficMeshes({
    T,scene:game.scene,models:car.models,shapes:CAR_SHAPES,capacity:6,shadow:new T.Texture(),
    ground:()=>0,regions:NZ_INDEX,
  });
  const rows=Object.keys(cities).map((id,i)=>{
    const [x,z]=start(id);
    return {id:i+1,type:'bus',style:5,x,y:0,z,yaw:0,pitch:0,fx:0,fz:1,
      at:0,halfLength:5.75,halfWidth:1.235,edge:{from:0}};
  });
  try{
    for(const bus of rows){
      car.position.set(bus.x,0,bus.z);
      car.applyBusLivery();
      const palette=nzBusLiveryAt(bus.x,bus.z,NZ_INDEX);
      const scheduled={...bus,id:10,busLine:'AT Metro 70',z:bus.z-25};
      const snapshot=[bus,scheduled];
      for(const order of [snapshot,snapshot.slice().reverse()]){
        fleet.render(order,car.position,0,0);
        for(const [id,mark] of Object.entries(model.shell.busMarks)){
          const applied=palette.id===id;
          assert.equal(mark.visible,applied);
          const instances=fleet.meshes.find(m=>m.name==='Traffic bus '+id);
          assert.equal(instances.count,applied?1:0);
          if(applied)assert.equal(new T.Color().fromBufferAttribute(instances.geometry.attributes.color,0).getHex(),mark.material.color.getHex());
        }
        for(const [key,material] of Object.entries(materials)){
          assert.equal(material.color.getHex(),palette[key],palette.id+' '+key);
          const batch=fleet.meshes.find(m=>m.name==='Traffic bus '+(key==='body'?'paint':key));
          assert.equal(batch.count,2);
          const tint=new T.Color();
          batch.getColorAt(order.indexOf(bus),tint);
          assert.equal(tint.getHex(),palette[key]);
          batch.getColorAt(order.indexOf(scheduled),tint);
          assert.equal(tint.getHex(),nzBusLiveryAt(0,0,[],'AT Metro 70')[key]);
        }
      }
    }
    const [x,z]=start('wellington');
    car.position.set(x,0,z);
    car.applyBusLivery();
    const visible=(origin,direction)=>{
      model.shell.updateMatrixWorld(true);
      return new T.Raycaster(new T.Vector3(...origin),new T.Vector3(...direction))
        .intersectObject(model.shell)[0].object.material.color.getHex();
    };
    assert.equal(visible([0,.65,8],[0,0,-1]),0xffcc16);
    for(const side of [-1,1]){
      assert.equal(visible([side*3,.78,.5],[-side,0,0]),0xb9ce36);
      assert.equal(visible([side*3,.36,.5],[-side,0,0]),0x10334c);
    }
    game.track={nation:'japan'};
    car.applyBusLivery();
    for(const material of Object.values(materials))assert.equal(material.color.getHex(),0xffffff);
  }finally{
    fleet.dispose();
    car.root.traverse(mesh=>{mesh.geometry?.dispose();mesh.material?.dispose()});
  }
});
