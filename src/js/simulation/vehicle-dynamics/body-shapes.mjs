'use strict';
// 车身截面聚合层：具体车型条目在 car-shapes/ 按车族独立文件（一条建模会话一个文件），
// 此处只做 CAR_SHAPES spread 合并、wingFit 注入与统一导出。共享生成器在 car-shapes/shared.mjs。
// 车身：[纵向位置, 半宽, 高度]。座舱：[前高度, 前半宽, 后端, 前端, 后半宽, 后高度]。
import mx5 from './car-shapes/mx5.mjs';
import porsche_cayman from './car-shapes/porsche-cayman.mjs';
import rx8 from './car-shapes/rx8.mjs';
import mazda787b from './car-shapes/mazda787b.mjs';
import toyota_crown from './car-shapes/toyota-crown.mjs';
import toyota_supra from './car-shapes/toyota-supra.mjs';
import toyota_chaser from './car-shapes/toyota-chaser.mjs';
import toyota_corolla from './car-shapes/toyota-corolla.mjs';
import toyota_rav4 from './car-shapes/toyota-rav4.mjs';
import toyota_land_cruiser from './car-shapes/toyota-land-cruiser.mjs';
import toyota_yaris from './car-shapes/toyota-yaris.mjs';
import toyota_hilux from './car-shapes/toyota-hilux.mjs';
import toyota_hiace_van from './car-shapes/toyota-hiace-van.mjs';
import toyota_prius from './car-shapes/toyota-prius.mjs';
import honda from './car-shapes/honda.mjs';
import honda_fit from './car-shapes/honda-fit.mjs';
import honda_s2000 from './car-shapes/honda-s2000.mjs';
import bmw from './car-shapes/bmw.mjs';
import nissan from './car-shapes/nissan.mjs';
import suzuki_swift from './car-shapes/suzuki-swift.mjs';
import mitsubishi from './car-shapes/mitsubishi.mjs';
import dodge_viper from './car-shapes/dodge-viper.mjs';
import ferrari from './car-shapes/ferrari.mjs';
import porsche_taycan from './car-shapes/porsche-taycan.mjs';
import ford_focus from './car-shapes/ford-focus.mjs';
import ford_bronco from './car-shapes/ford-bronco.mjs';
import mini from './car-shapes/mini.mjs';
import chevrolet_corvette from './car-shapes/chevrolet-corvette.mjs';
import audi_sq7 from './car-shapes/audi-sq7.mjs';
import audi_a3 from './car-shapes/audi-a3.mjs';
import vw_golf7 from './car-shapes/vw-golf7.mjs';
import gc8 from './car-shapes/subaru-gc8.mjs';
import subaru_va from './car-shapes/subaru-va.mjs';
import toyota86 from './car-shapes/toyota86.mjs';
import commercial from './car-shapes/commercial.mjs';
import two_wheelers from './car-shapes/two-wheelers.mjs';
import {rearWingFits} from './rear-wings.mjs';
import {fitExhausts} from './exhausts.mjs';

const CAR_SHAPES={
...mx5,...rx8,...mazda787b,...toyota_crown,...toyota_supra,...toyota_chaser,...toyota_corolla,...toyota_rav4,...toyota_land_cruiser,...toyota_yaris,...toyota_hilux,...toyota_hiace_van,...toyota_prius,...honda,...honda_fit,...honda_s2000,...bmw,...nissan,...suzuki_swift,...mitsubishi,...dodge_viper,...ferrari,...porsche_cayman,...porsche_taycan,...ford_focus,...ford_bronco,...mini,...chevrolet_corvette,...audi_sq7,...audi_a3,...vw_golf7,...gc8,...subaru_va,...toyota86,...commercial,...two_wheelers,
};
for(const [type,fit] of Object.entries(rearWingFits))CAR_SHAPES[type].wingFit=fit;
fitExhausts(CAR_SHAPES);
export {CAR_SHAPES};
