import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=file=>readFileSync(new URL('../src/'+file,import.meta.url),'utf8');
const T=new Function('window',read('vendor/three.js')+';return window.THREE')({});
const {plane,field,mark,pose,paved,grade,build,marks,makePlaneMesh,shaft}=new Function('T',
  read('data/nz-172.js')+read('js/presentation/three-renderer/322-cessna.js')+read('js/world/062-nz-landmarks.js')+'\n'+read('js/world/062-nzpp.js')+
  ';return {makePlaneMesh,shaft:NZ172_SHAFT,plane:nzCessna172,field:NZPP,mark:nzppMark,pose:nzppPose,paved:nzppPavement,grade:nzppGrade,build:nzppScenery,marks:NZ_EXTRA_LANDMARKS}')(T);

test('Cessna 172 dimensions, wheel datum and independent propeller',()=>{
  const box=new T.Box3(),prop=new T.Box3();
  const collect=b=>(g,c,x=0,y=0,z=0)=>{
    g.computeBoundingBox();
    b.union(g.boundingBox.translate(new T.Vector3(x,y,z)));
    assert.ok(g.attributes.normal.array.every(Number.isFinite));
    g.dispose();
  };
  plane(collect(box),collect(prop));
  const size=box.getSize(new T.Vector3());
  assert.ok(Math.abs(box.min.y)<.002);
  assert.ok(Math.abs(size.x-11)<.01&&Math.abs(size.y-2.72)<.01&&Math.abs(size.z-8.28)<.01);
  assert.ok(prop.min.y>.1&&Math.abs(prop.getCenter(new T.Vector3()).y-shaft[0])<1e-5);
});

test('NZPP entry and landing strip share the national map and pavement datum',()=>{
  assert.ok(marks.includes(mark)&&mark.aliases.includes('NZPP'));
  const {point,yaw}=pose(mark.x,mark.z);
  assert.ok(paved(point.x,point.z));
  assert.equal(point.y,field.y);
  assert.ok(Math.abs(yaw-Math.atan2(field.stand.x-field.entry.x,field.stand.z-field.entry.z))<1e-6);
  assert.equal(pose(0,0),null);
  assert.equal(grade(0,0,20),20);
  assert.equal(paved(184156,-64000),false);
  for(let i=0;i<=100;i++){
    const x=184084-39*i/100,z=-64635+1457*i/100;
    assert.ok(paved(x,z)&&paved(x+22,z+22*39/1457)&&!paved(x+24,z));
    assert.ok(Math.abs(grade(x,z,40)-field.y)<.04);
  }
  for(const line of field.taxi)for(const [x,z] of line)assert.ok(paved(field.x+x,field.z+z));
  const layers=new Set();
  const check=g=>{assert.ok(g.attributes.position.array.every(Number.isFinite));g.dispose()};
  build(check,(layer,g)=>{layers.add(layer);check(g)});
  assert.equal(layers.size,4);
});

test('172S flat shading, gear spacing and propeller clearance from POH Fig. 1-1',()=>{
  let faces=0;
  const wheels=new Map();
  const rotor=new T.Box3();
  plane(g=>{
    const {position:p,normal:n}=g.attributes;
    faces+=p.count/3;
    for(let i=0;i<p.count;i+=3){
      const v=[0,1,2].map(k=>new T.Vector3().fromBufferAttribute(p,i+k));
      const tri=new T.Triangle(...v);
      assert.ok(tri.getArea()>1e-9);
      for(let j=i;j<i+3;j++){
        assert.ok(tri.getNormal(new T.Vector3()).dot(new T.Vector3().fromBufferAttribute(n,j))>.99999);
      }
      if(g.name==='Propeller')v.forEach(point=>rotor.expandByPoint(point));
      if(g.name==='Wheels'||g.name==='NoseWheel')for(const point of v){
        const key=Math.round(point.x);
        if(!wheels.has(key))wheels.set(key,new T.Box3());
        wheels.get(key).expandByPoint(point);
      }
    }
    g.dispose();
  });
  assert.ok(faces<=1600);
  assert.equal(wheels.size,3);
  const center=i=>wheels.get(i).getCenter(new T.Vector3());
  for(const i of [-1,1]){
    assert.ok(Math.abs(center(0).z-center(i).z-65*.0254)<1e-5);
    assert.equal(wheels.get(i).min.y,0);
  }
  assert.equal(wheels.get(0).min.y,0);
  assert.ok(Math.abs(center(1).x-center(-1).x-100.5*.0254)<1e-5);
  assert.ok(Math.abs(rotor.min.y-11.25*.0254)<1e-5);
  assert.ok(Math.abs((rotor.max.y-rotor.min.y)/Math.cos(shaft[2])-76*.0254)<1e-5);
});

