import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GameContext,CAR_SHAPES} from '../src/js/application/runtime.mjs';
import {bindThree} from '../src/js/presentation/three-renderer/three-context.mjs';
import {createCarObject} from '../src/js/presentation/three-renderer/car-object.mjs';
import {bakeModel} from '../src/js/presentation/three-renderer/traffic-cars.mjs';

const T=new Function('window',readFileSync(new URL('../src/vendor/three.js',import.meta.url),'utf8')+';return window.THREE')({});
bindThree(T);
const e46=['e46330cicab','e46m3cab'],e93=['e93325i','e93330i','e93335i','e93m3'];
const ids=[...e46,...e93];
const game=new GameContext();
game.scene=new T.Scene();
game.settings.appearance={};
const {CAR_SPECS,resetPowertrain}=game.simulation;
const {makeCar}=createCarObject({game,settings:game.settings,CAR_ORDER:ids,resetPowertrain,
  CAR_SPECS:Object.fromEntries(ids.map(id=>[id,CAR_SPECS[id]])),
  carColorOf:(id,k)=>({roof:0x24314a,hardtop:0x818798,paint:0xabcdef}[k]??0xbababa),
  contactShadow:()=>new T.Texture()});

const near=(a,b,why='')=>assert.ok(Math.abs(a-b)<1e-5,why+' '+a+' != '+b);
function box(o){
  o.updateWorldMatrix(true,true);
  return new T.Box3().setFromObject(o,true);
}
function localPoint(shell,obj,index){
  const a=new T.Vector3().fromBufferAttribute(obj.geometry.attributes.position,index);
  return shell.worldToLocal(obj.localToWorld(a));
}
function fleet(model,id){
  const {parts}=bakeModel(T,model,CAR_SHAPES[id]);
  return Object.fromEntries(Object.entries(parts).map(([k,g])=>{
    const data=g.attributes.position.array;
    g.dispose();
    return [k,data];
  }));
}

test('each BMW convertible owns its roof, including interrupted changes of car',()=>{
  const car=makeCar(ids[0]);
  const controllers=new Set();
  for(const id of ids){
    car.setType(id);
    const top=car.softTop;
    controllers.add(top);
    assert.equal(top.group,undefined);
    assert.ok(!top.closed&&!top.moving);
    assert.equal(top.toggle(()=>assert.fail(id+' stale callback')),true);
    top.update(2.3);
    assert.ok(top.moving);
    assert.equal(top.toggle(),undefined);
  }
  assert.equal(controllers.size,ids.length);
  for(const id of ids){
    car.setType(id);
    assert.ok(car.softTop.closed&&!car.softTop.moving);
    car.softTop.toggle();
    car.softTop.settle();
    assert.equal(car.softTop.group.parent,null);
    assert.equal(car.models[id].shell.getObjectByName(CAR_SHAPES[id].bmwRoof+' fixed quarters'),undefined);
  }
});

test('DHT is rigid, independently painted and only fitted to the E46 convertibles',()=>{
  const car=makeCar(e46[0]);
  for(const id of e46){
    car.setType(id);
    const model=car.models[id],{shell,paint,roof}=model;
    const top=car.softTop,stock=fleet(model,id);
    top.toggle();top.update(2);
    game.settings.appearance[id]={dht:true};
    car.syncHardtop(id);
    assert.ok(!car.softTop&&!top.closed&&!top.moving);
    assert.equal(top.group.parent,null);
    const dht=shell.dht;
    assert.ok(dht.parent);
    assert.notEqual(shell.hardtopPaint,paint);
    assert.equal(dht.getObjectByName('E46 aluminium shell').material,shell.hardtopPaint);
    assert.equal(shell.hardtopPaint.color.getHex(),0x818798);
    assert.equal(roof.color.getHex(),0x24314a);
    assert.equal(dht.children.filter(n=>n.name.endsWith(' lock')).length,4);
    near(box(dht).max.y,1.372,id);
    assert.deepEqual(fleet(model,id),stock);
    delete game.settings.appearance[id];
    car.syncHardtop(id);
    assert.equal(car.softTop,top);
    assert.equal(dht.parent,null);
    top.toggle();top.settle();
    assert.ok(box(dht.getObjectByName('E46 DHT rear glass')).max.x>
      box(top.group.getObjectByName('E46 rear glass')).max.x+.05);
  }
  for(const id of e93)assert.equal(car.models[id].shell.fitHardtop,undefined);
  for(const id of ['e46m3','e90','e91335i','e92335i','e92m3'])assert.equal(CAR_SHAPES[id].bmwRoof,undefined);
});

