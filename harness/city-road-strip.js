// node harness/city-road-strip.js
const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const read=name=>fs.readFileSync('src/js/world/'+name+'.js','utf8');
const city=read('road-network/061-city'),road=read('road-network/059-openworld-track');
const hits=vm.runInNewContext([
  city.match(/const CITY_SHOULDER_WIDTH=.*;/)[0],
  road.match(/function cityOuterHalfWidth.*}/)[0],
  city.slice(city.indexOf('function cityEdgeSeparates'),city.indexOf('function cityBlockMaterial')),
  'cityStripHitsBox'
].join('\n'));
const section=(z,w)=>({p:{x:0,z},r:{x:1,z:0},w});
const a=section(0,4),b=section(19,10);
for(const angle of [0,.7,Math.PI/2]){
  const test=(x,z)=>hits(a,b,x,z,Math.cos(angle),Math.sin(angle),.3,.3);
  assert(test(0,2.4)); // 样点之间
  assert(!test(5,1)); // 窄端
  assert(test(5,18)); // 宽端路肩
  assert(!test(0,20)); // 端点以外
  assert(!test(-7,17));
}
console.log('道路截面测试通过');
