import {writeFileSync} from 'node:fs';
import {surveyPoint,wgs} from './sources.mjs';

// GeoJSON coordinates are WGS84. Avoid interpreting NZVD2016 orthometric
// elevations as ellipsoidal heights in a downstream GIS.
const lonLat=(x,z)=>wgs.inverse(surveyPoint([x,z])).map(v=>+v.toFixed(7));
export function writeGeoJson(file,park,audit){
  const features=[];
  for(const t of park.trails){
    const row=audit.sections.find(s=>s.id===t.id);
    const coordinates=[],elevations=[];
    for(let i=0;i<t.count;i++){
      coordinates.push(lonLat(t.p[i*3],t.p[i*3+2]));
      elevations.push(+t.p[i*3+1].toFixed(2));
    }
    const {id,name,grade,dir,priority,part,style,also,source,begin,end,osm,length,ascent,descent,pendingName}=row;
    const basis=row.provisional?'provisional':row.inferred?'inferred':source?'WCC':'OSM';
    features.push({type:'Feature',id,properties:{kind:'section',area:row.area,paved:row.paved,name,part,grade,dir,priority,style,also,pendingName,
      basis,source,begin,end,osm,plan_m:length,ascent_m:ascent,descent_m:descent,
      estimated_width_m:t.width,stations_NZVD2016_m:elevations,pins:t.pins},
      geometry:{type:'LineString',coordinates}});
    for(const b of t.bridges){
      features.push({type:'Feature',id:'bridge-'+b.way,properties:{
        kind:'bridge',name:b.title||name,osm:b.way,section:t.id,first:b.from,last:b.to,
        plan_m:+(t.metres[b.to]-t.metres[b.from]).toFixed(2),
        stations_NZVD2016_m:elevations.slice(b.from,b.to+1)},
        geometry:{type:'LineString',coordinates:coordinates.slice(b.from,b.to+1)}});
    }
  }
  for(const j of park.junctions.values()){
    features.push({type:'Feature',id:'junction-'+j.id,
      properties:{kind:'junction',number:j.id,sections:[...j.routes].map(t=>t.id),NZVD2016_m:+j.y.toFixed(2)},
      geometry:{type:'Point',coordinates:lonLat(j.x,j.z)}});
  }
  writeFileSync(file,JSON.stringify({type:'FeatureCollection',name:'Wellington West MTB Trails',
    attribution:audit.credit,description:'Filter kind=section to count length. Provisional geometry is flagged. Heights use NZVD2016.',
    features})+'\n');
}
