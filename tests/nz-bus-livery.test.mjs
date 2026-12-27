import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {GameContext,CAR_SHAPES,CAR_ORDER,clamp,lerp} from '../src/js/application/runtime.mjs';
import {resolveSettings} from '../src/js/application/settings.mjs';
import {nzBusLiveryAt} from '../src/js/presentation/three-renderer/nz-bus-livery.mjs';
import {BUS_LIVERY_SCHEMES,BUS_LIVERY_CHOICES} from '../src/js/simulation/vehicle-dynamics/bus-liveries.mjs';
import {trafficMeshes} from '../src/js/presentation/three-renderer/traffic-cars.mjs';
import {bindThree} from '../src/js/presentation/three-renderer/three-context.mjs';
import {createCarObject} from '../src/js/presentation/three-renderer/car-object.mjs';

const read=name=>readFileSync(new URL('../src/'+name+'.js',import.meta.url),'utf8');
const source=readFileSync(new URL('../src/data/nz.js',import.meta.url),'utf8');
const indexStart=source.indexOf('const NZ_INDEX='),indexEnd=source.indexOf(';',indexStart);
const NZ_INDEX=vm.runInNewContext(source.slice(indexStart+6,indexEnd)+';NZ_INDEX');
const T=new Function('window',read('vendor/three')+';return window.THREE')({});
bindThree(T);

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

