import {factoryWheel} from "../../simulation/vehicle-dynamics/wheel-fitment.mjs";
// ========== 车身模块：commercial ==========
// 商用车体：巴士/房车/厢货/半挂，含乘客与牲畜栏。
import {T} from "./three-context.mjs";
import {lerp} from "../../simulation/math.mjs";
import {carFacets,carMeshPart,carQuad,vehicleParts} from "./car-mesh-kit.mjs";
import {wheelWell} from "./car-profiles.mjs";
import {buildSimpleCarShell} from "./car-shells.mjs";
import {buildFarmTractor,buildLivestock} from "./car-farm.mjs";

// Blender exports share the same material and stock-wheel assembly path.
export function buildNZPassengerCommercial(parent,type,shape,paint,roof,glass,trim,head,tail){
  const bus=type==='bus',front=shape.body.at(-1)[0];
  const mesh=bus?shape.enviro200Mesh:shape.w906Mesh;
  const metal=new T.MeshStandardMaterial({color:0xaeb9bf,roughness:.44,metalness:.65});
  const materials={paint,roof,trim,glass,head,tail,metal};
  if(bus){
    // Separate surfaces keep the livery away from glazing, lamps and arches.
    parent.busPaint={roof,nose:paint.clone(),skirt:paint.clone()};
    Object.assign(materials,parent.busPaint,{marker:new T.MeshStandardMaterial({color:0xe5a02a,roughness:.55})});
    parent.userData.headlamps={center:new T.Vector3(.91,.75,front+.009),head,day:head.emissiveIntensity};
    parent.userData.commercialLayout={family:'enviro200',boardingSide:1,
      doors:[[front-.37,front-1.69],[front-6.02,front-7.36]]};
  }else{
    parent.userData.headlamps={center:new T.Vector3(.70,.97,front-.15),head,day:head.emissiveIntensity};
    parent.userData.commercialLayout={family:'sprinter',accessSide:1};
  }
  let busMarker=null;
  for(const [key,material] of Object.entries(materials)){
    const part=carFacets(parent,carMeshPart(mesh,key),material);
    part.name=(bus?'Enviro200 ':'Sprinter ')+(key==='glass'?'glazing':key);
    part.userData.hideInHoodView=true;
    if(material===head||material===tail)part.castShadow=false;
    if(bus&&key==='marker'){busMarker=part;part.userData.busLiveryMark=true} // Metlink 圆环标：显隐跟随涂装
  }
  if(busMarker)parent.busMarker=busMarker;
  if(bus){
    parent.busMarks={};
    for(const [id,color] of [['orbus',0xf3a21c],['busit',0x2fbbc5]]){
      const material=paint.clone();
      material.color.set(color);
      const mark=parent.busMarks[id]=carFacets(parent,carMeshPart(mesh,id),material);
      mark.name='Fleet marking '+id;
      mark.visible=mark.castShadow=false;
      mark.userData.busLiveryMark=true; // 同上：车库克隆不得强制复显
    }
  }
}
export function buildCommercial(parent,type,shape,spec,paint,roof,glass,trim,head,tail){
  if(type==='bus'||type==='campervan')return buildNZPassengerCommercial(parent,type,shape,paint,roof,glass,trim,head,tail);
  if(shape.commercial.tractor)return buildFarmTractor(parent,shape,spec,paint,roof,trim,head,tail);
  const {deck,cabBody,glassTop,cabHeight,loadFront,loadRear}=shape.commercial,d=spec.dimensions;
  const [[belt,half,back,wind],[height,,,top]]=shape.cabin;
  const rear=shape.body[0][0],front=shape.body.at(-1)[0];
  const end=shape.roofline[2][0];
  const panes=[],cap=[],lights=[],stops=[],dark=[],panels=[],under=[];
  const width=d.width/1000,axle=spec.wheelbase/2;
  const shogun=shape.commercial.cabMesh;
  const tandem=(d.tandem??0)/2000;
  // A tapered ring, ordered from the right front corner towards the rear.
  const section=(y,w,a,b)=>[[w,y,a],[w,y,b],[-w,y,b],[-w,y,a]];
  function band(a,b,material){
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      carQuad(material,a[i],a[j],b[j],b[i]);
    }
  }
  function block(out,w,h,l,x,y,z){
    const lo=section(y-h/2,w/2,z+l/2,z-l/2),hi=section(y+h/2,w/2,z+l/2,z-l/2);
    for(const p of [...lo,...hi])p[0]+=x;
    band(lo,hi,out);
    carQuad(out,...lo.slice().reverse());
    carQuad(out,...hi);
  }
  if(spec.rig){
    // The load is on a separate articulated chassis. Only the fifth wheel,
    // fuel tanks, beams and rear cross-member belong to the tractor.
    const {hitch,height}=spec.rig;
    block(panels,width,.14,.095,0,.591,rear+.0475);
    for(const s of [-1,1]){
      block(under,.105,.245,back-rear,s*.371,.855,(back+rear)/2);
      block(panels,.55,.52,1.19,s*.791,.699,back-.687);
      for(const dz of [.305,1.063])block(under,.57,.54,.066,s*.791,.699,back-dz);
      for(const dz of d.tandem?[-.66,.66]:[0])
        block(under,.64,.048,1.055,s*.932,1.041,-axle+dz);
    }
    block(under,.87,height-.96,.83,0,(height+.96)/2,hitch);
  }else if(deck){
    const start=loadFront??back-.105;
    const r=wheelWell(spec,1).radius;
    const railTop=deck-.08,railHeight=d.box ? .18 : .23;
    const guard=d.underrun?.map(mm=>mm/1000)??[.07,.08,.344];
    const [gh,gl,gy]=guard;
    // The cab and the deck have separate widths. Leave daylight under the bed.
    const bed=(a,b,t)=>block(panels,width,t,b-a,0,deck-t/2,(a+b)/2);
    const archThickness=Math.max(.015,Math.min(.08,deck-2*r-.055));
    const rearArch=-axle-tandem-r,frontArch=-axle+tandem+r;
    if(archThickness<.08){
      // Keep the declared bed height. Thin the underside above the duals.
      bed(loadRear,rearArch,.08);
      bed(rearArch,frontArch,archThickness);
      bed(frontArch,start,.08);
    }else bed(loadRear,start,.08);
    block(panels,width*.88,gh,gl,0,gy+gh/2,rear+gl/2);
    for(const s of [-1,1]){
      const beam=s*.36,span=back-rear;
      block(under,.095,railHeight,span,beam,railTop-railHeight/2,rear+span/2);
      if(archThickness<.08)block(under,.095,.08-archThickness,frontArch-rearArch,beam,deck-(.08+archThickness)/2,-axle);
      block(under,.075,railTop-gy,.08,beam,(railTop+gy)/2,rear+.055);
      // Simple tyre guards, each centred on a complete twin assembly.
      const hw=factoryWheel(spec,1),x=s*hw.halfTrack;
      const w=hw.width+2*hw.twinOffset;
      for(const side of [-1,1]){
        const z=-axle+side*(tandem+r+.085);
        block(under,w,.33,.065,x,railTop-.165,z);
      }
      if(tandem)block(under,w,.045,2*(tandem+r+.10),x,Math.max(railTop-.025,2*r+.075),-axle);
      if(!d.box){
        const z0=frontArch+.19,z1=back-.12;
        const outer=s*(width/2-.095);
        for(const y of [.51,railTop-.05])block(under,.065,.075,z1-z0,outer,y,(z1+z0)/2);
        for(const z of [z0,z1])block(under,.065,railTop-.51,.065,outer,(railTop+.51)/2,z);
      }
    }
  }

  if(shogun){
    buildShogunCab(parent,shogun,cabHeight,front,{panels,cap,panes,under,lights},paint,trim);
  }else{
    buildSimpleCarShell(parent,deck?{...shape,body:cabBody}:shape,spec,paint,trim,{panels,trim:under});
    const brow=wind+(top-wind)*.91;
    const low=section(belt,half,wind,back);
    const high=section(glassTop,half-.044,brow,back+.045);
    const edge=section(cabHeight-.095,half-.065,top,end);
    const lid=section(cabHeight,half-.132,top-.135,end+.085);
    // The windscreen and side windows meet on a painted corner. Each side
    // remains one pane, with the lower edge swept up on the cab-over trucks.
    carQuad(panes,low[3],low[0],high[0],high[3]);
    carQuad(deck?cap:panes,low[1],low[2],high[2],high[1]);
    for(const s of [1,-1]){
      const f=s>0?0:3,b=s>0?1:2;
      const panel=(out,a,b,c,d)=>carQuad(out,...(s>0?[a,b,c,d]:[d,c,b,a]));
      const at=(u,v)=>low[f].map((p,i)=>lerp(lerp(p,low[b][i],u),lerp(high[f][i],high[b][i],u),v));
      const a=at(deck ? .112 : .034,0),c=at(deck ? .85 : .978,0);
      const e=at(deck ? .102 : .033,1),g=at(deck ? .85 : .978,1);
      panel(cap,low[f],a,e,high[f]);
      panel(cap,c,low[b],high[b],g);
      if(deck){
        const shoulder=at(.85,d.box ? .32 : .19);
        panel(panes,a,shoulder,g,e);
        cap.push(...(s>0?[...a,...c,...shoulder]:[...a,...shoulder,...c]));
      }else panel(panes,a,c,g,e);
    }
    band(high,edge,cap);
    band(edge,lid,cap);
    carQuad(cap,...lid);
  }

  if(d.box||d.crate){
    const l=loadFront-loadRear,h=height-deck,mid=(loadFront+loadRear)/2;
    if(d.box){
      block(cap,width,h,l,0,deck+h/2,mid);
      block(dark,.033,h,.012,0,deck+h/2,loadRear-.001);
      if(type==='containertruck'){
        const alloy=[];
        // NNR Vanpack aluminium rails, corner posts and rear door hardware.
        for(const side of [-1,1]){
          const x=side*width/2;
          for(const z of [loadRear+.032,loadFront-.032])
            block(alloy,.026,h-.15,.064,x,deck+h/2+.025,z);
          for(const t of [.08,.5,.92])
            block(stops,.018,.044,.115,x+side*.013,deck+.05,loadRear+t*l);
          block(alloy,.032,h-.24,.036,side*.32,deck+h/2,loadRear-.018);
          block(dark,.22,.044,.04,side*.41,deck+.54,loadRear-.042);
          for(const t of [.18,.5,.82])
            block(alloy,.17,.055,.032,x-side*.095,deck+h*t,loadRear-.017);

          // Mirror arm, housing and rear-facing glass.
          block(dark,.245,.038,.05,side*(half+.082),belt+.14,wind-.21);
          block(dark,.155,.31,.086,side*(half+.19),belt+.25,wind-.21);
          block(alloy,.125,.273,.012,side*(half+.19),belt+.25,wind-.257);
          block(dark,.026,.052,.185,side*half,belt-.076,back+.45);
          block(alloy,.022,.024,.14,side*(half+.014),belt-.073,back+.45);
          block(alloy,.014,belt-shape.sill,.015,side*half,(belt+shape.sill)/2,back+.21); // Keep the door seam behind the tyre at lock.
          block(dark,.064,.065,.38,side*(half-.011),shape.sill+.055,wind-.255);
          block(dark,.34,.215,.024,side*half*.72,.74,front-.009);
        }
        block(alloy,width+.03,.1,l+.018,0,deck+.05,mid);
        block(alloy,width+.03,.05,l+.018,0,height-.025,mid);
        // Split grille and bumper insert.
        block(dark,1.08,.136,.025,0,1.045,front);
        for(const y of [.78,.865,1.047])
          block(alloy,1.024,.024,.019,0,y,front+.018);
        block(cap,.32,.088,.025,0,shape.sill+.11,front+.012);
        const fittings=carFacets(parent,alloy,new T.MeshStandardMaterial({
          color:0x99a5ad,roughness:.48,metalness:.38
        }));
        fittings.name='NNR Vanpack fittings';
        fittings.userData.hideInHoodView=true;
      }
    }else{
      buildLivestock(parent,shape.commercial,width,h);
      // Aluminium crate panels and ventilation rails follow the separate
      // stock body. The removable animal deck stays in the load batch.
      block(cap,width,h*.18,l,0,deck+h*.09,mid);
      block(cap,width,h*.82,.08,0,deck+h*.59,loadFront-.04);
      for(const s of [-1,1]){
        const x=s*(width/2-.04);
        for(const t of [0,1/3,2/3,1])
          block(cap,.08,h*.82,.08,x,deck+h*.59,lerp(loadRear+.04,loadFront-.04,t));
        for(const t of [.32,.50,.72,.96])block(cap,.08,.055*h,l-.16,x,deck+t*h,mid);
      }
      for(const t of [.32,.50,.72,.96])block(cap,width-.16,.055*h,.08,0,deck+t*h,loadRear+.04);
      for(const s of [-1,1]){
        block(dark,.028,h*.91,.035,s*width*.22,deck+h*.5,loadRear-.002);
        for(const v of [.25,.75])block(dark,.15,.045,.045,s*width*.22,deck+h*v,loadRear-.004);
      }
    }
  }else if(d.tank){
    const tank=[],length=d.tank.length/1000,w=d.tank.width/1000,depth=d.tank.height/1000;
    const centre=deck+depth/2;
    const ring=(z,k)=>Array.from({length:12},(_,i)=>{
      const a=i*Math.PI/6;
      return [k*w/2*Math.cos(a),centre+k*depth/2*Math.sin(a),z];
    });
    const rings=[ring(loadRear,.78),ring(loadRear+.18,1),ring(loadFront-.18,1),ring(loadFront,.78)];
    for(let i=0;i<12;i++){
      const j=(i+1)%12;
      for(let k=1;k<rings.length;k++)
        carQuad(tank,rings[k-1][i],rings[k-1][j],rings[k][j],rings[k][i]);
      tank.push(0,centre,loadRear,...rings[0][j],...rings[0][i],
        0,centre,loadFront,...rings[3][i],...rings[3][j]);
    }
    const vessel=carFacets(parent,tank,new T.MeshStandardMaterial({color:0xc1c8cc,roughness:.29,metalness:.67}));
    vessel.name='Insulated milk tank';
    for(const t of [.2,.8])block(dark,w*.75,.28,.26,0,deck+.14,loadRear+t*length);
    // Low stainless access strip, two tank bands and rear service ladder.
    // Bodybuilder details are simplified within the declared body envelope.
    const metal=[],top=deck+depth;
    for(const t of [.23,.77]){
      const z=loadRear+t*length;
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6,b=(i+1)*Math.PI/6;
        carQuad(metal,[(w/2+.009)*Math.cos(a),centre+(depth/2+.009)*Math.sin(a),z-.033],
          [(w/2+.009)*Math.cos(b),centre+(depth/2+.009)*Math.sin(b),z-.033],
          [(w/2+.009)*Math.cos(b),centre+(depth/2+.009)*Math.sin(b),z+.033],
          [(w/2+.009)*Math.cos(a),centre+(depth/2+.009)*Math.sin(a),z+.033]);
      }
    }
    const fittings=Math.min(.07,height-top);
    block(metal,.43,fittings,length*.82,0,top+fittings/2,(loadFront+loadRear)/2);
    const ladderX=w/2+.035,ladderRear=loadRear+.30;
    for(const offset of [0,.43])block(metal,.035,depth*.81,.035,ladderX,centre+.08,ladderRear+offset);
    for(let i=0;i<7;i++)block(metal,.035,.027,.46,ladderX,deck+.31+i*(depth-.47)/6,ladderRear+.215);
    carFacets(parent,metal,new T.MeshStandardMaterial({color:0xa7b1b6,roughness:.35,metalness:.72})).name='Tank access fittings';
  }else if(d.stake){
    const h=d.stake/1000;
    for(const s of [-1,1])for(const t of [.16,.76]){
      const z=lerp(rear,back,t),x=s*(width/2-.105);
      // Each pair of tapered stakes stands on a transverse log bolster.
      if(s===1)block(dark,width*.96,.18,.23,0,deck+.09,z);
      const lo=section(deck,.055,z+.055,z-.055),hi=section(deck+h,.055,z+.055,z-.055);
      for(const p of lo)p[0]+=x;
      for(const p of hi)p[0]+=x*.76;
      band(lo,hi,cap);
      carQuad(cap,...hi);
    }
    block(cap,half*1.92,h*.73,.075,0,deck+h*.365,back-.15);
    for(const s of [-1,1])for(const t of [.16,.76]){
      const z=lerp(rear,back,t);
      block(dark,.075,.26,.27,s*(width/2-.16),deck+.02,z);
    }
  }
  const x=shogun?.91:half*.72,y=shogun?.77:d.box ? .73 : .86;
  for(const s of [-1,1]){
    if(!shogun)block(lights,.29,.14,.04,s*x,y,front-.012);
    const tailY=deck?deck-.155:.77;
    block(stops,deck ? .24 : .115,deck ? .12 : .34,.035,s*(width/2-.2),tailY,rear+.012);
  }
  if(deck)block(dark,width*.94,.19,.07,0,deck-.165,rear+.04);
  if(!shogun){
    block(dark,half*1.05,deck ? .24 : .17,.04,0,y+.045,front-.011);
    if(deck)block(dark,half*1.81,.13,.11,0,shape.sill+.11,front-.05);
  }
  parent.userData.headlamps={center:new T.Vector3(x,y,front),head,day:head.emissiveIntensity};
  carFacets(parent,cap,roof).userData.hideInHoodView=true;
  carFacets(parent,panes,glass).userData.hideInHoodView=true;
  carFacets(parent,dark,trim).userData.hideInHoodView=true;
  carFacets(parent,lights,head).castShadow=false;
  carFacets(parent,stops,tail).castShadow=false;
}

