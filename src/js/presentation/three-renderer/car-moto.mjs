import {factoryWheel} from "../../simulation/vehicle-dynamics/wheel-fitment.mjs";
// ========== 车身模块：moto ==========
// 摩托车体：前叉/摇臂/整车装配与骑手操舵控制插值。
import {T} from "./three-context.mjs";
import {lerp} from "../../simulation/math.mjs";
import {vehicleParts} from "./car-mesh-kit.mjs";

// Bike wheel space: X is the axle, +Y up, +Z forward. The rotor runs
// outside the spokes. Only the carrier and caliper stay with the suspension.
export function motorcycleControls(spec){
  const {id,bike}=spec,mini=id==='monkey125',adv=id==='vstrom650';
  const sport=bike.sport;
  const barY=mini?.969:adv?1.115:(bike.barY??1.005);
  const barZ=mini?.244:adv?.29:.39;
  return {mini,adv,sport,barY,barZ,grip:bike.width/2-.073,
    stemZ:barZ+(mini?.093:adv?.062:.051),armY:mini?.316:.402,armZ:-.098,
    pegY:mini?.267:.309,pegZ:mini?-.078:sport?-.211:-.152};
}

// Shared driver rig. Build the same jacket, helmet, limbs and gloves in
// bind pose for every open car, motorcycle and bicycle. Each vehicle supplies
// Fork, mudguard and front caliper steer and compress together.
export function motorcycleFork(wheel,spec,paint){
  const fork=new T.Group(),{loft,beam,finish}=vehicleParts(fork);
  const alloy=new T.MeshStandardMaterial({color:0x9da7b2,metalness:.42,roughness:.46});
  const gold=['mt03','monkey125','gsxr750','r1','zx820rr'].includes(spec.id)?
    new T.MeshStandardMaterial({color:0xbf9045,metalness:.37,roughness:.46}):alloy;
  const {radius,z}=wheel,{barY,stemZ}=motorcycleControls(spec);
  for(const x of [-.099,.099]){
    const base=[x,0,0],top=[x,barY-.052-radius,stemZ-z];
    const joint=top.map((v,i)=>lerp(base[i],v,.38));
    beam(alloy,base,joint,.036,.031);
    beam(gold,joint,top,.027,.031);
  }
  // One bevelled guard follows the tyre, leaving the wheel free to spin.
  const r=radius+.042;
  loft(paint,[-.81,-.41,0,.39,.67].map(t=>{
    const section=[[-.077,-.025],[.077,-.025],[.077,-.012],[.051,0],[-.051,0],[-.077,-.012]];
    return section.map(([x,d])=>[x,(r+d)*Math.cos(t),(r+d)*Math.sin(t)]);
  }));
  finish();
  fork.add(wheel.brake);
  wheel.pivot.add(fork);
  wheel.fork=fork;
}

