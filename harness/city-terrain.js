// node harness/city-terrain.js
const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const read=name=>fs.readFileSync('src/js/world/'+name+'.js','utf8');
const nation=read('road-network/061-japan'),ground=read('terrain/130-ground'),road=read('road-network/059-openworld-track');
const tile=read('streaming/212-stream-tile');
const ctx={TILE:160,T:{Color:class{}},track:{width:10}};
vm.runInNewContext([
  tile.match(/const tileKey=.*/)[0],
  read('road-network/061-city').match(/const CITY_SHOULDER_WIDTH=.*/)[0],
  road.match(/function cityOuterHalfWidth.*}/)[0],
  road.match(/function cityShoulderDrop.*}/)[0],
  nation.slice(nation.indexOf('function cityLandIndex'),nation.indexOf('function makeNationWorld')),
  ground.slice(ground.indexOf('function triH'),ground.indexOf('\n}',ground.indexOf('function roadTri'))+2)
].join('\n'),ctx);
const rect=(x,z,w,d)=>[x,z,x+w,z,x+w,z+d,x,z+d];
const land=ctx.cityLandIndex([[13,rect(480,0,320,160)],[1,rect(490,10,260,125),rect(540,40,40,40)],[0,rect(610,20,70,40)]],Array.from({length:18},(_,i)=>({c:0,k:i?'park':'water'})));
const a=ctx.cityLandGrid(land,480,0,64),b=ctx.cityLandGrid(land,640,0,16);
assert.equal(a[20*65+12],1);
assert.equal(a[20*65+32],13);
assert.equal(a[20*65+60],0);
for(let j=0;j<=16;j++)assert.equal(a[4*j*65+64],b[j*17]);
const sample=(z,w)=>({p:{x:0,y:7,z},w,r:{x:1,z:0}});
const height=(x,z)=>ctx.roadTri(x,z,sample(0,4),sample(20,10),2,3.1,-Infinity,Infinity,true);
assert.equal(height(4,19),7);
assert(height(5.4,19)<7&&height(5.4,19)>6.98);
assert.equal(height(4,1),-Infinity);
console.log('用地内环、水域优先级、跨瓦片边界及渐变路肩接地通过');
