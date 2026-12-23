#!/usr/bin/env node
// 主站服务器:静态站点 + 联机房间中继(同一进程同一端口)。零依赖,只用 node 自带模块。
// 用法:node relay.mjs <站点目录>(start.sh 传入「.」=stage 根,GET / 即 index.html,健康检查同静态模板)。
//
// 可选的常驻交通独立于房间推进。房间详细物理由房主浏览器权威模拟(466 netplay),
// 客机上行输入(7 字节),房主下行全场快照(~250B@18Hz)。路由规则:
//   · 文本帧=JSON 控制面(建房/加入/成员表/开始/完赛);二进制帧=游戏面(输入/快照)
//   · 房主二进制 → 原样广播给其余成员;客机二进制 → 前缀 1 字节 peerId 转发给房主
//   · 道路房可选择自动接任。其他模式沿用原房主离开即解散的规则。
// WebSocket 服务端按 RFC6455 手写(握手 SHA1/Accept + 帧编解码 + ping/pong),无 ws 依赖。
'use strict';
import { roadOutbox, roadChallengeSnapshot, retireRoadDriver, roomConfig, invalidateLobby, lobbyControl, roadControl, tentativeGrid } from './room.mjs';
import { createServer } from 'node:http';
import { createHash, randomBytes } from 'node:crypto';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';

const root = resolve(process.argv[2] ?? '.');
const port = Number(process.env.PORT ?? 3000);
const DBG = !!process.env.RELAY_DEBUG; // 排障:RELAY_DEBUG=1 打印二进制路由量(输入/快照每秒几十条,默认静默)

// One regional background, regardless of how many rooms are open. Keep
// checkpoints outside the served directory, including transient writes.
let resident;
if(process.env.RELAY_RESIDENT_GRAPH){
  const statePath=process.env.RELAY_RESIDENT_STATE;
  if(!statePath||resolve(statePath).startsWith(root+sep))throw Error('RELAY_RESIDENT_STATE must be outside the web root');
  const {openResidentService}=await import('./resident-service.mjs');
  resident=await openResidentService({graphPath:process.env.RELAY_RESIDENT_GRAPH,statePath,
    count:8192,onError:error=>console.error('resident traffic:',error.message)});
  for(const signal of ['SIGTERM','SIGINT'])process.once(signal,async()=>{
    try{await resident.close();process.exit(0)}catch(error){console.error(error);process.exit(1)}
  });
}

const MIME = {
  '.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.webp': 'image/webp', '.avif': 'image/avif', '.ico': 'image/x-icon',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf',
  '.wasm': 'application/wasm', '.mp4': 'video/mp4', '.webm': 'video/webm',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.gz': 'application/gzip',
};

// ---------- 静态站点(与 site-deploy static-server.mjs 同行为:SPA_FALLBACK=0) ----------
function serve(req, res) {
  if (req.url === '/healthz') { res.writeHead(200, { 'content-type': 'text/plain' }); res.end('ok'); return; }
  let rel;
  try { rel = normalize(decodeURIComponent((req.url ?? '/').split('?')[0])).replace(/^([/\\])+/, '');
  } catch { res.writeHead(400); res.end('bad request'); return; }
  let path = rel ? join(root, rel) : join(root, 'index.html');
  if (!path.startsWith(root + sep) && path !== root) { res.writeHead(403); res.end(); return; }
  try { if (statSync(path).isDirectory()) path = join(path, 'index.html'); } catch { /* 落到 404 */ }
  let stream;
  try { stream = createReadStream(path); } catch { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('not found'); return; }
  res.once('close', () => stream.destroy());
  stream.once('error', () => {
    if (res.headersSent) return res.destroy();
    res.writeHead(404);
    res.end('not found');
  });
  stream.once('open', () => {
    if (res.destroyed) return;
    res.writeHead(200, { 'content-type': MIME[extname(path).toLowerCase()] ?? 'application/octet-stream' });
    stream.pipe(res);
  });
}

// ---------- WebSocket 最小实现 ----------
const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const MAX_FRAME = 1 << 20; // 快照 ~250B、输入 7B,1MB 上限只防滥用

