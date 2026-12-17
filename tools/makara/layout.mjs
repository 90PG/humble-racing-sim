import {distance,length,mix,wgs} from './sources.mjs';

// Each row uses WCC OBJECTID and zero-based path index. Never concatenate
// ArcGIS parts. The same endpoints can delimit different riding options.
const names={
  123:'Live Wires',128:'Skills Area 3',491:"Zac’s Track",898:"Varley’s",
  913:"Big Tom’s Wheelie",916:"Smokin’",1196:'Super Kanuka',32067:'Super Kanuka',
  1415:'Sally Alley Connector',1417:'Tower 18 Track',1444:'Tower 16 Track',
  1451:'Lower Pōhatu',1468:'Middle Pōhatu',1457:'Whā Out',36452:'Gnarleys'
};
const grades={Easy:2,Intermediate:3,Advanced:4,Expert:5,Extreme:6};
const correctedGrades={561:4,898:4,930:3,980:3,14838:3};
const directions={'Two Way':'both',Downhill:'down',Uphill:'up'};
const reverse=new Set(['123.3','250.0','557.0','748.0','912.0','913.0','930.0','930.1',
  '985.0','1201.0','1201.1','1201.3','1201.5','1201.6','1443.0','1451.0','1468.0',
  '1528.0','10038.0']);
const roads=[77,126,133,145,146,564,1417,1444];
const flow=[129,557,912,913,914,916,980,985,1169,1451,1468,1528,2022,10038];
const tech=[123,250,560,570,576,1171,1416,1530,36452];
const widths={129:1.65,557:1.08,730:1.1,912:1.25,914:1.6,980:1.2,985:1.75,1169:1.55,
  1161:1.16,1451:1.35,1468:1.35,2022:1.35,725:1.45,32067:1.02};
const surface=id=>roads.includes(id)?'shared':flow.includes(id)?'flow':tech.includes(id)?'tech':'earth';

// OSM bridge ways locate the abutments. Project onto their parent lines,
// never infer grade connectivity from a plan-view intersection.
const structures=[
  [1161,0,484163269,'Wild at Heart'],[1201,5,1331486738,'Aratihi overpass'],
  [912,0,1008046499],[563,0,1008046501],[576,0,975567485],[576,0,975567489],
  [250,0,1331486730],[1171,0,1331486734],[725,0,1331486744],[915,0,1331486751],
  [560,0,1331486755],[560,0,1331486757],[560,0,1331486759]
];

export function project(point,line){
  let best={d:Infinity};
  for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i],dx=b[0]-a[0],dy=b[1]-a[1];
    const t=Math.min(1,Math.max(0,((point[0]-a[0])*dx+(point[1]-a[1])*dy)/(dx*dx+dy*dy||1)));
    const q=mix(a,b,t),d=distance(point,q);
    if(d<best.d)best={d,q,index:i-1+t};
  }
  return best;
}

// Draft only, replace the entire control polygon and split index once a
// public surveyed alignment for the 4 December 2026 opening is released.
// Local metre offsets from the study map origin (174.7° E, 41.28° S).
function provisional(start,end){
  const guides=[
    [152,1585],[145,1593],[136,1595],[132,1591],[121,1581],[113,1578],[103,1577],
    [92,1579],[91,1582],[99,1584],[119,1589],[131,1595],[143,1606],[151,1624],
    [154,1641],[161,1657],[168,1672],[174,1681],[174,1687],[171,1691],
    [165,1685],[158,1678],[155,1679],[155,1685],[161,1701],[171,1718],
    [185,1742],[190,1757],[188,1764],
    [183,1764],[173,1749],[158,1725],[149,1705],[139,1681],[133,1672],
    [128,1671],[126,1676],[132,1688],[143,1714],[154,1742],[166,1763],
    [175,1783],[183,1795],[188,1804],[183,1818],[185,1834],[192,1848]
  ];
  const points=guides.map(([x,z])=>wgs.forward([174.7+x/83650,-41.28-z/111320]));
  return [start,...points,end];
}

