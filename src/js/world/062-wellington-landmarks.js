// OSM 轮廓投影到与路网相同的 UTM 世界坐标。x 向东、z 向南，尺寸单位为米。
// yaw 绕世界 Y 轴旋转。blocks 是由手作模型替代的原地图建筑中心（整数米）。
const WELLINGTON_LANDMARKS=[
  {n:'蜂巢大厦',x:13,z:-896,driveX:6,driveZ:-847,blocks:[[5,-896],[13,-896]],model:wellingtonBeehive},
  {n:'国会大厦',x:-12.5,z:-966,driveX:102,driveZ:-978,blocks:[[-12,-966]],model:wellingtonParliament},
  {n:'蒂帕帕博物馆',x:496,z:409,yaw:-2.8,driveX:463,driveZ:509,blocks:[[496,409],[435,443],[441,427]],model:wellingtonTePapa},
  {n:'惠灵顿火车站',x:345,z:-854,yaw:-35.7,driveX:402,driveZ:-814,blocks:[[345,-854]],model:wellingtonStation},
  {n:'天空体育场',x:771,z:-1514,yaw:12.62,driveX:863,driveZ:-1456,blocks:[[716,-1528],[760,-1442],[784,-1596],[829,-1511]],model:wellingtonStadium},
  {n:'圣心主教座堂',x:-81,z:-1081,driveX:-81,driveZ:-1064,model:wellingtonBasilica},
  {n:'西风计',x:1747,z:2808,driveX:1744,driveZ:2835,model:wellingtonZephyrometer},
  {n:'迈克尔·福勒中心',x:159,z:332,yaw:-19.8,driveX:118,driveZ:374,blocks:[[159,332]],model:wellingtonFowler},
  // Use the same oriented footprint centres as import-wellington.py.
  {n:'旧政府大楼',previewYaw:2.55,x:138.8,z:-769.3,yaw:36.8,driveX:106,driveZ:-810,entranceZ:-17.8,blocks:[[139,-769]],model:wellingtonOldGovernment},
  {n:'圣保罗主教座堂',driveX:105,driveZ:-1131,x:76,z:-1131,yaw:.2,blocks:[[76,-1131]],model:wellingtonStPaulCathedral},
  {n:'旧圣保罗教堂',x:320,z:-1145,yaw:-.28,driveX:283,driveZ:-1145,blocks:[[320,-1145]],model:wellingtonOldStPauls},
  {n:'国家战争纪念馆',driveX:100,driveZ:1422,x:114.9,z:1384.5,yaw:-21.1,blocks:[[115,1384],[110,1399]],model:wellingtonCarillon},
  {n:'Basin Reserve 板球场',x:380,z:1528,yaw:-22.68,driveX:347,driveZ:1618,rx:103,rz:88,model:wellingtonBasinReserve},
  {n:'Embassy 剧院',previewYaw:-1.15,driveX:711,driveZ:831,x:704,z:853,yaw:-21.1,blocks:[[704,853]],model:wellingtonEmbassy},
  {n:'圣詹姆斯剧场',previewYaw:1.2,driveX:332,driveZ:721,x:314,z:755,yaw:68.4,blocks:[[314,755]],model:wellingtonStJames},
  {n:'总督府',driveX:418,driveZ:2190,x:464,z:2190,yaw:25.3,blocks:[[464,2190]],model:wellingtonGovernmentHouse},
  {n:'Hunter 大楼',driveX:-648,driveZ:169,x:-603.2,z:185.8,yaw:93.7,blocks:[[-603,186]],model:wellingtonHunter},
  {n:'惠灵顿机场航站楼',x:3084,z:4652,yaw:88.52,driveX:3205,driveZ:4655,blocks:[[3084,4652]],model:wellingtonAirport},
  {n:'Pātaka 美术馆',driveX:4898,driveZ:-17299,x:4846,z:-17311,yaw:-95,rx:28,rz:16,model:wellingtonPataka},
  {n:'Petone 移民博物馆',driveX:8560,driveZ:-6581,x:8555,z:-6567,yaw:-18.6,blocks:[[8555,-6567]],model:wellingtonPetoneSettlers},
  {n:'惠灵顿缆车顶站',x:-714,z:-109,yaw:18.74,driveX:-744,driveZ:-101,blocks:[[-714,-109]],model:wellingtonCableCar}
];

// 平面轮廓沿 Y 轴拉伸，用于不规则建筑和伸入地形的基座。
function wellingtonFootprint(add,points,bottom,top,color){
  const shape=new T.Shape(points.map(([x,z])=>new T.Vector2(x,-z)));
  const geometry=new T.ExtrudeGeometry(shape,{depth:top-bottom,bevelEnabled:false});
  geometry.rotateX(-Math.PI/2);
  add(geometry,color,0,bottom,0);
}

