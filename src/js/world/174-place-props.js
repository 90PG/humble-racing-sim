
// ---------- 细长秆状林木（竹林 / 白桦）：成片林丛 + 零散植株 ----------
function buildGrove(o){const count=o.count,ts=o.ts,clumps=ts.length,trunk=instancer(new T.CylinderGeometry(o.trunkR*.7,o.trunkR,1,5,1,true),new T.MeshStandardMaterial({color:o.trunkC,roughness:.72}),count),sphere=new T.IcosahedronGeometry(1,0),leaf=instancer(sphere,new T.MeshStandardMaterial({color:o.leafC,roughness:.92,flatShading:true}),count*clumps),leaf2=o.leafC2!=null?instancer(sphere,new T.MeshStandardMaterial({color:o.leafC2,roughness:.92,flatShading:true}),count*clumps):null,W=game.track.width*.5,n=game.track.count,groves=[];
  for(let k=0;k<Math.round(count/40);k++){const i=Math.floor(rnd()*n),s=game.track.samples[i],sd=rnd()<.5?1:-1,off=W+5+rnd()*50,x=s.p.x+s.r.x*off*sd,z=s.p.z+s.r.z*off*sd;if(!inLake(x,z))groves.push({x,z,r:5+rnd()*9})}
  let placed=0,tries=0,lc=0,lc2=0;const GB=game.stageDef.terrainSize?game.stageDef.terrainSize*.5-70:218,GB2=game.stageDef.terrainSize?game.stageDef.terrainSize-140:420;
  while(placed<count&&tries++<count*25){let x,z;if(groves.length&&rnd()>o.scatter){const g=groves[Math.floor(rnd()*groves.length)],a=rnd()*6.283,r=Math.sqrt(rnd())*g.r;x=g.x+Math.cos(a)*r;z=g.z+Math.sin(a)*r}else{x=(rnd()-.5)*GB2;z=(rnd()-.5)*GB2}
    if(Math.abs(x)>GB||Math.abs(z)>GB||inLake(x,z)||!roadClear(x,z,o.minD)||!zoneFree(x,z,.85,.2))continue;
    const h=groundHeight(x,z),H=o.hMin+rnd()*(o.hMax-o.hMin),sc=H/o.hMax;_e.set((rnd()-.5)*o.tilt*2,rnd()*6.28,(rnd()-.5)*o.tilt*2);_q.setFromEuler(_e);_v.set(x,h-.1,z);_s.set(sc,H,sc);_m.compose(_v,_q,_s);trunk.setMatrixAt(placed,_m);
    for(let c=0;c<clumps;c++){const sz=o.ratio*H*(o.sizes?o.sizes[c]:c===clumps-1?.7:1)*(.75+rnd()*.5),oa=rnd()*6.283,od=o.spread*sz*Math.sqrt(rnd());_v.set(Math.cos(oa)*od,H*(ts[c]+(rnd()-.5)*.05),Math.sin(oa)*od).applyQuaternion(_q);_v.x+=x;_v.y+=h-.1;_v.z+=z;_s.set(sz,sz*o.sy,sz*(.85+rnd()*.3));_m.compose(_v,_q,_s);if(leaf2&&c%2)leaf2.setMatrixAt(lc2++,_m);else leaf.setMatrixAt(lc++,_m)}
    obstacles.push({x,z,r:o.trunkR+.035,label:'树干'});addZone(x,z,.85);placed++}
  trunk.count=placed;leaf.count=lc;if(leaf2)leaf2.count=lc2}

// ---------- 灌木丛（道路两侧中景层次） ----------
function buildBushes(nb,color){if(nb<=0)return;const W=game.track.width*.5,BSB=game.stageDef.terrainSize?game.stageDef.terrainSize-140:430,BR=game.stageDef.terrainSize?game.stageDef.terrainSize*.28:110,im=instancer(new T.IcosahedronGeometry(1,0),new T.MeshStandardMaterial({color:0xffffff,roughness:.95,flatShading:true}),nb,false),c=new T.Color(),hi=new T.Color(color).lerp(new T.Color(0xffffff),.22);let k=0,tries=0;
  while(k<nb&&tries++<nb*15){const x=(rnd()-.5)*BSB,z=(rnd()-.5)*BSB,sc=.55+rnd()*.95,d=nearestRaw(x,z,1).distance;if(d<W+sc+2.2||d>BR||inLake(x,z)||!zoneFree(x,z,sc,.3))continue;setInst(im,k,x,groundHeight(x,z)+sc*.18,z,rnd()*6.28,sc,sc*(.45+rnd()*.25),sc*(.8+rnd()*.4));im.setColorAt(k,c.set(color).lerp(hi,rnd()));addZone(x,z,sc);k++}
  im.count=k;if(im.instanceColor)im.instanceColor.needsUpdate=true}

