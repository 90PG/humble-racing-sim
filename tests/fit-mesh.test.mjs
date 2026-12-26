import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GameContext,CAR_ORDER,CAR_SHAPES} from '../src/js/application/runtime.mjs';
import {bindThree} from '../src/js/presentation/three-renderer/three-context.mjs';
import {createCarObject} from '../src/js/presentation/three-renderer/car-object.mjs';

const source=readFileSync(new URL('../src/vendor/three.js',import.meta.url),'utf8');
const T=new Function('window',source+';return window.THREE')({});
bindThree(T);
const game=new GameContext();
game.scene=new T.Scene();
const {CAR_SPECS,resetPowertrain}=game.simulation;
const {makeCar}=createCarObject({
  game,settings:game.settings,CAR_ORDER,CAR_SPECS,resetPowertrain,
  carColorOf:(id,part)=>part==='rim'?CAR_SHAPES[id].rimColor:CAR_SPECS[id].paintColor,
  contactShadow:()=>new T.Texture()
});

// Intersect the actual triangle edges with a station in millimetres.
// Reading both ends of a section catches projecting corners between vertices.
const X=0,Y=1,Z=2;
function section(id,parts,along,across){
  const {mesh}=CAR_SHAPES[id],{xyz}=mesh,edges=[];
  for(const key of parts){
    const indices=mesh[key];
    for(let i=0;i<indices.length;i++){
      const a=3*indices[i],b=3*indices[i%3===2?i-2:i+1];
      if(xyz[a+along]!==xyz[b+along]){
        edges.push([xyz[a+along],xyz[a+across],xyz[b+along],xyz[b+across]]);
      }
    }
  }
  return station=>{
    const hits=[];
    for(const [u,a,v,b] of edges){
      if((station-u)*(station-v)<=0)hits.push(a+(b-a)*(station-u)/(v-u));
    }
    assert.ok(hits.length,id+' empty section at '+station);
    return hits;
  };
}

// Upper stroke of Honda's side elevations (GD 2004, GE 2007), calibrated
// by wheelbase. Sample every 50 mm from the grille towards the roof.
const profiles={
  fit01:[1850,[657,702,739,772,801,827,852,873,893,912,929,936,927,949,975,1004,
    1030,1058,1085,1113,1140,1167,1195,1222,1249,1276,1302,1326,1351,1375,1394]],
  fit08:[1900,[741,782,816,847,875,900,923,944,964,966,975,985,981,1006,1032,1062,
    1091,1120,1147,1175,1201,1226,1253,1277,1300,1322,1344,1365,1384,1403,1418,1434]]
};
for(const [id,[nose,heights]] of Object.entries(profiles)){
  test(id+' bonnet, wiper tray and windscreen follow the side elevation',()=>{
    // A high wing or lamp can hide the bonnet in profile even if its
    // centreline follows the drawing.
    const cut=section(id,['paint','head','trim','glass','frame','roof'],Z,Y);
    for(const [i,height] of heights.entries()){
      const z=nose-50*i,top=Math.max(...cut(z));
      assert.ok(Math.abs(top-height)<13,id+' at Z='+z+' expected '+height+', got '+top);
    }
  });
}

test('GE8 bonnet shading follows the crown without smoothing across the two ridges',()=>{
  const {mesh:{paint,xyz},paintNormals:n}=CAR_SHAPES.fit08;
  const corners=new Set(),atCrown=new Map();
  for(let i=0;i<n.length;i+=4){
    const corner=n[i],v=paint[corner],normal=n.slice(i+1,i+4);
    assert.ok(!corners.has(corner)&&xyz[3*v+1]>=756&&xyz[3*v+2]>=1202);
    corners.add(corner);
    assert.ok(Math.abs(Math.hypot(...normal)-1)<1e-6);
    if(Math.abs(xyz[3*v])===278){
      const key=[v,Math.abs(normal[0])>.01].join();
      if(atCrown.has(key))assert.deepEqual(normal,atCrown.get(key));
      atCrown.set(key,normal);
    }
  }
  assert.equal(corners.size,17*3);
  assert.equal(atCrown.size,4);
});

