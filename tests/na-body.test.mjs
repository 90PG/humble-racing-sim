import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GameContext,CAR_SHAPES,CAR_ORDER,clamp,lerp} from '../src/js/application/runtime.mjs';
import {bindThree} from '../src/js/presentation/three-renderer/three-context.mjs';
import {createCarObject} from '../src/js/presentation/three-renderer/car-object.mjs';

const read=name=>readFileSync(new URL('../src/'+name+'.js',import.meta.url),'utf8');
const T=new Function('window',read('vendor/three')+';return window.THREE')({});
bindThree(T);
const game=new GameContext();
game.scene=new T.Scene();
const {CAR_SPECS,resetPowertrain}=game.simulation;
const {makeCar}=createCarObject({
  game,settings:game.settings,CAR_ORDER,CAR_SPECS,resetPowertrain,
  carColorOf:()=>0x164d39,contactShadow:()=>new T.Texture()
});
const models=Object.fromEntries(['na6','na8'].map(id=>[id,makeCar(id,true).models[id]]));
const nbModels=Object.fromEntries(['nb1','nb8'].map(id=>[id,makeCar(id,true).models[id]]));
const close=(a,b,label)=>assert.ok(Math.abs(a-b)<1e-6,label+' '+a+' / '+b);
const vector=(attribute,i)=>new T.Vector3().fromBufferAttribute(attribute,i);
const key=v=>v.toArray().map(n=>n.toFixed(6)).join(',');

const mx5={...models,...nbModels};

test('NA6CE and NA8C share the same exterior in axle coordinates',()=>{
  // The catalogue length difference does not locate a longer rear quarter.
  // Check assembled parts so a displacement in either the mesh or its mount fails.
  const exterior=({shell})=>{
    shell.updateMatrixWorld(true);
    return shell.children.filter(part=>part.isMesh);
  };
  const a=exterior(models.na6),b=exterior(models.na8);
  assert.equal(a.length,b.length);
  for(const [i,part] of a.entries()){
    const label=part.name||'panel '+i;
    assert.deepEqual(part.matrixWorld.elements,b[i].matrixWorld.elements,label+' mount');
    assert.deepEqual(part.geometry.attributes.position.array,b[i].geometry.attributes.position.array,label);
  }
  assert.deepEqual(CAR_SHAPES.na6.rearIndicator,CAR_SHAPES.na8.rearIndicator);
  assert.equal(CAR_SPECS.na6.bodyLength,CAR_SPECS.na8.bodyLength);
});

test('open NA and NB distribute the extra body faces across the nose, sides and tail',()=>{
  // Before the refit, the NA had a 222-face nose and 25-face intake.
  // NB had 22 bonnet faces, 106 bumper, 28 lights and 16/26 inlets.
  // Rear counts include the two plate triangles and the complete right pipe.
  const before={na6:[1103,247,298],na8:[1103,247,298],nb1:[1034,172,282],nb8:[1044,182,282]};
  const faces=(part,keys)=>keys.reduce((n,k)=>n+part[k].length/3,0);
  for(const [id,{shell,driver}] of Object.entries(mx5)){
    const {bonnetMesh,noseMesh,apronMesh,rearMesh}=CAR_SHAPES[id];
    let total=0;
    for(const child of shell.children)if(child!==driver.group)child.traverseVisible(({geometry:g})=>{
      if(g)total+=(g.index??g.attributes.position).count/3;
    });
    const front=bonnetMesh?
      faces(bonnetMesh,['paint','bumper','lid','cover','well','grille','pod','head','marker','amber']):
      faces(noseMesh,['paint','head'])+faces(apronMesh,['paint','grille','amber']);
    const rear=faces(rearMesh,['paint','tail','grille','trim','metal','reflector','floor']);
    const [stock,nose,tail]=before[id],extra=total-stock;
    assert.ok(total>=1450&&total<=1500,id+' assembled triangles '+total);
    const ends=[front-nose,rear-tail],sides=extra-ends[0]-ends[1];
    for(const added of [...ends,sides]){
      assert.ok(added/extra>.29&&added/extra<.38,id+' regional increase '+added+' / '+extra);
    }
  }
});

// Photograph coordinates in native pixels. A single pinhole camera
// per image, fitted to the wheels before the body and roof were revised.
// The optical axis turns about the axle midpoint at 0.6 m above ground.
function photoView(yaw,pitch,pixels,distance,cx,cy,roll){
  const [a,b,c]=[yaw,pitch,roll].map(v=>v*Math.PI/180);
  return ({x,y,z})=>{
    const d=z*Math.cos(a)+x*Math.sin(a),u=x*Math.cos(a)-z*Math.sin(a);
    const v=d*Math.sin(b)-(y-.6)*Math.cos(b);
    const k=pixels*distance/(distance-d*Math.cos(b)-(y-.6)*Math.sin(b));
    return [cx+k*(u*Math.cos(c)-v*Math.sin(c)),cy+k*(v*Math.cos(c)+u*Math.sin(c))];
  };
}

test('NA bodies fit their own catalogue elevations at wheelbase scale',()=>{
  // NA6CE-catalog-17.png and NA8C-catalog-14.png, in native pixels.
  // Use the tyre contact line, never the annotated overall height.
  for(const [id,front,rear,ground,wing,deck,door,apron,rocker] of [
    ['na6',175.5,409.5,269,185,180,188,247,252],
    ['na8',1244,1415,812,750,747,753,796,799]
  ]){
    const shape=CAR_SHAPES[id],scale=(rear-front)/2.265;
    const station=z=>shape.body.find(row=>Math.abs(row[0]-z)<1e-6);
    const check=(y,reference,label)=>assert.ok(Math.abs(ground-y*scale-reference)<1.6,id+' '+label);
    check(station(1.1325)[2],wing,'front wing');
    check(station(-.13)[2],door,'door shoulder');
    check(shape.frontSill,apron,'front bumper');
    check(shape.sill,rocker,'rocker');
    const p=models[id].shell.children[0].geometry.attributes.position;
    const atAxle=Array.from({length:p.count},(_,i)=>vector(p,i)).filter(v=>Math.abs(v.z+1.1325)<1e-6);
    const peak=Math.max(...atAxle.map(v=>v.y));
    check(peak,deck,'rear crown');
    const shoulder=station(-1.1325)[2];
    assert.ok(atAxle.some(v=>v.x>.65&&Math.abs(v.y-shoulder)<1e-6)&&peak>shoulder+.015,id+' crowned rear deck');
  }
});

test('stock NA apron draws in continuously from the bumper crease to the floor',()=>{
  const ray=new T.Raycaster(),back=new T.Vector3(0,0,-1);
  for(const [id,{shell}] of Object.entries(models)){
    shell.updateMatrixWorld(true);
    const shape=CAR_SHAPES[id],tip=shape.body.at(-1)[0];
    const depth=(x,y)=>{
      ray.set(new T.Vector3(x,Math.fround(y),3),back);
      const [hit]=ray.intersectObject(shell.children[0]);
      assert.ok(hit&&hit.point.z>1.5,id+' missing apron at '+[x,y]);
      return hit.point.z;
    };
    // The centre of the lower edge is below the corners in front.png.
    // The middle section crosses the intake, so probe the paint beside it.
    const [[upper,a],[middle,b],[base,c]]=shape.noseSideProfile;
    assert.ok(a<b&&b<c,id+' no forward turn below the grille');
    assert.ok(Math.abs(169-base*236/1.675-139.5)<1,id+' lower edge in front view');
    assert.ok(Math.abs(281.5-(tip-a)*321/2.265-9)<1.5,id+' draw-in in side view');
    for(const side of [-1,1]){
      close(depth(side*.12,upper),tip-a,id+' above grille');
      close(depth(side*.12,base),tip-c,id+' below grille');
      assert.ok(Math.abs(depth(side*.39,middle)-1.83)<.01,id+' beside intake');
      // At Z=1.50 the cheek recedes past the outer probes before the
      // floor. Trace both the width and all still-visible depths.
      const previous=new Map();
      let width=Infinity;
      for(let mm=450;mm>=230;mm-=5){
        const y=mm/1000;
        ray.set(new T.Vector3(side,y,1.5),new T.Vector3(-side,0,0));
        const [hit]=ray.intersectObject(shell.children[0]);
        assert.ok(hit&&side*hit.point.x<width,id+' bumper cheek at '+y);
        width=side*hit.point.x;
        if(mm===450)assert.ok(width>.77&&width<.80,id+' top of apron');
        for(const x of [.39,.49,.58,.63,.65,.67,.70,.74,.76]){
          if(x>=width)break;
          const z=depth(side*x,y);
          assert.ok(z<(previous.get(x)??Infinity),id+' protruding lip at '+[side*x,mm]);
          previous.set(x,z);
        }
      }
      assert.ok(width>.65&&width<.67,id+' lower corner tucks in');
    }
  }
});

test('NA front and rear plan outlines follow the drawing through the corner stations',()=>{
  // Average the two ink outlines at rows 133 ± [84,91,98,105,112].
  // At row 224 the continuous nose arc starts at 34, past the stray dot at 31.
  const scale=556/3.955,expected=[[.6,29.5,553.5],[.65,35,548.5],[.7,44.5,538],[.75,57,518.5],[.8,75.5,493.5]];
  for(const [id,{shell}] of Object.entries(models)){
    shell.updateMatrixWorld(true);
    const vertices=[];
    for(const mesh of [shell.children[0],shell.getObjectByName('NA painted front clip')]){
      const position=mesh.geometry.attributes.position;
      for(let i=0;i<position.count;i++)vertices.push(vector(position,i).applyMatrix4(mesh.matrixWorld));
    }
    for(const [x,front,rear] of expected){
      const [a,b]=section(vertices,({x,z})=>[x*scale,284.35-z*scale],x*scale);
      assert.ok(Math.abs(a-front)<2.5,id+' front plan at '+x+': '+a+' / '+front);
      assert.ok(Math.abs(b-rear)<10,id+' rear plan at '+x+': '+b+' / '+rear);
    }
    // At maximum width the longitudinal cut is tangent to the shoulder.
    // Check both wheel shoulders across the car instead.
    for(const x of [101,451]){
      const [a,b]=section(vertices,({x,z})=>[284.35-z*scale,133-x*scale],x);
      assert.ok(Math.abs(a-16.5)<2&&Math.abs(b-250)<2,id+' outer plan '+[x,a,b]);
    }
  }
});

test('NA and NB shoulder strips stay planar from the rear panel to the front wings',()=>{
  const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
  for(const [id,{shell}] of Object.entries(mx5)){
    const shape=CAR_SHAPES[id],paint=shell.children[0],p=paint.geometry.attributes.position;
    const axle=CAR_SPECS[id].wheelbase/2;
    const stations=shape.body.slice(1,-1).filter(([z])=>!shape.bonnetMesh||z<=axle+1e-6);
    const vertices=Array.from({length:p.count},(_,i)=>vector(p,i));
    for(const side of [-1,1]){
      // Recover the cross sections from the actual skin. Only the NA bonnet
      // reduces to one bevel, at the join to the separate front clip.
      const rows=stations.map(([z,w,h,inset,drop])=>{
        const points=vertices.filter(v=>Math.abs(v.z-z)<1e-6&&side*v.x>=w-inset-1e-6&&
          v.y>=h-drop-1e-6&&v.y<=h+1e-6);
        const row=[...new Map(points.map(v=>[key(v),v])).values()].sort((a,b)=>b.y-a.y);
        if(shape.bonnetMesh&&Math.abs(z-axle)<1e-6&&row.length===2)return [row[0],...row,row[1]];
        assert.equal(row.length,4,id+' shoulder breaks at '+z);
        return row;
      });
      for(let i=1;i<rows.length;i++)for(let j=1;j<rows[i].length;j++){
        let normal;
        // The outside strip of the door includes a recessed cup, checked below.
        const atPull=j===3&&stations[i-1][0]===shape.roadsterFlank.pull[0];
        for(const t of atPull?[.05,.72,.95]:[.2,.8])for(const u of [.25,.75]){
          const across=row=>row[j-1].clone().lerp(row[j],u);
          const at=across(rows[i-1]).lerp(across(rows[i]),t);
          ray.set(new T.Vector3(at.x,2,at.z),down);
          const [hit]=ray.intersectObject(paint);
          const label=id+' shoulder at '+key(at);
          assert.ok(hit&&Math.abs(hit.point.y-at.y)<.00001,label);
          if(normal)assert.ok(normal.angleTo(hit.face.normal)<.001,label+' diagonal');
          normal=hit.face.normal;
        }
      }
    }
  }
});

