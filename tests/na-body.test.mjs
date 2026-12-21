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

test('NA body side stations follow the axle-centred elevation',()=>{
  const shape=CAR_SHAPES.na8,scale=321/2.265,midX=281.5,groundY=172;
  const pixelX=z=>midX-z*scale,pixelY=y=>groundY-y*scale;
  const front=shape.body.find(([z])=>Math.abs(z-1.1325)<1e-6);
  const rear=shape.body.find(([z])=>Math.abs(z+1.1325)<1e-6);
  const door=shape.body.find(([z])=>Math.abs(z+.13)<1e-6);
  assert.ok(front&&rear&&door,'wheel-arch and door stations');
  assert.ok(Math.abs(pixelX(front[0])-121)<.5,'front axle position');
  assert.ok(Math.abs(pixelX(rear[0])-442)<.5,'rear axle position');
  // Measured from side.png, keeping the wheelbase fixed at the reference scale.
  assert.ok(Math.abs(pixelY(front[2])-60)<1.5,'front arch crown height');
  assert.ok(Math.abs(pixelY(rear[2])-51)<1.5,'rear arch crown height');
  assert.ok(Math.abs(pixelY(door[2])-64)<1.2,'door shoulder follows its shallow dip');
  assert.ok(Math.abs(pixelY(shape.frontSill)-141)<1,'front bumper lower edge height');
  assert.ok(Math.abs(pixelY(shape.sill)-152)<2,'rocker lower edge');
});

test('NA front bumper follows the nose draw-in and lower return',()=>{
  const shape=CAR_SHAPES.na8,scale=321/2.265,tip=shape.body.at(-1)[0];
  const pixelX=z=>281.5-z*scale,pixelY=y=>172-y*scale;
  const expected=[[.395,.022,9,116],[.282,.18,30,132],[.22,.16,27,141]];
  for(const [height,setback,x,y] of expected){
    assert.ok(Math.abs(pixelX(tip-setback)-x)<1.5,'front outline x at height '+height);
    assert.ok(Math.abs(pixelY(height)-y)<1,'front outline y at height '+height);
  }
  const p=models.na8.shell.children[0].geometry.attributes.position;
  for(const [height,setback] of shape.noseSideProfile){
    assert.ok(Array.from({length:p.count},(_,i)=>i).some(i=>
      Math.abs(p.getX(i))<1e-6&&Math.abs(p.getY(i)-height)<1e-6&&
      Math.abs(p.getZ(i)-(tip-setback))<1e-6),'front mesh row '+height);
  }
});

test('NA front and rear plan outlines follow the drawing through the corner stations',()=>{
  const scale=556/3.955,expected=[[.6,28,553],[.65,31,548],[.7,43,536],[.75,55,516],[.8,73,491],[.837,101,451]];
  for(const [id,{shell}] of Object.entries(models)){
    shell.updateMatrixWorld(true);
    const vertices=[];
    for(const mesh of [shell.children[0],shell.getObjectByName('NA painted front clip')]){
      const position=mesh.geometry.attributes.position;
      for(let i=0;i<position.count;i++)vertices.push(vector(position,i).applyMatrix4(mesh.matrixWorld));
    }
    for(const [x,front,rear] of expected){
      const [a,b]=section(vertices,({x,z})=>[x*scale,284.35-z*scale],x*scale);
      assert.ok(Math.abs(a-front)<3.5,id+' front plan at '+x+': '+a+' / '+front);
      assert.ok(Math.abs(b-rear)<12,id+' rear plan at '+x+': '+b+' / '+rear);
    }
  }
});

