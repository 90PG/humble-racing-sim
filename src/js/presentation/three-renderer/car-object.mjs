// ---------- 车辆组装与车型热切换（自 320-car-object.js 迁移） ----------
// 页面态经 deps 注入：game/settings/着色与规格直传；晚定义或可变的全局（demo、trafficAvailable、
// cameraMode、cameraSnap）由 320-car-object.js 薄壳以惰性 getter 提供，测试直接传桩。
// T 经 three-context 注入；壳体/车轮/细节构建来自 car-body 与 mountain-bike-mesh。
import {miniStripeFinish} from './mini-stripes.mjs';
import {apply787BPaint} from './mazda787b-paint.mjs';
import {refitND} from './nd-equipment.mjs';
import {T} from "./three-context.mjs";
import {lerp,clamp,damp,smooth} from "../../simulation/math.mjs";
import {CAR_SHAPES} from "../../simulation/vehicle-dynamics/body-shapes.mjs";
import {nzBusLiveryAt} from "./nz-bus-livery.mjs";
import {BUS_LIVERY_SCHEMES,BUS_LIVERY_CUSTOM} from "../../simulation/vehicle-dynamics/bus-liveries.mjs";
import {buildMountainBike} from "./mountain-bike-mesh.mjs";
import {
  buildMotorcycle,buildUtilityShell,buildCommercial,buildX6Shell,buildSimpleCarShell,
  buildConvertibleCabin,buildCarCabin,buildDriver,buildCarDetails,buildCarWheels,carMesh,
  motorcycleFork,motorcycleSwingarm,buildSemitrailer,fitCarWheels,carFacetGeometry,carMeshPart,
  buildRearWing,treadStyleKey,tyreTreadMaterial,
} from "./car-body.mjs";

