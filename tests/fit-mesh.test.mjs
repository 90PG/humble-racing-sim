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
    const {mesh}=CAR_SHAPES[id],{xyz}=mesh;
    // Take the whole silhouette. A high wing or lamp can hide the bonnet
    // in profile even when its centreline is exactly on the drawing.
    const edges=[];
    for(const key of ['paint','head','trim','glass','frame','roof']){
      const indices=mesh[key];
      for(let i=0;i<indices.length;i++){
        const a=3*indices[i],b=3*indices[i%3===2?i-2:i+1];
        if(xyz[a+2]!==xyz[b+2])edges.push([xyz[a+2],xyz[a+1],xyz[b+2],xyz[b+1]]);
      }
    }
    for(const [i,height] of heights.entries()){
      const z=nose-50*i;
      let top=-Infinity;
      for(const [z0,h0,z1,h1] of edges){
        if((z-z0)*(z-z1)<=0)top=Math.max(top,h0+(h1-h0)*(z-z0)/(z1-z0));
      }
      assert.ok(Math.abs(top-height)<13,id+' at Z='+z+' expected '+height+', got '+top);
    }
  });
}

// Rounded envelope at each horizontal cut, in mm. Use the complete lens
// outline, including the upright GK reflector and the GS tailgate section.
// [height, inner X, outer X, near |Z|, far |Z|] from the revised shapes.
const cuts={
  fit01:{
    head:[[620,460,745,1625,1805],[750,565,760,1475,1640],[850,660,695,1460,1510]],
    tail:[[760,545,755,1600,1785],[890,580,770,1570,1765],[1020,635,720,1570,1680]],
    plate:[790,372,54]
  },
  fit08:{
    head:[[705,445,695,1655,1810],[755,485,790,1525,1735],[815,540,785,1465,1640]],
    tail:[[790,505,660,1760,1810],[930,540,775,1535,1785],[1020,565,715,1600,1765]],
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

  if(id==='fit01'||id==='fit08')test(id+' rear quarter has no diagonal creases around the lamp',()=>{
    for(const side of [-1,1]){
      // Sample visible paint on opposite sides of each former diagonal.
      const panel=(d,y)=>first(1500*side,y,-d,-side,0);
      function flat(points){
        const hits=points.map(([d,y])=>panel(d,y));
        for(const hit of hits){
          assert.ok(hit?.object.material===car.models[id].paint,'expected paint at '+points);
          assert.ok(hit.face.normal.dot(hits[0].face.normal)>.99999,'split face at '+points);
        }
      }
      flat([[1460,1330],[1510,1240],[1530,1140],[1580,1175]]);
      if(id==='fit08'){
        flat([[1000,970],[1390,976]]);
        flat([[1505,820],[1560,755],[1610,590],[1650,565],[1710,610]]);
        flat([[1760,350],[1815,340],[1840,340]]);
      }else{
        flat([[1000,900],[1390,920],[1420,935]]);
        flat([[1510,1240],[1490,978],[1520,955]]);
      }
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
