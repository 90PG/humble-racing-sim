// Subaru WRX VA（vaShape：STI 与普通版）。
// 自 body-shapes.mjs 按车族拆分；条目为纯数据对象，聚合层 CAR_SHAPES spread 合并。
import {vabMesh,vagMesh,vaRoofline,vaSideGlass} from '../va-mesh.mjs';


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

export default {
  wrxsti:vaShape(true),
  wrx:vaShape(false),
  // Nissan Pulsar GTI-R RNN14
};
