#!/usr/bin/env node
// 主站服务器:静态站点 + 联机房间中继(同一进程同一端口)。零依赖,只用 node 自带模块。
// 用法:node relay.mjs <站点目录>(start.sh 传入「.」=stage 根,GET / 即 index.html,健康检查同静态模板)。
//
// 中继只做「谁在哪个房间」与字节路由,零游戏逻辑:游戏世界由房主浏览器权威模拟(466 netplay),
// 客机上行输入(7 字节),房主下行全场快照(~250B@18Hz)。路由规则:
//   · 文本帧=JSON 控制面(建房/加入/成员表/开始/完赛);二进制帧=游戏面(输入/快照)
//   · 房主二进制 → 原样广播给其余成员;客机二进制 → 前缀 1 字节 peerId 转发给房主
//   · 房主断开=房间解散(广播 closed);比赛开始后锁房(不再收人)
// WebSocket 服务端按 RFC6455 手写(握手 SHA1/Accept + 帧编解码 + ping/pong),无 ws 依赖。
'use strict';
import { createServer } from 'node:http';
import { createHash, randomBytes } from 'node:crypto';
import { createReadStream, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';

const root = resolve(process.argv[2] ?? '.');
const port = Number(process.env.PORT ?? 3000);
const DBG = !!process.env.RELAY_DEBUG; // 排障:RELAY_DEBUG=1 打印二进制路由量(输入/快照每秒几十条,默认静默)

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

function memberList(room) {
  return [...room.members.values()].map(m => ({ id: m.id, name: m.name, car: m.car, paint: m.paint, host: m.id === room.host,
    away: !m.sock, manual: m.manual, esc: m.esc, tc: m.tc, abs: m.abs })); // 物理口径随人走(466 netFleetBuild 按成员建副本)
}
const physOf = msg => ({ manual: !!msg.manual, esc: clampByte(msg.esc, 0, 3), tc: clampByte(msg.tc, 0, 3), abs: msg.abs !== false });
function broadcast(room, exceptId, msg) {
  for (const m of room.members.values()) if (m.sock && m.id !== exceptId) wsText(m.sock, msg);
}
function broadcastMembers(room) {
  broadcast(room, -1, { t: 'members', list: memberList(room), state: room.state });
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
function removeSeat(room,m) {
  if (rooms.get(room.code)!==room || room.members.get(m.id)!==m) return;
  clearTimeout(m.timer);
  room.members.delete(m.id);
  if (m.id === room.host) { // 房主即房间:广播解散并删房
    broadcast(room, -1, { t: 'closed' });
    for (const other of room.members.values()) {
      clearTimeout(other.timer);
      if (other.sock) other.sock.peer=null;
    }
    rooms.delete(room.code);
  } else {
    if (!room.members.size) rooms.delete(room.code);
    else broadcastMembers(room);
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
  m.timer=setTimeout(()=>{ if (!m.sock) removeSeat(room,m); },resumeMs);
  m.timer.unref();
  broadcastMembers(room);
}
function resumeSeat(sock,msg) {
  const room=rooms.get(msg.code), m=room?.members.get(msg.id);
  if (!m?.ticket || m.ticket!==msg.ticket || m.sock) {
    wsText(sock,{t:'resumeDenied',busy:!!m?.sock&&!!m?.ticket&&m.ticket===msg.ticket});
    return;
  }
  clearTimeout(m.timer);
  room.last=Date.now();
  m.sock=sock; sock.peer=m;
  wsText(sock,{t:'resumed',state:room.state,id:m.id,code:m.code,
    paused:room.paused===true,
    start:room.state==='racing'?room.start:undefined,
    finish:room.state==='lobby'?room.finish:undefined});
  broadcastMembers(room);
}

function onControl(sock, msg) {
  const t = msg?.t;
  const m = sock.peer;
  if (t === 'create') {
    if (!allow(sock.clientLimits.creates, 20, 60000) ||
        [...rooms.values()].filter(r => r.ownerIp === sock.remoteAddress && r.code !== m?.code).length >= 8) {
      wsText(sock, {t:'err', m:'建房过多，请稍后再试'});
      return;
    }
    if (m) leaveRoom(sock, true);
    if (rooms.size >= 64) { wsText(sock, { t: 'err', m: '房间太多,稍后再试' }); return; }
    const room = { ownerIp: sock.remoteAddress, code: genCode(), stage: String(msg.stage ?? ''), stageTag: String(msg.stageTag ?? '').slice(0, 16), host: 1, idSeq: 1, paintSeq: 1, state: 'lobby', last: Date.now(), members: new Map() }; // paintSeq 从 1 起:0 已发给房主
    const me = Object.assign({ id: 1, code: room.code, sock, name: cleanName(msg.name), car: cleanCar(msg.car), paint: 0 }, physOf(msg));
    room.members.set(1, me); sock.peer = me;
    rooms.set(room.code, room);
    wsText(sock, { t: 'created', ticket:grantSeat(me,msg), code: room.code, id: 1, paint: 0, stage: room.stage, stageTag: room.stageTag });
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
  if (room.state !== 'lobby') { wsText(sock, { t: 'err', m: '比赛已开始,等下一局' }); return; }
  if (room.members.size >= 8) { wsText(sock, { t: 'err', m: '房间已满(8 台)' }); return; }
  do { room.idSeq=room.idSeq%219+1; } while(room.members.has(room.idSeq));
  const id = room.idSeq;
  const me = Object.assign({ id, code: room.code, sock, name: cleanName(msg.name), car: cleanCar(msg.car), paint: room.paintSeq++ % 8 }, physOf(msg));
  room.members.set(id, me); sock.peer = me;
  wsText(sock, { t: 'joined', ticket:grantSeat(me,msg), code: room.code, id, paint: me.paint, stage: room.stage, stageTag: room.stageTag, hostId: room.host, host: room.members.get(room.host)?.name ?? '' });
  broadcastMembers(room);
}

function onBinary(sock, data) { // 客机输入 → 前缀 peerId 转发房主;房主快照 → 广播其余成员
  const m = sock.peer;
  if (!m) return;
  const room = rooms.get(m.code);
  if (!room || room.members.get(m.id) !== m) return;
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
const server = createServer(serve);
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
server.listen(port, '0.0.0.0', () => console.log(`relay ready on :${server.address().port} serving ${root}`));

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
