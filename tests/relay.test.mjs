import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';

test('relay completes static errors and stays available for multiplayer', {timeout:10000}, async t=>{
  const child=spawn(process.execPath,['server/relay.mjs','tests'],{env:{...process.env,PORT:'0'}});
  t.after(()=>child.kill());
  const [line]=await once(child.stdout,'data');
  const host='127.0.0.1:'+String(line).match(/ready on :(\d+)/)[1];
  for(const [path,status] of [['/%E0%A4%A',400],['/absent',404],['/relay.test.mjs',200],['/healthz',200]]){
    const res=await fetch('http://'+host+path,{signal:AbortSignal.timeout(2000)});
    assert.equal(res.status,status);
    assert.ok(await res.text());
  }
  const ws=new WebSocket('ws://'+host+'/ws');
  t.after(()=>ws.close());
  await once(ws,'open');
  ws.send(JSON.stringify({t:'create'}));
  const [reply]=await once(ws,'message');
  assert.equal(JSON.parse(reply.data).t,'created');
});
