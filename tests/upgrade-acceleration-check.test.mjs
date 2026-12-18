import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../verify.js',import.meta.url),'utf8');
const helper=source.slice(source.indexOf('function upgradeAccelerationCheck('),source.indexOf('function upgradeNoRegressionTest('));
const check=vm.runInNewContext(helper+'\nupgradeAccelerationCheck');

test('measurable acceleration retains the one-percent time regression limit',()=>{
  assert.equal(check(10,10.1,null,null).ok,true);
  assert.equal(check(10,10.101,100,200).ok,false);
  for(const value of [null,undefined,NaN,Infinity,0,-1])assert.equal(check(10,value,5,8).ok,false);
});

test('speed-limited stock vehicles retain a measurable launch-speed regression check',()=>{
  const result=check(null,9,5,5.1);
  assert.equal(result.ok,true);
  assert.equal(result.metric,'3s 起步末速');
  assert.equal(check(null,null,5,4.95).ok,true);
  assert.equal(check(null,null,5,4.949).ok,false);
  assert.equal(check(null,9,5,4.949).ok,false);
  for(const value of [null,undefined,NaN,Infinity,0,-1]){
    assert.equal(check(null,null,5,value).ok,false);
    assert.equal(check(null,9,value,8).ok,false);
  }
  assert.equal(check(NaN,9,5,8).ok,false);
});
