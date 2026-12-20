import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRoadChallenge} from '../src/js/application/driver/road-challenge.mjs';

test('two human drivers and a racing AI receive separate start-to-finish times',()=>{
  const challenge=createRoadChallenge({duration:60});
  assert.equal(challenge.start({round:4,id:'harbour-sprint',participants:['1','2'],ai:1}),true);
  assert.equal(challenge.start({round:5,participants:['1','2'],ai:1}),false);
  assert.equal(challenge.startParticipant('1'),true);
  assert.equal(challenge.startParticipant('1'),false);
  assert.equal(challenge.join('3'),'next');
  assert.equal(challenge.join('3'),'next');
  challenge.tick(12);
  assert.equal(challenge.finishParticipant('1'),true);
  assert.equal(challenge.startParticipant('2'),true);
  challenge.tick(3);
  assert.equal(challenge.finishParticipant('2'),true);
  challenge.tick(2);
  assert.equal(challenge.finishParticipant('ai-1'),true);
  const state=challenge.state();
  assert.equal(state.phase,'finished');
  assert.equal(state.id,'harbour-sprint');
  assert.deepEqual(state.results.map(row=>[row.id,row.ai,row.time]),[
    ['1',false,12],['2',false,3],['ai-1',true,17]
  ]);
  assert.deepEqual(state.waiting,['3']);
});

test('late participants wait for the next round and cannot affect active results',()=>{
  const challenge=createRoadChallenge();
  assert.equal(challenge.join('3'),false);
  challenge.start({round:9,participants:['1','2'],ai:1});
  assert.equal(challenge.join('3'),'next');
  challenge.startParticipant('1');challenge.tick(10);
  assert.equal(challenge.finishParticipant('3'),false);
  assert.equal(challenge.state().results.length,0);
  assert.deepEqual(challenge.state().waiting,['3']);
});

test('timeout ends challenge timing while social traffic keeps its own state',()=>{
  const social=[{id:77,type:'bus',stop:'Lambton Quay',haltUntil:50}];
  const challenge=createRoadChallenge({duration:5});
  challenge.start({round:9,participants:['1','2'],ai:1});
  challenge.tick(5);
  assert.equal(challenge.state().finishReason,'timeout');
  assert.deepEqual(social,[{id:77,type:'bus',stop:'Lambton Quay',haltUntil:50}]);
  assert.equal(challenge.finishParticipant('1'),false);
});
