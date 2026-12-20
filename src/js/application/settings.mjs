import {assistLevel, SETUP_FIELDS, defaultSetup, UPGRADE_MAXES, defaultUpgrades} from '../simulation/vehicle-dynamics/config.mjs';
import {clamp} from '../simulation/math.mjs';
import {rearWingFits} from '../simulation/vehicle-dynamics/rear-wings.mjs';
import {t} from '../infrastructure/i18n/index.mjs';

// 车库默认顺序 = 分组（car-catalog CAR_GROUPS）→ 品牌代称序（CAR_BRAND_ORDER）→ 车系年代，
// 不按模型添加顺序。对手车队与切车循环都按本表顺次取，重排后天然同级同品牌。
export const CAR_ORDER=[
  // 赛道：德国 → 意大利 → 美国 → 日本
  'e90','m3g80','x6mf96','saloon03','f458italia','f458speciale','c6z06','gt93','tour01','sport95',
  // 街车：德国 → 英国 → 日本
  'e46330ci','e46330cd','e82135i','e90323','r53','gti7','golf7r','gt86','gryaris','gr86','cl7','dc5','eg6','ek9','s2000','fit08','fit14','na6','na8','nb1','nb8','nc1','nc','nd','zc31s',
