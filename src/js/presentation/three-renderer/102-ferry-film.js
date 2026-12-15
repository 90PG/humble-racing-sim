// The ferry sequence uses the same hull and terminal models as the driveable
// world. Its own scene survives a road-window change during the crossing.
function nzFerryFilm(from,to){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,innerWidth/innerHeight,.17,2900);
  const owned=[],own=resource=>{owned.push(resource);return resource};
  const paint=own(new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.76}));
  function model(build,parent=scene){
    const parts=[];
    const add=(geo,c,x=0,y=0,z=0)=>parts.push([geo,c,xform(x,y,z)]);
    const box=(x,y,z,w,h,d,c)=>add(new T.BoxGeometry(w,h,d),c,x,y,z);
    build(add,box);
    const mesh=new T.Mesh(own(mergeGeo(parts)),paint);
    for(const [part] of parts)part.dispose();
    parent.add(mesh);
    return mesh;
  }
  const ship=model(nzFerryHull);
  const car=game.car.root.clone();
  car.traverse(o=>{if(o.userData.hideInHoodView)o.visible=true});
  car.rotation.set(0,0,0);
  scene.add(car);
  const night=cityLight.night.value;
  const sun=new T.DirectionalLight(game.sun.color,Math.max(.48,game.sun.intensity));
  sun.position.set(160,176,88);
  scene.add(sun,new T.HemisphereLight(0xe7f3ff,0xb5c5c7,1.52-night*1.13));
  const horizon=new T.Color().fromArray(skyMesh.material.uniforms.lowColor.value.toArray());
  scene.fog=new T.FogExp2(horizon,.00145);
  scene.background=horizon;
  // The driving sky normally goes through the HDR composer. This scene
  // renders straight to the canvas, so finish the same shader in display space.
  const skyMaterial=own(skyMesh.material.clone());
  skyMaterial.fragmentShader=skyMaterial.fragmentShader.replace('gl_FragColor=vec4(c,1.);',`
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  `);
  const sky=new T.Mesh(own(new T.SphereGeometry(1950,32,16)),skyMaterial);
  sky.renderOrder=-1;
  scene.add(sky);
  const sea=own(new T.ShaderMaterial({
    uniforms:{clock:{value:0},stern:{value:0},speed:{value:0},horizon:{value:horizon},night:{value:night}},
    vertexShader:`
      varying vec3 p;
      void main(){
        vec4 world=modelMatrix*vec4(position,1.);
        p=world.xyz;
        gl_Position=projectionMatrix*viewMatrix*world;
      }
    `,
    fragmentShader:`
      varying vec3 p;
      uniform float clock,stern,speed,night;
      uniform vec3 horizon;
      void main(){
        vec3 v=normalize(cameraPosition-p);
        vec2 x=p.xz;
        float t=clock*1.65;
        float swell=sin(.12*x.x+.7*t)+cos(x.y*.19-t*.3);
        float chop=sin(x.y*1.9+sin(x.x*1.3+t)+t+swell)*.33+sin(x.x*.56+x.y*.9-t+swell)*.29+cos(x.y*2.7-x.x+t+swell)*.21;
        vec3 c=mix(vec3(.012,.135,.183),vec3(.12,.47,.56),.45+.37*chop);
        float z=stern-x.y,side=abs(x.x);
        float wake=(1.-smoothstep(.0,6.,abs(side-10.-z*.24)))*smoothstep(-16.,3.,z);
        wake+=.43*(1.-smoothstep(5.,19.,side))*(1.-smoothstep(0.,115.,z))*step(0.,z);
        wake*=1.-smoothstep(40.,180.,z);
        float foam=(1.-smoothstep(.0,2.1,abs(side-12.)))*step(-126.,z)*step(z,0.);
        c=mix(c,vec3(.79,.94,.92),clamp((wake+foam)*(.76+chop)*speed,0.,1.));
        c+=.32*smoothstep(.66,.9,chop);
        c*=.73+.27*smoothstep(.0,20.,side+max(max(z,-z-150.),0.));
        c=mix(c*(1.-.9*night),horizon,smoothstep(180.,1100.,distance(cameraPosition,p)));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  }));
  const seaMesh=new T.Mesh(own(new T.PlaneGeometry(3400,3400).rotateX(-Math.PI/2)),sea);
  scene.add(seaMesh);
  // A compact harbour set for the moving shots. Wellington has the city
  // skyline. Picton opens into the forested sides of Queen Charlotte Sound.
  function harbour(port){
    const group=new T.Group(),city=port.port==='wellington';
    scene.add(group);
    model((add,box)=>{
      nzFerryPier(port,add,box);
      box(0,-2.6,-222,780,10,393,0x768286);
      box(-205,-3,-5,325,10,207,0x6e7979);
      for(let j=-5;j<=5;j++){
        box(j*8,2.45,-78,.21,.05,95,0xf4e3b8);
        if(j)box(j*8+3,3.9,-85+Math.sin(j*4)*16,4,3,13,j%2?0xa34438:0x2c6571);
      }
      for(let j=0;j<25;j++){
        const x=(j-12)*26,h=city?22+Math.sin(7*j)*16+(j%4)*12:7+(j%3)*3;
        const z=-169-Math.cos(j)*25;
        box(x,h*.5,z,22,h,24,j%2?0xb3b8b2:0x8a9da2);
        for(let y=5;y<h;y+=4)box(x,y,z+12,20,1.65,.62,0x4b6372);
      }
      if(city){
        add(new T.CylinderGeometry(5,9,51,18),0x576575,-134,25,-131);
        for(let i=0;i<7;i++)add(new T.CylinderGeometry(9-i*.52,9-i*.52,.85,18),0xe8e1c8,-134,9+i*6,-131);
      }else{
        for(let i=0;i<62;i++){
          const x=(i-31)*11;
          add(new T.ConeGeometry(6,16+i%6,7),0x305c45,x,9,-128+Math.sin(i)*8);
        }
      }
    },group);
    return group;
  }
  const start=harbour(from),finish=harbour(to);
  // Overlapping headlands leave two gaps on the sailing axis. Give each
  // ridge an irregular crest and a lower, broader foot at the waterline.
  model(add=>{
    for(let i=0;i<34;i++){
      const a=i*Math.PI/17;
      if(Math.abs(Math.sin(a))<.36)continue;
      const r=760+149*Math.cos(6*a),h=65+26*Math.sin(3*a)+21*Math.cos(i*1.34);
      const g=new T.SphereGeometry(1,13,6,0,Math.PI*2,0,Math.PI*.55);
      const pos=g.attributes.position;
      for(let k=0;k<pos.count;k++){
        const x=pos.getX(k),y=pos.getY(k),z=pos.getZ(k);
        const bump=.1*Math.sin(x*8+z*6+i)+.07*Math.sin(z*14-i);
        pos.setXYZ(k,x*254,h*y*(1+bump)-4,z*203);
      }
      g.computeVertexNormals();
      add(g,i%2?0x416753:0x456956,r*Math.sin(a),0,r*Math.cos(a));
    }
  });
  function draw(seconds,ready){
    camera.aspect=innerWidth/innerHeight;
    camera.updateProjectionMatrix();
    const stage=seconds<3.3?'loading':seconds<6.6?'depart':seconds<10.8?'sail':seconds<14.6?'dock':'wait';
    const dock=stage==='dock'||stage==='wait',sail=stage==='sail';
    start.visible=!dock&&!sail;
    finish.visible=dock;
    car.visible=stage==='loading';
    let speed=0;
    ship.position.z=0;
    if(stage==='loading'){
      const u=seconds/3.3,z=-23+u*39;
      car.position.set(0,Math.min(4.1,3.1+(z+17)*.052),z);
      car.rotation.x=-.052*(1-smooth((z+1)/5));
      camera.position.set(4.45,6.85+u*.65,-30+u*21);
      camera.lookAt(0,5.35,z+1);
    }else if(stage==='depart'){
      const u=(seconds-3.3)/3.3;
      speed=u;
      ship.position.z=24*u*u;
      camera.position.set(73+u*97,29+u*30,-49+u*124);
      camera.lookAt(-9,11,ship.position.z+65);
    }else if(sail){
      const u=(seconds-6.6)/4.2;
      speed=1;
      ship.position.z=-56+u*91;
      const side=from.port==='picton'?1:-1;
      camera.position.set(side*(182-63*u),48+16*u,83+u*157);
      camera.lookAt(0,12,ship.position.z+77);
    }else{
      const u=clamp((seconds-10.8)/3.8,0,1);
      ship.position.z=26*(1-u)**2;
      camera.position.set(163-u*71,78-u*44,229-u*132);
      camera.lookAt(-14,10,52-11*u);
    }
    ship.position.y=(.04+speed*.28)*Math.sin(seconds*1.75);
    ship.rotation.z=(.002+speed*.012)*Math.cos(seconds*1.21);
    sea.uniforms.clock.value=seconds;
    sea.uniforms.stern.value=ship.position.z;
    sea.uniforms.speed.value=speed;
    sky.position.copy(camera.position);
    skyMaterial.uniforms.cloudOffset.value.x=skyMesh.material.uniforms.cloudOffset.value.x-seconds*.009;
    const renderer=game.renderer,target=renderer.getRenderTarget();
    try{renderer.setRenderTarget(null);renderer.render(scene,camera)}
    finally{renderer.setRenderTarget(target)}
    return ready&&stage==='wait'?'dock':stage;
  }
  return {draw,dispose(){
    // The car clone shares the player's geometry and materials.
    car.removeFromParent();
    for(const resource of owned)resource.dispose();
  }};
}
