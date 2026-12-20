import {factoryWheel} from "../../simulation/vehicle-dynamics/wheel-fitment.mjs";
// ========== 车身模块：farm ==========
// 农场道具：拖拉机与牲畜装载（羊/牛/猪）。
import {T} from "./three-context.mjs";
import {carQuad,carFacets,carFacetGeometry} from "./car-mesh-kit.mjs";

export function buildFarmTractor(parent,shape,spec,paint,roof,trim,head,tail){
  const [[rear],[guardBack,w],[guardFront],[nose],[front]]=shape.body;
  const [[,bar,seatBack,hoop],[height]]=shape.cabin;
  const axle=spec.wheelbase/2,tyre=factoryWheel(spec,1);
  const frame=[],dark=[],cap=[],lights=[],stops=[];
  // Open operator station, front-folding hoop and short rear drawbar.
  function prism(out,x0,x1,y0,y1,z0,z1,lean=0){
    const a=[x0,y0,z1],b=[x1,y0,z1],c=[x1,y0,z0],d=[x0,y0,z0];
    const e=[x0,y1,z1+lean],f=[x1,y1,z1+lean],g=[x1,y1,z0+lean],h=[x0,y1,z0+lean];
    carQuad(out,a,b,f,e);carQuad(out,b,c,g,f);carQuad(out,c,d,h,g);carQuad(out,d,a,e,h);
    carQuad(out,e,f,g,h);carQuad(out,d,c,b,a);
  }
  prism(frame,-.15,.15,shape.sill,.48,guardBack,front);
  prism(dark,-.14,.14,.39,.72,-axle,nose);
  prism(frame,-.08,.08,.31,.39,rear,guardBack+.045);
  prism(dark,-.165,.165,.405,.605,nose-.025,front-.018);
  // Taper the engine cover into the headlamp panel, leaving the front
  // shoulder sweep below the bonnet clear even at full steering lock.
  const rings=[[hoop-.20,.222,.69,1.21],[hoop,.25,.68,1.19],[nose-.11,.23,.66,1.11],[nose,.19,.68,1.03]]
    .map(([z,x,y,h])=>[[-x,y,z],[x,y,z],[x,h-.055,z],[x-.046,h,z],[-x+.046,h,z],[-x,h-.055,z]]);
  for(let j=1;j<rings.length;j++){
    const a=rings[j-1],b=rings[j];
    for(let i=0;i<a.length;i++){
      const n=(i+1)%a.length;
      carQuad(frame,a[i],a[n],b[n],b[i]);
    }
  }
  for(const [end,out] of [[rings[0].slice().reverse(),frame],[rings.at(-1),dark]])
    for(let i=1;i<end.length-1;i++)out.push(...end[0],...end[i],...end[i+1]);
  prism(dark,-.31,.31,.48,.535,guardFront+.12,hoop);
  prism(dark,-.19,.19,.51,.88,seatBack+.07,guardFront+.11);
  prism(dark,-.237,.237,.88,.956,seatBack,guardFront+.06);
  prism(dark,-.228,.228,.945,1.335,seatBack,seatBack+.075,-.12);
  prism(dark,-.032,.032,1.08,1.25,hoop-.245,hoop-.18,-.105);
  prism(dark,-.153,.153,1.235,1.278,hoop-.412,hoop-.153);
  const y=2*tyre.radius+.067;
  for(const s of [-1,1]){
    const x=tyre.halfTrack*s,span=w-tyre.halfTrack;
    prism(frame,x-span,x+span,y,y+.068,guardBack,guardFront);
    prism(frame,s*.30-.032,s*.30+.032,.53,y+.05,guardBack+.18,guardFront);
    prism(stops,x-.064,x+.064,y,y+.068,guardBack-.012,guardBack+.005);
    prism(dark,s*bar-.03,s*bar+.03,.50,height-.27,hoop-.034,hoop+.034);
    prism(frame,s*bar-.038,s*bar+.038,.50,1.10,hoop-.042,hoop+.042);
    prism(lights,s*.134-.044,s*.134+.044,.927,.99,nose-.005,nose+.009);
  }
  prism(dark,-bar-.03,bar+.03,height-.32,height-.245,hoop-.034,hoop+.034);
  prism(dark,bar-.024,bar+.024,height-.245,height-.14,hoop-.024,hoop+.024);
  prism(cap,bar-.062,bar+.062,height-.14,height,hoop-.062,hoop+.062);
  for(const [triangles,material] of [[frame,paint],[dark,trim],[cap,roof],[lights,head],[stops,tail]]){
    const mesh=carFacets(parent,triangles,material);
    if(material===roof)mesh.userData.hideInHoodView=true;
  }
  parent.userData.headlamps={center:new T.Vector3(.134,.953,nose),head,day:head.emissiveIntensity};
}