test('MX-5 door cups sit in the shoulder and the side lamps follow the painted returns',()=>{
  const ray=new T.Raycaster();
  for(const [id,{shell}] of Object.entries(mx5)){
    shell.updateMatrixWorld(true);
    const body=shell.children[0],na=id.startsWith('na');
    const inserts=shell.getObjectByName('Roadster inserts');
    const side=(s,y,z,parts)=>{
      ray.set(new T.Vector3(s*2,y,z),new T.Vector3(-s,0,0));
      return ray.intersectObjects(parts)[0];
    };
    for(const s of [-1,1]){
      const y=na?.683:.713,z=na?-.472:-.42;
      const cup=side(s,y,z,[body,inserts]);
      assert.ok(cup.object===inserts,id+' finger pocket');
      close(s*(side(s,y,z+.09,[body]).point.x-cup.point.x),.013,id+' door pull depth');
    }
    for(const name of ['Side markers','Rear reflectors']){
      const p=shell.getObjectByName(name).geometry.attributes.position;
      for(let i=0;i<p.count;i+=3){
        const v=vector(p,i).add(vector(p,i+1)).add(vector(p,i+2)).divideScalar(3);
        const s=Math.sign(v.x),panel=side(s,v.y,v.z,[body]);
        close(s*(v.x-panel.point.x),.0016,id+' '+name+' clearance');
      }
    }
  }
});

test('NA and NB mirror bases terminate inside the painted shoulder',()=>{
  const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
  for(const [id,{shell}] of Object.entries(mx5)){
    shell.updateMatrixWorld(true);
    const {mirror}=CAR_SHAPES[id].roadsterFlank;
    const points=[...mirror.paint,...mirror.trim].map(i=>new T.Vector3().fromArray(mirror.xyz,i*3).multiplyScalar(.001));
    // Only the perimeter at each mounting pad is open. Check its corners
    // and midpoints against the actual inclined door, on both sides.
    const byKey=new Map(points.map(p=>[key(p),p]));
    const rim=[...edges(points)].filter(([,uses])=>uses.length===1);
    assert.equal(rim.length,8,id+' two mirror pads');
    for(const [edge] of rim){
      const [a,b]=edge.split('/').map(k=>byKey.get(k));
      for(const point of [a,b,a.clone().lerp(b,.5)]){
        ray.set(new T.Vector3(point.x,2,point.z),down);
        const [hit]=ray.intersectObject(shell.children[0]);
        const depth=hit.point.y-point.y;
        assert.ok(depth>.001&&depth<.026,id+' mirror base penetration '+depth);
      }
    }
  }
});

test('NA and NB traffic signals are centred on the visible lenses',()=>{
  const ray=new T.Raycaster();
  for(const [id,{shell}] of Object.entries(mx5)){
    shell.updateMatrixWorld(true);
    for(const key of ['frontIndicator','rearIndicator'])for(const side of [-1,1]){
      const [x,y,z]=CAR_SHAPES[id][key],s=Math.sign(z);
      ray.set(new T.Vector3(side*x,y,s*3),new T.Vector3(0,0,-s));
      const [hit]=ray.intersectObject(shell,true);
      close(hit.point.z,z,id+' '+key+' position');
      const mat=hit.object.material;
      if(s<0)assert.equal(mat.emissive.getHex(),0xe32032,id+' rear lens');
      else if(id.startsWith('na'))assert.equal(mat.color.getHex(),0xd4dadd,id+' marker');
      else assert.ok(mat===shell.userData.headlamps.head,id+' front lens');
    }
  }
});

test('NA and NB door and rocker highlights run uninterrupted between both wheel arches',()=>{
  const ray=new T.Raycaster();
  for(const [id,{shell}] of Object.entries(mx5)){
    const {sill,cockpit,roadsterFlank}=CAR_SHAPES[id];
    const levels=[.64,...roadsterFlank.door.map(([,y])=>y),sill];
    for(const side of [-1,1])for(let i=1;i<levels.length;i++){
      const y=(levels[i-1]+levels[i])/2;
      let first;
      // The front wing slopes back from the arch foot to the A-pillar.
      const end=i===1?cockpit[1]:.74;
      for(const t of [0,.18,.4,.65,.85,1]){
        const z=lerp(-.74,end,t);
        ray.set(new T.Vector3(side*2,y,z),new T.Vector3(-side,0,0));
        const [hit]=ray.intersectObject(shell.children[0]);
        const label=id+' side panel at '+[side,y,z];
        assert.ok(hit&&side*hit.face.normal.x>.8,label+' missing or folded');
        first??=hit;
        close(hit.point.x,first.point.x,label+' width');
        assert.ok(hit.face.normal.angleTo(first.face.normal)<.001,label+' diagonal');
      }
    }
  }
});

function screenParts(shell){
  shell.updateMatrixWorld(true);
  const points=name=>{
    const mesh=shell.getObjectByName('Roadster '+name);
    assert.ok(mesh,name);
    const {position}=mesh.geometry.attributes;
    return Array.from({length:position.count},(_,j)=>vector(position,j).applyMatrix4(mesh.matrixWorld));
  };
  return {
    glass:points('curved windscreen'),
    frame:[...points('windscreen frame'),...points('windscreen lining')],
    quarter:points('fixed quarter windows'),channel:points('quarter window channels')
  };
}

// Intersect the projected triangles with a scan line. A new triangulation
// must still put the outline on the same pixels of the archived drawing.
function section(vertices,project,at){
  const hits=[];
  for(let j=0;j<vertices.length;j+=3){
    const tri=vertices.slice(j,j+3).map(project);
    for(let k=0;k<3;k++){
      const [a,y]=tri[k],[b,z]=tri[(k+1)%3];
      if(a===b||at<Math.min(a,b)||at>Math.max(a,b))continue;
      hits.push(lerp(y,z,(at-a)/(b-a)));
    }
  }
  return [Math.min(...hits),Math.max(...hits)];
}

test('open MX-5 windscreen outlines follow the independently scaled NA and NB drawings',()=>{
  for(const [id,{shell}] of Object.entries(mx5)){
    const nb=id.startsWith('nb'),{frame,glass,channel}=screenParts(shell);
    const all=[...frame,...glass];
    // Side: 1993 Japanese NA8 drawing (also for NA6) and NB side.png.
    // The 1995 NA line art is shorter above the belt. Use its plan and
    // widths independently without scaling the height to force agreement.
    const side=({y,z})=>nb?[321-z*366/2.27,213-y*366/2.27]:[1329.5-z*171/2.265,812-y*171/2.265];
    const top=({x,z})=>nb?[161-x*638/3.96,15+(1.935-z)*638/3.96]:[133-x*556/3.955,284.35-z*556/3.955];
    const front=({x,y})=>nb?[215-y*271/1.68,156+x*271/1.68]:[169-y*236/1.675,131+x*236/1.675];
    const check=(vertices,project,samples,tolerance=2.5)=>{
      for(const [at,lo,hi] of samples){
        const [a,b]=section(vertices,project,at);
        const message=id+' '+project.name+' at '+at+' px, measured '+a.toFixed(1)+' to '+b.toFixed(1);
        if(lo!=null)assert.ok(Math.abs(a-lo)<=tolerance,message+' expected '+lo);
        if(hi!=null)assert.ok(Math.abs(b-hi)<=tolerance,message+' expected '+hi);
      }
    };
    check(all,side,nb?
      [[226,69.7],[250,54.3],[270,41.6,78.9],[290,29.6,58.5],[310,18,42.5],[322,13,34.4],[330,19.9,30.5]]:
      [[1286,745],[1298,738],[1309,731,747],[1313,728,744],[1321,724,736],[1328,721,732],[1332,725,730]]);
    check(glass,side,nb?[[258,48.6,73.9],[282,34.4,52.9],[302,22.6,36.8]]:[[1298,738,749],[1309,731,739],[1313,728,736],[1321,724,730]]);
    check(glass,top,nb?
      [[161,231,318],[121,235,319],[101,240.5,321],[81,248.4,323.6]]:
      [[133,193,267],[93,196,270],[77,200,272],[60,209,276]]);
    check(all,top,nb?[[161,224.4,334.4],[121,228.5,336.5],[101,234,340.4]]:[[133,187,282],[93,191,285],[77,194,288]]);
    // The two drawings disagree about glass width. The same physical
    // pane must fit both within 5 px in front view, including the seal.
    check(all,front,nb?[[31,66.7,244.6],[55,54.7,257],[73,47.3,264.4]]:[[19,48.5,214.5],[37,40,222.6],[49,35.4,226.5]],3.2);
    check(glass,front,nb?[[31,73.5,238],[55,61,250.9],[73,53.4,258]]:[[19,54,208.3],[37,44.3,218.6],[49,40,223.6]],5);
    const high=Math.max(...frame.map(v=>v.y));
    if(nb){
      assert.ok(Math.abs(high*271/1.68-200)<2,id+' header');
    }else{
      // The factory frontal views are independently scaled by body width.
      for(const [width,pixels] of [[176,126],[127,91]]){
        assert.ok(Math.abs(high*width/1.675-pixels)<2,id+' catalogue header');
      }
    }
    close(high,CAR_SHAPES[id].windscreen[3],id+' actual windscreen height');
    const channelX=v=>side(v).reverse();
    check(channel,channelX,nb?[[32,331,334],[55,325,328]]:[[732,1332,1335],[746,1328,1330]],3);
  }
});

function edges(vertices){
  const map=new Map();
  for(let i=0;i<vertices.length;i+=3){
    const tri=vertices.slice(i,i+3).map(key);
    for(let j=0;j<3;j++){
      const a=tri[j],b=tri[(j+1)%3],k=[a,b].sort().join('/');
      assert.notEqual(a,b,'collapsed edge');
      if(!map.has(k))map.set(k,[]);
      map.get(k).push(a<b?1:-1);
    }
  }
  return map;
}

function roofTriangles(top,name){
  const mesh=top.getObjectByName(name);
  assert.ok(mesh,name);
  mesh.updateWorldMatrix(true,false);
  const {index,attributes:{position}}=mesh.geometry;
  return Array.from({length:index.count},(_,j)=>vector(position,index.getX(j)).applyMatrix4(mesh.matrixWorld));
}

// US 1990 p. 2, Motor Magazine V Special, JP 1993 p. 13 and the
// 1920 × 1080 low-angle blue NA with raised headlights.
const naPhoto={
  blue:[19.229057,1.832919,569.73654,11.53474,1040.95916,578.3879,1.608766],
  side:[90.384532,-1.230569,474.468559,12.151296,1012.109264,639.901873,.026078],
  front:[47.631271,-.434866,338.215964,36.275918,644.346622,547.159093,-.067021],
  rear:[-132.565155,-.447527,330.723802,35.727956,669.450829,520.828828,-.047069],
  green:[-146.636767,9.578929,266.903747,15.914988,2598.279281,603.542162,.223002],
  rear93:[-149.574756,13.564120,380.051466,19.065918,839.886394,454.235047,-.668559],
  silver:[-147.404632,6.4109,399.928231,12.806819,1289.417979,624.870672,.3479]
};