// ---------- SS01/SS04 蒙古包营地 ----------
function yurtGeometry(){return mergeGeo([[new T.CylinderGeometry(1,1,.6,10),0xf1ebde,xform(0,.3,0)],[new T.CylinderGeometry(.03,1.12,.52,10),0xe8e0d0,xform(0,.86,0)],[new T.CylinderGeometry(1.014,1.014,.075,10,1,true),0xbf362a,xform(0,.55,0)],[new T.BoxGeometry(.32,.44,.08),0x4b3222,xform(0,.22,1.0)],[new T.CylinderGeometry(.05,.07,.22,8),0x2c2c2e,xform(0,1.2,0)]])}
function buildYurts(camps){const W=game.track.width*.5,n=game.track.count,cap=camps*4,im=instancer(yurtGeometry(),propMat(),cap);let k=0;
  for(let g=0;g<camps;g++){let cx=0,cz=0,ok=false;for(let tr=0;tr<40&&!ok;tr++){const i=30+Math.floor(rnd()*(n-60)),s=game.track.samples[i],sd=rnd()<.5?1:-1,off=W+22+rnd()*18;cx=s.p.x+s.r.x*off*sd;cz=s.p.z+s.r.z*off*sd;ok=roadClear(cx,cz,12)&&!inLake(cx,cz)&&zoneFree(cx,cz,6,.5)}if(!ok)continue;const m=2+Math.floor(rnd()*3);
    for(let j=0;j<m&&k<cap;j++){const sc=2.7+rnd()*.8,yr=sc*1.15;for(let tr=0;tr<15;tr++){const a=rnd()*6.28,r=j===0?0:6+rnd()*8,x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r;if(!roadClear(x,z,yr+4.5)||inLake(x,z)||!zoneFree(x,z,yr,.8))continue;setInst(im,k++,x,groundHeight(x,z)-.06,z,rnd()*6.28,sc,sc*.9+rnd()*.25,sc);obstacles.push({x,z,r:sc*.98});addZone(x,z,yr);break}}}
  im.count=k}

// ---------- SS01 草原畜群：羊群 / 马群 ----------
function sheepGeometry(){const legs=[[.17,.27],[.17,-.27],[-.17,.27],[-.17,-.27]].map(([lx,lz])=>[new T.BoxGeometry(.07,.44,.07),0x2f2c2a,xform(lx,.22,lz)]);return mergeGeo([[new T.IcosahedronGeometry(1,0),0xf0ebe0,xform(0,.62,0,0,0,0,.56,.4,.36)],[new T.IcosahedronGeometry(.16,0),0x2f2c2a,xform(0,.72,.44,0,0,0,1,.9,1.25)],...legs])}
function horseGeometry(){const legs=[[.28,.5],[.28,-.5],[-.28,.5],[-.28,-.5]].map(([lx,lz])=>[new T.CylinderGeometry(.055,.07,1.08,5),0x2a1c12,xform(lx,.54,lz)]);return mergeGeo([[new T.IcosahedronGeometry(1,0),0x6e4327,xform(0,1.1,0,0,0,0,.95,.48,.42)],[new T.CylinderGeometry(.13,.19,.62,7),0x6e4327,xform(0,1.4,.6,.75,0,0)],[new T.IcosahedronGeometry(.17,0),0x5a3620,xform(0,1.68,.92,0,0,0,1,.85,1.5)],[new T.CylinderGeometry(.035,.06,.5,5),0x2a1c12,xform(0,.9,-.72,1.05,0,0)],[new T.CylinderGeometry(.03,.05,.5,5),0x1e130c,xform(0,1.5,.5,-.75,0,0)],...legs])}
function buildHerds(hn){const cap=hn*26,S=instancer(sheepGeometry(),propMat(),cap),H=instancer(horseGeometry(),propMat(),cap);let ks=0,kh=0;
  for(let g=0;g<hn;g++){let cx=0,cz=0,ok=false;for(let tr=0;tr<30&&!ok;tr++){const i=Math.floor(rnd()*game.track.count),s=game.track.samples[i],sd=rnd()<.5?1:-1,off=game.track.width*.5+18+rnd()*75;cx=s.p.x+s.r.x*off*sd;cz=s.p.z+s.r.z*off*sd;ok=roadClear(cx,cz,14)&&!inLake(cx,cz)&&Math.abs(cx)<(game.stageDef.terrainSize?game.stageDef.terrainSize*.35:200)&&Math.abs(cz)<(game.stageDef.terrainSize?game.stageDef.terrainSize*.35:200)}if(!ok)continue;const horse=g%3===1,m=horse?5+Math.floor(rnd()*5):12+Math.floor(rnd()*13),R=horse?9:11,ar=horse?1.15:.6;
    for(let j=0;j<m;j++){const a=rnd()*6.28,r=Math.sqrt(rnd())*R,x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r;if(!roadClear(x,z,7)||inLake(x,z)||!zoneFree(x,z,ar,.35))continue;const y=groundHeight(x,z)-.03,sc=.9+rnd()*.2;if(horse){setInst(H,kh++,x,y,z,rnd()*6.28,sc);obstacles.push({x,z,r:.8});addZone(x,z,ar)}else{setInst(S,ks++,x,y,z,rnd()*6.28,sc);obstacles.push({x,z,r:.42});addZone(x,z,ar)}}}
  S.count=ks;H.count=kh}