const mx5={...models,...nbModels};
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
    // side.png uses the two axle centres and ground line. top.png uses the
    // nose datum and length. No rescaling of height or per-part offsets.
    const side=({y,z})=>nb?[321-z*366/2.27,213-y*366/2.27]:[281.5-z*321/2.265,172-y*321/2.265];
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
      [[198,54],[222,39.5],[242,28,58.4],[250,23.6,49.6],[266,15.5,36],[278,9.4,28],[286,15.7,23.4]]);
    check(glass,side,nb?[[258,48.6,73.9],[282,34.4,52.9],[302,22.6,36.8]]:[[226,37,56],[242,28,42],[258,19,32]]);
    check(glass,top,nb?
      [[161,231,318],[121,235,319],[101,240.5,321],[81,248.4,323.6]]:
      [[133,193,267],[93,196,270],[77,200,272],[60,209,276]]);
    check(all,top,nb?[[161,224.4,334.4],[121,228.5,336.5],[101,234,340.4]]:[[133,187,282],[93,191,285],[77,194,288]]);
    check(all,front,nb?[[31,66.7,244.6],[55,54.7,257],[73,47.3,264.4]]:[[19,48.5,214.5],[37,40,222.6],[49,35.4,226.5]]);
    check(glass,front,nb?[[31,73.5,238],[55,61,250.9],[73,53.4,258]]:[[19,54,208.3],[37,44.3,218.6],[49,40,223.6]]);
    // Front and rear use body width without mirrors. The rear deck hides
    // the base in rear.png, so only the peak is measured there.
    const high=Math.max(...frame.map(v=>v.y));
    const px=high*(nb?271/1.68:236/1.675);
    assert.ok(Math.abs(px-(nb?200:164))<2,id+' front header');
    assert.ok(Math.abs(px-(nb?200:166))<3,id+' rear header');
    close(high,CAR_SHAPES[id].windscreen[3],id+' actual windscreen height');
    const channelX=v=>side(v).reverse();
    check(channel,channelX,nb?[[32,331,334],[55,325,328]]:[[26,285,289],[46,278,281]],3);
  }
});

