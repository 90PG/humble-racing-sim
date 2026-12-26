// Mazda MX-5 软顶及电动硬顶系列。各代单独标定，改款保留独立车身和轮面。
// 自 body-shapes.mjs 按车族拆分；条目为纯数据对象，聚合层 CAR_SHAPES spread 合并。
import {ncFramedWindscreen} from './nc-header.mjs';
import {ncDeck} from './nc-deck.mjs';
import {nc1Mesh,nc2Mesh,nc3Mesh} from '../nc-mesh.mjs';
import {assembleND,ndUnderbody,spiritExhausts} from '../nd-parts.mjs';
import {ndEarlyMesh} from '../nd-mesh.mjs';
import {ndRFMesh,ndRFEarlyMesh} from '../nd-rf-mesh.mjs';
import {naRear,naPull,naMirror,nbRear,nbPull,nbMirror,nbNose,nb1Apron,nb2Apron} from '../early-roadster-mesh.mjs';
import {naNose} from '../na-nose.mjs';
import {roadsterShape} from './shared.mjs';
import {earlyRoadsterGlass} from './early-roadster-glass.mjs';

const naWindscreen=earlyRoadsterGlass(false),nbWindscreen=earlyRoadsterGlass(true);

// NA6CE 的后悬多出 15 mm。整段后围一起移动，灯槽和尾管的相对位置保持不变。
const na6Rear={...naRear,xyz:naRear.xyz.map((v,i)=>i%3===2?v-15:v)};

function naRoadster(specV){
  // 从后轴量到轮眉后脚 358.8 mm。灯口的斜率在轮眉后脚接到侧板。
  const overhang=specV?1.544:1.559;
  const run=overhang-1.4913;
  const height=.84+run*(.84-.803)/(1.906692-1.544);
  return roadsterShape({
    rimColor:specV?0xc8c6bb:0xc4c8cd,seatColor:specV?0xb57b47:null,headIntensity:.51,archGap:.07,
    sill:.138,frontSill:.22,rearSill:.247,sideTaper:.08,rockerInset:.05,halfWidth:.8375,shoulder:1.04,
    // NA8 采用 Type II 的浅棕篷。各截面为 [纵向位置、半宽、离地高度]（mm）。
    roofColor:specV?0xbd9061:0x272a30,fabricTop:{series:'NA',
      // 俯视图基准 (284.35,133)，556 px / 3955 mm。从座椅后方沿外侧绕到车尾。
      landing:821,folds:[[-721,619,793],[-573,619,791],[-573,702,783],[-880,696,807],
        [-1050,650,848],[-1178,533,858],[-1235,280,854]],
      // 合篷时布边沿钣金固定，收起的篷布厚度不决定密封条的高度。
      hem:[[-935.02,691.17,811.44],[-1077.78,629.13,828.69],[-1162.09,560.37,841.19],
        [-1217.25,457.63,849.57],[-1244.05,275.68,856.36],[-1244.05,0,856.36]]},
    // 车肩截面按从内向外量的宽度比例、从上向下量的落差比例取点。
    // 门板中段微微下沉，向后轮拱抬升。门槛高度用米。
    roadsterFlank:{pull:[-.59,naPull],mirror:naMirror,shoulder:[[.40,.08],[.84,.52]],noseRoll:.8,deckCrown:[.225,.85],
      repeater:[.601,.529,6],door:[[.813,.465],[.815,.456],[.812,.447],[.787,.258],[.776,.238],[.764,.182]]},
    cockpitStations:[-.893,.419],
    sections:[[-overhang,.84,.69,.0539065],[-1.4913,height,.69,.0539065-.131*run],[-1.1325,.819,.69],[-.893,.803,.65,.018],
      [-.59,.778,.65,.018],
      [-.13,.765,.65,.018],[.419,.78,.65,.018],[.77575,.814,.67,.009],[1.1325,.79,.69],
      [1.303,.755,.69],[1.525,.701,.612,.03776]],
    rearMesh:specV?naRear:na6Rear,
    // 侧视截面取牌照槽旁的漆面，灯座、凹槽和后杠由同一段网格提供。
    tail:{z:specV?-2.0035:-2.0185,bend:.605,
      rows:[[.814793,.212406],[.804196,.165798],[.773313,.122704],[.745474,.105573],
        [.514,.069],[.514,.031],[.464,0],[.395,.007],[.319,.045],[.247,.107]]},
    frontIndicator:[.557,.535,1.811516],rearIndicator:[.64,.644,specV?-1.816431:-1.831431],
    indicatorSize:[.082,.041],
    bonnetMesh:naNose,nose:[1.9515,.142,.453],noseEdge:naNose.edge,
    noseSideProfile:[[.395,.022],[.282,.18],[.22,.16]],
    // NA6CE 与 NA8C 共用 1995 年开篷图中的风挡和 A 柱。
    opening:.601,windscreenMesh:naWindscreen,seat:-.402,seatHeight:.408
  });
}

