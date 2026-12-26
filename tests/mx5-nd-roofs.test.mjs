import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GameContext,CAR_SHAPES,trafficMeshes} from '../src/js/application/runtime.mjs';
import {bindThree} from '../src/js/presentation/three-renderer/three-context.mjs';
import {createCarObject} from '../src/js/presentation/three-renderer/car-object.mjs';

const T=new Function('window',readFileSync(new URL('../src/vendor/three.js',import.meta.url),'utf8')+';return window.THREE')({});
bindThree(T);
const soft=['nd115','nd120','nd215','nd220','nd315','nd320','nd','nd12r'];
const rf=['nd1rf','nd2rf','nd3rf'];
const game=new GameContext();
game.scene=new T.Scene();
const {CAR_SPECS,resetPowertrain}=game.simulation;
const {makeCar}=createCarObject({game,settings:game.settings,CAR_ORDER:[...soft,...rf],CAR_SPECS,resetPowertrain,
  carColorOf:(id,key)=>key==='roof'?CAR_SHAPES[id].roofColor??0xbd3038:0xbd3038,contactShadow:()=>new T.Texture()});
const box=node=>new T.Box3().setFromObject(node,true);
const near=(a,b,msg)=>assert.ok(Math.abs(a-b)<1e-6,msg+' '+a+' != '+b);
const point=(part,index)=>new T.Vector3().fromBufferAttribute(part.geometry.attributes.position,index);
const coordinates=part=>Array.from(part.geometry.attributes.position.array);
const same=(a,b)=>assert.ok(a.length===b.length&&a.every((v,i)=>Math.abs(v-b[i])<1e-6));

test('ND changes variants without transferring roof state, paint or a pending notification',()=>{
  const player=makeCar('nd');
  const controllers=new Set();
  for(const id of [...soft,...rf]){
    player.setType(id);
    const {shell,paint,roof}=player.models[id],top=player.softTop;
    controllers.add(top);
    assert.equal(shell.fitHardtop,undefined);
    assert.equal(top.closed,rf.includes(id));
    assert.equal(top.moving,false);
    assert.notEqual(paint,roof);
    assert.equal(top.toggle(()=>assert.fail(id+' stale callback')),soft.includes(id));
    top.update(1);
    assert.ok(top.moving);
    assert.equal(top.toggle(),undefined);
  }
  assert.equal(controllers.size,11);
  for(const id of [...soft,...rf]){
    player.setType(id);
    assert.equal(player.softTop.closed,soft.includes(id));
    assert.ok(!player.softTop.moving);
    player.softTop.toggle();
    player.softTop.settle();
  }
});

test('ND canvas uses a rigid backlight, clears the hoops and lands on the folded leading edge',()=>{
  for(const id of soft){
    const car=makeCar(id,true),{shell,roof}=car.models[id],top=car.softTop,events=[];
    const stack=shell.getObjectByName('ND folded canvas');
    assert.equal(stack.material,roof);
    assert.ok(stack.parent.visible&&!top.group);
    roof.color.setHex(0xbd9061);
    assert.equal(top.toggle(v=>events.push(v)),true);
    const {group}=top,part=name=>group.getObjectByName('ND '+name);
    const crown=part('canvas crown'),header=part('header seal'),rear=part('rear glass'),doors=part('door glass');
    assert.equal(crown.material,roof);
    assert.ok(!stack.parent.visible&&!doors.visible);
    const batch=parts=>parts.flatMap(o=>Array.from(o.geometry.index.array,i=>point(o,i).toArray()).flat());
    same(coordinates(stack),batch([crown,part('canvas quarters')]));
    same(coordinates(shell.getObjectByName('ND folded hem')),
      batch([header,part('window seals'),part('folding rails')]));
    same(coordinates(shell.getObjectByName('ND folded glass')),batch([rear]));
    const ref=Array.from({length:rear.geometry.attributes.position.count},(_,i)=>point(rear,i).distanceTo(point(rear,0)));
    const trace=[];
    for(let frame=0;frame<=84;frame++){
      if(frame)top.update(2.8/84);
      assert.equal(top.moving,frame<84);
      trace.push(coordinates(header));
      ref.forEach((d,i)=>near(point(rear,i).distanceTo(point(rear,0)),d,'glass'));
      assert.ok(box(rear).max.z<-.962,id+' rear glass to hoops');
    }
    assert.deepEqual(events,[true]);
    assert.ok(top.closed&&doors.visible);
    near(point(header,0).y,1.21,'windscreen seal');
    near(point(header,0).z,-.1228676,'windscreen seal');
    assert.equal(top.toggle(v=>events.push(v)),false);
    for(let frame=1;frame<84;frame++){
      top.update(2.4/84);
      assert.ok(top.moving);
      same(coordinates(header),trace[84-frame]);
      if(frame>16)assert.ok(!doors.visible);
    }
    top.update(2.4/84);
    assert.deepEqual(events,[true,false]);
    assert.ok(stack.parent.visible&&!group.parent&&!top.moving&&!top.closed);
    assert.equal(stack.material.color.getHex(),0xbd9061);
  }
});