test('MX-5 frames close around the pane, with mirrored posts and attached quarter lights',()=>{
  const samples={};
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
  assert.notDeepEqual(samples.na8.glass,samples.nb1.glass);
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

test('NA pop-up headlight covers have a continuous dark panel reveal',()=>{
  for(const [id,{shell}] of Object.entries(models)){
    const seam=shell.getObjectByName('NA popup lid reveal');
    assert.ok(seam,id+' panel gap');
    assert.equal(seam.geometry.attributes.position.count/3,16,id+' eight reveal quads');
    assert.ok(seam.material.color.getHex()<0x202830,id+' dark edge');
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
    const parts=[shell.children[0],shell.getObjectByName('NA painted front clip'),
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
    const step=Math.max(1,Math.floor(position.count/7));
    for(let i=0;i<position.count;i+=step){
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
      close((Math.min(...ys)+Math.max(...ys))/2,.535,id+' marker centre height');
      const width=Math.max(...xs)-Math.min(...xs);
      assert.ok(Math.abs(width-.305)<.01,id+' marker width '+width);
    }
  }
});

test('NA rear fascia has a defined bumper roll and a wraparound upper seam',()=>{
  for(const [id,{shell}] of Object.entries(models)){
    const shape=CAR_SHAPES[id],rows=shape.rearProfile.rows;
    const upper=rows.find(([y])=>Math.abs(y-.464)<1e-6);
    const roll=rows.find(([y])=>Math.abs(y-.395)<1e-6);
    const lower=rows.find(([y])=>Math.abs(y-.319)<1e-6);
    assert.ok(upper&&roll&&lower,id+' bumper section stations');
    assert.ok(roll[1]>=upper[1]&&roll[1]<.01,id+' lower fascia stays full length');
    assert.ok(lower[1]>roll[1],id+' bumper rolls back under the upper seam');
    const seam=[];
    shell.traverse(object=>{
      const p=object.geometry?.attributes?.position;
      if(!p)return;
      for(let i=0;i<p.count;i++)if(Math.abs(p.getY(i)-.446)<1e-6)seam.push([p.getX(i),p.getZ(i)]);
    });
    assert.ok(seam.some(([x])=>Math.abs(x)<1e-6),id+' seam crosses rear centre');
    assert.ok(seam.some(([x])=>x>.55),id+' seam reaches rear corners');
  }
});

test('NA8 rear bumper lower edge returns to the side-drawing corner',()=>{
  const shape=CAR_SHAPES.na8,profile=shape.rearProfile,scale=321/2.265;
  const pixelX=z=>281.5-z*scale,pixelY=y=>172-y*scale;
  const at=height=>profile.rows.find(([y])=>Math.abs(y-height)<1e-6);
  const lower=at(.247),corner=at(.319),back=at(.438);
  assert.ok(lower&&corner&&back,'measured rear fascia stations');
  assert.ok(Math.abs(pixelX(profile.z+lower[1])-550)<1.5,'lower bumper returns to the drawn corner');
  assert.ok(Math.abs(pixelY(lower[0])-137)<1,'lower bumper height');
  assert.ok(Math.abs(pixelX(profile.z+corner[1])-559)<1.5,'rounded corner begins at the drawn contour');
  assert.ok(Math.abs(pixelY(back[0])-110)<1,'rear bumper vertical face height');
  assert.ok(Math.abs(shape.rearSill-.247)<1e-6,'rear side closes at the bumper bottom instead of door-sill height');
});

test('NA rear wheel arch and bumper join at the raised rear sill',()=>{
  for(const id of ['na6','na8']){
    const {shell}=models[id],body=shell.children.find(object=>object.geometry?.attributes?.position);
    const p=body.geometry.attributes.position,has=(y,z)=>Array.from({length:p.count},(_,i)=>i).some(i=>
      Math.abs(p.getY(i)-y)<1e-6&&Math.abs(p.getZ(i)-z)<1e-6&&Math.abs(p.getX(i))>.7);
    assert.ok(has(.247,-1.544),id+' rear bumper meets the outer side at blueprint height');
    assert.ok(!has(.138,-1.544),id+' no door-sill-height drop remains at the rear corner');
  }
});

test('NA and NB glass shares smooth normals across triangles and is visible from both sides',()=>{
  for(const [id,{shell}] of Object.entries(mx5)){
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

test('NA nose and Blender front clip share the entire bumper crease',()=>{
  for(const id of Object.keys(models)){
    const shape=CAR_SHAPES[id],{xyz,paint}=shape.bonnetMesh;
    const source=[...new Set(paint)].map(i=>new T.Vector3(...xyz.slice(i*3,i*3+3)).multiplyScalar(.001));
    const hood=z=>{
      const [za,,ya]=shape.body.at(-2),[zb,,yb]=shape.body.at(-1);
      return lerp(ya,yb,(z-za)/(zb-za));
    };
    for(const [x,z] of shape.noseEdge.slice(1)){
      const y=hood(z)-shape.noseSlope[0];
      const point=new T.Vector3(x-(hood(z-shape.noseSlope[1])-y)*shape.sideTaper,y,z);
      assert.ok(source.some(p=>p.distanceTo(point)<2e-6),id+' bumper seam at '+x);
    }
  }
});

test('NA lower intake stays continuous and follows each painted bumper triangle',()=>{
  const ray=new T.Raycaster();
  for(const [id,{shell,paint}] of Object.entries(models)){
    shell.popups.setTravel(1);
    shell.updateMatrixWorld(true);
    const painted=[shell.children[0],shell.getObjectByName('NA painted front clip')].filter(Boolean);
    for(const y of [.27,.29,.31,.34,.355])for(let i=-17;i<=17;i++){
      const x=i*.02;
      if(Math.abs(x)>.30&&(y<.29||y>.35))continue;
      ray.set(new T.Vector3(x,y,3),new T.Vector3(0,0,-1));
      const [surface]=ray.intersectObject(shell,true);
      const [body]=ray.intersectObjects(painted);
      assert.ok(surface&&body,id+' front surface '+[x,y]);
      assert.notEqual(surface.object.material,paint,id+' intake occluded at '+[x,y]);
      close(surface.point.z-body.point.z,.005,id+' intake follows bumper');
    }
  }
});
