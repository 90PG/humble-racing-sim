import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GameContext,CAR_SHAPES,CAR_ORDER} from '../src/js/application/runtime.mjs';
import {bindThree} from '../src/js/presentation/three-renderer/three-context.mjs';
import {createCarObject} from '../src/js/presentation/three-renderer/car-object.mjs';
const three=readFileSync(new URL('../src/vendor/three.js',import.meta.url),'utf8');
const T=new Function('window',three+';return window.THREE')({});
bindThree(T);

function buildCar(){
  const game=new GameContext();
  game.scene=new T.Scene();
  const {CAR_SPECS,resetPowertrain,applySpec}=game.simulation;
  applySpec('crv');
  const {makeCar}=createCarObject({
    game,settings:game.settings,CAR_ORDER,CAR_SPECS,resetPowertrain,
    carColorOf:(id,part)=>part==='rim'?CAR_SHAPES[id].rimColor:CAR_SPECS[id].paintColor,
    contactShadow:()=>new T.Texture(),
  });
  return makeCar('crv',false);
}

test('each registered vehicle contributes exactly one shell to the body',()=>{
  const car=buildCar();
  const shells=Object.values(car.models).map(model=>model.shell);
  assert.equal(shells.length,CAR_ORDER.length);
  assert.equal(new Set(shells).size,shells.length);
  assert.equal(car.body.children.length,shells.length);
  for(const id of CAR_ORDER){
    assert.equal(car.models[id].shell.parent,car.body,id);
  }
  for(const id of ['crv','s2000','fit20','crv']){
    car.setType(id);
    const model=car.models[id];
    assert.deepEqual(car.body.children.filter(obj=>obj.visible),[model.shell]);
    assert.equal(car.headlamps,model.shell.userData.headlamps);
    assert.ok(model.wheelsGroup.visible);
  }
});

test('CR-V and AP1 retain the complete body and factory wheel centres',()=>{
  const car=buildCar();
  for(const [id,faces,halfBase,frontTrack,rearTrack,frontRadius,rearRadius] of [
    ['crv',540,1.31,1.565,1.565,.36215,.36215],
    ['s2000',666,1.2,1.47,1.51,.31595,.3157]
  ]){
    const {shell,driver,wheels}=car.models[id];
    let tris=0;
    for(const part of shell.children){
      if(part===driver?.group)continue;
      part.traverse(obj=>{
        if(obj.isMesh)tris+=(obj.geometry.index??obj.geometry.attributes.position).count/3;
      });
    }
    assert.equal(tris,faces,id);
    assert.equal(wheels.length,4);
    for(const w of wheels){
      const {x,y,z}=w.pivot.position;
      assert.ok(Math.abs(2*Math.abs(x)-(w.front?frontTrack:rearTrack))<1e-6,id);
      assert.ok(Math.abs(z-(w.front?halfBase:-halfBase))<1e-6,id);
      assert.ok(Math.abs(y-(w.front?frontRadius:rearRadius))<1e-6,id);
    }
  }
});

test('RM4 keeps an open badge, black grille with graphite sides and wraparound lamps',()=>{
  const car=buildCar();
  const {shell,paint}=car.models.crv;
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  const frontHit=(x,y)=>{
    ray.set(new T.Vector3(x,y,3),new T.Vector3(0,0,-1));
    return ray.intersectObjects(shell.children,true)[0];
  };
  const fromFront=(x,y)=>frontHit(x,y).object;
  const {head,center:beamCenter}=shell.userData.headlamps;
  const grille=fromFront(0,.785),wing=fromFront(.46,.86),rim=fromFront(0,.834);
  assert.notEqual(grille,rim);
  assert.equal(grille.material.color.getHex(),0x0b1016);
  assert.equal(wing.material.color.getHex(),0x3c3c42);
  for(const side of [-1,1]){
    // No logo or bars. The graphite sides narrow into the lower corners.
    for(const x of [0,.02,.04])for(const y of [.76,.785,.811])
      assert.equal(fromFront(side*x,y),grille);
    for(const x of [.12,.25,.30])for(let y=.70;y<.90;y+=.005)
      assert.equal(fromFront(side*x,y),grille);
    for(const [y,x] of [[.70,.317],[.79,.358],[.89,.404]]){
      assert.equal(fromFront(side*(x-.008),y),grille);
      assert.equal(fromFront(side*(x+.008),y),wing);
    }
    assert.equal(fromFront(side*.071,.785),rim);
    // Flat panels should not show diagonal creases under moving lights.
    for(const [x,y,dx,dy] of [
      [.55,.695,.085,.062],[.728,.716,.06,.09],[.71,.512,.019,.021], // fascia and fog lamp
      [.68,.91,.038,.036],[.81,.935,.012,.04] // main and outer lens panels
    ]){
      const center=frontHit(side*x,y);
      for(const u of [-dx,dx])for(const v of [-dy,dy]){
        const sample=frontHit(side*(x+u),y+v);
        assert.ok(sample.object===center.object&&sample.face.normal.dot(center.face.normal)>.999999,
          'RM4 facet seam at '+[side,x+u,y+v]);
      }
    }
    // The grille wing projects under the brow. Its lower edge turns into
    // the painted U below the lens. Probe both sides of the shared edge.
    for(const [y,x,outside] of [[.89,.532,head],[.82,.505,head],[.79,.483,head],[.73,.411,paint],[.675,.332,paint]]){
      assert.equal(fromFront(side*(x-.009),y),wing);
      assert.equal(fromFront(side*(x+.009),y).material,outside);
    }
    // Inner tab, main lamp and swept-back tip, in metres above the road.
    for(const [x,low,high,below] of [[.47,.906,.94,wing.material],[.675,.824,.986,paint],[.8,.852,1.041,paint]]){
      assert.equal(fromFront(side*x,low-.01).material,below);
      assert.equal(fromFront(side*x,high+.01).material,paint);
      for(const y of [low+.01,high-.01])assert.equal(fromFront(side*x,y).material,head);
    }
    const beam=frontHit(side*beamCenter.x,beamCenter.y);
    assert.equal(beam.object.material,head);
    assert.ok(Math.abs(beam.point.z-beamCenter.z)<1e-6,'RM4 beam on lens');
    // The rear drawing omits the upper lens. Keep both branches visible in profile.
    for(const [z,y,lens] of [[1.62,.997,head],[1.76,.978,head],[1.93,.913,head],[-1.92,1.12,car.tail],[-1.968,1.394,car.tail]]){
      ray.set(new T.Vector3(side*2,y,z),new T.Vector3(-side,0,0));
      const hit=ray.intersectObjects(shell.children,true)[0];
      assert.ok(hit?.object.material===lens,'RM4 lamp at '+[side,y,z]);
    }
  }
});