// The NZ Shoguns share a cab including the wheel arches, LH transom, lights
// and mirrors. Register the Blender mesh at the bumper and keep the upper
// The NZ Shoguns share a cab including the wheel arches, LH transom, lights
// and mirrors. Register the Blender mesh at the bumper and keep the upper
// roof and intake at the heights on each chassis drawing.
export function buildShogunCab(parent,mesh,height,front,{panels,cap,panes,under,lights},paint,trim){
  const bright=[],{xyz}=mesh;
  const delta=height-3.175;
  for(const [part,out] of [['paint',panels],['roof',cap],['glass',panes],['trim',under],['head',lights],['metal',bright]]){
    for(const index of mesh[part]){
      const i=index*3,y=xyz[i+1];
      // The FV2653J intake stands 225 mm above the roof, the low cabs 205 mm.
      const lift=y===3175?delta:y>=2925?delta-(height>3.2?.02:0):0;
      out.push(xyz[i]/1000,y/1000+lift,front+xyz[i+2]/1000);
    }
  }
  carFacets(parent,panels,paint);
  carFacets(parent,under,trim).userData.hideInHoodView=true;
  const metal=carFacets(parent,bright,new T.MeshStandardMaterial({color:0xbac2c7,roughness:.36,metalness:.63}));
  metal.name='Shogun cab fittings';
  metal.userData.hideInHoodView=true;
  parent.userData.cabFamily='shogun';
}