test('ND boot lids have a single centre plane and a separate plane on each shoulder',()=>{
  const ray=new T.Raycaster();
  ray.ray.direction.set(0,-1,0);
  for(const id of [...soft,...rf]){
    const {shell,paint}=makeCar(id,true).models[id];
    shell.updateMatrixWorld(true);
    function sample(x,d){
      ray.ray.origin.set(x,2,-d);
      // Measure the sheet metal beneath removable vinyl and the ducktail.
      const [hit]=ray.intersectObjects(shell.children.filter(o=>!o.userData.stripe&&o.name!=='Factory rear wing'),true);
      assert.ok(hit?.object.material.color===paint.color,id+' lid at '+[x,d]);
      return hit.face.normal;
    }
    const centre=sample(.02,1.72);
    for(const sign of [-1,1]){
      const edge=sample(sign*.45,1.76);
      assert.ok(edge.x*sign>centre.x*sign+.05,id+' turned shoulder');
      for(const d of [1.42,1.54,1.72,1.88]){
        for(const x of [.04,.19]){
          assert.ok(sample(sign*x,d).angleTo(centre)<.0001,id+' centre at '+[x,d]);
        }
      }
      for(const d of [1.68,1.75,1.81]){
        for(const x of [.415,.475]){
          assert.ok(sample(sign*x,d).angleTo(edge)<.0001,id+' shoulder at '+[x,d]);
        }
      }
    }
  }
});

test('RF closed roof carries paint continuously across both moving joints',()=>{
  const ray=new T.Raycaster();
  ray.ray.direction.set(0,-1,0);
  for(const id of rf){
    const car=makeCar(id,true),{shell,roof}=car.models[id],{group,deckPaint}=car.softTop;
    shell.updateMatrixWorld(true);
    // Scan the crown and both outer rolls, including the old 6 mm strips.
    for(const x of [-.56,-.32,0,.32,.56])for(let d=575;d<=785;d+=2){
      ray.ray.origin.set(x,2,-d/1000);
      const [hit]=ray.intersectObject(group,true);
      assert.ok(hit&&(hit.object.material===roof||hit.object.material===deckPaint),
        id+' exposed trim or gap at '+[x,d]);
    }
  }
});

test('RF buttresses keep one continuous shoulder and a distinct fold on either side',()=>{
  const ray=new T.Raycaster();
  ray.ray.direction.set(0,-1,0);
  for(const id of rf){
    const {deck}=makeCar(id,true).softTop;
    deck.updateWorldMatrix(true,true);
    const surface=deck.getObjectByName('RF deck paint');
    for(const side of [-1,1]){
      function sample(x,d){
        ray.ray.origin.set(side*x,2,-d);
        const [hit]=ray.intersectObject(surface);
        assert.ok(hit,id+' gap in buttress at '+[side*x,d]);
        return hit.face.normal;
      }
      // Sample across the internal diagonals, from the roof to the tip.
      const shoulder=sample(.533,.875),inner=sample(.479,1.156),outer=sample(.652,1.051);
      for(const d of [1.03,1.15,1.28,1.41,1.5]){
        assert.ok(sample(.545,d).angleTo(shoulder)<.0001,id+' split shoulder at '+d);
      }
      assert.ok(sample(.5,1.36).angleTo(inner)<.0001,id+' split inner return');
      assert.ok(sample(.605,1.226).angleTo(outer)<.0001,id+' split outer flank');
      assert.ok(side*(outer.x-shoulder.x)>.2&&side*(shoulder.x-inner.x)>.2,id+' lost folds');
    }
  }
});

