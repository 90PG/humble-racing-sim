import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';

const read=path=>readFileSync(new URL('../src/'+path,import.meta.url));
const T=new Function('window',read('vendor/three.js')+';return window.THREE')({});
const {build,marks,shops}=new Function('T','asset',read('js/world/170-props-kit.js')+'\n'+
  read('js/world/062-wellington-landmarks.js')+
  ';return {build:buildWellingtonLandmarks,shops:WELLINGTON_SHOPS,marks:WELLINGTON_SHOPS.concat(WELLINGTON_LANDMARKS)}')(T,(_,make)=>make());
const map=JSON.parse(gunzipSync(read('data/wellington.gz')));
const root=new T.Group(),names=['惠灵顿区域医院','Te Wao Nui 儿童医院','Grace Neill Block','Wellington Free Ambulance'];
const scenery=[names[2],'Hospital Road terraces','Ward Support Block'];
const hospitalShops=shops.filter(s=>scenery.includes(s.n));
test('Hospital support buildings stay out of the landmark picker',()=>{
  assert.equal(hospitalShops.length,scenery.length);
  for(const n of scenery)assert.equal(marks.filter(m=>m.n===n).length,1);
});
build({root,shops:hospitalShops,terrain:()=>18,toWorld:(x,z)=>({x,z,yaw:0})});
root.updateMatrixWorld(true);
const campus=names.map(n=>root.getObjectByName(n));
test('Newtown hospital replaces ten surveyed footprints and steps up to the two roof pads',()=>{
  const keys=marks.filter(m=>names.includes(m.n)).flatMap(m=>m.blocks);
  assert.equal(new Set(keys.map(String)).size,10);
  for(const [x,z] of keys)assert.ok(map.buildings.some(b=>b[0]===x&&b[1]===z));
  for(const [i,x,z,h] of [[0,1,-41,33],[0,58,91,49],[1,24,0,15],[2,1,0,47]]){
    const mesh=campus[i],eye=mesh.localToWorld(new T.Vector3(x,80,z));
    const ray=new T.Raycaster(eye,new T.Vector3(0,-1,0));
    assert.ok(Math.abs(ray.intersectObject(mesh,false)[0].point.y-mesh.position.y-h)<1);
  }
});

test('Hospital drop-offs, roundabouts and Riddiford frontage have vehicle clearance',()=>{
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,1,0),0,3.2);
  let samples=0;
  for(const [,,,,,,,p] of map.roads)for(let j=4;j<p.length;j+=4){
    if(p[j]<180||p[j]>410||p[j+1]<2300||p[j+1]>2660)continue;
    const dx=p[j]-p[j-4],dz=p[j+1]-p[j-3],len=Math.hypot(dx,dz);
    for(let t=0;t<len;t+=2)for(const side of [-1,0,1]){
      const x=p[j-4]+(dx*t+side*dz)/len,z=p[j-3]+(dz*t-side*dx)/len;
      if(x<200||x>385||z<2320||z>2620)continue;
      ray.ray.origin.set(x,p[j-2]+(p[j+2]-p[j-2])*t/len+.45,z);
      assert.equal(ray.intersectObjects(campus,false).length,0,'lane at '+[x,z]);
      samples++;
    }
  }
  assert.ok(samples>900);
});

test('Te Wao Nui bridge reaches the main podium above the driveway',()=>{
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
  for(let z=15;z<=64;z++){
    ray.ray.origin.copy(campus[1].localToWorld(new T.Vector3(36,35,z)));
    const hit=ray.intersectObjects(campus,false)[0];
    assert.ok(hit&&hit.point.y>=27,'bridge at '+z);
    if(z===64)assert.equal(hit.object.name,names[0]);
  }
});

