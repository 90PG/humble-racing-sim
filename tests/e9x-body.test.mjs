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
      for(const face of donor)assert.ok(touring.has(face),id+' '+group+' '+face);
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

test('E90 M3 keeps the installed E90 sedan tail lamp outline on both sides',()=>{
  for(const side of [-1,1]){
    const outline=(id,lift)=>lens(id,'tail',side).map(([x,y])=>[x,y+lift]).sort((a,b)=>a[0]-b[0]);
    assert.deepEqual(outline('e90m3',0),outline('e90',15));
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

test('E92 and E93 M Sport front wing stays planar above the wheel arch',()=>{
  for(const id of ['e92325i','e92330i','e92335i','e92335d','e93325i','e93330i','e93335i']){
    for(const side of [-1,1]){
      const points=lens(id,'paint',side).filter(([x,y,z])=>
        x>850&&z>=1380&&z<1730&&y>=599&&!(x===886&&y===695)&&y!==653);
      assert.equal(points.length,5,id);
      const [a,b,c,...rest]=points;
      const diff=p=>p.map((v,i)=>v-a[i]);
      const [x,y,z]=diff(b),[u,v,w]=diff(c);
      const n=[y*w-z*v,z*u-x*w,x*v-y*u];
      for(const p of rest){
        const distance=Math.abs(diff(p).reduce((sum,d,i)=>sum+d*n[i],0))/Math.hypot(...n);
        assert.ok(distance<.01,id+' wing deviation '+distance+' mm');
      }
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

test('E92 deck runs from the base of the glass to a rolled edge above the plate recess',()=>{
  // The traced 335i lid is almost vertical down to the upper plate lip.
  // The M3 uses its own pressing to receive the detachable factory spoiler.
  for(const id of ['e92325i','e92330i','e92335i','e92335d','e92m3']){
    const {mesh}=CAR_SHAPES[id];
    const centre=[...new Set(mesh.paint)].map(i=>mesh.xyz.slice(i*3,i*3+3))
      .filter(([x,,z])=>!x&&z<-1600);
    const station=(y,z)=>assert.ok(centre.some(([,h,d])=>Math.abs(h-y)<4&&Math.abs(d-z)<4),
      id+' missing station '+[y,z]);
    const m=id==='e92m3';
    station(m?1048:1066,-1921);
    station(m?1006:1017,m?-2363:-2321);
    station(m?962:981,m?-2367:-2347);
    station(m?869:875,m?-2353:-2345);
    station(722,m?-2290:-2282);
    for(const side of [1,-1]){
      const corners=lens(id,'glass',side);
      assert.ok(corners.some(([x,,z])=>Math.abs(x-614)<8&&Math.abs(z+1677)<8),id+' C-pillar return');
    }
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
    const bumper=station(369,575),lip=station(342,652),seat=station(342,642);
    assert.ok(bumper&&lip&&seat,id+' loading edge');
    assert.ok(bumper[2]+40<lip[2]&&lip[2]<seat[2],id+' recessed shut line');
    assert.ok(points.some(([x,y,z])=>x>390&&x<420&&y===665&&z<-2250),id+' lid corner');
    assert.ok(station(284,696)[2]>lip[2]+25,id+' plate recess');
  }
});
