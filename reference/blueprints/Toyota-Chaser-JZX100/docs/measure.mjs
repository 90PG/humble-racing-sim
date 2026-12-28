// Project the actual triangle edges onto fixed scanlines. No fitted scale, no image resampling.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
export const calibration=JSON.parse(readFileSync(new URL('./calibration.json',import.meta.url),'utf8'));
const panels={
  side:[62,66,776,272],top:[16,73,776,340],front:[55,0,350,273],rear:[38,0,350,273],
  old_side:[-60,-124,4760,1600],old_top:[-56,-60,4644,2075],
  old_front:[-152,-195,2344,1620],old_rear:[-151,-195,2344,1620],
  'tour-front':[0,0,2790,1090],'rear-tourer':[35,0,1480,487],frontWhite:[-14,88,668,314]
};
const baseViews=Object.entries(panels).map(([id,box])=>{
  const archived=id.startsWith('old_'),key=id.replace(/^old_/,'');
  const photoKey=key==='frontWhite'?'front':key;
  const axes=(archived?calibration.archive:calibration.drawings)[key];
  const photo=axes?null:calibration.photos[photoKey];
  const source=photo?'photos/'+photo.file:(archived?'auxiliary/1996/':'')+key+'.png';
  const group=photo?'photo-'+photoKey+'-upper':key;
  return {id,key,box,source,axes,pose:photo?.pose,group,archived};
});
// Detail views crop the same original photographs and keep their full-car poses.
export const wingViews=baseViews.filter(v=>calibration.photos[v.id]?.wingBox).map(v=>({
  ...v,id:'wing-'+v.id,box:calibration.photos[v.id].wingBox,group:'wing-'+v.id,detail:true,wing:true
}));
export const detailViews=Object.entries(calibration.details).map(([id,{view,box}])=>{
  const extra=calibration.extraPhotos[view];
  const parent=extra?{source:'photos/'+extra.file,pose:extra.pose,key:view}:baseViews.find(v=>v.id===view);
  assert.ok(parent&&!parent.archived,'missing calibration for '+id);
  const full=extra?.size;
  if(full)assert.deepEqual(box,[0,0,...full]);
  return {...parent,id,box,group:'detail-'+id,detail:!full};
});
// BF74927 has four uncut 640×480 views of the same Tourer V. Reuse each
// detail's camera and samples so a wider framing cannot change the reading.
const dealerViews=['bf-front','bf-quarter','bf-side','bf-tail'].map(id=>{
  const view=detailViews.find(v=>v.id===id);
  return {...view,id:'full-'+id,box:[0,0,640,480],detail:false};
});
export const views=[...baseViews,...dealerViews,...detailViews.filter(v=>!v.detail)];

// Include optional installed parts by name. Stored comparison scenes predate
// the separate exhaust finisher and fog lamp lenses.
export function shellRoles(shell){
  const roles=['paint','trim','roof','frame','glass','housing','grille','mirror','head','tail','accent','wing'];
  for(const [i,obj] of shell.children.entries()){
    if(obj.name==='Metal trim')roles.splice(i,0,'metal');
    if(obj.name==='Fog lamps')roles.splice(i,0,'fog');
  }
  assert.equal(shell.children.length,roles.length);
  return roles;
}
export function partsOf(shell){
  const parts={};
  shell.updateMatrixWorld(true);
  const roles=shellRoles(shell);
  function collect(obj,role){
    const g=obj.geometry, pos=g.getAttribute('position');
    if(role==='glass')assert.equal(obj.material.color.getHex(),0x34495b);
    if(role==='head')assert.equal(obj.material.color.getHex(),0xffffff);
    if(role==='tail'||role==='wingStop')assert.equal(obj.material.color.getHex(),0xe32032);
    const pts=parts[role]=[];
    for(let j=0;j<(g.index?.count??pos.count);j++){
      const p=obj.position.clone().fromBufferAttribute(pos,g.index?g.index.getX(j):j);
      pts.push(p.applyMatrix4(obj.matrixWorld).toArray());
    }
  }
  for(const [i,obj] of shell.children.entries()){
    const role=roles[i];
    if(role==='wing')assert.equal(obj.name,'Factory rear wing');
    // The earlier single-mesh wing has no lamp. Both parts of the
    // installed Tourer V wing contribute to its projected outline.
    if(role==='wing'&&obj.isGroup){
      assert.equal(obj.children.length,2);
      collect(obj.children[0],role);
      collect(obj.children[1],'wingStop');
    }else collect(obj,role);
  }
  return parts;
}

