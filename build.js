#!/usr/bin/env node
// 默认构建新西兰全国卫星版。通过 --web 构建其他站点，--offline 仅供通用浏览器测试。
// node build.js --check 对照源码检查页面和每个数据包，不改动预览目录。
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), zlib = require('zlib');
const { browserRuntime, bundle } = require('./tools/bundle-runtime');
const revforgeAudio = require('./src/audio/revforge-banks.json');
const audioScript = 'const REVFORGE_AUDIO=' + JSON.stringify(revforgeAudio) + ';\n';
const WEB_AUDIO_PATH = 'data/engine-audio.js';
function webAudioAsset(limit) {
  const bytes = Buffer.byteLength(audioScript);
  if (bytes > limit) throw new Error(`${WEB_AUDIO_PATH} ${(bytes / 1048576).toFixed(1)}MB 超过单文件 25MB 打包限制`);
  new vm.Script(audioScript, {filename: WEB_AUDIO_PATH});
  const rev = require('node:crypto').createHash('sha256').update(audioScript).digest('hex').slice(0, 12);
  return {path: WEB_AUDIO_PATH, url: WEB_AUDIO_PATH + '?v=' + rev, script: audioScript, bytes};
}
const {vehicles: audioVehicles}=require('./src/js/simulation/vehicle-dynamics/vehicle-records.mjs');
for(const [id,vehicle] of Object.entries(audioVehicles))if(vehicle.engineLab&&!revforgeAudio.engines[revforgeAudio.vehicles[id]])throw Error('Missing Revforge engine for '+id);
const ROOT = __dirname, OUT = path.join(ROOT, '.map-cache', 'browser-smoke.html'), TEMPLATE = 'src/page.html';
const NZ_STAGE = path.join(ROOT, '.zcode-site', 'stage-wellington');

// [page.html 里的占位符, 这一块是什么, 源文件（顺序即拼接顺序）]
// src/js 按职责分目录。脚本块与块内加载顺序以此清单为准。
const BLOCKS = [
  ['@@three@@', 'Three.js 本地打包（引擎层，勿手改）', [
    'src/vendor/three.js']],
  ['@@data@@', '数据、设置与路线生成', [
    'src/js/application/010-base.js',
    'src/js/world/track/014-circuit-elevation.js',
    'src/js/world/track/015-laguna.js',
    'src/js/world/track/016-okayama.js',
    'src/js/world/track/017-fuji.js',
    'src/js/world/track/018-bathurst.js',
    'src/js/world/track/019-spa.js',
    'src/js/world/track/019-suzuka.js',
    'src/js/world/track/019-interlagos.js',
    'src/js/world/track/020-nordschleife.js',
    'src/js/world/track/020-goldenport.js',
    'src/js/world/track/020-circuit-venues.js',
    'src/data/japan-crossings.js',
    'src/data/japan.js',
    'src/data/nz.js',
    'src/data/nz-thumb-land.js',
    'src/data/nz-map-land.js',
    'src/data/nz-sh-refs.js',
    'src/data/nz-road-tags.js',
    'src/data/nz-road-widths.js',
    'src/data/nz-hill-profiles.js',
    'src/data/nz-portal-survey.js',
    'src/data/nz-huka.js',
    'src/data/nz-scenic-dem.js',
    'src/data/nz-landmark-dem.js',
    'src/data/nz-makara.js',
    // terrain 独立成文件：Mākara 扩展后单文件超 ZCode Sites 25MB 上限（网页版两段 <script> 顺序合并）
    'src/data/nz-makara-terrain.js',
    'src/data/nation-tracks.js',
    'src/js/world/track/020-stages.js',
    'src/js/world/track/020-default-stages.js',
    'src/js/application/030-state.js', 'src/js/infrastructure/storage/records.js',
    'src/js/world/track/040-route-circuit.js',
    'src/js/world/track/050-route-long.js',
    'src/js/world/terrain/052-landform.js',
    'src/js/world/terrain/054-profile-terrain.js',
    'src/js/world/056-shape-helpers.js',
    'src/js/world/road-network/058-openworld.js',
    'src/js/world/road-network/059-openworld-track.js',
    'src/js/world/road-network/060-roam-nav.js',
    'src/data/beijing.js',
    'src/data/beijing-districts.js',
    'src/data/beijing-ring-roads.js',
    'src/data/beijing-terrain.js',
    'src/data/wellington.js',
    'src/data/wellington-districts.js',
    'src/data/wellington-terrain.js',
    'src/js/world/062-beijing-landmarks.js',
    'src/js/world/062-wellington-landmarks.js',
    'src/js/world/062-nz-landmarks.js',
    'src/js/world/road-network/065-nz-highway.js',
    'src/js/world/road-network/061-junctions.js',
    'src/js/world/road-network/061-city.js',
    'src/js/world/road-network/061-beijing.js',
    'src/js/world/road-network/061-wellington.js',
    'src/js/infrastructure/asset-loader/nation-cache.js',
    'src/js/world/road-network/061-japan.js', 'src/js/infrastructure/asset-loader/nation-gzip.js',
    'src/js/world/track/020-nz-circuits.js']],
  ['@@world@@', '渲染、整张地图（环线）、接地、碰撞、景物', [
    'src/js/presentation/three-renderer/100-renderer.js',
    'src/js/world/track/110-track.js',
    'src/js/world/track/120-stage.js',
    'src/js/world/terrain/130-ground.js',
    'src/js/presentation/three-renderer/140-textures.js',
    'src/js/world/150-world.js',
    'src/js/world/151-circuit-venue.js',
    'src/js/world/152-circuit-buildings.js',
    'src/js/world/153-tsukuba.js',
    'src/js/world/154-tsukuba-course.js',
    'src/js/world/155-tsukuba-facilities.js',
    'src/js/world/162-scenery.js',
    'src/js/presentation/three-renderer/166-nav-ribbon.js', // 地面导航带（060 寻路的渲染端）
    'src/js/world/170-props-kit.js',
    'src/js/world/172-roadside.js',
    'src/js/world/174-place-props.js',
    'src/js/world/176-props-anim.js']],
  ['@@stream@@', '流式长地图（分块加载、地形瓦片、桥面与桥墩、沿路景物、管理器与远景）', [
    'src/js/world/streaming/200-stream-core.js',
    'src/js/world/streaming/210-stream-road-deck.js',
    'src/js/world/streaming/211-makara.js',
    'src/data/nz-path-works.js',
    'src/js/world/streaming/211-path-works.js',
    'src/js/world/streaming/212-stream-tile.js',
    'src/js/world/streaming/220-stream-vegetation.js',
    'src/js/world/streaming/222-stream-structures.js',
    'src/js/world/streaming/223-stream-crowd.js',
    'src/js/world/streaming/224-stream-roadside.js',
    'src/js/world/streaming/226-stream-chunk.js',
    'src/js/world/streaming/230-stream-manager.js',
    'src/js/world/streaming/232-stream-backdrop.js']],
  ['@@cars@@', '车辆（车型对象装配壳；车身网格与组装逻辑在 three-renderer/*.mjs，经 RallyRuntime 暴露）', [
    'src/js/presentation/three-renderer/320-car-object.js']],
  ['@@ai@@', 'AI：模式、赛车线、线几何、车辆能力标定、驾驶计划、跟踪控制、自动驾驶（点对点与环线同一套），以及比赛流程、粒子/输入/音频、车辆动力', [
    'src/js/application/driver/400-ai-mode.js',
    'src/js/application/race/415-school.js',   // 驾驶课程：脚本化场景 + 奖牌评定（GT 驾照式，亦是 AI 能力验证网）
    'src/js/world/track/420-long-surfaces.js',
    'src/js/presentation/hud/455-line-guide.js',
    'src/js/application/driver/460-ai-drive.js',
    'src/js/application/driver/461-traffic.js',
    'src/js/application/race/465-rivals.js', // 比赛模式：AI 对手车队（偏移走线/驾驶计划/比赛大脑/车车碰撞/名次）
    'src/js/application/driver/467-road.js',
    'src/js/application/driver/468-road-seats.js',
    'src/js/application/driver/469-road-handover.js',
    'src/js/infrastructure/network/466-netplay.js', // 联机房间赛：真人对手（房主权威模拟/快照插值/输入上行/大厅），复用 465 车队
    'src/js/presentation/three-renderer/470-particles.js',
    'src/js/application/input/472-input.js',
    'src/js/presentation/audio/473-engine-lab-audio.js',
    'src/js/presentation/audio/474-audio.js',
    'src/js/application/weather/476-weather.js',   // 动态天气：状态机、路面活参数、橡胶线/干燥线、环境视觉
    'src/data/nz-172.js',
    'src/js/presentation/three-renderer/322-cessna.js',
    'src/js/application/477-flight.js',            // 飞行模式：SK-172 从路面起降（天气大气层 airAt 驱动）
    'src/js/application/race/480-race.js',
    'src/js/application/race/481-nz-circuit-entry.js',
    'src/js/application/player-motion.js']],
  ['@@ui@@', '界面（相机、小地图、HUD、菜单、车辆选择与规格表、车库、调校、按键与面板）', [
    'src/js/presentation/camera/500-camera.js',
    'src/js/presentation/hud/510-minimap.js',
    'src/js/presentation/hud/511-bigmap.js', // Forza 式可打开大地图：缩放平移、地标、点选导航（Tab 或点小地图打开）
    'src/js/presentation/hud/520-hud.js',
    'src/js/presentation/hud/530-menus.js',
    'src/js/presentation/hud/531-map-files.js',
    'src/js/presentation/hud/530-home-url.js',
    'src/js/presentation/hud/532-nz-picker.js', // 出发地选择器（原 NZ 专用，全部口味共用；HD 经 HD_INSERT 的兄弟模块仍随后拼接）
    'src/js/presentation/hud/531-room.js',
    'src/js/presentation/hud/539-menu-controls.js',
    'src/js/presentation/hud/540-car-ui.js',
    'src/js/presentation/hud/541-wheel-garage.js',
    'src/js/presentation/hud/542-car-garage.js', // 车库：3D 画像卡片 + 车辆详情（参数 / 调校就地编辑任意车）
    'src/js/presentation/hud/543-garage-share.js',
    'src/js/presentation/hud/545-garage.js',    // Garage 调校：setup 持久化/应用、调校浮层与赛中 MFD
    'src/js/presentation/hud/550-ui.js', 'src/js/presentation/hud/551-controls.js',
    'src/js/presentation/hud/552-controller.js']],
  ['@@boot@@', '启动与主循环', [
    'src/js/application/900-boot.js']],
];
const FILES = BLOCKS.flatMap(([, , list]) => list);
const HAZARD = '([`+-/'; // 上一条语句以 } 结尾时，以这些字符开头的下一条语句会被接上去

