function pineGeometry(){
  return new T.ConeGeometry(1.65,5.8,6).translate(0,2.9,0);
}
function buildScenery(){const scn=game.stageDef.scn,tt=scn.treeType||'pine',count=settings.quality==='low'?Math.round(scn.trees*.5):settings.quality==='medium'?Math.round(scn.trees*.77):scn.trees;const HB=game.stageDef.terrainSize?game.stageDef.terrainSize*.5-70:220,SB=game.stageDef.terrainSize?game.stageDef.terrainSize-140:430;const m=new T.Matrix4(),q=new T.Quaternion(),v=new T.Vector3(),s=new T.Vector3();let placed=0,tries=0;
propsAnim={stands:[],clouds:[]};
if(game.stageDef.venue?.model==='tc2000'){
  buildTsukuba(game.stageGroup);
  if(scn.birds)buildBirds(Math.max(1,qScale(scn.birds)),scn.birdSize||1.6);
  return;
}
if(game.stageDef.venue){
  buildCircuitVenue(game.stageDef.venue);
  buildStaticCircuitRoadside();
}else{
if(game.stageDef.circuit)buildCircuitProps();
buildPropsStruct();
if(tt!=='bamboo'){
const trunk=new T.InstancedMesh(new T.CylinderGeometry(.15,.28,2.5,8),new T.MeshStandardMaterial({color:scn.trunk,roughness:1}),count),crown=new T.InstancedMesh(pineGeometry(),new T.MeshStandardMaterial({color:scn.tint,flatShading:true,roughness:.94}),count),crown2=new T.InstancedMesh(pineGeometry(),new T.MeshStandardMaterial({color:scn.crown2||scn.tint,flatShading:true,roughness:.94}),count);while(placed<count&&tries++<count*25){const x=(rnd()-.5)*SB,z=(rnd()-.5)*SB;if(Math.abs(x)>HB||Math.abs(z)>HB||inLake(x,z)||!roadClear(x,z,5.2))continue;const size=.7+rnd()*.78,tr=size*1.45;if(!zoneFree(x,z,tr,.4))continue;const h=groundHeight(x,z),py=tt==='poplar'?2.125*size:1.25*size,ts=tt==='poplar'?[size*.55,size*1.7,size*.55]:[size,size,size],cs=tt==='poplar'?[size*.5,size*1.5,size*.5]:[size,size,size];q.setFromAxisAngle(new T.Vector3(0,1,0),rnd()*6.28);s.set(ts[0],ts[1],ts[2]);v.set(x,h+py,z);m.compose(v,q,s);trunk.setMatrixAt(placed,m);s.set(cs[0],cs[1],cs[2]);v.y=h+py;m.compose(v,q,s);crown.setMatrixAt(placed,m);v.y=h+py+2.45*cs[1];s.set(cs[0]*.66,cs[1]*.66,cs[2]*.66);m.compose(v,q,s);crown2.setMatrixAt(placed,m);obstacles.push({x,z,r:Math.max(ts[0],ts[2])*.14,label:'树干'});addZone(x,z,tr);placed++}trunk.count=crown.count=crown2.count=placed;trunk.castShadow=crown.castShadow=crown2.castShadow=settings.quality!=='low';game.stageGroup.add(trunk,crown,crown2);
}else buildGrove({count,trunkC:scn.trunk,leafC:scn.tint,leafC2:scn.crown2,hMin:7.5,hMax:12,trunkR:.062,ratio:.085,sy:.7,spread:.55,minD:3.8,tilt:.05,ts:[.52,.72,.9],sizes:[1,.85,.62],scatter:.16});
}
if((scn.props||[]).includes('birch'))buildGrove({count:qScale(230),trunkC:0xd9d6cc,leafC:0xb9c6c4,leafC2:0x9fb0ae,hMin:6.5,hMax:10.5,trunkR:.075,ratio:.16,sy:.85,spread:.5,minD:3.8,tilt:.07,ts:[.55,.72,.86,.96],sizes:[1,.9,.75,.55],scatter:.3});
const rocks=scn.rocks,rock=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),new T.MeshStandardMaterial({color:scn.rock,roughness:.94,flatShading:true}),rocks);placed=0;tries=0;while(placed<rocks&&tries++<rocks*25){const x=(rnd()-.5)*400,z=(rnd()-.5)*400,size=.25+rnd()*1.1;if(inLake(x,z)||!roadClear(x,z,size+2.5)||!zoneFree(x,z,size,.35))continue;v.set(x,groundHeight(x,z)+size*.35,z);q.setFromEuler(new T.Euler(rnd(),rnd()*6,rnd()));s.set(size,size*.65,size);m.compose(v,q,s);rock.setMatrixAt(placed,m);if(size>.7)obstacles.push({x,z,r:size*.75,label:'岩石'});addZone(x,z,size);placed++}rock.count=placed;rock.castShadow=settings.quality!=='low';rock.receiveShadow=true;game.stageGroup.add(rock);
if(scn.bushes)buildBushes(qScale(scn.bushes),scn.bushC);
const grassCount=settings.quality==='low'?Math.round(scn.grass*.33):scn.grass,grass=new T.InstancedMesh(new T.ConeGeometry(.12,.75,4),new T.MeshStandardMaterial({color:scn.grassC,roughness:1}),grassCount);placed=0;tries=0;while(placed<grassCount&&tries++<grassCount*15){
// 大地图（真实赛道）的路散布全图：草改锚在随机样点侧向 ±22 m，钉在原点 ±205 m 会让大半圈的 roadside 秃掉；小图维持原散布
let x,z;if(game.stageDef.terrainSize){const gs=game.track.samples[Math.floor(rnd()*game.track.count)],go=(rnd()-.5)*44;x=gs.p.x+gs.r.x*go;z=gs.p.z+gs.r.z*go}else{x=(rnd()-.5)*410;z=(rnd()-.5)*410}
const n=nearestRaw(x,z,2);if(n.distance<game.track.width*.5+2.2||n.distance>22||(game.stageDef.venue&&!circuitSceneryClear(x,z,n))||inLake(x,z)||!zoneFree(x,z,.25,0))continue;v.set(x,groundHeight(x,z)+.3,z);q.setFromAxisAngle(new T.Vector3(0,1,0),rnd()*6.28);const size=.5+rnd();s.set(size,size,size);m.compose(v,q,s);grass.setMatrixAt(placed,m);placed++}grass.count=placed;game.stageGroup.add(grass);
if(scn.birds)buildBirds(Math.max(1,qScale(scn.birds)),scn.birdSize||1.6);
buildClouds()}