// 蜂巢大厦：约 54 m 直径的基座，圆鼓上方为六圈逐层收分的办公室和顶部两层。
function wellingtonBeehive(add,box){
  const stone=0xa3917c,glass=0x3c4750,trim=0x8a7a66,roof=0x6d6558,segments=48;
  add(new T.CylinderGeometry(27,27,9,segments),stone,0,.5,0);
  add(new T.CylinderGeometry(24.5,24.5,18,segments),glass,0,12,0);
  for(let i=0;i<32;i++){
    const angle=i*Math.PI/16;
    add(new T.CylinderGeometry(.55,.65,16,8),stone,25*Math.cos(angle),13,25*Math.sin(angle));
  }
  for(let floor=0;floor<6;floor++){
    const y=21+6.2*floor,r=26-1.2*floor;
    add(new T.CylinderGeometry(r-.55,r-.55,5.65,segments),glass,0,y+2.825,0);
    add(new T.CylinderGeometry(r-.18,r,.55,segments),stone,0,y+5.925,0);
  }
  // Thin mullions follow each receding office floor. The copper roof has
  // two levels of glazing below the flagstaff.
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16;
    for(let floor=0;floor<6;floor++){
      const r=25.48-1.2*floor;
      box(r*Math.cos(a),23.82+6.2*floor,r*Math.sin(a),.29,5.64,.29,0xc2b5a3);
    }
    add(new T.BoxGeometry(.33,12.7,.33).rotateX(-.39).translate(0,0,16.6).rotateY(a),trim,0,64.2,0);
  }
  add(new T.CylinderGeometry(14,19,12,segments),0x687b74,0,64.2,0);
  for(const [y,r] of [[61.2,18.24],[66.2,16.18]])add(new T.CylinderGeometry(r-.93,r,2.25,segments),glass,0,y,0);
  box(0,3.7,26.4,12,7.4,2.4,glass);
  box(0,7.3,26.5,15,.56,4.5,0xb1a68d);
  add(new T.CylinderGeometry(14,14,1.8,segments),trim,0,71.1,0);
  add(new T.CylinderGeometry(.12,.18,5,8),roof,0,74.5,0);
}

function wellingtonParliament(add,box){
  const granite=0x9da19f,light=0xb0b4b2,base=0x8b8f8d,roof=0x4f5553;
  box(-1,0,0,74,8,72,base);
  box(-5,12,0,65,16,70,granite);
  box(-2,21.2,0,70,4.4,72,light);
  box(-2,24,0,68,1.2,70,roof);
  for(let k=0;k<13;k++){
    add(new T.CylinderGeometry(.9,1.05,15.5,10),light,34,11.75,-31.2+k*5.2);
  }
  box(34,19.6,0,6,1.6,69,light);
  for(let i=0;i<7;i++)box(34.5+i*.53,4.08-i*.28,0,6,.42,22,light);
  for(const side of [-1,1]){
    for(let j=0;j<11;j++){
      const x=-34+j*5.8;
      for(const y of [8.5,14.9]){
        box(x,y,side*35,2.3,3.65,.4,0x384a50);
        box(x,y,side*35.25,.16,3.65,.17,light);
      }
      box(x+2.7,12,side*35.15,.6,15.5,.65,light);
    }
    for(const y of [5,11.3,19.5])box(-5,y,side*35.3,66,.62,1.1,light);
    box(18,24,side*24,12,3,12,granite);
  }
  for(let i=-1;i<=1;i++)box(28,7,i*5.2,1,6,3,0x58463d);
  for(let bay=0;bay<13;bay++){
    const z=-30+bay*5;
    for(const y of [8.6,14.8]){
      box(27.55,y,z,.25,3.1,1.7,0x414b4e);
      box(27.7,y-1.62,z,.55,.28,2.2,light);
    }
  }
}

function wellingtonTePapa(add,box){
  const wall=0xb7b0a3,copper=0x71624e,base=0x8f887b,glass=0x2f3a40,roof=0x5c564c;
  const outline=[[-23,-9],[-10,-32],[1,-23],[35,-59],[64,-83],[58,-71],[72,-57],
    [61,-43],[55,-1],[72,13],[55,32],[42,70],[44,83],[-62,48],[-69,55],
    [-72,51],[-47,25],[-51,15],[-67,9],[-72,-26]];
  wellingtonFootprint(add,outline,-4,6,base);
  wellingtonFootprint(add,outline.map(([x,z])=>[x*.96,z*.96]),6,18,wall);
  box(26,21.5,27,48,7,49,copper);
  box(26,25.6,27,48,1.2,49,roof);
  box(48,13,-33,18,14,31,glass);
  // Offset copper and glazed volumes break up the broad harbour frontage.
  wellingtonFootprint(add,[[-46,9],[-12,-12],[10,10],[-8,43],[-42,36]],17,23,0x858e86);
  wellingtonFootprint(add,[[1,-21],[34,-56],[55,-42],[31,-3]],16,21,0xa4aaa0);
  for(const [i,[x,z]] of outline.entries()){
    const [u,v]=outline[(i+1)%outline.length],w=Math.hypot(u-x,v-z);
    if(w<16)continue;
    const a=Math.atan2(z-v,u-x);
    const strip=(t,y,width,h,depth,c)=>add(new T.BoxGeometry(width,h,depth).rotateY(a),c,
      (x+t*(u-x))*.96,y,(z+t*(v-z))*.96);
    strip(.5,10,w*.93,7,.9,glass);
    strip(.5,14,w*.96,.7,1.6,0xe3dcca);
    const count=Math.round(w/5);
    for(let j=0;j<count;j++)strip((j+.5)/count,10,.45,7.7,1.2,0xb7b7a7);
  }
  box(-13,5,58,28,10,5,glass);
  box(-13,10.1,59,31,.78,9,copper);
  // Copper panel seams around the raised exhibition hall.
  for(let x=5;x<50;x+=4){
    box(x,21.5,51.55,.14,6.8,.2,roof);
    box(x,21.5,2.45,.14,6.8,.2,roof);
  }
}

