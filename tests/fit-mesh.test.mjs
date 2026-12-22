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

// Rounded envelope at each horizontal cut, in mm. Use the complete lens
// outline, including the upright GK reflector and the GS tailgate section.
// [height, inner X, outer X, near |Z|, far |Z|] from the revised shapes.
const cuts={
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