function connected(triangles){
  const sets=[],component=new Map();
  for(let i=0;i<triangles.length;i+=3){
    const tri=triangles.slice(i,i+3), keys=tri.map(p=>p.join(','));
    const neighbours=new Set(keys.map(k=>component.get(k)).filter(Boolean));
    const part=[];
    for(const old of neighbours){
      part.push(...old);
      sets.splice(sets.indexOf(old),1);
    }
    sets.push(part);
    part.push(...tri);
    for(const p of part)component.set(p.join(','),part);
  }
  return sets;
}

function panes(glass,sign=1){
  const sets=connected(glass);
  assert.equal(sets.length,4,'two separate screens and two unbroken side windows');
  const side=sets.find(p=>p.every(([x])=>sign*x>0));
  const front=sets.find(p=>p.every(([,,z])=>z>0));
  const rear=sets.find(p=>p.every(([,,z])=>z<0));
  return {side,front,rear};
}

function range(points,axis,at,out){
  let lo=Infinity,hi=-Infinity;
  for(let j=0;j<points.length;j++){
    const a=points[j],b=points[j%3===2?j-2:j+1];
    if((a[axis]-at)*(b[axis]-at)>0||a[axis]===b[axis])continue;
    const value=a[out]+(b[out]-a[out])*(at-a[axis])/(b[axis]-a[axis]);
    lo=Math.min(lo,value);
    hi=Math.max(hi,value);
  }
  assert.ok(lo<=hi,'No intersection at '+[axis,at]);
  return [lo,hi];
}

function photoPoint([x,y,z],[yaw,pitch,d,f,cx,cy,roll]){
  const [a,b,r]=[yaw,pitch,roll].map(t=>t*Math.PI/180);
  y-=.7;z+=.175;
  const u=x*Math.cos(a)-z*Math.sin(a),depth=x*Math.sin(a)+z*Math.cos(a);
  const v=depth*Math.sin(b)-y*Math.cos(b),k=f/(d-depth*Math.cos(b)-y*Math.sin(b));
  return [cx+k*(u*Math.cos(r)-v*Math.sin(r)),cy+k*(u*Math.sin(r)+v*Math.cos(r))];
}

export function measureWing(shell){
  const {wing,wingStop=[]}=partsOf(shell);
  const rows=[];
  for(const {key,pose,group} of wingViews){
    const points=[...wing,...wingStop].map(p=>photoPoint(p,pose));
    for(const [line,...targets] of calibration.photos[key].wingEdges){
      const edges=range(points,0,line,1);
      for(const [i,target] of targets.entries()){
        const value=edges[i];
        rows.push({group,line,edge:i?'underside':'upper',target,value,delta:value-target});
      }
    }
  }
  return rows;
}

