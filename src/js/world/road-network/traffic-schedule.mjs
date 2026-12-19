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

// The game uses the two street endpoints above, not the operator's current
// full route. Nearby public stop locations are used only where the actual
// directed road path passes them. Metlink / Greater Wellington, stops.txt
// (2026-12-03) https://static.opendata.metlink.org.nz/v1/gtfs/full.zip
// Coordinates projected to the map's AEQD x/z, rounded to 0.1 metres.
const cbdToKarori=[
  [5010,165228.5,-22176.2],[5012,165255.6,-22308.1],[5011,165287.2,-22589.1],
  [5014,165313.4,-22618],[5015,165347.4,-22641.5],[5312,164697.7,-22697.3],
  [5313,164557.6,-22557.3],[5315,164127.4,-22237.4],[5316,163867.2,-22017.5],
  [5317,163756.7,-21767.1],[5318,163676.7,-21697.1],[5319,163657,-21817.4],
  [5321,163348.7,-22140.9],[5322,163288.8,-22349.7],[5323,163139.3,-22490.4],
  [5324,162805.3,-22410.4],[5325,162275.9,-22222.8],[5327,162029.9,-22132],
];
const karoriToCbd=[
  [4327,162119.9,-22181.9],[4325,162366.6,-22267.8],[4324,162781.2,-22405.2],
  [4323,163149.4,-22520.4],[4322,163316.6,-22366.2],[4321,163377.9,-22143.9],
  [4320,163498.2,-21853.9],[4319,163677.1,-21857.5],[4317,163726.8,-21767.2],
  [4316,163807.2,-21997.6],[4315,164127.4,-22247.5],[4313,164527.6,-22557.4],
  [4312,164667.8,-22697.4],[4311,165158.2,-22802.3],[5502,165332.4,-22615.6],
  [5506,165258.4,-22275],[5508,165245,-22048.4],
];

// Select only the next service, including a departure at the opening minute.
// All arithmetic at the service-day boundary is in integer seconds.
export function nextBusHour(line,hour){
  const day=Math.floor(hour/24)*24;
  const start=Math.round(line.span[0]*3600),last=Math.round(line.span[1]*3600);
  const seconds=Math.round((hour-day)*3600);
  if(seconds<=start)return day+start/3600;
  const step=headwayMinutes(hour)*60;
  const next=Math.ceil(seconds/step)*step;
  return next<=last?day+next/3600:day+24+start/3600;
}

export function serviceStops(track,trip,line,fromA){
  const source=line.label==='Metlink 21'?(fromA?karoriToCbd:cbdToKarori):[];
  const found=[],junctions=[];
  for(const e of trip.edges)if(e.node)junctions.push(e.meter+e.length);
  const safe=at=>at>75&&at<trip.length-35&&junctions.every(j=>Math.abs(at-j)>14);
  for(const [id,x,z] of source){
    let best,score=36*36;
    for(const e of trip.edges){
      const p=track.samples[e.from].p;
      if(Math.abs(p.x-x)>40+e.length||Math.abs(p.z-z)>40+e.length||e.road.structure||e.road.roundabout)continue;
      const d=Math.max(0,Math.min(e.length,(x-p.x)*e.fx+(z-p.z)*e.fz));
      const dx=x-p.x-d*e.fx,dz=z-p.z-d*e.fz;
      const cost=dx*dx+dz*dz;
      if(cost>=score||!safe(e.meter+d))continue;
      best={id,meter:e.meter+d,x,z,street:e.road.label};
      score=cost;
    }
    if(best&&(!found.length||best.meter-found.at(-1).meter>85))found.push(best);
  }
  // Other lines and small fixture networks without mapped stops use a
  // named road station, never a fabricated public stop number.
  if(!found.length&&(!source.length||!trip.edges.some(e=>e.road.label))){
    let next=190;
    for(const e of trip.edges){
      if(e.meter<next||!safe(e.meter)||e.road.structure||e.road.roundabout)continue;
      const {x,z}=track.samples[e.from].p;
      found.push({id:null,meter:e.meter,x,z,street:e.road.label});
      next=e.meter+400;
    }
  }
  return found;
}
