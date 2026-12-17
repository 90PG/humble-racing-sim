'use strict';
import {f458ItaliaMesh,f458SpecialeMesh} from './f458-mesh.mjs';
import {f45Mesh} from './f45-mesh.mjs';
import {g80Mesh} from './g80-mesh.mjs';
import {dc5Mesh,dc5Roofline,dc5SideGlass} from './dc5-mesh.mjs';
import {e90Mesh} from './e90-mesh.mjs';
import {e90323Mesh} from './e90-323i-mesh.mjs';
import {eg6Mesh,eg6Roofline,eg6SideGlass} from './eg6-mesh.mjs';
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
    ...(id==='bus'?[]:[[front-.19,w,1.09]]),[front,w-.09,id==='bus'?belt-.08:.96]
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

// NNR D34, Isuzu Australia drawing p.5. Anchor the two ends of the 4300 mm
// box inside the overall length by the unlabelled margins on the drawing.
const nnr=commercialDimensions.containertruck;
const nnrTail=(nnr.length-nnr.box.length)*(1187-1182)/((423-107)+(1187-1182));
const nnrX=x=>(x-107)*nnr.length/(1187-107);
const nnrY=y=>(606-y)*nnr.height/(606-92)/1000;

// 敞篷车在后舱壁和风挡根部各留一个截面。座舱内沿、风挡和车身共用边界。
// windscreenTop 为外框高度、半宽和上角 Z。seat 为座椅中心 Z，hoop 为防滚架顶高。
function roadsterShape({opening,windscreenTop,tail,nose,sections,shoulder,halfWidth,...shape}){
  // 截面依次给出纵向位置、上沿高度、腰线高度和可选的收腰量。肩面按相同斜率内收，
  // 让每段的两个三角形共面。后轴到灯角的腰线等高，肩面不中断。
  // NC 的轮眉从侧板外扩到标称车宽。
  const waist=Math.max(...sections.map(row=>row[2]));
  const side=sections.map(([z,y,h,inset=0])=>[
    z,halfWidth-(waist-h)*shape.sideTaper-inset,y,(y-h)*shoulder,y-h
  ]);
  const [,,[back,rw,ry,ri],[cowl,fw,fy,fi]]=side;
  const [height,wide,top]=windscreenTop;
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
    opening:.612,windscreenTop:[1.24,.545,-.047],windscreenFrame:.038,seat:-.473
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
  // E82，BMW 1 Series Coupé 第 21 页标注前后悬 751 / 949 mm。135i 用较低的车高和 M 风格前杠。
  // https://www.auto-brochures.com/makes/BMW/1%20Series/BMW_US%201SeriesCoupe_2008.pdf#page=21
  e82135i:{
    rimColor:0xb6bcc4,sill:.176,frontSill:.198,sideTaper:.096,archLiners:true,paintRoughness:.4,
    headIntensity:.54,
    body:[[-2.279,.486,1.037],[-1.726,.827,1.035,.05,.125],
      [-1.46,.874,1.031,.0453,.121],[.755,.871,.988,.048,.12],
      [1.45998,.864,.917,.049,.137],[1.732,.848,.875,.04,.15],[2.081,.71,.765]],
    rearProfile:{recess:.036,
      plan:notchbackPlan([[.341,0],[.486,.022],[.66,.145],[.758,.313]],[.176,.581,.7,.455,1.77]),
      deck:{glassEdge:[[0,1.057,-1.795],[.35,1.056,-1.753],[.612,1.068,-1.632]]},
      rows:[[1.037,.072],[.91,.101],[.687,.074],[.628,0],[.372,.016],[.235,.148]]},
    noseProfile:{
      z:2.081,bend:.692,lean:-.23,curve:[.326,.129],corner:.291,
      outline:[[.352,.589,.674,.37],[.393,.58,.733,.405],[.537,.58,.762,.495],
        [.608,.579,.765],[.692,.598,.746],[.773,.683,.713,.788]],
      rows:[[.765,.114],[.529,.078]],
      bumper:[[.28,0],[.533,.09],[.713,.211],[.841,.343]],inset:.037
    },
    screenPlan:[.154,.075,.077],
    cabin:[[.988,.745,-1.726,.755,.706,1.035],[1.408,.557,-1.123,.147,.567,1.305]],
    roofline:[[.755,.988],[.147,1.312],[-.094,1.38],[-.464,1.408],
      [-.826,1.393],[-1.123,1.317],[-1.632,1.068],[-1.726,1.035]],
    roofBevel:[.057,.024],glassRoof:[0],
    sideGlass:[[.625,1.013],[.227,1.205],[.047,1.274],[-.213,1.322],[-.534,1.335],
      [-.806,1.312],[-1.035,1.245],[-1.205,1.148],[-1.252,1.088],[-1.201,1.035]]
  },
  e87120i:{
    rimColor:0xb5bac1,sill:.158,frontSill:.158,bumperInset:.103,archLiners:true,frontInset:0,sideTaper:.067,
    body:[[-2.144,.755,.95],[-1.846,.874,.992],[1.78,.874,.826],[2.095,.729,.694]],
    rearProfile:{curve:[.46,.034],corner:.173,
      rows:[[.95,.068],[.906,.046],[.658,.061],[.603,0],[.342,.018],[.158,.103]]},
    noseSlope:[.185,.069],noseEdge:[[0,2.095],[.33,2.095],[.56,2.066],[.701,2.015],[.836,1.887]],
    cabin:[[.874,.741,-2.006,.686,.722,.967],[1.421,.615,-1.57,.067,.625,1.388]],
    roofline:[[.686,.874],[.067,1.361],[-.61,1.421],[-1.57,1.388],[-2.006,.967]],
    glassRoof:[0,3],
    sideGlass:[[.573,.904],[.025,1.313],[-.583,1.37],[-1.451,1.333],[-1.62,1.102],[-1.521,.99]]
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
  gti7:{
    rimColor:0x777f89,sill:.141,frontSill:.141,bumperInset:.06,frontInset:0,sideTaper:.064,archLiners:true,
    body:[[-2.0985,.766,.989],[-1.751,.8995,1.003],[1.76,.8995,.796],[2.1695,.788,.69]],
    noseEdge:[[0,2.1695],[.477,2.1695],[.731,2.099],[.841,1.979],[.879,1.906]],
    cabin:[[.834,.787,-1.9965,1.076,.765,.989],[1.442,.624,-1.604,.29,.645,1.403]],
    roofline:[[1.076,.834],[.284,1.322],[-.025,1.409],[-.658,1.442],[-1.59,1.404],
      [-1.856,1.37],[-1.745,1.318],[-1.9965,.989]],
    glassRoof:[0,6],
    sideGlass:[[.953,.859],[.215,1.292],[-.062,1.364],[-.64,1.386],[-1.136,1.354],
      [-1.298,1.056],[-1.269,.984]]
  },
  prado14:{
    rimColor:0xb8bdc0,sill:.255,bumperInset:.067,frontInset:.145,sideTaper:.105,archLiners:true,archGap:.104,flare:.063,
    body:[[-2.47,.84,1.161],[-1.99,.945,1.211],[1.996,.945,1.089],[2.29,.849,.978]],
    cabin:[[1.116,.819,-2.382,1.035,.821,1.168],[1.85,.715,-2.127,.46,.727,1.83]],
    roofline:[[1.035,1.116],[.46,1.824],[-.074,1.85],[-2.127,1.83],[-2.382,1.168]],
    glassRoof:[0,3],rearPillar:-2.165
  },
  evo3:{
    rimColor:0xc3c1b7,sill:.145,bumperInset:.065,frontInset:.037,sideTaper:.036,archLiners:true,
    body:[[-2.13,.769,.946],[-1.741,.85,.967],[1.697,.85,.8],[2.18,.763,.652]],
    cabin:[[.838,.724,-1.599,.868,.718,.958],[1.42,.564,-.943,.13,.584,1.42]],
    roofline:[[.868,.838],[.13,1.397],[-.943,1.42],[-1.599,.958]],
    glassRoof:[0,2],rearPillar:-1.29,wing:[-1.993,1.267,.314]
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
    rimColor:0x7c8891,
    sill:.20,
    body:[[-2.500,.79,.72],[-1.95,.983,.85],[1.95,.983,.85],[2.463,.73,.51]],
    bumperInset:.19,sideTaper:0,archLiners:true,
    cabin:[[.823,.757,-1.89,.85,.697,.864],[1.366,.608,-.68,.23,.560,1.378]],
    roofline:[[.85,.842],[.11,1.366],[-.79,1.378],[-1.89,.83]],
    glassRoof:[0,2]
  },
  // 原型参考：Ford Bronco
  broncoraptor:{
    rimColor:0x9a9b95,
    sill:.37,spareDepth:.3374,archLiners:true,sideTaper:0,
    body:[[-2.222,.95,1.12],[-2.065,1.10363,1.14],[2.065,1.10363,1.14],[2.292,.955,1.046]],
    cabin:[[1.12,.833,-2.018,1.002,.855],[1.889,.788,-1.966,.509,.811,1.901]],
    roofline:[[1.002,1.13],[.509,1.889],[-1.98,1.901],[-2.018,1.13]],
    glassRoof:[0],
    roofColor:0x2d3136
  },
  // 原型参考：Subaru WRX STI（VA）
  wrxsti:{
    rimColor:0xd9ae56,headIntensity:.48,
    sill:.21,frontSill:.174,bumperInset:.081,frontInset:0,sideTaper:.012,
    archLiners:true,rockerHeight:.15,
    body:[[-2.36,.767,1.021],[-1.86,.8975,1.052],[1.85,.8975,.794],[2.235,.758,.726]],
    noseEdge:[[0,2.235],[.406,2.235],[.696,2.173],[.862,1.939]],
    cabin:[[.85,.78,-1.854,1.001,.753,1.048],[1.437,.628,-.941,.085,.631,1.46]],
    roofline:[[1.001,.85],[.178,1.363],[-.074,1.441],[-.539,1.46],[-.941,1.436],
      [-1.192,1.366],[-1.854,1.048]],
    glassRoof:[0,5],
    sideGlass:[[.855,.901],[.153,1.319],[-.105,1.391],[-.544,1.409],[-.95,1.372],
      [-1.32,1.22],[-1.292,1.079],[-1.168,1.048]]
  },
  // Nissan Pulsar GTI-R RNN14
  gtir:{
    rimColor:0xbfc3c6,sill:.175,frontSill:.16,sideTaper:.018,archLiners:true,
    body:[[-1.945,.76,.922],[-1.605,.845,.943],[1.615,.845,.802],[2.03,.732,.735]],
    noseEdge:[[0,2.03],[.37,2.03],[.736,1.995],[.835,1.91]],
    rearProfile:{corner:.196,curve:[.48,.027],
      rows:[[.922,.063],[.61,.048],[.55,0],[.29,.012],[.175,.062]]},
    cabin:[[.832,.755,-1.87,.764,.75,.92],[1.364,.62,-1.43,.043,.65,1.37]],
    roofline:[[.764,.83],[.043,1.364],[-.68,1.385],[-1.43,1.37],[-1.87,.92]],
    glassRoof:[0,3],
    sideGlass:[[.634,.879],[.029,1.32],[-1.316,1.322],[-1.577,.984],[-1.54,.96]]
  },
  // 原型参考：Honda Civic Type R EK9
  ek9:{
    rimColor:0xf1eee3,sill:.166,frontSill:.166,sideTaper:.048,archLiners:true,
    body:[[-2.055,.723,.93],[-1.71,.8475,.945],[1.69,.8475,.709],[2.125,.71,.605]],
    noseSlope:[.159,.096],
    noseEdge:[[0,2.125],[.305,2.113],[.552,2.066],[.727,1.991],[.834,1.866]],
    rearShoulder:[.65,.275],
    rearProfile:{corner:.211,curve:[.455,.052],
      rows:[[.93,.097],[.806,.077],[.59,.043],[.523,0],[.28,.015],[.166,.087]]},
    cabin:[[.766,.747,-1.915,.97,.724,.922],[1.302,.592,-1.222,.06,.602,1.323]],
    roofline:[[.97,.768],[.39,1.147],[.06,1.302],[-.242,1.352],[-.79,1.36],
      [-1.222,1.323],[-1.47,1.209],[-1.915,.922]],
    glassRoof:[0,1,5,6],
    sideGlass:[[.817,.825],[.338,1.116],[.008,1.27],[-.268,1.305],[-.88,1.309],
      [-1.109,1.26],[-1.33,1.131],[-1.389,1.036],[-1.355,.986],[-1.24,.961]]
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
  // 1993 日规 NA8C S Special，按同代开篷图校准。https://getoutlines.com/blueprints/3201/1995-mazda-mx-5-miata-cabriolet-blueprints
  na8:roadsterShape({
    rimColor:0xc8c6bb,sill:.138,frontSill:.183,sideTaper:.076,headIntensity:.51,
    halfWidth:.8375,shoulder:.76,nose:[1.9515,.614,.484],
    sections:[[-1.544,.811,.692],[-1.1325,.826,.692],[-.871,.797,.664],
      [.419,.765,.638],[1.1325,.745,.695],[1.525,.661,.595]],
    tail:{z:-2.0035,bend:.607,curve:[.301,.044],corner:.229,
      outline:[[.336,.611,.658],[.391,.566,.706],[.607,.569,.706],[.678,.576,.699],[.724,.601,.661]],
      rows:[[.777,.101],[.503,.072],[.454,0],[.302,.012],[.216,.062]]},
    noseEdge:[[0,1.9515],[.321,1.9515],[.566,1.905],[.714,1.832],[.8,1.698]],
    noseSlope:[.032,.071],valanceInset:.104,
    opening:.594,windscreenTop:[1.19,.568,-.023],windscreenFrame:.037,seat:-.423
  }),
  // 首代三门 GR Yaris：前悬 830 mm、后悬 605 mm，锻造碳纤维车顶向尾门收低。
  gryaris:{
    rimColor:0x565c64,
    sill:.145,bumperInset:.085,frontInset:.04,roofColor:0x242930,headIntensity:.42,
    // 横截面：[纵向位置，翼子板半宽，机盖/腰线高度，肩面宽度]。肩面统一按 2:1 下斜。
    body:[
      [-1.885,.774,.773,.051],[-1.70,.864,1.04,.082],
      [-1.30,.9025,1.045,.091],[-.74,.873,1.04,.104],
      [.42,.845,1.04,.095],[1.03,.873,1.04,.094],
      [1.51,.880,.944,.088],[1.76,.852,.821,.084],
      [2.11,.744,.681,.057]
    ],
    cabin:[[1.04,.733,-1.70,1.03,.735,1.04],[1.455,.607,-1.20,.10,.592,1.352]],
    roofline:[[1.03,1.04],[.38,1.40],[.10,1.455],[-.79,1.415],[-1.20,1.352],[-1.70,1.04]],
    glassRoof:[0,4]
  },
  // GR86：长车头、紧凑座舱和短尾，后翼子板与行李厢盖上沿外扩。
  gr86:{
    rimColor:0x515962,
    sill:.143,bumperInset:.07,frontInset:.102,archLiners:true,headIntensity:.42,
    body:[[-2.1175,.803,.817],[-1.6875,.8875,.861],[1.696,.86,.715],[2.1475,.746,.551]],
    cabin:[[.752,.704,-1.65,.68,.685,.858],[1.310,.566,-.63,-.10,.548,1.277]],
    roofline:[[.68,.756],[-.10,1.310],[-.69,1.275],[-1.65,.863]],
    glassRoof:[0,2]
  },
  hybrid12:{
    rimColor:0xc2c9ce,sideTaper:0,sill:.16,archGap:.045,archLiners:true,
    body:[[-1.94,.762,1.03],[-1.71,.8475,1.06],[1.26,.8475,.873],[1.76,.8475,.748],[2.055,.72,.61]],
    cabin:[[.873,.731,-1.9,1.26,.734,1.038],[1.445,.606,-.77,.11,.615,1.445]],
    roofline:[[1.26,.873],[.43,1.344],[.11,1.427],[-.77,1.445],[-1.31,1.376],[-1.9,1.038]],glassRoof:[0,1,4],rearPillar:-1.455
  },
  liftback10:{
    rimColor:0xa8afb7,sideTaper:0,sill:.152,archGap:.05,archLiners:true,
    body:[[-2.19,.8,1.065],[-1.89,.8725,1.065],[1.37,.8725,.88],[1.93,.8725,.74],[2.27,.763,.635]],
    cabin:[[.88,.76,-2.15,1.37,.764,1.065],[1.49,.625,-.62,-.023,.64,1.47]],
    roofline:[[1.37,.88],[.41,1.394],[-.023,1.49],[-.62,1.47],[-2.115,1.157],[-2.15,1.065]],glassRoof:[0,1,3,4],rearPillar:-1.68
  },
  // 本田 Fit 四代,外形按 reference/fit-real 三视图取点:侧视轮廓按轮心标定,
  // 全长/车高按目录归一,正视宽度按俯视图等比。见 reference/fit-real/测量取点.md。
  // roofline 每站为 [中线 z, 高度, 玻璃半宽, 侧窗下缘, 侧窗上缘]。
  // 两端接机盖和尾门。侧窗前后端点独立于风挡，保留三角窗轮廓。
  fit01:{
    fit:'GD',rimColor:0xb9bfc6,sill:.17,archLiners:true,
    body:[[-1.870,.61,.79],[-1.635,.8375,.83],[1.635,.8375,.792],[1.960,.60,.676]],
    cabin:[[.972,.79,-1.766,1.19],[1.53,.61,-1.36,.35]],
    roofline:[[1.19,.972,.735],[.94,1.105,.698,.902,1.004],[.55,1.337,.648,.932,1.234],
      [.35,1.432,.614,.946,1.323],[.06,1.498,.598,.963,1.396],[-.44,1.53,.59,.998,1.434],
      [-.96,1.517,.59,1.036,1.423],[-1.392,1.47,.603,1.106,1.361],
      [-1.49,1.425,.61],[-1.766,1.038,.704]],
    glassRoof:[0,3,8,9]
  },
  fit08:{
    fit:'GE',rimColor:0xc3c7cb,sill:.17,archLiners:true,
    body:[[-1.890,.66,.765],[-1.662,.85,.862],[1.662,.85,.855],[2.030,.62,.728]],
    cabin:[[.984,.80,-1.797,1.25],[1.53,.61,-1.34,.23]],
    roofline:[[1.25,.984,.742],[1.06,1.081,.71,.89,.982],[.68,1.277,.663,.923,1.166],
      [.26,1.439,.617,.95,1.325],[-.14,1.516,.596,.99,1.411],[-.56,1.53,.59,1.026,1.448],
      [-1.01,1.518,.594,1.072,1.425],[-1.46,1.464,.61,1.166,1.339],
      [-1.545,1.407,.618],[-1.797,1.027,.708]],
    glassRoof:[0,3,8,9]
  },
  fit14:{
    fit:'GK',rimColor:0xc3c7cb,sill:.157,archLiners:true,
    body:[[-1.910,.65,.835],[-1.678,.85,.94],[1.678,.85,.747],[2.080,.64,.665]],
    cabin:[[1.012,.80,-1.83,1.30],[1.525,.60,-1.35,.19]],
    roofline:[[1.30,1.012,.744],[1.066,1.115,.712,.971,1.031],[.66,1.307,.658,.94,1.201],
      [.205,1.451,.609,.995,1.348],[-.24,1.513,.59,1.036,1.424],[-.61,1.525,.585,1.076,1.445],
      [-1.05,1.503,.59,1.114,1.414],[-1.326,1.461,.596,1.14,1.378],
      [-1.499,1.417,.608,1.222,1.313],[-1.83,1.071,.707]],
    glassRoof:[0,3,8,9]
  },
  fit20:{
    fit:'GR',rimColor:0xc4cad1,sill:.158,archLiners:true,
    body:[[-1.922,.63,.852],[-1.68,.8475,.864],[1.68,.8475,.858],[2.073,.62,.778]],
    cabin:[[.998,.80,-1.82,1.322],[1.52,.61,-1.30,.16]],
    roofline:[[1.322,.998,.742],[1.101,1.105,.708,.928,1.004],[.61,1.333,.655,.94,1.217],
      [.18,1.465,.616,.965,1.348],[-.18,1.512,.598,.997,1.412],[-.55,1.52,.595,1.017,1.436],
      [-1.022,1.507,.60,1.042,1.415],[-1.32,1.465,.613,1.081,1.368],
      [-1.533,1.406,.625,1.16,1.261],[-1.82,1.068,.72]],
    glassRoof:[0,3,8,9]
  },
  city13:swiftShape(false),
  zc31s:swiftShape(true),
  utility16:{
    rimColor:0xa4abb1,sideTaper:.058,sill:.235,frontSill:.254,archGap:.06,archLiners:true,
    body:[[-2.335,.714,1.114],[-2.018,.9225,1.161],[1.192,.9225,1.024],[1.831,.9225,.952],[2.27,.787,.813]],
    rearProfile:{curve:[.28,.038],corner:.186,rows:[[1.114,.094],[.728,.066],[.551,.069],[.485,0],[.32,.021],[.275,.124]]},
    noseSlope:[.184,.143],noseEdge:[[0,2.27],[.315,2.27],[.681,2.193],[.889,2.028]],
    cabin:[[1.024,.79,-2.163,1.192,.788,1.127],[1.685,.638,-1.696,.183,.68,1.642]],
    roofline:[[1.192,1.024],[.387,1.536],[.123,1.646],[-.258,1.685],[-1.406,1.652],
      [-1.83,1.61],[-2.163,1.127]],
    glassRoof:[0,5],
    sideGlass:[[1.027,1.068],[.331,1.482],[.069,1.586],[-.272,1.612],[-1.403,1.56],
      [-1.806,1.505],[-1.91,1.385],[-1.682,1.318],[-1.46,1.203]]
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
    nose:{rows:[[1.325,2.151],[1.232,2.24],[1.053,2.304],[.808,2.324],[.555,2.335],[.337,2.321]],corner:[.505,.749,.024,.153]},
    tailgate:{rows:[[1.249,-2.345],[.541,-2.34],[.507,-2.36],[.352,-2.347]],corner:[.678,.761,.014,.076]},
    arch:[[.397,.791,.137,.302,.276],[.396,.778,.135,.276,.284]],
    roofline:[[1.989,1.357,.12,.771,.111],[1.935,1.381,.127,.746],[1.432,1.836,.05,.69],[1.296,1.91,.023,.677,.023],
      [1.126,1.97,0,.642,.042],[.684,1.98,0,.635,.031],[-2.084,1.977,0,.636,.029],
      [-2.165,1.949,-.036,.654,.033],[-2.183,1.855,-.092,.661,.02],[-2.223,1.251,-.103,.717]],
    glassRoof:[1,2,8],
    sideGlass:[[1.855,1.307],[1.786,1.408],[1.369,1.756],[1.26,1.805],[1.148,1.823],[-1.971,1.836],
      [-2.035,1.791],[-2.084,1.338],[-2.062,1.276],[.252,1.276],[.48,1.289],[.864,1.388],[1.76,1.29]]
  },
  van20:{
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
  fv2653:commercialShape('fv2653',{belt:1.98,screen:105,roofFront:420,roofEnd:2040,cab:2160,
    glassTop:2.91,deck:1.19,sill:.38,rim:0xb9c1c7}),
  fp1640:commercialShape('fp1640',{belt:1.9,screen:105,roofFront:405,roofEnd:2040,cab:2160,
    glassTop:2.83,deck:1.16,sill:.38,rim:0xbac4cb}),
  campervan:commercialShape('campervan',{belt:1.31,screen:610,roofFront:1350,roofEnd:5520,cab:5690,
    glassTop:2.08,sill:.29,rim:0xc5cacc}),
  // MY25 Rosa p.4 upper elevation. The roof sweeps back past the screen.
  bus:commercialShape('bus',{belt:1.42,screen:90,roofFront:480,roofEnd:7550,cab:7700,
    glassTop:2.27,sill:.36,rim:0xb7bdc2}),
  logtruck:commercialShape('logtruck',{belt:1.59,screen:115,roofFront:320,roofEnd:1940,cab:2070,
    glassTop:2.48,half:1.09,deck:1.1,sill:.46,rim:0x949a9d}),
  stocktruck:commercialShape('stocktruck',{belt:1.69,screen:95,roofFront:360,roofEnd:1910,cab:2040,
    glassTop:2.56,cabTop:2.8,half:1.09,sill:.47,rim:0xaab0b2}),
  milktruck:commercialShape('milktruck',{belt:1.82,screen:125,roofFront:370,roofEnd:2090,cab:2210,
    glassTop:2.83,half:1.15,deck:1.3,sill:.48,rim:0xa0a8ad}),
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

export { CAR_SHAPES };