// ---------- 民居（SS02 粉墙黛瓦村落 / SS05 雪顶木屋）：人字顶 + 门窗 ----------
function roofGeometry(w,h,d){const hw=w/2,hd=d/2,P=[[-hw,0,-hd],[hw,0,-hd],[hw,0,hd],[-hw,0,hd],[0,h,-hd],[0,h,hd]],pos=[],tri=(a,b,c)=>pos.push(...P[a],...P[b],...P[c]);tri(0,3,5);tri(0,5,4);tri(2,1,4);tri(2,4,5);tri(3,2,5);tri(1,0,4);const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.computeVertexNormals();return g}
function houseGeometry(wall,roof,wallH,rows){const w=6,d=5,parts=[[new T.BoxGeometry(w,wallH,d),wall,xform(0,wallH/2,0)],[roofGeometry(w+.9,2,d+.9),roof,xform(0,wallH-.05,0)],[new T.BoxGeometry(1,2,.1),0x4a3524,xform(1.5,1,d/2+.03)]];for(const wy of rows)parts.push([new T.BoxGeometry(1.1,1.1,.1),0x18262f,xform(-1.3,wy,d/2+.03)],[new T.BoxGeometry(1.1,1.1,.1),0x18262f,xform(1.3,wy,-d/2-.03)]);return mergeGeo(parts)}
function buildVillage(hn){const W=game.track.width*.5,n=game.track.count,A=instancer(houseGeometry(0xebe7dc,0x343a42,3.2,[1.7]),propMat(),hn),B=instancer(houseGeometry(0xe6e1d4,0x2f353c,5.6,[1.6,4.0]),propMat(),hn);let ka=0,kb=0;
  for(let g=0;g<2;g++){let cx=0,cz=0,ang=0,ok=false;for(let tr=0;tr<40&&!ok;tr++){const i=40+Math.floor(rnd()*(n-80)),s=game.track.samples[i],sd=rnd()<.5?1:-1,off=W+24+rnd()*12;cx=s.p.x+s.r.x*off*sd;cz=s.p.z+s.r.z*off*sd;ang=Math.atan2(s.t.x,s.t.z);ok=roadClear(cx,cz,14)&&!inLake(cx,cz)}if(!ok)continue;const m=g===0?Math.ceil(hn/2):hn-Math.ceil(hn/2);let j=0,tr=0;
    while(j<m&&tr++<120){const along=(rnd()-.5)*36,lat=(rnd()-.5)*18,x=cx+Math.sin(ang)*along+Math.cos(ang)*lat,z=cz+Math.cos(ang)*along-Math.sin(ang)*lat;if(!roadClear(x,z,10)||inLake(x,z)||!zoneFree(x,z,5.2,1.0))continue;const y=groundHeight(x,z)-.08,ry=ang+(rnd()-.5)*.9;if(rnd()<.4&&kb<hn)setInst(B,kb++,x,y,z,ry);else setInst(A,ka++,x,y,z,ry);obstacles.push({x,z,r:4.2});addZone(x,z,5.2);j++}}
  A.count=ka;B.count=kb}
