// Toyota 混动三兄弟（Prius/ Aqua / Liftback，共享 mesh 模块）。
// 自 body-shapes.mjs 按车族拆分；条目为纯数据对象，聚合层 CAR_SHAPES spread 合并。
import {nhw20Shape,liftback10Shape,hybrid12Shape} from '../toyota-hybrid-mesh.mjs';

export default {
  hybrid12:{...hybrid12Shape,rimColor:0xc2c9ce,paintRoughness:.48},
  nhw20:{...nhw20Shape,rimColor:0xbbc3ca},
  liftback10:{...liftback10Shape,rimColor:0xa8afb7},
  // 四代飞度分别导出车壳、车窗和碰撞尺寸。见 reference/blueprints/Honda-Fit-GD3/docs/model.py。
};
