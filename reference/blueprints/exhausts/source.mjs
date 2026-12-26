// Export the actual game panels before the baked cuts are applied.
// Node 22.15+ supports synchronous loader hooks. No workspace files are changed.
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
registerHooks({load(url,context,next){
  if(url.endsWith('/exhaust-cuts.mjs'))return {format:'module',shortCircuit:true,source:'export default null'};
  return next(url,context);
}});
const {GameContext,CAR_SHAPES,CAR_ORDER}=await import('../../../src/js/application/runtime.mjs');
const {exhaustLayouts,nativeExhausts}=await import('../../../src/js/simulation/vehicle-dynamics/exhausts.mjs');
const {bindThree}=await import('../../../src/js/presentation/three-renderer/three-context.mjs');
const {createCarObject}=await import('../../../src/js/presentation/three-renderer/car-object.mjs');
const code=readFileSync(new URL('../../../src/vendor/three.js',import.meta.url),'utf8');
const T=new Function('window',code+';return window.THREE')({});
bindThree(T);
const game=new GameContext();
game.scene=new T.Scene();
const {CAR_SPECS,resetPowertrain}=game.simulation;
const {makeCar}=createCarObject({game,settings:game.settings,CAR_ORDER,CAR_SPECS,resetPowertrain,
  carColorOf:()=>0xffffff,contactShadow:()=>new T.Texture()});
const {models}=makeCar('cl7');
const data={};
for(const [id,tips] of Object.entries(exhaustLayouts)){
  if(nativeExhausts.has(id))continue;
  const {mesh}=CAR_SHAPES[id],parts={};
  if(mesh){
    for(const key of ['paint','trim','surround','accent','grille']){
      const indices=mesh[key];
      if(indices)parts[key]=Array.from({length:indices.length/3},(_,j)=>
        indices.slice(3*j,3*j+3).map(i=>mesh.xyz.slice(3*i,3*i+3)));
    }
  }else{
    // CL7, R53 and F96 still build the body from sections, in metres.
    const {children}=models[id].shell;
    for(const [key,node] of [['paint',children[0]],['trim',children[1]],['accent',children.at(-1)]]){
      const p=node.geometry.attributes.position;
      parts[key]=Array.from({length:p.count/3},(_,j)=>[0,1,2].map(k=>
        new T.Vector3().fromBufferAttribute(p,3*j+k).multiplyScalar(1000).toArray()));
    }
  }
  data[id]={parts,tips};
}
process.stdout.write(JSON.stringify(data));