// 火车站主楼沿站前广场展开，后方北翼沿站台延伸。
function wellingtonStation(add,box){
  const buff=0xc4b18e,band=0xd8c9a8,roof=0x5a5348,dark=0x6e6252;
  const outline=[[-48,65],[60,65],[60,2],[24,2],[24,16],[-28,13],[-30,-36],
    [-46,-36],[-46,-70],[-60,-70],[-60,-24],[-50,-20],[-50,23],[-55,23],[-54,37],[-48,37]];
  wellingtonFootprint(add,outline,-4,16,buff);
  wellingtonFootprint(add,outline,16,17,roof);
  box(4,1,68,35,6,8,band);
  for(let k=0;k<8;k++){
    add(new T.CylinderGeometry(.65,.78,11.5,10),band,-10+k*4,9.75,69.5);
  }
  box(4,16.5,68,35,2.4,8,band);
  wellingtonPediment(add,4,17.7,68,35,5,8,band);
  const clock=new T.CylinderGeometry(1.2,1.2,.3,20).rotateX(Math.PI/2);
  add(clock,band,4,19.6,72.1);
  box(4,20,72.29,.13,.85,.1,dark);
  box(4.34,19.6,72.29,.75,.13,.1,dark);
  for(const x of [-6,0,6,12]){
    box(x,2.4,65.2,2.8,4.8,.45,dark);
    box(x,4.9,65.3,3.3,.32,.65,band);
  }
  for(let k=0;k<10;k++)for(const y of [5,11]){
    box(60,y,6+k*5.8,.45,3.6,2.2,dark);
    box(-60,y,-66+k*4.1,.45,3.6,1.75,dark);
  }
  for(const y of [2,9,15.4]){
    box(5,y,65.12,107,.39,.52,band);
    box(60.12,y,33,.52,.39,62,band);
    box(-60.12,y,-47,.52,.39,46,band);
  }
  for(let k=0;k<12;k++){
    const x=-41+k*8.5;
    box(x,6,65,.95,3.8,.35,dark);
    box(x,12,65,.95,3.2,.35,dark);
    box(x,10.3,65.15,1.5,.25,.55,band);
  }
}

function wellingtonPediment(add,x,y,z,width,height,depth,color){
  const shape=new T.Shape([new T.Vector2(-width/2,0),new T.Vector2(width/2,0),new T.Vector2(0,height)]);
  const geometry=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false});
  add(geometry,color,x,y,z-depth/2);
}

// 约 190 × 236 m 的椭圆外缘，连续环形看台和屋盖围绕球场开口。
function wellingtonStadium(add,box){
  const oval=(profile,color)=>{
    const geometry=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),64);
    geometry.scale(95,1,118);
    add(geometry,color);
  };
  oval([[.7,0],[.73,5],[.9,17],[.96,23.8],[1,24],[1,-4],[.7,-4],[.7,0]],0x98a0a5);
  oval([[.7,.25],[.72,3],[.91,18],[.91,17],[.7,0],[.7,.25]],0x6f7d8c);
  oval([[.8,25],[1,26],[1,24],[.8,23.5],[.8,25]],0x8b9399);
  const pitch=new T.CylinderGeometry(1,1,4.4,64).scale(71,1,88);
  add(pitch,0x3e6e3c,0,-1.95,0);
  oval([[.73,3],[.81,10],[.81,9.3],[.73,2.6]],0xc8b450);
  oval([[.806,10],[.92,20],[.92,18.9],[.806,9]],0xd9bf57);
  oval([[1,15.5],[1.004,15.5],[1.004,19],[1,19]],0x304f60);
  oval([[.78,23.5],[.78,25],[.82,25],[.82,23.5]],0xdedecf);
  for(let k=0;k<64;k++){
    const a=k*Math.PI/32,s=Math.sin(a),c=Math.cos(a);
    add(new T.BoxGeometry(.89,23,1.3).rotateY(a),0xc4ccd0,95*s,11.5,118*c);
    if(k%4===0){
      add(new T.BoxGeometry(6,4,1.4).rotateY(a),0x1c3543,95*s,2,118*c);
      add(new T.BoxGeometry(1,.6,21).rotateY(a),0xe5e4d9,86*s,25.72,106*c);
    }
  }
  for(const side of [-1,1]){
    box(side*34,.33,0,.38,.06,106,0xedecdf);
    for(const z of [22,53])box(0,.33,side*z,68,.06,.41,0xedecdf);
    for(const x of [-2.8,2.8])box(x,6,side*49,.26,12,.26,0xffffff);
    box(0,3,side*49,5.8,.26,.26,0xffffff);
  }
  box(0,.33,0,68,.06,.41,0xedecdf);
}

// Hill Street basilica. The portico projects from the eastern end.
function wellingtonBasilica(add,box){
  const lime=0xe6dfce,roof=0x696b66,trim=0xc4b9a6,glass=0x374b57;
  box(-2,3,0,34,16,18,lime);
  box(-2,12,0,33,9,12,lime);
  for(const s of [-1,1]){
    add(new T.BoxGeometry(34,.45,8.3).rotateX(s*.6),roof,-2,18.6,s*3.36);
    for(let i=-3;i<=3;i++){
      const x=i*4.2-2;
      box(x,6.5,s*9,1.72,6,.38,glass);
      box(x,14,s*6,1.72,3,.34,glass);
      box(x+1.66,6,s*9,.65,10,.72,trim);
    }
    box(-2,11,s*9.1,34.8,.4,.85,trim);
    box(15.4,6,s*5,1.3,6,2.3,glass);
  }
  for(let k=0;k<6;k++)add(new T.CylinderGeometry(.52,.66,11,10),lime,18,6,-7.5+k*3);
  box(16.6,11.9,0,5,1.25,19,trim);
  wellingtonPediment((g,c)=>add(g.rotateY(Math.PI/2),c,14.2,12.5,0),0,0,0,19,4,5,lime);
  box(15,4,0,1,7,4.4,glass);
  for(let i=0;i<4;i++)box(17+i*.6,.7-i*.2,0,5,.35,19,trim);
}

