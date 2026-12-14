// 闭合赛道纵剖面按平面里程等距采样，以循环样条保持起终点及沿程坡度连续。
function circuitHeightProfile(heights){
  const n=heights.length;
  return fraction=>{
    const offset=fraction*n,i=Math.floor(offset),t=offset-i;
    const a=heights[(i+n-1)%n],b=heights[i%n],c=heights[(i+1)%n],d=heights[(i+2)%n];
    return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
  };
}

// 离线地形格网的坐标原点在赛道中央。首次进场时解包，再用双线性插值采样。
function circuitTerrainHeight(size,grid,encoded){
  const limit=grid-1,scale=limit/size;
  let terrain;
  return (x,z)=>{
    if(!terrain){
      const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
      terrain=new DataView(bytes.buffer);
    }
    const gx=clamp(x*scale+limit*.5,0,limit),gz=clamp(z*scale+limit*.5,0,limit);
    const ix=Math.min(Math.floor(gx),limit-1),iz=Math.min(Math.floor(gz),limit-1),i=iz*grid+ix;
    const north=lerp(terrain.getInt16(i*2,true),terrain.getInt16((i+1)*2,true),gx-ix);
    const south=lerp(terrain.getInt16((i+grid)*2,true),terrain.getInt16((i+grid+1)*2,true),gx-ix);
    return lerp(north,south,gz-iz)*.1;
  };
}
