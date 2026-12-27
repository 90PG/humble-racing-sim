export {solarPosition,skyPosition,solarDay,localHour,zonedParts,zonedMs} from './astronomy.mjs';
const rad=Math.PI/180;

const maxAge=90*60000;
const currentTime=(time,now)=>time<=now+60000&&now-time<=maxAge;

export function readWeather(data,now){
  const c=data?.current,interval=c?.interval??900;
  if(!c||!['time','temperature_2m','precipitation','snowfall','cloud_cover','wind_speed_10m','wind_direction_10m','visibility'].every(k=>Number.isFinite(c[k]))||
    !currentTime(c.time*1000,now)||!Number.isFinite(interval)||interval<=0||interval>3600||
    c.visibility<0||c.wind_speed_10m<0||c.precipitation<0||c.snowfall<0||c.cloud_cover<0||c.cloud_cover>100||
    c.wind_direction_10m<0||c.wind_direction_10m>360||c.temperature_2m< -90||c.temperature_2m>60)throw Error('Invalid observation');
  const a=c.wind_direction_10m*rad,v=Math.min(45,c.wind_speed_10m);
  // Open-Meteo reports snow depth in cm, total water equivalent in mm.
  const snowWater=.7*c.snowfall,water=Math.max(c.precipitation,snowWater);
  return {temp:c.temperature_2m,rain:Math.min(1,Math.sqrt(water*3600/interval/10)),
    snow:c.snowfall>0,snowFraction:water?snowWater/water:0,cloud:c.cloud_cover/100,
    windX:-v*Math.sin(a),windZ:v*Math.cos(a),visibility:Math.max(50,c.visibility),time:c.time*1000};
}

// Keep the request centred near the car. Rounding each frame makes a road
// following a cell boundary alternate between two different forecasts.
export function createWeatherSampler(feeds){
  let cell,last;
  return (lon,lat,now)=>{
    const km=point=>111.32*Math.hypot(lat-point.lat,(lon-point.lon)*Math.cos(lat*rad));
    if(!cell||km(cell)>3){
      const x=+lon.toFixed(2),y=+lat.toFixed(2);
      cell={lon:x,lat:y,url:dataSources(x,y).weather};
    }
    const {value,pending}=feeds.get('weather',cell.url);
    if(last&&(now<last.at||now-last.at>20*60000||!currentTime(last.value.time,now)||km(last)>15))last=null;
    if(value&&currentTime(value.time,now)&&(!last||value.time>=last.value.time)){
      if(last?.value!==value)last={...cell,value,at:now};
      return {observation:value,status:'live'};
    }
    if(last)return {observation:last.value,status:'cached'};
    return {observation:null,status:pending?'pending':'fallback'};
  };
}

const base='https://services.arcgis.com/CXBb7LAjgIIdcsPt/arcgis/rest/services/';
function arcURL(layer,fields,x,y){
  const params=new URLSearchParams({f:'json',where:'1=1',outFields:fields,returnGeometry:'true',outSR:4326,
    geometry:[x-.3,y-.23,x+.3,y+.23].join(','),geometryType:'esriGeometryEnvelope',inSR:4326,spatialRel:'esriSpatialRelIntersects'});
  return base+layer+'/query?'+params;
}
export function dataSources(x,y){
  const events='NZTA_Highway_Information/FeatureServer/';
  const fields='status,eventType,eventDescription,impact,startDate,endDate,locationArea,eventId';
  return {
    weather:'https://api.open-meteo.com/v1/forecast?latitude='+y+'&longitude='+x+'&current=temperature_2m,precipitation,snowfall,cloud_cover,wind_speed_10m,wind_direction_10m,visibility&wind_speed_unit=ms&timeformat=unixtime',
    counts:arcURL('Assets_SHTrafficMonitoringSites/FeatureServer/0','sh,aadt1yearago,aadt2yearsago',x,y),
    incidents:arcURL(events+0,fields,x,y),corridors:arcURL(events+1,fields,x,y)
  };
}

