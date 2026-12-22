const {
  CAR_SHAPES, SETUP_FIELDS, SURFACE_DEFAULTS, UPGRADE_MAXES, assistLevel, clamp, crossesGate, damp,
  defaultSetup, defaultUpgrades, fmtDist, foldSearchChars, getLang, lerp, nameAliases, qInteg, qMul, qRot, qRotInv, qYawA, rbAttitude,
  resolveLang, setLang, smooth, stepDigitalDriving, t, tOr, trName, v3Add, v3Cross, v3Dot, v3Len, v3Norm, v3Scale, v3Sub,
  vehicleTipped, wrapA
}=RallyRuntime;
'use strict';
const T=window.THREE;
const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
if(window.NZ_ROAD_ROOMS){
  for(const name of ['roomV2','roadRoom'])if(!params.has(name))params.set(name,'1');
}
const DEBUG=params.has('debug');
let seed=2020;
function rnd(){seed|=0;seed=seed+0x6D2B79F5|0;let t=seed;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}
const fmt=t=>{t=Math.max(0,t);const m=Math.floor(t/60),s=Math.floor(t%60),ms=Math.floor(t%1*1000);return String(m).padStart(2,'0')+':'+String(s).padStart(2,'0')+'.'+String(ms).padStart(3,'0')};
const isTouch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
// Safari（macOS/iPadOS/iOS）：WebGL 纹理上传与 HalfFloat MSAA 走慢路径，影像画布与后处理据此降载
const isSafari=typeof navigator!=='undefined'&&/Safari/.test(navigator.userAgent||'')&&!/Chrome|Chromium|CriOS|Edg|OPR|Android/.test(navigator.userAgent||'');
// Keep desktop Safari and iPads on their existing profile. The URL override
// lets a phone compare the two paths without changing saved preferences.
const nzPhone=!!window.WELLINGTON_HD&&(params.has('phone')?
  params.get('phone')==='1':/iPhone/.test(navigator.userAgent||''));
document.body.classList.toggle('is-touch',isTouch);
document.body.classList.toggle('debug',DEBUG);
$('touch').classList.toggle('on',isTouch);
// 本地/线上双兼容：判定口径是「打开的站是不是线上站」——上线三站恒为 *.zai.site（tools/sites.md），
// 非线上域一律按本地处理：姊妹站互跳（530）与联机中继（466 NET_RELAY）把线上 origin 改写回
// 本地常驻端口（8138 base · 8139 japan · 8137 nz），改写沿用当前 hostname（localhost 或 127.0.0.1
// 打开就跳哪种）。线上域名下恒等返回：stage 与线上构建逐字节同构，改写纯运行时。
const SITE_LOCAL_PORTS={'jianlou-racing-0ylw.zai.site':8138,'japan-8peq.zai.site':8139,'nz-satellite-59uw.zai.site':8137};
const isLocalDev=(location.protocol||'').indexOf('http')===0&&!/(^|\.)zai\.site$/.test(location.hostname||''); // verify 沙箱的 location 只有 search——protocol/hostname 取值兜底
function localSiteUrl(u){
  if(!isLocalDev||!u)return u;
  try{const t=new URL(u);const port=SITE_LOCAL_PORTS[t.hostname];
    if(!port)return u;
    t.protocol=location.protocol;t.hostname=location.hostname;t.port=String(port);
    return t.href.replace(/\/+$/,''); // 纯 origin 形态 URL.href 带尾斜杠——466 要在 base 后拼 /ws，不能双斜杠
  }catch{return u}
}