test('GD3 headlamp follows both strokes to the pointed end of the bonnet seam',()=>{
  // Side elevation, Z=1820..1420 every 20 mm. The top edge follows
  // the lower of the two parallel strokes where the bonnet seam opens.
  const upper=[623,641,657,673,689,704,718,731,745,755,766,777,786,795,803,810,812,817,824,829,836];
  const lower=[595,597,599,602,604,607,609,613,616,618,621,624,628,639,651,668,684,710,741,779,816];
  const contour=section('fit01',['head'],Z,Y);
  for(const [i,y] of upper.entries()){
    const z=1820-20*i,heights=contour(z);
    // The tiny rounded inner corner is a single bevel in the mesh.
    assert.ok(Math.abs(Math.max(...heights)-y)<(i<2?10:5),'lamp brow at Z='+z);
    assert.ok(Math.abs(Math.min(...heights)-lower[i])<6,'lamp base at Z='+z);
  }
  const {head,xyz}=CAR_SHAPES.fit01.mesh;
  const tip=Math.min(...Array.from(head,i=>xyz[3*i+Z]));
  assert.ok(Math.abs(tip-1407)<5,'lamp must meet the wing at the bonnet seam');
});

test('GD3 roof follows the side drawing through the spoiler and the bumper rises behind the tyre',()=>{
  const roof=section('fit01',['roof'],Z,Y),body=section('fit01',['paint'],Z,Y);
  // The published side view omits the short aerial on the 1.5W.
  const spans=[
    [300,[1410,1422,1433,1439,1445,1450,1455,1460,1463,1466,1468,1471,1473,1475,1477,
      1477,1476,1475,1474,1473,1473,1471,1470,1468,1467,1465,1462,1460,1456]],
    [-1200,[1448,1444,1439,1433,1428,1423,1417,1409]]
  ];
  for(const [start,heights] of spans)for(const [i,y] of heights.entries()){
    const z=start-i*50,top=Math.max(...roof(z));
    assert.ok(Math.abs(top-y)<13,'GD3 roof at Z='+z+' expected '+y+', got '+top);
  }
  const foot=Math.min(...body(-1600)),heel=Math.min(...body(-1850));
  assert.ok(foot>200&&foot<230&&heel-foot>45&&heel-foot<75,'GD3 rear bumper lower edge');
});

test('GE8 plan view wraps the bumper corners and narrows the glass over the rear seats',()=>{
  const outline=section('fit08',['paint'],X,Z),glass=section('fit08',['glass'],Z,X);
  // [half-width, nose, rear] on the 3900 mm GE reference. The RS extends
  // 15 mm ahead and 5 mm behind it. Keep the wheelbase and centre fixed.
  const stations=[[200,1999,1878],[350,1975,1863],[450,1936,1848],[520,1892,1834],
    [600,1837,1812],[650,1811,1791],[700,1780,1751],[740,1748,1716],[780,1705,1666]];
  for(const side of [-1,1]){
    for(const [x,nose,rear] of stations){
      const ends=outline(side*x);
      assert.ok(Math.abs(Math.max(...ends)-(nose+15))<23,'GE8 nose at X='+side*x);
      assert.ok(Math.abs(Math.min(...ends)+(rear+5))<23,'GE8 bumper at X='+side*x);
    }
    for(const [z,x] of [[-350,583],[-700,573],[-1000,565]]){
      const rail=Math.min(...glass(z).map(p=>p*side).filter(p=>p>0));
      assert.ok(Math.abs(rail-x)<25,'GE8 side glass at Z='+z+' got '+rail);
    }
  }
});

test('GE8 headlamps wrap around the outer lens in plan',()=>{
  // X, bonnet edge and bumper edge traced from the GE plan, in mm.
  const lamp=section('fit08',['head'],X,Z);
  const cuts=[[450,1830,1873],[500,1740,1842],[550,1651,1806],[600,1560,1768],
    [650,1457,1730],[675,1420,1707],[700,1386,1686],[720,1379,1665],
    [750,1394,1632],[765,1413,1608],[780,1467,1564]];
  for(const side of [-1,1])for(const [x,inner,outer] of cuts){
    const z=lamp(side*x);
    assert.ok(Math.abs(Math.min(...z)-inner)<19,'GE8 lamp inner edge at X='+side*x);
    assert.ok(Math.abs(Math.max(...z)-outer)<21,'GE8 lamp outer edge at X='+side*x);
  }
});

test('GE8 side glass follows the rising sill and rounded rear corner',()=>{
  // Heights from the Honda side drawing, referenced to the axle midpoint.
  const glass=section('fit08',['glass'],Z,Y);
  for(const [distance,height] of [[600,1042],[900,1067],[1080,1089],
    [1200,1117],[1300,1145],[1350,1164],[1390,1200],[1405,1260]]){
    const sill=Math.min(...glass(-distance));
    assert.ok(Math.abs(sill-height)<12,'GE8 sill at Z=-'+distance+' got '+sill);
  }
});