test('NA position lamp outlines and mirror match the low front three-quarter photograph',()=>{
  const project=photoView(...naPhoto.blue);
  for(const [id,{shell,paint}] of Object.entries(models)){
    shell.updateMatrixWorld(true);
    const lamp=shell.children.find(m=>m.material?.color?.getHex()===0xd4dadd);
    const mirror=shell.getObjectByName('Roadster door mirrors');
    assert.equal(mirror.material,paint);
    assert.equal(lamp.material.map,null);
    assert.equal(paint.map,null);
    // Use the boundaries at the paint, including the foreshortened far
    // lamp. The near lamp also needs the correct taper between its ends.
    for(const [mesh,side,box,limit] of [
      [lamp,1,[832,632,1035,676],3],[lamp,-1,[282,605,420,650],6],
      [mirror,1,[1437,412,1552,510],5]
    ]){
      const p=mesh.geometry.attributes.position;
      const pts=Array.from({length:p.count},(_,i)=>vector(p,i).applyMatrix4(mesh.matrixWorld))
        .filter(v=>side*v.x>0);
      const xy=pts.map(project),xs=xy.map(v=>v[0]),ys=xy.map(v=>v[1]);
      const bounds=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
      assert.ok(bounds.every((v,i)=>Math.abs(box[i]-v)<limit),id+' projected outline '+bounds);
      if(mesh!==lamp||side<0)continue;
      for(const [x,top,bottom] of [[844,638,673],[893,632,675],[948,634,676],[1004,639,676],[1023,644,673]]){
        const [a,b]=section(pts,project,x);
        assert.ok(Math.abs(a-top)<3&&Math.abs(b-bottom)<3,id+' lens at '+[x,a,b]);
      }
    }
  }
});

test('NA far apron and rear quarter follow the blue car with both headlights raised',t=>{
  const project=photoView(...naPhoto.blue);
  // Native pixels of photos/raised-blue-user.png. Follow the paint, not
  // the tyres. Skip the ambiguous row through the front bumper seam.
  const trace=(y,xs)=>xs.map((x,i)=>[y+10*i,x]);
  const front=[
    ...trace(530,[324,313,304,298,294,288,283,280,278,275,273,265,261,260]),
    ...trace(680,[261,264,265,267,269,272,278,283,291,297,300,306,312,318,327])
  ];
  const rear=trace(460,[
    1602,1621,1638,1643,1647,1652,1654,1656,1658,1663,1666,1667,
    1670,1671,1672,1673,1673,1672,1672,1672,1671,1669,1667,1665
  ]);
  for(const [id,{shell}] of Object.entries(models)){
    shell.popups.setTravel(1);
    t.after(()=>{shell.popups.setTravel(0);shell.updateMatrixWorld(true)});
    shell.updateMatrixWorld(true);
    const points=mesh=>{
      const p=mesh.geometry.attributes.position;
      return Array.from({length:p.count},(_,i)=>vector(p,i).applyMatrix4(mesh.matrixWorld));
    };
    const paint=[shell.children[0],shell.getObjectByName('NA painted front clip')].flatMap(points).map(project);
    for(const [edge,samples,limit] of [[0,front,5],[1,rear,6]]){
      let total=0;
      for(const [y,x] of samples){
        const u=section(paint,([u,v])=>[v,u],y)[edge];
        assert.ok(Math.abs(u-x)<15,id+' paint edge at '+[u,y]+' expected '+x);
        total+=Math.abs(u-x);
      }
      assert.ok(total/samples.length<limit,id+' mean contour error '+total/samples.length);
    }
    const lens=points(shell.children.find(m=>m.material===shell.userData.headlamps.head));
    for(const [side,box] of [[-1,[344,449,445,557]],[1,[938,470,1046,581]]]){
      const pts=lens.filter(v=>side*v.x>0).map(project);
      const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
      const bounds=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
      assert.ok(bounds.every((v,i)=>Math.abs(v-box[i])<4),id+' raised lens '+bounds);
    }
    // The arch falls away on both sides of the rear wheel. A wide,
    // flat opening can pass the outside silhouette test on its own.
    const rim=points(shell.children[2]).filter(v=>v.x>.7&&v.z<-.8)
      .sort((a,b)=>a.z-b.z).map(project);
    const crown=Math.min(...rim.map(([,y])=>y));
    assert.ok(Math.abs(crown-563)<3,id+' wheel opening crown '+crown);
    for(const [y,left,right] of [
      [570,1647,1661],[580,1639,1660],[590,1634,1662],
      [615,1626,1666],[635,1620,1665],[650,1615,1664]
    ]){
      const cuts=[];
      for(let i=1;i<rim.length;i++){
        const [a,b]=rim[i-1],[x,h]=rim[i];
        if((b>y)!==(h>y))cuts.push(lerp(a,x,(y-b)/(h-b)));
      }
      const label=id+' wheel opening at row '+y+' measured '+cuts;
      assert.equal(cuts.length,2,label);
      assert.ok(Math.abs(Math.min(...cuts)-left)<5,label+' expected left '+left);
      assert.ok(Math.abs(Math.max(...cuts)-right)<(y<600?5:8),label+' expected right '+right);
    }
  }
});

test('NA fenders and bumper corners follow the five fixed photo crops',()=>{
  // Native photo pixels. Use vertical cuts on the bonnet/deck and horizontal
  // cuts through the end panels. Lock the original wheel cameras and body
  // offsets throughout, including both ends of the same 1993 Type II.
  for(const [id,view,lift,front,limit,upper,side] of [
    ['na6','front',0,true,10,
      [[340,462],[255,474],[173,485],[116,504],[77,526]],
      [[54,569],[47,603],[61,629],[80,652],[90,668]]],
    ['na8','silver',-.00434,false,15,
      [[801,557],[771,565],[716,581],[691,591],[678,597]],
      [[652,633],[643,662],[643,692],[620,723],[615,747],[625,785],[649,807]]],
    ['na8','rear93',-.00845,false,9,
      [[378,429],[330,448],[307,460],[281,481],[271,494]],
      [[260,522],[253,557],[254,595],[235,617],[231,641],[246,680]]],
    ['na8','rear93',-.00845,true,11,
      [[1094,291],[1201,310],[1287,318],[1322,326],[1347,342]],
      [[1353,353],[1357,366],[1361,382],[1360,409]]],
    ['na6','rear',.02294,false,10,
      [[223,419],[157,427],[125,433],[98,445],[92,455]],
      [[86,466],[79,490],[78,518],[53,539],[55,566],[64,586]]]
  ]){
    const {shell,paint}=models[id],project=photoView(...naPhoto[view]);
    shell.updateMatrixWorld(true);
    const points=[];
    for(const mesh of shell.children){
      if(!mesh.isMesh||(mesh.material!==paint&&mesh.material.emissive?.getHex()!==0xe32032))continue;
      const p=mesh.geometry.attributes.position;
      for(let i=0;i<p.count;i+=3){
        const tri=[0,1,2].map(j=>vector(p,i+j).applyMatrix4(mesh.matrixWorld));
        if(tri.every(v=>front?v.z>.3:v.z<-.535)){
          for(const v of tri)points.push(project({x:v.x,y:v.y+lift,z:v.z}));
        }
      }
    }
    for(const [x,y] of upper){
      const [edge]=section(points,p=>p,x);
      assert.ok(Math.abs(edge-y)<limit,view+' upper '+[x,edge]+' expected '+y);
    }
    for(const [x,y] of side){
      const edge=section(points,([u,v])=>[v,u],y)[front&&view==='rear93'?1:0];
      assert.ok(Math.abs(edge-x)<limit,view+' end '+[edge,y]+' expected '+x);
    }
  }
});

test('NA body landmarks predict windscreen height without using the roof to set the stance',()=>{
  // Wheel-based cameras. Use only the handle, side lights and exhaust
  // to estimate a common vertical displacement of the sprung body.
  // The silver NA8 is a useful counterexample to fitting on the peak.
  for(const [id,view,yTop,tolerance,marks] of [
    ['na6','side',344,10,{handle:[1247,584],amber:[202,721],red:[1824,710]}],
    ['na6','front',333,4,{handle:[948,502],lamp:[673,545],amber:[395,601],red:[1205,583]}],
    ['na6','rear',311,4,{handle:[736,478],lamp:[1017,520],amber:[1211,572],red:[436,561],tip:[305,620]}],
    ['na8','green',441,6,{handle:[2717,613],lamp:[2884,607],red:[2517,735],tip:[2403,789]}],
    ['na8','silver',392,12,{handle:[1468,628],lamp:[1708,633],red:[1176,788],tip:[1005,876]}]
  ]){
    const {shell}=models[id],{frame}=screenParts(shell);
    const camera=naPhoto[view],project=photoView(...camera);
    const names={handle:'NA chrome handles',lamp:'Side markers',amber:'Side markers',red:'Rear reflectors',tip:'Exhaust tip'};
    const offsets=Object.entries(marks).map(([part,[x,y]])=>{
      const mesh=shell.getObjectByName(names[part]),p=mesh.geometry.attributes.position;
      const box=new T.Box3();
      for(let i=0;i<p.count;i++){
        const v=vector(p,i).applyMatrix4(mesh.matrixWorld);
        if(part!=='tip'&&v.x*camera[0]<=0)continue;
        if((part==='lamp'&&v.z>1.2)||(part==='amber'&&v.z<1.3))continue;
        box.expandByPoint(v);
      }
      assert.ok(!box.isEmpty(),view+' '+part);
      const center=box.getCenter(new T.Vector3());
      if(part==='tip')center.z=box.min.z;
      const [u,v]=project(center);
      assert.ok(Math.abs(u-x)<14,view+' '+part+' column '+u);
      // Use the local scale at this point's depth, not the axle midpoint.
      center.y+=.01;
      return .01*(v-y)/(v-project(center)[1]);
    }).sort((a,b)=>a-b);
    const mid=offsets.length>>1;
    const lift=(offsets[mid]+offsets[(offsets.length-1)>>1])/2;
    assert.ok(Math.abs(lift)<.035,view+' body offset '+lift);
    const peak=Math.min(...frame.map(({x,y,z})=>project({x,y:y+lift,z})[1]));
    assert.ok(Math.abs(peak-yTop)<tolerance,view+' windscreen after body alignment '+peak);
  }
});