test('hospital parking stays on grade, keeps the lanes clear',()=>{
  for(const mesh of campus){
    const {lot}=marks.find(s=>s.n===mesh.name);
    const yard=mesh.getObjectByName(lot.name),p=yard.geometry.attributes.position;
    const [base,lines]=yard.geometry.groups;
    assert.ok(base.count>0&&lines.count>0);
    assert.deepEqual(yard.material.map(m=>m.polygonOffsetUnits),[-1,-2]);
    for(let i=0;i<p.count;i+=17){
      const lift=p.getY(i)-mesh.yardGrade(p.getX(i),p.getZ(i));
      assert.ok(i<base.count?Math.abs(lift)<1e-5:lift>.01&&lift<.05,mesh.name);
    }
    const cars=lot.cars(mesh.yardGrade);
    assert.ok(cars.length>=5);
    assert.equal(lot.cars((x,z)=>x*x+z*z).length,0);
    for(const [,,x,z,yaw] of cars){
      const a=yaw*Math.PI/180;
      assert.ok(lot.clear(x,z));
      for(const u of [-.8,.8])for(const v of [-1.4,1.4]){
        const q=mesh.localToWorld(new T.Vector3(x+u*Math.cos(a)+v*Math.sin(a),80,z+v*Math.cos(a)-u*Math.sin(a)));
        const hit=new T.Raycaster(q,new T.Vector3(0,-1,0)).intersectObject(yard,false);
        assert.ok(hit.length,mesh.name+' bay '+[x,z]);
        assert.ok(hit[0].point.y>=18&&hit[0].point.y<18.05);
      }
      const centre=mesh.localToWorld(new T.Vector3(x,0,z));
      for(const [,,w,,,,,path] of map.roads){
        if(Math.abs(path[0]-centre.x)>500||Math.abs(path[1]-centre.z)>500)continue;
        for(let j=4;j<path.length;j+=4){
          const dx=path[j]-path[j-4],dz=path[j+1]-path[j-3];
          const u=centre.x-path[j-4],v=centre.z-path[j-3];
          const t=Math.max(0,Math.min(1,(u*dx+v*dz)/(dx*dx+dz*dz||1)));
          assert.ok(Math.hypot(u-dx*t,v-dz*t)>w/2+2.5,mesh.name);
        }
      }
    }
  }
});

test('East campus roofs and elevated parking link clear Hospital Road',()=>{
  const east=['Ward Support Block','University of Otago Wellington','Hospital Road terraces'].map(n=>root.getObjectByName(n));
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,1,0));
  for(const [i,h] of [[0,67],[1,56.6]]){
    const m=east[i];
    ray.ray.origin.set(m.position.x,80,m.position.z);
    ray.ray.direction.y=-1;
    assert.ok(Math.abs(ray.intersectObject(m,false)[0].point.y-h)<.5);
    for(const [x,z] of marks.find(b=>b.n===m.name).blocks)
      assert.ok(map.buildings.some(b=>b[0]===x&&b[1]===z));
  }
  ray.ray.direction.y=1;
  let crossed=false;
  for(const [,,,,,,,p] of map.roads)for(let j=4;j<p.length;j+=4){
    if(p[j]<385||p[j]>555||p[j+1]<2420||p[j+1]>2650)continue;
    const dx=p[j]-p[j-4],dz=p[j+1]-p[j-3],len=Math.hypot(dx,dz);
    for(let i=0;i<len;i++)for(const side of [-1,0,1]){
      const x=p[j-4]+(dx*i+dz*side)/len,z=p[j-3]+(dz*i-dx*side)/len;
      ray.ray.origin.set(x,p[j-2]+(p[j+2]-p[j-2])*i/len+.1,z);
      const hit=ray.intersectObjects(east,false)[0];
      if(!hit)continue;
      assert.ok(hit.distance>3.2,'clearance at '+[x,z,hit.distance]);
      if(hit.object===east[0]&&x>491)crossed=true;
    }
  }
  assert.ok(crossed);
});

test('Hospital Road annex, overhead link and service roofs replace each source footprint once',()=>{
  const blocks=marks.flatMap(m=>m.blocks||[]).map(String);
  for(const p of [[488,2553],[490,2538],[506,2526],...marks.find(m=>m.n==='Hospital Road terraces').blocks]){
    assert.ok(map.buildings.some(b=>b[0]===p[0]&&b[1]===p[1]),String(p));
    assert.equal(blocks.filter(key=>key===String(p)).length,1,String(p));
  }
  const school=root.getObjectByName('University of Otago Wellington');
  const ray=new T.Raycaster(new T.Vector3(484,40,2553),new T.Vector3(0,-1,0));
  const roof=ray.intersectObject(school,false)[0];
  assert.ok(roof&&Math.abs(roof.point.y-23)<.3);
});
