// Map each recorded physics window to the same district polygons as W01.
// Sampled road structures are distinct from the HD district boundary.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {regionDistance} from '../../src/js/world/streaming/region-distance.mjs';
import {WELLINGTON_ROOM} from './wellington-room.mjs';
const read=path=>readFileSync(new URL('../../'+path,import.meta.url),'utf8');
const source=read('src/js/world/road-network/061-japan.js');
const {geo,utm}=new Function('const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));'+
  source.slice(source.indexOf('function nationUtmToGeo('),source.indexOf('const JAPAN_DECODE_KEEP'))+
  ';return {geo:nationAeqdToGeo,utm:nationGeoToUtm}')();
const districts=new Function(read('src/data/wellington-districts.js')+';return WELLINGTON_DISTRICT_BOUNDARIES')();
const outline=new Function(read('src/data/nz.js')+';return NZ_INDEX')().find(r=>r.id==='wellington').outline;
export function survey(samples){
  let prev,trip=0,air=0,off=0,wait=0,outside=0;
  const windows=[];
  for(const sample of samples){
    const {x,z,tick,window,layer,road}=sample;
    const [lon,lat]=geo(x,-z,WELLINGTON_ROOM.projection);
    const [east,north]=utm(lon,lat,60);
    const coverage=districts.filter(d=>!regionDistance(d[2],east-313781.0698224985,5427052.795877879-north))
      .map(d=>d[0]).join('+')||'regional';
    if(!prev||prev.window!==window||windows.at(-1).coverage!==coverage)
      windows.push({window,coverage,start:tick,x,z,road,structures:[]});
    const last=windows.at(-1);
    last.end=tick;
    if(!last.structures.includes(layer))last.structures.push(layer);
    if(prev)trip+=Math.hypot(x-prev.x,z-prev.z);
    outside=Math.max(outside,regionDistance(outline,x,z));
    air+=sample.air;off+=sample.off;wait+=sample.wait||0;
    prev=sample;
  }
  return {seconds:samples.length,tripMetres:Math.round(trip),air,off,wait,outside,
    count:new Set(samples.map(s=>s.window)).size,
    minDy:Math.min(...samples.map(s=>s.minY)),maxDy:Math.max(...samples.map(s=>s.maxY)),
    speedKmh:Math.max(...samples.map(s=>s.speed))*3.6,windows};
}
for(const path of process.argv.slice(2)){
  const {windows,...data}=survey(JSON.parse(readFileSync(join(path,'drive.json'),'utf8')));
  console.log(data,[...new Set(windows.map(w=>w.coverage))]);
  writeFileSync(join(path,'survey.json'),JSON.stringify({...data,windows},null,2));
}