// Evans Bay 的风力雕塑，姿态取静态示意。Wellington Sculpture Trust 标注总高 33 m。
function wellingtonZephyrometer(add){
  const tower=0x6d787c,orange=0xdb6b32;
  add(new T.CylinderGeometry(1.5,1.8,8,24),tower,0,3,0);
  const shaft=new T.CylinderGeometry(.14,.52,26,12).translate(0,13,0).rotateZ(.14);
  add(shaft,orange,0,7,0);
  add(new T.CylinderGeometry(1.92,2.12,1.1,20),0x44535a,0,.4,0);
  for(const y of [1.2,5.45,6.55])add(new T.CylinderGeometry(1.68,1.72,.21,24),0xbac3be,0,y,0);
  add(new T.CylinderGeometry(.75,.75,3.6,16).rotateX(Math.PI/2),0x394851,0,6.85,0);
  for(const z of [-1.86,1.86])add(new T.CylinderGeometry(.45,.45,.13,12).rotateX(Math.PI/2),orange,0,6.85,z);
}

function wellingtonFowler(add,box){
  const white=0xdcdacc,glass=0x2e3942,fold=0xc9c5b6,base=0xa9a496;
  const outline=[[17,24],[22,8],[21,-28],[14,-44],[1,-50],[-13,-47],[-23,-36],
    [-22,6],[-14,16],[-24,23],[-24,41],[-12,41],[-12,49],[9,50],[10,42],[22,42],[22,24]];
  wellingtonFootprint(add,outline,-4,6.8,base);
  wellingtonFootprint(add,outline.map(([x,z])=>[x*.92,z*.95]),6.8,15,glass);
  wellingtonFootprint(add,outline,15,16,white);
  for(let i=0;i<outline.length;i++){
    const [x,z]=outline[i],[u,v]=outline[(i+1)%outline.length];
    const m=Math.ceil(Math.hypot(x-u,z-v)/4);
    for(let j=0;j<m;j++)box(x+(u-x)*j/m,9,z+(v-z)*j/m,.8,13,.8,white);
  }
  box(0,3.16,49,19,6.4,3,glass);
  box(0,6.65,49,21,.55,8,fold);
  for(let k=0;k<5;k++)wellingtonPediment(add,0,16,-30+k*14,36,4,14,fold);
}

// —— 2026-12-13 扩充（用户请求「惠灵顿多添一些」）：以下模型坐标取自 OSM 轮廓
// （tools/find-nz-landmarks.py），尺寸=OSM 最小外接矩形实测，样式按实景照片程序化示意 ——

// OSM 25636378, expressed along the long axis of the surveyed footprint.
function wellingtonOldGovernment(add,box){
  const wood=0xcdbfa5,trim=0xeee5ce,roof=0x5c5850,glass=0x435564;
  const outline=[[-40,-25.8],[-24.4,-25.8],[-24.4,-14.5],[-22.7,-12.9],[-7.7,-12.9],
    [-7.7,-17.6],[7.7,-17.6],[7.7,-12.9],[22.6,-12.9],[24.4,-14.7],[24.4,-25.8],
    [40,-25.8],[40,25.8],[20,25.8],[20,8],[21.5,8],[21.5,3],[-21.5,3],
    [-21.5,8],[-20,8],[-20,25.5],[-40,25.5]];
  wellingtonFootprint(add,outline,-3,11.6,wood);
  wellingtonFootprint(add,outline,11.6,12.3,trim);
  wellingtonFootprint(add,outline,12.3,13.6,roof);
  for(const side of [-1,1]){
    box(side*31,13.6,0,14,2,48,roof);
    for(let k=0;k<4;k++)for(const y of [2.6,6.5,10]){
      const x=side*(23+k*4.65),z=side>0?25.86:25.56;
      box(x,y,z,1.82,2.45,.35,glass);
      box(x,y,z+.2,.13,2.46,.16,trim);
      box(x,y-1.25,z+.11,2,.2,.48,trim);
      box(side*20,y,9.75+k*4.18,.34,2.42,1.8,glass);
      box(side*(2.7+k*4.8),y,3.06,1.84,2.4,.37,glass);
    }
    for(let k=-6;k<=6;k++)for(const y of [2.6,6.5,10]){
      box(side*40.06,y,k*3.8,.16,2.4,1.6,glass);
      box(side*40.14,y-1.25,k*3.8,.35,.2,2,trim);
    }
    for(let k=0;k<4;k++)for(const y of [2.6,6.5,10]){
      box(side*(26+k*3.9),y,-25.9,1.6,2.4,.25,glass);
      box(side*(26+k*3.9),y-1.25,-26,2,.2,.4,trim);
    }
    for(let k=0;k<4;k++)for(const y of [2.6,6.5,10]){
      box(side*(10+k*4),y,-13,1.6,2.4,.25,glass);
    }
  }
  box(0,13.6,-5,50,2,12,roof);
  for(let k=0;k<5;k++)box(-6+k*3,6,-17.8,.6,12,.7,trim);
  wellingtonPediment(add,0,12.3,-16.1,16,3.5,4.4,trim);
  for(const s of [-1,1])for(const k of [-1,1]){
    box(s*30,14,k*15,2,3.8,2.3,wood);
    box(s*30,15.88,k*15,2.5,.41,2.8,trim);
  }
}

