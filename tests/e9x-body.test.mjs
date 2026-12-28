import assert from 'node:assert/strict';
import test from 'node:test';
import {CAR_SHAPES} from '../src/js/application/runtime.mjs';

// Compare installed vertices, independent of Blender's face and index order.
// The original E90 applies its 15 mm lift at assembly time.
function frontFaces(id,group,minZ,maxY=Infinity){
  const {mesh}=CAR_SHAPES[id],indices=mesh[group]??[],faces=[];
  for(let j=0;j<indices.length;j+=3){
    const tri=indices.slice(j,j+3).map(i=>{
      const [x,y,z]=mesh.xyz.slice(i*3,i*3+3);
      return [x,Math.round(1000*(y+(id==='e90'?15:0)))/1000,z];
    });
    if(tri.every(p=>p[2]>minZ&&p[1]<maxY))faces.push(JSON.stringify(tri.sort()));
  }
  return faces.sort();
}

test('pre-LCI E91 retains the E90 Sport bonnet, bumper, lamps and openings',()=>{
  for(const group of ['paint','head','metal','grille']){
    const donor=frontFaces('e90',group,0);
    assert.ok(donor.length>0);
    for(const id of ['e91325i','e91335i']){
      const touring=new Set(frontFaces(id,group,0));
      // The front door now has its own shoulder station on each body.
      // Only the twelve faces per side meeting that return may differ.
      const changed=donor.filter(face=>!touring.has(face));
      assert.equal(changed.length,group==='paint'?24:0,id+' shared '+group);
      for(const face of changed){
        assert.ok(JSON.parse(face).some(([x,h,z])=>Math.abs(x)>850&&
          (z===925||z===929||(z===1380&&h===734))),id+' unexpected change '+face);
      }
    }
  }
});

test('facelift E91 has its own M Sport apron below the lamps',()=>{
  for(const group of ['paint','grille','metal'])
    assert.notDeepEqual(frontFaces('e91330i',group,0,500),frontFaces('e90',group,0,500),group);
  assert.notDeepEqual(frontFaces('e91330i','head',0),frontFaces('e90','head',0));
});

test('matched E92 and E93 trims share the complete nose up to the cowl',()=>{
  for(const trim of ['325i','330i','335i','m3']){
    const coupe='e92'+trim,cabrio='e93'+trim;
    for(const group of ['paint','head','grille','fog','metal','trim']){
      const front=frontFaces(coupe,group,700);
      if(group!=='fog'||trim!=='m3')assert.ok(front.length>0,coupe+' '+group);
      assert.deepEqual(front,frontFaces(cabrio,group,700),trim+' '+group);
    }
    assert.ok(CAR_SHAPES[coupe].mesh.roof);
    assert.ok(!CAR_SHAPES[cabrio].mesh.roof&&CAR_SHAPES[cabrio].mesh.seat);
  }
  assert.equal(CAR_SHAPES.e92335d.mesh,CAR_SHAPES.e92335i.mesh);
  assert.notDeepEqual(frontFaces('e91335i','head',0),frontFaces('e92335i','head',0));
});

test('E9x M3s use pre-LCI E92 headlamp carriers on both wings',()=>{
  const donor=frontFaces('e92335i','head',0);
  assert.ok(donor.length>0);
  for(const id of ['e90m3','e92m3','e93m3']){
    assert.deepEqual(frontFaces(id,'head',0),donor);
    assert.deepEqual(CAR_SHAPES[id].headCenter,CAR_SHAPES.e92335i.headCenter);
    assert.deepEqual(CAR_SHAPES[id].frontIndicator,CAR_SHAPES.e92335i.frontIndicator);
  }
});

function lens(id,group,side){
  const {mesh}=CAR_SHAPES[id];
  return [...new Set(mesh[group])].map(i=>mesh.xyz.slice(3*i,3*i+3))
    .map(([x,y,z])=>[side*x,y,z]).filter(([x])=>x>0);
}

test('M Sport ducts have painted returns and inset fog lamps at the correct height',()=>{
  // Half widths of the centre grilles, inboard corners of the side vents,
  // and fog lamp centres in mm. The Touring uses the 2009 NL M Sport plate.
  for(const [id,width,corner,cx,cy] of [
    ['e91330i',326,397,695,314],
    ['e92335i',382,473,696,311],['e92330i',397,509,711,337],
    ['e93335i',382,473,696,311],['e93330i',397,509,711,337],
  ]){
    const {mesh}=CAR_SHAPES[id],paint=new Set(mesh.paint),grille=new Set(mesh.grille);
    for(const side of [-1,1]){
      const fog=lens(id,'fog',side);
      assert.equal(fog.length,8,id);
      for(const [axis,target] of [[0,cx],[1,cy]]){
        const centre=fog.reduce((sum,p)=>sum+p[axis],0)/fog.length;
        assert.ok(Math.abs(centre-target)<2,id+' fog centre');
      }
      const rim=[...grille].filter(i=>paint.has(i)).map(i=>mesh.xyz.slice(3*i,3*i+3))
        .filter(([x,y,z])=>side*x>0&&y<400&&z>1750).map(([x])=>side*x);
      const gap=(width+corner)/2;
      assert.ok(Math.abs(Math.max(...rim.filter(x=>x<gap))-width)<3,id+' centre grille');
      assert.ok(Math.abs(Math.min(...rim.filter(x=>x>gap))-corner)<3,id+' outer vent');
    }
    assert.ok(mesh.fog.every(i=>grille.has(i)),id+' fog lenses share edges with the ducts');
  }
});

