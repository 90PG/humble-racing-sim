// Honda Fit 四代（共享 fit-mesh）。
// 自 body-shapes.mjs 按车族拆分；条目为纯数据对象，聚合层 CAR_SHAPES spread 合并。
import {fit01Shape,fit08Shape,fit14Shape,fit20Shape} from '../fit-mesh.mjs';

export default {
  fit01:{...fit01Shape,rimColor:0xe7e9ee},
  fit08:{...fit08Shape,rimColor:0xdde2e9},
  fit14:{...fit14Shape,rimColor:0x48505a},
  fit20:{...fit20Shape,rimColor:0x272c32},
};