// 覆盖写；内容不变就跳过——预览热重建（tools/preview.mjs）改一行源码时，
// 免掉把 1.1GB 全国包原样重写一遍的落盘开销
function writeIfChanged(file, data) {
  const buf = Buffer.isBuffer(data) ? data : Buffer.from(data);
  if (fs.existsSync(file) && fs.readFileSync(file).equals(buf)) return;
  fs.writeFileSync(file, buf);
}

// 读源文件；结尾缺换行就补一个（文件之间、文件与 </script> 之间靠换行分隔）
function readOne(file) {
  const text = fs.readFileSync(path.join(ROOT, file), 'utf8');
  return { file, text: text.endsWith('\n') ? text : text + '\n' };
}
function cityBytes(file) {
  const ext=file.includes('-terrain')?'.bin':'.gz';
  return fs.readFileSync(path.join(ROOT,file.slice(0,-3)+ext));
}
function offlineSource(file){
  const source=readOne(file);
  if(file==='src/data/nz-portal-survey.js'){
    const grids=zlib.gunzipSync(fs.readFileSync(path.join(ROOT,'src/data/nz-portal-grids.gz')));
    source.text+='\nNZ_PORTAL_SURVEY.grids='+grids+';\n';
  }
  source.text=source.text.replace(/(_MAP_GZIP|_ELEVATION(?:_FINE)?_DATA)=null;/,
    (_,key)=>key+'='+JSON.stringify(cityBytes(file).toString('base64'))+';');
  return source;
}
function readSources(reader=readOne) {
  return BLOCKS.map(([ph, desc, list]) => ({ ph, desc, files: list.map(reader) }));
}

// 最后一位有效字符（跳过结尾的空白和注释）
function lastCodeChar(text) {
  let s = text;
  for (;;) {
    s = s.replace(/\s+$/, '');
    const nl = s.lastIndexOf('\n'), line = nl < 0 ? s : s.slice(nl + 1);
    if (line.trim().startsWith('//')) { s = nl < 0 ? '' : s.slice(0, nl); continue; }
    if (s.endsWith('*/')) { const i = s.lastIndexOf('/*'); if (i < 0) return ''; s = s.slice(0, i); continue; }
    return s.slice(-1);
  }
}

// 第一位有效字符（跳过开头的空白和注释）
function firstCodeChar(text) {
  let i = 0;
  while (i < text.length) {
    if (/\s/.test(text[i])) { i++; continue; }
    if (text.startsWith('//', i)) { i = text.indexOf('\n', i + 2); if (i < 0) return ''; i++; continue; }
    if (text.startsWith('/*', i)) { i = text.indexOf('*/', i + 2); if (i < 0) return ''; i += 2; continue; }
    return text[i];
  }
  return '';
}

// 解析错误的位置：V8 给的堆栈第一行是 “文件名:行号”
const errorLine = e => +String(e.stack).split('\n')[0].split(':').pop();

function checkSources(blocks) {
  const bad = [];
  const {CAR_ORDER} = require('./src/js/application/settings.mjs');
  const {CAR_SHAPES} = require('./src/js/simulation/vehicle-dynamics/body-shapes.mjs');
  const {CAR_PROTO, CAR_SPECS} = require('./src/js/simulation/vehicle-dynamics/310-car-specs.mjs').createPowertrain({});
  const {trafficValues} = require('./src/js/world/road-network/traffic.mjs');
  const garage = new Set(CAR_ORDER);
  if (garage.size !== CAR_ORDER.length) bad.push('车库车型重复登记');
  for (const id of new Set([...garage, ...Object.keys(CAR_SPECS), ...Object.keys(CAR_PROTO),
      ...Object.keys(CAR_SHAPES), ...Object.keys(trafficValues)])) {
    if (!garage.has(id) || CAR_SPECS[id]?.id !== id || !CAR_SHAPES[id]?.body?.length || !CAR_PROTO[id]?.trim())
      bad.push(`车型 ${id} 缺少车库登记、规格、车身或原型`);
    if (CAR_SPECS[id]?.bicycle) {
      if (id in trafficValues) bad.push(`自行车 ${id} 不能混入机动车流`);
      continue;
    }
    if (!Number.isFinite(trafficValues[id]) || trafficValues[id] <= 0) bad.push(`车型 ${id} 车流权重无效`);
  }
  for (const b of blocks) {
    let prevTail = '', prevFile = ''; // 上一个有代码的文件的结尾（中间夹着纯注释文件时沿用）
    for (const f of b.files) {
      if (/\bparkedCarGeometry\b/.test(f.text)) bad.push(`${f.file} 仍在使用无原型的停车模型`);
      try { new vm.Script(f.text, { filename: f.file }); }
      catch (e) { bad.push(`${f.file} 无法单独解析（多半是从语句中间断开，或有语法错误）：${e.message}，第 ${errorLine(e)} 行`); }
      const tail = lastCodeChar(f.text);
      if (!tail) continue;
      const head = firstCodeChar(f.text);
      if (prevTail === '}' && HAZARD.includes(head)) bad.push(`${prevFile} 以 } 结尾，而 ${f.file} 以“${head}”开头：拼接后两条语句会被接成一条`);
      prevTail = tail; prevFile = f.file;
      if (tail !== ';' && tail !== '}') bad.push(`${f.file} 的最后一位有效字符是“${tail}”而不是 ; 或 }：和下一个文件拼接时可能被接成同一条语句`);
    }
  }
  return bad;
}

