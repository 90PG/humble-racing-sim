'use strict';
import {motorcycleShape} from './motorcycles.mjs';
import {commercialDimensions} from './commercial-dimensions.mjs';

// 车身：[纵向位置, 半宽, 高度]。座舱：[前高度, 前半宽, 后端, 前端, 后半宽, 后高度]。
const F458_SHAPE={
  rimColor:0xb9bfc6,
  sill:.135,bumperInset:.09,frontInset:.13,archLiners:true,
  body:[[-2.2635,.84,.788],[-1.80,.9685,.854],[1.76,.941,.719],[2.2635,.72,.455]],
  cabin:[[.753,.666,-1.77,.83,.671,.852],[1.213,.496,-.53,.15,.517,1.175]],
  roofline:[[.83,.753],[.15,1.213],[-.53,1.175],[-1.77,.852]],
  glassRoof:[0,2],rearPillar:-1.08
};

// ZC21S 和 ZC31S 共用车窗与灯组轮廓。Sport 的前杠长 10 mm，裙边更低。
function swiftShape(sport){
  // 2007 Swift 三视图，侧视按 2390 mm 轴距，正视按 1695 mm 车宽等比取点。
  // https://drawingdatabase.com/suzuki-swift-2007/
  const front=sport?1.95:1.94,height=sport?1.5:1.51;
  const frontSill=sport?.135:.163,chinRise=sport?.049:.063;
  const grille=[sport?.362:.382,.562,1.884];
  const chinSlope=(front-grille[2])/(grille[1]-frontSill-chinRise);
  const noseEdge=[[0,front],[grille[0],front],[.474,front-.078],[.719,front-.188],[.796,front-.235]];
  // 灯底和下唇沿同一斜面，转角处的进气口也沿用这条折线。
  const archZ=1.596;
  const lampFoot=([x,z],y)=>{
    const foot=frontSill+chinRise*(z-archZ)/(front-archZ);
    return [x,y,z-chinSlope*(y-foot)];
  };
  const screen=[[1.055,.987],[.458,1.408]];
  const [cowlZ,cowlY]=screen[0];
  return {
    rimColor:sport?0xc3c7cb:0x929aa0,sideTaper:0,sill:sport?.138:.164,frontSill,
    // 降低曲面翼子板的镜面高光，使灯罩边界在车库小图中仍然清晰。
    archLiners:true,wrapGlass:true,paintRoughness:.54,
    // 轮拱上缘以上收向窗台。
    flankProfile:[[1.016,.658],[.987,.681],[.865,.755],[.676,.838],[.528,.8475],
      [.37,.838],[.25,.824],[.138,.79]],
    body:[[-1.815,.592,1.016],[-1.58,.8475,1.016,0,.34],[cowlZ,.8475,cowlY,0,.311],
      [1.36,.8475,.865,0,.189],[archZ,.8475,.676],[front,.688,.464]],
    rearProfile:{curve:[.298,.04],corner:.063,rows:[[1.016,.1265],[.676,.097],[.528,0],
      ...(sport?[[.32,.009],[.202,.046]]:[[.358,.012],[.238,.052]])]},
    noseEdge,chinRise,chinSlope,
    // 从中网到前挡的机盖折点，按半宽、高度、纵向位置排列。
    hoodSpine:[[.446,.792,1.724],[.46,.881,1.566],[.58,.94,1.36]],
    // 每行从内角到外角，灯底、腰线和灯顶转折沿用同一圈车漆边界。
    headlightRows:[
      [lampFoot(noseEdge[2],.554),lampFoot(noseEdge[3],.582)],
      [[.509,.695,1.74],[.724,.695,1.601]],
      [[.546,.781,1.638],[.722,.781,1.505]],
      [[.598,.831,1.527],[.687,.835,1.448]]
    ],
    upperGrille:[grille,[sport?.42:.429,.685,1.819]],
    cabin:[[cowlY,.681,-1.642,cowlZ,.658,1.016],[height,.472,-1.098,.21,.47,1.487]],
    roofRoll:[1.418,1.04],
    roofline:[...screen,[.257,1.481],[-.315,height],[-.93,1.491],
      [-1.257,1.472],[-1.341,1.445],[-1.488,1.249],[-1.642,1.016]],
    glassRoof:[0,6,7],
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
  // 外观参考 458 Italia，轴距 2650 mm，车宽 1937 mm，车高 1213 mm。
  f458italia:F458_SHAPE,
  f458speciale:{
    ...F458_SHAPE,stripe:true,
    body:[[-2.2855,.84,.788],[-1.80,.9755,.854],[1.76,.948,.744],[2.2855,.72,.455]],
    cabin:[[.753,.666,-1.77,.83,.671,.852],[1.203,.496,-.53,.15,.517,1.165]],
    roofline:[[.83,.753],[.15,1.203],[-.53,1.165],[-1.77,.852]]
  },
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
  // deck.window 为后窗下沿从中心到 C 柱的 [x, y, z]，与行李厢盖共边。
  e60535d:{
    rimColor:0xb9c1c8,sill:.166,frontSill:.184,valanceInset:.068,sideTaper:.091,archLiners:true,headIntensity:.46,
    fenderLine:.948,
    body:[[-2.547,.66,1.062],[-1.924,.868,1.038,.009,.386],
      [-1.575,.923,1.027,.04,.1],[.87,.91718,.948,.034,.085],[1.579,.91136,.871,.0288,.072],
      [1.878,.904,.836,.024,.06],[2.294,.768,.691]],
    rearProfile:{curve:[.387,.076],corner:.429,returnWidth:.784,
      cornerInset:[[.753,0],[.652,.086],[.343,.063],[.236,0]],
      deck:{window:[[0,1.101,-1.99],[.36,1.098,-1.957],[.61,1.087,-1.854]],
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
  e46330ci:{
    rimColor:0xc0c3c9,sill:.144,frontSill:.144,bumperInset:.053,frontInset:0,sideTaper:.055,archLiners:true,
    body:[[-2.367,.81,.894],[-1.865,.8785,.941],[1.809,.8785,.79],[2.121,.774,.674]],
    noseEdge:[[0,2.121],[.326,2.121],[.683,2.072],[.84,1.926]],
    cabin:[[.834,.745,-1.646,.682,.737,.93],[1.369,.59,-.945,.003,.611,1.344]],
    roofline:[[.682,.834],[.003,1.337],[-.51,1.369],[-.945,1.344],[-1.646,.93]],
    glassRoof:[0,3],
    sideGlass:[[.591,.862],[-.027,1.289],[-.516,1.32],[-.919,1.291],[-1.247,1.018],[-1.154,.943]]
  },
  e82135i:{
    rimColor:0xb6bcc4,sill:.14,frontSill:.14,bumperInset:.092,archLiners:true,frontInset:0,sideTaper:.056,
    body:[[-2.259,.786,.965],[-1.789,.874,1.002],[1.785,.874,.823],[2.101,.732,.692]],
    rearProfile:{curve:[.36,.042],corner:.238,
      rows:[[.965,.084],[.901,.047],[.684,.056],[.58,0],[.337,.012],[.14,.092]]},
    noseSlope:[.185,.069],noseEdge:[[0,2.101],[.33,2.101],[.56,2.072],[.701,2.021],[.836,1.893]],
    cabin:[[.878,.738,-1.581,.651,.708,.99],[1.408,.603,-.927,-.011,.608,1.386]],
    roofline:[[.651,.878],[-.011,1.381],[-.48,1.408],[-.927,1.386],[-1.581,.99]],
    glassRoof:[0,3],
    sideGlass:[[.548,.911],[-.057,1.331],[-.48,1.357],[-.886,1.335],[-1.151,1.075],[-1.071,1.006]]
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
  // CL7 Euro-R, DC5 Type R and EG6 SiR.
  cl7:{
    rimColor:0xb5b8ba,sill:.15,frontSill:.15,bumperInset:.065,frontInset:0,sideTaper:.057,archLiners:true,
    body:[[-2.396,.754,.988],[-1.897,.88,1.011],[1.789,.88,.786],[2.274,.745,.691]],
    noseEdge:[[0,2.274],[.373,2.274],[.714,2.17],[.845,1.977]],
    cabin:[[.831,.78,-1.889,1.013,.764,1.009],[1.45,.597,-1.057,.12,.611,1.379]],
    roofline:[[1.013,.831],[.125,1.353],[-.142,1.429],[-.61,1.45],[-1.057,1.395],[-1.307,1.296],[-1.889,1.009]],
    glassRoof:[0,1,5],
    sideGlass:[[.845,.86],[.082,1.325],[-.181,1.381],[-.604,1.396],[-1.016,1.349],[-1.259,1.252],
      [-1.539,1.058],[-1.521,1.001]]
  },
  dc5:{
    rimColor:0xe8e5d8,sill:.128,frontSill:.128,frontInset:0,sideTaper:.048,archLiners:true,
    body:[[-2.17,.748,.958],[-1.756,.865,.981],[1.758,.865,.767],[2.22,.72,.637]],
    rearProfile:{curve:[.601,.039],corner:.205,
      rows:[[.958,.068],[.872,.046],[.674,.036],[.598,0],[.321,.019],[.217,.112]]},
    noseSlope:[.205,.133],noseEdge:[[0,2.22],[.291,2.22],[.59,2.158],[.758,2.061],[.85,1.921]],
    cabin:[[.807,.759,-1.822,1.07,.725,.968],[1.39,.619,-.733,.044,.62,1.352]],
    roofline:[[1.07,.807],[.267,1.259],[.027,1.348],[-.333,1.39],[-.708,1.352],
      [-1.013,1.259],[-1.822,.968]],
    glassRoof:[0,5],
    sideGlass:[[.918,.85],[.212,1.226],[-.023,1.305],[-.36,1.335],[-.686,1.294],
      [-.963,1.19],[-1.167,1.109],[-1.096,1.031],[-1.033,.993]],
    spoiler:{z:-1.995,y:1.176,base:.941,span:.74,rise:.008,chord:.093,sweep:.225}
  },
  eg6:{
    rimColor:0xbcbeb8,sill:.157,frontSill:.16,bumperInset:.067,frontInset:0,sideTaper:.061,archLiners:true,
    body:[[-1.94,.714,.915],[-1.692,.85,.948],[1.71,.85,.731],[2.13,.696,.634]],
    noseEdge:[[0,2.13],[.36,2.13],[.675,2.075],[.808,1.942]],
    cabin:[[.779,.749,-1.838,.938,.722,.918],[1.35,.579,-1.402,.11,.59,1.297]],
    roofline:[[.938,.779],[.124,1.235],[-.136,1.321],[-.602,1.35],[-1.467,1.299],[-1.838,.918]],
    glassRoof:[0,1,4],
    sideGlass:[[.79,.809],[.055,1.213],[-.161,1.278],[-.628,1.305],[-1.397,1.25],[-1.552,1.004],[-1.489,.949]]
  },
  r53:{
    rimColor:0xc9cbd0,roofColor:0xf2ede3,sill:.142,bumperInset:.053,frontInset:.06,archLiners:true,sideTaper:.043,roundedArches:true,
    body:[[-1.825,.724,.869],[-1.653,.844,.91],[1.648,.844,.819],[1.83,.675,.668]],
    cabin:[[.84,.742,-1.746,.799,.74,.886],[1.428,.671,-1.526,.383,.676,1.416]],
    roofline:[[.799,.84],[.383,1.404],[-.15,1.428],[-1.526,1.416],[-1.746,.886]],
    glassRoof:[0,3],rearPillar:-1.62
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
  // Roadster RS (NB8C, NCEC) and New Zealand MX-5 Roadster SP (ND), folded roofs.
  nb8:{
    rimColor:0xc2c7cf,sill:.131,bumperInset:.092,frontInset:.09,frontSill:.151,roundedArches:true,
    body:[[-1.997,.68,.697],[-1.553,.84,.806],[1.548,.84,.741],[1.963,.656,.516]],
    cockpit:[-.977,.556,.58],windscreen:[.757,.657,.569,1.24,.509,.208],windscreenFrame:.036,
    cabin:[[.762,.647,-1.026,.565],[1.24,.509,-.817,.208,.51,1.15]]
  },
  nc:{
    rimColor:0xbac2cb,sill:.139,bumperInset:.128,frontInset:.074,archGap:.064,flare:.052,sideTaper:.15,
    body:[[-2.016,.693,.77],[-1.618,.86,.866],[1.618,.86,.777],[2.004,.694,.583]],
    cockpit:[-1.049,.531,.607],windscreen:[.803,.675,.543,1.25,.535,.089],windscreenFrame:.047,
    cabin:[[.809,.675,-1.08,.543],[1.25,.535,-.834,.089,.53,1.172]]
  },
  nd:{
    rimColor:0x4d565f,sill:.135,bumperInset:.14,frontInset:.057,roundedArches:true,sideTaper:.087,
    body:[[-2,.698,.765],[-1.61,.8675,.88],[1.587,.8675,.744],[1.915,.657,.505]],
    cockpit:[-1.103,.436,.585],windscreen:[.791,.652,.45,1.23,.509,-.045],windscreenFrame:.042,
    cabin:[[.798,.652,-1.118,.45],[1.23,.509,-.87,-.045,.504,1.15]]
  },
  // 原型参考：BMW E90 335i M-sport
  e90:{
    rimColor:0xc2c4c6,
    sill:.196,sideTaper:0,archLiners:true,
    body:[[-2.365,.815,.948],[-1.85,.9085,1.00],[1.85,.9085,.84],[2.155,.762,.695]],
    cabin:[[.945,.741,-1.75,.768,.719,1.006],[1.406,.615,-.99,.067,.603,1.388]],
    roofline:[[.768,.88],[.02,1.392],[-.93,1.406],[-1.75,.984]],
    glassRoof:[0,2]
  },
  // 原型参考：BMW M3 Competition（G80）
  m3g80:{
    rimColor:0x3a3f45,
    sill:.16,bumperInset:.08,roofColor:0x22262b,sideTaper:0,archLiners:true,
    body:[[-2.5055,.88,.95],[-1.95,.9515,1.02],[1.95,.9515,.88],[2.2885,.82,.72]],
    cabin:[[.96,.755,-1.86,.82,.735,1.03],[1.423,.62,-1.05,.10,.612,1.405]],
    roofline:[[.82,.90],[.06,1.418],[-.96,1.423],[-1.86,1.00]],
    glassRoof:[0,2]
  },
  // F96 LCI：4.948 × 2.019 × 1.695 m，前悬 .890 m，后悬 1.086 m。
  x6mf96:{
    rimColor:0x858d94,
    sill:.24,frontSill:.29,bumperInset:.105,sideTaper:0,archGap:.037,archLiners:true,
    body:[[-2.572,.88,1.12],[-2.04,1.0095,1.205],[1.98,1.0095,1.065],[2.376,.858,.966]],
    cabin:[[1.101,.805,-2.19,1.02,.757,1.181],[1.695,.67,-2.19,1.02,.67,1.695]],
    roofline:[[1.02,1.101],[.29,1.674],[-.58,1.695],[-2.19,1.181]],
    glassRoof:[0,2]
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
  // 原型参考：Honda S2000 (AP1)
  s2000:{
    rimColor:0xb3bac2,
    sill:.143,bumperInset:.13,frontInset:0,frontSill:.162,headIntensity:.40,
    body:[[-2.125,.762,.775],[-1.64,.875,.856],[1.60,.875,.737],[2.01,.74,.6263]],
    // 半幅车鼻从中心向外后掠。末端接前翼子板，灯组落在同一片斜面上。
    noseEdge:[[0,2.01],[.54,2.01],[.74,1.927],[.839,1.710]],
    cockpit:[-1.03,.32,.61],
    windscreen:[.802,.655,.33,1.24,.52,-.25],
    windscreenFrame:.024,
    cabin:[[.81,.655,-.99,.40],[1.24,.53,-.82,.035,.53,1.19]]
  },
  // 原型参考：Mazda Roadster (NA8C)
  na8:{
    rimColor:0xc8c6bb,
    sill:.138,bumperInset:.10,frontSill:.156,
    body:[[-1.977,.61,.648],[-1.53,.8375,.755],[1.52,.8375,.72],[1.978,.615,.489]],
    cockpit:[-.91,.60,.57],
    windscreen:[.746,.62,.61,1.19,.515,.381],windscreenFrame:.035,
    cabin:[[.738,.635,-1.01,.45],[1.19,.507,-.83,.12,.507,1.10]]
  },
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
  sedan05:{
    rimColor:0xaeb3b8,sideTaper:0,sill:.17,bumperInset:.065,roundedArches:true,archLiners:true,
    body:[[-2.28,.77,.94],[-1.91,.8475,1.026],[1.073,.8475,.907],[1.84,.8475,.79],[2.13,.74,.71]],
    cabin:[[.907,.745,-1.643,1.073,.735,1.015],[1.465,.61,-.824,.066,.615,1.458]],
    roofline:[[1.073,.907],[.296,1.397],[.066,1.465],[-.824,1.458],[-1.07,1.371],[-1.643,1.015]],glassRoof:[0,4],rearPillar:-1.306
  },
  pickup15:{
    rimColor:0x858d93,sideTaper:0,sill:.32,roundedArches:true,archLiners:true,
    body:[[-2.7875,.88,1.25],[-2.54,.9275,1.25],[-1.124,.9275,1.25],[1.351,.9275,1.166],[2.24,.9275,1.134],[2.5425,.84,1.08]],
    cabin:[[1.166,.81,-1.124,1.351,.81,1.25],[1.815,.708,-1.034,.56,.708,1.759]],
    roofline:[[1.351,1.166],[.737,1.748],[.56,1.815],[-.903,1.815],[-1.034,1.759],[-1.124,1.25]],glassRoof:[0,4],rearPillar:-0.94
  },
  van20:{
    rimColor:0xc4c9c9,sideTaper:0,sill:.225,roundedArches:true,archLiners:true,
    body:[[-2.71,.93,1.14],[-2.49,.975,1.14],[2.10,.975,1.138],[2.23,.975,1.065],[2.555,.875,.92]],
    cabin:[[1.138,.93,-2.61,2.15,.93,1.14],[1.99,.841,-2.557,1.314,.841,1.935]],
    roofline:[[2.15,1.138],[1.491,1.907],[1.314,1.99],[-2.41,1.99],[-2.557,1.935],[-2.61,1.14]],glassRoof:[0,4],rearPillar:-2.356
  },
  f45tourer:{
    rimColor:0xb7bfc6,sill:.19,frontSill:.21,sideTaper:.062,archLiners:true,headIntensity:.42,
    body:[[-2.134,.738,1.065],[-1.78,.9,1.086],[1.2,.9,.973],[1.81,.9,.878],[2.208,.742,.797]],
    noseSlope:[.18,.09],
    noseEdge:[[0,2.208],[.334,2.197],[.569,2.157],[.742,2.066],[.852,1.937]],
    rearProfile:{corner:.22,curve:[.46,.055],
      rows:[[1.065,.089],[.886,.054],[.645,.039],[.541,0],[.325,.024],[.19,.116]]},
    cabin:[[.968,.802,-2.045,1.2,.764,1.065],[1.49,.65,-1.66,.318,.648,1.488]],
    roofline:[[1.2,.968],[.641,1.337],[.318,1.49],[.044,1.538],[-.51,1.555],
      [-1.32,1.54],[-1.66,1.488],[-1.808,1.398],[-2.045,1.065]],
    glassRoof:[0,1,7],
    sideGlass:[[1.003,1.008],[.583,1.291],[.274,1.434],[.012,1.481],[-.55,1.493],
      [-1.287,1.468],[-1.54,1.418],[-1.682,1.309],[-1.73,1.208],[-1.647,1.148],
      [-1.394,1.098],[-.49,1.045]]
  },
  r1:motorcycleShape('r1'),
  cf450sr:motorcycleShape('cf450sr'),
  zx820rr:motorcycleShape('zx820rr'),
  mt03:motorcycleShape('mt03'),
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
