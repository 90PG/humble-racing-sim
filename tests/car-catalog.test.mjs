import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {CAR_CATALOG, CAR_FACETS, CAR_GROUPS, CAR_SORTS, carFilterLabel, createCarCatalog} from '../src/js/presentation/hud/car-catalog.mjs';
import {t, setLang} from '../src/js/infrastructure/i18n/index.mjs';

function ids(view) {
  return view.results.map(item => item.id);
}

async function garage() {
  const {GameContext, CAR_ORDER} = await import('../src/js/application/runtime.mjs');
  const game = new GameContext();
  const {CAR_SPECS, CAR_PROTO, engineTorque, upgradeSig} = game.simulation;
  const hud = readFileSync(new URL('../src/js/presentation/hud/540-car-ui.js', import.meta.url), 'utf8');
  const peaks = vm.runInNewContext(hud + '\nspecPeaks', {engineTorque});
  const browse = createCarCatalog({order:CAR_ORDER, specs:CAR_SPECS, prototypes:CAR_PROTO, peaks, upgradeSig});
  return {game, browse, order:CAR_ORDER};
}

test('each selectable model is classified and every control has a localized label', async () => {
  for (const lang of ['zh', 'en']) {
    setLang(lang);
    for (const [key, options] of Object.entries({group:CAR_GROUPS, ...CAR_FACETS, sort:CAR_SORTS})) {
      for (const value of options) {
        const name = carFilterLabel(key, value, t);
        assert.ok(name && !/^(cars|menu|carSpec)\.|\{/.test(name), [lang,key,value,name].join(' '));
      }
    }
  }
  const {game, browse, order} = await garage();
  const {results, counts} = browse();
  assert.deepEqual(Object.keys(CAR_CATALOG).sort(), [...order].sort());
  assert.deepEqual(ids(browse()), order);
  for (const {id, group, engine, ...item} of results) {
    assert.ok(CAR_GROUPS.includes(group));
    const spec = game.simulation.CAR_SPECS[id];
    assert.equal(engine === 'electric', !!spec.electric);
    assert.equal(item.drive, spec.drive);
    assert.equal(item.cylinders, String(spec.cyl));
    for (const [field, options] of Object.entries(CAR_FACETS)) {
      assert.ok(options.includes(field === 'engine' ? engine : item[field]), id + ' ' + field);
    }
  }
  assert.equal(counts.group.all, order.length);
  assert.deepEqual(ids(browse({group:'utility'})), ['pickup15', 'van20', 'campervan', 'bus', 'logtruck', 'stocktruck', 'milktruck', 'containertruck', 'fv2653', 'fp1640', 'tractor']);
  assert.deepEqual(ids(browse({query:'半挂'})), ['fv2653','fp1640']);
  assert.deepEqual(ids(browse({group:'bike'})), ['sv650','gsxr750','vstrom650','mt03','monkey125','mc22']);
  assert.deepEqual(ids(browse({query:'650 Adventure'})), ['vstrom650']);
  assert.deepEqual(ids(browse({engine:'hybrid'})), ['hybrid12', 'liftback10']);
  assert.deepEqual(ids(browse({engine:'electric'})), ['taycan']);
  assert.deepEqual(ids(browse({body:'suv'})), ['x6mf96', 'broncoraptor', 'utility16']);
});

test('search matches localized names, prototype codes and aliases independent of UI language', async () => {
  const {browse, order} = await garage();
  for (const lang of ['zh', 'en']) {
    setLang(lang);
    for (const [query, id] of [
      ['宝马 335i', 'e90'], ['ＢＭＷ   Ｅ９０', 'e90'], ['I6 sedan', 'e90'], ['六缸轿车', 'e90'],
      ['G80 m3', 'm3g80'], ['Miata', 'na8'], ['MX5', 'na8'], ['思域', 'ek9'], ['honda civic', 'ek9'],
      ['GT-R R33', 'sport95'], ['gtR', 'sport95'], ['普锐斯', 'liftback10'], ['zze122', 'sedan05'],
      ['458 speciale', 'f458speciale'], ['V8 赛道版', 'f458speciale'], ['EK9', 'ek9'],
      ['BMW335i','e90'], ['纯电','taycan'], ['ev','taycan'], ['F45','f45tourer']
    ]) assert.deepEqual(ids(browse({query})), [id], query);
    for (const query of ['混动', 'HEV', 'hybrid']) assert.deepEqual(ids(browse({query})), ['hybrid12','liftback10']);
    assert.deepEqual(ids(browse({query:'rally'})), ids(browse({group:'rally'})));
    assert.deepEqual(ids(browse({query:'4WD'})), ids(browse({drive:'awd'})));
    assert.deepEqual(ids(browse({query:'3缸'})), ids(browse({cylinders:'3'})));
    assert.deepEqual(ids(browse({query:'  '})), order);
    assert.deepEqual(ids(browse({query:'not-a-car'})), []);
  }
});

test('counts reflect the result of replacing just that criterion', async () => {
  const {browse} = await garage();
  for (const criteria of [{}, {group:'race', drive:'rwd', cylinders:'6'}, {query:'toyota', body:'hatch'}, {drive:'fwd', engine:'electric'}]) {
    const {counts} = browse(criteria);
    for (const [key, options] of Object.entries({group:CAR_GROUPS, ...CAR_FACETS})) {
      for (const value of ['all', ...options]) {
        assert.equal(counts[key][value] || 0, browse({...criteria, [key]:value}).results.length, key + '/' + value);
      }
    }
  }
  assert.deepEqual(ids(browse({group:'race', make:'bmw', drive:'rwd', engine:'turbo', cylinders:'6', body:'sedan', power:'250', weight:'1500', upgrades:'stock'})), ['e90']);
});

test('live upgrades refresh filter membership without rebuilding the catalog', async () => {
  const {browse, game} = await garage();
  const original = browse({query:'gt93'}).results[0];
  assert.equal(original.weight, '1500');
  assert.deepEqual(ids(browse({upgrades:'upgraded'})), []);
  Object.assign(game.settings.upgrades.gt93, {p:3, w:2});
  game.simulation.applySpec('gt93');
  const changed = browse({upgrades:'upgraded', weight:'1200'});
  assert.deepEqual(ids(changed), ['gt93']);
  assert.ok(changed.results[0].ps > original.ps);
  assert.deepEqual(ids(browse({query:'gt93', weight:'1500'})), []);
});

test('bands include their lower bounds, sorting is stable and acceleration runs only on request', () => {
  const order = ['ek9','e90','c6z06','taycan'];
  const specs = Object.fromEntries(order.map((id, i) => [id, {
    id, mass:[1199,1200,1499,2100][i], ps:[149,150,150,600][i],
    time:[null,7,6,3][i], drive:'rwd', cyl:4,
  }]));
  const calls = [];
  const browse = createCarCatalog({order, specs, prototypes:{}, peaks:s => s, upgradeSig:() => '',
    acceleration:(s, surface) => { calls.push([s.id, surface]); return {zeroTo100:s.time} }});
  assert.deepEqual(ids(browse({power:'0', weight:'0'})), ['ek9']);
  assert.deepEqual(ids(browse({power:'150', weight:'1200'})), ['e90', 'c6z06']);
  assert.deepEqual(ids(browse({power:'600', weight:'2100'})), ['taycan']);
  assert.deepEqual(ids(browse({sort:'powerDesc'})), ['taycan','e90','c6z06','ek9']);
  assert.deepEqual(ids(browse({sort:'powerAsc'})), order);
  assert.deepEqual(ids(browse({sort:'heavy'})), [...order].reverse());
  assert.deepEqual(ids(browse({sort:'light'})), order);
  assert.deepEqual(ids(browse({sort:'ratio'})), ['taycan','e90','ek9','c6z06']);
  assert.deepEqual(calls, []);
  assert.deepEqual(ids(browse({sort:'sprint', power:'150'})), ['c6z06','e90']);
  assert.deepEqual(calls, [['e90','tarmac'],['c6z06','tarmac']]);
  assert.deepEqual(ids(browse({sort:'sprint'})), ['taycan','c6z06','e90','ek9']);
  assert.deepEqual(ids(browse()), order);
});
