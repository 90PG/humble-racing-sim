import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {makaraTrails} from '../src/js/world/terrain/makara-trails.mjs';
import {makaraTile} from '../src/js/presentation/three-renderer/makara-mesh.mjs';
import {layout} from '../tools/makara/layout.mjs';
import {sources} from '../tools/makara/sources.mjs';

const data=vm.runInNewContext(fs.readFileSync('src/data/nz-makara.js','utf8')+fs.readFileSync('src/data/nz-makara-terrain.js','utf8')+';NZ_MAKARA');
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
  assert.equal(park.trails.length,669);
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

test('The 647 explicit junctions have one shared XYZ and connect the park',()=>{
  assert.equal(park.junctions.size,647);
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
  assert.equal(park.trails.filter(t=>t.inferred).length,27);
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
    // Sampled shoulder relief varies through the turn. This range is a
    // regression check on the estimate, not a measured wall height.
    const rise=p[k+1]-p[k+10];
    assert.ok(rise>.28&&rise<.45);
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
  for(const [a,b] of [['563.0','1121.0'],['1121.0','563.0'],['563.0','8833.0'],['8833.0','563.0'],
    ['563.0','964.0'],['964.0','563.0'],['563.0','1220.0'],['1220.0','563.0'],
    ['563.0','702.0'],['702.0','563.0'],['919.0','20039.0'],
    ...[88,77,26].flatMap(i=>[['563.0','regional-'+i],['regional-'+i,'563.0']])]){
    const reached=new Set(byId.get(a).pins.map(p=>p[1]));
    for(const id of reached)for(const next of graph.get(id))reached.add(next);
    assert.ok(byId.get(b).pins.some(p=>reached.has(p[1])),a+' to '+b);
  }
  // Check every regional junction from the Skyline exit in both directions.
  const exit=byId.get('8833.0').pins.at(-1)[1];
  const reverse=new Map([...graph.keys()].map(k=>[k,new Set()]));
  for(const [a,next] of graph)for(const b of next)reverse.get(b).add(a);
  for(const edges of [graph,reverse]){
    const seen=new Set([exit]);
    for(const id of seen)for(const next of edges.get(id))seen.add(next);
    for(const t of park.trails.filter(t=>t.id.startsWith('regional-'))){
      for(const [,id] of t.pins)assert.ok(seen.has(id),t.name+' junction '+id);
    }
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
  close(chain.reduce((sum,t)=>sum+t.length,0),19312.80,.02);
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

test('New Wellington starts resolve on their own branch without a trail ID',()=>{
  const ids=new Set([...[88,117,107,77,45,151,18,26,61,28,73].map(i=>'regional-'+i),'964.0','1142.0','900.0','1011.0','1224.0','919.0','32061.0','19.0',
    '23.0','1220.0','20039.0','12838.0','702.0','983.0','1158.0']);
  for(const e of park.entries){
    if(!ids.delete(e.trail))continue;
    const hit=park.nearest(e.x,e.z,.1);
    assert.equal(hit?.id,e.trail,e.n);
    assert.ok(park.search(e.n,e.x,e.z).some(t=>t.trail===e.trail),e.n);
    close(park.pose(hit).point.y,hit.y+.025);
  }
  assert.equal(ids.size,0);
});

test('Expansion covers every selected council path and documents regional LiDAR gaps',()=>{
  const raw=JSON.parse(fs.readFileSync('reference/makara-peak/wcc-expansion.json'));
  const audited=new Map(report.sections.map(s=>[s.source,s]));
  for(const {attributes:a,geometry} of raw.features){
    assert.notEqual(a.walking_only,'Yes');
    for(const [i,line] of geometry.paths.entries()){
      const id=a.OBJECTID+'.'+i,t=audited.get(id);
      assert.ok(t&&t.end>t.begin&&t.end<line.length,id);
      if(![19639,35249].includes(a.OBJECTID))assert.equal(t.end-t.begin,line.length-1,id);
    }
  }
  assert.deepEqual(report.sections.filter(t=>t.regionalPixels&&!t.id.startsWith("regional-")).map(t=>t.id).sort(),
    ['1300.0','2422.0','35249.0','35250.0']);
  assert.equal(park.trails.find(t=>t.id==='bay-out').dir,'traverse');
});

test('Sparse terrain cells share their boundaries along every route',()=>{
  assert.equal(data.terrain.sparse,true);
  const {x,z,step,block}=data.terrain;
  for(const t of park.trails){
    for(let i=0;i<t.count;i+=20){
      const px=t.p[3*i],pz=t.p[3*i+2];
      const edge=(p,origin)=>origin+Math.round((p-origin)/(step*block))*step*block;
      const a=edge(px,x),b=edge(pz,z);
      close(park.dem.height(a-.00001,pz),park.dem.height(a+.00001,pz),.005);
      close(park.dem.height(px,b-.00001),park.dem.height(px,b+.00001),.005);
      close(park.dem.cover(a-.00001,pz),park.dem.cover(a+.00001,pz),.005);
    }
  }
});

test('Regional trails retain OSM direction, grade and short access gaps',()=>{
  const {routes}=JSON.parse(fs.readFileSync('reference/makara-peak/region-osm.json'));
  const regional=report.sections.filter(t=>t.id.startsWith('regional-'));
  assert.equal(regional.length,routes.length-1);
  for(const t of regional){
    const source=routes[Number(t.id.slice(9))];
    assert.deepEqual(t.osm,source.osm);
    if(source.one==='yes')assert.ok(['up','down','traverse'].includes(t.dir),t.name);
    if(source.grade)assert.equal(t.grade,Number(source.grade));
    if(t.inferred)assert.ok(t.length<=11);
    else assert.ok(t.osm.length);
  }
  for(const area of ['Rangituhi','Belmont','Wainuiomata']){
    const trails=regional.filter(t=>t.area===area);
    assert.ok(trails.some(t=>t.regionalPixels));
    assert.ok(trails.reduce((sum,t)=>sum+t.length,0)>17000);
  }
});

test('designed features use fine shared geometry away from junctions and decks',()=>{
  const kinds=new Set();
  for(const s of park.segments){
    if(!s.detail)continue;
    const {kind,n,rows}=s.detail;
    assert.ok(!s.deck&&!s.trail.paved&&!s.trail.access);
    assert.ok(!s.trail.pins.some(([i])=>i===s.i||i===s.i+1));
    assert.ok(n>=2&&rows.every(Number.isFinite));
    if(kinds.has(kind))continue;
    kinds.add(kind);
    const k=Math.floor(n/2)*27+12;
    close(park.height(rows[k],rows[k+2],-1e3,rows[k+1]),rows[k+1]);
  }
  assert.deepEqual(kinds,new Set(['roots','rocks','gravel']));
  for(const t of park.trails)assert.ok(t.features.every(f=>!['jump','roller'].includes(f.kind)),t.name);
});

test('Koru to Peak Flow plans a climb, full descent and directed return',()=>{
  const {x,z}=park.entries[0];
  const ride=park.planRide(x,z,null,'985.0');
  assert.ok(ride.loop&&ride.up>250&&ride.down>250);
  const peak=ride.legs.find(l=>l.t.id==='985.0');
  assert.equal(peak.a,0);assert.equal(peak.b,peak.t.count-1);
  for(const l of ride.legs)if(!['unknown','both'].includes(l.t.dir))assert.ok(l.a<l.b);
  close(ride.up,ride.down);
  assert.equal(park.planRide(0,0,null,'985.0'),null);
  assert.ok(park.advanceRide(ride,0,0).off);
  assert.equal(ride.index,0);
  let progress;
  for(const p of ride.points)progress=park.advanceRide(ride,p.x,p.z);
  assert.ok(progress.done);
});

test('Reviewed Makara trails use cloud profiles and exclude synthetic obstacles',()=>{
  const reviewed=park.trails.filter(t=>t.review);
  assert.deepEqual(reviewed.map(t=>t.name).sort(),['Gnarleys','North Face','Peak Flow','SWIGG']);
  for(const t of reviewed){
    if(t.id==='985.0'){
      for(const [m,sign] of [[688,1],[708,-1],[1145,-1],[1662,1],[1678,-1],[1699,1],[1720,-1]]){
        const k=t.metres.findIndex(x=>x>=m)*12;
        assert.ok(sign*(t.sections[k+10]-t.sections[k+1])>.27,String(m));
      }
      const apex=t.metres.findIndex(m=>m>=231)*12;
      assert.ok(t.sections[apex+10]-t.sections[apex+1]>.30);
    }
    assert.equal(t.features.length,0);
    assert.ok(!park.segments.some(s=>s.trail===t&&s.detail));
    assert.equal(t.review.mm.length,t.count);
    assert.ok(t.review.accepted[0]+t.review.accepted[1]>0);
    const heights=t.review.mm.map(row=>Math.abs(row[2]));
    assert.ok(Math.max(...heights)<=130);
    assert.equal(heights.some(Boolean),['SWIGG','North Face'].includes(t.name));
    const original=data.routes.find(r=>r.id===t.id);
    const delta=Buffer.from(original.delta,'base64');
    let y=original.origin[1];
    for(let i=0;i<t.count;i++){
      if(i)y+=delta.readInt16LE(6*(i-1)+2);
      const correction=Math.abs(t.p[i*3+1]-y/100);
      assert.ok(correction<=heights[i]/1000+.00001);
      if(t.pins.some(([j])=>i===j))close(correction,0);
    }
  }
});
