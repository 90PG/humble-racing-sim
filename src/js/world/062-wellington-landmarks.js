// OSM 轮廓投影到与路网相同的 UTM 世界坐标。x 向东、z 向南，尺寸单位为米。
// yaw 绕世界 Y 轴旋转。blocks 是由手作模型替代的原地图建筑中心（整数米）。
const WELLINGTON_LANDMARKS=[
  {n:'蜂巢大厦',x:13,z:-896,driveX:6,driveZ:-847,blocks:[[5,-896],[13,-896]],model:wellingtonBeehive},
  {n:'国会大厦',x:-12.5,z:-966,driveX:102,driveZ:-978,blocks:[[-12,-966]],model:wellingtonParliament},
  {n:'蒂帕帕博物馆',x:496,z:409,yaw:-2.8,driveX:463,driveZ:509,blocks:[[496,409],[435,443],[441,427]],model:wellingtonTePapa},
  {n:'惠灵顿火车站',x:345,z:-854,yaw:-35.7,driveX:402,driveZ:-814,blocks:[[345,-854]],model:wellingtonStation},
  {n:'天空体育场',x:771,z:-1514,yaw:-15,driveX:863,driveZ:-1456,blocks:[[716,-1528],[760,-1442],[784,-1596],[829,-1511]],model:wellingtonStadium},
  {n:'圣心主教座堂',x:-81,z:-1081,driveX:-81,driveZ:-1064,model:wellingtonBasilica},
  {n:'西风计',x:1747,z:2808,driveX:1744,driveZ:2835,model:wellingtonZephyrometer},
  {n:'迈克尔·福勒中心',x:159,z:332,yaw:-19.8,driveX:118,driveZ:374,blocks:[[159,332]],model:wellingtonFowler},
  // Use the same oriented footprint centres as import-wellington.py.
  {n:'旧政府大楼',x:138.8,z:-769.3,yaw:36.8,entranceZ:-17.8,blocks:[[139,-769]],model:wellingtonOldGovernment},
  {n:'圣保罗主教座堂',x:76,z:-1131,yaw:.2,blocks:[[76,-1131]],model:wellingtonStPaulCathedral},
  {n:'旧圣保罗教堂',x:299,z:-1105,yaw:.15,blocks:[[299,-1105]],model:wellingtonOldStPauls},
  {n:'国家战争纪念馆',x:114.9,z:1384.5,yaw:-21.1,blocks:[[115,1384],[110,1399]],model:wellingtonCarillon},
  {n:'Basin Reserve 板球场',x:378,z:1536,yaw:-65.2,rx:104,rz:90,model:wellingtonBasinReserve},
  {n:'Embassy 剧院',x:704,z:853,yaw:-21.1,blocks:[[704,853]],model:wellingtonEmbassy},
  {n:'圣詹姆斯剧场',x:314,z:755,yaw:68.4,blocks:[[314,755]],model:wellingtonStJames},
  {n:'总督府',x:464,z:2190,yaw:25.3,blocks:[[464,2190]],model:wellingtonGovernmentHouse},
  {n:'Hunter 大楼',x:-603.2,z:185.8,yaw:93.7,blocks:[[-603,186]],model:wellingtonHunter},
  {n:'惠灵顿机场航站楼',x:3020,z:4650,yaw:-80,rx:175,rz:50,model:wellingtonAirport},
  {n:'Pātaka 美术馆',x:4846,z:-17311,yaw:-95,rx:28,rz:16,model:wellingtonPataka},
  {n:'Petone 移民博物馆',x:8555,z:-6567,yaw:-18.6,blocks:[[8555,-6567]],model:wellingtonPetoneSettlers},
  {n:'惠灵顿缆车顶站',x:-745,z:-170,yaw:-32,rx:14,rz:8,model:wellingtonCableCar}
];

// 平面轮廓沿 Y 轴拉伸，用于不规则建筑和伸入地形的基座。
function wellingtonFootprint(add,points,bottom,top,color){
  const shape=new T.Shape(points.map(([x,z])=>new T.Vector2(x,-z)));
  const geometry=new T.ExtrudeGeometry(shape,{depth:top-bottom,bevelEnabled:false});
  geometry.rotateX(-Math.PI/2);
  add(geometry,color,0,bottom,0);
}

