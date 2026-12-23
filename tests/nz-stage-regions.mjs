// Check the shipped NZ road data and the relay's on-demand navigation tiles
// against the independent static build path. No public server is contacted.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {routeTiles} from '../tools/nz-route-tiles.mjs';

assert.ok(process.env.BASE,'set BASE to a local New Zealand release');
const base=resolve(process.env.BASE);
const {prefectures}=JSON.parse(readFileSync(new URL('../tools/nz-regions.json',import.meta.url),'utf8'));
const index=JSON.parse(readFileSync(resolve(base,'nav-index.json'),'utf8'));
assert.deepEqual(Object.keys(index).sort(),prefectures.map(r=>r.id).sort());
const server=spawn(resolve(base,'start.sh'),[],{
  env:{...process.env,RELAY_HOST:'127.0.0.1',PORT:'0'}
});
server.stderr.pipe(process.stderr);
const report={regions:[],roadBytes:0,navigationBytes:0,tiles:0};
try{
  const [line]=await once(server.stdout,'data',{signal:AbortSignal.timeout(30000)});
  const port=String(line).match(/ready on :(\d+)/)?.[1];
  assert.ok(port);
  async function asset(name){
    const res=await fetch('http://127.0.0.1:'+port+'/data/'+name,{
      redirect:'error',signal:AbortSignal.timeout(30000)
    });
    assert.equal(res.status,200,name);
    assert.equal(res.headers.get('content-encoding'),null,name);
    const bytes=Buffer.from(await res.arrayBuffer());
    assert.equal(bytes.length,Number(res.headers.get('content-length')),name);
    return bytes;
  }
  for(const {id} of prefectures){
    const bytes=await asset('nz-'+id+'.gz');
    const raw=gunzipSync(bytes);
    assert.equal(raw.toString('ascii',0,4),'RCPK',id);
    assert.equal(JSON.parse(raw.toString('utf8',12,12+raw.readUInt32LE(8))).id,id);
    const refs=[];
    // Omitting saveIndex decodes the full region without the compact lookup.
    routeTiles(bytes,(i,block)=>{refs[i]=block;return i});
    assert.ok(refs.length>0,id);
    assert.equal(refs.length,index[id].tiles.length,id);
    for(const [i,ref] of refs.entries()){
      const name='nav/'+id+'-'+i+'.gz';
      const tile=await asset(name);
      assert.ok(tile.equals(ref),'navigation differs from static route tile '+name);
      report.navigationBytes+=tile.length;
    }
    report.regions.push({id,tiles:refs.length,bytes:bytes.length});
    report.roadBytes+=bytes.length;
    report.tiles+=refs.length;
  }
  console.log(JSON.stringify(report));
}finally{
  server.kill('SIGTERM');
}