test('RF stop lamp sits on the moving deck, 44 mm ahead of the boot lid',()=>{
  // RF plan and rear elevation, Mazda Japan dimensions p.12. Coordinates
  // below are mm from the axle midpoint. The painted housing wraps the lens.
  for(const id of rf){
    const car=makeCar(id,true),{shell}=car.models[id],{deck,stop}=car.softTop;
    const surface=deck.getObjectByName('RF deck paint'),lamp=deck.getObjectByName('RF deck stop');
    assert.equal(lamp.parent,deck);
    assert.equal(lamp.material,stop);
    function vertices(mesh){
      const p=mesh.geometry.attributes.position;
      return Array.from({length:p.count},(_,i)=>point(mesh,i).multiplyScalar(1000));
    }
    const paint=vertices(surface),body=vertices(shell.children[0]);
    const centre=paint.filter(p=>p.x===0);
    const seam=Math.max(...centre.map(p=>-p.z));
    const lens=new T.Box3().setFromPoints(vertices(lamp));
    assert.ok(Math.abs(seam-1411.5)<1&&Math.abs(seam+lens.min.z-44)<1,id+' lamp to lid');
    assert.ok(Math.abs(lens.max.y-947.6)<1&&lens.min.x===-lens.max.x,id+' centred lens');
    assert.ok(centre.some(p=>Math.abs(-p.z-1298.5)<1),id+' base of housing');
    for(const sign of [-1,1]){
      assert.ok(paint.some(p=>Math.abs(p.x-sign*204)<1&&Math.abs(p.z+1365.5)<1),
        id+' swept end of housing');
      // Both parts must actually share the cranked perimeter when latched.
      for(const [x,d] of [[212,1411.5],[472,1395],[496,1492],[508,1540],[550,1574],[616,1492]]){
        const joint=paint.find(p=>Math.abs(p.x-sign*x)<1&&Math.abs(p.z+d)<1);
        assert.ok(joint&&body.some(p=>p.distanceTo(joint)<.01),id+' unsealed rim at '+[sign*x,d]);
      }
    }
  }
});

test('RF RS folds two separate panels and the rear window under a four-bar canopy in 13 s',()=>{
  for(const [n,id] of rf.entries()){
    const car=makeCar(id,true),{shell,driver,roof,paint}=car.models[id],top=car.softTop;
    const base=['nd120','nd220','nd320'][n];
    assert.notEqual(CAR_SHAPES[id].mesh,CAR_SHAPES[base].mesh);
    assert.ok(CAR_SPECS[id].cgHeight>CAR_SPECS[base].cgHeight&&CAR_SPECS[id].wdF<CAR_SPECS[base].wdF);
    const {group,deck}=top,part=name=>group.getObjectByName('RF '+name);
    const panels=['front','middle','back'].map(part),door=part('doors glass'),events=[];
    assert.equal(part('front roof').material,roof);
    assert.equal(part('middle roof').material,roof);
    assert.equal(part('deck paint').material.color,paint.color);
    assert.equal(part('deck stop').material,shell.stopLamp);
    assert.ok(part('deck black')&&!part('deck black').material.transparent);
    shell.updateMatrixWorld(true);
    const helmet=new T.Box3();
    driver.group.traverse(o=>{if(o.material===driver.helmet)helmet.union(box(o))});
    assert.ok(!helmet.isEmpty());
    const links=group.children.filter(c=>c.name==='RF link');
    assert.equal(links.length,6);
    const lengths=links.map(c=>c.scale.z),doorHeight=box(door).max.y;
    const pose=()=>[deck,...panels].flatMap(p=>p.matrixWorld.elements);
    const closed=pose(),trace=[];
    near(box(group).max.y,1.245,'RF closed');
    assert.equal(top.toggle(v=>events.push(v)),false);
    const triangle=new T.Triangle();
    for(let frame=1;frame<=390;frame++){
      top.update(1/30);
      group.updateMatrixWorld(true);
      trace.push(pose());
      assert.equal(top.moving,frame<390);
      if(frame<87)near(panels[0].position.length(),0,'roof waits for canopy');
      if(frame>=102&&frame<=259)assert.ok(box(deck).max.y>1.4);
      if(frame>=14&&frame<=375)near(box(door).max.y,doorHeight-.04,'frameless window');
      // The lowered panes must both move outwards, clear of the front arms.
      if(frame===14){
        const glass=Array.from({length:door.geometry.attributes.position.count},(_,i)=>point(door,i));
        for(const v of glass){
          const mirror=new T.Vector3(-v.x,v.y,v.z);
          assert.ok(glass.some(p=>p.distanceTo(mirror)<1e-6),id+' uneven side glass travel');
        }
      }
      links.forEach((c,i)=>near(c.scale.z,lengths[i],'rigid link'));
      for(const panel of panels)for(const mesh of panel.children){
        const {index,attributes:{position}}=mesh.geometry;
        for(let k=0;k<index.count;k+=3){
          triangle.setFromAttributeAndIndices(position,index.getX(k),index.getX(k+1),index.getX(k+2));
          for(const v of [triangle.a,triangle.b,triangle.c])v.applyMatrix4(mesh.matrixWorld);
          assert.ok(!helmet.intersectsTriangle(triangle),id+' helmet '+frame);
        }
      }
    }
    assert.deepEqual(events,[false]);
    assert.equal(top.closed,false);
    same(deck.matrixWorld.elements,closed.slice(0,16));
    near(box(door).max.y,doorHeight,'window returned');
    near(box(deck).max.y,1.218,'flying buttresses remain');
    for(const node of panels){
      const b=box(node);
      assert.ok(b.min.z>=-1.492&&b.max.z<=-.974&&b.max.y<box(top.insert).min.y,node.name+' inside well');
    }
    assert.equal(top.toggle(v=>events.push(v)),true);
    for(let frame=1;frame<=390;frame++){
      top.update(1/30);
      group.updateMatrixWorld(true);
      same(pose(),frame<390?trace[389-frame]:closed);
    }
    assert.deepEqual(events,[false,true]);
    assert.ok(top.closed&&!top.moving);
  }
});