// Cross each component at marked positions on the original image. Do not
// measure the enclosing rectangle or fit a second camera for the crop.
export function measureDetails(shell){
  const parts=partsOf(shell);
  // The three centre openings and each fog recess are separate panels.
  // Identify these by connectivity so moving an edge cannot drop a triangle.
  const openings=connected(parts.grille).filter(panel=>panel.every(([,,z])=>z>0));
  const height=panel=>Math.min(...panel.map(([,y])=>y));
  const central=openings.filter(panel=>panel.some(([x])=>x===0)).sort((a,b)=>height(a)-height(b));
  assert.equal(openings.length,5);
  assert.equal(central.length,3);
  function select(pts,test){
    const faces=[];
    for(let i=0;i<pts.length;i+=3){
      const tri=pts.slice(i,i+3);
      if(tri.every(([x,y,z])=>test(x,y,z)))faces.push(...tri);
    }
    return faces;
  }
  const axle=1.365;
  const components={
    body:['paint','frame','glass','head','tail','roof'].flatMap(k=>parts[k]),
    // A low camera can see the projection of the other end below the lip.
    // Measure only the painted overhang indicated by the photograph.
    frontBumper:select(parts.paint,(x,y,z)=>z>axle),
    rearBumper:select(parts.paint,(x,y,z)=>z< -axle),
    ...panes(parts.glass),
    mirror:select([...parts.housing,...parts.mirror,...parts.trim],(x,y)=>x>0&&y>.8),
    lowerSlot:central[0],upperSlot:central[1],grille:central[2],
    rightFog:openings.find(panel=>panel.every(([x])=>x>0)),
    leftFog:openings.find(panel=>panel.every(([x])=>x<0)),
    rightHead:select(parts.head,x=>x>0),leftHead:select(parts.head,x=>x<0),
    rightTail:select(parts.tail,x=>x>0),leftTail:select(parts.tail,x=>x<0)
  };
  // A far-side arch seen through a wheel well does not define the opening
  // on the camera side. Use only the painted return on that side of the car.
  const near=[-1,1].map(sign=>({
    nearSide:sign>0?components.side:panes(parts.glass,sign).side,
    nearPaint:select(parts.paint,x=>sign*x>.60)
  }));
  const rows=[];
  for(const {id,key,pose,axes,group,box:[left,top,w,h]} of detailViews){
    const [u,v,k]=axes??[];
    for(const [name,edge,samples] of calibration.details[id].lines){
      const source=components[name]??near[Number(pose?.[0]>0)][name];
      assert.ok(source?.length&&source.length%3===0,name+' must use complete triangles');
      const points=source.map(([x,y,z])=>pose?photoPoint([x,y,z],pose):
        key==='side'?[u-k*z,v-k*y]:key==='top'?[u-k*z,v+k*x]:[u+k*x*(key==='front'?1:-1),v-k*y]);
      const axis=['horizontal','left','right'].includes(edge)?1:0;
      const sides=axis?['left','right']:['upper','lower'];
      for(const [line,...targets] of samples){
        assert.equal(targets.length,sides.includes(edge)?1:2,id+' '+name+' '+edge);
        if(targets.length===2)assert.equal(edge,axis?'horizontal':'vertical');
        const values=range(points,axis,line,1-axis);
        for(const [n,target] of targets.entries()){
          const [x,y]=axis?[target,line]:[line,target];
          assert.ok(x>=left&&x<=left+w&&y>=top&&y<=top+h,id+' sample outside crop '+[x,y]);
          const i=targets.length===2?n:sides.indexOf(edge);
          const value=values[i],delta=(value-target)*(pose?1:1000/k);
          rows.push({group,part:name,line,edge:sides[i],target,value,delta});
        }
      }
    }
  }
  return rows;
}

// Check the physical projection before rasterisation. A clipped roof must
// fail the test even if the visible part agrees with every scanline.
export function checkFraming(shell,wheelsGroup){
  const points=Object.values(partsOf(shell)).flat();
  wheelsGroup.updateMatrixWorld(true);
  wheelsGroup.traverse(obj=>{
    if(!obj.isMesh)return;
    const pos=obj.geometry.getAttribute('position'),p=obj.position.clone();
    for(let i=0;i<pos.count;i++)points.push(p.fromBufferAttribute(pos,i).applyMatrix4(obj.matrixWorld).toArray());
  });
  for(const {id,key,box,axes,pose} of views){
    const [left,top,w,h]=box;
    const [u,v,k]=axes??[];
    let margin=Infinity;
    for(const p of points){
      const [x,y,z]=p;
      const [a,b]=pose?photoPoint(p,pose):key==='side'?[u-k*z,v-k*y]:
        key==='top'?[u-k*z,v+k*x]:[u+(key==='front'?x:-x)*k,v-k*y];
      margin=Math.min(margin,(a-left)/w,(b-top)/h,1-(a-left)/w,1-(b-top)/h);
    }
    assert.ok(margin>.01,id+' must leave a clear border around the whole vehicle, margin '+margin);
  }
}

