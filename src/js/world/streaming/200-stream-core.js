'use strict';
// ========== 流式长地图（点对点赛段）：管理器 / 地形瓦片 / 路面块 / 障碍 / 接地 ==========
// 中心线全场都在内存里；地形按世界对齐的 160 m 瓦片、路面与道具按 300 m 沿路块加载。
// 生成器 + 截止时间做主线程分帧；每块用 hash(种子,赛段,块号) 自己的随机流，加载顺序无关、可复现。
// 物理接地高度不依赖已加载的网格：瓦片高度数组（未加载则解析式）+ 由样点现算的路面三角。
const TILE=160,FINE_CELL=2.5,FINE_DIV=64,COARSE_CELL=10,COARSE_DIV=16,TILE_SKEW=24,SKIRT_DEPTH=3;
let stream=null,skyMesh=null;
const streamAssets=new Map();
// 共享资产（几何 / 材质 / 贴图）只建一次；块卸载只释放块自己的几何
function asset(key,make){let a=streamAssets.get(key);if(!a){a=make();if(a.userData)a.userData.shared=true;streamAssets.set(key,a)}return a}
function chunkRng(k){return mulberry32((Math.imul(k+1,2654435761)^(stageSeed>>>0)^Math.imul(game.stageIndex+1,104729))>>>0)}
const qualScale=()=>settings.quality==='low'?.5:settings.quality==='medium'?.77:1;
const corrArea=D=>LONG_CHUNK*LONG_DS*2*D; // 一块路两侧各 D m 的路廊面积
// 原场景把 ±220 m 方盒里的道具数写成“每条赛道 N 个”，这里按 193600 m² 换算成面密度 / 每块概率
const BOX_AREA=193600,perChunk=(total,km)=>total*LONG_CHUNK*LONG_DS/(km*1000);
// 块内禁区哈希：小半径（≤24 m）进 16 m 格，大半径（台地 / 房屋）单独线性查
function ZoneHash(){this.map=new Map();this.big=[]}
ZoneHash.prototype={
  add(x,z,r){if(r>24){this.big.push(x,z,r);return}const k=(Math.floor(x/16)+32768)*65536+(Math.floor(z/16)+32768);let l=this.map.get(k);if(!l){l=[];this.map.set(k,l)}l.push(x,z,r)},
  free(x,z,r,pad=.35){
    for(let i=0;i<this.big.length;i+=3){const d=this.big[i+2]+r+pad;if((this.big[i]-x)**2+(this.big[i+1]-z)**2<d*d)return false}
    const rc=Math.ceil((r+pad+24)/16),cx=Math.floor(x/16),cz=Math.floor(z/16);
    for(let ix=cx-rc;ix<=cx+rc;ix++)for(let iz=cz-rc;iz<=cz+rc;iz++){
      const l=this.map.get((ix+32768)*65536+(iz+32768));if(!l)continue;
      for(let i=0;i<l.length;i+=3){const d=l[i+2]+r+pad;if((l[i]-x)**2+(l[i+1]-z)**2<d*d)return false}
    }
    return true}
};
function chunkCtx(k){const a=k*LONG_CHUNK;return{k:k,a:a,b:Math.min(game.track.count,a+LONG_CHUNK),rng:chunkRng(k),obs:[],obKeys:new Set(),zones:new ZoneHash(),group:new T.Group(),geos:[],anim:{spectators:null},guide:null,guideDirty:true,started:false,born:0}}
function chunkInst(ctx,geoKey,geoMake,matKey,matMake,cap,shadow=true){const im=new T.InstancedMesh(asset(geoKey,geoMake),asset(matKey,matMake),Math.max(1,Math.round(cap)));im.castShadow=shadow&&settings.quality!=='low';im.receiveShadow=true;ctx.group.add(im);return im}
// ---------- 调试：路面隐藏（F4 / ?noroads=1 / __RALLY.setRoadsHidden）----------
// 看卫星图对位用：只藏路面系网格（路面/路肩/桥板/行车线/橡胶带，创建处打 userData.roadDeck），
// 护栏/桥墩/立柱/树木等细结构保留当对位参考。物理与走廊采样完全不动——车仍按路面高度行驶，
// 隐形路面本身就是「路网应该在哪」的活参考。
let roadsHidden=params.get('noroads')==='1';
function applyRoadsHidden(root){root.traverse(o=>{if(o.userData&&o.userData.roadDeck)o.visible=!roadsHidden})}
function setRoadsHidden(v){v=!!v;if(v===roadsHidden&&typeof game.scene!=='undefined'&&game.scene){applyRoadsHidden(game.scene);return}roadsHidden=v;if(typeof game.scene!=='undefined'&&game.scene)applyRoadsHidden(game.scene);if(typeof game.race!=='undefined'&&game.race?.message)game.race.message(v?t('debug.roadsHidden'):t('debug.roadsShown'),2.5)}
// 块内散布：在块的路廊包围盒里均匀撒点，最近样点落在本块且离路 ≤ D 才算本块的（相邻块互不重复、不留空）
function* scatter(ctx,count,D,accept){
  if(count<1)return;
  const S=game.track.samples;let minX=1e9,maxX=-1e9,minZ=1e9,maxZ=-1e9;
  for(let i=ctx.a;i<=ctx.b;i++){const p=S[i].p;if(p.x<minX)minX=p.x;if(p.x>maxX)maxX=p.x;if(p.z<minZ)minZ=p.z;if(p.z>maxZ)maxZ=p.z}
  minX-=D;maxX+=D;minZ-=D;maxZ+=D;
  let placed=0,tries=0;
  while(placed<count&&tries++<count*40){
    const x=minX+ctx.rng()*(maxX-minX),z=minZ+ctx.rng()*(maxZ-minZ);
    const near=nearestRaw(x,z,1);
    if(near.index<ctx.a||near.index>ctx.b||near.distance>D)continue;
    if((tries&127)===0&&performance.now()>(stream?.deadline??Infinity))yield;
    if(game.stageDef.venue&&!circuitSceneryClear(x,z,near))continue;
    if(accept(x,z,near))placed++;
  }
}
// ---------- 障碍：按块增量登记 / 注销（键格式与一次性索引相同，碰撞查询代码不变） ----------
function streamAddObstacles(ctx){
  for(const o of ctx.obs){
    o.tag=ctx.k;
    const rx=o.r+3+Math.abs(o.rail?.x||0),rz=o.r+3+Math.abs(o.rail?.z||0);
    const x0=o.face?o.lo[0]-4:o.x-rx,x1=o.face?o.hi[0]+4:o.x+rx;
    const z0=o.face?o.lo[2]-4:o.z-rz,z1=o.face?o.hi[2]+4:o.z+rz;
    for(let x=Math.floor(x0/COLLISION_CELL);x<=Math.floor(x1/COLLISION_CELL);x++)for(let z=Math.floor(z0/COLLISION_CELL);z<=Math.floor(z1/COLLISION_CELL);z++){
      const key=x*65536+z;ctx.obKeys.add(key);let l=stream.obstacleCells.get(key);if(!l){l=[];stream.obstacleCells.set(key,l)}l.push(o);
    }
  }
  ctx.obs.length=0;
}
function streamRemoveObstacles(ctx){for(const key of ctx.obKeys){const l=stream.obstacleCells.get(key);if(!l)continue;for(let i=l.length-1;i>=0;i--)if(l[i].tag===ctx.k)l.splice(i,1);if(!l.length)stream.obstacleCells.delete(key)}ctx.obKeys.clear()}
