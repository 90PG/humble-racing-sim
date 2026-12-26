// ========== 车身模块：cabin ==========
// 座舱与风挡：封闭/敞篷座舱、框架风挡、翻灯机构（buildPopups/popupStep）。
import {T} from "./three-context.mjs";
import {lerp,clamp} from "../../simulation/math.mjs";
import {carQuad,carFacets,carMeshPart,vehicleParts} from "./car-mesh-kit.mjs";
import {ncCabinParts} from './nc-cabin-parts.mjs';
import {ncHardTop} from './nc-hard-top.mjs';
import {ndRFTop} from './nd-rf-top.mjs';
import {ndSoftTop} from './nd-soft-top.mjs';
import {earlyDetachableTop} from './early-detachable-top.mjs';
import {earlySoftTop} from './early-soft-top.mjs';
import {ncDetachableTop} from './nc-detachable-top.mjs';
import {s2000SoftTop,s2000DetachableTop} from './s2000-top.mjs';
import {ncSoftTop} from './nc-soft-top.mjs';
import {carCowl} from "./car-profiles.mjs";

export function carCabinCorners([y,w,rear,front,rearWidth=w,rearY=y]){
  return [[-w,y,front],[w,y,front],[rearWidth,rearY,rear],[-rearWidth,rearY,rear]];
}

