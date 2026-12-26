#!/usr/bin/env node
// 加车登记完整性审计：每台 CAR_ORDER 里的车必须在各登记映射里都有条目。
// 新增车型后运行 `node tools/car-registration-audit.mjs`——缺哪项补哪项，
// 否则 makeCar/换轮/车漆/车流会在运行期直接崩（factoryOptions[id] is not iterable 这类）。
import {CAR_ORDER} from '../src/js/application/settings.mjs';
import {CAR_SHAPES} from '../src/js/simulation/vehicle-dynamics/body-shapes.mjs';
import {createPowertrain} from '../src/js/simulation/vehicle-dynamics/310-car-specs.mjs';
import fs from 'node:fs';

const {CAR_SPECS} = createPowertrain({});
const read = f => fs.readFileSync(new URL('../'+f, import.meta.url), 'utf8');
const keys = (src, name) => {
  const m = src.match(new RegExp('\\b'+name+'\\s*=\\s*\\{([\\s\\S]*?)\\n};'));
  // 条目逗号密集排布（一行多条），按 body 内全部 `键:` 提取
  return m ? [...m[1].matchAll(/([A-Za-z0-9]+[0-9]*):/g)].map(x=>x[1]) : [];
};

const fitmentSrc = read('src/js/simulation/vehicle-dynamics/wheel-fitment.mjs');
const rimSrc = read('src/js/simulation/vehicle-dynamics/rim-styles.mjs');
const paintSrc = read('src/js/simulation/vehicle-dynamics/paint-options.mjs');
const catalogSrc = read('src/js/presentation/hud/car-catalog.mjs');
const trafficSrc = read('src/js/world/road-network/traffic.mjs');
const zhSrc = read('src/js/infrastructure/i18n/zh.mjs');
const enSrc = read('src/js/infrastructure/i18n/en.mjs');

const checks = [
  ['CAR_SHAPES（车身截面）', id => !!CAR_SHAPES[id]],
  ['CAR_SPECS（动力规格）', id => !!CAR_SPECS[id]],
  ['车型制动器（前后轴）', id => {
    const brakes=CAR_SPECS[id]?.brakes;
    return brakes?.id===id && brakes.front?.diameter>0 && brakes.rear?.diameter>0;
  }],
  ['fitments（轮距/轮辋）', id => keys(fitmentSrc, 'fitments').includes(id)],
  ['factory（原厂轮）', id => keys(rimSrc, 'factory').includes(id)],
  ['factoryOptions（原厂轮可选风格）', id => keys(rimSrc, 'factoryOptions').includes(id)],
  ['paint-options（车漆目录）', id => keys(paintSrc, 'palettes').includes(id) || keys(paintSrc, 'factoryPalettes').includes(id) || new RegExp('\\b'+id+'\\b').test(paintSrc)],
  ['CAR_CATALOG（车型目录）', id => keys(catalogSrc, 'CAR_CATALOG').includes(id)],
  ['trafficValues（车流价值）', id => id === 'mtb' || keys(trafficSrc, 'trafficValues').includes(id)],
  ['zh 车名', id => new RegExp("car\\."+id+"\\.name").test(zhSrc) || new RegExp("'car\\."+id+".name'").test(zhSrc)],
  ['en 车名', id => new RegExp("car\\."+id+"\\.name").test(enSrc) || new RegExp("'car\\."+id+".name'").test(enSrc)],
];

let bad = 0;
for (const id of CAR_ORDER) {
  const missing = checks.filter(check => !check[1](id)).map(check => check[0]);
  if (missing.length) {
    console.log(id.padEnd(12), '缺:', missing.join('、'));
    bad++;
  }
}
if (!bad) console.log('全部', CAR_ORDER.length, '台车登记完整 ✓');
else console.log('\n', bad, '台车有缺项——按上面清单补齐后再构建。');
process.exit(bad ? 1 : 0);
