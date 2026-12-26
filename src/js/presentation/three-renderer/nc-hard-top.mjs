// NCEC power retractable hardtop. Mazda Technical Review 26, figs 5–11.
// Body coordinates in mm. Each painted panel has its own rigid transform.
import {T} from './three-context.mjs';
import {ncFrontBow,ncHeader,ncHeaderSeal,ncRailSlope,ncSideGlass} from './nc-roof-edge.mjs';
import {skin,strip} from './nc-cabin-parts.mjs';
import {carBox} from './car-mesh-kit.mjs';
import {rhtLanding,rhtShoulder} from '../../simulation/vehicle-dynamics/car-shapes/nc-deck.mjs';

function part(parent,name){
  const group=new T.Group();
  group.name=name;
  parent.add(group);
  return group;
}

function ramp(t,a,b){
  const f=Math.max(0,Math.min(1,(t-a)/(b-a)));
  return f*f*(3-2*f);
}

export function ncHardTop(cabin,glass,paint,roof){
  const group=part(cabin,'NC RHT');
  const front=part(group,'RHT front'),middle=part(group,'RHT middle');
  const rear=part(group,'RHT rear window'),deck=part(group,'RHT deck');
  const rubber=new T.MeshStandardMaterial({color:0x171c22,roughness:.76,side:T.DoubleSide});
  const pane=glass.clone();
  Object.assign(pane,{side:T.DoubleSide,transparent:true,opacity:.42,depthWrite:false});
  roof.side=T.DoubleSide;
  // Parallel transverse edges make each strip planar even where the
  // rail tapers. Intersect the shoulder and side slopes at the crease.
  // A level centre band keeps both the painted crown and the backlight
  // tangent across the centreline in the factory rear elevation.
  const half=125,slope=.042;
  const firstLip=[591,1161,-235],railSlope=ncRailSlope(firstLip);
  function section(z,h,w,x,y){
    const b=h-slope*(w-half);
    const k=z>=-585?railSlope:.92;
    const c=(x-k*(b-y+.32*w))/(1-k*.32);
    return [[0,h,z],[half,h,z],[w,b,z],[c,b-.32*(c-w),z],[x,y,z]];
  }
  // Keep the sail panel planar from the door seal to the deck.
  const quarter=(y,d)=>727-.47*(y-865)-.21*(d-645);
  const [start,turn,pillar]=ncHeader();
  const along=x=>[x,start[1]-16*x/506,start[2]-5*x/506];
  const rows=[
    [start,along(half),along(470),turn,pillar],
    section(firstLip[2],1251,470,firstLip[0],firstLip[1]),
    section(-420,1255,470,589,1165),
    section(-578,1250,470,599,1148),
    section(-585,1249,470,quarter(1156,585),1156),
    section(-645,1238,446,quarter(1145,645),1145),
    section(-700,1228,410,quarter(1130,700),1130)
  ];
  const bowFront=ncFrontBow(firstLip,(z,h,x,y)=>section(z,h,470,x,y),1243);
  const seam=ncHeaderSeal(rows[0],bowFront);
  const lip=rows.map(r=>r[4]);
  function panel(node,start,end){
    const crown=[],edge=[];
    if(start===0)crown.push(...strip(seam,bowFront));
    for(let i=start;i<end;i++){
      const [u,a,b,c,d]=i===0?bowFront:rows[i],[v,e,f,g,h]=rows[i+1];
      crown.push([u,a,e,v],[a,b,f,e],[b,c,g,f]);
      edge.push([c,d,h,g]);
    }
    skin(node,roof,crown);
    skin(node,roof,edge);
    const lower=row=>row.map(([x,y,z],i)=>[x,y-(i===4?0:16),z]);
    skin(node,rubber,[...strip(rows[start],lower(rows[start])),...strip(rows[end],lower(rows[end]))]);
  }
  panel(front,0,3);
  skin(front,rubber,strip(rows[0],seam)).name='RHT header seal';
  panel(middle,4,6);
  const opening=[...lip.slice(0,4),
    [quarter(1117,610),1117,-610],[quarter(1060,631),1060,-631],[727,865,-645]];
  skin(front,rubber,strip(rows[3],rows[4]));
  const window=ncSideGlass(opening);
  skin(front,rubber,strip(opening.slice(0,4),window.slice(0,4)));
  skin(middle,rubber,strip(opening.slice(3),window.slice(3)));
  const doors=skin(group,pane,[[[659.572,988.578,103],...window,[724.209,844.768,68]]]);
  doors.name='RHT door glass';
  const original=doors.geometry.attributes.position.array.slice();

  // Mazda Japan spec p.6. The lower corners wrap forward around the
  // hoops. Each seal, pane, pillar and deck shares its exact boundary.
  const [centre,a,b,c,d]=rows[6],[outer,side]=rhtShoulder;
  // Extend both planar strips to the short turn in the plan view.
  const run=b[2]-rows[5][2][2];
  const drop=(a[1]-rows[5][1][1])/run,taper=(b[0]-rows[5][2][0])/run;
  function crown(x,depth){
    const inset=depth+b[2];
    const y=a[1]-slope*Math.max(0,x-half)-inset*drop;
    return [x,y-(.32-slope)*Math.max(0,x-b[0]+inset*taper),-depth];
  }
  const edgeDepth=744;
  const edgeX=b[0]-(edgeDepth+b[2])*taper;
  const arc=crown(450,760),sill=[555,951,-980];
  // The two moving parts share a single plane in the latched pose.
  // Intersect it with the belt and window edge to avoid a diagonal ridge.
  const plane=new T.Plane().setFromCoplanarPoints(...[c,arc,sill].map(p=>new T.Vector3(...p)));
  function onPillar(x,y){
    const n=plane.normal;
    return [x,y,-(plane.constant+n.x*x+n.y*y)/n.z];
  }
  const cornerDepth=(plane.constant+plane.normal.x*quarter(951,0)+plane.normal.y*951)/
    (plane.normal.z+.21*plane.normal.x);
  const corner=[quarter(951,cornerDepth),951,-cornerDepth];
  const bend=onPillar(501,1112);
  const rim=[crown(half,718),crown(300,727),crown(edgeX,edgeDepth),arc,
    bend,sill,[425,968,-1062],[260,978,-1111],[0,983,-1130]];
  const inner=[[half,1206,-736],[298,1196,-745],[379,1188,-762],[436,1156,-779],
    [484,1105,bend[2]-13],[536,957,-977],[421,973,-1056],[258,983,-1105],[0,988,-1124]];
  const [back,shoulder,edge]=rim;
  const apex=crown(0,718),glassCentre=[0,1206,-736];
  skin(middle,roof,[
    [centre,a,back,apex],
    [lip[4],opening[3],opening[4],lip[5]],[lip[5],opening[4],opening[5],d],
    [d,opening[5],opening[6],outer],[d,outer,corner],
    [c,d,corner],[c,corner,arc],[b,c,arc,edge],[a,b,shoulder,back],[b,edge,shoulder]
  ]);
  skin(rear,roof,[[arc,corner,bend],[bend,corner,sill]]);
  skin(rear,rubber,strip([apex,...rim],[glassCentre,...inner]));
  const [u,v,w,x,y,z,l,m,n]=inner;
  // The glass bows behind the hoops before wrapping into the pillars.
  const mid=[[0,1105,-931],[285,1105,-919],[422,1105,-894],y];
  const glazing=[[mid[0],glassCentre,u,v,mid[1]],[v,w,mid[2],mid[1]],
    [w,x,y,mid[2]],...strip(mid,[n,m,l,z])];
  // Triangulate before mirroring so the pane bows equally on both sides.
  skin(rear,pane,glazing.flatMap(face=>face.slice(2).map((p,i)=>[face[0],face[i+1],p]))).name='RHT rear glass';
  const end=[0,951,-1430],ridge=[0,965,-1350],flank=[552,960,-1350];
  const seat=[outer,corner,...rim.slice(5)];
  skin(deck,paint,[[outer,side,corner],[corner,side,sill],[sill,side,flank],
    [side,rhtLanding,flank],[sill,flank,rim[6]],[rim[6],flank,rim[7]],
    [rim[7],flank,ridge,rim[8]],[ridge,flank,rhtLanding,end]]);
  const insert=part(group,'RHT well cover');
  const nose=[0,894,-888],tip=[560,894,-888];
  const cover=[[tip,outer,corner],[tip,corner,sill],[tip,sill,rim[6]],
    [tip,rim[6],rim[7]],[nose,tip,rim[7],rim[8]]];
  skin(insert,paint,cover);
  // Close the sightline into the well below the rear glass. Retract
  // the dark lining as the tonneau rises.
  const lining=skin(group,rubber,cover);
  // A fixed return joins the painted belt to the shelf behind the hoops.
  const inside=[643,894,-888],anchor=[654,875,-785];
  skin(cabin,rubber,[[opening[6],anchor,outer],[anchor,inside,outer]]);
  for(const line of [seat,[outer,side,rhtLanding,end]]){
    skin(deck,rubber,strip(line,line.map(([x,y,z])=>[x,y-15,z])));
  }
  // The wheelhouse backs close the sides of the deeper RHT well.
  for(const sign of [-1,1])carBox(cabin,rubber,.012,.42,.61,sign*.638,.594,-1.17);
  const links=[];
  for(const side of [-1,1])for(const depth of [.925,1.038]){
    const arm=carBox(group,rubber,.023,.022,1,side*.616,0,0);
    links.push({arm,depth});
  }

  // Short paired arms connect the panel carriers. Solve the elbow in
  // the side plane, keeping both links rigid throughout the stroke.
  function joint(node,y,d){
    const point=new T.Vector3();
    return ()=>point.set(0,y,-d).applyQuaternion(node.quaternion).add(node.position);
  }
  function linkage(x,start,finish,length,bend){
    const arms=[-1,1].map(side=>[0,1].map(i=>{
      const bar=carBox(group,rubber,.013,.019,length,side*(x+i*.009),0,0);
      bar.name='RHT linkage';
      return bar;
    }));
    const elbow=new T.Vector3();
    function segment(i,a,b){
      for(const pair of arms){
        const bar=pair[i];
        bar.position.y=(a.y+b.y)/2;
        bar.position.z=(a.z+b.z)/2;
        bar.rotation.x=Math.atan2(a.y-b.y,b.z-a.z);
        bar.visible=front.visible&&front.position.lengthSq()>0;
      }
    }
    return ()=>{
      const a=start(),b=finish(),dy=b.y-a.y,dz=b.z-a.z;
      const k=bend*Math.sqrt(Math.max(0,length**2/(dy*dy+dz*dz)-.25));
      elbow.set(0,a.y+dy*.5+dz*k,a.z+dz*.5-dy*k);
      segment(0,a,elbow);
      segment(1,elbow,b);
    };
  }
  const pivot=new T.Vector3(0,.738,-1.022);
  const mount=joint(middle,1.108,.734);
  const hinges=[
    linkage(.544,joint(front,1.162,.574),mount,.216,1),
    linkage(.533,mount,joint(rear,.928,1.085),.303,1),
    linkage(.521,()=>pivot,joint(middle,1.046,.736),.236,-1)
  ];

  // Opening time is specified. Intermediate centres and angles are
  // estimated in side elevation, interpolated once per rigid assembly.
  function track(node,d,h,keys){
    const curve=new T.CatmullRomCurve3([[d,h,0],...keys].map(p=>new T.Vector3(...p)),false,'catmullrom');
    const pose=new T.Vector3(),anchor=new T.Vector3();
    return t=>{
      curve.getPoint(t,pose);
      node.rotation.x=pose.z*Math.PI/180;
      anchor.set(0,h/1000,-d/1000).applyQuaternion(node.quaternion);
      node.position.set(0,pose.y/1000,-pose.x/1000).sub(anchor);
    };
  }
  const moveFront=track(front,578,1250,[[723,1410,-14],[1000,1385,-17],[1408,1195,-10],[1424,881,0]]);
  const moveMiddle=track(middle,585,1249,[[835,1280,-23],[1135,1110,-56],[1380,855,-90],[1400,655,-116]]);
  const moveRear=track(rear,1130,983,[[1450,1110,7],[1480,1130,19],[1400,1015,29],[1370,815,33]]);
  function pose(seconds){
    const lift=ramp(seconds,0,3)-ramp(seconds,9,12);
    const fold=ramp(seconds,3,9);
    const down=ramp(seconds,0,1)*.25+ramp(seconds,1,3)*.75;
    // Parallel links start folded forward and finish nearly upright.
    const angle=1.461*(1-lift)+.137*lift;
    const rise=.563*(Math.cos(angle)-Math.cos(1.461));
    const shift=.563*(Math.sin(1.461)-Math.sin(angle));
    deck.position.set(0,rise,-shift);
    // The painted infill rises out of the well behind the hoops.
    lining.visible=fold===0;
    lining.position.y=-.18*lift;
    insert.visible=fold>.998;
    insert.position.y=-.012*(1-ramp(fold,.995,1));
    for(const {arm,depth} of links){
      const dy=.563*Math.cos(angle),dz=-.563*Math.sin(angle);
      arm.visible=lift>0;
      arm.position.set(arm.position.x,.888+rise-dy/2,-depth-shift+dz/2);
      arm.scale.z=Math.hypot(dy,dz);
      arm.rotation.x=Math.atan2(dy,dz);
    }
    front.visible=middle.visible=rear.visible=fold<1;
    moveFront(fold);
    moveMiddle(fold);
    moveRear(fold);
    for(const update of hinges)update();
    doors.visible=down<1;
    const pos=doors.geometry.attributes.position;
    for(let i=0;i<pos.count;i++){
      const x=original[3*i],y=original[3*i+1];
      const drop=Math.min(.34*down,Math.max(0,y-.846+.03*original[3*i+2]));
      pos.setY(i,y-drop);
      pos.setX(i,x+Math.sign(x)*.44*drop);
    }
    pos.needsUpdate=true;
    doors.geometry.computeBoundingSphere();
    if(doors.geometry.boundingBox)doors.geometry.computeBoundingBox();
  }
  let closed=true,elapsed=0,active=false,done;
  function finish(){
    active=false;
    closed=!closed;
    pose(closed?0:12);
    const callback=done;
    done=undefined;
    callback?.(closed);
  }
  pose(0);
  return {
    group,deck,insert,
    get closed(){return closed},
    get moving(){return active},
    toggle(callback){
      if(active)return;
      done=callback;
      elapsed=0;
      active=true;
      return !closed;
    },
    update(dt){
      if(!active)return;
      elapsed+=dt;
      if(elapsed>=12-1e-9)return finish();
      pose(closed?elapsed:12-elapsed);
    },
    settle(){
      if(!active)return;
      done=undefined;
      finish();
    }
  };
}