test('NA assembled windscreen and roof peaks match fixed wheel-based photo cameras',()=>{
  // Native pixels in the 1990 US side photo, the V Special pair and
  // the 1993 Japanese catalogue (pp. 13, 5, 10 and 4 respectively).
  // The green NA6 sits higher at both ends. Compare the rise on that
  // same car as well as the absolute readings from the other cars.
  function check(points,camera,observed,tolerance,label){
    const project=photoView(...camera);
    const y=Math.min(...points.map(p=>project(p)[1]));
    assert.ok(Math.abs(y-observed)<tolerance,label+' at row '+y);
    return y-observed;
  }
  for(const [id,{shell}] of Object.entries(models)){
    const {frame}=screenParts(shell),fabric=shell.softTop;
    const na6=id==='na6';
    close(Math.max(...frame.map(p=>p.y)),1.207,id+' open');
    if(na6)check(frame,naPhoto.side,344,6,'NA6 side');
    else check(frame,naPhoto.green,441,4,'NA8 open');
    fabric.toggle();fabric.settle();
    try{
      const crown=roofTriangles(fabric.group,'NA canvas crown');
      close(Math.max(...crown.map(p=>p.y)),1.227,id+' soft top');
      if(na6){
        for(const [view,open,raised,y0,y1] of [
          ['front',naPhoto.front,
            [47.654511,-.43693,338.492877,36.350457,650.402206,541.237846,-.06237],333,320],
          ['rear',naPhoto.rear,
            [-132.560985,-.440049,327.578729,35.647538,671.897938,520.379236,-.047637],311,304]
        ]){
          const low=check(frame,open,y0,12,view+' windscreen');
          const high=check(crown,raised,y1,12,view+' canvas');
          assert.ok(Math.abs(low-high*open[2]/raised[2])<3,view+' roof rise');
        }
      }else{
        check(crown,[-41.260296,-1.512709,881.618087,19.78218,1767.564816,1091.684127,-.26032],547.5,5,'Type II front');
        check(crown,[-149.574756,13.56412,380.051466,19.065918,839.886394,454.235047,-.668559],222,4,'Type II rear');
      }
      shell.fitHardtop(true);
      const hard=roofTriangles(shell.dht,'DHT shell');
      close(Math.max(...hard.map(p=>p.y)),1.230,id+' DHT');
      if(!na6)check(hard,[151.085947,-.678207,365.278746,21.340148,776.096847,344.674218,.331198],109,4,'NA8 DHT');
    }finally{
      shell.fitHardtop(false);
      if(fabric.closed){fabric.toggle();fabric.settle()}
    }
  }
});

test('NA stows the inverted header and unzipped window under the folded cloth before the last frame',()=>{
  const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
  for(const [id,{shell}] of Object.entries(models)){
    const fabric=shell.softTop;
    const stack=shell.getObjectByName('NA folded canvas');
    fabric.toggle();fabric.settle();
    fabric.toggle();
    try{
      fabric.update(4.832-1/30);
      assert.ok(fabric.moving,id+' last moving frame');
      shell.updateMatrixWorld(true);
      const crown=roofTriangles(fabric.group,'NA canvas crown');
      const glass=roofTriangles(fabric.group,'NA rear glass');
      assert.ok(Math.max(...glass.map(v=>v.y))<Math.min(...crown.map(v=>v.y)),id+' window below bows');
      // Check the live copy of the stack. The rigid front corners used to
      // disappear abruptly when the parked mesh took over.
      const bed=fabric.group.getObjectByName('NA folded canvas');
      assert.ok(bed.parent.visible&&!stack.parent.visible,id+' handoff');
      for(const v of crown){
        ray.set(new T.Vector3(v.x,2,v.z),down);
        const [hit]=ray.intersectObject(bed);
        assert.ok(hit&&hit.point.y>v.y,id+' exposed header at '+key(v));
      }
    }finally{fabric.settle()}
  }
});

test('the folded NA and NB tops clear the rigid DHT, seals and catches on both sides',()=>{
  const ray=new T.Raycaster(),a=new T.Vector3(),b=new T.Vector3(),direction=new T.Vector3();
  function clear(group,other,id){
    group.traverseVisible(part=>{
      if(!part.isMesh)return;
      const {index,attributes:{position}}=part.geometry;
      const point=(v,i)=>v.fromBufferAttribute(position,index?index.getX(i):i).applyMatrix4(part.matrixWorld);
      for(let i=0;i<(index??position).count;i++){
        point(a,i);point(b,i%3===2?i-2:i+1);
        ray.far=a.distanceTo(b);
        ray.set(a,direction.subVectors(b,a).normalize());
        const [hit]=ray.intersectObject(other);
        assert.ok(!hit,id+' '+part.name+' crossed '+hit?.object.name+' near '+key(a));
      }
    });
  }
  for(const [id,{shell}] of Object.entries(mx5)){
    const canvas=shell.getObjectByName(CAR_SHAPES[id].fabricTop.series+' folded canvas');
    shell.fitHardtop(true);
    try{
      shell.updateMatrixWorld(true);
      assert.ok(canvas.parent.visible&&shell.dht.parent,id+' stowed stack and installed DHT');
      clear(canvas.parent,shell.dht,id);
      clear(shell.dht,canvas.parent,id);
    }finally{shell.fitHardtop(false)}
  }
});

test('NA and NB lower seals rise gradually from the door and turn smoothly around the deck',()=>{
  const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
  for(const [id,{shell}] of Object.entries(mx5)){
    const {series}=CAR_SHAPES[id].fabricTop,na=series==='NA';
    const top=shell.softTop;
    const check=(group,hard)=>{
      const name=id+(hard?' DHT':' canvas');
      const rubber=roofTriangles(group,hard?'DHT base seal':series+' lower seal');
      const panel=roofTriangles(group,hard?'DHT pillars':series+' canvas quarters');
      // Use only the edge shared with the painted lip or fabric. The
      // opposite edge of the seal intentionally penetrates the deck.
      const seam=rubber.filter(p=>p.x>=0&&panel.some(q=>q.distanceTo(p)<1e-6));
      const rail=[...new Map(seam.map(p=>[key(p),p])).values()].sort((a,b)=>b.z-a.z);
      assert.ok(rail[0].x>.69&&rail.at(-1).x<.001,name+' complete half perimeter');
      let previous;
      for(let i=1;i<rail.length;i++){
        const a=rail[i-1],b=rail[i],direction=b.clone().sub(a);
        if(previous)assert.ok(previous.angleTo(direction)<.42,name+' abrupt change in plan');
        previous=direction;
        for(let j=0;j<=8;j++){
          const v=a.clone().lerp(b,j/8);
          ray.set(new T.Vector3(v.x,2,v.z),down);
          const [hit]=ray.intersectObject(shell.children[0]);
          const gap=v.y-hit?.point.y;
          assert.ok(gap>.003&&gap<.019,name+' seal height '+gap+' at '+key(v));
        }
      }
      // Wheel-centre scale, starting just behind the door seal. See
      // tools/na-nb-soft-top.md for the reference photos and camera roll.
      const heights=Array.from({length:21},(_,i)=>
        section(rubber,v=>[-v.z,v.y],-rail[0].z+.01+i*.025)[1]);
      const slopes=heights.slice(1).map((h,i)=>(h-heights[i])/.025);
      for(const [i,m] of slopes.entries()){
        assert.ok(m>.025&&m<.16,name+' slope '+m+' at '+i);
        if(i)assert.ok(Math.abs(m-slopes[i-1])<.05,name+' side kink at '+i);
      }
      const rise=(heights.at(-1)-heights[0])*1000;
      assert.ok(Math.abs(rise-(hard?(na?40:27):na?44:39))<7,name+' rise '+rise+' mm');
    };
    top.toggle();top.settle();
    try{
      check(top.group,false);
      shell.fitHardtop(true);
      check(shell.dht,true);
    }finally{
      shell.fitHardtop(false);
      if(top.closed){top.toggle();top.settle()}
    }
  }
});

test('the folded NA and NB canvas covers the rail without an exposed plate or daylight',()=>{
  const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
  for(const [id,{shell}] of Object.entries(mx5)){
    const {series,folds,foldBow}=CAR_SHAPES[id].fabricTop;
    const canvas=shell.getObjectByName(series+' folded canvas'),stack=canvas.parent;
    const [z0,,y0]=foldBow?folds[0]:folds[3],[z1,,y1]=foldBow??folds[4];
    shell.updateMatrixWorld(true);
    for(const z of [-1.02,-.995,-.97]){
      const height=lerp(y0,y1,(z*1000-z0)/(z1-z0))/1000;
      for(const x of [-.52,-.32,0,.32,.52]){
        ray.set(new T.Vector3(x,2,z),down);
        const [hit]=ray.intersectObjects(stack.children);
        assert.ok(hit?.object===canvas,id+' exposed rail at '+[x,z]);
        close(hit.point.y,height,id+' folded profile');
      }
      for(const side of [-1,1]){
        ray.set(new T.Vector3(side,height-.01,z),new T.Vector3(-side,0,0));
        assert.ok(ray.intersectObjects(stack.children).length,id+' daylight under canvas');
      }
    }
  }
});

test('the centre of the rear deck stays beneath the folded fabric',()=>{
  const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
  for(const [id,{shell}] of Object.entries(mx5)){
    const {series,folds}=CAR_SHAPES[id].fabricTop;
    const canvas=shell.getObjectByName(series+' folded canvas');
    shell.updateMatrixWorld(true);
    for(const z of [-CAR_SPECS[id].wheelbase/2,folds.at(-1)[0]/1000+.003])for(const x of [0,.15,-.15,.23,-.23]){
      ray.set(new T.Vector3(x,2,z),down);
      const [cloth]=ray.intersectObject(canvas),[deck]=ray.intersectObject(shell.children[0]);
      assert.ok(cloth&&deck&&cloth.point.y>deck.point.y+.002,id+' folded cloth at '+[x,z]);
    }
  }
});

test('MX-5 canvas sides have two broad planes and the stays fold inside them',()=>{
  const ray=new T.Raycaster(),direction=new T.Vector3();
  for(const [id,{shell}] of Object.entries(mx5)){
    const {series,hem}=CAR_SHAPES[id].fabricTop;
    const [z,,y]=hem[0],top=shell.softTop;
    top.toggle();top.settle();
    const part=suffix=>top.group.getObjectByName(series+' '+suffix);
    const side=part('canvas quarters'),seal=part('lower seal');
    assert.ok((side.geometry.index.count+seal.geometry.index.count)/3<=68,id+' quarters and hem');
    top.group.updateWorldMatrix(true,true);
    ray.far=Infinity;
    // Sample the canvas between the door jamb and the rear window.
    // A fan of thin triangles gives a different normal at every sample.
    for(const sign of [-1,1]){
      const normals=[];
      for(let h=80;h<=180;h+=20)for(let d=110;d<=320;d+=10){
        ray.set(new T.Vector3(sign,(y+h)/1000,(z-d)/1000),direction.set(-sign,0,0));
        const [hit]=ray.intersectObject(side);
        assert.ok(hit&&hit.face.normal.x*sign>0,id+' side gap or inverted face');
        if(!normals.some(n=>n.angleTo(hit.face.normal)<.02))normals.push(hit.face.normal);
      }
      assert.equal(normals.length,2,id+' canvas facets at '+sign);
    }
    const panels=[side,part('canvas crown'),part('window surround'),part('rear glass'),part('rear seal')];
    top.toggle();
    for(let frame=0;top.moving;frame++,top.update(1/60)){
      const rails=roofTriangles(top.group,series+' folding rails');
      for(let i=0;i<rails.length;i++){
        const a=rails[i],b=rails[i%3===2?i-2:i+1];
        ray.far=a.distanceTo(b);
        ray.set(a,direction.subVectors(b,a).normalize());
        const [hit]=ray.intersectObjects(panels,false);
        assert.ok(!hit,id+' folding rail crossed '+hit?.object.name+' at frame '+frame);
      }
    }
  }
});