// A shallow barrel vault, a pink concrete screen and the recessed southern entrance.
function wellingtonStPaulCathedral(add,box){
  const concrete=0xcaa995,trim=0xead8be,roof=0x637976,glass=0x35505a;
  box(0,7,0,30,14,83,concrete);
  box(0,14,-3,20,10,72,trim);
  const arch=new T.CylinderGeometry(10.7,10.7,74,20,1,false,-Math.PI/2,Math.PI)
    .rotateX(-Math.PI/2).scale(1,.54,1);
  add(arch,roof,0,19,-3);
  for(const s of [-1,1]){
    for(let i=-6;i<=6;i++){
      const z=i*6;
      box(s*15.02,8,z,1.2,16,1.1,trim);
      box(s*15.05,7,z+2.9,.36,9,2.15,glass);
      box(s*10,16,z,.5,3.65,3.7,glass);
    }
    box(s*15,14,0,2.7,.75,83,trim);
    box(s*12.6,11.5,39,7,23,9,concrete);
    for(let j=-1;j<=1;j++)box(s*12.6+j*1.9,14,43.6,.8,13,.5,glass);
    box(s*12.6,23,39,7.4,.55,9.6,trim);
  }
  box(0,11,41.55,16.6,22,2,trim);
  box(0,9.3,42.65,14,17,.42,glass);
  for(let i=-4;i<=4;i++)box(i*1.52,10,43,.42,19,.53,trim);
  box(0,5,43.2,16,.68,3.4,concrete);
  box(0,23.7,42.35,.4,7,.46,roof);
  box(0,25,42.35,3.7,.4,.46,roof);
  box(-10.7,15.5,-35,10,31,11,concrete);
  for(let k=-1;k<=1;k++)box(-10.7+k*2.5,25,-40.6,1.43,8,.52,glass);
  box(-10.7,31,-35,10.5,1,11.6,trim);
}

// Old St Paul's. The west porch faces Mulgrave Street. The weatherboards
// are light on the outside, unlike the exposed timber of the interior.
function wellingtonOldStPauls(add,box){
  const wood=0xe8e2d1,trim=0xfffae8,roof=0x535c60,glass=0x293e4b;
  box(0,3.15,0,34,6.3,14,wood);
  box(0,5,0,32,10,8,wood);
  box(5,3.5,0,9,7,26,wood);
  for(const s of [-1,1]){
    add(new T.BoxGeometry(33,.32,7.2).rotateX(s*.91),roof,0,12.6,s*2.17);
    add(new T.BoxGeometry(35,.32,5.55).rotateX(s*.69),roof,0,7.78,s*5.5);
    add(new T.BoxGeometry(7.3,.4,27.4).rotateZ(-s*.82),roof,5+s*2.48,9.5,0);
    wellingtonPediment(add,5,7,s*12.9,9,5.2,.4,wood);
    for(let i=-1;i<=1;i++)box(5+i*1.81,5.25,s*13.12,1.23,5.3,.32,glass);
    for(let i=-4;i<=4;i++){
      const x=3.55*i;
      if(x>0&&x<10)continue;
      box(x,3.2,s*7.04,1.17,4,.3,glass);
      box(x,3.2,s*7.23,.1,4,.12,trim);
      box(x-1.44,3,s*7,.4,6,.9,trim);
    }
  }
  box(-14.9,8,0,5.65,16,5.65,wood);
  box(-14.9,16,0,6.2,.65,6.2,trim);
  for(let k=-1;k<=1;k++)box(-17.76,12.75,k*1.42,.3,3,.87,glass);
  add(new T.CylinderGeometry(2.55,4.34,2,4).rotateY(Math.PI/4),roof,-14.9,17.18,0);
  add(new T.ConeGeometry(2.48,10,8),roof,-14.9,23,0);
  box(-14.9,28,0,.13,1.55,.13,trim);
  box(-14.9,28.29,0,.13,.13,1.1,trim);
  box(-17.8,1.83,0,.38,3.65,2.5,0x6c4330);
  box(-17.8,3.98,0,2.16,.4,4.4,roof);
}

// 国家战争纪念馆钟塔（Pukeahu，51m 装饰艺术塔 + 铜穹顶 + 廊厅）。
function wellingtonCarillon(add,box){
  const stone=0xbcb8ac,stoneHi=0xd2cec2,copper=0x5e7d7a,roof=0x5c5850;
  box(0,4,15,12.4,12,20.3,stone);
  box(0,10.6,15,13,1.2,21,roof);
  box(0,9,0,12,18,12,stone);
  box(0,19.5,0,13.5,2.2,13.5,stoneHi);
  box(0,25.5,0,11,10,11,stone);
  box(0,31.5,0,12,1.4,12,stoneHi);
  box(0,36,0,9.5,7,9.5,stoneHi);
  for(const side of [-1,1]){
    for(const i of [-1,0,1]){
      box(side*4.78,36,i*2.12,.24,5.9,1.28,0x354749);
      box(i*2.12,36,side*4.78,1.28,5.9,.24,0x354749);
      box(side*5.55,25,i*2.88,.33,9,1.4,0x645e52);
      box(i*2.88,25,side*5.55,1.4,9,.33,0x645e52);
      box(i*3.36,5,25.15,2.1,8,.42,copper);
    }
    for(const k of [-1,1])box(side*5.1,17,k*5.1,1.6,32,1.6,stoneHi);
    for(let k=0;k<5;k++)box(side*6.22,4.8,8+k*3.7,.38,7.8,1.6,copper);
  }
  add(new T.CylinderGeometry(5.6,5.6,2.6,12),copper,0,40.8,0);
  add(new T.SphereGeometry(5.2,12,8,0,Math.PI*2,0,Math.PI/2),copper,0,42,0);
  add(new T.CylinderGeometry(.3,.5,4,8),copper,0,49,0);
}

