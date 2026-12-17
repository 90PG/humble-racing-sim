// 多角度审查快照:抓取任意偏航/俯仰的车库预览渲染,用于三视图多角度验收。
// 依赖一次性临时补丁(用后还原):541-wheel-garage.js 里 garagePhoto 增加
// (yaw,roll) 参数透传,并在文件尾暴露 window.fitOrbitPhoto=(type,view,yaw,roll)=>garagePhoto(type,view,yaw,roll)。
// 用法:先打补丁并 node build.js,再 node tools/fit-orbit-shots.mjs <outdir>(需 8147 端口的本地站点)。
import {chromium} from '/Users/junhao/Coding/DVD Cover maker/node_modules/playwright/index.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import path from 'node:path';

const out=path.resolve(process.argv[2]??'.zcode-site/fit-orbit');
mkdirSync(out,{recursive:true});
const types=['fit01','fit08','fit14','fit20'];
// yaw: 相机固定在 +X 侧向观察;0=纯侧视,−90°=车头正对相机,180°=车尾。
// roll 用 Z 轴世界旋转做俯视/微倾。detail 参数保证 864×344 正交取景。
const views=[
  ['side',0,-.16],
  ['front34',Math.PI/2-Math.PI*.29,-.16],
  ['front',Math.PI/2,-.16],
  ['rear34',-(Math.PI/2-Math.PI*.29),-.16],
  ['rear',-Math.PI/2,-.16],
  ['top',0,-Math.PI/2+.16],
];
const browser=await chromium.launch({executablePath:'/Users/junhao/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell'});
const page=await browser.newPage({viewport:{width:1280,height:800}});
await page.goto('http://127.0.0.1:8147/?stage=nz-wellington&imagery=0&fast=1&traffic=off&car=fit01&v='+Date.now(),{waitUntil:'load'});
// 等 home 车库卡片渲染完成(此时所有车型的 models 已建好)
await page.waitForFunction(()=>document.querySelectorAll('[data-home-car]').length>6,null,{timeout:60000});
for(const type of types){
  for(const [name,yaw,roll] of views){
    // 轮询等模型就绪并渲染
    const data=await page.waitForFunction(([t,y,r])=>window.fitOrbitPhoto?.(t,'side',y,r),[type,yaw,roll],{timeout:30000})
      .then(h=>h.jsonValue());
    if(!data){console.error('no photo',type,name);continue;}
    writeFileSync(path.join(out,`${type}-${name}.png`),Buffer.from(data.split(',')[1],'base64'));
    console.log('saved',type,name);
  }
}
await browser.close();
