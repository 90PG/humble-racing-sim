import {nzSignalState} from '../../world/streaming/nz-streets.mjs';

function signFace(T,kind,limit){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const c=canvas.getContext('2d'),red='#c91426';
  c.translate(128,128);
  c.textAlign='center';
  c.textBaseline='middle';
  function polygon(n,r,start,fill){
    c.beginPath();
    for(let i=0;i<n;i++){
      const angle=start+2*Math.PI*i/n;
      c.lineTo(r*Math.cos(angle),r*Math.sin(angle));
    }
    c.closePath();c.fillStyle=fill;c.fill();
  }
  if(kind==='stop'){
    polygon(8,126,Math.PI/8,red);
    polygon(8,121,Math.PI/8,'white');
    polygon(8,114,Math.PI/8,red);
    c.fillStyle='white';c.font='bold 72px Arial';c.fillText('STOP',0,4,197);
  }else if(kind==='give_way'){
    c.translate(0,-33);
    polygon(3,145,Math.PI/2,red);
    polygon(3,100,Math.PI/2,'white');
    c.fillStyle='black';c.font='bold 36px Arial';
    c.fillText('GIVE',0,-23,110);c.fillText('WAY',0,9,91);
  }else{
    polygon(64,124,0,red);polygon(64,96,0,'white');
    c.fillStyle='black';c.font='bold 132px Arial';c.fillText(String(limit),0,6,165);
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  return new T.MeshLambertMaterial({map,alphaTest:.34});
}

export function nzSignMeshes(sites,{T,asset,mergeGeo,xform,setInst,add}){
  if(!sites.length)return;
  const metal=asset('mat:nz-sign',()=>new T.MeshLambertMaterial({vertexColors:true}));
  const face=asset('geo:nz-sign-face',()=>new T.PlaneGeometry(1,1));
  const groups=new Map();
  for(const site of sites){
    const key=site.sign+'-'+site.limit;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(site);
  }
  for(const [key,rows] of groups){
    const {sign,limit}=rows[0],give=sign==='give_way',stop=sign==='stop';
    const width=give?1.03:stop?.92:.86;
    const backing=asset('geo:nz-sign-'+sign,()=>{
      const plate=new T.CircleGeometry(give?145/256:stop?126/256:124/256,
        give?3:stop?8:32,give?-Math.PI/2:Math.PI/8);
      return mergeGeo([
        [new T.CylinderGeometry(.04,.052,2.58,8),0xc6c9c7,xform(0,1.09,0)],
        [plate,0x9ea7ac,xform(0,2.28+(give?width*33/256:0),.046,0,Math.PI,0,width,width,1)]
      ]);
    });
    const base=new T.InstancedMesh(backing,metal,rows.length);
    base.name='NZ sign posts';base.castShadow=base.receiveShadow=true;
    const mat=asset('mat:nz-sign-'+key,()=>signFace(T,sign,limit));
    const signs=new T.InstancedMesh(face,mat,rows.length);
    signs.name='NZ sign '+key;
    rows.forEach((s,i)=>{
      setInst(base,i,s.x,s.ground,s.z,s.yaw);
      setInst(signs,i,s.x+Math.sin(s.yaw)*.08,s.ground+2.28,s.z+Math.cos(s.yaw)*.08,s.yaw,width,width,1);
    });
    add(base);add(signs);
  }
}

export function nzSignalMaterials(T,asset){
  const metal=asset('mat:nz-signal',()=>new T.MeshLambertMaterial({vertexColors:true,flatShading:true}));
  const glass=asset('mat:nz-signal-lens',()=>new T.MeshBasicMaterial({toneMapped:false}));
  return {metal,glass};
}

// Static housings and lenses share geometry across tiles. Only changed
// instance colours are uploaded on a signal change.
export function nzSignalMeshes(heads,{T,asset,mergeGeo,xform,setInst,add}){
  const {metal,glass}=nzSignalMaterials(T,asset);
  const lamps=[];
  for(const walk of [false,true]){
    const rows=heads.filter(h=>h.walk===walk);
    if(!rows.length)continue;
    const kind=walk?'walk':'car';
    const body=asset('geo:signal-'+kind,()=>{
      const y=walk?2.36:3.16,h=walk?.74:1.24;
      const parts=[
        [new T.CylinderGeometry(.054,.075,y+.2,8),0xe1b239,xform(0,(y-.2)*.5,0)],
        [new T.CylinderGeometry(.1,.135,.33,8),0x52595b,xform(0,.145,0)],
        [new T.BoxGeometry(.52,h,.095),0xf1e8cc,xform(0,y,.032)],
        [new T.BoxGeometry(.46,h-.06,.185),0x191f21,xform(0,y,.105)]
      ];
      if(!walk)for(const offset of [.37,0,-.37]){
        parts.push([new T.CylinderGeometry(.165,.165,.16,14,1,true,-Math.PI*.52,Math.PI*1.04),
          0x151b1c,xform(0,y+offset,.27,-Math.PI/2)]);
      }
      return mergeGeo(parts);
    });
    const batch=new T.InstancedMesh(body,metal,rows.length);
    batch.name='NZ '+kind+' signals';
    rows.forEach((s,i)=>setInst(batch,i,s.x,s.ground,s.z,s.yaw));
    batch.castShadow=batch.receiveShadow=true;
    add(batch);
    for(const lens of walk?[0,2]:[0,1,2]){
      const geo=asset('geo:nz-lens-'+(walk?lens:'car'),()=>{
        if(!walk)return new T.CircleGeometry(.135,16);
        // Standing and walking silhouettes are distinct even without colour.
        const stride=lens===2;
        const parts=[[new T.CircleGeometry(.031,10),0xffffff,xform(.005,.096,0)],
          [new T.BoxGeometry(.047,.102,.01),0xffffff,xform(0,.008,0,0,0,stride?-.2:0)]];
        for(const side of [-1,1]){
          parts.push([new T.BoxGeometry(.019,.092,.01),0xffffff,
            xform(side*(stride?.05:.033),.01,0,0,0,side*(stride?.7:.1))]);
          parts.push([new T.BoxGeometry(.025,.094,.01),0xffffff,
            xform(side*(stride?.031:.014),-.078,0,0,0,side*(stride?.52:0))]);
        }
        return mergeGeo(parts);
      });
      const mesh=new T.InstancedMesh(geo,glass,rows.length);
      mesh.name='NZ '+kind+' lens '+lens;
      rows.forEach((s,i)=>setInst(mesh,i,s.x+Math.sin(s.yaw)*.206,
        s.ground+(walk?2.36:3.16)+(1-lens)*(walk?.155:.37),s.z+Math.cos(s.yaw)*.206,s.yaw));
      add(mesh);
      lamps.push({mesh,rows,lens,previous:new Int8Array(rows.length).fill(-1)});
    }
  }
  const lit=[0xff2217,0xffb414,0x10ff83].map(c=>new T.Color(c)),off=new T.Color(0x292e30);
  return seconds=>{
    for(const {mesh,rows,lens,previous} of lamps){
      let dirty=false;
      for(let i=0;i<rows.length;i++){
        const state=nzSignalState(rows[i],seconds);
        if(state===previous[i])continue;
        previous[i]=state;
        mesh.setColorAt(i,state===lens?lit[lens]:off);
        dirty=true;
      }
      if(dirty)mesh.instanceColor.needsUpdate=true;
    }
  };
}
