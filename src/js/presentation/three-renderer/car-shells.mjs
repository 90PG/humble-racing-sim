// ========== 车身模块：shells ==========
// 整车壳装配：四族壳体（simple/utility/X6/commercial 前端）与车头车尾封口、车头盖，分派入口 buildShellFor。
import {cutExhaustPanel} from '../../simulation/vehicle-dynamics/exhausts.mjs';
import {T} from "./three-context.mjs";
import {rollRoadsterDeck,roadsterExhaust} from './roadster-tail.mjs';
import {buildRoadsterDeck,buildRoadsterFlanks,shoulderOffsets} from './roadster-flanks.mjs';
import {lerp} from "../../simulation/math.mjs";
import {carQuad,carMeshPart,carFacets} from "./car-mesh-kit.mjs";
import {swiftChinHeight,carNoseZ,carHoodHeight,carBodySideWidth,roadsterHoodEdge,carCowl,carLampSurround,carEndPoint,carEndLamps,carBumperPoint,carProfileAtHeight,carTailPoint,wheelWell,shapeCarFlanks} from "./car-profiles.mjs";

// Swift 的竖灯嵌在机盖与翼子板之间。车漆与灯面共用边界，避免侧面露白或穿插。
export function buildSwiftNose(vertices,shape,sections,lower,panels){
  // 灯边的三角形沿钣金折线分组，每组左右各用一个平面法线。
  let start;
  const begin=()=>{start=vertices.length/3};
  const finish=()=>panels.push([start,vertices.length/3]);
  const {frontSill,headlightRows,upperGrille,hoodSpine}=shape;
  const [cowl,hood,shoulder]=sections.slice(-4,-1).map(([point])=>point);
  const [bottom,top]=upperGrille;
  const [[inner,outer],[next,outerMid],[bend,outerBend],[inside,tip]]=headlightRows;
  const [low,high,ridge]=hoodSpine;
  const mirror=([x,y,z])=>[-x,y,z];
  const tri=(a,b,c)=>vertices.push(...a,...b,...c,...mirror(c),...mirror(b),...mirror(a));
  const quad=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d)};

  // 每块前杠从下唇直接接到中网或灯底，省去灯下那排扭曲的窄面。
  const base=shape.noseEdge.slice(1).map(([x,z])=>[x,swiftChinHeight(shape,z),z]);
  const [x,,z]=base.at(-1),corner=[x,.592,carNoseZ(shape,z,.592)];
  const [k,,depth]=base[2],y=lerp(inner[1],outer[1],(k-inner[0])/(outer[0]-inner[0]));
  const knee=[k,y,carNoseZ(shape,depth,y)];
  const lip=[bottom,inner,knee,outer,corner],floor=[0,frontSill,lower[2]];
  vertices.push(...floor,...base[0],...mirror(base[0]));
  carQuad(vertices,mirror(base[0]),base[0],bottom,mirror(bottom));
  for(let i=1;i<base.length;i++){
    tri(floor,base[i],base[i-1]);
    quad(base[i-1],base[i],lip[i],lip[i-1]);
  }
  tri(floor,lower,base.at(-1));
  quad(base.at(-1),lower,shoulder,corner);
  quad(bottom,inner,next,top);
  tri(inner,knee,outer);

  // 沿主折线分成平板，最后一块接到风挡的下沿。
  const spine=[top,...hoodSpine];
  for(let i=1;i<spine.length;i++){
    const a=spine[i-1],b=spine[i];
    carQuad(vertices,mirror(a),a,b,mirror(b));
  }
  buildCowlPanel(vertices,shape,cowl,ridge);

  begin();
  tri(top,next,low);
  tri(low,next,bend);
  quad(low,bend,inside,high);
  finish();
  begin();
  tri(high,inside,ridge);
  tri(inside,tip,ridge);
  finish();
  begin();
  tri(ridge,tip,hood);
  tri(ridge,hood,cowl);
  finish();
  begin();
  quad(outer,corner,shoulder,outerMid);
  tri(outerMid,shoulder,outerBend);
  tri(outerBend,shoulder,tip);
  tri(tip,shoulder,hood);
  finish();
}

export function buildCarNose(vertices,shape,shoulder,shoulderLow,flankEdge,importedNose){
  // NA 灯眉和下包围由同一组 Blender 折面生成。保留独立车头供灯位和间隙检查。
  if(shape.bonnetMesh?.bumper){
    carMeshPart(shape.bonnetMesh,'paint',importedNose);
    carMeshPart(shape.bonnetMesh,'bumper',vertices);
    return;
  }
  const [outer,yRear,zRear]=shoulder;
  const count=shape.noseEdge.length;
  const depth=shape.noseSlope?.[1]??0;
  const top=shape.noseEdge.map(([x,z])=>[x,carHoodHeight(shape,z-depth),z-depth]);
  const shoulderLine=shape.noseSlope?shape.noseEdge.map(([x,z],i)=>{
    const y=carHoodHeight(shape,z)-shape.noseSlope[0];
    return [x===0?0:carBodySideWidth(x,top[i][1],y,shape.sideTaper),y,z];
  }):top;
  const rear=top.map(([x],i)=>[i===count-1?outer:x,yRear,zRear]);
  // 保险杠和翼子板向内收同一个坡度，转角两侧的面各自共面。
  const base=shoulderLine.map(([x,y,z])=>[
    x===0?0:carBodySideWidth(x,y,shape.frontSill,shape.sideTaper),shape.frontSill,z-(shape.valanceInset??0)
  ]);
  const under=base.map(([x,y],i)=>i===count-1?shoulderLow:[x,y,zRear]);
  const mirror=([x,y,z])=>[-x,y,z];
  const pair=(a,b,c,d)=>{
    carQuad(vertices,a,b,c,d);
    carQuad(vertices,mirror(d),mirror(c),mirror(b),mirror(a));
  };
  if(flankEdge!==shoulder&&shape.noseSlope){
    // 中央没有折点，横跨中线各用一个四边形，外侧沿车鼻轮廓收口。
    const tri=(a,b,c)=>vertices.push(...a,...b,...c,...mirror(c),...mirror(b),...mirror(a));
    const band=(a,b)=>carQuad(vertices,mirror(a),a,b,mirror(b));
    // 独立机盖网格包含灯座上沿到前杠腰线之间的面，保留原有下包围。
    if(shape.bonnetMesh)carMeshPart(shape.bonnetMesh,'paint',vertices);
    else band(top[1],shoulder);
    band(shoulderLow,base[1]);
    band(base[1],shoulderLine[1]);
    if(!shape.bonnetMesh)band(shoulderLine[1],top[1]);
    for(let i=2;i<count;i++){
      if(!shape.bonnetMesh)tri(shoulder,top[i-1],top[i]);
      if(i>2)tri(base[1],base[i],base[i-1]);
      pair(base[i-1],base[i],shoulderLine[i],shoulderLine[i-1]);
      if(!shape.bonnetMesh)pair(shoulderLine[i-1],shoulderLine[i],top[i],top[i-1]);
    }
    const tip=top.at(-1),belt=shoulderLine.at(-1),foot=base.at(-1);
    tri(base[1],shoulderLow,foot);
    if(!shape.bonnetMesh){
      tri(flankEdge,shoulder,tip);
      tri(flankEdge,tip,belt);
      tri(shoulderLow,flankEdge,belt);
    }else{
      tri(shoulderLow,belt,foot);
    }
    return;
  }
  for(let i=1;i<count;i++){
    pair(rear[i],rear[i-1],top[i-1],top[i]);
    pair(base[i-1],base[i],shoulderLine[i],shoulderLine[i-1]);
    if(shape.noseSlope)pair(shoulderLine[i-1],shoulderLine[i],top[i],top[i-1]);
  }
  pair(shoulderLow,shoulder,top.at(-1),base.at(-1));
  if(shape.noseSlope){
    const a=base.at(-1),b=top.at(-1),c=shoulderLine.at(-1);
    vertices.push(...a,...b,...c,...mirror(c),...mirror(b),...mirror(a));
  }
  for(let i=1;i<count;i++){
    pair(under[i-1],under[i],base[i],base[i-1]);
  }
}

// NB 的机盖在两道翼子板之间形成浅谷。中央隆起从前轴后 285 mm
// 开始，在前轴前 275 mm 收平。前后端分别落在两侧低点所在的平面上。
export function buildRoadsterHood(vertices,shape,sections){
  const [cowl,arch,tip]=sections.slice(-4,-1).map(([p])=>p);
  const low=roadsterHoodEdge(shape,arch),end=roadsterHoodEdge(shape,tip);
  const mirror=([x,y,z])=>[-x,y,z];
  const pair=(a,b,c)=>vertices.push(...a,...b,...c,...mirror(c),...mirror(b),...mirror(a));
  const band=(a,b)=>carQuad(vertices,a,mirror(a),mirror(b),b);
  const foot=(edge,z)=>[.155,lerp(low[1],edge[1],(z-low[2])/(edge[2]-low[2])),z];
  const back=foot(cowl,.85),front=foot(end,1.41);
  const crown=[.045,low[1]+.022,arch[2]];
  band(cowl,back);
  pair(cowl,back,low);
  band(back,crown);
  pair(back,crown,low);
  band(crown,front);
  pair(crown,front,low);
  band(front,end);
  pair(low,front,end);
  pair(cowl,low,arch);
  pair(arch,low,end);
  pair(arch,end,tip);
}

