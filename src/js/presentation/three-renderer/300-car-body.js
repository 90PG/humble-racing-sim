function carMesh(parent,geometry,material){
  const mesh=new T.Mesh(geometry,material);
  mesh.castShadow=mesh.receiveShadow=true;
  parent.add(mesh);
  return mesh;
}

function carBox(parent,material,w,h,d,x,y,z){
  const mesh=carMesh(parent,new T.BoxGeometry(w,h,d),material);
  mesh.position.set(x,y,z);
  return mesh;
}

function carQuad(vertices,a,b,c,d){
  vertices.push(...a,...b,...c,...a,...c,...d);
}

function carFacetGeometry(vertices){
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.computeVertexNormals();
  return geometry;
}

function carFacets(parent,vertices,material){
  return carMesh(parent,carFacetGeometry(vertices),material);
}

function carHoodHeight(shape,z){
  const [z0,,y0]=shape.body.at(-2),[z1,,y1]=shape.body.at(-1);
  return lerp(y0,y1,(z-z0)/(z1-z0));
}

function carBodySideWidth(width,shoulder,y,taper=.15){
  return width-(shoulder-y)*taper;
}

// Swift 下唇从轮拱向前抬起，格栅与前杠从同一条下沿向上收。
function swiftChinHeight(shape,z){
  const [front]=shape.body.at(-1),[arch]=shape.body.at(-2);
  return shape.frontSill+shape.chinRise*(z-arch)/(front-arch);
}

// 灯罩与进气口沿保险杠上下两段斜面铺开，下沿默认竖直。
function carNoseZ(shape,z,y){
  if(shape.chinSlope)return z-shape.chinSlope*(y-swiftChinHeight(shape,z));
  if(!shape.noseSlope)return z;
  const [drop,depth]=shape.noseSlope;
  const crease=carHoodHeight(shape,z)-drop;
  if(shape.valanceInset&&y<crease)return z-shape.valanceInset*(crease-y)/(crease-shape.frontSill);
  return z-depth*clamp((y-crease)/(carHoodHeight(shape,z-depth)-crease),0,1);
}

// Swift 的竖灯嵌在机盖与翼子板之间。车漆与灯面共用边界，避免侧面露白或穿插。
function buildSwiftNose(vertices,shape,sections,lower){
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

  tri(top,next,low);
  tri(low,next,bend);
  quad(low,bend,inside,high);
  tri(high,inside,ridge);
  tri(inside,tip,ridge);
  tri(ridge,tip,hood);
  tri(ridge,hood,cowl);
  quad(outer,corner,shoulder,outerMid);
  tri(outerMid,shoulder,outerBend);
  tri(outerBend,shoulder,tip);
  tri(tip,shoulder,hood);
}

