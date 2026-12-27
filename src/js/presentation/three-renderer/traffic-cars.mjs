import {trackTrailer} from '../../simulation/vehicle-dynamics/articulation.mjs';
import {CAR_PAINTS} from '../../simulation/vehicle-dynamics/paint-options.mjs';
import {nzBusLiveryAt} from './nz-bus-livery.mjs';

// Bake local transforms once per model. Never copy player steering, upgrades to
// paint or live material intensities into the civilian fleet.
export function bakeModel(T,model,shape,parked=false){
  const parts=new Map(),white=new T.Color(0xffffff);
  // 胎面材质的深色在贴图里（材质 color 是默认白），烘焙不采样贴图——轮胎橡胶按共享胎色取平色，
  // 否则 e250a26 之后的无顶点色胎面几何会把车流轮胎烘成纯白。
  const tyreBake=new T.Color(0x20242a);
  const cargo=model.shell.livestock;
  const busPaint=new Map(Object.entries(model.shell.busPaint??{}).map(([key,mat])=>[mat,key]));
  const busMarks=new Map(Object.entries(model.shell.busMarks??{}).map(([key,mesh])=>[mesh,key]));
  let trailer=false;
  function collect(node,parent,geometry=node.geometry,batchKey,forceColor){
    if(node===model.shell.dht||parked&&node===model.driver?.group)return;
    const top=model.shell.softTop;
    if(node===top?.group){
      // Bake the open car with its tonneau seated, even mid-cycle.
      if(top.deck)for(const panel of [top.deck,top.insert]){
        for(const child of panel.children)collect(child,parent);
      }
      return;
    }
    if(cargo&&cargo.loads[node.name]===node&&!batchKey)return;
    const local=new T.Matrix4().makeTranslation(node.position.x,node.position.y,node.position.z);
    // 活动车灯按升起姿态烘焙，车流实例另用天空时钟，不能继承玩家的手动开关。
    if(node.userData.popup)local.identity();
    else if(node.isMesh){
      local.makeRotationFromQuaternion(node.quaternion).setPosition(node.position);
      local.scale(node.scale);
    }
    local.premultiply(parent);
    if(node.isMesh){
      const m=node.material;
      // 敞篷车的透明风挡需要单独识别。低粗糙度的头盔面罩仍随内饰先绘制。
      const glass=shape.trafficGlassAlpha?m.transparent:m.roughness<.25;
      const key=m===model.paint||m===top?.deckPaint||m===model.roof&&shape.roofColor==null?'paint':
        m===model.shell.userData.headlamps.head?'head':m.emissive?.getHex()?'tail':
        glass?'glass':'trim';
      const marker=model.shell.busMarker===node; // 示宽灯/尾部标记/目的地 LED：标准设备自成一批，全程渲染
      const name=batchKey??busMarks.get(node)??busPaint.get(m)??(marker?'marker':
        (node.userData.popup&&key!=='head'?'popup-'+key:trailer?'semi-'+key:key));
      // 保留原厂车漆和弧面玻璃的法线，避免车流模型反光沿三角面分裂。
      const keepNormals=key==='paint'||(key==='glass'&&(shape.glassCurve||shape.mesh));
      if(!parts.has(name))parts.set(name,{positions:[],colors:[],indices:[],normals:keepNormals?[]:null,
        alpha:shape.trafficGlassAlpha&&name==='glass'});
      const part=parts.get(name),start=part.positions.length/3;
      const color=forceColor??(busPaint.has(m)?white:m===model.driver?.helmet?new T.Color(0xf6f4ee):m===model.driver?.suit?new T.Color(0x21447d):
        m===model.rim?new T.Color(shape.rimColor):m===model.roof&&shape.roofColor!=null?
        new T.Color(shape.roofColor):key==='trim'||key==='glass'?m.color:white);
      const geo=geometry,p=geo.attributes.position,v=new T.Vector3();
      // One trim chart can share the opaque batch. Unmapped pieces
      // keep their vertex colour through the neutral texel at (0,0).
      if(shape.trimChart&&name==='trim'&&m.map)part.chart={start,uv:geo.attributes.uv,map:m.map};
      const normalMatrix=part.normals?new T.Matrix3().getNormalMatrix(local):null;
      for(let i=0;i<p.count;i++){
        v.fromBufferAttribute(p,i).applyMatrix4(local);
        part.positions.push(v.x,v.y,v.z);
        if(normalMatrix){
          v.fromBufferAttribute(geo.attributes.normal,i).applyNormalMatrix(normalMatrix);
          part.normals.push(v.x,v.y,v.z);
        }
        const tint=geo.attributes.color;
        // Match the alloy shader's paint mask using the stock paint, even on customised cars.
        if(tint){
          const base=m===model.rim&&tint.getW(i)?color:white;
          part.colors.push(tint.getX(i)*base.r,tint.getY(i)*base.g,tint.getZ(i)*base.b);
        }
        else part.colors.push(color.r,color.g,color.b);
        // 风挡和固定三角窗共用一次绘制，透明度按顶点保留。
        if(part.alpha)part.colors.push(m.opacity);
      }
      for(let i=0;i<(geo.index?.count??p.count);i++)part.indices.push(start+(geo.index?.getX(i)??i));
    }
    // The player may have a different wing or no wing fitted.
    for(const child of node.children){
      if(child===model.wing||child.userData.omitFromTraffic||child.userData.ndSkirt)continue;
      const stock=model.factorySkin&&child===model.shell.children[0]?model.factorySkin:child.geometry;
      collect(child,local,model.ndFactory?.geometry.get(child)??stock);
    }
    if(node===model.shell){
      if(shape.ndSlots)for(const part of model.ndFactory?.skirts??node.children.filter(o=>o.userData.ndSkirt))collect(part,local);
      if(model.factoryWing)collect(model.factoryWing,local);
    }
  }
  collect(model.shell,new T.Matrix4());
  if(cargo)for(const [kind,mesh] of Object.entries(cargo.loads))
    collect(mesh,new T.Matrix4(),mesh.geometry,kind);
  // Capture the stock pose even if the player is cornering or in mid-jump.
  // One baked pair per axle type. The second drive axle reuses the first.
  for(const {pivot,rubber,alloy,innerTyre,innerRim,brake,rotor,stock,z,fork,swingarm} of model.wheels.slice(0,4)){
    const offset=new T.Matrix4().makeTranslation(pivot.position.x,stock.radius,z);
    const wheels=z>0?'frontWheels':'rearWheels';
    collect(rubber,offset,stock.tyre,wheels,tyreBake);
    collect(alloy,offset,stock.rim,wheels);
    if(innerTyre){
      collect(innerTyre,offset,stock.tyre,wheels,tyreBake);
      collect(innerRim,offset,stock.rim,wheels);
    }
    if(rotor){
      collect(rotor,offset,stock.rotor,wheels);
      // Bake the carrier at rest. Its live caliper may be an upgrade.
      for(const child of (fork??swingarm).children)if(child!==brake)collect(child,offset);
    }
    collect(brake,offset,stock.brake);
  }
  if(model.trailer){
    trailer=true;
    collect(model.trailer.chassis,new T.Matrix4());
    for(const mesh of model.trailer.axles[0].children)collect(mesh,new T.Matrix4(),mesh.geometry,'bogie');
  }
  const result={};
  for(const [key,p] of parts){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(p.positions,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(p.colors,p.alpha?4:3));
    geo.setIndex(p.indices);
    if(p.normals)geo.setAttribute('normal',new T.Float32BufferAttribute(p.normals,3));
    else geo.computeVertexNormals();
    if(p.chart){
      const uv=new Float32Array(p.positions.length/3*2);
      uv.set(p.chart.uv.array,p.chart.start*2);
      geo.setAttribute('uv',new T.BufferAttribute(uv,2));
    }
    result[key]=geo;
  }
  return {parts:result,trimMap:parts.get('trim')?.chart?.map};
}

