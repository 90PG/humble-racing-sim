// 摩托与山地车（motorcycleShape 逐车规格 + mtbShape）。
// 自 body-shapes.mjs 按车族拆分；条目为纯数据对象，聚合层 CAR_SHAPES spread 合并。
import {mtbShape} from '../mountain-bike.mjs';
import {motorcycleShape} from '../motorcycles.mjs';

export default {
  r1:motorcycleShape('r1'),
  cf450sr:motorcycleShape('cf450sr'),
  zx820rr:motorcycleShape('zx820rr'),
  mt03:motorcycleShape('mt03'),
  monkey125:motorcycleShape('monkey125'),
  mc22:motorcycleShape('mc22'),
  sv650:motorcycleShape('sv650'),
  gsxr750:motorcycleShape('gsxr750'),
  vstrom650:motorcycleShape('vstrom650'),
  mtb:mtbShape('mtb'),
  xtrada7:mtbShape('xtrada7'),
};
