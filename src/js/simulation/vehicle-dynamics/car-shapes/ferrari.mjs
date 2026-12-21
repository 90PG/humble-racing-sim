// Ferrari 458 Italia/Speciale（f458Shape）。
// 自 body-shapes.mjs 按车族拆分；条目为纯数据对象，聚合层 CAR_SHAPES spread 合并。
import {f458ItaliaMesh,f458SpecialeMesh} from '../f458-mesh.mjs';


function f458Shape(mesh,special){
  const drop=special?.01:0;
  const profile=points=>points.map(([z,y])=>[z,y-drop]);
  return {
    mesh,rimColor:0xb9bfc6,sill:special?.131:.144,frontSill:special?.185:.198,archLiners:true,
    body:special
      ?[[-2.119,.31,.48],[-1.7,.9755,.829],[1.39,.958,.797],[2.452,.285,.453]]
      :[[-2.108,.31,.48],[-1.71,.9685,.829],[1.39,.95,.797],[2.419,.235,.489]],
    cabin:[[.804-drop,.805,-.812,.859,.687,.986-drop],[1.213-drop,.562,-.322,.07,.573,1.196-drop]],
    windscreen:[.823-drop,.742,1.39,1.213-drop,.546,.377],
    roofline:profile([[.859,.804],[.335,1.162],[.07,1.213],[-.322,1.196],[-.518,1.16],[-.812,.986],[-.317,.882],[.339,.806]]),
    sideGlass:profile([[.759,.827],[.255,1.115],[.067,1.146],[-.328,1.097],[-.702,1.002],[-.307,.923],[.258,.852]])
  };
}

// Mk7 前期欧规五门。R 车高低 6 mm，已计入 Blender 顶点和窗线，装配时不再下移。

export default {
  f458italia:f458Shape(f458ItaliaMesh,false),
  f458speciale:f458Shape(f458SpecialeMesh,true),
  // 原型参考：Audi A3 Sportback 拉力版（《飞驰人生3》）
};
