import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GameContext,CAR_SHAPES} from '../src/js/application/runtime.mjs';
import {bindThree} from '../src/js/presentation/three-renderer/three-context.mjs';
import {buildCarCabin,buildUtilityShell} from '../src/js/presentation/three-renderer/car-body.mjs';

const three=readFileSync(new URL('../src/vendor/three.js',import.meta.url),'utf8');
const T=new Function('window',three+';return window.THREE')({});
bindThree(T);
const game=new GameContext();

// Once a curved windscreen has interior points, some of its triangles can lie
// entirely on one side of the car. Exclude the complete centre-crossing panes.
// Follow smooth joins only to keep shared pillar edges separate.
function windscreenVertices(p,n){
  const key=i=>[p.getX(i),p.getY(i),p.getZ(i),n.getX(i),n.getY(i),n.getZ(i)].join(',');
  const connected=new Set();
  // A broad centre section can span x=0 without a vertex on the centreline.
  for(let i=0;i<p.count;i+=3){
    const x=[p.getX(i),p.getX(i+1),p.getX(i+2)];
    if(Math.min(...x)<=0&&Math.max(...x)>=0)connected.add(key(i));
  }
  let size;
  do{
    size=connected.size;
    for(let i=0;i<p.count;i+=3){
      const face=[key(i),key(i+1),key(i+2)];
      if(face.some(k=>connected.has(k)))for(const k of face)connected.add(k);
    }
  }while(size!==connected.size);
  return i=>connected.has(key(i));
}

// On the FL5 the dark quarter panel belongs to the shell trim batch.
// Include its actual signed area in the cabin seam check, once per side.
function fl5Garnish({xyz,trim},side){
  const tip=trim.findIndex(i=>side*xyz[3*i]>600&&xyz[3*i+1]===1048&&xyz[3*i+2]===-1676);
  assert.ok(tip>=0,'FL5 rear pillar tip');
  const start=tip-tip%3;
  return trim.slice(start,start+3);
}

test('each closed cabin has a single glass panel covering each full side window',()=>{
  const roof=new T.MeshBasicMaterial(),glass=new T.MeshBasicMaterial(),paint=new T.MeshBasicMaterial();
  for(const [type,shape] of Object.entries(CAR_SHAPES)){
    if(shape.cockpit)continue;
    const cabin=new T.Group();
    // Use the same cabin mesh as makeCar. Utility bodies build the glass with the shell.
    if(shape.tailgate)buildUtilityShell(cabin,shape,game.simulation.CAR_SPECS[type],null,null,roof,glass);
    else buildCarCabin(cabin,shape,roof,glass,paint);
    const outline=(shape.sideGlass??shape.roofline).slice();
    if(shape.rearPillar!=null){
      const [z,y]=outline[0],[back,height]=outline.pop();
      outline.push([shape.rearPillar,y+(height-y)*(shape.rearPillar-z)/(back-z)]);
    }
    const area=Math.abs(T.ShapeUtils.area(outline.map(([z,y])=>new T.Vector2(z,y))));
    for(const side of [-1,1]){
      let covered=0,frame=0,frameSigned=0;
      for(const mesh of cabin.children){
        if(mesh.material!==glass&&mesh.material!==roof&&mesh.material!==paint)continue;
        // On imported shells the frame is painted separately. Off-centre
        // roof triangles can project across the side without being a pillar.
        if(shape.mesh&&mesh.material===roof&&mesh.name!=='Hardtop sides')continue;
        const p=mesh.geometry.attributes.position;
        const screen=(shape.glassCurve||shape.mesh)&&mesh.material===glass?windscreenVertices(p,mesh.geometry.attributes.normal):null;
        for(let i=0;i<p.count;i+=3){
          if(screen?.(i))continue;
          if(![i,i+1,i+2].every(j=>side*p.getX(j)>0))continue;
          if(shape.tailgate){
            // Only the outer roof edge borders the window. The bevel turns inwards.
            const [[y0,w0],[y1,w1]]=shape.cabin;
            const onSide=j=>Math.abs(side*p.getX(j)-w0-(w1-w0)*(p.getY(j)-y0)/(y1-y0))<1e-5;
            if(![i,i+1,i+2].every(onSide))continue;
          }
          const yz=[i,i+1,i+2].map(j=>new T.Vector2(p.getZ(j),p.getY(j)));
          if(mesh.material===glass)covered+=Math.abs(T.ShapeUtils.area(yz));
          else{const signed=T.ShapeUtils.area(yz);frame+=Math.abs(signed);frameSigned+=signed;}
        }
      }
      if(type==='fl5'){
        const {xyz}=shape.mesh;
        const insert=fl5Garnish(shape.mesh,side);
        frameSigned+=T.ShapeUtils.area(insert.map(i=>new T.Vector2(xyz[3*i+2]/1000,xyz[3*i+1]/1000)));
      }
      assert.ok(area>0&&Math.abs(covered-area)<1e-5,type+' side '+side);
      const total=Math.abs(T.ShapeUtils.area(shape.roofline.map(([z,y,,,drop=0])=>new T.Vector2(z,shape.tailgate?y-drop:y))));
      assert.ok(Math.abs(covered+Math.abs(frameSigned)-total)<1e-5,type+' unbroken cabin '+side);
    }
  }
});

