// ========== 车身模块：details ==========
// 车型细节总装：灯组/格栅/后视镜/车牌/保险杠细节与尾翼（原 buildCarDetails 巨型 switch）。
import {T} from "./three-context.mjs";
import {lerp} from "../../simulation/math.mjs";
import {CAR_SHAPES} from "../../simulation/vehicle-dynamics/body-shapes.mjs";
import {carBox,carQuad,carFacetGeometry,carFacets,carMeshPart,vehicleParts} from "./car-mesh-kit.mjs";
import {carHoodHeight,carBodySideWidth,carNoseZ,shapeCarFlanks,carTailPoint,carLampPanel,carEndPoint,carEndLamps,carBumperPoint} from "./car-profiles.mjs";
import {utilityEnd,x6LampRows} from "./car-shells.mjs";
import {buildPopups} from "./car-cabin.mjs";

export function buildCarDetails(parent,type,shape,paint,trim,head,tail,roof){
  let wing=null;
  const {body,sill,bumperInset=0,frontInset=bumperInset,frontSill=sill}=shape;
  const [rear]=body[0];
  const bumper=shape.rearProfile?.plan?.bumper;
  const headlights=[],taillights=[],grille=[];
  const rect=(x,y,w,h)=>[
    [x-w/2,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x-w/2,y+h/2]
  ];
  const circle=(x,y,r,count)=>Array.from({length:count},(_,i)=>{
    const angle=i*Math.PI*2/count;
    return [x+r*Math.cos(angle),y+r*Math.sin(angle)];
  });
  const panel=(vertices,points)=>{
    for(let i=1;i<points.length-1;i++)vertices.push(...points[0],...points[i],...points[i+1]);
  };

  // 灯面沿保险杠的平面投影，留出很小的间距，避免和车身重叠闪烁。
  const endPanel=(vertices,outline,isFront,offset=.007)=>{
    const [z,,top]=isFront?body.at(-1):body[0];
    const lower=isFront?frontSill:sill;
    const inset=isFront?frontInset:bumperInset;
    const direction=isFront?1:-1;
    const points=outline.map(([x,y])=>{
      if(!isFront&&shape.cockpit)return carEndPoint(shape,false,x,y,offset);
      if(!isFront&&shape.rearProfile)return carTailPoint(shape,x,y,offset);
      return [x,y,(isFront?carNoseZ(shape,z,y):z)+direction*(offset-inset*(top-y)/(top-lower))];
    });
    if(!isFront)points.reverse();
    panel(vertices,points);
  };
  function rearPlate(y,w,h){
    const start=grille.length;
    endPanel(grille,rect(0,y,w,h),false);
    for(let i=start+2;i<grille.length;i+=3)grille[i]+=shape.rearProfile.recess;
  }
  const endPair=(vertices,outline,isFront,offset)=>{
    endPanel(vertices,outline,isFront,offset);
    endPanel(vertices,outline.map(([x,y])=>[-x,y]).reverse(),isFront,offset);
  };
  const lightPair=(outline,isFront,offset)=>endPair(isFront?headlights:taillights,outline,isFront,offset);
  const rectLights=(x,y,w,h,isFront)=>lightPair(rect(x,y,w,h),isFront);
  const roundLights=(x,y,r,isFront,offset)=>lightPair(circle(x,y,r,12),isFront,offset);
  const splitGrille=(inner,outer,bottom,top,taper)=>{
    const outline=[[inner,bottom],[outer-taper,bottom],[outer,bottom+(top-bottom)*.68],
      [outer-.018,top],[inner+.012,top]];
    endPanel(grille,outline,true);
    endPanel(grille,outline.map(([x,y])=>[-x,y]).reverse(),true);
  };
  const hoodLights=(lens,offset=.007)=>{
    for(const side of [-1,1]){
      const points=lens.map(([x,z])=>[side*x,carHoodHeight(shape,z)+offset,z]);
      if(side>0)points.reverse();
      panel(headlights,points);
    }
  };
  const hoodRectLights=(x,z,w,d)=>hoodLights(rect(x,z,w,d));

  function mirrors(x,y,z,material=paint){
    for(const side of [-1,1]){
      carBox(parent,trim,.116,.041,.061,side*(x-.101),y-.018,z);
      carBox(parent,material,.155,.081,.112,side*x,y,z).rotation.y=-side*.17;
    }
  }
  // 镜壳随外缘向后收，镜托从侧窗根部伸入壳内，两侧共用一组截面。
  function doorMirrors(x,y,z,material=paint,height=1){
    const housing=[];
    for(const side of [-1,1]){
      const base=shape.cabin[0][1]-(shape.cockpit?0:.045);
      const p=(u,v,w)=>[side*u,y+v*height,z+w];
      const face=(out,points)=>panel(out,side>0?points:points.reverse());
      const root=shape.cockpit?shape.cabin[0][0]-y-.034:-.05;
      const mount=[p(base,root,-.023),p(base,root,.075),p(base,root+.075,.052)];
      const stem=p(x-.035,-.016,.013);
      for(let i=0;i<3;i++)face(grille,[stem,mount[i],mount[(i+1)%3]]);
      const inner=[p(x-.083,-.048,-.039),p(x-.083,.037,-.019),p(x-.083,.047,.083),p(x-.083,-.043,.068)];
      const outer=[p(x+.089,-.024,-.075),p(x+.089,.049,-.062),p(x+.089,.043,.025),p(x+.089,-.022,.034)];
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        face(i===0?grille:housing,[inner[i],inner[j],outer[j],outer[i]]);
      }
      face(housing,inner.reverse());
      face(housing,outer);
    }
    carFacets(parent,housing,material);
  }

  // Each station gives the half-width and the two edges of a single lamp
  // or grille. Follow the corner onto the wing using the shell's own taper.
  // 正面给半宽，绕到翼子板后给纵向位置。第四列可指定上角的对应坐标，
  // 让灯罩与格栅共用斜边，也让灯眉顺着前围后倾。
  function utilityStrip(out,stations,front=true,side=[]){
    const rows=stations.map(([x,low,high,topX=x])=>[
      utilityEnd(shape,front,x,low,.007),utilityEnd(shape,front,topX,high,.007)
    ]);
    for(const [j,[z,low,high,topZ=z]] of side.entries()){
      const x=shape.flank+.007+j*.006;
      rows.push([[x,low,z],[x,high,topZ]]);
    }
    for(let j=1;j<rows.length;j++){
      const [a,b]=rows[j-1],[c,d]=rows[j];
      const quad=front?[a,c,d,b]:[a,b,d,c];
      carQuad(out,...quad);
      const reflect=([x,y,z])=>[-x,y,z];
      carQuad(out,...[quad[0],quad[3],quad[2],quad[1]].map(reflect));
    }
  }

  function bumperStrip(vertices,stations,front=true,offset=.006,flank=[]){
    const edge=front&&shape.noseEdge,dir=front?1:-1;
    const [z0,w0,h0]=front?body.at(-1):body[0];
    const [z1,w1,h1]=front?body.at(-2):body[1];
    const inset=front?frontInset:bumperInset,lower=front?frontSill:sill;
    const side=([x,low,high])=>{
      if(front&&shape.noseProfile)return [low,high].map(y=>shape.noseProfile.bumper&&y<shape.noseProfile.rows[1][0]?
        carBumperPoint(shape,x,y,offset):carEndPoint(shape,true,x,y,offset));
      if(!front&&shape.rearProfile)return [low,high].map(y=>carTailPoint(shape,x,y,offset));
      let z=z0,h=h0,k=0;
      if(edge){
        const i=edge.findIndex(([w],i)=>i>0&&x<=w);
        const [xa,za]=edge[i-1],[xb,zb]=edge[i];
        z=lerp(za,zb,(x-xa)/(xb-xa));
        h=carHoodHeight(shape,z-(shape.noseSlope?.[1]??0));
      }else if(x>w0){
        k=(x-w0)/(w1-w0);
        z=lerp(z0,z1,k);
        h=lerp(h0,h1,k);
      }
      return [low,high].map(y=>[
        x===0?0:carBodySideWidth(x,h,y,shape.sideTaper)+offset*x,
        y,(front?carNoseZ(shape,z,y):z)+dir*(offset-(1-k)*inset*(h0-y)/(h0-lower))
      ]);
    };
    const points=stations.map(side);
    // 转角后用 [纵向位置, 下沿, 上沿] 描出翼子板上的灯形。灯面略向外拱，避免与侧板重叠。
    for(const [z,low,high] of flank){
      const crown=offset+(shape.flankProfile?.004:.012)*Math.abs(z-z1);
      points.push([low,high].map(y=>[carBodySideWidth(w1,h1,y,shape.sideTaper)+crown,y,z]));
    }
    const mirror=([x,y,z])=>[-x,y,z];
    for(let i=1;i<points.length;i++){
      const [a,b]=points[i-1],[c,d]=points[i];
      if((shape.cockpit||shape.noseProfile)&&i===1&&a[0]===0&&
        a[1]===c[1]&&b[1]===d[1]&&a[2]===c[2]&&b[2]===d[2]){
        // 贯穿中央平面的开口用一整块四边形。
        if(front)carQuad(vertices,mirror(c),c,d,mirror(d));
        else carQuad(vertices,mirror(c),mirror(d),d,c);
        continue;
      }
      const q=front?[a,c,d,b]:[a,b,d,c];
      carQuad(vertices,...q);
      // 转角处的四点不共面，左右灯要沿同一条对角线拆分。
      if(flank.length)carQuad(vertices,mirror(q[0]),mirror(q[3]),mirror(q[2]),mirror(q[1]));
      else carQuad(vertices,...q.reverse().map(mirror));
    }
  }

  // NA 下进气口按前杠各三角面的投影裁切，沿同一折面外移 5 mm。
  // 跨过俯视转角的大面会穿进保险杠，形成原车没有的竖向分隔。
  function noseIntake(outline){
    const surfaces=[parent.children[0],parent.getObjectByName('NA painted front clip')].filter(Boolean);
    const cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
    for(const surface of surfaces){
      const {position}=surface.geometry.attributes;
      for(let i=0;i<position.count;i+=3){
        const triangle=Array.from({length:3},(_,j)=>[
          position.getX(i+j),position.getY(i+j),position.getZ(i+j)]);
        const [a,b,c]=triangle,area=cross(a,b,c);
        if(area<=1e-9||Math.min(a[2],b[2],c[2])<1.5)continue;
        let polygon=outline;
        for(let j=0;j<3&&polygon.length;j++){
          const edge=triangle[j],next=triangle[(j+1)%3],clipped=[];
          for(let k=0;k<polygon.length;k++){
            const p=polygon[k],q=polygon[(k+1)%polygon.length];
            const dp=cross(edge,next,p),dq=cross(edge,next,q);
            if(dp>=0)clipped.push(p);
            if((dp>=0)!==(dq>=0)){
              const t=dp/(dp-dq);
              clipped.push([lerp(p[0],q[0],t),lerp(p[1],q[1],t)]);
            }
          }
          polygon=clipped;
        }
        const points=polygon.map(p=>{
          const u=cross(b,c,p)/area,v=cross(c,a,p)/area;
          return [...p,u*a[2]+v*b[2]+(1-u-v)*c[2]+.005];
        });
        for(let j=1;j<points.length-1;j++){
          if(cross(points[0],points[j],points[j+1])>1e-10)
            grille.push(...points[0],...points[j],...points[j+1]);
        }
      }
    }
  }
  // 前后灯和漆面共用三维边沿，左右两侧沿同一条对角线剖分。
  const lampStrip=(out,rows,front)=>{
    const mirror=([x,y,z])=>[-x,y,z];
    for(let i=1;i<rows.length;i++){
      const [a,b]=rows[i-1],[c,d]=rows[i];
      const q=front?[a,c,d,b]:[a,b,d,c];
      carQuad(out,...q);
      carQuad(out,mirror(q[0]),mirror(q[3]),mirror(q[2]),mirror(q[1]));
    }
  };
  if(shape.noseProfile)lampStrip(headlights,carEndLamps(shape,true),true);
  if(shape.cockpit)lampStrip(taillights,carEndLamps(shape,false),false);
  switch(type){
    case 's2000':
      // AP1 前期的下进气口两肩较高，尾灯内角贴着行李厢盖收窄。
      bumperStrip(grille,[[0,.248,.446],[.302,.248,.446],[.366,.263,.441],[.419,.353,.413]]);
      bumperStrip(grille,[[.505,.266,.285],[.548,.26,.361],[.596,.257,.362],[.674,.252,.364],[.708,.285,.353]]);
      endPanel(grille,rect(0,.506,.354,.156),false);
      doorMirrors(.853,.942,.061);
      break;
    case 'na6':
    case 'na8':
      carMeshPart(shape.bonnetMesh,'head',headlights);
      carMeshPart(shape.bonnetMesh,'well',grille);
      // 示宽灯独立于翻灯，夜间光束中心取圆灯本身。
      carFacets(parent,carMeshPart(shape.bonnetMesh,'marker'),
        new T.MeshStandardMaterial({color:0xd4dadd,roughness:.38})).castShadow=false;
      noseIntake([[-.367,.301],[-.315,.268],[-.232,.25],[0,.244],
        [.232,.25],[.315,.268],[.367,.301],[.367,.341],[.315,.366],
        [.232,.369],[-.232,.369],[-.315,.366],[-.367,.341]]);
      endPanel(grille,rect(0,.621,.334,.148),false);
      doorMirrors(.826,.849,.103,paint,1.08);
      break;
    case 'nb1':
    case 'nb8':
      if(type==='nb1'){
        bumperStrip(grille,[[0,.245,.387],[.213,.259,.387],[.362,.29,.387],[.418,.312,.384],[.441,.332,.367]]);
      }else{
        bumperStrip(grille,[[0,.252,.431],[.213,.252,.431],[.321,.267,.43],[.392,.35,.42],[.414,.381,.404]]);
        bumperStrip(grille,[[.483,.309,.334],[.561,.272,.393],[.63,.284,.395],[.672,.323,.368]]);
      }
      endPanel(grille,rect(0,.677,.34,.155),false);
      doorMirrors(.817,.89,.039,paint,1.08);
      break;
    case 'nc1':
    case 'nc':
      if(type==='nc1'){
        bumperStrip(grille,[[0,.312,.486],[.27,.312,.486],[.348,.342,.469],[.384,.374,.439]]);
        bumperStrip(grille,[[.514,.38,.421],[.55,.342,.46],[.606,.344,.457],[.644,.381,.417]]);
      }else{
        bumperStrip(grille,[[0,.225,.505],[.27,.225,.505],[.381,.296,.483],[.458,.423,.47]]);
        bumperStrip(grille,[[.518,.332,.355],[.55,.299,.44],[.691,.296,.453],[.743,.338,.386]]);
      }
      endPanel(grille,rect(0,.696,.36,.151),false);
      doorMirrors(.862,.918,.109);
      break;
    case 'nd':
      bumperStrip(grille,[[0,.244,.476],[.31,.244,.476],[.419,.301,.46],[.489,.398,.438]]);
      bumperStrip(grille,[[.539,.277,.297],[.61,.28,.381],[.704,.282,.312]]);
      endPanel(grille,rect(0,.407,.376,.121),false);
      doorMirrors(.878,.886,.054,trim);
      break;
    case 'e60535d':
      carMeshPart(shape.bonnetMesh,'head',headlights);
      carMeshPart(shape.bonnetMesh,'accent',grille);
      bumperStrip(grille,[[0,.234,.365],[.361,.234,.365],[.423,.258,.365],[.509,.341,.361]]);
      bumperStrip(grille,[[.565,.251,.27],[.642,.255,.352],[.764,.272,.366],[.812,.323,.351]]);
      bumperStrip(taillights,[[.436,.76,.77],[.48,.76,.862],[.521,.76,.905],
        [.589,.76,.938],[.66,.77,.955],[.692,.805,.964],[.732,.88,.97],[.782,.96,.974]],false);
      endPanel(grille,rect(0,.831,.509,.112),false);
      // 车窗三角区向外伸出镜托，镜壳外缘向后收窄。
      for(const side of [-1,1]){
        const stem=[.853*side,1.04,.61],mount=[];
        const foot=[[.716*side,.982,.565],[.716*side,.982,.68],[.716*side,1.066,.665],[.716*side,1.066,.59]];
        for(let i=0;i<4;i++){
          const a=foot[i],b=foot[(i+1)%4];
          mount.push(...stem,...(side>0?b:a),...(side>0?a:b));
        }
        carFacets(parent,mount,trim);
        carBox(parent,paint,.157,.086,.112,side*.9,1.059,.61).rotation.set(0,-side*.21,side*.065);
      }
      break;
    case 'e46330ci':
    case 'e46330cd':
      if(type==='e46330ci'){
        // 前期双门窄双肾和一体式下进气口。
        bumperStrip(grille,[[.016,.578,.681],[.057,.553,.707],[.223,.559,.708],[.269,.577,.695],[.28,.659,.677]]);
        bumperStrip(grille,[[0,.268,.311],[.268,.268,.311],[.378,.27,.41],[.458,.275,.41],[.638,.321,.382]]);
      }else{
        // 改款双肾更宽，下进气口分为三段。
        bumperStrip(grille,[[.013,.588,.669],[.047,.562,.701],[.253,.568,.701],[.29,.674,.685]]);
        bumperStrip(grille,[[0,.263,.395],[.273,.263,.395],[.394,.272,.391]]);
        bumperStrip(grille,[[.438,.276,.387],[.596,.277,.383],[.659,.29,.317]]);
      }
      // 两款双门共用带内侧台阶的灯壳，后期 LED 排列在单色灯面上省略。
      bumperStrip(taillights,[[.352,.72,.746],[.393,.705,.835],[.518,.705,.835],
        [.552,.705,.9],[.675,.705,.891],[.728,.705,.817],[.753,.713,.759]],false,.002);
      rearPlate(.764,.519,.116);
      // E46 后杠下部的窄饰条，两端顺着车身转角收口。
      bumperStrip(grille,[[0,.365,.408],[bumper.flat,.365,.408],
        [bumper.bend,.365,.408],[.685,.373,.404]],false);
      doorMirrors(.884,.998,.459);
      break;
    case 'cl7':
      // 后期 Euro-R 的盾形中网和两侧独立的雾灯开口。
      bumperStrip(grille,[[0,.544,.708],[.22,.582,.708],[.339,.695,.708]]);
      bumperStrip(grille,[[0,.278,.421],[.235,.278,.421],[.398,.302,.419],[.443,.407,.419]]);
      bumperStrip(grille,[[.474,.321,.365],[.558,.298,.419],[.695,.315,.417]]);
      // 尾灯下沿在同一高度收尖，侧板上的斜线从尖角继续向下。
      bumperStrip(taillights,[[.307,.915,.919],[.352,.8,.919],[.517,.8,.919],[.692,.8,.919],
        [.733,.8,.898],[.804,.8,.802]],false,.002);
      rearPlate(.829,.335,.132);
      // Euro-R 后裙在排气口上方有一道折边，中央下沿向车底收起。
      bumperStrip(grille,[[0,.223,.266],[bumper.flat,.223,.266],[.45,.223,.25]],false);
      endPair(grille,circle(.562,.255,.038,6),false,.013);
      doorMirrors(.914,1.032,.624);
      break;
    case 'r53': {
      // 圆灯和机盖折面共享边界。
      bumperStrip(grille,[[0,.491,.631],[.284,.491,.625],[.373,.491,.572],[.427,.491,.504]]);
      bumperStrip(grille,[[0,.235,.378],[.288,.235,.378],[.421,.288,.373]]);
      // 机盖进气口向前开，后缘落回机盖。
      const scoop=[];
      const lip=[.224,.919,1.374],foot=[.255,.861,1.386],back=[.17,.907,1.045];
      bumperStrip(scoop,[[0,.523,.54],[.373,.523,.54]],true,.01);
      bumperStrip(scoop,[[0,.572,.588],[.326,.572,.588]],true,.01);
      const flip=([x,y,z])=>[-x,y,z];
      carQuad(scoop,flip(lip),lip,back,flip(back));
      scoop.push(...foot,...back,...lip,...flip(lip),...flip(back),...flip(foot));
      carQuad(grille,flip(foot),foot,lip,flip(lip));
      carFacets(parent,scoop,paint);
      bumperStrip(taillights,[[.565,.61,.644],[.583,.591,.727],[.61,.59,.799],
        [.636,.59,.833],[.672,.59,.833],[.695,.591,.799],[.706,.61,.632]],false);
      endPanel(grille,rect(0,.723,.466,.133),false);
      bumperStrip(grille,[[.132,.234,.329],[.318,.234,.329],[.547,.234,.329],[.619,.274,.324]],false);
      // 排气管插入后杠，保留两根独立的六边形尾口。
      for(const side of [-1,1]){
        const tube=circle(side*.057,.212,.047,6);
        const tip=tube.map(([x,y])=>[x,y,rear-.008]);
        const root=tube.map(([x,y])=>[x,y,rear+.095]);
        for(let i=0;i<tube.length;i++){
          const j=(i+1)%tube.length;
          carQuad(grille,tip[i],tip[j],root[j],root[i]);
        }
        panel(grille,tip.reverse());
      }
      carBox(parent,roof,1.054,.034,.225,0,1.371,-1.296).rotation.x=.062;
      doorMirrors(.879,.981,.427,roof);
      break;
    }
    case 'c6z06':
      hoodRectLights(.59,2.02,.21,.25);
      for(const x of [.41,.62])roundLights(x,.745,.078,false);
      endPanel(grille,rect(0,.53,.42,.165),false);
      endPanel(grille,[[-.69,.18],[.69,.18],[.61,.34],[-.61,.34]],false);
      endPanel(taillights,rect(0,.818,.34,.018),false);
      for(const side of [-1,1])carBox(parent,trim,.17,.081,.12,.948*side,.87,.46);
      carBox(parent,trim,1.58,.035,.12,0,.884,-2.156);
      break;
    case 'a3rally':
      endPanel(grille,[[-.36,.414],[.36,.414],[.49,.665],[-.49,.665]],true);
      rectLights(.615,.686,.25,.058,true);
      rectLights(.602,.750,.287,.080,false);
      break;
    case 'f60jcw':
      // F60 JCW keeps MINI's circular front lamps and upright split grille.
      roundLights(.615,.806,.119,true);
      endPanel(grille,rect(0,.645,.43,.177),true);
      bumperStrip(grille,[[0,.304,.414],[.31,.304,.414],[.43,.325,.414],[.57,.367,.402]]);
      // The rear lamps are the Countryman's upright Union Jack units.
      rectLights(.739,.805,.092,.218,false);
      bumperStrip(grille,[[0,.332,.407],[.34,.332,.407],[.57,.365,.397]],false);
      doorMirrors(.938,1.052,.585);
      break;
    case 'hybrid12':
    case 'nhw20':
    case 'liftback10':
    case 'evo3':
    case 'wrxsti':
    case 'wrx':
    case 'gt86':
    case 'rx8':
    case 'gr86':
    case 'gryaris':
    case 'gti7':
    case 'golf7r':
    case 'utility16':
    case 'prado14':
    case 'eg6':
    case 'fd2':
    case 'ek9':
    case 'e82135i':
    case 'e87120i':
    case 'fit01':
    case 'fit08':
    case 'fit14':
    case 'fit20':
    case 'dc5':
    case 'e90':
    case 'broncoraptor':
    case 'e90323':
    case 'f45tourer':
    case 'f458italia':
    case 'f458speciale':
    case 'm3g80':
    case 'taycan': {
      const mesh=shape.mesh;
      carMeshPart(mesh,'head',headlights);
      carMeshPart(mesh,'tail',taillights);
      if(mesh.accent)carMeshPart(mesh,'accent',grille);
      if(mesh.housing){
        const housing=shape.silverMirrors
          ?new T.MeshStandardMaterial({color:0xbbc5ce,roughness:.36,metalness:.49})
          :shape.blackMirrors?trim:paint;
        carFacets(parent,carMeshPart(mesh,'housing'),housing).name='Mirror housings';
      }
      if(mesh.red){
        const red=new T.MeshStandardMaterial({color:0xe31e32,roughness:.52});
        carFacets(parent,carMeshPart(mesh,'red'),red).castShadow=false;
      }
      if(mesh.chrome){
        const chrome=new T.MeshStandardMaterial({color:0xedf1f5,roughness:.35,metalness:.38});
        carFacets(parent,carMeshPart(mesh,'chrome'),chrome).castShadow=false;
      }
      if(mesh.metal){
        const metal=new T.MeshStandardMaterial({color:0x939ea5,roughness:.4,metalness:.58});
        carFacets(parent,carMeshPart(mesh,'metal'),metal).castShadow=false;
      }
      // Speciale 的条纹按机盖、车顶和尾盖的折线分面。车顶条纹随顶板隐藏。
      if(mesh.blue)for(const [part,roofPart,color] of [['blue','roofBlue',0x244178],['white','roofWhite',0xf1eee4]]){
        const material=new T.MeshStandardMaterial({color,roughness:.52});
        carFacets(parent,carMeshPart(mesh,part),material).castShadow=false;
        const stripe=carFacets(parent,carMeshPart(mesh,roofPart),material);
        stripe.castShadow=false;
        stripe.userData.hideInHoodView=true;
        stripe.name='Roof stripe';
      }
      carFacets(parent,carMeshPart(mesh,'grille'),new T.MeshStandardMaterial({color:0x0b1016,roughness:.78})).castShadow=false;
      const mirrorFace=new T.MeshStandardMaterial({color:0x667785,metalness:.5,roughness:.26});
      carFacets(parent,carMeshPart(mesh,'mirror'),mirrorFace).name='Mirror glass';
      break;
    }
    case 'x6mf96': {
      for(const front of [true,false]){
        const rows=x6LampRows(shape,front);
        const out=front?headlights:taillights;
        for(let i=1;i<rows.length;i++){
          const [a,b]=rows[i-1],[c,d]=rows[i];
          carLampPanel(out,[a,c,d,b],front);
        }
      }
      const inset=(outline,front)=>{
        const points=outline.map(([x,y])=>utilityEnd(shape,front,x,y,.004));
        carLampPanel(grille,points,front);
      };
      inset([[.012,.627],[.348,.627],[.453,.758],[.384,.931],[.064,.931],[.012,.867]],true);
      panel(grille,[[-.458,.312],[.458,.312],[.458,.581],[-.458,.581]].map(([x,y])=>utilityEnd(shape,true,x,y,.004)));
      inset([[.458,.312],[.582,.388],[.458,.581]],true);
      inset([[.564,.6],[.807,.6],[.807,.731]],true);
      inset([[.564,.6],[.807,.6],[.807,.344],[.735,.344]],true);
      inset([[.807,.344],[.92,.364],[.928,.6],[.807,.6]],true);
      inset([[.807,.6],[.928,.6],[.919,.758],[.807,.731]],true);
      const bar=(x,low,high)=>panel(grille,rect(0,(low+high)/2,2*x,high-low)
        .map(([u,y])=>utilityEnd(shape,false,u,y,.004)).reverse());
      bar(.218,.624,.75);
      bar(.218,.319,.504);
      inset([[.218,.319],[.795,.319],[.795,.46],[.439,.504],[.218,.504]],false);
      inset([[.84,.812],[.908,.812],[.894,.605],[.848,.664]],false);
      inset([[.84,.812],[.908,.812],[.84,.907]],false);
      const pipes=[];
      for(const x of [.583,.716])carLampPanel(pipes,circle(x,.389,.053,6)
        .map(([u,y])=>utilityEnd(shape,false,u,y,.009)),false);
      carFacets(parent,pipes,new T.MeshStandardMaterial({color:0x05070b,roughness:.82})).castShadow=false;
      // 前翼子板通风口落在轮眉与车门之间。
      for(const side of [-1,1]){
        const vent=[[.943,.775],[.809,.57],[.721,.557],[.871,.775]].map(([z,y])=>[side*(shape.flank+.003),y,z]);
        panel(grille,side>0?vent:vent.reverse());
      }
      // 内外两圈等比收分，让镜面和壳顶各自共面。三角镜座从窗框伸进镜壳。
      const housing=[];
      for(const sign of [-1,1]){
        const mount=[[.802,1.156,.512],[.802,1.156,.615],[.802,1.204,.588]];
        const stem=[.966,1.205,.536];
        const face=(out,...points)=>panel(out,sign>0?points:points.map(([x,y,z])=>[-x,y,z]).reverse());
        for(let i=0;i<3;i++)face(grille,stem,mount[i],mount[(i+1)%3]);
        const section=(x,y,z,r)=>[[-.066,-.061],[.066,-.04],[.048,.063],[-.066,.047]]
          .map(([v,w])=>[x,y+r*v,z+r*w]);
        const inner=section(.921,1.229,.552,1),outer=section(1.104,1.237,.507,.8);
        for(let i=0;i<4;i++){
          const j=(i+1)%4;
          face(i===0?grille:housing,inner[i],inner[j],outer[j],outer[i]);
        }
        face(housing,...inner.reverse());
        face(housing,...outer);
      }
      carFacets(parent,housing,paint);
      break;
    }
    case 'gtir': {
      // RNN14 has rectangular lamps tucked into the wide front wings. Keep
      // each lens on one flat plane so the outer corner remains visible.
      bumperStrip(headlights,[[.36,.553,.7],[.736,.557,.701],[.827,.574,.685]]);
      bumperStrip(grille,[[0,.554,.697],[.344,.554,.697]]);
      bumperStrip(grille,[[0,.231,.426],[.37,.231,.426],[.405,.25,.416]]);
      bumperStrip(grille,[[.48,.254,.401],[.71,.254,.401]]);
      bumperStrip(taillights,[[.315,.649,.824],[.48,.649,.824],[.76,.649,.824],[.838,.672,.817]],false);
      bumperStrip(grille,[[0,.642,.83],[.303,.642,.83]],false);
      mirrors(.852,.927,.493);
      // Top-mounted intercooler scoop and the two flanking bonnet vents.
      carBox(parent,paint,.602,.104,.556,0,.826,1.331).rotation.x=-.035;
      carBox(parent,trim,.516,.067,.016,0,.834,1.61);
      wing=new T.Group();
      carBox(wing,paint,1.396,.073,.36,0,1.396,-1.598).rotation.x=.123;
      for(const side of [-1,1]){
        carBox(parent,trim,.167,.017,.324,side*.484,.817,1.376).rotation.x=.052;
        carBox(wing,paint,.103,.157,.23,side*.622,1.314,-1.549).rotation.x=-.35;
        carBox(parent,paint,.056,.092,1.63,side*.824,.191,0);
      }
      break;
    }
    case 'city13':
    case 'zc31s': {
      // 灯罩和中网使用车身开口的顶点。
      const mirror=([x,y,z])=>[-x,y,z];
      const {headlightRows:rows,upperGrille:[base,rimTop]}=shape;
      for(let i=1;i<rows.length;i++){
        const [a,b]=rows[i-1],[d,c]=rows[i];
        carQuad(headlights,a,b,c,d);
        carQuad(headlights,mirror(a),mirror(d),mirror(c),mirror(b));
      }
      carQuad(grille,mirror(base),base,rimTop,mirror(rimTop));
      const intake=stations=>bumperStrip(grille,stations,true,.0015);
      if(type==='zc31s'){
        intake([[0,.211,.414],[.293,.211,.414],[.326,.278,.405]]);
        intake([[base[0],.186,.21],[.407,.184,.382],[.474,.181,.395],[.657,.173,.40],[.719,.17,.402],
          [.73,.165,.395],[.736,.164,.222],[.782,.158,.233]]);
        carBox(parent,paint,.914,.042,.24,0,1.445,-1.36).rotation.x=-.054;
        // Keep the valance on the flat bumper face above the lower fold.
        bumperStrip(grille,[[0,.212,.313],[.356,.212,.313],[.625,.221,.311],[.74,.247,.302]],false,.009);
      }else{
        intake([[0,.242,.392],[.351,.244,.392],[.38,.368,.392]]);
        intake([[.474,.253,.281],[.485,.253,.35],[.657,.258,.368],[.688,.287,.34]]);
      }
      // 雾灯贴在外侧进气口的同一块斜面上，光束定位仍取主灯。
      const fog=[],x=type==='zc31s'?.603:.622;
      bumperStrip(fog,[[x-.041,.294,.328],[x-.017,.27,.352],
        [x+.017,.27,.352],[x+.041,.294,.328]],true,.003);
      carFacets(parent,fog,new T.MeshStandardMaterial({color:0xffffff,metalness:.58,roughness:.29})).castShadow=false;
      // 从尾门包过后角，底边靠近后杠，上沿向前延伸到油箱盖上方。
      // 正后视图的灯底与尾门折线齐平，外角沿收窄的车肩向上转到侧面。
      bumperStrip(taillights,[[.512,.746,.754],[.625,.746,.949],[.74,.746,.991],
        [.81,.746,1.002],[.8475,.746,1.006]],false,.003,
        [[-1.551,.746,1.008],[-1.51,.867,1.008],[-1.443,.921,1.006],
          [-1.329,.932,.997],[-1.288,.932,.957]]);
      rearPlate(.442,.338,.118);
      // 一体式梯形后视镜，内端直接接窗台。
      const housings=[];
      const rim=[[.646,.98],[.889,.995],[.889,1.083],[.7,1.103]]
        .map(([x,y])=>[x,y,.51-(x-.7)*.12]);
      const cap=rim.map(([x,y,z])=>[x,y,z+.11]);
      for(const side of [-1,1]){
        const ring=points=>side>0?points:points.map(mirror).reverse();
        const a=ring(rim),b=ring(cap);
        panel(grille,a.slice().reverse());
        panel(housings,b);
        for(let i=0;i<a.length;i++){
          const j=(i+1)%a.length;
          carQuad(housings,a[i],a[j],b[j],b[i]);
        }
      }
      carFacets(parent,housings,paint);
      break;
    }
    case 'gt93':
      // 进气口贴合后轮前方的门板。
      for(const side of [-1,1]){
        const points=[[-.762,.473],[-.687,.487],[-.65,.454],[-.693,.346],[-.788,.302]]
          .map(([z,y])=>[side*(carBodySideWidth(body[1][1],body[1][2]-body[1][4],y,shape.sideTaper)+.004),y,z]);
        panel(grille,side===1?points:points.reverse());
      }
      bumperStrip(headlights,[[.31,.55,.568],[.345,.528,.627],[.425,.525,.642],
        [.567,.532,.657],[.618,.535,.644],[.688,.551,.617],[.714,.56,.574]]);
      endPanel(grille,[[-.349,.298],[.349,.298],[.403,.336],[.419,.426],
        [.39,.445],[-.39,.445],[-.419,.426],[-.403,.336]],true);
      bumperStrip(grille,[[.576,.332,.448],[.618,.318,.466],[.704,.37,.459],[.731,.425,.449]]);
      for(const x of [.252,.36,.468,.576])lightPair(circle(x,.793,.048,8),false);
      endPanel(grille,rect(0,.552,.334,.149),false);
      doorMirrors(.876,.898,.434);
      break;
    case 'tour01':
      bumperStrip(headlights,[[.331,.553,.561],[.393,.552,.672],[.712,.561,.696],
        [.802,.565,.695],[.844,.587,.679]]);
      endPanel(grille,[[-.261,.535],[.261,.535],[.348,.664],[.328,.678],
        [-.328,.678],[-.348,.664]],true);
      // 1998 年改款前杠的两层开口，横梁保留车身色。
      bumperStrip(grille,[[0,.225,.269],[.37,.225,.269],[.53,.229,.269],[.581,.255,.269]]);
      bumperStrip(grille,[[0,.286,.339],[.37,.286,.339],[.597,.286,.339],[.625,.325,.339]]);
      bumperStrip(grille,[[.665,.26,.29],[.712,.249,.339],[.782,.25,.34],[.808,.315,.335]]);
      bumperStrip(taillights,[[.359,.638,.661],[.462,.638,.819],[.49,.64,.84],
        [.689,.644,.835],[.759,.659,.815],[.813,.683,.761]],false);
      endPanel(grille,rect(0,.731,.376,.154),false);
      doorMirrors(.883,.975,.611);
      break;
    case 'majesta04':
      // UZS186 前期垂直镀铬格栅、横向灯罩和尾部竖向灯组。
      bumperStrip(headlights,[[.39,.63,.641],[.43,.61,.687],[.48,.605,.701],[.63,.62,.704],[.75,.66,.697],[.81,.715,.685]]);
      bumperStrip(grille,[[0,.555,.739],[.235,.555,.739],[.29,.583,.736],[.302,.694,.728]]);
      bumperStrip(grille,[[0,.286,.399],[.32,.286,.399],[.43,.303,.392],[.53,.35,.379]]);
      bumperStrip(taillights,[[.385,.665,.675],[.444,.672,.84],[.484,.681,.863],[.535,.697,.851],[.551,.713,.73]],false,.004);
      endPanel(grille,rect(0,.759,.41,.126),false);
      doorMirrors(.909,.989,.49);
      break;
    case 'sport95':
      bumperStrip(headlights,[[.303,.537,.546],[.349,.537,.64],[.399,.536,.651],
        [.624,.543,.65],[.693,.55,.64],[.775,.566,.618],[.819,.58,.598]]);
      endPanel(grille,[[-.242,.535],[.242,.535],[.306,.644],[-.306,.644]],true);
      endPanel(grille,[[-.393,.228],[.393,.228],[.375,.374],[.342,.406],
        [-.342,.406],[-.375,.374]],true);
      bumperStrip(grille,[[.472,.26,.36],[.493,.246,.384],[.693,.254,.381],[.744,.281,.36]]);
      // 原厂深色前唇沿下包围绕到两侧。
      bumperStrip(grille,[[0,.149,.196],[.399,.149,.196],[.693,.151,.19],[.865,.152,.181]]);
      roundLights(.607,.777,.068,false);
      roundLights(.443,.777,.066,false);
      endPanel(grille,rect(0,.413,.365,.152),false);
      doorMirrors(.873,.949,.489);
      break;
    case 'saloon03':
      // W211 每侧两只独立椭圆灯，外灯更大，顺着翼子板向上挑。
      bumperStrip(headlights,[[.405,.613,.639],[.423,.59,.677],[.463,.587,.712],
        [.497,.609,.709],[.526,.654,.682]]);
      bumperStrip(headlights,[[.553,.655,.687],[.569,.616,.726],[.607,.595,.758],
        [.652,.592,.758],[.71,.609,.775],[.763,.655,.779],[.8,.717,.772],[.805,.736,.755]]);
      bumperStrip(grille,[[0,.571,.76],[.251,.579,.757],[.316,.606,.751],
        [.366,.676,.745],[.379,.703,.73]]);
      bumperStrip(grille,[[0,.266,.389],[.366,.266,.389],[.431,.272,.372],[.49,.281,.304]]);
      bumperStrip(grille,[[.506,.351,.376],[.581,.269,.378],[.652,.27,.379],
        [.771,.296,.372],[.787,.339,.361]]);
      bumperStrip(taillights,[[.446,.661,.678],[.581,.664,.885],[.605,.666,.9],
        [.706,.677,.864],[.786,.688,.811],[.836,.725,.761]],false,.004);
      endPanel(grille,rect(0,.771,.494,.128),false);
      doorMirrors(.919,1.006,.376);
      break;
    case 'sedan05':
      // 前期 Corolla 的灯内角低，外端沿翼子板向后收尖。前杠下沿留两个独立的侧进气口。
      bumperStrip(headlights,[[.465,.59,.606],[.52,.6,.716],[.59,.611,.763],
        [.732,.648,.795],[.812,.682,.807],[.844,.729,.809]],true,.008,
        [[1.73,.761,.81],[1.6,.797,.806]]);
      bumperStrip(grille,[[0,.572,.734],[.301,.587,.734],[.345,.618,.734],[.411,.721,.735]]);
      bumperStrip(grille,[[0,.282,.415],[.337,.282,.415],[.385,.299,.415],[.446,.399,.415]]);
      bumperStrip(grille,[[.514,.301,.313],[.622,.304,.428],[.732,.313,.466],[.772,.329,.473]]);
      bumperStrip(taillights,[[.384,.752,.776],[.464,.748,.904],[.506,.753,.947],
        [.654,.785,.947],[.788,.829,.943],[.829,.891,.923]],false);
      endPanel(grille,rect(0,.829,.42,.135),false);
      mirrors(.906,1.043,.83);
      break;
    case 'pickup15':{
      // 2015 GUN126R SR5。灯底在前围上近乎水平，绕过翼子板后斜向收尾。
      const inner=[.536,.846,1.006,.478];
      utilityStrip(headlights,[inner,[.754,.859,1.046],[.827,.863,1.059]],
        true,[[2.166,.88,1.061,2.111],[2.064,.887,1.065],[1.816,1.033,1.072]]);
      utilityStrip(grille,[[0,.837,1.006],[.286,.837,1.006],inner]);
      utilityStrip(grille,[[0,.508,.688],[.286,.508,.688],[.444,.508,.685],[.526,.508,.532]]);
      utilityStrip(grille,[[.593,.69,.704],[.68,.516,.701],[.754,.511,.698],[.833,.524,.667]]);
      utilityStrip(taillights,[[.722,.756,1.144],[.806,.754,1.187],[shape.flank,.763,1.175]],false,[[-2.485,.766,1.065],[-2.428,.81,.914]]);
      utilityStrip(grille,[[.21,.605,.721],[.65,.605,.721],[.806,.621,.717]],false);
      utilityStrip(grille,[[0,1.126,1.181],[.147,1.126,1.181]],false);
      utilityStrip(grille,[[0,.559,.659],[.19,.559,.659]],false);
      doorMirrors(.996,1.276,.892,paint,1.42);
      break;
    }
    case 'hiace200':
      utilityStrip(headlights,[[.494,.81,.965],[.505,.81,.978],[.549,.816,1.014],[.749,.821,1.035],[.832,.823,1.041]],true,[[2.003,.827,1.045]]);
      utilityStrip(grille,[[0,.821,.913],[.313,.821,.913],[.412,.9,.913]]);
      utilityStrip(grille,[[0,.54,.694],[.49,.54,.694],[.525,.566,.694]]);
      utilityStrip(grille,[[.673,.455,.55],[.749,.421,.55],[.792,.423,.55]]);
      // H200 后角板保留车身色，灯组截止于离地约 730 mm 的横缝。
      utilityStrip(taillights,[[.709,.733,1.083],[.761,.733,1.194],[.832,.733,1.226]],false,[[-2.184,.747,1.185]]);
      utilityStrip(grille,[[0,.719,1.002],[.34,.719,1.002],[.386,.752,.966]],false);
      utilityStrip(grille,[[0,.435,.509],[.336,.435,.509],[.37,.49,.509]],false);
      utilityStrip(grille,[[0,.373,.393],[.52,.373,.393],[.563,.374,.382]]);
      doorMirrors(.933,1.423,1.671,paint,2.13);
      break;
    case 'van20':
      utilityStrip(headlights,[[.519,.86,.931],[.563,.869,.986],[.859,.913,1.054],[.956,.934,1.061]],true,[[2.112,.996,1.096],[1.997,1.127,1.14]]);
      utilityStrip(grille,[[0,.811,.885],[.44,.811,.885],[.53,.848,.88]]);
      utilityStrip(grille,[[0,.304,.789],[.487,.304,.789],[.563,.33,.781],[.63,.392,.775]]);
      utilityStrip(grille,[[.68,.371,.477],[.787,.371,.711],[.859,.368,.752],[.956,.355,.772]]);
      utilityStrip(grille,[[0,.257,.385],[.767,.257,.385],[.879,.27,.39],[.956,.28,.4]],false);
      utilityStrip(taillights,[[.767,.715,1.161],[.819,.714,1.209],[.879,.717,1.211],[.956,.733,1.203]],false,[[-2.426,.732,1.202]]);
      utilityStrip(grille,[[0,.818,1.046],[.42,.818,1.046]],false);
      doorMirrors(1.06,1.31,1.294,trim,1.55);
      break;
  }

  // VA 前灯的 Blender 网格已经给出鹰眼灯罩外轮廓。统一提高自发光占比，
  // 让灯面保持纯白色块，避免分片法线在小尺寸车库画像里读成斑驳的灯腔细节。
  const lamp=type==='wrxsti'||type==='wrx'
    ?new T.MeshStandardMaterial({color:0xffffff,emissive:0xffffff,emissiveIntensity:head.emissiveIntensity+.34,roughness:.88})
    :head;
  const lens=carFacets(parent,headlights,lamp);
  lens.castShadow=false;
  if(shape.bonnetMesh?.hinge)parent.popups=buildPopups(parent,shape.bonnetMesh,paint,trim,lens);
  // 灯罩已左右对称。取单侧包围盒中心，避免三角扇的首顶点影响灯位。
  const bounds=new T.Box3(),point=new T.Vector3();
  for(let i=0;i<headlights.length;i+=3){
    bounds.expandByPoint(point.set(Math.abs(headlights[i]),headlights[i+1],headlights[i+2]));
  }
  const center=bounds.getCenter(new T.Vector3());
  center.y+=parent.position.y;
  if(shape.headCenter)center.fromArray(shape.headCenter);
  parent.userData.headlamps={center,head:lamp,day:lamp.emissiveIntensity};
  shapeCarFlanks(taillights,shape);
  carFacets(parent,taillights,tail).castShadow=false;
  if(grille.length)carFacets(parent,grille,trim).castShadow=false;

  // FD2 的黑色翼面与同色翼座随同一组件拆装。
  if(shape.mesh?.blade){
    wing=new T.Group();
    carFacets(wing,carMeshPart(shape.mesh,'wing'),paint);
    carFacets(wing,carMeshPart(shape.mesh,'blade'),trim);
  }else if(shape.mesh?.wing){
    wing=new T.Mesh(carFacetGeometry(carMeshPart(shape.mesh,'wing')),paint);
    wing.castShadow=wing.receiveShadow=true;
  }else if(shape.wingArch){
    // A80 翼面顺着两端弯入支座，两个开口端都埋在厢盖里。
    wing=new T.Group();
    const {loft,finish}=vehicleParts(wing);
    const half=side=>shape.wingArch.map(([x,h,w,t,rear,front])=>[
      [side*(x-w),h-t,rear],[side*(x+w),h+t,rear],
      [side*(x+w),h+t-.009,front],[side*(x-w),h-t-.009,front]
    ]);
    loft(paint,[...half(-1).reverse(),...half(1)],false);
    finish();
  }else if(shape.spoiler){
    const {z,y,base,span,rise,chord,sweep,thickness=.021}=shape.spoiler;
    wing=new T.Group();
    const {loft,finish}=vehicleParts(wing);
    for(const side of [-1,1]){
      const ring=(h,x,w,front,rear)=>[
        [side*x-w,h,z+front],[side*x+w,h,z+front],[side*x+w,h,z+rear],[side*x-w,h,z+rear]
      ];
      loft(paint,[
        ring(base,span-.094,.064,sweep,-chord*.6),
        ring(y-rise,span-.046,.041,chord-.009,-chord+.009)
      ]);
    }
    loft(paint,[-span,-span*.64,span*.64,span].map(x=>{
      const h=Math.abs(x)===span?y-rise:y;
      return [[x,h-thickness,z-chord],[x,h+thickness,z-chord],
        [x,h+thickness-.008,z+chord],[x,h-thickness-.008,z+chord]];
    }));
    finish();
  }else if(shape.wing){
    const [z,y,height]=shape.wing;
    wing=new T.Group();
    carBox(wing,trim,1.52,.062,.235,0,y,z);
    for(const side of [-1,1]){
      const support=carBox(wing,trim,.088,height,.126,side*.625,y-height*.5,z);
      support.rotation.x=-.25;
    }
  }
  if(wing){
    wing.name='Factory rear wing';
    wing.userData.hideInHoodView=true;
    parent.add(wing);
  }
  return wing;
}

