import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('GC8 EJ20 exhausts preserve the full Revforge grid and have distinct, audible loops',()=>{
  const {vehicles,engines}=JSON.parse(readFileSync(new URL('../src/audio/revforge-banks.json',import.meta.url)));
  assert.deepEqual([vehicles.gc8wrx,vehicles.gc8sti,vehicles.gc8r],['EJ207-GC8-WRX','EJ207-GC8','EJ207-GC8']);
  const banks=[engines.EJ207,engines[vehicles.gc8wrx],engines['EJ207-GC8']];
  const grid=bank=>bank.clips.map(([rpm,load,pcm])=>[rpm,load,Buffer.from(pcm,'base64').length]);
  for(const bank of banks.slice(1))assert.deepEqual(grid(bank),grid(banks[0]));
  for(const i of banks[0].clips.keys()){
    const waveforms=banks.map(bank=>bank.clips[i][2]);
    assert.equal(new Set(waveforms).size,3);
    for(const pcm of waveforms)assert.ok(Buffer.from(pcm,'base64').some(byte=>byte!==0));
  }
});