function glazing(shape){
  const cabin=new T.Group();
  const glass=new T.MeshBasicMaterial(),roof=new T.MeshBasicMaterial();
  buildCarCabin(cabin,shape,roof,glass,new T.MeshBasicMaterial());
  return cabin.children.find(m=>m.material===glass);
}

test('E46 coupe side glass follows the low sill and carries past the rear hub',()=>{
  // Side elevations in the 2002 and 2004 coupe manuals. In mm, measured
  // aft of the axle midpoint, then lower and upper edges above the road.
  const cuts=[[350,925,1305],[950,940,1255],[1250,955,1130]];
  for(const id of ['e46330ci','e46330cd']){
    const pane=glazing(CAR_SHAPES[id]);
    for(const side of [-1,1]){
      const ray=new T.Raycaster();
      const hit=(aft,h)=>{
        ray.set(new T.Vector3(side*2,h/1000,-aft/1000),new T.Vector3(-side,0,0));
        return ray.intersectObject(pane).some(p=>side*p.point.x>.55);
      };
      for(const [aft,low,high] of cuts){
        for(const [h,inside] of [[low-16,false],[low+16,true],[high-16,true],[high+16,false]]){
          assert.equal(hit(aft,h),inside,id+' window at '+[side,aft,h]);
        }
      }
      assert.ok(hit(1363,1030)&&!hit(1363,975),id+' lower rear corner');
    }
  }
});

for(const id of ['hybrid12','nhw20','liftback10','city13','zc31s','zc32s','zc33s','fit01','fit08','fit14','fit20','dc2r96','dc2','db8r96','db8','dc5','dc5raunz','dc5fl','dc5is','dc5s','dc5saunz','ek9','ep3','ep3fl','fd2','fl5','sq7','x7g07','e46330ci','e46330cd','cayman98727','cayman987','grs184','majesta04','taycan','f60jcw','ef8','ef9','eg6','broncoraptor','utility16','crv','prado14','x6mf96','m3g80','e82135i','e87120i','gt86','gr86','gt93','r32','sport95','r34','r35','c6z06','a3rally','vipervx',...Object.keys(CAR_SHAPES).filter(id=>id.startsWith('rx8')),'gryaris','gtir','evo3','evo5','evo6','gti7','golf7r','focusrs','gc8sti','gc8wrx','gc8r','wrxsti','wrx','e90','e90323','e90m3','e91325i','e91330i','e91335i','e92325i','e92330i','e92335i','e92335d','e92m3','f45tourer','f458italia','f458speciale'])test(id+' has continuous reflections within each pane',()=>{
  const {position:p,normal:n}=glazing(CAR_SHAPES[id]).geometry.attributes;
  const screen=windscreenVertices(p,n);
  const normals=new Map();
  for(let i=0;i<p.count;i++){
    const key=[screen(i),p.getX(i),p.getY(i),p.getZ(i)].join(',');
    const normal=new T.Vector3().fromBufferAttribute(n,i);
    assert.ok(Math.abs(normal.length()-1)<1e-5);
    if(normals.has(key))assert.ok(normal.dot(normals.get(key))>.99999,'split reflection at '+key);
    normals.set(key,normal);
  }
});

function glassProbe(id){
  const pane=glazing(CAR_SHAPES[id]);
  return (origin,direction)=>{
    const hit=new T.Raycaster(new T.Vector3(...origin),new T.Vector3(...direction)).intersectObject(pane)[0];
    assert.ok(hit,'missing glass at '+origin);
    return hit.point;
  };
}

