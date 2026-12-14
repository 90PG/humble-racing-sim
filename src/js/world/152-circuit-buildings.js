// Shared geometry for grandstands, garages and venue landmarks.
function circuitBuildingKit(parent){
  const material=(color,roughness=.85)=>new T.MeshStandardMaterial({color,roughness});
  const materials={
    wall:material(0xe3e6e3),base:material(0x8e9695),steel:material(0x53646a),
    glass:material(0x597788,.28),door:material(0x272d31),
  };
  return {parent,materials,material};
}
function venueBox(root,mat,x,y,z,w,h,l){
  const mesh=new T.Mesh(new T.BoxGeometry(w,h,l),mat);
  mesh.position.set(x,y,z);
  mesh.receiveShadow=true;
  mesh.castShadow=h>1;
  root.add(mesh);
}
function buildVenueModules(kit,spec,kind){
  const modules=Math.ceil(spec.length/57);
  const length=spec.length/modules;
  const side=Math.sign(spec.offset);
  const rows=spec.rows||0;
  const width=kind==='stand'?rows*1.75+2:12;
  const seats=kind==='stand'?kit.material(spec.seat):null;
  for(let i=0;i<modules;i++){
    const sample=circuitStation(spec.at+(i+.5-modules*.5)*length);
    const yaw=Math.atan2(sample.t.x,sample.t.z);
    if(!rectClear(sample.p,yaw,spec.offset,0,width+1,length,1.1))continue;
    const x=sample.p.x+sample.r.x*spec.offset,z=sample.p.z+sample.r.z*spec.offset;
    const group=new T.Group();
    group.name=kind==='stand'?'Grandstand':'Pit garage';
    group.position.set(x,groundHeight(x,z),z);
    group.rotation.y=yaw;
    kit.parent.add(group);
    const {base,wall,steel,glass,door}=kit.materials;
    const rise=length*.5*Math.abs(sample.p.y-circuitStation(sample.length+3).p.y)/3;
    venueBox(group,base,0,-(.75+rise),0,width+1,1.6+rise*2,length);
    if(kind==='garage'){
      const h=spec.height;
      venueBox(group,wall,0,h*.5,0,width,h,length-.35);
      venueBox(group,glass,-side*(width*.5+.06),h*.76,0,.2,h*.24,length-2);
      venueBox(group,steel,0,h+.13,0,width+.4,.26,length);
      const bays=Math.max(1,Math.floor(length/8));
      for(let b=0;b<bays;b++){
        venueBox(group,door,-side*(width*.5+.08),1.45,(b+.5-bays*.5)*length/bays,.2,2.9,5.35);
      }
      continue;
    }
    for(let row=0;row<rows;row++){
      const h=1.2+.82*row;
      const across=side*(row-(rows-1)*.5)*1.75;
      venueBox(group,row%3===2?base:seats,across,h*.5,0,1.75,h,length-.4);
    }
    if(spec.roof){
      const roofY=3+.93*rows;
      venueBox(group,wall,0,roofY,0,width+2,.42,length);
      for(const z of [-length*.45,0,length*.45]){
        venueBox(group,steel,side*width*.42,roofY*.5,z,.35,roofY,.35);
      }
    }
  }
}
function buildVenuePitLane(group,points){
  const spline=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)));
  const steps=Math.max(2,Math.ceil(spline.getLength()/2.5)),pos=[],indices=[];
  for(let i=0;i<=steps;i++){
    const u=i/steps,p=spline.getPointAt(u),t=spline.getTangentAt(u);
    const half=3.4*smooth(Math.min(i,steps-i)/12);
    for(const side of [-1,1]){
      const x=p.x+t.z*half*side,z=p.z-t.x*half*side;
      pos.push(x,groundHeight(x,z)+.16,z);
    }
    if(i<steps){const a=i*2;indices.push(a,a+2,a+1,a+1,a+2,a+3)}
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setIndex(indices);g.computeVertexNormals();
  const lane=new T.Mesh(g,new T.MeshStandardMaterial({color:0x647276,side:T.DoubleSide}));
  lane.name='Pit lane';lane.receiveShadow=true;group.add(lane);
}
function buildVenuePeak(group,{x,z,radius,height}){
  const peak=new T.Mesh(
    mountainGeometry(.62,0x8799a4,0xe0e7eb),
    new T.MeshBasicMaterial({vertexColors:true,fog:false})
  );
  peak.position.set(x,baseHeight(x,z)-35,z);
  peak.scale.set(radius,height,radius);
  peak.name='Distant peak';group.add(peak);
}
function buildVenueBackdrop(group,{count,low,high,radius,color}){
  const random=mulberry32(stageSeed^0x3e45);
  const mesh=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({color}),count);
  const matrix=new T.Matrix4(),q=new T.Quaternion();
  for(let i=0;i<count;i++){
    const angle=(i+random())*Math.PI*2/count,r=radius+random()*110;
    const x=Math.cos(angle)*r,z=Math.sin(angle)*r,h=lerp(low,high,random());
    matrix.compose(new T.Vector3(x,baseHeight(x,z)+h*.4,z),q,new T.Vector3(9+random()*25,h,9+random()*17));
    mesh.setMatrixAt(i,matrix);
  }
  mesh.name='Distant buildings';group.add(mesh);
}
function buildVenuePitWall(group,material,{from,to,side,offset}){
  const pieces=Math.ceil((to-from)/5);
  const wall=new T.InstancedMesh(new T.BoxGeometry(.34,.85,1),material,pieces);
  const matrix=new T.Matrix4(),rotation=new T.Quaternion(),forward=new T.Vector3(0,0,1);
  for(let i=0;i<pieces;i++){
    const a=circuitStation(lerp(from,to,i/pieces)),b=circuitStation(lerp(from,to,(i+1)/pieces));
    const endA=a.p.clone().addScaledVector(a.r,side*offset);
    const endB=b.p.clone().addScaledVector(b.r,side*offset);
    const delta=endB.clone().sub(endA),length=delta.length();
    rotation.setFromUnitVectors(forward,delta.normalize());
    endA.lerp(endB,.5).y+=.38;
    matrix.compose(endA,rotation,new T.Vector3(1,1,length+.02));
    wall.setMatrixAt(i,matrix);
  }
  wall.name='Pit wall';
  wall.receiveShadow=true;
  group.add(wall);
}
