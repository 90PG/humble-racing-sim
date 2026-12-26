import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GameContext,CAR_SHAPES,CAR_ORDER} from '../src/js/application/runtime.mjs';
import {bindThree} from '../src/js/presentation/three-renderer/three-context.mjs';
import {createCarObject} from '../src/js/presentation/three-renderer/car-object.mjs';
import {s2000Header,s2000RainRail} from '../src/js/simulation/vehicle-dynamics/s2000-mesh.mjs';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const calibration=JSON.parse(read('reference/blueprints/Honda-S2000-AP1/docs/calibration.json'));
const T=new Function('window',read('src/vendor/three.js')+';return window.THREE')({});
bindThree(T);
const shape=CAR_SHAPES.s2000;

function assemble(lite=true){
  const game=new GameContext();
  game.scene=new T.Scene();
  const {CAR_SPECS,resetPowertrain,applySpec}=game.simulation;
  applySpec('s2000');
  const {makeCar}=createCarObject({game,settings:game.settings,CAR_ORDER,CAR_SPECS,resetPowertrain,
    carColorOf:()=>0xffffff,contactShadow:()=>new T.Texture()});
  const car=makeCar('s2000',lite);
  const model=car.models.s2000;
  model.shell.updateMatrixWorld(true);
  return {car,game,...model};
}

function faces(model){
  let total=0;
  for(const child of model.shell.children){
    if(child!==model.driver.group)child.traverseVisible(n=>{
      if(n.isMesh)total+=(n.geometry.index??n.geometry.attributes.position).count/3;
    });
  }
  return total;
}

function points(mesh){
  const g=mesh.geometry,p=g.attributes.position;
  return Array.from({length:(g.index??p).count},(_,i)=>
    new T.Vector3().fromBufferAttribute(p,g.index?g.index.getX(i):i));
}

// Cut the assembled skin at the drawing column. Skip the mirrors, seats
// and windscreen, which would otherwise obscure the upper door line.
function sectionAt(z){
  const {xyz,paint,grille,head,tail}=shape.mesh;
  const indices=[...paint,...grille,...head,...tail];
  const xs=[],ys=[];
  for(let i=0;i<indices.length;i+=3)for(let j=0;j<3;j++){
    const a=3*indices[i+j],b=3*indices[i+(j+1)%3];
    const t=(z-xyz[a+2])/(xyz[b+2]-xyz[a+2]);
    if(t>=0&&t<=1){
      xs.push(xyz[a]+(xyz[b]-xyz[a])*t);
      ys.push(xyz[a+1]+(xyz[b+1]-xyz[a+1])*t);
    }
  }
  return {left:-Math.min(...xs),right:Math.max(...xs),height:Math.max(...ys)};
}

test('AP1 plan matches the measured drawing widths through the nose, both axles and the tail',()=>{
  const [,,origin,,pixels,mm]=calibration.views.top;
  const errors=[];
  for(const [u,top,bottom] of calibration.plan){
    const {left,right}=sectionAt((origin-u)*mm/pixels);
    const expected=(bottom-top)*.5*mm/pixels;
    for(const width of [left,right]){
      const error=Math.abs(width-expected);
      assert.ok(error<22,'plan u='+u+' deviation '+error+' mm');
      errors.push(error);
    }
  }
  assert.ok(errors.reduce((s,x)=>s+x,0)/errors.length<10);
});

test('AP1 side silhouette follows the drawing and the cowl is free of diagonal creases',()=>{
  const [,,origin,ground,pixels,mm]=calibration.views.side;
  const errors=calibration.sideBody.map(([u,v])=>{
    const {height}=sectionAt((origin-u)*mm/pixels);
    return Math.abs(height-(ground-v)*mm/pixels);
  });
  assert.ok(Math.max(...errors)<23);
  assert.ok(errors.reduce((s,x)=>s+x,0)/errors.length<9);
  const {shell,paint}=assemble();
  const down=(x,z)=>new T.Raycaster(new T.Vector3(x,2,z),new T.Vector3(0,-1,0))
    .intersectObject(shell,true)[0];
  for(const side of [-1,1]){
    for(const group of [
      [[.1,.65],[.45,.69],[.58,.62],[.55,.54]],
      [[.72,.72],[.77,.68],[.71,.48],[.69,.42]]
    ]){
      const samples=group.map(([x,z])=>down(side*x,z));
      for(const {object,face} of samples){
        assert.equal(object.material,paint);
        assert.ok(face.normal.dot(samples[0].face.normal)>.999999);
      }
    }
  }
});