// 蜂巢大厦：约 54 m 直径的基座，圆鼓上方为六圈逐层收分的办公室和顶部两层。
function wellingtonBeehive(add){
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
  add(new T.CylinderGeometry(14,19,12,segments),stone,0,64.2,0);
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
function wellingtonStadium(add){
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
}

// Hill Street 的古典巴西利卡，南侧门廊和三角山花。
function wellingtonBasilica(add,box){
  const lime=0xd9d5cc,roof=0x5f5a52,trim=0xbab5ab;
  box(0,3,0,38,16,18,lime);
  box(0,12,-2,34,10,14,lime);
  const gable=new T.CylinderGeometry(10.5,10.5,34,3).rotateZ(-Math.PI/2).rotateX(-Math.PI/2).scale(1,.42,1);
  add(gable,roof,0,19.2,0);
  box(0,0,7,19,10,5,trim);
  for(let k=0;k<6;k++){
    add(new T.CylinderGeometry(.46,.55,7,9),lime,-7.5+k*3,8.5,9);
  }
  box(0,12.6,8.5,19,1.2,3.6,trim);
  wellingtonPediment(add,0,13.2,8.5,19,3,3.6,lime);
}

// Evans Bay 的风力雕塑，姿态取静态示意。Wellington Sculpture Trust 标注总高 33 m。
function wellingtonZephyrometer(add){
  const tower=0x6d787c,orange=0xdb6b32;
  add(new T.CylinderGeometry(1.5,1.8,8,24),tower,0,3,0);
  const shaft=new T.CylinderGeometry(.14,.52,26,12).translate(0,13,0).rotateZ(.14);
  add(shaft,orange,0,7,0);
}

function wellingtonFowler(add){
  const white=0xdcdacc,glass=0x2e3942,fold=0xc9c5b6,base=0xa9a496;
  const outline=[[17,24],[22,8],[21,-28],[14,-44],[1,-50],[-13,-47],[-23,-36],
    [-22,6],[-14,16],[-24,23],[-24,41],[-12,41],[-12,49],[9,50],[10,42],[22,42],[22,24]];
  wellingtonFootprint(add,outline,-4,6.8,base);
  wellingtonFootprint(add,outline.map(([x,z])=>[x*.92,z*.95]),6.8,15,glass);
  wellingtonFootprint(add,outline,15,16,white);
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
}

// 圣保罗主教座堂（Molesworth St，现代哥特混凝土）。
function wellingtonStPaulCathedral(add,box){
  const concrete=0xc4c0b2,concreteHi=0xd6d2c4,roof=0x59544c,glass=0x37414a;
  box(0,10,4,26,20,44,concrete);            // 门厅翼
  box(0,12,-14,34,24,34,concrete);          // 中殿
  add(new T.CylinderGeometry(19,19,34,3).rotateZ(-Math.PI/2).rotateX(-Math.PI/2).scale(1,.55,1),roof,0,26.4,-14);
  box(0,30,-30,10,8,8,concreteHi);          // 塔顶环
  add(new T.ConeGeometry(6.2,12,8),roof,0,40,-30);
  box(0,10,-30,12,20,10,glass);             // 西端玻璃幕墙
  for(let k=0;k<6;k++)box(-14+k*5.6,11,-30.6,1.2,18,1,concreteHi);
}

// 旧圣保罗（Mulgrave St，全木哥特小教堂）。
function wellingtonOldStPauls(add,box){
  const timber=0x9a8168,roof=0x4a443c;
  box(0,5.5,0,17,11,26,timber);
  wellingtonPediment(add,0,11,0,17.5,5,26.5,roof);
  box(0,13,-16,4.5,14,4.5,timber);
  add(new T.ConeGeometry(3.2,9,8),roof,0,24,-16);
  for(let k=0;k<5;k++)box(7.8,6,-14+k*7,.7,8,.7,timber); // 扶壁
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
  box(-36,3,28,72,6,24,stand); // 旧看台
  box(-36,6.6,28,73,1.2,25,0x5c6470);
  box(60,3,-16,32,6,40,stand); // 新看台角
  add(new T.CylinderGeometry(.7,1,26,8),wallC,-88,13,0);
  add(new T.CylinderGeometry(.7,1,26,8),wallC,88,13,0);
}

// Embassy 剧院（Kent Terrace 装饰艺术影院，竖梯塔）。
function wellingtonEmbassy(add,box){
  const cream=0xdcd6c4,creamHi=0xe8e2d2,accent=0x7a4a3c;
  box(0,8,0,26,16,22,cream);
  add(new T.CylinderGeometry(6,6,20,16).scale(1,1,.6),cream,0,10,10.5); // 圆角前厅
  box(0,17.5,-6,8,17,8,creamHi); // 竖塔
  box(0,26.5,-6,8.6,1.4,8.6,accent);
  for(let k=0;k<4;k++)box(0,10+k*4.4,-10.2,9,.5,.6,accent);
}

// 圣詹姆斯剧场（Courtenay Pl，穹顶塔楼）。
function wellingtonStJames(add,box){
  const brick=0xa8705a,cream=0xe0d8c4,roof=0x54514c;
  box(0,8,0,28,16,20,brick);
  box(0,16.4,0,29,1.6,21,cream);
  box(0,18,6,7,12,7,cream);
  add(new T.SphereGeometry(4.2,12,8,0,Math.PI*2,0,Math.PI/2),0x6e7d8a,0,24,6);
}

// 总督府（Newtown 白色府邸 + 门廊柱 + 旗杆）。
function wellingtonGovernmentHouse(add,box){
  const white=0xe6e2d8,roof=0x54514c,trim=0xcfc9ba;
  box(0,7,0,42,14,20,white);
  add(new T.CylinderGeometry(21,21,42,3).rotateZ(-Math.PI/2).rotateX(-Math.PI/2).scale(1,.34,1),roof,0,15.6,0);
  box(-22,8,0,7,16,14,white);box(22,8,0,7,16,14,white);
  box(0,12.5,0,44,1.4,22,trim);
  for(let k=0;k<7;k++)box(-18+k*6,4,10.2,1,8,1,trim);
  add(new T.CylinderGeometry(.18,.24,9,8),trim,0,24,0);
}

// 维多利亚大学 Hunter Building（Kelburn 红砖哥特复兴，中央塔）。
function wellingtonHunter(add,box){
  const brick=0x9a5a44,brickHi=0xab6a52,roof=0x54483e;
  box(0,7,0,56,14,15,brick);
  const gable=new T.Shape([new T.Vector2(-7.6,0),new T.Vector2(7.6,0),new T.Vector2(0,5)]);
  add(new T.ExtrudeGeometry(gable,{depth:56,bevelEnabled:false}).rotateY(Math.PI/2),roof,-28,14,0);
  box(0,17,0,8,14,9,brickHi);
  add(new T.ConeGeometry(5.5,10,4).rotateY(Math.PI/4),roof,0,29,0);
  for(const e of [-1,1]){box(e*24,18.5,0,6,4,10,brickHi);add(new T.ConeGeometry(3.6,6,4).rotateY(Math.PI/4),roof,e*24,24,0)}
  for(let k=0;k<8;k++)box(-21+k*6,7,-7.4,2.4,10,.8,brickHi);
}

// 惠灵顿机场（Rongotai：主航站楼 + 塔台）。
function wellingtonAirport(add,box){
  const white=0xe4e2da,glass=0x39434c,roofEdge=0x7c8894;
  box(0,7,0,170,14,36,white);
  box(0,14.4,0,172,1.6,38,roofEdge);
  for(let k=0;k<11;k++)box(-75+k*15,7,18.2,10,10,1.4,glass);
  box(38,20,0,12,12,12,white); // 中央二三层
  box(38,26.4,0,12.6,1.4,12.6,roofEdge);
  add(new T.CylinderGeometry(2.6,3.2,30,12),white,64,15,-26);
  box(64,31,-26,9,7,9,glass);
  box(64,35,-26,10,1.6,10,roofEdge);
}

// Pātaka（Porirua 美术馆，白体 + 双坡挑檐顶）。
function wellingtonPataka(add,box){
  const white=0xe9e5da,roofC=0x3d4a54,wood=0x8a6a48;
  box(0,7,0,52,14,30,white);
  box(0,14.3,0,53,1.6,31,0x9aa2a8);
  add(new T.CylinderGeometry(16,16,54,3).rotateZ(-Math.PI/2).rotateX(-Math.PI/2).scale(1,.4,1),roofC,0,16,-2);
  for(let k=0;k<6;k++)box(-20+k*8,4,-15.2,1.4,8,1.2,wood);
}

// Petone 移民博物馆（海滨灯笼塔）。
function wellingtonPetoneSettlers(add,box){
  const white=0xe8e4da,roofC=0x6e7d8a,trim=0xcfc9ba;
  box(0,4,0,18,8,18,white);
  box(0,8.6,0,19,1.4,19,trim);
  add(new T.CylinderGeometry(4,4.6,9,8),white,0,13.6,0);
  add(new T.CylinderGeometry(5,5,1.4,8),trim,0,18.6,0);
  add(new T.ConeGeometry(5,4,8),roofC,0,21.4,0);
  for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]])box(dx*6.5,3,dz*6.5,3,6,3,white);
}

// 惠灵顿缆车（Kelburn 顶站 + 红色缆车厢示意）。
function wellingtonCableCar(add,box){
  const concrete=0xcac6ba,glass=0x37414a,red=0xb03a2c;
  box(0,4,0,26,8,14,concrete);
  box(0,8.4,0,27,1.2,15,0x8f949a);
  box(0,9,-4,18,4,8,glass);
  box(-9,3.2,4,5.5,4.4,3.6,red);   // 顶站红车厢（上行位）
  box(-9,6.1,4,5.9,.5,4,0x8f8f8f);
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
