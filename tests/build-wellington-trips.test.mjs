import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync,rmSync,mkdirSync,readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {buildWellingtonTrips} from '../tools/build-wellington-trips.mjs';
import {needed,nearby} from '../src/js/world/road-network/trip-stream.mjs';

const sha=data=>createHash('sha256').update(data).digest('hex');
function graph(){
 const common={way:10,length:1800,speed:30,layer:0,zone:'urban'};
 return {version:1,edges:[{...common,id:0,from:0,to:1,x:100,z:100,endX:1900,endZ:100},{...common,id:1,from:1,to:0,x:1900,z:100,endX:100,endZ:100}],turnChains:[],busRoutes:[{line:'Test',direction:'a',edges:[0],stops:[],departures:[28800]}],freightRoutes:[],commutes:[],commuteWaves:0};
}
function writeGraph(path,value){const bytes=gzipSync(JSON.stringify(value));writeFileSync(path,bytes);return bytes;}
test('compiles reproducible fragments with verified manifest and spatial query',()=>{
 const temp=mkdtempSync(join(tmpdir(),'trip-build-test-'));
 try{
  const input=join(temp,'graph.gz'), bytes=writeGraph(input,graph()), a=join(temp,'a'), b=join(temp,'b');
  const list=buildWellingtonTrips(input,a), again=buildWellingtonTrips(input,b);
  assert.deepEqual(again,list);assert.deepEqual(JSON.parse(readFileSync(join(a,'list.json'))),list);
  assert.equal(list.version,1);assert.equal(list.graphSha256,sha(bytes));assert.equal(list.anchors,1);
  assert.ok(list.tiles.length>0);assert.equal(list.stats.slots,8192);
  for(const [name,[size,digest]] of Object.entries(list.files)){
   const file=readFileSync(join(a,name));assert.equal(file.length,size);assert.equal(sha(file),digest);
   assert.deepEqual(readFileSync(join(b,name)),file);
  }
  const tiles=list.tiles.map(id=>JSON.parse(gunzipSync(readFileSync(join(a,'tiles',id+'.gz')))));
  const q=[{x:1000,z:100}], selected=needed(q).filter(id=>list.tiles.includes(id)).map(id=>JSON.parse(gunzipSync(readFileSync(join(a,'tiles',id+'.gz')))));
  const time=Date.parse('2026-12-16T08:00:10+13:00');
  const all=nearby(tiles,null,time,23), local=nearby(selected,q,time,23);
  assert.ok(all.length>0);assert.deepEqual(local,all.filter(car=>(car.x-q[0].x)**2+(car.z-q[0].z)**2<=750**2));
  const anchor=JSON.parse(gunzipSync(readFileSync(join(a,'anchors/0.gz'))));
  assert.equal(anchor.at(-1).terminal,true);assert.equal(anchor.at(-1).x,1900);
 } finally {rmSync(temp,{recursive:true,force:true});}
});
test('rejects malformed graphs and nonempty destinations',()=>{
 const temp=mkdtempSync(join(tmpdir(),'trip-invalid-test-'));
 try{
  const input=join(temp,'graph.gz'), output=join(temp,'out');
  const bad=graph();bad.edges[0].speed=0;writeGraph(input,bad);
  assert.throws(()=>buildWellingtonTrips(input,output),/Invalid edge/);
  assert.throws(()=>buildWellingtonTrips('',output),/required/);
  writeGraph(input,graph());mkdirSync(output);writeFileSync(join(output,'keep'),'unchanged');
  assert.throws(()=>buildWellingtonTrips(input,output),/empty/);
  assert.deepEqual(readdirSync(output),['keep']);assert.equal(readFileSync(join(output,'keep'),'utf8'),'unchanged');
 } finally {rmSync(temp,{recursive:true,force:true});}
});