test('AP1 contact points use the exported rocker and front lip heights',()=>{
  const {simulation}=new GameContext(),spec=simulation.CAR_SPECS.s2000;
  const corners=simulation.bodyContactPoints(spec);
  assert.ok(corners.flat().every(Number.isFinite));
  const {xyz,paint}=shape.mesh;
  for(const [front,index] of [[true,0],[false,2]]){
    const ys=paint.filter(i=>front?xyz[i*3+2]>1200:Math.abs(xyz[i*3+2])<1200).map(i=>xyz[i*3+1]);
    const sill=Math.min(...ys)/1000;
    for(const i of [index,index+1])assert.ok(Math.abs(corners[i][1]+spec.cgHeight-sill)<1e-6);
  }
});

test('AP1 wings and lamp corners share their supporting plane and light anchors are on the lenses',()=>{
  const {shell,paint}=assemble();
  const hit=(side,dir,x,y)=>new T.Raycaster(new T.Vector3(side*x/1000,y/1000,3*dir),
    new T.Vector3(0,0,-dir)).intersectObject(shell,true)[0];
  for(const side of [-1,1]){
    for(const [dir,x,y,wing] of [
      [1,701,628,[[769,657],[796,618],[815,558],[815,681],[842,631]]],
      [-1,698,733,[[741,742],[750,808],[766,789],[759,834],[726,847],[695,853],[658,662],[745,691]]]
    ]){
      const lens=hit(side,dir,x,y);
      assert.notEqual(lens.object.material,paint);
      for(const [a,b] of wing){
        const panel=hit(side,dir,a,b);
        assert.equal(panel.object.material,paint);
        assert.ok(panel.face.normal.dot(lens.face.normal)>.999999,'split reflection at '+[a,b]);
        assert.ok(Math.abs(panel.point.sub(lens.point).dot(lens.face.normal))<.00001);
      }
    }
    for(const [x,y,z] of [shape.headCenter,shape.frontIndicator,shape.rearIndicator]){
      const dir=Math.sign(z),surface=hit(side,dir,x*1000,y*1000);
      assert.notEqual(surface.object.material,paint);
      const offset=dir*(z-surface.point.z);
      assert.ok(offset>.001&&offset<.003);
    }
  }
});

test('AP1 rear valance clears both recessed round finishers at the drawing positions',()=>{
  const {shell,paint}=assemble();
  const pipes=shell.getObjectByName('Silver surrounds');
  assert.ok(pipes,'missing exhaust sleeves');
  const sleeves=points(pipes);
  const [,,axis,ground,px,mm]=calibration.views.rear;
  const scale=1000*px/mm;
  const {rearCentres,archTop}=calibration.exhaust;
  function swatch(hit){
    const image=hit.object.material.map.image;
    const i=4*Math.floor(hit.uv.x*image.width);
    return image.data.slice(i,i+3);
  }
  for(const [u,v] of rearCentres){
    const tube=sleeves.filter(p=>p.x*(axis-u)>0);
    const box=new T.Box3().setFromPoints(tube);
    const tip=box.getCenter(new T.Vector3());
    tip.z=box.min.z;
    assert.ok(Math.abs(axis-tip.x*scale-u)<1&&Math.abs(ground-tip.y*scale-v)<1);
    assert.ok(box.max.z-box.min.z>.09&&box.max.z-box.min.z<.12);
    const rim=tube.filter(p=>p.z===tip.z);
    assert.equal(new Set(rim.map(p=>p.toArray().join())).size,8);
    assert.ok(rim.every(p=>Math.abs(p.distanceTo(tip)-.047)<.0001));
    // Rays must reach the recessed centre through the actual bumper opening.
    // The metallic edge and dark bore share the opaque trim batch.
    for(const angle of [0,35,-35]){
      const a=angle*Math.PI/180;
      const view=new T.Vector3(Math.sin(a),0,-Math.cos(a));
      const centre=tip.clone().add(new T.Vector3(0,0,.021));
      const ray=new T.Raycaster(centre.clone().add(view),view.negate());
      const [hit]=ray.intersectObject(shell,true);
      assert.ok(hit?.object.material.map&&hit.point.distanceTo(centre)<1e-5);
      assert.ok(Math.max(...swatch(hit))<32,'the throat must stay dark');
    }
    const edge=new T.Raycaster(new T.Vector3(tip.x+.041,tip.y,-3),new T.Vector3(0,0,1));
    const [lip]=edge.intersectObject(shell,true);
    assert.ok(lip.point.z-tip.z<.003&&Math.min(...swatch(lip))>175,'missing bright lip');
    const up=new T.Raycaster(new T.Vector3(tip.x,box.max.y+.001,tip.z),new T.Vector3(0,1,0));
    const [ceiling]=up.intersectObject(shell,true);
    assert.ok(ceiling&&ceiling.object.material!==paint&&ceiling.distance>.015);
    assert.ok(Math.abs(ground-ceiling.point.y*scale-archTop)<2);
  }
});