test('LCI coupe and cabrio have a raised lamp brow that returns to the wing',()=>{
  for(const id of ['e92330i','e93330i'])for(const side of [-1,1]){
    const head=lens(id,'head',side);
    const crest=head.reduce((a,b)=>a[1]>b[1]?a:b);
    const tip=head.reduce((a,b)=>a[0]>b[0]?a:b);
    assert.ok(crest[0]>675&&crest[0]<735&&crest[1]>720,id+' brow');
    assert.ok(tip[0]>815&&tip[1]<crest[1]-12&&tip[2]<1705,id+' wing return');
  }
});

test('M Sport rear insert has a recessed centre above the stock exhausts',()=>{
  for(const id of ['e90','e90323','e91325i','e91335i','e91330i','e92325i','e92335i',
                   'e92335d','e92330i','e93325i','e93335i','e93330i']){
    const {mesh}=CAR_SHAPES[id];
    const strip=[...new Set(mesh.grille)].filter(k=>{
      const [x,y,z]=mesh.xyz.slice(k*3,k*3+3);
      return z<-2100&&Math.abs(x)<430&&y>360&&y<435;
    });
    const points=strip.map(k=>mesh.xyz.slice(k*3,k*3+3));
    for(const side of [-1,1]){
      const edge=points.filter(([x])=>side*x>300).sort((a,b)=>a[1]-b[1]);
      assert.ok(edge.length>=2&&side*(edge.at(-1)[0]-edge[0][0])>=20,id+' tapered slot');
    }
    if(id.startsWith('e90'))continue; // The saloon uses an applied trim face.
    const middle=points.filter(([x])=>x===0).sort((a,b)=>a[1]-b[1]);
    assert.equal(middle.length,2,id);
    assert.ok(middle[0][2]-middle[1][2]>25,id+' return depth');
    assert.ok(strip.every(i=>mesh.trim.includes(i)||mesh.paint.includes(i)),id+' shared rim');
    const lower=lens(id,'trim',1).filter(([x,,z])=>x>=400&&x<=620&&z<-2200);
    const min=Math.min(...lower.map(([,y])=>y));
    assert.ok(min>=230&&min<250,id+' bottom of diffuser');
  }
});

test('LCI rear lenses follow the M3 and Touring elevations without internal trim',()=>{
  // 2009 BMW M3 p.31 and Sports Wagon p.28, mm from the vehicle centre.
  for(const [id,stations] of [
    ['e90m3',[[394,887],[574,920],[585,950],[664,958],[730,883],[756,775],[466,759]]],
    ['e91330i',[[405,874],[633,906],[643,939],[683,941],[719,927],[799,716],[497,735]]],
  ]){
    const {mesh}=CAR_SHAPES[id],red=new Set(mesh.tail);
    for(const group of ['metal','trim'])assert.ok(!mesh[group].some(i=>red.has(i)),id+' uninterrupted lens');
    for(const side of [-1,1]){
      const points=lens(id,'tail',side);
      for(const [x,y] of stations)
        assert.ok(points.some(([u,v])=>Math.hypot(x-u,y-v)<6),id+' outline '+[x,y]);
    }
  }
});

test('E91 hatch lenses end at the shoulder and E92/E93 keep the step under the boot lid',()=>{
  // BMW wagon, coupe and convertible elevations. All stations in mm.
  for(const side of [-1,1]){
    for(const id of ['e91325i','e91330i','e91335i']){
      const tail=lens(id,'tail',side);
      assert.ok(tail.some(([x,y,z])=>x>780&&y<730&&Math.abs(z+2010)<20),id+' outside corner');
      assert.ok(tail.some(([x,y])=>x<425&&y>850),id+' inner point');
      assert.ok(tail.some(([x,y])=>x>630&&x<700&&y>930),id+' crown');
    }
    for(const body of ['e92','e93'])for(const trim of ['325i','330i','335i','m3']){
      const id=body+trim,tail=lens(id,'tail',side);
      assert.ok(tail.some(([x,y,z])=>x>760&&y>840&&Math.abs(z+1990)<20),id+' wing return');
      assert.ok(tail.some(([x,y])=>Math.abs(x-510)<18&&y>775&&
        tail.some(([u,v])=>Math.abs(x-u)<18&&y-v>30)),id+' lower step');
      if(trim==='m3')continue;
      const head=lens(id,'head',side);
      assert.ok(head.some(([x,y,z])=>x>795&&y>700&&Math.abs(z-1690)<25),id+' swept brow');
      assert.ok(head.every(([,y])=>y>=545&&y<=735),id+' lens excludes the washer ledge');
    }
  }
});

