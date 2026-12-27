import {read,wgs,length} from './sources.mjs';

// OSM ways are split at shared nodes. Direction follows bicycle tags in
// source order, including separate clockwise arcs at the Tawa roundabouts.
export function addRegion(plan,ground){
  const {routes}=read('region-osm.json');
  for(const [i,r] of routes.entries()){
    const points=r.points.map(p=>wgs.forward(p));
    // Two nodes on the Belmont trig spur fall inside one junction tolerance.
    if(length(points)<.34){
      if(r.osm[0]!==1511701328)throw Error('Review short section '+i);
      continue;
    }
    const access=r.area==='Wellington Region',shared=access||r.highway==='track';
    const grade=Number(r.grade)||null;
    const name=r.paved&&r.one==='yes'?'Tawa corridor roundabout':r.name;
    const dir=r.one==='yes'?(r.paved?'traverse':ground(points[0])>ground(points.at(-1))?'down':'up'):
      access||r.one==='no'?'both':'unknown';
    const style=shared?'shared':grade>=4?'tech':/Freewheel|Snail Trail|Bull Run/.test(name)?'flow':'earth';
    plan.sections.push({id:'regional-'+i,area:r.area,name,points,grade,dir,style,
      width:shared?2.8:grade>=4?.98:1.15,bridges:[],osm:r.osm,access:access||undefined,
      paved:r.paved||undefined,inferred:!r.osm.length||undefined});
  }
}
