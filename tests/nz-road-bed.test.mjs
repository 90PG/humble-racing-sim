import {test} from 'node:test';
import assert from 'node:assert/strict';
import {nzRoadBed,nzBedHeight} from '../src/js/world/terrain/nz-road-bed.mjs';

// Match the tile renderer's original two triangles and the exact draw
// buffers, without relying on its interpolation to check the geometry.
function terrain(x0,z0,datum,controls,portal=()=>0,survey){
  const div=8,cell=2.5,d=div+1,grid=d*d;
  const h=new Float32Array(grid),portals=new Uint8Array(grid);
  for(let i=0;i<grid;i++){
    const x=x0+i%d*cell,z=z0+Math.floor(i/d)*cell;
    h[i]=datum(x,z);
    portals[i]=portal(x,z);
  }
  const bed=nzRoadBed({x0,z0,div,cell,h,portals,terrain:survey});
  controls(bed);
  const data=bed.finish();
  const positions=new Float32Array((grid+(data?.extra.length||0))*3),indices=[],ranges=new Map();
  for(let i=0;i<grid;i++)positions.set([i%d*cell,h[i],Math.floor(i/d)*cell],3*i);
  for(const p of data?.extra||[])positions.set([p.x,p.y,p.z],p.id*3);
  for(let j=0;j<div;j++)for(let i=0;i<div;i++){
    const a=j*d+i;
    for(const bit of [0,1]){
      const id=a*2+bit,start=indices.length,span=data?.spans.get(id);
      if(span){
        indices.push(...span);
        ranges.set(id,[start,indices.length]);
      }else if(bit)indices.push(a+d,a+d+1,a+1);
      else indices.push(a,a+d,a+1);
    }
  }
  let area=0;
  assert.ok(positions.every(Number.isFinite));
  for(let j=0;j<indices.length;j+=3){
    const [a,b,c]=indices.slice(j,j+3).map(i=>3*i);
    const cross=(positions[b+2]-positions[a+2])*(positions[c]-positions[a])-
      (positions[b]-positions[a])*(positions[c+2]-positions[a+2]);
    assert.ok(cross>=-1e-6,'folded terrain face '+cross);
    area+=cross/2;
  }
  assert.ok(Math.abs(area-(div*cell)**2)<.0002,'lost or double-covered area '+area);
  const height=(x,z)=>{
    x-=x0;z-=z0;
    const i=Math.min(div-1,Math.floor(x/cell)),j=Math.min(div-1,Math.floor(z/cell)),k=j*d+i;
    const u=x/cell-i,v=z/cell-j;
    const base=u+v<=1?h[k]*(1-u-v)+u*h[k+1]+v*h[k+d]:
      h[k+d]*(1-u)+h[k+1]*(1-v)+h[k+d+1]*(u+v-1);
    return nzBedHeight(positions,indices,ranges,x,z,k*2+(u+v>1?1:0),base);
  };
  return {height,data,h};
}

test('a graded, bending shoulder in national coordinates meets the tyre and rendered terrain',()=>{
  const x=174080,z=-512480;
  const height=(u,v)=>62+.064*(u-x)-.026*(v-z);
  const points=[[-3,5.1],[2.5,5],[7.04,4.87],[8.45,4.99],[9.5,5.42],[11,7.5],[12.55,11.26],[12,17],[12.33,24]];
  const {data,height:ground}=terrain(x,z,(u,v)=>height(u,v)-.18,bed=>{
    for(let i=1;i<points.length;i++){
      const [a,b]=points[i-1],[c,d]=points[i];
      const vertex=(u,v)=>[x+u,height(x+u,z+v),z+v];
      bed.edge(...vertex(a,b),...vertex(c,d));
      bed.face(...vertex(a,b),...vertex(c,d),...vertex(6,13));
    }
  });
  assert.ok(data.extra.length>12);
  assert.equal(data.sides.length,0);
  for(let i=1;i<points.length;i++)for(let k=0;k<=100;k++){
    const [a,b]=points[i-1],[c,d]=points[i];
    const u=x+a+(c-a)*k/100,v=z+b+(d-b)*k/100;
    if(u<x||u>x+20||v<z||v>z+20)continue;
    const gap=height(u,v)-ground(u,v);
    assert.ok(gap>.001&&gap<.008,'exposed step '+gap+' at '+[u,v]);
  }
});

test('two independently built tiles share the road profile, even next to a portal mask',()=>{
  const y=(x,z)=>10+.03*z;
  const controls=({edge})=>edge(-2,y(-2,4.5),4.5,42,y(42,11),11);
  const left=terrain(0,0,(x,z)=>y(x,z)-.23,controls,x=>x===17.5?64:0);
  const right=terrain(20,0,(x,z)=>y(x,z)-.23,controls);
  for(let i=0;i<=400;i++){
    const z=i/20;
    assert.ok(Math.abs(left.height(20,z)-right.height(20,z))<.00002,'tile seam at '+z);
  }
  assert.ok(Math.abs(left.height(20,7.75)-y(20,7.75)+.005)<.00002);
});

test('a road abutting a drop keeps a retaining face and never fills a lower road or tunnel',()=>{
  const segment=({edge})=>edge(-1,16,8.4,22,16,8.4);
  const wall=terrain(0,0,()=>9,segment);
  assert.ok(wall.data.sides.length>0);
  assert.equal(wall.height(5,8.4),9);
  const portal=terrain(0,0,()=>15.2,segment,()=>64);
  assert.ok(Math.abs(portal.height(5,8.4)-15.2)<.00001);
  const lower=terrain(0,0,()=>15.5,bed=>{
    segment(bed);
    bed.face(0,15.7,4,20,15.7,4,20,15.7,15);
    bed.face(0,15.7,4,20,15.7,15,0,15.7,15);
  });
  for(let k=1;k<100;k++)assert.ok(lower.height(k*.2,8.4)<=15.7);
  assert.ok(lower.data.sides.length>0);
  assert.equal(terrain(0,0,()=>9,({face})=>face(0,20,0,10,20,0,0,20,10)).data,null);
});

