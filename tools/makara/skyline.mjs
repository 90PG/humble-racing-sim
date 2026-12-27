import {read} from './sources.mjs';

// WCC's current alignment, south to north. Keep Old Coach Road as two
// branches, and omit the superseded "Ex Skyline" and walking-only paths.
export function addSkyline(plan,inputs){
  const {wkid,features,roads}=read('skyline.json');
  if(wkid!==2193)throw Error('Expected NZTM2000');
  const area='Skyline Walkway';
  const parts=new Map([
    [1330,'Mākara Saddle'],[1464,'Mount Kaukau South'],[1336,'Mount Kaukau'],
    [9235,'Mount Kaukau North'],[7631,'Northern Ridge'],[9234,'Old Coach junction'],
    [32442,'Old Coach crossing'],[32043,'Churton Park'],[1471,'Ohariu Valley link'],
    [8833,'Erlestoke Crescent'],[8834,'Trig Lookout'],[603,'Ohariu Valley'],[32041,'Johnsonville']
  ]);
  for(const f of features){
    const a=f.attributes,id=a.OBJECTID,key=id+'.0',line=f.geometry.paths[0];
    if(!parts.has(id)||inputs.council.has(id)||a.walking_only==='Yes'||a.MTB_Track_Dir!=='Two Way')
      throw Error('Review Skyline source '+id);
    inputs.council.set(id,f);
    // 32043 meets the existing reserve road at vertex 3. Only the first
    // three edges lead to the Erlestoke trail, not the descent to Ohariu.
    const end=id===1471?3:line.length-1,points=line.slice(0,end+1);
    if([1464,7631,9234,1471,8833,8834,32041].includes(id))points.reverse();
    const shared=a.MTB_Track_Type.startsWith('4WD');
    plan.sections.push({area,id:key,source:key,begin:0,end,points,bridges:[],dir:'both',
      name:id===603||id===32041?'Old Coach Road':area,part:parts.get(id),
      grade:a.MTB_Class==='Easy'?2:3,width:shared?3.2:1.25,style:shared?'shared':'earth'});
  }
  const access=(id,name,points,extra)=>plan.sections.push({area,id,name,points,dir:'both',
    grade:null,width:1.5,style:'shared',access:true,bridges:[],...extra});
  const start=id=>plan.sections.find(s=>s.id===id).points[0];
  const spur=roads[1239983327].slice().reverse(),entrance=roads[923033669];
  access('t4-saddle','T4 access',[start('930.1.1026'),spur[0]],{inferred:true});
  for(const [osm,name,line] of [[1239983327,'Reservoir approach',spur],
    [997056326,'Mākara Road',roads[997056326]],[923033669,'Skyline entrance',entrance]])
    access('osm.'+osm,name,line,{osm,paved:true});
  access('skyline-saddle','Mākara Saddle access',[entrance.at(-1),start('1330.0')],{inferred:true});
}