// 优先按索引还原 Blender 导出的玻璃法线。其他车窗在各自玻璃内按面积加权。
export function carSurfaceNormals(geometry,start,indices,glassNormals){
  const {position,normal}=geometry.attributes;
  if(glassNormals){
    indices.forEach((vertex,i)=>normal.setXYZ(start+i,...glassNormals[vertex]));
    return;
  }
  const sums=[],a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  for(let i=0;i<indices.length;i+=3){
    a.fromBufferAttribute(position,start+i);
    b.fromBufferAttribute(position,start+i+1);
    c.fromBufferAttribute(position,start+i+2);
    const n=b.sub(a).cross(c.sub(a));
    for(let j=0;j<3;j++)(sums[indices[i+j]]??=new T.Vector3()).add(n);
  }
  sums.forEach(n=>n.normalize());
  indices.forEach((vertex,i)=>{
    const n=sums[vertex];
    normal.setXYZ(start+i,n.x,n.y,n.z);
  });
}
export function buildCarCabin(parent,shape,roof,glass,paint){
  if(shape.mesh){
    // 窗框和车柱随车身改色，顶板单独改色。
    carFacets(parent,carMeshPart(shape.mesh,'roof'),roof).userData.hideInHoodView=true;
    carFacets(parent,carMeshPart(shape.mesh,'frame'),paint).userData.hideInHoodView=true;
    if(shape.mesh.hardtop){
      const sides=carFacets(parent,carMeshPart(shape.mesh,'hardtop'),roof);
      sides.name='Hardtop sides';
      sides.userData.hideInHoodView=true;
    }
    const panes=carFacets(parent,carMeshPart(shape.mesh,'glass'),glass);
    carSurfaceNormals(panes.geometry,0,shape.mesh.glass,shape.mesh.glassNormals);
    panes.userData.hideInHoodView=true;
    return;
  }
  const {roofline,glassRoof,cabin}=shape;
  const [beltY,beltW,rearZ,frontZ,rearW=beltW,rearY=beltY]=cabin[0];
  const [roofY,roofW]=cabin[1],taper=(beltW-roofW)/(roofY-beltY);
  const point=([z,y],side)=>{
    const t=clamp((frontZ-z)/(frontZ-rearZ),0,1);
    const x=lerp(beltW,rearW,t)-taper*(y-lerp(beltY,rearY,t));
    const roll=shape.roofRoll?Math.max(0,y-shape.roofRoll[0])*shape.roofRoll[1]:0;
    return [side*(x-roll),y,z];
  };
  const roofVertices=[],glassVertices=[];
  // 车顶边缘向侧窗下折，前后两端自然过渡为风挡两侧的车柱。
  const [bevel=0,drop=0]=shape.roofBevel??[];
  const edge=bevel?roofline.map(([z,y],i)=>
    [z,i===0||i===roofline.length-1?y:y-drop]):roofline;
  const rearGlass=shape.rearProfile?.deck?.glassEdge,last=roofline.length-1;
  const curves=[],curvedPanes=[];
  // 每块玻璃单独共用控制点，玻璃四周的顶点直接取自窗框。
  function pane(points,faces){
    curvedPanes.push({start:glassVertices.length/3,faces});
    for(const i of faces)glassVertices.push(...points[i]);
  }
  const inner=(i,side)=>{
    const [x,,z]=point(edge[i],side);
    // A80 的后窗下角止于尾翼支座内侧，两侧留出车身色的安装面。
    if(i===last&&shape.rearGlassHalfWidth)return [side*shape.rearGlassHalfWidth,roofline[i][1],z];
    return [x-side*bevel,roofline[i][1],z];
  };
  const end=rearGlass?last-2:last;
  const [,frontBow,rearBow,baseBow]=shape.screenPlan??[];
  const roofEnd=rearGlass?end:last-1;
  const peaks=[];
  if(shape.screenPlan){
    // 车顶端面延伸到风挡上缘的中点。折点始终在相邻车顶平面上。
    for(const [i,j,d] of [[1,2,frontBow],[roofEnd,roofEnd-1,-rearBow]]){
      const [z,y]=roofline[i],[z1,y1]=roofline[j];
      peaks[i]=[0,y+d*(y1-y)/(z1-z),z+d];
    }
  }
  const mirror=([x,y,z])=>[-x,y,z];
  const pair=(vertices,a,b,c)=>vertices.push(...a,...b,...c,...mirror(c),...mirror(b),...mirror(a));
  function screen(top,right,[center,mid,corner],front){
    if(shape.glassCurve){
      // 风挡中腰向上拱，两边回收到原有 A/C 柱。左右共用中点，镜像处反光连续。
      const rise=front?shape.glassCurve.front:shape.glassCurve.rear;
      const mix=(a,b,t)=>a.map((u,i)=>lerp(u,b[i],t));
      const middle=mix(top,center,.5);
      const shoulder=mix(mix(center,mid,.92),mix(top,right,.57),.5);
      middle[1]+=rise;
      shoulder[1]+=.7*rise;
      const points=[top,center,mid,corner,right,middle,shoulder,mirror(mid),mirror(corner),mirror(right),mirror(shoulder)];
      const half=[0,5,6, 5,1,2, 5,2,6, 6,2,3, 6,3,4, 6,4,0];
      const opposite=[0,1,7,8,9,5,10];
      const faces=half.concat(half.map(i=>opposite[i]).reverse());
      pane(points,front?faces:faces.reverse());
      return;
    }
    const start=glassVertices.length/3;
    const row=[right,corner,mid,center];
    if(front)row.reverse();
    for(let i=1;i<row.length;i++)pair(glassVertices,top,row[i-1],row[i]);
    curves.push({start,end:glassVertices.length/3,top,center,corner});
  }
  for(let i=1;i<=end;i++){
    const panel=glassRoof.includes(i-1)?glassVertices:roofVertices;
    const left=inner(i-1,-1),right=inner(i-1,1),nextLeft=inner(i,-1),nextRight=inner(i,1);
    if(shape.screenPlan&&i===1){
      screen(peaks[1],nextRight,carCowl(shape),true);
    }else if(shape.screenPlan&&i===last){
      const base=(k,d)=>[k*nextRight[0],nextRight[1],nextRight[2]-d];
      screen(peaks[roofEnd],right,[base(0,baseBow),base(.62,baseBow*.73),nextRight],false);
      if(shape.rearGlassHalfWidth)pair(roofVertices,right,point(edge[last],1),nextRight);
    }else if(peaks[i-1]){
      pair(panel,peaks[i-1],right,nextRight);
      panel.push(...peaks[i-1],...nextRight,...nextLeft);
    }else if(peaks[i]){
      pair(panel,right,nextRight,peaks[i]);
      panel.push(...left,...right,...peaks[i]);
    }else if(shape.glassBow&&(i===1||i===last)){
      // 正中和两侧的下沿贴在机盖或厢盖上。扇面从上沿中点展开，与侧窗相互独立。
      const front=i===1,corner=front?right:nextRight,top=front?nextRight:right;
      const [z,,y]=front?shape.body[3]:shape.body[0];
      const span=z-corner[2]+(front?0:shape.rearProfile.rows[0][1]);
      const bow=front?shape.glassBow[0]:-shape.glassBow[1];
      const centre=[0,top[1],top[2]],start=panel.length/3;
      const height=d=>corner[1]+d*(y-corner[1])/span;
      for(const side of [-1,1]){
        const foot=(k,d)=>[side*k*corner[0],height(d),corner[2]+d];
        const row=[foot(0,bow),foot(.62,bow*.73),foot(1,0),[side*top[0],top[1],top[2]]];
        if(side===(front?-1:1))row.reverse();
        for(let j=1;j<row.length;j++)panel.push(...centre,...row[j-1],...row[j]);
      }
      curves.push({start,end:panel.length/3,top,corner,center:[0,height(bow),corner[2]+bow]});
    }else carQuad(panel,left,right,nextRight,nextLeft);
    if(bevel){
      carQuad(roofVertices,point(edge[i-1],-1),left,nextLeft,point(edge[i],-1));
      carQuad(roofVertices,right,point(edge[i-1],1),point(edge[i],1),nextRight);
    }
  }
  if(rearGlass){
    const right=inner(end,1),corner=rearGlass[2];
    screen(peaks[end]??[0,right[1],right[2]],right,rearGlass,false);
    const upper=point(edge[end],1),lower=point(edge[end+1],1);
    pair(roofVertices,right,upper,lower);
    pair(roofVertices,right,lower,corner);
    pair(roofVertices,corner,lower,point(edge[last],1));
  }
  let contour=edge;
  if(shape.wrapGlass){
    contour=shape.sideGlass;
    // 风挡顶角起，沿车顶和侧窗的对应点铺窄边。到后窗为止，余下的 C 柱单独封面。
    const rear=glassRoof[1];
    const pair=(a,b,c)=>roofVertices.push(...point(a,1),...point(b,1),...point(c,1),
      ...point(c,-1),...point(b,-1),...point(a,-1));
    for(let i=2;i<rear;i++){
      if(i>2)pair(edge[i-1],contour[i-1],contour[i]);
      pair(edge[i-1],contour[i],edge[i]);
    }
    pair(edge[rear-1],contour[rear-1],edge[rear]);
    const frame=[...edge.slice(rear),contour[0],...contour.slice(rear-1).reverse()];
    const yz=frame.map(([z,y])=>new T.Vector2(z,y));
    for(const [a,b,c] of T.ShapeUtils.triangulateShape(yz,[])){
      roofVertices.push(...point(frame[c],1),...point(frame[b],1),...point(frame[a],1),
        ...point(frame[a],-1),...point(frame[b],-1),...point(frame[c],-1));
    }
  }else if(shape.sideGlass){
    // A single window cut into the side panel. Its rear corner can slope
    // independently of the tailgate, leaving a full-width C-pillar.
    const yz=vertices=>vertices.map(([z,y])=>new T.Vector2(z,y));
    contour=shape.sideGlass;
    const border=edge.concat(contour);
    for(const [a,b,c] of T.ShapeUtils.triangulateShape(yz(edge),[yz(contour)])){
      roofVertices.push(...point(border[c],1),...point(border[b],1),...point(border[a],1),
        ...point(border[a],-1),...point(border[b],-1),...point(border[c],-1));
    }
  }else if(shape.rearPillar!=null){
    const a=roofline[0],b=roofline.at(-1),c=roofline.at(-2),z=shape.rearPillar;
    const base=[z,lerp(a[1],b[1],(z-a[0])/(b[0]-a[0]))];
    contour=[...roofline.slice(0,-1),base];
    roofVertices.push(...point(b,1),...point(c,1),...point(base,1),
      ...point(base,-1),...point(c,-1),...point(b,-1));
  }
  // One continuous pane per side, bounded by the model's roofline and rear quarter.
  if(shape.glassCurve){
    // F96 的八个窗框角点之间增加三个拱点，侧窗上下两条边仍与窗框共边。
    const points=contour.map(p=>point(p,1));
    for(const [z,y,offset] of shape.glassCurve.side){
      const p=point([z,y],1);
      p[0]+=offset;
      points.push(p);
    }
    const faces=shape.glassCurve.faces??[1,0,8, 2,1,8, 9,2,8, 3,2,9, 4,3,9, 10,4,9,
      5,4,10, 6,5,10, 7,6,10, 9,7,10, 0,7,9, 8,0,9];
    pane(points,faces);
    pane(points.map(mirror),faces.slice().reverse());
  }else{
    const triangles=T.ShapeUtils.triangulateShape(contour.map(([z,y])=>new T.Vector2(z,y)),[]);
    for(const [a,b,c] of triangles){
      glassVertices.push(...point(contour[c],1),...point(contour[b],1),...point(contour[a],1),
        ...point(contour[a],-1),...point(contour[b],-1),...point(contour[c],-1));
    }
  }
  const roofMesh=carFacets(parent,roofVertices,roof);
  roofMesh.userData.hideInHoodView=true;
  const panes=carFacets(parent,glassVertices,glass);
  panes.userData.hideInHoodView=true;
  // 每块弧面玻璃单独计算连续法线，避免反光沿三角扇分裂或溢到侧窗。
  const {position,normal}=panes.geometry.attributes;
  for(const {start,faces} of curvedPanes)carSurfaceNormals(panes.geometry,start,faces);
  for(const {start,end,top,center,corner} of curves){
    const slope=(top[1]-center[1])/(top[2]-center[2]);
    const curve=(center[1]-corner[1]+slope*(corner[2]-center[2]))/(corner[0]*corner[0]);
    const n=new T.Vector3();
    for(let i=start;i<end;i++){
      n.set(2*curve*position.getX(i),1,-slope).normalize();
      normal.setXYZ(i,n.x,n.y,n.z);
    }
  }
}
export function buildFramedWindscreen(parent,shape,trim,glass,paint){
  const screen=glass.clone();
  screen.transparent=true;
  screen.opacity=.53;
  screen.depthWrite=false;
  const data=shape.windscreenMesh;
  if(data){
    // NA、NB、NC 的 A 柱有独立的后缘。外侧随车身改色，座舱侧和机盖接缝保留黑色。
    carFacets(parent,carMeshPart(data,'paint'),paint).name='Roadster windscreen frame';
    carFacets(parent,carMeshPart(data,'trim'),trim).name='Roadster windscreen lining';
    screen.side=T.DoubleSide;
    const pane=carFacets(parent,carMeshPart(data,'glass'),screen);
    pane.name='Roadster curved windscreen';
    pane.castShadow=false;
    carSurfaceNormals(pane.geometry,0,data.glass,data.glassNormals);
    // 从侧面能同时透过两扇固定三角窗，单层比主风挡更透亮。
    const clear=screen.clone(),channel=trim.clone();
    clear.opacity=.27;
    channel.side=T.DoubleSide;
    const windows=carFacets(parent,carMeshPart(data,'quarter'),clear);
    windows.name='Roadster fixed quarter windows';
    windows.castShadow=false;
    carFacets(parent,carMeshPart(data,'divider'),channel).name='Roadster quarter window channels';
    return;
  }
  const [baseY,beltW,frontZ,roofY,roofW,roofZ]=shape.windscreen;
  const beltY=baseY-.006,border=shape.windscreenFrame;
  const inset=border/Math.hypot(roofY-beltY,roofZ-frontZ);
  // 风挡中央向前弓，边缘压低。玻璃和窗框沿同一条轮廓拼合。
  const contour=(edge,bottom,upper,corner)=>{
    const point=(side,t,cut=0)=>{
      const w=lerp(beltW,roofW,t);
      const centre=side===0?1:0;
      return [side*(w-edge-cut),lerp(beltY,roofY,t)-t*(1-centre)*.021,
        lerp(frontZ,roofZ,t)+centre*lerp(.158,.067,t)];
    };
    return [point(-1,bottom),point(0,bottom),point(1,bottom),
      point(1,upper-corner),point(1,upper,corner),point(0,upper),
      point(-1,upper,corner),point(-1,upper-corner)];
  };
  const outer=contour(0,0,1,.068),inner=contour(border,inset,1-inset,.047);
  const frame=[],pane=[];
  for(let i=0;i<outer.length;i++){
    const next=(i+1)%outer.length;
    carQuad(frame,outer[i],outer[next],inner[next],inner[i]);
    carQuad(frame,outer[i],inner[i],inner[next],outer[next]);
  }
  for(const [a,b,c] of [[1,2,3],[1,3,4],[1,4,5],[1,5,6],[1,6,7],[1,7,0]]){
    pane.push(...inner[a],...inner[b],...inner[c],...inner[c],...inner[b],...inner[a]);
  }
  carFacets(parent,frame,trim);
  carFacets(parent,pane,screen).castShadow=false;
}
function buildCockpitTub(parent,shape,trim){
  const [back,cowl,w]=shape.cockpit;
  const beltY=shape.cabin[0][0],rearY=shape.cabin[0][5];
  const rim=[[-w,rearY,back],[w,rearY,back],[w,beltY,cowl],[-w,beltY,cowl]];
  const door=shape.body.filter(([z])=>z>back&&z<cowl);
  const floor=rim.map(([x,,z])=>[x,.485,z]);
  const tub=[];
  carQuad(tub,floor[3],floor[2],floor[1],floor[0]);
  for(let i=0;i<rim.length;i++){
    const next=(i+1)%rim.length;
    // 门内衬上沿跟随门肩的中间截面，下沿与整块地板共边。
    let last=rim[i];
    if(door.length&&(i===1||i===3)){
      for(const [z,,y] of i===1?door:door.slice().reverse()){
        const point=[last[0],y,z];
        tub.push(...point,...last,...floor[i]);
        last=point;
      }
    }
    carQuad(tub,rim[next],last,floor[i],floor[next]);
  }
  // 折叠软顶与仪表台封住开口两端，防滚架底座埋入座椅后方。
  const shelf=back+.164;
  carQuad(tub,rim[1],rim[0],[-w,rearY-.018,shelf],[w,rearY-.018,shelf]);
  carQuad(tub,[-w,beltY-.024,cowl-.182],rim[3],rim[2],[w,beltY-.024,cowl-.182]);
  carFacets(parent,tub,trim);
}

