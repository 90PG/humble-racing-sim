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

function buildCarNose(vertices,shape,shoulder,shoulderLow){
  const [outer,yRear,zRear]=shoulder;
  const count=shape.noseEdge.length;
  const top=shape.noseEdge.map(([x,z])=>[x,carHoodHeight(shape,z),z]);
  const rear=top.map(([x],i)=>[i===count-1?outer:x,yRear,zRear]);
  // 保险杠和翼子板向内收同一个坡度，转角两侧的面各自共面。
  const base=top.map(([x,y,z])=>[x===0?0:carBodySideWidth(x,y,shape.frontSill),shape.frontSill,z]);
  const under=base.map(([x,y],i)=>i===count-1?shoulderLow:[x,y,zRear]);
  const mirror=([x,y,z])=>[-x,y,z];
  const pair=(a,b,c,d)=>{
    carQuad(vertices,a,b,c,d);
    carQuad(vertices,mirror(d),mirror(c),mirror(b),mirror(a));
  };
  for(let i=1;i<count;i++){
    pair(rear[i],rear[i-1],top[i-1],top[i]);
    pair(base[i-1],base[i],top[i],top[i-1]);
  }
  pair(shoulderLow,shoulder,top.at(-1),base.at(-1));
  for(let i=1;i<count;i++){
    pair(under[i-1],under[i],base[i],base[i-1]);
  }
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

function buildSimpleCarShell(parent,shape,spec,paint,trim,frame){
  const {body,sill,sideTaper,bumperInset=0,frontSill=sill,frontInset=bumperInset}=shape;
  const vertices=frame?.panels??[];
  const sections=body.map(([z,width,y])=>[[width,y,z],[-width,y,z]]);

  // 车身上沿用大平面构成，轮拱只切在侧板上。
  for(let i=1;i<sections.length;i++){
    const [rightRear,leftRear]=sections[i-1], [rightFront,leftFront]=sections[i];
    if(shape.cockpit&&i===2){
      const [back,cowl,w]=shape.cockpit;
      const edge=z=>{
        const t=(z-rightRear[2])/(rightFront[2]-rightRear[2]);
        return [lerp(rightRear[0],rightFront[0],t),lerp(rightRear[1],rightFront[1],t),z];
      };
      const rb=edge(back),rc=edge(cowl);
      const lb=[-rb[0],rb[1],back],lc=[-rc[0],rc[1],cowl];
      carQuad(vertices,rightRear,leftRear,lb,rb);
      carQuad(vertices,rc,lc,leftFront,rightFront);
      carQuad(vertices,rb,[w,rb[1],back],[w,rc[1],cowl],rc);
      carQuad(vertices,[-w,rb[1],back],lb,lc,[-w,rc[1],cowl]);
    }else if(!shape.noseEdge||i<sections.length-1)carQuad(vertices,rightRear,leftRear,leftFront,rightFront);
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
  quadPair(rearLow,rear[0],midRear[0],bottom(midRear[0]));
  const shoulderLow=bottom(midFront[0],0,frontSill);
  if(shape.noseEdge)buildCarNose(vertices,shape,midFront[0],shoulderLow);
  else quadPair(shoulderLow,midFront[0],front[0],frontLow);

  const shoulders=sections.slice(1,-1).map(section=>section[0]);
  const z0=midRear[0][2],z1=midFront[0][2];
  const outline=shoulders.map(([,y,z])=>[z,y]);
  outline.push([z1,frontSill]);
  const sidePoint=([z,y])=>{
    const i=shoulders.findIndex(([, ,end],i)=>i>0&&z<=end);
    const [wA,yA,zA]=shoulders[i-1], [wB,yB,zB]=shoulders[i];
    const t=(z-zA)/(zB-zA),width=lerp(wA,wB,t);
    const shoulder=lerp(yA,yB,t);
    return [carBodySideWidth(width,shoulder,y,sideTaper),y,z];
  };
  const liners=frame?.trim??[];
  const axleZ=spec.wheelbase/2;
  // A separate cab has a front arch only. The rear wheels sit under the deck.
  const axles=frame?[axleZ]:[axleZ,-axleZ];
  const axleWheels=axles.map((_,i)=>wheelWell(spec,i));
  for(const [i,axle] of axles.entries()){
    const {radius:r,inside,reach}=axleWheels[i];
    const y=r-(spec.rideLift||0);
    const gap=Math.max(.052,shape.archGap??0);
    const radius=r+gap,span=Math.max(radius,reach+.056);
    // Shoulder facets cover steering sweep with up to 40 mm of static lowering.
    const profile=shape.noseEdge||shape.roundedArches||shape.archGap!=null
      ?[[1,.33],[.77,.77],[.33,1]]:[[1,.485],[.485,1]];
    const arch=[[axle+span,axle>0?frontSill:sill],
      ...profile.map(([dz,dy])=>[axle+span*dz,y+radius*dy]),
      ...profile.slice().reverse().map(([dz,dy])=>[axle-span*dz,y+radius*dy]),
      [axle-span,sill]];
    outline.push(...arch);
    if(shape.cockpit||shape.archLiners){
      // 轮拱内侧封住地面视线，前轮内壁给满舵留空间。
      const outer=arch.map(sidePoint),inner=arch.map(([z,y])=>[inside,y,z]);
      const pair=(a,b,c,d)=>{
        carQuad(liners,a,b,c,d);
        carQuad(liners,mirror(d),mirror(c),mirror(b),mirror(a));
      };
      for(let j=1;j<arch.length;j++)pair(outer[j-1],inner[j-1],inner[j],outer[j]);
      for(let j=inner.length-2;j>0;j--){
        const a=inner.at(-1),b=inner[j],c=inner[j-1];
        liners.push(...a,...b,...c,...mirror(c),...mirror(b),...mirror(a));
      }
    }
  }
  outline.push([z0,sill]);
  const points=outline.map(sidePoint);
  const triangles=T.ShapeUtils.triangulateShape(outline.map(([z,y])=>new T.Vector2(z,y)),[]);
  for(const [a,b,c] of triangles){
    vertices.push(...points[c],...points[b],...points[a],
      ...mirror(points[a]),...mirror(points[b]),...mirror(points[c]));
  }

  if(!shape.noseEdge)carQuad(vertices,mirror(frontLow),frontLow,front[0],front[1]);
  carQuad(vertices,rearLow,mirror(rearLow),rear[1],rear[0]);
  // 收在车轮内侧的底板。
  const floorWidth=Math.min(...axleWheels.map(w=>w.inside));
  carQuad(vertices,[-floorWidth,sill,rearLow[2]],[floorWidth,sill,rearLow[2]],
    [floorWidth,frontSill,shape.noseEdge?midFront[0][2]:frontLow[2]],
    [-floorWidth,frontSill,shape.noseEdge?midFront[0][2]:frontLow[2]]);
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

function buildCarCabin(parent,shape,roof,glass){
  const {roofline,glassRoof,cabin}=shape;
  const [beltY,beltW,rearZ,frontZ,rearW=beltW,rearY=beltY]=cabin[0];
  const [roofY,roofW]=cabin[1],taper=(beltW-roofW)/(roofY-beltY);
  const point=([z,y],side)=>{
    const t=clamp((frontZ-z)/(frontZ-rearZ),0,1);
    const x=lerp(beltW,rearW,t)-taper*(y-lerp(beltY,rearY,t));
    return [side*x,y,z];
  };
  const roofVertices=[],glassVertices=[];
  for(let i=1;i<roofline.length;i++){
    const a=roofline[i-1],b=roofline[i];
    carQuad(glassRoof.includes(i-1)?glassVertices:roofVertices,point(a,-1),point(a,1),point(b,1),point(b,-1));
  }
  let contour=roofline;
  if(shape.rearPillar!=null){
    const a=roofline[0],b=roofline.at(-1),c=roofline.at(-2),z=shape.rearPillar;
    const base=[z,lerp(a[1],b[1],(z-a[0])/(b[0]-a[0]))];
    contour=[...roofline.slice(0,-1),base];
    roofVertices.push(...point(b,1),...point(c,1),...point(base,1),
      ...point(base,-1),...point(c,-1),...point(b,-1));
  }
  // One continuous pane per side, bounded by the model's roofline and rear quarter.
  const triangles=T.ShapeUtils.triangulateShape(contour.map(([z,y])=>new T.Vector2(z,y)),[]);
  for(const [a,b,c] of triangles){
    glassVertices.push(...point(contour[c],1),...point(contour[b],1),...point(contour[a],1),
      ...point(contour[a],-1),...point(contour[b],-1),...point(contour[c],-1));
  }
  carFacets(parent,roofVertices,roof).userData.hideInHoodView=true;
  carFacets(parent,glassVertices,glass).userData.hideInHoodView=true;
}

function buildFramedWindscreen(parent,base,top,border,trim,glass){
  const [beltW,beltY,frontZ]=base,[roofW,roofY,roofZ]=top;
  const inset=border/Math.hypot(roofY-beltY,roofZ-frontZ);
  const contour=(edge,bottom,upper,corner)=>{
    const shoulder=upper-corner;
    const width=t=>lerp(beltW,roofW,t)-edge;
    const point=(x,t)=>[x,lerp(beltY,roofY,t),lerp(frontZ,roofZ,t)];
    return [point(-width(bottom),bottom),point(width(bottom),bottom),
      point(width(shoulder),shoulder),point(width(upper)-corner,upper),
      point(-width(upper)+corner,upper),point(-width(shoulder),shoulder)];
  };
  // 玻璃和窗框共用边缘，窗框的上角只切一刀。
  const outer=contour(0,0,1,.055),inner=contour(border,inset,1-inset,.038);
  const frame=[],pane=[];
  for(let i=0;i<outer.length;i++){
    const next=(i+1)%outer.length;
    carQuad(frame,outer[i],outer[next],inner[next],inner[i]);
    carQuad(frame,inner[i],inner[next],outer[next],outer[i]);
  }
  for(let i=1;i<inner.length-1;i++){
    pane.push(...inner[0],...inner[i],...inner[i+1],...inner[i+1],...inner[i],...inner[0]);
  }
  carFacets(parent,frame,trim);
  carFacets(parent,pane,glass);
}

function buildConvertibleCabin(parent,shape,trim,glass){
  const [back,cowl,w]=shape.cockpit;
  const [,beltW,frontZ,roofY,roofW,roofZ]=shape.windscreen;
  const [z0,,y0]=shape.body[1],[z1,,y1]=shape.body.at(-2);
  const deckY=z=>lerp(y0,y1,(z-z0)/(z1-z0));
  const beltY=deckY(frontZ)-.005;
  const rim=[[-w,deckY(back),back],[w,deckY(back),back],[w,deckY(cowl),cowl],[-w,deckY(cowl),cowl]];
  const floor=rim.map(([x,,z])=>[x,.55,z]);
  const tub=[];
  carQuad(tub,floor[3],floor[2],floor[1],floor[0]);
  for(let i=0;i<rim.length;i++){
    const next=(i+1)%rim.length;
    carQuad(tub,rim[next],rim[i],floor[i],floor[next]);
  }
  carFacets(parent,tub,trim);
  const cabin=new T.Group();
  cabin.userData.hideInHoodView=true;
  parent.add(cabin);
  buildFramedWindscreen(cabin,[beltW,beltY,frontZ],[roofW,roofY,roofZ],shape.windscreenFrame,trim,glass);
  for(const side of [-1,1]){
    carBox(cabin,trim,.35,.24,.12,side*.30,deckY(back)-.13,back+.24).rotation.x=-.19;
  }
}

function build458Stripe(parent,shape){
  const {body,roofline}=shape;
  const [rear,shoulder,hood,nose]=body.map(([z,,y])=>[z,y]);
  const deckPoint=(z,a,b)=>[z,lerp(a[1],b[1],(z-a[0])/(b[0]-a[0]))];
  const panels=[
    [rear,shoulder],
    [shoulder,deckPoint(roofline.at(-1)[0]-.015,shoulder,hood)],
    [deckPoint(roofline[0][0]+.015,shoulder,hood),hood],
    [hood,nose],
    [roofline[2],roofline[1]]
  ];
  for(const [color,lanes] of [[0x244178,[[-.105,.105]]],[0xf1eee4,[[-.154,-.105],[.105,.154]]]]){
    const material=new T.MeshStandardMaterial({color,roughness:.86});
    const deck=[],roof=[];
    for(const [i,[[z0,y0],[z1,y1]]] of panels.entries()){
      for(const [left,right] of lanes)carQuad(i===panels.length-1?roof:deck,
        [left,y0+.004,z0],[left,y1+.004,z1],[right,y1+.004,z1],[right,y0+.004,z0]);
    }
    carFacets(parent,deck,material).castShadow=false;
    const roofStripe=carFacets(parent,roof,material);
    roofStripe.castShadow=false;
    roofStripe.userData.hideInHoodView=true;
  }
}

function buildCarDetails(parent,type,shape,paint,trim,head,tail){
  const {body,sill,bumperInset=0,frontInset=bumperInset,frontSill=sill}=shape;
  const [rear]=body[0];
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
    const points=outline.map(([x,y])=>[x,y,z+direction*(offset-inset*(top-y)/(top-lower))]);
    if(!isFront)points.reverse();
    panel(vertices,points);
  };
  const lightPair=(outline,isFront,offset)=>{
    const vertices=isFront?headlights:taillights;
    endPanel(vertices,outline,isFront,offset);
    endPanel(vertices,outline.map(([x,y])=>[-x,y]).reverse(),isFront,offset);
  };
  const rectLights=(x,y,w,h,isFront)=>lightPair(rect(x,y,w,h),isFront);
  const roundLights=(x,y,r,isFront,offset)=>lightPair(circle(x,y,r,12),isFront,offset);
  const splitGrille=(inner,outer,bottom,top,taper)=>{
    const outline=[[inner,bottom],[outer-taper,bottom],[outer,bottom+(top-bottom)*.68],
      [outer-.018,top],[inner+.012,top]];
    endPanel(grille,outline,true);
    endPanel(grille,outline.map(([x,y])=>[-x,y]).reverse(),true);
  };
  const hoodLights=lens=>{
    for(const side of [-1,1]){
      const points=lens.map(([x,z])=>[side*x,carHoodHeight(shape,z)+.007,z]);
      if(side>0)points.reverse();
      panel(headlights,points);
    }
  };
  const hoodRectLights=(x,z,w,d)=>hoodLights(rect(x,z,w,d));

  switch(type){
    case 'c6z06':
      hoodRectLights(.59,2.02,.21,.25);
      for(const x of [.41,.62]){
        for(const sign of [-1,1])endPanel(grille,circle(x*sign,.745,.092,12),false,.008);
        roundLights(x,.745,.066,false,.015);
      }
      endPanel(grille,rect(0,.53,.42,.165),false);
      endPanel(grille,[[-.69,.18],[.69,.18],[.61,.34],[-.61,.34]],false);
      endPanel(taillights,rect(0,.818,.34,.018),false);
      for(const side of [-1,1])carBox(parent,trim,.17,.081,.12,.948*side,.87,.46);
      carBox(parent,trim,1.58,.035,.12,0,.884,-2.156);
      break;
    case 'f458italia':
    case 'f458speciale': {
      const [z0,,y0]=body.at(-2),[z1,,y1]=body.at(-1);
      for(const side of [-1,1]){
        const lens=[[.51,2.205],[.62,2.17],[.78,1.80],[.69,1.87]];
        const points=lens.map(([x,z])=>[side*x,lerp(y0,y1,(z-z0)/(z1-z0))+.008,z]);
        panel(headlights,side>0?points:points.reverse());
      }
      roundLights(.692,.708,.075,false);
      const inlet=[[.09,.208],[.583,.187],[.614,.332],[.148,.334]];
      endPanel(grille,inlet,true);
      endPanel(grille,inlet.map(([x,y])=>[-x,y]).reverse(),true);
      for(const x of [-.113,0,.113])endPanel(grille,circle(x,.258,.044,8),false);
      if(shape.stripe)build458Stripe(parent,shape);
      break;
    }
    case 'a3rally':
      endPanel(grille,[[-.36,.414],[.36,.414],[.49,.665],[-.49,.665]],true);
      rectLights(.615,.686,.25,.058,true);
      rectLights(.602,.750,.287,.080,false);
      break;
    case 'e90':
      lightPair([[.33,.57],[.56,.543],[.688,.573],[.714,.664],[.386,.634]],true);
      lightPair([[.325,.752],[.709,.732],[.745,.889],[.48,.884],[.325,.83]],false);
      splitGrille(.018,.313,.474,.643,.041);
      endPanel(grille,rect(0,.355,.93,.072),true);
      endPanel(grille,rect(0,.698,.374,.12),false);
      break;
    case 'm3g80':
      rectLights(.535,.60,.28,.058,true);
      rectLights(.585,.80,.32,.075,false);
      splitGrille(.017,.384,.269,.668,.025);
      endPanel(grille,rect(0,.667,.389,.113),false);
      break;
    case 'x6mf96':
      rectLights(.622,.886,.306,.060,true);
      rectLights(.608,1.008,.340,.063,false);
      splitGrille(.02,.432,.653,.915,.07);
      endPanel(grille,rect(0,.496,.884,.108),true);
      endPanel(grille,rect(0,.738,.385,.118),false);
      break;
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
      rectLights(.525,.65,.31,.10,true);
      rectLights(.612,.730,.267,.109,false);
      endPanel(grille,[[-.235,.604],[.235,.604],[.278,.676],[-.278,.676]],true);
      carBox(parent,trim,.31,.045,.21,0,.891,1.28).rotation.x=.085;
      break;
    case 'ek9':
      rectLights(.51,.466,.25,.058,true);
      rectLights(.647,.698,.135,.149,false);
      break;
    case 's2000': {
      hoodLights([[.500,2.002],[.530,1.920],[.706,1.814],[.770,1.821],[.728,1.918],[.633,1.952]]);
      endPanel(grille,[[-.386,.213],[.386,.213],[.461,.252],[.465,.414],[-.465,.414],[-.461,.252]],true);
      lightPair([[.438,.640],[.718,.620],[.72,.718],[.480,.720]],false);
      const hoops=new T.Group();
      hoops.userData.hideInHoodView=true;
      parent.add(hoops);
      const hoopGeometry=new T.TorusGeometry(.115,.025,6,8,Math.PI);
      for(const side of [-1,1]){
        const x=side*.31;
        const hoop=carMesh(hoops,hoopGeometry,trim);
        hoop.position.set(x,.946,-.77);
        for(const leg of [-1,1]){
          carBox(hoops,trim,.046,.135,.048,x+leg*.115,.88,-.77);
        }
      }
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
      lightPair([[.38,.463],[.647,.469],[.696,.664],[.552,.647]],true);
      endPanel(grille,rect(0,.529,.634,.141),true);
      endPanel(grille,rect(0,.306,.757,.098),true);
      rectLights(.623,.784,.182,.29,false);
      endPanel(grille,rect(0,.427,.354,.102),false);
      break;
    case 'utility16':
      lightPair([[.302,.764],[.755,.763],[.794,.864],[.51,.83]],true);
      endPanel(grille,rect(0,.78,.605,.101),true);
      endPanel(grille,[[-.59,.36],[.59,.36],[.479,.608],[-.479,.608]],true);
      lightPair([[.354,.951],[.771,.872],[.799,1.083],[.526,1.055]],false);
      endPanel(grille,rect(0,.725,.381,.117),false);
      break;
    case 'gt93':
      hoodLights([[.302,2.198],[.596,1.898],[.756,1.947],[.68,2.167]]);
      endPanel(grille,[[-.395,.205],[.395,.205],[.476,.404],[-.476,.404]],true);
      for(const x of [.329,.446,.563,.68])roundLights(x,.672,.051,false,.013);
      endPanel(grille,rect(0,.669,1.49,.176),false);
      endPanel(grille,rect(0,.421,.37,.116),false);
      break;
    case 'tour01':
      lightPair([[.317,.492],[.723,.532],[.746,.657],[.328,.635]],true);
      endPanel(grille,rect(0,.561,.568,.165),true);
      endPanel(grille,rect(0,.289,1.012,.096),true);
      lightPair([[.24,.719],[.738,.654],[.766,.839],[.242,.846]],false);
      endPanel(grille,rect(0,.733,.37,.124),false);
      break;
    case 'sport95':
      rectLights(.545,.562,.421,.137,true);
      endPanel(grille,rect(0,.561,.56,.112),true);
      endPanel(grille,rect(0,.315,.897,.172),true);
      roundLights(.646,.719,.107,false);
      roundLights(.419,.719,.079,false);
      endPanel(grille,rect(0,.556,.392,.135),false);
      break;
    case 'saloon03':
      lightPair([[.328,.57],[.534,.495],[.701,.50],[.769,.607],[.711,.693],[.566,.67],[.361,.637]],true);
      endPanel(grille,rect(0,.559,.543,.212),true);
      lightPair([[.343,.671],[.757,.604],[.779,.864],[.535,.851]],false);
      break;
    case 'sedan05':
      lightPair([[.31,.54],[.69,.56],[.72,.69],[.35,.64]],true);
      endPanel(grille,rect(0,.59,.55,.105),true);
      endPanel(grille,rect(0,.32,.88,.095),true);
      lightPair([[.43,.69],[.72,.63],[.735,.895],[.47,.86]],false);
      endPanel(grille,rect(0,.67,.36,.12),false);
      break;
    case 'pickup15':
      lightPair([[.417,.869],[.776,.899],[.815,1.034],[.423,1.01]],true);
      endPanel(grille,[[-.34,.66],[.34,.66],[.45,.995],[-.45,.995]],true);
      rectLights(.75,.925,.16,.45,false);
      endPanel(grille,rect(0,1.1,.28,.065),false);
      carBox(parent,trim,1.66,.12,.14,0,.45,rear+.070);
      carFacets(parent,[
        -.79,1.254,-2.67, -.79,1.254,-1.16, .79,1.254,-1.16,
        -.79,1.254,-2.67, .79,1.254,-1.16, .79,1.254,-2.67
      ],trim);
      break;
    case 'van20':
      lightPair([[.429,.626],[.812,.685],[.85,.906],[.455,.794]],true);
      endPanel(grille,rect(0,.542,.86,.384),true);
      endPanel(grille,rect(0,.355,1.15,.085),true);
      rectLights(.805,.84,.155,.55,false);
      endPanel(grille,rect(0,.83,.39,.125),false);
      break;
    case 'f45tourer':
      splitGrille(.017,.347,.555,.734,.046);
      endPanel(grille,rect(0,.366,.925,.109),true);
      lightPair([[.375,.668],[.711,.714],[.754,.792],[.413,.748]],true);
      lightPair([[.415,.858],[.742,.875],[.763,.935],[.446,.912]],false);
      endPanel(grille,rect(0,.650,.33,.091),false);
      break;
    case 'na8': {
      const [z0,,y0]=body.at(-2),[z1,,y1]=body.at(-1);
      const hoodY=z=>lerp(y0,y1,(z-z0)/(z1-z0));
      for(const side of [-1,1]){
        const x=side*.462,zRear=1.54,zFront=1.79,halfWidth=.145;
        const rearBase=hoodY(zRear)+.004,frontBase=hoodY(zFront)+.010;
        const rearTop=rearBase+.055,frontTop=frontBase+.255;
        const point=(lx,y,z)=>[x+lx,y,z];
        const a=point(-halfWidth,rearBase,zRear),b=point(halfWidth,rearBase,zRear);
        const c=point(halfWidth,frontBase,zFront),d=point(-halfWidth,frontBase,zFront);
        const e=point(-halfWidth,rearTop,zRear+.035),f=point(halfWidth,rearTop,zRear+.035);
        const g=point(halfWidth,frontTop,zFront),h=point(-halfWidth,frontTop,zFront);
        const pod=[];
        carQuad(pod,a,b,c,d);carQuad(pod,a,d,h,e);carQuad(pod,b,f,g,c);
        carQuad(pod,e,h,g,f);carQuad(pod,a,e,f,b);carQuad(pod,d,c,g,h);
        carFacets(parent,pod,paint);
        const faceY=frontBase+.1275,faceZ=zFront+.005;
        panel(grille,circle(x,faceY,.126,16).map(([lx,ly])=>[lx,ly,faceZ]));
        panel(headlights,circle(x,faceY,.114,16).map(([lx,ly])=>[lx,ly,faceZ+.003]));
      }
      endPanel(grille,rect(0,.297,.796,.151),true);
      rectLights(.342,.507,.29,.092,false);
      break;
    }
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
  carFacets(parent,taillights,tail).castShadow=false;
  if(grille.length)carFacets(parent,grille,trim).castShadow=false;

  if(shape.wing){
    const [z,y,height]=shape.wing,material=type==='wrxsti'||type==='gt93'||type==='sport95'?paint:trim;
    const wing=new T.Group();
    wing.userData.hideInHoodView=true;
    parent.add(wing);
    carBox(wing,material,1.52,.062,.235,0,y,z);
    for(const side of [-1,1]){
      const highArch=type==='gt93';
      const support=carBox(wing,material,highArch?.116:.088,height,highArch?.23:.126,
        side*(highArch?.699:.625),y-height*.5,z);
      support.rotation.x=type==='wrxsti'?.17:-.25;
      if(highArch)support.rotation.z=side*.205;
    }
  }
}

const DRIVING_WHEEL_SEGMENTS=32;

// The spinning alloy is a single indexed mesh. Local +Y points out of the car.
// Radii and spoke widths are relative to the rim. Axial clearances are in metres.
function buildSpokeRim(radius,inner,width,design,lugs){
  const {count,sections,paired,hub=.32,lip=.085,step=.018,dish=.073,cap=.137,bolts=0}=design;
  const seat=width/2,edge=1-lip,turn=Math.PI*2;
  const faceY=Math.min(seat-.004,Math.max(.044,seat-.004-step*radius));
  const hubY=Math.min(seat-.005,Math.max(.040,faceY-dish*radius));
  const height=r=>lerp(hubY,faceY,clamp((r-hub)/(edge-hub),0,1));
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
  band(edge,faceY-.011,edge,faceY,.42);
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
function wheelGeometry({width,radius,rimRadius,rimWidth,innerRadius,discRadius,brakeGap},style,spec,big=false){
  const half=width/2,seat=rimWidth/2;
  const tyre=spec.bike?wheelLathe([[rimRadius,-seat],[rimRadius+.01,-half],
    ...Array.from({length:13},(_,i)=>{
      const a=i*Math.PI/12;
      return [radius-half*.76*(1-Math.sin(a)),-half*Math.cos(a)];
    }),[rimRadius+.01,half],[rimRadius,seat]]):wheelLathe([[rimRadius,-seat],[rimRadius+.014,-half],
    [radius-.012,-half],[radius,.012-half],[radius,half-.012],
    [radius-.012,half],[rimRadius+.014,half],[rimRadius,seat]]);
  const {wheelFace,rimDesigns}=game.simulation;
  const rim=buildSpokeRim(rimRadius,innerRadius,rimWidth,rimDesigns[style],rimDesigns[wheelFace(spec,0)].lugs??5);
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
    const base=factoryWheel(spec,axle),stock=wheelGeometry(base,style,spec);
    const {halfTrack,radius,width}=base;
    const spread=axle&&spec.dimensions?.tandem?spec.dimensions.tandem/2000:0;
    for(const dz of spread?[spread,-spread]:[0])for(const side of spec.bike?[1]:[-1,1]){
      const pivot=new T.Group(),spin=new T.Group();
      pivot.position.set(side*halfTrack,radius,z+dz);
      parent.add(pivot);
      pivot.add(spin);
      const rubber=carMesh(spin,stock.tyre,tire),alloy=carMesh(spin,stock.rim,rim);
      const brake=carMesh(pivot,stock.brake,brakeMaterial);
      rubber.rotation.z=alloy.rotation.z=brake.rotation.z=-side*Math.PI/2;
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
      wheels.push({pivot,spin,rubber,alloy,innerTyre,innerRim,brake,stock,front:z>0,side,z:z+dz,radius,width,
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
    const geo=useStock?first.stock:wheelGeometry(fit,face,spec,big);
    if(first.rubber.geometry!==first.stock.tyre){
      first.rubber.geometry.dispose();
      first.alloy.geometry.dispose();
      first.brake.geometry.dispose();
    }
    for(const w of pair){
      w.rubber.geometry=geo.tyre;
      w.alloy.geometry=geo.rim;
      w.brake.geometry=geo.brake;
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

// Batch the small tubes, panels and fasteners by material. The same indexed
// parts are used by the player, the garage and the instanced street fleet.
function vehicleParts(parent,faceted=false){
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
    add(mat,new T.SphereGeometry(1,faceted?8:12,faceted?4:8).scale(w,h,l).translate(x,y,z));
  }
  function tube(mat,a,b,r,end=r,n=10){
    const start=new T.Vector3(...a),v=new T.Vector3(...b).sub(start);
    const center=start.addScaledVector(v,.5);
    const geo=new T.CylinderGeometry(end,r,v.length(),faceted?Math.min(n,6):n);
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()));
    add(mat,geo.translate(center.x,center.y,center.z));
  }
  // Cross sections from rear to front, with bevelled upper shoulders.
  function fairing(mat,rows){
    const rings=rows.map(([z,x,lo,hi])=>[
      [-x*.67,lo,z],[x*.67,lo,z],[x,lerp(lo,hi,.52),z],
      [x*.68,hi,z],[-x*.68,hi,z],[-x,lerp(lo,hi,.52),z]]);
    const p=[];
    for(let j=0;j<6;j++){
      const k=(j+1)%6;
      for(let i=1;i<rings.length;i++)carQuad(p,rings[i-1][j],rings[i-1][k],rings[i][k],rings[i][j]);
      for(const [a,b,c] of [[rings[0],k,j],[rings.at(-1),j,k]])
        if(b&&c)p.push(...a[0],...a[b],...a[c]);
    }
    add(mat,carFacetGeometry(p));
  }
  function finish(){
    for(const [mat,vertices] of batches)carFacets(parent,vertices,mat);
  }
  return {block,ball,tube,fairing,finish};
}

// The fork legs and mudguard turn with the wheel but do not spin with it.
function motorcycleFork(wheel,spec,paint){
  const fork=new T.Group(),{tube,block,finish}=vehicleParts(fork,true);
  const alloy=new T.MeshStandardMaterial({color:0xabb7c4,metalness:.64,roughness:.38});
  const gold=['mt03','monkey125','gsxr750'].includes(spec.id)?new T.MeshStandardMaterial({color:0xc59146,metalness:.57,roughness:.43}):alloy;
  const {radius,z}=wheel,high=spec.id==='vstrom650',mini=spec.id==='monkey125';
  const top=mini?.886:high?1.078:spec.id==='mc22'?.805:spec.id==='gsxr750'?.864:.97;
  for(const s of [-1,1]){
    const x=s*.098;
    tube(gold,[x,0,0],[x,top-radius,(mini?.31:high?.343:.443)-z],.026,.033);
    tube(alloy,[x,0,0],[x,(mini?.438:.525)-radius,mini?-.072:-.092],.035,.034);
  }
  for(let i=-4;i<=4;i++){
    const t=i*.146,r=radius+.035;
    block(paint,.146,.021,.061,0,r*Math.cos(t),r*Math.sin(t),t);
  }
  finish();
  wheel.pivot.add(fork);
  wheel.fork=fork;
}

function bikeBars(sp){
  if(sp.id==='monkey125')return [.969,.244];
  if(sp.id==='vstrom650')return [1.115,.29];
  return [sp.id==='mc22'?.852:sp.id==='gsxr750'?.90:1.005,.39];
}

function buildMonkey(parent,shape,spec,paint,accent,glass,trim,head,tail){
  const {seat:h,width,base,height}=spec.bike,r=base/2,rear=shape.body[0][0];
  const {tube,ball,block,fairing,finish}=vehicleParts(parent,true);
  const chrome=new T.MeshStandardMaterial({color:0xc5ccd1,metalness:.38,roughness:.54});
  const black=new T.MeshStandardMaterial({color:0x11151b,roughness:.85});
  const [y,z]=bikeBars(spec);
  const rearR=factoryWheel(spec,1).radius;
  // Short wheelbase, deep bench seat, pressed steel tank, twin shocks and high exhaust.
  fairing(black,[[-.64,.099,h-.125,h-.04],[-.51,.165,h-.131,h],
    [-.13,.17,h-.122,h],[.008,.12,h-.105,h-.024]]);
  ball(paint,.0,.747,.131,.156,.126,.186);
  ball(chrome,0,.871,.115,.039,.01,.036);
  tube(trim,[0,.453,.001],[0,.815,.328],.067);
  block(trim,.26,.189,.233,0,.299,-.06);
  block(black,.175,.137,.166,0,.339,.122,.14);
  for(let j=0;j<6;j++)block(chrome,.196,.134,.009,0,.345,.057+j*.024,.14);
  block(tail,.135,.059,.044,0,.608,-.647);
  tube(trim,[0,.608,-.647],[0,.444,rear+.022],.02);
  block(chrome,.177,.106,.018,0,.438,rear+.009);
  for(const side of [-1,1]){
    const x=side*.132;
    tube(trim,[x,rearR,-r],[x,.32,-.086],.03,.043);
    tube(chrome,[x,rearR,-r],[x,.648,-.419],.029,.035);
    for(let j=0;j<7;j++)tube(accent,[x,.346+j*.037,-.537+j*.014],[x,.361+j*.037,-.531+j*.014],.042);
    tube(trim,[x,.332,-.08],[x,.638,-.5],.022);
    ball(paint,x,.547,-.23,.035,.103,.132);
    tube(chrome,[x,.28,-.062],[side*.212,.28,-.062],.015);
    tube(chrome,[x,.292,-.08],[side*.158,.292,-.08],.091);
    tube(chrome,[0,.86,.317],[side*.259,y,z],.015);
    tube(black,[side*.259,y,z],[side*width/2,y,z],.021);
    tube(chrome,[side*.211,y,z],[side*.287,height-.045,z+.105],.008);
    ball(glass,side*.287,height-.045,z+.105,.051,.045,.018);
    ball(accent,side*.154,.779,.438,.032,.032,.034);
  }
  tube(chrome,[0,.741,.293],[0,.741,.485],.11,.118,16);
  ball(head,0,.741,.483,.099,.099,.037);
  tube(chrome,[.085,.318,.201],[.155,.214,.184],.022);
  tube(chrome,[.155,.214,.184],[.169,.471,-.19],.023);
  tube(black,[.169,.471,-.19],[.169,.603,-.594],.059,.069);
  block(chrome,.041,.098,.389,.224,.545,-.403,.313);
  for(let i=0;i<6;i++)ball(black,.246,.506+i*.016,-.291-i*.05,.005,.013,.017);
  finish();
  parent.userData.headlamps={center:new T.Vector3(0,.741,.49),head,day:head.emissiveIntensity};
}

// A separate group keeps the human's appearance out of the vehicle's paint
// and its physical mass. The driver sits on the right in the two NZ roadsters.
function buildDriver(parent,shape,spec,trim){
  const group=new T.Group(),{tube,ball,block,finish}=vehicleParts(group,true);
  group.userData.driver=true;
  group.name='Driver';
  const helmet=new T.MeshStandardMaterial({color:0xf6f4ee,roughness:.51,metalness:.08});
  const suit=new T.MeshStandardMaterial({color:0x21447d,roughness:.68});
  const visor=new T.MeshStandardMaterial({color:0x142534,roughness:.3,metalness:.25});
  const black=new T.MeshStandardMaterial({color:0x111722,roughness:.67});
  const white=new T.MeshStandardMaterial({color:0xdde5ec,roughness:.6});
  const b=spec.bike,mini=spec.id==='monkey125',tuck=spec.id==='mc22'||spec.id==='gsxr750';
  const upright=mini||spec.id==='vstrom650';
  const x=b?0:.30,y=b?b.seat:.455,z=b?(mini?-.212:-.155):shape.cockpit[0]+.359;
  const sy=y+(tuck?.386:upright?.565:b?.507:.506),sz=z+(tuck?.384:upright?.092:b?.211:-.04);
  const hy=sy+.186,hz=sz+(tuck?.123:.062);
  const [barY,barZ]=b?bikeBars(spec):[y+.355,z+.37];
  const arm=b?.268:.217;
  ball(suit,x,y+.074,z,.156,.118,.175);
  tube(suit,[x,y+.1,z],[x,sy,sz],.144,.172,14);
  ball(suit,x,sy-.038,sz,.195,.101,.123);
  tube(black,[x,sy,sz],[x,sy+.104,sz+.032],.08);
  // Belt, two piping seams, contrasting shoulder pads and racing gloves.
  tube(black,[x,y+.122,z],[x,y+.158,z+.013],.15);
  for(const side of [-1,1]){
    const a=x+side*.139;
    tube(white,[x+side*.094,y+.171,z-.091],[x+side*.133,sy-.032,sz-.103],.012);
    const elbow=[x+side*arm,sy-(tuck?.193:.226),sz+(b?.047:.128)];
    const wrist=[x+side*(b?b.width/2-.075:.137),barY,barZ];
    tube(suit,[a,sy,sz],elbow,.079,.061);
    tube(suit,elbow,wrist,.063,.042);
    ball(black,x+side*.178,sy-.024,sz,.071,.075,.075);
    ball(white,x+side*.178,sy+.016,sz,.065,.049,.07);
    ball(black,...elbow,.065,.065,.07);
    ball(black,...wrist,.053,.049,.056);
    if(b){
      const knee=[side*.183,y-(mini?.158:.207),mini?.024:tuck?.133:.104];
      const foot=[side*.18,mini?.314:.362,mini?-.044:tuck?-.222:-.134];
      tube(suit,[side*.094,y+.061,z],knee,.091,.077);
      ball(black,...knee,.084,.081,.082);
      tube(suit,knee,foot,.074,.052);
      tube(black,foot,[foot[0],foot[1]+.108,foot[2]+.024],.054,.063);
      ball(black,...foot,.064,.056,.11);
    }else{
      tube(suit,[a,y+.061,z],[x+side*.099,y+.1,z+.3],.08,.067);
      tube(black,[x+side*.139,sy-.006,sz+.071],[x+side*.085,y+.149,z+.122],.022);
    }
  }
  if(!b){
    for(let j=0;j<16;j++){
      const p=i=>[x+.137*Math.cos(i*Math.PI/8),barY+.137*Math.sin(i*Math.PI/8),barZ];
      tube(black,p(j),p(j+1),.016);
    }
    block(trim,.275,.026,.026,x,barY,barZ);
    tube(trim,[x,barY,barZ],[x,barY-.061,shape.cockpit[1]],.039);
  }
  // Broad crown and a single wraparound visor band.
  function shell(mat,rows){
    const rings=rows.map(([dy,w,back,front])=>[
      [-.62*w,back],[.62*w,back],[w,back*.48],[w,front*.56],
      [.64*w,front],[-.64*w,front],[-w,front*.56],[-w,back*.48]
    ].map(([dx,dz])=>[x+dx,hy+dy,hz+dz]));
    const faces=[];
    for(let i=0;i<8;i++){
      const k=(i+1)%8;
      for(let j=1;j<rings.length;j++){
        const a=rings[j-1],c=rings[j];
        carQuad(faces,a[i],c[i],c[k],a[k]);
      }
      if(i>0&&k>0){
        const a=rings[0],c=rings.at(-1);
        faces.push(...a[0],...a[i],...a[k],...c[0],...c[k],...c[i]);
      }
    }
    carFacets(group,faces,mat);
  }
  shell(helmet,[[-.135,.094,-.094,.145],[-.065,.129,-.14,.183],
    [.079,.129,-.14,.143],[.132,.095,-.108,.094],[.151,.066,-.075,.058]]);
  shell(visor,[[-.047,.133,-.012,.187],[.056,.135,-.012,.171],[.076,.13,-.012,.15]]);
  block(black,.076,.016,.014,x,hy-.072,hz+.182);
  for(const side of [-1,1])ball(trim,x+side*.137,hy+.005,hz+.018,.008,.027,.027);
  finish();parent.add(group);
  return {group,helmet,suit};
}

function buildMotorcycle(parent,shape,spec,paint,accent,glass,trim,head,tail){
  const {bike:b,id}=spec,sport=id==='gsxr750'||id==='mc22',adv=id==='vstrom650';
  if(id==='monkey125')return buildMonkey(parent,shape,spec,paint,accent,glass,trim,head,tail);
  const {seat:h,width,height}=b,axle=b.base/2,rear=shape.body[0][0];
  const {tube,ball,block,fairing,finish}=vehicleParts(parent,true);
  const alloy=new T.MeshStandardMaterial({color:0xa1a7ae,metalness:.34,roughness:.56});
  const bronze=new T.MeshStandardMaterial({color:0xb08348,metalness:.55,roughness:.45});
  const dark=new T.MeshStandardMaterial({color:0x11161e,roughness:.82});
  const stripe=new T.MeshStandardMaterial({color:0xe2e7eb,roughness:.44});

  const [barY,barZ]=bikeBars(spec);
  const blue=id==='mc22'?new T.MeshStandardMaterial({color:0x153578}):null;
  const backR=factoryWheel(spec,1).radius;
  // Rising tail, pillion pad, concave saddle and scalloped fuel tank.
  fairing(paint,[[rear+.18,.068,h+.09,h+.14],[-.49,.15,h+.02,h+.13],
    [-.24,.133,h-.11,h+.035],[.06,.125,h-.19,h-.035]]);
  fairing(dark,[[-.54,.114,h+.09,h+.138],[-.35,.155,h-.01,h+.094],
    [-.17,.148,h-.057,h],[.12,.095,h-.09,h+.012]]);
  fairing(paint,[[-.055,.12,h-.16,h+.012],[.106,.178,h-.14,h+.17],
    [.275,.19,h-.09,h+.19],[.385,.11,h-.04,h+.09]]);
  block(alloy,.106,.014,.072,0,h+.186,.237,-.12);
  block(tail,.165,.047,.048,0,h+.093,rear+.189);
  tube(trim,[0,h+.1,rear+.22],[0,h-.06,rear+.035],.026);
  block(stripe,.195,.118,.015,0,h-.045,rear+.059*Math.sin(.18)+.0075*Math.cos(.18),.18);
  // Engine, exhaust collectors, radiator and rear linkage.
  block(trim,.30,.27,.34,0,.41,-.005);
  block(dark,.264,.245,.073,0,.53,.321,-.22);
  for(let j=0;j<7;j++)block(alloy,.23,.008,.02,0,.45+j*.025,.38-j*.005);
  for(const s of [-1,1]){
    const x=s*.125;
    tube(trim,[x,backR,-axle],[x,.42,-.135],.034,.062);
    tube(adv?trim:accent,[x,.43,-.175],[x,h+.05,-.49],.021);
    tube(sport?alloy:trim,[x,.42,-.16],[x,h+.02,.365],.05,.036);
    tube(adv?trim:accent,[x,.42,-.175],[x,h-.105,.055],.026);
    tube(trim,[x,h-.105,.055],[x,.455,.204],.024);
    tube(alloy,[x,.369,0],[s*.17,.369,0],.12,.112,16);
    tube(dark,[s*.169,.369,0],[s*.177,.369,0],.085);
    tube(trim,[0,barY-.07,barZ+.03],[s*(width/2-.125),barY,barZ],.018);
    tube(dark,[s*(width/2-.125),barY,barZ],[s*width/2,barY,barZ],.024);
    const mirrorY=adv?1.26:sport?height-.069:height-.04;
    tube(trim,[s*.232,barY,barZ],[s*(width/2-.066),mirrorY,barZ+.085],.011);
    ball(glass,s*(width/2-.065),mirrorY,barZ+.085,.065,.04,.027);
    tube(alloy,[s*.13,.32,-.18],[s*.22,.32,-.18],.016);
  }
  for(let i=0;i<spec.cyl;i++){
    const x=(i-(spec.cyl-1)/2)*.064;
    tube(bronze,[x,.46,.211],[x,.22,.285],.022);
    tube(bronze,[x,.22,.285],[.12,.185,-.21],.021);
  }
  tube(alloy,[.13,.188,-.207],[.205,.36,-.396],.042);
  tube(adv?alloy:trim,[.205,.36,-.396],[.205,adv?.692:.534,-.77],.071,.086,12);
  tube(dark,[.205,adv?.692:.534,-.77],[.205,adv?.721:.56,-.80],.048);
  // Each version has its own nose, lighting and side profile.
  if(sport||adv){
    fairing(paint,[[.295,.192,.669,.886],[.49,.206,.749,adv?1.075:.996],[.72,.11,adv?.858:.817,adv?.982:.928]]);
    fairing(glass,[[.364,.133,height-.04,height],[.553,.165,height-.22,height-.135],
      [.647,.112,adv?.935:.91,adv?1.002:.963]]);
    if(adv){
      fairing(accent,[[.467,.15,.798,.914],[.739,.128,.779,.876],[.92,.083,.766,.806]]);
      for(const s of [-1,1]){
        block(trim,.146,.085,.091,s*.353,barY,barZ+.064);
        block(trim,.151,.278,.384,s*.249,.715,-.574);
        block(alloy,.159,.032,.392,s*.249,.849,-.574);
        block(accent,.01,.065,.319,s*.325,.735,-.574);
        tube(alloy,[s*.2,.33,.18],[s*.2,.58,.347],.018);
      }
    }else{
      fairing(paint,[[-.25,.118,.13,.208],[.08,.184,.131,.618],[.319,.17,.229,.783]]);
      for(const s of [-1,1]){
        block(accent,.024,.189,.35,s*.171,.575,.168,-.42);
        block(dark,.024,.075,.18,s*.187,.572,.198,-.33);
      }
    }
    for(const s of [-1,1]){
      if(id==='mc22'){
        tube(trim,[s*.079,.874,.672],[s*.079,.874,.704],.078,.078,16);
        ball(head,s*.079,.874,.705,.068,.068,.034);
        block(accent,.018,.1,.36,s*.17,.668,.244,-.38);
        block(blue,.02,.038,.308,s*.187,.474,.159,-.38);
      }else ball(head,s*.077,adv?.932:.88,.697,.069,.043,.035);
    }
  }else if(id==='mt03'){
    // Compact projector, two high running lights and faceted tank scoops.
    fairing(trim,[[.408,.132,.762,.987],[.56,.153,.806,.961],[.624,.065,.813,.91]]);
    ball(head,0,.844,.622,.057,.055,.032);
    for(const side of [-1,1]){
      tube(head,[side*.044,.913,.611],[side*.131,.947,.555],.012,.018);
      block(paint,.067,.164,.243,side*.166,.698,.224,.43);
      block(accent,.069,.035,.237,side*.169,.729,.227,.43);
      block(trim,.037,.081,.203,side*.166,.63,.237,-.23);
    }
  }else{
    tube(trim,[0,.847,.48],[0,.847,.643],.105,.123,16);
    tube(alloy,[0,.847,.643],[0,.847,.66],.124,.124,16);
    ball(head,0,.847,.658,.109,.109,.037);
    block(accent,.197,.066,.103,0,.976,.466,.34);
  }
  finish();
  parent.userData.headlamps={center:new T.Vector3(sport||adv?.077:0,adv?.932:sport?.88:.847,.71),head,day:head.emissiveIntensity};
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
    block(tail,.32,.118,.062,s*.984,1.096,back+.014);
    block(amber,.22,.093,.061,s*.658,1.11,back+.014);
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