// Basin Reserve：板球场（椭圆围栏 + 场地 + 看台 + 两座旧灯塔杆，OSM 206×176m）。
function wellingtonBasinReserve(add,box){
  const wallC=0x8f949a,pitch=0x3e6e3c,stand=0xa8adb2;
  const ring=new T.CylinderGeometry(1,1,4.4,48,1,true).scale(100,1,86);
  add(ring,wallC,0,2.2,0);
  add(new T.CylinderGeometry(88,88,1,48).scale(1,1,.86),pitch,0,.5,0);
  box(0,1.08,0,3.7,.12,22,0xd7b87a);
  for(const s of [-1,1]){
    box(0,1.16,10*s,4.6,.11,.24,0xffffff);
    for(let i=-1;i<=1;i++)box(.26*i,1.55,10*s,.1,1,.1,0xf1e8d2);
    for(let i=-2;i<=2;i++){
      const a=(s===1?0:Math.PI)+i*.25;
      const part=(w,y,h,d,c)=>add(new T.BoxGeometry(w,h,d).rotateY(a),c,85*Math.cos(a),y,-72*Math.sin(a));
      part(15,3,6,20,stand);
      add(new T.BoxGeometry(14,1,20).rotateZ(.38).rotateY(a),0x417074,84*Math.cos(a),6,-72*Math.sin(a));
      if(s===-1){
        part(18,13,.85,21,0xe0e2d7);
        for(const dz of [-8,8])add(new T.BoxGeometry(.6,9,.6).translate(5,0,dz).rotateY(a),wallC,85*Math.cos(a),8.5,-72*Math.sin(a));
      }
    }
    add(new T.CylinderGeometry(.5,.83,26,8),wallC,s*76,13,41);
    box(s*76,26,41,7.6,2.3,1,0x4d5d63);
    for(let j=-2;j<=2;j++)box(s*76+j*1.45,26,40.44,1.1,1.7,.28,0xfff1c6);
  }
}

// Repeated plaster window surrounds, used by both historic theatres.
function wellingtonBays(box,count,spacing,z,heights,trim,glass){
  for(let i=0;i<count;i++){
    const x=(i-(count-1)/2)*spacing;
    for(const y of heights){
      box(x,y,z,spacing*.67,3.12,.48,trim);
      box(x,y,z+Math.sign(z)*.26,spacing*.54,2.75,.19,glass);
      box(x,y,z+Math.sign(z)*.38,.13,2.75,.12,trim);
      box(x,y+.58,z+Math.sign(z)*.38,spacing*.55,.17,.12,trim);
    }
  }
}

// Embassy 剧院（Kent Terrace 装饰艺术影院，竖梯塔）。
function wellingtonEmbassy(add,box){
  const cream=0xe0d2b9,trim=0xffedce,accent=0x874436;
  box(4,7,0,42,14,27,cream);
  box(4,14,0,43,.65,28,trim);
  box(6,15,0,32,4,23,0x766256);
  box(-19,8,0,12,16,28,cream);
  box(-19,16,0,13,.7,29,trim);
  for(const s of [-1,1]){
    wellingtonBays(box,8,4.02,s*13.52,[6.8,11.2],trim,0x374450);
    box(-25.08,10,s*10,.6,13,2,accent);
    box(-25.2,9,s*6,.55,8,3.1,0x304451);
    box(-25.43,9,s*6,.19,8,.2,cream);
    box(-22,11,s*14.11,1,10,.39,accent);
  }
  for(let k=-3;k<=3;k++)box(-25.1,2,k*2.32,.5,4,1.92,0x35444c);
  box(-25.74,4.18,0,3.1,.58,22,accent);
  box(-25.82,4.68,0,3.2,.54,22.3,trim);
  box(-25.24,11,0,1.1,14,4,accent);
  for(let i=0;i<6;i++)box(-25.82,6.3+i*2,0,.2,1.42,2.7,trim);
}
function wellingtonStJames(add,box){
  const brick=0x974f3b,cream=0xead4b0,roof=0x58565a,glass=0x3a4750;
  box(-3,7,0,47,14,38,brick);
  box(-3,14,0,48,.81,39,roof);
  box(-8,12,4,18,24,32,0x78443a);
  box(-8,24,4,19,.83,33,roof);
  box(22,8,0,10,16,49,cream);
  for(const s of [-1,1]){
    box(22,16.44,s*18,11,1.2,13,cream);
    for(let j=-1;j<=1;j++)box(27.2,10,s*18+j*3,.53,8,1.93,glass);
    for(let i=-4;i<=3;i++)box(4*i,8,s*19.1,1.8,6,.4,glass);
  }
  for(let k=-6;k<=6;k++){
    const z=k*3.4;
    box(27.13,2,z,.54,4,2.7,glass);
    box(27.16,8.1,z,.56,4,1.86,glass);
    box(27.16,12.6,z,.56,3.2,1.86,glass);
    box(27.31,9.8,z+1.55,.86,11,.59,0xf6edcf);
  }
  box(27.4,15.68,0,1.6,.74,49,cream);
  box(27.8,4.65,0,3.2,.56,49,0x863028);
  box(28,5.2,0,3.3,.52,49,0xf4d98d);
}