test('FL5 side glass rises over the rear door and stops before the black C-pillar garnish',()=>{
  const {fl5}=CAR_SHAPES;
  const pane=glazing(fl5),ray=new T.Raycaster();
  // Intersections with the upper and lower outlines in the side elevation (mm).
  const cuts=[[0,952,1327],[-680,960,1317],[-960,963,1273],[-1240,975,1198],[-1400,1022,1143]];
  for(const side of [-1,1]){
    const glazed=(z,h)=>{
      ray.set(new T.Vector3(side*2,h/1000,z/1000),new T.Vector3(-side,0,0));
      return ray.intersectObject(pane).length>0;
    };
    for(const [z,low,high] of cuts){
      assert.ok(!glazed(z,low-6)&&glazed(z,low+6),'FL5 sill '+[side,z]);
      assert.ok(glazed(z,high-6)&&!glazed(z,high+6),'FL5 arch '+[side,z]);
    }
    assert.ok(glazed(-1460,1060)&&!glazed(-1560,1060));
    // The garnish shares the two rear glass vertices and the pillar tip.
    // A second painted triangle under it would recreate the old overlap.
    const {xyz,frame,glass,accent}=fl5.mesh;
    const insert=fl5Garnish(fl5.mesh,side);
    assert.equal(insert.filter(i=>glass.includes(i)).length,2);
    assert.ok(!accent.some(i=>xyz[3*i+1]===1048&&xyz[3*i+2]===-1676));
    for(let i=0;i<frame.length;i+=3)assert.ok(!frame.slice(i,i+3).every(j=>insert.includes(j)));
  }
});

test('BNR32 windscreens stop at the painted pillars and the side glass meets the roof rail flush',()=>{
  const cabin=new T.Group(),glass=new T.MeshBasicMaterial(),paint=new T.MeshBasicMaterial();
  buildCarCabin(cabin,CAR_SHAPES.r32,new T.MeshBasicMaterial(),glass,paint);
  const ray=new T.Raycaster();
  function hit(origin,direction,material){
    ray.set(new T.Vector3(...origin),new T.Vector3(...direction));
    const first=ray.intersectObjects(cabin.children)[0];
    assert.ok(first?.object.material===material,'BNR32 '+(material===glass?'glass':'frame')+' at '+origin);
    return first;
  }
  for(const side of [-1,1]){
    // Bracket the glass edges in the front and rear elevations, in metres.
    for(const [y,front,rear] of [[1,.666,.638],[1.10,.620,.590],[1.23,.546,.509]]){
      for(const [end,x] of [[1,front],[-1,rear]]){
        hit([side*(x-.012),y,end*3],[0,0,-end],glass);
        hit([side*(x+.012),y,end*3],[0,0,-end],paint);
      }
    }
    for(const z of [-.15,-.60]){
      const pane=hit([side*2,1.24,z],[-side,0,0],glass);
      const rail=hit([side*2,1.28,z],[-side,0,0],paint);
      assert.ok(pane.face.normal.dot(rail.face.normal)>.9999,'BNR32 upper window crease '+[side,z]);
    }
  }
});

test('EP3 windscreen spans the centre and sweeps back towards both A-pillars',()=>{
  const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
  for(const id of ['ep3','ep3fl']){
    const pane=glazing(CAR_SHAPES[id]);
    const glassAt=(x,z)=>{
      ray.set(new T.Vector3(x,2,z),down);
      return ray.intersectObject(pane).length>0;
    };
    // Bracket the glass edges in plan, clear of the wiper outlines in
    // the three-door drawing. Both edges have a broad central section.
    for(const side of [-1,1]){
      for(const [x,z] of [[0,1.091],[.145,1.091],[.32,1.078],[.48,1.064],[.62,1.021]]){
        assert.ok(glassAt(side*x,z-.005)&&!glassAt(side*x,z+.005),id+' cowl '+side*x);
      }
      for(const [x,z] of [[0,.292],[.18,.292],[.40,.267],[.50,.254]]){
        assert.ok(glassAt(side*x,z+.005)&&!glassAt(side*x,z-.005),id+' header '+side*x);
      }
    }
  }
});