// GF-NB8C / GH-NB8C，日规 RS。两款按四孔轮毂的开篷 NB 共用车身和单色灯罩。
// https://getoutlines.com/blueprints/3206/1999-mazda-mx-5-cabriolet-blueprints
// https://www.carsensor.net/catalog/mazda/roadster/F002/M003G008/

function nbRoadster(facelift){
  return roadsterShape({
    rimColor:0xc2c7cf,sill:.157,rearSill:.217,frontSill:facelift?.181:.185,sideTaper:.093,headIntensity:.53,
    halfWidth:.84,shoulder:1.04,rockerInset:.058,
    // NB1 / NB2 俯视图：轴间中点 x=327，收篷从 x=445 延伸到 521，最宽处 y≈50…272。
    roofColor:0x272a30,fabricTop:{series:'NB',
      // 中央开口从 x=445 开始，两侧各有一段向前包至车门后缝 x=427。
      landing:874,folds:[[-731,602,862],[-621,602,856],[-621,699,847],[-932,692,871],
        [-1069,634,903],[-1164,487,908],[-1205,235,901]],
      hem:[[-966.59,678.73,871.08],[-1066.22,630.31,882.26],[-1141.08,546.02,893.2],
        [-1184.82,438.53,899.77],[-1210.48,248.3,905.1],[-1210.48,0,905.1]]},
    roadsterFlank:{pull:[-.60,nbPull],mirror:nbMirror,shoulder:[[.445,.061],[.894,.51]],noseRoll:1,deckCrown:[.225,.901],
      repeater:[.699,.561,8],door:[[.811,.428],[.797,.367],[.777,.318],[.762,.285],[.748,.253]]},
    cockpitStations:[-.913,.451],
    // 后轮心到尾灯的两站按每米内收 110 mm 共面，厢盖在锁扣后升回原坡度。
    sections:[[-1.516,.884184,.702,.04191],[-1.374,.890428,.702,.02629],[-1.135,.877,.702],[-.913,.862,.69,.024],
      [-.60,.843,.69,.024],[-.19,.837,.69,.024],[.13,.840,.69,.024],
      [.451,.83,.69,.024],[.793,.863,.6955,.012],[1.135,.856,.701],[1.49,.780,.613,.048]],
    rearMesh:nbRear,
    tail:{z:-2.025,bend:.626,
      rows:[[.871781,.226936],[.864575,.168941],[.834387,.124036],[.803717,.1097],
        [.563,.076],[.563,.016],[.534,0],[.385,.011],[.33,.032],[.296,.064]]},
    // 前期和后期共用灯罩及机盖，下围以进气口上方的横折线为界。
    frontIndicator:[.697,.638,1.636355],rearIndicator:[.687,.701,-1.806075],indicatorSize:[.073,.046],
    nose:[1.935,.538,.598],noseMesh:nbNose,apronMesh:facelift?nb2Apron:nb1Apron,
    // NB 保留独立的前围和三角窗，主玻璃与 NA 通用。
    opening:.612,windscreenMesh:nbWindscreen,seat:-.410
  });
}

