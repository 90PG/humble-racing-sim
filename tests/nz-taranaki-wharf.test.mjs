import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';

const read=path=>readFileSync(new URL('../src/'+path,import.meta.url));
const T=new Function('window',read('vendor/three.js')+';return window.THREE')({});
const {build,shops}=new Function('T','asset',read('js/world/170-props-kit.js')+'\n'+
  read('js/world/062-wellington-landmarks.js')+
  ';return {build:buildWellingtonLandmarks,shops:WELLINGTON_SHOPS}')(T,(_,make)=>make());
const map=JSON.parse(gunzipSync(read('data/wellington.gz')));
const names=['Shed 22','NZX Centre','St Johns Bar & Eatery','Circa Theatre','Toi Aro',
  'One Market Lane','The Boatshed – Star Boating Club','Te Wharewaka o Pōneke','Hikitia Floating Crane'];
const sites=shops.filter(m=>names.includes(m.n));
const root=new T.Group();
build({root,shops:sites,terrain:()=>2,toWorld:(x,z)=>({x,z,yaw:0})});
root.updateMatrixWorld(true);

test('Taranaki Wharf replaces ten mapped footprints once and adds the crane offshore',()=>{
  assert.equal(sites.length,9);
  const keys=new Set();
  for(const site of sites){
    for(const [x,z] of site.blocks){
      assert.ok(map.buildings.some(b=>b[0]===x&&b[1]===z),site.n);
      keys.add([x,z].join());
    }
    const mesh=root.getObjectByName(site.n);
    for(const attr of Object.values(mesh.geometry.attributes))assert.ok(attr.array.every(Number.isFinite),site.n);
  }
  assert.equal(keys.size,10);
  const crane=root.getObjectByName('Hikitia Floating Crane');
  const bounds=new T.Box3().setFromObject(crane);
  assert.ok(bounds.min.y<0&&bounds.max.y>30);
  assert.ok(bounds.min.x>351);
});

test('street level geometry leaves the mapped traffic lanes clear',()=>{
  const segments=[];
  for(const [,name,width,,,,,p] of map.roads){
    if(!['Cable Street','Taranaki Street','Market Lane','Jervois Quay'].includes(map.names[name]))continue;
    for(let i=4;i<p.length;i+=4){
      const a=new T.Vector3(p[i-4],0,p[i-3]),b=new T.Vector3(p[i],0,p[i+1]);
      if(Math.min(a.distanceTo(new T.Vector3(310,0,395)),b.distanceTo(new T.Vector3(310,0,395)))<155)
        segments.push([new T.Line3(a,b),width/2,map.names[name]]);
    }
  }
  assert.ok(segments.length>10);
  const v=new T.Vector3(),q=new T.Vector3();
  for(const site of sites){
    const building=root.getObjectByName(site.n);
    const meshes=[building];
    if(site.pavement)meshes.push(building.getObjectByName(site.n+' footpath'));
    for(const mesh of meshes){
      const pos=mesh.geometry.attributes.position;
      for(let i=0;i<pos.count;i++){
        v.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld);
        if(v.y>6)continue;
        v.y=0;
        for(const [line,r,name] of segments){
          line.closestPointToPoint(v,true,q);
          if(v.distanceTo(q)<r)assert.fail(site.n+' at '+v.toArray()+' enters '+name);
        }
      }
    }
  }
});

test('Circa entrance canopy faces Te Papa and the escape stair stays in the west recess',()=>{
  const theatre=root.getObjectByName('Circa Theatre');
  const facing=theatre.getWorldDirection(new T.Vector3());
  assert.ok(facing.x>.9&&facing.z>.35);
  const p=theatre.geometry.attributes.position;
  const stair=new T.Box3(),canopy=new T.Box3(),v=new T.Vector3();
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i);
    if(v.z>17&&v.y>4)canopy.expandByPoint(v);
    if(v.z< -12.3&&v.x< -.3&&v.x> -13&&v.y<7.1)stair.expandByPoint(v);
  }
  assert.ok(canopy.max.z>22&&canopy.max.z<24);
  assert.ok(canopy.max.x-canopy.min.x>19&&canopy.min.y>4.1);
  assert.ok(stair.min.x< -12&&stair.max.y>6.7&&stair.min.z> -15);
});

