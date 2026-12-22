import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { openResidentService } from '../server/resident-service.mjs';

test('resident clock advances without observers and restores bounded downtime', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'resident-'));
  t.after(() => rm(dir, {recursive: true, force: true}));
  const graphPath = join(dir, 'graph.gz'), statePath = join(dir, 'state.json');
  await writeFile(graphPath, gzipSync(JSON.stringify({version: 1, edges: []})));
  let time = 1000;
  const factory = (_, {state, count}) => {
    let seconds = state?.seconds ?? 0;
    return {
      advance(s) { seconds += s; },
      near() { return []; },
      stats() { return {seconds, count}; },
      save() { return {seconds}; },
    };
  };
  const options = {graphPath, statePath, factory, now: () => time, autoStart: false, maxCatchupSeconds: 3};
  let service = await openResidentService(options);
  time += 250;
  service.tick();
  assert.equal(service.stats().seconds, .25);
  await service.close();
  time += 10000;
  service = await openResidentService(options);
  assert.equal(service.stats().seconds, 3.25);
  assert.equal(service.stats().skippedSeconds, 7);
  await service.checkpoint();
  await service.close();
  await writeFile(graphPath, gzipSync(JSON.stringify({version: 1, edges: [1]})));
  service = await openResidentService(options);
  assert.equal(service.stats().seconds, 0);
  await service.close();
});

test('checkpoint advances to its timestamp and preserves skipped time across restart', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'resident-clock-'));
  t.after(() => rm(dir, {recursive: true, force: true}));
  const graphPath = join(dir, 'graph.gz'), statePath = join(dir, 'state.json');
  await writeFile(graphPath, gzipSync(JSON.stringify({version: 1, edges: []})));
  let time = 0;
  const factory = (_, {state}) => {
    let seconds = state?.seconds ?? 0;
    return {advance(dt) { seconds += dt; }, stats() { return {seconds}; }, save() { return {seconds}; }};
  };
  const options = {graphPath, statePath, factory, now: () => time, autoStart: false, maxCatchupSeconds: 2};
  let service = await openResidentService(options);
  time = 500;
  await service.checkpoint();
  assert.equal(service.stats().seconds, .5);
  time = 5500;
  service.tick();
  assert.equal(service.stats().skippedSeconds, 4);
  await service.close();
  time = 10500;
  service = await openResidentService(options);
  assert.equal(service.stats().seconds, 3.5);
  assert.equal(service.stats().skippedSeconds, 7);
  await service.close();
});

test('corrupt internal traffic state is discarded', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'resident-corrupt-'));
  t.after(() => rm(dir, {recursive: true, force: true}));
  const graphPath = join(dir, 'graph.gz'), statePath = join(dir, 'state.json');
  const edge = {id: 0, from: 0, to: 0, length: 10, speed: 1, x: 0, z: 0, endX: 10, endZ: 0};
  await writeFile(graphPath, gzipSync(JSON.stringify({version: 1, edges: [edge]})));
  const options = {graphPath, statePath, count: 1, autoStart: false};
  let service = await openResidentService(options);
  await service.close();
  const {readFile} = await import('node:fs/promises');
  const snapshot = JSON.parse(await readFile(statePath, 'utf8'));
  snapshot.state.vehicles[0].edgeId = 999;
  await writeFile(statePath, JSON.stringify(snapshot));
  let errors = 0;
  service = await openResidentService({...options, onError() { errors++; }});
  assert.equal(service.stats().count, 1);
  assert.equal(errors, 1);
  await service.close();
});

test('scheduled traffic checkpoints running and parked duties across restart', async t => {
  const dir=await mkdtemp(join(tmpdir(),'resident-duty-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const graphPath=join(dir,'graph.gz'), statePath=join(dir,'state.json');
  const graph={version:1,edges:[
    {id:0,way:1,from:0,to:1,x:0,z:0,endX:100,endZ:0,length:100,speed:10},
    {id:1,way:1,from:1,to:0,x:100,z:0,endX:0,endZ:0,length:100,speed:10},
  ],busRoutes:[{line:'Metlink 21',direction:'a',edges:[0],departures:[28801]},
    {line:'Metlink 21',direction:'b',edges:[1],departures:[28802]}],
    freightRoutes:[{type:'containertruck',edges:[0],departures:[28803]}],
    commutes:[{out:[0],back:[1],depart:28804,returnAt:29000}]};
  await writeFile(graphPath,gzipSync(JSON.stringify(graph)));
  let time=0;
  const options={graphPath,statePath,count:8,now:()=>time,autoStart:false};
  let service=await openResidentService(options);
  for (time=1000;time<=5000;time+=1000) service.tick();
  time=5000;
  await service.checkpoint();
  const before=service.near(0,0,1000,100);
  assert.ok(before.length>0);
  await service.close();
  service=await openResidentService(options);
  assert.deepEqual(service.near(0,0,1000,100),before);
  for (time=6000;time<=30000;time+=1000) service.tick();
  time=30000;
  await service.close();
  service=await openResidentService(options);
  assert.equal(service.stats().seconds,30);
  assert.ok(service.stats().parked>0);
  await service.close();
});

test('route continuations are bounded and use the requested leg independently of public progress',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'resident-anchor-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const graphPath=join(dir,'graph.gz'),statePath=join(dir,'state.json');
  const edges=Array.from({length:30},(_,id)=>({id,from:id,to:id+1,way:id+100,
    x:id*200,z:0,endX:id*200+200,endZ:0,layer:id%2,speed:10,length:200}));
  const out=edges.slice(0,15).map(e=>e.id),back=edges.slice(15).map(e=>e.id);
  await writeFile(graphPath,gzipSync(JSON.stringify({version:1,edges,
    busRoutes:[{line:'Metlink 3',direction:'b',edges:out,stops:[3],departures:[28801]}],
    commutes:[{out,back,depart:30000,returnAt:57000}]})));
  let time=0;
  const service=await openResidentService({graphPath,statePath,count:2,autoStart:false,now:()=>time});
  time=1000;
  service.tick();
  const [bus]=service.near(0,0,100,8);
  assert.equal(bus.serviceId,'Metlink 3/b/0/28801');
  assert.ok(bus.ahead.some(a=>a.stop&&a.index===2));
  assert.equal(bus.destination.way,114);
  const request={id:1,leg:1,after:9,tripId:7};
  const ext=service.extensions(Array(24).fill(request));
  assert.equal(ext.length,12);
  assert.equal(ext[0].ahead.at(-1).way,129);
  assert.equal(ext[0].ahead.at(-1).terminal,true);
  assert.deepEqual(service.extensions([{},null,{...request,leg:5},{...request,after:-1}]),[]);
  assert.deepEqual(service.near(0,0,100,8),[bus]);
  await service.close();
});

test('two writers cannot overwrite the same checkpoint and startup failures release ownership',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'resident-owner-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const graphPath=join(dir,'graph.gz'),statePath=join(dir,'state.json');
  const options={graphPath,statePath,count:0,autoStart:false};
  await assert.rejects(openResidentService(options),{code:'ENOENT'});
  await writeFile(graphPath,gzipSync(JSON.stringify({version:1,edges:[]})));
  const first=await openResidentService(options);
  await assert.rejects(openResidentService(options),/already in use/);
  await Promise.all([first.close(),first.close()]);
  const second=await openResidentService(options);
  await second.close();
});
