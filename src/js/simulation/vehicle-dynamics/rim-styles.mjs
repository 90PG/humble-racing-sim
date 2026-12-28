// The stored rimStyle is an index. Append new choices, never reorder old ones.
const grades=[...'ABCDEFGHIJKLMNOPQRST'];
export const rimStyles=[
  'factory','five','six','seven','split','multi','rally',
  'deepMesh','hexMesh','wideFork','splitEight','cutFork',
  'broadSix','lipTen','cutTen','slimTwin','dishedSix',
  'twinSix','bracedTwelve','splitFive','sweptTen',
  'straightSixteen','deepFive','sweptThree','roundEight',
  ...grades.slice(1).map(letter=>'factory'+letter),
];

const factoryLetters=Object.fromEntries(grades.map((letter,i)=>[i?'factory'+letter:'factory',letter]));
// Indices 1–6 stay reserved for old saves. Never reinterpret one as a product.
export function registeredRimStyle(style){
  if(!Number.isInteger(style))return 0;
  const key=rimStyles[style];
  if(factoryLetters[key])return style;
  const product=aftermarket[key];
  return product?.brand&&product.model?style:0;
}
export function wheelFace(sp,style){
  const key=rimStyles[registeredRimStyle(style)];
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
// The registered products are the only selectable aftermarket faces.
// Product references and the scope of the visual approximation are in 车辆设计规范.md.
const series=(brand,model,color,design)=>({brand,model,color,...design});
const aftermarket={
  deepMesh:series('BBS','LM',0xd1ab66,twins(10,[[.27,.017,.04],[.45,.046,.031],[.66,.132,.025],[.86,.208,.025]],{lip:.166,step:.086,bolts:30,dish:.045})),
  hexMesh:series('BBS','SUPER-RS',0xc9c8c1,mesh(17,.354,{lip:.177,step:.114,bolts:34,cap:.245,hex:true})),
  wideFork:series('BBS','RI-A',0x9fa5ae,twins(5,[[.26,.05,.047],[.435,.085,.042],[.76,.22,.039],[.94,.322,.041]],{dish:.096})),
  splitEight:series('BBS','RG-R',0xbfc4c7,twins(8,[[.25,.018,.044],[.54,.073,.035],[.9,.207,.031]],{lip:.119,step:.038})),
  cutFork:series('BBS','FI-R',0x868b92,twins(5,[[.25,.06,.041],[.44,.127,.036],[.79,.245,.032],[.96,.347,.046]],{lip:.044,channel:true,dish:.12})),
  broadSix:series('RAYS','VOLK RACING TE37 SAGA S-plus',0xb68a54,spoke(6,[[.258,0,.103],[.41,0,.096],[.81,0,.088],[.93,0,.11]],{lip:.113,step:.056,dish:.142,hub:.346})),
  lipTen:series('RAYS','VOLK RACING CE28N',0xc0945b,spoke(10,[[.26,0,.061],[.42,0,.046],[.70,0,.039],[.91,0,.054]],{lip:.132,step:.063,dish:.095})),
  cutTen:series('RAYS','VOLK RACING ZE40',0x75828f,spoke(10,[[.26,0,.079],[.44,0,.055],[.75,0,.045],[.966,0,.061]],{channel:true,lip:.069,dish:.131})),
  slimTwin:series('RAYS','VOLK RACING G025',0x727982,twins(5,[[.25,.054,.041],[.48,.085,.031],[.78,.134,.027],[.992,.176,.031]],{lip:.04,dish:.123})),
  dishedSix:series('RAYS','gramLIGHTS 57DR',0x576169,spoke(6,[[.25,0,.126],[.50,.018,.083],[.86,.047,.073],[.974,.057,.109]],{dish:.155,lip:.062,ridge:.35})),
  twinSix:series('ENKEI','RPF1',0xcdd1d6,twins(6,[[.26,.061,.045],[.42,.066,.037],[.775,.069,.036],[.90,.076,.047]],{lip:.14,step:.077,dish:.026})),
  bracedTwelve:series('ENKEI','NT03+M',0xb5bcc1,spoke(12,[[.269,0,.045],[.46,0,.034],[.77,0,.033],[.94,0,.043]],{brace:.635,lip:.093,step:.045})),
  splitFive:series('ENKEI','PF01',0xbcc3ce,twins(5,[[.25,.057,.052],[.38,.072,.046],[.7,.164,.035],[.96,.259,.043]],{lip:.073,dish:.06})),
  sweptTen:series('ENKEI','TS-10',0x8b939c,spoke(10,[[.25,0,.064],[.48,.026,.055],[.82,.071,.045],[.99,.098,.062]],{lip:.038,ridge:.33})),
  straightSixteen:series('OZ Racing','Superturismo GT',0xe0e1df,spoke(16,[[.26,0,.049],[.55,0,.033],[.95,0,.036]],{lip:.086,step:.032})),
  deepFive:series('WORK','MEISTER S1 3P',0xe1ded7,spoke(5,[[.245,0,.155],[.44,0,.122],[.69,0,.113],[.86,0,.154]],{lip:.188,step:.148,bolts:30,dish:.045})),
  sweptThree:series('YOKOHAMA','SUPER ADVAN Racing SA3R',0x646975,spoke(3,[[.26,0,.217],[.49,.055,.154],[.8,.143,.16],[.933,.184,.226]],{hub:.363,lip:.117,step:.083,cap:.215,ridge:.38})),
  roundEight:series('RS Watanabe','Eight Spoke R',0x666b70,spoke(8,[[.25,0,.102],[.43,0,.084],[.7,0,.069],[.87,0,.092]],{lip:.173,step:.146,dish:.044,hub:.344,ridge:.53})),
};

// Compatibility lookup for renderers. Each model owns its actual designs.
export const rimDesigns={...aftermarket};
export function registerWheelFaces({id,faces}){
  if(rimDesigns['oem-'+id+'-A'])return;
  for(const letter of Object.keys(faces)){
    rimDesigns['oem-'+id+'-'+letter]={...faces[letter],letter,lugs:faces.A.lugs};
  }
}
