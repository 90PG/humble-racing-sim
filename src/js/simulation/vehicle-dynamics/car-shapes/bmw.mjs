// BMW E60/E46/E82/E87/E9x/G80/X6 与 F45 Active Tourer（e46Coupe/e90Sport 族内生成器）。
// 自 body-shapes.mjs 按车族拆分；条目为纯数据对象，聚合层 CAR_SHAPES spread 合并。
import {x7g07Mesh,x7g07Roofline,x7g07SideGlass} from '../x7g07-mesh.mjs';
import {e60535dShape,e60m5Shape} from '../e60-mesh.mjs';
import {e82Mesh,e82Roofline,e82SideGlass} from '../e82-mesh.mjs';
import {e87Mesh,e87Roofline,e87SideGlass} from '../e87-mesh.mjs';
import {e90Mesh} from '../e90-mesh.mjs';
import {e90323Mesh} from '../e90-323i-mesh.mjs';
import {e90m3Shape} from '../e90m3-mesh.mjs';
import {e91325iShape} from '../e91325i-mesh.mjs';
import {e91330iShape} from '../e91330i-mesh.mjs';
import {e91335iShape} from '../e91335i-mesh.mjs';
import {e92325iShape} from '../e92325i-mesh.mjs';
import {e92330iShape} from '../e92330i-mesh.mjs';
import {e92335iShape} from '../e92335i-mesh.mjs';
import {e92m3Shape} from '../e92m3-mesh.mjs';
import {e93325iShape} from '../e93325i-mesh.mjs';
import {e93330iShape} from '../e93330i-mesh.mjs';
import {e93335iShape} from '../e93335i-mesh.mjs';
import {e93m3Shape} from '../e93m3-mesh.mjs';
import {g80Mesh} from '../g80-mesh.mjs';
import {f45Mesh} from '../f45-mesh.mjs';
import {e46330ciMesh,e46330ciPaintNormals,e46330ciRoofline,e46330ciSideGlass} from '../e46330ci-mesh.mjs';
import {e46330cdMesh,e46330cdRoofline,e46330cdSideGlass} from '../e46330cd-mesh.mjs';
import {e46325iMesh,e46325iPaintNormals,e46325iRoofline,e46325iSideGlass} from '../e46325i-mesh.mjs';
import {e46330iMesh,e46330iRoofline,e46330iSideGlass} from '../e46330i-mesh.mjs';
import {e46325itMesh,e46325itPaintNormals,e46325itRoofline,e46325itSideGlass} from '../e46325it-mesh.mjs';
import {e46330itMesh,e46330itRoofline,e46330itSideGlass} from '../e46330it-mesh.mjs';
import {e46325tiMesh,e46325tiPaintNormals,e46325tiRoofline,e46325tiSideGlass} from '../e46325ti-mesh.mjs';
import {e46325tilciMesh,e46325tilciRoofline,e46325tilciSideGlass} from '../e46325tilci-mesh.mjs';
import {e46m3Mesh,e46m3PaintNormals,e46m3Roofline,e46m3SideGlass} from '../e46m3-mesh.mjs';
import {e46m3cabMesh,e46m3cabPaintNormals,e46m3cabCover} from '../e46m3cab-mesh.mjs';
import {e46330cicabMesh,e46330cicabCover} from '../e46330cicab-mesh.mjs';

function e46Coupe(facelift){
  return {
    paintNormals:facelift?null:e46330ciPaintNormals,
    mesh:facelift?e46330cdMesh:e46330ciMesh,
    rimColor:facelift?0xc3c8cb:0xc0c3c9,sill:facelift?.150:.163,frontSill:facelift?.150:.188,
    archLiners:true,paintRoughness:.42,headIntensity:.55,
    body:[[-2.3575,.35,1],[-1.805,facelift?.825:.832,1.011,.046,.111],
      [-1.3625,.8785,.895],[.779,.871,.862],facelift?[1.511,.862,.718]:[1.533,.863,.729],
      [2.1305,facelift?.230:.268,.731]],
    cabin:[[.862,.791,-1.66,.779,.754,.953],[1.369,.572,-1.135,.114,.593,1.289]],
    windscreen:[.958,.709,.928,1.369],
    roofline:facelift?e46330cdRoofline:e46330ciRoofline,
    sideGlass:facelift?e46330cdSideGlass:e46330ciSideGlass
  };
}

// E46/2S and /2CS have their own sheet metal, wheel openings and bumper stations.
// On both four-seat convertibles the folded roof sits below the deck.
function e46Sport(mesh,open,m3){
  const top=open?1.320:1.372;
  return {
    paintNormals:m3?(open?e46m3cabPaintNormals:e46m3PaintNormals):null,
    mesh,rimColor:m3?0x9ca4ac:0xc3c8cb,sill:.15,frontSill:.15,
    archLiners:true,paintRoughness:.42,headIntensity:.55,
    body:m3?[[-2.3485,.35,1],[-1.805,.813,1.011,.046,.111],
      [-1.3655,.89,.895],[.779,.842,.848],[1.3655,.883,.813],[1.553,.84,.767],
      [2.1435,.232,.731]]:e46Coupe(true).body,
    windscreen:open?[.958,.709,.928,top,.606,.097]:[.958,.709,.928,top],
    cabin:open?[[.888,.686,-1.185,.535,.686,.953],[top,.606,-1.065,.097,.606,.953]]:
      [[.848,.798,-1.66,.779,.762,.937],[top,.572,-1.135,.114,.593,1.292]],
    ...(open?{cockpit:[-1.185,.535,.686],seat:-.102,
      bmwRoof:'E46',fabricTop:{series:'E46'},roofColor:0x272a30,trafficGlassAlpha:true,
      rearModule:m3?e46m3cabCover:e46330cicabCover}:
      {roofline:e46m3Roofline,sideGlass:e46m3SideGlass})
  };
}

