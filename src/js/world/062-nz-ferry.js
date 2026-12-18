// Cook Strait vehicle ferry. Local +Z runs from the linkspan towards the bow.
// Berths and courses follow OSM way 6644126. The Picton road pack stops at
// the public drop-off, short of the private marshalling lanes.
const NZ_FERRY_PORTS=[
  {n:'惠灵顿轮渡码头',region:'wellington',port:'wellington',x:166313,z:-24313,yaw:11.7,
    driveX:166307,driveZ:-24358,exitX:166177,exitZ:-24298,
    blocks:[[166246,-24338],[166240,-24318]]},
  {n:'皮克顿轮渡码头',region:'marlborough',port:'picton',x:100825,z:-23234,yaw:137,
    driveX:100781,driveZ:-23007,exitX:100795,exitZ:-22883,
    blocks:[[100798,-23168],[100822,-23253],[100841,-23224],[100866,-23245],[100848,-23288]]}
];
for(const m of NZ_FERRY_PORTS){
  Object.assign(m,{kind:'attraction',baseElevation:0,rx:18,rz:80,h:40,previewYaw:1.13,
    model(add,box){
      nzFerryHull(add,box);
      nzFerryPier(m,add,box);
    }
  });
  NZ_EXTRA_LANDMARKS.push(m);
}