test('172S traced side stations and wing tip height',()=>{
  const points=[];
  plane(g=>{
    if(g.name==='Airframe'){
      const p=g.attributes.position;
      for(let i=0;i<p.count;i++)points.push(new T.Vector3().fromBufferAttribute(p,i));
    }
    g.dispose();
  });
  const scale=753/8.28;
  // POH side.png, unscaled source pixels, axle (292,275).
  for(const [u,roof,belly] of [[101,137,198],[161,133,217],[220,116,224],
      [429,153,227],[482,154,226],[642,148,221],[690,182,219],[747,191,206]]){
    const section=points.filter(p=>Math.abs(292-(p.z+.35)*scale-u)<.05&&Math.abs(p.x)<.6);
    assert.ok(section.length>0);
    const y=section.map(p=>275-p.y*scale);
    assert.ok(Math.abs(Math.min(...y)-roof)<1.5,'roof at '+u);
    assert.ok(Math.abs(Math.max(...y)-belly)<1.5,'belly at '+u);
  }
  // Wing tip upper edge in side.png (row 89), independent of the hub.
  for(const side of [-1,1]){
    const wing=points.filter(p=>p.x*side>5);
    const top=Math.max(...wing.map(p=>p.y));
    assert.ok(Math.abs(275-top*753/8.28-89)<1);
  }
});

test('172S rotor spins clockwise to pilot and blades clear the cowling over a revolution',()=>{
  const model=makePlaneMesh();
  const blades=model.surfaces.Propeller.geometry.attributes.position;
  const tip=new T.Vector3(),p=new T.Vector3();
  for(let i=0;i<blades.count;i++){
    p.fromBufferAttribute(blades,i);
    if(p.y>tip.y)tip.copy(p);
    assert.ok(Math.hypot(p.x,p.y)<=.96521);
    // At the upper blade the forward edge travels toward -X.
    if(Math.abs(Math.abs(p.y)-.49)<.0001&&Math.abs(p.x)>.05)
      assert.ok(p.x*p.y*p.z<0);
  }
  const pilot=new T.PerspectiveCamera(),front=new T.PerspectiveCamera();
  for(const camera of [pilot,front]){
    camera.position.set(0,shaft[0],camera===pilot?-4:6);
    camera.lookAt(model.shaft.position);
    camera.updateMatrixWorld();
  }
  model.spin(.125,60);
  const turned=model.prop.localToWorld(tip.clone());
  assert.ok(turned.clone().project(pilot).x>0);
  assert.ok(turned.clone().project(front).x<0);
  let lowest=Infinity;
  const body=model.surfaces.Airframe.geometry;
  // A separating plane normal to the shaft proves clearance for every
  // triangle, including the roots, between the sampled rotation angles.
  model.root.updateMatrixWorld();
  const inverse=model.shaft.matrixWorld.clone().invert();
  const rear=body.attributes.position;
  let cowlFront=-Infinity;
  for(let i=0;i<rear.count;i++)
    cowlFront=Math.max(cowlFront,p.fromBufferAttribute(rear,i).applyMatrix4(inverse).z);
  for(let i=0;i<blades.count;i++)assert.ok(blades.getZ(i)>cowlFront,[blades.getZ(i),cowlFront].join('/'));
  assert.ok(Math.abs(tip.z)<1e-5);
  model.reset();
  for(let i=0;i<360;i++){
    model.spin(1/360,60);
    model.root.updateMatrixWorld();
    for(let j=0;j<blades.count;j++){
      p.fromBufferAttribute(blades,j).applyMatrix4(model.prop.matrixWorld);
      lowest=Math.min(lowest,p.y);
    }
  }
  assert.ok(Math.abs(lowest-11.25*.0254)<1e-5);
  model.spin(1/30,2700);
  assert.ok(model.blur.visible&&!model.surfaces.Propeller.visible);
  model.reset();
  assert.ok(!model.blur.visible&&model.surfaces.Propeller.visible);
});

