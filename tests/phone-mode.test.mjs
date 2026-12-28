import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {trafficMeshes} from '../src/js/presentation/three-renderer/traffic-cars.mjs';

const read=file=>readFileSync(new URL('../src/'+file,import.meta.url),'utf8');
const base=read('js/application/010-base.js'),imagery=read('js/world/063-imagery.js');
function profile(userAgent,query='',nzSite=true){
  const source={zNear:19,zFar:15,zHorizon:12,step:512};
  const ctx={window:{WELLINGTON_HD:nzSite,WELLINGTON_IMAGERY_LIVE:source},
    navigator:{userAgent},params:new URLSearchParams(query),createImageBitmap(){}};
  const result=vm.runInNewContext(base.slice(base.indexOf('const isPhone='),base.indexOf('document.body.classList'))+
    imagery+'\nimageryInit();[isPhone,IMAGERY_LRU,IMAGERY_FAR_PX,imageryBands[0].step,...imageryBands.map(b=>b.z)]',ctx);
  assert.equal(source.zNear,19);
  return Array.from(result);
}
test('phone profile applies to iPhone and Android on every site',()=>{
  const phone=[true,256,1024,256,18,15,12],original=[false,1024,2048,512,19,15,12];
  assert.deepEqual(profile('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Safari'),phone);
  assert.deepEqual(profile('Mozilla/5.0 (Linux; Android 16; Pixel 10) Chrome/145.0 Mobile Safari'),phone);
  assert.deepEqual(profile('Android 16; Pixel 10','',false),phone);
  assert.deepEqual(profile('iPhone','',false),phone);
  assert.deepEqual(profile('iPhone','phone=0'),original);
  assert.deepEqual(profile('iPad'),original);
  assert.deepEqual(profile('Macintosh'),original);
  assert.deepEqual(profile('Macintosh','phone=1'),phone);
});

test('phone traffic uses opaque distant batches with lamps and clears them on exit',()=>{
  const T=new Function('window',read('vendor/three.js')+';return window.THREE')({});
  const fleet=trafficMeshes({T,scene:new T.Scene(),models:{},shapes:{},capacity:3,
    compact:true,shadow:new T.Texture(),ground:()=>0});
  const car={id:0,x:100,y:3,z:0,yaw:0,halfWidth:.95,halfLength:2.3,type:'cl7',style:0,indicator:1};
  const mesh=name=>fleet.meshes.find(m=>m.name==='Traffic '+name);
  const player={x:0,z:0};
  fleet.render([car],player,0,1);
  assert.equal(mesh('distant shell').count,1);
  assert.equal(mesh('distant shell').material.depthWrite,true);
  assert.equal(mesh('distant headlamps').count,2);
  assert.equal(mesh('distant tail lamps').count,2);
  assert.equal(mesh('indicators').count,2);
  fleet.render([],player,0,1);
  assert.equal(mesh('distant shell').visible,false);
  fleet.dispose();
});