for(const id of ids)test(id+' opens the real deck and parks the complete roof below it',()=>{
  const isCloth=e46.includes(id),shape=CAR_SHAPES[id],prefix=shape.bmwRoof+' ';
  const player=makeCar(id,true),model=player.models[id],{shell,roof}=model,top=player.softTop;
  const stock=fleet(model,id),duration=isCloth?4.9:5.8;
  const closed=[];
  for(const [key,ids] of Object.entries(shape.rearModule)){
    assert.equal(new Set(ids).size,ids.length);
    assert.ok(ids.every(i=>i>=0&&3*i+2<shape.mesh[key].length));
  }
  top.toggle(end=>closed.push(end));top.update(duration);
  assert.ok(top.closed&&!top.moving);
  assert.deepEqual(closed,[true]);
  const part=name=>top.group.getObjectByName(prefix+name);
  const window=part('rear glass'),side=part('door glass'),front=part(isCloth?'canvas':'front panel skin');
  const lid=part('moving paint');
  assert.equal(front.material,roof);
  assert.ok(window.material.transparent&&side.visible);
  assert.equal(lid.geometry.attributes.position.count,shape.rearModule.paint.length*3);
  assert.equal(lid.material,model.paint);
  if(isCloth){
    assert.equal(part('moving tail'),undefined);
    assert.ok(roof.roughness>.8);
    near(box(front).max.y,1.372);
  }else{
    assert.equal(part('moving tail').material,player.tail);
    assert.equal(part('centre panel skin').material,roof);
    near(box(part('centre panel skin')).max.y,id==='e93m3'?1.392:id==='e93330i'?1.384:1.413);
  }
  const measureGlass=()=>{
    const p=window.geometry.attributes.position;
    const a=localPoint(shell,window,0),b=localPoint(shell,window,p.count-1);
    return [a,b,localPoint(shell,window,Math.floor(p.count/2))];
  };
  const initial=measureGlass(),glassLengths=initial.map((v,i)=>v.distanceTo(initial[(i+1)%3]));
  const profile=()=>[...localPoint(shell,front,0).toArray(),...localPoint(shell,lid,0).toArray(),
    ...localPoint(shell,window,0).toArray()];
  const poses=[profile()];
  assert.deepEqual(fleet(model,id),stock);
  assert.equal(top.toggle(end=>closed.push(end)),false);
  for(let i=1;i<100;i++){
    top.update(duration/100);
    const pts=measureGlass();
    for(let n=0;n<3;n++)near(pts[n].distanceTo(pts[(n+1)%3]),glassLengths[n],id+' glass at '+i);
    poses.push(profile());
    if(i===15)assert.ok(!side.visible&&!part('lid').visible);
    if(i===33&&isCloth){
      assert.ok(box(window).max.y>1.43);
      assert.ok(!part('lid').visible);
    }
    if(i===43&&!isCloth){
      assert.ok(box(part('centre panel skin')).max.y>1.58);
      assert.ok(box(front).max.z<-.5);
    }
    if(i===54){
      assert.ok(part('lid').visible&&box(part('moving seat')).max.y>1.5);
      assert.equal(part('moving seat').material,shell.getObjectByName(prefix+'stationary seat').material);
      assert.ok(box(shell.getObjectByName(prefix+'stationary seat')).max.y<1.25);
      assert.ok(shell.getObjectByName(prefix+'stationary paint'));
      if(!isCloth)assert.equal(shell.getObjectByName(prefix+'stationary tail').material,player.tail);
      assert.deepEqual(fleet(model,id),stock);
    }
    if(i>=88){
      assert.ok(box(window).max.y<(isCloth?.81:.94));
      assert.ok(box(front).max.y<(isCloth?.98:.83));
      assert.ok(box(front).max.z<-1.26);
    }
  }
  top.update(duration/100);
  assert.ok(!top.closed&&!top.moving&&!top.group.parent);
  assert.equal(shell.getObjectByName(prefix+'fixed quarters'),undefined);
  assert.deepEqual(closed,[true,false]);
  assert.deepEqual(fleet(model,id),stock);
  top.toggle();
  for(let i=99;i>=0;--i){
    top.update(duration/100);
    profile().forEach((v,j)=>near(v,poses[i][j],id+' reverse '+i));
  }
  assert.ok(top.closed&&!top.moving);
});
