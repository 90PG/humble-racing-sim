import {factoryWheel,wheelSets} from "../../simulation/vehicle-dynamics/wheel-fitment.mjs";
// ========== 车身模块：profiles ==========
// 车身剖面数学：由 CAR_SHAPES 截面数据求轮廓、侧围、轮拱、车头车尾关键点与灯面定位（纯几何，不建网格）。
import {T} from "./three-context.mjs";
import {lerp,clamp} from "../../simulation/math.mjs";

export function carHoodHeight(shape,z){
  const [z0,,y0]=shape.body.at(-2),[z1,,y1]=shape.body.at(-1);
  return lerp(y0,y1,(z-z0)/(z1-z0));
}

export function carBodySideWidth(width,shoulder,y,taper=.15){
  return width-(shoulder-y)*taper;
}

// Swift 下唇从轮拱向前抬起，格栅与前杠从同一条下沿向上收。
// Swift 下唇从轮拱向前抬起，格栅与前杠从同一条下沿向上收。
export function swiftChinHeight(shape,z){
  const [front]=shape.body.at(-1),[arch]=shape.body.at(-2);
  return shape.frontSill+shape.chinRise*(z-arch)/(front-arch);
}

// 灯罩与进气口沿保险杠上下两段斜面铺开，下沿默认竖直。
// 灯罩与进气口沿保险杠上下两段斜面铺开，下沿默认竖直。
export function carNoseZ(shape,z,y){
  if(shape.chinSlope)return z-shape.chinSlope*(y-swiftChinHeight(shape,z));
  if(!shape.noseSlope)return z;
  const [drop,depth]=shape.noseSlope;
  const crease=carHoodHeight(shape,z)-drop;
  if(shape.valanceInset&&y<crease)return z-shape.valanceInset*(crease-y)/(crease-shape.frontSill);
  return z-depth*clamp((y-crease)/(carHoodHeight(shape,z-depth)-crease),0,1);
}

// Swift 的竖灯嵌在机盖与翼子板之间。车漆与灯面共用边界，避免侧面露白或穿插。
// 按高度从上往下采样，第二列为尾门纵向内收量或车身半宽。
export function carProfileAtHeight(rows,y){
  for(let i=1;i<rows.length;i++){
    const [h0,d0]=rows[i-1],[h1,d1]=rows[i];
    if(y>=h1)return lerp(d0,d1,clamp((h0-y)/(h0-h1),0,1));
  }
  return rows.at(-1)[1];
}

