import {vehicleField} from '../../simulation/vehicle-dynamics/vehicle-records.mjs';
import ZH from '../../infrastructure/i18n/zh.mjs';
import EN from '../../infrastructure/i18n/en.mjs';
import {foldSearchChars,tOr} from '../../infrastructure/i18n/index.mjs';

// Browsing categories describe the car in the game. Drive, cylinders and
// performance come from the live spec, never from the prototype description.
export const CAR_CATALOG=vehicleField('catalog');
export const CAR_FAMILIES={};
for(const [id,{key,rank,badge,year,gearbox,market,cover}] of Object.entries(vehicleField('family'))){
  const family=CAR_FAMILIES[key]??={versions:[]};
  if(cover)family.cover=id;
  const version=[id,badge,year,gearbox];
  if(market!=null)version.push(market);
  family.versions[rank]=version;
}
const variants = new Map();
for (const [family, {versions}] of Object.entries(CAR_FAMILIES)) {
  versions.forEach(([id, badge, year, gearbox, market], rank) => {
    variants.set(id, {family, badge, year, gearbox, market, rank});
  });
}

export function carFamilyId(id) {
  return variants.get(id)?.family;
}

// Filter individual cars first. A single remaining match is directly
// selectable. A sorted family occupies the position of its first result.
export function carModelCards(results, current, sort = 'default', covers) {
  const cards = [], grouped = new Map();
  for (const item of results) {
    const version = variants.get(item.id);
    if (!version) {
      cards.push(item);
      continue;
    }
    const {family} = version;
    if (!grouped.has(family)) {
      const card = {family, first:item, versions:[]};
      grouped.set(family, card);
      cards.push(card);
    }
    grouped.get(family).versions.push({...item, ...version, badge:tOr('car.'+item.id+'.badge',version.badge)});
  }
  return cards.map(card => {
    if (!card.versions) return card;
    const {family, versions} = card;
    if (versions.length === 1) return card.first;
    const preferred = versions.find(v => v.id === CAR_FAMILIES[family].cover) || versions[0];
    if (sort === 'default') versions.sort((a,b) => a.rank - b.rank);
    // A filter may temporarily hide the saved trim. Never overwrite it here.
    const saved = covers?.get(family);
    const cover = versions.find(v => v.id === current) || versions.find(v => v.id === saved) || preferred;
    // Keep the E90 in a stable section when switching between the two
    // trims. Filtering by class still returns the corresponding car alone.
    return {...cover, group:preferred.group, versions};
  });
}

// 品牌口径：车辆与车库一律显示真实品牌（zh/en 词典 cars.make.*），key 指向真车血统。
// 商用车按底盘厂归属：房车=奔驰 Sprinter、三款货车=扶桑 Shogun、公交=Alexander Dennis（上装为改编建模）。
// 默认浏览顺序 = 分组（CAR_GROUPS）→ 本表品牌序 → 车系年代（CAR_ORDER 落实）。
export const CAR_BRAND_ORDER = [
  'bmw', 'mercedes', 'audi', 'porsche', 'volkswagen', 'mini',
  'toyota', 'honda', 'mazda', 'nissan', 'subaru', 'suzuki', 'mitsubishi', 'yamaha', 'isuzu', 'fuso', 'adl',
  'ferrari', 'bcs', 'chevrolet', 'dodge', 'ford',
  'cfmoto', 'zxmoto',
  'polygon',
];
// 品牌地区口径：目录「按地区」档位与搜索索引用，key 对应 i18n cars.region.*（真实血统，上装改编不改变归属）。
export const CAR_BRAND_REGION = {
  bmw:'germany', mercedes:'germany', audi:'germany', porsche:'germany', volkswagen:'germany',
  mini:'britain', adl:'britain',
  toyota:'japan', honda:'japan', mazda:'japan', nissan:'japan', subaru:'japan', suzuki:'japan',
  mitsubishi:'japan', yamaha:'japan', isuzu:'japan', fuso:'japan',
  ferrari:'italy', bcs:'italy',
  chevrolet:'america', dodge:'america', ford:'america',
  cfmoto:'china', zxmoto:'china',
  polygon:'indonesia',
};
export const CAR_REGION_ORDER = ['japan', 'germany', 'america', 'britain', 'italy', 'china', 'indonesia'];
export const CAR_GROUPS = ['race', 'street', 'rally', 'daily', 'ev', 'utility', 'bike', 'bicycle'];
// 目录浏览档位（530 renderCarSections / car-filters 三档切换共用）：车多以后按不同维度分节找车。
export const CAR_VIEWS = ['make', 'group', 'region'];
const limits = {power:[150, 250, 400, 600], weight:[1200, 1500, 1800, 2100]};
export const CAR_FACETS = {
  make: CAR_BRAND_ORDER.filter(m => Object.values(CAR_CATALOG).some(c => c.make === m)),
  body: ['coupe', 'prototype', 'roadster', 'convertible', 'sedan', 'wagon', 'hatch', 'suv', 'mpv', 'pickup', 'van', 'motorhome', 'bus', 'truck', 'semi', 'tractor', 'bike', 'bicycle'],
  drive: ['fwd', 'rwd', 'awd'],
  engine: ['na', 'turbo', 'supercharged', 'hybrid', 'electric', 'pedal'],
  cylinders: ['1', '2', '3', '4', '5', '6', '8', '10', 'rotary', 'rotary4', '0', 'pedal'],
  power: ['0', ...limits.power.map(String)],
  weight: ['0', ...limits.weight.map(String)],
  upgrades: ['stock', 'upgraded'],
};
export const CAR_SORTS = ['default', 'powerDesc', 'powerAsc', 'light', 'heavy', 'ratio', 'sprint'];
const fields = ['group', ...Object.keys(CAR_FACETS)];

