import cuts from './exhaust-cuts.mjs';

// Exhaust finishers in body coordinates (mm). X is positive on vehicle left.
// Depth is measured aft of the axle midpoint. Keep adjacent tips on the same
// station unless the bumper steps forward between them.
function outlet(x,y,depth,rx,ry=rx,style='round'){
  return {x,y,depth,rx,ry,style};
}
function pair(x,...args){
  return [outlet(x,...args),outlet(-x,...args)];
}
// The ND's right-hand pair hangs under a shared scallop, not two punched
// holes. Its sockets are built together with the interchangeable valance.
export const ndTips=[outlet(-246,220,1932,33),outlet(-326,220,1932,33)];
const ndIds=['nd115','nd120','nd215','nd220','nd315','nd320','nd','nd12r','nd1rf','nd2rf','nd3rf'];
export const nativeExhausts=new Set(['fl5','ep3','ep3fl',...ndIds]);
const ep3=[outlet(-396,268,1992,37),outlet(-480,268,1980,37)];
const m3=[...pair(233,269,2345,43),...pair(329,269,2345,43)];
const wrx=[...pair(497,333,2291,39),...pair(590,333,2270,39)];
const cayman=pair(65,335,2148,57,46);
export const exhaustLayouts={
  ...Object.fromEntries(ndIds.map(id=>[id,ndTips])),
  rx8:pair(625,323,2156,65,60),
  grs184:pair(641,284,2573,86,51,'box'),
  majesta04:pair(561,335,2605,70,42),
  gryaris:pair(557,281,1908,61),
  ep3,ep3fl:ep3,fd2:[outlet(-531,367,2300,62)],
  // These three tips are welded into the FL5 diffuser in the Blender mesh.
  fl5:[outlet(0,257,2245,58),...pair(125,257,2238,45.5)],
  e46m3:m3,e46m3cab:m3,
  e87120i:[outlet(501,311,2099,54,32)],
  e90:pair(503,289,2353,54),
  e90323:[outlet(502,275,2345,41),outlet(592,275,2345,41)],
  m3g80:[...pair(312,311,2500,51),...pair(427,311,2485,51)],
  x7g07:pair(682,472,2635,141,55,'trapezoid'),
  r32:[outlet(500,208,2230,40),outlet(590,208,2230,40)],
  r34:[outlet(500,208,2277,40),outlet(590,208,2277,40)],
  r35:[...pair(531,248,2275,56),...pair(671,248,2262,56)],
  evo3:[outlet(482,349,2210,38),outlet(565,349,2210,38)],
  vipervx:pair(960,203,706,94,36,'side'),
  f458italia:[outlet(0,365,2132,53),...pair(112,365,2132,54)],
  f458speciale:pair(337,390,2143,68),
  cayman987:cayman,cayman98727:[outlet(0,335,2148,91,45,'box')],
  focusrs:pair(450,305,2116,65),
  f60jcw:pair(580,314,2127,57),
  c6z06:[...pair(107,256,2176,47.5),...pair(210,256,2176,47.5)],
  sq7:[...pair(593,381,2563,63,46,'box'),...pair(725,381,2546,63,46,'box')],
  a3rally:[outlet(0,320,2163,55)],
  gti7:pair(492,300,2035,47),
  golf7r:[...pair(400,296,2065,47),...pair(502,296,2042,47)],
  wrxsti:wrx,wrx,
  cl7:pair(562,255,2350,41),r53:pair(57,239,1792,47),
  x6mf96:[...pair(583,389,2508,53),...pair(716,389,2482,53)]
};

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
const box=[[1,.65],[.84,1],[-.84,1],[-1,.65],[-1,-.65],[-.84,-1],[.84,-1],[1,-.65]];
export function buildTailpipe(mesh,{x,y,depth,rx,ry,style,wallThickness},length){
  const {xyz,metal,grille}=mesh;
  const side=Math.sign(x),wide=style==='trapezoid';
  const contour=wide||style==='box'?box:circle;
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
  const root=buildTailpipe(mesh,tip,length);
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

// CL7, R53 and X6 M build non-indexed panels directly in metres.
export function cutExhaustPanel(shape,key,vertices){
  const patch=shape.exhaustPanels,changes=patch?.cuts[key];
  if(changes)replaceFaces(vertices,changes,i=>patch.xyz.slice(3*i,3*i+3).map(n=>n/1000),9);
}

export function fitExhausts(shapes){
  for(const [id,tips] of Object.entries(exhaustLayouts)){
    if(nativeExhausts.has(id))continue;
    const shape=shapes[id],src=shape.mesh??{xyz:[]};
    const mesh={...src,xyz:src.xyz.slice(),
      metal:stripDiscs(id,src,'metal',tips),grille:stripDiscs(id,src,'grille',tips)};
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