// Sedan and Touring share front sheet metal. The E46/5 uses its own
// overhangs, hatch, rocker line and tracks. Coordinates are in metres.
function e46Body(mesh,roofline,sideGlass,body,sport,paintNormals=null){
  const wagon=body==='touring',compact=body==='compact';
  const rear=compact?2.1425:wagon?2.3805:2.3735;
  const width=compact?.8755:.8695, height=compact?1.408:wagon?1.409:1.415;
  const [front, ,a, , , ,header, ,back]=roofline;
  return {
    mesh,roofline,sideGlass,paintNormals,archLiners:true,paintRoughness:.42,headIntensity:.55,
    rimColor:sport?0xc3c8cb:0xc0c3c9,sill:sport?.150:.163,frontSill:sport?.150:.188,
    body:[[-rear,.35,wagon?.99:1.035],[-rear+.38,width-.043,1.01,.046,.1],
      [-1.3625,width,compact?.924:.903],[.779,width-.008,front[1]],
      sport?[1.511,width-.018,.718]:[1.533,width-.016,.729],
      [compact?2.1195:2.0975,sport?.230:.268,.746]],
    cabin:[[front[1],compact?.777:.788,back[0],front[0],compact?.744:wagon?.751:.755,back[1]],
      [height,wagon?.55:.57,header[0],a[0],wagon?.605:compact?.597:.594,header[1]]],
    windscreen:[.975,.712,.919,height],
  };
}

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

// The 330i uses the facelift body. Only the E92 335i and 335d share a shell.
// M3 bodies have different wheel openings, overhangs, intakes and four outlets.
const e9x={archLiners:true,paintRoughness:.42,headIntensity:.52,rimColor:0xc3c8cb};
const e9xM3={...e9x,rimColor:0x858a92};
const e93={...e9x,bmwRoof:'E93',roofMatchesPaint:true,trafficGlassAlpha:true,seatColor:0xc9ab83};

const e60={portraitGroup:['e60535d','e60m5'],headIntensity:.46};
export default {
  e60535d:{...e60,...e60535dShape,rimColor:0xc5cdd4,paintRoughness:.5},
  e60m5:{...e60,...e60m5Shape,rimColor:0xd5dce2,paintRoughness:.49},
  e46330ci:e46Coupe(false),
  e46330cd:e46Coupe(true),
  e46325i:e46Body(e46325iMesh,e46325iRoofline,e46325iSideGlass,'sedan',false,e46325iPaintNormals),
  e46330i:e46Body(e46330iMesh,e46330iRoofline,e46330iSideGlass,'sedan',true),
  e46325it:e46Body(e46325itMesh,e46325itRoofline,e46325itSideGlass,'touring',false,e46325itPaintNormals),
  e46330it:e46Body(e46330itMesh,e46330itRoofline,e46330itSideGlass,'touring',true),
  e46325ti:e46Body(e46325tiMesh,e46325tiRoofline,e46325tiSideGlass,'compact',false,e46325tiPaintNormals),
  e46325tilci:e46Body(e46325tilciMesh,e46325tilciRoofline,e46325tilciSideGlass,'compact',true),
  e46m3:e46Sport(e46m3Mesh,false,true),
  e46330cicab:e46Sport(e46330cicabMesh,true,false),
  e46m3cab:e46Sport(e46m3cabMesh,true,true),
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
  // CL7，Honda Accord Fact Book 第 35 页下半部 Euro-R。后期款尺寸和灯组见 reference/blueprints/Honda-Accord-CL7-Euro-R/README.md。
  // https://www.honda.co.jp/factbook/auto/ACCORD/200210/ACCORD2002.pdf#page=35
  e90:e90Sport(e90Mesh),
  e90323:e90Sport(e90323Mesh),
  e90m3:{...e9xM3,...e90m3Shape},
  e91325i:{...e9x,...e91325iShape},
  e91330i:{...e9x,...e91330iShape},
  e91335i:{...e9x,...e91335iShape},
  e92325i:{...e9x,...e92325iShape},
  e92330i:{...e9x,...e92330iShape},
  e92335i:{...e9x,...e92335iShape},
  e92335d:{...e9x,...e92335iShape},
  e92m3:{...e9xM3,...e92m3Shape,roofColor:0x252934},
  e93325i:{...e93,...e93325iShape},
  e93330i:{...e93,...e93330iShape},
  e93335i:{...e93,...e93335iShape},
  e93m3:{...e93,...e9xM3,...e93m3Shape},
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
  // 2019 G07 xDrive30d，前后悬 874 / 1172 mm。
  x7g07:{
    mesh:x7g07Mesh,roofline:x7g07Roofline,sideGlass:x7g07SideGlass,
    rimColor:0xc7cace,sill:.221,archLiners:true,headIntensity:.42,
    body:[[-2.7245,.505,.62],[-1.5525,1,.922],[1.5525,1,.922],[2.4265,.412,.81]],
    cabin:[[1.132,.917,-2.09,.891,.882,1.252],[1.805,.737,-2.254,.146,.724,1.715]],
    windscreen:[1.238,.827,1.15,1.805],
    headCenter:[.67,.910,2.232],frontIndicator:[.86,.910,2.072],
    rearIndicator:[.843,1.11,-2.398],indicatorSize:[.085,.038]
  },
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
};
