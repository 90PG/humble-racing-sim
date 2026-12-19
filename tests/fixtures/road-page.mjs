import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {WELLINGTON_ROOM} from './wellington-room.mjs';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const source=readFileSync(new URL('../../src/js/world/road-network/061-japan.js',import.meta.url),'utf8');
const toGeo=new Function('const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));'+
  source.slice(source.indexOf('function nationAeqdToGeo('),source.indexOf('const JAPAN_DECODE_KEEP'))+
  ';return nationAeqdToGeo;')();
export const launchRoadBrowser=()=>chromium.launch({headless:true,executablePath:process.env.CHROME||undefined,
  args:process.env.ROAD_METAL==='1'?['--enable-gpu','--use-angle=metal']:['--enable-unsafe-swiftshader']});
export function point(id){
  // An additional hill-climb regression on the original southern detour.
  if(id==='J'||id==='K'){
    const position=id==='J'?{x:179234.6,y:21.84,z:-32989.78}:{x:178919,z:-32796};
    return {id,position,observedRuntimeRoad:{position,way:id==='J'?28809091:34734541}};
  }
  if(id==='I'){
    const {x,y,z,road}=WELLINGTON_ROOM.boundary.observedRuntime['I-in'];
    return {id,position:{x,z},observedRuntimeRoad:{position:{x,y,z},way:road}};
  }
  return WELLINGTON_ROOM.samples.find(p=>p.id===id);
}
export function roadQuery(id,extra={}){
  const {x,z}=point(id).position;
  const [longitude,latitude]=toGeo(x,-z,WELLINGTON_ROOM.projection);
  return {stage:'nz-wellington',drive:'manual',autostart:'1',fast:'1',
    at:latitude+','+longitude,imagery:'0',traffic:'off',q:'low',light:'day',weather:'dry',...extra};
}
export async function openRoadPage(browser,id,extra={}){
  const url=new URL(process.env.SITE||'http://127.0.0.1:8151');
  url.search=new URLSearchParams(roadQuery(id,extra));
  const page=await browser.newPage({viewport:{width:900,height:600}});
  page.on('pageerror',error=>console.error('uncaught',error.message));
  page.on('console',e=>{if(e.type()==='error'||e.type()==='warning'&&/road|高程|包读取/.test(e.text()))console.log(e.text().slice(0,200))});
  await page.goto(String(url),{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__RALLY?.race.state==='racing'&&document.querySelector('#boot.hidden'),
    null,{timeout:120000});
  await page.waitForFunction(()=>!__RALLY.nations.nz.building&&
    tileHeightAt(game.car.position.x,game.car.position.z)!=null,null,{timeout:120000});
  return page;
}