export function buildCarEnd(vertices,shape,shoulder,lower,belt,front,wing){
  const profile=front?shape.noseProfile:shape.rearProfile;
  const {rows,curve:[flat,step],corner,bend,lipWidth,outline,lean=0,bumper,deckRoll,returnX}=profile;
  const mirror=([x,y,z])=>[-x,y,z];
  const pair=(a,b,c)=>{
    if(front)[a,c]=[c,a];
    vertices.push(...a,...b,...c,...mirror(c),...mirror(b),...mirror(a));
  };
  const cap=(a,b)=>front?carQuad(vertices,mirror(b),b,a,mirror(a)):carQuad(vertices,mirror(a),a,b,mirror(b));
  const point=(x,y)=>carEndPoint(shape,front,x,y);
  const centre=rows.map(([y])=>point(flat,y));
  const middle=rows.map(([y])=>point(bend-lean*(y-rows[1][0]),y));
  // 灯角伸到轮拱上方时，沿翼子板侧面一直铺到灯座。
  const [x0,y0,z0]=wing??belt;
  const [axle,archWidth,height,,drop]=shape.body.at(front?-3:2);
  const beltPitch=wing?(y0-belt[1])/(z0-belt[2]):(belt[1]-height+drop)/(belt[2]-axle);
  // 后翼子板按最后两站的收窄率延伸，灯角与后杠各自截到同一侧面。
  const widthSlope=wing?(x0-belt[0])/(z0-belt[2]):(x0-archWidth)/(z0-axle);
  const taperZ=front&&!wing?0:widthSlope-shape.sideTaper*beltPitch;
  const sweep=(front?-1:1)*(corner-step)/(x0-bend);
  // 灯座与后杠各自绕到翼子板，交点必须落在同一块侧板上。
  function cornerAt([u,y,z],turn){
    const x=carBodySideWidth(x0,y0,y,shape.sideTaper);
    const dz=(z+turn*(x-u)-z0)/(1-turn*taperZ);
    return [x+taperZ*dz,y,z0+dz];
  }
  const flank=middle.map(p=>cornerAt(p,sweep));
  const wrap=returnX&&rows.map(([y])=>point(returnX,y));
  let lowerSweep=sweep;
  if(wrap){
    // 将杠面上缘收至灯座底角，拐角以下共用一个横坡。
    const [x,y,z]=flank[1],[,,lip,base]=wrap;
    const rise=(base[2]-lip[2])/(base[1]-lip[1]);
    lowerSweep=(z-lip[2]-(y-lip[1])*rise)/(x-returnX);
    flank[2]=flank[1];
    for(let i=3;i<rows.length;i++)flank[i]=cornerAt(wrap[i],lowerSweep);
  }
  // 沿纵向延长腰线、肩面和底板到车端折板。dx、dy 是每米纵深的横向和高度变化。
  function meet([x,y,z],dx,dy,i,j,turn,column=middle){
    const [u,h,d]=column[i],[v,k,e]=column[j];
    const slope=(e-d-turn*(v-u))/(k-h);
    const dz=(d-z+turn*(x-u)+slope*(y-h))/(1-turn*dx-slope*dy);
    return [x+dx*dz,y+dy*dz,z+dz];
  }
  const waist=meet(belt,taperZ+shape.sideTaper*beltPitch,beltPitch,0,1,sweep);
  const shoulderSlope=(shoulder[0]-belt[0])/(shoulder[1]-belt[1]);
  // NB 的机盖中央较低。横坡从中央折线开始，随纵坡一直延伸到灯眉。
  const cross=front?(shape.hoodRise??0):0;
  const end=rows.length-1;
  const limits=[[0,1,shoulder,sweep]];
  if(!bumper)limits.push([end,end-1,lower,lowerSweep]);
  for(const [i,j,edge,turn] of limits){
    const rise=i===0?cross:0;
    const [,y,z]=centre[i];
    const pitch=(edge[1]-y-rise*(edge[0]-flat))/(edge[2]-z);
    const taper=i===0?shoulderSlope:shape.sideTaper;
    const dx=(taperZ+(shape.sideTaper-taper)*beltPitch+taper*pitch)/(1-rise*taper);
    const atReturn=wrap&&i===end;
    flank[i]=meet(edge,dx,pitch+rise*dx,i,j,turn,atReturn?wrap:middle);
    if(atReturn)wrap[i]=meet([returnX,y,z],0,pitch,i,j,sweep);
    const tilt=i===0?lean:0;
    middle[i]=meet([bend-tilt*(y-rows[1][0]),y+rise*(bend-flat),z],-tilt*pitch,pitch,i,j,sweep);
  }
  if(lipWidth)flank[end]=point(lipWidth,rows[end][0]);
  const inner=cross?roadsterHoodEdge(shape,shoulder):shoulder;
  // Intersect each shoulder crease with the actual lamp plane. The
  // boundaries advance at different rates around the corner.
  const rim=[flank[0]],rail=[shoulder];
  if(shape.roadsterFlank){
    const slope=(a,b,k)=>(b[k]-a[k])/(b[2]-a[2]);
    for(const [u,v] of shoulderOffsets(shape.roadsterFlank,front?1:0)){
      const start=[lerp(shoulder[0],belt[0],u),lerp(shoulder[1],belt[1],v),belt[2]];
      const rate=(k,t)=>lerp(slope(shoulder,flank[0],k),slope(belt,waist,k),t);
      rail.push(start);
      rim.push(meet(start,rate(0,u),rate(1,v),0,1,sweep));
    }
  }
  rail.push(belt);
  rim.push(waist);
  const arc=deckRoll?rollRoadsterDeck(deckRoll,{centre,middle,rail,rim,flank},cap,pair)
    :[[centre[0],middle[0],...rim]];
  const lid=arc[0],seat=arc.at(-1);
  cap(inner,lid[0]);
  if(cross)pair(lid[0],inner,shoulder);
  const start=lid.length-rail.length;
  for(let i=0;i<start;i++)pair(lid[i],shoulder,lid[i+1]);
  for(let i=1;i<rail.length;i++){
    pair(rail[i-1],rail[i],lid[i+start]);
    pair(rail[i-1],lid[i+start],lid[i+start-1]);
  }
  cap(seat[0],centre[1]);
  carLampSurround(vertices,carEndLamps(shape,front),outline.findIndex(([x])=>x===bend),
    [middle[1],centre[1],seat[0],seat[1]],
    [...seat.slice(1),flank[1],middle[1]],front);
  if(bumper){
    // 灯下平台保持水平。前杠最外一片与翼子板相交，交线连续到前唇。
    const [w,d]=bumper.at(-2),[x,depth]=bumper.at(-1);
    const rake=(depth-d)/(x-w);
    const row=y=>{
      const points=bumper.map(([u])=>carBumperPoint(shape,u,y));
      const tip=points.at(-1);
      const dx=(carBodySideWidth(x0,y0,y,shape.sideTaper)+taperZ*(tip[2]-z0)-x)/(1+taperZ*rake);
      tip[0]+=dx;
      tip[2]-=dx*rake;
      return points;
    };
    const rim=row(rows[1][0]),base=row(lower[1]);
    const ledge=[centre[1],middle[1],flank[1],...rim.slice().reverse()];
    cap(centre[1],rim[0]);
    for(const [a,b,c] of T.ShapeUtils.triangulateShape(ledge.map(([x,,z])=>new T.Vector2(x,z)),[])){
      pair(ledge[a],ledge[b],ledge[c]);
    }
    cap(rim[0],base[0]);
    cap(base[0],lower);
    for(let i=1;i<rim.length;i++){
      pair(rim[i-1],rim[i],base[i]);
      pair(rim[i-1],base[i],base[i-1]);
      pair(base[i-1],base[i],lower);
    }
    return [belt,waist,flank[1],rim.at(-1),base.at(-1),lower];
  }
  const band=(a,b,i)=>{
    pair(a[i],b[i],b[i+1]);
    pair(a[i],b[i+1],a[i+1]);
  };
  const outer=wrap?[[middle,wrap],[wrap,flank]]:[[middle,flank]];
  for(let i=1;i<end;i++){
    cap(centre[i],centre[i+1]);
    // 右侧最后一格交给尾管开口，左侧由同一函数补齐。
    if(!profile.exhaust||i!==end-1)band(centre,middle,i);
    if(wrap&&i===1){
      pair(middle[i],flank[i],wrap[i+1]);
      pair(middle[i],wrap[i+1],middle[i+1]);
    }else for(const [a,b] of outer)band(a,b,i);
  }
  // NB 的前唇在两侧向内收，外角由一片斜面过渡到轮拱前脚。
  if(lipWidth)pair(flank[end-1],lower,flank[end]);
  const side=[belt,...arc.map(row=>row.at(-1)),...new Set(flank.slice(1,lipWidth?end:rows.length)),lower];
  const yz=side.map(([,y,z])=>new T.Vector2(z,y));
  for(const [a,b,c] of T.ShapeUtils.triangulateShape(yz,[])){
    if(front)pair(side[a],side[b],side[c]);
    else pair(side[c],side[b],side[a]);
  }
  if(!profile.exhaust)cap(centre[end],lower);
  for(const [a,b] of outer)pair(a[end],b[end],lower);
  if(profile.exhaust)return roadsterExhaust(vertices,profile,centre,middle,lower);
  pair(centre[end],middle[end],lower);
}
export function buildCarTail(vertices,shape,shoulder,lower,flankEdge,rearBelt){
  const {curve,rows,deck,followShoulder,corner,recess,plan,fold,recessRow=2}=shape.rearProfile;
  const widths=[shape.body[0][1],shape.rearProfile.returnWidth??shoulder[0]];
  if(fold)widths.splice(1,0,fold[0]);
  if(curve)widths.unshift(curve[0]);
  const mirror=([x,y,z])=>[-x,y,z];
  const cap=(a,b)=>carQuad(vertices,mirror(a),a,b,mirror(b));
  const pair=(a,b,c)=>vertices.push(...a,...b,...c,...mirror(c),...mirror(b),...mirror(a));
  // 厢盖顶边向两侧落下，纵向位置仍取这一整行的后围折线。
  const heights=deck&&!plan?[rows[0][0],deck.bendHeight,deck.wingHeight??shoulder[1]]:null;
  // 抬肩处上、下两块侧板向后延长到尾灯转角，沿腰线分面。
  const sideSlope=target=>(target[0]-flankEdge[0])/(target[1]-flankEdge[1]);
  const [,[z0,w0,h0,,drop],[z1,w1,h1,,nextDrop]]=shape.body;
  const taper=plan?(w1-w0-(h1-nextDrop-h0+drop)*shape.sideTaper)/(z1-z0):0;
  const rings=rows.map(([y],i)=>{
    if(plan){
      const {flat,bend,corner,sweep}=i<3?plan.lamp:plan.bumper;
      if(i===0||i===3)return [carTailPoint(shape,flat,y)];
      const points=[flat,bend,corner].map(x=>carTailPoint(shape,x,y));
      // 轮拱后沿的侧板和灯座或后杠外角相交，两块板一直延伸到这里。
      const [x,,z]=points[2];
      const side=carBodySideWidth(w0,h0-drop,y,shape.sideTaper)+taper*(z-z0);
      const dx=(side-x)/(1-sweep*taper);
      points.push([x+dx,y,z+sweep*dx]);
      return points;
    }
    return widths.map((x,j)=>{
      const height=i===0&&heights?heights[j]:y;
      if(followShoulder&&j===widths.length-1){
        x=flankEdge[0]+(height-flankEdge[1])*sideSlope(height>flankEdge[1]?shoulder:lower);
      }
      return carTailPoint(shape,x,height,0,y);
    });
  });
  if(plan){
    // 从灯座底角到后杠下折边确定外板的竖向斜率，再求它和中间一面在杠顶的交点。
    // 外侧上下两行共用灯座底角，让台阶在接入侧板时收成一点。
    const {lipBend,first,second,bumper:{sweep}}=plan;
    const [,,seat,lip,base]=rings;
    const [x,y,z]=seat[3],[bx,by,bz]=base[2];
    const [flat,h,depth]=lip[0];
    const rise=(z-bz-sweep*(x-bx))/(y-by);
    const back=depth+first*(lipBend-flat);
    const dx=(back-z-sweep*(lipBend-x)-rise*(h-y))/(sweep-second);
    lip[1]=[lipBend,h,back];
    lip[2]=[lipBend+dx,h,back+second*dx];
    lip[3]=seat[3];
  }

  // 上盖和底板分别保持共面，避免转角处出现台阶。
  const join=(row,target,adjacent)=>{
    const [p]=row;
    const pitch=(target[1]-p[1])/(target[2]-p[2]);
    for(let i=1;i<row.length;i++){
      const q=row[i];
      if(followShoulder||plan){
        // 沿后围与侧板的交线移动到盖板或底板上，三个平面都保持平整。
        const rise=(p[2]-adjacent[2])/(p[1]-adjacent[1]);
        const bumperSlope=plan?plan.bumper.sweep:
          (corner-(curve?.[1]??0))/(flankEdge[0]-shape.body[0][1]);
        const dxdy=i===row.length-1?(sideSlope(target)+taper*rise)/(1-taper*bumperSlope):0;
        const dzdy=rise+bumperSlope*dxdy;
        const dy=pitch*(q[2]-p[2])/(1-pitch*dzdy);
        q[0]+=dxdy*dy;
        q[1]+=dy;
        q[2]+=dzdy*dy;
        continue;
      }
      const y=lerp(p[1],target[1],(q[2]-p[2])/(target[2]-p[2]));
      q[0]+=(y-q[1])*shape.sideTaper;
      q[1]=y;
    }
  };
  const top=rings[0],base=rings.at(-1);
  if(plan){
    // 灯眉以上向内收肩。后侧板和外转角沿同一斜率向上，厢盖最外一排沿纵坡接入。
    const [center,mid,corner]=deck.glassEdge;
    const [,,z,,x,y]=shape.cabin[0],pillar=[x,y,z];
    const [lip]=top;
    const [inner,bend,knee,waist]=rings[1];
    const rise=(lip[2]-inner[2])/(lip[1]-inner[1]);
    const pitch=(shoulder[1]-lip[1])/(shoulder[2]-lip[2]);
    const roll=sideSlope(shoulder);
    const {first,second}=plan;
    const dx=(rise+roll*second)/(second-first);
    const dz=rise+dx*first;
    const edge=([w,h,d],sx,sz)=>{
      const dy=(lip[1]+pitch*(d-lip[2])-h)/(1-pitch*sz);
      return [w+sx*dy,h+dy,d+sz*dy];
    };
    const turn=edge(bend,dx,dz),outer=edge(knee,roll,0),wing=edge(waist,roll,0);
    top.push(turn,outer,wing);
    pair(center,mid,lip);
    vertices.push(...center,...lip,...mirror(lip));
    pair(mid,corner,turn);
    pair(mid,turn,lip);
    pair(corner,pillar,turn);
    pair(pillar,shoulder,wing);
    pair(pillar,wing,outer);
    pair(pillar,outer,turn);
  }else if(deck){
    // 后窗和厢盖共用弧形下沿。两侧的 C 柱向灯角收下，中央盖板略高。
    const [center,mid,corner]=deck.glassEdge;
    const [,,z,,x,y]=shape.cabin[0],pillar=[x,y,z];
    const [lip,bend,wing]=top;
    // 让厢盖正面沿灯眉的横向斜率收口，避免同一平板出现对角反光。
    const [inner,outer]=rings[1];
    const rise=(lip[2]-inner[2])/(lip[1]-inner[1]);
    const sweep=(outer[2]-inner[2])/(outer[0]-inner[0]);
    bend[2]=lip[2]+(bend[1]-lip[1])*rise+(bend[0]-lip[0])*sweep;
    const ridge=deck.ridge,root=[lip[0],ridge[1],deck.lipBase];
    pair(center,mid,root);
    pair(center,root,[0,root[1],root[2]]);
    cap(root,lip);
    pair(mid,corner,ridge);
    pair(mid,ridge,root);
    pair(root,ridge,lip);
    pair(ridge,bend,lip);
    pair(corner,pillar,ridge);
    pair(pillar,shoulder,wing);
    pair(pillar,wing,ridge);
    pair(ridge,wing,bend);
  }else join(top,shoulder,rings[1][0]);
  join(base,lower,rings.at(-2)[0]);
  if(!deck)cap(shoulder,top[0]);
  cap(base[0],lower);
  for(let i=1;i<base.length;i++){
    if(!deck)pair(top[i-1],shoulder,top[i]);
    pair(base[i-1],base[i],lower);
  }
  for(let i=1;i<rings.length;i++){
    const prev=rings[i-1],next=rings[i];
    if(recess&&i===recessRow){
      // 灯间的牌照窝向内冲压，四周的折边和灯面共用后围横截面。
      const [a]=prev,[b]=next;
      const seat=(x,y)=>[x,y,shape.body[0][0]+carProfileAtHeight(rows,y)+recess];
      const top=seat(a[0]-.047,a[1]-.023),base=seat(b[0]-.047,b[1]+.014);
      cap(a,top);
      cap(top,base);
      cap(base,b);
      pair(a,b,base);
      pair(a,base,top);
    }else cap(prev[0],next[0]);
    for(let j=1;j<prev.length;j++){
      const a=prev[j-1],b=prev[j],c=next[j-1],d=next[j];
      if(b!==d)pair(a,b,d);
      pair(a,d,c);
    }
  }
  // 侧面沿后杠折线封口，内凹处不能直接用三角扇。
  const close=flank=>{
    const side=flank.map(([,y,z])=>new T.Vector2(z,y));
    for(const [a,b,c] of T.ShapeUtils.triangulateShape(side,[]))pair(flank[c],flank[b],flank[a]);
  };
  const flank=rings.map(r=>r.at(-1)).filter((p,i,all)=>p!==all[i-1]);
  // 分开封住折肩上下两面，防止跨过腰线的长三角形把翼子板折进去。
  const split=flankEdge===shoulder?-1:flank.findIndex(p=>p[1]<=flankEdge[1]+1e-6);
  // 只有腰线落到第四折时才需要把它接到独立的侧面折点。齐平的灯眉与后杠分别封面。
  if(split===3&&rearBelt){
    const [wing,upper,lowerEdge,bumper]=flank;
    pair(shoulder,rearBelt,wing);
    pair(wing,rearBelt,upper);
    pair(upper,rearBelt,lowerEdge);
    pair(lowerEdge,rearBelt,flankEdge);
    pair(lowerEdge,flankEdge,bumper);
    // Swift 的后杠转角直接连到轮拱后脚，避免两者之间出现一条内凹的竖折线。
    if(fold)return flank.slice(split).reverse();
    close([flankEdge,...flank.slice(split),lower]);
  }else if(split>0){
    close([shoulder,...flank.slice(0,split+1),flankEdge]);
    // Swift 的后杠转角直接连到轮拱后脚，避免两者之间出现一条内凹的竖折线。
    if(fold)return flank.slice(split).reverse();
    close([flankEdge,...flank.slice(split),lower]);
  }else close([shoulder,...flank,lower]);
}
// 每一端从保险杠下缘向上铺面，中央、折角、翼子板共用高度截面。
// 左右对称，纵向坐标按轴距中点计。灯组和进气口也沿这组截面绘制。
export function utilityEnd(shape,front,x,y,offset=0){
  const {rows,corner}=front?shape.nose:(shape.tailgate??shape.tail);
  const dir=front?1:-1;
  const [flat,bevel,depth,wrap]=corner;
  const width=shape.flank;
  const u=Math.abs(x);
  const inset=u<flat?0:u<bevel?depth*(u-flat)/(bevel-flat):
    lerp(depth,wrap,(u-bevel)/(width-bevel));
  return [x,y,carProfileAtHeight(rows,y)+dir*(offset-inset)];
}
export function buildUtilityShell(parent,shape,spec,paint,trim,roof,glass){
  const {flank,sideGlass,roofline}=shape;
  const panels=[],liners=[],cap=[],panes=[];
  const mirror=([x,y,z])=>[-x,y,z];
  const pair=(out,a,b,c,d)=>{
    carQuad(out,a,b,c,d);
    carQuad(out,mirror(a),mirror(d),mirror(c),mirror(b));
  };
  // 单侧轮廓按 z、y 三角化。侧窗挖空后嵌入同一圈边界。
  const side=(out,border,hole=[])=>{
    const points=border.concat(hole);
    const yz=path=>path.map(([,y,z])=>new T.Vector2(z,y));
    for(const [a,b,c] of T.ShapeUtils.triangulateShape(yz(border),hole.length?[yz(hole)]:[])){
      out.push(...points[c],...points[b],...points[a],...mirror(points[a]),...mirror(points[b]),...mirror(points[c]));
    }
  };
  const pillarFaces=[];
  const strip=(a,b,front)=>{
    if(!front)[a,b]=[b,a];
    carQuad(panels,mirror(a[0]),a[0],b[0],mirror(b[0]));
    for(let i=1;i<a.length;i++){
      if(front&&shape.nose.outerCrease&&i===2&&a[0][1]>=shape.nose.rows[2][0])
        pillarFaces.push([panels,panels.length/3]);
      pair(panels,a[i-1],a[i],b[i],b[i-1]);
    }
  };
  function end(front){
    const {rows,corner}=front?shape.nose:shape.tailgate;
    const rings=rows.slice().reverse().map(([y])=>[corner[0],corner[1],flank].map(x=>utilityEnd(shape,front,x,y)));
    // H200 前围外角与侧窗台共用顶点，省去柱脚下的尖角。
    if(front&&shape.nose.outerCrease){
      const foot=ledge(frontFoot),lamp=rings.at(-3)[2];
      rings.at(-1)[2]=foot;
      rings.at(-2)[2]=foot.map((v,i)=>(v+lamp[i])*0.5);
    }
    for(let j=1;j<rings.length;j++)strip(rings[j-1],rings[j],front);
    return rings;
  }
  // 车顶截面 [侧边 z，中央高度，中心前伸量，内沿半宽，外缘落差]。
  // 弧面风挡在两侧向后扫，窄边与 A 柱共用同一排顶点。
  const [beltY,beltW]=shape.cabin[0],[topY,topW]=shape.cabin[1];
  const cabPoint=([z,y])=>[lerp(beltW,topW,(y-beltY)/(topY-beltY)),y,z];
  const roofRings=roofline.map(([z,y,bow,w,drop=0])=>[[w,y,z+bow],cabPoint([z,y-drop])]);
  const roofSide=roofRings.map(r=>r[1]),windows=sideGlass.map(cabPoint);
  const frontFoot=roofSide[0],rearFoot=roofSide.at(-1);
  const ledge=p=>[flank,p[1]-.047,p[2]];
  const front=end(true),rear=end(false);
  side(cap,roofSide,windows);
  side(panes,windows);
  const cut=shape.windscreenChamfer;
  const baseIndex=shape.glassRoof[0];
  // 下沿端点内收，原 A 柱内沿上取一点形成倒角。
  const corner=cut&&roofRings[baseIndex][0].slice();
  if(cut)roofRings[baseIndex][0][0]-=cut;
  for(let j=1;j<roofRings.length;j++){
    const [a,b]=roofRings[j-1],[c,d]=roofRings[j];
    const out=shape.glassRoof.includes(j-1)?panes:cap;
    if(cut&&j-1===baseIndex){
      const t=cut/Math.hypot(...c.map((v,i)=>v-corner[i]));
      const rise=corner.map((v,i)=>lerp(v,c[i],t));
      carQuad(out,mirror(a),a,c,mirror(c));
      out.push(...a,...rise,...c,...mirror(c),...mirror(rise),...mirror(a));
      pair(cap,a,b,d,rise);
      cap.push(...rise,...d,...c,...mirror(c),...mirror(d),...mirror(rise));
      continue;
    }
    carQuad(out,mirror(a),a,c,mirror(c));
    if(shape.nose.outerCrease&&j<=baseIndex+1)pillarFaces.push([cap,cap.length/3]);
    pair(cap,a,b,d,c);
  }
  // 把车窗下方的围板接到发动机盖或尾门。两端在窗根处只保留一道折角。
  function shoulder(ring,line,front){
    const [a,b,c]=ring,[d,e]=line;
    const [p,s]=front?[a,d]:[d,a];
    carQuad(panels,mirror(p),p,s,mirror(s));
    if(front&&shape.shortBonnet){
      // H300 的机盖外缘在灯眉上方转向 A 柱，避免从中线斜切到翼子板。
      const {mid,edge}=shape.shortBonnet;
      pair(panels,a,b,mid,d);
      pair(panels,b,c,edge,mid);
      pair(panels,mid,edge,e,d);
    }else if(front){
      // H200 的折线从灯眉外端接到前挡下角，避免横穿整块围板。
      if(shape.nose.outerCrease){
        panels.push(...a,...b,...d,...mirror(d),...mirror(b),...mirror(a));
        pillarFaces.push([panels,panels.length/3]);
        pair(panels,b,c,e,d);
        return;
      }
      pair(panels,a,b,e,d);
      panels.push(...b,...c,...e,...mirror(e),...mirror(c),...mirror(b));
    }else{
      pair(panels,d,e,b,a);
      panels.push(...e,...c,...b,...mirror(b),...mirror(c),...mirror(e));
    }
  }
  shoulder(front.at(-1),roofRings[0],true);
  const aft=roofRings.at(-1);
  const back=rear.at(-1);
  const shoulderLine=[front.at(-1)[2],ledge(frontFoot),ledge(rearFoot)];
  pair(panels,ledge(rearFoot),rearFoot,frontFoot,ledge(frontFoot));
  const cornerFace=(a,b,c)=>panels.push(...a,...b,...c,...mirror(c),...mirror(b),...mirror(a));
  if(shape.shortBonnet){
    shoulderLine.splice(1,0,shape.shortBonnet.edge);
    cornerFace(ledge(frontFoot),frontFoot,shape.shortBonnet.edge);
  }else if(shape.nose.outerCrease)shoulderLine.shift();
  else cornerFace(ledge(frontFoot),frontFoot,front.at(-1)[2]);
  if(shape.bed){
    const [w,backZ,frontZ,floor]=shape.bed;
    const [a,b,c]=back,y=a[1];
    const lip=[flank,y,frontZ],corner=[w,y,frontZ],end=[w,y,backZ];
    // 车厢后壁与货斗前壁之间的凹槽独立于敞开的斗底。
    const gap=[flank,y-.06,frontZ+.04];
    const pillar=[flank,y,frontZ+.075];
    shoulderLine.push(pillar,gap,lip,c);
    const span=(out,u,v)=>carQuad(out,mirror(u),u,v,mirror(v));
    span(panels,gap,corner);
    cornerFace(gap,lip,corner);
    span(liners,pillar,gap);
    const [d,e]=aft;
    span(panels,d,pillar);
    cornerFace(d,e,pillar);
    cornerFace(pillar,rearFoot,ledge(rearFoot));
    const bottom=([x,,z])=>[x,floor,z];
    span(panels,end,a);
    pair(panels,end,c,b,a);
    pair(panels,corner,lip,c,end);
    // 内壁、前后挡板及斗底均朝向货斗内侧。
    span(liners,bottom(end),end);
    span(liners,corner,bottom(corner));
    span(liners,bottom(corner),bottom(end));
    pair(liners,end,bottom(end),bottom(corner),corner);
  }else{
    shoulder(back,aft,false);
    shoulderLine.push(back[2]);
    cornerFace(back[2],rearFoot,ledge(rearFoot));
  }

  // 轮拱下端随前后杠抬升，轮眉在外侧达到标称车宽。内壁按所有轮组选项的转向范围退让。
  const arches=[],floor=[];
  const width=Math.max(...shape.body.map(a=>a[1]));
  for(const axle of [0,1]){
    const {inside,reach,radius}=wheelWell(spec,axle);
    const [span,high,lip,frontY,backY]=shape.arch[axle];
    const z=(axle?-1:1)*spec.wheelbase/2;
    const dz=Math.max(span,reach+.026),h=Math.max(high-radius,radius+.056);
    const arc=[[1,.3],[.79,.75],[.43,.965],[0,1],[-.43,.965],[-.79,.75],[-1,.3]];
    const edge=(w,s,r)=>[[w,frontY,z+s],...arc.map(([u,v])=>[w,radius+r*v,z+s*u]),[w,backY,z-s]];
    const rim=edge(width,dz,h),outer=edge(flank,dz+lip,h+lip);
    for(let j=1;j<rim.length;j++)pair(panels,rim[j-1],rim[j],outer[j],outer[j-1]);
    arches.push(...outer);
    const inner=([,y,z])=>[inside,y,z];
    const a=inner(rim[0]),b=inner(rim[8]),u=[inside,radius+h,a[2]],v=[inside,radius+h,b[2]];
    pair(liners,rim[0],a,u,rim[1]);
    pair(liners,u,rim[3],rim[2],rim[1]);
    pair(liners,rim[3],u,v,rim[5]);
    const [l,m,r]=rim.slice(3,6);
    liners.push(...l,...r,...m,...mirror(m),...mirror(r),...mirror(l));
    pair(liners,v,rim[7],rim[6],rim[5]);
    pair(liners,rim[7],v,b,rim[8]);
    pair(liners,b,v,u,a);
    floor.push([outer[8],rim[8],b,a,rim[0],outer[0]]);
  }
  side(panels,[...rear.slice(0,-1).map(r=>r[2]),...shoulderLine.reverse(),
    ...front.slice(0,-1).reverse().map(r=>r[2]),...arches]);
  // 按实际拱脚和保险杠的转角封底，前轮满舵时底板也退到内衬以内。
  const [f,r]=floor;
  if(shape.bed){
    const a=r.at(-1),b=f[0];
    const outer=([,y,z])=>[width,y,z],lower=([x,,z])=>[x,.318,z];
    const c=outer(a),e=outer(b),u=lower(c),v=lower(e);
    pair(liners,a,b,e,c);
    pair(liners,c,e,v,u);
    liners.push(...a,...c,...u,...e,...b,...v,...mirror(u),...mirror(c),...mirror(a),...mirror(v),...mirror(b),...mirror(e));
    r.push(u);
    f.unshift(v);
  }
  const edge=[...rear[0],...r,...f,...front[0].slice().reverse()];
  const base=[...edge,...edge.slice().reverse().map(mirror)];
  const plan=base.map(([x,,z])=>new T.Vector2(x,z));
  for(const [a,b,c] of T.ShapeUtils.triangulateShape(plan,[]))liners.push(...base[a],...base[b],...base[c]);
  const shell=carFacets(parent,panels,paint);
  carFacets(parent,liners,trim);
  const cabin=carFacets(parent,cap,roof);
  cabin.userData.hideInHoodView=true;
  if(pillarFaces.length){
    // 从 A 柱沿前围延伸到灯眉。两侧分别共用一组法线，避免跨材质的三角折痕。
    const n=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
    for(const [vertices,start] of pillarFaces){
      for(let i=start*3;i<start*3+18;i+=9){
        a.fromArray(vertices,i);
        b.fromArray(vertices,i+3);
        c.fromArray(vertices,i+6);
        n.add(b.sub(a).cross(c.sub(a)));
      }
    }
    n.normalize();
    for(const [vertices,start] of pillarFaces){
      const {normal}=(vertices===cap?cabin:shell).geometry.attributes;
      for(let i=0;i<12;i++)normal.setXYZ(start+i,i<6?n.x:-n.x,n.y,n.z);
    }
  }
  carFacets(parent,panes,glass).userData.hideInHoodView=true;
}