test('SQ7 glazing bows outward across both seats and along each side',()=>{
  const seen=glassProbe('sq7');
  function crown(at,a,b,min,max){
    const rise=at((a+b)/2)-(at(a)+at(b))/2;
    assert.ok(rise>min&&rise<max,'SQ7 pane bow '+[a,b,rise]);
  }
  for(const x of [-.45,-.25,0,.25,.45]){
    crown(z=>seen([x,2,z],[0,-1,0]).y,.50,1.08,.010,.022);
    crown(y=>-seen([x,y,-3],[0,0,1]).z,1.25,1.52,.007,.018);
  }
  for(const side of [-1,1])for(const z of [.2,0,-.4,-.8,-1.2,-1.4]){
    crown(y=>side*seen([side*2,y,z],[-side,0,0]).x,1.23,1.53,.006,.024);
  }
});

for(const id of ['cayman98727','cayman987'])test(id+' glass bows between the roof and sill on all four panes',()=>{
  const seen=glassProbe(id);
  function crown(at,a,b,min,max){
    const rise=at((a+b)/2)-(at(a)+at(b))/2;
    assert.ok(rise>min&&rise<max,'987 glass crown '+[a,b,rise]);
  }
  for(const x of [-.4,-.3,-.15,0,.15,.3,.4]){
    const height=z=>seen([x,2,z],[0,-1,0]).y;
    crown(height,.29,.80,.009,.020);
    crown(height,-1.30,-.79,.009,.020);
  }
  for(const side of [-1,1])for(const z of [-.65,-.48,-.20,0]){
    crown(y=>side*seen([side*2,y,z],[-side,0,0]).x,.92,1.12,.004,.013);
  }
});

test('GRS184 glass curves across both seats and along both doors',()=>{
  const seen=glassProbe('grs184');
  const rise=(at,a,b)=>at((a+b)/2)-(at(a)+at(b))/2;
  for(const x of [-.5,-.4,-.2,0,.2,.4,.5]){
    const y=z=>seen([x,2,z],[0,-1,0]).y;
    const front=rise(y,.265,.895),rear=rise(y,-2.03,-1.4);
    assert.ok(front>.012&&front<.032,'GRS184 windscreen at '+x);
    assert.ok(rear>.015&&rear<.040,'GRS184 backlight at '+x);
  }
  for(const side of [-1,1])for(const z of [.2,0,-.3,-.6,-.9]){
    const bow=rise(y=>side*seen([side*2,y,z],[-side,0,0]).x,1.03,1.26);
    assert.ok(bow>.006&&bow<.016,'GRS184 side glass at '+[side,z]);
  }
});

test('NHP10 glazing bows out across both seats and the rear doors',()=>{
  const seen=glassProbe('hybrid12');
  const crown=(at,a,b)=>at((a+b)/2)-(at(a)+at(b))/2;
  for(const x of [-.4,-.2,0,.2,.4]){
    const front=crown(z=>seen([x,2,z],[0,-1,0]).y,.393,1.115);
    const rear=crown(y=>-seen([x,y,-3],[0,0,1]).z,1.035,1.22);
    assert.ok(front>.008&&front<.035,'Aqua windscreen at '+x);
    assert.ok(rear>.005&&rear<.025,'Aqua backlight at '+x);
  }
  for(const side of [-1,1])for(const z of [.2,-.25,-.6,-.85]){
    const sideGlass=crown(y=>side*seen([side*2,y,z],[-side,0,0]).x,.99-.078*z,1.285);
    assert.ok(sideGlass>.005&&sideGlass<.02,'Aqua side glass at '+[side,z]);
  }
});

for(const id of ['e82135i','e87120i'])test(id+' side windows and both screens bow out across the cabin',()=>{
  const seen=glassProbe(id),coupe=id==='e82135i';
  for(const side of [-1,1])for(const z of [0,-.46,-.9]){
    const x=y=>side*seen([side*2,y,z],[-side,0,0]).x;
    const low=coupe?1.04:1.025,high=1.275;
    const crown=x((low+high)/2)-(x(low)+x(high))/2;
    assert.ok(crown>.005&&crown<.02,id+' door glass at '+[side,z]);
  }
  // A single raised centre can leave the glass concave in front of either seat.
  // Follow the offset upper and lower edges of the two different rear windows.
  for(const x of [-.4,-.2,0,.2,.4]){
    const front=x===0?[.25,.88]:[.235,.82];
    const rear=coupe?(x===0?[-1.78,-1.21]:[-1.72,-1.19]):(x===0?[-2.01,-1.765]:[-1.955,-1.745]);
    const y=z=>seen([x,2,z],[0,-1,0]).y;
    for(const [a,b] of [front,rear]){
      const crown=y((a+b)/2)-(y(a)+y(b))/2;
      assert.ok(crown>.006&&crown<.035,id+' screen at '+[x,a,b,crown]);
    }
  }
});