export function carFilterLabel(field, value, translate) {
  if (value === 'all') return translate('menu.carfilter.all');
  if (field === 'group') return translate('menu.carfilter.' + value);
  if (field === 'region') return translate('cars.region.' + value);
  if (field === 'drive') return translate('carSpec.drive.' + value);
  if (field === 'cylinders' && value === 'rotary') return translate('cars.rotary');
  if (field === 'cylinders' && value === 'rotary4') return translate('cars.rotary4');
  if (field === 'cylinders' && value === 'pedal') return translate('cars.engine.pedal');
  if (field === 'cylinders') return value === '0' ? translate('cars.engine.electric') : translate('cars.cylCount', {n:value});
  if (limits[field]) {
    const max = limits[field].find(n => n > Number(value));
    if (value === '0') return '< ' + max;
    return max ? value + '–' + (max - 1) : '≥ ' + value;
  }
  return translate('cars.' + field + '.' + value);
}

// 目录分节：把 browse 的结果按浏览档位分桶（make=品牌 / group=类别 / region=地区）。
// 桶序跟对应维度表，桶内保持 results 原序（CAR_ORDER 与所选排序都不动），空桶不出现。
export function carSections(results, view) {
  const buckets = new Map();
  for (const item of results) {
    const key = view === 'make' ? item.make : view === 'region' ? CAR_BRAND_REGION[item.make] : item.group;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(item);
  }
  const table = view === 'make' ? CAR_BRAND_ORDER : view === 'region' ? CAR_REGION_ORDER : CAR_GROUPS;
  const at = key => {
    const i = table.indexOf(key);
    return i < 0 ? table.length : i;
  };
  return [...buckets.keys()].sort((a, b) => at(a) - at(b)).map(key => ({key, items: buckets.get(key)}));
}

function fold(text) {
  return foldSearchChars(text.normalize('NFKD').toLowerCase()).replace(/[^\p{L}\p{N}]/gu, '');
}

function searchIndex(spec, proto = '', meta) {
  const key = 'car.' + spec.id;
  // 原型描述以真名开头（宝马 335i…），剥掉开头中文字段得到型号，拼出 'bmw335i' 这类
  // key+型号 连写查询（折叠后按前缀命中）。真名本身仍由原型全文与 aliases 覆盖。
  const model = proto.replace(/^[\p{Script=Han}]+[·\s]*/u, '').trim();
  const variant = variants.get(spec.id);
  const values = [proto, model, meta.make + model, spec.drive, meta.make, variant?.badge, variant?.gearbox];
  for (const dict of [ZH, EN]) {
    values.push(dict[key + '.name'], dict[key + '.tag'], dict[key + '.aliases'],
      dict['carSpec.driveFull.' + spec.drive], dict['cars.make.' + meta.make],
      dict['cars.region.' + CAR_BRAND_REGION[meta.make]],
      dict['cars.body.' + meta.body], dict['cars.engine.' + meta.engine]);
    if (variant) values.push(dict['cars.family.' + variant.family], dict['cars.market.' + variant.market]);
    if (spec.cyl) values.push(dict['cars.cylCount'].replace('{n}', spec.cyl));
    // The combined "Hybrid & EV" shortcut is not a powertrain description.
    if (meta.group !== 'ev') values.push(dict['menu.carfilter.' + meta.group]);
  }
  const terms = values.filter(Boolean).flatMap(value => [value, ...value.split(/[\s·（）(),，/]+/u)]);
  const words = [...new Set(terms.map(fold).filter(Boolean))];
  // Match displacement and chassis decimals literally. Folding 2.0 into
  // 20 would accidentally select every model year in the 2000s.
  const decimals = new Set(values.join(' ').match(/\d+\.\d+/g));
  return term => {
    // NA 是初代 MX-5 的代号。避免 Naturally aspirated 的前缀命中全部自吸车。
    if (term.includes('.')) return decimals.has(term);
    // M5 is a model name. M54 and M57 remain searchable as engine codes.
    if (term === 'm5' || term === 's' || (term === 'sp' && ['nd','ndrf'].includes(carFamilyId(spec.id)))) return words.includes(term);
    if (term === 'na') return spec.id === 'na6' || spec.id === 'na8';
    if (term === 'ev' || term === 'bev') return meta.engine === 'electric';
    if (term === 'hev') return meta.engine === 'hybrid';
    if (term === '4wd') return spec.drive === 'awd';
    if (meta.group !== 'bike' && term === spec.id) return true;
    // Latin prefixes avoid accidental matches like "rally" in "naturally".
    return /^[a-z]/.test(term)
      ? words.some(word => word.startsWith(term))
      : words.some(word => word.includes(term));
  };
}