// OEM swaps use shell coordinates. Street and GT share a deck footprint.
export function buildRearWing(shape,style,paint,trim){
  const wing=new T.Group();
  wing.userData.hideInHoodView=true;
  if(style===shape.wingFit.swap){
    wing.name=style+' OEM rear wing';
    carFacets(wing,carMeshPart(CAR_SHAPES[style].mesh,'wing'),paint);
    return wing;
  }
  const {seat,span}=shape.wingFit,gt=style==='gt',material=gt?trim:paint;
  const {loft,finish}=vehicleParts(wing);
  const half=gt?span:span-.08,h=gt?.258:.108,chord=gt?.103:.068;
  const z=gt?-.072:-.033;
  wing.name=gt?'GT rear wing':'Street rear wing';
  wing.position.set(0,seat,shape.body[0][0]+.264);
  for(const side of [-1,1]){
    const foot=(x,y,w,back,front)=>[
      [x-w,y,front],[x+w,y,front],[x+w,y,back],[x-w,y,back]
    ];
    loft(material,[
      foot(side*.485,0,.020,-.044,.044),
      foot(side*(gt?.485:.535),h,gt?.009:.027,z-chord*.55,z+chord*.55)
    ],false);
    if(gt){
      const plate=x=>[[x,h-.070,z-.080],[x,h+.060,z-.130],
        [x,h+.038,z+.074],[x,h-.041,z+.126]];
      loft(material,[plate(side*half-.006),plate(side*half+.006)]);
    }
  }
  const section=(x,y,sweep)=>[
    [x,y-.010,z-chord+sweep],[x,y+.021,z-chord+sweep],
    [x,y+.009,z+chord+sweep],[x,y-.019,z+chord+sweep]
  ];
  loft(material,gt?[section(-half,h,0),section(half,h,0)]:[
    section(-half,h-.025,.022),section(-.55,h,0),section(.55,h,0),section(half,h-.025,.022)
  ]);
  finish();
  return wing;
}