// NB 车门比轮拱窄。沿拱脚到轮轴上方的直线分面，拱顶和中间折点
export function buildCowlPanel(vertices,shape,rear,front){
  const [center,mid,corner]=carCowl(shape);
  const mirror=([x,y,z])=>[-x,y,z];
  const pair=(a,b,c)=>vertices.push(...a,...b,...c,...mirror(c),...mirror(b),...mirror(a));
  if(!shape.wrapGlass)pair(rear,corner,front);
  pair(corner,mid,front);
  pair(mid,center,front);
  vertices.push(...center,...mirror(front),...front);
}

// F96 的前后灯是车壳开口的一部分。内侧灯座和外侧包角共用折点。
export function x6LampRows(shape,front){
  const {lamp}=front?shape.nose:shape.tail;
  return lamp.map(([x,low,high,tip=x])=>[
    utilityEnd(shape,front,x,low),utilityEnd(shape,front,tip,high)
  ]);
}
export function buildX6Shell(parent,shape,spec,paint,trim){
  const {flank,sill,body}=shape;
  const panels=[],liners=[];
  const mirror=([x,y,z])=>[-x,y,z];
  const pair=(out,a,b,c)=>out.push(...a,...b,...c,...mirror(c),...mirror(b),...mirror(a));
  const quad=(out,a,b,c,d)=>{pair(out,a,b,c);pair(out,a,c,d)};
  const bridge=(out,a,b)=>carQuad(out,mirror(a),a,b,mirror(b));

  function end(front){
    const {corner,rows,lamp}=front?shape.nose:shape.tail;
    const [flat,bend]=corner;
    const rings=rows.slice().reverse().map(([y])=>[flat,bend,flank].map(x=>utilityEnd(shape,front,x,y)));
    if(front){
      rings.at(-1)[0]=utilityEnd(shape,true,flat,body.at(-1)[2]);
      rings.at(-1)[1]=utilityEnd(shape,true,bend,1.007);
    }
    for(let i=1;i<rings.length;i++){
      const a=rings[front?i-1:i],b=rings[front?i:i-1];
      bridge(panels,a[0],b[0]);
      if(i===rings.length-1){
        const [lo,hi]=front?[a,b]:[b,a];
        carLampSurround(panels,x6LampRows(shape,front),lamp.findIndex(p=>p[0]===bend),
          [lo[1],lo[0],hi[0],hi[1]],[hi[1],hi[2],lo[2],lo[1]],front);
      }else{
        for(let j=1;j<3;j++)quad(panels,a[j-1],a[j],b[j],b[j-1]);
      }
    }
    return rings;
  }
  const nose=end(true),tail=end(false);
  const [chin,brow,wing]=nose.at(-1),[lid,corner,hip]=tail.at(-1);
  const [fy,fw,rz,fz,rw,ry]=shape.cabin[0];
  const a=[fw,fy,fz],c=[rw,ry,rz];
  // 前挡下沿与机盖共边，机盖中央脊线向前收。C 柱脚从后肩折入尾门。
  const [ridgeZ,ridgeW,ridgeY]=body.at(-3),ridge=[ridgeW,ridgeY,ridgeZ];
  buildCowlPanel(panels,shape,a,ridge);
  bridge(panels,chin,ridge);
  pair(panels,chin,brow,ridge);
  pair(panels,brow,wing,ridge);
  pair(panels,wing,a,ridge);
  quad(panels,a,wing,hip,c);

  const half=rw-shape.roofBevel[0],bow=shape.screenPlan[3];
  const foot=[half,ry,rz],mid=[half*.62,ry,rz-bow*.73],center=[0,ry,rz-bow];
  const peak=[lid[0],ry,-2.48],lipWidth=.662;
  const lip=[lipWidth,ry,peak[2]+(lipWidth-lid[0])*(corner[2]-lid[2])/(corner[0]-lid[0])];
  panels.push(...center,...peak,...mirror(peak));
  pair(panels,center,mid,peak);
  pair(panels,mid,lip,peak);
  pair(panels,mid,foot,lip);
  pair(panels,foot,c,lip);
  pair(panels,c,hip,lip);
  pair(panels,hip,corner,lip);
  quad(panels,corner,lid,peak,lip);
  bridge(panels,peak,lid);

  // 轮眉内外圈按同一比例放大，每段都是平面。内衬避开全舵角和改装轮胎的扫掠范围。
  const arches=[],floor=[];
  for(const axle of [0,1]){
    const {radius,inside,reach}=wheelWell(spec,axle);
    const z=spec.wheelbase*(axle?-.5:.5),width=body[axle?1:2][1];
    const span=Math.max(reach+.032,.437),rise=radius+.068;
    const rim=[[1,.33],[.77,.77],[.33,1],[-.33,1],[-.77,.77],[-1,.33]]
      .map(([u,v])=>[width,radius+v*rise,z+u*span]);
    const outer=rim.map(([,y,t])=>[flank,radius+1.135*(y-radius),z+1.135*(t-z)]);
    rim.unshift([flank,sill,z+span]);
    rim.push([flank,sill,z-span]);
    pair(panels,rim[0],rim[1],outer[0]);
    for(let i=1;i<outer.length;i++)quad(panels,rim[i],rim[i+1],outer[i],outer[i-1]);
    pair(panels,rim[6],rim[7],outer[5]);
    arches.push(rim[0],...outer,rim[7]);
    const inner=([,y,z])=>[inside,y,z];
    const f=inner(rim[0]),r=inner(rim.at(-1));
    const u=[inside,radius+rise,f[2]],v=[inside,radius+rise,r[2]];
    quad(liners,rim[0],f,u,rim[1]);
    quad(liners,u,rim[3],rim[2],rim[1]);
    quad(liners,rim[3],u,v,rim[4]);
    quad(liners,v,rim[6],rim[5],rim[4]);
    quad(liners,rim[6],v,r,rim[7]);
    quad(liners,r,v,u,f);
    floor.unshift(rim[7],r,f,rim[0]);
  }
  // 门板下折后收回到门槛，前后拱脚各自回接轮眉。
  const [frontFoot,rearFoot]=arches.slice(7,9);
  const frontKnee=[flank,.443,.806],rearKnee=[flank,.565,-.768];
  const toe=([x,y,z])=>[x-.16*(y-sill),sill,z];
  const frontToe=toe(frontKnee),rearToe=toe(rearKnee);
  quad(panels,frontKnee,frontToe,rearToe,rearKnee);
  pair(panels,frontFoot,frontToe,frontKnee);
  pair(panels,rearKnee,rearToe,rearFoot);
  arches.splice(8,0,frontKnee,rearKnee);
  const edge=[...tail.map(row=>row[2]),...nose.slice().reverse().map(row=>row[2]),...arches];
  const yz=edge.map(([,y,z])=>new T.Vector2(z,y));
  for(const [i,j,k] of T.ShapeUtils.triangulateShape(yz,[]))pair(panels,edge[k],edge[j],edge[i]);
  floor.splice(4,0,rearToe,frontToe);
  const right=[...tail[0],...floor,...nose[0].slice().reverse()];
  const base=right.concat(right.slice().reverse().map(mirror));
  const plan=base.map(([x,,z])=>new T.Vector2(x,z));
  for(const [i,j,k] of T.ShapeUtils.triangulateShape(plan,[]))liners.push(...base[i],...base[j],...base[k]);
  cutExhaustPanel(shape,'paint',panels);
  if(shape.exhaustMesh)carMeshPart(shape.exhaustMesh,'trim',liners);
  carFacets(parent,panels,paint);
  carFacets(parent,liners,trim);
}

