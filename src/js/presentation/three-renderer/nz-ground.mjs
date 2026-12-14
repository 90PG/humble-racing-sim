// Rasterise the surveyed turf, paving and OSM sidewalks into a local
// material mask. The existing terrain remains the sole contact surface.
// Each NZTM core owns its own cells, including inside shared render tiles.
export function nzGroundMask(index,ix,iz){
  const cover=index.groundCover(ix,iz),walks=new Set();
  const size=160,pixels=size;
  const x0=ix*size,z0=iz*size;
  for(let i=0;i<=size;i+=32)for(let j=0;j<=size;j+=32){
    for(const line of index.paths(x0+i,z0+j))walks.add(line);
  }
  if(!walks.size&&!cover.length)return null;
  const categories=new Uint8Array(size*size);
  let used=false;
  for(const encoded of cover){
    let data;
    try{data=atob(encoded)}catch{continue}
    if(data.length!==categories.length/4)continue;
    for(let k=0;k<data.length;k++){
      const code=data.charCodeAt(k);
      if(code)for(let j=0;j<4;j++)categories[4*k+j]|=(code>>(2*j))&3;
    }
    used=true;
  }
  // R and G hold independent probabilities, B is the mapped path and A
  // the positions of slab joints along the path. Do not create new geometry.
  const data=new Uint8Array(pixels*pixels*4);
  if(used)for(let i=0;i<categories.length;i++){
    const cat=categories[i];
    if(cat===1||cat===2)data[4*i+cat-1]=255;
  }
  for(const path of walks){
    const margin=path[0]+.52;
    for(let k=1;k<path.length-2;k+=2){
      const x=path[k]-x0,z=path[k+1]-z0,u=path[k+2]-x0,v=path[k+3]-z0;
      const dx=u-x,dz=v-z,length=Math.hypot(dx,dz);
      if(length<.05)continue;
      const iMin=Math.max(0,Math.floor(Math.min(x,u)-margin));
      const iMax=Math.min(pixels-1,Math.floor(Math.max(x,u)+margin));
      const jMin=Math.max(0,Math.floor(Math.min(z,v)-margin));
      const jMax=Math.min(pixels-1,Math.floor(Math.max(z,v)+margin));
      for(let j=jMin;j<=jMax;j++)for(let i=iMin;i<=iMax;i++){
        const a=i+.5-x,b=j+.5-z;
        const t=Math.max(0,Math.min(1,(a*dx+b*dz)/(length*length)));
        const support=Math.min(1,margin-Math.hypot(a-t*dx,b-t*dz));
        const p=4*(j*pixels+i);
        if(support*255<=data[p+2])continue;
        used=true;
        data[p+2]=Math.round(support*255);
        data[p+3]=Math.round(255*(.5+.5*Math.cos(t*Math.round(length/1.65)*2*Math.PI)));
      }
    }
  }
  return used?{data,pixels}:null;
}

export function nzGroundMaterial(T,tile,index,mesh){
  const mask=nzGroundMask(index,tile.ix,tile.iz);
  if(!mask)return;
  const tex=new T.DataTexture(mask.data,mask.pixels,mask.pixels);
  tex.magFilter=T.LinearFilter;
  tex.minFilter=T.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;
  tex.needsUpdate=true;
  const material=tile.imagery?mesh.material:mesh.material.clone();
  tile.nzCover=tex;
  const terrainShader=material.onBeforeCompile;
  material.customProgramCacheKey=()=>tile.imagery?'nz-garden-ortho':'nz-garden';
  material.onBeforeCompile=shader=>{
    shader.uniforms.nzCover={value:tex};
    shader.uniforms.nzOrigin={value:new T.Vector2(tile.x0-mesh.position.x,tile.z0-mesh.position.z)};
    const vary='varying vec2 nzPlot; varying float nzSlope;\n';
    shader.vertexShader=vary+'uniform vec2 nzOrigin;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n nzPlot=position.xz-nzOrigin; nzSlope=1.-abs(normal.y);');
    shader.fragmentShader=vary+'uniform sampler2D nzCover;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec4 maskNZ=texture2D(nzCover,nzPlot/160.);
      vec2 grassP=nzPlot*vec2(16.6,12.2);
      float grainNZ=.045*sin(grassP.x+grassP.y)*cos(grassP.x*.81-grassP.y*1.3)
                  +.065*cos(grassP.x*.29)*sin(grassP.y*.39);
      float nearNZ=1.-smoothstep(36.,110.,length(vViewPosition));
      float lumNZ=clamp(dot(diffuseColor.rgb,vec3(.28,.49,.23)),.09,.68);
      float grainScale=1.-smoothstep(.05,.19,max(fwidth(nzPlot.x),fwidth(nzPlot.y)));
      vec3 grassNZ=vec3(.166,.241,.087)*(.84+.74*lumNZ+grainNZ*grainScale);
      vec3 pavingNZ=vec3(.423,.405,.355)*(.78+.55*lumNZ+grainNZ*.34*grainScale);
      float vergeNZ=smoothstep(.21,.92,maskNZ.r);
      // Shaded banks in the orthophoto receive a second shadow in the
      // game. Recover some colour on steep, dark vegetated banks only.
      float greenNZ=smoothstep(.001,.012,diffuseColor.g-diffuseColor.r*.82);
      float bankNZ=smoothstep(.09,.41,nzSlope)*(1.-smoothstep(.09,.16,lumNZ));
      vec3 brushNZ=vec3(.107,.157,.065)*(1.+grainNZ*grainScale);
      diffuseColor.rgb=mix(diffuseColor.rgb,brushNZ,greenNZ*bankNZ*nearNZ*.79);
      diffuseColor.rgb=mix(diffuseColor.rgb,grassNZ,vergeNZ*.82*nearNZ);
      diffuseColor.rgb=mix(diffuseColor.rgb,pavingNZ,smoothstep(.28,.94,maskNZ.g)*.48*nearNZ);
      float pathNZ=smoothstep(.34,.69,maskNZ.b)*(.52+.44*nearNZ);
      diffuseColor.rgb=mix(diffuseColor.rgb,pavingNZ*(1.-.22*smoothstep(.8,.99,maskNZ.a)),pathNZ);
    `);
    terrainShader?.call(material,shader);
  };
  mesh.material=material;
  if(!tile.imagery)tile.nzGround=material;
}
