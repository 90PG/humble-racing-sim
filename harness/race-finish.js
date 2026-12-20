#!/usr/bin/env node
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const R = require('../src/js/application/runtime.mjs');
const context = vm.createContext({ assert, RallyRuntime:R, t:R.t, tOr:R.tOr, trName:R.trName, setTimeout() {} });
for (const file of ['src/js/application/race/465-rivals.js', 'src/js/application/race/480-race.js', ]) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), context, { filename: file });
}

vm.runInContext(`
const elements = new Map();
const $ = id => {
  if (!elements.has(id)) elements.set(id, { classList: { add() {} } });
  return elements.get(id);
};
let closed=0,resumed=0;
function menuShow(next){assert.equal(next,null);closed++}
const fmt = String, netEsc = String, stageDef = { tag: 'Test' }, audio = { beep() {}, resume(){resumed++} };
const car = { speed: 20, topSpeed: 20, trackIndex: 0 };
const track = { length: 100, samples: [{ length: 0 }] };
const CAR_SPECS = { gt: { tag: 'GT' } }, settings = { car: 'gt' };
const game = {car,track,stageDef,audio}, net = { on: false, id: 0 }, race = makeRace();
game.race=race;
let sent = null;
function netMyName() { return 'Player'; }
function netSendFinish(rows) { sent = rows; }

function start(opponent, player = {}) {
  const rival = {
    name: 'Opponent', progress: 95, started: true, finishTime: null,
    car: { speed: 20, spec: { tag: 'OPP' } }, ...opponent
  };
  const rivals = game.rivals = { list: [rival], raceLaps: 1 };
  Object.assign(race, {
    rivals, state: 'racing', lap: 2, raceLaps: 1, time: 10,
    playerFin: null, finishDeadline: null, finalRows: null, ...player
  });
  return rival;
}

start({ finishTime: 8 });
race.updateRaceFinish();
assert.equal(race.state, 'finished');
assert.equal(race.finalRows[1].fin, 10);
assert.equal($('final-time').textContent, '10');

const stopped = start({ started: false, progress: -5, car: { speed: 0, spec: { tag: 'OPP' } } });
race.updateRaceFinish();
assert.equal(race.state, 'racing');
assert.equal(race.playerFin, 10);
race.time = 130;
race.updateRaceFinish();
assert.equal(race.state, 'finished');
assert.equal(stopped.finishTime, null);
assert.equal(race.finalRows[1].txt, '未发车');

Object.assign(net, { on: true, role: 'host', id: 1 });
const disconnected = start({ peer: 2, disconnected: true });
race.updateRaceFinish();
assert.equal(race.state, 'finished');
assert.ok(disconnected.finishTime > 10);
assert.equal(disconnected.settled, true);
assert.equal(sent, race.finalRows);

Object.assign(net, { role: 'guest', id: 2 });
start({ peer: 1, remote: true });
race.updateRaceFinish();
assert.equal(race.state, 'racing');
assert.equal(race.playerFin, 10);
race.state = 'paused';
race.finishRace(sent);
assert.equal(race.state, 'finished');
assert.equal(race.finalRows, sent);
assert.equal(closed,1);
assert.equal(resumed,1);
race.finishRace(sent);
assert.equal(closed,1);
assert.equal($('final-time').textContent, String(disconnected.finishTime));
`, context);
console.log('完赛流程通过：玩家最后冲线、未发车超时、联机对手掉线、客机等待房主结算');
