import {T} from './three-context.mjs';
import {roofGeometry,carMesh} from './car-mesh-kit.mjs';

export function softTopController(cabin,build,folded){
  let top,elapsed=0,duration=0,closed=false,done;
  function finish(){
    closed=!closed;
    duration=0;
    top.group.visible=closed;
    if(folded)folded.visible=!closed;
    if(closed)top.pose(0,0);
    else{
      top.stow?.();
      cabin.remove(top.group);
    }
    const callback=done;
    done=undefined;
    callback?.(closed);
  }
  return {
    get group(){return top?.group},
    get closed(){return closed},
    get moving(){return duration>0},
    toggle(onComplete){
      if(duration)return;
      top??=build();
      if(!closed)cabin.add(top.group);
      done=onComplete;
      duration=top.duration??(closed?2.4:2.8);
      elapsed=0;
      if(folded)folded.visible=false;
      top.group.visible=true;
      top.pose(closed?0:1,closed?0:1);
      return !closed;
    },
    update(dt){
      if(!duration)return;
      elapsed+=dt;
      if(elapsed>=duration-1e-9)return finish();
      // The game bundles the driver's separate window operation with the roof.
      const t=closed?elapsed/duration:1-elapsed/duration;
      if(top.sequence)top.sequence(t*duration);
      else top.pose(ease((t-.18)/.82),ease(t/.18));
    },
    settle(){
      if(!duration)return;
      done=undefined;
      finish();
    }
  };
}

// A power roof starts latched and follows the same stroke in reverse.
export function powerTopController(parts,duration,pose){
  let closed=true,elapsed=0,active=false,done;
  function finish(){
    active=false;
    closed=!closed;
    pose(closed?0:duration);
    const callback=done;
    done=undefined;
    callback?.(closed);
  }
  pose(0);
  return {
    ...parts,
    get closed(){return closed},
    get moving(){return active},
    toggle(callback){
      if(active)return;
      done=callback;
      elapsed=0;
      active=true;
      return !closed;
    },
    update(dt){
      if(!active)return;
      elapsed+=dt;
      if(elapsed>=duration-1e-9)return finish();
      pose(closed?elapsed:duration-elapsed);
    },
    settle(){
      if(!active)return;
      done=undefined;
      finish();
    }
  };
}

export function ease(t){
  t=Math.min(1,Math.max(0,t));
  return t*t*(3-2*t);
}

// Side elevation in millimetres, positive aft. The two possible elbows
// of a pair of links are the two intersections of their pivot circles.
export function roofJoint([d,h],[e,k],left,right,side){
  const x=e-d,y=k-h,r=Math.hypot(x,y);
  const a=(r*r+left*left-right*right)/(2*r);
  const b=side*Math.sqrt(Math.max(0,left*left-a*a));
  return [d+(x*a-y*b)/r,h+(y*a+x*b)/r];
}

export function topSurfaces(glass,prefix,cloth,belt,windowTravel,linkage,slideGlass){
  const group=new T.Group();
  group.name=prefix+' soft top';
  // Mirror each control point once. Only glazing shares shading normals.
  const parts=[],tracks=new Map();
  function surface(name,material,faces){
    const points=[];
    const xyz=[],indices=[],vertices=new Map();
    function index(point,side){
      const [x,y,z]=point;
      const key=[side*x,y,z].join();
      if(!vertices.has(key)){
        vertices.set(key,xyz.length/3);
        points.push({point,side});
        xyz.push(side*x/1000,y/1000,z/1000);
      }
      return vertices.get(key);
    }
    for(const face of faces)for(const side of [1,-1]){
      const ids=face.map(p=>index(p,side));
      for(let i=2;i<ids.length;i++){
        if(side<0)indices.push(ids[0],ids[i],ids[i-1]);
        else indices.push(ids[0],ids[i-1],ids[i]);
      }
    }
    const geo=roofGeometry(xyz,indices,material===pane);
    const part=carMesh(group,geo,material);
    parts.push({part,points:material===pane?points:indices.map(i=>points[i])});
    part.name=name;
    part.castShadow=!material.transparent;
    return part;
  }
  function strip(a,b){
    return a.slice(1).map((p,i)=>[a[i],p,b[i+1],b[i]]);
  }
  const rubber=new T.MeshStandardMaterial({color:0x111419,roughness:.76,side:T.DoubleSide});
  const pane=glass.clone();
  Object.assign(pane,{side:T.DoubleSide,transparent:true,opacity:.38,depthWrite:false});

  const v=new T.Vector3();
  function pose(t,down,detached=false){
    linkage?.(t);
    for(const {part,points} of parts){
      const door=part.name===prefix+' door glass';
      part.visible=!door||down<1;
      if(!part.visible)continue;
      const g=part.geometry,p=g.attributes.position;
      points.forEach(({point,side},i)=>{
        const path=tracks.get(point);
        if(door&&slideGlass)slideGlass(point,down,v);
        else if(door){
          v.fromArray(point);
          const sill=belt(v.z);
          const drop=Math.min(windowTravel*down,Math.max(0,v.y-sill));
          v.y-=drop;
          v.x+=drop*.44;
        }else if((t||detached)&&path)path(t,v);
        else v.fromArray(point);
        p.setXYZ(i,side*v.x/1000,v.y/1000,v.z/1000);
      });
      p.needsUpdate=true;
      g.computeVertexNormals();
      g.computeBoundingSphere();
      if(g.boundingBox)g.computeBoundingBox();
    }
  }
  return {surface,strip,cloth,rubber,pane,tracks,group,pose};
}
