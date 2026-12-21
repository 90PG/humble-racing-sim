'use strict';
import {naNose} from './na-nose.mjs';
import {naWindscreen,nbWindscreen} from './mx5-windscreens.mjs';
import {e60Nose} from './e60-nose.mjs';
import {rearWingFits} from './rear-wings.mjs';
import {evo3Mesh,evo3Roofline,evo3SideGlass} from './evo3-mesh.mjs';
import {gt86Mesh,gt86Roofline,gt86SideGlass} from './gt86-mesh.mjs';
import {rx8Mesh,rx8Roofline,rx8SideGlass} from './rx8-mesh.mjs';
import {gr86Mesh,gr86Roofline,gr86SideGlass} from './gr86-mesh.mjs';
import {grYarisMesh,grYarisRoofline,grYarisSideGlass} from './gryaris-mesh.mjs';
import {rav4Mesh,rav4Roofline,rav4SideGlass} from './rav4-mesh.mjs';
import {pradoMesh,pradoRoofline,pradoSideGlass} from './prado-mesh.mjs';
import {f458ItaliaMesh,f458SpecialeMesh} from './f458-mesh.mjs';
import {f45Mesh} from './f45-mesh.mjs';
import {g80Mesh} from './g80-mesh.mjs';
import {enviro200Mesh} from './enviro200-mesh.mjs';
import {w906Mesh} from './w906-mesh.mjs';
import {shogunCab} from './shogun-cab.mjs';
import {broncoMesh} from './bronco-mesh.mjs';
import {e82Mesh,e82Roofline,e82SideGlass} from './e82-mesh.mjs';
import {e87Mesh,e87Roofline,e87SideGlass} from './e87-mesh.mjs';
import {vabMesh,vagMesh,vaRoofline,vaSideGlass} from './va-mesh.mjs';
import {gti7Mesh,gti7Roofline,gti7SideGlass,golf7rMesh,golf7rRoofline,golf7rSideGlass} from './golf7-mesh.mjs';
import {nhw20Shape,liftback10Shape,hybrid12Shape} from './toyota-hybrid-mesh.mjs';
import {fit01Shape,fit08Shape,fit14Shape,fit20Shape} from './fit-mesh.mjs';
import {dc5Mesh,dc5Roofline,dc5SideGlass} from './dc5-mesh.mjs';
import {e90Mesh} from './e90-mesh.mjs';
import {e90323Mesh} from './e90-323i-mesh.mjs';
import {eg6Mesh,eg6Roofline,eg6SideGlass} from './eg6-mesh.mjs';
import {ek9Mesh,ek9Roofline,ek9SideGlass} from './ek9-mesh.mjs';
import {taycanMesh} from './taycan-mesh.mjs';
import {mtbShape} from './mountain-bike.mjs';
import {motorcycleShape} from './motorcycles.mjs';
import {commercialDimensions} from './commercial-dimensions.mjs';

// 车身：[纵向位置, 半宽, 高度]。座舱：[前高度, 前半宽, 后端, 前端, 后半宽, 后高度]。
// F142 硬顶的共用侧窗和车顶投影。两款车的包围、灯座、轮拱和饰件分别由 Blender 导出。
// 取点和四视叠图见 reference/blueprints/Ferrari-458-{Italia,Speciale}。
function f458Shape(mesh,special){
  const drop=special?.01:0;
  const profile=points=>points.map(([z,y])=>[z,y-drop]);
  return {
    mesh,rimColor:0xb9bfc6,sill:special?.131:.144,frontSill:special?.185:.198,archLiners:true,
    body:special
      ?[[-2.119,.31,.48],[-1.7,.9755,.829],[1.39,.958,.797],[2.452,.285,.453]]
      :[[-2.108,.31,.48],[-1.71,.9685,.829],[1.39,.95,.797],[2.419,.235,.489]],
    cabin:[[.804-drop,.805,-.812,.859,.687,.986-drop],[1.213-drop,.562,-.322,.07,.573,1.196-drop]],
    windscreen:[.823-drop,.742,1.39,1.213-drop,.546,.377],
    roofline:profile([[.859,.804],[.335,1.162],[.07,1.213],[-.322,1.196],[-.518,1.16],[-.812,.986],[-.317,.882],[.339,.806]]),
    sideGlass:profile([[.759,.827],[.255,1.115],[.067,1.146],[-.328,1.097],[-.702,1.002],[-.307,.923],[.258,.852]])
  };
}

// Mk7 前期欧规五门。R 车高低 6 mm，已计入 Blender 顶点和窗线，装配时不再下移。
function golf7Shape(r){
  const drop=r?.006:0;
  return {
    mesh:r?golf7rMesh:gti7Mesh,roofline:r?golf7rRoofline:gti7Roofline,sideGlass:r?golf7rSideGlass:gti7SideGlass,
    rimColor:r?0xc1c6cd:0xaeb4bc,silverMirrors:r,sill:.194-drop,frontSill:.194-drop,archLiners:true,
    headIntensity:.5,paintRoughness:.4,
    body:[[r?-2.086:-2.0825,0,.594-drop],[-1.3155,.883714,.900043-drop],
      [1.3155,.8995,.807958-drop],[r?2.19:2.1855,0,.518-drop]],
    cabin:[[.886544-drop,.8225,-1.448,.943,.7809,.994139-drop],[1.419-drop,.5688,-.501,.005,.5596,1.442-drop]],
    windscreen:[.978-drop,.726,1.13,1.442-drop],
    headCenter:[.675,.675-drop,1.9112],rearIndicator:[.702,.888-drop,-1.78745]
  };
}

// 2014 年 8 月日规 VA。轮心、车身折面和四片玻璃共用，翼座与厢盖一体导出。
function vaShape(sti){
  return {
    mesh:sti?vabMesh:vagMesh,roofline:vaRoofline,sideGlass:vaSideGlass,
    rimColor:sti?0xaeb4bc:0xc1c8d0,silverMirrors:true,headIntensity:.48,
    sill:.19,frontSill:.214,archLiners:true,
    body:[[-2.32,.36,.611],[-1.325,.8975,.9553],[1.535,.89178,.82946],[2.275,.49,.512]],
    cabin:[[.918775,.803163,-1.5,.895,.757139,1.058722],[1.411417,.567312,-.64,-.152,.569274,1.417252]],
    windscreen:[.993,.715,1.184,1.475],
    headCenter:[.65,.67,2.031],rearIndicator:[.735,.905,-1.995885]
  };
}

// 三厢车俯视截面。lamp 为灯座折线的 [半宽, 进深]，末两点确定回到翼子板的方向。
// 后杠前两折与灯座平行，给出三处折点的半宽、上沿第一折的半宽和外角斜率。
function notchbackPlan(lamp,[flat,bend,corner,lipBend,sweep]){
  const [a,b,c,d]=lamp;
  const slope=(p,q)=>(q[1]-p[1])/(q[0]-p[0]);
  return {
    first:slope(a,b),second:slope(b,c),lipBend,
    lamp:{flat:a[0],bend:b[0],corner:c[0],sweep:slope(c,d)},
    bumper:{flat,bend,corner,sweep}
  };
}

// screenPlan 记录前挡下沿、车顶前缘和后缘的中央外伸量（m），两厢车再给出后窗下沿。
// noseProfile.outline 按灯底半宽、下沿高度、上沿高度和可选上沿半宽排列。
// bumper 各点给出保险杠半宽与从最前端量起的进深，转折位置独立于灯座。
// BMW 双门手册，前期 09/01 第 133 页，后期 09/03 第 155 页。两款共用 2725 mm 轴距。
// https://www.bmwsections.com/docs/d.php?file=2002_3_series_coupe
// https://www.bmwsections.com/docs/d.php?file=2004_manual_3_series_coupe
function e46Coupe(facelift){
  return {
    rimColor:facelift?0xc3c8cb:0xc0c3c9,sill:.163,frontSill:facelift?.19:.185,
    sideTaper:.078,archLiners:true,archMargin:.025,paintRoughness:.54,headIntensity:.55,
    body:[[-2.3575,.552,.998],[-1.805,facelift?.83:.849,1.011,.046,.111],
      [-1.484,.8785,1.00111,.0419,.10111],[.779,.8785,.939,.05,.119],
      [1.48432,.873,.868,.049,.118],[1.738,.842,.819,.04,.12],[2.1305,.64,.72]],
    rearProfile:{recess:.027,
      plan:notchbackPlan([[.351,0],[.552,.032],[.675,.09],[.756,.247]],
        facelift?[.25,.53,.714,.526,2.1]:[.33,.626,.729,.51,1.94]),
      deck:{glassEdge:[[0,1.044,-1.838],[.377,1.04,-1.805],[.619,1.04,-1.695]]},
      rows:[[.998,.078],[.9,.098],[.659,.065],[.621,0],[.359,facelift?.013:.011],[.245,.13]]},
    // 前期内外灯底各有一处浅下切。改款内段变平，外灯下缘上收至翼子板。
    noseProfile:facelift?{
      z:2.1305,bend:.712,lean:.74,curve:[.29,.152],corner:.293,
      outline:[[.307,.586,.653,.342],[.55,.586,.699,.398],[.626,.57,.705,.49],
        [.712,.571,.706],[.742,.611,.702,.692],[.768,.65,.687,.767]],
      rows:[[.72,.122],[.538,.078]],
      bumper:[[.273,0],[.596,.118],[.747,.232],[.838,.355]],inset:.043
    }:{
      z:2.1305,bend:.661,curve:[.28,.15],corner:.391,
      outline:[[.309,.592,.652,.34],[.427,.576,.702,.391],
        [.5,.593,.704],[.583,.577,.704],[.661,.58,.702],[.733,.581,.687],[.768,.585,.639,.763]],
      rows:[[.72,.107],[.537,.061]],
      bumper:[[.268,0],[.638,.132],[.758,.214],[.834,.364]],inset:.039
    },
    screenPlan:[.149,.065,.071],
    cabin:[[.939,.754,-1.805,.779,.723,1.011],[1.369,.552,-1.134,.11,.57,1.288]],
    roofline:[[.779,.939],[.11,1.306],[-.104,1.353],[-.409,1.369],
      [-.825,1.354],[-1.134,1.295],[-1.695,1.04],[-1.805,1.011]],
    roofBevel:[.052,.021],glassRoof:[0],
    sideGlass:[[.647,.969],[.143,1.212],[-.046,1.274],[-.25,1.295],
      [-.552,1.296],[-.82,1.265],[-1.054,1.195],[-1.31,1.053],[-1.278,1.013]]
  };
}