for(const id of ['gti7','golf7r'])test(id+' glazing bows out between both rows of seats and over each screen',()=>{
  const seen=glassProbe(id),drop=id==='golf7r'?.006:0;
  for(const side of [-1,1])for(const z of [0,-.46,-.9]){
    const x=y=>side*seen([side*2,y-drop,z],[-side,0,0]).x;
    const rise=x(1.15)-(x(1.025)+x(1.275))/2;
    assert.ok(rise>.005&&rise<.02,id+' side glass at '+[side,z,rise]);
  }
  for(const x of [-.4,-.2,0,.2,.4]){
    const y=z=>seen([x,2,z],[0,-1,0]).y;
    for(const [a,b] of [[.36,1.07],[-1.875,-1.685]]){
      const rise=y((a+b)/2)-(y(a)+y(b))/2;
      assert.ok(rise>.005&&rise<.035,id+' screen at '+[x,a,b,rise]);
    }
  }
});

test('F45 glass curves out between the pillars and over both screen centres',()=>{
  const seen=glassProbe('f45tourer');
  for(const side of [-1,1]){
    const x=(y,z)=>side*seen([side*2,y,z],[-side,0,0]).x;
    // At the front door the roof rail descends towards the A-pillar.
    for(const [z,low,high] of [[.13,1.04,1.41],[-.4,1.105,1.44],[-.71,1.105,1.44]]){
      const bow=x((low+high)/2,z)-(x(low,z)+x(high,z))/2;
      assert.ok(bow>.005&&bow<.025,'F45 side crown '+[side,z,bow]);
    }
  }
  for(const [a,b] of [[.41,1.25],[-2.02,-1.72]]){
    const y=z=>seen([0,2,z],[0,-1,0]).y;
    const rise=y((a+b)/2)-(y(a)+y(b))/2;
    assert.ok(rise>.006&&rise<.03,'F45 screen rise '+[a,b,rise]);
  }
});

test('G07 rear screen narrows under the roof lip and follows the tailgate rake',()=>{
  const shape=CAR_SHAPES.x7g07;
  const p=glazing(shape).geometry.attributes.position;
  const rear=[];
  for(let i=0;i<p.count;i++){
    const v=new T.Vector3().fromBufferAttribute(p,i).multiplyScalar(1000);
    if(v.z < -2000)rear.push(v);
  }
  // Half-widths at three heights from rear.png. The edge above the
  // window projects 84 mm farther back on the centreline in side.png.
  for(const [height,width] of [[1320,730],[1600,620],[1680,545]]){
    const cut=[];
    for(let i=0;i<rear.length;i+=3)for(let j=0;j<3;j++){
      const a=rear[i+j],b=rear[i+(j+1)%3];
      if((a.y<height)!==(b.y<height))cut.push(a.clone().lerp(b,(height-a.y)/(b.y-a.y)).x);
    }
    assert.ok(Math.abs(Math.min(...cut)+width)<15 && Math.abs(Math.max(...cut)-width)<15,
      'rear window half-width at '+height+' mm');
  }
  const center=rear.filter(v=>Math.abs(v.x)<1).sort((a,b)=>a.y-b.y);
  const bottom=center[0],top=center.at(-1);
  assert.ok(Math.abs(bottom.y-1292)<10 && Math.abs(top.y-1718)<10);
  assert.ok(Math.abs(top.z-bottom.z-358)<15);
  const lip=Math.min(...shape.mesh.roof.map(i=>shape.mesh.xyz[3*i+2]));
  assert.ok(Math.abs(top.z-lip-84)<15);
});

