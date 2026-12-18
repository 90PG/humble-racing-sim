// 巴士时刻表：按新西兰公开时刻表的班距规律生成班次。
// 走向与站点名映射到游戏里按真实地址数据建模的街道（nz-addr-*.gz，LINZ 口径），
// 线路设计参照 Metlink（惠灵顿）与 AT Metro（奥克兰）的公开网络：
//   Metlink 3：Station–Kilbirnie–Lyall Bay（"拆成两条 20 分钟班距线路"，Wikipedia 路线列表）
//   Metlink 21：市区–Karori（约 10 分钟一班）；110：15 分钟班距的 Hutt 走廊
//   AT Metro 频繁线网标准：7:00–19:00 至少每 15 分钟一班（约 6:00–24:00 运营）
// 班距分桶：peak 07:00–09:00 / 15:00–18:30；day 09:00–15:00；eve 其余运营时段。
// 首末班按惠灵顿市区常见口径（工作日约 6:00–23:30）。街道名在地址包里逐字匹配，
// 数据缺某条街道时该线路静默停用（回退为普通路网车流，不报错）。

// Peak/day/evening headways in minutes, following the researched NZ patterns.
export function headwayMinutes(hour) {
  const h = ((hour % 24) + 24) % 24;
  if ((h >= 7 && h < 9) || (h >= 15 && h < 18.5)) return 10;
  if (h >= 9 && h < 15) return 20;
  return 30;
}

// Corridor endpoints are exact street labels from the address packs. `goal` is
// the one-way planning distance in metres for the trip planner.
export const BUS_LINES = [
  {
    label: 'Metlink 21',
    route: 'Karori – Wellington CBD（惠灵顿 21 路：Karori 支线，工作日约 10 分钟一班）',
    ends: ['Karori Road', 'Lambton Quay'], span: [6.2, 23.2], goal: 5200,
  },
  {
    label: 'Metlink 3',
    route: 'Wellington Station – Kilbirnie – Lyall Bay（惠灵顿 3 路：东西南岸脊线）',
    ends: ['Lambton Quay', 'Lyall Parade'], span: [6.3, 23.0], goal: 5600,
  },
  {
    label: 'Metlink 7',
    route: 'Wellington – Brooklyn（惠灵顿 7 路：Brooklyn 山地铁线，周日约半小时一班）',
    ends: ['Lambton Quay', 'Brooklyn Road'], span: [6.5, 22.8], goal: 3200,
  },
  {
    label: 'Metlink 110',
    route: 'Petone – Lower Hutt – Upper Hutt（惠灵顿 110 路：Hutt 走廊 15 分钟班距）',
    ends: ['Jackson Street', 'High Street'], span: [6.0, 23.4], goal: 9000,
  },
  {
    label: 'AT Metro 造访线',
    route: 'Queen Street – Ponsonby Road（奥克兰市区链接线口径，7–19 点每 15 分钟一班）',
    ends: ['Queen Street', 'Ponsonby Road'], span: [6.0, 23.5], goal: 3600,
  },
  {
    label: 'AT Metro 70',
    route: 'Botany – City（奥克兰东线：第二繁忙线路，高峰加密）',
    ends: ['Botany Road', 'Queen Street'], span: [5.8, 23.5], goal: 16000,
  },
];