function wsFrame(sock, opcode, payload) { // 服务端帧不掩码
  const len = payload.length;
  let head;
  if (len < 126) head = Buffer.from([0x80 | opcode, len]);
  else if (len < 65536) { head = Buffer.alloc(4); head[0] = 0x80 | opcode; head[1] = 126; head.writeUInt16BE(len, 2); }
  else { head = Buffer.alloc(10); head[0] = 0x80 | opcode; head[1] = 127; head.writeBigUInt64BE(BigInt(len), 2); }
  sock.write(Buffer.concat([head, payload]));
}
const wsText = (sock, o) => wsFrame(sock, 1, Buffer.from(JSON.stringify(o)));
const wsBin = (sock, buf) => wsFrame(sock, 2, buf);
const wsClose = (sock, code = 1000) => { const p = Buffer.alloc(2); p.writeUInt16BE(code); try { wsFrame(sock, 8, p); } catch { /* 已断 */ } sock.destroy(); };

function wsHandshake(req, sock) {
  const key = req.headers['sec-websocket-key'];
  if (!key || (req.headers.upgrade ?? '').toLowerCase() !== 'websocket') { sock.destroy(); return false; }
  sock.write('HTTP/1.1 101 Switching Protocols\r\n'
    + 'Upgrade: websocket\r\nConnection: Upgrade\r\n'
    + 'Sec-WebSocket-Accept: ' + createHash('sha1').update(key + WS_GUID).digest('base64') + '\r\n\r\n');
  return true;
}

// ---------- 房间 ----------
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // 去掉易混的 I L O 0 1
const rooms = new Map();
const resumeMs = Number(process.env.RELAY_RESUME_MS) > 0 ? Math.min(60000,+process.env.RELAY_RESUME_MS) : 15000;
function grantSeat(m,msg) {
  if (msg.canResume === true) m.ticket = randomBytes(24).toString('hex');
  return m.ticket;
}
const genCode = () => {
  for (;;) {
    let c = '';
    for (let i = 0; i < 5; i++) c += CODE_CHARS[Math.random() * CODE_CHARS.length | 0];
    if (!rooms.has(c)) return c;
  }
};
const cleanName = v => String(v ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 12) || '玩家';
const cleanCar = v => /^[a-z0-9-]{1,24}$/.test(String(v)) ? String(v) : 'c6z06';

const roadLimit=process.env.RELAY_ROAD_CAPACITY==='4'?4:2;
const roadDrain=process.env.RELAY_ROAD_DRAIN_FILE;
const mismatch=(room,msg)=>{
  if((msg.v??1)!==(room.meta?.v??1))return 'protocol';
  if(!room.meta)return;
  for(const field of ['site','build','mode','stage','region'])
    if(room.meta[field]!==msg[field])return field;
};
function describe(msg){
  if(msg.v==null||msg.v===1)return {};
  if(msg.v!==2||!['race','road'].includes(msg.mode))return {reason:'protocol'};
  if(!/^[a-zA-Z0-9._:-]{1,128}$/.test(msg.build||''))return {reason:'build'};
  const road=msg.mode==='road';
  // Only creation reads the operator's local flag. Existing rooms keep
  // their configuration, including while a driver reconnects.
  if(road&&(process.env.RELAY_ROAD_ROOMS!=='1'||roadDrain&&existsSync(roadDrain)))return {reason:'disabled'};
  if(road&&(msg.stage!=='nz-wellington'||msg.site!=='nz'||msg.region!=='wellington'))return {reason:'site'};
  if(!road&&(!['main','nz','japan'].includes(msg.site)||!msg.stage||msg.stage==='nz-wellington'))return {reason:'stage'};
  return {meta:{v:2,epoch:Date.now(),mode:msg.mode,site:msg.site,stage:String(msg.stage).slice(0,96),region:road?'wellington':'',
    build:msg.build,capacity:road?Math.min(msg.capacity===4?4:2,roadLimit):8,...(road&&msg.handover===1?{handover:1}:{})}};
}
// Map insertion order is stable across reconnects and seat number rollover.
function eligible(room,m){
  return m.id!==room.host&&(room.state!=='racing'||m.loaded);
}
function standbyId(room){
  if(room.meta?.handover===1)for(const m of room.members.values())
    if(eligible(room,m)&&m.sock&&!m.sock.destroyed)return m.id;
  return 0;
}
function details(room){
  if(!room.meta)return {};
  const meta={...room.meta};
  if(meta.mode==='road')meta.challenge=roadChallengeSnapshot(room);
  if(meta.handover===1)Object.assign(meta,{hostId:room.host,hostTerm:room.hostTerm,standbyId:standbyId(room)});
  return {room:meta,version:room.version,config:room.config};
}
function reject(sock,reason){
  wsText(sock,{t:'err',reason,m:({build:'版本不一致，请刷新',site:'请切换到房间所在站点',
    protocol:'房间协议不一致',full:'房间已满',disabled:'道路房暂未开放'})[reason]||'房间设置不匹配'});
}