// Original roll-on/roll-off design with an open stern, raised
// passenger saloons and a tapered, flared bow. All dimensions in metres.
function nzFerryHull(add,box){
  const navy=0x143254,teal=0x0d8587,white=0xf5f2e6,glass=0x21435a,red=0xcd5335,steel=0x768a93;
  const stations=[[2,10],[9,11.8],[33,12.4],[117,12.4],[133,10.7],[147,6.5],[157,.35]];
  function band(base,top,low,high,color){
    const vertices=[];
    for(let i=1;i<stations.length;i++){
      const [z,w]=stations[i-1],[next,r]=stations[i];
      for(const sign of [-1,1]){
        const a=[sign*w*low,base,z],b=[sign*r*low,base,next];
        const c=[sign*r*high,top,next],d=[sign*w*high,top,z];
        for(const p of sign===1?[a,d,c,a,c,b]:[a,b,c,a,c,d])vertices.push(...p);
      }
      const x=w*high,u=r*high;
      vertices.push(-x,top,z,-u,top,next,x,top,z, x,top,z,-u,top,next,u,top,next);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    g.computeVertexNormals();
    add(g,color);
  }
  band(-3,.72,.82,.94,red);
  band(.72,3.85,.94,1,navy);
  box(0,1,2,19.6,5.7,.5,navy);
  box(0,3.92,73,19.9,.32,142,steel);
  // Keep the loading aperture and vehicle deck clear for the boarding shot.
  for(const s of [-1,1]){
    box(s*10.65,7.42,58.6,2.25,7.25,108,navy);
    box(s*10.05,7.45,3.9,1.03,7.2,4,navy);
    for(const x of [1.9,5.6])box(s*x,4.095,55,.12,.04,103,0xf7bf56);
    for(let j=0;j<9;j++)box(s*6.8,10.6,9+j*10,.38,.3,3.4,0xffedbc);
  }
  box(0,7.48,106,21,7,6,navy);
  box(0,7.45,123,21.4,7,26,navy);
  for(const s of [-1,1]){
    add(new T.BoxGeometry(1,8,25).rotateY(-s*.43),navy,s*5.9,7.85,145.5);
    box(s*11.9,7.48,64,.72,7.3,112,navy);
    box(s*12.26,9.25,65,.24,1.1,111,teal);
    for(let i=0;i<24;i++)box(s*12.28,6.56,11+i*4.55,.16,.72,1.38,0x8ca8b0);
  }
  band(10.9,12.2,1,1.02,white);
  box(0,12.26,71,24,.2,116,steel);
  const deck=(z,y,w,length)=>{
    box(0,y,z,w,3.6,length,white);
    box(0,y+1.85,z,w+.75,.4,length+1.4,white);
    for(const s of [-1,1]){
      const panes=Math.floor((length-3)/3.1);
      for(let i=0;i<panes;i++)box(s*w/2,y+.25,z+(i-(panes-1)/2)*3.1,.14,1.64,2.52,glass);
      box(0,y+.28,z+s*length/2,w-1,1.72,.18,glass);
      for(let k=-4;k<=4;k++)box(w*k/10,y+.28,z+s*length/2,.16,1.78,.32,white);
    }
  };
  deck(76,14.1,23.8,116);
  deck(81,18,22.8,102);
  deck(95,21.9,21.2,72);
  deck(116,25.8,26.6,18);
  for(const s of [-1,1]){
    box(s*11.52,16.1,80,.26,.56,102,teal);
    for(let j=0;j<4;j++){
      const z=46+j*13;
      for(const k of [-4,4])box(s*12.72,18.7,z+k,.54,6.34,.52,steel);
      add(new T.SphereGeometry(1,12,6).scale(1.82,1.5,5.54),0xf87326,s*13,17.16,z);
      box(s*13,18.06,z,2.85,1.08,7.15,white);
      box(s*14.42,18.2,z,.09,.62,5.65,glass);
    }
    for(let i=0;i<35;i++)box(s*12.18,12.97,13+i*3.52,.09,1.18,.1,steel);
    box(s*12.18,13.54,73,.14,.14,120,white);
    for(let i=0;i<8;i++)box(s*7.7,24.39,67+5*i,1.7,1.8,2.6,white);
  }
  box(0,25.6,45,10,11.4,12,teal);
  box(0,28.4,45,10.22,1.58,12.26,white);
  box(0,31.7,45,10.34,2.66,12.4,navy);
  for(const s of [-1,1]){
    add(new T.CylinderGeometry(1.72,1.72,3,12),0x273242,s*2.3,33.24,45);
    add(new T.SphereGeometry(1.65,12,8),white,s*7.4,28.7,115);
  }
  add(new T.CylinderGeometry(.16,.56,12,8),white,0,33.7,113);
  for(const y of [32,35.5])box(0,y,113,10,.36,.62,white);
  box(0,39.8,113,.34,.52,.34,red);
}

function nzFerryPier(port,add,box){
  const south=port.port==='picton',concrete=0x92999a,wood=0x735747,white=0xe6e3d7;
  const steel=0x456170,glass=0x29495b,paint=south?0xc15b39:0x128987;
  const end=south?149:207;
  box(-20,2.1,end/2,8,1.36,end,concrete);
  for(let z=3;z<end;z+=12){
    for(const x of [-22,-17.5])add(new T.CylinderGeometry(.74,.87,8,8),wood,x,-1,z);
    box(-15.57,1.9,z,1.18,4.4,2.2,0x263034);
    box(-17.4,3.35,z,.85,1.16,.85,0xf6ba4b);
    if(z%36===3){
      box(-22,7.8,z,.22,11.4,.22,steel);
      box(-21,13.6,z,2.32,.38,.86,white);
    }
  }
  // Hinged linkspan between marshalling area and the 4.08 m car deck.
  add(new T.BoxGeometry(13,.82,38).rotateX(-.052),concrete,0,2.68,-17);
  for(const s of [-1,1]){
    add(new T.BoxGeometry(.45,.96,38).rotateX(-.052),0xf2bb50,s*6.25,3.55,-17);
    box(s*7.5,7,-7,1.5,16,1.7,steel);
    box(s*7.5,13.6,-7,2.2,2.7,2.6,paint);
    for(let i=0;i<7;i++)add(new T.BoxGeometry(.18,.04,2.7).rotateX(-.052),white,s*2,2.45+i*.26,-30+i*5);
  }
  box(0,13.56,-7,16.2,1.2,1.6,steel);
  for(const s of [-1,1])box(s*3.4,12.89,-7.85,.86,.6,.22,0x83e0ab);
  const x=south?-25:-61,z=south?-68:-31,length=south?73:21,width=south?25:37;
  box(x,1,z,width+7,3.4,length+6,concrete);
  box(x,6.22,z,width,7.3,length,white);
  for(const y of [5.22,8.65])box(x,y,z,width+.16,1.97,length+.22,glass);
  for(const s of [-1,1]){
    for(let j=-width/2;j<width/2;j+=3.3)box(x+j,6,z+s*length/2,.34,8,.42,white);
    for(let j=-length/2;j<length/2;j+=4)box(x+s*width/2,6,z+j,.36,8,.4,white);
    add(new T.BoxGeometry(width*.55,.72,length+4).rotateZ(-s*.17),paint,x+s*width*.25,11,z);
  }
  box(x,6.6,z-length/2-2,width+1,.62,5.6,steel);
  for(const dx of [-.4,-.2,0,.2,.4])box(x+width*dx,4.34,z-length/2-4,.31,4.7,.31,steel);
  box(-22,5,-10,6.5,5,13,white);
  box(-22,6,-10,6.7,1.86,13.2,glass);
  box(-22,8,-10,7.3,.9,13.6,paint);
}
