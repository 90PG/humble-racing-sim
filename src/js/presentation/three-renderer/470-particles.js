// Points 圆点雨的读法问题：屏幕上只有 2–4px 的半透明圆点，不贴着玻璃根本注意不到在下雨。
// 降水因此独立成层——雨 = 沿下落速度拉长的线段粒子（尾在上方，1px 线宽但长 0.6–1.2 m，
// 运动起来就是雨的读法），雪 = 加大加亮的慢速圆片带横摆。容量池与尘/烟/胎雾分开（PCAP），
// 大雨不再跟胎雾抢粒子；雨/雪同池互斥（雪按赛段气候定），1600 容量峰值够用
function pointFadeShader(material){ // 逐粒子 alpha/尺寸注入（粒子系统同款写法，雪片复用）
  material.onBeforeCompile=shader=>{
    shader.vertexShader=`
      attribute float particleAlpha;
      attribute float particleSize;
      varying float vParticleAlpha;
    `+shader.vertexShader.replace('gl_PointSize = size;', 'gl_PointSize = size * particleSize; vParticleAlpha = particleAlpha;');
    shader.fragmentShader='varying float vParticleAlpha;\n'+shader.fragmentShader.replace('#include <map_particle_fragment>',`
      float r=length(gl_PointCoord*2.0-1.0);
      diffuseColor.a *= vParticleAlpha*(1.0-smoothstep(0.03,1.0,r));
      if(diffuseColor.a<0.002)discard;
    `);
  };
  return material;
}
function makeParticles(){
  const capacity=900;
  const geometry=new T.BufferGeometry();
  const attribute=(name,components)=>{
    const values=new Float32Array(capacity*components);
    geometry.setAttribute(name,new T.BufferAttribute(values,components).setUsage(T.DynamicDrawUsage));
    return values;
  };
  const position=attribute('position',3),color=attribute('color',3);
  const alpha=attribute('particleAlpha',1),size=attribute('particleSize',1);
  const particles=Array.from({length:capacity},()=>({age:0,life:0,p:new T.Vector3(),v:new T.Vector3(),kind:0})); // kind: 0=尘/烟/水雾（降水已独立成层）
  const points=new T.Points(geometry,pointFadeShader(new T.PointsMaterial({vertexColors:true,size:1,transparent:true,depthWrite:false})));
  points.frustumCulled=false;
  points.renderOrder=4;
  points.visible=false;
  game.scene.add(points);

  // —— 降水层：雨线段 + 雪圆片 ——
  const PCAP=1600;
  const dropGeo=new T.BufferGeometry();
  const dropAttr=(name,comps)=>{const v=new Float32Array(PCAP*comps);dropGeo.setAttribute(name,new T.BufferAttribute(v,comps).setUsage(T.DynamicDrawUsage));return v};
  // 每滴雨 = 一条线段（头/尾两个顶点 × 3 分量 = 每滴 6 个 float，itemSize 恒为 3）
  const dPos=dropAttr('position',3),dCol=dropAttr('color',3);
  const flakeGeo=new T.BufferGeometry();
  const flakeAttr=(name,comps)=>{const v=new Float32Array(PCAP*comps);flakeGeo.setAttribute(name,new T.BufferAttribute(v,comps).setUsage(T.DynamicDrawUsage));return v};
  const fPos=flakeAttr('position',3),fCol=flakeAttr('color',3),fA=flakeAttr('particleAlpha',1),fS=flakeAttr('particleSize',1);
  const drops=Array.from({length:PCAP},()=>({age:0,life:0,x:0,y:0,z:0,vx:0,vy:0,vz:0,floor:0,snow:false,dead:true}));
  const rainMesh=new T.LineSegments(dropGeo,new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.85,depthWrite:false}));
  rainMesh.frustumCulled=false;rainMesh.renderOrder=4;rainMesh.visible=false;game.scene.add(rainMesh);
  const snowMesh=new T.Points(flakeGeo,pointFadeShader(new T.PointsMaterial({vertexColors:true,size:1,transparent:true,depthWrite:false})));
  snowMesh.frustumCulled=false;snowMesh.renderOrder=4;snowMesh.visible=false;game.scene.add(snowMesh);
  // 雪片逐帧写位置/颜色/alpha/尺寸（尺寸带序号参差，更像乱飘的鹅毛而非激光点阵）
  function flakeWrite(i,d,bright){
    const j=i*3,fade=Math.min(1,(d.life-d.age)*3);
    fPos[j]=d.x-snowMesh.position.x;fPos[j+1]=d.y;fPos[j+2]=d.z-snowMesh.position.z;
    const c=bright*fade;
    fCol[j]=c;fCol[j+1]=c;fCol[j+2]=Math.min(1,c*1.05);
    fA[i]=.7*fade;fS[i]=.62+((i*7)%5)*.08;
  }

  const dust=new T.Color(),smoke=new T.Color(0xc9c9c7),spray=new T.Color(0xdde7e9);
  let cursor=0,carry=0,rCursor=0;
  return {
    clear(){
      for(const puff of particles)puff.life=0;
      alpha.fill(0);
      geometry.attributes.particleAlpha.needsUpdate=true;
      points.visible=false;
      cursor=0;carry=0;
      for(const d of drops){d.life=0;d.dead=false} // update 下一帧折叠线段/清雪片
      this._rcarry=0;
    },
    emit(car,forward,right,surface,dt){
      const speed=Math.abs(car.speed);
      const loose=surface==='gravel'||surface==='grass'||surface==='snow'||surface==='mud';
      // 湿路喷雾：原本只有 wet/ice 路面喷，现在动态天气下地湿也算（干燥柏油上洒水赛车线才是这条路的常态）
      const wet=surface==='wet'||surface==='ice'||(weather&&weather.wet>.35&&!loose);
      const scrub=smooth((Math.abs(car.lateral)+car.wheelspin*4-1.65)/5.2);
      const moving=smooth((speed-3)/14);
      const strength=loose?Math.max(moving*.73,scrub):wet?moving*.36:scrub;
      const rate=(settings.quality==='low'?32:56)*strength;
      if(rate<=0){carry=0;return}
      carry+=rate*dt;
      const count=Math.floor(carry);
      carry-=count;
      const tint=surface==='snow'?spray:loose?dust.setHex(game.stageDef.dust):wet?spray:smoke;
      for(let k=0;k<count;k++){
        const i=cursor++%capacity,puff=particles[i],j=i*3;
        const side=car.spec.bike?(Math.random()-.5)*.16:(i%2?1:-1)*(car.spec.tw*.5+Math.random()*.18);
        const rear=(car.spec.wheelbase*car.spec.wdF+.14+Math.random()*.4)*Math.sign(car.speed||1);
        puff.p.copy(car.position).addScaledVector(right,side).addScaledVector(forward,-rear);
        puff.p.y=car.position.y+.13;
        tint.toArray(color,j);
        puff.age=0;
        puff.life=(wet?.36:.65)+Math.random()*(wet?.28:.58);
        puff.v.copy(car.velocity).multiplyScalar(wet?.13:.18)
          .addScaledVector(right,(Math.random()-.5)*1.25);
        puff.v.y=(wet?.28:.42)+Math.random()*.53;
      }
    },
    update(dt){
      // 降水层先更新：它独立于尘雾池，尘雾空闲时的早退不能跳过降水（倒计时无胎雾，旧写法下雨永远不出现）
      // 保留双精度世界位置来积分，每帧仅上传相机附近的偏移量。
      const {x:cx,z:cz}=game.camera.position;
      rainMesh.position.set(cx,0,cz);snowMesh.position.copy(rainMesh.position);points.position.copy(rainMesh.position);
      let rVis=false,sVis=false;
      for(let i=0;i<PCAP;i++){
        const d=drops[i];
        if(d.life<=0){
          if(!d.dead){d.dead=true;const j=i*6;dPos.fill(0,j,j+6);fA[i]=0}
          continue;
        }
        d.dead=false;
        d.age+=dt;
        d.x+=d.vx*dt;d.y+=d.vy*dt;d.z+=d.vz*dt;
        if(d.snow){
          d.x+=Math.sin(d.age*2.1+i)*dt*.7;
          flakeWrite(i,d,.92);
          sVis=true;
        }else{
          const j=i*6,trail=.038+(-d.vy)*.001; // 21–25 m/s → 尾迹 0.8–1.4 m
          const x=d.x-cx,z=d.z-cz;
          dPos[j]=x;dPos[j+1]=d.y;dPos[j+2]=z;
          dPos[j+3]=x-d.vx*trail;dPos[j+4]=d.y-d.vy*trail;dPos[j+5]=z-d.vz*trail;
          // 雨丝要"暗"：雨天背景是亮灰雾，深色丝才有对比度（亮丝会融进天空）；亮度兼做尾端淡出
          const fade=Math.min(1,(d.life-d.age)*6)*(.75+.25*Math.sin(i*12.9898)); // 微明暗参差，避免整条线墙死板
          dCol[j]=dCol[j+3]=.11*fade;dCol[j+1]=dCol[j+4]=.14*fade;dCol[j+2]=dCol[j+5]=.19*fade;
          rVis=true;
        }
        if(d.vy<0&&d.y<d.floor)d.life=0;
      }
      rainMesh.visible=rVis;snowMesh.visible=sVis;
      if(rVis)for(const attr of Object.values(dropGeo.attributes))attr.needsUpdate=true;
      if(sVis)for(const attr of Object.values(flakeGeo.attributes))attr.needsUpdate=true;
      // 尘/烟/胎雾（原 900 池）
      let visible=false;
      for(let i=0;i<capacity;i++){
        const puff=particles[i];
        if(puff.life<=0){if(alpha[i])alpha[i]=0;continue}
        puff.age+=dt;
        const t=puff.age/puff.life;
        if(t>=1){puff.life=0;alpha[i]=0;continue}
        const j=i*3;
        const p=puff.p.addScaledVector(puff.v,dt);
        position[j]=p.x-cx;position[j+1]=p.y;position[j+2]=p.z-cz;
        puff.v.multiplyScalar(Math.exp(-1.9*dt));
        size[i]=lerp(.40,2.15,t);
        alpha[i]=.26*smooth(t*13)*(1-smooth(t));
        visible=true;
      }
      if(!visible&&!points.visible)return;
      points.visible=visible;
      for(const attr of Object.values(geometry.attributes))attr.needsUpdate=true;
    },
    // 降水发射器：在相机周围的高空生成，落地即消。雪慢速横摆，雨 21–25 m/s 下坠
    rain(dt,intensity){
      if(intensity<=.03){this._rcarry=0;return}
      const rate=(settings.quality==='low'?200:600)*intensity;
      this._rcarry=(this._rcarry||0)+rate*dt;
      const count=Math.floor(this._rcarry);
      this._rcarry-=count;
      if(!count)return;
      // 生成盒以相机为中心（不是车），且大部分在视线高度附近：雨要从镜头旁掠过才有存在感——
      // 旧写法生成在车顶上方 12–28 m，近处全在视锥上缘、远雨挤在远平面；生成在眼高 ±几米，
      // 近景雨丝会被透视拉成长线，大雨的"糊脸"感才出得来
      const cx=game.camera.position.x,cz=game.camera.position.z,cy=game.camera.position.y,base=game.car?game.car.position.y:0;
      for(let k=0;k<count;k++){
        const d=drops[rCursor++%PCAP];
        d.x=cx+(Math.random()-.5)*64;
        d.z=cz+(Math.random()-.5)*64;
        d.y=cy-3+Math.random()*16;
        d.age=0;d.dead=false;
        d.floor=base-8;
        const snow=Math.random()<(weather?.snowFraction??0);
        if(snow){
          d.snow=true;d.life=5;
          d.vx=(Math.random()-.5)*1.6;d.vy=-1.8-Math.random()*1.2;d.vz=(Math.random()-.5)*1.6;
        }else{
          d.snow=false;d.life=2.6;
          d.vx=(Math.random()-.5)*2.4;d.vy=-21-Math.random()*4;d.vz=(Math.random()-.5)*2.4;
        }
        d.vx+=(weather?.windX||0)*(snow?.8:.48);
        d.vz+=(weather?.windZ||0)*(snow?.8:.48);
      }
    }
  };
}