function installDetachableTop(parent,cabin,fabric,build,folded){
  parent.softTop=fabric;
  parent.fitHardtop=on=>{
    if(on===!!parent.dht?.parent)return;
    if(on){
      fabric.settle();
      if(fabric.closed){
        fabric.toggle();
        fabric.settle();
      }
      if(folded)folded.visible=false;
      parent.softTop=undefined;
      parent.dht??=build();
      cabin.add(parent.dht);
    }else{
      cabin.remove(parent.dht);
      if(folded)folded.visible=true;
      parent.softTop=fabric;
    }
  };
}

export function buildConvertibleCabin(parent,shape,trim,glass,paint,roof=paint){
  // NC 和 ND 的门内衬、脚坑与车壳一同导出。
  if(!shape.mesh)buildCockpitTub(parent,shape,trim);
  const cabin=new T.Group();
  cabin.userData.hideInHoodView=true;
  parent.add(cabin);
  if(shape.mesh?.seat){
    // AP1、ND 和 E46 敞篷的座椅与风挡随车身导出。
    const {mesh}=shape;
    carFacets(cabin,carMeshPart(mesh,'frame'),trim);
    const upholstery=trim.clone();
    upholstery.color.setHex(0x333942);
    upholstery.side=T.DoubleSide;
    const seats=carFacets(cabin,carMeshPart(mesh,'seat'),upholstery);
    if(shape.ndSlots)seats.name='Roadster seats';
    if(mesh.bar){
      const hoop=trim.clone();
      hoop.side=T.DoubleSide;
      carFacets(cabin,carMeshPart(mesh,'bar'),hoop);
    }
    const clear=glass.clone();
    clear.transparent=true;
    clear.opacity=.53;
    clear.depthWrite=false;
    clear.side=T.DoubleSide;
    const pane=carFacets(cabin,carMeshPart(mesh,'glass'),clear);
    pane.name='Roadster curved windscreen';
    pane.castShadow=false;
    carSurfaceNormals(pane.geometry,0,mesh.glass,mesh.glassNormals);
    if(shape.ndTop==='rf'){
      parent.softTop=ndRFTop(cabin,glass,paint,roof);
      parent.stopLamp=parent.softTop.stop;
    }else if(shape.ndTop==='canvas'){
      parent.softTop=ndSoftTop(cabin,glass,roof);
    }else if(shape.softTop&&mesh.folded){
      const folded=carFacets(cabin,carMeshPart(mesh,'folded'),trim);
      folded.name='AP1 folded hood';
      installDetachableTop(parent,cabin,s2000SoftTop(cabin,glass,folded),
        ()=>s2000DetachableTop(glass,roof),folded);
    }
    return;
  }
  buildFramedWindscreen(cabin,shape,trim,glass,paint);
  if(shape.rht)parent.softTop=ncHardTop(cabin,glass,paint,roof);
  if(shape.rht||shape.softTop)parent.stopLamp=ncCabinParts(cabin,parent.softTop?.deck,paint);
  if(shape.softTop||shape.fabricTop){
    const fabric=shape.fabricTop?earlySoftTop(cabin,glass,shape.fabricTop,roof,shape.windscreenMesh):ncSoftTop(cabin,glass);
    if(shape.fabricTop)parent.hardtopPaint=paint.clone();
    installDetachableTop(parent,cabin,fabric,()=>shape.fabricTop?earlyDetachableTop(glass,parent.hardtopPaint,shape):ncDetachableTop(glass,roof));
  }
  if(shape.mesh)return;
  const [back]=shape.cockpit,rearY=shape.cabin[0][5];
  const {loft,panel,finish}=vehicleParts(cabin);
  const upholstery=shape.seatColor==null?trim:new T.MeshStandardMaterial({color:shape.seatColor,roughness:.84});
  for(const side of [-1,1]){
    const x=side*.30;
    const seat=(y,half,z)=>[
      [x-half,y,z],[x+half,y,z],[x+half,y,z-.089],[x-half,y,z-.089]
    ];
    const top=seat(shape.hoop?1.045:.994,.103,shape.seat-.189);
    loft(upholstery,[seat(.475,.184,shape.seat-.075),seat(.866,.171,shape.seat-.161),top],false);
    panel(upholstery,top);
    if(shape.hoop){
      const z=back+.094,h=shape.hoop;
      // 三角截面的弓架，前后两面在内沿相遇，座舱中间保持通透。
      const arch=(dx,y,ix,iy)=>[
        [x+dx,y,z+.038],[x+ix,iy,z],[x+dx,y,z-.038]
      ];
      loft(trim,[arch(-.151,rearY-.04,-.096,rearY-.04),arch(-.112,h,-.074,h-.054),
        arch(.112,h,.074,h-.054),arch(.151,rearY-.04,.096,rearY-.04)],false);
    }
  }
  finish();
}

