// ========== 车身模块：driver ==========
// 驾驶员人形：共享驾驶员 rig（自行车/摩托/汽车），随触点摆姿。
import {T} from "./three-context.mjs";
import {lerp,clamp} from "../../simulation/math.mjs";
import {vehicleParts} from "./car-mesh-kit.mjs";
import {motorcycleControls} from "./car-moto.mjs";

// Shared driver rig. Build the same jacket, helmet, limbs and gloves in
// bind pose for every open car, motorcycle and bicycle. Each vehicle supplies
// its own seat, grip and pedal positions. Only live riders deform the mesh.
export function buildDriver(parent,shape,spec,trim,cycle=null){
  const bindings=new Map(),vertices=new Map(),sections=[];
  function bindTriangle(mat,a,b,c){
    if(!vertices.has(mat))vertices.set(mat,[]);
    const row=vertices.get(mat);
    for(const point of [a,b,c])row.push(bindings.get(point));
  }
  const group=new T.Group(),{loft,beam,finish}=vehicleParts(group,spec.bike?bindTriangle:null);
  group.userData.driver=true;
  group.name='Driver';
  const helmet=new T.MeshStandardMaterial({color:0xf6f4ee,roughness:.36,metalness:.20});
  const suit=new T.MeshStandardMaterial({color:0x21447d,roughness:.74});
  const visor=new T.MeshStandardMaterial({color:0x172c3f,roughness:.19,metalness:.52,envMapIntensity:1.45});
  const black=new T.MeshStandardMaterial({color:0x121923,roughness:.78});
  const white=new T.MeshStandardMaterial({color:0xe6e9ec,roughness:.68});
  const b=spec.bike,controls=b&&!cycle?motorcycleControls(spec):null;
  const mini=controls?.mini,tuck=controls?.sport,upright=mini||controls?.adv;
  const v=(x,y,z)=>new T.Vector3(x,y,z);
  const x=b?0:-.30,y=cycle?b.seat+.045:b?b.seat:shape.seatHeight??.44;
  const z=cycle?-.285:b?(mini?-.212:-.17):shape.seat;
  const sy=y+(cycle?.334:tuck?.373:upright?.535:b?.477:.472);
  // Seat front at 0.9 m and its rearward slope, in local shell coordinates.
  // ND/E46 and NC use different moulded seats. Other cars share the lofted seat.
  const [recess,slope]=shape?.mesh?.seat?[.215,.27]:shape?.softTop||shape?.rht?[.144,.23]:[.168,.22];
  const backAt=h=>z-recess-(h-.9)*slope;
  const sz=b?z+(cycle?.359:tuck?.342:upright?.065:.18):backAt(sy+.012)+.126;
  const hy=sy+(cycle?.167:tuck?.161:.181),hz=sz+(cycle?.098:tuck?.148:b?.072:.016);
  const {barY,barZ,grip}=controls||{barY:y+.355,barZ:z+.37,grip:.137};
  const hips=v(x,y,z),shoulders=v(x,sy,sz),head=v(x,hy,hz);
  const joints={hips,shoulders,head,limbs:[]};
  // Analytical two-link bend, using the elbow or knee as a pole vector.
  function bend(out,a,b,length,pole){
    const axis=b.clone().sub(a);
    const h=Math.sqrt(Math.max(0,length*length-axis.lengthSq()*.25));
    axis.normalize();
    pole.addScaledVector(axis,-pole.dot(axis)).normalize();
    return out.lerpVectors(a,b,.5).addScaledVector(pole,h);
  }
  for(const s of [-1,1]){
    const hip=v(x+s*(b?.098:.12),y+.06,z-(b?.039:0));
    const shoulder=v(x+s*.163,sy+.012,sz);
    const elbow=v(x+s*(b?tuck?.249:.272:.205),sy-(tuck?.204:b?.231:.219),sz+(tuck?.023:b?.084:.141));
    const knee=v(x+s*(b?.199:.1),b?y-(mini?.133:tuck?.171:.197):y+.1,b?mini?.05:tuck?.147:.123:z+.30);
    const foot=b&&!cycle?v(s*(tuck?.221:.199),controls.pegY+.066,controls.pegZ):v(x+s*.10,y-.16,z+.50);
    const hand=v(x+s*grip,barY,barZ);
    joints.limbs.push({s,shoulder,elbow,hand,hip,knee,foot,thigh:hip.clone().lerp(knee,.38),shin:foot.clone().lerp(knee,.49)});
  }
  function pose(car,plant=0,groundY=0,lateral=0,longitudinal=0,stride=0){
    const side=lateral*(cycle?.103:.158),reach=longitudinal*(cycle?.048:.085);
    const squat=cycle?clamp((cycle.wheels[0].pivot.position.y+cycle.wheels[1].pivot.position.y-2*spec.wheelR)*.4,0,.075):0;
    const bob=cycle ? .012*Math.sin(2*(car.crank||0))-squat:0;
    hips.set(x+side*.38,y+bob,z+reach);
    shoulders.set(x+side,sy+bob-reach,sz+reach);
    head.set(x+side,hy+bob-reach,hz+reach);
    if(plant&&!cycle){
      const sway=.022*plant*Math.sin(2*Math.PI*stride);
      hips.x+=sway;
      shoulders.x+=sway*.7;
      head.x+=sway*.5;
    }
    if(plant&&cycle){
      // Slip forward off the saddle before lowering the left shoe.
      const drop=clamp(y+bob-groundY-.85,.08,.31)*plant;
      hips.x+=.056*plant;hips.z+=.26*plant;hips.y-=drop;
      for(const p of [shoulders,head]){
        p.x+=.04*plant;p.z+=.093*plant;p.y-=drop*.56;
      }
    }
    for(const limb of joints.limbs){
      const {s,shoulder,elbow,hand,hip,knee,foot}=limb;
      shoulder.copy(shoulders).add(v(s*.163,.012,0));
      hip.copy(hips).add(v(s*.098,.06,-.039));
      if(cycle){
        const points=cycle.contact(s);
        hand.copy(points.hand);foot.copy(points.foot);
        if(s===1&&plant){
          // Clear the pedal on the way down and on the return stroke.
          foot.lerp(v(.308,groundY+.06,-.08),plant);
          foot.x+=.08*Math.sin(Math.PI*plant);
        }
        bend(knee,hip,foot,.449,v(s*.14,0,1));
        bend(elbow,shoulder,hand,.323,v(s*.34,-.45,-1));
      }else{
        elbow.x=x+s*(tuck?.249:.272)+side*.63;
        elbow.y=shoulder.y-(tuck?.216:.243)+reach*.45;
        elbow.z=shoulder.z+(tuck?.023:.084)-reach*.6;
        knee.set(x+s*.199+side*.38+(s*lateral>0?side*.28:0),y-(mini?.133:tuck?.171:.197),mini?.05:tuck?.147:.123);
        foot.set(s*(tuck?.221:.199),controls.pegY+.066,controls.pegZ);
        if(plant){
          // Stance moves forward relative to the reversing frame. Lift and
          // swing back only after the opposite boot has touched down.
          const phase=(stride+(s>0?.5:0))%1;
          const swing=clamp((phase-.55)/.45,0,1);
          const progress=phase<.55?phase/.55:1-swing*swing*(3-2*swing);
          const fx=s*.322,fz=z-.22+.44*progress;
          const floor=typeof groundY==='function'?groundY(fx,fz):groundY;
          foot.lerp(v(fx,floor+.06+.092*Math.sin(Math.PI*swing)**2,fz),plant);
          foot.x+=s*.065*Math.sin(Math.PI*plant);
          const bent=bend(v(),hip,foot,.464,v(s*.42,0,1));
          knee.lerp(bent,plant);
        }
      }
      limb.thigh.lerpVectors(hip,knee,.38);
      limb.shin.lerpVectors(foot,knee,.49);
    }
  }
  if(b)pose({});

  // Bind the corners of every loft section to the joint which owns it.
  // Shared corners are copied verbatim across triangle boundaries.
  function bind(ring,joint){
    if(b)for(const point of ring)bindings.set(point,joint);
    return ring;
  }
  const section=(cy,cz,w,back,front,joint=shoulders)=>bind([
    [-.68*w,front],[.68*w,front],[w,front*.52],[w,-back*.58],
    [.70*w,-back],[-.70*w,-back],[-w,-back*.58],[-w,front*.52]
  ].map(([dx,dz])=>[x+dx,cy,cz+dz]),joint);
  const waist=z+(sz-z)*.28;
  const jacket=b?section(sy-.053,sz-.018,.191,tuck?.174:.137,.116)
    :section(sy-.053,backAt(sy-.053)+.126,.191,.126,.116);
  const shoulder=section(sy+.012,sz,.198,tuck?.153:.126,.10);
  loft(i=>[suit,black,suit,white,suit][i],[
    section(y-.014,z,.145,.123,.113,hips),
    section(y+.105,b?waist-.026:backAt(y+.105)+.115,.151,b?.142:.115,.111,hips),
    section(y+.143,b?waist:backAt(y+.143)+.115,.14,b?.136:.115,.115,hips),jacket,shoulder,
    section(sy+(b?.056:.041),sz+(b?.026:.008),.099,.099,.067)
  ]);
  loft(black,[section(sy+.025,sz+(b?.027:.008),.098,.096,.086),
    section(hy-.052,hz-(b?.025:.008),.081,.077,.071,head)]);

  // Six-sided cuffs share joint centres, including the inside of each bend.
  function limb(mat,rows,leg=false){
    const points=rows.map(([p,,,joint=p])=>({p,joint,offset:p.clone().sub(joint)}));
    loft(mat,rows.map(([p,w,d=w,joint=p],i)=>{
      const a=points[Math.max(0,i-1)],end=points[Math.min(i+1,rows.length-1)];
      const edge=()=>end.joint.clone().add(end.offset).sub(a.joint).sub(a.offset);
      const axis=edge();
      const k=d/Math.max(.001,Math.hypot(axis.y,axis.z));
      const ring=[[-1,-.54],[0,-1],[1,-.54],[1,.54],[0,1],[-1,.54]]
        .map(([u,v])=>[p.x+u*w,p.y+v*k*axis.z,p.z-v*k*axis.y]);
      if(cycle||leg){
        // Rotate the whole cross section with the bend, keeping the
        // knee and boot round when the near pedal reaches top dead centre.
        const corners=ring.map(xyz=>{
          const corner=new T.Vector3(...xyz);
          bindings.set(xyz,corner);
          return {corner,local:corner.clone().sub(joint)};
        });
        sections.push({corners,joint,edge,axis:axis.normalize(),turn:new T.Quaternion()});
        return ring;
      }
      return bind(ring,joint);
    }));
  }
  for(const {s,shoulder,elbow,hand,hip,knee,foot,thigh,shin} of joints.limbs){
    limb(suit,[
      [shoulder,.051,.063],
      [v(x+s*.19,sy-.047,sz+.008),.069,.082,shoulder],
      [elbow,.063,.086],
      [v(hand.x,hand.y+.004,hand.z-.042),.043,.045,hand]
    ]);
    limb(black,[[v(hand.x,hand.y,hand.z-.087),.051,.054,hand],
      [v(hand.x,hand.y+.006,hand.z+.014),.048,.055,hand],
      [v(hand.x,hand.y-.012,hand.z+.049),.043,.033,hand]]);
    if(b){
      limb(suit,[[hip,.083,.094],
        [thigh,.082,.095],
        [knee,.076,.092],[foot,.051,.052]],true);
      limb(black,[[shin,.069,.078],[foot,.061,.068]],true);
      loft(black,[[foot.y-.06,.079,.148,.059],[foot.y+.014,.071,.147,.062],
        [foot.y+.059,.043,.044,.055]].map(([cy,rear,front,w])=>bind([
          [foot.x-w,cy,foot.z+front],[foot.x+w,cy,foot.z+front],
          [foot.x+w,cy,foot.z-rear],[foot.x-w,cy,foot.z-rear]
        ],foot)));
    }else{
      limb(suit,[[hip,.08],[knee,.067]]);
    }
  }
  if(!b){
    // Low-sided steering rim, with the grip centres on the gloves.
    const point=(i,r,d)=>{
      const a=Math.PI*i/6;
      return [x+r*Math.cos(a),barY+r*Math.sin(a),barZ+d];
    };
    const rim=Array.from({length:13},(_,i)=>[
      point(i,.122,-.015),point(i,.122,.015),point(i,.152,.015),point(i,.152,-.015)
    ]);
    loft(black,rim,false);
    beam(trim,[x-.134,barY,barZ],[x+.134,barY,barZ],.016);
    beam(trim,[x,barY,barZ],[x,barY-.061,shape.cockpit[1]],.04);
  }

  if(cycle){
    // Fox Proframe silhouette study. Estimated millimetres from the shared
    // head joint. See reference/makara-peak/bike/README.md.
    const lens=new T.MeshStandardMaterial({color:0x38bede,metalness:.16,roughness:.23,emissive:0x06364d});
    const strap=new T.MeshStandardMaterial({color:0xc24a20,roughness:.68});
    const ring=pts=>bind(pts.map(([a,b,c])=>[x+a*.001,hy+b*.001,hz+c*.001]),head);
    // Horizontal sections taper toward the nape and curve over the crown.
    function sectionAt(y,w,r,f){
      return ring([[0,y,f],[.59*w,y,.84*f],[.91*w,y,.47*f],[w,y,-.12*r],
        [.86*w,y,-.61*r],[.52*w,y,-.9*r],[0,y,-r],[-.52*w,y,-.9*r],
        [-.86*w,y,-.61*r],[-w,y,-.12*r],[-.91*w,y,.47*f],[-.59*w,y,.84*f]]);
    }
    loft((i,j)=>i===0||i<3&&(j<2||j>9)?black:helmet,[
      [-101,74,88,58],[-82,94,118,74],[-42,108,139,94],
      [37,113,144,116],[73,104,132,111],[106,80,106,86],
      [124,49,73,47],[130,23,43,17]
    ].map(row=>sectionAt(...row)));
    // A wraparound ribbon follows the rear shell only. The forward ends
    // tuck underneath the goggle outriggers.
    function ribbon(y,d){
      return ring([[101+d,y,84],[116+d,y,26],[115+d,y,-22],[98+d,y,-89],
        [60+d,y,-132],[0,y,-147-d],[-60-d,y,-132],[-98-d,y,-89],
        [-115-d,y,-22],[-116-d,y,26],[-101-d,y,84]]);
    }
    loft(black,[ribbon(-16,0),ribbon(16,0)],false);
    loft(strap,[ribbon(-6,1),ribbon(6,1)],false);
    // One curved lens. Its nose notch is shared with the frame.
    const optics=(y,w,z,rise)=>ring([[-w,y,z-48],[-.72*w,y,z-18],[-.37*w,y,z-4],
      [-17,y,z],[0,y+rise,z],[17,y,z],[.37*w,y,z-4],[.72*w,y,z-18],[w,y,z-48],
      [w-5,y,z-62],[0,y,z-50],[-w+5,y,z-62]]);
    loft(black,[optics(-43,92,133,17),optics(-22,106,139,0),
      optics(23,106,136,0),optics(34,92,129,0)]);
    loft(lens,[optics(-35,87,138,16),optics(-17,98,144,0),
      optics(19,98,141,0),optics(27,87,136,0)]);
    // Transverse stations, from back to front, arch over the eye port.
    const peak=(z,w,y,d)=>ring([[-w,y-d,z],[-w+3,y-d-6,z],[-w*.52,y-6,z],
      [w*.52,y-6,z],[w-3,y-d-6,z],[w,y-d,z],[w*.52,y,z],[-w*.52,y,z]]);
    loft((i,j)=>j<5?black:helmet,[peak(34,110,78,43),peak(102,112,83,24),
      peak(164,103,88,16),peak(199,79,92,9)]);
    // Two rails leave open space through the sides of the chin bar.
    for(const s of [-1,1]){
      const rail=(mat,rows)=>loft(mat,rows.map(([z,c,y,w,h])=>{
        const a=c*s;
        return ring([[a-w,y-h,z],[a+w,y-h,z],[a+w,y+h,z],[a-w,y+h,z]]);
      }));
      rail(helmet,[[-42,94,-42,10,25],[18,98,-65,10,32],[62,91,-87,10,22],
        [115,73,-112,9,12],[165,39,-121,11,11],[181,17,-115,17,10]]);
      rail(helmet,[[18,103,-49,9,16],[59,95,-60,9,9],[116,76,-79,8,7],
        [156,51,-82,10,9],[180,28,-79,10,11]]);
      rail(helmet,[[133,64,-101,8,12],[161,47,-101,11,21],[175,32,-97,8,23]]);
      rail(black,[[12,103,47,9,10],[40,105,53,8,10],[95,97,68,6,6]]);
      // Swept temple and rear exhaust slots.
      rail(black,[[-86,93,48,3,3],[-53,108,59,4,8],[-10,105,78,3,2]]);
      rail(black,[[-135,41,46,8,4],[-112,51,84,12,5],[-72,51,113,6,3]]);
    }
    const chin=(y,w,z)=>ring([[-w,y,z-14],[-w*.51,y,z-3],[0,y,z],
      [w*.51,y,z-3],[w,y,z-14],[w-6,y,z-26],[0,y,z-19],[-w+6,y,z-26]]);
    loft(black,[chin(-121,34,184),chin(-98,42,191),chin(-76,37,184)]);
    loft(helmet,[chin(-83,43,189),chin(-71,37,185)]);
    loft(helmet,[chin(-130,31,180),chin(-119,40,188)]);
  }else{
    // Continuous visor across the front three facets with a sloped chin guard.
    const chin=section(hy-.121,hz,.099,.107,.127);
    const jaw=section(hy-.053,hz,.124,.143,.170);
    const brow=section(hy+.052,hz-.003,.129,.148,.151);
    const crown=section(hy+.124,hz-.012,.094,.105,.098);
    for(const j of [2,7]){
      jaw[j][2]=hz+.009;brow[j][2]=hz-.015;
      jaw[j][1]+=.02;
      chin[j][2]=hz+.024;crown[j][2]=hz-.009;
    }
    loft((i,j)=>i===1&&(j===0||j===1||j===7)?visor:helmet,[chin,jaw,brow,crown].map(r=>bind(r,head)));
  }

  finish();
  parent.add(group);

  // Retain local offsets, independent of the positions at the previous
  // frame. This also keeps colour changes separate from deformation.
  const batches=[];
  if(b)for(const mesh of group.children){
    const geo=mesh.geometry,p=geo.attributes.position,owner=vertices.get(mesh.material);
    const local=p.array.slice();
    for(let i=0;i<p.count;i++){
      const joint=owner[i];
      local[i*3]-=joint.x;local[i*3+1]-=joint.y;local[i*3+2]-=joint.z;
    }
    p.setUsage(T.DynamicDrawUsage);
    geo.computeBoundingSphere();geo.boundingSphere.radius+=.55;
    batches.push({geo,p,local,owner});
  }
  let prevX=0,prevY=0,prevPlant=0;
  function update(car,plant=0,groundY=0,stride=0){
    // Use the simulated shift, including rider aid and the delay of the torso.
    const x=(!cycle?car.rb?.bodyX:null)??car.riderLean?.x??0;
    const y=(!cycle?car.rb?.bodyY:null)??car.riderLean?.y??0;
    if(!cycle&&!plant&&!prevPlant&&x===prevX&&y===prevY)return;
    prevX=x;prevY=y;
    prevPlant=plant;
    pose(car,plant,groundY,x,y,stride);
    for(const {corners,joint,edge,axis,turn} of sections){
      turn.setFromUnitVectors(axis,edge().normalize());
      for(const {corner,local} of corners)corner.copy(local).applyQuaternion(turn).add(joint);
    }
    for(const {geo,p,local,owner} of batches){
      for(let i=0;i<p.count;i++){
        const joint=owner[i];
        p.setXYZ(i,joint.x+local[i*3],joint.y+local[i*3+1],joint.z+local[i*3+2]);
      }
      p.needsUpdate=true;
      geo.computeVertexNormals();
    }
  }
  return {group,helmet,suit,joints,update:b?update:null};
}
