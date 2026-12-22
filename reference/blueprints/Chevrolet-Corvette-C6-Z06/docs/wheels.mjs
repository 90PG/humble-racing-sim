// Optional Blender inspection parts. Capture the unmodified stock assemblies
// directly from the game's wheel generator, including the two brake colours.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {GameContext,CAR_SHAPES} from '../../../../src/js/application/runtime.mjs';
import {bindThree} from '../../../../src/js/presentation/three-renderer/three-context.mjs';
import {buildCarWheels} from '../../../../src/js/presentation/three-renderer/car-wheels.mjs';

const base=new URL('../../../../src/',import.meta.url);
const T=new Function('window',readFileSync(new URL('vendor/three.js',base),'utf8')+';return window.THREE')({});
bindThree(T);
const spec=new GameContext().simulation.CAR_SPECS.c6z06;
const tyre=new T.MeshStandardMaterial({color:0x20242a,roughness:.86});
const rim=new T.MeshStandardMaterial({color:CAR_SHAPES.c6z06.rimColor,roughness:.38,metalness:.59});
const wheels=buildCarWheels(new T.Group(),spec,tyre,rim);

function extract({geometry,material}){
  const {position,normal,color}=geometry.attributes;
  const values=new T.Color(),colors=[];
  for(let i=0;i<position.count;i++){
    values.copy(material.color);
    if(color){
      // The fourth component controls how much of the selected finish is
      // visible. Hardware and machined surfaces keep their own colours.
      if(color.itemSize===4)values.lerp(new T.Color(0xffffff),1-color.getW(i));
      values.multiply(new T.Color().fromBufferAttribute(color,i));
    }
    colors.push(...values.toArray());
  }
  return {xyz:[...position.array],normals:[...normal.array],colors,
    indices:geometry.index?[...geometry.index.array]:Array.from({length:position.count},(_,i)=>i),
    roughness:material.roughness,metalness:material.metalness};
}

const axles=wheels.filter(w=>w.side===1).map(w=>({
  centre:w.pivot.position.toArray(),tyre:extract(w.rubber),rim:extract(w.alloy),brake:extract(w.brake)
}));
const path=process.argv[2];
mkdirSync(path,{recursive:true});
writeFileSync(join(path,'c6-wheels.json'),JSON.stringify(axles));