test('a trough between junction triangles stays below both road faces',()=>{
  const sites=[[1.2,12,3.4],[18.6,12,3.4],[9,11.55,4.1],[9.9,12,14]];
  const {height}=terrain(0,0,()=>11.23,({edge,face})=>{
    for(const [i,j] of [[0,1],[1,3],[3,0]]){
      edge(...sites[i],...sites[j]);
      face(...sites[i],...sites[j],...sites[2]);
    }
  });
  for(const [i,j] of [[0,1],[1,3],[3,0]])for(let a=0;a<=50;a++)for(let b=0;b<=50-a;b++){
    const [x,y,z]=sites[i].map((v,k)=>(v*a+sites[j][k]*b+sites[2][k]*(50-a-b))/50);
    assert.ok(height(x,z)<y,'terrain penetrated the banked junction');
  }
});

test('a deck without perimeter constraints still clears high terrain only beneath its face',()=>{
  const {height,data}=terrain(0,0,()=>12,({face})=>face(5.2,11.9,6.2,14,11.9,6.2,8,11.9,14.2));
  assert.ok(data?.spans.size);
  for(let i=0;i<=40;i++)for(let j=0;j+i<=40;j++){
    const x=5.2+(8.8*i+2.8*j)/40,z=6.2+8*j/40;
    assert.ok(height(x,z)<11.9,'terrain over deck at '+[x,z]);
  }
  assert.equal(height(1,1),12);
  assert.equal(height(17,18),12);
});

test('a hillside verge uses the natural ground when a lower parallel cut depressed the grid',()=>{
  const control=({edge,face})=>{
    for(const [z,y] of [[6,30],[10,33]]){
      edge(-1,y,z,21,y,z);
      const end=z+(y===30?-4:4);
      face(0,y,z,20,y,z,0,y,end);
      face(20,y,z,0,y,end,20,y,end);
    }
  };
  const {height,data}=terrain(0,0,()=>29.95,control,undefined,(x,z)=>z>=9?33:30);
  assert.equal(data.sides.length,0);
  for(let i=1;i<200;i++){
    const x=i*.1;
    assert.ok(Math.abs(height(x,10)-32.995)<.001);
    assert.ok(Math.abs(height(x,6)-29.995)<.001);
    assert.ok(height(x,5)<30);
  }
  const drop=terrain(0,0,()=>29.95,control,undefined,()=>30);
  assert.ok(drop.data.sides.length>0);
  assert.ok(drop.height(8,10)<31);
});

test('a high verge cannot raise the inner triangle of a tight bend through the lower lane',()=>{
  const {height}=terrain(0,0,()=>12,({edge,face})=>{
    edge(2,13,10.15,19,13,10.15);
    face(5.3,12.25,8.35,9.8,12.25,8.35,7.5,12.25,9.65);
  });
  assert.ok(height(7.5,10.15)>12.98);
  for(let i=0;i<30;i++)for(let j=0;j<=30-i;j++){
    const x=5.3+(4.5*i+2.2*j)/30,z=8.35+1.3*j/30;
    assert.ok(height(x,z)<12.25,'clearance in an adjacent cell at '+[x,z]);
  }
});

test('a high bridge cannot suppress the transition beside the lower street',()=>{
  const {height}=terrain(0,0,()=>9.65,({edge,face})=>{
    edge(-1,10,9.98,21,10,9.98);
    face(0,17,0,20,17,0,20,17,20);
    face(0,17,0,20,17,20,0,17,20);
  });
  assert.ok(height(10,10)>9.99&&height(10,10)<10);
  assert.equal(Math.round(height(10,15)*100),965);
});

test('a dense banked trail keeps its full riding surface and tile seam without runaway interior splits',()=>{
  const vertex=(i,j)=>{
    const t=i/8,side=j/4-1;
    return [18+4*t,10+.3*side*side+.05*Math.cos(t*10),8.72+.91*side+.34*t];
  };
  const strips=[];
  for(let i=0;i<8;i++)for(let j=0;j<8;j++){
    const a=vertex(i,j),b=vertex(i,j+1),c=vertex(i+1,j),d=vertex(i+1,j+1);
    strips.push([a,b,c],[b,d,c]);
  }
  const controls=({edge,face})=>{
    for(let i=0;i<8;i++){
      for(const [a,b,c] of strips.slice(16*i,16*i+16))face(...a,...b,...c);
      for(const j of [0,8])edge(...vertex(i,j),...vertex(i+1,j));
    }
  };
  const left=terrain(0,0,()=>10.18,controls),right=terrain(20,0,()=>10.18,controls);
  for(const {data} of [left,right])assert.ok(data.extra.length<1000);
  for(const [a,b,c] of strips)for(let i=0;i<=10;i++)for(let j=0;j+i<=10;j++){
    const [x,y,z]=a.map((v,k)=>(i*v+j*b[k]+(10-i-j)*c[k])/10);
    assert.ok((x<20?left:right).height(x,z)<y,'exposed terrain at '+[x,z]);
  }
  for(let i=0;i<=400;i++){
    const z=i/20;
    assert.ok(Math.abs(left.height(20,z)-right.height(20,z))<.00002,'tile seam at '+z);
  }
});
