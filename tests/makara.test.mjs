import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {makaraTrails} from '../src/js/world/terrain/makara-trails.mjs';
import {makaraTile} from '../src/js/presentation/three-renderer/makara-mesh.mjs';
import {layout} from '../tools/makara/layout.mjs';
import {sources} from '../tools/makara/sources.mjs';

const data=vm.runInNewContext(fs.readFileSync('src/data/nz-makara.js','utf8')+';NZ_MAKARA');
const report=JSON.parse(fs.readFileSync('reference/makara-peak/coverage.json'));
const park=makaraTrails(data);
const close=(a,b,tolerance=.001)=>assert.ok(Math.abs(a-b)<tolerance,a+' ≠ '+b);

test('Every WCC part is covered or explicitly excluded, including newer Gnarleys',()=>{
  const source=sources(),plan=layout(source);
  const indices=(key,which)=>plan[which].filter(s=>s.source===key);
  for(const [id,f] of source.council){
    for(const [part,points] of f.geometry.paths.entries()){
      const key=id+'.'+part,rows=indices(key,'sections'),shared=indices(key,'shared');
      if(plan.excluded.some(s=>s.source===key)){assert.equal(rows.length,0);continue}
      assert.ok(rows.length,key+' omitted');
      const coverage=new Uint8Array(points.length-1);
      for(const s of rows.concat(shared))for(let i=s.begin;i<s.end;i++)coverage[i]++;
      for(const [i,n] of coverage.entries())assert.equal(n,1,key+' at source edge '+i);
    }
  }
  assert.equal(plan.excluded.length,2);
  const gnar=park.trails.find(t=>t.id==='36452.0');
  assert.equal(gnar.name,'Gnarleys');assert.equal(gnar.grade,5);
  assert.equal(report.sections.find(t=>t.id===gnar.id).sourceName,'Gnarlies');
});

test('All profiles are finite, unique and match the coverage audit',()=>{
  assert.equal(park.trails.length,212);
  let total=0,stations=0;
  for(const t of park.trails){
    assert.ok([...t.p,...t.sections].every(Number.isFinite),t.id);
    for(let i=1;i<t.count;i++){
      const d=Math.hypot(t.p[i*3]-t.p[i*3-3],t.p[i*3+2]-t.p[i*3-1]);
      assert.ok(d>.02&&d<2.5,t.id+' bad spacing '+d);
    }
    close(t.metres.at(-1),t.length,.006);
    assert.equal(t.count,report.sections.find(r=>r.id===t.id).stations);
    assert.ok(t.width>0&&t.width<=3.2);
    total+=t.length;stations+=t.count;
  }
  close(total,report.stats.planMetres,.02);
  assert.equal(stations,report.stats.stations);
  assert.equal(park.segments.length,stations-park.trails.length);
});

test('The 234 explicit junctions have one shared XYZ and connect the park',()=>{
  assert.equal(park.junctions.size,234);
  for(const t of park.trails)for(const [i,id] of t.pins){
    const p=park.junctions.get(id);
    close(t.p[i*3],p.x,.000001);close(t.p[i*3+1],p.y,.000001);close(t.p[i*3+2],p.z,.000001);
    assert.ok(p.routes.size>=2);
  }
  const seen=new Set(),queue=[park.trails[0]];
  while(queue.length){
    const t=queue.pop();if(seen.has(t))continue;
    seen.add(t);for(const [,id] of t.pins)queue.push(...park.junctions.get(id).routes);
  }
  assert.equal(seen.size,park.trails.length);
});

test('Only the December Leaping Lizard control line is provisional',()=>{
  const lines=park.trails.filter(t=>t.provisional);
  assert.equal(lines.length,1);
  assert.equal(lines[0].id,'dec-2026');assert.equal(lines[0].grade,4);
  assert.ok(lines[0].length>640&&lines[0].length<680);
  assert.ok(park.trails.find(t=>t.id==='35654.0').name==='Track 7');
  assert.equal(park.trails.filter(t=>t.inferred).length,8);
  assert.ok(park.trails.some(t=>t.pendingName));
});