// Relative to the moving axle the arm points back to its frame pivot.
// Relative to the moving axle the arm points back to its frame pivot.
// The caliper follows the arm angle independently of the wheel's spin.
export function motorcycleSwingarm(wheel,spec,trim){
  const arm=new T.Group(),{beam,finish}=vehicleParts(arm);
  const {armY,armZ}=motorcycleControls(spec),dz=armZ-wheel.z;
  const dy=armY-wheel.radius,rest=Math.atan2(dy,dz);
  for(const x of [-.114,.114])beam(trim,[x,0,0],[x,dy,dz],.029,.052);
  finish();
  arm.add(wheel.brake);
  wheel.pivot.add(arm);
  wheel.swingarm=arm;
  wheel.updateSwingarm=()=>{
    arm.rotation.x=rest-Math.atan2(armY-wheel.pivot.position.y,dz);
  };
}
export function buildMotorcycle(parent,shape,spec,paint,accent,glass,trim,head,tail){
  const {bike:b,id}=spec,classic=id==='mc22',street=id==='mt03';
  const {mini,sport,adv,barY,barZ,grip,stemZ,pegY,pegZ}=motorcycleControls(spec);
  const {seat:h,width,height}=b,axle=b.base/2,rear=shape.body[0][0];
  const {panel,loft,beam,shell,finish}=vehicleParts(parent);
  const alloy=new T.MeshStandardMaterial({color:0xa5adb4,metalness:.38,roughness:.51});
  const dark=new T.MeshStandardMaterial({color:0x121820,roughness:.84});

  // The top of the saddle at the rider's hips is the specified seat height.
  const crossplane=id==='r1',twin=id==='cf450sr',triple=id==='zx820rr';
  const modern=crossplane||twin||triple;
  const end=mini?-.65:rear+(adv?.139:crossplane?.282:twin?.242:triple?.262:sport?.224:.192);
  const rise=mini?-.048:adv?.055:crossplane?.167:twin?.124:triple?.158:sport?.138:.094;
  if(mini){
    shell(paint,[[-.068,.116,.629,.741],[.065,.165,.604,.859],[.228,.16,.653,.878],[.318,.093,.717,.808]]);
    shell(dark,[[end,.13,h-.149,h-.033],[-.53,.167,h-.134,h],[-.115,.17,h-.121,h],[.012,.107,h-.094,h-.026]]);
  }else{
    shell(paint,[[end,.098,h+rise-.075,h+rise],[-.51,.157,h+rise-.134,h+rise-.012],
      [-.229,.135,h-.162,h-.044],[.115,.128,h-.209,h-.032]]);
    shell(dark,[[-.562,.121,h+rise-.031,h+rise+.004],[-.429,.157,h-.058,h+rise],
      [-.204,.144,h-.062,h],[-.135,.143,h-.076,h],[.071,.102,h-.07,h+.038]]);
    shell(paint,[[-.063,.113,h-.175,h+.025],[.097,sport?.158:.171,h-.198,h+.165],
      [.267,sport?.165:.188,h-.168,h+.19],[.393,.116,h-.059,h+.1]]);
  }
  // Flush rear lens, short plate carrier and a flat registration panel.
  const stopY=h+rise-(mini?.078:.036);
  shell(tail,[[end-.011,.085,stopY-.027,stopY+.022],[end+.03,.096,stopY-.025,stopY+.025]]);
  const plateY=stopY-(mini?.176:.148);
  beam(trim,[0,stopY-.036,end+.075],[0,plateY+.013,rear+.032],.021);
  loft(alloy,[0,.019].map(d=>[
    [-.092,plateY-.057,rear+d],[.092,plateY-.057,rear+d],
    [.092,plateY+.057,rear+.025+d],[-.092,plateY+.057,rear+.025+d]
  ]));

  beam(trim,[-.113,barY-.058,stemZ],[.113,barY-.058,stemZ],.029);
  for(const s of [-1,1]){
    const inner=s*(grip-.052);
    beam(trim,[0,barY-.058,stemZ],[inner,barY,barZ],.017);
    beam(dark,[inner,barY,barZ],[s*width/2,barY,barZ],.024);
    const mirrorY=adv?1.231:height-.035,mx=s*(width/2-.068),mz=barZ+.099;
    beam(trim,[inner,barY,barZ],[mx,mirrorY,mz],.01);
    shell(glass,[[mz-.022,.068,mirrorY-.034,mirrorY+.035],[mz+.021,.055,mirrorY-.022,mirrorY+.023]],mx);
    beam(alloy,[s*.105,pegY,pegZ],[s*.235,pegY,pegZ],.013);
  }
  // A closed profile across the bike and flat inlays on its side faces.
  function profile(mat,w,outline){
    loft(mat,[-w,w].map(x=>outline.map(([z,y])=>[x,y,z])));
  }
  function inlay(mat,w,outline){
    for(const s of [-1,1]){
      const points=outline.map(([z,y])=>[s*w,y,z]);
      panel(mat,s<0?points.reverse():points);
    }
  }
  if(modern){
    // Three silhouettes, each built around the same steering head and rider.
    // The CP4 carries a short belly pan. The twin has a deep fairing and low exhaust.
    if(crossplane){
      profile(paint,.184,[[-.226,.216],[-.109,.674],[.233,.896],[.483,.836],
        [.288,.256],[.156,b.clearance],[-.147,b.clearance]]);
      inlay(trim,.186,[[-.107,.627],[.192,.836],[.401,.79],[.133,.632]]);
      inlay(accent,.187,[[.023,.548],[.353,.701],[.29,.475],[.222,.416]]);
      inlay(dark,.189,[[.105,.546],[.328,.666],[.217,.484]]);
      inlay(trim,.186,[[-.19,.222],[.312,.366],[.233,.219],[.103,.153],[-.127,.152]]);
    }else if(twin){
      profile(paint,.165,[[-.261,.199],[-.123,.623],[.262,.838],[.469,.80],
        [.273,.231],[.086,b.clearance],[-.176,b.clearance]]);
      inlay(accent,.167,[[-.244,.231],[-.217,.328],[.394,.612],[.331,.429],[.13,.254]]);
      inlay(dark,.17,[[-.147,.459],[.196,.726],[.352,.756],[.172,.533]]);
      inlay(trim,.167,[[-.229,.198],[.286,.286],[.074,.155],[-.17,.155]]);
    }else{
      profile(paint,.181,[[-.238,.195],[-.105,.671],[.193,.883],[.462,.809],
        [.303,.269],[.114,b.clearance],[-.156,b.clearance]]);
      inlay(dark,.184,[[-.164,.424],[-.11,.653],[.197,.846],[.306,.826]]);
      inlay(accent,.185,[[-.222,.241],[.346,.47],[.292,.279],[.124,.167],[-.14,.165]]);
      for(let i=0;i<3;i++){
        const z=.031+i*.081;
        inlay(trim,.186,[[z,.381+i*.025],[z+.09,.574+i*.032],[z+.143,.598+i*.032],[z+.044,.405+i*.021]]);
      }
    }
  }else if(sport){
    // One continuous lower fairing, with a rising colour break and a vent.
    profile(paint,.176,[[-.252,.197],[-.139,h-.143],[.233,h+.024],
      [.46,.823],[.305,.268],[.092,b.clearance],[-.147,b.clearance]]);
    inlay(accent,.178,[[-.186,.398],[-.146,.528],[.374,.687],[.348,.56]]);
    inlay(trim,.18,[[.096,.471],[.15,.536],[.347,.594],[.287,.495]]);
    if(classic){
      const blue=new T.MeshStandardMaterial({color:0x1a397f,roughness:.53});
      inlay(blue,.178,[[-.226,.217],[-.199,.302],[.329,.443],[.31,.361]]);
    }
  }else if(mini){
    // Small horizontal single, twin rear springs, high silencer and side cover.
    const backR=factoryWheel(spec,1).radius;
    profile(trim,.116,[[-.214,.228],[-.152,.425],[.076,.425],[.217,.37],[.217,.277],[-.055,.197]]);
    profile(paint,.14,[[-.412,.57],[-.397,.67],[-.03,.672],[-.053,.468],[-.308,.479]]);
    beam(trim,[0,.387,-.025],[0,.795,.319],.055);
    beam(alloy,[-.15,.313,-.057],[.15,.313,-.057],.084,.084,8);
    for(const s of [-1,1]){
      beam(accent,[s*.13,backR,-axle],[s*.13,.648,-.414],.034);
      beam(alloy,[s*.13,.40,-.509],[s*.13,.603,-.433],.039);
    }
    beam(trim,[.101,.305,.094],[.168,.458,-.185],.027);
    shell(alloy,[[-.62,.058,.513,.632],[-.415,.061,.441,.577],[-.179,.046,.413,.5]],.176);
  }else{
    // Exposed twin, flat crankcase cover and radiator.
    profile(trim,.144,[[-.188,.311],[-.096,.582],[.158,h-.088],
      [.308,.611],[.302,.321],[.118,.233],[-.092,.233]]);
    beam(dark,[-.165,.376,-.016],[.165,.376,-.016],.105,.105,8);
    beam(alloy,[-.168,.376,-.016],[.168,.376,-.016],.076,.076,8);
    profile(dark,.117,[[.276,.395],[.263,.625],[.314,.634],[.354,.401]]);
    for(const s of [-1,1]){
      beam(adv?trim:accent,[s*.123,.405,-.154],[s*.123,h-.018,-.482],.026);
      beam(trim,[s*.123,.411,-.155],[s*.123,h-.039,.249],.031);
      beam(alloy,[s*.067,.417,.215],[s*.067,b.clearance+.036,.302],.026);
      beam(alloy,[s*.067,b.clearance+.036,.302],[.125,b.clearance+.047,-.213],.025);
    }
  }
  if(twin){
    beam(trim,[.131,.201,-.14],[.174,.266,-.53],.049,.074,6);
    beam(alloy,[.174,.266,-.53],[.177,.278,-.565],.067,.06,6);
  }else if(!mini){
    const tip=adv?.674:crossplane?.49:triple?.585:.541;
    beam(alloy,[.121,b.clearance+.055,-.18],[.188,.353,-.383],.038);
    beam(adv?alloy:trim,[.188,.353,-.383],[.198,tip,-.784],.062,.078,6);
    beam(dark,[.198,tip,-.784],[.199,tip+.019,-.815],.046,.043,6);
  }

  // Restore the exposed mechanical layers of the earlier bike models. The
  // paired crank covers, cylinder fins and header pipes remain visible below
  // the tank and side fairings. All pipes are kept inside the wheelbase.
  if(!mini){
    const cylinders=Math.max(2,spec.cyl||2);
    for(const side of [-1,1]){
      // Alternating fin widths catch light and make each cylinder bank legible.
      for(let fin=0;fin<6;fin++){
        const y=.439+fin*.027;
        const span=.048+(fin===0||fin===5?-.004:0);
        beam(alloy,[side*(.076+span),y,.075],[side*(.076+span),y,.222],.008,.008,4);
      }
      for(let cylinder=0;cylinder<cylinders; cylinder++){
        const x0=(cylinder-(cylinders-1)/2)*.052;
        beam(dark,[x0,.432,.20],[x0,.515,.246],.031,.027,6);
        beam(alloy,[x0,.515,.246],[x0,.548,.252],.018,.018,6);
        beam(alloy,[x0,.51,.24],[x0*.72,.342,.286],.012,.012,6);
      }
      // Frame spars and engine mounts tie the headstock to the swingarm pivot.
      beam(trim,[side*.095,.605,.295],[side*.139,.402,-.16],.018,.022,5);
      beam(alloy,[side*.142,.398,-.105],[side*.145,.331,-.035],.022,.022,6);
      beam(trim,[side*.145,.331,-.035],[side*.126,.394,.095],.016,.016,5);
    }
    // Visible radiator core with narrow cooling bars and upper/lower hoses.
    const radY=twin?.474:.459,radZ=.302;
    beam(dark,[-.112,radY-.065,radZ],[.112,radY-.065,radZ],.012,.012,4);
    beam(dark,[-.112,radY+.065,radZ],[.112,radY+.065,radZ],.012,.012,4);
    for(let fin=0;fin<8;fin++){
      const x=-.091+fin*.026;
      beam(alloy,[x,radY-.057,radZ+.008],[x,radY+.057,radZ+.008],.005,.005,4);
    }
    beam(dark,[-.105,.523,.302],[-.122,.546,.196],.012,.012,5);
    beam(dark,[.105,.395,.302],[.116,.415,.19],.012,.012,5);
    // Chain and sprockets on the left side, aligned with the rear axle and
    // countershaft. The two straight chain runs make the drive path readable.
    const chainX=-Math.min(.177,b.width/2-.035),rearY=factoryWheel(spec,1).radius;
    const frontZ=-.035,frontY=.348,rearZ=-axle;
    beam(dark,[chainX,rearY,rearZ],[chainX,frontY,frontZ],.009,.009,5);
    beam(dark,[chainX,rearY-.018,rearZ],[chainX,frontY-.018,frontZ],.009,.009,5);
    beam(alloy,[chainX-.004,rearY,rearZ],[chainX+.004,rearY,rearZ],.035,.035,10);
    beam(alloy,[chainX-.004,frontY,frontZ],[chainX+.004,frontY,frontZ],.025,.025,10);
  }

  let lamp;
  function roundLamp(x,y,z,r){
    const housing=r*Math.cos(Math.PI/10);
    beam(trim,[x,y,z-.119],[x,y,z],housing,housing,10);
    panel(head,Array.from({length:10},(_,i)=>{
      const a=(i+.5)*Math.PI/5;
      return [x+r*Math.cos(a),y+r*Math.sin(a),z+.003];
    }));
    lamp=new T.Vector3(x,y,z+.003);
  }
  if(modern){
    // A slim central intake and two swept running lights on the R1, stacked
    // blades on the 450SR, and a broad triangular intake on the 820RR.
    const nose=crossplane?.779:twin?.744:.798;
    const chin=crossplane?.805:twin?.731:.768,brow=crossplane?.955:twin?.971:.941;
    shell(paint,[[.251,.158,h-.056,h+.104],[.49,.207,chin-.055,1.036],[nose,.16,chin,brow]]);
    shell(glass,[[.369,.121,height-.039,height],[.57,.159,.997,1.038],[nose-.058,.112,brow-.036,brow+.024]]);
    function lens(mat,points,offset=.004){
      panel(mat,points.map(([x,y])=>[x,y,nose+offset]));
    }
    function eyes(points){
      for(const s of [-1,1]){
        const outline=points.map(([x,y])=>[s*x,y]);
        lens(head,s===1?outline:outline.reverse(),.009);
      }
    }
    if(crossplane){
      lens(trim,[[-.039,.828],[.039,.828],[.068,.928],[-.068,.928]]);
      eyes([[.056,.899],[.134,.912],[.147,.934],[.075,.923]]);
      for(const s of [-1,1])roundLamp(s*.109,.843,nose+.009,.029);
      for(const s of [-1,1])shell(trim,[[.482,.056,.853,.867],[.608,.079,.837,.859],[.686,.041,.827,.841]],s*.208);
    }else if(twin){
      lens(trim,[[-.132,.929],[0,.746],[.132,.929],[0,.884]]);
      eyes([[.011,.848],[.109,.902],[.149,.953],[.082,.923]]);
      eyes([[.029,.785],[.093,.819],[.122,.877],[.057,.844]]);
      for(const s of [-1,1])shell(accent,[[.494,.049,.778,.814],[.658,.084,.769,.794],[.735,.027,.789,.805]],s*.184);
    }else{
      lens(trim,[[-.094,.786],[.094,.786],[.029,.896],[-.029,.896]]);
      eyes([[.034,.889],[.121,.813],[.151,.912],[.116,.926]]);
      for(const s of [-1,1])shell(trim,[[.518,.057,.772,.797],[.642,.084,.798,.823],[.743,.043,.821,.834]],s*.193);
    }
    lamp=new T.Vector3(.098,twin?.869:.881,nose+.009);
  }else if(sport||adv){
    const top=adv?1.082:classic?.961:1.013,lip=adv?.862:classic?.786:.803;
    shell(paint,[[.247,.169,h-.045,h+.132],[.46,.196,lip-.068,top],[.721,.161,lip,top-(adv?.06:classic?.014:.071)]]);
    shell(glass,[[.358,.128,height-.046,height],[.566,.159,top-.031,top+.018],[.649,.13,top-.072,top-.019]]);
    if(classic){
      for(const s of [-1,1])roundLamp(s*.078,.864,.735,.066);
    }else{
      const cy=adv?.942:.88;
      for(const s of [-1,1]){
        const points=[[.018,-.041],[.115,-.011],[.144,.045],[.038,.02]].map(([x,dy])=>[s*x,cy+dy,.725]);
        panel(head,s>0?points:points.reverse());
      }
      lamp=new T.Vector3(.077,cy,.725);
    }
    if(adv){
      shell(accent,[[.413,.154,.756,.914],[.747,.135,.782,.891],[.92,.075,.769,.807]]);
      for(const s of [-1,1]){
        shell(trim,[[barZ+.036,.082,barY-.049,barY+.04],[barZ+.125,.075,barY-.022,barY+.024]],s*.351);
        shell(trim,[[-.814,.073,.589,.823],[-.48,.079,.566,.836],[-.406,.067,.61,.795]],s*.25);
        shell(alloy,[[-.818,.076,.813,.853],[-.467,.082,.821,.861]],s*.25);
      }
    }
  }else if(street){
    shell(trim,[[.406,.128,.744,.97],[.55,.157,.764,.984],[.628,.124,.806,.944]]);
    for(const s of [-1,1]){
      shell(paint,[[.034,.032,.672,.76],[.261,.052,.555,.876],[.345,.046,.706,.826]],s*.158);
      const eye=[[.022,.909],[.106,.915],[.119,.934],[.043,.932]].map(([x,y])=>[s*x,y,.632]);
      panel(head,s>0?eye:eye.reverse());
    }
    roundLamp(0,.85,.637,.046);
  }else if(mini){
    roundLamp(0,.739,.484,.104);
  }else{
    roundLamp(0,.841,.645,.11);
    shell(accent,[[.413,.104,.925,1.01],[.548,.099,.933,.977]]);
  }
  finish();
  parent.userData.headlamps={center:lamp,head,day:head.emissiveIntensity};
}
