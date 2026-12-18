// Cessna 172S. Ground datum, +Z forward, +Y up. See reference/blueprints/Cessna-172S.
// The shaft centre and inclination are exported with the Blender mesh.
function nzCessna172(add,prop=add){
  const [palette,parts]=NZ172_MESH;
  for(const [name,[vertices,faces]] of Object.entries(parts)){
    const positions=[],colors=[],color=new T.Color();
    for(const [material,a,b,c] of faces){
      color.set(palette[material]);
      for(const i of [a,b,c]){
        positions.push(vertices[i*3]/1e5,vertices[i*3+1]/1e5,vertices[i*3+2]/1e5);
        colors.push(color.r,color.g,color.b);
      }
    }
    // Unshared vertices keep the Blender hard edges through mergeGeo.
    const g=new T.BufferGeometry();
    g.name=name;
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.computeVertexNormals();
    (name==='Propeller'?prop:add)(g,0xffffff,0,0,0);
  }
}

// Shared geometry for the NZPP stand and the player. Rotate around local
// hinge lines, keeping the original mesh unchanged in its neutral pose.
function makePlaneMesh(){
  const root=new T.Group(),prop=new T.Group(),shaft=new T.Group();
  const [height,z,tilt]=NZ172_SHAFT;
  const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.67,metalness:.08});
  root.name='Cessna 172S';
  root.add(shaft);
  shaft.position.set(0,height,z);
  shaft.rotation.x=-tilt;
  shaft.add(prop);
  const surfaces={};
  const hinge={
    Rudder:[0,.91,-4.78],Elevator:[0,.90,-4.742],Flap:[0,1.87,-.749],
    PortAileron:[2.565,1.875,-.75],StarboardAileron:[-2.565,1.875,-.75],
    Wheels:[0,.195,-.35],NoseWheel:[0,.16,1.301],NoseFairing:[0,.16,1.301]
  };
  nzCessna172(g=>{
    const mesh=new T.Mesh(g,mat);
    mesh.name=g.name;mesh.castShadow=mesh.receiveShadow=true;
    surfaces[g.name]=mesh;
    if(g.name==='Propeller'||g.name==='Spinner'){
      g.translate(0,-height,-z).rotateX(tilt);
      prop.add(mesh);
    }else{
      const pivot=hinge[g.name];
      if(pivot){
        mesh.position.fromArray(pivot);
        g.translate(-pivot[0],-pivot[1],-pivot[2]);
      }
      root.add(mesh);
    }
  });
  // Right elevator tab shares the elevator frame. Local hinge follows the taper.
  const tab=surfaces.ElevatorTab;
  tab.position.set(-.352,.9,2.30004-(558.8-51)*11/752);
  tab.geometry.translate(-tab.position.x,-tab.position.y,-tab.position.z);
  tab.position.sub(surfaces.Elevator.position);
  surfaces.Elevator.add(tab);
  const tabAxis=new T.Vector3(.856,0,-7.34*11/752).normalize();
  // At high rpm the two identical blades alias into apparent reverse
  // rotation. Switch to their time-averaged swept area before that point.
  const blur=new T.Group();
  shaft.add(blur);
  for(const [r0,r1,color,opacity] of [[.13,.38,0x191f24,.16],[.38,.87,0x1b2126,.08],[.87,.9652,0xff8626,.041]]){
    blur.add(new T.Mesh(new T.RingGeometry(r0,r1,48),new T.MeshBasicMaterial({
      color,opacity,transparent:true,depthWrite:false,side:T.DoubleSide
    })));
  }
  const axes=[1,-1].map(s=>new T.Vector3(2.735,s*.07,s*.239).normalize());
  const rudderAxis=new T.Vector3(0,1.68,-.78).normalize();
  let rpm;
  function spin(dt,speed){
    // +Z points forward: positive rotation takes the top blade to -X,
    // clockwise from the pilot and counterclockwise from in front.
    const angle=Math.max(0,speed)*dt*Math.PI/30;
    prop.rotation.z=(prop.rotation.z+angle)%(Math.PI*2);
    blur.visible=angle>=Math.PI*.46||speed>1150;
    surfaces.Propeller.visible=!blur.visible;
  }
  function reset(){
    tab.rotation.set(0,0,0);rpm=0;prop.rotation.z=0;spin(0,0);
    for(const name in hinge)surfaces[name].rotation.set(0,0,0);
  }
  function update(dt,state,input){
    // Visual engine speed only. No alteration of thrust or force axes.
    // MAG static full-power range 2300–2400. Air unloading is illustrative.
    const unload=Math.min(1,Math.max(0,(state.airspeed??0)/60));
    rpm+=((650+(1700+350*unload)*state.throttle)-rpm)*(1-Math.exp(-4*dt));
    spin(dt,rpm);
    const blend=1-Math.exp(-3*dt);
    surfaces.Flap.rotation.x+=(-input.flaps*Math.PI/6-surfaces.Flap.rotation.x)*blend;
    const elev=state.filt?.elev??input.pitch,ail=state.filt?.ail??input.roll;
    const deg=Math.PI/180;
    const travel=(v,up,down)=>Math.max(-1,Math.min(1,v))*(v>0?up:down)*deg;
    surfaces.Elevator.rotation.x=travel(elev,28,23);
    tab.quaternion.setFromAxisAngle(tabAxis,travel(input.tab??0,22,19));
    surfaces.Rudder.quaternion.setFromAxisAngle(rudderAxis,-input.yaw*(17+44/60)*deg);
    surfaces.PortAileron.quaternion.setFromAxisAngle(axes[0],travel(ail,20,15));
    surfaces.StarboardAileron.quaternion.setFromAxisAngle(axes[1],travel(-ail,20,15));
    const steer=state.onGround?input.yaw*10*deg*Math.max(.12,1-Math.abs(state.speed)/30):0;
    surfaces.NoseFairing.rotation.y=steer;
    surfaces.NoseWheel.rotation.order='YXZ';
    surfaces.NoseWheel.rotation.y=steer;
    if(state.onGround){
      surfaces.Wheels.rotation.x+=state.speed*dt/.195;
      surfaces.NoseWheel.rotation.x+=state.speed*dt/.16;
    }
  }
  reset();
  return {get rpm(){return rpm},root,prop,shaft,blur,surfaces,spin,reset,update};
}