function band(field, number) {
  return String(limits[field].filter(n => number >= n).pop() ?? 0);
}

// "Prius c" is the Aqua overseas. Its Chinese spelling lives in the zh dict
// so this migrated file stays free of CJK literals.
const priusC = new RegExp('(?:prius|' + ZH['car.hybrid12.prius'] + ')[\\s-]*c\\b', 'gi');

// Keep the bilingual search index across language changes. Spec and upgrade
// values are read when the list opens or a selection changes, never per frame.
export function createCarCatalog({order, specs, prototypes, peaks, upgradeSig, acceleration}) {
  const cars = order.map(id => {
    const meta = CAR_CATALOG[id];
    return {id, meta, matches:searchIndex(specs[id], prototypes[id], meta)};
  });
  return function browse({query = '', sort = 'default', ...filters} = {}) {
    // Search a complete model name before splitting it into prefix terms.
    // "Prius c" is the Aqua overseas. "Gen 2" must not match every year containing a 2.
    const terms = query.normalize('NFKC')
      .replace(priusC, 'Aqua')
      // Keep Evo V distinct from VI and from the 5 in a shared 5MT badge.
      .replace(/\bevo(?:lution)?[ -]?(iii|vi|v|[356])\b/gi, (_, n) => 'evo' + ({iii:3, v:5, vi:6}[n.toLowerCase()] ?? n))
      .replace(/\bgen\s+(?=\d+\b)/gi, 'gen')
      .replace(/\b(nd[123]?)[- ]?(1\.5|2\.0)\b/gi, '$1 $2')
      .split(/\s+/).map(word => /^(\d+\.\d+)l?$/i.exec(word)?.[1] || fold(word)).filter(Boolean);
    const active = fields.filter(k => filters[k] && filters[k] !== 'all');
    const counts = Object.fromEntries(fields.map(k => [k, {all:0}]));
    const results = [];
    for (const {id, meta, matches} of cars) {
      if (!terms.every(matches)) continue;
      const spec = specs[id], {ps, tQ:torque} = peaks(spec), mass = spec.mass;
      const item = {id, ...meta, ps, torque, mass, drive:spec.drive, cylinders:spec.bicycle?'pedal':spec.rotors===4?'rotary4':spec.rotors?'rotary':String(spec.cyl),
        power:band('power', ps), weight:band('weight', mass),
        upgrades:upgradeSig(id) ? 'upgraded' : 'stock'};
      // Count alternatives with all OTHER conditions applied, so switching
      // a single filter never requires clearing it first.
      const missed = active.filter(k => item[k] !== filters[k]);
      if (missed.length > 1) continue;
      for (const k of missed.length ? missed : fields) {
        counts[k].all++;
        counts[k][item[k]] = (counts[k][item[k]] || 0) + 1;
      }
      if (!missed.length) results.push(item);
    }
    if (sort === 'sprint') {
      for (const item of results) item.seconds = acceleration(specs[item.id], 'tarmac').zeroTo100;
    }
    const by = {
      powerDesc:(a, b) => b.ps - a.ps,
      powerAsc:(a, b) => a.ps - b.ps,
      light:(a, b) => a.mass - b.mass,
      heavy:(a, b) => b.mass - a.mass,
      ratio:(a, b) => b.ps / b.mass - a.ps / a.mass,
      sprint:(a, b) => (a.seconds ?? Infinity) - (b.seconds ?? Infinity),
    };
    if (by[sort]) results.sort(by[sort]);
    return {results, counts, total:order.length};
  };
}