test('Te Papa separates asphalt and paint in depth without raising the driving grade',()=>{
  const museum=root.getObjectByName('蒂帕帕博物馆');
  const {geometry,material}=museum.getObjectByName('Te Papa parking');
  const [base,paint]=geometry.groups;
  assert.equal(base.start,0);
  assert.equal(paint.start,base.count);
  assert.equal(paint.start+paint.count,geometry.attributes.position.count);
  assert.equal(museum.material.polygonOffset,false);
  for(const group of [base,paint]){
    const mat=material[group.materialIndex];
    assert.ok(mat.polygonOffset&&mat.polygonOffsetUnits<0);
    const p=geometry.attributes.position;
    for(let i=group.start;i<group.start+group.count;i+=17){
      const lift=p.getY(i)-museum.yardGrade(p.getX(i),p.getZ(i));
      assert.ok(Math.abs(lift-(group===base?0:.016))<1e-5);
    }
  }
  assert.ok(material[paint.materialIndex].polygonOffsetUnits<material[base.materialIndex].polygonOffsetUnits);
});

test('Te Papa forecourt and graded parking clear the access lane, Cable and Barnett Streets',()=>{
  const museum=root.getObjectByName('蒂帕帕博物馆');
  const parking=museum.getObjectByName('Te Papa parking');
  const roads=[];
  for(const [,name,width,,,,,p] of map.roads){
    const label=map.names[name];
    if(!['Cable Street','Barnett Street','Road'].includes(label))continue;
    for(let i=4;i<p.length;i+=4){
      const a=new T.Vector3(p[i-4],0,p[i-3]),b=new T.Vector3(p[i],0,p[i+1]);
      if(a.x<365||a.x>636||a.z<400||a.z>570)continue;
      roads.push([label,new T.Line3(a,b),width/2]);
    }
  }
  assert.equal(new Set(roads.map(r=>r[0])).size,3);
  const v=new T.Vector3(),foot=new T.Vector3();
  for(const mesh of [museum,parking]){
    const pos=mesh.geometry.attributes.position;
    for(let i=0;i<pos.count;i++){
      v.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld);
      if(v.y>7)continue;
      v.y=0;
      for(const [name,line,r] of roads){
        line.closestPointToPoint(v,true,foot);
        if(v.distanceTo(foot)<r)assert.fail(mesh.name+' overlaps '+name+' at '+v.toArray());
      }
    }
  }
});

test('the east parking rows follow the graded surface and reserve the striped opening',()=>{
  const {layout,lot}=new Function(read('js/world/062-wellington-landmarks.js')+
    ';return {layout:TE_PAPA_EAST,lot:WELLINGTON_LANDMARKS.find(m=>m.model===wellingtonTePapa).lot}')();
  const {rows,pitch}=layout,stock=lot.cars();
  const free=new Set();
  for(const {at,n,side,gap} of rows){
    for(let i=0;i<n;i++){
      for(const u of [i*pitch,(i+1)*pitch]){
        for(const d of [0,side*5.1])assert.ok(lot.clear(...at(u,d)),'bay outside pavement');
      }
      if(i!==gap)free.add(at((i+.5)*pitch,side*2.71).join());
    }
  }
  assert.ok(stock.length>30&&stock.length<free.size);
  for(const [,,x,z] of stock)assert.ok(free.delete([x,z].join()),'car in gap or duplicate bay');
  const museum=root.getObjectByName('蒂帕帕博物馆');
  const stops=museum.getObjectByName('Barnett Street timber stops');
  assert.ok(stops.geometry.attributes.position.array.every(Number.isFinite));
  assert.ok(stock.every(([,,x,z])=>Number.isFinite(museum.yardGrade(x,z))));
});

test('Tory corners and Tākina clear Cable, Tory and Wakefield carriageways',()=>{
  const group=new T.Group();
  const block=shops.filter(s=>['wellingtonBPConnect','wellingtonCableApartments','wellingtonWakefield181','wellingtonQT','wellingtonWakefield247','wellingtonToryCorners'].includes(s.model.name)||s.model.name==='wellingtonTakina');
  assert.equal(block.length,7);
  build({root:group,shops:block,terrain:()=>2,toWorld:(x,z)=>({x,z,yaw:0})});
  group.updateMatrixWorld(true);
  const v=new T.Vector3(),foot=new T.Vector3();
  const segments=[];
  for(const [,name,width,,,,,p] of map.roads){
    const label=map.names[name];
    if(!['Cable Street','Tory Street','Wakefield Street','Road'].includes(label))continue;
    for(let i=4;i<p.length;i+=4){
      const a=new T.Vector3(p[i-4],0,p[i-3]),b=new T.Vector3(p[i],0,p[i+1]);
      if(a.x<290||a.x>650||a.z<420||a.z>660)continue;
      segments.push([label,new T.Line3(a,b),width/2]);
    }
  }
  assert.equal(new Set(segments.map(r=>r[0])).size,4);
  for(const item of block){
    for(const [x,z] of item.blocks)assert.ok(map.buildings.some(b=>b[0]===x&&b[1]===z));
    const mesh=group.getObjectByName(item.n),p=mesh.geometry.attributes.position;
    assert.ok(p.array.every(Number.isFinite));
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);
      if(v.y>7)continue;
      v.y=0;
      for(const [name,line,r] of segments){
        line.closestPointToPoint(v,true,foot);
        if(v.distanceTo(foot)<r)assert.fail(item.n+' overlaps '+name+' at '+v.toArray());
      }
    }
  }
});

