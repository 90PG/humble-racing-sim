import {read} from './sources.mjs';

// Preserve separate ArcGIS paths. Orient one-way trails along the permitted
// direction using net survey rise, keeping the source indices for the audit.
export function addWest(plan,inputs,ground){
  const survey=read('wcc-west.json');
  if(survey.wkid!==2193)throw Error('Expected NZTM2000');
  for(const f of survey.features){
    const a=f.attributes,id=a.OBJECTID;
    if(inputs.council.has(id)||a.walking_only==='Yes')throw Error('Check WCC '+id);
    inputs.council.set(id,f);
    for(const [i,line] of f.geometry.paths.entries()){
      const points=line.slice(),key=id+'.'+i;
      const grade={Beginner:1,Easy:2,Intermediate:3,Advanced:4,Expert:5}[a.MTB_Class];
      const dir={'Two Way':'both',Downhill:'down',Uphill:'up'}[a.MTB_Track_Dir]||'unknown';
      const rise=ground(points.at(-1))-ground(points[0]);
      if((dir==='down'&&rise>0)||(dir==='up'&&rise<0))points.reverse();
      const style=a.MTB_Track_Type.startsWith('4WD')?'shared':
        [135,1120,1162,1337,1362].includes(id)?'flow':grade>=4?'tech':'earth';
      const area=id===1353||a.area_name==='Sanctuary Fenceline'?'Zealandia Fenceline':a.area_name;
      plan.sections.push({id:key,source:key,begin:0,end:line.length-1,area,
        name:a.name_1.trim(),grade,dir,style,width:style==='shared'?3.2:grade===5?.82:grade===4?.98:1.15,
        points,bridges:[]});
    }
  }
  // Follow public streets around the block. The two short transitions
  // between the Fitzgerald Place turning head and WCC endpoints are estimated.
  const roads=read('karori-roads.json');
  const point=id=>plan.sections.find(s=>s.id===id).points;
  const start=point('osm.1008046505').at(-1),end=roads[95775868].at(-1);
  roads[143194825][0]=start;
  const add=(id,name,points,extra)=>plan.sections.push({id,name,area:'South Karori',points,
    grade:null,dir:'both',width:1.6,style:'shared',access:true,bridges:[],...extra});
  for(const [osm,name] of [[143194825,'South Karori Road'],[61159092,'Hazlewood Avenue'],[95775868,'Fitzgerald Place']])
    add('osm.'+osm,name,roads[osm],{osm,paved:true});
  // Without this ridge road the only way up would reverse Mr X and Deliverance.
  const ridge=roads[1284201253],area='Wrights Hill';
  add('ridge-access','Upper Salvation access',[point('567.0').at(-1),ridge[0]],{area,inferred:true});
  add('osm.1284201253','Wrights Hill Road',ridge,{area,osm:1284201253,paved:true});
  add('parade-access','Parade Ground access',[ridge.at(-1),point('140.0')[0]],{area,inferred:true});
  add('salvation-link','Salvation access',[end,point('562.0')[0]],{inferred:true});
  add('deliverance-link','Deliverance exit',[point('1105.0').at(-1),end],{inferred:true});
}