test('GE8 rear outline follows the pillars from the lamp to the roof',()=>{
  // Rear drawing, 298 px across 1695 mm. Include the side glass and roof
  // because either can project past the pillar in a straight rear view.
  const outline=section('fit08',['frame','glass','roof','paint'],Y,X);
  for(const [h,x] of [[1100,720],[1200,680],[1300,635],[1400,590]]){
    const hits=outline(h);
    for(const side of [-1,1]){
      const edge=Math.max(...hits.map(u=>side*u));
      assert.ok(Math.abs(edge-x)<16,'GE8 rear outline at Y='+h+' got '+edge);
    }
  }
});

test('GE8 tail lights point forward at the waist and follow the lower hatch',()=>{
  // Height and distance behind the axle midpoint in the side elevation.
  const lamp=section('fit08',['tail'],Y,Z);
  for(const [h,tip] of [[800,1764],[820,1712],[840,1665],[860,1615],[900,1564],
    [940,1515],[980,1483],[1000,1470],[1020,1491],[1040,1524],[1060,1555],[1080,1599]]){
    assert.ok(Math.abs(Math.max(...lamp(h))+tip)<28,'GE8 lamp silhouette at Y='+h);
  }
});

test('GD3 and GE8 mirror caps follow the plan drawing independently of body width',()=>{
  // Stations in plan: transverse distance, trailing edge, leading edge.
  for(const [id,stations] of [
    ['fit01',[[850,575,685],[900,559,657],[930,551,625]]],
    ['fit08',[[850,657,760],[900,641,745],[950,624,720],[980,614,699],[1000,608,679]]]
  ]){
    const cut=section(id,['housing','mirror'],X,Z);
    for(const side of [-1,1])for(const [x,back,front] of stations){
      const edges=cut(side*x);
      assert.ok(Math.abs(Math.min(...edges)-back)<15&&Math.abs(Math.max(...edges)-front)<15,
        id+' mirror at X='+side*x);
    }
  }
});

// Rounded envelope at each horizontal cut, in mm. Use the complete lens
// outline, including the upright GK reflector and the GS tailgate section.
// [height, inner X, outer X, near |Z|, far |Z|] from the revised shapes.
const cuts={
  fit01:{
    // The outer corner turns back towards the wheel at the top of the GD lamp.
    head:[[620,460,745,1625,1805],[700,505,775,1490,1725],[750,565,750,1455,1650],
          [800,610,725,1430,1545],[830,675,700,1410,1440]],
    tail:[[760,545,755,1600,1785],[890,580,770,1570,1765],[1020,635,720,1570,1680]],
    plate:[790,372,54]
  },
  fit08:{
    head:[[705,445,695,1655,1810],[755,485,790,1525,1735],[815,540,785,1465,1640]],
    // The GE rear view is centred at u=189 with 298 pixels across the body.
    // Sample the lens return below the shoulder separately from its forward tip.
    tail:[[790,500,645,1760,1810],[930,530,755,1525,1785],[995,545,740,1475,1770],[1020,555,715,1505,1765]],
    plate:[825,380,52]
  },
  fit14:{
    head:[[680,460,610,1835,1915],[730,375,790,1595,1880],[789,510,785,1525,1765]],
    tail:[[860,560,685,1770,1830],[1010,610,780,1540,1785],
      [1120,595,700,1605,1750],[1280,530,600,1630,1690]],
    plate:[865,435,57]
  },
  fit20:{
    head:[[705,410,785,1620,1930],[755,445,785,1570,1865],[815,510,790,1510,1775]],
    tail:[[930,425,735,1610,1835],[1000,355,770,1560,1845],[1070,430,740,1580,1820]],
    plate:[785,298,44]
  }
};