export function createCarObject(deps){
function solveVehicleGroundPose(car,dt,heightAt=deps.contactHeight){
  const fx=Math.sin(car.yaw),fz=Math.cos(car.yaw);
  const {x,z}=car.position;
  let front=0,rear=0,left=0,right=0,frontZ=0,rearZ=0,width=0;
  for(const wheel of car.wheels){
    const wx=car.spec.bicycle?0:wheel.pivot.position.x,wz=wheel.z;
    const h=heightAt(x+wx*fz+wz*fx,z-wx*fx+wz*fz,car.trackIndex,car.refY!=null?car.refY:car.position.y);
    const count=car.spec.bike?1:!wheel.front&&car.spec.dimensions?.tandem?4:2;
    if(wheel.front){front+=h/count;frontZ+=wz/count}else{rear+=h/count;rearZ+=wz/count}
    if(wx<0)left+=h/count;else right+=h/count;
    width+=Math.abs(wx)/count;
  }
  if(!width&&!car.spec.bike)return;
  const pitch=Math.atan2(rear-front,frontZ-rearZ);
  const roll=width?Math.atan2(right-left,width):0;
  const height=lerp(rear,front,-rearZ/(frontZ-rearZ));
  const blend=dt===0?1:1-Math.exp(-28*dt);
  car.position.y=lerp(car.position.y,height,blend);
  car.pitch=lerp(car.pitch,pitch,blend);
  car.roll=lerp(car.roll,roll,blend);
}

function makeCar(initialType,lite=false){
  // lite=true 只构建 initialType（缺省当前车）一款车型的壳——比赛模式的 AI 对手一台实例一套壳，
  // 全车系都建的话会重复创建大量车身几何，加载时间与显存都吃不消。幽灵车/玩家不传 lite，照旧全建
  const initId=deps.CAR_ORDER.includes(initialType)?initialType:(deps.settings.car||'c6z06');
  const root=new T.Group(),body=new T.Group();root.add(body);
  const matte=color=>new T.MeshStandardMaterial({color,roughness:.86});
  const light=(color,intensity)=>new T.MeshStandardMaterial({
    color,emissive:color,emissiveIntensity:intensity,roughness:.66
  });
  const tire=matte(0x20242a),glass=matte(0x34495b),trim=matte(0x212832);
  glass.roughness=.19;glass.metalness=.52;glass.envMapIntensity=1.45;
  const headlight=light(0xffffff,.85),tail=light(0xe32032,1.35);

  // 接触阴影：几何取通用尺寸 3.0×5.2，setType 里按车型脚印收-scale——真太阳影子由 shadow map 出，
  // 这块贴片只负责贴地暗角；比车身大一圈的浓晕在斜机位下会读成"影子跟车错位"
  const shadow=new T.Mesh(new T.PlaneGeometry(3.0,5.2),new T.MeshBasicMaterial({map:deps.contactShadow(),transparent:true,opacity:.45,depthWrite:false}));
  shadow.userData.hideInHoodView=true;
  shadow.rotation.x=-Math.PI/2;shadow.position.y=.02;root.add(shadow);

  const wheelShadowGeometry=new T.PlaneGeometry(.82,1.03);
  wheelShadowGeometry.rotateX(-Math.PI/2);
  const wheelShadowMaterial=shadow.material.clone();
  wheelShadowMaterial.opacity=.42;
  const wheelShadows=Array.from({length:6},()=>{
    const patch=new T.Mesh(wheelShadowGeometry,wheelShadowMaterial);
    patch.visible=false;
    root.add(patch);
    return patch;
  });

  const models={};
  // 车身拉花（458 蓝白条纹 / Viper 双白条纹 / A3 电影涂装贴花，userData.stripe 打标的分面组）：
  // 开关存 settings.appearance[type].stripes（false=纯色车身，缺省=原厂拉花）。
  // buildCarDetails 的组挂 shell 下，车库预览/画像克隆天然跟随；引擎盖视角由 exteriorMeshes 循环一并处理。
  const applyStripes=(m,type)=>{
    m.stripesOn=deps.settings.appearance?.[type]?.stripes!==false;
    for(const part of m.stripes)part.visible=m.stripesOn;
  };
  for(const [type,spec] of Object.entries(deps.CAR_SPECS)){
    if(lite&&type!==initId)continue;
    // 单车装配失败不再拖垮整页（并行建模会话的半成品 shape 常见）：跳过该车并醒目告警，
    // 交由所属会话修复；setType 到未装配车型会读不到 models[type]，控制台先有这里的定位输出。
    const shell=new T.Group(),wheelsGroup=new T.Group();
    try{
    const shape=CAR_SHAPES[type];
    shell.position.y=spec.rideLift||0;
    body.add(shell);
    root.add(wheelsGroup);
    const paint=matte(spec.paintColor);
    if(type==='787b')apply787BPaint(T,paint,spec.paintOptions);
    const roofColor=shape.roofColor??spec.accentColor;
    // 车顶永远独立材质（默认同色、外观不变）：车库改色时车漆/车顶要能分开调，此前 5 车 roof===paint 共享一个实例
    const roof=matte(roofColor??spec.paintColor);
    for(const coat of [paint,roof]){coat.roughness=shape.paintRoughness??.31;coat.metalness=.32;coat.envMapIntensity=1.2}
    const head=shape.headIntensity==null?headlight:light(0xffffff,shape.headIntensity);
    const commercial=shape.commercial;
    const rim=matte(shape.rimColor);rim.roughness=.38;rim.metalness=.59;
    let cycle=null;
    if(spec.bicycle)cycle=buildMountainBike(shell,wheelsGroup,spec,shape,paint,roof,rim);
    else if(spec.bike)buildMotorcycle(shell,shape,spec,paint,roof,glass,trim,head,tail);
    else if(shape.tailgate)buildUtilityShell(shell,shape,spec,paint,trim,roof,glass);
    else if(commercial)buildCommercial(shell,type,shape,spec,paint,roof,glass,trim,head,tail);
    else{
      if(type==='x6mf96')buildX6Shell(shell,shape,spec,paint,trim);
      else buildSimpleCarShell(shell,shape,spec,paint,trim);
      if(shape.cockpit)buildConvertibleCabin(shell,shape,trim,glass,paint,roof);
      else buildCarCabin(shell,shape,roof,glass,shape.blackPillars?trim:paint);
    }
    const driver=shape.cockpit?buildDriver(shell,shape,spec,trim,cycle):null;
    rim.vertexColors=!cycle;
    if(!cycle)rim.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',
        'diffuseColor.rgb = vColor.rgb * mix(vec3(1.0), diffuseColor.rgb, vColor.a);');
    };
    const factoryWing=!commercial&&!spec.bike?buildCarDetails(shell,type,shape,paint,trim,head,tail,roof):null;
    const wheels=cycle?.wheels??buildCarWheels(wheelsGroup,spec,tire,rim);
    if(shape.spareDepth){
      // 固定在尾门上的原厂后轮。共享几何，不增加悬挂、滚动或制动通道。
      const stock=wheels.find(w=>!w.front).stock;
      const rear=shape.body[0][0]-shape.spareDepth;
      const spareTread=treadStyleKey(spec);
      for(const [name,geometry,material] of [['Spare tyre',stock.tyre,spareTread?tyreTreadMaterial(spareTread):tire],['Spare rim',stock.rim,rim]]){
        const part=carMesh(shell,geometry,material);
        part.name=name;
        part.rotation.x=-Math.PI/2;
        part.position.set(0,shape.spareY,rear+stock.width/2);
      }
    }
    if(spec.bike&&!cycle){
      motorcycleFork(wheels[0],spec,paint);
      motorcycleSwingarm(wheels[1],spec,trim);
    }
    // 镜头在挡风玻璃前方，按车头高度和长度保持相近的引擎盖取景。
    const [windscreenY,,windscreenZ]=shape.windscreen??[shape.cabin[0][0],0,shape.cabin[0][3]];
    const [noseZ,,noseY]=shape.body[shape.body.length-1];
    const cameraZ=windscreenZ+.10;
    const cameraY=Math.max(windscreenY+.25,noseY+.44*(noseZ-cameraZ))+shell.position.y;
    const hoodCamera=new T.Vector3(0,cameraY,cameraZ);
    if(spec.bike)hoodCamera.set(0,spec.bike.seat+(spec.bike.sport?.55:.708),type==='monkey125'?.119:.302);
    if(cycle)hoodCamera.set(0,1.42,-.165);
    const trailer=spec.rig?buildSemitrailer(root,spec.rig,paint,trim,tail,tire):null;
    models[type]={shell,wheelsGroup,wheels,hoodCamera,paint,roof,rim,trailer,driver,cycle,
      factoryWing,wing:factoryWing,wingStyle:'factory'};
    if(shape.racingStripes){
      const model=models[type];
      model.setRacingStripe=miniStripeFinish(T,model,shape.racingStripes);
      model.setRacingStripe(deps.settings.appearance?.[type]?.racingStripe);
    }
    const stripes=[];
    shell.traverse(o=>{if(o.userData.stripe)stripes.push(o)});
    if(stripes.length){models[type].stripes=stripes;applyStripes(models[type],type)} // 装配即按存档落拉花开关
    if(!cycle)fitCarWheels(models[type],spec,deps.settings.setup[type]?.rimStyle,deps.settings.setup[type]);
    }catch(e){
      console.error(`[makeCar] ${type} 装配失败，已跳过（该车型暂不可用，待所属会话修复 shape）：`,e);
      body.remove(shell);root.remove(wheelsGroup);
    }
  }
  const exteriorMeshes=new Set();let hoodView=false;
  root.traverse(o=>{if(o.userData.hideInHoodView)exteriorMeshes.add(o)});

  deps.game.scene.add(root);

  const carObj={
    root,body,models,wheels:models[initId].wheels,tail,
    type:initId,spec:deps.CAR_SPECS[initId],
    position:new T.Vector3(),velocity:new T.Vector3(),
    yaw:0,pitch:0,roll:0,speed:0,lateral:0,steerAngle:0,rpm:0,rpmVal:950,gear:1,shiftT:0,shiftDir:0,
    ax:0,ay:0,yawRate:0,loadAx:0,loadAy:0,wheelspin:0,reverseHold:0,reversePedal:0,reverseGear:false,sPitch:0,sPitchV:0,sRoll:0,sRollV:0,
    trackIndex:3,surface:'gravel',distance:0,topSpeed:0,offroad:false,slip:0,
    // 颜色自定义的统一应用点：按存档（deps.carColorOf，缺省回落原厂）重涂该车型车漆/车顶/轮毂。
    // setType 每次调它 → 玩家车/幽灵车创建即着色、V 键换车即换色，车库画像（542 逐车 setType）同走这里；
    // 改色落盘后在 545 的 carColorChanged 里对两个现存实例直调本方法
    setColor(type){
      const id=deps.CAR_ORDER.includes(type)?type:'c6z06',m=models[id],rp=this.rivalPaint;
      // rivalPaint：比赛对手的强制涂装（互异色，车手识别）；普通车走车库存档口径
      m.setRacingStripe?.(rp?undefined:deps.settings.appearance?.[id]?.racingStripe);
      m.paint.color.set(rp?.paint||deps.carColorOf(id,'paint'));
      m.roof.color.set(rp?.roof||((id==='majesta04'||id==='grs184'||CAR_SHAPES[id].roofMatchesPaint||CAR_SHAPES[id].ndTop==='rf')&&rp?.paint)||deps.carColorOf(id,'roof'));
      m.shell.hardtopPaint?.color.set(rp?.hardtop??rp?.paint??deps.carColorOf(id,'hardtop'));
      m.rim.color.set(rp?.rim||deps.carColorOf(id,'rim'));
      if(m.driver){
        m.driver.helmet.color.set(rp?.factory?0xf6f4ee:rp?.roof||deps.carColorOf(id,'helmet'));
        m.driver.suit.color.set(rp?.paint||deps.carColorOf(id,'suit'));
        m.driver.group.visible=!hoodView&&(!!rp||deps.settings.driverVisible?.[id]!==false);
      }
      if(id==='bus')this.applyBusLivery(true);
    },
    applyBusLivery(force=false){
      const model=models.bus;
      // 玩家手选运营涂装（车库外观区）全国生效，优先于地区自动；缺省维持按位置自动。
      const chosen=deps.settings.appearance?.bus?.livery;
      // custom=自定义车漆模式：全国让位车库车漆；缺省/auto 维持按地区自动（NZ 坐标判定）
      const palette=this.rivalPaint?.factory||chosen===BUS_LIVERY_CUSTOM?null
        :chosen?BUS_LIVERY_SCHEMES[chosen]
        :deps.game.track?.nation==='nz'?nzBusLiveryAt(this.position.x,this.position.z,deps.NZ_INDEX??[]):null;
      if(!force&&model.livery===palette)return;
      model.livery=palette;
      for(const [id,mark] of Object.entries(model.shell.busMarks))mark.visible=palette?.mark===id;
      const base=palette?.body??this.rivalPaint?.paint??deps.carColorOf('bus','paint');
      model.paint.color.set(base);
      for(const [key,material] of Object.entries(model.shell.busPaint)){
        const fallback=key==='roof'?(this.rivalPaint?.roof??deps.carColorOf('bus','roof')):base;
        material.color.set(palette?.[key]??fallback);
      }
    },
    syncHardtop(type){
      const shell=models[type]?.shell;
      if(lite||!shell?.fitHardtop)return;
      shell.fitHardtop(deps.settings.appearance?.[type]?.dht===true);
      if(this.type===type)this.softTop=shell.softTop;
    },
    syncNDParts(type){
      const model=models[type],shape=CAR_SHAPES[type];
      if(lite||!model||!shape.ndSlots)return;
      refitND(model,shape,deps.settings.appearance?.[type]?.ndParts);
    },
    syncWing(type){
      const model=models[type],shape=CAR_SHAPES[type];
      if(lite||!model||!shape.wingFit)return;
      const saved=deps.settings.appearance?.[type]?.wing;
      const style=shape.wingFit.styles.includes(saved)?saved:'factory';
      if(model.wingStyle===style)return;
      // Older one-piece wings need a closed alternative deck. Keep the
      // untouched factory skin for traffic and for returning to stock.
      if(shape.wingFit.barePanel){
        const panel=model.shell.children[0];
        if(style==='factory'){
          panel.geometry.dispose();
          panel.geometry=model.factorySkin;
          model.factorySkin=null;
        }else if(!model.factorySkin){
          model.factorySkin=panel.geometry;
          panel.geometry=carFacetGeometry(carMeshPart(shape.wingFit.barePanel(shape.mesh),'paint'));
        }
      }
      // Detach instead of hiding. Garage portraits reset visibility on clones.
      const old=model.wing;
      if(old){
        model.shell.remove(old);
        exteriorMeshes.delete(old);
        if(old!==model.factoryWing)old.traverse(o=>o.geometry?.dispose());
      }
      model.wingStyle=style;
      const wing=model.wing=style==='factory'?model.factoryWing:
        style==='none'?null:buildRearWing(shape,style,model.paint,trim);
      if(!wing)return;
      wing.visible=!hoodView;
      if(model.paint.transparent)wing.traverse(o=>{o.castShadow=o.receiveShadow=false});
      exteriorMeshes.add(wing);
      model.shell.add(wing);
    },
    // 车身拉花开关（545 changeStripes 同口径：直涂可见性，不碰物理不作废本圈）。
    // 引擎盖视角下车顶条纹属于 exteriorMeshes，随视角一并隐藏
    syncStripes(type){
      const m=models[type];
      if(m?.setRacingStripe)m.setRacingStripe(this.rivalPaint?undefined:deps.settings.appearance?.[type]?.racingStripe);
      if(!m?.stripes)return;
      applyStripes(m,type);
      for(const part of m.stripes)if(part.userData.hideInHoodView)part.visible=m.stripesOn&&!hoodView;
    },
    syncWheels(type){
      const model=models[type];
      if(!model)return;
      const before=model.wheels.map(w=>w.rolling);
      if(!model.cycle)fitCarWheels(model,deps.CAR_SPECS[type],deps.settings.setup[type]?.rimStyle,deps.settings.setup[type]);
      model.rim.color.set(this.rivalPaint?.rim||deps.carColorOf(type,'rim'));
      if(type!==this.type)return;
      for(const [i,w] of model.wheels.entries()){
        const factor=before[i]/w.rolling;
        if(i<4){
          const channels=this.spec.bike?[i*2,i*2+1]:[i];
          for(const channel of channels){
            if(this.wheelOmega)this.wheelOmega[channel]*=factor;
            if(this.wheelOmegaVis)this.wheelOmegaVis[channel]*=factor;
          }
        }
        wheelShadows[i].scale.set((w.width*2+.12)/.82,1,w.radius*2*1.28/1.03);
      }
    },
    setType(type){
      const t=deps.CAR_ORDER.includes(type)?type:'c6z06',sp=deps.CAR_SPECS[t];
      const popups=models[t].shell.popups;
      if(popups&&this.type!==t)popups.up=popups.autoUp;
      if(this.type!==t)this.rsDrift=false;
      this.popups=popups;
      if(this.type!==t)this.softTop?.settle();
      this.softTop=models[t].shell.softTop;
      this.type=t;
      this.spec=sp;
      this.steerAngle=clamp(this.steerAngle,-sp.maxSteer,sp.maxSteer);
      for(const [id,model] of Object.entries(models)){
        const active=id===t;
        model.shell.visible=active;
        model.wheelsGroup.visible=active;
        if(model.trailer)model.trailer.pivot.visible=active;
      }
      this.wheels=models[t].wheels;
      this.semi=models[t].trailer;
      if(this.semi)this.semi.pivot.rotation.set(0,0,0);
      for(const patch of wheelShadows)patch.visible=false;
      this.syncWheels(t);
      this.syncWing(t);
      this.syncHardtop(t);
      this.headlamps=models[t].shell.userData.headlamps;
      this.hoodCamera=models[t].hoodCamera;
      this.setColor(t); // 车漆/车顶/轮毂按存档着色（makeCar 收尾的首次 setType 也在这里上色）
      // 阴影贴片对齐车型脚印：长=车长×1.08、宽=车宽×1.18（接触暗角略溢出车身），车中偏移对齐
      const sh=CAR_SHAPES[t],zs=sh.body.map(b=>b[0]),
        zMin=Math.min(zs[0]-(sh.spareDepth||0),models[t].wing&&sh.wing?sh.wing[0]:Infinity),zMax=Math.max(...zs),
        wOut=Math.max(...this.wheels.map(w=>Math.abs(w.pivot.position.x)+w.width/2),...sh.body.map(b=>Math.abs(b[1])));
      shadow.scale.set(wOut*2.36/3,(zMax-zMin)*1.08/5.2,1);
      shadow.position.z=(zMin+zMax)/2;
      deps.resetPowertrain(this);
      // 行驶中热切换车型：轮速继承当前车速，避免短暂抱死顿挫
      const speed=Math.max(-14,this.speed||0);
      this.wheelOmega=Array.from({length:4},(_,i)=>speed/this.wheels[sp.bike?i>>1:i].rolling);
      this.wheelOmegaVis=this.wheelOmega.slice();
    },
    reset(nearIndex=null,pose=null,track=deps.game.track){
      this.lastResetTrail=false;
      if(!pose&&nearIndex==null&&this===deps.game.car&&track.park){
        // 山地车回到步道：腾空/落坡时 refY 挂在车高、冲出骑线时又常离步道中心好几米（离公路反而近），
        // 旧的 ±4m 高度闸和「离路近就归路」闸会把骑行者扔到几百米外的公路——8~16m 内最近的步道层
        // （nearest 已按层加权）就是回程目标，只拒绝头顶过高的层（桥/高架步道）。其他载具维持旧口径。
        const reach=this.spec.bicycle?16:8;
        const hit=track.park.nearest(this.position.x,this.position.z,reach,this.refY);
        if(hit&&(this.spec.bicycle
          ?hit.y<=this.refY+7
          :Math.abs(hit.y-this.refY)<4&&hit.distance<Math.max(hit.trail.width,Math.min(7,this.distance)))){
          pose=track.park.pose(hit);
          this.lastResetTrail=true;
        }
      }
      const n=nearIndex==null?track.nearest(this.position.x,this.position.z,this.trackIndex,this.refY).index:clamp(nearIndex,0,track.count-2),s=track.samples[n];
      // 按样点复位（发车格 / 助跑点 / 测试传送）：赛线在这里可能离中线好几米，直接摆到线上、车头对准赛线，自动驾驶从第一帧起就在自己的线上
      const L=nearIndex!=null&&deps.demo?.line?.n===track.count?deps.demo.line:null;
      if(pose){this.position.copy(pose.point);this.yaw=pose.yaw}
      else if(L){const dx=L.qx[Math.min(track.count,n+1)]-L.qx[Math.max(0,n-1)],dz=L.qz[Math.min(track.count,n+1)]-L.qz[Math.max(0,n-1)];this.position.set(L.qx[n],s.p.y,L.qz[n]);this.yaw=Math.atan2(dx,dz)}
      else{this.position.copy(s.p);this.yaw=Math.atan2(s.t.x,s.t.z)}
      if(this===deps.game.car&&track.nation==='nz'&&deps.settings.traffic!=='off'&&deps.trafficAvailable()){
        if(!pose&&!L)this.position.addScaledVector(s.r,deps.roamLaneOffset(s,track.roads[s.road]));
      }
      this.refY=pose?.point.y??s.p.y;
      this.velocity.set(0,0,0);this.speed=this.lateral=this.ax=this.ay=0;
      this.sPitch=this.sPitchV=this.sRoll=this.sRollV=0;
      this.yawRate=this.loadAx=this.loadAy=this.steerAngle=this.wheelspin=this.slip=this.reverseHold=this.reversePedal=this.brakePedal=0;
      this.reverseGear=false; // 倒挡口令不得跨复位残留
      this.steerReq=this.kbSelf=this.kbCounter=this.kbSlide=0;this.kbLimit=null; // 转向助理状态不得跨复位残留（NaN/满舵卡死一并清掉）
      this.distance=0;this.surface=pose?.trail?'gravel':track.surface(n,0);this.offroad=false;
      deps.resetPowertrain(this);
      this.trackIndex=n;
      solveVehicleGroundPose(this,0,track.contactHeight);
      if(this.semi)this.semi.pivot.rotation.set(0,0,0);
      if(this===deps.game.car){
        deps.cameraSnap=true;
        deps.game.particles?.clear();
      }
      this.root.position.copy(this.position);this.root.rotation.set(this.pitch,this.yaw,this.roll,'YXZ');
    },
    updateVisual(dt,inputState){
      const step=Math.min(dt,.04),spd=Math.abs(this.speed),sp=this.spec,fp=deps.cameraMode===1&&this===deps.game.car;
      this.softTop?.update(dt);
      if(this.popups)this.popups.update(dt,!!deps.cityLight&&deps.cityLight.popupOn);
      if(this.type==='bus')this.applyBusLivery();
      if(hoodView!==fp){
        hoodView=fp;
        for(const mesh of exteriorMeshes)mesh.visible=!fp&&!(mesh.userData.stripe&&!this.models[this.type].stripesOn);
        this.setColor(this.type);
      }
      this.root.position.copy(this.position);
      // 6-DOF：姿态直接取物理四元数（rb.q，body→world）；无 rb 的路径退回欧拉（台架/过渡兼容）
      if(this.rb)this.root.quaternion.set(this.rb.q[0],this.rb.q[1],this.rb.q[2],this.rb.q[3]);
      else this.root.rotation.set(this.pitch,this.yaw,this.roll,'YXZ');
      const orientation=this.root.quaternion;
      if(sp.bicycle){
        this.models[this.type].shell.visible=true;
      }else if(sp.bike){
        this.models[this.type].shell.visible=!fp;
        // Physics integrates the centre of mass. The mesh origin is the
        // contact line, which moves outboard as the rider leans in.
        this.root.position.y+=sp.cgHeight;
        this.root.position.add(new T.Vector3(0,-sp.cgHeight,0).applyQuaternion(orientation));
      }
      if(this.semi){
        const {pivot,rig,axles,radius}=this.semi,t=this.trailer;
        const yaw=t?.yaw??this.yaw;
        const pin=pivot.position.clone().applyQuaternion(orientation).add(this.position);
        const y=deps.contactHeight(pin.x-rig.bogie*Math.sin(yaw),pin.z-rig.bogie*Math.cos(yaw),
          this.trackIndex,this.refY??this.position.y);
        const pitch=Math.asin(clamp((y+rig.height-pin.y)/rig.bogie,-.42,.42));
        pivot.quaternion.setFromEuler(new T.Euler(pitch,yaw,0,'YXZ')).premultiply(orientation.clone().invert());
        for(const axle of axles)axle.rotation.x=(t?.travel??0)/radius;
      }
      const up=new T.Vector3(0,1,0).applyQuaternion(orientation);
      const patch=new T.Vector3(),ref=this.refY!=null?this.refY:this.position.y;
      // 悬挂行程视觉：直读物理行程。压缩量>静态沉陷 → 弹簧被压缩，车轮相对车身上移；行程=0 → 悬挂伸展车轮下垂。
      // 旧的渲染网格松弛迭代退役——6-DOF 下 root 姿态本身就是物理解，再贴地会双重计入
      const suspensionLimit=sp.rideLift>0?.55:.42,sagF=sp.mass*9.81*sp.wdF/(2*(sp.suspKF??sp.suspK)),sagR=sp.mass*9.81*(1-sp.wdF)/(2*(sp.suspKR??sp.suspK)); // 每轴弹簧（545 细调）与 490 同口径
      for(let i=0;i<this.wheels.length;i++){
        const w=this.wheels[i],wheelShadow=wheelShadows[i];
        const x=w.pivot.position.x;
        const sag=w.front?sagF:sp.bicycle&&sp.rearTravel===0?0:sagR;
        const travel=clamp((this.rb?this.rb.travel[w.channel]:sag)-sag,-suspensionLimit,suspensionLimit);
        const offset=this.rb?(sp.rideDrop||0)+w.stock.radius-w.radius:0;
        w.pivot.position.y=w.radius+travel+offset;
        w.updateSwingarm?.();
        patch.set(x,travel+offset,w.z).applyQuaternion(orientation).add(this.root.position);
        const clearance=patch.y-deps.contactHeight(patch.x,patch.z,this.trackIndex,ref);
        wheelShadow.position.set(x,travel+offset+(.026-clearance)/Math.max(.4,up.y),w.z);
        wheelShadow.visible=!fp&&Math.abs(clearance)<.19;
        if(w.front&&!sp.bicycle)w.pivot.rotation.y=this.steerAngle;
        // 按物理轮速转动：起步烧胎、手刹与制动抱死在视觉上可见。物理轮序为前左 0、前右 1、后左 2、后右 3。
        // 轮速先过低通（~40ms 时间常数）再驱动网格：ABS 在抱死↔释放间以几十 Hz 循环，原始轮速在视觉上读成顿挫；
        // 循环纹波被滤平后手刹这类持续抱死仍完整可见
        if(!this.wheelOmegaVis)this.wheelOmegaVis=[0,0,0,0];
        const wi=w.channel;
        this.wheelOmegaVis[wi]=damp(this.wheelOmegaVis[wi],this.wheelOmega[wi]??this.speed/w.rolling,25,step);
        // 以滚动线速度驱动车轮网格，前后不同直径在地面上保持正确的旋转比例。
        w.spin.rotation.x+=this.wheelOmegaVis[wi]*w.rolling/w.radius*step;
      }
      // 车身姿态=物理刚体解（root 四元数已含全部载荷转移），旧的簧载视觉弹簧（sPitch/sRoll）退役
      this.body.position.y=0;this.body.rotation.x=0;this.body.rotation.z=0;

      const model=this.models[this.type];
      model.cycle?.update(this);
      if(model.cycle){
        // Keep the stopping animation local to this rider and out of physics.
        const grounded=!this.rb||this.rb.travel.some(t=>t>0);
        const speed=Math.abs(this.speed);
        model.standing=grounded&&!this.hopTime&&speed<(model.standing?.48:.16);
        const target=model.standing?1:0;
        const rate=target?4:6;
        const prev=model.support??target;
        model.support=grounded&&!this.hopTime?prev+clamp(target-prev,-rate*dt,rate*dt):0;
        if(model.driver?.group.visible){
          const t=model.support,plant=t*t*(3-2*t);
          let groundY=0;
          if(plant){
            const sole=new T.Vector3(.308,0,-.08).applyQuaternion(orientation).add(this.root.position);
            const h=deps.contactHeight(sole.x,sole.z,this.trackIndex,ref);
            if(Number.isFinite(h))groundY=clamp((h-sole.y)/Math.max(.5,up.y),-.14,.14);
          }
          model.driver.update(this,plant,groundY);
        }
      }else if(sp.bike&&model.driver?.group.visible){
        const grounded=!this.rb||this.rb.travel.some(t=>t>0);
        const stopping=this.reversePedal>.002&&this.speed<-.05&&!inputState.throttle;
        const target=grounded?(stopping?1:smooth((this.reverseHold-.2)/.4)):0;
        const support=model.support??0;
        model.support=target>=support?target:Math.max(target,support-5*dt);
        // Advance by road distance so the supporting boot stays planted.
        model.stride=model.support?((model.stride||0)+clamp(-this.speed,0,1.5)*dt/.8)%1:0;
        model.driver.update(this,model.support,(x,z)=>{
          patch.set(x,0,z).applyQuaternion(orientation).add(this.root.position);
          const h=deps.contactHeight(patch.x,patch.z,this.trackIndex,ref);
          return Number.isFinite(h)?clamp((h-patch.y)/Math.max(.5,up.y),-.14,.14):0;
        },model.stride);
      }else if(model.driver?.group.visible)model.driver.update?.(this);
      const braking=smooth((inputState.brake-.035)/.35);
      const stop=this.models[this.type].shell.stopLamp;
      if(stop)stop.emissiveIntensity=damp(stop.emissiveIntensity,4.6*braking,24,step);
      const brakeGlow=lerp(deps.cityLight?.42+.93*deps.cityLight.lamps:1.35,4.6,braking);
      this.tail.emissiveIntensity=damp(this.tail.emissiveIntensity,brakeGlow,24,step);
      // FOV 只归玩家车管：对手车也调 updateVisual（行驶姿态/轮转/刹车灯），不能抢相机的动态视场
      if(this===deps.game.car){
        const spread=sp.bike?smooth(spd/(sp.bicycle?19:46))*8:clamp(spd/55,0,1)*10;
        const targetFov=deps.settings.fov+(deps.cameraMode===0?spread:-6+(sp.bike?spread*.6:0));
        deps.game.camera.fov=damp(deps.game.camera.fov,targetFov,5,dt);deps.game.camera.updateProjectionMatrix();
      }
    }
  };
  for(const type of Object.keys(deps.settings.appearance??{})){
    carObj.syncNDParts(type);
    carObj.syncWing(type);
    carObj.syncHardtop(type);
  }
  carObj.setType(initialType||deps.settings.car||'c6z06');
  return carObj;
}

return {makeCar,solveVehicleGroundPose};
}