test('Directions, parallel options and known shared centreline stay distinct',()=>{
  const get=id=>park.trails.find(t=>t.id===id);
  const miro0=get('1169.0'),miro1=get('1169.0.109');
  assert.equal(miro0.dir,'both');assert.equal(miro0.priority,'down');
  assert.equal(miro1.dir,'up');assert.ok(miro1.p.at(-2)>miro1.p[1]);
  assert.equal(get('898.0').dir,'both');assert.equal(get('930.0').dir,'up');
  assert.equal(get('123.8').grade,5);assert.equal(get('123.7').grade,4);
  assert.equal(get('14838.0').dir,'unknown');
  assert.equal(get('1196.0.34').also,'Nikau Valley');
  assert.ok(!get('560.0').bridges.length);
  const a=get('1528.0'),b=get('1528.0.326');
  assert.equal(a.name,'Starfish');assert.equal(b.name,'Ridgeline Extension');
});

test('Thirteen structures retain deck height independently of bare earth',()=>{
  assert.equal(park.bridges.length,13);
  const ids=new Set(park.bridges.map(b=>b.way));assert.equal(ids.size,13);
  for(const b of park.bridges){
    assert.ok(b.from<b.to&&b.to<b.trail.count);
    assert.ok(!b.trail.pins.some(([i])=>i>b.from&&i<b.to));
  }
  const swing=park.bridges.find(b=>b.way===484163269),t=swing.trail;
  close(t.metres[swing.to]-t.metres[swing.from],72,.08);
  const i=(swing.from+swing.to)>>1,x=t.p[i*3],y=t.p[i*3+1],z=t.p[i*3+2],ground=park.dem.height(x,z,NaN);
  assert.ok(y-ground>15);
  close(park.height(x,z,ground,y),y+.025,.03);
  assert.ok(park.height(x,z,ground,ground)<y-10,'bridge pulls up the valley');
  const over=park.bridges.find(b=>b.way===1331486738),u=over.trail;
  // At the actual crossing both trails occupy the same horizontal point.
  const mid=((over.from+over.to)>>1)*3;
  const low=park.nearest(u.p[mid],u.p[mid+2],1,390,'748.0');
  assert.ok(low&&low.distance<low.trail.width/2);
  const top=park.height(low.x,low.z,-1000,u.p[mid+1]);
  const bottom=park.height(low.x,low.z,-1000,low.y);
  assert.ok(top-bottom>2.5);
  close(top,u.p[mid+1],.06);
  close(bottom,low.y,.06);
  assert.equal(park.nearest(low.x,low.z,1,top).id,u.id);
  assert.equal(park.nearest(low.x,low.z,1,bottom).id,'748.0');
});

test('Peak Flow outside line rises through the hairpin after the 700 m mark',()=>{
  const t=park.trails.find(t=>t.id==='985.0');
  const apex=t.metres.findIndex(m=>m>=706);
  for(let i=apex-1;i<=apex+3;i++){
    const k=i*12,p=t.sections;
    // Heading west through this left turn, the north edge is outside.
    assert.ok(p[k+2]<p[k+11]);
    assert.ok(p[k+1]-p[k+10]>.3);
    assert.ok(p[k+1]-p[k+4]>p[k+7]-p[k+10]);
  }
});

test('Physics contact equals every rendered strip triangle, including camber',()=>{
  for(const s of park.segments){
    if(s.id%9)continue;
    park.triangles(s,(p,a,b,c)=>{
      const x=(p[a]+p[b]+p[c])/3,z=(p[a+2]+p[b+2]+p[c+2])/3,y=(p[a+1]+p[b+1]+p[c+1])/3;
      const contact=park.height(x,z,-1000,y);
      assert.ok(contact>=y-.00001&&contact<y+.36,s.trail.id+' tyre triangle '+(contact-y));
    });
  }
});

