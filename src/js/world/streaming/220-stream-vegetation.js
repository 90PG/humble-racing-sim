
'use strict';
// ========== 流式长地图：沿路块的道具（块内随机流 + 归属判定） ==========
// 摆放规则与整张预建的场景一致，只是把“±220 m 方盒 + 全局 rnd()”换成“块的路廊 + 块内随机流”。
// 顺序也保持原样：结构物 → 路侧设施 → 人群 → 植被，后放的避让先放的（块内禁区哈希）。
const _up=new T.Vector3(0,1,0);
function* chunkTrees(ctx,scn){
  scn=scn||game.stageDef.scn;
  const tt=scn.treeType||'pine',sid=game.stageDef.id;
  if(tt==='bamboo'||!scn.trees)return;
  const D=scn.forestBelt||200,count=game.track.roam?Math.round(scn.trees*qualScale()):Math.round(scn.trees*qualScale()*corrArea(D)/BOX_AREA); // 漫游：路补丁里的数量按每块直读
  if(count<1)return;
  const crownGeometry=tt==='mixed'
    ?()=>new T.IcosahedronGeometry(2.15,1).scale(1,1.35,1).translate(0,2.6,0)
    :pineGeometry;
  const crownKey=tt==='mixed'?'geo:broadleaf':'geo:pine';
  const trunk=chunkInst(ctx,'geo:trunk',()=>new T.CylinderGeometry(.15,.28,2.5,8),'mat:trunk:'+sid,()=>new T.MeshStandardMaterial({color:scn.trunk,roughness:1}),count),
        crown=chunkInst(ctx,crownKey,crownGeometry,'mat:crown:'+sid,()=>new T.MeshStandardMaterial({color:scn.tint,flatShading:true,roughness:.94}),count),
        crown2=chunkInst(ctx,crownKey,crownGeometry,'mat:crown2:'+sid,()=>new T.MeshStandardMaterial({color:scn.crown2||scn.tint,flatShading:true,roughness:.94}),count),
        pop=tt==='poplar',r=ctx.rng;let placed=0;
  yield* scatter(ctx,count,D,(x,z,near)=>{
    if(!circuitSectionContains(scn.sections,near.sample.length))return false;
    if(inLake(x,z)||!roadClear(x,z,scn.forestBelt?4.3:5.2))return false;
    if(scn.forestBelt&&near.distance>44&&r()<.67)return false;
    const size=scn.forestBelt ? .95+r()*.85 : .7+r()*.78,tr=size*1.45;if(!ctx.zones.free(x,z,tr,.4))return false;
    const h=groundHeight(x,z),py=pop?2.125*size:1.25*size,ts=pop?[size*.55,size*1.7,size*.55]:[size,size,size],cs=pop?[size*.5,size*1.5,size*.5]:[size,size,size];
    _q.setFromAxisAngle(_up,r()*6.28);_s.set(ts[0],ts[1],ts[2]);_v.set(x,h+py,z);_m.compose(_v,_q,_s);trunk.setMatrixAt(placed,_m);
    _s.set(cs[0],cs[1],cs[2]);_m.compose(_v,_q,_s);crown.setMatrixAt(placed,_m);
    _v.y=h+py+2.45*cs[1];_s.set(cs[0]*.66,cs[1]*.66,cs[2]*.66);_m.compose(_v,_q,_s);crown2.setMatrixAt(placed,_m);
    ctx.obs.push({x:x,z:z,r:Math.max(ts[0],ts[2])*.14,label:'树干'});ctx.zones.add(x,z,tr);placed++;return true;
  });
  trunk.count=crown.count=crown2.count=placed;
}
// 细长秆状林木（竹林 / 白桦）：成片林丛 + 零散植株
function* chunkGrove(ctx,o,total,D){
  const count=Math.round(total*qualScale()*corrArea(D)/BOX_AREA),ts=o.ts,clumps=ts.length,sid=game.stageDef.id,key=o.key,r=ctx.rng;
  if(count<1)return;
  const trunk=chunkInst(ctx,'geo:gtrunk'+key,()=>new T.CylinderGeometry(o.trunkR*.7,o.trunkR,1,5,1,true),'mat:gtrunk'+key+sid,()=>new T.MeshStandardMaterial({color:o.trunkC,roughness:.72}),count),
        leaf=chunkInst(ctx,'geo:leafFacet',()=>new T.IcosahedronGeometry(1,0),'mat:gleaf'+key+sid,()=>new T.MeshStandardMaterial({color:o.leafC,roughness:.92,flatShading:true}),count*clumps,false),
        leaf2=o.leafC2!=null?chunkInst(ctx,'geo:leafFacet',()=>new T.IcosahedronGeometry(1,0),'mat:gleaf2'+key+sid,()=>new T.MeshStandardMaterial({color:o.leafC2,roughness:.92,flatShading:true}),count*clumps,false):null,
        W=roadHalfW(ctx.a),S=game.track.samples,groves=[];
  for(let k=0;k<Math.round(count/40);k++){const s=S[ctx.a+Math.floor(r()*(ctx.b-ctx.a))],sd=r()<.5?1:-1,off=W+5+r()*50,x=s.p.x+s.r.x*off*sd,z=s.p.z+s.r.z*off*sd;if(!inLake(x,z))groves.push({x:x,z:z,r:5+r()*9})}
  let placed=0,lc=0,lc2=0;
  yield* scatter(ctx,count,D,(x,z)=>{
    if(groves.length&&r()>o.scatter){const g=groves[Math.floor(r()*groves.length)],a=r()*6.283,rr=Math.sqrt(r())*g.r;x=g.x+Math.cos(a)*rr;z=g.z+Math.sin(a)*rr}
    if(inLake(x,z)||!roadClear(x,z,o.minD)||!ctx.zones.free(x,z,.85,.2))return false;
    const h=groundHeight(x,z),H=o.hMin+r()*(o.hMax-o.hMin),sc=H/o.hMax;
    _e.set((r()-.5)*o.tilt*2,r()*6.28,(r()-.5)*o.tilt*2);_q.setFromEuler(_e);_v.set(x,h-.1,z);_s.set(sc,H,sc);_m.compose(_v,_q,_s);trunk.setMatrixAt(placed,_m);
    for(let c=0;c<clumps;c++){const sz=o.ratio*H*(o.sizes?o.sizes[c]:c===clumps-1?.7:1)*(.75+r()*.5),oa=r()*6.283,od=o.spread*sz*Math.sqrt(r());_v.set(Math.cos(oa)*od,H*(ts[c]+(r()-.5)*.05),Math.sin(oa)*od).applyQuaternion(_q);_v.x+=x;_v.y+=h-.1;_v.z+=z;_s.set(sz,sz*o.sy,sz*(.85+r()*.3));_m.compose(_v,_q,_s);if(leaf2&&c%2)leaf2.setMatrixAt(lc2++,_m);else leaf.setMatrixAt(lc++,_m)}
    ctx.obs.push({x:x,z:z,r:o.trunkR+.035,label:'树干'});ctx.zones.add(x,z,.85);placed++;return true;
  });
  trunk.count=placed;leaf.count=lc;if(leaf2)leaf2.count=lc2;
}
function* chunkRocks(ctx,scn){
  scn=scn||game.stageDef.scn;if(!scn.rocks)return;
  const count=game.track.roam?Math.round(scn.rocks*qualScale()):Math.round(scn.rocks*corrArea(190)/BOX_AREA);if(count<1)return;
  const rock=chunkInst(ctx,'geo:rock',()=>new T.DodecahedronGeometry(1,0),'mat:rock:'+game.stageDef.id,()=>new T.MeshStandardMaterial({color:scn.rock,roughness:.94,flatShading:true}),count),r=ctx.rng;let placed=0;
  yield* scatter(ctx,count,190,(x,z)=>{
    const size=.25+r()*1.1;if(inLake(x,z)||!roadClear(x,z,size+2.5)||!ctx.zones.free(x,z,size,.35))return false;
    _v.set(x,groundHeight(x,z)+size*.35,z);_e.set(r(),r()*6,r());_q.setFromEuler(_e);_s.set(size,size*.65,size);_m.compose(_v,_q,_s);rock.setMatrixAt(placed,_m);
    if(size>.7)ctx.obs.push({x:x,z:z,r:size*.75,label:'岩石'});ctx.zones.add(x,z,size);placed++;return true;
  });
  rock.count=placed;
}
// 草簇只在路肩外 2.2-22 m 的带里（原场景全程 ~2 km 的数量按里程折算到每块）
function* chunkGrass(ctx,scn){
  scn=scn||game.stageDef.scn;if(!scn.grass)return;
  const total=settings.quality==='low'?Math.round(scn.grass*.33):scn.grass,count=game.track.roam?Math.round(scn.grass*qualScale()):Math.round(total*.15);if(count<1)return;
  const grass=chunkInst(ctx,'geo:grass',()=>new T.ConeGeometry(.12,.75,4),'mat:grass:'+game.stageDef.id,()=>new T.MeshStandardMaterial({color:scn.grassC,roughness:1}),count,false),r=ctx.rng,edge=roadHalfW(ctx.a)+2.2;let placed=0;
  yield* scatter(ctx,count,22,(x,z,near)=>{
    if(near.distance<edge||inLake(x,z)||!ctx.zones.free(x,z,.25,0))return false;
    _v.set(x,groundHeight(x,z)+.3,z);_q.setFromAxisAngle(_up,r()*6.28);const size=.5+r();_s.set(size,size,size);_m.compose(_v,_q,_s);grass.setMatrixAt(placed,_m);placed++;return true;
  });
  grass.count=placed;
}
function* chunkBushes(ctx,scn){
  scn=scn||game.stageDef.scn;if(!scn.bushes)return;
  const nb=game.track.roam?Math.round(qScale(scn.bushes)):Math.round(qScale(scn.bushes)*corrArea(110)/BOX_AREA);if(nb<1)return;
  const W=roadHalfW(ctx.a),im=chunkInst(ctx,'geo:leafFacet',()=>new T.IcosahedronGeometry(1,0),'mat:bush',()=>new T.MeshStandardMaterial({color:0xffffff,roughness:.95,flatShading:true}),nb,false),c=new T.Color(),hi=new T.Color(scn.bushC).lerp(new T.Color(0xffffff),.22),r=ctx.rng;let k=0;
  yield* scatter(ctx,nb,110,(x,z,near)=>{
    const sc=.55+r()*.95;if(near.distance<W+sc+2.2||inLake(x,z)||!ctx.zones.free(x,z,sc,.3))return false;
    setInst(im,k,x,groundHeight(x,z)+sc*.18,z,r()*6.28,sc,sc*(.45+r()*.25),sc*(.8+r()*.4));im.setColorAt(k,c.set(scn.bushC).lerp(hi,r()));ctx.zones.add(x,z,sc);k++;return true;
  });
  im.count=k;if(im.instanceColor)im.instanceColor.needsUpdate=true;
}
