// Offline construction jig. The shared shell builder cuts arches using the
// widest supported tyres. Blender completes the panels before game export.
import {readFileSync} from 'node:fs';
import {bindThree} from '../../../src/js/presentation/three-renderer/three-context.mjs';
import {buildSimpleCarShell} from '../../../src/js/presentation/three-renderer/car-shells.mjs';
import {buildCarCabin} from '../../../src/js/presentation/three-renderer/car-cabin.mjs';
import {carEndLamps,carTailPoint,carLampSurround} from '../../../src/js/presentation/three-renderer/car-profiles.mjs';
import {carQuad} from '../../../src/js/presentation/three-renderer/car-mesh-kit.mjs';
import {CAR_SHAPES} from '../../../src/js/simulation/vehicle-dynamics/body-shapes.mjs';
import {applyFactoryWheels} from '../../../src/js/simulation/vehicle-dynamics/wheel-fitment.mjs';

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const T=new Function('window',read('../../../src/vendor/three.js')+';return window.THREE')({});
bindThree(T);

// Dimensions in metres from axle midpoint. Keep the shoulder break at
// constant height between the wheel arches. Lens stations cross the crease.
const profiles={
  r53:{
    sill:.184,frontSill:.174,archTrim:.037,
    body:[[-1.7795,.648,.965],[-1.634,.844,.965,.102,.223],
      [-1.298,.844,.96,.1,.218],[.748,.844,.941,.091,.199],
      [1.36,.844,.873,.06,.131],[1.634,.844,.81,.031,.068],[1.8755,.713,.704]],
    rearProfile:{curve:[.318,.077],corner:.128,followShoulder:true,shoulderZ:-1.488,
      rows:[[.965,.173],[.916,.029514563],[.742,.016],[.536,0],[.184,.019]]},
    tail:[[.554,.673,.723],[.603,.645,.895],[.648,.639,.906],
          [.677,.644,.891],[.695,.651,.822],[.707,.688,.753]],
    noseProfile:{
      z:1.8755,bend:.676,curve:[.431,.106],corner:.198,
      outline:[[.498,.674,.732],[.524,.620,.792],[.566,.577,.821],
        [.619,.563,.821],[.676,.572,.796],[.716,.599,.756],[.741,.627,.710]],
      rows:[[.862,.194],[.478,.052]],
      bumper:[[.288,0],[.599,.091],[.732,.157],[.834,.244]],inset:.017
    },
    screenPlan:[.18,.155,.101,.084],rearGlassHalfWidth:.615,
    cabin:[[.941,.716,-1.488,.748,.72,.965],[1.416,.607,-1.213,.357,.59,1.379]],
    roofline:[[.748,.941],[.357,1.366],[.177,1.409],[-.212,1.416],
      [-1.038,1.415],[-1.213,1.379],[-1.488,.965]],
    sideGlass:[[.69,.947],[.314,1.335],[-1.19,1.341],[-1.375,.97]]
  },
  r56:{
    sill:.181,frontSill:.204,archTrim:.052,
    body:[[-1.7985,.65,.986],[-1.65,.8415,.986,.139,.235],
      [-1.29,.8415,.978,.115,.227],[.704,.8415,.934,.094,.183],
      [1.345,.8415,.9,.077,.149],[1.65,.8415,.821,.036,.07],[1.9155,.729,.845]],
    rearProfile:{curve:[.336,.068],corner:.123,followShoulder:true,shoulderZ:-1.497,
      rows:[[.986,.177],[.941,.042],[.751,.023],[.521,0],[.181,.026]]},
    tail:[[.554,.688,.725],[.604,.658,.916],[.65,.658,.928],
      [.697,.661,.911],[.73,.676,.828],[.74,.705,.728]],
    noseProfile:{
      z:1.9155,bend:.685,curve:[.481,.153],corner:.22,
      outline:[[.503,.705,.755],[.525,.647,.793],[.573,.611,.83],
        [.634,.605,.84],[.685,.623,.826],[.736,.665,.79],[.751,.706,.753]],
      rows:[[.845,.217],[.554,.051]],
      bumper:[[.32,0],[.583,.064],[.732,.134],[.835,.243]],inset:.044
    },
    screenPlan:[.235,.148,.103,.091],rearGlassHalfWidth:.609,
    cabin:[[.934,.709,-1.497,.704,.702,.986],[1.407,.595,-1.209,.351,.574,1.328]],
    roofline:[[.704,.934],[.351,1.327],[.197,1.382],[-.269,1.407],
      [-1.039,1.39],[-1.209,1.328],[-1.497,.986]],
    sideGlass:[[.634,.942],[.294,1.309],[-1.102,1.313],[-1.356,.993]]
  },
  f56:{
    sill:.17,frontSill:.19,archTrim:.061,
    body:[[-1.8455,.688,1.005],[-1.672,.8635,1.005,.116,.243],
      [-1.265,.8635,.991,.109,.229],[.722,.8635,.954,.091,.192],
      [1.397,.8635,.92,.075,.158],[1.685,.8635,.845,.039,.083],[2.0045,.734,.861]],
    rearProfile:{curve:[.337,.074],corner:.142,followShoulder:true,shoulderZ:-1.556,
      rows:[[1.005,.19],[.952,.052661157],[.762,.0295],[.52,0],[.17,.033]]},
    tail:[[.554,.712,.854],[.575,.66,.901],[.613,.636,.927],[.688,.631,.929],
      [.782,.67,.886],[.794,.722,.804]],
    noseProfile:{
      z:2.0045,bend:.689,curve:[.464,.19],corner:.276,
      outline:[[.51,.714,.765],[.532,.66,.819],[.586,.626,.859],[.643,.62,.872],
        [.689,.627,.864],[.746,.677,.819],[.765,.721,.764]],
      rows:[[.879,.249],[.553,.048]],
      bumper:[[.341,0],[.565,.04],[.746,.133],[.854,.286]],inset:.046
    },
    screenPlan:[.246,.13,.125,.08],rearGlassHalfWidth:.631,
    cabin:[[.954,.722,-1.556,.722,.743,1.005],[1.414,.622,-1.249,.343,.605,1.322]],
    roofline:[[.722,.954],[.343,1.33],[.143,1.382],[-.256,1.414],
      [-1.075,1.395],[-1.249,1.322],[-1.556,1.005]],
    sideGlass:[[.64,.965],[.282,1.316],[-1.158,1.306],[-1.356,1.012]]
  }
};

