// The stored rimStyle is an index. Append new choices, never reorder old ones.
export const rimStyles=[
  'factory','five','six','seven','split','multi','rally',
  'deepMesh','hexMesh','wideFork','splitEight','cutFork',
  'broadSix','lipTen','cutTen','slimTwin','dishedSix',
  'twinSix','bracedTwelve','splitFive','sweptTen',
  'straightSixteen','deepFive','sweptThree','roundEight',
  'factoryB','factoryC','factoryD',
];

const factoryLetters={factory:'A',factoryB:'B',factoryC:'C',factoryD:'D'};
export function wheelFace(sp,style){
  const key=Number.isInteger(style)&&rimStyles[style]||'factory';
  const letter=factoryLetters[key];
  if(!letter)return key;
  return 'oem-'+sp.id+'-'+(sp.wheels?.faces?.[letter]?letter:'A');
}

// A section is [distance from centre, tangential offset, half width], in rim radii.
// Mirrored sections form pairs, forks or latticework. Lip width, step and dish
// are also fractions of radius. See reference/blueprints/车型基准.md for model/trim choices.
const spoke=(count,sections,details)=>({count,sections,...details});
const twins=(count,sections,details)=>spoke(count,sections,{paired:true,...details});
const mesh=(count,spread,details)=>twins(count,[
  [.25,.012,.034],[.41,spread*.24,.027],[.64,spread*.67,.023],[.91,spread,.019]
],details);
const classic={
  five:spoke(5,[[.25,0,.112],[.74,0,.082],[.95,0,.113]]),
  six:spoke(6,[[.25,0,.095],[.74,0,.078],[.95,0,.091]]),
  seven:spoke(7,[[.25,0,.09],[.74,0,.059],[.95,0,.088]]),
  split:twins(5,[[.26,.051,.05],[.46,.063,.048],[.95,.142,.046]]),
  multi:spoke(10,[[.25,0,.055],[.73,0,.038],[.95,0,.043]]),
  rally:spoke(12,[[.45,0,.125],[.63,0,.062],[.79,0,.057],[.91,0,.111]],{hub:.54,lip:.136}),
};

// 轮面实物参考仅供建模用。车库分组、选项和图像说明统一使用中英文代称。
// deB / BBS  https://bbs-japan.co.jp/en/products/
//   deepMesh = LM, hexMesh = Super RS, wideFork = RI-A, splitEight = RG-R, cutFork = FI-R
// jpR / RAYS  https://www.rayswheels.co.jp/en/products/brand/1 and /brand/2
//   broadSix = TE37 SAGA S-plus, lipTen = CE28N, cutTen = ZE40, slimTwin = G025, dishedSix = gramLIGHTS 57DR
// jpE / Enkei  https://enkei.com/product-category/wheels/racing/
//   twinSix = RPF1, bracedTwelve = NT03+M, splitFive = PF01, sweptTen = TS-10
// straightSixteen = OZ Racing Superturismo GT  https://www.ozracing.com/alloy-wheels/oz-racing/sport/superturismo-gt
// deepFive = WORK Meister S1 3P, sweptThree = Super ADVAN Racing SA3R, roundEight = RS Watanabe Eight Spoke R
const series=(brand,color,design)=>({brand,color,...design});
const aftermarket={
  deepMesh:series('deB',0xd1ab66,twins(10,[[.27,.017,.04],[.45,.046,.031],[.66,.132,.025],[.86,.208,.025]],{lip:.166,step:.086,bolts:30,dish:.045})),
  hexMesh:series('deB',0xc9c8c1,mesh(17,.354,{lip:.177,step:.114,bolts:34,cap:.245,hex:true})),
  wideFork:series('deB',0x9fa5ae,twins(5,[[.26,.05,.047],[.435,.085,.042],[.76,.22,.039],[.94,.322,.041]],{dish:.096})),
  splitEight:series('deB',0xbfc4c7,twins(8,[[.25,.018,.044],[.54,.073,.035],[.9,.207,.031]],{lip:.119,step:.038})),
  cutFork:series('deB',0x868b92,twins(5,[[.25,.06,.041],[.44,.127,.036],[.79,.245,.032],[.96,.347,.046]],{lip:.044,channel:true,dish:.12})),
  broadSix:series('jpR',0xb68a54,spoke(6,[[.258,0,.103],[.41,0,.096],[.81,0,.088],[.93,0,.11]],{lip:.113,step:.056,dish:.142,hub:.346})),
  lipTen:series('jpR',0xc0945b,spoke(10,[[.26,0,.061],[.42,0,.046],[.70,0,.039],[.91,0,.054]],{lip:.132,step:.063,dish:.095})),
  cutTen:series('jpR',0x75828f,spoke(10,[[.26,0,.079],[.44,0,.055],[.75,0,.045],[.966,0,.061]],{channel:true,lip:.069,dish:.131})),
  slimTwin:series('jpR',0x727982,twins(5,[[.25,.054,.041],[.48,.085,.031],[.78,.134,.027],[.992,.176,.031]],{lip:.04,dish:.123})),
  dishedSix:series('jpR',0x576169,spoke(6,[[.25,0,.126],[.50,.018,.083],[.86,.047,.073],[.974,.057,.109]],{dish:.155,lip:.062,ridge:.35})),
  twinSix:series('jpE',0xcdd1d6,twins(6,[[.26,.061,.045],[.42,.066,.037],[.775,.069,.036],[.90,.076,.047]],{lip:.14,step:.077,dish:.026})),
  bracedTwelve:series('jpE',0xb5bcc1,spoke(12,[[.269,0,.045],[.46,0,.034],[.77,0,.033],[.94,0,.043]],{brace:.635,lip:.093,step:.045})),
  splitFive:series('jpE',0xbcc3ce,twins(5,[[.25,.057,.052],[.38,.072,.046],[.7,.164,.035],[.96,.259,.043]],{lip:.073,dish:.06})),
  sweptTen:series('jpE',0x8b939c,spoke(10,[[.25,0,.064],[.48,.026,.055],[.82,.071,.045],[.99,.098,.062]],{lip:.038,ridge:.33})),
  straightSixteen:series('itO',0xe0e1df,spoke(16,[[.26,0,.049],[.55,0,.033],[.95,0,.036]],{lip:.086,step:.032})),
  deepFive:series('jpW',0xe1ded7,spoke(5,[[.245,0,.155],[.44,0,.122],[.69,0,.113],[.86,0,.154]],{lip:.188,step:.148,bolts:30,dish:.045})),
  sweptThree:series('jpA',0x646975,spoke(3,[[.26,0,.217],[.49,.055,.154],[.8,.143,.16],[.933,.184,.226]],{hub:.363,lip:.117,step:.083,cap:.215,ridge:.38})),
  roundEight:series('jpRW',0x666b70,spoke(8,[[.25,0,.102],[.43,0,.084],[.7,0,.069],[.87,0,.092]],{lip:.173,step:.146,dish:.044,hub:.344,ridge:.53})),
};

// Compatibility lookup for renderers. Each model owns its actual designs.
export const rimDesigns={...classic,...aftermarket};
export function registerWheelFaces({id,faces}){
  if(rimDesigns['oem-'+id+'-A'])return;
  for(const letter of Object.keys(faces)){
    rimDesigns['oem-'+id+'-'+letter]={...faces[letter],letter,lugs:faces.A.lugs};
  }
}