// 车身、轮拱内衬和绕过转角的尾灯沿同一个横截面收口。
export function carFlankHalfWidth(shape,y,z){
  const {flankProfile:profile,body}=shape;
  const [,,top,,drop]=body[1];
  if(z>=0||y<=top-drop)return carProfileAtHeight(profile,y);
  // 尾门侧边和尾灯从腰线起沿同一平面收至后窗下角。
  return lerp(carProfileAtHeight(profile,top),carProfileAtHeight(profile,top-drop),(top-y)/drop);
}
export function shapeCarFlanks(vertices,shape){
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
export function carPlanInset(plan,section,x,bend){
  const {flat,corner,sweep}=section;
  return plan.first*clamp(x-flat,0,bend-flat)+plan.second*clamp(x-bend,0,corner-bend)+
    sweep*Math.max(x-corner,0);
}

// Swift 后角有两道折线。进深随车肩等比收窄，保持灯罩和保险杠的横坡。
export function carTailFold(shape,x,y){
  const [[z,start],[,width]]=shape.body;
  const {curve:[,depth],corner,fold:[knee,d]}=shape.rearProfile;
  const advance=x<knee?lerp(0,d-depth,(x-start)/(knee-start)):
    lerp(d-depth,corner-depth,(x-knee)/(width-knee));
  return advance*(carFlankHalfWidth(shape,y,z)-start)/(width-start);
}

// 牌照区、灯面和两侧转角共用车壳的折线。
export function carTailPoint(shape,x,y,offset=0,profileY=y){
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
export function carLampPanel(vertices,loop,front){
  const points=loop.map(([x,y])=>new T.Vector2(x,y));
  const mirror=([x,y,z])=>[-x,y,z];
  for(const [a,b,c] of T.ShapeUtils.triangulateShape(points,[])){
    const p=loop[front?a:c],q=loop[b],r=loop[front?c:a];
    vertices.push(...p,...q,...r,...mirror(r),...mirror(q),...mirror(p));
  }
}

// 前后灯在折角处分成两块。灯沿与开口共边，灯角两侧的漆面各落在自己的平板上。
export function carLampSurround(vertices,lamps,i,inner,outer,front){
  const inside=lamps.slice(0,i+1),outside=lamps.slice(i);
  carLampPanel(vertices,[...inner,...inside.map(p=>p[1]).reverse(),...inside.map(p=>p[0])],front);
  carLampPanel(vertices,[...outer,...outside.map(p=>p[0]),...outside.map(p=>p[1]).reverse()],front);
}

// 灯面、车壳、进气口与牌照取自同一组折板。沿宽度分中央、灯座和外角，
// 灯面、车壳、进气口与牌照取自同一组折板。沿宽度分中央、灯座和外角，
// 纵深从前后杠最外点向车内量。灯角在第一排大面内绕向车侧。
export function carEndPoint(shape,front,x,y,offset=0){
  const {z,bend,curve:[flat,step],corner,rows,lean=0}=front?shape.noseProfile:shape.rearProfile;
  const width=shape.body.at(front?-2:1)[1]-(shape.flareWidth??0);
  const u=Math.abs(x);
  const inner=step/(bend-flat),outer=(corner-step)/(width-bend);
  // 灯座折线的倾斜方向由 lean 决定，两侧的横坡各自保持恒定。
  const crease=bend-lean*Math.max(0,y-rows[1][0]);
  const turn=inner*Math.max(0,u-flat)+(outer-inner)*Math.max(0,u-crease);
  // 机盖两角高于中间截面，延长灯座平面到交点。
  const [[top,d],[h,next]]=rows;
  const depth=y>top?d+(y-top)*(d-next)/(top-h):carProfileAtHeight(rows,y);
  return [x,y,z+(front?-1:1)*(depth+turn-offset)];
}
export function carEndLamps(shape,front){
  const {outline,lean=0,bend,rows}=front?shape.noseProfile:shape.rearProfile;
  const point=(x,y)=>carEndPoint(shape,front,x===bend?x-lean*(y-rows[1][0]):x,y);
  return outline.map(([x,low,high,topX=x])=>[point(x,low),point(topX,high)]);
}
export function roadsterHoodEdge(shape,[x,y,z]){
  const [width]=shape.noseProfile.curve;
  return [width,y-(x-width)*shape.hoodRise,z];
}

// NB 的机盖在两道翼子板之间形成浅谷。中央隆起从前轴后 285 mm
// 俯视图上保险杠转角独立于灯角。进气口与漆面共用这条折线和向内收的下沿。
export function carBumperPoint(shape,x,y,offset=0){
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
export function wheelWell(spec,axle){
  const {halfTrack,radius}=factoryWheel(spec,axle);
  const choices=wheelSets(spec);
  const r=Math.max(...choices.map(s=>s.axles[axle].radius));
  const half=Math.max(...choices.map(s=>s.axles[axle].width/2+(s.axles[axle].twinOffset??0)));
  // At lock the inboard shoulder sweeps under the floor. The longitudinal
  // extreme occurs before full lock when the diagonal points forward.
  const angle=axle?0:spec.maxSteer;
  return {radius,inside:halfTrack-half*Math.cos(angle)-r*Math.sin(angle)-.018,
    reach:axle?r:Math.hypot(r,half)};
}

// 每一端从保险杠下缘向上铺面，中央、折角、翼子板共用高度截面。
// NB 车门比轮拱窄。沿拱脚到轮轴上方的直线分面，拱顶和中间折点
// 各落在对应的翼子板平面内，避免侧板出现对角折痕。
export function shapeRoadsterArch(outer,[width,peak,axle],door,taper,front){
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
export function carCowl(shape){
  const [y,width,,z]=shape.cabin[0];
  const half=width-(shape.roofBevel?.[0]??0);
  const [end,,height]=shape.body.at(-3);
  const pitch=shape.hoodSpine?(shape.hoodSpine.at(-1)[1]-y)/(shape.hoodSpine.at(-1)[2]-z):(height-y)/(end-z);
  const at=(k,d)=>[half*k,y+d*pitch,z+d];
  const [bow]=shape.screenPlan;
  return [at(0,bow),at(.62,bow*.73),at(1,0)];
}