test('Reading Cinemas and Wakefield parking leave the surrounding streets and lanes open',()=>{
  const cinema=shops.find(s=>s.model.name==='wellingtonReading');
  assert.deepEqual(cinema.blocks,[[350,668]]);
  assert.ok(map.buildings.some(([x,z])=>x===350&&z===668));
  const scene=new T.Group();
  build({root:scene,shops:[cinema],terrain:()=>2,toWorld:(x,z)=>({x,z,yaw:0})});
  scene.updateMatrixWorld(true);
  const mesh=scene.getObjectByName(cinema.n),yard=mesh.getObjectByName(cinema.lot.name);
  const roads=[],v=new T.Vector3(),foot=new T.Vector3();
  for(const [,n,width,,,,,p] of map.roads){
    if(!['Courtenay Place','Wakefield Street','Courage Lane','Halleys Lane','Road'].includes(map.names[n]))continue;
    for(let i=4;i<p.length;i+=4){
      const a=new T.Vector3(p[i-4],0,p[i-3]),b=new T.Vector3(p[i],0,p[i+1]);
      if(Math.hypot(a.x-350,a.z-668)<150)roads.push([map.names[n],new T.Line3(a,b),width/2]);
    }
  }
  assert.equal(new Set(roads.map(r=>r[0])).size,5);
  for(const obj of [mesh,yard]){
    const p=obj.geometry.attributes.position;
    assert.ok(p.array.every(Number.isFinite));
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i).applyMatrix4(obj.matrixWorld);
      if(v.y>7)continue;
      v.y=0;
      for(const [name,line,r] of roads){
        line.closestPointToPoint(v,true,foot);
        if(v.distanceTo(foot)<r)assert.fail(obj.name+' overlaps '+name+' at '+v.toArray());
      }
    }
  }
  const cars=cinema.lot.cars();
  assert.ok(cars.length>40&&cars.every(([,,x,z])=>cinema.lot.clear(x,z)));
  assert.equal(new Set(cars.map(([,,x,z])=>[x,z].join())).size,cars.length);
});

test('Tākina has a high Wakefield arch and the long clerestory only on Cable',()=>{
  const site=shops.find(s=>s.model.name==='wellingtonTakina');
  const opening=new T.Box3(),v=new T.Vector3();
  let arch=0;
  site.model((g,color,x,y,z)=>{
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i).add(new T.Vector3(x,y,z));
      if(color===0x547d99)opening.expandByPoint(v);
      if(color===0x29292e&&Math.abs(v.x+83)<1&&v.z>20)arch=Math.max(arch,v.y);
    }
  },()=>{});
  assert.ok(opening.max.z< -30&&opening.max.x-opening.min.x>38);
  assert.ok(arch>14&&arch<17);
  assert.deepEqual(site.signs.map(s=>Math.sign(s.z)),[1,-1]);
});

test('55 Cable Street changes the exhibition face at Wellington season boundaries',()=>{
  const theme=new Function(read('js/world/062-wellington-landmarks.js')+';return wellingtonPosterTheme')();
  for(const [stamp,expected] of [
    ['2026-02-28T10:59Z','nature'],['2026-02-28T11:00Z','art'],
    ['2026-08-31T11:59Z','art'],['2026-08-31T12:00Z','nature']
  ])assert.equal(theme(new Date(stamp)),expected);
});

test('Market Lane rises above the curved quay frontage and the St Johns terrace',()=>{
  const bounds=name=>new T.Box3().setFromObject(root.getObjectByName(name));
  const market=bounds('One Market Lane'),arts=bounds('Toi Aro');
  assert.ok(market.max.y>38&&market.max.y<43);
  assert.ok(arts.max.y<market.max.y-14);
  assert.ok(bounds('St Johns Bar & Eatery').max.y<bounds('NZX Centre').max.y-6);
  const p=root.getObjectByName('One Market Lane').geometry.attributes.position;
  // Signed offset towards Jervois Quay from the corner-to-corner chord.
  let bow=0;
  for(let i=0;i<p.count;i++)if(p.getY(i)<4){
    const x=p.getX(i)+301,z=p.getZ(i)+439;
    bow=Math.max(bow,((z-440)*31-(x-278)*32)/Math.hypot(31,32));
  }
  assert.ok(bow>3&&bow<5);
});
