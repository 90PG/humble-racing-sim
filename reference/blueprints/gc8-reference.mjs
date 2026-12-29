// Local review geometry. Reference surfaces have no game registration.
export function referenceShell(T,parts,colors,paint){
  const shell=new T.Group(),mats={paint:paint.clone()};
  for(const [tag,positions,indices] of parts){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mat=mats[tag]??=new T.MeshStandardMaterial({color:colors[tag],roughness:.55});
    mat.side=T.DoubleSide;
    shell.add(new T.Mesh(geo,mat));
  }
  return {shell,coat:mats.paint};
}
