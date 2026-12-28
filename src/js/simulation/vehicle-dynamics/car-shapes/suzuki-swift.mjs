// 日规五门。各代 Sport 的包围、双出尾管和原厂尾翼随车身网格导出。
import xs from '../zc21s-mesh.mjs';
import sport from '../zc31s-mesh.mjs';
import zc32s from '../zc32s-mesh.mjs';
import zc33s from '../zc33s-mesh.mjs';

// 共用车库取景范围，保留 Sport 下包围和前后悬的尺寸差。
const swift={portraitGroup:['city13','zc31s','zc32s','zc33s'],paintRoughness:.49,headIntensity:.65};
export default {
  city13:{...swift,...xs,rimColor:0xd4d9de},
  zc31s:{...swift,...sport,rimColor:0xd9dcdf},
  zc32s:{...swift,...zc32s,rimColor:0xced2d7},
  zc33s:{...swift,...zc33s,rimColor:0x262932}
};