function checkBlocks(blocks, html) {
  const bad = [], re = /<script\b([^>]*)>([\s\S]*?)<\/script>/g, bodies = [];
  let m;
  while ((m = re.exec(html))) {
    if (m[1].trim()==='id="map-files-start"') {
      new vm.Script(m[2],{filename:'src/ui/map-files-start.js'});
    } else if (!/\bsrc\s*=/.test(m[1])) bodies.push(m[2]);
  }
  if (bodies.length !== blocks.length) return [`page.html 里有 ${bodies.length} 个 <script> 块，BLOCKS 登记了 ${blocks.length} 个`];
  bodies.forEach((body, n) => {
    try { new vm.Script(body, { filename: `page.html 第 ${n + 1} 个 <script> 块` }); }
    catch (e) {
      // 块内第 1 行是 <script> 后的换行，第 2 行起才是源文件；把块内行号换算回源文件
      const line = errorLine(e);
      let at = `page.html 第 ${n + 1} 个 <script> 块第 ${line} 行`, rest = line - 2;
      for (const f of blocks[n].files) {
        const count = f.text.split('\n').length - 1;
        if (rest < count) { at = `${f.file}:${rest + 1}`; break; }
        rest -= count;
      }
      bad.push(`拼好后第 ${n + 1} 个 <script> 块解析失败（单个文件都能解析，问题出在文件之间，或是只有严格模式才报的错）：${e.message}，${at}`);
    }
  });
  return bad;
}

