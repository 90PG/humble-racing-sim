import {readFileSync} from 'node:fs';
import {GameContext,CAR_SHAPES,CAR_ORDER} from '../../../../src/js/application/runtime.mjs';
import {bindThree} from '../../../../src/js/presentation/three-renderer/three-context.mjs';
import {createCarObject} from '../../../../src/js/presentation/three-renderer/car-object.mjs';

const file=name=>new URL(name,import.meta.url);
const vendor=readFileSync(file('../../../../src/vendor/three.js'),'utf8');
const T=new Function('window',vendor+';return window.THREE')({});
bindThree(T);
const game=new GameContext();
game.scene=new T.Scene();
const {CAR_SPECS,resetPowertrain}=game.simulation;
const {makeCar}=createCarObject({game,settings:game.settings,CAR_ORDER,CAR_SPECS,resetPowertrain,
  carColorOf:(id,key)=>key==='rim'?CAR_SHAPES[id].rimColor:key==='roof'?CAR_SHAPES[id].roofColor??CAR_SPECS[id].paintColor:
    key==='helmet'?0xf6f4ee:key==='suit'?0x363b45:CAR_SPECS[id].paintColor,contactShadow:()=>new T.Texture()});

export {T,makeCar,CAR_SHAPES,CAR_ORDER,vendor};