function roadStartFor(room){
  // Rebuild only the roster. A late join retains the active seed and round.
  return {...room.start,...details(room),slots:tentativeGrid(room,[],cleanCar,cleanName)};
}
function memberList(room) {
  return [...room.members.values()].map(m => ({ id: m.id, name: m.name, car: m.car, paint: m.paint, host: m.id === room.host,
    ...(room.meta?{ready:!!m.ready,loaded:!!m.loaded,resource:m.resource||''}:{}),
    away: !m.sock, manual: m.manual, esc: m.esc, tc: m.tc, abs: m.abs })); // 物理口径随人走(466 netFleetBuild 按成员建副本)
}
const physOf = msg => ({ manual: !!msg.manual, esc: clampByte(msg.esc, 0, 3), tc: clampByte(msg.tc, 0, 3), abs: msg.abs !== false });
function broadcast(room, exceptId, msg) {
  for (const m of room.members.values()) if (m.sock && m.id !== exceptId) wsText(m.sock, msg);
}
function broadcastMembers(room) {
  broadcast(room, -1, { t: 'members', ...details(room), list: memberList(room), state: room.state });
}
function leaveRoom(sock, silent = false) {
  const m = sock.peer;
  if (!m) return;
  sock.peer = null;
  const room = rooms.get(m.code);
  if (!room || room.members.get(m.id)!==m || m.sock!==sock) return;
  removeSeat(room,m);
  if (!silent) wsClose(sock);
}
function handOver(room,previousHost){
  const next=standbyId(room);
  if(!next){
    // All drivers may hit the same proxy timeout. Keep their existing
    // reservations, without letting an unadmitted observer become host.
    if(![...room.members.values()].some(p=>eligible(room,p)&&p.ticket&&!p.sock))return false;
    room.orphanedHost=previousHost;
    room.host=0;
    broadcastMembers(room);
    return true;
  }
  room.host=next;
  room.orphanedHost=0;
  room.hostTerm++;
  invalidateLobby(room);
  for(const p of room.members.values()){
    p.hostSaveAt=0;
    p.resyncAt=0;
    p.catchup=null;
  }
  const info=details(room);
  broadcast(room,-1,{t:'hostChanged',...info,previousHost,hostId:next,hostTerm:room.hostTerm,
    standbyId:info.room.standbyId,round:room.round??0,state:room.state,paused:!!room.paused,list:memberList(room)});
  broadcastMembers(room);
  return true;
}
function removeSeat(room,m) {
  if (rooms.get(room.code)!==room || room.members.get(m.id)!==m) return;
  clearTimeout(m.timer);
  room.members.delete(m.id);
  if(room.meta?.handover===1)retireRoadDriver(room,m.id);
  if (m.id === room.host || room.orphanedHost) {
    if(room.meta?.handover===1&&handOver(room,room.orphanedHost||m.id))return;
    clearTimeout(room.loadTimer);
    broadcast(room, -1, { t: 'closed',...(room.meta?.mode==='road'?{reason:m.reason||'left'}:{}) });
    for (const other of room.members.values()) {
      clearTimeout(other.timer);
      if (other.sock) other.sock.peer=null;
    }
    rooms.delete(room.code);
  } else {
    if (!room.members.size) rooms.delete(room.code);
    else {invalidateLobby(room);broadcastMembers(room)}
  }
}

