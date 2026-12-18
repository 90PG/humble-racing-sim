// 结构物（营地 / 村落 / 木屋 / 台地）按块概率出现，锚点离块两端 ≥ 30 m：范围不出本块，无需与邻块互查禁区
function structureAnchor(ctx,inset){return ctx.a+inset+Math.floor(ctx.rng()*Math.max(1,ctx.b-ctx.a-2*inset))}
function* chunkYurts(ctx,p){
  const r=ctx.rng;if(r()>=p)return;
  const W=game.track.width*.5,S=game.track.samples,im=chunkInst(ctx,'geo:yurt',yurtGeometry,'mat:prop',propMat,4);let k=0,cx=0,cz=0,ok=false;
  for(let tr=0;tr<40&&!ok;tr++){const s=S[structureAnchor(ctx,10)],sd=r()<.5?1:-1,off=W+22+r()*18;cx=s.p.x+s.r.x*off*sd;cz=s.p.z+s.r.z*off*sd;ok=roadClear(cx,cz,12)&&!inLake(cx,cz)&&ctx.zones.free(cx,cz,6,.5)}
  if(!ok){im.count=0;return}
  const m=2+Math.floor(r()*3);
  for(let j=0;j<m&&k<4;j++){const sc=2.7+r()*.8,yr=sc*1.15;
    for(let tr=0;tr<15;tr++){const a=r()*6.28,rr=j===0?0:6+r()*8,x=cx+Math.cos(a)*rr,z=cz+Math.sin(a)*rr;if(!roadClear(x,z,yr+4.5)||inLake(x,z)||!ctx.zones.free(x,z,yr,.8))continue;setInst(im,k++,x,groundHeight(x,z)-.06,z,r()*6.28,sc,sc*.9+r()*.25,sc);ctx.obs.push({x:x,z:z,r:sc*.98});ctx.zones.add(x,z,yr);break}}
  im.count=k;
}
function* chunkHerds(ctx,p){
  const r=ctx.rng;if(r()>=p)return;
  const W=game.track.width*.5,S=game.track.samples,Sm=chunkInst(ctx,'geo:sheep',sheepGeometry,'mat:prop',propMat,26),H=chunkInst(ctx,'geo:horse',horseGeometry,'mat:prop',propMat,9);let cx=0,cz=0,ok=false;
  for(let tr=0;tr<30&&!ok;tr++){const s=S[structureAnchor(ctx,12)],sd=r()<.5?1:-1,off=W+18+r()*75;cx=s.p.x+s.r.x*off*sd;cz=s.p.z+s.r.z*off*sd;ok=roadClear(cx,cz,14)&&!inLake(cx,cz)}
  if(!ok){Sm.count=H.count=0;return}
  const horse=r()<.34,m=horse?5+Math.floor(r()*5):12+Math.floor(r()*13),R=horse?9:11,ar=horse?1.15:.6;let ks=0,kh=0;
  for(let j=0;j<m;j++){const a=r()*6.28,rr=Math.sqrt(r())*R,x=cx+Math.cos(a)*rr,z=cz+Math.sin(a)*rr;if(!roadClear(x,z,7)||inLake(x,z)||!ctx.zones.free(x,z,ar,.35))continue;const y=groundHeight(x,z)-.03,sc=.9+r()*.2;
    if(horse){setInst(H,kh++,x,y,z,r()*6.28,sc);ctx.obs.push({x:x,z:z,r:.8})}else{setInst(Sm,ks++,x,y,z,r()*6.28,sc);ctx.obs.push({x:x,z:z,r:.42})}ctx.zones.add(x,z,ar)}
  Sm.count=ks;H.count=kh;
}
function* chunkVillage(ctx,p){
  const r=ctx.rng;if(r()>=p)return;
  const W=game.track.width*.5,S=game.track.samples,A=chunkInst(ctx,'geo:houseA',()=>houseGeometry(0xebe7dc,0x343a42,3.2,[1.7]),'mat:prop',propMat,3),B=chunkInst(ctx,'geo:houseB',()=>houseGeometry(0xe6e1d4,0x2f353c,5.6,[1.6,4.0]),'mat:prop',propMat,3);let ka=0,kb=0,cx=0,cz=0,ang=0,ok=false;
  for(let tr=0;tr<40&&!ok;tr++){const s=S[structureAnchor(ctx,14)],sd=r()<.5?1:-1,off=W+24+r()*12;cx=s.p.x+s.r.x*off*sd;cz=s.p.z+s.r.z*off*sd;ang=Math.atan2(s.t.x,s.t.z);ok=roadClear(cx,cz,14)&&!inLake(cx,cz)}
  if(!ok){A.count=B.count=0;return}
  let j=0,tr=0;
  while(j<3&&tr++<120){const along=(r()-.5)*36,lat=(r()-.5)*18,x=cx+Math.sin(ang)*along+Math.cos(ang)*lat,z=cz+Math.cos(ang)*along-Math.sin(ang)*lat;if(!roadClear(x,z,10)||inLake(x,z)||!ctx.zones.free(x,z,5.2,1.0))continue;const y=groundHeight(x,z)-.08,ry=ang+(r()-.5)*.9;if(r()<.4&&kb<3)setInst(B,kb++,x,y,z,ry);else setInst(A,ka++,x,y,z,ry);ctx.obs.push({x:x,z:z,r:4.2});ctx.zones.add(x,z,5.2);j++}
  A.count=ka;B.count=kb;
}
function* chunkHuts(ctx,p){
  const r=ctx.rng;if(r()>=p)return;
  const W=game.track.width*.5,S=game.track.samples,im=chunkInst(ctx,'geo:hut',()=>mergeGeo([[houseGeometry(0x6f4c31,0xf2f5f8,2.8,[1.5]),0xffffff,xform()],[new T.BoxGeometry(.6,1.3,.6),0x54575b,xform(1.7,3.5,-1.1)]]),'mat:prop',propMat,1);let k=0;
  for(let tries=0;tries<60&&!k;tries++){const s=S[structureAnchor(ctx,10)],sd=r()<.5?1:-1,off=W+17+r()*10,x=s.p.x+s.r.x*off*sd,z=s.p.z+s.r.z*off*sd,sc=.9+r()*.2,hr=4.8*sc;if(!roadClear(x,z,hr+5.5)||inLake(x,z)||!ctx.zones.free(x,z,hr,1.2))continue;setInst(im,k++,x,groundHeight(x,z)-.1,z,r()*6.28,sc);ctx.obs.push({x:x,z:z,r:3.8*sc});ctx.zones.add(x,z,hr)}
  im.count=k;
}
// 红岩条纹岩丘：大岩丘散在路廊里，小岩丘贴路
function* chunkMesas(ctx,lBig,lSmall){
  const r=ctx.rng,big=Math.floor(lBig)+(r()<lBig%1?1:0),small=Math.floor(lSmall)+(r()<lSmall%1?1:0),cap=big+small;
  if(cap<1)return;
  const im=chunkInst(ctx,'geo:mesa',mesaGeometry,'mat:mesa',()=>new T.MeshStandardMaterial({vertexColors:true,roughness:1,flatShading:true}),cap),W=game.track.width*.5;let k=0;
  yield* scatter(ctx,big,200,(x,z)=>{
    const w=18+r()*28,mr=w*1.15;if(!roadClear(x,z,mr+8)||!ctx.zones.free(x,z,mr,2))return false;
    const h=12+r()*17;setInst(im,k++,x,groundHeight(x,z)-h*.1,z,r()*6.28,w,h,w*(.75+r()*.5));ctx.obs.push({x:x,z:z,r:w*.92});ctx.zones.add(x,z,mr);return true;
  });
  yield* scatter(ctx,small,46,(x,z,near)=>{
    const w=5+r()*7,mr=w*1.15;if(near.distance<mr+W+4||!ctx.zones.free(x,z,mr,1.5))return false;
    const h=2.6+r()*3.6;setInst(im,k++,x,groundHeight(x,z)-h*.1,z,r()*6.28,w,h,w*(.75+r()*.5));ctx.obs.push({x:x,z:z,r:w*.92});ctx.zones.add(x,z,mr);return true;
  });
  im.count=k;
}
