// v2 road traffic uses projected NZ coordinates in metres. IEEE binary32
// resolves 15.625 mm at Carterton. No frame depends on a previous pose.
// Header: version, kind, round, tick, base, dictionary revision, count, metadata bytes.
// Dictionary changes are ordered. Absolute motion packets may be skipped.
import {clamp,wrapA} from '../../simulation/math.mjs';
import {trackTrailer,trailers} from '../../simulation/vehicle-dynamics/articulation.mjs';

const BASE=4,FRAME=5,CHANGE=6,HEADER=22,STRIDE=32;
const origin={x:0,z:0,projection:'NZ-AEQD'};
const angle=32767/Math.PI;
const waitReasons=['','yield','follow','stop','signal','other','queue','wait'];
const uint=(n,limit=0xffffffff)=>Number.isInteger(n)&&n>=0&&n<=limit;
const identity=c=>[c.id,c.generation??0,c.tripId,c.profileId,c.type,c.style,c.halfLength,
  c.halfWidth,c.rearLength,c.busLine,c.serviceId,c.livestock,...(c.plate?[c.plate]:[])];

function model(row){
  if(!Array.isArray(row))return;
  const [id,generation,tripId,profileId,type,style,halfLength,halfWidth,rearLength,busLine,serviceId,livestock,plate]=row;
  if(plate!=null&&(typeof plate!=='string'||!/^W[A-Z0-9]{5,9}$/.test(plate)))return;
  if(!uint(id)||!uint(generation,65535)||typeof tripId!=='string'||tripId.length>100||
    typeof type!=='string'||!/^([a-z0-9-]{1,32})$/.test(type)||!uint(style,11)||
    !Number.isFinite(halfLength)||!Number.isFinite(halfWidth)||halfLength<=0||halfWidth<=0)return;
  return {id,generation,tripId,profileId,type,style,halfLength,halfWidth,rearLength,busLine,serviceId,livestock,plate};
}
function writePose(v,o,c){
  const generation=c.generation??0,body=c.body;
  if(!uint(c.id)||!uint(generation,65535)||![c.x,c.y,c.z,c.yaw,c.speed].every(Number.isFinite))
    throw RangeError('Invalid road traffic pose');
  v.setUint32(o,c.id);
  v.setUint16(o+4,generation);
  v.setFloat32(o+6,c.x);v.setFloat32(o+10,c.y);v.setFloat32(o+14,c.z);
  v.setInt16(o+18,Math.round(wrapA(c.yaw)*angle));
  v.setInt16(o+20,Math.round(clamp(c.speed,-320,320)*100));
  v.setInt16(o+22,Math.round(wrapA(body?.pitch??c.pitch??0)*angle));
  v.setInt16(o+24,Math.round(wrapA(body?.roll??c.bank??0)*angle));
  v.setInt16(o+26,Math.round(wrapA(c.trailer?.yaw??c.yaw)*angle));
  const flags=(c.indicator<0?1:c.indicator>0?2:0)|(c.braking?4:0)|(body?8:0)|(c.haltUntil!=null?16:0);
  // At rest the last two bytes carry the reason for waiting and the
  // blocking driver. Wheel travel resumes with the first moving pose.
  const stopped=c.speed<.15&&(c.still>0||c.leaderId<0);
  const reason=stopped?(waitReasons.indexOf(c.reason)>0?waitReasons.indexOf(c.reason):5):0;
  v.setUint8(o+28,flags|(reason<<5));
  v.setInt8(o+29,c.edge?.road?.structure??c.roadLayer??0);
  if(stopped){
    v.setUint8(o+30,c.leaderId<0?-c.leaderId:0);
    v.setUint8(o+31,clamp(Math.round((c.still||0)*4),0,255));
  }else v.setUint16(o+30,Math.round((c.at||0)*10));
}
function readPose(v,o){
  const flags=v.getUint8(o+28),x=v.getFloat32(o+6),y=v.getFloat32(o+10),z=v.getFloat32(o+14);
  if(!Number.isFinite(x+y+z)||Math.abs(x)>1e6||Math.abs(z)>1e6||Math.abs(y)>1e4)return;
  return {id:v.getUint32(o),generation:v.getUint16(o+4),x,y,z,yaw:v.getInt16(o+18)/angle,
    speed:v.getInt16(o+20)/100,pitch:v.getInt16(o+22)/angle,bank:v.getInt16(o+24)/angle,
    trailerYaw:v.getInt16(o+26)/angle,braking:!!(flags&4),contact:!!(flags&8),halted:!!(flags&16),
    indicator:flags&1?-1:flags&2?1:0,roadLayer:v.getInt8(o+29),
    at:flags>>5?0:v.getUint16(o+30)/10,reason:waitReasons[flags>>5],
    leaderId:flags>>5&&v.getUint8(o+30)?-v.getUint8(o+30):null,still:flags>>5?v.getUint8(o+31)/4:0};
}
function packet(kind,round,tick,base,revision,rows,meta){
  const extra=meta?new TextEncoder().encode(JSON.stringify(meta)):null,n=extra?.length||0;
  if(n>65535||rows.length>64)throw RangeError('Road frame too large');
  const data=new ArrayBuffer(HEADER+n+STRIDE*rows.length),v=new DataView(data);
  v.setUint8(0,2);v.setUint8(1,kind);
  v.setUint32(2,round);v.setUint32(6,tick);v.setUint32(10,base);v.setUint32(14,revision);
  v.setUint16(18,rows.length);v.setUint16(20,n);
  if(extra)new Uint8Array(data,HEADER,n).set(extra);
  for(let i=0;i<rows.length;i++)writePose(v,HEADER+n+i*STRIDE,rows[i]);
  return data;
}

