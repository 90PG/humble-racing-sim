// Common NCEC rear deck, in mm. The NC1/3 side elevations put the soft-top
// landing 80 mm behind the rear axle. NC2's open elevation shows the lid.
export const ncLanding=[610.13,934,-1245];

export const rhtLanding=[592,951,-1430];

// Shared outer edge of the moveable tonneau and the fixed shoulders.
export const rhtShoulder=[[656.23,907,-888],[584.63,951,-1220]];

export function ncDeck(source,rht=false){
  const xyz=source.xyz.slice(),paint=[];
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
  const [x,y,z]=rht?rhtLanding:ncLanding;
  front.forEach((v,i)=>xyz.splice(3*v,3,i?-x:x,y,z));
  // Half-widths intersect the plane through arch, outer lamp and landing.
  const rows=[front];
  const cuts=rht
    ?[[583.560,935,-1510],[543.325,900,-1740],[530.665,876,-1860]]
    :[[541.092,921,-1510],[507.760,898,-1740],[513.063,876,-1860]];
  for(const [w,h,d] of cuts){
    const i=xyz.length/3;
    xyz.push(w,h,d,-w,h,d);
    rows.push([i,i+1]);
  }
  rows.push(outer);
  // Each transverse strip is one planar facet, including the rear lip.
  for(let i=1;i<rows.length;i++){
    const [a,b]=rows[i-1],[c,d]=rows[i];
    paint.push(a,c,b,b,c,d);
    paint.push(arch[0],c,a,arch[1],b,d);
  }
  paint.push(outer[0],end[0],outer[1],outer[1],end[0],end[1]);
  const mesh={...source,xyz,paint};
  if(rht){
    // Replace the two triangles spanning the fabric shelf with a recessed
    // well. Keep the fixed strip behind the hoops and the two side fillets.
    const sides=pair(654,875,-785),rim=new Set([...front,...sides]);
    const trim=mesh.trim=[];
    for(let i=0;i<source.trim.length;i+=3){
      const tri=source.trim.slice(i,i+3);
      if(!tri.every(v=>rim.has(v)))trim.push(...tri);
    }
    const door=pair(727,865,-645),crest=pair(800.87,834,-1080);
    // Retessellate the shoulder up to the exact tonneau perimeter.
    // Do not overlap the export's diagonal or leave trim visible below it.
    const patch=new Set([...door,...crest,...front]);
    for(let i=paint.length-3;i>=0;i-=3){
      if(paint.slice(i,i+3).every(v=>patch.has(v)))paint.splice(i,3);
    }
    const lip=rhtShoulder.map(([x,y,z])=>{
      const i=xyz.length/3;
      xyz.push(x,y,z,-x,y,z);
      return [i,i+1];
    });
    for(const i of [0,1]){
      const face=[door[i],lip[0][i],lip[1][i],front[i]];
      if(!i)face.reverse();
      for(let j=1;j<face.length;j++)paint.push(crest[i],face[j-1],face[j]);
    }
    const at=xyz.length/3;
    xyz.push(643,894,-888,-643,894,-888, 605,395,-888,-605,395,-888,
      576,395,z,-576,395,z);
    const quad=(a,b,c,d)=>trim.push(a,b,c,a,c,d);
    quad(sides[1],sides[0],at,at+1);
    quad(at+1,at,at+2,at+3);
    quad(at+3,at+2,at+4,at+5);
    quad(at+5,at+4,front[0],front[1]);
    quad(at,front[0],at+4,at+2);
    quad(at+1,at+3,at+5,front[1]);
  }
  // The export's solid wedge hoops are replaced by open cabin hoops.
  // Identify their three depth stations without reindexing body vertices.
  const hoop=i=>[796,810,881].includes(-xyz[3*i+2])&&xyz[3*i+1]>=873&&Math.abs(xyz[3*i])<=469;
  const trim=[];
  for(let i=0;i<mesh.trim.length;i+=3){
    const face=mesh.trim.slice(i,i+3);
    if(!face.every(hoop))trim.push(...face);
  }
  mesh.trim=trim;
  delete mesh.metal; // Only the two hoop fronts in the NC export.
  return {mesh};
}