test('RF traffic always bakes the seated rear roof, even when the player roof is moving',()=>{
  const id='nd3rf',car=makeCar(id,true),model=car.models[id];
  function bake(){
    const fleet=trafficMeshes({T,models:car.models,shapes:CAR_SHAPES,scene:new T.Scene(),capacity:1,shadow:new T.Texture(),ground:()=>0});
    try{
      const actor={x:0,y:0,z:0,type:id,fx:0,fz:1,pitch:0,yaw:0,style:0,edge:{from:0},halfWidth:.86,halfLength:2.05};
      fleet.render([actor],actor,0,0);
      const body=fleet.meshes.find(mesh=>mesh.name==='Traffic '+id+' paint');
      return coordinates(body);
    }finally{fleet.dispose()}
  }
  const initial=bake();
  car.softTop.toggle();
  car.softTop.update(5);
  assert.ok(model.shell.softTop.moving);
  assert.ok(initial.includes(Math.fround(1.218)));
  same(bake(),initial);
});

test('ND clears the hoops and wings, RF panels and links clear the lid and pocket in both directions',()=>{
  const ray=new T.Ray(),hit=new T.Vector3(),bary=new T.Vector3();
  function cuts(a,b){
    for(let i=0;i<3;i++){
      const start=a[i],end=a[(i+1)%3];
      ray.origin.copy(start);
      ray.direction.subVectors(end,start).normalize();
      if(!ray.intersectTriangle(...b,false,hit))continue;
      // Contact along a shared seam is expected. Only an edge crossing
      // the interior of another triangle constitutes a penetration.
      const d=hit.distanceTo(start);
      if(d<=1e-6||d>=end.distanceTo(start)-1e-6)continue;
      T.Triangle.getBarycoord(hit,...b,bary);
      if(Math.min(bary.x,bary.y,bary.z)>1e-6)return true;
    }
    return false;
  }
  function triangles(mesh,visit){
    const {attributes:{position},index}=mesh.geometry;
    for(let i=0;i<(index??position).count;i+=3){
      const vertices=[0,1,2].map(k=>new T.Vector3()
        .fromBufferAttribute(position,index?index.getX(i+k):i+k).applyMatrix4(mesh.matrixWorld));
      visit(vertices,new T.Box3().setFromPoints(vertices));
    }
  }
  // Each roof's mounting geometry is shared by all its years.
  const car=makeCar('nd315');
  for(const id of ['nd315','nd','nd12r','nd3rf']){
    car.setType(id);
    const model=car.models[id],top=car.softTop;
    const cabin=model.shell.getObjectByName('Roadster curved windscreen').parent;
    const fixed=[];
    function guard(mesh,label,filter=()=>true){
      mesh.updateWorldMatrix(true,false);
      triangles(mesh,(tri,bounds)=>{if(filter(bounds))fixed.push({tri,bounds,label})});
    }
    const hoop=cabin.children.find(o=>o.geometry?.attributes.position.count===CAR_SHAPES[id].mesh.bar.length);
    guard(hoop,'hoop');
    if(CAR_SHAPES[id].ndSlots)guard(cabin.getObjectByName('Roadster seats'),'seats');
    if(model.factoryWing)guard(model.factoryWing,'factory spoiler');
    const hard=rf.includes(id);
    if(hard){
      const rear=b=>b.max.y>.65&&b.min.z<-.91;
      const [body,trim]=model.shell.children;
      guard(body,'boot lid',rear);
      guard(trim,'roof pocket',rear);
      guard(cabin.getObjectByName('RF fixed seal'),'window seal');
    }
    game.settings.appearance??={};
    const previous=game.settings.appearance[id];
    try{
      for(const style of CAR_SHAPES[id].wingFit.styles.filter(s=>s!=='factory'&&s!=='none')){
        game.settings.appearance[id]={wing:style};
        car.syncWing(id);
        model.wing.traverse(o=>{if(o.isMesh)guard(o,style)});
      }
    }finally{
      if(previous)game.settings.appearance[id]=previous;
      else delete game.settings.appearance[id];
      car.syncWing(id);
    }
    if(!top.closed){top.toggle();top.settle()}
    const steps=hard?390:72;
    for(let frame=0;frame<=(hard?2*steps:steps);frame++){
      if(frame===0||frame===steps+1)top.toggle();
      if(frame)top.update(1/30-(!hard&&frame===steps?1e-7:0));
      top.group.updateWorldMatrix(true,true);
      const obstacles=fixed.slice();
      top.group.traverseVisible(m=>{
        if(!m.isMesh)return;
        const part=m.parent===top.group?m:m.parent;
        triangles(m,(tri,bounds)=>{
          for(const obstacle of obstacles)if(part!==obstacle.part&&bounds.intersectsBox(obstacle.bounds)){
            assert.ok(!cuts(tri,obstacle.tri)&&!cuts(obstacle.tri,tri),
              id+' '+m.name+' crossed '+obstacle.label+' at '+frame);
          }
          if(hard)obstacles.push({tri,bounds,label:m.name,part});
        });
      });
    }
  }
});