export function roadPublisher(round){
  let base=0,revision=0,known=new Map(),version;
  return {
    get base(){return base},
    publish({tick,rows,windowVersion,environment,events=[],force=false,include=()=>true,reason=()=> 'range'}){
      const reset=force||!base||version!==windowVersion;
      const add=[],removed=[],next=new Map(),poses=[];
      for(const car of rows){
        if(next.has(car.id))throw Error('Duplicate road entity');
        const gen=car.generation??0;
        next.set(car.id,gen);
        const fresh=reset||known.get(car.id)!==gen;
        if(fresh)add.push(identity(car));
        if(fresh||include(car))poses.push(car);
      }
      if(!reset)for(const [id,gen] of known)if(next.get(id)!==gen)removed.push([id,gen,reason(id)]);
      const changed=!!(add.length||removed.length||events.length);
      if(!reset&&!changed&&!poses.length)return [];
      const kind=reset?BASE:changed?CHANGE:FRAME;
      const metadata=reset?{origin,windowVersion,environment,add,events}:changed?{add,removed,events}:null;
      const baseId=base+Number(reset),rev=reset?0:revision+Number(changed);
      const data=packet(kind,round,tick,baseId,rev,poses,metadata);
      base=baseId;revision=rev;known=next;version=windowVersion;
      return [data];
    },
  };
}

function interpolate(queue,tick){
  let i=queue.length-1;
  while(i>0&&queue[i-1].tick>=tick)i--;
  const a=queue[Math.max(0,i-1)],b=queue[i],t=clamp((tick-a.tick)/Math.max(1,b.tick-a.tick),0,1);
  const row={...(t<1?a:b)};
  for(const k of ['x','y','z','speed','pitch','bank'])row[k]=a[k]+(b[k]-a[k])*t;
  row.yaw=wrapA(a.yaw+wrapA(b.yaw-a.yaw)*t);
  row.fx=Math.sin(row.yaw);row.fz=Math.cos(row.yaw);
  const rig=trailers[row.type];
  if(rig){
    const yaw=wrapA(a.trailerYaw+wrapA(b.trailerYaw-a.trailerYaw)*t);
    const pin=trackTrailer(null,rig,row.x,row.z,row.yaw);
    row.trailer=trackTrailer({...pin,yaw},rig,row.x,row.z,row.yaw);
  }
  return row;
}
export function roadReader(round,{validType=()=>true}={}){
  let base=0,revision=0,last=-1,models=new Map(),samples=new Map();
  const view={
    history:8,
    get base(){return base},get tick(){return last},needsBase:true,
    accept(data){
      if(!(data instanceof ArrayBuffer)||data.byteLength<HEADER)return null;
      const v=new DataView(data),kind=v.getUint8(1);
      const tick=v.getUint32(6),id=v.getUint32(10),rev=v.getUint32(14),n=v.getUint16(18),size=v.getUint16(20);
      if(v.getUint8(0)!==2||![BASE,FRAME,CHANGE].includes(kind)||v.getUint32(2)!==round||!id||
        tick<last||id<base||n>64||data.byteLength!==HEADER+size+n*STRIDE)return null;
      if(kind===BASE){
        if(id<=base||rev!==0)return null;
      }else{
        if(id===base&&(rev<revision||rev===revision&&(kind===CHANGE||tick===last)))return null;
        if(id!==base||rev!==revision+Number(kind===CHANGE)){view.needsBase=true;return null}
      }
      let meta;
      if(kind!==FRAME){
        try{meta=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(data,HEADER,size)))}
        catch{return null}
        if(!Array.isArray(meta?.add)||!Array.isArray(meta.events)||meta.add.length>n)return null;
        if(kind===CHANGE&&!Array.isArray(meta.removed))return null;
        if(kind===BASE&&(meta.add.length!==n||meta.origin?.projection!==origin.projection||
          meta.origin.x!==0||meta.origin.z!==0||!uint(meta.environment?.version)))return null;
      }else if(size)return null;
      // Validate the whole message before changing any identity or pose.
      const next=kind===BASE?new Map():kind===CHANGE?new Map(models):models;
      const removed=meta?.removed??[],newIds=new Set();
      if(!Array.isArray(removed))return null;
      for(const row of removed){
        if(!Array.isArray(row)||next.get(row[0])?.generation!==row[1])return null;
        next.delete(row[0]);
      }
      for(const row of meta?.add||[]){
        const entry=model(row);
        if(!entry||next.has(entry.id)||!validType(entry.type))return null;
        next.set(entry.id,entry);newIds.add(entry.id);
      }
      if(next.size>64)return null;
      const poses=new Map();
      for(let i=0;i<n;i++){
        const pose=readPose(v,HEADER+size+i*STRIDE);
        if(!pose||poses.has(pose.id)||next.get(pose.id)?.generation!==pose.generation)return null;
        poses.set(pose.id,pose);
      }
      for(const key of newIds)if(!poses.has(key))return null;
      if(kind===BASE){
        samples=new Map();
        view.origin=meta.origin;
        view.windowVersion=meta.windowVersion;
        view.environment=meta.environment;
        view.needsBase=false;
      }
      for(const [key] of removed)samples.delete(key);
      for(const [key,pose] of poses){
        const q=samples.get(key)||[];
        if(pose.reason)pose.at=q.at(-1)?.at||0;
        q.push({...next.get(key),...pose,tick});
        if(q.length>view.history)q.shift();
        samples.set(key,q);
      }
      models=next;base=id;revision=rev;last=tick;
      return {kind:kind===BASE?'base':kind===FRAME?'frame':'change',tick,removed,events:meta?.events||[]};
    },
    sample(tick=last){return Array.from(samples.values(),q=>interpolate(q,tick))},
  };
  return view;
}