function assertPlanar([a,b,c,...rest],label){
  const diff=p=>p.map((v,i)=>v-a[i]);
  const [x,y,z]=diff(b),[u,v,w]=diff(c);
  const n=[y*w-z*v,z*u-x*w,x*v-y*u];
  for(const p of rest){
    const distance=Math.abs(diff(p).reduce((sum,d,i)=>sum+d*n[i],0))/Math.hypot(...n);
    assert.ok(distance<.01,label+' deviation '+distance+' mm');
  }
}

test('E92 and E93 M Sport front wing stays planar above the wheel arch',()=>{
  for(const id of ['e92325i','e92330i','e92335i','e92335d','e93325i','e93330i','e93335i']){
    for(const side of [-1,1]){
      const points=lens(id,'paint',side).filter(([x,y,z])=>
        x>850&&z>=1380&&z<1730&&y>=599&&!(x===886&&y===695)&&y!==653);
      assert.equal(points.length,5,id);
      assertPlanar(points,id+' wing');
    }
  }
});

test('E92 and E93 shoulder rises across the door and levels off above the rear wheel',()=>{
  for(const id of ['e92325i','e92330i','e92335i','e92335d','e92m3','e93325i','e93330i','e93335i','e93m3']){
    for(const side of [-1,1]){
      const paint=lens(id,'paint',side);
      const height=z=>{
        const points=paint.filter(([x,y,d])=>x>820&&y>(z<0?800:760)&&Math.abs(d-z)<22);
        assert.equal(points.length,1,id+' shoulder at '+z);
        return points[0][1];
      };
      // The crease must reach the forward upper corner of the lamp.
      // A shared edge with nearly parallel faces disappears under side lighting.
      const lamp=lens(id,'tail',side).filter(([x,,z])=>x>750&&z>-2010)
        .sort((a,b)=>b[1]-a[1])[0];
      const {xyz,paint:indices}=CAR_SHAPES[id].mesh;
      const normals=[];
      for(let i=0;i<indices.length;i+=3){
        const tri=indices.slice(i,i+3).map(k=>[side*xyz[3*k],xyz[3*k+1],xyz[3*k+2]]);
        if(!tri.some(p=>p.every((v,k)=>v===lamp[k])))continue;
        if(!tri.some(([x,y,z])=>x>820&&y>800&&Math.abs(z+1786)<22))continue;
        const [a,b,c]=tri;
        const [x,y,z]=b.map((v,k)=>v-a[k]),[u,v,w]=c.map((val,k)=>val-a[k]);
        const n=[y*w-z*v,z*u-x*w,x*v-y*u];
        normals.push(n[1]/Math.hypot(...n));
      }
      assert.equal(normals.length,2,id+' lamp crease');
      assert.ok(Math.abs(normals[0]-normals[1])>.25,id+' visible lamp crease');
      assert.ok(Math.abs(lamp[1]-height(-1786))<=5,id+' crease height');
      const rise=height(-974)-height(961),rear=height(-1380);
      assert.ok(rise>=55&&rise<=95,id+' door rise');
      assert.ok(rear>height(-974)&&Math.abs(height(-1786)-rear)<10,id+' rear quarter');
    }
  }
});

test('E9x bumper corners taper to the BMW plan sections',()=>{
  // Half-widths digitised from the top views, excluding mirrors and wheels.
  for(const [id,z,expected] of [
    ['e91335i',-2350,413],['e91330i',-2350,473],
    ['e92335i',2110,307],['e93335i',2110,321],
    ['e92m3',2160,321],['e93m3',2160,325],
  ]){
    const {mesh}=CAR_SHAPES[id],xs=[];
    for(const group of ['paint','head','tail']){
      const indices=mesh[group];
      for(let i=0;i<indices.length;i++){
        const a=3*indices[i],b=3*indices[i%3===2?i-2:i+1];
        const za=mesh.xyz[a+2],zb=mesh.xyz[b+2];
        if((za<z)===(zb<z))continue;
        xs.push(mesh.xyz[a]+(mesh.xyz[b]-mesh.xyz[a])*(z-za)/(zb-za));
      }
    }
    for(const edge of [Math.max(...xs),-Math.min(...xs)])
      assert.ok(Math.abs(edge-expected)<20,id+' at Z='+z+' half-width '+edge);
  }
});

test('E92 coupes share the roof, pillars, glazing and brake light in body coordinates',()=>{
  function faces(id,part){
    const {mesh}=CAR_SHAPES[id],triangles=[];
    for(let j=0;j<mesh[part].length;j+=3){
      const points=mesh[part].slice(j,j+3).map(i=>mesh.xyz.slice(3*i,3*i+3));
      triangles.push(JSON.stringify(points.sort()));
    }
    return triangles.sort();
  }
  for(const part of ['roof','frame','glass','stop']){
    const reference=faces('e92335i',part);
    assert.ok(reference.length);
    for(const id of ['e92325i','e92335d','e92330i','e92m3'])
      assert.deepEqual(faces(id,part),reference,id+' '+part);
  }
  assert.equal(CAR_SHAPES.e92m3.roofColor,0x252934);
});