// ZC21S 和 ZC31S 共用车窗与灯组轮廓。Sport 的前杠长 10 mm，裙边更低。
function swiftShape(sport){
  // 2007 Swift 五门三视图及俯视图，侧视按 2390 mm 轴距，正视按 1695 mm 车宽等比取点。
  // https://drawingdatabase.com/suzuki-swift-2007/
  // https://carblueprints.info/eng/prints/suzuki/suzuki-swift-5-door-2007
  const front=sport?1.95:1.94,height=sport?1.5:1.51;
  const frontSill=sport?.135:.163,chinRise=sport?.049:.063;
  const grille=[sport?.362:.382,.562,1.88];
  const chinSlope=(front-grille[2])/(grille[1]-frontSill-chinRise);
  const noseEdge=[[0,front],[grille[0],front],[.474,front-.046],[.657,front-.108],[.719,front-.159],[.797,front-.235]];
  // 灯底和下唇沿同一斜面，转角处的进气口也沿用这条折线。
  const archZ=1.596;
  const lampFoot=([x,z],y)=>{
    const foot=frontSill+chinRise*(z-archZ)/(front-archZ);
    return [x,y,z-chinSlope*(y-foot)];
  };
  const screen=[[.967,.995],[.403,1.412]];
  const [cowlZ,cowlY]=screen[0];
  return {
    rimColor:sport?0xc3c7cb:0x929aa0,sideTaper:0,sill:sport?.138:.164,frontSill,
    // 控制翼子板的镜面高光，使灯罩边界在车库小图中仍然清晰。
    archLiners:true,wrapGlass:true,paintRoughness:.54,
    // 轮拱上缘以上收向窗台。
    flankProfile:[[1.016,.658],[.995,.679],[.865,.755],[.676,.838],[.528,.8475],
      [.37,.838],[.25,.824],[.138,.79]],
    body:[[-1.815,.625,1.016],[-1.58,.8475,1.016,0,.34],[cowlZ,.8475,cowlY,0,.319],
      [1.36,.8475,.865,0,.189],[archZ,.8475,.676],[front,.688,.464]],
    rearProfile:{curve:[.356,.046],corner:.187,fold:[.74,.094],recess:.026,recessRow:3,
      rows:[[1.016,.15],[.676,.044],[.528,0],
        ...(sport?[[.32,.009],[.202,.046]]:[[.37,.021],[.28,.045]])]},
    noseEdge,chinRise,chinSlope,
    // 从中网到前挡的机盖折点，按半宽、高度、纵向位置排列。
    hoodSpine:[[.446,.792,1.724],[.46,.881,1.566],[.58,.94,1.36]],
    // 每行从内角到外角，灯底、腰线和灯顶转折沿用同一圈车漆边界。
    headlightRows:[
      [lampFoot(noseEdge[2],.554),lampFoot(noseEdge[4],.582)],
      [[.509,.695,1.728],[.724,.695,1.613]],
      [[.542,.781,1.631],[.725,.781,1.497]],
      [[.598,.831,1.504],[.677,.836,1.432]]
    ],
    upperGrille:[grille,[sport?.42:.429,.685,1.819]],
    glassCurve:{front:.018,rear:.012,side:[[.414,1.201,.016],[-.12,1.211,.021],[-.744,1.216,.016]],
      // 九个窗框点之后是前、中、后三个侧窗拱点。
      faces:[1,0,9, 2,1,9, 10,2,9, 3,2,10, 11,3,10, 4,3,11, 5,4,11,
        6,5,11, 7,6,11, 8,7,11, 10,8,11, 0,8,10, 9,0,10]},
    screenPlan:[.124,.074,.069,.093],rearGlassHalfWidth:.561,
    cabin:[[cowlY,.679,-1.535,cowlZ,.658,1.016],[height,.472,-1.098,.21,.47,1.487]],
    roofRoll:[1.418,1.04],
    roofline:[...screen,[.257,1.481],[-.315,height],[-.93,1.491],
      [-1.114,1.481],[-1.238,1.442],[-1.535,1.016]],
    glassRoof:[0,6],
    sideGlass:[...screen,[.193,1.416],[-.353,1.413],[-.91,1.398],
      [-1.011,1.383],[-1.026,1.348],[-.986,1.092],[-.949,1.04]]
  };
}

// Axles and body limits use the dimensioned chassis. Cab contours are
// simplified side-view samples, measured back from the foremost bumper.
function commercialShape(id,{belt,screen,roofFront,roofEnd,cab,glassTop,deck,cabTop,half,rim,sill,loadEnd=0}){
  const d=commercialDimensions[id],z=s=>(d.front+d.base/2-s)/1000;
  const w=d.width/2000,h=d.height/1000,rear=z(d.length),front=z(0);
  const load=d.crate??d.tank??d.box;
  const cabHeight=cabTop??h;
  const back=z(cab),wind=z(screen),top=z(roofFront),end=z(roofEnd);
  half??=(d.cabWidth??d.width)/2000;
  if(d.crate||d.box)deck=(d.height-load.height)/1000;
  const cabBody=deck?[
    [back,half-.055,belt],[back+.05,half,belt],
    [wind,half,belt],[front,half-.095,belt-.07]
  ]:null;
  const body=deck?[
    [rear,w,deck],[back-.08,w,deck],...cabBody
  ]:[
    [rear,w-.055,belt],[back,w,belt],[wind,w,belt],
    ...(id==='bus'?[]:[[front-.19,w,id==='campervan'?1.19:1.09]]),
    [front,w-.09,id==='bus'?belt-.08:id==='campervan'?1.12:.96]
  ];
  const loadRear=rear+loadEnd/1000,loadFront=load?loadRear+load.length/1000:null;
  const cabin=[
    [belt,half,back,wind,half,belt],
    [h,half-.065,load?loadRear:end,top,load?(load.width??d.width)/2000:half-.065,h]
  ];
  const roofline=[[wind,belt],[top,cabHeight],[end,cabHeight],[back,belt]];
  return {rimColor:rim,sill,sideTaper:0,roundedArches:true,archLiners:true,
    body,cabin,roofline,glassRoof:[0],commercial:{deck,cabBody,cabHeight,glassTop,loadRear,loadFront,loadHeight:load?h:0}};
}

// W906 NCV3 camper body. The short bonnet drops toward the nose, while the
// high-roof windscreen and roof edge use the Mercedes 170 WB high-roof drawing.
function sprinterShape(){
  const shape=commercialShape('campervan',{belt:1.36,screen:835,roofFront:1985,roofEnd:6720,cab:6870,
    glassTop:2.21,sill:.29,rim:0xc5cacc});
  const d=commercialDimensions.campervan,z=s=>(d.front+d.base/2-s)/1000;
  const half=d.width/2000,back=z(6870),nose=z(0);
  shape.w906Mesh=w906Mesh;
  shape.body=[
    [z(d.length),half-.055,1.36],[back,half,1.36],[z(835),half,1.36],
    [z(500),half-.012,1.33],[z(180),half-.055,1.29],[nose,half-.105,1.25]
  ];
  shape.cabin=[[1.36,half,back,z(835),half,1.36],
    [d.height/1000,half-.065,z(6720),z(1985),half-.065,d.height/1000]];
  shape.roofline=[[z(835),1.36],[z(1985),d.height/1000],
    [z(6720),d.height/1000],[back,1.36]];
  return shape;
}

// FV84HT2FBA drawings and the two tractor roof profiles use one front axle datum.
function shogunShape(id,deck,rim=0xbac4cb){
  const d=commercialDimensions[id];
  const shape=commercialShape(id,{belt:1.93,screen:72,roofFront:405,roofEnd:1830,cab:2133,
    glassTop:2.81,cabTop:(d.cabHeight??d.height)/1000,deck,sill:.38,rim});
  shape.commercial.cabMesh=shogunCab;
  return shape;
}

// NNR D34, Isuzu Australia drawing p.5. Anchor the two ends of the 4300 mm
// box inside the overall length by the unlabelled margins on the drawing.
const nnr=commercialDimensions.containertruck;
const nnrTail=(nnr.length-nnr.box.length)*(1187-1182)/((423-107)+(1187-1182));
const nnrX=x=>(x-107)*nnr.length/(1187-107);
const nnrY=y=>(606-y)*nnr.height/(606-92)/1000;