// The texture only covers trim. Each run ends at an exclusive x or y,
// so repeated rows of a flat material take one entry in the mesh export.
function applyTrimChart(panel,{size:[width,height],plain,colors,rows,faces}){
  const stride=4*width,rgba=new Uint8Array(stride*height);
  let y=0;
  for(const [end,...runs] of rows){
    let offset=stride*y;
    // A lone row index reuses a previously drawn scanline.
    if(runs.length===1)rgba.copyWithin(offset,stride*runs[0],stride*(runs[0]+1));
    else for(let j=0;j<runs.length;j+=2){
      const rgb=colors[runs[j+1]],limit=4*(width*y+runs[j]);
      while(offset<limit){
        rgba[offset++]=rgb>>16;
        rgba[offset++]=rgb>>8;
        rgba[offset++]=rgb;
        rgba[offset++]=rgb==null?0:255;
      }
    }
    for(let i=y+1;i<end;i++)rgba.copyWithin(i*stride,y*stride,(y+1)*stride);
    y=end;
  }
  const map=new T.DataTexture(rgba,width,height);
  map.colorSpace=T.SRGBColorSpace;
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  const uv=new T.BufferAttribute(new Float32Array(panel.geometry.attributes.position.count*2),2);
  for(let i=0;i<uv.count;i++)uv.setXY(i,plain[0]/width,plain[1]/height);
  for(const [i,...p] of faces){
    for(let v=0;v<3;v++)uv.setXY(i*3+v,p[v*2]/width,p[v*2+1]/height);
  }
  panel.geometry.setAttribute('uv',uv);
  panel.material=panel.material.clone();
  panel.material.color.setHex(0xffffff);
  panel.material.map=map;
  // Unprinted areas of a cut-out decal reveal the selected body colour.
  if(colors.includes(null))panel.material.alphaTest=.45;
}

