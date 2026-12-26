import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {buildNzFacadePixels, nzFacadeTexture, nzBlockMaterial, NZ_FACADE_LAYERS}
  from '../src/js/presentation/three-renderer/nz-block-material.mjs';
import {nzBuildings} from '../src/js/world/nz-buildings.mjs';

const require=createRequire(import.meta.url);
const sandbox={};
globalThis.window=sandbox;
require('../src/vendor/three.js');
delete globalThis.window;
const T=sandbox.THREE;

test('NZ facade atlas packs disjoint glass/frame masks and seamless wall borders',()=>{
  const size=128,data=buildNzFacadePixels(size,NZ_FACADE_LAYERS);
  assert.equal(data.length,size*size*NZ_FACADE_LAYERS*4);
  const signatures=new Set();
  for(let layer=0;layer<NZ_FACADE_LAYERS;layer++){
    const base=layer*size*size*4;
    let glass=0,frame=0,minA=255,maxA=0;
    for(let py=0;py<size;py++)for(let px=0;px<size;px++){
      const i=base+(py*size+px)*4,r=data[i],g=data[i+1],a=data[i+3];
      assert.ok(r+g<=255,`layer ${layer} pixel ${px},${py}: glass+frame overlap`);
      if(r>180)glass++;
      if(g>180)frame++;
      if(r===0&&g===0){minA=Math.min(minA,a);maxA=Math.max(maxA,a);}
      if(px===0||px===size-1||py===size-1)assert.equal(r+g,0,'texture wrap border must be pure wall');
      if(px===0){
        const right=base+(py*size+size-1)*4;
        assert.equal(data[i+3],data[right+3],'left/right wrap wall multiplier must match');
      }
    }
    if(layer===13){
      assert.equal(glass,0,'mechanical floor layer is louver blades rather than glass');
      assert.ok(frame>size*size*.2,'louver blades cover most of the band');
    }else{
      assert.ok(glass>size*size*.08,`layer ${layer} has glazed area`);
      assert.ok(frame>size*size*.02,`layer ${layer} has frame area`);
    }
    assert.ok(maxA-minA>=10,`layer ${layer} has baked wall relief`);
    signatures.add(data.subarray(base,base+size*size*4).reduce((h,v)=>(Math.imul(h,31)+v)>>>0,7));
  }
  assert.equal(signatures.size,NZ_FACADE_LAYERS,'facade layers are distinct');
});

test('NZ block material shares a mipmapped texture array and uses single-sample shader',()=>{
  const night={value:0};
  const mat=nzBlockMaterial(T,night);
  const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};
  mat.onBeforeCompile(shader);
  const tex=shader.uniforms.nzFacadeTex.value;
  assert.equal(tex,nzFacadeTexture(T));
  const mat2=nzBlockMaterial(T,night),shader2={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};
  mat2.onBeforeCompile(shader2);
  assert.equal(tex,shader2.uniforms.nzFacadeTex.value);
  mat2.dispose();
  assert.ok(tex.isDataArrayTexture);
  assert.equal(tex.image.depth,NZ_FACADE_LAYERS);
  assert.equal(tex.generateMipmaps,true);
  assert.equal(tex.minFilter,T.LinearMipmapLinearFilter);
  assert.equal(tex.colorSpace,T.NoColorSpace);
  assert.match(shader.fragmentShader,/textureGrad\(nzFacadeTex/);
  assert.equal((shader.fragmentShader.match(/textureGrad\(/g)||[]).length,1);
  assert.equal(shader.uniforms.night,night);
  mat.dispose();
});

test('outline buildings vary bay and storey pitch without moving walls or breaking roof flags',()=>{
  const build=seed=>{
    let out=null;
    const color=new T.Color(.8,.8,.8),roof=new T.Color(.3,.3,.3);
    nzBuildings(T).attach(0,0,[{x:0,z:0,y:0,bottom:0,top:24,seed,wall:color,tint:roof,
      points:[[-20,-8],[20,-8],[20,8],[-20,8]].map(([x,z])=>new T.Vector2(x,z))}],g=>out=g);
    return out;
  };
  const floors=new Set(),bays=new Set();
  const first=build(.5);
  for(const seed of [.5,.73,.98]){
    const g=build(seed);
    assert.deepEqual(Array.from(g.attributes.position.array),Array.from(first.attributes.position.array));
    let maxF=0,maxU=0,hasRoof=false;
    for(let i=0;i<g.attributes.facade.count;i++){
      const fy=g.attributes.facade.getY(i);
      if(fy===0){hasRoof=true;continue;}
      maxF=Math.max(maxF,fy);
      maxU=Math.max(maxU,g.attributes.uv.getX(i));
    }
    assert.ok(hasRoof&&maxF>=1);
    floors.add(maxF);bays.add(maxU);
  }
  assert.ok(floors.size>=3,`expected varied storey counts, got ${[...floors]}`);
  assert.ok(bays.size>=3,`expected varied bay counts, got ${[...bays]}`);
  const a=build(.42),b=build(.42);
  assert.deepEqual(Array.from(a.attributes.facade.array),Array.from(b.attributes.facade.array));
});