export function trafficMeshes({T,scene,models,shapes,shadow,ground,capacity,regions=[],compact=false}){
  const meshes=[],dummy=new T.Object3D(),paint=new T.Color();
  const colors=[0xdce0e0,0x53738c,0x8e3031,0x395349,0x727b82,0xe6dcc9,
    0x252c36,0x254477,0xb3884a,0xc5c7c9,0xe8e8e3,0x9bafbc];
  // NPC 车辆优先原厂色：style 只是序号，在车型出厂色板（paint-options 目录）里循环取色；
  // 未收录车型回落传统车队色板。目录纯静态数据，缓存映射避免渲染热路径反复查表。
  const paintOptions=new Map();
  const fleetColor=(type,style)=>{
    let options=paintOptions.get(type);
    if(options===undefined){
      options=CAR_PAINTS[type]?.options?.map(p=>p.hex)??null;
      paintOptions.set(type,options);
    }
    return options?options[style%options.length]:colors[style];
  };
  const batch=(name,geo,material,max=capacity)=>{
    const m=new T.InstancedMesh(geo,material,max);
    m.name='Traffic '+name;m.count=0;m.frustumCulled=false;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(m);meshes.push(m);
    return m;
  };
  const fleet=new Map();
  function build(type){
    const model=models[type],shape=shapes[type];
    const {parts,trimMap}=bakeModel(T,model,shape);
    const standard=(roughness,metalness,envMapIntensity=1)=>new T.MeshStandardMaterial({
      vertexColors:true,roughness,metalness,envMapIntensity});
    const materials={paint:standard(shape.paintRoughness??.31,.32,1.2),glass:standard(.19,.52,1.45),trim:standard(.76,.12),
      head:new T.MeshBasicMaterial({color:0xffffff,toneMapped:false}),
      tail:new T.MeshBasicMaterial({color:0xe32032,toneMapped:false})};
    if(trimMap){
      materials.trim.map=trimMap;
      if(shape.trimChart.colors.includes(null))materials.trim.alphaTest=.45;
    }
    if(shape.trafficGlassAlpha)Object.assign(materials.glass,{
      side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true
    });
    const group={};
    for(const [key,geo] of Object.entries(parts)){
      const count=key==='bogie'?model.trailer.axles.length:key==='rearWheels'&&model.wheels.length===6?2:1;
      const material=model.shell.busPaint?.[key]||model.shell.busMarks?.[key]||key==='marker'?materials.paint:materials[key.replace(/^(semi|popup)-/,'')];
      const m=group[key]=batch(type+' '+key,geo,material??standard(.76,.12),capacity*count);
      m.castShadow=m.receiveShadow=key!=='head'&&key!=='tail';
      if(key==='glass'&&shape.trafficGlassAlpha)m.castShadow=false;
    }
    // Open tractors have no glass batch.
    group.fixed=[group.paint,group.trim,group.tail];
    if(model.shell.popups){
      group.popupMatrix=new T.Matrix4();
      group.popupTransform=model.shell.popups.transform;
    }else group.fixed.push(group.head);
    if(group.glass)group.fixed.push(group.glass);
    if(type==='bus'){
      group.busPaint=Object.keys(model.shell.busPaint);
      for(const key of group.busPaint)group.fixed.push(group[key]);
    }
    group.pickLoad=model.shell.livestock?.pick;
    group.front=model.shell.userData.headlamps.center;
    // Keep the headlight origin for the road beam. Some front turn signals
    // sit in the bumper, well below the headlamps.
    group.frontSignal=group.front.clone();
    if(shape.frontIndicator)group.frontSignal.fromArray(shape.frontIndicator);
    else group.frontSignal.y+=.018;
    if(shape.indicatorSize){
      const {width,height}=blink.geometry.parameters;
      const [w,h]=shape.indicatorSize;
      group.signalScale=new T.Vector3(w/width,h/height,1);
    }
    parts.tail.computeBoundingBox();
    group.rear=parts.tail.boundingBox.getCenter(new T.Vector3());
    group.rear.x=parts.tail.boundingBox.max.x-.04;
    if(shape.rearIndicator)group.rear.fromArray(shape.rearIndicator);
    const firstRear=model.wheels.find(w=>!w.front);
    group.frontHalf=Math.abs(model.wheels[0].pivot.position.x);
    group.rearHalf=Math.abs(firstRear.pivot.position.x);
    group.axle=model.wheels[0].z;
    group.bike=shape.bike;
    group.axles=model.wheels.filter(w=>w.side===1).map(({stock,z,front})=>({
      mesh:front?group.frontWheels:group.rearWheels,radius:stock.radius,z,
      toOrigin:new T.Matrix4().makeTranslation(0,-stock.radius,front?-z:-firstRear.z)
    }));
    group.semi=model.trailer;
    fleet.set(type,group);
    return group;
  }
  const floor=batch('contact',new T.PlaneGeometry(2.4,4.65).rotateX(-Math.PI/2).translate(0,.035,0),
    new T.MeshBasicMaterial({map:shadow,transparent:true,opacity:.5,depthWrite:false}),capacity*2);
  const light=(name,w,h,color,count)=>batch(name,new T.BoxGeometry(w,h,.065),
    new T.MeshBasicMaterial({color,toneMapped:false}),count);
  const blink=light('indicators',.085,.11,0xffa012,capacity*2);
  // Distant journeys use two small boxes instead of a complete car model.
  const farBodyGeo=new T.BoxGeometry(1.86,.68,4.4).translate(0,.42,0);
  const farCabinGeo=new T.BoxGeometry(1.22,.5,2.05).translate(0,.98,-.08);
  function farBatch(name,geometry){
    const geo=geometry.clone();
    const fade=new T.InstancedBufferAttribute(new Float32Array(capacity),1);
    geo.setAttribute('instanceFade',fade);
    const material=new T.MeshBasicMaterial({color:0xffffff,transparent:true,depthWrite:false});
    material.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <common>',
        '#include <common>\nattribute float instanceFade;\nvarying float vInstanceFade;');
      shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nvInstanceFade=instanceFade;');
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>',
        '#include <common>\nvarying float vInstanceFade;');
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',
        '#include <color_fragment>\ndiffuseColor.a*=vInstanceFade;');
    };
    const mesh=batch(name,geo,material,capacity);
    return {mesh,fade};
  }
  const farBody=farBatch('far simplified body',farBodyGeo);
  const farCabin=farBatch('far simplified cabin',farCabinGeo);
  const farBatches=[farBody,farCabin];
  // Opaque, depth-writing batches for distant phone traffic. Keep the
  // optional translucent far-journey layer independent.
  const distant=compact?{
    shell:batch('distant shell',farBodyGeo,new T.MeshLambertMaterial(),capacity),
    glass:batch('distant glass',farCabinGeo,new T.MeshLambertMaterial({color:0x435262}),capacity),
    front:light('distant headlamps',.32,.13,0xfff8dc,capacity*2),
    rear:light('distant tail lamps',.29,.13,0xf33121,capacity*2)
  }:null;
  const planes=new WeakMap();
  function pavement(c){
    if(!planes.has(c))planes.set(c,{x:Infinity,z:Infinity});
    return planes.get(c);
  }
  const offset=new T.Matrix4(),matrix=new T.Matrix4();
  function farPose(c,player){
    dummy.position.set(c.x-player.x,c.y+.035,c.z-player.z);
    dummy.rotation.set(0,c.yaw,0,'YXZ');
    const width=Math.max(.7,(c.halfWidth||.93)/.93),length=Math.max(.8,(c.halfLength||2.2)/2.2);
    dummy.scale.set(width,1,length);
    dummy.updateMatrix();
    for(const {mesh,fade} of farBatches){
      const i=mesh.count;
      mesh.setColorAt(i,paint.set(fleetColor(c.type,c.style)).multiplyScalar(mesh===farCabin.mesh ? .72 : 1));
      mesh.setMatrixAt(i,dummy.matrix);
      fade.setX(i,c.lodOpacity??.5);
      mesh.count++;
    }
  }
  function lens(mesh,x,y,z,scale){
    offset.makeTranslation(x,y,z);
    if(scale)offset.scale(scale);
    matrix.multiplyMatrices(dummy.matrix,offset);
    mesh.setMatrixAt(mesh.count++,matrix);
  }
  function pose(c,player,{frontHalf,rearHalf,axle,bike}){
    dummy.scale.set(1,1,1);
    if(c.body){
      const {rb,spec}=c.body;
      dummy.quaternion.fromArray(rb.q);
      dummy.position.set(rb.p[0]-player.x,rb.p[1],rb.p[2]-player.z);
      dummy.translateY(-spec.cgHeight);
      dummy.updateMatrix();
      return;
    }
    const distance=(c.x-player.x)**2+(c.z-player.z)**2;
    let y=c.y,pitch=c.pitch??0,roll=0;
    // Near the player use the same road triangles as the player wheels.
    if(distance<110**2){
      // Reuse the local pavement plane for sub-wheelbase motion. A stopped
      // queue needs no additional tyre casts, even on a steep grade.
      const plane=pavement(c);
      const stride=distance<28**2?.22:distance<60**2?.8:1.6;
      if((c.x-plane.x)**2+(c.z-plane.z)**2>stride*stride||plane.edge!==c.edge){
        const sample=(side,along)=>ground(c.x+side*c.fz+along*c.fx,c.z-side*c.fx+along*c.fz,
          c.edge?.from??-1,c.y);
        const fl=sample(-frontHalf,axle),fr=bike?fl:sample(frontHalf,axle);
        const rl=sample(-rearHalf,-axle),rr=bike?rl:sample(rearHalf,-axle);
        plane.x=c.x;plane.z=c.z;plane.edge=c.edge;
        plane.valid=Math.max(Math.abs(fl-c.y),Math.abs(fr-c.y),Math.abs(rl-c.y),Math.abs(rr-c.y))<1.2;
        if(plane.valid){
          plane.y=(fl+fr+rl+rr)*.25;
          const dy=(fl+fr-rl-rr)/(4*axle),bank=bike?0:((fr-fl)/frontHalf+(rr-rl)/rearHalf)*.25;
          plane.pitch=Math.atan(-dy);plane.roll=Math.atan(bank);
          plane.dx=c.fx*dy+c.fz*bank;plane.dz=c.fz*dy-c.fx*bank;
        }
      }
      if(plane.valid){
        y=plane.y+plane.dx*(c.x-plane.x)+plane.dz*(c.z-plane.z);
        pitch=plane.pitch;roll=plane.roll;
      }
    }
    // Float32 world coordinates in NZ can lose more than the 7 mm lamp
    // clearance. Keep the large translation in the CPU model-view matrix.
    dummy.position.set(c.x-player.x,y+.016,c.z-player.z);
    dummy.rotation.set(pitch,c.yaw,roll+(c.bank||0),'YXZ');
    dummy.updateMatrix();
  }
  function drawTrailer(group,c,player,lamps,blinkOn){
    const {rig,radius}=group.semi;
    const t=c.trailer??trackTrailer(null,rig,c.x,c.z,c.yaw);
    dummy.translateY(rig.height);
    dummy.translateZ(rig.hitch);
    let pitch=c.pitch??0;
    if((c.x-player.x)**2+(c.z-player.z)**2<125**2){
      const gx=t.px-t.fx*rig.bogie,gz=t.pz-t.fz*rig.bogie;
      const plane=pavement(c);
      if(!(Math.hypot(gx-plane.gx,gz-plane.gz)<.36)){
        plane.ground=ground(gx,gz,c.edge?.from??-1,c.y);
        plane.gx=gx;plane.gz=gz;
      }
      pitch=Math.asin(Math.max(-.42,Math.min(.42,(plane.ground+rig.height-dummy.position.y)/rig.bogie)));
    }
    dummy.rotation.set(pitch,t.yaw,0,'YXZ');
    dummy.updateMatrix();
    const body=group['semi-paint'],tail=group['semi-tail'],trim=group['semi-trim'];
    if(body){
      body.setColorAt(body.count,paint.set(fleetColor(c.type,c.style)));
      body.setMatrixAt(body.count++,dummy.matrix);
    }
    tail.setColorAt(tail.count,paint.setScalar(c.braking?1:lamps>.12?.4:.22));
    tail.setMatrixAt(tail.count++,dummy.matrix);
    trim.setMatrixAt(trim.count++,dummy.matrix);
    const wheels=group.bogie;
    for(const z of rig.axles){
      offset.makeRotationX(t.travel/radius).setPosition(0,radius-rig.height,-z);
      wheels.setMatrixAt(wheels.count++,matrix.multiplyMatrices(dummy.matrix,offset));
    }
    offset.makeScale(rig.width/1.98,1,rig.length/4.4).setPosition(0,-rig.height,rig.front-rig.length/2);
    floor.setMatrixAt(floor.count++,matrix.multiplyMatrices(dummy.matrix,offset));
    if(blinkOn)lens(blink,c.indicator*.65,1.105-rig.height,rig.front-rig.length-.054);
  }
  function render(cars,player,time,lamps,popupTravel=lamps>.12?1:0){
    for(const m of meshes)m.count=0;
    for(const c of cars){
      if(c.lod==='far'){
        farPose(c,player);
        continue;
      }
      if(distant&&!c.trailer&&!c.body&&c.halfLength<3&&!shapes[c.type]?.bike&&
         (c.x-player.x)**2+(c.z-player.z)**2>95**2){
        dummy.position.set(c.x-player.x,c.y+.035,c.z-player.z);
        dummy.rotation.set(0,c.yaw,0,'YXZ');
        dummy.scale.set(c.halfWidth/.93,1,c.halfLength/2.2);
        dummy.updateMatrix();
        const {shell,glass,front,rear}=distant;
        shell.setColorAt(shell.count,paint.set(fleetColor(c.type,c.style)));
        shell.setMatrixAt(shell.count++,dummy.matrix);
        glass.setMatrixAt(glass.count++,dummy.matrix);
        for(const side of [-1,1]){
          if(lamps>.12)lens(front,side*.63,.59,2.21);
          if(lamps>.12||c.braking)lens(rear,side*.63,.59,-2.21);
        }
        if(c.indicator&&(time+c.id*.1)%.74<.37){
          lens(blink,c.indicator*.86,.59,-2.21);
          lens(blink,c.indicator*.86,.59,2.21);
        }
        continue;
      }
      const group=fleet.get(c.type)??build(c.type);
      const {paint:body,head,tail,frontSignal,rear}=group;
      pose(c,player,group);
      const livery=group.busPaint?nzBusLiveryAt(c.x,c.z,regions,c.busLine):null;
      body.setColorAt(body.count,paint.set(livery?.body??fleetColor(c.type,c.style)));
      if(livery)for(const key of group.busPaint){
        const panel=group[key];
        panel.setColorAt(panel.count,paint.set(livery[key]));
      }
      if(livery?.mark){
        const mark=group[livery.mark];
        mark.setMatrixAt(mark.count++,dummy.matrix);
      }
      const marker=group.marker; // 公交都带示宽灯/目的地 LED 批，与玩家侧 marker 材质同色
      if(marker){
        marker.setMatrixAt(marker.count,dummy.matrix);
        marker.setColorAt(marker.count,paint.set(0xe5a02a));
        marker.count++;
      }
      head.setColorAt(head.count,paint.setScalar(lamps>.12?1:.64));
      tail.setColorAt(tail.count,paint.setScalar(c.braking?1:lamps>.12?.4:.22));
      for(const mesh of group.fixed)mesh.setMatrixAt(mesh.count++,dummy.matrix);
      if(group.popupMatrix){
        if(group.travel!==popupTravel){
          group.popupTransform(group.popupMatrix,popupTravel);
          group.travel=popupTravel;
        }
        const lid=group['popup-paint'],pod=group['popup-trim'];
        matrix.multiplyMatrices(dummy.matrix,group.popupMatrix);
        lid.setColorAt(lid.count,paint.set(fleetColor(c.type,c.style)));
        lid.setMatrixAt(lid.count++,matrix);
        pod.setMatrixAt(pod.count++,matrix);
        head.setMatrixAt(head.count++,matrix);
      }
      if(group.pickLoad){
        // The same trip can leave the visible tile set and return later.
        const load=group[c.livestock??group.pickLoad((Math.imul(c.profileId??c.id,2654435761)>>>0)/4294967296)];
        if(load)load.setMatrixAt(load.count++,dummy.matrix);
      }
      // Rotate each pair around its stock axle. Route distance progresses even off camera.
      for(const {mesh,radius,z,toOrigin} of group.axles){
        offset.makeRotationX((c.at||0)/radius).setPosition(0,radius,z).multiply(toOrigin);
        mesh.setMatrixAt(mesh.count++,matrix.multiplyMatrices(dummy.matrix,offset));
      }
      offset.makeScale(c.halfWidth/.93,1,c.halfLength/2.2);
      if(!c.body)floor.setMatrixAt(floor.count++,matrix.multiplyMatrices(dummy.matrix,offset));
      const blinkOn=c.indicator&&(time+c.id*.1)%.74<.37;
      if(blinkOn){
        if(!group.semi)lens(blink,c.indicator*rear.x,rear.y,rear.z-.018,group.signalScale);
        lens(blink,c.indicator*frontSignal.x,frontSignal.y,frontSignal.z+.018,group.signalScale);
      }
      if(group.semi)drawTrailer(group,c,player,lamps,blinkOn);
    }
    for(const m of meshes){
      m.visible=m.count>0;
      if(!m.visible)continue;
      m.position.set(player.x,0,player.z);
      m.instanceMatrix.needsUpdate=true;
      if(m.instanceColor)m.instanceColor.needsUpdate=true;
    }
    for(const {fade} of farBatches)fade.needsUpdate=true;
  }
  function spill(uniforms,player,lamps){
    if(!lamps)return;
    for(const {paint:bodies,front,travel} of fleet.values())for(let i=0;i<bodies.count&&uniforms.count.value<uniforms.poses.value.length;i++){
      if(travel!=null&&travel<=.8)break;
      bodies.getMatrixAt(i,matrix);
      // Road lighting consumes world-space poses, including the batch origin.
      matrix.elements[12]+=bodies.position.x;
      matrix.elements[14]+=bodies.position.z;
      if((matrix.elements[12]-player.x)**2+(matrix.elements[14]-player.z)**2>95**2)continue;
      const j=uniforms.count.value++;
      const inverse=uniforms.poses.value[j].copy(matrix).invert();
      inverse.elements[14]-=front.z;
      uniforms.colors.value[j].setScalar(.55*(travel==null?lamps:(travel-.8)*5));
    }
  }
  function dispose(){
    shadow.dispose();
    for(const mesh of meshes){
      scene.remove(mesh);
      mesh.dispose();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
  const frustum=new T.Frustum(),projection=new T.Matrix4(),bounds=new T.Sphere();
  function intersects(c){
    bounds.center.set(c.x,c.y+.8,c.z);
    bounds.radius=Math.hypot(c.halfLength,c.halfWidth,1.2);
    if(frustum.intersectsSphere(bounds))return true;
    if(!c.trailer)return false;
    bounds.center.set(c.trailer.x,c.y+2,c.trailer.z);
    bounds.radius=Math.hypot(c.trailer.halfLength,c.trailer.halfWidth,2.2);
    return frustum.intersectsSphere(bounds);
  }
  function visibility(camera){
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    return intersects;
  }
  return {render,spill,visibility,dispose,meshes};
}