function disconnected(sock) {
  const m=sock.peer;
  if (!m || m.sock!==sock) return;
  const room=rooms.get(m.code);
  if (!room || !m.ticket || sock.intentional) { leaveRoom(sock,true); return; }
  // An interrupted connection may reclaim only its existing slot.
  sock.peer=null;
  m.sock=null;
  m.catchup=null;
  invalidateLobby(room);
  m.timer=setTimeout(()=>{ if (!m.sock){m.reason='timeout';removeSeat(room,m)} },resumeMs);
  m.timer.unref();
  broadcastMembers(room);
}
function resumeSeat(sock,msg) {
  const room=rooms.get(msg.code), m=room?.members.get(msg.id);
  if (!m?.ticket || m.ticket!==msg.ticket || m.sock || mismatch(room,msg)) {
    wsText(sock,{t:'resumeDenied',busy:!!m?.sock&&!!m?.ticket&&m.ticket===msg.ticket});
    return;
  }
  clearTimeout(m.timer);
  room.last=Date.now();
  m.sock=sock; sock.peer=m;
  m.resyncAt=0;
  if(room.meta)grantSeat(m,{canResume:true});
  wsText(sock,{t:'resumed',...details(room),...(room.meta?{ticket:m.ticket}:{}),state:room.state,id:m.id,code:m.code,
    paused:room.paused===true,
    pending:room.meta?.mode==='road'&&!m.loaded,
    start:room.state==='racing'?(room.meta?.mode==='road'?roadStartFor(room):room.start):undefined,
    finish:room.state==='lobby'?room.finish:undefined});
  if(room.orphanedHost&&handOver(room,room.orphanedHost))return;
  broadcastMembers(room);
}