// 日规 RS 和 RS RHT。三套 Blender 网格保留同一套开篷风挡、固定三角窗和右舵坐姿。
// 车壳包含轮舱、内衬、座椅及收折的软顶。下列截面仅供碰撞与车流取样。
// 标定、折面和导出见 reference/blueprints/Mazda-MX-5-NC1/docs/model.py。
function ncRoadster(mesh,rimColor,rht=false){
  const early=mesh===nc1Mesh;
  return {
    ...ncDeck(mesh,rht),rimColor,softTop:!rht,rht,archLiners:true,paintRoughness:.51,headIntensity:.49,
    sill:.166,frontSill:early?.175:mesh===nc2Mesh?.185:.178,
    body:[
      [-2.05,early?.418:.38,.539],[-1.165,.86,.932,.26,.099],
      [-.785,.856,.875,.202,.14],[.377,.85,.836,.127,.146],
      [1.165,.86,.831,.18,.157],[early?1.945:1.97,early?.218:.295,.535]
    ],
    cockpit:[-.785,.241,.628],seat:-.463,
    trafficGlassAlpha:true,windscreenMesh:ncFramedWindscreen,windscreen:[.836,.723,.377,rht?1.255:1.245,.506,-.047],
    cabin:[[.836,.723,-.785,.377,.654,.875],[1.245,.506,-.665,-.047,.506,.875]],
    headCenter:[.514,.648,early?1.74103:1.738791],
    frontIndicator:[.637,.669,early?1.648082:1.61684],
    rearIndicator:[.637,.72,-1.802975],indicatorSize:[.063,.031]
  };
}

// 软顶与 RF 各有自己的后舱和车顶机构。风挡高 1210 mm，标注车高取闭篷时的最高点。
const ndEarly=ndUnderbody(ndEarlyMesh);
const rfEarly=ndUnderbody(ndRFEarlyMesh,true);
function ndRoadster({mesh,exhaustStart},rimColor,lift=0,rf=false){
  return {
    ndTop:rf?'rf':'canvas',...(!rf&&{roofColor:0x272a30}),
    mesh,exhaustStart,rimColor,sill:.151,headIntensity:.47,paintRoughness:.39,archLiners:true,blackMirrors:true,
    body:[[-2.005,.428,.857],[-1.155,.8675,.918,.2145,.149],[-.803,.8585,.862,.145,.093],
      [.269,.840,.827,.107,.128],[1.155,.8675,.831,.1605,.152],[1.91,.432,.650]],
    cockpit:[-.803,.269,.635],seat:-.459,seatHeight:.402,trafficGlassAlpha:true,
    windscreen:[.827,.733,.269,1.21,.571,-.166],softTopHeight:rf?1.245:1.23,
    cabin:[[.827,.733,-.803,.269,.714,.862],[1.23,.571,-.683,-.166,.571,.862]],
    headCenter:[.598,.598+lift,1.622598],frontIndicator:[.681,.599+lift,1.568144],
    rearIndicator:[.608,.714+lift,-1.720084],indicatorSize:[.066,.032]
  };
}

const skirts=['stock','msr','12r'];
const standardSlots={front:skirts,sides:skirts,rear:skirts,seats:['stock','semi','bucket']};
function nd3(name,rim=0x22262b,lift=.015){
  const parts=assembleND(name);
  const ndSlots=parts.equipment.exhaust?{...standardSlots,exhaust:spiritExhausts}:standardSlots;
  return {...ndRoadster(parts,rim,lift),equipment:parts.equipment,ndSlots,ndPackage:name};
}

export default {
  na6:naRoadster(false),
  na8:naRoadster(true),
  nb1:nbRoadster(false),
  nb8:nbRoadster(true),
  nc1:ncRoadster(nc1Mesh,0xbac2cb),
  nc2:ncRoadster(nc2Mesh,0xc6cbd0),
  nc:ncRoadster(nc3Mesh,0x585e65),
  nc1rht:ncRoadster(nc1Mesh,0xbac2cb,true),
  nc2rht:ncRoadster(nc2Mesh,0xc6cbd0,true),
  nc3rht:ncRoadster(nc3Mesh,0x585e65,true),
  nd115:ndRoadster(ndEarly,0x2e3238,.005),
  nd120:ndRoadster(ndEarly,0xb8bdc4),
  nd215:ndRoadster(ndEarly,0x30343a,.005),
  nd220:ndRoadster(ndEarly,0xb0b7bf),
  nd315:nd3('stock',0x2d3239,.005),
  nd320:nd3('stock',0x272c31,0),
  nd:nd3('msr'),
  nd12r:nd3('12r'),
  nd1rf:ndRoadster(rfEarly,0x696d71,0,true),
  nd2rf:ndRoadster(rfEarly,0x555a5e,0,true),
  nd3rf:ndRoadster(ndUnderbody(ndRFMesh,true),0x33383c,0,true),
};
