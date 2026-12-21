// Mazda MX-5 全系（NA/NB/NC/ND）：共用开篷四视图与同代截面。
// 自 body-shapes.mjs 按车族拆分；条目为纯数据对象，聚合层 CAR_SHAPES spread 合并。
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

export default {
  na6:naRoadster(false),
  na8:naRoadster(true),
  // 2020 欧规三门 Circuit Pack。按轴距标定侧视，估算前悬 805 mm、后悬 630 mm。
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
};