function onControl(sock, msg) {
  const t = msg?.t;
  const m = sock.peer;
  if(t==='inspect'){
    const room=rooms.get(String(msg.code||'').trim().toUpperCase());
    if(!room)return reject(sock,'missing');
    wsText(sock,{t:'inspection',code:room.code,stage:room.stage,state:room.state,count:room.members.size,...details(room)});
    return;
  }
  if (t === 'create') {
    const {reason,meta}=describe(msg);
    if(reason)return reject(sock,reason);
    const config=meta&&roomConfig(meta.mode,msg.config);
    if(meta&&!config)return reject(sock,'config');
    if (!allow(sock.clientLimits.creates, 20, 60000) ||
        [...rooms.values()].filter(r => r.ownerIp === sock.remoteAddress && r.code !== m?.code).length >= 8) {
      wsText(sock, {t:'err', m:'建房过多，请稍后再试'});
      return;
    }
    if (m) leaveRoom(sock, true);
    if (rooms.size >= 64) { wsText(sock, { t: 'err', m: '房间太多,稍后再试' }); return; }
    const room = { meta,config,version:1,ownerIp: sock.remoteAddress, code: genCode(), stage: String(msg.stage ?? ''), stageTag: String(msg.stageTag ?? '').slice(0, 16), host: 1, hostTerm: 1, idSeq: 1, paintSeq: 1, state: 'lobby', last: Date.now(), members: new Map() }; // paintSeq 从 1 起:0 已发给房主
    const me = Object.assign({ id: 1, code: room.code, sock, name: cleanName(msg.name), car: cleanCar(msg.car), paint: 0 }, physOf(msg));
    room.members.set(1, me); sock.peer = me;
    rooms.set(room.code, room);
    wsText(sock, { t: 'created', ...details(room), ticket:grantSeat(me,msg), code: room.code, id: 1, paint: 0, stage: room.stage, stageTag: room.stageTag });
    broadcastMembers(room); // 房主自己也在成员表里(面板立即显示 车手 1/8)
    return;
  }
  if (!m) { // 无房间语境:只认 join,其余回错误
    if (t === 'resume') resumeSeat(sock,msg);
    else if (t === 'join') onJoin(sock, msg);
    else wsText(sock, { t: 'err', m: '未连接房间' });
    return;
  }
  const room = rooms.get(m.code);
  if (!room || room.members.get(m.id)!==m || m.sock!==sock) { wsText(sock, { t: 'err', m: '房间已解散' }); return; }
  room.last = Date.now();
  if(t==='hostSaved'){
    // An acknowledgement proves receipt of one frame on this socket. No
    // paths or world state are retained in the relay.
    const expected=sock.expectedSave,host=room.members.get(room.host);
    if(!expected||room.state!=='racing'||!host?.sock||standbyId(room)!==m.id||
        msg.round!==room.round||msg.round!==expected.round||msg.hostTerm!==room.hostTerm||
        msg.hostTerm!==expected.hostTerm||msg.seq!==expected.seq)return;
    sock.expectedSave=null;
    wsText(host.sock,{t,id:m.id,round:msg.round,hostTerm:msg.hostTerm,seq:msg.seq});
    return;
  }
  if(t==='hostSave'||t==='leave'&&msg.data){
    const leave=t==='leave';
    try{
      if(room.meta?.handover!==1||room.meta.mode!=='road'||room.state!=='racing')return reject(sock,'state');
      if(m.id!==room.host)return reject(sock,'host');
      if(msg.hostTerm!==room.hostTerm)return reject(sock,'stale');
      if(msg.round!==room.round)return reject(sock,'round');
      const target=room.members.get(standbyId(room));
      if(!target||msg.to!==target.id)return; // standby changed while the frame was in flight
      if(!msg.data||typeof msg.data!=='object'||Array.isArray(msg.data)||Object.getPrototypeOf(msg.data)!==Object.prototype)return reject(sock,'config');
      if(Buffer.byteLength(JSON.stringify(msg))>160*1024)return reject(sock,'config');
      if(!leave&&Date.now()-(m.hostSaveAt||0)<800&&m.savedFor===target.id)return;
      m.savedFor=target.id;
      m.hostSaveAt=Date.now();
      if(target.sock.writableLength<1<<20){
        const seq=msg.data.seq;
        target.sock.expectedSave=!leave&&Number.isSafeInteger(seq)&&seq>0?
          {round:msg.round,hostTerm:msg.hostTerm,seq}:null;
        wsText(target.sock,{t:'hostSave',round:msg.round,hostTerm:msg.hostTerm,to:target.id,data:msg.data});
      }
    }finally{
      if(leave)leaveRoom(sock);
    }
    return;
  }
  if(t==='residentNear'){
    if(!resident||room.meta?.mode!=='road'||room.state!=='racing'||room.paused)return reject(sock,'state');
    if(m.id!==room.host)return reject(sock,'host');
    if(msg.round!==room.round)return reject(sock,'round');
    if(!Array.isArray(msg.centres)||!msg.centres.length||msg.centres.length>room.members.size||
      msg.centres.some(p=>!p||!Number.isFinite(p.x)||!Number.isFinite(p.z)))return reject(sock,'config');
    if(sock.writableLength>65536||Date.now()-(m.residentAt??0)<800)return;
    m.residentAt=Date.now();
    const rows=new Map();
    for(const p of msg.centres)for(const car of resident.near(p.x,p.z,750,48))rows.set(car.id,car);
    wsText(sock,{t:'residentRows',round:room.round,seconds:resident.stats().seconds,rows:[...rows.values()],extensions:resident.extensions(msg.extensions)});
    return;
  }
  if(room.meta?.mode==='road'&&['roadAdmit','roadReady','roadMeet','roadChallenge'].includes(t)){
    return roadControl(room,m,msg,{
      fail:reason=>reject(sock,reason),announce:()=>broadcastMembers(room),
      all:message=>broadcast(room,-1,message),
      toHost:message=>{
        const host=room.members.get(room.host);
        if(host?.sock)wsText(host.sock,message);
      }
    });
  }
  if(room.meta?.mode==='road'&&t==='roadBase'){
    if(m.id===room.host||room.state!=='racing'||msg.round!==room.round)return;
    const host=room.members.get(room.host);
    if(host?.sock&&(!m.resyncAt||Date.now()-m.resyncAt>300)){
      m.resyncAt=Date.now();
      wsText(host.sock,{t,round:room.round,id:m.id});
    }
    return;
  }
  if(room.meta&&t==='rubber'){
    if(m.id!==room.host)return reject(sock,'host');
    if(room.meta.mode!=='race'||room.state!=='racing'||room.paused)return reject(sock,'state');
    if(msg.round!==room.round)return reject(sock,'round');
    const values=msg.values;
    if(!Array.isArray(values)||values.length>1024||values.length%2||
      values.some((v,i)=>!Number.isInteger(v)||v<0||v>(i%2?255:1000000)))return reject(sock,'config');
    broadcast(room,room.host,{t,round:room.round,values});
    return;
  }
  if(room.meta&&t!=='leave')return lobbyControl(room,m,msg,{
    cleanCar,cleanName,physOf,details,seed:()=>randomBytes(4).readUInt32LE(),
    all:message=>{
      if(resident&&room.meta.mode==='road'&&message.t==='start'){
        message.resident=true;
        message.residentSeconds=resident.stats().seconds;
      }
      broadcast(room,-1,message);
    },
    fail:reason=>wsText(sock,{t:'err',reason,...details(room),state:room.state,list:memberList(room)}),
    remove(target){
      if(target.sock){
        wsText(target.sock,{t:'removed'});
        target.sock.peer=null;
      }
      removeSeat(room,target);
    },
    announce:()=>broadcastMembers(room)
  });
  switch (t) {
    case 'sync': // 大厅里改名/换车/换驾驶模式(开赛前房主按成员表建队)
      m.name = cleanName(msg.name); m.car = cleanCar(msg.car);
      Object.assign(m, physOf(msg));
      broadcastMembers(room);
      break;
    case 'start': { // 房主开赛:锁定房间并转发建队载荷(slots 由客户端算好,中继不理解)
      if (m.id !== room.host) { wsText(sock, { t: 'err', m: '只有房主能开始比赛' }); return; }
      if (room.state !== 'lobby') { wsText(sock, { t: 'err', m: '比赛已在进行' }); return; }
      room.state = 'racing';
      room.finish=null;
      room.paused=false;
      room.round=(room.round||0)+1;
      room.start={ t: 'start', round: room.round, stage: room.stage, tag: room.stageTag, laps: clampByte(msg.laps, 1, 9), skill: ['rookie', 'amateur', 'pro'].includes(msg.skill) ? msg.skill : 'amateur', slots: Array.isArray(msg.slots) ? msg.slots.slice(0, 8) : [] };
      broadcast(room,m.id,room.start);
      break;
    }
    case 'hostPause': {
      if(m.id!==room.host || room.state!=='racing' || typeof msg.paused!=='boolean')return;
      room.paused=msg.paused;
      broadcast(room,m.id,{t:'hostPause',paused:room.paused});
      break;
    }
    case 'finish': { // 房主结算全场，广播名次表后回到大厅。
      if (m.id !== room.host || room.state !== 'racing') return;
      room.state = 'lobby';
      room.paused=false;
      room.finish={t:'finish',round:room.round,rows:Array.isArray(msg.rows)?msg.rows.slice(0,8):[]};
      broadcast(room,m.id,room.finish);
      break;
    }
    case 'leave':
      if(msg.reason==='lostWorld'&&m.id===room.host)m.reason='lostWorld';
      leaveRoom(sock);
      break;
    default:
      wsText(sock, { t: 'err', m: '未知消息' });
  }
}
const clampByte = (v, lo, hi) => Number.isFinite(+v) ? Math.max(lo, Math.min(hi, Math.round(+v))) : lo;

