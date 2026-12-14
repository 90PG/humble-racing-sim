import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {GameContext,CAR_SHAPES,CAR_ORDER,clamp,lerp,trafficMeshes} from '../src/js/application/runtime.mjs';

const read=name=>readFileSync(new URL('../src/'+name+'.js',import.meta.url),'utf8');
const T=new Function('window',read('vendor/three')+';return window.THREE')({});
const game=new GameContext();
game.scene=new T.Scene();
const {CAR_SPECS,CAR_PROTO,factoryWheel,vehicleWheels,tyreWidthMm,resetPowertrain}=game.simulation;
const renderer=name=>read('js/presentation/three-renderer/'+name);
const {makeCar,buildSpokeRim}=vm.runInNewContext(renderer('300-car-body').split('function contactShadow(')[0]+
  renderer('320-car-object')+'\n({makeCar,buildSpokeRim})',{
    T,game,settings:game.settings,clamp,lerp,CAR_ORDER,CAR_SHAPES,CAR_SPECS,factoryWheel,resetPowertrain,
    carColorOf:()=>0xffffff,contactShadow:()=>new T.Texture()
  });
const player=makeCar('e90'),{models}=player;
const mm=(metres,value,label)=>assert.ok(Math.abs(metres*1000-value)<.01,
  label+' expected '+value+' mm, got '+metres*1000+' mm');

test('E90 335i M-sport uses staggered 18-inch star wheels',()=>{
  const sp=CAR_SPECS.e90;
  assert.match(CAR_PROTO.e90,/335i M-sport.*18 英寸/);
  const face=game.simulation.wheelFace(sp,0);
  assert.equal(game.simulation.rimDesigns[face].letter,'A');
  assert.equal(game.simulation.rimDesigns[face].count,5);
  assert.equal(game.simulation.rimDesigns[face].paired,true);
  assert.ok(game.simulation.rimDesigns[face].intermediate);
  const {shell}=models.e90;
  shell.updateMatrixWorld(true);
  const body=new T.Box3().setFromObject(shell.children[0],true).getSize(new T.Vector3());
  mm(body.z,4520,'body length');
  mm(body.x,1817,'body width');
  mm(new T.Box3().setFromObject(shell,true).max.y,1421,'height above road');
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
  assert.deepEqual(rows.map(r=>r[0].slice(1,-1)),CAR_ORDER);
  for(const [i,id] of CAR_ORDER.entries()){
    const [,source,...data]=rows[i],sp=CAR_SPECS[id],shape=CAR_SHAPES[id];
    const names=data.pop().split(' · ');
    assert.equal(new Set(names).size,4,id+' four original faces in the design standard');
    for(const [i,label] of names.entries())assert.ok(label.startsWith('ABCD'[i]+' '),label);
    // Measure the built panels. Lamps, decals, spoilers and mirrors may extend beyond them.
    const {shell,roof}=models[id];
    shell.updateMatrixWorld(true);
    const bounds=node=>new T.Box3().setFromObject(node,true);
    const body=bounds(shell.children[0]);
    if(shape.spareDepth)body.union(bounds(shell.children.find(node=>node.geometry?.type==='CylinderGeometry')));
    const top=shell.children.find(node=>shape.cockpit?node.isGroup:node.material===roof);
    const length=body.max.z-body.min.z,width=body.max.x-body.min.x,height=bounds(top).max.y;
    assert.equal(mm(length),mm(sp.bodyLength),id+' rendered length');
    assert.equal(mm(width),mm(2*Math.max(...shape.body.map(a=>a[1]))),id+' rendered width');
    const profile=shape.windscreen?.[3]??Math.max(...shape.roofline.map(p=>p[1]));
    assert.equal(mm(height),mm(profile+(sp.rideLift||0)),id+' rendered height');
    const wheels=[factoryWheel(sp,0),factoryWheel(sp,1)];
    assert.match(source,/\]\(https:\/\//,id);
    assert.deepEqual(data,[
      [length,width,height].map(mm).join('×'),
      String(mm(sp.wheelbase)),sp.axleTracks.map(mm).join(' / '),
      wheels.map(a=>a.size).join(' · '),wheels.map(a=>a.j+'J').join(' / ')
    ],id);
  }
});

test('all rim profiles are distinct at the same size and clear the brake on a narrow 5J barrel',()=>{
  const {rimDesigns}=game.simulation,shapes=new Set();
  const radius=15*.0127,inner=radius-.01,width=5*.0254;
  for(const [id,design] of Object.entries(rimDesigns)){
    const g=buildSpokeRim(radius,inner,width,design,5);
    const {position:p,normal:n,color:tint}=g.attributes;
    assert.equal(tint.itemSize,4,id);
    assert.equal(tint.count,p.count,id);
    let bare=0,painted=0;
    for(let i=0;i<p.count;i++){
      const r=Math.hypot(p.getX(i),p.getZ(i)),y=p.getY(i);
      assert.ok(r<=radius+1e-7&&Math.abs(y)<=width/2+1e-7,id);
      if(r<inner-.001)assert.ok(y>=.024+.003,id+' axial clearance');
      assert.ok(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))>.999,id);
      if(tint.getW(i)===0)bare++;
      if(tint.getW(i)===1)painted++;
    }
    assert.ok(bare&&painted&&bare+painted===p.count,id+' paint mask');
    const key=createHash('sha256').update(p.array).digest('hex');
    assert.ok(!shapes.has(key),id+' repeats an existing face');
    shapes.add(key);
    g.dispose();
  }
});

test('representative alloys have the right number of visible spokes, including the E90 single blades',()=>{
  const {rimDesigns}=game.simulation;
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
  for(const [name,expected] of Object.entries({'oem-e90-A':15,deepMesh:20,broadSix:6,twinSix:12,bracedTwelve:12,sweptThree:3})){
    const radius=18*.0127;
    const mesh=new T.Mesh(buildSpokeRim(radius,radius-.01,8*.0254,rimDesigns[name],5));
    const samples=Array.from({length:720},(_,i)=>{
      const angle=i*Math.PI/360;
      ray.ray.origin.set(.74*radius*Math.cos(angle),.2,.74*radius*Math.sin(angle));
      return ray.intersectObject(mesh).length>0;
    });
    assert.equal(samples.filter((hit,i)=>hit&&!samples.at(i-1)).length,expected,name);
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
});

test('all alloy styles face outwards, with stationary brakes inside each barrel',()=>{
  const sim=game.simulation,id='e90',sp=CAR_SPECS[id],model=models[id],g=game.settings.setup[id];
  try{
    for(let style=0;style<sim.rimStyles.length;style++){
      Object.assign(g,{rimStyle:style,rimStep:1,rimF:8.5,rimR:9});
      game.settings.upgrades[id].b=2;
      sim.applySpec(id);
      player.syncWheels(id);
      for(const [i,w] of model.wheels.entries()){
        assert.equal(w.wheelKey.split('/').at(-2),sim.wheelFace(sp,style));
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
      }
    }
  }finally{
    Object.assign(g,{rimStyle:0,rimStep:0,rimF:0,rimR:0});
    game.settings.upgrades[id].b=0;
    sim.applySpec(id);
    player.syncWheels(id);
  }
});
