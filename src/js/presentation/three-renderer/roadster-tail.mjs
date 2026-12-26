// NA/NB 后围。+X 指向车辆左侧，车尾朝 -Z。
import {T} from './three-context.mjs';
import {lerp} from '../../simulation/math.mjs';
import {carQuad} from './car-mesh-kit.mjs';

// 后缘的每道截线都要同时穿过灯座和三道肩面。
// 用平面方程 ax+by+cz+d=0 求共用顶点，保持每块折面的两半共面。
function plane(a,b,c){
  const {normal:n,constant:d}=new T.Plane().setFromCoplanarPoints(
    new T.Vector3(...a),new T.Vector3(...b),new T.Vector3(...c));
  return new T.Vector4(n.x,n.y,n.z,d);
}

function corner(a,b,c){
  const axes=new T.Matrix3().set(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z);
  return new T.Vector3(-a.w,-b.w,-c.w).applyMatrix3(axes.invert()).toArray();
}

export function rollRoadsterDeck([run,drop,pivot],{centre,middle,rail,rim,flank},cap,pair){
  const [top]=centre,[bend,base]=middle;
  const pitch=(rail[0][1]-top[1])/(rail[0][2]-top[2]);
  const rake=(bend[2]-base[2])/(bend[1]-base[1]);
  const offset=([x,y,z],forward,down)=>[x,y+pitch*forward-down,z+forward-rake*down];
  const lamp=plane(bend,base,rim[1]);
  const side=plane(rail.at(-1),rim.at(-1),flank[1]);
  const inner=plane(rail[0],rail[1],offset(bend,run,0));
  const shoulder=plane(rail[1],rail[2],rim[1]);
  const outer=plane(rail[2],rail[3],rim[2]);

  // 以同一高度为轴收窄各道切面，越靠近腰线退让越少。
  // 厢盖折线接入第一道肩面，最外一段绕到侧板上，不在灯角收成一个尖点。
  const axis=new T.Vector4(0,1,0,-pivot);
  function section(forward,down){
    const lip=offset(bend,forward,down);
    const p=new T.Vector4(...lip,1);
    const tilt=(face,d)=>face.clone().addScaledVector(axis,d/(lip[1]-pivot));
    const cut=tilt(lamp,-lamp.dot(p)),a=tilt(inner,-inner.dot(p));
    const b=tilt(shoulder,shoulder.y*down),c=tilt(outer,outer.y*down*1.5);
    return [offset(top,forward,down),lip,corner(cut,a,b),corner(cut,b,c),corner(cut,c,side)];
  }
  const rows=[section(run,0),section(run/3,drop/3),section(0,drop)];
  for(let j=1;j<rows.length;j++){
    const a=rows[j-1],b=rows[j];
    cap(a[0],b[0]);
    for(let i=1;i<a.length;i++){
      pair(a[i-1],a[i],b[i]);
      pair(a[i-1],b[i],b[i-1]);
    }
  }
  return rows;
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
