import {test} from 'node:test';
import build from '../build.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import esbuild from 'esbuild';
import ZH from '../src/js/infrastructure/i18n/zh.mjs';
import EN from '../src/js/infrastructure/i18n/en.mjs';
import {t,trName,setLang,resolveLang,fmtDist} from '../src/js/infrastructure/i18n/index.mjs';

const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('t() interpolates params and falls back zh -> key',()=>{
  setLang('zh');
  assert.equal(t('unit.m',{n:5}),'5 米');
  assert.equal(fmtDist(42),'42 米');
  assert.equal(fmtDist(1500),'1.5 公里');
  setLang('en');
  assert.equal(t('unit.m',{n:5}),'5 m');
  assert.equal(fmtDist(1500),'1.5 km');
  assert.equal(t('missing.key'),'missing.key'); // 双目录都缺：键名兜底，绝不崩
  setLang('zh');
});

test('resolveLang maps auto to browser language, explicit picks win',()=>{
  assert.equal(resolveLang('auto','zh-CN'),'zh');
  assert.equal(resolveLang('auto','zh-TW'),'zh');
  assert.equal(resolveLang('auto','en-US'),'en');
  assert.equal(resolveLang('auto',''),'zh'); // 测试/无 navigator 环境
  assert.equal(resolveLang('en',''),'en');
  assert.equal(resolveLang('zh','en-US'),'zh');
  assert.equal(resolveLang('auto',undefined),'zh');
});

test('zh and en catalogs stay key-identical (add keys to both, always)',()=>{
  assert.deepEqual(Object.keys(EN).sort(),Object.keys(ZH).sort());
  for(const [k,v] of Object.entries(ZH))assert.notEqual(v,k,`zh.mjs 占位漏译：${k}`);
  for(const [k,v] of Object.entries(EN))assert.notEqual(v,k,`en.mjs 占位漏译：${k}`);
});

