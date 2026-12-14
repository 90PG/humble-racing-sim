const rad=Math.PI/180;
const clock=new Intl.DateTimeFormat('en-GB',{timeZone:'Pacific/Auckland',hour:'2-digit',minute:'2-digit',second:'2-digit'});

// NOAA fractional-year approximation. Longitude is positive east, game Z south.
export function solarPosition(ms,lat,lon){
  const d=new Date(ms),utc=(ms%86400000)/3600000;
  const year=d.getUTCFullYear(),start=Date.UTC(year,0,1);
  const g=2*Math.PI*(ms-start-43200000)/(Date.UTC(year+1,0,1)-start);
  const eq=229.18*(.000075+.001868*Math.cos(g)-.032077*Math.sin(g)-.014615*Math.cos(2*g)-.040849*Math.sin(2*g));
  const dec=.006918-.399912*Math.cos(g)+.070257*Math.sin(g)-.006758*Math.cos(2*g)+.000907*Math.sin(2*g)-.002697*Math.cos(3*g)+.00148*Math.sin(3*g);
  const angle=((utc-12)*15+lon+eq/4)*rad,phi=lat*rad;
  const altitude=Math.sin(phi)*Math.sin(dec)+Math.cos(phi)*Math.cos(dec)*Math.cos(angle);
  const az=Math.atan2(Math.sin(phi)*Math.cos(dec)*Math.cos(angle)-Math.cos(phi)*Math.sin(dec),-Math.cos(dec)*Math.sin(angle));
  const [h,m,s]=clock.format(d).split(':').map(Number);
  const hour=h+m/60+s/3600;
  const noon=hour-(angle/(15*rad)+36)%24+12;
  const half=Math.acos(Math.max(-1,Math.min(1,(Math.sin(-.833*rad)-Math.sin(phi)*Math.sin(dec))/(Math.cos(phi)*Math.cos(dec)))))/(15*rad);
  return {hour,altitude,az,dawn:Math.sin(angle)<0,rise:(noon-half+24)%24,set:(noon+half+24)%24};
}

export function readWeather(data,now){
  const c=data?.current;
  if(!c||!['time','temperature_2m','precipitation','snowfall','cloud_cover','wind_speed_10m','wind_direction_10m','visibility'].every(k=>Number.isFinite(c[k]))||
    Math.abs(now-c.time*1000)>5400000||c.visibility<0||c.wind_speed_10m<0)throw Error('Invalid observation');
  const a=c.wind_direction_10m*rad,v=Math.min(45,c.wind_speed_10m);
  return {temp:c.temperature_2m,rain:Math.min(1,Math.sqrt(Math.max(0,c.precipitation)*3600/(c.interval||900)/10)),
    snow:c.snowfall>0,cloud:Math.max(0,Math.min(1,c.cloud_cover/100)),
    windX:-v*Math.sin(a),windZ:v*Math.cos(a),visibility:Math.max(50,c.visibility),time:c.time*1000};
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
    if(!row.pending&&row.next<=t){
      const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),10000);
      row.pending=Promise.resolve().then(()=>request(url,{signal:abort.signal,credentials:'omit',referrerPolicy:'no-referrer'}))
        .then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json()})
        .then(json=>{
          if(kind!=='weather'&&(!Array.isArray(json.features)||json.error||json.exceededTransferLimit))throw Error('Incomplete feed');
          const ttl=kind==='weather'?600000:kind==='counts'?86400000:120000;
          row.value=kind==='weather'?readWeather(json,now()):json.features;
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