// 以电机行程驱动铰链。中途反转从当前行程继续，两端减速，0.46 秒走完全程。
export function popupStep(travel,up,dt){
  return clamp(travel+(up?dt:-dt)/.46,0,1);
}
export function buildPopups(parent,nose,paint,trim,lens){
  const lidVertices=carMeshPart(nose,'cover',carMeshPart(nose,'lid'));
  const lid=carFacets(parent,lidVertices,paint);
  const pod=carFacets(parent,carMeshPart(nose,'pod'),trim);
  // The production drawing shows a distinct panel gap around each closed lid.
  // Trace only the painted cover, excluding the lamp housing below its front edge.
  const edgeCounts=new Map(),vertices=nose.xyz;
  for(let i=0;i<nose.cover.length;i+=3)for(let j=0;j<3;j++){
    const a=nose.cover[i+j],b=nose.cover[i+(j+1)%3],key=a<b?`${a}:${b}`:`${b}:${a}`;
    const edge=edgeCounts.get(key)??{a,b,count:0};edge.count++;edgeCounts.set(key,edge);
  }
  const boundary=[...edgeCounts.values()].filter(edge=>edge.count===1);
  // Offset in the actual cover plane. Each of the two lids has its own
  // closed loop. Intersect adjacent offsets to keep a 5 mm reveal at the
  // slanting front edge as well as the hinge, without gaps at the corners.
  const point=i=>new T.Vector3().fromArray(vertices,3*i).multiplyScalar(.001);
  const [a,b,c]=nose.cover.slice(0,3).map(point);
  const normal=b.sub(a).cross(c.sub(a)).normalize();
  const offsets=new Map(),reveal=[];
  for(const {a,b} of boundary){
    const out=point(b).sub(point(a)).cross(normal).normalize();
    for(const i of [a,b]){
      const prev=offsets.get(i);
      if(prev){
        const scale=.0025/(1+prev.dot(out));
        prev.add(out).multiplyScalar(scale);
      }else offsets.set(i,out.clone());
    }
  }
  const rim=(i,sign)=>point(i).addScaledVector(normal,.001).addScaledVector(offsets.get(i),sign).toArray();
  for(const {a,b} of boundary)carQuad(reveal,rim(a,1),rim(b,1),rim(b,-1),rim(a,-1));
  const seam=carFacets(parent,reveal,new T.MeshStandardMaterial({color:0x111820,roughness:.82}));
  seam.name='NA popup lid reveal';
  seam.castShadow=seam.receiveShadow=false;
  const moving=[lid,pod,lens,seam];
  for(const part of moving)part.userData.popup=true;
  const [y,z]=nose.hinge,matrix=new T.Matrix4();
  // 网格以升起状态导出。绕两侧共用的横轴旋转，灯槽与示宽灯固定不动。
  function transform(out,travel){
    const angle=nose.closedAngle*(1-travel*travel*(3-2*travel));
    const c=Math.cos(angle),s=Math.sin(angle);
    return out.makeRotationX(angle).setPosition(0,y*(1-c)+z*s,z*(1-c)-y*s);
  }
  const lights={
    transform,travel:-1,up:false,autoUp:false,
    setTravel(travel){
      if(this.travel===travel)return;
      this.travel=travel;
      transform(matrix,travel);
      for(const part of moving){
        part.position.setFromMatrixPosition(matrix);
        part.quaternion.setFromRotationMatrix(matrix);
      }
      // 光束只在圆灯越过前沿、接近水平时接通。
      this.beam=clamp(travel*5-4,0,1);
    },
    update(dt,autoUp){
      if(autoUp!==this.autoUp)this.up=this.autoUp=autoUp;
      this.setTravel(popupStep(this.travel,this.up,dt));
    }
  };
  lights.setTravel(0);
  return lights;
}