// 总督府（Newtown 白色府邸 + 门廊柱 + 旗杆）。
function wellingtonGovernmentHouse(add,box){
  const white=0xe6e2d8,roof=0x54514c,trim=0xcfc9ba;
  box(0,7,0,42,14,20,white);
  for(const s of [-1,1]){
    box(s*34,5.2,-3,31,10.4,20,white);
    box(s*42,5,-15,16,10,20,white);
    box(s*42,10,-15,17,1,21,roof);
    for(const side of [-1,1]){
      add(new T.BoxGeometry(32,.62,12.3).rotateX(side*.49),roof,s*34,13,-3+side*5.25);
      for(let i=0;i<6;i++){
        const x=s*(24+i*4.44);
        for(const y of [3.2,7.65]){
          box(x,y,-3+side*10.03,2,2.78,.39,0x35454d);
          box(x,y,-3+side*10.26,.15,2.8,.16,trim);
        }
      }
    }
    wellingtonBays(box,9,4.1,s*10.03,[3.4,9.45],trim,0x415460);
    for(const x of [12,32])box(s*x,14,0,1.9,9,2.8,0xa88773);
  }
  for(const s of [-1,1])add(new T.BoxGeometry(44,.68,12.25).rotateX(s*.47),roof,0,16.35,s*5.35);
  box(0,8.1,12,36,.7,5,trim);
  for(let j=-4;j<=4;j++)box(4.2*j,4.2,13.6,.62,8.4,.62,white);
  box(-22,8,0,7,16,14,white);box(22,8,0,7,16,14,white);
  box(0,12.5,0,44,1.4,22,trim);
  for(let k=0;k<7;k++)box(-18+k*6,4,10.2,1,8,1,trim);
  add(new T.CylinderGeometry(.18,.24,9,8),trim,0,24,0);
}

// 维多利亚大学 Hunter Building（Kelburn 红砖哥特复兴，中央塔）。
function wellingtonHunter(add,box){
  const brick=0x9a5a44,brickHi=0xab6a52,roof=0x54483e;
  box(0,7,0,56,14,15,brick);
  for(const s of [-1,1]){
    box(s*34,7.6,2,15,15.2,25,brick);
    box(s*34,15.3,2,15.6,.52,26,brickHi);
    wellingtonPediment(add,s*34,15.55,2,16,6,26,roof);
    for(let i=-2;i<=2;i++){
      box(s*34+i*2.5,8,14.52,1.6,9,.48,0x314455);
      box(s*34+i*2.5,8,14.82,.14,9,.18,0xd9c7a8);
    }
    wellingtonBays(box,13,3.9,s*7.58,[3,8.1,12],0xcdb499,0x30404a);
    box(0,14,s*7.6,56,.65,.68,0xdbbb8f);
    box(s*3.7,17,4.5,.94,14.3,.78,0xd7bb97);
    for(let i=-1;i<=1;i++)box(i*1.84,19,s*4.52,1.17,6,.34,0x253a45);
  }
  const gable=new T.Shape([new T.Vector2(-7.6,0),new T.Vector2(7.6,0),new T.Vector2(0,5)]);
  add(new T.ExtrudeGeometry(gable,{depth:56,bevelEnabled:false}).rotateY(Math.PI/2),roof,-28,14,0);
  box(0,17,0,8,14,9,brickHi);
  add(new T.ConeGeometry(5.5,10,4).rotateY(Math.PI/4),roof,0,29,0);
  for(const e of [-1,1]){box(e*24,18.5,0,6,4,10,brickHi);add(new T.ConeGeometry(3.6,6,4).rotateY(Math.PI/4),roof,e*24,24,0)}
  for(let k=-6;k<=6;k++)box(k*3.9+1.95,7,-7.4,.51,13,.83,brickHi);
}

// The main terminal is separate from the international and domestic piers.
// Keep the neighbouring piers and the hotel from the city building layer.
function wellingtonAirport(add,box){
  const glass=0x3e626e,edge=0xa5aba7,trim=0xebebdd;
  box(0,4.5,0,141,9,84,glass);
  box(0,9.13,0,143,.85,86,edge);
  box(0,10,0,111,2,55,trim);
  for(let i=-5;i<=5;i++){
    add(new T.CylinderGeometry(5.25,5.25,55,12,1,false,-Math.PI/2,Math.PI).rotateX(-Math.PI/2).scale(1,.56,1),edge,i*10,10.7,0);
    box(i*10,11.7,0,2.15,.7,54,0x637e88);
  }
  for(const s of [-1,1]){
    for(let j=-11;j<=11;j++){
      box(j*6,4.6,s*42.2,.5,9.2,.64,trim);
      box(j*6,2.3,s*44.6,.56,4.6,.55,edge);
    }
    for(let j=-6;j<=6;j++)box(s*70.64,4.6,j*6,.47,9.2,.39,trim);
    box(0,4.8,s*43.54,142,.64,5.7,trim);
    box(0,8.45,s*42.6,142,.8,2.4,trim);
    for(const x of [-42,0,42]){
      box(x,2.32,s*42.65,12,4.55,1.55,0x273c42);
      box(x,4,s*43.49,12,.6,.28,0xd9a248);
    }
  }
}