for(const [id,{head,tail,plate}] of Object.entries(cuts)){
  const car=makeCar(id,true),{shell}=car.models[id];
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  function first(x,y,z,dx,dz){
    ray.set(new T.Vector3(x,y,z).multiplyScalar(.001),new T.Vector3(dx,0,dz));
    return ray.intersectObject(shell,true)[0];
  }

  test(id+' preserves the visible front and rear lamp sections on both flanks',()=>{
    for(const side of [-1,1])for(const end of [1,-1]){
      const lamp=end===1?shell.userData.headlamps.head:car.tail;
      for(const [y,x1,x2,z1,z2] of end===1?head:tail){
        for(const [axis,a,b] of [['x',x1,x2],['z',z1,z2]]){
          const visible=[];
          for(let d=a-40;d<=b+40;d+=5){
            const hit=axis==='x'?first(side*d,y,end*2500,0,-end):first(side*1500,y,end*d,-side,0);
            if(hit?.object.material===lamp)visible.push(d);
          }
          const label=[id,side,end,y,axis].join(' ');
          assert.ok(Math.abs(visible[0]-a)<=15&&Math.abs(visible.at(-1)-b)<=15,
            label+' expected '+a+'..'+b+', got '+visible[0]+'..'+visible.at(-1));
          assert.equal(visible.length,(visible.at(-1)-visible[0])/5+1,label+' broken lens');
        }
      }
    }
  });

  if(id==='fit01'||id==='fit08')test(id+' wings, windscreen pillars and rear quarters have no diagonal creases',()=>{
    for(const side of [-1,1]){
      // Sample visible paint on opposite sides of each former diagonal.
      function flat(points,end=-1){
        const hits=points.map(([d,y])=>first(1500*side,y,end*d,-side,0));
        for(const hit of hits){
          assert.ok(hit?.object.material===car.models[id].paint,'expected paint at '+points);
          assert.ok(hit.face.normal.dot(hits[0].face.normal)>.99999,'split face at '+points);
        }
      }
      // Stay on the wing behind the lamp fold, which starts earlier on GD3.
      flat(id==='fit01'?[[1100,797],[1335,780],[1350,770]]:[[1100,797],[1375,780],[1410,770]],1);
      flat(id==='fit01'?[[1100,900],[620,1180],[320,1372]]:[[1100,1003],[620,1245],[320,1395]],1);
      flat([[1460,1330],[1510,1240],[1530,1140],[1580,1175]]);
      if(id==='fit08'){
        // The lamp pressing now begins at Z=-1383 near the waist.
        flat([[1000,970],[1355,976],[1375,981]]);
        flat([[1505,820],[1560,755],[1610,590],[1650,565],[1710,610]]);
        flat([[1760,350],[1815,340],[1840,340]]);
      }else{
        flat([[1000,900],[1390,920],[1420,935]]);
        flat([[1510,1240],[1490,978],[1520,955]]);
      }
    }
  });

  if(id==='fit08')test('GE8 rear quarters taper above the arch and below the bumper ledge',()=>{
    // Measure the painted shell separately from the tyres, which obscure
    // the lower corners in a rear silhouette. Z=-1610 clears the wheel tub.
    const width=section(id,['paint'],Y,X);
    for(const side of [-1,1]){
      const edge=y=>Math.max(...width(y).map(x=>side*x));
      assert.ok(edge(800)>842 && edge(1000)<790,'rear shoulder at the tail light');
      const corner=y=>{
        const hit=first(1500*side,y,-1610,-side,0);
        assert.equal(hit?.object.material,car.models[id].paint);
        return side*hit.point.x*1000;
      };
      assert.ok(corner(510)>790 && corner(510)<810,'bumper ledge');
      assert.ok(corner(270)<730 && corner(510)-corner(270)>65,'lower bumper return');
    }
  });

  if(id==='fit08')test('GE8 rear glass extends to the forward corner above each lamp',()=>{
    const glass=first(0,1200,-2500,0,1).object;
    assert.ok(glass!==shell.children[0]);
    for(const side of [-1,1]){
      for(const [h,edge] of [[1120,1633],[1200,1606],[1280,1581],[1360,1543]]){
        const at=z=>first(side*1500,h,-z,-side,0).object;
        assert.ok(at(edge+16)===glass&&at(edge-16)!==glass,'GE8 rear pillar at Y='+h);
      }
      const above=(x,z)=>{
        ray.set(new T.Vector3(side*x/1000,2,-z/1000),new T.Vector3(0,-1,0));
        return ray.intersectObject(shell,true)[0].object;
      };
      for(const [x,edge] of [[540,1563],[600,1591],[625,1609]]){
        assert.ok(above(x,edge-20)!==glass&&above(x,edge+20)===glass,'GE8 upper seal at X='+side*x);
      }
      assert.ok(above(650,1642)===glass,'GE8 missing glass corner');
    }
  });

  if(id==='fit08')test('GE8 has a bumper ledge and a recessed rear insert between the painted corners',()=>{
    for(const x of [-320,0,320]){
      const rear=y=>first(x,y,-2500,0,1);
      const hatch=rear(560),step=rear(520),lip=rear(415),insert=rear(348);
      const drop=hatch.point.z-step.point.z;
      assert.ok(drop>.045&&drop<.070,'GE8 tailgate step');
      assert.ok(lip.object===shell.children[0]&&insert.object===shell.children[1]);
      assert.ok(insert.point.z-lip.point.z>.015,'GE8 rear trim should sit behind the painted lip');
    }
  });

  if(id==='fit01'){
    test('GD3 glass follows the inner lamp tips under the 1.5W roof spoiler',()=>{
      const rear=(x,y)=>first(x,y,-2500,0,1).object;
      const glass=rear(0,1150);
      assert.ok(glass!==shell.children[0]);
      for(const side of [-1,1]){
        // The seal rises from the flat bottom of the glass beside the lens.
        assert.ok(rear(side*600,1018)===glass&&rear(side*630,1048)===glass,'GD3 short rear glass');
        assert.ok(rear(side*642,1048)===shell.children[0],'GD3 missing painted seam');
        assert.ok(rear(side*662,1048).material===car.tail,'GD3 missing lens tip');
        // The spoiler overhangs the glass and extends beyond its upper corners.
        const edge=first(side*420,1400,-2500,0,1),seal=first(side*420,1360,-2500,0,1);
        assert.ok(seal.object===glass&&seal.distance-edge.distance>.035,'GD3 short roof lip');
        assert.ok(first(side*535,1390,-2500,0,1).point.z < -1.54,'GD3 narrow roof lip');
      }
    });

    test('GD3 tailgate leaves both lamps visible in the rear three-quarter view',()=>{
      for(const side of [-1,1]){
        // Both rear quarters, using the 2004 1.5A photo pose in checks.mjs.
        const eye=new T.Vector3(0,.690,.042).add(new T.Vector3().setFromSphericalCoords(
          10.384,T.MathUtils.degToRad(90.87),T.MathUtils.degToRad(side*131.28)));
        for(const x of [-.625,.625]){
          ray.set(eye,new T.Vector3(x,.835,-1.750).sub(eye).normalize());
          const hit=ray.intersectObject(shell,true)[0];
          assert.ok(hit?.object.material===car.tail&&hit.point.x*x>0,'GD3 lamp hidden at '+[side,x]);
        }
      }
    });

    test('GD3 bumper steps out below the hatch and turns under the car',()=>{
      const panel=(x,y)=>first(x,y,-2500,0,1);
      for(const x of [-330,0,330]){
        const [hatch,lip,belt,heel]=[590,560,480,305].map(y=>-1000*panel(x,y).point.z);
        assert.ok(lip-hatch>30&&lip-hatch<48,'missing hatch step');
        assert.ok(belt-lip>15&&belt-lip<35&&belt-heel>35,'missing lower return');
      }
      for(const side of [-1,1]){
        const normal=panel(side*520,630).face.normal;
        for(const [x,y] of [[640,635],[550,515],[692,510]]){
          assert.ok(panel(side*x,y).face.normal.dot(normal)>.99999,'GD3 diagonal bumper crease');
        }
      }
    });
  }

  if(id==='fit14')test('GK5 rear glass and chrome blade reach both upright lamps',()=>{
    const glass=first(0,1160,-2500,0,1).object;
    const blade=first(0,1020,-2500,0,1).object;
    assert.equal(blade.name,'Metal trim');
    assert.notEqual(glass,shell.children[0]);
    for(const side of [-1,1]){
      assert.equal(first(side*550,1020,-2500,0,1).object,blade);
      assert.equal(first(side*540,1090,-2500,0,1).object,glass);
      assert.equal(first(side*635,1020,-2500,0,1).object.material,car.tail);
    }
  });

  test(id+' rear plate sits inside a recessed painted hatch',()=>{
    const [height,edge,depth]=plate;
    const at=x=>first(x,height,-2500,0,1);
    for(const side of [-1,1]){
      const rim=at(side*edge),base=at(side*181),panel=at(side*90);
      assert.equal(base.object,shell.children[0]);
      assert.equal(rim.object,base.object);
      assert.notEqual(panel.object,base.object);
      assert.ok(Math.abs((base.distance-rim.distance)*1000-depth)<1);
      assert.ok(Math.abs((base.distance-panel.distance)*1000-3)<1);
    }
  });
}