test('NA and NB soft rear windows follow the vinyl and heated-glass photo outlines',()=>{
  // Centre the camera on the rear landing. A single perspective projection
  // per photograph includes both the roof pitch and the foreshortened top.
  // Source photographs and camera estimates in tools/na-nb-soft-top.md.
  for(const [id,{shell}] of Object.entries(mx5)){
    const {series}=CAR_SHAPES[id].fabricTop,na=series==='NA';
    const [u,v,k,height,depth,distance,angle]=na?
      [319,145,316,.863,1.235,7.04,.075]:[291,175,225,.901,1.205,3.45,.223];
    function project({x,y,z}){
      const h=y-height,d=z+depth,c=Math.cos(angle),s=Math.sin(angle);
      const scale=k*distance/(distance+d*c-h*s);
      return [u-scale*x,v-scale*(h*c+d*s)];
    }
    const top=shell.softTop;
    top.toggle();top.settle();
    try{
      const rear=roofTriangles(top.group,series+' rear glass');
      const demister=top.group.getObjectByName('NB demister');
      assert.equal(!!demister,!na);
      if(demister){
        const plane=new T.Plane().setFromCoplanarPoints(rear[0],rear[1],rear.at(-1));
        for(const point of roofTriangles(top.group,'NB demister')){
          const [left,right]=section(rear,p=>[p.y,p.x],point.y);
          assert.ok(point.x>left&&point.x<right&&Math.abs(plane.distanceToPoint(point))<1e-5,
            id+' heating grid must stay on the glass');
        }
      }
      const spans=na?[[319,55,131],[240,57,130],[210,59,130],[192,70,130]]:
        [[291,108,157],[240,109,157],[220,112,155],[212,119,154]];
      const widths=na?[[65,195,442],[86,185,453],[108,178,461],[122,174,464]]:
        [[114,215,367],[128,207,376],[140,203,381],[150,202,382]];
      for(const [projection,scans] of [[project,spans],[v=>project(v).reverse(),widths]]){
        for(const [p,lo,hi] of scans){
          const [a,b]=section(rear,projection,p);
          assert.ok(Math.abs(a-lo)<3&&Math.abs(b-hi)<3,id+' rear window at '+p+' px: '+[a,b]);
        }
      }
      // NA unzips from the cloth, NB stays bonded to its surround.
      const seal=edges(roofTriangles(top.group,series+' rear seal'));
      for(const [edge,uses] of edges(rear))if(uses.length===1)assert.ok(seal.has(edge),id+' rear seal gap');
    }finally{top.toggle();top.settle()}
  }
});

test('NA and NB use the same door pane with either roof and a wrapping DHT backlight',()=>{
  for(const [id,{shell}] of Object.entries(mx5)){
    const {fabricTop:{series},windscreenMesh:{post,foot}}=CAR_SHAPES[id],na=series==='NA';
    const top=shell.softTop;
    top.toggle();top.settle();
    const door=roofTriangles(top.group,series+' door glass');
    for(const end of [post,foot]){
      const channel=new T.Vector3(...end).multiplyScalar(.001);
      assert.ok(door.some(p=>p.distanceTo(channel)<1e-6),id+' door meets quarterlight');
    }
    shell.fitHardtop(true);
    try{
      const hard=shell.dht;
      assert.deepEqual(roofTriangles(hard,'DHT door glass'),door);
      // Raised door outline in the 1990 US catalogue and NB closed side view.
      const side=na?photoView(90.09726,-1.09695,356.35451,17.1739,790.43328,598.98215,.29247):
        ({y,z})=>[153-z*140/2.27,174-y*140/2.27];
      for(const [at,expected] of na?[[846,411],[930,413],[975,415],[994,418]]:[[162,103],[175,103],[183,104]]){
        const [high]=section(door,side,at);
        assert.ok(Math.abs(high-expected)<2,id+' upper rail at '+at);
      }
      const rear=roofTriangles(hard,'DHT rear glass'),rim=roofTriangles(hard,'DHT rear seal');
      const seals=edges(rim);
      for(const [edge,uses] of edges(rear))if(uses.length===1)assert.ok(seals.has(edge),id+' DHT seal gap');
      // Rear elevation, scaled by the body width without side mirrors.
      const back=({x,y})=>na?[745-x*384/1.675,864-y*384/1.675]:[723-x*373/1.68,852-y*373/1.68];
      const checks=na?[[745,599,654],[820,601,655],[853,605,656],[868,613,657]]:
        [[723,585,643],[795,587,643],[825,590,644],[840,597,644]];
      for(const [p,lo,hi] of checks){
        const [a,b]=section(rear,back,p);
        assert.ok(Math.abs(a-lo)<5&&Math.abs(b-hi)<5,id+' DHT rear at '+p+' px: '+[a,b]);
      }
      // A flat, full-width pane could pass the rear elevation. Check
      // the lower corners and centre in plan and the leading side edge.
      const centre=section(rear,({x,z})=>[x,z],0),wrap=section(rear,({x,z})=>[x,z],.63);
      assert.ok(wrap[0]-centre[0]>.26&&centre[1]-centre[0]>.39,id+' DHT side return');
      // The near side of the NA catalogue photo is enlarged relative
      // to the centreline. The NB drawing uses the quarterlight datum.
      const catalogue=photoView(90.2703,-1.09077,356.15315,15.03445,790.43411,1214.08234,.50823);
      function profile({x,y,z}){
        if(!na)return [306+(post[1]-1000*y)*.222,509+(post[2]-1000*z)*.222];
        return catalogue({x:Math.abs(x),y,z}).reverse();
      }
      const pillar=na?[[1050,1013,1074,1091],[1060,1014,1077,1095],[1080,1012,1083,1102]]:
        [[320,627,669,678],[330,630,671,684],[340,628,674,687]];
      for(const [y,jamb,seal,clear] of pillar){
        const [,end]=section(door,profile,y),[start]=section(rim,profile,y),[glass]=section(rear,profile,y);
        assert.ok(Math.abs(end-jamb)<4&&Math.abs(start-seal)<4&&Math.abs(glass-clear)<6,
          id+' DHT pillar at '+y+' px: '+[end,start,glass]);
      }
      for(let i=0;i<rear.length;i+=3){
        const [a,b,c]=rear.slice(i,i+3),n=T.Triangle.getNormal(a,b,c,new T.Vector3());
        assert.ok(n.y>0&&n.z<0&&n.x*(a.x+b.x+c.x)>0,id+' pinched DHT glass');
      }
    }finally{shell.fitHardtop(false)}
  }
});

test('shared MX-5 glass leaves the lower frame free of crossing triangles',()=>{
  const ray=new T.Ray(),hit=new T.Vector3();
  for(const [id,{shell}] of Object.entries(mx5)){
    const {frame}=screenParts(shell);
    // A closed edge loop can still fold through its own lining at the cowl.
    for(let i=0;i<frame.length;i+=3){
      const face=frame.slice(i,i+3);
      for(let j=0;j<frame.length;j+=3){
        const other=frame.slice(j,j+3);
        if(face.some(p=>other.some(q=>q.equals(p))))continue;
        for(let k=0;k<3;k++){
          const a=other[k],b=other[(k+1)%3];
          ray.origin.copy(a);
          ray.direction.subVectors(b,a).normalize();
          if(!ray.intersectTriangle(...face,false,hit))continue;
          assert.ok(hit.distanceTo(a)>=a.distanceTo(b)-1e-6,id+' frame crossing '+i/3+' and '+j/3);
        }
      }
    }
  }
});

test('MX-5 frames close around the pane, with mirrored posts and attached quarter lights',()=>{
  const samples={};
  for(const [id,{shell,paint}] of Object.entries(mx5)){
    const parts=samples[id]=screenParts(shell);
    const frame=edges(parts.frame),glass=edges(parts.glass);
    for(const pair of frame.values()){
      assert.equal(pair.length,2,id+' open or non-manifold frame');
      assert.equal(pair[0],-pair[1],id+' inconsistent frame winding');
    }
    for(const [edge,uses] of glass){
      if(uses.length===1)assert.ok(frame.has(edge),id+' glass/frame gap at '+edge);
      else assert.deepEqual(uses,[uses[0],-uses[0]],id+' glass overlap');
    }
    const quarter=edges(parts.quarter),channel=edges(parts.channel);
    assert.ok([...quarter.keys()].filter(k=>frame.has(k)).length>=4,id+' quarter windows share the A-pillars');
    assert.equal([...channel.keys()].filter(k=>quarter.has(k)).length,2,id+' both rear channels meet the glass');
    for(const [name,points] of Object.entries(parts)){
      const positions=new Set(points.map(key));
      for(const v of points)assert.ok(positions.has(key(new T.Vector3(-v.x,v.y,v.z))),id+' mirrored '+name);
    }
    assert.equal(shell.getObjectByName('Roadster windscreen frame').material,paint,id+' painted surround');
    assert.notEqual(shell.getObjectByName('Roadster windscreen lining').material,paint,id+' dark lining');
  }
  assert.deepEqual(samples.na6,samples.na8,'same NA drawing');
  assert.deepEqual(samples.nb1,samples.nb8,'the NB facelift retains the windscreen');
  const pane=points=>points.map(v=>v.clone().sub(points[0]));
  const nb=pane(samples.nb1.glass);
  pane(samples.na8.glass).forEach((v,i)=>assert.ok(v.distanceTo(nb[i])<1e-6,'same rigid pane'));
});

test('MX-5 window feet meet the door and the cockpit stays open up to the dashboard',()=>{
  const ray=new T.Raycaster();
  for(const [id,{shell}] of Object.entries(mx5)){
    const {quarter,channel}=screenParts(shell),body=shell.children[0];
    const painted=[body,shell.getObjectByName('NA painted front clip')].filter(Boolean);
    const height=(x,z)=>{
      ray.set(new T.Vector3(x,2,z),new T.Vector3(0,-1,0));
      return ray.intersectObjects(painted)[0]?.point.y;
    };
    for(const {x,y,z} of [...quarter,...channel]){
      if(y>CAR_SHAPES[id].windscreen[0]+.03)continue;
      const gap=y-height(x,z);
      assert.ok(gap<.001&&gap>-.012,id+' floating quarter light '+gap);
    }
    for(const z of [-.35,0,.16]){
      for(const x of [-.5,0,.5])assert.ok((height(x,z)??0)<.5,id+' painted deck inside cockpit');
    }
    if(id.startsWith('na'))for(const sign of [-1,1]){
      // Sample across the Blender bonnet / body joint at several depths.
      for(const z of [.6,.8,1,1.12])for(let mm=670;mm<=748;mm+=2){
        assert.ok(height(sign*mm/1000,z)>.68,id+' gap at bonnet shoulder '+[sign,mm,z]);
      }
    }
  }
});

test('NA and NB bonnet pressing is shallow and fades out before the front lights',()=>{
  const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
  for(const [id,{shell}] of Object.entries(mx5)){
    shell.updateMatrixWorld(true);
    const panels=[shell.children[0],shell.getObjectByName('NA painted front clip')].filter(Boolean);
    const axle=CAR_SPECS[id].wheelbase/2;
    // Measure both flanks on the assembled car. A short, steep ramp casts a
    // dark triangular shadow even when the crown height is within tolerance.
    for(const z of [.62,.8,1,axle,1.28,1.41])for(const sign of [-1,1]){
      const heights=Array.from({length:12},(_,i)=>{
        ray.set(new T.Vector3(sign*i*.02,2,z),down);
        return ray.intersectObjects(panels)[0].point.y;
      });
      const rise=heights[0]-heights.at(-1);
      for(let i=1;i<heights.length;i++){
        assert.ok(Math.abs(heights[i]-heights[i-1])<.02*.045,id+' hood slope at '+z);
      }
      if(z===.62||z===1.41)close(rise,0,id+' flush ends');
      else if(z===axle)close(rise,.0055,id+' crown at front axle');
      else assert.ok(rise>0&&rise<.0055,id+' shallow pressing at '+z);
    }
  }
});

