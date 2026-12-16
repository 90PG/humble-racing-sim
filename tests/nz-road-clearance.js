// Browser probe for final rendered surfaces. Keep distance bands separate:
// outer chunks may extend past the active terrain window.
(radius=300)=>{
  // Playwright's Python binding passes null for an omitted argument.
  radius??=300;
  const {x,z}=game.car.position;
  const result={road:{},shoulder:{},unloaded:0,covered:0,partial:0};
  const far=stream.far,grid=stream.terrainGrid;
  for(const entry of stream.tiles.values()){
    const t=entry.partial??entry;
    if(!t.h)continue;
    if(entry.partial)result.partial++;
    const start=grid.cells.get((t.ix-far.position.x/TILE)*100+t.iz-far.position.z/TILE);
    const index=far.geometry.index.array;
    if(start!=null&&index[start]!==index[start+1])result.covered++;
  }
  game.scene.traverseVisible(mesh=>{
    const geo=mesh.geometry,attr=geo?.attributes;
    const key=attr?.laneMark?'road':attr?.nzVerge?'shoulder':null;
    if(!key)return;
    const p=attr.position.array,index=geo.index.array;
    const point=i=>[p[i*3]+mesh.position.x,p[i*3+1]+mesh.position.y,p[i*3+2]+mesh.position.z];
    for(let j=0;j<index.length;j+=3){
      const a=point(index[j]),b=point(index[j+1]),c=point(index[j+2]);
      if(Math.hypot(a[0]-x,a[2]-z)>radius+100)continue;
      const abx=b[0]-a[0],aby=b[1]-a[1],abz=b[2]-a[2];
      const acx=c[0]-a[0],acy=c[1]-a[1],acz=c[2]-a[2];
      if(Math.abs(abx*acz-acx*abz)<.00001)continue;
      const n=Math.min(48,Math.max(3,Math.ceil(Math.max(Math.hypot(abx,abz),Math.hypot(acx,acz))/.62)));
      function check(u,v){
        const px=a[0]+u*abx+v*acx,pz=a[2]+u*abz+v*acz,y=a[1]+u*aby+v*acy;
        const d=Math.hypot(px-x,pz-z);
        if(d>radius)return;
        const entry=stream.tiles.get(tileKey(Math.floor(px/TILE),Math.floor(pz/TILE)));
        const tile=entry?.partial??entry;
        const ground=tileSurfaceHeight(tile,px,pz);
        if(!Number.isFinite(ground)){result.unloaded++;return}
        const band=d<=157?'near':'outer';
        const s=result[key][band]??={count:0,above:0,over1cm:0,over10cm:0,max:-Infinity};
        const height=ground-y;
        s.count++;
        if(height>.001)s.above++;
        if(height>.01)s.over1cm++;
        if(height>.1)s.over10cm++;
        if(height>s.max){
          s.max=height;
          s.worst=[px,y,pz,ground,tile.cell,tile.roadBed?.points??0];
          if(height>.001)s.triangle={a,b,c,j,count:p.length/3,ids:Array.from(index.slice(j,j+3)),
            uv:Array.from(index.slice(j,j+3)).map(i=>[attr.uv.getX(i),attr.uv.getY(i)]),origin:mesh.position.toArray()};
        }
      }
      check(1/3,1/3);
      for(let i=0;i<=n;i++)for(let k=0;k+i<=n;k++)check(i/n,k/n);
    }
  });
  return result;
}