function prepare(id,p){
  const folder='../MINI-'+id.toUpperCase()+'-Cooper-S/';
  const record=name=>JSON.parse(read(folder+name+'.json'));
  const spec={id,...record('vehicle').spec,wheels:record('wheels'),brakes:record('brakes')};
  const shape={...p,sideTaper:.09,archMargin:.021,archLiners:true,glassRoof:[0,5],roofRoll:[1.33,.48]};
  CAR_SHAPES[id]=shape;
  applyFactoryWheels(spec);
  const group=new T.Group();
  buildSimpleCarShell(group,shape,spec,new T.MeshBasicMaterial(),new T.MeshBasicMaterial());
  buildCarCabin(group,shape,new T.MeshBasicMaterial(),new T.MeshBasicMaterial(),new T.MeshBasicMaterial());
  let [paint,trim,roof,glass]=group.children.map(node=>Array.from(node.geometry.attributes.position.array));
  const head=[],tail=[],mirror=([x,y,z])=>[-x,y,z];
  const lens=(rows,out)=>{
    for(let i=1;i<rows.length;i++){
      const [a,b]=rows[i-1],[c,d]=rows[i];
      const ring=out===head?[a,c,d,b]:[a,b,d,c];
      carQuad(out,...ring);
      carQuad(out,...ring.map(mirror).reverse());
    }
  };
  lens(carEndLamps(shape),head);
  // Replace the two flat panels at each rear corner with a flush lamp socket.
  const {rows,curve:[flat]}=p.rearProfile,[[,bend]]=p.body;
  const hi=rows[1][0],lo=rows[3][0],edge=[];
  const xyz=[];
  for(let i=0;i<paint.length;i+=9){
    const tri=[0,3,6].map(j=>paint.slice(i+j,i+j+3));
    if(tri.every(([x,y])=>Math.abs(x)>=flat-1e-6&&y>=lo-1e-6&&y<=hi+1e-6)&&
        tri.every(([,,z])=>z< -1.3)&&tri.some(([x])=>Math.abs(Math.abs(x)-bend)<1e-6)){
      if(tri[0][0]>0)edge.push(...tri);
    }else xyz.push(...tri.flat());
  }
  if(edge.length!==24)throw Error(id+' tail patch '+edge.length);
  const row=y=>[...new Map(edge.filter(a=>Math.abs(a[1]-y)<1e-6).map(a=>[a[0],a])).values()].sort((a,b)=>a[0]-b[0]);
  const [a,b,c]=row(hi),[d,e,f]=row(lo);
  const lamps=p.tail.map(([x,l,h])=>[carTailPoint(shape,x,l),carTailPoint(shape,x,h)]);
  carLampSurround(xyz,lamps,p.tail.findIndex(([x])=>x===bend),[e,d,row(rows[2][0])[0],a,b],[b,c,row(rows[2][0])[2],f,e],false);
  lens(lamps,tail);
  return {profile:p,parts:{paint:xyz,trim,roof,glass,head:Array.from(new Float32Array(head)),tail}};
}
const sections=Object.fromEntries(Object.entries(profiles).map(([id,p])=>[id,prepare(id,p)]));
// The 210 PS R53 kit keeps the same sheet metal, bumpers and spoiler.
// The R56 aero kit and F56 Works use the S arch jig and distinct bodywork.
for(const id of ['r56','f56'])sections[id+'jcw']=sections[id];
process.stdout.write(JSON.stringify(sections));