test('RM4 hood and rear corner stay flat across triangle diagonals',()=>{
  const car=buildCar(),{shell,paint}=car.models.crv;
  const lower=shell.getObjectByName('Lower rear lenses');
  assert.ok(lower.material===car.tail);
  assert.equal(lower.geometry.attributes.position.count,10*3);
  const upper=shell.children.find(n=>n!==lower&&n.material===car.tail);
  assert.equal(upper.geometry.attributes.position.count,14*3);
  shell.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  const hit=(x,y,z,dy,dz)=>{
    ray.set(new T.Vector3(x,y,z),new T.Vector3(0,dy,dz));
    return ray.intersectObjects(shell.children,true)[0];
  };
  const panel=(material,...samples)=>{
    for(const s of samples){
      assert.ok(s?.object.material===material);
      assert.ok(s.face.normal.dot(samples[0].face.normal)>.999999,'RM4 diagonal crease');
    }
  };
  for(const side of [-1,1]){
    const top=(x,z)=>hit(x*side,2,z,-1,0);
    const rear=(x,y)=>hit(x*side,y,-3,0,1);
    panel(paint,top(.45,1.96),top(.558,1.87)); // hood above the brow
    panel(paint,top(.847,1.305),top(.819,1.51)); // fender behind the lamp
    panel(paint,rear(.765,.972),rear(.775,.873),rear(.735,.842));
    // Keep the lower section separate even with the same red material.
    assert.ok(rear(.721,1.172).object===lower);
    panel(lower.material,rear(.721,1.172),rear(.735,1.107));
    panel(lower.material,rear(.756,1.13),rear(.81,1.07),rear(.82,1.07));
    assert.ok(rear(.705,1.208).object===upper);
    for(const [height,lens] of [[1.07,lower],[1.12,upper]]){
      ray.set(new T.Vector3(2*side,height,-1.92),new T.Vector3(-side,0,0));
      assert.ok(ray.intersectObject(shell,true)[0]?.object===lens);
    }
    const [x,y,z]=CAR_SHAPES.crv.rearIndicator;
    const signal=rear(x,y);
    assert.ok(signal.object===lower&&Math.abs(signal.point.z-z)<1e-6);
    // Both corners must still present a lens at the three-quarter viewing angle.
    const {center,head}=shell.userData.headlamps;
    for(const [point,material] of [[center,head],[new T.Vector3(x,y,z),lower.material]]){
      const direction=new T.Vector3(-side*Math.tan(35*Math.PI/180),0,-Math.sign(point.z)).normalize();
      const target=new T.Vector3(side*point.x,point.y,point.z);
      ray.set(target.addScaledVector(direction,-3),direction);
      assert.ok(ray.intersectObject(shell,true)[0]?.object.material===material,'RM4 lamp at 35 degrees');
    }
    // Only the black garnish steps down around the badge. The glass ends
    // in a straight line just below the wiper, including at both corners.
    const glass=rear(.28,1.3).object,trim=rear(.28,1.148).object;
    assert.ok(glass!==trim && glass.material.roughness<.25);
    assert.equal(trim.name,'Tailgate trim');
    assert.equal(trim.material.color.getHex(),0x111316);
    assert.equal(trim.material.transparent,false);
    assert.equal(trim.geometry.attributes.position.count,6*3);
    assert.ok(rear(0,1.158).object===trim);
    for(const x of [.05,.28,.56,.62]){
      assert.ok(rear(x,1.224).object===glass);
      assert.ok(rear(x,1.204).object===trim);
    }
    assert.ok(rear(.28,1.085).object.material===paint);
    assert.ok(rear(.56,1.148).object.material===paint);
    assert.ok(rear(.46,.80).point.z<rear(.46,.87).point.z-.045);
  }
});
