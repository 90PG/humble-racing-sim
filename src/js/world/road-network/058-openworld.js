// ========== 自由漫游：城市大地图共享纯函数 ==========
// 假东京（程序化千仓湾地图）已由真实 OSM 数据的北京/东京全市替代（061-city / tools/import-tokyo.py）。
// 这里只留湖泊命中度量：椭圆湖与带岸线的多边形湖共用同一阈值（1 是岸线，
// 和椭圆湖泊共用瓦片压低及布景留空的阈值），170 inLake 与 212 湖面瓦片都用它。
let ROAM=null; // loadStage 按赛段换成 CITY_API[id].world（059 的 ROAM_ROADS 同理）
function roamWaterMetric(L,x,z){
  if(!L.shore){
    const dx=(x-L.x)/L.rx,dz=(z-L.z)/L.rz;
    return dx*dx+dz*dz;
  }
  if(Math.abs(x-L.x)>L.rx+40||Math.abs(z-L.z)>L.rz+40)return 2;
  let inside=false,d2=Infinity;
  for(let i=0,j=L.shore.length-1;i<L.shore.length;j=i++){
    const [ax,az]=L.shore[j],[bx,bz]=L.shore[i],dx=bx-ax,dz=bz-az;
    if((az>z)!==(bz>z)&&x<ax+(z-az)*dx/dz)inside=!inside;
    const t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1);
    d2=Math.min(d2,(x-ax-t*dx)**2+(z-az-t*dz)**2);
  }
  return 1+(inside?-1:1)*Math.sqrt(d2)/120;
}
