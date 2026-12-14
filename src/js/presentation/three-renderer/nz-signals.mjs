import {nzSignalState} from '../../world/streaming/nz-streets.mjs';

// Static housings and lenses share geometry across tiles. Only changed
// instance colours are uploaded on a signal change.
export function nzSignalMeshes(heads,{T,asset,mergeGeo,xform,setInst,add}){
  const metal=asset('mat:nz-signal',()=>new T.MeshLambertMaterial({vertexColors:true,flatShading:true}));
  const glass=asset('mat:nz-signal-lens',()=>new T.MeshBasicMaterial({toneMapped:false}));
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
