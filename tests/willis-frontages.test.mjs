import test from 'node:test';
import assert from 'node:assert/strict';
import {willisFace,willisShop} from '../src/js/world/willis-frontages.mjs';

test('Willis shopfronts face the street on both sides and exclude the Aon corner',()=>{
  function face(s,t,sign){
    const u=-.406,v=.914;
    return willisFace({x:165290.54+s*u+t*v,z:-21880.36+s*v-t*u,dx:0,dz:0,u:sign*u,v:sign*v});
  }
  assert.equal(face(42,-7,-1)[1],'lantern');
  assert.equal(face(42,-7,1),null);
  assert.equal(face(42,10,1),null);
  assert.equal(face(72,10,1)[1],'cream');
  assert.equal(face(335,-10,-1)[1],'hotel');
  assert.equal(face(493,9,1)[1],'fins');
  assert.equal(face(500,-40,-1),null);
  for(let s=35;s<670;s+=5)for(const side of [-1,1]){
    const profile=face(s,side*9,side);
    if(!profile)continue;
    for(const w of [2.8,5,12,23.1,37])willisShop(profile,w,2,1,11,1.8,(a,b,y,h,d,e)=>{
      assert.ok(a>=0&&b<=w+.001&&a<b&&h>0&&e>d);
    });
  }
});