function extent(points,axis,at){
  let far=-Infinity;
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[i%3===2?i-2:i+1];
    if((a[axis]<at)===(b[axis]<at))continue;
    const t=(at-a[axis])/(b[axis]-a[axis]);
    far=Math.max(far,a[1-axis]*(1-t)+b[1-axis]*t);
  }
  return far;
}

test('E92 roof and window arcs follow the 2009 BMW coupe elevations',()=>{
  // Page 24, aligned at the lower centre of the backlight (1066 mm).
  // Sample projected edges, so a different tessellation can still pass.
  const {mesh}=CAR_SHAPES.e92335i;
  const cabin=['roof','frame','glass','stop'].flatMap(part=>mesh[part]);
  const points=indices=>indices.map(i=>mesh.xyz.slice(i*3,i*3+3));
  const rear=points(cabin).map(([x,y])=>[x,y]);
  const side=points(cabin).map(([,y,z])=>[-z,y]);
  const pane=[];
  for(let i=0;i<mesh.glass.length;i+=3){
    const tri=points(mesh.glass.slice(i,i+3));
    if(tri.every(([x,,z])=>Math.abs(x)<=615&&z<-1100))
      pane.push(...tri.map(([x,y])=>[x,y]));
  }
  for(const [outline,samples] of [
    [rear,[[320,1406],[490,1386],[555,1360],[600,1288],[670,1139],[700,1076]]],
    [pane,[[0,1342],[220,1336],[400,1323],[505,1310]]],
    [side,[[190,1409],[490,1421],[970,1397],[1150,1367],[1450,1270],[1630,1197]]],
  ]){
    for(const [x,y] of samples){
      const height=extent(outline,0,x);
      assert.ok(Math.abs(height-y)<9,'E92 at '+x+' mm, expected '+y+', got '+height);
    }
  }
});

test('E92 deck runs from the base of the glass to a rolled edge above the plate recess',()=>{
  // The traced 335i lid is almost vertical down to the upper plate lip.
  // The M3 lip sits on the regular coupe roll, 8 mm lower at the shoulder.
  for(const id of ['e92325i','e92330i','e92335i','e92335d','e92m3']){
    const {mesh}=CAR_SHAPES[id];
    const centre=[...new Set(mesh.paint)].map(i=>mesh.xyz.slice(i*3,i*3+3))
      .filter(([x,,z])=>!x&&z<-1600);
    const station=(y,z)=>assert.ok(centre.some(([,h,d])=>Math.abs(h-y)<4&&Math.abs(d-z)<4),
      id+' missing station '+[y,z]);
    const m=id==='e92m3';
    station(1066,-1921);
    station(m?1009:1017,-2321);
    station(m?973:981,-2347);
    station(m?869:875,-2345);
    station(722,m?-2290:-2282);
    for(const side of [1,-1]){
      const corners=lens(id,'glass',side);
      assert.ok(corners.some(([x,,z])=>Math.abs(x-614)<8&&Math.abs(z+1677)<8),id+' C-pillar return');
    }
  }
});

test('E92 coupe lids share one roll and plate lip beneath the removable M3 spoiler',()=>{
  for(const side of [-1,1]){
    const stock=lens('e92335i','paint',side);
    const roll=stock.filter(([x,y,z])=>[342,593,620].includes(x)&&y>940&&z<-2100);
    assert.equal(roll.length,4);
    // The two triangles of the bevel must catch the same highlight.
    assertPlanar(roll,'E92 bevel above the tail lamp');
    const edge=stock.find(([x,y])=>x===336&&y===875);
    for(const id of ['e92325i','e92330i','e92335d','e92m3']){
      const panel=lens(id,'paint',side);
      for(const [x,y,z] of [...roll,edge]){
        const drop=id==='e92m3'?(x===336?6:8):0;
        assert.ok(panel.some(([u,h,w])=>u===x&&h===y-drop&&w===z),id+' lid at '+[x,y,z]);
      }
    }
    const body=lens('e92m3','paint',side);
    const lip=lens('e92m3','wing',side);
    const rise=x=>Math.max(...lip.filter(([u])=>u===x).map(([,h])=>h))-
      Math.max(...body.filter(([u,,z])=>u===x&&z<-2100).map(([,h])=>h));
    assert.ok(rise(342)>10&&rise(342)<20&&rise(620)===0,'lip tapers into the shoulder');
  }
});

test('E92 and E93 have the uninterrupted kidney openings and an upward headlamp tip',()=>{
  for(const code of ['e92','e93'])for(const trim of ['325i','330i','335i','m3']){
    const id=code+trim,late=trim==='330i';
    for(const side of [1,-1]){
      assert.equal(frontFaces(id,'surround',1900).length,0,id+' plain grille');
      for(const group of ['grille','metal']){
        const rim=lens(id,group,side).filter(([x,y,z])=>x<365&&y>525&&z>1900);
        assert.equal(rim.length,10,id+' kidney '+group);
        assert.ok(Math.max(...rim.map(p=>p[0]))===(group==='metal'?(late?359:348):(late?345:326)),id+' kidney width');
      }
      if(trim==='m3')continue;
      const head=lens(id,'head',side);
      const [x,y]=head.reduce((a,b)=>b[0]<a[0]?b:a);
      assert.ok(Math.abs(x-(late?435:422))<6&&y>605&&y<626,id+' inside headlight corner');
      assert.ok(y-Math.min(...head.map(p=>p[1]))>25,id+' return above the washer');
    }
  }
});

