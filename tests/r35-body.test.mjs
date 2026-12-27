import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CAR_SHAPES} from '../src/js/application/runtime.mjs';
import {exhaustLayouts,nativeExhausts} from '../src/js/simulation/vehicle-dynamics/exhausts.mjs';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const drawing=file=>JSON.parse(read('reference/blueprints/Nissan-GT-R-R35/docs/'+file+'.json'));
const {mesh}=CAR_SHAPES.r35;
const point=i=>mesh.xyz.slice(3*i,3*i+3);
const groups=Object.keys(mesh).filter(k=>k!=='xyz');
const vertices=key=>Array.from(new Set(mesh[key]),point);
const extent=values=>[Math.min(...values),Math.max(...values)];
const T=new Function('window',read('src/vendor/three.js')+';return window.THREE')({});

// Intersect the actual triangle edges with a longitudinal or height station.
function cut(edges,axis,value){
  const hits=[];
  for(const [a,b] of edges){
    if((a[axis]<value)===(b[axis]<value))continue;
    const t=(value-a[axis])/(b[axis]-a[axis]);
    hits.push(a.map((v,i)=>v+t*(b[i]-v)));
  }
  return hits;
}

test('08MY GT-R uses the complete Blender export, with the mirrors outside the 1895 mm body',()=>{
  const exported=drawing('r35-mesh');
  assert.deepEqual(Object.keys(exported).sort(),groups.slice().sort());
  for(const key of groups){
    const actual=mesh[key].flatMap(point),reference=exported[key].flat(2);
    assert.equal(actual.length,reference.length,key);
    // The indexed exporter writes both signs of zero as 0.
    assert.ok(actual.every((n,i)=>n===reference[i]),key+' differs from Blender');
  }
  assert.deepEqual(extent(vertices('paint').map(p=>p[0])),[-947.5,947.5]);
  assert.deepEqual(extent(vertices('housing').map(p=>p[0])),[-1010,1010]);
  assert.deepEqual(extent(vertices('paint').map(p=>p[2])),[-2350,2305]);
  assert.equal(Math.max(...vertices('roof').map(p=>p[1])),1370);
});

test('R35 follows both sides of the 2008 plan and the side elevation every 50 mm',()=>{
  // The CAD elevations are independent of the mesh. Intersect triangle edges,
  // not just the nearest row of vertices. Include the spoiler and lower lip.
  const edges=[];
  for(const key of groups){
    if(key==='housing'||key==='mirror')continue;
    const p=mesh[key].map(point);
    for(let i=0;i<p.length;i++){
      const a=p[i],b=p[i%3===2?i-2:i+1];
      if(a[2]<b[2])edges.push([a,b]);
    }
  }
  const profile=drawing('profile'),total=[0,0,0];
  assert.equal(profile.length,93);
  for(const [i,[z,...ref]] of profile.entries()){
    assert.equal(z,-2300+50*i);
    const actual=[0,0,0];
    for(const [a,b] of edges){
      if(z<a[2]||z>b[2])continue;
      const t=(z-a[2])/(b[2]-a[2]),x=a[0]+t*(b[0]-a[0]),y=a[1]+t*(b[1]-a[1]);
      actual[0]=Math.max(actual[0],y);
      actual[1]=Math.max(actual[1],x);
      actual[2]=Math.max(actual[2],-x);
    }
    for(const [j,value] of actual.entries()){
      const error=Math.abs(value-ref[j]);
      assert.ok(error<=10,'station '+z+' mm, expected '+ref+' got '+actual);
      total[j]+=error;
    }
  }
  for(const sum of total)assert.ok(sum/profile.length<4,'mean outline error '+sum/profile.length+' mm');
});

test('R35 side window openings follow the 2008 upper and lower curves on both sides',()=>{
  // The two windscreens are the only connected glass panels crossing x=0.
  const edges=mesh.glass.map((a,i,g)=>[a,g[i%3===2?i-2:i+1]]);
  const screens=new Set(mesh.glass.filter(i=>point(i)[0]===0));
  let previous;
  do{
    previous=screens.size;
    for(const [a,b] of edges)if(screens.has(a))screens.add(b);
  }while(screens.size!==previous);
  const drawingRows=drawing('side-window');
  assert.equal(drawingRows.length,33);
  for(const side of [-1,1]){
    const pane=edges.filter(([a])=>!screens.has(a)&&side*point(a)[0]>0).map(e=>e.map(point));
    const total=[0,0];
    for(const [i,[z,lower,upper]] of drawingRows.entries()){
      assert.equal(z,-1050+50*i);
      const heights=cut(pane,2,z).map(p=>p[1]);
      for(const [j,value] of extent(heights).entries()){
        const error=Math.abs(value-(j?upper:lower));
        assert.ok(error<=10,'window edge at '+[side,z,value]);
        total[j]+=error;
      }
    }
    for(const sum of total)assert.ok(sum/drawingRows.length<4,'mean window error '+sum/drawingRows.length+' mm');
  }
});

test('R35 glass, swept headlights and four circular lenses hold their drawing landmarks',()=>{
  const near=(key,x,y,z,tolerance)=>assert.ok(vertices(key).some(([a,b,c])=>
    Math.hypot(x-a,y-b,z-c)<tolerance),key+' at '+[x,y,z]);
  for(const [y,z] of [[931,955],[1311,193],[1304,-969],[1069,-1723]])near('glass',0,y,z,10);
  for(const side of [-1,1]){
    for(const [x,y,z] of [[792,945,557],[646,1285,0],[750,1039,-1087],[594,1054,-1610]]){
      near('glass',x*side,y,z,15);
    }
    for(const [x,y,z] of [[614,590,2155],[838,744,1794],[833,851,1488]])near('head',x*side,y,z,12);
    for(const [cx,cy,r] of [[478,844,82],[683,861,99]]){
      const lens=vertices('tail').filter(([x])=>Math.abs(side*x-cx)<105);
      assert.ok(lens.length>=10);
      for(const [x,y] of lens)assert.ok(Math.abs(Math.hypot(side*x-cx,y-cy)-r)<1);
    }
  }
});