export function measure(shell){
  const parts=partsOf(shell);
  const body=['paint','frame','glass','head','tail','roof'].flatMap(k=>parts[k]);
  const glass=panes(parts.glass);
  const {drawings,samples,photos}=calibration;
  const rows=[];
  const record=(group,line,targets,values,k,names)=>{
    for(let j=0;j<targets.length;j++){
      const px=values[j]-targets[j];
      rows.push({group,line,edge:names[j],target:targets[j],value:values[j],delta:k?px*1000/k:px});
    }
  };
  for(const [view,[u,v,k]] of Object.entries(drawings)){
    for(const [line,...ref] of samples[view]){
      if(view==='side'){
        const [,height]=range(body,2,(u-line)/k,1);
        record(view,line,ref,[v-height*k],k,['upper']);
      }else if(view==='top'){
        const xs=range(body,2,(u-line)/k,0);
        record(view,line,ref,xs.map(x=>v+x*k),k,['upper','lower']);
      }else{
        const xs=range(body,1,(v-line)/k,0);
        const actual=xs.map(x=>u+(view==='front'?x:-x)*k).sort((a,b)=>a-b);
        record(view,line,ref,actual,k,['left','right']);
      }
    }
    if(view==='front'||view==='rear'){
      for(const [line,...ref] of samples[view+'Roof']){
        const [,h]=range(body,0,(line-u)*(view==='front'?1:-1)/k,1);
        record(view+'Roof',line,ref,[v-h*k],k,['upper']);
      }
      const mirrors=[...parts.housing,...parts.mirror].map(p=>u+p[0]*k);
      record('mirrors',view,samples.mirrors[view==='front'?0:1],[Math.min(...mirrors),Math.max(...mirrors)],k,['left','right']);
    }
    if(view==='side'){
      for(const [line,...ref] of samples.sideGlass){
        const [low,high]=range(glass.side,2,(u-line)/k,1);
        record('sideGlass',line,ref,[v-high*k,v-low*k],k,['upper','lower']);
      }
      for(const group of ['arches','lower']){
        for(const [line,...ref] of samples[group]){
          const [h]=range(parts.paint,2,(u-line)/k,1);
          record(group,line,ref,[v-h*k],k,[group==='arches'?'apex':'paintBottom']);
        }
      }
    }
    if(view==='top'){
      for(const [line,...ref] of samples.screens){
        const x=(line-v)/k;
        const z=[...range(glass.front,0,x,2).reverse(),...range(glass.rear,0,x,2).reverse()];
        record('screens',line,ref,z.map(d=>u-d*k),k,['frontBase','frontTop','rearTop','rearBase']);
      }
    }
  }
  const near=[];
  for(let i=0;i<parts.paint.length;i+=3){
    const tri=parts.paint.slice(i,i+3);
    if(tri.every(([x])=>x>.60))near.push(...tri);
  }
  for(const [name,{pose,lensBounds,upper,rocker}] of Object.entries(photos)){
    const pts=(pose[0]<90?parts.head:parts.tail).filter(([x])=>x>0).map(p=>photoPoint(p,pose));
    const x=pts.map(p=>p[0]),y=pts.map(p=>p[1]);
    record('photo-'+name,'lens',lensBounds,[Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)],null,
      ['left','top','right','bottom']);
    // Include the factory wing in the photographic outline. Only take the
    // near-side painted return for the rocker, above the unpainted underside.
    const outline=[...body,...parts.wing,...(parts.wingStop??[])].map(p=>photoPoint(p,pose));
    const flank=near.map(p=>photoPoint(p,pose));
    for(const [u,y] of upper){
      record('photo-'+name+'-upper',u,[y],[range(outline,0,u,1)[0]],null,['upper']);
    }
    for(const [u,y] of rocker){
      record('photo-'+name+'-rocker',u,[y],[range(flank,0,u,1)[1]],null,['paintBottom']);
    }
  }
  return rows;
}