// Local origin at the fifth wheel. Everything aft of it can yaw and pitch
// Local origin at the fifth wheel. Everything aft of it can yaw and pitch
// independently, including rear lighting, reflectors, landing legs and tyres.
export function buildSemitrailer(root,rig,paint,trim,tail,tire){
  const pivot=new T.Group(),chassis=new T.Group(),axles=[];
  root.add(pivot);pivot.add(chassis);
  pivot.position.set(0,rig.height,rig.hitch);
  chassis.position.y=-rig.height;
  const metal=new T.MeshStandardMaterial({color:0xc6cbd0,metalness:.62,roughness:.38});
  const red=new T.MeshStandardMaterial({color:0xb6231e,roughness:.52});
  const amber=new T.MeshStandardMaterial({color:0xffa523,roughness:.45});
  const curtain=rig.kind==='curtain';
  const cargo=curtain?paint:new T.MeshStandardMaterial({color:0x99452e,roughness:.61});
  const {block,tube,finish}=vehicleParts(chassis);
  const {front:f,length:l,width:w,roof:h}=rig,back=f-l,mid=f-l/2,deck=h-(curtain?2.82:2.591);
  const boxL=curtain?l:12.192,boxW=curtain?w:2.438;
  block(cargo,boxW-.074,h-deck-.08,boxL-.086,0,(deck+h)/2,mid);
  for(const s of [-1,1]){
    block(trim,.132,.229,l-.06,s*.466,deck-.124,mid);
    block(metal,.107,.63,.13,s*.775,.887,-2.53);
    block(trim,.265,.066,.238,s*.775,.571,-2.53);
    for(const y of [deck,h-.046])block(metal,.065,.092,boxL,s*(boxW/2-.035),y,mid);
    for(const z of [mid-boxL/2+.046,mid+boxL/2-.046])
      block(metal,.093,h-deck,.092,s*(boxW/2-.048),(deck+h)/2,z);
    for(const y of [.555,.814])block(metal,.078,.099,3.48,s*(w/2-.096),y,-4.51);
    for(const z of [-3.068,-4.45,-5.91])block(trim,.11,.735,.084,s*(w/2-.161),.877,z);
    const count=curtain?23:49;
    for(let i=0;i<count;i++){
      const x=s*(boxW/2-.025),z=mid+boxL*((i+.5)/count-.5);
      if(curtain){
        block(trim,.029,.276,.046,x,deck+.151,z);
        block(metal,.048,.069,.094,x,deck+.148,z);
        if(i%4===1)block(cargo,.033,h-deck-.44,.044,x,deck+(h-deck+.29)/2,z);
      }else block(cargo,.047,h-deck-.196,.13,x,(deck+h)/2,z);
    }
    for(let i=0;i<9;i++)block(i%2?amber:red,.026,.056,.231,s*(w/2-.014),deck-.031,back+.33+i*(l-.66)/8);
    // Barn doors, stainless locking rods and reflective rear markings.
    const rear=mid-boxL/2;
    block(curtain?metal:cargo,boxW/2-.057,h-deck-.091,.068,s*boxW*.247,(deck+h)/2,rear+.036);
    for(const x of [.243,.876]){
      tube(curtain?trim:metal,[s*x,deck+.082,rear],[s*x,h-.069,rear],.024);
      block(trim,.172,.055,.076,s*(x-.057),deck+.526,rear);
    }
    block(trim,.86,.285,.127,s*.756,1.087,back+.065);
    block(tail,.54,.118,.062,s*.863,1.096,back+.014);
    block(metal,.129,.641,.096,s*.713,.822,back+.166);
    for(let j=0;j<3;j++)block(red,.174,.099,.052,s*(.242+j*.32),.503,back+.01);
  }
  block(metal,w-.17,.15,.096,0,.503,back+.067);
  block(trim,w-.06,.13,.17,0,deck-.115,back+.095);
  block(metal,.41,.151,.069,0,1.091,back+.015);
  if(!curtain)for(const z of [back+.16,mid-.12,mid+.12,f-.16,mid-3.046,mid+3.046]){
    block(trim,w,.122,.132,0,deck-.064,z);
    for(const s of [-1,1])block(amber,.09,.08,.129,s*1.168,deck-.044,z);
  }
  finish();
  const radius=.47825;
  for(const distance of rig.axles){
    const spin=new T.Group();
    spin.position.set(0,radius,-distance);
    pivot.add(spin);spin.position.y-=rig.height;
    const p=vehicleParts(spin);
    for(const s of [-1,1]){
      for(const x of [.768,1.081])p.tube(tire,[s*(x-.134),0,0],[s*(x+.134),0,0],radius,radius,24);
      p.tube(metal,[s*1.213,0,0],[s*1.222,0,0],.302,.302,24);
      p.tube(trim,[s*1.222,0,0],[s*1.232,0,0],.216,.216,20);
      p.tube(metal,[s*1.232,0,0],[s*1.242,0,0],.126,.11,10);
      for(let i=0;i<10;i++){
        const a=i*.2*Math.PI;
        p.ball(trim,s*1.224,.251*Math.sin(a),.251*Math.cos(a),.008,.027,.027);
      }
    }
    p.tube(trim,[-.71,0,0],[.71,0,0],.097);
    p.finish();
    axles.push(spin);
  }
  return {pivot,chassis,axles,radius,rig};
}