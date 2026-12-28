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
  // The LCI keeps the lower apron but has its own brow and kidneys.
  for(const group of ['paint','grille','metal']){
    const apron=frontFaces('e90',group,0,500);
    assert.ok(apron.length>0);
    assert.deepEqual(frontFaces('e91330i',group,0,500),apron);
  }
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

test('E92 and E93 M3 use the E90 M3 headlamp carriers on both wings',()=>{
  const donor=frontFaces('e90m3','head',0);
  assert.ok(donor.length>0);
  for(const id of ['e92m3','e93m3']){
    assert.deepEqual(frontFaces(id,'head',0),donor);
    assert.deepEqual(CAR_SHAPES[id].headCenter,CAR_SHAPES.e90m3.headCenter);
    assert.deepEqual(CAR_SHAPES[id].frontIndicator,CAR_SHAPES.e90m3.frontIndicator);
  }
});

function lens(id,group,side){
  const {mesh}=CAR_SHAPES[id];
  return [...new Set(mesh[group])].map(i=>mesh.xyz.slice(3*i,3*i+3))
    .map(([x,y,z])=>[side*x,y,z]).filter(([x])=>x>0);
}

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
        assert.equal(rim.length,late?17:16,id+' kidney '+group);
      }
      if(trim==='m3')continue;
      const head=lens(id,'head',side);
      const [x,y]=head.reduce((a,b)=>b[0]<a[0]?b:a);
      assert.ok(Math.abs(x-(late?435:422))<6&&y>605&&y<626,id+' inside headlight corner');
      assert.ok(y-Math.min(...head.map(p=>p[1]))>25,id+' return above the washer');
    }
  }
});