function onJoin(sock, msg) { // 无 peer 的 join 专路(onControl 的 !m 分支收不了 create 之外的意图)
  const code = String(msg.code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const room = rooms.get(code);
  if (!room) { wsText(sock, { t: 'err', m: '房间不存在,检查房间码' }); return; }
  const reason=mismatch(room,msg);
  if(reason)return reject(sock,reason);
  if(room.orphanedHost)return reject(sock,'state');
  const underway=room.meta?.mode==='road'&&room.state==='racing';
  if(room.meta&&!underway&&room.state!=='lobby')return reject(sock,'state');
  if (!underway&&room.state !== 'lobby') { wsText(sock, { t: 'err', m: '比赛已开始,等下一局' }); return; }
  if(room.meta&&room.members.size>=room.meta.capacity)return reject(sock,'full');
  if (room.members.size >= 8) { wsText(sock, { t: 'err', m: '房间已满(8 台)' }); return; }
  do { room.idSeq=room.idSeq%219+1; } while(room.members.has(room.idSeq));
  const id = room.idSeq;
  const me = Object.assign({ id, code: room.code, sock, name: cleanName(msg.name), car: cleanCar(msg.car), paint: room.paintSeq++ % 8 }, physOf(msg));
  room.members.set(id, me); sock.peer = me;
  invalidateLobby(room);
  wsText(sock, { t: 'joined', ...details(room),
    ...(underway?{state:'racing',start:roadStartFor(room),pending:true,paused:!!room.paused}:{}), ticket:grantSeat(me,msg), code: room.code, id, paint: me.paint, stage: room.stage, stageTag: room.stageTag, hostId: room.host, host: room.members.get(room.host)?.name ?? '' });
  broadcastMembers(room);
}

function roadWrite(peer,room,data){
  const socket=peer.sock;
  if(!socket||socket.destroyed)return;
  // A permanently saturated connection re-enters through seat recovery.
  if(socket.writableLength>1<<20){socket.destroy();return}
  if(socket.outRound!==room.round||socket.outRoom!==room||socket.outTerm!==room.hostTerm){
    const round=room.round,term=room.hostTerm;
    socket.outTerm=term;
    socket.outRound=round;
    socket.outRoom=room;
    socket.outbox=roadOutbox(frame=>{
      if(peer.sock===socket&&socket.peer===peer&&room.state==='racing'&&room.round===round&&room.hostTerm===term)wsBin(socket,frame);
    },()=>socket.writableNeedDrain,fn=>socket.once('drain',fn));
  }
  socket.outbox.push(data);
  if(DBG&&socket.outbox.pending)console.error('road queue',peer.id,
    socket.writableLength+socket.outbox.bytes,socket.outbox.oldestMs);
}
function onBinary(sock, data) { // 客机输入 → 前缀 peerId 转发房主;房主快照 → 广播其余成员
  const m = sock.peer;
  if (!m) return;
  const room = rooms.get(m.code);
  if (!room || room.members.get(m.id) !== m || m.sock!==sock) return;
  if(room.meta?.mode==='road'){
    if(room.state!=='racing')return;
    if(m.id===room.host){
      let target;
      if(data[0]===2&&data[1]===7){
        target=room.members.get(data[2]);
        if(!target||target.id===m.id||!target.sock)return;
        data=data.subarray(3);
      }
      if(data.length<12||data[0]!==2||data.readUInt32BE(2)!==room.round)return;
      if(data[1]===3){
        if(!data[10]||data[10]>4||data.length!==12+38*data[10])return;
      }else if([4,5,6].includes(data[1])){
        if(data.length<22)return;
        const n=data.readUInt16BE(18),meta=data.readUInt16BE(20);
        if(n>64||data.length!==22+meta+32*n||!!meta!==(data[1]!==5))return;
      }else return;
      room.last=Date.now();
      if(target)roadWrite(target,room,data);
      else for(const other of room.members.values())if(other!==m)roadWrite(other,room,data);
      return;
    }else if(!m.loaded||room.paused||data.length!==16||data[0]!==2||data.readUInt32BE(6)!==room.round)return;
  }
  if(room.meta?.mode==='race'){
    if(room.state!=='racing')return;
    if(m.id===room.host){
      if(data.length<22||data[0]!==2||data[1]!==1||data[13]!==room.start.slots.length||
        data.length!==22+30*data[13]||data.readUInt32BE(data.length-8)!==room.round)return;
    }else if(data.length!==16||data[0]!==2||data.readUInt32BE(6)!==room.round)return;
  }
  room.last = Date.now();
  if (m.id === room.host) {
    if (DBG) console.error(`bin host→all len=${data.length} to=${room.members.size - 1}`);
    for (const o of room.members.values()) if (o.id !== m.id && o.sock && o.sock.writableLength < (1 << 20)) wsBin(o.sock, data);
  } else if (room.members.get(room.host)?.sock && data.length < 64) {
    const host = room.members.get(room.host).sock;
    if (DBG) console.error(`bin guest ${m.id}→host len=${data.length} wl=${host.writableLength}`);
    if (host.writableLength < (1 << 20)) wsBin(host, Buffer.concat([Buffer.from([m.id]), data]));
  }
}

function onData(sock, st, chunk) {
  st.buf = st.buf.length ? Buffer.concat([st.buf, chunk]) : chunk;
  for (;;) {
    const b = st.buf;
    if (b.length < 2) return;
    const fin = !!(b[0] & 0x80), op = b[0] & 0x0f, masked = !!(b[1] & 0x80);
    if (DBG) console.error(`parse op=${op} fin=${fin?1:0} masked=${masked?1:0} have=${b.length}`);
    let len = b[1] & 0x7f, off = 2;
    if (len === 126) { if (b.length < 4) return; len = b.readUInt16BE(2); off = 4; }
    else if (len === 127) { if (b.length < 10) return; const big = b.readBigUInt64BE(2); if (big > BigInt(MAX_FRAME)) { sock.destroy(); return; } len = Number(big); off = 10; }
    if (len > MAX_FRAME) { sock.destroy(); return; }
    if (!masked || (b[0] & 0x70) || ![0,1,2,8,9,10].includes(op)) return wsClose(sock,1002);
    if (op >= 8) {
      if (!fin || len > 125) return wsClose(sock,1002);
    } else {
      if ((op === 0) !== !!st.fragOp) return wsClose(sock,1002);
      if (st.bytes + len > MAX_FRAME || st.frags.length >= 256) return wsClose(sock,1009);
    }
    const ml = masked ? 4 : 0;
    if (b.length < off + ml + len) return;
    if (!allow(st, 240, 1000)) return wsClose(sock,1008);
    let payload = b.subarray(off + ml, off + ml + len);
    if (masked) {
      const mask = b.subarray(off, off + 4);
      const out = Buffer.allocUnsafe(len);
      for (let i = 0; i < len; i++) out[i] = payload[i] ^ mask[i & 3];
      payload = out;
    }
    st.buf = b.subarray(off + ml + len);
    if (op === 8) { sock.intentional=payload.length>=2 && payload.readUInt16BE(0)===1000; wsClose(sock, 1000); return; }
    if (op === 9) { wsFrame(sock, 10, payload); continue; } // ping → pong
    if (op === 10) { st.alive = true; continue; }
    if (!fin) {
      st.fragOp ||= op;
      st.bytes += len;
      st.frags.push(payload);
      continue;
    }
    const kind = op || st.fragOp;
    if (!op) {
      payload = Buffer.concat([...st.frags, payload]);
      st.frags = [];
      st.fragOp = st.bytes = 0;
    }
    if (kind === 1) {
      try { onControl(sock, JSON.parse(payload.toString('utf8'))); } catch { /* 忽略无效消息 */ }
    } else onBinary(sock, payload);
  }
}

function allow(bucket, limit, ms) {
  const now = Date.now();
  if (!bucket.until || now >= bucket.until) {
    bucket.until = now + ms;
    bucket.count = 0;
  }
  return ++bucket.count <= limit;
}
const clients = new Map();
const origins = (process.env.RELAY_ORIGINS || '').split(',').map(v=>v.trim()).filter(Boolean);
function validOrigin({origin, host}) {
  if (!origin) return true; // 非浏览器客户端
  if (origins.length) return origins.includes(origin);
  return ['https://jianlou-racing-0ylw.zai.site','https://japan-8peq.zai.site','https://nz-satellite-59uw.zai.site'].includes(origin) ||
    origin === 'https://' + host || origin === 'http://' + host;
}
setInterval(() => {
  for (const [ip,c] of clients) if (!c.active && Date.now() >= c.until) clients.delete(ip);
},60000).unref();

// ---------- HTTP + 升级 ----------
const server = process.env.NZ_ROAD_SERVER==='1'
  ? (await import('./static-server.mjs')).server : createServer(serve);
server.on('upgrade', (req, sock) => {
  const path = (req.url ?? '').split('?')[0];
  const ip = sock.remoteAddress;
  if (!validOrigin(req.headers)) return sock.destroy();
  const client = clients.get(ip) || {active:0, creates:{}};
  if (client.active >= 64 || !allow(client,120,60000)) return sock.destroy();
  clients.set(ip,client);
  if (path !== '/ws' || !wsHandshake(req, sock)) { sock.destroy(); return; }
  client.active++;
  sock.once('close', () => client.active--);
  sock.clientLimits = client;
  const st = { bytes: 0, buf: Buffer.alloc(0), frags: [], fragOp: 0, alive: true };
  sock.setTimeout(60000, () => sock.destroy());
  sock.peer = null;
  sock.wsState = st; // 保活定时器从 sock 上取 pong 状态(onData 写 st.alive)
  sock.on('data', chunk => { try { onData(sock, st, chunk); } catch (e) { console.error('ws 帧处理异常:', e && e.message); sock.destroy(); } });
  sock.on('close', () => disconnected(sock));
  sock.on('error', () => disconnected(sock));
});
server.listen(port, process.env.RELAY_HOST||'0.0.0.0', () => console.log(`relay ready on :${server.address().port} serving ${root}`));

// 保活:30s ping;两拍没回 pong 就断(死连接占房间名额)。顺带每小时清 6h 无声的房
setInterval(() => {
  for (const room of rooms.values()) {
    for (const m of room.members.values()) {
      const st = m.sock?.wsState;
      if (!st) continue;
      if (!st.alive) { m.sock.destroy(); continue; } // 上一个 30s 没等到 pong
      st.alive = false;
      try { wsFrame(m.sock, 9, Buffer.alloc(0)); } catch { m.sock.destroy(); }
    }
  }
}, 30000).unref();
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms) if (now - room.last > 6 * 3600e3) { broadcast(room, -1, { t: 'closed' }); rooms.delete(code); }
}, 3600e3).unref();
