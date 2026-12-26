// Mazda MX-5 软顶开篷系列。各代单独标定，改款保留独立车身和轮面。
// 自 body-shapes.mjs 按车族拆分；条目为纯数据对象，聚合层 CAR_SHAPES spread 合并。
import {ncFramedWindscreen} from './nc-header.mjs';
import {ncDeck} from './nc-deck.mjs';
import {nc1Mesh,nc2Mesh,nc3Mesh} from '../nc-mesh.mjs';
import {ndMesh,ndEarlyMesh} from '../nd-mesh.mjs';
import {naNose} from '../na-nose.mjs';
import {naWindscreen,nbWindscreen} from '../mx5-windscreens.mjs';
import {roadsterShape} from './shared.mjs';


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
    // NB1 / NB2 俯视图：轴间中点 x=327，收篷从 x=445 延伸到 521，最宽处 y=46…276。
    // 从前向后的 [纵向位置、半宽、高度]，侧视图在后轴前方隆起。
    foldedTopSections:[[-.75,.71,.875],[-.963,.693,.946],[-1.144,.54,.924],[-1.206,.29,.91]],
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

// 软顶开篷，车身和座舱来自 Mazda-MX-5-ND/docs/model.py。以新西兰版高 1230 mm 为基准，日规 S、MSR 分别高 5、15 mm。
function ndRoadster(mesh,rimColor,lift=0){
  return {
    mesh,rimColor,sill:.151,headIntensity:.47,paintRoughness:.39,archLiners:true,blackMirrors:true,
    body:[[-2.005,.428,.857],[-1.155,.8675,.918,.2145,.149],[-.803,.8585,.862,.145,.093],
      [.269,.840,.827,.107,.128],[1.155,.8675,.831,.1605,.152],[1.91,.432,.650]],
    cockpit:[-.803,.269,.635],seat:-.459,trafficGlassAlpha:true,
    windscreen:[.827,.733,.269,1.23,.571,-.166],
    cabin:[[.827,.733,-.803,.269,.714,.862],[1.23,.571,-.683,-.166,.571,.862]],
    headCenter:[.598,.598+lift,1.622598],frontIndicator:[.681,.599+lift,1.568144],
    rearIndicator:[.608,.714+lift,-1.720084],indicatorSize:[.066,.032]
  };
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
  nd115:ndRoadster(ndEarlyMesh,0x2e3238,.005),
  nd120:ndRoadster(ndEarlyMesh,0xb8bdc4),
  nd215:ndRoadster(ndEarlyMesh,0x30343a,.005),
  nd220:ndRoadster(ndEarlyMesh,0xb0b7bf),
  nd315:ndRoadster(ndMesh,0x2d3239,.005),
  nd320:ndRoadster(ndMesh,0x272c31),
  nd:ndRoadster(ndMesh,0x22262b,.015),
  nd12r:ndRoadster(ndMesh,0x22262b,.015),
};
