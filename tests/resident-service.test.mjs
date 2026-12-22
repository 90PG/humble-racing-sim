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