test('R35 waist rises from the wing outlet to the rear lamp along the 2008 arc',()=>{
  // The waist is the lower edge of the upward-facing paint below the glass.
  // Ignore the vertical door skin and the shallower roll over the wheel arch.
  const edges=[];
  for(let i=0;i<mesh.paint.length;i+=3){
    const [a,b,c]=mesh.paint.slice(i,i+3).map(point);
    const face=new T.Triangle(...[a,b,c].map(p=>new T.Vector3(...p)));
    if(face.getNormal(new T.Vector3()).y>.5)edges.push([a,b],[b,c],[c,a]);
  }
  const rows=drawing('waist');
  assert.equal(rows.length,57);
  for(const side of [-1,1]){
    let previous=0;
    for(const [i,[z,reference]] of rows.entries()){
      assert.equal(z,900-i*50);
      const shoulder=cut(edges,2,z).filter(([x,y])=>x*side>800&&y>745);
      const h=Math.min(...shoulder.map(p=>p[1]));
      assert.ok(Math.abs(h-reference)<=4,'waist at '+[side,z,h,reference]);
      assert.ok(h>=previous,'descending waist at '+[side,z,h,previous]);
      previous=h;
    }
  }
});

test('R35 wing outlets stay narrow with a recessed trailing lip',()=>{
  const edges=mesh.grille.map((v,i,g)=>[point(v),point(g[i%3===2?i-2:i+1])]);
  const rows=drawing('side-vent');
  assert.equal(rows.length,7);
  for(const side of [-1,1])for(const [i,[y,rear,front]] of rows.entries()){
    assert.equal(y,400+i*50);
    const lips=cut(edges,1,y).filter(([x,,z])=>side*x>800&&z>500&&z<950).sort((a,b)=>a[2]-b[2]);
    assert.ok(lips.length>=2,'missing outlet at '+[side,y]);
    const a=lips[0],b=lips.at(-1);
    assert.ok(Math.abs(a[2]-rear)<=4&&Math.abs(b[2]-front)<=4,'outlet at '+[side,y,a[2],b[2]]);
    assert.ok(side*(b[0]-a[0])>0,'rear lip must be inset at '+[side,y]);
  }
});

test('R35 door, arch panels, crowns and rear shoulders keep one normal per pressing',()=>{
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(mesh.paint.flatMap(point),3));
  const body=new T.Mesh(geometry);
  for(const side of [-1,1]){
    const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(-side,0,0));
    for(const panel of [
      [[555,961],[555,1800],[690,1060],[690,1675],[766,1160],[796,1440]],
      [[796,1100],[796,1300],[822,1120],[822,1332],[822,1500]],
      [[276,500],[320,105],[295,284]],
      [[274,-110],[317,-609],[290,-335]],
      [[402,350],[640,540],[745,85],[760,330]],
      [[358,-480],[514,-70],[714,-600],[780,-130],[782,-700]],
      [[823,95],[807,370],[816,210]],
      [[827,-50],[815,-375],[815,-685],[860,-575]],
      [[640,-880],[640,-1080],[640,-1710],[640,-1780]],
      [[794,-812],[825,-942],[825,-1260],[825,-1602],[900,-1030],[900,-1480]],
      [[960,-812],[960,-1030],[960,-1260],[960,-1480]]
    ]){
      let normal;
      for(const [y,z] of panel){
        ray.ray.origin.set(1500*side,y,z);
        const [hit]=ray.intersectObject(body);
        assert.ok(hit,'missing pressing at '+[side,y,z]);
        normal??=hit.face.normal;
        assert.ok(normal.angleTo(hit.face.normal)<.001,'diagonal crease at '+[side,y,z]);
      }
    }
  }
  geometry.dispose();
  body.material.dispose();
});

test('R35 quad outlets follow the bumper sweep with only a short exposed rim',()=>{
  assert.ok(nativeExhausts.has('r35'));
  assert.equal(exhaustLayouts.r35.length,4);
  for(const side of [-1,1])for(const [x,depth] of [[553,2252],[693,2208]]){
    const tip=exhaustLayouts.r35.find(t=>t.x===side*x);
    assert.deepEqual([tip.y,tip.depth,tip.rx,tip.ry],[340,depth,60,60]);
    const ring=vertices('metal').filter(([u,,z])=>z<0&&Math.abs(side*u-x)<=60);
    const offset=([u,,z])=>z+depth-(side*u-x)*44/140;
    const [outer,inner]=extent(ring.map(offset));
    assert.ok(Math.abs(outer)<.01&&inner>0&&inner<=12.01,'exposed metal '+[side,x,outer,inner]);
    const lip=ring.filter(p=>Math.abs(offset(p))<.01);
    assert.ok(lip.length>=8);
    for(const [u,v] of lip)assert.ok(Math.abs(Math.hypot(side*u-x,v-340)-60)<.01);
    const bore=vertices('grille').filter(p=>p[2]<-2000&&Math.hypot(side*p[0]-x,p[1]-340)<=54);
    assert.ok(bore.filter(p=>Math.abs(offset(p)-88)<.01).length>=4,'missing recessed bore at '+[side,x]);
  }
});