test('pre-LCI E90 lid rises at the lamp and sits behind the bumper shelf',()=>{
  for(const id of ['e90','e90323'])for(const side of [-1,1]){
    const points=lens(id,'paint',side);
    const station=(x,y)=>points.find(([u,v,z])=>u===x&&v===y-15&&z<-2200);
    const bumper=station(369,575),lip=station(404,647);
    const shelf=station(369,605);
    assert.ok(!points.some(([x,y,z])=>x<=420&&y>605-15&&y<647-15&&z<-2250),
      id+' uninterrupted shelf below the lid');
    assert.ok(bumper&&lip&&shelf,id+' loading edge');
    assert.ok(bumper[2]<shelf[2]&&shelf[2]<lip[2]&&bumper[2]+50<lip[2],id+' projecting bumper shelf');
    const arc=[lip,station(456,659),station(490,680),station(515,716)];
    let slope=0;
    for(let i=1;i<arc.length;i++){
      const [x,y,z]=arc[i],prev=arc[i-1];
      const rise=(y-prev[1])/(x-prev[0]);
      assert.ok(rise>slope&&z>prev[2],id+' lid turns up to the lens');
      slope=rise;
    }
    assert.ok(station(492,645)[2]<arc[2][2]-10,id+' bumper sweeps aft below the lamp');
    assert.ok(station(256,696)[2]>station(260,681)[2]+30,id+' plate recess');
  }
});

test('E90 M3 rear matches the sedan loading shelf, vent and paired cutouts',()=>{
  // BMW 2009 M3 brochure p.31, rear elevation scaled to 1817 mm.
  for(const side of [-1,1]){
    const paint=lens('e90m3','paint',side);
    const at=(x,y)=>paint.find(([u,v,z])=>Math.abs(u-x)<10&&Math.abs(v-y)<8&&z<-2250);
    const crown=at(355,625),lid=at(355,660);
    assert.ok(crown&&lid&&lid[2]-crown[2]>50,'bumper projects behind the lid');
    const arc=[at(404,666),at(456,677),at(490,697),at(515,725)];
    let slope=0;
    for(let i=1;i<arc.length;i++){
      const [x,y,z]=arc[i],prev=arc[i-1];
      const rise=(y-prev[1])/(x-prev[0]);
      assert.ok(rise>slope&&z>prev[2],'M3 lid corner turns up toward lamp');
      slope=rise;
    }
    assert.ok(at(526,661)[2]<arc[3][2]-8,'M3 lower lamp return');
    const shoulder=paint.filter(([x,y,z])=>x<400&&y>626&&y<666&&z<-2250);
    assert.deepEqual(shoulder,[[355,644,crown[2]+8]],'one bevel before the uninterrupted shelf');
    const vent=lens('e90m3','grille',side).filter(([x,y,z])=>x>300&&x<350&&y>370&&z<-2250);
    assert.equal(vent.length,2);
    assert.ok(vent.every(([,y])=>y>=370&&y<=455));
    assert.ok(at(150,285)&&at(420,285)&&at(178,245)&&at(394,245),'raised exhaust bridge');
  }
});

test('pre-LCI E90 tail lenses are solid red with no boot trim below',()=>{
  for(const id of ['e90','e90323']){
    const {mesh}=CAR_SHAPES[id],red=new Set(mesh.tail);
    assert.ok(red.size>0);
    for(const group of ['metal','trim']){
      assert.ok(!mesh[group].some(i=>red.has(i)),id+' uninterrupted lens');
      for(const side of [-1,1])
        assert.ok(!lens(id,group,side).some(([x,y,z])=>x>390&&x<650&&y>630&&y<970&&z<-2150),id+' clean boot');
    }
  }
});

test('E90 M3 rear quarter stays planar around the outer lamp return',()=>{
  for(const side of [-1,1]){
    const points=lens('e90m3','paint',side).filter(([x,y,z])=>
      x>=660&&x<=835&&(y>=650||x>=780&&y>=618)&&y<=990&&z<-1980&&z>-2270);
    assert.ok(points.length>=10);
    const plane=points.find(([x,y])=>x===750&&y===741);
    assert.ok(plane);
    for(const [x,y,z] of points){
      if(x<694&&y>900)continue; // The rolled upper brow has its own plane.
      assert.ok(Math.abs(z-plane[2]-1.32*(x-750)-.08*(y-741))<.01,[x,y,z].join());
    }
  }
});

