// Sample the union of projected triangles on a 1 m grid, once per model.
// Height is local to the model base. Covered passages also cast a shadow.
export function footprint(mesh,minHeight=3){
  const cells=new Set();
  mesh.updateWorldMatrix(true,false);
  const {geometry:g,matrixWorld:{elements:m}}=mesh;
  const p=g.attributes.position;
  function vertex(i){
    const id=g.index?g.index.getX(i):i;
    const x=p.getX(id),y=p.getY(id),z=p.getZ(id);
    return [m[0]*x+m[4]*y+m[8]*z+m[12],y,m[2]*x+m[6]*y+m[10]*z+m[14]];
  }
  for(let i=0;i<(g.index??p).count;i+=3){
    const [ax,ay,az]=vertex(i),[bx,by,bz]=vertex(i+1),[cx,cy,cz]=vertex(i+2);
    if(Math.max(ay,by,cy)<minHeight)continue;
    const dx=bx-ax,dz=bz-az,ex=cx-ax,ez=cz-az;
    const det=dx*ez-dz*ex;
    if(Math.abs(det)<1e-9)continue;
    for(let x=Math.ceil(Math.min(ax,bx,cx));x<=Math.max(ax,bx,cx);x++){
      for(let z=Math.ceil(Math.min(az,bz,cz));z<=Math.max(az,bz,cz);z++){
        const u=((x-ax)*ez-(z-az)*ex)/det,v=((z-az)*dx-(x-ax)*dz)/det;
        if(u>=0&&v>=0&&u+v<=1&&ay+u*(by-ay)+v*(cy-ay)>=minHeight)cells.add(x+','+z);
      }
    }
  }
  return cells;
}

export function overlaps(meshes){
  const owners=new Map(),rows=[];
  for(const mesh of meshes){
    const counts=new Map();
    for(const cell of footprint(mesh)){
      const others=owners.get(cell)??[];
      for(const other of others){
        if(!counts.has(other))counts.set(other,{a:other,b:mesh.name,sampleXZ:cell,cells:0});
        counts.get(other).cells++;
      }
      others.push(mesh.name);
      owners.set(cell,others);
    }
    rows.push(...counts.values());
  }
  return rows.sort((a,b)=>b.cells-a.cells);
}