test('172S plan-view tail edges, left red / right green lamps, and flight gear match',async()=>{
  const {AIR_SPECS}=await import('../src/js/simulation/flight/aircraft-specs.mjs');
  const {surfaces}=makePlaneMesh();
  const {position,color}=surfaces.Airframe.geometry.attributes;
  const lamps=new Set();
  for(let i=0;i<position.count;i++){
    const x=position.getX(i);
    if(Math.abs(x)<5.49)continue;
    const rgb=new T.Color().fromBufferAttribute(color,i).getHex();
    if(rgb===0xff281c||rgb===0x00bf76)lamps.add(Math.sign(x)*rgb);
  }
  assert.deepEqual(lamps,new Set([0xff281c,-0x00bf76]));
  for(const [part,x,u] of [['Airframe',1.57,502],['Elevator',.22,569],['Elevator',1.61,557]]){
    const mesh=surfaces[part],p=mesh.geometry.attributes.position;
    assert.ok(Array.from({length:p.count},(_,i)=>i).some(i=>
      Math.abs(p.getX(i)-x)<.001&&Math.abs(51+((292-51)*8.28/753-.35-p.getZ(i)-mesh.position.z)*752/11-u)<.01));
  }
  for(const g of AIR_SPECS.sk172.gear){
    const m=surfaces[g.steer?'NoseWheel':'Wheels'];
    const p=m.geometry.attributes.position;
    assert.ok(Math.abs(m.position.z-g.z)<.001);
    const contact=[];
    for(let i=0;i<p.count;i++)if(Math.abs(p.getY(i)+m.position.y)<.0001&&Math.abs(p.getX(i)-g.x)<.1)
      contact.push(p.getX(i));
    assert.ok(Math.abs((Math.min(...contact)+Math.max(...contact))/2-g.x)<.001);
  }
});

test('172S spinner apex, propeller inclination and control surface directions',()=>{
  const model=makePlaneMesh(),point=new T.Vector3();
  model.root.updateMatrixWorld();
  const pixels=(name)=>{
    const mesh=model.surfaces[name],p=mesh.geometry.attributes.position,points=[];
    for(let i=0;i<p.count;i++){
      point.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);
      points.push([292-(point.z+.35)*753/8.28,151.6-(point.y-shaft[0])*753/8.28]);
    }
    return points;
  };
  const spinner=pixels('Spinner'),blades=pixels('Propeller');
  const apex=spinner.reduce((a,b)=>a[0]<b[0]?a:b);
  assert.ok(Math.abs(apex[0]-51)<.1&&Math.abs(apex[1]-148)<.3);
  const top=blades.reduce((a,b)=>a[1]<b[1]?a:b),bottom=blades.reduce((a,b)=>a[1]>b[1]?a:b);
  assert.ok(Math.abs(top[0]-90)<1&&Math.abs(bottom[0]-69)<1);
  assert.ok(Math.abs(top[1]-66)<2&&Math.abs(bottom[1]-236)<3);
  model.update(.1,{throttle:1,speed:0,onGround:true},{flaps:1,roll:.4,pitch:.3,yaw:1});
  assert.ok(model.surfaces.Flap.rotation.x<0&&model.surfaces.Elevator.rotation.x>0);
  assert.ok(model.surfaces.Rudder.rotation.y<0);
  assert.ok(model.surfaces.PortAileron.rotation.x*model.surfaces.StarboardAileron.rotation.x<0);
});

test('172S control stops, right trim tab, tail span and fixed-pitch RPM',()=>{
  const m=makePlaneMesh(),s=m.surfaces;
  const close=(r,d)=>assert.ok(Math.abs(r*180/Math.PI-d)<.001);
  const angle=mesh=>2*Math.acos(mesh.quaternion.w);
  assert.equal(s.ElevatorTab.parent,s.Elevator);
  const tab=new T.Box3().setFromObject(m.root.getObjectByName('ElevatorTab'));
  assert.ok(tab.max.x<0&&tab.min.x>-1.7272);
  const p=s.Airframe.geometry.attributes.position;
  const tail=[];
  for(let i=0;i<p.count;i++)if(p.getZ(i)<-4)tail.push(p.getX(i));
  assert.ok(Math.abs(Math.max(...tail)-Math.min(...tail)-136*.0254)<1e-5);
  for(const sign of [1,-1]){
    m.update(10,{speed:0,airspeed:0,onGround:true,throttle:1},
      {pitch:sign,roll:sign,yaw:sign,tab:sign,flaps:1/3});
    close(s.Elevator.rotation.x,sign>0?28:-23);
    close(angle(s.ElevatorTab),sign>0?22:19);
    close(angle(s.Rudder),17+44/60);
    close(angle(s.PortAileron),sign>0?20:15);
    close(angle(s.StarboardAileron),sign>0?15:20);
    close(s.Flap.rotation.x,-10);
    close(s.NoseWheel.rotation.y,sign*10);
    assert.ok(m.rpm>=2300&&m.rpm<=2400);
  }
  m.reset();
  close(angle(s.ElevatorTab),0);
});
