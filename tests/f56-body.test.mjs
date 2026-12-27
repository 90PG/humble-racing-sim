import test from 'node:test';
import assert from 'node:assert/strict';
import {CAR_SHAPES} from '../src/js/application/runtime.mjs';

const {mesh,exhaustStart}=CAR_SHAPES.f56;
const point=i=>mesh.xyz.slice(3*i,3*i+3);

// Use the installed triangles (mm), including the cutouts and pipe walls.
function section(parts,axis,station,dimension){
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

test('F56 bonnet and lamp crowns follow the BMW side elevation into the grille',()=>{
  // docs/side-bmw.png, 1,399 px between centres. Z is measured from the axle midpoint.
  const nose=['paint','head','trim','surround'];
  for(const [z,y] of [[1250,951],[1397,936],[1460,928],[1500,920],[1550,906],[1600,888],
      [1650,873],[1700,857],[1750,838],[1800,813],[1850,784],[1900,745]]){
    const top=Math.max(...section(nose,2,z,1));
    assert.ok(Math.abs(top-y)<15,'F56 at Z='+z+' mm, height '+top);
  }
});

test('F56 tapers to the roof and sets the tailgate back from the bumper',()=>{
  const cabin=['roof','hardtop','frame','glass'];
  for(const [y,half] of [[1100,665],[1200,625],[1270,595]]){
    const xs=section(cabin,1,y,0);
    for(const x of [-Math.min(...xs),Math.max(...xs)]){
      assert.ok(Math.abs(x-half)<15,'F56 at Y='+y+' mm, cabin half-width '+x);
    }
  }
  const aft=y=>-Math.min(...section(['paint','glass','trim'],1,y,2));
  assert.ok(Math.abs(aft(1000)-1645)<20);
  assert.ok(Math.abs(aft(600)-1755)<20);
  assert.ok(aft(520)-aft(600)>75,'F56 needs a ledge below the hatch');
});

test('F56 has no repeated or tiny triangles and stays closed with or without the wing',()=>{
  const faces=new Set(),edges=new Map(),used=new Set();
  for(const [part,indices] of Object.entries(mesh)){
    if(part==='xyz')continue;
    // Lamps, paint and surround share edges. Only the flat markers, badges,
    // plates and handles are open. Include metal and dark faces inside the tips.
    const start=part==='red'||part==='fog'?Infinity:
      part==='metal'||part==='grille'?exhaustStart[part]:0;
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
