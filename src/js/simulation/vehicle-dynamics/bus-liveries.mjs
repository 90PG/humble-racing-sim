// NZ 公交运营方涂装配色表。数据自 presentation/three-renderer/nz-bus-livery.mjs 下沉：
// 车库的"运营涂装"选择行（542/545）与存档校验（settings.mjs）也要读这份表，而那两层
// 不能反向依赖渲染层。取值出处见 reference/nz-commercial/liveries（车队实拍照片）。
// Slots are separate Blender panels. The same palette colours the stock
// player mesh and its instanced traffic batches, including remote poses.
// ring：车身侧面的车队圆环标（橙环+圆点，Blender marker 组）——Metlink 威灵顿车队专属，
// 其他运营方/纯色玩家车一律不披（车流侧同键控显隐，见 traffic-cars 的 marker 批）。
const scheme=(id,body,nose=body,roof=body,skirt=body,mark=null,ring=null)=>
  Object.freeze({id,body,nose,roof,skirt,mark,ring});

const fleets={
  auckland:scheme('at-metro',0xc6cdd1,0x192a47,0x192a47),
  wellington:scheme('metlink',0xb9ce36,0xffcc16,0xb9ce36,0x10334c,null,0xe5a02a),
  canterbury:scheme('metro',0x00b7bf),
  waikato:scheme('busit',0xb7c2c7,0x1466ae,0x1466ae,0x1466ae,'busit'),
  otago:scheme('orbus',0xf1f2ef,0xf1f2ef,0xf1f2ef,0xf1f2ef,'orbus')
};
const regional=scheme('regional',0xe6e9e7,0x32645c,0x32645c);
const link=scheme('innerlink',0x449c46);

// id → 涂装方案（nzBusLiveryAt 的返回值与玩家手选共用同一批对象，逐帧比较靠引用相等短路）。
export const BUS_LIVERY_SCHEMES=Object.freeze(Object.fromEntries(
  [...Object.values(fleets),regional,link].map(s=>[s.id,s])));

// 玩家车库可手选的涂装（存档白名单，settings.mjs 校验用）。innerlink 是 AT Metro 造访线
// 专属特例，不开放手选；'auto'（按地区自动）不写键，由 resolveSettings 缺省表达。
export const BUS_LIVERY_CHOICES=['metlink','at-metro','metro','busit','orbus','regional'];
export const BUS_LIVERY_AUTO='auto';
// 「自定义车漆」模式键：不是涂装方案，而是一种互斥模式——解除运营涂装（含车队圆环/花标），
// 全车按车库车漆上色，全国生效。选车漆/车顶色板即切入此模式，再点任一运营涂装碎片即切回。
export const BUS_LIVERY_CUSTOM='custom';
