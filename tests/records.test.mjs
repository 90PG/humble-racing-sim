import test from 'node:test';
import assert from 'node:assert/strict';
import {createPersonalBests} from '../src/js/infrastructure/storage/personal-bests.mjs';

function setup(){
  const data=new Map();
  const storage={
    get length(){return data.size},
    key:i=>[...data.keys()][i],
    getItem:k=>data.get(k)??null,
    setItem:(k,v)=>data.set(k,v),
    removeItem:k=>data.delete(k)
  };
  const book=createPersonalBests({
    storage:()=>storage,stageFor:id=>({real:id==='track',km:id==='long'}),
    upgradesFor:car=>car==='tuned'?{p:2}:undefined
  });
  return {book,storage,data};
}
const run=['track',73,'tuned'];
const points=[[0,1,2,3,0],[.2,2,3,4,0],[.4,3,4,5,.123456]];

test('time, splits and rounded replay share the same car and stage key',()=>{
  const {book}=setup();
  assert.equal(book.key('best',...run),'feichi3.v2.circuit.best.track.73.tuned.up2w0b0l0s0');
  assert.equal(book.save(...run,12,[4,12],points),true);
  assert.equal(book.time(...run),12);
  assert.deepEqual(book.splits(...run),[4,12]);
  assert.equal(book.trajectory(...run)[2][4],.123);
  assert.equal(points[2][4],.123456);
  assert.equal(book.time('track',73,'stock'),null);
});

test('failed primary writes keep old scores and secondary failures never replay a stale run',()=>{
  const {book,storage}=setup();
  book.save(...run,12,[12],points);
  const write=storage.setItem;
  storage.setItem=()=>{throw Error('quota')};
  assert.equal(book.save(...run,10,[10],null),false);
  assert.equal(book.time(...run),12);
  assert.deepEqual(book.splits(...run),[12]);
  assert.ok(book.trajectory(...run));
  storage.setItem=(k,v)=>{
    if(!k.includes('.best.'))throw Error('quota');
    write(k,v);
  };
  assert.equal(book.save(...run,10,[10],points),true);
  assert.equal(book.time(...run),10);
  assert.equal(book.trajectory(...run),null);
  assert.equal(book.splits(...run),null);
});

test('invalid times, malformed points and reversed timestamps never reach the HUD',()=>{
  const {book,data}=setup();
  data.set(book.key('best',...run),'Infinity');
  data.set(book.key('splits',...run),'[1,null]');
  assert.equal(book.time(...run),null);
  assert.equal(book.splits(...run),null);
  for(const json of ['[null,null,null]',JSON.stringify([...points].reverse()),'{']){
    data.set(book.key('traj',...run),json);
    assert.equal(book.trajectory(...run),null);
    assert.equal(book.splits(...run),null);
  }
});

test('seed pruning is confined to random layouts and matches the full seed',()=>{
  const {book,data}=setup();
  for(const id of ['ss','track','long','ss2']){
    for(const seed of [10,100])book.save(id,seed,'tuned',24,[24],points);
  }
  book.prune('ss',10);
  assert.equal(data.size,21);
  assert.equal(book.time('ss',100,'tuned'),null);
  assert.equal(book.time('ss',10,'tuned'),24);
});