export function createFeeds(request=fetch,now=Date.now){
  const cache=new Map();
  function get(kind,url){
    const key=kind+url,t=now();
    let row=cache.get(key);
    if(!row){
      row={next:0,expires:0};
      cache.set(key,row);
      if(cache.size>48)cache.delete(cache.keys().next().value);
    }
    if(kind==='weather'&&row.value&&!currentTime(row.value.time,t)){
      row.value=null;row.next=0;
    }
    if(!row.pending&&row.next<=t){
      const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),10000);
      row.pending=Promise.resolve().then(()=>request(url,{signal:abort.signal,credentials:'omit',referrerPolicy:'no-referrer'}))
        .then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json()})
        .then(json=>{
          if(kind!=='weather'&&(!Array.isArray(json.features)||json.error||json.exceededTransferLimit))throw Error('Incomplete feed');
          const ttl=kind==='weather'?600000:kind==='counts'?86400000:120000;
          const value=kind==='weather'?readWeather(json,now()):json.features;
          if(kind==='weather'&&row.value?.time>value.time&&currentTime(row.value.time,now()))throw Error('Older observation');
          row.value=value;
          row.next=now()+ttl;row.expires=row.next+Math.min(120000,ttl);
        }).catch(()=>{row.next=now()+60000})
        .finally(()=>{clearTimeout(timer);row.pending=null});
    }
    return {value:row.expires>t?row.value:null,pending:row.pending};
  }
  return {get};
}

export function eventEffect(a,now){
  if(a.status!=='Active'||a.startDate>now||a.endDate&&a.endDate<now)return;
  const text=[a.impact,a.eventType,a.eventDescription].join(' ');
  if(/road closed|full closure/i.test(a.impact))return {closed:true,factor:0};
  if(/congestion|heavy traffic|major delays|crash|accident/i.test(text))return {factor:.34};
  if(/delays|road work|maintenance|lane closed|restrictions/i.test(text))return {factor:.62};
}

// Match points to individual road segments. Never close an entire OSM way
// for a short work zone. Samples on adjacent carriageways stay independent.
export function roadReports(track,feeds,project,nearby,now){
  const segments=new Map(),volumes=new Map(),events=new Set(),buffer=[];
  const P=track.positions;
  function match(p,range){
    let best=range*range,index;
    for(const i of nearby(p.x,p.z,range+50,buffer,track)){
      if(track.roadOf[i]!==track.roadOf[i+1])continue;
      const r=track.roads[track.roadOf[i]];
      if(r.rank>5||r.id>=1e10)continue;
      const k=i*4,dx=P[k+4]-P[k],dz=P[k+6]-P[k+2];
      const u=Math.max(0,Math.min(1,((p.x-P[k])*dx+(p.z-P[k+2])*dz)/(dx*dx+dz*dz||1)));
      const d=(p.x-P[k]-u*dx)**2+(p.z-P[k+2]-u*dz)**2+Math.max(0,r.rank-2)**2*4;
      if(d<best){best=d;index=i}
    }
    return index;
  }
  for(const {geometry:g,attributes:a} of feeds.counts||[]){
    const count=a.aadt1yearago||a.aadt2yearsago;
    if(!g||!(count>0))continue;
    const i=match(project(g.x,g.y),65);
    if(i!=null)volumes.set(track.roadOf[i],count);
  }
  for(const list of [feeds.incidents,feeds.corridors])for(const {geometry:g,attributes:a} of list||[]){
    const effect=eventEffect(a,now);
    if(!effect||!g)continue;
    function mark(p){
      const i=match(p,35);
      if(i==null)return;
      if((segments.get(i)?.factor??1)>effect.factor)segments.set(i,effect);
      events.add(a.eventId);
    }
    if(Number.isFinite(g.x))mark(project(g.x,g.y));
    for(const path of g.paths||[]){
      let prev;
      for(const [lon,lat] of path){
        const p=project(lon,lat);
        if(prev){
          const n=Math.min(250,Math.ceil(Math.hypot(prev.x-p.x,prev.z-p.z)/15));
          for(let j=1;j<n;j++)mark({x:prev.x+(p.x-prev.x)*j/n,z:prev.z+(p.z-prev.z)*j/n});
        }
        mark(p);prev=p;
      }
    }
  }
  return {segments,volumes,events:events.size};
}
