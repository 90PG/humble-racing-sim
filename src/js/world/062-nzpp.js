// NZPP, Paraparaumu. Local metres east/south relative to (184000,-64000)
// in the national AEQD frame. Rounded centrelines and aprons from the NZ
// OSM extract © OpenStreetMap contributors, ODbL. Layout reference NZPP AD 2-53.1.
// Game scenery only. Strip ends include starter extensions.
const NZPP={
  x:184000,z:-64000,y:5,
  runway:[[84,-635],[45,822]],grass:[[163,-240],[151,316]],
  aprons:[[-144,-322,86,110,-.41],[-96,-555,83,48,-.78]],
  taxi:[
    [[-46,-329],[-16,-283],[-6,-247],[-16,48],[-22,293],[-34,653],[-31,679],[-6,726],[10,745],[47,750]],
    [[-22,293],[59,303]],[[-16,48],[65,52]],
    [[-167,-317],[-107,-323],[76,-340]],
    [[-110,-574],[-32,-495],[77,-387]],
    [[-107,-323],[-32,-495]],[[-51,-515],[-15,-553],[13,-562],[81,-563]],
    [[-17,-331],[-87,-253],[-123,-286]],[[-118,-297],[-107,-323]],
  ],
  stand:{x:-165,z:-326,yaw:.17},
  entry:{x:-151,z:-318}
};
const nzppMark={n:'Kāpiti Coast Airport 卡皮蒂机场',kind:'attraction',region:'wellington',
  model:'nzpp',aliases:'Kapiti Airport Paraparaumu NZPP PPQ Cessna 172 赛斯纳 卡皮提机场',
  x:NZPP.x+NZPP.entry.x,z:NZPP.z+NZPP.entry.z,rx:1,rz:1,h:2.72,previewYaw:-.78,
  blocks:[[183801,-64365],[183893,-64611],[183857,-64601]]};
NZ_EXTRA_LANDMARKS.push(nzppMark);
NZ_MODEL_BUILDERS.nzpp=(mark,add)=>nzCessna172(add);

function nzppPose(x,z){
  if(Math.hypot(x-nzppMark.x,z-nzppMark.z)>3)return null;
  return {point:new T.Vector3(nzppMark.x,NZPP.y,nzppMark.z),yaw:Math.atan2(NZPP.stand.x-NZPP.entry.x,NZPP.stand.z-NZPP.entry.z)};
}

// Share pavement footprints between grading, rendering and tyre contact.
function nzppRect(x,z,w,d,yaw=0){
  return {x,z,w,d,yaw,c:Math.cos(yaw),s:Math.sin(yaw)};
}
function nzppStrip([x,z],[u,v],w,extra=0){
  return nzppRect((x+u)/2,(z+v)/2,w,Math.hypot(u-x,v-z)+extra,Math.atan2(u-x,v-z));
}
const nzppRunway=nzppStrip(...NZPP.runway,45);
const nzppTaxi=NZPP.taxi.flatMap(line=>line.slice(1).map((p,i)=>nzppStrip(line[i],p,12,5)));
const nzppAprons=NZPP.aprons.map(a=>nzppRect(...a));
const nzppPaved=[nzppRunway,...nzppAprons,...nzppTaxi];
const nzppBeds=[...nzppPaved,nzppStrip(...NZPP.grass,30)];
function nzppDistance(x,z,rects){
  x-=NZPP.x;z-=NZPP.z;
  let best=Infinity;
  for(const r of rects){
    const dx=x-r.x,dz=z-r.z;
    const d=Math.max(Math.abs(dx*r.c-dz*r.s)-r.w/2,Math.abs(dx*r.s+dz*r.c)-r.d/2);
    if(d<1e-7)return 0;
    best=Math.min(best,d);
  }
  return best;
}
function nzppNear(x,z){return x>183750&&x<184250&&z>-64700&&z<-63120}
function nzppGrade(x,z,h){
  if(!nzppNear(x,z))return h;
  const t=Math.max(0,Math.min(1,(nzppDistance(x,z,nzppBeds)-10)/24));
  return NZPP.y-.035+(h-NZPP.y+.035)*t*t*(3-2*t);
}
function nzppPavement(x,z){return nzppNear(x,z)&&nzppDistance(x,z,nzppPaved)<=0}

