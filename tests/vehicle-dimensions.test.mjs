import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {GameContext,CAR_SHAPES,CAR_ORDER,clamp,lerp,trafficMeshes} from '../src/js/application/runtime.mjs';

const read=name=>readFileSync(new URL('../src/'+name+'.js',import.meta.url),'utf8');
const T=new Function('window',read('vendor/three')+';return window.THREE')({});
const game=new GameContext();
game.scene=new T.Scene();
const {CAR_SPECS,CAR_PROTO,factoryWheel,vehicleWheels,tyreWidthMm,resetPowertrain}=game.simulation;
const renderer=name=>read('js/presentation/three-renderer/'+name);
const makeCar=vm.runInNewContext(renderer('300-car-body').split('function contactShadow(')[0]+
  renderer('320-car-object')+'\nmakeCar',{
    T,game,settings:game.settings,clamp,lerp,CAR_ORDER,CAR_SHAPES,CAR_SPECS,factoryWheel,resetPowertrain,
    carColorOf:()=>0xffffff,contactShadow:()=>new T.Texture()
  });
const player=makeCar('e90'),{models}=player;
const mm=(metres,value,label)=>assert.ok(Math.abs(metres*1000-value)<.01,
  label+' expected '+value+' mm, got '+metres*1000+' mm');

test('E90 335i uses the factory 18-inch Sport Package on both axles',()=>{
  const sp=CAR_SPECS.e90;
  assert.match(CAR_PROTO.e90,/335i.*18 英寸运动套装/);
  assert.deepEqual(sp.tyreW,[225,255]);
  assert.deepEqual(sp.tyreProfile,[[40,18],[35,18]]);
  mm(sp.wheelbase,2760,'wheelbase');
  for(const i of [0,1]){
    const wheel=factoryWheel(sp,i);
    mm(wheel.halfTrack*2,[1500,1513][i],'track');
    mm(wheel.radius*2,[637.2,635.7][i],'outside diameter');
    mm(wheel.rimRadius*2,457.2,'rim diameter');
    mm(wheel.rimWidth,[203.2,215.9][i],'rim width');
  }
});

test('four rendered wheels match tyre sizes, track and physical contact points for every car',()=>{
  for(const id of CAR_ORDER){
    const sp=CAR_SPECS[id],model=models[id];
    const contacts=vehicleWheels(sp,()=> 'tarmac');
    assert.equal(model.wheels.length,4,id);
    model.wheelsGroup.updateMatrixWorld(true);
    for(const [i,w] of model.wheels.entries()){
      const axle=i>>1,side=i%2?1:-1,label=id+' wheel '+i;
      const [aspect,rim]=sp.tyreProfile[axle],width=sp.tyreW[axle];
      const diameter=aspect==null?sp.tyreDiameter*1000:25.4*rim+2*width*aspect/100;
      const [tyre,disc]=w.spin.children;
      const bounds=new T.Box3().setFromObject(tyre,true);
      const size=bounds.getSize(new T.Vector3()),centre=bounds.getCenter(new T.Vector3());
      const alloy=new T.Box3().setFromObject(disc,true).getSize(new T.Vector3());
      assert.equal(tyreWidthMm(id,axle?'R':'F'),width,label);
      mm(size.x,width,label+' section width');
      mm(size.y,diameter,label+' diameter');
      mm(size.z,diameter,label+' diameter');
      mm(alloy.y,rim*25.4,label+' rim');
      mm(alloy.x,factoryWheel(sp,axle).j*25.4,label+' rim width');
      assert.ok(alloy.x<=size.x,label+' rim within sidewalls');
      mm(bounds.min.y,0,label+' ground');
      mm(centre.x,side*sp.axleTracks[axle]*500,label+' half-track');
      mm(centre.z,(axle?-1:1)*sp.wheelbase*500,label+' axle');
      mm(centre.x,contacts[i].x*1000,label+' physical x');
      mm(centre.z+sp.wheelbase*(.5-sp.wdF),contacts[i].z*1000,label+' physical z');
    }
  }
});

test('street cars sample both axle widths on a bank and reuse the stationary plane',()=>{
  const samples=[],origin={x:0,y:0,z:0};
  const fleet=trafficMeshes({T,scene:new T.Scene(),models,shapes:CAR_SHAPES,capacity:1,shadow:new T.Texture(),
    ground(x,z){samples.push([x,z]);return .08*x+.12*z}});
  try{
    for(const type of CAR_ORDER){
      const car={...origin,type,fx:0,fz:1,pitch:0,yaw:0,style:0,edge:{from:0},halfWidth:1,halfLength:2.5};
      samples.length=0;
      fleet.render([car],origin,0,0);
      fleet.render([car],origin,1,0);
      assert.equal(samples.length,4,type);
      for(const [i,[x,z]] of samples.entries()){
        const {pivot}=models[type].wheels[i];
        mm(x,pivot.position.x*1000,type+' x');
        mm(z,pivot.position.z*1000,type+' z');
      }
      assert.ok(Math.abs(car.roadPlane.roll-Math.atan(.08))<1e-8,type);
      assert.ok(Math.abs(car.roadPlane.pitch+Math.atan(.12))<1e-8,type);
    }
  }finally{fleet.dispose()}
});

