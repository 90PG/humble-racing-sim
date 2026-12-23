// Common NCEC rear deck, in mm. The NC1/3 side elevations put the soft-top
// landing 80 mm behind the rear axle. NC2's open elevation shows the lid.
export const ncLanding=[610.13,934,-1245];

export function ncDeck(source){
  const xyz=source.xyz.slice(),paint=[],paintNormals=[];
  // Resolve the boundaries from the shared Blender export, independent of
  // triangle ordering. Keep both lamp corners and arch crests in place.
  function pair(x,y,z){
    return [1,-1].map(side=>{
      const i=xyz.findIndex((v,i)=>i%3===0&&v===side*x&&xyz[i+1]===y&&xyz[i+2]===z);
      if(i<0)throw new Error('NC deck boundary missing at '+[x,y,z]);
      return i/3;
    });
  }
  const front=pair(582,950,-1350),arch=pair(799.183,838.564,-1319);
  const outer=pair(541.69,855.823,-1906.148),end=pair(303,848,-1952.344);
  const boundary=new Set([...front,...arch,...outer,...end]);
  for(let i=0;i<source.paint.length;i+=3){
    const face=source.paint.slice(i,i+3);
    if(!face.every(v=>boundary.has(v)))paint.push(...face);
  }
  // Landing stays on the original door-to-arch plane. Three transverse
  // cuts give the lid a gradual roll without changing the bumper seam.
  const [x,y,z]=ncLanding;
  front.forEach((v,i)=>xyz.splice(3*v,3,i?-x:x,y,z));
  // Half-widths intersect the plane through arch, outer lamp and landing.
  const rows=[front];
  for(const [w,h,d] of [[541.092,921,-1510],[507.760,898,-1740],[513.063,876,-1860]]){
    const i=xyz.length/3;
    xyz.push(w,h,d,-w,h,d);
    rows.push([i,i+1]);
  }
  rows.push(outer);
  // Interpolate the longitudinal tangent only within the lid. The two
  // outer strips have their own normals to keep the shoulder crease.
  const slope=new Map();
  const tangents=[.012,.07,.134,.255,.30,.30];
  for(const [i,row] of [...rows,end].entries()){
    for(const v of row)slope.set(v,tangents[i]);
  }
  function lid(...face){
    for(const v of face){
      const s=slope.get(v),n=1/Math.hypot(1,s);
      paintNormals.push(paint.length,0,n,-s*n);
      paint.push(v);
    }
  }
  for(let i=1;i<rows.length;i++){
    const [a,b]=rows[i-1],[c,d]=rows[i];
    lid(a,c,b,b,c,d);
    paint.push(arch[0],c,a,arch[1],b,d);
  }
  lid(outer[0],end[0],outer[1],outer[1],end[0],end[1]);
  return {mesh:{...source,xyz,paint},paintNormals};
}
