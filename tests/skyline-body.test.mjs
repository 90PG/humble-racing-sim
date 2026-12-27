import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CAR_SHAPES} from '../src/js/application/runtime.mjs';

for(const [id,code,inner,outer] of [
  ['sport95','BCNR33',[432,781,65],[594,790,68]],
  ['r34','BNR34',[443,798,69],[643,818,96]],
]){
  const {mesh}=CAR_SHAPES[id];
  const points=tag=>mesh[tag].map(i=>mesh.xyz.slice(3*i,3*i+3));

  test(code+' keeps every exported Blender surface in the game',()=>{
    const url=new URL('../reference/blueprints/Nissan-Skyline-'+code+'/docs/'+code.slice(-3).toLowerCase()+'-mesh.json',import.meta.url);
    const source=JSON.parse(readFileSync(url,'utf8'));
    assert.deepEqual(Object.keys(mesh).filter(k=>k!=='xyz').sort(),Object.keys(source).sort());
    for(const [part,triangles] of Object.entries(source)){
      assert.deepEqual(points(part),triangles.flat(),part);
    }
    const vertices=points('paint');
    assert.equal(Math.max(...vertices.map(p=>p[0])),id==='sport95'?890:892.5);
    assert.equal(Math.max(...points('roof').map(p=>p[1])),1360);
  });

  test(code+' keeps four round lenses, the high stop strip and the correct indicators',()=>{
    const tail=points('tail');
    for(const side of [-1,1])for(const [cx,cy,r] of [inner,outer]){
      const ring=tail.filter(([x,y])=>Math.abs(Math.hypot(x-side*cx,y-cy)-r)<.002);
      assert.equal(new Set(ring.map(String)).size,12);
      assert.ok(ring.every(([, ,z])=>z< -2100));
    }
    const strip=tail.filter(([x])=>Math.abs(x)<150);
    assert.ok(strip.length&&strip.every(([,y])=>y>900));
    const signals=points('indicator');
    const repeaters=signals.filter(([, ,z])=>z>780&&z<900);
    assert.equal(repeaters.length,12);
    assert.ok(repeaters.every(([x,y])=>Math.abs(x)>850&&y>650&&y<710));
    const indicators=signals.filter(([, ,z])=>Math.abs(z)>2000);
    assert.ok(indicators.length>0);
    if(id==='sport95'){
      assert.ok(indicators.every(([x,y,z])=>Math.abs(x)>600&&y<360&&z>2180));
    }else{
      assert.ok(indicators.every(([x,y,z])=>Math.hypot(Math.abs(x)-inner[0],y-inner[1])<inner[2]&&z< -2180));
    }
  });
}