test('NA bonnet has one painted surface from the cowl across the front axle',()=>{
  const ray=new T.Raycaster();
  for(const [id,{shell}] of Object.entries(models)){
    shell.updateMatrixWorld(true);
    const clip=shell.getObjectByName('NA painted front clip');
    for(const z of [.45,.71,.97,1.131,1.134,1.25,1.303,1.4]){
      for(const x of [0,.13,.42,.66,.71,.73,.74,.76]){
        ray.set(new T.Vector3(x,2,z),new T.Vector3(0,-1,0));
        const hits=ray.intersectObjects([shell.children[0],clip]);
        const lower=.68-Math.max(0,x-.70)*.65;
        assert.ok(hits.length&&hits[0].point.y>lower,id+' open bonnet at '+[x,z]);
        // A ray along a triangle boundary can hit both adjacent faces.
        assert.ok(hits.every(h=>Math.abs(h.distance-hits[0].distance)<1e-6),id+' double skin at '+[x,z]);
        if(x<.67)assert.equal(hits[0].object,clip,id+' bonnet covered by shell at '+[x,z]);
      }
    }
  }
});

test('NA shoulder strips taper smoothly from the front axle to the popup corners',()=>{
  const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
  for(const [id,{shell}] of Object.entries(models)){
    const clip=shell.getObjectByName('NA painted front clip');
    clip.updateWorldMatrix(true,false);
    const p=clip.geometry.attributes.position;
    const points=Array.from({length:p.count},(_,i)=>vector(p,i));
    const stations=CAR_SHAPES[id].body.slice(-3,-1);
    for(const side of [-1,1]){
      const rows=stations.map(([z,w,h,inset,drop])=>{
        const band=points.filter(v=>Math.abs(v.z-z)<1e-6&&side*v.x>=w-inset-1e-6&&v.y>=h-drop-1e-6);
        const row=[...new Map(band.map(v=>[key(v),v])).values()].sort((a,b)=>b.y-a.y);
        assert.equal(row.length,4,id+' three shoulder facets at '+z);
        return row;
      });
      // The three strips terminate on the oblique fascia plane, at
      // different Z. Recover the next face across each transverse edge.
      const [axle,bend]=rows;
      const forward=points.filter(v=>side*v.x>.6&&v.z>bend[0].z);
      const planes=bend.slice(0,3).map((a,i)=>{
        const b=bend[i+1];
        for(let j=0;j<points.length;j+=3){
          const tri=points.slice(j,j+3);
          if(!tri.some(v=>v.equals(a)))continue;
          const c=tri.find(v=>v.z>a.z);
          if(c&&tri.some(v=>v.equals(b)))return new T.Plane().setFromCoplanarPoints(a,b,c);
        }
        assert.fail(id+' missing wing strip '+i);
      });
      const on=(plane,v)=>Math.abs(plane.distanceToPoint(v))<.000005;
      const inner=planes[0];
      const cover=shell.getObjectByName('NA popup lid reveal');
      const mesh=CAR_SHAPES[id].bonnetMesh;
      cover.updateWorldMatrix(true,false);
      const rim=Array.from(new Set(mesh.cover),i=>new T.Vector3().fromArray(mesh.xyz,i*3)
        .multiplyScalar(.001).applyMatrix4(cover.matrixWorld)).filter(v=>side*v.x>.6);
      assert.equal(rim.length,2,id+' outer lid edge');
      for(const v of rim)assert.ok(Math.abs(inner.distanceToPoint(v))<.000005,id+' crease by lid at '+v.z);
      const width=row=>row[0].distanceTo(row[3]);
      assert.ok(width(bend)>.9*width(axle),id+' pinched front shoulder');
      const nose=[
        rim.find(v=>v.z<1.5),
        ...[0,1].map(i=>forward.find(v=>on(planes[i],v)&&on(planes[i+1],v))),
        forward.filter(v=>on(planes[2],v)).sort((a,b)=>a.y-b.y)[0]
      ];
      for(let i=0;i<axle.length;i++){
        assert.ok(nose[i]&&side*(bend[i].x-axle[i].x)<=0&&side*(nose[i].x-bend[i].x)<=0,
          id+' wing flares out at '+i);
      }
      // Follow the middle of each strip past the last transverse section.
      // An extra fold here made the highlight double back at the lamp.
      for(let i=0;i<3;i++){
        const back=new T.Plane().setFromCoplanarPoints(axle[i],axle[i+1],bend[i]);
        assert.ok(back.normal.angleTo(planes[i].normal)<Math.PI/12,id+' sharp turn towards lamp at '+i);
        const mid=row=>row[i].clone().lerp(row[i+1],.5);
        const a=mid(bend),b=mid(nose);
        let normal;
        for(const t of [.05,.35,.65,.9,.98]){
          const target=a.clone().lerp(b,t);
          ray.set(new T.Vector3(target.x,2,target.z),down);
          const [hit]=ray.intersectObject(clip);
          const label=id+' front shoulder '+[side,i,t];
          assert.ok(hit&&Math.abs(hit.point.y-target.y)<.000005,label+' off plane');
          normal??=hit.face.normal;
          assert.ok(normal.angleTo(hit.face.normal)<.001,label+' extra crease');
        }
      }
    }
  }
});

test('NA front wings close above both wheel arches and meet the lamp corners',()=>{
  const ray=new T.Raycaster();
  for(const [id,{shell}] of Object.entries(models)){
    shell.updateMatrixWorld(true);
    const painted=[shell.children[0],shell.getObjectByName('NA painted front clip')];
    for(const side of [-1,1]){
      for(const y of [.65,.67,.685])for(let z=900;z<=1400;z+=5){
        ray.set(new T.Vector3(side,y,z/1000),new T.Vector3(-side,0,0));
        const [hit]=ray.intersectObjects(painted);
        const minWidth=.78-.0005*Math.max(0,z-1300);
        assert.ok(hit&&side*hit.point.x>minWidth,id+' open arch at '+[side,y,z]);
      }
      // Follow the actual edge of the descending wing. Beyond the
      // wheel crown a rectangular grid would shoot past the car.
      for(let z=1140;z<=1520;z+=10){
        let width=.79;
        if(z>=1300){
          ray.set(new T.Vector3(side,.60,z/1000),new T.Vector3(-side,0,0));
          const [edge]=ray.intersectObjects(painted);
          assert.ok(edge&&side*edge.point.x>.81-.00042*(z-1300),id+' edge at '+[side,z]);
          width=side*edge.point.x;
        }
        for(let x=680;x<width*1000;x+=5){
          ray.set(new T.Vector3(side*x/1000,2,z/1000),new T.Vector3(0,-1,0));
          const [hit]=ray.intersectObjects(painted);
          assert.ok(hit&&hit.point.y>.60,id+' open wing at '+[side,x,z]);
        }
      }
    }
  }
});

test('NA and NB arch crowns stay centred on the wheels where the wing crease meets the lip',()=>{
  for(const [id,{shell}] of Object.entries(mx5)){
    const liner=shell.children[CAR_SHAPES[id].bonnetMesh?2:1].geometry.attributes.position;
    const points=Array.from({length:liner.count},(_,i)=>vector(liner,i));
    for(const side of [-1,1])for(const axle of [-1,1]){
      const z=axle*CAR_SPECS[id].wheelbase/2;
      const rim=points.filter(p=>side*p.x>.7&&Math.abs(p.z-z)<.4);
      const peak=Math.max(...rim.map(p=>p.y));
      const ends=rim.filter(p=>p.y===peak).map(p=>p.z);
      const lo=Math.min(...ends),hi=Math.max(...ends);
      if(id.startsWith('na')){
        close(lo,hi,id+' no flat across the crown');
        close(peak,.6356,id+' aperture height');
        // Trace the exposed halves away from the peak. A straight strip
        // across the centre, a kink or a second peak fails this check.
        for(const sign of [-1,1]){
          const arc=[...new Map(rim.filter(p=>(p.z-z)*sign>1e-6&&p.y>.5).map(p=>[p.z,p])).values()]
            .sort((a,b)=>sign*(a.z-b.z));
          assert.ok(arc.length>=3,id+' curved return');
          let x=0,h=peak,slope=0;
          for(const p of arc){
            const next=Math.abs(p.z-z),m=(h-p.y)/(next-x);
            assert.ok(m>slope,id+' convex wheel opening at '+key(p));
            slope=m;x=next;h=p.y;
          }
        }
      }else assert.ok(lo<z&&hi>z,id+' arch crown spans axle '+axle);
      close((lo+hi)/2,z,id+' arch crown centre '+[side,axle]);
    }
  }
});

test('NA and NB wings, wheel liners, floor and NA lamp wells share oppositely wound edges',()=>{
  for(const [id,{shell}] of Object.entries(mx5)){
    const {bonnetMesh,cockpit,frontSill,body,roadsterFlank}=CAR_SHAPES[id];
    const belt=Math.max(...body.slice(1,-1).map(([,,height,,drop])=>height-drop));
    const vertices=shell.children.slice(0,bonnetMesh?3:2).flatMap(mesh=>{
      const p=mesh.geometry.attributes.position;
      return Array.from({length:p.count},(_,i)=>vector(p,i));
    });
    const inserts=shell.getObjectByName('Roadster inserts').geometry.attributes.position;
    const start=roadsterFlank.pull[0];
    // Actual intake and wells, plus the inset cups. Mirror faces lie above this strip.
    for(let i=0;i<inserts.count;i+=3){
      const tri=[0,1,2].map(j=>vector(inserts,i+j));
      if(tri.every(v=>v.z>cockpit[1]||v.z>start&&v.z<-.2))vertices.push(...tri);
    }
    const chrome=shell.getObjectByName('NA chrome handles')?.geometry.attributes.position;
    if(chrome)for(let i=0;i<chrome.count;i++)vertices.push(vector(chrome,i));
    if(!bonnetMesh){
      const lens=shell.children.find(o=>o.material===shell.userData.headlamps.head);
      const p=lens.geometry.attributes.position;
      for(let i=0;i<p.count;i++)vertices.push(vector(p,i));
    }
    const edges=new Map();
    const pointKey=p=>p.toArray().map(n=>Math.round(n*1e5)).join(',');
    for(let i=0;i<vertices.length;i+=3)for(let j=0;j<3;j++){
      const a=vertices[i+j],b=vertices[i+(j+1)%3];
      const front=Math.min(a.z,b.z)>cockpit[1]+1e-6&&Math.max(a.y,b.y)>frontSill+1e-6;
      const door=Math.min(a.z,b.z)>=start-1e-6&&Math.max(a.z,b.z)<-.2&&
        Math.max(a.y,b.y)<.76&&Math.min(Math.abs(a.x),Math.abs(b.x))>.75;
      const flank=Math.min(a.z,b.z)>=body[1][0]-1e-6&&Math.max(a.z,b.z)<=body.at(-2)[0]+1e-6&&
        Math.max(a.y,b.y)<=belt+1e-6;
      if(!front&&!flank&&!door)continue;
      const u=pointKey(a),v=pointKey(b),k=[u,v].sort().join('/');
      assert.notEqual(u,v,id+' collapsed edge '+u);
      if(!edges.has(k))edges.set(k,[]);
      edges.get(k).push(u<v?1:-1);
    }
    for(const [edge,uses] of edges)assert.deepEqual(uses.sort(),[-1,1],id+' panel seam '+edge);
  }
});