function latched(top,prefix){
  const seam=points(top.getObjectByName(prefix+' header seal'));
  for(const [x,y,z] of s2000Header)for(const sign of [-1,1]){
    const frame=new T.Vector3(sign*x,y,z).multiplyScalar(.001);
    assert.ok(seam.some(p=>p.distanceTo(frame)<1e-6),'gap along the windscreen');
  }
  assert.ok(Math.abs(new T.Box3().setFromObject(top,true).max.y-1.285)<1e-6);
}

test('AP1 canvas rolls into the rear curtain without a reversed facet, sharp diagonal or open seam',()=>{
  const top=assemble().car.softTop;
  top.toggle();
  top.settle();
  const vertices=name=>points(top.group.getObjectByName('AP1 '+name));
  const key=p=>p.toArray().join(',');
  const seams=new Set([...vertices('header seal'),...vertices('side seals')].map(key));
  const edges=new Map();
  // Flat-shaded parts duplicate their vertices. Match the actual positions
  // across the material boundaries, including both halves of the screen.
  for(const name of ['shell','canvas quarters','rear seam','vinyl window']){
    const pts=vertices(name);
    for(let i=0;i<pts.length;i+=3){
      const tri=pts.slice(i,i+3);
      const normal=T.Triangle.getNormal(...tri,new T.Vector3());
      assert.ok(normal.y>0,name+' faces inwards or has zero area');
      for(let j=0;j<3;j++){
        const a=tri[j],b=tri[(j+1)%3],id=[key(a),key(b)].sort().join('/');
        const edge=edges.get(id);
        if(!edge)edges.set(id,{a,b,normal,name});
        else{
          assert.ok(!edge.paired&&a.equals(edge.b)&&b.equals(edge.a),'invalid edge '+id);
          edge.paired=true;
          // The fabric is flush with the binding. The supporting bows
          // and the wrap around each quarter keep their visible ridges.
          const flush=name==='rear seam'&&edge.name==='canvas quarters';
          const limit=flush?0.1:25;
          assert.ok(normal.dot(edge.normal)>Math.cos(limit*Math.PI/180),'crease at '+id);
        }
      }
    }
  }
  const deck=Math.max(...s2000RainRail.map(p=>p[1]))/1000+.0001;
  for(const {a,b,paired} of edges.values()){
    if(!paired)assert.ok([a,b].every(p=>p.y<=deck||seams.has(key(p))),'gap in the canvas');
  }
});

test('AP1 windows lead the motor by half a second, the front bow clears the helmet and stows aft',()=>{
  const model=assemble(),top=model.car.softTop;
  const stack=model.shell.getObjectByName('AP1 folded hood');
  const events=[],done=closed=>events.push(closed);
  assert.equal(faces(model),666);
  assert.equal(top.toggle(done),true);
  assert.equal(top.toggle(done),undefined);
  top.update(5.99);
  assert.ok(top.moving);
  top.update(.01);
  latched(top.group,'AP1');
  assert.equal(faces(model),888);
  assert.ok(!stack.visible&&top.closed);
  const glass=top.group.getObjectByName('AP1 door glass');
  const rail=top.group.getObjectByName('AP1 folding rails');
  const header=top.group.getObjectByName('AP1 header seal');
  const closed=points(header);
  const panel=top.group.getObjectByName('AP1 shell');
  const frontPanel=points(panel).map(p=>p.z>-.452);
  const curtain=['canvas quarters','rear seam','vinyl window'].map(name=>top.group.getObjectByName('AP1 '+name));
  const probe=new T.Raycaster();
  probe.near=.0001;
  const maxY=obj=>Math.max(...points(obj).map(p=>p.y));
  const up=maxY(glass);
  assert.equal(top.toggle(done),false);
  let peak=0,vertical=false,back=false;
  for(let frame=1;frame<120;frame++){
    top.update(.05);
    if(frame===10){
      assert.ok(maxY(glass)<up-.08);
      assert.deepEqual(points(header),closed);
    }
    if(frame>23)assert.ok(!glass.visible);
    const arms=points(rail);
    for(let i=0;i<arms.length;i+=6){
      // Each mirrored face winds the opposite way.
      const end=arms[i].x>0?i+5:i+4;
      assert.ok(Math.abs(arms[i].distanceTo(arms[end])-.217)<1e-6);
    }
    const tips=points(header),height=maxY(header);
    peak=Math.max(height,peak);
    if(height>1.53&&tips.every(p=>p.z<-.57))vertical=true;
    if(vertical&&height<1.34&&tips.every(p=>p.z<-1.08))back=true;
    const skin=points(panel);
    const face=new T.Triangle(),near=new T.Vector3();
    for(let i=0;i<skin.length;i+=3){
      face.set(skin[i],skin[i+1],skin[i+2]);
      // Use the closed panel up to the pivot at 451 mm. The rear bow
      // itself shares its whole edge with the curtain.
      if(frame>=90&&frontPanel[i]&&frontPanel[i+1]&&frontPanel[i+2]){
        for(const [a,b] of [[face.a,face.b],[face.b,face.c],[face.c,face.a]]){
          probe.ray.origin.copy(a);
          probe.ray.direction.subVectors(b,a).normalize();
          probe.far=a.distanceTo(b)-.0001;
          assert.equal(probe.intersectObjects(curtain,false).length,0,'crossed rear hood at frame '+frame);
        }
      }
      for(const [x,y,z,r] of [[-.3,1.093,-.6,.16],[-.3,1.143,-.954,.02],[.3,1.143,-.954,.02]]){
        const centre=new T.Vector3(x,y,z);
        assert.ok(face.closestPointToPoint(centre,near).distanceTo(centre)>r,'contact at frame '+frame);
      }
    }
  }
  assert.ok(peak>1.55&&peak<1.7&&vertical&&back);
  top.update(.05);
  assert.deepEqual(events,[true,false]);
  assert.ok(stack.visible&&!top.moving&&!top.closed&&!top.group.parent);
  assert.equal(faces(model),666);
});

