import {vehicleField} from './vehicle-records.mjs';
import cuts from './exhaust-cuts.mjs';

// Exhaust finishers in body coordinates (mm). X is positive on vehicle left.
// Depth is measured aft of the axle midpoint. Keep adjacent tips on the same
// station unless the bumper steps forward between them.
const exhausts=Object.entries(vehicleField('exhaust'));
export const nativeExhausts=new Set(exhausts.filter(([,e])=>e.native).map(([id])=>id));
export const exhaustLayouts=Object.fromEntries(exhausts.filter(([,e])=>e.tips).map(([id,e])=>[id,e.tips]));
export const ndTips=exhaustLayouts.nd;

// Remove only the old discs. Some models share the same material with
// diffuser blades, indicator lenses, grille surrounds and hood vents.
function stripDiscs(id,mesh,key,tips){
  const out=[],src=mesh[key]??[],p=mesh.xyz;
  for(let i=0;i<src.length;i+=3){
    const tri=src.slice(i,i+3);
    const old=tips.some(({x,y,rx,ry,style})=>tri.every(j=>{
      const u=p[3*j],v=p[3*j+1],z=p[3*j+2];
      if(style==='side')return Math.abs(u-x)<50&&z<-550&&z>-820&&v<250;
      // The old single Cayman bezel flares 10 mm wider at the top.
      const width=id==='cayman98727'?101:rx;
      // The revised Crown bezel sits 7 mm above its old silhouette.
      const height=id==='grs184'?ry+7:ry;
      return z<-1500&&Math.abs(u-x)<=width+2&&Math.abs(v-y)<=height+2;
    }));
    if(!old)out.push(...tri);
  }
  return out;
}

const circle=Array.from({length:10},(_,i)=>[Math.cos(i*Math.PI/5),Math.sin(i*Math.PI/5)]);
const octagon=Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4),Math.sin(i*Math.PI/4)]);
const box=[[1,.65],[.84,1],[-.84,1],[-1,.65],[-1,-.65],[-.84,-1],[.84,-1],[1,-.65]];
export function buildTailpipe(mesh,{x,y,depth,rx,ry,style,wallThickness},length,segments=10){
  const {xyz,metal,grille}=mesh;
  const side=Math.sign(x),wide=style==='trapezoid';
  const contour=wide||style==='box'?box:segments===8?octagon:circle;
  const wall=wallThickness??(wide?19:Math.max(5,Math.round(Math.min(rx*.17,ry*.25))));
  function ring(inset,offset){
    return contour.map(([u,v])=>{
      const dy=v*(ry-inset);
      let dx=u*(rx-inset);
      // G07 finishers rake with the corners of the bumper.
      if(wide)dx=dx*.88-side*v*17;
      const z=-depth+offset+(wide?side*dx*.414-dy*.39:0);
      const index=xyz.length/3;
      if(style==='side')xyz.push(x-side*offset,y+dy,-depth+side*dx);
      else xyz.push(x+dx,y+dy,z);
      return index;
    });
  }
  const root=ring(0,length),lip=ring(0,0),bore=ring(wall,5),end=ring(wall,length-18);
  for(let i=0;i<lip.length;i++){
    const j=(i+1)%lip.length;
    metal.push(lip[i],lip[j],root[j],lip[i],root[j],root[i],
      lip[i],bore[i],bore[j],lip[i],bore[j],lip[j]);
    grille.push(bore[j],bore[i],end[i],bore[j],end[i],end[j]);
  }
  for(let i=2;i<lip.length;i++)grille.push(end[0],end[i],end[i-1]);
  return root;
}

function addTip(mesh,tip,[length,rim],index){
  // The baked socket defines the number of sides of its matching barrel.
  const root=buildTailpipe(mesh,tip,length,rim.length);
  for(let i=0;i<root.length;i++){
    const j=(i+1)%root.length;
    // Keep the extra stations where a bumper crease crosses the opening.
    // Bridge these back to a single straight barrel facet.
    const edge=rim[i].map(k=>index[k]);
    for(let k=1;k<edge.length;k++)mesh.trim.push(edge[k],edge[k-1],root[i]);
    mesh.trim.push(root[i],root[j],edge.at(-1));
  }
}

// Replace each cut triangle in its original slot. This preserves corner
// normal indices on the E46 and chart indices on the C6 and A3.
function replaceFaces(buffer,changes,vertex,stride){
  for(const [face,triangles] of Object.entries(changes)){
    const patch=triangles.flatMap(vertex);
    buffer.splice(face*stride,stride,...patch.slice(0,stride));
    buffer.push(...patch.slice(stride));
  }
}

function applyCuts(shape,mesh,tips,patch){
  const index=[],existing=new Map();
  for(let i=0;i<mesh.xyz.length;i+=3)existing.set(mesh.xyz.slice(i,i+3).join(),i/3);
  for(let i=0;i<patch.xyz.length;i+=3){
    const xyz=patch.xyz.slice(i,i+3),key=xyz.join();
    if(!existing.has(key)){
      existing.set(key,mesh.xyz.length/3);
      mesh.xyz.push(...xyz);
    }
    index.push(existing.get(key));
  }
  if(shape.mesh){
    mesh.trim=mesh.trim.slice();
    for(const [key,changes] of Object.entries(patch.cuts)){
      if(key!=='trim')mesh[key]=mesh[key].slice();
      replaceFaces(mesh[key],changes,i=>index[i],3);
    }
  }else{
    mesh.trim=[];
    shape.exhaustPanels=patch;
  }
  shape.exhaustStart={trim:mesh.trim.length,metal:mesh.metal.length,grille:mesh.grille.length};
  tips.forEach((tip,i)=>addTip(mesh,tip,patch.sockets[i],index));
}

// CL7 and X6 M build non-indexed panels directly in metres.
export function cutExhaustPanel(shape,key,vertices){
  const patch=shape.exhaustPanels,changes=patch?.cuts[key];
  if(changes)replaceFaces(vertices,changes,i=>patch.xyz.slice(3*i,3*i+3).map(n=>n/1000),9);
}

export function fitExhausts(shapes){
  for(const [id,tips] of Object.entries(exhaustLayouts)){
    if(nativeExhausts.has(id))continue;
    const shape=shapes[id],src=shape.mesh??{xyz:[]};
    // The 1.4 TSI shares the GTI shell and its original left/right discs.
    const discs=id==='golf7tsi'?exhaustLayouts.gti7:tips;
    const mesh={...src,xyz:src.xyz.slice(),
      metal:stripDiscs(id,src,'metal',discs),grille:stripDiscs(id,src,'grille',discs)};
    // Remove the C6's printed rings and the A3's separate decal quad.
    if(shape.trimChart){
      const chart=shape.trimChart;
      const faces=[],remove=new Set();
      for(const [i,...uv] of chart.faces){
        const rear=src.trim.slice(3*i,3*i+3).every(j=>src.xyz[3*j+2]<-1900&&src.xyz[3*j+1]<400);
        if(rear)remove.add(i);
        else faces.push([i,...uv]);
      }
      if(chart.decal){
        mesh.trim=src.trim.filter((_,i)=>!remove.has(Math.floor(i/3)));
        for(const face of faces)face[0]-=[...remove].filter(i=>i<face[0]).length;
      }
      shape.trimChart={...chart,faces};
    }
    if(cuts)applyCuts(shape,mesh,tips,cuts[id]);
    if(shape.mesh)shape.mesh=mesh;
    else if(cuts)shape.exhaustMesh=mesh;
  }
}