test('E92/E93 plate cheeks meet the inner lens flush above a distinct loading shelf',()=>{
  for(const id of ['e92325i','e92330i','e92335i','e92335d','e92m3','e93325i','e93330i','e93335i','e93m3']){
    for(const side of [-1,1]){
      const paint=lens(id,'paint',side).filter(([,,z])=>z<-2200);
      const at=(x,y)=>paint.find(([u,v])=>u===x&&v===y);
      const m=id.endsWith('m3');
      // Centre of the bumper crown in the BMW rear elevations, in mm.
      const late=id.endsWith('330i'),cab=id.startsWith('e93');
      const height=m?635:late?645:cab?634:640;
      const sill=m?666:late?(cab?673:675):cab?666:672;
      const rim=at(364,sill),lip=at(336,m?869:875),crown=at(364,height);
      assert.ok(rim&&lip&&crown&&rim[2]-crown[2]>50,id+' bumper projection');
      const shoulder=paint.filter(([x,h])=>x<=364&&h>height&&h<sill);
      assert.equal(shoulder.length,1,id+' one bend below the lid');
      const [[u,h,depth]]=shoulder;
      assert.ok(u===364&&rim[2]>depth&&depth>crown[2]&&
        (sill-h)/(rim[2]-depth)>(h-height)/(depth-crown[2]),id+' shelf eases towards the edge');
      const arc=paint.filter(([x,h])=>x>=364&&x<490&&h>=sill&&h<=716).sort((a,b)=>a[0]-b[0]);
      const lamp=lens(id,'tail',side).find(([x,h])=>x>480&&x<510&&h>=740&&h<=750);
      assert.ok(lamp&&arc.length===4&&lamp[1]-sill>=69,id+' corner below the lamp');
      let grade=0;
      for(const [i,[x,h,d]] of [...arc.slice(1),lamp].entries()){
        const [u,v,w]=arc[i],rise=(h-v)/(x-u);
        assert.ok(rise>grade&&d>w,id+' lid curves up and forward');
        grade=rise;
      }
      const turn=paint.find(([x,h])=>x>480&&x<510&&h>height+18&&h<sill);
      assert.ok(turn&&turn[2]<arc.at(-1)[2]-4,id+' bumper sweeps aft below the lens');
      // The two panels under the lens share a plane up to the outer wrap.
      const panel=lens(id,'paint',side).filter(([x,h,d])=>x>520&&x<710&&h>height+18&&h<755&&d<-2100);
      assert.equal(panel.length,4,id+' only lens and shelf vertices below the lamp');
      const bend=panel.find(([x,h])=>x>680&&h>730);
      assert.ok(bend,id+' outer lamp bend');
      const [dx,dy,dz]=lamp.map((v,i)=>v-turn[i]);
      const [ux,uy,uz]=bend.map((v,i)=>v-turn[i]);
      const nx=dy*uz-dz*uy,ny=dz*ux-dx*uz,nz=dx*uy-dy*ux;
      for(const [x,h,d] of panel){
        const distance=(nx*(x-turn[0])+ny*(h-turn[1])+nz*(d-turn[2]))/Math.hypot(nx,ny,nz);
        assert.ok(Math.abs(distance)<.1,id+' fold below lamp at '+[x,h]);
      }
      const [,y,z]=lip;
      const slope=(z-rim[2]+28*.21)/(y-sill);
      const cheek=paint.filter(([x,h])=>x>=350&&x<=520&&h>=sill&&h<=830);
      assert.ok(cheek.length>=6,id+' lid and lamp stations');
      for(const [x,h,d] of cheek)
        assert.ok(Math.abs(d-rim[2]-.21*(x-364)-slope*(h-sill))<.01,id+' diagonal crease at '+[x,h]);
    }
  }
});

test('E9x door pressings meet the rising sill and wrap the original rear arch',()=>{
  for(const id of Object.keys(CAR_SHAPES).filter(key=>/^e9[0-3]/.test(key))){
    const m=id.endsWith('m3'),coupe=/^e9[23]/.test(id),tour=id.startsWith('e91');
    const saloon=!m&&!coupe&&!tour;
    const {mesh}=CAR_SHAPES[id];
    for(const side of [-1,1]){
      const paint=lens(id,'paint',side);
      const at=(z,y)=>{
        const point=paint.find(([x,h,d])=>x>820&&Math.abs(d-z)<.01&&Math.abs(h-y)<.01);
        assert.ok(point,id+' side '+side+' at '+[z,y]);
        return point;
      };
      const centre=m?-1380.5:-1380;
      const height=saloon?700:m?752:tour?719:703;
      const lip=at(centre,height),crown=at(centre,height+(saloon?38:39));
      assert.ok(crown[0]<lip[0]-3&&crown[0]>lip[0]-11,id+' wheel arch return');
      // Four broad strips across the door, with neither a centre seam nor
      // auxiliary trim. Sample the five edges from the sill to the shoulder.
      const front=new Map(),rear=new Map(),spans=new Set();
      for(let i=0;i<mesh.paint.length;i+=3){
        const tri=mesh.paint.slice(i,i+3).map(k=>mesh.xyz.slice(k*3,k*3+3));
        if(!tri.every(([x,h])=>x*side>820&&h<880))continue;
        for(let j=0;j<3;j++){
          const a=tri[j],b=tri[(j+1)%3];
          if(Math.max(a[2],b[2])<650||Math.min(a[2],b[2])>-650)continue;
          const [f,r]=a[2]>0?[a,b]:[b,a];
          front.set(f[1],f[0]*side);
          rear.set(r[1],r[0]*side);
          spans.add(f[1]+','+r[1]);
        }
      }
      const profile=values=>[...values].sort(([a],[b])=>a-b).slice(-5);
      const start=profile(front),end=profile(rear);
      assert.equal(start.length,5,id+' door section');
      for(const [i,[h]] of start.entries()){
        const rise=end[i][0]-h;
        assert.ok(rise>0&&rise<100&&spans.has(h+','+end[i][0]),id+' continuous rising fold');
      }
      const [sill,low,mid,high,top]=end.map(([,x])=>x);
      assert.ok(low<sill&&low<mid&&mid>high&&high<top,id+' pressed profile');
    }
  }
});

