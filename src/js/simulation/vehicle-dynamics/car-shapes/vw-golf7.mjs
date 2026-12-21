// VW Golf VII GTI/R（golf7Shape）。
// 自 body-shapes.mjs 按车族拆分；条目为纯数据对象，聚合层 CAR_SHAPES spread 合并。
import {gti7Mesh,gti7Roofline,gti7SideGlass,golf7rMesh,golf7rRoofline,golf7rSideGlass} from '../golf7-mesh.mjs';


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

export default {
  gti7:golf7Shape(false),
  golf7r:golf7Shape(true),
  // 日规 J150 中期五门。侧窗、窗框和灯角与 Blender 导出数据共用取点。
};
