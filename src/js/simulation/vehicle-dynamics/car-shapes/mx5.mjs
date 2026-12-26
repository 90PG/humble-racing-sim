// Mazda MX-5 软顶及电动硬顶系列。各代单独标定，改款保留独立车身和轮面。
// 自 body-shapes.mjs 按车族拆分；条目为纯数据对象，聚合层 CAR_SHAPES spread 合并。
import {ncFramedWindscreen} from './nc-header.mjs';
import {ncDeck} from './nc-deck.mjs';
import {nc1Mesh,nc2Mesh,nc3Mesh} from '../nc-mesh.mjs';
import {assembleND,ndUnderbody,spiritExhausts} from '../nd-parts.mjs';
import {ndEarlyMesh} from '../nd-mesh.mjs';
import {ndRFMesh,ndRFEarlyMesh} from '../nd-rf-mesh.mjs';
import {naNose} from '../na-nose.mjs';
import {roadsterShape} from './shared.mjs';
import {earlyRoadsterGlass} from './early-roadster-glass.mjs';

const naWindscreen=earlyRoadsterGlass(false),nbWindscreen=earlyRoadsterGlass(true);

function naRoadster(specV){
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
    roadsterFlank:{shoulder:[[.40,.08],[.84,.52]],noseRoll:0,deckCrown:[.225,.85],
      door:[[.813,.465],[.815,.456],[.812,.447],[.788,.255],[.778,.238]]},
    cockpitStations:[-.893,.419],
    sections:[[-1.544,.85,.69,.046],[-1.1325,.819,.69],[-.893,.803,.65,.018],
      [-.59,.778,.65,.018],
      [-.13,.765,.65,.018],[.419,.78,.65,.018],[1.1325,.79,.69],
      [1.303,.759357,.69],[1.525,.715,.612,.034]],
    // NA6CE 比 NA8C 长 15 mm，按同轴距估在后杠上。
    tail:{z:specV?-2.0035:-2.0185,bend:.602,curve:[.305,.093],corner:.327,
      outline:[[.334,.612,.658],[.376,.572,.699],[.602,.572,.699],[.655,.579,.69],[.698,.605,.659]],
      // 厢盖收边按纵深、落差和外侧折面收窄的基准高度给出，单位为米。
      deckRoll:[.063,.061,.59],returnX:.674,
      rows:[[.802,.116],[.513,.068],[.491,.017],[.464,0],[.438,.001],[.395,.007],[.319,.045],[.247,.107]],
      // 后视图右侧单出。管口和管根纵深都从后杠最外点量起。
      exhaust:{x:-.505,y:.259,radius:.032,bore:.027,clearance:.056,tip:.096,root:.211}},
    frontIndicator:[.557,.535,1.828],indicatorSize:[.093,.041],
    bonnetMesh:naNose,nose:[1.9515,.19,.453],noseEdge:naNose.edge,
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
    halfWidth:.84,shoulder:1.04,hoodRise:.098,rockerInset:.058,
    // NB1 / NB2 俯视图：轴间中点 x=327，收篷从 x=445 延伸到 521，最宽处 y≈50…272。
    roofColor:0x272a30,fabricTop:{series:'NB',
      // 中央开口从 x=445 开始，两侧各有一段向前包至车门后缝 x=427。
      landing:874,folds:[[-731,602,862],[-621,602,856],[-621,699,847],[-932,692,871],
        [-1069,634,903],[-1164,487,908],[-1205,235,901]],
      hem:[[-966.59,678.73,871.08],[-1066.22,630.31,882.26],[-1141.08,546.02,893.2],
        [-1184.82,438.53,899.77],[-1210.48,248.3,905.1],[-1210.48,0,905.1]]},
    roadsterFlank:{shoulder:[[.445,.061],[.894,.51]],noseRoll:.27,deckCrown:[.225,.901],
      door:[[.811,.428],[.790,.353],[.771,.313],[.762,.285]]},
    cockpitStations:[-.913,.451],
    // 后轮心到尾灯的两站按每米内收 86 mm 共面，厢盖在锁扣后升回原坡度。
    sections:[[-1.516,.884184,.702,.032766],[-1.374,.890451,.702,.020554],[-1.135,.877,.702],[-.913,.862,.69,.024],
      [-.60,.843,.69,.024],[-.19,.837,.69,.024],[.13,.840,.69,.024],
      [.451,.83,.69,.024],[1.135,.85,.701],[1.49,.771187,.613]],
    tail:{z:-2.025,bend:.598,curve:[.224,.062],corner:.316,
      outline:[[.369,.663,.719],[.386,.632,.744],[.43,.613,.761],
        [.598,.608,.78],[.681,.614,.774],[.723,.638,.753],[.741,.675,.719]],
      deckRoll:[.046,.059,.47],returnX:.684,
      rows:[[.866,.097],[.585,.059],[.554,.012],[.534,0],[.385,.011],[.296,.064]],
      exhaust:{x:-.512,y:.257,radius:.040,bore:.0345,clearance:.065,tip:.112,root:.27}},
    // 前期与后期的差别从灯座下方开始，机盖、灯沿和灯座共用上两排截面。
    nose:{z:1.935,bend:.561,curve:[.213,.157],corner:.392,lipWidth:facelift?.702:.657,
      // 靠车标一侧沿小灯内缘收口。向前杠下折的弧线和灯底下方的横线属于车身。
      outline:[[.409,.589,.609],[.422,.566,.631],[.454,.551,.655],[.561,.553,.697],
        [.635,.554,.709],[.698,.556,.705],[.737,.575,.68],[.752,.604,.649]],
      rows:[[.642,.055],[.504,0],...(facelift?[[.252,.026],[.181,.089]]:[[.224,.036],[.185,.115]])]},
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
