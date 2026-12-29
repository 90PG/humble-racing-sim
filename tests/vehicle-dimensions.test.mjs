import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {GameContext,CAR_SHAPES,CAR_ORDER,clamp,lerp,trafficMeshes} from '../src/js/application/runtime.mjs';
import {exhaustLayouts,nativeExhausts} from '../src/js/simulation/vehicle-dynamics/exhausts.mjs';
import {nc1Mesh,nc2Mesh,nc3Mesh} from '../src/js/simulation/vehicle-dynamics/nc-mesh.mjs';
import {bindThree} from '../src/js/presentation/three-renderer/three-context.mjs';
import {createCarObject} from '../src/js/presentation/three-renderer/car-object.mjs';
import {buildSpokeRim} from '../src/js/presentation/three-renderer/car-body.mjs';

test('stock trucks keep a single NZ livestock load across frames and re-entry',()=>{
  const {loads,pick}=models.stocktruck.shell.livestock;
  const counts={empty:0,sheep:0,cattle:0,pigs:0};
  for(let i=0;i<100000;i++)counts[pick((i+.5)/100000)]++;
  assert.equal(counts.empty,20000);
  for(const [kind,head] of Object.entries({sheep:23583000,cattle:9516000,pigs:243600})){
    assert.ok(Math.abs(counts[kind]-80000*head/33342600)<1,kind);
    const b=new T.Box3().setFromObject(loads[kind],true);
    const {deck,loadFront,loadRear}=CAR_SHAPES.stocktruck.commercial;
    assert.ok(b.min.y>=deck-1e-6&&b.max.y<CAR_SPECS.stocktruck.dimensions.height/1000&&b.min.z>=loadRear+.08-1e-6&&b.max.z<=loadFront-.08+1e-6,kind);
    assert.ok(Math.max(b.max.x,-b.min.x)<=1.17+1e-6,kind);
  }
  const fleet=trafficMeshes({T,scene:new T.Scene(),models,shapes:CAR_SHAPES,capacity:5,shadow:new T.Texture(),ground:()=>0});
  try{
    const cars=[...Object.keys(counts),undefined].map((livestock,id)=>({id,livestock,type:'stocktruck',
      x:id*10,z:0,at:0,fx:0,fz:1,yaw:0,style:0,edge:{from:0},halfWidth:1.25,halfLength:4.5}));
    const origin={x:0,z:0};
    fleet.render(cars,origin,0,0);
    const chosen=pick((Math.imul(cars[4].profileId??cars[4].id,2654435761)>>>0)/4294967296);
    assert.ok(Object.hasOwn(counts,chosen));
    fleet.render([],origin,1,0);
    fleet.render(cars,origin,2,0);
    assert.equal(cars[4].livestock,undefined);
    for(const kind of Object.keys(loads)){
      const batch=fleet.meshes.find(m=>m.name==='Traffic stocktruck '+kind);
      assert.equal(batch.count,chosen===kind?2:1);
    }
  }finally{fleet.dispose()}
});

const read=name=>readFileSync(new URL('../src/'+name+'.js',import.meta.url),'utf8');
const T=new Function('window',read('vendor/three')+';return window.THREE')({});
bindThree(T);
const game=new GameContext();
game.scene=new T.Scene();
const {CAR_SPECS,CAR_PROTO,factoryWheel,vehicleWheels,tyreWidthMm,resetPowertrain}=game.simulation;
const {makeCar}=createCarObject({
  game,settings:game.settings,CAR_ORDER,CAR_SPECS,resetPowertrain,
  carColorOf:()=>0xffffff,contactShadow:()=>new T.Texture()
});
const player=makeCar('e90'),{models}=player;
const e9xModels=[
  'e90','e90323','e90m3','e91325i','e91330i','e91335i',
  'e92325i','e92330i','e92335i','e92335d','e92m3','e93325i','e93330i','e93335i','e93m3'
];
const gc8Models=['gc8wrx','gc8sti','gc8r'];
const vaModels=['wrxsti','wrx'];
const miniDrawing={r53jcw:'r53',r56jcw:'r56',f56jcw:'f56'};
const miniHatches=[...Object.values(miniDrawing),...Object.keys(miniDrawing)];
const cp9aModels=['evo5','evo6'];
const rx8Models=CAR_ORDER.filter(id=>id.startsWith('rx8'));
const swiftModels=['city13','zc31s'];
const swiftSport6MT=['zc32s','zc33s'];
const toyota86=['gt86','gr86'];
const toyotaHybrids=['hybrid12','nhw20','liftback10'];
const golfModels=['gti7','golf7r'];
const ncModels=['nc1','nc2','nc'];
const ndCloth=['nd115','nd120','nd215','nd220','nd315','nd320','nd','nd12r'];
const ndRF=['nd1rf','nd2rf','nd3rf'];
const ndModels=[...ndCloth,...ndRF];
const integraB18Models=['dc2r96','dc2','db8r96','db8'];
// Both model years use the same four-view drawings for each body style.
const integraDrawing={dc2r96:'dc2',db8r96:'db8',dc5raunz:'dc5'};
const typeSModels=['dc5s','dc5saunz'];
const earlyTypeR=['dc5','dc5raunz'];
const dc5Models=[...earlyTypeR,'dc5fl','dc5is',...typeSModels];
const dc5Lift=id=>(id==='dc5is'||id==='dc5raunz') ? .015 : typeSModels.includes(id) ? .01 : 0;
const typeSDrawings=points=>({dc5s:points,dc5saunz:points});
const efModels=['ef8','ef9'];
const ek9Models=['ek9','ek9race','ek9fl','ek9flrace','ek9rx'];
const ep3Models=['ep3','ep3fl'];
const fitModels=['fit01','fit08','fit14','fit20'];
const mm=(metres,value,label)=>assert.ok(Math.abs(metres*1000-value)<.01,
  label+' expected '+value+' mm, got '+metres*1000+' mm');

test('EF8 fastback and EF9 hatch retain distinct rear glazing, wheel tracks and SiR hardware',()=>{
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
  for(const [id,wb,track] of [['ef8',2300,1455],['ef9',2500,1445]]){
    const sp=CAR_SPECS[id],{shell,roof}=models[id];
    mm(sp.wheelbase,wb,id);
    mm(factoryWheel(sp,0).halfTrack,720,id);
    mm(factoryWheel(sp,1).halfTrack,track/2,id);
    assert.deepEqual(sp.gears,[3.166,2.052,1.416,1.103,.87]);
    assert.equal(sp.final,4.266);
    assert.equal(sp.steering.assist,'manual');
    assert.deepEqual([sp.brakes.front.diameter,sp.brakes.rear.diameter],[262,239]);
    assert.ok(nativeExhausts.has(id)&&exhaustLayouts[id].length===2);
    assert.equal(shell.getObjectByName('Mirror housings').material,models[id].paint);
    shell.updateMatrixWorld(true);
    ray.ray.origin.set(0,2,-1);
    const top=ray.intersectObject(shell)[0].object.material;
    if(id==='ef9')assert.equal(top,roof);
    else assert.equal(top.roughness,.19);
    // A moving light should not reveal a diagonal across the flat bonnet.
    const normals=[];
    for(const x of [.02,.18,.39])for(const z of [1.16,1.45,1.64]){
      ray.ray.origin.set(x,2,z);
      normals.push(ray.intersectObject(shell.children[0])[0].face.normal);
    }
    assert.ok(normals.every(n=>n.dot(normals[0])>.99999),id+' bonnet');
  }
});

// Probe the first visible face of the assembled car, including the fixed
// trim. A painted patch behind the glass must not satisfy these checks.
function efRear(shell){
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,0,1));
  return (x,y)=>{
    ray.ray.origin.set(x/1000,y/1000,-4);
    const [hit]=ray.intersectObject(shell);
    assert.ok(hit,'rear surface at '+x+', '+y+' mm');
    return hit;
  };
}

test('EF9 rear glass, black lower border and flat painted panel span the hatch above the lamps',()=>{
  const {shell,paint}=models.ef9,hit=efRear(shell),trim=shell.children[1].material;
  const panel=hit(0,821).face.normal;
  for(const x of [-560,-245,0,245,560]){
    assert.equal(hit(x,925).object.material.roughness,.19);
    for(const y of [905,868])assert.equal(hit(x,y).object.material,trim);
    for(const y of [850,805]){
      const piece=hit(x,y);
      assert.equal(piece.object.material,paint);
      if(Math.abs(x)<365)assert.ok(piece.face.normal.dot(panel)>.99999,'flat centre of hatch');
    }
    assert.equal(hit(x,620).object.material,paint);
  }
  // Sample opposite sides of the diagonal from the C-pillar to the lamp.
  for(const side of [-1,1]){
    const pillar=hit(725*side,855),shoulder=hit(735*side,815);
    assert.ok(pillar.face.normal.dot(shoulder.face.normal)>.99999,'flat EF9 lamp shoulder');
  }
  // A side-window fit alone cannot detect an over-bowed hatch centre.
  for(const height of [980,1080,1200]){
    const centre=hit(0,height);
    // At 1200 mm the upper opening tapers to about 524 mm per side.
    const station=height===1200?510:560;
    for(const x of [-station,station]){
      const edge=hit(x,height);
      assert.equal(edge.object.material,centre.object.material);
      const bow=(edge.point.z-centre.point.z)*1000;
      assert.ok(bow>=0&&bow<40,'EF9 rear glass bow at '+height+' mm: '+bow);
    }
  }
  assert.equal(hit(0,1260).object.material,trim);
  assert.equal(hit(245,558).object.material,hit(0,735).object.material);
});

test('EF8 has two real openings between the three wing feet, above a framed vertical rear window',()=>{
  const {shell,paint}=models.ef8,hit=efRear(shell);
  for(const x of [-462,0,462])assert.equal(hit(x,1010).object.material,paint);
  for(const sign of [-1,1]){
    const x=210*sign;
    assert.equal(hit(x,1045).object.material,paint);
    const through=hit(x,1010);
    assert.equal(through.object.material.roughness,.19);
    assert.ok(through.point.z>-1.61,'open line of sight to the sloping hatch');
    assert.equal(hit(x,986).object.material,paint);
    const pane=hit(x,915);
    assert.equal(pane.object.material.roughness,.19);
    assert.ok(pane.point.z<-1.7);
    assert.equal(hit(560*sign,890).object.material,shell.children[1].material);
  }
});

test('E92 header and E93 lid carry one brake-only lamp visible from behind',()=>{
  const {makeCar}=createCarObject({
    game,settings:game.settings,CAR_ORDER,CAR_SPECS,resetPowertrain,
    carColorOf:()=>0xffffff,contactShadow:()=>new T.Texture(),contactHeight:()=>0
  });
  for(const id of e9xModels.filter(id=>/^e9[23]/.test(id))){
    const car=makeCar(id,true),{shell}=car.models[id],lamp=shell.stopLamp;
    const {mesh}=CAR_SHAPES[id];
    const y=mesh.stop.reduce((s,i)=>s+mesh.xyz[3*i+1],0)/mesh.stop.length/1000;
    assert.ok(id.startsWith('e92')?y>1.3:y>.94&&y<1.01,id);
    shell.updateWorldMatrix(true,true);
    const ray=new T.Raycaster(shell.localToWorld(new T.Vector3(.04,y,-3)),new T.Vector3(0,0,1));
    assert.equal(ray.intersectObject(shell,true)[0].object.material,lamp,id);
    assert.notEqual(lamp,car.tail);
    assert.equal(lamp.emissiveIntensity,0);
    car.updateVisual(.04,{brake:1});
    assert.ok(lamp.emissiveIntensity>2,id);
    for(let i=0;i<10;i++)car.updateVisual(.04,{brake:0});
    assert.ok(lamp.emissiveIntensity<.001,id);
  }
});

test('EF rear reflectors stay unlit between the two brake lights, separate from the high stop light',()=>{
  for(const [id,lightY,stopY] of [['ef8',710,944],['ef9',735,1288]]){
    const {shell}=models[id],hit=efRear(shell);
    const centre=hit(0,lightY).object.material;
    assert.equal(centre.color.getHex(),0xe31e32);
    assert.equal(centre.emissive.getHex(),0);
    assert.notEqual(centre,player.tail);
    assert.notEqual(centre,shell.stopLamp);
    assert.notEqual(player.tail,shell.stopLamp);
    assert.equal(hit(0,stopY).object.material,shell.stopLamp);
    for(const sign of [-1,1]){
      assert.equal(hit(300*sign,lightY).object.material,centre);
      assert.equal(hit(560*sign,lightY).object.material,player.tail);
      assert.equal(hit(245*sign,330).object.material,shell.children[1].material);
    }
  }
});

test('EF rear and side boundaries follow the photographs with the archived cameras held fixed',async()=>{
  const {measureEF}=await import('../reference/blueprints/ef-measure.mjs');
  for(const id of efModels){
    const code=id.toUpperCase(),modelName=id==='ef9'?'Civic':'CR-X';
    const views=measureEF(code,{mesh:CAR_SHAPES[id].mesh});
    const archive=new URL(`../reference/blueprints/Honda-${modelName}-${code}/docs/${code}-slices.json`,import.meta.url);
    assert.deepEqual(views,JSON.parse(readFileSync(archive)),id+' update the photo readings after changing the mesh');
    for(const [photo,columns] of Object.entries(views)){
      // Close rear photos show the edges within a few px. Leave more
      // room for lens distortion at the far end of oblique views.
      const direct=photo==='rear-1989-sir2.jpg'||photo==='rear-1991.jpg';
      const limit=direct?4:photo.includes('fia')?6:photo.startsWith('side-')?9:12;
      for(const {x,error,glass,model,observed} of columns){
        const label=id+' '+photo+' x='+x;
        assert.ok(error.every(e=>Math.abs(e)<=limit),label+' boundary errors '+error);
        if(glass){
          const band=model[0]-glass.model,ref=observed[0]-glass.observed;
          assert.ok(Math.abs(glass.error)<=limit,label+' rear glass error '+glass.error);
          assert.ok(Math.abs(band-ref)<=4,label+' lower surround '+band+' px');
        }
      }
    }
  }
});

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
  const assembled=new T.Box3().setFromObject(shell,true);
  mm(assembled.max.y,1421,'height above road');
  mm(assembled.max.x-assembled.min.x,2013,'width with mirrors');
  mm(assembled.max.z-assembled.min.z,4520,'length with bumper trim');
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

test('E9x assemblies keep their lamp positions and individual exhaust outlets',()=>{
  for(const id of e9xModels.slice(2)){
    const {shell}=models[id],{headCenter,frontIndicator,rearIndicator}=CAR_SHAPES[id];
    shell.updateMatrixWorld(true);
    for(const side of [-1,1]){
      for(const [signal,sign] of [[headCenter,1],[frontIndicator,1],[rearIndicator,-1]]){
        const [x,y,z]=signal;
        const ray=new T.Raycaster(new T.Vector3(side*x,y,3*sign),new T.Vector3(0,0,-sign));
        const [hit]=ray.intersectObject(shell,true);
        assert.equal(hit.object.material,sign>0?shell.userData.headlamps.head:player.tail,id+' lamp');
        assert.ok(Math.abs(hit.point.z-z)<.003,id+' signal sits on its lens');
      }
    }
    assert.ok(nativeExhausts.has(id),id);
    const tips=exhaustLayouts[id];
    const expected=id.endsWith('m3')?[-335,-237,237,335]:/335[di]$/.test(id)?[-514,514]:[467,558];
    assert.deepEqual(tips.map(t=>t.x).sort((a,b)=>a-b),expected,id+' tailpipe centres');
    for(const {x,y,depth} of tips){
      const ray=new T.Raycaster(new T.Vector3(x/1000,y/1000,-3),new T.Vector3(0,0,1));
      const [cap]=ray.intersectObject(shell,true);
      assert.ok(cap.point.z+depth/1000>.09&&cap.point.z+depth/1000<.11,id+' hollow bore');
    }
  }
});

test('E9x LCI panels change the overhangs and lamps while keeping the wheelbase',()=>{
  for(const [family,earlyLength,lateLength,rearTrack] of [
    ['e91',4520,4527,1529],['e92',4580,4612,1513],['e93',4580,4612,1513]
  ]){
    const early=family+'325i',late=family+'330i';
    for(const [id,length,track] of [[early,earlyLength,1513],[late,lateLength,rearTrack]]){
      const sp=CAR_SPECS[id],shell=models[id].shell;
      shell.updateMatrixWorld(true);
      const body=new T.Box3().setFromObject(shell.children[0],true);
      mm(body.max.z-body.min.z,length,id+' front to rear bumper');
      mm(sp.bodyLength,length,id+' simulated body length');
      mm(sp.wheelbase,2760,id+' wheelbase');
      mm(sp.axleTracks[1],track,id+' rear track');
    }
    assert.notEqual(CAR_SHAPES[early].mesh,CAR_SHAPES[late].mesh);
    assert.ok(CAR_SHAPES[early].headCenter[2]<CAR_SHAPES[late].headCenter[2],family+' headlamps');
  }
});

test('only the fixed-roof E9x M3s have a removable painted boot lip over a complete deck',()=>{
  for(const id of e9xModels.slice(2)){
    const {shell,factoryWing,paint}=models[id];
    const equipped=id==='e90m3'||id==='e92m3';
    assert.equal(!!factoryWing,equipped,id);
    if(!equipped)continue;
    assert.equal(factoryWing.material,paint);
    assert.ok(CAR_SHAPES[id].wingFit.styles.includes('none'));
    shell.updateMatrixWorld(true);
    for(const x of [-.56,-.24,.24,.56]){
      // Probe just inside the rolled edge, following its sweep towards the lamps.
      const z=id==='e90m3'?(Math.abs(x)>.4?-2.285:-2.31):(Math.abs(x)>.4?-2.216:-2.289);
      const ray=new T.Raycaster(new T.Vector3(x,2,z),new T.Vector3(0,-1,0));
      const [top]=ray.intersectObject(factoryWing),[lid]=ray.intersectObject(shell.children[0]);
      assert.ok(top&&lid&&top.point.y-lid.point.y>.008&&top.point.y-lid.point.y<.03,id+' lip at '+x);
    }
  }
});

test('N14 Pulsar GTI-R follows the three-door four-view reference envelope',()=>{
  const shape=CAR_SHAPES.gtir,sp=CAR_SPECS.gtir;
  mm(sp.bodyLength,3975,'GTI-R body length');
  mm(sp.wheelbase,2430,'GTI-R wheelbase');
  const {shell,factoryWing,roof}=models.gtir;
  const bounds=mesh=>new T.Box3().setFromObject(mesh,true);
  mm(bounds(shell.children[0]).getSize(new T.Vector3()).x,1690,'flared wings');
  mm(bounds(shell.children.find(m=>m.material===roof)).max.y,1400,'roof');
  mm(bounds(shell).getSize(new T.Vector3()).x,1852,'including mirrors');
  assert.equal(factoryWing.parent,shell);
  assert.equal(factoryWing.geometry.attributes.position.count,shape.mesh.wing.length);
  assert.deepEqual(sp.axleTracks,[1.44,1.415]);
  const face=game.simulation.rimDesigns[game.simulation.wheelFace(sp,0)];
  assert.equal(face.count,5);
  assert.equal(face.lugs,4);
  assert.deepEqual(sp.tyreW,[195,195]);
  for(const axle of [0,1]){
    const wheel=factoryWheel(sp,axle);
    mm(wheel.halfTrack*2,[1440,1415][axle],'track');
    mm(wheel.radius*2,570.1,'195/55 R14 diameter');
    mm(wheel.rimWidth,152.4,'6 inch rim');
  }
});

test('Mazda 787B uses staggered slicks and recessed lights behind clear covers',()=>{
  const id='787b',sp=CAR_SPECS[id],{shell,wheels}=models[id];
  // Include the black splitter, mirrors and wing end plates in the overall envelope.
  const bounds=new T.Box3().setFromObject(shell,true);
  assert.deepEqual([bounds.max.z,bounds.min.z,bounds.max.x,bounds.min.x,bounds.max.y].map(v=>Math.round(v*1000)),
    [2292,-2490,997,-997,1003]);
  let triangles=0;
  shell.traverse(part=>{
    if(part.isMesh)triangles+=(part.geometry.index??part.geometry.attributes.position).count/3;
  });
  assert.equal(triangles,1678);
  const size=i=>factoryWheel(sp,i);
  assert.deepEqual([size(0).radius,size(1).radius],[.32,.355]);
  assert.deepEqual([size(0).mm,size(1).mm],[300,355]);
  assert.deepEqual([size(0).j,size(1).j],[12,14.75]);
  assert.ok(wheels.every(w=>w.tyreKey==='slick'));
  assert.equal(sp.steering.assist,'manual');
  assert.equal(exhaustLayouts[id].length,1);
  assert.equal(exhaustLayouts[id][0].style,'side');
  assert.ok(exhaustLayouts[id][0].x<0);
  const ray=new T.Raycaster(),head=shell.userData.headlamps.head;
  shell.updateMatrixWorld(true);
  for(const side of [-1,1])for(const angle of [0,35,-35]){
    const a=angle*Math.PI/180;
    for(const [x,y,z,material] of [[.628,.367,1.912,head],[.818,.367,1.851,head],[.343,.395,-1.834,player.tail]]){
      const normal=new T.Vector3(side*Math.sin(a),0,Math.sign(z)*Math.cos(a));
      const target=new T.Vector3(side*x,y,z);
      ray.set(target.addScaledVector(normal,4),normal.negate());
      const hits=ray.intersectObject(shell);
      if(!angle&&z>0)assert.ok(hits[0].object.userData.headCover&&hits[0].object.material.transparent);
      assert.equal(hits.find(h=>!h.object.userData.headCover)?.object.material,material,side+' '+angle+' '+x);
    }
  }
});

test('GTI-R scoop, vents and wraparound lamps register on the assembled panels',()=>{
  const {shell,paint,factoryWing}=models.gtir;
  const {headCenter,frontIndicator,rearIndicator}=CAR_SHAPES.gtir;
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
  const top=(x,z)=>{
    ray.ray.origin.set(x,2,z);
    return ray.intersectObject(shell)[0];
  };
  const grille=top(.045,1.67).object.material;
  assert.equal(grille.color.getHex(),0x0b1016);
  assert.equal(top(0,1.67).object.material,paint);
  assert.ok(top(0,1.40).point.y>top(.31,1.40).point.y+.05,'raised intercooler fairing');
  for(const side of [-1,1]){
    for(const x of [.045,.15])assert.equal(top(side*x,1.67).object.material,grille);
    for(const x of [.103,.27])assert.equal(top(side*x,1.67).object.material,paint);
    assert.equal(top(side*.37,1.27).object.material,grille);
    assert.equal(top(side*.47,-1.63).object,factoryWing);
  }
  ray.ray.direction.set(0,0,-1);
  const front=(x,y)=>{
    ray.ray.origin.set(x,y,3);
    return ray.intersectObject(shell)[0].object.material;
  };
  for(const side of [-1,1]){
    for(const y of [.30,.37,.45])assert.equal(front(side*.26,y),grille);
    for(const y of [.336,.410])assert.equal(front(side*.26,y),paint);
    assert.equal(front(side*.51,.35),paint);
    for(const x of [.60,.70])assert.equal(front(side*x,.35),grille);
  }
  assert.equal(front(0,.38).color.getHex(),0xedf1f5,'plate ahead of grille');
  for(const [x,y,z] of [headCenter,frontIndicator,rearIndicator]){
    const sign=Math.sign(z);
    ray.ray.direction.set(0,0,-sign);
    for(const side of [-1,1]){
      ray.ray.origin.set(side*x,y,sign*3);
      const hit=ray.intersectObject(shell)[0];
      assert.equal(hit.object.material,sign>0?shell.userData.headlamps.head:player.tail);
      mm(hit.point.z,z*1000,'light anchor');
    }
  }
});

test('pre-LCI 323i M Sport shares the E90 shell and has a left pair of exhaust tips',()=>{
  const {shell,paint}=models.e90323,sp=CAR_SPECS.e90323;
  shell.updateMatrixWorld(true);
  const mesh=CAR_SHAPES.e90323.mesh;
  // The bumper and its black insert now have different cut-outs.
  for(const part of ['glass','roof','frame','head','tail','housing','mirror']){
    assert.equal(mesh[part],CAR_SHAPES.e90.mesh[part],part);
  }
  assert.equal(shell.children.reduce((n,m)=>n+m.geometry.attributes.position.count/3,0),966);
  assert.deepEqual(sp.tyreProfile,[[45,17],[40,17]]);
  assert.deepEqual(sp.tyreW,[225,255]);
  for(const axle of [0,1]){
    const wheel=factoryWheel(sp,axle);
    mm(wheel.halfTrack*2,[1500,1515][axle],'track');
    mm(wheel.radius*2,[634.3,635.8][axle],'outside diameter');
  }
  const ray=new T.Raycaster();
  const surface=(x,y,sign=-1)=>{
    ray.set(new T.Vector3(x,y,3*sign),new T.Vector3(0,0,-sign));
    return ray.intersectObject(shell)[0].object.material;
  };
  const grille=surface(0,.31,1),diffuser=surface(0,.28);
  // Six faces in the shallow channel, clear of both tailpipe cut-outs.
  assert.equal(surface(.24,.396),grille);
  assert.equal(surface(.24,.36),diffuser);
  assert.equal(grille.color.getHex(),0x0b1016);
  assert.notEqual(diffuser,paint);
  for(const side of [-1,1]){
    assert.equal(surface(side*.18,.65,1),grille);
    assert.equal(surface(side*.384,.32,1),paint);
    assert.equal(surface(side*.58,.34,1),grille);
  }
  // Viewed from behind, vehicle left is local +X.
  for(const x of [.502,.592]){
    assert.equal(surface(x,.279),grille);
    assert.ok(surface(x+.036,.279).metalness>diffuser.metalness);
    assert.equal(surface(-x,.279),diffuser);
  }
  assert.equal(surface(.547,.279),diffuser);
});

test('both pre-LCI E90 kidney surrounds dip below the intake and turn up at the lamp end',()=>{
  const ray=new T.Raycaster();
  for(const [id,drop] of [['e90',0],['e90323',.011]]){
    const {shell,paint}=models[id];
    shell.updateMatrixWorld(true);
    for(const side of [-1,1]){
      const front=(x,y)=>{
        ray.set(new T.Vector3(x*side,y-drop,3),new T.Vector3(0,0,-1));
        return ray.intersectObject(shell)[0].object.material;
      };
      const metal=front(.12,.723),dark=front(.12,.63);
      assert.ok(metal.metalness>dark.metalness);
      assert.equal(front(0,.63),paint);
      for(const x of [.075,.165,.225]){
        assert.equal(front(x,.59),dark);
        assert.equal(front(x,.56),metal);
        assert.equal(front(x,.535),paint);
      }
      assert.equal(front(.305,.56),paint);
      assert.equal(front(.305,.595),metal);
      assert.equal(front(.305,.65),dark);
    }
  }
});

test('E90 M Sport bumper folds inwards from each headlamp to the centre intake',()=>{
  const ray=new T.Raycaster();
  for(const [id,drop] of [['e90',0],['e90323',.011]]){
    const {shell,paint}=models[id];
    shell.updateMatrixWorld(true);
    for(const side of [-1,1]){
      const front=(x,y)=>{
        ray.set(new T.Vector3(x*side,y-drop,3),new T.Vector3(0,0,-1));
        return ray.intersectObject(shell)[0];
      };
      // The panel under the lamp stands ahead of the diagonal recess.
      // Sample both lips of the recess at several heights in world space.
      for(const [x,y] of [[.35,.48],[.333,.445],[.317,.41]]){
        const valley=front(x,y),inboard=front(x-.14,y),cheek=front(x+.042,y);
        for(const hit of [valley,inboard,cheek])assert.equal(hit.object.material,paint);
        const depth=cheek.point.z-valley.point.z;
        assert.ok(depth>.010&&depth<.03&&inboard.point.z>valley.point.z+.005,
          id+' recessed bumper at '+[side*x,y,depth]);
      }
      for(const x of [.06,.16,.26]){
        const z=y=>front(x,y).point.z;
        assert.ok(front(x,.49).face.normal.dot(front(.12,.42).face.normal)>.99999,id+' uniform centre reflections');
        assert.ok(Math.abs(z(.49)-(z(.53)+2*z(.47))/3)<.002,id+' smooth centre below kidneys');
      }
      for(const x of [.48,.62]){
        const upper=front(x,.54),edge=front(x,.49),lower=front(x,.4);
        assert.ok(edge.point.z>upper.point.z+.015,id+' bumper step at '+[side*x,.49]);
        assert.ok(Math.abs(lower.point.z-edge.point.z)<.025,id+' sloping bumper at '+side*x);
      }
      const grille=front(.15,.32).object.material;
      assert.equal(front(.28,.36).object.material,grille);
      assert.equal(front(.32,.36).object.material,paint);
      assert.equal(front(.28,.26).object.material,paint);
    }
  }
});

test('E90 painted lip follows the lower lens edge around the front corner',()=>{
  const ray=new T.Raycaster();
  for(const [id,drop] of [['e90',0],['e90323',.011]]){
    const {shell,paint}=models[id];
    shell.updateMatrixWorld(true);
    for(const side of [-1,1]){
      // Look for the upward-facing bevel between the bumper and lens.
      // The old horizontal lip disappeared altogether in the side view.
      const section=(station,flank=false)=>{
        const label=id+' '+side+(flank?' side ':' front ')+station;
        ray.ray.direction.set(flank?-side:0,0,flank?0:-1);
        let fold,top,lens;
        for(let h=470;h<=630;h+=2){
          ray.ray.origin.set(side*(flank?2:station),h/1000-drop,flank?station:3);
          const hit=ray.intersectObject(shell)[0];
          assert.ok(hit,label+' open skin at '+h);
          if(hit.object.material===shell.userData.headlamps.head){lens=h;break;}
          if(hit.object.material===paint&&hit.face.normal.y>.49){
            fold??=h;
            top=h;
          }
        }
        assert.ok(fold&&lens&&top-fold>=10,label+' missing bevel below lamp');
        assert.ok(lens-fold>=30&&lens-fold<=72,label+' lamp gap '+(lens-fold));
        return fold;
      };
      const inner=section(.44),middle=section(.66),outer=section(.80);
      assert.ok(inner+8<middle&&middle+12<outer,id+' rising lip on '+side);
      const stations=[.66,.70,.74,.78,.80].map(station=>section(station));
      for(let i=1;i<stations.length;i++){
        const rise=stations[i]-stations[i-1];
        assert.ok(rise>=-2&&rise<=8,id+' gradual bevel rise '+rise+' mm between '+[.66,.70,.74,.78,.80][i-1]+' and '+[.66,.70,.74,.78,.80][i]);
      }
      const corner=section(1.91,true),wing=section(1.80,true);
      assert.ok(corner>=middle&&wing>=corner&&Math.abs(wing-outer)<12,id+' continuous corner on '+side);
    }
  }
});

test('E90 front bumper turns outwards continuously from the fog lamp to the wheel arch',()=>{
  const ray=new T.Raycaster();
  for(const id of ['e90','e90323']){
    const body=models[id].shell.children[0];
    body.updateWorldMatrix(true,false);
    for(const side of [-1,1])for(const y of [.20,.32,.43]){
      // A return towards the front produces a bright triangular dent at
      // grazing angles. Sample the painted shell behind the trim as well.
      let previous=0;
      for(let x=.715;x<.842;x+=.005){
        ray.set(new T.Vector3(x*side,y,3),new T.Vector3(0,0,-1));
        const [hit]=ray.intersectObject(body);
        assert.ok(hit,id+' open bumper at '+[side*x,y]);
        const normal=hit.face.normal,turn=Math.atan2(side*normal.x,normal.z);
        assert.ok(turn>=previous-.001&&turn<Math.PI/2,id+' reversed corner at '+[side*x,y]);
        previous=turn;
      }
      ray.set(new T.Vector3(2*side,y,1.795),new T.Vector3(-side,0,0));
      const [flank]=ray.intersectObject(body);
      assert.ok(flank&&side*flank.face.normal.x>.95,id+' missing return ahead of the arch');
    }
  }
});

test('Focus RS Mk3 keeps both air ducts, twin outlets and the raised hatch spoiler',()=>{
  const {shell,roof}=models.focusrs,ray=new T.Raycaster();
  shell.updateMatrixWorld(true);
  const bounds=new T.Box3().setFromObject(shell,true);
  mm(bounds.max.x-bounds.min.x,2010,'Focus RS width with mirrors');
  const at=(x,y,sign)=>{
    ray.set(new T.Vector3(x,y,sign*3),new T.Vector3(0,0,-sign));
    return ray.intersectObject(shell)[0].object;
  };
  for(const side of [-1,1]){
    assert.equal(at(side*.74,.335,1).material.color.getHex(),0x0b1016);
    assert.equal(at(side*.45,.305,-1).material.color.getHex(),0x0b1016);
    assert.equal(at(side*.508,.305,-1).name,'Metal trim');
    ray.set(new T.Vector3(side*.35,2,-1.7),new T.Vector3(0,-1,0));
    const hits=ray.intersectObject(shell);
    assert.equal(hits[0].object.material,roof);
    const screen=hits.find(hit=>hit.object.material.roughness===.19);
    assert.ok(screen && hits[0].point.y-screen.point.y>.15);
  }
});

test('Golf VII 1.4 TSI keeps the GTI shell with a silver strip, wider lower lip and fog lamps',()=>{
  const {shell,paint}=models.golf7tsi;
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  function at(x,y){
    ray.set(shell.localToWorld(new T.Vector3(x,y,3)),new T.Vector3(0,0,-1));
    return ray.intersectObject(shell)[0].object;
  }
  for(const sign of [-1,1]){
    assert.equal(at(sign*.12,.625).name,'Metal trim');
    assert.equal(at(sign*.12,.635).material.color.getHex(),0x0b1016);
    assert.equal(at(sign*.51,.32).material.color.getHex(),0x0b1016);
    assert.equal(at(sign*.51,.41).material,paint);
    assert.equal(at(sign*.68,.36).name,'Fog lamps');
    assert.equal(at(sign*.68,.415).material.color.getHex(),0x0b1016);
  }
  assert.deepEqual(CAR_SHAPES.golf7tsi.mesh.head,CAR_SHAPES.gti7.mesh.head);
});

test('Golf VII TSI rear valance sits lower than GTI and surrounds only the left twin pipes',()=>{
  const ray=new T.Raycaster();
  for(const id of ['golf7tsi','gti7']){
    const {shell,paint}=models[id];
    shell.updateMatrixWorld(true);
    function at(x,y){
      ray.set(shell.localToWorld(new T.Vector3(x,y,-3)),new T.Vector3(0,0,1));
      return ray.intersectObject(shell)[0].object.material;
    }
    const black=at(0,.31);
    assert.notEqual(black,paint);
    assert.equal(at(0,.36),id==='golf7tsi'?paint:black);
    if(id==='golf7tsi'){
      assert.equal(at(-.51,.30),black);
      for(const x of [.468,.552])assert.equal(at(x,.30).color.getHex(),0x0b1016);
    }
  }
});

test('five-door Golf VII shares the upper shell and keeps the GTI and R equipment distinct',()=>{
  const ray=new T.Raycaster();
  for(const id of golfModels){
    const {shell,paint}=models[id],r=id==='golf7r',drop=r?.006:0;
    shell.updateMatrixWorld(true);
    const bounds=new T.Box3().setFromObject(shell,true);
    mm(bounds.max.x-bounds.min.x,2027,id+' width with mirrors');
    const cap=shell.getObjectByName('Mirror housings').material;
    assert.equal(cap===paint,!r);
    if(r)assert.equal(cap.color.getHex(),0xbbc5ce);
    const at=(x,y,sign=1)=>{
      ray.set(new T.Vector3(x,y-drop,sign*3),new T.Vector3(0,0,-sign));
      return ray.intersectObject(shell)[0].object.material;
    };
    const grille=at(0,.37);
    assert.equal(grille.color.getHex(),0x0b1016);
    assert.equal(at(.12,.63).color.getHex(),r?0x939ea5:0xe31e32);
    for(const side of [-1,1]){
      assert.equal(at(side*.50,.28),r?grille:paint);
      assert.equal(at(side*.62,.39),r?grille:paint);
      assert.equal(at(side*.50,.30,-1),grille);
      assert.equal(at(side*.40,.30,-1)===grille,r);
      for(const [sign,point,lamp] of [[1,CAR_SHAPES[id].headCenter,shell.userData.headlamps.head],
                                      [-1,CAR_SHAPES[id].rearIndicator,player.tail]]){
        const [x,y,z]=point;
        ray.set(new T.Vector3(side*x,y,sign*3),new T.Vector3(0,0,-sign));
        const [hit]=ray.intersectObject(shell);
        assert.equal(hit.object.material,lamp);
        mm(hit.point.z,z*1000,id+' indicator on lens');
      }
    }
  }
  const [g,r]=golfModels.map(id=>CAR_SHAPES[id].mesh);
  for(const part of ['roof','frame','glass','head','tail']){
    assert.deepEqual(g[part],r[part]);
    for(const i of new Set(g[part]))for(const axis of [0,1,2]){
      const j=i*3+axis;
      assert.ok(Math.abs(g.xyz[j]-r.xyz[j]-(axis===1?6:0))<1e-5,part+' at vertex '+i);
    }
  }
});

test('pre-LCI 335i M Sport has split kidneys, three lower intakes and one exhaust per side',()=>{
  const {shell,paint}=models.e90;
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  const surface=(x,y,sign=1)=>{
    ray.set(new T.Vector3(x,y,3*sign),new T.Vector3(0,0,-sign));
    return ray.intersectObject(shell)[0].object.material;
  };
  const intake=surface(0,.31);
  assert.equal(intake.color.getHex(),0x0b1016);
  assert.equal(surface(0,.65),paint);
  for(const side of [-1,1]){
    assert.equal(surface(side*.18,.65),intake);
    assert.equal(surface(side*.384,.32),paint);
    assert.equal(surface(side*.58,.34),intake);
    const surround=surface(side*.39,.31,-1);
    const rim=surface(side*.551,.304,-1);
    assert.ok(surround!==paint&&surround!==intake);
    assert.ok(rim.metalness>surround.metalness);
    assert.equal(surface(side*.503,.304,-1),intake);
    assert.equal(surface(side*.60,.304,-1),surround);
  }
});

test('tyres, single-track wheels and tandem axles match the contact model',()=>{
  for(const id of CAR_ORDER){
    const sp=CAR_SPECS[id],model=models[id];
    const contacts=vehicleWheels(sp,()=> 'tarmac');
    const tandem=sp.dimensions?.tandem;
    assert.equal(model.wheels.length,sp.bike?2:tandem?6:4,id);
    assert.equal(contacts.length,sp.bike?2:4,id);
    model.wheelsGroup.updateMatrixWorld(true);
    for(const [i,w] of model.wheels.entries()){
      const axle=w.front?0:1,side=w.side,label=id+' wheel '+i;
      const [aspect,rim]=sp.tyreProfile[axle],width=sp.tyreW[axle];
      const diameter=aspect==null?(sp.tyreDiameters?.[axle]??sp.tyreDiameter)*1000:25.4*rim+2*width*aspect/100;
      const [tyre,disc]=w.spin.children;
      const bounds=new T.Box3().setFromObject(tyre,true);
      const size=bounds.getSize(new T.Vector3()),centre=bounds.getCenter(new T.Vector3());
      const alloy=new T.Box3().setFromObject(disc,true).getSize(new T.Vector3());
      assert.equal(tyreWidthMm(id,axle?'R':'F'),width,label);
      mm(size.x,(axle?sp.wheels.rear:sp.wheels.front).sectionWidthMm??width,label+' section width');
      mm(size.y,diameter,label+' diameter');
      mm(size.z,diameter,label+' diameter');
      // Nominal diameter runs through the bead seats, below any visible flange.
      const flange=game.simulation.rimDesigns[game.simulation.wheelFace(sp,0)].flangeHeight??0;
      mm(2*factoryWheel(sp,axle).rimRadius,rim*25.4,label+' nominal rim');
      mm(alloy.y-2*flange,rim*25.4,label+' rim');
      assert.ok(alloy.y<size.y,label+' tyre outside flange');
      mm(alloy.x,factoryWheel(sp,axle).j*25.4,label+' rim width');
      assert.ok(alloy.x<=size.x,label+' rim within sidewalls');
      mm(bounds.min.y,0,label+' ground');
      let centreX=centre.x;
      if(axle&&sp.dualRear){
        assert.ok(w.innerTyre&&w.innerRim,label+' dual hardware');
        const inner=new T.Box3().setFromObject(w.innerTyre,true);
        const inside=inner.getCenter(new T.Vector3());
        mm(inner.getSize(new T.Vector3()).x,width,label+' inner section width');
        mm(inner.min.y,0,label+' inner ground');
        mm(inside.z,centre.z*1000,label+' alignment');
        assert.ok(side*(centre.x-inside.x)>width/1000,label+' separate treads');
        centreX=(centre.x+inside.x)/2;
      }
      mm(centreX,side*sp.axleTracks[axle]*500,label+' half-track');
      const dz=tandem&&axle?(i<4?1:-1)*tandem/2000:0;
      const contact=contacts[sp.bike?i:w.channel];
      mm(centre.z-dz,(axle?-1:1)*sp.wheelbase*500,label+' axle');
      mm(centreX,contact.x*1000,label+' physical x');
      mm(centre.z-dz+sp.wheelbase*(.5-sp.wdF),contact.z*1000,label+' physical z');
    }
  }
});

test('commercial bumpers, roof and gross dimensions agree with the selected complete vehicles',()=>{
  const configs=[
    ['campervan',1021,4325,1615,1993,2815,1710,1716,'235/65R16'],
    ['bus',2500,6500,2500,2470,2860,2090,1800,'245/70R19.5'],
    ['logtruck',1370,6380,3570,2490,3200,2075,1865,'275/70R22.5'],
    ['stocktruck',1370,6380,3570,2490,3900,2075,1865,'275/70R22.5'],
    ['milktruck',1370,6380,3570,2490,3650,2075,1865,'275/70R22.5'],
    ['containertruck',1110,3395,1670,2215,2970,1680,1485,'195/85R16'],
    ['tractor',575,1542,743,1510,2530,910,1090,'23×8.50-12','33×15.5-16.5']
  ];
  for(const [id,front,base,rear,width,height,fTrack,rTrack,tyre,rearTyre=tyre] of configs){
    const sp=CAR_SPECS[id],{shell,wheels}=models[id];
    shell.updateMatrixWorld(true);
    const bounds=new T.Box3().setFromObject(shell.children[0],true);
    mm(bounds.max.z-wheels[0].z,front,id+' front bumper');
    const rearAxle=wheels[2].z-(sp.dimensions.tandem??0)/2000;
    mm(wheels[0].z-rearAxle,base,id+' axle separation');
    mm(rearAxle-bounds.min.z,rear,id+' rear bumper');
    mm(bounds.max.x-bounds.min.x,width,id+' full width');
    mm(new T.Box3().setFromObject(shell,true).max.y,height,id+' roof');
    for(const [i,track] of [fTrack,rTrack].entries()){
      mm(sp.axleTracks[i],track,id+' track');
      assert.equal(factoryWheel(sp,i).size,i?rearTyre:tyre);
    }
    assert.equal(wheels.filter(w=>w.innerTyre).length,id==='campervan'||id==='tractor'?0:sp.dimensions.tandem?4:2);
    const glass=shell.children.filter(m=>m.material.roughness===.19);
    assert.equal(glass.length,id==='tractor'?0:1,id+' glass batches');
    if(glass.length){
      const p=glass[0].geometry.attributes.position;
      for(const side of [-1,1]){
        let triangles=0;
        for(let i=0;i<p.count;i+=3)if([0,1,2].every(k=>p.getX(i+k)*side>0))triangles++;
        if(id==='bus'||id==='campervan'){
          assert.ok(triangles>2&&triangles%2===0,id+' separated side panes');
          const coverage=new T.Box3();
          for(let j=0;j<p.count;j++)if(p.getX(j)*side>.7)coverage.expandByPoint(new T.Vector3().fromBufferAttribute(p,j));
          assert.ok(coverage.max.z-coverage.min.z>sp.bodyLength*.65,id+' cabin and saloon glazing coverage');
        }else assert.equal(triangles,2,id+' continuous side window');
      }
    }
  }
});

test('the box, insulated tank, stock crate and underrun guards occupy their documented envelopes',()=>{
  const bounds=mesh=>new T.Box3().setFromObject(mesh,true);
  const size=mesh=>bounds(mesh).getSize(new T.Vector3());
  const van=models.containertruck;
  van.wheelsGroup.updateMatrixWorld(true);
  const axle=new T.Box3();
  for(const w of van.wheels.slice(2))axle.union(bounds(w.rubber));
  mm(axle.max.x-axle.min.x,1915,'NNR outside dual width');
  const box=van.shell.children.find(m=>m.material===van.roof);
  const crate=models.stocktruck.shell.children.find(m=>m.material===models.stocktruck.roof);
  for(const [mesh,length,height,floor,width] of [[box,4300,2100,870,2215],[crate,8400,2700,1200,2490]]){
    const p=mesh.geometry.attributes.position,load=new T.Box3(),front=bounds(mesh).min.z+length/1000;
    for(let i=0;i<p.count;i++){
      const point=new T.Vector3().fromBufferAttribute(p,i);
      if(point.z<=front+1e-5)load.expandByPoint(point);
    }
    mm(load.max.z-load.min.z,length,'load length');
    mm(load.max.y-load.min.y,height,'load height');
    mm(load.min.y,floor,'load floor');
    mm(load.max.x-load.min.x,width,'outside width');
  }
  const tank=models.milktruck.shell.children.find(m=>m.material.color.getHex()===0xc1c8cc);
  const tankSize=size(tank);
  mm(tankSize.z,8250,'tank length');
  mm(tankSize.x,2320,'tank width');
  mm(tankSize.y,2180,'tank height');
  for(const [id,clearance,section,depth] of [['stocktruck',490,140,80],['milktruck',540,115,80],['logtruck',530,120,80]]){
    const body=models[id].shell.children[0],p=body.geometry.attributes.position;
    const rear=bounds(body).min.z,bar=new T.Box3();
    for(let i=0;i<p.count;i++){
      const v=new T.Vector3().fromBufferAttribute(p,i);
      if(v.z<rear+.1&&v.y<.8)bar.expandByPoint(v);
    }
    mm(bar.min.y,clearance,id+' underrun clearance');
    mm(bar.max.y-bar.min.y,section,id+' underrun height');
    mm(bar.max.z-bar.min.z,depth,id+' underrun depth');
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
      const spec=CAR_SPECS[type],main=spec.bike?2:4;
      assert.equal(samples.length,main+(spec.rig?1:0),type);
      for(const [i,[x,z]] of samples.slice(0,main).entries()){
        const axle=spec.bike?i:i>>1;
        mm(x,(i%2?1:-1)*spec.axleTracks[axle]*500,type+' x');
        mm(z,(axle?-1:1)*spec.wheelbase*500,type+' z');
      }
      const matrix=new T.Matrix4(),position=new T.Vector3(),rotation=new T.Quaternion(),scale=new T.Vector3();
      fleet.meshes.find(mesh=>mesh.name==='Traffic '+type+' paint').getMatrixAt(0,matrix);
      matrix.decompose(position,rotation,scale);
      const euler=new T.Euler().setFromQuaternion(rotation,'YXZ');
      assert.ok(Math.abs(euler.z-(spec.bike?0:Math.atan(.08)))<1e-7,type);
      assert.ok(Math.abs(euler.x+Math.atan(.12))<1e-7,type);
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
    const mini=miniHatches.includes(id)||id==='f60jcw';
    for(const axle of [0,1]){
      const base=factoryWheel(spec,axle),z=spec.wheelbase*(axle?-.5:.5);
      const radius=Math.max(...sets.map(s=>s.axles[axle].radius));
      const half=Math.max(...sets.map(s=>s.axles[axle].width/2+(s.axles[axle].twinOffset??0)));
      // NA inserts the painted front clip between the shell and the wheel liners.
      const parts=shape.commercial?shell.children.length:
        shell.getObjectByName('NA painted front clip')?3:shape.archLiners||shape.cockpit?2:1;
      const triangles=[];
      for(const mesh of shell.children.slice(0,parts)){
        const p=mesh.geometry.attributes.position;
        for(let i=0;i<p.count;i+=3){
          const tri=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(p,i+j));
          // An open front axle has no arch. Check the entire structure at lock.
          if(!spec.bicycle&&!shape.commercial?.tractor&&(tri.every(a=>a.x<base.halfTrack-.6)||tri.every(a=>a.z<z-.6)||tri.every(a=>a.z>z+.6)))continue;
          triangles.push(tri);
        }
      }
      for(const drop of [0,.02,.04]){
        origin.set(base.halfTrack,base.radius+drop-shell.position.y,z);
        const steps=axle?0:(rx8Models.includes(id)||mini)?128:13;
        for(let n=-steps;n<=steps;n++){
          rotation.makeRotationY(spec.maxSteer*n/(steps||1));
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
          // A thin frame may lie entirely outside the turned tyre strip.
          // At straight ahead both axles must still have a measured gap.
          const margin=(ep3Models.includes(id)||efModels.includes(id))?.020:
            (ncModels.includes(id)||rx8Models.includes(id))?.010:mini?.008:.001;
          assert.ok((Number.isFinite(gap)||spec.bicycle&&n!==0)&&gap>margin,id+' axle '+axle+' drop '+drop+' steer '+n+' gap '+gap);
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
    Object.assign(g,{rimStep:1,wF:1,wR:1,rimStyle:7});
    sim.applySetup(id);
    player.syncWheels(id);
    for(const [i,w] of model.wheels.entries()){
      const fit=CAR_SPECS[id].wheelFit.axles[i>>1];
      assert.ok(Math.abs(player.wheelOmega[i]*w.rolling-20)<1e-9);
      assert.equal(w.radius,fit.radius);
      assert.equal(w.width,fit.width+((i>>1)?(g.wR??0):(g.wF??0))*.01);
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
    g.rimStyle=12;
    sim.applySetup(id);
    player.syncWheels(id);
    assert.equal(freed,2);
  }finally{
    Object.assign(g,{rimStep:0,wF:0,wR:0,setIdx:0,rimStyle:0});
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

test('the design standard defines the shared workflow and three body budgets',()=>{
  const doc=readFileSync(new URL('../reference/车辆设计规范.md',import.meta.url),'utf8');
  assert.match(doc,/独立的 Blender 场景/);
  assert.match(doc,/无需先将模型放进游戏道路世界或地图/);
  assert.match(doc,/接入游戏后/);
  assert.match(doc,/\(blueprints\/车型基准\.md\)/);
  const budgets=[...doc.matchAll(/^(?:简化档|标准档|精细档（最高档）) \| (\d+) \|/gm)];
  assert.deepEqual(budgets.map(m=>Number(m[1])),[50,500,1500]);
});

test('the vehicle reference table lists one matching reference and wheel package per vehicle',()=>{
  const doc=readFileSync(new URL('../reference/blueprints/车型基准.md',import.meta.url),'utf8');
  const rows=doc.split('\n').filter(line=>line.startsWith('| `')).map(row=>row.split('|').slice(1,-1).map(v=>v.trim().replace(/（估计）/g,'')));
  const mm=m=>+(m*1000).toFixed(2);
  assert.deepEqual(rows.map(r=>r[0].slice(1,-1)),CAR_ORDER);
  for(const [i,id] of CAR_ORDER.entries()){
    const [,source,...data]=rows[i],sp=CAR_SPECS[id],shape=CAR_SHAPES[id];
    const names=data.pop().split(' · ');
    assert.equal(new Set(names).size,Object.keys(sp.wheels.faces).length,id+' factory faces in the reference table');
    for(const [i,label] of names.entries())assert.ok(label.startsWith(String.fromCharCode(65+i)+' '),label);
    // Measure the built panels. Lamps, decals, spoilers and mirrors may extend beyond them.
    const {shell,roof}=models[id];
    shell.updateMatrixWorld(true);
    const bounds=node=>new T.Box3().setFromObject(node,true);
    const body=bounds(shell.children[0]);
    if(shape.spareDepth){
      // The bumper and the widest flares are black. Measure them and the spare, excluding mirrors.
      body.union(bounds(shell.children[1])).union(bounds(shell.getObjectByName('Spare tyre')));
    }
    const top=shell.children.find(node=>shape.cockpit?node.isGroup:node.material===roof);
    // Motorcycle dimensions exclude the rider. Wheels determine the front
    // extreme and the mirrors/handlebars determine the full width.
    const full=bounds(shell);
    const length=sp.bicycle?models[id].wheels.reduce((n,w)=>n+Math.abs(w.z)+w.radius,0)
      :sp.bike?models[id].wheels[0].z+factoryWheel(sp,0).radius-full.min.z:body.max.z-body.min.z;
    const width=sp.bike?full.max.x-full.min.x:body.max.x-body.min.x;
    // AP1, NCEC and ND heights are specified with the fabric roof latched. The
    // exposed windscreen header sits below the highest transverse bow.
    let height=sp.bike?sp.bike.height:shape.commercial?full.max.y:bounds(top).max.y;
    // The E93 fixed header has a painted exterior and a separate cabin liner.
    if(shape.bmwRoof==='E93')height=Math.max(height,body.max.y);
    // The crown of a closed sunroof is in the glass batch, above the painted surround.
    if(id==='dc5saunz')height=full.max.y;
    if(shape.softTop||shape.ndTop==='canvas'){
      const fabric=makeCar(id,true).softTop;
      fabric.toggle();
      fabric.settle();
      fabric.group.updateWorldMatrix(true,true); // Include the market-specific shell lift.
      height=Math.max(height,bounds(fabric.group).max.y);
    }
    assert.equal(mm(length),mm(sp.bodyLength),id+' rendered length');
    assert.equal(mm(width),mm(2*Math.max(...shape.body.map(a=>a[1]))),id+' rendered width');
    const profile=shape.commercial?sp.dimensions.height/1000:shape.softTopHeight??shape.windscreen?.[3]??Math.max(...shape.roofline.map(p=>p[1]));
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
  const {rimDesigns}=game.simulation,shapes=new Set(),miniCastings=new Map(),rx8Castings=new Map();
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
    // Identical MINI part numbers recur across the two Cooper S generations and JCW.
    if(design.emblem==='MINI'){
      const part=design.code+'/'+design.inches;
      if(miniCastings.has(part)){
        assert.equal(key,miniCastings.get(part),id);
        g.dispose();
        continue;
      }
      miniCastings.set(part,key);
    }
    // Five RX-8 castings recur in different menu slots and finishes.
    if(/^oem-rx8/.test(id)){
      const {letter,color,oemName,...profile}=design;
      if(rx8Castings.has(key)){
        assert.deepEqual(profile,rx8Castings.get(key),id);
        g.dispose();
        continue;
      }
      rx8Castings.set(key,profile);
    }
    // Both JDM STi VI bodies use the same gold 16 x 7JJ five-spoke.
    // Only A is shared. Compare the complete casting, bolt pattern and finish.
    if(id==='oem-gc8r-A'){
      assert.deepEqual(design,rimDesigns['oem-gc8sti-A']);
      g.dispose();
      continue;
    }
    // The five EK9 trims share two stock faces.
    const variant=/^oem-(ek9race|ek9fl|ek9flrace|ek9rx)-(A)$/.exec(id);
    if(variant){
      const [,trim,letter]=variant;
      const base=letter==='A'&&trim.endsWith('race')?'ek9race':'ek9';
      if(trim!==base){
        assert.deepEqual(design,rimDesigns['oem-'+base+'-'+letter]);
        g.dispose();
        continue;
      }
    }
    assert.ok(!shapes.has(key),id+' repeats an existing face');
    shapes.add(key);
    g.dispose();
  }
  assert.equal(rx8Castings.size,5);
});

test('representative alloys have the right number of visible spokes, including the E90 single blades',()=>{
  const {rimDesigns}=game.simulation;
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
  for(const [name,expected] of Object.entries({'oem-e90-A':15,'oem-e90323-A':14,'oem-e90323-B':15,'oem-c6z06-A':10,
    'oem-f60jcw-A':15,'oem-f60jcw-B':15,'oem-f60jcw-C':10,'oem-f60jcw-D':16,'oem-f60jcw-E':16,
    'oem-evo5-A':12,'oem-evo6-A':15,
    'oem-rx8base-A':10,'oem-rx8base08-A':5,'oem-rx8-A':5,'oem-rx8s08-A':10,'oem-rx8rs-A':10,
    'oem-e60m5-A':10,'oem-e60m5-B':10,'oem-r35-A':7,
    'oem-dc2r96-A':8,'oem-db8r96-A':8,'oem-dc2-A':10,'oem-db8-A':10,
    'oem-dc5-A':10,'oem-dc5raunz-A':5,'oem-dc5fl-A':10,'oem-dc5is-A':5,'oem-dc5s-A':5,'oem-dc5saunz-A':5,deepMesh:20,broadSix:6,twinSix:12,bracedTwelve:12,sweptThree:3})){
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

const e60s=['e60535d','e60m5'];

test('E60 track, tyre section and front wing width vary independently of the cabin',()=>{
  for(const [id,tracks,sections,rims,arch,mirrors] of [
    ['e60535d',[1558,1581],[225,225],[7.5,7.5],1821,2030],
    ['e60m5',[1580,1566],[255,285],[8.5,9.5],1846,2037]
  ]){
    const sp=CAR_SPECS[id],{mesh}=CAR_SHAPES[id];
    const span=(part,where=()=>true)=>{
      const xs=mesh[part].filter(i=>where(mesh.xyz[3*i+1],mesh.xyz[3*i+2])).map(i=>mesh.xyz[3*i]);
      return Math.max(...xs)-Math.min(...xs);
    };
    assert.equal(span('paint'),1846,id+' body');
    assert.equal(span('paint',(h,z)=>z>1024&&h<900),arch,id+' front wings');
    assert.equal(span('housing'),mirrors,id+' mirror tips');
    const contacts=vehicleWheels(sp,()=> 'tarmac');
    models[id].wheelsGroup.updateMatrixWorld(true);
    for(const w of models[id].wheels){
      const i=w.front?0:1,half=tracks[i]/2;
      const tyre=new T.Box3().setFromObject(w.rubber,true);
      const rim=new T.Box3().setFromObject(w.alloy,true);
      mm(sp.axleTracks[i],tracks[i],id+' axle track');
      mm(contacts[w.channel].x,w.side*half,id+' contact patch');
      mm(tyre.getCenter(new T.Vector3()).x,w.side*half,id+' wheel centre');
      mm(tyre.getSize(new T.Vector3()).x,sections[i],id+' tyre section');
      mm(rim.getSize(new T.Vector3()).x,rims[i]*25.4,id+' rim width');
    }
  }
});

test('E60 variants share the same lamps, glazing, doors, bonnet and boot lid',()=>{
  const [diesel,m5]=e60s.map(id=>CAR_SHAPES[id]);
  for(const tag of ['head','tail','frame','glass']){
    assert.strictEqual(diesel.mesh[tag],m5.mesh[tag],tag+' shared indices');
    assert.ok(diesel.mesh[tag].length>0);
    for(const i of new Set(diesel.mesh[tag])){
      assert.deepEqual(diesel.mesh.xyz.slice(3*i,3*i+3),m5.mesh.xyz.slice(3*i,3*i+3),tag+' vertex '+i);
    }
  }
  for(const key of ['sideGlass','roofline'])assert.deepEqual(diesel[key],m5[key]);
  const ray=new T.Raycaster();
  const samePanel=(origin,direction)=>{
    ray.set(new T.Vector3(...origin),new T.Vector3(...direction));
    const hits=e60s.map(id=>{
      const {shell,paint}=models[id];
      shell.updateMatrixWorld(true);
      const [hit]=ray.intersectObject(shell);
      assert.ok(hit?.object.material===paint,id+' painted panel at '+origin);
      return hit;
    });
    assert.ok(hits[0].point.distanceTo(hits[1].point)<1e-6,'E60 alignment at '+origin);
    assert.ok(hits[0].face.normal.dot(hits[1].face.normal)>.99999,'E60 surface at '+origin);
  };
  for(const sign of [-1,1]){
    for(const z of [-.88,-.35,.24,.72]){
      for(const y of [.4,.65,.82])samePanel([sign*2,y,z],[-sign,0,0]);
    }
    for(const z of [1.25,1.72,2,-2.09,-2.29])samePanel([sign*.32,2,z],[0,-1,0]);
    for(const y of [.705,.951,1.01])samePanel([sign*.2,y,-3],[0,0,1]);
  }
});

test('E60 kidneys share one flush outline, including the return towards each lamp',()=>{
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,0,-1));
  const kidneys=e60s.map(id=>{
    const {mesh}=CAR_SHAPES[id],{shell,paint}=models[id];
    const inGrille=i=>mesh.xyz[3*i+1]>550&&mesh.xyz[3*i+2]>2180;
    const indices=mesh.grille.filter(inGrille);
    assert.equal(indices.length,20*3,id+' two dark openings');
    assert.ok(!mesh.chrome.some(inGrille),id+' no trim or slats');
    shell.updateMatrixWorld(true);
    for(const sign of [-1,1]){
      for(const [x,y,inside] of [[0,650,false],[5,650,false],[25,650,true],[150,560,false],
        [150,568,true],[150,730,true],[150,740,false],[330,670,true],[355,670,false]]){
        ray.ray.origin.set(sign*x/1000,y/1000,3);
        const [hit]=ray.intersectObject(shell);
        assert.ok(hit,id+' front at '+[x,y]);
        if(inside)assert.equal(hit.object.material.color.getHex(),0x0b1016);
        else assert.equal(hit.object.material,paint);
        if(x<200)mm(hit.point.z,2235-.45*(y-682),id+' flush grille');
        if(x===330)mm(hit.point.z,2219.79,id+' swept outer corner');
      }
    }
    return indices.map(i=>mesh.xyz.slice(3*i,3*i+3));
  });
  assert.deepEqual(kidneys[0],kidneys[1]);
});

test('E60 bumper has a single break below the kidneys and no centre ridge',()=>{
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,0,-1));
  for(const id of e60s){
    const {shell,paint}=models[id];
    shell.updateMatrixWorld(true);
    const front=(x,y)=>{
      ray.ray.origin.set(x,y,3);
      const [hit]=ray.intersectObject(shell);
      assert.ok(hit?.object.material===paint,id+' uninterrupted paint at '+[x,y]);
      return hit;
    };
    const top=front(.1,.555),lower=front(.1,.43);
    const crease=id==='e60m5'?.53422:.54644;
    assert.ok(top.face.normal.y>.3&&top.face.normal.y<.55);
    assert.ok(Math.abs(lower.face.normal.y)<.12);
    for(const x of [-.22,-.16,-.02,0,.02,.16,.22]){
      for(const y of [.435,.46,.5,.517,crease-.001,crease+.001,.555]){
        const hit=front(x,y),reference=y<crease?lower:top;
        assert.ok(hit.face.normal.dot(reference.face.normal)>.99999,id+' no extra fold at '+[x,y]);
        assert.ok(Math.abs(hit.point.z-front(.1,y).point.z)<1e-6,id+' level cross section');
      }
    }
  }
});

for(const id of e60s)test(id+' white headlamps share their perimeter with the bonnet and sweep back over the arch',()=>{
  const {shell}=models[id];
  const lamp=shell.children.find(o=>o.material===shell.userData.headlamps.head);
  const edges=mesh=>{
    const p=mesh.geometry.attributes.position,seen=new Set();
    const key=i=>[p.getX(i),p.getY(i),p.getZ(i)].join(',');
    for(let i=0;i<p.count;i+=3){
      for(let j=0;j<3;j++){
        const a=key(i+j),b=key(i+(j+1)%3);
        if(!seen.delete(b+'|'+a))seen.add(a+'|'+b);
      }
    }
    return seen;
  };
  const paint=edges(shell.children[0]),rim=edges(lamp);
  assert.ok(rim.size>0);
  for(const edge of rim)assert.ok(paint.has(edge.split('|').reverse().join('|')),edge);
  const p=lamp.geometry.attributes.position;
  for(const sign of [-1,1]){
    const points=Array.from({length:p.count},(_,i)=>new T.Vector3().fromBufferAttribute(p,i))
      .filter(v=>v.x*sign>0);
    const tip=points.reduce((a,b)=>a.z<b.z?a:b);
    assert.ok(tip.z>1.72&&tip.z<1.77&&tip.y>.79&&tip.y<.83);
    assert.ok(points.every(v=>Math.abs(v.x)<.855));
  }
});

test('E60 boot ledge is a painted fold that fades into the sloping bumper below the tail lights',()=>{
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,0,1));
  const h=.681;
  for(const id of e60s){
    const {shell,paint}=models[id];
    shell.updateMatrixWorld(true);
    function rear(x,y){
      ray.ray.origin.set(x,y,-3);
      const [hit]=ray.intersectObject(shell);
      assert.ok(hit&&hit.object.material===paint,id+' continuous body paint at '+[x,y]);
      return hit;
    }
    for(const side of [-1,1]){
      const x=side*.12;
      const boot=rear(x,h+.008),shelf=rear(x,h-.009),bumper=rear(x,h-.058);
      assert.ok(boot.face.normal.y<.1&&shelf.face.normal.y>.9,id+' boot cut');
      assert.ok(boot.point.z-bumper.point.z>.07&&boot.point.z-bumper.point.z<.1,id+' bumper projection');
      // Follow the U-shaped return around the plate. No dark seam inserts.
      for(const [offset,rise] of [[.12,0],[.287,0],[.365,.012],[.417,.043]]){
        for(let i=-9;i<=2;i++)rear(side*offset,h+rise+i/1000);
      }
      const slope=[.075,.021,-.032].map(dy=>rear(side*.54,h+dy));
      assert.ok(slope.every(hit=>hit.face.normal.y>.25&&hit.face.normal.y<.7),id+' no shelf under lamp');
      assert.ok(slope[0].point.z>slope[1].point.z&&slope[1].point.z>slope[2].point.z);
      // The flank and the painted corner below the outer lens are one flat.
      assert.ok(rear(side*.82,h+.047).face.normal.dot(rear(side*.85,h+.009).face.normal)>.9999);
      if(id==='e60m5'){
        const depth=y=>rear(side*.48,y).point.z;
        assert.ok(depth(.433)-depth(.535)>.05&&depth(.433)-depth(.376)>.018,'recess over the M5 exhausts');
      }
    }
    assert.ok(nativeExhausts.has(id));
    assert.deepEqual(exhaustLayouts[id].map(t=>t.x),id==='e60m5'?[450,539,-450,-539]:[405,487]);
    assert.equal(!!CAR_SHAPES[id].mesh.wing,id==='e60m5');
  }
});

test('E60 rear glass bows into a short raised boot lid and meets it without a step',()=>{
  const {shell,paint}=models.e60535d;
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
  const surface=(x,z)=>{
    ray.ray.origin.set(x,2,z);
    return ray.intersectObjects(shell.children,true)[0];
  };
  // Check the visible silhouette against the side and plan views on p. 28
  // of BMW's 2009 5 Series brochure. Allow for the simplified facets.
  const glass=surface(0,-1.65).object.material;
  assert.ok(glass!==paint&&glass!==models.e60535d.roof);
  const seam=x=>{
    let previous=surface(x,-1.75);
    assert.ok(previous.object.material===glass);
    for(let mm=1755;mm<=2060;mm+=5){
      const hit=surface(x,-mm/1000);
      assert.ok(hit&&Math.abs(previous.point.y-hit.point.y)<.005,'step or gap at '+[x,mm]);
      if(hit.object.material===paint)return hit.point;
      assert.ok(hit.object.material===glass);
      previous=hit;
    }
    assert.fail('missing glass to boot transition at '+x);
  };
  const centre=seam(0),lip=surface(0,-2.42).point;
  assert.ok(centre.z-lip.z>.39&&centre.z-lip.z<.47);
  assert.ok(centre.y-lip.y>.025&&centre.y-lip.y<.06);
  for(const x of [-.58,.58]){
    const corner=seam(x);
    assert.ok(corner.z-centre.z>.09&&corner.z-centre.z<.15);
    assert.ok(corner.y<centre.y&&corner.y>centre.y-.03);
  }
});

const f458s=['f458italia','f458speciale'];

test('utility and redrawn panels close at every glass, lamp and wheel well seam',()=>{
  for(const id of [...swiftModels,...swiftSport6MT,...miniHatches,'sport95','r34','r35','tour01',...ndModels,...gc8Models,...vaModels,...fitModels,...golfModels,'focusrs',...rx8Models,...toyota86,...toyotaHybrids,'gtir','evo3',...cp9aModels,'gryaris',...integraB18Models,...dc5Models,...ek9Models,'ep3','ep3fl','fd2','fl5','sq7','x7g07','cayman98727','cayman987','c6z06','vipervx','grs184','majesta04','f60jcw',...efModels,'eg6','broncoraptor','utility16','prado14','pickup15','hiace200','van20','x6mf96','m3g80','e82135i','e87120i','e90','e90323','f45tourer',...f458s]){
    const edges=new Map();
    // Include mirror faces and inset lamps on the Blender models, excluding
    // overlays such as the Speciale roof stripe. Each edge must have opposite uses.
    const {shell}=models[id];
    // Include the welded tubes and dark bores, leaving out unrelated grilles and trim.
    const start=CAR_SHAPES[id].exhaustStart;
    const hasExhaust=start||nativeExhausts.has(id)||id==='vipervx'||integraB18Models.includes(id)||dc5Models.includes(id)||toyota86.includes(id);
    const exhaust=hasExhaust?shell.children.find(m=>m.material?.color?.getHex()===0x0b1016):null;
    // EF: the centre garnish and narrow bumper mouldings are welded.
    // Only the door pinstripes sit on the surface.
    const efRed=efModels.includes(id)?shell.children.find(m=>m.material?.color?.getHex()===0xe31e32):null;
    const panels=CAR_SHAPES[id].mesh
      ?shell.children.filter((m,i)=>i<2||m.userData.ndSkirt||(m.userData.hideInHoodView&&!m.userData.stripe&&m.name!=='Roof stripe')||
        (id==='vipervx'&&['Body stripe','Roof stripe','Metal trim'].includes(m.name))||
        (hasExhaust&&(m.name==='Metal trim'||m===exhaust))||
        (['f56jcw','f60jcw'].includes(id)&&m.material?.color?.getHex()===0xe31e32)|| // inset grille rail
        (id==='fl5'&&m.material?.color?.getHex()===0xedf1f5)||
        ((id==='gc8wrx'||swiftModels.includes(id)||swiftSport6MT.includes(id)||cp9aModels.includes(id)||rx8Models.includes(id))&&m.name==='Fog lamps')||
        (id==='zc33s'&&m.material?.color?.getHex()===0xe31e32)||
        (rx8Models.includes(id)&&[0xe31e32,0x3c3c42].includes(m.material?.color?.getHex()))||
        m===efRed||m.name==='Mirror glass'||m.name==='Mirror housings'||m.name==='Silver surrounds')
      :shell.children.slice(0,4);
    if(ndModels.includes(id)){
      // The outer skin meets the cockpit liner. Seats, hoops and the
      // single-layer windscreen are separate shells inside this opening.
      const cabin=shell.children[2];
      panels[panels.indexOf(cabin)]=cabin.children[0];
    }
    if(id==='x6mf96'||CAR_SHAPES[id].mesh){
      panels.push(...shell.children.filter(m=>m.material===shell.userData.headlamps.head||m.material===player.tail));
    }
    if(id==='x6mf96')panels.push(exhaust,shell.children.find(m=>m.name==='Metal trim'));
    for(const mesh of panels.flatMap(part=>part.isGroup?part.children:[part])){
      const p=mesh.geometry.attributes.position;
      const key=i=>[p.getX(i),p.getY(i),p.getZ(i)].join(',');
      for(let i=0;i<p.count;i+=3)for(let j=0;j<3;j++){
        // The GT-Rs, Swifts, VA, Countryman and RX-8 weld their grille openings into the shell.
        if(mesh===exhaust&&!swiftModels.includes(id)&&!swiftSport6MT.includes(id)&&!['sport95','r34','r35','f60jcw',...rx8Models,...vaModels].includes(id)&&(start?i<start.grille:p.getZ(i)>0))continue;
        if(start&&mesh.name==='Metal trim'&&id!=='vipervx'&&i<start.metal)continue;
        if(mesh===efRed&&Math.abs(p.getZ(i))<1)continue;
        // CP9A uses the same finish on its blank front plate and exhaust sleeve.
        if(cp9aModels.includes(id)&&mesh.name==='Metal trim'&&p.getZ(i)>0)continue;
        // The EP3 door handles share the finish of the two closed sleeves.
        if(ep3Models.includes(id)&&mesh.name==='Metal trim'&&p.getZ(i)>-1.8)continue;
        // Include both welded bumper recesses and all three exhausts.
        // Only the upper hatch strip and bright fin edges sit on top.
        if(id==='fl5'&&mesh===exhaust&&p.getY(i)>.9)continue;
        if(id==='fl5'&&mesh.name==='Metal trim'&&Math.abs(p.getX(i))>.205)continue;
        // The ZN6 also uses metal for the front indicators and reverse light.
        if(id==='gt86'&&mesh.name==='Metal trim'&&(p.getZ(i)>0||Math.abs(p.getX(i))<.3))continue;
        const a=key(i+j),b=key(i+(j+1)%3),edge=a<b?a+' '+b:b+' '+a;
        const uses=edges.get(edge)??[];
        uses.push(a<b?1:-1);
        edges.set(edge,uses);
      }
    }
    for(const [edge,uses] of edges){
      assert.ok(uses.length===2&&uses[0]===-uses[1],id+' unpaired edge '+edge);
    }
  }
});

test('redrawn traffic cars preserve the player model’s window positions and normals',()=>{
  const fleet=trafficMeshes({T,models,shapes:CAR_SHAPES,scene:new T.Scene(),capacity:1,shadow:new T.Texture(),ground:()=>0});
  try{
    for(const id of [...swiftModels,...swiftSport6MT,...miniHatches,'sport95','r34','r35',...vaModels,...fitModels,...golfModels,'focusrs',...rx8Models,...toyota86,'gt93',...toyotaHybrids,'gtir','evo3',...cp9aModels,'gryaris','utility16','prado14',...integraB18Models,...dc5Models,...ek9Models,'ep3','ep3fl','fd2','fl5','sq7','x7g07','cayman98727','cayman987','c6z06','vipervx','grs184','majesta04','f60jcw',...efModels,'eg6','broncoraptor',...e9xModels,'e82135i','e87120i','m3g80','f45tourer','x6mf96',...f458s]){
      const {shell}=models[id];
      const car={x:0,y:0,z:0,type:id,fx:0,fz:1,pitch:0,yaw:0,style:0,edge:{from:0},halfWidth:1,halfLength:2.5};
      fleet.render([car],car,0,0);
      const pane=CAR_SHAPES[id].cockpit?shell.getObjectByName('Roadster curved windscreen'):
        shell.children.find(m=>m.material?.roughness===.19);
      const traffic=fleet.meshes.find(m=>m.name==='Traffic '+id+' glass');
      const source=pane.geometry.attributes,baked=traffic.geometry.attributes;
      if(CAR_SHAPES[id].cockpit){
        assert.ok(traffic.material.transparent&&!traffic.material.depthWrite&&!traffic.castShadow,id);
        assert.equal(baked.color.itemSize,4,id);
        for(let i=0;i<baked.color.count;i++)assert.ok(Math.abs(baked.color.getW(i)-pane.material.opacity)<1e-6,id);
      }
      for(const field of ['position','normal']){
        const a=source[field].array,b=baked[field].array;
        assert.equal(a.length,b.length);
        for(let i=0;i<a.length;i++){
          const offset=field==='position'&&i%3===1?shell.position.y:0;
          assert.ok(Math.abs(a[i]+offset-b[i])<1e-6,id+' glass '+field+' at '+i);
        }
      }
    }
  }finally{fleet.dispose()}
});

test('Viper GTS stripes join the painted panels, stop at the glass and resume on the rear bumper',()=>{
  const {shell,paint,roof}=models.vipervx;
  const {head,center}=shell.userData.headlamps;
  const {frontIndicator,rearIndicator}=CAR_SHAPES.vipervx;
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  function first(origin,direction){
    ray.set(new T.Vector3(...origin),new T.Vector3(...direction));
    return ray.intersectObjects(shell.children,true)[0];
  }
  for(const side of [-1,1]){
    const top=(x,z)=>first([side*x,2,z],[0,-1,0]).object;
    for(const z of [1.91,1.25,.68,-.58,-2.04]){
      const onRoof=z===-.58,base=onRoof?roof:paint;
      assert.equal(top(.02,z).material,base);
      assert.equal(top(.35,z).material,base);
      const stripe=top(.18,z);
      assert.equal(stripe.material.color.getHex(),0xf1eee4);
      assert.equal(!!stripe.userData.hideInHoodView,onRoof);
    }
    for(const z of [.21,-1.54])assert.equal(top(.18,z).material.roughness,.19);
    for(const [y,sign] of [[.18,1],[.49,1],[.88,-1],[.41,-1]]){
      const band=first([side*.18,y,3*sign],[0,0,-sign]).object;
      assert.equal(band.name,'Body stripe');
    }
    for(const [p,sign] of [[center.toArray(),1],[frontIndicator,1],[rearIndicator,-1]]){
      const [x,y,z]=p;
      const hit=first([side*x,y,sign*3],[0,0,-sign]);
      assert.equal(hit.object.material,sign===1?head:player.tail);
      assert.ok(Math.abs(hit.point.z-z)<.001,'VX I lamp anchor '+p);
    }
    for(const [x,z] of [[.06,1.69],[.47,1.411]])assert.equal(top(x,z).material.color.getHex(),0x0b1016);
  }
});

test('458 roof, mirrors, exhausts and Speciale livery remain distinct in the assembled car',()=>{
  const ray=new T.Raycaster();
  for(const id of f458s){
    const {shell,paint,roof}=models[id];
    shell.updateMatrixWorld(true);
    const special=id==='f458speciale';
    const hit=(origin,direction)=>{
      ray.set(new T.Vector3(...origin),new T.Vector3(...direction));
      return ray.intersectObjects(shell.children)[0];
    };
    const fromAbove=(x,z)=>hit([x,2,z],[0,-1,0]).object;
    for(const side of [-1,1]){
      assert.equal(fromAbove(.3*side,0).material,roof,id);
      for(const z of [1.74,0,-1.87]){
        const center=fromAbove(.05*side,z),edge=fromAbove(.136*side,z);
        if(special){
          assert.equal(center.material.color.getHex(),0x244178);
          assert.equal(edge.material.color.getHex(),0xf1eee4);
          for(const stripe of [center,edge])assert.equal(!!stripe.userData.hideInHoodView,z===0);
        }else{
          assert.equal(center.material,z===0?roof:paint);
          assert.equal(edge.material,center.material);
        }
      }
      for(const z of [.95,-1.1])assert.equal(fromAbove(.12*side,z).material.roughness,.19,id+' glass');
      assert.equal(hit([side*1.045,.871,-2],[0,0,1]).object.name,'Mirror glass');
      const exhaust=x=>hit([side*x,special?.39:.365,-3],[0,0,1]).object.material.color.getHex()===0x0b1016;
      assert.equal(exhaust(.005),!special,id);
      assert.equal(exhaust(.11),!special,id);
      assert.equal(exhaust(.334),special,id);
    }
  }
});

test('458 bumper facets on either side of the plate have no diagonal shading seams',()=>{
  const ray=new T.Raycaster();
  for(const id of f458s){
    const {shell}=models[id];
    shell.updateMatrixWorld(true);
    for(const sign of [-1,1]){
      const normal=(x,y)=>{
        ray.set(new T.Vector3(sign*x,y,-3),new T.Vector3(0,0,1));
        return ray.intersectObject(shell.children[0])[0].face.normal;
      };
      for(const [inner,outer] of [[.42,.61],[.66,.8]]){
        const a=normal(inner,.51),b=normal(outer,.66);
        assert.ok(a.distanceTo(b)<1e-4,id+' rear bumper at '+sign*inner);
      }
    }
  }
});

test('Speciale stripes stay flush with every panel, clear of the windows',()=>{
  const {shell,roof,paint}=models.f458speciale;
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
  // Check both sides at the edge of the glass and across every break in slope.
  for(const side of [-1,1])for(const x of [.06,.13]){
    for(const z of [2.22,1.78,1.4,.45,.1,-.32,-.55,-1.64,-2.01]){
      ray.ray.origin.set(side*x,2,z);
      const [stripe,support]=ray.intersectObjects(shell.children);
      assert.equal(support.object.material,Math.abs(z)<1?roof:paint,'support at '+z);
      const gap=support.distance-stripe.distance;
      assert.ok(gap>.001&&gap<.005,'livery gap at '+[x,z,gap]);
    }
  }
});

for(const [id,border,panels] of [
  ['ek9',[.91,1.305],[
    [[.55,.86],[.55,-.86],[.7,0],[.45,-.25]],
    [[.76,1.15],[.8,.55],[.84,0],[.88,-.8],[.91,-1.42]]
  ]],
  ...dc5Models.map(id=>[id,[.962+dc5Lift(id),1.33+dc5Lift(id)],[
    [[.55,.86],[.55,-.86],[.7,0],[.45,-.25]],
    [[.80,1.15],[.82,.55],[.85,0],[.88,-.8],[.91,-1.42]]
  ]]),
  ['m3g80',[.99,1.385],[
    [[.55,.86],[.55,-.86],[.7,0],[.45,-.25]],
    [[.856,1.45],[.918,.74],[.954,0],[.969,-.8],[.98,-1.47]]
  ]],
  ['e90',[.934,1.36],[
    // The rising shoulder, upper fold and central door are distinct planes.
    [[.74,.86],[.765,0],[.8,-.86]],
    [[.55,.86],[.63,-.86],[.7,0],[.62,-.25]],
    [[.811,1.15],[.845,.55],[.857,0],[.907,-.8],[.935,-1.42]]
  ]],
  ...golfModels.map(id=>[id,[.935,1.37],[
    [[.55,.86],[.55,-.86],[.7,0],[.45,-.25]],
    [[.856,1.15],[.88,.55],[.893,0],[.918,-.8],[.938,-1.29]]
  ]]),
  ['e87120i',[.98,1.357],[
    [[.55,.86],[.55,-.86],[.7,0],[.45,-.25]],
    [[.872,1.15],[.886,.55],[.906,0],[.928,-.8],[.945,-1.29]]
  ]],
  ['f45tourer',[1.015,1.49],[
    [[.55,.86],[.55,-.86],[.7,0],[.45,-.25]],
    [[.899,1.15],[.93,.55],[.959,0],[.994,-.8],[1.025,-1.42]]
  ]]
])test(id+' roof faces upwards and its door and shoulder highlights run continuously',()=>{
  const {shell,roof,paint}=models[id];
  // The roof colour is limited to the top panel, including after a respray.
  const top=shell.children.find(m=>m.material===roof);
  const frame=shell.children.find(m=>m.material===paint&&m.userData.hideInHoodView);
  assert.ok(frame&&top&&paint!==roof);
  for(const panel of [top,frame]){
    const {normal}=panel.geometry.attributes;
    for(let i=0;i<normal.count;i++)assert.ok(normal.getY(i)>0,'inverted roof or frame');
  }
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  ray.set(new T.Vector3(0,2,-.45),new T.Vector3(0,-1,0));
  assert.equal(ray.intersectObject(shell)[0].object.material,roof);
  for(const side of [-1,1]){
    for(const y of border){
      ray.set(new T.Vector3(2*side,y,-.45),new T.Vector3(-side,0,0));
      assert.equal(ray.intersectObject(shell)[0].object.material,paint,'painted window border');
    }
    for(const samples of panels){
      let first;
      for(const [height,z] of samples){
        ray.set(new T.Vector3(2*side,height,z),new T.Vector3(-side,0,0));
        const [hit]=ray.intersectObject(shell.children[0]);
        assert.ok(hit,'missing paint at '+[side,height,z]);
        first??=hit.face.normal;
        assert.ok(hit.face.normal.angleTo(first)<.001,'creased panel at '+[side,height,z]);
      }
    }
  }
});

test('Toyota profiles follow the wheelbase-calibrated side elevations',()=>{
  // Sample the actual rendered silhouette, including the cab-over front
  // radius, the short H300 bonnet and the Hilux bumper and recessed bed.
  for(const [id,points] of [
    ['hiace200',[[2.31,.98],[2.16,1.32],[1.73,1.68],[1.10,1.96],[-2.33,1.26]]],
    ['van20',[[2.48,1.02],[2.09,1.22],[1.32,1.62],[-2.42,1.98]]],
    // 2015 GUN126R (Outlines 28405). The bumper projects ahead of the grille.
    ['pickup15',[[2.51,.8],[2.4,.93],[2.28,1.09],[1.8,1.19],[.69,1.59],[-.42,1.815],[-2.73,.72]]]
  ]){
    const {shell}=models[id];
    shell.updateMatrixWorld(true);
    const height=(x,z)=>new T.Raycaster(new T.Vector3(x,3,z),new T.Vector3(0,-1,0))
      .intersectObjects(shell.children,true)[0]?.point.y;
    for(const [z,y] of points){
      const actual=height(0,z);
      assert.ok(Math.abs(actual-y)<.065,id+' at '+z+' m, got '+actual);
    }
    if(id==='pickup15')assert.ok(height(.81,-1.86)-height(0,-1.86)>.4,'open load bed');
    const glass=shell.children.find(m=>m.material.roughness===.19);
    const at=(z,y)=>new T.Raycaster(new T.Vector3(2,y,z),new T.Vector3(-1,0,0))
      .intersectObjects(shell.children,true)[0]?.object;
    assert.equal(at(.65,1.44)===glass,true,id+' driver window');
    assert.equal(at(-1.6,1.56)===glass,id==='hiace200',id+' rear side glass');
  }
});

test('2015 Hilux SR5 lamps meet the tapered grille and sweep back above the arch',()=>{
  const {shell}=models.pickup15;
  shell.updateMatrixWorld(true);
  const head=shell.userData.headlamps.head;
  const ray=new T.Raycaster();
  const lit=(x,y,z)=>{
    ray.ray.origin.set(x,y,z);
    return ray.intersectObjects(shell.children,true)[0]?.object.material===head;
  };
  for(const side of [-1,1]){
    ray.ray.direction.set(0,0,-1);
    // The grille is wider at the bottom. Both lamps have a low, nearly level sill.
    assert.equal(lit(side*.505,.88,3),false);
    assert.equal(lit(side*.505,.98,3),true);
    for(const x of [.56,.72,.81]){
      assert.equal(lit(side*x,.83,3),false);
      assert.equal(lit(side*x,.88,3),true);
    }
    ray.ray.direction.set(-side,0,0);
    // At each height sample the space just outside the two ends as well.
    for(const [y,rear,front] of [[.91,2.03,2.30],[1,1.88,2.29]]){
      assert.equal(lit(side*2,y,rear-.04),false);
      for(let z=rear+.04;z<front-.02;z+=.01){
        assert.ok(lit(side*2,y,z),'gap in Hilux lamp at '+[side,y,z]);
      }
      assert.equal(lit(side*2,y,front+.04),false);
    }
  }
});

const roadsters=['s2000','na6','na8','nb1','nb8',...ncModels,...ndModels];

test('wrapped front and rear lamps stay visible past the bumper and trim',t=>{
  const ray=new T.Raycaster(),point=new T.Vector3();
  for(const id of ['prado14',...f458s,'broncoraptor',...e9xModels,'f45tourer','m3g80','x6mf96','pickup15','van20','hiace200','e60535d','e60m5','e46330ci','e46330cd','e82135i','e87120i','cl7',...miniHatches,...ek9Models,'fd2','fl5','sq7','x7g07','cayman98727','cayman987','c6z06','vipervx','grs184','majesta04','f60jcw',...efModels,'eg6',...integraB18Models,...dc5Models,'city13','zc31s',...swiftSport6MT,'utility16','crv','gt93','tour01','r32','sport95','r34','r35','saloon03','sedan05',...gc8Models,...vaModels,...golfModels,'focusrs',...rx8Models,...toyota86,...toyotaHybrids,'gtir','evo3',...cp9aModels,'gryaris',...fitModels,...roadsters]){
    const {shell}=models[id];
    if(shell.popups){
      shell.popups.setTravel(1);
      t.after(()=>{shell.popups.setTravel(0);shell.updateMatrixWorld(true)});
    }
    shell.updateMatrixWorld(true);
    for(const sign of [1,-1]){
      const material=sign>0?shell.userData.headlamps.head:player.tail;
      const lamp=shell.children.find(m=>m.material===material);
      const p=lamp.geometry.attributes.position;
      const sides=new Set();
      for(let i=0;i<p.count;i+=3){
        const centre=new T.Vector3();
        for(let j=0;j<3;j++)centre.add(point.fromBufferAttribute(p,i+j));
        centre.divideScalar(3).applyMatrix4(lamp.matrixWorld);
        const side=Math.sign(centre.x);
        sides.add(side);
        for(const angle of [0,35]){
          const view=new T.Vector3(side*Math.tan(angle*Math.PI/180),0,sign).normalize();
          ray.set(centre.clone().add(view),view.negate());
          const hit=ray.intersectObjects(shell.children,true)[0];
          assert.ok(hit?.object===lamp||(sign<0&&hit?.object.name==='Rear indicator lenses'),id+' hidden lamp facet '+i/3+' at '+angle+' degrees');
        }
      }
      assert.deepEqual(sides,new Set([-1,1]),id+' left and right lamps');
    }
  }
});

test('coupe and Accord shoulders continue over the lamps without a hollow at the C-pillar',()=>{
  const ray=new T.Raycaster();
  for(const id of ['e46330ci','e46330cd','e82135i','cl7']){
    const body=models[id].shell.children[0];
    body.updateWorldMatrix(true,false);
    const [z,,top,,drop]=CAR_SHAPES[id].body[1],belt=top-drop;
    const normal=(x,y,z,dx,dz)=>{
      ray.set(new T.Vector3(x,y,z),new T.Vector3(dx,0,dz));
      const [hit]=ray.intersectObject(body);
      assert.ok(hit,id+' gap in the rear quarter');
      return hit.face.normal;
    };
    for(const side of [-1,1]){
      // Compare the planes across the last body section, on both sides of the crease.
      for(const height of [belt-.03,belt+.035,belt+.075]){
        const front=normal(2*side,height,z+.06,-side,0);
        const rear=normal(2*side,height,z-.025,-side,0);
        assert.ok(front.angleTo(rear)<Math.PI/180,id+' rear quarter changes direction at '+height);
      }
      // The shoulder must still face upwards where it turns onto the lamp surround.
      for(const width of [.6,.72]){
        const shoulder=normal(side*width,belt+.045,-3,0,1);
        assert.ok(shoulder.y>.15&&shoulder.z<0,id+' inverted shoulder at '+side*width);
      }
    }
  }
});

test('the Prius hatches have a glazed strip under the blade and Aqua has one roof-hung backlight',()=>{
  const ray=new T.Raycaster();
  for(const id of toyotaHybrids){
    const {shell,paint}=models[id];
    shell.updateMatrixWorld(true);
    const glass=shell.children.find(m=>m.material.roughness===.19).material;
    const {head,center}=shell.userData.headlamps;
    const [x,y,z]=CAR_SHAPES[id].rearIndicator;
    const fromEnd=(x,y,sign=-1)=>{
      ray.set(new T.Vector3(x,y,sign*3),new T.Vector3(0,0,-sign));
      return ray.intersectObject(shell)[0];
    };
    for(const side of [-1,1]){
      const beam=fromEnd(side*center.x,center.y,1),signal=fromEnd(side*x,y);
      assert.equal(beam.object.material,head,id+' headlamp');
      assert.equal(signal.object.material,player.tail,id+' indicator');
      mm(beam.point.z,center.z*1000,id+' beam depth');
      mm(signal.point.z,z*1000,id+' signal depth');
      const at=h=>fromEnd(side*.32,h).object.material;
      assert.equal(at(.94),paint,id+' hatch below glass');
      assert.equal(at(1.04),glass,id+' rear visibility');
      if(id==='hybrid12'){
        assert.equal(at(1.15),glass,'Aqua uninterrupted glass');
        assert.equal(at(1.31),models[id].roof,'Aqua upper lip');
      }else{
        assert.equal(at(1.15),id==='nhw20'?paint:shell.children[1].material,id+' divider finish');
        assert.equal(at(1.26),glass,id+' upper glass');
      }
    }
  }
});

test('NHP10 traffic signals blink in the bumper and the upper tail lens, independently of braking',()=>{
  const {shell}=models.hybrid12,{frontIndicator,rearIndicator}=CAR_SHAPES.hybrid12;
  const ray=new T.Raycaster(),matrix=new T.Matrix4(),center=new T.Vector3(),color=new T.Color();
  shell.updateMatrixWorld(true);
  const fleet=trafficMeshes({T,models,shapes:CAR_SHAPES,scene:new T.Scene(),capacity:1,shadow:new T.Texture(),ground:()=>0});
  const car={id:0,type:'hybrid12',x:0,y:0,z:0,fx:0,fz:1,yaw:0,style:0,halfWidth:.8475,halfLength:2};
  const origin={x:0,z:0};
  try{
    for(const side of [-1,1]){
      car.indicator=side;
      car.braking=false;
      fleet.render([car],origin,.1,1);
      const blink=fleet.meshes.find(m=>m.name==='Traffic indicators');
      const tail=fleet.meshes.find(m=>m.name==='Traffic hybrid12 tail');
      const paint=fleet.meshes.find(m=>m.name==='Traffic hybrid12 paint');
      assert.equal(paint.material.roughness,models.hybrid12.paint.roughness);
      assert.equal(blink.count,2);
      const body=new T.Matrix4();
      tail.getMatrixAt(0,body);
      body.invert();
      for(const [i,[x,y,z]] of [rearIndicator,frontIndicator].entries()){
        const sign=i===0?-1:1;
        blink.getMatrixAt(i,matrix);
        center.setFromMatrixPosition(matrix.premultiply(body));
        mm(center.x,side*x*1000,'Aqua indicator side');
        mm(center.y,y*1000,'Aqua indicator height');
        mm(center.z,(z+sign*.018)*1000,'Aqua indicator clearance');
        assert.ok(i?y<.56:y>1.05,'Aqua indicator in the wrong lamp');
        ray.set(new T.Vector3(side*x,y,3*sign),new T.Vector3(0,0,-sign));
        const hit=ray.intersectObject(shell)[0];
        mm(hit.point.z,z*1000,'Aqua signal on its lens');
        if(i)assert.equal(hit.object.material.color.getHex(),0x939ea5);
        else assert.equal(hit.object.material,player.tail);
        // Check the rendered footprint, including the narrow top of each lens.
        const box=new T.Box3().setFromBufferAttribute(blink.geometry.attributes.position).applyMatrix4(matrix);
        mm(box.max.x-box.min.x,36,'Aqua indicator width');
        mm(box.max.y-box.min.y,44,'Aqua indicator height');
        for(const u of [box.min.x,box.max.x])for(const v of [box.min.y,box.max.y]){
          ray.set(new T.Vector3(u,v,3*sign),new T.Vector3(0,0,-sign));
          const corner=ray.intersectObject(shell)[0];
          assert.equal(corner.object,hit.object,'Aqua indicator spills past lens');
          assert.ok(sign>0?box.max.z>corner.point.z:box.min.z<corner.point.z,'hidden indicator corner');
        }
      }
      tail.getColorAt(0,color);
      const running=color.r;
      car.braking=true;
      fleet.render([car],origin,.5,1);
      assert.equal(blink.count,0);
      tail.getColorAt(0,color);
      assert.ok(color.r>running&&color.r===color.g&&color.g===color.b);
      assert.equal(tail.material.color.getHex(),0xe32032);
    }
  }finally{fleet.dispose()}
});

test('NHP10 has an upturned chin, a rising sill crease and a recess below the hatch handle',()=>{
  const body=models.hybrid12.shell.children[0],ray=new T.Raycaster();
  body.updateWorldMatrix(true,false);
  for(const side of [-1,1]){
    const end=(x,y,sign)=>{
      ray.set(new T.Vector3(side*x,y,sign*3),new T.Vector3(0,0,-sign));
      return sign*ray.intersectObject(body)[0].point.z;
    };
    const front=y=>end(.24,y,1),rear=y=>end(.08,y,-1);
    // Check the paint itself, independently of the grille and both number plates.
    assert.ok(front(.243)>front(.30)+.025 && front(.406)>front(.30)+.01,'lower grille lip');
    assert.ok(rear(.86)>rear(.795)+.05 && rear(.54)>rear(.86)+.05,'handle and bumper');
    const flank=(y,z)=>{
      ray.set(new T.Vector3(side*2,y,z),new T.Vector3(-side,0,0));
      return ray.intersectObject(body)[0];
    };
    // Toyota's side drawing runs from 342 mm under the front door up to
    // 500 mm just ahead of the rear arch. Check relief along both runs.
    for(const [z,h] of [[.65,.349],[-.18,.383],[-.66,.47],[-.8,.5]]){
      const width=y=>side*flank(y,z).point.x;
      assert.ok(width(h)>width(h-.09)+.01&&width(h)>width(h+.09)+.005,'Aqua lower crease at '+z);
    }
    // The A-pillar and lamp corners define one flat wing, with no diagonal highlight.
    const normal=flank(.85,1.22).face.normal;
    assert.ok(normal.dot(flank(.94,1.22).face.normal)>.99999,'front fender plane');
  }
});

test('Aqua carries the C pillar and shoulder into a single tall red lamp on each side',()=>{
  const {shell,paint,roof}=models.hybrid12,ray=new T.Raycaster();
  shell.updateMatrixWorld(true);
  assert.equal(roof.roughness,paint.roughness);
  assert.ok(paint.roughness>=.44&&paint.roughness<=.54,'Aqua C pillar highlight');
  const lamps=shell.children.filter(m=>m.material===player.tail);
  assert.equal(lamps.length,1);
  assert.equal(lamps[0].geometry.attributes.color,undefined);
  for(const side of [-1,1]){
    const flank=(y,z)=>{
      ray.set(new T.Vector3(side*2,y,z),new T.Vector3(-side,0,0));
      return ray.intersectObject(shell)[0];
    };
    // Follow each flat facet across material and mesh boundaries. The
    // upper rail meets the spoiler, the three lower facets meet the lens.
    const strip=(samples,end,material=player.tail)=>{
      const first=flank(...samples[0]);
      for(const [y,z,expected] of [...samples.map(p=>[...p,paint]),[...end,material]]){
        const hit=flank(y,z);
        assert.equal(hit.object.material,expected,'Aqua material at '+[y,z]);
        assert.ok(first.face.normal.dot(hit.face.normal)>.99999,'Aqua tilted facet at '+[y,z]);
        const normals=hit.object.geometry.attributes.normal;
        for(const vertex of [hit.face.a,hit.face.b,hit.face.c]){
          const normal=new T.Vector3().fromBufferAttribute(normals,vertex);
          assert.ok(normal.dot(first.face.normal)>.99999,'Aqua shading normal at '+[y,z]);
        }
        assert.ok(Math.abs(hit.point.clone().sub(first.point).dot(first.face.normal))<.00001);
      }
      return first.face.normal;
    };
    const rail=strip([[1.32,-1.15],[1.3,-1.28],[1.265,-1.37]],[1.285,-1.575],roof);
    const pillar=strip([[1.11,-1.13],[1.22,-1.2],[1.1,-1.28],[1.24,-1.32],[1.17,-1.43]],[1.12,-1.53]);
    const shoulder=strip([[1.018,-1.31],[.99,-1.39],[1.01,-1.43]],[1.008,-1.54]);
    const flankPanel=strip([[.85,-1.36],[.81,-1.45],[.883,-1.51],[.636,-1.615],[.692,-1.68]],[.88,-1.59]);
    assert.ok(rail.y>pillar.y+.1,'Aqua fold above the rear side window');
    assert.ok(shoulder.y>pillar.y+.12&&shoulder.y>flankPanel.y+.25,'Aqua raised shoulder');
    // A red blade reaches the roof lip, without a separate round centre
    // or a gap at the junction of the rear window and the hatch.
    for(const [height,x0,x1] of [[.76,.61,.68],[.93,.61,.74],[1.01,.61,.72],[1.12,.59,.65],[1.21,.57,.60]]){
      for(let x=x0;x<=x1+.00001;x+=.005){
        ray.set(new T.Vector3(side*x,height,-3),new T.Vector3(0,0,1));
        assert.ok(ray.intersectObject(shell)[0]?.object===lamps[0],'Aqua split lens at '+[side*x,height]);
      }
    }
  }
});

test('CP9A GSR fascia, bonnet openings, factory wings and single left exhaust distinguish V and VI',()=>{
  for(const id of cp9aModels){
    const vi=id==='evo6', shape=CAR_SHAPES[id];
    const {shell,paint,factoryWing}=models[id], {head,center}=shell.userData.headlamps;
    shell.updateMatrixWorld(true);
    const ray=new T.Raycaster();
    const first=(x,y,z,dy,dz)=>{
      ray.set(new T.Vector3(x,y,z),new T.Vector3(0,dy,dz));
      return ray.intersectObject(shell)[0];
    };
    const front=(x,y)=>first(x,y,3,0,-1);
    const rear=(x,y)=>first(x,y,-3,0,1);
    const down=(x,z)=>first(x,2,z,-1,0);
    const duct=front(0,.35).object.material;
    assert.ok(duct!==paint);
    assert.equal(front(vi?.41:0,vi?.38:.48).object.name,'Metal trim');
    assert.ok((front(0,.45).object.material===duct)===vi,id+' plate clears VI intercooler');
    assert.ok(down(0,1.65).object.material===paint);
    assert.ok(down(-.598,1.345).object.material===duct);
    assert.ok(down(.598,1.345).object.material===paint);
    const [ix,iy,iz]=shape.frontIndicator,[rx,ry,rz]=shape.rearIndicator;
    const body=shell.children[0].geometry.attributes.position;
    for(const [z,x] of [[1.255,877.5],[-1.255,885]]){
      for(const {width} of outerPaintSection(body,z))mm(width,x,id+' CP9A flare');
    }
    for(const sign of [-1,1]){
      for(const [x,y,z] of [[center.x,center.y,center.z],[ix,iy,iz]]){
        const hit=front(sign*x,y);
        assert.ok(hit.object.material===head);
        assert.ok(Math.abs(hit.point.z-z)<.002,id+' front lamp');
      }
      const tail=rear(sign*rx,ry);
      assert.ok(tail.object.material===player.tail&&Math.abs(tail.point.z-rz)<.002);
      assert.equal(front(sign*(vi?.668:.487),.395).object.name,'Fog lamps');
      assert.ok(down(sign*.2,1.65).object.material===duct);
      assert.ok(rear(sign*.3,1.16).point.z>-1.71,id+' gap below top blade');
      assert.ok(rear(sign*.3,1.21).object===factoryWing,id+' upper blade');
      assert.equal(rear(sign*.3,1.108).object===factoryWing,vi,id+' lower blade');
    }
    assert.equal(rear(0,1.06).object===factoryWing,vi,id+' centre stay');
    // A removable OEM spoiler rests on the sloped deck. Check the bottom
    // of each foot against the painted lid, including the VI centre support.
    const base=factoryWing.geometry.attributes.position;
    const feet=new Set();
    for(let i=0;i<base.count;i++){
      const x=base.getX(i),y=base.getY(i),z=base.getZ(i);
      if(y>1.025)continue;
      ray.set(new T.Vector3(x,1.05,z),new T.Vector3(0,-1,0));
      const [hit]=ray.intersectObject(shell.children[0]);
      assert.ok(hit&&y>=hit.point.y&&y-hit.point.y<.0005,id+' factory wing seat');
      feet.add(Math.abs(x)<.05?0:Math.sign(x));
    }
    assert.deepEqual([...feet].sort(),vi?[-1,0,1]:[-1,1]);
    assert.ok(nativeExhausts.has(id));
    assert.deepEqual(exhaustLayouts[id].map(t=>t.x),[500]);
    mm(rear(.5,.282).point.z,-2092,id+' hollow tip');
    assert.ok(rear(-.5,.282).object.material===paint);
  }
});

test('CE9A GSR keeps the twin bonnet vents, body-mounted lights and two clear wing openings',()=>{
  const {shell,paint}=models.evo3;
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  const first=(x,y,z,dy,dz)=>{
    ray.set(new T.Vector3(x,y,z),new T.Vector3(0,dy,dz));
    return ray.intersectObject(shell)[0];
  };
  const down=(x,z)=>first(x,2,z,-1,0);
  const rear=(x,y)=>first(x,y,-3,0,1);
  const {head,center}=shell.userData.headlamps;
  const [rx,ry,rz]=CAR_SHAPES.evo3.rearIndicator;
  const duct=first(0,.395,3,0,-1).object.material;
  assert.notEqual(duct,paint);
  assert.equal(down(0,1.73).object.material,paint);
  assert.equal(down(-.49,1.47).object.material,duct);
  assert.equal(down(.49,1.47).object.material,paint);
  mm(rear(0,1.12).point.z,-2076,'wing centre brace');
  for(const s of [-1,1]){
    const bulb=first(s*center.x,center.y,3,0,-1),tail=rear(s*rx,ry);
    assert.equal(bulb.object.material,head);
    assert.equal(tail.object.material,player.tail);
    assert.ok(Math.abs(bulb.point.z-center.z)<.002&&Math.abs(tail.point.z-rz)<.002);
    assert.equal(first(s*.55,.4,3,0,-1).object.material,duct);
    assert.equal(first(s*.4,.4,3,0,-1).object.material,paint);
    const vent=down(s*.2,1.73);
    assert.notEqual(vent.object.material,paint);
    assert.ok(vent.point.y>.79&&vent.point.y<.82);
    mm(down(s*.3,-2.0).point.y,1225,'wing top');
    mm(rear(s*.63,1.12).point.z,-2076,'wing end plate');
    assert.ok(rear(s*.3,1.12).point.z>-1.69,'clear space below wing');
    for(const z of [-1.35,-1.55,-1.75]){
      ray.set(new T.Vector3(s*.821,2,z),new T.Vector3(0,-1,0));
      const [hit]=ray.intersectObject(shell.children[0]);
      assert.ok(hit?.face.normal.y>.6,'continuous upward shoulder '+[s,z]);
    }
  }
});

test('VA arches have a folded lip and the roof uses two flat pitches per side',()=>{
  const ray=new T.Raycaster(),first=new T.Vector3(),other=new T.Vector3();
  for(const id of vaModels){
    const {shell,paint,roof}=models[id];
    shell.updateMatrixWorld(true);
    assert.equal(shell.getObjectByName('Fog lamps'),undefined);
    const body=shell.children[0];
    shell.traverseVisible(mesh=>{
      if(!mesh.isMesh||(mesh.material!==paint&&mesh.material!==roof))return;
      const {index,attributes:{normal}}=mesh.geometry;
      const at=i=>index?index.getX(i):i;
      for(let i=0;i<(index?.count??normal.count);i+=3){
        first.fromBufferAttribute(normal,at(i));
        for(let j=1;j<3;j++)assert.ok(first.distanceTo(other.fromBufferAttribute(normal,at(i+j)))<1e-5,
          id+' interpolated paint normal on '+mesh.name+' triangle '+i/3);
      }
    });
    for(const side of [-1,1]){
      const slopes=[.12,.44,.50,.55].map(x=>{
        ray.set(new T.Vector3(x*side,2,-.4),new T.Vector3(0,-1,0));
        const [hit]=ray.intersectObjects(shell.children,true);
        assert.equal(hit.object.material,roof);
        return side*hit.face.normal.x/hit.face.normal.y;
      });
      assert.ok(Math.abs(slopes[0]-.03)<.001&&slopes[2]>.3&&slopes[2]<.4);
      assert.ok(Math.abs(slopes[0]-slopes[1])<1e-5&&Math.abs(slopes[2]-slopes[3])<1e-5);
      for(const [z,crown] of [[1.325,.719],[-1.325,.713]]){
        const sample=y=>{
          ray.set(new T.Vector3(side*2,y,z),new T.Vector3(-side,0,0));
          return ray.intersectObject(body)[0];
        };
        // A distinct outer lip turns into the broad fender panel above it.
        const lip=sample(crown+.008),panel=sample(crown+.055);
        assert.ok(Math.abs(lip.point.x)>Math.abs(panel.point.x)+.004,id+' arch width');
        assert.ok(lip.face.normal.y>panel.face.normal.y+.12,id+' arch return');
      }
    }
  }
});

test('the VA hood scoop, lights and roof stay aligned between the two deck treatments',()=>{
  const ray=new T.Raycaster();
  for(const id of vaModels){
    const {shell,paint,roof}=models[id];
    shell.updateMatrixWorld(true);
    const first=(x,y,z,dx,dy,dz)=>{
      ray.set(new T.Vector3(x,y,z),new T.Vector3(dx,dy,dz));
      return ray.intersectObjects(shell.children,true)[0];
    };
    const down=(x,z)=>first(x,2,z,0,-1,0);
    const {center,head}=shell.userData.headlamps;
    const [rx,ry,rz]=CAR_SHAPES[id].rearIndicator;
    mm(down(0,-.64).point.y,1465,id+' roof panel');
    mm(down(0,-1.118).point.y,1475,id+' antenna');
    assert.equal(down(0,-.65).object.material,roof);
    // International brochure p.27, scaled by the 2650 mm wheelbase.
    // Rotate height onto +X to trace the upper envelope across the full
    // bonnet, including the raised ribs either side of the scoop.
    const body=shell.children[0];
    const profile=body.geometry.attributes.position.clone().applyMatrix4(body.matrixWorld);
    profile.applyMatrix4(new T.Matrix4().makeRotationZ(-Math.PI/2));
    for(const [z,y] of [[2220,737],[2150,787],[2050,833],[1950,871],[1850,903],
                        [1800,919],[1775,953],[1650,966],[1450,974],[1270,990]]){
      const height=1000*outerPaintSection(profile,z/1000)[1].width;
      assert.ok(Math.abs(height-y)<10,id+' bonnet at '+z+' mm, height '+height);
    }
    for(const side of [-1,1]){
      const scoop=first(side*.22,.89,2.5,0,0,-1);
      assert.equal(scoop.object,shell.children[1]);
      mm(scoop.point.z,1811.753,id+' intake');
      const front=first(side*center.x,center.y,3,0,0,-1);
      const rear=first(side*rx,ry,-3,0,0,1);
      assert.equal(front.object.material,head);
      assert.equal(rear.object.material,player.tail);
      assert.ok(Math.abs(front.point.z-center.z)<.002&&Math.abs(rear.point.z-rz)<.002);
      const lid=down(side*.30,-2.10);
      assert.equal(lid.object.material,paint);
      if(id==='wrxsti'){
        assert.ok(lid.point.y>1.34);
        assert.equal(first(side*.58,1.18,-3,0,0,1).object.material,paint);
        assert.ok(first(side*.30,1.18,-3,0,0,1).point.z>-1.83,'open under wing');
      }else{
        assert.ok(lid.point.y>1.08&&lid.point.y<1.13);
        assert.ok(first(side*.58,1.18,-3,0,0,1).point.z>-1.83,'low trunk lip');
      }
    }
  }
});

const planCars=['rx8',...swiftSport6MT,...vaModels,...fitModels,...golfModels,...toyota86,...toyotaHybrids,'gtir','evo3',...cp9aModels,'gryaris',...integraB18Models,...dc5Models,'ek9','fl5',...efModels,'eg6',...f458s,'e90','e90323','f45tourer','m3g80','e46330ci','e46330cd','e82135i','e87120i','cl7',...miniHatches,'f60jcw','city13','zc31s'];

// Intersect the painted triangles with a transverse plane. The widest point
// on each side also locates the E90's sharp crease above the wheel arch.
function outerPaintSection(p,z){
  const sides=[{width:0,height:NaN},{width:0,height:NaN}];
  for(let a=0;a<p.count;a++){
    const b=a%3===2?a-2:a+1;
    const za=p.getZ(a),zb=p.getZ(b);
    if((za>z)===(zb>z))continue;
    const t=(z-za)/(zb-za),x=lerp(p.getX(a),p.getX(b),t);
    const side=sides[x<0?0:1];
    if(Math.abs(x)>side.width){
      side.width=Math.abs(x);
      side.height=lerp(p.getY(a),p.getY(b),t);
    }
  }
  return sides;
}

test('pre-LCI E90 crease stays nearly level from the rear axle to the tail lamps',()=>{
  // Side drawing: 940 px per 2760 mm, ground y=535, crease y=248 to 246.
  // The Japanese car sits 11 mm lower. Sample the assembled body on both sides.
  for(const [id,axleHeight] of [['e90',844],['e90323',833]]){
    const body=models[id].shell.children[0];
    body.updateWorldMatrix(true,false);
    const p=body.geometry.attributes.position.clone().applyMatrix4(body.matrixWorld);
    const axle=outerPaintSection(p,-1.38);
    for(const {height} of axle){
      assert.ok(Math.abs(1000*height-axleHeight)<4,id+' crease above rear axle '+1000*height+' mm');
    }
    for(const z of [-1.5,-1.7,-1.9,-1.95]){
      for(const [side,{height}] of outerPaintSection(p,z).entries()){
        const rise=1000*(height-axle[side].height);
        const label=id+' side '+side+' at z='+z;
        assert.ok(rise>=-1&&rise<=10,label+' crease rise '+rise+' mm');
      }
    }
  }
});

test('both sides of each shell follow the full plan from front bumper to rear bumper',()=>{
  // Body half-widths from plan drawings, in mm. Measure the paint mesh without mirrors
  // or tyres. The Swift profiles share the five-door drawing.
  const front=[50,100,150,200,250,300,400,500,600,750];
  const middle=[1000,500,0,-500,-1000];
  const rear=[100,180,250,300,400,500,650,800];
  // Archweb five-door plan, 931 px over 3695 mm. The Sport bumper is
  // longer and has its own intake and lip, estimated from the 2005 photos.
  const swift=[[490,613,683,736,770,796,833,841,845,845],[841,815,821,829,829],
    [700,792,825,837,845,841,833,829]];
  const swiftSport=[[445,555,655,720,760,785,823,836,843,845],swift[1],swift[2]];
  const e90=[[430,574,683,757,799,826,853,865,872,878],[877,887,893,893,890],
    [679,747,771,785,805,826,864,882]];
  // VA Type S 25360 plan, both sides averaged. Use the 1795 mm fenders,
  // excluding the mirrors. The two deck treatments sit inside this outline.
  const va=[[588,655,724,788,836,851,863,874,888,898],[898,893,886,880,896],
    [667,790,822,834,857,868,889,898]];
  const samples={
    wrxsti:va,wrx:va,
    // SE3P 2003. Rounded stations of the fitted plan, with the fenders
    // constrained to the 1770 mm body width. See the raw picks in the car README.
    rx8:[[355,470,580,640,700,730,820,860,880,885],[875,865,875,870,880],
      [565,715,760,765,790,835,875,885]],
    // ZN6: Outlines 31840, ZN8: The-Blueprints 23272. Read the sill
    // and bumper strokes, excluding mirrors and the GT Limited wing.
    gt86:[[495,595,670,747,807,850,870,877,883,888],[886,882,881,886,888],
      [626,738,810,834,855,867,883,888]],
    gr86:[[495,574,630,675,729,775,834,867,878,885],[885,882,882,880,886],
      [601,709,763,790,824,862,885,885]],
    // NHW20/ZVW30 Japanese CAD and the Aqua rescue sheet, mirrors excluded.
    nhw20:[[418,614,694,736,764,787,819,842,860,864],[866,867,868,867,867],
      [693,750,770,783,806,827,855,866]],
    liftback10:[[435,590,664,726,778,807,834,857,872,872],[872,872,872,872,872],
      [656,776,802,816,839,857,870,872]],
    hybrid12:[[457,587,676,738,771,790,815,834,840,845],[845,842,848,837,845],
      [698,793,812,820,837,842,845,848]],
    // Sunny GTI-R 3930. At Z=500 interpolate the door edge behind the mirror.
    gtir:[[593,703,738,755,767,779,796,808,819,831],[831,819,819,819,837],
      [715,770,790,802,819,831,843,843]],
    // CP9A §8. Read the average of both sides to compensate for scan skew.
    evo5:[[475,590,670,735,795,825,840,853,865,870],[870,835,835,835,880],
          [720,795,810,820,837,851,875,880]],
    evo6:[[390,570,720,770,790,810,832,856,868,870],[870,835,835,835,880],
          [725,795,812,820,837,853,875,880]],
    // CE9A, Outlines 3741. Read the body edges inside the rally mud flaps.
    evo3:[[495,683,745,763,778,794,818,841,843,843],[845,836,839,836,832],
      [752,794,803,807,816,823,827,830]],
    // Honda GD three-view outline, calibrated to 1675 mm body width.
    fit01:[[455,592,670,729,765,788,818,831,832,836],[837,837,837,830,835],[723,771,790,803,822,829,836,835]],
    // GE/Jazz plan outline, scaled from the 1695 mm body width.
    fit08:[[395,489,565,647,721,774,826,838,835,835],[835,835,844,844,847],[659,750,797,818,835,844,847,847]],
    // GK5 late RS plan outline, calibrated to 1695 mm.
    fit14:[[515,582,644,698,757,784,814,833,838,841],[838,843,843,843,841],[682,790,808,817,833,835,838,838]],
    // GS4 HOME outline from the updated Honda sheet. The rear half is read
    // from unobscured lower contour strokes where dimension leaders cross.
    fit20:[[478,568,630,681,723,755,802,818,826,830],[829,829,825,825,829],[652,750,784,802,814,823,830,831]],
    // EK9 sheet 24942. Locate the stations by length, and take lateral
    // fractions of the bare shell's 282 px width against Honda's 1695 mm.
    ek9:[[395,550,631,700,745,772,791,810,832,834],[835,840,845,847,846],
      [718,791,814,821,842,844,843,847]],
    // Honda FL5 Fact Book p. 46. Average both outlines, interpolating below the left and right mirrors.
    fl5:[[526,599,659,715,772,824,875,905,927,932],[925,891,890,888,923],
      [720,804,814,828,871,907,927,930]],
    // Honda Fact Book 008-004 / 005. Exclude the mirror and dimension lines.
    dc2:[[478,614,698,748,773,790,815,832,849,850],[848,848,848,848,848],
      [722,773,794,803,817,834,842,850]],
    db8:[[480,615,699,750,775,792,817,834,851,850],[848,848,848,848,848],
      [726,780,799,807,818,830,845,850]],
    // Honda's separate 2001 and 2004 plan drawings, at 4385 mm excluding mirrors.
    // Honda am_it0107079. Measure the body contour without the mirrors.
    dc5is:[[210,400,538,649,723,759,797,822,856,866],[865,862,868,862,862],
           [679,741,758,775,799,837,857,858]],
    ...typeSDrawings([[295,462,576,661,722,761,802,834,860,866],[868,855,848,841,848],
                     [675,737,757,771,796,822,842,848]]),
    dc5fl:[[295,463,576,659,722,761,802,834,859,864],[866,854,847,841,849],
           [673,736,756,770,796,822,841,848]],
    dc5:[[272,464,598,690,746,776,812,835,856,865],[864,861,867,861,861],
         [680,741,755,774,799,837,856,857]],
    f458italia:[[392,545,667,741,797,823,861,900,926,964],[964,950,955,960,965],
      [764,873,916,939,955,967,968,968]],
    f458speciale:[[447,584,673,763,805,834,873,906,927,954],[957,956,955,955,960],
      [685,858,900,918,951,960,961,961]],
    e90,e90323:e90,
    // Honda Civic Fact Book p. 32, 031-011. Average the two outline strokes, excluding mirrors.
    // Honda Fact Book 1987 039/036, SiR end caps estimated from the 1989 plates.
    ef8:[[580,700,742,756,778,790,810,827,835,835],[835,835,835,830,835],
      [770,790,806,814,827,826,835,835]],
    ef9:[[550,697,750,781,795,807,821,830,836,838],[838,840,840,838,838],
      [790,811,818,824,832,838,838,838]],
    eg6:[[443,575,667,717,736,758,787,828,842,846],[845,847,847,844,847],
      [719,785,804,804,829,845,849,852]],
    f45tourer:[[362,546,655,737,792,828,865,881,889,893],[894,894,890,887,880],
      [669,764,812,834,861,873,885,885]],
    m3g80:[[430,576,673,728,808,861,905,933,938,942],[935,909,914,916,914],
      [649,756,824,844,872,883,912,936]],
    e46330ci:[[418,560,672,742,780,808,842,860,868,872],[875,877,878,878,878],
      [714,771,790,802,820,835,856,870]],
    e46330cd:[[410,545,645,708,760,798,835,848,852,858],[862,872,878,875,870],
      [655,736,762,775,791,808,835,855]],
    e82135i:[[435,550,632,695,745,788,832,848,852,860],[860,865,874,865,865],
      [609,706,743,760,785,812,852,866]],
    // BMW 1er 5-Türer, German brochure p. 27. Trace both sides, excluding the mirrors.
    e87120i:[[441,555,634,697,739,781,833,845,853,857],[860,857,860,857,865],
      [604,708,748,766,806,841,860,867]],
    // GR Yaris, The-Blueprints 19360. Fair the low-resolution outline to the
    // specified body width and exclude the mirrors at the A-pillars.
    gryaris:[[620,680,730,760,800,830,855,870,875,880],[870,860,850,850,885],
      [755,820,870,885,895,900,902,895]],
    // VW UK, December 2013, PDF p. 45. Separate bumper plans for the two five-door cars.
    gti7:[[500,585,645,696,747,785,835,870,876,883],[891,888,887,881,875],
      [613,711,774,810,854,869,876,878]],
    golf7r:[[504,586,646,697,748,785,834,871,878,885],[893,890,889,883,876],
      [615,713,775,809,855,870,878,880]],
    cl7:[[390,532,632,702,742,772,810,845,872,875],[875,880,878,878,880],
      [641,724,775,792,816,836,859,872]],
    // BMW three-door plans and MINI's 2006 Cooper S dimension sheet.
    // Measure each end from its own bumper tip. Omit mirrors and antenna.
    r53:[[432,599,703,749,791,817,838,847,851,849],[853,828,830,822,846],
      [693,818,830,842,850,851,851,843]],
    r56:[[430,574,656,714,756,793,825,834,838,842],[841,824,818,815,832],
      [689,769,807,820,834,837,838,831]],
    f56:[[511,587,651,711,758,784,826,841,847,853],[849,844,844,844,851],
      [704,784,818,830,843,848,851,851]],
    // F60 five-door rescue plan. Interpolate behind the mirror at Z = 500.
    f60jcw:[[516,596,684,752,806,832,864,887,900,904],[900,880,890,885,897],
      [654,749,791,816,863,897,899,903]],
    // Suzuki Sport plan views, 1934.76 and 1933.92 px per 3890 mm.
    // Mean of the two outer strokes at each cut, excluding the mirrors.
    zc32s:[[389,473,552,616,665,711,777,821,823,827],[833,827,828,827,831],
      [713,785,815,823,831,835,833,831]],
    zc33s:[[528,605,673,732,779,815,842,857,863,867],[870,843,845,842,871],
      [763,823,847,856,865,868,871,871]],
    city13:swift,zc31s:swiftSport
  };
  for(const id of planCars){
    const p=models[id].shell.children[0].geometry.attributes.position;
    const {min,max}=new T.Box3().setFromBufferAttribute(p);
    const cuts=[...front.map(d=>max.z-d/1000),...middle.map(z=>z/1000),...rear.map(d=>min.z+d/1000)];
    const widths=samples[miniDrawing[id]??integraDrawing[id]??id].flat();
    assert.equal(widths.length,cuts.length);
    for(const [i,z] of cuts.entries()){
      for(const {width} of outerPaintSection(p,z)){
        assert.ok(Math.abs(width*1000-widths[i])<20,
          id+' at z='+Math.round(z*1000)+' mm, half-width '+Math.round(width*1000)+' mm, expected '+widths[i]);
      }
    }
  }
});

test('E90 lamp-underedge follows the plan drawing at 175 mm aft of the nose',()=>{
  // At this station the 2007 E90 top-view outer stroke is about 723 mm
  // from the centreline. This checks the local bumper corner between the
  // existing 150 mm and 200 mm plan stations on both shared shells.
  for(const id of ['e90','e90323']){
    const body=models[id].shell.children[0];
    body.updateWorldMatrix(true,false);
    const p=body.geometry.attributes.position.clone().applyMatrix4(body.matrixWorld);
    const nose=new T.Box3().setFromBufferAttribute(p).max.z;
    for(const [side,{width}] of outerPaintSection(p,nose-.175).entries()){
      assert.ok(Math.abs(width*1000-723)<20,id+' front-corner plan on side '+side+' at 175 mm aft: '+(width*1000).toFixed(1)+' mm');
    }
  }
});

test('notchback bumpers taper below the lamps',()=>{
  // Sample the actual shell just above and below the step. In rear three-quarter
  // photos it narrows towards the wheel instead of cutting across the flank.
  const ray=new T.Raycaster();
  for(const [id,upper,lower] of [
    ['e46330ci',.664,.616],['e46330cd',.664,.616],['e82135i',.692,.623],['cl7',.747,.68]
  ]){
    const {shell}=models[id];
    shell.updateMatrixWorld(true);
    const depth=(x,y)=>{
      ray.set(new T.Vector3(x,y,-3),new T.Vector3(0,0,1));
      const [hit]=ray.intersectObject(shell.children[0]);
      assert.ok(hit,id+' missing rear panel at '+x+', '+y);
      return hit.point.z;
    };
    for(const sign of [-1,1]){
      const step=x=>depth(sign*x,upper)-depth(sign*x,lower);
      const inner=step(.41),middle=step(.67),outer=step(.78);
      assert.ok(inner>.04&&inner<.09&&inner>middle&&middle>outer&&Math.abs(outer)<.025,
        id+' bumper projection '+[inner,middle,outer]);
    }
  }
});

test('glass meets the roof and bonnet at the stations in the plan drawings',()=>{
  // Distances from the axle midpoint at the centreline and 400 mm either side.
  // Read the visible boundary of each pane, including its sweep towards the pillars.
  const e46=[[925,895],[175,130],[-1200,-1150],[-1835,-1790]];
  // Swift top.png, outer glass boundary, not the inner frit or roof seam.
  // x=515 is the axle midpoint. At y=265 and y=165/366 the header runs
  // through x=860.5/846 and the sill through 915.5/905 (3695 mm / 931 px).
  const swift=[[1100,1055],[480,425],[-1371,-1314],[-1590,-1548]];
  const e90=[[925,876],[190,155],[-1280,-1248],[-1930,-1878]];
  // Type S 25360. The clear opening runs between the scuttle and upper
  // black band, at u ≈ 217–342 px centrally and 222–345 px off centre.
  const va=[[1180,1150],[455,435],[-1260,-1215],[-1885,-1840]];
  const stations={
    wrxsti:va,wrx:va,
    rx8:[[985,915],[180,130],[-1200,-1165],[-1770,-1725]],
    gt86:[[880,840],[145,105],[-920,-900],[-1670,-1635]],
    gr86:[[970,930],[170,110],[-920,-900],[-1640,-1600]],
    // The lower edge of the main Prius screen meets the divider above a second pane.
    nhw20:[[1432,1394],[430,418],[-1139,-1126],[-1891,-1863]],
    liftback10:[[1301,1283],[395,383],[-1271,-1271],[-1890,-1872]],
    hybrid12:[[1205,1169],[364,332],[-1673,-1629],[-1844,-1794]],
    gtir:[[975,941],[230,230],[-1496,-1496],[-1824,-1804]],
    evo5:[[1050,1020],[265,155],[-1120,-1055],[-1710,-1670]],
    evo6:[[1040,1020],[260,160],[-1120,-1060],[-1700,-1670]],
    evo3:[[1035,1005],[250,195],[-1060,-1000],[-1685,-1655]],
    // The top edge of the rear screen is concealed by the body-colour wing.
    ek9:[[1040,990],[245,190],[-1475,-1460],[-1870,-1825]],
    dc2:[[920,888],[170,132],[-814,-797],[-1784,-1738]],
    db8:[[936,907],[190,148],[-1028,-1010],[-1818,-1765]],
    dc5is:[[1124,1087],[261,222],[-841,-828],[-1848,-1789]],
    ...typeSDrawings([[1139,1103],[270,229],[-846,-836],[-1829,-1753]]),
    dc5fl:[[1139,1102],[270,229],[-846,-835],[-1828,-1753]],
    fl5:[[1190,1150],[363,312],[-1300,-1268],[-2086,-2045]],
    dc5:[[1132,1094],[275,238],[-837,-823],[-1851,-1789]],
    f458italia:[[1395,1295],[460,400],[-560,-550],[-1630,-1530]],
    f458speciale:[[1400,1295],[460,400],[-560,-550],[-1630,-1530]],
    e90,e90323:e90,
    // The EF8 spoiler is below the glass. The EF9 visor masks its upper edge.
    ef8:[[920,875],[125,110],[-685,-705],[-1630,-1590]],
    ef9:[[1010,960],[205,185],[-1420,-1395],[-1780,-1750]],
    eg6:[[1000,960],[180,145],[-1625,-1600],[-1865,-1840]],
    f45tourer:[[1285,1244],[378,341],[-1832,-1785],[-2043,-1995]],
    m3g80:[[930,885],[220,165],[-1310,-1260],[-1950,-1880]],
    e46330ci:e46,e46330cd:e46,city13:swift,zc31s:swift,
    // The top of each backlight is under the removable spoiler. Cross-check
    // that seam in the side view. Allow for the wiper tray at the scuttle.
    zc32s:[[1180,1115],[520,455],[-1380,-1335],[-1630,-1580]],
    zc33s:[[1225,1165],[540,470],[-1345,-1290],[-1655,-1600]],
    cl7:[[1090,1055],[305,255],[-1200,-1150],[-1875,-1810]],
    e82135i:[[910,870],[220,165],[-1200,-1140],[-1795,-1730]],
    // In plan the lip of the GR Yaris spoiler hides the upper backlight.
    gryaris:[[1210,1185],[365,335],[-1455,-1455],[-1770,-1735]],
    gti7:[[1130,1095],[329,302],[-1678,-1640],[-1924,-1892]],
    golf7r:[[1132,1097],[329,302],[-1680,-1642],[-1926,-1894]],
    e87120i:[[907,871],[210,165],[-1754,-1723],[-2023,-1977]],
    r53:[[930,890],[505,400],[-1310,-1240],[-1575,-1540]],
    r56:[[935,875],[495,420],[-1310,-1265],[-1590,-1565]],
    f56:[[965,900],[470,400],[-1370,-1330],[-1635,-1615]],
    f60jcw:[[1130,1080],[480,405],[-1695,-1630],[-1920,-1870]],
    fit01:[[1220,1159],[363,311],[-1590,-1540],[-1808,-1800]],
    fit08:[[1292,1249],[335,284],[-1600,-1600],[-1812,-1778]],
    fit14:[[1332,1297],[312,240],[-1725,-1675],[-1795,-1769]],
    fit20:[[1308,1265],[317,258],[-1500,-1500],[-1857,-1825]],
  };
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
  for(const id of planCars){
    const {shell,roof,paint}=models[id];
    shell.updateMatrixWorld(true);
    // Inspect the roof surface underneath the independently painted stripe.
    const vaScreen=vaModels.includes(id);
    // Both Integras and the early Fits have an exposed wiper tray.
    const scuttle={fit01:[1312,1261],fit08:[1465,1418],dc2:[1032,991],db8:[1052,1007]}[integraDrawing[id]??id];
    // Look under the Pulsar visor and FL5 wing to locate the rear glass.
    const shellParts=shell.children.filter(p=>p===shell.children[0]||((id==='liftback10'||id==='ef9'||vaScreen||scuttle)&&p===shell.children[1])||
      p.userData.hideInHoodView&&p.name!=='Roof stripe'&&p!==models[id].factoryWing);
    const visible=(x,z)=>{
      ray.ray.origin.set(x/1000,2,z/1000);
      return ray.intersectObjects(shellParts,false)[0]?.object.material;
    };
    const glass=visible(0,650);
    assert.ok(glass&&glass!==paint&&glass!==roof,id+' missing windscreen');
    if(vaScreen||scuttle){
      const black=shell.children[1].material;
      assert.notEqual(glass,black);
      // Check both paint seams independently of the two glass edges.
      for(const x of [-400,0,400]){
        const bonnet=(scuttle??[1255,1240])[x===0?0:1],header=x===0?290:270;
        assert.ok(visible(x,bonnet+20)===paint&&visible(x,bonnet-20)===black,id+' scuttle at '+x);
        if(vaScreen)assert.ok(visible(x,header+20)===black&&visible(x,header-20)===roof,id+' header at '+x);
      }
    }
    for(const [i,[center,outer]] of stations[miniDrawing[id]??integraDrawing[id]??id].entries()){
      const trim=(i===3&&(id==='liftback10'||id==='ef9'))||(i<2&&vaScreen)||(i===0&&scuttle)?shell.children[1].material:
        i===0||i===3||(id==='ek9'&&i===2)?paint:roof;
      const margin=i%2?25:-25;
      for(const x of [-400,0,400]){
        const z=x===0?center:outer;
        assert.ok(visible(x,z+margin)===glass&&visible(x,z-margin)===trim,id+' glass at '+[x,z]);
      }
    }
  }
});

test('E46 derivatives share front sheet metal by generation and keep different roofs and tailgates',()=>{
  const pane=id=>CAR_SHAPES[id].sideGlass;
  const glassEnd=id=>Math.min(...pane(id).map(p=>p[0]));
  const coordinates=(id,part)=>{
    const m=CAR_SHAPES[id].mesh;
    return m[part].map(i=>m.xyz.slice(i*3,i*3+3));
  };
  for(const [sedan,wagon,compact] of [['e46325i','e46325it','e46325ti'],['e46330i','e46330it','e46325tilci']]){
    assert.deepEqual(coordinates(sedan,'head'),coordinates(wagon,'head'));
    assert.deepEqual(coordinates(sedan,'fog'),coordinates(wagon,'fog'));
    assert.notDeepEqual(coordinates(sedan,'tail'),coordinates(wagon,'tail'));
    assert.ok(glassEnd(wagon)<-1.84&&glassEnd(sedan)>-1.42);
    assert.ok(glassEnd(compact)<-1.38);
    assert.ok(CAR_SHAPES[wagon].roofline.at(-2)[0]<-2.15);
    assert.ok(CAR_SHAPES[compact].body[0][0]>-2.16);
    for(const id of [sedan,wagon,compact]){
      const {shell}=models[id];
      shell.updateMatrixWorld(true);
      assert.ok(shell.getObjectByName('Fog lamps'));
      const ray=new T.Raycaster();
      const onLamp=x=>{
        ray.set(new T.Vector3(x,.645,3),new T.Vector3(0,0,-1));
        return ray.intersectObject(shell)[0].object.material===shell.userData.headlamps.head;
      };
      for(const side of [-1,1]){
        assert.ok(onLamp(side*.415)&&onLamp(side*.57),id);
        assert.equal(onLamp(side*.49),id!==compact,id+' isolated inner light');
      }
    }
  }
  for(const [a,b] of [['e46325i','e46330i'],['e46325it','e46330it'],['e46325ti','e46325tilci']]){
    assert.deepEqual(pane(a),pane(b));
    assert.notDeepEqual(coordinates(a,'grille'),coordinates(b,'grille'));
  }
});

test('330Cd M Sport has a raised centre lip, two round fog lamps and staggered 68M wheels',()=>{
  const {shell,paint}=models.e46330cd;
  shell.updateMatrixWorld(true);
  const fog=shell.getObjectByName('Fog lamps'),ray=new T.Raycaster();
  assert.ok(fog);
  assert.equal(fog.material.color.getHex(),0xffffff);
  assert.equal(models.e46330ci.shell.getObjectByName('Fog lamps'),undefined);
  for(const side of [-1,1]){
    const front=(x,y)=>{
      ray.set(new T.Vector3(side*x,y,3),new T.Vector3(0,0,-1));
      return ray.intersectObject(shell)[0];
    };
    assert.equal(front(.685,.321).object,fog);
    const grille=front(.58,.321).object;
    assert.equal(grille.material.color.getHex(),0x0b1016);
    assert.equal(front(.28,.32).object,grille);
    assert.equal(front(.45,.32).object.material,paint);
    assert.equal(front(.60,.17).object.material,paint);
    assert.notEqual(front(.18,.17)?.object.material,paint);
    assert.equal(front(.18,.20).object.material,paint);
    ray.set(new T.Vector3(side*.48,.27,-3),new T.Vector3(0,0,1));
    assert.equal(ray.intersectObject(shell)[0]?.object,grille);
  }
  const wheels=[0,1].map(axle=>factoryWheel(CAR_SPECS.e46330cd,axle));
  assert.deepEqual(wheels.map(w=>[w.size,w.j]),[['225/45 R17',7.5],['245/40 R17',8.5]]);
});

function earlyE46Shelf(id,p,i){
  if(!['e46330ci','e46325i','e46325it','e46325ti','e46m3','e46m3cab'].includes(id))return false;
  const rim=id.startsWith('e46m3')?504:526;
  const heights=[0,1,2].map(j=>Math.round(p.getY(i+j)*1000));
  return heights.includes(rim)&&heights.includes(544)&&heights.every(h=>h===rim||h===544)
    &&[0,1,2].every(j=>p.getZ(i+j)>1.7);
}

test('early E46 bumper shelves stay level with continuous reflections between creases',()=>{
  for(const id of ['e46330ci','e46325i','e46325it','e46325ti','e46m3','e46m3cab']){
    const {position,normal}=models[id].shell.children[0].geometry.attributes;
    const seen=new Map();
    let triangles=0;
    for(let i=0;i<position.count;i+=3){
      if(!earlyE46Shelf(id,position,i))continue;
      triangles++;
      for(let j=i;j<i+3;j++){
        const key=new T.Vector3().fromBufferAttribute(position,j).toArray().join(',');
        const n=new T.Vector3().fromBufferAttribute(normal,j);
        assert.ok(n.y>.7&&n.z>0&&Math.abs(n.length()-1)<1e-5,id);
        if(seen.has(key))assert.ok(n.equals(seen.get(key)),id+' shelf crease');
        seen.set(key,n);
      }
    }
    assert.equal(triangles,id==='e46325ti'?18:16,id);
  }
});

test('E46 M3 arch lips, S54 dome, recessed air dam and paired exhausts survive assembly',()=>{
  const ray=new T.Raycaster();
  function hit(id,origin,dir,paintOnly=false){
    const {shell}=models[id];
    ray.set(new T.Vector3(...origin),new T.Vector3(...dir));
    const [p]=ray.intersectObject(paintOnly?shell.children[0]:shell);
    assert.ok(p,id+' missing surface at '+origin);
    return p;
  }
  const height=(id,x,z)=>hit(id,[x,2,z],[0,-1,0],true).point.y;
  models.e46330ci.shell.updateMatrixWorld(true);
  for(const id of ['e46m3','e46m3cab']){
    const {shell,paint}=models[id],shape=CAR_SHAPES[id];
    shell.updateMatrixWorld(true);
    assert.equal(CAR_SPECS[id].wheelbase,2.731);
    for(const side of [-1,1]){
      const width=(z,y)=>side*hit(id,[2*side,y,z],[-side,0,0],true).point.x;
      const door=width(0,.68);
      assert.ok(width(1.3655,.726)>door+.024);
      assert.ok(width(-1.3655,.721)>door+.034);
      // Lateral drops from the public M3 reference, scaled by wheelbase.
      for(const [z,drop] of [[1.25,13],[1.41,18],[1.55,24]]){
        const centre=height(id,0,z);
        assert.ok(Math.abs(1000*(centre-height(id,side*.30,z))-drop)<6,id+' dome '+z);
        assert.ok(centre>height('e46330ci',0,z)+.009);
      }
      const nose=(x,y)=>hit(id,[side*x,y,3],[0,0,-1]);
      assert.ok(nose(.12,.46).point.z>nose(.12,.32).point.z+.074);
      assert.equal(nose(.431,.31).object.material,paint);
      assert.equal(nose(.664,.332).object.name,'Fog lamps');
      const rear=x=>hit(id,[side*x,.269,-3],[0,0,1]).object.material;
      for(const x of [.233,.329])assert.equal(rear(x).color.getHex(),0x0b1016);
      assert.equal(rear(.125),paint);
    }
    const {position,normal}=shell.children[0].geometry.attributes,c=shape.paintNormals;
    for(let j=0;j<c.length;j+=4){
      const i=c[j],n=new T.Vector3().fromBufferAttribute(normal,i);
      assert.ok(Math.abs(n.length()-1)<.00001);
      assert.ok(n.distanceTo(new T.Vector3(...c.slice(j+1,j+4)))<1e-5);
      if(earlyE46Shelf(id,position,i-i%3))continue;
      if(Math.abs(position.getX(i))>.75)assert.ok(n.x*position.getX(i)>0);
      else assert.ok(n.y>.85&&position.getZ(i)>.85);
    }
  }
});

test('E46 and E93 Cabriolets have an open four-seat cabin and only one glazed windscreen',()=>{
  for(const id of ['e46330cicab','e46m3cab','e93325i','e93330i','e93335i','e93m3']){
    const {mesh}=CAR_SHAPES[id];
    assert.ok(!mesh.roof&&models[id].driver);
    assert.ok(mesh.glass.every(i=>mesh.xyz[3*i+2]>0));
    const xs=mesh.seat.map(i=>mesh.xyz[3*i]),zs=mesh.seat.map(i=>mesh.xyz[3*i+2]);
    for(const side of [-1,1]){
      for(const row of [true,false]){
        assert.ok(xs.some((x,j)=>side*x>100&&(zs[j]<-640)===row&&mesh.xyz[3*mesh.seat[j]+1]>1000));
      }
    }
    const header=id.startsWith('e46')?1320:id==='e93m3'?1360:id==='e93330i'?1350:1370;
    const surround=id.startsWith('e93')?[...mesh.frame,...mesh.paint]:mesh.frame;
    assert.equal(Math.max(...surround.map(i=>mesh.xyz[3*i+1])),header,id);
  }
});

test('E46 bonnet rolls into both wings ahead of the front axle',()=>{
  // Transverse drops in mm from the wheelbase-scaled E46/2C reference.
  // Measuring differences avoids importing the cabriolet's ride height.
  const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
  for(const id of ['e46330ci','e46330cd']){
    const {shell}=models[id];
    shell.updateMatrixWorld(true);
    for(const [z,drop] of [[1.4,81],[1.55,87],[1.7,103]]){
      const height=x=>{
        ray.set(new T.Vector3(x,2,z),down);
        const [hit]=ray.intersectObject(shell.children[0]);
        assert.ok(hit,id+' missing bonnet at '+[x,z]);
        return 1000*hit.point.y;
      };
      const centre=height(0);
      for(const side of [-1,1]){
        const outer=height(side*.740),inner=height(side*.440);
        assert.ok(centre>inner&&inner>outer,id+' bonnet slope '+[side,z]);
        assert.ok(Math.abs(centre-outer-drop)<15,id+' wing drop '+[side,z,centre-outer]);
      }
    }
  }
});

test('facelift E46 lens dips under the outer reflector and turns up before the wing',()=>{
  const {shell,paint}=models.e46330cd;
  shell.updateMatrixWorld(true);
  const lamp=shell.userData.headlamps.head,ray=new T.Raycaster();
  // The ADAC low front view shows paint under the inner lens, then a
  // short white return. Horizontal cuts above 600 mm miss the lower edge.
  for(const side of [-1,1]){
    for(const [x,y,material] of [[.50,.578,paint],[.62,.575,lamp],[.725,.578,paint],[.725,.61,lamp]]){
      ray.set(new T.Vector3(side*x,y,3),new T.Vector3(0,0,-1));
      assert.equal(ray.intersectObject(shell)[0]?.object.material,material,'330Cd lens '+[side,x,y]);
    }
  }
});

test('E46 far lens follows the bonnet and bumper in both garage quarter views',()=>{
  // Same orthographic view as the garage card (yaw .93, world roll -.16).
  // Probe the projected far corner, including the visible return of the lens.
  const yaw=.93,tilt=.16,ray=new T.Raycaster();
  for(const id of ['e46330ci','e46330cd']){
    const {shell,paint}=models[id];
    shell.updateMatrixWorld(true);
    for(const side of [-1,1]){
      const eye=new T.Vector3(side*Math.cos(yaw)*Math.cos(tilt),Math.sin(tilt),Math.sin(yaw)*Math.cos(tilt));
      const across=new T.Vector3(-side*Math.sin(yaw),0,Math.cos(yaw));
      const up=new T.Vector3(0,1,0).projectOnPlane(eye).normalize();
      const sample=(mm,h)=>{
        const origin=eye.clone().multiplyScalar(5).addScaledVector(across,mm/1000).addScaledVector(up,h/1000);
        ray.set(origin,eye.clone().negate());
        return ray.intersectObject(shell)[0]?.object.material;
      };
      for(const [height,first,last] of [[410,1510,1685],[450,1510,1675],[490,1565,1665]]){
        for(let x=first;x<=last;x+=5)
          assert.equal(sample(x,height),shell.userData.headlamps.head,id+' far lamp '+[side,x,height]);
      }
      // The far lip should project only slightly beyond the lamp, then roll under.
      // Above the brow the silhouette recedes towards the windscreen.
      for(const [height,inside,outside] of [[340,1725,1750],[555,1620,1655],[630,1520,1570],[665,1435,1500]]){
        assert.equal(sample(inside,height),paint,id+' corner cut away '+[side,height]);
        assert.equal(sample(outside,height),undefined,id+' protruding corner '+[side,height]);
      }
    }
  }
});

test('BMW 1 Series shoulders fill the far corner in three-quarter views',()=>{
  const ray=new T.Raycaster();
  // Project the far edge above the lamps. The bumper determines the plan
  // width lower down, so a plan check alone misses a cut into the shoulder.
  const check=(id,side,[x,y,z],height,inner,outer)=>{
    const {shell,paint}=models[id];
    shell.updateMatrixWorld(true);
    const eye=new T.Vector3(-side*x,y,z).normalize();
    const up=new T.Vector3(0,1,0).projectOnPlane(eye).normalize();
    const across=new T.Vector3().crossVectors(up,eye).multiplyScalar(side*Math.sign(z));
    const hit=offset=>{
      ray.ray.origin.copy(eye).multiplyScalar(4).addScaledVector(up,height).addScaledVector(across,offset);
      ray.ray.direction.copy(eye).negate();
      return ray.intersectObject(shell)[0];
    };
    const label=id+' shoulder '+[side,z,height];
    assert.equal(hit(inner)?.object.material,paint,label+' cut away');
    assert.equal(hit(outer),undefined,label+' projects too far');
  };
  for(const side of [-1,1]){
    for(const id of ['e82135i','e87120i']){
      check(id,side,[3.5,2.5,5.8],.45,1.503,1.53);
    }
    check('e82135i',side,[3.8,2.45,-5.7],.45,1.68,1.725);
    check('e82135i',side,[3.8,2.45,-5.7],.525,1.65,1.70);
  }
});

test('E82 and E87 keep flush lamp corners within their respective body budgets',()=>{
  const ray=new T.Raycaster();
  for(const id of ['e82135i','e87120i']){
    const {shell,paint}=models[id];
    shell.updateMatrixWorld(true);
    let triangles=0;
    shell.traverse(part=>{
      if(part.isMesh)triangles+=(part.geometry.index??part.geometry.attributes.position).count/3;
    });
    assert.ok(triangles<=(id==='e87120i'?604:500),id+' body triangles '+triangles);
    for(const side of [-1,1]){
      const front=(x,y)=>{
        ray.set(new T.Vector3(side*x,y,3),new T.Vector3(0,0,-1));
        return ray.intersectObject(shell)[0];
      };
      const lens=front(.755,.675);
      assert.equal(lens.object.material,shell.userData.headlamps.head);
      // A short bevel under the outer corner used to catch a triangular highlight.
      for(const [x,y] of [[.80,.537],[.797,.59],[.809,.636]]){
        const wing=front(x,y);
        assert.equal(wing.object.material,paint);
        assert.ok(wing.face.normal.angleTo(lens.face.normal)<.001,id+' wing at '+[side*x,y]);
      }
      const grille=front(.16,.65).object.material;
      assert.notEqual(grille,paint);
      assert.equal(front(0,.65).object.material,paint);
      assert.equal(front(.395,.365).object.material,id==='e82135i'?paint:grille);
    }
  }
});

test('E87 C-pillars taper rearward and stay planar up to the hatch lip',()=>{
  const {shell,paint}=models.e87120i;
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  for(const side of [-1,1]){
    const at=(y,z)=>{
      ray.set(new T.Vector3(side*2,y,z),new T.Vector3(-side,0,0));
      const [hit]=ray.intersectObject(shell);
      assert.equal(hit.object.material,paint);
      return hit.face.normal;
    };
    const post=at(1.10,-1.65);
    assert.ok(post.z<-.3&&post.y>.35);
    for(const [y,z] of [[1.05,-1.74],[1.19,-1.56],[1.27,-1.56],[1.273,-1.644]]){
      assert.ok(post.angleTo(at(y,z))<.001,'crease in C-pillar at '+[side,y,z]);
    }
    // The crease starts farther forward at the roof than at the beltline.
    assert.ok(at(1.04,-1.548).z>-.05);
  }
});

test('E87 standard bumpers have a continuous lower intake and one left exhaust outlet',()=>{
  const {shell,paint}=models.e87120i;
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  const probe=(x,y,sign=1)=>{
    ray.set(new T.Vector3(x,y,3*sign),new T.Vector3(0,0,-sign));
    return ray.intersectObjects(shell.children)[0];
  };
  // At this height the 135i has a painted divider near x = 395 mm.
  const opening=probe(0,.365).object.material;
  assert.notEqual(opening,paint);
  for(const side of [-1,1]){
    for(const x of [.27,.395,.50,.615]){
      assert.equal(probe(side*x,.365).object.material,opening);
      assert.equal(probe(side*x,.415).object.material,paint);
    }
    assert.equal(probe(side*.68,.365).object.material,paint);
    assert.ok(probe(side*.2,.365).point.z-probe(side*.2,.31).point.z>.01);
  }
  // Local +X is on the driver's left when facing +Z.
  assert.notEqual(probe(.50,.31,-1).object.material,paint);
  assert.equal(probe(-.50,.31,-1).object.material,paint);
});

test('GR Yaris has flat door skins, a flat centre bonnet and an attached roof lip',()=>{
  const {shell,roof,paint}=models.gryaris;
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  const surface=(origin,direction,material)=>{
    ray.set(new T.Vector3(...origin),new T.Vector3(...direction));
    const [hit]=ray.intersectObjects(shell.children,true);
    assert.ok(hit?.object.material===material,'surface at '+origin);
    return hit.face.normal;
  };
  const down=[0,-1,0],hood=surface([0,2,1.6],down,paint);
  assert.ok(hood.y>.9&&hood.z>0);
  for(const side of [-1,1]){
    const flank=[-side,0,0];
    for(const height of [.42,.69,.915]){
      const normal=surface([2*side,height,0],flank,paint);
      for(const z of [-.38,.18,.57,.8]){
        const other=surface([2*side,height,z],flank,paint);
        assert.ok(normal.angleTo(other)<.001,'door crease at '+[side,height,z]);
      }
    }
    for(const z of [1.26,1.61,1.85]){
      assert.ok(hood.angleTo(surface([side*.31,2,z],down,paint))<.001,'bonnet crease at '+z);
    }
    assert.ok(surface([side*.49,2,-1.42],down,roof).y>.9);
    const quarter=surface([2*side,.79,-1.28],flank,paint);
    assert.ok(quarter.x*side>.7,'outward rear arch');
  }
});

test('hatchbacks turn down at the rear glass and reach full length at bumper height',()=>{
  // Longitudinal distance from the axle midpoint on the calibrated side elevations.
  // At the backlight the hatch is only a narrow band between glass and tail panel.
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,0,1));
  for(const [id,top,depth,bumper,bumperY=.535] of [
    ['gryaris',.97,1.81,1.91],
    ['gti7',1.0,1.955,2.073],['golf7r',.994,1.955,2.077],
    ['e87120i',.995,2.03,2.143],['eg6',.91,1.88,1.985],['ek9',.96,1.92,2.01],
    // Swift side.png, y=143: x=912 at the hatch, x=507 between the axles.
    // (912-507)*2390/602.8 = 1606 mm. The Sport has its own bumper.
    ['city13',1.025,1.606,1.757,.557],['zc31s',1.025,1.606,1.790,.557],['r53',.96,1.59,1.7795],
    ['r56',.98,1.62,1.7985,.521],['f56',1,1.66,1.8455,.52],
    ['r53jcw',.96,1.59,1.7795],['r56jcw',.98,1.62,1.7985,.521],['f56jcw',1,1.66,1.8445,.52]
  ]){
    const body=models[id].shell.children[0];
    body.updateWorldMatrix(true,false);
    const rearAt=y=>{
      ray.ray.origin.set(0,y,-3);
      const [hit]=ray.intersectObject(body);
      assert.ok(hit,id+' tailgate at '+y);
      return -hit.point.z;
    };
    assert.ok(Math.abs(rearAt(top)-depth)<.03,id+' projecting tailgate');
    assert.ok(Math.abs(rearAt(bumperY)-bumper)<.005,id+' bumper extent');
  }
});

test('MINI Cooper S and Works lamp shoulders rise on both sides of the bonnet',()=>{
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
  const sections={r53:[1.36,1.44],r56:[1.345,1.44],f56:[1.397,1.46]};
  for(const id of miniHatches){
    const stations=sections[miniDrawing[id]??id];
    const {shell}=models[id];
    shell.updateMatrixWorld(true);
    for(const z of stations){
      const height=x=>{
        ray.ray.origin.set(x,2,z);
        const [hit]=ray.intersectObject(shell.children[0]);
        assert.ok(hit,id+' bonnet at '+[x,z]);
        return hit.point.y;
      };
      for(const side of [-1,1]){
        const crown=height(side*.674);
        const rise=crown-height(side*.35);
        const fall=crown-height(side*.754);
        assert.ok(rise>.03&&rise<.075&&fall>.03&&fall<.10,id+' shoulder at '+[side,z,rise,fall]);
        assert.ok(Math.abs(crown-height(-side*.674))<.001,id+' asymmetric shoulder');
      }
    }
  }
});

test('R53 follows the outer BMW lens seam in plan and tucks the roof under the shoulders',()=>{
  const mesh=CAR_SHAPES.r53.mesh;
  const vertex=i=>mesh.xyz.slice(3*i,3*i+3);
  const span=part=>Math.max(...mesh[part].map(i=>Math.abs(vertex(i)[0])));
  assert.ok(Math.abs(span('roof')-555)<10);
  assert.ok(Math.abs(span('hardtop')-570)<10);
  // Upper side silhouette from the manual, measured from the axle midpoint.
  for(const [z,expected] of [[1735,730],[1700,760],[1660,780],[1620,800],
      [1580,810],[1540,820],[1500,835],[1460,855],[1420,870]]){
    let height=-Infinity;
    for(const [i,index] of mesh.paint.entries()){
      const [,y,a]=vertex(index),[,v,b]=vertex(mesh.paint[i%3===2?i-2:i+1]);
      if((a>z)!==(b>z))height=Math.max(height,y+(v-y)*(z-a)/(b-a));
    }
    assert.ok(Math.abs(height-expected)<20,'R53 bonnet at z='+z+' mm');
  }
  for(const sign of [-1,1]){
    // MINI owner’s manual, printed p. 141. Sample the projected roof across the car.
    for(const [u,height] of [[0,1416],[300,1410],[450,1385],[520,1360]]){
      let top=-Infinity;
      for(const [i,index] of mesh.roof.entries()){
        const [x,y]=vertex(index),[b,c]=vertex(mesh.roof[i%3===2?i-2:i+1]);
        if((x>u*sign)!==(b>u*sign))top=Math.max(top,y+(c-y)*(u*sign-x)/(b-x));
      }
      assert.ok(Math.abs(top-height)<15,'R53 roof at x='+u*sign+' mm');
    }
    // Rear and front limits of the outer oval, not the inner reflector.
    for(const [u,rear,front] of [[520,1580,1705],[540,1555,1720],[580,1525,1730],
        [620,1510,1725],[660,1510,1715],[700,1515,1685],[740,1555,1640]]){
      const zs=[];
      for(const [i,index] of mesh.head.entries()){
        const [x,,z]=vertex(index),[b,,c]=vertex(mesh.head[i%3===2?i-2:i+1]);
        if((x>u*sign)!==(b>u*sign))zs.push(z+(c-z)*(u*sign-x)/(b-x));
      }
      assert.ok(Math.abs(Math.min(...zs)-rear)<18&&Math.abs(Math.max(...zs)-front)<18,
        'R53 lens at x='+u*sign+' mm');
    }
  }
});

test('MINI roof shoulders use one plane per side under grazing light',()=>{
  for(const id of miniHatches){
    const cap=models[id].shell.getObjectByName('Hardtop sides');
    const {position:p,normal:n}=cap.geometry.attributes;
    for(const sign of [-1,1]){
      const normals=[];
      for(let i=0;i<p.count;i+=3){
        if(p.getX(i)*sign>0&&n.getY(i)>.7)normals.push(new T.Vector3().fromBufferAttribute(n,i));
      }
      assert.equal(normals.length,3,id+' roof return');
      for(const n of normals)assert.ok(n.dot(normals[0])>.999999,id+' diagonal roof highlight');
    }
  }
});

test('MINI wings turn out around the wheel openings and meet the lamp seats without a fold',()=>{
  for(const id of miniHatches){
    const {position:p,normal:n}=models[id].shell.children[0].geometry.attributes;
    for(let i=0;i<p.count;i+=3){
      const vertices=[i,i+1,i+2];
      const side=Math.sign(p.getX(i));
      if(vertices.every(j=>p.getX(j)*side>.70)){
        // Outboard wall of the two F56 brake ducts faces the centre of the inlet.
        const duct=id==='f56jcw'&&vertices.every(j=>p.getX(j)*side<.733&&p.getY(j)>.369&&
          p.getY(j)<.494&&p.getZ(j)>1.75&&p.getZ(j)<1.78);
        if(duct)assert.ok(n.getX(i)*side<0&&n.getZ(i)>0,id+' folded brake duct '+i/3);
        else assert.ok(n.getX(i)*side>=-1e-5,id+' inward wing '+i/3);
      }
      if(vertices.every(j=>p.getY(j)>.75&&p.getZ(j)<0)){
        assert.ok(n.getY(i)>=-1e-5,id+' inverted hatch shoulder '+i/3);
      }
      if(vertices.every(j=>p.getY(j)<.25&&Math.abs(p.getZ(j))>1.5)){
        // The Works splitters turn out ahead of the inlet, above the black floor.
        const lip=(id==='r56jcw'||id==='f56jcw')&&vertices.every(j=>p.getZ(j)>1.79);
        if(lip)assert.ok(n.getY(i)>0&&n.getZ(i)>0,id+' folded front lip '+i/3);
        else assert.ok(n.getY(i)<0,id+' inverted valance floor '+i/3);
      }
    }
  }
});

test('paint and lamps stay flat and the bonnet faces outwards',()=>{
  for(const id of planCars){
    const {shell,paint,roof}=models[id];
    const materials=[paint,roof,shell.userData.headlamps.head,player.tail];
    for(const part of shell.children){
      if(!materials.includes(part.material))continue;
      const {normal,position}=part.geometry.attributes;
      const index=part.geometry.index;
      const vertex=i=>index?index.getX(i):i;
      const at=i=>new T.Vector3().fromBufferAttribute(normal,vertex(i));
      for(let i=0;i<(index??normal).count;i+=3){
        const n=at(i);
        if(part!==shell.children[0]||index||!earlyE46Shelf(id,position,i))
          assert.ok(n.equals(at(i+1))&&n.equals(at(i+2)),id+' interpolated facet normals');
        if(part!==shell.children[0]||!CAR_SHAPES[id].noseProfile)continue;
        if([0,1,2].every(j=>position.getZ(vertex(i+j))>1.3&&position.getY(vertex(i+j))>.5)){
          assert.ok(n.z>=-1e-4&&n.y>-.2,id+' inverted nose triangle '+i/3);
        }
      }
    }
  }
});

function bumperProbe(id){
  const shell=models[id].shell,ray=new T.Raycaster();
  shell.updateWorldMatrix(true,true);
  return (x,y,sign)=>{
    ray.ray.origin.set(x,y,3*sign);
    ray.ray.direction.set(0,0,-sign);
    return ray.intersectObjects(shell.children,true)[0];
  };
}

test('F60 JCW lights sit on their lenses and the three lower intakes have separate floors',()=>{
  const {shell,paint}=models.f60jcw,probe=bumperProbe('f60jcw');
  const front=(x,y)=>probe(x,y,1);
  for(const side of [-1,1]){
    for(const key of ['headCenter','frontIndicator','rearIndicator']){
      const [x,y,z]=CAR_SHAPES.f60jcw[key];
      const hit=probe(side*x,y,Math.sign(z));
      assert.equal(hit.object.material,z>0?shell.userData.headlamps.head:player.tail);
      mm(hit.point.z,z*1000,'F60 '+key);
    }
    const at=x=>front(side*x,.36);
    const middle=at(.12),pillar=at(.37),duct=at(.56);
    assert.equal(middle.object.material.color.getHex(),0x0b1016);
    assert.equal(pillar.object.material,paint);
    assert.equal(duct.object,middle.object);
    assert.ok(pillar.point.z-middle.point.z>.025);
    // Offset along the local bumper plane, not the most forward point of the nose.
    const lip=y=>2.123-.58*(.56-.44)+.15*(y-.451);
    mm(lip(.36)-duct.point.z,46,'F60 side intake depth');
    for(const y of [.331,.390]){
      const vane=front(side*.56,y);
      assert.notEqual(vane.object,duct.object);
      mm(lip(y)-vane.point.z,40.5,'F60 vane inset');
    }
  }
  assert.equal(front(.1,.732).object.material.color.getHex(),0x0b1016);
  assert.equal(front(.1,.803).object.material.color.getHex(),0xe31e32);
});

test('ND bumper inserts change for MY24 and the light anchors sit on the lenses at every market ride height',()=>{
  for(const id of ndModels){
    const shell=models[id].shell,probe=bumperProbe(id);
    const front=(x,y)=>probe(x,y+shell.position.y,1).object.material;
    const facelift=id==='nd'||id==='nd12r'||id==='nd315'||id==='nd320'||id==='nd3rf';
    assert.equal(front(-.30,.361).color.getHex(),0x0b1016);
    assert.equal(front(.30,.361).color.getHex(),facelift?0x212832:0x0b1016);
    for(const side of [-1,1]){
      assert.equal(front(side*.655,.337).color.getHex(),0x0b1016);
      assert.equal(front(side*.614,.366)===shell.children[0].material,facelift);
      for(const key of ['headCenter','frontIndicator','rearIndicator']){
        const [x,y,z]=CAR_SHAPES[id][key],hit=probe(side*x,y,Math.sign(z));
        assert.equal(hit.object.material,z>0?shell.userData.headlamps.head:player.tail);
        mm(hit.point.z,z*1000,id+' '+key);
      }
    }
  }
});

test('ND has solid round red lamps and a painted fold between them',()=>{
  for(const id of ndModels){
    const {shell}=models[id],probe=bumperProbe(id);
    const {position}=shell.children.find(m=>m.material===player.tail).geometry.attributes;
    for(const side of [-1,1]){
      const at=(x,h)=>probe(side*x/1000,h/1000+shell.position.y,-1);
      for(let x=375;x<=655;x+=5)assert.ok(at(x,716).object.material===player.tail,id+' solid red '+x);
      // Measure the exposed arc in the actual lens plane
      // before projection, independently of the wing wrapping around the car.
      const centre=new T.Vector3(side*.430,.716,-1.852);
      const plane=at(430,716).face.normal,arc=new Set();
      for(let i=0;i<position.count;i++){
        const p=new T.Vector3().fromBufferAttribute(position,i);
        if(side*p.x<0||side*p.x>.5)continue;
        arc.add(p.toArray().join());
        const offset=p.sub(centre);
        assert.ok(Math.abs(offset.length()-.075)<.00001,id+' rear lens radius');
        assert.ok(Math.abs(plane.dot(offset))<.00001,id+' rear lens plane');
      }
      assert.equal(arc.size,10,id+' outer arc and wing junctions');
      for(let i=3;i<=21;i++){
        const a=i*Math.PI/12;
        const lit=r=>at(430+r*Math.cos(a),716+r*Math.sin(a)).object.material===player.tail;
        assert.ok(lit(68)&&!lit(76),id+' round rear lens '+i);
      }
      for(const x of [10,210]){
        const above=at(x,780),below=at(x,740);
        for(let h=740;h<=780;h++)assert.ok(at(x,h).object===shell.children[0],id+' continuous paint');
        assert.ok(below.face.normal.y-above.face.normal.y>.25,id+' boot fold '+x);
      }
    }
  }
});

test('ND lamp pocket ends above the continuous bumper crease on both sides',()=>{
  for(const id of ndModels){
    const {shell}=models[id],probe=bumperProbe(id);
    for(const side of [-1,1]){
      const at=(x,h)=>probe(side*x/1000,h/1000+shell.position.y,-1);
      // Trace the small return from its painted floor to the lens.
      // Below the opening the same plane continues across to the wing.
      const panel=at(490,628).face.normal;
      // In profile the lower curve behind the lamp is painted metal.
      // Check where the lip releases the lens, also from the rear quarter.
      for(const [angle,h,visible] of [[35,647,true],[50,647,true],[65,655,false],
                                      [65,660,true],[80,667,true],[90,665,false],[90,667,true]]){
        const point=at(453,h).point,theta=angle*Math.PI/180;
        const view=new T.Vector3(side*Math.sin(theta),0,-Math.cos(theta));
        const ray=new T.Raycaster(point.clone().add(view),view.negate());
        const [hit]=ray.intersectObjects(shell.children,true);
        assert.ok(visible?hit.object.material===player.tail:hit.object===shell.children[0],
          id+' lamp recess outline at '+[side,angle,h]);
      }
      for(const x of [425,440,450]){
        const lip=at(x,635),seat=at(x,644);
        assert.ok(lip.object===shell.children[0]&&lip.face.normal.y>.9,id+' recessed return '+x);
        assert.ok(seat.point.z-lip.point.z>.035&&seat.point.z-lip.point.z<.06,id+' pocket depth '+x);
        assert.ok(at(x,650).object.material===player.tail,id+' lens above return '+x);
        for(const h of [624,628,632]){
          const hit=at(x,h);
          assert.ok(hit.object===shell.children[0]&&hit.face.normal.dot(panel)>.99999,id+' seam below lens '+[x,h]);
        }
        assert.ok(panel.y-at(x,605).face.normal.y>.3,id+' separate bumper crease '+x);
      }
      let previous=Infinity;
      for(const x of [10,200,325,420,490,585,660,720,770]){
        let peak=-Infinity,height;
        const top=x===420?632:640; // The pocket starts at 634 mm here.
        for(let h=510;h<=top;h+=2){
          const hit=at(x,h);
          assert.ok(hit.face.normal.y<.65,id+' upward ledge at '+[side*x,h]);
          if(-hit.point.z>peak){
            peak=-hit.point.z;
            height=h;
          }
        }
        // Beyond the crease tip the rear fender carries the maximum depth.
        if(x>735)continue;
        assert.ok(height<previous&&height>510&&height<640,id+' bumper crest '+[x,height]);
        previous=height;
      }
    }
  }
});

test('ND has a single transparent windscreen with continuous curved reflections',()=>{
  for(const id of ndModels){
    const panes=[];
    models[id].shell.traverse(m=>{if(m.isMesh&&m.material.transparent&&m.material.opacity<1)panes.push(m)});
    assert.equal(panes.length,ndRF.includes(id)?3:2,id);
    if(ndCloth.includes(id))assert.equal(panes[1].name,'ND folded glass');
    assert.equal(panes[0].name,'Roadster curved windscreen');
    const {position,normal}=panes[0].geometry.attributes,seen=new Map();
    for(let i=0;i<position.count;i++){
      const key=new T.Vector3().fromBufferAttribute(position,i).toArray().join();
      const dir=new T.Vector3().fromBufferAttribute(normal,i);
      assert.ok(Math.abs(dir.length()-1)<1e-5);
      if(seen.has(key))assert.ok(dir.dot(seen.get(key))>.99999,id+' reflection at '+key);
      seen.set(key,dir);
    }
    const ns=[...seen.values()];
    assert.ok(ns.some(n=>n.x>.05)&&ns.some(n=>n.x<-.05),id+' curvature');
  }
});

test('987.1 2.7 has a single centre outlet and S has two separate tips',()=>{
  for(const [id,expected] of [['cayman98727',[0x0b1016,0x939ea5,0x0b1016]],['cayman987',[0x939ea5,0x0b1016,0x939ea5]]]){
    const probe=bumperProbe(id);
    for(const side of [-1,1]){
      assert.deepEqual([.016,.080,.113].map(x=>probe(side*x,.335,-1).object.material.color.getHex()),expected,id);
    }
  }
});

test('lamp outlines follow the same drawing height on the end and the visible flank',()=>{
  // From the orthographic drawings in the model folders, in mm. Each section gives
  // height, lateral limits from the centreline, and distances from the axle midpoint.
  const bmwTail=[[730,355,750,2040,2280],[810,380,725,2075,2268],[870,540,695,2140,2230]];
  const ndLamps=lift=>[
    [[560+lift,468,685,1618,1756],[600+lift,460,729,1536,1708],[630+lift,539,746,1486,1618]],
    // The side view ends at the upright lens. The line sweeping down
    // behind it is the painted recess (2019 UK brochure, page 10).
    [[680+lift,365,655,1660,1870],[695+lift,358,672,1640,1870],
     [715+lift,355,665,1642,1868],[745+lift,363,587,1735,1866],[755+lift,370,503,1825,1865]]
  ];
  // Five-door launch lenses shared by the XS and Sport. The high rear
  // return reaches farther over the wheel arch than the base of the lamp.
  const swiftLamps=[[[610,465,690,1700,1810],[650,480,710,1660,1785],
    [720,510,725,1585,1710],[780,540,730,1500,1640],[810,580,715,1460,1570]],
    [[760,490,790,1560,1685],[830,520,795,1530,1670],[950,585,795,1300,1630]]];
  const ncTail=[[655,387,676,1756,1946],[720,360,698,1730,1949],[760,371,680,1740,1943]];
  const ncFacelift=[[[600,321,595,1745,1873],[640,351,681,1603,1815],[675,390,697,1554,1756],
                     [700,435,693,1533,1710]],ncTail];
  const nbLamps=[[610,410,750,1560,1810],[710,375,735,1725,1935]];
  const f458Head=[[575,598,705,2095,2170],[640,594,760,1925,2040],[745,738,818,1670,1725]];
  const e90=[[[600,408,786,1801,2035],[660,436,817,1700,2011],[700,459,820,1647,1995]],
    [[780,448,760,2062,2262],[840,415,754,2056,2270],[920,444,716,2126,2234]]];
  // Subaru Japan, Aug 2014 Type S p.32 and 2.0GT-S p.48.
  const va=[[[670,500,832,1755,2120],[710,540,832,1730,2075],
             [750,670,831,1710,1985],[780,760,814,1720,1830]],
    [[830,505,785,1980,2200],[900,520,795,1820,2185],[970,545,755,1800,2165],[990,585,745,1800,2150]]];
  const cp9aLamps=[
    [[578,350,765,1750,2050],[620,360,780,1715,2035],[663,370,765,1730,2020]],
    [[733,450,750,1990,2150],[801,490,755,1980,2135],[894,540,690,2060,2120]]
  ];
  const sections={
    evo5:cp9aLamps,evo6:cp9aLamps,
    wrxsti:va,wrx:va,
    // ZN6 pre-facelift. Sample the round fog lamp separately from the headlamp above it.
    // At 580 mm the notch under the headlamp separates the point from the outer lobe.
    gt86:[[[320,685,742,1873,1917],[580,400,480,1974,2022],[580,605,745,1780,1895],
           [620,450,775,1720,1961],[700,635,760,1660,1760]],
          [[740,630,735,1795,1915],[780,460,760,1745,1960],[850,440,760,1725,1965]]],
    gr86:[[[600,450,670,1865,1975],[680,525,770,1655,1860],[740,665,775,1585,1715]],
          [[760,405,665,1845,1995],[800,425,740,1705,1985],[860,450,760,1665,1975]]],
    // Half-widths from the elevations, depths from same-height cuts on the sides.
    nhw20:[[[700,507,762,1881,2041],[750,532,765,1805,1997],[848,589,758,1636,1832]],
      [[780,564,756,1926,2063],[920,572,731,1860,2028],[1000,576,702,1821,1999]]],
    liftback10:[[[725,501,795,1769,2044],[775,526,798,1676,1991],[805,553,793,1617,1944]],
      [[750,589,756,1963,2052],[910,588,749,1839,2017],[1010,587,737,1764,1994]]],
    // Aqua S before the facelift. Follow the outside of the housing,
    // including the taper under the spoiler and the diagonal cut below.
    hybrid12:[[[750,475,765,1607,1894],[785,535,765,1571,1838],[880,690,740,1498,1611]],
      [[760,595,700,1670,1730],[870,595,750,1566,1721],[965,595,765,1500,1695],
       [1040,595,715,1458,1658],[1150,575,655,1492,1596],[1205,565,620,1516,1563]]],
    gtir:[[[590,350,765,1740,1970],[635,365,765,1730,1960],[680,380,755,1735,1945]],
      [[675,490,780,1695,1865],[740,495,780,1695,1860],[815,565,775,1695,1845]]],
    evo3:[[[620,350,760,1700,1955],[657,355,775,1675,1945],[700,375,745,1710,1925]],
      [[725,300,760,1970,2150],[780,300,790,1925,2150],[837,295,755,1970,2150]]],
    // E-EK9 pre-facelift units, including the lens around the fender.
    ek9:[[[542,400,775,1695,2050],[593,415,765,1685,2010],[652,505,720,1730,1930]],
         [[655,565,785,1715,1900],[795,580,775,1710,1885],[918,595,700,1800,1875]]],
    // iS, Honda am_it0107078, 080 and 081. Exclude the inner reflector lines.
    dc5is:[[[645,400,773,1707,2018],[675,430,767,1686,1979],[718,503,755,1662,1924]],
           [[790,251,779,1763,2074],[825,285,762,1785,2064],[858,320,747,1813,2056]]],
    // ABA-DC5 Type S, Honda 050–052. The roof and lamp housings sit 10 mm higher.
    ...typeSDrawings([[[640,405,776,1722,2013],[660,424,773,1705,2007],[700,474,763,1660,1936],[740,545,740,1640,1870]],
                     [[775,261,756,1781,2069],[820,293,747,1811,2064],[855,340,737,1839,2058],[870,371,729,1862,2051]]]),
    dc5fl:[[[630,397,777,1722,2024],[650,415,776,1699,2002],[690,461,767,1667,1942],
             [730,532,748,1640,1878],[750,588,732,1643,1836]],
            [[765,255,756,1776,2071],[810,285,748,1804,2064],[845,325,739,1831,2059],[860,362,741,1846,2056]]],
    // am_it0107074/076/077. Scale the side outline by its overall span, as in plan.
    dc5:[[[630,403,775,1713,2010],[660,429,768,1689,1975],[703,503,754,1659,1915]],
         [[755,245,780,1742,2072],[810,283,771,1780,2060],[843,317,756,1809,2049]]],
    f458italia:[f458Head,[[780,718,830,1890,1940],[830,692,856,1875,1950],[890,711,836,1880,1940]]],
    f458speciale:[f458Head,[[780,716,844,1885,1945],[830,696,863,1875,1951],[890,726,835,1884,1936]]],
    e90,e90323:e90.map(rows=>rows.map(([h,...bounds])=>[h-11,...bounds])),
    // SiR lamp outlines. The vertical boundaries and centre garnish widths
    // are from the registered rear views, with wrap from the oblique photos.
    ef8:[[[527,325,780,1625,1865],[561,345,775,1610,1845],[592,365,770,1595,1820]],
         [[662,335,765,1580,1755],[696,335,760,1585,1750],[727,335,750,1595,1745]]],
    ef9:[[[560,325,780,1720,1955],[594,345,775,1705,1935],[625,365,770,1690,1910]],
         [[692,365,785,1595,1865],[726,365,780,1600,1860],[757,365,775,1600,1855]]],
    // SiR outer lens incl. the adjoining corner indicator, measured at three heights per end.
    eg6:[[[570,340,780,1680,1980],[600,350,785,1665,1950],[640,415,760,1690,1900]],
         [[710,370,790,1635,1885],[745,365,780,1640,1885],[795,380,760,1670,1885]]],
    f45tourer:[[[660,438,812,1846,2090],[720,458,843,1718,2077],[760,507,837,1677,2016]],
               [[870,383,832,1743,2042],[950,427,845,1641,2006],[1000,530,849,1597,1958]]],
    // G80 灯角按四门尺寸图，轮廓在折面处用直线近似。
    m3g80: [[[640,435,850,1955,2190],[660,405,865,1915,2190],[720,560,905,1800,2110]],
             [[835,335,765,2205,2375],[880,310,790,2190,2385],[930,625,780,2205,2320]]],
    // G07 pre-LCI: headlamp dip, swept corner, pointed tailgate end and raised outer lens.
    // BMW-X7-G07/docs/spec.pdf p.12: rear lens ends at ~2648/2599 mm
    // at heights 1140/1190 mm. Exclude the projecting chrome strip.
    x7g07: [[[867,570,711,2193,2300],[910,424,901,1984,2356],[950,423,939,1864,2352],[987,612,903,1905,2244]],
            [[1075,380,870,2330,2615],[1110,330,880,2240,2630],[1140,285,880,2230,2648],[1190,580,850,2270,2599],[1210,605,840,2325,2590]]],
    // LCI 灯罩分三档高度检查内角、最宽处与外侧上挑，参见 BMW-F96-X6-M。
    x6mf96: [[[854,525,825,2165,2310],[882,505,905,2075,2315],[930,605,963,2000,2265]],
              [[1053,270,820,2340,2500],[1105,225,954,2070,2505],[1144,705,905,2170,2405]]],
    // The CL7 lens starts outside the bright grille surround. Trace its own lower corner.
    cl7:     [[[620,387,610,2075,2162],[680,411,802,1771,2122],[700,417,800,1755,2105]],
              [[820,345,791,1968,2294],[850,330,779,2007,2293],[900,310,740,2093,2291]]],
    // R53 checks the lower headlight arc and upper tail corner against the manual.
    // R56 rear corners use the outer lens seam, excluding the hatch cut.
    r53:     [[[580,555,685,1690,1725],[610,540,730,1645,1730],[665,510,750,1580,1700],[765,515,710,1520,1620]],
              [[650,555,700,1600,1675],[700,555,705,1580,1660],[795,580,700,1565,1630],[878,600,680,1565,1605]]],
    r56:     [[[640,535,705,1615,1730],[730,505,750,1510,1685],[808,545,710,1495,1605]],
              [[700,550,740,1557,1638],[795,569,731,1526,1621],[878,590,708,1505,1591]]],
    // F56 three-door. Use the outer lens, not the inner reflector. In
    // docs/side-bmw.png the front strokes span u=135–229, 159–284, 250–341
    // and the rear ones u=2085–2139, 2056–2136, 2041–2110 (origin 1181.5).
    f56:     [[[665,530,730,1698,1866],[730,510,765,1601,1824],[839,560,720,1500,1661]],
              [[670,570,745,1612,1708],[795,555,765,1560,1701],[878,555,745,1533,1656]]],
    // MINI F60, plate 47. Match the lens seam across the two elevations.
    f60jcw:  [[[730,560,833,1765,1997],[805,513,834,1692,1978],[880,536,806,1658,1899]],
              [[750,578,782,1848,1993],[850,582,778,1831,1988],[1000,602,752,1794,1949]]],
    e46330ci:[[[600,315,765,1765,2040],[640,330,765,1760,2030],[680,360,736,1784,1987]],bmwTail],
    e46330cd:[[[600,312,740,1850,2030],[640,332,768,1776,2013],[680,370,754,1723,1989]],bmwTail],
    // BMW 1 Series Coupé p. 21. The outer lens edge runs all the way
    // to the wing tip, past the internal reflector line in the side view.
    e82135i: [[[620,365,750,1766,1960],[660,365,777,1696,1960],
               [700,384,794,1635,1954],[720,393,774,1641,1945]],
              [803,445,750,1870,2180]],
    // 2016 XA40 GX. Check both the narrow grille ends and the swept tips in profile.
    utility16:[[[770,529,673,2056,2138],[826,357,766,1859,2186],
                [882,534,802,1759,2100],[934,737,835,1666,1834]],
               [[1035,552,810,1972,2196],[1080,330,829,1916,2213],[1145,604,915,1677,2169]]],
    // J150 facelift. Follow the outer lens at the paint seam, including the
    // tip that wraps past the reflector onto the front wing in side view.
    prado14: [[[810,470,540,2195,2215],[952,525,790,1930,2185],[1040,610,835,1775,2150],
               [1100,725,840,1725,1945],[1120,780,835,1720,1830]],
              [[1110,700,880,2075,2320],[1220,690,810,2160,2295],[1350,675,800,2120,2260]]],
    e87120i: [[[640,362,770,1715,1973],[670,371,785,1665,1967],[700,386,794,1618,1955]],
              [[840,498,725,1788,1993],[910,507,722,1731,1986],[960,512,691,1751,1977]]],
    gryaris: [[[720,370,665,1800,2010],[760,430,755,1605,1940],[803,545,775,1540,1840]],
              [[897,535,705,1710,1810],[945,540,740,1545,1800],[990,545,770,1405,1790]]],
    gti7:    [[[630,430,793,1766,2084],[680,458,799,1713,2041],[715,518,797,1676,1990]],
              [[845,475,786,1673,1958],[880,362,770,1695,1973],[910,361,752,1713,1959]]],
    golf7r:  [[[624,427,790,1782,2084],[674,453,799,1725,2051],[709,520,799,1692,2003]],
              [[839,488,791,1661,1950],[874,361,775,1684,1977],[904,357,757,1703,1966]]],
    city13:swiftLamps,zc31s:swiftLamps,
    // Five-door Sport lens outlines at the bumper, shoulder and upper sweep.
    // Each row is height, inner/outer x, then both limits along the flank.
    zc32s:[[[655,475,760,1630,1890],[710,500,760,1565,1850],[765,530,760,1505,1800],[815,570,755,1430,1725]],
      [[788,505,780,1550,1740],[831,530,780,1520,1735],[885,560,780,1480,1720],[935,585,780,1380,1695],[980,610,770,1265,1665]]],
    zc33s:[[[655,525,645,1850,1910],[710,465,765,1675,1925],[765,515,775,1590,1850],[815,575,775,1525,1760]],
      [[788,525,790,1580,1715],[831,495,785,1545,1730],[885,520,785,1515,1715],[935,540,790,1485,1700],[980,575,785,1410,1665]]],
    // Both shells use the Series II rear and side elevations.
    ...Object.fromEntries(rx8Models.map(id=>[id,[
      CAR_SPECS[id].bodyLength===4.435
        ? [[607,440,635,1860,2000],[648,475,755,1750,1960],[686,510,775,1700,1920]]
        : [[612,450,610,1890,2045],[650,475,795,1735,1980],[695,520,805,1695,1895]],
      [[800,380,710,1990,2155],[840,395,745,1900,2155],[880,420,740,1860,2150]]
    ]])),
    // AP1 exterior lens edges from matched elevations, excluding the bumper seam.
    s2000:   [[[575,410,705,1615,1860],[620,440,735,1570,1820],[650,480,735,1530,1775]],
              [[710,350,735,1840,2025],[765,380,745,1800,2025],[815,425,740,1780,2010]]],
    nb1:     nbLamps,
    nb8:     nbLamps,
    nc1:     [[[600,307,587,1746,1853],[640,304,679,1625,1822],
               [675,331,686,1585,1778],[700,371,678,1570,1726]],ncTail],
    nc2:     ncFacelift,
    nc:      ncFacelift,
    ...Object.fromEntries(ndModels.map(id=>[id,ndLamps(CAR_SPECS[id].rideLift*1000)]))
  };
  const ray=new T.Raycaster();
  // The AU/NZ Type R shares the 2001 lamp cuts with the JDM car, 15 mm higher.
  sections.dc5raunz=sections.dc5.map(rows=>rows.map(([h,...bounds])=>[h+15,...bounds]));
  for(const [id,base] of Object.entries(miniDrawing))sections[id]=sections[base];
  for(const [id,rows] of Object.entries(sections)){
    const {shell}=models[id];
    shell.updateMatrixWorld(true);
    for(const [index,section] of rows.entries()){
      for(const [y,x0,x1,z0,z1] of Array.isArray(section[0])?section:[section]){
        const sign=index?-1:1,material=index?player.tail:shell.userData.headlamps.head;
        for(const side of [-1,1])for(const flank of [false,true]){
          const [lo,hi]=flank?[z0,z1]:[x0,x1];
          ray.ray.direction.set(flank?-side:0,0,flank?0:-sign);
          const lit=mm=>{
            ray.ray.origin.set(side*(flank?2:mm/1000),y/1000,sign*(flank?mm/1000:3));
            const hit=ray.intersectObjects(shell.children,true)[0]?.object;
            return hit?.material===material||(index===1&&hit?.name==='Rear indicator lenses');
          };
          const label=id+' '+(index?'tail':'head')+' '+(flank?'side':'end')+' '+side+' at height '+y;
          const margin=Math.min(15,(hi-lo)/3);
          for(const mm of [lo+margin,(lo+hi)/2,hi-margin])assert.ok(lit(mm),label+' missing at '+mm);
          for(const mm of [lo-15,hi+15])assert.ok(!lit(mm),label+' extends past '+mm);
        }
      }
    }
  }
});

test('RAV4 GX shoulder reaches the tail lamp and the outer headlamp sits flush up to the arch',()=>{
  const {shell,paint}=models.utility16;
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  for(const side of [-1,1]){
    const hit=(z,y,material=paint)=>{
      ray.set(new T.Vector3(2*side,y,z),new T.Vector3(-side,0,0));
      const surface=ray.intersectObject(shell)[0];
      assert.equal(surface?.object.material,material,'GX panel '+[side,z,y]);
      return surface.face.normal;
    };
    // Sample immediately above and below the crease to catch a triangular
    // step just before the lamp, even when the lamp outline is unchanged.
    const shoulder=hit(0,1.07),door=hit(0,1.045);
    assert.ok(shoulder.y>.9&&door.x*side>.99);
    for(const z of [-.9,-1.47,-1.57,-1.63]){
      const y=1.175-(z+1.651)*.0698;
      assert.ok(hit(z,y+.007).dot(shoulder)>.99999);
      assert.ok(hit(z,y-.007).dot(door)>.99999);
    }
    const lens=hit(1.83,.88,shell.userData.headlamps.head);
    for(const [z,y] of [[2.04,.717],[1.89,.70],[1.8,.74],[1.695,.835]]){
      assert.ok(hit(z,y).dot(lens)>.99999,'GX headlamp crease '+[side,z,y]);
    }
  }
});

test('RAV4 GX has rising quarter glass, dark lower bumper and exposed light sources',()=>{
  const {shell,paint}=models.utility16;
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  const glass=shell.children.find(m=>m.material.roughness===.19).material;
  const {center,head}=shell.userData.headlamps;
  const rear=new T.Vector3(...CAR_SHAPES.utility16.rearIndicator);
  for(const side of [-1,1]){
    for(const [z,y,material] of [[0,1.18,glass],[-1.38,1.18,paint],[-1.38,1.4,glass],[-1.62,1.4,paint]]){
      ray.set(new T.Vector3(2*side,y,z),new T.Vector3(-side,0,0));
      assert.equal(ray.intersectObject(shell)[0]?.object.material,material,'GX quarter '+[side,z,y]);
    }
    for(const [p,sign,material] of [[center,1,head],[rear,-1,player.tail]]){
      ray.set(new T.Vector3(side*p.x,p.y,sign*3),new T.Vector3(0,0,-sign));
      const hit=ray.intersectObject(shell)[0];
      assert.equal(hit?.object.material,material,'GX lamp '+[side,sign]);
      assert.ok(Math.abs(p.z-hit.point.z)<.005,'GX source off lens');
    }
    for(const [y,material] of [[.445,shell.children[1].material],[.57,paint]]){
      ray.set(new T.Vector3(.63*side,y,-3),new T.Vector3(0,0,1));
      assert.equal(ray.intersectObject(shell)[0]?.object.material,material,'GX bumper '+[side,y]);
    }
  }
});

test('Prado shoulder, glass and lamps follow the five-door J150 profile',()=>{
  const {shell,paint}=models.prado14;
  shell.updateMatrixWorld(true);
  const glass=shell.children.find(m=>m.material.roughness===.19).material;
  const ray=new T.Raycaster();
  for(const side of [-1,1]){
    const fromSide=(z,y)=>{
      ray.set(new T.Vector3(2*side,y,z),new T.Vector3(-side,0,0));
      return ray.intersectObjects(shell.children,true)[0];
    };
    const checkPanel=(origin,z,y)=>{
      const hit=fromSide(z,y);
      const label='Prado front wing '+[side,z,y];
      assert.equal(hit?.object.material,paint,label);
      assert.ok(hit.face.normal.dot(origin.face.normal)>.99999,label+' crease');
      assert.ok(Math.abs(hit.point.clone().sub(origin.point).dot(origin.face.normal))<.0001,label+' step');
    };
    // The outer lens and the wing down to the arch share one flat facet.
    const tip=fromSide(1.75,1.10);
    assert.equal(tip?.object.material,shell.userData.headlamps.head,'Prado headlamp tip '+side);
    for(const [z,y] of [[1.69,1.10],[1.84,.95],[1.91,.88]])checkPanel(tip,z,y);
    // Behind the lamp the shoulder continues to the foot of the A-pillar.
    const shoulder=fromSide(1.61,1.09);
    assert.equal(shoulder?.object.material,paint,'Prado shoulder '+side);
    for(const [z,y] of [[1.29,1.09],[.95,1.14],[.63,1.09]])checkPanel(shoulder,z,y);
    // The sill line rises aft. Glass fills the quarter above the rear wheel,
    // then ends at a forward-sloping lower D-pillar.
    for(const [z,y,material] of [[.38,1.25,glass],[-1.4,1.25,paint],[-1.4,1.4,glass],
      [-1.75,1.4,paint],[-1.75,1.59,glass]]){
      assert.equal(fromSide(z,y)?.object.material,material,'Prado side '+[side,z,y]);
    }
    const halfWidth=(z,y)=>Math.abs(fromSide(z,y).point.x);
    assert.ok(halfWidth(1.395,.89)-halfWidth(0,.89)>.035,'front flare');
    assert.ok(halfWidth(-1.395,.92)-halfWidth(0,.92)>.035,'rear flare');
    assert.ok(halfWidth(0,1.68)<.7,'Prado upper cabin taper');
  }
  // Confirm the beam and indicator are at the exposed part of each lens.
  const {center,head}=shell.userData.headlamps;
  const rear=new T.Vector3(...CAR_SHAPES.prado14.rearIndicator);
  for(const [p,sign,material] of [[center,1,head],[rear,-1,player.tail]]){
    ray.set(new T.Vector3(p.x,p.y,sign*3),new T.Vector3(0,0,-sign));
    const hit=ray.intersectObjects(shell.children,true)[0];
    assert.equal(hit?.object.material,material);
    assert.ok(Math.abs(p.z-hit.point.z)<.005,'Prado light source behind body');
  }
});

test('Corvette Z06 rims meet the tyre at the visible flange and calipers face the doors',()=>{
  const spec=CAR_SPECS.c6z06;
  const radii=mesh=>{
    const p=mesh.geometry.attributes.position;
    return Array.from({length:p.count},(_,i)=>Math.hypot(p.getX(i),p.getZ(i)));
  };
  for(const w of models.c6z06.wheels){
    const axle=factoryWheel(spec,w.front?0:1);
    const profile=radii(w.alloy),alloy=Math.max(...profile),tyre=radii(w.rubber);
    mm(2*axle.rimRadius,w.front?457.2:482.6,'bead seat');
    assert.ok(profile.some(r=>Math.abs(r-axle.rimRadius)<1e-6),'nominal diameter at the barrel');
    mm(alloy-axle.rimRadius,20,'flange');
    mm(Math.min(...tyre),alloy*1000,'tyre to lip');
    mm(2*Math.max(...tyre),w.front?649.7:677.6,'tyre diameter');
    const {position,color}=w.brake.geometry.attributes;
    let red=0;
    for(let i=0;i<color.count;i++){
      if(color.getX(i)<=color.getY(i)*2)continue;
      red++;
      assert.ok(position.getZ(i)*w.z<0,'caliper on inboard end of wheelbase');
    }
    assert.ok(red>0);
  }
});

test('Corvette C6 splitter wraps around the intake and the crease meets the front arch',()=>{
  const {shell,paint}=models.c6z06;
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  const {frontSill}=CAR_SHAPES.c6z06;
  const low=new T.Box3().setFromObject(shell,true).min.y;
  mm(low,86,'lowest edge of the recessed air dam');
  // The existing contact box ends at the nose. The lower deflector is set
  // back from that edge, so it should not lower the rigid front corners.
  const v=shell.children.find(m=>m.material.map?.isDataTexture).geometry.attributes.position;
  let tipLow=Infinity;
  for(let i=0;i<v.count;i++)if(v.getZ(i)>2.262)tipLow=Math.min(tipLow,v.getY(i));
  mm(tipLow,frontSill*1000,'front ground contact follows the leading splitter edge');
  for(const side of [-1,1]){
    const front=(x,y)=>{
      ray.set(new T.Vector3(side*x,y,3),new T.Vector3(0,0,-1));
      return ray.intersectObject(shell)[0];
    };
    // The black lip starts turning by the grille edge. It turns more sharply
    // again below the fog lamp instead of extending the central wedge.
    const [nose,bend,slot,outer,corner]=[.01,.48,.55,.68,.8].map(x=>front(x,.17).point.z);
    assert.ok(nose-bend>.04&&nose-bend<.07);
    assert.ok(nose-slot>.07&&nose-slot<.095);
    assert.ok(bend-outer>.085&&bend-outer<.11);
    assert.ok(outer-corner>.08&&outer-corner<.105);
    const top=front(.025,.392),intake=front(.025,.305),ledge=front(.025,.207);
    assert.equal(top.object.material,paint);
    assert.equal(ledge.object.material,paint);
    assert.notEqual(intake.object.material,paint);
    assert.ok(top.point.z-intake.point.z>.042&&top.point.z-intake.point.z<.066);
    assert.ok(ledge.point.z-intake.point.z>.066&&ledge.point.z-intake.point.z<.09);
    assert.equal(front(.45,.304).object,intake.object);
    assert.equal(front(.49,.304).object.material,paint);
    // Between the fog lamp and the main lens the upright turns back in
    // two stages. A single ramp or a downward-facing notch loses the corner.
    const [band,bevel,shoulder]=[.44,.495,.54].map(y=>front(.72,y));
    for(const hit of [band,bevel,shoulder])assert.equal(hit.object.material,paint);
    assert.ok(Math.abs(band.face.normal.y)<.18);
    assert.ok(bevel.face.normal.y>.25&&bevel.face.normal.y<.55);
    assert.ok(shoulder.face.normal.y>.7);
    assert.ok(band.point.z>bevel.point.z&&bevel.point.z-shoulder.point.z>.025);
    // The low deflector is flat across the centre, then sweeps back to
    // the tyre. The nose projects well beyond it in the side view.
    const [centre,flat,wing]=[.05,.40,.79].map(x=>front(x,.12));
    for(const hit of [centre,flat,wing])assert.equal(hit.object,intake.object);
    assert.ok(Math.abs(centre.point.z-flat.point.z)<.001);
    assert.ok(centre.point.z>1.87&&centre.point.z<1.90);
    assert.ok(flat.point.z-wing.point.z>.11&&wing.face.normal.x*side>.3);
    assert.ok(front(.05,.15).point.z-centre.point.z>.35);
    // Painted upright below the lamp, then a narrow dark strip to the arch.
    const lip=front(.72,.17),chin=front(.72,.213);
    assert.equal(lip.object,intake.object);
    assert.equal(chin.object.material,paint);
    assert.ok(Math.abs(lip.point.z-chin.point.z)<.019);
    for(const [y,material] of [[.17,lip.object.material],[.215,paint]]){
      ray.set(new T.Vector3(side*2,y,1.74),new T.Vector3(-side,0,0));
      assert.equal(ray.intersectObject(shell)[0].object.material,material);
    }
    // Trace both flats on either side of the crease. A diagonal across the
    // painted return used to catch a triangular highlight next to the wheel.
    const normalAt=(y,z)=>{
      ray.set(new T.Vector3(side*2,y,z),new T.Vector3(-side,0,0));
      const hit=ray.intersectObject(shell)[0];
      assert.equal(hit.object.material,paint);
      return hit.face.normal;
    };
    const lower=normalAt(.32,1.81),upper=normalAt(.561,1.87);
    assert.ok(lower.dot(normalAt(.485,1.77))>.99999&&lower.dot(normalAt(.510,1.72))>.99999);
    assert.ok(upper.dot(normalAt(.593,1.818))>.99999&&upper.dot(normalAt(.569,1.72))>.99999);
    assert.ok(upper.dot(lower)<.96,'crease below the headlamp');
  }
});

test('Corvette C6 trim keeps three openings per side and the same UVs in traffic',()=>{
  const {shell}=models.c6z06,ray=new T.Raycaster();
  shell.updateMatrixWorld(true);
  const trim=shell.children.find(m=>m.material.map?.isDataTexture);
  const map=trim.material.map,{data,width,height}=map.image;
  assert.equal(map.colorSpace,T.SRGBColorSpace);
  assert.deepEqual([...data.slice(0,4)],[255,255,255,255]);
  const brightness=(x,y)=>{
    ray.set(new T.Vector3(x,y,3),new T.Vector3(0,0,-1));
    const hit=ray.intersectObject(shell)[0];
    assert.equal(hit.object,trim);
    const i=4*(Math.floor(hit.uv.y*height)*width+Math.floor(hit.uv.x*width));
    return data[i]+data[i+1]+data[i+2];
  };
  for(const side of [-1,1]){
    const slots=[.39,.48,.552].map(x=>brightness(side*x,.178));
    const bars=[.31,.439,.52,.635].map(x=>brightness(side*x,.178));
    assert.ok(Math.max(...slots)<Math.min(...bars)/2);
    for(const x of [.002,.283])assert.ok(brightness(side*x,.304)>brightness(side*.08,.304));
  }
  const fleet=trafficMeshes({T,models,shapes:CAR_SHAPES,scene:new T.Scene(),capacity:1,shadow:new T.Texture(),ground:()=>0});
  try{
    const car={x:0,y:0,z:0,type:'c6z06',fx:0,fz:1,pitch:0,yaw:0,style:0,edge:{from:0},halfWidth:1,halfLength:2.5};
    fleet.render([car],car,0,0);
    const batch=fleet.meshes.find(m=>m.name==='Traffic c6z06 trim');
    assert.equal(batch.material.map,map);
    const src=trim.geometry.attributes.uv.array,dst=batch.geometry.attributes.uv.array;
    assert.deepEqual(dst.subarray(0,src.length),src);
    assert.ok(dst.length>src.length&&dst.subarray(src.length).every(v=>v===0));
  }finally{fleet.dispose()}
});

test('Corvette C6 Z06 keeps swept headlights, separate fog lamps and four round rear lenses',()=>{
  const {shell,paint}=models.c6z06,{head,center}=shell.userData.headlamps;
  const {frontIndicator,rearIndicator}=CAR_SHAPES.c6z06;
  const ray=new T.Raycaster();
  shell.updateMatrixWorld(true);
  const hit=(x,y,end=1)=>{
    ray.set(new T.Vector3(x,y,3*end),new T.Vector3(0,0,-end));
    return ray.intersectObject(shell)[0];
  };
  for(const side of [-1,1]){
    const beam=hit(side*center.x,center.y);
    assert.equal(beam.object.material,head);
    mm(beam.point.z,center.z*1000,'C6 beam on main lens');
    const toe=hit(side*.51,.60),tip=hit(side*.76,.73);
    assert.equal(toe.object.material,head);
    assert.equal(tip.object.material,head);
    assert.ok(toe.point.z-tip.point.z>.28,'headlight turns back over the wing');
    assert.equal(hit(side*.72,.33).object.material,head);
    assert.equal(hit(side*.72,.44).object.material,paint);
    for(const [end,[x,y,z]] of [[1,frontIndicator],[-1,rearIndicator]]){
      const lens=hit(side*x,y,end);
      assert.equal(lens.object.material,end>0?paint:player.tail);
      mm(lens.point.z,z*1000,'C6 traffic signal on body');
    }
    const rear=(x,y=.792)=>hit(side*x,y,-1);
    for(const x of [.437,.661]){
      for(const [dx,dy] of [[.07,0],[-.07,0],[0,.07],[0,-.07]]){
        assert.equal(rear(x+dx,.792+dy).object.material,player.tail);
      }
      assert.equal(rear(x+.07,.862).object.material,paint,'cut corners of each round lamp');
    }
    assert.equal(rear(.55).object.material,paint);
    assert.ok(rear(.661).point.z-rear(.437).point.z>.02,'outer pair follows the taper');
    assert.equal(rear(.055,.915).object.material,player.tail,'centre brake light');
  }
});

test('redrawn passenger cars keep the traced overhangs and low-poly shell budget',()=>{
  // Distances are measured from the axle centres. Include nested wings, mirrors,
  // glazing and lights. Wheels are siblings of the shell in the rendered car.
  for(const [id,front,rear,target=500] of [
    ['e60535d',852,1101,1256],['e60m5',857,1109,1408],
    ['e90m3',805,1014,null],['e92m3',805,1049,null],['e93m3',805,1049,null],
    ['e91325i',755,1005,null],['e91330i',755,1012,null],['e91335i',755,1005,null],
    ['e92325i',771,1049,null],['e92330i',790,1062,null],['e92335i',771,1049,null],['e92335d',771,1049,null],
    ['e93325i',771,1049,null],['e93330i',790,1062,null],['e93335i',771,1049,null],
    ['hybrid12',810,635],['nhw20',890,855],['liftback10',900,860],
    ['gc8wrx',880,950,1498],['gc8sti',880,950,1494],['gc8r',880,950,1486],
    ['wrxsti',950,995,1500],['wrx',950,995,1460],['evo3',845,955,738],
    ['evo5',890,950,826],['evo6',890,950,866],['gtir',815,730],
    ['utility16',930,1015],['prado14',895,1075],
    ['dc2r96',915,895,1386],['dc2',915,895,1418],
    ['db8r96',915,990,1394],['db8',915,990,1426],
    ['ep3',825,740,null],['ep3fl',825,740,null],
    ['fd2',890,950,626],['fl5',940,920,null],['ek9',860,700,590],['ek9race',860,700,590],
    ['ek9fl',865,700,594],['ek9flrace',865,700,594],['ek9rx',865,700,594],
    ['ef8',810,690,null],['ef9',794,701,null], // EF9 overhangs from FIA A-5400, p. 2
    ['eg6',800,700],['dc5',925,890,null],['dc5raunz',925,890,null],['dc5fl',915,900,null],['dc5is',925,890,null],['dc5s',915,900,null],['dc5saunz',915,900,null],['e90',755,1005,978],['e90323',755,1010,966],['f45tourer',850,822,400],
    ['m3g80',860,1077,928],['sq7',978,1095,868],['x6mf96',890,1086,1004],['x7g07',874,1172,660],
    ['f458italia',1094,783,816],['f458speciale',1127,794,752],
    ['pickup15',1000,1245],['van20',950,1105],['hiace200',1050,1075],
    ['gt93',965,1005,524],['tour01',855,1130,800],['r32',947.5,982.5,1298],['sport95',949,1006,1498],['r34',930,1005,1494],['r35',915,960,1492],['saloon03',840,1124],['grs184',800,1190,735],['majesta04',875,1225,703],['f60jcw',836,793,1490],
    ['cl7',958,1042,740],['r53',642,546,1200],['r56',682,565,1228],['f56',757,598,1214],
    ['r53jcw',642,546,1200],['r56jcw',682,565,1384],['f56jcw',782,597,1332],['e46330ci',768,995],['e46330cd',768,995],['e82135i',751,949],['e87120i',751,828,604],
    ['c6z06',920,855,916],['vipervx',910,1043,696],['gt86',845,825,668],['gr86',865,825,658],['cayman98727',1014.5,942.5,590],['cayman987',1014.5,942.5,718],['gryaris',805,630,744],
    ...['rx8base','rx8e','rx8','rx8e06','rx840mt','rx840at'].map(id=>[id,830,905,1312]),
    ['rx8ms',830,905,1354],['rx8rs',840,930,1300],['rx8spirit',840,930,1300],
    ...['rx8base08','rx8e08','rx8s08','rx8spiritat'].map(id=>[id,840,930,1230]),
    ['gti7',870,767,754],['golf7r',875,771,984],['focusrs',940,803,708],
    ['city13',743,562,null],['zc31s',780,595,null],
    ['zc32s',850,610,null],['zc33s',830,610,null],
    // These assembly counts include trim, glazing, seats and the stowed roof.
    ['s2000',800,935,null],['na6',819,871,1496],['na8',819,871,1496],['nb1',800,890,1490],['nb8',800,890,1498],
    ['nc1',780,885,595],['nc2',805,885,593],['nc',805,885,597],...ndModels.map(id=>[id,755,850,null]),
    ['fit01',715,680],['fit08',780,640],['fit14',845,670],['fit20',815,650]
  ]){
    const {shell}=models[id],half=CAR_SPECS[id].wheelbase/2;
    const bounds=new T.Box3().setFromObject(shell.children[0],true);
    mm(bounds.max.z-half,front,id+' front overhang');
    mm(-bounds.min.z-half,rear,id+' rear overhang');
    let faces=0,topFaces=0;
    const triangle=new T.Triangle();
    const driver=models[id].driver?.group;
    for(const part of shell.children){
      if(part===driver)continue;
      part.traverse(({geometry:g,name})=>{
        if(!g)return;
        const p=g.attributes.position,n=(g.index??p).count;
        faces+=n/3;
        if(ndModels.includes(id)&&/^(ND|RF) /.test(name))topFaces+=n/3;
        for(let i=0;i<n;i+=3){
          triangle.a.fromBufferAttribute(p,g.index?g.index.getX(i):i);
          triangle.b.fromBufferAttribute(p,g.index?g.index.getX(i+1):i+1);
          triangle.c.fromBufferAttribute(p,g.index?g.index.getX(i+2):i+2);
          assert.ok(triangle.getArea()>0,id+' degenerate body triangle '+i/3);
        }
      });
    }
    // Check the assembled car against its complete exported mesh.
    if(target===null){
      const {xyz,glassNormals,...parts}=CAR_SHAPES[id].mesh;
      const shellFaces=Object.values(parts).reduce((n,indices)=>n+indices.length/3,0);
      // ND adds its folded canvas or a complete RF mechanism to the base shell.
      if(ndModels.includes(id))assert.ok(topFaces>0,id+' assembled roof');
      assert.equal(faces,shellFaces+topFaces,id+' assembled triangles');
      if(swiftModels.includes(id)||swiftSport6MT.includes(id)||e9xModels.includes(id))assert.ok(faces<=1500,id+' body triangles '+faces);
      if(ep3Models.includes(id)||efModels.includes(id))assert.ok(faces<=600,id+' body triangles '+faces);
      continue;
    }
    if(rx8Models.includes(id))assert.equal(faces,target,id+' body with factory equipment');
    if(id==='tour01')assert.equal(faces,target,'JZX100 including mirrors and factory wing');
    if(ek9Models.includes(id))assert.equal(faces,target,id+' shell, red badges, lenses and bumper inserts');
    assert.ok(Math.abs(faces-target)<=50,id+' body triangles '+faces);
    // NC includes two hollow hoops and the separate stop light housing.
    if(ncModels.includes(id)||CAR_SHAPES[id].rearMesh)assert.equal(faces,target,id+' open body triangles');
    if(toyota86.includes(id)||exhaustLayouts[id])assert.equal(faces,target,id+' with exhausts');
    // Only the Supra has a 24-triangle allowance for the flares and their lower returns.
    if(id==='gt93')assert.ok(faces<=target,id+' body triangles '+faces);
    else if(id==='gtir'||fitModels.includes(id))assert.ok(faces<=500,id+' body triangles '+faces);
  }
});

test('cut bumper rims, socket liners, barrels and bore walls share opposite edges',()=>{
  for(const id of Object.keys(exhaustLayouts)){
    const shape=CAR_SHAPES[id],start=shape.exhaustStart;
    if(!start)continue; // Native Blender assemblies are checked with the complete shell.
    const {shell}=models[id],edges=new Map();
    const lining=(shape.mesh??shape.exhaustMesh).trim.length-start.trim;
    for(const [slot,part] of shell.children.entries()){
      const p=part.geometry?.attributes.position;
      if(!p)continue;
      const from=part.name==='Metal trim'?start.metal:
        part.material.color.getHex()===0x0b1016?start.grille:
        slot===(id==='a3rally'?2:1)?p.count-lining:p.count;
      const key=i=>[p.getX(i),p.getY(i),p.getZ(i)].join();
      for(let i=0;i<p.count;i+=3){
        if(p.getY(i)>.55&&p.getY(i+1)>.55&&p.getY(i+2)>.55)continue;
        for(let k=0;k<3;k++){
          const a=key(i+k),b=key(i+(k+1)%3),edge=a<b?a+' '+b:b+' '+a;
          const uses=edges.get(edge)??[];
          uses.push({direction:a<b?1:-1,pipe:i>=from});
          edges.set(edge,uses);
        }
      }
    }
    let joins=0;
    for(const [edge,uses] of edges){
      if(!uses.some(use=>use.pipe))continue;
      assert.ok(uses.length===2&&uses[0].direction!==uses[1].direction,id+' open exhaust edge '+edge);
      if(uses[0].pipe!==uses[1].pipe)joins++;
    }
    assert.ok(joins>=8*exhaustLayouts[id].length,id+' sleeves must join the bumper');
  }
});

test('assembled exhausts have visible recessed bores and metal lips on both rear and side exits',()=>{
  const ray=new T.Raycaster();
  for(const [id,tips] of Object.entries(exhaustLayouts)){
    const {shell}=models[id];
    shell.updateMatrixWorld(true);
    for(const {x,y,depth,rx,ry,style} of tips){
      const label=id+' '+x,side=style==='side',sign=Math.sign(x);
      function hit(dx,dy){
        const start=new T.Vector3(side?sign*2:(x+dx)/1000,(y+dy)/1000,side?(-depth+dx)/1000:-4);
        ray.set(shell.localToWorld(start),new T.Vector3(side?-sign:0,0,side?0:1));
        const [result]=ray.intersectObject(shell);
        assert.ok(result,label);
        return result;
      }
      const bore=hit(0,0);
      assert.equal(bore.object.material.color.getHex(),0x0b1016,label);
      const recess=bore.distance*1000-(side?2000-Math.abs(x):4000-depth);
      if(id==='fl5')mm(bore.point.z,-2092,label+' bore end');
      else if(id==='vipervx')mm(recess/1000,38,label+' side bore depth');
      else assert.ok(recess>=66.99&&recess<300,label+' bore depth '+recess);
      for(const direction of [-1,1]){
        const radius=(style==='box'||style==='trapezoid') ? .96 : .92;
        const rim=hit(0,direction*ry*radius);
        assert.equal(rim.object.name,'Metal trim',label+' lip');
      }
    }
  }
});

test('both 86 exhausts have straight ten-sided sleeves and recessed openings',()=>{
  for(const id of toyota86){
    const {xyz,metal,grille}=CAR_SHAPES[id].mesh;
    const end=id==='gt86'?-2110:-2112.5;
    for(const side of [-1,1]){
      const ring=(indices,z)=>[...new Set(indices)].filter(i=>xyz[3*i]*side>0&&xyz[3*i+2]===z)
        .map(i=>xyz.slice(3*i,3*i+2)).sort();
      const lip=ring(metal,end),bore=ring(grille,end+4);
      assert.equal(lip.length,10);
      assert.deepEqual(ring(metal,-1980),lip);
      assert.equal(bore.length,10);
      assert.deepEqual(ring(metal,end+4),bore);
    }
  }
});

test('both 86 door creases dip before the separate rear arch and taper back in ahead of the lamps',()=>{
  const ray=new T.Raycaster();
  for(const id of toyota86){
    const {shell}=models[id],gt=id==='gt86',axle=-CAR_SPECS[id].wheelbase/2;
    shell.updateMatrixWorld(true);
    const body=shell.children[0].geometry.attributes.position;
    const lens=shell.children.find(part=>part.material===player.tail).geometry.attributes.position;
    const stations=[-.4,gt?-.786:-.828,axle,-1.43].map(z=>outerPaintSection(body,z));
    for(const [i,side] of [-1,1].entries()){
      const label=id+' side '+side;
      const [door,dip,peak,aft]=stations.map(s=>s[i]);
      assert.ok(door.height>.63&&door.height<.66&&dip.height<door.height-.04,label+' door crease');
      mm(peak.width,887.5,label+' rear arch half-width');
      assert.ok(peak.height>dip.height+.23&&Math.abs(peak.height-.84)<.015,label+' raised haunch');
      assert.ok(aft.width<peak.width-.008&&aft.height<peak.height-.01,label+' taper');
      const widthAt=z=>{
        ray.set(new T.Vector3(side*1.4,.82,z),new T.Vector3(-side,0,0));
        return side*ray.intersectObject(shell)[0].point.x;
      };
      const bulge=widthAt(axle);
      assert.ok(bulge>widthAt(-.4)+.05&&bulge>widthAt(-1.59)+.045,label+' arch projection');
      const tip=Array.from({length:lens.count},(_,j)=>new T.Vector3().fromBufferAttribute(lens,j))
        .filter(p=>p.x*side>0).sort((a,b)=>b.z-a.z)[0];
      assert.ok(Math.abs(tip.y-(gt?.868:.877))<.012,label+' lamp height');
      assert.ok(Math.abs(tip.z+(gt?1.730:1.656))<.015&&tip.x*side<bulge-.1,label+' lens wrap');
    }
  }
});

test('SE3P retains separate arch crowns, recessed fog lamps and the short rear door window',()=>{
  const {shell,paint}=models.rx8;
  shell.updateMatrixWorld(true);
  assert.ok(nativeExhausts.has('rx8'));
  const ray=new T.Raycaster();
  function first(x,y,z,dx,dy,dz){
    ray.set(new T.Vector3(x,y,z),new T.Vector3(dx,dy,dz));
    return ray.intersectObject(shell)[0];
  }
  const height=x=>first(x,2,1.35,0,-1,0).point.y;
  const glass=shell.children.find(m=>m.material?.roughness===.19);
  assert.ok(height(0)-height(.64)>.04,'bonnet ridge');
  for(const side of [-1,1]){
    const width=(y,z)=>side*first(side*2,y,z,-side,0,0).point.x;
    const nose=(x,y)=>first(side*x,y,3,0,0,-1);
    assert.ok(height(side*.79)-height(side*.64)>.045,'valley inside the front wing');
    for(const z of [1.35,-1.35]){
      assert.ok(width(.76,z)-width(.76,0)>.045,'flared wheel arch');
    }
    assert.equal(nose(.481,.365).object.name,'Fog lamps');
    const pane=(y,z)=>first(side*2,y,z,-side,0,0).object===glass;
    assert.ok(pane(.95,-.45)&&pane(1.20,-.90)&&pane(1.08,-.99));
    assert.ok(!pane(.90,-.45)&&!pane(1.08,-1.07));
  }
});

test('each SE3P nose, rear light carrier and wing matches its equipment',()=>{
  const ray=new T.Raycaster();
  for(const id of rx8Models){
    const {shell,factoryWing}=models[id],shape=CAR_SHAPES[id];
    shell.updateMatrixWorld(true);
    const back=CAR_SPECS[id].bodyLength===4.47;
    function hit(x,y,z,dx,dy,dz){
      ray.set(new T.Vector3(x,y,z),new T.Vector3(dx,dy,dz));
      return ray.intersectObject(shell)[0];
    }
    assert.ok(nativeExhausts.has(id));
    const height=x=>hit(x,2,1.35,0,-1,0).point.y;
    for(const side of [-1,1]){
      const valley=height(side*.64);
      assert.ok(height(0)-valley>.05&&height(side*.79)-valley>.05,id+' bonnet between wing peaks');
      const nose=hit(side*(back?.675:.481),back?.487:.365,3,0,0,-1);
      assert.equal(nose.object.name==='Fog lamps',!!shape.mesh.fog?.length,id+' fog aperture');
      const rear=(x,y)=>hit(side*x,y,-3,0,0,1).object.material;
      if(back){
        assert.equal(rear(.49,.844),player.tail,id+' inner tail lamp');
        assert.equal(rear(.62,.844),player.tail,id+' outer tail lamp');
        for(const x of [.426,.555,.697])assert.equal(rear(x,.844),player.tail,id+' continuous red lens at '+x);
        assert.equal(rear(.613,.420).color.getHex(),0xe31e32,id+' bumper reflector');
      }else assert.equal(rear(.555,.82),player.tail,id+' continuous early lens');
    }
    if(factoryWing){
      const wing=hit(0,2,-2.1,0,-1,0);
      const deck=ray.intersectObject(shell.children[0])[0];
      assert.ok(deck&&wing.point.y-deck.point.y>(back?.08:.14),id+' blade above intact boot');
      const opening=hit(0,deck.point.y+.045,-3,0,0,1);
      assert.ok(!opening||opening.point.z>-1.85,id+' opening between the two supports');
    }
  }
});

test('R35, RX-8 and 86 light anchors follow the lenses or separate bumper signals',()=>{
  const ray=new T.Raycaster();
  for(const id of ['r35',...rx8Models,...toyota86]){
    const {shell}=models[id],shape=CAR_SHAPES[id];
    shell.updateMatrixWorld(true);
    const lamp=shell.userData.headlamps.head;
    for(const side of [-1,1]){
      function surface(x,y,sign=1){
        ray.set(new T.Vector3(side*x,y,sign*3),new T.Vector3(0,0,-sign));
        return ray.intersectObject(shell)[0];
      }
      for(const [sign,[x,y,z],expected] of [[1,shape.headCenter,lamp],[-1,shape.rearIndicator,player.tail]]){
        const hit=surface(x,y,sign);
        assert.equal(hit.object.material,expected);
        mm(hit.point.z,z*1000,id+' lamp anchor');
      }
      if(rx8Models.includes(id)||id==='r35'){
        const [x,y,z]=shape.frontIndicator,signal=surface(x,y);
        assert.equal(signal.object.material,lamp);
        mm(signal.point.z,z*1000,id+' turn signal');
      }
      if(rx8Models.includes(id)){
        const {x,y,ry}=exhaustLayouts[id][0];
        assert.equal(surface(x/1000,y/1000,-1).object.material.color.getHex(),0x0b1016);
        assert.equal(surface(x/1000,(y+ry*.94)/1000,-1).object.material.color.getHex(),0x939ea5);
      }
      if(id==='gt86'){
        const [x,y,z]=shape.frontIndicator,signal=surface(x,y);
        assert.ok(y>.38&&y<.45);
        assert.equal(signal.object.material.color.getHex(),0x939ea5);
        mm(signal.point.z,z*1000,'GT Limited turn signal');
        assert.equal(surface(.713,.32).object.material,lamp);
        assert.notEqual(surface(.713,.372).object.material,lamp);
        assert.equal(surface(.12,.335,-1).object.material.color.getHex(),0x939ea5);
      }
    }
  }
});

test('ZN6 grille sits behind both the upper bumper and the lower lip',()=>{
  const {shell,paint}=models.gt86;
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,0,-1));
  const sample=(x,y)=>{
    ray.ray.origin.set(x,y,3);
    return ray.intersectObject(shell)[0];
  };
  // The painted brow should meet the bumper without a horizontal shelf.
  for(const x of [-.305,0,.305]){
    const setback=sample(x,.536).point.z-sample(x,.563).point.z;
    assert.ok(setback>0&&setback<.04,'ZN6 brow setback '+[x,setback]);
  }
  // At the lamp seat a tall outward step used to hide the far corner.
  for(const side of [-1,1]){
    for(const x of [.489,.545,.575]){
      const low=sample(side*x,.523),high=sample(side*x,.555);
      assert.equal(low.object.material,paint);
      assert.equal(high.object.material,paint);
      const run=low.point.z-high.point.z;
      assert.ok(run>0&&run<.045,'ZN6 under-lamp setback '+[side,x,run]);
    }
  }
  const grille=sample(0,.35).object;
  assert.notEqual(grille.material,paint);
  for(const side of [-1,1]){
    for(const [x,rim,edge] of [[.305,.534,.442],[.38,.207,.245]]){
      const ledge=sample(side*x,rim),opening=sample(side*x,edge);
      assert.equal(ledge.object.material,paint);
      assert.equal(opening.object,grille);
      const depth=ledge.point.z-opening.point.z;
      assert.ok(depth>.03&&depth<.05,'ZN6 grille setback '+[side,edge,depth]);
    }
    assert.equal(sample(side*.48,.31).object,grille);
    assert.equal(sample(side*.48,.4).object.material,paint);
    assert.equal(sample(side*.5,.31).object.material,paint);
  }
});

test('ZN6 far lamp corners remain visible from the reference quarter views',()=>{
  const {shell}=models.gt86;
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  // Optical centres in shell space from the two fixed Toyota UK camera fits
  // in checks.py. Trace through the opposite lens across a horizontal chord.
  for(const [x,y,z,depth,h,start,end,material] of [
    [3.722,1.442,5.549,1.88,.65,530,578,shell.userData.headlamps.head],
    [3.533,1.511,-7.48,-1.94,.85,474,642,player.tail]
  ])for(const side of [-1,1]){
    const eye=new T.Vector3(side*x,y,z);
    for(let i=start;i<=end;i+=8){
      const point=new T.Vector3(-side*i/1000,h,depth);
      ray.set(eye,point.sub(eye).normalize());
      assert.equal(ray.intersectObject(shell)[0]?.object.material,material,'far lens '+[side,h,i]);
    }
  }
});

test('GT Limited has two raised spoiler fins, while the RZ roof peaks at the aerial',()=>{
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
  const heightAt=(id,x,z)=>{
    models[id].shell.updateMatrixWorld(true);
    ray.ray.origin.set(x,1.6,z);
    return ray.intersectObject(models[id].shell)[0].point.y;
  };
  for(const side of [-1,1]){
    const fin=heightAt('gt86',side*.55,-1.935);
    const wing=heightAt('gt86',side*.60,-1.935);
    mm(fin,1036,'short GT Limited fin');
    assert.ok(fin>wing+.03&&wing>1,'raised end fin');
    assert.ok(heightAt('gr86',side*.55,-1.953)<1,'integral deck lip');
  }
  assert.ok(heightAt('gr86',.001,-.827)>1.305);
  mm(heightAt('gr86',0,-.504),1280,'RZ roof panel');
});

test('wing replacements seat both feet on the deck and leave one removable assembly',()=>{
  const before=game.settings.appearance,ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
  const cars=CAR_ORDER.filter(id=>CAR_SHAPES[id].wingFit);
  game.settings.appearance={};
  try{
    for(const id of cars){
      const m=models[id],{shell,factoryWing}=m,{styles,barePanel}=CAR_SHAPES[id].wingFit;
      const stockSkin=shell.children[0].geometry;
      const count=shell.children.length-Number(!!factoryWing);
      assert.equal(styles.includes('none'),!!(factoryWing||barePanel),id+' original wing');
      for(const style of [...styles.slice(1),'factory']){
        const old=m.wing;
        let disposed=0;
        old?.traverse(o=>o.geometry?.addEventListener('dispose',()=>disposed++));
        game.settings.appearance[id]={wing:style};
        player.syncWing(id);
        assert.equal(disposed,old&&old!==factoryWing?1:0,id+' old geometry');
        assert.equal(m.wingStyle,style);
        const wing=m.wing;
        player.syncWing(id);
        assert.equal(m.wing,wing);
        assert.equal(shell.children.length,count+Number(!!wing),id+' stacked assemblies');
        if(style==='factory'){
          assert.equal(wing,factoryWing);
          assert.equal(shell.children[0].geometry,stockSkin);
          continue;
        }
        if(barePanel)assert.notEqual(shell.children[0].geometry,stockSkin);
        if(factoryWing)assert.equal(factoryWing.parent,null);
        if(style==='none'){assert.equal(wing,null);continue}
        assert.ok(wing.userData.hideInHoodView&&wing.visible&&wing.parent===shell);
        assert.equal(wing.children.length,1);
        const donor=CAR_SHAPES[id].wingFit.lips?.[style];
        if(donor){
          const lip=wing.children[0];
          assert.deepEqual(lip.geometry.attributes.position.array,models[donor].factoryWing.geometry.attributes.position.array);
          assert.equal(lip.material.color.getHex(),models[donor].factoryWing.material.color.getHex());
          shell.updateMatrixWorld(true);
          for(const x of [-.39,-.2,0,.2,.39]){
            ray.ray.origin.set(x,2.1,Math.abs(x)>.3?-1.828:-1.89);
            const [top]=ray.intersectObject(wing),[lid]=ray.intersectObject(shell.children[0]);
            const rise=top.point.y-lid.point.y;
            assert.ok(rise>.01&&rise<.045,id+' '+style+' rise '+rise);
          }
          continue;
        }
        const swap=style===CAR_SHAPES[id].wingFit.swap;
        const part=CAR_SHAPES[id].wingFit.universal?.[style];
        assert.equal(wing.children[0].material===m.paint,style!=='gt'&&!part);
        const vertexCount=wing.children[0].geometry.attributes.position.count;
        if(swap)assert.equal(vertexCount,CAR_SHAPES[style].mesh.wing.length);
        else assert.ok(vertexCount/3<=(part?160:52));
        shell.updateMatrixWorld(true);
        const bounds=new T.Box3().setFromObject(wing,true);
        if(part)assert.ok(Math.abs(bounds.max.x*2-part.width/1000-(style==='originEagle'?0:.010))<.001,id+' '+style);
        assert.ok(bounds.max.x<=Math.max(...CAR_SHAPES[id].body.map(b=>b[1])),id+' span');
        assert.ok(bounds.min.z>=CAR_SHAPES[id].body[0][0],id+' overhang');
        const body=shell.children.filter(child=>child!==wing);
        // VA factory parts are exported in body coordinates. The S4
        // lip sits on the deck, while the Type S blade spans two feet.
        const seatZ=style==='wrx'?-2.105:style==='wrxsti'?-2.020:wing.position.z;
        for(const side of [-1,1])for(const x of [.465,.485,.505])for(const dz of [-.044,0,.044]){
          ray.ray.origin.set(side*x,2.1,seatZ+dz);
          const [hit]=ray.intersectObjects(body,true);
          const depth=hit.point.y-bounds.min.y;
          assert.ok(hit.object.material===m.paint&&depth>0&&depth<.032,id+' foot '+[side*x,dz,depth]);
        }
        for(const x of [-.5,0,.5]){
          ray.ray.origin.set(x,2.1,seatZ-(part||style==='gt'||style==='wrxsti'?.072:.033));
          const [blade]=ray.intersectObject(wing),[lid]=ray.intersectObjects(body,true);
          const clearance=style==='wrx'?.018:style==='street'?.055:part?.15:.19;
          assert.ok(blade.point.y-lid.point.y>clearance,id+' wing clearance');
        }
      }
    }
  }finally{
    game.settings.appearance=before;
    for(const id of cars)player.syncWing(id);
  }
});

test('removing a moulded wing closes every mounting cut with outward-facing panels',()=>{
  for(const id of CAR_ORDER.filter(id=>CAR_SHAPES[id].wingFit?.barePanel)){
    const {mesh,wingFit}=CAR_SHAPES[id];
    const {xyz,paint}=wingFit.barePanel(mesh);
    const edges=new Map();
    const boundary=(faces,sign)=>{
      for(let i=0;i<faces.length;i+=3){
        const tri=faces.slice(i,i+3);
        for(const [j,a] of tri.entries()){
          const b=tri[(j+1)%3],key=[Math.min(a,b),Math.max(a,b)].join(':');
          edges.set(key,(edges.get(key)??0)+(a<b?sign:-sign));
        }
      }
    };
    boundary(mesh.paint,1);
    boundary(paint,-1);
    assert.ok([...edges.values()].every(v=>v===0),id+' sealed cuts');
    const factory=new Set();
    for(let i=0;i<mesh.paint.length;i+=3)factory.add(mesh.paint.slice(i,i+3).join());
    let newFaces=0;
    for(let i=0;i<paint.length;i+=3){
      const tri=paint.slice(i,i+3);
      if(factory.has(tri.join()))continue;
      const face=new T.Triangle(...tri.map(j=>new T.Vector3().fromArray(xyz,3*j)));
      assert.ok(face.getNormal(new T.Vector3()).y>.7,id+' inverted seat');
      newFaces++;
    }
    assert.equal(newFaces,gc8Models.includes(id)&&id!=='gc8wrx'?8:id==='evo3'?7:4,id+' mounting panel triangles');
  }
});

test('a bare GT Limited still has a continuous boot lid and traffic always keeps the factory wing',()=>{
  const before=game.settings.appearance,m=models.gt86;
  const traffic=()=>{
    const fleet=trafficMeshes({T,models,shapes:CAR_SHAPES,scene:new T.Scene(),capacity:1,shadow:new T.Texture(),ground:()=>0});
    try{
      const car={x:0,y:0,z:0,type:'gt86',fx:0,fz:1,pitch:0,yaw:0,style:0,edge:{from:0},halfWidth:1,halfLength:2.5};
      fleet.render([car],car,0,0);
      const hash=createHash('sha256');
      for(const part of fleet.meshes.filter(mesh=>/^Traffic gt86 (paint|trim)$/.test(mesh.name))){
        hash.update(part.geometry.attributes.position.array);
      }
      return hash.digest('hex');
    }finally{fleet.dispose()}
  };
  const factory=traffic();
  try{
    game.settings.appearance={gt86:{wing:'none'},gr86:{wing:'gt'}};
    player.syncWing('gt86');
    assert.equal(m.wing,null);
    assert.equal(traffic(),factory);
    m.shell.updateMatrixWorld(true);
    const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
    for(let x=-.525;x<=.525;x+=.025)for(let z=-1.896;z<=-1.72;z+=.02){
      ray.ray.origin.set(x,1.6,z);
      const [hit]=ray.intersectObject(m.shell);
      assert.ok(hit.object.material===m.paint&&hit.point.y>.94&&hit.point.y<1.005,'bare lid '+[x,z]);
    }
    const rival=makeCar('gt86',true);
    assert.ok(rival.models.gt86.wing);
    game.scene.remove(rival.root);
    game.settings.appearance.gt86.wing='gt';
    player.syncWing('gt86');
    assert.equal(traffic(),factory);
    game.settings.appearance.gt86.wing='invalid';
    player.syncWing('gt86');
    assert.equal(m.wing,m.factoryWing);
  }finally{
    game.settings.appearance=before;
    player.syncWing('gt86');
  }
});

test('Supra A80 glazing, mirror and lamps line up with the four-view drawing',()=>{
  const {shell,paint,roof}=models.gt93,{head,center}=shell.userData.headlamps;
  const {frontIndicator}=CAR_SHAPES.gt93;
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  const cast=(origin,direction)=>{
    ray.set(new T.Vector3(...origin),new T.Vector3(...direction).normalize());
    const [hit]=ray.intersectObject(shell);
    assert.ok(hit,'open Supra panel at '+origin);
    return hit;
  };
  // Original, unscaled Toyota-Supra-JZA80/top.png. The nose is on the left.
  const px=1264/4.520,axle=12+px*2.240;
  const plan=(u,v)=>cast([(v-285)/px,2,(axle-u)/px],[0,-1,0]).object.material;
  const glass=plan(520,285);
  assert.ok(glass!==paint&&glass!==roof);
  assert.equal(plan(386,285),paint);
  assert.equal(plan(420,285),glass);
  assert.equal(plan(875,285),roof);
  assert.equal(plan(912,285),glass);
  assert.equal(plan(1130,285),glass);
  assert.equal(plan(1170,285),paint);
  const mirrors=new T.Box3().setFromObject(shell.getObjectByName('Mirror housings'),true);
  const sidePx=z=>639-z*709/2.55;
  assert.ok(Math.abs(sidePx(mirrors.max.z)-537)<9&&Math.abs(sidePx(mirrors.min.z)-592)<9);
  assert.ok(Math.abs(317+mirrors.max.x*517/1.81-590)<6);
  for(const side of [-1,1]){
    assert.equal(plan(435,285+side*128),glass,'cowl wraps back towards the A-pillar');
    assert.equal(plan(1055,285+side*153),glass,'hatch widens behind the roof');
    assert.equal(plan(1044,285+side*176),roof);
    assert.equal(plan(65,285+side*123),head);
    assert.equal(plan(99,285+side*182),head,'headlamp wraps over the fender');
    const front=(x,y)=>cast([side*x,y,3],[0,0,-1]);
    const beam=front(center.x,center.y);
    assert.equal(beam.object.material,head);
    mm(beam.point.z,center.z*1000,'Supra headlamp anchor');
    const signal=front(...frontIndicator);
    assert.equal(signal.object.material,head);
    mm(signal.point.z,frontIndicator[2]*1000,'Supra front indicator');
    // Low rear three-quarter and front three-quarter rays just inside the arch.
    for(const [h,z,dx,dy,dz] of [[.615,.275,-.3,.065,1],[.365,1.44,-.6,0,-1]]){
      const liner=cast([side*1.2,h,z],[side*dx,dy,dz]);
      assert.equal(liner.object,shell.children[1],'line of sight through front wheel well');
    }
  }
});

test('Supra arches flare relative to the narrowest part of the door',()=>{
  const body=models.gt93.shell.children[0];
  body.updateWorldMatrix(true,false);
  const p=body.geometry.attributes.position.clone().applyMatrix4(body.matrixWorld);
  // The top drawing has a 10.5 px change in average half-width over a
  // 1264 px car. Anchor the two crests to the catalogue width, not the mirrors.
  const flare=10.5*4520/1264;
  const sections=[1.55,.916,.55,0,-.60,-.96,-1.123,-1.60].map(z=>outerPaintSection(p,z));
  for(const i of [0,1]){
    const [nose,front,a,b,waist,c,rear,tail]=sections.map(pair=>1000*pair[i].width);
    for(const crest of [front,rear]){
      assert.ok(Math.abs(crest-905)<.1,'Supra arch width '+crest);
      assert.ok(Math.abs(crest-waist-flare)<1,'Supra flare '+(crest-waist));
    }
    assert.ok(nose<front-6&&front>a&&a>b&&b>waist&&waist<c&&c<rear&&tail<rear-6);
  }
});

test('Supra door and upper shoulder each stay planar between the wheel arches',()=>{
  const body=models.gt93.shell.children[0],ray=new T.Raycaster();
  body.updateWorldMatrix(true,false);
  // Sweep both sides of the old mid-door fold, below and above the waistline.
  for(const sign of [-1,1]){
    for(const h of [.29,.52,.67,.737]){
      let normal;
      for(const z of [-.55,-.33,-.17,0,.21,.45,.56]){
        ray.set(new T.Vector3(2*sign,h,z),new T.Vector3(-sign,0,0));
        const hit=ray.intersectObject(body)[0];
        assert.ok(hit,'Supra door gap at '+[sign,h,z]);
        normal??=hit.face.normal;
        assert.ok(normal.dot(hit.face.normal)>.999999,'Supra door kink at '+[sign,h,z]);
      }
    }
  }
});

test('Supra nose clears the far headlamp in the high front view and the lip reaches both arches',()=>{
  const {shell,paint}=models.gt93,{head}=shell.userData.headlamps;
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  for(const side of [-1,1]){
    // At u=125 of photo 15 (960 px wide), rows 313, 352 and 405 hit sky,
    // lens and paint. Intersect those rays with z=1.95 m in car space.
    const eye=new T.Vector3(side*3.02866,1.45445,6.40261);
    function oblique(x,y){
      ray.set(eye,new T.Vector3(-side*x,y,1.95).sub(eye).normalize());
      return ray.intersectObject(shell)[0];
    }
    assert.ok(!oblique(.57803,.74832),'hood projects into the sky above the far lamp');
    assert.ok(oblique(.57863,.62479)?.object.material===head,'far light clipped by fender');
    assert.ok(oblique(.57946,.45581)?.object.material===paint,'missing return under lamp');
    function profile(y,z){
      ray.set(new T.Vector3(side*2,y,z),new T.Vector3(-side,0,0));
      return ray.intersectObject(shell)[0];
    }
    // The light sweeps over the nose. The sill-coloured bottom of the
    // front bumper used to interrupt the black lip ahead of each tyre.
    assert.ok(profile(.610,1.880)?.object.material===head);
    assert.ok(profile(.615,1.838)?.object.material===paint);
    assert.ok(!profile(.665,2.025),'high spot at the end of the hood');
    for(const [y,z] of [[.210,1.720],[.240,1.690]])assert.ok(profile(y,z)?.object===shell.children[1]);
    assert.ok(profile(.270,1.690)?.object.material===paint);
    // Line of sight from the rear three-quarter view in photo 03 with the wheels removed.
    const rear=new T.Vector3(side*14.6085,.9009,-10.1375);
    ray.set(rear,new T.Vector3(side*.87535,.55167,1.570).sub(rear).normalize());
    assert.ok(ray.intersectObject(shell)[0]?.object===shell.children[1],'gap through front wheel well');
  }
});

test('Supra front intakes sit behind the lip and the rear plate has a lower ledge',()=>{
  const {shell,paint}=models.gt93;
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  for(const side of [-1,1]){
    function at(x,y,sign=1){
      ray.set(new T.Vector3(side*x,y,sign*3),new T.Vector3(0,0,-sign));
      const [hit]=ray.intersectObject(shell);
      assert.ok(hit,'open bumper at '+[x,y,sign]);
      return hit;
    }
    const lip=at(.055,.493),mouth=at(.055,.361);
    assert.ok(lip.object.material===paint);
    assert.equal(mouth.object.material.color.getHex(),0x0b1016);
    assert.ok(lip.point.z-mouth.point.z>.045,'central opening flush with the nose');
    for(const [x,y] of [[.403,.365],[.590,.446],[.650,.345]])assert.ok(at(x,y).object===mouth.object);
    for(const [x,y] of [[.408,.316],[.510,.398],[.612,.477],[.690,.417]])assert.ok(at(x,y).object.material===paint);
    assert.ok(mouth.point.z-at(.629,.423).point.z>.115,'outboard air ducts too far forward');
    const plateWell=at(.290,.645,-1),ledge=at(.315,.453,-1),heel=at(.315,.400,-1);
    assert.ok([plateWell,ledge,heel].every(h=>h.object.material===paint));
    assert.ok(plateWell.point.z-ledge.point.z>.020,'plate extends through the bumper');
    assert.ok(heel.point.z>ledge.point.z,'lower bumper does not turn back under the plate');
    assert.ok(at(.740,.440,-1).point.z>at(.665,.392,-1).point.z+.08,'flat outer bumper');
  }
});

test('Supra quarter window and hatch follow the side drawing on both sides of the C-pillar',()=>{
  const {shell,paint,roof}=models.gt93;
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster(),px=709/2.55;
  for(const side of [-1,1]){
    // Native side.png coordinates. The axle midpoint is at u=639, ground at v=369.
    function cast(u,v){
      ray.set(new T.Vector3(side*2,(369-v)/px,(639-u)/px),new T.Vector3(-side,0,0));
      const [hit]=ray.intersectObject(shell);
      assert.ok(hit,'open panel at '+[side,u,v]);
      return hit;
    }
    const glass=cast(850,84).object.material;
    assert.ok(glass!==paint&&glass!==roof);
    const isGlass=(u,v)=>cast(u,v).object.material===glass;
    for(const [u,v] of [[912,92],[906,104],[893,110]])assert.ok(isGlass(u,v),'short quarter window at '+[u,v]);
    for(const [u,v] of [[920,91],[913,104],[898,115]])assert.ok(!isGlass(u,v),'wide quarter window at '+[u,v]);
    // Probe both sides of each drawn edge. The lower edge used to rise
    // almost to the roofline as it approached the stock wing.
    for(const [u,top,bottom] of [[935,38,52],[990,50.5,71],[1046,64.5,89],[1094,77.5,96.5]]){
      for(const v of [top+3,bottom-3])assert.ok(isGlass(u,v),'thin rear glass at '+[u,v]);
      assert.ok(!isGlass(u,bottom+3),'low rear glass at '+u);
    }
    const pillar=cast(925,88);
    assert.ok(pillar.object.material===paint||pillar.object.material===roof);
    for(const [u,v] of [[932,74],[967,90],[985,101],[1020,107]]){
      const hit=cast(u,v);
      assert.equal(hit.object.material,pillar.object.material);
      assert.ok(hit.face.normal.dot(pillar.face.normal)>.99999,'diagonal fold in C-pillar at '+[u,v]);
    }
  }
});

test('Supra tail lenses follow the depth and angle of the rear panel',()=>{
  const {shell,paint}=models.gt93;
  const {rearIndicator}=CAR_SHAPES.gt93;
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  const bezel=shell.children.find(o=>o.material?.color?.getHex()===0x0b1016);
  assert.ok(bezel,'missing dark lamp housing');
  for(const side of [-1,1]){
    function rear(x){
      ray.set(new T.Vector3(side*x,.794,-3),new T.Vector3(0,0,1));
      return ray.intersectObject(shell);
    }
    for(const x of [.317,.420,.522])assert.equal(rear(x)[0].object,bezel);
    // The old first three lenses were on one flat plate. Require increasing
    // sweep, with each lens parallel to its own backing and the rear panel.
    let last,previousStep=.005;
    for(const [x,u] of [[.266,1250],[.369,1246],[.471,1240],[.573,1229]]){
      const hits=rear(x),lens=hits[0],seat=hits.find(h=>h.object===bezel);
      const panel=hits.find(h=>h.object.material===paint);
      assert.equal(lens.object.material,player.tail);
      const planU=12+(2.240-lens.point.z)*1264/4.520;
      assert.ok(Math.abs(planU-u)<2,'lamp at x='+x+' projects to '+planU+' instead of '+u);
      assert.ok(seat&&panel&&seat.point.z>lens.point.z&&panel.point.z>seat.point.z);
      assert.ok(panel.point.z-lens.point.z<.005);
      assert.ok(lens.face.normal.dot(seat.face.normal)>.99999&&seat.face.normal.dot(panel.face.normal)>.99999);
      // Check the circle in 3D. A round rear projection can hide a stretched
      // octagon when the lens turns around the side of the car.
      const positions=lens.object.geometry.attributes.position,ring=new Set();
      for(let i=0;i<positions.count;i++){
        const p=new T.Vector3().fromBufferAttribute(positions,i).applyMatrix4(lens.object.matrixWorld);
        if(Math.abs(p.x-side*x)>.05)continue;
        ring.add(p.toArray().join(','));
        assert.ok(Math.abs(p.distanceTo(lens.point)-.046)<.00002,'distorted lens at '+x);
      }
      assert.equal(ring.size,8);
      if(last){
        const step=lens.point.z-last.z;
        assert.ok(step>previousStep,'tail sweep does not increase towards the fender at '+x);
        previousStep=step;
      }
      last=lens.point;
      ray.set(new T.Vector3(last.x,2,last.z),new T.Vector3(0,-1,0));
      assert.equal(ray.intersectObject(shell)[0].object.material,player.tail,'wing covers lens '+x);
    }
    mm(side*last.x,rearIndicator[0]*1000,'Supra rear indicator x');
    mm(last.y,rearIndicator[1]*1000,'Supra rear indicator height');
    mm(last.z,rearIndicator[2]*1000,'Supra rear indicator depth');
  }
});

test('Supra tail housings stay inside the two drawn arcs with the factory wing fitted',()=>{
  const {shell}=models.gt93;
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  // Native top.png scan lines, measured independently on each side. Test
  // both edges of the visible assembly, including the gaps between lenses.
  const inLamp=(u,v)=>{
    const scale=4.520/1264;
    ray.set(new T.Vector3((v-285)*scale,2,2.240-(u-12)*scale),new T.Vector3(0,-1,0));
    const [hit]=ray.intersectObject(shell);
    return hit?.object.material.color.getHex()===0x0b1016||hit?.object.material===player.tail;
  };
  for(const [row,start,end] of [
    [114,1215,1233],[124,1218,1237],[139,1224,1242],[154,1233,1246],[184,1239,1251],[209,1244,1254],
    [343,1245,1257],[373,1242,1255],[403,1236,1250],[418,1229,1247],[443,1221,1239],[458,1216,1231]
  ]){
    assert.ok(inLamp(start+4,row)&&inLamp(end-4,row),'short lamp at row '+row);
    assert.ok(!inLamp(start-4,row)&&!inLamp(end+4,row),'lamp overrun at row '+row);
  }
});

test('Supra lamp brow, rear shoulder and bumper each stay flat across triangulation',()=>{
  const {shell,paint}=models.gt93;
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  for(const side of [-1,1]){
    function normal(origin,direction){
      ray.set(new T.Vector3(...origin),new T.Vector3(...direction));
      const [hit]=ray.intersectObject(shell);
      assert.equal(hit.object.material,paint);
      return hit.face.normal;
    }
    const above=(x,z)=>normal([side*x,2,z],[0,-1,0]);
    const outside=(h,z)=>normal([side*2,h,z],[-side,0,0]);
    const brow=above(.438,1.911);
    assert.ok(brow.dot(above(.61,1.788))>.99999);
    assert.ok(brow.dot(above(.505,1.611))<.9,'distinct fold at the hood');
    assert.ok(outside(.76,-1.907).dot(outside(.805,-1.94))>.99999);
    assert.ok(outside(.49,-1.86).dot(outside(.44,-1.978))>.99999);
  }
});

test('JZX100 stock shell follows the calibrated elevations and Tourer V photos',async()=>{
  const {measure,measureWing,checkFraming}=await import('../reference/blueprints/Toyota-Chaser-JZX100/docs/measure.mjs');
  const {shell,wheelsGroup}=models.tour01;
  checkFraming(shell,wheelsGroup);
  const readings=Object.groupBy([...measure(shell),...measureWing(shell)],p=>p.group);
  // Count, mean absolute error, worst sample. Drawing units are mm. Allow
  // for the scan resolution and the shallow tangent at the crown of the roof.
  const limits={
    side:[21,18,50],sideGlass:[14,12,25],arches:[2,12,20],lower:[10,19,48],
    top:[26,18,55],screens:[20,12,30],mirrors:[4,12,20],
    front:[22,21,65],frontRoof:[7,26,38],rear:[20,18,55],rearRoof:[8,12,20],
    // Photographs use native pixels and fixed, independently estimated cameras.
    'photo-tour-front':[4,7,13],'photo-tour-front-upper':[14,15,27],'photo-tour-front-rocker':[5,9,15],
    'photo-rear-tourer':[4,7,12],'photo-rear-tourer-upper':[13,10,18],'photo-rear-tourer-rocker':[4,6,10],
    'photo-front':[4,3,5],'photo-front-upper':[14,5,9],'photo-front-rocker':[6,3,5],
    'wing-tour-front':[18,8,15],'wing-rear-tourer':[22,4.5,11]
  };
  for(const [group,[count,meanLimit,maxLimit]] of Object.entries(limits)){
    const values=readings[group];
    assert.equal(values.length,count,group);
    const errors=values.map(p=>Math.abs(p.delta));
    const mean=errors.reduce((sum,x)=>sum+x,0)/count;
    assert.ok(mean<=meanLimit,group+' mean '+mean);
    for(const [i,value] of values.entries()){
      assert.ok(errors[i]<=maxLimit,group+' at '+value.line+' '+value.edge+' off by '+value.delta);
    }
  }
});

test('JZX100 Tourer V wing arches into the deck with a single working high stop lamp',()=>{
  const {makeCar}=createCarObject({
    game,settings:game.settings,CAR_ORDER,CAR_SPECS,resetPowertrain,
    carColorOf:()=>0xffffff,contactShadow:()=>new T.Texture(),contactHeight:()=>0
  });
  const car=makeCar('tour01',true);
  const {shell,wing,paint}=car.models.tour01;
  const [skin,lamp]=wing.children;
  assert.equal(skin.material,paint);
  assert.equal(lamp.material,shell.stopLamp);
  assert.equal(lamp.material.color.getHex(),0xe32032);
  assert.notEqual(lamp.material,car.tail);

  // A single closed surface including the lens, with no separate boxes for feet.
  const mesh=CAR_SHAPES.tour01.mesh;
  const edges=new Set(),vertices=new Set();
  for(const faces of [mesh.wing,mesh.wingStop]){
    for(const [i,a] of faces.entries()){
      const b=faces[i%3===2?i-2:i+1];
      vertices.add(a);
      edges.add(a+','+b);
    }
  }
  assert.equal(mesh.wingStop.length,6);
  assert.equal(edges.size,52*3);
  for(const edge of edges)assert.ok(edges.has(edge.split(',').reverse().join(',')),edge);
  assert.equal(vertices.size-edges.size/2+52,2);

  shell.updateWorldMatrix(true,true);
  const ray=new T.Raycaster();
  function clearance(x,z){
    ray.ray.origin.set(x,1.6,z);
    ray.ray.direction.set(0,-1,0);
    const [deck]=ray.intersectObject(shell.children[0]);
    ray.ray.origin.y=.9;
    ray.ray.direction.set(0,1,0);
    const [under]=ray.intersectObject(wing,true);
    return under.point.y-deck.point.y;
  }
  for(const x of [-.4,0,.4]){
    const gap=clearance(x,-2.365);
    assert.ok(gap>.04&&gap<.08,'opening '+[x,gap]);
  }
  for(const side of [-1,1]){
    for(const x of [.565,.605]){
      const gap=clearance(x*side,-2.315);
      assert.ok(gap>=0&&gap<.0005,'wing foot '+[x*side,gap]);
    }
  }
  ray.ray.direction.set(0,0,1);
  for(const x of [-.16,0,.16]){
    ray.ray.origin.set(x,1.061,-3);
    assert.equal(ray.intersectObject(wing,true)[0].object,lamp);
  }
  assert.equal(lamp.material.emissiveIntensity,0);
  car.updateVisual(.04,{brake:1});
  assert.ok(lamp.material.emissiveIntensity>2);
  for(let i=0;i<10;i++)car.updateVisual(.04,{brake:0});
  assert.ok(lamp.material.emissiveIntensity<.001);
});

test('JZX100 keeps one continuous lens on each corner and uninterrupted side glass',()=>{
  const {shell}=models.tour01,probe=bumperProbe('tour01');
  const head=shell.userData.headlamps.head;
  assert.equal(head.color.getHex(),0xffffff);
  assert.equal(player.tail.color.getHex(),0xe32032);
  for(const side of [-1,1]){
    for(const [sign,y,start,end,mat] of [[1,.617,350,825,head],[-1,.715,422,800,player.tail]]){
      for(let x=start;x<=end;x+=5){
        assert.equal(probe(side*x/1000,y,sign).object.material,mat,'lamp at '+[side*x,y,sign]);
      }
    }
    const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(-side,0,0));
    for(let z=-1.02;z<.47;z+=.01){
      ray.ray.origin.set(side*2,1.082,z);
      const [hit]=ray.intersectObjects(shell.children,true);
      assert.equal(hit.object.material.color.getHex(),0x34495b,'side glass at '+[side,z]);
    }
  }
});

test('rear quarters keep a continuous highlight on each side of the beltline',()=>{
  const ray=new T.Raycaster();
  for(const id of ['gt93','tour01','sport95','saloon03']){
    const body=models[id].shell.children[0];
    body.updateWorldMatrix(true,false);
    // Chaser's rear quarter starts behind the new arch-to-flank fold.
    const [z,,top,,drop]=id==='tour01'?[-1.81,0,.963,0,.152]:
      id==='sport95'?[-1.56,0,.98,0,.15]:CAR_SHAPES[id].body[1];
    // Sweep from the rear wheel towards the lamp. Crossing a diagonal seam
    // here used to change the surface normal by up to 53 degrees.
    for(const side of [-1,1])for(const y of [top-drop*.32,top-drop*.75,top-drop-.045]){
      let reference;
      for(const offset of [.025,-.015,-.065,-.11]){
        ray.set(new T.Vector3(2*side,y,z+offset),new T.Vector3(-side,0,0));
        const [hit]=ray.intersectObject(body);
        assert.ok(hit,id+' missing rear quarter');
        reference??=hit.face.normal;
        assert.ok(reference.angleTo(hit.face.normal)<Math.PI/180,id+' twisted rear quarter at '+y);
      }
    }
  }
});

test('Swift bonnet clears the front axle and rolls down ahead of the lamps',()=>{
  // Archweb five-door side elevation, 602.8 px between wheel centres.
  const profile=[[-.075,1.004],[0,.984],[.20,.952],[.33,.921],[.505,.853],[.605,.788],[.645,.734]];
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
  for(const id of ['city13','zc31s']){
    const {shell,wheels}=models[id],axle=wheels.find(w=>w.front).z;
    shell.updateMatrixWorld(true);
    for(const [offset,height] of profile){
      ray.ray.origin.set(.005,2,axle+offset);
      const hit=ray.intersectObjects(shell.children,true)[0];
      assert.ok(hit&&Math.abs(hit.point.y-height)<.016,id+' bonnet at '+offset+' m from front axle');
    }
    for(const side of [-1,1]){
      ray.ray.origin.set(side*.765,2,axle+.165);
      const wing=ray.intersectObjects(shell.children,true)[0];
      assert.ok(wing&&Math.abs(wing.point.y-.826)<.016,id+' front wing above the arch');
    }
  }
});

test('Swift front view narrows above the wheel arches and follows the roof corners',()=>{
  // Front and reflected rear outline, scaled separately to 1690 mm.
  // Use the complete shell. Sample above the two projecting door pulls.
  const contour=[[.32,.835],[.53,.84],[.675,.839],[.724,.841],[.785,.828],
    [.835,.828],[.865,.826],[.91,.815],[.969,.79],[1.2,.691],[1.35,.629],[1.44,.582]];
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,0,-1));
  for(const id of ['city13','zc31s']){
    const {shell}=models[id];
    shell.updateMatrixWorld(true);
    for(const side of [-1,1])for(const [y,half] of contour){
      for(const offset of [-.016,.016]){
        ray.ray.origin.set(side*(half+offset),y,3);
        const covered=ray.intersectObjects(shell.children,true).length>0;
        assert.equal(covered,offset<0,id+' outline at '+[side*(half+offset),y]);
      }
    }
  }
});

test('Swift door skins lie flat between the wheel arches on both sides',()=>{
  const ray=new T.Raycaster();
  for(const id of ['city13','zc31s']){
    const {shell,paint}=models[id];
    shell.updateMatrixWorld(true);
    for(const side of [-1,1]){
      const probe=(y,z)=>{
        ray.set(new T.Vector3(side*2,y,z),new T.Vector3(-side,0,0));
        return ray.intersectObject(shell,true)[0];
      };
      // Check each longitudinal plane separately. The stamped rib and
      // the Sport's lower moulding are intentional horizontal folds.
      for(const [lo,hi,x] of [[.33,.53,.823],[.55,.73,.824],[.76,.86,.815]]){
        const normal=probe(lo,0).face.normal;
        for(const y of [lo,hi])for(const z of [-.78,-.36,0,.36,.78]){
          const hit=probe(y,z);
          assert.ok(hit?.object.material===paint,id+' door skin at '+[side,y,z]);
          assert.ok(normal.dot(hit.face.normal)>.99999,id+' crease between arches at '+[side,y,z]);
          assert.ok(Math.abs(side*hit.point.x-x)<.008,id+' door width at '+[side,y,z]);
        }
      }
      assert.equal(probe(.21,0).object.material,id==='zc31s'?shell.children[1].material:paint);
      for(const z of [-1.195,1.195]){
        assert.ok(side*probe(.678,z).point.x>.841,id+' arch lip');
        assert.ok(side*probe(.725,z).point.x<.835,id+' arch to fender');
      }
      for(const [y,z] of [[.916,-.063],[.953,-.9]]){
        const pull=side*probe(y,z).point.x;
        assert.ok(pull>side*probe(y-.03,z).point.x+.009,id+' door handle at '+z);
      }
    }
  }
});

test('Swift backlight corners leave paint above the hooked lens and the bumper continues below it',()=>{
  const ray=new T.Raycaster();
  for(const id of swiftModels){
    const {shell,paint}=models[id],{cabin,mesh:{xyz,frame,glass,tail}}=CAR_SHAPES[id];
    for(const [,,z,,x,y] of cabin){
      // The lower pillar and rear roof contacts follow the exported shell.
      assert.ok(frame.some(i=>Math.hypot(x-xyz[3*i]/1000,y-xyz[3*i+1]/1000,z-xyz[3*i+2]/1000)<1e-5),
        id+' rear cabin corner');
    }
    shell.updateMatrixWorld(true);
    assert.ok(!tail.some(i=>glass.includes(i)),id+' painted margin to the backlight');
    const lenses=shell.children.filter(o=>o.material===player.tail);
    assert.equal(lenses.length,1);
    assert.equal(lenses[0].geometry.attributes.color,undefined);
    const positions=lenses[0].geometry.attributes.position;
    const vertex=i=>new T.Vector3().fromBufferAttribute(positions,i);
    for(const sign of [-1,1]){
      // Adjacent triangles on each of the five planar faces share a normal.
      const normals=[];
      for(let i=0;i<positions.count;i+=3){
        if(sign*positions.getX(i)<0)continue;
        const n=T.Triangle.getNormal(vertex(i),vertex(i+1),vertex(i+2),new T.Vector3());
        if(!normals.some(v=>v.dot(n)>.999999))normals.push(n);
      }
      assert.ok(normals.length>1&&normals.length<=5,id+' diagonal folds on the lens');
      assert.ok(tail.filter(i=>sign*xyz[3*i]>0).length<=14*3,id+' tail lamp triangle budget');
      const hitSide=(depth,height)=>{
        ray.set(new T.Vector3(sign*2,height,-depth),new T.Vector3(-sign,0,0));
        return ray.intersectObject(shell)[0];
      };
      const side=(depth,height)=>hitSide(depth,height)?.object.material;
      const pillar=[[1.12,1.33],[1.18,1.24],[1.08,1.12],[1.16,1.06]].map(([z,h])=>hitSide(z,h));
      assert.ok(pillar.every(p=>p?.object.material===paint&&p.face.normal.dot(pillar[0].face.normal)>.99999),
        id+' single flat C-pillar panel');
      // The upright return is tall at the wheel arch, with paint below the brow.
      assert.ok(side(1.339,1.003)===player.tail,id+' forward tip');
      assert.ok(side(1.395,.932)===paint,id+' quarter panel below the tip');
      assert.ok(side(1.533,1.048)===paint,id+' top of lamp');
      for(const [height,inside,outside] of [[1.30,1.36,1.44],[1.20,1.44,1.52],[1.10,1.52,1.57]]){
        assert.equal(side(inside,height)?.roughness,.19,id+' exposed backlight at '+height);
        assert.equal(side(outside,height),undefined,id+' backlight protrudes at '+height);
      }
      const rear=(x,y)=>{
        ray.set(new T.Vector3(sign*x,y,-3),new T.Vector3(0,0,1));
        return ray.intersectObject(shell.children[0])[0];
      };
      // Measure the painted hatch clear of the wiper, badge and release.
      const depths=[1.03,.93,.76,.65].map(y=>-rear(.2,y).point.z);
      assert.ok(depths[0]<1.615&&depths[0]<depths[1]&&depths[1]<depths[2],id+' hatch rake '+depths);
      assert.ok(Math.abs(depths[2]-depths[3])<.015,id+' upright lower panel');
      const upper=rear(.6,.726),lower=rear(.6,.628);
      assert.ok(lower.point.z<upper.point.z,id+' bumper returns under lens');
      assert.ok(upper.face.normal.dot(lower.face.normal)>.99999,id+' no step under lens');
    }
  }
});

test('Swift keeps the centre stop on the hatch header and the side glass uninterrupted',()=>{
  const ray=new T.Raycaster();
  for(const id of swiftModels){
    const {shell}=models[id];
    shell.updateMatrixWorld(true);
    const hit=(origin,direction)=>{
      ray.set(new T.Vector3(...origin),new T.Vector3(...direction));
      return ray.intersectObject(shell,true)[0].object.material;
    };
    assert.ok(shell.stopLamp);
    for(const x of [-.12,0,.12]){
      assert.equal(hit([x,1.412,-3],[0,0,1]),shell.stopLamp,id+' visible below wing');
      assert.equal(hit([x,1.35,-3],[0,0,1]).roughness,.19,id+' rear glass');
    }
    for(const side of [-1,1]){
      for(const z of [-.75,-.31,0,.28]){
        assert.equal(hit([side*2,1.21,z],[-side,0,0]).roughness,.19,id+' glass at '+z);
      }
    }
    assert.equal(shell.children[0].material.map,null,id+' plain paint');
    assert.equal(shell.userData.headlamps.head.map,null,id+' single colour lamps');
  }
});

test('Swift XS and Sport keep distinct factory bumpers, wheels, exhausts and roof equipment',()=>{
  const ray=new T.Raycaster();
  for(const id of swiftModels){
test('ZC31S factory alloy has a single finish across all painted vertices',()=>{
  const {front,faces:{A:face}}=CAR_SPECS.zc31s.wheels;
  const bead=front.rimIn*.0127;
  const {color}=buildSpokeRim(bead+face.flangeHeight,bead-.01,front.rimWidthIn*.0254,face,face.lugs,false,bead).attributes;
  let painted=0;
  for(let i=0;i<color.count;i++)if(color.getW(i)){
    painted++;
    assert.deepEqual([color.getX(i),color.getY(i),color.getZ(i)],[1,1,1]);
  }
  assert.ok(painted>0);
});

test('ZC31S wide spoke roots rise from the cap and stay joined up to the fork',()=>{
  const {front,faces:{A:face}}=CAR_SPECS.zc31s.wheels;
  const bead=front.rimIn*.0127,r=bead+face.flangeHeight;
  const wheel=new T.Mesh(buildSpokeRim(r,bead-.01,front.rimWidthIn*.0254,face,face.lugs,false,bead));
  const ray=new T.Raycaster();
  for(let i=0;i<5;i++){
    const a=face.phase+2*Math.PI*i/5;
    const surface=(d,offset=0)=>{
      ray.set(new T.Vector3(r*d*Math.cos(a+offset),.2,-r*d*Math.sin(a+offset)),new T.Vector3(0,-1,0));
      return ray.intersectObject(wheel)[0]?.point.y;
    };
    const foot=surface(.18),crest=surface(.37);
    assert.ok(crest-foot>.01&&surface(.31)>foot+.007);
    for(const side of [-1,1])assert.ok(Math.abs(surface(.37,side*.22)-crest)<.002);
    assert.equal(surface(.43),undefined);
  }
});

test('Swift factory wheel nuts sit below the lip with the floor visible beside each hex',()=>{
  const ray=new T.Raycaster();
  for(const id of swiftModels){
    const {front,faces:{A:face}}=CAR_SPECS[id].wheels;
    const bead=front.rimIn*.0127,r=bead+face.flangeHeight;
    const wheel=new T.Mesh(buildSpokeRim(r,bead-.01,front.rimWidthIn*.0254,face,face.lugs,false,bead));
    for(let i=0;i<face.lugs;i++){
      const a=face.phase+2*Math.PI*(i+face.lugPhase)/face.lugs;
      const surface=offset=>{
        const d=face.pcd/2+offset;
        ray.set(new T.Vector3(d*Math.cos(a),.2,-d*Math.sin(a)),new T.Vector3(0,-1,0));
        return ray.intersectObject(wheel)[0].point.y;
      };
      const lip=surface(.0171),nut=surface(.001),floor=surface(.0115);
      assert.ok(lip-nut>.008&&nut-floor>.005,id+' recessed nut '+i);
    }
  }
});

    const sport=id==='zc31s',spec=CAR_SPECS[id];
    const {headCenter,frontIndicator,rearIndicator}=CAR_SHAPES[id];
    const {shell,factoryWing,paint}=models[id];
    shell.updateMatrixWorld(true);
    assert.deepEqual(spec.axleTracks,sport?[1.46,1.47]:[1.47,1.48]);

    const {front,rear,faces:{A:stock}}=spec.wheels;
    for(const axle of [front,rear]){
      assert.deepEqual([axle.rimIn,axle.rimWidthIn],sport?[16,6]:[15,5.5]);
    }
    assert.deepEqual([stock.lugs,stock.pcd,stock.lugPhase],sport?[5,.1143,.5]:[4,.1,0]);
    assert.deepEqual([stock.count,!!stock.paired,stock.emblem],[5,sport,'S']);
    if(sport){
      assert.ok(stock.joinedRoot&&stock.sections.slice(0,2).every(([,offset,half])=>offset===half),
        'each pair shares one root before it splits');
      assert.ok(stock.intermediate[0][2]>stock.intermediate.at(-1)[2]*1.8&&
        stock.intermediate.at(-1)[2]<stock.sections.at(-1)[2],'bolt pads taper into the narrow spokes');
    }else{
      const widths=stock.sections.map(row=>row[2]);
      assert.ok(widths[0]>widths[3]&&widths.at(-1)>widths[3],'five blades flare at both ends');
    }
    assert.equal(!!factoryWing,sport);
    if(sport){
      assert.equal(factoryWing.material,paint);
      ray.set(new T.Vector3(.20,2,-1.38),new T.Vector3(0,-1,0));
      const hits=ray.intersectObject(shell);
      assert.equal(hits[0].object,factoryWing);
      assert.ok(hits.some(h=>h.object.material.roughness===.19),'complete backlight below spoiler');
    }
    assert.ok(nativeExhausts.has(id));
    assert.deepEqual(exhaustLayouts[id].map(t=>t.x),sport?[-422,422]:[-350]);
    for(const side of [-1,1]){
      const end=(x,y,dir=1)=>{
        ray.set(new T.Vector3(x*side,y,dir*3),new T.Vector3(0,0,-dir));
        return ray.intersectObject(shell)[0];
      };
      for(const [signal,dir] of [[headCenter,1],[frontIndicator,1],[rearIndicator,-1]]){
        const [x,y,z]=signal,hit=end(x,y,dir);
        assert.equal(hit.object.material,dir===1?shell.userData.headlamps.head:player.tail);
        assert.ok(Math.abs(hit.point.z-z)<.001,id+' signal on lens');
      }
      const intake=end(.24,.35).object.material;
      assert.equal(intake.color.getHex(),0x0b1016);
      assert.equal(end(.195,.24).object.material,sport?intake:paint,id+' lower opening');
      assert.equal(end(.245,.425).object.material,sport?intake:paint,id+' upper opening');
      assert.equal(end(.597,.333).object.name,'Fog lamps');
      assert.equal(end(.195,.24,-1).object.material,sport?intake:paint,id+' rear valance');
    }
  }
});

test('Swift front silhouette has a broad base and a distinct top edge with painted outer margins',()=>{
  const ray=new T.Raycaster();
  for(const id of ['city13','zc31s']){
    const {shell,paint}=models[id],head=shell.userData.headlamps.head;
    shell.updateMatrixWorld(true);
    for(const side of [-1,1]){
      const visible=(x,y)=>{
        ray.set(new T.Vector3(side*x,y,3),new T.Vector3(0,0,-1));
        return ray.intersectObjects(shell.children,true)[0]?.object.material;
      };
      for(const [x,y] of [[.49,.59],[.685,.615],[.581,.787],[.69,.787]]){
        assert.ok(visible(x,y)===head,id+' front corner '+[side*x,y]);
      }
      assert.ok(visible(.685,.58)===paint&&visible(.49,.55)===paint,id+' painted lower margin');
      assert.ok(visible(.763,.665)===paint,id+' outer fender');
      assert.ok(visible(.448,.62)===paint,id+' grille margin');
    }
  }
});

test('Swift side profiles show the swept headlight and the hooked tail lamp on both fenders',()=>{
  const ray=new T.Raycaster();
  for(const id of ['city13','zc31s']){
    const {shell}=models[id];
    shell.updateMatrixWorld(true);
    // Sample the visible surfaces from the side, including the painted area
    // below the return. A flat, rear-facing lens can pass the end-view test.
    for(const side of [-1,1]){
      const visible=(z,y)=>{
        ray.set(new T.Vector3(side*2,y,z),new T.Vector3(-side,0,0));
        return ray.intersectObjects(shell.children,true)[0]?.object.material;
      };
      const head=shell.userData.headlamps.head;
      assert.ok(visible(1.56,.798)===head,id+' headlight over the front arch');
      assert.ok(visible(1.69,.725)===head,id+' headlight corner');
      assert.ok(visible(-1.38,.947)===player.tail,id+' tail lamp above the rear arch');
      assert.ok(visible(-1.585,.783)===player.tail,id+' vertical tail lamp');
      assert.ok(visible(-1.38,.808)===models[id].paint,id+' exposed quarter panel');
    }
  }
});

test('UZS186 bonnet has a broad centre and the folds widen towards the windscreen',()=>{
  const {xyz,paint}=CAR_SHAPES.majesta04.mesh;
  const at=i=>new T.Vector3().fromArray(xyz,3*i);
  for(const side of [-1,1]){
    const section=z=>[...new Set(paint)].map(at)
      .filter(p=>Math.abs(p.z-z)<1&&p.y>800&&side*p.x>400&&side*p.x<600);
    const ribs=[2001,1832,1400,1005].map(z=>{
      const points=section(z);
      assert.equal(points.length,1,'inner fold at '+z);
      return points[0];
    });
    for(let i=1;i<ribs.length;i++)assert.ok(side*(ribs[i].x-ribs[i-1].x)>0);
    const centre=new T.Plane().setFromCoplanarPoints(ribs[1],ribs[3],new T.Vector3(0,1012,1045));
    assert.ok(Math.abs(centre.distanceToPoint(ribs[2]))<.01);
    const bevel=new T.Plane().setFromCoplanarPoints(ribs[0],ribs[1],new T.Vector3(side*757,840,1831.92));
    const joint=[...new Set(paint)].map(at).find(p=>p.x===side*620&&p.z>1800&&p.y>800);
    assert.ok(joint&&Math.abs(bevel.distanceToPoint(joint))<.01,'no diagonal fold over the lamp');
  }
});

test('UZS186 bonnet meets the lens crown and the door crease levels off before the tail',()=>{
  const {xyz,paint,head}=CAR_SHAPES.majesta04.mesh;
  const edges=new Set();
  for(let i=0;i<paint.length;i+=3){
    for(let j=0;j<3;j++)edges.add(paint[i+j]+','+paint[i+(j+1)%3]);
  }
  for(const side of [-1,1]){
    const point=(z,y)=>paint.find(i=>side*xyz[3*i]>700&&Math.abs(xyz[3*i+2]-z)<3&&Math.abs(xyz[3*i+1]-y)<2);
    const crown=point(1832,840);
    assert.ok(head.includes(crown));
    assert.equal(xyz[3*crown+1],Math.max(...head.map(i=>xyz[3*i+1])));
    for(const chain of [[crown,point(1400,922),point(910,967)],
                        [point(1290,774),point(-59,844),point(-1655,888),point(-2167,896)]]){
      for(let i=1;i<chain.length;i++){
        const a=chain[i-1],b=chain[i];
        assert.ok(edges.has(a+','+b)&&edges.has(b+','+a),'shared panel edge '+a+' to '+b);
      }
    }
  }
});

test('G07 twin silver rails taper into the roof at both ends',()=>{
  const {shell,roof}=models.x7g07;
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  const above=(x,z)=>{
    ray.set(new T.Vector3(x,2,z),new T.Vector3(0,-1,0));
    return ray.intersectObject(shell)[0];
  };
  for(const side of [-1,1]){
    for(const [x,z,h] of [[.563,.05,1.746],[.55,-.45,1.86],[.54,-1,1.853],[.525,-1.71,1.845],[.515,-1.94,1.777]]){
      const rail=above(side*x,z);
      assert.equal(rail.object.name,'Silver surrounds');
      assert.ok(Math.abs(rail.point.y-h)<.01,'G07 rail height at '+z);
    }
    assert.equal(above(side*.45,-1).object.material,roof);
  }
});

test('G07 roof, bumper, bonnet, quarter panels and tailpipes follow front and side elevations',()=>{
  const {shell,paint}=models.x7g07;
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  const hit=(origin,direction)=>{
    ray.set(new T.Vector3(...origin),new T.Vector3(...direction));
    return ray.intersectObject(shell)[0];
  };
  // side.png at x = 95, 160, 210, 310, 410 and 470 px.
  for(const [z,y] of [[2254,1076],[2074,1129],[1935,1159],[1657,1192],[1379,1220],[1212,1237]]){
    const hood=hit([.012,2,z/1000],[0,-1,0]);
    assert.ok(Math.abs(hood.point.y*1000-y)<19,'G07 bonnet at '+z);
  }
  for(const side of [-1,1]){
    // front.png, centre x=424, ground y=693, 359 px/m. The apron
    // stays painted below the intakes and the roof tapers above the glass.
    const front=(x,y)=>hit([side*x,y,3],[0,0,-1]);
    for(const x of [.05,.4,.8]){
      const apron=front(x,.34);
      assert.equal(apron.object.material,paint);
      assert.ok(apron.point.z>2.19,'G07 lower front bumper '+x);
    }
    assert.ok(front(.54,1.75),'G07 roof shoulder');
    assert.ok(!front(.61,1.75),'G07 roof corner too wide');
    assert.equal(front(.73,1.3).object.material.roughness,.19);
    assert.notEqual(front(.81,1.3)?.object.material.roughness,.19);
    const lateral=(h,z)=>hit([2*side,h,-z],[-side,0,0]);
    // Reflections should turn only at the rising belt and panel seams.
    const samePlane=(name,points)=>{
      const [first,...rest]=points.map(([y,z])=>lateral(y,z));
      for(const hit of rest){
        assert.equal(hit.object.material,first.object.material,name);
        assert.ok(first.face.normal.dot(hit.face.normal)>.99999,name+' diagonal crease');
        assert.ok(Math.abs(hit.point.clone().sub(first.point).dot(first.face.normal))<.0001,
          name+' panel step');
      }
    };
    samePlane('G07 front wing',[[.87,-1.89],[.89,-1.77],[.94,-1.71],[.98,-1.76]]);
    samePlane('G07 shoulder',[[1,-1.46],[1.05,-1.19],[1.01,-.68],[1.11,0],[1.07,.89],[1.1,1.4]]);
    samePlane('G07 D pillar',[[1.37,2.02],[1.47,2.07],[1.57,1.99],[1.41,2.22]]);
    samePlane('G07 tail wrap',[[1.12,2.26],[1.16,2.3],[1.1,2.36],[1.17,2.41]]);
    const forward=lateral(1.09,1.55).face.normal;
    const aft=lateral(1.09,1.96).face.normal;
    assert.ok(forward.angleTo(aft)<.105,'G07 shoulder turns less than six degrees');
    for(const z of [1.36,1.53,1.78,1.91,2.04,2.14]){
      for(const h of [1.045,1.095,1.125]){
        const panel=lateral(h,z);
        assert.equal(panel.object.material,paint);
        const normal=z<1.7?forward:aft;
        assert.ok(normal.dot(panel.face.normal)>.99999,'G07 shoulder crease at '+[side,h,z]);
      }
    }
    // At the rear wheel the glass sill is about 1260 mm above ground.
    assert.equal(lateral(1.235,1.5525).object.material,paint);
    assert.equal(lateral(1.29,1.5525).object.material.roughness,.19);
    const pipe=hit([side*.69,.472,-3],[0,0,1]);
    assert.ok(pipe.point.z < -2.48 && pipe.point.z > -2.54);
    assert.equal(lateral(.472,2.59).object,pipe.object);
    assert.notEqual(lateral(.55,2.59).object,pipe.object);
    for(const [y,z] of [[.43,2.55],[.51,2.64]]){
      assert.equal(lateral(y,z).object.material.color.getHex(),0x939ea5,'G07 exhaust rim '+[side,y,z]);
    }
  }
});

test('SQ7 plate pad is recessed into the painted tailgate with a clear upper lip',()=>{
  const {shell,paint}=models.sq7;
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  const sample=(x,y)=>{
    ray.set(new T.Vector3(x,y,-3),new T.Vector3(0,0,1));
    return ray.intersectObject(shell)[0];
  };
  for(const side of [-1,1]){
    const pad=sample(side*.25,.87);
    assert.equal(pad.object,shell.children[1]);
    assert.ok(Math.abs(pad.point.z-sample(side*.01,.87).point.z)<1e-5);
    assert.equal(sample(side*.275,.87).object.material,paint);
    for(const [x,y] of [[.38,.87],[.12,.97],[.12,.75]]){
      const lip=sample(side*x,y);
      assert.equal(lip.object.material,paint);
      assert.ok(pad.point.z-lip.point.z>.015,'SQ7 plate surround '+[side,x,y]);
    }
  }
});

test('SQ7 doors stay flat into the rear quarter and the lamp return has no diagonal crease',()=>{
  const {shell}=models.sq7;
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  for(const side of [-1,1]){
    const panel=(y,z)=>{
      ray.set(new T.Vector3(2*side,y,z),new T.Vector3(-side,0,0));
      return ray.intersectObject(shell.children[0])[0];
    };
    for(const z of [-.94,0,.94])for(const y of [.42,.67,.98]){
      mm(panel(y,z).point.x*side,960,'SQ7 door plane');
    }
    for(const z of [-1.26,-1.5,-1.83])mm(panel(.97,z).point.x*side,960,'SQ7 above arch');
    // Probe opposite corners of each flat return between the bumper and lamp.
    for(const [bottom,top,near,far] of [[.5,.7,-2.04,-2.18],[.77,.92,-2.04,-2.18],[.98,1.045,-1.94,-2.07]]){
      const n=panel(bottom,near).face.normal;
      for(const y of [bottom,top])for(const z of [near,far]){
        assert.ok(n.dot(panel(y,z).face.normal)>.99999,'SQ7 quarter '+[side,y,z]);
      }
    }
  }
});

test('SQ7 lens tips sweep along the fenders and the grille has no crossbars',()=>{
  const {shell}=models.sq7,shape=CAR_SHAPES.sq7;
  const {head}=shell.userData.headlamps;
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  const cast=(origin,direction)=>{
    ray.set(new T.Vector3(...origin),new T.Vector3(...direction));
    return ray.intersectObject(shell)[0];
  };
  const front=(x,y)=>cast([x,y,3],[0,0,-1]);
  const grille=front(0,.6).object.material;
  const triangles=shell.children.reduce((n,m)=>n+m.geometry.attributes.position.count/3,0);
  assert.ok(triangles===868,'SQ7 body budget '+triangles);
  // Single shallow rake across the full opening, on both sides of the centreline.
  for(const side of [-1,1]){
    for(const y of [.48,.77,.9]){
      const z=front(0,y).point.z;
      assert.ok(Math.abs(z-(2.461-.11*(y-.452)))<.001);
      assert.ok(Math.abs(front(side*.36,y).point.z-z)<.001);
    }
    assert.equal(front(side*.505,.78).object.name,'Silver surrounds');
    assert.equal(front(side*.23,.925).object.name,'Silver surrounds');
    // The outer intake wraps back sharply after the fold visible in the
    // low and turning photographs. Both halves remain planar.
    const vent=x=>front(side*x,.50);
    mm(vent(.824).point.z,2297.14,'SQ7 intake shoulder');
    assert.ok(vent(.824).point.z-vent(.865).point.z>.10);
    for(const [x1,x2] of [[.56,.79],[.835,.865]]){
      assert.ok(vent(x1).face.normal.dot(vent(x2).face.normal)>.99999);
    }
    for(const x of [.53,.84]){
      assert.equal(front(side*x,.49).object.material,grille);
      assert.equal(front(side*x,.68).object.material,models.sq7.paint);
    }
    for(const y of [.52,.61,.695,.78,.86]){
      assert.equal(cast([side*.23,y,3],[0,0,-1]).object.material,grille);
    }
    for(const [anchor,lens,sign] of [[shape.headCenter,head,1],[shape.frontIndicator,head,1],
                                    [shape.rearIndicator,player.tail,-1]]){
      const [x,y,z]=anchor,hit=cast([side*x,y,3*sign],[0,0,-sign]);
      assert.equal(hit.object.material,lens);
      assert.ok(Math.abs(hit.point.z-z)<.0001);
    }
    // Side drawing, axle midpoint u=471 px at 542 px per 2.996 m.
    // Sample either side of the sloped edge at the top and bottom.
    for(const [lens,y,u,sign] of [[head,.85,110,1],[head,.95,125,1],
                                 [player.tail,.98,871,-1],[player.tail,1.09,859,-1]]){
      for(const offset of [-4,4]){
        const z=(471-u-sign*offset)*2.996/542;
        const hit=cast([side*2,y,z],[-side,0,0]);
        assert.equal(hit.object.material===lens,offset<0,'SQ7 side '+[side,y,u,offset]);
      }
    }
  }
});

test('987 bumper skins exclude the plate and spoiler and the bonnet follows both drawings',()=>{
  const {shell,factoryWing}=models.cayman987;
  assert.ok(!factoryWing);
  shell.updateMatrixWorld(true);
  // Project the painted centre section onto the side drawing, u increasing aft.
  const ray=new T.Raycaster();
  for(const [sign,y,u] of [[1,.493,10],[1,.580,18],[1,.625,28],
                          [-1,.627,553],[-1,.720,542],[-1,.767,533]]){
    ray.set(new T.Vector3(.01,y,3*sign),new T.Vector3(0,0,-sign));
    const [hit]=ray.intersectObject(shell.children[0]);
    const pixel=286.5-hit.point.z*302/2.415;
    assert.ok(Math.abs(pixel-u)<2,'987 profile '+[y,pixel,u]);
  }
  // Side profile samples from Outlines and Porsche's rescue sheet, in mm.
  for(const [z,outline,factory] of [[2.10,616,610],[2.0,656,654],[1.95,680,671],[1.90,696,688]]){
    ray.set(new T.Vector3(0,2,z),new T.Vector3(0,-1,0));
    const y=ray.intersectObject(shell.children[0])[0].point.y*1000;
    assert.ok(Math.abs(y-outline)<12&&Math.abs(y-factory)<12,'987 bonnet height '+[z,y]);
  }
  // The two bumper corners and centre must share one horizontal edge.
  const {paint,xyz}=CAR_SHAPES.cayman987.mesh;
  const lip=[...new Set(paint)].map(i=>xyz.slice(3*i,3*i+3))
    .filter(([x,y,z])=>Math.abs(x)<=437&&z<-2100&&y>500);
  assert.equal(lip.length,3);
  assert.ok(lip.every(([,y])=>y===lip[0][1]));
});

test('987 front bumper has a flat centre and each rear corner meets the arch on one plane',()=>{
  const {shell,paint}=models.cayman987;
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  for(const side of [-1,1]){
    for(const y of [.44,.55,.59]){
      const depths=[0,.10,.20].map(x=>{
        ray.set(new T.Vector3(side*x,y,3),new T.Vector3(0,0,-1));
        return ray.intersectObject(shell.children[0])[0].point.z;
      });
      assert.ok(Math.max(...depths)-Math.min(...depths)<.00001);
    }
    const normals=[[.30,-1.66],[.44,-1.63],[.55,-1.62],[.60,-1.65]].map(([y,z])=>{
      ray.set(new T.Vector3(side*2,y,z),new T.Vector3(-side,0,0));
      const hit=ray.intersectObject(shell)[0];
      assert.equal(hit.object.material,paint);
      return hit.face.normal;
    });
    assert.ok(normals.every(n=>n.dot(normals[0])>.99999));
  }
});

test('987 front lenses match all three elevations and share the bumper return plane',()=>{
  const {shell,paint}=models.cayman987;
  shell.updateMatrixWorld(true);
  const {head}=shell.userData.headlamps;
  const lens=shell.children.find(m=>m.material===head);
  const positions=lens.geometry.attributes.position,ray=new T.Raycaster();
  for(const side of [-1,1]){
    const bounds=new T.Box3();
    for(let i=0;i<positions.count;i++){
      const p=new T.Vector3().fromBufferAttribute(positions,i).applyMatrix4(lens.matrixWorld);
      if(p.x*side>0)bounds.expandByPoint(p);
    }
    // Local crop coordinates from the 987.1 drawings. Mirror onto the positive side.
    const {min,max}=bounds;
    const near=side>0?min.x:-max.x,far=side>0?max.x:-min.x;
    const pixel=(value,target)=>assert.ok(Math.abs(value-target)<3,[value,target].join(' vs '));
    pixel(130.5+near*224/1.801,188);
    pixel(130.5+far*224/1.801,226);
    pixel(174-max.y*224/1.801,74);
    pixel(174-min.y*224/1.801,100);
    pixel(286.5-max.z*302/2.415,48);
    pixel(286.5-min.z*302/2.415,87);
    pixel(128+near*547/4.372,187);
    pixel(128+far*547/4.372,224);
    const sample=(x,y)=>{
      ray.set(new T.Vector3(side*x,y,3),new T.Vector3(0,0,-1));
      return ray.intersectObject(shell)[0];
    };
    const base=sample(.62,.69);
    for(const [x,y,z] of [CAR_SHAPES.cayman987.headCenter,CAR_SHAPES.cayman987.frontIndicator]){
      const hit=sample(x,y);
      assert.equal(hit.object.material,head);
      assert.ok(Math.abs(hit.point.z-z)<.0001);
    }
    // The low point stays illuminated, with painted metal under the rising edge.
    for(const [x,y,mat] of [[.51,.65,head],[.70,.75,head],[.746,.625,paint],
                           [.57,.600,head],[.63,.599,paint],[.63,.608,head]]){
      const hit=sample(x,y);
      assert.equal(hit.object.material,mat);
      assert.ok(hit.face.normal.dot(base.face.normal)>.99999);
    }
  }
});

test('987 front fenders carry three flat panels from the lamps to the wheel arches',()=>{
  const {shell,paint}=models.cayman987;
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  for(const side of [-1,1]){
    const normal=(x,z)=>{
      ray.set(new T.Vector3(side*x,2,z),new T.Vector3(0,-1,0));
      const hit=ray.intersectObject(shell)[0];
      assert.equal(hit.object.material,paint);
      return hit.face.normal;
    };
    // Sample opposite sides of each panel's triangulation diagonal.
    const panels=[[.59,1.52,.633,1.30],[.683,1.53,.72,1.29],[.735,1.525,.783,1.29]];
    const slopes=panels.map(([x,z,u,v])=>{
      const n=normal(x,z);
      assert.ok(n.dot(normal(u,v))>.99999);
      return side*n.x;
    });
    assert.ok(slopes[0]<-.2&&Math.abs(slopes[1])<.05&&slopes[2]>.4);
  }
});

test('987 bonnet slopes down to each crease before rising to the fender',()=>{
  const {shell,paint}=models.cayman987;
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  for(const side of [-1,1]){
    const sample=x=>{
      ray.set(new T.Vector3(side*x,2,1.26),new T.Vector3(0,-1,0));
      const hit=ray.intersectObject(shell)[0];
      assert.equal(hit.object.material,paint);
      return hit;
    };
    const edge=sample(.525);
    assert.ok(sample(0).point.y-edge.point.y>.02);
    assert.ok(sample(.72).point.y-edge.point.y>.055);
    assert.ok(sample(.20).face.normal.dot(edge.face.normal)>.99999);
  }
});

test('987 bonnet creases reach the screen corners without a painted outline',()=>{
  const {xyz,accent,glass,head,paint}=CAR_SHAPES.cayman987.mesh;
  const vertices=group=>[...new Set(group)].map(i=>xyz.slice(3*i,3*i+3));
  const skin=vertices(paint),screen=vertices(glass);
  assert.ok(vertices(accent).every(([,,z])=>z<0),'no trim on the bonnet');
  for(const side of [-1,1]){
    const edge=[[237,2100],[383,1897],[538,1260],[676,745]].map(([width,at])=>
      skin.find(([x,,z])=>Math.abs(side*x-width)<2&&Math.abs(z-at)<2));
    assert.ok(edge.every(Boolean));
    const [x,y,z]=edge.at(-1);
    assert.ok(screen.some(([a,b,c])=>a===x&&b===y&&c===z));
    // Plan view, positive half mirrored. Sample the shut line in the original crop.
    for(const [u,v] of [[48,177],[92,188],[130,198],[176,210]]){
      const at=(286.5-u)*4372/547;
      const i=edge.findIndex(p=>p[2]<=at);
      assert.ok(i>0);
      const [a,,b]=edge[i-1],[c,,d]=edge[i];
      const width=side*(a+(c-a)*(at-b)/(d-b));
      assert.ok(Math.abs(128+width*547/4372-v)<4,'bonnet at '+u);
    }
    for(const [lx,,lz] of vertices(head).filter(p=>p[0]*side>0)){
      const i=edge.findIndex(p=>p[2]<=lz);
      assert.ok(i>0);
      const [a,,b]=edge[i-1],[c,,d]=edge[i];
      assert.ok(side*(lx-a-(c-a)*(lz-b)/(d-b))>50,'lens touches bonnet');
    }
  }
});

test('987 arch crowns straddle the axles and taper towards the bumpers',()=>{
  const {xyz,paint,trim}=CAR_SHAPES.cayman987.mesh;
  const liner=new Set(trim);
  const edge=[...new Set(paint)].filter(i=>liner.has(i)).map(i=>xyz.slice(3*i,3*i+3));
  const axle=CAR_SPECS.cayman987.wheelbase*500;
  for(const side of [-1,1])for(const end of [-1,1]){
    const lip=edge.filter(([x,y,z])=>x*side>800&&y>300&&Math.abs(z*end-axle)<400)
      .map(([x,y,z])=>[x*side,y,z*end-axle]).sort((a,b)=>a[2]-b[2]);
    const top=Math.max(...lip.map(([,y])=>y));
    const crown=lip.filter(([,y])=>y===top);
    assert.equal(crown.length,2,'short level crown instead of a pointed arch');
    assert.ok(crown[0][2]<0&&crown[1][2]>0&&crown[1][2]-crown[0][2]<200);
    const peak=lip.indexOf(crown[1]);
    for(let i=1;i<lip.length;i++){
      const [x,y]=lip[i],[prevX,prevY]=lip[i-1];
      assert.ok(i<=peak?x>=prevX&&y>=prevY:x<=prevX&&y<=prevY,'fold in arch lip at '+lip[i]);
    }
  }
});

test('987 doors, pillars and fenders have no diagonal folds',()=>{
  const {shell,paint}=models.cayman987;
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  for(const side of [-1,1]){
    const normal=([y,z])=>{
      ray.set(new T.Vector3(side*2,y,z),new T.Vector3(-side,0,0));
      const hit=ray.intersectObject(shell)[0];
      assert.equal(hit.object.material,paint);
      return hit.face.normal;
    };
    for(const panel of [
      [[.35,-.56],[.65,.52],[.35,.51],[.66,-.39]],
      [[.78,-.54],[.84,.51],[.78,.52],[.85,-.52]],
      [[.40,.76],[.54,.78],[.64,.87]],
      [[.40,-.78],[.54,-.79],[.64,-.86]],
      [[.93,-.73],[.945,-.89],[.92,-1.02],[.925,-1.15]],
      // Follow the shoulder, then both sides of the bumper joint.
      // A diagonal across the wing must not catch light beside the lens.
      [[.76,.85],[.75,1.09],[.76,1.18]],
      [[.63,1.72],[.72,1.57],[.68,1.45],[.735,1.315]],
      [[.385,1.689],[.50,1.695],[.55,1.65],[.59,1.57]],
      [[.84,-.90],[.79,-1.13],[.84,-1.24]],
      [[.76,-1.39],[.73,-1.52],[.70,-1.587],[.71,-1.35]],
      [[.48,-1.65],[.60,-1.55],[.64,-1.565]]
    ]){
      const [first,...rest]=panel.map(normal);
      assert.ok(rest.every(n=>n.dot(first)>.99999),'fold at '+panel);
    }
  }
});

test('987 hatch return stays planar from the lower glass edge to the lamp',()=>{
  const {xyz,paint,tail}=CAR_SHAPES.cayman987.mesh;
  for(const side of [-1,1]){
    const points=indices=>[...new Set(indices)].map(i=>xyz.slice(3*i,3*i+3))
      .filter(([x])=>side*x>0).map(([x,y,z])=>new T.Vector3(side*x,y,z));
    const lens=points(tail),skin=points(paint);
    const brow=[529,612,700,771,824].map(x=>Math.max(...lens.filter(v=>v.x===x).map(v=>v.y)));
    assert.ok(brow.every(Number.isFinite));
    assert.ok(brow[0]<brow[1]&&brow[1]<brow[2]&&brow[2]>brow[3]&&brow[3]>brow[4]);
    const plane=new T.Plane().setFromCoplanarPoints(...[393,530,437].map(x=>
      skin.find(v=>v.x===x&&v.z < -1300&&v.y>=767)));
    assert.ok(Math.abs(plane.distanceToPoint(lens.find(v=>v.x===529)))<.002);
  }
});

test('987 rear lenses follow the side and plan drawings and meet the bumper flush',()=>{
  const {shell,paint}=models.cayman987;
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  for(const side of [-1,1]){
    const sample=(x,y)=>{
      ray.set(new T.Vector3(side*x,y,-3),new T.Vector3(0,0,1));
      return ray.intersectObject(shell)[0];
    };
    // The paint below the 686 mm lens tapers to zero at the outer corner.
    // At 800 mm across, the bumper starts at 678 mm.
    for(const x of [.55,.65,.73,.80]){
      const lens=sample(x,.697),below=sample(x,x===.80 ? .682 : .675);
      assert.equal(lens.object.material,player.tail);
      assert.equal(below.object.material,paint);
      assert.ok(lens.face.normal.dot(below.face.normal)>.99999);
    }
    const [x,y,z]=CAR_SHAPES.cayman987.rearIndicator;
    const hit=sample(x,y);
    assert.equal(hit.object.material,player.tail);
    assert.ok(Math.abs(hit.point.z-z)<.0001);
    // Outer bottom corner is near u=497 in side.png, u=498 in top.png.
    const corner=sample(.823,.687).point;
    assert.ok(Math.abs(286.5-corner.z*302/2.415-497)<3);
    assert.ok(Math.abs(286.5-corner.z*547/4.372-498)<3);
    assert.ok(Math.abs(128+Math.abs(corner.x)*547/4.372-231)<2);
  }
});

test('GRS184 wheel arch edges climb continuously from both ends of the sill',()=>{
  const {xyz,paint,trim}=CAR_SHAPES.grs184.mesh;
  const liner=new Set(trim);
  const border=[...new Set(paint)].filter(i=>liner.has(i));
  for(const side of [-1,1])for(const end of [-1,1]){
    const lip=border.map(i=>xyz.slice(i*3,i*3+3))
      .filter(([x,y,z])=>side*x>800&&end*z>=1000&&end*z<=1425)
      .sort((a,b)=>end*(a[2]-b[2])||a[1]-b[1]);
    assert.ok(lip.length>=5);
    for(let i=1;i<lip.length;i++)assert.ok(lip[i][1]>=lip[i-1][1],'notch at '+lip[i]);
  }
});

test('GRS184 has 18-inch wheels, a black grille and lamp anchors on the new lenses',()=>{
  const {shell,paint}=models.grs184,sp=CAR_SPECS.grs184;
  assert.equal(sp.cyl,6);
  assert.deepEqual(sp.axleTracks,[1.525,1.525]);
  for(const axle of [0,1]){
    const wheel=factoryWheel(sp,axle);
    assert.equal(wheel.size,'225/45 R18');
    assert.equal(wheel.j,8);
  }
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  const see=(x,y,sign)=>{
    ray.set(new T.Vector3(x,y,3*sign),new T.Vector3(0,0,-sign));
    return ray.intersectObject(shell)[0];
  };
  const {center,head}=shell.userData.headlamps;
  const rear=new T.Vector3(...CAR_SHAPES.grs184.rearIndicator);
  for(const side of [-1,1]){
    // The lower ducts stop before the clear corner fog lamps.
    const grille=see(0,.7,1).object.material;
    for(const x of [0,.38,.60])assert.equal(see(side*x,.33,1).object.material,grille);
    for(const x of [.46,.69])assert.equal(see(side*x,.33,1).object.material,paint);
    assert.equal(see(side*.77,.33,1).object.material.color.getHex(),0xedf1f5);
    ray.set(new T.Vector3(side*2,.52,0),new T.Vector3(-side,0,0));
    assert.equal(ray.intersectObject(shell)[0].object.material,paint);
    // Side elevation, axle midpoint at u=250.5 px, 305 px per 2.85 m.
    // Bracket the leading edge within ~2 drawing pixels on both quarters.
    for(const [height,depth] of [[.69,2.26],[.76,2.32],[.82,2.37],[.88,2.40]]){
      for(const offset of [-.018,.018]){
        ray.set(new T.Vector3(side*2,height,-depth-offset),new T.Vector3(-side,0,0));
        const hit=ray.intersectObject(shell)[0];
        assert.equal(hit.object.material,offset>0?player.tail:paint,'GRS184 side lamp '+[side,height,offset]);
      }
    }
    // The exhaust recesses meet the lower lip, below the main bumper.
    for(const x of [.58,.64,.70])assert.equal(see(side*x,.25,-1).object.material,grille);
    for(const [x,y] of [[.52,.25],[.64,.35],[.76,.25]])assert.equal(see(side*x,y,-1).object.material,paint);
    // Sample both sides of the shallow lamp brows and the boot cut.
    for(const [x,low,high,sign,mat] of [
      [.55,.57,.70,1,head],[.76,.59,.76,1,head],
      [.48,.673,.808,-1,player.tail],[.70,.673,.913,-1,player.tail],[.79,.68,.91,-1,player.tail]
    ]){
      for(const y of [low+.01,high-.01])assert.equal(see(side*x,y,sign).object.material,mat);
      for(const y of [low-.025,high+.025])assert.notEqual(see(side*x,y,sign).object.material,mat);
    }
    for(const x of [0,.385])assert.equal(see(side*x,.7,1).object.material.color.getHex(),0x0b1016);
    for(const [p,sign,mat] of [[center,1,head],[rear,-1,player.tail]]){
      const hit=see(side*p.x,p.y,sign);
      assert.equal(hit.object.material,mat);
      mm((p.z-hit.point.z)*sign,2,'GRS184 lamp offset');
    }
  }
});

test('UZS186 has a plain grille, raised outer lamp crowns, paired outlets and 17-inch wheels',()=>{
  const {shell,paint}=models.majesta04,sp=CAR_SPECS.majesta04;
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  const see=(x,y,sign)=>{
    ray.set(new T.Vector3(x,y,3*sign),new T.Vector3(0,0,-sign));
    return ray.intersectObject(shell)[0];
  };
  assert.deepEqual(sp.axleTracks,[1.535,1.535]);
  for(const axle of [0,1]){
    const wheel=factoryWheel(sp,axle);
    assert.equal(wheel.size,'215/55 R17');
    assert.equal(wheel.j,7);
  }
  assert.equal(game.simulation.rimDesigns[game.simulation.wheelFace(sp,0)].count,14);
  const {center,head}=shell.userData.headlamps;
  const rear=new T.Vector3(...CAR_SHAPES.majesta04.rearIndicator);
  for(const side of [-1,1]){
    const grille=see(0,.651,1).object.material;
    assert.equal(grille.color.getHex(),0x0b1016);
    for(const y of [.583,.625,.667,.709]){
      for(const x of [0,.205,.245])assert.equal(see(side*x,y,1).object.material,grille);
    }
    for(const [p,sign,mat] of [[center,1,head],[rear,-1,player.tail]]){
      const hit=see(side*p.x,p.y,sign);
      assert.equal(hit.object.material,mat);
      mm((p.z-hit.point.z)*sign,2,'UZS186 lamp offset');
    }
    // The clear cover wraps around the high outside projector. The inner
    // edge of the eyebrow drops before reaching the top of the grille.
    for(const [x,y] of [[.49,.63],[.56,.73],[.751,.833],[.815,.648],[.818,.759]]){
      assert.equal(see(side*x,y,1).object.material,head);
    }
    for(const [x,y] of [[.49,.725],[.65,.808],[.819,.62],[.839,.719]]){
      assert.equal(see(side*x,y,1).object.material,paint);
    }
    // Watabe car15.pdf, page 1. The entire rear lens is above the bumper.
    for(const [x,y] of [[.485,.705],[.55,.809],[.678,.944],[.775,.867],[.745,.709]]){
      assert.equal(see(side*x,y,-1).object.material,player.tail);
    }
    for(const [x,y] of [[.49,.82],[.61,.944],[.749,.683],[.797,.842]]){
      assert.equal(see(side*x,y,-1).object.material,paint);
    }
    // Check the lamp sweep in side elevation independently of its width.
    for(const [z,y,material] of [[1.88,.77,head],[1.97,.66,head],[1.86,.65,paint],
                                 [-2.48,.8,player.tail],[-2.31,.87,player.tail],[-2.32,.72,paint]]){
      ray.set(new T.Vector3(side*2,y,z),new T.Vector3(-side,0,0));
      assert.equal(ray.intersectObject(shell)[0].object.material,material,'UZS186 side at '+z);
    }
    assert.equal(see(side*.561,.344,-1).object.material.color.getHex(),0x0b1016);
  }
});

test('FD2 has swept lenses, three lower intakes and a removable two-tone spoiler',()=>{
  const {shell,paint,factoryWing}=models.fd2;
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  const see=(x,y,sign)=>{
    ray.set(new T.Vector3(x,y,3*sign),new T.Vector3(0,0,-sign));
    return ray.intersectObject(shell)[0];
  };
  const {center,head}=shell.userData.headlamps;
  const inlet=see(0,.31,1).object.material;
  assert.equal(inlet.color.getHex(),0x0b1016);
  assert.deepEqual(CAR_SPECS.fd2.axleTracks,[1.505,1.515]);
  assert.equal(game.simulation.rimDesigns[game.simulation.wheelFace(CAR_SPECS.fd2,0)].count,7);
  for(const side of [-1,1]){
    assert.equal(see(side*.44,.34,1).object.material,paint);
    assert.equal(see(side*.6,.34,1).object.material,inlet);
    for(const [p,sign,mat] of [[center,1,head],[new T.Vector3(...CAR_SHAPES.fd2.rearIndicator),-1,player.tail]]){
      const hit=see(side*p.x,p.y,sign);
      assert.equal(hit.object.material,mat);
      mm((p.z-hit.point.z)*sign,2,'FD2 light clearance');
    }
    assert.equal(see(side*.57,1.14,-1).object.material,paint);
    ray.set(new T.Vector3(side*.32,1.6,-2.12),new T.Vector3(0,-1,0));
    const [blade,deck]=ray.intersectObject(shell);
    assert.equal(blade.object.parent,factoryWing);
    assert.notEqual(blade.object.material,paint);
    assert.equal(deck.object.material,paint);
    assert.ok(blade.point.y-deck.point.y>.18);
  }
});

test('EP3 has an upright hatch, a shallow valance crease and no point behind the wheel',()=>{
  const ray=new T.Raycaster();
  for(const id of ep3Models){
    const {shell,paint}=models[id];
    shell.updateMatrixWorld(true);
    for(const side of [-1,1]){
      // Sample the flat strip between the plate recess and the lamps.
      const depth=y=>{
        ray.set(new T.Vector3(side*.31,y,-3),new T.Vector3(0,0,1));
        const [hit]=ray.intersectObject(shell);
        assert.equal(hit.object.material,paint,id+' hatch at '+y);
        return -hit.point.z;
      };
      const belt=depth(.55),fold=depth(.386),base=depth(.294);
      assert.ok(depth(.94)>1.93&&Math.abs(depth(.94)-depth(.715))<.025,id+' tailgate rake');
      assert.ok(belt>2.02&&belt-fold>.025&&belt-fold<.055&&base>fold,id+' lower return');
      // The lip behind the rear wheel belongs to the higher valance.
      // It must not drop to the height of the sill in front of the wheel.
      for(const z of [-1.645,-1.70,-1.77]){
        const edge=y=>{
          ray.set(new T.Vector3(side*2,y,z),new T.Vector3(-side,0,0));
          return ray.intersectObject(shell)[0];
        };
        assert.equal(edge(.218),undefined,id+' low spike at '+z);
        const lip=edge(.255);
        assert.ok(lip&&lip.object.material===paint&&side*lip.point.x>.76,id+' missing lip at '+z);
      }
    }
  }
});

test('EP3 keeps the two hollow right-hand finishers and compact wheel wells',()=>{
  const ray=new T.Raycaster();
  for(const id of ep3Models){
    const {shell,paint}=models[id],{xyz,trim}=CAR_SHAPES[id].mesh;
    shell.updateMatrixWorld(true);
    assert.ok(nativeExhausts.has(id),id+' built-in exhausts');
    const tips=exhaustLayouts[id];
    assert.equal(tips.length,2);
    assert.ok(tips.every(t=>t.x<0)&&Math.abs(tips[0].x-tips[1].x)>tips[0].rx+tips[1].rx);
    assert.ok(Math.abs(tips[0].x+395)<10&&Math.abs(tips[1].x+477)<10,id+' factory outlet locations');
    // Above the rims the apron turns in at both corners. The matching
    // area on the left of the car is uninterrupted bodywork.
    const apronAt=x=>{
      ray.set(new T.Vector3(x,.313,-3),new T.Vector3(0,0,1));
      return ray.intersectObject(shell)[0].object.material;
    };
    for(const x of [-.369,-.514,.438])assert.equal(apronAt(x),paint,id+' apron '+x);
    assert.notEqual(apronAt(-.438),paint,id+' exhaust cut-out');
    for(const {x,y,depth} of tips){
      // A rear ray reaches the back of the recess. Oblique rays through
      // the same point on the lip must hit the inside of that pipe first.
      const mouth=new T.Vector3(x,y,-depth).multiplyScalar(.001);
      for(const angle of [-35,0,35]){
        const dir=new T.Vector3(Math.tan(angle*Math.PI/180),0,1).normalize();
        ray.set(mouth.clone().addScaledVector(dir,-1),dir);
        const [hit]=ray.intersectObject(shell);
        assert.equal(hit.object.material.color.getHex(),0x0b1016,id+' exhaust '+x);
        if(angle===0)mm(hit.point.z,-1884,id+' exhaust back');
        else assert.ok(hit.distance>1.03&&hit.distance<1.08,id+' bore wall '+x);
      }
    }
    // Every liner triangle reaches above the floor and below the mirror.
    for(const side of [-1,1])for(const axle of [-1,1]){
      let faces=0;
      for(let i=0;i<trim.length;i+=3){
        if(trim.slice(i,i+3).some(j=>side*xyz[3*j]>0&&axle*xyz[3*j+2]>900&&
          xyz[3*j+1]>350&&xyz[3*j+1]<900))faces++;
      }
      assert.ok(faces>0&&faces<=11,id+' liner '+[side,axle,faces]);
    }
  }
});

test('EP3 spoiler spans the centre without a peak and carries its own brake lamp',()=>{
  const ray=new T.Raycaster();
  for(const id of ep3Models){
    const {shell,factoryWing}=models[id];
    shell.updateMatrixWorld(true);
    const height=x=>{
      ray.set(new T.Vector3(x,2,-1.665),new T.Vector3(0,-1,0));
      return ray.intersectObject(factoryWing)[0].point.y;
    };
    const centre=height(0);
    for(const side of [-1,1]){
      assert.ok(Math.abs(height(side*.13)-centre)<.0001,id+' centre');
      const shoulder=height(side*.45);
      assert.ok(centre-shoulder<.02&&shoulder-height(side*.55)>.02,id+' turned end');
    }
    ray.set(new T.Vector3(0,1.36,-3),new T.Vector3(0,0,1));
    const [stop]=ray.intersectObject(shell);
    assert.equal(stop.object.parent,factoryWing);
    assert.equal(stop.object.material,shell.stopLamp);
    assert.equal(shell.stopLamp.color.getHex(),player.tail.color.getHex());
    assert.notEqual(shell.stopLamp,player.tail);
  }
});

test('EP3 roof folds follow the three-door plan and narrow towards the hatch',()=>{
  const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
  for(const id of ep3Models){
    const {shell}=models[id];
    shell.updateMatrixWorld(true);
    // Follow the wide, flat centre strip from the glass into the roof.
    for(const z of [.14,-.37]){
      const height=x=>{
        ray.set(new T.Vector3(x,2,z),down);
        return ray.intersectObject(shell)[0].point.y;
      };
      for(const x of [-.15,.15])assert.ok(Math.abs(height(x)-height(0))<.0001,id+' roof centre '+z);
    }
    for(const side of [-1,1]){
      // Probe either side of each roof fold, clear of the separate spoiler.
      // The side glass edge stays further out than the fold in plan view.
      for(const [z,x] of [[-.138,.514],[-.702,.502],[-1.282,.476]]){
        const above=width=>{
          ray.set(new T.Vector3(side*width,2,z),down);
          return ray.intersectObject(shell)[0];
        };
        const crown=above(x-.012),edge=above(x+.012);
        assert.ok(crown.point.y>1.36&&crown.face.normal.y>.98,id+' roof crown at '+z);
        assert.ok(edge.point.y>1.34&&edge.face.normal.x*side>.4,id+' roof fold at '+z);
      }
      const rear=x=>{
        ray.set(new T.Vector3(side*x,1.27,-3),new T.Vector3(0,0,1));
        return ray.intersectObject(shell)[0].object.material;
      };
      assert.equal(rear(.49),rear(.30),id+' rear glass');
      assert.notEqual(rear(.545),rear(.30),id+' rear pillar');
    }
  }
});

test('EP3 Type R keeps both revisions visible from the front, rear and 35 degrees',()=>{
  const ray=new T.Raycaster();
  for(const id of ep3Models){
    const {shell,paint,factoryWing}=models[id],late=id==='ep3fl';
    shell.updateMatrixWorld(true);
    const {center,head}=shell.userData.headlamps;
    const {rearIndicator}=CAR_SHAPES[id];
    const see=(x,y,sign)=>{
      ray.set(new T.Vector3(x,y,3*sign),new T.Vector3(0,0,-sign));
      return ray.intersectObject(shell)[0];
    };
    const inlet=see(.28,.31,1).object.material;
    assert.equal(inlet.color.getHex(),0x0b1016);
    assert.ok(factoryWing&&factoryWing.parent===shell);
    assert.deepEqual(CAR_SPECS[id].axleTracks,[1.47,1.47]);
    assert.equal(game.simulation.rimDesigns[game.simulation.wheelFace(CAR_SPECS[id],0)].count,7);
    for(const side of [-1,1]){
      assert.equal(see(side*.46,.31,1).object.material,late?paint:inlet);
      assert.equal(see(side*.58,.31,1).object.material,late?inlet:paint);
      // The three-door drawing puts the lower edges at ~575 and ~695 mm.
      // Check the paint below each aperture as well as the continuous lens.
      for(const [sign,material,xs,low,high] of [
        [1,head,[.56,.65,.74],590,740],
        [-1,player.tail,[.66,.68,.75],710,920]
      ]){
        for(const x of xs){
          assert.equal(see(side*x,(low-30)/1000,sign).object.material,paint,id+' below lens');
          for(let y=low;y<=high;y+=10){
            assert.equal(see(side*x,y/1000,sign).object.material,material,id+' lens '+[sign,side,x,y]);
          }
        }
      }
      // Inside and outside the sloping edges at two heights per lamp.
      for(const [sign,material,h,inner,outer] of [
        [1,head,637,435,769],[1,head,761,575,744],
        [-1,player.tail,764,563,776],[-1,player.tail,900,643,763]
      ]){
        for(const x of [inner+10,outer-10]){
          assert.equal(see(side*x/1000,h/1000,sign).object.material,material,id+' inside lamp');
        }
        for(const x of [inner-10,outer+10]){
          assert.equal(see(side*x/1000,h/1000,sign).object.material,paint,id+' outside lamp');
        }
      }
      // Rays from the side straddle the old diagonal creases. Each pair
      // lands on one flat panel, with a separate normal for each fold.
      const flank=(z,y)=>{
        ray.set(new T.Vector3(side*3,y,z),new T.Vector3(-side,0,0));
        const [hit]=ray.intersectObject(shell);
        assert.ok(hit&&hit.face.normal.x*side>.8,id+' outer quarter '+[side,z,y]);
        return hit.face.normal;
      };
      for(const [area,a,b] of [
        ['C-pillar',[-1.47,1.05],[-1.42,1.19]],
        ['lamp return',[-1.62,.73],[-1.57,.83]],
        ['bumper',[-1.71,.565],[-1.668,.605]]
      ]){
        assert.ok(flank(...a).dot(flank(...b))>.9999,id+' diagonal across '+area);
      }
      for(const [p,sign,material] of [[center,1,head],[new T.Vector3(...rearIndicator),-1,player.tail]]){
        const hit=see(side*p.x,p.y,sign);
        assert.equal(hit.object.material,material);
        mm((p.z-hit.point.z)*sign,2,id+' light clearance');
        const direction=new T.Vector3(-side*Math.tan(35*Math.PI/180),0,-sign).normalize();
        ray.set(hit.point.clone().addScaledVector(direction,-3),direction);
        assert.equal(ray.intersectObject(shell)[0].object.material,material,id+' oblique lens');
      }
    }
  }
});

test('FL5 pairs the 19 × 9.5J ten-spoke wheel with staggered tracks and larger front discs',()=>{
  const sp=CAR_SPECS.fl5,{rim,wheels,wheelsGroup}=models.fl5;
  const {rimDesigns,wheelFace}=game.simulation;
  const design=rimDesigns[wheelFace(sp,0)];
  assert.deepEqual([design.count,design.paired,design.lugs,design.pcd],[5,true,5,.12]);
  for(const i of [0,1]){
    const w=factoryWheel(sp,i);
    assert.equal(w.size,'265/30 R19');
    assert.equal(w.j,9.5);
    mm(2*w.radius,641.6,'FL5 tyre diameter');
    mm(2*w.discRadius,i?305:350,'FL5 brake diameter');
  }
  for(const w of wheels){
    mm(2*Math.abs(w.pivot.position.x),w.z>0?1625:1615,'FL5 axle track');
    mm(2*Math.abs(w.z),2735,'FL5 wheelbase');
    // Honda photos 042 and 054 show both calipers away from the doors.
    const {position,color}=w.brake.geometry.attributes;
    let red=0;
    for(let i=0;i<color.count;i++){
      if(color.getX(i)<=2*color.getY(i))continue;
      assert.ok(position.getZ(i)*w.z>0,'FL5 caliper facing the wrong end');
      red++;
    }
    assert.ok(red>0);
  }
  // The red centre cap stays red if the rest of the alloy is repainted.
  let caps=0;
  wheelsGroup.traverse(node=>{
    if(node.material!==rim)return;
    const c=node.geometry.attributes.color;
    for(let i=0;i<c.count;i++){
      if(c.getW(i)===0&&c.getX(i)>.5&&c.getY(i)<.03&&c.getZ(i)<.05){caps++;break}
    }
  });
  assert.equal(caps,4);
});

test('FL5 front lamp tip shares the fender plane and the narrow air curtain reaches the bumper shoulder',()=>{
  const {shell,paint}=models.fl5;
  const {head}=shell.userData.headlamps;
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  const front=(x,y)=>{
    ray.set(new T.Vector3(x,y,3),new T.Vector3(0,0,-1));
    return ray.intersectObject(shell)[0];
  };
  const inlet=front(.2,.32).object.material;
  for(const side of [-1,1]){
    // The upper return follows the glass. A ray at 768 mm now meets
    // the bonnet in front of the wheel, so sample both sides of the turn.
    let plane;
    for(const [y,start,end] of [[.768,1.65,1.53],[.75,1.8,1.53],[.698,1.8,1.56],[.610,1.8,1.69]]){
      for(let z=start;z>=end;z-=.01){
        ray.set(new T.Vector3(2*side,y,z),new T.Vector3(-side,0,0));
        const [hit]=ray.intersectObject(shell);
        assert.ok(hit && (hit.object.material===paint || hit.object.material===head));
        plane??=hit.face.normal;
        assert.ok(side*hit.point.x>.87 && hit.face.normal.dot(plane)>.9999,'FL5 lamp shoulder '+[side,y,z]);
      }
    }
    // A ~3 mm return, formerly 34–36 mm high, along the full lamp brow.
    for(const [x,y] of [[.49,.699],[.645,.72],[.876502,.743]]){
      const lens=front(side*x,y-.001),lip=front(side*x,y+.002),bonnet=front(side*x,y+.005);
      assert.equal(lens.object.material,head);
      assert.equal(lip.object.material,paint);
      assert.equal(bonnet.object.material,paint);
      assert.ok(lip.face.normal.y<.25 && bonnet.face.normal.y>.55,'FL5 top edge '+[side,x]);
    }
    assert.ok(front(side*.415,.626).object.material===inlet,'FL5 grille to lamp joint');
    assert.ok(front(side*.435,.626).object.material===head,'FL5 inner lens');
    for(const [x,mat] of [[.81,paint],[.825,inlet],[.845,paint]]){
      assert.ok(front(side*x,.51).object.material===mat,'FL5 air curtain at '+side*x);
    }
    assert.ok(front(side*.04,.74).point.z>2.18,'FL5 bonnet leading edge');
  }
});

test('FL5 traffic keeps the stock wing and red centre caps after the player changes the car',()=>{
  const before=game.settings.appearance,{rim}=models.fl5,original=rim.color.clone();
  const fleet=trafficMeshes({T,models,shapes:CAR_SHAPES,scene:new T.Scene(),capacity:1,shadow:new T.Texture(),ground:()=>0});
  try{
    game.settings.appearance={fl5:{wing:'none'}};
    player.syncWing('fl5');
    assert.equal(models.fl5.wing,null);
    rim.color.set(0xff00ff);
    const car={type:'fl5',x:0,y:0,z:0,fx:0,fz:1,yaw:0,style:0,halfWidth:.945,halfLength:2.3075};
    fleet.render([car],car,0,0);
    const part=key=>fleet.meshes.find(m=>m.name==='Traffic fl5 '+key).geometry;
    const trim=part('trim');
    trim.computeBoundingBox();
    mm(trim.boundingBox.max.y,1250,'FL5 stock wing crown');
    for(const axle of ['frontWheels','rearWheels']){
      const {position,color}=part(axle).attributes,tint=new T.Color(),sides=new Set();
      for(let i=0;i<color.count;i++){
        if(tint.fromBufferAttribute(color,i).getHex()===0xca1229)sides.add(Math.sign(position.getX(i)));
      }
      assert.equal(sides.size,2,axle+' red caps');
    }
  }finally{
    fleet.dispose();
    rim.color.copy(original);
    game.settings.appearance=before;
    player.syncWing('fl5');
  }
});

test('FL5 wing tips, recessed bumper corners and diffuser shoulders match the rear views',()=>{
  const {shell,paint,factoryWing}=models.fl5;
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  const rear=(x,y)=>{
    ray.set(new T.Vector3(x/1000,y/1000,-3),new T.Vector3(0,0,1));
    return ray.intersectObject(shell)[0];
  };
  const trim=rear(310,380).object.material;
  assert.notEqual(trim,paint);
  for(const side of [-1,1]){
    const hit=(x,y)=>rear(x*side,y);
    assert.equal(hit(660,1150).object,factoryWing);
    assert.notEqual(hit(675,1150)?.object,factoryWing);
    assert.equal(hit(791,568).object.material.color.getHex(),0x0b1016);
    assert.equal(hit(810,357).object.material.color.getHex(),0x0b1016);
    assert.equal(hit(810,330).object.material,paint);
    assert.equal(hit(750,450).object.material,paint);
    // The centre lip stays level out past the last fin, then drops steeply.
    for(const [x,y] of [[300,410],[480,410],[580,335],[658,270]]){
      assert.equal(hit(x,y+5).object.material,paint);
      assert.equal(hit(x,y-5).object.material,trim);
    }
  }
});

test('FL5 has three hollow exhausts in the diffuser with a larger, longer centre tip',()=>{
  const {shell}=models.fl5;
  assert.ok(nativeExhausts.has('fl5'),'do not fit a second set over the welded exhausts');
  assert.deepEqual(exhaustLayouts.fl5.map(t=>t.x).sort((a,b)=>a-b),[-125,0,125]);
  const ray=new T.Raycaster();
  shell.updateMatrixWorld(true);
  for(const {x,y,depth,rx} of exhaustLayouts.fl5){
    const pipe=dy=>{
      ray.set(new T.Vector3(x/1000,(y+dy)/1000,-3),new T.Vector3(0,0,1));
      return ray.intersectObject(shell)[0];
    };
    const bore=pipe(0),rim=pipe(rx-1.5),turn=pipe(rx-7);
    assert.equal(bore.object.material.color.getHex(),0x0b1016);
    assert.equal(rim.object.material.color.getHex(),0xedf1f5);
    assert.equal(turn.object.name,'Metal trim');
    mm(-rim.point.z,depth,'FL5 mouth station');
    assert.ok(rim.point.z<turn.point.z && turn.point.z<bore.point.z,'FL5 lip bevel');
    mm(bore.point.z-rim.point.z,x===0?153:146,'FL5 tube depth');
    // From inside the pipe the first hit must be the dark wall. From
    // the space between adjacent pipes the outside should be metal.
    for(const side of [-1,1]){
      const wall=(start,dir)=>{
        ray.set(new T.Vector3((x+start)/1000,y/1000,-2.17),new T.Vector3(dir,0,0));
        return ray.intersectObject(shell)[0];
      };
      const inner=wall(0,side),outer=wall(side*(rx+5),-side);
      assert.equal(inner.object.material,bore.object.material);
      assert.equal(outer.object.name,'Metal trim');
      mm(Math.abs(outer.point.x-x/1000),rx,'FL5 outer radius');
      mm(inner.distance,x===0?42:31,'FL5 inner radius');
    }
  }
});

test('FL5 shoulders widen below the belt line without a projecting corner in rear elevation',()=>{
  const {shell,paint}=models.fl5;
  const ray=new T.Raycaster();
  shell.updateMatrixWorld(true);
  // Honda 046/047 constrain the rear quarter. The front arch is visible
  // behind it in the orthographic garage camera, so check both axles.
  for(const side of [-1,1]){
    for(const z of [-1.3675,-1.09,1.09,1.3675]){
      const heights=z<0?[.878,.842,.8,.75]:[.831,.804,.775,.75];
      const widths=heights.map(y=>{
        ray.set(new T.Vector3(side*2,y,z),new T.Vector3(-side,0,0));
        const [hit]=ray.intersectObject(shell);
        assert.equal(hit.object.material,paint);
        return side*hit.point.x;
      });
      const [top,upper,lower,base]=widths;
      assert.ok(top>.84 && top<(z<0?.89:.91) && top<upper && upper<lower && lower<base &&
                base>.91 && base<.945, 'FL5 shoulder '+[side,z,...widths]);
    }
  }
});

test('FL5 has tapered rear light tips, distinct haunches, a vented hood and a separate black hatch wing',()=>{
  const {shell,paint,factoryWing}=models.fl5;
  const {center,head}=shell.userData.headlamps;
  const {rearIndicator}=CAR_SHAPES.fl5;
  const ray=new T.Raycaster();
  shell.updateMatrixWorld(true);
  const see=(x,y,sign)=>{
    ray.set(new T.Vector3(x,y,3*sign),new T.Vector3(0,0,-sign));
    return ray.intersectObject(shell)[0];
  };
  const inlet=see(0,.31,1).object.material;
  assert.equal(inlet.color.getHex(),0x0b1016);
  for(const side of [-1,1]){
    assert.equal(see(side*.83,.882,-1).object.material,player.tail);
    assert.equal(see(side*.842,.882,-1).object.material,paint);
    for(const [z,y,mat] of [[1.68,.882,player.tail],[1.65,.882,paint],[1.76,.82,paint],[1.81,.82,player.tail]]){
      ray.set(new T.Vector3(side*2,y,-z),new T.Vector3(-side,0,0));
      assert.equal(ray.intersectObject(shell)[0].object.material,mat,'FL5 tail point '+[side,y,z]);
    }
    for(const [p,sign,mat] of [[center,1,head],[new T.Vector3(...rearIndicator),-1,player.tail]]){
      const hit=see(side*p.x,p.y,sign);
      assert.equal(hit.object.material,mat);
      mm((p.z-hit.point.z)*sign,2,'FL5 light clearance');
    }
    const above=(x,z)=>{
      ray.set(new T.Vector3(side*x,1.65,z),new T.Vector3(0,-1,0));
      return ray.intersectObject(shell);
    };
    assert.equal(above(.18,1.87)[0].object.material,inlet);
    assert.equal(above(.42,1.87)[0].object.material,paint);
    const [blade,deck]=above(.32,-2.12);
    assert.equal(blade.object,factoryWing);
    assert.equal(blade.object.material,shell.children[1].material);
    assert.equal(deck.object.material,paint);
    assert.ok(blade.point.y-deck.point.y>.18);
    for(const [z,width] of [[-1.3675,945],[0,895],[1.3675,945]]){
      ray.set(new T.Vector3(2*side,z===0?.865:.701,z),new T.Vector3(-side,0,0));
      const [hit]=ray.intersectObject(shell);
      mm(Math.abs(hit.point.x),width,'FL5 half width at '+z);
    }
  }
});

test('EK9 facelift has a deeper grille, separate bumper inlets and clear turn signals',()=>{
  assert.equal(CAR_SHAPES.ek9.mesh,CAR_SHAPES.ek9race.mesh);
  assert.notEqual(CAR_SHAPES.ek9.mesh,CAR_SHAPES.ek9fl.mesh);
  for(const id of ek9Models){
    const {shell}=models[id],late=CAR_SPECS[id].bodyLength===4.185;
    shell.updateMatrixWorld(true);
    if(late)assert.equal(CAR_SHAPES[id].mesh,CAR_SHAPES.ek9fl.mesh);
    const hit=(x,y,sign=1)=>new T.Raycaster(new T.Vector3(x,y,sign*3),
      new T.Vector3(0,0,-sign)).intersectObjects(shell.children)[0];
    assert.equal(hit(.003,.574).object.material.color.getHex(),0xe31e32);
    assert.equal(hit(.003,.907,-1).object.material.color.getHex(),0xe31e32);
    for(const side of [-1,1]){
      for(const [x,y] of [[.632,.31],[.315,.598],[.419,.394]]){
        assert.equal(hit(side*x,y).object.material.color.getHex()===0x0b1016,late,id);
      }
      for(const x of [.594,.651,.735]){
        assert.equal(hit(side*x,.795,-1).object.material.color.getHex(),late?0xe4ebed:0xf18a20);
      }
      const [x,y,z]=CAR_SHAPES[id].headCenter;
      const lens=hit(side*x,y);
      assert.equal(lens.object.material,shell.userData.headlamps.head);
      assert.ok(z>lens.point.z&&z-lens.point.z<.005);
    }
  }
});

test('1997 EK9 has a slim upper grille, a full lower opening and an elevated hatch wing',()=>{
  const {shell,paint,roof}=models.ek9;
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  const see=(x,y,sign)=>{
    ray.set(new T.Vector3(x,y,sign*3),new T.Vector3(0,0,-sign));
    return ray.intersectObjects(shell.children)[0];
  };
  for(const [sign,y] of [[1,.5625],[-1,.895]]){
    const enamel=see(.003,y+.012,sign).object.material;
    assert.equal(enamel.color.getHex(),0xe31e32);
    assert.notEqual(enamel,player.tail);
    assert.equal(see(.002,y,sign).object.material.color.getHex(),0xedf1f5);
  }
  const inlet=see(.13,.31,1).object.material;
  assert.equal(inlet.color.getHex(),0x0b1016);
  for(const side of [-1,1]){
    for(const [x,y,material] of [[.22,.56,inlet],[.31,.56,paint],[.22,.61,paint],
      [.44,.315,inlet],[.52,.315,paint],[.15,.43,paint]]){
      assert.equal(see(side*x,y,1).object.material,material,'EK9 grille '+[side,x,y]);
    }
    // The indicators and headlight origins are on the outside of their lenses.
    const {center,head}=shell.userData.headlamps;
    for(const [origin,sign,mat] of [[center,1,head],
      [new T.Vector3(...CAR_SHAPES.ek9.rearIndicator),-1,shell.children.find(m=>m.name==='Rear indicator lenses').material]]){
      const hit=see(side*origin.x,origin.y,sign);
      assert.equal(hit.object.material,mat);
      const offset=(origin.z-hit.point.z)*sign;
      assert.ok(offset>=0&&offset<.005,'EK9 lamp offset '+offset);
    }
    // The blade bridges the rear glass. Downward rays see the top and
    // the glass only between the two feet. Look up to hit the underside.
    for(const [x,count] of [[.25,2],[.54,1]]){
      ray.set(new T.Vector3(side*x,1.6,-1.24),new T.Vector3(0,-1,0));
      const hits=ray.intersectObjects(shell.children).filter(h=>h.point.y>1);
      assert.equal(hits.length,count,'EK9 wing at '+side*x);
      assert.equal(hits[0].object.material,paint);
      if(count===2){
        assert.equal(hits[1].object.material.roughness,.19);
        ray.set(hits[1].point.clone(),new T.Vector3(0,1,0));
        const [underside]=ray.intersectObject(shell.children[0]);
        assert.ok(underside.distance>.02&&underside.point.y<hits[0].point.y-.02);
      }
    }
  }
  assert.equal(see(.1,.75,-1).object.material,shell.children[1].material);
  assert.equal(see(.1,.48,-1).object.material,paint);
  ray.set(new T.Vector3(0,2,-1.135),new T.Vector3(0,-1,0));
  assert.equal(ray.intersectObjects(shell.children)[0].object.material,roof);
});

test('DC5 shells retain the factory envelope and their measured mesh budgets',()=>{
  for(const [id,front,rear,budget] of [...earlyTypeR.map(id=>[id,2210,2175,1052]),['dc5fl',2200,2185,954],['dc5is',2210,2175,996],['dc5s',2200,2185,988],['dc5saunz',2200,2185,1036]]){
    const {shell}=models[id];
    const body=new T.Box3().setFromObject(shell.children[0],true);
    const assembled=new T.Box3().setFromObject(shell,true);
    mm(body.max.z,front,id+' nose');
    mm(body.min.z,-rear,id+' rear bumper');
    mm(body.max.x-body.min.x,1725,id+' body width without mirrors');
    mm(assembled.max.x-assembled.min.x,1968,id+' mirror span');
    mm(assembled.max.y,1385+dc5Lift(id)*1000,id+' roof');
    let count=0;
    // All DC5 shells exist even when a different car is active.
    shell.traverse(({geometry:g})=>{if(g)count+=(g.index??g.attributes.position).count/3});
    assert.ok(count>0&&count<=budget,id+' assembled triangles '+count);
  }
});

test('early iS has a bare lid, smaller front discs and 15-inch road wheels',()=>{
  const {shell,paint,factoryWing}=models.dc5is;
  assert.ok(!factoryWing);
  const down=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
  for(const x of [-.57,-.23,.01,.36,.51]){
    down.ray.origin.set(x,1.6,-1.925);
    const hits=down.intersectObject(shell.children[0]);
    assert.equal(hits.length,1,'iS lid at '+x);
    assert.equal(hits[0].object.material,paint);
    assert.ok(hits[0].point.y>.98&&hits[0].point.y<1.05);
  }
  for(const [axle,diameter,thickness] of [[0,262,21],[1,260,9]]){
    const wheel=factoryWheel(CAR_SPECS.dc5is,axle);
    mm(wheel.radius*2,634.5,'iS tyre');
    mm(wheel.halfTrack*2,1485,'iS track');
    mm(wheel.discRadius*2,diameter,'iS rotor');
    mm(wheel.brakeSpec.thickness,thickness,'iS rotor thickness');
    assert.equal(wheel.brakeSpec.pistons,1);
  }
});

for(const id of ['dc5raunz',...typeSModels])test(id+' uses sliding calipers and 1485 mm tracks',()=>{
  const sp=CAR_SPECS[id];
  for(const [i,diameter,thickness,surface] of [[0,300,25,'vented'],[1,260,9,'solid']]){
    const wheel=factoryWheel(sp,i);
    mm(wheel.halfTrack*2,1485,id+' track');
    mm(wheel.radius*2,id==='dc5raunz'?631.9:625.3,id+' tyre');
    assert.equal(wheel.brakeSpec.sliding,true);
    mm(wheel.discRadius*2,diameter,id+' brake rotor');
    mm(wheel.brakeSpec.thickness,thickness,id+' brake disc thickness');
    assert.equal(wheel.brakeSpec.surface,surface);
    assert.equal(wheel.brakeSpec.pistons,1);
    assert.notEqual(wheel.brakeSpec.color,factoryWheel(CAR_SPECS.dc5fl,i).brakeSpec.color);
  }
});

test('96 and 98 spec.R coupes and hardtops have their own glass, lamps, handles and welded outlets',()=>{
  const top=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
  for(const [id,nose,rear,height,handles] of [
    ['dc2r96',2200,2180,1320,[-312]],['dc2',2200,2180,1330,[-312]],
    ['db8r96',2225,2300,1355,[-91,-1108]],['db8',2225,2300,1365,[-91,-1108]]
  ]){
    const {shell,paint}=models[id],rayAt=bumperProbe(id);
    const early=id.endsWith('r96'),drop=early?.01:0;
    assert.equal(shell.userData.headlamps.day,early?.43:.85,id+' halogen / HID');
    const probe=(x,y,side)=>rayAt(x,y-drop,side);
    const body=new T.Box3().setFromObject(shell.children[0],true);
    const all=new T.Box3().setFromObject(shell,true);
    mm(body.max.z,nose,id+' nose');
    mm(body.min.z,-rear,id+' bumper');
    mm(body.max.x-body.min.x,1695,id+' body');
    mm(all.max.y,height,id+' roof');
    mm(all.max.x-all.min.x,1936,id+' mirrors');
    for(const [end,y] of [[1,.676],[-1,id.startsWith('dc2')?.872:.891]]){
      assert.equal(probe(0,y,end).object.material.color.getHex(),0xedf1f5,id+' silver H');
      assert.equal(probe(.004,y+.012,end).object.material.color.getHex(),0xe31e32,id+' red enamel');
    }
    const grille=probe(.09,.625,1).object.material;
    assert.equal(grille.color.getHex(),0x0b1016);
    for(const side of [-1,1]){
      for(const [x,h,material] of [[.36,.35,grille],[.36,.383,paint],[.36,.435,grille],[.48,.43,paint],[.565,.43,grille]]){
        assert.equal(probe(side*x,h,1).object.material,material,id+' intake at '+[x,h]);
      }
      assert.equal(probe(side*.19,.79,-1).object.material,id.startsWith('dc2')?player.tail:paint);
      const slot=probe(side*.32,.4,-1);
      if(early)assert.equal(slot.object.material,paint,id+' plain rear bumper');
      else mm(slot.point.z,63-rear,id+' recessed 98 rear slot');
      mm(probe(side*.11,.49,-1).point.z,56-rear,id+' inset rear plate');
      for(const z of handles){
        const h=(id.startsWith('dc2')?807:810)-.052*z;
        const ray=new T.Raycaster(new T.Vector3(side,h/1000-drop,z/1000),new T.Vector3(-side,0,0));
        assert.equal(ray.intersectObjects(shell.children,true)[0].object.material.color.getHex(),0x212832,id+' handle '+z);
      }
      top.ray.origin.set(side*.33,1.6,-(rear-169)/1000);
      const [wing,lid]=top.intersectObject(shell.children[0]);
      assert.ok(wing.point.y>1.16&&lid.point.y<1.03,id+' open space under blade');
    }
    const bore=probe(-.395,.285,-1),rim=probe(-.352,.285,-1);
    assert.equal(bore.object.material,grille);
    assert.equal(rim.object.material.color.getHex(),0x939ea5);
    mm(bore.point.z,61-rear,id+' bore depth');
    // The 96 apron turns up at the centre and exposes the undertray.
    assert.equal(probe(.395,.315,-1).object.material,early?shell.children[1].material:paint);
    assert.equal(probe(.395,.355,-1).object.material,paint);
    for(const [i,diameter] of (early?[262,239]:[282,260]).entries()){
      const wheel=factoryWheel(CAR_SPECS[id],i);
      mm(wheel.discRadius*2,diameter,id+' brake diameter');
      mm(wheel.radius*2,early?595.5:599.9,id+' tyre diameter');
      mm(wheel.rimWidth,(early?6:7)*25.4,id+' rim width');
    }
  }
});

test('DC2 shows body colour above the glass in both low HMR views',()=>{
  // HMR 2676, IMG_6183 and IMG_6174. Sweep down a column near the
  // centre of each photo. Test the first visible surface including the
  // wing, since an orthographic section alone cannot catch occlusion.
  const {shell,roof}=models.dc2r96,ray=new T.Raycaster();
  shell.updateMatrixWorld(true);
  for(const [cameraY,cameraZ,focal,lo,hi] of [
    [.885,-6.555,2807,3,8],[.924,6.574,2834,12,21]
  ]){
    const location=new T.Vector3(.01,cameraY,cameraZ);
    let pixels=0;
    for(let i=230;i>100;i--){
      ray.set(location,new T.Vector3(0,i/focal,-Math.sign(cameraZ)).normalize());
      const [hit]=ray.intersectObject(shell,true);
      if(!hit)continue;
      if(hit.object.material!==roof){
        assert.equal(hit.object.material.roughness,.19,'glass directly below the roof');
        break;
      }
      pixels++;
    }
    assert.ok(pixels>=lo&&pixels<=hi,'visible header at z='+cameraZ+' m spans '+pixels+' px');
  }
});

test('the AU/NZ sunroof is a fifth pane with a continuous seal and no painted roof below it',()=>{
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
  const probe=(id,x,z)=>{
    ray.ray.origin.set(x,1.6,z);
    const {shell}=models[id];
    const hits=ray.intersectObjects(shell.children,false).filter(hit=>hit.point.y>1.24);
    assert.equal(hits.length,1,id+' roof overlap or hole at '+[x,z]);
    return hits[0].object.material;
  };
  const {roof,shell}=models.dc5saunz;
  const glass=probe('dc5saunz',.105,.485),trim=shell.children[1].material;
  assert.notEqual(glass,roof);
  assert.notEqual(glass,trim);
  for(const side of [-1,1]){
    for(const [x,z] of [[.021,.075],[.322,.043],[.389,-.155],[.237,-.365]]){
      assert.equal(probe('dc5saunz',side*x,z),glass);
      for(const id of [...earlyTypeR,'dc5fl','dc5is','dc5s'])assert.equal(probe(id,side*x,z),models[id].roof);
    }
    for(const z of [.008,-.17,-.321]){
      assert.equal(probe('dc5saunz',side*.4,z),trim);
      assert.equal(probe('dc5saunz',side*.413,z),roof);
    }
    for(const z of [.128,-.422])assert.equal(probe('dc5saunz',side*.12,z),roof);
  }
});

test('the DC5 badges and lamp anchors follow each grille and lens',()=>{
  for(const id of dc5Models){
    const {shell}=models[id],shape=CAR_SHAPES[id],probe=bumperProbe(id);
    const lift=dc5Lift(id),badge=id==='dc5is'||typeSModels.includes(id)?0xedf1f5:0xe31e32;
    for(const side of [-1,1]){
      for(const [y,end] of [[.611,1],[.819,-1]]){
        assert.equal(probe(side*.03,y+lift,end).object.material.color.getHex(),badge);
      }
      const head=shell.userData.headlamps.head;
      for(const [anchor,material,end] of [[shape.headCenter,head,1],[shape.frontIndicator,head,1],
                                        [shape.rearIndicator,player.tail,-1]]){
        const [x,h,z]=anchor,hit=probe(x*side,h,end);
        assert.equal(hit.object.material,material);
        mm(hit.point.z,z*1000,id+' lamp anchor');
      }
    }
  }
});

test('DC5 rear glass and hatch have a level centre and fall away at both shoulders',()=>{
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
  for(const id of dc5Models){
    const {shell,paint,factoryWing}=models[id],base=earlyTypeR.includes(id)?-1.851:id==='dc5is'?-1.848:-1.828;
    const parts=shell.children.filter(part=>part!==factoryWing);
    shell.updateWorldMatrix(true,true);
    const below=(x,z)=>{
      // Start below the high blade, exclude the removable Type S lip.
      ray.ray.origin.set(x,1.10,z);
      return ray.intersectObjects(parts,false)[0];
    };
    const probe=bumperProbe(id),centre=probe(0,.946,-1);
    const glass=below(0,base+.08).object.material;
    assert.notEqual(glass,paint,id+' backlight');
    for(const side of [-1,1]){
      const x=side*.20;
      mm(probe(x,.946,-1).point.z,centre.point.z*1000,id+' rear face');
      assert.equal(below(x,base-.004)?.object.material,paint);
      assert.equal(below(x,base+.004)?.object.material,glass,id+' glass edge at '+x);
      for(const z of [-2,-1.88]){
        const h=below(0,z).point.y,drop=h-below(side*.4,z).point.y;
        mm(below(x,z).point.y,h*1000,id+' deck at '+[x,z]);
        assert.ok(drop>.006&&drop<.023,id+' crossfall '+[side,z,drop]);
      }
    }
  }
});

for(const id of typeSModels)test(id+' has a low removable lip over a complete deck',()=>{
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
  const {shell:lid,factoryWing:lip,paint}=models[id];
  assert.equal(lip.material,paint);
  const box=new T.Box3().setFromObject(lip,true);
  mm(box.max.y,1040,'lip height');
  mm(box.max.x-box.min.x,1240,'lip span');
  mm(box.min.z,-2082,'lip trailing edge');
  for(const side of [-1,1]){
    for(const [x,z] of [[.01,-2.04],[.29,-2.02],[.47,-2.00],[.57,-1.98]]){
      ray.ray.origin.set(side*x,1.6,z);
      const [wing]=ray.intersectObject(lip),[hatch]=ray.intersectObject(lid.children[0]);
      assert.ok(wing&&hatch&&wing.point.y>hatch.point.y&&wing.point.y-hatch.point.y<.075,'Type S at '+[side*x,z]);
    }
  }
});

test('DC5 Type Rs use two seated supports',()=>{
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
  for(const side of [-1,1]){
    for(const id of [...earlyTypeR,'dc5fl']){
      const {shell}=models[id];
      // Looking down, there is a separate deck below the blade only between the posts.
      for(const [x,count] of [[.35,2],[.584,1]]){
        ray.ray.origin.set(side*x,1.6,-1.90);
        const hits=ray.intersectObject(shell.children[0]);
        assert.equal(hits.length,count,id+' wing seat at '+[side,x]);
        const [blade,deck]=hits.map(hit=>hit.point.y-dc5Lift(id));
        assert.ok(blade>1.21&&blade<1.26);
        if(count===2)assert.ok(deck>.98&&deck<1.04);
      }
    }
  }
});

test('all DC5s have a single hollow metal tip seated in a right-hand bumper relief',()=>{
  for(const [id,x,z,depth,y,edge,relief,skirt] of [
    ['dc5',-.436,-2142,3,.26,.0435,.313,.326],['dc5raunz',-.436,-2142,3,.275,.0435,.328,.341],
    ['dc5fl',-.439,-2148,3,.26,.0435,.313,.326],
    ['dc5is',-.439,-2107,5,.251,.034,.295,.315],
    ...typeSModels.map(id=>[id,-.442,-2150,6,.26,.0435,.313,.34])]){
    const {shell,paint}=models[id],probe=bumperProbe(id);
    const bore=probe(x,y,-1),rim=probe(x+edge,y,-1);
    assert.equal(bore.object.material.color.getHex(),0x0b1016);
    assert.equal(rim.object.material.color.getHex(),0x939ea5);
    mm(bore.point.z,z+depth,id+' inset exhaust bore');
    assert.ok(rim.point.z<bore.point.z);
    for(const direction of [-1,1]){
      assert.equal(probe(x+direction*.025,y,-1).object.material,bore.object.material);
      assert.equal(probe(x+direction*edge,y,-1).object.material,rim.object.material);
    }
    assert.equal(probe(x,relief,-1).object.material,shell.children[1].material);
    assert.equal(probe(x,skirt,-1).object.material,paint);
    assert.equal(probe(-x,.30,-1).object.material,paint);
  }
});

for(const id of [...earlyTypeR,'dc5is'])test(id+' keeps scalloped lenses and a clean painted bumper around its low plate',()=>{
  const {shell,paint}=models[id],cast=bumperProbe(id);
  const probe=(x,y,end)=>cast(x,y+dc5Lift(id),end);
  const visible=(x,y,end)=>probe(x,y,end).object.material;
  for(const side of [-1,1]){
    // A horizontal cut below the bridge sees two lobes, then continuous glass above it.
    for(const [end,height,inner,bridge,outer,material] of [
      [1,.574,.49,.575,.66,shell.userData.headlamps.head],
      [-1,.727,.44,.52,.60,player.tail]
    ]){
      for(const x of [inner,outer])assert.equal(visible(side*x,height,end),material);
      assert.equal(visible(side*bridge,height,end),paint);
      assert.equal(visible(side*bridge,height+.055,end),material);
    }
    // 075/076: at 678 mm the central shoulder is about 23 mm in
    // from the rear tip. Follow its slope up through the lamp cut-outs.
    assert.ok(Math.abs(probe(side*.1,.678,-1).point.z+2.152)<.004);
    for(const x of [.10,.30,.44,.52,.60]){
      const rear=y=>probe(side*x,y,-1).point.z;
      for(const [a,b] of [[.67,.70],[.70,.715],[.715,.735]]){
        const slope=(rear(b)-rear(a))/(b-a);
        assert.ok(slope>.5&&slope<1.8,'DC5 bumper slope at '+[side*x,a,b,slope]);
      }
    }
    // Both arcs are cut into the same inclined surface as the painted bridge.
    const z=x=>probe(side*x,.727,-1).point.z;
    mm((z(.44)+z(.60))/2,z(.52)*1000,'DC5 lens to bumper seam');
    for(const x of [.15,.44,.68])assert.equal(visible(side*x,.42,-1),paint);
  }
  const trim=shell.children[1].material;
  assert.equal(visible(.05,.45,-1),id==='dc5raunz'?paint:trim);
  for(const [end,y] of [[1,.403],[-1,.525]]){
    assert.equal(visible(.05,y,end),trim);
    assert.equal(visible(.175,y,end),id==='dc5raunz'?trim:paint);
    assert.equal(visible(.05,y+.074,end),id==='dc5raunz'?paint:trim);
  }
  for(const [x,y] of [[.19,.45],[.05,.625],[.05,.32]])assert.equal(visible(x,y,-1),paint);
});

for(const id of ['dc5fl',...typeSModels])test(id+' has straight lower lenses, divided intakes and a narrow moulding below the plate',()=>{
  const {shell,paint}=models[id],shape=CAR_SHAPES[id];
  assert.notEqual(shape.mesh,CAR_SHAPES.dc5.mesh);
  const probe=bumperProbe(id),head=shell.userData.headlamps.head;
  const visible=(x,h,end)=>probe(x,h+(typeSModels.includes(id)?.01:0),end).object.material;
  const trim=shell.children[1].material,grille=visible(.28,.36,1);
  assert.equal(grille.color.getHex(),0x0b1016);
  for(const side of [-1,1]){
    for(const x of [.48,.60,.69])assert.equal(visible(side*x,.602,1),head);
    for(const x of [.423,.513,.603])assert.equal(visible(side*x,.762,-1),player.tail);
    for(const [x,m] of [[.12,trim],[.27,grille],[.42,paint],[.56,grille],[.72,paint]]){
      assert.equal(visible(side*x,.36,1),m,'front opening at '+x);
    }
    for(const x of [.15,.44,.68]){
      assert.equal(visible(side*x,.42,-1),trim);
      for(const y of [.405,.44])assert.equal(visible(side*x,y,-1),paint);
    }
    assert.equal(visible(side*.12,.59,-1),trim);
    assert.equal(visible(side*.12,.448,-1),paint);
    assert.equal(visible(side*.18,.52,-1),id==='dc5saunz'?trim:paint);
    assert.equal(visible(side*.20,.52,-1),paint);
    assert.equal(visible(side*.12,.38,-1),paint);
  }
});

test('lamp edges meet the painted facets and remain clear near every corner',()=>{
  const ray=new T.Raycaster();
  for(const id of [...swiftSport6MT,...miniHatches,'tour01',...vaModels,...fitModels,...golfModels,'focusrs',...toyota86,...toyotaHybrids,'gtir','evo3',...cp9aModels,'gryaris',...integraB18Models,...dc5Models,'ek9','fd2','fl5','sq7','grs184','majesta04','f60jcw',...efModels,'eg6',...roadsters,...f458s,'utility16','prado14','e90','e90323','f45tourer','x6mf96','m3g80','e46330ci','e46330cd','e82135i','e87120i','cl7','r53']){
    const {shell}=models[id],body=shell.children[0];
    shell.updateMatrixWorld(true);
    const edges=mesh=>{
      const p=mesh.geometry.attributes.position,all=new Map();
      for(let i=0;i<p.count;i+=3){
        const points=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(p,i+j));
        const normal=new T.Triangle(...points).getNormal(new T.Vector3());
        for(const [j,a] of points.entries()){
          const b=points[(j+1)%3],key=a.toArray()+'|'+b.toArray();
          all.set(key,{a,b,points,normal,reverse:b.toArray()+'|'+a.toArray()});
        }
      }
      return all;
    };
    const paint=edges(body);
    // The EF rear lenses butt against a fixed reflector. The upper edge
    // is a fold into the badge panel, or the CR-X's second window and trim.
    const ef=efModels.includes(id),efJoints=new Map();
    if(ef)for(const part of shell.children){
      const mat=part.material;
      if(part===shell.children[1]||mat?.roughness===.19||mat?.color.getHex()===0xe31e32)
        for(const [key,v] of edges(part))efJoints.set(key,{...v,material:mat});
    }

    // The 458 tail lamps and ZN6 fog lamps also meet the flush dark trim.
    if(f458s.includes(id)||id==='gt86')for(const [k,v] of edges(shell.children[1]))paint.set(k,v);
    // A lamp can meet all its neighbours even when the fender just outside it is open.
    if(id==='nb1'||id==='nb8'){
      const head=edges(shell.children.find(m=>m.material===shell.userData.headlamps.head));
      for(const {a,b,reverse} of paint.values()){
        if(Math.min(a.z,b.z)<1.49||Math.min(a.y,b.y)<.5)continue;
        assert.ok(paint.has(reverse)||head.has(reverse),id+' open nose at '+a.toArray());
      }
    }
    for(const sign of (roadsters.includes(id)||id==='x6mf96'||CAR_SHAPES[id].mesh)?[1,-1]:[1]){
      // The NA headlight stands on a separate pop-up housing.
      if(sign===1&&['na6','na8'].includes(id))continue;
      const material=sign===1?shell.userData.headlamps.head:player.tail;
      const lamp=shell.children.find(m=>m.material===material),lens=edges(lamp);
      for(const {a,b,points,normal,reverse} of lens.values()){
        if(lens.has(reverse))continue;
        const neighbour=efJoints.get(reverse);
        const adjacent=paint.get(reverse)??neighbour;
        const label=id+' lamp edge '+a.toArray();
        // SQ7 lenses terminate directly at the hood, bumper and fender folds.
        // The other cars have an inset coplanar paint border around each lens.
        assert.ok(adjacent,label+' disconnected');
        const inner=id==='ef8' ? .334 : .365,top=id==='ef8' ? .765 : .796;
        const efTop=ef&&sign<0&&[a,b].every(p=>Math.abs(p.y-top)<1e-5);
        const efInner=ef&&sign<0&&[a,b].every(p=>Math.abs(Math.abs(p.x)-inner)<1e-5);
        if(efTop||efInner){
          if(efInner)assert.equal(neighbour.material.color.getHex(),0xe31e32,label+' garnish');
          else if(id==='ef8'&&Math.abs((a.x+b.x)/2)<.51)assert.equal(neighbour.material.roughness,.19,label+' window');
          else if(id==='ef8'&&Math.abs((a.x+b.x)/2)<.69)assert.equal(neighbour.material,shell.children[1].material,label+' surround');
          else assert.ok(paint.has(reverse),label+' shoulder');
          assert.ok(adjacent.normal.angleTo(normal)<(efInner?6:20)*Math.PI/180,label+' fold');
          assert.ok(normal.x*Math.sign(a.x)>0&&normal.z<0,label+' inverted lens');
        }else if(id==='sq7'||swiftSport6MT.includes(id)){
          assert.ok(adjacent.normal.angleTo(normal)<Math.PI/3,label+' folded back');
          assert.ok(normal.x*Math.sign(a.x)>0&&normal.z*sign>0,label+' inverted lens');
        }else{
          assert.ok(paint.has(reverse),label+' missing painted edge');
          assert.ok(adjacent.normal.dot(normal)>.99999,label+' tilted');
        }
        const inside=points.reduce((sum,p)=>sum.add(p),new T.Vector3()).divideScalar(3);
        for(const p of [a,b]){
          const near=p.clone().lerp(inside,.05).applyMatrix4(lamp.matrixWorld);
          const lowerArc=sign<0&&ndModels.includes(id)&&near.y-shell.position.y<.66;
          const mx5=CAR_SHAPES[id].rearMesh;
          // The short high-mounted brake light in the flat centre panel
          // projects to a line at exactly 90 degrees. Test it up to 80.
          const stop=mx5&&sign<0&&Math.max(Math.abs(a.x),Math.abs(b.x))<.09;
          if(stop)assert.ok(Math.abs(normal.x)<1e-6,label+' flat stop lamp');
          const sweep=mx5||ef||id==='f60jcw'||swiftSport6MT.includes(id)||ndModels.includes(id)||ncModels.includes(id)||id==='sq7'||id==='s2000';
          for(const angle of (sweep?[0,15,35,50,65,80,90]:[0,35,90])){
            if(stop&&angle===90)continue;
            const theta=angle*Math.PI/180;
            // At the AP1 centre brake lamp a vertex may lie on x=0.
            // Aim from the side containing the sampled interior point.
            const view=new T.Vector3(Math.sign(p.x||near.x)*Math.sin(theta),0,sign*Math.cos(theta));
            ray.set(near.clone().add(view),view.negate());
            const hit=ray.intersectObjects(shell.children,true).find(h=>h.object.name!=='Rear indicator lenses');
            // Only the two lowest corners enter the ND recess in profile.
            // The outboard one disappears first as the camera turns.
            const covered=lowerArc&&(angle>=80||(angle===65&&Math.abs(near.x)>.43));
            if(covered){
              assert.ok(hit?.object===body&&hit.distance<1&&hit.distance>.85,label+' lens pocket at '+angle);
            }else assert.ok(hit?.object===lamp&&Math.abs(hit.distance-1)<1e-5,label+' obscured at '+angle);
          }
        }
      }

    }
  }
});

test('NA lids close flush, reverse in flight and follow the next daylight transition',()=>{
  for(const id of ['na6','na8']){
    const car=makeCar(id,true),p=car.popups,{shell,paint}=car.models[id];
    assert.equal(p.travel,0);
    const moving=shell.children.filter(part=>part.userData.popup);
    assert.equal(moving.length,4);
    const ray=new T.Raycaster();
    // The hinge and the outboard front corner lie on the same wing facet.
    const hinge=new T.Vector3(0,.728255,1.43);
    shell.updateMatrixWorld(true);
    for(const side of [-1,1]){
      for(const z of [1.55,1.60,1.66])for(const x of [.45,.522,.60]){
        ray.set(new T.Vector3(side*x,2,z),new T.Vector3(0,-1,0));
        const [hit]=ray.intersectObject(shell);
        assert.equal(hit.object.material,paint);
        assert.ok(hit.object.userData.popup);
        mm(hit.point.y,lerp(hinge.y*1000,636.21,(z-hinge.z)/(1.682324-hinge.z)),id+' flush lid');
      }
    }
    p.up=true;
    p.update(.23,false);
    assert.equal(p.travel,.5);
    assert.equal(p.beam,0);
    shell.updateMatrixWorld(true);
    for(const mesh of moving){
      assert.ok(mesh.localToWorld(hinge.clone()).distanceTo(hinge)<1e-6);
      assert.ok(Math.abs(mesh.rotation.x-CAR_SHAPES[id].bonnetMesh.closedAngle/2)<1e-6);
    }
    p.up=false;
    p.update(.115,false);
    assert.equal(p.travel,.25);
    p.update(.5,false);
    assert.equal(p.travel,0);
    for(let i=0;i<30;i++)p.update(1/60,true);
    assert.equal(p.travel,1);
    assert.equal(p.beam,1);
    p.up=false;
    p.update(.5,true);
    assert.equal(p.beam,0);
    p.update(.5,false);
    p.update(.5,true);
    assert.equal(p.travel,1);
    p.update(.5,false);
    assert.equal(p.travel,0);
  }
});

test('NA traffic lamps use the sky independently of the player hinge',()=>{
  const fleet=trafficMeshes({T,scene:new T.Scene(),models,shapes:CAR_SHAPES,capacity:2,shadow:new T.Texture(),ground:()=>0});
  const car={id:1,type:'na6',x:0,y:0,z:0,yaw:0,fx:0,fz:1,halfWidth:.8375,halfLength:2.02,style:0,edge:{from:0}};
  const pose=new T.Matrix4(),origin={x:0,z:0};
  try{
    for(const travel of [0,.5,1]){
      fleet.render([car],origin,0,1,travel);
      for(const part of ['head','popup-paint','popup-trim']){
        const m=fleet.meshes.find(o=>o.name==='Traffic na6 '+part);
        assert.equal(m.count,1);
        m.getMatrixAt(0,pose);
        assert.ok(Math.abs(pose.elements[5]-Math.cos((1-travel)*CAR_SHAPES.na6.bonnetMesh.closedAngle))<1e-6);
      }
      assert.equal(models.na6.shell.popups.travel,0);
    }
  }finally{fleet.dispose()}
});

test('NA beams originate in the raised round lamps, above the separate marker lenses',t=>{
  const ray=new T.Raycaster();
  for(const id of ['na6','na8']){
    const {shell}=models[id];
    if(shell.popups){
      shell.popups.setTravel(1);
      t.after(()=>{shell.popups.setTravel(0);shell.updateMatrixWorld(true)});
    }
    shell.updateMatrixWorld(true);
    const {head,center}=shell.userData.headlamps;
    mm(center.x,492,id+' offset');
    mm(center.y,733,id+' height');
    const lens=shell.children.find(m=>m.material===head);
    const bounds=new T.Box3().setFromObject(lens,true);
    mm(bounds.max.y-bounds.min.y,168,id+' diameter');
    for(const side of [-1,1]){
      const hit=(x,y)=>{
        ray.set(new T.Vector3(side*x,y,3),new T.Vector3(0,0,-1));
        return ray.intersectObject(shell)[0]?.object;
      };
      assert.equal(hit(center.x,center.y),lens);
      assert.notEqual(hit(center.x-.09,center.y),lens);
      const marker=hit(.51,.55);
      assert.ok(marker&&marker!==lens&&marker.material!==models[id].paint,id+' marker lens at '+side);
    }
  }
});

test('roadster shoulders stay planar from the arches to the lamp corners',()=>{
  const ray=new T.Raycaster();
  for(const id of roadsters){
    const body=models[id].shell.children[0],{position,normal}=body.geometry.attributes;
    body.updateWorldMatrix(true,false);
    for(let i=0;i<position.count;i+=3){
      const n=j=>new T.Vector3().fromBufferAttribute(normal,i+j);
      // Only the horizontal NC lid rolls continuously. Keep the flanks flat.
      if(ncModels.includes(id)&&[0,1,2].every(j=>position.getZ(i+j)<=-1.244&&
          Math.abs(position.getX(i+j))<.611&&position.getY(i+j)>.847&&n(j).y>.94))continue;
      assert.ok(n(0).equals(n(1))&&n(0).equals(n(2)),id+' softened paint');
    }
    const shape=CAR_SHAPES[id];
    for(const front of [false,true]){
      if(front&&!shape.noseProfile&&!shape.noseMesh)continue;
      const [z,,h,,drop]=shape.body.at(front?-2:1);
      // NA's rear shoulder now turns above the arch foot. Probe both
      // sides of the join to the lamp carrier, inside that last section.
      const span=shape.body[2][0]-z;
      const offsets=front?[-.03,-.005,.005,.012]:[Math.min(.07,.8*span),.03,-.01,-.032];
      for(const side of [-1,1])for(const y of [h-drop*.45,h-drop*.8,h-drop-.028]){
        let previous;
        for(const offset of offsets){
          ray.set(new T.Vector3(2*side,y,z+offset),new T.Vector3(-side,0,0));
          const [hit]=ray.intersectObject(body);
          assert.ok(hit,id+' open fender');
          if(previous)assert.ok(previous.angleTo(hit.face.normal)<.001,id+' pinched fender at '+[y,z+offset]);
          previous=hit.face.normal;
        }
      }
    }
  }
});

test('NA and NB keep the selected canvas through the full folding cycle',()=>{
  for(const id of ['na6','na8','nb1','nb8']){
    const {shell,roof,paint,driver}=models[id],top=shell.softTop;
    const series=CAR_SHAPES[id].fabricTop.series;
    const folded=shell.getObjectByName(series+' folded canvas');
    assert.equal(folded.material,roof);
    assert.notEqual(roof,paint);
    const original=roof.color.clone(),body=paint.color.clone();
    roof.color.setHex(0xbd9061);
    // Sample the closing operation in reverse so each frame can be
    // compared at the same elapsed time even with fractional durations.
    const duration=series==='NA'?4.832:4.032;
    top.toggle();
    const header=top.group.getObjectByName(series+' header');
    const positions=[];
    let previous=duration;
    for(let i=Math.floor(duration*60);i>=0;i--){
      top.update(previous-i/60);
      previous=i/60;
      positions[i]=header.position.clone();
    }
    assert.ok(top.closed&&!folded.parent.visible);
    const crown=top.group.getObjectByName(series+' canvas crown');
    assert.equal(crown.material,roof);
    const glass=top.group.getObjectByName(series+' rear glass').geometry.attributes.position;
    const door=top.group.getObjectByName(series+' door glass');
    const point=i=>new T.Vector3().fromBufferAttribute(glass,i);
    const distances=Array.from({length:glass.count},(_,i)=>point(0).distanceTo(point(i)));
    const boxes=[];
    driver.group.traverse(o=>{
      if(o.material===driver.helmet)boxes.push(new T.Box3().setFromObject(o,true));
    });
    const triangle=new T.Triangle();
    top.toggle();
    const start=header.position.clone(),screenTop=point(0).y;
    let maxHeight=0,vertical=false;
    for(let frame=0;top.moving;frame++){
      assert.ok(header.position.distanceTo(positions[frame])<1e-6,id+' reversed at '+frame);
      assert.equal(door.visible,frame<26);
      if(frame===65){
        if(series==='NA'){
          assert.ok(header.position.distanceTo(start)<1e-6);
          assert.ok(point(0).y<screenTop-.2);
        }else{
          assert.ok(header.position.y>start.y+.08);
          assert.ok(point(0).y<screenTop);
        }
      }
      if(series==='NB'&&frame===150){
        // The paired bows are still raised when the glass lies flat.
        // See the separate checks of the NB owner's photos 6 and 7.
        const centre=new Map(),p=crown.geometry.attributes.position;
        for(let i=0;i<p.count;i++)if(!p.getX(i))centre.set(p.getZ(i),new T.Vector3().fromBufferAttribute(p,i));
        const [last,previous]=[...centre.values()].sort((a,b)=>a.z-b.z);
        assert.ok(last.distanceTo(previous)<.045&&last.y>1.08,id+' rear bows slide together');
        const flat=new T.Box3().setFromBufferAttribute(glass);
        assert.ok(flat.max.y-flat.min.y<.005&&flat.min.y>.9,id+' backlight flat above shelf');
        const wire=top.group.getObjectByName('NB demister').geometry.attributes.position;
        for(let i=0;i<wire.count;i++)assert.ok(Math.abs(wire.getY(i)-flat.max.y)<1e-5);
      }
      maxHeight=Math.max(maxHeight,header.position.y);
      if(Math.abs(header.rotation.x+Math.PI/2)<.04)vertical=true;
      for(let i=0;i<glass.count;i++)assert.ok(Math.abs(point(0).distanceTo(point(i))-distances[i])<1e-6);
      top.group.updateMatrixWorld(true);
      top.group.traverseVisible(part=>{
        if(!part.isMesh)return;
        const {index,attributes:{position}}=part.geometry;
        for(let i=0;i<(index??position).count;i+=3){
          for(const [j,v] of [triangle.a,triangle.b,triangle.c].entries())
            v.fromBufferAttribute(position,index?index.getX(i+j):i+j).applyMatrix4(part.matrixWorld);
          assert.ok(!boxes.some(box=>box.intersectsTriangle(triangle)),id+' '+frame+' '+part.name);
        }
      });
      top.update(1/60);
    }
    assert.ok(vertical&&maxHeight>1.5&&header.rotation.x<-2.99);
    assert.ok(header.position.z<-1.09);
    assert.ok(!top.closed&&folded.parent.visible);
    assert.equal(folded.material.color.getHex(),0xbd9061);
    assert.ok(paint.color.equals(body));
    roof.color.copy(original);
  }
});

test('NA and NB folded tops follow the front notch and rear arc in the top drawings',()=>{
  const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
  for(const id of ['na6','na8','nb1','nb8']){
    const na=id.startsWith('na'),{shell}=models[id];
    const stack=shell.getObjectByName((na?'NA':'NB')+' folded canvas').parent;
    const scale=na?556/3.955:638/3.96,origin=na?284.35:15+1.935*scale;
    // Source pixel columns at increasing offsets from the vehicle centreline.
    const scans=na?[[0,386,458],[70,386,451],[90,365,434],[97,365,414]]:
      [[0,445,521],[80,445,513],[102,427,498],[110,427,482]];
    shell.updateMatrixWorld(true);
    for(const side of [-1,1])for(const [dy,start,end] of scans){
      const covered=u=>{
        ray.set(new T.Vector3(side*dy/scale,2,(origin-u)/scale),down);
        return ray.intersectObjects(shell.children,true)[0]?.object.parent===stack;
      };
      assert.ok(!covered(start-3)&&covered(start+3),id+' front edge at '+dy);
      assert.ok(covered(end-3)&&!covered(end+3),id+' rear edge at '+dy);
    }
  }
});

test('NA and NB leave a painted lip outside the folded canvas before the shoulder drops',()=>{
  const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
  for(const id of ['na6','na8','nb1','nb8']){
    const {shell,paint}=models[id],{folds}=CAR_SHAPES[id].fabricTop;
    shell.updateMatrixWorld(true);
    // Trace the forward flap and both bends on the way back to the rear deck.
    for(const side of [-1,1])for(let i=2;i<5;i++){
      const [z,x]=folds[i],[endZ,endX]=folds[i+1];
      for(let j=0;j<=16;j++){
        const width=x+(endX-x)*j/16,depth=z+(endZ-z)*j/16;
        ray.set(new T.Vector3(side*(width+8)/1000,2,depth/1000),down);
        const [hit]=ray.intersectObjects(shell.children,true);
        assert.ok(hit?.object.material===paint&&hit.face.normal.y>.94,id+' shoulder at '+depth);
      }
    }
  }
});

test('NB1 and NB2 folded tops taper into the painted deck in plan view',()=>{
  const ray=new T.Raycaster();
  for(const id of ['nb1','nb8']){
    const {shell,paint}=models[id];
    shell.updateMatrixWorld(true);
    const surface=(x,z)=>{
      ray.set(new T.Vector3(x,2,z),new T.Vector3(0,-1,0));
      return ray.intersectObjects(shell.children,true)[0];
    };
    const crest=surface(0,-.963);
    assert.ok(crest.point.y>.87&&crest.point.y<.925,id+' folded canvas crest');
    assert.notEqual(crest.object.material,paint);
    for(const side of [-1,1]){
      for(const [x,z] of [[.65,-.96],[.5,-1.14],[.25,-1.19]])
        assert.equal(surface(side*x,z).object.material,models[id].roof,id+' folded top');
      for(const [x,z] of [[.61,-1.14],[.25,-1.23]])
        assert.equal(surface(side*x,z).object.material,paint,id+' exposed deck');
    }
  }
});

test('NB headlight cutouts leave the inner bumper return and lower lip painted',()=>{
  const ray=new T.Raycaster();
  for(const id of ['nb1','nb8']){
    const {shell,paint}=models[id],head=shell.userData.headlamps.head;
    shell.updateMatrixWorld(true);
    for(const side of [-1,1]){
      // The inner lamp starts at x ≈ 410 mm. The neighbouring U-shaped
      // return continues under the lens at 527 mm, below its 551 mm sill.
      for(const [x,y,material] of [[.385,.59,paint],[.43,.59,head],[.465,.54,paint],[.465,.565,head]]){
        ray.set(new T.Vector3(side*x,y,3),new T.Vector3(0,0,-1));
        const [hit]=ray.intersectObjects(shell.children,true);
        assert.ok(hit?.object.material===material,id+' front lamp margin at '+[side*x,y]);
      }
    }
  }
});

test('NB1 and NB2 share the same monochrome headlight and tail lamp contours',()=>{
  const lensPoints=(id,front)=>{
    const {shell}=models[id];
    const material=front?shell.userData.headlamps.head:player.tail;
    const lamp=shell.children.find(m=>m.material===material);
    const p=lamp.geometry.attributes.position;
    lamp.updateWorldMatrix(true,false);
    const points=new Set();
    for(let i=0;i<p.count;i++){
      const v=new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(lamp.matrixWorld);
      points.add(v.toArray().join(','));
    }
    return points;
  };
  for(const front of [true,false]){
    assert.deepEqual(lensPoints('nb8',front),lensPoints('nb1',front),front?'headlights':'tail lamps');
  }
});

test('NB front wings flank a shallow bonnet bulge and the doors tuck in between the arches',()=>{
  const ray=new T.Raycaster();
  for(const id of ['nb1','nb8']){
    const body=models[id].shell.children[0];
    body.updateWorldMatrix(true,false);
    for(const side of [-1,1]){
      const height=x=>{
        ray.set(new T.Vector3(side*x,2,1.135),new T.Vector3(0,-1,0));
        return ray.intersectObject(body)[0].point.y;
      };
      const valley=height(.22);
      assert.ok(height(0)-valley>.004&&height(0)-valley<.008,id+' bonnet centre');
      assert.ok(height(.64)>valley+.03&&height(.64)<valley+.04,id+' raised front wing');
      const width=(y,z)=>{
        ray.set(new T.Vector3(side*2,y,z),new T.Vector3(-side,0,0));
        return Math.abs(ray.intersectObject(body)[0].point.x);
      };
      const waist=width(.68,0);
      for(const z of [-1.135,1.135])assert.ok(width(.68,z)>waist+.018,id+' tucked waist');
      assert.ok(width(.2,0)<waist-.05,id+' sill return');
    }
  }
});

test('NC quarter panels follow both sides of the factory plan without rescaling width',()=>{
  for(const [index,id] of ncModels.entries()){
    const {shell}=models[id];
    shell.updateMatrixWorld(true);
    const panels=shell.children.filter((p,i)=>i===0||p.material===shell.userData.headlamps.head||p.material===player.tail)
      .map(p=>p.geometry.attributes.position.clone().applyMatrix4(p.matrixWorld));
    const file=new URL('../reference/blueprints/Mazda-MX-5-NC'+(index+1)+'/docs/sections.csv',import.meta.url);
    const rows=readFileSync(file,'utf8').trim().split('\n').slice(1);
    assert.equal(rows.length,index?37:36);
    for(const row of rows){
      // Positive X is car left. Only the source columns are the target.
      const [z,,left,right]=row.split(',').map(Number);
      const cuts=panels.map(p=>outerPaintSection(p,z/1000));
      for(const [side,expected] of [right,left].entries()){
        const actual=1000*Math.max(...cuts.map(c=>c[side].width));
        // The 30th anniversary plan reads up to 878 mm for a 1720 mm car.
        assert.ok(Math.abs(actual-expected)<(index?14:21),id+' section '+z+' side '+side+' mm '+actual+' / '+expected);
      }
    }
  }
});

test('NC rear deck meets the closed top without moving the arches or lamp vertices',()=>{
  for(const [i,id] of ncModels.entries()){
    const original=[nc1Mesh,nc2Mesh,nc3Mesh][i],{mesh}=CAR_SHAPES[id];
    assert.deepEqual(mesh.tail,original.tail);
    const moved=[];
    for(let k=0;k<original.xyz.length;k+=3){
      const before=original.xyz.slice(k,k+3);
      if(before.some((v,j)=>v!==mesh.xyz[k+j]))moved.push(before);
    }
    assert.deepEqual(moved,[[582,950,-1350],[-582,950,-1350]],id+' only the soft-top landing moves');
    const car=makeCar(id,true);
    car.softTop.toggle();
    car.softTop.update(3);
    const roof=car.softTop.group;
    const rear=new T.Box3().setFromObject(roof.getObjectByName('NC rear glass'),true);
    const size=rear.getSize(new T.Vector3());
    assert.ok(Math.abs(size.y/size.z-.65)<.01,id+' rear pane pitch');
    const ray=new T.Raycaster();
    for(const x of [-.5,0,.5]){
      ray.set(new T.Vector3(x,2,-1.244),new T.Vector3(0,-1,0));
      const [cloth]=ray.intersectObject(roof,true);
      ray.ray.origin.z=-1.246;
      const [lid]=ray.intersectObject(car.models[id].shell.children[0]);
      assert.ok(Math.abs(cloth.point.y-lid.point.y)<.001&&Math.abs(lid.point.y-.934)<.001);
    }
  }
});

test('NC soft top folds with door and rear glass and clears helmet and roll hoops',()=>{
  for(const id of ncModels){
    const car=makeCar(id,true),{shell,driver}=car.models[id];
    const roof=car.softTop;
    assert.equal(roof.closed,false);
    const events=[];
    assert.equal(roof.toggle(state=>events.push(state)),true);
    assert.equal(roof.moving,true);
    assert.equal(roof.toggle(),undefined);
    roof.update(1);
    assert.equal(roof.closed,false);
    assert.deepEqual(events,[]);
    roof.update(2);
    assert.deepEqual(events,[true]);
    assert.equal(roof.closed,true);
    const top=roof.group;
    assert.equal(top.parent.userData.hideInHoodView,true);
    assert.ok(top.getObjectByName('NC door glass').material.transparent);
    assert.ok(top.getObjectByName('NC rear glass').material.transparent);
    shell.updateMatrixWorld(true);
    const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
    function clearance(x,y,z){
      ray.set(new T.Vector3(x,2,z),down);
      const [hit]=ray.intersectObject(top,true);
      assert.ok(hit&&hit.point.y>y+.004,id+' clearance at '+[x,y,z]);
    }
    for(const x of [-.418,-.184,.184,.418])clearance(x,1.137,-.881);
    driver.group.traverse(o=>{
      if(o.material!==driver.helmet)return;
      const p=o.geometry.attributes.position;
      for(let i=0;i<p.count;i++)clearance(p.getX(i),p.getY(i),p.getZ(i));
    });
    assert.equal(roof.toggle(state=>events.push(state)),false);
    const pane=top.getObjectByName('NC rear glass').geometry.attributes.position;
    const point=i=>new T.Vector3().fromBufferAttribute(pane,i);
    const distances=Array.from({length:pane.count},(_,i)=>point(0).distanceTo(point(i)));
    const obstacles=[-1,1].map(side=>new T.Box3().setFromCenterAndSize(
      new T.Vector3(.301*side,1.005,-.8385),new T.Vector3(.234,.264,.085)));
    driver.group.traverse(o=>{
      if(o.material===driver.helmet)obstacles.push(new T.Box3().setFromObject(o,true));
    });
    const triangle=new T.Triangle();
    for(let frame=1;frame<144;frame++){
      roof.update(1/60);
      assert.equal(roof.moving,true);
      assert.equal(top.getObjectByName('NC door glass').visible,frame<26);
      for(let i=0;i<pane.count;i++)assert.ok(Math.abs(point(0).distanceTo(point(i))-distances[i])<1e-6);
      for(const part of top.children){
        if(!part.visible)continue;
        const {index,attributes:{position}}=part.geometry;
        for(let i=0;i<index.count;i+=3){
          triangle.setFromAttributeAndIndices(position,index.getX(i),index.getX(i+1),index.getX(i+2));
          assert.ok(!obstacles.some(box=>box.intersectsTriangle(triangle)),id+' '+frame+' '+part.name);
        }
      }
    }
    assert.deepEqual(events,[true]);
    roof.update(1/60);
    assert.deepEqual(events,[true,false]);
    assert.equal(roof.closed,false);
    assert.equal(top.visible,false);
    roof.toggle();
    assert.equal(roof.group,top);
    assert.equal(top.visible,true);
  }
  const original=player.type;
  player.setType('nc1');
  const roof=player.softTop;
  roof.toggle(()=>assert.fail('stale roof notification'));
  roof.update(.8);
  player.setType(original);
  assert.equal(roof.moving,false);
  assert.equal(roof.closed,true);
  roof.toggle();
  roof.update(3);
  assert.equal(models.na6.shell.softTop.closed,false);
});

test('NC windscreen follows the side elevation and meets both sides of the cowl',()=>{
  const ray=new T.Raycaster();
  for(const [i,id] of ncModels.entries()){
    const {shell}=models[id],glass=shell.getObjectByName('Roadster curved windscreen');
    shell.updateMatrixWorld(true);
    // Leading glass edge on the NC1, NC2, NC3 drawings, in mm from mid-wheelbase.
    for(const [y,z] of [[1000,[382,395,396]],[1050,[293,304,305]],[1122,[158,172,174]]]){
      ray.set(new T.Vector3(0,y/1000,2),new T.Vector3(0,0,-1));
      const [hit]=ray.intersectObject(glass);
      assert.ok(hit&&Math.abs(hit.point.z*1000-z[i])<16,id+' windscreen at '+y+' mm');
    }
    const vertices=mesh=>{
      const p=mesh.geometry.attributes.position.clone().applyMatrix4(mesh.matrixWorld);
      return Array.from({length:p.count},(_,k)=>new T.Vector3().fromBufferAttribute(p,k));
    };
    const paint=vertices(shell.children[0]),pane=vertices(glass);
    for(const side of [-1,1]){
      const contacts=pane.filter(p=>p.x*side>0&&p.z>.5&&paint.some(q=>p.distanceTo(q)<1e-6));
      assert.ok(contacts.some(p=>Math.abs(p.x)<.25)&&contacts.some(p=>Math.abs(p.x)>.4),id+' cowl '+side);
    }
  }
});

test('NC and ND traffic keep the windscreen and any quarterlights in one double-sided pass',t=>{
  const fleet=trafficMeshes({T,models,shapes:CAR_SHAPES,scene:new T.Scene(),capacity:1,shadow:new T.Texture(),ground:()=>0});
  const at=(a,j)=>new T.Vector3().fromBufferAttribute(a,j);
  t.after(()=>fleet.dispose());
  for(const id of [...ncModels,...ndModels]){
    const car={x:0,y:0,z:0,type:id,fx:0,fz:1,pitch:0,yaw:0,style:0,edge:{from:0},halfWidth:.86,halfLength:2.05};
    fleet.render([car],car,0,0);
    const batch=fleet.meshes.find(m=>m.name==='Traffic '+id+' glass');
    assert.equal(batch.count,1);
    assert.equal(batch.material.side,T.DoubleSide);
    assert.ok(batch.material.forceSinglePass&&batch.material.transparent&&!batch.material.depthWrite);
    const {position,normal,color}=batch.geometry.attributes;
    assert.equal(color.itemSize,4);
    let start=0;
    const {shell}=models[id],panes=['Roadster curved windscreen'];
    if(ncModels.includes(id))panes.push('Roadster fixed quarter windows');
    if(ndCloth.includes(id))panes.push('ND folded glass');
    for(const name of panes){
      const pane=shell.getObjectByName(name),source=pane.geometry.attributes;
      for(let i=0;i<source.position.count;i++){
        assert.ok(at(position,start).distanceTo(at(source.position,i).add(shell.position))<1e-6,id+' '+name+' position');
        assert.ok(at(normal,start).distanceTo(at(source.normal,i))<1e-6,id+' '+name+' normal');
        assert.ok(Math.abs(color.getW(start)-pane.material.opacity)<1e-6,id+' '+name+' opacity');
        start++;
      }
    }
    assert.equal(start,position.count,id+' only window panes are translucent');
  }
});

test('NC arches, doors, boot lid and bumper keep continuous facets with sharp shoulder breaks',()=>{
  const ray=new T.Raycaster();
  for(const id of ncModels){
    const {shell}=models[id],body=shell.children[0];
    shell.updateMatrixWorld(true);
    const hit=(x,y,z,dx,dy,dz)=>{
      ray.set(new T.Vector3(x,y,z),new T.Vector3(dx,dy,dz));
      const [part]=ray.intersectObject(body);
      assert.ok(part,id+' missing paint at '+[x,y,z]);
      return part;
    };
    const plane=hits=>{
      const first=hits[0].face.normal;
      for(const h of hits)assert.ok(h.face.normal.angleTo(first)<.0001,id+' split panel at '+h.point.toArray());
      return first;
    };
    for(const s of [-1,1]){
      const edge=(y,z)=>hit(s*2,y,z,-s,0,0);
      const door=plane([-.63,-.28,.16,.62].map(z=>edge(.6,z)));
      const shoulder=plane([-.62,-.28,0,.32].map(z=>edge(.78,z)));
      assert.ok(door.angleTo(shoulder)>.55,id+' distinct door shoulder');
      const front=plane([.94,1.075,1.165,1.25].map(z=>edge(.71,z)));
      const rear=plane([-1,-1.095,-1.165,-1.26].map(z=>edge(.71,z)));
      assert.ok(front.y>.45&&rear.y>.28,id+' arches roll inwards above the tyres');
      // Follow the rear arch into the lamp. Each band has one normal across
      // its internal diagonals, with distinct creases at the bumper seam and lower edge.
      const wing=plane([edge(.7,-1.35),edge(.7,-1.46),edge(.77,-1.555),edge(.73,-1.64)]);
      const bumper=plane([edge(.475,-1.51),edge(.56,-1.55)]);
      const lower=plane([edge(.34,-1.55),edge(.30,-1.65)]);
      const wrap=plane([edge(.56,-1.72),edge(.45,-1.8),edge(.34,-1.76)]);
      assert.ok(wing.y>bumper.y+.20&&bumper.y>lower.y+.08,id+' rear arch folds');
      assert.ok(wrap.z<bumper.z-.08,id+' bumper turns into tail');
      const top=(x,z)=>hit(s*x,2,z,0,-1,0);
      // Broad planes run from the cowl to each lamp without diagonal ridges.
      const crown=plane([top(.02,.68),top(.12,.92),top(.09,1.23)]);
      const side=plane([top(.25,.72),top(.53,.67),top(.4,.94),top(.23,1.24),
        top(.68,1.14),top(.5,1.46),top(.63,1.43)]);
      const nose=plane([top(.04,1.43),top(.18,1.53),top(.23,1.66),top(.41,1.56)]);
      assert.ok(side.x*s>.09&&side.angleTo(crown)<.17&&nose.angleTo(crown)<.23,
        id+' shallow bonnet folds');
      assert.ok(front.angleTo(edge(.775,.7).face.normal)<.0001,id+' front arch to A-pillar');
      const rise=top(0,1.165).point.y-top(.315,1.165).point.y;
      assert.ok(rise>.02&&rise<.035,id+' raised bonnet centre');
      // Transverse bands stay level. The fall increases towards the lights.
      let last=0;
      for(const [z,y] of [[-1.35,.929],[-1.6,.912],[-1.8,.887],[-1.89,.863]]){
        const band=[.025,.26,.5].map(x=>top(x,z));
        const normal=plane(band);
        assert.ok(-normal.z>last&&band.every(h=>Math.abs(h.point.y-y)<.004),id+' lid at '+z);
        last=-normal.z;
      }
      plane([top(.635,-1.42),top(.6,-1.56),top(.567,-1.74),top(.544,-1.86)]);
      plane([.02,.18,.29,.32].map(x=>hit(s*x,.60,-3,0,0,1)));
      plane([.02,.18,.29,.32].map(x=>hit(s*x,.50,-3,0,0,1)));
    }
  }
});

test('NB and NC MX-5 front bumpers have different intakes on both sides',()=>{
  const ray=new T.Raycaster();
  const painted=(id,x,y)=>{
    const {shell,paint}=models[id];
    shell.updateMatrixWorld(true);
    ray.set(new T.Vector3(x,y,3),new T.Vector3(0,0,-1));
    const [hit]=ray.intersectObjects(shell.children,true);
    assert.ok(hit,id+' bumper surface');
    return hit.object.material===paint;
  };
  for(const side of [-1,1]){
    // The NB2 fog recesses sit low in the apron, below the main intake's upper edge.
    assert.ok(painted('nb1',side*.58,.31)&&!painted('nb8',side*.58,.31));
    assert.ok(painted('nb8',side*.58,.42)&&painted('nb8',side*.45,.33));
    // The early car has a wide smile with a flat top and a dipped lower edge.
    assert.ok(!painted('nb1',side*.05,.26)&&painted('nb1',side*.36,.26));
    assert.ok(!painted('nb1',side*.415,.35)&&painted('nb8',side*.415,.35));
    assert.ok(painted('nb1',side*.15,.412)&&!painted('nb8',side*.15,.412));
    assert.ok(painted('nb8',side*.15,.445)&&!painted('nb8',side*.15,.265));
    // NC1 has a narrow oval and round fog pockets. NC2's leaf-shaped
    // openings extend down and in, NC3's shorter ones stop above the split chin.
    for(const [x,y,expected] of [[.19,.269,[true,false,false]],[.68,.365,[true,false,false]],
                                [.515,.313,[true,false,true]],[.43,.195,[true,true,false]],
                                [.345,.23,[false,true,true]],[.362,.47,[true,false,false]]]){
      assert.deepEqual(ncModels.map(id=>painted(id,side*x,y)),expected,'NC apron '+[side,x,y]);
    }
  }
});

test('open roadsters have a clear cockpit, two seats, a glazed windscreen and outboard mirrors',()=>{
  const ray=new T.Raycaster();
  for(const id of roadsters){
    const model=ndRF.includes(id)?makeCar(id,true).models[id]:models[id];
    const {shell,driver}=model,shape=CAR_SHAPES[id];
    if(ndRF.includes(id)){
      assert.equal(shell.softTop.closed,true);
      shell.softTop.toggle();
      shell.softTop.settle();
    }
    shell.updateMatrixWorld(true);
    const body=shell.children.filter(node=>node!==driver.group);
    const hit=(x,y,z,dx,dy,dz)=>{
      ray.set(new T.Vector3(x,y,z),new T.Vector3(dx,dy,dz));
      return ray.intersectObjects(body,true)[0];
    };
    const bounds=new T.Box3().setFromObject(body[0],true);
    assert.ok(bounds.min.y>.1,id+' lower body clears the ground');
    const glass=hit(0,1.054,3,0,0,-1);
    assert.ok(glass?.object.material.transparent&&glass.object.material.opacity<1,id+' glazed screen');
    assert.ok(hit(0,2,-.38,0,-1,0)?.point.y<.65,id+' open between the seats');
    for(const side of [-1,1]){
      const seat=hit(.30*side,.958,0,0,0,-1);
      assert.ok(seat?.point.z<-.45&&seat.point.z>shape.cockpit[0],id+' seat '+side);
      const mirror=hit(side*(bounds.max.x+.028),shape.windscreen[0]+.062,1,0,0,-1);
      assert.ok(mirror?.point.z>-.1&&mirror.point.z<shape.cockpit[1],id+' mirror '+side);
    }
  }
});

test('from behind, open cars have the driver and steering column on the right, riders stay centred',()=>{
  const forward=new T.Vector3(0,0,1),right=forward.cross(new T.Vector3(0,1,0));
  for(const id of CAR_ORDER){
    const {driver}=models[id],shape=CAR_SHAPES[id];
    if(!shape.cockpit)continue;
    const centre=node=>new T.Box3().setFromObject(node,true).getCenter(new T.Vector3()).dot(right);
    const helmet=driver.group.children.find(n=>n.material===driver.helmet);
    if(shape.bike){
      mm(centre(helmet),0,id+' helmet');
      mm(centre(driver.group),0,id+' rider');
    }else{
      const seat=centre(helmet);
      assert.ok(seat>.2&&seat<shape.cockpit[2]-.2,id+' right seat');
      mm(centre(driver.group),seat*1000,id+' driver and arms');
      const column=driver.group.children.find(n=>new T.Box3().setFromObject(n,true).max.z>=shape.cockpit[1]-.001);
      assert.ok(column,id+' steering column reaches dashboard');
      mm(centre(column),seat*1000,id+' steering column');
    }
  }
});

test('the front caliper follows fork steering and suspension while the disc spins with the wheel',()=>{
  for(const id of CAR_ORDER.filter(id=>CAR_SPECS[id].bike)){
    const {wheels,wheelsGroup}=models[id],{brake,rotor,spin,pivot,fork}=wheels[0];
    assert.equal(brake.parent,fork,id);
    assert.equal(fork.parent,pivot,id);
    assert.equal(rotor.parent,spin,id);
    const {position}=brake.geometry.attributes;
    const sides=new Set();
    for(let i=0;i<position.count;i++){
      if(Math.hypot(position.getY(i),position.getZ(i))>.1)sides.add(Math.sign(position.getX(i)));
    }
    assert.equal(sides.size,CAR_SPECS[id].bike.singleFrontDisc?1:2,id);
    const point=mesh=>mesh.localToWorld(new T.Vector3(.05,.12,-.04));
    const start=point(brake),y=pivot.position.y;
    try{
      pivot.rotation.y=.32;
      pivot.position.y+=.032;
      const steered=point(brake),before=point(rotor);
      assert.ok(start.distanceTo(steered)>.03,id);
      spin.rotation.x=1.1;
      assert.ok(point(brake).distanceTo(steered)<1e-8,id);
      assert.ok(point(rotor).distanceTo(before)>.1,id);
    }finally{
      spin.rotation.x=pivot.rotation.y=0;
      pivot.position.y=y;
      wheelsGroup.updateMatrixWorld(true);
    }
  }
});

test('all alloy styles face outwards, with stationary brakes inside each barrel',()=>{
  const sim=game.simulation,id='e90',sp=CAR_SPECS[id],model=models[id],g=game.settings.setup[id];
  try{
    for(let style=0;style<sim.rimStyles.length;style++){
      // setIdx=4：rimStep=1 的 19 寸目录套件（胎宽步进解耦后，套件选择走 setIdx 而不是 wF/wR）
      Object.assign(g,{rimStyle:style,rimStep:1,setIdx:4,rimF:8.5,rimR:9});
      game.settings.upgrades[id].b=2;
      sim.applySpec(id);
      player.syncWheels(id);
      for(const [i,w] of model.wheels.entries()){
        assert.equal(w.wheelKey.split('/').at(-3),sim.wheelFace(sp,style));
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
    Object.assign(g,{rimStyle:0,rimStep:0,setIdx:0,rimF:0,rimR:0});
    game.settings.upgrades[id].b=0;
    sim.applySpec(id);
    player.syncWheels(id);
  }
});

test('free tyre width steps widen the visual tyre and the physics width together',()=>{
  const sim=game.simulation,id='e90',sp=CAR_SPECS[id],model=models[id],g=game.settings.setup[id];
  try{
    Object.assign(g,{wF:0,wR:0});
    sim.applySpec(id);player.syncWheels(id);
    const axleMm=sp.wheelFit.axles[0].mm,widthF0=model.wheels[0].width,widthR0=model.wheels[2].width,key0=model.wheels[0].wheelKey;
    assert.equal(sim.tyreWidthMm(id,'F'),axleMm);
    g.wF=2;
    sim.applySpec(id);player.syncWheels(id);
    // 自由胎宽：步数不被 installWheels 归一化写掉；物理宽度=已装胎面+步数；视觉橡胶同源 +20mm；后轴不受牵连
    assert.equal(g.wF,2);
    assert.equal(sim.tyreWidthMm(id,'F'),axleMm+20);
    assert.equal(sim.tyreWidthMm(id,'R'),sp.wheelFit.axles[1].mm);
    assert.notEqual(model.wheels[0].wheelKey,key0);
    mm(model.wheels[0].width-widthF0,20,'front tyre width');
    assert.equal(model.wheels[2].width,widthR0);
  }finally{
    Object.assign(g,{wF:0,wR:0});
    sim.applySpec(id);player.syncWheels(id);
  }
});

test('one driver rig serves the bicycle, motorcycle and roadster and tracks moving contact points',()=>{
  const {driver,cycle,wheels}=models.mtb;
  for(const id of ['mtb','monkey125','na8']){
    const d=models[id].driver;
    assert.equal(d.group.name,'Driver');
    assert.deepEqual(Object.keys(d.joints),Object.keys(driver.joints));
    assert.ok(d.group.children.some(m=>m.material===d.suit));
    assert.ok(d.group.children.some(m=>m.material===d.helmet));
    assert.equal(d.joints.limbs.length,2);
  }
  const snapshot=()=>driver.group.children.map(m=>m.geometry.attributes.position.array.slice());
  const start=snapshot();
  const update=car=>{cycle.update(car);driver.update(car)};
  try{
    for(let i=0;i<32;i++){
      const crank=i*Math.PI/16,steerAngle=.42*Math.sin(crank);
      wheels[0].pivot.position.y=.372+Math.sin(crank)*.035;
      wheels[1].pivot.position.y=.372+Math.cos(crank)*.035;
      update({crank,steerAngle,riderLean:{x:.7,y:-.25}});
      for(const {s,hand,foot,knee,hip} of driver.joints.limbs){
        const contact=cycle.contact(s);
        assert.ok(hand.distanceTo(contact.hand)<1e-6&&foot.distanceTo(contact.foot)<1e-6);
        assert.ok(knee.distanceTo(hip)>.37&&knee.distanceTo(foot)<.51);
      }
      for(const row of snapshot())assert.ok(row.every(Number.isFinite));
    }
    assert.notDeepEqual(snapshot(),start);
  }finally{
    for(const w of wheels)w.pivot.position.y=w.radius;
    update({});
  }
  const after=snapshot();
  assert.ok(after.every((row,i)=>row.every((x,j)=>Math.abs(x-start[i][j])<1e-6)));
});

test('A3 rally keeps the flared shell, plain red panels and both wing decks with a centre exhaust',()=>{
  const {shell,factoryWing,paint,roof}=models.a3rally;
  const {mesh}=CAR_SHAPES.a3rally;
  const bounds=new T.Box3().setFromObject(shell.children[0],true);
  mm(bounds.max.x-bounds.min.x,1970,'A3 flare width');
  mm(bounds.max.z-bounds.min.z,4343,'A3 shell length');
  let triangles=0;
  shell.traverse(o=>{if(o.isMesh)triangles+=(o.geometry.index??o.geometry.attributes.position).count/3});
  assert.equal(triangles,742);
  assert.equal(factoryWing.parent,shell);
  assert.notEqual(factoryWing.material,paint);
  const wing=new T.Raycaster(new T.Vector3(.25,2,-2),new T.Vector3(0,-1,0));
  assert.equal(wing.intersectObject(factoryWing).length,2);
  // At the back of the stripe the rear door steps out, then dips into the duct.
  shell.updateMatrixWorld(true);
  for(const side of [-1,1]){
    const flank=(y,z)=>new T.Raycaster(new T.Vector3(side*1.2,y,z),new T.Vector3(-side,0,0))
      .intersectObject(shell.children[0])[0].point.x*side;
    assert.ok(flank(.6,-.535)<.9 && flank(.6,-.565)>.91);
    assert.ok(flank(.6,-.635)>.95 && flank(.6,-.873)<.945);
    assert.ok(flank(.3,-.6)>.97);
  }
  // The central intake is one solid colour, including the former badge position.
  for(const [x,y] of [[0,.647],[.22,.42],[-.22,.42]]){
    const ray=new T.Raycaster(new T.Vector3(x,y,3),new T.Vector3(0,0,-1));
    const {material}=ray.intersectObject(shell)[0].object;
    assert.equal(material.map,null);
    assert.equal(material.color.getHex(),0x0b1016);
  }
  const reds=shell.children.filter(o=>o.material?.color.getHex()===0xe31e32);
  assert.equal(reds.length,2);
  for(const part of reds){
    assert.notEqual(part.material,roof);
    const key=part.userData.hideInHoodView?'roofRed':'red';
    assert.equal(part.geometry.attributes.position.count,mesh[key].length);
  }
});

test('A3 rally retains the five-door Sportback glass outline and unobstructed lamps',()=>{
  const {sideGlass,mesh,frontIndicator,rearIndicator,headCenter}=CAR_SHAPES.a3rally;
  const {shell}=models.a3rally;
  const {head}=shell.userData.headlamps;
  const pt=([z,y])=>new T.Vector3(z,y,0);
  const ring=sideGlass.map(([z,y])=>pt([z*1000,y*1000]));
  const edges=ring.map((a,i)=>new T.Line3(a,ring[(i+1)%ring.length]));
  // Outer gasket landmarks on the March 2024 Sportback drawing, in mm.
  for(const ref of [[830,920],[541,1137],[369,1228],[148,1309],[-366,1348],[-776,1328],
    [-1097,1285],[-1239,1196],[-1386,1026],[-1118,1008],[-551,995],[-104,978],[319,956]]){
    const q=pt(ref);
    assert.ok(edges.some(e=>e.closestPointToPoint(q,true,new T.Vector3()).distanceTo(q)<10),'window '+ref);
  }
  // The roof tapers in plan even though the arches widen. Match the side
  // gasket, base of the rear screen and front corners to the stock top view.
  const plan=[[826,777],[621,718],[241,635],[-80,599],[-679,584],[-1140,590],
    [-1358,681],[-1364,708],[-263,779],[-1771,619],[882,738]];
  shell.updateMatrixWorld(true);
  for(const s of [-1,1]){
    for(const [z,x] of plan)assert.ok(mesh.glass.some(i=>
      Math.abs(mesh.xyz[3*i]*s-x)<10&&Math.abs(mesh.xyz[3*i+2]-z)<35),'plan glass '+[s*x,z]);
    for(const p of ring)assert.ok(mesh.glass.some(i=>mesh.xyz[3*i]*s>0&&
      Math.abs(mesh.xyz[3*i+2]-p.x)<.01&&Math.abs(mesh.xyz[3*i+1]-p.y)<.01),'actual side glazing');
    // The brow, inner lens and downward outer step all use the same white lamp.
    assert.equal(head.color.getHex(),0xffffff);
    for(const [x,y] of [[.57,.718],[.645,.648],[.78,.585]]){
      const ray=new T.Raycaster(new T.Vector3(s*x,y,3),new T.Vector3(0,0,-1));
      assert.equal(ray.intersectObject(shell)[0].object.material,head,'solid A3 lens');
    }
    for(const [x,y,z] of [headCenter,frontIndicator,rearIndicator]){
      const end=Math.sign(z);
      const ray=new T.Raycaster(new T.Vector3(s*x,y,3*end),new T.Vector3(0,0,-end));
      const hit=ray.intersectObject(shell)[0];
      assert.equal(hit.object.material,end>0?head:player.tail);
      mm(hit.point.z,z*1000,'A3 lamp on the lens');
    }
  }
});

test('A3 door colours leave the paint exposed in the garage and in traffic',()=>{
  const {shell,paint}=models.a3rally;
  const trim=shell.children.find(o=>o.material.map?.isDataTexture);
  const {map,alphaTest}=trim.material;
  assert.ok(alphaTest>0&&alphaTest<1);
  assert.notEqual(trim.material,paint);
  assert.equal(trim.material.color.getHex(),0xffffff);
  const {data,width,height}=map.image;
  assert.deepEqual([...data.slice(0,4)],[255,255,255,255]);
  shell.updateMatrixWorld(true);
  for(const s of [-1,1]){
    const pixel=(z,y)=>{
      const hit=new T.Raycaster(new T.Vector3(s*2,y,z),new T.Vector3(-s,0,0)).intersectObject(trim)[0];
      const i=4*(Math.floor(hit.uv.x*width)+width*Math.floor(hit.uv.y*height));
      return [...data.slice(i,i+4)];
    };
    assert.equal(pixel(.57,.45)[3],0,'bare door skin');
    assert.deepEqual(pixel(-.18,.68),[227,30,50,255],'diagonal red band');
  }
  const fleet=trafficMeshes({T,models,shapes:CAR_SHAPES,scene:new T.Scene(),capacity:1,shadow:new T.Texture(),ground:()=>0});
  try{
    const car={x:0,y:0,z:0,type:'a3rally',fx:0,fz:1,pitch:0,yaw:0,style:0,edge:{from:0},halfWidth:1,halfLength:2.5};
    fleet.render([car],car,0,0);
    const batch=fleet.meshes.find(m=>m.name==='Traffic a3rally trim');
    assert.equal(batch.material.map,map);
    assert.equal(batch.material.alphaTest,alphaTest);
    const src=trim.geometry.attributes.uv.array,dst=batch.geometry.attributes.uv.array;
    assert.deepEqual(dst.subarray(0,src.length),src);
    assert.ok(dst.subarray(src.length).every(v=>v===0));
  }finally{fleet.dispose()}
});

test('NC RS RHT clears the occupants through a reversible 12-second cycle',()=>{
  for(const [i,id] of ['nc1rht','nc2rht','nc3rht'].entries()){
    const base=ncModels[i],stock=CAR_SPECS[base],sp=CAR_SPECS[id];
    assert.equal(sp.mass,[1140,1150,1160][i]);
    assert.ok(sp.cgHeight>stock.cgHeight&&sp.wdF<stock.wdF);
    assert.deepEqual(sp.gears,stock.gears);
    assert.notEqual(sp.gears,stock.gears);
    assert.deepEqual(sp.torqueCurve,stock.torqueCurve);
    assert.deepEqual(CAR_SHAPES[id].mesh.tail,CAR_SHAPES[base].mesh.tail);
    const car=makeCar(id,true),{shell,driver,roof:paint}=car.models[id];
    const top=car.softTop,{group,deck}=top,events=[];
    const panels=['front','middle','rear window'].map(n=>group.getObjectByName('RHT '+n));
    assert.equal(panels[0].children[0].material,paint);
    assert.ok(top.closed);
    assert.equal(top.toggle(v=>events.push(v)),false);
    assert.equal(top.toggle(),undefined);
    shell.updateMatrixWorld(true);
    // Bound the real hoop segments, including the outward flare of
    // the feet. The old solid headrest boxes missed the outer legs.
    const keepOut=[];
    const hoops=shell.getObjectByName('NC roll hoops');
    const pos=hoops.geometry.attributes.position;
    for(let k=0;k<pos.count;k+=3){
      const box=new T.Box3();
      for(let i=k;i<k+3;i++)box.expandByPoint(new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(hoops.matrixWorld));
      keepOut.push(box.expandByScalar(.005));
    }
    driver.group.traverse(node=>{
      if(node.material===driver.helmet)keepOut.push(new T.Box3().setFromObject(node,true));
    });
    const tri=new T.Triangle(),trace=[];
    for(let frame=1;frame<=720;frame++){
      top.update(1/60);
      group.updateMatrixWorld(true);
      assert.equal(top.moving,frame<720);
      if(frame<=180)assert.equal(panels[0].position.length(),0);
      if(frame>=180&&frame<=540)assert.ok(deck.position.y>.44);
      // The glass passes through vertical, then tucks lower edge first
      // toward the seats. Compare the centre of each edge in car space.
      if(frame===330||frame===360||frame===530){
        const upper=new T.Vector3(0,1.206,-.736).applyMatrix4(panels[2].matrix);
        const lower=new T.Vector3(0,.988,-1.124).applyMatrix4(panels[2].matrix);
        if(frame===330)assert.ok(upper.y-lower.y>.42&&Math.abs(upper.z-lower.z)<.12,id);
        if(frame===360)assert.ok(lower.z>upper.z&&lower.y<upper.y,id);
        if(frame===530)assert.ok(lower.z-upper.z>.42&&Math.abs(upper.y-lower.y)<.09,id);
      }
      if(frame>=540)assert.ok(panels.every(node=>!node.visible));
      trace.push(panels.map(node=>node.matrixWorld.clone()));
      for(const panel of panels)panel.traverseVisible(node=>{
        if(!node.isMesh)return;
        const {index,attributes:{position}}=node.geometry;
        for(let k=0;k<index.count;k+=3){
          tri.setFromAttributeAndIndices(position,index.getX(k),index.getX(k+1),index.getX(k+2));
          for(const v of [tri.a,tri.b,tri.c])v.applyMatrix4(node.matrixWorld);
          assert.ok(!keepOut.some(box=>box.intersectsTriangle(tri)),id+' '+panel.name+' '+frame);
        }
      });
    }
    assert.deepEqual(events,[false]);
    assert.equal(deck.position.length(),0);
    top.toggle(v=>events.push(v));
    for(let frame=1;frame<720;frame++){
      top.update(1/60);
      group.updateMatrixWorld(true);
      for(const [j,node] of panels.entries()){
        const expected=trace[719-frame][j].elements;
        assert.ok(node.matrixWorld.elements.every((v,k)=>Math.abs(v-expected[k])<1e-7));
      }
    }
    top.update(1/60);
    assert.deepEqual(events,[false,true]);
    assert.ok(top.closed&&!top.moving);
  }
});

test('NC RHT keeps broad flat facets across the rear wing and tonneau',()=>{
  for(const id of ['nc1rht','nc2rht','nc3rht']){
    const car=makeCar(id,true),{shell}=car.models[id],{deck}=car.softTop;
    shell.updateMatrixWorld(true);
    for(const sign of [-1,1]){
      function check(mesh,samples){
        const normals=samples.map(([x,d])=>{
          const ray=new T.Raycaster(new T.Vector3(sign*x,2,-d),new T.Vector3(0,-1,0));
          const [hit]=ray.intersectObject(mesh);
          assert.ok(hit,id+' missing panel at '+[x,d]);
          return hit.face.normal;
        });
        for(const n of normals)assert.ok(n.angleTo(normals[0])<.001,id+' diagonal crease at '+samples[0]);
      }
      check(shell.children[0],[[.717,.84],[.7,1.06],[.66,1.26]]);
      check(shell.children[0],[[.643,1.45],[.61,1.57],[.57,1.74],[.55,1.85]]);
      check(deck,[[.05,1.18],[.18,1.27],[.32,1.31]]);
      check(deck,[[.38,1.16],[.49,1.15],[.54,1.22]]);
      check(deck,[[.03,1.39],[.45,1.39],[.53,1.41]]);
    }
  }
});

test('NC fabric, hard panels, seals and deck keep flat normals throughout folding',()=>{
  for(const id of [...ncModels,'nc1rht','nc2rht','nc3rht']){
    const top=makeCar(id,true).softTop;
    if(!top.closed){top.toggle();top.update(3)}
    const duration=top.deck?12:2.4;
    top.toggle();
    for(let frame=0;frame<=24;frame++){
      if(frame)top.update(duration/24);
      top.group.traverseVisible(node=>{
        if(!node.isMesh||node.material.transparent)return;
        const {index,attributes:{normal}}=node.geometry;
        const a=new T.Vector3(),b=new T.Vector3();
        for(let k=0;k<index.count;k+=3){
          a.fromBufferAttribute(normal,index.getX(k));
          for(let j=1;j<3;j++){
            b.fromBufferAttribute(normal,index.getX(k+j));
            assert.ok(a.equals(b),id+' '+node.name+' softened at frame '+frame);
          }
        }
      });
    }
  }
});

test('NA and NB share rigid DHT panels, park moving fabric and restore the original controller',()=>{
  game.settings.appearance??={};
  const previous=player.type,rigid=new Map();
  for(const [i,id] of ['na6','na8','nb1','nb8'].entries()){
    player.setType(id);
    const {shell,roof,paint}=models[id],fabric=player.softTop;
    const saved=game.settings.appearance[id];
    try{
      if(i){
        fabric.toggle(i===1?undefined:()=>assert.fail('obsolete roof callback'));
        fabric.update(i===1?6:1);
      }
      game.settings.appearance[id]={dht:true};
      player.syncHardtop(id);
      assert.ok(!player.softTop&&!fabric.closed&&!fabric.moving);
      const hard=shell.dht,coat=hard.getObjectByName('DHT shell').material;
      assert.equal(coat,shell.hardtopPaint);
      assert.notEqual(coat,roof);
      assert.notEqual(coat,paint);
      assert.equal(hard.getObjectByName('DHT pillars').material,coat);
      assert.ok(hard.getObjectByName('DHT rear glass').material.transparent);
      const origin=new T.Vector3(...CAR_SHAPES[id].windscreenMesh.header[0]).multiplyScalar(.001);
      for(const name of ['DHT shell','DHT pillars','DHT rear glass']){
        const p=hard.getObjectByName(name).geometry.attributes.position;
        const points=Array.from({length:p.count},(_,j)=>new T.Vector3().fromBufferAttribute(p,j).sub(origin));
        if(!i)rigid.set(name,points);
        else points.forEach((v,j)=>assert.ok(v.distanceTo(rigid.get(name)[j])<1e-6,name));
      }
      player.setType('e90');
      player.setType(id);
      assert.ok(shell.dht===hard&&hard.parent&&!player.softTop);
      delete game.settings.appearance[id];
      player.syncHardtop(id);
      assert.ok(!hard.parent&&player.softTop===fabric);
      for(const closed of [true,false]){
        fabric.toggle();
        fabric.update(6);
        assert.equal(fabric.closed,closed);
      }
    }finally{
      if(saved)game.settings.appearance[id]=saved;
      else delete game.settings.appearance[id];
      player.syncHardtop(id);
      player.setType(previous);
    }
  }
});

test('NC detachable shell stows the soft top and leaves PRHT models alone',()=>{
  game.settings.appearance??={};
  const previous=player.type;
  for(const [i,id] of ncModels.entries()){
    player.setType(id);
    const {shell,roof}=models[id],fabric=player.softTop;
    const saved=game.settings.appearance[id];
    try{
      if(i===1){fabric.toggle();fabric.update(3)}
      if(i===2){fabric.toggle(()=>assert.fail('stale folding notification'));fabric.update(1)}
      game.settings.appearance[id]={dht:true};
      player.syncHardtop(id);
      const dht=shell.dht;
      assert.ok(dht.parent&&!player.softTop&&!fabric.closed&&!fabric.moving);
      assert.equal(dht.getObjectByName('DHT shell').material,roof);
      assert.ok(dht.getObjectByName('DHT rear glass').material.transparent);
      player.setType('nc'+(i+1)+'rht');
      assert.ok(player.softTop.deck);
      player.setType(id);
      assert.equal(player.softTop,undefined);
      assert.equal(shell.dht,dht);
      delete game.settings.appearance[id];
      player.syncHardtop(id);
      assert.equal(dht.parent,null);
      assert.equal(player.softTop,fabric);
      assert.equal(fabric.toggle(),true);
      fabric.update(3);
      assert.ok(fabric.closed);
      fabric.toggle();
      fabric.update(3);
    }finally{
      if(saved)game.settings.appearance[id]=saved;
      else delete game.settings.appearance[id];
      player.syncHardtop(id);
      player.setType(previous);
    }
  }
});

test('NC closed roofs match Mazda rear projections and share the painted deck edge',()=>{
  // 2013 Japan spec pp.6–7. Visible opening in rear elevation, not glass blank size.
  for(const id of [...ncModels,'nc1rht','nc2rht','nc3rht']){
    const car=makeCar(id,true),top=car.softTop,{shell}=car.models[id];
    const hard=!!top.deck;
    if(!hard){top.toggle();top.update(3)}
    shell.updateMatrixWorld(true);
    const pane=top.group.getObjectByName(hard?'RHT rear glass':'NC rear glass');
    const size=new T.Box3().setFromObject(pane,true).getSize(new T.Vector3());
    assert.ok(Math.abs(size.x-(hard?1.07:.826))<.01,id+' rear width');
    assert.ok(Math.abs(size.y-(hard?.25:.17))<.01,id+' projected height');
    if(hard){
      // A single highest point would reintroduce a peak at the mirror seam.
      const p=pane.geometry.attributes.position;
      const topY=Math.max(...Array.from({length:p.count},(_,i)=>p.getY(i)));
      const band=new T.Box3();
      for(let i=0;i<p.count;i++)if(Math.abs(p.getY(i)-topY)<1e-5)
        band.expandByPoint(new T.Vector3().fromBufferAttribute(p,i));
      assert.ok(band.min.x<=-.12&&band.max.x>=.12&&band.max.z-band.min.z<.001,id+' level rear header');
      // In plan the clear opening runs almost straight to the outer
      // shoulder before turning towards the rear of the car.
      assert.ok(band.max.z>-.76&&band.max.z<-.71,id+' RHT top view');
      const shoulders=new T.Box3();
      for(let i=0;i<p.count;i++)if(p.getY(i)>1.18&&p.getZ(i)>-.78)
        shoulders.expandByPoint(new T.Vector3().fromBufferAttribute(p,i));
      assert.ok(shoulders.min.x<-.37&&shoulders.max.x>.37,id+' RHT upper corners');
    }
    // Every edge along the tonneau / wing join must occur twice. A
    // projected overlap could otherwise mask a slit at oblique angles.
    const edges=new Map(),v=new T.Vector3();
    function collect(node){
      if(!node.isMesh||node.material.transparent)return;
      // Ignore the vertical rubber return below the painted RHT lid.
      if(hard&&node.material!==car.models[id].paint&&node.material!==car.models[id].roof)return;
      const {index,attributes:{position}}=node.geometry;
      const key=i=>v.fromBufferAttribute(position,index?index.getX(i):i)
        .applyMatrix4(node.matrixWorld).toArray().map(x=>Math.round(x*100000)).join();
      for(let i=0;i<(index?.count??position.count);i+=3){
        for(let j=0;j<3;j++){
          const pair=[key(i+j),key(i+(j+1)%3)].sort().join('|');
          edges.set(pair,(edges.get(pair)??0)+1);
        }
      }
    }
    collect(shell.children[0]);
    top.group.traverseVisible(collect);
    for(const sign of [1,-1]){
      const path=hard?[[727,865,-645],[656.23,907,-888],[584.63,951,-1220],[592,951,-1430]]:
        [[727,865,-645],[610.13,934,-1245]];
      const keys=path.map(([x,y,z])=>[Math.round(sign*x*100),y*100,z*100].join());
      for(let i=1;i<keys.length;i++){
        const edge=[keys[i-1],keys[i]].sort().join('|');
        assert.equal(edges.get(edge),2,id+' '+edge);
      }
    }
  }
});

test('NC hoop openings, hardtop catches and independent high brake lights',()=>{
  const {makeCar}=createCarObject({
    game,settings:game.settings,CAR_ORDER,CAR_SPECS,resetPowertrain,
    carColorOf:()=>0xffffff,contactShadow:()=>new T.Texture(),contactHeight:()=>0
  });
  for(const id of [...ncModels,'nc1rht','nc2rht','nc3rht']){
    const car=makeCar(id,true),{shell}=car.models[id],deck=car.softTop.deck;
    const backs=shell.getObjectByName('NC hoop backs');
    const lamp=shell.getObjectByName(deck?'RHT high stop lamp':'NC high stop lamp');
    assert.equal(lamp.material,shell.stopLamp);
    if(deck)assert.equal(lamp.parent,deck);
    else{
      shell.fitHardtop(true);
      assert.ok(shell.dht.getObjectByName('DHT rear catches'));
      const box=new T.Box3().setFromObject(shell.dht.getObjectByName('DHT rear glass'),true);
      // The wraparound pane reaches forward of the boot, almost down
      // to the belt, while the middle stays over the boot edge.
      assert.ok(box.max.x>.61&&box.max.z>-.89&&box.min.y<.945);
      const pos=shell.dht.getObjectByName('DHT rear glass').geometry.attributes.position;
      for(const side of [-1,1]){
        const corner=Array.from({length:pos.count},(_,i)=>new T.Vector3().fromBufferAttribute(pos,i))
          .find(p=>side*p.x>.61&&p.y<.945);
        assert.ok(corner&&corner.z>-1.10,id+' DHT lower corner');
      }
      assert.ok(shell.getObjectByName('NC high stop lamp')===lamp);
    }
    shell.updateMatrixWorld(true);
    for(const x of [-.344,.344]){
      const ray=new T.Raycaster(new T.Vector3(x,1,-2),new T.Vector3(0,0,1));
      assert.equal(ray.intersectObject(backs).length,0);
      ray.ray.origin.y=1.09;
      assert.ok(ray.intersectObject(backs).length);
    }
    assert.equal(shell.stopLamp.emissiveIntensity,0);
    car.updateVisual(.04,{brake:1});
    assert.ok(shell.stopLamp.emissiveIntensity>2);
    for(let i=0;i<10;i++)car.updateVisual(.04,{brake:0});
    assert.ok(shell.stopLamp.emissiveIntensity<.001);
  }
});

test('NC roof leading edges meet the windscreen crease and keep a narrow side seal',()=>{
  for(const id of [...ncModels,'nc1rht','nc2rht','nc3rht']){
    const car=makeCar(id,true),{shell}=car.models[id],top=car.softTop;
    if(!top.closed){top.toggle();top.settle()}
    const check=(roof,label)=>{
      shell.updateMatrixWorld(true);
      const frame=shell.getObjectByName('Roadster windscreen frame');
      const glass=roof.getObjectByName(label+' door glass');
      const point=new T.Vector3(),tri=new T.Triangle();
      function distance(mesh){
        let nearest=Infinity;
        mesh.traverseVisible(node=>{
          if(!node.isMesh||node.material.transparent)return;
          const {index,attributes:{position:p}}=node.geometry;
          const at=i=>index?index.getX(i):i;
          for(let i=0;i<(index??p).count;i+=3){
            tri.setFromAttributeAndIndices(p,at(i),at(i+1),at(i+2));
            nearest=Math.min(nearest,tri.closestPointToPoint(point,new T.Vector3()).distanceTo(point));
          }
        });
        return nearest;
      }
      // Check the longitudinal planes just off centre on a closed car.
      const sample=d=>new T.Raycaster(new T.Vector3(.025,2,-d/1000),new T.Vector3(0,-1,0))
        .intersectObjects([frame,roof],true)[0].point.y*1000;
      const angle=(a,b)=>Math.atan2(sample(b)-sample(a),b-a)*180/Math.PI;
      const header=angle(0,40),lead=angle(50,120),crown=angle(135,230);
      assert.ok(header>20&&header<24&&lead>7&&lead<10&&crown>=0&&crown<5,id+' '+label+' front slopes');
      for(const side of [-1,1]){
        const crease=[[0,1230,-42],[506,1214,-47],[591.928,1147.611,-90]]
          .map(([x,y,z])=>new T.Vector3(side*x,y,z).multiplyScalar(.001));
        for(let i=1;i<crease.length;i++)for(const t of [0,.25,.5,.75,1]){
          point.lerpVectors(crease[i-1],crease[i],t);
          assert.ok(distance(frame)<1e-6&&distance(roof)<1e-6,id+' '+label+' windscreen join');
        }
        for(const depth of [.2,.35,.5]){
          const ray=new T.Raycaster(new T.Vector3(side*2,1.1,-depth),new T.Vector3(-side,0,0));
          function materialAt(y){
            ray.ray.origin.y=y;
            return ray.intersectObject(roof,true)[0]?.object;
          }
          let y=1.1;
          while(y<1.2&&materialAt(y)===glass)y+=.001;
          const seal=materialAt(y);
          assert.ok(seal&&y>1.13&&y<1.17,id+' '+label+' glass edge');
          let width=0;
          while(width<30&&materialAt(y+width*.001)===seal)width++;
          assert.ok(width>=6&&width<=10,id+' '+label+' seal '+width+' mm');
        }
      }
    };
    check(top.group,top.deck?'RHT':'NC');
    if(!top.deck){shell.fitHardtop(true);check(shell.dht,'DHT')}
  }
});

test('BNR32 assembled side elevation and plan taper follow the DXF sections',()=>{
  const mesh=CAR_SHAPES.r32.mesh;
  const profile=JSON.parse(readFileSync(new URL('../reference/blueprints/Nissan-Skyline-BNR32/docs/profile.json',import.meta.url)));
  const skin=['paint','trim','roof','frame','wing','glass'].flatMap(k=>mesh[k]);
  function section(z,indices){
    const xs=[],ys=[];
    for(let i=0;i<indices.length;i++){
      const j=i%3===2?i-2:i+1;
      const a=3*indices[i],b=3*indices[j],p=mesh.xyz;
      if((p[a+2]<z)===(p[b+2]<z))continue;
      const t=(z-p[a+2])/(p[b+2]-p[a+2]);
      xs.push(lerp(p[a],p[b],t));
      ys.push(lerp(p[a+1],p[b+1],t));
    }
    return [Math.min(...ys),Math.max(...ys),Math.min(...xs),Math.max(...xs)];
  }
  // BNR32-2 and BNR32-3 DXF blocks, millimetres from the axle midpoint.
  assert.equal(profile.length,91);
  for(const [z,y,x] of profile){
    const [,top,left,right]=section(z,skin);
    assert.ok(Math.abs(top-y)<=20,'R32 upper edge at '+z+' height '+top);
    assert.ok(Math.max(Math.abs(left+x),Math.abs(right-x))<=20,'R32 half-width at '+z+' left/right '+[left,right]);
  }
  // Follow the painted rocker, excluding visible underbody and exhaust hardware.
  for(const [z,y] of [[1920,167],[720,210],[83,219],[-491,224],[-1830,218],[-1958,228],[-2086,274],[-2149,295]]){
    const [h]=section(z,mesh.paint);
    assert.ok(Math.abs(h-y)<=20,'R32 lower edge at '+z+' height '+h);
  }
});

test('BNR32 lamp outlines share the body skin and preserve the four circular rear lenses',()=>{
  const {mesh}=CAR_SHAPES.r32;
  const edges=indices=>{
    const set=new Set();
    for(let i=0;i<indices.length;i++){
      const a=indices[i],b=indices[i%3===2?i-2:i+1];
      set.add(a+','+b);
    }
    return set;
  };
  const paint=edges(mesh.paint);
  for(const tag of ['head','tail']){
    const lamps=edges(mesh[tag]);
    for(const edge of lamps){
      const reverse=edge.split(',').reverse().join();
      assert.notEqual(lamps.has(reverse),paint.has(reverse),tag+' edge '+edge);
    }
  }
  for(const side of [-1,1]){
    const points=tag=>[...new Set(mesh[tag])].map(i=>mesh.xyz.slice(i*3,i*3+3))
      .filter(([x])=>side*x>0).map(([x,y,z])=>[side*x,y,z]);
    const head=points('head');
    // The lamp turns onto the flank at Z=1836 in both DXF projections.
    const tip=head.filter(([x,,z])=>x>810&&Math.abs(z-1836)<=4);
    assert.ok(tip.some(([x,y])=>x>=823&&Math.abs(y-600)<=5),'lower lamp corner');
    assert.ok(tip.some(([,y])=>Math.abs(y-620)<=5),'side return of lamp');
    assert.ok(head.some(([x,y,z])=>x>=810&&y>=580&&y<=625&&z<1880),'wrapped front corner');
    assert.ok(head.some(([x,y])=>x<=315&&Math.abs(y-589)<=4),'lower grille corner');
    for(const cx of [445,679]){
      const ring=points('tail').filter(([x])=>Math.abs(x-cx)<80);
      assert.equal(ring.length,12);
      for(const [x,y] of ring)assert.ok(Math.abs(Math.hypot(x-cx,y-722)-77)<.01);
    }
  }
});

test('BNR32 rear quarters keep the shoulder facing out above both arches',()=>{
  const p=models.r32.shell.children[0].geometry.attributes.position;
  const tri=new T.Triangle(),centre=new T.Vector3(),normal=new T.Vector3();
  const sides=new Set();
  for(let i=0;i<p.count;i+=3){
    tri.a.fromBufferAttribute(p,i);
    tri.b.fromBufferAttribute(p,i+1);
    tri.c.fromBufferAttribute(p,i+2);
    tri.getMidpoint(centre);
    const {x,y,z}=centre;
    if(Math.abs(x)<.79||z< -2.08||z>-.98||y<.725||y>.81)continue;
    tri.getNormal(normal);
    const side=Math.sign(x);
    // The lower flank leans out slightly. A downward-facing triangle
    // here creates a dark notch between the door and the arch crown.
    assert.ok(side*normal.x>.95&&normal.y>-.06,'folded R32 quarter at '+centre.toArray());
    sides.add(side);
  }
  assert.deepEqual(sides,new Set([-1,1]));
});

test('BNR32 factory wing turns down into the feet and leaves the centre open',()=>{
  const {wing,xyz}=CAR_SHAPES.r32.mesh;
  const edges=new Set();
  for(let i=0;i<wing.length;i++){
    const a=wing[i],b=wing[i%3===2?i-2:i+1];
    edges.add(a+','+b);
  }
  assert.equal(edges.size,wing.length);
  for(const edge of edges)assert.ok(edges.has(edge.split(',').reverse().join()),'open wing edge '+edge);
  const vertices=[...new Set(wing)].map(i=>xyz.slice(3*i,3*i+3));
  for(const side of [-1,1]){
    const span=vertices.filter(([x])=>side*x>=0);
    const outer=Math.max(...span.map(([x])=>side*x));
    assert.ok(outer>=675&&outer<=700);
    assert.ok(span.every(([x,y])=>side*x>=540||y>=1000),'centre opening');
    assert.ok(span.some(([x,y,z])=>side*x>665&&y<940&&z> -1850),'swept foot');
    assert.ok(span.every(([x,y])=>y<1030||side*x<660),'no overhanging blade');
  }
});

test('six-speed Swift Sports mount the production wheels, lighting, spoiler and recessed dual tips',()=>{
  const ray=new T.Raycaster();
  for(const id of swiftSport6MT){
    const turbo=id==='zc33s',spec=CAR_SPECS[id];
    const {headCenter,frontIndicator,rearIndicator}=CAR_SHAPES[id];
    const {shell,factoryWing,paint}=models[id];
    shell.updateMatrixWorld(true);
    assert.deepEqual(spec.axleTracks,turbo?[1.51,1.515]:[1.47,1.475]);
    assert.deepEqual([spec.mass,spec.wheelbase],turbo?[970,2.45]:[1050,2.43]);
    const face=spec.wheels.faces.A;
    assert.deepEqual([face.lugs,face.pcd,face.paired,!!face.machined],[5,.1143,true,turbo]);
    for(const axle of [0,1]){
      const wheel=factoryWheel(spec,axle);
      assert.deepEqual([wheel.mm,wheel.aspect,wheel.inches,wheel.j],[195,45,17,6.5]);
      mm(2*wheel.radius,607.3,id+' tyre diameter');
      mm(2*wheel.discRadius,(turbo?[285,252]:[272,259])[axle],id+' rotor');
    }
    assert.equal(factoryWing.material,paint);
    ray.set(new T.Vector3(.2,2,-1.395),new T.Vector3(0,-1,0));
    const hits=ray.intersectObject(shell);
    assert.equal(hits[0].object,factoryWing,id+' blade');
    assert.ok(hits.some(h=>h.object.material.roughness===.19),id+' rear glass under detachable wing');
    assert.ok(nativeExhausts.has(id));
    const tips=exhaustLayouts[id];
    assert.deepEqual(tips.map(t=>t.x),turbo?[-524,524]:[-433,433]);
    const end=(x,y,dir=1)=>{
      ray.set(new T.Vector3(x,y,dir*3),new T.Vector3(0,0,-dir));
      return ray.intersectObject(shell)[0];
    };
    assert.equal(end(0,turbo?1.369:1.394,-1).object.material,shell.stopLamp,id+' high stop');
    for(const tip of tips){
      const side=Math.sign(tip.x);
      for(const [signal,dir] of [[headCenter,1],[frontIndicator,1],[rearIndicator,-1]]){
        const [x,y,z]=signal,hit=end(x*side,y,dir);
        assert.equal(hit.object.material,dir===1?shell.userData.headlamps.head:player.tail);
        assert.ok(Math.abs(hit.point.z-z)<.001,id+' signal on lens');
      }
      assert.equal(end(side*(turbo?.679:.638),turbo?.394:.385).object.name,'Fog lamps');
      const rim=end((tip.x+side*(tip.rx-3))/1000,tip.y/1000,-1);
      const bore=end(tip.x/1000,(tip.y+1)/1000,-1);
      assert.equal(rim.object.name,'Metal trim',id+' rolled edge');
      assert.ok(bore.point.z-rim.point.z>.095,id+' hollow pipe');
      // Only the later generation moved the number plate into the lower trim.
      assert.equal(end(side*.22,.577,-1).object.material===paint,!turbo,id+' plate shoulder');
    }
  }
});