const nzppTerminal=nzppRect(-199,-365,30,52,-.41);
const nzppHangars=[nzppRect(-107,-611,24,22,-.78),nzppRect(-143,-601,24,22,-.78)];
function nzppObstacles(tile){
  const {x0,z0}=tile;
  if(x0>183900||x0+TILE<183750||z0>-64280||z0+TILE<-64650)return;
  const obs=[];
  function rail(r,u,v,du,dv,radius,height,label){
    const x=NZPP.x+r.x+u*r.c+v*r.s,z=NZPP.z+r.z+v*r.c-u*r.s;
    if(x<x0||x>=x0+TILE||z<z0||z>=z0+TILE)return;
    obs.push({x,y:NZPP.y,z,r:radius,label,rail:{x:du*r.c+dv*r.s,y:0,z:dv*r.c-du*r.s,height}});
  }
  for(const r of [nzppTerminal,...nzppHangars])for(const s of [-1,1]){
    rail(r,s*r.w/2,0,0,r.d/2,.15,6,'NZPP');
    rail(r,0,s*r.d/2,r.w/2,0,.15,6,'NZPP');
  }
  const {x,z,yaw}=NZPP.stand,plane=nzppRect(x,z,11,8.28,yaw);
  rail(plane,0,-1.79,0,3.68,.46,2,'Cessna 172');
  rail(plane,0,-.35,1.27635,0,.18,1,'Cessna 172');
  if(!obs.length)return;
  const ctx=tile.roadside??={k:Symbol(),obs:[],obKeys:new Set()};
  ctx.obs.push(...obs);
  streamAddObstacles(ctx);
}

function nzppScenery(add,layer){
  const white=0xf5f2dc,yellow=0xfbb82c,grey=0x52575c;
  // Local offsets in the direction of each runway or taxi segment.
  function part(r,x,y,z,w,h,d,color,angle=0){
    add(new T.BoxGeometry(w,h,d).rotateY(r.yaw+angle),color,r.x+x*r.c+z*r.s,y,r.z+z*r.c-x*r.s);
  }
  // Single-sided sheets with separate depth bias for paint and pavement.
  // A thin box exposes its underside at long viewing distances.
  function sheet(r,x,z,w,d,c,y,order){
    const g=new T.PlaneGeometry(w,d).rotateX(-Math.PI/2).rotateY(r.yaw);
    layer(order,g,c,r.x+x*r.c+z*r.s,y,r.z+z*r.c-x*r.s);
  }
  function paint(r,x,z,w,d,color=white,y=.024){sheet(r,x,z,w,d,color,y,4)}
  for(const r of nzppTaxi){
    sheet(r,0,0,r.w,r.d,0x686b6a,-.005,1);
    paint(r,0,0,.19,r.d-4,yellow,.011);
  }
  for(const r of nzppAprons){
    sheet(r,0,0,r.w,r.d,0x858685,0,2);
    for(let i=-r.w/2+6;i<r.w/2;i+=6)paint(r,i,0,.036,r.d,grey,.006);
    for(let i=-r.d/2+6;i<r.d/2;i+=6)paint(r,0,i,r.w,.036,grey,.006);
  }
  const stand=nzppRect(-165,-326,14,14,NZPP.stand.yaw);
  for(const x of [-6.6,6.6])paint(stand,x,0,.14,13,white);
  paint(stand,0,4,.16,14,yellow);
  paint(stand,0,2,3,.18,yellow);
  const r=nzppRunway;
  sheet(r,0,0,r.w,r.d,grey,.015,3);
  for(const side of [-1,1]){
    paint(r,side*21,0,.32,r.d-12);
    for(let z=-700;z<=700;z+=50){
      part(r,side*23,.13,z,.32,.32,.32,0x30373c);
      part(r,side*23,.34,z,.29,.15,.29,white);
    }
    const end=side*(r.d/2-(side<0?110:100));
    for(let i=-6;i<6;i++)paint(r,(i+.5)*3+Math.sign(i+.5),end-side*16,1.65,28);
    for(const x of [-9,9])paint(r,x,end-side*245,5,32);
    // Viewed on approach from the north, positive local x is on the left.
    const numbers=side<0?['1','6']:['3','4'];
    const strokes={1:'bc',6:'acdefg',3:'abcdg',4:'bcfg'};
    const segments=[[0,12,7,2],[3,6,1.8,12],[3,-6,1.8,12],[0,-12,7,2],[-3,-6,1.8,12],[-3,6,1.8,12],[0,0,7,2]];
    numbers.forEach((n,i)=>{
      for(const letter of strokes[n]){
        const [x,z,w,d]=segments[letter.charCodeAt(0)-97];
        paint(r,side*(x+10*i-5),end-side*(54+z),w,d);
      }
    });
  }
  for(let z=-515;z<=515;z+=50)paint(r,0,z,.56,28);
  const grass=nzppStrip(...NZPP.grass,30);
  sheet(grass,0,0,30,grass.d,0x849553,.001,1);
  for(let z=-270;z<=270;z+=45)for(const x of [-15,15])part(grass,x,.16,z,1,.32,1,white);
  // Glazed terminal, covered walkway, ribbed hangar doors and windsocks.
  const terminal=nzppTerminal;
  part(terminal,0,2,0,30,6,52,0xd8d6c8);
  part(terminal,15,2.5,0,.15,3.8,50,0x28495b);
  part(terminal,0,5.2,0,32,.55,54,0x445962);
  part(terminal,17,4.2,0,5,.32,53,0xe5e6da);
  part(terminal,19.5,4.15,0,.22,.52,53,0x117583);
  for(let i=-24;i<=24;i+=4)part(terminal,19,2,i,.22,4.4,.22,white);
  for(const h of nzppHangars){
    part(h,0,2.8,0,24,8,22,0xc4c6be);
    part(h,0,7,0,25,.52,23,0x3a515c);
    for(let i=-10;i<=10;i+=2)part(h,i,3,11,1.94,6,.15,0x667c86);
  }
  for(const [x,z] of [[211,-488],[-56,608],[-67,-422]]){
    add(new T.CylinderGeometry(.06,.12,10,8),white,x,3,z);
    for(let i=0;i<5;i++)add(new T.CylinderGeometry(.46-i*.06,.4-i*.06,.7,12).rotateZ(1.77),
      i%2?white:0xff5119,x+.34+i*.68,7.9-i*.14,z);
  }
}