// One publisher per destination. A dictionary reset requested by a late
// joiner must not invalidate an existing driver's acknowledgements.
export function roadStreams(round,write){
  const seats=new Map();
  function send({tick,peers,rows,environment,events=[],reason,force=false,target}){
    const important=new Set(events.map(e=>e.id));
    for(const id of seats.keys())if(!peers.some(p=>p.id===id))seats.delete(id);
    for(const {id,position,windowVersion,away} of peers){
      if(away||target!=null&&target!==id)continue;
      let state=seats.get(id);
      if(!state){
        state={pub:roadPublisher(round),bytes:0,peak:0,stopped:new Map()};
        seats.set(id,state);
      }
      const distance=c=>Math.hypot(position.x-c.x,position.z-c.z);
      const visible=rows.filter(c=>important.has(c.id)||c.body||c.busLine||distance(c)<=600);
      // Keep the four Hz absolute refresh even for a stopped queue. A
      // start, changed turn signal, leader, stop or impact is never suppressed.
      const stopped=new Map();
      for(const c of visible){
        if(c.speed!==0||c.body||c.impact||c.busLine)continue;
        const old=state.stopped.get(c.id);
        if(old&&old.x===c.x&&old.y===c.y&&old.z===c.z&&old.yaw===c.yaw&&
          old.indicator===c.indicator&&old.braking===c.braking&&old.leaderId===c.leaderId&&
          old.reason===c.reason&&old.generation===c.generation)stopped.set(c.id,old);
        else stopped.set(c.id,{x:c.x,y:c.y,z:c.z,yaw:c.yaw,indicator:c.indicator,braking:c.braking,
          leaderId:c.leaderId,reason:c.reason,generation:c.generation});
      }
      const include=c=>important.has(c.id)||tick%15===0||tick%5===0&&
        (c.body||c.busLine||distance(c)<180&&(!stopped.has(c.id)||stopped.get(c.id)!==state.stopped.get(c.id)));
      const frames=state.pub.publish({tick,rows:visible,windowVersion,environment,events,force,include,reason});
      if(tick%5===0||force)state.stopped=stopped;
      for(const frame of frames){
        const bytes=new Uint8Array(frame.byteLength+3);
        bytes.set([2,7,id]);
        bytes.set(new Uint8Array(frame),3);
        state.bytes+=bytes.length;
        state.peak=Math.max(state.peak,bytes.length);
        write(bytes);
      }
    }
  }
  return {send,get size(){return seats.size},base:id=>seats.get(id)?.pub.base,
    stats:()=>[...seats].map(([id,s])=>({id,base:s.pub.base,bytes:s.bytes,peak:s.peak}))};
}
