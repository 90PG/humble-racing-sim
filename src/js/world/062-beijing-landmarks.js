// Exterior models at the OSM footprints, in metre-scale world coordinates.
const BEIJING_LANDMARKS=[
  {n:'天安门',x:-541,z:145,driveX:-541,driveZ:231,rx:46,rz:23,model:beijingGate},
  {n:'国家大剧院',x:-1195,z:588,driveX:-1280,driveZ:290,rx:115,rz:81,model:beijingTheatre},
  {n:'天坛祈年殿',x:760,z:2940,driveX:1020,driveZ:2280,rx:42,rz:42,model:beijingTemple},
  {n:'中国尊',x:5356,z:-284,driveX:5288,driveZ:-188,rx:43,rz:43,model:beijingZun},
  {n:'央视总部大楼',x:5152,z:-751,driveX:5060,driveZ:-646,rx:79,rz:65,model:beijingCCTV}
];

function beijingLoft(rings){
  const width=rings[0].length/3,pos=rings.flat(),indices=[];
  for(let r=0;r<rings.length-1;r++){
    for(let k=0;k<width;k++){
      const a=r*width+k,b=r*width+(k+1)%width;
      indices.push(a,b,a+width,b,b+width,a+width);
    }
  }
  const top=(rings.length-1)*width;
  for(let i=1;i<width-1;i++)indices.push(0,i+1,i,top,top+i,top+i+1);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function beijingRing(y,w,d,sides=24,power=1,x=0,z=0){
  const vertices=[];
  for(let i=0;i<sides;i++){
    const angle=2*Math.PI*i/sides,c=Math.cos(angle),s=Math.sin(angle);
    vertices.push(x+w*.5*Math.sign(c)*Math.abs(c)**power,y,z+d*.5*Math.sign(s)*Math.abs(s)**power);
  }
  return vertices;
}

function beijingGate(add,box){
  const stone=0xbbada0,red=0x9f3028,wood=0x79302a,gold=0xca8b32;
  box(0,1.1,0,81,2.2,37,stone);
  for(const side of [-1,1]){
    box(27*side,6,0,27,9,33,red);
    box(43*side,4,0,9,8,25,red);
  }
  for(let k=-2;k<=2;k++){
    const x=k*9.0,w=k===0?5.5:3.8;
    box(x,8,0,9,5,33,red);
    const arch=new T.TorusGeometry(w*.54,.38,6,16,Math.PI);
    add(arch,stone,x,5,16.54);
    box(x-w*.54,3.54,16.55,.45,3,1.1,stone);
    box(x+w*.54,3.54,16.55,.45,3,1.1,stone);
    if(k<2)box(x+4.55,4.2,0,3.7,5.9,32,red);
  }
  box(0,10.9,0,83,1.3,34,stone);
  box(0,15.3,0,61,8.2,18,wood);
  for(let k=-4;k<=4;k++){
    box(k*6.9,15,9.4,.72,8,1.0,red);
    if(k<4)box(k*6.9+3.45,15.2,9.8,4.1,4.4,.14,0x302b35);
  }
  for(const [low,w,d,height] of [[19,69,26,7.7],[26,53,20,7.2]]){
    add(beijingLoft([[low,w,d],[low+.65,w-2,d-2],[low+height*.31,w-9,d-8],
      [low+height*.67,w-15,d-15],[low+height,w-18,2.8]].map(([y,a,b])=>beijingRing(y,a,b,32,.22))),gold);
    box(0,low+height+.15,0,w-17,.6,1.5,0xe1b150);
    for(const s of [-1,1])box(s*(w-18)*.5,low+height+.58,0,1.25,1.4,1.8,gold);
  }
}

function beijingTemple(add,box){
  const stone=0xcec3b1,red=0x91372d,blue=0x225496,gold=0xc0a24d;
  for(const [r,y,h] of [[37,1.0,2],[32,2.85,1.75],[27,4.45,1.45]]){
    add(new T.CylinderGeometry(r-.2,r,h,60),stone,0,y,0);
    add(new T.CylinderGeometry(r-1.35,r-1.35,.22,60),0xf0ded0,0,y+h*.5+.13,0);
    for(let k=0;k<40;k++){
      const angle=k*Math.PI/20;
      box((r-.8)*Math.cos(angle),y+h*.5+.46,(r-.8)*Math.sin(angle),.33,.9,.33,stone);
    }
  }
  add(new T.CylinderGeometry(12.25,12.25,12,48),red,0,11.4,0);
  for(let k=0;k<24;k++){
    const t=k*Math.PI/12;
    add(new T.CylinderGeometry(.38,.46,11.6,8),0xb84235,12.46*Math.cos(t),11.1,12.46*Math.sin(t));
  }
  for(const [y,w,h] of [[16.7,34,8.45],[23.4,26.8,7.3],[29.6,20.9,7.25]]){
    add(beijingLoft([[y,w],[y+.5,w*.95],[y+h*.2,w*.72],[y+h*.52,w*.46],[y+h,w*.12]]
      .map(([a,b])=>beijingRing(a,b,b,64))),blue);
    add(new T.CylinderGeometry(w*.43,w*.43,.4,64),0x244777,0,y-.22,0);
    if(y<29) add(new T.CylinderGeometry(w*.31,w*.34,4.7,48),red,0,y+4.85,0);
  }
  add(new T.SphereGeometry(1.39,18,12),gold,0,36.55,0);
  for(let k=0;k<11;k++)box(0,.17+k*.42,35-k*.85,9,.43,2.6,stone);
}

function beijingTheatre(add,box){
  box(0,-.09,0,246,.35,174,0x899b9b);
  box(0,.15,0,233,.20,160,0x617b87);
  const rings=[];
  for(let i=0;i<=16;i++){
    const angle=i/16*(Math.PI*.5-.004),c=Math.cos(angle);
    rings.push(beijingRing(46.285*Math.sin(angle)+.21,212.2*c,143.64*c,80));
  }
  add(beijingLoft(rings),0xb2bdc3);
  // The glazed center band sits just above the titanium shell.
  const panel=[];
  for(let j=0;j<=18;j++){
    const y=j/18*(Math.PI*.5-.015),c=Math.cos(y),ring=[];
    for(let i=0;i<=14;i++){
      const angle=Math.PI*.5+(i/14-.5)*.69;
      ring.push(106.25*c*Math.cos(angle),46.53*Math.sin(y)+.24,72.05*c*Math.sin(angle));
    }
    panel.push(ring);
  }
  add(beijingLoft(panel),0x496776);
  box(0,.38,66,23,.52,10,0x9da29c);
}

function beijingZun(add,box){
  const glass=0x61808e,edge=0x96abb1;
  const profile=[[0,78],[38,70],[92,63],[160,57],[230,54],[304,55],[370,58],[435,62],[493,67],[528,69]];
  add(beijingLoft(profile.map(([y,w])=>beijingRing(y,w,w,32,.33))),glass);
  for(let k=1;k<87;k++){
    const y=k*6;
    let i=1;
    while(profile[i][0]<y)i++;
    const [a,w0]=profile[i-1],[b,w1]=profile[i],w=lerp(w0,w1,(y-a)/(b-a));
    add(beijingLoft([beijingRing(y-.17,w+.7,w+.7,32,.33),beijingRing(y+.18,w+.7,w+.7,32,.33)]),edge);
  }
  box(0,1,0,92,2,88,0x879090);
  add(beijingLoft([beijingRing(522,69.8,69.8,32,.33),beijingRing(527.8,70,70,32,.33)]),0x7f969b);
}

function beijingCCTV(add,box){
  const glass=0x6b818d,frame=0x9cabb1,base=0x526771;
  function tower(a,b,w,d){
    // Rectangle sections retain genuine lean; diagonal metal braces mark the façade.
    const section=f=>{
      const cx=lerp(a[0],b[0],f),y=lerp(a[1],b[1],f),cz=lerp(a[2],b[2],f);
      return [cx-w/2,y,cz-d/2,cx+w/2,y,cz-d/2,cx+w/2,y,cz+d/2,cx-w/2,y,cz+d/2];
    };
    add(beijingLoft([section(0),section(1)]),glass);
    const beam=(s,e)=>{
      const from=new T.Vector3(...s),to=new T.Vector3(...e),dir=to.clone().sub(from),center=from.lerp(to,.5);
      const geo=new T.BoxGeometry(.53,dir.length(),.53);
      geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize()));
      add(geo,frame,center.x,center.y,center.z);
    };
    for(let k=0;k<9;k++){
      const low=section(k/9),high=section((k+1)/9);
      for(let side=0;side<4;side++){
        const i=side*3,j=((side+1)%4)*3;
        beam(low.slice(i,i+3),high.slice(j,j+3));
        beam(low.slice(i,i+3),low.slice(j,j+3));
      }
    }
  }
  box(0,6,0,137,12,104,base);
  tower([-44,10,34],[-17,232,12],37,41);
  tower([44,10,-35],[24,205,-17],43,44);
  box(12,214,12,99,29,42,glass);
  box(29,213,-9,51,29,54,glass);
  for(let k=0;k<6;k++)box(-24+k*14,214,34,.8,28,.6,frame);
}

function buildBeijingLandmarks(){
  for(const landmark of BEIJING_LANDMARKS){
    const geometry=asset('geo:beijing:'+landmark.n,()=>{
      const parts=[];
      const add=(geo,color,x=0,y=0,z=0)=>{parts.push([geo,color,xform(x,y,z)])};
      const box=(x,y,z,w,h,d,color)=>add(new T.BoxGeometry(w,h,d),color,x,y,z);
      landmark.model(add,box);
      const merged=mergeGeo(parts);
      for(const [part] of parts)part.dispose();
      return merged;
    });
    const material=asset('mat:beijing-landmarks',()=>new T.MeshStandardMaterial({
      vertexColors:true,side:T.DoubleSide,roughness:.76,metalness:.12
    }));
    const mesh=new T.Mesh(geometry,material);
    mesh.name=landmark.n;
    mesh.position.set(landmark.x,CITY_API.beijing.terrain(landmark.x,landmark.z),landmark.z);
    mesh.castShadow=mesh.receiveShadow=true;
    game.stageGroup.add(mesh);
  }
}