function nzppInstall(root,material){
  function model(name,build,x,z,yaw){
    const geo=asset('geo:nzpp:'+name,()=>{
      const layers=[[],[],[],[],[]];
      const collect=(index,g,c,x=0,y=0,z=0)=>layers[index].push([g,c,xform(x,y,z)]);
      const add=collect.bind(null,0);
      if(build===nzppScenery)build(add,collect);
      else build(add);
      const parts=layers.flat();
      const merged=mergeGeo(parts);
      if(build===nzppScenery){
        let start=0;
        layers.forEach((items,i)=>{
          const count=items.reduce((n,[g])=>n+(g.index??g.attributes.position).count,0);
          merged.addGroup(start,count,i);
          start+=count;
        });
      }
      for(const [g] of parts)g.dispose();
      return merged;
    });
    const mats=geo.groups.length?[material,...[1,2,3,4].map(i=>asset('mat:nzpp:'+i,()=>
      new T.MeshStandardMaterial({vertexColors:true,roughness:.95,polygonOffset:true,
        polygonOffsetFactor:-.5*i,polygonOffsetUnits:-3*i})))]:material;
    const mesh=new T.Mesh(geo,mats);
    mesh.name=name;mesh.position.set(NZPP.x+x,NZPP.y,NZPP.z+z);
    mesh.rotation.y=yaw;mesh.receiveShadow=mesh.castShadow=true;
    root.add(mesh);
  }
  model('NZPP',nzppScenery,0,0,0);
  const sign=asset('mat:nzpp:terminal',()=>{
    const canvas=document.createElement('canvas');
    canvas.width=1024;canvas.height=96;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#085662';ctx.fillRect(0,0,1024,96);
    ctx.fillStyle='#ffffff';ctx.font='bold 62px sans-serif';ctx.textAlign='center';
    ctx.fillText('KĀPITI  COAST  AIRPORT',512,71);
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;
    return new T.MeshBasicMaterial({map});
  });
  const board=new T.Mesh(asset('geo:nzpp:sign',()=>new T.PlaneGeometry(20,1.875)),sign);
  const t=nzppTerminal;
  board.position.set(NZPP.x+t.x+20*t.c,NZPP.y+5,NZPP.z+t.z-20*t.s);
  board.rotation.y=Math.PI/2+t.yaw;
  root.add(board);
  const s=NZPP.stand;
  model('Cessna 172',nzCessna172,s.x,s.z,s.yaw);
  if(flying&&plane.fromNZPP)root.getObjectByName('Cessna 172').visible=false;
}