// 只取影响构建的源码提交。
function buildTagJson() {
  try {
    // 部署构建（--web）跑在 git archive 快照里没有 .git：stage 组装方把仓库 HEAD 的 hash/提交时间
    // 经环境变量传进来（build-site-stage.js），保证线上页面也能显示构建标签
    const envHash = process.env.BUILD_REV, envTime = +process.env.BUILD_TIME;
    if (envHash && envTime > 0) return JSON.stringify({ hash: envHash, time: envTime * 1000 });
    const out = require('child_process').execSync('git log -1 --format=%h%x20%ct -- src build.js tools/bundle-runtime.js package-lock.json', { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    const [hash, ct] = out.split(' ');
    return hash ? JSON.stringify({ hash, time: +ct * 1000 }) : 'null';
  } catch { return 'null'; }
}

// 页面由所有构建共用。站点标记仅用于独占功能，不做嵌套。
function pageShell({nz=false}={}) {
  // Only feature-specific fragments vary. Do this before inserting scripts and data.
  let html = fs.readFileSync(path.join(ROOT, TEMPLATE), 'utf8').replace(
    /\{\{#(nz|base)\}\}([\s\S]*?)\{\{\/\1\}\}/g, (_, site, body) => (site === 'nz') === nz ? body : '');
  if (/\{\{[#\/]/.test(html)) throw new Error('页面功能区块标记不匹配');
  for (const [token, file] of [
    ['@@hud-layout-css@@', 'hud-layout.css'],
    ['@@menu-css@@', 'menu.css'],
    ['@@pause-css@@', 'pause-map.css'], ['@@pause-html@@', 'pause-map.html'],
    ['@@controls-css@@', 'controls.css'], ['@@controls-html@@', 'controls.html'],
    ['@@car-filters-css@@', 'car-filters.css'], ['@@garage-share-css@@', 'garage-share.css'],
    ['@@map-files-css@@','map-files.css'], ['@@map-files-html@@','map-files.html'],
    ['@@nz-picker-css@@', 'nz-picker.css'], // 出发地选择器全站共用（全部站点口味都走 picker 主菜单）
    ...(nz?[
      ['@@nz-terrain-css@@','nz-terrain.css'],['@@nz-terrain-html@@','nz-terrain.html'],
      ['@@nz-g-meter-html@@','nz-g-meter.html'],['@@nz-ferry-html@@','nz-ferry.html'],
      ['@@nz-photo-css@@','nz-photo.css'],
      ['@@nz-photo-html@@','nz-photo.html'],['@@nz-ferry-css@@','nz-ferry.css'],
      ['@@nz-instruments-css@@','nz-instruments.css'],
    ]:[]),
  ]) {
    if (html.split(token).length !== 2) throw new Error(TEMPLATE + ' 需要一个 ' + token);
    html = html.replace(token, () => fs.readFileSync(path.join(ROOT, 'src/ui', file), 'utf8'));
  }
  for (const id of ['bigmap','pause-screen','bigmap-cv','bigmap-coord','bigmap-status']) {
    if (html.split('id="' + id + '"').length !== 2) throw new Error(TEMPLATE + ' 需要唯一的 #' + id);
  }
  return html;
}
function assemble(blocks, injects = {}) {
  let html = pageShell(injects).replace('@@trail-script@@', injects.trailSrc
    ? '<script src="' + injects.trailSrc + '"></script>'
      + (injects.terrainSrc ? '<script src="' + injects.terrainSrc + '"></script>' : '') : '').replace('@@audio-script@@', injects.audioSrc
    ? '<script src="' + injects.audioSrc + '"></script>'
    : '');
  html=html.replace('@@map-files-start@@',()=>injects.data?.includes('window.LOCAL_MAP_INDEX=')?
    '<script id="map-files-start">'+fs.readFileSync(path.join(ROOT,'src/ui/map-files-start.js'),'utf8')+'</script>':'');
  const mapSource = blocks.flatMap(b => b.files).find(f => f.file.endsWith('/511-bigmap.js'));
  if (!mapSource || !/function\s+buildBigMap\s*\(/.test(mapSource.text)) throw new Error('缺少地图入口 buildBigMap');
  for (const b of blocks) {
    // 离线单文件仍内嵌音色库；网页版在 AI 脚本之前同步加载独立资源。
    let inject = '';
    if (b.ph === '@@boot@@') inject = 'window.BUILD=' + buildTagJson() + ';\n';
    if (b.ph === '@@ai@@' && !injects.audioSrc) inject = audioScript;
    if (b.ph === '@@data@@') inject = browserRuntime();
    if (b.ph === '@@data@@' && injects.data) inject = injects.data + inject; // 城市包映射先于数据常量与 061 注册
    const parts = html.split(b.ph);
    if (parts.length !== 2) throw new Error(`src/page.html 里占位符 ${b.ph} 应恰好出现一次，实际 ${parts.length - 1} 次`);
    html = parts[0] + inject + b.files.map(f => f.text).join('') + parts[1];
  }
  const left = html.match(/@@[\w-]*@@/);
  if (left) throw new Error(`src/page.html 里有没登记的占位符 ${left[0]}`);
  return html;
}

function check(blocks, html) {
  const bad = [...checkSources(blocks), ...checkBlocks(blocks, html)];
  if (bad.length) throw new Error(bad.join('\n'));
}

function build() {
  const blocks = readSources(offlineSource), html = assemble(blocks);
  check(blocks, html);
  return html;
}

// —— 惠灵顿卫星版·网页构建（node build.js --wellington-hd-web <outDir>）——
// 新西兰站（唯一形态）：同一引擎，剔除北京/日本数据，加入 12m 细 DEM、063 在线影像模块与
// window.WELLINGTON_HD 注入（boot 直落惠灵顿、影像署名常显）。单文件离线烘焙通道已退役
// （2026-12-11，内容被新西兰站完全包含；产物与烘焙层表可从 git 历史取回，
// tools/import-wellington-imagery.py 留作未来重烘离线版的备用管线）。
// 主站构建行为不受影响：钩子走 window.IMAGERY 门面（主站无 063/影像数据时全部缺席=no-op）。
const HD_EXCLUDE = new Set([
  'src/js/world/153-tsukuba.js', 'src/js/world/154-tsukuba-course.js', 'src/js/world/155-tsukuba-facilities.js',
  'src/data/beijing.js', 'src/data/beijing-terrain.js', 'src/data/beijing-districts.js',
  'src/data/beijing-ring-roads.js', 'src/js/world/062-beijing-landmarks.js', 'src/js/world/road-network/061-beijing.js',
  'src/data/japan-crossings.js',
  'src/data/japan.js', // HD 不带日本索引（JAPAN_INDEX 守卫下安全缺席；nz 分站同样只有新西兰）
]);
const HD_INSERT = {
  'src/js/presentation/hud/520-hud.js': ['src/js/presentation/hud/521-nz-instruments.js'],
  'src/js/world/062-nz-landmarks.js': ['src/js/world/062-nz-ferry.js','src/js/world/062-nzpp.js'],
  'src/js/presentation/three-renderer/100-renderer.js': [
    'src/js/presentation/three-renderer/101-photo-lens.js','src/js/presentation/three-renderer/102-ferry-film.js',
  ],
  'src/js/presentation/hud/530-menus.js': [
    'src/js/presentation/hud/531-terrain.js',
    'src/js/presentation/hud/533-nz-photo.js','src/js/presentation/hud/534-nz-ferry.js',
  ],
  'src/data/wellington-terrain.js': ['src/data/wellington-terrain-fine.js'],
  'src/js/world/road-network/061-wellington.js': ['src/js/world/063-imagery.js', 'src/js/world/064-corridor.js'],
};
function hdSources() {
  return readSources().map(({ ph, desc, files }) => {
    const list = [];
    for (const f of files) {
      if (HD_EXCLUDE.has(f.file)) continue;
      list.push(f);
      for (const add of HD_INSERT[f.file] || []) list.push(readOne(add));
    }
    return { ph, desc, files: list };
  });
}
const HD_WEB_LIMIT = 25 * 1024 * 1024;
// 新西兰站：惠灵顿 HD 融合新西兰全国（nz.js 索引已在 HD 源里，补发 nz 全国包）；影像走在线瓦片
// （WELLINGTON_IMAGERY_LIVE 注入 Esri World Imagery 模板 URL，惠灵顿城区即 LINZ 正射底图，站点零影像字节）。
function buildWellingtonHdWeb(outDir, onlyCheck = false, { includeTerrainCache = true, compactTerrain = false, compactRoutes = false, residentRooms = false, tripRevision = '' } = {}) {
  // Keep the preview directory and any server files in place. Publish the
  // entry point last, once every asset it references is ready.
  function emit(name, content) {
    const file = path.join(outDir, name);
    const data = Buffer.isBuffer(content) ? content : Buffer.from(content);
    if (fs.existsSync(file) && fs.readFileSync(file).equals(data)) return;
    if (onlyCheck) throw new Error(name + ' 与源码不同步，请运行 npm run build');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, data);
  }
  // Share blocks with maps/ on APFS. The preview and source remain
  // independent on writes. Publish each verified clone atomically.
  function emitTerrain(name,src,bytes) {
    if(onlyCheck)return emit(name,bytes);
    const file=path.join(outDir,name);
    const same=fs.existsSync(file)&&fs.readFileSync(file).equals(bytes);
    if(same&&!compactTerrain)return;
    fs.mkdirSync(path.dirname(file),{recursive:true});
    const tmp=file+'.'+process.pid+'.tmp';
    try{
      try{fs.copyFileSync(src,tmp,fs.constants.COPYFILE_FICLONE_FORCE)}
      catch(e){
        if(!['ENOTSUP','EOPNOTSUPP','ENOSYS','EXDEV','EINVAL'].includes(e.code))throw e;
        if(same)return;
        fs.writeFileSync(tmp,bytes);
      }
      if(!fs.readFileSync(tmp).equals(bytes))throw Error('Terrain changed while copying '+name);
      fs.renameSync(tmp,file);
    }finally{fs.rmSync(tmp,{force:true})}
  }
  const version = bytes => require('crypto').createHash('sha256').update(bytes).digest('hex').slice(0, 12);
  const blocks = hdSources();
  // Load the Wellington trail survey before stage registration. Keep the
  // single-file offline build self-contained and the HD page under 25 MiB.
  const dataBlock=blocks.find(b=>b.ph==='@@data@@');
  const trailFile=dataBlock.files.find(f=>f.file==='src/data/nz-makara.js');
  const terrainFile=dataBlock.files.find(f=>f.file==='src/data/nz-makara-terrain.js');
  const {packMakaraTerrain,packCityTerrain,packPortalGrids}=require('./tools/nz-terrain-pack.mjs');
  terrainFile.text=packMakaraTerrain(terrainFile.text);
  const trailPath='data/nz-makara.js',trailBytes=Buffer.byteLength(trailFile.text);
  const terrainPath='data/nz-makara-terrain.js',terrainBytes=Buffer.byteLength(terrainFile.text);
  if(trailBytes>HD_WEB_LIMIT||terrainBytes>HD_WEB_LIMIT)throw Error('Wellington trail data exceeds the web asset limit');
  new vm.Script(trailFile.text,{filename:trailPath});
  new vm.Script(terrainFile.text,{filename:terrainPath});
  const trailSrc=trailPath+'?v='+require('node:crypto').createHash('sha256').update(trailFile.text).digest('hex').slice(0,12);
  const terrainSrc=terrainPath+'?v='+require('node:crypto').createHash('sha256').update(terrainFile.text).digest('hex').slice(0,12);
  dataBlock.files=dataBlock.files.filter(f=>f!==trailFile&&f!==terrainFile);
  const packs = {};
  // 生成页面前登记全国包清单。
  const catalog=require('./tools/local-map-catalog.mjs').mapCatalog();
  const nzCopied = [];
  for (const file of fs.readdirSync(path.join(ROOT, 'maps'))) {
    if (!/^nz-[\w-]+\.gz$/.test(file)) continue;
    const size = fs.statSync(path.join(ROOT, 'maps', file)).size;
    if (size > HD_WEB_LIMIT) throw new Error(`data/${file} ${(size / 1048576).toFixed(1)}MB 超过单文件 25MB 打包限制`);
    const src = path.join(ROOT, 'maps', file);
    const bytes=fs.readFileSync(src);
    catalog.add('data/'+file,bytes);
    packs[file.replace(/\.gz$/, '')] = 'data/' + file + '?v=' + version(bytes);
    nzCopied.push([src, size]);
  }
  const regions = require('./tools/nz-regions.json').prefectures;
  const missing = ['trunk', 'dem-900', ...regions.map(r => r.id)].filter(id => !packs['nz-' + id]);
  if (missing.length) throw new Error('缺少新西兰地图包 ' + missing.join(', ') + '。请先运行 tools/nz-build-all.sh。');
  if (!require('./tools/nz-survey-inputs.mjs').surveyCurrent())
    throw new Error('全国路网或地形测量输入已变更。请运行 node tools/nz-tunnel-survey.mjs 后重新构建。');
  const survey = blocks.flatMap(b => b.files).find(f => f.file === 'src/data/nz-portal-survey.js');
  const { grids, ...controls } = new Function(survey.text + '\nreturn NZ_PORTAL_SURVEY;')();
  survey.webPath = 'data/nz-tunnel-ground.gz';
  const windows=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(ROOT,'src/data/nz-portal-grids.gz'))));
  survey.webGz=zlib.gzipSync(JSON.stringify(packPortalGrids(windows,controls)),{level:9});
  const groundUrl = survey.webPath + '?v=' + version(survey.webGz);
  survey.text = 'const NZ_PORTAL_SURVEY=' + JSON.stringify({...controls, grids:[], groundUrl}) + ';\n';
  if (!packs['nz-streets']) throw new Error('缺少全国街道设施包，请先运行 nz-map streets 或 tools/nz-build-all.sh。');
  const streets = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(ROOT, 'maps/nz-streets.gz'))));
  const receipt=path.join(ROOT,'maps/nz-source.json');
  if(fs.existsSync(receipt)){
    const base=JSON.parse(fs.readFileSync(receipt));
    const rail=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(ROOT,'maps/nz-rail.gz'))));
    if(!base.osm?.sha256||[streets,rail].some(layer=>layer.osmSha256!==base.osm.sha256))
      throw new Error('全国路网、街道设施和轨道来源不一致，请运行 tools/nz-build-all.sh。');
    for(const [name,hash] of Object.entries(base.files)){
      if(!/^maps\/nz-[\w-]+\.gz$/.test(name))continue;
      if(!packs[path.basename(name,'.gz')]?.endsWith('?v='+hash.slice(0,12)))
        throw new Error(name+' 与当前全国路网来源不一致，请运行 tools/nz-build-all.sh。');
    }
  }
  const rules = streets.traffic;
  if (rules?.format !== 'NZTR1' || !Array.isArray(rules.limits) ||
      rules.limits.filter(([,f,b]) => f>0 || b>0).length !== streets.stats?.speedWays ||
      !Array.isArray(rules.lanes) || rules.lanes.length !== streets.stats?.laneDirections ||
      rules.turns?.length !== streets.stats?.turnRules ||
      rules.chains?.length !== streets.stats?.viaWayRules ||
      rules.stops?.length !== streets.stats?.stopApproaches + streets.stats?.giveWayApproaches)
    throw new Error('新西兰交通规则包缺失或数量不符，请运行 nz-map streets 再构建。');
  if (streets.format !== 'NZST1' || streets.lamps?.length !== streets.stats?.streetLamps ||
      (streets.signs?.length ?? 0) !== (streets.stats?.roadSigns ?? 0) ||
      streets.signals?.length !== streets.stats.trafficSignals + streets.stats.signalCrossings - streets.stats.sharedNodes)
    throw new Error('街道设施包格式或数量不符，请运行 nz-map streets 再构建。');
  for (const b of blocks) for (const f of b.files) {
    if (f.file === 'src/data/wellington.js') {
      const gz = cityBytes(f.file);
      if (!gz.length || gz.length > HD_WEB_LIMIT) throw new Error(`wellington-map.gz ${(gz.length / 1048576).toFixed(1)}MB 不合规`);
      // IndexedDB keys must change even for equal-length map revisions.
      packs.wellington = 'data/wellington-map.gz?v=' + version(gz);
      f.webGz = gz; f.webPath = 'data/wellington-map.gz';
    } else if (f.file === 'src/data/wellington-terrain.js' || f.file === 'src/data/wellington-terrain-fine.js') {
      const fine = f.file.includes('fine');
      const grid=JSON.parse(f.text.split('_GRID=')[1].split(';')[0]);
      const gz=zlib.gzipSync(JSON.stringify(packCityTerrain(grid,cityBytes(f.file))),{level:9});
      const name = fine ? 'data/wellington-terrain-fine.gz' : 'data/wellington-terrain.gz';
      if (gz.length > HD_WEB_LIMIT) throw new Error(`${name} ${(gz.length / 1048576).toFixed(1)}MB 超过 25MB`);
      packs[fine ? 'wellingtonTerrainFine' : 'wellingtonTerrain'] = name + '?v=' + version(gz);
      f.webGz = gz; f.webPath = name;
      f.text = `// 网页版外置：${fine ? '12m 细网格' : '30m 地形'}载荷见 ${name}，prepare 走 ${fine ? 'elevFineUrl' : 'terrainUrl'} fetch 回填\nconst WELLINGTON_ELEVATION${fine ? '_FINE' : ''}_GRID=null;\nconst WELLINGTON_ELEVATION${fine ? '_FINE' : ''}_DATA=null;\n`;
    }
  }
  const collect = 'window.__errs=[];window.addEventListener("error",function(e){window.__errs.push(String((e.error&&e.error.stack)||e.message).slice(0,600))});window.addEventListener("unhandledrejection",function(e){window.__errs.push("rej: "+String((e.reason&&e.reason.stack)||e.reason).slice(0,600))});\n';
  // 走廊瓦片（12m LiDAR 微地形，tools/corridor/bake-corridor.py 产出）：外置 data/corr/tiles/，
  // 064-corridor 按车窗流式 fetch + LRU；清单注入 window.CORRIDOR_PACKS（无烘焙产物则缺席=no-op）
  const corrDir = path.join(ROOT, 'maps', 'nz-corr');
  const corrTiles = {};
  if (includeTerrainCache && fs.existsSync(path.join(corrDir, 'manifest.json'))) {
    const man = JSON.parse(fs.readFileSync(path.join(corrDir, 'manifest.json'), 'utf8'));
    for (const [k, t] of Object.entries(man.tiles)) corrTiles[k] = { x0: t.x0, z0: t.z0, nx: t.nx, nz: t.nz, url: 'corr/' + t.url };
  }
  // rev = manifest 字节数：瓦片重烘焙 → 064-corridor 的 IndexedDB 缓存键整体换代
  for(const {url} of Object.values(corrTiles))
    catalog.add('data/'+url,fs.readFileSync(path.join(corrDir,url.slice(5))));
  const corrInject = Object.keys(corrTiles).length
    ? 'window.CORRIDOR_PACKS=' + JSON.stringify({ base: 'data/', tile: 4000, limit: 48, reach: 6000,
        rev: fs.statSync(path.join(corrDir, 'manifest.json')).size, tiles: corrTiles }) + ';\n'
    : '';
  // Local DEM blocks are optional. The same index addresses LINZ COG
  // ranges for any road not already in the offline cache.
  const demDir=path.join(ROOT,'maps/nz-dem8'),demLocal={};
  const demIndex=JSON.parse(fs.readFileSync(path.join(ROOT,'src/data/nz-dem-index.json'),'utf8'));
  const {demRevision}=require('./src/js/world/terrain/nz-dem-grid.mjs');
  for(const file of includeTerrainCache&&fs.existsSync(demDir)?fs.readdirSync(demDir):[]){
    if(!/^[A-Z]{2}\d{2}-\d{1,2}\.gz$/.test(file))continue;
    const key=file.slice(0,-3),src=path.join(demDir,file),sheet=demIndex[key.slice(0,4)];
    const tile=Number(key.slice(5));
    if(!sheet?.tiles[tile]||!fs.existsSync(src+'.rev')||fs.readFileSync(src+'.rev','utf8')!==demRevision(tile,sheet))continue;
    const bytes=fs.readFileSync(src);
    catalog.add('data/dem8/'+file,bytes);
    demLocal[key]='data/dem8/'+file+'?v='+version(bytes);
    emitTerrain('data/dem8/'+file,src,bytes);
  }
  catalog.addOverview(demDir,demIndex);
  const demGz=zlib.gzipSync(JSON.stringify(demIndex));
  catalog.add('data/nz-dem8-index.gz',demGz);
  const demWorker=bundle('src/js/infrastructure/nz-dem-worker.mjs');
  const heightWorker=bundle('src/js/infrastructure/nz-height-worker.mjs');
  emit('data/nz-dem8-index.gz',demGz);
  emit('data/nz-dem8-worker.js',demWorker);
  const demConfig={index:'data/nz-dem8-index.gz?v='+version(demGz),
    worker:'data/nz-dem8-worker.js?v='+version(demWorker),local:demLocal};
  const {routeTiles}=require('./tools/nz-route-tiles.mjs');
  const navTiles={},navCopied=[],navIndex={},catalogFiles=[];
  for(const {id} of regions){
    const source=fs.readFileSync(path.join(ROOT,'maps','nz-'+id+'.gz'));
    navTiles[id]=routeTiles(source,(i,bytes,indexed)=>{
      const name='data/nav/'+id+'-'+i+'.gz';
      if(bytes.length>HD_WEB_LIMIT)throw new Error(name+' exceeds the road tile limit');
      catalog.add(name,bytes);
      if(!indexed){
        emit(name,bytes);
        navCopied.push([name,bytes.length]);
      }
      return name+'?v='+version(bytes);
    },compactRoutes?index=>{navIndex[id]=index}:null);
  }
  if(compactRoutes){
    const index=Buffer.from(JSON.stringify(navIndex));
    emit('nav-index.json',index);
    navCopied.push(['nav-index.json',index.length]);
  }
  const {readManifest}=require('./tools/nz-road-profile-files.mjs');
  const profiles=readManifest(),profileFiles=[];
  const profileTiles=profiles?require('./tools/nz-road-profiles.mjs').publishProfiles(profiles,(name,data,source)=>{
    if(data.length>HD_WEB_LIMIT)throw Error(name+' exceeds the road profile limit');
    if(source)emitTerrain(name,source,data);
    else emit(name,data);
    catalog.add(name,data);
    profileFiles.push([name,data.length]);
  }).tiles:[];
  for(const f of blocks.flatMap(b=>b.files))if(f.webGz)catalog.add(f.webPath,f.webGz);
  const inject = collect
    + catalog.emit((name,data)=>{emit(name,data);catalogFiles.push([name,data.length])})
    + 'window.NZ_PROFILE_TILES=' + JSON.stringify(profileTiles) + ';\n'
    + 'window.NZ_ROUTE_TILES=' + JSON.stringify(navTiles) + ';\n'
    + 'window.WORLD_SITES=' + JSON.stringify(WORLD_SITES.nz) + ';\n' // 姊妹站互跳
    + (residentRooms ? 'window.NZ_ROAD_ROOMS=true;\n' : 'window.NET_RELAY=' + JSON.stringify(NET_RELAY_MAIN) + ';\n')
    + (tripRevision ? 'window.NZ_TRIPS=' + JSON.stringify('/trips/'+tripRevision) + ';\n' : '')
    + 'window.CITY_WEB_PACKS=' + JSON.stringify(packs) + ';\n'
    + corrInject
    + 'window.NZ_HEIGHT_WORKER=' + JSON.stringify(heightWorker).replace(/</g,'\\u003c') + ';\n'
    + 'window.NZ_DEM8=' + JSON.stringify(demConfig) + ';\n'
    + 'window.WELLINGTON_IMAGERY_LIVE=' + JSON.stringify(IMAGERY_LIVE_NZ) + ';\n'
    + 'window.WELLINGTON_HD=true;\n';
  const audio = webAudioAsset(HD_WEB_LIMIT);
  const html = assemble(blocks, { data: inject, nz: true, trailSrc, terrainSrc, audioSrc: audio.url });
  check(blocks, html);
  if (Buffer.byteLength(html) > HD_WEB_LIMIT) throw new Error(`HD 网页版页面本体 ${(Buffer.byteLength(html) / 1048576).toFixed(1)}MB 超过 25MB`);
  for (const b of blocks) for (const f of b.files) {
    if (f.webGz) emit(f.webPath, f.webGz);
    if (f.webParts) for (const p of f.webParts) emit(p.name, p.gz);
  }
  for (const [src] of nzCopied) emit('data/' + path.basename(src), fs.readFileSync(src));
  const corrCopied = [];
  for (const t of Object.values(corrTiles)) {
    const bytes = fs.readFileSync(path.join(corrDir, t.url.replace(/^corr\//, '')));
    emitTerrain('data/'+t.url,path.join(corrDir,t.url.replace(/^corr\//, '')),bytes);
    corrCopied.push(['data/' + t.url, bytes.length]);
  }
  emit(trailPath,trailFile.text);
  emit(terrainPath,terrainFile.text);
  emit(audio.path, audio.script);
  emit('index.html', html);
  const all = [
    [audio.path, audio.bytes], [trailPath,trailBytes], [terrainPath,terrainBytes],
    ...blocks.flatMap(b => b.files).flatMap(f => [...(f.webGz ? [[f.webPath, f.webGz.length]] : []), ...(f.webParts || []).map(p => [p.name, p.gz.length])]),
    ...nzCopied.map(([src, size]) => [`data/${path.basename(src)}`, size]),
    ...navCopied,
    ...catalogFiles,
    ...profileFiles,
    ...corrCopied,
  ];
  const total = all.reduce((n, [, z]) => n + z, 0);
  return `${outDir}\n  页面 ${(Buffer.byteLength(html) / 1048576).toFixed(1)}MB + ${all.length} 个数据包 ${(total / 1048576).toFixed(1)}MB：\n  ${all.map(([n, z]) => `${n} ${(z / 1048576).toFixed(1)}MB`).join(' · ')}`;
}

// —— 网页版构建（node build.js --web <outDir>）——
// ZCode Sites 单文件 ≤25MB，而城市地图包内嵌后单文件装不下。把 src/data/{beijing,wellington}.js
// 里的 <CITY>_MAP_GZIP base64 载荷外置成裸 .gz（base64 解码 ≈×3/4：东京 29.9→22.4MB，全部 ≤25MB），
// 数据块头注入 window.CITY_WEB_PACKS 映射，061-city prepare 的 mapUrl 分支 fetch + DecompressionStream
// 流式解压——与文档「域包 fetch 裸 .gz」同一方向。其余一切（代码、地形、区划、单文件版）不动。
const WEB_PACKS = { beijing: 'data/beijing-map.gz', wellington: 'data/wellington-map.gz' };
const WEB_LIMIT = 25 * 1024 * 1024;
// 全国分县包（jp-*/nz-* 直拷）单文件上限：本地全量构建（STAGE_FILE_LIMIT_MB→NATION_PACK_LIMIT_MB）可放宽
// ——全要素県包（北海道 23MB、東京/大阪更密）会超 25MB；公开站构建不设环境变量，维持 25MB 纪律
const NATION_PACK_LIMIT = Math.floor(Number(process.env.NATION_PACK_LIMIT_MB || 25) * 1024 * 1024);
function writeNationPack(src,outDir,limit=NATION_PACK_LIMIT,catalog) {
  if (!Number.isSafeInteger(limit) || limit<=0) throw new Error('地图分片上限无效');
  const file=path.basename(src),bytes=fs.readFileSync(src);
  const rev=require('node:crypto').createHash('sha256').update(bytes).digest('hex').slice(0,12);
  const write=(name,part)=>{
    const rel='data/'+name;
    catalog?.add(rel,part);
    writeIfChanged(path.join(outDir,rel),part);
    return rel+'?v='+rev;
  };
  if (bytes.length<=limit) return write(file,bytes);
  // 将原始 gzip 字节流切片，保留 RCPK 内部的索引、压缩与已有的区域合并规则。
  const parts=[];
  for (let i=0;i<bytes.length;i+=limit) {
    parts.push(write(file+'.part'+parts.length,bytes.subarray(i,i+limit)));
  }
  return parts;
}
// 三站互联：分站构建把对应清单注入 window.WORLD_SITES（进 @@data@@ 头），主界面页签行右端渲染互跳链接。
// main 全量与单文件产物自含全部内容，不注入 → 530-menus 里导航保持 hidden。站点改名/换域名只动这张表
// （线上站号见 tools/wellington-hd.md 部署段；换站后记得同步各 tools 文档里的 URL）
const WORLD_SITES = {
  base: [
    { id: 'japan', name: '日本全国', url: 'https://japan-8peq.zai.site', title: '日本站：全国 47 県 + 地形，自由漫游' },
    { id: 'nz', name: '新西兰全国', url: 'https://nz-satellite-59uw.zai.site', title: '新西兰站：卫星实景影像 + 全国漫游' },
  ],
  japan: [
    { id: 'main', name: '主站', url: 'https://jianlou-racing-0ylw.zai.site', title: '主站：真实赛道 + 随机拉力 + 北京' },
    { id: 'nz', name: '新西兰全国', url: 'https://nz-satellite-59uw.zai.site', title: '新西兰站：卫星实景影像 + 全国漫游' },
  ],
  nz: [
    { id: 'main', name: '主站', url: 'https://jianlou-racing-0ylw.zai.site', title: '主站：真实赛道 + 随机拉力 + 北京' },
    { id: 'japan', name: '日本全国', url: 'https://japan-8peq.zai.site', title: '日本站：全国 47 県 + 地形，自由漫游' },
  ],
};
// 联机房间中继（466）：只部署在主站（server/relay.mjs 随主站 start.sh 起一个 node 进程），
// 三站共用主站的房间池——分站页面跨源连主站 wss（WebSocket 连接本就允许跨源）。
// 主站（base）不注入 → 客户端用同源；换主站域名时这里与 WORLD_SITES 一起改
const NET_RELAY_MAIN = 'https://jianlou-racing-0ylw.zai.site';
// 在线瓦片影像（Esri World Imagery，运行时浏览器直连，站点零影像字节）：nz 站（惠灵顿 HD + 全国漫游）
// 与 japan 站（全国漫游）共用同一模板。proj 按世界 id（cityApi.id）分派——aeqd=全国世界，参数与
// src/data/{japan,nz}.js 的 *_AEQ 注册表同帧（中心即原点），改投影参数要两处同步；未列出的世界走
// UTM（惠灵顿城市口径）。zNear=19 近景贴片（0.22 m/px，日本全境 Esri 覆盖实测 8 探点全 200），
// zFar=16 远景滑动画布
const ESRI_LIVE = { zNear: 19, zFar: 16, step: 512, template: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}' };
const IMAGERY_LIVE_NZ = { ...ESRI_LIVE, zFar:15, zHorizon:12, proj: { nz: { aeqd: { lat0: -41.5, lon0: 172.8, R: 6378137 } } } };
const IMAGERY_LIVE_JAPAN = { ...ESRI_LIVE, proj: { japan: { aeqd: { lat0: 36.5, lon0: 137.5, R: 6378137 } } } };
function JAPAN_INDEX_PRESENT() {
  for (const file of ['japan.js', 'nz.js']) {
    try {
      const text = fs.readFileSync(path.join(ROOT, 'src', 'data', file), 'utf8');
      if (/=\[\{/.test(text)) return true;
    } catch {}
  }
  return false;
}
function buildWeb(outDir) {
  const catalog=require('./tools/local-map-catalog.mjs').mapCatalog();
  const blocks = readSources();
  // 分站口味（公开部署三站化：真实赛道+随机拉力一个站、日本一个站、新西兰站走 --wellington-hd-web）
  //   main（缺省）：全量（北京+旧惠灵顿段+日本全国+新西兰全国）
  //   base：真实赛道/随机拉力/北京——裁掉两国索引与惠灵顿旧段（STAGES 卡按 cityStageApi/NATIONS 缺席自动隐藏）
  //   japan：日本全国——裁掉北京与新西兰
  const WEB_SITE = process.env.WEB_SITE || 'main';
  const WEB_SITE_EXCLUDE = {
    base: ['src/data/japan-crossings.js', 'src/data/japan.js', 'src/data/nz.js', 'src/data/nz-road-tags.js', 'src/data/nz-road-widths.js', 'src/data/nz-portal-survey.js', 'src/data/wellington.js', 'src/data/wellington-terrain.js',
      'src/js/world/road-network/061-wellington.js', 'src/js/world/062-wellington-landmarks.js'],
    japan: ['src/js/world/track/020-nz-circuits.js',
      'src/data/nz.js', 'src/data/nz-road-tags.js', 'src/data/nz-road-widths.js', 'src/data/nz-portal-survey.js', 'src/data/beijing.js', 'src/data/beijing-terrain.js', 'src/data/beijing-districts.js',
      'src/data/beijing-ring-roads.js', 'src/js/world/062-beijing-landmarks.js', 'src/js/world/road-network/061-beijing.js',
      'src/data/wellington.js', 'src/data/wellington-terrain.js', 'src/js/world/road-network/061-wellington.js',
      'src/js/world/062-wellington-landmarks.js'],
  };
  const exclude = WEB_SITE_EXCLUDE[WEB_SITE];
  if(exclude)exclude.push('src/data/nz-map-land.js','src/data/nz-huka.js','src/data/nz-scenic-dem.js','src/data/nz-landmark-dem.js','src/data/nz-makara.js','src/data/nz-makara-terrain.js','src/data/nz-hill-profiles.js');
  if (exclude) for (const b of blocks) b.files = b.files.filter(f => !exclude.includes(f.file));
  // japan 口径补拼 063-imagery（该文件只在 HD 的 hdSources 里拼接；地面贴图消费下面的 IMAGERY_LIVE 注入）。
  // 文件内只有 window/typeof 守卫的模块级语句，插在 061-japan 之后即安全
  if (WEB_SITE === 'japan') for (const b of blocks) {
    const i = b.files.findIndex(f => f.file === 'src/js/world/road-network/061-japan.js');
    if (i >= 0) b.files.splice(i + 1, 0, readOne('src/js/world/063-imagery.js'));
  }
  const packs = {};
  for (const b of blocks) for (const f of b.files) {
    const city = Object.keys(WEB_PACKS).find(c => f.file === `src/data/${c}.js`);
    if (!city) continue;
    const gz = cityBytes(f.file);
    if (gz.length > WEB_LIMIT) throw new Error(`${WEB_PACKS[city]} ${ (gz.length / 1048576).toFixed(1) }MB 超过单文件 25MB 打包限制，需要按域再拆`);
    packs[city] = WEB_PACKS[city] + '?v=' + require('crypto').createHash('sha256').update(gz).digest('hex').slice(0,12);
    f.webGz = gz;
    f.webPath = WEB_PACKS[city];
  }
  // 三城地形同口径外置：地形格加密后（北京 GLO-30 90m / 东京 GSI 60m）内嵌会把网页版页面本体顶爆
  // 25MB 限。*-terrain.js 的 GRID/DATA 打包成 JSON{g:[窗],b:base64} 再 gzip，061 prepare 经 terrainUrl
  // fetch 回填 cfg（api.terrain 惰性读 cfg 不变）；单文件版仍内嵌。署名走 061 terrainCredit。
  const WEB_TERRAIN = { beijing: 'data/beijing-terrain.gz', wellington: 'data/wellington-terrain.gz' };
  for (const b of blocks) for (const f of b.files) {
    const city = Object.keys(WEB_TERRAIN).find(c => f.file === `src/data/${c}-terrain.js`);
    if (!city) continue;
    const U = city.toUpperCase();
    const payload = JSON.stringify({g:JSON.parse(f.text.split('_GRID=')[1].split(';')[0]),b:cityBytes(f.file).toString('base64')});
    const gz = zlib.gzipSync(Buffer.from(payload));
    if (gz.length > WEB_LIMIT) throw new Error(`${WEB_TERRAIN[city]} ${ (gz.length / 1048576).toFixed(1) }MB 超过单文件 25MB 打包限制`);
    packs[`${city}Terrain`] = WEB_TERRAIN[city] + '?v=' + require('crypto').createHash('sha256').update(gz).digest('hex').slice(0,12);
    f.webGz = gz;
    f.webPath = WEB_TERRAIN[city];
    f.text = `// 网页版外置：${U} 地形载荷见 ${WEB_TERRAIN[city]}（build --web 写出），prepare 走 terrainUrl fetch 回填\nconst ${U}_ELEVATION_GRID=null;\nconst ${U}_ELEVATION_DATA=null;\n`;
  }
  // 日本/新西兰世界（061-japan）：maps/ 下的裸 .gz 直接拷进 data/，键名 jp-<id>/nz-<id> 走同一 CITY_WEB_PACKS 通道
  const japanDir = path.join(ROOT, 'maps');
  // 分站口味裁包：base 两国都不带、japan 只带 jp；MAIN_STAGE_SKIP_JP/NZ=1 是旧的单国跳过开关（兼容保留）。
  // 线上缺席国的入口因 data/*.gz 缺失走 nationEnsureStage 的 catch → unavailable → 自动隐藏，内容零损坏
  const skipJp = WEB_SITE === 'base' || process.env.MAIN_STAGE_SKIP_JP === '1';
  const skipNz = WEB_SITE !== 'main' || process.env.MAIN_STAGE_SKIP_NZ === '1';
  // 公开站瘦身（JAPAN_SITE_SLIM=1）：白名单外的 jp 包一律不上站——其余 45 県走按需转换
  // （阶段3 数据准备面板），公开站预装東京+大阪。白名单=干线拆片/東京拆片/大阪拆片/両県皮肤/
  // 全国低精度地形；裸单包一律不上（東京/大阪超 25MB 走拆片，trunk 用拆片）。
  const slimJp = WEB_SITE === 'japan' && process.env.JAPAN_SITE_SLIM === '1';
  // 瘦身站只指定预装区域，配套图层跟随区域，无需重复维护逐层名单。
  const installed = new Set(['tokyo','osaka']);
  function slimPack(file) {
    if (/^jp-trunk-\d+\.gz$/.test(file) || file === 'jp-dem-900.gz') return true;
    const match = /^jp-(?:skin|dem|detail)-([\w-]+)\.gz$/.exec(file) || /^jp-([\w-]+)-\d+\.gz$/.exec(file);
    return !!match && installed.has(match[1]);
  }
  if (fs.existsSync(japanDir)) {
    fs.mkdirSync(path.join(outDir, 'data'), { recursive: true });
    for (const file of fs.readdirSync(japanDir)) {
      if (!/^(jp|nz)-[\w-]+\.gz$/.test(file)) continue;
      if (skipJp && file.startsWith('jp-')) continue;
      if (skipNz && file.startsWith('nz-')) continue;
      if (slimJp && !slimPack(file)) continue;
      const id = file.replace(/\.gz$/, '');
      packs[id] = writeNationPack(path.join(japanDir,file),outDir,undefined,catalog);
    }
  } else if (JAPAN_INDEX_PRESENT()) {
    throw new Error('src/data/japan.js 有 47 県索引但 maps/ 缺包——先跑 tools/japan-build-all.sh');
  }
  // 姊妹站互跳 + 日本站在线影像（proj.japan aeqd 帧，063 贴地面）：base/main 不注入影像
  const worldSites = WORLD_SITES[WEB_SITE];
  const liveInject = WEB_SITE === 'japan' ? 'window.IMAGERY_LIVE=' + JSON.stringify(IMAGERY_LIVE_JAPAN) + ';\n' : '';
  // 分站联机走主站中继（base/main 同源，不注入）
  const netInject = WEB_SITE === 'japan' ? 'window.NET_RELAY=' + JSON.stringify(NET_RELAY_MAIN) + ';\n' : '';
  // 分站内容策略标记（530-menus 卡片/课程过滤、400-ai-mode 巡游读取）：日本站=纯日本内容
  const siteInject = WEB_SITE === 'japan' ? 'window.WEB_SITE="japan";\n' : '';
  for(const f of blocks.flatMap(b=>b.files))if(f.webGz)catalog.add(f.webPath,f.webGz);
  fs.mkdirSync(path.join(outDir,'data'),{recursive:true});
  const audio = webAudioAsset(WEB_LIMIT);
  const html = assemble(blocks, { audioSrc: audio.url, data: (worldSites ? 'window.WORLD_SITES=' + JSON.stringify(worldSites) + ';\n' : '')
    + liveInject
    + netInject
    + siteInject
    + catalog.emit((name,data)=>writeIfChanged(path.join(outDir,name),data))
    + 'window.CITY_WEB_PACKS=' + JSON.stringify(packs) + ';\n' });
  check(blocks, html);
  if (Buffer.byteLength(html) > WEB_LIMIT) throw new Error(`网页版页面本体 ${(Buffer.byteLength(html) / 1048576).toFixed(1)}MB 超过单文件 25MB 打包限制`);
  fs.mkdirSync(path.join(outDir, 'data'), { recursive: true });
  for (const f of blocks.flatMap(b => b.files)) if (f.webGz) writeIfChanged(path.join(outDir, f.webPath), f.webGz);
  writeIfChanged(path.join(outDir, audio.path), audio.script);
  writeIfChanged(path.join(outDir, 'index.html'), html);
  const total = Object.values(packs).flat().reduce((n, p) => n + fs.statSync(path.join(outDir, p.split('?')[0])).size, 0);
  return `${Object.keys(packs).length} 个城市包外置（${(total / 1048576).toFixed(1)}MB gz）+ 页面本体 ${(Buffer.byteLength(html) / 1048576).toFixed(1)}MB → ${outDir}`;
}

if (require.main === module) {
  const onlyCheck = process.argv.includes('--check'), t0 = Date.now();
  const webIdx = process.argv.indexOf('--web');
  const hdWebIdx = process.argv.indexOf('--wellington-hd-web');
  if (hdWebIdx >= 0 || (webIdx < 0 && !process.argv.includes('--offline'))) {
    const dest = hdWebIdx >= 0 && process.argv[hdWebIdx + 1];
    const outDir = dest && !dest.startsWith('--') ? dest : NZ_STAGE;
    try { console.log(`${onlyCheck ? '已校验' : '已生成'}新西兰全国卫星版 ${buildWellingtonHdWeb(outDir, onlyCheck, {compactTerrain:process.argv.includes('--compact-terrain')}).split('\n')[0]}（${Date.now() - t0} ms）`); }
    catch (e) { console.error('新西兰站网页构建失败：\n  ' + String(e.message).split('\n').join('\n  ')); process.exit(1); }
  } else if (webIdx >= 0) {
    const outDir = process.argv[webIdx + 1];
    if (!outDir) { console.error('用法：node build.js --web <outDir>（网页版：三城地图包外置成裸 .gz）'); process.exit(1); }
    try { console.log(`已生成网页版：${buildWeb(outDir)}（${Date.now() - t0} ms）`); }
    catch (e) { console.error('网页版构建失败：\n  ' + String(e.message).split('\n').join('\n  ')); process.exit(1); }
  } else {
    const data = Buffer.from(build());
    if (onlyCheck) {
      if (!fs.existsSync(OUT) || !fs.readFileSync(OUT).equals(data)) throw new Error('请运行 node build.js --offline');
    } else {
      fs.mkdirSync(path.dirname(OUT), { recursive: true });
      fs.writeFileSync(OUT, data);
    }
    console.log(OUT);
  }
}

const legacyFiles = [...FILES,...Object.values(HD_INSERT).flat()];
module.exports = { pageShell, legacyFiles, build, buildWellingtonHdWeb, writeNationPack, offlineSource, assemble: () => assemble(readSources(offlineSource)), OUT, FILES };