test('NA pop-up headlight covers have a continuous dark panel reveal',()=>{
  for(const [id,{shell}] of Object.entries(models)){
    const seam=shell.getObjectByName('NA popup lid reveal');
    assert.ok(seam,id+' panel gap');
    assert.equal(seam.geometry.attributes.position.count/3,16,id+' eight reveal quads');
    assert.ok(seam.material.color.getHex()<0x202830,id+' dark edge');
    // Four outer and four inner corners per lid. Strips meet at the
    // same two mitres on each joint and stay 5 mm apart in the lid plane.
    const p=seam.geometry.attributes.position;
    const vertices=Array.from({length:p.count},(_,i)=>vector(p,i));
    const sides=edges(vertices);
    assert.equal(new Set(vertices.map(key)).size,16,id+' joined reveals');
    assert.equal([...sides.values()].filter(s=>s.length===1).length,16,id+' four continuous loops');
    for(let i=0;i<vertices.length;i+=6){
      const [a,b,c]=vertices.slice(i,i+3);
      const width=b.clone().sub(a).normalize().cross(c.clone().sub(a)).length();
      close(width,.005,id+' uniform lid reveal');
    }
    // With the lids down, the painted opening must exactly meet the four
    // transformed corners of each cover. A gap here lets the white lens show.
    const nose=CAR_SHAPES[id].bonnetMesh;
    const clip=shell.getObjectByName('NA painted front clip');
    shell.updateMatrixWorld(true);
    const rim=clip.geometry.attributes.position;
    const opening=Array.from({length:rim.count},(_,i)=>vector(rim,i).applyMatrix4(clip.matrixWorld));
    for(const i of new Set(nose.cover)){
      const edge=new T.Vector3().fromArray(nose.xyz,3*i).multiplyScalar(.001).applyMatrix4(seam.matrixWorld);
      assert.ok(opening.some(point=>point.distanceTo(edge)<.000002),id+' open lid corner '+key(edge));
    }
    const closed=new T.Box3().setFromObject(seam,true);
    shell.popups.setTravel(1);
    shell.updateMatrixWorld(true);
    const raised=new T.Box3().setFromObject(seam,true);
    assert.ok(raised.max.y>closed.max.y+.12,id+' reveal follows the popup hinge');
    const lid=shell.children.find(object=>object.userData.popup&&object.material===models[id].paint);
    const cover=new T.Box3().setFromObject(lid,true);
    assert.ok(raised.max.z>=cover.max.z,id+' reveal traces the cover front edge, not the housing');
    shell.popups.setTravel(0);
  }
});

test('NA position lamps stay fixed to the bumper while pop-up headlights move',()=>{
  for(const [id,{shell}] of Object.entries(models)){
    const markers=[];
    shell.traverse(object=>{
      if(object.isMesh&&object.material?.color?.getHex()===0xd4dadd)markers.push(object);
    });
    assert.equal(markers.length,1,id+' fixed position lamp pair');
    const positions=()=>{
      shell.updateMatrixWorld(true);
      return markers.flatMap(object=>{
        const p=object.geometry.attributes.position;
        return Array.from({length:p.count},(_,i)=>vector(p,i).applyMatrix4(object.matrixWorld).toArray());
      });
    };
    const closed=positions();
    shell.popups.setTravel(1);
    const raised=positions();
    assert.deepEqual(raised,closed,id+' position lamps remain attached to the body');
    shell.popups.setTravel(0);
  }
});

test('NA painted panels and position-lamp lenses use flat facet normals',()=>{
  const ray=new T.Raycaster();
  for(const [id,{shell,paint}] of Object.entries(models)){
    const markers=[];
    shell.traverse(object=>{
      if(object.isMesh&&object.material?.color?.getHex()===0xd4dadd)markers.push(object);
    });
    const lamp=markers[0],position=lamp.geometry.attributes.position;
    const parts=[shell.children[0],shell.getObjectByName('NA painted front clip'),shell.getObjectByName('Roadster door mirrors'),
      shell.children.find(object=>object.userData.popup&&object.material===paint),lamp];
    for(const part of parts){
      assert.ok(part,id+' flat panel mesh');
      assert.equal(part.geometry.index,null,id+' independent facet vertices');
      const normals=part.geometry.attributes.normal;
      for(let i=0;i<normals.count;i+=3){
        close(vector(normals,i).distanceTo(vector(normals,i+1)),0,id+' first facet edge');
        close(vector(normals,i).distanceTo(vector(normals,i+2)),0,id+' second facet edge');
      }
    }
    shell.updateMatrixWorld(true);
    for(let i=0;i<position.count;i++){
      const point=vector(position,i).applyMatrix4(lamp.matrixWorld);
      ray.set(point.clone().add(new T.Vector3(0,0,.02)),new T.Vector3(0,0,-1));
      const [body]=ray.intersectObject(shell.getObjectByName('NA painted front clip'));
      assert.ok(body,id+' lens remains over the bumper fascia');
      const offset=point.z-body.point.z;
      assert.ok(offset>.001&&offset<.003,id+' flat lens follows its fascia plane '+offset);
    }
    for(const side of [-1,1]){
      const points=Array.from({length:position.count},(_,i)=>vector(position,i).applyMatrix4(lamp.matrixWorld))
        .filter(point=>Math.sign(point.x)===side);
      const xs=points.map(point=>Math.abs(point.x)),ys=points.map(point=>point.y);
      close((Math.min(...ys)+Math.max(...ys))/2,.544,id+' marker centre height');
      close(Math.max(...ys)-Math.min(...ys),.064,id+' marker height');
      close(Math.max(...xs)-Math.min(...xs),.280,id+' marker width');
      const [x,y,z]=CAR_SHAPES[id].frontIndicator;
      ray.set(new T.Vector3(side*x,y,3),new T.Vector3(0,0,-1));
      const [hit]=ray.intersectObject(lamp);
      assert.ok(hit&&Math.abs(hit.point.z-z)<.003,id+' signal on marker');
    }
  }
});

test('NA boot lid keeps the same cross slope through the rear clip joint',()=>{
  const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
  for(const [id,{shell}] of Object.entries(models)){
    const joint=CAR_SHAPES[id].body[1][0],body=shell.children[0];
    shell.updateMatrixWorld(true);
    for(const sign of [-1,1]){
      let previous;
      for(const z of [-1.29,-1.47,joint+.002,joint-.002,-1.61,-1.65]){
        const cut=x=>{
          ray.set(new T.Vector3(sign*x,2,z),down);
          const [hit]=ray.intersectObject(body);
          assert.ok(hit,id+' lid at '+[x,z]);
          return hit;
        };
        const left=cut(.42),right=cut(.50);
        const slope=(left.point.y-right.point.y)/.08;
        assert.ok(slope>.12&&slope<.15,id+' lid cross slope at '+z);
        if(previous)assert.ok(previous.angleTo(left.face.normal)<.001,id+' lid break at '+z);
        previous=right.face.normal;
        assert.ok(cut(.12).point.y>left.point.y,id+' centre higher than wing');
      }
    }
  }
});

test('NA and NB carry all three shoulder strips around the rear corners in convex planar quads',()=>{
  for(const [id,{shell}] of Object.entries(mx5)){
    const {body,roadsterFlank:{deckEnd}}=CAR_SHAPES[id],belt=body[1][2]-body[1][4];
    const [,wide,high,inset]=body[1];
    const slope=deckEnd?(deckEnd[1]-high)/(wide-inset-deckEnd[0]):0;
    const {position,normal}=shell.children[0].geometry.attributes;
    const z=body[1][0],eps=1e-6;
    for(const side of [-1,1]){
      const planes=[],vertices=new Map();
      for(let i=0;i<position.count;i+=3){
        const n=vector(normal,i);
        // Exclude the deck on its measured transverse grade and the
        // nearly upright lamp seats. Count all three shoulder bevels.
        if(side*n.x<.001||n.y<=.18||Math.abs(side*n.x/n.y-slope)<1e-4)continue;
        const tri=[0,1,2].map(j=>vector(position,i+j));
        if(tri.some(v=>v.z>z+eps||v.y<belt-eps||side*v.x<.215))continue;
        for(const p of tri)vertices.set(key(p),p);
        planes.push(new T.Plane().setFromNormalAndCoplanarPoint(n,tri[0]));
        if(tri.every(v=>v.z<z-eps))for(const p of tri)for(const q of tri){
          if(p!==q)assert.ok(p.distanceTo(q)>.02,id+' pinched return at '+key(p));
        }
      }
      // One straight section and four turns. A fan ending at a single
      // point loses a corner, a twisted quad loses its fourth planar point.
      assert.equal(planes.length,3*5*2,id+' corner triangles');
      assert.equal(vertices.size,4*6,id+' corner grid');
      for(const plane of planes){
        const distances=[...vertices.values()].map(v=>plane.distanceToPoint(v));
        assert.ok(Math.max(...distances)<eps,id+' inward fold above tail lamp');
        assert.equal(distances.filter(d=>Math.abs(d)<eps).length,4,id+' split highlight');
      }
    }
  }
});

test('NA and NB deck edges roll into the lamp panel and ease onto the bumper',()=>{
  const ray=new T.Raycaster(),forward=new T.Vector3(0,0,1);
  for(const [id,{shell}] of Object.entries(mx5)){
    shell.updateMatrixWorld(true);
    const {z,rows}=CAR_SHAPES[id].rearProfile,body=shell.children[0];
    const depth=(y,x=.1)=>{
      ray.set(new T.Vector3(x,y,-3),forward);
      return ray.intersectObject(body)[0].point.z-z;
    };
    // Probe the narrow painted strip beside the plate recess. The lid
    // runs through three progressively steeper folds before the lamp seat.
    const x=id.startsWith('na')?.23:.313;
    const slopes=rows.slice(1,5).map(([h,d],i)=>{
      const [y,setback]=rows[i];
      assert.ok(Math.abs(depth((h+y)/2,x)-(d+setback)/2)<5e-6,id+' rear station '+i);
      return (y-h)/(setback-d);
    });
    for(let i=1;i<slopes.length;i++)assert.ok(slopes[i]>slopes[i-1],id+' boot edge');
    const base=rows[4][0];
    assert.ok(depth(base+.001)>.065&&depth(base+.001)<.08,id+' bumper projection');
    assert.ok(depth(base-.001)<.033&&depth(base-.001)>.014,id+' bumper shelf');
    assert.ok(depth(base-.03)<.015&&depth(base-.03)>=0,id+' bumper radius');
    const p=body.geometry.attributes.position,vertices=Array.from({length:p.count},(_,i)=>vector(p,i));
    if(id.startsWith('nb')){
      // NB top.png, scaled by the full span from column 15 to column 653.
      for(const [x,u] of [[.65,630],[.70,620],[.75,604],[.80,575]]){
        const [,end]=section(vertices,v=>[Math.abs(v.x),326.75-v.z*638/3.96],x);
        assert.ok(Math.abs(end-u)<10,id+' rear plan at '+x+' / '+end);
      }
    }
  }
});

test('NA and NB have a 330 × 165 mm plate inside different rear recesses and a separate stop lamp',()=>{
  const ray=new T.Raycaster(),forward=new T.Vector3(0,0,1);
  for(const [id,{shell}] of Object.entries(mx5)){
    shell.updateMatrixWorld(true);
    const na=id.startsWith('na'),centre=na?.635:.663;
    const paint=shell.children[0],inserts=shell.getObjectByName('Roadster inserts');
    const tail=shell.children.find(o=>o.material?.emissive?.getHex()===0xe32032);
    const hit=(x,y)=>{
      ray.set(new T.Vector3(x,y,-3),forward);
      return ray.intersectObjects([paint,inserts,tail])[0];
    };
    const plate=hit(0,centre).point.z;
    for(const sign of [-1,1]){
      assert.ok(hit(sign*.164,centre).object===inserts&&hit(sign*.166,centre).object===paint,id+' plate width');
      assert.ok(hit(0,centre+sign*.0815).object===inserts&&hit(0,centre+sign*.0835).object===paint,id+' plate height');
      const side=hit(sign*.23,centre);
      assert.ok(side.object===paint,id+' painted return');
      if(!na)close(side.point.z,plate,id+' wider NB recess');
      const depth=plate-hit(sign*(na?.23:.313),centre).point.z;
      assert.ok(Math.abs(depth-(na?.051:.071))<.001,id+' plate setback');
    }
    const stop=na?.775:.818;
    assert.ok(hit(0,stop).object===tail&&hit(.09,stop).object===paint,id+' third brake lamp');
  }
});

