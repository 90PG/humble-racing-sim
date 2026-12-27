// VW Golf VII 1.4 TSI / GTI / R（golf7Shape）。
// 自 body-shapes.mjs 按车族拆分；条目为纯数据对象，聚合层 CAR_SHAPES spread 合并。
import {gti7Mesh,gti7Roofline,gti7SideGlass,golf7rMesh,golf7rRoofline,golf7rSideGlass} from '../golf7-mesh.mjs';


function golf7Shape(r){
  const drop=r?.006:0;
  return {
    mesh:r?golf7rMesh:gti7Mesh,roofline:r?golf7rRoofline:gti7Roofline,sideGlass:r?golf7rSideGlass:gti7SideGlass,
    rimColor:r?0xc1c6cd:0xaeb4bc,silverMirrors:r,sill:.194-drop,frontSill:.194-drop,archLiners:true,
    headIntensity:.5,paintRoughness:.4,
    body:[[r?-2.086:-2.0825,0,.594-drop],[-1.3155,.883714,.900043-drop],
      [1.3155,.8995,.807958-drop],[r?2.19:2.1855,0,.518-drop]],
    cabin:[[.886544-drop,.8225,-1.448,.943,.7809,.994139-drop],[1.419-drop,.5688,-.501,.005,.5596,1.442-drop]],
    windscreen:[.978-drop,.726,1.13,1.442-drop],
    headCenter:[.675,.675-drop,1.9112],rearIndicator:[.702,.888-drop,-1.78745]
  };
}

// 普通版沿用五门车壳。仅替换贴在前后杠上的色块，坐标单位 mm。
function tsiMesh(){
  const {red,xyz,grille,...shell}=gti7Mesh;
  const mesh={...shell,xyz:xyz.slice(),grille:[],grilleSide:[],metal:shell.metal.slice(),fog:[]};
  // 保留上中网和尾部，去掉 GTI 下进气口和三道横片。
  for(let i=0;i<grille.length;i+=3){
    const j=grille[i]*3;
    if(xyz[j+1]>518||xyz[j+2]<0)mesh.grille.push(...grille.slice(i,i+3));
  }
  // 银边沿用中网折角，上沿下移 9 mm，沿斜面向前补偿。
  mesh.metal.push(...red);
  for(const index of new Set(red)){
    const j=index*3;
    if(xyz[j+1]>630){
      mesh.xyz[j+1]-=9;
      mesh.xyz[j+2]+=3.6;
    }
  }
  // 按原车杠面分段，使每块饰片贴合转角。每端取上下边的高度。
  const rim=[[0,2185.5],[443,2155.5],[551,2120.5],[743,1943.7],[854.895,1764.668]];
  function strip(part,offset,sections,profile=rim){
    const rear=offset<0;
    for(const side of [1,-1]){
      let prev;
      for(const [x,low,high] of sections){
        const k=profile.findIndex(([u])=>u>=x);
        const [a,z]=profile[Math.max(0,k-1)],[b,end]=profile[k];
        const depth=x===0?z:z+(end-z)*(x-a)/(b-a);
        const i=mesh.xyz.length/3;
        for(const y of [low,high])mesh.xyz.push(side*x,y,depth+(rear?(594-y)*.162:(y-518)*.129)+offset);
        if(prev!=null)part.push(...((side>0)!==rear?[prev,i,i+1,prev,i+1,prev+1]:[prev,i+1,i,prev,prev+1,i+1]));
        prev=i;
      }
    }
  }
  strip(mesh.grille,3,[[0,291,427],[443,291,427],[478,294,426],[531,301,309]]);
  strip(mesh.grille,3,[[551,302,313],[600,305,426],[743,320,434],[792,334,434],[803,407,430]]);
  for(const y of [330,376]){
    const end=518-(y-330)*.45;
    strip(mesh.grilleSide,5,[[0,y,y+7],[443,y,y+7],[end,y+2,y+9]]);
  }
  strip(mesh.fog,6,[[613,331,361],[627,332,391],[731,342,397],[743,344,395],[759,350,394]]);
  // 后牌照凹槽保留原样，黑色下饰板沿后杠下缘展开，在双出位置留足开孔余量。
  mesh.accent=shell.accent.filter(i=>xyz[i*3+1]>400);
  const rearRim=[[0,-2082.5],[352,-2059.5],[632,-1976.5]];
  strip(mesh.accent,-3,[[0,252.709,348],[352,251.456,348],[588,247.645,345],[632,246.935,288]],rearRim);
  return mesh;
}

export default {
  golf7tsi:{...golf7Shape(false),mesh:tsiMesh()},
  gti7:golf7Shape(false),
  golf7r:golf7Shape(true),
};