// 敞篷车在后舱壁和风挡根部各留一个截面。座舱内沿、风挡和车身共用边界。
// windscreenTop 为外框高度、半宽和上角 Z。seat 为座椅中心 Z，hoop 为防滚架顶高。
function roadsterShape({opening,windscreenTop,tail,nose,sections,shoulder,halfWidth,cockpitStations,...shape}){
  // 截面依次给出纵向位置、上沿高度、腰线高度和可选的收腰量。肩面按相同斜率内收，
  // 让每段的两个三角形共面。后轴到灯角的腰线等高，肩面不中断。
  // NC 的轮眉从侧板外扩到标称车宽。
  const waist=Math.max(...sections.map(row=>row[2]));
  const side=sections.map(([z,y,h,inset=0])=>[
    z,halfWidth-(waist-h)*shape.sideTaper-inset,y,(y-h)*shoulder,y-h
  ]);
  const [[back,rw,ry,ri],[cowl,fw,fy,fi]]=cockpitStations?
    cockpitStations.map(z=>side.find(row=>Math.abs(row[0]-z)<1e-6)):
    [side[2],side[3]];
  const [height,wide,top]=shape.windscreenMesh?.top??windscreenTop;
  const flare=shape.flareWidth??0;
  const end=profile=>[profile.z,profile.bend,profile.rows[0][0]];
  return {
    archMargin:.024,paintRoughness:.51,...shape,
    body:[end(tail),...side,Array.isArray(nose)?nose:end(nose)],
    rearProfile:tail,noseProfile:Array.isArray(nose)?null:nose,
    cockpit:[back,cowl,opening],
    windscreen:[fy,fw-fi-flare,cowl,height,wide,top],
    cabin:[[fy,fw-fi-flare,back,cowl,rw-ri-flare,ry],[height,wide,back+.12,top,wide,ry]]
  };
}

// 共用同代开篷四视图。前翼、机盖隆起、升起的翻灯和示宽灯由 Blender 共边建模。
// 截面与前杠接缝见 reference/blueprints/Mazda-MX-5-NA8C/docs/model.py。
function naRoadster(specV){
  return roadsterShape({
    rimColor:specV?0xc8c6bb:0xc4c8cd,seatColor:specV?0xb57b47:null,softTopCover:true,headIntensity:.51,archGap:.07,
    sill:.138,frontSill:.22,rearSill:.247,sideTaper:.08,rockerInset:.05,halfWidth:.8375,shoulder:1.04,
    // The side drawing dips through the centre of the door, then rises into the rear arch.
    cockpitStations:[-.893,.419],
    sections:[[-1.544,.85,.69,.046],[-1.1325,.85,.69],[-.893,.796,.65,.018],
      [-.13,.765,.65,.018],[.419,.78,.65,.018],[1.1325,.79,.69],
      [1.303,.759357,.69],[1.525,.715,.612,.034]],
    // NA6CE 比 NA8C 长 15 mm，按同轴距估在后杠上。
    tail:{z:specV?-2.0035:-2.0185,bend:.602,curve:[.305,.093],corner:.286,
      outline:[[.334,.612,.658],[.376,.572,.699],[.602,.572,.699],[.655,.579,.69],[.698,.605,.659]],
      // 后围在横向接缝下凸出，低处按侧视图向前收至后杠底边。
      rows:[[.802,.099],[.513,.093],[.464,0],[.438,.004],[.395,.006],[.319,.045],[.247,.107]]},
    frontIndicator:[.557,.535,1.828],indicatorSize:[.093,.041],
    bonnetMesh:naNose,nose:[1.9515,.19,.453],noseEdge:naNose.edge,
    noseSideProfile:[[.395,.022],[.282,.18],[.22,.16]],
    // NA6CE 与 NA8C 共用 1995 年开篷图中的风挡和 A 柱。
    opening:.601,windscreenMesh:naWindscreen,seat:-.437
  });
}

// GF-NB8C / GH-NB8C，日规 RS。两款按四孔轮毂的开篷 NB 共用车身和单色灯罩。
// https://getoutlines.com/blueprints/3206/1999-mazda-mx-5-cabriolet-blueprints
// https://www.carsensor.net/catalog/mazda/roadster/F002/M003G008/
function nbRoadster(facelift){
  return roadsterShape({
    rimColor:0xc2c7cf,sill:.157,frontSill:facelift?.181:.185,sideTaper:.093,headIntensity:.53,
    halfWidth:.84,shoulder:1.04,hoodRise:.098,rockerInset:.058,
    sections:[[-1.516,.887,.702],[-1.135,.901,.702],[-.913,.86,.69,.024],
      [.451,.83,.69,.024],[1.135,.85,.701],[1.49,.777,.613]],
    tail:{z:-2.025,bend:.598,curve:[.224,.048],corner:.324,
      outline:[[.369,.663,.719],[.386,.632,.744],[.43,.613,.761],
        [.598,.608,.78],[.681,.614,.774],[.723,.638,.753],[.741,.675,.719]],
      rows:[[.866,.097],[.585,.067],[.534,0],[.385,.011],[.296,.064]]},
    // 前期与后期的差别从灯座下方开始，机盖、灯沿和灯座共用上两排截面。
    nose:{z:1.935,bend:.561,curve:[.213,.157],corner:.392,lipWidth:facelift?.702:.657,
      // 靠车标一侧沿小灯内缘收口。向前杠下折的弧线和灯底下方的横线属于车身。
      outline:[[.409,.589,.609],[.422,.566,.631],[.454,.551,.655],[.561,.553,.697],
        [.635,.554,.709],[.698,.556,.705],[.737,.575,.68],[.752,.604,.649]],
      rows:[[.642,.055],[.504,0],...(facelift?[[.252,.026],[.181,.089]]:[[.224,.036],[.185,.115]])]},
    // 改款保留前期风挡，按 1999 年开篷四视图独立于 NA 取点。
    opening:.612,windscreenMesh:nbWindscreen,seat:-.473
  });
}

// 2005 NC1 和 2014 NC3，日规 RS。改款增加的 20 mm 落在前杠。
// https://getoutlines.com/blueprints/3214/2006-mazda-mx-5-miata-cabriolet-blueprints
// https://getoutlines.com/blueprints/26886/2014-mazda-mx-5-roadster-blueprints
function ncRoadster(facelift){
  const nose=facelift?1.965:1.945;
  return roadsterShape({
    rimColor:0xbac2cb,sill:.15,frontSill:.181,sideTaper:.068,archBrow:.063,flareWidth:.032,headIntensity:.49,
    halfWidth:.86,shoulder:.82,
    sections:[[-1.637,.928,.767],[-1.165,.942,.767],[-1.05,.939,.763],
      [.408,.844,.733],[1.165,.848,.777],[1.596,.77,.68]],
    tail:{z:-2.055,bend:.651,curve:[.307,.049],corner:.23,
      outline:[[.361,.689,.748],[.415,.647,.786],[.651,.653,.788],[.744,.683,.749]],
      rows:[[.864,.106],[.617,.072],[.553,0],[.4,.012],[.25,.068]]},
    nose:{z:nose,bend:.55,curve:[.27,.041],corner:facelift?.207:.196,
      outline:facelift?
        [[.324,.568,.586],[.405,.57,.671],[.55,.584,.723],[.671,.612,.745],[.706,.683,.725]]:
        [[.331,.612,.653],[.376,.594,.693],[.55,.607,.726],[.646,.618,.738],[.704,.658,.707]],
      rows:facelift?[[.739,.171],[.526,0],[.181,.043]]:[[.741,.158],[.538,0],[.181,.052]]},
    opening:.62,windscreenTop:[1.25,.565,-.052],windscreenFrame:.045,seat:-.557,hoop:1.09
  });
}

// 前期 E90 M Sport 四门。共用玻璃和车顶，日规车宽、后悬和车肩取点见两车 docs/model.py。
// 局部车顶均为 1.406 m，装配时 335i 抬升 15 mm，323i 抬升 4 mm。
function e90Sport(mesh){
  const jp=mesh===e90323Mesh;
  const belt=jp?[.866728,.799774,-1.58,.705,.797655,.95601]:[.869167,.79853,-1.58,.705,.796411,.958449];
  return {
    mesh,rimColor:0xc2c4c6,sill:.154,archLiners:true,
    body:[[jp?-2.39:-2.385,0,.56],[-1.38,jp?.9075:.9085,.829],
      jp?[1.475261,.888941,.740487]:[1.473462,.889952,.740543],[2.135,0,.377]],
    cabin:[belt,[1.406,.564655,-.842,-.295,.576578,1.403]],
    windscreen:[.953,.713,.925,1.406],
    roofline:[[.705,belt[0]],[.702,.936],[.118,1.307],[.066,1.299],[-.295,1.365],
      [-.842,1.362],[-1.172,1.297],[-1.205,1.299],[-1.768,1.037065],[-1.58,belt[5]]],
    sideGlass:[[.602,.893],[.455,1.003],[.08,1.23],[-.245,1.315],[-.83,1.325],
      [-1.135,1.256],[-1.357,1.119],[-1.36,1.073],[-1.302,.967]]
  };
}