export function buildSimpleCarShell(parent,shape,spec,paint,trim,frame){
  if(shape.mesh){
    const shell=carFacets(parent,carMeshPart(shape.mesh,'paint'),paint);
    // Blender 导出的局部逐角法线。只在指定的轮眉面内插值，保留相邻钣金的折线。
    const corners=shape.paintNormals;
    if(corners){
      const normal=shell.geometry.attributes.normal;
      for(let i=0;i<corners.length;i+=4)normal.setXYZ(corners[i],corners[i+1],corners[i+2],corners[i+3]);
    }
    const part=carMeshPart(shape.mesh,'trim'),chart=shape.trimChart;
    if(chart?.decal){
      // 可摘除的贴花拉花（A3 电影涂装）：贴图三角按图表 faces 拆成独立组打 userData.stripe，
      // 车库拉花开关整体显隐，摘除后露出底下车漆；其余钣金件留在素组 trim 材质上
      // （图表素点与 trim 同色，拆分前后无视觉差）。C6 的细节图不拆，整面板照旧贴图。
      const faces=new Set(chart.faces.map(f=>f[0])),plain=[],mapped=new Map();
      for(let i=0;i<part.length;i+=9){
        const tri=part.slice(i,i+9);
        if(faces.has(i/9))mapped.set(i/9,tri);
        else plain.push(...tri);
      }
      const decal=[];
      for(const f of chart.faces)decal.push(...mapped.get(f[0])); // 与 faces 同序：重排 UV 面序号
      // 贴花组先入 shell：车流烘焙的 trim 批次从贴图面板起头（uv 拷贝以 start=0 对齐）
      const panel=carFacets(parent,decal,trim);
      applyTrimChart(panel,{...chart,faces:chart.faces.map((f,i)=>[i,...f.slice(1)])});
      panel.userData.stripe=true;
      carFacets(parent,plain,trim);
    }else{
      const detail=carFacets(parent,part,trim);
      if(shape.ndSlots)detail.name='Roadster floor';
      if(chart)applyTrimChart(detail,chart);
    }
    return;
  }
  const {body,sill,sideTaper,bumperInset=0,frontSill=sill,frontInset=bumperInset}=shape;
  const vertices=frame?.panels??[];
  const sections=body.map(([z,width,y,inset=0],i)=>{
    // 短尾两厢车的肩线在后窗下角收尾，轮拱下方仍接到后杠。
    if(i===1)z=shape.rearProfile?.shoulderZ??z;
    const top=width-inset;
    return [[top,y,z],[-top,y,z]];
  });

  // 车身上沿用大平面构成，轮拱只切在侧板上。
  // Swift 和 NB 机盖独立建面。带前杠俯视折线的车型从轮拱顶开始接入车鼻。
  const insetNose=shape.noseProfile?.bumper;
  // NA 机盖从风挡脚开始，前轴之前可以有额外的翼子板截面。
  const noseSections=shape.headlightRows||shape.hoodRise||shape.bonnetMesh?3:insetNose?2:shape.noseEdge||shape.noseProfile?1:0;
  const deckEnd=shape.bonnetMesh&&shape.cockpit?
    body.findIndex(([z])=>z>shape.cockpit[1]):sections.length-noseSections;
  const axleZ=spec.wheelbase/2;
  const rearArch=shape.roadsterFlank?body.findIndex(([z])=>Math.abs(z+axleZ)<1e-6):-1;
  if(shape.hoodRise)buildRoadsterHood(vertices,shape,sections);
  if(rearArch>0)buildRoadsterDeck(vertices,shape.roadsterFlank,sections,rearArch);
  for(let i=1;i<deckEnd;i++){
    const [rightRear,leftRear]=sections[i-1], [rightFront,leftFront]=sections[i];
    if(shape.rearProfile&&i===1)continue;
    if(i===rearArch||i===rearArch+1)continue;
    if(insetNose&&i===sections.length-3){
      buildCowlPanel(vertices,shape,rightRear,rightFront);
    }else if(shape.cockpit&&rightRear[2]>=shape.cockpit[0]&&rightFront[2]<=shape.cockpit[1]){
      // 敞篷车门肩沿每个截面收至内沿，不能在中间截面铺满整个座舱。
      const rim=([x,y,z])=>[Math.sign(x)*shape.cockpit[2],y,z];
      carQuad(vertices,rightRear,rim(rightRear),rim(rightFront),rightFront);
      carQuad(vertices,rim(leftRear),leftRear,leftFront,rim(leftFront));
    }else{
      carQuad(vertices,rightRear,leftRear,leftFront,rightFront);
    }
  }
  const rear=sections[0],front=sections.at(-1);
  const midRear=sections[1],midFront=sections.at(-2);
  const bottom=([width,y,z],inset=0,height=sill)=>[carBodySideWidth(width,y,height,sideTaper),height,z+inset];
  const rearLow=bottom(rear[0],bumperInset);
  const frontLow=bottom(front[0],-frontInset,frontSill);
  const mirror=([x,y,z])=>[-x,y,z];
  const quadPair=(a,b,c,d)=>{
    carQuad(vertices,a,b,c,d);
    carQuad(vertices,mirror(d),mirror(c),mirror(b),mirror(a));
  };
  // 截面的可选末两项给出上沿内收和腰线落差。
  const shoulders=sections.slice(1,-1).map(([top],i)=>{
    const [z,width,y,,drop]=body[i+1];
    return drop?[width,y-drop,z]:top;
  });
  const splitFenders=shape.fenderLine||shape.rearProfile?.deck;
  const rearBelt=shape.fenderLine?[carBodySideWidth(shoulders[0][0],shoulders[0][1],shape.fenderLine,sideTaper),
    shape.fenderLine,midRear[0][2]]:null;
  let rearEdge,exhaust;
  if(shape.cockpit)exhaust=buildCarEnd(vertices,shape,midRear[0],
    bottom(shoulders[0],0,shape.rearSill??sill),shoulders[0],false);
  else if(shape.rearProfile)rearEdge=buildCarTail(vertices,shape,midRear[0],
    bottom(shoulders[0],0,shape.rearSill??sill),shoulders[0],rearBelt);
  else quadPair(rearLow,rear[0],midRear[0],bottom(midRear[0]));
  const shoulderLow=bottom(shoulders.at(-1),0,frontSill);
  let frontEdge;
  const panels=[],importedNose=[];
  if(shape.headlightRows)buildSwiftNose(vertices,shape,sections,shoulderLow,panels);
  else if(insetNose)frontEdge=buildCarEnd(vertices,shape,sections.at(-3)[0],shoulderLow,shoulders.at(-2),true,shoulders.at(-1));
  else if(shape.noseProfile)buildCarEnd(vertices,shape,midFront[0],shoulderLow,shoulders.at(-1),true);
  else if(shape.noseEdge)buildCarNose(vertices,shape,midFront[0],shoulderLow,shoulders.at(-1),importedNose);
  else quadPair(shoulderLow,midFront[0],front[0],frontLow);

  const frontArchIndex=shape.roadsterFlank?shoulders.findIndex(([,,z])=>Math.abs(z-axleZ)<1e-6):null;
  // Equal transverse slopes keep each longitudinal strip planar. NA's
  // middle band is parallel to the single bevel of the imported bonnet.
  const shoulderRows=shape.roadsterFlank&&shoulders.map((edge,i)=>{
    const top=sections[i+1][0];
    const bands=shoulderOffsets(shape.roadsterFlank,top[2]/axleZ).map(([u,v])=>{
      if(u===0)return top;
      if(u===1)return edge;
      return [lerp(top[0],edge[0],u),lerp(top[1],edge[1],v),top[2]];
    });
    return [top,...bands,edge];
  });
  const triPair=(a,b,c)=>vertices.push(...a,...b,...c,...mirror(c),...mirror(b),...mirror(a));
  for(let i=1;i<shoulders.length-(insetNose?1:0);i++){
    const rear=shoulders[i-1],front=shoulders[i];
    const rearTop=sections[i][0],frontTop=sections[i+1][0];
    if(i===1&&rearBelt){
      quadPair(rearBelt,rearTop,frontTop,front);
      continue;
    }
    // NA 从前轴起的肩面已随机盖导出，E60 只导出最后一段。
    if(shape.bonnetMesh&&i>(frontArchIndex??shoulders.length-2))continue;
    if(shoulderRows){
      const a=shoulderRows[i-1],b=shoulderRows[i];
      for(let j=1;j<a.length;j++){
        if(a[j]!==a[j-1])triPair(a[j],a[j-1],b[j-1]);
        if(b[j]!==b[j-1])triPair(a[j],b[j-1],b[j]);
      }
      continue;
    }
    if(rear!==rearTop)triPair(rear,rearTop,frontTop);
    if(front!==frontTop)triPair(rear,frontTop,front);
  }
  const z0=shoulders[0][2],z1=midFront[0][2];
  const outline=shoulders.map(([,y,z])=>[z,y]);
  outline.push([z1,frontSill]);
  const sidePoint=([z,y])=>{
    const i=shoulders.findIndex(([, ,end],i)=>i>0&&z<=end);
    const [wA,yA,zA]=shoulders[i-1], [wB,yB,zB]=shoulders[i];
    const t=(z-zA)/(zB-zA),width=lerp(wA,wB,t);
    const shoulder=lerp(yA,yB,t);
    if(shape.flankProfile&&Math.abs(z)<spec.wheelbase/2){
      // 门板和轮拱内侧的拱脚共用一个平面。
      const low=carProfileAtHeight(shape.flankProfile,sill);
      const high=carProfileAtHeight(shape.flankProfile,shoulder);
      return [lerp(low,high,(y-sill)/(shoulder-sill)),y,z];
    }
    return [carBodySideWidth(width,shoulder,y,sideTaper),y,z];
  };
  const panel=loop=>{
    const yz=loop.map(([,y,z])=>new T.Vector2(z,y));
    for(const [a,b,c] of T.ShapeUtils.triangulateShape(yz,[])){
      vertices.push(...loop[c],...loop[b],...loop[a],...mirror(loop[a]),...mirror(loop[b]),...mirror(loop[c]));
    }
  };
  const liners=frame?.trim??[];
  if(shape.roadsterFlank){
    buildRoadsterFlanks(vertices,liners,shape,spec,shoulders,rearArch-1,frontArchIndex,sidePoint,panel);
    finish();
    return;
  }
  const openings=[],arches=[];
  // A separate cab has a front arch only. The rear wheels sit under the deck.
  const axles=frame?[axleZ]:[axleZ,-axleZ];
  const axleWheels=axles.map((_,i)=>wheelWell(spec,i));
  for(const [i,axle] of axles.entries()){
    const {radius:r,inside,reach}=axleWheels[i];
    const y=r-(spec.rideLift||0);
    const gap=Math.max(.052,shape.archGap??0);
    const radius=r+gap,span=Math.max(radius,reach+(shape.archMargin??.056));
    // Shoulder facets cover steering sweep with up to 40 mm of static lowering.
    const profile=shape.noseEdge||shape.noseProfile||shape.roundedArches||shape.archGap!=null
      ?[[1,.33],[.77,.77],[.33,1]]:[[1,.485],[.485,1]];
    const arch=[[axle+span,axle>0?frontSill:sill],
      ...profile.map(([dz,dy])=>[axle+span*dz,y+radius*dy]),
      ...profile.slice().reverse().map(([dz,dy])=>[axle-span*dz,y+radius*dy]),
      [axle-span,sill]];
    if(shape.rockerHeight!=null||shape.rearProfile){
      // 轮拱直接切进侧板，前后拱脚之间共用一条平直的门槛线。
      const foot=i?arch[0]:arch.at(-1);
      foot[1]=shape.rockerHeight??sill;
      if(i&&shape.rearProfile&&shape.rearSill!=null)arch.at(-1)[1]=shape.rearSill;
      openings.push({front:sidePoint(arch[0]),rear:sidePoint(arch.at(-1)),inside});
    }
    // MINI 的轮眉在轮拱与车漆之间共边，门槛条接两拱的内侧拱脚。
    if(shape.archTrim){
      const pair=(a,b,c,d)=>{
        carQuad(liners,a,b,c,d);
        carQuad(liners,mirror(d),mirror(c),mirror(b),mirror(a));
      };
      const rim=arch.map(sidePoint),lip=arch.map(([z,h],j)=>[
        z+(z-axle)*shape.archTrim/span,h+(j&&j<arch.length-1?(h-y)*shape.archTrim/radius:0)
      ]);
      const foot=i?0:lip.length-1;
      lip[foot][1]=sill+.082;
      const edge=lip.map(sidePoint);
      for(let j=1;j<rim.length;j++)pair(rim[j-1],rim[j],edge[j],edge[j-1]);
      if(i)pair(openings[0].rear,rim[0],edge[0],sidePoint(outline.at(-1)));
      outline.push(...lip);
    }else if(!splitFenders&&!shape.flankProfile)outline.push(...arch);
    // Flared arches rise from the flank to a squared-off lip just below the shoulder.
    if(shape.flare){
      const outer=arch.map(([z,h],j)=>{
        const s=(z-axle)/span,edge=[z+s*shape.flare,j&&j<arch.length-1?h+shape.flare*.82:h];
        return sidePoint(edge);
      });
      const rim=arch.map(p=>sidePoint(p));
      const width=Math.max(...shoulders.map(p=>p[0]));
      for(const p of rim)p[0]=width;
      for(let j=1;j<rim.length;j++)quadPair(outer[j-1],outer[j],rim[j],rim[j-1]);
      for(let j=1;j<rim.length;j++)quadPair(rim[j-1],rim[j],sidePoint(arch[j]),sidePoint(arch[j-1]));
    }
    if(shape.cockpit||shape.archLiners){
      // 轮拱内侧封住地面视线，前轮内壁给满舵留空间。
      const outer=arch.map(sidePoint),inner=arch.map(([z,y])=>[inside,y,z]);
      const pair=(a,b,c,d)=>{
        carQuad(liners,a,b,c,d);
        carQuad(liners,mirror(d),mirror(c),mirror(b),mirror(a));
      };
      if(splitFenders||shape.flankProfile||shape.archMargin!=null){
        arches.push(outer);
        // 外拱保留七段，内侧用一块平板封住轮胎的活动范围。
        const near=[inside,outer[3][1],outer[0][2]],far=[inside,outer[4][1],outer[7][2]];
        pair(outer[0],inner[0],near,outer[1]);
        pair(near,outer[3],outer[2],outer[1]);
        pair(outer[3],near,far,outer[4]);
        pair(far,outer[6],outer[5],outer[4]);
        pair(outer[6],far,inner[7],outer[7]);
        pair(inner[7],far,near,inner[0]);
      }else{
        for(let j=1;j<arch.length;j++)pair(outer[j-1],inner[j-1],inner[j],outer[j]);
        for(let j=inner.length-2;j>0;j--){
          const a=inner.at(-1),b=inner[j],c=inner[j-1];
          liners.push(...a,...b,...c,...mirror(c),...mirror(b),...mirror(a));
        }
      }
    }
  }
  outline.push([z0,sill]);
  if(shape.cockpit){
    // 翼子板和车门接在同一平面，沿轮眉外圈裁出侧板。
    const [f,r]=arches;
    panel([...shoulders,shoulderLow,...f,...r,bottom(shoulders[0])]);
  }else if(shape.flankProfile){
    // 两个拱脚之间只铺一个四边形，轮拱在各自的翼子板内收边。
    const [f,r]=arches,[back,cowl,hood,front]=shoulders;
    const aft=sidePoint([r[0][2],back[1]]),fore=sidePoint([f[7][2],cowl[1]]);
    quadPair(r[0],aft,fore,f[7]);
    const [foot,knee,rim,waist]=rearEdge;
    panel([back,aft,...r.slice(1,7),rim,waist]);
    panel([r[6],r[7],bottom(back),foot]);
    panel([r[6],foot,knee]);
    panel([r[6],knee,rim]);
    panel([fore,cowl,hood,front,shoulderLow,...f.slice(0,7)]);
  }else if(splitFenders){
    const [back,backArch,,frontArch,front]=shoulders;
    const [f,r]=arches;
    // E60 的前灯网格已沿轮拱上缘收口，拱脚仍沿用原面。
    if(shape.bonnetMesh)panel([shoulderLow,f[0],f[1]]);
    else panel([...(frontEdge??[frontArch,front,shoulderLow]),...f.slice(0,4)]);
    panel([backArch,shoulders[2],frontArch,f[3],f[4],r[3],r[4]]);
    panel([...f.slice(4),...r.slice(0,4)]);
    panel(rearBelt?[back,rearBelt,backArch,r[4]]:[back,backArch,r[4]]);
    panel([back,r[4],...r.slice(5),bottom(back)]);
  }else if(shape.archTrim&&frontEdge){
    panel([...shoulders.slice(0,-2),...frontEdge,...outline.slice(shoulders.length+1).map(sidePoint)]);
  }else panel(outline.map(sidePoint));

  if(!shape.noseEdge&&!shape.noseProfile)carQuad(vertices,mirror(frontLow),frontLow,front[0],front[1]);
  if(!shape.rearProfile)carQuad(vertices,rearLow,mirror(rearLow),rear[1],rear[0]);
  if(openings.length){
    const [frontArch,rearArch]=openings;
    // 底板在轮拱处沿内衬收窄，其余部分与侧板、保险杠共边。
    const floor=(a,b)=>carQuad(liners,mirror(a),a,b,mirror(b));
    const throughArch=({front,rear,inside})=>{
      const inner=([,y,z])=>[inside,y,z];
      floor(inner(rear),inner(front));
    };
    const rearBase=bottom(shoulders[0],0,shape.rearSill??sill);
    if(!shape.rearProfile)floor(rearLow,rearBase);
    floor(rearBase,rearArch.rear);
    throughArch(rearArch);
    floor(rearArch.front,frontArch.rear);
    throughArch(frontArch);
    floor(frontArch.front,shoulderLow);
  }else{
    // 收在车轮内侧的底板。
    const floorWidth=Math.min(...axleWheels.map(w=>w.inside));
    carQuad(vertices,[-floorWidth,sill,rearLow[2]],[floorWidth,sill,rearLow[2]],
      [floorWidth,frontSill,shape.noseEdge?midFront[0][2]:frontLow[2]],
      [-floorWidth,frontSill,shape.noseEdge?midFront[0][2]:frontLow[2]]);
  }
  finish();
  function finish(){
    shapeCarFlanks(vertices,shape);
    shapeCarFlanks(liners,shape);
    if(shape.exhaustMesh){
      cutExhaustPanel(shape,'paint',vertices);
      carMeshPart(shape.exhaustMesh,'trim',liners);
    }
    const shell=carFacets(parent,vertices,paint);
    if(importedNose.length){
      const nose=carFacets(parent,importedNose,paint);
      nose.name='NA painted front clip';
    }
    for(const [start,end] of panels){
      // 按面积加权，避免灯尖的窄三角形产生孤立高光。每对三角形后半为镜像。
      const {position,normal}=shell.geometry.attributes;
      const sum=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
      for(let i=start;i<end;i+=6){
        a.fromBufferAttribute(position,i);
        b.fromBufferAttribute(position,i+1);
        c.fromBufferAttribute(position,i+2);
        sum.add(b.sub(a).cross(c.sub(a)));
      }
      sum.normalize();
      for(let i=start;i<end;i+=6)for(let j=i;j<i+3;j++){
        normal.setXYZ(j,sum.x,sum.y,sum.z);
        normal.setXYZ(j+3,-sum.x,sum.y,sum.z);
      }
    }
    if(liners.length)carFacets(parent,liners,trim);
    if(exhaust){
      carFacets(parent,exhaust.trim,trim).name='Tailpipe recess';
      const metal=new T.MeshStandardMaterial({color:0x939ea5,roughness:.4,metalness:.58});
      const pipe=carFacets(parent,exhaust.metal,metal);
      pipe.name='Exhaust tip';
      pipe.castShadow=false;
    }
  }
}
