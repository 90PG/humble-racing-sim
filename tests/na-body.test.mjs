import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {GameContext,CAR_SHAPES,CAR_ORDER,clamp,lerp} from '../src/js/application/runtime.mjs';

const read=name=>readFileSync(new URL('../src/'+name+'.js',import.meta.url),'utf8');
const T=new Function('window',read('vendor/three')+';return window.THREE')({});
const game=new GameContext();
game.scene=new T.Scene();
const {CAR_SPECS,factoryWheel,resetPowertrain}=game.simulation;
const {makeCar}=vm.runInNewContext(read('js/presentation/three-renderer/300-car-body').split('function contactShadow(')[0]+
  read('js/presentation/three-renderer/311-mountain-bike')+read('js/presentation/three-renderer/320-car-object')+
  '\n({makeCar})',{
    T,game,settings:game.settings,clamp,lerp,CAR_ORDER,CAR_SHAPES,CAR_SPECS,factoryWheel,resetPowertrain,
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
  const expected=[[.395,.022,9,116],[.317,.022,9,127],[.282,.18,30,132],[.22,.16,27,141]];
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

test('NA windscreen follows the top-view arcs with shared glass and frame boundaries',()=>{
  for(const [id,{shell}] of Object.entries(models)){
    const shape=CAR_SHAPES[id],[,baseWidth,,topY,topWidth]=shape.windscreen;
    const scale=236/1.675;
    const blueprintY=height=>169-height*scale;
    assert.ok(Math.abs(blueprintY(shape.windscreen[0]-.006)-56)<3,id+' cowl height');
    assert.ok(Math.abs(blueprintY(topY)-2)<3,id+' roof height');
    assert.ok(Math.abs(baseWidth*scale-94)<5,id+' cowl width');
    assert.ok(Math.abs(topWidth*scale-80)<5,id+' roof width');
    const frame=shell.getObjectByName('Roadster windscreen frame');
    const glass=shell.getObjectByName('Roadster curved windscreen');
    assert.ok(frame&&glass,id);
    const f=frame.geometry.attributes.position,p=glass.geometry.attributes.position;
    const framePoints=new Set(Array.from({length:f.count},(_,i)=>key(vector(f,i))));
    const points=new Map(Array.from({length:p.count},(_,i)=>[key(vector(p,i)),vector(p,i)]));
    assert.equal(points.size,65,id+' thirteen columns and five rows');
    const rows=Array.from({length:5},()=>[]);
    const ys=[...new Set([...points.values()].filter(v=>Math.abs(v.x)<1e-7).map(v=>v.y))].sort((a,b)=>a-b);
    for(const v of points.values()){
      const row=ys.reduce((best,y,j)=>Math.abs(y-v.y)<Math.abs(ys[best]-v.y)?j:best,0);
      rows[row].push(v);
    }
    let boundary=0;
    rows.forEach((row,j)=>{
      row.sort((a,b)=>a.x-b.x);
      assert.equal(row.length,13,id+' horizontal row');
      const half=row.at(-1).x,edge=row[0].z,centre=row[6].z;
      for(const [i,v] of row.entries()){
        close(v.z,edge+(centre-edge)*(1-(v.x/half)**2),id+' parabolic glass');
        if(j===0||j===4||i===0||i===12){
          assert.ok(framePoints.has(key(v)),id+' glass/frame gap');
          boundary++;
        }
      }
      const rise=row[6].y-row[0].y;
      if(j===0)assert.ok(rise>.019&&rise<.03,id+' lower windscreen arc');
      if(j===4)assert.ok(rise>.034&&rise<.045,id+' upper windscreen arc');
    });
    assert.equal(boundary,32,id+' closed glass boundary');
    // Archived top view, 556 px per 3955 mm. Allow the raster drawing's line width.
    const baseZ=Math.max(...Array.from({length:f.count},(_,i)=>f.getZ(i)));
    const topZ=Array.from({length:f.count},(_,i)=>vector(f,i)).sort((a,b)=>b.y-a.y)[0].z;
    const drawingX=z=>284.35-z*556/3.955;
    assert.ok(Math.abs(drawingX(baseZ)-191)<7,id+' lower arc on top view');
    assert.ok(Math.abs(drawingX(topZ)-267)<5,id+' upper arc on top view');
  }
});

test('NB1 and NB2 windscreens follow the shared curved blueprint',()=>{
  const samples={};
  for(const id of ['nb1','nb8']){
    const shape=CAR_SHAPES[id],shell=nbModels[id].shell;
    const frame=shell.getObjectByName('Roadster windscreen frame');
    const glass=shell.getObjectByName('Roadster curved windscreen');
    assert.ok(frame&&glass,id+' curved windscreen meshes');
    const f=frame.geometry.attributes.position,p=glass.geometry.attributes.position;
    const framePoints=Array.from({length:f.count},(_,i)=>vector(f,i));
    const glassPoints=new Map(Array.from({length:p.count},(_,i)=>[key(vector(p,i)),vector(p,i)]));
    assert.equal(glassPoints.size,65,id+' thirteen columns and five rows');
    const [beltY,beltW,baseZ,roofY,roofW,roofZ]=shape.windscreen;
    const near=(points,x,y)=>points
      .filter(v=>Math.abs(v.x-x)<1e-6)
      .sort((a,b)=>Math.abs(a.y-y)-Math.abs(b.y-y))[0];
    const lowerCentre=near(framePoints,0,beltY-.006);
    const lowerSide=near(framePoints,beltW,beltY-.028);
    const upperCentre=near(framePoints,0,roofY);
    const upperSide=near(framePoints,roofW,roofY-.04);
    assert.ok(lowerCentre&&lowerSide&&upperCentre&&upperSide,id+' sampled frame anchors');
    close(lowerCentre.z-lowerSide.z,.158,id+' lower edge bows forward by 158 mm');
    close(upperCentre.z-upperSide.z,.09,id+' upper edge keeps its smaller forward bow');
    const sideScale=366/2.27,sideX=z=>321-z*sideScale,sideY=y=>213-y*sideScale;
    assert.ok(Math.abs(sideX(baseZ)-248)<4,id+' lower side-foot position on side.png');
    assert.ok(Math.abs(sideY(beltY-.006-.022)-84)<5,id+' lower side-foot height on side.png');
    assert.ok(Math.abs(sideX(roofZ)-329)<4,id+' upper side-foot position on side.png');
    assert.ok(Math.abs(sideY(roofY-.04)-24)<5,id+' upper side-foot height on side.png');
    const drawingScale=160;
    assert.ok(Math.abs((lowerCentre.z-lowerSide.z)*drawingScale-25)<4,id+' lower bow follows the NB top view');
    assert.ok(Math.abs((upperCentre.z-upperSide.z)*drawingScale-14)<4,id+' upper bow follows the NB top view');
    samples[id]=shape.windscreenBow;
  }
  assert.deepEqual(samples.nb1,samples.nb8,'NB1 and NB2 share the same screen curvature');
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

test('NA position-lamp lenses curve with the fascia and sit just proud of it',()=>{
  const ray=new T.Raycaster();
  for(const [id,{shell}] of Object.entries(models)){
    const markers=[];
    shell.traverse(object=>{
      if(object.isMesh&&object.material?.color?.getHex()===0xd4dadd)markers.push(object);
    });
    const lamp=markers[0],position=lamp.geometry.attributes.position;
    const normals=lamp.geometry.attributes.normal,index=lamp.geometry.index;
    assert.ok(index&&position.count>20&&index.count>=108&&position.count<index.count,
      id+' shared smooth lens vertices');
    const normalSamples=new Set();
    for(let i=0;i<normals.count;i++){
      const normal=vector(normals,i);
      close(normal.length(),1,id+' lens normal');
      normalSamples.add(normal.toArray().map(value=>value.toFixed(3)).join(','));
    }
    assert.ok(normalSamples.size>8,id+' normals follow the fascia and lens arc');
    shell.updateMatrixWorld(true);
    const step=Math.max(1,Math.floor(position.count/7));
    for(let i=0;i<position.count;i+=step){
      const point=vector(position,i).applyMatrix4(lamp.matrixWorld);
      ray.set(point.clone().add(new T.Vector3(0,0,.02)),new T.Vector3(0,0,-1));
      const [body]=ray.intersectObject(shell.children[0]);
      assert.ok(body,id+' lens remains over the bumper fascia');
      const offset=point.z-body.point.z;
      assert.ok(offset>.001&&offset<.007,id+' lens follows fascia curvature '+offset);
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

test('NA glass shares smooth normals across triangles and is visible from both sides',()=>{
  for(const [id,{shell}] of Object.entries(models)){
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
      for(const j of [1,2])assert.ok(vector(n,i).angleTo(vector(n,i+j))<.26,id+' sharp glass fold');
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
    for(const y of [.27,.29,.31,.34,.355])for(let i=-17;i<=17;i++){
      const x=i*.02;
      if(Math.abs(x)>.30&&(y<.29||y>.35))continue;
      ray.set(new T.Vector3(x,y,3),new T.Vector3(0,0,-1));
      const [surface]=ray.intersectObject(shell,true);
      const [body]=ray.intersectObject(shell.children[0]);
      assert.ok(surface&&body,id+' front surface '+[x,y]);
      assert.notEqual(surface.object.material,paint,id+' intake occluded at '+[x,y]);
      close(surface.point.z-body.point.z,.005,id+' intake follows bumper');
    }
  }
});
