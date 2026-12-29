import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {createRequire} from 'node:module';
const {PackedCache}=createRequire(import.meta.url)('../tools/nz-packed-dem-cache.cjs');

test('range cache survives disconnect and rejects obsolete or damaged data',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nz-packed-cache-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  let tag='"one"',requests=0;
  const server=http.createServer((req,res)=>{
    requests++;const data=Buffer.from(tag==='"one"'?'0123456789':'abcdefghij');
    if(req.method==='HEAD'){res.writeHead(200,{'etag':tag,'content-length':data.length});res.end();return}
    const m=/bytes=(\d+)-(\d+)/.exec(req.headers.range||'');
    if(req.headers['if-match']!==tag){res.writeHead(412);res.end();return}
    const a=Number(m[1]),b=Math.min(Number(m[2]),data.length-1);
    res.writeHead(206,{'etag':tag,'content-range':`bytes ${a}-${b}/${data.length}`});res.end(data.subarray(a,b+1));
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url=`http://127.0.0.1:${server.address().port}/tile`,file=path.join(dir,'cache.sqlite');
  let c=new PackedCache(file),source=await c.source(url);
  assert.equal((await c.range(url,source,2,4)).toString(),'2345');
  assert.equal((await c.range(url,source,2,4)).toString(),'2345');
  assert.equal(c.hits,1);assert.equal(requests,2);c.close();
  c=new PackedCache(file,{offline:true});source=await c.source(url);
  assert.equal((await c.range(url,source,2,4)).toString(),'2345');
  await assert.rejects(c.range(url,source,0,2),/not cached/);c.close();
  tag='"two"';c=new PackedCache(file);source=await c.source(url);
  assert.equal((await c.range(url,source,2,4)).toString(),'cdef');
  c.db.prepare('UPDATE ranges SET data=? WHERE url=? AND etag=?').run(Buffer.from('xxxx'),url,source.etag);
  await assert.rejects(c.range(url,source,2,4),/Corrupt cached range/);c.close();
  await new Promise(resolve=>server.close(resolve));
});
