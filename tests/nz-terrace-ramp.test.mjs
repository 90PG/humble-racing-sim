import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
const file=path=>readFileSync(new URL('../'+path,import.meta.url));
const source=path=>file('src/js/world/'+path+'.js').toString();
const wellington=source('road-network/061-wellington');
const correct=new Function(wellington.slice(wellington.indexOf('function wellingtonMotorwayDecks'))+
  ';return wellingtonMotorwayDecks')();

test('The Terrace left slip road has one continuous grade and retains both junctions',()=>{
  const {roads}=JSON.parse(gunzipSync(file('src/data/wellington.gz')));
  const rows=roads.filter(r=>[1124921993,1124921995].includes(r[0]));
  const [a,b]=rows.map(r=>r[7]);
  const ends=[a[2],b.at(-2)],before=structuredClone(rows);
  correct(rows);
  assert.deepEqual([a[2],b.at(-2)],ends);
  assert.equal(a.at(-2),b[2]);
  for(const [j,p] of [a,b].entries()){
    for(let i=0;i<p.length;i++)if(i%4!==2)assert.equal(p[i],before[j][7][i]);
    for(let i=4;i<p.length;i+=4){
      const grade=(p[i+2]-p[i-2])/Math.hypot(p[i]-p[i-4],p[i+1]-p[i-3]);
      assert.ok(grade<0&&grade>-.01);
    }
  }
});

test('The four surveyed Terrace nodes draw two paired lines once on the road surface',()=>{
  const data=JSON.parse(gunzipSync(file('maps/nz-detail-wellington.gz')));
  const points=Object.values(data.tiles).flatMap(t=>t[3]||[]).filter(([x,z])=>Math.hypot(x-165125,z+22118)<25);
  assert.equal(points.length,4);
  const tile=source('streaming/212-stream-tile');
  const code=tile.slice(tile.indexOf('function terraceCrossingLines'),tile.indexOf('  if(!pos.length)return;',tile.indexOf('function surveyedCrossings')));
  const height=(x,z)=>30+(x-165125)*.01+(z+22118)*.015;
  const draw=new Function('game','samplesNear','nextInRoad','cityOuterHalfWidth','roadTri',
    code+'return {pos,index}};return surveyedCrossings')(
      {track:{nation:'nz',samples:[{p:{y:30},w:7},{}]}},()=>[0],()=>1,()=>4,height);
  const origin={x0:165120,z0:-22240};
  const {pos,index}=draw(origin,points);
  assert.deepEqual(draw(origin,points.slice(0,1)),{pos,index});
  assert.equal(pos.length/6-index.length/6,4);
  for(let i=0;i<pos.length;i+=6){
    assert.ok(Math.abs(Math.hypot(pos[i]-pos[i+3],pos[i+2]-pos[i+5])-.15)<1e-6);
    assert.ok(Math.abs(pos[i+1]-height(pos[i]+origin.x0,pos[i+2]+origin.z0)-.026)<1e-6);
  }
});