test('Every segment has one render owner and tile-local Float32 geometry',()=>{
  const [l,n,r,b]=park.bounds,ids=new Set(),labels=[];
  let count=0;
  for(let ix=Math.floor(l/160);ix<=Math.floor(r/160);ix++)for(let iz=Math.floor(n/160);iz<=Math.floor(b/160);iz++){
    const tile=makaraTile(park,ix,iz);if(!tile)continue;
    count+=tile.count;labels.push(...tile.labels);
    for(const g of [tile.soil,tile.structures]){
      assert.equal(g.pos.length,g.color.length);
      if(g.uv.length)assert.equal(g.uv.length,g.pos.length/3*2);
      for(const i of g.index)assert.ok(i>=0&&i<g.pos.length/3);
      for(let j=0;j<g.pos.length;j+=3){
        const [x,y,z]=g.pos.slice(j,j+3);
        assert.ok(Number.isFinite(x+y+z));
        assert.ok(Math.abs(x)<166&&Math.abs(z)<166);
        close(Math.fround(x),x,.00002);close(Math.fround(z),z,.00002);
      }
      for(const row of g.routes)ids.add(row.id);
    }
  }
  assert.equal(count,park.segments.length);
  assert.equal(ids.size,park.trails.length);
  assert.ok(labels.length>50);
});

test('Far-away queries preserve the country and trail surfaces stay off motor roads',()=>{
  assert.equal(park.height(0,0,123,0),123);
  assert.equal(park.surface(0,0,'tarmac',0),'tarmac');
  assert.equal(park.nearest(0,0),null);
  assert.equal(park.fine(0,0),false);
  assert.equal(park.clear(0,0),true);
  const t=park.trails.find(t=>t.id==='1161.0'),i=314*3;
  assert.equal(park.surface(t.p[i],t.p[i+2],'tarmac',t.p[i+1]),'gravel');
  assert.equal(park.surface(t.p[i],t.p[i+2],'tarmac',t.p[i+1],2),'tarmac');
  const hit=park.nearest(t.p[i],t.p[i+2],2,t.p[i+1],t.id);
  const pose=park.pose(hit);
  close(pose.point.y,hit.y+.025);
  assert.equal(pose.trail,t.id);
});

test('Search aliases include macrons, the new name and explicitly labelled draft',()=>{
  for(const [query,id] of [['Gnarleys','36452.0'],['Gnarlies','36452.0'],['Supa Kanuka','32067.0'],['Leaping Lizard','725.0']]){
    assert.ok(park.search(query,160000,-21000).some(t=>t.trail===id),query);
  }
  assert.ok(park.search('马卡拉',160000,-21000).length);
  assert.ok(park.search('Leaping Lizard',160000,-21000).some(t=>t.label.includes('2026')));
});


test('LINZ canopy spans the network, with both bare ridges and native bush',()=>{
  assert.equal(data.version,2);
  assert.equal(park.dem.cover(0,0),null);
  let bare=0,trees=0;
  for(const {a:{x,z}} of park.segments){
    assert.equal(park.dem.weight(x,z),1);
    const height=park.dem.cover(x,z);
    assert.ok(Number.isFinite(height)&&height>=0&&height<=30);
    if(height<.5)bare++;
    if(height>4)trees++;
  }
  assert.ok(bare>500&&trees>500);
});

test('Offline exports keep the same trail and structure faces as streaming',async()=>{
  const {makaraSections}=await import('../src/js/presentation/three-renderer/makara-mesh.mjs');
  const expected={tri:0,signs:0},seen=new Set(),spans=new Set();
  const [w,n,e,s]=park.bounds;
  for(let x=Math.floor(w/160);x<=Math.floor(e/160);x++)for(let z=Math.floor(n/160);z<=Math.floor(s/160);z++){
    const tile=makaraTile(park,x,z);
    if(!tile)continue;
    expected.tri+=(tile.soil.index.length+tile.structures.index.length)/3;
    expected.signs+=tile.labels.length;
  }
  const actual={tri:0,signs:0};
  for(const {trail,bridge,geometry,posts,labels} of makaraSections(park,159920,-21200)){
    if(bridge)spans.add(bridge.way);else seen.add(trail.id);
    actual.tri+=(geometry.index.length+(posts?.index.length??0))/3;
    actual.signs+=labels?.length??0;
  }
  assert.deepEqual(actual,expected);
  assert.equal(seen.size,park.trails.length);
  assert.equal(spans.size,park.bridges.length);
});

