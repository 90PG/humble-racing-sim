import ZH from '../../infrastructure/i18n/zh.mjs';
import EN from '../../infrastructure/i18n/en.mjs';
import {foldSearchChars,tOr} from '../../infrastructure/i18n/index.mjs';

// Browsing categories describe the car in the game. Drive, cylinders and
// performance come from the live spec, never from the prototype description.
function model(group, make, body, engine) {
  return {group, make, body, engine};
}

export const CAR_CATALOG = {
  mtb:         model('bicycle', 'makara',    'bicycle',  'pedal'),
  x7g07:       model('daily',   'bmw',       'suv',      'turbo'),
  e60535d:     model('daily',  'bmw',         'sedan',    'turbo'),
  cl7:         model('street', 'honda',       'sedan',    'na'),
  r53:         model('street', 'mini',        'hatch',    'supercharged'),
  e46330ci:    model('street', 'bmw',         'coupe',    'na'),
  e46330cd:    model('street', 'bmw',         'coupe',    'turbo'),
  e46325i:     model('street', 'bmw',         'sedan',    'na'),
  e46330i:     model('street', 'bmw',         'sedan',    'na'),
  e46325it:    model('street', 'bmw',         'wagon',    'na'),
  e46330it:    model('street', 'bmw',         'wagon',    'na'),
  e46325ti:    model('street', 'bmw',         'hatch',    'na'),
  e46325tilci: model('street', 'bmw',         'hatch',    'na'),
  e46m3:       model('race',   'bmw',         'coupe',       'na'),
  e46330cicab: model('street', 'bmw',         'convertible', 'na'),
  e46m3cab:    model('race',   'bmw',         'convertible', 'na'),
  e82135i:     model('race',   'bmw',         'coupe',    'turbo'),
  nb1:         model('street', 'mazda',       'roadster', 'na'),
  nb8:         model('street', 'mazda',       'roadster', 'na'),
  nc1:         model('street', 'mazda',       'roadster', 'na'),
  nc2:         model('street', 'mazda',       'roadster', 'na'),
  nc:          model('street', 'mazda',       'roadster', 'na'),
  nc1rht:      model('street', 'mazda',       'roadster', 'na'),
  nc2rht:      model('street', 'mazda',       'roadster', 'na'),
  nc3rht:      model('street', 'mazda',       'roadster', 'na'),
  nd115:       model('street', 'mazda',       'roadster', 'na'),
  nd120:       model('street', 'mazda',       'roadster', 'na'),
  nd215:       model('street', 'mazda',       'roadster', 'na'),
  nd220:       model('street', 'mazda',       'roadster', 'na'),
  nd315:       model('street', 'mazda',       'roadster', 'na'),
  nd320:       model('street', 'mazda',       'roadster', 'na'),
  nd:          model('street', 'mazda',       'roadster', 'na'),
  nd12r:          model('street', 'mazda',       'roadster', 'na'),
  nd1rf:       model('street', 'mazda',       'roadster', 'na'),
  nd2rf:       model('street', 'mazda',       'roadster', 'na'),
  nd3rf:       model('street', 'mazda',       'roadster', 'na'),
  gti7:        model('street', 'volkswagen',  'hatch',    'turbo'),
  golf7r:      model('street', 'volkswagen',  'hatch',    'turbo'),
  focusrs:     model('street', 'ford',        'hatch',    'turbo'),
  prado14:     model('rally',  'toyota',      'suv',      'na'),
  dc5:         model('street', 'honda',       'coupe',    'na'),
  dc5fl:       model('street', 'honda',       'coupe',    'na'),
  dc5s:        model('street', 'honda',       'coupe',    'na'),
  eg6:         model('street', 'honda',       'hatch',    'na'),
  gtir:        model('rally',  'nissan',  'hatch',    'turbo'),
  evo3:        model('rally',  'mitsubishi',  'sedan',    'turbo'),
  e87120i:     model('daily',  'bmw',         'hatch',    'na'),
  r1:          model('bike',   'yamaha',      'bike',     'na'),
  cf450sr:     model('bike',   'cfmoto',      'bike',     'na'),
  zx820rr:     model('bike',   'zxmoto',      'bike',     'na'),
  vipervx:     model('race',    'dodge',     'coupe',    'na'),
  c6z06:       model('race',    'chevrolet', 'coupe',    'na'),
  f458italia:  model('race',    'ferrari',   'coupe',    'na'),
  f458speciale:model('race',    'ferrari',   'coupe',    'na'),
  a3rally:     model('rally',   'audi',      'hatch',    'turbo'),
  e90323:      model('street',  'bmw',       'sedan',    'na'),
  e90:         model('race',    'bmw',       'sedan',    'turbo'),
  m3g80:       model('race',    'bmw',       'sedan',    'turbo'),
  sq7:         model('street',  'audi',      'suv',      'turbo'),
  x6mf96:      model('race',    'bmw',       'suv',      'turbo'),
  cayman98727: model('street',  'porsche',   'coupe',    'na'),
  cayman987:   model('street',  'porsche',   'coupe',    'na'),
  taycan:      model('ev',      'porsche',   'sedan',    'electric'),
  broncoraptor:model('rally',   'ford',      'suv',      'turbo'),
  wrx:         model('rally',   'subaru',    'sedan',    'turbo'),
  wrxsti:      model('rally',   'subaru',    'sedan',    'turbo'),
  ep3:         model('street', 'honda',       'hatch',    'na'),
  ep3fl:       model('street', 'honda',       'hatch',    'na'),
  fd2:         model('street', 'honda',       'sedan',    'na'),
  fl5:         model('street', 'honda',       'hatch',    'turbo'),
  ek9:         model('street',  'honda',     'hatch',    'na'),
  ek9race:         model('street',  'honda',     'hatch',    'na'),
  ek9fl:         model('street',  'honda',     'hatch',    'na'),
  ek9flrace:         model('street',  'honda',     'hatch',    'na'),
  ek9rx:         model('street',  'honda',     'hatch',    'na'),
  s2000:       model('street',  'honda',     'roadster', 'na'),
  na6:         model('street',  'mazda',     'roadster', 'na'),
  na8:         model('street',  'mazda',     'roadster', 'na'),
  gryaris:     model('street',  'toyota',    'hatch',    'turbo'),
  grs184:      model('street',  'toyota',    'sedan',    'na'),
  gt86:        model('street',  'toyota',    'coupe',    'na'),
  rx8:         model('street',  'mazda',     'coupe',    'na'),
  gr86:        model('street',  'toyota',    'coupe',    'na'),
  f45tourer:   model('daily',   'bmw',       'mpv',      'turbo'),
  f60jcw:      model('daily',   'mini',      'suv',      'turbo'),
  majesta04:   model('daily',   'toyota',    'sedan',    'na'),
  sedan05:     model('daily',   'toyota',    'sedan',    'na'),
  pickup15:    model('utility', 'toyota',    'pickup',   'turbo'),
  hiace200:    model('utility', 'toyota',    'van',      'turbo'),
  van20:       model('utility', 'toyota',    'van',      'turbo'),
  campervan:   model('utility', 'mercedes',  'motorhome','turbo'),
  bus:         model('utility', 'adl',       'bus',      'turbo'),
  logtruck:    model('utility', 'fuso',      'truck',    'turbo'),
  stocktruck:  model('utility', 'fuso',      'truck',    'turbo'),
  milktruck:   model('utility', 'fuso',      'truck',    'turbo'),
  containertruck:model('utility','isuzu', 'truck',    'turbo'),
  fv2653:      model('utility', 'fuso',      'semi',     'turbo'),
  fp1640:      model('utility', 'fuso',      'semi',     'turbo'),
  sv650:       model('bike',    'suzuki',    'bike',     'na'),
  gsxr750:     model('bike',    'suzuki',    'bike',     'na'),
  vstrom650:   model('bike',    'suzuki',    'bike',     'na'),
  tractor:     model('utility', 'bcs',       'tractor',  'na'),
  hybrid12:    model('ev',      'toyota',    'hatch',    'hybrid'),
  nhw20:       model('ev',      'toyota',    'hatch',    'hybrid'),
  liftback10:  model('ev',      'toyota',    'hatch',    'hybrid'),
  mt03:        model('bike',    'yamaha',    'bike',     'na'),
  monkey125:   model('bike',    'honda',     'bike',     'na'),
  mc22:        model('bike',    'honda',     'bike',     'na'),
  city13:      model('daily',   'suzuki',    'hatch',    'na'),
  zc31s:       model('street',   'suzuki',    'hatch',    'na'),
  utility16:   model('daily',   'toyota',    'suv',      'na'),
  crv:         model('daily',   'honda',     'suv',      'na'),
  gt93:        model('race',    'toyota',    'coupe',    'turbo'),
  tour01:      model('race',    'toyota',    'sedan',    'turbo'),
  r32:         model('race',    'nissan',    'coupe',    'turbo'),
  r34:         model('race',    'nissan',    'coupe',    'turbo'),
  r35:         model('race',    'nissan',    'coupe',    'turbo'),
  sport95:     model('race',    'nissan',    'coupe',    'turbo'),
  saloon03:    model('race',    'mercedes',  'sedan',    'supercharged'),
  fit01:       model('daily',   'honda',     'hatch',    'na'),
  fit08:       model('street',  'honda',     'hatch',    'na'),
  fit14:       model('street',  'honda',     'hatch',    'na'),
  fit20:       model('daily',   'honda',     'hatch',    'na'),
};