const CAR_SHAPES={
  // 原型参考：Chevrolet Corvette C6
  c6z06:{
    rimColor:0xaebccd,
    sill:.175,sideTaper:0,archLiners:true,
    body:[[-2.23,.81,.86],[-1.81,.964,.94],[1.81,.964,.76],[2.23,.74,.55]],
    cabin:[[.813,.716,-1.96,.75,.701,.917],[1.22,.568,-.70,.015,.555,1.237]],
    roofline:[[.75,.806],[.03,1.22],[-.60,1.237],[-1.96,.9]],
    glassRoof:[0,2]
  },
  f458italia:f458Shape(f458ItaliaMesh,false),
  f458speciale:f458Shape(f458SpecialeMesh,true),
  // 原型参考：Audi A3 Sportback 拉力版（《飞驰人生3》）
  a3rally:{
    rimColor:0xe1e2de,
    sill:.243,sideTaper:0,archLiners:true,
    body:[[-2.120,.84,.91],[-1.79,.985,.97],[1.79,.985,.88],[2.223,.825,.765]],
    cabin:[[.924,.754,-1.87,1.02,.784,.929],[1.426,.631,-1.36,.279,.671,1.426]],
    roofline:[[1.02,.89],[.22,1.426],[-1.30,1.426],[-1.89,.922]],
    glassRoof:[0,2],
    wing:[-1.80,1.477,.59]
  },
  // E60 LCI, E46 facelift, E82 and E87 LCI. The coupés have a lower,
  // inset greenhouse. The short hatch keeps its roof over the rear axle.
  // 2009 BMW 5 Series Sedan p. 28，按 535d 的轴距和车高校准侧视图。
  // https://www.auto-brochures.com/makes/BMW/5%20Series/BMW_US%205Series_2009.pdf#page=28
  // deck.glassEdge 为后窗下沿从中心到 C 柱的 [x, y, z]，与行李厢盖共边。
  e60535d:{
    bonnetMesh:e60Nose,
    rimColor:0xb9c1c8,sill:.166,frontSill:.184,valanceInset:.068,sideTaper:.091,archLiners:true,headIntensity:.46,
    fenderLine:.948,
    body:[[-2.547,.66,1.062],[-1.924,.868,1.038,.009,.386],
      [-1.575,.923,1.027,.04,.1],[.87,.91718,.948,.034,.085],[1.579,.91136,.871,.0288,.072],
      [1.878,.904,.836,.024,.06],[2.294,.768,.691]],
    rearProfile:{curve:[.387,.076],corner:.429,returnWidth:.784,
      cornerInset:[[.753,0],[.652,.086],[.343,.063],[.236,0]],
      deck:{glassEdge:[[0,1.101,-1.99],[.36,1.098,-1.957],[.61,1.087,-1.854]],
        ridge:[.561,1.057,-2.358],lipBase:-2.382,bendHeight:1.044,wingHeight:1.029},
      rows:[[1.062,.107],[.98,.086],[.753,.105],[.652,0],[.343,.024],[.236,.12]]},
    noseSlope:[.193,.081],noseEdge:[[0,2.294],[.368,2.294],[.59,2.26],[.764,2.186],[.885,2.018]],
    cabin:[[.948,.78,-1.924,.87,.75,1.038],[1.468,.574,-1.318,.068,.592,1.381]],
    roofline:[[.87,.948],[.203,1.374],[.08,1.416],[-.243,1.46],[-.614,1.468],
      [-1.065,1.445],[-1.318,1.381],[-1.854,1.087],[-1.924,1.038]],
    glassRoof:[0],roofBevel:[.063,.029],
    sideGlass:[[.718,.986],[.187,1.312],[.022,1.351],[-.27,1.38],[-.69,1.38],
      [-.905,1.365],[-1.197,1.272],[-1.321,1.186],[-1.342,1.133],[-1.286,1.036]]
  },
  e46330ci:e46Coupe(false),
  e46330cd:e46Coupe(true),
  // E82 / E87 共用机盖、灯座和前悬。135i 采用三段式前杠及独立的短厢盖。
  e82135i:{
    mesh:e82Mesh,rimColor:0xb6bcc4,sill:.176,frontSill:.198,archLiners:true,
    headIntensity:.54,paintRoughness:.4,
    // C 柱根部按门板腰线的延长线取高，后翼子板另向灯眉上折。
    body:[[-2.279,0,.632],[-1.475,.8601,.996754,.05,.086839],[-1.33,.874,.906],
      [1.484,.85993,.830022],[2.081,.28,.52]],
    cabin:[[.932926,.767217,-1.475,.705,.772255,.996754],[1.398,.537506,-.55,-.177,.538943,1.408]],
    windscreen:[.9725,.71,.909,1.408],
    roofline:e82Roofline,sideGlass:e82SideGlass
  },
  // E87 LCI 五门车保留贯通式下进气口、后窗上沿和掀背尾门。
  e87120i:{
    mesh:e87Mesh,rimColor:0xb5bac1,sill:.178,frontSill:.198,archLiners:true,
    headIntensity:.5,paintRoughness:.4,
    body:[[-2.158,0,.633],[-1.33,.874,.906],[1.484,.85993,.830022],[2.081,.28,.52]],
    cabin:[[.932926,.767217,-1.585,.705,.77251,.999974],[1.412,.530746,-.842,-.255,.536985,1.421]],
    windscreen:[.9725,.71,.909,1.421],
    roofline:e87Roofline,sideGlass:e87SideGlass
  },
  // CL7，Honda Accord Fact Book 第 35 页下半部 Euro-R。后期款尺寸和灯组见车辆设计规范。
  // https://www.honda.co.jp/factbook/auto/ACCORD/200210/ACCORD2002.pdf#page=35
  cl7:{
    rimColor:0xb5b8ba,sill:.162,frontSill:.197,sideTaper:.071,archLiners:true,archMargin:.024,paintRoughness:.518,
    headIntensity:.56,
    body:[[-2.377,.517,1.064],[-1.806,.847,1.073,.049,.149],
      [-1.455,.88,1.05865,.04428,.13465],[.953,.88,.968,.043,.131],
      [1.45533,.876,.919,.04473,.136],[1.727,.862,.87,.039,.13],[2.293,.64,.719]],
    rearProfile:{recess:.032,
      plan:notchbackPlan([[.306,0],[.517,.032],[.692,.132],[.795,.349]],[.269,.544,.721,.471,2.09]),
      deck:{glassEdge:[[0,1.102,-1.876],[.359,1.097,-1.831],[.617,1.101,-1.715]]},
      rows:[[1.064,.059],[.924,.085],[.742,.06],[.685,0],[.342,.009],[.311,.002],[.213,.063]]},
    // 本田改款发布图 17、22、29、31。灯罩内角在中网饰板外侧，沿灯底向后掠。
    noseProfile:{
      z:2.293,bend:.68,curve:[.22,.191],corner:.541,
      outline:[[.376,.59,.71,.421],[.68,.631,.73],[.761,.65,.741],[.802,.669,.739,.797]],
      rows:[[.719,.119],[.524,.026]],
      bumper:[[.235,0],[.558,.109],[.72,.209],[.821,.416]],inset:.029
    },
    screenPlan:[.139,.067,.069],
    cabin:[[.968,.737,-1.806,.953,.704,1.073],[1.45,.559,-1.137,.242,.571,1.369]],
    roofline:[[.953,.968],[.242,1.362],[-.046,1.43],[-.423,1.45],
      [-.809,1.432],[-1.137,1.375],[-1.715,1.101],[-1.806,1.073]],
    roofBevel:[.054,.022],glassRoof:[0],
    sideGlass:[[.798,.995],[.281,1.276],[.075,1.345],[-.215,1.377],
      [-.527,1.378],[-.821,1.357],[-1.043,1.303],[-1.332,1.125],[-1.305,1.06]]
  },
  // 前期日规 Type R。灯座、轮拱和尾翼与车壳共边，见 reference/blueprints/Honda-Integra-DC5。
  dc5:{
    mesh:dc5Mesh,rimColor:0xe8e5d8,sill:.147,archLiners:true,paintRoughness:.48,
    body:[[-2.18,0,.633],[-1.52,.865,.82668],[1.516431,.865,.723441],[2.21,0,.489]],
    cabin:[[.88905,.773316,-1.54,.859,.74875,1.009],[1.39,.567348,-.492,-.159,.57431,1.385]],
    windscreen:[.952,.706,1.158,1.39,.546,.27],
    roofline:dc5Roofline,sideGlass:dc5SideGlass
  },
  // 日规三门 SiR。四视图和取点见 reference/blueprints/Honda-Civic-EG6。
  eg6:{
    mesh:eg6Mesh,rimColor:0xbcbeb8,sill:.194,archLiners:true,paintRoughness:.48,
    body:[[-1.985,.335,.563],[-1.433,.8475,.833485],[1.433,.8475,.704515],[2.085,.407,.507]],
    cabin:[[.81746,.788,-1.655,.812,.758,.93],[1.35,.533,-1.452,.106,.601,1.253]],
    windscreen:[.881,.718,.996,1.35,.512,.182],
    roofline:eg6Roofline,sideGlass:eg6SideGlass
  },
  // R53 Cooper S 三门，按 2467 mm 轴距和 1688 mm 车宽等比描出轮廓。
  // https://carblueprints.info/eng/prints/mini/mini-cooper-s-2003-2
  // https://carblueprints.info/eng/prints/mini/mini-cooper-s-2003a
  r53:{
    rimColor:0xc9cbd0,roofColor:0xf2ede3,sill:.184,frontSill:.174,sideTaper:.09,
    archLiners:true,archMargin:.021,archTrim:.035,paintRoughness:.46,headIntensity:.56,
    body:[[-1.7795,.648,.965],[-1.634,.844,.965,.102,.223],
      [-1.298,.844,.96,.1,.218],[.748,.844,.941,.091,.199],
      [1.36,.844,.873,.06,.131],[1.634,.844,.81,.031,.068],[1.8755,.713,.704]],
    rearProfile:{curve:[.318,.077],corner:.128,followShoulder:true,shoulderZ:-1.488,
      rows:[[.965,.173],[.842,.026],[.742,.016],[.59,.0008],[.536,0],[.184,.019]]},
    noseProfile:{
      z:1.8755,bend:.676,curve:[.431,.106],corner:.207,
      outline:[[.514,.619,.662],[.544,.568,.714],[.605,.537,.744],
        [.676,.55,.731],[.716,.594,.691],[.727,.628,.656]],
      rows:[[.704,.194],[.478,.052]],
      bumper:[[.288,0],[.599,.091],[.732,.157],[.834,.254]],inset:.017
    },
    screenPlan:[.18,.155,.101,.084],rearGlassHalfWidth:.615,
    cabin:[[.941,.716,-1.488,.748,.72,.965],[1.428,.532,-1.213,.357,.539,1.379]],
    roofline:[[.748,.941],[.357,1.366],[.177,1.409],[-.212,1.428],
      [-1.038,1.42],[-1.213,1.379],[-1.488,.965]],
    glassRoof:[0,5],roofRoll:[1.33,.55],
    sideGlass:[[.748,.941],[.357,1.366],[-1.213,1.379],[-1.488,.965]]
  },
  gti7:golf7Shape(false),
  golf7r:golf7Shape(true),
  // 日规 J150 中期五门。侧窗、窗框和灯角与 Blender 导出数据共用取点。
  prado14:{
    mesh:pradoMesh,rimColor:0xb8bdc0,sill:.309,frontSill:.387,archLiners:true,
    body:[[-2.47,.713,.602],[-1.395,.945,.897],[1.395,.945,.87],[2.29,0,1.1]],
    cabin:[[1.167,.846,-1.935,.922,.826,1.29],[1.797,.622,-1.815,-.455,.622,1.796]],
    windscreen:[1.26,.747,1.09,1.85],roofline:pradoRoofline,sideGlass:pradoSideGlass,
    // 转向灯跟随实际灯面，避免包角过长将光源中心拉到车壳里面。
    headCenter:[.663,.964,2.14308],rearIndicator:[.762,1.166,-2.27034]
  },
  // 1995 日规 CE9A GSR。尾翼、镜壳、机盖风口和灯座均由 Blender 导出。
  evo3:{
    mesh:evo3Mesh,roofline:evo3Roofline,sideGlass:evo3SideGlass,
    rimColor:0xc3c1b7,sill:.18,archLiners:true,headIntensity:.5,
    body:[[-2.21,.43,.61],[-1.255,.85,.89271],[1.465,.85,.77847],[2.1,.313,.527]],
    cabin:[[.91232,.764928,-1.43,.81,.790016,.97504],[1.356966,.586253,-.546,-.125,.592489,1.365391]],
    windscreen:[.947,.707,1.038,1.42],
    headCenter:[.592,.662,1.87768],rearIndicator:[.719,.78,-2.02344]
  },
  nb1:nbRoadster(false),
  nb8:nbRoadster(true),
  nc1:ncRoadster(false),
  nc:ncRoadster(true),
  // 2026 新西兰 Roadster SP 软顶版，按 2.0 车高。https://drawingdatabase.com/mazda-mx-5-2015/
  nd:roadsterShape({
    rimColor:0x4d565f,sill:.14,frontSill:.166,sideTaper:.109,headIntensity:.47,
    halfWidth:.8675,shoulder:.865,
    sections:[[-1.618,.907,.753],[-1.155,.926,.753],[-1.078,.923,.75],
      [.286,.823,.666],[1.155,.833,.746],[1.538,.72,.61]],
    tail:{z:-2.005,bend:.666,curve:[.31,.072],corner:.254,
      outline:[[.35,.684,.743],[.387,.647,.781],[.449,.646,.783],[.505,.686,.741],[.666,.697,.754],[.778,.737,.754]],
      rows:[[.854,.092],[.625,.045],[.556,0],[.322,.04],[.197,.093]]},
    nose:{z:1.91,bend:.61,curve:[.31,.063],corner:.211,
      outline:[[.389,.552,.565],[.492,.548,.614],[.61,.543,.653],[.681,.584,.657],[.773,.628,.645]],
      rows:[[.661,.156],[.49,0],[.166,.04]]},
    opening:.612,windscreenTop:[1.23,.566,-.223],windscreenFrame:.049,seat:-.605,hoop:1.114
  }),
  e90:e90Sport(e90Mesh),
  e90323:e90Sport(e90323Mesh),
  // 原型参考：BMW M3 Competition（G80）
  m3g80:{
    // G80 四门，2020 年尺寸图及 Blender 源文件见 reference/blueprints/BMW-G80-M3。
    mesh:g80Mesh,rimColor:0x3a3f45,roofColor:0x22262b,archLiners:true,
    sill:.149,frontSill:.164,
    body:[[-2.5055,.26,.525],[-1.4285,.9515,.725],[1.4285,.943,.725],[2.2885,.302,.753]],
    cabin:[[.925864,.802165,-1.63,.674,.754266,1.010392],[1.423,.577274,-.938,-.251,.581286,1.407]],
    roofline:[[.674,.925864],[.107177,1.33008],[-.251,1.423],[-.938,1.407],[-1.173702,1.362119],[-1.63,1.010392]],
    sideGlass:[[.565,.959],[.07,1.266],[-.236,1.346],[-.901,1.344],[-1.254,1.268],[-1.475,1.128],[-1.39,1.026]]
  },
  // F96 LCI：4.948 × 2.019 × 1.695 m，前悬 .890 m，后悬 1.086 m。
  x6mf96:{
    // F96 LCI 五门。G06 的轴距、窗线及车顶按四视图定位，包围与灯罩见 BMW-F96-X6-M/photos。
    rimColor:0x858d94,sill:.24,frontSill:.277,archLiners:true,
    body:[[-2.572,.218,.812],[-1.486,1.0095,1.181],[1.486,1.0095,1.075],
      [1.675,.55,1.119],[1.97,.971,1.071],[2.376,.458,.986]],
    // 每排由中间平板、灯座和外侧折面组成。沿高度调节杠面深度，灯沿在同一折面上取点。
    nose:{
      corner:[.458,.807,.151,.335],
      rows:[[1.071,2.305],[.6,2.376],[.277,2.354]],
      lamp:[[.538,.833,.91,.486],[.807,.848,.964],[.913,.885,.976],[.963,.93,.944]]
    },
    tail:{
      corner:[.218,.795,.119,.473],
      rows:[[1.204,-2.505],[1.01,-2.51],[.812,-2.572],[.528,-2.558],[.315,-2.489]],
      lamp:[[.225,1.068,1.119],[.333,1.033,1.121],[.665,1.042,1.13],[.795,1.046,1.178],
        [.954,1.093,1.128]]
    },
    flank:.971,
    // 接地点取车顶主平面两端，前后风挡的柱脚只用于座舱下沿。
    cabin:[[1.141,.857,-2.212,.876,.716,1.286],[1.695,.667,-1.052,-.338,.626,1.657]],
    roofline:[[.876,1.141],[.241,1.622],[-.338,1.695],[-1.052,1.657],[-1.535,1.558],[-2.212,1.286]],
    roofBevel:[.05,0],screenPlan:[.185,.104,.065,.096],
    // 玻璃中部相对窗框的拱高。侧窗各站为 [纵向位置, 高度, 向外偏移]，单位 m。
    glassCurve:{front:.018,rear:.012,side:[[.041,1.38,.018],[-.404,1.403,.026],[-1.045,1.412,.018]]},
    // 侧视对齐窗框内沿，后门玻璃向后收成一段短折角。
    sideGlass:[[.754,1.157],[.355,1.44],[.041,1.569],[-.404,1.598],
      [-1.045,1.547],[-1.464,1.465],[-1.643,1.392],[-1.533,1.292]],
    glassRoof:[0,4]
  },
  // 原型参考：Porsche Taycan
  taycan:{
    mesh:taycanMesh,roofColor:0x3d4f5e,paintRoughness:.38,
    rimColor:0x7c8891,sill:.20,sideTaper:0,archLiners:true,bumperInset:.19,
    // 按 Turbo S 四视图描出前后收分、轮拱峰值和侧围肩线，车端与门板使用独立折面。
    body:[[-2.500,.755,.72],[-2.170,.86,.84],[-1.450,.983,.90],[-.300,.983,.92],
      [1.450,.983,.95],[1.950,.90,.85],[2.463,.73,.51]],
    cabin:[[.823,.757,-1.89,.85,.697,.864],[1.366,.608,-.68,.23,.560,1.378]],
    roofline:[[.85,.842],[.11,1.366],[-.79,1.378],[-1.89,.83]],
    // 每侧是一整片无分隔线玻璃，沿 A 柱、车顶、C 柱和门腰线取点。
    sideGlass:[[.68,.93],[.45,1.09],[.11,1.31],[-.79,1.32],[-1.20,1.14],[-1.60,.91]],
    glassRoof:[0,2],headCenter:[.68,.69,2.31],rearIndicator:[.72,.72,-2.34]
  },
  // 2022 美规 Bronco Raptor 四门硬顶。取点见 reference/blueprints/Ford-Bronco-Raptor。
  // 后杠到备胎外缘另计 255.4 mm，轮眉外宽不含后视镜。车壳装配时抬升 75 mm。
  broncoraptor:{
    mesh:broncoMesh,rimColor:0x9a9b95,roofColor:0x2d3136,blackMirrors:true,
    sill:.36,frontSill:.469,spareDepth:.2554,spareY:1.047,archLiners:true,
    body:[[-2.304,.74,.737],[-1.47955,1.08839,1.141],[0,.881,1.191],
      [1.47955,1.08839,1.075],[2.292,.56,1.103]],
    cabin:[[1.255,.8,-2.14,.88,.7872,1.335],[1.901,.624,-1.95,.34,.624,1.901]],
    windscreen:[1.31,.645,.933,1.901],
    roofline:[[.88,1.255],[.451,1.821],[.37,1.867],[-1.95,1.867],[-2.055,1.821],
      [-2.14,1.335],[-1.03,1.335],[-.943,1.300575]],
    sideGlass:[[.698,1.283],[.393,1.714],[-1.905,1.735],[-1.96,1.385],[-1.023,1.377],[-.923,1.323]],
    // 圆灯内侧横条及中央高位制动灯会偏移整组包围盒，光源和转向灯取主灯中心。
    headCenter:[.686,1.028,2.18363],rearIndicator:[.742,1.14,-2.18262]
  },
  wrxsti:vaShape(true),
  wrx:vaShape(false),
  // Nissan Pulsar GTI-R RNN14
  gtir:{
    // N14 three-door body, 3975 mm overall and 2430 mm axle spacing.
    rimColor:0xbfc3c6,sill:.175,frontSill:.16,sideTaper:.018,archLiners:true,
    headCenter:[.60,.55,1.985],rearIndicator:[.704,.736,-1.856],
    body:[[-1.945,.76,.922],[-1.605,.845,.943],[1.615,.845,.802],[2.03,.732,.735]],
    noseEdge:[[0,2.03],[.37,2.03],[.736,1.995],[.835,1.91]],
    rearProfile:{corner:.196,curve:[.48,.027],
      rows:[[.922,.063],[.61,.048],[.55,0],[.29,.012],[.175,.062]]},
    cabin:[[.832,.755,-1.87,.764,.75,.92],[1.364,.62,-1.43,.043,.65,1.37]],
    roofline:[[.764,.83],[.043,1.364],[-.68,1.385],[-1.43,1.37],[-1.87,.92]],
    glassRoof:[0,3],
    sideGlass:[[.634,.879],[.029,1.32],[-1.316,1.322],[-1.577,.984],[-1.54,.96]],
    // Fixed GTI-R high wing. Both supports sit on the tailgate within its width.
    spoiler:{z:-1.598,y:1.396,base:1.396,span:.698,rise:.082,chord:.18,sweep:.028,thickness:.018}
  },
  // 1997 年 8 月日规前期型。四视图、灯座与尾翼取点见 reference/blueprints/Honda-Civic-EK9。
  ek9:{
    mesh:ek9Mesh,rimColor:0xf1eee3,sill:.158,archLiners:true,paintRoughness:.48,
    body:[[-2.01,0,.588],[-1.5,.8475,.849],[1.48884,.8475,.71151],[2.17,0,.4995]],
    cabin:[[.846656,.78501,-1.48,.778,.78225,.95504],[1.36,.59199,-.861,-.186,.6082,1.355]],
    windscreen:[.894,.711,1.04,1.36,.535,.245],
    roofline:ek9Roofline,sideGlass:ek9SideGlass,
    headCenter:[.56,.591,1.938],rearIndicator:[.706,.772,-1.819]
  },
  // 1999 日规 AP1，开篷四视图 https://www.the-blueprints.com/blueprints/cars/honda/395/view/honda_s2000/
  s2000:roadsterShape({
    rimColor:0xb3bac2,sill:.143,frontSill:.182,sideTaper:.075,headIntensity:.46,
    halfWidth:.875,shoulder:.82,
    sections:[[-1.633,.949,.778],[-1.2,.958,.778],[-1.005,.948,.771],
      [.245,.877,.717],[1.2,.816,.745],[1.584,.73,.621]],
    tail:{z:-2.135,bend:.686,curve:[.323,.063],corner:.275,
      outline:[[.348,.693,.712],[.401,.695,.803],[.457,.696,.826],[.686,.705,.842],[.775,.723,.839],[.805,.767,.808]],
      rows:[[.899,.092],[.676,.056],[.627,0],[.379,.024],[.262,.103]]},
    nose:{z:2,bend:.596,curve:[.302,.065],corner:.215,
      outline:[[.385,.547,.569],[.442,.53,.621],[.596,.541,.673],[.698,.557,.693],[.737,.58,.691],[.753,.657,.68]],
      rows:[[.68,.19],[.491,0],[.182,.039]]},
    opening:.621,windscreenTop:[1.24,.569,-.161],windscreenFrame:.038,seat:-.523,hoop:1.1
  }),
  na6:naRoadster(false),
  na8:naRoadster(true),
  // 2020 欧规三门 Circuit Pack。按轴距标定侧视，估算前悬 805 mm、后悬 630 mm。
  gryaris:{
    mesh:grYarisMesh,roofline:grYarisRoofline,sideGlass:grYarisSideGlass,
    rimColor:0x565c64,roofColor:0x242930,blackMirrors:true,sill:.194,archLiners:true,
    headIntensity:.42,paintRoughness:.4,
    body:[[-1.91,.478,.531],[-1.28,.9025,.794],[1.28,.885,.816],[2.085,.55,.631]],
    cabin:[[.949,.815758,-1.092,.895,.75732,1.038],[1.455,.518,-1.092,-.201,.529,1.379]],
    windscreen:[1.021,.725,1.21,1.455],
    headCenter:[.6,.765,1.83285],rearIndicator:[.648,.951,-1.75475]
  },
  // 日规 86 GT Limited 与 GR86 RZ。玻璃和灯座分别按各代四视图标定。
  gt86:{
    mesh:gt86Mesh,roofline:gt86Roofline,sideGlass:gt86SideGlass,
    rimColor:0xc6c8c9,sill:.157,archLiners:true,headIntensity:.42,
    body:[[-2.11,.390,.584],[-1.285,.8875,.835985],[1.285,.8875,.782015],[2.13,.397,.509]],
    cabin:[[.793669,.842315,-1.475,.756,.751206,.968],[1.300,.570236,-.515,-.185,.576071,1.287]],
    windscreen:[.872,.732,.879,1.300],
    // 前期型的转向灯在前杠上，紧挨圆雾灯上沿。
    headCenter:[.667,.633,1.793447],frontIndicator:[.743,.405,1.82336],
    rearIndicator:[.538,.818,-1.937754],indicatorSize:[.09,.034]
  },
  // SE3P 四门车身，见 reference/blueprints/Mazda-RX-8-SE3P/docs/model.py。
  rx8:{
    mesh:rx8Mesh,roofline:rx8Roofline,sideGlass:rx8SideGlass,
    rimColor:0xc6c9cf,sill:.150,archLiners:true,headIntensity:.42,
    body:[[-2.255,.326,.644],[-1.35,.885,.853],[1.35,.885,.842],[2.18,.410,.547]],
    cabin:[[.867,.787,-1.650,.731,.761,.969],[1.340,.588,-.490,-.195,.574,1.309]],
    windscreen:[.868,.692,1.005,1.340],
    headCenter:[.651,.653,1.915472],frontIndicator:[.755,.678,1.796521],
    rearIndicator:[.751,.821,-2.013143],indicatorSize:[.082,.037]
  },
  gr86:{
    mesh:gr86Mesh,roofline:gr86Roofline,sideGlass:gr86SideGlass,
    rimColor:0x454b52,blackMirrors:true,sill:.153,archLiners:true,headIntensity:.42,
    body:[[-2.1125,.368,.623],[-1.2875,.8875,.84135],[1.2875,.8875,.74865],[2.1525,.43,.529]],
    // 车顶 1280 mm，含鲨鱼鳍 1310 mm。接触点取顶板。
    cabin:[[.808953,.833394,-1.415,.677,.749476,.970],[1.280,.581171,-.504,-.188,.581804,1.275]],
    windscreen:[.865,.731,.970,1.310],
    headCenter:[.631,.659,1.84861],rearIndicator:[.685,.825,-1.806296]
  },
  // 独立的 NHP10、NHW20、ZVW30 车壳和灯位。见 reference/blueprints/Toyota-Prius-NHW20/docs/model.py。
  hybrid12:{...hybrid12Shape,rimColor:0xc2c9ce,paintRoughness:.48},
  nhw20:{...nhw20Shape,rimColor:0xbbc3ca},
  liftback10:{...liftback10Shape,rimColor:0xa8afb7},
  // 四代飞度分别导出车壳、车窗和碰撞尺寸。见 reference/blueprints/Honda-Fit-GD3/docs/model.py。
  fit01:{...fit01Shape,rimColor:0xb9bfc6},
  fit08:{...fit08Shape,rimColor:0xc3c7cb},
  fit14:{...fit14Shape,rimColor:0xc3c7cb},
  fit20:{...fit20Shape,rimColor:0xc4cad1},
  city13:swiftShape(false),
  zc31s:swiftShape(true),
  // 2016 XA40 GX，四视图与导出脚本见 reference/blueprints/Toyota-RAV4-2016/。
  utility16:{
    mesh:rav4Mesh,rimColor:0xa4abb1,sill:.266,frontSill:.312,archLiners:true,
    body:[[-2.345,0,.616],[-1.651,.9225,1.175],[1.522,0.911431,0.953628],[2.26,0,.885]],
    cabin:[[1,.8484,-1.59,1.1,.7728,1.21],[1.635,.6198,-1.665,.145,.6378,1.585]],
    windscreen:[1.11,.72,1.165,1.685],roofline:rav4Roofline,sideGlass:rav4SideGlass,
    headCenter:[.62,.83,2.0844],rearIndicator:[.717,1.09,-2.166945]
  },
  // 三视图坐标和实车尺寸见 reference/车辆设计规范.md。轮轴中点为纵向原点。
  // 1993 年 5 月日规 JZA80 RZ，原厂选装尾翼。https://toyota.jp/ucar/catalog/brand-TOYOTA/car-SUPRA/199305/1000910/
  // https://drawingdatabase.com/wp-content/uploads/2015/07/Supra_MkIV.jpg
  gt93:{
    rimColor:0xadb3b8,sideTaper:.058,sill:.195,frontSill:.15,rockerHeight:.157,archLiners:true,archMargin:.026,
    body:[[-2.28,.68,.915],[-1.835,.905,.93,.155,.221],[.795,.905,.875,.107,.166],
      [1.293,.905,.847,.089,.138],[1.736,.905,.755,.049,.046],[2.24,.71,.54]],
    rearProfile:{curve:[.228,.073],corner:.243,followShoulder:true,
      rows:[[.915,.078],[.709,.054],[.655,0],[.397,.016],[.285,.092]]},
    noseSlope:[.065,.246],valanceInset:.028,
    noseEdge:[[0,2.24],[.425,2.24],[.618,2.18],[.765,2.077],[.868,1.996]],
    cabin:[[.875,.768,-1.835,.795,.75,.93],[1.275,.558,-.839,.015,.566,1.228]],
    roofline:[[.795,.875],[.033,1.204],[-.19,1.263],[-.409,1.275],[-.646,1.258],
      [-.878,1.22],[-1.835,.93]],
    glassRoof:[0,5],roofBevel:[.051,.026],glassBow:[.173,.092],rearGlassHalfWidth:.524,
    sideGlass:[[.644,.887],[.078,1.143],[-.132,1.194],[-.341,1.206],[-.564,1.187],
      [-.824,1.118],[-.969,1.052],[-.988,.994],[-.928,.952],[-.77,.932]],
    // 拱形翼从中央到支座的截面 [横向中心, 高, 半宽, 半厚, 后沿 Z, 前沿 Z]。
    wingArch:[[.298,1.211,0,.017,-2.175,-1.969],[.475,1.194,.007,.021,-2.155,-1.939],
      [.555,1.155,.016,.016,-2.105,-1.886],[.592,1.102,.023,.007,-2.053,-1.837],
      [.624,.91,.051,0,-2.011,-1.617]]
  },
  // JZX100  https://drawingdatabase.com/toyota-chaser-1996/，低翼与前杠按 1998 年 8 月目录。
  tour01:{
    rimColor:0xc1c3c2,sideTaper:.045,sill:.186,frontSill:.168,rockerHeight:.154,archLiners:true,archMargin:.023,
    body:[[-2.534,.689,.917],[-1.767,.8775,.963,.1015,.251],[.875,.8775,.905,.0855,.193],
      [1.398,.8775,.854,.0615,.142],[1.821,.8775,.778,.0285,.066],[2.181,.767,.648]],
    rearProfile:{corner:.246,followShoulder:true,
      rows:[[.917,.1],[.832,.071],[.712,.0655],[.615,.061],[.55,0],[.361,.019],[.236,.093]]},
    noseSlope:[.176,.115],valanceInset:.026,noseEdge:[[0,2.181],[.37,2.181],[.712,2.139],[.85,1.972]],
    cabin:[[.905,.792,-1.767,.875,.776,.963],[1.4,.604,-1.014,.297,.611,1.39]],
    roofline:[[.875,.905],[.336,1.294],[.207,1.363],[.022,1.393],[-.421,1.4],
      [-.827,1.396],[-1.023,1.368],[-1.767,.963]],
    glassRoof:[0,6],roofBevel:[.049,.026],glassBow:[.158,.082],
    sideGlass:[[.772,.92],[.349,1.233],[.194,1.316],[.045,1.343],[-.429,1.349],
      [-.754,1.341],[-.866,1.316],[-.993,1.219],[-1.196,.986],[-1.171,.97]],
    spoiler:{z:-2.339,y:.991,base:.893,span:.707,rise:.012,chord:.08,sweep:.097,thickness:.015}
  },
  // BCNR33  https://getoutlines.com/blueprints/16307/1995-nissan-skyline-gt-r-r33-coupe-blueprints
  sport95:{
    rimColor:0xa7aab0,sideTaper:.054,sill:.252,frontSill:.146,rockerHeight:.148,archLiners:true,archMargin:.022,
    body:[[-2.366,.733,1.021],[-1.775,.89,1.033,.124,.268],[.746,.89,.938,.113,.203],
      [1.312,.89,.888,.077,.16],[1.819,.89,.804,.045,.087],[2.309,.784,.668]],
    rearProfile:{corner:.234,followShoulder:true,
      rows:[[1.021,.128],[.927,.096],[.765,.079],[.707,.072],[.65,0],[.499,.005],[.322,.091]]},
    noseSlope:[.168,.089],valanceInset:.034,noseEdge:[[0,2.309],[.399,2.309],[.693,2.257],[.865,2.013]],
    cabin:[[.938,.761,-1.775,.746,.766,1.033],[1.36,.554,-.897,.184,.572,1.303]],
    roofline:[[.746,.938],[.245,1.267],[.127,1.325],[-.124,1.357],[-.384,1.36],
      [-.69,1.346],[-.902,1.309],[-1.775,1.033]],
    glassRoof:[0,6],roofBevel:[.057,.031],glassBow:[.193,.073],
    sideGlass:[[.641,.958],[.204,1.223],[.047,1.272],[-.163,1.284],[-.41,1.28],
      [-.614,1.246],[-.863,1.151],[-1.079,1.041],[-1.093,1.024],[-1.024,1.016]],
    spoiler:{z:-2.104,y:1.168,base:1.006,span:.777,rise:.004,chord:.114,sweep:.357,thickness:.018}
  },
  // W211 E55 AMG  https://getoutlines.com/blueprints/3404/2003-mercedes-benz-e-class-w211-e-55-amg-sedan-blueprints
  saloon03:{
    rimColor:0xd4d6d5,sideTaper:.067,sill:.182,frontSill:.147,rockerHeight:.151,archLiners:true,archMargin:.023,
    body:[[-2.551,.706,.976],[-1.882,.911,1.017,.147,.261],[.72,.911,.951,.119,.22],
      [1.412,.911,.879,.055,.158],[1.852,.911,.818,.028,.112],[2.267,.787,.718]],
    rearProfile:{curve:[.355,.077],corner:.274,followShoulder:true,
      rows:[[.976,.121],[.927,.095],[.756,.0814],[.638,.072],[.569,0],[.389,.018],[.249,.112]]},
    noseSlope:[.224,.178],valanceInset:.038,noseEdge:[[0,2.267],[.366,2.267],[.652,2.198],[.873,2.067]],
    cabin:[[.951,.792,-1.882,.72,.764,1.017],[1.43,.58,-1.142,-.08,.595,1.392]],
    roofline:[[.72,.951],[.15,1.302],[-.044,1.381],[-.385,1.426],[-.645,1.43],
      [-.971,1.41],[-1.204,1.354],[-1.882,1.017]],
    glassRoof:[0,6],roofBevel:[.057,.032],glassBow:[.15,.096],
    sideGlass:[[.6,.972],[.175,1.223],[-.051,1.305],[-.279,1.35],[-.55,1.363],
      [-.848,1.347],[-1.048,1.303],[-1.231,1.212],[-1.351,1.101],[-1.365,1.045]]
  },
  // Crown Majesta UZS186 前期 C-type。主要侧面、平面和端面比例按车型目录尺寸及 reference/blueprints/Toyota-Crown-Majesta-S180 四视线稿复核。
  majesta04:{
    rimColor:0xbfc3c4,sill:.17,frontSill:.18,sideTaper:.058,archLiners:true,archMargin:.024,
    body:[[-2.475,.62,.694],[-2.12,.868,.965],[-1.72,.8975,1.01],[-1.425,.8975,.985],
      [.98,.8975,.938],[1.425,.8975,.884],[1.91,.887,.842],[2.475,.65,.716]],
    rearProfile:{corner:.31,followShoulder:true,
      rows:[[1.01,.088],[.884,.088],[.76,.06],[.625,0],[.34,.018],[.25,.105],[.17,.105]]},
    noseSlope:[.205,.13],valanceInset:.045,
    noseEdge:[[0,2.475],[.37,2.475],[.63,2.448],[.79,2.31],[.855,2.10]],
    cabin:[[.938,.789,-1.72,.98,.763,1.01],[1.465,.558,-1.13,.125,.552,1.415]],
    roofline:[[.98,.938],[.53,1.19],[.20,1.412],[-.15,1.452],[-.52,1.465],[-.91,1.44],[-1.13,1.415],[-1.72,1.01]],
    glassRoof:[0,6],roofBevel:[.054,.028],glassBow:[.16,.084],
    sideGlass:[[.839,1.015],[.51,1.178],[.18,1.379],[-.14,1.417],[-.53,1.431],[-.91,1.406],[-1.095,1.377],[-1.257,1.278],[-1.361,1.14],[-1.33,1.056]]
  },
  // 2008 Corolla Ascent ZRE152R，前期三厢。侧视按轴距 2600，正、后视按车宽 1760 mm。
  // https://www.the-blueprints.com/blueprints/cars/toyota/23309/view/toyota_corolla_sedan_2007/
  // https://www.carsales.com.au/research/toyota/corolla/2008/ascent/3e282d7d-dfd2-4eb8-9759-0c26d2d5b086/
  sedan05:{
    rimColor:0xb9bfc3,sill:.181,frontSill:.197,sideTaper:.061,archLiners:true,paintRoughness:.41,
    fenderLine:.965,headIntensity:.54,
    body:[[-2.32,.654,1.079],[-1.79,.88,1.079,.049,.114],
      [-1.493,.87933,1.068,.049,.114],[1.147,.8736,.974,.049,.114],
      [1.414,.8728,.951,.0447,.104],[1.725,.86878,.888,.046,.107],[2.22,.76,.736]],
    rearProfile:{corner:.346,
      rows:[[1.079,.127],[.965,.091],[.717,.105],[.624,0],[.333,.014],[.268,.117]]},
    noseSlope:[.221,.135],valanceInset:.057,
    noseEdge:[[0,2.22],[.385,2.22],[.52,2.19],[.732,2.079],[.812,1.966],[.844,1.837]],
    cabin:[[.974,.788,-1.79,1.147,.75,1.079],[1.475,.584,-1.119,.088,.599,1.393]],
    roofline:[[1.147,.974],[.357,1.391],[.16,1.447],[-.29,1.475],
      [-.817,1.457],[-1.119,1.393],[-1.79,1.079]],
    glassRoof:[0,5],roofBevel:[.057,.026],
    sideGlass:[[.948,.993],[.329,1.319],[.149,1.366],[-.269,1.388],[-.819,1.367],
      [-.986,1.323],[-1.087,1.242],[-1.164,1.121],[-1.154,1.078],[-.112,1.037]]
  },
  // 侧面由轮心和接地线定标，前后轮廓和玻璃取自车辆设计规范中的三视图。
  // nose、tailgate 按 [高度, 纵向位置] 自上而下排列。corner 为平面半宽、转角半宽及两级退距。
  // arch 分前后轴记拱口半长、拱顶高度、轮眉宽度、前后拱脚高度。
  // 2015 澳规 GUN126R SR5 双排四驱。按 Outlines 28405 的轮心、接地线和车宽定标。
  pickup15:{
    rimColor:0x858d93,sill:.355,frontSill:.421,archLiners:true,flank:.866,paintRoughness:.46,
    body:[[-2.7875,.809,.656],[-2.55,.9275,1.294],[-.99,.9275,1.294],[1.089,.9275,1.292],[2.344,.83,1.086],[2.5425,.717,.802]],
    cabin:[[1.222,.844,-1.015,1.089,.844,1.256],[1.815,.711,-.86,.268,.711,1.785]],
    bed:[.764,-2.545,-1.121,.866],
    nose:{rows:[[1.086,2.344],[.836,2.418],[.802,2.5425],[.421,2.401]],corner:[.286,.754,.205,.252]},
    tailgate:{rows:[[1.294,-2.67],[.752,-2.648],[.724,-2.7875],[.548,-2.7875],[.513,-2.758]],corner:[.65,.806,.018,.094]},
    arch:[[.452,.866,.131,.421,.41],[.45,.864,.125,.41,.451]],
    roofline:[[1.089,1.292,.149,.795,.07],[.438,1.69,.051,.679],[.26,1.758,.026,.651,.04],
      [.036,1.815,0,.636,.062],[-.782,1.811,0,.635,.059],[-.888,1.778,-.032,.647,.032],
      [-.949,1.709,-.036,.654,.027],[-.982,1.283,-.023,.71],[-1.015,1.256,-.012,.754]],
    glassRoof:[0,6],
    sideGlass:[[.977,1.277],[.444,1.613],[.265,1.682],[-.641,1.704],[-.811,1.673],[-.84,1.589],[-.665,1.315],[.856,1.248]]
  },
  // GDH201V。丰田《HiAce》标准顶图，p.39 正面，p.54 侧面和车尾。
  hiace200:{
    rimColor:0xbac0c5,sill:.276,frontSill:.337,archLiners:true,flank:.832,
    body:[[-2.36,.765,.507],[-2.269,.8475,1.249],[2.046,.8475,1.355],[2.272,.81,1.061],[2.335,.73,.555]],
    cabin:[[1.246,.823,-2.223,1.989,.823,1.251],[1.98,.732,-2.101,1.234,.732,1.956]],
    nose:{outerCrease:true,rows:[[1.304,2.212],[1.221,2.265],[1.053,2.304],[.808,2.324],[.555,2.335],[.337,2.321]],corner:[.505,.749,.024,.153]},
    tailgate:{rows:[[1.249,-2.345],[.541,-2.34],[.507,-2.36],[.352,-2.347]],corner:[.678,.761,.014,.076]},
    arch:[[.397,.791,.137,.302,.276],[.396,.778,.135,.276,.284]],
    roofline:[[1.989,1.364,.134,.771,.118],[1.935,1.381,.112,.746],[1.432,1.836,.05,.69],[1.296,1.91,.023,.677,.023],
      [1.126,1.97,0,.642,.042],[.684,1.98,0,.635,.031],[-2.084,1.977,0,.636,.029],
      [-2.165,1.949,-.036,.654,.033],[-2.183,1.855,-.092,.661,.02],[-2.223,1.251,-.103,.717]],
    glassRoof:[1,2,8],
    sideGlass:[[1.855,1.307],[1.786,1.408],[1.369,1.756],[1.26,1.805],[1.148,1.823],[-1.971,1.836],
      [-2.035,1.791],[-2.084,1.338],[-2.062,1.276],[.252,1.276],[.48,1.289],[.864,1.388],[1.76,1.29]]
  },
  van20:{
    windscreenChamfer:.055,
    rimColor:0xc4c9c9,sill:.21,frontSill:.258,archLiners:true,flank:.956,
    body:[[-2.71,.903,.4],[-2.598,.975,1.206],[1.695,.975,1.283],[2.304,.844,1.168],[2.555,.765,.801]],
    cabin:[[1.105,.933,-2.531,1.695,.937,1.218],[1.99,.85,-2.427,.69,.85,1.968]],
    shortBonnet:{mid:[.852,1.243,1.942],edge:[.956,1.162,2.006]},
    nose:{rows:[[1.168,2.304],[1.062,2.451],[.892,2.523],[.801,2.555],[.258,2.542]],corner:[.563,.859,.056,.189]},
    tailgate:{rows:[[1.218,-2.647],[.462,-2.675],[.415,-2.71],[.254,-2.687]],corner:[.767,.879,.012,.084]},
    arch:[[.403,.788,.112,.23,.21],[.401,.779,.108,.21,.228]],
    roofline:[[1.695,1.283,.114,.848,.044],[.869,1.861,.067,.781],[.692,1.945,.035,.762,.034],
      [.542,1.972,.011,.741,.023],[.282,1.99,0,.746,.036],[-2.413,1.988,0,.745,.037],
      [-2.47,1.947,-.031,.76,.032],[-2.486,1.861,-.076,.767,.024],[-2.531,1.248,-.069,.797]],
    glassRoof:[0,7],
    sideGlass:[[1.534,1.267],[1.454,1.328],[.837,1.773],[.628,1.846],[.31,1.869],[.29,1.785],[.32,1.403],[.382,1.342],[1.442,1.261]]
  },
  f45tourer:{
    // 前期五门，轮廓和弧面玻璃均取自 reference/blueprints/BMW-F45-218i/docs/model.py。
    mesh:f45Mesh,rimColor:0xb7bfc6,sill:.199,archLiners:true,headIntensity:.42,
    body:[[-2.157,.373,.51],[-1.542738,.888042,1.002137],[1.446753,.9,.852662],[2.185,0,.548]],
    cabin:[[.917393,.833085,-1.556115,1.141498,.753632,1.103978],
      [1.518669,.606898,-.924266,-.087883,.60499,1.514763]],
    windscreen:[1.055293,.661081,1.285,1.555],
    roofline:[[1.141498,.917393],[1.194323,1.044432],[.305782,1.435329],[.245271,1.444767],
      [-.087883,1.518669],[-.924266,1.514763],[-1.473426,1.461596],[-1.757083,1.444387],
      [-1.606647,1.386633],[-1.896619,1.118079],[-1.556115,1.103978]],
    sideGlass:[[.975,.977],[.93,1.064],[.362,1.365],[.006,1.458],[-.927,1.458],
      [-1.24,1.377],[-1.449,1.245],[-1.31,1.134]]
  },
  f60jcw:{
    // F60 Countryman JCW. Upright greenhouse, short overhangs and broad wheel arches follow the 2019 body dimensions.
    roofColor:0x20242a,rimColor:0x25292e,sill:.204,sideTaper:0,roundedArches:true,headIntensity:.52,
    body:[[-2.1495,.43,.525],[-1.62,.891,.965],[-1.335,.911,.932],[1.335,.911,.875],[1.72,.904,.843],[2.1495,.55,.578]],
    cabin:[[.943,.851,-1.62,1.012,.82,.965],[1.557,.638,-.91,-.105,.632,1.548]],
    windscreen:[1.012,.675,1.30,1.557],
    roofline:[[1.012,.943],[1.125,1.025],[.48,1.451],[.34,1.535],[.18,1.557],[-.89,1.548],[-1.34,1.507],[-1.55,1.455],[-1.62,.965]],
    glassRoof:[0,7],
    sideGlass:[[.888,.981],[.76,1.112],[.36,1.399],[.17,1.469],[-.79,1.469],[-1.15,1.414],[-1.39,1.292],[-1.43,1.197],[-1.34,1.064]]
  },
  r1:motorcycleShape('r1'),
  cf450sr:motorcycleShape('cf450sr'),
  zx820rr:motorcycleShape('zx820rr'),
  mt03:motorcycleShape('mt03'),
  mtb:mtbShape(),
  monkey125:motorcycleShape('monkey125'),
  mc22:motorcycleShape('mc22'),
  sv650:motorcycleShape('sv650'),
  gsxr750:motorcycleShape('gsxr750'),
  vstrom650:motorcycleShape('vstrom650'),
  fv2653:shogunShape('fv2653',1.19,0xb9c1c7),
  fp1640:shogunShape('fp1640',1.16),
  campervan:sprinterShape(),
  // Enviro200 nominal 11.5 m envelope, with NZ left-side boarding layout.
  bus:{enviro200Mesh,...commercialShape('bus',{belt:1.05,screen:184,roofFront:300,roofEnd:11350,cab:11397,
    glassTop:2.32,sill:.245,rim:0xb7bdc2})},
  logtruck:shogunShape('logtruck',1.2),
  stocktruck:shogunShape('stocktruck'),
  milktruck:shogunShape('milktruck',1.4),
  containertruck:commercialShape('containertruck',{belt:nnrY(375),screen:nnrX(118),
    roofFront:nnrX(176),roofEnd:nnrX(383),cab:nnrX(403),glassTop:nnrY(239),
    cabTop:nnrY(212),sill:nnrY(545),loadEnd:nnrTail,rim:0xa4aaa9}),
  tractor:tractorShape()
};

function tractorShape(){
  const d=commercialDimensions.tractor,axle=d.base/2000,w=d.width/2000,h=d.height/1000;
  // BCS Strike 35 HY side view at 1420 px. Align each section to its
  // dimension line rather than applying a single scale to the whole drawing.
  const z=x=>x<530?axle+(530-x)*d.front/127000:
    x<=866?axle-(x-530)*d.base/336000:-axle-(x-866)*d.rear/171000;
  const hoop=z(641),hood=z(458);
  return {
    commercial:{tractor:true},sill:d.clearance/1000,archLiners:true,rimColor:0xc9cccb,
    body:[[z(1037),.12,.39],[z(946),w,.98],[z(785),w,1.01],[hood,.225,1.02],[z(403),.145,.61]],
    // The open station has no glass. The hoop and beacon set the high point.
    cabin:[[1.17,.38,z(929),hoop,.38,1.17],[h,.38,hoop-.034,hoop+.034,.38,h]],
    roofline:[[hoop,1.17],[hoop+.034,h],[hoop-.034,h],[z(929),1.17]],glassRoof:[]
  };
}

for(const [type,fit] of Object.entries(rearWingFits))CAR_SHAPES[type].wingFit=fit;
export { CAR_SHAPES };