test('E9x bumper sides turn at the crown without a diagonal from the wheel opening',()=>{
  for(const id of Object.keys(CAR_SHAPES).filter(key=>/^e9[0-3]/.test(key)&&key!=='e90'&&key!=='e90323')){
    const m=id.endsWith('m3'),arch=m?-1796.5:-1786;
    const crown=id==='e90m3'?618:m?629:id.startsWith('e91')?574:
      id.startsWith('e93')&&id!=='e93330i'?625:630;
    for(const side of [-1,1]){
      const panel=lens(id,'paint',side).filter(([x,h,z])=>
        x>(id==='e90m3'?745:755)&&h>=220&&h<=crown&&z<=arch&&z>=-2110);
      const base=panel.find(([,h,z])=>z===arch&&h===223);
      const joint=panel.find(([,h,z])=>z===arch&&h===crown);
      const rear=panel.find(([,h,z])=>z<-2080&&h===crown);
      assert.ok(base&&joint&&rear,id+' ends of the bumper crease');
      assert.equal(panel.length,5,id+' full painted return');
      if(!id.startsWith('e91')){
        const inner=lens(id,'paint',side).find(([x,h,z])=>x===610&&h>600&&z<-2260);
        assert.ok(inner&&inner[1]>=rear[1]&&inner[1]-rear[1]<=15,id+' level crown under lamp');
      }
      const tilt=(joint[0]-base[0])/(crown-base[1]);
      const sweep=(joint[0]-rear[0])/(arch-rear[2]);
      for(const [x,h,z] of panel){
        const expected=joint[0]+tilt*(h-crown)+sweep*(z-arch);
        assert.ok(Math.abs(x-expected)<.01,id+' diagonal at '+[x,h,z]);
      }
      assert.ok(panel.some(([,h,z])=>z<-2000&&Math.abs(h-base[1])<=4),id+' level lower edge');
    }
  }
});

test('E92/E93 upper bumper falls faster at the quarter seam than at the rear edge',()=>{
  for(const id of Object.keys(CAR_SHAPES).filter(id=>/^e9[23]/.test(id))){
    const {mesh:{paint,xyz}}=CAR_SHAPES[id];
    // Longitudinal sections through the outer lamp. The crease should
    // follow the corner on both sides, without a flat shelf or a lip.
    for(const x of [-650,-600,600,650]){
      const section=new Map();
      for(let i=0;i<paint.length;i++){
        const a=3*paint[i],b=3*paint[i%3===2?i-2:i+1];
        if((xyz[a]>x)===(xyz[b]>x))continue;
        const t=(x-xyz[a])/(xyz[b]-xyz[a]);
        const h=xyz[a+1]+t*(xyz[b+1]-xyz[a+1]);
        const z=xyz[a+2]+t*(xyz[b+2]-xyz[a+2]);
        if(z<-2150&&h>630&&h<690)section.set(Math.round(h*1000)/1000,-z);
      }
      const points=[...section].sort(([a],[b])=>b-a);
      const [start,depth]=points[0];
      const [end,edge]=points.at(-1);
      assert.ok(edge-depth>95&&start-end>30,id+' bumper projection at '+x);
      for(const [height,d] of points.slice(1)){
        const run=(d-depth)/(edge-depth),drop=(start-height)/(start-end);
        assert.ok(drop>=run-.01&&drop<=1,id+' outward slope at '+x);
      }
      assert.ok(points.some(([h,d])=>d-depth<(edge-depth)*.35&&start-h>(start-end)*.5),
        id+' early drop at '+x);
    }
  }
});

test('M Sport rear paint turns into the insert without a diagonal across the bumper',()=>{
  for(const id of Object.keys(CAR_SHAPES).filter(id=>/^e9[123]/.test(id)&&!id.endsWith('m3'))){
    const tour=id.startsWith('e91'),base=tour?425:416;
    const top=tour?538:id.endsWith('330i')?645:id.startsWith('e93')?634:640;
    for(const side of [-1,1]){
      const panel=lens(id,'paint',side).filter(([x,y,z])=>x<=612&&z<-2200&&y>=base&&y<=top);
      const foot=panel.find(([x,y])=>x===612&&y===base);
      const fold=panel.filter(([,y])=>y>base&&y<top);
      assert.equal(fold.length,2,id+' one continuous lower return');
      const [first,last]=fold.sort((a,b)=>a[0]-b[0]);
      const rake=(foot[2]+.077*(first[0]-foot[0])-first[2])/(first[1]-base);
      assert.ok(rake>.3&&rake<.8,id+' shallow return');
      const expected=foot[2]+.077*(last[0]-foot[0])-rake*(last[1]-base);
      assert.ok(Math.abs(last[2]-expected)<.01,id+' planar return');
      for(const [x,y,z] of fold){
        const crown=panel.find(([u,h])=>u===x&&h===top);
        const end=panel.find(([u,h])=>u===(tour?612:610)&&h===top);
        const depth=(z-crown[2])/(top-y);
        assert.ok(Math.abs(depth-(foot[2]-end[2])/(top-base))<.001,id+' consistent face slope');
      }
    }
  }
});