function wellingtonPataka(add,box){
  const white=0xe9e5da,roof=0x53696f,wood=0x925832,glass=0x294853;
  box(0,5.5,0,52,11,30,white);
  box(0,11,0,53,.8,31,roof);
  for(const s of [-1,1]){
    add(new T.BoxGeometry(54,.4,16.25).rotateX(s*.28),roof,0,13.4,s*7.67);
    box(0,4.65,s*15.12,49,7.9,.42,glass);
    box(0,8.65,s*15.72,51,.5,2.6,white);
    for(let k=-6;k<=6;k++){
      box(k*3.85,4.4,s*15.86,.6,8.8,.8,wood);
      box(k*3.85,9.77,s*15.36,2.1,.6,.54,k%2?0xb64432:0x84694a);
    }
  }
  box(0,4,-16.6,12,8,2.8,glass);
  box(0,8.2,-17,14,.7,4.6,wood);
}

// Petone's long low waterfront pavilion and glazed central lantern.
function wellingtonPetoneSettlers(add,box){
  const white=0xe9e3d1,roof=0x637779,trim=0xc0ac8c,glass=0x2d5358;
  box(0,2.46,0,39.4,4.92,11,white);
  box(0,5,0,40.2,.48,12,roof);
  box(0,4,0,12.7,8,15.6,white);
  box(0,8,0,13.4,.51,16.1,trim);
  add(new T.CylinderGeometry(3.5,3.5,2,12),glass,0,9,0);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    box(3.45*Math.sin(a),9,3.45*Math.cos(a),.24,2,.24,white);
  }
  add(new T.ConeGeometry(4.25,2.5,12),roof,0,11.18,0);
  for(const s of [-1,1]){
    for(let i=-2;i<=2;i++)box(i*2.14,3.65,7.84*s,1.49,5.6,.25,glass);
    for(const t of [-1,1])for(let j=0;j<4;j++){
      box((8.55+j*3.02)*t,2.8,s*5.6,1.9,2.4,.32,glass);
      box((8.55+j*3.02)*t,2.8,s*5.8,.16,2.4,.13,white);
    }
    box(0,6.9,s*7.91,12.95,.32,.53,trim);
  }
}

// Open platform and a stationary red cabin. The rails descend to the east.
function wellingtonCableCar(add,box){
  const concrete=0xbcb7a7,glass=0x233d49,red=0xc33225,trim=0xece1c9;
  box(0,.52,0,29,1.04,13,concrete);
  box(0,4,-4.95,29,6.8,3.1,glass);
  box(-11,4,0,7,6.8,12,concrete);
  for(let k=0;k<6;k++){
    const x=-13.7+5.45*k;
    for(const s of [-1,1])box(x,4,6*s,.42,7,.42,trim);
    box(x,7.65,0,.44,.8,13.3,trim);
  }
  box(0,8,0,30,1,13.4,0x718083);
  box(0,9.43,-3.7,19,2.85,5.9,glass);
  box(0,10.86,-3.7,19.6,.28,6.2,trim);
  for(const z of [.45,2.65])box(4,1.15,z,21,.23,.21,0x323636);
  box(4,2,1.55,14,1.6,3.55,red);
  box(4,3.66,1.55,14,1.8,3.5,glass);
  for(let i=0;i<8;i++)box(-3+i*2,3.68,1.55,.17,1.84,3.58,red);
  box(4,4.78,1.55,14.25,.42,3.78,red);
  box(4,2.67,1.55,14.1,.19,3.62,trim);
  for(const z of [.54,2.55])box(11.06,2.01,z,.22,.48,.54,0xffedba);
}

function buildWellingtonLandmarks(options){
  for(const landmark of WELLINGTON_LANDMARKS){
    const point=options?.toWorld?options.toWorld(landmark.x,landmark.z):{x:landmark.x,z:landmark.z,yaw:0};
    const yaw=T.MathUtils.degToRad(landmark.yaw??0)+(point.yaw||0);
    // Sample the entrance where the bare-earth model dips below the building.
    const dz=options?.landmarkTerrain?landmark.entranceZ??0:0;
    const terrain=options?.terrain?options.terrain(point.x+Math.sin(yaw)*dz,point.z+Math.cos(yaw)*dz):
      CITY_API.wellington.terrain(landmark.x,landmark.z);
    const geometry=asset((options?.landmarkTerrain?'geo:nz:wellington:':'geo:wellington:')+landmark.n,()=>{
      const parts=[];
      const add=(geo,color,x=0,y=0,z=0)=>{parts.push([geo,color,xform(x,y,z)])};
      const box=(x,y,z,w,h,d,color)=>add(new T.BoxGeometry(w,h,d),color,x,y,z);
      landmark.model(add,box);
      options?.landmarkTerrain?.support(parts,point.x,point.z,terrain,yaw);
      const merged=mergeGeo(parts);
      for(const [part] of parts)part.dispose();
      return merged;
    });
    const material=asset('mat:wellington-landmarks',()=>new T.MeshStandardMaterial({
      vertexColors:true,side:T.DoubleSide,roughness:.76,metalness:.12
    }));
    const mesh=new T.Mesh(geometry,material);
    mesh.name=landmark.n;
    mesh.position.set(point.x,terrain,point.z);
    mesh.rotation.y=yaw;
    mesh.castShadow=mesh.receiveShadow=true;
    (options?.root??game.stageGroup).add(mesh);
  }
}