// Only merge explicitly related trims in the browser. A stored vehicle id
// still owns its setup, lap times, network identity and physics. Each family
// has a preferred thumbnail and an ordered list of [id, badge, year, gearbox, market].
export const CAR_FAMILIES = {
  ek9: {cover:'ek9', versions:[
    ['ek9','E-EK9',1997,'5MT','jp'], ['ek9race','E-EK9 Race Base',1997,'5MT','jp'],
    ['ek9fl','GF-EK9',1998,'5MT','jp'], ['ek9flrace','GF-EK9 Motorsport Base',1998,'5MT','jp'],
    ['ek9rx','GF-EK9 Type RX',1999,'5MT','jp'],
  ]},
  ep3: {cover:'ep3', versions:[
    ['ep3','EP3',2001,'6MT','jp'], ['ep3fl','EP3 FL',2004,'6MT','jp'],
  ]},
  dc5: {cover:'dc5', versions:[
    ['dc5','LA-DC5',2001,'6MT','jp'], ['dc5fl','ABA-DC5',2004,'6MT','jp'],
    ['dc5s','Type S',2004,'5MT','jp'],
  ]},
  na: {cover:'na6', versions:[
    ['na6','NA6 1.6',1989,'5MT','jp'], ['na8','NA8 1.8 Spec V',1993,'5MT','jp'],
  ]},
  nb: {cover:'nb8', versions:[
    ['nb1','NB1 RS',1998,'6MT','jp'], ['nb8','NB2 RS',2002,'6MT','jp'],
  ]},
  nc: {cover:'nc', versions:[
    ['nc1','NC1 RS',2005,'6MT','jp'], ['nc2','NC2 RS',2009,'6MT','jp'], ['nc','NC3 RS',2014,'6MT','jp'],
  ]},
  ncrht: {cover:'nc3rht', versions:[
    ['nc1rht','NC1 RS RHT',2006,'6MT','jp'], ['nc2rht','NC2 RS RHT',2009,'6MT','jp'], ['nc3rht','NC3 RS RHT',2014,'6MT','jp'],
  ]},
  nd: {cover:'nd', versions:[
    ['nd115','ND1 1.5 S',2015,'6MT','jp'], ['nd120','ND1 2.0 Limited',2016,'6MT','nz'],
    ['nd215','ND2 1.5 S',2019,'6MT','jp'], ['nd220','ND2 2.0 Limited',2021,'6MT','nz'],
    ['nd315','ND3 1.5 S',2024,'6MT','jp'], ['nd320','ND3 2.0 SP',2026,'6MT','nz'],
    ['nd','ND3 2.0 MSR',2025,'6MT','jp'], ['nd12r','ND3 2.0 MSR 12R',2025,'6MT','jp'],
  ]},
  ndrf: {cover:'nd3rf', versions:[
    ['nd1rf','ND1 2.0 RF RS',2016,'6MT','jp'], ['nd2rf','ND2 2.0 RF RS',2018,'6MT','jp'],
    ['nd3rf','ND3 2.0 RF RS',2024,'6MT','jp'],
  ]},
  e46: {cover:'e46330ci', versions:[
    ['e46330ci','330Ci',2002,'5MT'], ['e46330cd','330Cd M Sport',2004,'6MT'],
  ]},
  e46Sedan: {cover:'e46325i', versions:[
    ['e46325i','325i',2001,'5MT','eu'], ['e46330i','330i M Sport',2004,'6MT','eu'],
  ]},
  e46Touring: {cover:'e46325it', versions:[
    ['e46325it','325i',2001,'5MT','eu'], ['e46330it','330i M Sport',2004,'6MT','eu'],
  ]},
  e46Compact: {cover:'e46325ti', versions:[
    ['e46325ti','325ti',2001,'5MT','eu'], ['e46325tilci','325ti M Sport',2004,'6MT','eu'],
  ]},
  e46Cab: {cover:'e46330cicab', versions:[
    ['e46330cicab','330Ci M Sport',2004,'6MT','eu'], ['e46m3cab','M3',2004,'6MT','eu'],
  ]},
  e90: {cover:'e90', versions:[
    ['e90323','323i M Sport',2007,'6AT','jp'], ['e90','335i M Sport',2007,'6AT','eu'],
  ]},
  cayman: {cover:'cayman987', versions:[
    ['cayman98727','Cayman 2.7',2007,'5MT','us'], ['cayman987','Cayman S 3.4',2006,'6MT','us'],
  ]},
};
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
// 轮毂 wheel.brand.* 仍沿用「国别+字母」代称，与车辆口径无关。
// 默认浏览顺序 = 分组（CAR_GROUPS）→ 本表品牌序 → 车系年代（CAR_ORDER 落实）。
export const CAR_BRAND_ORDER = [
  'bmw', 'mercedes', 'audi', 'porsche', 'volkswagen', 'mini',
  'toyota', 'honda', 'mazda', 'nissan', 'subaru', 'suzuki', 'mitsubishi', 'yamaha', 'isuzu', 'fuso', 'adl',
  'ferrari', 'bcs', 'chevrolet', 'dodge', 'ford',
  'cfmoto', 'zxmoto',
  'makara',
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
  makara:'nz',
};
export const CAR_REGION_ORDER = ['japan', 'germany', 'america', 'britain', 'italy', 'china', 'nz'];
export const CAR_GROUPS = ['race', 'street', 'rally', 'daily', 'ev', 'utility', 'bike', 'bicycle'];
// 目录浏览档位（530 renderCarSections / car-filters 三档切换共用）：车多以后按不同维度分节找车。
export const CAR_VIEWS = ['make', 'group', 'region'];
const limits = {power:[150, 250, 400, 600], weight:[1200, 1500, 1800, 2100]};
export const CAR_FACETS = {
  make: CAR_BRAND_ORDER.filter(m => Object.values(CAR_CATALOG).some(c => c.make === m)),
  body: ['coupe', 'roadster', 'convertible', 'sedan', 'wagon', 'hatch', 'suv', 'mpv', 'pickup', 'van', 'motorhome', 'bus', 'truck', 'semi', 'tractor', 'bike', 'bicycle'],
  drive: ['fwd', 'rwd', 'awd'],
  engine: ['na', 'turbo', 'supercharged', 'hybrid', 'electric', 'pedal'],
  cylinders: ['1', '2', '3', '4', '5', '6', '8', '10', 'rotary', '0', 'pedal'],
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
    if (term === 's' || (term === 'sp' && ['nd','ndrf'].includes(carFamilyId(spec.id)))) return words.includes(term);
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
      .replace(/\bgen\s+(?=\d+\b)/gi, 'gen')
      .replace(/\b(nd[123]?)[- ]?(1\.5|2\.0)\b/gi, '$1 $2')
      .split(/\s+/).map(word => /^(\d+\.\d+)l?$/i.exec(word)?.[1] || fold(word)).filter(Boolean);
    const active = fields.filter(k => filters[k] && filters[k] !== 'all');
    const counts = Object.fromEntries(fields.map(k => [k, {all:0}]));
    const results = [];
    for (const {id, meta, matches} of cars) {
      if (!terms.every(matches)) continue;
      const spec = specs[id], {ps, tQ:torque} = peaks(spec), mass = spec.mass;
      const item = {id, ...meta, ps, torque, mass, drive:spec.drive, cylinders:spec.bicycle?'pedal':spec.rotors?'rotary':String(spec.cyl),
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
