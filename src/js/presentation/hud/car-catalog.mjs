import ZH from '../../infrastructure/i18n/zh.mjs';
import EN from '../../infrastructure/i18n/en.mjs';
import {foldSearchChars} from '../../infrastructure/i18n/index.mjs';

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
  e82135i:     model('race',   'bmw',         'coupe',    'turbo'),
  nb1:         model('street', 'mazda',       'roadster', 'na'),
  nb8:         model('street', 'mazda',       'roadster', 'na'),
  nc1:         model('street', 'mazda',       'roadster', 'na'),
  nc2:         model('street', 'mazda',       'roadster', 'na'),
  nc:          model('street', 'mazda',       'roadster', 'na'),
  nd:          model('street', 'mazda',       'roadster', 'na'),
  gti7:        model('street', 'volkswagen',  'hatch',    'turbo'),
  golf7r:      model('street', 'volkswagen',  'hatch',    'turbo'),
  focusrs:     model('street', 'ford',        'hatch',    'turbo'),
  prado14:     model('rally',  'toyota',      'suv',      'na'),
  dc5:         model('street', 'honda',       'coupe',    'na'),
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
  cayman987:   model('street',  'porsche',   'coupe',    'na'),
  taycan:      model('ev',      'porsche',   'sedan',    'electric'),
  broncoraptor:model('rally',   'ford',      'suv',      'turbo'),
  wrx:         model('rally',   'subaru',    'sedan',    'turbo'),
  wrxsti:      model('rally',   'subaru',    'sedan',    'turbo'),
  fd2:         model('street', 'honda',       'sedan',    'na'),
  ek9:         model('street',  'honda',     'hatch',    'na'),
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
export const CAR_GROUPS = ['race', 'street', 'rally', 'daily', 'ev', 'utility', 'bike', 'bicycle'];
const limits = {power:[150, 250, 400, 600], weight:[1200, 1500, 1800, 2100]};
export const CAR_FACETS = {
  make: CAR_BRAND_ORDER.filter(m => Object.values(CAR_CATALOG).some(c => c.make === m)),
  body: ['coupe', 'roadster', 'sedan', 'hatch', 'suv', 'mpv', 'pickup', 'van', 'motorhome', 'bus', 'truck', 'semi', 'tractor', 'bike', 'bicycle'],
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

function fold(text) {
  return foldSearchChars(text.normalize('NFKD').toLowerCase()).replace(/[^\p{L}\p{N}]/gu, '');
}

function searchIndex(spec, proto = '', meta) {
  const key = 'car.' + spec.id;
  // 原型描述以真名开头（宝马 335i…），剥掉开头中文字段得到型号，拼出 'bmw335i' 这类
  // key+型号 连写查询（折叠后按前缀命中）。真名本身仍由原型全文与 aliases 覆盖。
  const model = proto.replace(/^[\p{Script=Han}]+[·\s]*/u, '').trim();
  const values = [proto, model, meta.make + model, spec.drive, meta.make];
  for (const dict of [ZH, EN]) {
    values.push(dict[key + '.name'], dict[key + '.tag'], dict[key + '.aliases'],
      dict['carSpec.driveFull.' + spec.drive], dict['cars.make.' + meta.make],
      dict['cars.body.' + meta.body], dict['cars.engine.' + meta.engine]);
    if (spec.cyl) values.push(dict['cars.cylCount'].replace('{n}', spec.cyl));
    // The combined "Hybrid & EV" shortcut is not a powertrain description.
    if (meta.group !== 'ev') values.push(dict['menu.carfilter.' + meta.group]);
  }
  const terms = values.filter(Boolean).flatMap(value => [value, ...value.split(/[\s·（）(),，/]+/u)]);
  const words = [...new Set(terms.map(fold).filter(Boolean))];
  return term => {
    // NA 是初代 MX-5 的代号。避免 Naturally aspirated 的前缀命中全部自吸车。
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
      .split(/\s+/).map(fold).filter(Boolean);
    const active = fields.filter(k => filters[k] && filters[k] !== 'all');
    const counts = Object.fromEntries(fields.map(k => [k, {all:0}]));
    const results = [];
    for (const {id, meta, matches} of cars) {
      if (!terms.every(matches)) continue;
      const spec = specs[id], ps = peaks(spec).ps, mass = spec.mass;
      const item = {id, ...meta, ps, mass, drive:spec.drive, cylinders:spec.bicycle?'pedal':spec.rotors?'rotary':String(spec.cyl),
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