test('AP1 DHT closes the rear shelf, preserves the crease above the window and disables the fabric motor',()=>{
  const model=assemble(false),{car,game,shell,roof}=model;
  const fabric=car.softTop;
  fabric.toggle(()=>assert.fail('interrupted roof callback'));
  fabric.update(3);
  game.settings.appearance??={};
  game.settings.appearance.s2000={dht:true};
  car.syncHardtop('s2000');
  const dht=shell.dht;
  assert.ok(!car.softTop&&!fabric.closed&&!fabric.moving&&!fabric.group.parent);
  assert.ok(!shell.getObjectByName('AP1 folded hood').visible);
  latched(dht,'AP1 DHT');
  assert.equal(faces(model),912);
  const pillars=dht.getObjectByName('AP1 DHT pillars');
  assert.equal(pillars.material,roof);
  const window=dht.getObjectByName('AP1 DHT rear glass');
  assert.ok(window.material.transparent);
  // The lower edge must meet opaque trim before any ray reaches the painted boot.
  const liner=dht.getObjectByName('AP1 DHT rear lining');
  const edge=points(liner);
  const lower=points(window).filter(v=>v.y<1.04);
  assert.equal(new Set(lower.map(p=>p.x)).size,11);
  for(const p of lower)assert.ok(edge.some(q=>q.equals(p)));
  shell.updateMatrixWorld(true);
  for(const sign of [-1,1]){
    const lip=points(pillars).filter(p=>p.x*sign>0);
    const plane=new T.Plane().setFromCoplanarPoints(...lip.slice(0,3));
    assert.ok(lip.every(p=>Math.abs(plane.distanceToPoint(p))<1e-6));
    // The rear screen wraps close to the back edge of the door. Its
    // lower corner sits ahead of the soft top's rain rail on the AP1.
    const foot=lip.filter(p=>p.y<.965);
    const width=Math.max(...foot.map(p=>p.z))-Math.min(...foot.map(p=>p.z));
    assert.ok(width>.265&&width<.320);
    // A shallow line of sight through this corner used to reach the
    // far side of the painted deck through both faces of the glass.
    const yaw=sign*78*Math.PI/180,pitch=9*Math.PI/180;
    const dir=new T.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
    for(const [x,y,z] of [[.411,1.131,-1.077],[.05,1.070,-1.235],[.023,1.059,-1.259]]){
      const origin=new T.Vector3(sign*x,y,z).addScaledVector(dir,2);
      const hits=new T.Raycaster(origin,dir.clone().negate()).intersectObject(dht,true);
      assert.ok(hits[0]?.object===window&&hits[1]?.object===liner,'paint visible through the rear screen');
    }
    const corner=points(dht.getObjectByName('AP1 DHT shell')).filter(p=>p.x*sign>.41&&p.z<-.8);
    const band=new T.Plane().setFromCoplanarPoints(...corner.slice(-6,-3));
    assert.ok(corner.every(p=>Math.abs(band.distanceToPoint(p))<1e-6));
  }
  car.setType('nc1');
  assert.ok(car.softTop);
  car.setType('s2000');
  assert.ok(!car.softTop&&shell.dht===dht);
  delete game.settings.appearance.s2000;
  car.syncHardtop('s2000');
  assert.equal(car.softTop,fabric);
  assert.ok(!dht.parent&&shell.getObjectByName('AP1 folded hood').visible);
  assert.equal(faces(model),666);
});
