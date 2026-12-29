import test from 'node:test';
import assert from 'node:assert/strict';
import {CAR_SHAPES} from '../src/js/application/runtime.mjs';

// Use the installed triangles (mm), including the cutouts and pipe walls.
function section(mesh,parts,axis,station,dimension){
  const point=i=>mesh.xyz.slice(3*i,3*i+3);
  const values=[];
  for(const part of parts){
    const indices=mesh[part];
    for(const [i,index] of indices.entries()){
      const a=point(index),b=point(indices[i%3===2?i-2:i+1]);
      if((a[axis]>station)===(b[axis]>station))continue;
      const t=(station-a[axis])/(b[axis]-a[axis]);
      values.push(a[dimension]+t*(b[dimension]-a[dimension]));
    }
  }
  return values;
}

// Front profile from side elevations. Dimensions and mesh coordinates in mm.
const measurements={
  // Common MINI owners' manual and the R53 S side view, 2348 / 1471 px between centres.
  r53:{
    bonnet:[[1100,925],[1200,908],[1300,888],[1360,872],[1420,855],[1460,848],
      [1500,831],[1540,832],[1580,815],[1620,803],[1660,787],[1700,763],[1735,731]],
    cabin:[[1100,655],[1150,639],[1200,615],[1250,595],[1290,574],[1320,566],[1360,521]],
    rear:[[940,1626],[750,1663],[700,1671],[600,1714]],bumper:535,ledge:60
  },
  // docs/side-bmw.png, 1399 px between centres
  f56:{
    bonnet:[[1250,951],[1397,936],[1460,928],[1500,920],[1550,906],[1600,888],
      [1650,873],[1700,857],[1750,838],[1800,813],[1850,784],[1900,745]],
    cabin:[[1100,665],[1200,625],[1270,595]],
    rear:[[1000,1645],[600,1755]],bumper:520
  },
  // side.png, 1172 px between centres
  r56:{
    bonnet:[[1000,935],[1200,923],[1345,906],[1440,890],[1500,878],[1550,865],
      [1600,850],[1650,822],[1700,799],[1750,779],[1800,735],[1820,702],[1840,629],
      [1850,565],[1870,548],[1880,545],[1900,526]],
    cabin:[[1100,653],[1150,636],[1200,615],[1250,591],[1300,567],[1340,543],[1380,484]],
    rear:[[950,1634],[650,1703],[600,1704]],bumper:521
  },
  // F60 five-door. Side at 1222 px per wheelbase, front at 836 px per body width.
  f60jcw:{
    bonnet:[[1200,1030],[1300,1023],[1400,1016],[1500,1009],[1600,999],[1700,986],
      [1750,976],[1800,954],[1850,930],[1900,914],[1950,898],[2000,875],[2050,839],[2075,810]],
    cabin:[[1200,739],[1250,720],[1300,702],[1350,680],[1400,660],[1430,645]],
    rear:[[1100,1920],[1000,2026],[800,2033],[700,2055],[600,2054]],bumper:550,ledge:60
  }
};

for(const [base,profile] of Object.entries(measurements)){
  const cars=base==='f60jcw'?[base]:[base,base+'jcw'];
  for(const id of cars)checkBody(id,profile);
}

function checkBody(id,{bonnet,cabin,rear,bumper,ledge=75}){
  const {mesh,exhaustStart}=CAR_SHAPES[id];
  const name=id.toUpperCase();
  const point=i=>mesh.xyz.slice(3*i,3*i+3);

  test(name+' bonnet and lamp crowns follow the BMW side elevation into the grille',()=>{
    for(const [z,y] of bonnet){
      const top=Math.max(...section(mesh,['paint','head','trim','surround'],2,z,1));
      assert.ok(Math.abs(top-y)<15,name+' at Z='+z+' mm, height '+top);
    }
  });

  test(name+' tapers to the roof and sets the tailgate back from the bumper',()=>{
    for(const [y,half] of cabin){
      const xs=section(mesh,['roof','hardtop','frame','glass'],1,y,0);
      for(const x of [-Math.min(...xs),Math.max(...xs)]){
        assert.ok(Math.abs(x-half)<15,name+' at Y='+y+' mm, cabin half-width '+x);
      }
    }
    const aft=y=>-Math.min(...section(mesh,['paint','glass','trim'],1,y,2));
    for(const [y,depth] of rear){
      assert.ok(Math.abs(aft(y)-depth)<20,name+' at Y='+y+' mm, depth '+aft(y));
    }
    assert.ok(aft(bumper)-aft(rear.at(-1)[0])>ledge,name+' needs a ledge below the hatch');
  });

  test(name+' has no repeated or tiny triangles and stays closed with or without the wing',()=>{
    const faces=new Set(),edges=new Map(),used=new Set();
    for(const [part,indices] of Object.entries(mesh)){
      if(part==='xyz'||part==='glassNormals')continue;
      // Lamps, paint and surround share edges. Only the flat markers, badges,
      // plates and handles are open. Include metal and dark faces inside the tips.
      // Both Works rails share the nose seam. F60 grille floors also close
      // each intake, while the vanes, side badges and plate are overlays.
      const overlay=part==='fog'||part==='accent'||(part==='red'&&!['f56jcw','f60jcw'].includes(id));
      const tips=part==='metal'||(part==='grille'&&id!=='f60jcw');
      const start=overlay?Infinity:tips?exhaustStart[part]:0;
      for(let i=0;i<indices.length;i+=3){
        const tri=indices.slice(i,i+3);
        const [a,b,c]=tri.map(point);
        const [x,y,z]=b.map((v,k)=>v-a[k]),[u,v,w]=c.map((q,k)=>q-a[k]);
        const area=Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)/2;
        assert.ok(area>=100,part+' '+i/3+' sliver, '+area+' mm²');
        const key=tri.toSorted((a,b)=>a-b).join();
        assert.ok(!faces.has(key),'duplicate triangle '+key);
        faces.add(key);
        tri.forEach((j,k)=>{
          used.add(j);
          if(i<start)return;
          const edge=j+','+tri[(k+1)%3];
          assert.ok(!edges.has(edge),'duplicate directed edge '+edge);
          edges.set(edge,part);
        });
      }
    }
    assert.equal(used.size,mesh.xyz.length/3);
    assert.equal(new Set([...used].map(i=>point(i).join())).size,used.size);
    for(const [edge,part] of edges){
      const mate=edges.get(edge.split(',').reverse().join());
      assert.ok(mate,'open seam '+edge);
      // The spoiler can be removed without taking a piece of the roof with it.
      assert.equal(part==='wing',mate==='wing','open seam after wing removal '+edge);
    }
  });
}