test('NA and NB have one recessed ten-sided tailpipe in the right bumper cutout',()=>{
  const ray=new T.Raycaster(),forward=new T.Vector3(0,0,1);
  for(const [id,{shell}] of Object.entries(mx5)){
    const metal=shell.getObjectByName('Exhaust tip'),lining=shell.getObjectByName('Tailpipe recess');
    const p=metal.geometry.attributes.position,na=id.startsWith('na');
    assert.equal(p.count/3,44,id+' sleeve, lip and lower half of the root');
    assert.equal(lining.geometry.attributes.position.count/3,28,id+' reveal and bore');
    const vertices=Array.from({length:p.count},(_,i)=>vector(p,i));
    const tip=Math.min(...vertices.map(v=>v.z));
    const rim=[...new Map(vertices.filter(v=>v.z===tip).map(v=>[key(v),v])).values()];
    assert.equal(rim.length,10,id+' mouth');
    const centre=new T.Box3().setFromPoints(rim).getCenter(new T.Vector3());
    // Rear drawing registration, viewed from behind with +X to the left.
    const [u,v,scale]=na?[139,183,236/1.675]:[161,219,271/1.68];
    assert.ok(Math.abs(u-centre.x*scale-(na?210:244))<1,id+' lateral centre');
    assert.ok(Math.abs(v-centre.y*scale-(na?146:178))<1,id+' height');
    for(const pt of rim)close(pt.distanceTo(centre),na?.032:.040,id+' radius');
    // Match the setback relative to the bumper end, independent of overhang.
    // The NB side view has the bumper at 643, tip at 625 and tube root near 600.
    const setback=tip-CAR_SHAPES[id].rearProfile.z;
    if(na){
      assert.ok(setback>.085&&setback<.105,id+' tip below the bumper turn');
    }else{
      const base=Math.max(...vertices.map(v=>v.z)),sideScale=366/2.27;
      const root=new T.Box3().setFromPoints(vertices.filter(v=>v.z===base)).getCenter(new T.Vector3());
      assert.ok(Math.abs(setback*sideScale-18)<1,id+' tip in side view');
      assert.ok(Math.abs((base-tip)*sideScale-25)<1.5,id+' tube length');
      assert.ok(Math.abs(root.y-centre.y)<.004,id+' level sleeve');
    }
    shell.updateMatrixWorld(true);
    const at=(x,y)=>{
      ray.set(new T.Vector3(x,y,-3),forward);
      return ray.intersectObjects([shell.children[0],metal,lining])[0];
    };
    const {x,y}=centre,bore=at(x,y);
    const above=Math.max(...vertices.map(v=>v.y))+.006;
    assert.ok(bore.object===lining,id+' dark bore');
    close(bore.point.z-tip,.003,id+' recessed 3 mm');
    assert.ok(at(x+(na?.029:.037),y).object===metal,id+' metal lip');
    assert.ok(at(x,above).object===lining,id+' room above pipe');
    assert.ok(at(-x,above).object===shell.children[0],id+' intact opposite corner');
  }
});

test('NA and NB rear paint, lenses, reveal and tailpipe have one reverse edge per seam',()=>{
  for(const [id,{shell}] of Object.entries(mx5)){
    const stop=CAR_SHAPES[id].body[1][0]-1e-6,edges=new Map();
    const floor=shell.children[CAR_SHAPES[id].bonnetMesh?2:1];
    const meshes=[shell.children[0],floor,shell.getObjectByName('Roadster inserts'),shell.getObjectByName('Exhaust tip'),shell.getObjectByName('Tailpipe recess'),
      shell.children.find(o=>o.material?.emissive?.getHex()===0xe32032)];
    for(const mesh of meshes){
      const p=mesh.geometry.attributes.position;
      for(let i=0;i<p.count;i+=3)for(let j=0;j<3;j++){
        const a=vector(p,i+j),b=vector(p,i+(j+1)%3);
        if(Math.min(a.z,b.z)>=stop)continue;
        const u=key(a),v=key(b),edge=[u,v].sort().join('/');
        assert.notEqual(u,v,id+' collapsed edge');
        if(!edges.has(edge))edges.set(edge,[]);
        edges.get(edge).push(u<v?1:-1);
      }
    }
    for(const [edge,uses] of edges)assert.deepEqual(uses.sort(),[-1,1],id+' rear seam '+edge);
  }
});

test('NA rear bumper retains its painted roll without a dark trim strip',()=>{
  const ray=new T.Raycaster();
  for(const [id,{shell}] of Object.entries(models)){
    const shape=CAR_SHAPES[id],rows=shape.rearProfile.rows;
    const upper=rows.find(([y])=>Math.abs(y-.478)<1e-6);
    const roll=rows.find(([y])=>Math.abs(y-.405)<1e-6);
    const lower=rows.find(([y])=>Math.abs(y-.338)<1e-6);
    assert.ok(upper&&roll&&lower,id+' bumper section stations');
    assert.ok(roll[1]>=upper[1]&&roll[1]<.01,id+' lower fascia stays full length');
    assert.ok(lower[1]>roll[1],id+' bumper rolls back under the upper seam');
    shell.updateMatrixWorld(true);
    for(let mm=-750;mm<=750;mm+=25){
      ray.set(new T.Vector3(mm/1000,.444,-3),new T.Vector3(0,0,1));
      assert.equal(ray.intersectObject(shell)[0]?.object,shell.children[0],id+' trim at '+mm);
    }
  }
});

test('NA rear bumper lower edge returns to the side-drawing corner',()=>{
  const shape=CAR_SHAPES.na8,profile=shape.rearProfile,scale=321/2.265;
  const pixelX=z=>281.5-z*scale,pixelY=y=>172-y*scale;
  const at=height=>profile.rows.find(([y])=>Math.abs(y-height)<1e-6);
  const lower=at(.265),corner=at(.338),back=at(.478);
  assert.ok(lower&&corner&&back,'measured rear fascia stations');
  assert.ok(Math.abs(pixelX(profile.z+lower[1])-550)<1.5,'lower bumper returns to the drawn corner');
  assert.ok(Math.abs(pixelY(lower[0])-134.5)<1,'lower bumper height');
  assert.ok(Math.abs(pixelX(profile.z+corner[1])-559)<1.5,'rounded corner begins at the drawn contour');
  assert.ok(Math.abs(pixelY(back[0])-104)<1,'rear bumper vertical face height');
  assert.ok(Math.abs(shape.rearSill-.248)<1e-6,'rear side closes at the bumper bottom instead of door-sill height');
});

test('NA rear wheel arch and bumper join at the raised rear sill',()=>{
  for(const id of ['na6','na8']){
    const {shell}=models[id],body=shell.children.find(object=>object.geometry?.attributes?.position);
    const p=body.geometry.attributes.position,has=(y,z)=>Array.from({length:p.count},(_,i)=>i).some(i=>
      Math.abs(p.getY(i)-y)<1e-6&&Math.abs(p.getZ(i)-z)<1e-6&&Math.abs(p.getX(i))>.69);
    const z=-1.544;
    assert.ok(has(.248,z),id+' rear bumper meets the outer side at blueprint height');
    assert.ok(!has(.154,z),id+' no door-sill-height drop remains at the rear corner');
  }
});

test('NA, NB and NC glass shares smooth normals across triangles and is visible from both sides',()=>{
  const ncModels=Object.fromEntries(['nc1','nc2','nc'].map(id=>[id,makeCar(id,true).models[id]]));
  for(const [id,{shell}] of Object.entries({...mx5,...ncModels})){
    shell.updateMatrixWorld(true);
    const glass=shell.getObjectByName('Roadster curved windscreen');
    const {position:p,normal:n}=glass.geometry.attributes,seen=new Map();
    for(let i=0;i<p.count;i++){
      const v=vector(p,i),normal=vector(n,i),k=key(v);
      close(normal.length(),1,id+' unit normal');
      assert.ok(normal.z>0,id+' front-facing glass');
      if(seen.has(k))assert.ok(seen.get(k).distanceTo(normal)<1e-6,id+' normal seam');
      seen.set(k,normal);
    }
    for(let i=0;i<p.count;i+=3){
      for(let j=0;j<3;j++)assert.ok(vector(n,i+j).angleTo(vector(n,i+(j+1)%3))<.26,id+' sharp glass fold');
    }
    const ray=new T.Raycaster();
    for(const side of [-1,1]){
      ray.set(new T.Vector3(0,1.02,side*3),new T.Vector3(0,0,-side));
      assert.ok(ray.intersectObject(glass).length,id+' glass side '+side);
    }
  }
});

test('NA front bumper crease runs level beneath the markers and around both corners',()=>{
  const ray=new T.Raycaster();
  for(const [id,{shell}] of Object.entries(models)){
    shell.updateMatrixWorld(true);
    const body=shell.children[0],clip=shell.getObjectByName('NA painted front clip');
    for(const mesh of [body,clip]){
      const p=mesh.geometry.attributes.position;
      const vertices=Array.from({length:p.count},(_,i)=>vector(p,i));
      for(const side of [-1,1])for(const [x,z] of CAR_SHAPES[id].noseEdge.slice(1)){
        const point=new T.Vector3(side*x,.467,z);
        assert.ok(vertices.some(v=>v.distanceTo(point)<2e-6),id+' bumper seam at '+side*x);
      }
    }
    // Stay inside each facet while crossing the diagonal between its triangles.
    const strips=[
      [clip,.47,.56,[.314,.493,.597,.651,.74]],
      [body,.41,.465,[.36,.47,.585,.655,.72]],
      [body,.30,.40,[.393,.433,.55,.63,.683]],
      [body,.242,.29,[.36,.414,.51,.596,.658]]
    ];
    for(const [mesh,low,high,samples] of strips){
      for(const side of [-1,1])for(const x of samples){
        let normal;
        for(let y=low;y<=high;y+=.005){
          ray.set(new T.Vector3(side*x,y,3),new T.Vector3(0,0,-1));
          const [hit]=ray.intersectObject(mesh);
          assert.ok(hit,id+' open bumper '+[side*x,y]);
          if(normal)assert.ok(normal.angleTo(hit.face.normal)<.001,id+' diagonal crease '+[side*x,y]);
          normal=hit.face.normal;
        }
      }
    }
  }
});

test('NA and NB have an open bumper with a recessed grille and continuous returns',()=>{
  const ray=new T.Raycaster();
  for(const [id,{shell}] of Object.entries(mx5)){
    shell.updateMatrixWorld(true);
    const grille=shell.getObjectByName('Roadster inserts');
    const na=id.startsWith('na'),back=na?1.65:1.73;
    for(const y of [.28,.31,.34,.352])for(let i=-17;i<=17;i++){
      const x=i*.02;
      if(Math.abs(x)>.29&&(y<.29||y>.35))continue;
      ray.set(new T.Vector3(x,y,3),new T.Vector3(0,0,-1));
      const [hit]=ray.intersectObject(shell,true);
      assert.equal(hit?.object,grille,id+' intake at '+[x,y]);
      assert.ok(hit.point.z>=back-1e-6&&hit.point.z<1.92,id+' grille depth');
      if(Math.abs(x)<.17)close(hit.point.z,back,id+' recessed grille');
    }
  }
});