function buildHuts(hn){const W=game.track.width*.5,n=game.track.count,im=instancer(mergeGeo([[houseGeometry(0x6f4c31,0xf2f5f8,2.8,[1.5]),0xffffff,xform()],[new T.BoxGeometry(.6,1.3,.6),0x54575b,xform(1.7,3.5,-1.1)]]),propMat(),hn);let k=0,tries=0;
  while(k<hn&&tries++<260){const i=20+Math.floor(rnd()*(n-40)),s=game.track.samples[i],sd=rnd()<.5?1:-1,off=W+17+rnd()*10,x=s.p.x+s.r.x*off*sd,z=s.p.z+s.r.z*off*sd,sc=.9+rnd()*.2,hr=4.8*sc;if(!roadClear(x,z,hr+5.5)||inLake(x,z)||!zoneFree(x,z,hr,1.2))continue;setInst(im,k,x,groundHeight(x,z)-.1,z,rnd()*6.28,sc);obstacles.push({x,z,r:3.8*sc});addZone(x,z,hr);k++}
  im.count=k}

// ---------- SS03 红岩条纹岩丘：高度分层顶点色 + 平顶陡壁轮廓 ----------
function mesaGeometry(){const pos=[],colors=[],seg=10,levels=12,pal=[0xa8462b,0xc4663a,0xd58e55,0xb2502e,0xdfae72,0x9c4229,0xcf7a44,0xd9a664,0xb85a34,0xe6bd85,0xa9472c,0xc96f40].map(h=>new T.Color(h)),j=new T.Color();
  const point=(l,k)=>{const t=l/(levels-1),a=k/seg*Math.PI*2,jit=.88+.14*Math.sin(k*4.7+l*.9)+.06*Math.cos(k*2.9-l*2.1),r=(t<.82?1-.1*Math.pow(t/.82,4):Math.pow(Math.max(0,1-(t-.82)/.18),.45)*.9+.02)*jit;return[Math.cos(a)*r,t+(l?Math.sin(k*3.3+l)*.01:0),Math.sin(a)*r]};
  const push=(p,l,k)=>{pos.push(...p);j.copy(pal[Math.min(pal.length-1,Math.floor(l/(levels-1)*pal.length))]).offsetHSL(0,0,Math.sin(k*7.1+l*2.3)*.035);colors.push(j.r,j.g,j.b)};
  for(let l=0;l<levels-1;l++)for(let k=0;k<seg;k++){const j=(k+1)%seg,a=point(l,k),b=point(l,j),d=point(l+1,k),e=point(l+1,j);push(a,l,k);push(d,l+1,k);push(b,l,j);push(b,l,j);push(d,l+1,k);push(e,l+1,j)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g}
function buildMesas(){const big=22,small=12,im=instancer(mesaGeometry(),new T.MeshStandardMaterial({vertexColors:true,roughness:1,flatShading:true}),big+small);let k=0,tries=0;
  while(k<big&&tries++<900){const x=(rnd()-.5)*470,z=(rnd()-.5)*470,w=18+rnd()*28,mr=w*1.15;if(Math.abs(x)>238||Math.abs(z)>238||!roadClear(x,z,mr+8)||!zoneFree(x,z,mr,2))continue;const h=12+rnd()*17;setInst(im,k,x,groundHeight(x,z)-h*.1,z,rnd()*6.28,w,h,w*(.75+rnd()*.5));obstacles.push({x,z,r:w*.92});addZone(x,z,mr);k++}
  tries=0;while(k<big+small&&tries++<900){const x=(rnd()-.5)*440,z=(rnd()-.5)*440,w=5+rnd()*7,mr=w*1.15,d=nearestRaw(x,z,1).distance;if(d<mr+game.track.width*.5+4||d>46||!zoneFree(x,z,mr,1.5))continue;const h=2.6+rnd()*3.6;setInst(im,k,x,groundHeight(x,z)-h*.1,z,rnd()*6.28,w,h,w*(.75+rnd()*.5));obstacles.push({x,z,r:w*.92});addZone(x,z,mr);k++}
  im.count=k}

// ---------- SS04 雪山公路：输电杆 + 悬链电线 ----------
function buildPoles(){const pn=Math.min(34,Math.floor(game.track.count/46)),poleMat=new T.MeshStandardMaterial({color:0x3d3a36,roughness:.9}),pole=new T.InstancedMesh(new T.CylinderGeometry(.09,.12,5.4,6),poleMat,pn),arm=new T.InstancedMesh(new T.BoxGeometry(1.3,.09,.09),poleMat,pn),cross=new T.InstancedMesh(new T.BoxGeometry(.09,.5,.09),poleMat,pn),tops=[];let pc=0;
  for(let i=40;i<game.track.count-20&&pc<pn;i+=46){const sd=pc%2?1:-1,s=game.track.samples[i],off=game.track.width*.5+2.6,ox=s.p.x+s.r.x*off*sd,oz=s.p.z+s.r.z*off*sd,ph=groundHeight(ox,oz),ang=Math.atan2(s.t.x,s.t.z);if(!roadClear(ox,oz,1.9)||!zoneFree(ox,oz,.8,.3))continue;setInst(pole,pc,ox,ph+2.7,oz,ang);setInst(arm,pc,ox,ph+4.75,oz,ang);setInst(cross,pc,ox,ph+5.15,oz,ang);obstacles.push({x:ox,z:oz,r:.15,label:'灯柱'});addZone(ox,oz,.8);tops.push({x:ox,z:oz,y:ph,r:s.r});pc++}
  pole.count=arm.count=cross.count=pc;pole.castShadow=arm.castShadow=settings.quality!=='low';game.stageGroup.add(pole,arm,cross);
  const segs=[];for(let k=0;k<tops.length-1;k++){const a=tops[k],b=tops[k+1],w=[[a.x+a.r.x*.6,a.y+4.75,a.z+a.r.z*.6,b.x+b.r.x*.6,b.y+4.75,b.z+b.r.z*.6],[a.x-a.r.x*.6,a.y+4.75,a.z-a.r.z*.6,b.x-b.r.x*.6,b.y+4.75,b.z-b.r.z*.6],[a.x,a.y+5.4,a.z,b.x,b.y+5.4,b.z]];
    for(const p of w){const L=Math.hypot(p[3]-p[0],p[5]-p[2]),sag=L*.03+.35;for(let j=0;j<6;j++){const t0=j/6,t1=(j+1)/6;segs.push(lerp(p[0],p[3],t0),lerp(p[1],p[4],t0)-sag*4*t0*(1-t0),lerp(p[2],p[5],t0),lerp(p[0],p[3],t1),lerp(p[1],p[4],t1)-sag*4*t1*(1-t1),lerp(p[2],p[5],t1))}}}
  const lg=new T.BufferGeometry();lg.setAttribute('position',new T.Float32BufferAttribute(segs,3));const lines=new T.LineSegments(lg,new T.LineBasicMaterial({color:0x1b1b1d,transparent:true,opacity:.7}));lines.frustumCulled=false;game.stageGroup.add(lines)}

// ---------- SS06 场地赛道设施：广告墙 / 轮胎墙 / 发车红灯龙门架 / 照明灯塔 / 旗帜 / 看台人群 / 计时大屏 ----------
function adBoardGeometry(w,h,d){const g=new T.BoxGeometry(w,h,d),uv=g.attributes.uv;for(let i=0;i<uv.count;i++)if(i<16||i>=20)uv.setXY(i,.02,.03);return g}
function adTexture(main,sub,bg,fg,accent){const c=document.createElement('canvas');c.width=1024;c.height=144;const x=c.getContext('2d'),F='"PingFang SC","Microsoft YaHei",sans-serif';x.fillStyle='#15181c';x.fillRect(0,0,1024,144);x.fillStyle=bg;x.fillRect(14,14,996,116);x.fillStyle=accent;x.fillRect(14,14,36,116);x.fillStyle=fg;x.textBaseline='middle';x.textAlign='left';x.font='900 76px '+F;x.fillText(main,78,64);x.font='600 34px '+F;x.globalAlpha=.85;x.fillText(sub,80,116);const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;return tex}
// 看台观众：沿看台长度按排就座，赛车经过时做波浪
function standCrowd(group,sd,step,len){
  const {x,y,z}=group.position,ang=group.rotation.y,cos=Math.cos(ang),sin=Math.sin(ang);
  const per=Math.floor(len/1.05),P=personPair(5*per,false),items=[],c=new T.Color();let k=0;
  for(let r=0;r<5;r++)for(let j=0;j<per;j++){
    const lz=(j-(per-1)/2)*1.05+(rnd()-.5)*.25,lx=sd*(r-2)*step+(rnd()-.5)*.7;
    const p={x:x+cos*lx+sin*lz,y:y+1.2+r*.9-.02,z:z-sin*lx+cos*lz,ry:ang-sd*Math.PI/2+(rnd()-.5)*.4,s:.86+rnd()*.14,u:lz,ph:rnd()*6.28,b:0};
    placePerson(P,k++,p,c.set(JACKET[Math.floor(rnd()*JACKET.length)]));items.push(p);
  }
  finishPeople(P,k);propsAnim.stands.push({P,items,cx:x,cz:z,live:false});
}
function buildCircuitStand(name,sample,side,x,z,len,step,white,red,dark,concrete){
  const yaw=Math.atan2(sample.t.x,sample.t.z),width=5*step+1.6;
  const group=placeCircuitBuilding(name,sample,yaw,x,z,width+.4,len+2.4,4.5,concrete);
  if(!group)return false;
  // 每排占一个独立踏面，侧端不再有重叠共面的红白几何。
  for(let row=0;row<5;row++){
    const height=1.2+row*.9;
    const tier=new T.Mesh(new T.BoxGeometry(step,height,len),row%2?white:red);
    tier.name='seat-tier';
    tier.position.set(side*(row-2)*step,height*.5,0);
    tier.castShadow=tier.receiveShadow=true;group.add(tier);
  }
  const eaves=8.1,roof=new T.Mesh(new T.BoxGeometry(width,.35,len+2),dark);
  roof.name='canopy';roof.position.y=eaves+.175;roof.castShadow=true;group.add(roof);
  const columns=Math.ceil(len/13)+1,postGeometry=new T.BoxGeometry(.34,eaves,.34);
  for(let i=0;i<columns;i++)for(const edge of[-1,1]){
    const post=new T.Mesh(postGeometry,dark);
    post.name='canopy-post';
    post.position.set(edge*(width*.5-.36),eaves*.5,lerp(-len*.5+2,len*.5-2,i/(columns-1)));
    post.castShadow=true;group.add(post);
  }
  standCrowd(group,side,step,len);
  return true;
}
function buildCircuitExtras(){const W=game.track.width*.5,n=game.track.count,whiteM=new T.MeshStandardMaterial({color:0xf0f2f4,roughness:.5}),darkM=new T.MeshStandardMaterial({color:0x22262b,roughness:.6,metalness:.25}),redM=new T.MeshStandardMaterial({color:0xd92626,roughness:.45}),concrete=new T.MeshStandardMaterial({color:0x858c8d,roughness:.92});
  // 1) 弯道外侧看台同样检查整块地基，再生成座席和观众。
  const chosen=[];
  for(const e of cornerEvents(.6,16).sort((a,b)=>Math.abs(b.peak)-Math.abs(a.peak))){
    if(chosen.length>=3)break;
    if(!chosen.every(c=>Math.abs(c.apex-e.apex)>90&&Math.abs(c.apex-e.apex)<n-90))continue;
    const side=e.net>0?-1:1;
    if(buildCircuitStand('corner-grandstand',game.track.samples[e.apex],side,side*(W+18),0,46,2,whiteM,redM,darkM,concrete))chosen.push(e);
  }
  // 2) 计时大屏（主看台后方高处，实时刷新圈数 / 单圈时间）
  const sScr=game.track.samples[Math.min(n-1,40)],sx=sScr.p.x-sScr.r.x*(W+37),sz=sScr.p.z-sScr.r.z*(W+37);
  if(roadClear(sx,sz,10)&&zoneFree(sx,sz,7,.5)){const SG=new T.Group();SG.position.set(sx,groundHeight(sx,sz)-.05,sz);SG.rotation.y=Math.atan2(sScr.r.x,sScr.r.z);game.stageGroup.add(SG);const tower=new T.Mesh(new T.BoxGeometry(1.8,10,1.8),darkM);tower.position.y=5;tower.castShadow=true;SG.add(tower);const cnv=document.createElement('canvas');cnv.width=512;cnv.height=288;const tex=new T.CanvasTexture(cnv);tex.colorSpace=T.SRGBColorSpace;const sm=new T.MeshStandardMaterial({map:tex,emissive:0xffffff,emissiveMap:tex,emissiveIntensity:.75,roughness:.4}),scr=new T.Mesh(new T.BoxGeometry(13,7.3,.8),[darkM,darkM,darkM,darkM,sm,darkM]);scr.position.y=13.2;scr.castShadow=true;SG.add(scr);obstacles.push({x:sx,z:sz,r:1.3});addZone(sx,sz,7);propsAnim.screen={cnv,tex,acc:1}}
  // 3) 发车红灯龙门架（与倒计时联动：1 对 → 2 对 → 3 对 → 熄灭发车）
  const g0=game.track.samples[14],ang0=Math.atan2(g0.t.x,g0.t.z),G=new T.Group();G.position.copy(g0.p);G.rotation.y=ang0;game.stageGroup.add(G);const gw=W+1.4;
  for(const sd of[-1,1]){const post=new T.Mesh(new T.BoxGeometry(.5,7.2,.5),darkM);post.position.set(sd*gw,3.6,0);post.castShadow=true;G.add(post);const foot=new T.Mesh(new T.BoxGeometry(1.2,.3,1.2),redM);foot.position.set(sd*gw,.15,0);G.add(foot)}
  const beam=new T.Mesh(new T.BoxGeometry(gw*2+.5,.6,.6),darkM);beam.position.y=7.1;beam.castShadow=true;G.add(beam);
  const pod=new T.Mesh(new T.BoxGeometry(2.8,.85,.45),new T.MeshStandardMaterial({color:0x15181c,roughness:.45}));pod.position.set(0,6.35,0);pod.castShadow=true;G.add(pod);
  const lights=[];for(let i=0;i<5;i++){const mt=new T.MeshStandardMaterial({color:0x2a0a0a,emissive:0xff2a2a,emissiveIntensity:0}),L=new T.Mesh(new T.BoxGeometry(.33,.30,.13),mt);L.position.set((i-2)*.52,6.35,-.24);G.add(L);lights.push(mt)}
  propsAnim.gantry={lights,on:-1};
  // 4) 四座照明灯塔（灯板朝向赛道并下倾）
  const pm=xform(0,24.4,-.6,-.55,0,0),lampParts=[];for(let r=0;r<3;r++)for(let cI=0;cI<4;cI++)lampParts.push([new T.BoxGeometry(.8,.58,.12),0xffffff,pm.clone().multiply(xform(-1.95+cI*1.3,-.85+r*.85,-.31))]);
  const tw=instancer(mergeGeo([[new T.CylinderGeometry(.22,.42,24,8),0x9aa1a8,xform(0,12,0)]]),propMat(.5,.45),4),hw=instancer(mergeGeo([[new T.BoxGeometry(5.2,2.6,.5),0x23272c,pm]]),propMat(),4),lw=instancer(mergeGeo(lampParts),new T.MeshStandardMaterial({vertexColors:true,emissive:0xfff1d0,emissiveIntensity:1.6,roughness:.3}),4,false);let tk=0;
  for(const f of[0.17,0.41,0.64,0.86]){const s=game.track.samples[Math.floor(n*f)];for(const sd of[-1,1]){const x=s.p.x+s.r.x*(W+18)*sd,z=s.p.z+s.r.z*(W+18)*sd;if(!roadClear(x,z,8)||!zoneFree(x,z,2.5,.5))continue;const y=groundHeight(x,z)-.05,ry=Math.atan2(s.r.x*sd,s.r.z*sd);[tw,hw,lw].forEach(im=>setInst(im,tk,x,y,z,ry));obstacles.push({x,z,r:1});addZone(x,z,2.5);tk++;break}}
  tw.count=hw.count=lw.count=tk;
  // 5) 赛道广告墙（三种涂装，正面朝向赛道，背面与支脚深色）
  const legs=instancer(mergeGeo([[new T.BoxGeometry(.16,.7,.16),0x2b2f34,xform(-3.1,.3,0)],[new T.BoxGeometry(.16,.7,.16),0x2b2f34,xform(3.1,.3,0)]]),propMat(),140),ads=[adTexture(t('ad.brand'),'GRAND TOUR · 2026','#0f1c30','#ffffff','#ef4438'),adTexture('WRC',t('ad.rally'),'#b3151c','#ffffff','#ffd24a'),adTexture('GT3',t('ad.sprint'),'#f1f1ec','#121519','#d92626')],boards=ads.map(t=>instancer(adBoardGeometry(8,1.15,.16),new T.MeshStandardMaterial({map:t,roughness:.5}),48,false)),cnt=[0,0,0];let lc=0,ai=0;
  for(let i=30;i<n-6;i+=17){const s=game.track.samples[i],a=Math.atan2(s.t.x,s.t.z),b=Math.atan2(game.track.samples[Math.min(n,i+9)].t.x,game.track.samples[Math.min(n,i+9)].t.z);if(Math.abs(((b-a+Math.PI*3)%(Math.PI*2))-Math.PI)>.45)continue;
    for(const sd of[-1,1]){const x=s.p.x+s.r.x*(W+8.3)*sd,z=s.p.z+s.r.z*(W+8.3)*sd;if(!roadClear(x,z,6.5)||!zoneFree(x,z,4.2,.3))continue;const y=groundHeight(x,z)-.03,ry=a-sd*Math.PI/2,type=ai%3;setInst(legs,lc,x,y,z,ry);setInst(boards[type],cnt[type]++,x,y+1.2,z,ry);addZone(x,z,4.2);lc++;ai++}}
  legs.count=lc;boards.forEach((b,i)=>b.count=cnt[i]);
  // 6) 弯道外侧轮胎墙（黑胎 + 红白顶胎交替）
  const tg=new T.TorusGeometry(.34,.14,4,8),tires=instancer(mergeGeo([[tg,0x141518,xform(0,.14,0,Math.PI/2,0,0)],[tg,0x141518,xform(0,.42,0,Math.PI/2,0,0)],[tg,0xffffff,xform(0,.7,0,Math.PI/2,0,0)]]),propMat(0,.9),160),tc=new T.Color();let tic=0;
  for(const e of cornerEvents(.5,14)){const sd=e.net>0?-1:1;for(let j=0;j<5&&tic<160;j++){const i=clamp(e.apex-6+j*4,2,n-2),s=game.track.samples[i],x=s.p.x+s.r.x*(W+6.6)*sd,z=s.p.z+s.r.z*(W+6.6)*sd;if(!roadClear(x,z,5.2)||!zoneFree(x,z,.8,.2))continue;setInst(tires,tic,x,groundHeight(x,z)-.03,z,rnd()*6.28);tires.setColorAt(tic,tc.set(j%2?0xf4f4f4:0xe8332a));obstacles.push({x,z,r:.5});addZone(x,z,.8);tic++}}
  tires.count=tic;if(tires.instanceColor)tires.instanceColor.needsUpdate=true;
  // 7) 赛道沿线旗帜
  const flagP=instancer(new T.CylinderGeometry(.03,.045,7.6,5).translate(0,3.8,0),new T.MeshStandardMaterial({color:0xdfe3e8,roughness:.4,metalness:.6}),72),flagC=instancer(new T.PlaneGeometry(1.5,.95).translate(.76,6.95,0),new T.MeshStandardMaterial({color:0xffffff,side:T.DoubleSide,roughness:.8}),72,false),fpal=[0xe5372e,0xf6c245,0x2f86f5,0xf4f4f0,0x2fae72],fc=new T.Color();let fi=0;
  for(let i=130;i<n-6&&fi<72;i+=19){const s=game.track.samples[i],sd=((i/19)|0)%2?1:-1,x=s.p.x+s.r.x*(W+10)*sd,z=s.p.z+s.r.z*(W+10)*sd;if(!roadClear(x,z,7.5)||!zoneFree(x,z,1.2,.3))continue;const y=groundHeight(x,z)-.04,ry=Math.atan2(s.t.x,s.t.z)+(rnd()-.5)*1.2;setInst(flagP,fi,x,y,z,ry);setInst(flagC,fi,x,y,z,ry);flagC.setColorAt(fi,fc.set(fpal[fi%fpal.length]));addZone(x,z,1.2);fi++}
  flagP.count=flagC.count=fi;if(flagC.instanceColor)flagC.instanceColor.needsUpdate=true}

// ---------- 总装：先放置固定建筑、场地设施、路侧护栏与人群，再由 buildScenery 种树/石/灌木 ----------
function buildPropsStruct(){const scn=game.stageDef.scn,e=scn.edge;
  if(game.stageDef.circuit)buildCircuitExtras();
  for(const p of scn.props||[]){if(p==='village')buildVillage(6);else if(p==='huts')buildHuts(5);else if(p==='yurts')buildYurts(2);else if(p==='mesa')buildMesas()}
  if(scn.poles)buildPoles();
  if(e){if(e.post)buildEdgePosts(e);if(e.rail)buildGuardrail(e)}
  if(!game.stageDef.circuit){buildChevrons(.52);if(scn.crowd)buildSpectators(Math.max(3,qScale(scn.crowd)))}
  if((scn.props||[]).includes('herds'))buildHerds(6)}