export function layout({council,osm}){
  const sections=[],excluded=[],shared=[];
  const path=(id,part=0)=>council.get(id).geometry.paths[part];
  const division=35;
  for(const [id,{attributes:a,geometry}] of council){
    for(const [part,line] of geometry.paths.entries()){
      const key=id+'.'+part;
      if(id===574||length(line)<.25){
        excluded.push({source:key,reason:id===574?'WCC pylon access outside the network':'21 cm survey stub at a coincident fork'});
        continue;
      }
      const style=surface(id);
      const grade=correctedGrades[id]??grades[a.MTB_Class];
      const dir=id===1012||id===560||id===1196?'traverse':directions[a.MTB_Track_Dir]??'unknown';
      const width=widths[id]??(style==='shared'?3.2:grade>=5?.82:grade===4?.98:1.15);
      const add=(begin=0,end=line.length-1,overrides={})=>{
        const points=line.slice(begin,end+1);
        if(reverse.has(key))points.reverse();
        sections.push({id:key+(begin?'.'+begin:''),source:key,begin,end,name:names[id]||a.name_1,
          grade,dir,width,style,points,bridges:[],...overrides});
      };
      if(id===123&&part===8)add(0,undefined,{grade:5,width:.85});
      else if(id===563&&part===0)add(0,undefined,{name:'Koru',grade:2,width:1.1});
      else if(id===912){
        add(0,11,{name:'Starfish',grade:4,width:1});
        add(11);
      }else if(id===1528){
        add(0,326);
        add(326,undefined,{name:'Ridgeline Extension'});
      }else if(id===1201){
        const renamed={name:'Super Kanuka',original:'Upper Leaping Lizard'};
        if(part===5){
          add(0,division,renamed);
          add(division,undefined,{pendingName:true});
        }else add(0,undefined,renamed);
      }else if(id===915){
        add(0,20,{name:'Leaping Lizard',dir:'down'});
        add(20);
      }else if(id===560){
        add(0,41);
        add(48);
        shared.push({source:key,begin:41,end:48,uses:'1196.0.34'});
      }else if(id===1196){
        add(0,34);add(34,44,{also:'Nikau Valley'});add(44);
      }else if(id===930&&part===1){
        add(0,1026);add(1026,undefined,{also:'Varley’s',dir:'both'});
      }else if(id===1169){
        // Snake Charmer → Rimu spur is two-way with downhill priority.
        // Continue uphill only from the Rimu spur to Smokin’.
        add(0,109,{dir:'both',priority:'down'});
        add(109,undefined,{dir:'up'});
      }else if(id===1522){
        // The return to Tower 19 starts at the end of the skills line.
        // Source geometry runs away from Tower 19, the reverse of this exit.
        add(0,undefined,{dir:'unknown'});sections.at(-1).points.reverse();
      }else if(id===1012){
        add(0,75,{part:1});add(75,281,{part:2});add(281,undefined,{part:3});
      }else add();
    }
  }
  const add=(id,name,points,grade,dir,width,style,extra={})=>sections.push({
    id,name,points,grade,dir,width,style,bridges:[],...extra
  });
  for(const id of [529057222,1008046505,1008046506,1008046507,1008046508]){
    const lookout=id===529057222;
    add('osm.'+id,lookout?'Upswing lookout':'South Karori access',osm[id],null,'both',
      lookout?1:1.5,'earth',{osm:id,access:true});
  }
  add('dec-2026','Leaping Lizard',provisional(path(1201,5)[division],path(725)[0]),4,
    'down',1.08,'flow',{provisional:true});
  // Two short missing links are estimates, kept separate from measured lines.
  add('skills-link','Skills Area 3',[path(128).at(-1),path(1522).at(-1)],4,'down',1,'earth',{inferred:true});
  add('zac-link','Zac’s Track',[path(146,1)[215],path(491)[0]],3,'down',1.2,'earth',{inferred:true});

  for(const [id,part,way,title] of structures){
    const g=osm[way];
    const candidates=sections.filter(s=>s.source===id+'.'+part).map(s=>{
      const a=project(g[0],s.points),b=project(g.at(-1),s.points);
      return {s,a,b,cost:a.d+b.d};
    }).sort((a,b)=>a.cost-b.cost);
    const {s,a,b,cost}=candidates[0];
    if(cost>10||a.index===b.index)throw Error('Check bridge '+way);
    const [start,end]=a.index<b.index?[a,b]:[b,a];
    const mid=(start.index+end.index)/2;
    // Replace the deep gully's sampled polyline with one straight span.
    // Very short spans whose GPS endpoints project onto the same bend
    // are extended along the parent line below during stationing.
    s.bridges.push({way,title,mid,start,end,metres:way===484163269?72:length(g)});
  }
  return {sections,excluded,shared};
}