test('Summit tower feet straddle bare earth and stay off the riding line',async()=>{
  const {makaraSummitTower}=await import('../src/js/presentation/three-renderer/makara-mesh.mjs');
  const {x,z,geometry}=makaraSummitTower();
  assert.ok(park.nearest(x,z,15).distance>6);
  const ground=park.dem.height(x,z);
  close(Math.max(...geometry.pos.filter((_,i)=>i%3===1)),30);
  for(const dx of [-2.1,2.1])for(const dz of [-2.1,2.1]){
    const y=park.dem.height(x+dx,z+dz);
    assert.ok(y>ground-1.6&&y<ground+.35);
  }
});

test('West Wellington starts resolve on the map and the ridge link works both ways',()=>{
  for(const entry of park.entries){
    assert.ok(park.nearest(entry.x,entry.z,1,null,entry.trail),entry.n);
  }
  for(const [name,id] of [['Polhill','1121.0'],['Wrights Hill','562.0'],['Zealandia','1190.0']]){
    const hit=park.search(name,160000,-21000).find(t=>t.trail===id);
    assert.ok(hit&&hit.area.includes(name),name);
  }
  const byId=new Map(park.trails.map(t=>[t.id,t]));
  const graph=new Map([...park.junctions.keys()].map(id=>[id,new Set()]));
  for(const t of park.trails){
    const pins=t.pins.map(p=>p[1]);
    for(let i=1;i<pins.length;i++){
      graph.get(pins[i-1]).add(pins[i]);
      if(['both','unknown'].includes(t.dir))graph.get(pins[i]).add(pins[i-1]);
    }
  }
  for(const [a,b] of [['563.0','1121.0'],['1121.0','563.0'],['563.0','8833.0'],['8833.0','563.0']]){
    const reached=new Set(byId.get(a).pins.map(p=>p[1]));
    for(const id of reached)for(const next of graph.get(id))reached.add(next);
    assert.ok(byId.get(b).pins.some(p=>reached.has(p[1])),a+' to '+b);
  }
  for(const t of park.trails.filter(t=>t.paved)){
    const i=Math.floor(t.count/2)*3;
    assert.equal(park.surface(t.p[i],t.p[i+2],'tarmac',t.p[i+1]),'tarmac');
  }
});

test('Skyline is continuous from the saddle across Kaukau to Erlestoke Crescent',()=>{
  const get=id=>park.trails.find(t=>t.id===id+'.0');
  const chain=[1330,1464,1336,9235,7631,9234,32442,32043,1471,8833].map(get);
  for(const [i,t] of chain.entries()){
    assert.equal(t.dir,'both');
    assert.ok(!t.inferred&&!t.provisional);
    if(i)for(let k=0;k<3;k++)close(t.p[k],chain[i-1].p.at(k-3),1e-6);
  }
  close(chain.reduce((sum,t)=>sum+t.length,0),19310.11,.02);
  close(get(1336).p[1],422.57,.2);
  for(const [term,number] of [['Mākara Saddle',1330],['Kaukau',1336],['Johnsonville',32041],
    ['Ohariu Valley',603],['Churton Park',8833],['Erlestoke Crescent',8833]]){
    const t=get(number),entry=park.search(term,0,0).find(row=>row.trail===t.id);
    assert.ok(entry,term);
    if(![8833,603,32041].includes(number))continue;
    const hit=park.nearest(entry.x,entry.z,1,null,t.id);
    const {yaw}=park.pose(hit);
    assert.ok(Math.sin(yaw)*hit.s.dx+Math.cos(yaw)*hit.s.dz<0);
  }
  for(const [branch,main] of [[603,32043],[32041,32442],[8834,8833]])
    assert.deepEqual(get(branch).p.slice(0,3),get(main).p.slice(0,3));
});