test('M3 rear corners have one fold from the vent to the wheel side',()=>{
  for(const id of ['e90m3','e92m3','e93m3']){
    for(const side of [-1,1]){
      const paint=lens(id,'paint',side);
      const rim=paint.find(([x,h,z])=>x>340&&x<350&&h>=450&&h<=455&&z<-2250);
      const grille=lens(id,'grille',side).find(([x,h,z])=>x>320&&x<340&&h>440&&z<-2250);
      assert.ok(grille&&rim&&grille[2]-rim[2]>=15,id+' recessed rear vent');
      const corner=paint.filter(([x,y,z])=>x>=610&&z<-2050&&y>=220&&y<=635);
      const band=(lo,hi)=>corner.filter(([,y])=>lo<=y&&y<=hi).sort((a,b)=>a[0]-b[0]);
      const rows=[band(220,280),band(410,455),band(580,635)];
      assert.equal(corner.length,12,id+' no narrow strip above the exhaust');
      for(const row of rows)assert.equal(row.length,4,id+' continuous corner');
      // Across a painted quad, a diagonal should not introduce a second crease.
      for(let r=0;r<2;r++)for(let i=0;i<3;i++){
        const [a,b]=rows[r].slice(i,i+2),[c,d]=rows[r+1].slice(i,i+2);
        const [u,v,w]=b.map((n,j)=>n-a[j]),[x,y,z]=c.map((n,j)=>n-a[j]);
        const normal=[v*z-w*y,w*x-u*z,u*y-v*x];
        const distance=Math.abs(normal.reduce((sum,n,j)=>sum+n*(d[j]-a[j]),0))/Math.hypot(...normal);
        assert.ok(distance<1,id+' corner out of plane by '+distance+' mm');
      }
    }
  }
});

function checkRearPlan(id,widths,depths,stations,ends,tolerance){
  const {mesh:{paint,xyz}}=CAR_SHAPES[id];
  for(const side of [-1,1]){
    const plan=paint.map(i=>[side*xyz[3*i],-xyz[3*i+2]]);
    for(const [i,x] of widths.entries()){
      const z=extent(plan,0,x);
      assert.ok(Math.abs(z-depths[i])<10,id+' plan at X='+x+' depth '+z);
    }
    for(const [i,z] of stations.entries())
      assert.ok(Math.abs(extent(plan,1,z)-ends[i])<tolerance,id+' wrap at depth '+z);
  }
}

test('M3 rear bumper follows the outer arc in plan on both sides',()=>{
  // BMW M3 2009 p.31. Rearward distances from axle midpoint at each
  // half-width, then side clearance from centre at 2100 and 2150 mm aft.
  const widths=[490,550,610,650,690,710,730,750,760];
  for(const [id,depths,ends] of [
    ['e90m3',[2348,2336,2319,2304,2284,2268,2246,2211,2186],[784,772]],
    ['e92m3',[2382,2366,2347,2330,2308,2290,2261,2210,2178],[777,767]],
    ['e93m3',[2383,2368,2348,2331,2309,2292,2263,2212,2180],[778,768]],
  ]){
    checkRearPlan(id,widths,depths,[2100,2150],ends,6);
  }
});

test('M Sport bumper corners match the plan for their own model year and body',()=>{
  // GetOutlines 6691 for both E90 lengths. BMW sales book plan paths
  // 223 / 578, 289 / 580 and 167 / 470 respectively for E91, E92, E93.
  for(const [trims,depths,ends] of [
    [['e90'],[2339,2326,2311,2295,2274,2258],[734,765,780]],
    [['e90323'],[2345,2332,2316,2300,2279,2264],[737,767,783]],
    [['e91325i','e91335i'],[2338,2325,2308,2293,2272,2256],[731,762,779]],
    [['e91330i'],[2348,2335,2320,2306,2289,2277],[750,778,793]],
    [['e92325i','e92335i','e92335d'],[2380,2365,2347,2331,2308,2293],[754,778,790]],
    [['e92330i'],[2394,2378,2360,2345,2325,2307],[760,781,792]],
    [['e93325i','e93335i'],[2384,2370,2351,2336,2314,2299],[758,781,793]],
    [['e93330i'],[2387,2372,2353,2338,2317,2300],[756,779,790]],
  ]){
    for(const id of trims)
      checkRearPlan(id,[490,550,610,650,690,710],depths,[2230,2160,2100],ends,10);
  }
});
