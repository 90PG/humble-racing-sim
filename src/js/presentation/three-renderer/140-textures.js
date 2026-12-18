// 纯色路面由顶点色提供，贴图只绘制赛道标线和路缘色块。
function roadMarkings(circuit,cityMap=false){
  const c=document.createElement('canvas');c.width=128;c.height=64;
  const ctx=c.getContext('2d');
  ctx.fillStyle='#000';ctx.fillRect(0,0,c.width,c.height);
  ctx.fillStyle='#fff';
  if(circuit){
    ctx.fillRect(2,0,2,c.height);
    ctx.fillRect(124,0,2,c.height);
  }else if(cityMap){
    ctx.fillRect(0,10,2,30);
    ctx.fillRect(126,10,2,30);
  }else{
    ctx.fillRect(63,10,2,32);
    ctx.fillRect(2,0,1,c.height);
    ctx.fillRect(125,0,1,c.height);
  }
  const tex=new T.CanvasTexture(c);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=game.renderer.capabilities.getMaxAnisotropy();
  return tex;
}

function roadMaterial(stage){
  const circuit=!!stage.circuit;
  const marks=circuit||stage.roadTex==='tarmac';
  const material=new T.MeshStandardMaterial({
    vertexColors:true,roughness:.94,side:T.DoubleSide,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2
  });
  if(marks){
    // 自发光贴图的黑色区域不发光，标线直接叠在路面顶点色上。
    material.emissive.set(circuit?0xe8e6dd:0xb3aea0);
    material.emissiveIntensity=circuit?.7:.32;
    material.emissiveMap=roadMarkings(circuit,!!stage.cityMap);
  }
  if(stage.venue?.model==='tc2000')material.map=tsukubaAsphalt();
  if(stage.cityMap){
    const nz=stage.nation==='nz';
    material.map=streetAsphalt();
    material.emissiveIntensity=.47;
    material.onBeforeCompile=shader=>{
      shader.uniforms.roadWet=cityLight.wet;
      shader.uniforms.snowCover=cityLight.snow;
      shader.uniforms.lightsAt=cityLight.pools;
      shader.uniforms.night=cityLight.night;
      shader.vertexShader='varying vec3 streetPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n streetPosition=(modelMatrix*vec4(position,1.)).xyz;');
      shader.fragmentShader='varying vec3 streetPosition;uniform float night;uniform vec3 lightsAt[8];\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        if(night>.001){
          vec3 eye=normalize(cameraPosition-streetPosition);
          float lightSum=0.;
          for(int i=0;i<8;i++){
            vec3 delta=lightsAt[i]-streetPosition;
            float d2=dot(delta,delta);
            float falloff=1.-smoothstep(37.,295.,d2);
            float glint=max(0.,dot(eye,normalize(vec3(-delta.x,delta.y,-delta.z))));
            lightSum+=falloff*.062+roadWet*pow(glint,152.)*.54*(1.-smoothstep(250.,4800.,d2));
          }
          totalEmissiveRadiance+=night*vec3(.91,.66,.39)*lightSum;
        }
      `);
      shader.fragmentShader='uniform float snowCover,roadWet;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        vec2 cell=streetPosition.xz*.064;
        float pool=smoothstep(.53,.91,sin(cell.y*3.6+sin(cell.x*4.))*.19+.47+.18*cos(cell.x*4.7+cell.y)+.1*sin(cell.y*11.-cell.x*6.));
        roughnessFactor=mix(roughnessFactor,.22,roadWet*pool);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.8,.86),snowCover*(.74+.23*pool));
      `);
      if(nz){
        const vary='varying vec3 nzLine;\n';
        shader.vertexShader=vary+'attribute vec2 laneMark;\n'+shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\n nzLine=vec3(laneMark,uv.x);');
        shader.fragmentShader=vary+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
          #include <emissivemap_fragment>
          float inside=min(nzLine.z,nzLine.y-nzLine.z);
          totalEmissiveRadiance*=smoothstep(.25,.75,nzLine.x)*smoothstep(.12,.3,inside);
        `);
      }
    };
  }
  // 其他车辆的双灯远处合并成一片，局部高度限制可避免照亮上下层道路。
  const compileRoad=material.onBeforeCompile;
  material.customProgramCacheKey=()=>'road-traffic-'+(stage.cityMap?stage.nation||'city':'track');
  material.onBeforeCompile=shader=>{
    compileRoad.call(material,shader);
    const traffic=cityLight.traffic;
    shader.uniforms.trafficCount=traffic.count;
    shader.uniforms.trafficPose=traffic.poses;
    shader.uniforms.trafficColor=traffic.colors;
    shader.fragmentShader=`
      uniform int trafficCount;
      uniform mat4 trafficPose[7];
      uniform vec3 trafficColor[7];
    `+shader.fragmentShader.replace('#include <lights_fragment_end>',`
      #include <lights_fragment_end>
      if(trafficCount>0){
        vec3 roadPoint=cameraPosition-vViewPosition*mat3(viewMatrix);
        vec3 spill=vec3(0.);
        for(int i=0;i<7;i++){
          if(i>=trafficCount)break;
          vec3 p=(trafficPose[i]*vec4(roadPoint,1.)).xyz;
          if(p.z<=0. || p.z>=52.)continue;
          float beam=smoothstep(0.,5.,p.z)*(1.-smoothstep(8.,52.,p.z));
          beam*=1.-smoothstep(.4,1.6+.04*p.z,abs(p.y));
          beam*=1.-smoothstep(.5+.06*p.z,1.1+.32*p.z,abs(p.x));
          spill+=trafficColor[i]*beam;
        }
        totalEmissiveRadiance+=diffuseColor.rgb*min(spill,vec3(1.4));
      }
    `);
  };
  roadMatRef=material; // 天气模块（476）逐帧调湿滑视觉：粗糙度/顶点色调暗
  return material;
}

function curbTexture(){const c=document.createElement('canvas');c.width=64;c.height=256;const x=c.getContext('2d');for(let i=0;i<4;i++){x.fillStyle=i%2?'#f2f2ee':'#d92b2b';x.fillRect(0,i*64,64,64)}const tex=new T.CanvasTexture(c);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=game.renderer.capabilities.getMaxAnisotropy();return tex}
// 每一格对应一条车道的 9 m，轮迹、分道线和骨料随道路 UV 连续。
function streetAsphalt(){
  const c=document.createElement('canvas');c.width=256;c.height=512;
  const ctx=c.getContext('2d'),data=ctx.createImageData(c.width,c.height);
  for(let j=0;j<512;j++)for(let i=0;i<256;i++){
    const k=4*(j*256+i),u=i/256;
    const tire=Math.exp(-((Math.abs(u-.5)-.245)**2)*144);
    const shade=222+28*(vhash(i,j,54)-.5)-tire*14+5*Math.cos(6.283*u*6);
    data.data.set([shade-6,shade-3,shade,255],k);
  }
  ctx.putImageData(data,0,0);
  const tex=new T.CanvasTexture(c);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=Math.min(8,game.renderer.capabilities.getMaxAnisotropy());
  return tex;
}
function streetShoulder(nz=false){
  const c=document.createElement('canvas');c.width=96;c.height=384;
  const g=c.getContext('2d');
  for(const [x,w,color] of [[0,96,'#888b89'],[0,22,'#414651'],[22,2,'#252b30'],[24,12,'#b9b7ac'],[36,3,'#656965'],[3,6,'#dddac9']]){
    if(nz&&x===3)continue;
    g.fillStyle=color;g.fillRect(x,0,w,384);
  }
  g.fillStyle='#515659';
  for(let i=0;i<384;i+=96)g.fillRect(24,i,72,2);
  for(let j=12;j<48;j+=5)g.fillRect(12,j,8,3);
  const map=new T.CanvasTexture(c);map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=Math.min(8,game.renderer.capabilities.getMaxAnisotropy());
  const mat=new T.MeshStandardMaterial({map,roughness:.87,side:T.DoubleSide});
  if(nz)mat.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float nzVerge; varying float vergeStyle;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n vergeStyle=nzVerge;');
    shader.fragmentShader='varying float vergeStyle;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float transition=smoothstep(.24,.51,vergeStyle);
      float edge=smoothstep(.14,.95,vMapUv.x);
      float gravel=smoothstep(.6,1.,vergeStyle);
      vec3 chipseal=mix(vec3(.055,.061,.072),vec3(.132,.138,.144),edge);
      vec3 aggregate=mix(chipseal,vec3(.236,.212,.166),gravel*edge);
      float grain=sin(vMapUv.x*127.)*cos(vMapUv.y*179.+vMapUv.x*36.);
      aggregate*=1.+.14*grain*(1.-smoothstep(.003,.025,fwidth(vMapUv.y)));
      diffuseColor.rgb=mix(diffuseColor.rgb,aggregate,transition);
    `);
  };
  return mat;
}
