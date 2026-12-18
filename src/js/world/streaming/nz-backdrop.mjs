// Each ring doubles its cell size. The fine edge midpoint is shared with
// the coarse neighbour so there are no T junctions along the mountain skyline.
export function nzBackdropGrid(tile,low=false){
  const vertices=[],indices=[],ids=new Map(),cells=new Map(),rings=[];
  const div=low?4:8,center=tile*8;
  function vertex(x,z){
    const key=x*100000+z;
    if(ids.has(key))return ids.get(key);
    const id=vertices.length/3;
    vertices.push(x,0,z);ids.set(key,id);
    return id;
  }
  function square(x,z,d,inner){
    const a=vertex(x,z),b=vertex(x,z+d),c=vertex(x+d,z+d),e=vertex(x+d,z);
    if(inner&&x>=-inner&&x<inner&&z+d===-inner){
      const m=vertex(x+d/2,z+d);
      indices.push(a,b,m,a,m,e,m,c,e);
    }else if(inner&&x>=-inner&&x<inner&&z===inner){
      const m=vertex(x+d/2,z);
      indices.push(a,b,m,b,c,m,c,e,m);
    }else if(inner&&z>=-inner&&z<inner&&x+d===-inner){
      const m=vertex(x+d,z+d/2);
      indices.push(a,b,m,b,c,m,a,m,e);
    }else if(inner&&z>=-inner&&z<inner&&x===inner){
      const m=vertex(x,z+d/2);
      indices.push(a,m,e,m,c,e,m,b,c);
    }else indices.push(a,b,e,b,c,e);
  }
  const cell=tile/div;
  for(let j=-8;j<8;j++)for(let i=-8;i<8;i++){
    cells.set(i*100+j,indices.length);
    for(let b=0;b<div;b++)for(let a=0;a<div;a++)square(i*tile+a*cell,j*tile+b*cell,cell,0);
  }
  const centralCount=indices.length;
  let inner=center;
  for(let step=cell*2;inner<tile*160;step*=2){
    const outer=step*40;
    if(outer<=inner)continue;
    for(let z=-outer;z<outer;z+=step)for(let x=-outer;x<outer;x+=step){
      if(x>=-inner&&x<inner&&z>=-inner&&z<inner)continue;
      square(x,z,step,inner);
    }
    rings.push({radius:outer,count:indices.length,vertices:vertices.length/3});
    inner=outer;
  }
  const middle=rings.find(r=>r.radius>=tile*20).count;
  return {positions:new Float32Array(vertices),indices:new Uint16Array(indices),
    cells,cell,centralCount,ids,div,rings,middle};
}

export function nzViewRange(buildings,roadLength,openDirections,quality){
  const max=quality==='low'?12000:quality==='medium'?17600:23200;
  const density=Math.min(1,buildings/360+Math.max(0,roadLength-3000)/24000);
  const open=(1-density)*(.55+.45*Math.min(1,openDirections/6));
  return 5400+(max-5400)*open;
}