// Clip the real shell and liner triangles to the tyre's width before checking
// clearance in the axle plane. Using the widest and tallest options together
// bounds every combination even when those sizes belong to different packages.
function clipX(vertices,side,edge){
  const result=[];
  for(const [i,a] of vertices.entries()){
    const b=vertices[(i+1)%vertices.length];
    if(side*(a.x-edge)>=0)result.push(a);
    if((a.x-edge)*(b.x-edge)<0)result.push(a.clone().lerp(b,(edge-a.x)/(b.x-a.x)));
  }
  return result;
}
test('tyres clear shell, floor and wheel wells from lock to lock at stock and minimum ride height',()=>{
  const origin=new T.Vector3(),rotation=new T.Matrix4();
  for(const id of CAR_ORDER){
    const spec=CAR_SPECS[id],shape=CAR_SHAPES[id],shell=models[id].shell;
    const sets=game.simulation.wheelSets(spec);
    for(const axle of [0,1]){
      const base=factoryWheel(spec,axle),z=spec.wheelbase*(axle?-.5:.5);
      const radius=Math.max(...sets.map(s=>s.axles[axle].radius));
      const half=Math.max(...sets.map(s=>s.axles[axle].width))/2;
      const parts=shape.archLiners||shape.cockpit||id==='gryaris'?2:1;
      const triangles=[];
      for(const mesh of shell.children.slice(0,parts)){
        const p=mesh.geometry.attributes.position;
        for(let i=0;i<p.count;i+=3){
          const tri=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(p,i+j));
          if(tri.every(a=>a.x<base.halfTrack-.6)||tri.every(a=>a.z<z-.6)||tri.every(a=>a.z>z+.6))continue;
          triangles.push(tri);
        }
      }
      for(const drop of [0,.02,.04]){
        origin.set(base.halfTrack,base.radius+drop-shell.position.y,z);
        const steps=axle?0:13;
        for(let n=-steps;n<=steps;n++){
          rotation.makeRotationY(spec.maxSteer*n/13);
          let gap=Infinity;
          for(const tri of triangles){
            const local=tri.map(p=>p.clone().sub(origin).applyMatrix4(rotation));
            const strip=clipX(clipX(local,1,-half),-1,half);
            for(const [k,a] of strip.entries()){
              const b=strip[(k+1)%strip.length],dz=b.z-a.z,dy=b.y-a.y;
              const t=clamp(-(a.z*dz+a.y*dy)/(dz*dz+dy*dy||1),0,1);
              gap=Math.min(gap,Math.hypot(a.z+t*dz,a.y+t*dy)-radius);
            }
          }
          assert.ok(Number.isFinite(gap)&&gap>.001,id+' axle '+axle+' drop '+drop+' steer '+n+' gap '+gap);
        }
      }
    }
  }
});

test('changing wheels keeps rolling speed, disposes old parts, and leaves traffic at stock',()=>{
  const sim=game.simulation,id='e90',g=game.settings.setup[id],model=models[id];
  function baked(){
    const fleet=trafficMeshes({T,models,shapes:CAR_SHAPES,scene:new T.Scene(),capacity:1,shadow:new T.Texture(),ground:()=>0});
    try{
      const car={x:0,y:0,z:0,type:id,fx:0,fz:1,pitch:0,yaw:0,style:0,edge:{from:0},halfWidth:1,halfLength:2.5};
      fleet.render([car],car,0,0);
      const geo=fleet.meshes.find(m=>m.name==='Traffic e90 trim').geometry;
      return ['position','color'].map(k=>geo.attributes[k].array.slice());
    }finally{fleet.dispose()}
  }
  const stock=baked();
  try{
    player.wheelOmega.fill(20/.318);
    Object.assign(g,{rimStep:1,wF:1,wR:1,rimStyle:4});
    sim.applySetup(id);
    player.syncWheels(id);
    for(const [i,w] of model.wheels.entries()){
      const fit=CAR_SPECS[id].wheelFit.axles[i>>1];
      assert.ok(Math.abs(player.wheelOmega[i]*w.rolling-20)<1e-9);
      assert.equal(w.radius,fit.radius);
      assert.equal(w.width,fit.width);
      assert.notEqual(w.rubber.geometry,w.stock.tyre);
      assert.notEqual(w.alloy.geometry,w.stock.rim);
      w.pivot.position.y+=.05;
      w.pivot.rotation.y=.25;
      w.spin.rotation.x=.4;
    }
    model.rim.color.set(0xff00ff);
    assert.deepEqual(baked(),stock);
    const wheel=model.wheels[0];
    let freed=0;
    for(const mesh of [wheel.rubber,wheel.alloy])mesh.geometry.addEventListener('dispose',()=>freed++);
    g.rimStyle=1;
    sim.applySetup(id);
    player.syncWheels(id);
    assert.equal(freed,2);
  }finally{
    Object.assign(g,{rimStep:0,wF:0,wR:0,rimStyle:0});
    sim.applySetup(id);
    player.syncWheels(id);
    for(const w of model.wheels){
      assert.equal(w.rubber.geometry,w.stock.tyre);
      assert.equal(w.alloy.geometry,w.stock.rim);
      w.pivot.position.y=w.radius;w.pivot.rotation.y=0;w.spin.rotation.x=0;
    }
    player.setColor(id);
  }
});

