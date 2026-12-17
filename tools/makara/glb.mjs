import {writeFileSync} from 'node:fs';
import {makaraSections} from '../../src/js/presentation/three-renderer/makara-mesh.mjs';
import {landTile,tiles} from './model.mjs';

function normals(p,idx){
  const n=new Float32Array(p.length);
  for(let k=0;k<idx.length;k+=3){
    const i=idx[k]*3,j=idx[k+1]*3,l=idx[k+2]*3;
    const dx=p[j]-p[i],dy=p[j+1]-p[i+1],dz=p[j+2]-p[i+2];
    const ex=p[l]-p[i],ey=p[l+1]-p[i+1],ez=p[l+2]-p[i+2];
    const a=dy*ez-dz*ey,b=dz*ex-dx*ez,c=dx*ey-dy*ex;
    for(const q of [i,j,l]){
      n[q]+=a;n[q+1]+=b;n[q+2]+=c;
    }
  }
  for(let i=0;i<n.length;i+=3){
    const d=Math.hypot(n[i],n[i+1],n[i+2]);
    if(!d){n[i+1]=1;continue}
    n[i]/=d;n[i+1]/=d;n[i+2]/=d;
  }
  return n;
}

// Minimal self-contained glTF 2.0. No extensions, image loader or browser.
export function writeGlb(path,park,bounds,audit){
  const {ox,oz}=bounds;
  const groups=['Terrain','MTB trails','Shared access','Bridges','Trail signs','Provisional'];
  const doc={
    asset:{version:'2.0',generator:'Humble Racing Sim · Mākara Peak',copyright:audit.credit},
    scene:0,scenes:[{name:'Mākara Peak MTB Park',nodes:groups.map((_,i)=>i),
      extras:{projection:'+proj=aeqd +lat_0=-41.5 +lon_0=172.8 +R=6378137 +units=m',
        originEast:ox,originNorth:-oz,height:'NZVD2016',axes:'X east, Y up, Z south',date:'2026-12-17',
        note:'Interpretive model. Estimated widths, crossfalls, cable sag and abutments. See provisional group.'}}],
    nodes:groups.map(name=>({name,children:[]})),meshes:[],buffers:[],bufferViews:[],accessors:[],
    materials:groups.map(name=>({name,doubleSided:true,pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:.92}}))
  };
  let length=0,triangles=0;
  const pieces=[];
  function accessor(array,componentType,type,size,props={}){
    const bytes=Buffer.from(array.buffer,array.byteOffset,array.byteLength);
    const bufferView=doc.bufferViews.length;
    doc.bufferViews.push({buffer:0,byteOffset:length,byteLength:bytes.length,target:type==='SCALAR'?34963:34962});
    pieces.push(bytes);length+=bytes.length;
    if(length%4){const n=4-length%4;pieces.push(Buffer.alloc(n));length+=n}
    return doc.accessors.push({bufferView,componentType,type,count:array.length/size,...props})-1;
  }
  function mesh(name,group,g,extras,translation){
    if(!g?.index.length)return;
    if(g.pos.length!==g.color.length||g.pos.length%3||g.index.length%3)throw Error(name);
    const p=Float32Array.from(g.pos),min=[Infinity,Infinity,Infinity],max=min.map(x=>-x);
    const color=new Uint8Array(p.length/3*4);
    for(let i=0;i<p.length;i++){
      if(!Number.isFinite(p[i]+g.color[i]))throw Error(name+' invalid vertex');
      const k=i%3;
      min[k]=Math.min(min[k],p[i]);max[k]=Math.max(max[k],p[i]);
      const j=4*Math.floor(i/3);
      color[j+k]=Math.min(255,Math.max(0,Math.round(g.color[i]*255)));
      color[j+3]=255;
    }
    const wide=p.length/3>=65535;
    if(g.index.some(k=>k<0||k>=p.length/3))throw Error(name+' invalid index');
    const idx=wide?Uint32Array.from(g.index):Uint16Array.from(g.index);
    const attributes={POSITION:accessor(p,5126,'VEC3',3,{min,max}),
      NORMAL:accessor(normals(p,idx),5126,'VEC3',3),COLOR_0:accessor(color,5121,'VEC4',4,{normalized:true})};
    const indices=accessor(idx,wide?5125:5123,'SCALAR',1);
    const mesh=doc.meshes.push({name,primitives:[{attributes,indices,material:group}]})-1;
    const id=doc.nodes.push({name,mesh,extras,translation})-1;
    doc.nodes[group].children.push(id);
    triangles+=idx.length/3;
  }
  for(const [ix,iz] of tiles(bounds)){
    const tile=landTile(park,ix,iz);
    mesh('LINZ '+ix+' '+iz,0,tile,undefined,[tile.x0-ox,0,tile.z0-oz]);
  }
  for(const {trail,bridge,geometry,posts} of makaraSections(park,ox,oz)){
    const {id,name,grade,width,dir,part,also,priority,length,provisional,inferred,pendingName}=trail;
    const title=name+(part?' '+part:'')+' ['+id+']';
    if(bridge){
      mesh((bridge.title||name)+' · '+bridge.way,3,geometry,{trail:id,osm:bridge.way,
        length:trail.metres[bridge.to]-trail.metres[bridge.from]});
    }else{
      const group=provisional||inferred?5:trail.style==='shared'||trail.access?2:1;
      mesh(title,group,geometry,{id,name,grade,estimatedWidth:width,dir,part,also,priority,
        planMetres:length,provisional,inferred,pendingName});
      mesh('Sign · '+title,4,posts,{trail:id});
    }
  }
  doc.buffers.push({byteLength:length});
  const json=Buffer.from(JSON.stringify(doc)),n=Math.ceil(json.length/4)*4;
  const head=Buffer.alloc(20+n+8,32);
  head.write('glTF');head.writeUInt32LE(2,4);head.writeUInt32LE(head.length+length,8);
  head.writeUInt32LE(n,12);head.write('JSON',16);json.copy(head,20);
  head.writeUInt32LE(length,20+n);head.write('BIN\0',24+n);
  writeFileSync(path,Buffer.concat([head,...pieces]));
  console.log({path,bytes:head.length+length,triangles,
    groups:Object.fromEntries(groups.map((k,i)=>[k,doc.nodes[i].children.length]))});
}
