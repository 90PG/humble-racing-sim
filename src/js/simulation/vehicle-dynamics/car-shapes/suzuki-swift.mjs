// 日规初期五门。两套包围、尾管和原厂尾翼随各车网格导出。
import xs from '../zc21s-mesh.mjs';
import sport from '../zc31s-mesh.mjs';

// 共用车库取景范围，保留 Sport 下包围和前后悬的尺寸差。
const swift={portraitGroup:['city13','zc31s'],paintRoughness:.49,headIntensity:.65};
export default {
  city13:{...swift,...xs,rimColor:0xd4d9de},
  zc31s:{...swift,...sport,rimColor:0xd9dcdf}
};