test('only players use operator colours; scheduled and local NPCs keep factory paint across replica reordering',()=>{
  const game=new GameContext();
  game.scene=new T.Scene();game.track={nation:'nz'};
  const {CAR_SPECS,resetPowertrain}=game.simulation;
  const {makeCar}=createCarObject({
    game,settings:game.settings,CAR_ORDER,CAR_SPECS,resetPowertrain,NZ_INDEX,
    carColorOf:()=>0xffffff,contactShadow:()=>new T.Texture()
  });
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
      const scheduled={...bus,id:10,style:0,busLine:'AT Metro 70',z:bus.z-25};
      const snapshot=[bus,scheduled];
      for(const order of [snapshot,snapshot.slice().reverse()]){
        fleet.render(order,car.position,0,0);
        for(const [id,mark] of Object.entries(model.shell.busMarks)){
          const applied=palette.id===id;
          assert.equal(mark.visible,applied);
          const instances=fleet.meshes.find(m=>m.name==='Traffic bus '+id);
          assert.equal(instances.count,0);
          if(applied)assert.equal(new T.Color().fromBufferAttribute(instances.geometry.attributes.color,0).getHex(),mark.material.color.getHex());
        }
        // marker 组（示宽灯、尾部琥珀标记、目的地 LED）是标准设备：任何涂装全程可见，两台车都有实例
        assert.equal(model.shell.busMarker.visible,true,palette.id+' player marker lamps');
        const markerBatch=fleet.meshes.find(m=>m.name==='Traffic bus marker');
        assert.equal(markerBatch.count,2,palette.id+' marker instances');
        assert.equal(new T.Color().fromBufferAttribute(markerBatch.geometry.attributes.color,0).getHex(),0xe5a02a);
        const tri=g=>(g.index?g.index.count:g.attributes.position.count)/3; // 玩家分面网格不索引，车流批带索引
        assert.equal(tri(markerBatch.geometry),tri(model.shell.busMarker.geometry),'marker batch keeps every lamp triangle');
        for(const [key,material] of Object.entries(materials)){
          assert.equal(material.color.getHex(),palette[key],palette.id+' '+key);
          const batch=fleet.meshes.find(m=>m.name==='Traffic bus '+(key==='body'?'paint':key));
          assert.equal(batch.count,2);
          const tint=new T.Color();
          const options=CAR_SPECS.bus.paintOptions;
          for(const row of order){
            batch.getColorAt(order.indexOf(row),tint);
            assert.equal(tint.getHex(),new T.Color(options[row.style%options.length].hex).getHex());
          }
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

test('a garage-chosen livery follows the player across regions and borders',()=>{
  const game=new GameContext();
  game.scene=new T.Scene();game.track={nation:'nz'};
  const {CAR_SPECS,resetPowertrain}=game.simulation;
  const settings=game.settings;
  (settings.appearance??={}).bus={livery:'at-metro'};
  const {makeCar}=createCarObject({
    game,settings,CAR_ORDER,CAR_SPECS,resetPowertrain,NZ_INDEX,
    carColorOf:()=>0xffffff,contactShadow:()=>new T.Texture()
  });
  const car=makeCar('bus',true);
  const model=car.models.bus;
  const at=BUS_LIVERY_SCHEMES['at-metro'];
  try{
    // 手选奥克兰涂装：惠灵顿/奥塔哥区内都保持 AT Metro，不被地区方案覆盖
    for(const region of ['wellington','otago']){
      const [x,z]=start(region);
      car.position.set(x,0,z);
      car.applyBusLivery();
      for(const [key,material] of Object.entries({body:model.paint,...model.shell.busPaint}))
        assert.equal(material.color.getHex(),at[key],region+' '+key);
      assert.equal(model.shell.busMarks.orbus.visible,false);
      assert.equal(model.shell.busMarks.busit.visible,false);
    }
    // 手选在非 NZ 地图同样生效（自动模式在地图外才会回落车库车漆）
    game.track={nation:'japan'};
    car.applyBusLivery();
    assert.equal(model.paint.color.getHex(),at.body);
    // 无手选（auto）：地图外回落车库色
    delete settings.appearance.bus.livery;
    car.applyBusLivery();
    assert.equal(model.paint.color.getHex(),0xffffff);
  }finally{
    car.root.traverse(mesh=>{mesh.geometry?.dispose();mesh.material?.dispose()});
  }
});

test('custom paint mode frees the bus from operator livery everywhere',()=>{
  const game=new GameContext();
  game.scene=new T.Scene();game.track={nation:'nz'};
  const {CAR_SPECS,resetPowertrain}=game.simulation;
  const settings=game.settings;
  (settings.appearance??={}).bus={livery:'custom'};
  settings.carColor??={};
  settings.carColor.bus={paint:'#d92626',roof:'#1d2126'};
  const {makeCar}=createCarObject({
    game,settings,CAR_ORDER,CAR_SPECS,resetPowertrain,NZ_INDEX,
    carColorOf:(id,part)=>({paint:0xd92626,roof:0x1d2126}[part]??0xffffff),contactShadow:()=>new T.Texture()
  });
  const car=makeCar('bus',true);
  const model=car.models.bus;
  try{
    // 惠灵顿区内 custom 模式不吃 Metlink 配色：全车按车库车漆，车队花标卸下；示宽灯等标准设备保留
    const [x,z]=start('wellington');
    car.position.set(x,0,z);
    car.applyBusLivery();
    assert.equal(model.paint.color.getHex(),0xd92626);
    assert.equal(model.shell.busPaint.roof.color.getHex(),0x1d2126);
    assert.equal(model.shell.busMarker.visible,true);
    assert.equal(model.shell.busMarks.orbus.visible,false);
    assert.equal(model.shell.busMarks.busit.visible,false);
    // 切回手选涂装即恢复覆盖（车漆覆盖键保留、被涂装盖过）
    settings.appearance.bus.livery='metlink';
    car.applyBusLivery();
    const metlink=BUS_LIVERY_SCHEMES.metlink;
    assert.equal(model.paint.color.getHex(),metlink.body);
    assert.equal(metlink.mark,null,'metlink carries no fleet mark');
  }finally{
    car.root.traverse(mesh=>{mesh.geometry?.dispose();mesh.material?.dispose()});
  }
});

test('resolveSettings only persists whitelisted bus liveries',()=>{
  assert.ok(BUS_LIVERY_CHOICES.every(id=>BUS_LIVERY_SCHEMES[id]),'choices are known schemes');
  assert.equal(resolveSettings({appearance:{bus:{livery:'orbus'}}}).appearance.bus?.livery,'orbus');
  // 'custom'=自定义车漆模式键，同样白名单放行
  assert.equal(resolveSettings({appearance:{bus:{livery:'custom'}}}).appearance.bus?.livery,'custom');
  // 'auto'/未知值/缺省一律不写键 = 按地区自动
  assert.equal(resolveSettings({appearance:{bus:{livery:'auto'}}}).appearance.bus?.livery,undefined);
  assert.equal(resolveSettings({appearance:{bus:{livery:'nope'}}}).appearance.bus?.livery,undefined);
  assert.equal(resolveSettings({}).appearance.bus?.livery,undefined);
  // 尾翼车的外观档不受公交涂装键影响
  assert.equal(resolveSettings({appearance:{gt86:{livery:'orbus'}}}).appearance.gt86,undefined);
});

test('marker lamps are standard equipment and only Orbus carries the ring mark',()=>{
  // marker 组是巴士标准设备（示宽灯/尾部标记/目的地 LED），不进涂装表键控
  for(const [id,scheme] of Object.entries(BUS_LIVERY_SCHEMES))
    assert.ok(!('ring' in scheme),id+' has no ring slot');
  assert.equal(BUS_LIVERY_SCHEMES.metlink.mark,null,'metlink has no fleet mark');
  assert.equal(BUS_LIVERY_SCHEMES.orbus.mark,'orbus','the big orange ring belongs to Orbus');
});