test('ND3 garage replaces individual panels and seats, keeps traffic stock and restores the exact buffers',()=>{
  const car=makeCar('nd320');
  game.settings.appearance??={};
  for(const id of ['nd315','nd320','nd','nd12r']){
    const model=car.models[id],{shell}=model,old=game.settings.appearance[id];
    const floor=shell.getObjectByName('Roadster floor'),seat=shell.getObjectByName('Roadster seats');
    const original=[floor.geometry,seat.geometry];
    const skirts=()=>shell.children.filter(o=>o.userData.ndSkirt);
    const factory=skirts();
    const traffic=()=>{
      const fleet=trafficMeshes({T,models:car.models,shapes:CAR_SHAPES,scene:new T.Scene(),capacity:1,shadow:new T.Texture(),ground:()=>0});
      try{
        const actor={x:0,y:0,z:0,type:id,fx:0,fz:1,pitch:0,yaw:0,style:0,edge:{from:0},halfWidth:.86,halfLength:2.05};
        fleet.render([actor],actor,0,0);
        return coordinates(fleet.meshes.find(m=>m.name==='Traffic '+id+' trim'));
      }finally{fleet.dispose()}
    };
    const baseline=traffic();
    try{
      const fit=ndParts=>{
        game.settings.appearance[id]={ndParts};
        car.syncNDParts(id);
        assert.equal(new Set(skirts().map(o=>o.name)).size,skirts().length,id+' duplicate panel');
      };
      const front=factory.length?'stock':'msr';
      fit({front});
      assert.notEqual(floor.geometry,original[0]);
      assert.equal(seat.geometry,original[1]);
      assert.equal(skirts().length,factory.length?2:1);
      for(const panel of factory)if(panel.name!=='frontLip')assert.equal(panel.parent,shell);
      fit({front,sides:'msr',rear:'12r',seats:id==='nd12r'?'semi':'bucket'});
      assert.notEqual(seat.geometry,original[1]);
      same(traffic(),baseline);
      fit({});
      assert.equal(floor.geometry,original[0]);
      assert.equal(seat.geometry,original[1]);
      assert.equal(skirts().length,factory.length);
      for(const panel of factory)assert.equal(panel.parent,shell);
      if(id==='nd12r'){
        assert.deepEqual(model.stripes.map(p=>p.name),['Spirit Racing vinyl','Spirit Racing vinylRed']);
        game.settings.appearance[id]={stripes:false};
        car.syncStripes(id);
        assert.ok(model.stripes.every(p=>!p.visible));
        assert.equal(skirts().length,3);
      }
    }finally{
      if(old)game.settings.appearance[id]=old;
      else delete game.settings.appearance[id];
      car.syncNDParts(id);
      car.syncStripes(id);
    }
  }
});

