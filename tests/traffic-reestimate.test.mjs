import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createTrafficReestimateQueue} from '../src/js/world/road-network/traffic-reestimate.mjs';

test('incident re-estimation is deduplicated, budgeted, and cooled down',()=>{
  const q=createTrafficReestimateQueue({cooldown:10,max:3}),seen=[];
  assert.equal(q.enqueue('a',()=>{seen.push('a');return {route:[1,2]}},0),true);
  assert.equal(q.enqueue('a',()=>({route:[9]}),0),false);
  assert.equal(q.enqueue('b',()=>{seen.push('b');return {route:[3]}},0),true);
  assert.equal(q.enqueue('c',()=>({reason:'blocked'}),0),true);
  assert.equal(q.enqueue('d',()=>({route:[4]}),0),false);
  assert.deepEqual(q.drain(1,1),[{id:'a',route:[1,2]}]);
  assert.deepEqual(q.drain(4,1),[{id:'b',route:[3]},{id:'c',route:null,reason:'blocked'}]);
  assert.equal(q.enqueue('a',()=>({route:[5]}),5),false);
  assert.equal(q.enqueue('a',()=>({route:[5]}),11),true);
  assert.deepEqual(q.drain(1,11),[{id:'a',route:[5]}]);
  assert.deepEqual(seen,['a','b']);
});