test('F96 side windows and windscreens bow away from the frame',()=>{
  const seen=glassProbe('x6mf96');
  for(const side of [-1,1]){
    const x=(y,z)=>side*seen([side*2,y,z],[-side,0,0]).x;
    // Calibrated G06 drawing at the B-pillar and rear door, clear of the border.
    for(const [z,low,high] of [[-.4,1.235,1.59],[-1.04,1.273,1.54]]){
      assert.ok(x(low,z)>x(high,z),'side aperture at '+[side,z]);
    }
    for(const z of [-.9,-.4,0]){
      const bottom=z<-.6?1.30:1.25;
      const crown=x((bottom+1.5)/2,z)-(x(bottom,z)+x(1.5,z))/2;
      assert.ok(crown>.005&&crown<.035,'side crown '+[side,z,crown]);
    }
  }
  for(const [front,rear] of [[.375,1.025],[-2.27,-1.64]]){
    const y=z=>seen([0,2,z],[0,-1,0]).y;
    const rise=y((front+rear)/2)-(y(front)+y(rear))/2;
    assert.ok(rise>.007&&rise<.025,'windscreen rise '+rise);
  }
});

// Plan-view samples on the upper side-glass outline in top.png.
// The source is raster artwork. Four pixels allow for its thick outline.
test('VA side glazing matches sampled plan-view edges and bows outside its frame',()=>{
  const samples=[[.506,1.135,73],[.19,1.301,84],[-.038,1.377,88],
    [-.483,1.397,88],[-.83,1.372,86],[-1.04,1.32,82]];
  for(const id of ['wrxsti','wrx']){
    const p=glazing(CAR_SHAPES[id]).geometry.attributes.position;
    for(const side of [-1,1]){
      for(const [z,y,pixel] of samples){
        const vertices=[];
        for(let i=0;i<p.count;i++)if(side*p.getX(i)>0&&Math.abs(p.getZ(i)-z)<1e-5&&Math.abs(p.getY(i)-y)<1e-5)vertices.push(side*p.getX(i));
        assert.ok(vertices.length,id+' missing window station '+z);
        for(const x of vertices)assert.ok(Math.abs(193.5-x*171.708379-pixel)<4,id+' plan-view boundary '+z);
      }
      for(const [z,y] of [[.042,1.164],[-.767,1.220]]){
        const points=[];
        for(let i=0;i<p.count;i++)if(side*p.getX(i)>0&&Math.abs(p.getZ(i)-z)<1e-5&&Math.abs(p.getY(i)-y)<1e-5)points.push(side*p.getX(i));
        const frame=.805-.5*(y-.933)-.01*z+.12*(y-1.067);
        assert.ok(points.length,id+' missing glass crown');
        for(const x of points)assert.ok(x-frame>.005&&x-frame<.03,id+' outward glass crown '+z+' offset '+(x-frame));
      }
    }
  }
});

test('F60 quarter glass sits below the door glass and bows out on both sides',()=>{
  const pane=glazing(CAR_SHAPES.f60jcw),ray=new T.Raycaster();
  for(const side of [-1,1]){
    const glass=(z,y)=>{
      ray.set(new T.Vector3(2*side,y,z),new T.Vector3(-side,0,0));
      return ray.intersectObject(pane)[0]?.point;
    };
    assert.ok(glass(-.85,1.41));
    assert.ok(!glass(-1.31,1.41));
    assert.ok(glass(-1.31,1.36));
    // Horizontal quarter light header and the steeper front edge of the D pillar.
    assert.ok(glass(-1.51,1.36));
    assert.ok(glass(-1.63,1.13));
    assert.ok(!glass(-1.63,1.23));
    assert.ok(!glass(-1.69,1.13));
    for(const z of [-.51,-1.31]){
      const x=y=>side*glass(z,y).x;
      const bow=x(1.24)-(x(1.13)+x(1.35))/2;
      assert.ok(bow>.002&&bow<.015,'side glass bow '+[side,z,bow]);
    }
  }
});

test('Taycan glass bows out across both rows and both windscreens',()=>{
  const seen=glassProbe('taycan');
  function check(at,a,b){
    const bow=at((a+b)/2)-(at(a)+at(b))/2;
    assert.ok(bow>.004&&bow<.025,'Taycan pane crown '+[a,b,bow]);
  }
  for(const side of [-1,1])for(const z of [-.85,-.4,0,.28]){
    check(y=>side*seen([side*2,y,z],[-side,0,0]).x,1.01,z>.2?1.17:1.21);
  }
  for(const x of [-.4,-.2,0,.2,.4]){
    const height=z=>seen([x,2,z],[0,-1,0]).y;
    check(height,.45,.98);
    check(height,-1.77,-1.35);
  }
});