test('ND right-hand twin outlets remain clear under every rear skirt',()=>{
  const car=makeCar('nd320'),ray=new T.Raycaster();
  game.settings.appearance??={};
  for(const id of [...soft,...rf]){
    const {shell}=car.models[id],saved=game.settings.appearance[id];
    const metal=shell.getObjectByName('Metal trim');
    const barrels=metal.geometry;
    try{
      for(const rear of CAR_SHAPES[id].ndSlots?.rear??['stock']){
        game.settings.appearance[id]={...saved,ndParts:{rear}};
        car.syncNDParts(id);
        shell.updateMatrixWorld(true);
        assert.equal(metal.geometry,barrels);
        const surround=shell.children.filter(o=>o.userData.ndSkirt||o===shell.children[1]||o===shell.children[0]);
        for(const x of [-.246,-.326]){
          // A 3 mm annulus beyond the metal must stay open to the socket.
          for(let i=0;i<40;i++){
            const angle=i*Math.PI/20;
            const origin=new T.Vector3(x+.036*Math.cos(angle),.220+.036*Math.sin(angle),-2);
            ray.set(shell.localToWorld(origin),new T.Vector3(0,0,1));
            const [hit]=ray.intersectObjects(surround);
            near(hit?.distance,.230,[id,rear,x,i].join(' '));
          }
        }
      }
    }finally{
      if(saved)game.settings.appearance[id]=saved;
      else delete game.settings.appearance[id];
      car.syncNDParts(id);
    }
  }
});

test('MSR titanium single replaces both barrels and the divider and clears all three skirts',()=>{
  game.settings.appearance??={};
  const car=makeCar('nd'),ray=new T.Raycaster();
  for(const id of [...soft,...rf]){
    const shape=CAR_SHAPES[id];
    if(id!=='nd'&&id!=='nd12r'){
      assert.equal(shape.ndSlots?.exhaust,undefined,id);
      continue;
    }
    const {shell}=car.models[id],saved=game.settings.appearance[id];
    const parts=['Roadster floor','Metal trim','Roadster grille and bores'].map(name=>shell.getObjectByName(name));
    const original=parts.map(p=>p.geometry);
    const hit=(x,y)=>{
      ray.set(shell.localToWorld(new T.Vector3(x,y,-2.2)),new T.Vector3(0,0,1));
      return ray.intersectObject(shell)[0];
    };
    try{
      for(const rear of shape.ndSlots.rear){
        game.settings.appearance[id]={ndParts:{rear,exhaust:'titanium'}};
        car.syncNDParts(id);
        shell.updateMatrixWorld(true);
        assert.equal(parts[1].geometry.attributes.position.count,original[1].attributes.position.count/2);
        // Both edges of the wide socket must share the floor's midpoints.
        const edges=new Map();
        for(const part of parts){
          const p=part.geometry.attributes.position;
          for(let i=0;i<p.count;i+=3)for(let j=0;j<3;j++){
            const a=point(part,i+j),b=point(part,i+(j+1)%3);
            if(![a,b].some(v=>Math.abs(v.z+1.77)<1e-5&&v.y<.27&&v.x<-.2&&v.x>-.37))continue;
            const u=a.toArray().join(),v=b.toArray().join(),key=u<v?u+' '+v:v+' '+u;
            const uses=edges.get(key)??[];
            uses.push(u<v?1:-1);
            edges.set(key,uses);
          }
        }
        assert.ok(edges.size>20);
        for(const [key,uses] of edges)assert.ok(uses.length===2&&uses[0]===-uses[1],id+' '+rear+' '+key);
        for(const x of [-.326,-.286,-.246]){
          const bore=hit(x,.205);
          assert.equal(bore.object,parts[2]);
          near(bore.distance,.412,id+' undivided bore');
        }
        assert.equal(hit(-.236,.205).object,parts[1]);
        for(let i=0;i<40;i++){
          const a=i*Math.PI/20;
          near(hit(-.286+.054*Math.cos(a),.205+.054*Math.sin(a)).distance,.43,id+' '+rear+' clearance '+i);
        }
      }
      game.settings.appearance[id]={};
      car.syncNDParts(id);
      parts.forEach((part,i)=>assert.equal(part.geometry,original[i]));
    }finally{
      if(saved)game.settings.appearance[id]=saved;
      else delete game.settings.appearance[id];
      car.syncNDParts(id);
    }
  }
});