function buildCarNose(vertices,shape,shoulder,shoulderLow,flankEdge){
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
    band(top[1],shoulder);
    band(shoulderLow,base[1]);
    band(base[1],shoulderLine[1]);
    band(shoulderLine[1],top[1]);
    for(let i=2;i<count;i++){
      tri(shoulder,top[i-1],top[i]);
      if(i>2)tri(base[1],base[i],base[i-1]);
      pair(base[i-1],base[i],shoulderLine[i],shoulderLine[i-1]);
      pair(shoulderLine[i-1],shoulderLine[i],top[i],top[i-1]);
    }
    const tip=top.at(-1),belt=shoulderLine.at(-1),foot=base.at(-1);
    tri(base[1],shoulderLow,foot);
    tri(flankEdge,shoulder,tip);
    tri(flankEdge,tip,belt);
    tri(shoulderLow,flankEdge,belt);
    tri(shoulderLow,belt,foot);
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

// 按高度从上往下采样，第二列为尾门纵向内收量或车身半宽。
function carProfileAtHeight(rows,y){
  for(let i=1;i<rows.length;i++){
    const [h0,d0]=rows[i-1],[h1,d1]=rows[i];
    if(y>=h1)return lerp(d0,d1,clamp((h0-y)/(h0-h1),0,1));
  }
  return rows.at(-1)[1];
}

// 车身、轮拱内衬和绕过转角的尾灯沿同一个横截面收口。
function carFlankHalfWidth(shape,y,z){
  const {flankProfile:profile,body}=shape;
  const [,,top,,drop]=body[1];
  if(z>=0||y<=top-drop)return carProfileAtHeight(profile,y);
  // 尾门侧边和尾灯从腰线起沿同一平面收至后窗下角。
  return lerp(carProfileAtHeight(profile,top),carProfileAtHeight(profile,top-drop),(top-y)/drop);
}

function shapeCarFlanks(vertices,shape){
  // Swift 的各纵向截面用轮拱最大半宽建面，再沿同一条正视轮廓收肩和收底。
  if(shape.flankProfile){
    const [[,bend],[rear,width]]=shape.body;
    for(let i=0;i<vertices.length;i+=3){
      const x=vertices[i],y=vertices[i+1],z=vertices[i+2];
      const t=z<rear?clamp((Math.abs(x)-bend)/(width-bend),0,1):Number(Math.abs(x)>=width);
      if(!t)continue;
      vertices[i]+=Math.sign(x)*t*(carFlankHalfWidth(shape,y,z)-width);
    }
    return;
  }
  if(!shape.rearShoulder)return;
  const [height,taper]=shape.rearShoulder;
  for(let i=0;i<vertices.length;i+=3){
    const x=vertices[i],y=vertices[i+1],z=vertices[i+2];
    const weight=clamp((-z-.4)/.85,0,1)*clamp((Math.abs(x)-.5)/.31,0,1);
    vertices[i]-=Math.sign(x)*weight*Math.max(0,y-height)*taper;
  }
}

// 两条俯视折线的中段平行，灯下台阶和后杠正面各自保持共面。
function carPlanInset(plan,section,x,bend){
  const {flat,corner,sweep}=section;
  return plan.first*clamp(x-flat,0,bend-flat)+plan.second*clamp(x-bend,0,corner-bend)+
    sweep*Math.max(x-corner,0);
}

// Swift 后角有两道折线。进深随车肩等比收窄，保持灯罩和保险杠的横坡。
function carTailFold(shape,x,y){
  const [[z,start],[,width]]=shape.body;
  const {curve:[,depth],corner,fold:[knee,d]}=shape.rearProfile;
  const advance=x<knee?lerp(0,d-depth,(x-start)/(knee-start)):
    lerp(d-depth,corner-depth,(x-knee)/(width-knee));
  return advance*(carFlankHalfWidth(shape,y,z)-start)/(width-start);
}

// 牌照区、灯面和两侧转角共用车壳的折线。
function carTailPoint(shape,x,y,offset=0,profileY=y){
  const [[z,w,h],[,rearWidth,shoulder,insetWidth=0,drop=0]]=shape.body;
  const {rows,curve,corner,returnWidth,followShoulder,plan}=shape.rearProfile;
  if(plan){
    const section=profileY>=rows[2][0]?plan.lamp:plan.bumper;
    // 后杠饰条跨过第一道折边，按所处高度求折边的位置。
    const bend=section===plan.bumper&&profileY>rows[4][0]?
      lerp(section.bend,plan.lipBend,(profileY-rows[4][0])/(rows[3][0]-rows[4][0])):section.bend;
    const inset=carPlanInset(plan,section,Math.abs(x),bend);
    return [x*(1+offset),y,z+carProfileAtHeight(rows,profileY)+inset-offset];
  }
  const outer=followShoulder?rearWidth:returnWidth??(rearWidth-insetWidth);
  // 圆尾车型在主转角前再折一次，curve 给出中央平面的半宽和第一折的进深。
  const [flat,bend]=curve??[w,0];
  const width=Math.abs(x),t=clamp((width-w)/(outer-w),0,1);
  const k=width>=w?1:width<=flat?0:(width-flat)/(w-flat);
  const inset=k*bend+(shape.rearProfile.fold&&width>w?carTailFold(shape,width,y):t*(corner-bend));
  const depth=carProfileAtHeight(rows,profileY);
  // 这类侧板已按实际 X 定位，灯面和车壳都在同一转角平面上取点。
  if(followShoulder)return [x*(1+offset),y,z+depth+inset-offset];
  const returnZ=shape.rearProfile.cornerInset?t*carProfileAtHeight(shape.rearProfile.cornerInset,profileY):0;
  // 带折肩的后翼子板在腰线上方向内收，灯罩与后杠共用截面。
  const waist=shoulder-drop;
  const roll=rearWidth-outer;
  const side=drop&&y>waist?width+roll*(shoulder-y)/drop:
    carBodySideWidth(width+roll,drop?waist:lerp(h,shoulder,t),y,shape.sideTaper);
  return [Math.sign(x)*lerp(width,side,k)+x*offset,y,z+depth+inset+returnZ-offset];
}

// 用正投影轮廓给一块平板开灯口，凹角处按边界剖分。两侧共用同一组对角线。
function carLampPanel(vertices,loop,front){
  const points=loop.map(([x,y])=>new T.Vector2(x,y));
  const mirror=([x,y,z])=>[-x,y,z];
  for(const [a,b,c] of T.ShapeUtils.triangulateShape(points,[])){
    const p=loop[front?a:c],q=loop[b],r=loop[front?c:a];
    vertices.push(...p,...q,...r,...mirror(r),...mirror(q),...mirror(p));
  }
}

// 前后灯在折角处分成两块。灯沿与开口共边，灯角两侧的漆面各落在自己的平板上。
function carLampSurround(vertices,lamps,i,inner,outer,front){
  const inside=lamps.slice(0,i+1),outside=lamps.slice(i);
  carLampPanel(vertices,[...inner,...inside.map(p=>p[1]).reverse(),...inside.map(p=>p[0])],front);
  carLampPanel(vertices,[...outer,...outside.map(p=>p[0]),...outside.map(p=>p[1]).reverse()],front);
}

// 灯面、车壳、进气口与牌照取自同一组折板。沿宽度分中央、灯座和外角，
// 纵深从前后杠最外点向车内量。灯角在第一排大面内绕向车侧。
function carEndPoint(shape,front,x,y,offset=0){
  const {z,bend,curve:[flat,step],corner,rows,lean=0}=front?shape.noseProfile:shape.rearProfile;
  const width=shape.body.at(front?-2:1)[1]-(shape.flareWidth??0);
  const u=Math.abs(x);
  const inner=step/(bend-flat),outer=(corner-step)/(width-bend);
  // 改款双门灯座的折线向内倾，E82 则向外倾。两侧的横坡各自保持恒定。
  const crease=bend-lean*Math.max(0,y-rows[1][0]);
  const turn=inner*Math.max(0,u-flat)+(outer-inner)*Math.max(0,u-crease);
  // 机盖两角高于中间截面，延长灯座平面到交点。
  const [[top,d],[h,next]]=rows;
  const depth=y>top?d+(y-top)*(d-next)/(top-h):carProfileAtHeight(rows,y);
  return [x,y,z+(front?-1:1)*(depth+turn-offset)];
}

function carEndLamps(shape,front){
  const {outline,lean=0,bend,rows}=front?shape.noseProfile:shape.rearProfile;
  const point=(x,y)=>carEndPoint(shape,front,x===bend?x-lean*(y-rows[1][0]):x,y);
  return outline.map(([x,low,high,topX=x])=>[point(x,low),point(topX,high)]);
}

function roadsterHoodEdge(shape,[x,y,z]){
  const [width]=shape.noseProfile.curve;
  return [width,y-(x-width)*shape.hoodRise,z];
}

// NB 的机盖在两道翼子板之间形成浅谷。中央隆起从前轴后 285 mm
// 开始，在前轴前 275 mm 收平。前后端分别落在两侧低点所在的平面上。
function buildRoadsterHood(vertices,shape,sections){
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

// 俯视图上保险杠转角独立于灯角。进气口与漆面共用这条折线和向内收的下沿。
function carBumperPoint(shape,x,y,offset=0){
  const {z,bumper,inset,rows}=shape.noseProfile;
  const height=rows[1][0],u=Math.abs(x);
  let depth=0;
  for(let i=1;i<bumper.length;i++){
    const [x0,d0]=bumper[i-1],[x1,d1]=bumper[i];
    depth=lerp(d0,d1,Math.max(0,(u-x0)/(x1-x0)));
    if(u<=x1)break;
  }
  return [x,y,z-depth-inset*(height-y)/(height-shape.frontSill)+offset];
}

function buildCarEnd(vertices,shape,shoulder,lower,belt,front,wing){
  const {rows,curve:[flat,step],corner,bend,lipWidth,outline,lean=0,bumper}=front?shape.noseProfile:shape.rearProfile;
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
  const [axle,,height,,drop]=shape.body.at(front?-3:2);
  const beltPitch=wing?(y0-belt[1])/(z0-belt[2]):(belt[1]-height+drop)/(belt[2]-axle);
  const taperZ=wing?(x0-belt[0])/(z0-belt[2])-shape.sideTaper*beltPitch:0;
  const sweep=(front?-1:1)*(corner-step)/(x0-bend);
  const flank=rows.map(([y])=>{
    const x=carBodySideWidth(x0,y0,y,shape.sideTaper);
    const p=point(x,y);
    if(!wing)return p;
    return point(x+taperZ*(p[2]-z0)/(1-sweep*taperZ),y);
  });
  // 后杠顶面到外角时收成一条边。令后杠正面延长到灯座底角，
  // 下面两排沿同一横向坡度折回侧板，避免在轮拱后方留出台阶。
  let lowerSweep=sweep;
  if(!front){
    const [,seat,lip,base]=centre;
    const rise=(base[2]-lip[2])/(base[1]-lip[1]);
    const extra=(seat[2]-lip[2]-(seat[1]-lip[1])*rise)/(flank[1][0]-bend);
    lowerSweep+=extra;
    flank[2]=flank[1];
    for(const p of flank.slice(3))p[2]+=extra*(p[0]-bend);
  }
  // 沿纵向延长腰线、肩面和底板到车端折板。dx、dy 是每米纵深的横向和高度变化。
  function meet([x,y,z],dx,dy,i,j,turn){
    const [u,h,d]=middle[i],[v,k,e]=middle[j];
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
    flank[i]=meet(edge,dx,pitch+rise*dx,i,j,turn);
    const tilt=i===0?lean:0;
    middle[i]=meet([bend-tilt*(y-rows[1][0]),y+rise*(bend-flat),z],-tilt*pitch,pitch,i,j,turn);
  }
  if(lipWidth)flank[end]=point(lipWidth,rows[end][0]);
  const inner=cross?roadsterHoodEdge(shape,shoulder):shoulder;
  cap(inner,centre[0]);
  if(cross)pair(centre[0],inner,shoulder);
  pair(centre[0],shoulder,middle[0]);
  pair(middle[0],shoulder,flank[0]);
  pair(shoulder,belt,waist);
  pair(shoulder,waist,flank[0]);
  cap(centre[0],centre[1]);
  carLampSurround(vertices,carEndLamps(shape,front),outline.findIndex(([x])=>x===bend),
    [middle[1],centre[1],centre[0],middle[0]],
    [middle[0],flank[0],waist,flank[1],middle[1]],front);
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
  for(let i=1;i<end;i++){
    cap(centre[i],centre[i+1]);
    for(const [a,b] of [[centre,middle],[middle,flank]]){
      if(b[i]!==b[i+1])pair(a[i],b[i],b[i+1]);
      pair(a[i],b[i+1],a[i+1]);
    }
  }
  // NB 的前唇在两侧向内收，外角由一片斜面过渡到轮拱前脚。
  if(lipWidth)pair(flank[end-1],lower,flank[end]);
  const side=[belt,waist,...new Set(flank.slice(1,lipWidth?end:rows.length)),lower];
  const profile=side.map(([,y,z])=>new T.Vector2(z,y));
  for(const [a,b,c] of T.ShapeUtils.triangulateShape(profile,[])){
    if(front)pair(side[a],side[b],side[c]);
    else pair(side[c],side[b],side[a]);
  }
  cap(centre[end],lower);
  pair(centre[end],middle[end],lower);
  pair(middle[end],flank[end],lower);
}

function buildCarTail(vertices,shape,shoulder,lower,flankEdge,rearBelt){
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

function wheelWell(spec,axle){
  const {halfTrack,radius}=factoryWheel(spec,axle);
  const choices=game.simulation.wheelSets(spec);
  const r=Math.max(...choices.map(s=>s.axles[axle].radius));
  const half=Math.max(...choices.map(s=>s.axles[axle].width/2+(s.axles[axle].twinOffset??0)));
  // At lock the inboard shoulder sweeps under the floor. The longitudinal
  // extreme occurs before full lock when the diagonal points forward.
  const angle=axle?0:spec.maxSteer;
  return {radius,inside:halfTrack-half*Math.cos(angle)-r*Math.sin(angle)-.018,
    reach:axle?r:Math.hypot(r,half)};
}

// 每一端从保险杠下缘向上铺面，中央、折角、翼子板共用高度截面。
// 左右对称，纵向坐标按轴距中点计。灯组和进气口也沿这组截面绘制。
function utilityEnd(shape,front,x,y,offset=0){
  const {rows,corner}=front?shape.nose:(shape.tailgate??shape.tail);
  const dir=front?1:-1;
  const [flat,bevel,depth,wrap]=corner;
  const width=shape.flank;
  const u=Math.abs(x);
  const inset=u<flat?0:u<bevel?depth*(u-flat)/(bevel-flat):
    lerp(depth,wrap,(u-bevel)/(width-bevel));
  return [x,y,carProfileAtHeight(rows,y)+dir*(offset-inset)];
}

function buildUtilityShell(parent,shape,spec,paint,trim,roof,glass){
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
  const strip=(a,b,front)=>{
    if(!front)[a,b]=[b,a];
    carQuad(panels,mirror(a[0]),a[0],b[0],mirror(b[0]));
    for(let i=1;i<a.length;i++)pair(panels,a[i-1],a[i],b[i],b[i-1]);
  };
  function end(front){
    const {rows,corner}=front?shape.nose:shape.tailgate;
    const rings=rows.slice().reverse().map(([y])=>[corner[0],corner[1],flank].map(x=>utilityEnd(shape,front,x,y)));
    for(let j=1;j<rings.length;j++)strip(rings[j-1],rings[j],front);
    return rings;
  }
  const front=end(true),rear=end(false);
  // 车顶截面 [侧边 z，中央高度，中心前伸量，内沿半宽，外缘落差]。
  // 弧面风挡在两侧向后扫，窄边与 A 柱共用同一排顶点。
  const [beltY,beltW]=shape.cabin[0],[topY,topW]=shape.cabin[1];
  const cabPoint=([z,y])=>[lerp(beltW,topW,(y-beltY)/(topY-beltY)),y,z];
  const roofRings=roofline.map(([z,y,bow,w,drop=0])=>[[w,y,z+bow],cabPoint([z,y-drop])]);
  const roofSide=roofRings.map(r=>r[1]),windows=sideGlass.map(cabPoint);
  side(cap,roofSide,windows);
  side(panes,windows);
  for(let j=1;j<roofRings.length;j++){
    const [a,b]=roofRings[j-1],[c,d]=roofRings[j];
    const out=shape.glassRoof.includes(j-1)?panes:cap;
    carQuad(out,mirror(a),a,c,mirror(c));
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
  const frontFoot=roofSide[0],rearFoot=roofSide.at(-1);
  const ledge=p=>[flank,p[1]-.047,p[2]];
  const shoulderLine=[front.at(-1)[2],ledge(frontFoot),ledge(rearFoot)];
  pair(panels,ledge(rearFoot),rearFoot,frontFoot,ledge(frontFoot));
  const cornerFace=(a,b,c)=>panels.push(...a,...b,...c,...mirror(c),...mirror(b),...mirror(a));
  if(shape.shortBonnet){
    shoulderLine.splice(1,0,shape.shortBonnet.edge);
    cornerFace(ledge(frontFoot),frontFoot,shape.shortBonnet.edge);
  }else cornerFace(ledge(frontFoot),frontFoot,front.at(-1)[2]);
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
  carFacets(parent,panels,paint);
  carFacets(parent,liners,trim);
  carFacets(parent,cap,roof).userData.hideInHoodView=true;
  carFacets(parent,panes,glass).userData.hideInHoodView=true;
}

// NB 车门比轮拱窄。沿拱脚到轮轴上方的直线分面，拱顶和中间折点
// 各落在对应的翼子板平面内，避免侧板出现对角折痕。
function shapeRoadsterArch(outer,[width,peak,axle],door,taper,front){
  const [,base,foot]=outer[front?6:1];
  const top=outer[front?4:3],corner=outer[front?5:2];
  const line=y=>lerp(foot,axle,(y-base)/(peak-base));
  const edge=y=>carBodySideWidth(width,peak,y,taper);
  const [x,h,z]=door;
  const slope=(edge(h)-x)/(line(h)-z);
  top[2]=line(top[1]);
  corner[0]=edge(corner[1])-slope*(line(corner[1])-corner[2]);
}

// 前挡下沿从 A 柱脚向中央前伸。三点都在同一机盖平面上，玻璃和车漆共边。
function carCowl(shape){
  const [y,width,,z]=shape.cabin[0];
  const half=width-(shape.roofBevel?.[0]??0);
  const [end,,height]=shape.body.at(-3);
  const pitch=shape.hoodSpine?(shape.hoodSpine.at(-1)[1]-y)/(shape.hoodSpine.at(-1)[2]-z):(height-y)/(end-z);
  const at=(k,d)=>[half*k,y+d*pitch,z+d];
  const [bow]=shape.screenPlan;
  return [at(0,bow),at(.62,bow*.73),at(1,0)];
}

function buildCowlPanel(vertices,shape,rear,front){
  const [center,mid,corner]=carCowl(shape);
  const mirror=([x,y,z])=>[-x,y,z];
  const pair=(a,b,c)=>vertices.push(...a,...b,...c,...mirror(c),...mirror(b),...mirror(a));
  if(!shape.wrapGlass)pair(rear,corner,front);
  pair(corner,mid,front);
  pair(mid,center,front);
  vertices.push(...center,...mirror(front),...front);
}

// Fit 的保险杠、机盖和灯面共用横截面。每排从车身中线向翼子板转折。
function fitEnd(shape,front){
  const s=front?1:-1,[end,,lip]=shape.body[front?3:0];
  const [corner,w,h]=shape.body[front?2:1];
  const [z,y,x]=shape.roofline[front?0:shape.roofline.length-1];
  const row=(width,height,depth,edge,rise)=>[0,.46,.79,.946,1].map((u,i)=>{
    const t=[0,.078,.325,.66,1][i];
    return [width*u,height+rise*t,lerp(depth,edge,t)];
  });
  return [
    row(w-.045,shape.sill+.042,end-s*.065,corner,-.042),
    row(w-.008,front?.455:.485,end,corner,0),
    row(w,lip,end-s*(front?.052:.046),corner,h-lip),
    [0,.38,.65,x].map(u=>[u,y-.032*u/x,z-s*.092*u/x]).concat([
      [w-.046,y-.062,z-s*.105]])
  ];
}

function buildFitShell(parent,shape,spec,paint,trim,roof,glass){
  const panels=[],liners=[],cap=[],windows=[];
  const mirror=([x,y,z])=>[-x,y,z];
  function pair(out,a,b,c,d){
    out.push(...a,...b,...c,...mirror(c),...mirror(b),...mirror(a));
    if(d)pair(out,a,c,d);
  }
  const front=fitEnd(shape,true),back=fitEnd(shape,false);
  for(const end of [front,back]){
    for(let j=0;j<3;j++)for(let i=0;i<4;i++){
      const face=[end[j][i],end[j][i+1],end[j+1][i+1],end[j+1][i]];
      pair(panels,...(end===front?face:face.reverse()));
    }
  }
  const [rear,w,yr]=shape.body[1],[nose,,yf]=shape.body[2];
  const shoulder=z=>[w,lerp(yr,yf,(z-rear)/(nose-rear)),z];
  const sill=z=>[w-.045,shape.sill,z];
  // 门槛向外折，两端与内衬共用拱脚。横截面保留杠角的中间顶点。
  function flank(a,b){
    const top=shoulder(a[0][2]),end=shoulder(b[0][2]);
    pair(panels,top,a[1],b[1],end);
    pair(panels,a[1],a[0],b[0],b[1]);
  }
  let foot=[front[0][4],front[1][4]];
  for(const axle of [0,1]){
    const z=spec.wheelbase*(axle?-.5:.5);
    const {inside,radius:r,reach}=wheelWell(spec,axle);
    const span=reach+.056;
    const arch=[[1,0],[1,.32],[.81,.69],[.46,.935],[0,1.025],[-.46,.935],[-.81,.69],[-1,.32],[-1,0]]
      .map(([u,v])=>v?[w-.008,r+v*(r+.052),z+u*span]:sill(z+u*span));
    const inner=arch.map(([,y,z])=>[inside,y,z]);
    if(axle){
      const rocker=z=>[w-.009,shape.sill+.083,z];
      const a=rocker(foot[0][2]+.035),b=rocker(arch[0][2]-.035);
      pair(panels,foot[1],foot[0],a);
      pair(panels,a,foot[0],arch[0],b);
      pair(panels,b,arch[0],arch[1]);
      pair(panels,foot[1],a,b,arch[1]);
      pair(panels,shoulder(foot[0][2]),foot[1],arch[1],shoulder(arch[0][2]));
    }else flank(foot,arch);
    for(let i=1;i<arch.length;i++){
      const a=arch[i-1],b=arch[i];
      if(i>1&&i<arch.length-1)pair(panels,shoulder(a[2]),a,b,shoulder(b[2]));
      pair(liners,a,inner[i-1],inner[i],b);
      if(i>1)pair(liners,inner[0],inner[i-1],inner[i]);
    }
    foot=[arch.at(-1),arch.at(-2)];
  }
  flank(foot,[back[0][4],back[1][4]]);

  // 从车顶中心跨过排水槽、侧窗、腰线到轮拱。前后玻璃一直铺到顶弧转折。
  const last=shape.roofline.length-1;
  const sections=shape.roofline.map(([z,y,x,low,high],i)=>{
    if(!i||i===last){
      const end=i?back:front;
      return [end[3][0],end[3][3],end[3][4],end[3][4],end[2][4]];
    }
    const offset=i<=shape.glassRoof[1]?-.085:i>=last-2?.064:0;
    const edge=[x,y-.032,z+offset];
    const side=h=>[w-.04-(h-.94)*.265,h,z+offset];
    const top=side(high??y-.084),bottom=side(low??1.132);
    if(i===1)bottom[2]+=.112;
    if(i===last-2)top[2]+=.064;
    return [[0,y,z],edge,top,bottom,shoulder(z+offset)];
  });
  for(let i=1;i<=last;i++){
    const a=sections[i-1],b=sections[i];
    const pane=i<=shape.glassRoof[1]||i>shape.glassRoof[2];
    pair(pane?windows:cap,a[0],a[1],b[1],b[0]);
    pair(panels,a[1],a[2],b[2],b[1]);
    const out=shape.roofline[i][3]&&shape.roofline[i-1][3]?windows:panels;
    if(i>1)pair(out,a[2],a[3],b[3]);
    if(i<last)pair(out,a[2],b[3],b[2]);
    pair(panels,a[3],a[4],b[4],b[3]);
  }
  carFacets(parent,panels,paint);
  carFacets(parent,liners,trim);
  carFacets(parent,cap,roof).userData.hideInHoodView=true;
  carFacets(parent,windows,glass).userData.hideInHoodView=true;
  if(shape.fit==='GE'||shape.fit==='GK'){
    const [z,y,x]=shape.roofline[last-1];
    const depth=shape.fit==='GK'?.206:.145;
    const lip=carBox(parent,paint,2*x+.044,.042,depth,0,y-.013,z-depth*.25);
    lip.rotation.x=.13;
  }
}

// F96 的前后灯是车壳开口的一部分。内侧灯座和外侧包角共用折点。
function x6LampRows(shape,front){
  const {lamp}=front?shape.nose:shape.tail;
  return lamp.map(([x,low,high,tip=x])=>[
    utilityEnd(shape,front,x,low),utilityEnd(shape,front,tip,high)
  ]);
}

function buildX6Shell(parent,shape,spec,paint,trim){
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
  carFacets(parent,panels,paint);
  carFacets(parent,liners,trim);
}

// 导入 Blender 的材质分组。共边顶点使用同一坐标，展开后让每个三角面独立计算法线。
function carMeshPart(mesh,key,out=[]){
  const {xyz}=mesh;
  for(const i of mesh[key])out.push(xyz[3*i]/1000,xyz[3*i+1]/1000,xyz[3*i+2]/1000);
  return out;
}

function buildSimpleCarShell(parent,shape,spec,paint,trim,frame){
  if(shape.mesh){
    carFacets(parent,carMeshPart(shape.mesh,'paint'),paint);
    carFacets(parent,carMeshPart(shape.mesh,'trim'),trim);
    return;
  }
  const {body,sill,sideTaper,bumperInset=0,frontSill=sill,frontInset=bumperInset}=shape;
  const vertices=frame?.panels??[];
  const sections=body.map(([z,width,y,inset=0],i)=>{
    // 短尾两厢车的肩线在后窗下角收尾，轮拱下方仍接到后杠。
    if(i===1)z=shape.rearProfile?.shoulderZ??z;
    const top=width-inset-(shape.flareWidth??0);
    return [[top,y,z],[-top,y,z]];
  });

  // 车身上沿用大平面构成，轮拱只切在侧板上。
  // Swift 和 NB 机盖独立建面。带前杠俯视折线的车型从轮拱顶开始接入车鼻。
  const insetNose=shape.noseProfile?.bumper;
  const noseSections=shape.headlightRows||shape.hoodRise?3:insetNose?2:shape.noseEdge||shape.noseProfile?1:0;
  if(shape.hoodRise)buildRoadsterHood(vertices,shape,sections);
  for(let i=1;i<sections.length-noseSections;i++){
    const [rightRear,leftRear]=sections[i-1], [rightFront,leftFront]=sections[i];
    if(shape.rearProfile&&i===1)continue;
    if(insetNose&&i===sections.length-3){
      buildCowlPanel(vertices,shape,rightRear,rightFront);
    }else if(shape.cockpit&&rightRear[2]===shape.cockpit[0]){
      // 敞篷座舱恰好跨过两道截面。内沿和座舱围板共边，保留向后抬升的门肩。
      const [back,cowl,w]=shape.cockpit;
      carQuad(vertices,rightRear,[w,rightRear[1],back],[w,rightFront[1],cowl],rightFront);
      carQuad(vertices,[-w,leftRear[1],back],leftRear,leftFront,[-w,leftFront[1],cowl]);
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
    return drop?[width-(shape.flareWidth??0),y-drop,z]:top;
  });
  const splitFenders=shape.fenderLine||shape.rearProfile?.deck;
  const rearBelt=shape.fenderLine?[carBodySideWidth(shoulders[0][0],shoulders[0][1],shape.fenderLine,sideTaper),
    shape.fenderLine,midRear[0][2]]:null;
  let rearEdge;
  if(shape.cockpit)buildCarEnd(vertices,shape,midRear[0],bottom(shoulders[0]),shoulders[0],false);
  else if(shape.rearProfile)rearEdge=buildCarTail(vertices,shape,midRear[0],bottom(shoulders[0]),shoulders[0],rearBelt);
  else quadPair(rearLow,rear[0],midRear[0],bottom(midRear[0]));
  const shoulderLow=bottom(shoulders.at(-1),0,frontSill);
  let frontEdge;
  if(shape.headlightRows)buildSwiftNose(vertices,shape,sections,shoulderLow);
  else if(insetNose)frontEdge=buildCarEnd(vertices,shape,sections.at(-3)[0],shoulderLow,shoulders.at(-2),true,shoulders.at(-1));
  else if(shape.noseProfile)buildCarEnd(vertices,shape,midFront[0],shoulderLow,shoulders.at(-1),true);
  else if(shape.noseEdge)buildCarNose(vertices,shape,midFront[0],shoulderLow,shoulders.at(-1));
  else quadPair(shoulderLow,midFront[0],front[0],frontLow);

  for(let i=1;i<shoulders.length-(insetNose?1:0);i++){
    const rear=shoulders[i-1],front=shoulders[i];
    const rearTop=sections[i][0],frontTop=sections[i+1][0];
    if(i===1&&rearBelt){
      quadPair(rearBelt,rearTop,frontTop,front);
      continue;
    }
    if(rear!==rearTop)vertices.push(...rear,...rearTop,...frontTop,...mirror(frontTop),...mirror(rearTop),...mirror(rear));
    if(front!==frontTop)vertices.push(...rear,...frontTop,...front,...mirror(front),...mirror(frontTop),...mirror(rear));
  }
  const z0=shoulders[0][2],z1=midFront[0][2];
  const outline=shoulders.map(([,y,z])=>[z,y]);
  outline.push([z1,frontSill]);
  const sidePoint=([z,y])=>{
    const i=shoulders.findIndex(([, ,end],i)=>i>0&&z<=end);
    const [wA,yA,zA]=shoulders[i-1], [wB,yB,zB]=shoulders[i];
    const t=(z-zA)/(zB-zA),width=lerp(wA,wB,t);
    const shoulder=lerp(yA,yB,t);
    if(shape.rockerInset&&Math.abs(z)<axleZ){
      const [wide,high]=shoulders[1];
      const x=carBodySideWidth(wide,high,y,sideTaper);
      return [y===sill?x-shape.rockerInset:x,y,z];
    }
    if(shape.flankProfile&&Math.abs(z)<spec.wheelbase/2){
      // 门板和轮拱内侧的拱脚共用一个平面。
      const low=carProfileAtHeight(shape.flankProfile,sill);
      const high=carProfileAtHeight(shape.flankProfile,shoulder);
      return [lerp(low,high,(y-sill)/(shoulder-sill)),y,z];
    }
    return [carBodySideWidth(width,shoulder,y,sideTaper),y,z];
  };
  const liners=frame?.trim??[];
  const axleZ=spec.wheelbase/2;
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
      if(shape.rockerInset){
        const wing=i?shoulders[1]:shoulders.at(-2);
        const door=i?shoulders[2]:shoulders.at(-3);
        shapeRoadsterArch(outer,wing,door,sideTaper,i===0);
      }
      const pair=(a,b,c,d)=>{
        carQuad(liners,a,b,c,d);
        carQuad(liners,mirror(d),mirror(c),mirror(b),mirror(a));
      };
      if(splitFenders||shape.flankProfile||shape.archMargin!=null){
        if(shape.archBrow){
          // NC 的轮眉从拱口外扩，在两侧拱脚收回底板。内衬与轮眉共用拱口。
          const width=Math.max(...body.map(p=>p[1]));
          const edge=arch.map(([z,h],j)=>{
            if(j===0||j===arch.length-1)return outer[j];
            outer[j][0]=width+(h-arch[3][1])*shape.sideTaper;
            return sidePoint([z+(z-axle)*shape.archBrow/span,h+(h-y)*shape.archBrow/radius]);
          });
          for(let j=2;j<7;j++)quadPair(outer[j-1],outer[j],edge[j],edge[j-1]);
          for(const [a,b,c] of [[outer[0],outer[1],edge[1]],[outer[6],outer[7],edge[6]]]){
            vertices.push(...a,...b,...c,...mirror(c),...mirror(b),...mirror(a));
          }
          arches.push(edge);
        }else arches.push(outer);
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
  const panel=loop=>{
    const yz=loop.map(([,y,z])=>new T.Vector2(z,y));
    for(const [a,b,c] of T.ShapeUtils.triangulateShape(yz,[])){
      vertices.push(...loop[c],...loop[b],...loop[a],...mirror(loop[a]),...mirror(loop[b]),...mirror(loop[c]));
    }
  };
  if(shape.cockpit){
    // 翼子板和车门接在同一平面，沿轮眉外圈裁出侧板。
    const [f,r]=arches;
    if(shape.rockerInset){
      // 门槛沿轮拱左右两脚折进底板。
      const [rear,haunch,back,cowl,wing,nose]=shoulders;
      panel([rear,haunch,...r.slice(3),bottom(rear)]);
      panel([haunch,back,r[1],r[2],r[3]]);
      quadPair(back,cowl,f[6],r[1]);
      panel([cowl,wing,f[4],f[5],f[6]]);
      panel([wing,nose,shoulderLow,...f.slice(0,5)]);
      quadPair(f[6],f[7],r[0],r[1]);
    }else panel([...shoulders,shoulderLow,...f,...r,bottom(shoulders[0])]);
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
    panel([...(frontEdge??[frontArch,front,shoulderLow]),...f.slice(0,4)]);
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
    const rearBase=bottom(shoulders[0]);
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
  shapeCarFlanks(vertices,shape);
  shapeCarFlanks(liners,shape);
  carFacets(parent,vertices,paint);
  if(liners.length)carFacets(parent,liners,trim);
}

function buildYarisShell(parent,shape,spec,paint,trim){
  const {body,sill,bumperInset,frontInset}=shape;
  const halfWheelbase=spec.wheelbase/2;
  const arches=[halfWheelbase,-halfWheelbase].map((z,axle)=>{
    const {radius,inside,reach}=wheelWell(spec,axle);
    // 七段折线留出前轮转向间隙，同时保留真车的圆拱剪影。
    const gap=radius+.052;
    const profile=[[-1.02,0],[-1,.33],[-.77,.77],[-.33,1],[.33,1],[.77,.77],[1,.33],[1.02,0]];
    const points=profile.map(([along,up])=>[z+along*(reach+.056),up?radius+gap*up:sill]);
    return {points,inside};
  });
  const stations=[...new Set([
    ...body.map(([z])=>z),...arches.flatMap(({points})=>points.map(([z])=>z))
  ])].sort((a,b)=>a-b);
  const rings=stations.map((z,i)=>{
    const upper=body.findIndex(([end],j)=>j>0&&z<=end);
    const a=body[upper-1],b=body[upper],t=(z-a[0])/(b[0]-a[0]);
    const [width,top,slopeWidth]=a.slice(1).map((v,j)=>lerp(v,b[j+1],t));
    const shoulder=top-2*slopeWidth;
    const arch=arches.find(({points})=>z>=points[0][0]&&z<=points.at(-1)[0]);
    let low=sill;
    if(arch){
      const j=arch.points.findIndex(([end],j)=>j>0&&z<=end);
      const [za,ya]=arch.points[j-1],[zb,yb]=arch.points[j];
      low=lerp(ya,yb,(z-za)/(zb-za));
    }
    const inset=i===0?bumperInset:i===stations.length-1?-frontInset:0;
    const point=(x,y)=>[x,y,z+inset*(top-y)/(top-sill)];
    return {
      low:point(width-.14*(shoulder-low),low),
      shoulder:point(width,shoulder),deck:point(width-slopeWidth,top),arch,
      bodyEdge:z===b[0]
    };
  });
  const panels=[],liners=[];
  const mirror=([x,y,z])=>[-x,y,z];
  const pair=(vertices,a,b,c,d)=>{
    carQuad(vertices,a,b,c,d);
    carQuad(vertices,mirror(d),mirror(c),mirror(b),mirror(a));
  };
  // 轮拱折点仅切分侧板，车肩和上沿只在车身截面处转折。
  let previous=rings[0];
  for(let i=1;i<rings.length;i++){
    const a=rings[i-1],b=rings[i];
    pair(panels,a.low,a.shoulder,b.shoulder,b.low);
    if(b.bodyEdge){
      pair(panels,previous.shoulder,previous.deck,b.deck,b.shoulder);
      carQuad(panels,previous.deck,mirror(previous.deck),mirror(b.deck),b.deck);
      previous=b;
    }
    if(a.arch&&a.arch===b.arch){
      const x=a.arch.inside,inner=([,y,z])=>[x,y,z];
      pair(liners,a.low,b.low,inner(b.low),inner(a.low));
    }
  }
  for(const [ring,front] of [[rings[0],false],[rings.at(-1),true]]){
    const {low,shoulder,deck}=ring;
    const end=[mirror(low),low,shoulder,deck,mirror(deck),mirror(shoulder)];
    if(!front)end.reverse();
    for(let i=1;i<end.length-1;i++)panels.push(...end[0],...end[i],...end[i+1]);
  }
  const floorHalfWidth=arches[0].inside,z0=rings[0].low[2],z1=rings.at(-1).low[2];
  carQuad(panels,[-floorHalfWidth,sill,z0],[floorHalfWidth,sill,z0],
    [floorHalfWidth,sill,z1],[-floorHalfWidth,sill,z1]);
  carFacets(parent,panels,paint);
  carFacets(parent,liners,trim);
}

function carCabinCorners([y,w,rear,front,rearWidth=w,rearY=y]){
  return [[-w,y,front],[w,y,front],[rearWidth,rearY,rear],[-rearWidth,rearY,rear]];
}

// 仅在同一片玻璃内按面积加权法线。窗框与灯罩独立着色，左右侧窗也不共享顶点。
function carGlassNormals(geometry,start,indices){
  const {position,normal}=geometry.attributes;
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

function buildCarCabin(parent,shape,roof,glass,paint){
  if(shape.mesh){
    // 窗框和车柱随车身改色，顶板单独改色。
    carFacets(parent,carMeshPart(shape.mesh,'roof'),roof).userData.hideInHoodView=true;
    carFacets(parent,carMeshPart(shape.mesh,'frame'),paint).userData.hideInHoodView=true;
    const panes=carFacets(parent,carMeshPart(shape.mesh,'glass'),glass);
    carGlassNormals(panes.geometry,0,shape.mesh.glass);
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
    const faces=[1,0,8, 2,1,8, 9,2,8, 3,2,9, 4,3,9, 10,4,9,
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
  for(const {start,faces} of curvedPanes)carGlassNormals(panes.geometry,start,faces);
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

function buildFramedWindscreen(parent,base,top,border,trim,glass){
  const [beltW,beltY,frontZ]=base,[roofW,roofY,roofZ]=top;
  const inset=border/Math.hypot(roofY-beltY,roofZ-frontZ);
  // 风挡中央向前弓，边缘压低。玻璃和窗框沿同一条轮廓拼合。
  const contour=(edge,bottom,upper,corner)=>{
    const point=(side,t,cut=0)=>{
      const w=lerp(beltW,roofW,t);
      const bow=side===0?1:0;
      return [side*(w-edge-cut),lerp(beltY,roofY,t)-t*(1-bow)*.021,
        lerp(frontZ,roofZ,t)+bow*lerp(.158,.067,t)];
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
  const screen=glass.clone();
  screen.transparent=true;
  screen.opacity=.53;
  screen.depthWrite=false;
  carFacets(parent,pane,screen).castShadow=false;
}

function buildConvertibleCabin(parent,shape,trim,glass){
  const [back,cowl,w]=shape.cockpit;
  const [beltY,beltW,frontZ,roofY,roofW,roofZ]=shape.windscreen;
  const rearY=shape.cabin[0][5];
  const rim=[[-w,rearY,back],[w,rearY,back],[w,beltY,cowl],[-w,beltY,cowl]];
  const floor=rim.map(([x,,z])=>[x,.485,z]);
  const tub=[];
  carQuad(tub,floor[3],floor[2],floor[1],floor[0]);
  for(let i=0;i<rim.length;i++){
    const next=(i+1)%rim.length;
    carQuad(tub,rim[next],rim[i],floor[i],floor[next]);
  }
  // 折叠软顶与仪表台封住开口两端，防滚架底座埋入座椅后方。
  const shelf=back+.164;
  carQuad(tub,rim[1],rim[0],[-w,rearY-.018,shelf],[w,rearY-.018,shelf]);
  carQuad(tub,[-w,beltY-.024,cowl-.182],rim[3],rim[2],[w,beltY-.024,cowl-.182]);
  carFacets(parent,tub,trim);
  const cabin=new T.Group();
  cabin.userData.hideInHoodView=true;
  parent.add(cabin);
  buildFramedWindscreen(cabin,[beltW,beltY-.006,frontZ],[roofW,roofY,roofZ],shape.windscreenFrame,trim,glass);
  const {loft,panel,finish}=vehicleParts(cabin);
  for(const side of [-1,1]){
    const x=side*.30;
    const seat=(y,half,z)=>[
      [x-half,y,z],[x+half,y,z],[x+half,y,z-.089],[x-half,y,z-.089]
    ];
    const top=seat(shape.hoop?1.045:.994,.103,shape.seat-.189);
    loft(trim,[seat(.475,.184,shape.seat-.075),seat(.866,.171,shape.seat-.161),top],false);
    panel(trim,top);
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

function buildStiAero(parent,shape,paint,grille){
  // 进气口下缘和后缘贴合挡风玻璃前方的机盖平面。
  const [,[za,,ya],[zb,,yb]]=shape.body;
  const hood=z=>lerp(ya,yb,(z-za)/(zb-za));
  const front=1.618,base=hood(front),back=1.14;
  const left=[-.353,base,front],right=[.353,base,front];
  const tl=[-.297,base+.091,front],tr=[.297,base+.091,front];
  const bl=[-.251,hood(back),back],br=[.251,hood(back),back];
  const paintFaces=[];
  carQuad(grille,left,right,tr,tl);
  carQuad(paintFaces,tl,tr,br,bl);
  paintFaces.push(...left,...tl,...bl,...right,...br,...tr);
  carFacets(parent,paintFaces,paint);

  // 两侧支座从行李厢向外、向后展开，翼面中段微微拱起。
  const wing=new T.Group();
  wing.userData.hideInHoodView=true;
  parent.add(wing);
  const {loft,finish}=vehicleParts(wing);
  const mounts=[[1.011,.558,.069,-2.246,-1.923],[1.101,.59,.054,-2.205,-1.964],
    [1.311,.706,.053,-2.342,-2.128]];
  for(const side of [-1,1]){
    loft(paint,mounts.map(([y,x,w,rear,front])=>[
      [side*x-w,y,front],[side*x+w,y,front],[side*x+w,y,rear],[side*x-w,y,rear]
    ]));
  }
  loft(paint,[-.763,-.355,.355,.763].map(x=>{
    const h=Math.abs(x)>.5?1.31:1.36;
    return [[x,h-.018,-2.35],[x,h+.026,-2.35],[x,h+.008,-2.115],[x,h-.031,-2.115]];
  }));
  finish();
}

function buildCarDetails(parent,type,shape,paint,trim,head,tail,roof){
  const {body,sill,bumperInset=0,frontInset=bumperInset,frontSill=sill}=shape;
  const [rear]=body[0];
  const bumper=shape.rearProfile?.plan?.bumper;
  const headlights=[],taillights=[],grille=[];
  const rect=(x,y,w,h)=>[
    [x-w/2,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x-w/2,y+h/2]
  ];
  const circle=(x,y,r,count)=>Array.from({length:count},(_,i)=>{
    const angle=i*Math.PI*2/count;
    return [x+r*Math.cos(angle),y+r*Math.sin(angle)];
  });
  const panel=(vertices,points)=>{
    for(let i=1;i<points.length-1;i++)vertices.push(...points[0],...points[i],...points[i+1]);
  };

  // 灯面沿保险杠的平面投影，留出很小的间距，避免和车身重叠闪烁。
  const endPanel=(vertices,outline,isFront,offset=.007)=>{
    const [z,,top]=isFront?body.at(-1):body[0];
    const lower=isFront?frontSill:sill;
    const inset=isFront?frontInset:bumperInset;
    const direction=isFront?1:-1;
    const points=outline.map(([x,y])=>{
      if(!isFront&&shape.cockpit)return carEndPoint(shape,false,x,y,offset);
      if(!isFront&&shape.rearProfile)return carTailPoint(shape,x,y,offset);
      return [x,y,(isFront?carNoseZ(shape,z,y):z)+direction*(offset-inset*(top-y)/(top-lower))];
    });
    if(!isFront)points.reverse();
    panel(vertices,points);
  };
  function rearPlate(y,w,h){
    const start=grille.length;
    endPanel(grille,rect(0,y,w,h),false);
    for(let i=start+2;i<grille.length;i+=3)grille[i]+=shape.rearProfile.recess;
  }
  const endPair=(vertices,outline,isFront,offset)=>{
    endPanel(vertices,outline,isFront,offset);
    endPanel(vertices,outline.map(([x,y])=>[-x,y]).reverse(),isFront,offset);
  };
  const lightPair=(outline,isFront,offset)=>endPair(isFront?headlights:taillights,outline,isFront,offset);
  const rectLights=(x,y,w,h,isFront)=>lightPair(rect(x,y,w,h),isFront);
  const roundLights=(x,y,r,isFront,offset)=>lightPair(circle(x,y,r,12),isFront,offset);
  const splitGrille=(inner,outer,bottom,top,taper)=>{
    const outline=[[inner,bottom],[outer-taper,bottom],[outer,bottom+(top-bottom)*.68],
      [outer-.018,top],[inner+.012,top]];
    endPanel(grille,outline,true);
    endPanel(grille,outline.map(([x,y])=>[-x,y]).reverse(),true);
  };
  const hoodLights=(lens,offset=.007)=>{
    for(const side of [-1,1]){
      const points=lens.map(([x,z])=>[side*x,carHoodHeight(shape,z)+offset,z]);
      if(side>0)points.reverse();
      panel(headlights,points);
    }
  };
  const hoodRectLights=(x,z,w,d)=>hoodLights(rect(x,z,w,d));

  function darkPair(outline,front=true,offset){
    endPair(grille,outline,front,offset);
  }
  function mirrors(x,y,z,material=paint){
    for(const side of [-1,1]){
      carBox(parent,trim,.116,.041,.061,side*(x-.101),y-.018,z);
      carBox(parent,material,.155,.081,.112,side*x,y,z).rotation.y=-side*.17;
    }
  }
  // 镜壳随外缘向后收，镜托从侧窗根部伸入壳内，两侧共用一组截面。
  function doorMirrors(x,y,z,material=paint,height=1){
    const housing=[];
    for(const side of [-1,1]){
      const base=shape.cabin[0][1]-(shape.cockpit?0:.045);
      const p=(u,v,w)=>[side*u,y+v*height,z+w];
      const face=(out,points)=>panel(out,side>0?points:points.reverse());
      const root=shape.cockpit?shape.cabin[0][0]-y-.034:-.05;
      const mount=[p(base,root,-.023),p(base,root,.075),p(base,root+.075,.052)];
      const stem=p(x-.035,-.016,.013);
      for(let i=0;i<3;i++)face(grille,[stem,mount[i],mount[(i+1)%3]]);
      const inner=[p(x-.083,-.048,-.039),p(x-.083,.037,-.019),p(x-.083,.047,.083),p(x-.083,-.043,.068)];
      const outer=[p(x+.089,-.024,-.075),p(x+.089,.049,-.062),p(x+.089,.043,.025),p(x+.089,-.022,.034)];
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        face(i===0?grille:housing,[inner[i],inner[j],outer[j],outer[i]]);
      }
      face(housing,inner.reverse());
      face(housing,outer);
    }
    carFacets(parent,housing,material);
  }
  function hoodPanel(outline){
    panel(grille,outline.map(([x,z])=>[x,carHoodHeight(shape,z)+.006,z]).reverse());
  }

  // Each station gives the half-width and the two edges of a single lamp
  // or grille. Follow the corner onto the wing using the shell's own taper.
  // 正面给半宽，绕到翼子板后给纵向位置。第四列可指定上角的对应坐标，
  // 让灯罩与格栅共用斜边，也让灯眉顺着前围后倾。
  function utilityStrip(out,stations,front=true,side=[]){
    const rows=stations.map(([x,low,high,topX=x])=>[
      utilityEnd(shape,front,x,low,.007),utilityEnd(shape,front,topX,high,.007)
    ]);
    for(const [j,[z,low,high,topZ=z]] of side.entries()){
      const x=shape.flank+.007+j*.006;
      rows.push([[x,low,z],[x,high,topZ]]);
    }
    for(let j=1;j<rows.length;j++){
      const [a,b]=rows[j-1],[c,d]=rows[j];
      const quad=front?[a,c,d,b]:[a,b,d,c];
      carQuad(out,...quad);
      const reflect=([x,y,z])=>[-x,y,z];
      carQuad(out,...[quad[0],quad[3],quad[2],quad[1]].map(reflect));
    }
  }

  function bumperStrip(vertices,stations,front=true,offset=.006,flank=[]){
    const edge=front&&shape.noseEdge,dir=front?1:-1;
    const [z0,w0,h0]=front?body.at(-1):body[0];
    const [z1,w1,h1]=front?body.at(-2):body[1];
    const inset=front?frontInset:bumperInset,lower=front?frontSill:sill;
    const side=([x,low,high])=>{
      if(front&&shape.noseProfile)return [low,high].map(y=>shape.noseProfile.bumper&&y<shape.noseProfile.rows[1][0]?
        carBumperPoint(shape,x,y,offset):carEndPoint(shape,true,x,y,offset));
      if(!front&&shape.rearProfile)return [low,high].map(y=>carTailPoint(shape,x,y,offset));
      let z=z0,h=h0,k=0;
      if(edge){
        const i=edge.findIndex(([w],i)=>i>0&&x<=w);
        const [xa,za]=edge[i-1],[xb,zb]=edge[i];
        z=lerp(za,zb,(x-xa)/(xb-xa));
        h=carHoodHeight(shape,z-(shape.noseSlope?.[1]??0));
      }else if(x>w0){
        k=(x-w0)/(w1-w0);
        z=lerp(z0,z1,k);
        h=lerp(h0,h1,k);
      }
      return [low,high].map(y=>[
        x===0?0:carBodySideWidth(x,h,y,shape.sideTaper)+offset*x,
        y,(front?carNoseZ(shape,z,y):z)+dir*(offset-(1-k)*inset*(h0-y)/(h0-lower))
      ]);
    };
    const points=stations.map(side);
    // 转角后用 [纵向位置, 下沿, 上沿] 描出翼子板上的灯形。灯面略向外拱，避免与侧板重叠。
    for(const [z,low,high] of flank){
      const crown=offset+(shape.flankProfile?.004:.012)*Math.abs(z-z1);
      points.push([low,high].map(y=>[carBodySideWidth(w1,h1,y,shape.sideTaper)+crown,y,z]));
    }
    const mirror=([x,y,z])=>[-x,y,z];
    for(let i=1;i<points.length;i++){
      const [a,b]=points[i-1],[c,d]=points[i];
      if((shape.cockpit||shape.noseProfile)&&i===1&&a[0]===0&&
        a[1]===c[1]&&b[1]===d[1]&&a[2]===c[2]&&b[2]===d[2]){
        // 贯穿中央平面的开口用一整块四边形。
        if(front)carQuad(vertices,mirror(c),c,d,mirror(d));
        else carQuad(vertices,mirror(c),mirror(d),d,c);
        continue;
      }
      const q=front?[a,c,d,b]:[a,b,d,c];
      carQuad(vertices,...q);
      // 转角处的四点不共面，左右灯要沿同一条对角线拆分。
      if(flank.length)carQuad(vertices,mirror(q[0]),mirror(q[3]),mirror(q[2]),mirror(q[1]));
      else carQuad(vertices,...q.reverse().map(mirror));
    }
  }
  // 沿保险杠肩线拆面，灯罩跨越多段车鼻折线。
  const noseStrip=(vertices,stations)=>{
    const lower=[],upper=[];
    for(const [x,low,high] of stations){
      const i=shape.noseEdge.findIndex(([w],j)=>j>0&&x<=w);
      const [xa,za]=shape.noseEdge[i-1],[xb,zb]=shape.noseEdge[i];
      const z=lerp(za,zb,(x-xa)/(xb-xa));
      const seam=clamp(carHoodHeight(shape,z)-shape.noseSlope[0],low,high);
      lower.push([x,low,seam]);
      upper.push([x,seam,high]);
    }
    const facets=[];
    bumperStrip(facets,lower);
    bumperStrip(facets,upper);
    // 肩线落在灯罩外时，上下边会重合，跳过零面积三角形。
    for(let i=0;i<facets.length;i+=9){
      const repeated=(j,k)=>facets[j]===facets[k]&&facets[j+1]===facets[k+1];
      if(repeated(i,i+3)||repeated(i+3,i+6)||repeated(i,i+6))continue;
      vertices.push(...facets.slice(i,i+9));
    }
  };
  function colouredStrip(color,stations,front=true,offset=.012){
    const vertices=[];
    bumperStrip(vertices,stations,front,offset);
    carFacets(parent,vertices,new T.MeshStandardMaterial({color,roughness:.52})).castShadow=false;
  }

  // 前后灯和漆面共用三维边沿，左右两侧沿同一条对角线剖分。
  const lampStrip=(out,rows,front)=>{
    const mirror=([x,y,z])=>[-x,y,z];
    for(let i=1;i<rows.length;i++){
      const [a,b]=rows[i-1],[c,d]=rows[i];
      const q=front?[a,c,d,b]:[a,b,d,c];
      carQuad(out,...q);
      carQuad(out,mirror(q[0]),mirror(q[3]),mirror(q[2]),mirror(q[1]));
    }
  };
  if(shape.noseProfile)lampStrip(headlights,carEndLamps(shape,true),true);
  if(shape.cockpit)lampStrip(taillights,carEndLamps(shape,false),false);
  switch(type){
    case 's2000':
      // AP1 前期的下进气口两肩较高，尾灯内角贴着行李厢盖收窄。
      bumperStrip(grille,[[0,.248,.446],[.302,.248,.446],[.366,.263,.441],[.419,.353,.413]]);
      bumperStrip(grille,[[.505,.266,.285],[.548,.26,.361],[.596,.257,.362],[.674,.252,.364],[.708,.285,.353]]);
      endPanel(grille,rect(0,.506,.354,.156),false);
      doorMirrors(.853,.942,.061);
      break;
    case 'na8': {
      // 翻灯后缘插入机盖，前脸嵌一盏圆灯，机盖上方只保留车色盖板。
      const covers=[];
      for(const side of [-1,1]){
        const x=side*.493,z=1.753,back=1.523;
        const y=carHoodHeight(shape,z)-.019,h=carHoodHeight(shape,back)-.005;
        const a=[x-.136,h,back],b=[x+.136,h,back];
        const c=[x+.136,y,z],d=[x-.136,y,z];
        const e=[x-.129,y+.229,z-.023],f=[x+.129,y+.229,z-.023];
        const g=[x-.128,y+.249,z-.019],j=[x+.128,y+.249,z-.019];
        carQuad(covers,a,g,j,b);
        carQuad(covers,e,f,j,g);
        covers.push(...a,...e,...g,...b,...j,...f);
        carQuad(grille,d,c,f,e);
        grille.push(...a,...d,...e,...b,...f,...c);
        panel(headlights,circle(x,y+.124,.095,12).map(([lx,ly])=>[lx,ly,z+.005-(ly-y)*.023/.229]));
      }
      carFacets(parent,covers,paint);
      bumperStrip(grille,[[0,.247,.365],[.273,.256,.365],[.321,.273,.365],[.379,.304,.346]]);
      endPanel(grille,rect(0,.603,.334,.143),false);
      doorMirrors(.827,.843,.126);
      break;
    }
    case 'nb1':
    case 'nb8':
      if(type==='nb1'){
        bumperStrip(grille,[[0,.245,.387],[.213,.259,.387],[.362,.29,.387],[.418,.312,.384],[.441,.332,.367]]);
      }else{
        bumperStrip(grille,[[0,.252,.431],[.213,.252,.431],[.321,.267,.43],[.392,.35,.42],[.414,.381,.404]]);
        bumperStrip(grille,[[.483,.309,.334],[.561,.272,.393],[.63,.284,.395],[.672,.323,.368]]);
      }
      endPanel(grille,rect(0,.677,.34,.155),false);
      doorMirrors(.817,.89,.039,paint,1.08);
      break;
    case 'nc1':
    case 'nc':
      if(type==='nc1'){
        bumperStrip(grille,[[0,.312,.486],[.27,.312,.486],[.348,.342,.469],[.384,.374,.439]]);
        bumperStrip(grille,[[.514,.38,.421],[.55,.342,.46],[.606,.344,.457],[.644,.381,.417]]);
      }else{
        bumperStrip(grille,[[0,.225,.505],[.27,.225,.505],[.381,.296,.483],[.458,.423,.47]]);
        bumperStrip(grille,[[.518,.332,.355],[.55,.299,.44],[.691,.296,.453],[.743,.338,.386]]);
      }
      endPanel(grille,rect(0,.696,.36,.151),false);
      doorMirrors(.862,.918,.109);
      break;
    case 'nd':
      bumperStrip(grille,[[0,.244,.476],[.31,.244,.476],[.419,.301,.46],[.489,.398,.438]]);
      bumperStrip(grille,[[.539,.277,.297],[.61,.28,.381],[.704,.282,.312]]);
      endPanel(grille,rect(0,.407,.376,.121),false);
      doorMirrors(.878,.886,.054,trim);
      break;
    case 'gti7':
      endPanel(grille,rect(0,.613,.954,.126),true);
      bumperStrip(headlights,[[.487,.591,.663],[.731,.583,.688],[.841,.616,.708]]);
      colouredStrip(0xbe1929,[[0,.563,.581],[.477,.563,.581]]);
      bumperStrip(grille,[[0,.228,.434],[.477,.228,.434],[.582,.409,.434]]);
      bumperStrip(taillights,[[.345,.813,.855],[.418,.782,.914],[.766,.749,.929],[.889,.74,.755]],false);
      endPanel(grille,rect(0,.422,.448,.116),false);
      mirrors(.921,.961,.79);
      break;
    case 'prado14':
      for(let i=-2;i<=2;i++)endPanel(grille,[[i*.165-.058,.612],[i*.165+.058,.612],
        [i*.165+.068,.948],[i*.165-.068,.948]],true);
      lightPair([[.438,.723],[.729,.703],[.828,.946],[.464,.919]],true);
      lightPair([[.641,.554],[.699,.545],[.726,.728],[.622,.744]],true);
      endPanel(grille,rect(0,.453,1.057,.126),true);
      darkPair(rect(.682,.416,.179,.144));
      lightPair([[.632,.668],[.805,.679],[.834,1.126],[.672,1.131]],false);
      endPanel(grille,rect(0,.828,.417,.132),false);
      for(const side of [-1,1]){
        carBox(parent,trim,.164,.061,1.888,.872*side,.302,0);
        carBox(parent,trim,.052,.047,2.385,.643*side,1.842,-.801);
      }
      mirrors(.981,1.227,.791);
      break;
    case 'evo3':
      rectLights(.551,.563,.399,.132,true);
      endPanel(grille,rect(0,.561,.626,.128),true);
      endPanel(grille,rect(0,.314,.854,.258),true);
      darkPair([[.467,.186],[.705,.188],[.682,.458],[.514,.458]]);
      roundLights(.59,.331,.098,true,.016);
      for(const sign of [-1,1])for(let j=0;j<3;j++)hoodPanel(rect(sign*.224,1.786+.065*j,.296,.045));
      lightPair([[.314,.691],[.717,.671],[.751,.839],[.342,.824]],false);
      endPanel(grille,rect(0,.74,.568,.14),false);
      mirrors(.871,.935,.656);
      break;
    case 'e60535d':
      // E60 LCI：双肾上沿与灯眉齐平，单色灯罩的下沿近水平。
      noseStrip(grille,[[.022,.566,.651],[.049,.53,.681],[.223,.53,.681],
        [.289,.55,.678],[.339,.594,.666],[.355,.623,.65]]);
      noseStrip(headlights,[[.457,.558,.566],[.532,.56,.661],[.59,.561,.674],
        [.764,.567,.708],[.807,.58,.726],[.83,.61,.734],[.844,.697,.748]]);
      bumperStrip(grille,[[0,.234,.365],[.361,.234,.365],[.423,.258,.365],[.509,.341,.361]]);
      bumperStrip(grille,[[.565,.251,.27],[.642,.255,.352],[.764,.272,.366],[.812,.323,.351]]);
      bumperStrip(taillights,[[.436,.76,.77],[.48,.76,.862],[.521,.76,.905],
        [.589,.76,.938],[.66,.77,.955],[.692,.805,.964],[.732,.88,.97],[.782,.96,.974]],false);
      endPanel(grille,rect(0,.831,.509,.112),false);
      // 车窗三角区向外伸出镜托，镜壳外缘向后收窄。
      for(const side of [-1,1]){
        const stem=[.853*side,1.04,.61],mount=[];
        const foot=[[.716*side,.982,.565],[.716*side,.982,.68],[.716*side,1.066,.665],[.716*side,1.066,.59]];
        for(let i=0;i<4;i++){
          const a=foot[i],b=foot[(i+1)%4];
          mount.push(...stem,...(side>0?b:a),...(side>0?a:b));
        }
        carFacets(parent,mount,trim);
        carBox(parent,paint,.157,.086,.112,side*.9,1.059,.61).rotation.set(0,-side*.21,side*.065);
      }
      break;
    case 'e46330ci':
    case 'e46330cd':
      if(type==='e46330ci'){
        // 前期双门窄双肾和一体式下进气口。
        bumperStrip(grille,[[.016,.578,.681],[.057,.553,.707],[.223,.559,.708],[.269,.577,.695],[.28,.659,.677]]);
        bumperStrip(grille,[[0,.268,.311],[.268,.268,.311],[.378,.27,.41],[.458,.275,.41],[.638,.321,.382]]);
      }else{
        // 改款双肾更宽，下进气口分为三段。
        bumperStrip(grille,[[.013,.588,.669],[.047,.562,.701],[.253,.568,.701],[.29,.674,.685]]);
        bumperStrip(grille,[[0,.263,.395],[.273,.263,.395],[.394,.272,.391]]);
        bumperStrip(grille,[[.438,.276,.387],[.596,.277,.383],[.659,.29,.317]]);
      }
      // 两款双门共用带内侧台阶的灯壳，后期 LED 排列在单色灯面上省略。
      bumperStrip(taillights,[[.352,.72,.746],[.393,.705,.835],[.518,.705,.835],
        [.552,.705,.9],[.675,.705,.891],[.728,.705,.817],[.753,.713,.759]],false,.002);
      rearPlate(.764,.519,.116);
      // E46 后杠下部的窄饰条，两端顺着车身转角收口。
      bumperStrip(grille,[[0,.365,.408],[bumper.flat,.365,.408],
        [bumper.bend,.365,.408],[.685,.373,.404]],false);
      doorMirrors(.884,.998,.459);
      break;
    case 'e82135i':
      bumperStrip(grille,[[.014,.592,.704],[.047,.572,.745],[.252,.576,.746],[.326,.692,.711]]);
      bumperStrip(grille,[[0,.259,.395],[.28,.259,.395],[.376,.272,.39]]);
      bumperStrip(grille,[[.414,.266,.393],[.533,.267,.401],[.692,.299,.381]]);
      bumperStrip(taillights,[[.398,.703,.718],[.449,.703,.818],[.486,.703,.833],
        [.577,.703,.85],[.606,.705,.893],[.66,.704,.903],
        [.747,.719,.884],[.762,.823,.851]],false);
      rearPlate(.787,.517,.119);
      bumperStrip(grille,[[0,.241,.357],[bumper.flat,.241,.357],
        [bumper.bend,.248,.345],[.626,.258,.284]],false);
      doorMirrors(.856,1.04,.417);
      break;
    case 'e87120i':
      noseStrip(grille,[[.016,.508,.612],[.033,.472,.644],[.075,.459,.65],
        [.235,.459,.652],[.276,.475,.65],[.311,.584,.631],[.313,.601,.619]]);
      noseStrip(headlights,[[.347,.561,.608],[.386,.511,.641],[.466,.494,.652],
        [.56,.51,.669],[.619,.498,.678],[.701,.517,.678],[.776,.564,.665],[.822,.618,.643]]);
      bumperStrip(grille,[[0,.244,.376],[.279,.244,.376],[.33,.265,.376],[.402,.361,.376]]);
      bumperStrip(grille,[[.464,.302,.337],[.5,.276,.35],[.56,.276,.356],[.674,.291,.364],[.697,.313,.351]]);
      bumperStrip(taillights,[[.46,.686,.739],[.503,.667,.862],[.587,.666,.894],[.694,.679,.899],
        [.755,.699,.876],[.819,.732,.849],[.856,.778,.811]],false);
      endPanel(grille,rect(0,.496,.422,.112),false);
      carBox(parent,paint,1.275,.037,.15,0,1.382,-1.596);
      mirrors(.892,.969,.512);
      break;
    case 'cl7':
      // 后期 Euro-R 的盾形中网和两侧独立的雾灯开口。
      bumperStrip(grille,[[0,.544,.708],[.22,.582,.708],[.339,.695,.708]]);
      bumperStrip(grille,[[0,.278,.421],[.235,.278,.421],[.398,.302,.419],[.443,.407,.419]]);
      bumperStrip(grille,[[.474,.321,.365],[.558,.298,.419],[.695,.315,.417]]);
      // 尾灯下沿在同一高度收尖，侧板上的斜线从尖角继续向下。
      bumperStrip(taillights,[[.307,.915,.919],[.352,.8,.919],[.517,.8,.919],[.692,.8,.919],
        [.733,.8,.898],[.804,.8,.802]],false,.002);
      rearPlate(.829,.335,.132);
      // Euro-R 后裙在排气口上方有一道折边，中央下沿向车底收起。
      bumperStrip(grille,[[0,.223,.266],[bumper.flat,.223,.266],[.45,.223,.25]],false);
      endPair(grille,circle(.562,.255,.038,6),false,.013);
      doorMirrors(.914,1.032,.624);
      break;
    case 'dc5':
      endPanel(grille,[[-.268,.607],[-.193,.546],[0,.512],[.193,.546],[.268,.607]],true);
      bumperStrip(headlights,[[.292,.521,.532],[.381,.482,.592],[.428,.486,.612],
        [.505,.517,.644],[.59,.483,.668],[.694,.51,.692],[.758,.54,.691],[.795,.578,.666]]);
      bumperStrip(grille,[[0,.203,.339],[.291,.203,.338],[.455,.21,.331],[.474,.309,.326]]);
      bumperStrip(grille,[[.531,.244,.298],[.558,.212,.326],[.59,.213,.33],[.659,.234,.321],[.679,.263,.29]]);
      bumperStrip(taillights,[[.312,.715,.73],[.376,.715,.837],[.439,.699,.847],[.51,.722,.849],
        [.601,.69,.851],[.672,.721,.85],[.748,.732,.844],[.832,.733,.763]],false);
      endPanel(grille,rect(0,.48,.367,.147),false);
      mirrors(.867,.967,.592);
      break;
    case 'eg6':
      bumperStrip(headlights,[[.278,.49,.519],[.36,.489,.586],[.675,.492,.606],[.798,.517,.564]]);
      endPanel(grille,[[-.36,.367],[-.335,.218],[.335,.218],[.36,.367]],true);
      bumperStrip(taillights,[[.323,.668,.795],[.714,.662,.805],[.823,.685,.747]],false);
      endPanel(grille,rect(0,.733,.362,.144),false);
      carBox(parent,paint,1.247,.041,.173,0,1.299,-1.506).rotation.x=-.098;
      mirrors(.86,.875,.713);
      break;
    case 'r53': {
      // 圆灯和机盖折面共享边界。
      bumperStrip(grille,[[0,.491,.631],[.284,.491,.625],[.373,.491,.572],[.427,.491,.504]]);
      bumperStrip(grille,[[0,.235,.378],[.288,.235,.378],[.421,.288,.373]]);
      // 机盖进气口向前开，后缘落回机盖。
      const scoop=[];
      const lip=[.224,.919,1.374],foot=[.255,.861,1.386],back=[.17,.907,1.045];
      bumperStrip(scoop,[[0,.523,.54],[.373,.523,.54]],true,.01);
      bumperStrip(scoop,[[0,.572,.588],[.326,.572,.588]],true,.01);
      const flip=([x,y,z])=>[-x,y,z];
      carQuad(scoop,flip(lip),lip,back,flip(back));
      scoop.push(...foot,...back,...lip,...flip(lip),...flip(back),...flip(foot));
      carQuad(grille,flip(foot),foot,lip,flip(lip));
      carFacets(parent,scoop,paint);
      bumperStrip(taillights,[[.565,.61,.644],[.583,.591,.727],[.61,.59,.799],
        [.636,.59,.833],[.672,.59,.833],[.695,.591,.799],[.706,.61,.632]],false);
      endPanel(grille,rect(0,.723,.466,.133),false);
      bumperStrip(grille,[[.132,.234,.329],[.318,.234,.329],[.547,.234,.329],[.619,.274,.324]],false);
      // 排气管插入后杠，保留两根独立的六边形尾口。
      for(const side of [-1,1]){
        const tube=circle(side*.057,.212,.047,6);
        const tip=tube.map(([x,y])=>[x,y,rear-.008]);
        const root=tube.map(([x,y])=>[x,y,rear+.095]);
        for(let i=0;i<tube.length;i++){
          const j=(i+1)%tube.length;
          carQuad(grille,tip[i],tip[j],root[j],root[i]);
        }
        panel(grille,tip.reverse());
      }
      carBox(parent,roof,1.054,.034,.225,0,1.371,-1.296).rotation.x=.062;
      doorMirrors(.879,.981,.427,roof);
      break;
    }
    case 'c6z06':
      hoodRectLights(.59,2.02,.21,.25);
      for(const x of [.41,.62])roundLights(x,.745,.078,false);
      endPanel(grille,rect(0,.53,.42,.165),false);
      endPanel(grille,[[-.69,.18],[.69,.18],[.61,.34],[-.61,.34]],false);
      endPanel(taillights,rect(0,.818,.34,.018),false);
      for(const side of [-1,1])carBox(parent,trim,.17,.081,.12,.948*side,.87,.46);
      carBox(parent,trim,1.58,.035,.12,0,.884,-2.156);
      break;
    case 'a3rally':
      endPanel(grille,[[-.36,.414],[.36,.414],[.49,.665],[-.49,.665]],true);
      rectLights(.615,.686,.25,.058,true);
      rectLights(.602,.750,.287,.080,false);
      break;
    case 'e90':
    case 'e90323':
    case 'f45tourer':
    case 'f458italia':
    case 'f458speciale':
    case 'm3g80': {
      const mesh=shape.mesh;
      carMeshPart(mesh,'head',headlights);
      carMeshPart(mesh,'tail',taillights);
      carMeshPart(mesh,'accent',grille);
      if(mesh.housing)carFacets(parent,carMeshPart(mesh,'housing'),paint).name='Mirror housings';
      if(mesh.metal){
        const metal=new T.MeshStandardMaterial({color:0x939ea5,roughness:.4,metalness:.58});
        carFacets(parent,carMeshPart(mesh,'metal'),metal).castShadow=false;
      }
      // Speciale 的条纹按机盖、车顶和尾盖的折线分面。车顶条纹随顶板隐藏。
      if(mesh.blue)for(const [part,roofPart,color] of [['blue','roofBlue',0x244178],['white','roofWhite',0xf1eee4]]){
        const material=new T.MeshStandardMaterial({color,roughness:.52});
        carFacets(parent,carMeshPart(mesh,part),material).castShadow=false;
        const stripe=carFacets(parent,carMeshPart(mesh,roofPart),material);
        stripe.castShadow=false;
        stripe.userData.hideInHoodView=true;
        stripe.name='Roof stripe';
      }
      carFacets(parent,carMeshPart(mesh,'grille'),new T.MeshStandardMaterial({color:0x0b1016,roughness:.78})).castShadow=false;
      const mirrorFace=new T.MeshStandardMaterial({color:0x667785,metalness:.5,roughness:.26});
      carFacets(parent,carMeshPart(mesh,'mirror'),mirrorFace).name='Mirror glass';
      break;
    }
    case 'x6mf96': {
      for(const front of [true,false]){
        const rows=x6LampRows(shape,front);
        const out=front?headlights:taillights;
        for(let i=1;i<rows.length;i++){
          const [a,b]=rows[i-1],[c,d]=rows[i];
          carLampPanel(out,[a,c,d,b],front);
        }
      }
      const inset=(outline,front)=>{
        const points=outline.map(([x,y])=>utilityEnd(shape,front,x,y,.004));
        carLampPanel(grille,points,front);
      };
      inset([[.012,.627],[.348,.627],[.453,.758],[.384,.931],[.064,.931],[.012,.867]],true);
      panel(grille,[[-.458,.312],[.458,.312],[.458,.581],[-.458,.581]].map(([x,y])=>utilityEnd(shape,true,x,y,.004)));
      inset([[.458,.312],[.582,.388],[.458,.581]],true);
      inset([[.564,.6],[.807,.6],[.807,.731]],true);
      inset([[.564,.6],[.807,.6],[.807,.344],[.735,.344]],true);
      inset([[.807,.344],[.92,.364],[.928,.6],[.807,.6]],true);
      inset([[.807,.6],[.928,.6],[.919,.758],[.807,.731]],true);
      const bar=(x,low,high)=>panel(grille,rect(0,(low+high)/2,2*x,high-low)
        .map(([u,y])=>utilityEnd(shape,false,u,y,.004)).reverse());
      bar(.218,.624,.75);
      bar(.218,.319,.504);
      inset([[.218,.319],[.795,.319],[.795,.46],[.439,.504],[.218,.504]],false);
      inset([[.84,.812],[.908,.812],[.894,.605],[.848,.664]],false);
      inset([[.84,.812],[.908,.812],[.84,.907]],false);
      const pipes=[];
      for(const x of [.583,.716])carLampPanel(pipes,circle(x,.389,.053,6)
        .map(([u,y])=>utilityEnd(shape,false,u,y,.009)),false);
      carFacets(parent,pipes,new T.MeshStandardMaterial({color:0x05070b,roughness:.82})).castShadow=false;
      // 前翼子板通风口落在轮眉与车门之间。
      for(const side of [-1,1]){
        const vent=[[.943,.775],[.809,.57],[.721,.557],[.871,.775]].map(([z,y])=>[side*(shape.flank+.003),y,z]);
        panel(grille,side>0?vent:vent.reverse());
      }
      // 内外两圈等比收分，让镜面和壳顶各自共面。三角镜座从窗框伸进镜壳。
      const housing=[];
      for(const sign of [-1,1]){
        const mount=[[.802,1.156,.512],[.802,1.156,.615],[.802,1.204,.588]];
        const stem=[.966,1.205,.536];
        const face=(out,...points)=>panel(out,sign>0?points:points.map(([x,y,z])=>[-x,y,z]).reverse());
        for(let i=0;i<3;i++)face(grille,stem,mount[i],mount[(i+1)%3]);
        const section=(x,y,z,r)=>[[-.066,-.061],[.066,-.04],[.048,.063],[-.066,.047]]
          .map(([v,w])=>[x,y+r*v,z+r*w]);
        const inner=section(.921,1.229,.552,1),outer=section(1.104,1.237,.507,.8);
        for(let i=0;i<4;i++){
          const j=(i+1)%4;
          face(i===0?grille:housing,inner[i],inner[j],outer[j],outer[i]);
        }
        face(housing,...inner.reverse());
        face(housing,...outer);
      }
      carFacets(parent,housing,paint);
      break;
    }
    case 'taycan':
      rectLights(.527,.423,.215,.055,true);
      endPanel(taillights,rect(0,body[0][2]-.045,1.44,.030),false);
      break;
    case 'broncoraptor': {
      endPanel(grille,rect(0,.849,1.68,.292),true);
      roundLights(.654,.847,.122,true,.012);
      rectLights(.754,.875,.107,.224,false);
      const {radius,width}=factoryWheel(CAR_SPECS.broncoraptor,1);
      const spare=carMesh(parent,new T.CylinderGeometry(radius,radius,width,DRIVING_WHEEL_SEGMENTS),trim);
      spare.position.set(0,.90,rear-shape.spareDepth+width/2);
      spare.rotation.x=Math.PI/2;
      break;
    }
    case 'wrxsti':
      endPanel(grille,[[-.396,.636],[-.324,.478],[.324,.478],[.396,.636],[.327,.676],[-.327,.676]],true);
      bumperStrip(headlights,[[.425,.535,.561],[.501,.543,.652],[.696,.571,.706],[.797,.608,.738],[.838,.702,.742]]);
      bumperStrip(grille,[[0,.212,.354],[.363,.212,.354],[.406,.212,.306],[.474,.214,.225]]);
      bumperStrip(grille,[[.53,.407,.425],[.61,.232,.451],[.696,.232,.468],[.782,.24,.459]]);
      bumperStrip(taillights,[[.404,.705,.733],[.457,.705,.866],[.642,.705,.936],[.767,.735,.932],[.848,.81,.929],[.858,.882,.90]],false);
      endPanel(grille,rect(0,.68,.401,.143),false);
      endPanel(grille,[[-.689,sill],[.689,sill],[.653,.339],[.311,.386],[-.311,.386],[-.653,.339]],false);
      mirrors(.888,1.012,.575);
      buildStiAero(parent,shape,paint,grille);
      break;
    case 'gtir': {
      bumperStrip(headlights,[[.36,.553,.7],[.736,.557,.701],[.827,.574,.685]]);
      bumperStrip(grille,[[0,.554,.697],[.344,.554,.697]]);
      bumperStrip(grille,[[0,.231,.426],[.37,.231,.426],[.405,.25,.416]]);
      bumperStrip(grille,[[.48,.254,.401],[.71,.254,.401]]);
      bumperStrip(taillights,[[.315,.649,.824],[.48,.649,.824],[.76,.649,.824],[.838,.672,.817]],false);
      bumperStrip(grille,[[0,.642,.83],[.303,.642,.83]],false);
      mirrors(.852,.927,.493);
      // Top-mounted intercooler scoop and the two flanking bonnet vents.
      carBox(parent,paint,.676,.104,.556,0,.826,1.331).rotation.x=-.035;
      carBox(parent,trim,.587,.067,.016,0,.834,1.61);
      const spoiler=new T.Group();
      parent.add(spoiler);
      spoiler.userData.hideInHoodView=true;
      carBox(spoiler,paint,1.396,.073,.36,0,1.396,-1.598).rotation.x=.123;
      for(const side of [-1,1]){
        carBox(parent,trim,.167,.017,.324,side*.484,.817,1.376).rotation.x=.052;
        carBox(spoiler,paint,.103,.157,.23,side*.622,1.314,-1.549).rotation.x=-.35;
        carBox(parent,paint,.056,.092,1.63,side*.824,.191,0);
      }
      break;
    }
    case 'ek9': {
      // EK9 前期灯罩贴着保险杠水平延伸，最高点在外半部，外缘绕过翼子板。
      bumperStrip(headlights,[[.354,.474,.504],[.425,.47,.585],[.552,.47,.632],
        [.665,.47,.65],[.727,.47,.643],[.793,.477,.599],[.819,.484,.533]]);
      bumperStrip(grille,[[0,.511,.58],[.252,.511,.58],[.305,.567,.58]]);
      bumperStrip(grille,[[0,.228,.364],[.305,.228,.364],[.514,.228,.364],[.552,.248,.335]]);
      // 竖灯下沿贴齐尾门折线，圆肩沿后翼子板收窄。
      bumperStrip(taillights,[[.572,.601,.736],[.586,.592,.825],[.625,.592,.881],
        [.677,.592,.903],[.723,.592,.899],[.766,.596,.856],[.791,.61,.775]],false,.007);
      bumperStrip(grille,[[0,.654,.786],[.188,.654,.786],[.207,.751,.786]],false);
      mirrors(.855,.886,.597);
      const spoiler=new T.Group();
      parent.add(spoiler);
      spoiler.userData.hideInHoodView=true;
      carBox(spoiler,paint,1.253,.045,.287,0,1.311,-1.365).rotation.x=-.046;
      for(const side of [-1,1]){
        carBox(spoiler,paint,.084,.084,.202,side*.575,1.266,-1.339).rotation.x=-.221;
        carBox(parent,paint,.05,.062,1.834,side*.807,.181,0);
      }
      break;
    }
    case 'fit01':
    case 'fit08':
    case 'fit14':
    case 'fit20': {
      const front=fitEnd(shape,true),back=fitEnd(shape,false);
      // u 横跨中线至翼子板四段，v 从下唇到风挡三段。灯角跟随机盖向后扫。
      function band(out,end,rows){
        const sign=end===front?1:-1;
        function point(u,v){
          const i=Math.min(3,Math.floor(u)),j=Math.min(2,Math.floor(v));
          // 按实际三角形插值，避免曲面转角处灯罩浮起。
          const a=end[j][i],b=end[j][i+1],c=end[j+1][i+1],d=end[j+1][i];
          const du=u-i,dv=v-j;
          const [x,y,z]=a.map((n,k)=>{
            const twist=n+c[k]-b[k]-d[k];
            return n+du*(b[k]-n)+dv*(d[k]-n)+twist*(sign>0?Math.min(du,dv):Math.max(0,du+dv-1));
          });
          const gap=out===grille?.009:sign<0?.012:.016;
          return [x+gap*(u/4)**4,y+gap*Math.min(1,Math.max(0,(v-1.7)*3)),z+sign*gap];
        }
        // 机盖前缘是锐折线，灯罩在这里分面，避免两端连线穿入车身。
        const split=out!==grille;
        for(let k=1;k<rows.length;k++){
          const [u,b,t]=rows[k-1],[v,c,d]=rows[k];
          const left=split?[b,clamp(2,b,t),t]:[b,t];
          const right=split?[c,clamp(2,c,d),d]:[c,d];
          for(let j=1;j<left.length;j++){
            const face=[point(u,left[j-1]),point(v,right[j-1])];
            if(right[j]!==right[j-1])face.push(point(v,right[j]));
            if(left[j]!==left[j-1])face.push(point(u,left[j]));
            if(face.length<3)continue;
            for(const side of [-1,1]){
              const pts=face.map(([x,y,z])=>[side*x,y,z]);
              panel(out,side===sign?pts:pts.reverse());
            }
          }
        }
      }
      const intake=rows=>band(grille,front,rows);
      const lamps=rows=>band(headlights,front,rows);
      const tails=rows=>band(taillights,back,rows);
      if(shape.fit==='GD'){
        lamps([[.94,1.81,1.92],[1.4,1.75,2.26],[2,1.66,2.48],[2.55,1.645,2.45],[3,1.72,2.3],[3.75,1.96,2.09]]);
        intake([[0,1.41,1.73],[.65,1.49,1.73],[.94,1.67,1.74]]);
        intake([[0,.38,.79],[1,.39,.765],[1.63,.46,.73],[1.87,.54,.65]]);
        tails([[1.38,1.86,2.68],[1.84,1.68,2.85],[2,1.69,2.875],[3,1.72,2.84],[3.83,1.88,2.55]]);
      }else if(shape.fit==='GE'){
        lamps([[.94,1.76,1.9],[1.45,1.71,2.24],[2,1.736,2.47],[3,1.85,2.55],[3.8,2.06,2.36]]);
        intake([[0,1.32,1.83],[.77,1.42,1.785],[.98,1.71,1.81]]);
        intake([[0,.2,1.09],[1,.21,1.04],[1.34,.25,.77],[1.56,.32,.43]]);
        intake([[1.85,.35,.72],[2,.31,.76],[3,.36,.85],[3.52,.5,.86]]);
        tails([[1.28,2.01,2.23],[1.68,1.73,2.72],[2,1.68,2.87],[3,1.695,2.82],[3.88,1.98,2.38]]);
      }else if(shape.fit==='GK'){
        lamps([[.91,1.67,1.91],[1.55,1.76,2.069],[2,1.797,2.144],[3,1.86,2.27],[3.88,2.04,2.21]]);
        intake([[0,1.13,1.99],[.69,1.16,1.947],[.916,1.42,1.69],[1.52,1.657,1.69]]);
        intake([[0,.13,.74],[.83,.14,.726],[1.44,.19,.29]]);
        intake([[1.33,.82,.887],[1.85,.33,.983],[2,.32,1.01],[3,.42,1.13],[3.42,.57,1.11]]);
        tails([[1.36,1.94,2.99],[2,1.81,3],[3,1.88,2.99],[3.96,2.49,2.61]]);
        const [z,y,x]=shape.roofline.at(-2);
        for(const side of [-1,1]){
          const edge=[[.566,1.05,-1.768],[.716,1.035,-1.751],
            [x+.006,y-.044,z+.045],[x-.044,y-.03,z+.047]];
          const pts=edge.map(([x,y,z])=>[side*x,y,z]);
          carQuad(taillights,...(side<0?pts:pts.reverse()));
        }
      }else{
        lamps([[.88,1.584,1.85],[1.15,1.414,2.14],[1.74,1.38,2.403],[2,1.41,2.445],[2.79,1.54,2.417],[3.45,1.81,2.263],[3.85,2.04,2.12]]);
        intake([[0,1.32,1.49],[.71,1.34,1.48],[.97,1.49,1.54]]);
        intake([[0,.14,.84],[1,.15,.813],[1.48,.21,.48],[1.65,.265,.352]]);
        intake([[1.85,.38,.75],[2,.33,.86],[3,.32,.94],[3.34,.36,.79]]);
        tails([[.66,2.34,2.55],[1,2.23,2.63],[1.65,2.03,2.805],[2,2.03,2.82],[3,2.18,2.812],[3.9,2.43,2.59]]);
      }
      const plate=shape.fit==='GR'?1.19:1.59;
      band(grille,back,[[0,plate-.20,plate+.2],[.49,plate-.20,plate+.2]]);
      doorMirrors(.908,shape.fit==='GD'?.985:1.012,shape.fit==='GE'?.646:.574,paint,1.19);
      break;
    }
    case 'gryaris': {
      hoodLights([[.425,2.10],[.56,1.978],[.741,1.785],[.749,1.837],[.668,2.104]]);
      endPanel(grille,[[-.49,.201],[.49,.201],[.545,.514],[-.545,.514]],true);
      // 尾灯沿后保险杠上方的斜面布置成一条色带。
      const [za,,ya]=body[0],[zb,,yb]=body[1];
      const rearLight=rect(0,-1.78,1.38,.037)
        .map(([x,z])=>[x,lerp(ya,yb,(z-za)/(zb-za))+.009,z]).reverse();
      panel(taillights,rearLight);
      const spoiler=carBox(parent,trim,1.20,.032,.30,0,1.35,-1.315);
      spoiler.rotation.x=-.065;
      spoiler.userData.hideInHoodView=true;
      break;
    }
    case 'gr86':
      hoodLights([[.42,2.145],[.76,1.89],[.72,2.145]]);
      endPanel(grille,[[-.46,.222],[.46,.222],[.52,.398],[-.52,.398]],true);
      lightPair([[.49,.728],[.737,.699],[.764,.778],[.55,.795]],false);
      break;
    case 'hybrid12':
      lightPair([[.275,.532],[.632,.428],[.684,.592],[.487,.579]],true);
      endPanel(grille,[[-.51,.225],[.51,.225],[.32,.425],[-.32,.425]],true);
      lightPair([[.59,.668],[.716,.61],[.732,.965],[.623,.912]],false);
      endPanel(grille,rect(0,.716,.36,.1),false);
      break;
    case 'liftback10':
      lightPair([[.295,.515],[.688,.461],[.724,.612],[.453,.604]],true);
      endPanel(grille,rect(0,.332,.94,.11),true);
      lightPair([[.578,.66],[.739,.708],[.764,1.038],[.637,.952]],false);
      carBox(parent,trim,1.546,.044,.122,0,1.157,-2.128);
      endPanel(grille,rect(0,.798,.39,.125),false);
      break;
    case 'city13':
    case 'zc31s': {
      // 灯罩和中网使用车身开口的顶点。
      const mirror=([x,y,z])=>[-x,y,z];
      const {headlightRows:rows,upperGrille:[base,rimTop]}=shape;
      for(let i=1;i<rows.length;i++){
        const [a,b]=rows[i-1],[d,c]=rows[i];
        carQuad(headlights,a,b,c,d);
        carQuad(headlights,mirror(a),mirror(d),mirror(c),mirror(b));
      }
      carQuad(grille,mirror(base),base,rimTop,mirror(rimTop));
      const intake=stations=>bumperStrip(grille,stations,true,.0015);
      if(type==='zc31s'){
        intake([[0,.211,.414],[.293,.211,.414],[.326,.278,.405]]);
        intake([[base[0],.186,.21],[.407,.184,.382],[.474,.181,.395],[.657,.173,.40],[.719,.17,.402],
          [.73,.165,.395],[.736,.164,.222],[.782,.158,.233]]);
        carBox(parent,paint,.914,.042,.24,0,1.445,-1.36).rotation.x=-.054;
        // Keep the valance on the flat bumper face above the lower fold.
        bumperStrip(grille,[[0,.212,.313],[.356,.212,.313],[.625,.221,.311],[.74,.247,.302]],false,.009);
      }else{
        intake([[0,.242,.392],[.351,.244,.392],[.38,.368,.392]]);
        intake([[.474,.253,.281],[.485,.253,.35],[.657,.258,.368],[.688,.287,.34]]);
      }
      // 雾灯贴在外侧进气口的同一块斜面上，光束定位仍取主灯。
      const fog=[],x=type==='zc31s'?.603:.622;
      bumperStrip(fog,[[x-.041,.294,.328],[x-.017,.27,.352],
        [x+.017,.27,.352],[x+.041,.294,.328]],true,.003);
      carFacets(parent,fog,new T.MeshStandardMaterial({color:0xffffff,metalness:.58,roughness:.29})).castShadow=false;
      // 从尾门包过后角，底边靠近后杠，上沿向前延伸到油箱盖上方。
      // 正后视图的灯底与尾门折线齐平，外角沿收窄的车肩向上转到侧面。
      bumperStrip(taillights,[[.512,.746,.754],[.625,.746,.949],[.74,.746,.991],
        [.81,.746,1.002],[.8475,.746,1.006]],false,.003,
        [[-1.551,.746,1.008],[-1.51,.867,1.008],[-1.443,.921,1.006],
          [-1.329,.932,.997],[-1.288,.932,.957]]);
      rearPlate(.442,.338,.118);
      // 一体式梯形后视镜，内端直接接窗台。
      const housings=[];
      const rim=[[.646,.98],[.889,.995],[.889,1.083],[.7,1.103]]
        .map(([x,y])=>[x,y,.51-(x-.7)*.12]);
      const cap=rim.map(([x,y,z])=>[x,y,z+.11]);
      for(const side of [-1,1]){
        const ring=points=>side>0?points:points.map(mirror).reverse();
        const a=ring(rim),b=ring(cap);
        panel(grille,a.slice().reverse());
        panel(housings,b);
        for(let i=0;i<a.length;i++){
          const j=(i+1)%a.length;
          carQuad(housings,a[i],a[j],b[j],b[i]);
        }
      }
      carFacets(parent,housings,paint);
      break;
    }
    case 'utility16':
      bumperStrip(headlights,[[.35,.749,.78],[.448,.713,.792],[.608,.707,.819],
        [.681,.739,.849],[.816,.825,.886],[.86,.88,.892]]);
      bumperStrip(grille,[[0,.679,.768],[.108,.699,.772],[.315,.744,.78],[.35,.749,.78]]);
      bumperStrip(grille,[[0,.568,.621],[.315,.568,.621],[.471,.57,.602],[.53,.571,.578]]);
      bumperStrip(grille,[[0,.31,.497],[.315,.31,.497],[.513,.31,.515],[.681,.322,.353]]);
      bumperStrip(grille,[[.606,.554,.56],[.681,.488,.584],[.791,.334,.596],[.829,.437,.594]]);
      bumperStrip(taillights,[[.297,.963,.976],[.356,.971,1.019],[.568,.961,1.055],
        [.714,.896,1.081],[.817,.921,1.062],[.912,1.012,1.029]],false);
      endPanel(grille,rect(0,.853,.377,.132),false);
      bumperStrip(grille,[[0,.323,.47],[.714,.323,.47],[.918,.344,.445]],false);
      carBox(parent,paint,1.363,.046,.228,0,1.596,-1.885).rotation.x=-.083;
      mirrors(.926,1.11,.73,trim);
      break;
    case 'gt93':
      // 进气口贴合后轮前方的门板。
      for(const side of [-1,1]){
        const points=[[-.762,.473],[-.687,.487],[-.65,.454],[-.693,.346],[-.788,.302]]
          .map(([z,y])=>[side*(carBodySideWidth(body[1][1],body[1][2]-body[1][4],y,shape.sideTaper)+.004),y,z]);
        panel(grille,side===1?points:points.reverse());
      }
      bumperStrip(headlights,[[.31,.55,.568],[.345,.528,.627],[.425,.525,.642],
        [.567,.532,.657],[.618,.535,.644],[.688,.551,.617],[.714,.56,.574]]);
      endPanel(grille,[[-.349,.298],[.349,.298],[.403,.336],[.419,.426],
        [.39,.445],[-.39,.445],[-.419,.426],[-.403,.336]],true);
      bumperStrip(grille,[[.576,.332,.448],[.618,.318,.466],[.704,.37,.459],[.731,.425,.449]]);
      for(const x of [.252,.36,.468,.576])lightPair(circle(x,.793,.048,8),false);
      endPanel(grille,rect(0,.552,.334,.149),false);
      doorMirrors(.876,.898,.434);
      break;
    case 'tour01':
      bumperStrip(headlights,[[.331,.553,.561],[.393,.552,.672],[.712,.561,.696],
        [.802,.565,.695],[.844,.587,.679]]);
      endPanel(grille,[[-.261,.535],[.261,.535],[.348,.664],[.328,.678],
        [-.328,.678],[-.348,.664]],true);
      // 1998 年改款前杠的两层开口，横梁保留车身色。
      bumperStrip(grille,[[0,.225,.269],[.37,.225,.269],[.53,.229,.269],[.581,.255,.269]]);
      bumperStrip(grille,[[0,.286,.339],[.37,.286,.339],[.597,.286,.339],[.625,.325,.339]]);
      bumperStrip(grille,[[.665,.26,.29],[.712,.249,.339],[.782,.25,.34],[.808,.315,.335]]);
      bumperStrip(taillights,[[.359,.638,.661],[.462,.638,.819],[.49,.64,.84],
        [.689,.644,.835],[.759,.659,.815],[.813,.683,.761]],false);
      endPanel(grille,rect(0,.731,.376,.154),false);
      doorMirrors(.883,.975,.611);
      break;
    case 'sport95':
      bumperStrip(headlights,[[.303,.537,.546],[.349,.537,.64],[.399,.536,.651],
        [.624,.543,.65],[.693,.55,.64],[.775,.566,.618],[.819,.58,.598]]);
      endPanel(grille,[[-.242,.535],[.242,.535],[.306,.644],[-.306,.644]],true);
      endPanel(grille,[[-.393,.228],[.393,.228],[.375,.374],[.342,.406],
        [-.342,.406],[-.375,.374]],true);
      bumperStrip(grille,[[.472,.26,.36],[.493,.246,.384],[.693,.254,.381],[.744,.281,.36]]);
      // 原厂深色前唇沿下包围绕到两侧。
      bumperStrip(grille,[[0,.149,.196],[.399,.149,.196],[.693,.151,.19],[.865,.152,.181]]);
      roundLights(.607,.777,.068,false);
      roundLights(.443,.777,.066,false);
      endPanel(grille,rect(0,.413,.365,.152),false);
      doorMirrors(.873,.949,.489);
      break;
    case 'saloon03':
      // W211 每侧两只独立椭圆灯，外灯更大，顺着翼子板向上挑。
      bumperStrip(headlights,[[.405,.613,.639],[.423,.59,.677],[.463,.587,.712],
        [.497,.609,.709],[.526,.654,.682]]);
      bumperStrip(headlights,[[.553,.655,.687],[.569,.616,.726],[.607,.595,.758],
        [.652,.592,.758],[.71,.609,.775],[.763,.655,.779],[.8,.717,.772],[.805,.736,.755]]);
      bumperStrip(grille,[[0,.571,.76],[.251,.579,.757],[.316,.606,.751],
        [.366,.676,.745],[.379,.703,.73]]);
      bumperStrip(grille,[[0,.266,.389],[.366,.266,.389],[.431,.272,.372],[.49,.281,.304]]);
      bumperStrip(grille,[[.506,.351,.376],[.581,.269,.378],[.652,.27,.379],
        [.771,.296,.372],[.787,.339,.361]]);
      bumperStrip(taillights,[[.446,.661,.678],[.581,.664,.885],[.605,.666,.9],
        [.706,.677,.864],[.786,.688,.811],[.836,.725,.761]],false,.004);
      endPanel(grille,rect(0,.771,.494,.128),false);
      doorMirrors(.919,1.006,.376);
      break;
    case 'sedan05':
      // 前期 Corolla 的灯内角低，外端沿翼子板向后收尖。前杠下沿留两个独立的侧进气口。
      bumperStrip(headlights,[[.465,.59,.606],[.52,.6,.716],[.59,.611,.763],
        [.732,.648,.795],[.812,.682,.807],[.844,.729,.809]],true,.008,
        [[1.73,.761,.81],[1.6,.797,.806]]);
      bumperStrip(grille,[[0,.572,.734],[.301,.587,.734],[.345,.618,.734],[.411,.721,.735]]);
      bumperStrip(grille,[[0,.282,.415],[.337,.282,.415],[.385,.299,.415],[.446,.399,.415]]);
      bumperStrip(grille,[[.514,.301,.313],[.622,.304,.428],[.732,.313,.466],[.772,.329,.473]]);
      bumperStrip(taillights,[[.384,.752,.776],[.464,.748,.904],[.506,.753,.947],
        [.654,.785,.947],[.788,.829,.943],[.829,.891,.923]],false);
      endPanel(grille,rect(0,.829,.42,.135),false);
      mirrors(.906,1.043,.83);
      break;
    case 'pickup15':{
      // 2015 GUN126R SR5。灯底在前围上近乎水平，绕过翼子板后斜向收尾。
      const inner=[.536,.846,1.006,.478];
      utilityStrip(headlights,[inner,[.754,.859,1.046],[.827,.863,1.059]],
        true,[[2.166,.88,1.061,2.111],[2.064,.887,1.065],[1.816,1.033,1.072]]);
      utilityStrip(grille,[[0,.837,1.006],[.286,.837,1.006],inner]);
      utilityStrip(grille,[[0,.508,.688],[.286,.508,.688],[.444,.508,.685],[.526,.508,.532]]);
      utilityStrip(grille,[[.593,.69,.704],[.68,.516,.701],[.754,.511,.698],[.833,.524,.667]]);
      utilityStrip(taillights,[[.722,.756,1.144],[.806,.754,1.187],[shape.flank,.763,1.175]],false,[[-2.485,.766,1.065],[-2.428,.81,.914]]);
      utilityStrip(grille,[[.21,.605,.721],[.65,.605,.721],[.806,.621,.717]],false);
      utilityStrip(grille,[[0,1.126,1.181],[.147,1.126,1.181]],false);
      utilityStrip(grille,[[0,.559,.659],[.19,.559,.659]],false);
      doorMirrors(.996,1.276,.892,paint,1.42);
      break;
    }
    case 'hiace200':
      utilityStrip(headlights,[[.494,.81,.965],[.505,.81,.978],[.549,.816,1.014],[.749,.821,1.035],[.832,.823,1.041]],true,[[2.003,.827,1.045]]);
      utilityStrip(grille,[[0,.821,.913],[.313,.821,.913],[.412,.9,.913]]);
      utilityStrip(grille,[[0,.54,.694],[.49,.54,.694],[.525,.566,.694]]);
      utilityStrip(grille,[[.673,.455,.55],[.749,.421,.55],[.792,.423,.55]]);
      utilityStrip(taillights,[[.709,.527,1.11],[.761,.527,1.213],[.832,.537,1.193]],false,[[-2.204,.718,1.196],[-2.178,.771,1.171]]);
      utilityStrip(grille,[[0,.719,1.002],[.34,.719,1.002],[.386,.752,.966]],false);
      utilityStrip(grille,[[0,.435,.509],[.336,.435,.509],[.37,.49,.509]],false);
      utilityStrip(grille,[[0,.373,.393],[.52,.373,.393],[.563,.374,.382]]);
      doorMirrors(.933,1.423,1.671,paint,2.13);
      break;
    case 'van20':
      utilityStrip(headlights,[[.519,.86,.931],[.563,.869,.986],[.859,.913,1.054],[.956,.934,1.061]],true,[[2.112,.996,1.096],[1.997,1.127,1.14]]);
      utilityStrip(grille,[[0,.811,.885],[.44,.811,.885],[.53,.848,.88]]);
      utilityStrip(grille,[[0,.304,.789],[.487,.304,.789],[.563,.33,.781],[.63,.392,.775]]);
      utilityStrip(grille,[[.68,.371,.477],[.787,.371,.711],[.859,.368,.752],[.956,.355,.772]]);
      utilityStrip(grille,[[0,.257,.385],[.767,.257,.385],[.879,.27,.39],[.956,.28,.4]],false);
      utilityStrip(taillights,[[.767,.715,1.161],[.819,.714,1.209],[.879,.717,1.211],[.956,.733,1.203]],false,[[-2.426,.732,1.202]]);
      utilityStrip(grille,[[0,.818,1.046],[.42,.818,1.046]],false);
      doorMirrors(1.06,1.31,1.294,trim,1.55);
      break;
  }

  carFacets(parent,headlights,head).castShadow=false;
  // 灯罩已左右对称。取单侧包围盒中心，避免三角扇的首顶点影响灯位。
  const bounds=new T.Box3(),point=new T.Vector3();
  for(let i=0;i<headlights.length;i+=3){
    bounds.expandByPoint(point.set(Math.abs(headlights[i]),headlights[i+1],headlights[i+2]));
  }
  const center=bounds.getCenter(new T.Vector3());
  center.y+=parent.position.y;
  parent.userData.headlamps={center,head,day:head.emissiveIntensity};
  shapeCarFlanks(taillights,shape);
  carFacets(parent,taillights,tail).castShadow=false;
  if(grille.length)carFacets(parent,grille,trim).castShadow=false;

  // 保留尾翼的跨度、上拱量与支座前伸量，翼面和支座共用车漆。
  if(shape.wingArch){
    // A80 翼面顺着两端弯入支座，两个开口端都埋在厢盖里。
    const wing=new T.Group();
    wing.userData.hideInHoodView=true;
    parent.add(wing);
    const {loft,finish}=vehicleParts(wing);
    const half=side=>shape.wingArch.map(([x,h,w,t,rear,front])=>[
      [side*(x-w),h-t,rear],[side*(x+w),h+t,rear],
      [side*(x+w),h+t-.009,front],[side*(x-w),h-t-.009,front]
    ]);
    loft(paint,[...half(-1).reverse(),...half(1)],false);
    finish();
  }else if(shape.spoiler){
    const {z,y,base,span,rise,chord,sweep,thickness=.021}=shape.spoiler;
    const wing=new T.Group();
    wing.userData.hideInHoodView=true;
    parent.add(wing);
    const {loft,finish}=vehicleParts(wing);
    for(const side of [-1,1]){
      const ring=(h,x,w,front,rear)=>[
        [side*x-w,h,z+front],[side*x+w,h,z+front],[side*x+w,h,z+rear],[side*x-w,h,z+rear]
      ];
      loft(paint,[
        ring(base,span-.094,.064,sweep,-chord*.6),
        ring(y-rise,span-.046,.041,chord-.009,-chord+.009)
      ]);
    }
    loft(paint,[-span,-span*.64,span*.64,span].map(x=>{
      const h=Math.abs(x)===span?y-rise:y;
      return [[x,h-thickness,z-chord],[x,h+thickness,z-chord],
        [x,h+thickness-.008,z+chord],[x,h-thickness-.008,z+chord]];
    }));
    finish();
  }else if(shape.wing){
    const [z,y,height]=shape.wing,highArch=type==='evo3';
    const material=highArch?paint:trim;
    const wing=new T.Group();
    wing.userData.hideInHoodView=true;
    parent.add(wing);
    carBox(wing,material,1.52,.062,.235,0,y,z);
    for(const side of [-1,1]){
      const support=carBox(wing,material,highArch?.116:.088,height,highArch?.23:.126,
        side*(highArch?.699:.625),y-height*.5,z);
      support.rotation.x=-.25;
      if(highArch)support.rotation.z=side*.205;
    }
  }
}

const DRIVING_WHEEL_SEGMENTS=32;

// The spinning alloy is a single indexed mesh. Local +Y points out of the car.
// Radii and spoke widths are relative to the rim. Axial clearances are in metres.
function buildSpokeRim(radius,inner,width,design,lugs,bike=false){
  const {count,sections,paired,hub=.32,lip=.085,step=.018,dish=.073,cap=.137,bolts=0}=design;
  const seat=width/2,edge=1-lip,turn=Math.PI*2;
  const faceY=Math.min(seat-.004,Math.max(.044,seat-.004-step*radius));
  // Bike spokes sit between the braking surfaces on the two sides.
  const hubY=bike?.006:Math.min(seat-.005,Math.max(.040,faceY-dish*radius));
  const height=r=>bike?hubY:lerp(hubY,faceY,clamp((r-hub)/(edge-hub),0,1));
  const vertices=[],colors=[],indices=[];
  function vertex(r,a,y,tint,x=0,z=0,paint=1){
    vertices.push(radius*(x+r*Math.cos(a)),y,radius*(z-r*Math.sin(a)));
    // Alpha masks paint so polished lips and hardware can share the draw call.
    colors.push(tint,tint,tint,paint);
    return vertices.length/3-1;
  }
  function quad(a,b,c,d){
    indices.push(a,b,c,a,c,d);
  }
  // Split normals across profile creases, share them around the circumference.
  function band(r0,y0,r1,y1,tint,{n=DRIVING_WHEEL_SEGMENTS,x=0,z=0,paint=1}={}){
    const start=vertices.length/3;
    if(!r0||!r1)vertex(0,0,r0?y1:y0,tint,x,z,paint);
    for(let j=0;j<n;j++){
      const a=turn*j/n;
      if(r0)vertex(r0,a,y0,tint,x,z,paint);
      if(r1)vertex(r1,a,y1,tint,x,z,paint);
      const k=(j+1)%n;
      if(r0&&r1)quad(start+2*j,start+2*j+1,start+2*k+1,start+2*k);
      else if(r0)indices.push(start,start+1+k,start+1+j);
      else indices.push(start,start+1+j,start+1+k);
    }
  }
  const barrel=inner/radius;
  band(barrel,-seat,barrel,faceY-.011,.29);
  band(1,-seat,barrel,-seat,.5);
  band(1,seat-.003,1,-seat,.64);
  band(edge,bike?-.009:faceY-.011,edge,faceY,.42);
  band(barrel,faceY-.011,edge,faceY-.011,.54);
  const shelf=bolts?1-lip*.41:edge+lip*.19;
  const shoulder=1-Math.min(.043,lip*.43);
  const polished=bolts?{paint:0}:undefined;
  band(edge,faceY,shelf,faceY,bolts?.46:.92,polished);
  band(shelf,faceY,shoulder,seat-.003,.72,polished);
  band(shoulder,seat-.003,(shoulder+.99)/2,seat,1.21,polished);
  band((shoulder+.99)/2,seat,.99,seat,.96,polished);
  band(.99,seat,1,seat-.003,.64,polished);

  // Sweep a bevelled cross section along each blade. Intersect the end rings
  // slightly to close the seams even on a 14-inch wheel with a deep lip.
  const bevel=[[-1,-.011,.34],[-1,-.002,.61],[-.76,0,1],[.76,0,1],[1,-.002,.61],[1,-.011,.34]];
  const channel=[[-.76,0,1],[-.32,0,1],[-.19,-.002,.49],[.19,-.002,.49],[.32,0,1],[.76,0,1]];
  const profile=design.channel?[...bevel.slice(0,2),...channel,...bevel.slice(-2)]:
    design.ridge?[...bevel.slice(0,3),[design.ridge-0.5,.002,1.17],...bevel.slice(3)]:bevel;
  function blade(angle,sign,path,cross){
    let previous;
    for(const [r,offset,half] of path){
      const top=height(r),row=[];
      for(const [u,depth,tint] of cross){
        row.push(vertex(r,angle+(sign*offset+u*half)/r,top+depth,tint));
      }
      if(previous)for(let j=0;j<row.length;j++){
        const next=(j+1)%row.length;
        quad(previous[j],row[j],row[next],previous[next]);
      }
      previous=row;
    }
  }
  const span=rows=>rows.map(([r,o,w],i)=>[i===0?hub-.022:i===rows.length-1?edge+.016:r,o,w]);
  const path=span(sections),intermediate=design.intermediate&&span(design.intermediate);
  for(let i=0;i<count;i++){
    const angle=turn*i/count;
    if(intermediate)blade(angle+Math.PI/count,1,intermediate,bevel);
    for(const sign of paired?[-1,1]:[1]){
      blade(angle,sign,path,profile);
      if(design.fork){
        const r=design.fork;
        blade(angle,sign,[[r,path[1][1],.033],[.78,.094,.026],[edge+.016,.086,.035]],bevel);
      }
    }
  }
  if(design.brace){
    const r=design.brace,y=height(r);
    band(r-.018,y-.008,r-.018,y+.001,.45);
    band(r-.018,y+.001,r+.018,y+.001,1.16);
    band(r+.018,y+.001,r+.018,y-.008,.51);
  }

  band(hub-.017,hubY+.001,hub,hubY-.002,.86);
  band(hub,hubY-.002,hub,hubY-.012,.48);
  band(hub,hubY-.012,0,hubY-.012,.52);
  band(cap,hubY+.001,hub-.017,hubY+.001,.94);
  band(cap-.016,hubY,cap,hubY+.001,.18);
  const cover={n:design.hex?6:20,paint:0};
  if(design.hex)band(0,hubY-.001,cap,hubY-.001,.22);
  band(0,hubY+.003,cap-.035,hubY+.003,design.hex?.66:.074,cover);
  band(cap-.035,hubY+.003,cap-.016,hubY,.8,cover);
  if(cap>.2){
    band(0,hubY+.004,.103,hubY+.004,.072,{n:16,paint:0});
    band(.103,hubY+.004,.122,hubY+.003,.91,{n:16,paint:0});
  }
  function hardware(n,distance,size,y){
    for(let i=0;i<n;i++){
      const a=turn*(i+.5)/n,x=distance*Math.cos(a),z=-distance*Math.sin(a);
      const bolt={n:6,x,z,paint:0};
      band(0,y+.002,size*.59,y+.002,.59,bolt);
      band(size*.59,y+.002,size,y+.0003,.042,bolt);
    }
  }
  if(cap<.2)hardware(lugs,.224,.056,hubY+.001);
  if(bolts)hardware(bolts,(shelf+edge)/2,.021,faceY);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,4));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
function wheelLathe(profile){
  return new T.LatheGeometry(profile.map(([r,x])=>new T.Vector2(r,x)),DRIVING_WHEEL_SEGMENTS);
}
// Keep each alloy and each fixed brake assembly to a single draw call.
function joinWheelParts(parts){
  const vertices=[],normals=[],colors=[];
  for(const [geo,paint] of parts){
    const {position:p,normal:n}=geo.attributes,color=paint==null?null:new T.Color(paint);
    for(let i=0;i<(geo.index?.count??p.count);i++){
      const k=geo.index?geo.index.getX(i):i;
      vertices.push(p.getX(k),p.getY(k),p.getZ(k));
      normals.push(n.getX(k),n.getY(k),n.getZ(k));
      if(color)colors.push(color.r,color.g,color.b);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  if(colors.length)geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return geometry;
}
// Bike wheel space: X is the axle, +Y up, +Z forward. The rotor runs
// outside the spokes. Only the carrier and caliper stay with the suspension.
function motorcycleBrake(spec,front,radius,disc,outer,big){
  const rotor=[],fixed=[],{barY,stemZ,armY,armZ}=motorcycleControls(spec);
  const halfBase=spec.wheelbase/2;
  const rake=Math.atan2(halfBase-stemZ,barY-.052-radius);
  const arm=Math.atan2(armY-radius,halfBase+armZ);
  const support=front?rake:arm-Math.PI/2;
  const angle=support+(front?.565:.62);
  const offset=front?.053:.068,metal=0x939faa,steel=0x515d68;
  const paint=big?0xd53924:spec.caliperColor;
  const sides=front?(spec.bike.singleFrontDisc?[1]:[-1,1]):[1];
  const point=(a,r)=>[Math.sin(a)*r,Math.cos(a)*r];
  function plate(parts,color,x,depth,outline){
    const shape=new T.Shape(outline.map(([u,v])=>new T.Vector2(u,v)));
    parts.push([new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false})
      .rotateY(Math.PI/2).translate(x-depth/2,0,0),color]);
  }
  function pin(parts,color,x,depth,r,[u,v],n=8){
    parts.push([new T.CylinderGeometry(r,r,depth,n).rotateZ(-Math.PI/2).translate(x,v,-u),color]);
  }
  // Axle and wheel hub between the two fork legs / swingarm ends.
  pin(fixed,steel,0,front?.276:.302,.018,[0,0]);
  pin(rotor,steel,0,2*offset,.031,[0,0],12);
  for(const side of sides){
    const x=side*offset,inner=disc*.74;
    const n=DRIVING_WHEEL_SEGMENTS;
    for(const sign of [-1,1]){
      const face=new T.RingGeometry(inner,disc,n).rotateY(sign*Math.PI/2);
      rotor.push([face.translate(x+sign*.003,0,0),metal]);
    }
    rotor.push([wheelLathe([[disc,-.003],[disc,.003]]).rotateZ(-Math.PI/2).translate(x,0,0),steel]);
    rotor.push([wheelLathe([[inner,.003],[inner,-.003]]).rotateZ(-Math.PI/2).translate(x,0,0),steel]);
    for(let i=0;i<5;i++){
      const a=i*Math.PI*.4;
      plate(rotor,steel,x,.005,[point(a-.31,.024),point(a-.09,inner+.006),
        point(a+.16,inner+.006),point(a+.31,.024)]);
    }
    // Cast mounting bosses on the trailing edge of the fork lower. The
    // rear carrier starts at the axle and picks up the swingarm above it.
    const anchor=front?.099:.114;
    const landing=(a,r)=>point(a,disc*r);
    const lug=front?.61:.08;
    plate(fixed,front?metal:steel,side*(anchor+offset+.016)/2,anchor-offset,[
      landing(support,lug),landing(support,1.04),
      landing(angle-.226,1.03),landing(angle-.215,.735)]);
    const jaw=[landing(angle-.32,.85),landing(angle-.29,1.02),point(angle-.21,outer),
      point(angle+.24,outer),landing(angle+.34,1),landing(angle+.32,.82),
      landing(angle+.21,.72),landing(angle-.17,.72)];
    for(const sign of [-1,1])plate(fixed,paint,x+sign*.015,.019,jaw);
    plate(fixed,paint,x,.016,[point(angle-.23,disc+.007),point(angle-.21,outer),
      point(angle+.24,outer),point(angle+.25,disc+.007)]);
    for(const d of [-.12,.18])pin(fixed,0x323940,x+side*.026,.005,.006,landing(angle+d,.89),6);
  }
  return {rotor:joinWheelParts(rotor),brake:joinWheelParts(fixed)};
}

function wheelGeometry({width,radius,rimRadius,rimWidth,innerRadius,discRadius,brakeGap},style,spec,axle,big=false){
  const half=width/2,seat=rimWidth/2;
  const tyre=spec.bike?wheelLathe([[rimRadius,-seat],[rimRadius+.01,-half],
    ...Array.from({length:13},(_,i)=>{
      const a=i*Math.PI/12;
      return [radius-half*.76*(1-Math.sin(a)),-half*Math.cos(a)];
    }),[rimRadius+.01,half],[rimRadius,seat]]):wheelLathe([[rimRadius,-seat],[rimRadius+.014,-half],
    [radius-.012,-half],[radius,.012-half],[radius,half-.012],
    [radius-.012,half],[rimRadius+.014,half],[rimRadius,seat]]);
  const {wheelFace,rimDesigns}=game.simulation;
  const rim=buildSpokeRim(rimRadius,innerRadius,rimWidth,rimDesigns[style],rimDesigns[wheelFace(spec,0)].lugs??5,!!spec.bike);
  if(spec.bike)return {tyre,rim,radius,width,style,
    ...motorcycleBrake(spec,axle===0,radius,discRadius,innerRadius-brakeGap,big)};
  const disc=new T.CylinderGeometry(discRadius,discRadius,.021,DRIVING_WHEEL_SEGMENTS);
  const hubRadius=discRadius*.48;
  const hub=new T.CylinderGeometry(hubRadius,hubRadius,.014,20).translate(0,.017,0);
  // A short arc clears the wheel barrel by the same margin as the fitment test.
  const outer=innerRadius-brakeGap;
  function arc(inner,outer,y,depth){
    const path=new T.Shape(),a=-Math.PI/2;
    path.absarc(0,0,outer,a-.32,a+.32,false);
    path.absarc(0,0,inner,a+.32,a-.32,true);
    path.closePath();
    return new T.ExtrudeGeometry(path,{depth,bevelEnabled:false,curveSegments:4})
      .rotateX(-Math.PI/2).translate(0,y,0);
  }
  const padColor=big?0xd53924:spec.caliperColor??0x36444f,bridge=discRadius+.002;
  const brake=joinWheelParts([[disc,0x505960],[hub,0x333a40],
    [arc(bridge,outer,-.021,.042),padColor],
    [arc(discRadius*.73,bridge,.012,.009),padColor],
    [arc(discRadius*.73,bridge,-.021,.009),padColor]]);
  return {tyre,rim,brake,radius,width,style};
}

function buildCarWheels(parent,spec,tire,rim){
  const wheels=[],halfWheelbase=spec.wheelbase/2;
  const brakeMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.7,metalness:.34});
  const style=game.simulation.wheelFace(spec,0);
  for(const [axle,z] of [halfWheelbase,-halfWheelbase].entries()){
    const base=factoryWheel(spec,axle),stock=wheelGeometry(base,style,spec,axle);
    const {halfTrack,radius,width}=base;
    const spread=axle&&spec.dimensions?.tandem?spec.dimensions.tandem/2000:0;
    for(const dz of spread?[spread,-spread]:[0])for(const side of spec.bike?[1]:[-1,1]){
      const pivot=new T.Group(),spin=new T.Group();
      pivot.position.set(side*halfTrack,radius,z+dz);
      parent.add(pivot);
      pivot.add(spin);
      const rubber=carMesh(spin,stock.tyre,tire),alloy=carMesh(spin,stock.rim,rim);
      const brake=carMesh(pivot,stock.brake,brakeMaterial);
      rubber.rotation.z=alloy.rotation.z=-side*Math.PI/2;
      let rotor;
      if(spec.bike){
        rotor=carMesh(spin,stock.rotor,brakeMaterial);
        rotor.castShadow=false;
        rotor.userData.hideInHoodView=true;
      }else brake.rotation.z=rubber.rotation.z;
      // A paired wheel still uses one suspension pivot. Both treads share spin
      // and geometry, with the brake and contact centred on the axle track.
      let innerTyre,innerRim;
      if(base.twinOffset){
        innerTyre=carMesh(spin,stock.tyre,tire);
        innerRim=carMesh(spin,stock.rim,rim);
        innerTyre.rotation.z=innerRim.rotation.z=-rubber.rotation.z;
        rubber.position.x=alloy.position.x=side*base.twinOffset;
        innerTyre.position.x=innerRim.position.x=-side*base.twinOffset;
        innerTyre.userData.hideInHoodView=innerRim.userData.hideInHoodView=true;
      }
      brake.castShadow=false;
      brake.userData.hideInHoodView=rubber.userData.hideInHoodView=alloy.userData.hideInHoodView=true;
      // Both faces of a motorcycle wheel are exposed.
      if(spec.bike)rim.side=T.DoubleSide;
      wheels.push({pivot,spin,rubber,alloy,innerTyre,innerRim,brake,rotor,stock,front:z>0,side,z:z+dz,radius,width,
        channel:axle*2+(side>0?1:0),rolling:spec.bike?radius:spec.wheelR});
    }
  }
  return wheels;
}

// Keep stock geometry for traffic. Only one replacement pair per axle stays resident.
function fitCarWheels(model,spec,style){
  const face=game.simulation.wheelFace(spec,style);
  for(let axle=0;axle<2;axle++){
    const pair=model.wheels.filter(w=>w.front===(axle===0));
    const first=pair[0],base=factoryWheel(spec,axle);
    const fit=spec.wheelFit?.axles[axle]??base;
    const big=!!spec.wheelFit?.bigBrakes;
    const key=fit.size+'/'+fit.j+'/'+face+'/'+Number(big);
    if(first.wheelKey===key)continue;
    const useStock=!big&&face===first.stock.style&&base.size===fit.size&&base.j===fit.j;
    const geo=useStock?first.stock:wheelGeometry(fit,face,spec,axle,big);
    if(first.rubber.geometry!==first.stock.tyre){
      first.rubber.geometry.dispose();
      first.alloy.geometry.dispose();
      first.brake.geometry.dispose();
      first.rotor?.geometry.dispose();
    }
    for(const w of pair){
      w.rubber.geometry=geo.tyre;
      w.alloy.geometry=geo.rim;
      w.brake.geometry=geo.brake;
      if(w.rotor)w.rotor.geometry=geo.rotor;
      if(w.innerTyre){
        w.innerTyre.geometry=geo.tyre;
        w.innerRim.geometry=geo.rim;
      }
      w.width=geo.width+2*(fit.twinOffset??0);
      w.pivot.position.y+=geo.radius-w.radius;
      w.radius=geo.radius;
      w.rolling=spec.bike?geo.radius:fit.rolling??spec.wheelR;
      w.wheelKey=key;
    }
  }
}

// Build flat panels directly into one triangle buffer per material. Each ring
// winds outwards when seen from the next station. Keep the bends shared so
// adjacent panels meet even where the section changes size or direction.
function vehicleParts(parent,bindTriangle=null){
  const batches=new Map();
  function add(material,geo){
    if(!batches.has(material))batches.set(material,[]);
    const points=batches.get(material),p=geo.attributes.position;
    for(let i=0;i<(geo.index?.count??p.count);i++){
      const j=geo.index?geo.index.getX(i):i;
      points.push(p.getX(j),p.getY(j),p.getZ(j));
    }
    geo.dispose();
  }
  function block(mat,w,h,l,x,y,z,angle=0){
    add(mat,new T.BoxGeometry(w,h,l).rotateX(angle).translate(x,y,z));
  }
  function ball(mat,x,y,z,w,h,l){
    add(mat,new T.SphereGeometry(1,12,8).scale(w,h,l).translate(x,y,z));
  }
  function tube(mat,a,b,r,end=r,n=10){
    const start=new T.Vector3(...a),v=new T.Vector3(...b).sub(start);
    const center=start.addScaledVector(v,.5);
    const geo=new T.CylinderGeometry(end,r,v.length(),n);
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()));
    add(mat,geo.translate(center.x,center.y,center.z));
  }
  function panel(mat,points){
    if(!batches.has(mat))batches.set(mat,[]);
    const out=batches.get(mat);
    for(let i=2;i<points.length;i++){
      bindTriangle?.(mat,points[0],points[i-1],points[i]);
      out.push(...points[0],...points[i-1],...points[i]);
    }
  }
  function loft(material,rings,caps=true){
    const face=typeof material==='function'?material:()=>material;
    if(caps)panel(face(0,0),rings[0].slice().reverse());
    for(let i=1;i<rings.length;i++){
      const a=rings[i-1],b=rings[i];
      for(let j=0;j<a.length;j++){
        const k=(j+1)%a.length;
        panel(face(i-1,j),[a[j],a[k],b[k],b[j]]);
      }
    }
    if(caps)panel(face(rings.length-2,0),rings.at(-1));
  }
  // A beam's local axes stay square to its ends. Four sides keep frame
  // rails and brackets as simple as the cars' trim.
  function beam(mat,start,end,radius,tip=radius,sides=4){
    const axis=new T.Vector3(...end).sub(new T.Vector3(...start)).normalize();
    const u=Math.abs(axis.x)<.9?new T.Vector3(1,0,0):new T.Vector3(0,1,0);
    const v=new T.Vector3().crossVectors(axis,u).normalize();
    u.crossVectors(v,axis);
    const ring=(center,r)=>Array.from({length:sides},(_,i)=>{
      const a=(2*i+1)*Math.PI/sides,k=r/Math.cos(Math.PI/sides);
      return new T.Vector3(...center).addScaledVector(u,k*Math.cos(a)).addScaledVector(v,k*Math.sin(a)).toArray();
    });
    loft(mat,[ring(start,radius),ring(end,tip)]);
  }
  // Rear-to-front stations in metres. Wide sides and a narrow chamfer
  // either side of the top plane follow the same lines as a car bonnet.
  function shell(mat,rows,x=0){
    loft(mat,rows.map(([z,w,lo,hi])=>[
      [x-w,lo,z],[x+w,lo,z],[x+w,lerp(lo,hi,.69),z],
      [x+w*.69,hi,z],[x-w*.69,hi,z],[x-w,lerp(lo,hi,.69),z]
    ]));
  }
  function finish(){
    for(const [mat,vertices] of batches)carFacets(parent,vertices,mat);
  }
  return {block,ball,tube,panel,loft,beam,shell,finish};
}

// Use the same contact points for the rider and the hardware.
function motorcycleControls(spec){
  const {id,bike}=spec,mini=id==='monkey125',adv=id==='vstrom650';
  const sport=bike.sport;
  const barY=mini?.969:adv?1.115:(bike.barY??1.005);
  const barZ=mini?.244:adv?.29:.39;
  return {mini,adv,sport,barY,barZ,grip:bike.width/2-.073,
    stemZ:barZ+(mini?.093:adv?.062:.051),armY:mini?.316:.402,armZ:-.098,
    pegY:mini?.267:.309,pegZ:mini?-.078:sport?-.211:-.152};
}

// Shared driver rig. Build the same jacket, helmet, limbs and gloves in
// bind pose for every open car, motorcycle and bicycle. Each vehicle supplies
// its own seat, grip and pedal positions. Only live riders deform the mesh.
function buildDriver(parent,shape,spec,trim,cycle=null){
  const bindings=new Map(),vertices=new Map(),sections=[];
  function bindTriangle(mat,a,b,c){
    if(!vertices.has(mat))vertices.set(mat,[]);
    const row=vertices.get(mat);
    for(const point of [a,b,c])row.push(bindings.get(point));
  }
  const group=new T.Group(),{loft,beam,finish}=vehicleParts(group,spec.bike?bindTriangle:null);
  group.userData.driver=true;
  group.name='Driver';
  const helmet=new T.MeshStandardMaterial({color:0xf6f4ee,roughness:.36,metalness:.20});
  const suit=new T.MeshStandardMaterial({color:0x21447d,roughness:.74});
  const visor=new T.MeshStandardMaterial({color:0x172c3f,roughness:.19,metalness:.52,envMapIntensity:1.45});
  const black=new T.MeshStandardMaterial({color:0x121923,roughness:.78});
  const white=new T.MeshStandardMaterial({color:0xe6e9ec,roughness:.68});
  const b=spec.bike,controls=b&&!cycle?motorcycleControls(spec):null;
  const mini=controls?.mini,tuck=controls?.sport,upright=mini||controls?.adv;
  const v=(x,y,z)=>new T.Vector3(x,y,z);
  const x=b?0:-.30,y=cycle?b.seat+.045:b?b.seat:.44;
  const z=cycle?-.285:b?(mini?-.212:-.17):shape.seat;
  const sy=y+(cycle?.334:tuck?.373:upright?.535:b?.477:.472);
  const sz=z+(cycle?.359:tuck?.342:upright?.065:b?.18:-.046);
  const hy=sy+(cycle?.167:tuck?.161:.181),hz=sz+(cycle?.098:tuck?.148:b?.072:.05);
  const {barY,barZ,grip}=controls||{barY:y+.355,barZ:z+.37,grip:.137};
  const hips=v(x,y,z),shoulders=v(x,sy,sz),head=v(x,hy,hz);
  const joints={hips,shoulders,head,limbs:[]};
  // Analytical two-link bend, using the elbow or knee as a pole vector.
  function bend(out,a,b,length,pole){
    const axis=b.clone().sub(a);
    const h=Math.sqrt(Math.max(0,length*length-axis.lengthSq()*.25));
    axis.normalize();
    pole.addScaledVector(axis,-pole.dot(axis)).normalize();
    return out.lerpVectors(a,b,.5).addScaledVector(pole,h);
  }
  for(const s of [-1,1]){
    const hip=v(x+s*(b?.098:.12),y+.06,z-(b?.039:0));
    const shoulder=v(x+s*.163,sy+.012,sz);
    const elbow=v(x+s*(b?tuck?.249:.272:.205),sy-(tuck?.204:b?.231:.219),sz+(tuck?.023:b?.084:.141));
    const knee=v(x+s*(b?.199:.1),b?y-(mini?.133:tuck?.171:.197):y+.1,b?mini?.05:tuck?.147:.123:z+.30);
    const foot=b&&!cycle?v(s*(tuck?.221:.199),controls.pegY+.066,controls.pegZ):v(x+s*.10,y-.16,z+.50);
    const hand=v(x+s*grip,barY,barZ);
    joints.limbs.push({s,shoulder,elbow,hand,hip,knee,foot,thigh:hip.clone().lerp(knee,.38),shin:foot.clone().lerp(knee,.49)});
  }
  function pose(car,plant=0,groundY=0){
    const lean=car.riderLean||{},side=(lean.x||0)*.103,reach=(lean.y||0)*.048;
    const squat=cycle?clamp((cycle.wheels[0].pivot.position.y+cycle.wheels[1].pivot.position.y-2*spec.wheelR)*.4,0,.075):0;
    const bob=cycle ? .012*Math.sin(2*(car.crank||0))-squat:0;
    hips.set(x+side*.38,y+bob,z+reach);
    shoulders.set(x+side,sy+bob-reach,sz+reach);
    head.set(x+side,hy+bob-reach,hz+reach);
    if(plant){
      // Slip forward off the saddle before lowering the left shoe.
      const drop=clamp(y+bob-groundY-.85,.08,.31)*plant;
      hips.x+=.056*plant;hips.z+=.26*plant;hips.y-=drop;
      for(const p of [shoulders,head]){
        p.x+=.04*plant;p.z+=.093*plant;p.y-=drop*.56;
      }
    }
    for(const limb of joints.limbs){
      const {s,shoulder,elbow,hand,hip,knee,foot}=limb;
      shoulder.copy(shoulders).add(v(s*.163,.012,0));
      hip.copy(hips).add(v(s*.098,.06,-.039));
      if(cycle){
        const points=cycle.contact(s);
        hand.copy(points.hand);foot.copy(points.foot);
        if(s===1&&plant){
          // Clear the pedal on the way down and on the return stroke.
          foot.lerp(v(.308,groundY+.06,-.08),plant);
          foot.x+=.08*Math.sin(Math.PI*plant);
        }
        bend(knee,hip,foot,.449,v(s*.14,0,1));
        bend(elbow,shoulder,hand,.323,v(s*.34,-.45,-1));
      }else{
        elbow.x=x+s*(tuck?.249:.272)+side*.63;
        knee.x=x+s*.199+side*.24;
      }
      limb.thigh.lerpVectors(hip,knee,.38);
      limb.shin.lerpVectors(foot,knee,.49);
    }
  }
  if(b)pose({});

  // Bind the corners of every loft section to the joint which owns it.
  // Shared corners are copied verbatim across triangle boundaries.
  function bind(ring,joint){
    if(b)for(const point of ring)bindings.set(point,joint);
    return ring;
  }
  const section=(cy,cz,w,back,front,joint=shoulders)=>bind([
    [-.68*w,front],[.68*w,front],[w,front*.52],[w,-back*.58],
    [.70*w,-back],[-.70*w,-back],[-w,-back*.58],[-w,front*.52]
  ].map(([dx,dz])=>[x+dx,cy,cz+dz]),joint);
  const waist=z+(sz-z)*.28;
  const jacket=section(sy-.053,sz-.018,.191,tuck?.174:.137,.116);
  const shoulder=section(sy+.012,sz,.198,tuck?.153:.126,.10);
  loft(i=>[suit,black,suit,white,suit][i],[
    section(y-.014,z,.145,.123,.113,hips),
    section(y+.105,waist-.026,.151,.142,.111,hips),
    section(y+.143,waist,.14,.136,.115,hips),jacket,shoulder,
    section(sy+.056,sz+.026,.099,.099,.067)
  ]);
  loft(black,[section(sy+.025,sz+.027,.098,.096,.086),
    section(hy-.052,hz-.025,.081,.077,.071,head)]);

  // Six-sided cuffs share joint centres, including the inside of each bend.
  function limb(mat,rows){
    const points=rows.map(([p,,,joint=p])=>({p,joint,offset:p.clone().sub(joint)}));
    loft(mat,rows.map(([p,w,d=w,joint=p],i)=>{
      const a=points[Math.max(0,i-1)],end=points[Math.min(i+1,rows.length-1)];
      const edge=()=>end.joint.clone().add(end.offset).sub(a.joint).sub(a.offset);
      const axis=edge();
      const k=d/Math.max(.001,Math.hypot(axis.y,axis.z));
      const ring=[[-1,-.54],[0,-1],[1,-.54],[1,.54],[0,1],[-1,.54]]
        .map(([u,v])=>[p.x+u*w,p.y+v*k*axis.z,p.z-v*k*axis.y]);
      if(cycle){
        // Rotate the whole cross section with the bend, keeping the
        // knee and boot round when the near pedal reaches top dead centre.
        const corners=ring.map(xyz=>{
          const corner=new T.Vector3(...xyz);
          bindings.set(xyz,corner);
          return {corner,local:corner.clone().sub(joint)};
        });
        sections.push({corners,joint,edge,axis:axis.normalize(),turn:new T.Quaternion()});
        return ring;
      }
      return bind(ring,joint);
    }));
  }
  for(const {s,shoulder,elbow,hand,hip,knee,foot,thigh,shin} of joints.limbs){
    limb(suit,[
      [shoulder,.051,.063],
      [v(x+s*.19,sy-.047,sz+.008),.069,.082,shoulder],
      [elbow,.063,.086],
      [v(hand.x,hand.y+.004,hand.z-.042),.043,.045,hand]
    ]);
    limb(black,[[v(hand.x,hand.y,hand.z-.087),.051,.054,hand],
      [v(hand.x,hand.y+.006,hand.z+.014),.048,.055,hand],
      [v(hand.x,hand.y-.012,hand.z+.049),.043,.033,hand]]);
    if(b){
      limb(suit,[[hip,.083,.094],
        [thigh,.082,.095],
        [knee,.076,.092],[foot,.051,.052]]);
      limb(black,[[shin,.069,.078],[foot,.061,.068]]);
      loft(black,[[foot.y-.06,.079,.148,.059],[foot.y+.014,.071,.147,.062],
        [foot.y+.059,.043,.044,.055]].map(([cy,rear,front,w])=>bind([
          [foot.x-w,cy,foot.z+front],[foot.x+w,cy,foot.z+front],
          [foot.x+w,cy,foot.z-rear],[foot.x-w,cy,foot.z-rear]
        ],foot)));
    }else{
      limb(suit,[[hip,.08],[knee,.067]]);
    }
  }
  if(!b){
    // Low-sided steering rim, with the grip centres on the gloves.
    const point=(i,r,d)=>{
      const a=Math.PI*i/6;
      return [x+r*Math.cos(a),barY+r*Math.sin(a),barZ+d];
    };
    const rim=Array.from({length:13},(_,i)=>[
      point(i,.122,-.015),point(i,.122,.015),point(i,.152,.015),point(i,.152,-.015)
    ]);
    loft(black,rim,false);
    beam(trim,[x-.134,barY,barZ],[x+.134,barY,barZ],.016);
    beam(trim,[x,barY,barZ],[x,barY-.061,shape.cockpit[1]],.04);
  }

  if(cycle){
    // Fox Proframe silhouette study. Estimated millimetres from the shared
    // head joint. See reference/makara-peak/bike/README.md.
    const lens=new T.MeshStandardMaterial({color:0x38bede,metalness:.16,roughness:.23,emissive:0x06364d});
    const strap=new T.MeshStandardMaterial({color:0xc24a20,roughness:.68});
    const ring=pts=>bind(pts.map(([a,b,c])=>[x+a*.001,hy+b*.001,hz+c*.001]),head);
    // Horizontal sections taper toward the nape and curve over the crown.
    function sectionAt(y,w,r,f){
      return ring([[0,y,f],[.59*w,y,.84*f],[.91*w,y,.47*f],[w,y,-.12*r],
        [.86*w,y,-.61*r],[.52*w,y,-.9*r],[0,y,-r],[-.52*w,y,-.9*r],
        [-.86*w,y,-.61*r],[-w,y,-.12*r],[-.91*w,y,.47*f],[-.59*w,y,.84*f]]);
    }
    loft((i,j)=>i===0||i<3&&(j<2||j>9)?black:helmet,[
      [-101,74,88,58],[-82,94,118,74],[-42,108,139,94],
      [37,113,144,116],[73,104,132,111],[106,80,106,86],
      [124,49,73,47],[130,23,43,17]
    ].map(row=>sectionAt(...row)));
    // A wraparound ribbon follows the rear shell only. The forward ends
    // tuck underneath the goggle outriggers.
    function ribbon(y,d){
      return ring([[101+d,y,84],[116+d,y,26],[115+d,y,-22],[98+d,y,-89],
        [60+d,y,-132],[0,y,-147-d],[-60-d,y,-132],[-98-d,y,-89],
        [-115-d,y,-22],[-116-d,y,26],[-101-d,y,84]]);
    }
    loft(black,[ribbon(-16,0),ribbon(16,0)],false);
    loft(strap,[ribbon(-6,1),ribbon(6,1)],false);
    // One curved lens. Its nose notch is shared with the frame.
    const optics=(y,w,z,rise)=>ring([[-w,y,z-48],[-.72*w,y,z-18],[-.37*w,y,z-4],
      [-17,y,z],[0,y+rise,z],[17,y,z],[.37*w,y,z-4],[.72*w,y,z-18],[w,y,z-48],
      [w-5,y,z-62],[0,y,z-50],[-w+5,y,z-62]]);
    loft(black,[optics(-43,92,133,17),optics(-22,106,139,0),
      optics(23,106,136,0),optics(34,92,129,0)]);
    loft(lens,[optics(-35,87,138,16),optics(-17,98,144,0),
      optics(19,98,141,0),optics(27,87,136,0)]);
    // Transverse stations, from back to front, arch over the eye port.
    const peak=(z,w,y,d)=>ring([[-w,y-d,z],[-w+3,y-d-6,z],[-w*.52,y-6,z],
      [w*.52,y-6,z],[w-3,y-d-6,z],[w,y-d,z],[w*.52,y,z],[-w*.52,y,z]]);
    loft((i,j)=>j<5?black:helmet,[peak(34,110,78,43),peak(102,112,83,24),
      peak(164,103,88,16),peak(199,79,92,9)]);
    // Two rails leave open space through the sides of the chin bar.
    for(const s of [-1,1]){
      const rail=(mat,rows)=>loft(mat,rows.map(([z,c,y,w,h])=>{
        const a=c*s;
        return ring([[a-w,y-h,z],[a+w,y-h,z],[a+w,y+h,z],[a-w,y+h,z]]);
      }));
      rail(helmet,[[-42,94,-42,10,25],[18,98,-65,10,32],[62,91,-87,10,22],
        [115,73,-112,9,12],[165,39,-121,11,11],[181,17,-115,17,10]]);
      rail(helmet,[[18,103,-49,9,16],[59,95,-60,9,9],[116,76,-79,8,7],
        [156,51,-82,10,9],[180,28,-79,10,11]]);
      rail(helmet,[[133,64,-101,8,12],[161,47,-101,11,21],[175,32,-97,8,23]]);
      rail(black,[[12,103,47,9,10],[40,105,53,8,10],[95,97,68,6,6]]);
      // Swept temple and rear exhaust slots.
      rail(black,[[-86,93,48,3,3],[-53,108,59,4,8],[-10,105,78,3,2]]);
      rail(black,[[-135,41,46,8,4],[-112,51,84,12,5],[-72,51,113,6,3]]);
    }
    const chin=(y,w,z)=>ring([[-w,y,z-14],[-w*.51,y,z-3],[0,y,z],
      [w*.51,y,z-3],[w,y,z-14],[w-6,y,z-26],[0,y,z-19],[-w+6,y,z-26]]);
    loft(black,[chin(-121,34,184),chin(-98,42,191),chin(-76,37,184)]);
    loft(helmet,[chin(-83,43,189),chin(-71,37,185)]);
    loft(helmet,[chin(-130,31,180),chin(-119,40,188)]);
  }else{
    // Continuous visor across the front three facets with a sloped chin guard.
    const chin=section(hy-.121,hz,.099,.107,.127);
    const jaw=section(hy-.053,hz,.124,.143,.170);
    const brow=section(hy+.052,hz-.003,.129,.148,.151);
    const crown=section(hy+.124,hz-.012,.094,.105,.098);
    for(const j of [2,7]){
      jaw[j][2]=hz+.009;brow[j][2]=hz-.015;
      jaw[j][1]+=.02;
      chin[j][2]=hz+.024;crown[j][2]=hz-.009;
    }
    loft((i,j)=>i===1&&(j===0||j===1||j===7)?visor:helmet,[chin,jaw,brow,crown].map(r=>bind(r,head)));
  }

  finish();
  parent.add(group);

  // Retain local offsets, independent of the positions at the previous
  // frame. This also keeps colour changes separate from deformation.
  const batches=[];
  if(b)for(const mesh of group.children){
    const geo=mesh.geometry,p=geo.attributes.position,owner=vertices.get(mesh.material);
    const local=p.array.slice();
    for(let i=0;i<p.count;i++){
      const joint=owner[i];
      local[i*3]-=joint.x;local[i*3+1]-=joint.y;local[i*3+2]-=joint.z;
    }
    p.setUsage(T.DynamicDrawUsage);
    geo.computeBoundingSphere();geo.boundingSphere.radius+=.55;
    batches.push({geo,p,local,owner});
  }
  let prevX=0,prevY=0;
  function update(car,plant=0,groundY=0){
    const {x=0,y=0}=car.riderLean||{};
    if(!cycle&&x===prevX&&y===prevY)return;
    prevX=x;prevY=y;
    pose(car,plant,groundY);
    for(const {corners,joint,edge,axis,turn} of sections){
      turn.setFromUnitVectors(axis,edge().normalize());
      for(const {corner,local} of corners)corner.copy(local).applyQuaternion(turn).add(joint);
    }
    for(const {geo,p,local,owner} of batches){
      for(let i=0;i<p.count;i++){
        const joint=owner[i];
        p.setXYZ(i,joint.x+local[i*3],joint.y+local[i*3+1],joint.z+local[i*3+2]);
      }
      p.needsUpdate=true;
      geo.computeVertexNormals();
    }
  }
  return {group,helmet,suit,joints,update:b?update:null};
}

// Fork, mudguard and front caliper steer and compress together.
function motorcycleFork(wheel,spec,paint){
  const fork=new T.Group(),{loft,beam,finish}=vehicleParts(fork);
  const alloy=new T.MeshStandardMaterial({color:0x9da7b2,metalness:.42,roughness:.46});
  const gold=['mt03','monkey125','gsxr750','r1','zx820rr'].includes(spec.id)?
    new T.MeshStandardMaterial({color:0xbf9045,metalness:.37,roughness:.46}):alloy;
  const {radius,z}=wheel,{barY,stemZ}=motorcycleControls(spec);
  for(const x of [-.099,.099]){
    const base=[x,0,0],top=[x,barY-.052-radius,stemZ-z];
    const joint=top.map((v,i)=>lerp(base[i],v,.38));
    beam(alloy,base,joint,.036,.031);
    beam(gold,joint,top,.027,.031);
  }
  // One bevelled guard follows the tyre, leaving the wheel free to spin.
  const r=radius+.042;
  loft(paint,[-.81,-.41,0,.39,.67].map(t=>{
    const section=[[-.077,-.025],[.077,-.025],[.077,-.012],[.051,0],[-.051,0],[-.077,-.012]];
    return section.map(([x,d])=>[x,(r+d)*Math.cos(t),(r+d)*Math.sin(t)]);
  }));
  finish();
  fork.add(wheel.brake);
  wheel.pivot.add(fork);
  wheel.fork=fork;
}

// Relative to the moving axle the arm points back to its frame pivot.
// The caliper follows the arm angle independently of the wheel's spin.
function motorcycleSwingarm(wheel,spec,trim){
  const arm=new T.Group(),{beam,finish}=vehicleParts(arm);
  const {armY,armZ}=motorcycleControls(spec),dz=armZ-wheel.z;
  const dy=armY-wheel.radius,rest=Math.atan2(dy,dz);
  for(const x of [-.114,.114])beam(trim,[x,0,0],[x,dy,dz],.029,.052);
  finish();
  arm.add(wheel.brake);
  wheel.pivot.add(arm);
  wheel.swingarm=arm;
  wheel.updateSwingarm=()=>{
    arm.rotation.x=rest-Math.atan2(armY-wheel.pivot.position.y,dz);
  };
}

function buildMotorcycle(parent,shape,spec,paint,accent,glass,trim,head,tail){
  const {bike:b,id}=spec,classic=id==='mc22',street=id==='mt03';
  const {mini,sport,adv,barY,barZ,grip,stemZ,pegY,pegZ}=motorcycleControls(spec);
  const {seat:h,width,height}=b,axle=b.base/2,rear=shape.body[0][0];
  const {panel,loft,beam,shell,finish}=vehicleParts(parent);
  const alloy=new T.MeshStandardMaterial({color:0xa5adb4,metalness:.38,roughness:.51});
  const dark=new T.MeshStandardMaterial({color:0x121820,roughness:.84});

  // The top of the saddle at the rider's hips is the specified seat height.
  const crossplane=id==='r1',twin=id==='cf450sr',triple=id==='zx820rr';
  const modern=crossplane||twin||triple;
  const end=mini?-.65:rear+(adv?.139:crossplane?.282:twin?.242:triple?.262:sport?.224:.192);
  const rise=mini?-.048:adv?.055:crossplane?.167:twin?.124:triple?.158:sport?.138:.094;
  if(mini){
    shell(paint,[[-.068,.116,.629,.741],[.065,.165,.604,.859],[.228,.16,.653,.878],[.318,.093,.717,.808]]);
    shell(dark,[[end,.13,h-.149,h-.033],[-.53,.167,h-.134,h],[-.115,.17,h-.121,h],[.012,.107,h-.094,h-.026]]);
  }else{
    shell(paint,[[end,.098,h+rise-.075,h+rise],[-.51,.157,h+rise-.134,h+rise-.012],
      [-.229,.135,h-.162,h-.044],[.115,.128,h-.209,h-.032]]);
    shell(dark,[[-.562,.121,h+rise-.031,h+rise+.004],[-.429,.157,h-.058,h+rise],
      [-.204,.144,h-.062,h],[-.135,.143,h-.076,h],[.071,.102,h-.07,h+.038]]);
    shell(paint,[[-.063,.113,h-.175,h+.025],[.097,sport?.158:.171,h-.198,h+.165],
      [.267,sport?.165:.188,h-.168,h+.19],[.393,.116,h-.059,h+.1]]);
  }
  // Flush rear lens, short plate carrier and a flat registration panel.
  const stopY=h+rise-(mini?.078:.036);
  shell(tail,[[end-.011,.085,stopY-.027,stopY+.022],[end+.03,.096,stopY-.025,stopY+.025]]);
  const plateY=stopY-(mini?.176:.148);
  beam(trim,[0,stopY-.036,end+.075],[0,plateY+.013,rear+.032],.021);
  loft(alloy,[0,.019].map(d=>[
    [-.092,plateY-.057,rear+d],[.092,plateY-.057,rear+d],
    [.092,plateY+.057,rear+.025+d],[-.092,plateY+.057,rear+.025+d]
  ]));

  beam(trim,[-.113,barY-.058,stemZ],[.113,barY-.058,stemZ],.029);
  for(const s of [-1,1]){
    const inner=s*(grip-.052);
    beam(trim,[0,barY-.058,stemZ],[inner,barY,barZ],.017);
    beam(dark,[inner,barY,barZ],[s*width/2,barY,barZ],.024);
    const mirrorY=adv?1.231:height-.035,mx=s*(width/2-.068),mz=barZ+.099;
    beam(trim,[inner,barY,barZ],[mx,mirrorY,mz],.01);
    shell(glass,[[mz-.022,.068,mirrorY-.034,mirrorY+.035],[mz+.021,.055,mirrorY-.022,mirrorY+.023]],mx);
    beam(alloy,[s*.105,pegY,pegZ],[s*.235,pegY,pegZ],.013);
  }
  // A closed profile across the bike and flat inlays on its side faces.
  function profile(mat,w,outline){
    loft(mat,[-w,w].map(x=>outline.map(([z,y])=>[x,y,z])));
  }
  function inlay(mat,w,outline){
    for(const s of [-1,1]){
      const points=outline.map(([z,y])=>[s*w,y,z]);
      panel(mat,s<0?points.reverse():points);
    }
  }
  if(modern){
    // Three silhouettes, each built around the same steering head and rider.
    // The CP4 carries a short belly pan. The twin has a deep fairing and low exhaust.
    if(crossplane){
      profile(paint,.184,[[-.226,.216],[-.109,.674],[.233,.896],[.483,.836],
        [.288,.256],[.156,b.clearance],[-.147,b.clearance]]);
      inlay(trim,.186,[[-.107,.627],[.192,.836],[.401,.79],[.133,.632]]);
      inlay(accent,.187,[[.023,.548],[.353,.701],[.29,.475],[.222,.416]]);
      inlay(dark,.189,[[.105,.546],[.328,.666],[.217,.484]]);
      inlay(trim,.186,[[-.19,.222],[.312,.366],[.233,.219],[.103,.153],[-.127,.152]]);
    }else if(twin){
      profile(paint,.165,[[-.261,.199],[-.123,.623],[.262,.838],[.469,.80],
        [.273,.231],[.086,b.clearance],[-.176,b.clearance]]);
      inlay(accent,.167,[[-.244,.231],[-.217,.328],[.394,.612],[.331,.429],[.13,.254]]);
      inlay(dark,.17,[[-.147,.459],[.196,.726],[.352,.756],[.172,.533]]);
      inlay(trim,.167,[[-.229,.198],[.286,.286],[.074,.155],[-.17,.155]]);
    }else{
      profile(paint,.181,[[-.238,.195],[-.105,.671],[.193,.883],[.462,.809],
        [.303,.269],[.114,b.clearance],[-.156,b.clearance]]);
      inlay(dark,.184,[[-.164,.424],[-.11,.653],[.197,.846],[.306,.826]]);
      inlay(accent,.185,[[-.222,.241],[.346,.47],[.292,.279],[.124,.167],[-.14,.165]]);
      for(let i=0;i<3;i++){
        const z=.031+i*.081;
        inlay(trim,.186,[[z,.381+i*.025],[z+.09,.574+i*.032],[z+.143,.598+i*.032],[z+.044,.405+i*.021]]);
      }
    }
  }else if(sport){
    // One continuous lower fairing, with a rising colour break and a vent.
    profile(paint,.176,[[-.252,.197],[-.139,h-.143],[.233,h+.024],
      [.46,.823],[.305,.268],[.092,b.clearance],[-.147,b.clearance]]);
    inlay(accent,.178,[[-.186,.398],[-.146,.528],[.374,.687],[.348,.56]]);
    inlay(trim,.18,[[.096,.471],[.15,.536],[.347,.594],[.287,.495]]);
    if(classic){
      const blue=new T.MeshStandardMaterial({color:0x1a397f,roughness:.53});
      inlay(blue,.178,[[-.226,.217],[-.199,.302],[.329,.443],[.31,.361]]);
    }
  }else if(mini){
    // Small horizontal single, twin rear springs, high silencer and side cover.
    const backR=factoryWheel(spec,1).radius;
    profile(trim,.116,[[-.214,.228],[-.152,.425],[.076,.425],[.217,.37],[.217,.277],[-.055,.197]]);
    profile(paint,.14,[[-.412,.57],[-.397,.67],[-.03,.672],[-.053,.468],[-.308,.479]]);
    beam(trim,[0,.387,-.025],[0,.795,.319],.055);
    beam(alloy,[-.15,.313,-.057],[.15,.313,-.057],.084,.084,8);
    for(const s of [-1,1]){
      beam(accent,[s*.13,backR,-axle],[s*.13,.648,-.414],.034);
      beam(alloy,[s*.13,.40,-.509],[s*.13,.603,-.433],.039);
    }
    beam(trim,[.101,.305,.094],[.168,.458,-.185],.027);
    shell(alloy,[[-.62,.058,.513,.632],[-.415,.061,.441,.577],[-.179,.046,.413,.5]],.176);
  }else{
    // Exposed twin, flat crankcase cover and radiator.
    profile(trim,.144,[[-.188,.311],[-.096,.582],[.158,h-.088],
      [.308,.611],[.302,.321],[.118,.233],[-.092,.233]]);
    beam(dark,[-.165,.376,-.016],[.165,.376,-.016],.105,.105,8);
    beam(alloy,[-.168,.376,-.016],[.168,.376,-.016],.076,.076,8);
    profile(dark,.117,[[.276,.395],[.263,.625],[.314,.634],[.354,.401]]);
    for(const s of [-1,1]){
      beam(adv?trim:accent,[s*.123,.405,-.154],[s*.123,h-.018,-.482],.026);
      beam(trim,[s*.123,.411,-.155],[s*.123,h-.039,.249],.031);
      beam(alloy,[s*.067,.417,.215],[s*.067,b.clearance+.036,.302],.026);
      beam(alloy,[s*.067,b.clearance+.036,.302],[.125,b.clearance+.047,-.213],.025);
    }
  }
  if(twin){
    beam(trim,[.131,.201,-.14],[.174,.266,-.53],.049,.074,6);
    beam(alloy,[.174,.266,-.53],[.177,.278,-.565],.067,.06,6);
  }else if(!mini){
    const tip=adv?.674:crossplane?.49:triple?.585:.541;
    beam(alloy,[.121,b.clearance+.055,-.18],[.188,.353,-.383],.038);
    beam(adv?alloy:trim,[.188,.353,-.383],[.198,tip,-.784],.062,.078,6);
    beam(dark,[.198,tip,-.784],[.199,tip+.019,-.815],.046,.043,6);
  }

  let lamp;
  function roundLamp(x,y,z,r){
    const housing=r*Math.cos(Math.PI/10);
    beam(trim,[x,y,z-.119],[x,y,z],housing,housing,10);
    panel(head,Array.from({length:10},(_,i)=>{
      const a=(i+.5)*Math.PI/5;
      return [x+r*Math.cos(a),y+r*Math.sin(a),z+.003];
    }));
    lamp=new T.Vector3(x,y,z+.003);
  }
  if(modern){
    // A slim central intake and two swept running lights on the R1, stacked
    // blades on the 450SR, and a broad triangular intake on the 820RR.
    const nose=crossplane?.779:twin?.744:.798;
    const chin=crossplane?.805:twin?.731:.768,brow=crossplane?.955:twin?.971:.941;
    shell(paint,[[.251,.158,h-.056,h+.104],[.49,.207,chin-.055,1.036],[nose,.16,chin,brow]]);
    shell(glass,[[.369,.121,height-.039,height],[.57,.159,.997,1.038],[nose-.058,.112,brow-.036,brow+.024]]);
    function lens(mat,points,offset=.004){
      panel(mat,points.map(([x,y])=>[x,y,nose+offset]));
    }
    function eyes(points){
      for(const s of [-1,1]){
        const outline=points.map(([x,y])=>[s*x,y]);
        lens(head,s===1?outline:outline.reverse(),.009);
      }
    }
    if(crossplane){
      lens(trim,[[-.039,.828],[.039,.828],[.068,.928],[-.068,.928]]);
      eyes([[.056,.899],[.134,.912],[.147,.934],[.075,.923]]);
      for(const s of [-1,1])roundLamp(s*.109,.843,nose+.009,.029);
      for(const s of [-1,1])shell(trim,[[.482,.056,.853,.867],[.608,.079,.837,.859],[.686,.041,.827,.841]],s*.208);
    }else if(twin){
      lens(trim,[[-.132,.929],[0,.746],[.132,.929],[0,.884]]);
      eyes([[.011,.848],[.109,.902],[.149,.953],[.082,.923]]);
      eyes([[.029,.785],[.093,.819],[.122,.877],[.057,.844]]);
      for(const s of [-1,1])shell(accent,[[.494,.049,.778,.814],[.658,.084,.769,.794],[.735,.027,.789,.805]],s*.184);
    }else{
      lens(trim,[[-.094,.786],[.094,.786],[.029,.896],[-.029,.896]]);
      eyes([[.034,.889],[.121,.813],[.151,.912],[.116,.926]]);
      for(const s of [-1,1])shell(trim,[[.518,.057,.772,.797],[.642,.084,.798,.823],[.743,.043,.821,.834]],s*.193);
    }
    lamp=new T.Vector3(.098,twin?.869:.881,nose+.009);
  }else if(sport||adv){
    const top=adv?1.082:classic?.961:1.013,lip=adv?.862:classic?.786:.803;
    shell(paint,[[.247,.169,h-.045,h+.132],[.46,.196,lip-.068,top],[.721,.161,lip,top-(adv?.06:classic?.014:.071)]]);
    shell(glass,[[.358,.128,height-.046,height],[.566,.159,top-.031,top+.018],[.649,.13,top-.072,top-.019]]);
    if(classic){
      for(const s of [-1,1])roundLamp(s*.078,.864,.735,.066);
    }else{
      const cy=adv?.942:.88;
      for(const s of [-1,1]){
        const points=[[.018,-.041],[.115,-.011],[.144,.045],[.038,.02]].map(([x,dy])=>[s*x,cy+dy,.725]);
        panel(head,s>0?points:points.reverse());
      }
      lamp=new T.Vector3(.077,cy,.725);
    }
    if(adv){
      shell(accent,[[.413,.154,.756,.914],[.747,.135,.782,.891],[.92,.075,.769,.807]]);
      for(const s of [-1,1]){
        shell(trim,[[barZ+.036,.082,barY-.049,barY+.04],[barZ+.125,.075,barY-.022,barY+.024]],s*.351);
        shell(trim,[[-.814,.073,.589,.823],[-.48,.079,.566,.836],[-.406,.067,.61,.795]],s*.25);
        shell(alloy,[[-.818,.076,.813,.853],[-.467,.082,.821,.861]],s*.25);
      }
    }
  }else if(street){
    shell(trim,[[.406,.128,.744,.97],[.55,.157,.764,.984],[.628,.124,.806,.944]]);
    for(const s of [-1,1]){
      shell(paint,[[.034,.032,.672,.76],[.261,.052,.555,.876],[.345,.046,.706,.826]],s*.158);
      const eye=[[.022,.909],[.106,.915],[.119,.934],[.043,.932]].map(([x,y])=>[s*x,y,.632]);
      panel(head,s>0?eye:eye.reverse());
    }
    roundLamp(0,.85,.637,.046);
  }else if(mini){
    roundLamp(0,.739,.484,.104);
  }else{
    roundLamp(0,.841,.645,.11);
    shell(accent,[[.413,.104,.925,1.01],[.548,.099,.933,.977]]);
  }
  finish();
  parent.userData.headlamps={center:lamp,head,day:head.emissiveIntensity};
}

function buildFarmTractor(parent,shape,spec,paint,roof,trim,head,tail){
  const [[rear],[guardBack,w],[guardFront],[nose],[front]]=shape.body;
  const [[,bar,seatBack,hoop],[height]]=shape.cabin;
  const axle=spec.wheelbase/2,tyre=factoryWheel(spec,1);
  const frame=[],dark=[],cap=[],lights=[],stops=[];
  // Open operator station, front-folding hoop and short rear drawbar.
  function prism(out,x0,x1,y0,y1,z0,z1,lean=0){
    const a=[x0,y0,z1],b=[x1,y0,z1],c=[x1,y0,z0],d=[x0,y0,z0];
    const e=[x0,y1,z1+lean],f=[x1,y1,z1+lean],g=[x1,y1,z0+lean],h=[x0,y1,z0+lean];
    carQuad(out,a,b,f,e);carQuad(out,b,c,g,f);carQuad(out,c,d,h,g);carQuad(out,d,a,e,h);
    carQuad(out,e,f,g,h);carQuad(out,d,c,b,a);
  }
  prism(frame,-.15,.15,shape.sill,.48,guardBack,front);
  prism(dark,-.14,.14,.39,.72,-axle,nose);
  prism(frame,-.08,.08,.31,.39,rear,guardBack+.045);
  prism(dark,-.165,.165,.405,.605,nose-.025,front-.018);
  // Taper the engine cover into the headlamp panel, leaving the front
  // shoulder sweep below the bonnet clear even at full steering lock.
  const rings=[[hoop-.20,.222,.69,1.21],[hoop,.25,.68,1.19],[nose-.11,.23,.66,1.11],[nose,.19,.68,1.03]]
    .map(([z,x,y,h])=>[[-x,y,z],[x,y,z],[x,h-.055,z],[x-.046,h,z],[-x+.046,h,z],[-x,h-.055,z]]);
  for(let j=1;j<rings.length;j++){
    const a=rings[j-1],b=rings[j];
    for(let i=0;i<a.length;i++){
      const n=(i+1)%a.length;
      carQuad(frame,a[i],a[n],b[n],b[i]);
    }
  }
  for(const [end,out] of [[rings[0].slice().reverse(),frame],[rings.at(-1),dark]])
    for(let i=1;i<end.length-1;i++)out.push(...end[0],...end[i],...end[i+1]);
  prism(dark,-.31,.31,.48,.535,guardFront+.12,hoop);
  prism(dark,-.19,.19,.51,.88,seatBack+.07,guardFront+.11);
  prism(dark,-.237,.237,.88,.956,seatBack,guardFront+.06);
  prism(dark,-.228,.228,.945,1.335,seatBack,seatBack+.075,-.12);
  prism(dark,-.032,.032,1.08,1.25,hoop-.245,hoop-.18,-.105);
  prism(dark,-.153,.153,1.235,1.278,hoop-.412,hoop-.153);
  const y=2*tyre.radius+.067;
  for(const s of [-1,1]){
    const x=tyre.halfTrack*s,span=w-tyre.halfTrack;
    prism(frame,x-span,x+span,y,y+.068,guardBack,guardFront);
    prism(frame,s*.30-.032,s*.30+.032,.53,y+.05,guardBack+.18,guardFront);
    prism(stops,x-.064,x+.064,y,y+.068,guardBack-.012,guardBack+.005);
    prism(dark,s*bar-.03,s*bar+.03,.50,height-.27,hoop-.034,hoop+.034);
    prism(frame,s*bar-.038,s*bar+.038,.50,1.10,hoop-.042,hoop+.042);
    prism(lights,s*.134-.044,s*.134+.044,.927,.99,nose-.005,nose+.009);
  }
  prism(dark,-bar-.03,bar+.03,height-.32,height-.245,hoop-.034,hoop+.034);
  prism(dark,bar-.024,bar+.024,height-.245,height-.14,hoop-.024,hoop+.024);
  prism(cap,bar-.062,bar+.062,height-.14,height,hoop-.062,hoop+.062);
  for(const [triangles,material] of [[frame,paint],[dark,trim],[cap,roof],[lights,head],[stops,tail]]){
    const mesh=carFacets(parent,triangles,material);
    if(material===roof)mesh.userData.hideInHoodView=true;
  }
  parent.userData.headlamps={center:new T.Vector3(.134,.953,nose),head,day:head.emissiveIntensity};
}

// Share the passenger-car shell, wheel cutouts and materials. The upper panels
// and the fixed body are collected by material for the garage and traffic.
// Stats NZ, June 2024 final, tables 1 and 7. Head counts proxy the
// species mix. Empty returns are a separate gameplay choice.
function livestockLoad(sample){
  if(sample<.2)return 'empty';
  const sheep=23583000,cattle=5837000+3679000,pigs=243600;
  const head=(sample-.2)/.8*(sheep+cattle+pigs);
  return head<sheep?'sheep':head<sheep+cattle?'cattle':'pigs';
}

function buildLivestock(parent,{deck,loadFront,loadRear},width,height){
  const length=loadFront-loadRear;
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.9});
  const loads={};
  for(const kind of ['sheep','cattle','pigs']){
    const vertices=[],colors=[],cow=kind==='cattle',pig=kind==='pigs';
    // One vertex-coloured batch per load, including the removable upper deck.
    function part(color,x,y,z,w,h,l,taper=1){
      const ring=(Y,k)=>[[x+w*k/2,Y,z+l*k/2],[x+w*k/2,Y,z-l*k/2],
        [x-w*k/2,Y,z-l*k/2],[x-w*k/2,Y,z+l*k/2]];
      const lo=ring(y-h/2,1),hi=ring(y+h/2,taper);
      carQuad(vertices,...hi);
      carQuad(vertices,...lo.slice().reverse());
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        carQuad(vertices,lo[i],lo[j],hi[j],hi[i]);
      }
      const c=new T.Color(color);
      for(let i=0;i<36;i++)colors.push(c.r,c.g,c.b);
    }
    const levels=cow?1:2,rows=cow?3:5,cols=cow?2:3;
    if(!cow)part(0x555e63,0,deck+height/2-.032,(loadFront+loadRear)/2,width-.16,.064,length-.16);
    for(let level=0;level<levels;level++)for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
      const n=(level*rows+i)*cols+j;
      const x=(j-(cols-1)/2)*(width-.2)/cols;
      const floor=deck+level*height/levels;
      const dir=(j+level)%2?1:-1;
      const z=loadRear+.1+(i+.5)*(length-.2)/rows-dir*(cow ? .16 : .10);
      const scale=1-(n*7%5)*.017;
      const coat=cow?[0x302b28,0x915336,0x392e26][n%3]:
        pig?[0xf39d91,0xf8b4a0,0xe99580][n%3]:[0xf6edd3,0xfff9e9,0xe6d9bb][n%3];
      const face=cow?coat:pig?coat:0x55463c;
      const piece=(color,a,b,c,w,h,l,t)=>part(color,x+a*scale,floor+b*scale,z+c*dir*scale,w*scale,h*scale,l*scale,t);
      const W=cow ? .70 : pig ? .49 : .54,L=cow?1.39:.77,H=cow ? .74 : pig ? .42 : .48;
      const leg=cow ? .54 : pig ? .22 : .35;
      for(const s of [-1,1])for(const f of [-1,1])
        piece(face,s*W*.32,leg/2,f*L*.36,cow ? .12 : .075,leg,cow ? .12 : .085);
      piece(coat,0,leg+H*.38,0,W,H*.76,L,.97);
      piece(coat,0,leg+H*.88,0,W*.97,H*.24,L*.97,.72);
      if(cow){
        piece(0xf3eee1,0,leg+H*.45,-.12,W+.012,H*.77,.34,.98);
        piece(coat,0,1.2,.64,.46,.56,.48,.78);
      }
      const y=(cow?1.45:pig ? .66 : .92)-(n%3)*.026;
      const nose=cow ? .88 : .45;
      piece(face,0,y,nose,cow ? .38 : .26,cow ? .42 : .27,cow ? .39 : .25,.91);
      for(const s of [-1,1]){
        piece(face,s*(cow ? .23 : .15),y+(cow ? .15 : .11),nose,cow ? .17 : .09,pig ? .13 : .07,.08,pig ? .28 : 1);
        piece(0x292425,s*(cow ? .175 : .12),y+.035,nose+(cow ? .13 : .075),.034,.045,.038);
      }
      if(cow||pig)piece(cow?0xe4b49b:0xca6f69,0,y-(cow ? .12 : .04),nose+(cow ? .22 : .14),cow ? .31 : .2,cow ? .16 : .12,cow ? .19 : .095);
    }
    const geo=carFacetGeometry(vertices);
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const mesh=loads[kind]=new T.Mesh(geo,material);
    mesh.name=kind;
    mesh.castShadow=mesh.receiveShadow=true;
    mesh.userData.hideInHoodView=true;
  }
  parent.livestock={loads,pick:livestockLoad};
  const chosen=loads[livestockLoad(Math.random())];
  if(chosen)parent.add(chosen);
}

function buildCommercial(parent,type,shape,spec,paint,roof,glass,trim,head,tail){
  if(shape.commercial.tractor)return buildFarmTractor(parent,shape,spec,paint,roof,trim,head,tail);
  const {deck,cabBody,glassTop,cabHeight,loadFront,loadRear}=shape.commercial,d=spec.dimensions;
  const [[belt,half,back,wind],[height,,,top]]=shape.cabin;
  const rear=shape.body[0][0],front=shape.body.at(-1)[0];
  const end=shape.roofline[2][0];
  const van=type==='campervan',bus=type==='bus';
  const panes=[],cap=[],lights=[],stops=[],dark=[],panels=[],under=[];
  const width=d.width/1000,axle=spec.wheelbase/2;
  // A tapered ring, ordered from the right front corner towards the rear.
  const section=(y,w,a,b)=>[[w,y,a],[w,y,b],[-w,y,b],[-w,y,a]];
  function band(a,b,material){
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      carQuad(material,a[i],a[j],b[j],b[i]);
    }
  }
  function block(out,w,h,l,x,y,z){
    const lo=section(y-h/2,w/2,z+l/2,z-l/2),hi=section(y+h/2,w/2,z+l/2,z-l/2);
    for(const p of [...lo,...hi])p[0]+=x;
    band(lo,hi,out);
    carQuad(out,...lo.slice().reverse());
    carQuad(out,...hi);
  }
  if(spec.rig){
    // The load is on a separate articulated chassis. Only the fifth wheel,
    // fuel tanks, beams and rear cross-member belong to the tractor.
    const {hitch,height}=spec.rig;
    block(panels,width,.14,.095,0,.591,rear+.0475);
    for(const s of [-1,1]){
      block(under,.105,.245,back-rear,s*.371,.855,(back+rear)/2);
      block(panels,.55,.52,1.19,s*.791,.699,back-.687);
      for(const dz of [.305,1.063])block(under,.57,.54,.066,s*.791,.699,back-dz);
      for(const dz of d.tandem?[-.66,.66]:[0])
        block(under,.64,.048,1.055,s*.932,1.041,-axle+dz);
    }
    block(under,.87,height-.96,.83,0,(height+.96)/2,hitch);
    for(let i=0;i<4;i++)block(dark,1.77,.067,.037,0,1.13+i*.188,front+.001);
    block(panels,1.05,.106,.068,0,1.79,front-.034);
    buildSimpleCarShell(parent,{...shape,body:cabBody},spec,paint,trim,{panels,trim:under});
  }else if(deck){
    const start=loadFront??back-.105;
    const r=wheelWell(spec,1).radius;
    const railTop=deck-.08,railHeight=d.box ? .18 : .23;
    const guard=d.underrun?.map(mm=>mm/1000)??[.07,.08,.344];
    const [gh,gl,gy]=guard;
    // The cab and the deck have separate widths. Leave daylight under the bed.
    const bed=(a,b,t)=>block(panels,width,t,b-a,0,deck-t/2,(a+b)/2);
    const archThickness=Math.min(.08,deck-2*r-.055);
    if(archThickness<.08){
      // Keep the declared bed height. Thin the underside above the duals.
      bed(loadRear,-axle-r,.08);
      bed(-axle-r,-axle+r,archThickness);
      bed(-axle+r,start,.08);
    }else bed(loadRear,start,.08);
    block(panels,width*.88,gh,gl,0,gy+gh/2,rear+gl/2);
    for(const s of [-1,1]){
      const beam=s*.36,span=back-rear;
      block(under,.095,railHeight,span,beam,railTop-railHeight/2,rear+span/2);
      if(archThickness<.08)block(under,.095,.08-archThickness,2*r,beam,deck-(.08+archThickness)/2,-axle);
      block(under,.075,railTop-gy,.08,beam,(railTop+gy)/2,rear+.055);
      // Simple tyre guards, each centred on a complete twin assembly.
      const hw=factoryWheel(spec,1),x=s*hw.halfTrack;
      const w=hw.width+2*hw.twinOffset;
      for(const side of [-1,1]){
        const z=-axle+side*(r+.085);
        block(under,w,.33,.065,x,railTop-.165,z);
      }
      if(!d.box){
        const z0=-axle+r+.19,z1=back-.12;
        const outer=s*(width/2-.095);
        for(const y of [.51,railTop-.05])block(under,.065,.075,z1-z0,outer,y,(z1+z0)/2);
        for(const z of [z0,z1])block(under,.065,railTop-.51,.065,outer,(railTop+.51)/2,z);
      }
    }
    buildSimpleCarShell(parent,{...shape,body:cabBody},spec,paint,trim,{panels,trim:under});
  }else buildSimpleCarShell(parent,shape,spec,paint,trim);

  const brow=wind+(top-wind)*(van ? .78 : bus ? .79 : .91);
  const low=section(belt,half,wind,back);
  const high=section(glassTop,half-.044,brow,back+.045);
  const edge=section(cabHeight-.095,half-.065,top,end);
  const lid=section(cabHeight,half-.132,top-(bus ? .36 : .135),end+.085);
  // The windscreen and side windows meet on a painted corner. Each side
  // remains one pane, with the lower edge swept up on the cab-over trucks.
  carQuad(panes,low[3],low[0],high[0],high[3]);
  carQuad(deck?cap:panes,low[1],low[2],high[2],high[1]);
  for(const s of [1,-1]){
    const f=s>0?0:3,b=s>0?1:2;
    const panel=(out,a,b,c,d)=>carQuad(out,...(s>0?[a,b,c,d]:[d,c,b,a]));
    const at=(u,v)=>low[f].map((p,i)=>lerp(lerp(p,low[b][i],u),lerp(high[f][i],high[b][i],u),v));
    const a=at(deck ? .112 : .034,0),c=at(deck ? .85 : .978,0);
    const e=at(deck ? .102 : .033,1),g=at(deck ? .85 : .978,1);
    panel(cap,low[f],a,e,high[f]);
    panel(cap,c,low[b],high[b],g);
    if(deck){
      const shoulder=at(.85,d.box ? .32 : .19);
      panel(panes,a,shoulder,g,e);
      cap.push(...(s>0?[...a,...c,...shoulder]:[...a,...shoulder,...c]));
    }else panel(panes,a,c,g,e);
  }
  band(high,edge,cap);
  band(edge,lid,cap);
  carQuad(cap,...lid);

  if(d.box||d.crate){
    const l=loadFront-loadRear,h=height-deck,mid=(loadFront+loadRear)/2;
    if(d.box){
      block(cap,width,h,l,0,deck+h/2,mid);
      block(dark,.033,h,.012,0,deck+h/2,loadRear-.001);
    }else{
      buildLivestock(parent,shape.commercial,width,h);
      // Three broad bays and two openings keep the livestock body legible.
      block(cap,width,h*.18,l,0,deck+h*.09,mid);
      block(cap,width,h*.82,.08,0,deck+h*.59,loadFront-.04);
      for(const s of [-1,1]){
        const x=s*(width/2-.04);
        for(const t of [0,1/3,2/3,1])
          block(cap,.08,h*.82,.08,x,deck+h*.59,lerp(loadRear+.04,loadFront-.04,t));
        for(const t of [.50,.96])block(cap,.08,.08*h,l-.16,x,deck+t*h,mid);
      }
      for(const t of [.50,.96])block(cap,width-.16,.08*h,.08,0,deck+t*h,loadRear+.04);
    }
  }else if(d.tank){
    const tank=[],length=d.tank.length/1000,w=d.tank.width/1000,depth=d.tank.height/1000;
    const centre=deck+depth/2;
    const ring=(z,k)=>Array.from({length:12},(_,i)=>{
      const a=i*Math.PI/6;
      return [k*w/2*Math.cos(a),centre+k*depth/2*Math.sin(a),z];
    });
    const rings=[ring(loadRear,.78),ring(loadRear+.18,1),ring(loadFront-.18,1),ring(loadFront,.78)];
    for(let i=0;i<12;i++){
      const j=(i+1)%12;
      for(let k=1;k<rings.length;k++)
        carQuad(tank,rings[k-1][i],rings[k-1][j],rings[k][j],rings[k][i]);
      tank.push(0,centre,loadRear,...rings[0][j],...rings[0][i],
        0,centre,loadFront,...rings[3][i],...rings[3][j]);
    }
    carFacets(parent,tank,new T.MeshStandardMaterial({color:0xc1c8cc,roughness:.49,metalness:.28}));
    for(const t of [.2,.8])block(dark,w*.75,.28,.26,0,deck+.14,loadRear+t*length);
  }else if(d.stake){
    const h=d.stake/1000;
    for(const s of [-1,1])for(const t of [.16,.76]){
      const z=lerp(rear,back,t),x=s*(width/2-.105);
      const lo=section(deck,.055,z+.055,z-.055),hi=section(deck+h,.055,z+.055,z-.055);
      for(const p of lo)p[0]+=x;
      for(const p of hi)p[0]+=x*.76;
      band(lo,hi,cap);
      carQuad(cap,...hi);
    }
    block(cap,half*1.92,h*.73,.075,0,deck+h*.365,back-.15);
  }
  const x=half*.72,y=van ? .86 : bus ? .68 : d.box ? .73 : .86;
  for(const s of [-1,1]){
    block(lights,van ? .22 : .29,van ? .21 : .14,.04,s*x,y,front-.012);
    const tailY=deck?deck-.155:.77;
    block(stops,deck ? .24 : .115,deck ? .12 : .34,.035,s*(width/2-.2),tailY,rear+.012);
  }
  if(deck)block(dark,width*.94,.19,.07,0,deck-.165,rear+.04);
  block(dark,half*(van ? .96 : 1.05),deck ? .24 : .17,.04,0,y+.045,front-.011);
  if(deck)block(dark,half*1.81,.13,.11,0,shape.sill+.11,front-.05);
  parent.userData.headlamps={center:new T.Vector3(x,y,front),head,day:head.emissiveIntensity};
  carFacets(parent,cap,roof).userData.hideInHoodView=true;
  carFacets(parent,panes,glass).userData.hideInHoodView=true;
  carFacets(parent,dark,trim).userData.hideInHoodView=true;
  carFacets(parent,lights,head).castShadow=false;
  carFacets(parent,stops,tail).castShadow=false;
}

// Local origin at the fifth wheel. Everything aft of it can yaw and pitch
// independently, including rear lighting, reflectors, landing legs and tyres.
function buildSemitrailer(root,rig,paint,trim,tail,tire){
  const pivot=new T.Group(),chassis=new T.Group(),axles=[];
  root.add(pivot);pivot.add(chassis);
  pivot.position.set(0,rig.height,rig.hitch);
  chassis.position.y=-rig.height;
  const metal=new T.MeshStandardMaterial({color:0xc6cbd0,metalness:.62,roughness:.38});
  const red=new T.MeshStandardMaterial({color:0xb6231e,roughness:.52});
  const amber=new T.MeshStandardMaterial({color:0xffa523,roughness:.45});
  const curtain=rig.kind==='curtain';
  const cargo=curtain?paint:new T.MeshStandardMaterial({color:0x99452e,roughness:.61});
  const {block,tube,finish}=vehicleParts(chassis);
  const {front:f,length:l,width:w,roof:h}=rig,back=f-l,mid=f-l/2,deck=h-(curtain?2.82:2.591);
  const boxL=curtain?l:12.192,boxW=curtain?w:2.438;
  block(cargo,boxW-.074,h-deck-.08,boxL-.086,0,(deck+h)/2,mid);
  for(const s of [-1,1]){
    block(trim,.132,.229,l-.06,s*.466,deck-.124,mid);
    block(metal,.107,.63,.13,s*.775,.887,-2.53);
    block(trim,.265,.066,.238,s*.775,.571,-2.53);
    for(const y of [deck,h-.046])block(metal,.065,.092,boxL,s*(boxW/2-.035),y,mid);
    for(const z of [mid-boxL/2+.046,mid+boxL/2-.046])
      block(metal,.093,h-deck,.092,s*(boxW/2-.048),(deck+h)/2,z);
    for(const y of [.555,.814])block(metal,.078,.099,3.48,s*(w/2-.096),y,-4.51);
    for(const z of [-3.068,-4.45,-5.91])block(trim,.11,.735,.084,s*(w/2-.161),.877,z);
    const count=curtain?23:49;
    for(let i=0;i<count;i++){
      const x=s*(boxW/2-.025),z=mid+boxL*((i+.5)/count-.5);
      if(curtain){
        block(trim,.029,.276,.046,x,deck+.151,z);
        block(metal,.048,.069,.094,x,deck+.148,z);
        if(i%4===1)block(cargo,.033,h-deck-.44,.044,x,deck+(h-deck+.29)/2,z);
      }else block(cargo,.047,h-deck-.196,.13,x,(deck+h)/2,z);
    }
    for(let i=0;i<9;i++)block(i%2?amber:red,.026,.056,.231,s*(w/2-.014),deck-.031,back+.33+i*(l-.66)/8);
    // Barn doors, stainless locking rods and reflective rear markings.
    const rear=mid-boxL/2;
    block(curtain?metal:cargo,boxW/2-.057,h-deck-.091,.068,s*boxW*.247,(deck+h)/2,rear+.036);
    for(const x of [.243,.876]){
      tube(curtain?trim:metal,[s*x,deck+.082,rear],[s*x,h-.069,rear],.024);
      block(trim,.172,.055,.076,s*(x-.057),deck+.526,rear);
    }
    block(trim,.86,.285,.127,s*.756,1.087,back+.065);
    block(tail,.54,.118,.062,s*.863,1.096,back+.014);
    block(metal,.129,.641,.096,s*.713,.822,back+.166);
    for(let j=0;j<3;j++)block(red,.174,.099,.052,s*(.242+j*.32),.503,back+.01);
  }
  block(metal,w-.17,.15,.096,0,.503,back+.067);
  block(trim,w-.06,.13,.17,0,deck-.115,back+.095);
  block(metal,.41,.151,.069,0,1.091,back+.015);
  if(!curtain)for(const z of [back+.16,mid-.12,mid+.12,f-.16,mid-3.046,mid+3.046]){
    block(trim,w,.122,.132,0,deck-.064,z);
    for(const s of [-1,1])block(amber,.09,.08,.129,s*1.168,deck-.044,z);
  }
  finish();
  const radius=.47825;
  for(const distance of rig.axles){
    const spin=new T.Group();
    spin.position.set(0,radius,-distance);
    pivot.add(spin);spin.position.y-=rig.height;
    const p=vehicleParts(spin);
    for(const s of [-1,1]){
      for(const x of [.768,1.081])p.tube(tire,[s*(x-.134),0,0],[s*(x+.134),0,0],radius,radius,24);
      p.tube(metal,[s*1.213,0,0],[s*1.222,0,0],.302,.302,24);
      p.tube(trim,[s*1.222,0,0],[s*1.232,0,0],.216,.216,20);
      p.tube(metal,[s*1.232,0,0],[s*1.242,0,0],.126,.11,10);
      for(let i=0;i<10;i++){
        const a=i*.2*Math.PI;
        p.ball(trim,s*1.224,.251*Math.sin(a),.251*Math.cos(a),.008,.027,.027);
      }
    }
    p.tube(trim,[-.71,0,0],[.71,0,0],.097);
    p.finish();
    axles.push(spin);
  }
  return {pivot,chassis,axles,radius,rig};
}

function contactShadow(){
  const c=document.createElement('canvas');c.width=c.height=128;
  const x=c.getContext('2d'),g=x.createRadialGradient(64,64,10,64,64,62);
  g.addColorStop(0,'rgba(0,0,0,.85)');g.addColorStop(.55,'rgba(0,0,0,.46)');g.addColorStop(1,'rgba(0,0,0,0)');
  x.fillStyle=g;x.fillRect(0,0,128,128);return new T.CanvasTexture(c);
}