// Share the passenger-car shell, wheel cutouts and materials. The upper panels
// and the fixed body are collected by material for the garage and traffic.
// Stats NZ, June 2024 final, tables 1 and 7. Head counts proxy the
// Share the passenger-car shell, wheel cutouts and materials. The upper panels
// and the fixed body are collected by material for the garage and traffic.
// Stats NZ, June 2024 final, tables 1 and 7. Head counts proxy the
// species mix. Empty returns are a separate gameplay choice.
export function livestockLoad(sample){
  if(sample<.2)return 'empty';
  const sheep=23583000,cattle=5837000+3679000,pigs=243600;
  const head=(sample-.2)/.8*(sheep+cattle+pigs);
  return head<sheep?'sheep':head<sheep+cattle?'cattle':'pigs';
}
export function buildLivestock(parent,{deck,loadFront,loadRear},width,height){
  const length=loadFront-loadRear;
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.9});
  const loads={};
  for(const kind of ['sheep','cattle','pigs']){
    const vertices=[],colors=[],cow=kind==='cattle',pig=kind==='pigs';
    // One vertex-coloured batch per load, including the removable upper deck.
    function part(color,x,y,z,w,h,l,taper=1){
      const ring=(Y,k)=>[[x+w*k/2,Y,z+l*k/2],[x+w*k/2,Y,z-l*k/2],
        [x-w*k/2,Y,z-l*k/2],[x-w*k/2,Y,z+l*k/2]];
      const lo=ring(y-h/2,1),hi=ring(y+h/2,taper);
      carQuad(vertices,...hi);
      carQuad(vertices,...lo.slice().reverse());
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        carQuad(vertices,lo[i],lo[j],hi[j],hi[i]);
      }
      const c=new T.Color(color);
      for(let i=0;i<36;i++)colors.push(c.r,c.g,c.b);
    }
    const levels=cow?1:2,rows=cow?3:5,cols=cow?2:3;
    if(!cow)part(0x555e63,0,deck+height/2-.032,(loadFront+loadRear)/2,width-.16,.064,length-.16);
    for(let level=0;level<levels;level++)for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
      const n=(level*rows+i)*cols+j;
      const x=(j-(cols-1)/2)*(width-.2)/cols;
      const floor=deck+level*height/levels;
      const dir=(j+level)%2?1:-1;
      const z=loadRear+.1+(i+.5)*(length-.2)/rows-dir*(cow ? .16 : .10);
      const scale=1-(n*7%5)*.017;
      const coat=cow?[0x302b28,0x915336,0x392e26][n%3]:
        pig?[0xf39d91,0xf8b4a0,0xe99580][n%3]:[0xf6edd3,0xfff9e9,0xe6d9bb][n%3];
      const face=cow?coat:pig?coat:0x55463c;
      const piece=(color,a,b,c,w,h,l,t)=>part(color,x+a*scale,floor+b*scale,z+c*dir*scale,w*scale,h*scale,l*scale,t);
      const W=cow ? .70 : pig ? .49 : .54,L=cow?1.39:.77,H=cow ? .74 : pig ? .42 : .48;
      const leg=cow ? .54 : pig ? .22 : .35;
      for(const s of [-1,1])for(const f of [-1,1])
        piece(face,s*W*.32,leg/2,f*L*.36,cow ? .12 : .075,leg,cow ? .12 : .085);
      piece(coat,0,leg+H*.38,0,W,H*.76,L,.97);
      piece(coat,0,leg+H*.88,0,W*.97,H*.24,L*.97,.72);
      if(cow){
        piece(0xf3eee1,0,leg+H*.45,-.12,W+.012,H*.77,.34,.98);
        piece(coat,0,1.2,.64,.46,.56,.48,.78);
      }
      const y=(cow?1.45:pig ? .66 : .92)-(n%3)*.026;
      const nose=cow ? .88 : .45;
      piece(face,0,y,nose,cow ? .38 : .26,cow ? .42 : .27,cow ? .39 : .25,.91);
      for(const s of [-1,1]){
        piece(face,s*(cow ? .23 : .15),y+(cow ? .15 : .11),nose,cow ? .17 : .09,pig ? .13 : .07,.08,pig ? .28 : 1);
        piece(0x292425,s*(cow ? .175 : .12),y+.035,nose+(cow ? .13 : .075),.034,.045,.038);
      }
      if(cow||pig)piece(cow?0xe4b49b:0xca6f69,0,y-(cow ? .12 : .04),nose+(cow ? .22 : .14),cow ? .31 : .2,cow ? .16 : .12,cow ? .19 : .095);
    }
    const geo=carFacetGeometry(vertices);
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const mesh=loads[kind]=new T.Mesh(geo,material);
    mesh.name=kind;
    mesh.castShadow=mesh.receiveShadow=true;
    mesh.userData.hideInHoodView=true;
  }
  parent.livestock={loads,pick:livestockLoad};
  const chosen=loads[livestockLoad(Math.random())];
  if(chosen)parent.add(chosen);
}