test('Spirit Racing lips follow the bumper opening, wheel wells and boot shoulders',()=>{
  for(const id of ['nd','nd12r']){
    const {shell,factoryWing}=makeCar(id,true).models[id];
    const front=shell.getObjectByName('frontLip'),sill=shell.getObjectByName('sideSkirts');
    const vertices=o=>Array.from({length:o.geometry.attributes.position.count},(_,i)=>point(o,i));
    const nose=vertices(front),side=vertices(sill);
    const lowest=pts=>Math.min(...pts.map(p=>p.y));
    assert.ok(lowest(nose.filter(p=>Math.abs(p.x)<.03))>lowest(nose)+.015,id+' raised centre');
    for(const p of [...nose,...side])assert.ok(p.y+shell.position.y>=.145-1e-6,id+' blade ground clearance');
    for(const sign of [-1,1]){
      const width=z=>Math.max(...side.filter(p=>Math.abs(p.z-z)<1e-5).map(p=>p.x*sign));
      assert.ok(width(-.524)>width(-.795)&&width(.655)>width(.795),id+' tapered sill');
    }
    assert.ok(side.every(p=>Math.abs(p.z)<.796),id+' sill ends clear of wheel openings');
    shell.updateMatrixWorld(true);
    const ray=new T.Raycaster(),skin=shell.children[0];
    const underside=factoryWing.clone();
    underside.material=factoryWing.material.clone();
    underside.material.side=T.BackSide;
    const heights=[];
    for(let x=-.45;x<=.451;x+=.025){
      let samples=0,rise=0;
      for(let z=-1.92;z< -1.74;z+=.005){
        ray.set(new T.Vector3(x,2,z),new T.Vector3(0,-1,0));
        const [top]=ray.intersectObject(factoryWing);
        if(!top)continue;
        const [lid]=ray.intersectObject(skin),[base]=ray.intersectObject(underside);
        assert.ok(base&&lid&&base.point.y<=lid.point.y+.0001,id+' floating lip at '+[x,z]);
        rise=Math.max(rise,top.point.y-lid.point.y);
        samples++;
      }
      assert.ok(samples>6,id+' lip coverage '+x);
      heights.push(rise);
    }
    underside.material.dispose();
    const mid=heights[18];
    assert.ok(mid>.015&&heights[6]>mid+.012&&heights[30]>mid+.012,id+' low centre');
  }
});

test('ND rear quarters have one continuous flank and shoulder over each wheel crown',()=>{
  const ray=new T.Raycaster();
  for(const id of [...soft,...rf]){
    const body=makeCar(id).models[id].shell.children[0];
    body.updateWorldMatrix(true,false);
    for(const side of [-1,1]){
      const panel=(y,stations)=>{
        const normals=stations.map(z=>{
          ray.set(new T.Vector3(2*side,y,z),new T.Vector3(-side,0,0));
          const [hit]=ray.intersectObject(body);
          assert.ok(hit&&side*hit.point.x>.7,id+' missing rear quarter at '+[side,y,z]);
          return hit.face.normal;
        });
        for(const n of normals)assert.ok(n.angleTo(normals[0])<.001,id+' diagonal crease at '+[side,y]);
        return normals[0];
      };
      const flank=panel(.715,[-1.26,-1.18,-1.11,-1.05]);
      const shoulder=panel(.805,[-1.25,-1.18,-1.11,-1.055]);
      assert.ok(flank.x*side>.97&&shoulder.y>.7,id+' shoulder profile');
    }
  }
});
