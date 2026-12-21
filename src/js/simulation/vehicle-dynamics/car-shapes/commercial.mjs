// 商用与工程载具：Sprinter 房车、巴士、Shogun 卡车五兄弟、集装箱卡与拖拉机。
// 自 body-shapes.mjs 按车族拆分；条目为纯数据对象，聚合层 CAR_SHAPES spread 合并。
import {enviro200Mesh} from '../enviro200-mesh.mjs';
import {w906Mesh} from '../w906-mesh.mjs';
import {shogunCab} from '../shogun-cab.mjs';
import {commercialDimensions} from '../commercial-dimensions.mjs';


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

export default {
  campervan:sprinterShape(),
  // Enviro200 nominal 11.5 m envelope, with NZ left-side boarding layout.
  bus:{enviro200Mesh,...commercialShape('bus',{belt:1.05,screen:184,roofFront:300,roofEnd:11350,cab:11397,
    glassTop:2.32,sill:.245,rim:0xb7bdc2})},
  fv2653:shogunShape('fv2653',1.19,0xb9c1c7),
  fp1640:shogunShape('fp1640',1.16),
  logtruck:shogunShape('logtruck',1.2),
  stocktruck:shogunShape('stocktruck'),
  milktruck:shogunShape('milktruck',1.4),
  containertruck:commercialShape('containertruck',{belt:nnrY(375),screen:nnrX(118),
    roofFront:nnrX(176),roofEnd:nnrX(383),cab:nnrX(403),glassTop:nnrY(239),
    cabTop:nnrY(212),sill:nnrY(545),loadEnd:nnrTail,rim:0xa4aaa9}),
  tractor:tractorShape()
};
