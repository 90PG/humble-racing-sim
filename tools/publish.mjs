import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {readdirSync,statSync,readFileSync,writeFileSync,rmSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
const targets=new Map([
  ['base',['stage','2129560484554981376']],
  // 日本站发公开瘦身包(stage-japan 全量 965MB 超 400MB 线上上限,只作本地调试)。
  ['japan',['stage-japan-public','2131165573609676800']],
  ['nz',['stage-wellington-zcode','2131165758393933824']]
]);
const [site,flag,...rest]=process.argv.slice(2);
const [stage,id]=targets.get(site)||[];
if(!stage||flag!=='--publish='+id||rest.length||!process.env.ZCODE_CLI)
  throw Error('未发布，请核对站点、授权参数和 ZCODE_CLI');
const cwd=fileURLToPath(new URL('../',import.meta.url));
// Include stale files left by previous full builds in the size check.
const directory=resolve(cwd,'.zcode-site',stage);
let total=0;
for(const file of readdirSync(directory,{recursive:true})){
  const info=statSync(resolve(directory,file));
  if(!info.isFile())continue;
  if(info.size>25*1024**2)throw Error('单文件超过 25 MiB，取消发布 '+file);
  total+=info.size;
}
if(total>400*1024**2)throw Error('站点解压后超过 400 MiB，取消发布。请使用干净目录重新构建。');
const config=resolve(cwd,'.zcode-site.json');
const previous=existsSync(config)?readFileSync(config):null;
try{
  execFileSync(process.execPath,[resolve(process.env.ZCODE_CLI),'deploy','.zcode-site/'+stage,'--site',id],{cwd,stdio:'inherit'});
}finally{
  if(previous)writeFileSync(config,previous);
  else rmSync(config,{force:true});
}
