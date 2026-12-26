// NA/NB 后围。+X 指向车辆左侧，车尾朝 -Z。
import {T} from './three-context.mjs';
import {lerp} from '../../simulation/math.mjs';
import {carQuad} from './car-mesh-kit.mjs';

// 从厢盖与灯座的理论交线向两侧退让。盖面沿原纵坡延伸，
// 灯座一端落在灯罩平面内。圆角到翼子板第一条肩线为止。
export function rollRoadsterDeck([run,drop],edge,shoulder,point,cap,pair){
  const [centre,bend,corner,outer]=edge;
  const pitch=(shoulder[1]-centre[1])/(shoulder[2]-centre[2]);
  const advance=([x,y,z])=>[x,y+run*pitch,z+run];
  // 外角同时沿车肩向内收。沿折线平移到肩线上，保证每道折面的
  // 两条横边平行，不在灯角上方多出一条对角高光。
  const sweep=(corner[2]-bend[2])/(corner[0]-bend[0]);
  const fraction=run/(shoulder[2]-corner[2]-sweep*(shoulder[0]-corner[0]));
  const deck=[advance(centre),advance(bend),corner.map((v,i)=>lerp(v,shoulder[i],fraction))];
  const seat=edge.slice(0,3).map(([x,y])=>point(x,y-drop));
  let a=deck;
  for(const t of [1/3,2/3,1]){
    const b=t===1?seat:deck.map((p,j)=>p.map((v,i)=>
      (1-t)**2*v+2*t*(1-t)*edge[j][i]+t*t*seat[j][i]));
    cap(a[0],b[0]);
    for(let i=1;i<a.length;i++){
      pair(a[i-1],a[i],b[i]);
      pair(a[i-1],b[i],b[i-1]);
    }
    pair(a[2],outer,b[2]);
    a=b;
  }
  return [deck.concat(edge.slice(3)),seat.concat(edge.slice(3))];
}

// DC5 同粒度的十边形薄壁尾管。右下围板挖出圆弧，内衬接到管根和底板。
// 左侧保留完整钣金。
export function roadsterExhaust(paint,{z,exhaust},centre,middle,lower){
  const {x,y,radius,bore,clearance,tip,root}=exhaust;
  const metal=[],trim=[];
  const mirror=([u,h,d])=>[-u,h,d];
  const ring=(r,d,h=y)=>Array.from({length:10},(_,k)=>{
    const a=k*Math.PI/5;
    return [x+r*Math.cos(a),h+r*Math.sin(a),z+d];
  });
  const [a,b]=centre.slice(-2),[c,d]=middle.slice(-2);
  // 后段管身略带俯仰，根部直径所在的水平线与底板相交。
  const baseY=lerp(b[1],lower[1],(z+root-b[2])/(lower[2]-b[2]));
  const lip=ring(radius,tip),throat=ring(bore,tip+.003),back=ring(radius,root,baseY);
  const reveal=ring(clearance,root,baseY).slice(0,6);
  // 下沿在 NB 上随侧裙微微倾斜。弧口两脚共用下沿，弧顶仍在后杠的斜面上。
  const arch=reveal.map(([u,h],i)=>{
    const t=(-u-b[0])/(d[0]-b[0]),base=lerp(b[1],d[1],t);
    h=i===0||i===5?base:h+y-baseY;
    return [u,h,lerp(b[2],d[2],t)+(h-base)*(a[2]-b[2])/(a[1]-b[1])];
  });
  // 剖分时按投影选取朝外的一侧，底面朝下，后围朝后。
  const panel=(points,axis)=>{
    const uv=points.map(p=>new T.Vector2(p[0],p[axis]));
    for(const [i,j,k] of T.ShapeUtils.triangulateShape(uv,[])){
      if(axis===1)paint.push(...points[k],...points[j],...points[i]);
      else paint.push(...points[i],...points[j],...points[k]);
    }
  };
  carQuad(paint,a,c,d,b);
  panel([mirror(a),mirror(b),...arch,mirror(d),mirror(c)],1);
  // 管根跨过了后杠中段原来的对角线，底面沿整条下沿一次剖分。
  panel([mirror(b),arch[0],reveal[0],back[0],back[5],reveal[5],arch[5],mirror(d),mirror(lower),lower,d,b],2);
  for(let i=0;i<5;i++){
    carQuad(trim,arch[i],reveal[i],reveal[i+1],arch[i+1]);
    carQuad(trim,reveal[i],back[i],back[i+1],reveal[i+1]);
  }
  for(let i=0;i<10;i++){
    const j=(i+1)%10;
    carQuad(metal,lip[i],lip[j],back[j],back[i]);
    carQuad(metal,lip[i],throat[i],throat[j],lip[j]);
  }
  // 管内封在薄边之后，管根只需补齐底板以下的半圈。
  for(let i=1;i<9;i++)trim.push(...throat[0],...throat[i+1],...throat[i]);
  for(let i=6;i<10;i++)metal.push(...back[5],...back[i],...back[(i+1)%10]);
  return {metal,trim};
}
