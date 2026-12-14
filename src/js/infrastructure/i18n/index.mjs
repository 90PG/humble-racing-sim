// 界面与内容文案的查表核心。目录按语言静态内联（单文件构建、离线可用），zh 是源语言：
// 当前语言缺键回落 zh，再缺回落键名——迁移期间任何时刻构建都可玩。
// 纯数据+纯函数、无 DOM：presentation/application 的 .mjs 都允许 import infrastructure，
// simulation 一律不 import（车名/胎名/路面名留在 simulation 里当 zh 默认值，渲染层按稳定 id 查表）。
import ZH from './zh.mjs';
import EN from './en.mjs';
import NAMES from './names.mjs';
import {SEARCH_CHAR_FOLD,SEARCH_ALIASES} from './search-fold.mjs';

const CATALOGS={zh:ZH,en:EN};
let lang='zh';

export function setLang(l){ lang=CATALOGS[l]?l:'zh'; }
export function getLang(){ return lang; }
// 'auto' 跟随浏览器：中文环境 zh、其余 en；拿不到 navigator 语言（测试环境）回中文
export function resolveLang(pref,navLang){
  if(CATALOGS[pref])return pref;
  const nav=String(navLang||'').toLowerCase();
  return nav&&!nav.startsWith('zh')?'en':'zh';
}
export function t(key,params){
  const text=CATALOGS[lang][key]??CATALOGS.zh[key]??key;
  return params?text.replace(/\{(\w+)\}/g,(m,k)=>params[k]??m):text;
}
// 缺键回落调用方兜底值（运行时生成的赛段 id 等没有目录键的场景），而不是暴露键名
export function tOr(key,fallback){
  return (key in CATALOGS[lang])||key in CATALOGS.zh?t(key):fallback;
}
// 距离出字统一收口：米/公里三元式原先在 530/511/导航消息各写了一份
export function fmtDist(m){
  return m<1000?t('unit.m',{n:Math.round(m)}):t('unit.km',{n:(m/1000).toFixed(1)});
}
// 地名按数据里的中文名查表（names.mjs），缺表项回落原名。
// always:1 的新西兰条目任何语言都显示英文——用户要求新西兰地名不翻译。
export function trName(name){
  const e=NAMES[name];
  return e&&(e.always||lang==='en')?e.en:name;
}
// 反向英文名索引（懒构建）：地图数据本身为英文时（如新西兰大区/城市）也能被中文输入检索到
let reverseNames=null;
function getReverseNames(){
  if(reverseNames)return reverseNames;
  reverseNames=new Map();
  for(const [zh,entry] of Object.entries(NAMES)){
    const en=entry?.en;
    if(!en||en===zh)continue;
    let list=reverseNames.get(en);
    if(!list){list=[];reverseNames.set(en,list)}
    list.push(zh);
  }
  return reverseNames;
}
// 返回原名、中英双向查表名及常用搜索别名，用于双语搜索，不受当前界面语言限制
export function nameAliases(name){
  const out=[name],seen=new Set([name]);
  const add=v=>{if(v&&!seen.has(v)){seen.add(v);out.push(v)}};
  const e=NAMES[name];
  if(e?.en)add(e.en);
  const rev=getReverseNames().get(name);
  if(rev)for(const z of rev)add(z);
  const extra=SEARCH_ALIASES[name];
  if(extra)for(const a of extra)add(a);
  if(e?.en&&SEARCH_ALIASES[e.en])for(const a of SEARCH_ALIASES[e.en])add(a);
  return out;
}
// 将日本新字体/繁体折叠为简体，便于中文用户输入检索日文/繁体地名和路名
export function foldSearchChars(text){
  let out='';
  for(const ch of text)out+=SEARCH_CHAR_FOLD[ch]||ch;
  return out;
}
