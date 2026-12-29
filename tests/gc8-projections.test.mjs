import {test} from 'node:test';
import assert from 'node:assert/strict';
import cars from '../src/js/simulation/vehicle-dynamics/car-shapes/subaru-gc8.mjs';

// Millimetres, measured from the axle midpoint. Avoid depending on the
// locally archived GLBs or on the order of Blender's tessellated faces.
function faces({mesh},tag){
  const list=[],indices=mesh[tag]??[];
  for(let i=0;i<indices.length;i+=3){
    list.push(indices.slice(i,i+3).map(k=>mesh.xyz.slice(3*k,3*k+3)));
  }
  return list;
}

function section(triangles,axis,at,read){
  const values=[];
  for(const tri of triangles)for(const [i,a] of tri.entries()){
    const b=tri[(i+1)%3];
    if((a[axis]<at)===(b[axis]<at))continue;
    values.push(a[read]+(b[read]-a[read])*(at-a[axis])/(b[axis]-a[axis]));
  }
  return [Math.min(...values),Math.max(...values)];
}

function near(measured,expected,tolerance,label){
  assert.ok(Math.abs(measured-expected)<=tolerance,label+' at '+measured+' mm, expected '+expected+' ± '+tolerance);
}

function normal([a,b,c]){
  const u=b.map((x,i)=>x-a[i]),v=c.map((x,i)=>x-a[i]);
  const n=u.map((_,i)=>u[(i+1)%3]*v[(i+2)%3]-v[(i+1)%3]*u[(i+2)%3]);
  return n.map(x=>x/Math.hypot(...n));
}

// Outer pen line in the 1999–2000 sedan plan. Check the skin on both
// sides, including the short final return that used to be too square.
const widths=[[2120,345],[2100,478],[2050,653],[1950,761],[1870,790],
  [1780,810],[1650,828],[1260,845],[-1260,845],[-1592,836],[-1740,814],
  [-1860,794],[-1950,774],[-2040,742],[-2100,693],[-2150,602],[-2180,468]];

for(const [id,car] of Object.entries(cars)){
  const paint=faces(car,'paint');
  test(id+' follows the GC8 plan and wraps the lamps around both corners',()=>{
    const skin=[...paint,...faces(car,'head'),...faces(car,'tail')].filter(t=>t.every(p=>p[1]<1030));
    for(const [z,width] of widths){
      const [right,left]=section(skin,2,z,0);
      near(left,width,20,'left at Z='+z);
      near(-right,width,20,'right at Z='+z);
    }
    for(const sign of [-1,1]){
      const head=faces(car,'head').filter(t=>sign*t[0][0]>0);
      const tail=faces(car,'tail').filter(t=>sign*t[0][0]>0);
      near(section(head,1,625,2)[0],1770,25,'headlamp return');
      near(section(tail,1,680,2)[1],-1810,25,'taillamp return');
      // Both cutouts replace paint and share the entire perimeter with it.
      const edges=new Set(paint.flatMap(t=>t.map((p,i)=>p+'|'+t[(i+1)%3])));
      for(const lamp of [head,tail]){
        const rim=new Set();
        for(const t of lamp)for(const [i,a] of t.entries()){
          const b=t[(i+1)%3];
          if(!rim.delete(a+'|'+b))rim.add(b+'|'+a);
        }
        assert.ok(rim.size>6);
        for(const edge of rim)assert.ok(edges.has(edge),'unwelded lamp edge '+edge);
      }
    }
  });

  test(id+' keeps the painted ledges below both lamps planar all the way to the fender',()=>{
    for(const side of [-1,1])for(const [sign,h] of [[1,522],[-1,550]]){
      const shelf=paint.filter(t=>t.some(p=>side*p[0]>0)&&t.every(p=>sign*p[2]>1500&&p[1]>=h&&p[1]<635)
        &&t.some(p=>p[1]===h)&&t.some(p=>p[1]>h));
      assert.equal(shelf.length,8);
      const normals=shelf.map(normal);
      for(const a of normals){
        assert.ok(a[1]>0,'the ledge must face up');
        assert.equal(normals.filter(b=>Math.hypot(...a.map((v,i)=>v-b[i]))<.0001).length,2,
          'a diagonal must not split the highlight');
      }
    }
  });

  test(id+' has the correct door opening, fog lamps, mirror location and wing section',()=>{
    const coupe=id==='gc8r',sti=id!=='gc8wrx';
    const pulls=faces(car,'accent').flat().filter(([x])=>Math.abs(x)>710);
    for(const side of [-1,1]){
      const vertices=pulls.filter(([x])=>side*x>0);
      const centres=coupe?[-340]:[-95,-1060];
      for(const z of centres)assert.ok(vertices.some(p=>Math.abs(p[2]-z)<80));
      assert.ok(vertices.every(p=>centres.some(z=>Math.abs(p[2]-z)<95)));
      const mirror=faces(car,'housing').flat().filter(([x])=>side*x>0);
      near(Math.max(...mirror.map(p=>p[2])),685,30,'mirror leading edge');
      const fog=faces(car,'fog').flat().filter(([x])=>side*x>0);
      assert.equal(new Set(fog.map(p=>p.join())).size,sti?0:12);
    }
    near(Math.min(...car.sideGlass.map(([z])=>1000*z)),coupe?-1140:-1175,15,'quarter glass');
    const blade=paint.flat().filter(([x,y,z])=>x===0&&y>1030&&z< -1750);
    const chord=blade.map(p=>p[2]);
    near(Math.max(...chord)-Math.min(...chord),sti?237:174,12,'wing chord');
    near(Math.max(...blade.map(p=>p[1])),sti?1252:1113,15,'wing height');
  });
}
