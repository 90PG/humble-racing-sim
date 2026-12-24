// 车身拉花开关：条纹分面组只在 458 Speciale / Viper VX 的 shape 上存在，贴花涂装组只在 A3 拉力版
// （trimChart.decal，car-shells 拆组）；存档只认这三台的"关闭"态。
import test from 'node:test';
import assert from 'node:assert/strict';
import {CAR_ORDER,resolveSettings} from '../src/js/application/settings.mjs';
import {CAR_SHAPES} from '../src/js/simulation/vehicle-dynamics/body-shapes.mjs';

test('stripe mesh data exists only on 458 Speciale and Viper VX',()=>{
  const striped=CAR_ORDER.filter(id=>CAR_SHAPES[id]?.mesh?.white||CAR_SHAPES[id]?.mesh?.blue);
  assert.deepEqual(striped.sort(),['f458speciale','vipervx']);
  // 两台都以 white 条纹为门（458 另有 blue；拉花组按 white 门建，见 car-details）
  for(const id of striped)assert.ok(CAR_SHAPES[id].mesh.white);
});

test('decal trim chart exists only on the A3 rally',()=>{
  const decal=CAR_ORDER.filter(id=>CAR_SHAPES[id]?.trimChart?.decal);
  assert.deepEqual(decal.sort(),['a3rally']);
  // C6 的 trimChart 是永久细节图，不得跟风变成可摘除拉花
  assert.ok(CAR_SHAPES.c6z06?.trimChart&&!CAR_SHAPES.c6z06.trimChart.decal);
});

test('resolveSettings keeps stripes:false only for striped cars',()=>{
  // 条纹车：关闭态落档
  assert.equal(resolveSettings({appearance:{f458speciale:{stripes:false}}}).appearance.f458speciale?.stripes,false);
  assert.equal(resolveSettings({appearance:{vipervx:{stripes:false}}}).appearance.vipervx?.stripes,false);
  assert.equal(resolveSettings({appearance:{a3rally:{stripes:false}}}).appearance.a3rally?.stripes,false);
  // true/缺省 = 原厂拉花，不写键
  assert.equal(resolveSettings({appearance:{f458speciale:{stripes:true}}}).appearance.f458speciale?.stripes,undefined);
  assert.equal(resolveSettings({appearance:{f458speciale:{}}}).appearance.f458speciale,undefined);
  assert.equal(resolveSettings({appearance:{a3rally:{stripes:true}}}).appearance.a3rally,undefined);
  // 非条纹车：键一律丢弃
  assert.equal(resolveSettings({appearance:{gt86:{stripes:false}}}).appearance.gt86,undefined);
  assert.equal(resolveSettings({appearance:{c6z06:{stripes:false}}}).appearance.c6z06,undefined);
});

test('wing and stripes appearance keys coexist on one car',()=>{
  const d=resolveSettings({appearance:{f458speciale:{wing:'gt',stripes:false}}});
  assert.equal(d.appearance.f458speciale?.wing,'gt');
  assert.equal(d.appearance.f458speciale?.stripes,false);
});