// 模板 data-i18n 标记：键必须都在目录里；同一模板构建出的各站只允许专属功能存在键集差异
const I18N_ATTR=/data-i18n(?:-html|-title|-aria|-placeholder|-content)?="([^"]+)"/g;
function keysOf(html){
  return new Set(Array.from(html.matchAll(I18N_ATTR),m=>m[1]));
}
function pageIds(html){
  return [...html.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);
}
const standard=build.pageShell(),satellite=build.pageShell({nz:true});
test('all page variants use translated, unique controls',()=>{
  for(const html of [standard,satellite]){
    for(const key of keysOf(html))assert.ok(ZH[key]!==undefined,'Missing translation '+key);
    const ids=pageIds(html);
    assert.equal(ids.length,new Set(ids).size,'duplicate id');
    for(const id of ['home-screen','home-audio-preview','bigmap','panel','replay-bar','quick-garage','pedalbox'])assert.ok(ids.includes(id),id);
    assert.doesNotMatch(html,/\{\{[#/]|@@[\w-]+-(html|css)@@/);
    for(const id of ['dem-dialog','vehicle-instruments','g-meter','nz-photo','ferry-film','hud-more','nz-preview']){
      assert.equal(ids.includes(id),html===satellite,id);
    }
  }
});
test('shared controls appear in the same order on every site',()=>{
  const exclusive=new Set(['vehicle-instruments','hud-more','hud-map','photo-open','dashboard-row',
    'dashboard-label','nz-preview','nz-preview-switch']);
  for(const part of ['nz-ferry','nz-g-meter','nz-photo','nz-terrain']){
    for(const id of pageIds(read('src/ui/'+part+'.html')))exclusive.add(id);
  }
  assert.deepEqual(pageIds(standard).filter(id=>id!=='portrait'),
    pageIds(satellite).filter(id=>!exclusive.has(id)));
});
test('only the satellite build exposes terrain downloads and NZ tools',()=>{
  const a=keysOf(standard),b=keysOf(satellite);
  // The terrain dialog is exclusive to the NZ build.
  for(const key of ['area','clear','close','free','network','note','space','title']){
    assert.ok(b.delete('dem.'+key),key);
  }
  // 站点专属文案：构建时按站点区分（标题/启动 logo/出发区文案/返回全国地图），其余键集必须完全一致防漂移。
  // 出发地选择器（532）各站共用同一挂载：nz.find/nz.all/nz.random 两侧都有；组标题（nz.north/nz.south
  // 与 home.picker.*）改由 JS 渲染，不再是模板 data-i18n。
  const BASE_ONLY=new Set(['doc.appTitle','doc.title','home.section.track','home.start','boot.logo',
    // NZ 版支持竖屏不再有横屏锁遮罩（portrait.* 仅普通构建使用）
    'portrait.title','portrait.sub']);
  const HD_ONLY=new Set([...keysOf(read('src/ui/nz-photo.html')),'doc.appTitleNz','doc.titleNz','finish.returnNation','home.section.trackNz','home.startNz','boot.logoNz',
    'hud.g.front','hud.g.back','hud.g.left','hud.g.right','hud.g.description',
    'view.dashboard','view.dashboard.universal','view.dashboard.personal','view.dashboard.hint',
    'photo.title','photo.short','tb.menu','tb.fold','tb.map']);
  const diff=[...a].filter(k=>!b.has(k)&&!BASE_ONLY.has(k)).concat([...b].filter(k=>!a.has(k)&&!HD_ONLY.has(k)));
  assert.deepEqual(diff.sort(),[],'各站出现预期外的键集漂移');
  assert.deepEqual([...a].filter(k=>!b.has(k)).sort(),[...BASE_ONLY].sort());
  assert.deepEqual([...b].filter(k=>!a.has(k)).sort(),[...HD_ONLY].sort());
});

// CJK lint：剥离注释（minify）与 console.* 调用（开发者日志按约定保留中文）后，
// 已迁移文件的字符串字面量不得再含中文——防止新硬编码绕开目录。
// allow：极少数功能性中文正则（坐标输入解析 / 路名搜索过滤），按命中串精确豁免。
// 不入清单：465-rivals（RIVAL_NAMES 车手专有名词保留原名）、174-place-props（障碍物内部 label
// 只进 car.impactObject，无任何读取点）、simulation/**（车名/胎名中文默认值由渲染层按 id 查表）。
const CJK_LINT=[
  {file:'src/js/infrastructure/i18n/index.mjs'},
  {file:'src/js/application/010-base.js'},
  {file:'src/js/application/runtime.mjs'},
  {file:'src/js/application/settings.mjs'},
  {file:'src/js/application/030-state.js'},
  {file:'src/js/application/900-boot.js'},
  {file:'src/js/application/race/415-school.js'},
  {file:'src/js/application/race/480-race.js'},
  {file:'src/js/application/race/481-nz-circuit-entry.js'},
  {file:'src/js/application/race/controller.mjs'},
  {file:'src/js/application/driver/400-ai-mode.js'},
  {file:'src/js/application/driver/460-ai-drive.js'},
  {file:'src/js/application/weather/476-weather.js'},
  {file:'src/js/infrastructure/network/466-netplay.js'},
  {file:'src/js/presentation/hud/510-minimap.js'},
  {file:'src/js/presentation/hud/511-bigmap.js',allow:['海拔','米']},
  {file:'src/js/presentation/hud/520-hud.js'},
  {file:'src/js/presentation/hud/521-nz-instruments.js'},
  {file:'src/js/presentation/hud/530-menus.js'},
  {file:'src/js/presentation/hud/532-nz-picker.js'},
  {file:'src/js/presentation/hud/533-nz-photo.js'},
  {file:'src/js/presentation/hud/534-nz-ferry.js'},
  {file:'src/js/presentation/hud/car-catalog.mjs'},
  {file:'src/js/presentation/hud/car-filters.mjs'},
  {file:'src/js/presentation/hud/540-car-ui.js'},
  {file:'src/js/presentation/hud/542-car-garage.js'},
  {file:'src/js/presentation/hud/545-garage.js'},
  {file:'src/js/presentation/hud/550-ui.js'},
  {file:'src/js/presentation/hud/race-results.mjs'},
  {file:'src/js/presentation/hud/fps.mjs'},
  {file:'src/js/world/track/120-stage.js'},
  {file:'src/js/world/streaming/200-stream-core.js'},
  {file:'src/js/world/road-network/060-roam-nav.js',allow:['道路','匝道']},
];
// console.log/warn/error/info/debug(...)：括号配平整段剥除，字符串字面量内部跳过
function stripConsole(code){
  const re=/console\.(?:log|warn|error|info|debug)\(/g;
  let out='',last=0,m;
  while((m=re.exec(code))){
    out+=code.slice(last,m.index);
    let depth=1,j=m.index+m[0].length;
    while(j<code.length&&depth){
      const ch=code[j];
      if(ch==='(')depth++;
      else if(ch===')')depth--;
      else if(ch==="'"||ch==='"'||ch==='`'){
        const q=ch;j++;
        while(j<code.length&&code[j]!==q){if(code[j]==='\\')j++;j++}
      }
      j++;
    }
    last=j;re.lastIndex=j;
  }
  return out+code.slice(last);
}
test('migrated files hold no Chinese string literals',()=>{
  for(const {file,allow=[]} of CJK_LINT){
    const {code}=esbuild.transformSync(read(file),{minify:true,charset:'utf8'});
    const hits=[...stripConsole(code).matchAll(/[\u3000-\u30ff\u3400-\u9fff\uf900-\ufaff]+/g)].map(m=>m[0]).filter(s=>!allow.includes(s));
    assert.deepEqual(hits,[],file+' 残留中文：'+[...new Set(hits)].join(' | '));
  }
});

test('trName translates map names; New Zealand names stay English in every language',()=>{
  setLang('zh');
  assert.equal(trName('朝阳'),'朝阳'); // zh 显示中文原名
  assert.equal(trName('天空塔'),'Sky Tower'); // 新西兰地名任何语言都是英文
  assert.equal(trName('西风计'),'Zephyrometer'); // 新西兰地标按钮/标题同样保留英文原名
  assert.equal(trName('Kāpiti Coast Airport 卡皮蒂机场'),'Kāpiti Coast Airport');
  assert.equal(trName('不存在的小镇'),'不存在的小镇'); // 缺表项回落原名
  setLang('en');
  assert.equal(trName('朝阳'),'Chaoyang');
  assert.equal(trName('東京都'),'Tokyo');
  assert.equal(trName('不存在的小镇'),'不存在的小镇');
  setLang('zh');
});
