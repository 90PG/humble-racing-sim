// Toyota RAV4（XA40）。
// 自 body-shapes.mjs 按车族拆分；条目为纯数据对象，聚合层 CAR_SHAPES spread 合并。
import {rav4Mesh,rav4Roofline,rav4SideGlass} from '../rav4-mesh.mjs';

export default {
  utility16:{
    mesh:rav4Mesh,rimColor:0xa4abb1,sill:.266,frontSill:.312,archLiners:true,
    body:[[-2.345,0,.616],[-1.651,.9225,1.175],[1.522,0.911431,0.953628],[2.26,0,.885]],
    cabin:[[1,.8484,-1.59,1.1,.7728,1.21],[1.635,.6198,-1.665,.145,.6378,1.585]],
    windscreen:[1.11,.72,1.165,1.685],roofline:rav4Roofline,sideGlass:rav4SideGlass,
    headCenter:[.62,.83,2.0844],rearIndicator:[.717,1.09,-2.166945]
  },
  // 三视图坐标和实车尺寸见 reference/blueprints/Toyota-RAV4-2016/README.md。轮轴中点为纵向原点。
  // 1993 年 5 月日规 JZA80 RZ，原厂选装尾翼。https://toyota.jp/ucar/catalog/brand-TOYOTA/car-SUPRA/199305/1000910/
  // https://drawingdatabase.com/wp-content/uploads/2015/07/Supra_MkIV.jpg
};