test('the design standard lists one matching reference and wheel package per vehicle',()=>{
  const doc=readFileSync(new URL('../reference/车辆设计规范.md',import.meta.url),'utf8');
  const rows=doc.split('\n').filter(line=>line.startsWith('| `')).map(row=>row.split('|').slice(1,-1).map(v=>v.trim()));
  const mm=m=>+(m*1000).toFixed(2);
  const faces={five:'五辐',six:'六辐',seven:'七辐',split:'双五辐',multi:'十辐',rally:'拉力'};
  assert.deepEqual(rows.map(r=>r[0].slice(1,-1)),CAR_ORDER);
  for(const [i,id] of CAR_ORDER.entries()){
    const [,source,...data]=rows[i],sp=CAR_SPECS[id],{body,cabin,roofline=[]}=CAR_SHAPES[id];
    const height=Math.max(cabin[1][0],...roofline.map(p=>p[1]))+(sp.rideLift||0);
    const wheels=[factoryWheel(sp,0),factoryWheel(sp,1)];
    assert.match(source,/\]\(https:\/\//,id);
    assert.deepEqual(data,[
      [sp.bodyLength,2*Math.max(...body.map(a=>a[1])),height].map(mm).join('×'),
      String(mm(sp.wheelbase)),sp.axleTracks.map(mm).join(' / '),
      wheels.map(a=>a.size).join(' · '),wheels.map(a=>a.j+'J').join(' / '),
      faces[game.simulation.wheelFace(sp,0)]
    ],id);
  }
});

test('all six alloy styles face outwards, with stationary brakes inside each barrel',()=>{
  const sim=game.simulation,id='e90',sp=CAR_SPECS[id],model=models[id],g=game.settings.setup[id];
  const faces=new Set();
  try{
    for(let style=1;style<sim.rimStyles.length;style++){
      Object.assign(g,{rimStyle:style,rimStep:1,rimF:8.5,rimR:9});
      game.settings.upgrades[id].b=2;
      sim.applySpec(id);
      player.syncWheels(id);
      for(const [i,w] of model.wheels.entries()){
        const axle=sp.wheelFit.axles[i>>1],p=w.alloy.geometry.attributes.position;
        assert.equal(w.brake.parent,w.pivot);
        assert.equal(w.alloy.parent,w.spin);
        const dir=new T.Vector3(0,1,0).applyQuaternion(w.alloy.quaternion);
        assert.ok(dir.x*w.side>.999);
        const bounds=new T.Box3().setFromBufferAttribute(p);
        mm(bounds.max.y-bounds.min.y,axle.j*25.4,'rim width');
        let back=Infinity,outer=0,depth=-Infinity,cap=-Infinity;
        for(let k=0;k<p.count;k++){
          const r=Math.hypot(p.getX(k),p.getZ(k));
          if(r<axle.innerRadius-.001)back=Math.min(back,p.getY(k));
          if(r<.001)cap=Math.max(cap,p.getY(k));
        }
        assert.ok(cap>0&&cap<bounds.max.y,'centre cap is inset into the outer face');
        const brake=w.brake.geometry.attributes.position;
        for(let k=0;k<brake.count;k++){
          outer=Math.max(outer,Math.hypot(brake.getX(k),brake.getZ(k)));
          depth=Math.max(depth,brake.getY(k));
        }
        assert.ok(Number.isFinite(back)&&back-depth>.003,'brake behind spokes');
        mm(axle.innerRadius-outer,1000*axle.brakeGap,'radial clearance');
        if(!i)faces.add(p.count);
      }
    }
    assert.equal(faces.size,6);
  }finally{
    Object.assign(g,{rimStyle:0,rimStep:0,rimF:0,rimR:0});
    game.settings.upgrades[id].b=0;
    sim.applySpec(id);
    player.syncWheels(id);
  }
});
