import {read} from './sources.mjs';
import {project} from './layout.mjs';

const grades={Beginner:1,Easy:2,Intermediate:3,Advanced:4,Expert:5};
const directions={'Two Way':'both',Downhill:'down',Uphill:'up'};
const park='Miramar · Centennial Reserve';
export function addExpansion(plan,inputs,ground){
  const {wkid,features,roads}=read('wcc-expansion.json');
  if(wkid!==2193)throw Error('Expected NZTM2000');
  const add=s=>plan.sections.push({bridges:[],...s});
  for(const f of features){
    const a=f.attributes,id=a.OBJECTID;
    if(inputs.council.has(id)||a.walking_only==='Yes')throw Error('Review WCC '+id);
    inputs.council.set(id,f);
    for(const [i,line] of f.geometry.paths.entries()){
      // Keep only the surveyed portions needed to access the Kilmister
      // spur and the Kaukau side tracks, rather than reinstating the old ridge.
      const [begin,end]=id===35249?[45,312]:id===19639?[0,31]:[0,line.length-1];
      const points=line.slice(begin,end+1),key=id+'.'+i;
      const access=[35249,35250,19639,1354].includes(id);
      const grade=grades[a.MTB_Class]??null;
      if(!grade&&!access)throw Error('Unclassified '+id);
      const dir=id===1354?'both':directions[a.MTB_Track_Dir]||'unknown';
      const rise=ground(points.at(-1))-ground(points[0]);
      if(dir==='down'&&rise>0||dir==='up'&&rise<0)points.reverse();
      const shared=access||a.MTB_Track_Type?.startsWith('4WD');
      const style=shared?'shared':a.MTB_Track_Style==='Flow'||[919,702,1158,1504,1505].includes(id)?'flow':
        grade>=4||a.MTB_Track_Type==='Downhill'?'tech':'earth';
      const area=a.area_name==='Centennial Reserve'?park:a.area_name;
      add({id:key,source:key,begin,end,area,points,grade,dir,style,access:access||undefined,
        name:id===964?'K Hole (98 Downhill)':a.name_1.trim(),
        paved:id===1354||undefined,width:shared?3.2:grade===5?.82:grade===4?.98:1.15});
    }
  }
  // Street overlays use the existing world road deck. Keep the OSM
  // way IDs in the audit, and do not generate dirt strips on public roads.
  const roadAreas={khouri:'Karori Park',hawkins:'Hawkins Hill',brooklyn:'Wellington',bays:'Wellington'};
  for(const r of roads)add({id:r.key,name:r.name,area:roadAreas[r.key]||'Te Kopahou',points:r.points,osm:r.osm,
    width:1.6,style:'shared',dir:r.dir||'both',access:true,paved:true,grade:null});
  const route=k=>plan.sections.find(s=>s.id===String(k)+(typeof k==='number'?'.0':''));
  function join(id,name,from,to){
    const a=route(from),b=route(to);
    const {p,q,d}=[a.points[0],a.points.at(-1)].map(p=>({p,...project(p,b.points)})).sort((x,y)=>x.d-y.d)[0];
    if(d<.26||d>20)throw Error('Review access '+id+' '+d);
    add({id,name,area:a.area,points:[p,q],width:1.45,style:'earth',grade:null,dir:'both',access:true,inferred:true});
  }
  join('tip-access','Happy Valley entrance',19,'valley');
  join('coast-access','Red Rocks entrance',1220,'bay-lot');
  join('khouri-west','Khouri Avenue west',719,'khouri');
  join('khouri-east','Khouri Avenue east',965,'khouri');
  join('wind-junction','Wind turbine access',1198,'hawkins');
  join('car-parts-exit','Car Parts exit',919,'hawkins');
  join('forsyth-access','Forsyth Grove access',1150,'hawkins');
  join('polhill-access','Polhill ridge access',1022,'hawkins');
  join('aro-access','Aro Street access',1121,'brooklyn');
  join('owen-access','Owen Street access',1103,'brooklyn');
  join('mein-access','Mein Street access',201,'bays');
  join('miramar-access','Miramar access',702,'bays');
  join('xc-link','Cross Country link',556,1080);
  join('matairangi-link','Matairangi link',12838,920);
  join('skills-miramar','Miramar skills link',1159,702);
  join('pump-miramar','Miramar pump track link',1159,1158);
}
