// OSM 轮廓投影到与路网相同的 UTM 世界坐标。x 向东、z 向南，尺寸单位为米。
// yaw 绕世界 Y 轴旋转。blocks 是由手作模型替代的原地图建筑中心（整数米）。
const WELLINGTON_LANDMARKS=[
  {n:'Byrd Memorial',aliases:'Mount Victoria Matairangi Lookout 伯德纪念碑',x:1491.75,z:1131.625,yaw:0,
    blocks:[],model:byrdMemorial,lot:byrdParking(),driveX:1510,driveZ:1111},
  {n:'University of Otago Wellington',hideFromPicker:true,aliases:'Wellington School of Medicine 医学院',x:474,z:2586,yaw:12.5,datumY:22,
    blocks:[[488,2553],[490,2538],[474,2586],[459,2556],[494,2580],[455,2601]],model:hospitalMedicalSchool},
  {n:'Wellington Free Ambulance',hideFromPicker:true,x:398,z:2623,yaw:14.5,blocks:[[398,2623]],
    model:wellingtonAmbulance,lot:hospitalParking('mein'),driveX:378,driveZ:2659,
    signs:[{text:'WELLINGTON FREE AMBULANCE',x:0,y:6.1,z:10.17,w:15,h:1.25,paint:0x214877}]},
  {n:'惠灵顿区域医院',hideFromPicker:true,aliases:'Wellington Regional Hospital Wellington Hospital Newtown 惠灵顿医院 Te Pae Tiaki',
    x:338,z:2478,yaw:14.5,datumY:18,driveX:277,driveZ:2440,previewYaw:-1.35,
    blocks:[[338,2478],[395,2438],[411,2483],[366,2586],[417,2552]],model:wellingtonHospital,
    lot:hospitalParking('ed'),
    signs:[{text:'WELLINGTON REGIONAL HOSPITAL    NGĀ PUNA WAI ORA',x:-52.12,y:6.74,z:-28,w:22,h:1.07,yaw:-Math.PI/2,paint:0x253440},
      {text:'P    PUBLIC PARKING',x:-6,y:4.18,z:-73.56,w:8.9,h:1.05,yaw:Math.PI,paint:0x24568a},
      {text:'TE PAE TIAKI   /   EMERGENCY',x:-21.3,y:4.2,z:130,w:11,h:1.36,yaw:-Math.PI/2,paint:0xb22530},
      {text:'ENTRANCE  →',x:-17.92,y:2.98,z:130,w:7.6,h:.58,yaw:-Math.PI/2,paint:0x118569},
      {text:'EMERGENCY   →',x:-69.13,y:2.6,z:103,w:6.3,h:1.25,yaw:-Math.PI/2,paint:0xad242b}]},
  {n:'Te Wao Nui 儿童医院',hideFromPicker:true,aliases:"Wellington Children's Hospital Child Health Service",
    x:298,z:2347,yaw:1,datumY:17.6,driveX:290,driveZ:2384.5,blocks:[[298,2347],[335,2378],[357,2362]],
    model:wellingtonChildHealth,lot:hospitalParking('north'),
    signs:[{text:'TE WAO NUI   /   CHILD HEALTH SERVICE',x:4,y:4.86,z:21.2,w:14,h:1.03,paint:0x604335}]},
  {n:'蜂巢大厦',x:13,z:-896,driveX:14.5,driveZ:-845.3,blocks:[[5,-896],[13,-896],[-37,-896]],model:wellingtonBeehive},
  {n:'国会大厦',x:-12.5,z:-966,driveX:102,driveZ:-978,blocks:[[-12,-966]],model:wellingtonParliament},
  {n:'新西兰上诉法院',hideFromPicker:true,x:140,z:-1032,yaw:-.39,datumY:14,driveX:103.2,driveZ:-1036.2,previewYaw:-2.15,
    blocks:[[140,-1032]],model:wellingtonCourtOfAppeal,
    signs:[{text:'COURT OF APPEAL',x:-19.63,y:3.36,z:-4.2,w:4.5,h:.43,yaw:-Math.PI/2,ink:0x343537}]},
  {n:'新西兰国家图书馆',x:158,z:-1102,yaw:-.45,datumY:14.6,driveX:104.3,driveZ:-1084,previewYaw:-.78,
    blocks:[[158,-1102]],model:wellingtonNationalLibrary,
    signs:[{text:'NATIONAL LIBRARY OF NEW ZEALAND',x:-36.53,y:2.18,z:24,w:10.8,h:.64,yaw:-Math.PI/2},
      {text:'TE PUNA MĀTAURANGA O AOTEAROA',x:-36.53,y:1.44,z:24,w:10.8,h:.64,yaw:-Math.PI/2}]},
  {n:'蒂帕帕博物馆',x:496,z:409,yaw:0,datumY:2.35,driveX:463,driveZ:509,blocks:[[496,409],[435,443],[441,427]],model:wellingtonTePapa,
    lot:{name:'Te Papa parking',paint:wellingtonTePapaParking,clear:wellingtonTePapaClear,cars:wellingtonTePapaCars,furnish:wellingtonTePapaStops,carOrigin:[95,70]},
    signs:[{text:'55',x:-108.08,y:1.98,z:47.48,w:1.42,h:.85,yaw:1.04,ink:0xffffff},
      {text:'CABLE STREET',x:-107.96,y:1.43,z:47.27,w:2.04,h:.34,yaw:1.04,ink:0xffffff},
      {text:'TE PAPA',x:-79.4,y:8.9,z:39.3,w:4.31,h:1.23,yaw:-.94,paint:0x377642},
      {text:'Museum of New Zealand  •  Te Papa Tongarewa',x:-51.08,y:3.74,z:16.7,w:11.2,h:.86,yaw:-1.249,paint:0xeae5d6,ink:0x443c37}]},
  {n:'惠灵顿火车站',x:345,z:-854,yaw:-35.7,driveX:402,driveZ:-814,blocks:[[345,-854]],model:wellingtonStation},
  {n:'天空体育场',x:771,z:-1514,yaw:-8.43,driveX:863,driveZ:-1456,blocks:[[716,-1528],[760,-1442],[784,-1596],[829,-1511]],model:wellingtonStadium},
  {n:'圣心主教座堂',x:-81,z:-1081,driveX:-71.05,driveZ:-1063.65,datumY:30.25,previewYaw:1.01,
    model:wellingtonBasilica,signs:[{text:'S S  C O R D I  J E S U  D E D I C A T U M  A.D. MCM',x:19.49,y:13.4,z:-.65,w:13.1,h:.57,yaw:Math.PI/2,ink:0x907849}]},
  {n:'西风计',x:1747,z:2808,driveX:1744,driveZ:2835,model:wellingtonZephyrometer},
  {n:'迈克尔·福勒中心',x:159,z:332,yaw:-19.8,driveX:118,driveZ:374,blocks:[[159,332]],model:wellingtonFowler},
  // Use the same oriented footprint centres as import-wellington.py.
  {n:'旧政府大楼',previewYaw:2.55,x:138.8,z:-769.3,yaw:36.8,driveX:106,driveZ:-810,entranceZ:-17.8,blocks:[[139,-769]],model:wellingtonOldGovernment},
  {n:'圣保罗主教座堂',driveX:105,driveZ:-1131,x:76,z:-1131,yaw:.2,blocks:[[76,-1131]],model:wellingtonStPaulCathedral},
  {n:'旧圣保罗教堂',previewYaw:-.96,x:320,z:-1145,yaw:-.28,driveX:283,driveZ:-1145,blocks:[[320,-1145]],model:wellingtonOldStPauls},
  {n:'国家战争纪念馆',driveX:100,driveZ:1422,x:114.9,z:1384.5,yaw:-21.1,blocks:[[115,1384],[110,1399]],model:wellingtonCarillon},
  {n:'Basin Reserve 板球场',x:380,z:1528,yaw:-22.68,driveX:347,driveZ:1618,rx:103,rz:88,model:wellingtonBasinReserve},
  {n:'Embassy 剧院',previewYaw:-1.15,driveX:711,driveZ:831,x:704,z:853,yaw:-21.1,blocks:[[704,853]],model:wellingtonEmbassy},
  {n:'圣詹姆斯剧场',previewYaw:1.2,driveX:332,driveZ:721,x:314,z:755,yaw:68.4,blocks:[[314,755]],model:wellingtonStJames},
  {n:'总督府',driveX:418,driveZ:2190,x:464,z:2190,yaw:25.3,blocks:[[464,2190]],model:wellingtonGovernmentHouse},
  {n:'Hunter 大楼',driveX:-648,driveZ:169,x:-603.2,z:185.8,yaw:93.7,blocks:[[-603,186]],model:wellingtonHunter},
  {n:'惠灵顿机场航站楼',x:3084,z:4652,yaw:88.52,driveX:3205,driveZ:4655,datumY:4.2,blocks:[[3084,4652],[3011,4747]],model:wellingtonAirport,
    signs:[0,28,56].map(x=>({text:'Departures',x,y:8.83,z:43.16,w:4.4,h:.58,ink:0xf5f5ef}))},
  {n:'Pātaka 美术馆',driveX:4898,driveZ:-17299,x:4846,z:-17311,yaw:-95,rx:28,rz:16,model:wellingtonPataka},
  {n:'Petone 移民博物馆',driveX:8560,driveZ:-6581,x:8555,z:-6567,yaw:-18.6,blocks:[[8555,-6567]],model:wellingtonPetoneSettlers},
  {n:'惠灵顿缆车顶站',x:-714,z:-109,yaw:18.74,driveX:-744,driveZ:-101,blocks:[[-714,-109]],model:wellingtonCableCar,
    signs:[{text:'WELLINGTON CABLE CAR',x:-14.86,y:4.55,z:0,w:9,h:.94,yaw:-Math.PI/2,paint:0x23363a}]}
];

// 平面轮廓沿 Y 轴拉伸，用于不规则建筑和伸入地形的基座。
function wellingtonFootprint(add,points,bottom,top,color){
  const shape=new T.Shape(points.map(([x,z])=>new T.Vector2(x,-z)));
  const geometry=new T.ExtrudeGeometry(shape,{depth:top-bottom,bevelEnabled:false});
  geometry.rotateX(-Math.PI/2);
  add(geometry,color,0,bottom,0);
}

// WCC heritage report 036, pp. 6–7. See reference/wellington-parliament.md.
// +X faces the forecourt, +Z Bowen St. Heights include the mast.
function wellingtonBeehive(add,box){
  const marble=0xd5d1c8,stone=0xbab2a2,glass=0x29323c,metal=0x575554,
    copper=0x765850,patina=0x564542,roof=0x797977;
  const tau=Math.PI*2;
  function drum(lo,hi,r,colour,top=r){
    add(new T.CylinderGeometry(top,r,hi-lo,90),colour,0,(lo+hi)/2,0);
  }
  function rib(a,r,y,w,h,d,colour,lean=0){
    add(new T.BoxGeometry(w,h,d).rotateX(lean).translate(0,0,r).rotateY(a),colour,0,y,0);
  }
  // Rectangular marble podium and raised western office strip.
  box(-8,.1,0,71,9.2,55,marble);
  box(-8,4.76,0,71,.16,55,roof);
  for(let i=-10;i<=10;i++)box(27.51,2.38,i*2.5,.04,4.72,.035,0x9f9e99);
  box(-50,1.1,0,13,11.2,55,marble);
  box(-50,7.9,0,12.8,2.4,54.8,glass);
  box(-50,9.56,0,13,.92,55,marble);
  box(-50,10.06,0,12.65,.12,54.6,0x8f7365);
  for(let i=-12;i<=12;i++)box(-56.44,7.9,i*2.2,.12,2.4,.14,stone);
  for(const s of [-1,1])for(let i=-3;i<=3;i++)box(-50+i*1.8,7.9,s*27.44,.14,2.4,.12,stone);
  for(let x=-40;x<=-29;x+=5.5)for(let z=-23;z<=23;z+=5.75)box(x,4.99,z,1.8,.3,1.35,metal);
  // Two enclosed links across the gap to Parliament House.
  for(const y of [7.2,12.5]){
    box(0,y,-28,4.2,3.3,12,glass);
    for(const dy of [-1.64,1.64])box(0,y+dy,-28,4.5,.32,12,stone);
    for(let i=0;i<7;i++)box(0,y,-24-i*1.5,4.32,3.1,.12,metal);
  }
  drum(4.84,5.55,27.1,marble);
  drum(5.55,16.4,23.35,glass);
  for(const y of [10.45,11.13])drum(y,y+.15,23.48,metal);
  for(let i=0;i<30;i++){
    const a=tau*i/30;
    rib(a,25,10.95,.56,10.9,3.55,marble);
    rib(a+tau/60,25,15.95,.23,.9,3.55,stone);
    for(let j=1;j<4;j++)rib(a+j*tau/120,23.43,10.95,.13,10.9,.21,metal);
  }
  // Five stepped office bands. Keep the fins radial and clear of the glass.
  for(let i=0;i<5;i++){
    const base=16.4+i*4,r=26.9-i*1.96;
    drum(base,base+.72,r,marble,r-.26);
    drum(base+.72,base+4,r-1.22,glass);
    for(let j=0;j<150;j++)rib(j*tau/150,r-.79,base+2.36,.16,3.28,1.07,stone);
  }
  drum(36.4,37,18.7,marble);
  drum(37,40.4,16.35,glass);
  for(let j=0;j<30;j++)rib(j*tau/30,17.12,38.7,.4,3.48,1.62,stone,-.19);
  // Six banks of projecting louvres interrupt the standing-seam copper roof.
  drum(40.4,40.72,18.55,patina);
  drum(40.72,47,18.55,copper,16.15);
  for(let i=0;i<120;i++)rib(i*tau/120,17.35,43.86,.066,6.72,.13,patina,-.365);
  for(let i=0;i<6;i++){
    const a=Math.PI/2+i*tau/6;
    const pane=new T.CylinderGeometry(17.15,18.25,4.72,12,1,true,a-.29,.58);
    add(pane,glass,0,44.22,0);
    for(let j=-5;j<=5;j++)rib(a+j*.058,17.82,44.2,.16,4.95,2.06,patina);
  }
  drum(47,47.32,16.15,copper,9.1);
  drum(47.32,51.1,9.1,patina);
  drum(51.1,51.24,9.12,roof);
  drum(51.24,52.6,1.4,0x849d96,.86);
  drum(52.6,72,.16,marble,.072);
  for(let i=0;i<3;i++)rib(i*tau/3,1.72,55.2,.1,8.53,.1,marble,-.414);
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

// Sample exhibition rotation, evaluated on scene load in Wellington local time.
// Only the exhibition artwork changes. The address and museum identity are permanent.
function wellingtonPosterTheme(date=new Date()){
  const month=Number(new Intl.DateTimeFormat('en-NZ',{timeZone:'Pacific/Auckland',month:'numeric'}).format(date));
  return month>=3&&month<=8?'art':'nature';
}
function wellingtonTePapaPoster(mesh){
  const theme=wellingtonPosterTheme(),art=theme==='art';
  const material=asset('mat:te-papa:poster:'+theme,()=>{
    const canvas=document.createElement('canvas');
    canvas.width=512;canvas.height=1024;
    const ctx=canvas.getContext('2d'),bg=ctx.createLinearGradient(0,0,160,1024);
    bg.addColorStop(0,art?'#fa463f':'#40adcf');
    bg.addColorStop(1,art?'#a9152a':'#209964');
    ctx.fillStyle=bg;ctx.fillRect(0,0,512,1024);
    if(!art){
      for(let i=0;i<45;i++){
        ctx.beginPath();
        ctx.ellipse(280-i*5,32+i*4,210-i*2,31,.18+i*.016,0,Math.PI*2);
        ctx.fillStyle=['#87522e','#a26c3b','#ce9554','#a77a52'][i%4];ctx.fill();
      }
    }
    ctx.fillStyle=art?'#fff':'#143e43';ctx.textAlign='center';
    ctx.font='900 '+(art?142:86)+'px Arial';
    ctx.fillText(art?'TOI':'TE TAIAO',256,465,430);
    ctx.fillText(art?'ART':'NATURE',256,art?602:555,430);
    ctx.font='bold 31px Arial';ctx.fillText('TE PAPA',256,725);
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    return new T.MeshBasicMaterial({map});
  });
  const poster=new T.Mesh(asset('geo:te-papa:poster',()=>{
    const g=new T.PlaneGeometry(5.34,10.3),p=g.attributes.position;
    for(let i=0;i<p.count;i++)if(p.getY(i)>0)p.setX(i,p.getX(i)+.68);
    return g;
  }),material);
  poster.name='55 Cable Street · '+theme;
  poster.position.set(-107.81,5.24,46.11);poster.rotation.y=1.04;
  mesh.add(poster);
}

function wellingtonCableApartments(add,box){
  const ivory=0xeeeae1,sand=0xc1b398,glass=0x506674;
  // The west wall follows the lane, 14 degrees off the Cable Street grid.
  // In the BP frame it stays at x ~10.9 m instead of cutting across the lane.
  const front=[-12,-18.5],rear=[-2.8,18.5];
  wellingtonFootprint(add,[front,[13.5,-18.5],[13.5,18.5],rear],-1,29,sand);
  box(.65,2,-18.58,24.7,4,.3,glass);
  box(.65,3.86,-19.44,25.6,.4,2.2,ivory);
  for(let i=-5;i<=5;i++)box(.65+i*2.44,1.84,-18.79,.11,4,.13,ivory);
  box(.65,3.18,-18.8,24.7,.11,.15,ivory);
  for(let j=0;j<5;j++){
    const x=-9.28+j*5.04;
    box(x-2.55,16.8,-19.36,.26,26.2,2.1,ivory);
    for(let k=0;k<8;k++){
      const y=4.3+k*3.08;
      box(x,y+1.46,-18.58,4.96,2.9,.22,glass);
      box(x+(k%2?1.55:-1.55),y+1.46,-18.8,1.57,2.89,.26,0x376c8c);
      box(x,y,-19.49,5.18,.21,2.25,ivory);
      box(x,y+.56,-20.51,4.99,.92,.08,0x9ab3b7);
      box(x,y+1.06,-20.51,5,.07,.1,ivory);
      for(const dx of [-1.6,0,1.6])box(x+dx,y+1.48,-18.98,.072,2.94,.09,ivory);
      if(j<2)continue;
      box(x,y+1.5,18.56,3.85,2.6,.29,glass);
      box(x,y,18.68,5.18,.26,.54,ivory);
    }
    for(let i=0;i<9;i++)box(x,29.32,-18.55-i*.31,5.16,.11,.13,ivory);
    box(x-2.55,29.32,-19.83,.21,.24,3.1,ivory);
  }
  const side=midlandWindows(add,front,rear,1,0,0,0);
  for(const u of [1.5,8,15,22,29,37.5])side(u,14.6,.06,.19,29.2,.2,ivory);
  for(const u of [26,34])for(let j=0;j<8;j++)side(u,5.6+j*3.08,.08,4,2.63,.2,glass);
}

function wellingtonWakefield181(add,box){
  const wall=0x383940,trim=0x22232a,glass=0x59656c;
  box(0,7.5,0,36,17,23,wall);
  const gable=new T.Shape();
  gable.moveTo(-11.5,16);gable.lineTo(0,20.7);gable.lineTo(11.5,16);
  add(new T.ExtrudeGeometry(gable,{depth:36,bevelEnabled:false}).rotateY(Math.PI/2),wall,-18,0,0);
  box(-18.1,12,0,.21,6.9,22.6,trim);
  for(let i=-2;i<=2;i++){
    box(-18.7,15.78,i*4,1.56,.07,.085,trim);
    box(-19.42,15.65,i*4,.4,.23,.5,0xc6c2af);
  }
  for(let i=0;i<9;i++){
    const x=-16+4*i;
    box(x-1.95,7.5,11.77,.42,16,.68,wall);
    box(x,2,11.59,3.5,4,.17,0x26333b);
    for(const y of [6.27,10.11,13.67]){
      const h=y>13?1.6:2.93;
      box(x,y,11.58,3.24,h,.21,glass);
      for(let j=-2;j<=2;j++)box(x+j*.66,y,11.71,.065,h,.09,trim);
      box(x,y+.25,11.71,3.3,.075,.09,trim);
    }
    box(x,4.3,12.67,3.98,.12,2.45,0x849ca0);
    box(x-1.9,4.4,12.67,.1,.14,2.5,0xbfc0ba);
  }
  box(0,12.3,11.92,36,.15,.97,0xaaa69a);
}
// OSM way 666794017 (one way), in BP Connect's local metre frame.
// Start in the Cable St forecourt and rejoin the Wakefield access road.
const bpDriveThrough=[
  [-13.2,-21.2],[-3.5,-22.9],[-.2,-23.2],[1.7,-23.3],[3.7,-23],[5.6,-22.2],
  [6.4,-21.3],[7.2,-20],[7.8,-18.2],[7.8,-16.8],[7.9,-13.4],[8.2,9.4],
  [8.1,11.5],[7.8,12.9],[3.5,17],[1.3,18.4],[-1,19],[-4.1,19.7],
  [-6.5,19.9],[-8.4,20.3],[-11.4,21.8],[-13.2,23.3]
];
function bpDrivePaint(strip){
  // Share the section at each bend so adjacent graded strips meet exactly.
  const path=bpDriveThrough,white=0xf3eee1;
  const across=path.map(([x,z],i)=>{
    const a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)];
    const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
    return u=>[x+u*dz/len,z-u*dx/len];
  });
  for(let i=1;i<path.length;i++){
    const quad=(u,v)=>across[i-1+v](u);
    strip(-2.15,2.15,0,1,0x777878,0,quad);
    if(i===1||i===path.length-1)continue;
    for(const u of [-1.96,1.86])strip(u,u+.1,0,1,0xf2bd42,.015,quad);
  }
  for(const [x,z,angle] of [[-6,-22.46,-.17],[8,-6,1.56],[8.12,6,1.56],[-3,19.45,2.97]]){
    const c=Math.cos(angle),s=Math.sin(angle);
    const at=(u,v)=>[x+c*u-s*v,z+s*u+c*v];
    strip(-1,.96,-.11,.11,white,.015,at);
    for(const k of [-1,1])strip(-.78,.05,-.1,.1,white,.015,(u,v)=>at(1+u,v+k*.73*u));
  }
}

function wellingtonBPConnect(add,box){
  const green=0x008451,black=0x212329;
  // Cut the same diagonal through both storeys at the pickup turn.
  const corner=[[5.5,8.7],[-.9,16]];
  wellingtonFootprint(add,[[-5.5,-16],[5.5,-16],...corner,[-5.5,16]],-.77,4.03,0xe0ded6);
  box(-5.56,1.6,0,.22,3.46,31.7,0x344547);
  box(-5.8,3.58,-6,.95,1.1,20,green);
  wellingtonFootprint(add,[[-3.52,3.94],[5.5,3.94],...corner,[-3.52,16]],4.03,8.2,0xb61c32);
  box(5.52,2,2,.11,4,13.4,0xb61c32);
  const turn=midlandWindows(add,corner[1],corner[0],1,0,0,0);
  turn(4.85,2,.02,9.67,4,.12,0xb61c32);
  for(const z of [-2,6]){
    box(5.61,1.72,z,.17,1.83,2.72,black);
    box(5.72,1.72,z,.1,1.52,2.46,0x40545c);
    box(5.8,1.72,z,.1,1.57,.09,black);
    box(5.81,.93,z,.58,.11,2.81,black);
    box(5.9,3.12,z,1.16,.19,3.24,black);
  }
  box(5.74,1.38,-11,.45,2.86,2.4,black);
  for(let i=-1;i<=1;i++)box(6,1.65,-11+i*.76,.08,1.66,.69,0xecd7a7);
  box(-3.23,1.52,16.08,3.83,3,.18,black);
  box(-3.23,1.64,16.2,3.32,1.83,.12,0x42565c);
  box(-3.23,3.05,16.56,4.41,.28,1.32,0xeaeaea);
  box(-1,8.83,9.95,.09,.08,11.1,0xc6c8ca);
  for(let j=0;j<6;j++)box(-1,8.5,4.5+2.2*j,.07,.72,.07,0xc6c8ca);
  box(-3.57,5.73,10,.18,2.9,10,0x405058);
  for(let j=0;j<6;j++)box(-3.69,5.73,5+2*j,.1,2.92,.1,0xc1b9a6);
  box(-5.75,3.7,10,1.24,1.24,12,black);
  box(-6.15,3.02,10,2,.29,12,0xeaeaea);
  for(let j=0;j<13;j++)box(-5.77,1.56,-15+j*2.49,.19,3.15,.11,black);
  for(let i=0;i<2;i++)add(new T.TorusGeometry(.47,.105,5,14,Math.PI).scale(1,2,1).rotateY(-Math.PI/2),
    0xffc520,-6.54,3.24,6.2+i*.94);
}

// Te Papa east car park, local metres from the museum centre. Cross-sections
// follow the Barnett St verge and the change of direction at the seawall.
const TE_PAPA_EAST=(()=>{
  // Keep the street itself open: the two paved areas straddle its alignment.
  const outside=[[15,98,117],[21,89,118],[36,84,120],[55,81,123],[65,94,124.5],
    [70,91,125],[109,75.4,131],[124,70,125],[135,98,121],[140,118,119]];
  const inside=[[21,79,89],[36,61,84],[40,60,82],[55,56,79],[65,53,76],[75,49,72],[83,46,67]];
  // Baseline at the wheel stops. Positive offset goes inland (west).
  const rows=[];
  function row(x,z,dx,dz,n,side,edge=false,gap=-1){
    const length=Math.hypot(dx,dz),c=dx/length,s=dz/length;
    const at=(u,v)=>[x+c*u-s*v,z+s*u+c*v];
    rows.push({n,side,edge,gap,at,yaw:Math.atan2(-s*side,c*side)*180/Math.PI});
  }
  row(118.62,28,.14,1,29,1,true,11);
  row(104.4,39,.14,1,22,1);
  row(104.4,39,.14,1,22,-1);
  row(129.9,109,-.38,1,11,1,true);
  row(111.2,101.6,-.38,1,8,1);
  row(97.2,87,-.38,1,14,-1);
  row(91.9,70,-.4,1,20,-1);
  row(62.2,37,-.33,1,7,-1);
  row(80.1,23,-.76,.65,6,-1);
  row(96,23,-.76,.65,6,1);
  return {outside,inside,rows,pitch:2.68};
})();

function wellingtonTePapaParking(strip){
  const south=(u,v)=>[-42+.931*u-.365*v,52+.365*u+.931*v];
  const asphalt=0x626567,white=0xe3ded2,yellow=0xe6bb55;
  strip(0,77,0,29,asphalt,0,south);
  for(const edge of [1,23]){
    strip(1,76,edge,edge+.1,white,.016,south);
    for(let i=1;i<76;i+=2.57)strip(i,i+.095,edge,edge+5,white,.016,south);
  }
  for(let i=2;i<75;i+=5)strip(i,i+2,14.44,14.56,yellow,.016,south);
  const {inside,outside,rows,pitch}=TE_PAPA_EAST;
  for(const sections of [inside,outside])for(let i=1;i<sections.length;i++){
    const [z,l,r]=sections[i-1],[end,L,R]=sections[i];
    strip(0,1,z,end,asphalt,0,(u,v)=>[u?r+(R-r)*(v-z)/(end-z):l+(L-l)*(v-z)/(end-z),v]);
  }
  for(const {n,side,at,gap} of rows){
    if(side>0)strip(0,n*pitch,-.05,.05,white,.016,at);
    for(let i=0;i<=n;i++)strip(i*pitch-.049,i*pitch+.049,Math.min(0,side*5.1),Math.max(0,side*5.1),
      i===gap||i===gap+1?yellow:white,.016,at);
    if(gap<0)continue;
    for(let i=0;i<7;i++)strip(0,.106,0,1.91,yellow,.016,
      (u,v)=>at(gap*pitch+.13+v+u,.29+i*.43+v));
  }
  for(const [x,z,sign] of [[115,63,1],[119,89,1],[101,69,-1],[96,100,-1]]){
    const arrow=(u,v)=>[x+u+.14*v,z+v];
    strip(-.092,.092,-1.45,1.45,white,.016,arrow);
    for(const s of [-1,1])strip(-.085,.085,0,1.08,white,.016,
      (u,v)=>arrow(u+s*v*.52,sign*(1.5-v)));
  }
}

function wellingtonTePapaClear(x,z){
  const u=(x+42)*.931+(z-52)*.365,v=-(x+42)*.365+(z-52)*.931;
  if(u>0&&u<77&&v>0&&v<29)return true;
  if(z<15||z>140)return false;
  const {inside,outside}=TE_PAPA_EAST;
  return [inside,outside].some(sections=>sections.some(([end,L,R],i)=>{
    if(!i||z>end||z<sections[i-1][0])return false;
    const [start,l,r]=sections[i-1],t=(z-start)/(end-start);
    return x>=l+(L-l)*t&&x<=r+(R-r)*t;
  }));
}

function wellingtonTePapaCars(){
  const {rows,pitch}=TE_PAPA_EAST,cars=[];
  const types=['fit14','nhw20','crv','hybrid12','gti7','cl7','fit08','f56'];
  for(const [j,{n,side,at,gap,yaw}] of rows.entries())for(let i=0;i<n;i++){
    const k=(i*29+j*43+i*j*3)%101;
    if(i===gap||k>(j===0?72:44)||i===0&&j>=4)continue;
    const [x,z]=at((i+.5)*pitch,side*2.71);
    cars.push([types[k%types.length],k/101,x,z,yaw+(k%4?180:0)]);
  }
  return cars;
}

// Furnish after grading so the ends of each sleeper follow the actual asphalt.
function wellingtonTePapaStops(store){
  const parts=[],grade=store.yardGrade;
  const add=(g,c,x,y,z)=>parts.push([g,c,xform(x,grade(x,z)+y,z)]);
  const {rows,pitch}=TE_PAPA_EAST;
  for(const {n,edge,at,gap} of rows){
    if(!edge)continue;
    for(let i=0;i<n;i++){
      const mid=(i+.5)*pitch;
      if(i===gap){
        for(const s of [-1,1]){
          const [x,z]=at(mid+s*.97,.17);
          add(new T.CylinderGeometry(.086,.099,1.17,10),0xc4c8c5,x,.53,z);
          for(const y of [.27,.89])add(new T.CylinderGeometry(.105,.105,.08,10),0x555f64,x,y,z);
        }
        continue;
      }
      const [x,z]=at(mid,.12),[a,b]=at(mid-1.31,.12),[u,v]=at(mid+1.31,.12);
      const beam=new T.BoxGeometry(2.62,.25,.26);
      beam.rotateZ(Math.atan2(grade(u,v)-grade(a,b),2.62)).rotateY(Math.atan2(b-v,u-a));
      add(beam,i%3?0x796d60:0x897c6b,x,.21,z);
      for(const s of [-1,1]){
        const [p,q]=at(mid+s*.84,.12);
        add(new T.BoxGeometry(.21,.18,.31),0x999487,p,.04,q);
      }
    }
  }
  for(const [x,z] of [[84,39],[80,44],[76,50],[72,56],[68,62],[64,69],[60,76],[93,63]]){
    add(new T.CylinderGeometry(1.64,1.7,.27,10),0xada797,x,.08,z);
    add(new T.CylinderGeometry(1.44,1.44,.12,10),0x756249,x,.22,z);
    add(new T.CylinderGeometry(.13,.25,3.2,8),0x62513b,x,1.74,z);
    for(const s of [-1,1])add(new T.IcosahedronGeometry(1.96,1).scale(1,1.09,1),
      s<0?0x506837:0x647c42,x+s*.86,4.09+s*.38,z);
  }
  const mesh=new T.Mesh(mergeGeo(parts),store.material);
  mesh.name='Barnett Street timber stops';
  mesh.receiveShadow=mesh.castShadow=true;
  store.add(mesh);
  for(const [g] of parts)g.dispose();
}

// Te Papa Tongarewa. Local axes parallel to the Wellington grid. Corners
// measured on the z19 orthophoto, relative to the mapped centre (496,409).
function wellingtonTePapa(add,box){
  const sand=0xceb28c,pale=0xe2c9a3,seam=0xab9173,basalt=0x76635a,steel=0x919b9c,
    slate=0x525b60,glass=0x28515c,teal=0x407b83,cream=0xede6d4,red=0x984e56;
  const mass=(plan,b,t,c)=>wellingtonFootprint(add,plan,b,t,c);
  function rod(a,b,r,c){
    const v=new T.Vector3(...b).sub(new T.Vector3(...a));
    const g=new T.CylinderGeometry(r,r,v.length(),6);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()));
    add(g,c,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);
  }
  function sheet(points,color){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));
    if(points.length===4)geo.setIndex([0,1,2,0,2,3]);
    geo.computeVertexNormals();
    add(geo,color,0,0,0);
  }
  // t runs along the facade, d is measured out from the finished stone.
  function face(x,z,u,v){
    const w=Math.hypot(u-x,v-z),a=Math.atan2(z-v,u-x),c=Math.cos(a),s=Math.sin(a);
    const at=(t,y,d)=>[x+t*c+d*s,y,z-t*s+d*c];
    const panel=(t,y,d,l,h,b,col)=>add(new T.BoxGeometry(l,h,b).rotateY(a),col,...at(t,y,d));
    function joints(h,col){
      for(let y=1.4;y<h;y+=1.4)panel(w/2,y,.013,w,.045,.034,col);
      const n=Math.ceil(w/3.45);
      for(let j=1;j<n;j++)panel(j*w/n,h/2,.014,.039,h,.039,col);
    }
    function motifs(start,end,y){
      const n=Math.max(1,Math.round((end-start)/2.65)),l=(end-start)/n;
      for(let j=0;j<n;j++){
        const t=start+j*l;
        sheet([at(t+.11,y,.088),at(t+l-.11,y,.088),at(t+l*.5,y-2.68,.088)],j%3?red:0x885368);
      }
    }
    function slot(t,y,l,h=1.32){
      panel(t,y,.084,l+.35,h+.34,.15,steel);
      panel(t,y,.19,l,h,.12,glass);
      const n=Math.ceil(l/2.4);
      for(let j=1;j<n;j++)panel(t-l/2+j*l/n,y,.28,.093,h,.095,cream);
    }
    return {w,at,panel,joints,motifs,slot};
  }
  const hall=[[-71,48],[39,-55],[66,-80],[73,-55],[66,-46],[55,0],[71,17],[53,30],[38,80],[-64,40]];
  mass(hall,-4,23,sand);
  mass(hall,23,23.42,steel);
  const harbour=[[-24,-7],[-9,-33],[2,-22],[36,-54],[61,-76],[69,-59],[55,-11],[4,8]];
  mass(harbour,-3,19.4,0xb8b2a7);
  mass(harbour,19.4,19.95,slate);
  // The diagonal basalt wall projects beyond the main exhibition volume.
  mass([[-74,48],[38,-57],[41,-54],[-71,51]],-3,26.6,basalt);
  const spine=face(38,-57,-74,48);
  spine.joints(26.6,0x584c48);
  for(const y of [6.4,11.1,20.8]){
    for(const t of [119,130])spine.slot(t,y,8.1);
    for(const t of [18,33,47,61,75])spine.slot(t,y,10.4);
  }
  for(const y of [9.5,20.25]){
    spine.panel(146,y,.11,7.6,7.35,.16,0x322f2c);
    spine.panel(145.1,y,.21,3.7,6.9,.08,teal);
    spine.panel(146,y-3.65,.43,7.8,.38,1.04,basalt);
  }
  spine.panel(130,4.6,1.87,32,.46,3.85,cream);
  spine.panel(spine.w/2,26.78,0,spine.w,.39,1.12,slate);
  // Rounded west wing: the long strip of clerestory glazing follows the bend.
  const west=[[-72,-28],[-69,-1]];
  for(let i=1;i<=12;i++){
    const a=Math.PI-i*2.12/12;
    west.push([-57+12*Math.cos(a),-1+12*Math.sin(a)]);
  }
  west.push([-25,-10],[-67,-27]);
  mass(west,-3,21.8,sand);
  mass(west,21.8,22.14,pale);
  const westFlat=face(...west[0],...west[1]);
  westFlat.joints(21.8,seam);
  for(const y of [3.2,7.5,11.82,16.3])westFlat.slot(4.5,y,3.4,.97);
  for(const y of [5.1,14.98])westFlat.slot(15,y,4.21,3.1);
  westFlat.slot(22.8,11.65,8.4);
  for(let i=1;i<=13;i++){
    const f=face(...west[i],...west[i+1]);
    f.joints(21.8,seam);
    f.slot(f.w/2,11.65,f.w-.22,1.17);
    f.motifs(0,f.w,19.45);
    for(let k=0;k<4;k++)f.panel(f.w/2,19.79,.21+k*.37,f.w+.28,.095,.17,cream);
    f.panel(.05,19.73,.78,.09,.13,1.65,steel);
    if(i>=5&&i<=10)f.slot(f.w/2,1.59,f.w-.22,3.07);
    if(i>5)f.panel(f.w/2,3.72,.63,f.w+.28,.32,1.53,cream);
  }

  // Recessed foyer and the folded glass entry canopy. The front faces west,
  // towards the theatre, rather than the long drop-off elevation on Cable St.
  const lobby=[[-53,9],[-48,24],[-19,-3],[-25,-11],[-45,1]];
  mass(lobby,-3,18.38,glass);
  mass(lobby,18.38,19.7,steel);
  const entry=face(-53,9,-48,24);
  for(let i=0;i<=8;i++)entry.panel(i*entry.w/8,9.2,.17,.14,18.4,.26,cream);
  for(let i=1;i<=6;i++)entry.panel(entry.w/2,3*i,.21,entry.w,.14,.27,steel);
  for(let j=0;j<4;j++)entry.slot(4.48+2.28*j,1.5,2.12,2.9);
  entry.panel(7.9,11.58,.43,6.45,7.72,.15,0xc88d65);
  for(let i=0;i<5;i++)entry.panel(7.9,10.54+i*.73,.57,5.9-i*.73,.28,.1,i%2?cream:teal);
  const heights=[8.1,5.53,7.63,5.53,8.1];
  for(let j=0;j<4;j++){
    const x=-2.1+5*j,y=heights[j],h=heights[j+1];
    sheet([entry.at(x,y,0),entry.at(x+5,h,0),entry.at(x+5,h,7),entry.at(x,y,7)],teal);
    for(let k=0;k<=5;k++)rod(entry.at(x,y,1.4*k),entry.at(x+5,h,1.4*k),k===5?.17:.077,slate);
    for(let k=0;k<4;k++)rod(entry.at(x+k*1.25,y+(h-y)*k/4,0),entry.at(x+k*1.25,y+(h-y)*k/4,7),.062,steel);
  }
  for(const t of [2.9,12.9]){
    rod(entry.at(t,-.65,6),entry.at(t,5.65,6),.17,slate);
    for(const s of [-1,1])rod(entry.at(t,3.74,6),entry.at(t+2*s,6.38,6),.104,slate);
  }
  // South gallery. Eleven V braces support the upturned metal roof.
  const front=face(-64,40,38,80);
  front.joints(23,seam);
  const bay=front.w/11;
  for(let i=0;i<11;i++){
    const t=(i+.5)*bay;
    front.panel(t,7.8,.11,bay-1.24,15.61,.31,glass);
    for(let k=0;k<3;k++){
      front.panel(t,4.6+k*4.05,.29,bay-1.21,1.35,.19,[0x863f38,0x455989,0x344e7b][k]);
      front.panel(t,6.29+k*4.05,.32,bay-1.22,.12,.15,steel);
    }
    for(let k=-1;k<=1;k++)front.panel(t+k*2,8,.48,.13,15.4,.17,steel);
    front.panel(t,1.65,.54,bay-1.27,3.33,.24,0x282f32);
    for(const s of [-1,1])rod(front.at(t,16,.46),front.at(t+s*3.5,26.2,5.34),.15,slate);
  }
  for(let j=0;j<12;j++){
    const d=-14+j*1.75,h=24.47+.006*(d+12)**2;
    front.panel(front.w/2,h,d,front.w+3,.64,1.83,j===11?slate:steel);
  }
  // East car park facade, curved stair lantern and harbour-facing windows.
  const east=face(38,80,53,30);
  east.joints(23,seam);
  for(let j=0;j<5;j++){
    const t=5+j*8.3;
    east.slot(t,7.18,6.82,12.5);
    for(let k=0;k<3;k++)east.panel(t,3.6+k*3.69,.34,6.88,1.55,.2,0x445569);
  }
  east.slot(16.4,17.2,9.8,2.8);
  const corner=face(53,30,71,17);
  corner.joints(23,seam);
  corner.motifs(6,corner.w,21.7);
  corner.slot(15.7,12.9,9,8.2);
  for(const y of [8.52,17.21])corner.panel(15.7,y,1.02,10,.42,2.23,pale);
  const back=face(71,17,55,0);
  back.joints(23,seam);
  back.motifs(0,19,21.7);
  back.slot(7,5,10);
  const tower=(r,h,y,color)=>add(new T.CylinderGeometry(r,r,h,32).scale(1,1,.62).rotateY(-.66),color,53,y,30);
  tower(8.43,30.6,13.5,teal);
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16,x=8.48*Math.cos(a),z=5.27*Math.sin(a);
    box(53+.79*x-.613*z,14.31,30+.613*x+.79*z,.11,28.94,.11,steel);
  }
  for(let j=1;j<=7;j++)tower(j%2?8.57:9.06,.2,j*4.08,steel);
  tower(8.42,.25,28.82,slate);
  // Silver folded roof, ridge vents and plant enclosures.
  const peak=[2,33,-8],corners=[[-20,23.6,5],[12,23.6,-23],[54,23.6,2],[53,23.6,30]];
  for(let j=0;j<4;j++)sheet([corners[j],corners[(j+1)%4],peak],j%2?0xaab4b7:0x929da1);
  for(const [x,z,w,d] of [[-4,37,25,15],[-32,27,12,9],[19,46,18,9],[40,-39,21,18]]){
    add(new T.BoxGeometry(w,3.38,d).rotateY(-.369),steel,x,24.85,z);
    for(let j=-1;j<=1;j++)add(new T.CylinderGeometry(1.24,1.24,.54,12),slate,x+j*w*.29,26.78,z+j*w*.11);
  }
  const plinth=new T.Shape();
  plinth.moveTo(-3,-1);plinth.lineTo(3,-1);plinth.lineTo(3,.64);plinth.lineTo(-3,3.17);
  add(new T.ExtrudeGeometry(plinth,{depth:1.2,bevelEnabled:false}).translate(0,0,-.6).rotateY(1.04),0x797673,-108,0,46);
  const blade=new T.Shape();
  blade.moveTo(-2.67,0);blade.lineTo(2.67,0);blade.lineTo(3.35,10.39);blade.lineTo(-1.99,10.39);
  add(new T.ExtrudeGeometry(blade,{depth:.32,bevelEnabled:false}).translate(0,0,-.16).rotateY(1.04),slate,-108,0,46);
  // Forecourt marker and flagpoles, inside the Cable Street kerb.
  add(new T.BoxGeometry(5.45,10.68,.76).rotateY(-.94),steel,-79,5.14,39);
  for(let i=0;i<6;i++)add(new T.TorusGeometry(.38+i*.27,.063,5,26,5.21).rotateZ(-1.12).rotateY(-.94),
    slate,-79.36,6.1,39.27);
  for(let j=0;j<3;j++){
    const z=6+j*7;
    rod([-79,0,z],[-79,18,z],.096,cream);
    box(-79,.12,z,.52,.55,.52,slate);
  }
  for(let j=0;j<14;j++)add(new T.CylinderGeometry(.12,.14,2.14,8),0x273934,-76,.44,1+j*2.48);
  // Landscaped bank above the east car park, outside the glass stair.
  const bank=[[61,-17],[67,-42],[79,-43],[88,-22],[86,3],[75,8],[63,-3]];
  mass(bank,-3,2.54,0x87847b);
  mass(bank,2.54,2.86,0x74894b);
  for(let j=0;j<4;j++){
    const d=j*1.8;
    mass([[74+d,-40],[79+d,-40],[92+d,-11],[86+d,5],[74+d,7]],-2,2.35-j*.61,0x75904d);
  }
  for(let j=0;j<15;j++){
    const x=72+Math.sin(j*3.7)*5+j*.39,z=-37+j*2.81,h=4+(j%4)*.87;
    add(new T.CylinderGeometry(.19,.35,h,7),basalt,x,2.84+h/2,z);
    add(new T.IcosahedronGeometry(3.24+j%3*.53,1).scale(1,1.28,1),[0x425d36,0x617341,0x3f633f][j%3],x,2.4+h,z);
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

// Building Today, “Wellington’s very own Cake Tin”: 185 × 235 m, roof 26 m above turf.
// OSM grandstand 2409904 runs at -11.2° in the national frame (overlay adds -2.77°).
function wellingtonStadium(add,box){
  const silver=0xc1c9cc,glass=0x263f4d,trim=0xe6e7df,concrete=0x858b8b;
  const segments=96;
  // Each section uses independent transverse and longitudinal radii, in metres.
  function band(profile,color){
    const pos=[],idx=[];
    for(const [rx,rz,y] of profile){
      const offset=pos.length/3;
      for(let i=0;i<segments;i++){
        const a=i*2*Math.PI/segments;
        pos.push(rx*Math.sin(a),y,rz*Math.cos(a));
        if(!offset)continue;
        const u=offset+i,v=offset+(i+1)%segments;
        idx.push(u-segments,v-segments,u,u,v-segments,v);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setIndex(idx);g.computeVertexNormals();add(g,color);
  }
  band([[91,116,-4],[91,116,5],[92,117,6],[92,117,24.8]],silver);
  band([[91.2,116.2,.1],[91.2,116.2,4.8]],glass);
  band([[92.12,117.12,15.4],[92.12,117.12,18.8]],glass);
  for(const y of [6,15.2,18.8,24.4])band([[92.35,117.35,y],[92.35,117.35,y+.28]],trim);
  band([[92.5,117.5,24.5],[92.5,117.5,26]],silver);
  band([[92.5,117.5,26],[74,94,25.2]],0xa9b4ba);
  band([[74,94,25.2],[74,94,23.9],[92.5,117.5,24.5]],trim);
  // RDT Pacific reports 16,162 square metres of turf.
  const turfZ=16162/(63*Math.PI);
  add(new T.CylinderGeometry(1,1,4,segments).scale(63,1,turfZ),0x48854a,0,-2,0);
  band([[63,turfZ,0],[65,84,.1],[65,84,1.2]],concrete);
  const seat=(t,y)=>[65+24*t,84+29*t,y];
  for(let i=0;i<24;i++){
    const y=1.2+i*.75,t=i/24,next=(i+1)/24;
    band([seat(t,y),seat(t,y+.75),seat(next,y+.75)],i===10?concrete:i%2?0xe6bd47:0xd8a932);
  }
  band([[89,113,19.2],[89,113,24.6]],glass);
  band([[89,113,24.6],[92,117,24.6]],concrete);
  for(let i=0;i<segments;i++){
    const a=i*Math.PI*2/segments,s=Math.sin(a),c=Math.cos(a);
    const normal=Math.atan2(117*s,92*c);
    add(new T.BoxGeometry(.42,18.5,.5).rotateY(normal),trim,92*s,15.25,117*c);
    if(i%4===0){
      add(new T.BoxGeometry(5.6,4.6,.6).rotateY(normal),0x172e38,91.3*s,2.3,116.3*c);
      const dx=18.5*s,dz=23.5*c,len=Math.hypot(dx,dz);
      add(new T.BoxGeometry(.52,.13,len-.6).rotateX(-Math.atan2(.8,len)).rotateY(Math.atan2(dx,dz)),
        trim,83.25*s,25.61,105.75*c);
    }
  }
  for(const side of [-1,1]){
    box(side*35,.025,0,.14,.04,120,trim);
    for(const z of [28,50,60])box(0,.025,side*z,70,.04,.14,trim);
    for(const x of [-2.8,2.8])box(x,6,side*50,.22,12,.22,0xffffff);
    box(0,3,side*50,5.8,.2,.2,0xffffff);
  }
  box(0,.025,0,70,.04,.14,trim);
}

// Hill Street rises westwards. The raised east portico looks along Hill St;
// the red-roofed chapel and parish rooms enclose the court to the north.
function wellingtonBasilica(add,box){
  const brick=0x994c38,stone=0xede5d5,trim=0xd0c4ac,roof=0x994337,
    glass=0x322c30,door=0x762725,base=0x655f5b;
  box(-.2,-1.76,-.65,39,3.6,17.8,base);
  box(-2,5.05,-.65,34.6,10.1,16.6,brick);
  box(-2,11.1,-.65,34.6,6.2,12.1,brick);
  // Side aisles with round-headed lights and a clerestory above.
  for(const s of [-1,1]){
    for(const [y,r] of [[.42,8.4],[2.15,8.4],[9.82,8.4],[14.1,6.15]])
      box(-2,y,-.65+s*r,35,.38,.48,stone);
    add(new T.BoxGeometry(35,.28,2.98).rotateX(s*.38),roof,-2,10.52,-.65+s*7.21);
    add(new T.BoxGeometry(35.2,.35,7.03).rotateX(s*.46),roof,-2,15.8,-.65+s*3.11);
    for(let i=0;i<8;i++){
      const x=-16.64+4.12*i;
      box(x-1.98,5.1,-.65+s*8.38,.44,9.55,.31,trim);
      for(const [y,r,h] of [[7.17,8.34,4.58],[12.33,6.1,1.36]]){
        const z=-.65+s*r;
        box(x,y-h/2,z,1.94,h,.18,glass);
        add(new T.CircleGeometry(.97,12,0,Math.PI),glass,x,y,z+s*.095);
        add(new T.TorusGeometry(1.18,.21,5,14,Math.PI),stone,x,y,z+s*.12);
        for(const t of [-1,1])box(x+t*1.18,y-h/2,z+s*.12,.39,h,.25,stone);
        box(x,y-h/2,z+s*.15,.09,h+1.55,.09,trim);
        box(x,y-.35,z+s*.15,1.98,.1,.1,trim);
      }
    }
    box(14.35,7.12,-.65+s*7.45,3.45,14.25,2.58,stone);
    box(14.35,14.2,-.65+s*7.45,3.98,.55,3.18,trim);
    for(const y of [2.7,10.3])box(14.35,y,-.65+s*8.76,1.3,2.4,.13,glass);
  }
  // The Hill Street retaining wall steps down toward the portico.
  for(let j=0;j<8;j++){
    const x=-16.9+j*4.78;
    box(x,-1.72,8.58,4.78,3.9,.47,base);
    box(x,.29,8.58,4.78,.16,.56,trim);
    box(x,1.24,8.58,4.78,.09,.07,glass);
    for(let t=0;t<6;t++)box(x-2.36+t*.796,.79,8.58,.05,.94,.05,glass);
  }
  for(const z of [-5.48,-.65,4.18]){
    box(15.42,2,z,.4,4,2.58,stone);
    box(15.67,1.83,z,.15,3.66,2.12,door);
    box(15.78,1.83,z,.1,3.66,.065,trim);
    box(15.68,4.12,z,.75,.2,3,stone);
    box(15.38,9.68,z,.2,2.95,1.84,glass);
    add(new T.CircleGeometry(.92,12,0,Math.PI).rotateY(Math.PI/2),glass,15.5,11.15,z);
    add(new T.TorusGeometry(1.04,.13,5,14,Math.PI).rotateY(Math.PI/2),stone,15.55,11.15,z);
  }
  for(let i=0;i<6;i++){
    const z=-6.65+i*2.4;
    box(18.18,1.14,z,1.32,2.28,1.32,trim);
    for(const [y,r,h] of [[2.29,.85,.32],[2.6,.69,.31],[12.45,.74,.5]])
      add(new T.CylinderGeometry(r,r,h,16),stone,18.18,y,z);
    add(new T.CylinderGeometry(.47,.61,9.62,16),stone,18.18,7.5,z);
    for(const t of [-1,1])add(new T.CylinderGeometry(.2,.2,1.3,10).rotateZ(Math.PI/2),trim,18.18,12.28,z+t*.52);
  }
  box(17.15,13.4,-.65,4.6,1.54,14.3,stone);
  box(17.15,14.22,-.65,4.95,.31,14.98,trim);
  wellingtonPediment((g,c)=>add(g.translate(0,0,-17.35).rotateY(Math.PI/2),c,-2,14.15,-.65),0,0,0,12.58,3.21,34.7,brick);
  wellingtonPediment((g,c)=>add(g.translate(0,0,-2.3).rotateY(Math.PI/2),c,17.32,14.3,-.65),0,0,0,14.84,3.8,4.6,stone);
  for(const s of [-1,1]){
    add(new T.BoxGeometry(5,.35,8.63).rotateX(s*.475),trim,17.22,16.3,-.65+s*3.76);
  }
  box(19,19,-.65,.22,2.36,.22,stone);
  box(19,19.34,-.65,.22,.22,1.39,stone);
  for(const s of [-1,1]){
    add(new T.BoxGeometry(.23,.24,8.23).rotateX(s*.475),stone,19.74,16.06,-.65+s*3.64);
    for(let i=0;i<12;i++)box(19.72,14.46+i*.29,-.65+s*(6.74-i*.56),.22,.21,.21,trim);
  }
  for(const x of [13.4,15.15])add(new T.TorusGeometry(1.13,.085,5,12,Math.PI).rotateY(Math.PI/2),roof,x,15.1,6.8);
  for(const x of [13.4,15.15])for(const z of [5.67,7.93])box(x,14.8,z,.14,1,.14,roof);
  box(14.28,15.4,6.8,2.03,.15,.15,roof);
  add(new T.CylinderGeometry(.18,.41,.7,12),0x817254,14.28,15.02,6.8);
  for(let i=0;i<5;i++)box(19+i*.35,-.1-i*.16,-.65,.65,.28,13.7,trim);
  for(const [x,z,w,d] of [[-13.4,-20.1,11.4,21],[12,-19.7,9,18.5],[-1,-28.2,15,5]]){
    box(x,1,z,w,9,d,stone);
    wellingtonHip(add,x,5.5,z,w+.4,d+.4,2.55,roof);
    for(let i=-2;i<=2;i++){
      const u=z+i*d/6;
      box(x+w/2+.04,2.4,u,.14,2.63,1.05,glass);
      add(new T.CircleGeometry(.53,10,0,Math.PI).rotateY(Math.PI/2),glass,x+w/2+.12,3.71,u);
      box(x+w/2+.14,3.38,u,.09,.1,1.1,trim);
    }
  }
}

// Sacred Heart Cathedral School. Origin at the long classroom block.
// The west wing steps up to Guildford Terrace; galleries face the court.
function wellingtonSacredHeartSchool(add,box){
  const white=0xe1ded2,blue=0x324966,red=0xad4e32,yellow=0xe7ae36,
    glass=0x22364a,steel=0x737e87,roof=0x929b9f;
  box(1,3,0,34,15,11.4,white);
  for(const s of [-1,1])for(let j=0;j<7;j++){
    const x=-13+j*4.6;
    box(x,5.2,s*5.74,3.75,10.3,.18,j===5?red:blue);
    for(const y of [1.95,5.35,8.73]){
      box(x,y,s*5.87,3.42,1.93,.16,glass);
      box(x,y+.39,s*5.99,3.46,.095,.12,white);
      box(x,y,s*6,.09,1.96,.12,white);
    }
  }
  wellingtonHip(add,1,10.5,0,35,12.5,1.85,roof);
  for(let i=0;i<6;i++)box(-9+i*4.4,11.63,3.27,1.47,.31,1.53,steel);
  box(10,5.7,6.53,5,11.4,2.36,red);
  for(const y of [5.35,8.73])box(10,y,7.76,4.4,2.4,.18,glass);
  box(10,11.44,6.44,5.4,.22,3.3,roof);
  for(const s of [-1,1])for(const y of [2.1,5.4,8.72]){
    box(1+s*17.03,y,0,.18,1.87,7.62,glass);
    for(let i=-2;i<=2;i++)box(1+s*17.14,y,i*1.25,.1,1.88,.1,white);
  }
  // Three-storey wing and open galleries, looking west from the basketball court.
  box(-12.9,3.75,16.6,9.3,16,21.8,white);
  box(-7.96,5.97,17,.68,11.52,16,0xd98140);
  box(-7.96,6,10.23,.77,12,3.41,yellow);
  for(const y of [2.1,6.1,10.03]){
    for(const z of [13.4,17.6,21.8])box(-7.55,y,z,.16,2.57,3.36,glass);
    box(-17.62,y,16.5,.19,2.43,17,glass);
  }
  for(const y of [4.05,8.02]){
    box(-6.34,y,16.85,2.72,.23,19.6,white);
    for(const dy of [.44,1.14])box(-5.03,y+dy,16.85,.075,.075,19.55,steel);
  }
  for(let i=0;i<8;i++)box(-5,4.11,7.4+i*2.67,.13,8.22,.13,[yellow,red,blue][i%3]);
  for(const y of [5.25,8.9])box(-5.94,y,10.6,.11,1.84,2.85,white);
  box(-5.84,9,10.6,.09,1.43,.11,0x345e4e);
  box(-5.84,9.25,10.6,.09,.11,.87,0x345e4e);
  for(let i=0;i<20;i++)box(-6.17,.1+i*.2,13.36-i*.3,1.8,.22,.34,steel);
  wellingtonHip(add,-12.9,11.75,16.6,10.2,22.3,2.4,0xb65a42);
  box(-12.9,6.6,26.7,6.5,13.2,2.7,red);
  for(let i=0;i<6;i++)box(-17.8,6,8.1+i*3.4,.19,11.6,.22,white);
  for(const y of [2.1,6.1,10.03])for(const x of [-14.48,-11.32])
    box(x,y,28.1,2.54,2.27,.18,glass);
  // Retained playing surface above the descending lane.
  box(6.34,-2.28,25.6,22.6,4.72,14.6,0x67696b);
  for(const z of [18.82,32.38])box(6.34,.1,z,21.5,.05,.09,white);
  for(const x of [-4.35,6.34,17.03])box(x,.1,25.6,.09,.05,13.6,white);
  for(const x of [6.34,-3.85,16.53]){
    add(new T.TorusGeometry(x===6.34?1.67:3.46,.062,4,28,x===6.34?2*Math.PI:Math.PI)
      .rotateZ(x<0?-Math.PI/2:Math.PI/2).rotateX(Math.PI/2),white,x,.13,25.6);
  }
  for(const s of [-1,1]){
    box(6.34+s*11,.95,25.6,.14,4.5,.14,steel);
    box(6.34+s*10.52,3.46,25.6,.15,1.12,1.8,white);
    add(new T.TorusGeometry(.28,.039,5,12).rotateX(Math.PI/2),red,6.34+s*10.15,3.09,25.6);
  }
  box(1.3,5.3,12,12.1,.19,10.3,0xf1e8da);
  for(const x of [-4.49,7.09])for(const z of [7.1,16.9])box(x,2.62,z,.13,5.24,.13,steel);
}

// St Mary's College. Campus plan and the Link by Vorstermans Architects.
// Local origin at McAuley; separate ground levels for the uphill buildings.
function wellingtonStMarysCollege(add,box){
  const red=0x9c4f3c,white=0xe2dfd6,grey=0x666e75,steel=0x384048,
    glass=0x293e4b,light=0xffdfa0;
  function block(x,y,z,w,d,floors,color){
    const h=floors*3.53;
    box(x,y+h/2-3,z,w,h+6,d,color);
    for(const s of [-1,1])for(let i=0;i<floors;i++){
      const cy=y+2.02+i*3.53;
      box(x,cy,z+s*d/2,w-1.12,2,.2,glass);
      for(let j=1;j<Math.round(w/3);j++)box(x-w/2+j*w/Math.round(w/3),cy,z+s*(d/2+.12),.2,2.12,.16,color);
      box(x+s*w/2,cy,z,.2,2,d-1.4,glass);
      for(let j=1;j<Math.round(d/4);j++)box(x+s*(w/2+.12),cy,z-d/2+j*d/Math.round(d/4),.14,2.13,.14,color);
    }
    wellingtonHip(add,x,y+h,z,w+.55,d+.55,2.15,0x91989b);
  }
  // Carlow, McAuley and the west triangular Mercy block.
  block(1,-.45,-40,38,12.2,3,red);
  block(15,-.45,-29.76,9.8,8.36,3,red);
  block(0,0,-4,26.4,21.6,3,white);
  block(8.6,0,11.35,9.2,9.14,3,white);
  wellingtonFootprint(add,[[-52,12],[-24,-14],[-24,12]],-3,12.4,0x998675);
  wellingtonFootprint(add,[[-52.62,12.32],[-23.67,-14.78],[-23.67,12.32]],12.4,12.81,grey);
  for(const y of [5.7,9.35]){
    box(-37.4,y,12.06,24,2.15,.18,glass);
    box(-24,y,-.5,.16,2.15,23,glass);
  }
  for(let j=0;j<8;j++)box(-48+j*3.22,7.44,12.2,.29,9.64,.37,0xb3a38b);
  box(-18.6,6.36,-7.2,11,2.9,4.65,glass);
  box(-18.6,7.9,-7.2,11,.26,5.1,white);
  // Raised enclosed link. Red tiled lift shaft and cross face the courtyard.
  box(-7,5.53,-24.32,4.5,4.44,19.65,glass);
  for(const y of [3.33,7.78])box(-7,y,-24.3,4.85,.33,19.8,steel);
  for(const s of [-1,1]){
    for(let j=0;j<12;j++)box(-7+s*2.29,5.49,-33.6+j*1.71,.11,4.17,.09,steel);
    for(const y of [4.9,6.97])box(-7+s*2.29,y,-24.3,.11,.09,19.7,steel);
  }
  box(-4.7,5.55,-28.8,4.1,11.1,4.5,0x9c4235);
  box(-2.61,8.47,-28.8,.12,3.49,.16,light);
  box(-2.61,9.14,-28.8,.12,.16,2.05,light);
  for(let i=1;i<25;i++)box(-2.64,i*.44,-28.8,.04,.026,4.48,0x713630);
  // Gym and Gabriel Hall occupy opposite sides of the upper drive.
  block(-41,-3.9,-68,27,16.4,2,grey);
  block(-58,1.4,-33,34,12.4,2,0xbca88f);
  block(20,-.2,-16,5.2,20,1,red);
  // Two adjacent fenced courts on the eastern terrace.
  box(39,-3.13,-7,34,6.42,48,0x666767);

  for(const z of [-18.85,4.85]){
    for(const dz of [-5.48,-4.11,0,4.11,5.48])box(39,.13,z+dz,dz===0?12.8:23.78,.06,.091,white);
    for(const dx of [-11.89,-6.4,6.4,11.89])box(39+dx,.13,z,.09,.06,Math.abs(dx)>10?11:8.22,white);
    box(39,.62,z,.06,1.04,12,steel);
    box(39,1.18,z,.09,.095,12,white);
  }
  // A shallow planted strip on the Hawkestone side.
  box(38.8,-2.96,-39.35,33.3,6.1,15.9,0x627a47);
  for(const x of [22.2,55.8]){
    for(let j=0;j<=12;j++)box(x,1.62,-30.8+j*3.96,.11,3.1,.11,steel);
    for(const y of [1.55,3.14])box(x,y,-7,.07,.07,47.6,steel);
  }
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
  const white=0xdedcd2,glass=0x304652,metal=0x84939a;
  const ring=Array.from({length:20},(_,j)=>[22*Math.sin(j*Math.PI/10),35*Math.cos(j*Math.PI/10)]);
  const plan=r=>ring.map(([x,z])=>[r*x,r*z-14]);
  wellingtonFootprint(add,plan(1),-4,2.6,0xaaa697);
  wellingtonFootprint(add,plan(.95),2.6,16,glass);
  wellingtonFootprint(add,plan(.85),16,18.2,metal);
  for(const y of [3,7.1,12.6,15.9])wellingtonFootprint(add,plan(1),y,y+.46,white);
  for(const [i,[x,z]] of ring.entries()){
    const [u,v]=ring[(i+1)%ring.length];
    for(const t of [0,.25,.5,.75])box(x+(u-x)*t,9,z+(v-z)*t-14,t?.12:.94,14,t?.12:.94,t?metal:white);
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute([x,0,z,u,0,v,0,4.6,0],3));
    g.computeVertexNormals();
    add(g.scale(.85,1,.85),i%2?0x333b47:0x414b56,0,18.2,-14);
  }
  add(new T.CylinderGeometry(2,2,.4,16),metal,0,22.8,-14);
  box(0,5.5,31,43,14.6,26,glass);
  for(const y of [1,6.8,12.7])box(0,y,31,44,.56,26.8,white);
  for(let j=-10;j<=10;j++)box(j*2.12,6.6,44.1,j%2?.15:.62,12.8,.68,white);
  for(const s of [-1,1]){
    for(let j=0;j<7;j++)box(s*21.56,6.5,19+4*j,.85,13,.66,white);
    box(s*16,5.95,45.5,10,13.9,4,white);
    for(let j=-2;j<=2;j++)box(s*16+j*1.65,8.9,47.6,1.26,6,.25,glass);
    box(s*16,13.13,45.5,10.4,.5,5,metal);
  }
  box(0,2.67,47,21,6.5,6,glass);
  for(let j=-5;j<=5;j++)box(j*2,2.74,50.1,.16,5.66,.22,white);
  box(0,5.91,48,22,.42,8.4,metal);
  for(const y of [3.8,4.3])box(0,y,50.14,21,.11,.17,white);
  for(let j=-4;j<=4;j++)box(j*2.46,5.6,49.9,.15,.23,4.52,glass);
  for(let j=0;j<3;j++)box(0,.08+.15*j,51.52-.45*j,21.5,.17,.47,white);
  box(0,13.2,32,35,.8,16,metal);
  for(let j=-6;j<=6;j++)box(2.6*j,13.65,32,.1,.14,16,white);
}

function wellingtonHip(add,x,y,z,w,d,h,color){
  const a=w/2,b=d/2,r=Math.max(a-b,0),s=Math.max(b-a,0);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(
    [-a,0,-b,a,0,-b,a,0,b,-a,0,b,-r,h,-s,r,h,s],3));
  geo.setIndex([0,4,1,1,4,5,1,5,2,2,5,3,3,5,4,3,4,0]);
  const flat=geo.toNonIndexed();flat.computeVertexNormals();
  add(flat,color,x,y,z);
  add(new T.BoxGeometry(2*r+.24,.22,2*s+.24),color,x,y+h,z);
}

// OSM 25636378, expressed along the long axis of the surveyed footprint.
function wellingtonOldGovernment(add,box){
  const wood=0xcdbfa5,trim=0xeee5ce,roof=0xa15342,glass=0x435564;
  const outline=[[-40,-25.8],[-24.4,-25.8],[-24.4,-14.5],[-22.7,-12.9],[-7.7,-12.9],
    [-7.7,-17.6],[7.7,-17.6],[7.7,-12.9],[22.6,-12.9],[24.4,-14.7],[24.4,-25.8],
    [40,-25.8],[40,25.8],[20,25.8],[20,8],[21.5,8],[21.5,3],[-21.5,3],
    [-21.5,8],[-20,8],[-20,25.5],[-40,25.5]];
  wellingtonFootprint(add,outline,-3,15.6,wood);
  for(const y of [.48,4.12,7.95,11.72,15.53])
    wellingtonFootprint(add,outline.map(([x,z])=>[x*1.009,z*1.013]),y,y+(y>15?.58:.22),trim);
  wellingtonHip(add,0,16,-5,59,17,3.8,roof);
  for(const side of [-1,1]){
    wellingtonHip(add,side*31,16,0,18.9,52.6,4.4,roof);
    for(const z of [-16,0,16]){
      box(side*31,19.9,z,1.6,4.75,1.94,wood);
      box(side*31,22.21,z,2.1,.43,2.38,trim);
      for(const dx of [-.43,.43])add(new T.CylinderGeometry(.28,.34,.77,8),0x864939,side*31+dx,22.74,z);
    }
  }
  for(let i=0;i<outline.length;i++){
    const [x,z]=outline[i],[u,v]=outline[(i+1)%outline.length];
    const w=Math.hypot(u-x,v-z),yaw=Math.atan2(v-z,x-u);
    if(w<3)continue;
    const panel=(t,y,o,l,h,d,c)=>add(new T.BoxGeometry(l,h,d).rotateY(yaw),c,
      x+(u-x)*t+Math.sin(yaw)*o,y,z+(v-z)*t+Math.cos(yaw)*o);
    const n=Math.max(1,Math.round(w/3.85));
    panel(.5,15.39,.22,w,.3,.73,trim);
    for(const t of [.02,.98])panel(t,8,.12,.55,15.6,.38,trim);
    for(let k=0;k<n;k++){
      const t=(k+.5)/n;
      for(let j=0;j<4;j++){
        const y=2.4+j*3.78;
        panel(t,y,.13,1.98,2.76,.23,trim);
        panel(t,y,.27,1.62,2.4,.13,glass);
        panel(t,y,.36,.071,2.4,.11,trim);
        panel(t,y+.14,.36,1.64,.08,.11,trim);
        panel(t,y+1.39,.28,2.24,.2,.56,trim);
      }
    }
  }
  box(0,7.66,-18,15.5,15.5,1.32,wood);
  for(let j=-2;j<=2;j++){
    const x=j*3.02;
    add(new T.CylinderGeometry(.31,.4,14.98,10),trim,x,8,-19.3);
    for(const y of [.83,14.96])box(x,y,-19.3,1,.62,1,trim);
    if(j<2)for(let k=0;k<4;k++)box(x+1.51,2.45+3.78*k,-18.72,1.67,2.59,.26,glass);
  }
  for(let j=0;j<5;j++)box(0,.1+j*.16,-21.4+j*.41,15,.19,.5,trim);
  box(0,15.62,-18.1,16.68,.91,4.22,trim);
  wellingtonPediment(add,0,16,-17.6,16.8,3.76,5.38,trim);
  wellingtonPediment(add,0,16.4,-20.34,13.4,2.74,.17,wood);
  add(new T.TorusGeometry(.77,.13,6,20),trim,0,17.54,-20.55);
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

  box(-10.7,15.5,-35,10,31,11,concrete);
  for(let k=-1;k<=1;k++)box(-10.7+k*2.5,25,-40.6,1.43,8,.52,glass);
  box(-10.7,31,-35,10.5,1,11.6,trim);
  // Raised seams over the copper vault and clerestory glazing.
  for(let j=-6;j<=6;j++)
    add(new T.TorusGeometry(10.72,.097,5,32,Math.PI).scale(1,.54,1),0x425953,0,19,-3+j*6);
  for(const s of [-1,1]){
    for(let j=-6;j<6;j++){
      const z=j*6+2.9;
      for(const h of [4.7,7,9.3])box(s*15.27,h,z,.13,.14,2.28,trim);
      box(s*15.29,7,z,.12,9,.1,trim);
      box(s*15.27,2.41,z,.48,.3,2.74,trim);
    }
    for(let j=-1;j<=1;j++){
      box(-10.7+s*5.03,24.9,-35+j*2.61,.17,8.7,1.54,glass);
      box(-10.7+j*2.5,25,-35+s*5.57,1.42,8,.22,glass);
    }
    for(let j=0;j<12;j++){
      box(-10.7+s*5.18,21.23+j*.66,-35,.22,.12,7.62,concrete);
      box(-10.7,21.23+j*.66,-35+s*5.74,7.41,.12,.19,concrete);
    }
    box(s*8.37,10.7,42.9,.64,22,1.65,concrete);
    box(s*12.6,6,43.83,6.8,.34,.74,trim);
  }
  for(let j=0;j<8;j++)box(0,.1+j*.135,47.6-j*.49,17,.18,.53,trim);
  for(const x of [-5.2,0,5.2]){
    box(x,2.87,43.52,4.71,3.62,.54,0x64352a);
    for(const t of [-2.31,0,2.31])box(x+t,2.86,43.84,.11,3.64,.19,0xa37646);
  }
  for(let j=0;j<5;j++)box(0,6.92+j*2.61,43.3,13.91,.13,.14,trim);
  box(0,23.32,43.81,.4,7.6,.46,0x765132);
  box(0,24.91,43.81,3.87,.42,.46,0x765132);
  box(-10.7,31.8,-35,9,.79,10,roof);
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

    for(let i=-4;i<=4;i++){
      const x=3.55*i;
      if(x>0&&x<10)continue;

      box(x-1.44,3,s*7,.4,6,.9,trim);
    }
  }
  // Close both gable ends below the nave ridge.
  const gable=new T.Shape([new T.Vector2(-4,0),new T.Vector2(4,0),new T.Vector2(0,5.41)]);
  add(new T.ExtrudeGeometry(gable,{depth:32,bevelEnabled:false}).rotateY(Math.PI/2),wood,-16,10,0);
  box(-14.9,8,0,5.65,16,5.65,wood);
  for(let j=0;j<9;j++)box(-17.96,11.52+j*.32,0,.13,.064,4.13,trim);
  for(const s of [-1,1]){
    box(-17.85,5.34,s*2.61,.35,10.8,.28,trim);
    box(5,6.89,s*13.34,9.38,.18,.29,trim);
    for(const dx of [-3.89,3.89])box(5+dx,3.46,s*13.22,.37,7.13,.44,trim);
    box(-14.9,8.86,s*2.89,5.83,.21,.26,trim);
  }
  add(new T.TorusGeometry(.88,.11,6,18).rotateY(Math.PI/2),trim,-17.84,8.22,0);
  add(new T.CircleGeometry(.81,18).rotateY(-Math.PI/2),glass,-17.81,8.22,0);
  box(-17.92,8.22,0,.14,1.64,.11,trim);
  box(-17.92,8.22,0,.14,.11,1.64,trim);
  box(-14.9,16,0,6.2,.65,6.2,trim);
  for(let k=-1;k<=1;k++)box(-17.76,12.75,k*1.42,.3,3,.87,glass);
  add(new T.CylinderGeometry(2.55,4.34,2,4).rotateY(Math.PI/4),roof,-14.9,17.18,0);
  add(new T.ConeGeometry(2.48,10,8),roof,-14.9,23,0);
  box(-14.9,28,0,.13,1.55,.13,trim);
  box(-14.9,28.29,0,.13,.13,1.1,trim);
  box(-17.8,1.83,0,.38,3.65,2.5,0x6c4330);
  box(-18.84,3.9,0,3.06,.24,4.4,trim);
  // Pointed lancets with projecting timber surrounds.
  function lancet(x,z,s,h,w){
    const shape=new T.Shape();
    shape.moveTo(-w/2,0);shape.lineTo(-w/2,h-w);
    shape.quadraticCurveTo(-w/2,h-.42*w,0,h);
    shape.quadraticCurveTo(w/2,h-.42*w,w/2,h-w);
    shape.lineTo(w/2,0);shape.closePath();
    const g=new T.ShapeGeometry(shape,5);
    add(g.clone().scale(1.29,1.05,1),trim,x,1.06,z);
    add(g,glass,x,1.19,z+s*.05);
    box(x,1.14+h*.48,z+s*.11,.075,h*.95,.09,trim);
    for(const y of [.28,.62])box(x,1.2+h*y,z+s*.1,w,.07,.08,trim);
    box(x,1.07,z+s*.04,w*1.38,.19,.35,trim);
  }
  for(const s of [-1,1]){
    for(let i=-4;i<=4;i++)if(i<=0||i>=3)lancet(i*3.55,s*7.31,s,4.73,1.21);
    for(let i=-1;i<=1;i++)lancet(5+i*1.93,s*13.25,s,7.39-Math.abs(i)*1.29,1.36);
    for(let j=1;j<19;j++){
      box(0,j*.33,s*7.015,34,.034,.046,0xc1bba9);
      box(5,j*.33,s*13.015,9,.034,.046,0xc1bba9);
    }
    for(const side of [-1,1]){
      add(new T.BoxGeometry(.27,.34,7.4).rotateX(s*.91),trim,side*16.55,12.59,s*2.19);
      add(new T.BoxGeometry(7.2,.31,.22).rotateZ(-side*.82),trim,5+side*2.46,9.56,s*13.48);
    }
    for(let j=-1;j<=1;j++){
      box(-14.9+j*1.47,13.47,s*2.86,.96,3.42,.18,glass);
      for(let k=0;k<7;k++)box(-14.9+j*1.47,12.14+k*.43,s*2.99,.98,.1,.16,wood);
    }
    box(-19.15,1.97,s*1.95,.24,4.12,.24,trim);
    add(new T.BoxGeometry(3.16,.24,2.91).rotateX(s*.71),roof,-18.87,4.76,s*1.07);
    box(-18.02,1.91,s*.11,.12,3.58,.065,0xd7ac62);
  }
  for(const y of [10.77,11.32,15.52])box(-14.9,y,0,5.96,.19,5.96,trim);
  add(new T.CylinderGeometry(.11,.11,33,8).rotateZ(Math.PI/2),trim,0,15.44,0);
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
  // Recessed belfry grilles, bronze roundels and dome ribs.
  for(let side=0;side<4;side++){
    const yaw=side*Math.PI/2;
    const detail=(g,c,t,y,r)=>add(g.rotateY(yaw),c,t*Math.cos(yaw)+r*Math.sin(yaw),y,r*Math.cos(yaw)-t*Math.sin(yaw));
    const slab=(t,y,r,w,h,d,c)=>detail(new T.BoxGeometry(w,h,d),c,t,y,r);
    for(const t of [-3,0,3]){
      slab(t,11,6.02,1.54,10,.19,0x786d5e);
      for(const dx of [-.54,0,.54])slab(t+dx,11,6.15,.13,10,.19,stoneHi);
    }
    for(let j=-1;j<=1;j++){
      for(let k=0;k<9;k++)slab(j*2.12,33.77+k*.55,4.98,1.33,.083,.18,copper);
      for(const dx of [-.46,0,.46])slab(j*2.88+dx,25.4,5.81,.09,8.95,.16,stoneHi);
    }
    for(const t of [-4.39,4.39])slab(t,35.9,4.87,.64,7.68,.68,stone);
    for(const y of [18.46,20.48,30.72,32.43,39.45])slab(0,y,y<21?6.72:y<33?5.91:5.02,y<21?13.56:y<33?12:10.42,.23,.48,stone);
    detail(new T.TorusGeometry(.68,.12,6,20),copper,0,19.54,6.89);
    if(side===0)continue;
    slab(0,2.06,6.14,3.7,4.37,.32,0x344b48);
    for(const t of [-2.1,2.1])slab(t,2.5,6.45,.55,5.24,1,stoneHi);
    slab(0,5.1,6.48,5,.5,1.17,stoneHi);
  }
  for(let j=0;j<12;j++){
    const a=j*Math.PI/6;
    add(new T.TorusGeometry(5.23,.092,5,14,Math.PI/2).rotateY(a),0x38544e,0,42,0);
    add(new T.CylinderGeometry(.12,.12,2.46,6),stoneHi,5.6*Math.cos(a),40.75,5.6*Math.sin(a));
  }
  for(const s of [-1,1])for(let j=0;j<5;j++){
    const z=8+j*3.7;
    box(s*6.41,5,z,.15,7.86,.12,stoneHi);
    box(s*6.43,4.4,z,.18,.14,1.69,stoneHi);
    box(s*6.36,5,z-1.72,.53,10,.66,stoneHi);
  }
  box(0,10.52,15,13.57,.36,21.55,stoneHi);
  for(let j=-1;j<=1;j++){
    box(3.36*j,5,25.42,.13,8,.11,stoneHi);
    for(const h of [3,5,7])box(3.36*j,h,25.42,2.14,.14,.12,stoneHi);
  }
  for(let j=0;j<4;j++)box(0,.08+j*.15,-8.86+j*.48,7.7,.17,.5,stoneHi);
  add(new T.SphereGeometry(.49,10,7),0xc29949,0,51.05,0);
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
// WLG MLCP: the 53 x 79 m northern tower and the lower parking deck
// share an open pick-up level. Heights are relative to the 4.2 m apron.
// Shared local solids for the visible garage, tyres, barriers and camera.
// A ramp shears along Z, so its two ends meet the slab tops exactly.
// Fixed bay occupancy keeps collision positions identical in remote rooms.
// Colours are resolved per model by the same factory palette as street traffic.
function wellingtonGarageCars(){
  const cars=[],types=['fit14','hybrid12','nhw20','gti7','crv','f56','fit08','cl7'];
  for(const side of [-1,1])for(let j=2;j<27;j++){
    const z=43+(j+.5)*2.72;
    if(Math.abs(z-69.5)<5||Math.abs(z-53)<3.5||Math.abs(z-81)<3.5||Math.abs(z-109)<3.5)continue;
    const n=(j*31+(side+1)*11)%43;
    if(n%6===0)continue;
    cars.push([types[n%types.length],n/43,-8+side*8.3,z,side*(n%3?90:-90)]);
  }
  // Keep the ground-level pick-up lane and both ramp landings free.
  // Use the same deterministic choices for rendering and room collisions.
  let seed=31764545;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  for(let floor=0;floor<7;floor++){
    const bays=Array.from({length:floor?21:9},(_,i)=>i);
    const count=floor?8+Math.floor(random()*4):6;
    for(let i=0;i<count;i++){
      const j=bays.splice(Math.floor(random()*bays.length),1)[0];
      cars.push([types[Math.floor(random()*types.length)],random(),floor?21.8:11,
        (floor?-30:5)+(j+.5)*2.8,random()<.5?90:-90,false,5.6+floor*3.14]);
    }
  }
  return cars;
}

function wellingtonGarageLayout(){
  const parts=[],concrete=0xa4a8a7,edge=0xe1e1d7,steel=0x536167;
  const part=(kind,x,y,z,w,h,d,color,slope=0)=>parts.push({kind,x,y,z,w,h,d,color,slope});
  const slab=(x,y,z,w,d,h=.28)=>part('floor',x,y-h/2,z,w,h,d,concrete);
  const wall=(x,y,z,w,h,d,color=edge)=>part('wall',x,y+h/2,z,w,h,d,color);
  const first=5.6,rise=3.14;
  slab(-5,first,0,62,79,.64);
  // Fill between the four northbound exit strips, above arrivals.
  slab(-41,first,-26,10,27,.64);
  // Continuous departures kerb. Match the terminal door sills at 9.8 m.
  slab(-11.5,first,81,75,83,.64);
  part('roof',-39.6,10.22,81,19.8,.44,84,edge);
  wall(-47.15,first,81,.32,4.4,83,0x2b414a);
  for(let z=41;z<=122;z+=10)wall(-37.3,first,z,.48,4.4,.48,edge);
  // Frame the south entrance around the ramp and the through aisle.
  for(const x of [-18.5,-7.5,4.5,15])wall(x,first,39,.65,2.94,.8,edge);
  for(const x of [-22,9.8])wall(x,first,38.8,x<0?6:9.8,2.96,.4,0x44565c);
  slab(-14,first,124.5,64,4,.64);
  for(const x of [-22,-8,8,19])for(let z=-26;z<=118;z+=16)
    wall(x,-.56,z,.72,5.52,.72,concrete);
  for(const z of [48,66,84,102,118])wall(-40,-.56,z,.7,5.52,.7,concrete);
  for(const side of [-1,1]){
    if(side>0)wall(25.8,first,81,.34,1,83);
    const columns=side<0?[-25,-12,-5,7,12,23]:[-21.6,-16.2,-10.8,-5.4,0,5.4,10.8,16.2];
    for(const x of columns)wall(x,first,side*38,.46,2.86,.54,steel);
  }
  // Leave the north exit, terminal-side roadway and southern ramp open.
  wall(-39,first,126.3,14,1,.32);
  wall(-3,first,126.3,42,1,.32);
  wall(-40.8,first,39.7,9.6,1,.32);
  wall(-35.8,first,13.5,.32,1,52);
  wall(25.8,first,0,.32,1,79);
  wall(21.9,first,122.3,8,1,.32);
  // Simplified stacked two-way ramps. Landings at each end connect via
  // the central aisle. No solid floor across the ramp well on levels 2–7.
  const north=-10,south=28,span=south-north,mid=(north+south)/2;
  for(let i=1;i<=6;i++){
    const y=first+i*rise;
    slab(0,y,(-39.2+north)/2,51.6,north+39.2);
    slab(0,y,(39.2+south)/2,51.6,39.2-south);
    slab(-21.4,y,mid,8.8,span);
    slab(8.4,y,mid,34.8,span);
    part('floor',-13,y-rise/2-.14,mid,8,.28,span,0x777f83,-rise/span);
    for(const side of [-1,1]){
      wall(side*25.65,y,0,.3,1,78.4);
      wall(0,y,side*39,51.6,1,.3);
      for(const z of [-30,-12,6,24])wall(side*6,y,z,.55,2.86,.55,steel);
    }
  }
  for(const x of [-17,-9])wall(x,first,mid,.28,7*rise,span);
  wall(-13,first,north,8,1,.26);
  wall(-13,first+6*rise,south,8,1,.26);
  wall(-24,8.55,5,5.4,20.8,8,0x456674);
  part('roof',0,27.42,0,51.6,.32,78.4,concrete);
  for(const side of [-1,1]){
    part('screen',side*25.93,18.1,0,.16,18.9,78.4);
    part('screen',0,18.1,side*39.28,51.6,18.9,.16);
  }
  for(const [,,x,z,,,floor=first] of wellingtonGarageCars())part('car',x,floor+.75,z,4.25,1.5,1.75);
  return parts;
}

function wellingtonGarageContact(origin,yaw,base,parts=wellingtonGarageLayout(),first=5.6){
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const floors=parts.filter(p=>p.kind==='floor'),obstacles=[];
  const near=(x,z,pad=0)=>Math.abs(x-origin.x)<145+pad&&Math.abs(z-origin.z)<145+pad;
  const ray=new T.Ray(),bounds=new T.Box3(),hit=new T.Vector3();
  for(const p of parts){
    if(p.kind!=='wall'&&p.kind!=='car'&&p.kind!=='barrier')continue;
    const {x,y,z,w,h,d}=p,dx=w>d?w/2:0,dz=w>d?0:d/2;
    obstacles.push({x:origin.x+c*x+s*z,y:base+y-h/2,z:origin.z+c*z-s*x,
      // railContact allows 0.8 m below the vehicle. Keep the head of
      // a support column from snagging tyres on the floor above.
      r:Math.min(w,d)/2,label:'WLG',rail:{x:c*dx+s*dz,y:0,z:c*dz-s*dx,height:h>2?h-.85:h}});
  }
  function height(x,z,ref){
    if(ref==null||ref<base+first-.5||!near(x,z))return -Infinity;
    const dx=x-origin.x,dz=z-origin.z,u=c*dx-s*dz,v=s*dx+c*dz;
    let best=-Infinity;
    for(const p of floors){
      if(Math.abs(u-p.x)>p.w/2+.001||Math.abs(v-p.z)>p.d/2+.001)continue;
      const y=base+p.y+p.h/2+(v-p.z)*p.slope;
      if(y<=ref+.5&&y>best)best=y;
    }
    return best;
  }
  function cameraDistance(anchor,offset,length,radius){
    if(!near(anchor.x,anchor.z,length))return length;
    const dx=anchor.x-origin.x,dz=anchor.z-origin.z;
    const x=c*dx-s*dz,z=s*dx+c*dz,y=anchor.y-base;
    const u=c*offset.x-s*offset.z,v=s*offset.x+c*offset.z;
    let limit=length;
    for(const p of parts){
      if(Math.abs(y-p.y)>p.h/2+Math.abs(offset.y)+radius+Math.abs(p.slope)*p.d/2)continue;
      ray.origin.set(x-p.x,y-p.y-(z-p.z)*p.slope,z-p.z);
      ray.direction.set(u,offset.y-v*p.slope,v).divideScalar(length);
      bounds.max.set(p.w/2+radius,p.h/2+radius,p.d/2+radius);
      bounds.min.copy(bounds.max).negate();
      if(bounds.containsPoint(ray.origin)||!ray.intersectBox(bounds,hit))continue;
      limit=Math.min(limit,hit.sub(ray.origin).length()/ray.direction.length());
    }
    return limit;
  }
  return {height,obstacles,cameraDistance,near};
}

function wellingtonAirportParking(add,box){
  const edge=0xe1e1d7;
  const tones=[0x8e984e,0xb5b958,0x657846,0x637a59,0x456358,0x849864,0x284959,0x456775,0x728b89,0x91a9b4,0xc5d1d2,0x597987];
  for(const {kind,x,y,z,w,h,d,color,slope} of wellingtonGarageLayout()){
    if(kind==='screen'||kind==='car')continue;
    // Bias the car park finish below the surveyed asphalt at shared strips.
    if(!slope)box(x,kind==='floor'&&h===.64?y-.018:y,z,w,h,d,color);
    else{
      const geo=new T.BoxGeometry(w,h,d),a=geo.attributes.position;
      for(let i=0;i<a.count;i++)a.setY(i,a.getY(i)+slope*a.getZ(i));
      geo.computeVertexNormals();
      add(geo,color,x,y,z);
    }
  }
  // Ochre pavers, yellow kerb, sheltered doors and striped crossings.
  box(-42,5.635,81,9.7,.07,83,0xad8061);
  box(-37.05,5.64,81,.22,.08,83,0xf2bc39);
  box(-29.68,10.18,81,.16,.56,84,0x505956);
  for(let z=41;z<=122;z+=5){
    box(-39.5,9.92,z,18.8,.16,.18,0x939990);
    box(-39.2,9.81,z,2.75,.09,.34,0xfff6db);
    box(-37.3,5.98,z,.17,.76,.17,0x333c40);
    box(-37.3,6.26,z,.19,.11,.19,0xffc63f);
  }
  for(const z of [53,81,109]){
    box(-44.6,9.84,z,4.3,.12,9.6,0x78979f);
    for(let j=0;j<11;j++)box(-36.3+j*1.12,5.632,z,.52,.032,3.9,0xf1eee3);
  }
  // Recessed portals under the screen, with white jambs and dark soffits.
  for(const x of [-13,-1.5]){
    box(x,8.36,39.46,11.8,.42,.55,edge);
    box(x,8.07,39.4,9.45,.2,.46,0x263233);
  }
  for(const x of [-18.5,-7.5,4.5,15])box(x,7.04,39.44,.66,2.88,.54,edge);
  for(const x of [-22,9.8])for(let j=-2;j<=2;j++){
    box(x+j*(x<0?1:1.7),7.04,39.09,.16,2.84,.26,0x809292);
  }
  box(-33.26,5.602,81,7.35,.022,82.8,0x566069);
  for(let i=0;i<14;i++)box(-30,5.63,42+i*6,.14,.022,3,0xe9ebdf);
  for(let j=0;j<9;j++)box(-17+j,5.62,42,.45,.03,3.1,edge);
  for(const x of [-17.7,-8.3]){
    box(x,6.75,39.55,.24,2.3,.25,0x303b3e);
    for(let j=0;j<5;j++)box(x,5.8+j*.45,39.55,.26,.24,.27,0xe5c136);
  }
  for(const side of [-1,1]){
    for(const offset of [5.6,11])for(let j=0;j<28;j++){
      if(j>=9&&j<=11)continue;
      box(-8+side*offset,5.615,43+j*2.72,5.25,.025,.1,edge);
    }
  }
  for(let j=0;j<=9;j++)box(11,5.615,5+j*2.8,5.2,.025,.1,edge);
  for(let i=1;i<=6;i++){
    const y=5.615+i*3.14;
    for(let j=0;j<22;j++)box(21.8,y,-30+j*2.8,5.2,.025,.1,edge);
    for(const x of [-17,-9])box(x,y+.12,9,.32,.24,38,0xe0a538);
    // Left-hand traffic: gold chevrons up, white down.
    for(const dir of [-1,1])for(const side of [-1,1]){
      const z=dir<0?31:-13;
      add(new T.BoxGeometry(.18,.024,1.5).rotateY(side*dir*.65),
        dir<0?0xf7bb39:edge,-13+dir*1.9-side*.42,y-(dir<0?3.14:0),z);
    }
    for(const z of [-8,0,8,16,24])
      add(new T.BoxGeometry(.12,.025,3.1).rotateX(Math.atan(3.14/38)),edge,-13,y-(z+10)*3.14/38,z);
  }
  // Archāus MLCP: narrow perforated cassettes staggered by column,
  // olive at the base, deep green at mid-height and pale blue at the sky.
  for(const s of [-1,1]){
    for(const side of [false,true]){
      const count=side?50:34,step=(side?78.4:51.6)/count;
      for(let j=0;j<count;j++){
        const u=(j-(count-1)/2)*step,shift=(j%3)*.49;
        for(let k=-1;k<12;k++){
          const lo=Math.max(0,k*1.57+shift),hi=Math.min(18.84,(k+1)*1.57+shift);
          if(hi-lo<.05)continue;
          const noise=((j*73+k*43+j*k*17+2000)%37)/37;
          const band=(lo+hi)/3.14+1.55*Math.sin(j*.29+s)+noise*3-1.5;
          const idx=band<3?0:band<6?3:band<9?6:9;
          box(side?s*25.93:u,8.6+(lo+hi)/2,side?u:s*39.28,
            side?.16:step-.032,hi-lo-.042,side?step-.032:.16,tones[idx+Math.floor(noise*3)]);
        }
      }
    }
    box(s*25.8,27.72,0,.38,.55,78.8,edge);
    box(0,27.72,s*39.2,52,.55,.38,edge);
  }
  // Glazed stair core and elevator overrun on the terminal side.
  for(let i=0;i<7;i++)box(-26.8,8.8+i*3.14,5,.25,.28,8.1,edge);
  box(-24,29.44,5,6,.32,8.6,edge);
}

// Landside reference: Wellington Airport, Departing from Wellington Airport,
// p. 4. Airside: NZIA 2017 Terminal South Extension photography.
// Local +Z faces the departures kerb. The apron is on the opposite side.
function wellingtonAirport(add,box){
  const glass=0x25475a,frame=0x343e43,edge=0xd4d7d4,metal=0x919b9c;
  box(0,2.45,0,141,4.9,82,0x788185);
  box(0,8.49,0,142,7.18,84,glass);
  box(0,12.28,0,144,.55,87,edge);
  // Low silver roof with longitudinal seams, set back behind the fascia.
  for(let i=-3;i<=3;i++){
    box(0,12.65,i*11.9,140,.34,11.78,metal);
    box(0,12.88,i*11.9,139,.16,.45,edge);
  }
  for(let i=-23;i<=23;i++){
    const x=i*3;
    box(x,8.52,42.08,2.94,6.92,.12,i%3?0x234152:0x325366);
    box(x+1.48,8.5,42.2,.1,7,.2,frame);
    box(x,2.5,41.2,2.9,4.7,.34,0x344851);
    box(x,8.55,-42.08,2.96,6.96,.13,[0x426677,0x527789,0x365a6b][Math.abs(i)%3]);
    box(x+1.48,8.55,-42.16,.085,7,.12,frame);
  }
  for(const y of [5.1,7.9,10.4,11.95]){
    box(0,y,42.26,142,.13,.25,frame);
    box(0,y,-42.21,142,.13,.24,frame);
  }
  for(const x of [0,28,56]){
    for(const y of [0,5.6]){
      box(x,y+1.6,42.52,9,3.2,.85,0x20282d);
      for(const k of [-3,-1,1,3]){
        box(x+k,y+1.42,42.99,1.92,2.76,.1,glass);
        box(x+k,y+1.15,43.06,1.9,.13,.05,metal);
      }
      box(x,y+3.23,43.04,9,.72,.16,0x20272e);
      for(const side of [-1,1])box(x+side*3.94,y+3.23,43.14,.5,.52,.08,0xe9ad2c);
    }
  }
  // Continuous glazed concourse with the alternating diagonal steelwork
  // visible above the service doors, instead of another departures kerb.
  box(0,4.87,-43.6,142,.45,5.5,metal);
  for(let i=-11;i<=11;i++){
    const x=i*6;
    box(x,2.32,-41.15,5.74,4.48,.4,i%4?0x7a8587:0x414d52);
    box(x,2.32,-44.4,.48,4.64,.48,edge);
    for(const sign of [-1,1])
      add(new T.BoxGeometry(.21,9.1,.26).rotateZ(sign*.704),0x414c50,x,8.55,-42.58);
  }
  box(0,12.12,-43.22,144,.56,3.5,edge);
  // South-west gate pier in its surveyed 0.408 rad frame.
  const a=.408-88.52*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  function pier(u,y,v,w,h,d,color,tilt=0){
    add(new T.BoxGeometry(w,h,d).rotateZ(tilt).rotateY(a),color,
      -96.85+c*u+s*v,y,-70.52+c*v-s*u);
  }
  pier(0,6.95,0,178,5.2,18,glass);
  pier(0,9.77,0,180,.52,19,edge);
  pier(0,4.22,0,178,.46,18.6,frame);
  for(let i=-14;i<=14;i++){
    const u=i*6;
    pier(u,2,0,.8,4,.8,metal);
    for(const side of [-1,1]){
      pier(u,6.95,side*9.1,.14,5.2,.18,frame);
      pier(u,6.95,side*9.22,.18,7.75,.18,frame,(i%2?1:-1)*.86);
    }
  }
  for(const u of [-62,-17,28]){
    pier(u,5.4,-14,3.8,3.3,10,edge);
    pier(u,5.5,-14,3.94,1.36,9.9,glass);
    pier(u,5.32,-21,3.55,3,6,metal);
    pier(u,5.3,-24,3.92,3.35,1,frame);
    pier(u,1.95,-19,.85,3.9,.85,metal);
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

// A single folded slab keeps the two roof slopes joined at the ridge.
function kelburnRoof(add,length,width,eaves,rise,color){
  const slab=new T.BoxGeometry(length,.32,width,1,1,2);
  const pos=slab.attributes.position;
  for(let i=0;i<pos.count;i++)
    pos.setY(i,pos.getY(i)+rise*(1-Math.abs(pos.getZ(i))/(width/2)));
  slab.computeVertexNormals();
  add(slab,color,0,eaves,0);
}

// Upland Road faces the west gable (-X). Keep the glass behind the timber portals.
function wellingtonCableCar(add,box){
  const glass=0x345665,red=0xc33225,trim=0xece1c9,wood=0xbc8050,steel=0x28383b;
  box(0,.52,0,29,1.04,13,0xbcb7a7);
  box(-14.18,4.12,0,.18,6.16,11.92,glass);
  for(const side of [-1,1]){
    box(0,4.12,side*6.08,28.2,6.16,.18,glass);
    box(0,7.24,side*6.15,30,.38,.52,steel);
    box(0,4.8,side*6.2,28.8,.12,.11,steel);
    for(let k=-5;k<=5;k++)box(k*2.8,4.15,side*6.28,.31,6.5,.36,wood);
  }
  const gable=new T.Shape();
  gable.moveTo(-6.2,0);gable.lineTo(0,3.42);gable.lineTo(6.2,0);
  add(new T.ShapeGeometry(gable).rotateY(-Math.PI/2),glass,-14.2,7.2,0);
  for(let k=-4;k<=4;k++){
    const height=9.65-Math.abs(k)*.82;
    box(-14.48,1+height/2,k*1.48,.46,height,.22,wood);
  }
  box(-14.55,4.55,0,.54,1.06,11.96,steel);
  box(-14.72,3.85,0,1.6,.18,6.6,wood);
  for(const z of [-1.46,1.46]){
    box(-14.43,2.35,z,.15,2.62,2.58,0x182f39);
    box(-14.56,2.35,z,.12,2.64,.09,trim);
  }
  kelburnRoof(add,30,13.4,7.22,3.62,0x526267);
  for(const z of [1.02,2.08])box(4,1.15,z,21,.16,.13,0x323636);
  box(4,2,1.55,14,1.6,3.55,red);
  box(4,3.66,1.55,14,1.8,3.5,glass);
  for(let i=0;i<8;i++)box(-3+i*2,3.68,1.55,.17,1.84,3.58,red);
  box(4,4.78,1.55,14.25,.42,3.78,red);
  box(4,2.67,1.55,14.1,.19,3.62,trim);
  for(const z of [.54,2.55])box(11.06,2.01,z,.22,.48,.54,0xffedba);
}

// Lambton Quay faces east. The concourse runs under the shops to the hillside.
// Local +Z is the street, +X points north.
function wellingtonLambtonStation(add,box){
  const stone=0xd5c8ac,steel=0x283940,red=0xab3028;
  box(0,.03,-21,6.4,.22,44,0xa49885);
  for(const side of [-1,1]){
    box(side*3,2.3,-21,.38,4.6,43,stone);
    for(let i=0;i<9;i++)box(side*2.74,2.3,-i*5,.24,4.5,.38,red);
    box(side*1.9,4.25,-20,.22,.12,40,0xffedc0);
  }
  box(0,4.55,-20,6.6,.42,42,steel);
  box(0,5.45,.65,7.4,1.65,1,red);
  box(0,4.58,1,7.8,.22,2.4,stone);
  for(let i=0;i<8;i++){
    const x=i%2?-1.45:1.45,z=-2.5-Math.floor(i/2)*5;
    box(x,7.8,z,2.84,6.2,4.93,0xb8aa93);
    if(i<2)box(x,8,.03,2.42,3.6,.16,0x354956);
  }
  box(0,11,-10,6.5,.4,21,steel);
  // The ticket gates leave a view through to the platform and tunnel.
  for(const x of [-2,0,2])box(x,.68,-18,.38,1.12,1.4,steel);
  box(0,3.48,-18,5.6,.75,.24,red);
  box(0,2.1,-42,5.8,4.2,.4,0x1b252a);
  for(const x of [-.53,.53])box(x,.32,-33,.13,.18,17,steel);
  for(const side of [-1,1])box(side*2,.32,-33,1.55,.36,17,stone);
}

// UTM centreline and structure limits © OpenStreetMap contributors (ODbL).
// Checked against Esri World Imagery z19, tiles 516667–516678 / 328266–328270.
// Keep the surveyed alignment underground too. The 12 m DEM is the surface,
// not the rail level under the ridge, motorway or Lambton buildings.
function wellingtonFunicular(options,station,material){
  const {toWorld,terrain,root,lotBeds}=options;
  const origin=station.position;
  const start=new T.Vector3(14.5,1.15,1.55).applyQuaternion(station.quaternion);
  const street=toWorld(-69.8,-248);
  const bottom=terrain(street.x,street.z)+.34-origin.y;
  const at=(x,z,height)=>{
    const p=toWorld(x,z);
    return new T.Vector3(p.x-origin.x,height,p.z-origin.z);
  };
  // Heights relative to the lower terminus. Transition gently out of each hall.
  const line=[start,...[
    [-662.3,-120.4,112],[-588.6,-138.3,96],[-533.3,-151.4,84],
    [-522.1,-154,81.6],[-434.6,-174.4,63],[-425.9,-177.1,61.1],
    [-415.3,-179.5,59],[-404.2,-182.1,56.8],[-398.8,-182.2,55.7],
    [-388.7,-184.8,53.6],[-279.7,-211.7,31],[-272.8,-213.5,29.5],
    [-222.8,-224.8,18.7],[-150.7,-240.5,3.5],[-134,-244,0],[-123.9,-246,0],[-122.5,-248.2,0]
  ].map(([x,z,h])=>at(x,z,bottom+h))];
  const parts=[],beds=[],steel=0x414b51,concrete=0x948e81;
  const cube=new T.BoxGeometry();
  function span(a,b,bridge,tunnel,branch=false,passing=false){
    const dir=b.clone().sub(a),length=dir.length(),yaw=Math.atan2(-dir.z,dir.x);
    const pitch=Math.asin(dir.y/length),mid=a.clone().lerp(b,.5);
    const frame=xform(mid.x,mid.y,mid.z,0,yaw,pitch);
    function box(x,y,z,w,h,d,color){
      const matrix=frame.clone().multiply(xform(x,y,z,0,0,0,w,h,d));
      parts.push([cube,color,matrix]);
    }
    const width=passing?6.6:3.9,offset=passing?1.25:0;
    if(!branch)box(0,-.46,offset,length,.48,width,bridge?steel:concrete);
    for(const s of [-1,1]){
      box(0,branch ? .025 : 0,s*.53,length+.02,.16,.13,0xa7adae);
      if(!branch&&!tunnel){
        box(0,.62,offset+s*(width/2-.05),length,.095,.09,steel);
        for(let x=-length/2;x<length/2;x+=3)box(x,.18,offset+s*(width/2-.05),.09,.94,.09,steel);
      }
    }
    if(tunnel)return;
    for(let x=.4-length/2;x<length/2;x+=1.15)box(x,-.15,offset,.22,.15,width-1.4,0x5b4940);
    if(branch)return;
    if(!bridge&&!passing){
      box(0,-3.68,0,length,6,3.65,0x847c6f);
    }
    if(bridge&&!passing){
      for(let x=7;x<length-2;x+=14){
        const p=a.clone().lerp(b,x/length);
        const base=terrain(origin.x+p.x,origin.z+p.z)-origin.y-3;
        if(p.y>base)parts.push([cube,concrete,xform(p.x,(base+p.y)/2-.4,p.z,0,yaw,0,1.2,p.y-base,3)]);
      }
    }
    // Recess only visible, above-ground track. Never cut the driving surface.
    const plane=new T.PlaneGeometry(length,width-.05).toNonIndexed();
    plane.rotateX(-Math.PI/2).translate(0,-.28,offset).applyMatrix4(frame);
    beds.push(plane);
  }
  for(let i=0;i<line.length-1;i++){
    span(line[i],line[i+1],[0,2,7,8].includes(i),[4,10,13,14,15,16].includes(i),false,i>=5&&i<=8);
  }
  const loop=[line[5],at(-425.2,-174.7,bottom+61.1),at(-414.8,-177.3,bottom+59),
    at(-403.3,-180,bottom+56.8),line[9]];
  for(let i=1;i<loop.length;i++)span(loop[i-1],loop[i],true,false,true);
  for(const [i,side] of [[4,1],[5,-1],[10,1],[11,-1],[13,1],[15,-1]]){
    const p=line[i],dir=line[i+side].clone().sub(p);
    const yaw=Math.atan2(-dir.z,dir.x),width=i===5?7:5;
    const frame=xform(p.x,p.y,p.z,0,yaw);
    for(const s of [-1,1])parts.push([cube,concrete,frame.clone().multiply(xform(0,1.8,s*width/2,0,0,0,2,6,.65))]);
    parts.push([cube,concrete,frame.clone().multiply(xform(0,4.65,0,0,0,0,2,.8,width+.7))]);
    parts.push([cube,0x171c20,frame.clone().multiply(xform(.7,2,0,0,0,0,.1,4.6,width-.6))]);
  }
  const mesh=new T.Mesh(mergeGeo(parts),material);
  mesh.name='Wellington Cable Car · Kelburn – Lambton';
  mesh.position.copy(origin);
  mesh.castShadow=mesh.receiveShadow=true;
  root.add(mesh);
  if(lotBeds&&options.landmarkTerrain){
    // Cable Car Lane is a covered passage. Sink the rendered hillside below
    // the floor, leaving the road and collision height field intact.
    const lane=toWorld(-101.5,-248.2);
    const floor=new T.PlaneGeometry(43,6).toNonIndexed();
    floor.rotateX(-Math.PI/2).rotateY(lane.yaw||0)
      .translate(lane.x-origin.x,bottom-.32,lane.z-origin.z);
    beds.push(floor);
    const bed=wellingtonLotBed(mesh,beds);
    const end=line.at(-1);
    bed.clearTree=(x,z)=>{
      const dx=x-origin.x;
      if(dx<0||dx>end.x||Math.abs(z-origin.z-end.z*dx/end.x)>10)return false;
      return line.some((b,i)=>{
        if(!i||[5,11,14,15,16,17].includes(i))return false;
        const a=line[i-1],t=(dx-a.x)/(b.x-a.x);
        return t>=0&&t<=1&&Math.abs(z-origin.z-a.z-t*(b.z-a.z))<6;
      });
    };
    lotBeds.push(bed);
  }
  cube.dispose();
  for(const g of beds)g.dispose();
}

function kelburnMuseum(add,box){
  const brick=0xa45139,cream=0xe9d6b3;
  box(0,2.5,0,21,9,13,brick);
  kelburnRoof(add,22,14,7.16,2.6,0x505c60);
  for(const side of [-1,1]){
    const end=new T.Shape();
    end.moveTo(-6.5,0);end.lineTo(0,2.42);end.lineTo(6.5,0);
    add(new T.ShapeGeometry(end).rotateY(Math.PI/2),brick,side*10.5,7,0);
    for(let k=-3;k<=3;k++){
      const x=k*2.86;
      box(x,2.24,side*6.58,2.18,3.8,.22,cream);
      box(x,2.24,side*6.73,1.92,3.52,.12,0x29414a);
      box(x,2.24,side*6.82,.09,3.54,.09,cream);
      box(x,3.08,side*6.83,1.98,.12,.08,cream);
    }
    box(0,6.58,side*6.54,21.2,.3,.36,cream);
  }
  box(0,4.35,7,10,.21,1.8,0x354345);
}

function kelburnEatery(add,box){
  box(0,.1,0,16,3.4,15,0xb39c80);
  box(0,3.43,0,15.8,3.26,14.8,0x385564);
  for(const side of [-1,1]){
    for(let k=-3;k<=3;k++){
      box(k*2.6,3.45,side*7.5,.16,3.4,.24,0xf3e7d0);
      box(side*8,3.45,k*2.36,.24,3.4,.16,0xf3e7d0);
    }
  }
  box(0,5.28,0,17.4,.5,16.6,0x343f40);
  box(0,5.75,0,12,.44,11,0x89948a);
  box(0,1.59,-8.8,14,.42,2.6,0xb48154);
  box(0,4.42,-8.6,13,.18,2.3,0xb54a32);
}


// Victoria University of Wellington, national map scenery (not additional POIs).
// Footprints and levels © OpenStreetMap contributors, ODbL. Cross-checked with
// maps/nz-detail-wellington.gz and https://www.wgtn.ac.nz/about/campuses-facilities/campuses
// Way, label, local UTM centre, storeys, facade, replaced city block, local XZ outline.
// Heights use estimated floor spacing. Gallery, music, sports and utility volumes
// are approximate where the map has no levels. Rutherford has a 12-storey tower.
const WELLINGTON_CAMPUS=[
  [25636381,"Law School Lecture Theatres",159,-743,1,"campus",[159,-743],[14.5,-10.3,-1.6,-17.2,-3.3,-16,-14.1,-7.9,-15.8,-6.7,-13.7,10.8,2.4,17.8,16.6,7.4]],
  [26127574,"Laby Building",-676,518,5,"campus",[-676,518],[-1.9,-24.4,14.7,-17.8,12.1,-10.3,14.3,-9.4,13.3,-6.8,11,-7.6,10.3,-6.1,9,-2.9,0,19.1,-4.2,17.4,-5.4,20.8,-13.1,17.6,-11.8,14.1,-16,12.5,-12.8,4.1]],
  [26127575,"Recreation Centre",-598,422,2,"sport",[-598,422],[-16.3,-22.8,-27.8,6.5,-8.9,13.9,-9.8,16.2,-4.4,18.3,-3.6,16.5,2.2,18.7,2.4,18.4,16.5,23.7,26.3,-1.8,22.5,-3.3,23.4,-5.5,15.7,-8.3,17.7,-13.4,9.3,-16.7,9.6,-17.4,2,-20.4,0.5,-16.4]],
  [26127578,"Student Union Building",-558,249,3,"campus",[-558,249],[47,5.1,45.9,1.8,45.5,2,42.2,-8.6,28.6,-3.8,26.1,-5.6,27.1,-7.1,-0.3,-25.7,-4.3,-20.1,-5.8,-17.9,-9,-24.1,-10.7,-23.3,-11.7,-22.7,-17.5,-19.7,-16.9,-18.6,-15.1,-19.6,-13.1,-15.1,-32.4,-4.5,-27.6,4.6,-31.1,6.5,-32.6,14,-29.8,18.9,-34.6,20.5,-30.3,25.6,-29.9,28.5,-29.5,32.1,-24,29.2,-21.2,32.3,-19.3,31.5,-18.6,33.1,-19.2,33.4,-18,38.9,-12.7,35.4,-13,34.7,-10.5,33.7,-11.3,31.9,0,25.9,1.9,24.9,-0.4,21,3.3,19.7,1.8,17.1,4.1,15.8,4.6,16.6,7.5,14.9,9.3,14,11.1,13,15.2,15.7,30.5,10.7]],
  [38031741,"Te Puni Village",-729,658,13,"hall",[-729,658],[36.7,-30.5,42.3,-28.4,43.3,-28,44.4,-27.6,45.7,-27.1,49.1,-25.7,38.4,1.6,28.5,27,16.8,22.5,20.8,12.1,17.8,11,14.3,9.6,13.3,9.2,9.6,7.8,5.5,6.3,-0.4,21.5,-3.1,20.4,-4.5,24,-6.3,23.3,-13.1,20.6,-11.4,16.2,-29.1,9.3,-37.3,30.2,-48.9,25.6,-33.9,-12.2,-10.7,-3.2,-9.1,-2.5,-7.8,-5.9,-4.3,-4.5,-4.5,-3.9,-4.1,-3.8,-1.8,-9.8,10.2,-5.1,9,-2.1,12.9,-0.6,16.6,0.7,20.1,-8.2,23.9,-6.8,25.4,-10.9,28.6,-9.7,28.4,-9.2,29,-8.9]],
  [38099461,"Alan MacDiarmid Building",-682,469,4,"glass",[-682,469],[28.3,-11.4,27.9,-10.6,30.3,-9.6,29.6,-7.7,31.5,-6.9,30.3,-3.5,33.9,-2,27.9,14.7,27,14.4,23.7,22.4,15.3,19,14.3,21.5,13.7,21.2,13.4,22.1,23.5,26.2,23.3,26.7,22.8,26.5,20.7,31.2,4.1,24.6,1.2,23.5,3.8,17,3.3,16.8,4.3,14.4,-17.7,6,-18,5.9,-19.1,5.4,-29.7,1.2,-30.7,0.8,-27.3,-7.1,-30,-8.1,-23.4,-24.6,-21.7,-23.9,-21.3,-23.8,-21,-24.4,-14,-21.5,-12.9,-24.4,-8.4,-22.6,-7.5,-24.6,-5.7,-23.9,-5.4,-24.5,17.7,-15.6,20.6,-14.5]],
  [38139366,"Easterfield Building",-672,307,7,"brick",[-672,307],[1,-30.4,9.3,-27.1,16.5,-23.9,20.1,-22.5,15.5,-9.9,-0.6,30.5,-1.5,30.2,-19,22.9,-19.9,22.5,-16.8,14.7,-9.9,-2.7,-8.4,-6.3,-5.3,-14.4]],
  [38139367,"Rankine Brown",-609,323,8,"campus",[-609,323],[-5,-40.3,-1.5,-39.1,4,-36.9,12.1,-33.8,24.9,-28.7,13,1,14.8,1.6,15.6,1.9,16.3,2.3,16.7,2.6,17.1,3,17.4,3.4,17.7,4,17.8,4.9,17.8,5.7,17.7,6.5,17.3,7.2,16.8,7.9,16,8.3,15.4,8.6,15.1,8.6,14.7,8.7,14.3,8.8,13.8,8.8,13.5,8.7,13.1,8.6,12.5,8.4,10.2,7.7,9.3,10.1,9.5,10.4,-0.5,37.7,-20.1,30.2,-19.9,29.6,-29.9,25.7,-30,26,-31.1,25.6,-30.6,24.4,-31,24.3,-15.3,-14.1,-6.9,-35.2]],
  [116699937,"Maclaurin Building",-677,361,2,"brick",[-677,361],[6.4,21.7,7,20.2,-13.6,12.3,-17,10.9,-16.7,10.2,-14.9,5.6,-19.6,3.7,-21.1,7.7,-35.1,2.4,-34.9,2,-35.2,1.2,-34.2,-1.1,-32.8,-4.5,-29.8,-3.3,-31.7,-8,-27.6,-17.8,-25.3,-23.6,-23.2,-24.5,-20.7,-25.5,-17.1,-23.8,0.7,-16.7,1.2,-17.8,35.4,-4.4,36.2,-2.4,34.1,3,31.2,10.2,29.7,10.8,28.8,10.4,26.8,15.4,15.7,10.6,10.4,23.4]],
  [116816414,"Central Services Building",-644,524,2,"campus",[-644,524],[7.9,-22.8,5.2,-23.2,3.3,-23.4,1.7,-23.3,0.7,-23.1,0,-22.6,-0.6,-21.9,-0.9,-21.1,-1,-20.4,-1,-19.8,-0.9,-19.2,-0.7,-18.7,-0.3,-18.3,0.2,-17.8,0.8,-17.6,1.6,-17.4,2.2,-17.3,2.8,-17.4,3.2,-17.5,3.4,-17.7,6.7,-13.8,4.7,-9.2,4.6,-9,5.3,-8.6,6.7,-7.9,7.6,-7.1,8.4,-6,9.1,-4.7,9.5,-3.2,9.6,-2.1,9.6,-0.6,8.9,1,8.3,2.2,7.1,3.4,5.7,4.3,3.8,4.9,2.2,5.1,0.7,4.7,-0.7,4.1,-2.1,3.1,-3.2,1.7,-4,0.4,-4.4,-1,-4.5,-2,-4.4,-2.8,-4.3,-3.6,-3.8,-4.7,-18.4,-10.7,-21.7,-12.1,-23,-8.9,-20.6,-7.9,-20.8,-7.3,-20.2,-7.1,-24.5,4.5,-17,7.5,-16.6,6.4,-16.2,7.4,-15.7,8.2,-15,9.4,-14.2,10.4,-13.5,11.3,-12.6,12.3,-11.4,13.5,-10.2,14.5,-8.8,15.5,-7.2,16.4,-5.4,17.3,-3.8,17.9,-0.8,18.6,2,18.9,4.6,18.9,7.8,18.4,10.2,17.7,12.9,16.5,14.9,15.2,16.8,13.9,18.1,12.7,19.8,10.8,21.5,8.1,22.7,5.5,23.5,2.7,23.9,0,24,-2.9,23.8,-5.2,23.1,-8.2,22.2,-10.7,20.8,-13.4,19.4,-15.4,17.3,-17.6,15.4,-19.2,13,-20.8,10.7,-21.9]],
  [179080381,"Boyd Wilson Arena",-591,592,1,"sport",[-591,592],[-1.9,25.7,-11.1,16.3,-9.6,15,-15.6,8.8,-17.5,10.7,-21.2,6.9,-19.4,5.1,-23,1.6,-1,-19.3,-3.4,-21.7,1.4,-26.2,14.9,-12.8,11.8,-9.9,14.2,-7.6,7.4,-0.5,8.5,0.6,5.6,3.2,7.7,5.2,6,13.6,2.9,16.5,5,18.7]],
  [179080382,"Hugh Mackenzie Building",-707,177,3,"campus",[-707,177],[-4,13.5,-6.6,12.4,-8.2,8.8,-9.3,9.2,-11,5,-10.2,4.7,-13.5,-2.5,-15.1,-1.7,-16.6,-4.9,-17.8,-7.7,-12.3,-10.2,-11.8,-9.2,-8.5,-10.3,-7.5,-10.5,-5.2,-11.1,-3.5,-11.4,-1.4,-11.5,-1.1,-12.7,-0.9,-13.5,1.9,-14.5,2.5,-12.8,2.9,-11.6,4.6,-11.5,6.5,-11.3,9.1,-10.8,10.5,-10.3,12.7,-9.5,11.4,-6,13.1,-5.4,14.9,-4.7,18.4,-3.3,16.9,0.8,16.3,1.1,15.8,0.9,13.8,6,13,8.1,16.2,9.4,15.2,11.7,12,20]],
  [179080384,"New Kirk Building",-655,245,7,"campus",[-655,245],[-2.5,30.3,6.1,8.7,6.4,8.7,10.2,9.2,10.9,2.2,13.9,-4.9,13,-5.2,12.2,-5.5,16.6,-17.9,19.1,-24.3,14.8,-26.1,12.1,-27.1,4.8,-30.1,-0.4,-32.3,-10.6,-6.4,-12,-2.8,-13.7,1.5,-21.9,22,-22.1,22.6,-21.7,22.8,-3.3,30]],
  [179080385,"Kirk Wing",-621,239,3,"campus",[-621,239],[-23.1,8.2,-20.1,1.1,-21,0.8,-21.8,0.5,-17.4,-11.9,-15,-11.6,13.4,-8.9,22.3,-8.1,21.9,-4.1,21.7,-2.5,21.3,1.1,20.9,4.3,21.4,5.1,20,5.8,20.5,6.7,22.2,10,21.3,12.5,18.2,12.3,6.7,11.2,6.9,8.9,-8.5,7.5,-8.6,9.7,-10.3,9.5]],
  [179080386,"Murphy Building",-697,208,3,"campus",[-693,211],[7.5,21.1,7.3,21.7,6.7,21.4,6.2,20.1,5.1,20.9,5.1,21.7,-7.3,16.9,-5.2,11.8,0.8,14.4,3.1,13.2,9.7,-3.9,8.6,-6.3,-8.6,-13,-10.4,-12.4,-14.1,-13.9,-14,-17.5,2,-11,7.9,-8.7,9.6,-13.2,13.6,-15.6,22.4,-12.3,24.1,-8.1,20.7,0.7,16.5,2.4,16,2.2,14.1,7,12.9,10.4,8.3,21.4]],
  [179080390,"Robert Stout Building",-630,174,5,"brick",[-630,174],[0.7,15.8,-1.1,15,-5.3,13.3,-7.1,12.7,-12.1,10.6,-5.4,-5.7,-4.9,-5.5,-1.2,-15.1,10.7,-10.3,11.2,-10.1,6,2.5,1.3,14.5]],
  [190558055,"Education House",-239,551,7,"hall",[-239,551],[13.3,-8,-3.6,-15.2,-8.3,-9.8,-12.4,0.3,-12.7,7.4,4.2,14.3,8.9,8.4,12.4,-0.9]],
  [251420391,"Adam Art Gallery",-585,248,3,"campus",[-590,244],[11.9,-18.6,10.1,-17.6,-1.4,-11.3,-4.7,-9.5,-8.1,-7.6,-9.3,-7.5,-10.6,-7.3,-11.7,-7,-11.6,-7.6,-14.7,-7.9,-15.1,-4.7,-14.6,-3.9,-16,-3.2,-15.5,-2.3,-13.8,1,-12.6,2.9,-13.8,14.6,-10.9,14.8,-8.2,15.1,-8.1,16.9,-5.9,16.8,-5.6,15,-4.1,7.5,-0.6,5.6,-5.4,-3.5,13.9,-14.1]],
  [252032254,"The Hub",-648,324,3,"glass",[-648,324],[-8.5,-26.9,-24.6,13.5,-25.5,13.2,-27.8,19.2,6.4,32.6,6.8,31.2,9.2,25.4,8.9,25.3,9,25,7.9,24.6,8.4,23.4,8,23.3,23.7,-15.1,20.4,-16.3,16.9,-17.5,19,-23.3,-3.6,-32,-5.4,-27.4,-6.7,-27.9,-7.4,-26.5]],
  [252032262,"New Zealand School of Music",-755,556,2,"campus",[-755,556],[-13.3,-25.5,-13.1,-18,-12.2,-18,-14.2,-15.9,-14.2,-15.6,-11.9,-13.5,-11.8,-12.3,-16,-12.2,-15.9,-8.1,-12,-8.2,-12,-7.2,-16.7,-7.1,-16.1,14.7,-8.9,14.5,-8.8,19.1,-8.6,26.5,5.7,26.1,5.6,22.9,17.4,22.6,17.3,21.2,17.9,21.2,17.8,18.2,17.3,18.2,17.3,15.4,17.8,15.4,17.7,12.4,17.2,12.4,17.1,10.7,12.3,10.8,12.2,7.7,14.5,5.6,14,-11.7,13.5,-11.6,12,-13.1,11.9,-16.1,12.3,-16.1,12.3,-18.7,11.8,-18.7,11.8,-20.2,10.8,-20.2,3.2,-19.9,-4.7,-19.7,-4.9,-25.7]],
  [252032268,"Studio 77",-865,677,1,"campus",[-865,677],[-12.2,-11.2,-14.3,-0.9,-16.1,7.5,-14.8,7.8,-9,9,-9.3,10.6,-4.3,11.7,-4,9.9,8.9,12.6,11.2,1.9,13.3,2.3,14.4,-2.9,12.2,-3.4,14.8,-3.1,15.8,-8.2,5.7,-10.4,5.1,-7.6,-4.5,-9.6]],
  [252565363,"Victoria Pasifika House",-450,275,2,"house",[-450,275],[-5,-7.2,-7.8,2.6,-5.9,3.2,-6.5,5.4,-1.7,6.9,-1.1,4.5,2.5,5.6,2.5,5.3,5.1,6.1,7.5,-2.4,5.1,-3.1,5.5,-4.2,-0.6,-5.9,-0.3,-6.8,-4,-7.8,-4.3,-7]],
  [260839989,"von Zelditz Service Building",-734,169,1,"campus",[-734,169],[-7.2,1.6,-6.4,-3.6,-1.9,-6.8,3.1,-5.8,4.2,-6.8,7.2,-2.2,5.7,-1.4,6.1,-0.9,5.1,3.8,0.8,6.8,-4.4,6,-6,3.5]],
  [261307003,"Katharine Jermyn Hall",-186,-71,15,"hall",[-186,-71],[-7.5,-17.7,-17.6,7.9,8.1,17.9,18.2,-7.8]],
  [580012397,"Te Toki A Rata Building",-715,438,4,"glass",[-715,438],[0.4,-75.7,-1.2,-72,-8.2,-54,-7,-26,-6.8,-20.7,-6.3,-20.5,-6.6,-18.9,-8.4,-11.5,-8.7,-10,-11.9,-8.1,-17.7,-4.3,-18.9,-3.5,-19.9,4.1,-18.3,4.5,-19.6,10.1,-21,9.8,-21.8,13.6,-20.4,13.9,-21,16.7,-22.3,16.4,-23.3,17.8,-23.8,19.9,-23,20.1,-21.9,20.3,-23.4,27,-25.2,26.3,-25.9,29.7,-26,30.3,-24,30.8,-24.9,34.4,-26.9,34,-28,39.4,-26.1,39.8,-27.5,46.5,-29.5,46.1,-31.4,55,-29.5,55.5,-31.7,64.7,-19.1,67.2,-19.4,68.9,-14.3,70,-12.7,63.1,-11.4,57.7,-6.6,38.6,2.9,2.7,2.7,-2.9,2.5,-6.8,4.7,-15.2,5.1,-18.1,7.8,-19.9,8.7,-20.4,9.6,-21,9.8,-21.7,11.4,-29.3,9.4,-29.7,11,-36.6,13,-36.2,14.6,-43.8,12.7,-44.3,13,-45.8,14.9,-54.5,45.3,-42.9,46.3,-45.5,47,-47.2,47.4,-47.1,47.8,-48.2,46.8,-48.5,48.8,-53.5,48.4,-53.6,44.4,-55.3,45,-56.8,24.4,-64.7,21,-66.1,21.3,-66.8,17.7,-68.2,17.9,-68.9,16.9,-69.3,2.9,-74.6]],
  [594461934,"Boulcott Hall",-193,122,14,"hall",[-193,122],[-8.2,-13.2,-4.2,5.8,8.1,12.6,14.7,-5.1]],
  [596352926,"Joan Stevens Hall",-174,-310,12,"hall",[-174,-310],[-0.2,-15.5,-11,-9.4,-14.1,3,-8.3,13,1.1,15.6,11.7,9.5,15,-2.3,9.1,-12.9]],
  [627676675,"Malaghan Institute of Medical Research",-651,515,3,"campus",[-651,515],[-11.4,-1.7,3.2,4.3,2.7,5.4,3.6,5.8,3.7,5.5,6.3,6.6,6.7,5.8,9.6,7,12.3,0.4,11.6,0,11.7,-0.2,7.2,-2.1,6.4,0,-9.5,-6.5]],
  [627919945,"Old Kirk Building",-625,257,3,"brick",[-625,257],[-19.1,-9.8,-19.8,-2.8,-23.6,-3.3,-24.7,8,-23.2,8.1,0.6,10.5,23.3,12.7,25.3,-5.5,22.2,-5.7,10.7,-6.8,10.9,-9.1,-4.5,-10.5,-4.6,-8.3,-6.3,-8.5]],
  [641155810,"Maru",-619,454,2,"campus",[-619,454],[-1.7,-19.1,13.8,-13,1.2,18.8,1.1,19.2,-2.4,17.8,-9.1,15.2,-11.6,14.2,-14.5,13]],
  [650804426,"Reception",-623,184,2,"campus",[-623,184],[-1,-7.5,5.1,-7.1,4.5,5.4,1.8,5.2,1.7,6.7,1.5,8.3,-1,8,-3.6,8,-3.5,6.3,-3.4,4.7,-5.7,4.5]],
  [650812933,"Va‘aomanū Pasifika",-630,62,2,"house",[-630,62],[9.2,-2.6,-4.7,-8,-7.7,-1.1,-4.7,0.1,-5.6,2.4,5.2,6.9,5.6,5.8,5.9,5.7,6.3,5.5,6.7,4.9,6.9,4.4,6.9,3.8,6.8,3.3,6.7,3.1]],
  [650813867,"Victoria University Anglican Chaplaincy",-637,71,2,"house",[-637,71],[11.8,-0.8,-1,-7,-1.6,-5.6,-11.4,-10,-14.1,-4.4,-15.6,-1.4,7,9.4,8,7.2,10.8,8.6,13.7,2.1,11,0.8]],
  [650813948,"KP10",-639,84,2,"house",[-639,84],[5.4,8.7,8.1,2.8,8.5,3,9.7,0.5,6.1,-1.2,6.7,-2.5,-1.2,-6.4,-1.8,-5,-5.6,-6.8,-7.5,-3,-8.9,-3.7,-11,0.5]],
  [650814409,"KP14",-652,95,2,"house",[-652,95],[8.2,10.5,8.3,10.3,8.7,10.4,8.3,11.4,16.1,14.6,18.3,9.3,12,6.8,11.4,8.3,10,7.7,9.2,9.4,8.8,9.3,9.7,7.2,10.6,7.6,13.6,0.2,10.9,-0.9,11,-1.2,9.9,-1.6,10.1,-1.9,7,-3.1,6.9,-2.8,2.3,-4.7,3.1,-6.6,-0.8,-8.2,-1.1,-7.6,-3.9,-8.7,-6.9,-1.6,-8.5,-2.2,-6.2,-7.8,-10.9,-9.7,-9.7,-12.6,-16.5,-15.4,-22.1,-1.8,-10.5,2.9,-10.3,2.6,-7.4,3.8,-7.5,4.1]],
  [650814788,"KP16",-652,109,2,"house",[-652,109],[-7.3,3.9,3.3,8,4,6.2,6.3,7.1,8.8,0.8,6.5,-0.1,6.9,-0.5,7.8,-0.9,6.7,-3.8,5.5,-3.3,5.1,-3.4,-3.1,-6.7,-3.6,-5.5,-6,-6.5,-7.2,-6.5,-9,-2.1,-6.6,-1.1,-6.5,-1.5,-5.3,-1.1]],
  [650815016,"KP18",-657,121,2,"house",[-657,121],[-7.1,3.9,3.5,8.1,7,-0.8,8.2,-1.3,7,-4,6,-3.5,2.6,-4.9,2.9,-5.6,1.3,-6.2,1,-5.5,-2.8,-7,-3,-6.4,-5.8,-7.6,-6.9,-4.9,-4.8,-4,-4.5,-4.6,-3.8,-4.3]],
  [650816795,"KP20",-661,134,2,"house",[-661,134],[-8.9,1.9,3.6,6.7,3.7,6.4,5.3,7,7.9,0.2,7.6,-0.4,8.1,-1.7,7.7,-3,6.1,-3.7,5,-3.2,-5.4,-7.1]],
  [749369183,"FT73",-819,694,2,"house",[-819,694],[-7.4,2.8,-5.4,-6.3,7.7,-3.4,7.5,-2.6,8.2,-2.4,7.5,0.7,6.8,0.6,6.7,1.1,7.3,1.2,6.6,4.3,5.9,4.2,5.7,5.1,2.1,4.3,1.9,5.2,-1.1,4.5,-0.9,3.6,-4.1,2.9,-4.2,3.5]],
  [749369184,"FT75",-817,685,2,"house",[-817,685],[-5.2,-4.8,-5.7,-2.4,-7.5,-2.8,-8.1,-0.1,-6,0.4,-6.4,2.2,1.4,4,1.4,4.3,4.4,4.9,4.5,4.5,5.6,4.7,5.8,3.7,6.3,3.8,6.5,2.6,7.4,2.8,8.1,-0.6,7.5,-0.7,7.8,-1.8]],
  [749369185,"FT81",-810,667,2,"house",[-810,667],[8.6,-3.1,-1.2,-5,-1.3,-4.6,-6.5,-5.6,-8.3,2.8,-3,3.8,-3.1,4.1,6.2,6,6.6,4,6.3,3.9,6.6,2,7,2.1,7.1,1.2,7.6,1.3]],
  [749369186,"FT83",-809,652,2,"house",[-809,652],[14.7,-2.9,11.2,-3.7,-9.2,-8.1,-9.3,-7.8,-10.7,-8.1,-11.1,-6.4,-12.7,-6.8,-13.7,-2,-11.9,-1.6,-12.8,2.7,-11,3,-11.1,3.4,-10.5,3.6,-10.8,4.5,12.2,8.9]],
  [749369187,"FT85",-800,639,1,"house",[-800,639],[10.3,-3.6,-8.4,-7.2,-8.9,-4.7,-10.8,-5.1,-11.9,0.4,-10.5,0.7,-11.1,3.3,9.8,7.3,10,6.4,10.9,6.5,11.5,3.4,10.6,3.2,10.7,2.3,10.8,0.9,9.5,0.6]],
  [749369195,"KP93",-869,640,2,"house",[-869,640],[-1.4,6.5,-6.4,5.5,-5.4,0.9,-4.6,1,-3.1,-6.8,-2.7,-6.8,-2.5,-7.9,1.5,-7.1,2.3,-6.9,2.4,-7.1,7.2,-6.2,4.7,6.6,-1.2,5.4]],
  [749369199,"FT65",-838,738,1,"house",[-838,738],[7.5,6.7,-10.8,-1.3,-8.5,-6.6,-3.3,-4.4,-3.2,-4.6,8.9,0.6,7.2,4.5,8.3,4.9]],
  [752299350,"Faculty of Architecture & Design",-26,1010,3,"glass",[-26,1010],[24.5,27.3,40.7,-13.2,39.6,-13.7,9.8,-25.6,9.9,-25.9,3.5,-28.4,3.4,-28.2,3,-28.4,-1.9,-30.4,-19.9,-37.7,-24.8,-25.6,-20.8,-23.9,-21.5,-21.9,-20.3,-21.4,-20.5,-21,-24.5,-22.7,-39.5,14.6,-35.1,16.4,-35.2,16.6,-25.3,19.3,1.9,30,6.4,18.9]],
  [764886073,"Victoria House",-425,428,2,"hall",[-425,428],[8.4,0.8,10.6,-5.1,8.1,-6.1,9.3,-9.1,6.6,-10.2,4.7,-5.4,-8,-10.3,-10.3,6.6,-9.2,7,-9.7,8.3,-1.9,11.2,-1.5,10.1,0.1,10.7,4.5,-0.7]],
  [767977731,"KP24",-671,158,2,"house",[-671,158],[-12.2,0.2,8.1,8.3,8.3,7.8,9,8.1,10.4,4.7,9.6,4.4,9.9,3.8,10.6,4.1,11.9,0.9,11.2,0.6,11.5,-0.2,-8.1,-8,-8.7,-8.3]],
  [767977732,"KP22",-666,148,2,"house",[-666,148],[-12.6,1,7.4,8.8,7.6,8.1,8.4,8.4,10.2,3.8,9.4,3.5,9.7,2.6,5.8,1.1,6.9,-1.8,-0.9,-4.8,-0.6,-5.6,-5.6,-7.5,-5.8,-7,-9,-8.2,-10.2,-5]],
  [768705947,"WR3",-528,353,2,"house",[-528,353],[-1.7,-5.4,-5.5,-6.9,-5.9,-5.7,-6.2,-5.9,-6.9,-4.3,-6.5,-4.2,-8.9,1.9,1.6,6,2.9,6.7,3,6.5,4.9,7.2,8.7,-2.5,-1.2,-6.4]],
  [768706520,"WR15 A",-559,441,3,"house",[-559,441],[-8.1,6.8,0.9,12.4,11.8,-5.1,5.8,-8.6,2.3,-10.7,1.4,-9.2,-1.2,-10.8,-3.7,-6.8,-1,-5.2,-5,1.3,-7.6,-0.3,-10,3.5,-7.2,5.3]],
  [768706521,"WR15 B",-573,462,3,"house",[-573,462],[11.8,-4.3,3.1,-10.2,2,-8.6,-0.7,-10.5,-3.3,-6.7,-0.6,-4.9,-4.8,1.3,-7.5,-0.5,-10.1,3.3,-7.4,5.1,-8.3,6.5,0.5,12.4]],
  [768706522,"WR15 C",-578,489,3,"house",[-578,489],[6.6,-10.7,7,9.5,6.3,9.6,-3.7,9.8,-3.8,8.1,-7.1,8.1,-7.2,3.6,-3.9,3.6,-4.1,-4.1,-7.4,-4,-7.5,-8.5,-4.2,-8.6,-4.3,-10.5]],
  [769561212,"WR16",-581,400,2,"house",[-581,400],[-5.9,-9.2,-9.1,-1.5,-4.4,0.4,-4.9,1.6,-3.7,2.1,-4.3,3.8,-4.5,4.3,-0.6,5.9,-0.4,5.3,-0.2,4.8,4.9,6.8,5.3,5.7,7.3,6.1,7.7,5.8,7.9,5.5,8.4,5.4,9,3.7,8.8,3,10.4,-1.3,8.9,-2,9.1,-2.6,3.1,-4.8,3,-4.3,-0.7,-5.7,-0.6,-6,-3,-7,-2.7,-7.9]],
  [769561213,"Occupational Health",-589,383,2,"house",[-589,383],[-2.6,-6.9,7.3,-3.1,7.2,-2.8,9.8,-1.8,8.2,2.2,6.2,8.2,3.9,7.3,3.7,7.9,-2.9,5.4,-2.7,4.7,-6.8,3.2,-6.7,2.8,-9,1.9,-8,-0.7,-8.4,-0.8,-7.8,-2.3,-7.3,-3.7,-6.9,-3.5,-5.9,-6.2,-3.3,-5.2]],
  [770785696,"FT94",-745,590,2,"house",[-745,590],[5,-5,-8.2,-4.2,-7.9,0.9,-5.2,0.7,-5,5.3,-4,5.3,-4,5.6,6.9,4.9,6.8,3.8,7.6,3.1,7.5,1.1,6.6,0.5,6.6,-0.5,6.3,-0.5,6,-4.7,5,-4.6]],
  [770785697,"FT92",-738,605,2,"house",[-738,605],[-7.3,-7.4,3.6,-5.6,3.8,-6.8,6.6,-6.4,6.5,-5.7,7.2,-4.4,7.1,-3.5,8,-3.3,7.3,0.7,8.2,1.9,7.5,6.4,7.2,6.3,7.1,6.7,5.8,6.4,5.6,7.6,1.1,6.8,1,7.5,-1.5,7.1,-1.4,6.3,-6.9,5.4,-6.2,1.7,-7.9,1.4,-7.6,-1,-8.8,-1.2,-7.8,-6.9,-7.4,-6.9]],
  [916483909,"Murphy Tower",-701,209,11,"campus",[-701,209],[-6.4,-13.4,-13.5,4.2,-12.9,6,-1.2,10.8,4.8,13.4,7.1,12.2,13.7,-4.9,12.6,-7.3,-4.6,-14]],
  [918607491,"Von Zedlitz Building",-677,173,10,"campus",[-677,173],[-6.6,-11.9,-11.6,0.7,-13.1,4.8,-13.7,5.1,-12.9,7.3,-12,7.3,4.1,13.6,4.7,14.3,6.8,13.4,6.6,12.6,13.4,-3.9,14.1,-4.1,13.1,-6.5,12,-6.1,-4,-12.8,-4.6,-13.7,-6.9,-12.6]],
  [964836266,"Stafford House",-122,-687,14,"hall",[-122,-687],[20.2,-4.8,-19,-10,-20.9,4.4,18.3,9.6]],
  [984807659,"Cotton Building",-635,414,5,"campus",[-635,414],[2.3,-30.9,7,-43.5,11.7,-41.6,11.9,-42.2,11.4,-42.4,12.5,-45.3,20.3,-42.3,19.1,-39.4,18.5,-39.7,18.3,-39.1,23.2,-37.1,23.9,-36.9,13.3,-10.7,14.9,-9.9,13.7,-7.3,12.2,-8,-0.6,24.2,0,24.4,0.4,25.3,-0.2,27,-1.1,27.5,-1.8,27.3,-9.7,47.2,-18.7,43.6,-26.4,40.5,-18.7,20.7,-17.4,17.6,-4.4,-14.3,-3.5,-16.6]],
  [1159101734,"Rutherford House",232,-854,3,"glass",[232,-855],[5.5,-42,17.9,-33,18.9,-34.1,30.3,-26,29.4,-24.6,30.3,-24,26.2,-14.4,22.1,-4.7,8.7,22.6,6,20.7,-6.1,50.5,-17,35.6,-20.1,31.3,-23.1,33.5,-49.8,-2.9,-49.6,-3,-51.5,-5.5,-37.9,-15.5,-38.3,-16,-35.1,-18.4,-20.5,-29.2,-17.7,-27.4,-7.4,-35.3,-5.8,-37.4,-5.2,-37,-3.5,-38.2]],
];
// West bank above the mini-roundabout. Local NZ detail outlines, LINZ
// Wellington City 2025 DEM/DSM centre samples (NZVD2016) and Esri World
// Imagery z19. Only the four timber units have street-level photo coverage
// here (July 2026). Other wall finishes and window layouts are approximate.
// x, z, ground, ridge, roof tint, footprint relative to centre
const KELBURN_HOUSES=[
  [-763,302,114.5,120.9,0x92918b,[-10.2,-7.5,-12.8,2.7,2.3,6.6,2,7.8,9.2,9.7,11.1,2,8.2,1.2,9,-1.7,6.2,-2.4,6.8,-5.1,0.3,-6.8,0.4,-7.3,-5.8,-8.9,-5.6,-9.7,-10,-10.8,-10.7,-7.6]],
  [-770,316,118.9,128.1,0x658277,[-5.1,-6.1,-6.6,-0.2,-6.5,3.2,4,6.3,5.2,1.6,4.3,1.4,4.7,-0.1,7.8,-1.1,7.2,-2.2]],
  [-750,324,114.8,122.7,0x50493f,[3.5,4.6,-4.9,3.15,-4.6,1.8,-5.8,1.7,-5.3,-1.2,-4.3,-1,-3.9,-3.7,5.7,-2.8,5.3,0,4.2,-0.1]],
  [-750,332,113.7,121.8,0x50493f,[3.5,4.6,3.9,1.3,4.6,1.4,5.1,-1.5,4.4,-1.5,4.6,-3.2,-4.2,-4.73,-5.5,3.05]],
  [-768,335,121.1,127.2,0xdededa,[4.6,10.9,9,-3.3,8.2,-3.5,9.7,-8.6,-2.4,-12.8,-3,-10.7,-5.4,-11.1,-7.6,-4.3,-5.5,-3.6,-8.5,8.8,-6.5,9.6,-4.7,8.6,-3.5,8.9,-3.9,10,-2.5,10.6,-1.9,8.9,-1.1,9.2,-1.5,10.1,0,10.5,-0.3,11.7,3.3,12.9]],
  [-750,340,112.2,120.3,0x50493f,[3.4,4.59,5.1,-1.9,4.3,-1.9,4.5,-3.22,-4.4,-4.76,-5.7,3.01]],
  [-750,348,110.5,119.3,0x50493f,[4.6,-3.2,-4.2,-4.73,-5.6,2.1,0.8,3.2,0.6,4.1,3.8,4.8]],
  [-769,362,115.4,123.8,0x67717a,[-11.3,2.5,-2.8,4.9,-2.5,5.5,7.2,7.4,9.2,3.6,8.4,2.3,7.2,1.9,8.7,-2,6.8,-4.6,5.2,-3.6,-2.9,-6.6,-3.1,-5.8,-8.5,-7]],
  [-755,381,110.8,120.3,0x92999b,[4.1,7,-9.1,3.6,-7.5,-2.9,-5.3,-2.3,-4.2,-6.7,-3,-6.5,-2.8,-7,0.5,-6.2,0.3,-5.5,6,-4.7,5.8,-4.1,8.6,-3,6.1,6.7,4.4,6.2]],
  [-761,394,116.7,122.4,0x504d50,[10,-2,7.7,7,-8.2,2.8,-7.5,0.1,-8.7,-0.2,-8.3,-2,-9.4,-2.2,-8.2,-6.6]],
  [-762,405,118.7,124.5,0x514e51,[-7.4,-6.8,9.8,-2.5,7.7,6.3,-7.5,2.7,-6.9,-0.1,-8.8,-0.6,-8.5,-2,-9.7,-2.3,-9,-4.8,-7.9,-4.5]],
  [-774,412,121.2,128.5,0x708974,[-9.4,3.7,4.9,7.4,5.9,3.7,6.9,3.8,7.4,1.8,6.1,1.4,7.2,-2.7,-5.8,-6.5,-6.7,-2.9,-7.7,-3.2]],
  [-774,426,117.3,125.9,0xe0e5e5,[-4.1,-5.8,-5.4,-1.2,-7.6,-1.7,-8.8,3.1,3.4,6.5,3.7,5.4,4.6,5.8,5,3.1,8,3.8,9.5,-2.5]],
  [-774,439,117.8,126.8,0xb48970,[-3.5,-6.4,3.1,-4.7,5,-5.7,7.1,-3.2,3.4,8.5,-8.3,5.1,-6.2,-2.8,-4.5,-2.8]],
  [-777,453,120.8,127.8,0xdcdedb,[-5.7,-6.7,2.9,-4.2,5,-5.5,6.8,-2.1,5.1,3.1,6,3.3,4.5,8.5,-9,4.9]],
  [-779,468,122.1,129.3,0xba8057,[-5.6,-7.1,6.9,-4.1,5.1,4.7,0.8,3.8,-0.5,5.4,-8.1,3.5]]
];
function kelburnHouse([x,z,ground,ridge,roof,coords]){
  const terrace=x===-750;
  const plan=[];
  for(let i=0;i<coords.length;i+=2)plan.push([coords[i],coords[i+1]]);
  const height=ridge-ground;
  const rise=terrace?2.05:Math.min(2.4,height*.27);
  const eave=height-rise,levels=terrace?2:Math.max(1,Math.round(eave/3));
  return {n:'Kelburn hillside · '+x+','+z,x,z,datumY:ground,
    // The middle unit exists only in the national detail pack.
    blocks:terrace&&z===332?[]:[[x,z]],detailBlocks:[[x,z]],model(add){
      wellingtonFootprint(add,plan,-7,0,terrace?0x553c32:0x85817a);
      wellingtonFootprint(add,plan,0,eave,terrace?0x624434:0xcac4b6);
      wellingtonGable(plan,eave,add,roof,rise,terrace?[.985,.172]:null);
      const winding=T.ShapeUtils.isClockWise(plan.map(p=>new T.Vector2(...p)));
      for(let i=0;i<plan.length;i++){
        let a=plan[i],b=plan[(i+1)%plan.length];
        if(!winding)[a,b]=[b,a];
        const dx=b[0]-a[0],dz=b[1]-a[1],w=Math.hypot(dx,dz);
        if(w<2.7)continue;
        const {slab}=stoutFront(add,Math.atan2(-dz,dx),...a);
        if(terrace&&Math.abs(dz/w)<.5)continue;
        slab(w/2,eave-.08,.07,w,.16,.22,terrace?0xb3a289:0xe0ded3);
        if(terrace&&dz/w>-.75)continue;
        const bays=terrace?Math.max(1,Math.round(w/3.8)):Math.round(w/3.3);
        for(let k=0;k<bays;k++){
          const u=w*(k+.5)/bays,pane=w/bays*(terrace?.81:.52);
          for(let j=0;j<levels;j++){
            const y=(j+.55)*eave/levels,h=eave/levels*(terrace?.7:.51);
            const depth=terrace&&j===1?.42:.08;
            slab(u,y,depth/2,pane+.19,h+.2,depth,terrace?0x402d24:0xeee9dc);
            slab(u,y,depth+.025,pane,h,.06,terrace?0x485354:0x465762);
            slab(u,y,depth+.07,.07,h,.07,terrace?0x302a27:0xe1ded2);
            if(terrace){
              slab(u,y-.4,depth+.08,pane,.065,.06,0x292727);
              slab(u,y-h/2-.17,depth/2,pane+.33,.15,depth+.34,0x422c22);
            }
          }
        }
      }
    }};
}

// Retaining wall and paired roller doors on the upper approach. Leave the
// southern driveway open. The road falls about one metre toward the island.
function kelburnBank(add,box){
  const brick=0x9b5d47;
  for(const [z,len,h] of [[-11,10,3.1],[-2,8,2.8],[4,4,2.6],[14,4,2.45]]){
    box(-.38,h/2-1,z,.76,h+2,len,brick);
    box(-.38,h+.05,z,.84,.1,len,0x8a8174);
  }
  for(const z of [7.5,10.5]){
    box(-2.5,.48,z,5,4,3,0x827970);
    box(.02,1.04,z,.09,2.14,2.67,z<9?0x635e59:0xaaa9a2);
    for(let i=1;i<12;i++)box(.08,i*.17,z,.05,.025,2.65,0x514e4a);
  }
}

// Kelburn Parade, local city pack centres and axes. The overbridge and
// shelter must also mask the solid extrusions in both streamed packs.
const WELLINGTON_KELBURN=[
  {n:'VUW · Kelburn overbridge',x:-680,z:237,yaw:-21.7,blocks:[[-680,237]],model(add,box){
    box(0,6.1,0,30,.48,8.5,0xb9b8b0);
    box(0,9.45,0,30,.25,8.8,0x545f61);
    for(const s of [-1,1]){
      box(0,5.8,s*3.6,30,.44,.42,0x525b5c);
      box(0,7.8,s*4,30,2.95,.12,0x486e7a);
      box(0,6.48,s*4,30,.24,.31,0xd2d2c9);
      for(let i=0;i<12;i++)add(new T.BoxGeometry(.15,3.83,.19)
        .rotateZ((i%2?1:-1)*.71),0xd6d6cc,-13.75+i*2.5,7.83,s*4.21);
      for(let i=-7;i<=7;i++)box(i*2,7.8,s*4,.14,3.1,.32,0x273840);
    }
  }},
  {n:'VUW · Murphy link',x:-705,z:236,yaw:-21.4,blocks:[[-705,236]],model(add,box){
    box(0,6,0,19.8,20,19.8,0xbcb9ad);
    for(let j=0;j<5;j++){
      box(0,1.7+j*3.2,0,20,1.85,20,0x344957);
      box(0,.65+j*3.2,0,20.4,.25,20.4,0xe2ded0);
    }
    for(let i=-9;i<=9;i+=2){
      box(i,8,0,.16,16,20.2,0xd6d6cc);
      box(0,8,i,20.2,16,.16,0xd6d6cc);
    }
    box(10,1.5,3,.45,3,4,0x243744);
    box(11,3.2,3,2.5,.25,6,0x596566);
  }},
  {n:'Kelburn Parade shelter',x:-683,z:295,yaw:-22,blocks:[[-683,295]],model(add,box){
    box(0,3.3,0,8.7,.24,8.6,0x627478);
    for(const z of [-3.7,0,3.7])for(const x of [-3,3])
      box(x,1.25,z,.16,4,.16,0x354247);
    for(const z of [-2,2]){
      box(2,.47,z,.55,.14,3,0xae825d);
      box(2.25,.83,z,.12,.65,3,0x896348);
      for(const end of [-1,1])box(2,.15,z+end,.35,.64,.12,0x354247);
    }
  }},
  ...KELBURN_HOUSES.map(kelburnHouse),
  {n:'Kelburn hillside · garage bank',x:-740.5,z:334,datumY:104.5,model:kelburnBank}
];

// Fold the triangulated footprint along a ridge parallel to the longest
// wall. Split crossing triangles so recessed wings keep their actual outline.
function wellingtonGable(points,top,add,tint,ridgeRise,axis){
  let longest=0,nx,nz;
  function edges(poly,visit){
    poly.forEach((p,i)=>visit(p,poly[(i+1)%poly.length]));
  }
  edges(points,([a,b],[c,d])=>{
    const len=Math.hypot(c-a,d-b);
    if(len>longest){longest=len;nx=(d-b)/len;nz=(a-c)/len}
  });
  if(axis)[nx,nz]=axis;
  const across=([x,z])=>x*nx+z*nz;
  const values=points.map(across),lo=Math.min(...values),hi=Math.max(...values);
  const rise=ridgeRise??Math.min(2.6,(hi-lo)*.22),mid=(lo+hi)/2;
  const offset=p=>across(p)-mid;
  const roof=p=>[p[0],top+rise*(1-2*Math.abs(offset(p))/(hi-lo)),p[1]];
  const pos=[];
  function split(poly,emit){
    edges(poly,(a,b)=>{
      emit(a);
      const u=offset(a),v=offset(b);
      if(u*v<0){
        const t=u/(u-v);
        emit([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);
      }
    });
  }
  const outline=[];
  split(points,p=>outline.push(p));
  edges(outline,(a,b)=>{
    const p=[a[0],top,a[1]],q=[b[0],top,b[1]];
    pos.push(...p,...q,...roof(a),...roof(a),...q,...roof(b));
  });
  for(const tri of T.ShapeUtils.triangulateShape(points.map(p=>new T.Vector2(...p)),[])){
    const ring=[];
    split(tri.map(i=>points[i]),p=>ring.push(p));
    for(const side of [-1,1]){
      const face=ring.filter(p=>side*offset(p)>=-1e-7).map(roof);
      for(let i=2;i<face.length;i++)pos.push(...face[0],...face[i-1],...face[i]);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.computeVertexNormals();add(g,tint);
}

// Lambton Interchange shares the pavement with the east wing of Rutherford
// House. The central refuge and the kerb shelters leave the bus loop open.
function wellingtonLambtonInterchange(add,box){
  const glass=0x517988,steel=0x495a60,edge=0xb8c6ca;
  const plan=[[-24.3,-1],[-21,-4.1],[4.2,15.7],[-15.6,24.4]];
  wellingtonFootprint(add,plan,-1,.31,steel);
  wellingtonFootprint(add,plan,.31,5.48,glass);
  wellingtonFootprint(add,plan,5.48,5.88,edge);
  wellingtonFootprint(add,[[-23.7,-.6],[-21,-3.5],[3.4,15.5],[-9.1,19.5]],5.88,6.21,0x848d91);
  for(let i=0;i<plan.length;i++){
    const [a,b]=plan[i],[c,d]=plan[(i+1)%plan.length];
    const length=Math.hypot(c-a,d-b),n=Math.ceil(length/2);
    const {slab}=stoutFront(add,Math.atan2(b-d,c-a)+Math.PI,(a+c)/2,(b+d)/2);
    for(let j=0;j<=n;j++)slab((j/n-.5)*length,2.86,.07,.105,5.4,.14,edge);
    for(const y of [3.35,5.32])slab(0,y,.12,length,.15,.24,steel);
    if(i===1){
      slab(0,3.49,1.42,length,.18,3.19,0x89a8ae);
      for(let j=-3;j<=3;j++)slab(j*4.65,1.69,2.65,.14,3.59,.14,steel);
    }
  }
  for(const [x,z,yaw,width] of [[4,-15,-.044,31],[5,5.4,-.28,7.5],[12,5,-.38,6.5]]){
    const {slab}=stoutFront(add,yaw,x,z);
    slab(0,3.4,0,width,.17,3.2,0x90aab2);
    slab(0,3.23,0,width,.3,.33,steel);
    const n=Math.ceil(width/4);
    for(let i=0;i<n;i++){
      const u=width*((i+.5)/n-.5);
      slab(u,1.52,0,.17,3.65,.17,steel);
      slab(u,3.29,0,.11,.17,3.27,edge);
      slab(u,.5,.39,2.49,.14,.53,0x90765a);
    }
  }
}

// Pipitea survey frame: Bunny Street is parallel to local X. The old tower
// and the teaching extension each have their own axis within that frame.
const PIPITEA_YAW=.639;
function pipiteaModel(id,add,low){
  const place=(g,c,x=0,y=0,z=0)=>add(g.translate(x,y,z).rotateY(PIPITEA_YAW),c);
  if(id===25636381){
    pipiteaLawTheatres(place,low);
    return;
  }
  const concrete=0xe1dfd5,steel=0x42545a,green=0x084c3d,glass=0x345467;
  const {slab}=stoutFront(place,0,0,0);
  const podium=[[-38,-32],[-16,-32],[-3,-35],[22,-36],[31,-32],[38,-13],[40,-4],[-35,34]];
  wellingtonFootprint(place,podium,low,.46,0x85847e);
  wellingtonFootprint(place,podium,.46,8.26,glass);
  wellingtonFootprint(place,podium,8.26,8.62,0x747d80);
  // The two low roofs to the west have different plant and parapets.
  for(const [z,d,h] of [[-17,30,9],[10,18,10.1]]){
    slab(-25,h-.48,z,20,.96,d,0x989b96);
    for(const side of [-1,1])slab(-25+side*9.9,h,z,.23,.52,d,concrete);
  }
  slab(-25,9.46,-19,16,1.07,13,0x878e8e);
  for(let i=0;i<3;i++)for(let j=0;j<2;j++)
    slab(-29+i*3,9.3,-7+j*2.8,2,.73,1.85,steel);
  for(let k=0;k<podium.length;k++){
    const [a,b]=podium[k],[c,d]=podium[(k+1)%podium.length];
    const length=Math.hypot(c-a,d-b),angle=Math.atan2(b-d,c-a)+Math.PI;
    const {slab:panel}=stoutFront(place,angle,(a+c)/2,(b+d)/2);
    const count=Math.ceil(length/2.3);
    for(let i=0;i<=count;i++)panel((i/count-.5)*length,4.38,.08,.104,7.89,.22,steel);
    for(const y of [.58,4.12,8.32])panel(0,y,.09,length,.26,.34,concrete);
    if(length<24)continue;
    panel(0,6.15,.58,length,3.84,1.1,0x527586);
    panel(0,4.15,.93,length,.27,2.04,steel);
    panel(0,8.23,.73,length,.18,1.65,concrete);
    for(let i=0;i<count;i++){
      const u=((i+.5)/count-.5)*length;
      panel(u,6.18,1.17,.088,3.95,.14,0xa7b9b9);
      if(i%3===1)panel(u,2.17,1.52,.33,4,.33,concrete);
    }
  }
  // Five-storey east wing and the long glazed street colonnade.
  const wing=stoutFront(place,.447,14,4.6);
  wing.slab(0,11.62,0,49.2,20.8,10.1,glass);
  wing.slab(0,22.06,0,49.7,.46,10.4,concrete);
  wing.slab(0,23.53,-.35,40,2.77,7.35,0x858886);
  for(const side of [-1,1]){
    for(let i=0;i<=26;i++)
      wing.slab(-24+i*48/26,12.95,side*5.11,.13,18,.29,0xaabbba);
    for(let i=1;i<=5;i++)wing.slab(0,i*4.32,side*5.16,49.48,.31,.42,steel);
    wing.slab(side*24.62,13.13,0,.33,17.88,10.23,concrete);
    wing.slab(side*24.84,13.13,0,.19,16.7,8.77,glass);
    for(let i=1;i<=4;i++)wing.slab(side*24.96,i*4.34,0,.19,.24,9,steel);
  }
  wing.slab(0,4.26,6.22,48.95,.23,3.03,0x86a6aa);
  for(let i=-5;i<=5;i++)wing.slab(i*4.6,2.06,7.43,.29,4.43,.29,steel);
  wing.slab(0,2.06,5.18,8.36,4,.33,0x20343b);
  for(const u of [-3,-1,1,3])wing.slab(u,1.98,5.38,.135,3.85,.17,concrete);

  // LINZ roof slab at ~52 m ASL, mechanical enclosure rising to 59 m.
  const tower=stoutFront(place,.3,4.3,-15.8);
  tower.slab(0,28.42,0,35.8,39.8,25.9,concrete);
  for(const side of [-1,1]){
    for(let i=0;i<10;i++){
      const y=10.62+i*3.66;
      tower.slab(0,y,side*13,34.42,2.28,.2,glass);
      tower.slab(side*17.95,y,0,.2,2.28,23.87,glass);
      tower.slab(0,y-1.22,0,36.32,.2,26.39,0xaaaead);
    }
    for(let i=-8;i<=8;i++)tower.slab(i*1.94,27.08,side*13.12,.102,35.32,.11,steel);
    for(let i=-5;i<=5;i++)tower.slab(side*18.08,27.08,i*2,.11,35.32,.102,steel);
    tower.slab(0,46.77,side*13.03,27.5,2.49,.27,green);
  }
  tower.slab(0,48.14,0,36.32,.36,26.49,0x8a9092);
  tower.slab(0,50.24,0,17.9,3.84,14.3,0x838788);
  tower.slab(-.6,53.97,0,10.83,3.62,8.63,0xa1a4a1);
  for(const x of [-13,13])for(let i=-1;i<=1;i++){
    tower.slab(x,49.93,i*3.4,4.24,3.22,3.2,0xb2b5af);
    tower.part(new T.CylinderGeometry(1.12,1.12,.19,10),steel,x,51.62,i*3.4);
  }
}

function pipiteaLawTheatres(place,low){
  const red=0xa85443,cream=0xe7d7ba,glass=0x394d55;
  // Six roof pitches converge on a raised glazed lantern in the law courtyard.
  function hex(y,bottom,top,height,tint){
    place(new T.CylinderGeometry(top,bottom,height,6).rotateY(Math.PI/6),tint,0,y,0);
  }
  hex((low+4.7)/2,17.12,17.12,4.7-low,cream);
  hex(.39,17.3,17.3,.78,0x938371);
  hex(4.65,17.8,17.8,.35,0xf3e3c8);
  hex(7.44,17.8,5.01,5.32,red);
  hex(10.21,5.28,5.28,.32,cream);
  hex(11.08,4.86,4.86,1.45,glass);
  hex(11.98,5.09,4.43,.4,0xb6babc);
  hex(12.22,4.34,4.34,.13,glass);
  for(let i=0;i<6;i++){
    const {slab,part}=stoutFront(place,i*Math.PI/3,0,0);
    slab(0,2.73,14.87,14.95,2.79,.19,glass);
    for(let k=-4;k<=4;k++)slab(k*1.77,2.64,15,.17,3.56,.28,cream);
    for(const y of [1.24,3.85])slab(0,y,15,15.88,.19,.36,cream);
    for(const x of [-2.33,0,2.33])slab(x,11.06,4.23,.15,1.52,.16,cream);
    part(new T.BoxGeometry(.14,.11,13.92).rotateX(.395).rotateY(Math.PI/6),0xbb6b56,5.7,7.51,9.87);
    if(i%3===0){
      slab(0,2.12,15.23,6.31,4.25,.63,0x263d43);
      slab(0,4.24,16.16,9.13,.23,2.74,0x91a4a0);
      for(const x of [-4,4])slab(x,2.06,17.26,.16,4.28,.16,cream);
    }
  }
}

// Kelburn Parade, north to south. LINZ Wellington City 2025 DSM roof/road
// pairs (NZVD2016), Esri aerial and the four July 2026 street views.
// Use the adjacent street as datum on this slope, not the campus interior.
// https://www.wgtn.ac.nz/students/study/new-students/orientation/find-your-way
// https://www.wgtn.ac.nz/news/2018/02/prime-minister-opens-new-biological-sciences-building
function kelburnStreetModel(id,plan,low,ground,add){
  const brick=0x994f3c,cream=0xdad5c6,steel=0x384342,glass=0x36484c;
  const wall=(a,b)=>stoutFront(add,Math.atan2(a[1]-b[1],b[0]-a[0]),...a).slab;
  const layer=(bottom,top,color)=>wellingtonFootprint(add,plan,bottom,top,color);
  if(id===179080384){ // New Kirk, 124 / 94. Four projecting brown bands.
    const y=ground(-677,245);
    layer(Math.min(low,y-1),y+8,brick);
    layer(y+8,y+28,0x967c68);
    layer(y+28,y+30,cream);
    const front=wall([-.4,-32.3],[-22.1,22.6]);
    const end=wall([-22.1,22.6],[-2.5,30.3]);
    for(const [box,w,n] of [[front,59,10],[end,21,4]]){
      for(let j=0;j<4;j++){
        const h=y+8+j*5;
        box(w/2,h,.17,w,.36,.48,cream);
        box(w/2,h+4.55,.03,w,.64,.12,steel);
        for(let i=0;i<n;i++){
          const u=(i+.5)*w/n;
          box(u,h+3,.08,.94,1.48,.13,glass);
          box(u,h+2.61,.16,.96,.08,.08,cream);
          if(i%3===1)box(u-1.7,h+4.26,.15,1.6,1.08,.22,cream);
        }
      }
      box(w/2,y+29.35,.05,w-.7,.43,.14,steel);
      box(w/2,y+30,.13,w,.18,.32,cream);
    }
    front(31,y+7,.1,8,3.5,.36,glass);
    end(10,y+4,1,19,.55,2.2,0x928f83);
    for(const u of [1,6,11,16])end(u,y+1.5,1.7,.45,5,.45,0xaca69a);
    end(2,y+1.8,.1,2.6,3.6,.24,steel);
    end(18,y+2,.17,1.55,3,.22,0x08563c);
    front(31,y+30.95,-10,14,1.9,9,0x777975);
  }else if(id===38139366){ // Easterfield, 130 / 99, plant to 133.
    const y=ground(-692,307);
    layer(Math.min(low,y-1),y+9,cream);
    layer(y+9,y+31,brick);
    const front=wall([1,-30.4],[-19.9,22.5]);
    const back=wall([-.6,30.5],[20.1,-22.5]);
    for(const [box,w,n] of [[front,56.8,16],[back,56.8,16],
      [wall([-19.9,22.5],[-.6,30.5]),20.7,6],[wall([20.1,-22.5],[1,-30.4]),20.5,6]]){
      const pitch=(w-2)/n;
      for(let j=0;j<7;j++){
        const h=y+3.3+j*4.07;
        box(w/2,h,.08,w-2,2.44,.22,cream);
        box(w/2,h-1.21,.2,w-1.8,.11,.27,cream);
        for(let i=0;i<n;i++){
          const u=1+(i+.5)*pitch;
          box(u,h,.21,pitch-.66,2.32,.08,glass);
          box(u,h+.33,.27,pitch-.66,.08,.06,0x263831);
          box(u,h,.27,.08,2.32,.06,0x263831);
        }
      }
    }
    for(const u of [13,39])front(u,y+32.5,-10,15,3,9,0xaaa99f);
    // Raised forecourt and screened canopy above the separate bus shelter.
    front(23,y+2,3,15,6,5.8,0x747571);
    front(22,y+6.6,.35,6,3.2,.28,glass);
    front(22,y+11,4.6,9,.24,9,steel);
    for(let i=0;i<9;i++)front(18+i,y+8,8.8,.18,6,.24,cream);
    for(let i=0;i<20;i++){
      const h=5-i*.22;
      front(30.7+i*.44,y+h/2-.5,3,.45,h+1,4,0x777773);
    }
  }else if(id===116699937){ // Maclaurin twin lecture theatre roofs, 115 / 103.
    const y=ground(-717,355);
    layer(Math.min(low,y-1),y+9,brick);
    layer(y+9,y+9.6,0xb6b4a7);
    const box=wall([-27.6,-17.8],[-31.7,-8]);
    box(5,y+4,.14,2,2,.32,steel);
    for(let i=0;i<6;i++)box(5,y+3.2+i*.3,.36,2,.09,.26,cream);
    // Chamfered street corner and staggered rear hall leave the link exposed.
    for(const roof of [
      [[-25,-24],[-3,-16],[-11,4],[-29,-3],[-31,-8]],
      [[-5,-8],[14,-1],[18,4],[12,22],[-12,13]]
    ]){
      wellingtonFootprint(add,roof,y+9.6,y+11.6,0xc1beb3);
      wellingtonFootprint(add,roof,y+11.6,y+12,0xe5e3db);
      const [x,z]=roof.reduce(([u,v],[a,b])=>[u+a/roof.length,v+b/roof.length],[0,0]);
      stoutFront(add,-.38,x,z).slab(0,y+12.35,0,2,.7,2,steel);
    }
  }else{ // Te Toki a Rata, 119–123 / 106. Recess below the glass prow.
    const y=ground(-728,390);
    const base=plan.map(([x,z])=>z< -19&&x<0?[x+3,z+2]:[x,z]);
    wellingtonFootprint(add,base,Math.min(low,y-1),y+6,0x424746);
    layer(y+6,y+13,0x2c3033);
    const box=wall([-8.2,-54],[-6.8,-20.7]);
    box(16.6,y+9.1,.08,33.2,5.9,.21,0x466178);
    box(16.6,y+9,.22,33.2,.12,.13,steel);
    for(let i=0;i<43;i++)box(.22+i*.78,y+9.5,.39,.12,7,.83,0x363635);
    box(6,y+3,-2.91,9,6,.22,glass);
    box(5,y+2,-2.65,5,.18,.18,0xcbab6d);
    box(13,y+3,-1.6,6,6,3,0x484d4b);
    box(13,y+2.2,.01,1.3,1,.26,0x075034);
    for(let i=0;i<6;i++)box(5,y+.41-i*.16,-2+i*.35,7,.8,.36,0xbcbab0);
    box(17,y+14.6,-12,31,3.2,8,0x838882);
    wall([-18.9,-3.5],[-31.7,64.7])(34,y+14.5,-9,60,3,8,0x838882);
    for(let i=1;i<plan.length;i++){
      const a=plan[i-1],b=plan[i],w=Math.hypot(a[0]-b[0],a[1]-b[1]);
      if(w<5||i===3)continue;
      const side=wall(a,b);
      for(let j=0;j<3;j++)side(w/2,y+2.5+j*4,.06,w-.3,3,.18,0x385367);
      for(let u=1;u<w;u+=1.5)side(u,y+7,.2,.12,11,.48,steel);
    }
  }
}

function wellingtonCampusModel(row,ground,add){
  const [id,,x,z,levels,style,,outline]=row;
  const plan=[];
  for(let i=0;i<outline.length;i+=2)plan.push([outline[i],outline[i+1]]);
  const glass=style==='glass',house=style==='house',sport=style==='sport';
  const finish={brick:0x975543,glass:0x365661,house:0xd7ceba,hall:0xb7b8b1,
    sport:0x87979b,campus:0xcbcac1}[style];
  const frame=glass?0xabbcc0:house?0xf7f0df:0x777f80;
  const floor=house?3.05:style==='hall'?3.15:glass?4:3.55;
  const height=sport?10:floor*levels;
  // Sample the downhill side as well as the centre on the Kelburn slopes.
  let low=-1;
  for(const [u,v] of plan)low=Math.min(low,ground(x+u,z+v)-.55);
  if([179080384,38139366,116699937,580012397].includes(id))return kelburnStreetModel(id,plan,low,ground,add);
  if(id===1159101734||id===25636381)return pipiteaModel(id,add,low);
  wellingtonFootprint(add,plan,low,0,0x787973);
  function wing(points,base,top,count){
    wellingtonFootprint(add,points,base,top,finish);
    wellingtonFootprint(add,points,top,top+.32,house?0x637075:0x808989);
    if(house)wellingtonGable(points,top+.32,add,[0x54636c,0x805048,0x516764][id%3]);
    const tower=id===916483909||id===918607491;
    const accents=[];
    const side=T.ShapeUtils.isClockWise(points.map(([u,v])=>new T.Vector2(u,v)))?-1:1;
    const panes=[],frames=[],step=(top-base)/count;
    for(let i=0;i<points.length;i++){
      const [a,b]=points[i],[c,d]=points[(i+1)%points.length];
      const length=Math.hypot(c-a,d-b);
      if(length<1.8)continue;
      const dx=(c-a)/length,dz=(d-b)/length;
      // The rings can wind either way. Offset facade planes out from the wall.
      const panel=(out,l,r,y,h,offset)=>{
        const u=a+dz*offset,v=b-dx*offset;
        const p=[u+l*dx,y,v+l*dz],q=[u+r*dx,y,v+r*dz];
        const s=[p[0],y+h,p[2]],t=[q[0],y+h,q[2]];
        out.push(...p,...q,...s,...q,...t,...s);
      };
      const n=Math.max(1,Math.round(length/(glass?2.1:house?3.6:3.2))),bay=length/n;

      // Project sun screens off the curtain wall, leaving gaps between bays.
      if(tower)for(let k=1;k<n;k++){
        const u=a+k*bay*dx,v=b+k*bay*dz;
        const depth=side*.35;
        const end=[u+dz*depth,v-dx*depth];
        const p=[u,base,v],q=[end[0],base,end[1]],r=[u,top,v],t=[end[0],top,end[1]];
        accents.push(...p,...q,...r,...q,...t,...r);
      }
      for(let j=0;j<count;j++){
        const sill=sport?step*.68:glass?.25:house?.87:1;
        const h=sport?step*.2:glass?step-.62:step-sill-.5;
        const y=base+j*step+sill;
        if(glass||sport){
          panel(panes,.08,length-.08,y,h,.04*side);
          panel(frames,0,length,y-.18,.18,.09*side);
        }else for(let k=0;k<n;k++){
          const gap=bay*(house?.27:style==='hall'?.19:.12);
          if(house||style==='brick'||tower){
            const left=k*bay+gap,right=(k+1)*bay-gap;
            panel(frames,left-.08,right+.08,y+h,.1,.08*side);
            for(const at of [left,(left+right)/2,right])
              panel(frames,at-.045,at+.045,y,h,.08*side);
            if(house)panel(frames,left,right,y+h*.68,.07,.08*side);
          }
          panel(panes,k*bay+gap,(k+1)*bay-gap,y,h,.04*side);
          panel(frames,k*bay+gap-.07,(k+1)*bay-gap+.07,y-.12,.12,.08*side);
        }
      }
      if(glass||style==='campus')for(let k=1;k<n;k++)
        panel(frames,k*bay-.07,k*bay+.07,base,top-base,.12*side);
      panel(frames,0,length,top-.22,.27,.13*side);
    }
    for(const [pos,tint] of [[panes,glass?0x487684:0x314653],
      [frames,style==='brick'?0xe0cfb3:frame],[accents,0xd8d6c9]]){
      if(!pos.length)continue;
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      g.computeVertexNormals();add(g,tint);
    }
  }
  wing(plan,0,height,sport?1:levels);
}
// 46 Kelburn Parade. The city extract still contains only the wharenui
// (OSM 767825542). Ngā Mokopuna sits between it and the street. Estimated
// 56 x 18 m plan from the 3,000 m² / three-storey BRANZ project description.
// Keep the two local datums independent on the hillside.
const WELLINGTON_MARAE=[
  {n:'VUW · Ngā Mokopuna',x:-712,z:283,yaw:68.5,model:wellingtonNgaMokopuna},
  {n:'VUW · Te Tumu Herenga Waka',x:-732,z:272,yaw:-21.4,blocks:[[-732,272]],model:wellingtonWharenui}
];
function wellingtonNgaMokopuna(add,box){
  // +X runs downhill toward Murphy, +Z faces Kelburn Parade.
  const wood=0xb47a48,honey=0xd9ae79,cedar=0x885435,soffit=0x6d462c,
    charcoal=0x343b3b,glass=0x25424a,red=0x90372b,base=0x787871;
  const bay=4,span=56;
  box(0,-2.6,0,span,4,17.7,base);
  box(0,5.84,-.2,span,12.88,17.35,cedar);
  for(const side of [-1,1]){
    for(let j=0;j<3;j++){
      const y=1.55+j*4.15;
      box(side*28.04,y,-.6,.12,3.35,13.8,glass);
      for(let i=-7;i<=6;i++)box(side*28.16,y,i,.2,3.6,.13,honey);
      box(side*28.18,y+1.85,0,.48,.34,18.25,wood);
    }
  }
  // The uphill end meets the next landing. Glazing is recessed behind
  // the structural posts, with timber screens over alternating bays.
  for(let i=0;i<14;i++){
    const x=(i-6.5)*bay,entry=i===12||i===13;
    const street=-.088*x-.25;
    box(x,(street-3.6)/2,8.9,bay,street+3.6,.75,base);
    for(let j=0;j<3;j++){
      const low=j?j*4.15-.42:street,high=(j+1)*4.15-.68;
      const y=(low+high)/2,h=high-low;
      box(x,y,8.53,3.97,h,.12,glass);
      for(const dx of [-1,0,1])box(x+dx,y,8.64,.075,h,.12,charcoal);
      box(x,high-.72,8.65,3.96,.09,.12,honey);
      box(x,high+.15,9,4,.29,1.65,wood);
      if(j&&(i+j)%4===1){
        for(let l=0;l<10;l++)box(x-1.76+l*.39,y,9.33,.15,h,.44,l%2?wood:honey);
      }else if(j&&i%3!==1){
        box(x,low+.29,9.55,3.79,.55,.68,soffit);
        for(let l=0;l<5;l++){
          const green=[0x526832,0x748b42,0x394f35][(l+i+j)%3];
          add(new T.IcosahedronGeometry(1,0).scale(.54,.31+.08*(l%3),.4),green,
            x-1.45+l*.73,low+.63,9.6);
        }
      }
    }
    if(entry){
      box(x,street+1.54,8.77,3.75,3.08,.24,charcoal);
      for(const d of [-.91,.91])box(x+d,street+1.5,8.92,1.72,2.88,.12,0x42606a);
      box(x,street-.15,10,4,.3,2.6,base);
    }
  }
  for(let i=0;i<=14;i++){
    const x=(i-7)*bay,foot=-.088*x-.68;
    box(x,(12.3+foot)/2,9.28,.31,12.3-foot,.73,i>=12?red:honey);
    box(x,12.47,.3,.28,.43,21.7,wood);
  }
  box(24,1.04,10.05,8.65,.29,3.45,red);
  box(0,12.27,0,57,.32,18.8,charcoal);
  // Inclined photovoltaic canopy, with an open gap above the timber beams.
  for(let i=-7;i<=7;i++)for(const side of [-1,1]){
    const top=14.1+side*.82;
    box(i*4,(12.5+top)/2,side*9,.13,top-12.5,.13,charcoal);
  }
  for(let i=0;i<28;i++)for(let j=0;j<6;j++){
    const z=(j-2.5)*3.55;
    add(new T.BoxGeometry(2.02,.13,3.51).rotateX(-.091),
      (i+j)%3?0x243747:0x31485e,(i-13.5)*2.06,14.1+.091*z,z);
  }
}
function wellingtonWharenui(add,box){
  // Long axis and width measured from the 22 x 9.7 m hall footprint.
  const red=0x893529,cream=0xe4ceb1,roof=0x494641;
  box(0,-2,0,9.7,4.45,22,0x746960);
  box(0,2.05,-1.35,9.7,3.65,19.3,cream);
  wellingtonPediment(add,0,3.85,-1.35,9.7,2.85,19.3,red);
  for(const side of [-1,1]){
    add(new T.BoxGeometry(6.54,.26,23.25).rotateZ(-side*.53),roof,side*2.8,5.11,0);
    add(new T.BoxGeometry(6.75,.43,.32).rotateZ(-side*.53),red,side*2.8,5.07,11.62);
    box(side*4.7,2.05,10.74,.39,3.85,.42,red);
    for(let i=0;i<6;i++)box(side*4.87,2.21,-9+i*3,.12,1.65,1.36,0x34454a);
  }
  box(0,1.63,8.36,2.36,2.82,.18,red);
  box(0,1.52,8.5,1.93,2.53,.15,0x302a26);
}

// Former Wellington Teachers' College, 26 Donald Street. Only the three
// retained structures and their connecting spaces, not the proposed village.
// LINZ Wellington 2025 BQ31_1000_2029, DEM/DSM BQ31_10000_0203 (CC BY 4.0).
// NZTM 1745890,5428060, axes along Donald St. Heights relative to RL 177.
function buildKaroriCollege({root,toWorld,yardSurface,lotBeds}){
  const p=toWorld(-2849.617,-12.307);
  const site=new T.Group();
  site.name='VUW · Karori (former campus)';
  site.position.set(p.x,177,p.z);
  site.rotation.y=(p.yaw||0)+.38655;
  const mat=asset('mat:vuw:karori',()=>new T.MeshStandardMaterial({
    vertexColors:true,side:T.DoubleSide,roughness:.84,metalness:.055
  }));
  const precast=0xbab4a6,trim=0xe0ded1,shadow=0x55534f,glass=0x344b53,
    steel=0x383d3d,red=0x973e31,roof=0xc7c8c3,concrete=0x89877f;
  const cube=new T.BoxGeometry().toNonIndexed();
  let parts;
  function block(name,make){
    const geometry=asset('geo:vuw:karori:'+name,()=>{
      parts=[];
      make();
      const g=mergeGeo(parts);
      for(const [piece] of parts)if(piece!==cube)piece.dispose();
      return g;
    });
    const mesh=new T.Mesh(geometry,mat);
    mesh.name=name;
    mesh.castShadow=mesh.receiveShadow=true;
    site.add(mesh);
  }
  function box(x,y,z,w,h,d,color,angle=0,roll=0){
    parts.push([cube,color,xform(x,y,z,0,angle,roll,w,h,d)]);
  }
  function face(points,color){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));
    g.computeVertexNormals();
    parts.push([g,color,xform()]);
  }
  // Local +Z faces out. The concrete lintels stand proud of the recessed
  // glazing, with a narrow opening light above each pair of windows.
  function bays(x,z,angle,width,n,y,h,apron){
    const c=Math.cos(angle),s=Math.sin(angle),pitch=width/n;
    const panel=(u,v,t,w,b,d,color)=>box(x+c*u+s*t,y+v,z-s*u+c*t,w,b,d,color,angle);
    panel(0,h/2,0,width,h,.14,glass);
    panel(0,apron/2,.09,width,apron,.23,precast);
    panel(0,h-.16,.18,width+.16,.32,.55,trim);
    panel(0,h-.92,.095,width,.085,.12,steel);
    for(let i=0;i<=n;i++){
      const u=i*pitch-width/2;
      panel(u,h/2,.19,.23,h,.52,precast);
      if(i===n)break;
      panel(u+pitch/2,h/2,.09,.082,h,.13,steel);
      panel(u+pitch/2,apron+.055,.16,pitch,.11,.34,trim);
    }
  }
  block('Allen Ward VC Hall',()=>{
    // The recessed auditorium sits inside a lower ring of circulation space.
    box(27.2,-2.89,3.75,24.1,12.9,21.1,precast);
    box(27.2,3.72,3.75,24.85,.32,21.94,roof);
    box(26.18,5.42,3.96,17.72,3.02,17.72,shadow);
    bays(17.28,3.96,-Math.PI/2,17.64,6,4.06,2.77,.72);
    for(const side of [-1,1]){
      bays(27.2,3.75+side*10.59,side<0?Math.PI:0,23.96,8,-.64,4.12,1.04);
      box(27.2,3.52,3.75+side*10.97,24.8,.26,.28,red);
      bays(26.18,3.96+side*8.91,side<0?Math.PI:0,17.64,6,4.06,2.77,.72);
      for(let j=0;j<=6;j++)box(17.36+j*2.94,5.38,3.96+side*9.05,.27,3.05,.53,trim);
    }
    // Folded low hip with four distinct roof planes and perimeter flashing.
    const corners=[[17,7.15,-5.25],[35.36,7.15,-5.25],[35.36,7.15,13.2],[17,7.15,13.2]];
    for(let i=0;i<4;i++)face([corners[i],corners[(i+1)%4],[26.18,7.96,3.96]],roof);
    box(26.18,7.02,3.975,18.43,.27,18.53,trim);
    // Tall stage house on the street side with deep, paired vertical ribs.
    box(39.52,-.34,3.94,6.55,18.36,13.06,0xa5a095);
    box(39.52,8.94,3.94,6.95,.32,13.55,trim);
    box(42.84,4.13,3.94,.12,7.93,12.93,0x827e75);
    for(let i=0;i<=6;i++){
      const z=-2.48+2.14*i;
      box(42.99,4.12,z,.45,8.9,.29,precast);
      box(43.12,4.12,z+.23,.19,8.9,.095,trim);
    }
    for(const side of [-1,1]){
      const z=3.94+side*8.39;
      bays(39.33,z,Math.PI/2,3.38,2,-.84,4.29,.15);
      box(40.27,2.84,z,2.35,.23,3.68,red);
      box(40.1,-2.88,z,2.15,4.26,3.63,concrete);
      for(let j=0;j<5;j++)box(41.34+.31*j,-2.5-.085*j,z,.32,3.16-.17*j,3.63,precast);
    }
    box(42.98,.12,4,.36,1.2,13.5,concrete);
  });
  block('Tennant Block',()=>{
    box(13.75,-4.62,-31.22,13.18,15.6,19.31,precast);
    for(let floor=0;floor<2;floor++){
      const y=-3.78+3.52*floor;
      for(const side of [-1,1]){
        bays(13.75+side*6.62,-31.22,side*Math.PI/2,19.21,7,y,3.52,.92);
        bays(13.75,-31.22+side*9.71,side<0?Math.PI:0,13.1,5,y,3.52,.92);
      }
    }
    // Single pitch rises towards the pool parking aisle.
    const slope=.087;
    box(13.75,3.59,-31.22,13.62,.72,19.63,shadow,0,slope);
    box(13.75,4.58,-31.22,14.18,.31,20.12,roof,0,slope);
    box(13.75,4.09,-31.22,13.74,.67,19.78,precast,0,slope);
    for(const s of [-1,1]){
      box(13.75+s*6.95,4.37+s*.61,-31.22,.22,.36,20.16,red);
      box(13.75,4.36,-31.22+s*10,14.26,.36,.19,red,0,slope);
    }
    for(const z of [-37,-32.9,-29.35]){
      box(15.72,5.04,z,.94,.45,.91,trim);
      box(15.72,5.3,z,.76,.1,.72,steel);
    }
    box(20.98,1.12,-29.7,.29,2.6,3.22,steel);
    for(const z of [-30.39,-29.01]){
      box(21.15,1.17,z,.08,2.36,1.25,0x45646d);
      box(21.23,1.07,z,.08,.11,1.24,trim);
    }
    box(21.82,-2.12,-29.7,1.75,3.89,4.08,concrete);
    for(let j=0;j<4;j++)box(22.84+.32*j,-2.1-.08*j,-29.7,.33,3.59-.16*j,4.08,trim);
    box(21.76,2.58,-29.7,2.74,.21,4.6,trim);
    for(const z of [-31.61,-27.79])box(22.82,.39,z,.18,4.34,.18,steel);
  });
  block('Oldershaw · Octagon',()=>{
    const x=-27.98,z=-48.29,r=5.66,step=Math.PI/4,w=2*r*Math.tan(step/2);
    const ring=(i,y,radius)=>[x+radius*Math.sin((i-.5)*step),y,z+radius*Math.cos((i-.5)*step)];
    const drum=(radius,y,h,color)=>parts.push([new T.CylinderGeometry(radius,radius,h,8,1,false,-step/2),color,xform(x,y,z)]);
    drum(5.53,-7,9.4,concrete);
    drum(5.78,-2.3,.34,trim);
    drum(5.58,-.43,3.46,steel);
    drum(6.12,1.63,.32,precast);
    for(let i=0;i<8;i++){
      const a=i*step;
      bays(x+5.21*Math.sin(a),z+5.21*Math.cos(a),a,w-.39,2,-2.13,3.61,.68);
      face([ring(i,1.79,6.13),ring(i+1,1.79,6.13),[x,3.88,z]],i%2?roof:0xd3d4cd);
    }
    drum(.31,3.9,.14,steel);
    box(x,-1.01,z+5.55,2.05,2.3,.2,steel);
    for(const k of [-1,1])box(x+k*.49,-1,z+5.68,.86,2.09,.092,glass);
    box(x,.28,z+6.1,2.76,.16,1.53,trim);
    for(let j=0;j<12;j++)box(x,-5.12-j*.085,z+5.93+j*.3,2.36,6-.17*j,.31,precast);
  });
  block('Karori · Gallery and courtyard',()=>{
    box(11.43,-3.55,-4.36,6.48,13.1,34.22,shadow);
    box(11.43,3.19,-4.36,7.02,.35,34.65,0x636765);
    bays(14.74,-14.17,Math.PI/2,14.18,5,-.23,3.21,.18);
    bays(8.15,-4.36,-Math.PI/2,33.96,11,-.26,3.26,.66);
    bays(8.15,5.18,-Math.PI/2,14.87,5,-3.55,3.27,.66);
    bays(11.43,12.79,0,6.46,2,-3.6,6.53,1.24);
    for(let j=0;j<6;j++)box(7.86,-5.47,-1.91+2.88*j,.73,4.25,.45,precast);
    box(7.98,-3.59,5.18,.42,.32,15.06,trim);
    box(5.1,-5.22,-14.67,6.19,9.37,24.81,precast);
    box(5.1,-.38,-14.67,6.62,.28,25.2,0x74787a);
    bays(1.95,-14.67,-Math.PI/2,24.66,9,-3.87,3.31,.56);
    for(let i=0;i<4;i++){
      const z=-6.65-i*4.91;
      box(6.35,-.1,z,4.77,.32,1.4,trim);
      for(let j=0;j<6;j++)box(4.42+j*.77,.081,z,.69,.065,1.23,glass);
    }
    // Covered walkway across the upper edge of the sunken court.
    box(-11,-1.12,-27.42,34.44,.26,2.82,precast);
    box(-11,-4.35,-27.42,34.44,.42,3.01,concrete);
    for(let i=0;i<=10;i++)for(const z of [-28.57,-26.28])
      box(-27.75+i*3.35,-2.7,z,.2,3.21,.2,steel);
    for(let i=0;i<=5;i++)box(-27.75+i*6.7,-7.7,-27.42,.52,6.5,2.54,concrete);
    for(let j=0;j<18;j++)box(-23.58,-7.27-j*.086,-25.8+j*.31,3.24,5.96-j*.172,.33,precast);
    box(18.85,3.61,-14.3,7.82,.15,5.44,roof);
    for(const x of [16.1,21.82])for(const z of [-16.6,-12])box(x,1.09,z,.19,4.97,.19,steel);
    for(let i=0;i<12;i++)box(29.7,3.22,-17.1+i*.77,10.11,.18,.14,trim);
    for(const x of [24.76,29.7,34.64]){
      box(x,3.08,-12.85,.19,.3,9.16,precast);
      for(const z of [-17.1,-8.63])box(x,.81,z,.24,4.6,.24,precast);
    }
  });
  cube.dispose();
  if(yardSurface&&lotBeds){
    // Drape the existing north car park and the surviving paved court over
    // the driving grade. Preserve the empty western demolition footprint.
    const grounds={position:site.position,rotation:site.rotation,material:mat,add:yard=>site.add(yard)};
    wellingtonGradedLot(grounds,yardSurface,{name:'Karori · Donald Street forecourt',
      clear:(x,z)=>x>1&&x<45&&z>-43&&z<15||Math.hypot(x+28,z+48)<6.5,
      paint(strip){
        strip(21.12,43.95,-55.75,-20.3,0x696b69);
        strip(43.95,46,-51,-45,0x696b69);
        strip(14.82,44,-20.3,-7.25,0x99968b);
        strip(43.34,46,-7.25,14.8,0x8c8a84);
        strip(44,46,-20.3,-7.25,0x8c8a84);
        strip(39.4,43.34,-7.25,-2.8,0xaaa698);
        strip(39.4,43.34,10.66,14.8,0xaaa698);
        strip(20.75,21.12,-41.5,-21.6,0xbab4a6);
        for(const x of [24.55,36.85])for(let i=0;i<13;i++){
          const z=-54.9+2.62*i;
          if(x>35&&z>-52&&z< -45)continue;
          strip(x,x+5.14,z,z+.094,0xe4dfc9,.015);
        }
        strip(-26.6,1.84,-8.7,-2,0x979389);
        strip(-17.8,-15.63,-21,-8.7,0xa19d93);
      }},lotBeds,true);
    // Root the remaining tree belts in the same grade as the paving.
    const foliage=[];
    for(const [x,z,h] of [[-38,-50,6],[-36,-41,7],[-20,-50,7],[-15,-45,8],[-8,-40,6],
      [-5,-50,7],[5,-48,5],[14,-48,4],[-10,-23,5],[-28,-16,7],[-33,-24,6],
      [12,20,6],[20,24,7],[27,21,6],[32,19,5],[38,23,7],[42,18,4]]){
      const y=grounds.yardGrade(x,z);
      foliage.push([new T.CylinderGeometry(.12,.24,h*.7+1.6,6),0x615346,xform(x,y+h*.35-.8,z)]);
      for(let i=0;i<3;i++){
        const r=h*(i?.32:.44),a=x+z+i*2.4;
        foliage.push([new T.IcosahedronGeometry(r,i?0:1),[0x395336,0x4c693b,0x597144][i],
          xform(x+(i?Math.cos(a)*r:0),y+h*(i?.62:.81),z+(i?Math.sin(a)*r:0),0,a)]);
      }
    }
    const trees=new T.Mesh(mergeGeo(foliage),mat);
    for(const [g] of foliage)g.dispose();
    trees.castShadow=trees.receiveShadow=true;
    trees.name='Karori · Boundary trees';
    site.add(trees);
  }
  root.add(site);
}

function buildWellingtonCampus(options){
  const mat=asset('mat:nz:vuw',()=>new T.MeshStandardMaterial({
    vertexColors:true,side:T.DoubleSide,roughness:.78,metalness:.08
  }));
  for(const row of WELLINGTON_CAMPUS){
    const [id,name,x,z]=row,p=options.toWorld(x,z),level=options.terrain(p.x,p.z);
    const geo=asset('geo:nz:vuw:'+id,()=>{
      const parts=[];
      wellingtonCampusModel(row,(u,v)=>{
        const q=options.toWorld(u,v);
        return options.terrain(q.x,q.z)-level;
      },(g,c,a=0,b=0,d=0)=>parts.push([g,c,xform(a,b,d)]));
      const result=mergeGeo(parts);
      for(const [g] of parts)g.dispose();
      return result;
    });
    const mesh=new T.Mesh(geo,mat);
    mesh.name='VUW · '+name;
    if(id===1159101734&&typeof document!=='undefined'){
      for(const side of [-1,1]){
        const center=new T.Vector3(0,46.77,side*13.2).applyAxisAngle(new T.Vector3(0,1,0),.3)
          .add(new T.Vector3(4.3,0,-15.8)).applyAxisAngle(new T.Vector3(0,1,0),PIPITEA_YAW);
        wellingtonShopSign(mesh,{text:'VICTORIA UNIVERSITY OF WELLINGTON',x:center.x,y:center.y,z:center.z,
          w:25.9,h:1.73,yaw:PIPITEA_YAW+.3+(side<0?Math.PI:0)});
      }
    }
    mesh.position.set(p.x,level,p.z);
    mesh.rotation.y=p.yaw;
    mesh.castShadow=mesh.receiveShadow=true;
    options.root.add(mesh);
  }
}

// Courtenay Central, pre-redevelopment. Local -Z faces Wakefield.
// Esri World Imagery z19, rotated to the long walls. Leave both side lanes open.
// The eastern frontage is hatched. The two back-to-back islands also
// stop short of the service strip at the east end of the inner aisle.
const READING_ROWS=[[-31.7,-89.2,10],[-31.7,-78,22],[-31.7,-73,18],
  [-31.7,-61.5,20],[-31.7,-56.5,18],[9,-44.8,5]];
function wellingtonReadingLot(strip){
  strip(-32,28,-92,-42,0x68676a);
  for(const [x,z,n] of READING_ROWS){
    strip(x,x+n*2.6,z-2.5,z-2.39,0xe6e1d4,.016);
    for(let i=0;i<=n;i++)strip(x+i*2.6,x+i*2.6+.094,z-2.5,z+2.5,0xe6e1d4,.016);
  }
  for(let x=-4;x<10;x+=1.2)strip(0,.12,0,2.1,0xe6e1d4,.016,(u,v)=>[x+u+v,-89.1+v]);
  for(const z of [-84,-68,-51])for(let x=-25;x<23;x+=12){
    strip(x,x+2,z,z+.15,0xf6f1df,.016);
    for(const side of [-1,1])strip(0,.12,0,.66,0xf6f1df,.016,(u,v)=>[x+2-v+u,z+side*v]);
  }
}
function wellingtonReadingCars(){
  const cars=[],types=['fit14','crv','gti7','nhw20','cl7','hybrid12'];
  for(const [j,[x,z,n]] of READING_ROWS.entries())for(let i=0;i<n;i++){
    const k=(i*37+j*59+i*j*7)%101;
    if(k<61)cars.push([types[k%6],k/101,x+(i+.5)*2.6,z,k%2?180:0]);
  }
  return cars;
}
function wellingtonReading(add,box){
  const cream=0xedd198,stone=0xc6bca7,red=0xac3233,glass=0x273844,steel=0x484442,roof=0xcccac1;
  const block=(x,z,w,d,h,c)=>{
    box(x,h/2-.5,z,w,h+1,d,c);
    box(x,h+.11,z,w+.16,.22,d+.16,roof);
  };
  // Stepped auditoria and rooftop plant.
  block(-15,-16,48,44,20,cream);
  block(24,-17,30,36,17.6,cream);
  block(2,19,23,40,18,stone);
  block(27,19,24,40,18,stone);
  block(14,17,5,38,12,steel);
  block(-24,12,30,12,10,stone);
  for(const x of [2,27])for(const z of [6,21,36])box(x,18.36,z,23,.27,.42,0x96958f);
  for(let j=0;j<4;j++)box(24,18.1,-33+j*1.8,26,.64,.73,steel);
  for(let j=0;j<5;j++)block(-33+j*4,12,3,3,11,0x8c9190);
  // Rear service wall, loading recess and elevated sign spanning the east passage.
  block(-3,-40,52,4,9.2,cream);
  block(-38,-39,2,2,9.2,cream);
  box(-33,7.2,-40,8,4,4,cream);
  box(-33,2,-38.2,8,4.3,.34,steel);
  box(-8,9.29,-42,62,.24,.52,0x948056);
  box(31,9.4,-40,16,9.2,4,0xd8bd90);
  for(const x of [24,38])box(x,2,-41,.52,6,.52,stone);
  for(let j=0;j<7;j++){
    box(-18+j*4,9.53,-42.56,.08,.08,1.35,steel);
    box(-18+j*4,9.55,-43.2,.55,.31,.19,steel);
  }
  for(let j=0;j<13;j++)box(-15,10+j*.78,-38.03,48,.035,.06,0xd5b983);
  // Film strip under the slanted R.
  for(let j=0;j<6;j++){
    const x=1+j*.67,y=12.55+j*.19;
    add(new T.BoxGeometry(.69,1.23,.12).rotateZ(.28),steel,x,y,-38.18);
    add(new T.BoxGeometry(.49,.85,.1).rotateZ(.28),cream,x,y,-38.26);
  }
  for(const x of [-24,-10]){
    box(x,1.15,-43.35,11.8,2.5,2.5,0x45618a);
    for(let i=-14;i<=14;i++)box(x+i*.39,1.2,-44.64,.085,2.36,.13,0x5976a0);
  }
  // Angled west frontage and the curved Courtenay Place marquee.
  wellingtonFootprint(add,[[-39,15],[-8,15],[-8,30],[-28,31],[-39,29]],-1,10,cream);
  for(let j=0;j<6;j++){
    const x=-38+j*2,z=29.3+j*.364;
    add(new T.BoxGeometry(1.9,4,.2).rotateY(-.18),glass,x,2,z);
  }
  for(let i=0;i<18;i++){
    const x=-8+i*2.64;
    box(x,2.48,39.1,2.52,5.2,.25,glass);
    box(x,5.16,39.4,2.68,.33,1.2,steel);
    box(x,11.6,39.16,2.55,12.6,.34,i%4?cream:stone);
    if(i%4!==0)box(x,9,39.44,1.98,5,.26,red);
  }
  for(let i=-10;i<=10;i++){
    const a=i*.081,x=-16+15*Math.sin(a),z=22.5+15*Math.cos(a);
    const panel=(y,h,d,c)=>add(new T.BoxGeometry(1.24,h,d).rotateY(a),c,x,y,z);
    panel(2.5,5.6,.46,glass);
    panel(5.35,.52,2.2,red);
    panel(9.15,7.2,.65,cream);
    panel(12.82,.45,1.1,red);
    panel(6.38,1.3,.86,steel);
    box(x,2.46,z,.15,5,.5,stone);
  }
  box(-17.6,9.8,37.82,15.8,3.8,.45,cream);
  // Planted strip between the two Wakefield driveways.
  box(-1,.02,-93,12,.68,1.32,stone);
  for(let i=0;i<15;i++)add(new T.SphereGeometry(.53,6,4).scale(1,.7,1),
    i%2?0x687a41:0x576d3d,i*.77-6.4,.51,-93);
  for(const x of [-31,27]){
    box(x,5.4,-67,.17,12,.17,steel);
    for(const dx of [-.86,0,.86])box(x+dx,11.47,-67,.87,.22,.67,steel);
  }
}

// Courtenay Place. Local +Z faces the street. Centres and dimensions follow
// the Wellington pack, shop order follows OSM venue points viewed from outside.
// Paramount Theatre, 25–29 Courtenay Place. WCC heritage report 16/63.3.
// The auditorium sits behind the two-storey street wall.
function wellingtonParamount(add,box){
  const stone=0xe6d8bb,shadow=0xbba889,bronze=0x584539,glass=0x284353;
  box(0,4,-.5,20.8,12,50,stone);
  box(0,10.6,-4,19.6,2.4,42,0x79554a);
  for(const side of [-1,1]){
    add(new T.BoxGeometry(10.2,.32,42).rotateZ(-side*.19),0x655e58,side*4.9,12.69,-4);
    for(let i=0;i<5;i++)box(side*10.43,6.6,5+i*4, .14,2.6,1.9,glass);
  }
  box(0,6.48,24.56,19.9,3.45,.23,shadow);
  for(let i=-5;i<=5;i++){
    const x=i*1.76;
    box(x,6.44,24.72,1.51,2.83,.14,glass);
    box(x,7.12,24.81,1.52,.09,.09,stone);
    box(x,6.44,24.81,.07,2.83,.09,stone);
  }
  for(let i=0;i<=11;i++){
    const x=(i-5.5)*1.76;
    box(x,6.5,24.85,.23,3.57,.44,stone);
    box(x,8.21,25.04,.33,.81,.58,stone);
  }
  for(const [y,w] of [[4.78,21],[8.7,21],[9.16,20.9],[10.6,21],[11.16,15],[11.74,9]]){
    box(0,y-.31,24.58,w-.2,.61,.65,stone);
    box(0,y,24.84,w,.16,.91,shadow);
  }
  box(0,9.82,24.58,20.8,1.42,.68,stone);
  for(const side of [-1,1]){
    const x=side*6.1;
    box(x,9.9,24.97,2.72,1.52,.15,shadow);
    for(let i=-4;i<=4;i++){
      const a=i*.33;
      add(new T.BoxGeometry(.1,1.16,.12).rotateZ(-a),stone,x+.71*Math.sin(a),9.22+.71*Math.cos(a),25.12);
    }
    add(new T.CylinderGeometry(.41,.41,.17,18).rotateX(Math.PI/2),bronze,x,9.4,25.21);
    for(const u of [3,8.7])add(new T.BoxGeometry(.07,5.03,.07).rotateX(-.59),bronze,side*u,6.37,26.45);
  }
  box(0,2,24.65,20.7,4.1,.4,bronze);
  for(let i=-6;i<=6;i++){
    box(i*1.55,1.97,24.91,1.4,3.27,.19,Math.abs(i)<2?0x182631:glass);
    box(i*1.55,2.88,25.03,1.42,.09,.12,0xd4ac6f);
  }
  box(0,4.19,26.3,20.9,.3,3.63,bronze);
  box(0,4.13,28.12,21,.5,.19,stone);
  box(0,4.34,26.89,6.6,.49,4.9,0x78332b);
  for(const y of [4.17,4.52])box(0,y,29.36,6.7,.075,.14,0xffdda1);
}

const WELLINGTON_COURTENAY=[
  // x, z, width, depth, upper floors, yaw, masonry, fascia, tenants, terrace
  [385,707,9.8,37,1,-22,0x995542,0x672a22,'Dakota'],
  [399,712,19.8,37,1,-22,0xe4c798,0x222729,'Dragonfly|Shady Lady|Vinyl'],
  [478,749,13.8,27,2,-22,0xd9b598,0x193947,'The Catch Sushi Bar'],
  [486,758,7.6,16,1,-19,0xc57a54,0x982f22,'Winner Winner'],
  [498,759,17.8,23,2,-22,0xe8dec5,0x8a2828,'Pizza Hut|Habibi Kebab|Downlow'],
  [540,767,21.8,22,2,-21,0xb67552,0x223739,'Mish Mosh|Rick Rolls|El Horno',true],
  [563,770,8.8,22,2,-22,0xd6c4a4,0x422438,'Minibar'],
  [574,770,11.8,27,2,-23,0xe1d8c6,0x183934,'Hummingbird',true],
  [605,781,10.8,18,1,-22,0x993e36,0x431b1e,'Lucky8'],
  [618,781,12.8,24,1,-22,0xceb58c,0x172540,'BL3'],
  [403,769,39.8,22,1,159,0xd1ac83,0x6e2822,'Rajdhani'],
  [452,793,13.8,25,3,158,0xa05b48,0x412728,'The Little Waffle Shop'],
  [495,806,30.8,17,1,159,0xdbccaa,0x292630,'Arashi',true],
  [533,825,8.8,25,1,159,0xd29b73,0x245046,'Kerā-la-Carte',true],
  [251,681,14.8,7,3,158,0xc5b99c,0x3d3330],
  [267,641,10.8,24,2,-23,0xa55e46,0x222a2c],
  [283,651,8.8,24,1,-33,0xdfc496,0x55362b],
  [302,654,26.8,41,5,-33,0xa7a69e,0x394551],
  [351,761,11.8,40,2,158,0x944d38,0x243832],
  [365,762,14.8,32,2,158,0xd9c8ad,0x463531],
  [375,771,10.8,41,0,158,0x765546,0x6a302c],
  [421,731,34.8,19,1,-22,0xc3b39b,0x383030],
  [440,789,11.8,25,2,158,0xb87851,0x173a38],
  [463,798,9.8,25,3,158,0xd9d5c7,0x354351],
  [475,807,5.8,34,1,158,0xd3b188,0x622c2a],
  [538,854,20.8,75,2,159,0xc8b499,0x313436],
  [557,764,7.8,32,2,-22,0x8b4e38,0x43362d],
  [562,835,9.8,22,5,159,0xb9baba,0x313e46],
  [572,845,17.8,33,1,159,0xc69270,0x391d23],
  [597,853,27.8,30,1,158,0xe3d1af,0x25413b],
  [618,855,12.8,17,2,158,0xb66d50,0x202932]
].map(([x,z,w,d,floors,yaw,wall,paint,names,terrace])=>{
  const count=Math.max(names?.split('|').length||1,Math.round(w/8)),span=w/count,front=d/2;
  const shops=Array.from({length:count},(_,i)=>({x:(i-(count-1)/2)*span,
    paint:[paint,0x502e31,0x28354a,0x34443c,0x59442e][i]}));
  const modern=floors>=3&&x!==452,brick=[267,351,440,557,618].includes(x);
  return {n:names?.replaceAll('|',' & ')||'Courtenay Place '+x,x,z,yaw,entranceZ:front,blocks:[[x,z]],
    courtenay:true,
    model(add,box){
      const trim=0xf1dfbe,iron=0x26272a,top=4.5+floors*3.65;
      box(0,top/2-1,0,w,top+2,d,wall);
      box(0,top+.12,0,w,.24,d,iron);
      const bays=Math.round(w/(brick?2.55:3.2)),pitch=w/bays;
      if(modern){
        for(let j=0;j<floors;j++){
          const y=6.15+j*3.65;
          box(0,y,front+.09,w-.62,2.76,.23,0x344756);
          box(0,y-1.43,front+.22,w,.25,.51,0x6c726f);
          for(let k=0;k<=bays*2;k++)box((k-bays)*pitch/2,y,front+.24,k%4?.085:.38,2.82,.33,wall);
        }
      }else for(let i=0;i<bays;i++){
        const u=(i-(bays-1)/2)*pitch;
        for(let j=0;j<floors;j++){
          const y=6.15+j*3.65;
          box(u,y,front+.08,1.93,2.65,.18,trim);
          box(u,y,front+.19,1.58,2.33,.1,0x294050);
          if(['Dakota','Minibar','Rajdhani','Arashi','Kerā-la-Carte'].includes(names)){
            for(const [r,c,offset] of [[.965,trim,.09],[.79,0x294050,.2]])
              add(new T.CylinderGeometry(r,r,.12,16).rotateX(Math.PI/2),c,u,y+.84,front+offset);
          }
          box(u,y,front+.27,.075,2.38,.08,trim);
          box(u,y+.64,front+.27,1.65,.08,.08,trim);
          box(u,y-1.33,front+.19,2.18,.16,.45,trim);
        }
        if(i%2===0)box(u-pitch/2+.14,top/2+2.1,front+.12,.28,top-4,.28,trim);
      }
      for(const y of [4.34,top-.22,top+.68])box(0,y,front+.17,w,.22,.48,trim);
      box(0,top+.32,front-.08,w,.74,.41,wall);
      if(!modern&&w<16){
        box(0,top+.98,front,w*.53,.65,.46,wall);
        box(0,top+1.37,front,w*.56,.16,.58,trim);
      }
      if(brick)for(let k=0;k<2*bays;k++)
        box((k+.5)*pitch/2-w/2,top-.5,front+.22,.27,.45,.43,trim);
      for(const side of [-1,1])for(let k=0;k<Math.min(4,Math.floor(d/3));k++)
        for(let j=0;j<floors;j++)box(side*(w/2+.04),6.15+j*3.65,front-2-k*3,.12,2.18,1.52,0x344553);
      for(const s of shops){
        const u=s.x;
        box(u,1.7,front+.09,span-.15,3.6,.2,s.paint);
        box(u,1.68,front+.22,span-.65,2.57,.08,0x233642);
        const panes=Math.ceil(span/1.65);
        for(let i=1;i<panes;i++)box(u+span*(i/panes-.5),1.59,front+.3,.11,3.18,.12,s.paint);
        box(u,2.59,front+.31,span-.32,.09,.13,0xc7985b);
        const door=u+(span*.5-1.34)*(x%2?1:-1);
        box(door,1.43,front+.36,1.85,2.95,.18,iron);
        for(const side of [-1,1]){
          box(door+side*.44,1.38,front+.47,.76,2.46,.07,0x16232a);
          box(door+side*.13,1.23,front+.54,.045,.58,.07,0xe2b275);
          box(u+side*(span/2-.14),1.8,front+.32,.25,3.9,.49,s.paint);
        }
        box(u,.26,front+.31,span-.22,.52,.21,s.paint);
        if([385,440,478,533,557,572,618].includes(x)){
          const stripes=Math.ceil(span/.56);
          for(let k=0;k<stripes;k++){
            const shade=k%2?0xd8c5a3:s.paint;
            const at=u+((k+.5)/stripes-.5)*span;
            add(new T.BoxGeometry(span/stripes,.08,1.93).rotateX(.34),shade,at,3.66,front+1);
            box(at,3.21,front+1.91,span/stripes,.29,.09,shade);
          }
        }else{
          box(u,3.77,front+1,span-.03,.22,2,iron);
          box(u,3.72,front+1.92,span-.03,.36,.2,s.paint);
          for(const side of [-1,1]){
            const at=u+side*(span/2-.57);
            add(new T.BoxGeometry(.055,2.14,.055).rotateX(-.96),iron,at,4.46,front+1.02);
            box(at,3.61,front+.94,.48,.1,.38,0xffdb99);
          }
        }
        if(terrace)for(const side of [-1,1]){
          const tx=u+side*Math.min(3,span*.31);
          add(new T.CylinderGeometry(.46,.46,.08,12),0xad7446,tx,.78,front+1.42);
          box(tx,.35,front+1.42,.13,.8,.13,iron);
          for(const dir of [-1,1]){
            box(tx+dir*.62,.21,front+1.42,.4,.47,.45,s.paint);
            box(tx+dir*.81,.65,front+1.42,.07,.5,.45,s.paint);
          }
        }
      }
    }};
});

// New World Wellington City, 279 Wakefield Street. Simplified OSM way
// 26509771 in metres, +Z towards the customer car park (way 25517348).
function wellingtonNewWorld(add,box){
  const cream=0xded7c8,red=0xb51029,metal=0x51585c,glass=0x284350;
  const plan=[[25,-28],[-31,-37],[-36,-19],[-35,-17],[-29,-17],[-29,24],
    [-27,24],[-27,32],[-36,32],[-36,35],[-26,36],[8,35],[8,30],
    [32,30],[32,34],[37,34],[35,20],[29,20],[29,8],[36,8],[35,-18],[26,-18]];
  wellingtonFootprint(add,plan,-3,8.6,cream);
  wellingtonFootprint(add,plan,8.6,9,metal);
  box(0,9.27,0,48,.55,48,0xb6baba);
  for(let i=-2;i<=2;i++){
    box(i*8,9.65,-5,2,.24,31,0xd6e0e2);
    box(i*8,10,17,4,1.3,3,metal);
  }
  // Glazed lobby, sliding doors and a continuous canopy over the footpath.
  box(-9,5,35.58,33.8,10,1.2,cream);
  box(-9,8.14,36.24,34,2.98,.24,red);
  box(-9,2.75,36.24,33.5,5.5,.2,glass);
  for(let i=-8;i<=8;i++)box(-9+2*i,2.75,36.4,.11,5.5,.12,metal);
  for(const x of [-16,-2]){
    box(x,1.65,36.5,5,3.3,.25,metal);
    for(const side of [-1,1])box(x+side*1.18,1.6,36.66,2.25,3.08,.12,0x172832);
    box(x,1.25,36.74,4.6,.15,.05,red);
  }
  box(-9,4.12,38,34,.32,4.2,metal);
  box(-9,4.18,40.12,34,.48,.15,red);
  for(let x=-25;x<=7;x+=8)box(x,1.9,39.7,.24,4.6,.24,metal);
  box(20,6.9,30.1,24,1.35,.24,red);
  for(let i=0;i<8;i++)box(9.6+i*3,3,30.09,2.65,4,.15,glass);
  // Wakefield frontage and the recessed service bay.
  box(35.62,6.8,-5,1.2,2.55,26,red);
  for(let i=0;i<8;i++)box(35.55,2.7,6.4-i*3.2,1.1,3.45,2.9,glass);
  box(29.1,2.25,14,.3,4.5,9,metal);
  for(let i=0;i<10;i++)box(29.3,.3+i*.42,14,.14,.1,9,cream);
}

// Esri World Imagery z19, 516691/328283–4 (~0.225 m/px).
// The aisles follow Chaffers Street, skewed relative to the shop frontage.
const CHAFFERS_WIDTH=2.65,CHAFFERS_DEPTH=5.3,CHAFFERS_YAW=11.7;
const CHAFFERS_C=Math.cos(CHAFFERS_YAW*Math.PI/180),CHAFFERS_S=Math.sin(CHAFFERS_YAW*Math.PI/180);
function chaffersPoint(u,v){
  return [-13.5+CHAFFERS_C*u+CHAFFERS_S*v,71.9-CHAFFERS_S*u+CHAFFERS_C*v];
}
// Start along aisle, number of bays, back line, direction towards aisle.
// Split both islands at the pedestrian crossing and mature trees.
const CHAFFERS_ROWS=[];
for(const spine of [0,-16]){
  for(const side of [-1,1]){
    for(const [start,count] of [[0,6],[27,spine===0?4:6]])
      CHAFFERS_ROWS.push([start,count,spine,side]);
  }
}
// Keep the narrow western verge clear of the Chaffers Street driveway.
function chaffersClearance(x,z){
  const u=(x+13.5)*CHAFFERS_C-(z-71.9)*CHAFFERS_S;
  const v=(x+13.5)*CHAFFERS_S+(z-71.9)*CHAFFERS_C;
  if(u>17&&u<21&&v>-30&&v<6)return true;
  return CHAFFERS_ROWS.some(([start,n,spine,side])=>u>start-.5&&u<start+n*CHAFFERS_WIDTH+.5&&
    (v-spine)*side>-.5&&(v-spine)*side<CHAFFERS_DEPTH+.5);
}
// Pick once per session so returning to the store preserves the same cars.
function wellingtonChaffersStock(){
  const types=['fit14','fit08','fit20','nhw20','hybrid12','crv','gti7','cl7','e90323','f56','gt86'];
  const pick=a=>a[Math.floor(Math.random()*a.length)],cars=[];
  for(const [start,n,spine,side] of CHAFFERS_ROWS){
    const bays=Array.from({length:n},(_,i)=>i);
    const count=n-1-Math.floor(Math.random()*2);
    for(let i=0;i<count;i++){
      const [bay]=bays.splice(Math.floor(Math.random()*bays.length),1);
      const [x,z]=chaffersPoint(start+(bay+.5)*CHAFFERS_WIDTH,spine+side*CHAFFERS_DEPTH/2);
      cars.push([pick(types),Math.random(),x,z,CHAFFERS_YAW+pick([0,180])]);
    }
  }
  return cars;
}
const CHAFFERS_CARS=wellingtonChaffersStock();
function wellingtonNewWorldLot(strip){
  // Follow the tapered property boundaries. Keep the Chaffers and Cable
  // Street access lanes clear of the perpendicular parking rows.
  for(let z=36;z<88;z++){
    const left=z<44?-15-2.2*(z-36):-33+.2*(z-44);
    const right=z<74?37.5:37.5-4.47*(z-74);
    strip(left,right,z,z+1,0x68696a);
  }
  // Carry the apron under the full canopy, including the triangular gap
  // between the tapered car park and the Cable Street end of the lobby.
  for(let z=36;z<41;z++)strip(-26,-15-2.2*(z-36),z,z+1,0x858585);
  strip(-26,8,35,36,0x858585);
  strip(8,32,30,36,0x858585);
  strip(32,37,34,36,0x858585);
  const mark=(x,r,z,end)=>strip(x,r,z,end,0xeeeeea,.018,chaffersPoint);
  for(const [start,n,spine,side] of CHAFFERS_ROWS){
    const limit=spine+side*CHAFFERS_DEPTH;
    for(let i=0;i<=n;i++){
      const x=start+i*CHAFFERS_WIDTH;
      mark(x-.05,x+.05,Math.min(spine,limit),Math.max(spine,limit));
    }
    if(side<0)mark(start,start+n*CHAFFERS_WIDTH,spine-.05,spine+.05);
  }
  // Esri z19: the clear perimeter stalls turn 90 degrees at the east kerb.
  // Leave the entrance road, tree islands and loading doors unmarked.
  for(let i=0;i<=7;i++)strip(32,37,41+i*2.6,41.09+i*2.6,0xeeeeea,.018);
  for(let i=0;i<=5;i++)strip(15+i*2.55,15.09+i*2.55,30.8,35.8,0xeeeeea,.018);
  for(let v=-29;v<5;v+=.95)mark(18,20.5,v,v+.44);
}

function wellingtonShopSign(mesh,{text,x,y,z,w,h=.78,paint,ink=0xfff1ce,yaw=0,pitch=0,roll=0}){
  const mat=asset('mat:courtenay:'+text+':'+w+':'+h+':'+paint+':'+ink,()=>{
    const canvas=document.createElement('canvas');
    canvas.width=1024;canvas.height=Math.round(1024*h/w);
    const ctx=canvas.getContext('2d');
    if(paint!=null){
      ctx.fillStyle='#'+paint.toString(16).padStart(6,'0');
      ctx.fillRect(0,0,canvas.width,canvas.height);
    }
    ctx.fillStyle='#'+ink.toString(16).padStart(6,'0');
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='bold '+Math.round(canvas.height*.79)+'px Arial, sans-serif';
    ctx.fillText(text,512,canvas.height*.54,960);
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
    return new T.MeshBasicMaterial({map,alphaTest:paint==null?.4:0});
  });
  const sign=new T.Mesh(asset('geo:courtenay:'+w+':'+h,()=>new T.PlaneGeometry(w,h)),mat);
  sign.position.set(x,y,z);sign.rotation.set(pitch,yaw,roll,"YXZ");
  mesh.add(sign);
}

// 30 Tory Street. LINZ Wellington City 2025 DSM BQ31_10000_0304:
// pavement ~2 m, front roof ~12 m, rear roof ~30 m. +X faces Tory.
function wellingtonCabriole(add,box){
  const {beam}=queensKit(add,box);
  const cream=0xe0d7c5,sand=0xb8ad9c,green=0x327566,glass=0x354c51;
  box(-9,11.8,0,16,27.6,19,sand);
  box(-9,26.8,.6,13,2.4,16,cream);
  box(-9,28.12,.6,13.4,.24,16.4,0x865848);
  for(const z of [-6.4,7.6])box(-.75,13,z,2.2,30,2.6,cream);
  for(let i=0;i<7;i++){
    const y=2.2+i*3.68;
    for(const z of [-3.7,-.9,1.9,4.7]){
      box(-.96,y,z,.18,2.46,2.06,cream);
      box(-.82,y,z,.14,2.2,1.86,glass);
      box(-.73,y,z,.06,2.2,.06,green);
    }
    for(const x of [-12,-4])box(x,y,-9.54,.83,1.55,.12,glass);
    if(i>2){
      box(-.1,y-1.15,.5,1.8,.15,5.6,green);
      for(let k=0;k<=14;k++)box(.78,y-.66,-2.3+k*.4,.055,.98,.055,green);
      box(.78,y-.16,.5,.09,.08,5.7,green);
    }
  }
  // Return flights on the north wall, with intermediate landings.
  for(const x of [-7.6,-1.3])box(x,10.4,-12.25,.14,24,.14,green);
  for(let i=0;i<7;i++){
    const y=.3+i*3.68;
    for(const x of [-7,-1.9])box(x,y,-10.97,1.45,.15,2.7,green);
    if(i===6)continue;
    for(const s of [-1,1]){
      const z=-11.05+s*.63;
      const point=(t,h)=>[-4.45+s*(2*t-1)*1.94,y+1.84*(t+(s<0?1:0))+h,z-.6];
      for(let k=0;k<10;k++){
        const [x,h]=point((k+.5)/10,0);
        box(x,h,z,.41,.115,1.18,green);
        box(x,h+.46,z-.6,.045,.92,.045,green);
      }
      for(const h of [0,.93])beam(point(0,h),point(1,h),h?.045:.09,green);
    }
  }
  // Recessed balconies and the central barred gate.
  box(7.1,3.85,0,13.6,11.7,18.8,cream);
  for(const y of [5.55,8.35]){
    box(13.95,y,0,.14,2.44,18,glass);
    for(const z of [-8.9,-3,3,8.9])box(15,y,z,2.3,2.85,.19,cream);
    box(15.94,y-.92,0,.18,1.03,18.8,cream);
    box(15,y+1.34,0,2.8,.17,19,0xede7da);
  }
  for(const s of [-1,1]){
    box(15,1.22,s*6.27,2.3,5.76,6.22,sand);
    box(16.2,1.45,s*6.3,.12,1.91,.9,glass);
  }
  box(15.87,1.36,0,.15,2.72,6.4,0x172925);
  for(let i=-13;i<=13;i++)box(16,1.35,i*.23,.07,2.7,.06,green);
  box(16,3.58,0,.34,1.72,6.4,sand);
  for(const z of [-9.28,-3.14,3.14,9.28]){
    box(16.19,2,z,.36,6.1,.37,cream);
    box(16.19,5.07,z,.48,.13,.48,cream);
    add(new T.SphereGeometry(.16,8,6),cream,16.19,5.26,z);
  }
  for(let i=0;i<48;i++){
    const z=(i-23.5)*.388,h=4.42+.18*Math.cos(z*1.01);
    box(16.03,h-.19,z,.29,.53,.39,sand);
    box(16.05,h+.1,z,.36,.07,.39,cream);
  }
  // Keep the gap to the north of the gate and a separate pedestrian opening.
  const inks=[0x277f90,0xe6ae39,0xbf4943,0x946587,0x416c94,0x519582],black=0x242434;
  for(let i=0;i<17;i++){
    if(i===14)continue;
    const z=-11.6-i*2.9,c=inks[i%6];
    box(16.15,.96,z,.15,2.48,2.9,c);
    box(16.15,2.23,z,.19,.09,2.9,black);
    box(16.15,.13,z,.22,.25,2.9,0x817e70);
    if(i<3){
      for(let j=0;j<6;j++){
        const path=new T.CatmullRomCurve3(Array.from({length:10},(_,k)=>
          new T.Vector3(16.25,.3+k*.2,z-1.18+j*.46+.16*Math.sin(k*.84))));
        add(new T.TubeGeometry(path,14,.1,5,false),j%2?black:cream,0,0,0);
      }
    }else{
      const disc=(x,y,u,w,h,color)=>add(new T.CircleGeometry(1,16).scale(w,h,1).rotateY(Math.PI/2),color,x,y,z+u);
      if(i>=12){
        // Overlapping silhouettes at the pedestrian opening.
        for(let j=0;j<3;j++){
          const u=.95-j*.96;
          box(16.24,1.23,u,.055,1.92,.96,inks[(i+j)%6]);
          disc(16.28,1.48,u+.1,.34,.14,black);
          disc(16.3,1.48,u+.1,.25,.09,cream);
          disc(16.32,1.48,u+.19,.085,.085,black);
          disc(16.29,1.1,u+.44,.22,.1,inks[(i+j)%6]);
        }
        continue;
      }
      if(i!==10&&i!==5){
        for(let j=0;j<3;j++){
          const pts=Array.from({length:12},(_,k)=>new T.Vector3(16.25+j*.04,
            1.2+.55*Math.sin((i+k/11)*3.14+j*.72),1.45-k*2.9/11));
          add(new T.TubeGeometry(new T.CatmullRomCurve3(pts),14,.145,6,false),
            inks[(i+j+2)%6],0,0,z);
        }
        continue;
      }
      disc(16.24,1.18,0,1.14,.89,inks[(i+3)%6]);
      disc(16.26,1.33,.1,.85,.38,black);
      disc(16.28,1.33,.1,.73,.3,cream);
      disc(16.3,1.33,.1,.28,.28,black);
      disc(16.32,1.42,.19,.07,.07,cream);
    }
  }
  box(-4,-.77,-35,38,1.5,44,0x56595a);
  for(const [start,z,count] of TORY_ISLANDS)for(let i=0;i<=count;i++)
    box(start+i*2.55,.01,z,.09,.025,10,0xede7da);
  for(const [start,count] of TORY_FENCE)for(let i=0;i<=count;i++)
    box(11.9,.01,start+i*2.55,5,.025,.09,0xede7da);
}
// Esri World Imagery z19, aligned to the mural fence and apartment wall.
// Two double rows face across the lot. Only the short fence bays face Tory.
const TORY_ISLANDS=[[-22.5,-43.6,11],[-22.5,-26.9,11]];
const TORY_FENCE=[[-51.1,3],[-39,1],[-32,3]];
function wellingtonToryLotCars(){
  const cars=[];
  function park(x,z,yaw,k){
    if(k%5>1)cars.push([['fit14','crv','gti7','cl7'][k%4],(k%13)/13,x,z,yaw,false,0]);
  }
  for(const [start,z,count] of TORY_ISLANDS)for(const side of [-1,1])for(let i=0;i<count;i++)
    park(start+(i+.5)*2.55,z+side*2.5,side>0?0:180,i*17+Math.round(-z)+side);
  for(const [start,count] of TORY_FENCE)for(let i=0;i<count;i++)
    park(11.9,start+(i+.5)*2.55,-90,i+Math.round(-start));
  return cars;
}

// 25 Tory Street occupies the north end of a shared block. Local +Z looks
// west across Tory, +X runs south towards Courtenay Place.
function wellingtonDragons(add,box){
  const cream=0xdbcab1,iron=0x282a2b,glass=0x324957,red=0x922127,gold=0xd6a359;
  const brick=0x975747,stone=0xe5d2ae,shade=0x68463c;
  // One shell for both frontages. The recessed ground floor leaves room
  // for the shop windows, soffits and suspended verandas.
  box(-17.75,1,-1,11.9,6,17,iron);
  box(8.6,1,-1,29.2,6,17,iron);
  box(-8.9,1,-4.75,5.8,6,9.5,iron);
  box(0,7.8,-.7,47.4,7.6,17.6,brick);
  box(0,11.65,-.7,47.4,.18,17.6,0x565456);
  for(const x of [-13,8]){
    box(x,12.28,-3,5,1.2,3,0x88857b);
    box(x,12.93,-3,5.2,.16,3.2,0xbab5aa);
    for(const dx of [-1.1,1.1])add(new T.CylinderGeometry(.83,.83,.12,12),iron,x+dx,13.05,-3);
  }

  // Distances measured outwards from each ground-floor shopfront.
  function frontage(panel,start,length,bays,firstShop,tenants){
    for(const [y,h,t,c] of [[4.48,.25,.93,stone],[8.05,.16,.8,shade],
      [11.29,.26,.93,stone],[11.85,.88,.62,brick],[12.34,.16,1,stone]]){
      panel(start+length/2,y,t/2,length,h,t,c);
    }
    const pitch=length/bays;
    for(let i=0;i<bays;i++){
      const u=start+pitch*(i+.5);
      for(const y of [6.24,9.73]){
        panel(u,y,.63,2.22,2.74,.16,stone);
        panel(u,y,.73,1.92,2.44,.09,i%4===1?0x405a66:glass);
        panel(u,y,.81,.085,2.48,.09,cream);
        panel(u,y+.57,.81,1.95,.085,.09,cream);
        panel(u,y-1.37,.79,2.4,.16,.49,stone);
      }
      if(i%2===0)panel(u-pitch/2+.18,7.99,.71,.33,7.15,.33,shade);
      for(const dx of [-.71,0,.71])panel(u+dx,11.65,.69,.31,.44,.27,stone);
    }
    const span=(length-firstShop)/tenants.length;
    for(const [i,paint] of tenants.entries()){
      const u=start+firstShop+span*(i+.5);
      panel(u,1.92,.08,span-.1,3.84,.21,paint);
      const step=(span-.52)/4;
      for(let k=0;k<4;k++){
        const x=u+(k-1.5)*step,door=k===(i%2?2:1);
        panel(x,door?1.54:1.82,.21,step-.11,door?3.06:2.48,.1,door?0x1b3038:glass);
        panel(x,2.56,.29,step,.08,.09,iron);
        if(door)panel(x+.38,1.28,.34,.05,.73,.09,stone);
        else panel(x,.54,.29,step,.09,.18,stone);
      }
      panel(u,3.56,.85,span-.04,.17,1.7,iron);
      panel(u,3.58,1.65,span-.04,.48,.16,paint);
      panel(u,3.39,1.74,span-.04,.055,.045,cream);
      for(const side of [-1,1]){
        const x=u+side*(span/2-.22);
        panel(x,1.76,.21,.24,3.52,.44,shade);
        panel(x,3.43,.9,.75,.12,.32,0xffdfaa);
        panel(x,4.14,1.5,.055,.7,.055,iron);
        panel(x,4.46,1.08,.055,.07,.92,iron);
      }
    }
  }
  frontage((u,y,t,w,h,d,c)=>box(23.2+t,y,-u,d,h,w,c),
    -7.5,17,6,0,[0x373433,0x204446,0x572f32]);
  box(23.99,3.56,8.32,1.58,.48,1.64,0x373433);
  box(23.29,1.62,7.58,.56,4.5,.56,shade);
  box(23.68,8.12,8.04,1.04,8.36,1.12,brick);
  box(23.98,12.34,8.35,.63,.16,.65,stone);
  // The Tory elevation continues across the covered driveway to Courtenay.
  const cx=-17.73,jade=0x53978b;
  box(0,7.83,8.32,47.4,7.66,.48,cream);
  for(let i=0;i<8;i++){
    const x=-23.7+(i+.5)*5.925;
    box(x,9.95,8.59,5.55,2.84,.14,glass);
    for(let j=-2;j<=2;j++)box(x+j*1.09,9.95,8.7,.07,2.84,.09,iron);
    box(x,10.55,8.71,5.5,.06,.08,iron);
    for(const s of [-1,1]){
      const u=x+s*1.07;
      if(i<3){
        box(u,6.16,8.61,2.14,2.16,.14,glass);
        box(u+s*1.55/2,6.38,8.74,.6,.075,.09,cream);
        box(u,6.16,8.71,.075,2.16,.09,cream);
      }else{
        for(const offset of [-.6,.6]){
          box(u+offset,6.16,8.64,1,2.12,.16,stone);
          box(u+offset,6.16,8.74,.85,1.96,.08,glass);
          box(u+offset,6.58,8.8,.87,.075,.06,cream);
        }
      }
      box(u,5.04,8.73,2.23,.13,.29,stone);
    }
    box(x,6.16,8.75,.085,2.21,.08,cream);
    box(x-2.76,7.92,8.68,.34,7.72,.32,stone);
    box(x-2.76,8.19,8.75,.55,.29,.42,cream);
    box(x-2.76,11.52,8.91,.14,.33,.69,stone);
  }
  for(const y of [4.4,7.72,8.19,11.45])box(0,y,8.74,47.4,.14,.32,stone);
  box(0,11.77,8.62,47.4,.22,1.29,cream);
  box(0,11.93,9.21,47.4,.14,.14,0x465854);
  const lane=-8.9,steel=0x393e41;
  for(const side of [-1,1]){
    box(lane+side*2.86,1.46,4.3,.16,5.04,8.36,0x907c65);
    box(lane+side*2.78,2,8.49,.19,4,.19,steel);
  }
  box(lane,1.5,.12,5.62,5,.16,0x272422);
  box(lane,.035,4.18,5.58,.07,8.32,0x504c46);
  const arch=new T.Shape();
  arch.moveTo(-2.8,3);arch.quadraticCurveTo(0,4.85,2.8,3);
  arch.lineTo(2.8,4.34);arch.lineTo(-2.8,4.34);arch.closePath();
  add(new T.ExtrudeGeometry(arch,{depth:.29,bevelEnabled:false}),0x9a896f,lane,0,8.22);
  box(lane,4.43,8.74,5.9,.15,1.24,steel);
  for(let i=-4;i<=4;i++){
    box(lane+i*.68,4.28,8.81,.075,.18,1.11,steel);
    add(new T.SphereGeometry(.105,8,6),0xffefd4,lane+i*.68,4.15,9.14);
  }
  // Green display panels under the lower, charcoal shop awning.
  for(let i=0;i<14;i++){
    const x=-4.94+i*2.08;
    box(x,1.67,7.69,2.03,3.34,.25,i%2?0x69794e:0x58694a);
    for(const side of [-1,1])
      add(new T.BoxGeometry(.31,1.85,.04).rotateZ(side*.48),0x81905d,x+side*.37,1.55,7.84);
    box(x,3.32,8.36,2.08,.18,1.72,steel);
    box(x,3.42,9.18,2.08,.38,.15,steel);
  }
  // Recessed double doors and projecting glazed display windows.
  box(cx,1.94,7.56,11.8,3.88,.1,glass);
  for(const s of [-1,1]){
    box(cx+s*4.41,1.93,8.03,2.92,3.86,.92,0x415663);
    box(cx+s*4.41,.55,8.51,2.92,1.1,.06,red);
    add(new T.BoxGeometry(1.77,3.84,.08).rotateY(-s*.52),glass,cx+s*2.2,1.92,8.04);
    for(const dx of [1.45,2.95,5.84])box(cx+s*dx,1.92,dx===1.45?7.65:8.55,.075,3.84,.08,iron);
    for(const dir of [-1,1])
      add(new T.BoxGeometry(.06,1.39,.08).rotateZ(dir*s*.47),gold,cx+s*.81,1.31+dir*.61,7.72);
  }
  box(cx,1.29,7.69,.08,2.58,.09,iron);
  box(cx,2.58,7.69,2.96,.09,.09,iron);
  box(cx,3.91,8.29,11.84,.22,1.58,iron);
  box(cx,4.25,9,11.84,.54,.16,0x284845);
  for(const y of [4,4.5])box(cx,y,9.1,11.84,.045,.08,jade);
  for(let i=0;i<24;i++){
    const x=cx+(i-11.5)*.49;
    box(x-.245,4.25,9.1,.035,.5,.06,jade);
    for(const [u,v] of [[-.1,0],[.1,0],[0,-.1],[0,.1]])
      add(new T.TorusGeometry(.103,.023,4,8),jade,x+u,4.25+v,9.12);
  }
  for(let i=-3;i<=3;i++)add(new T.CylinderGeometry(.14,.14,.04,10),0xffebbb,cx+i*1.55,3.79,8.85);
  box(cx+1.65,3.36,8.36,.12,.9,1.38,iron);
  // Gold roundel with a blue rim on the right display window.
  const badge=cx+4.41;
  add(new T.CircleGeometry(.92,32),gold,badge,1.16,8.57);
  add(new T.TorusGeometry(.91,.06,5,32),0x5794ad,badge,1.16,8.6);
  const stroke=(points,radius,color=iron,depth=8.61)=>{
    const path=new T.CatmullRomCurve3(points.map(([x,y])=>new T.Vector3(x,y,depth)));
    add(new T.TubeGeometry(path,24,radius,6,false),color,badge,1.16,0);
  };
  stroke([[-.52,-.4],[-.32,-.65],[.12,-.62],[.56,-.24],[.53,.32],[.12,.56],[-.24,.28]],.105);
  stroke([[-.49,-.41],[-.12,-.51],[.17,-.25],[-.15,-.15],[-.2,-.37]],.054);
  stroke([[.55,-.04],[.2,.12],[.03,.01],[-.23,.06]],.064);
  for(let i=0;i<8;i++){
    const a=i*.34-.94;
    add(new T.ConeGeometry(.085,.22,4).rotateZ(a-1.57),iron,badge+.69*Math.cos(a),1.16+.69*Math.sin(a),8.6);
  }
  add(new T.SphereGeometry(.19,10,6).scale(1.22,1,.55),iron,badge-.24,1.46,8.66);
  box(badge-.48,1.38,8.65,.32,.14,.14,iron);
  for(const dx of [-.1,.07])stroke([[-.23+dx,.39],[-.18+dx,.58],[-.04+dx,.7]],.04);
  stroke([[-.57,.24],[-.71,.38],[-.65,.49]],.024);
  add(new T.CircleGeometry(.049,10),0xffedac,badge-.33,1.49,8.79);
  add(new T.CircleGeometry(.11,12),red,badge-.56,1.09,8.62);
}

// Local +Z faces the road. Cambridge and Kent are opposite carriageways.
// Each row uses [first bay centre, z, count, vacant indices]. The same
// coordinates drive the paint and the parked stock.
const WELLINGTON_TERRACE_DEALERS=[
  {n:'Gazley · 41 Cambridge Terrace',x:551,z:1010,yaw:68.5,blocks:[[551,1010],[549,1023]],
    width:24,front:12,back:-10,height:6.9,site:[-17.4,8.3,-10,12.6],
    outline:[[-16,-2],[-16,5.7],[-9,12],[8,12]],
    inside:[[-12,'vipervx',2],[-5,'f458italia',7],[5,'c6z06']],
    rows:[],used:[],style:'gazley'},
  {style:'armstrong'},
  // 75 Cambridge: polygonal Mitsubishi hall and separate Mercedes-Benz frontage.
  {n:'Gazley · 75 Cambridge Terrace',x:407,z:1334,yaw:68,blocks:[[396,1330]],
    entranceX:-17.5,width:29,front:15,back:-12,height:8.7,site:[-45,27,-11,28],
    outline:[[-31,0],[-22,15],[-13,15],[-8,11],[-8,5],[-2,2]],
    inside:[[-26,'evo3',1,0],[-21,'evo3',9],[-15,'evo3',9],[-11,'evo3',-.3,0]],
    secondHall:{outline:[[.5,-12.2],[26.5,-12.2]],rear:-27.8,
      inside:[[4,'saloon03',-16.6,-16],[14,'saloon03',-17,12],[21,'saloon03',-16.7,-14]]},
    rows:[[-42,24,5,[2]],[-18,23.8,5,[1,3]],[5.2,23.3,7,[]],[5.2,16.5,7,[3]],
      [5.2,9.4,7,[2]],[5.2,2.9,7,[0]],[-42,13,3,[1]]],
    used:['saloon03','evo3','pickup15','utility16','saloon03','evo3','crv'],style:'star'},
  {n:'Gazley · 38 Kent Terrace',x:585,z:1095,yaw:-112,blocks:[[600,1088],[598,1103]],
    width:32,front:1,back:-22,height:7.8,site:[-26,37,-21,6.5],
    outline:[[-16,3],[-5,3],[-5,-1],[16,-1]],
    inside:[[-12.5,'golf7tsi'],[-7.5,'gti7'],[6,'golf7r',-5],[12,'gti7',-5]],
    rows:[[-24,2,3,[1]],[0,3,4,[1]],[18.5,2,6,[2]],[18.5,-8,6,[3]],[18.5,-17,6,[0,4]]],
    used:['golf7tsi','gti7','golf7r','fit14','golf7tsi','f56'],style:'vw'},
  {n:'Rutherford & Bond Toyota · 54 Kent Terrace',x:560,z:1218,yaw:-111.43,blocks:[[560,1218]],
    entranceX:-15,entranceZ:3.4,site:[-29.5,29.6,-27.3,27.8],
    used:['utility16','pickup15','hybrid12','sedan05','prado14','gr86','nhw20','liftback10'],style:'toyota'},
  {n:'Honda Store Wellington · 65 Kent Terrace',x:518,z:1327,yaw:-111.93,blocks:[[518,1327]],
    entranceX:4,entranceZ:25,site:[-46,24.3,-33.7,29],
    used:['fit14','crv','cl7','fit20','ep3','dc5is','fit08','ek9'],style:'honda'},
  {n:'Armstrong’s BAIC · Kent Terrace',x:486,z:1365,yaw:-111.93,blocks:[[486,1365],[516,1372]],
    entranceX:-2.1,entranceZ:4,site:[-21.2,5.4,-12.65,12.2],
    used:['utility16','crv','saloon03','sq7','hybrid12'],style:'baic'}
].map(wellingtonTerraceDealer);

// LINZ Wellington 2025, BQ31_1000_2236. +X points to Fifeshire Ave,
// +Z to Cambridge Tce. The two showrooms face perpendicular directions.
function wellingtonArmstrong({run,box,details,signs,panes}){
  const silver=0xbdc5cb,metal=0x7e898e,white=0xf6f6f3,ink=0x22282c,glass=0x364d59,red=0xc01a27;
  const stock=[],bays=[];
  function car(id,u,v,angle,inside=false){
    stock.push([id,Math.random(),u,v,angle,inside]);
  }
  function floor(x0,x1,z0,z1){
    box((x0+x1)/2,-.88,(z0+z1)/2,x1-x0,2.24,z1-z0,0x96999a);
  }
  function rings(face,t,h,r,d){
    for(let i=0;i<4;i++){
      const [x,y,z]=face.at(t+(i-1.5)*r*1.48,h,d);
      details.push(add=>add(new T.TorusGeometry(r,r*.13,6,32).rotateY(face.angle),silver,x,y,z));
    }
  }
  // Audi: the glazed gable faces Cambridge. The long curved eave runs
  // down the side of the car yard, from the street towards Porsche.
  floor(-13.4,3.6,.8,24.8);
  const end=run([-13.4,24.8],[3.6,24.8]),audi=run([3.6,24.8],[3.6,.8]);
  end.glazing(6.42,2.5,metal);
  audi.glazing(6.42,3,metal);
  const roof=u=>9.64-.026*(u+7.4)**2;
  for(let i=0;i<20;i++){
    const u=-13.4+.85*i,y=roof(u),dy=roof(u+.85)-y;
    const tilt=Math.atan2(dy,.85),len=Math.hypot(.85,dy);
    details.push(add=>{
      add(new T.BoxGeometry(len+.024,.17,24.9).rotateZ(tilt),silver,u+.425,y+dy/2,12.85);
      for(const v of [1,7,13,19,24.9])
        add(new T.BoxGeometry(len+.04,.22,.14).rotateZ(tilt),metal,u+.425,y+dy/2-.18,v);
    });
    const h=y+dy/2-6.4;
    end.panel(.85*i+.425,6.4+h/2,0,.86,h,.12,0x526977);
    if(i%3===0)end.panel(.85*i,6.4+h/2,.09,.075,h,.09,silver);
  }
  end.panel(3.1,4.04,.12,3.36,7.65,.34,metal);
  for(let i=0;i<33;i++)end.panel(3.1,.52+i*.218,.32,3.3,.033,.04,silver);
  rings(end,3.1,5.6,.48,.43);
  end.label('66',6,3.1,1.2,.92,null,white,.2);
  end.band(4.2,.09,metal);
  end.band(6.41,.095,silver);
  end.panel(8,7.77,.125,14,.075,.095,silver);
  audi.band(4.35,1.15,glass);
  audi.band(3.72,.13,silver);
  rings(audi,3.25,4.43,.52,.24);
  audi.label('Audi',6.94,4.4,3.2,1.13,null,red,.25);
  audi.label('Armstrong’s',20,4.37,6.6,.98,null,white,.25);
  for(let j=0;j<5;j++)box(2.5+j*.43,7.24-j*.22,12.86,.25,.11,24.68,silver);
  for(let j=0;j<9;j++){
    const v=1+j*3;
    details.push(add=>add(new T.BoxGeometry(2.54,.1,.14).rotateZ(-.48),silver,3.4,6.77,v));
  }
  for(let j=0;j<=8;j++){
    const v=24.8-j*3;
    details.push(add=>add(new T.CylinderGeometry(.093,.14,6.69,10).rotateZ(-.185),metal,4.15,3.43,v));
    box(4.15,6.24,v,1.74,.14,.14,silver);
  }
  box(-13.37,4.28,12.8,.2,8.57,24,ink);
  box(-9.66,4.33,12.8,7.5,.32,24,white);
  box(-5.97,5.05,12.8,.1,1.18,24,glass);
  box(-5.95,5.7,12.8,.14,.1,24,silver);
  box(-4.9,4.23,.87,17,8.45,.2,metal);
  for(const v of [4.8,10.6,16.4,22]){
    car('sq7',-.75,v,90,true);
    box(-.75,6.13,v,2.7,.09,.54,white);
    box(-6,2.2,v,.22,4.25,.22,white);
  }
  box(-4.7,1.43,21.7,.24,2.53,3.5,red);

  // Porsche faces back across the same forecourt. The outer corner
  // turns onto Fifeshire Avenue and the inner return meets the link.
  const curve=[[.8,-13.4],[9.4,-13.4],[11,-13.65],[12.45,-14.34],
    [13.52,-15.48],[14.04,-16.95],[14.2,-18.4],[14.2,-23.8]];
  const plan=[[.8,-23.8],...curve];
  details.push(add=>{
    wellingtonFootprint(add,plan,-1.6,.24,metal);
    wellingtonFootprint(add,plan,8.23,8.52,0xb0b5b6);
  });
  for(let i=1;i<curve.length;i++){
    const face=run(curve[i-1],curve[i]);
    face.glazing(3.68,3,ink);
    face.band(6.03,4.85,silver);
    for(let j=1;j<5;j++)face.band(3.61+j*.97,.024,metal,.19,.018);
    if(i===1)face.label('P O R S C H E',4.3,5.62,8.1,.96,null,red,.23);
  }
  box(7.4,4.19,-23.7,13.5,8.4,.24,metal);
  box(7.4,4.21,-22,13.5,.32,3.58,white);
  box(.85,4.16,-18.55,.18,8.32,10.28,ink);
  for(const [u,id] of [[3,'taycan'],[7,'cayman987'],[10.9,'cayman98727']]){
    car(id,u,-17.27,0,true);
    box(u,7.97,-17,2,.1,.61,white);
  }
  // Glazed entrance and bridge behind the Audi hall.
  box(-6.32,2.37,-8.87,14.25,6.73,19.22,0xb6babe);
  box(-2.4,2.32,-21,6.4,6.65,5.55,metal);
  const link=run([.86,.8],[.86,-13.4]);
  link.band(2.1,3.73,glass,.04,.15);
  link.band(4.2,.7,ink);
  link.label('Armstrong’s',8.8,4.2,5,.57,null,white,.21);
  for(let i=0;i<=7;i++)link.panel(i*2,2,.08,.09,3.9,.18,metal);

  // Cambridge / Barker corner. Dark spandrels wrap the continuous street
  // windows, while the service entrance has smaller punched windows.
  floor(-44,-13.4,5.4,24.5);
  const graphite=0x39353a,trim=0x565659,alloy=0x9ea2a4;
  box(-28.7,5,9.3,30.6,10.3,7.8,graphite);
  box(-28.7,10.26,14.95,30.7,.32,19.35,alloy);
  box(-28.7,3.55,18.9,30.6,.31,11.7,trim);
  const street=run([-44,24.5],[-13.4,24.5]),barker=run([-44,5.4],[-44,24.5]);
  street.glazing(3.44,4.4,ink);
  const office=(wall,continuous)=>{
    wall.band(5.34,3.97,graphite,.15,.45);
    wall.band(7.34,.28,trim,.32,.7);
    wall.band(8.65,2.42,glass);
    wall.band(9.94,.28,trim,.21,.58);
    const count=Math.ceil(wall.w/1.66);
    if(continuous)wall.band(5.59,1.83,glass,.4,.1);
    for(let k=0;k<=count;k++){
      const t=wall.w*k/count;
      wall.panel(t,8.62,.16,.095,2.48,.16,ink);
      if(continuous)wall.panel(t,5.59,.49,.075,1.87,.1,ink);
      else if(k%2&&k<count){
        wall.panel(t,5.44,.39,1.29,1.39,.12,alloy);
        wall.panel(t,5.44,.47,1.13,1.23,.07,glass);
      }
    }
    if(continuous)wall.band(6.02,.075,ink,.49,.1);
    wall.band(8.76,.078,ink,.21,.1);
  };
  office(street,true);office(barker,false);
  barker.glazing(3.4,2.72,ink);
  barker.panel(9.55,3.32,.21,19.1,.17,.35,trim);
  for(const t of [1.8,5.3]){
    barker.panel(t,1.7,.29,3.46,3.4,.36,trim);
    for(let j=0;j<13;j++)barker.panel(t,.24+j*.235,.5,3.19,.13,.08,ink);
  }
  barker.panel(3.6,3.41,.56,7.26,.52,1.3,alloy);
  barker.panel(3.6,3.86,.48,4.88,.6,.36,white);
  barker.label('Service Reception',3.6,3.87,4.62,.46,null,ink,.68);
  street.label('Armstrong’s',22.7,3.96,6,.69,null,white,.41);
  for(const [i,brand] of ['VOLVO','LAND ROVER'].entries()){
    const t=16.55+i*1.19;
    barker.panel(t,4.29,.42,1.13,1.51,.14,white);
    barker.label(brand,t,4.76,1.04,.26,null,ink,.51);
    barker.label('Service',t,4.34,1,.27,null,ink,.51);
    barker.label('← Reception',t,4,1.04,.23,null,ink,.51);
  }
  // Folded zinc fins at the service stair and the high corner parapet.
  for(const v of [6.4,11.45,23.78]){
    const corner=v>20;
    for(const [y,length,tilt] of [[5.41,3.86,.27],[9.49,4.81,-.24]]){
      if(corner&&y<7)continue;
      details.push(add=>{
        add(new T.BoxGeometry(.68,length,1.72).rotateZ(tilt),alloy,-44.47,y,v);
        for(let k=-4;k<=4;k++)
          add(new T.BoxGeometry(.075,length,.057).rotateZ(tilt),silver,-44.84,y-.36*Math.tan(tilt),v+k*.184);
      });
    }
  }
  for(const v of [6.4,11.45,23.78])box(-42.2,11.22,v,4.2,1.13,1.72,alloy);
  box(-28.6,10.77,22.81,30.5,1.13,3.2,alloy);
  for(let i=0;i<54;i++)box(-43.59+i*.562,10.77,24.46,.066,1.12,.13,silver);
  box(-17,10.32,24.63,7.24,.51,.64,white);
  box(-13.62,8.91,24.63,.49,3.32,.64,white);
  for(const [i,id] of ['sq7','saloon03','taycan','cayman987','sq7'].entries()){
    const u=-40+i*5.6;
    car(id,u,20.3,9,true);
    box(u,4.27,20.3,2,.1,.65,white);
  }
  box(-35,2.7,-.87,18,7.3,12.54,graphite);
  const reception=run([-44,-7.1],[-44,5.4]);
  for(let i=0;i<6;i++){
    reception.panel(1+i*2.08,5.05,.11,1.15,1.24,.18,glass);
    reception.panel(1+i*2.08,1.65,.12,1.93,3.14,.19,ink);
  }
  car('van20',-46.1,19.6,0);
  box(-46.5,1.28,-12,.2,4.54,.2,silver);
  const volvo=run([-46.5,-13.5],[-46.5,-10.5]);
  volvo.band(3.66,.88,0x17376a,0,.34);
  volvo.label('VOLVO',1.5,3.66,2.64,.52,null,white,.2);
  box(-28.75,1.98,-13,30.4,6.1,11.7,0xb1ad9e);
  const polestar=run([-44,-18.8],[-44,-7.1]);
  polestar.band(3.98,1.16,ink,.16,.23);
  polestar.label('Polestar Service Partner',5.85,3.98,10,.81,null,white,.31);
  for(const t of [3,8.7])polestar.panel(t,1.65,.12,4.8,3.3,.16,metal);

  // 8 Fifeshire Ave and the adjoining service centre, separated from the
  // showrooms by the north-south access aisle and two rows of parking.
  for(const [l,r,f,b,h] of [[-41,13.8,-34.4,-55,7.5],[-36.6,4,-55,-77.3,6.4]]){
    box((l+r)/2,h/2-1,(f+b)/2,r-l,h+2,f-b,0x969b9b);
    box((l+r)/2,h+.1,(f+b)/2,r-l+.31,.22,f-b+.31,0xe2e2da);
    for(let u=l+1;u<r;u+=2)box(u,h+.24,(f+b)/2,.064,.067,f-b,0xbac0bc);
    const facade=run([l,f],[r,f]),rear=run([l,b],[l,f]);
    for(const wall of [facade,rear]){
      const bays=Math.floor(wall.w/5);
      for(let j=0;j<bays;j++){
        const t=wall.w*(j+.5)/bays;
        wall.panel(t,2.14,.08,4.32,4.3,.2,ink);
        for(let k=0;k<6;k++)wall.panel(t,.44+k*.66,.21,4.05,.6,.08,k===3?glass:metal);
      }
      wall.band(5.14,1.13,ink,.14,.25);
      wall.label('Armstrong’s Service Centre',wall.w/2,5.12,Math.min(wall.w-.4,15),.94,null,white,.31);
    }
  }
  box(-13.6,6.77,-67.8,5.3,.38,8.65,0x80958f);
  const service=run([13.8,-34.4],[13.8,-55]);
  service.band(5.5,1.37,ink,.11,.29);
  service.label('8   •   Armstrong’s Service',10,5.5,15,1,null,white,.3);
  for(let j=0;j<4;j++)service.panel(2.7+5*j,2.1,.1,4.21,4.23,.24,metal);

  // Two-sided Audi totem and flagpoles along the Cambridge pavement.
  box(11.3,2.78,25.77,1.31,6.9,.48,white);
  const pylon=run([10.64,26.03],[11.96,26.03]);
  rings(pylon,.66,5.79,.17,.03);
  pylon.label('Audi',.66,5.26,1.04,.46,null,red,.04);
  pylon.label('Service →',.66,1.45,1.22,.31,null,ink,.04);
  for(const z of [9,19]){
    box(15.4,2.5,z,.06,5.4,.06,metal);
    box(15.4,3.54,z-.53,.07,3.22,1.04,ink);
    rings(run([15.45,z],[15.45,z-1.04]),.52,3.67,.133,.02);
  }
  const used=['sq7','saloon03','taycan','cayman987','m3g80','gti7','crv'];
  function row(x,z,count,angle,spacing,skip=[]){
    const a=angle*Math.PI/180;
    for(let i=0;i<count;i++){
      const u=x+i*spacing*Math.cos(a),v=z-i*spacing*Math.sin(a);
      bays.push([u,v,a]);
      if(!skip.includes(i))car(used[stock.length%used.length],u,v,angle);
    }
  }
  row(7.45,21.4,8,90,2.91,[5]);
  row(13.1,21.4,9,90,2.91,[6]);
  row(-40,-22,11,0,2.93,[3,8]);
  row(-40,-31.1,18,0,2.94,[5,11,16]);
  row(-44.5,-52,6,-90,2.92,[1]);
  row(-41,-74,5,-90,3.05,[2]);
  function paint(strip){
    strip(-45,16,24.48,27,0x969793);
    strip(3.6,16,.8,24.48,0x696c70);
    strip(.8,16,-13.4,.8,0x696c70);
    strip(-26,-13.4,-7,5.4,0x66696b);
    strip(14.2,16,-23.8,-13.4,0x696c70);
    strip(-48,-44,-19,24.48,0x8e908e);
    strip(13.8,15,-55,-34.4,0x787b7d);
    strip(-48,-5.6,-34.4,-19,0x6a6d70);
    strip(-5.6,15,-34.4,-23.8,0x6a6d70);
    for(let u=-46;u<13;u+=5)strip(u,u+2.1,-26.72,-26.62,white,.014);
    strip(-48,-41,-55,-34.4,0x727477);
    strip(-48,-36.6,-77,-55,0x727477);
    for(const [x,z,a] of bays){
      const c=Math.cos(a),s=Math.sin(a);
      for(const u of [-1.4,1.4])strip(u-.035,u+.035,-2.7,2.7,white,.014,
        (i,j)=>[x+i*c+j*s,z-i*s+j*c]);
    }
  }
  return {n:"Armstrong's · 66 Cambridge Terrace",x:442,z:1253,yaw:68.3,
    blocks:[[442,1253],[439,1284],[419,1275],[396,1256],[373,1244]],
    entranceX:3.6,entranceZ:11,signs,showroom:{panes,halls:[
      [-44,-13.4,13.2,24.5],[-13.4,3.6,.8,24.8],[.8,14.2,-23.8,-13.4]]},
    model(add,put){for(const detail of details)detail(add,put)},
    lot:{name:'Armstrong’s forecourt and service lane',paint,cars:()=>stock,
      clear:(u,v)=>u> -48&&u<16&&v> -77.3&&v<27&&(v> -55||u<4)}};
}

// LINZ BQ31_1000_2236/2237. Kent runs along the west edge.
// Positive local u goes south along Kent; positive v heads out to the road.
function wellingtonKentDealer(spec,{run,box,details,signs,panes}){
  const white=0xf2f2f0,red=0xc61b2c,steel=0xa5aaad,glass=0x354653,ink=0x282d33;
  const stock=[],bays=[],halls=[];
  const {n,x,z,yaw,blocks,style,site,used,entranceX,entranceZ}=spec;
  const [left,right,rear,edge]=site;
  function row(u,v,count,angle=0,skip=[],deck){
    for(let i=0;i<count;i++){
      const a=angle*Math.PI/180,X=u+i*2.94*Math.cos(a),Z=v-i*2.94*Math.sin(a);
      if(deck==null)bays.push([X,Z,a]);
      if(!skip.includes(i))stock.push([used[stock.length%used.length],Math.random(),X,Z,angle,false,deck]);
    }
  }
  function display(id,u,v,a=0){
    stock.push([id,Math.random(),u,v,a,true]);
    box(u,3.74,v,1.7,.09,.41,white);
  }
  function shell(l,r,b,f,h){
    box((l+r)/2,-.88,(b+f)/2,r-l,2.24,f-b,0x909394);
    box((l+r)/2,h-.12,(b+f)/2,r-l+.1,.24,f-b+.1,0xc4c9c9);
    box((l+r)/2,h/2,b,r-l,h,.17,0x777c7e);
    halls.push([l,r,b,f]);
  }
  function badge(face,t,y,scale){
    for(const [rx,ry,dy] of [[1,.67,0],[.29,.62,0],[.81,.34,.24]]){
      const pos=face.at(t,y+dy*scale,.43);
      details.push(add=>add(new T.TorusGeometry(1,.093,6,32).scale(rx*scale,ry*scale,.4).rotateY(face.angle),steel,...pos));
    }
  }
  function lamp(u,v,h){
    box(u,h/2-.4,v,.12,h+.8,.12,ink);
    box(u,h,v,.88,.16,.48,ink);
    box(u,h-.09,v,.81,.05,.42,white);
  }
  if(style==='toyota'){
    // L-shaped sales floor and the high return against the south boundary.
    shell(-29,9.6,-5,3.4,6.9);
    shell(9.6,29.4,-27,27.2,7.6);
    const main=run([-29,3.4],[9.6,3.4]),pirie=run([-29,-5],[-29,3.4]);
    const wing=run([9.6,3.4],[9.6,27.2]),street=run([9.6,27.2],[29.4,27.2]);
    for(const f of [main,pirie,wing,street]){
      f.glazing(3.33,2.72,ink);
      f.band(4.46,2.3,white,.11,.37);
      f.band(6.19,1.26,0x686e70);
      if(f===street){
        f.band(6.48,1.39,glass,.26,.14);
        for(let k=0;k<=18;k++)f.panel(k*1.1,6.48,.41,.083,1.45,.18,steel);
      }else for(let j=0;j<7;j++)f.band(5.72+.17*j,.073,steel,.23,.13);
      if(f===street||f===wing)f.band(7.36,.46,white,.11,.55);
      const t=f===wing?14:f===pirie?1.3:2;
      badge(f,t,4.48,.86);
      f.label('TOYOTA',t+3.61,4.46,5.18,1.32,null,red,.36);
    }
    main.label('Rutherford & Bond Toyota',32.64,4.43,11.43,1.08,null,ink,.35);
    street.label('Rutherford & Bond Toyota',14,4.43,9.46,.96,null,ink,.35);
    for(const u of [-15,-.2]){
      for(const s of [-1,1])box(u+s*1.43,1.78,3.79,.38,3.53,.95,red);
      box(u,3.39,3.79,3.26,.42,.95,red);
    }
    for(const u of [9.65,14.6,19.55,24.45,29.35])box(u,1.77,27.42,.39,3.55,.43,white);
    box(29.4,3.8,0,.2,7.6,54.4,steel);
    box(19.5,3.8,-12,19.8,7.6,30,0x85898b);
    for(let j=0;j<6;j++)box(19.5,7.64,-24+j*4,18,.09,1.2,steel);
    box(-19,7.41,-1,19.9,1.42,7.9,ink);
    box(-9.7,1.41,-14.7,38.6,5.62,19.4,0x747779);
    box(-9.7,4.19,-14.7,38.6,.14,19.4,0xbcbeba);
    for(const u of [-28.9,9.4])box(u,4.57,-14.7,.18,.66,19.4,white);
    box(-9.7,4.57,-24.3,38.6,.66,.17,white);
    for(const [u,id] of [[-25,'prado14'],[-19,'gryaris'],[-10,'gr86'],[-4,'gt86'],[5,'pickup15']])display(id,u,-.8);
    for(const v of [7,13,19])display('utility16',14,v,-90);
    display('sedan05',23,23);
    row(-26.3,23.6,9,0,[1]);row(-23.4,17.57,8);row(-25.9,7.5,10,0,[4,9]);
    row(6,21.55,2,-90);
    for(const u of [-25,-15,-9,4.7])row(u,-8.5,5,90,[1],4.26);
    for(const u of [-20.5,-5.8])lamp(u,26.75,7.24);
    box(-.75,3.75,26.4,2.65,8.45,.72,white);
    box(-2.02,3.66,26.4,.18,8.32,.8,red);
    const pole=run([-2.1,26.77],[.6,26.77]);
    badge(pole,1.35,7.04,.83);
    pole.label('TOYOTA',1.35,6.05,2.3,.58,null,red,.03);
    for(let i=0;i<=14;i++)box(-28+i*2,.39,27,.096,.83,.096,white);
    box(-14,.09,27,28,.18,.19,white);
    for(let i=0;i<7;i++)box(-28.6,.38,13+i*2,.1,.82,.1,white);
  }else if(style==='honda'){
    // Quarter-circle sales floor. The inner arc opens to the workshop roof.
    const arc=(r,i)=>[16-r*Math.cos(i*Math.PI/32),2+r*Math.sin(i*Math.PI/32)];
    const outer=Array.from({length:17},(_,i)=>arc(26,i));
    const plan=outer.concat(Array.from({length:17},(_,i)=>arc(15,16-i)));
    details.push(add=>{
      wellingtonFootprint(add,plan,-1.8,.24,0x939898);
      wellingtonFootprint(add,plan,7.3,7.56,white);
      const inner=[[16,2],...Array.from({length:17},(_,i)=>arc(15,i))];
      wellingtonFootprint(add,inner,-1.4,4.7,0xb9bfc1);
    });
    function emblem(f,u,h,r){
      for(const s of [-1,1]){
        f.panel(u+s*r*.72,h,.4,.105*r,1.52*r,.11,steel);
        f.panel(u,h+s*r*.75,.4,1.46*r,.09*r,.11,steel);
        f.panel(u+s*r*.39,h,.42,.15*r,1.29*r,.12,steel);
      }
      f.panel(u,h-.06*r,.42,.8*r,.16*r,.12,steel);
    }
    for(let i=0;i<16;i++){
      const f=run(outer[i],outer[i+1]);
      f.glazing(4.38,3,ink);
      f.band(3.15,.071,ink);
      f.band(4.32,.88,red,.16,.47);
      f.band(5.98,2.32,white,.03,.25);
      for(const y of [7.13,7.42])f.band(y,.16,steel,.12,.28);
      run(arc(15,i),arc(15,i+1)).band(3.8,7.13,glass);
    }
    for(const i of [7,14]){
      const f=run(arc(26.46,i-1),arc(26.46,i+1));
      f.label('HONDA',f.w/2,5.95,5.21,1.28,null,red,.12);
      emblem(run(arc(26,i-2),arc(26,i-1)),1.48,5.95,.84);
    }
    for(const i of [2,5,8,11,14]){
      const [u,v]=arc(20.3,i);
      halls.push([u-3.5,u+3.5,v-3.5,v+3.5]);
      display(['crv','fit20','fl5','s2000','fd2'][(i-2)/3],u,v,i*5.625-90);
    }
    box(4,2.59,-12,36,9.1,30,0x909699);
    for(let j=0;j<5;j++)box(4,7.26,-25+j*5.8,36,.28,4.93,0xc7cbca);
    box(-18,4,-4,9,.33,27,white);
    for(let j=0;j<6;j++)box(-22,1.82,8-j*4.9,.18,4.24,.18,steel);
    const shop=run([-14,-25],[-14,2]);
    for(let j=0;j<5;j++)shop.panel(2.7+j*5.35,1.8,.16,4.85,3.6,.18,glass);
    shop.band(6,.98,glass,.24,.21);
    // Lower corrugated Certified Used Car office.
    box(20,2.01,15,8,6,25,0xa6a7a4);
    const office=run([16,27.7],[24,27.7]);
    office.band(4.76,1.92,white,.06,.41);
    office.label('HONDA',4,5.16,4,.86,null,red,.3);
    office.label('Certified Used Car',4,4.36,7.28,.81,null,ink,.3);
    for(const u of [17.04,22.96]){
      box(u,1.98,27.66,1.73,3.64,.18,glass);
      for(let j=1;j<4;j++)box(u,j*.94,27.79,1.75,.055,.09,steel);
    }
    for(let i=0;i<31;i++)box(20,.14+i*.116,27.64,4,.037,.15,steel);
    for(const s of [-1,1]){
      const f=run([20+Math.min(0,s*1.9),28.26+Math.min(0,s*.64)],[20+Math.max(0,s*1.9),28.26-Math.max(0,s*.64)]);
      f.band(1.17,1.24,glass);
      f.band(1.15,.06,steel,.21,.08);
      for(let j=0;j<4;j++)details.push(add=>add(new T.IcosahedronGeometry(.47,1),0x486238,20+s*(j*.58+.3),.36,28.53));
    }
    box(-14.8,3.76,25.7,2,8.3,.63,white);
    const tower=run([-15.8,26.03],[-13.8,26.03]);
    emblem(tower,1,6.89,1);
    tower.label('HONDA',1,5.67,1.76,.48,null,red,.04);
    for(let i=0;i<9;i++){
      const u=-44+i*3;
      box(u,1.74,27.2,.1,4.34,.12,white);
      details.push(add=>add(new T.BoxGeometry(.1,1,.12).rotateX(-.72),white,u,4.25,26.9));
      box(u,4.63,26.54,.28,.11,.48,steel);
      if(i%3===1){
        box(u+.47,2.02,27.16,.78,3.42,.06,white);
        for(let k=0;k<5;k++)run([u+.08,27.21],[u+.86,27.21]).label('HONDA'[k],.39,3.22-k*.54,.46,.51,null,red,.03);
      }
    }
    lamp(-32,-8.5,8.2);
    // LINZ 2025: staggered diagonal stock, then a cross-row before the driveway.
    // The display apron has no regular white stall dividers.
    function rank(u,v,count,du,dv,heading){
      for(let i=0;i<count;i++)
        stock.push([used[stock.length%used.length],Math.random(),u+i*du,v+i*dv,heading,false]);
    }
    rank(-43,24,6,3.45,0,-37);
    for(const v of [18.5,13,7.5])rank(-43,v,7,2.85,0,29);
    rank(-21,24,4,0,-3.25,-132);
    rank(-43,2.25,8,2.62,0,180);
    rank(-43,-3.3,8,2.62,0,0);
    rank(-43,-13,8,2.6,0,180);
    rank(-37,-24.5,9,2.55,0,0);
    rank(-40,-30.7,10,2.57,0,180);
    rank(-11,-30.7,9,2.57,0,180);
    for(let i=0;i<=9;i++)bays.push([-36.85+i*2.55,-24.5,0]);
    // Leave the entry between the cross-row and the curved showroom open.
    rank(-11,25.2,4,3.45,0,-37);
    rank(-13,19,2,0,-4.9,-35);
    rank(1.65,26.55,1,0,0,-29);
  }else{
    // Standalone single-storey showroom, with a drive on its south side.
    shell(-2.1,5.35,-11.5,11.8,4.48);
    const side=run([-2.1,-11.5],[-2.1,11.8]),street=run([-2.1,11.8],[5.35,11.8]);
    for(const f of [side,street]){
      f.glazing(3,2.6,ink);
      f.band(3.73,1.49,ink);
      f.band(3.06,.16,0x191f28,.21,.45);
      f.band(4.49,.09,steel);
      f.label('BAIC',f===street?2:18,3.83,3.18,1.02,null,white);
    }
    street.label('Armstrong’s',5.82,3.61,2.98,.63,null,white);
    side.panel(5.7,3.09,.92,8,.4,2,ink);
    side.label('Sales & Service Entrance',5.7,3.09,6,.39,null,white,1.94);
    box(5.35,2.21,.15,.18,4.46,23.3,ink);
    display('crv',1.5,6,12);
    display('saloon03',1.5,-2,-25);
    box(-5,2,-30,10.5,7,24,0xc3c4be);
    for(let i=0;i<4;i++)box(-8.8+i*2.51,4,-17.91,2.18,1.64,.16,glass);
    for(const u of [-19,-12,-6]){
      box(u,1.89,11,.067,4.24,.077,ink);
      box(u+.5,2.35,11,1,3.26,.08,u===-12?white:ink);
      run([u,11.06],[u+1,11.06]).label('BAIC',.5,3.39,.95,.44,null,u===-12?red:white);
    }
    row(-19.3,7.42,5,0,[3]);row(-19.3,-1,5,0,[1]);row(-19.3,-9,5);
  }
  function paint(strip){
    if(style==='toyota'){
      // The short Pirie access spur terminates inside the forecourt.
      strip(left,right,rear,7.6,0x717577);
      strip(-27.5,right,7.6,13.1,0x717577);
      strip(left,right,13.1,edge,0x717577);
    }else strip(left,right,rear,edge,0x717577);
    for(const [x,z,a] of bays){
      const c=Math.cos(a),s=Math.sin(a);
      strip(-1.46,-1.39,-2.74,2.74,white,.014,(u,v)=>[x+c*u+s*v,z-s*u+c*v]);
    }
  }
  return {n,x,z,yaw,blocks,entranceX,entranceZ,signs,showroom:{panes,halls},
    model(add,put){for(const part of details)part(add,put)},
    lot:{name:n+' forecourt',cars:()=>stock,paint,clear:(u,v)=>u>left&&u<right&&v>rear&&v<edge}};
}

function wellingtonTerraceDealer(spec){
  const black=0x181c22,white=0xf3f4f2,steel=0xa6afb5,red=0xc61423;
  const signs=[],panes=[],details=[];
  // Each street elevation follows its own plan. Measure glazing, mullions
  // and lettering along the same segment, including the diagonal returns.
  const run=(a,b)=>{
    const [u,v]=a,dx=b[0]-u,dz=b[1]-v,w=Math.hypot(dx,dz);
    const angle=Math.atan2(-dz,dx),c=dx/w,s=-dz/w;
    const at=(t,h,d)=>[u+c*t+s*d,h,v-s*t+c*d];
    function panel(t,h,d,l,H,D,color){
      details.push(add=>add(new T.BoxGeometry(l,H,D).rotateY(angle),color,...at(t,h,d)));
    }
    function band(h,H,color,d=.04,D=.27){panel(w/2,h,d,w+.035,H,D,color)}
    function label(text,t,h,l,H,paint,ink=white,d=.19){
      const [x,y,z]=at(t,h,d);
      signs.push({text,x,y,z,w:l,h:H,paint,ink,yaw:angle});
    }
    function glazing(top,spacing=2.8,metal=steel){
      const count=Math.ceil(w/spacing);
      panes.push({w,h:top-.24,position:at(w/2,(top+.24)/2,0),angle});
      for(let j=0;j<=count;j++)panel(j*w/count,top/2,0,.093,top,.14,metal);
      band(.31,.14,metal,0,.17);
    }
    return {w,panel,band,label,glazing,at,angle};
  };
  const box=(...args)=>details.push((add,put)=>put(...args));
  if(['honda','toyota','baic'].includes(spec.style))return wellingtonKentDealer(spec,{run,box,details,signs,panes});
  if(spec.style==='armstrong')return wellingtonArmstrong({run,box,details,signs,panes});
  const {n,x,z,yaw,blocks,width,front,back,height,site,style,rows,inside,used,outline}=spec;
  const [left,right,start,end]=site,pitch=3.06;
  const stock=inside.concat(spec.secondHall?.inside??[]).map(([u,id,v=front-4,angle=u<0?-12:12])=>[id,Math.random(),u,v,angle,true]);
  let index=0;
  for(const [u,v,count,empty] of rows)for(let i=0;i<count;i++){
    if(!empty.includes(i))stock.push([used[index++%used.length],Math.random(),u+i*pitch,v,0,false]);
  }
  const xmin=outline[0][0],xmax=outline.at(-1)[0],mid=(xmin+xmax)/2;
  const rear=Math.max(back+2,Math.min(...inside.map(([,,v=front-4])=>v))-5);
  const faces=outline.slice(1).map((b,i)=>run(outline[i],b));
  const disc=(u,y,v,rx,ry,color)=>details.push(add=>
    add(new T.TorusGeometry(1,.065,6,36).scale(rx,ry,1),color,u,y,v));
  function tower(u,v,h,w,color,text,ink){
    box(u,h/2-.6,v,w,h+1.2,.54,color);
    run([u-w/2,v],[u+w/2,v]).label(text,w/2,h-.95,w*.96,.64,null,ink,.29);
  }
  // Gazley location photos: the Lorne Street corner is glazed to the roof.
  if(style==='gazley'){
    const [jeep,corner,main]=faces;
    jeep.glazing(3.35,3,black);
    jeep.band(4.1,1.55,black);
    jeep.label('RAM',3,4,2.1,.86,null);
    jeep.label('Jeep',jeep.w-2.8,4,2.5,1,null);
    corner.glazing(6.1,2.6,black);
    corner.band(6.43,.68,0x2a3036);
    jeep.band(5.78,1.86,0x252a30);
    corner.label('Gazley  G',corner.w*.54,4,2.6,.78,null);
    main.glazing(6.67,2.45,black);
    main.band(3.84,1.45,0x353b43);
    main.band(6.42,1.04,0x48505a);
    main.label('CUPRA',2.2,6.4,3.9,.83,null,black);
    main.label('GEELY',4,3.8,3.2,.75,null);
    main.label('Polestar',main.w-2.8,3.8,3.85,.84,null);
    main.label('Gazley',main.w-1.8,6.42,2.4,.54,null);
    for(const u of [-16,-9,8])box(u,2.41,u===-16?5.7:11.9,.54,4.84,.54,black);
    box(0,4.52,8,16,.23,7.5,0x44494d);
  }else if(style==='star'){
    const [mit,entry,turn,side,returnWall]=faces;
    for(const f of [mit,entry,turn]){
      f.glazing(7,2.35,0x807e73);
      f.band(7.84,1.72,black,.49,1.25);
      f.band(6.97,.09,white,.5,1.28);
      f.band(3.49,.44,0xb3ae9b,.2,.65);
    }
    mit.label('MITSUBISHI MOTORS',mit.w*.55,7.84,8.4,.88,null,white,1.14);
    mit.panel(mit.w-.55,7.84,1.16,.24,1.7,.08,red);
    entry.label('Gazley',6.8,7.6,3,.92,null,white,1.14);
    entry.label('75 Cambridge Terrace',4.5,3.49,6.4,.44,null,white,.55);
    for(const u of [-21,-14])box(u,1.85,15.28,.23,3.5,.38,black);
    side.glazing(3.5);returnWall.glazing(3.5);
    // Barker Street view: white stair link and gabled office alongside Mitsubishi.
    side.band(5.7,4.55,white);
    side.band(5.29,1.26,0x34505c,.2,.1);
    for(let i=0;i<=3;i++)side.panel(i*2,5.29,.3,.1,1.34,.11,steel);
    returnWall.band(5.51,4.05,0x897f72);
    returnWall.band(5.28,1.26,0x314650,.21,.14);
    for(let i=0;i<=4;i++)returnWall.panel(i*returnWall.w/4,5.28,.31,.09,1.32,.11,steel);
    returnWall.band(3.47,.36,white,.24,.56);
    // Front gable faces across the forecourt, parallel to the red link.
    const gable=run([-2,2],[-2,-9]);
    gable.glazing(3.4,3.7);
    gable.band(5.42,4.07,0x958c80);
    gable.band(5.3,1.34,0x324853,.22,.1);
    gable.band(3.53,.34,white,.29,.62);
    for(let i=0;i<=4;i++)gable.panel(i*2.75,5.3,.31,.1,1.42,.1,steel);
    for(const h of [4.57,6.04,7.45])gable.band(h,.1,steel,.32,.12);
    gable.panel(5.5,8.96,.34,5.5,.1,.12,steel);
    gable.panel(5.5,6.91,.34,.1,6.84,.12,steel);
    details.push(add=>{
      const end=new T.Shape([new T.Vector2(-5.5,0),new T.Vector2(5.5,0),new T.Vector2(0,3)]);
      add(new T.ShapeGeometry(end).rotateY(Math.PI/2),0x958c80,-1.85,7.45,-3.5);
      for(const side of [-1,1])
        add(new T.BoxGeometry(7,.16,6.36).rotateX(side*Math.atan2(3,5.5)),steel,-5.15,8.95,-3.5+side*2.75);
    });

    // Independent black Mercedes showroom behind the northern display rows.
    const {outline:[[l,f],[r]],rear:wall}=spec.secondHall;
    const centre=(l+r)/2,w=r-l,depth=f-wall,midZ=(f+wall)/2;
    const charcoal=0x23262b;
    box(centre,-.68,midZ,w,1.84,depth,0x949799);
    box(centre,3.3,wall,w,7.1,.25,0x44484c);
    box(centre,7.13,midZ+.67,w+.45,.23,depth+1.65,steel);
    box(centre,6.95,f+.74,w+.4,.2,1.64,charcoal);
    box(centre,7.18,f+1.54,w+.42,.16,.14,white);
    const showroom=run([l,f],[r,f]);
    showroom.glazing(4.27,2.3,steel);
    showroom.band(5.6,2.83,charcoal);
    showroom.band(3.81,.1,steel);
    for(let i=0;i<=5;i++){
      const u=i*w/5;
      showroom.panel(u,3.58,.19,.4,6.8,.43,black);
      if(i<5)showroom.panel(u+w/10,6.84,.85,2.6,.065,.24,white);
    }
    showroom.label('Mercedes-Benz',w*.32,5.56,8.5,1.23,null,white,.45);
    showroom.label('Wellington',w*.81,5.56,6.74,1.13,null,white,.45);
    for(const u of [l,r]){
      const endWall=run([u,f],[u,wall]);
      endWall.glazing(4.25,2.45);
      endWall.band(5.6,2.83,charcoal,0,.18);
    }
    for(const u of [7.9,11.1])box(u,1.99,f+.22,.15,3.62,.56,black);
    box(9.5,3.86,f+.47,3.72,.18,1.1,steel);
    box(centre,3.26,wall+.21,12,6.4,.22,black);
    function star(u,y,v,r){
      disc(u,y,v,r,r,white);
      for(let j=0;j<3;j++){
        const a=j*Math.PI*2/3;
        details.push(add=>add(new T.ConeGeometry(.1*r,r,4).rotateZ(-a),white,
          u+.5*r*Math.sin(a),y+.5*r*Math.cos(a),v+.03));
      }
    }
    star(centre,4.18,wall+.4,1.18);
    for(const [u,,v] of spec.secondHall.inside){
      box(u,6.79,v,3.6,.09,1.32,0xfff5e3);
      box(u+1.8,.88,v+1.76,.36,1.25,.15,steel);
    }
    box(16,2.5,-33.8,20,7,12,0xb5b7b8);
    box(-12.25,2.52,-15.7,11.5,7.1,7.45,0xa5a7a5);
    box(-3,2.55,-21.6,7,7.3,12.2,0xc6c7c6);
    const link=run([-6.5,-15.4],[.5,-15.4]);
    link.band(3.29,6.1,white);
    link.band(2.04,3.38,0x354957,.21,.08);
    link.band(5,1.62,0x384656,.21,.08);
    link.label('Gazley',3.5,3.99,2.71,.54,null,black,.24);
    for(const u of [5,12,19,25]){
      box(u,2.12,-6,.055,4.3,.055,steel);
      box(u+.43,2.94,-6,.86,2.66,.05,charcoal);
      star(u+.43,3.74,-5.95,.31);
    }
    // July 2026: black double-sided star pylon between the two display rows.
    box(16.4,3.55,26.97,.43,8.25,1.83,black);
    for(const dir of [-1,1]){
      const face=16.4+dir*.24;
      details.push(add=>{
        add(new T.TorusGeometry(.61,.036,6,36).rotateY(Math.PI/2),white,face,6.53,26.97);
        for(let i=0;i<3;i++){
          const a=i*Math.PI*2/3;
          add(new T.ConeGeometry(.058,.61,4).rotateX(a),white,face,6.53+.305*Math.cos(a),26.97+.305*Math.sin(a));
        }
      });
    }
    for(const u of [-7.3,25.9]){
      details.push(add=>add(new T.CylinderGeometry(.061,.106,9.7,8),steel,u,4.05,18.91));
      for(const dir of [-1,1]){
        box(u+dir*.48,8.67,18.91,1,.07,.07,steel);
        box(u+dir*.89,8.7,18.91,.43,.17,.56,charcoal);
      }
    }
    // Kerbside shelter with a timber bench and glazed rear screen.
    const shelter=run([.5,28.12],[4.76,28.12]);
    shelter.glazing(2.41,1.5,charcoal);
    box(2.63,2.47,28.75,4.6,.16,1.56,charcoal);
    for(const u of [.5,4.76])for(const v of [28.12,29.37])
      box(u,.96,v,.105,2.96,.105,charcoal);
    box(2.58,.53,28.52,3.4,.13,.46,0x94684b);
    box(2.58,.91,28.29,3.4,.39,.08,0x875b42);
    for(const u of [1.25,3.91])box(u,.13,28.54,.11,.79,.32,charcoal);
    box(4.76,1.29,28.74,.14,2.05,1.22,charcoal);
    box(4.85,1.29,28.74,.05,1.87,1.04,white);
    const poster=run([4.89,29.26],[4.89,28.22]);
    poster.band(1.61,1.02,0x285084,0,.025);
    poster.label('Wellington',.52,1.68,.99,.24,null,white,.03);
    poster.label('BUS',.52,.84,.73,.29,null,black,.03);
    tower(-22.8,25,7,1.9,black,'MITSUBISHI',white);
    for(let j=0;j<3;j++){
      const a=j*Math.PI*2/3;
      details.push(add=>{
        const diamond=new T.Shape([new T.Vector2(0,.29),new T.Vector2(.16,0),new T.Vector2(0,-.29),new T.Vector2(-.16,0)]);
        add(new T.ShapeGeometry(diamond).rotateZ(-a),red,-22.8+.29*Math.sin(a),6.39+.29*Math.cos(a),25.32);
      });
    }
  }else if(style==='vw'){
    for(const f of faces){
      f.glazing(3.18);
      f.band(5.45,4.6,0xd8dada);
      for(let j=0;j<18;j++)f.band(3.4+j*.23,.09,white,.2,.11);
      f.band(7.49,.75,white,.26,.19);
    }
    const [leftWing,,vw]=faces;
    for(const u of [3,9])leftWing.panel(u,5.7,.31,.97,1.65,.17,0x3f5362);
    vw.label('GAZLEY',2.6,7.46,3,.64,null,black,.38);
    vw.label('Volkswagen Commercial Vehicles',vw.w-4,7.46,7.4,.55,null,black,.38);
    vw.panel(vw.w-4,5.2,.36,7.6,3.54,.16,0x52697b);
    vw.label('Volkswagen',vw.w-4,5.22,6.3,1,null,white,.47);
    tower(13.9,5,5.6,1.9,steel,'VW',0x123369);
    disc(13.9,4.65,5.31,.73,.73,0x123369);
    for(const u of [10.8,16.6]){
      box(u,2.47,4,.055,5,.055,steel);
      box(u+.41,3.52,4,.8,2.86,.08,0x324674);
    }
  }
  function model(add,put){
    const plan=[[xmin,back],...outline,[xmax,back]];

    wellingtonFootprint(add,plan,-1.6,.24,0x969999);
    let roof=plan;
    if(style==='star'){
      roof=[[xmin,back],...outline.slice(0,-1),[-8,back]];
      put(-5,7.36,-3.5,6,.18,11,steel);
    }
    wellingtonFootprint(add,roof,height-.24,height,style==='star'?0x484a4b:0xbbbfc2);
    const shellHeight=style==='star'?7.4:height;
    put(mid,shellHeight/2,(rear+back)/2,width,shellHeight,rear-back,0x94999d);
    put(mid,shellHeight*.46,rear+.1,width,shellHeight*.92,.21,0x726f68);
    for(let u=xmin+2.1;u<xmax-1.5;u+=4.2){
      put(u,1.98,rear+.25,3.98,3.39,.11,0x30414a);
      put(u,3.77,rear+.32,3.98,.09,.16,0xffefd3);
      put(u,1.98,rear+.33,.07,3.4,.08,steel);
    }
    for(const [u,,v=front-4] of inside){
      put(u+1.88,.77,v+1.35,.08,1.05,.08,steel);
      put(u+1.88,1.28,v+1.35,.48,.34,.1,white);
    }
    for(const [u,v] of [outline[0],outline.at(-1)]){
      if(u===xmax&&style==='star')continue;
      put(u,height/2,(rear+v)/2,.16,height,v-rear,0x737c82);
    }
    for(const [u,,v=front-4] of inside){
      const lightY=height-.33;
      put(u,lightY,v,1.46,.1,.55,0xfff2ce);
      put(u,lightY,v-3,1.46,.1,.55,0xfff2ce);
    }
    for(const detail of details)detail(add,put);
  }
  function paint(strip){
    if(spec.secondHall){
      strip(xmax,right,spec.secondHall.outline[0][1],start,0x65696c);
      strip(-1,6,end,29.6,0xa4a39c);
      strip(6,26.8,27.6,27.98,black,.014);
    }
    if(start<front){
      if(left<xmin)strip(left,xmin,start,end,0x65696c);
      if(right>xmax)strip(xmax,right,start,end,0x65696c);
    }
    strip(xmin,xmax,Math.min(...outline.map(p=>p[1]))-.1,end,0x777878);
    if(style==='gazley')strip(-16,-9,12.22,12.32,0xe4c45a,.014);
    for(const [u,v,count] of rows){
      for(let i=0;i<=count;i++){
        const at=u+(i-.5)*pitch;
        strip(at-.045,at+.045,v-2.86,v+2.86,white,.014);
      }
      strip(u-pitch/2,u+(count-.5)*pitch,v-2.9,v-2.81,white,.014);
    }
  }
  return {n,x,z,yaw,blocks,entranceX:spec.entranceX,entranceZ:front,model,signs,showroom:{width,front,panes,outline,rear,secondHall:spec.secondHall},
    lot:{name:n+' forecourt',paint,cars:()=>stock,
      clear:(u,v)=>u>left&&u<right&&v>Math.min(start,back,spec.secondHall?.rear??back)&&v<Math.max(end,front)}};
}

// Spotlight Wellington, 120 Old Hutt Road. OSM way 397041995, local +Z faces
// the car park and Hutt Road. The city pack estimates the shell at 9 m.
// Local +Z faces the Willis Street approach. The two walls follow the
// diverging quays independently, leaving a short south-facing elevation.
// Local cross sections at the two inner kerbs, narrowing to the crossing.
// Clip each course to the same terrain triangles as the adjacent pavement.
function wellingtonBankPaving(strip){
  const sections=[
    [-62,-32.8,31.9],[-53.8,-29.5,28.65],[-47.2,-27,26.35],
    [-34.5,-20,21.4],[-30.9,-18.35,21.55],[-18.5,-14.25,17.27],
    [-15.8,-13.62,16.22],[0,-7.13,10.07],[1.51,-6.53,9.47],[2.8,-6,8.98],
    [12.8,-1.98,4.73],[14.5,-1.26,3.7],[16.3,-.55,2.38],
    [16.92,-.19,1.91],[17.28,.22,1.5],[17.46,.68,1.07]
  ];
  for(let i=1;i<sections.length;i++){
    const [z,l,r]=sections[i-1],[end,L,R]=sections[i];
    const edge=(a,b,v)=>a+(b-a)*(v-z)/(end-z);
    function course(a,b,c,d,color=0xa28d80){
      strip(0,1,z,end,color,0,(u,v)=>[edge(u?b:a,u?d:c,v),v]);
    }
    const kerb=0x87888a,w=Math.min(.46,(r-l)/2),W=Math.min(.46,(R-L)/2);
    course(l,l+w,L,L+W,kerb);
    course(r-w,r,R-W,R,kerb);
    if(end<=0){
      course(l+w,-1.6+.392*z,L+W,-1.6+.392*end);
      course(1.6-.38*z,r-w,1.6-.38*end,R-W);
    }else course(l+w,r-w,L+W,R-W);
  }
  strip(-.62,1.77,13.74,14.64,0xdabc84,.016);
}

function wellingtonOldBank(add,box){
  const stone=0xd0b993,cream=0xefe1c8,shade=0xab916f,glass=0x293b4a,iron=0x263343;
  // LINZ / Wellington City Council 2025 orthophoto BQ31_1000_2035
  // (CC BY 4.0), NZTM reprojected to the local UTM 60S road grid.
  const plan=[[-28.1,-65.5],[-2.4,0],[2.4,0],[26.3,-62.8],[-.6,-73.5],
    [-6.5,-58.55]];
  // The former rear terrace belongs to the adjoining MLC footprint.
  wellingtonFootprint(add,plan,-3,17.8,stone);
  wellingtonFootprint(add,plan,17.8,18.06,0xa45747);
  const atrium=[[-1,-45.3],[11.5,-40.6],[9.4,-35.8],[3.4,-33.8]];
  wellingtonFootprint(add,atrium,18.05,18.63,0x64858c);
  function seam([x,z],[u,v],h,width){
    add(new T.BoxGeometry(Math.hypot(u-x,v-z),.13,width).rotateY(Math.atan2(z-v,u-x)),cream,(x+u)/2,h,(z+v)/2);
  }
  // Roof hips converge at the narrow light above the entrance.
  for(const [a,b] of [[[-.4,-11],[-17,-54]],[[-.4,-11],[16,-55]],
    [[-17,-54],[-7,-58]],[[-7,-58],[16,-55]],[[-7,-58],[3,-34]],
    [[-19,-47],[-1,-52]],[[3,-29],[10,-31]]])seam(a,b,18.12,.16);
  for(let i=0;i<4;i++)seam(atrium[i],atrium[(i+1)%4],18.69,.14);
  for(let i=1;i<8;i++){
    const t=i/8;
    seam([-1+12.5*t,-45.3+4.7*t],[3.4+6*t,-33.8-2*t],18.68,.075);
  }
  box(0,18.33,-13.3,4,.55,4.65,0x7a9397);
  for(let i=-2;i<=2;i++)box(i*.98,18.64,-13.3,.09,.1,4.7,cream);
  for(let k=0;k<4;k++){
    const [x,z]=plan[k],dx=plan[k+1][0]-x,dz=plan[k+1][1]-z;
    const w=Math.hypot(dx,dz),a=Math.atan2(-dz,dx),c=dx/w,s=-dz/w;
    const place=(geo,color,u,y,d)=>add(geo.rotateY(a),color,x+c*u+s*d,y,z-s*u+c*d);
    const panel=(u,y,d,l,h,t,color)=>place(new T.BoxGeometry(l,h,t),color,u,y,d);
    const nose=k===1,n=nose?1:Math.round(w/4.2),bay=w/n;
    for(const [y,h,d,color] of [[.48,1,.14,shade],[3.4,.16,.2,cream],[5.95,.32,.32,shade],
      [6.27,.23,.48,cream],[6.98,.16,.27,cream],[11.35,.3,.32,cream],[15.98,.29,.35,cream],
      [16.6,.14,.22,shade],[17.28,.32,.49,cream],[17.56,.14,.6,cream],[18,.42,.2,stone]])
      panel(w/2,y,d/2,w+.16,h,d+.04,color);
    for(let j=0;j<n;j++){
      const u=(j+.5)*bay;
      for(const y of [8.9,13.65]){
        panel(u,y,.07,1.68,2.76,.16,glass);
        panel(u,y+.24,.18,1.69,.08,.09,iron);
        panel(u,y-1.42,.21,2.17,.17,.42,cream);
        for(const side of [-1,1]){
          panel(u+side*.94,y,.17,.22,2.82,.31,cream);
          panel(u+side*.94,y+1.34,.23,.36,.2,.42,cream);
        }
        if(y>10){
          place(new T.CircleGeometry(.85,12,0,Math.PI),glass,u,y+1.37,.14);
          place(new T.TorusGeometry(.95,.115,5,12,Math.PI),cream,u,y+1.37,.21);
        }else{
          panel(u,10.46,.21,2.48,.23,.47,cream);
          place(new T.TorusGeometry(1.12,.11,5,12,Math.PI).scale(1,.55,1),cream,u,10.55,.23);
        }
      }
      for(let i=-2;i<=2;i++)panel(u+i*bay/5,17,.26,.21,.45,.39,cream);
      if(nose)continue;
      if(k===3||k===2&&j>=n-7){
        const r=bay*.31;
        panel(u,3,.04,bay,6,.09,0xbf986c);
        panel(u,2.25,.13,2*r,3.5,.12,glass);
        place(new T.CircleGeometry(r,14,0,Math.PI),glass,u,4,.2);
        place(new T.TorusGeometry(r+.1,.13,5,14,Math.PI),shade,u,4,.24);
        panel(u,3.93,.23,2*r,.11,.09,iron);
        continue;
      }
      panel(u,2.54,.07,bay-.86,4.98,.16,glass);
      panel(u,1.6,.19,.1,3.3,.14,iron);
      panel(u,4.16,.19,bay-.85,.11,.1,iron);
      panel(u,2.3,.19,bay-.85,.12,.11,iron);
      panel(u,1.31,.13,bay-.96,1.7,.09,j%3?0x40515b:0xa98a61);
      panel(u,3.19,.94,bay-.25,.16,1.92,iron);
      panel(u,3.28,.98,bay-.48,.06,1.62,0x83959a);
      panel(u,3,1.87,bay-.24,.36,.14,iron);
      if(j%3===1)panel(u-1.38,4.51,.56,.12,2.36,1.02,cream);
    }
    for(let j=0;j<=n;j++){
      const u=j*bay;
      panel(u,3,.08,.54,6,.35,stone);
      panel(u,11.42,.13,.51,8.86,.52,stone);
      for(const y of [7.25,11.12,15.62])panel(u,y,.22,.79,.35,.61,cream);
      if(!nose&&j%3===0)panel(u,18.54,0,.36,.96,.4,cream);
    }
  }
  // Bowed balustrade and raised date panel.
  for(let i=-10;i<=10;i++){
    const x=i*.226,z=.94-.12*x*x;
    box(x,6.68,z,.089,.76,.11,cream);
    for(const y of [6.34,7.05])box(x,y,z,.26,.14,.23,cream);
  }
  box(0,4.7,.18,4.68,1.99,.29,0x67283b);
  box(0,18.94,-.64,5.22,2.15,1.73,stone);
  for(const y of [18.2,19.82])box(0,y,-.58,5.61,.22,2.1,cream);
  add(new T.CircleGeometry(2.45,20,0,Math.PI).scale(1,.45,1),stone,0,19.92,.24);
  add(new T.TorusGeometry(2.45,.13,6,20,Math.PI).scale(1,.45,1),cream,0,19.92,.31);
  box(0,22,-1,.085,5,.085,iron);
  for(const x of [-2.17,2.17]){
    box(x,1.98,.14,.24,3.94,.3,cream);
    for(const y of [1,1.5,1.99,3.35,3.65,5.8])box(x,y,.22,.39,.1,.32,shade);
    add(new T.SphereGeometry(.17,8,6),0xffedc9,x,2.96,.46);
    box(x,2.65,.45,.085,.34,.09,iron);
  }
  for(let j=0;j<5;j++)box(0,1.4+j*.45,.04,4.14,.036,.09,shade);
  for(let j=0;j<3;j++)box(0,21.37+j*.06,-.12,3.72+j*.14,.09,.76,cream);
  // Eight-sided pavement light with a capped lantern.
  for(const [r,y,h,color] of [[2.13,-.39,1.17,shade],[2.19,.27,.15,iron],[1.87,.57,.51,stone],[1.94,.86,.1,iron],[.31,1.64,.32,iron]])
    add(new T.CylinderGeometry(r,r,h,8),color,0,y,6.65);
  add(new T.CylinderGeometry(.28,1.9,.64,8),0x588090,0,1.22,6.65);
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    add(new T.BoxGeometry(.06,.065,1.78).rotateX(.375).rotateY(a),iron,1.09*Math.sin(a),1.25,6.65+1.09*Math.cos(a));
  }
  add(new T.ConeGeometry(.39,.32,8),iron,0,1.95,6.65);
}

// The heritage frontage turns twice between Willis Street and Lambton Quay.
// Measure each bay along its own wall so the canopy follows the chamfers.
function wellingtonStewartDawson(){
  const walls=[[-28.9,-10.6],[-21.4,-3.1],[-14.2,-1],[-1,0],[6,0]];
  const stone=0xd0cdc4,trim=0xeeeae0,shadow=0x97978e,ink=0x263240,glass=0x314356;
  const signs=[];
  const faces=walls.slice(1).map(([x,z],i)=>{
    const [u,v]=walls[i],w=Math.hypot(x-u,z-v),a=Math.atan2(v-z,x-u);
    const at=(t,y,d)=>[u+t*Math.cos(a)+d*Math.sin(a),y,v-t*Math.sin(a)+d*Math.cos(a)];
    function label(text,y,d,width,h,color,paint){
      const [x,,z]=at(w/2,y,d);
      signs.push({text,x,y,z,w:width,h,ink:color,paint,yaw:a});
    }
    if(i===0)label('flo & frankie',3.35,2.18,5.1,.52,trim);
    if(i===1)label('STEWART  DAWSON & CO.',12.67,.24,7.54,.64,0x89867e);
    if(i===3)label('MOUNTAIN WAREHOUSE',3.35,2.18,5.6,.44,trim);
    return {w,a,at};
  });
  signs.push({text:'NZ Artisan',x:10,y:3.32,z:2.14,w:3.5,h:.46,paint:0x355535});
  function model(add,box){
    const plan=[...walls,[6,-13],[-5.6,-8.5],[-18.4,-20.3]];
    wellingtonFootprint(add,plan,-2,13.45,stone);
    wellingtonFootprint(add,plan,13.45,13.63,shadow);
    for(const [i,{w,a,at}] of faces.entries()){
      const put=(g,color,t,y,d)=>add(g.rotateY(a),color,...at(t,y,d));
      const panel=(t,y,d,l,h,b,color)=>put(new T.BoxGeometry(l,h,b),color,t,y,d);
      const n=[4,3,6,3][i],step=w/n,m=w/2;
      for(const [y,h,d,col] of [[.32,.58,.14,ink],[3.91,.28,.28,trim],[4.46,.13,.24,shadow],
        [7.86,.24,.33,trim],[8.1,.16,.28,shadow],[8.43,.18,.24,trim],[12.18,.16,.26,trim],
        [13.14,.2,.35,shadow],[13.42,.28,.49,trim],[14.26,.15,.23,trim]])
        panel(m,y,d/2,w+.09,h,d+.05,col);
      for(let j=0;j<n;j++){
        const t=(j+.5)*step;
        panel(t,1.82,.06,step-.18,3.22,.18,ink);
        panel(t,1.6,.17,step-.39,2.12,.08,j%3===0?glass:0xc79f74);
        panel(t,1.63,.22,.065,2.18,.09,ink);
        panel(t,2.4,.22,step-.38,.07,.09,ink);
        for(const y of [6.05,10.23]){
          const arch=i===0&&y>8||i===3;
          panel(t,y,.07,1.36,2.39,.17,glass);
          panel(t,y+.47,.18,1.38,.085,.08,ink);
          panel(t,y-1.24,.18,1.68,.16,.33,trim);
          if(arch){
            put(new T.CircleGeometry(.68,12,0,Math.PI),glass,t,y+1.18,.16);
            put(new T.TorusGeometry(.76,.1,5,12,Math.PI),trim,t,y+1.18,.23);
          }else panel(t,y+1.29,.21,1.67,.17,.36,trim);
          for(const side of [-1,1]){
            panel(t+side*.84,y,.17,.19,2.53,.26,trim);
            panel(t+side*.84,y+.94,.22,.33,.22,.32,trim);
          }
        }
        panel(t-step/2,8.2,.14,.33,8.04,.33,stone);
        panel(t-step/2,13.9,.09,.38,.84,.44,trim);
        for(let k=1;k<7;k++)panel(t-step/2+k*step/7,13.9,.1,.09,.7,.14,trim);
      }
      const canopy=i===1||i===2;
      panel(m,3.42,1,w+1,.17,2.15,ink);
      panel(m,3.34,2.04,w+1,.49,.22,canopy?0x294938:0x61313a);
      if(canopy)put(new T.BoxGeometry(w+.96,.13,2.18).rotateX(.31),trim,m,3.89,1.02);
      if(i===0||i===3){
        const h=i===0?16.35:14.26;
        panel(m,(14+h)/2,0,3.32,h-13.8,.67,stone);
        panel(m,h,.09,3.72,.21,.85,trim);
        put(new T.CircleGeometry(1.65,16,0,Math.PI).scale(1,.56,1),stone,m,h,.22);
        put(new T.TorusGeometry(1.65,.14,6,16,Math.PI).scale(1,.56,1),trim,m,h,.34);
        if(i===0){
          panel(m,15.13,.36,.81,1.21,.12,shadow);
          for(const s of [-1,1])panel(m+s*.86,15.16,.38,.25,1.99,.31,trim);
          for(const t of [.55,2.4,m,w-2.4,w-.55])
            put(new T.CylinderGeometry(.04,.22,1.32,8),trim,t,t===m?17.82:14.99,0);
        }
      }
    }
    box(14,8,-8,16,20,16,0x545a60);
    for(let i=0;i<4;i++){
      const y=5.63+i*3.48;
      box(14,y,.08,15.82,2.12,.28,trim);
      for(let j=0;j<11;j++)box(7+j*1.4,y,.24,1.25,1.85,.1,glass);
    }
    box(14,2,.17,15.8,3.85,.36,glass);
    box(14,3.33,1,16,.26,2.19,ink);
    // Lambton podium and square tower behind it, independent of Willis Street.
    box(39,6,-5.25,34,14,11.5,0xbabfc1);
    for(const y of [2,6,10])box(39,y,.56,33.8,2.62,.18,glass);
    box(38.3,20.5,-23.4,24.8,45,24.8,glass);
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2;
      for(let j=-2;j<=2;j++)box(38.3+6*j*Math.cos(a)+12.52*Math.sin(a),22,
        -23.4-6*j*Math.sin(a)+12.52*Math.cos(a),.68,42,.68,trim);
    }
    for(let i=0;i<12;i++){
      box(38.3,4+i*3.35,-23.4,25.5,.82,25.5,trim);
      box(38.3,5+i*3.35,-23.4,25.31,.11,25.31,shadow);
    }
    box(38.3,43,-23.4,26,1.06,26,trim);
    box(38.3,44.7,-23.4,10,2.7,10,stone);
  }
  return {n:'Lambton Quay · Stewart Dawson & Co.',x:-12.6,z:-26,yaw:112.2,
    blocks:[[-14,-12],[-22,-23],[-26,-33],[-16,-3],[-47,-52]],model,signs};
}

// LINZ / Wellington City Council 2025, BQ31_1000_2035 (CC BY 4.0).
// Origin at the joint with the arched facade. Willis is rotated about
// 44 degrees from Lambton. Both wings run parallel to Willis Street.
function wellingtonWillisGlass(add,box){
  const frame=0x263949,metal=0x85867e,slab=0xc2c7c6;
  function wing(l,r,back,front,h,pattern){
    const w=r-l,d=front-back,x=(l+r)/2,z=(back+front)/2;
    box(x,h/2-1,z,w,h+2,d,pattern?0x49739a:0x36566a);
    box(x,h-.13,z,w+.24,.28,d+.24,frame);
    for(let side=0;side<4;side++){
      const angle=side*Math.PI/2,len=side%2?d:w,offset=(side%2?w:d)/2;
      function panel(t,y,b,L,H,D,color,roll=0){
        add(new T.BoxGeometry(L,H,D).rotateZ(roll).rotateY(angle),color,
          x+t*Math.cos(angle)+(offset+b)*Math.sin(angle),y,z-t*Math.sin(angle)+(offset+b)*Math.cos(angle));
      }
      const count=side%2?Math.round(len/2.35):pattern?12:14,step=len/count;
      for(let j=0;j<=count;j++)panel(j*step-len/2,h/2,.085,.065,h,.11,frame);
      for(let i=0;i<11;i++){
        const y=h-(i+.5)*3.36;
        panel(0,y+1.63,.09,len,.085,.14,frame);
        if(side===2||side===3)continue;
        for(let j=0;j<count;j++){
          const t=(j+.5)*step-len/2;
          const colors=pattern?[0x547faa,0x598ab7,0x6393bc]:[0x608397,0x688b9e,0x426774];
          panel(t,y,.03,step-.05,3.28,.065,colors[side===0&&!pattern&&j>8?2:(i+j)%3]);
          if(pattern){
            panel(t,y+(j%2 ? .45:-.45),.13,Math.hypot(step,.96),.085,.095,frame,j%2?-.59:.59);
          }else if(side===0){
            panel(t,y+1.59,.15,step,j%2===i%2 ? .19:.08,.14,frame);
            if(i>=7){
              for(const dx of [-.32,0,.32])panel(t+dx,y,.22,.067,3.25,.12,metal);
              for(const dy of [-1,.26,1.22])panel(t,y+dy,.22,.68,.07,.12,metal);
            }else if(j%3===i%3)panel(t,y+.83,.11,.92,.067,.05,0xd5dcd4);
          }
        }
      }
    }
  }
  wing(-21.4,0,-43.7,0,41.5,false);
  wing(.75,17.85,-47.1,-14.9,41.2,true);
  box(.37,19.5,-28.9,.77,41,27.5,frame);
  // Exposed plant court and three groups of photovoltaic panels.
  for(const [x,z,n,h] of [[-16,-6,4,41.5],[3,-23,5,41.2],[3,-35,5,41.2]]){
    for(let i=0;i<n;i++){
      box(x+i*2.63,h+.14,z,2.5,.26,9,slab);
      for(let j=-2;j<=2;j++)box(x+i*2.63,h+.31,z+j*1.75,2.34,.12,1.58,0x324659);
    }
  }
  for(let i=0;i<5;i++)for(let j=0;j<3;j++){
    const x=-18+i*3.55,z=-39+j*3.6;
    box(x,42.1,z,2.81,1.2,2.74,slab);
    add(new T.CylinderGeometry(.94,.94,.13,10),frame,x,42.75,z);
  }
  box(-8,41.63,-21,11,.24,9,0x405261);
  for(let j=0;j<10;j++){
    const x=-20.25+j*2.13;
    box(x,1.65,.16,2.04,3.54,.21,frame);
    box(x,1.55,.29,1.88,2.87,.09,j===8||j===6?0xb28a60:0x364757);
  }
  // 8 Willis lobby, bronze door frames and the adjacent outdoor shop.
  for(const x of [-11.35,-9.57]){
    box(x,1.36,.4,1.68,2.72,.11,0x526575);
    box(x,2.55,.48,1.66,.07,.07,metal);
    box(x,1.33,.5,.06,2.47,.08,frame);
    box(x+.16,1.14,.56,.055,.72,.05,0xe0b984);
  }
  for(const x of [-20.25,-18.12,-15.99,-13.86,-8.1,-5.99,-3.88,-1.77]){
    box(x,1.42,.38,1.94,2.56,.08,0x8b7358);
    box(x,2.53,.45,1.73,.06,.05,0xffdfaf);
    for(let j=0;j<3;j++){
      box(x, .45+j*.48,.47,1.77,.065,.08,frame);
      for(let k=-1;k<=1;k++)box(x+k*.52,.66+j*.48,.45,.38,.32,.07,[0x425762,0xc06a32,0xb59a68][(j+k+1)%3]);
    }
  }
  box(-10.7,3.52,1.11,21.5,.13,2.38,0x628593);
  for(let i=0;i<=27;i++)box(-21.4+i*.79,3.49,1.14,.082,.19,2.48,frame);
  box(-10.7,3.49,2.34,21.5,.14,.11,frame);
}

// Willeston Street frontage, +X towards Jervois Quay. Roof outlines from
// LINZ / WCC Wellington 2025 BQ31_1000_2036 (CC BY 4.0), local UTM 60S.
function wellingtonVictoriaBays(){
  const bays=[];
  for(let i=0;i<=5;i++){
    for(const z of [5,7.8,10.6,13.4,16.2,19,21.8])bays.push([-28,z,i*2.8,90]);
    for(const z of [-5,-7.8,-10.6,-13.4,-16.2,-19,-21.8])bays.push([-1.6,z,i*2.8+1.4,-90]);
  }
  return bays;
}
function wellingtonVictoriaCars(){
  const cars=[],types=['fit14','hybrid12','gti7','crv','cl7','f56'];
  function park(x,z,y,a){
    const i=cars.length;
    cars.push([types[(i*5+Math.floor(i/7))%6],(i*29%53)/53,x,z,a,false,y]);
  }
  for(const [i,bay] of wellingtonVictoriaBays().entries()){
    // Keep the roof space next to the turning area available.
    if(bay[2]>15&&bay[1]===-19)continue;
    if([0,2,5].includes(i%7)||i%7===6&&i%3===0)park(...bay);
  }
  for(let i=0;i<9;i++)park(7.8+i*1.32,-8+i*2.22,6.4,-59);
  for(let i=0;i<6;i++)park(5.45+i*1.36,6+i*2.23,6.4,121);
  for(const x of [6,9,12])park(x,20,.14,0);
  return cars;
}

// Both directions use the same pair of half-level ramps. The north and
// south turning areas are flat across the full width of the garage.
function wellingtonVictoriaLayout(){
  const parts=[],edge=0xe1e3e3,asphalt=0x686d71;
  function slab(l,r,b,f,y,slope=0){
    parts.push({kind:'floor',x:(l+r)/2,y:y-.13,z:(b+f)/2,w:r-l,h:.26,d:f-b,slope,color:asphalt});
  }
  function wall(x,y,z,w,h,d,color=edge){
    parts.push({kind:'wall',x,y:y+h/2,z,w,h,d,color,slope:0});
  }
  for(let i=0;i<=5;i++){
    const y=i*2.8;
    slab(-31.2,1.7,10,25.25,y);
    slab(-31.2,-15,3,10,y);
    slab(-15,1.7,-3,10,y+.7,-1.4/13);
    slab(-15,1.7,-10,-3,y+1.4);
    slab(-31.2,1.7,-26,-10,y+1.4);
    if(i<5)slab(-31.2,-15,-10,3,y+2.1,1.4/13);
    wall(-14.75,y+1.4,-25.88,32.9,1.06,.24);
    if(i)wall(-14.75,y,25.12,32.9,1.08,.26);
    else wall(-23,y,25.1,16,1,.25);
    for(const [x,level] of [[-31.1,y],[1.59,y+1.4]]){
      wall(x,level,x<0?14.1:-14.5,.22,1.06,x<0?22.2:23);
      wall(x,y+(x<0?1.4:0),x<0?-18:17.6,.22,1.06,x<0?16:15.2);
    }
  }
  // Continuous barriers beside the inclines, with stops at the two blind ends.
  wall(-15,0,0,.29,16.5,20);
  wall(-31.1,0,-3.5,.22,15,13);
  wall(1.59,0,3.5,.22,16.5,13);
  wall(-23.1,0,3,16.2,2.5,.24);
  wall(-23.1,15.4,-10,16.2,1,.24);
  for(const x of [-30.8,1.24])for(const z of [-24,-12,0,12,24])wall(x,0,z,.43,15.4,.43);
  for(const x of [-14,-7,.8]){
    wall(x,0,22.5,.31,.24,5,0xecba26);
    wall(x,0,24.5,.45,2.54,.45);
  }
  for(const [,,x,z,,,y] of wellingtonVictoriaCars()){
    if(x<2)parts.push({kind:'car',x,y:y+.75,z,w:4.45,h:1.5,d:1.85,slope:0});
  }
  return parts;
}

function wellingtonVictoriaContact(origin,yaw,base){
  return wellingtonGarageContact(origin,yaw,base,wellingtonVictoriaLayout(),0);
}

function wellingtonVictoriaParking(add,box){
  const concrete=0xcacdd0,edge=0xe1e3e3,asphalt=0x686d71,black=0x1e2229;
  const yellow=0xecba26,red=0xd02935,blue=0x1958ae;
  function post(x,z,h,r,color){add(new T.CylinderGeometry(r,r,h,10),color,x,h/2,z)}
  for(const {kind,x,y,z,w,h,d,color,slope} of wellingtonVictoriaLayout()){
    if(kind==='car')continue;
    if(!slope)box(x,y,z,w,h,d,color);
    else{
      const geo=new T.BoxGeometry(w,h,d),p=geo.attributes.position;
      for(let j=0;j<p.count;j++)p.setY(j,p.getY(j)+slope*p.getZ(j));
      geo.computeVertexNormals();
      add(geo,color,x,y,z);
    }
  }
  for(const [x,z,y] of wellingtonVictoriaBays()){
    for(const side of [-1,1])box(x,y+.013,z+1.4*side,5.34,.022,.076,edge);
    box(x+(x< -15?-2.38:2.38),y+.06,z,.18,.12,1.75,yellow);
  }
  for(let i=0;i<6;i++){
    const y=i*2.8;
    for(const [x,z,h,a] of [[-9.7,3.5,y+.7,.1073],[-20,-3.5,y+2.1,-.1073]]){
      if(i===5&&x< -15)continue;
      add(new T.BoxGeometry(.1,.018,13.04).rotateX(a),yellow,x,h+.018,z);
    }
    if(i)for(const x of [-23,-8])for(const z of [-17,17])
      box(x,y+(z<0?1.4:0)-.33,z,2,.09,.18,0xffefbc);
  }
  for(const x of [-10.5,-3.6]){
    box(x,.022,21,.21,.025,3,edge);
    for(const side of [-1,1])add(new T.BoxGeometry(.2,.03,1.25).rotateY(side*.7),edge,
      x+side*.36,.025,x<-7?19.84:22.16);
    box(x,3.15,25.3,6.5,.86,.19,edge);
  }
  box(-7,3.15,25.42,1.21,1,.14,red);
  box(-6.98,8.33,26,.3,6.7,1.17,edge);
  box(-6.98,6.1,26,.34,2.35,1.22,red);
  for(const side of [-1,1])box(-6.98+side*.18,6.43,26,.08,.88,.9,blue);
  // Lower car deck above Tony's, cut back along the waterfront carriageway.
  const wing=[[2,-24],[27,17],[14,25],[2,25]];
  wellingtonFootprint(add,wing,-1,.14,asphalt);
  wellingtonFootprint(add,wing,5.89,6.4,asphalt);
  for(let i=0;i<4;i++){
    const [x,z]=wing[i],[u,v]=wing[(i+1)%4],w=Math.hypot(u-x,v-z),a=Math.atan2(z-v,u-x);
    for(const [y,h,c] of [[6.68,1.32,edge],[5.34,1.42,black],[4.61,.07,yellow]])
      add(new T.BoxGeometry(w+.1,h,.28).rotateY(a),c,(x+u)/2,y,(z+v)/2);
  }
  box(6,2.67,1,8,5.4,16,yellow);
  box(10,2.25,8.87,12,4.48,.39,black);
  for(let j=0;j<6;j++){
    box(5+j*2,1.91,9.11,1.89,3.58,.12,0x394d58);
    box(5+j*2,2.94,9.19,1.9,.09,.08,black);
  }
  box(10,4.06,9.7,12,.41,1.75,yellow);
  for(let j=0;j<4;j++){
    box(16.4+j*.85,.18,14,.12,.04,5.3,edge);
    box(8+j*3.8,5.78,16,1.85,.09,.26,0xfff0bb);
  }
  box(8,2.26,9.09,4,4.15,.15,black);
  for(const x of [2.45,8,13.65])post(x,24.3,6,.27,yellow);
  for(let i=0;i<6;i++)post(4.45+i*4.25,-19+i*7,6,.26,yellow);
  for(let i=0;i<3;i++){
    const x=11.4+i*3.1,z=-5+i*5.09;
    add(new T.BoxGeometry(6,4,.22).rotateY(-1.024),0x30404a,x,2.1,z);
  }
  for(let i=0;i<4;i++)add(new T.TorusGeometry(.38,.145,7,16).rotateX(Math.PI/2),black,11.8,.33+i*.3,13);
  box(4.01,5.01,25.17,2.86,.08,.13,yellow);
  box(8,9.38,24.91,11.8,4.15,.28,black);
  box(8,9.39,25.08,11.52,3.85,.09,0x706482);
  for(let i=0;i<6;i++)box(3.6+i*1.73,8.05+i*.22,25.14,1.69,.18+i*.32,.05,0xafa3bc);
  box(11.9,1.96,26.22,1.78,4.42,.36,red);
  box(11.9,3.34,26.43,1.75,1.69,.12,edge);
  box(11.9,1.52,26.43,1.31,1.31,.15,blue);
  for(let j=0;j<10;j++)add(new T.DodecahedronGeometry(.57).scale(1.06,.83,1),0x50673c,3+j*1.1,.5,25.74);
}

function wellingtonVictoriaWestpac(add,box){
  const plan=[[-29,-26.6],[-1,-26.6],[.2,-29],[-13.75,-52.4],[-20,-55],[-26,-53.7],[-29,-48.7]];
  const frame=0x263446,glass=0x315977;
  wellingtonFootprint(add,plan,-2,38,glass);
  wellingtonFootprint(add,plan,38,42.5,frame);
  wellingtonFootprint(add,plan,42.5,42.68,0xbcc1c2);
  for(let i=0;i<plan.length;i++){
    const [x,z]=plan[i],[u,v]=plan[(i+1)%plan.length],w=Math.hypot(u-x,v-z);
    const angle=Math.atan2(z-v,u-x),c=Math.cos(angle),s=Math.sin(angle);
    function panel(t,y,d,l,h,b,color,roll=0){
      add(new T.BoxGeometry(l,h,b).rotateZ(roll).rotateY(angle),color,x+t*c+d*s,y,z-t*s+d*c);
    }
    const n=Math.ceil(w/1.65);
    for(let j=0;j<=n;j++)panel(w*j/n,19,.06,.097,38,.17,frame);
    for(let j=1;j<11;j++)panel(w/2,j*3.76,.05,w,.135,.14,frame);
    panel(w/2,38.72,.04,w,1.33,.13,0x142538);
    if(w>17)for(const k of [-1,0,1])panel(w/2+1.68*k,40.94,.19,1.58,2.99,.21,0xe32d40,-k*.31);
    if(i===2||i===6)panel(w/2,4.1,1,w,.24,2.25,frame);
  }
  box(-18,43,-39,10,.8,14,0xe2e0d9);
  for(let i=0;i<3;i++)box(-24+i*2.5,43.23,-29,2,1.1,2,0x777f85);
}

// A single indexed skin wraps the tower. Every opening is cut from the
// same plane, including the triangular panes either side of a brace.
function wellingtonAonFrame(pitch){
  const vertices=[],indices=[],ids=new Map(),radius=17.04;
  function vertex(side,u,y,r=radius){
    const x=[u,r,-u,-r][side],z=[r,-u,-r,u][side];
    const key=[x,y,z].map(n=>Math.round(n*1e4)).join(',');
    if(!ids.has(key)){
      ids.set(key,vertices.length/3);
      vertices.push(x,y,z);
    }
    return ids.get(key);
  }
  function ring(outer,inner){
    for(let j=0;j<outer.length;j++){
      const k=(j+1)%outer.length;
      indices.push(outer[j],outer[k],inner[k],outer[j],inner[k],inner[j]);
    }
  }
  for(let side=0;side<4;side++)for(let i=0;i<25;i++){
    const y=8+i*pitch,lo=y+.34,hi=y+pitch-.34;
    const recessed=i===11||i===12;
    function opening(outline,points){
      const rim=points.map(([u,h])=>vertex(side,u,h));
      ring(outline,rim);
      if(recessed)ring(rim,points.map(([u,h])=>vertex(side,u,h,16)));
    }
    for(let j=0;j<10;j++){
      const a=(j-5)*3.36,b=a+3.36,l=a+.2,r=b-.2;
      const left=j===0?-radius:a,right=j===9?radius:b;
      const corners=[[left,y],[right,y],[right,y+pitch],[left,y+pitch]]
        .map(([u,h])=>vertex(side,u,h));
      if(i>=2){
        opening(corners,[[l,lo],[r,lo],[r,hi],[l,hi]]);
        continue;
      }
      // Split the cell along the brace centreline. Both triangles share
      // that edge, with no end caps or overlapping faces at the junctions.
      const dx=.34,dy=.36;
      const [bl,br,tr,tl]=corners;
      if(j%2){
        opening([bl,br,tr],[[l+dx,lo],[r,lo],[r,hi-dy]]);
        opening([bl,tr,tl],[[l,lo+dy],[r-dx,hi],[l,hi]]);
      }else{
        opening([bl,br,tl],[[l,lo],[r-dx,lo],[l,hi-dy]]);
        opening([br,tr,tl],[[r,lo+dy],[r,hi],[l+dx,hi]]);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// 1 Willis Street. LINZ / Wellington City Council 2025 BQ31_1000_2035
// (CC BY 4.0), measured in a Willis-aligned frame. +X runs south.
function wellingtonAonCentre(add,box){
  const iron=0x202733,steel=0x434e5c,black=0x11161f,glass=0x273b50,silver=0x929da4;
  const x=-1.35,z=-2.7,pitch=3.76;
  // Two flush glazing volumes separated by the recessed plant floors.
  const lower=8+11*pitch,upper=8+13*pitch;
  box(x,(lower-3)/2,z,34.06,lower+3,34.06,glass);
  box(x,(upper+102)/2,z,34.06,102-upper,34.06,0x334e6c);
  box(x,(lower+upper)/2,z,32,upper-lower,32,black);
  const frame=wellingtonAonFrame(pitch);
  // Keep the corner folds crisp when baking the building into its draw mesh.
  const skin=frame.toNonIndexed();
  frame.dispose();
  skin.computeVertexNormals();
  add(skin,steel,x,0,z);
  for(let side=0;side<4;side++){
    const a=side*Math.PI/2;
    for(const i of [11,12])add(new T.BoxGeometry(33.6,.08,.08).rotateY(a),silver,
      x+16.3*Math.sin(a),9.31+i*pitch,z+16.3*Math.cos(a));
  }
  box(x,102.43,z,34.1,1.14,34.1,iron);
  box(x,101.36,z,33.5,.72,33.5,iron);
  box(x,102.05,z-6,25,.76,12,steel);
  box(x,102.05,z+6,11,.76,12,steel);
  for(const u of [-9,9])for(const v of [2,5,8]){
    box(x+u,102,z+v,3.14,.74,2.77,silver);
    add(new T.CylinderGeometry(1.16,1.16,.42,12),iron,x+u,102.52,z+v);
  }
  // Low retail plinth, recessed lobby and Willeston corner pavilion.
  box(1.5,1.4,.6,62,7.8,44,iron);
  box(1.5,1.5,25.52,62,7.7,6,black);
  box(1.5,5.48,3.8,62.4,.29,51.5,iron);
  box(1.5,5.24,29.81,62.4,.21,3.25,black);
  box(-29.86,5.22,5.6,2.62,.18,51.52,black);
  for(let j=0;j<16;j++){
    box(-29.59,2.52,-18+j*3,.22,5,2.85,j>11?0x825840:glass);
    box(-29.76,2.52,-19.5+j*3,.27,5,.14,black);
  }
  for(let j=0;j<31;j++){
    const u=-28.5+j*2;
    const lobby=u>3&&u<10,toys=u>=-10&&u<=3;
    const d=lobby?28.58:29.31;
    box(u,2.49,d,1.99,5.14,.18,toys?0xd99c42:lobby?0x192733:j<6?0x845f4a:0x465561);
    box(u-1,2.5,d+.11,.094,5.12,.16,black);
    box(u,4.88,d+.33,.53,.068,.33,0xffedb9);
    if(toys){
      for(let k=0;k<3;k++)box(u,.3+k*.32,d+.12,1.87,.31,.07,[0xe7c226,0xb82224,0xecebe3][k]);
      box(u,3.96,d+.12,1.88,j%2?1.34:1.79,.07,0xf6cf30);
    }
    if(j>=20&&j<23)for(let k=0;k<6;k++)
      add(new T.BoxGeometry(2.04,.69,.075).rotateZ((k%2?1:-1)*.25),
        [0x24595a,0x809d41,0xad5748,0xd39a41][(k+j)%4],u,.6+k*.73,d+.14);
  }
  // Stepped yellow window surround, product shelves and display plinths.
  for(let j=0;j<6;j++){
    const u=-8.5+2*j;
    box(u,2.12,29.54,1.81,2.22,.07,0x69402a);
    for(let k=0;k<3;k++){
      box(u,1.13+.58*k,29.61,1.83,.065,.17,0xffdfa2);
      for(let b=0;b<4;b++){
        const h=.29+.065*((j+b+k)%4);
        box(u-.66+b*.44,1.17+.58*k+h/2,29.64,.39,h,.12,
          [0xc34026,0xffbd36,0x44788c,0x84a65d,0xf3e9ce][(j+2*k+b)%5]);
      }
    }
    box(u,2.96,29.62,1.77,.45,.09,0xffe67a);
    box(u,3.16,29.64,1.45,.19,.09,0xf4b726);
    box(u,3.34,29.63,.81,.19,.09,0xf4b726);
    box(u,1.92,29.76,.055,3.84,.06,0x949998);
  }
  for(const u of [5,8]){
    box(u,1.6,28.84,2.78,3.08,.08,0x293747);
    box(u,1.48,28.91,2.8,.075,.1,silver);
    box(u+(u<6?1:-1),1.22,28.99,.06,.63,.09,silver);
  }
  for(const u of [-29.5,-18,-10,3.5,9.5,15.5,32.5])box(u,2.51,29,.32,5.2,1.26,black);
  box(6.5,3.83,29,6,1.22,.9,black);
  box(6.5,1.53,28.79,.08,3.1,.1,silver);
  box(-24,6.56,24.8,11.5,2.18,9.28,iron);
  box(-24,6.56,29.47,11.5,2.18,.1,iron);
  box(-29.78,6.56,24.8,.1,2.18,9.4,iron);
  for(let j=0;j<18;j++)box(-26+j*3.19,.41,31.28,.14,1.16,.14,steel);
  // Willeston terrace runs along the north (-X) face, beyond Willis Lane.
  box(-30.28,4.88,-7,4.4,.23,23,black);
  box(-30.55,.58,-7,1.45,1.38,18,iron);
  for(const v of [-15,-10,-5,0])box(-30.3,3,v,1.45,3.58,1.06,black);
  for(let i=0;i<5;i++)box(-31.3+i*.39,.1+i*.12,-18.5,.4,.2+i*.24,4,0x999795);
  // Victoria Street terrace.
  for(let j=0;j<3;j++)box(0,.08+j*.16,-27+j*1.8,56,.25,1.82,0x999795);
  for(const u of [-20,-10,10,20]){
    box(u,.73,-23.4,6,.65,1.3,steel);
    box(u,1.21,-23.4,5.81,.53,1.17,0x496443);
  }
}

// Street grid in metres, +X along Willeston towards Victoria, +Z along Willis.
// Supply centred geometry so terrain sampling and culling stay local to each site.
function wellingtonHunterPrecinct(){
  const silver=0xbac6ce,white=0xe3e4e0,ink=0x192532,blue=0x345575;
  function site(n,u,v,blocks,draw,signs){
    const a=21*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
    return {n,x:c*u-s*v,z:s*u+c*v,yaw:-21,blocks,
      signs:signs.map(p=>({...p,x:p.x-u,z:p.z-v})),
      model(emit){
        const add=(g,color,x=0,y=0,z=0)=>emit(g,color,x-u,y,z-v);
        const box=(x,y,z,w,h,d,color)=>add(new T.BoxGeometry(w,h,d),color,x,y,z);
        // Walk the frontage with positive depth towards the street.
        function walls(plan,drawFace){
          plan.forEach(([x,z],i)=>{
            const [X,Z]=plan[(i+1)%plan.length],w=Math.hypot(X-x,Z-z);
            const a=Math.atan2(z-Z,X-x),c=Math.cos(a),s=Math.sin(a);
            function panel(t,y,d,l,h,b,color,tilt=0){
              add(new T.BoxGeometry(l,h,b).rotateX(tilt).rotateY(a),color,x+c*t+s*d,y,z-s*t+c*d);
            }
            drawFace(panel,w,i);
          });
        }
        function glass(plan,bottom,top,pitch,spacing,rib,thickness){
          wellingtonFootprint(add,plan,bottom,top,blue);
          walls(plan,(p,w)=>{
            const count=Math.max(1,Math.round(w/spacing));
            for(let y=bottom+pitch;y<top;y+=pitch)p(w/2,y,.04,w,.105,.12,ink);
            for(let j=0;j<count;j++){
              p(j*w/count,(top+bottom)/2,.09,thickness,top-bottom,.22,rib);
              if(thickness>.3)p((j+.5)*w/count,(top+bottom)/2,.04,.09,top-bottom,.12,ink);
            }
          });
        }
        draw({add,box,walls,glass});
      }};
  }
  const trust=site('Public Trust · Willeston Street',41,-25,[[46,-11],[61,-1]],({add,glass,walls,box})=>{
    const podium=[[11,-13],[69,-13],[71,-15],[71,-43],[45,-43],[45,-33],[11,-33]];
    const corner=[[11,-13],[28,-13],[28,-33],[11,-33]];
    const tower=[[48,-13],[69,-13],[71,-15],[71,-32],[59,-43],[46,-43],[46,-15]];
    wellingtonFootprint(add,podium,-2,4.3,ink);
    wellingtonFootprint(add,podium,4.3,7.3,0x253e59);
    wellingtonFootprint(add,podium,7.3,15.8,blue);
    glass(corner,15.8,25,3.75,2.05,silver,.12);
    glass(tower,15.8,68,3.73,2.1,silver,.13);
    // The Victoria return rises diagonally from the low shop wing.
    const rake=Math.atan2(6,11);
    add(new T.BoxGeometry(Math.hypot(11,6),.32,12).rotateZ(rake).rotateY(Math.PI/2),
      silver,65,18.8,-37.5);
    const gable=new T.Shape([new T.Vector2(0,0),new T.Vector2(11,0),new T.Vector2(11,6)]);
    add(new T.ExtrudeGeometry(gable,{depth:12,bevelEnabled:false}).rotateY(Math.PI/2),
      blue,59,15.79,-32);
    for(let j=1;j<=6;j++)box(71.04,15.8+j/2,-32-j*11/6,.16,j,.12,silver);
    walls(podium,(p,w,i)=>{
      if(i>2&&i!==6)return;
      const count=Math.round(w/2);
      p(w/2,4.28,.97,w+.12,.42,2.15,white);
      p(w/2,7.8,.34,w,1.16,.12,ink,.54);
      p(w/2,12.05,.33,w,7.5,.64,blue);
      for(const y of [8.32,9.2,12,12.8,15.78])p(w/2,y,.69,w,.105,.13,silver);
      for(let j=0;j<=count;j++){
        const t=w*j/count;
        p(t,12.05,.72,.13,7.55,.19,silver);
        p(t,7.8,.36,.13,1.21,.18,silver,.54);
        p(t,5.9,.07,j%4?.11:.5,2.83,.18,j%4?silver:0x365489);
        p(t,2,.07,.1,4.14,.17,0x52606c);
        if(j<count)p(t+w/count/2,1.62,.04,w/count-.13,3.18,.1,0x354653);
      }
    });
    box(19,9.4,-12.14,14,5,.24,ink);
    box(19,9.85,-11.99,13.7,3.86,.1,0x655186);
    box(39,7,-11.65,9,.48,3.2,silver);
    box(39,5.6,-12.66,8.8,2.6,.76,white);
  },[
    {text:'Public Trust',x:17,y:24.1,z:-12.67,w:11.8,h:1.9,paint:0xa52841},
    {text:'Public Trust',x:39,y:5.6,z:-12.24,w:5,h:1.13,paint:0xb33235},
    {text:"Levi’s",x:15,y:3.51,z:-12.78,w:2.5,h:.87,paint:0xbd1929},
    {text:'STAY CUT BARBERS',x:72.14,y:4.32,z:-39,w:5,h:.86,yaw:Math.PI/2,paint:ink}
  ]);
  function office(jackson){
    const x=jackson?39:-48,z=jackson?-53:-119,w=jackson?32:40,d=jackson?44:32;
    const plan=[[x,z],[x+w-2,z],[x+w,z-2],[x+w,z-d+2],[x+w-2,z-d],[x,z-d]];
    return site(jackson?'JacksonStone · Hunter Street':'Perpetual Guardian · Hunter Street',
      x+w/2,z-d/2,jackson?[[77,-51]]:[[20,-139]],({add,glass,walls})=>{
        wellingtonFootprint(add,plan,-2,4,ink);
        glass(plan,4,15,3.65,1.55,jackson?ink:white,jackson?.09:.19);
        walls(plan,(p,l)=>{
          p(l/2,3.95,.61,l,.26,1.45,ink);
          p(l/2,14.7,.15,l,.7,.4,jackson?ink:white);
          for(let j=1;j<l/2;j++)p(j*2,1.75,.05,.13,3.65,.17,0x455667);
        });
        const left=x+(jackson?7:3),right=x+w-(jackson?4:10);
        const front=z-3,back=z-d+3;
        const tower=[[left,front],[right-1.5,front],[right,front-1.5],[right,back+1.5],[right-1.5,back],[left,back]];
        glass(tower,15,jackson?52:48,3.3,3.18,white,.69);
        wellingtonFootprint(add,tower,jackson?52:48,jackson?52.4:49,white);
      },jackson?[
        {text:'JacksonStone',x:71.4,y:13.8,z:-90,w:7,h:1.4,yaw:Math.PI/2,paint:0x533d78},
        {text:'JacksonStone',x:49,y:3.54,z:-97.24,w:8,h:.7,yaw:Math.PI,paint:0x533d78}
      ]:[{text:'perpetual guardian',x:-16,y:5,z:-118.65,w:10,h:1.65,paint:white,ink:blue}]);
  }
  const mlc=site('MLC · Lambton Quay',-51,-94,[[-16,-105]],({add,box,walls})=>{
    const plan=[[-60,-84.85],[-37.12,-85.05],[-37.12,-102],[-64,-102],[-67,-95]];
    const clay=0xc28e60,stone=0xe0b682;
    wellingtonFootprint(add,plan,-2,5,0x805b43);
    wellingtonFootprint(add,plan,5,34,clay);
    walls(plan,(p,w,i)=>{
      const count=Math.max(1,Math.round(w/3.45));
      for(let j=0;j<count;j++){
        const t=(j+.5)*w/count;
        p(t,2,.09,w/count*.76,3.8,.2,ink);
        for(let k=0;k<8;k++)p(t,6.95+k*3.52,.06,w/count*.64,2.37,.15,0x39383a);
        p(t,19,.16,.095,28,.12,stone);
        p(j*w/count,19,.08,.26,29,.26,stone);
      }
      p(w/2,33.86,.1,w,.4,.34,stone);
      if(i!==3)return;
      p(w/2,37,-2.65,w,6.1,5.6,stone);
      p(w/2,41,-2.65,w-.85,2,5,clay);
      const angle=Math.atan2(-7,-3);
      const face=(g,color,d)=>add(g.rotateY(angle),color,-65.5+Math.sin(angle)*d,37,-98.5+Math.cos(angle)*d);
      face(new T.CircleGeometry(1.94,32),ink,.21);
      face(new T.CircleGeometry(1.42,32),white,.23);
      for(const r of [-.52,1.12])face(new T.BoxGeometry(.12,1.32,.08).translate(0,.61,0).rotateZ(r),ink,.29);
      box(-63,44,-97.4,.08,5,.08,ink);
    });
  },[{text:'M L C',x:-65.78,y:33,z:-98.62,w:5,h:1.3,yaw:Math.atan2(-7,-3)}]);
  return [trust,office(true),office(false),mlc];
}

function wellingtonCustomhouseRow(){
  const pale=0xe4dfd1,glass=0x304355,iron=0x263240;
  return {n:'Customhouse Quay · Zambesi',x:24.2,z:-30,yaw:-111,blocks:[[40,-30],[46,-48]],
    model(add,box){
      for(const [l,r,h,color] of [[-27,-7,27,0x566476],[-7,3.6,24,0xa06e59]]){
        const w=r-l,m=(l+r)/2,bays=Math.round(w/3),step=w/bays;
        box(m,h/2-1,-8,w,h+2,16,color);
        box(m,h,-8,w+.2,.38,16.5,pale);
        for(let i=0;i<bays;i++){
          const u=l+(i+.5)*step;
          box(u,1.72,.09,step-.23,3.54,.22,glass);
          box(u,1.7,.22,.09,3.52,.1,iron);
          box(u,2.54,.22,step-.18,.12,.15,iron);
          box(u,.29,.22,step,.55,.16,iron);
          box(u,1.54,.195,step-.38,1.84,.06,i%3?0x455258:0xaa9373);
          for(let y=5.7;y<h-1;y+=3.78){
            box(u,y,.12,1.61,2.47,.26,glass);
            box(u,y-1.27,.22,1.96,.15,.34,pale);
            box(u,y+.41,.26,1.64,.08,.08,iron);
          }
        }
        for(let y=4;y<h;y+=3.78)box(m,y,.13,w,.23,.44,pale);
        box(m,3.42,1,w,.18,2.12,iron);
        box(m,3.34,2,w,.48,.18,iron);
      }
    },signs:[{text:'ZAMBESI',x:-1.7,y:3.78,z:2.11,w:5,h:.65,paint:pale,ink:iron}]};
}

// Local x runs north from chainage 65 m. The projecting glazed shop is
// two metres ahead of the bank. Keep the setback at the join to 8 Willis.
function wellingtonWillisRetail(add,box){
  const ink=0x151c28,steel=0x899ca4,blue=0x126abb,cream=0xe0dcd1;
  const plan=(ring,h,color)=>wellingtonFootprint(add,ring.map(([s,t])=>[65-s,t]),-2,h,color);
  plan([[31,-8.4],[32.6,-8.3],[32.5,-6],[52,-6.1],[52,-8.7],[53.5,-8.7],
    [53.3,-19.7],[34.8,-19.5],[34.7,-23.4],[31,-23.4]],8.9,ink);
  plan([[53.6,-7.9],[77.5,-8],[77,-29.8],[65.1,-29.8],[64.5,-52.8],[53.1,-52.6]],7.7,0x273e54);
  plan([[77.5,-8],[97.4,-8],[97.2,-26.1],[77.5,-26.2]],8.5,cream);
  function shop(l,r,z,frame,glow,n){
    const w=r-l,x=(l+r)/2;
    box(x,1.67,z,w,3.5,.18,frame);
    for(let i=0;i<n;i++){
      const u=l+(i+.5)*w/n,bay=w/n-.11;
      const entry=i===Math.floor(n/2);
      box(u,1.47,z+.12,bay,2.86,.11,entry?0x344753:glow);
      box(u,2.77,z+.2,bay*.78,.05,.07,0xffedc5);
      if(entry){
        box(u,1.4,z+.22,.07,2.8,.08,frame);
        box(u+.19,1.23,z+.29,.06,.76,.07,steel);
      }else{
        if(frame===ink&&glow===0xf1c688){
          box(u,.57,z+.22,bay*.22,.91,.13,0x695a46);
          for(let j=0;j<3;j++)box(u,.96+j*.15,z+.22,bay*(.94-.15*j),.055,.15,cream);
          for(let k=-1;k<=1;k++)box(u+k*.29,1.35,z+.22,.19,.067,.08,ink);
        }else if(frame===ink){
          box(u,.92,z+.21,bay*.92,1.65,.06,0xc2a687);
          box(u,1.8,z+.23,bay*.92,.09,.08,steel);
        }else if(frame===0x142f52){
          box(u,1.05,z+.19,bay,.32,.07,0x4283a9);
          if(i%3===1)box(u,1.78,z+.21,.72,.98,.09,blue);
        }else{
          box(u,.53,z+.2,bay*.85,.93,.13,0x423962);
          box(u,1.34,z+.22,.59,.74,.09,0x86aabe);
        }
      }
    }
    box(x,3.28,z+.13,w,.56,.32,frame);
  }
  // Point-fixed glass over the optician and clinic, including the north return.
  for(let i=0;i<10;i++){
    const x=14+i*1.94;
    box(x,6.21,-5.91,1.91,5.34,.15,[0x446475,0x63859a,0x4b7389][i%3]);
    for(const d of [-.85,.85])for(const y of [5.29,5.53])box(x+d,y,-5.8,.071,.071,.06,steel);
  }
  box(22.73,5.41,-5.81,19.43,.04,.06,ink);
  box(32.57,6.2,-7.18,.12,5.38,2.54,0x48687c);
  box(32.6,1.7,-7.17,.18,3.6,2.54,ink);
  box(33.35,4.39,-8.21,1.55,8.93,.41,0x465869);
  box(33.4,3.53,-7.28,1.67,.19,2.21,ink);
  for(const z of [-6.52,-7.67]){
    box(32.71,1.48,z,.12,2.88,1.03,0x726653);
    box(32.78,2.74,z,.05,.06,.84,0xffe2b6);
  }
  box(12.65,4.1,-8.31,2.74,9.32,.95,ink);
  shop(14,16.9,-5.92,ink,0x344454,2);
  shop(16.9,23.8,-5.92,ink,0xf1c688,4);
  shop(23.8,32.45,-5.92,ink,0xcab396,5);
  box(23,3.56,-5.12,20,.4,1.98,ink);
  // Taller office plate set behind the low glazed retail frontage.
  box(21,26,-33.8,17.9,55.6,28.4,0x425a6a);
  for(let i=0;i<13;i++){
    const y=10.15+i*3.52;
    box(21,y,-19.5,18,.83,.32,0x9e8775);
    for(const x of [12,30])box(x,y,-33.8,.31,.83,28.6,0x9e8775);
  }
  for(let i=0;i<=8;i++)box(12.08+i*2.23,31.38,-19.34,.14,45,.26,steel);
  box(21,54,-33.8,18.3,.46,28.8,steel);
  box(23,55.44,-34,10,2.5,17,ink);
  for(let i=0;i<5;i++)box(23,54.5+i*.43,-25.45,10,.18,.2,steel);
  // ANZ portal and continuous cobalt fascia.
  shop(-12.45,11.4,-7.87,0x142f52,0x73909b,12);
  for(let i=0;i<6;i++){
    const x=-10.36+i*3.94;
    box(x,5.13,-7.78,3.62,2.97,.17,0x567c94);
    box(x,5.13,-7.64,.09,3,.12,ink);
    box(x-1.9,5.13,-7.62,.23,3.3,.31,steel);
  }
  box(-.55,3.44,-6.73,23.96,.45,2.65,blue);
  box(-.55,3.46,-5.36,4,.63,.15,0x153765);
  // Spark frontage, a stone surround and projecting glazed canopy.
  shop(-32.32,-12.5,-7.88,0x343552,0x707d9f,10);
  box(-22.4,6.03,-7.83,19.8,4.55,.2,0x436477);
  for(let i=0;i<=10;i++){
    const x=-32.25+i*1.97;
    box(x,6,-7.63,.12,4.85,.22,steel);
    box(x,3.64,-6.55,.1,.17,3.05,steel);
    if(i%3===0)box(x,1.64,-7.51,.38,3.93,.46,cream);
  }
  box(-22.4,3.62,-6.55,19.9,.08,2.85,0x7196a5);
  box(-17,3,-6.87,.15,.94,1.33,ink);
}

// West side only. Distances run south from the bank junction, with negative
// offsets west of the street. Keep shop signs and geometry in the same frame.
function wellingtonWillisWest(){
  const dark=0x212935,metal=0xa3b0b4,white=0xe6e2d6,glass=0x486779,stone=0xb7b1a3;
  const granite=0x895951,bronze=0x55403a;
  function block(n,origin,blocks,datumY,build){
    const signs=[];
    const label=(text,s,z,w,h,y=3.04,ink=0xfff3db,paint)=>signs.push({text,x:origin-s,y,z,w,h,ink,paint});
    // Labels must exist before geometry cache lookup.
    const model=(add,box)=>{
      const B=(s,y,z,w,h,d,col)=>box(origin-s,y,z,w,h,d,col);
      const wall=(l,r,back,front,h,c)=>B((l+r)/2,h/2-1,(back+front)/2,r-l,h+2,front-back,c);
      const slab=(ring,h,c)=>wellingtonFootprint(add,ring.map(([s,z])=>[origin-s,z]),-2,h,c);
      function shop(l,r,z,fascia,shade,count,depth=2.3){
        const w=r-l,p=w/count;
        B(l+w/2,1.41,z,w,3.24,.18,dark);
        for(let i=0;i<count;i++){
          const s=l+p*(i+.5),door=i===Math.floor(count/2);
          B(s,1.38,z+.11,p-.12,2.72,.1,door?glass:shade);
          B(s,2.55,z+.19,p*.76,.046,.05,white);
          if(door){
            B(s,1.36,z+.2,.07,2.7,.06,dark);
            B(s+.16,1.13,z+.26,.05,.63,.06,metal);
          }else{
            B(s,.35,z+.19,p-.19,.63,.08,fascia);
            B(s,.97,z+.21,p*.48,.56,.08,i%2?bronze:stone);
          }
        }
        B(l+w/2,3.02,z+.14,w,.6,.31,fascia);
        B(l+w/2,3.49,z+depth/2,w,.15,depth,fascia);
      }
      function window(s,y,z,w,h,frame){
        B(s,y,z,w,h,.13,dark);
        B(s,y,z+.07,w-.16,h-.16,.08,glass);
        B(s,y,z+.14,.07,h,.08,frame);
        B(s,y+h*.2,z+.14,w,.08,.09,frame);
        B(s,y-h/2,z+.18,w+.24,.12,.32,frame);
      }
      build({B,wall,slab,shop,window,add,origin});
    };
    return {item:{n,x:-.361*origin,z:.9317*origin,yaw:68.85,blocks,datumY,model,signs},label};
  }

  const central=block('Willis Central · Macarthy Buildings',130,
    [[-94,82],[-54,112],[-70,120],[-76,136]],2.29,({B,wall,shop,window})=>{
    // LINZ / Wellington City Council 2025 DSM, BQ31_10000_0204 (CC BY 4.0).
    // Heights relative to Willis Street, excluding isolated rooftop equipment.
    // Rear office bar, glass return and recessed modern wall behind the retained facade.
    wall(91,127,-107,-36,43,glass);
    wall(97.4,131.5,-36,-11.4,42,0x537589);
    wall(97.4,116.9,-11.4,-8.2,42,0x588092);
    for(const [l,r,z] of [[97.4,116.9,-8.15],[116.9,131.5,-11.35],[91,97.4,-35.95]]){
      for(let i=0;i<=8;i++)B(l+(r-l)*i/8,22.7,z,.11,38.6,.19,metal);
      for(let i=1;i<=11;i++)B((l+r)/2,3.5+i*3.42,z,r-l,.13,.17,dark);
    }
    for(let i=0;i<11;i++)for(const s of [90.97,127.04])B(s,5.2+i*3.43,-71.5,.18,.68,71,metal);
    // Higher southern return and terraced mechanical penthouse.
    B(114,43.85,-71,26,1.8,68,metal);
    B(119,46.8,-75,16,4.2,59,glass);
    B(119,49.1,-75,16.4,.48,59.4,metal);
    B(119,51.6,-74,12,4.6,34,stone);
    for(let j=0;j<7;j++)B(119,50+j*.49,-56.92,11,.21,.19,dark);
    for(const a of [103,111,119,127])B(a,43.2,-22,4,2.4,10,metal);
    shop(97.4,108,-8.09,dark,0x998069,5);
    shop(108,116.9,-8.09,bronze,0xaa8563,4);
    for(let i=0;i<10;i++)B(98+i*2,3.66,-6.89,.105,.18,2.62,metal);
    B(107.1,3.67,-6.9,19.5,.07,2.51,0x7495a5);
    wall(117,131.6,-11.4,-8.1,12.2,stone);
    shop(117,131.6,-8,bronze,0x85664e,8);
    for(const y of [4,7.8,11.58,12.16])B(124.3,y,-7.87,15,.23,.65,white);
    for(const y of [5.93,9.68])for(let i=0;i<5;i++){
      const s=118.57+2.87*i;
      window(s,y,-7.98,1.94,2.64,bronze);
      B(s,y+1.42,-7.82,2.25,.23,.42,white);
      B(s,y+1.35,-7.57,.35,.52,.17,stone);
    }
    for(let i=0;i<=5;i++){
      const s=117.12+2.87*i;
      B(s,7.9,-7.88,.34,7.74,.39,white);
      B(s,11.34,-7.74,.61,.34,.53,stone);
    }
    for(const s of [118.5,130.1]){
      B(s,12.62,-7.99,3,.85,.49,stone);
      B(s,13.07,-7.99,3.32,.18,.58,white);
    }
    wall(131.6,142,-35,-8.12,18.9,0x5d5145);
    shop(131.6,142,-8,0x234888,0x66828b,5);
    for(let j=0;j<4;j++)for(let i=0;i<3;i++)window(133.43+i*3.37,5.53+j*3.57,-8,2.46,2.6,stone);
    // Recessed balconies with horizontal white rail panels over the cafe.
    wall(142,166,-35,-8.36,22.1,dark);
    for(let j=0;j<6;j++){
      const y=5.12+j*3.26;
      for(let i=0;i<6;i++){
        const s=144+i*4;
        if((i+j)%3!==0)window(s,y,-8.21,3.65,2.8,dark);
        else for(let k=0;k<4;k++)B(s,y-1.32+k*.23,-7.81,3.88,.21,.26,white);
      }
      B(154,y+1.56,-8.15,24,.19,.6,metal);
    }
    for(const s of [142,150,158,166])B(s,13,-8,.22,19.4,.48,metal);
    B(154,23.24,-19,17,2.4,14,metal);
    shop(142,150,-8,0x233680,0x9eab86,4);
    shop(150,156,-8,dark,0x9b7049,3);
    shop(156,166,-8,0x244463,0xb39868,5);
    for(let i=0;i<12;i++)B(150.22+i*.49,3.36,-6,.11,.11,.11,0xffde94);
  });
  central.label('RODD & GUNN',112.4,-7.77,5,.53);
  central.label('MACARTHY BUILDINGS',124.3,-7.54,8,.48,11.92,bronze,stone);
  central.label('DANGERFIELD',124,-7.67,5,.49);
  central.label('MOJO',153,-7.68,2.8,.51);
  central.label('Shoe Clinic',160.7,-7.68,4.6,.55);
  central.label('+',146,-7.68,.75,.6,3,0x92dd59);

  const mercer=block('Willis Street · Metro and Press Hall',195,
    [[-111,128],[-92,175],[-95,183],[-99,194],[-128,177]],2.46,({B,wall,slab,shop,window})=>{
    slab([[127,-106],[166,-106],[166,-78],[191.5,-78],[191.5,-8.56],[166,-8.56],[166,-35],[131.6,-35],[131.6,-38],[127,-38]],17.5,dark);
    for(let i=0;i<5;i++){
      const s=168.55+5.1*i;
      B(s,10.84,-8.47,4.91,12.46,.18,glass);
      for(let j=0;j<36;j++)B(s,5.06+j*.34,-8.23,4.85,.21,.39,metal);
    }
    B(178.75,4.07,-8.28,25.5,1.22,.56,0x858c91);
    shop(166,186.5,-8.25,0x565b60,0xaca38a,10);
    shop(186.5,191.5,-8.25,white,0x896552,3);
    wall(191.5,201.4,-36,-8.26,12.35,0xd7d2b6);
    shop(191.5,201.4,-8.16,white,0x514c43,5);
    for(const s of [194,198.91])for(const y of [5.87,9.38])window(s,y,-8.14,3.35,2.51,white);
    for(const y of [4.1,12.24])B(196.45,y,-8.05,10.13,.2,.61,white);
    // Open lane at the north edge, with the dining terrace bridging it.
    const brick=0x764b3e;
    wall(204.8,209.2,-36,-8.96,4.2,brick);
    shop(204.8,209.2,-8.82,bronze,0x795544,3,.8);
    B(203.1,.04,-25.4,3.4,.12,33.6,0x796961);
    B(201.49,1.98,-22,.16,4,27,brick);
    B(205.3,4.04,-12,7.8,.38,8,bronze);
    B(205.3,3.83,-8,7.8,.78,.31,0xa48870);
    for(let i=0;i<=6;i++)B(201.5+i*1.26,4.77,-8.2,.07,1.16,.08,dark);
    B(205.3,5.34,-8.2,7.8,.08,.1,dark);
    B(205.3,5.75,-17,7.7,3.1,3.2,brick);
    B(205.3,5.63,-15.32,6.94,2.29,.14,glass);
    for(const a of [203.4,207.1]){
      B(a,5.39,-10,.08,2.4,.08,dark);
      B(a,6.56,-10,3.34,.15,3.34,dark);
    }
    // Rear offices beyond the alley, set back behind Digital Nomad.
    slab([[192,-42],[224,-42],[224,-39],[232,-39],[232,-71],[215,-71],[192,-68]],24.8,stone);
    for(let i=0;i<6;i++)for(let k=0;k<8;k++)
      window(194+k*4,2.3+i*3.66,-41.91,3.51,2.6,white);

    // Zephyr House has a light well in its southern wall.
    slab([[209.2,-36],[225,-36],[225,-25],[220,-25],[220,-20],[225,-21],[225,-8.22],[209.2,-8.22]],29.4,0xc6bdab);
    shop(209.2,213,-8.08,bronze,dark,2);
    shop(213,221,-8.08,0x342c29,0xac8365,4);
    shop(221,225,-8.08,bronze,dark,2);
    for(let i=0;i<7;i++){
      const y=5.18+i*3.63;
      for(let k=0;k<5;k++){
        const a=210.78+k*3.16;
        window(a,y,-8.1,2.24,2.68,dark);
        if(i>0)B(a,y-1.69,-7.99,2.26,.59,.23,stone);
      }
    }
    for(let k=0;k<=5;k++){
      const a=209.24+k*3.14;
      B(a,16.4,-7.85,.44,24.8,.6,white);
      B(a,28.6,-7.78,.76,.43,.8,white);
      if(k>0&&k<5)B(a,8.81,-7.48,.34,3.71,.46,bronze);
    }
    for(const y of [3.6,24.96,29.23])B(217.1,y,-7.7,16,.33,1.14,white);
    for(const y of [7,10.62])B(217.1,y,-7.39,9.96,.34,.92,bronze);
  });
  mercer.label('METRO',175,-7.96,6,1,4.06,dark,white);
  mercer.label('Supplement Solutions',189,-7.91,4.5,.44,3.02,dark,white);
  mercer.label('DIGITAL      NOMAD',196.45,-7.88,8.69,.61,7.6,dark,white);
  mercer.label('General Pants Co.',217,-7.75,6,.51);
  mercer.label('PRESS HALL',205.3,-7.8,4.7,.51,3.86,0xd93848);
  mercer.label('ZEPHYR HOUSE',211.1,-7.74,3.1,.31);
  mercer.label('Capgemini',205,-41.53,8,.64,23.75,0x308bcc,white);

  const majestic=block('Majestic Centre · 100 Willis Street',250,[[-123,220]],3.24,
    ({B,slab,shop,window,add})=>{
    slab([[225,-6.6],[244,-6.6],[244,-10],[263,-10],[263,-7],[280,-7],[281,-12],
      [284,-12],[284,-18],[283,-19],[296,-28],[296,-30],[257,-84],[240,-71],
      [232,-71],[233,-39],[225,-39]],14.2,granite);
    shop(225,233,-6.48,bronze,0xbc7952,4);
    shop(233,244,-6.48,0xbc2026,0xd5c08c,5);
    shop(263,280,-6.91,dark,0x84533d,8);
    // Retained white facade between the red podium and atrium.
    B(238.5,9.1,-6.49,10.94,10.45,.42,white);
    for(const a of [235,238.5,242]){
      for(const y of [6.2,10.52]){
        window(a,y,-6.16,2.17,3.08,bronze);
        B(a,y+1.66,-6,2.74,.26,.7,white);
      }
      B(a,14.36,-6.14,2.83,.64,.78,white);
    }
    for(let k=0;k<4;k++)B(233.28+k*3.47,9,-6.04,.42,9.64,.63,white);
    for(const y of [8.21,13.67])B(238.5,y,-6.01,11.15,.39,.92,white);
    for(const [a,b,z] of [[225,233,-6.51],[263,280,-6.95]]){
      B((a+b)/2,3.75,z+1.15,b-a,.33,2.4,metal);
      for(const y of [6.04,9.19,12.34])for(let i=0;i<5;i++)
        window(a+(b-a)*(i+.5)/5,y,z,2.77,2.34,bronze);
    }
    // Recessed lobby and barrel-vaulted glass roof projecting towards Bond.
    B(253.5,9.4,-9.86,19,19.5,.36,glass);
    for(let j=0;j<=8;j++)B(244.5+j*2.25,9.4,-9.58,.11,18.8,.25,metal);
    for(let j=0;j<=9;j++)B(253.5,1.9*j+.7,-9.49,18.5,.1,.24,metal);
    for(const s of [245,262])B(s,9.52,-7.7,1.56,20.3,5.1,granite);
    B(253.5,18.92,-7.7,18.6,1.6,5.1,granite);
    B(253.5,4.48,-7.2,16,.52,5.7,bronze);
    for(let j=0;j<4;j++){
      const s=248.4+j*3.4;
      B(s,2,-9.15,3.31,4,.41,dark);
      for(const u of [-.76,.76])B(s+u,1.85,-8.9,1.41,3.67,.14,0x826e5b);
    }
    // Glazed end walls follow the same arc as the roof panels.
    const end=new T.Shape();
    end.moveTo(-11.74,14.1);
    end.lineTo(11.74,14.1);
    for(let j=8;j>=-8;j--){
      const a=j*.067;
      end.lineTo(21.9*Math.sin(a),1.8+21.9*Math.cos(a));
    }
    end.closePath();
    for(const z of [-10.1,-20.6])add(new T.ShapeGeometry(end),glass,-3.5,0,z);
    for(const s of [241.8,265.2]){
      B(s,17.25,-13.65,.24,6.3,13.9,glass);
      for(let k=0;k<5;k++)B(s,17.25,-7-3.25*k,.36,6.4,.17,metal);
    }
    for(let j=-5;j<=5;j++){
      const h=Math.sqrt(21.9**2-(2.1*j)**2)+1.8-19.5;
      B(253.5+j*2.1,19.5+h/2,-9.98,.1,h,.16,metal);
    }
    for(let j=-8;j<=8;j++){
      const a=j*.067;
      const arc=(r,z,d,h,c)=>add(new T.BoxGeometry(r*.0675,h,d).rotateZ(-a),c,
        -3.5+r*Math.sin(a),1.8+r*Math.cos(a),z);
      arc(21.9,-11.85,17.5,.13,0x7192a1);
      for(let k=0;k<=5;k++)arc(22,-3.1-3.5*k,.16,.19,metal);
      add(new T.BoxGeometry(.11,.25,17.5),white,-3.5+22*Math.sin(a),1.8+22*Math.cos(a),-11.85);
    }
    // Relative to the surveyed tower centre. Positive x faces north along
    // Willis Street, positive z looks out towards Bond Street.
    const cx=-5,cz=-42,rose=0xb58071,wine=0x824a50,blue=0x37769a,silver=0xc4c8c4;
    const panel=(x,y,z,w,h,d,c)=>B(250-cx-x,y,cz+z,w,h,d,c);
    const floor=(ring,base,top,c)=>wellingtonFootprint(add,ring.map(([x,z])=>[cx+x,cz+z]),base,top,c);
    const pitch=3.78;
    // The silver spandrels follow only the curved curtain wall.
    function bow(base,top,r,c){
      const outline=[[-18,-11],[-11,-18],[-4,-18],[-4,-2]];
      for(let i=0;i<=16;i++){
        const a=i*Math.PI/32;
        outline.push([-4-r*Math.sin(a),-2+1.28*r*Math.cos(a)]);
      }
      floor(outline,base,top,c);
    }
    bow(13,103.7,14,blue);
    for(let j=0;j<24;j++)bow(13+j*pitch,14.37+j*pitch,14.06,silver);
    bow(103,104.1,14.08,silver);
    for(let i=1;i<16;i++){
      const a=i*Math.PI/32;
      panel(-4-14*Math.sin(a),58,-2+17.92*Math.cos(a),.09,90,.1,metal);
    }
    // Deep north wall with punched windows and a stepped upper shoulder.
    panel(7,51.5,-2,22,77,32,rose);
    panel(7,99.5,-8.5,22,19.2,19,rose);
    panel(7,109.4,-8.5,22.3,.52,19.3,stone);
    for(let j=0;j<25;j++){
      const y=15.1+j*pitch;
      for(let k=0;k<(j<20?12:7);k++){
        panel(18.05,y,-16.62+k*2.64,.14,2.49,1.52,j>11?0x52788c:0x344859);
      }
      for(let k=0;k<8;k++)panel(-2.6+k*2.72,y,-18.06,1.58,2.46,.17,glass);
    }
    // Projecting stone-framed office bay above the recessed lower floors.
    panel(10.8,59.9,15.45,12.9,60.5,4.1,rose);
    for(let j=0;j<20;j++){
      const y=15.1+j*pitch,front=j<4?14.08:17.58;
      panel(10.8,y,front,10.75,2.37,.17,j===13||j===14?0x273849:0x426885);
      for(let k=-2;k<=2;k++)panel(10.8+k*1.79,y,front+.11,.065,2.38,.08,metal);
    }
    // Rounded blue penthouse glazing steps back in two stages.
    for(const [x,z,w,levels] of [[8.1,13,8,4],[14.55,7.6,4.6,3]]){
      const r=1.64;
      const cap=(y,h,b,c)=>{
        panel(x,y,z/2,w+2*b,h,z+2*b,c);
        panel(x-r/2,y,z+r/2,w-r+2*b,h,r+2*b,c);
        add(new T.CylinderGeometry(r+b,r+b,h,16),c,cx+x+w/2-r,y,cz+z);
      };
      cap(90+levels*pitch/2,levels*pitch,0,blue);
      for(let k=0;k<=levels;k++)cap(90+k*pitch,.53,.13,silver);
      for(let k=1;k<4;k++)panel(x-w/2+k*(w-r)/4,90+levels*pitch/2,z+r,.08,levels*pitch,.09,metal);
    }
    panel(.15,62,8,8.5,98,18.6,wine);
    panel(3.9,62,17.48,.79,99,.77,rose);
    panel(.15,110.95,8,8.7,.39,18.8,stone);
    for(let j=0;j<25;j++)panel(.06,15.1+j*pitch,17.36,6.92,2.4,.17,blue);
    // Three open balconies below the continuous glazed cylinder.
    const drum=(r,h,y,c)=>add(new T.CylinderGeometry(r,r,h,32),c,cx-2,y,cz+18.49);
    for(let j=0;j<3;j++){
      const y=32+j*pitch;
      drum(2.49,.45,y,dark);
      drum(2.44,.95,y+.66,wine);
      drum(2.48,.1,y+1.18,metal);
    }
    drum(2.39,65.7,76.2,blue);
    for(let j=0;j<18;j++)drum(2.46,1.23,43.95+j*pitch,wine);
    for(let j=-5;j<=5;j++){
      const a=j*Math.PI/10;
      panel(-2+2.39*Math.sin(a),76.2,18.49+2.39*Math.cos(a),.064,65.7,.064,metal);
    }
    // Ribbed crown and outward rising rods with bright spherical tips.
    drum(3.93,.68,109.28,dark);
    drum(3.8,5.56,112.32,silver);
    drum(3.87,.2,115.1,white);
    for(let j=0;j<40;j++){
      const a=j*Math.PI/20;
      panel(-2+3.8*Math.sin(a),112.32,18.49+3.8*Math.cos(a),.09,5.52,.09,metal);
    }
    for(let j=0;j<12;j++){
      const a=(j-5.5)*Math.PI/11,dx=Math.sin(a),dz=Math.cos(a);
      add(new T.CylinderGeometry(.085,.085,Math.hypot(5.6,2.3),6)
        .rotateX(Math.atan2(5.6,2.3)).rotateY(a),metal,cx-2+6.45*dx,114.83,cz+18.49+6.45*dz);
      add(new T.SphereGeometry(.24,8,6),white,cx-2+9.25*dx,115.98,cz+18.49+9.25*dz);
    }
  });
  majestic.label('sportsfuel',229,-6.15,4,.57);
  majestic.label('Capital Watch Services',238.5,-6.15,6.3,.56);
  majestic.label('MAJESTIC CENTRE',253.5,-4.31,7.6,.46,4.47);
  return [central.item,mercer.item,majestic.item];
}

// Jervois Quay has two 10.1 m carriageways. Local X=0 follows the median.
// Keep the walkway outside both shoulders and break at the Harris St junction.
function wellingtonQuayWalk(strip){
  for(const side of [-1,1]){
    const start=side<0?-38:-40,end=side<0?42:39;
    const band=(a,b,c)=>strip(side<0?-b:a,side<0?-a:b,start,end,c);
    band(12.26,12.62,0x8a8881);
    band(12.62,14.85,0xc1b8a7);
    band(14.85,15.12,0x968f86);
  }
}

// Cable St changes width at the Market Lane and Taranaki St junctions.
// Each row ties a surveyed facade point to the corresponding kerb point.
function wellingtonCableWalk(strip){
  const cross=[[248,353,246.2,356.1],[264,364,262.3,366.9],
    [296,386,293.6,389.15],[332,412,329.7,414.96],
    [332,412,332.8,416.2],[332,412,335.4,415.3],
    [332,412,337.1,413.1],[344,381,349.5,383.4]];
  for(let j=1;j<cross.length;j++){
    const section=([x,z,u,v],t)=>[x+(u-x)*t-323,z+(v-z)*t-386];
    for(const [a,b,c] of [[0,.88,0xb8ad9f],[.88,1,0x878786]])
      strip(a,b,0,1,c,0,(t,k)=>section(cross[j-1+k],t));
  }
}

// East of Tory. Metres from the Cable intersection, X along Cable, Z towards Wakefield.
function wellingtonQT(add,box){
  const grey=0x969693,dark=0x292931,wood=0xbc865c,glass=0x435664;
  const plan=[[11,27],[38,20],[55,10],[63,10],[63,39],[11,41]];
  wellingtonFootprint(add,plan,-1,17,dark);
  wellingtonFootprint(add,plan,17,17.25,0xafada6);
  // Follow each change of bearing with a recessed loggia and a timber fascia.
  for(let i=0;i<3;i++){
    const [x,z]=plan[i],[u,v]=plan[i+1],a=Math.atan2(z-v,u-x),len=Math.hypot(u-x,v-z);
    const panel=(s,y,r,w,h,d,c)=>add(new T.BoxGeometry(w,h,d).rotateY(a),c,
      x+s*Math.cos(a)-r*Math.sin(a),y,z-s*Math.sin(a)-r*Math.cos(a));
    const n=[3,2,1][i],b=len/n;
    for(let j=0;j<n;j++){
      const s=(j+.5)*b;
      panel(s,2,.1,b,4.2,.25,glass);
      for(let k=0;k<4;k++){
        const y=4.1+k*3.12;
        panel(s,y+.6,.42,b,1.2,.88,grey);
        panel(s-b/2+.43,y+2.16,.42,.86,1.92,.88,grey);
        if(k===2||j===0&&i===0||k===3&&i===0&&j===1){
          panel(s,y+2.16,.14,b-.1,1.91,.25,glass);
          for(let m=1;m<7;m++)panel(s-b/2+b*m/7,y+2.16,.32,.085,1.92,.13,dark);
        }else{
          panel(s,y+1.42,.75,b-.1,.44,.1,0x65717a);
          panel(s,y+2.14,.38,.14,1.9,.77,grey);
        }
      }
      for(let m=0;m<4;m++)panel(s,16.66+m*.17,.45,b,.14,.96,wood);
    }
  }
  // Painted corner panel on the first bay.
  const muralAngle=Math.atan2(7,27);
  function mural(s,y,r,w,h,c,tilt=0){
    add(new T.BoxGeometry(w,h,.05).rotateZ(tilt).rotateY(muralAngle),c,
      11+s*Math.cos(muralAngle)-r*Math.sin(muralAngle),y,27-s*Math.sin(muralAngle)-r*Math.cos(muralAngle));
  }
  mural(4.52,13.76,.96,8.98,6.86,0xe3c995);
  mural(7.2,12,1.03,3.4,1.46,0x506c82,.14);
  for(let k=0;k<3;k++)mural(7.2,11.56+k*.4,1.1,3.3,.12,0xdbe5df,.14);
  mural(3.4,15.4,1.04,1.23,2.45,0xb97d52,-.48);
  for(let k=0;k<2;k++)mural(4.5+k,13.9,1.11,.55,3.14,0x658ab1,.48+k*.4);
  mural(7.1,15.77,1.08,1.84,1.32,0x536167);
  // Tory end wall, planted frontage and upper arched windows on the service lane.
  box(10.89,8.5,34,.24,17,14,0x344427);
  for(let i=0;i<140;i++)box(10.72,1+(i%14)*1.14,27.7+Math.floor(i/14)*1.39,.16,1.17,1.42,
    [0x475831,0x536331,0x36492c,0x42582e,0x5b662e][(i*13+Math.floor(i/7))%5]);
  for(let j=0;j<12;j++){
    const x=13+j*4.33,z=41.1-(x-11)/26;
    for(let k=0;k<4;k++){
      box(x,5.7+k*3,z,2,1.74,.19,glass);
      if(k===3)add(new T.CylinderGeometry(1,1,.2,14).rotateX(Math.PI/2),glass,x,15.1,z);
    }
  }
  // Corner court and weathering-steel portals.
  box(20,.02,18,19,.26,15,0x998f82);
  for(let j=0;j<21;j++)box(16+j*.63,1,10.7,.55,1.9,.2,dark);
  for(let j=0;j<2;j++){
    const x=12+j*3.6,z=11+j*1.6;
    box(x,3.74,z,3.45,.79,.14,0x99492c);
    for(const side of [-1,1]){
      box(x+side*1.45,1.77,z,.55,3.54,.15,0x88432a);
      add(new T.SphereGeometry(1,9,7).scale(.64,1.18,.09),0x914529,x+side*1.64,1.33,z);
      add(new T.SphereGeometry(.46,8,6).scale(1,1,.22),0x914529,x+side*1.69,2.68,z);
    }
  }
  // Painted entrance pavilion, canopy and bronze hippopotamus.
  box(52,1.83,12,20,4.1,4,0x345549);
  box(52,4.13,11.5,21,.52,5.6,0x454449);
  for(let i=0;i<68;i++)add(new T.SphereGeometry(1,5,4).scale(.28,.7,.075).rotateZ(Math.sin(i)*1.2),
    [0x94a669,0x5d8767,0x26756d,0xc8b07b][i%4],42.4+(i*7%51)*.37,.78+(i*13%17)*.14,9.96);
  for(const x of [44,47,50,53,56,59,61])box(x,1.65,9.84,x>57?1.95:.62,3.4,.15,0x1f3237);
  const bronze=0xb26c3d;
  function oval(x,y,z,w,h,d,c=bronze){
    add(new T.SphereGeometry(1,12,8).scale(w,h,d),c,x,y,z);
  }
  oval(48,5.14,10,1.15,.62,.6);
  for(const x of [47.36,48.64])for(const z of [9.68,10.32])oval(x,4.76,z,.21,.45,.2);
  oval(47,5.58,10,.52,.72,.53);
  oval(46.6,5.77,10,.26,.44,.44,0x502c21);
  for(const y of [5.36,6.19])oval(46.56,y,10,.48,.18,.5);
  for(const z of [9.68,10.32])oval(46.32,5.57,z,.065,.19,.065,0xf5ddb1);
}

function wellingtonWakefield247(add,box){
  const wall=0x38383f,steel=0x181c22,glass=0x354653,trim=0xb9c1be;
  box(33.5,14,62,47,29,27,wall);
  box(33.5,29.75,62,45,2.7,25,glass);
  for(const y of [28.6,31.2])box(33.5,y,62,49,.26,29,steel);
  for(const side of [-1,1]){
    const z=62+side*13.6;
    box(33.5,3.8,z+side*.8,48,.25,2.2,steel);
    for(let j=0;j<11;j++){
      const x=12.5+j*4.2;
      box(x,1.8,z,3.95,3.64,.22,0x20323a);
      for(let k=0;k<8;k++){
        const y=5.6+k*3.02;
        box(x,y,z,3.38,2.21,.23,glass);
        for(const dx of [-.8,0,.8])box(x+dx,y,z+side*.13,.07,2.22,.1,k?steel:trim);
        box(x,y,z+side*.14,3.4,.08,.11,k?steel:trim);
        if(j===0||j===10){
          box(x,y-1.12,z+side*.86,3.85,.18,1.92,0x828481);
          box(x,y-.54,z+side*1.78,3.83,1,.08,0x719099);
          box(x,y,z+side*1.78,3.88,.07,.09,trim);
        }else if(k)for(const dx of [-1.48,1.48])box(x+dx,y,z+side*.17,.45,2.22,.14,0x947357);
      }
    }
  }
  box(9.32,3.8,62,2.5,.27,28,steel);
  for(let j=0;j<6;j++){
    const z=50.8+j*4.48,bay=j===2||j===3,x=bay?8.92:9.87;
    box(9.85,1.78,z,.34,3.62,4.23,0x1f3138);
    for(let k=0;k<8;k++){
      const y=5.6+k*3.02;
      box(x,y,z,bay?2.35:.32,bay?3.04:2.18,3.97,bay?0x416671:glass);
      const front=x-(bay?1.21:.2),c=bay||!k?trim:steel;
      for(const dz of [-1.96,0,1.96])box(front,y,z+dz,.11,bay?3.05:2.2,.1,c);
      box(front,y+(bay?1.46:0),z,.14,.13,4,c);
      if(!bay&&k)for(const dz of [-1.69,1.69]){
        box(front,y,z+dz,.16,2.18,.52,0x775841);
        for(let r=-5;r<=5;r++)box(front-.1,y+r*.19,z+dz,.07,.055,.53,0xbe986f);
      }
    }
  }
}

// Cable / Tory / Wakefield. Both parcels share the same survey frame at
// (490,569), X east along Cable St, Z south along Tory. Orthophoto z19.
function wellingtonToryCorners(add,box){
  const cream=0xe2daca,white=0xf2eee6,grey=0x9a9d98,plum=0x524748,
    frame=0x51585c,glass=0x445765,rail=0x94b1b3;
  const plan=[[-18,-30],[-12,-36],[15,-36],[15,29],[11,31],[-17,31],[-17,9],[5,9],[5,-8],[-18,-8]];
  wellingtonFootprint(add,plan,-2,4.28,glass);
  wellingtonFootprint(add,plan,4.28,30.85,cream);
  wellingtonFootprint(add,plan,30.85,31.27,white);
  // The shared retail podium ends below the open western light court.
  box(-6.6,1,0,23.4,6.5,18,grey);
  box(-6.6,4.28,0,23.4,.25,18,0x7d8282);
  for(const z of [-6,7]){
    for(let i=0;i<3;i++){
      box(-14+i*8,17.49,z,5.35,26.41,4,cream);
      for(let j=0;j<8;j++)box(-14+i*8,6.26+j*3.25,z+Math.sign(-z)*2.07,4.38,2.34,.22,glass);
    }
  }
  for(const z of [-20,19]){
    box(-2,31.85,z,18,1.28,7,0xc0bfb9);
    for(const x of [-8,-2,4]){
      box(x,32.64,z,4,.45,3.4,grey);
      for(const t of [-1,1])add(new T.CylinderGeometry(.76,.76,.19,10),frame,x+t,32.94,z);
    }
  }
  // Facade coordinates run left to right for a viewer facing each elevation.
  function elevation(x,z,angle,width,type){
    const c=Math.cos(angle),s=Math.sin(angle);
    const put=(u,y,d,w,h,b,col,turn=0)=>{
      if(type==='tory')u=width-u;
      add(new T.BoxGeometry(w,h,b).rotateY(angle+turn),col,x+c*u+s*d,y,z-s*u+c*d);
    };
    const count=Math.ceil(width/3.5),step=width/count;
    for(let j=0;j<count;j++){
      const u=(j+.5)*step;
      put(u,1.87,.09,step-.17,3.72,.24,j%3?glass:0x506972);
      put(u,1.81,.23,.075,3.59,.09,grey);
      put(u,3.04,.24,step,.095,.14,frame);
      put(u-step/2,2.13,.24,.24,4.33,.51,cream);
    }
    put(width/2,4.05,.9,width,.33,2.12,grey);
    put(width/2,4.16,1.96,width,.53,.14,white);
    const windowBay=(u,y,w)=>{
      put(u,y,.14,w+.18,2.9,.23,grey);
      put(u,y,.28,w,2.68,.11,glass);
      put(u,y,.36,.074,2.72,.075,cream);
      put(u,y+.86,.36,w,.077,.09,cream);
    };
    function balcony(u,y,w,d,turn=0){
      put(u,y,d/2,w,.21,d,white,turn);
      if(y>30)return;
      put(u,y+.29,d,w,.39,.12,rail,turn);
      put(u,y+.72,d-.012,w,.5,.05,0x91acb6,turn);
      put(u,y+1.12,d,w,.067,.076,grey,turn);
      for(const k of [-1,0,1]){
        const a=u+k*(w/2-.07)*Math.cos(turn),b=d-k*(w/2-.07)*Math.sin(turn);
        put(a,y+.64,b,.062,1.04,.074,white);
        if(k)put(a,y+.31,b/2,.095,.39,b,rail);
      }
    }
    if(type==='tory'){
      put(18.1,17.65,.037,35.76,26.37,.1,plum);
      for(const u of [1,12,23,34])put(u,17.84,.13,.84,26.57,.26,cream);
      for(let f=0;f<8;f++){
        const y=4.96+f*3.25;
        for(const u of [3,8,14,19,25,30,35])windowBay(u,y+1.51,1.49);
        for(const u of [6,17,28,34.7]){
          windowBay(u,y+1.51,2.82);
          balcony(u,y,3.22,1.84);
          if(f===7)balcony(u,y+3.27,3.51,2.04);
        }
        for(let k=0;k<8;k++){
          const u=37.9+k*3.51;
          windowBay(u,y+1.48,2.76);
          put(u,y-.12,.38,3.5,.31,.26,white);
          if((k+f)%4===0)put(u+.95,y+.46,.39,.74,.78,.09,0xb07550);
        }
      }
    }else if(type==='cable'){
      for(let j=0;j<6;j++){
        const u=2.32+4.51*j;
        put(u-1.92,17.76,.56,.42,26.42,1.11,white);
        for(let f=0;f<8;f++){
          const y=4.96+f*3.25;
          windowBay(u,y+1.51,3.61);
          balcony(u,y,3.88,1.91,-.22);
          if(f===7)balcony(u,y+3.26,4.16,2.16,-.22);
          if((f+j)%5===1)put(u-.81,y+.46,1.13,.69,.76,.48,0x64794a);
        }
      }
    }else{
      for(const u of [3,13.5,24]){
        put(u,18.24,.97,3.25,28.08,2.05,cream);
        for(let f=0;f<8;f++){
          const y=6.81+f*3.25;
          put(u,y,2.04,2.69,3.12,.15,frame);
          put(u,y,2.14,2.53,2.85,.1,0x75848a);
          put(u-.61,y-.64,2.23,1.18,1.01,.1,[0xb16039,0xc99151,0x924a40][(f+Math.floor(u))%3]);
          put(u,y,2.24,.086,3.22,.13,cream);
        }
      }
      for(const u of [8.26,18.75]){
        for(let f=0;f<8;f++){
          const y=4.96+f*3.25;
          windowBay(u,y+1.54,6.47);
          balcony(u,y,7.29,2.06);
          put(u,y+1.55,1.12,.13,3.17,1.97,cream);
          if(f===7)balcony(u,y+3.26,7.4,2.08);
        }
      }
      put(26.85,17.8,.41,2.31,26.52,.97,plum);
    }
  }
  // Retail cladding and roller door on the service lane.
  for(let j=0;j<7;j++){
    box(-18.13,2,-28+j*3,.28,4.1,.2,grey);
    box(-18.1,4,-28+j*3,.3,.24,3,white);
  }
  for(let j=0;j<8;j++)box(-18.08,5.13+j*3.25,-19,.23,.07,21.84,grey);
  for(const z of [-28,-16,-5,6,16,26])box(16.78,1.99,z,.19,4.29,.19,white);
  box(15.18,16.91,28,.74,26.94,2.11,plum);
  box(15.14,16.91,-35.34,.5,27.19,1.45,white);
  elevation(15,29,Math.PI/2,65,'tory');
  elevation(15,-36,Math.PI,27,'cable');
  elevation(-17,31,0,28,'wakefield');
  for(let f=0;f<8;f++)for(const z of [-28,-20,-12,11,19,27]){
    box(z<0?-18.05:-17.05,6.4+3.25*f,z,.18,2.88,.86,glass);
  }
  for(const z of [-24,-18,-12,13,19,25])box(z<0?-18.17:-17.17,17.6,z,.17,26.5,.14,grey);
  box(-18.37,1.92,-3,.19,3.92,5,frame);
  for(let j=0;j<15;j++)box(-18.49,.28+j*.24,-3,.09,.057,5,grey);
  // Wrap the shop canopy and display glazing around the two clipped corners.
  for(const [x,z,w,a] of [[-15,-33,8.49,-Math.PI*.75],[13,30,4.47,.464]]){
    add(new T.BoxGeometry(w,3.8,.24).rotateY(a),glass,x,1.92,z);
    add(new T.BoxGeometry(w,.35,2.91).rotateY(a),white,x+Math.sin(a),4.09,z+Math.cos(a));
  }
}

// Tākina: recessed foyer below a continuous folded bronze skin. The upper
// windows and entrances are defined by the edges of the cladding panels.
function wellingtonTakina(add,box){
  const iron=0x22232b,glass=0x344958;
  const smooth=t=>t*t*(3-2*t);
  const crest=(x,c,w)=>Math.exp(-(((x-c)/w)**2));
  const plan=[[-109,-14],[-100,-32],[-79,-30],[-38,-30],[-34,-29],[-34,22],
    [-39,23],[-82,16],[-99,18],[-93,-2],[-94,-10]];
  wellingtonFootprint(add,plan,-3,21.65,glass);
  wellingtonFootprint(add,plan,21.65,22.12,0x77797a);
  box(-64,22.43,-2,44,.85,46,0x89898a);
  for(let j=0;j<6;j++){
    box(-39,22.69,-24+j*8.7,4.5,1.12,5.1,iron);
    for(const t of [-1,1])add(new T.CylinderGeometry(.92,.92,.25,10),0x979796,-39+t,23.34,-24+j*8.7);
  }
  const panels=[];
  function edge(x,z,lower,top,eye=0){
    panels.push({x,z,lower,top,eye});
  }
  // Cable: long tapered clerestory with a rounded western end.
  for(let j=0;j<=68;j++){
    const t=j/68,x=-105+j,u=(x+98)/41;
    const eye=u>0&&u<1?Math.pow(u,.36)*Math.pow(1-u,.95)*1.82:0;
    const rise=Math.sqrt(Math.max(0,1-((x+84)/20)**2));
    edge(x,-36.5-3.1*Math.cos(t*Math.PI*1.44),
      x< -84?7.9*rise:3.2+4.7*crest(x,-84,15)-1.15*crest(x,-56,10),
      24+4.8*(1-t)**3+1.2*t**3,eye);
  }
  const start=panels[68];
  for(let i=1;i<=8;i++){
    const a=i*Math.PI/16;
    edge(-37+6*Math.sin(a),start.z+6-6*Math.cos(a),start.lower,25.2);
  }
  for(let j=1;j<=34;j++){
    const t=j/34;
    edge(-31-1.02*Math.sin(t*Math.PI),start.z+6+(24-start.z-6)*t,2.47+2.2*t,25.2-1.6*t);
  }
  for(let j=1;j<=8;j++){
    const a=j*Math.PI/16;
    edge(-36+5*Math.cos(a),24+5*Math.sin(a),4.67,23.6);
  }
  // Wakefield has a tall, narrow entry and no upper ribbon window.
  for(let j=1;j<=130;j++){
    const t=j/130,x=-36-65*t;
    const arch=15.6*crest(x,-83,x< -83?7.1:13.5);
    edge(x,29+3.4*Math.sin(t*2*Math.PI)-4*t,
      .14+arch+4.53*smooth(Math.min(1,(x+83)**2/1500))*(1-t),
      23.6+2.8*t-2.4*Math.sin(t*Math.PI));
  }
  for(const [x,z] of [[-96,0],[-98,-7],[-113,-11],[-105,-39.6]])edge(x,z,3.41,25.2);
  const point=(p,y)=>[p.x,y,p.z];
  function quad(a,b,c,d,color){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...c,...d],3));
    g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();
    add(g,color,0,0,0);
  }
  for(let i=1;i<panels.length;i++){
    const a=panels[i-1],b=panels[i];
    const wake=a.z>21&&b.z>21&&a.x<=-36&&b.x<=-36;
    const cable=i<=68;
    const tint=(i*17%7)*.003;
    const shade=(lo,hi)=>new T.Color(lo).lerp(new T.Color(hi),tint).getHex();
    const bottom=p=>Math.max(.08,p.lower);
    const eyeY=p=>20.6-.058*(p.x+98);
    const inner=(p,y)=>[p.x,y,p.z+1.65*p.eye];
    const band=(lo,hi,col,at=point)=>quad(at(a,lo(a)),at(b,lo(b)),at(b,hi(b)),at(a,hi(a)),col);
    const sill=p=>eyeY(p)-4.9*p.eye, head=p=>eyeY(p)+2.4*p.eye;
    const cut=p=>Math.max(bottom(p),Math.min(sill(p),12.5));
    band(p=>bottom(p)-.38,bottom,iron);
    band(bottom,cut,shade(0x795646,0xd4af98));
    band(cut,sill,shade(0x73605b,0xc6af9c));
    if(a.eye||b.eye){
      for(const y of [sill,head])quad(point(a,y(a)),point(b,y(b)),inner(b,y(b)),inner(a,y(a)),iron);
      band(sill,head,0x547d99,inner);
      band(p=>eyeY(p)-1.2*p.eye,p=>eyeY(p)-1.16*p.eye,iron,inner);
      box(a.x,eyeY(a)-1.25*a.eye,a.z+1.65*a.eye,.052,7.3*a.eye+.01,.09,iron);
    }
    band(head,p=>p.top,shade(0x6a6161,0xddd5cc));
    band(p=>p.top,p=>p.top+.19,iron);
    const portal=p=>wake?Math.min(bottom(p),8.45*Math.sqrt(Math.max(0,1-((p.x+83)/6.5)**2))+
      3.3*smooth(Math.max(0,Math.min(1,(p.x+63)/9)))):bottom(p);
    const depth=wake?-.56:.32;
    const face=(p,y)=>[p.x,y,p.z+depth];
    const lobby=(p,y)=>wake&&Math.abs(p.x+83)<=6.5?
      [-83+(p.x+83)*.72,y>0?y*.76:y,18.6]:wake?[p.x,y,p.z-4]:cable?[p.x,y,p.z+3.2]:[p.x+(-67-p.x)*.054,y,p.z*.946];
    if(wake){
      band(portal,bottom,0x29292e,face);
      band(p=>bottom(p)-.12,bottom,0x585961);
      band(p=>bottom(p)-.82,p=>bottom(p)-.74,0x77767a,face);
      quad(point(a,bottom(a)-.38),point(b,bottom(b)-.38),face(b,bottom(b)),face(a,bottom(a)),iron);
    }
    const jamb=(p,y)=>wake?face(p,y):point(p,y-.38);
    quad(jamb(a,portal(a)),jamb(b,portal(b)),lobby(b,portal(b)),lobby(a,portal(a)),wake?0x39373b:0x19191f);
    band(()=>-2,portal,wake?0x596670:glass,lobby);
    const [mx,,mz]=lobby(a,0);
    const height=lobby(a,portal(a))[1];
    if(!wake||i%3===0)box(mx,height/2-.5,mz,.095,height+1,.12,iron);
    for(let h=7.9;h<Math.min(a.top,b.top);h+=4.6){
      if(h<Math.max(bottom(a),bottom(b))||h>sill(a)&&h<head(a)||h>sill(b)&&h<head(b))continue;
      const line=(p,y)=>[p.x+(p.x+67)*.0003,y,p.z*1.0006];
      quad(line(a,h),line(b,h),line(b,h+.046),line(a,h+.046),iron);
    }
    const inset=(p,y)=>[p.x+(-67-p.x)*.21,y,p.z*.79];
    quad(point(a,a.top),point(b,b.top),inset(b,22),inset(a,22),0x66676a);
    if(!wake||i%2===0){
      box(a.x,(sill(a)+bottom(a))/2,a.z,.043,sill(a)-bottom(a),.05,iron);
      box(a.x,(a.top+head(a))/2,a.z,.043,a.top-head(a),.05,iron);
    }
  }
  for(const [x,z] of [[-83,18.9],[-84,-35.1]]){
    box(x,1.88,z,5.5,3.84,.26,glass);
    for(const dx of [-2.7,-1.35,0,1.35,2.7])box(x+dx,1.85,z,.09,3.8,.35,iron);
    box(x,3.82,z,5.6,.46,.36,iron);
  }
  box(-83,3.13,19.12,5.52,.1,.08,0xa49989);
  for(const dx of [-.14,.14])box(-83+dx,1.6,19.13,.055,.74,.055,0xc9bead);
  for(let i=0;i<5;i++)box(-84,.035+i*.087,-39+i*.55,20,.18,.58,0xafaead);
  for(let j=0;j<17;j++)add(new T.CylinderGeometry(.078,.1,1.57,7),iron,-91+j*3.57,.26,-39.68);
}

// Taranaki Street Wharf. Keep parcel corners in the Wellington city frame:
// the oblique corners open towards the harbour and do not follow a square grid.
function wellingtonWharfBuildings(){
  const brick=0x914b3e,dark=0x653e38,cream=0xe1d8c0,stone=0xbcb6a9,
    iron=0x343c42,glass=0x3c515d,sky=0x5b7683,white=0xeeeae2;
  function parcel(n,x,z,plan,height,wall,roof,counts,kind){
    const signs=[],last=plan.length-1;
    const faces=plan.map(([a,b],i)=>{
      const [u,v]=plan[(i+1)%plan.length],angle=Math.atan2(b-v,u-a),w=Math.hypot(u-a,v-b);
      const at=(t,y,out)=>[a-x+t*Math.cos(angle)+out*Math.sin(angle),y,b-z-t*Math.sin(angle)+out*Math.cos(angle)];
      function label(text,y,d,width,h,ink,paint){
        const [x,,z]=at(w/2,y,d);
        signs.push({text,x,y,z,w:width,h,yaw:angle,ink,paint});
      }
      if(kind==='shed'&&i<2)label('SHED · 22   WELLINGTON',14.48,.27,11,.72,white);
      if(kind==='nzx'&&i===0)label('NZX',4.36,1.02,3.4,.94,white,iron);
      if(kind==='johns'&&i===2)label('ST JOHNS',3.63,1.83,3.7,.56,white,0x208878);
      if(kind==='arts'&&i===0)label('TOI ARO',4.35,.95,5,.96,white,iron);
      if(kind==='market'&&i===last)label('ONE MARKET LANE',6.42,.53,10,1.02,white,iron);
      if(kind==='nzx'&&(i===3||i===4))label('NZX   ◆   NZX',14,.67,Math.min(w,9),.64,white,0x1f4d96);
      return {angle,w,at};
    });
    function model(add,box){
      const poly=plan.map(([u,v])=>[u-x,v-z]);
      wellingtonFootprint(add,poly,-3,height,wall);
      wellingtonFootprint(add,poly,height,height+.16,roof);
      for(const [i,{angle,w,at}] of faces.entries()){
        const put=(g,c,t,y,d)=>add(g.rotateY(angle),c,...at(t,y,d));
        const panel=(t,y,d,l,h,b,c)=>put(new T.BoxGeometry(l,h,b),c,t,y,d);
        panel(w/2,height,.04,w,.52,.36,stone);
        const count=counts[i];
        if(!count)continue;
        const pitch=w/count;
        if(kind==='shed'){
          panel(w/2,14.42,.06,w,3.1,.22,0x797571);
          for(const y of [13.21,14.01,14.98,15.86])panel(w/2,y,.19,w,.049,.06,iron);
          panel(w/2,.49,.015,w,1.3,.13,dark);
          for(let j=0;j<=count;j++){
            const t=j*pitch;
            panel(t,6.4,.27,1.07,13,.7,brick);
            for(const h of [2.34,5.62,9.38,12.38])panel(t,h,.59,1.09,.09,.12,dark);
            panel(t,1.1,.47,1.34,2.27,.77,dark);
            panel(t,12.78,.47,1.32,.43,.78,dark);
            if(j===count)break;
            const m=t+pitch/2,r=Math.min(1.69,pitch*.292);
            for(const [y,h] of [[2,3.94],[7.28,2.86]]){
              panel(m,y,.18,r*2,h,.18,y===2?iron:glass);
              panel(m,y,.32,.082,h,.12,stone);
              for(const s of [-1,1])panel(m+s*r*.58,y,.32,.063,h,.12,stone);
              panel(m,y+.33,.32,r*2,.08,.12,stone);
              panel(m,y+h/2+.17,.27,r*2+.64,.38,.44,y===2?cream:dark);
            }
            panel(m,5.66,.29,r*2+.36,.19,.42,stone);
            for(const dir of [-1,1]){
              panel(m+dir*(r+.14),2.04,.27,.3,4.06,.34,cream);
              panel(m+dir*(r+.36),.93,.27,.32,1.86,.35,stone);
              panel(m+dir*(r+.1),7.24,.28,.18,3.02,.27,dark);
            }
            panel(m,3.05,.33,2*r,.11,.15,stone);
            panel(m,7.07,.33,2*r,.08,.15,stone);
            if(i===2)for(const dir of [-1,1]){
              const u=m+dir*1.84;
              put(new T.CylinderGeometry(.062,.062,3,6),iron,u,1.5,3.2);
              put(new T.ConeGeometry(1.96,.64,8),0x348475,u,3.22,3.2);
              put(new T.CylinderGeometry(.84,.84,.12,10),dark,u,.98,3.2);
            }
            // Radial brick arch, recessed fanlight and pale keystone.
            const fan=new T.Shape();
            fan.absarc(0,0,r,0,Math.PI,false);
            put(new T.ShapeGeometry(fan,8),glass,m,9.45,.22);
            put(new T.RingGeometry(r,r+.34,16,1,0,Math.PI),dark,m,9.45,.35);
            panel(m,9.42,.28,2*r+.4,.18,.41,stone);
            for(const s of [-.56,0,.56]){
              const h=r*Math.sqrt(1-s*s);
              panel(m+s*r,9.45+h/2,.31,.084,h,.11,stone);
            }
            panel(m,9.45+r+.13,.4,.34,.49,.27,cream);
            if(i===1&&j===1){
              panel(m,4.79,1.52,pitch+1.2,.22,3.1,iron);
              for(let k=-4;k<=4;k++)panel(m+k*.79,4.62,3,.12,.12,.12,0xffcb75);
            }
          }
          continue;
        }
        // Framed glazing in the local plane of each street frontage.
        function pane(t,y,l,h,n,m,c=sky,frame=white){
          panel(t,y,.085,l,h,.19,c);
          for(let k=0;k<=n;k++)panel(t+l*(k/n-.5),y,.2,.063,h,.077,frame);
          for(let k=0;k<=m;k++)panel(t,y+h*(k/m-.5),.2,l,.064,.077,frame);
        }
        if(kind==='arts'){
          const trim=0x272932;
          if(i===6){
            // The planting strip runs between Market Lane and Jervois Quay.
            for(const y of [.31,.73])panel(22,y,14.8,23,.17,.12,0x423a32);
            for(let j=11;j<34;j+=1.8){
              panel(j,.44,14.8,.15,1.28,.15,iron);
              put(new T.DodecahedronGeometry(1,0).scale(1.48,.78,.72),
                j%3<1?0x536541:0x475934,j,.82,14.22);
            }
          }
          for(const y of [4.9,5.18,15.21,15.63])panel(w/2,y,.23,w,.17,.48,trim);
          for(const y of [8.13,13.13])pane(w/2,y,w*.968,2.42,Math.max(1,Math.round(w/1.6)),3,0x637582,0xc0c4bc);
          for(let j=0;j<count;j++){
            const t=pitch*(j+.5);
            pane(t,2.56,pitch*.78,3.8,3,4,0x43575e,0xc8cbc0);
            panel(t-pitch/2,2.32,.19,.41,4.83,.44,trim);
            if(w>12&&j%3!==0)pane(t,6.12,.82,1.08,1,1,glass,stone);
            if(w>12&&j%2)pane(t,10.57,.81,1.14,1,1,glass,stone);
          }
          if(w>15)for(const t of [1.1,w-1.1])panel(t,10,.16,.39,11.7,.39,trim);
          continue;
        }
        if(kind==='market'){
          const graphite=0x38383d,metal=0x888785;
          const bays=Math.max(1,Math.round(w/4.6)),span=w/bays;
          panel(w/2,4.1,.32,w,.36,.94,white);
          panel(w/2,6.42,.13,w,4.14,.34,graphite);
          for(let k=0;k<19;k++)panel(w/2,4.56+k*.211,.34,w,.054,.12,metal);
          for(let j=0;j<bays;j++){
            const t=span*(j+.5);
            pane(t,1.87,span-.12,4,3,1,glass,iron);
            panel(j*span,2,.34,.32,4.3,.58,white);
            for(const y of [10.44,14.33,17.79])pane(t,y,span-.08,2.98,3,1,0x536872,metal);
            for(let k=0;k<5;k++){
              const y=19.56+k*3.37;
              const balcony=(i===0||i===last)?j===0||j===bays-1:i===1||i===2||i===6||i===10;
              pane(t,y+1.58,span-.12,3.02,3,1,balcony?glass:0x718690,stone);
              panel(t,y,.46,span+.03,.44,1.12,white);
              if(balcony){
                panel(t,y,1.03,span,.28,2.22,white);
                panel(t,y+.62,2.08,span,.88,.068,0x82999f);
                panel(t,y+1.12,2.08,span,.066,.09,white);
                panel(t,y-.16,1.28,span,.066,1.68,0x916549);
              }
              if(j===0||j===bays-1&&i===last)panel(j*span,y+1.61,.34,.42,3.4,.62,white);
            }
          }
          if(i===last){
            const split=span*4;
            panel(split,27.46,.46,2.15,17.38,.52,iron);
            for(let r=-4;r<=4;r++)panel(split+r*.24,27.46,.81,.082,17.38,.35,stone);
            for(const side of [-1,1])panel(split+side*1.24,27.46,.74,.36,17.38,1.25,white);
            for(let k=0;k<5;k++){
              panel(span*2,19.56+k*3.37,1.11,span*4,.6,2.2,stone);
              panel(span*2,20.25+k*3.37,2.1,span*4,.81,.11,0x879ea2);
            }
          }
          panel(w/2,36.34,.73,w+.25,.21,2.6,0x906947);
          panel(w/2,36.61,.73,w+.25,.35,2.62,iron);
          continue;
        }
        if(kind==='johns'){
          const jade=0x208878;
          panel(w/2,12.36,.01,w*.6,.58,.48,white);
          panel(w/2,12.86,.01,w*.48,.53,.48,white);
          for(let j=0;j<count;j++){
            const t=pitch*(j+.5);
            pane(t,1.88,pitch*.67,3.24,2,2,glass,stone);
            for(const y of [5.74,9.4])pane(t,y,pitch*.5,2.65,3,5,glass,stone);
            for(const side of [-1,1])for(let k=0;k<3;k++)
              panel(t+side*(pitch*.26+k*.1),7.8,.22,.065,7.16,.32,cream);
            if(i===2||i===3){
              put(new T.BoxGeometry(pitch*.88,.18,1.63).rotateX(.22),jade,t,3.71,.89);
              panel(t,3.49,1.63,pitch*.88,.24,.13,jade);
            }
          }
          put(new T.TorusGeometry(.49,.066,6,24),stone,w/2,12.05,.35);
          for(const [l,h] of [[.88,.1],[.1,.88]])panel(w/2,12.05,.35,l,h,.11,stone);
          if(i===0){
            for(const side of [-1,1])panel(w/2+side*2.54,3.94,.45,.66,8.1,.96,white);
            panel(w/2,7.76,.42,5.7,.8,.91,white);
            panel(w/2,3.59,.33,4.45,7.16,.16,iron);
            panel(w/2,3.68,.45,4.12,6.89,.11,glass);
            for(const dx of [-1.92,-.96,0,.96,1.92])panel(w/2+dx,3.65,.56,.092,6.93,.12,stone);
            for(const y of [3.28,4.12,6.92])panel(w/2,y,.57,4.24,.13,.14,stone);

          }
          if(i===2||i===3){
            for(let j=0;j<4;j++){
              const t=(j+.5)*w/4;
              if(i===3){
                put(new T.CylinderGeometry(.05,.066,3,7),iron,t,1.5,3.12);
                put(new T.ConeGeometry(2.04,.68,8),jade,t,3.06,3.12);
              }
              put(new T.CylinderGeometry(.74,.74,.12,10),iron,t,.91,3.12);
              panel(t,.48,3.12,.13,.97,.13,iron);
              for(const s of [-1,1])panel(t+s,.48,3.12,.55,.14,.69,iron);
              panel(t,.35,5.08,2.02,.81,.71,0x8bb9af);
              panel(t,.78,5.08,1.92,.09,.6,0x486450);
            }
          }
          continue;
        }
        if(kind==='nzx'){
          for(let j=0;j<count;j++){
            const t=pitch*(j+.5),r=pitch*.342;
            panel(t-pitch/2,11,.23,.47,22,.55,stone);
            pane(t,1.98,2*r,4,2,1,0x2d343b,iron);
            if(i===0){
              const arch=new T.Shape();
              arch.absarc(0,0,r,0,Math.PI,false);
              put(new T.ShapeGeometry(arch,12),glass,t,4,.16);
              put(new T.RingGeometry(r,r+.23,16,1,0,Math.PI),stone,t,4,.29);
              panel(t,4,.27,2*r,.19,.24,stone);
            }
            for(let k=0;k<4;k++){
              const y=7.84+k*3.91;
              if(i===0&&k<3)for(const side of [-1,1]){
                const u=t+side*.19*pitch;
                pane(u,y,.96,2.39,1,2,glass,stone);
                if(k===2){
                  const fan=new T.Shape();fan.absarc(0,0,.48,0,Math.PI,false);
                  put(new T.ShapeGeometry(fan,8),glass,u,y+1.19,.18);
                  put(new T.RingGeometry(.48,.59,12,1,0,Math.PI),stone,u,y+1.19,.23);
                }
              }else pane(t,y,.72*pitch,2.62,3,2,glass,iron);
            }
          }
          for(const h of [5.88,9.82,13.72,17.76,21.73])panel(w/2,h,.22,w,.31,.52,stone);
          if(i===3||i===4)panel(w/2,14,.48,w,.68,.31,0x1f4d96);
          continue;
        }
      }
      if(kind==='arts'){
        add(new T.BoxGeometry(18,.66,5).rotateY(-.62),stone,8,16.44,1);
        add(new T.BoxGeometry(15,.46,3.7).rotateY(-.62),sky,8,16.95,1);
        box(-6,17.85,-12,4.5,4,4,iron);
        box(-6,19.49,-12,4.6,1.25,4.1,brick);
        box(-6,20.24,-12,5.3,.23,4.8,iron);
        return;
      }
      if(kind==='johns'){
        box(0,13,0,4.3,2,4.3,sky);
        box(0,14.08,0,4.83,.24,4.83,stone);
        return;
      }
      // Shallow rooftop plant housings, cowls and screening.
      for(let j=-1;j<=1;j++){
        const a=-.62;
        add(new T.BoxGeometry(5.3,1.38,4.4).rotateY(a),stone,5.9*j*Math.cos(a),height+.78,-5.9*j*Math.sin(a));
        for(const k of [-1,1])add(new T.CylinderGeometry(.72,.72,.27,10),iron,5.9*j*Math.cos(a)+k*1.23,height+1.57,-5.9*j*Math.sin(a));
      }
      if(kind==='shed'||kind==='nzx'){
        for(const side of [-1,1]){
          add(new T.BoxGeometry(21,.64,.58).rotateY(-.62),stone,-side*4.4,height+.46,side*6.16);
          for(let j=-2;j<=2;j++){
            const u=j*3.6-side*4.4,v=j*2.57+side*6.16;
            add(new T.CylinderGeometry(.43,.47,1.19,10),white,u,height+.65,v);
            add(new T.CylinderGeometry(.52,.52,.18,10),stone,u,height+1.29,v);
          }
        }
      }
    }
    return {n,x,z,blocks:[[x,z]],pavement:kind==='shed'?wellingtonCableWalk:null,datumY:2.02,model,signs};
  }
  // The Jervois frontage bows towards the quay between the two street corners.
  const marketArc=Array.from({length:10},(_,j)=>{
    const t=j/9,bow=2.25*Math.sin(Math.PI*t);
    return [278+31*t-bow,440+32*t+bow];
  });
  return [
    parcel('Shed 22',323,386,[[296,386],[332,412],[344,381],[312,366]],16,brick,white,[7,4,6,0],'shed'),
    parcel('NZX Centre',290,362,[[264,364],[296,386],[312,366],[316,360],[282,336]],22,0xaba69e,white,[8,0,1,8,4],'nzx'),
    parcel('St Johns Bar & Eatery',264,344,[[248,353],[264,364],[282,336],[265,324]],12.1,white,white,[5,0,6,5],'johns'),
    {n:'Circa Theatre',x:372,z:414,yaw:66.8,datumY:2.28,blocks:[[372,414]],model:wellingtonCirca,
      signs:[
        {text:'CIRCA  THEATRE',x:-5,y:9.46,z:15.8,w:9,h:1.06,ink:0xf05248},
        {text:'CIRCA',x:10.7,y:10.57,z:16.38,w:3.98,h:1.08,paint:0xac3e3c,ink:white},
        {text:'CHOU CHOU',x:-6.51,y:3.97,z:16.03,w:3.83,h:.57,ink:0xf6b4ce,paint:iron},
        {text:'CIRCA',x:-16.62,y:4.91,z:-12.39,w:3.22,h:.86,yaw:Math.PI,ink:0xf36159},
        {text:'T H E A T R E',x:-16.62,y:4.24,z:-12.39,w:2.83,h:.46,yaw:Math.PI,ink:0xf36159}
      ]},
    parcel('Toi Aro',265,409,[[299,413],[255,381.5],[253.5,381],[252,381.4],[250.5,383],[250,385],[250.4,387],[268,423],[278,440]],16,0x3e4047,stone,[11,1,1,1,1,1,9,4,0],'arts'),
    parcel('One Market Lane',301,439,[[325,430],[299,413],...marketArc],36.35,iron,0x505258,[7,6,...marketArc.map(()=>1)],'market')
  ];
}

// Circa Theatre. +Z faces Te Papa, +X runs north along Taranaki Street.
// The stepped rear wall leaves room for the escape stair inside the parcel.
function wellingtonCirca(add,box){
  const charcoal=0x404145,trim=0x606266,iron=0x26292d,glass=0x385367,
    white=0xe3ded2,steel=0x9aabad,timber=0xa35f43;
  const base=[[-17,-12],[0,-12],[0,-17.4],[13,-17.4],[13,-11],[18,-11],
    [18,14],[10,14],[10,15.4],[-15,15.4],[-17.3,15],[-19,13.4],[-19.6,11.1],[-19.6,3]];
  wellingtonFootprint(add,base,-2,.64,0x999690);
  wellingtonFootprint(add,base,.64,6.86,charcoal);
  wellingtonFootprint(add,base,6.86,7.08,iron);
  box(6.5,8.92,-10.2,13,4.12,14.4,charcoal);
  box(6.5,11.07,-10.2,13.32,.23,14.74,iron);
  box(-3,8.32,10.9,23.8,3.64,9,charcoal);
  box(-3,10.2,10.9,24.12,.22,9.25,iron);
  box(12.8,8.42,8.2,10.4,3.28,11.6,trim);
  box(12.8,10.18,8.2,10.66,.26,11.87,iron);
  box(10.7,6.68,14.8,4.1,9.1,2.8,charcoal);
  box(10.7,11.31,14.8,4.3,.23,3.1,trim);
  box(-7,7.94,-3,3.68,2.24,3.7,trim);
  box(-7,9.15,-3,4.23,.2,4.1,iron);
  for(let j=0;j<9;j++)box(-7,7.22+j*.19,-4.88,3.3,.07,.1,iron);
  function rod(a,b,r,c=steel){
    const v=new T.Vector3(...b).sub(new T.Vector3(...a));
    const g=new T.CylinderGeometry(r,r,v.length(),6);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()));
    add(g,c,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);
  }
  // Weatherboard coursing around the rounded Cable Street corner.
  for(const i of [0,2,4,5,9,10,11,12,13]){
    const [x,z]=base[i],[u,v]=base[(i+1)%base.length],l=Math.hypot(u-x,v-z);
    const a=Math.atan2(z-v,u-x),height=i===2?11:6.86;
    const wall=(t,y,d,w,h,b,c)=>add(new T.BoxGeometry(w,h,b).rotateY(a),c,
      x+t*Math.cos(a)-d*Math.sin(a),y,z-t*Math.sin(a)-d*Math.cos(a));
    for(let y=.83;y<height;y+=.33)wall(l/2,y,.025,l,.036,.066,iron);
    const n=Math.ceil(l/(i===2?2.04:3.48));
    for(let j=0;j<n;j++)wall(j*l/n,(height+.65)/2,.1,.16,height-.65,.17,trim);
    if(i===12||i===13){
      const t=l*.48;
      wall(t,3.17,.18,1.59,2.58,.19,iron);
      wall(t,3.17,.29,1.42,2.42,.06,i===12?0x9e4935:0x3b6179);
      for(let k=0;k<4;k++)wall(t,2.31+k*.19,.34,1.08-k*.14,.068,.05,white);
      wall(t,3.68,.34,.92,.85,.04,0xdeb974);
    }
  }
  // Three sash windows over the loading door.
  for(const x of [2.44,6.5,10.56]){
    box(x,8.03,-17.57,2.06,2.65,.28,trim);
    box(x,8.03,-17.75,1.76,2.34,.13,white);
    box(x,8.03,-17.84,1.57,2.14,.08,glass);
    box(x,8,-17.91,1.72,.08,.1,white);
    box(x,6.76,-17.83,2.16,.12,.37,trim);
  }
  box(5.7,2.07,-17.56,2,3.06,.25,iron);
  box(-.9,4.67,-12.17,1.68,3.06,.29,iron);
  for(const [x,y] of [[-1,5.85],[-7.4,3.26]]){
    box(x,y,-13.33,1.82,.18,2.16,steel);
    for(let j=0;j<=13;j++)box(x-.91+j*.14,y+.55,-14.36,.038,1.07,.04,steel);
    box(x,y+1.08,-14.36,1.86,.066,.07,steel);
    for(const z of [-12.4,-14.1])box(x,y/2,z,.14,y,.14,trim);
    for(let j=0;j<15;j++){
      box(x-1.06-j*.31,y-.173*j,-13.33,.32,.093,1.94,trim);
      box(x-1.06-j*.31,y+.5-.173*j,-14.32,.042,1.11,.04,steel);
    }
    for(const z of [-12.35,-14.32])for(const h of [-.13,1.08])
      rod([x-.9,y+h,z],[x-5.56,y+h-2.59,z],h<0?.095:.047);
  }
  for(let j=0;j<5;j++)box(-12.96-j*.31,.67-j*.166,-13.33,.32,.1,1.94,trim);
  for(const z of [-12.35,-14.32])rod([-12.96,.58,z],[-14.29,-.13,z],.095);
  // Tall glazed entrance bays, red sign tower and upper balcony.
  for(let j=0;j<=28;j++)box(-14.86+j*.83,5.26,15.49,.073,9.67,.14,iron);
  for(let j=0;j<7;j++){
    const x=-13+j*3.24;
    for(const y of [2.72,7.01]){
      box(x,y,15.63,2.77,3.78,.26,iron);
      box(x,y,15.8,2.49,3.47,.1,glass);
      box(x,y+.41,15.91,2.56,.09,.15,trim);
      box(x,y,15.91,.072,3.53,.15,trim);
    }
  }
  for(const x of [9,10.7,12.4])box(x,5.62,16.24,.13,10.9,.15,trim);
  for(const y of [3.01,7.66]){
    box(10.7,y,16.36,2.08,2.61,.23,white);
    box(10.7,y,16.51,1.81,2.39,.11,0xa9b6bb);
    box(10.7,y,16.6,.1,2.42,.07,white);
  }
  box(15.45,7.48,14.15,4.52,2.84,.34,glass);
  box(15.45,6.05,14.66,5,.22,1.45,white);
  for(let j=0;j<=20;j++)box(13.05+j*.24,6.6,15.32,.045,1.1,.052,iron);
  box(15.45,7.15,15.32,4.91,.08,.09,iron);
  // Curved suspended canopy. Folded ribbons taper into the outside rail.
  const rim=t=>16.31+6.42*Math.sqrt(Math.max(0,1-t*t));
  for(let k=0;k<9;k++){
    const vertices=[];
    function point(i,lower){
      const t=i/22-1,x=-4+t*10.6,z=16.15+(rim(t)-16.15)*(k+1)/9;
      const wave=Math.sin(i*.81+k*.68);
      return [x,lower?5.27+.13*k+.52*wave-.41*(1-t*t):7.32+.14*Math.cos(t*3),z+lower*.44*wave];
    }
    for(let i=0;i<44;i++){
      const a=point(i,0),b=point(i+1,0),c=point(i+1,1),d=point(i,1);
      vertices.push(...a,...b,...c,...a,...c,...d);
      if(k===8)rod(a,b,.078,steel);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    g.computeVertexNormals();
    add(g,[0x329592,0x329f9a,0x429eae,0x3088a1,0x307cb1,0x3366a4,0x378bc1,0x275ea0,0x3281bf][k],0,0,0);
  }
  for(const t of [-.81,-.32,.32,.81]){
    const x=-4+10.6*t;
    rod([x,9,15.6],[x,7.22,rim(t)],.079,iron);
    rod([x,.38,rim(t)],[x,7.3,rim(t)],.071,iron);
  }
  box(-1,.04,19,32,1.36,7.3,0x93887c);
  for(let j=0;j<4;j++)box(-6,.62-j*.18,22.87+j*.39,5.6,.2,.42,white);
  for(const x of [-13,1,6,11]){
    box(x,1.14,22.21,4.35,.89,.85,0x58483e);
    box(x,1.72,22.21,4.32,.37,.8,0x68753e);
    for(let j=0;j<5;j++)box(x,.16+j*.113,23.1,2.91,.09,.74,timber);
  }
  for(const x of [-11,-6,0,5,10]){
    add(new T.CylinderGeometry(.66,.66,.11,12),timber,x,1.54,19);
    box(x,1.1,19,.13,.85,.13,iron);
    for(const s of [-1,1])box(x+s*.94,1,19,.51,.58,.53,trim);
  }
  for(const x of [-17.3,-13.97])box(x,1.64,-12,.28,4.46,.57,trim);
  box(-16.62,4.57,-11.44,5.93,1.96,1.8,charcoal);
  box(-15.64,1.84,-12.1,2.48,3.58,.24,iron);
  for(const x of [-19.15,-18.6,-18.05])box(x,1.2,-11.48,.53,5.12,1.68,charcoal);
  for(let i=0;i<6;i++)box(-19.76,4.75,9.56+i*.46,.11,.63,.46,
    [0x8e3e83,0x3d62aa,0x4e934c,0xffc437,0xeb7c32,0xba3535][i]);
}

// Two rows of seven folded roof bays, ridge to ridge over the glazed hall.
function wellingtonWharewaka(add,box){
  const frame=0x383839,glass=0x38525b,red=0x873e32;
  box(0,4,0,17,11,51,glass);
  for(const y of [0,4.7,9.3])box(0,y,0,17.9,.47,52,frame);
  for(const side of [-1,1]){
    for(let j=-14;j<=14;j++)box(side*8.57,4.7,j*1.8,.19,9.45,.115,frame);
    for(let j=-4;j<=4;j++)box(j*1.92,4.7,side*25.6,.17,9.5,.24,frame);
    for(let j=0;j<7;j++){
      const z=j*8-28;
      for(const dir of [-1,1]){
        add(new T.BoxGeometry(.46,10.57,.59).rotateX(dir*.37),red,side*9,4.65,z+4+dir*1.94);
        add(new T.BoxGeometry(.14,10.57,.64).rotateX(dir*.37),frame,side*9.31,4.65,z+4+dir*1.94);
      }
      const corners=[[0,10,z],[side*10.9,9.6,z],[side*10.9,9.6,z+8],[0,10,z+8]];
      for(let k=0;k<4;k++){
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute([...corners[k],...corners[(k+1)%4],side*5.45,12.18,z+4],3));
        g.computeVertexNormals();
        add(g,[0xa9bbca,0xc2cdd2,0x97aabb,0xb9c5cf][k],0,0,0);
      }
    }
    box(side*10.85,9.43,0,.21,.4,56,frame);
    box(0,9.49,side*27.95,21.83,.39,.2,frame);
    box(0,2,side*25.86,6.24,4.15,.34,frame);
    for(const x of [-1.4,1.4])box(x,1.9,side*26.09,2.55,3.68,.16,glass);
    box(0,4.28,side*26.78,8.2,.23,3,red);
  }
}

function wellingtonBoatshed(add,box){
  const white=0xf1e9d9,red=0xae4132,iron=0x35434a,deck=0x90755f;
  function shed(x,z,w,d,h,yaw){
    const put=(g,c,u,y,v)=>add(g.rotateY(yaw),c,x+u*Math.cos(yaw)+v*Math.sin(yaw),y,z-u*Math.sin(yaw)+v*Math.cos(yaw));
    const panel=(u,y,v,l,a,b,c)=>put(new T.BoxGeometry(l,a,b),c,u,y,v);
    panel(0,h/2-1,0,w,h+2,d,white);
    panel(-1.7,-.29,0,w+5,.54,d+1,deck);
    const pitch=.34,rise=w/2*Math.tan(pitch);
    for(const s of [-1,1]){
      put(new T.BoxGeometry((w/2+.56)/Math.cos(pitch),.24,d+1).rotateZ(-s*pitch),red,s*w/4,h+rise/2,0);
      for(let k=1;k<6;k++)panel(s*w*k/12,h+(6-k)*rise/6+.13,0,.08,.086,d+.92,0xd2684c);
      const shape=new T.Shape([new T.Vector2(-w/2,0),new T.Vector2(w/2,0),new T.Vector2(0,rise)]);
      put(new T.ExtrudeGeometry(shape,{depth:.18,bevelEnabled:false}),white,0,h,s*d/2-.09);
      for(const y of [3.56,h-.16])panel(s*w/2,y,0,.54,.32,d+.5,iron);
      const n=Math.round(d/3.6);
      for(let j=0;j<n;j++){
        const v=d*((j+.5)/n-.5);
        panel(s*(w/2+.04),1.66,v,.14,3.24,d/n-.38,0x536369);
        panel(s*(w/2+.06),h-1.56,v,.19,1.98,d/n-.56,iron);
        panel(s*(w/2+.18),h-1.56,v,.09,2,.09,white);
        panel(-w/2-2.32,2.14,v,.13,5.48,.13,white);
      }
      for(const u of [-5,-2.5,0,2.5,5])panel(u,h-1.57,s*(d/2+.1),1.67,2,.21,iron);
      panel(0,h+.7,s*(d/2+.15),1.27,1.27,.21,red);
    }
    panel(-w/2-1.28,3.56,0,2.98,.29,d+.44,white);
    panel(-w/2-2.47,4.74,0,.12,.13,d+.34,white);
    for(let i=0;i<d;i++)panel(-w/2-2.47,4.14,i-d/2,.084,1.14,.084,white);
  }
  shed(0,0,16,32,7.04,.146);
  shed(2,32,15.65,14,7.1,-.087);
  box(5,2.42,21,22,6.2,9,white);
  box(5,5.63,21,22.57,.26,9.5,0xd5d7cf);
  for(let j=0;j<15;j++)box(-8+j*1.54,5.79,21,.062,.076,9.4,white);
}

// Hikitia's hull measures 48.58 by 15.88 m. Local -Z points to the bow.
function wellingtonHikitia(add,box){
  const orange=0xbe542d,iron=0x353a38,cream=0xe0d7c1,deck=0x84472f;
  const plan=[[-7.94,20],[-7.94,-16],[-6,-21],[-3,-23.6],[0,-24.29],[3,-23.6],[6,-21],[7.94,-16],[7.94,20],[6,23],[3,24.29],[-3,24.29],[-6,23]];
  wellingtonFootprint(add,plan,-2,2.4,iron);
  wellingtonFootprint(add,plan,2.4,2.94,orange);
  wellingtonFootprint(add,plan,2.94,3,deck);
  function rod(a,b,w,c=iron){
    const v=new T.Vector3(...b).sub(new T.Vector3(...a));
    const g=new T.CylinderGeometry(w,w,v.length(),6);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()));
    add(g,c,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);
  }
  for(const s of [-1,1]){
    for(let j=-8;j<=10;j++){
      box(7.77*s,3.53,2*j,.07,1.11,.07,cream);
      if(j%3===0)add(new T.TorusGeometry(.64,.17,5,12).rotateY(Math.PI/2),iron,s*8,2.21,j*2);
    }
    box(7.77*s,4.07,2,.08,.085,36,cream);
    for(const z of [-14,16,20])add(new T.CylinderGeometry(.53,.72,.92,10),orange,s*5,3.43,z);
    for(const z of [-5,5])rod([s*5.6,3,z],[s*2.55,12.4,z*.48],.54);
    rod([s*5.6,3,-5],[s*2.55,12.4,2.4],.23);
    rod([s*5.6,3,5],[s*2.55,12.4,-2.4],.23);
    rod([s*3,13,5],[s*1.85,24,4],.32);
    rod([s*3,13,-4],[s*1.85,24,4],.27);
    rod([s*1.85,24,4],[s*.9,33,-23],.089);
    rod([s*1.85,24,4],[s*3,14,10],.12);
  }
  add(new T.CylinderGeometry(4.74,5,1.26,20),iron,0,12.31,0);
  box(0,13,3,9.62,.56,15,orange);
  box(0,15,6.8,8.4,3.65,6.85,iron);
  box(0,6,11,10,5.98,8,cream);
  box(0,8,11,10.22,1.23,8.22,iron);
  box(0,9.13,11,10.69,.26,8.69,orange);
  for(let j=-2;j<=2;j++)box(j*2,8,15.17,.18,1.32,.16,cream);
  const corner=(j,s,t)=>[s*(2.1-j*.12),13.7+j*1.9+t*(1.46-j*.065),-4-j*1.94+t*(1.43-j*.065)];
  for(const s of [-1,1])for(const t of [-1,1]){
    rod(corner(0,s,t),corner(10,s,t),.185);
    for(let j=0;j<10;j++){
      rod(corner(j,s,t),corner(j+1,s,-t),.084);
      if(s===1)rod(corner(j,s,t),corner(j+1,-s,t),.078);
    }
  }
  rod([0,33,-23.4],[0,10,-23.4],.067);
  box(0,10,-23.4,.86,1.6,.86,orange);
  add(new T.TorusGeometry(.62,.12,5,12,4.9),iron,0,8.78,-23.4);
}

// Te Ngākau. Local dimensions in metres. Each building has its own surveyed
// orientation. The plaza is in city axes and the bridge follows the median.
function wellingtonCityGallery(add,box){
  const limestone=0xd7d4c8,cap=0xebe8db,shade=0xa5a399,glass=0x293744,bronze=0x756347;
  const plan=[[-28,17],[28,17],[28,-4],[21,-4],[21,-14],[10,-14],[10,-18],[-19,-18],[-19,-12],[-28,-12]];
  wellingtonFootprint(add,plan,-3,13.8,limestone);
  wellingtonFootprint(add,plan,13.8,14.2,cap);
  wellingtonFootprint(add,plan,14.2,14.32,shade);
  box(0,15,-1,37,1.5,19,0x86898b);
  for(const x of [-12,0,12]){
    box(x,16,-1,8,.7,15,glass);
    for(let j=-3;j<=3;j++)box(x,16.4,2*j-1,8.3,.15,.11,cap);
  }
  for(const [y,h,d,c] of [[.45,1.7,.5,shade],[2,.21,.51,cap],[8.8,.38,.45,cap],[12.6,.22,.6,shade],[13,.44,.86,cap],[14,.32,.5,cap]])
    box(0,y,17.1,56.6,h,d,c);
  for(const sign of [-1,1]){
    for(let i=0;i<6;i++){
      const x=sign*(7.5+i*3.55);
      for(const [y,h] of [[5.42,5.36],[10.75,2.46]]){
        box(x,y,17.22,2.48,h+.46,.51,cap);
        box(x,y,17.51,2.09,h,.16,glass);
        for(const t of [-.52,.52])box(x+t,y,17.63,.07,h,.09,shade);
        box(x,y+.18*h,17.65,2.12,.09,.12,shade);
      }
      box(x,8.46,17.44,2.16,.29,.24,shade);
    }
    box(sign*26.48,7.1,17.55,2.65,14.6,1.24,limestone);
    for(let j=0;j<7;j++){
      const z=14-j*4;
      box(sign*28.06,6,z,.19,5.3,2.28,glass);
      box(sign*28.18,6,z,.1,5.3,.12,shade);
      box(sign*28.12,10.9,z,.28,2.28,2.28,glass);
    }
    for(const y of [2,8.8,13])box(sign*28.18,y,2.5,.58,.32,29,cap);
  }
  for(let i=0;i<9;i++){
    const x=-17.6+i*3.2;
    box(x,7,-18.08,2,6,.18,glass);
    box(x,7,-18.2,.09,6,.11,shade);
  }
  box(0,7,17.46,11.5,15,1.02,cap);
  box(0,5.4,18,8.4,9.6,.25,glass);
  for(let j=-2;j<=2;j++)box(j*1.44,5.45,18.23,.12,9.5,.21,bronze);
  for(const y of [4.4,7.5,10.2])box(0,y,18.25,8.6,.15,.21,bronze);
  for(const x of [-5,5])box(x,7.34,18.24,.72,14.8,.86,limestone);
  box(0,4.58,19.12,9.4,.34,2.94,0x414744);
  for(let j=0;j<5;j++)box(0,.71-j*.16,18.52+j*.43,11.4,.22,.49,shade);
}

function wellingtonTownHall(add,box){
  const plaster=0xe4dfce,light=0xf8f3e2,trim=0xc1baa8,glass=0x35434a,roof=0x73797a;
  box(0,7.35,0,39,19.7,57,plaster);
  box(0,17.37,0,40.4,.46,58.5,light);
  wellingtonPediment(add,0,17.6,0,39.8,4.1,57.8,roof);
  for(let j=-6;j<=6;j++)for(const sign of [-1,1])
    add(new T.BoxGeometry(20.3,.12,.11).rotateZ(-sign*.203),0x9b9e99,sign*9.9,19.73,j*4.4);
  box(0,21.82,-1,3.7,.55,36,trim);
  for(const z of [-14,0,14]){
    box(0,22.45,z,3.4,1.1,3.1,roof);
    box(0,23.1,z,3.9,.27,3.6,light);
  }
  // Porticoes to Wakefield Street and the square, and long side elevations.
  for(let side=0;side<4;side++){
    const a=side*Math.PI/2,w=side%2?57:39,d=side%2?19.5:28.5,n=side%2?12:9;
    function panel(x,y,z,l,h,b,c){
      add(new T.BoxGeometry(l,h,b).rotateY(a),c,x*Math.cos(a)+(d+z)*Math.sin(a),y,(d+z)*Math.cos(a)-x*Math.sin(a));
    }
    for(const [y,h,b,c] of [[1,2.6,.44,trim],[2.32,.28,.6,light],[7,.36,.8,light],[14.6,.6,.8,trim],[15.12,.32,1.17,light],[16.98,.62,1.3,light]])
      panel(0,y,.1,w+.8,h,b,c);
    for(let i=0;i<n;i++){
      const x=(i-(n-1)/2)*w/n;
      if(side%2===0&&Math.abs(x)<7)continue;
      panel(x,4.49,.24,2.28,3.48,.42,light);
      panel(x,4.46,.49,1.78,3.17,.16,glass);
      panel(x,10.31,.22,2.78,6.18,.52,light);
      panel(x,10.04,.53,2.04,4.55,.16,glass);
      add(new T.CylinderGeometry(1.02,1.02,.17,16).rotateX(Math.PI/2).rotateY(a),glass,
        x*Math.cos(a)+(d+.53)*Math.sin(a),12.26,(d+.53)*Math.cos(a)-x*Math.sin(a));
      panel(x,10.52,.66,.11,5.45,.12,trim);
      panel(x,12.21,.68,2.16,.13,.14,trim);
      panel(x,13.49,.61,.46,.55,.28,trim);
      panel(x,15.81,.36,2.1,.65,.24,roof);
      panel(x+w/n*.47,10.7,.49,.53,7,.6,plaster);
    }
    if(side%2)continue;
    panel(0,8.18,.57,15.9,16.71,1.44,plaster);
    for(const x of [-4.4,0,4.4]){
      panel(x,4.15,1.38,3.2,5.68,.44,glass);
      panel(x,10.48,1.38,3.1,5.8,.44,glass);
      panel(x,10.48,1.64,.12,5.8,.12,trim);
    }
    for(const x of [-6.6,-2.2,2.2,6.6]){
      add(new T.CylinderGeometry(.54,.69,11.78,12),light,x*Math.cos(a),8.08,(d+2.48)*Math.cos(a));
      for(const y of [1.72,14.02])panel(x,y,2.48,1.71,1.1,1.71,light);
    }
    panel(0,14.88,1.8,16.94,.67,3.97,light);
    panel(0,15.86,1.81,16.46,1.41,3.68,plaster);
    panel(0,16.86,1.88,17.52,.56,4.12,light);
    wellingtonPediment(add,0,17.14,(d+2)*Math.cos(a),17.48,3,4,plaster);
    for(let i=0;i<8;i++)panel(0,1.19-i*.17,3.08+i*.42,16,.25,.46,trim);
  }
}

// Plaza centred at (100,260). The library, gallery and hall sit on three
// different datums. Keep the paved terrace out of the Victoria St arcade.
function wellingtonCivicSquare(add,box){
  const sand=0xd3c6af,stone=0xaaa69a,brick=0xb47b59,iron=0x41484a;
  const plan=[[-57,-22],[-42,-37],[-29,-46],[22,-25],[39,-32],[58,-22],
    [56,19],[44,32],[5,20],[-8,31],[-32,31],[-33,37],[-57,32]];
  wellingtonFootprint(add,plan,-2.8,-.14,stone);
  wellingtonFootprint(add,plan,-.14,0,sand);
  for(let j=-6;j<=6;j++){
    box(-1,.009,3*j,106,.018,.068,stone);
    box(j*6,.012,-1,.068,.024,39,stone);
  }
  for(let i=0;i<4;i++){
    const r=6+i*2.46;
    add(new T.RingGeometry(r,r+.27,56).rotateX(-Math.PI/2),i%2?brick:stone,-3,.04,1);
  }
  // Elliptical garden beds with timber seat edges and staggered tree crowns.
  for(const [x,z,r] of [[-42,-11,7],[-27,15,6],[16,14,5],[29,-14,6],[-20,-21,5],[30,19,3.6]]){
    for(const [radius,h,y,c] of [[r,.52,.25,stone],[r+.12,.12,.56,brick],[r-.66,.13,.6,0x768052]])
      add(new T.CylinderGeometry(radius,radius,h,20).scale(1,1,.63),c,x,y,z);
    for(let j=0;j<3;j++){
      const u=x+(j-1)*r*.46,v=z+(j%2-.5)*2,h=3.1+j*.52;
      add(new T.CylinderGeometry(.105,.2,h,7),0x655343,u,h/2+.5,v);
      for(const s of [-1,1])add(new T.IcosahedronGeometry(1.63+j*.23,0).scale(1,1.33,.9),
        s<0?0x556c45:0x73824f,u+s*.76,h+.8+s*.48,v);
    }
  }
  for(const [x,z] of [[-30,-12],[-16,16],[11,-16],[20,-17],[34,10],[-37,18]]){
    for(const dx of [-1.37,1.37])box(x+dx,.22,z,.18,.46,.64,iron);
    for(let j=-2;j<=2;j++)box(x,.48,z+j*.14,3.65,.085,.12,brick);
    for(const dx of [-1.37,1.37])box(x+dx,.68,z+.32,.085,.76,.09,iron);
    for(const y of [.78,.95])box(x,y,z+.31,3.65,.14,.085,brick);
  }
  for(const x of [-36,10,27])for(const z of [-18,18]){
    add(new T.CylinderGeometry(.064,.12,5,8),iron,x,2.5,z);
    box(x,5,z,.76,.14,.76,iron);
    box(x,4.88,z,.62,.11,.62,0xffe9b2);
  }
  for(let j=0;j<9;j++){
    box(-57.2-j*.39,-.13-j*.17,6,.43,.28,45,stone);
    box(-20,-.14-j*.17,31.2+j*.39,21,.28,.42,stone);
  }
}

function wellingtonSeaBridge(add,box){
  const concrete=0xb2aca1,cap=0xddd4bd,steel=0x3f4b4d,deck=0x987253,
    wood=0x63412d,rust=0x99472f,green=0x456e68,ochre=0xc69950;
  function beam(a,b,w,h,color){
    const v=new T.Vector3(...b).sub(new T.Vector3(...a));
    const g=new T.BoxGeometry(w,h,v.length());
    // Keep the cross-section upright on both pitched and splayed members.
    g.rotateX(-Math.atan2(v.y,Math.hypot(v.x,v.z))).rotateY(Math.atan2(v.x,v.z));
    add(g,color,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);
  }
  // Capital E, with the paved Te Aho a Māui terrace above the glazing.
  const terrace=[[-49,-13],[-34,-19],[-15,-13],[-15,18],[-30,23],[-49,17]];
  wellingtonFootprint(add,terrace,-2,6.19,0x515c60);
  wellingtonFootprint(add,terrace,6.19,6.58,concrete);
  wellingtonFootprint(add,terrace,6.58,6.67,0xbb7856);
  for(let i=0;i<terrace.length;i++){
    const [x,z]=terrace[i],[u,v]=terrace[(i+1)%terrace.length];
    const n=Math.ceil(Math.hypot(u-x,v-z)/3);
    for(let j=0;j<n;j++){
      const a=x+(u-x)*j/n,b=z+(v-z)*j/n;
      box(a,3,b,.34,6.38,.34,concrete);
    }
    if(i!==2&&i!==5)beam([x,7.18,z],[u,7.18,v],.48,1.05,cap);
  }
  // Copper fascia, display panels and edge seating on the roof terrace.
  for(let j=0;j<5;j++){
    const x=-28.5+j*2.9,z=23-(x+30)/3;
    add(new T.BoxGeometry(2.88,1.97,.27).rotateY(.322),green,x,4.61,z+.2);
  }
  for(const z of [-11,15]){
    box(-32,6.94,z,15,.53,.95,cap);
    box(-32,7.25,z,15.18,.13,1.04,wood);
  }
  for(let j=-5;j<=5;j++)for(const sign of [-1,1])
    beam([-48,6.69,j*1.77],[-16,6.69,j*1.77+sign*4],.14,.035,sign>0?cap:wood);
  for(let i=0;i<28;i++){
    const x=-49.24-i*.48,y=6.67-(i+1)*4.72/28;
    box(x,(y-1)/2,4,.49,y+1,16,concrete);
    box(x,y,4,.49,.07,16,0xb67450);
  }
  for(const z of [-4,4,12]){
    beam([-62.4,3,z],[-49,7.68,z],.09,.1,steel);
    for(let j=0;j<=7;j++)box(-49-j*1.92,7.12-j*4.72/7,z,.09,1.11,.09,steel);
  }
  for(const z of [-5,13])beam([-62,2,z],[-49,6.36,z],1.42,2.06,cap);
  // Two spans over Jervois Quay. WCC DSA (June 2024), figures 1–3:
  // 900 x 650 beams, 6.9 m pier bays, braced west and median frames.
  const top=6.67;
  for(const x of [-15,0,15]){
    box(x,5.57,0,.94,.65,21.82,concrete);
    for(let j=0;j<4;j++){
      const z=(j-1.5)*6.9;
      box(x,2.17,z,.64,6.36,.76,concrete);
      box(x,5.04,z,.87,.56,1.38,concrete);
      if(j<3&&x!==15)for(const dir of [-1,1])
        beam([x,.21,z+3.45-dir*3.16],[x,5.29,z+3.45+dir*3.16],.2,.22,steel);
    }
  }
  const width=x=>11.28+x*.085;
  const outline=[[-15,-width(-15)],[15,-width(15)],[15,width(15)],[-15,width(-15)]];
  wellingtonFootprint(add,outline,6.34,6.58,concrete);
  wellingtonFootprint(add,outline,6.58,top,deck);
  for(let j=-4;j<=4;j++)beam([-15,5.89,j*2.33],[15,5.89,j*2.98],.65,.9,concrete);
  for(let i=-36;i<=36;i++)box(i*.41,top+.009,0,.036,.018,2*width(i*.41),wood);
  // Splayed timber parapets, carved silhouettes and celestial poles.
  for(const dir of [-1,1]){
    const at=(x,y)=>[x,y,dir*width(x)];
    for(const [y,h,c] of [[6.55,.56,wood],[7.29,1.18,deck],[7.98,.19,wood]])
      beam(at(-15,y),at(15,y),.39,h,c);
    for(let j=0;j<38;j++){
      const x=-14.8+j*.8,z=dir*(width(x)+.25);
      box(x,7.24,z,.115,1.45,.13,wood);
      if(j%3===0)box(x,7.45,z,.35,2.03,.36,rust);
    }
    for(const x of [-11,-4,4,11]){
      const z=dir*(width(x)+.49);
      const shape=new T.Shape([[-3.4,.1],[-2.3,.85],[-2.62,1.65],[-1.3,1.12],[.6,1.38],
        [2.76,.84],[3.24,.24],[2.1,.32],[2.55,-.08],[.7,-.26],[-1.8,.12],[-3.2,-.62]].map(([a,b])=>new T.Vector2(a,b)));
      add(new T.ExtrudeGeometry(shape,{depth:.23,bevelEnabled:false}).rotateY(-dir*.085),wood,x,7.24,z-.11);
      add(new T.CylinderGeometry(.21,.21,.47,10).rotateX(Math.PI/2),ochre,x+1.65,8,z+.16*dir);
    }
    for(const x of [-13,-5,5,13]){
      const z=dir*(width(x)-.4),y=11.9+Math.abs(x)*.14;
      box(x,(y+top)/2,z,.27,y-top,.29,wood);
      for(let j=0;j<4;j++)box(x,y-j*.43,z,.36,.23,.36,j%2?rust:ochre);
      if(x<0)add(new T.TorusGeometry(.72,.16,5,20,Math.PI*1.59).rotateZ(2.25),green,x,y+.8,z);
      else for(let j=0;j<4;j++)add(new T.BoxGeometry(1.87,.19,.22).rotateZ(j*Math.PI/4),ochre,x,y+.8,z);
    }
  }
  // Copper fish gateway.
  for(const side of [-1,1]){
    beam([-11,6.7,side*3.8],[-11,11.9,side*2.56],.56,.68,green);
    beam([-11,11.9,side*2.56],[-11,13.25,0],.57,.78,green);
    for(let j=0;j<7;j++)beam([-11,7+j*.71,side*(3.8-j*.17)],[-11,7.85+j*.71,side*(4.65-j*.17)],.31,.32,wood);
  }
  // Lagoon landing, north stair, southern sloping walk and timber boardwalk.
  box(19.5,6.42,0,9,.5,25.16,deck);
  for(const x of [16,23])for(const z of [-11,-5,1,7,11])
    add(new T.CylinderGeometry(.39,.45,10,8),concrete,x,1.28,z);
  for(let j=-6;j<=6;j++)box(24,7.2,j*2,.12,1.16,.12,steel);
  for(const y of [7.02,7.75]){
    box(24,y,0,.18,.14,25,wood);
    for(const dir of [-1,1])for(const x of [15.75,23.25])box(x,y,dir*12.5,1.5,.14,.16,wood);
  }
  for(let j=-12;j<=12;j++)box(19.5,6.68,j,8.98,.025,.06,wood);
  box(20,-.12,0,10,.48,82,deck);
  for(let j=-40;j<=40;j++)box(20,.13,j,10,.03,.053,wood);
  for(const dir of [-1,1]){
    const end=dir<0?31:40;
    if(dir<0)for(let i=0;i<38;i++){
      const y=top-(i+1)*(top-.15)/38;
      box(19.5,y-.18,-12.5-(i+.5)*18.5/38,6,.36,.5,concrete);
    }
    else beam([19.5,6.42,12.5],[19.5,-.1,end],6,.5,concrete);
    for(const x of [16.5,22.5]){
      beam([x,6.38,dir*12.5],[x,-.14,dir*end],.48,.78,concrete);
      beam([x,7.72,dir*12.5],[x,1.2,dir*end],.16,.16,wood);
      for(let j=0;j<=12;j++)box(x,7.1-j*6.52/12,dir*(12.5+j*(end-12.5)/12),.13,1.27,.13,steel);
    }
  }
  for(let i=-20;i<=20;i++){
    box(24.8,.59,i*2,.17,1.36,.17,wood);
    if(i%3===0)add(new T.CylinderGeometry(.28,.3,5,8),wood,24.8,-2.25,i*2);
  }
  box(24.8,1.24,0,.21,.15,80,wood);
  for(const x of [16.5,22.5])for(const z of [-25,-19,19,25,31,37]){
    const y=6.42-(Math.abs(z)-12.5)*6.52/(z<0?18.5:27.5);
    box(x,y/2,z,.47,y,.53,concrete);
  }
  for(const dir of [-1,1]){
    const z=dir*40;
    for(const y of [.57,1.21])box(20,y,z,9.78,.13,.17,wood);
    for(let x=16;x<25;x+=2)box(x,.67,z,.13,1.15,.13,wood);
  }
}

// Te Matapihi. Local +Z faces Victoria Street, with Harris Street at -X.
// The irregular rear wall follows the mapped edge of Te Ngākau Civic Square.
function wellingtonCentralLibrary(add,box){
  const stone=0xc4b9a9,white=0xe2e2dc,trim=0xada89e,iron=0x303940,
    glass=0x354956,sky=0x597483,copper=0x97664d,lip=0xd7cfc3;
  // Lower lobby is set back under the Harris Street gallery. The gallery
  // follows the bend towards Civic Square while the office floors step in.
  const square=[[36,-40],[29,-41],[14,-45],[6,-45.6],[0,-47],[-8,-50.8],
    [-16,-54],[-24,-56.5],[-31,-58],[-36,-58.5]];
  const street=[[-36,-58.5],[-38,-51],[-39,-43],[-39.5,-34],[-39.5,-24],[-39.5,-14],[-39.5,-4]];
  const edge=[[36,-4],...square,...street.slice(1)];
  const offices=[[36,-4],[36,-34],[4,-37],[-29,-43],[-38,-40],[-44,-23],[-44,-4]];
  wellingtonFootprint(add,edge,-2,16.9,glass);
  wellingtonFootprint(add,edge,16.9,17.16,iron);
  wellingtonFootprint(add,offices,17.1,22,white);
  wellingtonFootprint(add,offices,22,22.36,iron);
  wellingtonFootprint(add,offices,22.36,22.48,trim);
  box(-4,23,-19,68,1.04,24,iron);
  box(-4,23.63,-19,69,.25,25,0x879399);
  // One folded metal crown for both elevations. Each frond has a central
  // spine and paired diagonal strips, with daylight between the strips.
  const blades=[];
  for(let j=0;j<10;j++){
    const a=j*Math.PI/5,c=Math.cos(a),s=Math.sin(a);
    function point(h,t){
      const r=.27+h*.51;
      return [r*c-t*s,h,r*s+t*c];
    }
    function strip(p,q,r,u){
      blades.push(...p,...q,...r,...p,...r,...u);
    }
    strip(point(0,-.043),point(0,.043),point(3.26,.043),point(3.26,-.043));
    for(let k=0;k<15;k++){
      const h=.37+k*.166,w=(.27+h*.51)*.31;
      for(const side of [-1,1]){
        const t=w*side;
        strip(point(h,0),point(h+w,t),point(h+w+.089,t),point(h+.089,0));
      }
    }
  }
  const crown=new T.BufferGeometry();
  crown.setAttribute('position',new T.Float32BufferAttribute(blades,3));
  crown.computeVertexNormals();
  function nikau(x,z,soffit=10.92,base=0){
    const neck=soffit-3.26;
    add(new T.CylinderGeometry(.25,.31,neck-base+.16,12),0x795849,x,(neck+base)/2,z);
    add(new T.CylinderGeometry(.31,.44,1.1,12),0x545254,x,base+.43,z);
    add(new T.CylinderGeometry(.52,.26,.92,12),0x60696e,x,neck+.03,z);
    add(crown,0x939da3,x,neck,z);
  }
  // Distances along each bay and outwards from its glass line, in metres.
  function facade(path,streetSide){
    for(let i=1;i<path.length;i++){
      const [x,z]=path[i-1],[u,v]=path[i],w=Math.hypot(u-x,v-z),a=Math.atan2(z-v,u-x);
      const c=Math.cos(a),s=Math.sin(a);
      function panel(t,y,d,l,h,b,color,roll=0){
        add(new T.BoxGeometry(l,h,b).rotateZ(roll).rotateY(a),color,x+t*c+d*s,y,z-t*s+d*c);
      }
      const n=Math.ceil(w/1.86),pitch=w/n,out=streetSide?4.45:0;
      for(let j=0;j<n;j++){
        const t=j*pitch;
        panel(t+pitch/2,5.52,.045,pitch,11.2,.12,(i+j)%3?0x405665:0x506a78);
        panel(t,5.5,.17,.092,11.2,.17,iron);
        panel(t+pitch/2,14.7,out+.05,pitch,4.4,.15,(i+j)%3?glass:sky);
        panel(t,14.7,out+.18,.115,4.4,.21,iron);
        if(j%2===0)panel(t,16.93,out+.84,.14,.19,1.78,iron);
        if((j+i)%3===1)panel(t+pitch/2,15.55,out+.15,pitch*.75,.067,.06,0xc6a36b);
      }
      for(const y of [2.6,5.33,8.1,10.8,14.6,16.5])
        panel(w/2,y,y>11?out+.19:.19,w+.08,.105,.15,iron);
      panel(w/2,17.12,out/2+.72,w+.54,.28,out+1.95,0x668493);
      panel(w/2,17.29,out/2+.72,w+.54,.085,out+1.95,0xa5b4b8);
      if(streetSide){
        panel(w/2,11.13,2.18,w+.48,.43,4.93,0x43363b);
        panel(w/2,11.99,4.44,w+.49,1.39,.36,0x899299);
        for(let j=0;j<n*2;j++)panel(j*pitch/2,11.99,4.64,.035,1.39,.05,0x68747b);
        if(i<6){
          for(const dir of [-1,1])panel(w/2,5.55,.4+dir*.12,Math.hypot(w*.85,10.8),.27,.22,0x422f30,dir*Math.atan2(10.8,w*.85));
        }
        const d=3.57;
        nikau(x+c*.85+d*s,z-s*.85+d*c);
        if(i===1||i===6)nikau(u-c*.95+d*s,v+s*.95+d*c);
      }else{
        for(const y of [5.36,10.98]){
          panel(w/2,y,.34,w+.24,.94,.62,0x29475e);
          panel(w/2,y+.47,.44,w+.24,.11,.69,0xa2b7bc);
        }
        panel(w/2,12,.22,w+.19,1.95,.36,0x536e81);
        if(i===5){
          panel(w/2,4.54,1.52,w+.8,.32,3.21,iron);
          for(const t of [1.5,w-1.5])panel(t,2.08,.42,2.74,4.2,.45,iron);
          for(const t of [.89,2.11,w-2.11,w-.89])panel(t,2,.7,1.12,3.68,.1,sky);
        }
      }
    }
  }
  facade(square,false);
  facade(street,true);
  // Return at Victoria Street and close the end of the projecting gallery.
  box(-39.96,7.7,-9,1.08,6.38,10,stone);
  for(let j=0;j<6;j++)box(-40.52,5.1+j,-9,.04,.035,10,trim);
  box(-39.91,2,-9,.95,5,10,iron);
  // Glazed end panel perpendicular to the last bay at the square.
  const endAngle=Math.atan2(2,7.5);
  function endPanel(t,y,w,h,d,color){
    add(new T.BoxGeometry(w,h,d).rotateY(endAngle),color,-36-t*Math.cos(endAngle),y,-58.5+t*Math.sin(endAngle));
  }
  endPanel(2.23,14.71,4.55,4.4,.21,glass);
  endPanel(2.23,11.99,4.62,1.39,.35,0x899299);
  for(let j=0;j<4;j++)endPanel(j*1.48,14.71,.1,4.4,.36,iron);
  endPanel(2.23,14.66,4.52,.1,.32,iron);
  for(const z of [-6,-11.5]){
    box(-40.56,8.36,z,.17,2.1,1.9,lip);
    box(-40.67,8.36,z,.11,1.85,1.67,glass);
  }
  box(-41.8,14.06,-4,4.6,5.9,.32,glass);
  box(-41.8,11.99,-3.8,4.6,1.39,.31,0x899299);
  for(let j=0;j<4;j++)box(-44+j*1.48,14.76,-3.78,.1,4.18,.17,iron);
  for(const z of [-7,-12,-17,-22]){
    box(-44.06,19.55,z,.16,2.77,1.9,trim);
    box(-44.17,19.55,z,.1,2.54,1.65,glass);
  }
  for(let j=0;j<=24;j++)box(-44+j*3.33,22.81,-.24,.046,.89,.046,iron);
  box(-4,23.25,-.24,80,.065,.065,iron);
  box(-4,18.4,-2,80,7.2,4,white);
  box(-4,22.18,-2,80,.36,4.2,iron);
  for(let j=0;j<20;j++){
    const x=-42+j*4;
    for(const y of [16.55,20]){
      box(x,y,.04,1.98,2.52,.13,trim);
      box(x,y,.115,1.75,2.31,.06,iron);
      box(x,y,.155,1.56,2.1,.04,(j+Math.floor(y/2))%4?glass:sky);
    }
    box(x-2,18.4,.012,.027,7.2,.03,trim);
  }
  // Recessed shopfront and tall central lobby.
  for(let j=0;j<=40;j++){
    const x=-44+j*2,h=Math.abs(x+4)<=10?14.8:3.9;
    box(x,h/2,-3.9,.11,h,.21,iron);
    if(j<40)box(x+1,2.82,-3.94,1.72,.11,.09,j%3?0xb88b56:0xe4c28d);
  }
  for(let y=3;y<15;y+=2.25)box(-4,y,-3.86,20,.12,.22,iron);
  for(const x of [-6,-2]){
    box(x,1.6,-3.71,3.95,3.2,.34,iron);
    for(const s of [-1,1])box(x+s*.94,1.57,-3.51,1.78,2.94,.1,sky);
  }
  function arch(x){
    for(const [offset,depth,c] of [[0,4,stone],[-.17,4.09,lip]]){
      const shape=new T.Shape();
      shape.moveTo(-5,2.45+offset);
      shape.quadraticCurveTo(0,4.31+offset,5,2.45+offset);
      if(offset){
        shape.lineTo(5,2.45);
        shape.quadraticCurveTo(0,4.31,-5,2.45);
      }else{
        shape.lineTo(5,4);
        shape.lineTo(-5,4);
      }
      add(new T.ExtrudeGeometry(shape,{depth,curveSegments:10,bevelEnabled:false}),c,x,0,-4);
    }
  }
  for(const mid of [-29,21]){
    box(mid,9.4,-2,30,10.8,4,stone);
    for(let i=0;i<9;i++)box(mid,4+i*1.2,.013,30,.034,.03,trim);
    for(let i=0;i<=3;i++){
      const x=mid-15+10*i;
      box(x,2.23,-.55,1.54,.34,1.36,copper);
      box(x,2.42,-.55,1.64,.09,1.46,lip);
      box(x,.19,-.55,1.68,.085,1.5,trim);
      box(x,-.36,-.55,1.58,1.14,1.4,copper);
      for(const dx of [-.39,.39])for(const dz of [-.34,.34])
        add(new T.CylinderGeometry(.225,.225,2,8),iron,x+dx,1.14,dz-.55);
      if(i===3)break;
      arch(x+5);
      box(x+5,9.4,.015,.035,10.8,.035,trim);
      for(const [dx,y,w,h] of [[2.5,5.35,1.48,1.67],[7.5,5.35,1.48,1.67],[5,9,2.16,3.36],[5,13.32,2.16,3.36]]){
        box(x+dx,y,.06,w+.32,h+.32,.16,lip);
        box(x+dx,y,.15,w,h,.1,iron);
        box(x+dx,y,.21,w-.24,h-.25,.04,glass);
        if(h>2){
          for(const s of [-1,1]){
            box(x+dx+s*.58,y,.25,.075,h,.08,iron);
            box(x+dx,y+s*.83,.25,w,.08,.08,iron);
          }
        }
      }
    }
  }
  // The entrance pair sits on raised stone plinths.
  for(const x of [-8,0]){
    add(new T.CylinderGeometry(1.02,1.57,3.6,8),0xa3a29d,x,1,-.2);
    nikau(x,-.2,11.47,2.8);
  }
  box(-4,11.65,-.6,20,.36,6.8,trim);
  box(-4,11.9,2.76,20,.2,.21,iron);
  for(let i=0;i<=10;i++)box(-14+i*2,12.46,2.68,.09,1.2,.09,iron);
  box(-4,13.06,2.68,20,.09,.1,iron);
  box(-4,12.48,2.9,9,1.54,.52,0x733d37);
  box(-4,12.48,3.18,8.55,1.31,.08,lip);
  // South return and the folded copper pavilion. The lower glazing is set
  // back from both fascias, leaving the branching support outside the lobby.
  box(36.02,7.4,-8.8,.14,14.8,10.4,stone);
  for(let i=0;i<12;i++)box(36.1,1.2*i,-7,.03,.035,14,trim);
  for(const z of [-3,-7.6])for(const y of [16.65,20]){
    box(36.06,y,z,.16,2.48,1.85,trim);
    box(36.16,y,z,.08,2.22,1.56,glass);
  }
  box(36.13,9.1,-8,.12,3,1.46,iron);
  for(let i=0;i<16;i++)box(36.21,7.8+i*.17,-8,.06,.04,1.4,0x202832);
  box(36.16,9.7,-3.8,.14,9.7,3.4,0x493b39);
  for(let i=0;i<38;i++)box(36.24,13.87-i*.22,-3.8,.04,.046,1.65+i*7%5*.18,lip);
  for(let i=0;i<=10;i++)box(35.8,22.94,-i*1.38,.05,.95,.05,iron);
  box(35.8,23.4,-6.9,.07,.07,13.86,iron);
  const wing=[[36,-14],[52,-22],[44,-37],[36,-34]],bronze=0x754c43;
  wellingtonFootprint(add,wing,10.9,11.2,0x382d32);
  wellingtonFootprint(add,wing,11.2,18.9,bronze);
  wellingtonFootprint(add,wing,18.9,19.06,0x493537);
  wellingtonFootprint(add,[[36,-16],[49,-22.5],[42,-35.6],[36,-33]],-2,10.9,glass);
  for(let i=0;i<3;i++){
    const [x,z]=wing[i],[u,v]=wing[i+1],w=Math.hypot(u-x,v-z),a=Math.atan2(z-v,u-x);
    function strip(t,y,d,l,h,b,c,angle=0){
      add(new T.BoxGeometry(l,h,b).rotateZ(angle).rotateY(a),c,
        x+t*Math.cos(a)+d*Math.sin(a),y,z-t*Math.sin(a)+d*Math.cos(a));
    }
    const n=Math.ceil(w/1.55);
    for(let j=0;j<n;j++){
      strip((j+.5)*w/n,5.38,-1.74,w/n,11,.12,(j+i)%4?0x435961:0x59757d);
      strip(j*w/n,5.38,-1.63,.095,11,.16,iron);
    }
    for(const y of [2.8,5.5,8.2])strip(w/2,y,-1.62,w,.115,.14,iron);
    if(i===2)continue;
    if(!i)strip(w/2,15.05,.045,w-2,7.18,.12,glass);
    // Clip the sloping blades to the top and bottom of each face.
    for(let k=-5;k<w;k+=i?1.36:2.48){
      const l=Math.max(0,k),r=Math.min(w,k+5.6),h=(r-l)*1.31;
      if(r<=l)continue;
      const y=11.38+(l-k)*1.31+h/2;
      strip(i?w-(l+r)/2:(l+r)/2,y,i?.15:.41,Math.hypot(r-l,h),
        i?.13:.29,i?.36:.89,i?0x92645a:0x525960,(i?-1:1)*Math.atan(1.31));
    }
    if(!i)for(let j=0;j<3;j++)
      strip(w-1.42-j*2.48,12.62+j*1.61,.53,3.61,.18,.98,0x939fa7,-.79);
  }
  const steel=0x373563;
  add(new T.CylinderGeometry(.23,.27,7.2,10),steel,51.3,3,-22.2);
  for(const [dx,dz] of [[-3,1.5],[0,0],[-1.6,-3]]){
    const rib=new T.CylinderGeometry(.115,.15,Math.hypot(dx,4.6,dz),8);
    rib.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(dx,4.6,dz).normalize()));
    add(rib,steel,51.3+dx/2,8.7,-22.2+dz/2);
  }
}

// This park already has modelled lawns and paving, including the roof garden.
// Suppress DEM humps and duplicate trees locally, leaving the road heights intact.
function wellingtonParkBed(mesh){
  return waterfrontBed(mesh,(x,z)=>{
    if(x>=-36&&x<=40&&z>=Math.max(-94,-98+.49*x)&&z<=95)return .33;
    if(x>=5&&x<=81&&z>=120&&z<=152)return .36;
    if(x>39&&x<80&&z>95&&z<140&&Math.abs(x-45-(z-96)*30/44)<5)return .33;
    return Infinity;
  });
}

function queensCourtBed(mesh){
  return waterfrontBed(mesh,(x,z)=>Math.abs(x)<31&&z>=-99&&z<=-50 ? .65 : Infinity);
}

function waterfrontBed(mesh,height){
  const c=Math.cos(mesh.rotation.y),s=Math.sin(mesh.rotation.y),o=mesh.position;
  function level(dx,dz){
    const x=c*dx-s*dz,z=s*dx+c*dz;
    return height(x,z);
  }
  function recess(x0,z0,size,pos){
    const x=x0-o.x,z=z0-o.z;
    if(x>126||x+size< -90||z>180||z+size< -145)return;
    const result=pos.slice();
    for(let i=0;i<pos.length;i+=3){
      const h=level(x+pos[i],z+pos[i+2]);
      result[i+1]=Math.min(pos[i+1],o.y+h);
    }
    return result;
  }
  recess.clearTree=(x,z)=>Number.isFinite(level(x-o.x,z-o.z));
  return recess;
}

// Esri z19 local frame. +Z follows Te Ara Moana south, +X towards the harbour.
// Existing park before the proposed Fale works, including the lagoon crossing.
function wellingtonFrankKitts(add,box){
  const stone=0x89877f,cap=0xb6b2a5,walk=0xbeb8aa,grass=0x829657,iron=0x333d41,
    deck=0x876b55,glass=0x33525a,gold=0xd39c39;
  const floor=(points,y,c)=>wellingtonFootprint(add,points,-2.3,y,c);
  function rod(a,b,r,c=iron){
    const u=new T.Vector3(...a),v=new T.Vector3(...b),dir=v.clone().sub(u);
    const g=new T.CylinderGeometry(r,r,dir.length(),7);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize()));
    add(g,c,...u.lerp(v,.5).toArray());
  }
  function tree(x,y,z,k){
    rod([x,y-.6,z],[x,y+3.6,z],.2,0x594a38);
    for(let j=0;j<3;j++){
      const a=j*2.094+k;
      add(new T.DodecahedronGeometry(2.13+(k%3)*.22),[0x486336,0x365331,0x54713c][j],
        x+Math.cos(a)*1.24,y+3.8+j*.58,z+Math.sin(a)*1.24);
    }
  }
  const lawn=[[-37,-118],[29,-84],[29,84],[-35,84]];
  floor(lawn,.52,grass);
  floor([[27,-95],[40,-90],[40,73],[48,78],[48,96],[-34,96],[-34,82],[27,82]],.63,walk);
  box(39.8,.72,-7.5,.53,.36,165,cap);
  for(let j=0;j<83;j++)add(new T.DodecahedronGeometry(1.36).scale(1.32,1,1.2),j%2?stone:0x666a65,
    41.4+Math.sin(j*21),-.57,-89+j*2);
  // Promenade lights, timber benches and sea edge.
  for(let j=0;j<11;j++){
    const z=-80+j*16;
    rod([38,.45,z],[38,5.4,z],.084);
    for(const s of [-1,1]){
      rod([38,4.4,z],[38,5,z+s*.61],.044);
      add(new T.SphereGeometry(.29,10,7),0xffedc0,38,5.15,z+s*.61);
      box(38,1,z+4+s*1.1,.53,.68,.14,iron);
    }
    add(new T.SphereGeometry(.34,10,7),0xfff2d1,38,5.68,z);
    for(let k=-1;k<=1;k++)box(38+k*.21,1.38,z+4,.18,.12,3,deck);
  }
  // Southern lawn over the waterfront retail and boat-storage level.
  floor([[-34,1],[-22,1],[-5,10],[16,8],[27,18],[27,79],[-34,79]],4.45,stone);
  box(-3.5,4.54,48,61,.2,62,walk);
  for(const [x,z,w,d] of [[-28,45,9,41],[-2,35,31,25],[5,68,19,19],[-14,69,11,17]])
    box(x,4.71,z,w,.15,d,grass);
  for(let j=0;j<8;j++){
    const z=21+j*7.6;
    box(27.13,2.32,z,.38,4.58,.48,stone);
    box(27.14,4.63,z,.75,.34,7.65,cap);
    if(j===7)continue;
    box(27.04,1.98,z+3.8,.17,2.77,6.75,j===2?iron:glass);
    for(let k=0;k<5;k++)box(27.16,1.98,z+.5+k*1.65,.13,2.78,.088,cap);
    if(j===4||j===5)box(27.25,2.05,z+3.8,.1,.82,6.52,0x3a948e);
    if(j===1)for(let k=0;k<6;k++)box(27.38,3.39,z+1+k*1.1,.62,.64,1.08,k%2?0xa45260:0xe2c6a4);
  }
  for(let j=0;j<19;j++){
    box(22,4.53-j*.21,79.25+j*.45,8,.26,.48,cap);
    box(-8,4.39-j*.204,5-j*.5,9,.32,.51,cap);
  }
  for(let j=0;j<8;j++)tree(j%2?18:-24,4.7,20+j*6.6,j);
  // Terraced amphitheatre: concentric banks around a recessed grass stage.
  const arc=(r,a)=>[8+r*Math.cos(a),-30+r*Math.sin(a)];
  for(let j=0;j<7;j++){
    const r=9+j*1.53,points=[];
    for(let i=0;i<=32;i++)points.push(arc(r,-2.61+i*.111));
    for(let i=32;i>=0;i--)points.push(arc(r+1.55,-2.61+i*.111));
    floor(points,.75+j*.32,j%2?grass:cap);
  }
  for(let i=0;i<15;i++){
    const a=-1.97+i*.168,b=a+.168;
    const [x,z]=arc(20.3,(a+b)/2);
    const bar=(y,r,w,h,d,c)=>add(new T.BoxGeometry(w,h,d).rotateY(-(a+b)/2),c,
      x+r*Math.cos((a+b)/2),y,z+r*Math.sin((a+b)/2));
    bar(1.54,0,.56,3.05,3.55,stone);
    bar(3.08,0,.88,.24,3.56,cap);
    bar(1.61,.17,.75,3.54,.43,stone);
    if(i%3)bar(1.09,.55,.68,.15,3.28,0x70675e);
    else bar(2,.31,.11,.7,.6,0x514939);
  }
  // Wahine mast and the paved Willeston axis.
  floor([[-37,-20],[-37,-13],[12,14],[29,14],[30,8],[12,7]],.72,walk);
  add(new T.CylinderGeometry(3.1,3.4,1,24),stone,24,1.07,3);
  add(new T.CylinderGeometry(.22,.67,12,12),gold,24,7.48,3);
  rod([24,13,3],[24,18,3],.094,cap);
  rod([24,12,1.5],[24,12,4.5],.11,gold);
  for(const s of [-1,1])rod([24,13,3],[24,.8,3+s*6],.028);
  // Northern play garden and lighthouse.
  box(-17,.62,-55,4,.18,91,walk);
  for(let j=0;j<14;j++)tree(j<8?-29+j%2*5:-9+(j-8)*5.6,.55,j<8?-93+j*10:-59+2*Math.sin(j),j);
  floor([[-13,-92],[23,-78],[23,-66],[-13,-66]],.77,0xd0b790);
  for(const [x,z,r,c] of [[0,-76,9,0x7097a7],[14,-72,5,0x87abb0],[-6,-84,4,0xa48761]])
    add(new T.CylinderGeometry(r,r,.13,24),c,x,.84,z);
  for(let j=0;j<4;j++)add(new T.CylinderGeometry(2.12-j*.21,2.33-j*.21,1.72,16),j%2?0xb64937:0xece7db,-6,1.75+j*1.71,-78);
  add(new T.CylinderGeometry(2.14,2.14,.31,16),iron,-6,7.81,-78);
  add(new T.CylinderGeometry(1.35,1.35,1.91,12),glass,-6,8.8,-78);
  add(new T.ConeGeometry(1.92,1.34,16),0xb74736,-6,10.39,-78);
  for(const s of [-1,1]){
    const path=new T.CatmullRomCurve3([[-4.8,6,-78],[-1,5.38,-78+s*2],[2,3,-78+s*4],[6,1.53,-78+s*4],[8,1.35,-78+s*3]].map(p=>new T.Vector3(...p)));
    add(new T.TubeGeometry(path,22,.56,10,false),0xbac6cb,0,0,0);
  }
  // South steps to the water and circular lookout.
  for(let j=0;j<5;j++){
    box(1,.45-.19*j,96+j*.53,41,.27,.57,cap);
    add(new T.CylinderGeometry(6.2+j*.44,6.2+j*.44,.28,32),cap,-10,.46-j*.19,93);
  }
  add(new T.CylinderGeometry(3.9,4,.85,32),stone,-10,1,93);
  for(let j=0;j<7;j++){
    const a=j*Math.PI*2/7;
    add(new T.ConeGeometry(.56,2.1,8),0xb7bfc1,-10+1.6*Math.sin(a),2.37,93+1.6*Math.cos(a));
  }
  // Lagoon edge, rock garden and bridge. Coordinates measured on the same orthophoto.
  floor([[5,135],[12,124],[34,118],[53,123],[62,149],[29,157],[9,151]],.61,0x9a927e);
  floor([[63,135],[79,130],[81,153],[65,153]],.66,walk);
  for(let j=0;j<19;j++)add(new T.DodecahedronGeometry(1.46),j%2?stone:cap,9+j*2.57,.47,123+4*Math.cos(j*.25));
  for(let i=0;i<6;i++)tree(17+i*4,.6,140+4*Math.sin(i),i);
  for(let j=0;j<25;j++)if(j<12||j>16)box(26+j*1.1,1.04,124,.94,1.57,.22,deck);
  rod([41,.65,127],[41,2.2,127],.16,0x784530);
  for(const s of [-1,1])rod([41,.85,127],[41+s,1.44,127],.12,0x784530);
  add(new T.TorusGeometry(.31,.08,6,14),0x784530,41,2.5,127);
  const on=(t,y,d=0)=>[45+30*t-.826*d,y,96+44*t+.563*d];
  const height=t=>.71+1.8*Math.sin(Math.PI*t);
  for(let i=0;i<24;i++){
    const a=i/24,b=(i+1)/24,h=height(a),k=height(b);
    add(new T.BoxGeometry(2.25,.26,5.35).rotateZ(Math.atan2(k-h,2.22)).rotateY(-.972),
      0x887e70,...on((a+b)/2,(h+k)/2-.13));
    for(const d of [-2.6,2.6]){
      for(const y of [-.32,.08,1.23])rod(on(a,h+y,d),on(b,k+y,d),.084);
      rod(on(a,h,d),on(a,h+1.23,d),.067);
      rod(on(a,h+(i%2?0:1.2),d),on(b,k+(i%2?1.2:0),d),.054);
    }
  }
  for(const d of [-2,2]){
    rod(on(.5,-4,d),on(.5,2.38,d),.53);
    for(const s of [-1,1]){
      const t=.5+s*.115;
      rod(on(.5,-.3,d),on(t,16.1,d),.18);
      rod(on(t,16.1,d),on(t+s*.006,16.94,d),.16,gold);
      rod(on(.5,-.24,d),on(.5+s*.17,1.94,d),.16);
      rod(on(t,16,d),on(.5+s*.34,1.6,d),.039);
      rod(on(.5+s*.096,13.6,d),on(.5-s*.018,2.51,d),.035);
    }
    rod(on(.404,13.6,d),on(.596,13.6,d),.079);
  }
}

// Queens Wharf. Roof ridges follow the wharf, with the sail court to the north of the arena.
// Wellington Regional Hospital. Survey axes, elevations and photos in reference/wellington-hospital.md.
function hospitalKit(add,box){
  const white=0xe5e8e4,glass=0x32515c,green=0x437775,grey=0x9aa4aa,brick=0xb45739;
  function block(x,z,w,d,bottom,top,n,paint=white,window=glass){
    box(x,(bottom+top)/2,z,w,top-bottom,d,paint);
    const step=(top-bottom)/n;
    for(const k of [-1,1])for(const side of [false,true]){
      const length=side?d:w;
      function face(u,y,width,height,depth,c){
        box(x+(side?k*(w/2+depth/2):u),y,z+(side?u:k*(d/2+depth/2)),
          side?depth:width,height,side?width:depth,c);
      }
      for(let i=0;i<n;i++){
        const y=bottom+(i+.54)*step;
        face(0,y,length-.65,step*.45,.095,window);
        face(0,y-step*.24,length-.3,.115,.16,grey);
        for(let j=3;j<length-1;j+=3.6)face(j-length/2,y,.13,step*.47,.15,paint);
      }
    }
    box(x,top+.12,z,w+.47,.25,d+.47,grey);
    box(x,top+.26,z,w-.8,.09,d-.8,0x7e878b);
  }
  function pad(x,y,z,w){
    box(x,y,z,w,.45,w,0x696f70);
    for(const s of [-1,1]){
      box(x+s*(w/2-.4),y+.25,z,.24,.07,w,white);
      box(x,y+.25,z+s*(w/2-.4),w,.07,.24,white);
    }
    box(x,y+.27,z,9,.13,3,white);
    box(x,y+.27,z,3,.13,9,white);
    for(const k of [-1,1])box(x+k*.72,y+.345,z,.34,.05,2.34,0xc94135);
    box(x,y+.345,z,1.5,.05,.32,0xc94135);
  }
  return {block,pad,white,glass,green,grey,brick};
}
function byrdMemorial(add,box){
  // The south gable faces Antarctica. Both long faces slope to the north tip.
  function face(points,color){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));
    g.computeVertexNormals();
    add(g,color);
  }
  const peak=[0,3.75,0],tip=[0,0,-7.3];
  face([[-1.55,0,0],[1.55,0,0],peak],0x565251);
  for(let j=0;j<11;j++)for(let i=-5+j*.5;i<=5-j*.5;i++){
    const rock=new T.DodecahedronGeometry(.175,0).scale(.91,1.21,.53);
    add(rock,[0x695d55,0x494344,0x887a71,0x514a48][(2*i+j*3+Math.floor(i))&3],i*.265,.18+j*.31,.026);
  }
  box(0,1,.16,1.1,.72,.09,0x322c26);
  for(let i=0;i<6;i++)box(0,1.22-i*.085,.21,i?.76:.53,.019,.01,0xd5bd8c);
  // Triangular tessellation follows the ridgeline without projecting past it.
  for(const side of [-1,1]){
    const n=32;
    const at=(i,j)=>[side*1.55*(1-(i+j)/n),peak[1]*j/n,tip[2]*i/n];
    for(let j=0;j<n;j++)for(let i=0;i<n-j;i++){
      const u=i/n,v=j/n;
      const glow=Math.sin(25*u-8*v+1.5*Math.sin(v*7));
      const edge=Math.min(1,(1-u-v)*7,(u+.04)*8,(v+.03)*9);
      const color=new T.Color(0x263875).lerp(new T.Color(glow>.4?0xffefb6:0xb7d9df),
        edge*(.67+.25*glow+.08*Math.cos(i*41+j*73)));
      face([at(i,j),at(i+1,j),at(i,j+1)],color);
      if(i+j<n-1)face([at(i+1,j),at(i+1,j+1),at(i,j+1)],color);
    }
  }
}

// Esri imagery, 8 px/m crop starting at Wellington (1475,1080).
function byrdParking(){
  const xy=(x,z)=>[(x-134)/8,(z-413)/8];
  const row=(u,v)=>[(246-134)/8-.426*u+.905*v,(148-413)/8+.905*u+.426*v];
  const pitch=2.48;
  function paint(strip){
    const sections=[[64,221,223],[100,202,305],[128,179,347],[311,105,268],[365,78,258],
      [410,70,220],[450,74,186],[477,94,161],[488,121,140]];
    for(let i=1;i<sections.length;i++){
      const [a,l,r]=sections[i-1],[b,L,R]=sections[i];
      // Run the plaza boundary parallel to the last bay.
      const seam=x=>311+.42*(x-170);
      const left=a===311?seam(l):a,right=a===311?seam(r):a;
      const endL=b===311?seam(L):b,endR=b===311?seam(R):b;
      strip(0,1,0,1,a>=311?0x89857e:0x54575b,0,(u,v)=>
        xy(u?r+(R-r)*v:l+(L-l)*v,u?right+(endR-right)*v:left+(endL-left)*v));
    }
    for(let i=0;i<=9;i++)strip(i*pitch-.055,i*pitch+.055,0,5.05,i<=2?0xedbb52:0xeee9df,.016,row);
    for(let i=0;i<2;i++)for(const v of [1.2,3.7]){
      strip(i*pitch+.82,i*pitch+1.58,v-.065,v+.065,0xedbb52,.016,row);
      strip(i*pitch+1.14,i*pitch+1.26,v-.37,v+.37,0xedbb52,.016,row);
    }
    for(const [a,b,c,d] of [[85,343,247,342],[76,425,237,381],[136,478,133,340],[140,404,177,326]]){
      strip(0,1,-.08,.08,0xb6aea0,.016,(u,v)=>xy(a+(c-a)*u+v*(d-b)*.05,b+(d-b)*u-v*(c-a)*.05));
    }
  }
  function furnish(store){
    const parts=[],grade=store.yardGrade;
    const box=(x,z,y,w,h,d,color,a=0)=>parts.push([new T.BoxGeometry(w,h,d).rotateY(a),color,xform(x,grade(x,z)+y,z)]);
    const stone=0xc4bdb0,metal=0x929da1;
    function rail(a,b){
      const [x,z]=xy(...a),[X,Z]=xy(...b),len=Math.hypot(X-x,Z-z),n=Math.ceil(len/.32);
      for(let i=0;i<n;i++){
        const u=x+(X-x)*i/n,v=z+(Z-z)*i/n;
        box(u,v,.51,.046,1.12,.046,metal);
        for(const h of [.16,1.04])box(u,v,h,len/n+.04,.06,.06,metal,Math.atan2(z-Z,X-x));
      }
    }
    const edge=[[174,146],[100,305],[78,388],[76,433],[88,459],[111,477],[140,479],[163,469],[190,445],[230,391],[259,356]];
    edge.slice(1).forEach((p,i)=>rail(edge[i],p));
    for(let i=0;i<9;i++){
      box(...row(i*pitch+pitch/2,-.14),.04,.3,.17,pitch+.02,stone,-.44);
    }
    for(let i=0;i<7;i++){
      const p=i<3?row(16+i*2.15,-.65):row(22.95,(i-3)*2.15);
      box(...p,.29,.29,.65,.29,stone);
      box(...p,.47,.3,.055,.3,metal);
    }
    for(const [x,z,a] of [[148,279,1.18],[184,360,1.12],[222,345,-.43],[155,232,1.12]]){
      box(...xy(x,z),.17,3.1,.48,.48,stone,a);
      box(...xy(x,z),.45,3.2,.09,.55,metal,a);
    }
    for(const [x,z] of [[180,360],[152,274]]){
      box(...xy(x,z),1,.24,2.14,1.15,stone);
      box(...xy(x,z),1.31,.255,1.27,.98,0x508999);
    }
    const furniture=new T.Mesh(mergeGeo(parts),store.material);
    store.add(furniture);
    matairangiWalk(store);
    for(const [g] of parts)g.dispose();
  }
  return {name:'Alexandra Memorial Road parking',paint,furnish,clear:(x,z)=>x>-8&&x<30&&z>-42&&z<10,
    carOrigin:row(12,2.5),cars:()=>[3,5,6].map((i,k)=>[['fit14','nhw20','fit08'][k],.27*k,...row((i+.5)*pitch,2.55),64.8])};
}

// Esri World Imagery resampled at 8 px/m from Wellington (1490,1010).
// Keep the summit and the parking apron in one terrain frame.
function matairangiWalk(store){
  const parts=[],grade=store.yardGrade,steel=0xb6b8b4,stone=0xa69a87;
  function point(u,v,h=0){
    const x=u/8-1.75,z=v/8-121.625;
    return new T.Vector3(x,grade(x,z)+h,z);
  }
  const offset=(p,x,y,z)=>p.clone().add(new T.Vector3(x,y,z));
  function add(p,g,color){
    parts.push([g,color,xform(p.x,p.y,p.z)]);
  }
  function box(p,w,h,d,color,yaw=0){
    add(p,new T.BoxGeometry(w,h,d).rotateY(yaw),color);
  }
  function pipe(a,b,r=.034,color=steel,end=r){
    const axis=b.clone().sub(a);
    const g=new T.CylinderGeometry(end,r,axis.length(),10);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize()));
    add(a.clone().lerp(b,.5),g,color);
  }
  function rail(a,b,dense){
    const n=Math.ceil(a.distanceTo(b)/(dense?.19:1.65));
    for(let i=0;i<=n;i++){
      const p=a.clone().lerp(b,i/n);
      pipe(offset(p,0,-.14,0),offset(p,0,1,0),dense&&i%7?.013:.031);
    }
    for(const h of dense?[.1,.85,1]:[1])pipe(offset(a,0,h,0),offset(b,0,h,0));
  }
  const route=[[74,652],[104,595],[119,563],[137,519],[150,510],[178,492],[219,470],[264,439],[307,399],[330,367],[347,333],[360,296],[361,258],[360,221],[360,197],[376,164],[387,149],[395,137],[425,96]];
  const path=route.map(([u,v],i)=>point(u,v,i===0?.03:i===17?.98:.42));
  const center=path.pop();
  center.y=path.at(-1).y;
  let lastFence;
  function flight(a,b,steps,sideRail,width=2.75){
    const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz),yaw=Math.atan2(dx,dz);
    const at=(t,s=0,h=0)=>offset(a.clone().lerp(b,t),s*dz/len,h,-s*dx/len);
    const n=steps?Math.max(2,Math.round((b.y-a.y)/.165)):1;
    if(!steps){
      const d=a.distanceTo(b),slope=-Math.atan2(b.y-a.y,len);
      add(at(.5,0,-.56),new T.BoxGeometry(width,1.12,d+.5).translate(0,-.56,0)
        .rotateX(slope).translate(0,.56,0).rotateY(yaw),stone);
    }else for(let i=1;i<=n;i++){
      const p=at((i-.5)/n);
      p.y=a.y+(b.y-a.y)*i/n;
      box(offset(p,0,-.6,0),width,1.2,len/n+.03,stone,yaw);
      box(offset(p,-dx* .48/n,.009,-dz*.48/n),width-.06,.018,.055,0x514d46,yaw);
      box(offset(p,-dx*.5/n,-.08,-dz*.5/n),.29,.056,.048,0x615e54,yaw);
    }
    if(sideRail){
      const start=at(0,width/2-.07);
      if(lastFence&&lastFence.distanceTo(start)>.01)rail(lastFence,start,true);
      lastFence=at(1,width/2-.07);
      rail(start,lastFence,true);
    }
    if(steps){
      const hand=b===path.at(-1)?-1.28:sideRail?-.6:0;
      rail(at(0,hand),at(1,hand),false);
      if(!sideRail)rail(at(0,1.28),at(1,1.28),false);
    }
  }
  for(let i=1;i<path.length;i++){
    flight(path[i-1],path[i],[2,5,7,8,9,10,11,12,13,14,17].includes(i),i<=5);
  }
  const bench=point(138,549);
  bench.y=path[2].clone().lerp(path[3],.32).y;
  box(bench,.56,.78,2.95,0xc9c0ad,-.4);
  box(offset(bench,0,.41,0),.62,.09,3.04,0x84796b,-.4);

  // Cannon spur and four-wheel carriage.
  const gun=point(234,514);
  gun.y=path[6].y-.34;
  flight(path[6],gun,false,false,1.65);
  box(offset(gun,0,-1,0),4.6,2,3.15,stone,-.42);
  const gunAt=(x,y,z)=>offset(gun,x*.91-z*.415,y,z*.91+x*.415);
  const iron=0x48382f;
  for(const i of [-1,1]){
    pipe(gunAt(i*.8,.29,-.99),gunAt(i*.8,.29,.99),.085,iron);
    for(const j of [-1,1]){
      pipe(gunAt(i*.8,.29,j*.73),gunAt(i*.8,.29,j*.92),.29,0x684638);
      pipe(gunAt(i*.8,.28,j*.6),gunAt(.28,1.23,j*.48),.105,0x81543a);
    }
    pipe(gunAt(-1,.34,i*.61),gunAt(1,.34,i*.61),.106,iron);
  }
  pipe(gunAt(1.31,1.2,0),gunAt(-1.53,1.49,0),.32,iron,.22);
  for(const x of [-1.52,-1.36,.62,1.16])pipe(gunAt(x,1.33-.1*x,0),gunAt(x-.08,1.338-.1*x,0),x<0?.25:.34,iron);
  pipe(gunAt(-1.6,1.49,0),gunAt(-1.61,1.49,0),.145,0x181615);

  // Red carved post on the west shoulder. Simplified silhouette.
  const post=point(325,309,.05);
  box(post,1.1,.24,1.1,stone);
  box(offset(post,0,1.35,0),.29,2.75,.3,0x873522);
  for(let j=0;j<5;j++){
    add(offset(post,0,.78+j*.49,0),new T.DodecahedronGeometry(.26).scale(.86,1.36,.82),0x963521);
    for(const s of [-1,1])pipe(offset(post,s*.23,.65+j*.49,0),offset(post,s*.12,.92+j*.49,0),.056,0x68251c);
  }
  add(offset(post,.05,3.31,0),new T.IcosahedronGeometry(.24,1).scale(.7,1.45,.75),0x812817);

  // Raised disc with an opening facing the final flight.
  const rim=(a,r=5.9,h=0)=>offset(center,r*Math.sin(a),h,r*Math.cos(a));
  const entry=Math.atan2(path.at(-1).x-center.x,path.at(-1).z-center.z);
  add(offset(center,0,-.29,0),new T.CylinderGeometry(6.1,6.1,.58,64),stone);
  add(offset(center,0,-.86,0),new T.CylinderGeometry(5.4,5.4,1.25,48),0x736b60);
  for(let i=0;i<24;i++){
    const a=entry+.236+i*(Math.PI*2-.472)/24,b=entry+.236+(i+1)*(Math.PI*2-.472)/24;
    rail(rim(a),rim(b),true);
    if([2,3,8,9,14,15,20,21].includes(i)){
      const t=(a+b)/2;
      add(rim(t,5.98,1.19),new T.BoxGeometry(1.34,.49,.078).rotateX(.43).rotateY(t),0xe2ded2);
      for(let k=0;k<3;k++)box(rim(t+.064*k-.07,5.9,1.2),.3,.135,.04,[0x769698,0xa5a383,0x807c70][k],t);
    }
  }
  for(const a of [0,.84,1.55,2.37])box(rim(a,.01,.009),.15,.016,11.75,0xc9bfae,a);
  add(offset(center,-.34,.39,2.74),new T.DodecahedronGeometry(1,0).scale(1.22,.84,.94).rotateZ(.2),0xad8867);

  // Clumps of flax on both sides, leaving the summit approach open.
  for(let i=1;i<15;i++)for(const side of [-1,1])for(let j=0;j<5;j++){
    const p=path[i].clone().lerp(path[i+1],j/5);
    p.x+=side*(2.6+.6*Math.cos(i*32+j));
    p.z+=side*(i<10?1.7:.42);
    if(p.distanceTo(gun)<3||p.distanceTo(bench)<1.7)continue;
    p.y=grade(p.x,p.z)-.08;
    for(let k=0;k<13;k++){
      const t=k*2.4+i+j,r=.47+.37*Math.sin(t*7);
      const leaf=new T.ConeGeometry(.112,1.23,3).translate(0,.615,0).rotateX(r).rotateY(t);
      add(p,leaf,[0x6f7433,0x8b893f,0x495828,0xb29c58][(k+j)%4]);
    }
  }
  const scene=new T.Mesh(mergeGeo(parts),store.material);
  scene.name='Matairangi Lookout';
  scene.castShadow=scene.receiveShadow=true;
  store.add(scene);
  for(const [g] of parts)g.dispose();
}

// East campus in the Wellington frame. Separate axes for the two towers.
// Esri crop (360,2430), 3 px/m. Roof datums from BQ31_10000_0304.
function hospitalCourts(strip){
  const asphalt=0x656767,line=0xe4debc;
  // Rear loading court and the lower branch of Hospital Road.
  strip(-79,-54,-92,-31,asphalt);
  strip(-54,-43,-72,-31,asphalt);
  for(let i=0;i<=11;i++)strip(-64,-59,-81+i*2.65,-80.9+i*2.65,line,.016);
  strip(-64,-63.9,-81,-51.75,line,.016);
  const lane=(x,z)=>[x+(z-5)*.34,z];
  strip(-16,-6,5,42,asphalt,0,lane);
  strip(-15,-14.85,6,41,line,.016,lane);
  strip(-6.5,-6.35,6,41,line,.016,lane);
}

function hospitalTerraces(add,box){
  // Local metres from (500,2530), datum 20. Keep the two road grades
  // independent until the switchback at the south end.
  const stone=0x85847e,cap=0xbcbab0,steel=0x525d63;
  const upper=[[-4,-21,6.4],[1,-11,5.4],[2,-8,5.1],[7,4,4],[8,13,3.1],[8,22,2.1],[9,31,.9],[9,40,-.4]];
  for(let i=1;i<upper.length;i++){
    const [x,z,h]=upper[i-1],[xx,zz,hh]=upper[i];
    const n=Math.ceil((zz-z)/1.4),dx=(xx-x)/n,dz=(zz-z)/n;
    for(let j=0;j<n;j++){
      const t=(j+.5)/n,y=h+(hh-h)*t,a=x+(xx-x)*t,b=z+(zz-z)*t;
      for(const s of [-1,1]){
        const edge=a+s*3.4,top=y+(s>0?Math.min(4.2,(40-b)*.18):.18);
        const panel=(level,w,height,c)=>add(new T.BoxGeometry(w,height,Math.hypot(dx,dz)+.09)
          .rotateY(Math.atan2(dx,dz)),c,edge,level,b);
        panel((top-5)/2,.38,top+5,stone);
        panel(top,.55,.18,cap);
        box(edge,top+.42,b,.09,.84,.09,steel);
        panel(top+.84,.1,.1,steel);
        if(b<33&&Math.abs(b+3)>4){
          const r=.74+.18*Math.cos(b*5);
          add(new T.IcosahedronGeometry(r,1),j%2?0x496637:0x61763f,edge+s*.81,top-.23,b);
        }
      }
    }
  }
  // Uphill landing and stair enclosure beneath the glazed link.
  box(19,3,0,7,12,7,stone);
  box(19,9,0,8,.45,8,cap);
  for(const k of [-1,1])box(19,11,k*3.4,7,4,.24,steel);
  box(19,13.15,0,7.5,.32,7.5,cap);
  // Low service roofs visible around the upper car park and rear court.
  function wing(x,z,w,d,base,roof,yaw,paint){
    function layer(y,width,height,depth,c){
      add(new T.BoxGeometry(width,height,depth).rotateY(yaw),c,x,y,z);
    }
    layer((base+roof)/2,w,roof-base,d,0x999c96);
    layer(roof-.75,w+.07,.72,d+.07,steel);
    layer(roof,w+.48,.31,d+.48,paint);
    layer(roof+.28,w*.36,.36,d*.49,cap);
  }
  wing(22,-23,8,11,6,14,-.21,0xa05e48);
  wing(15,-15,17,6,5,13.6,-.24,0xd6d7d1);
  wing(-60,-29,8,8,-3,7.4,-.21,cap);
  wing(-24,-28,11,8,-3,7,-.21,cap);
  wing(-71,-103,14,8,-2,6,.21,cap);
  wing(-81,-200,17,8,10,21,1.11,cap);
  wing(-67,-191,12,6,10,19,-.42,cap);
  wing(-43,-199,15,23,10,19.5,1.15,0xc1c2bc);
  // Stepped white roof on the Mein Street side.
  wing(-27,106,27,14,-1,13.5,1.1,0xe3e2dc);
  wing(-22,109,17,10,-1,12.7,-.47,0xdadbd6);
}

function hospitalWardSupport(add,box){
  const concrete=0x756f64,glass=0x395564,trim=0xc3bfb4;
  box(0,20,0,56,47,23,concrete);
  for(const side of [-1,1]){
    for(let i=0;i<11;i++){
      const y=1.85+i*3.91;
      box(-2,y,side*11.58,47,2.1,.18,glass);
      box(-2,y-1.28,side*11.68,48,.46,.46,trim);
      for(let x=-24;x<22;x+=3.2)box(x,y,side*11.76,.2,2.38,.32,concrete);
      box(side*28.12,y,0,.32,2,13,glass);
      box(side*28.21,y-1.32,0,.44,.54,18,trim);
    }
    for(const x of [-26,23])box(x,21,side*11.7,4.4,44,1.1,0x615d58);
  }
  box(7,21,-14,22,45,5,concrete);
  for(let j=0;j<11;j++){
    box(7,1+j*3.91,-16.56,22,.16,.17,0x928a80);
    for(const x of [1,13])box(x,2.6+j*3.91,-16.62,1.1,2.1,.21,glass);
  }
  box(-2,43.9,0,57,.66,24,trim);
  box(-4,45.52,0,40,2.9,18,0x393e43);
  box(18,45,0,6,2,9,0x9b9b92);
  for(let j=-1;j<=1;j++)add(new T.CylinderGeometry(1.15,1.15,.62,10),glass,18,46.25,j*2.6);
  // Elevated east access to the upper car park.
  box(43.6,10.95,-1,32,4.15,5.1,glass);
  for(const y of [8.8,13.1])box(43.6,y,-1,32,.4,5.85,trim);
  for(let i=29;i<60;i+=2.7)for(const s of [-1,1])box(i,11,-1+s*2.62,.13,4.2,.15,trim);
}
function hospitalMedicalSchool(add,box){
  const shell=0x41464b,trim=0xd5d6cf,glass=0x345264;
  const {block}=hospitalKit(add,box);
  box(0,13,0,26,38,26,shell);
  for(let i=0;i<8;i++){
    const y=1.2+3.93*i;
    for(const s of [-1,1]){
      box(0,y,s*13.13,24,2.76,.27,glass);
      box(s*13.13,y,0,.27,2.76,24,glass);
      for(const h of [-1.57,-.93]){
        box(0,y+h,s*13.8,27,.34,1.9,trim);
        box(s*13.8,y+h,0,1.9,.34,27,trim);
      }
      for(let k=-11;k<=11;k+=2.75){
        box(k,y,s*14.35,.105,3.9,.16,trim);
        box(s*14.35,y,k,.16,3.9,.105,trim);
      }
    }
  }
  box(0,32.3,0,28,.67,28,trim);
  box(0,33.5,0,22,2.15,22,0x50575b);
  box(11,15,11,6,39,6,shell);
  box(11,30,14.09,3.1,3.9,.19,trim);
  box(11,30,14.21,1.42,1.84,.14,0x94663e);
  box(-13.6,15,7,4.5,35,6,glass);
  for(let j=0;j<9;j++)box(-13.6,j*3.9,7,4.6,.14,6.12,trim);
  for(let j=-2;j<=2;j++)box(-15.94,15,7+j,.14,35,.13,trim);
  // Wraparound balcony guards on the two faces visible from Mein Street.
  for(let i=0;i<8;i++){
    const y=1.2+i*3.93;
    box(-1,y,14.57,21,.083,.08,trim);
    box(-14.55,y,-5,.08,.083,15,trim);
    for(let j=-11;j<10;j++){
      box(j,y-.44,14.57,.045,.93,.05,trim);
      if(j<3)box(-14.55,y-.44,j,.045,.93,.05,trim);
    }
  }
  // North wing steps down into the gap between the two towers.
  block(9,-32,13,37,-4,29,8,shell,glass);
  // Continuous low service return along the lower drive.
  box(17,-3,-33,3.8,8,31,0x92989a);
  box(17,1,-33,4.2,.31,31.4,trim);
  for(let i=0;i<6;i++){
    const z=-46+i*5;
    box(18.93,-1.1,z,.13,3.9,.24,shell);
    box(18.95,-.12,z+2,.15,.85,2.65,glass);
    for(let j=0;j<3;j++)box(19.04,-.43+j*.29,z+2,.12,.06,2.7,trim);
  }
  block(-6,-32,18,36,-4,9,2,0x676c6e);
  block(19,0,9,17,-4,8,2,trim);
  for(let i=0;i<7;i++)box(-6,9.54,-46+i*4.6,16,.46,.38,trim);
  // Low angled return facing the turning circle.
  add(new T.BoxGeometry(23,12,19).rotateY(-.61),0x747b7e,-22,3,9);
  add(new T.BoxGeometry(24,.5,20).rotateY(-.61),trim,-22,9.15,9);
}

function wellingtonHospital(add,box){
  const {block,pad,white,glass,green,grey,brick}=hospitalKit(add,box);
  const {beam}=queensKit(add,box);
  // Riddiford frontage, north to south. Palm centres follow the aerial crowns.
  for(const [x,z] of [[-69,-79],[-67,-70],[-67,-62],[-68,-52],[-69,-44]]){
    add(new T.CylinderGeometry(.42,.58,8,10),0x735540,x,3,z);
    for(let i=0;i<28;i++){
      const a=i*2.4,r=3.8+.58*Math.sin(i),h=1.7*Math.cos(i*4);
      const leaf=new T.BufferGeometry(),vertices=[];
      for(let k=0;k<=7;k++){
        const t=k/7;
        for(const d of [-1,1])vertices.push(d*.41*Math.sin(t*Math.PI),t*(3.9+h)-5*t*t,r*t);
      }
      leaf.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      leaf.setIndex(Array.from({length:7},(_,k)=>[2*k,2*k+1,2*k+2,2*k+2,2*k+1,2*k+3]).flat());
      leaf.computeVertexNormals();
      add(leaf.rotateY(a),[0x405229,0x687538,0x897640,0x52642c][i%4],x,7,z);
    }
  }
  for(let i=0;i<56;i++){
    const z=-76+2.3*i;
    if(z>-35&&z< -21)continue;
    const x=z< -35?-65:-70;
    add(new T.IcosahedronGeometry(1,0).scale(1.8,1.1,2),[0x647539,0x405f2e,0x8e9441][i%3],x,.16,z);
    if(z> -14&&i%4===0){
      box(x,1.6,z,.38,5,.38,0x64503d);
      add(new T.IcosahedronGeometry(3.45,1),0x79933c,x,4.1,z);
    }
  }
  // Two terracotta podium returns flank the glazed entrance.
  block(5,-45,84,54,0,11,2,brick);
  block(-6,28,106,92,0,11,2,0xcc6847);
  // Staggered slit windows in the clay rainscreen and projecting plant enclosure.
  box(-59.22,9,28,.35,10,92,0xd17250);
  for(let j=0;j<26;j++)box(-59.42,4.1+j*.38,28,.07,.033,92,0x944e36);
  for(let j=0;j<3;j++)for(let i=0;i<11;i++){
    const z=-16+i*8.25+(j===1?3.6:0);
    box(-59.49,5.5+j*3,z,.16,j===1?1.48:.84,i%3===0?4:2.65,glass);
  }
  box(-56,14.8,22,9,6.4,45,0x86949c);
  for(let i=0;i<13;i++)box(-60.53,11.8+i*.49,22,.08,.052,45,0x556069);
  box(-60.6,14.8,22,.19,6.3,5,green);
  for(let i=-2;i<=2;i++)box(-60.72,14.9,22+i,.1,4.3,.68,glass);
  block(4,24,80,23,11,28,4,white,green);
  block(1,-32,66,16,11,28,4,white,green);
  block(5,-5,76,13,11,27,4,white,green);
  block(2,-42,25,38,11,29,4,white,green);
  block(4,7,21,92,11,31,5);
  box(4,32,5,17,2,86,grey);
  box(5,34,18,8,3,17,white);
  for(let i=0;i<5;i++)box(6,36.22+i*.84,18,.23,.84,.23,glass);
  pad(1,33,-41,27);
  block(-40,44,36,55,11,15,1);
  block(-5,55,55,36,11,15,1);
  for(const z of [-31,-7,23]){
    const x=z===23?-36:-33;
    box(x,21,z,7.2,20,11,white);
    // Half-glazed ends and horizontal aluminium panels seen from Riddiford.
    const split=z===-31?1:-1;
    box(x-3.66,21,z-2.6*split,.18,19.9,5.8,green);
    for(let i=0;i<6;i++){
      const y=12.5+i*3.28;
      box(x-3.8,y,z-2.6*split,.14,2.32,4.9,glass);
      box(x-3.91,y,z-2.6*split,.09,.07,5.8,grey);
    }
    for(let k=0;k<4;k++)box(x-3.92,21,z-(.4+1.47*k)*split,.1,19.9,.08,grey);
    for(let i=0;i<20;i++)box(x-3.66,11.5+i,z+2.9*split,.19,.42,5.2,0xb8c2c8);
    box(x-3.78,31,z,.42,.27,11.35,grey);
  }
  // Street edge, recessed doors, shelter and the steps up from Riddiford.
  function entry(x,z,y){
    box(x,y+2,z,.48,4.1,12,0xcee0d7);
    for(let i=-5;i<=5;i+=2){
      box(x-.26,y+1.86,z+i,.14,3.58,1.87,Math.abs(i)<2?0x427072:0x5a797e);
      box(x-.37,y+1.43,z+i,.08,.14,1.87,white);
    }
    box(x-.4,y+3.84,z,.17,.28,12,grey);
    for(const d of [-5.6,-3.6,3.6,5.6]){
      box(x-2,y+.51,z+d,.16,1.05,.16,grey);
      box(x-2,y+.88,z+d,.17,.14,.17,white);
    }
  }
  entry(-37.29,-28,1.42);
  box(-37.7,8.4,-28,1,6,18,green);
  for(let i=-37;i<=-19;i+=2)box(-38.28,8.4,i,.2,6,.12,grey);
  for(let i=0;i<23;i++){
    const y=6.34+.37*Math.tanh((i-13)/2);
    box(-44.8,y,-39+i,14.5,.55,1.04,white);
    box(-52,y,-39+i,.21,1.13,1.04,glass);
  }
  for(const z of [-38,-18])for(const x of [-42,-51])box(x,3.51,z,.34,5.65,.34,grey);
  for(let i=0;i<12;i++)box(-76+i*.52,.171*i-.62,-29,.54,.52,10,0xb3aca0);
  for(const z of [-34,-29,-24]){
    beam([-76,.65,z],[-70.28,2.53,z],.06,grey);
    for(const x of [-76,-70.28])box(x,x===-76?.14:2.02,z,.1,1.07,.1,grey);
  }
  box(-64.5,.25,-29,11.1,2.55,10,0xb5aea2);
  box(-6,1.14,-72.27,8.2,5.1,.45,0x252c35);
  box(-6,4.18,-72.74,9.1,1.1,1.6,glass);
  for(const x of [-10.2,-1.8])box(x,1.27,-72.7,.38,5.2,1.23,white);
  // Southern return to the emergency drop-off and Clinical Services Block.
  block(3,95,62,42,-1,9,2,white,green);
  block(9,131,48,30,-2,7,1,white,glass);
  // Faceted glass lobby, folded roofs and the separate entrance trellis.
  for(const z of [110,126]){
    box(-16,3,z,2.1,7,16,glass);
    for(let k=-8;k<=8;k+=2)box(-17.12,3,z+k,.15,7,.1,grey);
    for(let k=0;k<5;k++)box(-17.13,.3+k*1.4,z,.16,.08,16,grey);
    for(const side of [-1,1]){
      add(new T.BoxGeometry(13,.34,8.4).rotateX(side*.24),grey,-14,7.36,z+side*4);
      beam([-17.3,6.42,z+side*8],[-17.3,8.42,z],.14,white);
    }
  }
  entry(-17.44,130,.18);
  for(let i=0;i<=8;i++)beam([-17.5,5,124+i*1.5],[-21.7,6,124+i*1.5],.1,white);
  for(let i=0;i<=4;i++)beam([-17.5-i,5+i*.24,124],[-17.5-i,5+i*.24,136],.08,grey);
  box(-21.1,4.2,130,.3,1.45,11.2,0xc9322b);
  for(let j=0;j<3;j++)box(-16.1,6.6+j*.46,126,2,.46,13-3.8*j,glass);
  for(let j=0;j<8;j++)box(-17.21,3.29,119+j*2,.15,7.3,.08,grey);
  for(const z of [107,132])box(-20.6,2.6,z,.21,5.4,.21,white);
  box(-33,5.73,94,10.3,.46,19,grey);
  for(const z of [86,102])box(-36,2.77,z,.47,6,.47,white);
  box(-69,2.6,103,.23,1.37,6.44,0xae2429);
  for(const z of [101,105])box(-69,.55,z,.17,3,.17,grey);
  const concrete=0x686560;
  box(58,22,91,42,48,42,concrete);
  for(let i=0;i<11;i++){
    const y=1.6+i*4.12;
    box(36.9,y,91,.36,2.64,31,0x815c49);
    box(36.62,y+.28,91-(i===5||i===6?6:0),.23,1.96,i===5||i===6?18:30,glass);
    box(36.43,y-1.43,91,.6,1.13,34,0xdeddd4);
    box(58,y,112.12,32,2.4,.3,glass);
    box(58,y-1.55,112.25,35,1,.55,white);
  }
  box(58,23,114,18,50,9,concrete);
  box(58,48,114,7,5,6,concrete);
  // Recessed stair windows between ribbed precast returns.
  for(const side of [-1,1]){
    const x=58+side*17;
    box(x,21,112,8,46,1.4,concrete);
    for(let j=-3;j<=3;j++)box(x+j,21,112.74,.055,46,.09,0x87847b);
    for(let j=0;j<11;j++)box(x,1+j*4,112.75,8,.085,.1,0x87847b);
    for(let j=0;j<9;j++)box(58+side*(.5+j),23,118.54,.052,49,.09,0x87847b);
  }
  for(let i=0;i<11;i++){
    for(const x of [54,62])box(x,3+i*4,118.6,.94,2.3,.23,glass);
    box(58,1+i*4,118.6,18,.12,.24,grey);
  }
  box(58,47,91,35,2,36,grey);
  pad(58,49,91,28);
  // East elevation of Clinical Services, facing the medical school.
  for(let i=0;i<11;i++){
    const y=1.6+i*4.12;
    box(79.13,y,91,.29,2.14,31,glass);
    box(79.23,y-1.43,91,.48,.86,36,0xc6c1b7);
    for(let z=77;z<107;z+=3.5)box(79.37,y,z,.26,2.34,.21,concrete);
  }
  for(const z of [73,109])box(79,22,z,2.8,47,5.6,concrete);
  // Former children's wing follows the opposite diagonal to the main grid.
  function oldWing(u,v,w,d,roof){
    const x=.96815*(u-338)-.25038*(v-2478),z=.25038*(u-338)+.96815*(v-2478);
    const panel=(y,h,width,depth,c)=>add(new T.BoxGeometry(width,h,depth).rotateY(-.46),c,x,y,z);
    panel(5,14,w,d,0xb6ab94);
    for(const y of [5,9])panel(y,1.68,w+.13,d+.13,glass);
    panel(12.3,.66,w+.57,d+.57,roof);
    panel(12.9,.65,w-1.1,d-1.1,roof);
    const c=Math.cos(.46),s=Math.sin(.46);
    function detail(dx,y,dz,width,h,depth,color){
      add(new T.BoxGeometry(width,h,depth).rotateY(-.46),color,x+c*dx-s*dz,y,z+s*dx+c*dz);
    }
    for(let i=-d/2+1;i<d/2;i+=3.4){
      for(const sign of [-1,1])detail(sign*w/2,7,i,.19,7,.22,0xe1d8c6);
    }
    for(let i=-w/2+1;i<w/2;i+=2.3)detail(i,13.25,0,.14,.13,d-.9,0xb7ada0);
    if(d>40){
      detail(-2,13.45,0,.57,.6,d-1,0x706861);
      for(const dz of [-23,-14,4,15])detail(1,13.63,dz,3.4,.89,2.3,grey);
    }
  }
  oldWing(412,2471,15,66,0xa19689);
  oldWing(405,2489,26,12,0x92887e);
  oldWing(421,2470,7,14,0xb5aba1);
  oldWing(410,2511,13,19,0x994b3d);
  box(49,5,16,9,9,25,white);
  for(let i=0;i<6;i++)box(64,13.75,-12+i*12,14,1.1,6,grey);
  // Enclosed link to Grace Neill, with clearance over the campus lane.
  const angle=Math.atan2(16,38);
  for(const [y,h,w,c] of [[8,.46,5,grey],[10,3.6,4.7,glass],[12,.48,5,white]])
    add(new T.BoxGeometry(48,h,w).rotateY(angle),c,65,y,-36);
  for(let i=-18;i<=18;i+=3)add(new T.BoxGeometry(.17,4,4.86).rotateY(angle),white,
    65+i*Math.cos(angle),10,-36-i*Math.sin(angle));
}
// Orthophoto control points in quarter metres. Each row starts and ends on
// the centre line of the bays, not on the aisle. See wellington-hospital.md.
function wellingtonAmbulance(add,box){
  const white=0xe4e4df,glass=0x436272;
  box(0,5.75,0,21,4.9,20,0xb4bac1);
  box(0,8.3,0,21.5,.32,20.6,white);
  for(const x of [-9.4,-3,3,9.4])for(const z of [-8,0,8])box(x,1,z,.59,4.7,.59,white);
  for(let i=0;i<8;i++){
    box(-10.55,5.78,-8.75+i*2.5,.2,4.4,2.49,i%2?white:0xa2a59c);
    box(-10.69,5.8,-8.75+i*2.5,.14,1.6,i%3?1.35:2.41,glass);
  }
  for(let k=0;k<3;k++){
    box(-1+k*2,.08,8,.18,.18,3,0xe1bc48);
  }
  box(0,4.6,10.12,3,.49,.2,0x329264);
  box(0,4.6,10.13,.55,1.4,.2,0x329264);
}
function hospitalParking(zone){
  const mein=zone==='mein';
  const ed=zone==='ed',north=zone==='north';
  const [name,x,z,angle,left,top,rows]=mein?
    ['Mein Street parking',398,2623,14.5,290,2610,[
      [126,105,167,280,17],[146,100,188,275,17],[193,104,232,267,16],[213,99,252,262,16],
      [254,86,296,250,16],[275,81,317,245,16],[351,151,381,272,12],[372,146,401,267,12],
      [419,148,447,259,11],[439,143,467,254,11],[481,136,509,247,11],[501,131,529,242,11],
      [333,55,349,122,6],[539,80,567,210,13],[91,167,115,268,10]
    ]]:ed?
    ['Wellington Hospital forecourt',338,2478,14.5,285,2547.5,[
      [85,82,110,162,8]
    ]]:north?
    ['Te Wao Nui parking',298,2347,1,275,2195,[
      [181,66,282,86,10],[177,110,294,133,11],
      [97,333,271,367,17],[70,379,70,497,11],
      [115,395,115,478,8],[136,395,136,478,8],
      [181,400,181,479,7],[202,400,202,479,7],
      [247,408,247,469,6],[106,515,250,515,13],
      [304,450,304,594,14],[357,424,357,571,14],
      [133,282,186,289,5],[220,299,337,314,11]
    ]]:
    ['Grace Neill parking',429,2400,-13,447.5,2365,[
      [76,55,76,151,9],[140,65,268,157,15],
      [127,105,261,205,16],[114,122,248,222,16],
      [126,203,204,262,9],[113,220,191,279,9],
      [102,269,143,300,5],[89,286,130,317,5],
      [179,367,204,503,13],[159,372,178,475,10],
      [238,348,275,512,16],[218,353,255,517,16],
      [292,329,324,497,16],[272,334,304,502,16],
      [339,313,369,475,15]
    ]];
  const c=Math.cos(angle*Math.PI/180),s=Math.sin(angle*Math.PI/180);
  const local=(u,v)=>[c*(left+u/4-x)-s*(top+v/4-z),s*(left+u/4-x)+c*(top+v/4-z)];
  const cars=[],types=['fit14','nhw20','fit08','cl7','hybrid12','gti7'];
  const bays=rows.map(([a,b,d,e,n],j)=>{
    const [X,Z]=local(a,b),[U,V]=local(d,e),len=Math.hypot(U-X,V-Z);
    const dx=(U-X)/len,dz=(V-Z)/len,pitch=len/n;
    const at=(u,v)=>[X+dx*u-dz*v,Z+dz*u+dx*v];
    for(let i=0;i<n;i++){
      const k=(j*31+i*17+i*j)%97;
      if(k>=(mein?68:55))continue;
      const [u,v]=at((i+.5)*pitch,0);
      cars.push([types[k%types.length],k/97,u,v,-Math.atan2(dz,dx)*180/Math.PI+(k%2?180:0)]);
    }
    return {n,at,pitch};
  });
  // Cross sections leave the planted median and service buildings outside
  // the grading mask. Disjoint runs also keep the drive to Hospital Rd open.
  const patches=mein?[
    [[-20,25,245],[0,35,259],[60,53,277],[79,58,321],[145,71,339],[277,106,367],[305,114,241]],
    [[48,322,484],[79,321,506],[145,339,521],[251,362,548],[277,367,384]],
    [[72,529,551],[210,552,589],[226,556,589]]
  ]:ed?[]:north?[
    [[30,158,184],[53,156,286],[130,145,331],[144,212,340],[151,284,342],[155,306,342]],
    [[155,306,342],[276,298,354],[324,280,360]],
    [[266,129,298.6],[276,102,298],[324,85,280]],
    [[324,83,360],[366,58,377],[397,57,377],[530,56,377]],
    [[530,261,377],[611,261,377]]
  ]:[
    [[12,48,130],[25,42,159],[162,12,333],[214,14,290.3],[263,16,257],[319,34,151],[348,70,99]],
    [[214,290.3,333],[263,257,358],[282,240,366],[346,130,381],[385,120,386],[524,156,376],[546,205,332],[574,233,280]]
  ];
  // Clear trees against the same trapezoids, including the junctions.
  function clear(u,v){
    if(mein&&u>=-16&&u<=16&&v>=-14&&v<=16)return true;
    if(ed)return u> -78&&u< -15&&v>=-78&&v<146;
    const a=4*(x+c*u+s*v-left),b=4*(z-s*u+c*v-top);
    if(north&&((v>=17&&v<29&&u>=-39&&u<=44)||(v>=29&&v<=45&&u>=-36&&u<=(v<43?72:44))||
      (u>=36&&u<=48&&v>=1.5&&v<17)))return true;
    return patches.some(poly=>poly.some(([y,l,r],i)=>{
      if(!i||b>y||b<poly[i-1][0])return false;
      const [Y,L,R]=poly[i-1],t=(b-Y)/(y-Y);
      return a>=L+t*(l-L)&&a<=R+t*(r-R);
    }));
  }
  function paint(strip){
    for(const poly of patches)for(let i=1;i<poly.length;i++){
      const [a,l,r]=poly[i-1],[b,L,R]=poly[i];
      strip(0,1,0,1,0x646667,0,(u,v)=>local(u?r+(R-r)*v:l+(L-l)*v,a+(b-a)*v));
    }
    if(ed)hospitalYard(strip);
    if(north)childHealthYard(strip);
    for(const {n,pitch,at} of bays){
      for(let i=0;i<=n;i++)strip(i*pitch-.046,i*pitch+.046,-2.45,2.45,0xeee9dd,.016,at);
      strip(0,n*pitch,-2.49,-2.4,0xeee9dd,.016,at);
    }
    if(north){
      for(let i=0;i<6;i++)strip(0,9,0,1.65,0xe9dfba,.016,(u,v)=>local(294+u,596+2.5*i+v-.5*u));
    }
    if(ed)for(let i=0;i<18;i++)strip(0,1.5,0,.12,0xf1efdc,.016,
      (u,v)=>bays[0].at(i*1.05+u*.55+v,-2.6-u));
  }
  // Leave sharply creased bays empty. Match the display car's tangent
  // plane and check four tyre positions before baking a parked vehicle.
  function stock(grade){
    if(!grade)return cars;
    return cars.filter(([,,x,z,yaw])=>{
      const h=grade(x,z),a=yaw*Math.PI/180,cos=Math.cos(a),sin=Math.sin(a);
      const gx=(grade(x+1,z)-grade(x-1,z))/2,gz=(grade(x,z+1)-grade(x,z-1))/2;
      for(const u of [-.8,.8])for(const v of [-1.4,1.4]){
        const dx=u*cos+v*sin,dz=v*cos-u*sin;
        if(Math.abs(grade(x+dx,z+dz)-h-gx*dx-gz*dz)>.04)return false;
      }
      return true;
    });
  }
  return {name,paint,cars:stock,clear,furnish:ed?hospitalShelters:undefined,carOrigin:mein?[-31,0]:ed?[-54,92]:north?[16,-57]:[68,32]};
}
function hospitalShelters(store){
  const parts=[];
  for(const z of [-48,-17]){
    const y=store.yardGrade(-73,z);
    const panel=(x,h,d,w,b,l,c)=>parts.push([new T.BoxGeometry(w,b,l),c,xform(x,y+h,z+d)]);
    panel(-73,2.7,0,2.3,.14,11,0x393e43);
    for(const d of [-5.3,0,5.3])panel(-72.25,1.32,d,.1,2.65,.1,0x393e43);
    for(const d of [-4,-2,2,4])panel(-72.21,1.23,d,.075,.08,1.94,0x9aa7a4);
    panel(-72.4,2.42,0,.16,.4,10.8,0x283c53);
    for(const d of [-5,5])panel(-72.4,1.24,d,.15,2.47,.34,0xd8d650);
    panel(-72.7,.51,0,.56,.16,8,0x85705b);
  }
  store.add(new T.Mesh(mergeGeo(parts),store.material));
  for(const [g] of parts)g.dispose();
}
function hospitalYard(strip){
  const paving=0xaaa89e,road=0x606469;
  // Public car park access from the roundabout. End at the portal.
  strip(-10.5,-1.5,-96,-72,road);
  for(let j=0;j<5;j++)strip(-6.1,-5.94,-94+j*4,-92+j*4,0xf1d572,.016);
  strip(-77,-58,-74,-18,paving);
  strip(-58,-42,-74,-18,road);
  strip(-42,-36,-74,-18,paving);
  for(const z of [-64,-53,-42])strip(-76.8,-66,z-3,z+3,0x718853,.016);
  strip(-74,-60,-18,75,road);
  strip(-65,-38,75,111,road);
  strip(-38,-16,111,146,road);
  strip(-17,34,146,166,road);
  strip(-62,-38,111,132,road);
  strip(-38,-28,75,85,road);
  strip(-38,-28,85,103,paving);
  strip(-38,-28,103,111,road);
  for(let i=0;i<6;i++)strip(-49+i*1.45,-48.35+i*1.45,101,104,0xf2ede2,.018);
}
function wellingtonChildHealth(add,box){
  const {white,glass,grey}=hospitalKit(add,box);
  const {beam}=queensKit(add,box);
  box(0,1,0,66,6,32,glass);
  box(0,9.46,0,70,11,35,0x50738a);
  box(0,15.09,0,70.6,.29,35.6,white);
  box(0,16.5,0,35,3,17,grey);
  for(let i=-15;i<=15;i+=5)box(i,18.1,0,3,.35,9,0x606b71);
  const colours=[0xd99836,0xac4d2b,0xb9be61,0x58835f,0x973826];
  for(const s of [-1,1])for(const side of [false,true]){
    const pt=(u,y,d)=>side?[s*d,y,u]:[u,y,s*d];
    const half=side?17.5:35,d=side?35:17.5;
    for(let i=-half;i<half;i+=2.5){
      const flip=Math.round((i+half)/2.5)%2;
      beam(pt(i,3.95,d+.12),pt(i,15.36,d+.12),.083,glass);
      beam(pt(i,4.1,d+.26),pt(i+(flip?-2.5:2.5),15.18,d+.26),.14,flip?0x618d94:0x99babb);
      if(Math.abs(i)<half-1.5)for(let j=0;j<2;j++){
        const [x,y,z]=pt(i+j,1.98,d-1.35);
        box(x,y,z,side?.48:.19,4.12,side?.19:.48,colours[Math.floor(i+half+j)%5]);
      }
    }
    for(const y of [4.1,8.4,12.35])beam(pt(-half,y,d+.19),pt(half,y,d+.19),.09,glass);
  }
  box(4,4.81,18.5,15,.64,5.3,0x72503a);
  for(const x of [-2.7,10.7])box(x,2,20.3,.21,5,.21,grey);
  box(36,8,37,6,3.9,50,glass);
  for(const y of [6,10])box(36,y,37,6.4,.26,50,white);
  for(let i=14;i<62;i+=3)for(const x of [32.94,39.06])box(x,8,i,.16,4,.16,grey);
  box(59,4,16,19,11,23,grey);
  for(const face of [-1,1])for(const y of [3.5,7.4]){
    box(59,y,16+face*11.55,17,1.88,.15,glass);
    box(59+face*9.55,y,16,.15,1.88,21,glass);
  }
  box(59,9.7,16,19.6,.42,23.6,white);
}
function childHealthYard(strip){
  strip(-39,44,17,29,0xa9a79e);
  strip(36,48,1.5,17,0x686b6e);
  strip(44,72,29,43,0x686b6e);
  strip(7,44,29,45,0x686b6e);
  strip(-36,7,29,45,0x787b78);
  for(let i=0;i<8;i++)strip(11+i*1.13,11.62+i*1.13,30,33,0xe7e3d8,.016);
}
function hospitalGraceNeill(add,box){
  const {block,white,grey}=hospitalKit(add,box);
  block(1,0,34,50,-4,42,10,0xd6d2c6);
  for(let i=0;i<10;i++)box(-16,1.2+i*4.1,0,3,.34,45,white);
  for(const x of [-15,15])box(x,21,0,5,44,9,white);
  box(1,44,0,20,4,34,grey);
  box(1,46.5,0,10,1,22,white);
}

function queensKit(add,box){
  const white=0xe4e5dd,steel=0x354453,glass=0x385561;
  function beam(a,b,r=.08,c=steel){
    const p=new T.Vector3(...a),q=new T.Vector3(...b),v=q.clone().sub(p);
    const g=new T.CylinderGeometry(r,r,v.length(),6);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()));
    add(g,c,...p.lerp(q,.5).toArray());
  }
  function roof(x,y,z,w,d,h,c){
    const section=new T.Shape();
    section.moveTo(-w/2,0);section.lineTo(0,h);section.lineTo(w/2,0);section.closePath();
    add(new T.ExtrudeGeometry(section,{depth:d,bevelEnabled:false}),c,x,y,z-d/2);
    for(const s of [-1,1])
      add(new T.BoxGeometry(Math.hypot(w/2,h)+.65,.19,d+.8).rotateZ(-s*Math.atan2(h,w/2)),0x88959d,x+s*w/4,y+h/2+.08,z);
  }
  function pane(x,y,z,w,h,side=false,face=Math.sign(z)){
    const panel=(u,v,b,a,c,t)=>box(x+(side?Math.sign(x)*t:u),y+v,z+(side?u:face*t),side?.1:b,a,side?b:.1,c);
    panel(0,0,w,h,white,0);
    panel(0,0,w-.18,h-.18,glass,.07);
    const n=Math.ceil(w/1.22);
    for(let i=1;i<n;i++)panel(w*(i/n-.5),0,.065,h,white,.14);
    panel(0,.15*h,w,.06,white,.14);
  }
  function dining(x,z,c){
    box(x,1.27,z,2,.12,1,0x996f4c);
    for(const s of [-1,1]){
      box(x,.91,z+s*.86,2,.13,.38,0xb49372);
      box(x+s*.7,.79,z,.13,1,2,steel);
    }
    beam([x,.3,z],[x,3.35,z],.045,white);
    for(let i=0;i<8;i++)add(new T.ConeGeometry(1.85,.63,1,1,true,i*Math.PI/4,Math.PI/4),i%2?white:c,x,3,z);
  }
  function apron(x,z,width){
    for(let i=0;i<4;i++)box(x,-.35-i*.16,z+.2+i*.4,width,1.38,.41,0xa49c8e);
    for(const d of [-1,1]){
      const end=x+d*(width/2-.22);
      beam([end,1.4,z-.22],[end,.72,z+1.64],.046,steel);
      for(const [offset,h] of [[-.22,1.4],[1.64,.72]])beam([end,-.42,z+offset],[end,h,z+offset],.046,steel);
    }
  }
  function fender(x,z,side){
    const tyre=new T.TorusGeometry(.42,.13,6,12);
    if(side)tyre.rotateY(Math.PI/2);
    add(tyre,0x28282b,x,-.43,z);
    for(const s of [-1,1])beam([x,.4,z],[x+(side?0:s*.29),-.12,z+(side?s*.29:0)],.028,0x776958);
  }
  return {white,steel,glass,beam,roof,pane,dining,apron,fender};
}

function wellingtonArena(add,box){
  const {white,steel,glass,beam,roof,pane}=queensKit(add,box);
  const blue=0x17456a;
  box(0,8,12,57,18,76,white);
  roof(0,17,12,57,76,5,white);
  for(const s of [-1,1]){
    box(s*28.56,11,12,.18,5,76,steel);
    for(let z=-25;z<=50;z+=3)box(s*28.72,9,z,.18,16,.14,0xaeb6ba);
  }
  box(0,11.5,50.12,57,5,.3,steel);
  box(0,2,50.07,55,4,.2,0x222b34);
  box(0,5,51,57,.45,2.5,white);
  for(let i=-3;i<=3;i++)box(9.36*i,8.5,50.48,.64,17,1,blue);
  for(let i=0;i<22;i++){
    const h=.22*(i+1);
    box(25,h/2,59-i*.32,6,h,.33,0xb85f48);
    box(38,h/2,46-i*.32,6,h,.33,white);
  }
  for(const x of [35,38,41])beam([x,1,46],[x,5.8,39],.06,white);
  box(35,2,38,12,5.7,3,white);
  for(let i=-20;i<=20;i++){
    box(i,5.65,52.13,.055,1.12,.055,white);
    if(i%4===0)box(i,7.8,50.47,.46,.23,.35,steel);
  }
  box(0,6.2,52.13,40,.07,.07,white);
  for(const x of [-17,-9,9,17])pane(x,2.3,50.3,5.7,3.6);
  for(const x of [22,28])beam([x,1.3,59],[x,6,52],.062,white);
  // The north arcade faces the arena across the sail court.
  box(1,4,-94,55,10,4,steel);
  for(const x of [-17,1,19]){
    const h=x===1?12:9;
    box(x,h/2,-94,17.96,h,4,glass);
    roof(x,h,-93,18,8,3,steel);
    pane(x,3,-91.95,16.8,3.8,false,1);
    pane(x,7,-91.95,17,3.6,false,1);
    box(x,5,-90.5,18,.28,3,steel);
    for(let i=-16;i<=16;i++)box(x+i*.54,5.55,-89,.05,1,.05,white);
    box(x,6.05,-89,18,.07,.07,white);
    for(const d of [-1,1]){
      box(x+8.6*d,h/2,-89,.3,h,.3,steel);
      beam([x,h,-88.8],[x+d*9,h,-88.8]);
      for(let i=0;i<6;i++)beam([x+d*1.5*i,h,-88.8],[x+d*1.5*(i+1),h+2.5-i*.5,-88.8]);
    }
  }
  // Twin glazed entrances, deep trusses and balcony rails.
  for(const x of [-18,0,18]){
    const y=x?9:12;
    box(x,y/2-1,-39,17.98,y+2,26,steel);
    pane(x,3,-52.1,17,4.4);
    pane(x,y-1.8,-52.1,17,3.4);
    roof(x,y,-39,18,26,3,glass);
    // Open canopy beyond the glazed gable.
    for(const d of [-1,1]){
      add(new T.BoxGeometry(9.85,.19,5).rotateZ(-d*Math.atan(1/3)),0x899399,x+d*4.5,y+1.5,-54.5);
      beam([x,y+3,-56.9],[x+d*9,y,-56.9]);
      for(let i=0;i<6;i++)beam([x+d*1.5*i,y,-56.1],[x+d*1.5*i,y+3-i*.5,-56.1]);
    }
    box(x,4.55,-52.45,16,.84,.28,x?0x983e31:blue);
    for(const offset of [-7,-3,3,7])box(x+offset,2.71,-52.37,.2,3.5,.26,0x865539);
    box(x,5.1,-53,18,.28,3,steel);
    box(x,6.14,-54.44,18,.08,.08,white);
    for(let i=-17;i<=17;i++)box(x+i*.5,5.66,-54.44,.05,1,.05,white);
    for(const s of [-1,1]){
      box(x+s*8.7,y/2,-55.5,.32,y,.32,steel);
      for(let i=0;i<6;i++)beam([x+s*i*1.5,y,-56.1],[x+s*(i+1)*1.5,y+2.5-i*.5,-56.1]);
    }
    box(x,y,-56.1,18,.14,.14,steel);
  }
  // Tensioned fabric with alternating high and low corners.
  box(0,-.16,-72,53,2.4,40,0xa46350);
  for(let i=-18;i<=18;i++)box(0,1.046,-72+i,53,.012,.055,0x804637);
  for(const x of [-18,-12,12,18,24]){
    for(const z of [-87,-59]){
      box(x,1.52,z,2.6,.95,1,0x464a49);
      for(let j=-1;j<=1;j++)add(new T.IcosahedronGeometry(.61,0),j?0x526332:0x859142,x+j*.76,2.05,z);
    }
    beam([x,1,-84.5],[x,4.9,-84.5],.05);
    for(let i=0;i<8;i++)add(new T.ConeGeometry(.49,2.85,1,1,true,i*Math.PI/4,Math.PI/4),i%2?white:0xc4413c,x,3.43,-84.5);
    box(x,1.84,-82.7,2,.13,.75,0xb58f6b);
    for(const d of [-1,1])box(x+d*.8,1.44,-82.7,.1,.82,.6,steel);
  }
  for(const x of [-22,-11,0,11,22])box(x,1.055,-75,.36,.03,30,0xd49d77);
  for(let i=0;i<5;i++)box(26.8+i*.6,.89-i*.14,-75,.6,.29,30,0x988e80);
  for(let i=-2;i<=2;i++){
    const x=i*8;
    for(const s of [-1,1]){
      const high=(i+s*0.5+2.5)%2===0;
      beam([x+s*1.7,1,-75+s*12],[x,high?10:6,-75+s*10],.16,white);
    }
    if(i===2)continue;
    const g=new T.PlaneGeometry(8,20,12,16),p=g.attributes.position;
    for(let j=0;j<p.count;j++){
      const u=p.getX(j)/4,v=p.getY(j)/10;
      p.setXYZ(j,4*u*(.85+.15*v*v),8+2*(i%2?-1:1)*u*v-.85*(1-u*u)*(1-v*v),10*v*(.81+.19*u*u));
    }
    g.computeVertexNormals();add(g,white,x+4,0,-75);
  }
  // Shed 6
  box(45,-1.25,-8,23,3.3,102,0x938e85);
  box(45,4,-8,19,10,98,white);
  roof(45,9,-8,19,98,3,white);
  for(const x of [39,45,51])for(const y of [4.6,7.5])pane(x,y,-57.1,5,1.65);
  pane(45,1.45,-57.1,5,2.8);
  box(45,3.68,-57.6,5.5,1.16,1.3,white);
  for(const x of [36,42,48,54])box(x,4.6,-57.34,.14,8.6,.18,0xb3b9ba);
  for(const x of [38,52]){
    box(x,1,-58.5,3,.15,.64,0x97765a);
    for(const d of [-1,1])box(x+d, .65,-58.5,.14,.7,.64,steel);
  }
  for(let i=0;i<14;i++){
    const z=-53+i*6.8;
    for(const y of [4.6,7.5])pane(54.56,y,z,5.8,1.6,true);
    box(54.6,1.4,z,.22,2.8,6.6,steel);
  }
}

function wellingtonCrab(add,box){
  const {white,steel,glass,beam,roof,pane,dining,apron,fender}=queensKit(add,box);
  const mint=0x8dc4bd;
  box(2,-1.3,1,24,3.6,74,0x938e85);
  for(let z=-32;z<=31;z+=5){
    box(14,-.75,z,.4,3,.48,0x5a4d40);
    add(new T.CylinderGeometry(.25,.15,.42,8),0xd5983f,13.4,.7,z);
  }
  for(let z=-30;z<=30;z+=5)fender(14.21,z,true);
  apron(1,38,12);
  for(const z of [11,17,23,29]){
    box(12.9,.92,z,.67,.15,2.45,0x96714c);
    for(const d of [-1,1])box(12.9,.72,z+d*.88,.55,.43,.13,steel);
  }
  box(14,.33,1,.32,.36,74,0x69503b);
  for(let i=0;i<23;i++)box(6.012,.2+i*.25,0,.04,.026,60.9,0x709c99);
  for(const x of [-5.94,5.94])box(x,3,30.59,.19,6,.18,0x689596);
  for(const x of [-3.4,3.4]){
    beam([x,5,30.64],[x,5.55,31.28],.05);
    add(new T.CylinderGeometry(.1,.29,.25,8),steel,x,5.43,31.28);
    add(new T.CylinderGeometry(.24,.24,.05,8),0xffcd83,x,5.28,31.28);
  }
  add(new T.CylinderGeometry(.21,.27,2.6,10),0x9a694a,3.7,7.53,23);
  add(new T.CylinderGeometry(.32,.32,.15,10),steel,3.7,8.87,23);
  box(0,2.45,0,12,7,61,mint);
  roof(0,5.95,0,12,61,2,mint);
  box(0,7.6,0,4,2.2,60,glass);
  roof(0,8.7,0,4.5,60,1,white);
  for(let i=-29;i<=29;i+=2)box(0,8,i,4.15,1.4,.09,white);
  for(let i=0;i<23;i++)box(0,.2+i*.25,30.53,12,.026,.06,0x659f9e);
  for(const x of [-4.9,4.9])pane(x,2,30.65,1.7,2.35);
  for(const x of [-3.5,0,3.5])box(x,2,30.63,.11,4,.11,steel);
  box(0,4.1,30.68,7.8,.13,.12,steel);
  box(8,1.6,-5,4,4,29,white);
  add(new T.BoxGeometry(5.15,.12,29.6).rotateZ(-.56),0x7e9ea3,8,4.84,-5);
  for(let i=0;i<=14;i++)beam([6,6,-19.5+i*2.07],[10.18,3.58,-19.5+i*2.07],.069,white);
  for(let i=0;i<7;i++)pane(10.05,2,-17+i*4,3.92,3,true);
  for(const z of [13,17,21,25])pane(6.05,2,z,2.4,2.8,true);
  for(let i=-1;i<=1;i++)dining(i*4,35,0x213b58);
  for(const x of [-6,6]){
    box(x,.55,32,1.4,1,1,white);
    add(new T.IcosahedronGeometry(.75,0),0x62793c,x,1.4,32);
  }
}

function wellingtonDockside(add,box){
  const {white,steel,beam,pane,dining,apron,fender}=queensKit(add,box);
  box(0,-1.25,1,31,3.5,29,0x907761);
  for(let x=-15;x<=15;x+=3)box(x,-.8,-13.4,.35,3.1,.45,0x4f423a);
  apron(0,15.5,17);
  for(const x of [-13.6,13.6]){
    box(x,.94,14,2.7,.88,.9,0x584f46);
    for(const d of [-1,0,1])add(new T.IcosahedronGeometry(.57,0),0x566736,x+d*.8,1.51,14);
  }
  for(let x=-14;x<=14;x+=4)fender(x,-13.67,false);
  // Mooring line dips between the posts along the water's edge.
  for(let x=-10;x<=10;x+=2){
    box(x,1,-13,.12,1.16,.12,steel);
    if(x===10)break;
    for(let i=0;i<4;i++){
      const point=t=>[x+2*t,1.52-.78*t*(1-t),-13];
      beam(point(i/4),point((i+1)/4),.032,0xd0bd96);
    }
  }
  for(const x of [-8,8]){
    add(new T.TorusGeometry(.39,.096,6,20),0xe8642d,x,1.18,-13.15);
    for(const d of [-1,1]){
      box(x+d*.39,1.18,-13.15,.2,.13,.2,white);
      box(x,1.18+d*.39,-13.15,.13,.2,.2,white);
    }
  }
  for(let i=-24;i<=24;i++)box(i*.62,.51,1,.045,.03,28.9,0x6d5641);
  for(const z of [-13,15]){
    for(const x of [-14,-11,11,14])box(x,1,z,.11,1.1,.11,white);
    for(const d of [-1,1])for(const y of [1.2,1.53])
      beam([d*11,y,z],[d*14,y,z],.038,white);
  }
  box(0,3.5,0,26,9,16,steel);
  box(0,8,0,27.1,.18,17,white);
  for(const x of [-12.9,12.9]){
    box(x,4,8.1,.18,8,.19,white);
    box(x,4,-8.1,.18,8,.19,white);
  }
  for(const x of [-8,8])pane(x,4.47,8.05,9.7,.87);
  box(0,4.1,-10.8,26,.25,1.9,white);
  for(let i=-24;i<=24;i++)box(i*.53,4.77,-11.65,.06,1.12,.06,white);
  box(0,5.32,-11.65,26,.08,.08,white);
  for(let i=-2;i<=2;i++)pane(-13.05,5,i*3,1.6,2,true);
  add(new T.CylinderGeometry(.73,1,2,4).rotateY(Math.PI/4).scale(19.2,1,12),0x879097,0,9,0);
  for(let i=-3;i<=3;i++){
    pane(i*3.5,6.38,8.06,1.24,2);
    pane(i*3.5,2,8.06,3.38,3.35);
    pane(i*3.5,6.38,-8.22,2.6,2.5);
    box(i*3.5,2,-10,.15,4,.15,white);
  }
  box(0,4,-9.2,26,.23,3,white);
  for(let i=-5;i<=5;i++)pane(i*2.3,2,-10.78,2.28,3.65);
  for(const x of [-10,-5,0,5,10])dining(x,12,white);
  for(let i=-2;i<=2;i++)pane(13.05,5,i*3,1.4,2,true);
}

// The heritage sheds face Lady Elizabeth Lane. Local +X points towards the harbour.
function queensBrickShed(add,box){
  const {roof,beam,pane}=queensKit(add,box);
  const brick=0x974c3d,sand=0xe1bf85,red=0x78342f;
  box(0,2.9,0,10.6,7.8,51,brick);
  box(0,6.85,0,11.9,.48,52,sand);
  roof(0,7,0,11.8,52,2.2,0x9c5944);
  box(0,8.72,0,6.5,1.35,49,0x5c7077);
  box(0,9.5,0,7,.3,50,sand);
  for(let i=-24;i<=24;i++)box(0,8.82,i,6.62,1.12,.075,sand);
  for(const side of [-1,1]){
    const x=side*5.39;
    for(let j=0;j<28;j++)box(side*5.31,.24*j+.1,0,.035,.019,50.96,0x784038);
    for(let j=-4;j<=4;j++){
      const z=j*5.55;
      for(const d of [-1,1]){
        box(x,2.59,z+d*2.38,.28,5.3,.36,0x8a4637);
        box(x,4.59,z+d*2.38,.38,.18,.49,sand);
      }
    }
    for(let j=-4;j<=4;j++){
      const z=j*5.55,gate=j%2===0&&Math.abs(j)<4;
      if(gate){
        box(x,2.43,z,.15,5,3.8,red);
        for(let k=-8;k<=8;k++)box(x+side*.09,2.43,z+.21*k,.045,4.8,.025,0x592a26);
        for(const d of [-1,1]){
          box(x,2.3,z+2.1*d,.45,4.6,.43,brick);
          box(x,4.55,z+2.1*d,.63,.32,1.17,sand);
          box(x,.48,z+2*d,.6,.96,.4,sand);
        }
        box(x,5.42,z,.52,1.04,.31,sand);
        for(const d of [-1,1]){
          beam([x,5.77,z],[x,5.07,z+d*2.24],.14,sand);
          add(new T.CylinderGeometry(.19,.19,.52,10).rotateZ(Math.PI/2),sand,x,5.05,z+d*2.28);
        }
      }else{
        box(x,.88,z,.25,.19,3.98,sand);
        if(Math.abs(j)===4)pane(x,2.7,z,1.7,3.15,true);
      }
      for(let k=-6;k<6;k++){
        const pt=i=>[x+side*.12,(gate?5.3:5.05)-.55*(i/6)**2,z+i*.35];
        beam(pt(k),pt(k+1),gate?.31:.11,gate?sand:0x753934);
      }
    }
    for(const z of [-25,-8,8,25])box(x,3.4,z,.18,6.8,.16,0x663c33);
    for(const d of [-1,1])pane(d*2.5,3,25.6*side,2.8,3.6);
  }
}

function queensFoxglove(add,box){
  const {roof,beam,pane,steel,white}=queensKit(add,box);
  const timber=0x886448;
  box(-2,1.35,0,31,5.3,32,0x405056);
  for(const x of [-12,-2,8]){
    box(x,5.83,0,10,3.7,32,0xb4b8b2);
    roof(x,7.68,0,10,32,1.66,0xb4b8b2);
    for(const side of [-1,1])for(const dx of [-2.8,0,2.8]){
      pane(x+dx,5.91,side*16.05,1.66,2.28);
      pane(x+dx,2,side*16.05,2.6,3.4);
    }
  }
  box(2,-.9,-1.8,32,2.14,37,0xaea69b);
  box(15.5,-.6,0,5,1.86,33,timber);
  for(const d of [-1,1]){
    add(new T.BoxGeometry(4,.27,4.3).rotateX(-d*.12),timber,20,-.03,d*18.4);
    beam([21.89,1.06,d*16],[21.89,1.58,d*20.4],.05,steel);
    for(let j=0;j<3;j++)box(21.89,.62+j*.26,d*(16+2*j),.1,1.12,.1,steel);
  }
  for(let i=0;i<3;i++)box(15.5,.23-i*.12,-16.7-i*.42,5,.22,.43,timber);
  for(let i=0;i<14;i++)box(15.55,.34,-15+i*2.3,4.7,.025,.042,0x584638);
  for(const d of [-1,1]){
    box(15.5,5.23,16*d,5,.12,.11,timber);
    for(let j=0;j<13;j++)box(13.1+.4*j,4.63,16*d,.05,1.14,.05,steel);
  }
  box(15.5,3.97,0,5,.27,33,timber);
  for(let i=-5;i<=5;i++){
    const z=i*3;
    pane(13.54,2,z,2.69,3.42,true);
    pane(13.07,5.8,z,1.94,3,true);
    box(17.82,2,z,.17,4.3,.17,steel);
    box(15.52,4.91,z,.82,.12,1.45,timber);
    box(15.52,4.48,z,.11,.86,.11,steel);
    if(i%3===0){
      beam([17.87,4,z],[17.87,7,z],.043);
      add(new T.ConeGeometry(.33,1.8,8),white,15.52,6.03,z);
      beam([15.52,4.9,z],[15.52,6.93,z],.04);
    }
  }
  for(let i=-40;i<=40;i++)box(17.9,4.63,i*.4,.05,1.14,.05,steel);
  box(17.9,5.23,0,.12,.12,32.4,timber);
  box(8,1,-17,10.2,2.18,2,0xd2d2bf);
  box(8,2.67,-16.94,10.1,1.15,1.92,0x496064);
  for(let i=-4;i<=4;i++)add(new T.IcosahedronGeometry(.44,0),i%2?0xb36341:0x748447,8+i,2.22,-17.76);
  // Lower boardwalk and the separate pier beyond it.
  box(20,-.35,0,4,.45,35,timber);
  box(25.6,.04,0,5.5,.76,43,0x998d7d);
  for(let i=-8;i<=8;i++){
    const z=i*2;
    box(21.89,.45,z,.09,1.22,.09,steel);
    box(27.89,-1,z,.42,3.3,.39,0x675342);
    if(i%4===0){
      add(new T.CylinderGeometry(.24,.16,.45,8),0xdcaa42,27.65,.62,z);
      box(24.7,4,z,.15,7.5,.15,steel);
      box(24.7,7.52,z,.86,.2,.35,steel);
    }
  }
  box(21.89,1.06,0,.08,.08,32,steel);
}

// City side of the quays. Plans run from the left to right of each outward
// facing elevation. Keep the diagonal street boundaries and the hotel courtyard.
function quayElevation(add,plan,base,top,levels,glass,trim,pitch,band){
  wellingtonFootprint(add,plan,base,top,glass);
  wellingtonFootprint(add,plan,top,top+.32,trim);
  plan.forEach(([x,z],i)=>{
    const [a,b]=plan[(i+1)%plan.length],angle=Math.atan2(z-b,a-x);
    const w=Math.hypot(a-x,b-z),n=Math.ceil(w/pitch);
    const strip=(u,y,width,h,d,color)=>add(new T.BoxGeometry(width,h,d).rotateY(angle),
      color,x+u*Math.cos(angle),y,z-u*Math.sin(angle));
    for(let j=1;j<=levels;j++)strip(w/2,base+j*(top-base)/levels-band/2,w,band,.38,trim);
    for(let j=0;j<n;j++)strip(j*w/n,(top+base)/2,pitch>4?.58:.14,top-base,.52,trim);
  });
}

function quayRydges(add,box){
  const cream=0xe2dfd3,slate=0x434953;
  quayElevation(add,[[-11,24],[5,36],[11,36],[11,-34],[-11,-34]],-2,13,4,0x314758,slate,5,1.35);
  box(-12,4,5,3,.35,18,cream);
  box(-11.28,2,5,.34,4,11,0x678394);
  for(const z of [-3,2,8,13])box(-13.22,1,z,.22,6,.22,0xbea477);
  box(0,33,0,16,40,56,0x435e70);
  // Angled room windows and projecting precast fins on both long elevations.
  for(const s of [-1,1]){
    for(let i=0;i<14;i++){
      const z=-26+4*i;
      add(new T.BoxGeometry(.22,39.8,4.06).rotateY(.18*s),i%2?0x587888:0x506f82,s*8.4,33,z);
      box(s*8.55,33,z+2,1.36,40,.28,cream);
    }
    box(0,33,s*28,16.2,40,.4,0xaaa99f);
    box(0,33,s*28.24,5,40,.15,0x354856);
  }
  for(let i=1;i<=13;i++)box(0,12.6+i*40/13,0,17.8,.78,56.7,cream);
  box(0,54.2,0,18.3,2.4,57,slate);
  box(0,56,0,12,1.2,29,0x858a89);
}

function quayDeloitte(add,box){
  const {beam}=queensKit(add,box);
  box(0,1,0,25,7,46,0x243643);
  box(0,4.4,0,29,.38,50,0xb3bdc3);
  box(0,24,0,28,39,50,0x38668a);
  for(const s of [-1,1]){
    for(let i=-24;i<=24;i+=2)box(14*s,24,i,.18,39,.08,0x254563);
    for(let i=-12;i<=12;i+=2)box(i,24,25*s,.08,39,.18,0x254563);
    for(let i=-21;i<=21;i+=7)box(13.1*s,1,i,.7,7,.7,0xaebbc2);
    for(const k of [-1,1]){
      beam([14.2*s,5,25*k],[14.2*s,43.5,0],.18,0x172f49);
      beam([14.2*s,43.5,25*k],[14.2*s,5,0],.18,0x172f49);
      beam([14*k,5,25.2*s],[-14*k,43.5,25.2*s],.18,0x172f49);
    }
  }
  for(let y=8.4;y<44;y+=3.9)box(0,y,0,28.22,.13,50.22,0x2c506a);
  box(0,43.8,0,28.5,.6,50.5,0x9daab1);
  box(0,45,0,16,2,27,0x596775);
}

function quayWaterloo(add,box){
  const plan=[[-11,39],[11,39],[11,-34],[-11,-34]];
  quayElevation(add,plan,-2,15,4,0x354855,0xaaa59b,5,1.65);
  box(0,15.5,2,15,1,64,0x777e82);
  for(let i=-24;i<=24;i+=12)box(0,16.6,i,6,1.2,7,0xc3c6c1);
}

// Central Telephone Exchange opposite the law theatres. Local X follows
// Stout Street. The 1972 slab and chamfered extension share one city mask.
function wellingtonCentralExchange(add,box){
  const concrete=0xcac7b8,cap=0xe4e0cf,joint=0xaaa899,glass=0x283339,metal=0x747975;
  // Open vehicle bay on the Whitmore / Stout corner.
  box(-22.65,20,0,16.7,31.4,36.4,concrete);
  box(-22.65,1.15,3.4,16.7,6.3,29.6,concrete);
  box(-20,1.15,-14.8,11.4,6.3,6.8,concrete);
  box(-28.35,2,-11.46,5.3,4.1,.12,glass);
  box(-28.35,-.05,-14.8,5.3,.18,6.8,metal);
  box(-30.7,2,-17.9,.5,4.6,.5,cap);
  box(-30.9,4.35,-15,.65,.75,6.6,cap);
  box(-22.65,35.72,0,17.04,.5,36.74,cap);
  box(-22.65,36,0,16.35,.19,36.1,0xb8b9b4);
  box(-23.6,37,-13,9,2,6,metal);
  box(-23.6,38.14,-13,9.4,.3,6.4,cap);
  const wing=[[-13.8,-13],[-7,-17.9],[14.1,-17.9],[20.7,-13.9],[20.7,-3.5],[14.1,.9],[-9,.9],[-13.8,-3]];
  wellingtonFootprint(add,wing,-2,28.4,concrete);
  wellingtonFootprint(add,wing,28.4,28.83,cap);
  box(-10,12,-7,10,26,13,metal);
  // Groups of narrow recessed lights separated by precast panel joints.
  function bays(angle,x,z,width,n,floors){
    const {slab}=stoutFront(add,angle,x,z);
    const step=width/n;
    for(let i=0;i<n;i++){
      const u=(i+.5)*step-width/2;
      slab(u-step/2,2*floors,.02,.061,4*floors,.068,joint);
      for(let level=0;level<floors;level++){
        const y=2.15+level*4;
        slab(u,y-1.72,.04,step-.07,.075,.09,joint);
        if(level===4||(!level&&i%3===1))continue;
        for(const offset of [-.23,0,.23])
          slab(u+offset*step,y,.061,step*.134,2.04,.12,glass);
        slab(u,y+1.12,.16,step*.79,.15,.39,cap);
      }
    }
    slab(0,4*floors-.16,.14,width,.27,.34,cap);
  }
  bays(Math.PI/2,-14.3,0,36.4,7,9);
  bays(0,-22.65,18.2,16.7,3,9);
  // Stout panel grid, paired stair lights and the framed advertising panel.
  for(let i=1;i<14;i++)box(-31+i*1.19,20,-18.22,.028,31,.04,joint);
  for(let i=0;i<24;i++)box(-22.65,4.4+i*1.32,-18.22,16.7,.032,.05,joint);
  for(let k=0;k<7;k++)for(const x of [-19,-20.6])
    box(x,6.5+k*4.35,-18.28,.81,2.15,.14,glass);
  box(-26,14.25,-18.41,5.82,12.6,.32,metal);
  box(-26,14.25,-18.6,5.55,12.3,.09,0xfffef6);
  for(const x of [-28,-24]){
    box(x,20.64,-18.9,.085,.1,1.5,metal);
    box(x,20.53,-19.6,.5,.18,.23,joint);
  }
  // Whitmore has mostly blind precast fins between two glazed rows.
  for(let k=0;k<8;k++){
    const y=6.3+k*3.92;
    box(-31.02,y-1.82,0,.05,.042,36.4,joint);
    for(let group=0;group<3;group++)for(let j=0;j<6;j++){
      const z=-17.53+group*6.9+j*1.02;
      if(!k||k===7||(k===5&&!group&&j<3))box(-31.08,y,z,.16,2.11,.59,glass);
      box(-31.19,y,z+.41,.41,3.07,.24,cap);
      box(-31.14,y+1.05,z,.29,.78,.6,concrete);
    }
    if(k>=5)for(const z of [5,7,11,13])
      if(k!==6||z!==5)box(-31.09,y,z,.19,2.1,.95,glass);
  }
  for(const z of [-18,-11.2,-4.3,2.6,17.9])box(-31.22,20,z,.49,31.7,.32,cap);
  for(const x of [-30.8,-24,-16]){
    box(x,36.6,-18,.09,3.9,.09,metal);
    box(x,35.8,-18.41,.34,1.68,.28,joint);
  }

  // The ivory ribbon windows follow each facet of the lower wing.
  const ivory=0xf3efde,bronze=0x694437;
  for(let i=0;i<wing.length;i++){
    const [x,z]=wing[i],[u,v]=wing[(i+1)%wing.length];
    const width=Math.hypot(x-u,z-v);
    const {slab,part}=stoutFront(add,Math.atan2(v-z,x-u),(x+u)/2,(z+v)/2);
    const count=Math.ceil(width/1.68),step=width/count;
    for(let k=0;k<5;k++){
      const y=8.12+k*4.48,out=k===4?.64:.17;
      slab(0,y,out/2,width,2.65,out+.06,ivory);
      for(let j=0;j<count;j++){
        const blind=k<4&&(j+2*k+i)%5<2;
        slab((j+.5)*step-width/2,y,out+.05,step-.13,2.32,.09,blind?0xd6d3c8:0x465057);
      }
      for(const dy of [-1.48,1.48])slab(0,y+dy,out/2,width+out,.48,out+.48,ivory);
    }
    const spans=Math.ceil(width/11);
    for(let j=0;j<=spans;j++)for(const side of [-1,1]){
      const t=(width-1.1)*(j/spans-.5)+side*.3;
      slab(t,14,.37,.39,19,.8,ivory);
      part(new T.BoxGeometry(.39,1.96,.81).rotateX(.31),ivory,t,24.34,.66);
      slab(t,26.82,.94,.39,3.16,.78,ivory);
    }
    slab(0,29.26,0,width,.1,.13,glass);
    for(let j=0;j<count*3;j++)slab(j*step/3-width/2,29.04,0,.054,.48,.06,glass);
    if(i>=2&&i<=4){
      slab(0,1.55,.09,width,3.22,.19,bronze);
      for(let j=0;j<count;j++){
        const t=(j+.5)*step-width/2;
        slab(t,1.62,.21,step-.13,2.7,.08,glass);
        if(i===3&&j===Math.floor(count/2))slab(t,.54,.27,step-.19,.91,.08,0xba6235);
        if(j%2===0)slab(t-step/2,1.58,.32,.32,3.3,.41,ivory);
      }
      slab(0,2.55,.28,width,.14,.1,bronze);
    }
  }
  for(const x of [5,5.32]){
    box(x,12,-19,.17,16,.17,bronze);
    add(new T.BoxGeometry(.17,1.44,.17).rotateZ(-.54),bronze,x+.36,20.6,-19);
    box(x+.72,26.5,-19,.17,10.6,.17,bronze);
  }
  // Shared hip edges keep the sloping standing-seam canopy continuous.
  const hips=[[-26,-18.2,4.7,-26,-20.7],[-7,-17.9,4.7,-7,-20.7],
    [14.1,-17.9,4.7,15,-20.7],[20.7,-13.9,5.85,24.8,-15],
    [20.7,-3.5,5.85,24.8,-2],[14.1,.9,4.7,15,3.4],[-8,.9,4.7,-8,3.4]];
  function rail(a,b,w,h,c){
    const dir=b.clone().sub(a),mid=a.clone().lerp(b,.5);
    const g=new T.BoxGeometry(w,h,dir.length());
    g.rotateX(-Math.atan2(dir.y,Math.hypot(dir.x,dir.z))).rotateY(Math.atan2(dir.x,dir.z));
    add(g,c,mid.x,mid.y,mid.z);
  }
  box(-10.7,2,-17.5,7.5,5,.8,concrete);
  for(let i=1;i<hips.length;i++){
    const [[a,b,h,c,d],[e,f,k,g,l]]=hips.slice(i-1,i+1);
    const A=new T.Vector3(a,h,b),B=new T.Vector3(e,k,f);
    const C=new T.Vector3(c,3.28,d),D=new T.Vector3(g,3.28,l);
    const roof=new T.BufferGeometry().setFromPoints([A,B,C,C,B,D]);
    roof.computeVertexNormals();
    add(roof,0x494c42,0,0,0);
    rail(C,D,.16,.23,0x383a34);
    const n=Math.ceil(C.distanceTo(D)/.52);
    for(let j=0;j<n;j++)rail(A.clone().lerp(B,j/n),C.clone().lerp(D,j/n),.047,.075,0x34362e);
  }
  for(let i=0;i<5;i++)add(new T.CylinderGeometry(.15,.19,.96,8),metal,24,.43,-14+2.8*i);
  // Solid vertical core and communications mast on the Featherston side.
  box(-5.7,17.35,5.58,6.8,38.7,9.8,concrete);
  for(let k=0;k<8;k++){
    for(const s of [-1,1]){
      box(-5.7+s*2.46,2.21+4.08*k,10.59,.78,2.32,.43,cap);
      box(-5.7+s*2.46,2.21+4.08*k,10.83,.45,1.92,.09,glass);
    }
  }
  box(-5.7,36.8,5.58,7.14,.38,10.1,cap);
  for(const x of [-6.6,-4.8])box(x,39.22,5.58,.14,4.7,.14,metal);
  for(let k=0;k<5;k++)box(-5.7,37.4+k*.87,5.58,1.9,.1,.12,metal);
  for(const s of [-1,1])
    add(new T.CylinderGeometry(.71,.71,.29,12).rotateX(Math.PI/2),joint,-5.7+s*.9,39.67+s*.84,5.92);
  box(.3,29.56,-8.6,22,1.51,10.4,metal);
  for(let i=-2;i<=2;i++){
    box(1+i*3.7,31,-8.6,3.44,1.71,8.9,joint);
    for(const z of [-11.5,-8.6,-5.7])
      add(new T.CylinderGeometry(1.18,1.18,.28,10),glass,1+i*3.7,31.98,z);
  }
  // The taper towards Bunny Street is a planted traffic island.
  for(const [x,z,r] of [[52,-17,3.1],[57,-16,3.15],[62,-18,2.9],[68,-20,2.3],[51,-10,2.45]]){
    add(new T.CylinderGeometry(.16,.31,5.8,7),0x625245,x,2.06,z);
    add(new T.IcosahedronGeometry(r,1).scale(1,1.13,1),0x365740,x,5.62,z);
    add(new T.IcosahedronGeometry(r*.73,1),0x47694c,x-1,6.9,z+.7);
  }
}

function wellingtonStoutShelter(add,box){
  const steel=0x456164;
  box(0,3.15,0,16.2,.15,2.96,0x8ea5a2);
  for(const z of [-1.45,1.45])box(0,3.14,z,16.4,.24,.11,steel);
  for(let i=-4;i<=4;i++){
    const x=i*2;
    box(x,3.24,0,.085,.1,3,steel);
    if(i%2===0){
      box(x,1.32,-1.25,.13,3.64,.13,steel);
      if(i<4)box(x+2,.52,-.72,3.59,.13,.54,0x987052);
    }
  }
}

function quayBunny(add,box){
  const plan=[[-35,30],[-19,38],[-6,10],[24,31],[48,1],[1,-35],[-9,-25]];
  quayElevation(add,plan,-2,22,6,0x405361,0xd1cbbd,4,1.65);
  quayElevation(add,[[-32,29],[-19,35],[-3,2],[24,22],[40,1],[0,-29]],22.3,57,10,0x526a78,0xc4c2ba,3,.95);
  box(3,60,-8,16,6,11,0x808988);
  mcBunny.build(add);
}

// BNZ, Whitmore Street. The rounded prow faces the Ballance Street junction.
// LINZ Wellington City 2025 1 m DSM, BQ31_10000_0204. Roof ~61 m
// NZVD2016, adjoining street ~1.9 m. Heights here are relative to terrain.
const quayBNZRoof=59;
const quayBNZSigns=[
  {text:'bnz',x:-9.1,y:quayBNZRoof-3.2,z:-28.26,yaw:Math.PI,w:4.2,h:2.25,ink:0xffffff},
  {text:'bnz',x:-1.32,y:quayBNZRoof-3.2,z:-19,yaw:Math.atan2(46,-27),w:5,h:2.5,ink:0xffffff},
  {text:'bnz',x:18.72,y:quayBNZRoof-3.2,z:26.75,yaw:Math.PI/4,w:5,h:2.5,ink:0xffffff},
  {text:'bnz',x:5,y:11,z:23.5,yaw:-Math.atan2(16,38),w:5.6,h:2.7,ink:0xffffff}
];
function quayWhitmore(add,box){
  const plan=[[-26,10]];
  for(let i=0;i<=8;i++){
    const t=i/8;
    plan.push([12+20*t-12*t*t,26+8*t-16*t*t]);
  }
  // Round the Whitmore end either side of the narrow sign bay.
  plan.push([-4.65,-24],[-5.8,-25.85],[-6.7,-27.1],[-7.5,-27.8],[-8.1,-28],
    [-11.3,-28],[-12.1,-27.78],[-12.85,-27.05],[-13.65,-24],[-26,6]);
  const frame=0x18354d,white=0xd8deda;
  const inset=scale=>plan.map(([x,z])=>[x*scale,z*scale]);
  wellingtonFootprint(add,inset(.89),-2,7.6,0x223e51);
  wellingtonFootprint(add,inset(.92),4.1,7.6,0x8e999e);
  wellingtonFootprint(add,plan,7.6,quayBNZRoof-.26,0x306698);
  wellingtonFootprint(add,plan,quayBNZRoof-.26,quayBNZRoof,0x94abb7);
  wellingtonFootprint(add,inset(1.045),3.88,4.08,0x879ead);
  wellingtonFootprint(add,plan,7.42,7.74,frame);
  plan.forEach(([x,z],i)=>{
    const [a,b]=plan[(i+1)%plan.length],angle=Math.atan2(z-b,a-x);
    const c=Math.cos(angle),s=Math.sin(angle),w=Math.hypot(a-x,b-z);
    const strip=(u,y,d,width,height,depth,color)=>add(
      new T.BoxGeometry(width,height,depth).rotateY(angle),color,x+c*u+s*d,y,z-s*u+c*d);
    const bays=Math.ceil(w/2.25);
    for(let j=0;j<bays;j++){
      const u=j*w/bays;
      strip(u,(7.6+quayBNZRoof)/2,0,.092,quayBNZRoof-7.6,.18,frame);
      if(w>4||i%2===1){
        strip(u,2.8,-.42,.38,9.6,.54,white);
        strip(u,3.83,.1,.26,.28,2.14,white);
        strip(u,3.55,-.18,.27,.33,1.24,white);
      }
    }
    for(let j=0;j<12;j++)strip(w/2,7.68+(quayBNZRoof-7.6)*j/12,0,w,.12,.2,frame);
  });
  box(-5,quayBNZRoof+.8,3,13,1.6,15,0x687b88);
  for(const {x,y,z,yaw,w} of quayBNZSigns){
    for(const [dx,dy,r] of [[0,.52,.34],[.52,.91,.29],[.97,.49,.32],[.46,.03,.28]]){
      const star=new T.Shape();
      for(let j=0;j<10;j++){
        const radius=j%2?r*.43:r,theta=j*Math.PI/5;
        const u=radius*Math.sin(theta),v=radius*Math.cos(theta);
        if(j)star.lineTo(u,v);else star.moveTo(u,v);
      }
      star.closePath();
      const u=w*.41+dx;
      add(new T.ExtrudeGeometry(star,{depth:.08,bevelEnabled:false}).rotateY(yaw),
        0xffb52c,x+u*Math.cos(yaw),y+dy,z-u*Math.sin(yaw));
    }
  }
}

function quayBluebridge(add,box){
  const navy=0x163d64;
  quayElevation(add,[[-17,8],[17,8],[17,-8],[-17,-8]],-2,5,1,0x456579,navy,3,1.3);
  box(0,5.5,0,35,.45,17,0xe6ebea);
  box(0,3.45,-9,30,.24,3,0x30acbd);
  for(let x=-14;x<=14;x+=7)box(x,1,-10,.22,5,.22,navy);
  box(0,6.35,-8,16,2,.35,navy);
}

// North Kumutoto, the two office frontages and the warehouse at Waterloo Quay.
function queensSiteNine(add,box){
  const {beam,white,steel}=queensKit(add,box);
  const w=8,d=29,levels=4;
  const bronze=0x836450,glass=0x466a74;
  const edge=0xc8c7bd;
  // Recessed shopfronts with an open cross-site passage.
  const gap=1.8;
  for(const s of [-1,1]){
    const z=s*(d+gap)/2;
    box(0,1.8,z,2*w-6,6.4,d-gap,0x283d41);
    for(let i=gap+1;i<d;i+=2.5)box(0,2.5,s*i,2*w-5.8,5,.11,bronze);
    box(0,4.53,z,2*w-2,.21,d-gap,edge);
  }
  const top=5+levels*3.65;
  for(let i=0;i<levels;i++){
    const y=5+3.65*i;
    box(0,y+1.82,0,2*w,3.65,2*d,i%2?glass:0x3e6270);
    box(0,y,0,2*w+.52,.26,2*d+.48,edge);
    for(let j=1-w;j<w;j+=2)box(j,y+1.8,0,.09,3.6,2*d+.23,edge);
    for(const s of [-1,1]){
      box(s*(w+.12),y+.46,0,.19,.63,2*d,edge);
      for(let z=3;z<d;z+=4)box(s*(w+.19),y+1.92,z,.35,3.52,1.38,0xd0c9b8);
    }
  }
  for(let j=1-d;j<d;j+=2)box(0,(top+5)/2,j,2*w+.21,top-5,.085,steel);
  for(const s of [-1,1]){
    const x=s*(w-.6);
    for(let i=-d+2;i<=d;i+=6){
      if(Math.abs(i)<gap)continue;
      box(x,2,i,.38,6,.38,edge);
      box(x+s*.94,(top+5)/2,i,.33,top-5,.22,white);
    }
    for(let i=0;i<8;i++)box(x+s*.89,6+i*1.35,-10,.29,.19,32,bronze);
  }
  box(0,top,0,2*w+1,.55,2*d+1,white);
  box(0,top+.9,0,w,1.46,d,edge);
  for(let i=-2;i<=2;i++)box(0,top+1.73,i*d/5,w-.4,.18,1.5,0x929ba0);
}

// PwC Centre: the upper two floors span both podiums and project over Whitmore Plaza.
function queensSiteTen(add,box){
  const {beam}=queensKit(add,box);
  const frame=0x23394e,edge=0x8296a2,soffit=0x28272b,bronze=0x885741;
  const blue=[0x326197,0x35699e,0x3c71a5,0x39689a,0x386ca2];
  // Deep reveal beneath the gantry and the open lane between the lower blocks.
  for(const [start,end] of [[-48,-5],[4,37]]){
    const z=(start+end)/2,d=end-start;
    box(0,1.54,z,15,6.4,d,0x223441);
    box(0,9.29,z,20,9.14,d,0x294968);
    for(const s of [-1,1]){
      for(let t=start+1;t<end;t+=2){
        box(s*10.06,9.3,t,.14,9,.09,frame);
        box(s*7.61,2.3,t,.16,4.8,.12,bronze);
      }
      for(let t=start+2;t<end;t+=6){
        box(s*10.39,7.1,t,.53,14.2,.48,bronze);
        beam([s*10.39,3.25,t],[s*12.7,5.12,t],.16,edge);
      }
    }
    for(const y of [4.8,9.25,13.68])box(0,y,z,20.48,.34,d+.14,frame);
    box(0,5,z,25.8,.23,d,soffit);
  }
  // Projecting, off-centre glass bay and the recessed restaurant below it.
  box(-3.6,1.65,39.6,8.2,5.76,5.3,0x182a35);
  box(-3.6,9.24,40.6,9.8,9.2,7.3,0x264d78);
  for(let i=0;i<=6;i++){
    const x=-8.5+i*9.8/6;
    box(x,9.27,44.32,.086,9.14,.16,frame);
    box(-7.7+i*8.2/6,2.27,42.3,.1,4.54,.17,bronze);
  }
  for(const y of [5.8,7.72,9.2,11.5,13.15])
    box(-3.6,y,44.34,9.9,y===9.2?.42:.085,.17,frame);
  for(const x of [-8.58,1.38])box(x,9.2,40.6,.2,9.1,7.55,bronze);
  box(-3.6,4.64,41,10.7,.35,8.9,soffit);
  for(let i=0;i<8;i++)add(new T.SphereGeometry(.105,7,5),0xffb354,-7.1+i,4.32,43.7);
  for(let i=0;i<4;i++)box(-3.6,.69-i*.16,42.64+i*.44,7.9,1.2,.46,0xa69e91);
  for(const x of [4.9,9.6])box(x,6.54,39,.61,14.7,.61,soffit);

  // Whitmore Street wharf gates, opening towards the ferry landing.
  for(let i=0;i<=5;i++){
    const z=48+i*3.3;
    box(1,1.28,z,.38,3.5,.38,frame);
    box(1,3.04,z,.53,.18,.53,frame);
    add(new T.SphereGeometry(.19,8,6),frame,1,3.34,z);
    if(i===5||i===3)continue;
    box(1,.12,z+1.65,.48,.94,3.3,0xb4ab97);
    for(const y of [.73,2.47])box(1,y,z+1.65,.08,.08,3.3,frame);
    for(let j=1;j<15;j++){
      const t=z+j*.22;
      box(1,1.62,t,.045,2.11,.045,frame);
      add(new T.ConeGeometry(.073,.2,5),frame,1,2.76,t);
    }
  }
  // The south portal is sixteen narrow bays wide. Slender trusses sit behind the mullions.
  box(0,13.97,1,28,.49,104,soffit);
  box(0,23.48,1,28.16,.24,104.16,edge);
  box(0,23.97,-4,16,1,73,0x657380);
  for(const s of [-1,1]){
    const z=1+s*51.9;
    for(let floor=0;floor<2;floor++){
      const y=16.48+floor*4.58;
      for(let i=0;i<16;i++){
        box(-13.125+1.75*i,y,z,1.75,4.58,.15,blue[(i*3+floor)%5]);
      }
      for(let k=0;k<52;k++)
        box(13.89*s,y,-50+k*2,.16,4.58,2,blue[(k+floor*2)%5]);
    }
    for(let i=0;i<16;i+=4){
      const x=-14+i*1.75;
      for(const d of [-1,1])beam([x+3.5,14.28,z+s*.106],[x+3.5+d*3.36,23.25,z+s*.106],.088,0x5281ac);
    }
    for(let i=0;i<=16;i++)box(-14+1.75*i,18.76,z+s*.17,.083,9.35,.14,frame);
    for(let i=0;i<=52;i++)box(s*14.03,18.76,-51+i*2,.14,9.35,.09,frame);
    for(const y of [14.2,18.77,23.35]){
      box(0,y,z+s*.22,28.23,.13,.21,y===18.77?frame:edge);
      box(s*14.09,y,1,.21,.13,104,y===18.77?frame:edge);
    }
  }
  for(const [x,y,c] of [[-10.1,21.84,0xf37c25],[-9.06,22.12,0xdf3526]]){
    box(x,y,53.38,1.14,.29,.26,c);
    box(-14.36,y,24.2-x,.26,.29,1.14,c);
  }
}

function queensShed21(add,box){
  const {pane,white,beam}=queensKit(add,box);
  const brick=0xa65b43,trim=0x824532,glass=0x293a43;
  box(0,7,0,26,17,76,brick);
  for(const [y,h,t] of [[.45,.9,.14],[4.36,.18,.23],[10.86,.16,.16],[14.32,.32,.35],[14.68,.14,.24],[15.52,.19,.23]])
    box(0,y,0,26+2*t,h,76+2*t,trim);
  // Repeated south-light roof behind the high brick parapet.
  for(let i=0;i<10;i++){
    const z=-34.2+i*7.6;
    add(new T.BoxGeometry(25.7,.18,7.87).rotateX(-.26),0x878d90,0,16.52,z);
    box(0,16.5,z+3.74,25.6,2,.14,glass);
    for(let j=-12;j<=12;j+=2)box(j,16.5,z+3.84,.08,2,.09,white);
  }
  // Local u runs along a facade, t measures relief from the wall.
  function bay(side,s,center,door){
    const point=(u,y,t)=>side?[s*(13+t),y,center+u]:[center+u,y,s*(38+t)];
    const panel=(u,y,t,w,h,d,c)=>box(...point(u,y,t),side?d:w,h,side?w:d,c);
    panel(-2.45,8,.11,.45,15.8,.28,brick);
    panel(-2.45,15.77,.12,.62,.15,.36,trim);
    panel(-2.45,13.62,.27,.23,.23,.06,0xd1b593);
    if(door){
      panel(0,1.66,.05,3.38,3.5,.16,0x666361);
      panel(0,1.52,.16,3,3.1,.1,0x342d2b);
    }else for(const u of [-.94,0,.94])panel(u,2.51,.04,.54,2.77,.1,0x482d27);
    pane(...point(0,12.42,.07),2.92,2.05,side,s);
    panel(0,5.28,.13,3.22,.16,.36,trim);
    panel(0,7,.06,2.8,3.34,.14,glass);
    for(let j=0;j<14;j++){
      const u=(j-6.5)*.2,h=Math.sqrt(1.96-u*u);
      panel(u,8.67+h/2,.06,.201,h,.14,glass);
      const arc=k=>point(1.44*Math.cos(k*Math.PI/14),8.67+1.44*Math.sin(k*Math.PI/14),.18);
      beam(arc(j),arc(j+1),.118,0xc47755);
    }
    for(let j=-3;j<=3;j++){
      const u=j*.46,h=3.34+Math.sqrt(1.96-u*u);
      panel(u,5.33+h/2,.17,j%3?.055:.115,h,.08,white);
    }
    for(const y of [5.36,6.68,7.92,8.66,9.31])panel(0,y,.19,y>9?2.48:2.82,y===8.66?.14:.065,.08,white);
    panel(0,10.12,.2,.24,.28,.16,0xdcc3a6);
  }
  for(const s of [-1,1]){
    for(let i=-7;i<=7;i++)bay(true,s,i*5,i%3===0);
    for(let i=-2;i<=2;i++)bay(false,s,i*5,i===0);
  }
  // Faceted stair turret at the station end.
  const x=-12.15,z=-38.3;
  add(new T.CylinderGeometry(2.65,2.65,14.4,8).rotateY(Math.PI/8),brick,x,6.4,z);
  for(const y of [4.33,9,13.58])add(new T.CylinderGeometry(2.8,2.8,.24,8).rotateY(Math.PI/8),trim,x,y,z);
  add(new T.ConeGeometry(3,1.5,8).rotateY(Math.PI/8),0x604943,x,14.4,z);
  for(const a of [Math.PI,Math.PI*1.25,Math.PI*1.5]){
    function strip(u,y,d,w,h,c){
      add(new T.BoxGeometry(w,h,.09).rotateY(a),c,x+d*Math.sin(a)+u*Math.cos(a),y,z+d*Math.cos(a)-u*Math.sin(a));
    }
    for(const y of [6.7,11.3]){
      strip(0,y,2.47,1,2.95,white);
      strip(0,y,2.54,.78,2.75,glass);
      strip(0,y,2.6,.065,2.78,white);
      for(const v of [-.7,0,.7])strip(0,y+v,2.61,.8,.06,white);
    }
  }
}

function queensEastbourne(add,box){
  const {pane,white,beam}=queensKit(add,box);
  const gold=0xcf9d52,tile=0x645044;
  // Passenger passage through the west end of the timber building.
  box(0,5,0,18,3.4,7,gold);
  for(const [x,w] of [[-8,2],[2.5,13]]){
    box(x,1.1,0,w,4.6,7,gold);
    box(x,.25,0,w+.1,.5,7.1,0x716958);
  }
  for(const s of [-1,1]){
    for(const x of [-7.6,-5,-1.6,1.6,5,7.6]){
      pane(x,5.03,s*3.55,1.21,1.82);
      if(x>-4)pane(x,1.96,s*3.55,1.18,1.75);
    }
    for(const z of [-2,0,2])pane(9.04*s,5,z,1.23,1.84,true);
    box(s*9.04,1.47,0,.14,2.94,1.42,white);
    box(s*9.13,1.42,0,.1,2.84,1.19,0x473f36);
    for(let i=1;i<16;i++)box(0,3.35+i*.2,s*3.51,18,.024,.035,0xb78748);
    for(const x of [-9,9])box(x,3.36,s*3.5,.15,6.72,.16,white);
  }
  box(0,3.31,0,18.3,.16,7.28,tile);
  box(0,6.67,0,19,.22,8,white);
  for(let i=0;i<14;i++)box(0,6.81+i*.122,0,19-i*.56,.14,8-i*.56,tile);
  for(const x of [-5.6,5.6]){
    add(new T.CylinderGeometry(.28,3.15,1.66,4).rotateY(Math.PI/4),tile,x,7.88,2);
    beam([x,8.74,2],[x,8.74,2.42],.09,tile);
  }
}

// Three parallel roof ridges on the north side of the Queens Wharf sails.
// The south arcade belongs to the existing sail court assembly.
function queensExchange(add,box){
  const {white,steel,glass,beam,roof,pane}=queensKit(add,box);
  const zinc=0xaeb7bd,ink=0x1e323c;
  for(const x of [-18,0,18]){
    const eave=x?9.3:12.5;
    box(x,eave/2-1,0,18,eave+2,72,zinc);
    roof(x,eave,0,18,72,x?3:3.65,steel);
    const front=-36.06;
    box(x,4.45,front,17.9,8.9,.14,glass);
    for(let k=-4;k<=4;k++)box(x+k*2,4.4,-36.2,.1,8.85,.15,steel);
    for(const y of [3.6,4.3,8.5])box(x,y,-36.28,18,.32,.29,white);
    box(x,3.75,-37,18,.23,2.36,steel);
    for(const s of [-1,1]){
      beam([x,eave+(x?3:3.65),-36.55],[x+s*9,eave,-36.55],.16,white);
      box(x+s*8.7,eave/2,-36.4,.44,eave,.46,white);
    }
    for(const z of [-25,-9,7,23])box(x-2,eave+2.99,z,1.64,.85,2.4,white);
  }
  // Glazed retail bays, continuous upper cladding and covered pedestrian edges.
  for(const s of [-1,1]){
    for(let j=0;j<12;j++){
      const z=-33+j*6;
      pane(s*27.06,2,z,5.72,3.34,true);
      pane(s*27.06,6.32,z,5.72,2.56,true);
      box(s*28.86,1.89,z-2.9,.23,4.6,.23,steel);
      box(s*27.15,8.28,z,.31,1.52,5.85,white);
    }
    box(s*28,4,0,3.4,.29,72,steel);
    box(s*27.12,4.44,0,.29,.55,72,zinc);
  }
  // Low white return at the car park, separate from the three pitched sheds.
  box(-7,3.65,-40.7,16,10,9.4,white);
  box(-7,8.74,-40.7,16.6,.33,10,steel);
  box(-7,9.11,-40.7,10,.52,4.5,glass);
  box(-7,4,-45.48,15.65,3.85,.2,steel);
  box(-7,2.45,-45.6,15.9,3.1,.18,ink);
  for(const x of [-14.6,-10,-4,-.4])box(x,3.22,-45.82,.32,6.9,.36,zinc);
  box(-15.31,4,-40.7,.62,7.8,9.5,steel);
  for(let i=0;i<6;i++)box(-15.66,4.1,-44.6+i*1.56,.17,5.3,1.36,glass);
  box(5,4.46,-36.64,8,5.87,.37,white);
  for(let i=0;i<6;i++)box(4.7,2.61+i*.69,-36.87,6.8-i*.45,.14,.07,steel);
}

// Lady Elizabeth Lane. Piers follow the angle of the existing access road.
// The small openings carry the fence, the broad centre stays open to traffic.
const queensGatePosts=[-11,-8,-4,4,8,12];
function queensGate(add,box){
  const {beam}=queensKit(add,box);
  const iron=0x303b40,stone=0x717675;
  for(const z of queensGatePosts){
    const h=Math.abs(z)===4?4.6:3.55;
    box(0,h/2-.45,z,.74,h+.9,.74,stone);
    for(const [y,w] of [[.3,1.12],[h-.31,.87],[h,.99]])box(0,y,z,w,.25,w,iron);
    add(new T.SphereGeometry(.31,12,9),iron,0,h+.39,z);
  }
  for(const [a,b] of [[-11,-8],[-8,-4],[4,8],[8,12]]){
    for(const y of [.25,1.94,2.18])box(0,y,(a+b)/2,.095,.085,b-a,iron);
    for(let z=a+.5;z<b-.43;z+=.22){
      box(0,1.25,z,.048,2.1,.048,iron);
      add(new T.ConeGeometry(.072,.19,5),iron,0,2.37,z);
    }
  }
  for(const z of [-3.95,3.95]){
    for(const y of [.31,2])beam([0,y,z],[3.71,y,z],.044,iron);
    for(let i=1;i<=16;i++)box(i*.23,1.16,z,.05,1.98,.05,iron);
  }
}
function queensGateContact(origin,yaw,base){
  const parts=queensGatePosts.map(z=>({kind:'wall',x:0,z,w:.8,d:1,y:1.9,h:3.8,slope:0}));
  for(const side of [-1,1]){
    parts.push({kind:'wall',x:0,z:side*7.6,w:.12,d:7.2,h:2,y:1,slope:0},
      {kind:'wall',x:1.8,z:side*3.95,w:3.6,d:.12,h:2,y:1,slope:0});
  }
  return wellingtonGarageContact(origin,yaw,base,parts,0);
}
function queensGatePaving(strip){
  for(const side of [-1,1]){
    const a=side<0?-11:2.42,b=side<0?-2.42:12;
    strip(-2.5,6,a,b,0xa9836b);
    strip(6,10,a,b,0xa59886);
    strip(-2.5,10,side<0?b-.39:a,side<0?b:a+.39,0xd0c8ba,.018);
  }
}
function queensExchangePaving(strip){
  strip(-34,-26,-35,35,0x9d705d);
  strip(26,30,-36,35,0x9c806a);
  for(let i=-34;i<35;i+=5)strip(-34,-26,i,i+.22,0xc5ac99,.016);
  strip(-27,26,-39,-36,0xb2aa98);
  strip(-26,25,-46,-39,0x989c95);
  for(let i=2;i<24;i+=2.65)strip(i,i+.1,-44,-39,0xe6dfcd,.014);
}

// North Kumutoto boardwalk, Wellington metres. Both rails and tyre support
// use the same segment ends. The final wide span returns to the stone quay.
const kumutotoSpans=[
  [239,-330,244,-356,6],[244,-356,261,-395,6],
  [261,-395,257,-430,5.6],[257,-430,249,-479,9.6]
];
const kumutotoApron=[[247,-491],[260,-499],[256,-488],[254,-477],[244,-477],
  [237,-462],[244,-423],[231,-415],[215,-423],[230,-462],[236,-475]];
function kumutotoInside(x,z){
  let inside=false;
  for(let i=0,j=kumutotoApron.length-1;i<kumutotoApron.length;j=i++){
    const [u,v]=kumutotoApron[i],[a,b]=kumutotoApron[j];
    if((v>z)!==(b>z)&&x<u+(z-v)*(a-u)/(b-v))inside=!inside;
  }
  return inside;
}
function kumutotoBed(mesh){
  const bed=waterfrontBed(mesh,(u,v)=>{
    const x=u+250,z=v-430;
    if(kumutotoInside(x,z))return -.18;
    // Reopen the tidal channel below the bridges, leaving the street intact.
    if(z>=-477&&z< -422&&x>236+(z+477)*.16&&x<264)return -2.3;
    return Infinity;
  });
  bed.clearLamp=(x,z)=>{
    const dx=x-mesh.position.x,dz=z-mesh.position.z,c=Math.cos(mesh.rotation.y),s=Math.sin(mesh.rotation.y);
    const u=dx*c-dz*s+250,v=dx*s+dz*c-430;
    return kumutotoInside(u,v)||kumutotoSpans.some(([a,b,l,r,w])=>{
      const t=((u-a)*(l-a)+(v-b)*(r-b))/((l-a)**2+(r-b)**2);
      return t>=0&&t<=1&&Math.hypot(u-a-t*(l-a),v-b-t*(r-b))<w/2+.45;
    });
  };
  return bed;
}
function kumutotoContact(origin,yaw,base){
  const c=Math.cos(yaw),s=Math.sin(yaw),obstacles=[];
  const spans=kumutotoSpans.map(([a,b,x,z,w])=>{
    const dx=x-a,dz=z-b,l=Math.hypot(dx,dz);
    for(const k of [-1,1]){
      const offset=k*(w/2-.16);
      const u=a+dx/2+offset*dz/l-250,v=b+dz/2-offset*dx/l+430;
      obstacles.push({x:origin.x+c*u+s*v,z:origin.z+c*v-s*u,y:base+.48,label:'Kumutoto',r:.08,
        rail:{x:(c*dx+s*dz)/2,y:0,z:(c*dz-s*dx)/2,height:1.08}});
    }
    return {a,b,dx,dz,w,l};
  });
  function near(x,z,pad=0){return Math.abs(x-origin.x)<55+pad&&Math.abs(z-origin.z)<110+pad}
  function height(x,z,ref){
    if(!near(x,z)||ref==null||ref<base-.4)return -Infinity;
    const dx=x-origin.x,dz=z-origin.z,u=250+c*dx-s*dz,v=-430+s*dx+c*dz;
    for(const {a,b,dx,dz,w,l} of spans){
      const t=((u-a)*dx+(v-b)*dz)/l;
      if(t>=-.1&&t<=l+.1&&Math.abs((u-a)*dz-(v-b)*dx)<=w*l/2)return base+.48;
    }
    const along=(u-249)*Math.sin(.162)+(v+479)*Math.cos(.162);
    const across=(u-249)*Math.cos(.162)-(v+479)*Math.sin(.162);
    if(Math.abs(across)<=4.8&&along>=-6&&along<=0)return base+.48+along*.04;
    if(kumutotoInside(u,v))return base+.24;
    return -Infinity;
  }
  return {height,near,obstacles,cameraDistance:(anchor,offset,length)=>length};
}

function queensKumutoto(add,box){
  const {beam,steel,white}=queensKit(add,box);
  const wood=0xa47a54,iron=0x47443e;
  // Surveyed in the city frame. Keep the water gap beneath the timber spans.
  function plank(a,b,width,y,depth,c){
    const dx=b[0]-a[0],dz=b[1]-a[1];
    add(new T.BoxGeometry(width,depth,Math.hypot(dx,dz)+.04).rotateY(Math.atan2(dx,dz)),
      c,(a[0]+b[0])/2-250,y-depth/2,(a[1]+b[1])/2+430);
  }
  function walk(a,b,w){
    const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);
    const pt=(t,s,y)=>[a[0]+t*dx+s*dz/l-250,y,a[1]+t*dz-s*dx/l+430];
    plank(a,b,w,.48,.49,wood);
    const n=Math.ceil(l/3);
    for(const s of [-1,1]){
      const offset=s*(w/2-.16);
      for(const y of [.96,1.54])beam(pt(0,offset,y),pt(1,offset,y),.044,steel);
      for(let i=0;i<=n;i++){
        const t=i/n;
        beam(pt(t,offset,.35),pt(t,offset,1.55),.061,steel);
        if(i%2===0)beam(pt(t,offset,-2.8),pt(t,offset,.36),.23,iron);
        if(s===1)beam(pt(t,-offset,.49),pt(t,offset,.49),.018,iron);
      }
    }
  }
  for(const [x,z,u,v,w] of kumutotoSpans){
    walk([x,z],[u,v],w);
    const n=Math.ceil(Math.hypot(u-x,v-z)/13);
    for(let i=0;i<n;i++){
      const t=(i+.5)/n,l=Math.hypot(u-x,v-z);
      const X=x+t*(u-x)+(v-z)/l*(w/2-.3)-250,Z=z+t*(v-z)-(u-x)/l*(w/2-.3)+430;
      beam([X,.37,Z],[X,5.88,Z],.081,iron);
      add(new T.CylinderGeometry(.29,.17,.39,8),0xffeba9,X,5.93,Z);
      add(new T.ConeGeometry(.43,.35,8),iron,X,6.3,Z);
    }
  }
  for(const [x,z] of kumutotoSpans.slice(1)){
    add(new T.CylinderGeometry(3.22,3.22,.53,12),wood,x-250,.215,z+430);
  }
  // Replace the sloping satellite edge with a faced seawall and a flush approach.
  wellingtonFootprint(add,kumutotoApron.map(([x,z])=>[x-250,z+430]),-2.7,.24,0xb8b1a0);
  for(let i=1;i<=6;i++){
    const a=kumutotoApron[i],b=kumutotoApron[i+1];
    plank(a,b,.49,.275,2.9,0x777873);
    plank(a,b,.64,.315,.15,0xd3cdbd);
    const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/3);
    for(let j=0;j<n;j++)box(a[0]+(b[0]-a[0])*j/n-250,-1,a[1]+(b[1]-a[1])*j/n+430,.52,2.5,.52,iron);
  }
  const ramp=new T.BoxGeometry(9.6,.25,6.1),pos=ramp.attributes.position;
  for(let i=0;i<pos.count;i++)pos.setY(i,pos.getY(i)+.04*pos.getZ(i));
  ramp.computeVertexNormals();
  add(ramp.rotateY(.162),wood,-1.48,.235,-51.95);
  for(const x of [-5.8,2.84]){
    add(new T.CylinderGeometry(.21,.21,.65,9),iron,x,.64,-51);
    box(x,1,-51,.69,.14,.34,iron);
  }
  for(const [x,z] of [[237,-457],[238,-451],[239,-446]]){
    const pierX=249+(z+479)*8/49;
    plank([x,z],[pierX-4.37,z],2.2,.46,.31,wood);
  }
  // Paved landing at the north end of the heritage sheds.
  const slab=(points,y,c)=>wellingtonFootprint(add,points.map(([x,z])=>[x-250,z+430]),-2.5,y,c);
  slab([[225,-422],[237,-455],[241,-454],[246,-425],[251,-416],[235,-415]],.4,0xb2aa97);
  slab([[231,-422],[239,-451],[241,-453],[244,-435],[246,-422]],.49,wood);
  for(let i=0;i<6;i++){
    plank([230+i*1.15,-421],[239+i*1.3,-451],.1,.51,.04,0x806149);
    plank([246+i*.65,-424],[242.5+i*.65,-444],.66,.47-i*.17,.84,wood);
  }
  for(let i=0;i<20;i++){
    plank([232+i*.68,-423],[239+i*.12,-450],.045,.51,.025,0x715741);
  }
  for(const [x,z] of [[232,-426],[235,-434],[238,-442]]){
    plank([x,z],[x+1,z-3],1.2,.95,.62,0x8f887b);
    for(let j=0;j<4;j++)add(new T.IcosahedronGeometry(.58,0),j%2?0x778641:0x546439,x-250+j*.32,1.13,z+430-j*.92);
  }
  // Folded timber shelter with an open slatted roof and communal table.
  for(let i=0;i<=36;i++){
    const z=-20+i*.44,x=-13.5-.26*z;
    const h=4.9+Math.abs(i-17)*.105;
    if(i<36){
      const next=x-.26*.44,nh=4.9+Math.abs(i-16)*.105;
      for(const [dx,y,ny] of [[-3.7,h,nh],[0,4.35,4.35],[3.9,9.1-h/1.55,9.1-nh/1.55]])
        beam([x+dx,y,z],[next+dx,ny,z+.44],.097,iron);
    }
    beam([x-3.7,h,z],[x,4.35,z],.133,wood);
    beam([x,4.35,z],[x+3.9,9.1-h/1.55,z],.133,wood);
    if(i%6===0){
      beam([x-3,.43,z],[x-3.7,h,z],.135,iron);
      beam([x+3,.43,z],[x+3.9,9.1-h/1.55,z],.135,iron);
    }
  }
  plank([241,-450],[238,-437],1.24,1.45,.17,wood);
  for(const s of [-1,1]){
    plank([241+s,-450],[238+s,-437],.45,1,.14,wood);
    for(let i=0;i<4;i++)box(-9+s*.68-i,.87,-19+i*4,.18,1,.29,iron);
  }
  for(let i=0;i<6;i++)plank([243+i*.65,-421],[244+i*.65,-418],.52,.89,.4,wood);
  // Start outside the terminal and berth on the harbour side of the pier.
  const heading=Math.atan2(11,48),sin=Math.sin(heading),cos=Math.cos(heading);
  const berth=(along,across,y)=>[36+along*sin+across*cos,y,-48+along*cos-across*sin];
  plank([286-36*sin,-478-36*cos],[286,-478],9,.43,2.4,0x958c7a);
  for(let i=0;i<=8;i++)for(const d of [-1,1]){
    box(...berth(-4.5*i,d*4.24,-.52),.48,2.46,.54,iron);
    if(i%2===0)add(new T.CylinderGeometry(.32,.18,.39,8),0xd2a041,...berth(-4.5*i,d*3.84,.63));
  }
  for(const t of [-27,-9]){
    const at=(y,d=0)=>berth(t+d,10,y);
    add(new T.CylinderGeometry(1,.78,1.18,10).scale(2.45,1,7.8).rotateY(heading),0x305768,...at(-1.43));
    for(const [w,h,l,y,c] of [[3.95,.31,10,-.73,white],[3.22,1.42,6,.06,white],[3.31,.61,6.13,.27,steel]])
      add(new T.BoxGeometry(w,h,l).rotateY(heading),c,...at(y));
    beam(at(-.46,3),at(9,3),.057,white);
    beam(at(8.9,3),at(-.51,-6),.024);
  }
}

function queensKong(add,box){
  const {white,glass,pane,beam,steel}=queensKit(add,box);
  box(10,10.7,0,21,14.2,46,glass);
  box(7,1,0,15,6,45,0x243944);
  for(let i=-20;i<=20;i+=5)box(17.4,1.3,i,.59,5.7,.59,steel);
  for(let i=0;i<6;i++){
    const slope=i%2===0?1:-1;
    add(new T.BoxGeometry(22,.39,7.94).rotateX(slope*.18),white,10,18.52,-19.375+i*7.75);
  }
  box(-7,7.9,10,14,18,25,glass);
  for(const y of [4,8,12,16]){
    box(10,y,0,21.7,.61,46.7,white);
    box(-7,y,10,14.3,.61,25.7,white);
    if(y>4)for(let i=-5;i<=5;i++)pane(20.55,y-1.86,i*4,3.91,3.06,true);
  }
  for(let i=-4;i<=4;i++)pane(-.61,2,-12+i*2.23,2.15,3.8,true);
  for(const z of [-20,-10,0,10,20]){
    box(18,1.32,z,.46,5,.46,steel);
    box(19.4,3.58,z,5.6,.25,.28,steel);
  }
  for(let i=0;i<6;i++)box(21.28,16.72,-19.375+i*7.75,.17,1.41,7.6,0x385968);
  const at=(a,y,r)=>[-11+Math.cos(a)*r,y,8+Math.sin(a)*r];
  add(new T.CylinderGeometry(8,8,19,28),glass,-11,8.5,8);
  for(let k=0;k<14;k++){
    const a=Math.PI*(.5+k/14),b=a+Math.PI/14;
    beam(at(a,0,8.2),at(a,18,8.2),.11);
    for(let i=0;i<24;i++)beam(at(a,4+i*.51,8.46),at(b,4+i*.51,8.46),.115,0x554237);
    beam(at(a,18,8.5),at(b,18,8.5),.4,white);
  }
  for(const z of [-18,-11,-4]){
    box(-9,.58,z,4,.85,1,0xbcbab0);
    for(const d of [-1,0,1])add(new T.IcosahedronGeometry(.56,0),0x63834a,-9+d,1.14,z);
  }
  for(let i=-10;i<=10;i++)box(-.6,10,i*2,.18,12,.08,0x202f3d);
  box(-2,3.91,-12,3,.23,21,0x243239);
  for(let i=-4;i<=4;i++)add(new T.SphereGeometry(.24,8,5),0xffcd76,-2,3.58,-12+i*2);
  for(const y of [2,6,10,14])pane(10,y,23.11,17.5,3.1,false,1);
}

function queensBoard(add,box){
  const {pane,white,beam}=queensKit(add,box);
  const wall=0xa45d46,h=16,d=68,w=13;
  box(0,h/2-1,0,w,h+2,d,wall);
  for(const y of [1,4.8,h-3.7,h,h+.6])box(0,y,0,w+.6,.4,d+.6,y===1?0x264537:white);
  for(const side of [-1,1]){
    const x=side*(w/2+.06);
    for(let i=0;i<d/4-1;i++){
      const z=-d/2+3.8+4*i;
      box(x,h/2,z-1.9,.44,h,.39,white);
      pane(x,2.6,z,1.86,2.63,true);
      pane(x,8.44,z,2.41,5.81,true);
      pane(x,14,z,1.61,2.4,true);
      for(let j=0;j<8;j++){
        const point=k=>[x+side*.12,3.6+Math.sin(k*Math.PI/8),z+Math.cos(k*Math.PI/8)];
        beam(point(j),point(j+1),.135,white);
      }
    }
    for(let i=-2;i<=2;i++){
      pane(i*2.42,2.64,side*(d/2+.07),1.84,3.45);
      pane(i*2.42,8.4,side*(d/2+.07),1.83,6);
      pane(i*2.42,14,side*(d/2+.07),1.6,2.21);
    }
  }
  for(const d of [-1,1]){
    for(const x of [-5.9,-3.65,-1.22,1.22,3.65,5.9])
      box(x,8.2,34.36*d,.3,16.35,.42,white);
    for(const y of [4.7,11.9,15.94])box(0,y,34.29*d,13.4,.49,.62,white);
    for(let i=0;i<8;i++)box(d*6.68,.99+i*.46,0,.18,.39,67,white);
  }
  for(const z of [-33,33]){
    add(new T.CylinderGeometry(3,3,17,20),white,3.5,8.5,z);
    for(const y of [5,12,16.6])add(new T.CylinderGeometry(3.25,3.25,.45,20),white,3.5,y,z);
    add(new T.SphereGeometry(2.47,16,8),0x93604b,3.5,17,z);
    for(const y of [8,14])pane(3.5,y,z+Math.sign(z)*3.01,1.44,2.35);
  }
}

// Bond Store. Local +Z is the short elevation beside the fenced service court.
function queensMuseum(add,box){
  const {beam}=queensKit(add,box);
  const wall=0x74869e,trim=0xc4d0da,slate=0x4b586c,glass=0x30475a,
    recess=0x45576c,iron=0x30383e,red=0xa44537;
  box(0,4.26,0,17,11.52,54,wall);
  for(const [y,h,projection] of [[.44,1.8,.1],[1.4,.15,.18],[4.68,.13,.19],
    [4.94,.27,.3],[5.19,.09,.18],[9.48,.18,.2],[9.82,.38,.29],[10.1,.14,.46]])
    box(0,y,0,17+2*projection,h,54+2*projection,trim);
  for(const y of [.35,.68,1.01])box(0,y,0,17.23,.025,54.23,wall);

  // The mansard has the same setback on the long and short elevations.
  const roof=new T.BoxGeometry(17.58,3.49,54.58),p=roof.attributes.position;
  for(let i=0;i<p.count;i++)if(p.getY(i)>0){
    p.setX(i,p.getX(i)-Math.sign(p.getX(i))*2.34);
    p.setZ(i,p.getZ(i)-Math.sign(p.getZ(i))*2.34);
  }
  roof.computeVertexNormals();
  add(roof,slate,0,11.91,0);
  box(0,13.71,0,13.16,.16,50.12,0x74818b);

  for(const end of [true,false])for(const s of [-1,1]){
    const face=end?27:8.5;
    const point=(u,y,t)=>end?[u,y,s*(face+t)]:[s*(face+t),y,u];
    const panel=(u,y,t,w,h,d,c)=>box(...point(u,y,t),end?w:d,h,end?d:w,c);
    function sash(u,y,w,h,t=0){
      panel(u,y,t+.06,w+.3,h+.32,.15,recess);
      panel(u,y,t+.15,w+.18,h+.2,.13,trim);
      panel(u,y,t+.23,w,h,.06,glass);
      panel(u,y+h*.09,t+.27,w,.075,.07,trim);
      panel(u,y-h/2-.1,t+.22,w+.42,.12,.32,trim);
    }
    function doorway(u){
      panel(u,1.68,.13,2.6,3.64,.24,red);
      for(let i=-6;i<=6;i++)panel(u+i*.19,1.7,.27,.023,3.4,.03,0x73342e);
      for(const d of [-1,1])panel(u+d*1.4,1.69,.21,.25,3.68,.42,trim);
      const arch=i=>3.42+.57*Math.sin(Math.PI*i/14);
      for(let i=0;i<14;i++){
        const x=u-1.4+.2*i;
        panel(x+.1,3.35+(arch(i)+arch(i+1)-6.7)/4,.13,.21,(arch(i)+arch(i+1))/2-3.35,.24,red);
        beam(point(x,arch(i),.24),point(x+.2,arch(i+1),.24),.16,trim);
      }
    }
    const step=end?5.48:6;
    for(let i=end?-1:-4;i<=(end?1:4);i++){
      const u=i*step;
      panel(u-step/2,5.46,.12,.29,7.93,.24,trim);
      if((!end&&i%3===0)||(end&&s<0&&i===0))doorway(u);
      else{
        const n=end&&i===0?1:2;
        for(let k=0;k<n;k++)sash(u+(k-(n-1)/2)*1.67,2.93,1.02,1.81);
      }
      if(end&&i===0)sash(u,7.33,1.14,3.14);
      else for(const offset of [-1.31,0,1.31])sash(u+offset,7.33,.91,3.14);
      // Projecting dormer box, slate cheeks and triangular pediment.
      panel(u,11.44,-.99,1.96,2.56,2.37,slate);
      sash(u,11.5,1.26,2.12,.2);
      for(const d of [-1,1]){
        beam(point(u+d*1.16,12.7,.34),point(u,13.26,.34),.088,trim);
        beam(point(u+d*1.16,12.7,.34),point(u+d*1.16,12.7,-1.7),.09,slate);
        const g=new T.BoxGeometry(1.34,.16,2.27).rotateZ(-d*.45);
        if(!end)g.rotateY(-Math.PI/2);
        add(g,slate,...point(u+d*.56,12.95,-.83));
      }
      panel(u,12.7,.26,2.34,.13,.31,trim);
    }
    panel((end?1.5:4.5)*step,5.46,.12,.29,7.93,.24,trim);
  }
  for(const z of [-22,0,22]){
    box(0,14.01,z,3,.58,2.1,trim);
    beam([0,14.2,z],[0,16.33,z],.043,iron);
  }
  // Finial-topped piers and wrought iron panels along Jervois Quay.
  const x=-7.84;
  for(let i=0;i<=6;i++){
    const z=27.4+i*4;
    box(x,1.16,z,.39,3.35,.39,iron);
    box(x,2.87,z,.56,.16,.56,0x5b5c58);
    add(new T.CylinderGeometry(.11,.27,.27,4).rotateY(Math.PI/4),iron,x,3.06,z);
    add(new T.SphereGeometry(.145,8,6),iron,x,3.32,z);
    if(i===6)break;
    for(const y of [.22,2.07,2.48])box(x,y,z+2,.08,.075,4,iron);
    for(let j=1;j<16;j++){
      const t=z+j*.25;
      box(x,1.29,t,.045,2.58,.045,iron);
      if(j%2)add(new T.ConeGeometry(.089,.23,5),iron,x,2.67,t);
      else add(new T.TorusGeometry(.18,.024,4,10).rotateY(Math.PI/2),iron,x,2.28,t);
    }
  }
}

function queensOuterShed(add,box){
  const {roof,steel,beam,white,fender}=queensKit(add,box);
  box(0,-.79,0,30,2.48,100,0x877e72);
  box(0,5,0,21,10,91,0xb2b4af);
  roof(0,10,0,21,91,3,0x998d7b);
  for(const s of [-1,1]){
    for(let z=-40;z<=40;z+=4){
      box(s*10.55,5,z,.19,10,.13,0x94968e);
      box(s*15,-.87,z,.46,3,.48,0x645037);
      if(s<0)fender(-15.24,z,true);
    }
    for(const z of [-27,0,27]){
      box(10.7*s,4,z,.21,7.1,8.6,0x396678);
      for(let i=-3;i<=3;i++)box(s*10.83,4,z+i,.1,7,.08,steel);
    }
  }
  // Simplified portrait medallion on the north gable.
  for(const [x,y,w,h,c] of [[0,6,4.6,5.35,0x665046],[0,5.8,3.47,4.26,0xce946e],[0,8.9,3.6,1.71,0x958b74],[-1.4,6,.64,.26,steel],[1.4,6,.64,.26,steel],[0,3.94,1.08,.25,0x884333]]){
    add(new T.CircleGeometry(1,22).scale(w,h,1),c,x,y,-45.6+w*.014);
  }
  // Lattice jib at the southern landing, set behind the launch.
  const base=[-12,6,40],tip=[-22,26,31];
  for(const d of [-1,1]){
    beam([-12+d*2,.4,40],base,.26);
    beam([-12,.4,40+d*2],base,.26);
    const chord=t=>[-12-10*t+d*(1-.7*t),6+20*t,40-9*t];
    beam(chord(0),chord(1),.12);
    for(let i=0;i<9;i++){
      const q=chord((i+1)/9);
      q[0]-=d*2*(1-.7*(i+1)/9);
      beam(chord(i/9),q,.06);
    }
  }
  box(-12,6,40,4,2.5,4,steel);
  box(-13,7,39,2,1.4,1.8,0xc59244);
  beam([-10,7,42],tip,.043);
  beam(tip,[-22,9,31],.03);
  box(-22,9,31,.36,.55,.36,0xd9a343);
  // Graded hair, brows and collar complete the small painted relief.
  for(let i=-6;i<=6;i++){
    const t=i/6;
    add(new T.CircleGeometry(1,10).scale(.74,1.1,1),i%2?0xa39b84:0xb7af98,3.4*t,9.62-1.74*t*t,-45.62);
  }
  for(const d of [-1,1]){
    beam([d*.67,6.71,-45.68],[d*2.16,6.51,-45.68],.11,0x704330);
    beam([0,1.36,-45.8],[d*3.6,3.35,-45.8],.45,0x506863);
    add(new T.CircleGeometry(.18,8),white,d*1.34,6.1,-45.7);
  }
  beam([0,6.1,-45.69],[-.27,5.08,-45.69],.12,0x985538);
  // Moored launch
  box(-20,-1.32,-8,4.6,1.87,13,0x175365);
  box(-20,-.25,-8,4.4,.36,13,white);
  box(-20,.65,-8,3.53,1.56,7,white);
  box(-20,.94,-8,3.65,.6,7.11,steel);
  beam([-20,1,-9],[-20,5,-9],.06);
}

// Aitken St neighbours. Dimensions in local metres from Esri z19
// 516682–516685 / 328251–328255. Keep the lanes between sites open.
function wellingtonKateSheppard(add,box){
  const trim=0xe4dece,cream=0xd3c6ac,grey=0x77736e,glass=0x354653,iron=0x46474a;
  // Backbencher Hotel, clipped public corner at Molesworth / Kate Sheppard.
  const pub=[[-39,-6],[-17,-6],[-17,14],[-37,14],[-39,12]];
  wellingtonFootprint(add,pub,-3,8.4,0x555758);
  for(const y of [3.75,7.45,8.15]){
    box(-39.1,y,3, .48,.28,18,iron);
    box(-27,y,14.1,20,.28,.48,iron);
    add(new T.BoxGeometry(3.1,.28,.48).rotateY(-Math.PI/4),iron,-38,y,13);
  }
  for(const west of [false,true]){
    function face(u,y,w,h,d,offset,c){
      if(west)box(-39-offset,y,u,d,h,w,c);
      else box(u,y,14+offset,w,h,d,c);
    }
    for(let k=0;k<6;k++){
      const u=west?-4.6+k*3:-35.5+k*3.35;
      face(u,5.62,1.68,2.65,.22,.09,grey);
      face(u,5.6,1.38,2.35,.2,.16,glass);
      face(u,5.6,.07,2.35,.1,.29,iron);
      face(u,6.95,1.92,.18,.35,.16,iron);
      face(u,1.7,1.48,3.35,.16,.1,glass);
      if(k%2===0)face(u-1.24,4,.32,7.8,.46,.12,iron);
    }
  }
  // Wrap the canopy around the street corner, below the upper sash windows.
  box(-39.76,3.52,3,1.7,.16,17.95,iron);
  add(new T.BoxGeometry(3.8,.16,1.6).rotateY(-Math.PI/4),iron,-38.46,3.52,13.46);
  for(const z of [-2.7,8.4]){
    box(-39.18,8.54,z,.54,.46,2.6,iron);
    add(new T.TorusGeometry(.57,.13,5,12,Math.PI).rotateY(-Math.PI/2),iron,-39.16,8.75,z);
  }
  box(-27,3.52,14.68,20,.16,1.55,iron);
  // Recessed lobby and dark stone stair tower facing Molesworth.
  box(-33,2,-9.9,11,9,7.6,grey);
  box(-38.55,2,-9.9,.24,4.5,6,glass);
  box(-39.23,4.13,-9.9,1.8,.28,7.6,iron);
  box(-22,10,-8,11,25,11.5,grey);
  box(-22,25,-8,10.7,7.2,11.3,cream);
  for(const y of [10,17,24.7]){
    box(-27.59,y,-8,.24,5.2,7.9,iron);
    box(-27.75,y,-8,.16,4.65,7.4,glass);
    box(-27.88,y,-8,.12,.16,7.4,trim);
  }
  for(const z of [-13,-9.9,-6,-3])box(-27.84,25,z,.46,7.6,.4,trim);
  for(let i=0;i<7;i++){
    box(-22,2.25+3.22*i,-13.8,10.3,1.92,.18,glass);
    for(const x of [-25,-22,-19])box(x,2.25+3.22*i,-13.93,.14,2,.12,grey);
  }
  box(-22,28.85,-8,12.8,.52,12.65,trim);
  // Two residential wings and open roof terrace.
  box(-11,12,0,11,30,27,cream);
  box(11,11,0,34,28,28,trim);
  box(11,25.16,0,32.8,.35,26.8,grey);
  box(12,25.47,0,25,.3,21,0x768363);
  box(13,26.65,-3,12,2.5,6,iron);
  for(let i=0;i<8;i++){
    const y=2+i*3.12;
    for(const s of [-1,1]){
      for(let j=0;j<6;j++){
        const x=-10+j*6.55;
        box(x,y,s*14.04,4.95,2.12,.23,glass);
        box(x,y,s*14.2,.11,2.14,.11,cream);
      }
      box(6,y-1.24,s*14.23,43.6,.28,.46,cream);
    }
    box(-16.56,y,3,.24,2.28,12,glass);
    box(-16.65,y,2.85,.21,2.45,.36,cream);
    box(-16.65,y,7,.21,2.45,.36,cream);
    if(i>=2){
      add(new T.CylinderGeometry(3.18,3.18,.84,24),trim,-16.45,y-1,10.9);
      box(-16.4,y-1,12.4,6.34,.84,3.1,trim);
    }
  }
  for(let i=0;i<3;i++)box(-16.7,11+i*5.2,1,.16,4.8,4.6,glass);
  box(-11,27.23,0,12.3,.46,29,trim);
  box(19,1.4,14.19,7.6,3.3,.4,iron);
}

// Murphy Street and Pipitea Street. Photo register and limits in reference/thorndon.md.
const THORNDON_LOWER=-4.55;
const THORNDON_FISH={x:-40.8,z:59.2,half:2.5,depth:9};
// [start X, bay count, row centre Z]. Leave the north-south crossing
// between the two banks of cars visible in the aerial photograph.
const THORNDON_UPPER_ROWS=[
  // Esri z19: short shopfront row, two islands split by the crossing,
  // and the boundary row. Keep the ramp throat and cart returns clear.
  [-32.5,9,41.8],
  ...[57.8,62.8,74.4,79.4].flatMap(z=>[[-23.4,7,z],[1.3,7,z]]),
  [-32.5,21,90.4]
];
function thorndonParking(strip){
  strip(-43,26,37,93,0x69696c);
  for(const [start,count,z] of THORNDON_UPPER_ROWS){
    if(z!==62.8&&z!==79.4)strip(start,start+count*2.6,z+2.4,z+2.5,0xe5e3da,.018);
    for(let i=0;i<=count;i++){
      const x=start+i*2.6;
      strip(x,x+.1,z-2.5,z+2.5,0xe5e3da,.017);
    }
  }
  for(let z=56;z<86;z+=3)strip(-2,-1.88,z,z+1.4,0xf1cf80,.017);
}
function thorndonCars(){
  const cars=[];
  function row(level,start,count,z){
    for(let i=0;i<count;i++){
      const k=i*7+Math.round(z);
      if(k%5>1)cars.push([['fit14','crv','gti7','nhw20'][k%4],k%11/11,start+(i+.5)*2.6,z,k%2*180,false,level]);
    }
  }
  for(const args of THORNDON_UPPER_ROWS)row(0,...args);
  for(const z of [47,52,63,82])row(THORNDON_LOWER,-29,18,z);
  return cars;
}

// Local +X leads from Molesworth to the bend. Both tangents are graded,
// leaving a gentler arc and a horizontal transition at each parking aisle.
function thorndonLayout(){
  const low=THORNDON_LOWER,parts=[],edges=[],triangles=[];
  const concrete=0xb6b4aa,asphalt=0x656568;
  function slab(kind,x0,x1,z0,z1,y,h,color){
    parts.push({kind,x:(x0+x1)/2,z:(z0+z1)/2,y:y+h/2,w:x1-x0,d:z1-z0,h,color,slope:0});
  }
  slab('floor',-43,26,37,93,-.36,.36,concrete);
  // The B1 tangent runs under the store, beyond the upper parking slab.
  slab('ceiling',-38,26,32,37,-.36,.35,concrete);
  slab('floor',-38,26,32,93,low-.32,.32,asphalt);
  slab('floor',26,35,69,76,low-.32,.32,asphalt);
  slab('floor',-48.2,-43,48,58,-.35,.35,asphalt);
  for(const [y,left,north,opening] of [[0,-43,37,53],[low,-38,32,37]]){
    const h=y===0?1:4.19;
    const wall=(a,b,c,d)=>slab('wall',a,b,c,d,y,h,concrete);
    wall(left,26,92.7,93);
    wall(left,26,north,north+.3);
    if(y===0){
      wall(left,left+.3,north,48);
      const {x,z,half,depth}=THORNDON_FISH;
      wall(left,left+.3,z+depth,93);
      slab('floor',-47,left,58,z+depth,-.33,.33,concrete);
      for(const [i,j] of [[x-half,x+half],[x+half,x+half+2.7]])
        slab('barrier',i,j,z-.34,z+.04,0,1,concrete);
      for(const i of [x-half,x+half])slab('barrier',i-.1,i+.1,z,z+depth,0,3,concrete);
      slab('barrier',x-half,x+half,z+depth-.18,z+depth,0,3,concrete);
    }else wall(left,left+.3,north,93);
    wall(25.7,26,north,opening-3.25);
    wall(25.7,26,opening+3.25,y===0?93:69);
    if(y===low)wall(25.7,26,76,93);
  }
  for(const x of [-29,-13.4,2.2,17.8])for(const z of [49.5,65.9,85]){
    slab('wall',x-.24,x+.24,z-.25,z+.25,low,4.19,concrete);
    slab('paint',x-.26,x+.26,z-.27,z+.27,low+.8,.32,0xeeb539);
  }
  for(const z of [47,52,63,82]){
    for(let i=0;i<=18;i++)slab('paint',-29+i*2.6,-28.9+i*2.6,z-2.5,z+2.5,low,.014,0xeae4ce);
    slab('light',-32,22,z-.12,z+.12,-.44,.08,0xfff5cf);
  }
  for(const [,,x,z,,,y] of thorndonCars())slab('car',x-.86,x+.86,z-1.98,z+1.98,y,1.42,0);
  const arc=8*Math.PI,total=20+arc;
  function section(t,r){
    const a=(t-10)/8;
    const x=t<=10?26+t:t>=10+arc?26+total-t:36+r*Math.sin(a);
    const z=t<=10?45+r:t>=10+arc?45-r:45+r*Math.cos(a);
    const q=t<4?t*t/8:t>total-4?total-4-(total-t)**2/8:t-2;
    return [x,low*q/(total-4),z];
  }
  const stations=[...Array.from({length:10},(_,i)=>i),
    ...Array.from({length:41},(_,i)=>10+i*arc/40),...Array.from({length:10},(_,i)=>total-9+i)];
  for(let i=1;i<stations.length;i++){
    const pair=t=>[section(t,4.75),section(t,11.25)];
    const [a,b]=pair(stations[i-1]),[d,c]=pair(stations[i]);
    triangles.push([a,b,c],[a,c,d]);
    edges.push([a,d],[b,c]);
  }
  return {parts,edges,triangles};
}

function thorndonContact(origin,yaw,base){
  const {parts,edges,triangles}=thorndonLayout();
  const garage=wellingtonGarageContact(origin,yaw,base,parts,THORNDON_LOWER);
  const c=Math.cos(yaw),s=Math.sin(yaw);
  for(const [[x,y,z],[u,v,w]] of edges){
    const dx=(u-x)/2,dz=(w-z)/2;
    garage.obstacles.push({x:origin.x+c*(x+dx)+s*(z+dz),z:origin.z+c*(z+dz)-s*(x+dx),
      y:base+(y+v)/2,r:.15,label:'Thorndon',rail:{x:c*dx+s*dz,y:(v-y)/2,z:c*dz-s*dx,height:1}});
  }
  // The southern stair bay projects past the store wall onto the upper deck.
  const outline=[[-6,5],[-6,13],[-2.2,13],[-2.2,15],[2.2,15],[2.2,13],[6,13],[6,7]];
  const angle=yaw+THORNDON_TOWER_YAW,ca=Math.cos(angle),sa=Math.sin(angle);
  for(let i=1;i<outline.length;i++){
    const [x,z]=outline[i-1],[u,v]=outline[i],dx=(u-x)/2,dz=(v-z)/2;
    garage.obstacles.push({x:origin.x+13*c+29*s+ca*(x+dx)+sa*(z+dz),
      z:origin.z+29*c-13*s+ca*(z+dz)-sa*(x+dx),y:base,r:.14,label:'Brewery',
      rail:{x:ca*dx+sa*dz,y:0,z:ca*dz-sa*dx,height:4}});
  }
  const floor=garage.height;
  garage.height=(x,z,ref)=>{
    const dx=x-origin.x,dz=z-origin.z,u=c*dx-s*dz,v=s*dx+c*dz;
    if(ref!=null&&u>=26&&u<48&&v>=33&&v<=57){
      for(const [[a,h,b],[l,k,m],[p,q,r]] of triangles){
        const det=(l-a)*(r-b)-(m-b)*(p-a);
        const f=((u-a)*(r-b)-(v-b)*(p-a))/det,g=((l-a)*(v-b)-(m-b)*(u-a))/det;
        if(f< -1e-7||g< -1e-7||f+g>1.0000001)continue;
        const y=base+h+f*(k-h)+g*(q-h);
        if(y<=ref+.5)return y;
      }
    }
    return floor(x,z,ref);
  };
  return garage;
}

function thorndonGeometry(triangles){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(triangles.flat(2),3));
  geo.computeVertexNormals();
  return geo;
}
function thorndonBed(mesh){
  const {parts,triangles}=thorndonLayout();
  for(const p of parts.filter(p=>p.kind==='floor')){
    const pt=(a,b)=>[p.x+a*p.w/2,p.y+p.h/2,p.z+b*p.d/2];
    const a=pt(-1,-1),b=pt(-1,1),c=pt(1,1),d=pt(1,-1);
    triangles.push([a,b,c],[a,c,d]);
  }
  const geo=thorndonGeometry(triangles),bed=wellingtonLotBed(mesh,[geo]);
  geo.dispose();
  return bed;
}
function thorndonGarage(add,box){
  const {parts,edges,triangles}=thorndonLayout();
  for(const p of parts)if(p.kind!=='car'&&p.kind!=='barrier')box(p.x,p.y,p.z,p.w,p.h,p.d,p.color);
  add(thorndonGeometry(triangles),0x6e7072);
  // Painted arrows stop before the tangent so they remain on the slab.
  for(const [x,y,z] of [[19,0,51.5],[19,THORNDON_LOWER,38.5],[19,THORNDON_LOWER,71]]){
    box(x,y+.038,z,3,.012,.2,0xfff2bf);
    for(const side of [-1,1])add(new T.BoxGeometry(1.4,.012,.22).rotateY(side*.59),
      0xfff2bf,x+1,y+.038,z+side*.38);
  }
  for(const [y,z] of [[0,53],[THORNDON_LOWER,37],[THORNDON_LOWER,72.5]]){
    box(25.8,y+3.25,z,.23,.87,7,0x194458);
    for(const side of [-1,1])box(25.8,y+1.6,z+side*3.35,.27,3.2,.19,0xe2ae3b);
  }
  const faces=[];
  for(const [[x,y,z],[u,v,w]] of edges){
    const length=Math.hypot(u-x,w-z);
    const a=[x,y,z],b=[u,v,w],d=[x,-5.2,z],e=[u,-5.2,w];
    faces.push([a,b,d],[b,e,d]);
    add(new T.BoxGeometry(length+.04,1,.28).rotateZ(Math.atan2(v-y,length)).rotateY(Math.atan2(z-w,u-x)),
      0xd6d2bf,(x+u)/2,(y+v)/2+.48,(z+w)/2);
  }
  for(let i=0;i<edges.length;i+=4){
    const [[a,b],[c,d]]=edges.slice(i,i+2);
    const mid=(p,q)=>p.map((v,j)=>(v+q[j])/2+(j===1?.04:0));
    const [x,y,z]=mid(a,c),[u,v,w]=mid(b,d);
    const length=Math.hypot(u-x,w-z);
    add(new T.BoxGeometry(length,.018,.12).rotateZ(Math.atan2(v-y,length)).rotateY(Math.atan2(z-w,u-x)),
      0xffda67,(x+u)/2,(y+v)/2,(z+w)/2);
  }
  add(thorndonGeometry(faces),0xa4a095);
}
// Heritage NZ 4426. The long west elevation faces the car park. The lower
// northern range has its ridge perpendicular to the tower ridge.
const THORNDON_TOWER_YAW=.435;
function thorndonBrewery(add){
  const brick=0x954634,shadow=0x69362c,stone=0xe4c494,base=0xc58057,
    slate=0x4a4540,glass=0x23313b,iron=0x302c29;
  const a=THORNDON_TOWER_YAW,c=Math.cos(a),s=Math.sin(a);
  function emit(geo,col,x,y,z){
    add(geo.rotateY(a),col,13+c*x+s*z,y,29-s*x+c*z);
  }
  function face(x,z,angle){
    const u=Math.cos(angle),v=Math.sin(angle);
    function place(geo,col,i,y,j){
      emit(geo.rotateY(angle),col,x+i*u+j*v,y,z-i*v+j*u);
    }
    const box=(i,y,j,w,h,d,col)=>place(new T.BoxGeometry(w,h,d),col,i,y,j);
    const arch=(i,y,j,r,t,col)=>place(new T.TorusGeometry(r,t,5,16,Math.PI),col,i,y,j);
    function light(i,y,w,h,rise){
      const top=y+h/2;
      box(i,y,.055,w,h,.12,glass);
      if(rise){
        place(new T.CircleGeometry(1,16,0,Math.PI).scale(w/2,rise,1),glass,i,top,.116);
        place(new T.TorusGeometry(1,.085,4,14,Math.PI).scale(w/2,rise,1),shadow,i,top,.13);
      }
      box(i,y-h/2-.07,.135,w+.36,.14,.27,stone);
      box(i,y+rise/2,.14,.064,h+rise,.045,0x695553);
      for(const dy of [-.25,0,.25])box(i,y+dy*h,.14,w,.052,.04,0x695553);
    }
    function crown(i,w,y){
      box(i,y-.14,.21,w+.6,.33,.65,stone);
      box(i,y+.12,.16,w+.75,.16,.77,shadow);
      for(let j=-w/2+.22;j<w/2;j+=.57)box(i+j,y-.47,.19,.2,.35,.42,stone);
    }
    function bay(i,r,y){
      const spring=y-2.56;
      arch(i,spring,.21,r,.15,stone);
      box(i,spring+r,.31,.34,.55,.34,stone);
      for(const side of [-1,1]){
        box(i+side*r,spring-.63,.21,.21,1.38,.29,stone);
        box(i+side*r,spring,.22,.42,.2,.35,stone);
      }
      light(i,spring-.35,r*1.14,1.66,r*.58);
    }
    function gable(w,y,h,r){
      wellingtonPediment(place,0,y,.03,w,h,.22,brick);
      for(const side of [-1,1]){
        place(new T.BoxGeometry(Math.hypot(w/2,h)+.2,.26,.46).rotateZ(-side*Math.atan2(h,w/2)),
          stone,side*w/4,y+h/2,.16);
        box(side*(w/2-.17),y+.35,.15,.48,.86,.54,stone);
      }
      box(0,y+h,.12,.78,.66,.61,stone);
      box(0,y+h+.34,.13,1,.17,.7,shadow);
      place(new T.CircleGeometry(r,20),glass,0,y+.78,.17);
      place(new T.TorusGeometry(r,.14,5,20),stone,0,y+.78,.23);
      box(0,y+.78+r,.25,.31,.39,.28,stone);
    }
    return {box,light,crown,bay,gable,place};
  }
  const body=face(0,0,0);
  function range(z,w,d,h){
    body.box(0,1.86,z,w,4.36,d,base);
    body.box(0,(h+4)/2,z,w,h-4,d,brick);
    for(const y of [4.1,9,13.7])body.box(0,y,z,w+.24,.38,d+.24,stone);
  }
  range(6,12,14,19.6);
  range(-6.5,12,11,14.8);
  range(14,4.4,2,18.7);
  for(const side of [-1,1]){
    const wall=face(side*6,6,side*Math.PI/2);
    wall.crown(0,14,18.85);
    wall.box(0,19.59,.03,14.35,.18,.35,stone);
    for(const i of [-6.76,-2.43,2.43,6.76]){
      wall.box(i,11.56,.12,.41,14.62,.28,brick);
      for(const y of [4.1,9,13.7,18.18,19.64])wall.box(i,y,.21,.66,.38,.46,stone);
      wall.box(i,16.19,.24,.13,3.72,.08,stone);
    }
    for(const i of [-4.62,0,4.62]){
      wall.bay(i,i===0?.91:1.66,18.85);
      for(const x of i===0?[0]:[-.85,.85]){
        wall.light(i+x,1.59,.93,2.04,.22);
        wall.light(i+x,6.6,1.06,2.48,0);
        wall.light(i+x,11.18,1.06,2.35,.29);
      }
    }
    const wing=face(side*6,-6.5,side*Math.PI/2);
    wing.crown(0,11,14.65);
    wing.gable(11,14.8,2.72,.74);
    for(const i of [-4,-2,2,4])wing.light(i,11.24,1.02,2.34,.31);
    const end=face(0,side===1?13:-1,side===1?0:Math.PI);
    end.gable(12,18.9,2.05,.55);
    end.crown(0,12,18.76);
    for(const i of [-4.06,4.06]){
      end.bay(i,1.55,18.76);
      for(const j of [-.71,.71]){
        if(side===1)end.light(i+j,1.59,.86,2.04,.23);
        end.light(i+j,6.52,.95,2.48,0);
        end.light(i+j,11.16,.95,2.35,.24);
      }
    }
    const flank=face(side*2.2,14,side*Math.PI/2);
    flank.light(0,6.6,.56,2.51,0);
    flank.light(0,11.15,.56,2.51,.18);
    flank.bay(0,.78,18.59);
    body.place(new T.BoxGeometry(6.39,.18,14).rotateZ(-side*.329),slate,side*3,19.91,6);
    body.place(new T.BoxGeometry(12,.18,6.15).rotateX(side*.459),slate,0,16.13,-6.5+side*2.75);
  }
  const front=face(0,15,0);
  front.crown(0,4.4,18.65);
  front.bay(0,1.12,18.65);
  for(const i of [-1,1]){
    front.light(i,1.69,.84,2.17,.24);
    front.light(i,6.6,.67,2.47,0);
    front.light(i,11.16,.67,2.36,.19);
    front.box(i*1.94,11.29,.12,.37,14.2,.25,brick);
  }
  body.box(0,18.7,14,4.86,.21,2.49,slate);
  body.box(0,21.56,6,2.12,1.66,2.12,iron);
  for(let j=0;j<5;j++)body.box(0,21+j*.27,6,2.26,.085,2.26,slate);
  body.place(new T.ConeGeometry(2.13,1.18,4).rotateY(Math.PI/4),iron,0,22.94,6);
  body.place(new T.CylinderGeometry(.048,.105,1.16,8),iron,0,23.81,6);
  body.place(new T.SphereGeometry(.16,8,6),iron,0,24.21,6);
  const west=face(-6,6,-Math.PI/2);
  west.place(new T.BoxGeometry(12,.15,3.15).rotateX(.43),slate,0,3.82,1.42);
  for(let i=-6;i<=6;i++)west.place(new T.BoxGeometry(.07,.1,3.18).rotateX(.43),iron,i,3.93,1.42);
}

// Starfish, 138 Molesworth. The door faces the driveway (-Z), with the
// glazed return to the street (-X) and the service window to the deck.
function thorndonStarfish(add,box){
  const cream=0xe6d8c0,metal=0x384044,steel=0x838889,green=0x347567,
    dark=0x213038,roof=0x536165,brick=0x964b38;
  const {x,z,half,depth}=THORNDON_FISH;
  const b=(i,y,j,w,h,d,col)=>box(x+i,y,z+j,w,h,d,col);
  const put=(geo,col,i,y,j)=>add(geo,col,x+i,y,z+j);
  b(0,-.24,depth/2,half*2,.58,depth,0x948e80);
  b(0,.065,2.4,half*2,.04,4.8,0xe2dcca);
  b(0,1.62,6.9,half*2,3.24,depth-4.8,cream);
  b(0,4.1,depth/2,half*2,2.1,depth,cream);
  b(0,5.19,depth/2,half*2+.08,.11,depth+.08,cream);
  for(const side of [-1,1]){
    b(side*2.12,1.6,.14,.76,3.2,.28,cream);
    b(side*2.12,.51,.13,.79,1.02,.32,0x988e80);
    b(side*2.39,1.6,4.5,.22,3.2,.6,cream);
    wellingtonPediment((geo,col,i,y,j)=>put(geo.rotateY(side*Math.PI/2),col,side*half+j,y,3-i*side),
      0,5.2,0,6,2.75,.15,cream);
    put(new T.BoxGeometry(5.14,.13,4.16).rotateX(side*.74),roof,0,6.59,3+side*1.5);
    put(new T.BoxGeometry(.15,.16,4.16).rotateX(side*.74),cream,-2.59,6.61,3+side*1.5);
    b(side*1.1,3.03,-.83,.06,.09,1.91,steel);
    put(new T.BoxGeometry(.055,.055,2.32).rotateX(-.83),steel,side*1.1,3.97,-.79);
  }
  b(0,5.48,.4,1.16,1.42,.84,cream);
  b(0,5.69,-.04,.85,.82,.05,steel);
  b(0,6.21,.39,1.25,.08,.96,metal);
  b(0,5.7,-.08,.045,.85,.04,metal);
  b(0,5.7,-.08,.88,.045,.04,metal);
  // Keep glazing open around the visible counter instead of opaque blue panels.
  for(const i of [-1.75,-.92,0,.92,1.75])b(i,1.54,.04,.065,3,.085,metal);
  for(const y of [.12,2.47,3.03])b(0,y,.04,3.54,.075,.09,metal);
  for(const j of [.32,1.58,2.88,4.19])b(-2.43,1.55,j,.09,3,.07,metal);
  for(const y of [.14,2.47,3.02])b(-2.43,y,2.26,.08,.08,3.96,metal);
  for(const i of [-.1,.1])b(i,1.2,-.065,.043,.68,.06,steel);
  b(-1.37,1.56,-.02,.44,.52,.03,0xeeeae1);
  b(0,.102,.75,1.68,.022,.86,dark);
  b(0,3.07,-.81,4.42,.055,1.73,0x9eadac);
  for(const j of [-.12,-1.48,-1.65])b(0,3.11,j,4.7,.075,.084,metal);
  for(let i=-2;i<=2;i++)b(i,3.01,-.81,.057,.085,1.75,metal);
  // Street-facing triangular opening and suspended return canopy.
  wellingtonPediment((geo,col,i,y,j)=>put(geo.rotateY(-Math.PI/2),col,-2.61-j,y,3+i),
    0,5.56,0,1.59,1.01,.06,dark);
  b(-3.19,3.09,2.24,1.48,.06,4.08,0xa7b5b3);
  for(const j of [.32,1.58,2.88,4.19]){
    b(-3.2,3.03,j,1.53,.08,.055,steel);
    put(new T.BoxGeometry(1.99,.05,.05).rotateZ(.78),steel,-3.2,3.82,j);
  }
  b(-3.92,3.08,2.24,.07,.1,4.23,metal);
  for(const y of [1.1,2.19])b(-2.59,y,2.19,.06,.033,3.86,steel);
  b(0,3.01,2.16,4.85,.09,4.3,0xd9cdb7);
  for(const i of [-1.6,0,1.6])b(i,2.95,1.1,.36,.05,.18,0xfff1b8);
  b(0,1.55,4.8,4.95,3.05,.14,0xabb09c);
  b(0,1.24,4.22,4,.72,.87,steel);
  for(const i of [-1.4,-.75,-.1,.55])b(i,1.75,4.02,.36,.28,.32,metal);
  for(let i=0;i<14;i++)b(-1.99+i*.237,.67,1.98,.026,.82,.04,0x416e5b);
  for(let i=0;i<5;i++)b(-1.37,1.7-i*.065,-.045,.34,.019,.026,metal);
  // Green counter, strip lights, drinks cabinet and stainless extractor.
  b(-.39,.64,2.33,3.25,1.08,.68,green);
  for(const y of [.22,1.12])b(-.39,y,1.98,3.25,.05,.05,0xb9dfc2);
  b(-.39,1.22,2.33,3.32,.09,.77,0x244a41);
  b(-.39,2.48,4.02,3.97,.91,1.35,steel);
  b(-.39,1.53,4.65,4,.98,.08,0xbdc4bd);
  b(1.8,1.22,2.62,1,2.24,.85,0xb63627);
  b(1.8,1.19,2.18,.88,1.85,.04,dark);
  for(let k=0;k<4;k++){
    b(1.8,.37+k*.43,2.14,.9,.043,.1,steel);
    for(let i=0;i<5;i++)b(1.47+i*.165,.55+k*.43,2.135,.11,.27,.08,[0xd88831,0x833e2d,green][(i+k)%3]);
  }
  b(2.4,1.59,2.23,.2,3.14,4,cream);
  b(2.52,1.62,2.3,.06,1.25,2.6,dark);
  b(2.55,1,2.3,.25,.1,2.77,metal);
  b(2.54,2.64,2.3,.14,.68,2.9,0xf8f3e2);
  for(const j of [1.1,2.3,3.5])b(2.57,1.58,j,.06,1.21,.05,metal);
  b(3.85,.48,-.23,2.7,.96,.26,brick);
  b(3.85,.98,-.23,2.78,.08,.31,0xb76547);
  for(const i of [3.12,4.57])b(i,.52,-.38,.23,.12,.05,0xffebbd);
}

function wellingtonThorndonStore(add,box){
  const ivory=0xe1d6bf,red=0xb21f28,glass=0x344651,roof=0xeeeae1;
  const outline=[[-42,-18],[22,-20],[39,14],[17,24],[0,37],[-42,37]];
  wellingtonFootprint(add,outline,-.35,8.7,ivory);
  wellingtonFootprint(add,outline,8.7,9.1,roof);
  box(-27,3,-31,29,12,27,ivory);
  for(const [x,z,w,d] of [[-27,-32,26,23],[-14,12,43,28],[12,-12,16,9]])
    box(x,9.4,z,w,.68,d,roof);
  for(let i=0;i<8;i++)box(-34+i*2,10,-7,1.6,1.2,2,0xb3b4af);
  box(-21,2.35,37.1,41,4.7,.2,glass);
  for(let i=0;i<=20;i++)box(-41+2*i,2.35,37.25,.12,4.7,.2,ivory);
  add(new T.BoxGeometry(42,.35,4.4).rotateX(.29),0x393738,-21,5.34,39);
  box(-21,4.74,41.1,42,.37,.23,red);
  box(-21,7.5,37.35,18,3,.6,0x625b52);
  for(const z of [-13,1,15,29]){
    box(-42.14,3,z,.32,6,1,ivory);
    for(const s of [-1,1])add(new T.BoxGeometry(.24,.45,4.3).rotateX(s*.67),0x725849,-42.1,4,z+7+s*1.65);
  }
  for(const x of [-40,-6]){
    box(x,2.33,41.8,.44,4.66,.44,red);
    box(x,4.64,39.8,.44,.44,4.4,red);
  }
  box(-43,4.6,42,.55,9.2,5,red);
  for(const z of [40,44])box(-43,1,z,.75,3,.3,0x595354);
  thorndonBrewery(add);
  thorndonStarfish(add,box);
  thorndonGarage(add,box);
}

function wellingtonThorndonPool(add,box){
  const blue=0x1e5066,white=0xeeeae0;
  box(0,-1.25,0,20,2.5,36,0xbeb9ab);
  box(0,.035,0,12.2,.07,30,0x4dcad8);
  for(let i=-2;i<=2;i++)box(i*2,.09,0,.082,.05,30,0x24748c);
  for(const side of [-1,1]){
    box(side*6.22,.11,0,.24,.22,30,white);
    box(0,.11,side*15.16,12.7,.22,.32,white);
    box(0,1.18,side*17.65,20,2.36,.3,white);
    box(0,2.4,side*17.65,20,.14,.46,blue);
  }
  box(9.65,1,0,.28,5,34,white);
  box(8.65,3.18,0,3.22,.27,34.6,0x72665a);
  for(let i=-8;i<=8;i++){
    box(7.32,1.5,i*2,.18,3,.18,blue);
    if(i<8){
      box(7.46,1.43,i*2+1,.18,2.87,1.87,white);
      box(7.34,.37,i*2+1,.16,.74,1.87,blue);
    }
  }
  for(let i=0;i<3;i++)box(-7.3-i,.24+i*.36,0,1,.48+i*.72,26,0xaaa7a1);
  for(let i=-8;i<=8;i++)box(-9.8,1,i*2,.13,2,.13,blue);
  box(-9.8,2,0,.15,.13,33,blue);
}

function wellingtonIndiaMission(add,box){
  const stone=0xd1a795,glass=0x293941,bronze=0x785f51,dark=0x353230;
  box(0,.75,0,41,12.5,42,stone);
  box(0,11,0,41,8,42,stone);
  box(0,15.12,0,40,.24,41,0xb8b0a9);
  // Set-back plant and glazed light well.
  box(-4,16,-12,32,2,16,stone);
  box(15,16,2,8,2,29,stone);
  box(2,15.55,2,12,.72,10,0x567382);
  for(let i=-5;i<=5;i++)box(2+i,15.96,2,.12,.14,10,bronze);
  for(const side of [-1,1]){
    const width=side===1?29:39,offset=side===1?-5:0;
    box(offset,10.8,side*21.08,width,7.6,.22,glass);
    for(let i=0;i<width;i++){
      const x=offset-width/2+i+.5;
      add(new T.BoxGeometry(.12,7.6,.63).rotateZ(i%2?.078:-.078),bronze,x,10.8,side*21.43);
    }
    box(offset,14.88,side*21.35,width+.42,.34,.87,stone);
    box(0,4.4,side*21.05,39,4.8,.15,glass);
    for(let x=-19;x<=19;x+=2)box(x,4.4,side*21.2,.11,4.8,.15,bronze);
    box(side*20.53,4.4,0,.14,4.8,41,glass);
    for(let z=-20;z<=20;z+=2)box(side*20.66,4.4,z,.15,4.8,.11,bronze);
  }
  box(-5,2.55,21.24,29,5.2,.18,glass);
  box(-5,5.24,22,29,.22,2.6,0x62767b);
  for(let x=-19;x<=9;x+=2)box(x,5.32,22,.13,.19,2.8,dark);
  for(let i=0;i<52;i++)box(-19+i*.31,1.32,22.76,.13,2.64,.18,dark);
  box(14,7.25,21.55,9,14.5,1.04,0xb57361);
  box(14,4.97,22.2,11,.3,1.45,dark);
  box(15,16.6,20,.1,7,.1,bronze);
  box(-7,-.46,-21.14,10,5,.24,dark);
  for(let i=0;i<12;i++)box(-7,i*.33-2.62,-21.3,9.8,.06,.12,bronze);
}

// Te Rua, 2–12 Aitken Street. Local +Z is the public elevation.
// The bronze screens end above the inset entrance; the top three levels
// are glazed. Keep the facade joints as triangles rather than separate boxes.
function wellingtonTeRua(add,box){
  const bronze=0xab8967,shadow=0x493b34,glass=0x314658,frame=0x242e34,
    roof=0xd4d1c7,light=0xffcb73;
  box(0,-1.4,0,67.8,3,38.7,0x948d80);
  box(0,2.3,-1.6,60,4.5,32,frame);
  box(0,2.28,14.53,57,4.26,.17,glass);
  for(let i=-10;i<=10;i++)box(i*2.7,2.3,14.69,.095,4.4,.12,frame);
  for(const x of [-30,-20,-10,10,20,30])
    add(new T.CylinderGeometry(.83,.83,4.48,16),bronze,x,2.31,16.95);
  for(const x of [-2.5,0,2.5]){
    box(x,1.86,14.85,2.46,3.6,.19,bronze);
    box(x,1.82,14.97,2.21,3.38,.09,frame);
  }
  box(0,15.43,-1.45,67.82,21.94,35.94,shadow);
  box(0,6.62,16.91,67.8,4.32,.82,bronze);
  const palette=[0xb59879,0xbba084,0xa98970,0xb09378,0xc1a88a,0xb4977c];
  const panels=palette.map(()=>[]);
  for(const side of [false,true])for(const s of [-1,1]){
    const span=side?39:68,count=side?36:64,pitch=span/count;
    const point=(u,y)=>side?[s*34,y,u]:[u,y,s*19.5];
    // The illuminated lower edge of the projecting south wall drops at centre.
    const sill=u=>side?4.5+4.1*Math.max(0,(u-16.6)/2.9):s===1?4.5+4.1*Math.abs(u)/34:4.5;
    for(let j=0;j<count;j++){
      const u=j*pitch-span/2+.012,v=u+pitch-.024;
      for(let k=0;k<5;k++){
        const y=4.5+4.38*k;
        const a=point(u,k?y+.026:sill(u)),b=point(v,k?y+.026:sill(v));
        const c=point(v,y+4.354),d=point(u,y+4.354);
        panels[(j*17+k*7+Math.floor(j/3)*k)%palette.length].push(...a,...b,...c,...a,...c,...d);
      }
    }
  }
  panels.forEach((vertices,i)=>{
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    g.computeVertexNormals();
    add(g,palette[i]);
  });
  for(const s of [-1,1]){
    // Close the underside of the upper wall and the folded return.
    const slope=s*Math.atan2(4.1,34);
    add(new T.BoxGeometry(34.23,.16,2.34).rotateZ(slope),shadow,17*s,6.55,18.38);
    add(new T.BoxGeometry(34.25,.14,.16).rotateZ(slope),light,17*s,6.55,19.53);
  }
  box(0,4.46,-1.45,67.99,.09,36.08,bronze);
  box(0,17.6,17.98,67.85,17.64,2.84,shadow);
  // Te Puna bridge abutment at Guthrie Street. Align with the library's
  // separate local datum and yaw, leaving the service road below clear.
  box(-34.91,13.52,-5.45,2.14,9.38,9.15,frame);
  box(-35.01,11.27,-5.45,2.19,4.4,9.24,glass);
  box(0,32.52,0,67.94,12.24,38.96,0x47667d);
  for(const s of [-1,1]){
    for(let i=0;i<3;i++){
      const y=26.86+i*4.08;
      box(0,y,s*19.52,68,.92,.16,frame);
      box(s*34.02,y,0,.16,.92,39,frame);
    }
    for(let i=-16;i<=16;i++)box(i*2,32.5,s*19.59,.07,12.24,.12,frame);
    for(let i=-9;i<=9;i++)box(s*34.09,32.5,i*2,.12,12.24,.07,frame);
  }
  box(-26,36.56,-19.64,16,4.1,.17,bronze);
  box(0,38.76,0,68.26,.31,39.24,roof);
  box(-19,40.37,-1,15,3,9,frame);
  box(-19,41.98,-1,15.3,.34,9.3,roof);
  for(const x of [-30,-26,-22])for(const z of [-16,-12]){
    box(x,39.57,z,3.6,1.36,3.6,0x92938e);
    add(new T.CylinderGeometry(1.32,1.32,.25,12),frame,x,40.35,z);
  }
}

// Thistle Inn, 3 Mulgrave Street. WCC heritage inventory 222.
// The three-bay wall faces Kate Sheppard Place, the longer one Mulgrave.
function wellingtonThistleInn(add,box){
  const cream=0xe5dfd0,white=0xf9f7ef,iron=0x414141,stone=0x625f55,
    window=0x20272b,blind=0x907553;
  const plan=[[-2.8,-7],[8,-7],[8,4.4],[6.4,6],[-2.8,6]];
  wellingtonFootprint(add,[[-9.7,-7.3],[9.7,-7.3],[9.7,5.15],[7.65,7.2],[-9.7,7.2]],-2,.05,stone);
  wellingtonFootprint(add,plan,.05,8.41,cream);
  function corner(y,w,h,d,c){
    add(new T.BoxGeometry(w,h,d).rotateY(Math.PI/4),c,7.2,y,5.2);
  }
  corner(1.64,1.54,3.2,.14,window);
  corner(5.96,1.28,2.65,.2,white);
  for(const [y,r,c] of [[6.24,.2,0x816382],[5.94,.17,0x54624d]])
    add(new T.CylinderGeometry(r,r*.55,.29,8),c,7.38,y,5.38);
  for(const y of [.52,.94])
    add(new T.BoxGeometry(3.18,.084,.1).rotateY(Math.PI/4),white,7.74,y,5.74);
  for(const east of [false,true]){
    const mid=east?-1.3:1.8,width=east?11.4:9.2;
    function strip(u,y,w,h,d,out,c){
      if(east)box(8+out,y,u,d,h,w,c);
      else box(u,y,6+out,w,h,d,c);
    }
    for(let i=1;i<36;i++)strip(mid,i*.23,width,.019,.023,.012,0xbeb9ae);
    for(const [y,h,d] of [[.26,.18,.16],[3.95,.17,.21],[8.08,.15,.27],[8.39,.24,.39]])
      strip(mid,y,width+.18,h,d,d*.4,white);
    for(const u of [mid-width/2+.13,mid+width/2-.13])strip(u,4.1,.22,8.1,.13,.06,white);
    const bays=east?[-5.94,-3.96,-1.98,0,1.98,3.52]:[-1.03,1.8,4.63];
    for(const [i,u] of bays.entries()){
      for(const upper of [false,true]){
        const door=!upper&&(east?i===0||i===3:i===1);
        const y=upper?5.91:door?1.61:2.09,h=door?3.14:2.24;
        strip(u,y,1.19,h+.2,.15,.09,white);
        strip(u,y,1,h,.11,.2,window);
        strip(u,y+.28,1,.055,.09,.28,white);
        if(upper)strip(u,y+.73,.96,.69,.04,.28,blind);
        strip(u,y+h/2+.12,1.34,.1,.24,.18,white);
      }
    }
    strip(mid,.94,width,.09,.1,1.08,white);
    strip(mid,.52,width,.07,.08,1.08,white);
    for(let i=0;i<=5;i++)strip(mid-width/2+i*width/5,.54,.09,1,.09,1.08,white);
  }
  for(const y of [3.95,8.08,8.39])corner(y,2.55,.19,.41,white);
  // Hipped roof with a short north–south ridge, behind the cornice.
  const vertices=[],a=[2.6,10.22,-2],b=[2.6,10.22,1];
  const rim=plan.map(([x,z])=>[x,8.4,z]);
  for(let i=0;i<rim.length;i++)
    vertices.push(...rim[i],...(i===0?a:b),...rim[(i+1)%rim.length]);
  vertices.push(...rim[1],...a,...b,...rim[0],...b,...a);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.computeVertexNormals();
  add(g,iron);
  box(-5.96,2.04,-.48,6.32,4,12.9,0x445154);
  // Glazed courtyard cover behind the original street frontage.
  box(-5.96,4.14,-.48,6.58,.23,13.17,0xa4b4b9);
  for(let i=0;i<=7;i++)box(-5.96,4.31,-6.93+i*1.84,6.64,.15,.1,white);
  for(const x of [-9.17,-5.96,-2.75])box(x,4.32,-.48,.14,.18,13.19,white);
  for(let i=0;i<=6;i++)box(-9.18,2,-6.8+i*2.08,.13,4,.13,white);
  for(const y of [.25,3.83])box(-9.18,y,-.48,.19,.22,12.85,cream);
  for(let i=0;i<5;i++)box(-8.8+i*1.41,2.04,6.03,.1,4,.14,white);
  box(-1.18,9.18,-4.4,1.24,2.1,.96,cream);
  box(-1.18,10.24,-4.4,1.4,.18,1.12,iron);
}

// Justice Centre, 19 Aitken St. Origin on the high-rise footprint.
// The lower west wing ends at the paved court, not at the Court of Appeal.
function wellingtonJusticeCentre(add,box){
  const white=0xe5e4df,metal=0xa1a6a7,zinc=0x494347,glass=0x183340,
    green=0x29484a,stone=0x766d73,roof=0x929597,shadow=0x25272d;
  // Thermosash Vogel House 01. Both faces of each corner have dark zinc
  // bands. The central bays have white cladding and a continuous dark sill.
  box(-1,19,0,39,49,32,glass);
  for(const side of [false,true]){
    for(const s of [-1,1]){
      const half=side?16:19.5,wall=side?19.5:16,mid=half-7.1;
      function panel(u,y,w,h,d,out,c){
        if(side)box(-1+s*(wall+out),y,u,d,h,w,c);
        else box(-1+u,y,s*(wall+out),w,h,d,c);
      }
      for(let i=0;i<11;i++){
        const y=5.2+3.54*i;
        panel(0,y,2*mid,1.71,.28,.12,white);
        for(const end of [-1,1]){
          panel(end*(mid+3.65),y,7.3,1.71,.32,.14,zinc);
          panel(end*(mid+3.65),y,7.3,.085,.08,.32,shadow);
        }
      }
      const bays=side?14:18;
      for(let i=1;i<bays;i++)panel(-half+2*half*i/bays,23.75,.093,39.5,.09,.04,0x52727b);
      for(const end of [-1,1])panel(end*mid,23.8,.17,39.6,.44,.2,white);
    }
  }
  box(-1,43.41,0,39.6,1.22,32.65,white);
  box(-1,44.13,0,37,.28,30,roof);
  box(-1,45,0,21,2,13,white);
  box(-1,46.06,0,19.8,.16,12,metal);
  for(let i=0;i<3;i++){
    box(-1+i*2.5,1.82,-16.34,2.47,3.68,.18,metal);
    box(-1+i*2.5,1.79,-16.45,2.28,3.46,.12,green);
  }
  box(-1,4.45,-17,39.5,.38,4.6,white);
  for(let i=-4;i<=4;i++)box(-1+i*4,2,-16.2,.22,4,.44,metal);

  // Low court-side wing, with the three rooftop fans visible from above.
  box(-31.7,3.5,0,21.8,17,33,white);
  box(-31.7,12,0,21.4,.25,32.5,roof);
  for(const y of [2,6.1,10.2]){
    box(-42.64,y,0,.16,1.82,31.8,glass);
    for(let i=0;i<7;i++)box(-39.8+i*2.7,y,-16.54,1.63,1.7,.18,glass);
  }
  for(let i=0;i<9;i++)box(-42.76,6,i*3.8-15.2,.38,12,.35,white);
  for(const [x,z] of [[-38,-12],[-32,-12],[-38,-6]]){
    box(x,12.67,z,4.7,1.25,4.7,metal);
    add(new T.CylinderGeometry(1.52,1.52,.34,14),shadow,x,13.44,z);
  }

  // Aitken and Kate Sheppard elevations (05–06). Pale projecting frames,
  // narrow transoms and alternating panels below the floor-to-ceiling glass.
  function ribbon(x,z,w,s,bays){
    const step=w/bays;
    for(let i=0;i<6;i++){
      const y=1.3+i*3.46;
      box(x,y,z+s*.18,w,.66,.48,white);
      box(x,y+2.93,z+s*.09,w,.085,.2,metal);
      for(let k=0;k<bays;k++)
        box(x-w/2+(k+.5)*step,y+.6,z+s*.08,step-.06,.54,.22,[metal,white,zinc][(i+k)%3]);
    }
    for(let k=0;k<=bays;k++)box(x-w/2+k*step,11.58,z+s*.17,.08,20.7,.13,metal);
    for(const t of [-1,1])box(x+t*w/2,11.56,z+s*.44,.82,21.4,1.04,white);
    box(x,22,z+s*.4,w+.84,.7,1.1,white);
  }
  box(-6.5,8,39.5,65,28,29.2,glass);
  ribbon(-6.5,54.1,62,1,24);
  box(-6.5,22.18,39.5,64,.46,28.4,roof);
  box(-6,23,39,21,2,11,white);
  for(let i=0;i<6;i++)box(-39.1,1.3+3.46*i,39.5,.32,1.1,29.2,white);
  // Glazed atrium between the tower and podium (04).
  box(-6.5,7.5,20.45,65,27,8.9,green);
  box(-39.14,7.5,20.45,.3,27,8.9,metal);
  for(let i=0;i<6;i++)box(-39.33,1.78+i*3.46,20.45,.16,2.22,7.9,green);
  box(22.5,22.08,7.75,7,.22,16.5,roof);
  box(-29.7,21.58,20.45,18.6,1.16,8.9,roof);
  box(23,21.58,20.45,6,1.16,8.9,roof);
  for(let i=0;i<=20;i++)box(-20.4+i*2.02,21.13,20.45,.12,.3,8.95,metal);
  for(const z of [17,20.45,23.9])box(-.2,21.14,z,40.4,.24,.12,metal);

  // Mulgrave Street (02–03). Turn the stepped window reveals around the
  // corner. The south-east cutout leaves the separate Thistle Inn intact.
  box(33.25,8,-9,28.5,28,17,glass);
  ribbon(33.25,-17.5,26,-1,11);
  box(36.75,8,18,21.5,28,37,green);
  box(22.5,8,7.75,7,28,16.5,zinc);
  // Dark return facing the inn. Offset the pale stair wall behind the
  // green corner glazing, leaving its narrow strip openings exposed.
  box(26.16,8,45.62,.32,28,16.96,zinc);
  box(28.7,8,37.18,5.18,28,.52,white);
  for(let i=0;i<6;i++){
    const y=1.96+3.43*i;
    box(30.05,y,37.48,2.5,.53,.12,shadow);
    for(let j=0;j<3;j++){
      box(26.37,y,40.7+j*5.28,.18,1.93,3.72,shadow);
      box(26.49,y,40.23+j*5.28,.1,1.71,2.67,green);
    }
  }
  for(let i=0;i<6;i++){
    const y=.55+3.43*i;
    box(47.83,y,12.1,.94,1.14,47.2,stone);
    box(43.03,y,36.86,10.72,1.14,.88,stone);
    box(34.49,y,36.67,6.35,.13,.39,metal);
    box(47.62,y,-14.46,.45,1.12,5.9,green);
    box(47.88,y,-14.46,.12,.1,5.9,metal);
    box(47.94,y+.52,-14.46,.12,.08,5.9,metal);
  }
  for(let i=0;i<=8;i++){
    box(47.89,9.13,-11.46+5.91*i,.94,18.32,1.06,stone);
    if(i<8)box(47.61,9.13,-9.55+5.91*i,.28,18.3,.24,white);
  }
  for(let i=0;i<=2;i++){
    box(37.56+i*5.15,9.13,36.9,1.02,18.32,.94,stone);
    if(i<2)box(39.38+i*5.15,9.13,36.62,.21,18.32,.28,white);
  }
  for(const x of [32.7,34.5,36.3])box(x,9.12,36.62,.08,18.32,.28,metal);
  for(const x of [26.4,31.35,37.56,42.71,47.86])box(x,20,36.85,.32,3.8,.32,white);
  for(let i=0;i<10;i++)box(47.72,20,-16+i*5.72,.32,3.8,.32,white);
  box(37.1,22.14,9.65,23.6,.48,55.3,white);
  box(36.7,22.44,9.65,20,.2,53,roof);
  box(34,23,8,14,1.25,16,metal);
}

// 100 Molesworth. The north entrance is set back across the Pipitea plaza.
// Exterior references https://www.studiopacific.co.nz/projects/2013/100-molesworth-street/
function wellingtonRugbyHouse(add,box){
  const white=0xe0dfda,glazing=0x28333c,core=0x424046,steel=0x86898b;
  // East notch opens onto the service court. The west setback keeps the plaza clear.
  const outline=[[-27,34],[-27,9],[-13,9],[-13,-11],[-11,-11],[-11,-34],
    [14,-34],[14,-19],[28,-19],[28,6],[13,6],[13,34]];
  wellingtonFootprint(add,outline,-7,16.5,glazing);
  wellingtonFootprint(add,outline,16.5,17.83,white);
  // Project the stone spandrels beyond the ribbon glazing.
  for(const y of [4.9,8.85,12.8,16.75]){
    box(-7,y,34.33,40.6,2.16,.72,white);
    box(-27.34,y,21.5,.72,2.16,25.6,white);
    box(-20,y,8.7,14.5,2.16,.66,white);
    box(-13.3,y,-1,.63,2.16,20,white);
    box(-11.32,y,-22.5,.71,2.16,23,white);
    box(1.5,y,-34.3,26,2.16,.7,white);
  }
  for(const y of [4.9,8.85,12.8,16.75]){
    box(13.28,y,20,.64,2.16,28.6,white);
    box(20.5,y,6.28,15,2.16,.66,white);
    box(28.28,y,-6.5,.63,2.16,25.5,white);
    box(21,y,-19.3,14.6,2.16,.66,white);
    box(14.3,y,-26.5,.66,2.16,15,white);
  }
  for(let i=0;i<16;i++)box(-26+i*2.5,9,34.06,.11,17,.13,steel);
  for(let i=0;i<10;i++)box(-27.07,9,10+i*2.5,.15,17,.11,steel);
  box(-13,9,-6,2.8,18.3,7,core);
  box(-15.1,1.7,1,4.8,5.7,10,glazing);
  box(-17.63,4.45,1,.32,.87,10.4,core);
  for(const z of [-4,6])box(-17.5,2,z,.48,5,.48,white);
  box(-28,3.4,21.5,3.1,.2,24,steel);
  box(-7,3.4,35,40,.2,2.9,steel);
  box(-6,17.9,17,29,.22,22,steel);
  box(-3,19,5,13,2.5,22,0xa6aaab);
  box(7,19,-9,20,2.5,8,0xa6aaab);
  for(let k=0;k<4;k++)box(-6+k*2.9,20.61,-2,2.4,.72,4,steel);
}

function wellingtonStPaulsSquare(add,box){
  const white=0xf0efe9,glass=0x38546b,steel=0x737d84,dark=0x303237,ink=0x182730;
  // North elevation at 45 Pipitea: paired punched windows outside the
  // double-height grids. Keep the dark glazed centre recessed between wings.
  box(0,17.5,1.5,32,45,31,white);
  box(0,18,-14.05,5.8,44,.35,ink);
  for(const s of [-1,1]){
    box(s*9.45,18,-15.5,13.1,44,3,white);
    for(let i=0;i<13;i++){
      const y=1.52+i*3.04;
      for(const x of [10.62,13.84]){
        box(s*x,y,-17.05,2.38,1.76,.14,glass);
        box(s*x,y,-17.15,.12,1.8,.12,white);
      }
      box(s*9.5,y,17.04,11.7,1.75,.13,glass);
      box(s*16.04,y,0,.14,1.76,31,glass);
    }
    for(let i=0;i<6;i++){
      const y=3.04+i*6.08;
      box(s*5.94,y,-17.05,5.16,5.04,.14,glass);
      for(const dx of [-1.29,1.29])box(s*5.94+dx,y,-17.17,.105,5.08,.12,white);
      for(const dy of [-.64,0,.64])box(s*5.94,y+dy,-17.17,5.16,.09,.12,white);
    }
    box(s*5.94,38.05,-17.05,5.16,2.25,.14,glass);
    for(let i=-4;i<=4;i++)box(s*16.16,20,i*3.6,.32,40,.34,white);
    for(let i=-2;i<=2;i++)box(s*9.5+i*2.06,20,17.15,.19,40,.17,white);
    // Faceted centre glazing and floor edges.
    add(new T.BoxGeometry(3.05,39.8,.16).rotateY(-s*.31),ink,s*1.45,20,-15.98);
    for(let i=1;i<=13;i++)
      add(new T.BoxGeometry(3.06,.12,.24).rotateY(-s*.31),steel,s*1.45,i*3.04,-16.1);
  }
  for(let i=0;i<13;i++){
    const y=1.52+i*3.04;
    box(0,y,17.04,5,1.74,.16,glass);
    box(0,y,-15.5,5.82,.16,3.1,steel);
    for(const x of [-1.39,1.39])box(x,y+.18,-16.13,2.86,.095,1.12,dark);
  }
  box(0,20,-16.57,.14,40,.18,steel);
  box(0,40.12,0,32.6,.42,34.6,white);
  box(-9.4,40.4,0,11,.34,10,dark);
  for(const x of [-13,-10,-7])for(const z of [-3,0,3])
    add(new T.CylinderGeometry(1.05,1.05,.64,10),0x878782,x,40.86,z);

  // Pipitea is about three metres higher than the Guthrie service lane.
  // Set back the upper pavilion and leave an open colonnade under the eave.
  box(-3,-.96,-30,19,8,26,steel);
  box(-3,5,-28.5,18.8,4,23,ink);
  for(let i=0;i<8;i++){
    const x=-11.05+i*2.3;
    box(x,5,-40.06,2.22,3.74,.16,glass);
    box(x,5,-40.18,.075,3.68,.09,steel);
    box(x,6.05,-40.17,2.24,.09,.09,steel);
  }
  for(const x of [-3.3,-1.2]){
    box(x,4.61,-40.28,2.1,3.16,.2,steel);
    box(x,4.58,-40.42,1.94,2.99,.15,ink);
    box(x,4.54,-40.52,.055,.87,.065,white);
  }
  for(const s of [-1,1])for(let i=0;i<8;i++)
    box(-3+s*9.43,5,-38.55+i*2.82,.22,3.65,.16,steel);
  box(-3,7.02,-29.55,19.5,.46,25.1,white);
  box(-3,8.95,-29.4,19,3.42,24.8,glass);
  box(-3,7.86,-41.88,19,1.24,.18,dark);
  for(let i=0;i<=12;i++)box(-12.5+i*19/12,8.95,-41.99,.08,3.4,.13,steel);
  box(-3,9.92,-42,19,.085,.12,steel);
  box(-3,10.76,-29.95,20.3,.32,26.1,dark);
  for(let i=0;i<7;i++){
    const x=-12+i*3;
    add(new T.CylinderGeometry(.27,.29,3.81,12),white,x,4.93,-41.56);
    box(x,10.55,-42.33,.15,.26,1.42,dark);
  }
  box(-3,12.27,-28,13.4,2.78,22,glass);
  for(let i=0;i<=8;i++)box(-9.7+i*1.675,12.27,-39.06,.08,2.78,.12,steel);
  box(-3,13.78,-28,14.3,.25,22.6,white);
  for(const s of [-1,1]){
    box(-3+s*9.56,7.84,-29.4,.16,1.15,24.8,dark);
    for(let i=0;i<10;i++)box(-3+s*9.55,9,-41+i*2.5,.17,3.4,.11,steel);
  }
  // Steel and glass entrance canopy and freestanding street directory.
  box(-2,6.34,-42.57,10,.12,5.5,0x658494);
  for(let i=0;i<=5;i++)box(-7+2*i,6.32,-42.57,.13,.24,5.7,dark);
  box(-2,6.29,-45.31,10.2,.28,.15,dark);
  for(const x of [-6.92,2.92])box(x,4.66,-45.21,.17,3.36,.17,dark);
  box(-2,2.64,-44.29,11.6,.8,2.7,steel);
  box(-8.65,4.87,-45,2.38,4.4,.77,dark);
  box(-8.65,5,-45,2.42,1.48,.81,white);
}

// Court of Appeal, 54 Molesworth St. Esri z19 tiles 516682–3 / 328254–5.
// The west entrance is offset towards Aitken St, between the two pools.
function wellingtonCourtOfAppeal(add,box){
  const white=0xf0eee7,stone=0xd7d6cf,slate=0x555961,glass=0x293941,
    frame=0x23292c,metal=0x949da2,copper=0x976558;
  box(0,-1.61,0,40,3.22,34,slate);
  box(0,4.8,0,38,9.6,32,glass);
  box(0,5.45,0,39.4,2.5,33.4,stone);
  box(0,10.85,0,41,2.5,35,white);
  box(0,12.12,0,40.65,.12,34.65,slate);
  // Deep full-height piers alternate with narrower upper-storey fins.
  // Only the west and north elevations are documented at street level.
  for(const side of [false,true]){
    const bay=side?4.2:4.9,count=8;
    function strip(u,y,w,h,d,offset,color){
      if(side)box(-offset,y,u,d,h,w,color);
      else box(u,y,-offset,w,h,d,color);
    }
    const wall=side?19:16;
    for(let i=0;i<=count;i++){
      const u=(i-count/2)*bay;
      if(side&&i===3)strip(u,8.15,.46,2.9,1.52,wall+.64,white);
      else strip(u,4.8,.46,9.6,1.52,wall+.64,white);
      if(i===count)continue;
      strip(u+bay/2,8.16,.25,2.92,1.32,wall+.57,white);
      for(let j=1;j<4;j++)strip(u+j*bay/4,2.1,.065,4.2,.1,wall,frame);
    }
  }
  for(const x of [2.45,7.35])box(x,4.8,-16.84,4.45,9.6,.54,stone);
  for(const x of [-17.15,-12.25,-7.35]){
    box(x,.51,-17.23,4.1,.16,.54,slate);
    for(const dx of [-1.62,1.62])box(x+dx,.22,-17.23,.17,.44,.36,metal);
  }
  // Raised central roof with battered copper sides and standing seams.
  const slope=Math.atan2(1.65,3.4);
  const cap=new T.BoxGeometry(10,3.4,30),vertices=cap.attributes.position;
  for(let i=0;i<vertices.count;i++){
    if(vertices.getY(i)>0)continue;
    vertices.setX(i,vertices.getX(i)*1.33);
    vertices.setZ(i,vertices.getZ(i)*1.11);
  }
  cap.computeVertexNormals();
  add(cap,copper,4,13.84,0);
  for(const s of [-1,1]){
    add(new T.BoxGeometry(.17,3.8,32).rotateZ(s*slope),copper,4+s*5.82,13.84,0);
    for(let i=-15;i<=15;i++)add(new T.BoxGeometry(.1,3.8,.06).rotateZ(s*slope),frame,4+s*5.92,13.84,i);
    add(new T.BoxGeometry(10.2,3.8,.18).rotateX(-s*slope),copper,4,13.84,s*15.82);
    box(4,13.87,s*15.99,6.4,1.36,.26,glass);
    for(const y of [13.25,13.87,14.49])box(4,y,s*16.15,6.5,.09,.13,metal);
  }
  box(4,15.57,0,10.25,.16,30.3,slate);
  box(2.2,15.8,-12,4.2,.4,4,metal);
  const entry=-4.2;
  box(-19.43,3.36,entry,.36,.5,8,white);
  box(-19.1,2,entry,.25,4,4.25,0x46616b);
  box(-19.26,2,entry,.1,4,.11,metal);
  box(-20.25,-.83,entry,2.5,1.66,8,stone);
  for(let i=0;i<7;i++)box(-21.73-i*.46,-1.07-i*.08,entry,.46,1.82-i*.16,8,stone);
  for(const z of [entry-3.85,entry,entry+3.85]){
    for(let i=0;i<=2;i++)box(-21.5-i*1.61,.46-i*.56,z,.075,.96,.075,metal);
    add(new T.BoxGeometry(3.42,.095,.095).rotateZ(.335),metal,-23.11,.38,z);
  }
  for(const z of [entry-6,entry+6]){
    box(-23,-1.22,z,7.5,.92,4,stone);
    box(-23,-.74,z,7,.08,3.5,0x45799a);
    for(const s of [-1,1]){
      box(-23,-.63,z+s*1.89,7.5,.29,.22,white);
      box(-23+s*3.64,-.63,z,.22,.29,3.56,white);
    }
  }
}

// National Library of New Zealand. Esri World Imagery z19, tile 516683/328253:
// the west terrace is outside the 69 × 61 m roof. Local +Z faces Aitken St.
// Entrance reference https://natlib.govt.nz/he-tohu/learning/school-visits/visit-he-tohu-wellington
function wellingtonNationalLibrary(add,box){
  const stone=0xd5d0c3,edge=0xbcb8ae,basalt=0x484a50,glass=0x243744,
    bronze=0x725348,steel=0x91999a,roof=0x74777a;
  box(0,-.4,0,65,6.8,57,basalt);
  box(0,5.05,0,63,4.1,55,glass);
  box(0,3,0,67,.36,59,basalt);
  for(const s of [-1,1]){
    for(let i=-4;i<=4;i++)box(i*7.6,5.1,s*28.2,1.15,4,1.5,edge);
    for(let i=-3;i<=3;i++)box(s*32.3,5.1,i*8,1.5,4,1.15,edge);
  }
  // Three tiers of folded precast panels. Narrow returns leave the corner windows open.
  box(0,13.45,0,66.4,12.9,58.4,glass);
  for(let level=0;level<3;level++){
    const y=7+level*4.3;
    box(0,y+.47,0,69,.94,61,stone);
    for(const s of [-1,1]){
      for(const t of [-1,1]){
        box(s*33.18,y+2.6,t*29.18,.22,3.4,.22,bronze);
        for(let k=1;k<=2;k++){
          box(s*(33.2-k),y+2.6,t*29.2,.09,3.4,.13,bronze);
          box(s*33.2,y+2.6,t*(29.2-k),.13,3.4,.09,bronze);
        }
      }
      for(const side of [false,true]){
        const count=side?20:23,pitch=(side?55:63)/count;
        for(let i=0;i<count;i++){
          const u=(i-(count-1)/2)*pitch;
          const panel=new T.BoxGeometry(2.28,4.3,1.56,1,2,1);
          const p=panel.attributes.position;
          for(let j=0;j<p.count;j++){
            const fold=p.getY(j)===0?1:0;
            p.setX(j,p.getX(j)+.32*fold);
            p.setZ(j,p.getZ(j)+.24*fold);
          }
          panel.computeVertexNormals();
          panel.rotateY(side?s*Math.PI/2:s===1?0:Math.PI);
          add(panel,stone,side?s*33.72:u,y+2.15,side?u:s*29.72);
        }
      }
    }
  }
  box(0,20.38,0,69,.96,61,stone);
  box(0,20.88,0,68.1,.12,60.1,roof);
  // Blind panels on Aitken Street, then the two-level Te Puna link
  // crossing Guthrie Street to Archives NZ (lower glazing, dark upper screen).
  for(let i=12;i<17;i++)box((i-11)*63/23,13.5,29.56,2.79,12.84,.53,edge);
  box(34.85,7.7,6,3.2,15.4,9,basalt);
  box(40.88,9,6,9.1,4.2,8.7,0x658499);
  box(40.88,6.84,6,9.1,.32,8.9,basalt);
  box(40.88,13.47,6,9.1,4.74,8.9,0x22282e);
  for(const s of [-1,1]){
    for(let i=0;i<10;i++)box(36.6+i*.95,9.03,6+s*4.37,.055,4.08,.08,steel);
    for(let i=0;i<42;i++)box(33.7+i*.28,13.54,6+s*4.49,.105,4.87,.24,basalt);
  }
  // Central light well, paired mechanical rooms and the southern louvres.
  box(0,21.5,0,20,1.2,28,basalt);
  box(0,22,-5,19,.4,15,0xe5e3db);
  box(0,22,8,19,.5,10,steel);
  for(const s of [-1,1]){
    box(s*16.4,22.25,0,10.3,2.7,19,bronze);
    for(const z of [-6,0,6]){
      add(new T.CylinderGeometry(1.2,1.2,.4,12),steel,s*16.4,23.8,z);
      add(new T.CylinderGeometry(.93,.93,.12,12),basalt,s*16.4,24,z);
    }
  }
  for(let i=-5;i<=5;i++)box(i*1.35,21,22,.48,.36,9,basalt);
  // Molesworth Street landing, glazed entry and south-facing split stair.
  box(-37,0,4,9,6,28,basalt);
  box(-34,6,6,5,6,12,0x457181);
  for(let i=-3;i<=3;i++)box(-36.55,6,6+i*2,.14,6,.1,steel);
  box(-35,6.6,6,9,.24,13,steel);
  box(-32,5.15,6,2,4.3,11,glass);
  for(let i=0;i<18;i++)box(-39,(3-i/6)/2-1,18.22+i*.44,5,5-i/6,.45,edge);
  for(const x of [-41.45,-39,-36.55]){
    for(const z of [18,22,26])box(x,3.45-(z-18)*.375,z,.09,1.05,.09,steel);
    add(new T.BoxGeometry(.1,.1,8.58).rotateX(.36),steel,x,2.45,22);
  }
  box(-33.6,-.1,24,5.8,6.2,12,basalt);
  box(-22,1.24,28.52,13,2.55,.12,glass);
  for(let i=-3;i<=3;i++)box(-22+i*2,1.24,28.62,.12,2.55,.12,steel);
}

// 147 Lambton Quay. Local +Z looks across Waring Taylor to Midland Park.
// The quay cuts diagonally through the block. Keep its shopfront on that line.
function wellingtonMidlandCorner(add,box){
  const stone=0xe3e1db,ink=0x191e29,blue=0x273751;
  function shell(points,y,h,color){
    const shape=new T.Shape(points.map(([x,z])=>new T.Vector2(x,-z)));
    add(new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false}).rotateX(-Math.PI/2),color,0,y,0);
  }
  function wall([x,z],[u,v]){
    const length=Math.hypot(u-x,v-z),angle=Math.atan2(z-v,u-x);
    return (t,y,out,w,h,d,c)=>add(new T.BoxGeometry(w,h,d).rotateY(angle),c,
      x+((u-x)*t+(z-v)*out)/length,y,z+((v-z)*t+(u-x)*out)/length);
  }
  const podium=[[0,0],[27.5,0],[27.5,-28],[-13,-28]];
  shell(podium,-1,5,0x344048);
  shell(podium,4,10,stone);
  for(const [a,b,count] of [[podium[0],podium[1],15],[podium[3],podium[0],18]]){
    const panel=wall(a,b),step=Math.hypot(b[0]-a[0],b[1]-a[1])/count;
    for(let i=0;i<count;i++){
      const x=i*step;
      panel(x,1.8,.06,.095,3.8,.13,ink);
      for(const y of [6.1,10]){
        const lobby=y===6.1&&a===podium[0]&&i>=3&&i<9;
        panel(x+step/2,y,.06,lobby?step-.06:step-.51,2.55,.14,ink);
        panel(x+step/2,y-.11,.14,lobby?step-.15:step-.68,2.1,.06,0x384450);
        if(!lobby){
          panel(x,y-.2,.3,.37,3.5,.63,0xcacac7);
          panel(x,y-.2,.64,.19,3.55,.12,stone);
        }
      }
    }
    const length=count*step;
    panel(length/2,3.6,.82,length,.32,1.7,stone);
    panel(length/2,12.94,.22,length,2.15,.55,stone);
    panel(a===podium[0]?9:length-8,3.66,1.68,a===podium[0]?18:16,.91,.16,ink);
  }
  box(-.43,3.66,.82,.96,.91,1.78,ink);
  box(11,5.03,1.35,13,.85,2.85,stone);
  for(const x of [4.7,7.8,10.9,14,17.1])box(x,4.38,2.46,.32,1.1,.55,stone);
  for(const x of [9,13,17])add(new T.CylinderGeometry(.046,.06,7,8),stone,x,17,-.4);
  add(new T.CylinderGeometry(1,1,.17,32).rotateX(Math.PI/2).rotateY(-.54),0x00754a,-.86,4.24,1.58);
  add(new T.TorusGeometry(.83,.047,6,36).rotateY(-.54),stone,-.92,4.24,1.68);
  for(const x of [2,4,6,8,10,12,14,16,18]){
    box(x,1.56,.11,1.88,2.94,.12,0x45545a);
    box(x,.28,.21,1.97,.22,.14,ink);
  }
  // Chamfered dark curtain wall above the three-storey stone base.
  const plan=[[1.5,-3],[21,-3],[23,-5],[23,-25],[21,-27],[1.5,-27],[-.5,-25],[-.5,-5]];
  shell(plan,14,42,blue);
  box(10,59.5,-15.5,13,7,13,0x505763);
  for(const z of [-22.05,-8.95])for(let i=0;i<7;i++)box(10,57+i*.8,z,12,.22,.18,ink);
  for(let i=0;i<plan.length;i++){
    const a=plan[i],b=plan[(i+1)%plan.length],panel=wall(a,b);
    const length=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.round(length/1.92));
    for(let j=0;j<n;j++){
      panel(j*length/n,35,.13,.19,42.6,.44,ink);
      panel((j+.5)*length/n,35,.106,.079,42,.15,ink);
    }
    for(let j=0;j<12;j++){
      panel(length/2,15.05+j*3.5,.045,length,1.45,.11,0x202d43);
      panel(length/2,14.29+j*3.5,.095,length,.12,.14,ink);
    }
  }
}

function wellingtonPetherick(add,place){
  // 17.3 m frontage measured across the Waring Taylor roof edge.
  const box=(x,y,z,w,h,d,c)=>place(.8*x,y,z,.8*w,h,d,c);
  const frame=0x646e79,trim=0xc3c9cb;
  box(0,19,-1,21.6,40,26,frame);
  box(0,18.96,12.1,21.6,40,.32,0x344656);
  box(-7.8,21,12.36,2.35,35,.49,trim);
  for(let j=0;j<11;j++){
    box(2.05,6.25+j*3,12.32,16.8,1,.15,0x85929d);
    box(2.05,5.7+j*3,12.4,16.8,.1,.1,trim);
    box(-10.82,5+j*3,7,.1,.65,2.1,0x243443);
  }
  for(let i=0;i<=7;i++){
    box(-6.35+i*2.42,21.2,12.53,.44,35.6,.85,frame);
    if(i<7)box(-5.14+i*2.42,21.2,12.47,.09,35.6,.16,trim);
  }
  box(0,3.52,13.18,21.7,.29,2.35,frame);
  box(-1,40,-.5,12,2,14,frame);
  box(-4.5,44,-1,6,6,9,frame);
  // Only the rear roof edge is resolved in the DSM. Keep the wall opaque.
  box(0,38.7,-14,21.9,.6,.44,trim);
  for(let i=-3;i<=3;i++)box(i*3,21,-14.04,.08,34,.11,0x525b65);
  for(let j=0;j<9;j++)box(-4.5,42+j*.46,-5.56,5.28,.17,.14,0x454c55);
  for(const side of [-1,1]){
    for(let i=0;i<9;i++){
      const z=-12+i*2.74;
      if(side===-1&&z>1&&z<9)continue;
      box(side*10.82,21,z,.15,35,2.26,0x354959);
      box(side*10.94,21,z,.14,35,.12,trim);
      for(let j=0;j<11;j++)box(side*10.97,6+j*3,z,.17,.96,2.34,0x99a5aa);
    }
  }
  for(const x of [-10,10])box(x,39.5,-1,.09,1,25,trim);
  box(0,39.52,11.5,20,.09,.09,trim);
  for(let i=-10;i<=10;i++)box(i,39.25,11.5,.05,.55,.05,trim);
}

// Local +Z points out to the pavement. Keep the curved heads and sills in
// the same merged mesh as the building, including on the round corner bays.
function stoutFront(add,angle,x,z,reverse=false){
  const m=new T.Matrix4().makeRotationY(angle).setPosition(x,0,z);
  if(reverse)m.scale(new T.Vector3(-1,1,1));
  const part=(g,c,u,y,v)=>add(g.translate(u,y,v).applyMatrix4(m),c);
  const slab=(u,y,v,w,h,d,c)=>part(new T.BoxGeometry(w,h,d),c,u,y,v);
  function arch(u,y,v,r,base,trim,glass){
    slab(u,(base+y)/2,v,2*r,y-base,.14,glass);
    part(new T.CircleGeometry(r,12,0,Math.PI),glass,u,y,v+.07);
    part(new T.RingGeometry(r,r+.18,12,1,0,Math.PI),trim,u,y,v+.11);
    slab(u,y,v+.1,2*r,.11,.1,0x172928);
    slab(u,(base+y)/2,v+.11,.064,y-base,.06,0x50605c);
    slab(u,y+r+.06,v+.13,.28,.39,.24,trim);
    slab(u,base,v,2*r+.34,.16,.36,trim);
  }
  return {part,slab,arch};
}

// Supreme Court complex. Local +Z faces Stout Street, +X faces the quay.
// Survey origin is the junction of the old courtroom and its two wings.
function wellingtonSupremeCourt(add,box){
  const bronze=0x917451,gold=0xc6a377,iron=0x424443,stone=0x575251,white=0xe3ded0;
  const cx=1.3,cz=-41.7;
  box(cx,-.24,cz,43.4,2.12,43.4,stone);
  box(cx,5.75,cz,38.9,9.9,38.9,0x344955);
  box(cx,10.83,cz,39.7,.32,39.7,iron);
  // Recessed glass behind the screen. Branches have a front face and a
  // narrow folded edge so the silhouette survives an oblique driving view.
  for(let side=0;side<4;side++){
    const {slab,part}=stoutFront(add,side*Math.PI/2,cx,cz);
    for(let i=0;i<20;i++){
      const u=(i-9.5)*1.94;
      slab(u,5.78,19.48,1.87,9.68,.07,[0x3b5561,0x42565b,0x304652][(i+side)%3]);
      slab(u-.96,5.78,19.53,.073,9.85,.16,iron);
    }
    for(const y of [1,4.67,5.51,9.45,10.55])slab(0,y,19.58,39.1,.17,.26,iron);
    for(let i=-3;i<3;i++){
      const x=i*6.72;
      part(new T.CylinderGeometry(.43,.43,4.8,12),white,x,3.17,20.16);
    }
    slab(0,5.56,20.29,42.6,.22,2.35,iron);
    for(const y of [5.65,14.16])slab(0,y,21.32,42.8,.105,.15,bronze);
    function branch(origin,x,y,u,v,width,color,depth){
      x=origin+x*.714;u=origin+u*.714;
      const length=Math.hypot(u-x,v-y)+.035,angle=Math.atan2(v-y,u-x);
      const panel=new T.PlaneGeometry(length,width).rotateZ(angle);
      part(panel,color,(x+u)/2,(y+v)/2,depth);
      if(width>.12){
        const fold=new T.PlaneGeometry(length,.14).rotateX(Math.PI/2)
          .translate(0,-width/2,-.07).rotateZ(angle);
        part(fold,bronze,(x+u)/2,(y+v)/2,depth);
      }
    }
    for(let i=0;i<28;i++){
      const x=(i-13.5)*42.8/28,s=i%2?1:-1;
      const fork=8.12+.46*(i%3);
      branch(x,-.78*s,5.61,-.26*s,fork,.17,gold,21.43);
      branch(x,-.26*s,fork,-.94*s,14.2,.15,gold,21.43);
      branch(x,-.26*s,fork,.9*s,11.89,.15,0xb69365,21.46);
      branch(x,.9*s,11.89,.32*s,14.2,.13,gold,21.46);
      branch(x,.13*s,5.61,.96*s,9.62,.16,0xaa895f,21.39);
      branch(x,.96*s,9.62,.87*s,14.2,.13,gold,21.39);
      branch(x,-.15*s,9.1,.09*s,12.45,.105,bronze,21.41);
      branch(x,.09*s,12.45,-.51*s,14.2,.105,gold,21.41);
      for(let k=0;k<4;k++){
        const y=6.14+k*1.97;
        branch(x,-.85,y,.86,y+.68*s,.084,bronze,21.28);
      }
      if(i%2===0)branch(x,.08*s,12.42,.52*s,12.85,.115,0xa94932,21.48);
    }
    for(const u of [-14,-7,7,14]){
      slab(u,3.97,19.61,4.44,.085,.12,0x8f998e);
      slab(u,4.19,19.61,2.1,.076,.11,0xedc78c);
    }
    if(side===2||side===3){
      for(const sign of [-1,1]){
        slab(sign*12.8,.39,22.15,14.8,.89,.78,stone);
        for(let k=0;k<6;k++)slab(sign*(5.4+k*1.26),.46,24.18,.43,.98,.43,stone);
      }
      for(let k=0;k<6;k++)slab(0,.07+k*.135,23.37-k*.34,9,.15,.39,0x918e85);
      for(const x of [-1.02,1.02]){
        slab(x,2.56,19.76,2,3.48,.28,0x172934);
        slab(x,2.53,19.93,.075,3.45,.09,bronze);
      }
      for(const x of [-4.4,4.4]){
        for(const v of [21.8,23.4])slab(x,1.42-(v-21.8)*.4,v,.061,1.32,.061,iron);
        part(new T.BoxGeometry(.075,.075,2.72).rotateX(.38),iron,x,1.75,22.6);
      }
    }
  }
  // Roof lantern, oval skylight and the raised plant enclosure by the link.
  for(const [y,r,h,c] of [[11.18,10.3,.43,0x79919a],[11.86,7.1,1.05,0x887d72],[12.57,3.32,.48,0x526b78]])
    add(new T.CylinderGeometry(r*.88,r,h,36).scale(.89,1,1.12),c,cx,y,-38);
  add(new T.SphereGeometry(3,24,6,0,Math.PI*2,0,Math.PI/2).scale(.69,.45,1.28),0xbcd6db,cx,12.77,-38);
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16;
    add(new T.BoxGeometry(.08,.09,3.15).translate(0,0,8.03).rotateY(a).scale(.89,1,1.12),white,cx,11.41,-38);
  }
  box(3.1,11.96,-24.9,29,2.13,5.9,0xb1aea5);
  for(const x of [-7,-4,-1])box(x,13.23,-25,2.3,.54,2.5,iron);
  box(1,3,-16,26,6.7,10,0x495a5c);
  wellingtonOldHighCourt(add,box);
}

function wellingtonOldHighCourt(add,box){
  const wall=0xd2c5ae,trim=0xf0e6cf,base=0x99816c,glass=0x473838,roof=0x6e7171;
  // Low wings, then the crossing and projecting courtroom above them.
  for(const [x,z,w,d] of [[-2,0,46,16],[4,17,33,18],[1,-12,27,12],[2,27,16,5]]){
    box(x,2.65,z,w,7.8,d,wall);
    box(x,.21,z,w+.14,2.05,d+.14,base);
    box(x,6.59,z,w+.55,.31,d+.55,trim);
    box(x,6.81,z,w-.29,.19,d-.29,roof);
  }
  for(const [x,z,w,d] of [[1,0,40,16],[2,13.25,15.7,32.5],[1,-11,26.6,12.8]]){
    box(x,9.38,z,w,5.66,d,wall);
    box(x,12.31,z,w+.65,.44,d+.65,trim);
    add(new T.CylinderGeometry(.69,1,.99,4).rotateY(Math.PI/4).scale(w*.7,1,d*.7),roof,x,12.97,z);
  }
  function front(a,x,z,width,count,upper,portal=false){
    const {arch,slab,part}=stoutFront(add,a,x,z);
    for(const y of [1.28,5.83,6.44])slab(0,y,0,width+.24,.19,.56,trim);
    for(let i=0;i<count;i++){
      const u=width*((i+.5)/count-.5),door=portal&&i===Math.floor(count/2);
      arch(u,4.34,.16,door?1.06:.71,door?.93:1.99,trim,door?0x582d25:glass);
      if(!door)slab(u,.78,.12,.76,.29,.17,0x372f2a);
      slab(u,6.06,.23,width/count-.46,.31,.12,base);
    }
    if(upper)upperFloor(a,x,z,upper,portal);
  }
  function upperFloor(a,x,z,upper,portal=false){
    const {slab,part}=stoutFront(add,a,x,z);
    const span=upper*5;
    for(const y of [6.95,11.71,12.28])slab(0,y,0,span+.88,.23,.8,trim);
    for(let i=0;i<upper;i++){
      const u=(i-(upper-1)/2)*5;
      slab(u,9.01,.05,2.14,3.61,.4,trim);
      slab(u,9.01,.29,1.59,3.23,.16,glass);
      slab(u,9.45,.39,1.58,.09,.08,0x806456);
      slab(u,10.73,.29,2.52,.16,.62,trim);
      for(const s of [-1,1]){
        part(new T.BoxGeometry(1.49,.18,.68).rotateZ(-s*.45),trim,u+s*.62,11.06,.21);
        const col=u+s*2.19;
        part(new T.CylinderGeometry(.19,.23,4.39,8),trim,col,9.37,.33);
        for(const y of [7.29,11.46])slab(col,y,.31,.55,.36,.65,trim);
      }
    }
    if(!portal)return;
    const shape=new T.Shape();
    shape.moveTo(-5,0);shape.lineTo(0,2.38);shape.lineTo(5,0);
    part(new T.ExtrudeGeometry(shape,{depth:.7,bevelEnabled:false}),wall,0,12.42,-.22);
    for(const s of [-1,1])
      part(new T.BoxGeometry(5.87,.26,.98).rotateZ(-s*.444),trim,s*2.53,13.65,.12);
    slab(0,14.96,.03,1.66,.59,.74,wall);
    part(new T.IcosahedronGeometry(.74,0).scale(.75,1,.47),trim,0,15.65,0);
    for(let k=0;k<6;k++)slab(0,.08+.15*k,2.26-.36*k,4.54,.16,.4,base);
  }
  front(0,-18.75,8,12.5,3,0);
  upperFloor(-Math.PI/2,-19,0,3);
  for(const [x,z,w,d] of [[-19,10,10,1.2],[-14,18,1.3,17],[23,-5,1.4,5],[23,6,1.4,6]]){
    box(x,.21,z,w,.54,d,base);
    box(x,.89,z,w-.17,.98,d-.17,0x53623e);
  }
  front(0,2,29.5,16,5,3,true);
  front(Math.PI/2,21,0,16,5,3,true);
  front(-Math.PI/2,-25,0,16,4,0);
  for(const s of [-1,1]){
    front(s*Math.PI/2,s>0?20.5:-12.5,17,18,5,0);
    front(0,s>0?15.25:-9.25,26,s>0?10.5:6.5,s>0?3:2,0);
    upperFloor(s*Math.PI/2,2+s*7.85,18.75,4);
    upperFloor(s*Math.PI/2,1+s*13.3,-12.8,2);
    upperFloor(0,s>0?15.42:-12.42,8,2);
    front(s*Math.PI/2,s>0?14.5:-12.5,-13,10,3,0);
  }
}

// Public Trust, 131–135 Lambton Quay. The two street wings meet at the rotunda.
function wellingtonPublicTrust(add,box){
  const stone=0xd6bd97,light=0xead7b6,brick=0x994c39,glass=0x293337,copper=0x609587;
  function drum(y,r,h,c){
    add(new T.CylinderGeometry(r,r,h,40),c,0,y,0);
  }
  function facade(angle,x,z,reverse=false){
    const {part,slab,arch}=stoutFront(add,angle,x,z,reverse);
    function window(x,y,z,w,h){
      slab(x,y,z,w+.38,h+.34,.24,light);
      slab(x,y,z+.14,w,h,.12,glass);
      slab(x,y+.42,z+.23,w,.09,.08,stone);
      slab(x,y,z+.23,.09,h,.08,stone);
      slab(x,y-h/2-.12,z+.14,w+.54,.21,.45,stone);
    }
    return {part,slab,window,arch};
  }
  for(const [angle,length,n] of [[-1.43,20,6],[.64,43.5,13]]){
    const {slab,part,window,arch}=facade(angle,0,0,angle<0);
    slab(length/2,10.2,-1.04,length,22.4,12,stone);
    slab(length/2,11,4.96,length,10,.1,brick);
    slab(length/2,22,-1,length,.8,11.9,0x5c5552);
    for(const y of [1,6,10.8,15.35,20.1,21.35])
      slab(length/2,y,5.12,length,.35,.67,light);
    const step=(length-3)/n;
    for(let i=0;i<n;i++){
      const x=3+(i+.5)*step;
      arch(x,4.22,5.09,.86,1.27,light,glass);
      slab(x,.53,5,.78,.36,.15,0x50463c);
      for(const y of [8.5,13.1,17.7])window(x,y,5.12,1.38,2.66);
      if(i%2)part(new T.RingGeometry(1,1.21,10,1,0,Math.PI).scale(1,.53,1),light,x,10,5.38);
      else for(const side of [-1,1])
        part(new T.BoxGeometry(1.26,.17,.4).rotateZ(-side*.38),light,x+side*.56,10.23,5.3);
      slab(x-step/2,13.1,5.22,.41,14.2,.49,stone);
      for(const y of [6.4,15.1,19.8])slab(x-step/2,y,5.33,.71,.34,.64,light);
    }
    for(const x of angle<0?[3+step]:[3+step*1.5,length-step*1.5]){
      for(const side of [-1,1]){
        const u=x+side*step;
        slab(u,9,5.43,1.13,5.6,.75,stone);
        for(const offset of [-.29,.29])
          part(new T.CylinderGeometry(.235,.27,8.6,8),light,u+offset,16,5.84);
        for(const y of [10.7,11.55,20.29,20.71])slab(u,y,5.63,1.51,.29,1.15,light);
      }
      slab(x,20.9,5.27,step*2,.95,.65,stone);
      part(new T.TorusGeometry(step,.34,6,24,Math.PI),light,x,20.9,5.47);
      part(new T.CircleGeometry(step,24,0,Math.PI),stone,x,20.9,5.39);
      part(new T.CircleGeometry(.75,20),glass,x,21.82,5.46);
    }
  }
  for(let i=0;i<10;i++)
    add(new T.TorusGeometry(5.55,.064,5,20,Math.PI).scale(1,.74,1).rotateY(i*Math.PI/10),0x447264,0,25.54,0);
  drum(12.2,5.48,26.4,stone);
  drum(11,5.51,9.55,brick);
  for(const y of [.6,5.9,10.8,15.3,20.1,21,25.3])drum(y,5.93,.44,light);
  drum(15.92,5.68,.77,stone);
  drum(20.84,6.07,.24,stone);
  for(let i=-3;i<=3;i++){
    const a=i*Math.PI/6-.54;
    const {window,slab,part,arch}=facade(a,0,0);
    for(const y of [8.45,13,17.85,23])window(0,y,5.5,1.39,2.58);
    for(const side of [-1,1]){
      part(new T.CylinderGeometry(.15,.17,3.3,8),light,side*1.04,17.92,5.52);
      for(const y of [7.7,8.5,9.3,12.2,13,13.8])
        slab(side*.89,y,5.66,.43,.32,.33,light);
    }
    if(i===0){
      for(let k=0;k<6;k++)
        part(new T.CylinderGeometry(2.06-k*.18,2.06-k*.18,.17,24),stone,0,.085+k*.17,5.23);
      arch(0,4.18,5.94,1.08,.97,light,glass);
      slab(0,3.61,6.07,2.32,.46,.29,light);
      slab(0,2.19,6.05,.09,2.4,.12,0x745039);
      for(const side of [-1,1]){
        part(new T.CylinderGeometry(.22,.26,4.7,10),0x754334,side*1.32,2.95,5.79);
        for(const y of [1,2,3,5.19])slab(side*1.32,y,5.79,.66,.33,.7,stone);
      }
      part(new T.TorusGeometry(1.58,.21,6,18,Math.PI).scale(1,.66,1),light,0,5.3,6.02);
    }else arch(0,4.19,5.53,.84,1.25,light,glass);
  }
  add(new T.SphereGeometry(5.54,36,12,0,Math.PI*2,0,Math.PI/2).scale(1,.74,1),copper,0,25.54,0);
  drum(29.7,.57,1.14,copper);
  drum(31.27,.1,2.24,stone);
}

// Ballance Street runs along local -Z from the Stout Street corner.
function wellingtonDistrictCourt(add,box){
  const wall=0xe4e1d6,trim=0xfff5df,glass=0x223342,recess=0x17232c;
  box(-12,15,-31,24,32,62,wall);
  box(-12,33.4,-30,18,4.8,50,0xacaeaa);
  // Rear wing on the shorter of the two court parcels.
  box(-33.5,14.95,-51,19.1,32,10,wall);
  box(-31,33.25,-51,13,4.6,7,0xacaeaa);
  for(const y of [4,8.5,13,17.5,22,26.5,29.5]){
    for(const z of [-46,-56])box(-33.5,y,z,16,1.56,.13,glass);
    box(-43.05,y,-51,.14,1.56,7,glass);
  }
  // Recessed return behind the Stout Street cornice.
  for(let i=0;i<7;i++){
    const z=-1.82-i*3.3;
    for(const y of [8.15,12.87,17.15,21.68,26.21])
      box(-24.09,y,z,.24,2.62,1.44,glass);
  }
  for(const y of [5.82,10.78,15.65,30.26])box(-24.14,y,-12,.48,.23,24,trim);
  box(-12,7,-8.5,24.32,16,17.32,0xd8d2c4);
  for(const [angle,n] of [[0,5],[Math.PI/2,6]]){
    const {slab,arch,part}=stoutFront(add,angle,0,0);
    const length=angle?62:24, span=angle?20:16;
    const center=angle?length/2:-length/2;
    slab(center,29.43,0,length-.9,1.36,.13,glass);
    for(const y of [28.52,30.26,31])slab(center,y,0,length+.65,.31,.84,trim);
    for(let i=1;i<length/2;i++)slab(center-length/2+2*i,29.43,.09,.09,1.4,.13,wall);
    const mid=angle?span/2:-span/2;
    slab(mid,7.2,0,span,16.4,.45,wall);
    for(const y of [1,5.82,10.78,15.23,15.65])
      slab(mid,y,.21,span+.56,.23,.68,trim);
    for(let i=0;i<span;i++)slab(mid-span/2+i+.5,14.96,.35,.29,.45,.51,trim);
    for(let i=0;i<n;i++){
      const u=(angle?1:-1)*(1.93+i*(span-2.8)/n),entry=i===3;
      arch(u,4,.32,.87,entry?.08:1.26,trim,0x173239);
      if(entry)for(const side of [-1,1]){
        slab(u+side*1.15,2.56,.42,.31,5.1,.6,trim);
        part(new T.BoxGeometry(1.75,.18,.83).rotateZ(-side*.4),trim,u+side*.78,5.42,.45);
      }
      for(const y of [8.15,12.87]){
        slab(u,y,.26,1.72,3.23,.25,trim);
        slab(u,y,.41,1.31,2.85,.1,glass);
        slab(u,y+.23,.48,1.36,.09,.08,recess);
        for(const dy of [-1.54,1.6])slab(u,y+dy,.4,1.97,.17,.41,trim);
      }
      part(new T.RingGeometry(1,1.21,12,1,0,Math.PI).scale(1,.54,1),trim,u,9.86,.53);
    }
    for(const y of [17.15,21.68,26.21]){
      slab(mid,y,0,span,.16,.1,0x888d8c);
      for(let i=0;i<4;i++)
        slab((angle?1:-1)*(4.6+i*3.19),y,.05,1.71,2.64,.19,glass);
    }
  }
  const {slab,part}=stoutFront(add,Math.PI/2,0,0);
  // Deep shadow behind the portico, continuous ribbons under the gable.
  slab(32,14,0,24,30,.2,recess);
  for(const y of [5.46,10,14.54,19.08,23.62,28.16])
    slab(32,y,.25,24.3,1.52,.94,wall);
  for(const x of [20,28,36,44])part(new T.CylinderGeometry(.35,.35,30,10),trim,x,14,.68);
  for(let i=0;i<12;i++)slab(28.6+i*1.32,16.72,.19,.13,22,.3,0x56616a);
  const gable=new T.Shape();
  gable.moveTo(27,28);gable.lineTo(32,31.8);gable.lineTo(37,28);
  part(new T.ExtrudeGeometry(gable,{depth:.6,bevelEnabled:false}),trim,0,0,.5);
  slab(32,5.24,.84,9,1.15,.41,trim);
  for(let i=0;i<5;i++)
    for(let j=i<3?0:3;j<5;j++)slab(46+j*3.3,26.21-i*4.53,0,1.74,2.68,.26,glass);
  slab(53,3,.86,18.3,.4,2.6,wall);
  slab(54,1.31,0,15,2.64,.2,glass);
}

// Legal House and The Old Bailey. The angled Lambton frontage cuts across
// the rectangular Ballance Street grid, leaving a terrace at the tower foot.
function wellingtonOldBailey(add,box){
  const white=0xe6e6df,blue=0x294f84,frame=0xbacbd5,green=0x114338,night=0x172633;
  function mass(points,y,h,color){
    const shape=new T.Shape(points.map(([x,z])=>new T.Vector2(x,-z)));
    add(new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false}).rotateX(-Math.PI/2),color,0,y,0);
  }
  mass([[5,0],[5,20],[-25,20],[0,-5]],-1,11,white);
  mass([[4,-2],[4,20],[-18,20]],10,37,white);
  box(-2,49,11,9,4,13,white);
  box(-6,52,14,7,4,8,0x9ba6ac);
  for(const [angle,x,z,length] of [[Math.PI/2,4,-2,22],[-3*Math.PI/4,4,-2,31.11],[0,-18,20,22]]){
    const {slab}=stoutFront(add,angle,x,z,angle===Math.PI/2);
    const width=length-2;
    slab(length/2,27.7,.07,width,32.6,.18,blue);
    for(let i=0;i<=18;i++)slab(length/2,11.4+i*1.81,.2,width,.083,.15,frame);
    const bays=Math.round(width/1.74);
    for(let i=0;i<=bays;i++)slab(1+width*i/bays,27.7,.21,.095,32.7,.16,white);
    for(let i=0;i<5;i++)slab((i+.5)*length/5,45.45,.04,2.53,1.85,.18,night);
  }
  for(const [angle,x,z,length] of [[Math.PI/2,5,0,20],[-3*Math.PI/4,0,-5,35.36]]){
    const {slab,part}=stoutFront(add,angle,x,z,angle===Math.PI/2);
    slab(length/2,2.21,0,length,2.34,.24,night);
    slab(length/2,6.86,0,length,3.18,.26,blue);
    for(let u=1;u<length;u+=2.15)slab(u,4.68,.18,.2,7.82,.22,white);
    for(const y of [5.23,7.49,8.55])slab(length/2,y,.22,length,.24,.35,white);
    part(new T.BoxGeometry(length,.18,3.67).rotateX(.32),0x3c4754,length/2,3.89,1.52);
    slab(length/2,3.15,3.21,length,.42,.19,green);
  }
  // Projecting balcony stack above the glazed rotunda.
  const {slab}=stoutFront(add,Math.PI,0,-2);
  slab(-1,29,-2,6,35,4.1,0x536679);
  for(let i=0;i<7;i++){
    const y=19+i*4.34;
    slab(-1,y,.98,6.45,.56,3.3,white);
    slab(-1,y+1.04,2.57,6.43,.1,.13,white);
    for(let j=0;j<21;j++)slab(-4+j*.3,y+.64,2.57,.06,.77,.08,frame);
  }
  const drum=(y,r,h,c)=>add(new T.CylinderGeometry(r,r,h,32),c,0,y,0);
  drum(6.86,5.07,15.72,white);
  drum(3.15,7.62,.44,green);
  add(new T.CylinderGeometry(5.11,7.61,1.07,32),0x3c4754,0,3.9,0);
  for(let i=-3;i<=5;i++){
    const {slab,part}=stoutFront(add,Math.PI+i*Math.PI/8,0,0);
    for(const y of [2.18,6.69,12.64])slab(0,y,5.05,1.32,y===2.18?1.69:3.07,.15,night);
    slab(0,6.73,5.15,1.37,.1,.09,frame);
    for(let j=0;j<3;j++)
      part(new T.TorusGeometry(.34,.036,4,9).scale(1,1.42,1).rotateZ(i+j),
        [0xff635b,0x69c7c8,0xe8ae47][j],0,11.87+j*.76,5.17);
  }
  drum(14.58,5.42,.37,white);
  add(new T.SphereGeometry(5,28,9,0,Math.PI*2,0,Math.PI/2).scale(1,.78,1),0x8995a0,0,14.76,0);
}

// Kaiwharawhara Rd faces -Z on the showroom side, Hutt Rd is at +X.
// LINZ Wellington City 2025 DSM BQ31_10000_0204, elevations above the
// ~3 m street. Street View: 2018/2021 road frontage, 2026 trade entrance.
function wellingtonTileSpace(add,box){
  const grey=0xb7bdbe,slate=0x626d76,frame=0x232933,glass=0x314452,orange=0xf99039;
  function glazing(x,y,w,h,cols,rows,trim=frame){
    box(x,y,10.94,w,h,.14,glass);
    for(let i=0;i<=cols;i++)box(x-w/2+i*w/cols,y,10.84,.065,h,.1,trim);
    for(let j=0;j<=rows;j++)box(x,y-h/2+j*h/rows,10.83,w,.062,.12,trim);
  }
  box(2,3.57,27.5,20,10.86,33,grey);
  box(2,9.08,27.5,20.08,.16,33.08,slate);
  glazing(6.5,6.16,8.5,1.52,9,1);
  glazing(4,1.16,3.8,3.28,3,1);
  box(4,2.25,10.76,3.8,.06,.07,frame);
  for(const x of [3.5,4.5])box(x,1,10.73,.045,.58,.09,grey);
  box(7.78,.9,10.91,2,2.76,.2,0x571956);
  for(let i=0;i<6;i++)box(2.51,3.3+i*.32,10.88,.22,.22,.1,orange);
  // The shallow peak belongs to the glazed bay alone.
  glazing(-3,5.89,9.7,6.22,10,4);
  wellingtonPediment(add,-3,9,11.8,9.7,.94,1.86,glass);
  for(let i=-4;i<=4;i++){
    const h=.94*(1-Math.abs(i)/5);
    box(-3+i*.97,9+h/2,10.84,.065,h,.1,frame);
  }
  for(const s of [-1,1])add(new T.BoxGeometry(5,.095,.2).rotateZ(-s*.191),frame,-3+s*2.425,9.47,10.82);
  for(const x of [-8,-3,2])box(x,10.55,11.14,.056,3,.056,slate);

  // Parking return, display window and separate loading bay.
  box(12.03,7.14,27.5,.09,3.87,33,slate);
  for(const z of [13.8,21,34.8,39.3]){
    box(12.1,5.96,z,.12,1.52,1.85,frame);
    box(12.17,5.96,z,.04,1.35,1.63,glass);
  }
  box(12.1,7.93,16,.14,2.32,10,0x272f78);
  for(let i=0;i<6;i++)box(12.2,7.06+.35*i,12.05,.08,.21,.21,orange);
  for(let i=0;i<6;i++)for(let j=0;j<6-i;j++)
    box(12.2,8.92-.29*j,20.8-.29*i,.07,.24,.24,[0x554692,0x725696,0x354788,orange][(i+2*j)%7%4]);
  box(12.05,4.08,19,.12,.91,16,slate);
  box(12.05,1.8,26.6,.12,3.65,.8,slate);
  box(12.09,1,21.4,.2,3,3.2,glass);
  for(const z of [19.8,21.4,23])box(12.21,1,z,.1,3,.08,frame);
  add(new T.BoxGeometry(1.34,.23,4.4).rotateZ(-.23),0x2c3a56,12.63,2.74,21.4);
  box(12.09,1.9,14.84,.2,3.36,4.57,0xf3ece8);
  box(12.21,1.9,14.84,.08,3.18,4.4,0xb99c9a);
  for(let i=0;i<10;i++)for(let j=0;j<6;j++)
    add(new T.BoxGeometry(.05,.18,.18).rotateX(Math.PI/4),frame,12.27,.6+j*.43,12.91+i*.42);
  box(12.07,1.32,40,.16,3.9,3.65,frame);
  for(let i=-2;i<10;i++)box(12.18,.15+i*.32,40,.11,.29,3.38,slate);

  // Adjoining workshops and the five northlight bays up the valley.
  box(-13.5,3,28,11,9.6,34,0x575757);
  for(const x of [-9.55,-12.15,-14.55,-17.32])glazing(x,4.72,2.04,1.64,2,1,0xc66c3d);
  glazing(-16,1.4,4,2.8,3,1);
  box(-10.91,1.6,10.92,5,3.2,.2,frame);
  box(-23.5,3.1,28,9,9.8,34,0xe2e0da);
  glazing(-21,5.9,3.8,3.8,4,4,grey);
  glazing(-25.4,4.35,4.84,3.7,5,4,grey);
  box(-21,1.6,10.9,3.7,3.2,.21,slate);
  glazing(-26.62,1.16,1.78,2.32,2,1,grey);
  box(-44,3.9,27,32,11.6,32,0x353f40);
  for(let i=0;i<5;i++){
    const x=-56.8+6.4*i;
    glazing(x,6.97,5.92,1.93,4,1);
    const roof=new T.Shape([new T.Vector2(-3.2,0),new T.Vector2(3.2,0),new T.Vector2(3.2,2)]);
    add(new T.ExtrudeGeometry(roof,{depth:31.8,bevelEnabled:false}),grey,x,9.7,11.2);
    box(x+3.2,10.74,27.1,.07,1.47,31.6,glass);
  }
  glazing(-34,2,11,2.6,8,2);
  box(-50,1.88,10.91,6,3.76,.2,slate);
}

// Leave both mapped Hutt Road access lanes open.
// Esri z19 and the parking-side Street View. The wall bays run across
// the apron. The island bays are angled, with an access lane on either side.
const TILE_SPACE_ROWS=[
  {x:14.8,z:31.5,count:4,pitch:2.55,yaw:90},
  {x:22.25,z:14.4,count:4,pitch:3.45,yaw:55}
];
function tileSpaceBay(row,i){
  const a=row.yaw*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  return (u,v)=>[row.x+c*u+s*v,row.z+i*row.pitch-s*u+c*v];
}
function wellingtonTileParking(strip){
  strip(12,15.2,11,30,0x626469);
  strip(12,17.5,30,43,0x626469);
  strip(19.7,24.8,10.9,28,0x626469);
  for(const row of TILE_SPACE_ROWS)for(let i=0;i<=row.count;i++)
    strip(-.045,.045,-2.45,2.45,0xe8ce79,.015,tileSpaceBay(row,i-.5));
}
function wellingtonTileCars(){
  const cars=[];
  for(const row of TILE_SPACE_ROWS)for(let i=0;i<row.count;i++){
    if(i===1)continue;
    const [x,z]=tileSpaceBay(row,i)(0,0);
    cars.push([['fit14','gti7','crv'][Math.floor(Math.random()*3)],Math.random(),x,z,row.yaw,false]);
  }
  return cars;
}
const TILE_SPACE_CARS=wellingtonTileCars();

// Low twin pump-house frontage opposite the showroom (DSM roof 6–7 m).
function wellingtonKaiWaterworks(add,box){
  const cream=0xe8dfc6,stone=0xb4b6bd;
  box(12.75,1.56,-14,5.2,5.16,6,cream);
  box(12.75,2.81,-10,5.3,.17,2.28,stone);
  box(12.75,.22,-10.52,4.92,.16,.73,0x656667);
  for(const s of [-1,1]){
    const x=12.75+s*5.68,door=s<0?0x49736d:0x54718b;
    box(x,1.64,-13,6.4,5.28,8,cream);
    box(x,-.05,-13,6.46,1.9,8.06,stone);
    box(x,4.22,-9,6.48,.18,.34,cream);
    if(s<0)wellingtonPediment(add,x,4.3,-9,6.4,.46,.34,cream);
    box(x,1.39,-8.91,1.94,2.78,.2,door);
    box(x,1.4,-8.78,.06,2.8,.08,0x354651);
    for(let i=0;i<5;i++)box(x,2.2+i*.1,-8.75,1.77,.046,.06,stone);
    box(x,2.96,-8.76,2.86,.19,.68,stone);
    for(const side of [-1,1]){
      box(x+side*2.89,2.36,-8.93,.27,3.49,.24,cream);
      const u=x+side*1.91;
      box(u,1.94,-8.94,.68,.99,.16,0x354651);
      box(u,1.94,-8.83,.045,.99,.06,stone);
      for(const y of [1.41,1.77,2.1])box(u,y,-8.82,.76,.055,.07,stone);
    }
  }
}

// Hutt Road return. Ridge runs perpendicular to the road.
function wellingtonFireplaceStudio(add,box){
  const black=0x22252c,rib=0x363943,trim=0xd2d3d1;
  box(0,2.55,0,16,8.9,18,black);
  wellingtonPediment((geo,color,x,y,z)=>add(geo.rotateY(Math.PI/2),color,z,y,-x),0,7,0,18,3.25,16,black);
  for(const s of [-1,1]){
    add(new T.BoxGeometry(16.24,.19,9.7).rotateX(s*Math.atan2(3.25,9)),trim,0,8.63,s*4.5);
    box(8.04,3.5,s*8.95,.16,7,.14,trim);
  }
  for(let i=-26;i<=26;i++){
    const h=10.25-Math.abs(i)/3*3.25/9;
    box(8.02,h/2,i/3,.09,h,.053,rib);
  }
  for(const [y,z,w] of [[7.65,4.2,1.2],[7.65,-.55,1.62],[7.15,-4.77,.87],
    [5.27,7.46,1.67],[5.27,2.93,1.16],[5.27,-.89,2.3],[5,-6.15,1.95],[2,5.46,1.53],[2,-.44,1.45]]){
    box(8.1,y,z,.14,1,w+.14,0x121820);
    box(8.19,y,z,.06,.85,w,0x68808b);
    box(8.24,y,z,.06,.88,.055,black);
  }
  box(8.1,.83,-4.98,.24,2.94,.93,0x121417);
  box(8.12,3.68,-6.62,.27,1.23,4.16,0xbc3528);
  box(7.9,-.32,15,.21,2.37,12,0x797771);
  box(7.9,1.49,15,.19,1.25,12,black);
  for(const z of [9,15,21])box(7.9,1,z,.18,2.32,.18,rib);
}

// Midland Park precinct. Both Stout Street buildings have gridded steel
// windows, but only State Insurance has the projecting stepped corner bays.
function midlandWindows(add,a,b,n,rows,base,step,corner=false){
  const dx=b[0]-a[0],dz=b[1]-a[1],width=Math.hypot(dx,dz)/Math.max(1,n);
  const angle=Math.atan2(-dz,dx),s=Math.sin(angle),c=Math.cos(angle);
  const slab=(u,y,v,w,h,d,color)=>add(new T.BoxGeometry(w,h,d).rotateY(angle),color,
    a[0]+c*u+s*v,y,a[1]-s*u+c*v);
  for(let i=0;i<n;i++){
    const u=(i+.5)*width,w=width*(corner?.79:.69);
    for(let j=0;j<rows;j++){
      const y=base+j*step;
      slab(u,y,.065,w,step*.62,.16,0x37424a);
      slab(u,y+.46,.16,w,.068,.05,0xa0a39d);
      for(const k of [-1,1])slab(u+k*w*.22,y,.155,.056,step*.62,.06,0xb6b7b0);
    }
  }
  return slab;
}

function wellingtonStateInsurance(add,box){
  const stone=0xebe9df,granite=0x656461,metal=0x404a4d;
  function solid(points,y,h,color){
    const shape=new T.Shape(points.map(([x,z])=>new T.Vector2(x,-z)));
    add(new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false}).rotateX(-Math.PI/2),color,0,y,0);
  }
  // The Quay elevation steps back in glazed pairs. The lower return
  // meets the north edge of the 147 podium, while the towers stand apart.
  const base=[[-12,-12],[-15,-3],[-15,0],[-14.2,.86],[-14.2,3.4],[-13.4,4.26],
    [-13.4,6.6],[-12.6,7.46],[-12.6,9.72],[-8,11],[-3,13],[9,15],
    [16,-3],[10,-10],[2,-21],[-3,-18],[-4,-16],[-7,-15],[-8,-13]];
  solid(base,-1,6,granite);
  solid(base,5,23.2,stone);
  solid([[-12.6,9.72],[9,18.04],[9,14.8],[-3,12.8],[-8,10.8]],-1,15,stone);
  for(let i=0;i<base.length;i++){
    const a=base[i],b=base[(i+1)%base.length],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
    const bays=i<8&&i>0?1:Math.max(1,Math.round(length/2.8));
    const back=i>=8&&i<=10;
    const slab=midlandWindows(add,a,b,back?0:bays,6,7,3.78,true);
    if(back){
      if(i<10)for(let j=0;j<4;j++)slab(length*.48,14.56+j*3.78,.06,1.08,1.88,.14,0x29363c);
      continue;
    }
    if(i>0&&i<8){
      for(let j=0;j<6;j++){
        const y=7+j*3.78;
        slab(length/2,y,.064,length,2.25,.14,0x35444e);
        slab(length/2,y-1.18,.12,length,.1,.27,metal);
        slab(0,y,.14,.095,2.31,.13,metal);
      }
    }
    slab(length/2,4.92,.1,length,.28,.37,metal);
    slab(length/2,2.69,.04,length*.7,3.24,.14,0x303739);
    for(let j=1;j<length/2;j++)slab(length*.15+j*1.4,2.69,.14,.071,3.25,.08,granite);
    if(i===0){
      const u=length/2;
      for(let j=0;j<4;j++)slab(u,4.1+j*.33,.39,4.6,.16,.65,granite);
      for(const side of [-1,1]){
        slab(u+side*1.47,1.65,.6,.09,3.3,.12,0xb59968);
        slab(u+side*.22,1.38,.7,.06,.8,.12,0xc4ae81);
        const x=u+side*2.35;
        for(const y of [.46,2.6,5.9,8.25])slab(x,y,.52,1.04,.14,1.13,0x878781);
        add(new T.SphereGeometry(.17,8,6),0x56866e,-12-.316*x-1.07,9.64,-12+.949*x-.36);
      }
      for(const x of [u-2.35,u+2.35]){
        slab(x,5,.51,.9,10,.99,granite);
        slab(x,8.95,1.06,.39,1.16,.37,0x528875);
      }
      slab(u,9.8,.67,5.7,1,1.04,granite);
      slab(u,3.45,.65,4.1,.31,1.25,0xb4a27c);
      slab(u,1.65,.36,3,3.3,.36,0x19262d);
      slab(u,1.65,.56,.09,3.3,.08,0xd0b385);
      slab(u,24.84,.6,length,.69,1.4,stone);
    }
  }
  const cap=[[-8,-14],[-14,3],[-10,8],[8,15],[16,-4],[10,-11]];
  solid(cap,28.2,11.8,0x365565);
  for(const y of [30.3,34.2,38.1]){
    box(-4.8,y,10.73,4.1,1.43,2.3,0x34464d);
    box(-4.8,y-.74,10.78,4.22,.17,2.43,metal);
  }
  for(let i=0;i<cap.length;i++){
    const a=cap[i],b=cap[(i+1)%cap.length],w=Math.hypot(b[0]-a[0],b[1]-a[1]);
    const angle=Math.atan2(a[1]-b[1],b[0]-a[0]);
    for(let j=0;j<15;j++)for(const k of [-1,1]){
      const dx=w*.275*k;
      add(new T.BoxGeometry(w*.45,.17,1.08).rotateY(angle),metal,
        (a[0]+b[0])/2+Math.cos(angle)*dx,28.6+j*.79,(a[1]+b[1])/2-Math.sin(angle)*dx);
    }
  }
  box(1,43,-1,9,6,16,0xabaeab);
  box(9,41.45,-3,3,3,12,0x929796);
}

function wellingtonDepartmental(add,box){
  const tile=0xd9d9ce,base=0x807f76;
  // Street recess between two projecting wings. Rear wing faces the service court.
  function wing(x,z,w,d,h){
    box(x,2,z,w,6,d,base);
    box(x,(h+5)/2,z,w,h-5,d,tile);
    box(x,h,z,w+.25,.44,d+.25,0xabaea7);
  }
  wing(0,-5,60,34,32);
  for(const x of [-22,22]){
    const outline=[[x-8,-22],[x+8,-22]];
    for(const s of [1,-1]){
      for(let i=0;i<=5;i++){
        const a=(i+(s<0?5:0))*Math.PI/10;
        const p=[x+s*5.6+2.4*Math.cos(a),-29.6-2.4*Math.sin(a)];
        if(i){
          const q=outline[outline.length-1],slab=midlandWindows(add,q,p,1,0,0,0);
          for(let j=0;j<7;j++){
            const y=j?6.8+(j-1)*3.63:2.7;
            slab(.375,y,.045,.73,j?2.25:2.86,.14,0x37424a);
            slab(.375,y+.46,.12,.75,.065,.05,0xb6b7b0);
          }
        }
        outline.push(p);
      }
    }
    wellingtonFootprint(add,outline,-1,5,base);
    wellingtonFootprint(add,outline,5,27.2,tile);
  }
  wing(-13,20,34,16,30);
  for(const [x,z,u,v,n,rows] of [
    [27.6,-32,16.4,-32,4,6],[14,-29.6,14,-22,3,6],[14,-22,-14,-22,9,7],
    [-14,-22,-14,-29.6,3,6],[-16.4,-32,-27.6,-32,4,6],
    [-30,-29.6,-30,-15,5,6],[-30,-15,-30,28,13,7],
    [-30,28,4,28,10,7],
    [30,12,30,-20,10,7],[30,-20,30,-29.6,4,6]]){
    const slab=midlandWindows(add,[x,z],[u,v],n,rows,6.8,3.63);
    const w=Math.hypot(x-u,z-v);
    for(let j=0;j<n;j++)slab((j+.5)*w/n,2.7,.08,w/n*.63,2.86,.19,0x344047);
    for(let j=0;j<rows;j++)slab(w/2,5.2+j*3.63,.05,w,.086,.15,0xb1b0a5);
  }
  for(const x of [-22,22]){
    for(let j=0;j<6;j++)slabCourse(x,5.15+j*3.63);
    function slabCourse(x,y){
      box(x,y,-32.13,11.2,.19,.32,0xbcbdb5);
      box(x,y+2.97,-32.12,11.2,.09,.24,0xc8c7bd);
    }
    for(let i=-1.5;i<=1.5;i++)box(x+i*2.8,2.7,-32.18,.09,2.86,.12,0x979996);
  }
  box(0,4.2,-23,9,.46,2.3,base);
  box(0,2,-22.25,5,4,.45,0x202834);
  for(const x of [-22,22])add(new T.CylinderGeometry(.065,.09,7,8),tile,x,30.5,-31);
  box(-2,34,-4,40,4,25,0x979b9a);
  box(-2,37,-11,36,2,8,0x737a7c);
  box(-2,36.2,4,26,.45,9,0x455765);
  for(let i=-12;i<=12;i+=2)box(i-2,36.5,4,.12,.19,9,tile);
  for(let i=-3;i<=3;i++)box(i*3,38.55,-11,2.53,1.1,3,tile);
}

function wellingtonNtt(add,box){
  const stone=0xe2dfd4,glass=0x28475d,blue=0x1c374d;
  box(0,8,1,46,20,52,stone);
  box(0,19,0,44,2,48,0xabaeac);
  for(const side of [-1,1]){
    for(let j=0;j<3;j++)box(-5,3+j*5,1+side*26.04,32,3.7,.18,glass);
    for(let i=-20;i<=10;i+=5)box(i,8,1+side*26.23,.42,16,.56,stone);
  }
  box(-23.1,8,0,.3,16,32,glass);
  for(let i=-15;i<=15;i+=5)box(-23.45,8,i,.74,16,.55,stone);
  for(let j=0;j<3;j++)box(-23.39,5+j*5,0,.54,1,32,stone);
  box(-24,4.34,0,2.7,.35,33,stone);
  box(-23.78,8,0,.66,16,6,0x50778a);
  for(let i=-2;i<=2;i++)box(-24.17,8,i*1.36,.17,16,.115,0xa9bec0);
  for(const y of [3.1,6.5,9.9,13.3])box(-24.18,y,0,.16,.12,6,0x96a9ae);
  for(const side of [-1,1]){
    box(-24.32,1.56,side*1.14,.2,3.12,2.19,0x233943);
    box(-24.46,1.56,side*.21,.11,.86,.08,stone);
    for(let i=0;i<3;i++)box(-24.3-i*.34,.36-i*.13,side*7.7,.84,.72,9,0xacaaa3);
  }
  // Rounded curtain wall, alternating white spandrels and dark glass.
  function band(w,d,r,y,h,color){
    const p=new T.Shape();
    p.moveTo(-w+r,-d);p.lineTo(w-r,-d);p.absarc(w-r,-d+r,r,-Math.PI/2,0);
    p.lineTo(w,d-r);p.absarc(w-r,d-r,r,0,Math.PI/2);
    p.lineTo(-w+r,d);p.absarc(-w+r,d-r,r,Math.PI/2,Math.PI);
    p.lineTo(-w,-d+r);p.absarc(-w+r,-d+r,r,Math.PI,1.5*Math.PI);
    add(new T.ExtrudeGeometry(p,{depth:h,bevelEnabled:false,curveSegments:4}).rotateX(-Math.PI/2),color,0,y,0);
  }
  band(18,15,5,19,59,glass);
  for(let i=0;i<16;i++)band(18.24,15.24,5.2,20+i*3.62,1.34,stone);
  for(const side of [-1,1]){
    box(0,49,side*15.53,7,60,.75,blue);
    box(18.55*side,49,0,.76,60,7,blue);
    for(let j=-6;j<=6;j++){
      box(j*2,49,side*15.07,.074,58,.1,0x72909d);
      if(Math.abs(j)<=5)box(side*18.07,49,j*2,.1,58,.074,0x72909d);
    }
  }
  band(16.5,14,10,78,8,0x527688);
  band(16.65,14.15,10,85.6,.58,stone);
  add(new T.CylinderGeometry(6.8,6.8,2,32),stone,0,87,0);
}

// Park origin is 39 m west along the NTT podium axis.
function midlandGarden(strip){
  strip(-13,16,-26,27,0xb7a89b);
  for(const z of [-23,5])strip(-7,5,z,z+16,0x597b42,.025);
  for(const x of [-11,-8,6])strip(x,x+.34,-26,27,0x82766c,.04);
  for(const z of [-24,-6,3,22])strip(-13,16,z,z+.35,0x84796f,.045);
}
function wellingtonMidlandPark(add,box){
  const rim=0x9a9489,wood=0x875939,steel=0x455657;
  for(const z of [-23,5]){
    for(const x of [-7,5])box(x,.14,z+8,.36,.52,16,rim);
    for(const end of [z,z+16])box(-1,.14,end,12,.52,.36,rim);
    for(const x of [-5,0,5]){
      for(const y of [.39,.52])box(x,y,z===5?4: -6,3,.13,.64,wood);
      for(const side of [-1,1])box(x+side,.2,z===5?4:-6,.16,.5,.58,steel);
    }
  }
  for(const z of [-21,-14,-7,7,14,21]){
    for(const x of [-10,7]){
      add(new T.CylinderGeometry(.12,.21,3.65,8),0x554136,x,1.68,z);
      add(new T.DodecahedronGeometry(2.45,0),x<0?0x456638:0x648348,x,4.65,z);
    }
    box(-8.7,1.68,z,.14,3.6,.14,steel);
  }
  for(const z of [-14,14]){
    box(-9.4,3.52,z,2.92,.14,19,0x7e9394);
    for(let i=-9;i<=9;i++)box(-9.4,3.64,z+i,3.05,.13,.1,steel);
  }
  // Nga Korerorero, twin bronze figures leaning over the pool.
  box(10.9,.19,-1.92,7.6,.54,5.8,rim);
  box(10.9,.47,-1.92,7.12,.055,5.33,0x548487);
  for(const side of [-1,1]){
    box(10.9,.51,-1.92+side*2.72,7.6,.21,.23,rim);
    box(10.9+side*3.66,.51,-1.92,.24,.21,5.35,rim);
    add(new T.CylinderGeometry(.31,.28,.21,12),rim,10+side*.61,.48,-1.92);
  }
  for(const sign of [-1,1]){
    const z=-1.92+sign*1.58;
    add(new T.CylinderGeometry(1.06,.76,.54,8).scale(1.6,1,1),0x736e66,11,.69,z);
    const line=new T.CatmullRomCurve3([new T.Vector3(10.5,.97,z),new T.Vector3(10.94,2.2,z),
      new T.Vector3(11.48,2.86,z-sign*.33),new T.Vector3(11.76,2.8,z-sign*.8)]);
    add(new T.TubeGeometry(line,10,.105,6,false),0x614735);
    const leg=new T.LineCurve3(new T.Vector3(11.55,.97,z),line.getPoint(.41));
    add(new T.TubeGeometry(leg,2,.076,6,false),0x614735);
    add(new T.SphereGeometry(.23,9,7).scale(.75,1.6,.72),0x795339,11.07,2.23,z);
    add(new T.SphereGeometry(.22,9,7),0x806046,11.78,2.8,z-sign*.8);
    add(new T.CylinderGeometry(.026,.036,2.12,6),0xb1d8d5,11.78,1.57,z-sign*.8);
  }
}

// 9 Stout Street. The northwest deck corner is (0,0), +X runs to
// Whitmore, +Z down Ballance. The internal circulation is a game layout.
const STOUT_RISE=3.1,STOUT_ROOF=6*STOUT_RISE;
function stoutParkedCars(){
  const cars=[];
  for(let i=1;i<=6;i++)for(const j of [0,3,5]){
    cars.push([['fit14','hybrid12','gti7'][(i+j)%3],(i+j)/13,3.4,15+3*j,90,false,i*STOUT_RISE]);
  }
  return cars;
}
function stoutDecks(){
  const parts=[],edge=0xd6d4ca;
  function slab(l,r,b,f,y,slope=0){
    parts.push({kind:'floor',x:(l+r)/2,z:(b+f)/2,y:y-.13,w:r-l,d:f-b,h:.26,slope,color:0x737679});
  }
  function wall(x,z,w,d,y,h,color=edge){
    parts.push({kind:'wall',x,z,w,d,y:y+h/2,h,slope:0,color});
  }
  for(let i=0;i<=6;i++){
    const y=i*STOUT_RISE;
    slab(0,39,4.5,13,y);
    slab(4.5,39,1,4.5,y);
    slab(0,14,13,34,y);
    slab(23,39,13,30,y);
    slab(23,26,30,34,y);
    slab(0,26,34,46,y);
    if(i<6)slab(14,23,13,34,y+STOUT_RISE/2,STOUT_RISE/21);
    if(i){
      wall(21.75,1.14,34.5,.28,y,1.18);
      wall(.14,25.25,.28,41.5,y,1.18);
    }
    wall(38.86,15.5,.28,29,y,1.18);
    wall(32.5,29.86,13,.28,y,1.18);
    wall(25.86,38,.28,16,y,1.18);
    wall(13,45.86,26,.28,y,1.18);
  }
  slab(30,38,-8,1,0);
  // Block the visually rounded corner beyond the usable part of the slab.
  wall(2.25,4.55,4.5,.24,0,STOUT_ROOF+1);
  wall(4.55,2.25,.24,4.5,0,STOUT_ROOF+1);
  // Full-height dividers stop a vehicle crossing between ramp and aisle.
  for(const x of [14,23])wall(x,23.5,.26,21,0,STOUT_ROOF+1);
  wall(18.5,34,9,.24,0,2.2);
  wall(18.5,13,9,.24,STOUT_ROOF,1.1);
  wall(15,1.3,30,.6,0,3.1);
  wall(.32,23,.64,46,0,3.1);
  wall(26.5,3,5.4,5,0,26);
  for(const x of [4.5,13,22,30,38.65])wall(x,1.36,.46,.48,0,STOUT_ROOF);
  for(const z of [4.5,12,21,30,39,45.6])wall(.36,z,.5,.48,0,STOUT_ROOF);
  for(const [,,x,z,,,y] of stoutParkedCars())parts.push({kind:'car',x,z,y:y+.735,w:4.5,h:1.47,d:1.9,slope:0});
  return parts;
}
function stoutParkingContact(origin,yaw,base){
  return wellingtonGarageContact(origin,yaw,base,stoutDecks(),0);
}
function wellingtonStoutParking(add,box){
  const white=0xe5e1d8,dark=0x2a3943,glass=0x3b7686,blue=0x274d86;
  for(const p of stoutDecks()){
    if(p.kind==='car')continue;
    const g=new T.BoxGeometry(p.w,p.h,p.d);
    if(p.slope){
      const v=g.attributes.position;
      for(let i=0;i<v.count;i++)v.setY(i,v.getY(i)+p.slope*v.getZ(i));
      g.computeVertexNormals();
    }
    add(g,p.color,p.x,p.y,p.z);
  }
  // Repeated directions on the approach, return aisle and ramp.
  function arrow(x,y,z,a){
    for(const k of [-1,1])add(new T.BoxGeometry(1.22,.022,.16).rotateY(a+k*.69),0xf7cf4c,
      x+Math.sin(a)*k*.37,y+.022,z+Math.cos(a)*k*.37);
  }
  arrow(29,0,9,0);
  arrow(34,0,5,-Math.PI/2);
  for(let i=0;i<6;i++){
    const y=i*STOUT_RISE;
    arrow(18.5,y,11,Math.PI/2);
    arrow(9,y+STOUT_RISE,29,-Math.PI/2);
    for(const z of [16,23,30]){
      const deck=y+(z-13)*STOUT_RISE/21;
      if(i<5)box(18.5,deck+2.71,z,3.4,.085,.34,0xfff6da);
      for(const x of [14.17,22.83]){
        add(new T.BoxGeometry(.085,.28,7.13).rotateX(-Math.atan(STOUT_RISE/21)),blue,x,deck+1,z);
        box(x,deck+.95,z,.14,.7,.4,0xffc345);
      }
    }
  }
  function corner(r,y,h,color){
    add(new T.CylinderGeometry(r,r,h,20,1,false,Math.PI,Math.PI/2),color,4.5,y,4.5);
  }
  for(let i=1;i<=6;i++){
    const y=STOUT_RISE*i;
    corner(4.5,y+.44,1.4,white);
    corner(4.28,y+1.19,.12,glass);
    corner(4.53,y+.13,.11,0x898c89);
    corner(4.12,y-.91,1.22,dark);
    box(.04,y+1.19,25.25,.14,.12,41.5,glass);
    box(21.75,y+1.19,1.03,34.5,.12,.14,glass);
    for(let j=0;j<=7;j++)box(3.33,y+.014,13.5+j*3,5.56,.026,.09,white);
    for(let j=0;j<=5;j++)box(35.65,y+.014,11+j*3,5.7,.026,.09,white);
    for(const z of [8,39])for(const k of [-1,1])
      add(new T.BoxGeometry(1.4,.024,.18).rotateY(k*.6),0xffca47,13.3,y+.016,z+k*.38);
  }
  // Glazed lift shaft and the round rooftop parking beacon.
  box(26.5,12,.22,5.4,24,.61,glass);
  for(let j=0;j<=4;j++)box(23.8+j*1.35,12,-.14,.088,24,.12,white);
  for(let i=0;i<=12;i++)box(26.5,i*2,-.14,5.4,.09,.11,0x92b2b1);
  box(26.5,26.1,3,6.55,.34,6.3,0x6f9594);
  for(const a of [.1,.77,1.48])add(new T.CylinderGeometry(.08,.08,2.6,8),dark,
    4.5-4.16*Math.cos(a),21,4.5-4.16*Math.sin(a));
  corner(4.75,22.52,.25,0x628789);
  corner(4.44,21.87,1.09,dark);
  box(17,10.2,.84,7.9,15.2,.38,white);
  box(17,10.2,.6,7.5,14.8,.16,blue);
  box(34,3.18,.42,8,.56,2.26,blue);
  for(const x of [30.65,37.4])box(x,1.05,1,.31,2.1,.31,0xefbd42);
  box(.08,1.42,25,.32,2.94,42,dark);
  box(-.66,2.88,25,2,.22,42,0x6d8485);
  for(let z=5;z<46;z+=2.6)box(-.14,1.38,z,.22,2.82,.12,white);
  box(11.9,1.45,.98,23,2.9,.19,dark);
  corner(5.68,2.96,.55,white);
  corner(4.48,1.32,2.68,dark);
  for(let i=0;i<=5;i++){
    const a=i*Math.PI/10;
    box(4.5-4.5*Math.sin(a),1.3,4.5-4.5*Math.cos(a),.14,2.6,.14,white);
  }
}

function wellingtonMissions(add,box){
  const stone=0xe9e3d6,trim=0xfffaec,glass=0x283136,roof=0x9e5149;
  box(0,6.35,0,13.6,14.7,28,stone);
  const pitch=Math.atan2(3.75,6.8);
  for(const side of [-1,1])
    add(new T.BoxGeometry(8,.24,28.5).rotateZ(-side*pitch),roof,side*3.4,15.52,0);
  function gable(face,y,w,h){
    const shape=new T.Shape();
    shape.moveTo(-w/2,0);shape.lineTo(0,h);shape.lineTo(w/2,0);shape.closePath();
    face.part(new T.ExtrudeGeometry(shape,{depth:.35,bevelEnabled:false}),stone,0,y,0);
    for(const side of [-1,1])face.part(new T.BoxGeometry(Math.hypot(w/2,h),.28,.48)
      .rotateZ(-side*Math.atan2(h,w/2)),trim,side*w/4,y+h/2,.24);
    for(let j=-1;j<=1;j++)face.slab(j*.56,y+.75,.39,.18,.7,.13,glass);
  }
  for(const side of [-1,1]){
    const end=stoutFront(add,side<0?Math.PI:0,0,side*14);
    gable(end,13.58,13.8,3.87);
    for(const y of [.55,5.54,6.06,13.48])end.slab(0,y,.18,14,.28,.55,trim);
    end.arch(0,10.94,.19,1.85,6.6,trim,glass);
    end.arch(0,3.11,.22,1.18,0,trim,glass);
    for(const k of [-1,1]){
      end.slab(k*2.55,7,.35,.62,14,.53,trim);
      for(const y of [2.95,9.4]){
        end.slab(k*4.57,y,.11,1.23,3.42,.26,glass);
        end.slab(k*4.57,y+1.87,.22,1.91,.32,.41,trim);
      }
      end.slab(k*.74,9.42,.35,.1,5.65,.11,0x151d21);
      end.part(new T.TorusGeometry(.38,.09,6,16),trim,k*2.05,12.52,.31);
    }
    for(const k of [-1,1]){
      for(const y of [1.06,5.3,6.33,12.72,13.21])end.slab(k*2.55,y,.48,.95,.21,.74,trim);
      for(const y of [3,9.4])end.slab(k*4.57,y,.26,1.25,.1,.12,0x626462);
      end.slab(k*1.62,2,.4,.49,4,.47,trim);
    }
    for(let j=-4;j<=4;j++)end.slab(j*.49,5.18,.45,.18,.39,.37,0xb1aa9d);
    end.slab(0,9.3,.38,3.72,.14,.09,glass);
    end.slab(0,4.88,.5,4.7,.32,1.08,trim);
  }
  const side=stoutFront(add,Math.PI/2,6.8,0);
  for(const y of [.56,5.54,6,13.46])side.slab(0,y,.18,28,.31,.5,trim);
  for(let j=-4;j<=4;j++){
    const x=j*3;
    side.slab(x,3,.13,1.22,3.4,.28,glass);
    side.arch(x,11.37,.15,.76,6.65,trim,glass);
    side.slab(x,9,.28,.09,4.61,.11,glass);
  }
  for(const z of [-8,8])gable(stoutFront(add,Math.PI/2,6.8,z),13.58,7,2.17);
}

function wellingtonWhitmore(add,box){
  const red=0xb03943,glass=0x374452,white=0xe0e1dc;
  box(0,17.4,0,25,36.8,29,white);
  box(0,37,0,23,2.45,27,0x949899);
  box(0,39.35,0,10,3,8,0xbdbfbd);
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2,w=i%2?29:25;
    const {slab}=stoutFront(add,a,Math.sin(a)*(i%2?12.5:14.5),Math.cos(a)*(i%2?12.5:14.5));
    slab(0,1.8,.11,w,3.8,.3,glass);
    slab(0,3.7,.86,w+.22,.36,2.1,0x46454a);
    for(let j=0;j<10;j++)slab((j/10-.5)*w,1.78,.32,.115,3.55,.23,0xabaea8);
    for(const k of [-1,1])slab(k*2.13,1.56,.39,.46,3.12,.39,red);
    for(let j=0;j<10;j++){
      const y=5.48+j*3.02;
      slab(0,y,.09,w,1.73,.22,glass);
      slab(0,y+.93,.49,w,.18,1.21,white);
      slab(0,y+.54,.26,w,.09,.16,white);
    }
    for(let j=0;j<=5;j++)slab((j/5-.5)*w,19.69,.53,.48,31.65,1.16,red);
    for(let j=1;j<20;j++)if(j%4)slab((j/20-.5)*w,19.35,.24,.056,30,.066,0xacaeaa);
    slab(0,35.67,.3,w+1.1,.59,1.5,white);
  }
}
// See reference/clyde-quay.md. Local +Z points towards Herd Street.
// The mapped service loop crosses below the apartments around local z=-59.
const clydeRuns=[[-112,-64],[-54,97]];
function clydeContact(origin,yaw,base){
  const parts=[{kind:'floor',x:0,z:2,w:36,h:.4,y:-.2,d:246,slope:0}];
  for(const [a,b] of clydeRuns)for(const s of [-1,1])
    parts.push({kind:'wall',x:s*9.7,z:(a+b)/2,w:.24,d:b-a,h:5,y:2.5});
  for(const z of [-112,-64,-54,97])parts.push({kind:'wall',x:0,z,w:19.4,d:.24,h:5,y:2.5});
  return wellingtonGarageContact(origin,yaw,base,parts,0);
}
function clydeWharf(add,box){
  const {beam,white,steel,glass}=queensKit(add,box),zinc=0xb7c4c9,rail=0x7b9da5;
  const slab=(points,a,b,c)=>wellingtonFootprint(add,points,a,b,c);
  slab([[-18,129],[-18,-116],[-12,-122],[12,-122],[18,-116],[18,129]],-1.4,0,0xb6aea0);
  for(const s of [-1,1]){
    // Keep the road verge behind a continuous outer fender on the sea side.
    if(s===1){
      box(19.85,-1.64,3,4.1,3.22,236,0x777b7a);
      box(21.84,-.23,3,.25,.37,236,steel);
      for(let z=-114;z<121;z+=6)box(22,-1.38,z,.43,2.8,.54,0x544a41);
    }
    box(s*17.86,-1.46,6,.32,3.1,244,steel);
    box(s*17.98,-.28,6,.25,.38,244,0xada9a1);
    for(let i=-114;i<129;i+=6){
      box(s*17.62,-2,i,.59,4,.66,0x554941);
      if(Math.abs(i%12)===6)box(s*17.48,.33,i,.42,.76,.42,steel);
    }
  }
  for(const [a,b] of clydeRuns){
    box(0,2.37,(a+b)/2,19.4,4.8,b-a,glass);
    for(let z=a;z<b;z+=3)for(const s of [-1,1]){
      box(s*9.74,2.4,z,.15,4.8,.13,white);
      box(s*9.74,3.65,z+1.5,.15,.1,3,white);
    }
  }
  // Recessed glazing behind projecting decks and angled structural ribs.
  for(const [a,b,n] of [[-112,-64,3],[-64,80,2]]){
    const len=b-a,mid=(a+b)/2,top=5+n*3.5;
    box(0,5+n*1.75,mid,19.2,n*3.5,len,0x284453);
    for(let i=0;i<=n;i++){
      const y=5+3.5*i;
      box(0,y,mid,24.8,.38,len,white);
      if(i===n)break;
      for(const s of [-1,1]){
        box(s*12.22,y+.71,mid,.1,1,len,rail);
        box(s*12.23,y+1.23,mid,.13,.07,len,white);
        for(let z=a+1;z<b;z+=2)box(s*9.65,y+1.8,z,.15,3.4,.09,zinc);
      }
    }
    for(const s of [-1,1])for(let z=a;z<=b;z+=6){
      if(z!==-58)beam([s*10,.12,z],[s*12.2,5,z],.2,white);
      box(s*11,top/2+2.5,z,2.7,top-5,.18,white);
    }
    for(const s of [-1,1]){
      add(new T.BoxGeometry(12.65,.35,len).rotateZ(-s*.21),zinc,s*6.15,top+1.46,mid);
      box(s*4,top+.74,mid,8,1.4,len,steel);
    }
    for(let z=a+6;z<b;z+=18)box(0,top+2.83,z,2.2,.29,3.4,white);
  }
  // Glazed prow and the terminal's sheltered ground-floor arcade.
  for(let x=-9;x<=9;x+=1.5)box(x,2.35,-112.08,.12,4.7,.14,white);
  for(const s of [-1,1]){
    for(let i=0;i<=5;i++){
      const x=i*1.6;
      box(s*x,10.15,-120+x*.5,.12,10.7,.15,zinc);
    }
    beam([s*8,0,-114],[s*8,5,-116],.24,white);
    beam([s*3,0,-116],[s*3,5,-118.5],.22,white);
  }
  const nose=[[-11.8,-111],[-8,-116],[0,-120],[8,-116],[11.8,-111]];
  slab(nose,4.8,15.5,glass);
  for(let y=5;y<=15.5;y+=3.5)slab(nose,y-.18,y+.18,white);
  box(5,9,99,14,18,38,white);
  for(let z=99;z<118;z+=3){
    box(-2.1,10,z,.24,12,2.7,glass);
    box(-2.1,2,z,.24,3.8,2.7,steel);
  }
  box(-5,6,89,10,12,18,steel);
  for(let i=0;i<4;i++){
    box(5,6+i*3.3,118.1,13,2.6,.2,glass);
    box(12.1,6+i*3.3,99,.25,2.6,36,glass);
    box(12.6,4.5+i*3.3,99,1.4,.32,38,white);
  }
  for(let z=82;z<=118;z+=6)box(12.3,11,z,.45,14,.28,white);
  box(3,19,99,6,2,8,zinc);
  box(0,15,24,5,5,6,white);
  add(new T.CylinderGeometry(.09,.4,17,10),white,0,26,24);
  for(const s of [-1,1]){
    beam([0,30,24],[0,17,24+s*4],.08,steel);
    add(new T.CylinderGeometry(1.6,1.6,.18,24).rotateZ(Math.PI/2),steel,s*2.56,15,24);
    add(new T.CylinderGeometry(1.42,1.42,.2,24).rotateZ(Math.PI/2),white,s*2.59,15,24);
    for(const [y,z] of [[.95,0],[-.3,.65]])beam([s*2.72,15,24],[s*2.72,15+y,24+z],.08,steel);
  }
}

// Herd Street forecourt, metres in the Chaffers Dock frame. Keep the two
// mapped drives at z=-12 and z=2 open all the way to the street.
function chaffersDockLot(){
  const rows=[[40,-21,10,0],[26,-5,7,1],[26,21,9,0],[65,7,7,1]];
  const cars=[],types=['fit14','nhw20','crv','hybrid12','gti7','cl7','fit08','f56'];
  function bay(x,z,side,u,v){return side?[x+v,z+u]:[x+u,z+v]}
  for(const [j,[x,z,n,side]] of rows.entries())for(let i=0;i<n;i++){
    const k=(i*31+j*17+7)%97;
    if(k>63)continue;
    const [a,b]=bay(x,z,side,(i+.5)*2.6,2.65);
    cars.push([types[k%types.length],k/97,a,b,side?90:180]);
  }
  function paint(strip){
    const paint=0xeee8d9;
    strip(24,71,-22,27,0x585b5c);
    strip(71,76.8,-22,27,0x777976);
    for(const [x,z,n,side] of rows){
      const at=(u,v)=>bay(x,z,side,u,v);
      strip(0,n*2.6,0,.11,paint,.016,at);
      for(let i=0;i<=n;i++)strip(i*2.6,i*2.6+.1,0,5.3,paint,.016,at);
    }
    for(const z of [-12,2])for(let x=60;x<76;x+=4)
      strip(x,x+2,z-.07,z+.07,0xf5cb71,.016);
    for(const [a,b] of [[7,8],[16,17]])strip(50,61,a,b,0xaca797,.016);
    for(const [a,b] of [[50,51],[60,61]])strip(a,b,8,16,0xaca797,.016);
    strip(51,60,8,16,0x707960,.016);
    for(const [a,b] of [[-22,-15.5],[-8.5,-1.5],[5.5,27]])
      strip(71,73,a,b,0xbfb49f,.016);
  }
  return {name:'Chaffers Dock parking',paint,cars:()=>cars,carOrigin:[50,2],
    clear:(x,z)=>x>=24&&x<=77&&z>=-22&&z<=27};
}

function chaffersDock(add,box){
  const {white,steel,glass,beam,dining}=queensKit(add,box);
  const wall=0xe6dfcd;
  // L-shaped former Post and Telegraph building, layered penthouse and atrium.
  box(-8,12,13,66,24,16,wall);
  box(-26,12,-6,19,24,23,wall);
  box(-7,25.36,13,60,2.72,12,glass);
  box(-26,25.36,-5,16,2.72,24,glass);
  for(const [x,z,w,d] of [[-7,13,61,13],[-26,-5,17,25]])
    box(x,26.85,z,w,.32,d,white);
  function facade(x,z,n,dx,dz,levels){
    const panel=(t,y,w,h,offset,c)=>box(x+t*dx+offset*dz,y,z+t*dz-offset*dx,
      dx?w:.15,h,dz?w:.15,c);
    for(let k=0;k<n;k++){
      const t=k*3+1.5;
      panel(t,2.1,2.73,4.24,.04,glass);
      panel(t-1.4,2.2,.25,4.42,.15,white);
      for(let j=0;j<levels;j++){
        const y=6.04+j*3.2;
        panel(t,y,2.33,2.04,.04,0x293e49);
        panel(t,y,2.15,1.88,.1,glass);
        panel(t,y,.085,2,.18,steel);
        panel(t,y+.52,2.28,.085,.18,steel);
      }
    }
    for(const y of [4.36,4.88,levels*3.2+4.45,levels*3.2+4.99])
      panel(n*1.5,y,n*3,.2,.24,white);
  }
  facade(25,21,22,-1,0,6);
  facade(-41,20,5,0,-1,6);
  facade(-35.5,5,7,0,-1,6);
  facade(-35.5,-17.5,6,1,0,6);
  facade(-16.5,-16,7,0,1,6);
  facade(-16,5,13,1,0,6);
  facade(25,5,5,0,1,6);
  box(18,7,-14,42,14,14,white);
  facade(-3,-21,14,1,0,3);
  facade(39,-21,4,0,1,3);
  facade(39,-7,14,-1,0,3);
  box(18,14.16,-14,43,.32,15,steel);
  box(-8,8,-1,18,.32,12,0x79939b);
  for(let x=-16;x<=1;x+=3)beam([x,8.23,-7],[x,8.23,5],.1,white);
  box(-8,4.26,22.5,66,.26,3.2,steel);
  for(let x=-30;x<21;x+=8)dining(x,24,0x964c39);
}

function chaffersMarina(add,box){
  const {white,steel,beam}=queensKit(add,box);
  // World Imagery, long pontoons run WNW from the wharf's western face.
  function jetty(a,b,w,h=.64){
    const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
    add(new T.BoxGeometry(len,.54,w).rotateY(-Math.atan2(dz,dx)),0xa5957e,
      (a[0]+b[0])/2-700,h-.27,(a[1]+b[1])/2-310);
    for(let i=0;i<=len;i+=10)box(a[0]+dx*i/len-700,.48,a[1]+dz*i/len-310,.35,2.1,.35,steel);
  }
  jetty([584,207],[782,176],4,1.18);
  jetty([772,193],[805,412],2.8);
  const hull=new T.Shape([[-1.85,5.7],[-2.12,-1],[-1.55,-4],[0,-7],[1.55,-4],[2.12,-1],[1.85,5.7]].map(([x,z])=>new T.Vector2(x,-z)));
  let count=0;
  for(const [x,z,end] of [[688,202,769],[613,254,778],[661,293,786],[678,348,795],[715,406,801]]){
    const endZ=z-(end-x)*.15;
    jetty([x,z],[end,endZ],2);
    for(let u=x+3;u<end-4;u+=6){
      const v=z-(u-x)*.15;
      for(const s of [-1,1]){
        if((x===688&&s<0)||(x===715&&s>0))continue;
        const k=count++;
        if(k%2===0)jetty([u-3,v],[u-3+s*1.46,v+s*9.7],.56,.52);
        if(k%11===3||k%13===7)continue;
        const X=u+s*1.26-700,Z=v+s*8.4-310;
        const angle=.149+(s<0?Math.PI:0);
        add(new T.ExtrudeGeometry(hull,{depth:1.55,bevelEnabled:false}).rotateX(-Math.PI/2).rotateY(angle),
          k%9===0?0x304966:white,X,-.52,Z);
        add(new T.BoxGeometry(2.9,.71,5.4).rotateY(angle),0x536676,X,1.32,Z);
        add(new T.BoxGeometry(3,.24,5.55).rotateY(angle),white,X,1.79,Z);
        if(k%5===0)continue;
        const h=13+k%7;
        beam([X,1.7,Z],[X,h,Z],.078,white);
        beam([X,h,Z],[X-s*.9,1,Z-s*5.5],.026,steel);
        beam([X,3,Z],[X+s*.63,3,Z+s*4.2],.092,k%3?steel:0x994738);
      }
    }
  }
}
function waitangiPark(add,box){
  const {beam,steel}=queensKit(add,box);
  const sand=0xcebf9f,green=0x77964e,wood=0xa37d56;
  const patch=(p,y,c)=>wellingtonFootprint(add,p.map(([x,z])=>[x-730,z-510]),-1.5,y,c);
  function strip(x,z,u,v,w,y,c){
    add(new T.BoxGeometry(Math.hypot(u-x,v-z),.18,w).rotateY(-Math.atan2(v-z,u-x)),
      c,(x+u)/2-730,y-.09,(z+v)/2-510);
  }
  patch([[630,434],[672,426],[717,429],[769,434],[765.9,485.4],[812,490.3],[812,504],[834,526],[787,592],[688,556],[645,533]],.02,sand);
  patch([[684,526],[703,483],[811,495],[814,511],[831,527],[778,571],[719,547]],.085,green);
  patch([[636,444],[663,441],[681,542],[647,529]],.07,0x546d3e);
  patch([[669,438],[699,436],[678,500]],.09,0x68804a);
  strip(659,445,678,537,9,.13,0x467776);
  strip(669,442,687,537,3.6,.25,wood);
  for(let i=0;i<46;i++){
    const x=659+i*.41,z=445+i*2;
    strip(x+7.8,z,x+11.4,z-.7,.06,.35,steel);
    for(const side of [-1,1]){
      add(new T.ConeGeometry(1.35,1.3+i%4*.3,5),i%2?0x86914a:0x9b954d,x-730+side*4,.68,z-510);
    }
  }
  for(const z of [440,471]){
    strip(630,z,678,z-5,4,.38,wood);
    for(const s of [-2,2])beam([-100,1.4,z-510+s],[-52,1.4,z-515+s],.09,steel);
  }
  for(const [x,z,u,v] of [[647,533,779,583],[779,583,834,526],[716,433,672,526],[690,480,813,492]]){
    strip(x,z,u,v,4,.21,0xe2d5b8);
    const n=Math.ceil(Math.hypot(u-x,v-z)/12);
    for(let i=1;i<n;i++){
      const X=x+(u-x)*i/n-730,Z=z+(v-z)*i/n-510;
      if(z===480){box(X,.65,Z+2.55,3.3,.69,.73,wood);continue}
      box(X,.86,Z+3,.42,4,.42,0x624832);
      add(new T.IcosahedronGeometry(2.3+i%3*.4,0),i%2?0x436432:0x526f39,X,4.1,Z+3);
    }
  }
  // Segmented beds between the two paths at the Cable Street edge.
  for(let i=0;i<9;i++){
    const x=698+i*9,z=542+i*3.65;
    strip(x,z,x+7,z+2.8,6,.37,0x4f6939);
    for(let j=0;j<4;j++)add(new T.IcosahedronGeometry(1.32,0),j%2?0x68813e:0x84924d,
      x-730+j*1.8,.76,z-510+j*.74);
  }
  strip(691,534,774,567,2,.24,wood);
  strip(774,567,824,522,2,.24,wood);
  // Southern skate plaza, concrete bowls and rails.
  patch([[695,555],[748,578],[742,595],[690,573]],.23,0xa2a29d);
  for(const x of [702,718,734]){
    const z=566+(x-702)*.41;
    add(new T.TorusGeometry(5.6,.73,6,20).rotateX(Math.PI/2),0xd2cebc,x-730,.34,z-510);
    add(new T.CylinderGeometry(5.5,4.7,.24,20),0x768891,x-730,.2,z-510);
    beam([x-735,1,z-504],[x-725,1,z-500],.09,steel);
    for(const d of [-5,5])box(x-730+d,.59,z-502+d*.4,.16,.89,.16,steel);
  }
}

// Ballance / Maginnity. Local X runs along Stout, Z along Ballance.
// LINZ Wellington City 2025 DSM (BQ31_10000_0204), street datum ~2 m.
// July 2026 street views and WCC heritage reports 193 and 116.
function wellingtonWellesley(add,box){
  const stone=0xc1b7a4,iron=0x282630;
  box(17,2,20,26,6,16,stone);
  box(17,11.8,20,26,13.6,16,0x85473e);
  box(17,19.2,20,24,1.2,14,0x605654);
  box(17,1.8,28.29,2.36,3.6,.18,iron);
  for(const x of [16.48,17.52])box(x,1.92,28.4,.92,2.6,.12,0x42535a);
  for(const [a,b,n] of [[[4,28],[30,28],9],[[30,28],[30,12],5]]){
    const w=n===9?26:16,slab=midlandWindows(add,a,b,n,0,0,0);
    for(const [y,h,d] of [[5,.3,.45],[15,.17,.3],[18,.28,.62],[18.6,.23,.8]])
      slab(w/2,y,0,w+.25,h,d,y>17?iron:stone);
    for(let i=0;i<n;i++){
      const x=(i+.5)*w/n;
      for(const y of [2.2,7.5,12.45,16.6]){
        const h=y>15?1.7:3.3;
        slab(x,y,.06,1.55,h+.25,.24,y===2.2?stone:0xb09b84);
        slab(x,y,.18,1.22,h,.12,0x232e38);
        slab(x,y,.25,.067,h,.06,iron);
        slab(x,y+h*.22,.25,1.22,.09,.06,iron);
        if(y===7.5)slab(x,9.32,.12,1.95,.2,.52,iron);
      }
      if(i&&i<n-1){
        for(let k=-5;k<=5;k++)slab(x+k*.12,3.8,.17,.13,Math.sqrt(1.5-k*k*.05),.12,0x232e38);
        slab(x,5.12,.39,w/n,.16,.9,iron);
        slab(x,6,.79,w/n,.08,.08,iron);
        for(let k=-3;k<=3;k++)slab(x+k*w/n/7,5.55,.79,.045,.88,.05,iron);
      }
    }
  }
  add(new T.CylinderGeometry(1.55,1.55,3.5,16,1,false,-Math.PI/2,Math.PI).rotateX(-Math.PI/2),iron,17,3.22,29.7);
  for(const x of [15.5,18.5])box(x,1.6,31.35,.09,3.25,.09,iron);
}

function wellingtonSeabridge(add,box){
  const ivory=0xe5e2d6,grey=0x535f69,glass=0x26394b;
  const plan=[[-12,49],[29,49],[29,73],[25,80],[7,90],[-14,54]];
  wellingtonFootprint(add,plan,-1,2.3,grey);
  wellingtonFootprint(add,plan,2.3,30.7,ivory);
  wellingtonFootprint(add,[[0,51],[27,51],[27,72],[23,78],[8,86],[-10,54]],30.7,32,grey);
  wellingtonFootprint(add,[[-8,56],[0,52],[17,81],[9,86]],32,36,0x707b85);
  for(const [a,b,n] of [[[29,49],[-12,49],10],[[29,73],[29,49],5],[[7,90],[25,80],5],[[25,80],[29,73],1]]){
    const w=Math.hypot(a[0]-b[0],a[1]-b[1]),pitch=w/n;
    const slab=midlandWindows(add,a,b,n,0,0,0);
    for(const y of [2.3,7.8,8.2,28.85,30.6])slab(w/2,y,.14,w,.26,.72,0xbabcb8);
    for(let i=0;i<n;i++){
      const u=(i+.5)*pitch,v=i%2&&n===5?.48:.07;
      slab(u,16,v/2,pitch-.12,28,v+.09,ivory);
      slab(u-pitch/2,16,.22,.38,29,.68,ivory);
      for(let j=0;j<6;j++){
        const y=j?6+j*4.14:5.1,h=j?2.8:3.7;
        slab(u,y,v+.1,pitch*.77,h,.18,glass);
        slab(u,y+.83,v+.2,pitch*.77,.075,.08,grey);
        for(let k=-1;k<=1;k++)slab(u+k*pitch*.2,y,v+.2,.07,h,.08,grey);
        slab(u,y-h/2,v+.14,pitch*.88,.2,.43,ivory);
      }
      if(v>.4){
        for(let k=0;k<9;k++)slab(u,30.8+k*.23,.14,pitch*(1-k/9),.25,.6,ivory);
      }
    }
  }
  // Chamfered corner lantern, flared cap and entrance hood.
  add(new T.CylinderGeometry(4,4,4,8),ivory,26,32.5,75);
  add(new T.CylinderGeometry(2.25,3.65,5,8),ivory,26,37,75);
  add(new T.CylinderGeometry(2.6,2.6,.35,8),grey,26,39.6,75);
  add(new T.CylinderGeometry(.05,.09,5,8),grey,26,42,75);
  const entry=midlandWindows(add,[25,80],[29,73],1,0,0,0);
  entry(4,3,.46,4,6,.4,glass);
  for(const side of [-1,1])entry(4+side*2.12,3,.6,.34,6,.46,grey);
  for(let i=-4;i<=4;i++)entry(4+i*.45,5.55-Math.abs(i)*.25,.72,.46,.35,.22,grey);
  entry(4,2,.74,.1,4,.14,grey);
  add(new T.CylinderGeometry(3.45,3.45,.85,24),grey,27,6.5,76.5);
}

function wellingtonCortado(add,box){
  const wall=0xb1b4ac,dark=0x233242;
  wellingtonFootprint(add,[[-33,78],[-12,66],[6.8,90],[-16,104]],-1,7.6,wall);
  wellingtonFootprint(add,[[-33,78],[-16,69],[-8,99],[-16,104]],7.6,30,wall);
  wellingtonFootprint(add,[[-28,80],[-17,74],[-11,96],[-16,100]],30,34.7,0x747f86);
  for(const [a,b] of [[[-16,104],[-8,99]],[[-8,99],[-16,69]]]){
    const len=Math.hypot(a[0]-b[0],a[1]-b[1]),slab=midlandWindows(add,a,b,1,0,0,0);
    const n=Math.round(len/1.2);
    for(let i=0;i<n;i++){
      const u=(i+.5)*len/n,v=.28+.2*Math.sin(i*1.65);
      slab(u,18.75,v/2,len/n,22.45,v+.06,wall);
      for(let j=0;j<6;j++)slab(u,9.25+j*3.7,v+.04,len/n-.07,2.4,.14,dark);
    }
  }
  const shop=midlandWindows(add,[-16,104],[6.8,90],6,1,5.6,4);
  shop(13.3,1.6,.1,26.4,3.2,.28,0x36474b);
  shop(13.3,3.45,.88,26.6,.3,1.96,0x6e878c);
  for(let i=0;i<12;i++)shop(1+i*2.24,1.6,.3,.12,3.2,.14,wall);
}

function wellingtonBallanceOffice(add,box){
  const white=0xe2e3de,wall=0x868b85,glass=0x243344;
  box(61.5,29.8,35,26,36.4,29,0xb4b6af);
  box(61.5,49,35,24,2,27,white);
  box(61.5,51.5,35,10,3,12,wall);
  for(const [x,z,w,d,h] of [[61.5,35,26,29,48],[57,53,17,7,12.5],[87,34,22,8,10]]){
    if(h===48)box(x,5.4,z,w,12.4,d,wall);
    else box(x,h/2-.5,z,w,h+1,d,wall);
    for(const [a,b,len] of [[[x-w/2,z+d/2],[x+w/2,z+d/2],w],[[x-w/2,z-d/2],[x-w/2,z+d/2],d],
      [[x+w/2,z+d/2],[x+w/2,z-d/2],d],[[x+w/2,z-d/2],[x-w/2,z-d/2],w]]){
      const slab=midlandWindows(add,a,b,1,0,0,0);
      slab(len/2,1.75,.04,len-.18,3.5,.15,glass);
      const panes=Math.ceil(len/2.4);
      for(let k=0;k<panes;k++){
        const u=(k+.5)*len/panes;
        slab(u,1.55,.14,len/panes-.14,2.85,.075,k%3?0x37474c:0x445459);
        slab(u,2.42,.2,len/panes,.07,.09,glass);
      }
      slab(len/2,3.6,.4,len,.78,1.1,white);
      for(let y=6;y<h;y+=3.67)slab(len/2,y,.07,len,2,.17,glass);
      const count=Math.round(len/3.6);
      for(let i=0;i<count;i++){
        const u=(i+.5)*len/count;
        for(const s of [-1,1])slab(u+s*.54,2+h/2,.24,.22,h-5,.38,white);
        if(h===48)for(const y of [13,46.7])slab(u,y,.55,len/count-.1,.85,.37,0x96ac5b);
      }
    }
  }
  // Continue the low canopy around the return to Featherston.
  box(57,3.66,57.55,17.2,.68,1.15,white);
  box(48.15,1.63,23.6,.18,3.2,5.6,0x232c34);
  for(let j=0;j<16;j++)box(48.02,.45+j*.17,23.6,.12,.148,5.5,0x535963);
}

// Kerb runs traced from Esri World Imagery z19. Leave gaps at trees and crossings.
function ballanceParking(){
  const rows=[[34,-26,9,2.89,64],[34,6,8,2.89,64],[-15,45.2,3,2.8,-24],[6,45.2,8,2.8,-24],
    [-3,33,5,5.6,90],[-16,33,2,5.6,90],[-5,-36,5,5.6,90]];
  const cars=[];
  function paint(strip){
    for(const [x,z,n,p,yaw] of rows){
      const parallel=yaw===90,side=yaw===64;
      const depth=parallel?2.12:4.8;
      const map=(u,v)=>side?[x-v,z+u-.46*v]:[x+u-(parallel?0:.43*v),z+v];
      strip(-p/2,(n-.5)*p,-depth/2,depth/2,0x545556,0,map);
      for(let i=0;i<=n;i++)strip((i-.5)*p,(i-.5)*p+.075,-depth/2,depth/2,0xe2dfcd,.015,map);
    }
  }
  for(const [x,z,n,p,yaw] of rows)for(let i=0;i<n;i++){
    if(i%7===4)continue;
    const id=['fit14','gti7','cl7','crv'][Math.floor(Math.random()*4)];
    cars.push([id,Math.random(),x+(yaw===64?0:i*p),z+(yaw===64?i*p:0),yaw,false]);
  }
  return {name:'Ballance kerb parking',paint,cars:()=>cars};
}

// Local metres from the Cuba / Ghuznee crossing. Positive Z runs up Cuba.
function cubaCorner(n,blocks,u,v,model,signs){
  const angle=.375;
  return {n,blocks,x:-20.5+u*Math.cos(angle)-v*Math.sin(angle),
    z:752.1+u*Math.sin(angle)+v*Math.cos(angle),yaw:-angle*180/Math.PI,model,signs};
}

function cubaFront(add,angle,x,z,width,fascia,frame,depth=2.25){
  const face=stoutFront(add,angle,x,z),{slab}=face;
  const panes=Math.ceil(width/1.7),step=width/panes;
  slab(0,1.67,.08,width,3.55,.17,frame);
  for(let i=0;i<panes;i++){
    const t=(i+.5)*step-width/2;
    slab(t,1.58,.18,step-.09,2.76,.09,i%3===1?0x384650:0x25343b);
    slab(t,2.67,.25,step,.09,.08,frame);
    slab(t,2.98,.24,step-.12,.48,.04,0x53636a);
    if(i%3!==1){
      slab(t,1.98,.24,step-.13,1.23,.05,i%2?0x465359:0x536064);
      slab(t,1.29,.28,step-.12,.08,.14,0xa28e70);
      for(let j=-1;j<=1;j++)slab(t+j*.34,.96,.26,.27,.42,.07,
        [0xb86242,0xc6b58b,0x7a8c7e][(i+j+1)%3]);
      slab(t,3,.27,.06,.49,.08,frame);
    }
    slab(t,.63,.24,step-.13,.095,.06,0x93795a);
    if(i%3===1)slab(t+.4,1.28,.29,.04,.56,.08,0xe3cc97);
  }
  if(depth){
    slab(0,3.53,depth/2,width,.17,depth,frame);
    slab(0,3.47,depth,width,.57,.17,fascia);
    for(let j=-width/2+1;j<width/2;j+=3.4)
      face.part(new T.BoxGeometry(.055,.055,depth*1.08).rotateX(.45),frame,j,4.09,depth*.48);
  }
  return face;
}

function cubaClassical(face,width,top,bays,trim){
  const {slab}=face,step=width/bays;
  for(const y of [4.55,top-1.5,top-.2]){
    slab(0,y,.21,width+.34,.25,.55,trim);
    slab(0,y-.19,.12,width+.22,.11,.34,0x9e9687);
  }
  for(let i=0;i<=bays;i++){
    const u=i*step-width/2;
    slab(u,top/2+1.55,.14,.43,top-6,.39,trim);
    for(const y of [4.85,top-1.86])slab(u,y,.24,.6,.31,.52,trim);
    if(i===bays)continue;
    const w=step*.65,h=top-7.06,t=u+step/2,y=5.1+h/2;
    slab(t,y,.08,w+.22,h+.24,.19,trim);
    slab(t,y,.2,w,h,.1,0x384048);
    slab(t,y+.34,.29,w,.095,.1,trim);
    slab(t,y,.29,.083,h,.1,trim);
    slab(t,5,.22,w+.49,.18,.58,trim);
  }
}

function cubaHallenstein(add,box){
  const dark=0x232425,stone=0xcebaa4;
  box(0,4.81,0,17,13.62,9.2,stone);
  box(0,11.76,0,17.3,.3,9.46,dark);
  for(const [angle,x,z,w] of [[Math.PI/2,8.5,0,9.2],[Math.PI,0,-4.6,17]]){
    const {slab,part}=cubaFront(add,angle,x,z,w,dark,dark,0);
    slab(0,6.81,.12,w-.54,4.12,.24,0x343639);
    for(let i=-w/2+.6;i<w/2;i+=.88)slab(i,6.8,.28,.085,4.15,.14,stone);
    for(const y of [4.82,7.42,8.85,10.72,11.5])slab(0,y,.22,w,.18,.45,stone);
    for(const i of [-1,0,1])slab(i*(w/2-.29),8.19,.32,.52,7.66,.43,stone);
    slab(0,12.1,0,w*.49,.86,.52,stone);
    // Steel cage with a walkable balcony and sloping mesh shade.
    slab(0,4.37,.94,w,.25,2,dark);
    for(let j=0;j<=Math.ceil(w/.24);j++)
      slab(j*w/Math.ceil(w/.24)-w/2,5.35,1.91,.037,2,.05,dark);
    for(let j=0;j<=4;j++)slab((j/4-.5)*w,4.33,1.92,.12,8.65,.12,dark);
    for(const y of [4.46,6.29,8.63])slab(0,y,1.92,w,.11,.13,dark);
    part(new T.BoxGeometry(w,.14,2.46).rotateX(.65),dark,0,9.36,.96);
  }
  box(9.45,4.37,-5.55,2,.25,2,dark);
}

function cubaScopa(add,box){
  const grey=0xb6b5ad,trim=0xdcd9cd,plum=0x39304c;
  box(0,4.85,0,20,13.7,9.2,grey);
  box(0,11.8,0,20.3,.23,9.4,trim);
  for(const [a,x,z,w] of [[-Math.PI/2,-10,0,9.2],[Math.PI,0,-4.6,20]]){
    const face=cubaFront(add,a,x,z,w,plum,0x211d27);
    cubaClassical(face,w,11.92,w>10?6:3,trim);
    const {slab,part}=face;
    for(const side of [-1,1]){
      const t=side*(w/2-1.15);
      for(const s of [-1,1])part(new T.BoxGeometry(2,.14,.14).rotateZ(s*.55),trim,t,11.04,.22);
    }
    for(let j=0;j<12;j++)slab((j/12-.46)*w,3.13,2.25,.1,.15,.12,[0xe09652,0xe5d49b,0xad595b][j%3]);
  }
  box(-11.13,3.47,-5.73,2.26,.57,2.26,plum);
  box(0,12.54,.1,14,1.35,5.3,grey);
  box(0,13.29,.1,14.4,.2,5.6,trim);
}

// The mall starts beyond the Ghuznee crossing. Leave both walking lanes open.
function cubaMallEntry(add,box){
  const iron=0x373a37;
  for(const x of [-4.6,-3.2,3.2,4.6]){
    add(new T.CylinderGeometry(.075,.11,1.31,8),iron,x,.33,0);
    add(new T.CylinderGeometry(.085,.085,.09,8),0xe9dfc1,x,.84,0);
  }
  box(0,.09,-2.55,2.84,.89,4.5,0x575449);
  box(0,.53,-2.55,2.94,.12,4.62,0x8c8576);
  box(0,.57,-2.55,2.56,.12,4.21,0x46452e);
  for(let i=0;i<9;i++)add(new T.IcosahedronGeometry(.64,1),
    i%2?0x627641:0x485d36,(i%3-1)*.78,.83,-1.43-Math.floor(i/3)*1.1);
  for(const side of [-1,1])for(let j=0;j<3;j++)
    box(side*(1.45+j*.13),.51,-2.55,.115,.09,3.7,0x936441);
  box(0,1.09,-.56,.1,2.02,.1,iron);
  add(new T.CylinderGeometry(.38,.38,.08,16).rotateX(Math.PI/2),0xb33827,0,1.86,-.49);
  box(0,1.86,-.43,.54,.14,.05,0xf7eee4);
}

function cubaMallWest(add,box){
  const stone=0xdccdb0,trim=0xf3e8ce;
  box(0,4.55,5.5,24,13.1,9,stone);
  box(0,8.56,-4.5,24,21.12,11,0x988279);
  for(const [a,x,z,w] of [[Math.PI/2,12,5.5,9],[0,0,10,24]]){
    const face=cubaFront(add,a,x,z,w,trim,0x753f33,2.6);
    cubaClassical(face,w,11.2,w>10?7:3,trim);
    for(let j=0;j<w*2;j++)face.slab(j/2-w/2,10.48,.21,.13,1,.17,trim);
    for(let j=0;j<6;j++){
      const r=(j+.5)*Math.PI/12;
      face.part(new T.BoxGeometry(w,.095,.29).rotateX(r),trim,0,3.58+Math.cos(r),1.62+Math.sin(r));
    }
  }
  box(13.3,3.53,11.3,2.6,.26,2.6,trim);
  const upper=cubaFront(add,Math.PI/2,12,-4.5,11,0x913634,0x302826);
  for(let k=0;k<3;k++){
    const y=6.32+k*4.47;
    for(let i=-2;i<=2;i++){
      upper.slab(i*2,y,.18,1.68,3.54,.39,0xddc9af);
      upper.slab(i*2,y,.41,1.38,3.18,.11,0x343438);
      upper.slab(i*2,y+.57,.5,1.45,.1,.13,stone);
    }
    upper.slab(0,y+2,.32,11,.33,.68,trim);
  }
  upper.slab(0,19,.22,11.5,.54,.87,stone);
  box(6,19.83,-4.5,7,1.45,6,0xa79a89);
}

function cubaBristol(add,box){
  const gold=0xf1be30,blue=0x213e7c;
  box(0,.89,0,23,5.78,18,0xd1cfc3);
  box(0,3.83,0,23.2,.2,18.2,0x999d9e);
  cubaFront(add,-Math.PI/2,-11.5,0,18,gold,blue);
  cubaFront(add,0,0,9,23,gold,blue);
  box(-12.63,3.47,10.13,2.26,.57,2.26,gold);
  box(-11.56,4.61,9.06,1.95,2.39,1.96,blue);
  // Triangular glazed roof lantern above the low retail strip.
  for(const s of [-1,1])
    add(new T.BoxGeometry(4.65,.15,6.6).rotateZ(-s*.78),s<0?blue:0xe6e6dd,-6.1+s*1.62,5.49,5.6);
  for(let i=-4;i<=4;i++){
    const h=3.23-Math.abs(i)*.69;
    box(-6.1+i*.68,3.91+h/2,8.85,.61,h,.12,0x2b3944);
  }
}

// Lower Cuba uses the junction with Wakefield as its origin. Each anchor
// sits on the street wall, so the terrain sample follows the uphill grade.
function lowerCuba(n,blocks,u,v,model,signs=[]){
  const a=.375;
  return {n,blocks,x:126.2+u*Math.cos(a)-v*Math.sin(a),
    z:382.6+u*Math.sin(a)+v*Math.cos(a),yaw:-a*180/Math.PI,model,signs};
}

function lowerLights(face,u,y,w,h,count,frame=0xe3dfd2,pane=0x39434a){
  const {slab}=face;
  slab(u,y,.08,w+.22,h+.22,.2,frame);
  slab(u,y,.21,w,h,.1,pane);
  for(let i=1;i<count;i++)slab(u+w*(i/count-.5),y,.3,.075,h,.09,frame);
  slab(u,y+h*.24,.29,w,.075,.08,frame);
}

// The two Wakefield frontages run obliquely to Cuba. Endpoints follow
// the footprint clockwise, viewed from above in the street grid.
function lowerEdge(add,x,z,u,v){
  const width=Math.hypot(u-x,v-z),angle=Math.atan2(v-z,x-u);
  return {...stoutFront(add,angle,(x+u)/2,(z+v)/2),width,angle};
}

function lowerGordons(add,box){
  const ivory=0xe7e5d9,green=0x294d42;
  const plan=[[0,0],[3,-2],[22,4.5],[22,23],[0,23]];
  wellingtonFootprint(add,plan,-2,23.7,ivory);
  wellingtonFootprint(add,[[1,2],[4,.3],[21,6],[21,22],[1,22]],23.7,27,0xd4d2c8);
  for(const [i,n] of [[4,5],[0,1],[1,5]]){
    const [x,z]=plan[i],[u,v]=plan[(i+1)%plan.length];
    const {angle,width}=lowerEdge(add,x,z,u,v);
    const face=cubaFront(add,angle,(x+u)/2,(z+v)/2,width,green,0x373e39,2.65);
    const {slab}=face,step=width/n;
    for(let j=0;j<n;j++){
      const t=(j+.5)*step-width/2;
      for(let k=0;k<5;k++){
        const y=6.04+3.72*k;
        lowerLights(face,t,y,step*.72,2.32,i===0?2:3,ivory);
        slab(t,y+1.84,.14,step*.71,.84,.13,0xd1cfc3);
        slab(t,y+1.84,.23,step*.64,.69,.09,ivory);
      }
      slab(t-step*.46,13.42,.17,.22,18.75,.39,ivory);
      if(i===4)slab(t,25.3,-1.19,step*.72,1.69,.55,0x4c5355);
    }
    for(const y of [4.02,22.57,23.68])slab(0,y,.19,width+.23,.24,.51,ivory);
  }
  const top=lowerEdge(add,4,.3,21,6);
  for(let i=-2;i<=2;i++)lowerLights(top,i*3.48,25.35,2.72,1.74,3,ivory);
  // Projecting oriel halfway along Cuba and the angled entrance.
  box(-.29,13.51,13,1,18.8,3.16,ivory);
  for(let k=0;k<5;k++)box(-.84,6.04+k*3.72,13,.15,2.35,1.78,0x424749);
  box(-.41,23,13,1.4,.31,3.54,ivory);
  wellingtonFootprint(add,[[-2.65,0],[-2.65,-1.43],[3.86,-4.5],[3,-2],[0,0]],3.23,3.71,green);
}

function lowerAnvil(add,box){
  const red=0xac5144,cream=0xe3dfd5;
  const plan=[[0,0],[17,5.83],[17,46],[0,46]];
  wellingtonFootprint(add,plan,-2,28.9,red);
  box(7.9,29.23,25,15.7,.71,38,0x8e8983);
  box(4.5,31.5,12,6.5,5.6,7.5,red);
  box(4.5,34.36,12,6.8,.32,7.85,cream);
  const face=lowerEdge(add,0,0,17,5.83),{slab}=face;
  for(let k=0;k<6;k++){
    const y=7.27+k*3.91;
    lowerLights(face,-6.24,y,2.85,2.07,2);
    lowerLights(face,-.77,y,5.52,2.07,3);
  }
  slab(5.87,16.57,.09,1.77,22.91,.25,0x667a79);
  for(let i=0;i<=24;i++)slab(5.87,5.12+i*.954,.26,1.92,.094,.13,cream);
  for(const t of [5,5.87,6.74])slab(t,16.57,.27,.094,23,.13,cream);
  for(const [t,w] of [[-6.37,3.14],[-.95,5.92]]){
    slab(t,1.86,.11,w,3.9,.24,0x743d38);
    for(let k=0;k<17;k++)slab(t,.13+k*.216,.26,w,.12,.08,0x9b4a3e);
  }
  lowerLights(face,5.56,1.83,5.34,3.78,3,cream,0x344445);
  slab(5.56,3.94,.67,5.83,.19,1.53,cream);
  slab(0,28.89,.09,18.13,.24,.31,cream);
  const lane=stoutFront(add,Math.PI/2,17,26);
  for(let k=0;k<6;k++)for(let i=-3;i<=3;i++)
    lowerLights(lane,i*5,7.27+k*3.91,2.86,1.91,2,0x977268);
}

function lowerPringleGlass(add,box){
  const dark=0x222e37,blue=0x31516a;
  wellingtonFootprint(add,[[0,0],[17,4.42],[17,40],[0,40]],-2,29.8,dark);
  for(const [x,z,u,v,cols] of [[0,0,17,4.42,12],[0,40,0,0,21],[17,4.42,17,40,19]]){
    const {slab,width}=lowerEdge(add,x,z,u,v);
    for(let k=0;k<8;k++){
      slab(0,5.53+k*3.21,.09,width,3.15,.2,k%2?blue:0x395e76);
      slab(0,6.13+k*3.21,.22,width,.068,.11,dark);
      if(x===u)slab(0,6.72+k*3.21,.24,width,1.16,.14,0x44515a);
    }
    for(let j=0;j<=cols;j++)slab((j/cols-.5)*width,16.82,.34,.1,25.85,.18,dark);
    if(x!==u){
      slab(0,4.05,1.22,width,.31,2.66,0xd4d4ce);
      for(let j=-2;j<=2;j++)slab(j*4,1.92,1.84,.38,4.13,.44,0xc4c6c0);
    }
  }
  box(11,31.68,25,11,4,16,0x58616a);
  box(12,34.2,26,8,1.5,11,0x888987);
}

function lowerCinCin(add,box){
  const gray=0x696b70,light=0xcccac5,navy=0x233353;
  wellingtonFootprint(add,[[-12,-4.1],[0,0],[0,16],[-12,16]],-2,19.48,gray);
  wellingtonFootprint(add,[[-12,-4.1],[0,0],[0,16],[-12,16]],19.48,19.8,light);
  const east=cubaFront(add,Math.PI/2,0,8,16,navy,0x593e36,.58);
  const north=cubaFront(add,Math.PI-.329,-6,-2.05,12.68,navy,0x433c36,1.66);
  for(const face of [east,north]){
    const w=face===east?16:12.68;
    face.slab(0,5.21,.15,w,3.05,.33,0x753f35);
    for(let i=0;i<5;i++){
      const t=(i/5-.4)*w;
      face.slab(t,5.2,.38,w/5-.25,2.36,.16,0x292f34);
      for(let j=-4;j<=4;j++)face.slab(t+j*.25,5.2,.49,.04,2.36,.05,gray);
    }
    for(let k=0;k<4;k++)for(let i=-1;i<=1;i++)
      lowerLights(face,i*w*.29,8.32+k*3.14,1.56,1.91,2,gray);
  }
  for(let k=0;k<4;k++){
    const y=6.96+k*3.17;
    box(.86,y,3.33,3.25,.24,7.55,navy);
    box(2.43,y+.61,3.33,.22,1.21,7.55,light);
    for(const z of [-.36,7])box(.79,y+.61,z,3.3,1.21,.18,light);
  }
  box(2.28,12.25,3.34,.13,12.77,.13,gray);
  box(-9.3,20.52,9,5,2.11,11,gray);
  // Taller white return on Wakefield.
  wellingtonFootprint(add,[[-30,-7.4],[-12,-4.1],[-12,16],[-30,16]],-2,32.9,light);
  const back=lowerEdge(add,-30,-7.4,-12,-4.1);
  for(let k=0;k<9;k++){
    for(let j=-2;j<=2;j++)lowerLights(back,j*3.6,5.2+k*3.16,2,1.91,2);
    for(const s of [-1,1])back.slab(s*3.6,4.47+k*3.16,.69,3.46,.85,1.53,0xe4e1d7);
  }
  back.slab(0,3.66,1,18.83,.24,2.12,gray);
}

function lowerKennedy(add,box){
  const stone=0xd6c5a6,maroon=0x593c38,sage=0x758480;
  box(11,8.32,0,22,20.64,9.5*2,stone);
  const {arch,slab}=cubaFront(add,-Math.PI/2,0,0,19,0xe2ded2,0x47342f,3.1);
  for(let k=0;k<3;k++){
    const y=4.88+k*4.48;
    slab(0,y-.41,.22,19.4,.28,.63,maroon);
    slab(0,y-.19,.31,19.61,.21,.86,stone);
    for(let j=-4;j<=4;j++){
      const t=j*2;
      arch(t,y+2.41,.19,.73,y+.28,sage,0x403b39);
      for(const side of [-1,1]){
        slab(t+side*.84,y+1.39,.28,.17,2.3,.29,sage);
        for(const dy of [.32,2.39])slab(t+side*.84,y+dy,.33,.3,.17,.36,maroon);
      }
      slab(t,y+3.18,.4,.23,.34,.21,maroon);
    }
  }
  for(const t of [-9.25,-3,3,9.25])slab(t,11.13,.36,.35,13.92,.51,stone);
  for(const y of [17.64,18.62])slab(0,y,.24,19.5,.23,.77,maroon);
  for(let i=-14;i<=14;i++)slab(i*.64,17.99,.33,.24,.39,.45,sage);
  slab(0,1.54,.34,2.35,3.13,.24,0x855033);
  for(const s of [-1,1])slab(.56*s,1.58,.48,.91,2.66,.11,0x69422f);
}

function lowerShoemaker(add,box){
  const cream=0xe1decf,fern=0x42544a;
  for(const s of [-1,1]){
    const h=s<0?13.22:14.32,c=s<0?cream:fern;
    box(11,h/2-1,s*4.75,22,h+2,9.5,c);
    const face=cubaFront(add,-Math.PI/2,0,s*4.75,9.5,0x598b7e,0x543931,2.85);
    for(let k=0;k<2;k++)for(let i=-1;i<=1;i++)
      lowerLights(face,i*2.84,6.13+4.03*k,1.72,2.88,2,s<0?0xeee9dc:0x667363);
    for(const y of [4,8.18,h-.6,h])face.slab(0,y,.22,9.51,.23,.54,s<0?0x819285:0x303d34);
    if(s<0){
      for(const side of [-1,1]){
        face.part(new T.BoxGeometry(4.89,.22,.45).rotateZ(-side*.29),0x819285,side*2.32,h+.69,.19);
        for(let j=0;j<8;j++)face.slab(side*(j+.5)*.58,h,.03,.59,2.57-j*.34,.25,cream);
      }
    }
  }
  box(-.43,1.46,0,.3,3.02,1.34,0x962f26);
}

function lowerEdisons(add,box){
  const chalk=0xe6e2d6,blue=0x283f56;
  // Low shop wing, then the historic white facade and set-back flats.
  box(-8,3,5.6,16,10,11.2,chalk);
  const low=cubaFront(add,Math.PI/2,0,5.6,11.2,0xc9ccc7,0x58605d,2.22);
  lowerLights(low,0,5.63,10.34,3,6,chalk,0x719092);
  box(-11,9.26,21.6,22,22.52,20.8,chalk);
  box(-12,22.8,21.6,17,4.6,19,0xd5d0bf);
  box(-14,25.75,20,10,1.3,12,chalk);
  const front=cubaFront(add,Math.PI/2,0,21.6,20.8,0x773534,0x373536,2.85);
  for(let k=0;k<4;k++){
    const y=5.97+k*3.85;
    for(let i=-2;i<=2;i++){
      if(k===2&&i>=0)front.arch(i*3.78,y+.47,.17,1.04,y-1.45,chalk,0x39414a);
      else lowerLights(front,i*3.78,y,2.51,2.53,2,chalk);
    }
    front.slab(0,y+1.73,.19,20.86,.21,.49,chalk);
  }
  for(const t of [-9.94,-1.94,9.94]){
    front.slab(t,11.99,.29,.85,15.85,.72,chalk);
    for(let i=-2;i<=2;i++)front.slab(t+i*.14,12.1,.68,.07,14.5,.14,0xc5c1b5);
    front.slab(t,19.54,.44,1.46,.37,.9,chalk);
  }
  front.slab(0,20.3,.39,21,.41,.93,chalk);
  const upper=stoutFront(add,Math.PI/2,-3.5,21.6);
  for(let i=-2;i<=2;i++)lowerLights(upper,i*3.54,22.79,2.9,2.91,2);
  box(-10,9.85,41.25,20,23.7,18.5,0xdfdfd9);
  box(-11,22.47,41.25,16,1.64,16,0xbfc3bd);
  const music=cubaFront(add,Math.PI/2,0,41.25,18.5,blue,0x353a47,2.96);
  music.slab(-5.48,13.62,.016,7.43,15.96,.085,0x49646a);
  for(let k=0;k<4;k++)for(let j=-2;j<=2;j++)
    lowerLights(music,j*3.43,7.33+k*3.68,2.68,2.36,2,chalk,0x496471);
  music.slab(0,4.61,.25,18.5,2.27,.59,blue);
  for(const s of [-1,1])music.slab(0,4.63+s*.92,.59,18.47,.09,.11,0xd8ac62);
  music.slab(0,3.86,.59,18.5,.11,.11,0xb65439);
  // Blue street marker with a radial finial beside the hedge.
  add(new T.CylinderGeometry(.16,.27,4.2,10),0x2678a3,4.45,1.82,2);
  box(4.45,.61,2,.84,1.67,.84,0x236889);
  add(new T.IcosahedronGeometry(.41,1),0xd19143,4.45,4,2);
  for(let i=-3;i<=3;i++){
    const a=i*.48;
    add(new T.CylinderGeometry(.035,.065,1.58,6).rotateZ(a),chalk,4.45-.79*Math.sin(a),4+.79*Math.cos(a),2);
  }
}
// Wellington McDonald's. Street photographs, LINZ DSM and aerial control points
// are listed in reference/wellington-mcdonalds.md. Sign yaw faces out of the wall.
function wellingtonMcArches(add,x,y,z,yaw,size){
  for(const side of [-1,1]){
    const arc=new T.TorusGeometry(.43,.102,6,22,Math.PI).scale(size,2*size,size);
    add(arc.rotateY(yaw),0xffc608,x+side*.43*size*Math.cos(yaw),y,z-side*.43*size*Math.sin(yaw));
  }
}

function mcFront(x,z,yaw,width,y=3.55){
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const at=(u,v)=>[x+c*u+s*v,z-s*u+c*v];
  const [a,b]=at(.9,.51);
  return {
    sign:{text:'McDonald’s',x:a,y,z:b,w:Math.min(7,width-3),h:.94,yaw,ink:0xffffff},
    build(add){
      const slab=midlandWindows(add,at(0,0),at(1,0),1,0,0,0);
      slab(0,y/2,.15,width,y+.4,.43,0x22262a);
      const n=Math.round(width/1.55),pitch=width/n;
      for(let j=0;j<n;j++){
        const u=(j+.5)*pitch-width/2;
        slab(u,1.47,.37,pitch-.11,2.76,.07,j%4===1?0x476167:0x30464e);
        slab(u,2.39,.42,pitch,.08,.08,0x161a1c);
      }
      // Recessed double doors and stainless pull bars below the fascia.
      slab(.56,1.26,.43,2.6,2.52,.08,0x19232a);
      for(const side of [-1,1]){
        slab(.56+side*.61,1.23,.49,1.14,2.31,.09,0x46585e);
        slab(.56+side*.16,1.17,.59,.045,.61,.09,0xe9e2cc);
      }
      slab(0,y,.23,width,1.22,.5,0x242428);
      slab(0,y-.65,.74,width+.12,.14,1.54,0x363838);
      slab(-width/2+1.1,y,.5,2,1.24,.09,0xc31922);
      const [mx,mz]=at(-width/2+1.1,.64);
      wellingtonMcArches(add,mx,y-.41,mz,yaw,.91);
    }
  };
}

const mcBunny=mcFront(26,-15.85,Math.atan2(36,-47),14);
function mcLambton(add,box){
  // Hallenstein House, upper dining room over the retail arcade.
  const stone=0xc9c6ba;
  box(-.5,14,0,27,30,15.6,stone);
  box(-.5,29.5,0,26,1.1,15,0x84878a);
  box(.4,32,-3,8.5,5,7,0x808588);
  for(const [a,b,n] of [[[13,7.8],[13,-7.8],5],[[13,-7.8],[-14,-7.8],9],[[-14,7.8],[13,7.8],9]]){
    const slab=midlandWindows(add,a,b,n,6,9.4,3.46,true);
    slab(n*1.5,7.6,.06,n*3,.33,.49,0x737574);
  }
  box(13.1,5.84,0,.23,3,15.6,0x30424b);
  for(let i=-4;i<=4;i++)box(13.28,5.84,i*1.8,.16,3,.12,stone);
  box(14.35,4.24,0,3.1,.19,15.8,stone);
  box(13.13,1.78,-5.6,.36,3.9,4.3,0x363839);
  mcQuay.build(add);
  wellingtonMcArches(add,13.5,5.1,2,Math.PI/2,1.62);
}
const mcQuay=mcFront(13,2,Math.PI/2,11);
const mcManners=mcFront(2,-6.1,Math.atan2(11,-30),15);
function mcVictoria(add,box){
  const plan=[[-6,-9],[23,1.63],[23,23],[-7,23],[-7,-7]];
  wellingtonFootprint(add,plan,-1,4,0x353637);
  wellingtonFootprint(add,plan,4,8.4,0xd4d3c6);
  wellingtonFootprint(add,plan,8.4,8.7,0x888881);
  const slab=midlandWindows(add,[23,1.63],[-6,-9],8,1,6.1,3.5,true);
  slab(15.4,4.35,.86,30.9,.3,2.1,0xe0ded4);
  midlandWindows(add,[-7,-7],[-7,23],7,2,2,4,true);
  box(-7.45,4.21,8,1.45,.26,30,0xd6d4cc);
  box(4,9.5,12,11,1.8,9,0x989a94);
  for(let j=0;j<3;j++)box(1+j*3,10.94,10,2,1.1,3,0xd3d1c6);
  mcManners.build(add);
  wellingtonMcArches(add,-7.4,5.23,-4,-Math.PI/2,1.75);
}

// The ends of the rows and the drive-through lanes are independent of car choice.
function mcYard(name,paving,rows,crossings,arrows){
  const cars=[],types=['fit14','gti7','nhw20','crv','cl7'];
  for(const [x,z,count,pitch,skew] of rows){
    for(let i=0;i<count;i++){
      if(i%5===2)continue;
      cars.push([types[Math.floor(Math.random()*types.length)],Math.random(),x+i*pitch,z,
        Math.atan(skew)*180/Math.PI+(Math.random()<.5?0:180),false]);
    }
  }
  return {name:name+' drive-through',cars:()=>cars,paint(strip){
    const line=0xf2eee1;
    for(const [a,b,c,d] of paving)strip(a,b,c,d,0x575859);
    for(const [x,z,count,pitch,skew] of rows){
      for(let i=0;i<=count;i++){
        const u=x+(i-.5)*pitch;
        strip(u,u+.092,-2.1,2.1,line,.015,(a,b)=>[a+skew*b,b+z]);
      }
    }
    for(const [x,z,dir] of arrows){
      strip(x-1,x+1,z-.12,z+.12,line,.015);
      for(const side of [-1,1])strip(-.74,.05,-.09,.09,line,.015,
        (u,v)=>[x+dir*(1+u),z+dir*(v+side*u*.72)]);
    }
    for(const [x,z,n] of crossings)for(let i=0;i<n;i++)
      strip(x-.94,x+.94,z+i*.71,z+i*.71+.33,line,.015);
  }};
}

const mcBasin=mcFront(16,0,Math.PI/2,14,3.85);
const mcNewtown=mcFront(4,-6.5,Math.PI/2,12,3.54);
const mcJohnsonville=mcFront(16,-.5,Math.PI/2,11,4.2);
function mcDriveThrough(add,box,x,z,w,d,h,front){
  const dark=0x34383a;
  box(x,h/2-.54,z,w,h+1.08,d,dark);
  for(const side of [-1,1]){
    const edge=z+side*d/2;
    box(x,1.84,edge,w-.48,2.46,.16,0x253b45);
    for(let j=0;j<w-1;j+=1.7)box(x-w/2+.48+j,1.81,edge,.12,2.58,.31,dark);
    box(x,3.2,edge,w,.16,.71,0x171c20);
    for(let i=0;i<8;i++)box(x+w/2-3+i*.32,1.85,edge+side*.22,.17,3.7,.24,0xa97642);
    wellingtonMcArches(add,x+w*.2,3.42,edge+side*.23,side===1?0:Math.PI,1.18);
  }
  box(x-w/2,1.86,z,.26,1.52,3.25,0x476067);
  box(x-w/2-.52,2.84,z,1.34,.24,3.9,0x17191c);
  front.build(add);
}
function mcPylon(add,box,x,z,h){
  box(x,h/2-.4,z,.29,h+.8,.29,0x38393a);
  box(x,h-.22,z,.37,1.03,3.45,0xbc1d24);
  wellingtonMcArches(add,x,h+.26,z,Math.PI/2,1.77);
}
function mcAdelaide(add,box){
  mcDriveThrough(add,box,-.25,-.4,32.5,16.8,5.12,mcBasin);
  box(-.25,5.2,-.4,32.9,.26,17.2,0x353335);
  box(-.25,5.36,-.4,28,.14,12,0xd66944);
  for(const z of [-3,1])box(-12,5.82,z,3,.9,2,0xb7b5aa);
  box(-7.5,2,-10.3,14,4.6,3,0x3b4042);
  box(3,2.1,-10,6,4.4,2.4,0x515458);
  mcPylon(add,box,17.5,9.8,6.5);
}
function mcRiddiford(add,box){
  mcDriveThrough(add,box,-2.5,-1,13,31,4.29,mcNewtown);
  box(-2.5,4.34,-1,14,.24,31.6,0x474644);
  box(-2.5,4.51,-1,10,.16,27,0xc4c3bc);
  box(-1,5.13,5,3,1.19,4,0x979994);
  box(7.5,1.69,3.5,7,4,6.9,0x3a4345);
  box(7.5,3.87,3.5,7.44,.4,7.4,0xc6c7c1);
  box(11,1.89,3.5,.16,2.64,6.7,0x273941);
  for(const side of [-1,1]){
    box(7.65,1.9,3.5+side*3.47,6.38,2.67,.12,0x354b54);
    for(const x of [5,7,9])box(x,1.9,3.5+side*3.55,.12,2.7,.12,0xbdbbb5);
  }
  for(const z of [1,3,5,6.5])box(11.13,1.89,z,.2,2.75,.1,0xbdbbb5);
  box(9,1.56,-17,.32,3.36,.32,0x222325);
  box(9,3.36,-20,.42,.65,6.35,0xb31923);
  mcPylon(add,box,12,10,4.6);
}
function mcMoorefield(add,box){
  // The cut corner follows Moorefield Road. Keep the shared Mobil forecourt open.
  const plan=[[-10,7],[-10,3],[4,-10],[11,-10],[16,-5.5],[16,7]];
  wellingtonFootprint(add,plan,-1.8,6.4,0x42444a);
  wellingtonFootprint(add,plan,6.4,6.68,0x74777a);
  box(9,7,1,9,.77,8,0xb9b6ac);
  for(let i=1;i<5;i++){
    const a=plan[i+1],b=plan[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]);
    const slab=midlandWindows(add,a,b,Math.ceil(len/2.5),1,2.35,4,true);
    slab(len/2,4.83,.06,len,.32,.53,0x191e21);
  }
  const face=midlandWindows(add,[4,-10],[-10,3],1,0,0,0);
  face(9.55,4.9,.25,19.1,1.78,.41,0x222528);
  wellingtonMcArches(add,-3,4.19,-4.23,-2.32,1.72);
  mcJohnsonville.build(add);
  mcPylon(add,box,-1,-13,9.6);
}

// Manners shop fronts use left and right endpoints seen from the street.
// Keep the splayed corner entrances independent of the street grid.
function mannersFace(add,x,z,u,v,fascia,depth=2){
  const w=Math.hypot(u-x,v-z),a=Math.atan2(z-v,u-x);
  return {w,...(fascia==null?stoutFront(add,a,(x+u)/2,(z+v)/2):
    cubaFront(add,a,(x+u)/2,(z+v)/2,w,fascia,0x25252a,depth))};
}

function jamesSmithsCorner(add,box){
  const grey=0x9cabb9,rib=0x48505d,ivory=0xd5d8d3,black=0x23242a;
  wellingtonFootprint(add,[[0,-20],[21,-20],[21,-11],[39,-11],[39,19],[6,10],[0,0]],-2,20.25,grey);
  box(14,20.66,-2,12,.86,16,0x797e84);
  box(34,21.9,-4,6,3.4,11,0x77787a);
  for(const [x,z,u,v,n,paint] of [[0,-20,0,0,4,0xb92529],[0,0,6,10,2,black],[6,10,39,19,7,black]]){
    const face=mannersFace(add,x,z,u,v,paint,n===7?.94:n===2?1.22:2.44),{w,slab,arch}=face;
    const pitch=w/n;
    for(let i=0;i<n;i++){
      const t=(i+.5)*pitch-w/2;
      for(const y of [5.92,9.89,13.84])lowerLights(face,t,y,pitch*.59,2.21,3,ivory);
      for(const s of [-1,1])arch(t+s*.81,18.34,.21,.59,16.62,grey,0x333945);
      for(const y of [7.45,11.46,15.37,19.73])slab(t,y,.24,pitch,.22,.5,rib);
      for(let j=-3;j<=3;j++)slab(t+j*pitch/7,20.11,.16,.089,.79,.29,ivory);
    }
    for(let i=0;i<=n;i++){
      const t=i*pitch-w/2;
      slab(t,12.17,.35,1.15,17.05,.72,rib);
      slab(t,12.34,.73,.78,16.88,.18,grey);
      if(n===2&&i===1)continue;
      for(const s of [-1,0,1])slab(t+s*.22,19.33+Math.abs(s)*.48,.85,.081,s?2.24:4.26,.13,rib);
    }
    if(n===4)slab(w/2-2,3.52,2.55,4,.79,.11,0xe0cc3b);
    if(n===2){
      for(let i=0;i<3;i++)slab(0,3.92+i*.53,1.22,10-i*2,.58,.27,grey);
      slab(0,5.21,1.43,3.84,2.66,.22,black);
    }
  }
  // Clipped hedge beds flank the shared-space entrance.
  for(const x of [-14.7,-6.3]){
    for(let i=0;i<3;i++){
      const z=.3-i*3.3;
      box(x,.06,z,1.55,.39,2.97,0x84827a);
      box(x,.51,z,1.39,.67,2.79,0x445b2b);
      for(const dz of [-.86,0,.86])
        add(new T.IcosahedronGeometry(.77,1).scale(1,.51,1),0x607e36,x,.78,z+dz);
    }
  }
  // Rainbow glazing along the north extension.
  box(18.6,5,-41,37.2,14,42,0x65696a);
  box(29,7,-15.5,16,16,9,0x777576);
  box(39,6.5,-17,10,17,26,0x737675);
  const {slab}=mannersFace(add,0,-62,0,-20,black,2.42);
  const colors=[0xb34645,0xdd8451,0xe0c85b,0x93b551,0x439574,0x528aca,0x76679e,0xc2718c,0xc86263];
  for(let i=0;i<42;i++){
    const t=i-20.5;
    for(const y of [4.82,8.37,11.3])slab(t,y,.11,.99,y>10?1.33:1.88,.27,colors[Math.floor(i/5)]);
    for(const y of [6.59,10.02])slab(t,y,.13,.96,1.52,.28,i%3?0x45525d:0x79929d);
    slab(t-.5,7.85,.29,.077,8.3,.19,0xb1b2ac);
  }
  slab(-14,8.1,1.02,.29,6.81,2.13,0xc52726);
}

function mannersBank(add,box){
  const stone=0xd0bfa5,trim=0xeee2c9,shade=0x9d8d76,dark=0x282526;
  const plan=[[0,-19],[0,0],[-3,2],[-19,-5],[-19,-25]];
  wellingtonFootprint(add,plan,-2,17.48,stone);
  wellingtonFootprint(add,[[-2,-18],[-2,-2],[-4,-.65],[-17,-6],[-17,-22]],17.48,22.86,0xc4b79f);
  for(const [x,z,u,v,n] of [[-19,-5,-3,2,5],[-3,2,0,0,1],[0,0,0,-19,5]]){
    const f=mannersFace(add,x,z,u,v),{w,slab,part,arch}=f;
    const step=w/n;
    for(const y of [3.16,7.21,12.3,13.52,16.93,17.5]){
      slab(0,y,.24,w+.38,.28,.67,trim);
      slab(0,y-.22,.17,w+.25,.12,.5,shade);
    }
    for(let i=0;i<w/.48;i++)slab(-w/2+i*.48,13.17,.48,.21,.31,.43,trim);
    for(let i=0;i<n;i++){
      const t=(i+.5)*step-w/2;
      if(n===1){
        slab(t,2.89,.38,2.14,3.98,.8,0x67422b);
        for(const s of [-1,1])for(const y of [2.12,3.83])slab(t+s*.48,y,.83,.82,1.45,.11,0x815638);
        for(let j=0;j<6;j++)slab(0,.09+j*.18,1.38-j*.15,3.46-j*.1,.19,2.77-j*.3,dark);
        slab(0,5,1,w+.44,.44,2.04,trim);
        lowerLights(f,0,6,1.24,1.1,1,trim,dark);
      }else{
        for(let j=0;j<6;j++)slab(t,.21+j*.47,.15,step,.43,.38,stone);
        arch(t,5.68,.24,.87,2.76,trim,dark);
      }
      for(const y of [9.62,15.28]){
        lowerLights(f,t,y,1.45,y>13?1.82:2.66,1,trim,dark);
        slab(t,y+1.28,.37,2.07,.19,.62,trim);
      }
      if(i===Math.floor(n/2))for(const s of [-1,1])
        part(new T.BoxGeometry(2.19,.18,.48).rotateZ(-s*.32),trim,t+s,17.95,.21);
    }
    for(let j=0;j<=n;j++){
      const t=(j/n-.5)*(w-.54);
      part(new T.CylinderGeometry(.28,.36,8.94,10),trim,t,7.42,.53);
      for(const y of [3.21,11.56,11.93,14.04,16.58])slab(t,y,.51,.89,.26,.92,trim);
      slab(t,15.32,.37,.44,2.83,.62,trim);
      if(n===1){
        part(new T.CylinderGeometry(.24,.31,3.86,10),trim,t,2.96,1.48);
        part(new T.CylinderGeometry(.76,.76,.19,18).rotateX(Math.PI/2),dark,t,7.39,1);
        part(new T.CircleGeometry(.69,18),0xe9e5d9,t,7.39,1.11);
      }
    }
  }
  const attic=mannersFace(add,-4,-.65,-2,-2);
  attic.slab(0,20.45,.08,2.42,3.37,.22,shade);
  attic.slab(0,20.44,.21,2.05,3.16,.16,dark);
  attic.slab(0,19,.57,3.26,.24,1.28,trim);
  attic.slab(0,19.94,1.13,3.21,.13,.15,trim);
  for(let i=-7;i<=7;i++)attic.slab(i*.21,19.5,1.13,.073,.89,.09,trim);
  for(const side of [-1,1]){
    attic.part(new T.BoxGeometry(1.83,.23,.45).rotateZ(-side*.42),trim,side*.81,23.18,.16);
    const {slab,part}=attic;
    part(new T.BoxGeometry(1.31,.14,.4).rotateZ(-side*.34),stone,side*.6,22.95,.17);
    slab(side*.82,22.41,.19,1.14,.23,.3,stone);
  }
  for(const [x,z,u,v] of [[-17,-6,-4,-.65],[-2,-2,-2,-18]]){
    const f=mannersFace(add,x,z,u,v);
    for(let j=-2;j<=2;j++)lowerLights(f,j*2.47,20.46,1.36,2.17,2,stone);
    f.slab(0,22.88,.1,f.w,.23,.45,shade);
  }
  // Narrow adjoining shops between the bank and Edisons.
  for(let j=0;j<2;j++){
    const z=-19-j*9.6;
    wellingtonFootprint(add,[[0,z],[0,z-9.6],[-19,z-15.6],[-19,z-6]],-2,12.42,j?0xb0b3b2:0x93927e);
    const f=mannersFace(add,0,z,0,z-9.6,dark,2.6);
    for(let i=-2;i<=2;i++)for(const y of [5,8.82])f.arch(i*1.79,y+2.1,.16,.59,y,stone,dark);
    for(const y of [4.26,8.15,12.32])f.slab(0,y,.19,9.6,.24,.57,trim);
  }
}

function mannersTaco(add,box){
  const coal=0x242529,steel=0x555860;
  const base=[[0,0],[0,16],[-26,16],[-26,10],[-35,10],[-27,-13],[-3,-3]];
  wellingtonFootprint(add,base,-2,3.84,coal);
  wellingtonFootprint(add,[[-4,2],[-4,16],[-26,16],[-26,10],[-31,10],[-24,-7],[-6,1]],3.84,7.97,steel);
  for(const [x,z,u,v] of [[-3,-3,-27,-13],[0,0,-3,-3],[0,16,0,0]]){
    const {slab,part,w}=mannersFace(add,x,z,u,v,coal,1.68);
    const corner=w<5;
    const run=corner?6.4:5.85;
    part(new T.BoxGeometry(w,.21,Math.hypot(run,4.24)).rotateX(Math.atan2(4.24,run)),steel,0,5.94,1.68-run/2);
    for(let i=0;i<w;i++){
      part(new T.BoxGeometry(i%4?.1:.87,.13,Math.hypot(run,4.24)).rotateX(Math.atan2(4.24,run)),coal,i-w/2+.5,6.12,1.68-run/2);
    }
    if(corner){
      slab(0,3.58,1.69,6.14,.83,.38,coal);
      for(let j=0;j<18;j++)slab(0,4.1+j*.18,1.38,4.82,.09,.15,0x15151b);
      slab(0,5.55,1.55,2.37,2.48,.14,0x75216d);
      const bell=new T.Shape();
      bell.moveTo(-1,-.4);
      bell.bezierCurveTo(-.62,-.12,-.95,.94,0,.94);
      bell.bezierCurveTo(.95,.94,.62,-.12,1,-.4);
      bell.quadraticCurveTo(0,-.05,-1,-.4);
      part(new T.ShapeGeometry(bell,10).rotateZ(.45),0xf6eced,0,5.62,1.68);
      part(new T.RingGeometry(.81,1,24).scale(1,.29,1).rotateZ(.45),0xf6eced,.22,5.14,1.71);
      part(new T.CircleGeometry(.19,12),0xf6eced,.22,5.14,1.74);
    }
  }
}

function mannersOaks(add,box){
  const cream=0xe1d9c5,glass=0x384954,red=0x973c32;
  wellingtonFootprint(add,[[0,0],[57,14],[57,39],[0,39]],-2,6.35,glass);
  wellingtonFootprint(add,[[4,5],[57,18],[57,39],[4,39]],6.35,8.42,cream);
  for(const [x,z,u,v] of [[0,0,0,39],[57,14,0,0]]){
    const {w,slab,part}=mannersFace(add,x,z,u,v,red,1.82);
    slab(0,5,.12,w,2.63,.27,glass);
    part(new T.BoxGeometry(w,.15,5.08).rotateX(.464),cream,0,7.36,-1.92);
    for(let j=0;j<w;j+=1.33){
      slab(j-w/2,5,.31,.089,2.69,.14,cream);
      part(new T.BoxGeometry(.047,.07,5.08).rotateX(.464),0xbeb9b0,j-w/2,7.45,-1.92);
    }
  }
  const dixon=mannersFace(add,0,39,57,39,red,1.68);
  dixon.slab(0,5,.13,57,2.67,.28,glass);
  for(let i=-21;i<=21;i++)dixon.slab(i*1.33,5,.31,.09,2.72,.16,cream);
  dixon.part(new T.BoxGeometry(57,.15,5.08).rotateX(.464),cream,0,7.36,-1.92);
  const hall=stoutFront(add,-Math.PI/2,0,22);
  hall.slab(0,6.54,.44,12,5.53,.59,glass);
  for(let j=-6;j<=6;j++)hall.slab(j,6.54,.81,.097,5.57,.16,cream);
  hall.part(new T.BoxGeometry(12,.21,7.37).rotateX(.385),cream,0,10.66,-2.55);
  hall.slab(0,10.06,-5.92,12,3.62,.24,glass);
  for(const side of [-1,1]){
    hall.slab(side*6.03,8.65,-2.64,.19,3.83,6.8,glass);
    for(let i=0;i<4;i++)hall.part(new T.BoxGeometry(.13,.15,7.31).rotateX(.385),cream,side*(6+i*.73),10.75-i*.79,-2.55);
  }
  box(6,10.11,7.26,4.4,3.48,6.7,0xa19d92);
  box(3.73,10.11,7.26,.2,3.38,6.6,0x2c518b);
  box(19,8.2,23,25,.69,6,cream);
  const shops=stoutFront(add,-Math.PI/2,0,22);
  for(let i=-4;i<=4;i++){
    shops.slab(i*1.28,1.62,.34,1.19,2.88,.14,i%3?0x89735e:0x463b35);
    shops.slab(i*1.28,2.57,.45,1.19,.07,.09,0x433839);
    if(i%3){
      shops.slab(i*1.28,1.42,.46,.47,.93,.09,i%2?0xe2c7a3:0x3b484d);
      shops.slab(i*1.28,1.86,.46,.72,.29,.09,i%2?0xe2c7a3:0x3b484d);
    }
    shops.slab(i*1.28,2.91,.43,.99,.077,.1,0xffe9b0);
    shops.slab(i*1.28,.57,.45,1.16,.34,.17,0xb8b3a9);
  }
  for(const t of [-6,-3,3,6])shops.slab(t,1.68,.62,.25,3.53,.33,cream);
  shops.slab(0,3.29,1.86,12,.2,.18,red);
}
// Dixon is 213.7 m along the Lower Cuba grid. Heights here are offsets
// from the 6.01 m road node, including the slight fall towards the east.
function dixonMall(add,box){
  const iron=0x343236,red=0xb34438,stone=0x5a5953;
  const {beam}=queensKit(add,box);
  const profile=[[-46,-1.2],[-42,-1],[-32,-.72],[-16,-.35],[-10,-.1],[-6,-.03],[6,-.03],[10,.08],[22,.48]];
  function grade(x,z){
    const i=profile.findIndex(([s])=>z<=s);
    const [s,y]=profile[Math.max(0,i-1)],[t,h]=profile[Math.max(1,i)];
    return y+(h-y)*(z-s)/(t-s)-x*(z<-17?.009:.006)+.084;
  }
  function strip(l,r,a,b,c,road=false,lift=0){
    const g=new T.PlaneGeometry(r-l,b-a).rotateX(-Math.PI/2).translate((r+l)/2,0,(a+b)/2);
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++)p.setY(i,lift+(road?.096-p.getX(i)*.006:grade(p.getX(i),p.getZ(i))));
    g.computeVertexNormals();
    add(g,c,0,0,0);
  }
  const bricks=[0x9c5d4b,0xa76750,0xa16350,0xac6c56];
  for(const [start,end,l,r] of [[-46,-2.52,-7.1,9],[2.52,22,-7.1,5]]){
    for(let z=start;z<end;z+=.44){
      const next=Math.min(end,z+.44);
      const row=Math.round((z-start)/.44);
      for(let j=0;j<=(r-l)/1.06+.5;j++){
        const x=l+(j-.5*(row%2))*1.06;
        if(x<r)strip(Math.max(l,x),Math.min(x+1.06,r),z,next,bricks[(row*7+j*3+row*j)%4]);
      }
      for(const x of [-3.75,3.45])strip(x,x+.16,z,next,0xd3ad77,false,.015);
    }
  }
  const rainbow=[0x815490,0x4179b5,0x48935b,0xefca40,0xe48432,0xc74743];
  rainbow.forEach((c,i)=>strip(-4.8,4.8,-2.52+i*.84,-2.52+(i+1)*.84,c,true));
  for(const z of [-3.03,3.03])for(let i=-3;i<=3;i++){
    const x=i*1.77,y=grade(x,z);
    add(new T.CylinderGeometry(.062,.085,1.03,9),i%2?0xe7ddcf:red,x,y+.46,z);
    add(new T.CylinderGeometry(.081,.081,.097,9),red,x,y+.91,z);
    add(new T.IcosahedronGeometry(.088,1),red,x,y+1.02,z);
  }
  for(const x of [-5.75,5.65])for(const z of [-3.48,3.48]){
    const y=grade(x,z);
    box(x,y+1.81,z,.095,3.72,.095,0xe7b13a);
    box(x,y+3.08,z,.34,.96,.34,iron);
    for(const s of [-1,1])for(let i=0;i<3;i++)
      add(new T.CylinderGeometry(.094,.094,.056,10).rotateX(Math.PI/2),
        [0x274437,0x53402a,0xe74536][i],x+s*.18,y+2.8+i*.28,z);
  }

  // Curved fabric gores share their ribs and dip at the tips.
  const ux=-2.32,uz=-5.22,base=grade(ux,uz);
  add(new T.CylinderGeometry(.072,.098,3.56,12),iron,ux,base+1.72,uz);
  function canopy(i,t,f){
    const a=(i+f)*Math.PI/5;
    return [ux+1.92*t*Math.cos(a),base+3.48-1.11*t*t+.22*t*Math.sin(Math.PI*f),uz+1.92*t*Math.sin(a)];
  }
  for(let i=0;i<10;i++){
    const pts=[];
    for(let j=0;j<5;j++){
      const a=j/5,b=(j+1)/5;
      beam(canopy(i,a,0),canopy(i,b,0),.026,iron);
      for(let k=0;k<4;k++){
        const p=canopy(i,a,k/4),q=canopy(i,b,k/4),r=canopy(i,b,(k+1)/4),s=canopy(i,a,(k+1)/4);
        pts.push(...p,...r,...q);
        if(j)pts.push(...p,...s,...r);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
    g.computeVertexNormals();
    add(g,[0xbe484b,0xdd713a,0xe3bb43,0x509564,0x459891,0x347eae,0x506aba,0x7351a4,0xa45187,0xc24354][i]);
    beam([ux,base+2.29,uz],canopy(i,.65,0),.022,iron);
  }

  function bed(x,z,w,d){
    const y=grade(x,z);
    box(x,y+.12,z,w,.52,d,stone);
    for(const s of [-1,1])for(let k=0;k<2;k++)
      for(let j=0;j<Math.floor(d/.46);j++)
        box(x+s*w/2,y+.095+k*.18,z-d/2+.24+j*.46+k*.08,.11,.16,.43,(j+k)%2?0x6b685e:0x484948);
    for(let j=0;j<d*1.38;j++){
      const v=z-d/2+.4+j*.68;
      for(const s of [-1,1])add(new T.IcosahedronGeometry(.51,1).scale(w*.52,.68,1),
        [0x667136,0x66603e,0x868447][j%3],x+s*w*.21,y+.48,v);
    }
  }
  bed(-1.05,-24,2.48,8.3);
  bed(3.48,-32,1.34,4);
  bed(3.79,-14,1.48,4.7);
  bed(-1.35,10,2.52,5.6);
  for(const [x,z,s] of [[3.64,-37,1],[3.71,-18,1],[-2.66,-25,-1],[-2.66,-21,-1],[3.6,-9,1]]){
    const y=grade(x,z);
    for(const side of [-1,1])add(new T.TorusGeometry(.33,.041,6,12,Math.PI),red,x,y+.08,z+side*.8);
    for(let j=0;j<5;j++){
      box(x+s*(j*.1-.2),y+.44,z,.093,.06,2.13,0xad9579);
      box(x+s*(.26+j*.022),y+.55+j*.091,z,.06,.079,2.13,0xac9c83);
    }
  }
  for(const z of [-33,-15]){
    const y=grade(2.7,z);
    add(new T.CylinderGeometry(.047,.08,4.4,8),red,2.7,y+2.18,z);
    add(new T.ConeGeometry(.36,.22,12),red,2.7,y+4.44,z);
    add(new T.IcosahedronGeometry(.19,1),0xffe6b1,2.7,y+4.23,z);
  }
  const y=grade(-2.4,-16.4);
  box(-2.45,y+1.13,-16.4,.13,2.29,2.03,0x676567);
  box(-2.03,y+2.29,-16.4,1.11,.14,2.18,0x999592);
  for(const s of [-1,0,1]){
    box(-2.04,y+1.09,-16.4+s,.97,2.29,.076,0x736f72);
    box(-2.05,y+1.17,-16.4+s+.05,.81,1.82,.034,0xa64067);
    if(s)box(-2.31,y+1.25,-16.4+s*.5,.3,.47,.36,iron);
  }
}

function dixonOptical(add,box){
  const green=0x25896a,grey=0x4c4f50;
  wellingtonFootprint(add,[[0,1],[1,0],[30,0],[30,24],[0,24]],-2,5.81,grey);
  box(15,6.37,12,25,1.16,19,0x71716a);
  for(const [x,z,u,v] of [[0,1,0,24],[30,0,1,0],[1,0,0,1]]){
    const {part,w,slab}=mannersFace(add,x,z,u,v,green,2.33);
    for(let j=0;j<6;j++){
      const a=(j+.5)*Math.PI/12;
      part(new T.BoxGeometry(w,.091,.42).rotateX(a),green,0,3.65+1.55*Math.cos(a),.81+1.55*Math.sin(a));
    }
    part(new T.BoxGeometry(w,.18,3.82).rotateX(.49),grey,0,6.06,-.83);
    for(let i=0;i<w;i+=3.5)slab(i-w/2,1.62,.41,.21,3.3,.28,0xe5dec9);
  }
  for(let i=0;i<8;i++){
    const a=Math.PI*(i+.5)/16;
    add(new T.BoxGeometry(1.07,1.35,.36).rotateY(a),green,.95-3*Math.sin(a),3.87,.95-3*Math.cos(a));
  }
}

function dixonBarkers(add,box){
  const white=0xebe8e1,frame=0x46484c;
  const plan=[[0,0],[11,0],[14,3],[14,34],[0,34]];
  wellingtonFootprint(add,plan,-2,12.18,white);
  box(6.7,12.77,16,11,1.24,29,0xc8c6bf);
  for(const i of [0,1,2]){
    const [x,z]=plan[i],[u,v]=plan[i+1];
    const f=mannersFace(add,u,v,x,z,white,2.17);
    for(const y of [6.25,10.01]){
      const n=Math.ceil(f.w/3.17);
      for(let j=0;j<n;j++)lowerLights(f,(j/n-.5+.5/n)*f.w,y,f.w/n-.32,2.72,2,frame,0x647077);
      f.slab(0,y-1.66,.23,f.w+.12,.24,.48,white);
    }
    f.slab(0,12.21,.24,f.w+.17,.41,.55,white);
  }
}
function cubaBucketFountain(add,box){
  const iron=0x242a2b,water=0x469f9e,rim=0xa69e90;
  const {beam}=queensKit(add,box);
  box(0,-.12,0,5,.8,13.28,0x635f59);
  box(0,.29,0,4.58,.04,12.86,water);
  for(const s of [-1,1]){
    box(2.39*s,.34,0,.22,.18,13.28,rim);
    box(0,.34,6.53*s,4.56,.18,.22,rim);
  }
  const red=0xe33822,blue=0x1574bb,yellow=0xffca17;
  // Longitudinal offset, axle height, scoop radius, tilt and enamel.
  const rows=[[-1.44,6.7,.29,.18,blue],[1.44,6.7,.29,-.32,yellow],
    [-2.15,5.74,.36,.62,yellow],[0,5.76,.36,-.22,red],[2.15,5.74,.36,-.4,blue],
    [-1.33,4.62,.44,-.26,red],[1.33,4.62,.44,.4,yellow],
    [-2.24,3.44,.48,-.52,blue],[0,3.44,.51,.17,yellow],[2.24,3.44,.48,.31,red],
    [-1.22,2.32,.54,.23,yellow],[1.22,2.32,.54,-.22,blue],[0,1.09,.71,.44,red]];
  for(const s of [-1,1]){
    const x=s*.79;
    for(const t of [-1,1]){
      beam([x,.27,t*1.44],[x,7.43,t*1.44],.068,iron);
      beam([x,.31,t*2.88],[x,3.44,t*1.44],.052,iron);
      beam([x,7.43,t*1.44],[0,7.43,t*1.44],.07,iron);
      beam([0,7.43,t*1.44],[0,6.76,t*1.44],.022,0xb0e1e5);
    }
    for(const [h,w] of [[1.09,1.44],[2.32,1.44],[3.44,2.24],[4.62,1.44],[5.74,2.15],[6.7,1.44]])
      beam([x,h,-w],[x,h,w],.049,iron);
  }
  for(const [z,h,r,a,c] of rows){
    beam([-.86,h,z],[.86,h,z],.041,iron);
    const profile=[[0,-.76],[.53,-.76],[.81,-.53],[1,.56],[.91,.56],[.72,-.45],[.49,-.65],[0,-.65]];
    const bowl=new T.LatheGeometry(profile.map(([u,v])=>new T.Vector2(u*r,v*r)),14);
    add(bowl.scale(1,1,1.08).rotateX(a),c,0,h,z);
    add(new T.CylinderGeometry(.7*r,.7*r,.022,14),water,0,h-.11*r,z);
    for(const s of [-1,1])add(new T.CylinderGeometry(.078,.078,.09,8).rotateZ(Math.PI/2),rim,s*.86,h,z);
  }
  for(const z of [-3.7,0,3.7])for(const r of [.38,.76,1.18])
    add(new T.TorusGeometry(r,.016,4,24).rotateX(Math.PI/2),0x8fcac4,0,.315,z);
}

// Street-facing sides meet at the origin. X and Z point into the lot by sx, sz.
function vivianCorner(sx,sz,depth,width,cut,height,wall,decorate){
  return (add,box)=>{
    const x=sx*depth,z=sz*width,a=sx*cut,b=sz*cut;
    const edge=[[0,z],[0,b],...(cut?[[a,0]]:[]),[x,0]];
    wellingtonFootprint(add,[...edge,[x,z]],-2,height,wall);
    box(x*.55,height+.09,z*.55,depth*.73,.2,width*.72,0x767574);
    for(let i=1;i<edge.length;i++){
      const [p,q]=sx*sz<0?[edge[i-1],edge[i]]:[edge[i],edge[i-1]];
      decorate(add,p,q,i===1?'cuba':i===edge.length-1?'vivian':'corner');
    }
  };
}

function vivianBank(add,p,q,side){
  const f=mannersFace(add,...p,...q),{slab,part,w}=f;
  const stone=0x555555,trim=0xeee8d9,glass=0x273340;
  slab(0,1.54,.04,w,4.32,.15,0x393936);
  for(const [y,h,d,c] of [[3.68,.26,.55,stone],[12.07,.19,.49,trim],[12.88,.25,.85,trim],[13.12,.14,1,trim]])
    slab(0,y,d/2-.05,w+.22,h,d,c);
  if(side==='corner'){
    slab(0,1.65,.21,1.65,2.98,.22,0x952232);
    slab(0,1.6,.34,.046,2.8,.08,0x571f21);
    for(const s of [-1,1]){
      part(new T.CylinderGeometry(.14,.18,3,12),trim,s*1.13,1.7,.47);
      part(new T.SphereGeometry(.057,8,6),0xc19d48,s*.18,1.41,.4);
    }
    for(let j=0;j<3;j++)slab(0,.05+j*.105,.43,3.04,.12,1.8-j*.37,trim);
    slab(0,3.39,.42,3,.51,.94,trim);
    part(new T.RingGeometry(2,2.17,18,1,.78,1.58),trim,0,2.18,.81);
    for(const y of [5.66,10.03])lowerLights(f,0,y,1.28,2.12,4,trim,glass);
    for(let j=-4;j<=4;j++)slab(j*.23,13.56,.05,.105,.77,.21,trim);
    slab(0,13.96,0,w,.17,.4,trim);
    return;
  }
  const cols=Math.floor(w/1.15);
  for(let j=0;j<7;j++)for(let i=0;i<cols;i++){
    const t=w*((i+.5)/cols-.5);
    if(Math.abs(t)<.95||Math.abs(Math.abs(t)-3)<.48&&j>=3&&j<=5)continue;
    slab(t,.32+j*.49,.16,w/cols-.045,.45,.22,(i+j)%3?stone:0x605e59);
  }
  for(const u of [-3,0,3])lowerLights(f,u,1.96,u? .93:1.63,u?1.51:2.58,3,stone,glass);
  for(const u of [-.407*w,0,.407*w])for(const y of [5.63,10.14]){
    lowerLights(f,u,y,u?1.03:1.35,u?1.84:2.18,3,trim,glass);
    for(const dy of [-.49,0])slab(u,y+dy,.32,u?1.04:1.36,.047,.06,stone);
  }
  for(const s of [-1,1]){
    for(const u of [s*2,s*3.36]){
      part(new T.CylinderGeometry(.42,.5,7.51,20),trim,u,7.79,.57);
      for(let j=-4;j<=4;j++){
        const a=j*.35;
        part(new T.CylinderGeometry(.039,.044,7.34,5),0xd7d0c0,u+.46*Math.sin(a),7.77,.57+.46*Math.cos(a));
      }
      for(const [y,r,h] of [[3.94,.62,.31],[4.2,.55,.16],[11.48,.52,.17],[11.78,.65,.43]])
        part(new T.CylinderGeometry(r,r*.93,h,16),trim,u,y,.57);
      for(let j=-2;j<=2;j++)part(new T.ConeGeometry(.13,.56,5).rotateX(.34),trim,u+j*.23,11.85,1);
    }
    part(new T.BoxGeometry(1.64,.16,.68).rotateZ(-s*.34),trim,s*.76,7.43,.33);
  }
  slab(0,12.48,.59,8.7,.83,1.28,0xd5cdbd);
  slab(0,13.05,.61,9.18,.26,1.53,trim);
  const t=(side==='cuba'?1:-1)*(w/2-.76);
  for(const y of [6.68,8.34])slab(t,y,.75,.08,.08,1.54,glass);
  slab(t,7.57,.95,.12,1.46,1.16,0xb22531);
  part(new T.CylinderGeometry(.58,.58,.12,16).rotateZ(Math.PI/2),0xb22531,t,6.86,.95);
}

function vivianWarehouse(add,p,q,side){
  const navy=0x394452,steel=0x626e7a;
  const f=mannersFace(add,...p,...q,side==='cuba'?0x493342:null,1.93),{slab,w,arch}=f;
  const n=side==='cuba'?4:5,step=w/n;
  for(const y of [4,8.59,12.94,14.17,17.53]){
    slab(0,y,.15,w+.18,.25,.43,steel);
    slab(0,y-.19,.19,w+.14,.09,.49,navy);
  }
  for(let i=0;i<n;i++){
    const u=(i+.5)*step-w/2;
    if(side==='vivian')lowerLights(f,u,1.58,step*.65,2.6,3,navy);
    for(const j of [-1,0,1]){
      const t=u+j*step*.296;
      for(const y of [6.23,10.74])lowerLights(f,t,y,step*.25,3.5,1,navy,0x637684);
      if(i===0||i===n-1)arch(t,16.33,.16,step*.12,14.55,steel,0x425565);
      else lowerLights(f,t,15.82,step*.245,2.47,1,navy);
    }
    slab(u-step/2,10.85,.23,.39,13.56,.48,steel);
  }
  slab(w/2,10.85,.23,.39,13.56,.48,steel);
}

function cubaSushi(add,box){
  const black=0x201f25,wood=0x865333,gold=0xffc72e,slate=0x474651;
  box(7.5,1.26,0,15,6.52,11,slate);
  const {slab,part}=stoutFront(add,-Math.PI/2,0,0);
  // The parapet is solid behind both curved mouldings.
  for(const u of [-2.64,2.64]){
    const shape=new T.Shape();
    shape.moveTo(-2.06,4.47);
    shape.lineTo(-2.06,4.83);
    shape.bezierCurveTo(-1.23,4.83,-1.02,5.35,0,5.35);
    shape.bezierCurveTo(1.02,5.35,1.23,4.83,2.06,4.83);
    shape.lineTo(2.06,4.47);
    const panel=new T.ExtrudeGeometry(shape,{depth:.26,bevelEnabled:false});
    part(panel.clone(),black,u,0,-.17);
    part(panel.scale(.94,.972,1),slate,u,.02,-.14);
  }
  for(const y of [4.08,4.49])slab(0,y,.11,11,.12,.31,black);
  slab(0,1.64,.13,11,3.5,.32,black);
  for(let i=0;i<12;i++){
    const u=(i-5.5)*.89,door=i===4||i===7||i===8;
    slab(u,1.51,.34,.81,2.42,.09,i%2?0x344047:0x263036);
    slab(u-.43,1.51,.41,.075,2.75,.13,i<7?wood:black);
    if(!door)slab(u,.54,.42,.86,.85,.13,black);
    if(i===4)slab(u,.56,.42,.84,.93,.14,wood);
    if(door)slab(u+.3,1.22,.49,.047,.53,.09,0xc1a98b);
    if(i===2||i===6||i===9)slab(u,1.92,.49,.55,.79,.05,gold);
  }
  slab(0,2.94,.37,10.94,.58,.22,wood);
  slab(-4.19,2.93,.49,2.3,.44,.08,0xe2d6c1);
  slab(0,3.46,1.12,11,.16,2.26,black);
  slab(0,3.49,2.26,11,.4,.17,black);
  slab(0,3.48,2.36,10.88,.061,.04,gold);
  for(let i=-3;i<=3;i++){
    part(new T.BoxGeometry(.047,.052,2.26).rotateX(.28),black,i*1.62,3.89,1.12);
    if(Math.abs(i)===3)slab(i*1.62,3.49,2.39,.59,.36,.05,gold);
  }
  slab(-4.44,3.94,.44,1.07,.74,.58,0xc1bfb5);
  part(new T.CylinderGeometry(.28,.28,.07,16).rotateX(Math.PI/2),0x767977,-4.6,3.94,.75);
  for(let i=-2;i<=2;i++)slab(-4.6,3.94+i*.088,.8,.45,.024,.03,0xb8b3a8);
}

function kisaCubaWindows(f){
  const {w,slab,part,arch}=f,white=0xf0eee8,mint=0x98b497;
  for(const u of [-w/2,0,w/2]){
    slab(u,7.91,.19,.65,8.04,.43,white);
    for(const s of [-1,1])slab(u+s*.18,7.88,.42,.05,7.66,.06,0xd2d2ce);
  }
  for(const u of [-w/4,w/4]){
    for(const j of [-1,0,1]){
      const t=u+j*w*.118;
      for(const y of [6.29,9.75])arch(t,y,.14,.61,y-1.82,white,0x273339);
    }
    part(new T.BoxGeometry(1.32,1.32,.18).rotateZ(Math.PI/4).scale(1,.25,1),0xd99a36,u,7.36,.19);
    for(const y of [4.19,6.98,7.72,11.42])slab(u,y,.16,w/2-.64,.095,.19,white);
    for(let i=-2;i<=2;i++)for(const s of [-1,1])
      part(new T.BoxGeometry(.72,.095,.14).rotateZ(s*.32),mint,u+i*1.35+s*.33,10.78,.21);
  }
  slab(0,11.53,.15,w,.25,.39,white);
}

function vivianDeco(add,p,q,side){
  const corner=side==='corner',mint=0xa2bda0,gold=0xd79b43;
  const f=mannersFace(add,...p,...q,0xd9dfcd,1.88),{slab,w,part}=f;
  if(side==='cuba')return kisaCubaWindows(f);
  const n=corner?3:Math.round(w/2.19);
  for(let i=0;i<n;i++){
    const u=((i+.5)/n-.5)*w;
    for(const y of [5.59,9.02])lowerLights(f,u,y,w/n-.34,2.3,3,0x383e3a);
    if(corner){
      for(const y of [6.99,10.36])for(let j=-4;j<=4;j++){
        const a=j*.34;
        part(new T.BoxGeometry(.16,.48,.11).rotateZ(a),mint,u-.51*Math.sin(a),y+.51*Math.cos(a),.17);
        part(new T.BoxGeometry(.09,.39,.12).rotateZ(a),gold,u-.19*Math.sin(a),y+.19*Math.cos(a),.22);
      }
    }else part(new T.BoxGeometry(.72,.72,.19).rotateZ(.785).scale(1,.45,1),gold,u,7.31,.16);
    if(corner||i%3===0)slab(u-w/n/2,7.8,.24,.21,7.56,.41,mint);
  }
  slab(0,11.53,.15,w,.25,.39,0xf9f3e8);
  if(corner){
    slab(0,11.96,.03,w,1.36,.37,0xf2eee6);
    for(const s of [-1,1])part(new T.BoxGeometry(w*.52,.39,2.19).rotateZ(-s*.18),mint,s*w*.25,3.88,.98);
  }
}

function vivianOmbra(add,p,q,side){
  const trim=0xdcd8c6,sage=0x949584;
  const f=mannersFace(add,...p,...q,0x453835,1.77),{w,slab,part}=f;
  const n=Math.max(1,Math.round(w/4.6));
  slab(0,.28,.31,w,.57,.14,0x763d31);
  for(let i=0;i<n;i++){
    const u=w*((i+.5)/n-.5);
    for(const y of [5.67,9.46])lowerLights(f,u,y,w/n-.59,2.31,side==='corner'?1:4,0x41413b);
    slab(u,7.55,.12,w/n-.66,.84,.26,trim);
    slab(u,7.55,.27,w/n-.89,.58,.1,sage);
    slab(u-w/n/2,8,.21,.32,8.18,.42,sage);
    part(new T.CylinderGeometry(.22,.22,.09,12).rotateX(Math.PI/2),sage,u,11.69,.25);
  }
  for(const y of [4.19,10.95,12.26])slab(0,y,.17,w,.17,.44,trim);
  if(side==='corner'){
    slab(0,12.1,0,w,1.14,.52,sage);
    slab(1,7.44,.91,.64,4.1,.24,0xb3282e);
    part(new T.CylinderGeometry(.68,.68,.26,16).rotateX(Math.PI/2),0x253d62,1,9.74,.91);
  }
}

// Measured intervals along Cuba, with frontages clipped to the neighbouring verandahs.
// Each row describes one parcel, not necessarily one retail tenancy.
function cubaRow(name,x,z,front,start,end,depth,roof,bays,style,paint,awning){
  const side=Math.sign(front),w=end-start;
  return lowerCuba(name,[[x,z]],front,(start+end)/2,(add,box)=>{
    const trim=style==='steel'?0x596264:0xe8dfc9;
    box(side*depth/2,roof/2-1,0,depth,roof+2,w,paint);
    box(side*depth/2,roof+.08,0,depth-.64,.18,w-.61,0x807f79);
    const f=cubaFront(add,-side*Math.PI/2,0,0,w,awning,0x302f2d,1.95);
    const {part,slab,arch}=f,pitch=w/bays;
    slab(0,roof,.05,w,.28,.52,trim);
    if(style==='classical')cubaClassical(f,w,roof,bays,trim);
    else if(style==='low'){
      slab(0,4.39,.16,w-.24,.86,.23,0x485456);
      for(let j=0;j<bays;j++)slab(j*pitch-w/2,4.4,.31,.1,1,.11,trim);
    }else{
      const floors=roof>15?Math.round((roof-4)/3.7):roof>11?2:1,step=(roof-4.87)/floors;
      for(let i=0;i<bays;i++){
        const t=(i+.5)*pitch-w/2;
        slab(t-pitch/2,(roof+3.8)/2,.16,.31,roof-3.8,.4,trim);
        for(let j=0;j<floors;j++){
          const base=4.34+j*step;
          if(style==='arch'&&j===floors-1){
            for(const s of [-1,1])arch(t+s*pitch*.205,base+step*.64,.19,pitch*.16,base+.24,trim,0x384248);
          }else lowerLights(f,t,base+step*.48,pitch-.65,step*.73,style==='steel'?4:3,trim,0x425057);
          slab(t,base,.21,pitch,.19,.49,trim);
          if(style==='deco')slab(t,base+step-.09,.18,pitch*.68,.22,.3,awning);
        }
        if(style==='deco')slab(t-pitch/2,roof-.47,.24,.48,1.85,.5,trim);
        if(style==='arch')for(let j=-2;j<=2;j++)slab(t+j*pitch/5,roof-.33,.22,.22,.4,.42,trim);
      }
      slab(w/2,(roof+3.8)/2,.16,.31,roof-3.8,.4,trim);
    }
    if(style==='steel'){
      for(let j=0;j<bays;j++)part(new T.BoxGeometry(pitch-.1,.13,2.91).rotateX(.31),
        0x758389,(j+.5)*pitch-w/2,roof+.59,-1.57);
    }
    if(name==='Cuba Mall East Gallery'){
      box(18.4,roof+2.63,6,10,5.26,19,0x938b82);
      for(let i=-2;i<=2;i++)box(13.35,roof+2.61,6+i*3.5,.17,3.22,2.86,0x4d595a);
    }
  });
}

// Locations in the Lower Cuba frame. Long lots are split at the DSM roof steps.
function upperCubaShops(){
  const cream=0xe0d7c3,brick=0xa86852,coal=0x35363a,green=0x385950,wine=0x773c39;
  const result=[];
  function lot(x,z,front,depth,sections,exposed=0,wing=null){
    const mid=(sections[0][0]+sections[sections.length-1][1])/2;
    const pieces=sections.map(([a,b,h,n,style,wall,awning])=>({
      offset:(a+b)/2-mid,
      make:cubaRow('',x,z,front,a,b,depth,h,n,style,wall,awning).model
    }));
    result.push(lowerCuba('Cuba frontage '+x+','+z,[[x,z]],front,mid,(add,box)=>{
      for(const {offset,make} of pieces)make(
        (g,c,u=0,y=0,v=0)=>add(g,c,u,y,v+offset),
        (u,y,v,...args)=>box(u,y,v+offset,...args));
      const dir=Math.sign(front);
      if(exposed){
        const [a,b,h,,,wall]=sections[exposed<0?0:sections.length-1];
        const f=stoutFront(add,exposed<0?Math.PI:0,dir*depth/2,(exposed<0?a:b)-mid);
        const bays=Math.round(depth/3.65),levels=Math.max(1,Math.round(h/3.95));
        for(let j=0;j<levels;j++){
          for(let i=0;i<bays;i++)
            lowerLights(f,depth*((i+.5)/bays-.5),(j+.53)*h/levels,1.84,2.18,2,wall);
          f.slab(0,(j+1)*h/levels-.24,.12,depth,.16,.35,wall);
        }
      }
      if(wing){
        const [setback,start,end,base,top]=wing;
        const width=end-start;
        box(dir*(setback+depth)/2,(base+top)/2,(start+end)/2-mid,
          depth-setback,top-base,width,0xa5a19a);
        const f=stoutFront(add,-dir*Math.PI/2,dir*setback,(start+end)/2-mid);
        for(let y=base+2;y<top-1;y+=3.63)
          lowerLights(f,0,y,width-.85,1.85,Math.ceil(width/1.9),coal);
      }
    }));
  }
  // Wakefield to Manners. Return wing follows the irregular rear boundary.
  result.push(lowerCuba('Lower Cuba West Return',[[63,455]],-11,88.65,(add,box)=>{
    wellingtonFootprint(add,[[0,-8.15],[0,8.15],[-20,1.3],[-20,39],[-37,34],[-37,-33],[-20,-33],[-20,-16]],-2,22.3,0xcecdc7);
    const f=cubaFront(add,Math.PI/2,0,0,16.3,0x344656,coal);
    for(let j=0;j<5;j++)for(let i=-2;i<=2;i++)
      lowerLights(f,i*3.12,5.87+j*3.48,2.54,2.29,3,cream);
    for(let i=-2;i<=2;i++)f.slab(i*3.12-1.52,13,.22,.27,18.6,.43,cream);
  }));
  // Ghuznee to Vivian. Garrett and Swan share a crossing near station 461.
  lot(-45,763,-8,24,[[413.1,421,13.6,2,'arch',cream,wine]]);
  lot(-11,779,7.6,20,[[413.1,425,12.7,3,'deco',0xdcd6ca,coal]]);
  lot(-46,773,-8,18,[[421,432,6.3,3,'steel',0xb6b3a6,green]]);
  lot(-18,786,7.6,13,[[425,430.7,8.7,2,'classical',cream,green]]);
  lot(-56,779,-8,33,[[432,440,5.4,3,'low',0x958779,coal]]);
  lot(-53,789,-8,20,[[440,448,9.1,2,'classical',0xc7bbac,wine]]);
  lot(-56.52,796.6,-8,20,[[448,455,6.8,2,'steel',0x9fafa9,coal]],1);
  lot(-27,827,7.6,26,[[464.2,476,15.7,3,'arch',0xd1b797,coal]],-1);
  lot(-69,820,-8,26,[[468.6,488,24.9,6,'deco',0xe2dacf,green]],-1);
  lot(-36,837,7.6,16,[[476,488,10,3,'classical',0xbab9ab,wine]]);
  lot(-35,850,7.6,27,[[488,500.4,9.9,3,'steel',0xc7cecc,coal]]);
  lot(-68,838,-8,12,[[488,501,10.1,3,'steel',0xb0a79d,coal]]);
  lot(-85,841,-8,41,[[501,507.6,8.2,2,'deco',cream,wine]],0,[5,501.2,507.4,8.2,26.6]);
  // Vivian to Abel Smith. Hotel wings step down behind the old street walls.
  lot(-80,947,7,15,[[596.35,605,8.6,2,'classical',cream,coal]]);
  lot(-82,956,7,19,[[605,615,18.6,3,'arch',cream,wine]]);
  lot(-111,946,-8.8,12,[[602.7,620,7.1,4,'steel',0xd8d0b9,coal]]);
  lot(-84,986,7,36,[[615,641,16.4,7,'arch',0xe6dfcf,coal],[641,667,8.3,6,'steel',0xb5b9ae,green]],0,[7.1,643,666.7,8.3,23.8]);
  lot(-127,971,-8,26,[[620,662,14.2,10,'deco',0xd4c9b6,coal]]);
  lot(-133,995,-8,17,[[662,668,8.4,2,'classical',cream,green]]);
  lot(-91,1025,7.6,49,[[667,676,10.6,2,'steel',0x999b99,wine],[676,688,22,4,'steel',0x707c85,coal]],0,[6.6,676.2,687.7,22,26.3]);
  lot(-138,1009,-8,10,[[675,684,4.58,3,'low',0xbeaa91,green]]);
  lot(-110,1034,7.6,17,[[688,699,5.3,3,'low',0xd3c29b,wine]]);
  lot(-118,1042,7.6,14,[[699,708,9.6,3,'classical',cream,coal]]);
  lot(-122,1054,7.6,11,[[708,723,4.38,4,'low',0x969592,green]]);
  lot(-156,1052,-8,19,[[722,730,7.9,2,'steel',brick,coal]]);
  lot(-129,1067,7.6,12,[[723,736,10.92,3,'deco',0xe4ddd0,green]]);
  lot(-155,1062,-8,10,[[730,740,7.76,3,'classical',0xc4af99,wine]]);
  lot(-161,1070,-8,14,[[740,748,4.83,2,'low',0xbcaf9a,coal]],1);
  // Abel Smith to the bypass. Keep open yards and the Tonks Grove entrance.
  lot(-185,1096,-7.6,41,[[766,790,6.95,6,'steel',0xb4b3a8,coal]],-1);
  lot(-152,1126,8,10,[[783,806,8.32,5,'deco',cream,green]]);
  lot(-138,1159,7.5,61,[[806,833.6,11.74,7,'steel',0xc9c7bf,coal]]);
  lot(-192,1151,-8,14,[[828,833.6,7.8,2,'classical',cream,wine]],1);
  lot(-195,1166,-7.6,10,[[842,852,8.6,3,'steel',0xb5bcae,coal]],-1);
  lot(-167,1180,7.6,22,[[844,854.7,7.91,3,'deco',0xd2c6ad,green]],1);
  // Arthur Street to Webb.
  lot(-212,1193,-7.6,18,[[872,884,8.72,3,'classical',0xe0d2b3,coal]],-1);
  lot(-181,1211,7.6,20,[[878,889,9.54,3,'arch',brick,green]]);
  lot(-212,1203,-7.6,14,[[884,890,7.86,2,'steel',0xc4c7bf,wine]]);
  lot(-210.71,1210.15,-7.6,6,[[891,896,7.86,2,'classical',cream,coal]]);
  lot(-187,1221,7.6,12,[[889,900,7.76,3,'classical',0xd2cbbd,wine]]);
  lot(-223,1215,-8,23,[[897,908,7.72,3,'steel',0xaca499,green]]);
  lot(-190,1229,7.6,17,[[900,906,11.5,2,'deco',cream,coal]]);
  lot(-221,1225,-8,12,[[908,914,7.85,2,'classical',0xccb490,green]]);
  lot(-196,1239,7.6,13,[[906,924,11.34,5,'arch',brick,coal]],1);
  lot(-223,1234,-7.6,12,[[915,925,8.2,3,'steel',0xcac6b8,wine]],1);
  return result;
}

const CUBA_RETAIL_ROWS=[
  ...upperCubaShops(),
  cubaRow('Manners West Arcade',34,543,-7.5,174,190.7,39,16.6,4,'arch',0xb5a591,0x483739),
  cubaRow('Manners West Shops',30,554,-7.5,190.7,198.7,39,7.64,2,'steel',0xbac2c1,0x234859),
  cubaRow('Dixon North Shops',27,562,-7.5,198.7,208.1,39,7.2,3,'deco',0xebe5d8,0x2d3336),
  cubaRow('Cuba Mall East North',60,631,5.85,244,266.3,46,9.8,6,'classical',0xd9c59f,0x34494b),
  cubaRow('Cuba Mall East Fountain',54,646,5.85,266.3,276.3,46,8.22,3,'steel',0xb3ada4,0x843429),
  cubaRow('Cuba Mall East Gallery',34,671,6.5,276.3,327.5,26,14.46,12,'deco',0xe3d6b5,0x43675a),
  cubaRow('Cuba Mall East Arcade',24,700,6.5,327.5,338,29,9.14,3,'steel',0x9caaa8,0x484453),
  cubaRow('Cuba Mall East Chambers',19,716,6.5,338,360.3,31,13.54,6,'arch',0xb8866e,0x412f2c),
  cubaRow('Cuba Mall East South',12,731,6.5,360.3,371.9,29,8.35,3,'classical',0xccc6b7,0x435583),
  cubaRow('Cuba Mall West Department Store',-2,619,-8,254,287.3,49,14.42,8,'arch',0xd7c7ad,0x37393b),
  cubaRow('Cuba Mall West Fountain',-12,647,-8,287.3,306.2,49,13.84,5,'deco',0xd6d3c6,0x914336),
  cubaRow('Cuba Mall West Arcade',-7,669,-8,306.2,324.3,21,10.21,5,'steel',0x99aca8,0x263636),
  cubaRow('Cuba Mall West Studios',-27,683,-8,331.6,339.5,48,12.36,2,'arch',0xab8168,0x724932),
  cubaRow('Cuba Mall West Narrow Shop',-25,691,-8,339.5,344.6,39,7.58,2,'deco',0xe3d7be,0x376758),
  cubaRow('Cuba Mall West Emporium',-33,700,-8,344.6,363.6,48,7.83,5,'classical',0xe2dbcd,0x643a40),
  cubaRow('Cuba Mall West Kiosk',-27,716,-8,363.6,369.8,24,5.98,2,'low',0xd4b384,0x564437),
  cubaRow('Vivian West Chambers',-90,878,-8.4,529.9,549.5,24,12.46,5,'arch',0x9a887d,0x383635),
  lowerCuba('St Pierres Sushi 189 Cuba',[[-59,894]],7.3,544.1,cubaSushi,[
    {text:'bentobowl',x:-.55,y:2.93,z:-4.19,w:2.11,h:.34,yaw:-Math.PI/2,ink:0xa23a2a},
    {text:"st pierre’s  sushi",x:-.51,y:2.94,z:0,w:5.8,h:.52,yaw:-Math.PI/2,ink:0xffdb77},
    ...[-4.86,4.86].map(z=>({text:'SUSHI',x:-2.43,y:3.49,z,w:.51,h:.17,yaw:-Math.PI/2,ink:0x211e23}))]),
  cubaRow('Cuba North of Sushi',-51,884,7.2,526.4,538.6,23,4.24,4,'low',0xb6b7b5,0xe8b629),
  cubaRow('Cuba East Terrace',-41,877,7.2,516.1,526.4,37,9.18,3,'classical',0xd2c0aa,0x493837),
  cubaRow('Cuba East Upper Arcade',-44,862,7.2,500.4,516.1,20,13.78,4,'arch',0xb3957f,0x3c4a44),
  cubaRow('Cuba West Terrace',-79,862,-8.4,513,529.9,17,8.19,5,'steel',0x9daba9,0x373639),
  cubaRow('Cuba West Narrow Studio',-75,852,-8.4,507.6,513,14,7.6,2,'deco',0xd3cfc0,0x345453),
];

// Karori Road, LINZ Wellington 2025 BQ31_1000_2028/2029/1930, BQ31_10000_0203
// (CC BY 4.0). Local +X follows the shopping strip east. Pump islands,
// posts, illuminated canopy bands and collision remain owned by nzFuelBatch.
function karoriFront(add,x,z,y,width,height,count,angle,band){
  const c=Math.cos(angle),s=Math.sin(angle);
  const panel=(u,v,t,w,h,d,colour)=>{
    const g=new T.BoxGeometry(w,h,d).rotateY(angle);
    add(g,colour,x+c*u+s*t,y+v,z-s*u+c*t);
  };
  const pitch=width/count;
  panel(0,height/2,.04,width,height,.14,0x304751);
  panel(0,.22,.14,width,.44,.18,0x66665f);
  panel(0,height-.34,.2,width,.68,.43,band);
  panel(0,height-1.18,.15,width,.075,.13,0xbcbeb7);
  for(let i=0;i<=count;i++){
    const u=-width/2+pitch*i;
    panel(u,height*.5,.18,.115,height,.23,0xd7d9d4);
    if(i===count)break;
    panel(u+pitch/2,height*.48,.15,.064,height*.88,.11,0x212d32);
    if(i%3===0)panel(u+pitch/2,1.32,.135,pitch*.65,.88,.04,i%2?0xc3ad79:0x607e83);
  }
}
function karoriDoors(add,x,z,y,angle,width){
  const c=Math.cos(angle),s=Math.sin(angle);
  function panel(u,v,t,w,h,d,col){
    add(new T.BoxGeometry(w,h,d).rotateY(angle),col,x+c*u+s*t,y+v,z-s*u+c*t);
  }
  panel(0,1.28,0,width,2.56,.12,0x182a31);
  for(const side of [-1,1]){
    const u=side*width/4;
    panel(u,1.24,.078,width/2-.12,2.32,.05,0x466371);
    panel(u,1.1,.12,width/2-.12,.088,.04,0xe9e4ca);
    panel(side*width/2,1.28,.11,.092,2.56,.16,0x9da5a5);
    panel(side*.12,1.09,.16,.042,.5,.06,0xabb2b3);
  }
  panel(0,2.55,.09,width+.26,.22,.28,0x50585d);
}
function karoriMall(add,box){
  const concrete=0xc3bfb3,roof=0xb7b9b6,red=0xb3222d,green=0x167241;
  // The two supermarkets share the street arcade. Stagger the rear loading
  // wing, clerestories, and the higher plant volumes on the western roof.
  function wing(x,z,w,d,h,tint){
    box(x,(h-6)/2,z,w,h+6,d,concrete);
    box(x,h+.08,z,w+.24,.16,d+.24,tint);
    for(const side of [-1,1]){
      box(x,h+.23,z+side*d/2,w+.3,.43,.19,roof);
      box(x+side*w/2,h+.23,z,.19,.43,d,roof);
    }
  }
  wing(-17.2,-28.4,34.6,27,6.45,0xc8c9c3);
  wing(-2.7,2.7,63.6,34.9,4.8,0xcecfca);
  wing(-28.3,3.7,11.8,32.9,6.86,roof);
  wing(9.5,-23.7,18.6,17.6,6.9,0x6e7376);
  wing(10.7,29.62,60.6,18.94,4.24,0xb7b9b6);
  wing(-24.4,29.62,17.7,18.94,4.72,0xd5d4cc);
  for(const x of [-15.1,-11.4,7.3,11]){
    box(x,5.1,4,2.15,.54,26.3,0x858a89);
    box(x,5.4,4,1.75,.1,25.9,0xcbd5d3);
  }
  for(const x of [-14,-7,1,8])for(const z of [-35,-31]){
    box(x,7.19,z,3.2,1.2,2.5,0x878e8d);
    box(x,7.81,z,3.1,.08,2.4,0x505c61);
  }
  for(let i=0;i<18;i++)box(-15.6,5.34,21+i,3.6,.18,.28,0x777f80);
  karoriFront(add,-27.3,39.1,0,11.75,3.91,4,0,green);
  karoriFront(add,11.4,39.1,0,58.91,3.89,18,0,0x445158);
  karoriFront(add,29.12,1.4,-.8,33.7,4.5,11,Math.PI/2,red);
  karoriFront(add,-34.55,1,-.6,32,4.3,10,-Math.PI/2,green);
  // Street canopy, recessed entrance and the two raised sign panels.
  box(3.85,3.05,40.22,74.3,.24,2.57,0x777c79);
  box(3.85,3.09,41.56,74.3,.39,.15,0xededdf);
  for(let i=0;i<=15;i++)box(-32.9+i*4.88,.91,41.16,.15,4.19,.15,0x565956);
  box(-14.35,3.23,40.13,11.55,6.08,2.22,0x34484c);
  for(let i=-3;i<=3;i++)box(-14.35+i*1.68,2,41.33,.13,4.3,.12,0xcacbc8);
  karoriDoors(add,-14.35,41.47,.04,0,3.33);
  karoriDoors(add,29.56,1,-.43,Math.PI/2,3.12);
  box(-14.35,5.33,41.41,11.95,2.34,.54,0x384346);
  box(-14.35,6.56,41.37,12.51,.18,.93,0xe4e1d4);
  box(-26.46,4.43,39.35,12.74,1.98,.48,green);
  box(13.65,4.4,39.35,15.22,1.88,.48,red);
  box(29.4,3.87,1,.61,1.91,13.2,red);
  box(30.14,2.7,1,2.42,.23,14.24,0xdedfd6);
  for(const z of [-5,7])box(31.05,.49,z,.19,4.45,.19,0x535854);
}
function karoriFourSquare(add,box){
  const cream=0xddd9c7,green=0x146234;
  box(.5,-.14,1.55,10.9,8.42,13.6,cream);
  box(-2.16,-.24,12.65,5.58,8.22,8.6,0xb8b4aa);
  box(-2.16,3.96,12.65,5.9,.22,8.8,0x939c9a);
  const roof=new T.BufferGeometry();
  const a=[-5.14,4.06,-5.42],b=[6.13,4.06,-5.42],c=[6.13,4.06,8.57],d=[-5.14,4.06,8.57];
  const u=[.5,5.44,.19],v=[.5,5.44,2.96];
  roof.setAttribute('position',new T.Float32BufferAttribute([a,u,b,b,u,v,b,v,c,c,v,d,d,v,u,d,u,a].flat(),3));
  roof.computeVertexNormals();add(roof,0xafb29b);
  karoriFront(add,.5,-5.27,0,10.89,3.86,5,Math.PI,green);
  karoriDoors(add,.5,-5.67,.02,Math.PI,2.65);
  box(.5,3.04,-6.51,11.22,.22,2.62,cream);
  box(.5,3.26,-7.82,11.27,.85,.2,green);
  box(.5,2.89,-7.94,11.3,.106,.06,0xf2c335);
  box(.5,4.45,-5.44,8.53,1.5,.31,green);
  for(const x of [-4.65,5.65]){
    box(x,1,-7.46,.13,4,.13,green);
    box(x,1,-5.53,.49,4,.44,cream);
  }
  for(const x of [-3.72,-2.75,3.43,4.41]){
    box(x,.44,-5.98,.85,.86,.71,0x8c6845);
    for(let j=0;j<3;j++)box(x,.43+j*.19,-6.35,.87,.115,.08,0xbf9561);
    for(let j=-1;j<=1;j++)add(new T.IcosahedronGeometry(.2),j?0x558339:0xe5a940,x+j*.24,.94,-6);
  }
}
function karoriBP(add,box){
  const green=0x047442,white=0xe7e7db;
  box(11.87,-.45,7.8,8.45,8.43,15.8,white);
  box(11.87,3.89,7.8,8.87,.26,16.2,0xbdbfba);
  karoriFront(add,7.61,7.8,0,15.6,3.56,6,-Math.PI/2,green);
  karoriDoors(add,7.23,8.1,.04,-Math.PI/2,2.45);
  box(11.88,3.36,15.83,8.56,1.18,.33,green);
  box(11.88,2.72,15.87,8.56,.15,.36,0xf3d52a);
  box(11.87,-.19,-7.96,8.6,9.86,15.51,0xaca8a0);
  for(let i=0;i<3;i++){
    box(11.87,4.93,-13.18+5.15*i,9.12,.39,5.15,i===1?white:0xa45f40);
    for(let j=0;j<9;j++)box(7.53,.45+j*.345,-13.18+5.15*i,.15,.31,4.57,0x575e60);
  }
  box(7.37,4.06,-7.97,.49,.89,15.68,green);
  for(let j=0;j<4;j++)box(7.33,1.55,-15.69+j*5.15,.37,5.46,.29,white);
}
function karoriMobil(add,box){
  const blue=0x124c90,steel=0x697478;
  box(-3.53,-.24,4.86,7.6,7.82,12.72,0xe0dfd5);
  box(-3.53,3.78,4.86,7.98,.27,13.04,0xd2d3cc);
  karoriFront(add,-3.53,-1.53,0,7.53,3.4,3,Math.PI,blue);
  karoriFront(add,.31,4.86,0,12.59,3.4,5,Math.PI/2,blue);
  karoriDoors(add,-3.53,-1.94,.08,Math.PI,2.48);
  box(-3.53,3.5,-1.77,7.91,.97,.24,0xf7f6eb);
  // Open wash tunnel against the rear boundary. Keep both portals clear.
  for(const z of [21.6,26.03]){
    box(-7.68,.86,z,11.73,4.8,.26,steel);
    for(let j=0;j<6;j++)box(-12.85+j*2.08,1.72,z,.14,3.47,.37,blue);
  }
  box(-7.68,3.46,23.82,12.15,.42,5.08,0xc7c7bf);
  for(const x of [-12.4,-3])for(const z of [22.28,25.32])
    add(new T.CylinderGeometry(.42,.42,2.31,10),blue,x,1.24,z);
  box(-7.68,3.06,21.37,11.96,.89,.18,blue);
}
function karoriLots(kind){
  const mall=kind==='mall',bp=kind==='bp';
  return {
    name:mall?'Karori Mall parking':bp?'BP Karori forecourt':'Mobil Karori forecourt',
    clear:(x,z)=>mall?x>=-35&&x<=42&&z>=-43&&z<=42:bp?Math.abs(x)<17&&z>=-22&&z<=21:Math.abs(x)<22&&Math.abs(z)<27,
    cars:()=>mall?[['fit14',.43,34,-22,90],['nhw20',.8,34,-14,90],['gti7',.2,34,9,90]]:
      bp?[['nhw20',.4,-9,-19,0],['fit14',.82,-3,-19,0]]:[['fit14',.1,-18,9,0]],
    paint(strip){
      const tar=0x747674,white=0xedead8,yellow=0xe8bc50;
      const line=(a,b,u,v,col=white)=>strip(a,b,u,v,col,.015);
      if(mall){
        strip(29.3,42,-30,17,tar);strip(19,29.3,-30,-15,tar);
        strip(42,45,-25,-18,tar);strip(-33.3,41.1,39.15,42.63,0xb5b1a5);
        for(let j=0;j<=16;j++)line(31.4,36.6,-29+j*2.66,-28.9+j*2.66);
        for(let j=0;j<8;j++)line(36.6+j*.64,36.95+j*.64,-.25,1.16);
        return;
      }
      if(bp){
        strip(-16.8,7.42,-22,17.9,tar);
        strip(-16.8,7.42,17.9,21.9,tar);
        strip(7.42,16.43,16.1,21.9,0xa1a29e);
        for(const z of [-.32,15.72])for(const x of [-8.7,2.4])line(x,x+3.36,z,z+.105);
        for(let i=0;i<7;i++)line(5.25,7.38,4+i*.76,4.32+i*.76);
        for(let j=0;j<=6;j++)line(-13.05+2.74*j,-12.94+2.74*j,-21.9,-16.6);
        line(-11,5,-7.14,-6.99,yellow);
        return;
      }
      strip(-21.5,20.55,-19,26.1,tar);
      strip(-13.5,12.2,-24.4,-19,0xb4b1a7);
      for(let j=0;j<5;j++)line(-10+j*4.2,-7.7+j*4.2,18.3,18.44,yellow);
      strip(-21.5,-13.5,-24.4,-19,tar);
      strip(12.2,20.55,-24.4,-19,tar);
      for(let j=0;j<10;j++)line(-1,.92,-19+j*.87,-18.55+j*.87);
      for(const x of [-11.2,-8.5,-5.8,4.7,7.4,10.1])line(x,x+.105,-18.9,-14.4);
      line(1.44,1.6,-1.48,5.3,yellow);line(1.44,5.41,5.2,5.31,yellow);
    }
  };
}
const KARORI_RETAIL=[
  {n:'Karori Mall · New World & Woolworths',x:-3217.4,z:-177.72,yaw:22.46,datumY:159.4,
    blocks:[[-3243,-196],[-3211,-166],[-3209,-186]],model:karoriMall,lot:karoriLots('mall'),
    signs:[{text:'KARORI MALL',x:-14.35,y:5.33,z:41.7,w:11.38,h:1.58},
      {text:'Woolworths',x:-26.46,y:4.51,z:39.62,w:11.64,h:1.44},
      {text:'NEW WORLD',x:13.65,y:4.47,z:39.62,w:13.1,h:1.52},
      {text:'NEW WORLD',x:29.74,y:3.87,z:1,w:11.84,h:1.53,yaw:Math.PI/2}]},
  {n:'Four Square Karori',x:-2545.16,z:-379.78,yaw:22.46,datumY:175.55,blocks:[[-2542,-372]],model:karoriFourSquare,
    pavement:strip=>strip(-5.05,6.08,-10.48,-5.21,0xbab8ae),
    signs:[{text:'FOUR SQUARE',x:.5,y:4.45,z:-5.62,w:7.94,h:1.19,yaw:Math.PI},
      {text:'FOUR SQUARE   •   KARORI',x:.5,y:3.33,z:-7.95,w:8.56,h:.51,yaw:Math.PI}]},
  {n:'BP 2go Karori',x:-3345.78,z:-100.83,yaw:22.46,datumY:160.25,blocks:[[-3346,-99]],model:karoriBP,lot:karoriLots('bp'),
    signs:[{text:'bp 2go',x:11.88,y:3.37,z:16.02,w:5.77,h:.94},
      {text:'Service',x:7.09,y:4.06,z:-7.97,w:7.1,h:.75,yaw:-Math.PI/2}]},
  {n:'Mobil Karori',x:-3190.74,z:-105.41,yaw:22.46,datumY:159.95,blocks:[[-3189,-105]],model:karoriMobil,lot:karoriLots('mobil'),
    signs:[{text:'Mobil',x:-3.53,y:3.52,z:-1.92,w:4.22,h:.86,yaw:Math.PI,ink:0x145796},
      {text:'Car Wash',x:-7.68,y:3.07,z:21.24,w:7.1,h:.72,yaw:Math.PI}]}
];

// Karori Road, west of the mall. See reference/karori-frontages.md.
// Extend walls below the surveyed floor so the uphill and downhill sides meet the DEM.
function karoriWing(box,x,z,w,d,h,wall,roof){
  box(x,h/2-2,z,w,h+4,d,wall);
  box(x,h,z,w+.24,.2,d+.24,roof);
}
function karoriWindows(box,x,y,z,count,pitch,h=1.55){
  for(let i=0;i<count;i++){
    const u=x+(i-(count-1)/2)*pitch;
    box(u,y,z,pitch*.79,h,.18,0xf1efe6);
    box(u,y,z,pitch*.79-.18,h-.18,.21,0x41545e);
    box(u,y,z,.075,h,.24,0xd5d5ce);
    box(u,y-h/2,z,pitch*.84,.11,.38,0x999b95);
  }
}
function karoriCorfu(add,box){
  const white=0xe8e5d9,blue=0x174a62,gold=0xe8b634;
  karoriWing(box,-.4,-11.1,11.8,20,3.85,0xbabbb3,0xd2d3cf);
  for(const [z,d,h] of [[-21.5,13,3.5],[-1.5,17,3.65]]){
    karoriWing(box,-15,z,12,d,h,0xc3baaa,white);
    wellingtonHip(add,-15,h+.1,z,12.4,d+.4,1.65,0x52655b);
    karoriWindows(box,-15,1.7,z+d/2,4,2.6);
  }
  // White upper floor projects over the recessed shop entrances.
  karoriWing(box,1.75,3.75,16.5,9.5,3.3,white,white);
  box(1.75,5.66,4.5,16.5,4.68,11,white);
  box(1.75,8.02,4.5,16.8,.22,11.3,0xb4b7b5);
  karoriWindows(box,1.75,6.16,10,6,2.55);
  for(const z of [1,4,7]){
    box(10,6.14,z,.16,1.65,2.1,white);
    box(10.1,6.14,z,.06,1.45,1.89,0x41545e);
    box(10.15,6.14,z,.07,1.45,.08,white);
  }
  for(const [x,w,c] of [[-3.6,5.6,0x962e26],[1.5,4.4,0xbd9c8a],[6.85,6,blue]]){
    karoriFront(add,x,8.5,0,w,3.3,2,0,c);
    karoriDoors(add,x-w*.24,8.82,0,0,1.55);
    box(x,3.33,10.25,w+.1,.25,3.7,white);
    box(x,3.47,12,w,.54,.21,c);
    box(x,3.18,10.6,.16,.08,1.5,0xfffbe2);
  }
  for(const x of [-6.35,-.75,3.75,9.81])box(x,1,9.29,.35,4.55,1.6,white);
  box(6.87,3.91,12,6.26,1.42,.25,blue);
  box(10,4.32,10.45,.23,2.24,3.36,blue);
  box(6.87,3.22,12,6.26,.075,.29,gold);
  box(10,3.22,10.45,.29,.075,3.36,gold);
  box(9.89,2.86,11.11,.14,.42,2.05,0x201d25);
  box(7.95,1.45,8.92,1.4,1,.09,0xf8ebce);
  for(let i=0;i<5;i++)box(7.95,1.7-i*.13,8.99,1.12,.05,.04,i?blue:0xbe3a26);
  for(const x of [4.18,8.81]){
    box(x,1.36,8.94,.43,.68,.09,white);
    box(x,1.55,9,.37,.12,.04,0xc92923);
  }
  box(10.04,2.12,7.88,.14,1.92,1.08,white);
}
function karoriArcade(add,box){
  karoriWing(box,0,2.5,15.6,33,11.25,0xc7c4bb,0x90979b);
  for(const y of [5.28,8.87]){
    karoriWindows(box,0,y,19,6,2.4,1.98);
    box(0,y-1.22,19,15.8,.28,.8,0x6a7479);
    for(const side of [-1,1])for(let i=0;i<9;i++)
      box(side*7.81,y,-11+i*3.35,.14,1.85,2.38,0x40535c);
  }
  karoriWing(box,17.2,8.25,13,20.5,4.56,0xe1d9c5,0xc3b7a6);
  karoriWing(box,18.5,-9.6,13.6,6,3.6,0xababa5,0x848983);
  karoriWing(box,22.7,-16.6,8.7,6,3.15,0xcdc7b5,0x9eabae);
  for(const [x,w,z,c] of [[0,15.6,19,0x565c61],[17.2,13,18.5,0x973d30]]){
    karoriFront(add,x,z,0,w,3.6,6,0,c);
    karoriDoors(add,x-w*.32,z+.36,0,0,1.8);
    box(x,3.58,z+1.57,w,.22,3.4,0xe1dfd7);
    box(x,3.73,z+3.2,w,.74,.22,c);
  }
  box(-1.9,2.98,20.8,.13,.56,2.64,0x941d17);
}
const karoriShopsRow=[
  [-15,6,6,0x386488,0x21466c],[-8.7,6.6,8,0xe9dfcb,0x005583],
  [-1.7,7.4,8.1,0xc6bbab,0x454e51],[5.6,7.2,8.65,0xe4e1d3,0xf2ecdb]
];
function karoriBakeryRow(add,box){
  for(const [x,w,h,wall,band] of karoriShopsRow){
    karoriWing(box,x,-.7,w,17,h,wall,0x919696);
    karoriWing(box,x,-11.8,w-.45,5.2,3.48,wall,0xb7b7ac);
    karoriFront(add,x,7.8,0,w-.12,3.33,3,0,band);
    karoriDoors(add,x+w*.25,8.14,0,0,1.52);
    karoriWindows(box,x,h-1.57,7.8,3,w*.29,1.52);
    box(x,h-.13,7.87,w,.24,.57,0xe0ded1);
    box(x,3.41,9.49,w,.22,3.6,0xdcdad0);
    box(x,3.54,11.2,w,.68,.22,band);
    box(x,3.26,9.6,1.75,.1,.22,0xfff5d8);
  }
  wellingtonFootprint(add,[[9.2,-9],[22,-9],[22,4],[18.2,7.8],[9.2,7.8]],-4,6.68,0xbbb3a2);
  karoriFront(add,13.65,7.8,0,8.8,3.4,4,0,0x466758);
  karoriFront(add,22,-2.5,0,12.8,3.4,5,Math.PI/2,0x466758);
  karoriDoors(add,20.18,6,0,Math.PI/4,2.56);
  karoriWindows(box,13.6,5.11,7.8,3,2.6);
  wellingtonFootprint(add,[[9.2,7],[17.6,7],[21,3.6],[21,-9],[24,-9],[24,5],[17.7,11.3],[9.2,11.3]],3.28,3.72,0x466758);
}
function karoriCivic(add,box){
  const white=0xdddeda,steel=0x676b73;
  karoriWing(box,-25.5,1.5,20,19,4,0xb9ac99,0x974237);
  wellingtonHip(add,-25.5,4.1,1.5,20.4,19.4,1.74,0x705b52);
  karoriFront(add,-25.5,-8,.2,19.6,3.7,7,Math.PI,0xc3cd29);
  karoriDoors(add,-24,-8.4,.2,Math.PI,2.1);
  box(-25.5,3.48,-8.44,20,1.03,.31,0xc6ce29);
  // Library reading room and covered entry facing Karori Road.
  karoriWing(box,.6,-1,30,18,7.62,white,0xf2f1ea);
  karoriWing(box,6,2,12,9,8.51,0x939a97,white);
  karoriFront(add,.6,-10,0,29.8,7.5,12,Math.PI,steel);
  box(.6,3.64,-10.48,30,.27,.85,steel);
  for(let i=0;i<=30;i++)box(-14.3+i,5.73,-10.66,.18,4.25,1.52,white);
  karoriFront(add,15.6,-1,.15,17.9,7.47,8,Math.PI/2,steel);
  karoriDoors(add,16,-2,.2,Math.PI/2,3.65);
  box(16,3.47,-1,.63,.23,18,steel);
  box(16.5,3.1,1.6,.42,6.16,2.28,0x00aa99);
  box(17.2,7.79,-1,3.66,.34,19.4,white);
  for(const z of [-10.48,8.48])box(17.2,5.74,z,3.67,4.22,.44,white);
  // Gym hall, clerestory, solar panels and glazed entry tower.
  karoriWing(box,-5,22.5,59,21,8.55,white,0xb9c1c6);
  for(const side of [-1,1])
    add(new T.BoxGeometry(59.6,.24,11.08).rotateX(-side*.19),0xd3d8d8,-5,9.66,22.5+side*5.36);
  for(let i=0;i<12;i++)
    add(new T.BoxGeometry(2.2,.14,5.75).rotateX(.19),0x334555,-29+i*2.4,9.94,17.5);
  for(let i=0;i<10;i++)box(-31+i*4.6,6,11.94,3.54,1.6,.18,0x435764);
  karoriWing(box,19,11,6,6,10,steel,white);
  karoriFront(add,19,8,2,5.84,7.8,3,Math.PI,steel);
  karoriDoors(add,19,7.62,2,Math.PI,2.6);
  box(19,6.26,7.56,6,1.86,.42,steel);
  for(const x of [16.1,21.9])box(x,3.4,7.28,.36,6,.6,white);
}
const karoriVillas=[
  [-87,-4,10,17,4.9,0x8d9190],[-72,-5,11,16,5.7,0xbf7957],
  [-54,-4,14,17,4.7,0x858682],[-37,2,12,19,5.3,0x605e57],
  [-20,0,9.6,32,4.4,0xb07859],[-6,0,11,33,4.6,0x846659],
  [9,5,11.6,36,4.8,0x91534b],[24,-3,12,16,5.4,0xb9805e],[24,15,10,13,6,0x585d60]
];
function karoriHouses(add,box){
  for(const [x,z,w,d,h,roof] of karoriVillas){
    const front=z-d/2;
    const wall=x<-60?0xefe9db:x<-30?0xb5c2bf:x<0?0xdacdb6:0xd8d3ce;
    karoriWing(box,x,z,w,d,h-1.6,wall,0xf0eadc);
    wellingtonHip(add,x,h-1.5,z,w+.64,d+.64,1.5,roof);
    karoriWindows(box,x-1,1.78,front,3,w*.23);
    box(x+w*.34,1,front-.17,1.28,2.64,.26,0x514039);
    box(x+w*.3,2.61,front-.88,w*.32,.18,1.95,roof);
    for(const u of [.15,.45])box(x+w*u,.89,front-1.7,.13,3.4,.13,0xeee7d5);
    box(x-w*.27,h-.63,z-2,.79,2,.84,0x875543);
    for(const side of [-1,1])for(let v=front+3;v<z+d/2-1;v+=4.5){
      box(x+side*w/2,1.7,v,.17,1.52,1.96,0xe9e5d9);
      box(x+side*w/2,1.7,v,.21,1.34,1.79,0x44535b);
    }
    if(z>=10)continue;
    if(x<-30||x>0){
      box(x-w*.22,1,front-.83,w*.45,3.3,1.7,wall);
      karoriWindows(box,x-w*.22,1.6,front-1.68,2,w*.18,1.32);
      wellingtonHip(add,x-w*.22,2.65,front-.8,w*.49,2.22,.98,roof);
    }
    const hedge=x<-40?0x375436:0x526743;
    box(x-w*.13,-.65,-22,w*.82,2.2,1.3,hedge);
    if(x!==-6&&x!==-20){
      box(x-w*.33,.38,-19,.29,3.5,.29,0x503924);
      add(new T.IcosahedronGeometry(1.77,0).scale(1,1.35,1),hedge,x-w*.33,2.71,-19);
    }
  }
}
const KARORI_FRONTAGES=[
  {n:'Corfu Seafoods',x:-3368.06,z:-84.04,yaw:22.46,datumY:160.45,
    blocks:[[-3366,-84],[-3374,-97],[-3386,-88]],model:karoriCorfu,
    pavement:strip=>strip(-6.6,10,8.4,13.5,0xb6b2a9),
    signs:[
      {text:'Corfu Seafoods',x:10.13,y:5.01,z:10.45,w:3.32,h:.72,yaw:Math.PI/2},
      {text:'Eat in or Takeaway',x:10.13,y:4.4,z:10.45,w:3.29,h:.47,yaw:Math.PI/2},
      {text:'COUNTRY FRIED CHICKEN',x:10.14,y:3.74,z:10.45,w:2.76,h:.59,paint:0xf4ead8,ink:0x73241a,yaw:Math.PI/2},
      {text:'Corfu Seafoods',x:5.53,y:3.94,z:12.15,w:3.45,h:.74},
      {text:'FISH & CHIPS',x:8.61,y:4.16,z:12.15,w:2.47,h:.44},
      {text:'CHICKEN & BURGERS',x:8.61,y:3.71,z:12.15,w:2.47,h:.42},
      {text:'FISH & CHIPS',x:9.98,y:2.86,z:11.39,w:1.45,h:.39,yaw:Math.PI/2,ink:0xff4433},
      {text:'OPEN',x:9.98,y:2.86,z:10.38,w:.54,h:.31,yaw:Math.PI/2,ink:0x328cff},
      {text:'FISH',x:10.13,y:2.43,z:7.88,w:1,h:.55,yaw:Math.PI/2,ink:0x125688},
      {text:'& CHIPS',x:10.13,y:1.9,z:7.88,w:1,h:.49,yaw:Math.PI/2,ink:0x125688},
      {text:"PENNY'S",x:-3.6,y:3.46,z:12.13,w:3,h:.5}]},
  {n:'Karori Road 270–274',x:-3321.59,z:-112.99,yaw:22.46,datumY:160.05,
    blocks:[[-3322,-113],[-3302,-111],[-3308,-129],[-3307,-137]],model:karoriArcade,
    pavement:strip=>strip(-8,24,18.5,22.5,0xaaa69f),
    signs:[{text:'272 – 274   Karori Road',x:0,y:3.72,z:22.34,w:8,h:.66},
      {text:'Anoush Hair Salon',x:-1.82,y:2.98,z:20.8,w:2.6,h:.49,yaw:Math.PI/2},
      {text:'Choice DIGITAL',x:1.25,y:1.75,z:19.27,w:2.35,h:.66,paint:0xffffff,ink:0x078794}]},
  {n:'Karori Road 260–268',x:-3273.4,z:-122.1,yaw:22.46,datumY:159.35,
    blocks:[[-3286,-119],[-3272,-121],[-3259,-128]],model:karoriBakeryRow,
    pavement:strip=>strip(-18,18,7.8,12.5,0xb6afa4),
    signs:[{text:'WING LONG',x:-15,y:3.53,z:11.34,w:5,h:.62},
      {text:'REAL KEBABS',x:-8.7,y:3.53,z:11.34,w:4.9,h:.65,paint:0xb57119},
      {text:"Brumby's   B A K E R Y",x:5.6,y:3.53,z:11.34,w:6.8,h:.62,ink:0x324428}]},
  {n:'Karori Library and Recreation Centre',x:-3243.01,z:-95.7,yaw:22.46,datumY:159.7,
    blocks:[[-3265,-85],[-3239,-96],[-3238,-73],[-3220,-90]],model:karoriCivic,
    pavement:strip=>{
      strip(-35.5,-15.5,-12,-7.9,0xbab6ac);
      strip(-14.5,15.6,-12,-10,0xbab6ac);
      strip(15.6,23,-12,8,0xbab6ac);
    },
    signs:[{text:'Mary Potter Hospice',x:-21.2,y:3.48,z:-8.62,w:9.4,h:.98,yaw:Math.PI,ink:0x474540,paint:0xfffef3},
      {text:'Hospice Shop',x:-31,y:3.48,z:-8.62,w:7,h:.91,yaw:Math.PI},
      {text:'Karori Library',x:16.74,y:4.29,z:1.6,w:3.29,h:.74,yaw:Math.PI/2,roll:-Math.PI/2},
      {text:'Karori Recreation Centre',x:19,y:6.26,z:7.32,w:5.94,h:.82,yaw:Math.PI}]},
  {n:'Karori Road villas',x:-3317.15,z:-49.89,yaw:22.46,datumY:161.2,
    blocks:[[-3399,-20],[-3386,-27],[-3368,-33],[-3351,-34],[-3335,-42],[-3323,-47],[-3307,-49],[-3296,-62],[-3289,-45]],
    model:karoriHouses,pavement:strip=>{
      for(const [x,z,w,d] of karoriVillas)if(z<10)strip(x+w*.31,x+w*.31+2.8,-26,z-d/2,0xbcb7aa);
    }}
];

// Donald Street north of the former college. Same survey axes as buildKaroriCollege.
// Each cluster has its own vertical datum: the site drops 18 m to the west.
function karoriNormalSchool(add,box){
  const white=0xe1e3df,glass=0x354954,steel=0x343638,sage=0x748571,timber=0xc49961;
  // Local origin on the school's inner court, 120 m north of the college.
  function classroom(x,z,w,d,h,roof,wall=0xd6d4c6,rise=1.05){
    karoriWing(box,x,z,w,d,h-rise,wall,white);
    wellingtonHip(add,x,h-rise+.1,z,w+.7,d+.7,rise,roof);
    for(const side of [-1,1]){
      const count=Math.max(2,Math.round(w/2.65));
      karoriWindows(box,x,h-rise-1.42,z+side*d/2,count,(w-1)/count,1.66);
      for(let v=-d/2+1.7;v<d/2-1;v+=2.8)
        box(x+side*w/2,h-rise-1.42,z+v,.21,1.57,2.12,glass);
    }
  }
  // White-roof classroom wings step up towards the playing fields.
  classroom(-15.5,29,19,22,8.1,white,0xc4c8bb,.75);
  classroom(-12,31,5,20,8.5,white,white,.49);
  classroom(3,40,18.5,11.4,5.3,0x76828b,0xb3bcb3);
  classroom(28,40.8,20,9.6,5.9,0x939ba2,white);
  classroom(-12,-4,23,27,11,white,0xc6c9be);
  classroom(-3,-33,13,25,11.5,white);
  classroom(5,-48,25,14,11.4,white);
  classroom(-19,-54,11,33,6.75,white,0xd4d0be,.6);
  classroom(35,-50,10,14,8.2,0x778188);
  classroom(30,10,19,10,7.8,0xb4bab7);
  for(const [x,z,w,y] of [[-15.5,40,18,2.92],[-12,9.5,21,5.62],[5,-41,24,5.75]]){
    karoriWindows(box,x,y,z,7,w/7);
    box(x,y+1.53,z+.8,w,.16,2,0x747e7f);
    for(let i=-3;i<=3;i++)box(x+i*w/7,y-1.18,z+1.6,.12,5.4,.12,0x496558);
  }
  // New two-storey teaching block. Recess the arcade behind the timber portals.
  karoriWing(box,29.5,-19,17,35,10.45,sage,steel);
  box(38,6.46,-19,.24,8,35,steel);
  for(let i=0;i<14;i++){
    const z=-34.9+i*2.42;
    for(const y of [4.49,8.43]){
      box(38.15,y,z,.15,3.4,i%3===1?1.34:.88,glass);
      box(38.26,y+.95,z,.08,.1,1.3,steel);
    }
    box(38.14,6.5,z+.98,.12,7.87,.1,0x49494a);
  }
  box(29.5,6.47,-1.43,17,.17,.29,steel);
  box(29.5,10.48,-.23,17.6,.26,3.13,steel);
  for(let i=0;i<5;i++){
    const x=21.1+i*4.2;
    box(x,6.1,1.1,.25,8.72,.4,timber);
    box(x,10.18,-.34,.25,.49,3.4,timber);
    if(i<4){
      box(x+2.1,8.3,.99,3.69,3.7,.14,i===3?0x516473:0x889294);
      box(x+2.1,4.57,-1.43,2.9,2.67,.22,glass);
    }
  }
  karoriDoors(add,35.9,-1.15,2.85,0,2.5);
  box(35.8,5.75,1,5.1,.18,4.7,steel);
  for(const x of [33.5,38.1])box(x,3.71,3,.12,4,.12,steel);
  // Open covered paths along the Donald Street boundary and the courtyard.
  for(const [x,z,w,y] of [[11.4,44,15,4.22],[27.7,45.82,24,4.21],[8,11.8,20,6.11]]){
    box(x,y,z,w,.16,1.87,0x747d84);
    for(let i=0;i<=5;i++)box(x-w/2+i*w/5,y-2.5,z+.75,.13,5,.13,0x46505b);
  }
  for(let i=0;i<10;i++)box(15.4+i*.43,1.5,38,.12,3.1,.14,steel);
  box(17.36,2.93,38,4.1,.11,.15,steel);
  for(const [x,z,w,y] of [[3,45.7,18,1.65],[28,45.6,19,1.8],[30,15,18,3.92]]){
    karoriDoors(add,x,z+.17,y-1.54,0,2.08);
    for(const u of [-1,1])box(x+u*w*.27,y,z+.14,w*.33,1.75,.14,glass);
  }
  for(const x of [23,30,37]){
    box(x,4.68,15.34,.17,4.5,.19,steel);
    box(x,6.88,15.34,6.95,.17,1.17,steel);
  }
  for(const z of [6.6,9.8,13])box(39.56,4.22,z,.2,1.93,2.28,glass);
  for(let i=0;i<17;i++)box(39.4,2.7,-34+i*2,.1,3,.1,steel);
  box(39.4,4.12,-18,.11,.12,32,steel);
  // Courtyard planting.
  for(const [x,z] of [[1,25],[13,19],[16,31],[-29,24],[-31,5],[-28,-24],[-32,-34]]){
    box(x,1,z,.37,7,.37,0x684e39);
    add(new T.IcosahedronGeometry(2.53,1),0x44613a,x,5.2,z);
  }
}
function karoriSwimmingPool(add,box){
  // DSM 174.8 to 179.2 m across the single pitch. The frosted strip runs
  // the length of the pool, perpendicular to the direction of fall.
  const blue=0x008fcc,frame=0x435765;
  const top=x=>6.04+.166*x;
  for(const [x,w,c] of [[-8.25,13.5,0xc7bfab],[1.2,5.4,0xe2e4df],[9.45,11.1,0xc7bfab]]){
    add(new T.BoxGeometry(w*Math.hypot(1,.166),.24,51).rotateZ(Math.atan(.166)),c,x,top(x),0);
  }
  const cap=new T.Shape();
  cap.moveTo(-14.3,-5);cap.lineTo(14.3,-5);cap.lineTo(14.3,top(14.3));cap.lineTo(-14.3,top(-14.3));
  add(new T.ExtrudeGeometry(cap,{depth:49,bevelEnabled:false}),0xbfc4bf,0,0,-24.5);
  for(let i=-7;i<=7;i++){
    const x=i*1.87;
    box(x,top(x)-1.37,24.58,1.73,2.14,.19,frame);
    box(x,top(x)-1.4,24.7,.082,2.3,.11,0xa4b2b5);
  }
  for(let i=-5;i<=5;i++){
    box(14.35,4.98,i*4.36,.21,3.96,4.13,0x406575);
    box(14.51,3.05,i*4.36-2.15,.25,10.55,.31,frame);
  }
  karoriWing(box,6.55,24.9,8,3,5.43,0xabb5bd,frame);
  karoriDoors(add,6.5,26.48,1.06,0,3.12);
  box(6.55,4.44,26.51,8,1.42,.27,blue);
  box(6.55,5.46,26.93,9,.17,3.32,0xdadcd7);
  for(const x of [2.66,10.45]){
    box(x,2.48,28.2,.24,5.83,.24,frame);
  }
  for(const [x,z] of [[.45,28.6],[12.4,29],[14.2,26.7],[-4.6,27.2]]){
    box(x,.35,z,.29,5,.29,0x624537);
    add(new T.IcosahedronGeometry(2.03,1),0x45603a,x,2.68,z);
  }
  for(let i=0;i<14;i++){
    const topY=1.04-Math.max(0,i-2)*.164;
    box(6.55,topY/2-2,26.85+i*.42,7.5,topY+4,.45,0xaaa99e);
    for(const x of [2.66,10.45]){
      box(x,topY/2-1.55,26.85+i*.42,.3,topY+4.9,.44,0x979794);
      box(x,topY+1.02,26.85+i*.42,.1,.12,.44,frame);
    }
  }
}
function karoriCourts(add,box){
  const slate=0x626b74;
  function range(x,z,w,d,h,roof=slate){
    karoriWing(box,x,z,w,d,h-1.35,0xc9b7a1,0xe2dfd4);
    wellingtonHip(add,x,h-1.25,z,w+.46,d+.46,1.25,roof);
    for(const side of [-1,1])for(const y of [1.58,4.46]){
      if(y>h-2)continue;
      const count=Math.round(w/3);
      karoriWindows(box,x,y,z+side*d/2,count,(w-.8)/count,1.42);
      for(let v=-d/2+1.6;v<d/2-1;v+=3)
        box(x+side*w/2,y,z+v,.16,1.47,1.92,0x41505b);
    }
  }
  // Two courtyards divided by a parking aisle.
  range(-19,-33,9,36,8.35);
  range(1,-36,9,32,8.52);
  range(-9,-18,11,9,8.21);
  range(16,-48,10,19,7.8);
  range(16,-21,12,11,7.5);
  range(-13,29,16,33,8.12);
  range(11,29,17,33,7.55);
  range(-1,17,8,9,7.68);
  range(-1,40,8,10,7.7);
  range(16,49,11,7,7.3);
  for(let i=0;i<3;i++)range(-8+i*8,44,5,4,6.8);
  for(const x of [-20,-9,4,15]){
    box(x,1.32,47,.34,5.3,.34,0x604534);
    add(new T.IcosahedronGeometry(2.13,1),0x476340,x,4.6,47);
  }
}
function karoriWestBlocks(add,box){
  // Stepped roofs on either side of the tennis courts and the rear access lane.
  for(const [x,z,w,d,h,c] of [
    [-47,-20,14,16,7.2,0x8b927a],[-21,-19,33,12,7.1,0x727b70],
    [12,-24,21,22,6.4,0xd5d7d4],[3,-30,8,14,5.2,0xc8c8bd],
    [-18,8,10,23,6.6,0x716763],[-8,15,10,9,6.3,0x7c726d],
    [2,5,12,15,6.2,0x766762],[12,11,8,20,6.45,0x776963],
    [22,7,11,17,6.3,0x6e625e]]){
    karoriWing(box,x,z,w,d,h-1.3,0xd3c9b8,0xe1dfd8);
    wellingtonHip(add,x,h-1.2,z,w+.46,d+.46,1.2,c);
    for(const y of [1.8,4.1])karoriWindows(box,x,y,z+d/2,Math.floor(w/3),3);
    box(x+w*.21,h-.26,z,1.55,.8,1.64,0xaaa8a2);
  }
}
// Smaller buildings framing the view across the college. Dimensions follow
// the roof axes, including the narrow longitudinal ranges west of the pool.
function karoriNeighbour(n,x,z,datumY,w,d,h,roof,kind){
  return {n,x,z,datumY,yaw:22.148,blocks:[[x,z]],model(add,box){
    const long=kind==='range',wall=long?0xbcbdb6:0xded9c9;
    const eave=h-(long?.82:1.54);
    karoriWing(box,0,0,w,d,eave,wall,0xf0eee4);
    wellingtonHip(add,0,eave+.1,0,w+.56,d+.56,h-eave,roof);
    for(const side of [-1,1]){
      karoriWindows(box,0,1.78,side*d/2,Math.floor(w/2.6),2.56);
      for(let i=0;i<Math.floor(d/3);i++){
        const v=-d/2+1.72+i*3;
        box(side*w/2,1.74,v,.22,1.62,2.36,0xf0eee2);
        box(side*(w/2+.12),1.74,v,.06,1.46,2.21,0x364d56);
        box(side*(w/2+.16),1.74,v,.06,1.46,.09,wall);
      }
    }
    if(long){
      box(0,h+.16,0,1.53,.15,d*.72,0xd3dade);
      for(const side of [-1,1])box(side*w/2,eave-.24,0,.36,.36,d,0x556663);
    }else{
      box(-w/2-.53,1.23,1.32,1.5,4.32,3.8,wall);
      box(-w/2-1.31,1.34,1.32,.13,2.68,1.42,0x4d554d);
      box(-w/2-.68,3.22,1.32,2.24,.2,4.18,roof);
      box(1.4,h-1,-d*.28,.92,2.42,.78,0x965e49);
      if(kind==='wing'){
        karoriWing(box,1.3,-d*.49,w*.44,5,eave-.24,wall,wall);
        wellingtonHip(add,1.3,eave-.14,-d*.49,w*.44+.4,5.34,1,roof);
      }
    }
  }};
}
const KARORI_DONALD=[
  karoriNeighbour('Western green clubhouse',-3179,34,164.7,8.6,38,4.6,0x959e88,'range'),
  karoriNeighbour('Western glazed range',-3113,9,163.2,10,31,4.1,0x828e8b,'range'),
  karoriNeighbour('Western residential wing',-3076,46,164.8,30,11,5.6,0x716f68,'wing'),
  karoriNeighbour('Karori pool west residences',-2989,-40,163.2,22,11,4.8,0xa25f4f,'wing'),
  karoriNeighbour('College western boundary',-2979,-10,163.25,9.4,37,5.4,0xc5c8ca,'range'),
  karoriNeighbour('Pool lane cottage',-2954,-51,165.1,12,16,5.5,0x4d5953,'house'),
  karoriNeighbour('Donald Street blue villa',-2806,-84,177.6,12,10,5.9,0x7e96a7,'wing'),
  karoriNeighbour('Donald Street twin roofs',-2794,-72,177.7,18,11,5.1,0x888f94,'house'),
  karoriNeighbour('Donald Street slate villa',-2788,-57,178.3,14,11,5.5,0x59605f,'house'),
  karoriNeighbour('Donald Street hall opposite',-2785,-41,178.25,17,10.5,5.2,0x747c82,'house'),
  karoriNeighbour('Donald Street south villa',-2776,-30,176,15,11,5.9,0x6d747a,'house'),
  {n:'Karori Normal School',x:-2894.85,z:-123.48,yaw:22.148,datumY:177,
    blocks:[[-2932,-169],[-2903,-159],[-2890,-188],[-2885,-123],[-2880,-112]],
    model:karoriNormalSchool,
    pavement:strip=>{
      strip(38.2,42,-36,15,0xb5b3a9);
      strip(21,38.2,1.4,4.2,0xb5b3a9);
      strip(-4,40,46,48,0xb9b7aa);
    },
    signs:['KARORI','NORMAL','SCHOOL'].map((text,i)=>({text,x:34.81+i*1.05,y:8.31,z:1.11,w:3.48,h:.85,roll:Math.PI/2}))},
  {n:'Karori Pool',x:-2934.7,z:-78.11,yaw:22.148,datumY:171,
    blocks:[[-2935,-78]],model:karoriSwimmingPool,
    signs:[{text:'Karori Pool',x:6.55,y:4.51,z:26.68,w:5.27,h:1.01}]},
  {n:'Karori courtyard residences',x:-3002.57,z:-122.84,yaw:22.148,datumY:162.65,
    blocks:[[-3021,-151],[-3017,-165],[-3007,-177],[-2993,-150],[-2991,-97]],model:karoriCourts},
  {n:'Karori western courts',x:-3155.92,z:-48.57,yaw:22.148,datumY:161.45,
    blocks:[[-3207,-49],[-3182,-58],[-3153,-73],[-3164,-34],[-3147,-37],[-3137,-48]],model:karoriWestBlocks}
];

const WELLINGTON_SHOPS=[
  ...KARORI_DONALD,
  ...KARORI_FRONTAGES,
  ...KARORI_RETAIL,
  ...CUBA_RETAIL_ROWS,
  lowerCuba('Logan Brown National Bank',[[-108,929]],-8.8,586.3,
    vivianCorner(-1,1,21,16.4,2.45,13.15,0xc7c0b2,vivianBank),[
      {text:'LOGAN BROWN',x:-.55,y:3.39,z:.55,w:2.13,h:.28,yaw:2.356,ink:0x373334},
      {text:'THE NATIONAL BANK OF NEW ZEALAND LTD',x:1.25,y:12.49,z:9.425,w:8.2,h:.4,yaw:Math.PI/2,ink:0x534c46}]),
  lowerCuba('Flying Burrito Brothers Cuba',[[-98,898]],-8.55,571.1,
    vivianCorner(-1,-1,24,21.6,0,18.62,0x505967,vivianWarehouse),[
      {text:'THE FLYING BURRITO BROTHERS',x:-7,y:3.38,z:.33,w:11.8,h:.47,ink:0xe8b38c},
      {text:'THE FLYING BURRITO BROTHERS',x:2.04,y:3.47,z:-6,w:10.8,h:.45,yaw:Math.PI/2,ink:0xf3b991},
      {text:'WHOLESALE  &  RETAIL',x:.29,y:13.57,z:-10.8,w:13,h:.66,yaw:Math.PI/2,ink:0x364450}]),
  lowerCuba('Kisa 191 Cuba',[[-62,911]],7.1,571,
    vivianCorner(1,-1,23.6,21.4,4.94,11.58,0xe4e3db,vivianDeco),
    [{text:'KISA',x:.98,y:3.46,z:-.98,w:1.52,h:.43,yaw:-.785,ink:0x293a37}]),
  lowerCuba('Morgans Buildings Ombra',[[-75,938]],7,586,
    vivianCorner(1,1,18.8,10.35,2.36,12.32,0xb6b6a6,vivianOmbra),[
      {text:'O M B R A',x:-.17,y:3.47,z:-.17,w:2.66,h:.41,yaw:-2.356,ink:0xe4ba79},
      {text:'MORGANS BUILDINGS',x:.94,y:12.19,z:.94,w:2.98,h:.32,yaw:-2.356,ink:0x535349},
      ...Array.from('OMBRA',(text,i)=>({text,x:-.28,y:8.69-i*.66,z:1.13,w:.41,h:.53,yaw:-2.356}))]),
  lowerCuba('Cuba Mall Bucket Fountain',[],-1,276,cubaBucketFountain),
  {...lowerCuba('Dixon Rainbow Crossing',[],0,213.7,dixonMall),datumY:6.01},
  lowerCuba('Dixon Optical Corner',[[60,606]],5,220,dixonOptical,
    [{text:'Specsavers',x:-2.44,y:3.51,z:6,w:4.26,h:.48,yaw:-Math.PI/2},
     {text:'Specsavers',x:6,y:3.51,z:-2.44,w:4.26,h:.48,yaw:Math.PI}]),
  lowerCuba('Barkers Cuba Mall',[[25,598]],-22,220,dixonBarkers,
    [{text:'B A R K E R S',x:16.32,y:3.47,z:7,w:4.83,h:.47,yaw:Math.PI/2,ink:0x24242a}]),
  lowerCuba('James Smiths Corner',[[113,504]],10,139,jamesSmithsCorner,[
    ...Array.from('JAMES SMITHS CORNER',(text,i)=>({text,x:2.21,y:20.17-i*.69,z:5.47,w:.64,h:.72,yaw:-1.03,ink:0x303445})),
    {text:'REBEL',x:1.64,y:5.22,z:5.82,w:3,h:1.21,yaw:-1.03},
    {text:'jetts 24 hour fitness',x:-2.58,y:3.47,z:-12,w:6.9,h:.52,yaw:-Math.PI/2},
    {text:'PLATYPUS',x:20.18,y:3.46,z:14.99,w:5,h:.48,yaw:-.266}]),
  lowerCuba('BNZ Te Aro Branch',[[61,490],[67,475],[71,466]],-11,135,mannersBank,
    [{text:'BANK OF NEW ZEALAND',x:.61,y:12.84,z:-9.5,w:10,h:.49,yaw:Math.PI/2,ink:0x645b4d}]),
  lowerCuba('Taco Bell Cuba Mall',[[46,527]],-7,158,mannersTaco,
    [{text:'TACO BELL',x:-.13,y:3.58,z:-2.87,w:4.37,h:.71,yaw:Math.PI*.75},
     {text:'TACO BELL',x:1.81,y:3.48,z:4,w:3.24,h:.48,yaw:Math.PI/2}]),
  lowerCuba('The Oaks Cuba Mall',[[93,570]],9,167,mannersOaks,
    [{text:'UGG EXPRESS',x:-1.95,y:3.46,z:5,w:5,h:.52,yaw:-Math.PI/2,paint:0x1e1e26},
     {text:'2degrees',x:-1.95,y:3.46,z:12,w:6,h:.53,yaw:-Math.PI/2,paint:0x1e5997},
     {text:'MILKRUN',x:3.58,y:10,z:7.26,w:5.03,h:1.22,yaw:-Math.PI/2}]),
  {n:'McDonald’s · Lambton Quay',x:-95,z:-265,datumY:2.1,blocks:[[-95,-265]],model:mcLambton,signs:[mcQuay.sign]},
  {n:'McDonald’s · Manners Street',x:-14,z:465,yaw:-22.5,blocks:[[-9,475]],model:mcVictoria,signs:[mcManners.sign]},
  {n:'McDonald’s · Basin Reserve',x:302,z:1684,yaw:-11.9,blocks:[[302,1682],[295,1671]],model:mcAdelaide,
    signs:[mcBasin.sign,{text:'Drive Thru',x:17.71,y:6.28,z:9.8,yaw:Math.PI/2,w:3.3,h:.7}],
    lot:mcYard('Basin Reserve',[[-33,19,-22,22]],
      [[-26,-19.45,15,2.85,-.61],[-27,19.45,16,2.84,-.61]],[[2,-15.8,6],[-1.5,10,9]],[[10,-14.1,1],[8,14.6,-1],[-24,15,-1]])},
  {n:'McDonald’s · Newtown',x:382,z:3107,yaw:14.4,blocks:[[380,3107]],model:mcRiddiford,
    signs:[mcNewtown.sign,{text:'Drive Thru',x:12.21,y:4.38,z:10,yaw:Math.PI/2,w:3.3,h:.7},
      {text:'2.8 m    Drive Thru',x:9.24,y:3.36,z:-20,yaw:Math.PI/2,w:5.72,h:.6}],
    lot:mcYard('Newtown',[[-16,14,-32,22],[-32,12,22,28],[-27,-16,-11,22]],
      [[-28,25.2,12,2.95,-.42],[-4,-29.6,4,2.81,-.32],[-6,17.25,4,2.6,0]],[],[[4,-21.4,-1],[5,20.6,1]])},
  {n:'McDonald’s · Johnsonville',x:2402,z:-7237,yaw:-9.6,blocks:[[2402,-7238]],model:mcMoorefield,
    signs:[mcJohnsonville.sign,{text:'Drive Thru',x:-.79,y:9.38,z:-13,yaw:Math.PI/2,w:3.3,h:.7}],
    lot:{name:'Johnsonville shared drive-through',cars:()=>[],paint(strip){
      strip(-10,21,3,8.4,0x585858);
      strip(4,19,-12,3,0x585858);
      strip(-10,4,-3.6,0,0x585858,0,(x,z)=>[x,z+3-(x+10)*.93]);
      for(let i=0;i<5;i++)strip(18,19.7,4+i*.75,4.35+i*.75,0xf3dc91,.015);
    }}},
  lowerCuba('Gordons Cuba Corner',[[135,415]],8.6,16,lowerGordons,
    [{text:"GORDON'S",x:-.1,y:3.46,z:-3.54,w:3.14,h:.47,yaw:-2.554,paint:0x285039}]),
  lowerCuba('Anvil House',[[146,439]],30.6,20.5,lowerAnvil,
    [{text:'A N V I L   H O U S E',x:9.46,y:4.73,z:2.96,w:7,h:.68,yaw:2.811}]),
  lowerCuba('Pringle Avenue Glass Tower',[[162,465]],54.6,30,lowerPringleGlass),
  lowerCuba('Cin Cin Lower Cuba',[[107,388],[93,381]],-10.4,5,lowerCinCin,
    [{text:'CIN CIN',x:.71,y:3.48,z:8,w:3.26,h:.49,yaw:Math.PI/2}]),
  lowerCuba('Kennedy Building',[[127,435]],8.6,48.5,lowerKennedy),
  lowerCuba('Lower Cuba Shoemaker',[[122,448],[118,457]],8.6,67.5,lowerShoemaker,
    [{text:'SHOEMAKER',x:-2.99,y:3.46,z:-4.75,w:4.7,h:.45,yaw:-Math.PI/2,ink:0x232826}]),
  // The L-shaped shop has different centroids in the city and national packs.
  lowerCuba('Edisons and Lower Cuba Arcade',[[98,406],[99.5,408.52],[91,419],[82,437]],-10.3,26,lowerEdisons,
    [{text:'EDISONS',x:.66,y:4.72,z:41.25,w:6.47,h:1.12,yaw:Math.PI/2},
     {text:'KBB music',x:3.09,y:3.47,z:41.25,w:4.26,h:.51,yaw:Math.PI/2}]),
  cubaCorner('Cuba Mall Entrance',[],0,-7.6,cubaMallEntry,[]),
  cubaCorner('Hallenstein Brothers Cuba',[[-39,756]],-16.6,11.5,cubaHallenstein,
    [{text:'HB',x:8.85,y:3.73,z:0,w:1.4,h:.77,yaw:Math.PI/2,paint:0x233578}]),
  cubaCorner('Scopa Cuba', [[-8,769]],18.15,11.5,cubaScopa,
    [{text:'SCOPA pizzeria',x:-12.37,y:3.45,z:0,w:4.1,h:.5,yaw:-Math.PI/2}]),
  cubaCorner('Cuba Mall West Corner',[[-34,733],[-30,724]],-20.1,-17.45,cubaMallWest,[]),
  cubaCorner('Bristol Court Cuba',[[2,748],[8,740]],19.65,-16.35,cubaBristol,
    [{text:"Night 'n Day",x:-11.56,y:4.58,z:10.07,w:1.86,h:.55},
     {text:'Cuba',x:-7,y:3.47,z:11.36,w:2.5,h:.46,ink:0x202441}]),
  {n:'Wellesley Club',x:47,z:-574,yaw:36.67,datumY:1.94,blocks:[[73,-565]],model:wellingtonWellesley,lot:ballanceParking(),
    signs:[{text:'WELLESLEY CLUB',x:17,y:9.8,z:28.22,w:5,h:.46,ink:0xe0c89b,paint:0x85473e}]},
  {n:'Seabridge House',x:47,z:-574,yaw:36.67,datumY:2,blocks:[[96,-532]],model:wellingtonSeabridge},
  {n:'Featherston · Cortado Cafe',x:47,z:-574,yaw:36.67,datumY:2,blocks:[[78,-499],[91,-491],[93,-509],[95,-502]],model:wellingtonCortado,
    signs:[{text:'CORTADO CAFE',x:-2,y:2.8,z:95.95,yaw:.551,w:6,h:.74,paint:0x48524a},
      {text:'laser clinics',x:-10,y:2.8,z:100.86,yaw:.551,w:6,h:.74,paint:0x20232b}]},
  {n:'109 Featherston Street',x:47,z:-574,yaw:36.67,datumY:2,blocks:[[120,-582],[129,-567],[142,-596]],model:wellingtonBallanceOffice,
    signs:[{text:'P   PRIMEPARKING',x:47.48,y:3.6,z:24.7,yaw:-Math.PI/2,w:8,h:.82,ink:0xffe589,paint:0x212431},
      {text:'COFFIX',x:48.2,y:2.8,z:30,yaw:-Math.PI/2,w:3,h:.64,paint:0x212431},
      {text:'LA CLOCHE',x:48.2,y:2.8,z:40,yaw:-Math.PI/2,w:5,h:.64,paint:0x212431}]},
  {n:'Clyde Quay Wharf',x:816,z:305,yaw:8.65,datumY:2.3,blocks:[[816,305]],model:clydeWharf,parkingContact:clydeContact,
    bed:mesh=>waterfrontBed(mesh,(x,z)=>Math.abs(x)<28&&z>=-128&&z<118?-3.2:Infinity),
    signs:[{text:'CLYDE QUAY WHARF',x:5,y:3.8,z:118.15,w:10,h:1,paint:0x344354}]},
  {n:'Chaffers Dock',x:745,z:456,yaw:-6,datumY:2.75,blocks:[[745,456]],model:chaffersDock,lot:chaffersDockLot(),
    signs:[{text:'CHAFFERS DOCK APARTMENTS',x:-8,y:4.38,z:24.17,w:16,h:.92,paint:0x354552}]},
  {n:'Chaffers Marina',x:700,z:310,yaw:0,datumY:0,blocks:[],model:chaffersMarina},
  {n:'Waitangi Park',x:730,z:510,yaw:0,datumY:2.65,blocks:[],model:waitangiPark,
    bed:mesh=>waterfrontBed(mesh,(x,z)=>x> -79&&x<80&&z> -19&&z<20?-.18:Infinity)},
  {n:'Hospital Road terraces',x:500,z:2530,yaw:0,datumY:20,
    blocks:[[429,2427],[440,2501],[476,2502],[515,2515],[522,2507],[419,2330],[433,2339],[457,2331],[473,2636]],
    model:hospitalTerraces,lot:{name:'Hospital service courts',paint:hospitalCourts,cars:()=>[],
      clear:(x,z)=>x>=-79&&x<=-54&&z>=-92&&z<=-31||z>=5&&z<=42&&Math.abs(x+11-(z-5)*.34)<5}},
  {n:'Ward Support Block',x:462,z:2519,yaw:-12,datumY:20,
    blocks:[[462,2519],[506,2526],[464,2544]],model:hospitalWardSupport},
  {n:'Grace Neill Block',x:429,z:2400,yaw:-13,datumY:25,blocks:[[429,2400]],model:hospitalGraceNeill,lot:hospitalParking('east')},
  {n:'Queens Wharf Centre',x:192,z:-243,yaw:8.8,blocks:[[190,-244]],datumY:2.05,
    model:queensExchange,pavement:queensExchangePaving,
    signs:[{text:'BIN44',x:-11.9,y:4.67,z:-45.89,w:4.2,h:1.18,yaw:Math.PI,ink:0x20292c,paint:0xf0ede3},
      {text:'P  →',x:-2.3,y:3.54,z:-45.88,w:3.65,h:1.72,yaw:Math.PI,paint:0x225593},
      {text:'QUEENS WHARF',x:5,y:6.69,z:-36.91,w:7.63,h:.86,yaw:Math.PI,ink:0x253b49}]},
  {n:'Lady Elizabeth Lane gates',x:143,z:-295,yaw:-22,blocks:[],datumY:2,
    model:queensGate,pavement:queensGatePaving,parkingContact:queensGateContact},
  {n:'Primeparking · 9 Stout Street',x:67,z:-630,yaw:36.67,datumY:2.06,blocks:[[97,-623]],
    model:wellingtonStoutParking,parkingContact:stoutParkingContact,deckCars:stoutParkedCars,
    signs:[{text:'PARKING',x:1.23,y:21.88,z:1.23,w:5.1,h:1.08,yaw:-Math.PI*.75,ink:0xf75739,paint:0x263541},
      {text:'PRIMEPARKING',x:17,y:16.21,z:.47,w:7.1,h:1,yaw:Math.PI},
      {text:'P',x:17,y:11.5,z:.47,w:6,h:7.5,yaw:Math.PI},
      {text:'9 STOUT STREET',x:17,y:6.62,z:.47,w:6,h:.81,yaw:Math.PI},
      {text:'Hourly   Daily   Monthly',x:17,y:4.32,z:.47,w:6.83,h:.79,yaw:Math.PI},
      {text:'P   ENTRY   /   EXIT',x:34,y:3.19,z:-.74,w:6.1,h:.58,yaw:Math.PI}]},
  {n:'Missions to Seamen',x:112.85,z:-645.43,yaw:36.67,datumY:2.04,blocks:[[113,-645]],model:wellingtonMissions},
  {n:'17 Whitmore Street',x:126.34,z:-616.84,yaw:36.67,datumY:2.06,blocks:[[128,-617]],model:wellingtonWhitmore,
    signs:[{text:'STEPH LUSTED JEWELLERY',x:12.81,y:3.16,z:7.5,w:12.8,h:.72,yaw:Math.PI/2,paint:0x201f1c,ink:0xe4c485}]},
  {n:'State Insurance Building',x:0,z:-560,yaw:0,datumY:1.94,blocks:[[2,-563]],model:wellingtonStateInsurance},
  {n:'Departmental Building',x:47,z:-574,yaw:36.67,datumY:1.94,blocks:[[47,-575]],model:wellingtonDepartmental},
  {n:'NTT Tower',x:35,z:-456,yaw:-21,datumY:2,blocks:[[31,-458]],model:wellingtonNtt,
    signs:[{text:'NTT',x:-23.28,y:16.9,z:-10,w:4,h:1.8,yaw:-Math.PI/2,ink:0x16588c},
      {text:'NTT',x:-10,y:16.9,z:-25.35,w:4,h:1.8,yaw:Math.PI,ink:0x16588c}]},
  {n:'Midland Park',x:-1.41,z:-469.98,yaw:-21,datumY:2,blocks:[],model:wellingtonMidlandPark,
    pavement:midlandGarden,clearTree:(x,z)=>x>=-13&&x<=16&&z>=-26&&z<=27},
  {n:'Tile Space Kaiwharawhara',x:1030,z:-2980,yaw:-42,datumY:2.62,
    blocks:[[1013,-2958],[1001,-2968],[994,-2975],[979,-2989]],model:wellingtonTileSpace,
    lot:{name:'Tile Space parking',paint:wellingtonTileParking,
      clear:(x,z)=>x>12&&x<17.5&&z>11&&z<43||x>19.7&&x<24.8&&z>10.9&&z<28,
      cars:()=>TILE_SPACE_CARS},
    signs:[
      {text:'TILE',x:4.01,y:4.52,z:10.79,w:2.8,h:1.48,yaw:Math.PI,ink:0x492957},
      {text:'SPACE',x:4.55,y:3.54,z:10.79,w:4.04,h:1.48,yaw:Math.PI,ink:0x492957},
      {text:'SCOUTS',x:9.59,y:1.94,z:10.86,w:1.47,h:.44,yaw:Math.PI,paint:0x641763},
      {text:'TILE',x:12.26,y:8.44,z:13.63,w:2.77,h:1.43,yaw:Math.PI/2,ink:0xffffff},
      {text:'SPACE',x:12.26,y:7.46,z:14.14,w:3.88,h:1.43,yaw:Math.PI/2,ink:0xffffff},
      {text:'www.tiles.co.nz',x:12.17,y:8.37,z:39.32,w:9,h:1.34,yaw:Math.PI/2,ink:0xffffff},
      {text:'TRADE',x:12.2,y:3.99,z:40,w:2.72,h:1.16,yaw:Math.PI/2,paint:0xf99039,ink:0x212233},
      {text:'5 KAIWHARAWHARA ROAD',x:-13.5,y:3.55,z:10.8,w:4.4,h:.44,yaw:Math.PI,paint:0x756d65},
      {text:'THE BODY SHOP',x:-44,y:4.71,z:10.83,w:9,h:1.35,yaw:Math.PI,ink:0xffffff}]},
  {n:'Kaiwharawhara Waterworks',x:1030,z:-2980,yaw:-42,datumY:2.41,blocks:[],model:wellingtonKaiWaterworks,
    signs:[{text:'19   25',x:7.07,y:4,z:-8.78,w:1.4,h:.4,ink:0x52695b},
      {text:'WATERWORKS',x:18.43,y:3.87,z:-8.8,w:2.31,h:.37,ink:0x486358}]},
  {n:'Wellington Fireplace Studio',x:1070,z:-2995,yaw:-36.35,datumY:2.62,blocks:[[1070,-2995]],model:wellingtonFireplaceStudio,
    signs:[{text:'HANDY RENTALS',x:8.28,y:3.7,z:-6.62,w:3.95,h:.92,yaw:Math.PI/2,paint:0xffce30,ink:0xb7251f},
      {text:'WELLINGTON FIREPLACE STUDIO',x:8.09,y:1.56,z:15,w:11.7,h:1,yaw:Math.PI/2,ink:0xffffff}]},
  {n:'Supreme Court of New Zealand',x:58.4,z:-684.6,yaw:36.45,blocks:[[47,-697]],model:wellingtonSupremeCourt,
    signs:[{text:'SUPREME COURT',x:2,y:13.32,z:30,w:4.64,h:.54,ink:0x55483a},
      {text:'1879',x:2,y:12.87,z:30,w:1.18,h:.34,ink:0x55483a}]},
  {n:'Wellington District Court',x:40.37,z:-635.16,yaw:36.67,blocks:[[13,-653],[-21,-655]],model:wellingtonDistrictCourt,
    signs:[{text:'DISTRICT COURT',x:1.07,y:5.24,z:-32,w:6.2,h:.62,yaw:Math.PI/2,ink:0x24313c}]},
  {n:'The Old Bailey',x:-12.65,z:-698,yaw:36.67,blocks:[[-18,-680]],model:wellingtonOldBailey,
    signs:[{text:'THE OLD BAILEY',x:8.33,y:3.15,z:10,w:4.5,h:.38,yaw:Math.PI/2},
      {text:'THE OLD BAILEY',x:-12.96,y:3.15,z:3.25,w:4.5,h:.38,yaw:-3*Math.PI/4},
      {text:'THE OLD BAILEY',x:0,y:3.15,z:-7.65,w:3.6,h:.39,yaw:Math.PI}]},
  {n:'Public Trust Building',x:-15.7,z:-597.5,yaw:0,blocks:[[-2,-612]],model:wellingtonPublicTrust,
    signs:[{text:'PUBLIC TRUST',x:-3.2,y:3.61,z:5.36,w:2.05,h:.32,yaw:-.54,ink:0x493934}]},
  {n:'147 Lambton Quay',x:-10.52,z:-519.48,yaw:-21,blocks:[[9,-536]],model:wellingtonMidlandCorner,
    signs:[{text:'★',x:-.94,y:4.24,z:1.71,w:1.35,h:1.35,yaw:-.54},
      {text:'STARBUCKS',x:14,y:3.66,z:1.79,w:5.5,h:.78},
      {text:'STARBUCKS',x:-7.1,y:3.66,z:-11,w:5.5,h:.78,yaw:-1.136},
      {text:'147 Lambton Quay',x:-10.35,y:3.65,z:-18,w:4,h:.48,yaw:-1.136,ink:0x25242a}]},
  {n:'Petherick Tower',x:31.2,z:-517,yaw:-21.8,blocks:[[31,-517]],model:wellingtonPetherick,
    signs:[...Array.from('PETHERICK TOWER',(text,i)=>({text,x:-6.24,y:35-i*1.94,z:12.65,w:1.22,h:1.86,ink:0x202531})),
      {text:'MIDLAND PARK CAFE',x:3.2,y:4.35,z:13.1,w:7.2,h:1.45,paint:0x254455}]},

  {n:'Spotlight Wellington',x:1110,z:-2906,yaw:-122.28,blocks:[[1110,-2906]],model:wellingtonSpotlight},
  {n:'Kate Sheppard Apartments and Backbencher',x:155,z:-995,yaw:-.38,datumY:10,
    blocks:[[118,-1004],[124,-991],[137,-995],[167,-995],[186,-995]],model:wellingtonKateSheppard,
    signs:[{text:'BACKBENCHER',x:-39.36,y:4.18,z:3,w:7.4,h:.56,yaw:-Math.PI/2,paint:0x333938}]},
  {n:'Sacred Heart Cathedral School',x:-83,z:-1167,datumY:35.4,blocks:[[-83,-1167],[-96,-1148]],
    model:wellingtonSacredHeartSchool},
  {n:"St Mary's College Wellington",x:-44,z:-1196,datumY:31.9,model:wellingtonStMarysCollege,
    blocks:[[-44,-1196],[-81,-1198],[-42,-1232],[-23,-1212],[-85,-1263],[-102,-1229]]},
  {n:'New World Thorndon',x:156,z:-1379,yaw:0,parkingContact:thorndonContact,datumY:18.35,model:wellingtonThorndonStore,
    blocks:[[156,-1379],[169,-1350],[166,-1340],[186,-1349],[128,-1419],[118,-1303]],
    lot:{name:'Thorndon supermarket parking',flat:true,bed:thorndonBed,paint:thorndonParking,cars:thorndonCars,
      clear:(x,z)=>x>=-48&&x<=48&&z>=32&&z<=93},
    signs:[{text:'Starfish',x:-38.17,y:2.74,z:61.5,w:2.18,h:.4,yaw:Math.PI/2,ink:0x243d61},
      {text:'FISH & CHIPS TO GO',x:-38.17,y:2.43,z:61.5,w:2.23,h:.15,yaw:Math.PI/2,ink:0x243d61},
      {text:'Starfish',x:-40.8,y:2.73,z:59.16,w:1.65,h:.38,yaw:Math.PI,ink:0x254783},
      {text:'P   DOWN TO B1',x:25.66,y:3.25,z:53,w:6,h:.76,yaw:-Math.PI/2},
      {text:'UP TO STORE',x:25.66,y:-1.3,z:37,w:6,h:.76,yaw:-Math.PI/2},
      {text:'EXIT   →',x:25.66,y:-1.3,z:72.5,w:5,h:.76,yaw:-Math.PI/2},
      {text:'P   B1',x:25.94,y:-1.3,z:72.5,w:4,h:.76,yaw:Math.PI/2},
      {text:'NEW WORLD',x:-21,y:7.5,z:37.69,w:16,h:2.5,ink:0xd72525,paint:0xf7eee2},
      {text:'NEW WORLD',x:-43.31,y:7.8,z:42,w:4.8,h:1,yaw:-Math.PI/2,paint:0xb51029}]},
  {n:'Thorndon Pool',x:266,z:-1337,yaw:24.7,datumY:12.2,model:wellingtonThorndonPool,
    blocks:[[257,-1353],[269,-1358]]},
  {n:'High Commission of India',x:181,z:-1256,yaw:-.5,datumY:18.3,model:wellingtonIndiaMission,
    blocks:[[181,-1256]],signs:[{text:'HIGH COMMISSION OF INDIA',x:14,y:3,z:22.1,w:7,h:.65,ink:0xffdc94}]},
  {n:'Te Rua Archives New Zealand',x:239,z:-1090,yaw:-.46,datumY:11.85,
    blocks:[[239,-1090]],model:wellingtonTeRua},
  {n:'The Thistle Inn',x:263,z:-988,yaw:-.66,datumY:7.87,blocks:[[263,-988]],model:wellingtonThistleInn,
    signs:[{text:'THE THISTLE INN',x:8.08,y:7.64,z:-1.3,w:7.32,h:.69,yaw:Math.PI/2,ink:0x212326},
      {text:'THE THISTLE INN',x:1.8,y:7.64,z:6.08,w:6.78,h:.66,ink:0x212326},
      {text:'THE',x:7.3,y:6.77,z:5.3,w:.96,h:.41,yaw:Math.PI/4,ink:0x212326},
      {text:'INN',x:7.3,y:5.15,z:5.3,w:.96,h:.41,yaw:Math.PI/4,ink:0x212326}]},
  {n:'Justice Centre',x:224,z:-1034,yaw:-.45,datumY:10.7,
    blocks:[[195,-1034],[224,-1034],[230,-1006],[259,-1042]],model:wellingtonJusticeCentre},
  {n:'New Zealand Rugby House',x:143,z:-1184,yaw:-.34,datumY:18.3,
    blocks:[[143,-1184]],model:wellingtonRugbyHouse,
    signs:[{text:'NEW ZEALAND RUGBY HOUSE',x:-17.81,y:4.45,z:1,w:8.7,h:.68,yaw:-Math.PI/2}]},
  {n:'St Paul’s Square',x:189,z:-1172,yaw:-.55,datumY:14,
    blocks:[[185,-1202],[189,-1172],[188,-1152]],model:wellingtonStPaulsSquare,
    signs:[{text:'St Paul’s Square',x:-8.65,y:5.46,z:-45.42,w:1.94,h:.25,yaw:Math.PI,ink:0x29292a},
      {text:'45 Pipitea St',x:-8.65,y:5.17,z:-45.42,w:1.42,h:.21,yaw:Math.PI,ink:0x29292a},
      {text:'Te Tari Taiwhenua',x:-8.65,y:4.8,z:-45.42,w:1.94,h:.2,yaw:Math.PI,ink:0x29292a},
      {text:'Internal Affairs',x:-8.65,y:4.53,z:-45.42,w:1.76,h:.2,yaw:Math.PI,ink:0x29292a}]},
  {n:'Lambton Cable Car Station',x:-81,z:-248.2,yaw:90,entranceZ:11.2,
    blocks:[[-117,-246],[-99,-253],[-98,-247]],model:wellingtonLambtonStation,
    signs:[{text:'WELLINGTON CABLE CAR',x:0,y:5.46,z:1.19,w:7.2,h:1.24,paint:0xab3028}]},
  {n:'Cable Car Museum',x:-736,z:-120,yaw:35.2,blocks:[[-736,-120]],model:kelburnMuseum,
    signs:[{text:'CABLE CAR MUSEUM',x:0,y:5.38,z:6.57,w:9,h:1.18,paint:0x80251e}]},
  {n:'Cable Top Eatery',x:-723,z:-83,yaw:8.5,blocks:[[-723,-83]],model:kelburnEatery,
    signs:[{text:'CABLE TOP EATERY',x:0,y:4.98,z:-8.36,w:7,h:.78,yaw:Math.PI,paint:0x343f40}]},
  {n:'Continental Cars BMW & Wellington MINI Garage',x:1207,z:-3076,yaw:-134,entranceZ:23,
    lot:{name:'Hutt Road forecourt',paint:wellingtonDealerLot,cars:()=>WELLINGTON_DISPLAY_CARS},
    blocks:[[1207,-3076]],model:wellingtonBMW},
  {n:'Animates & La Cloche',x:1166,z:-3032,yaw:-129.4,blocks:[[1166,-3032]],model:wellingtonAnimatesCafe},
  {n:'BestStart Kaiwharawhara',x:1421,z:-3277,yaw:-139.8,blocks:[[1421,-3277]],model:wellingtonBestStart},
  {n:'Active Explorers Kaiwharawhara',x:1443,z:-3299,yaw:-139.8,blocks:[[1443,-3299]],model:wellingtonActiveExplorers},
  {n:'PlaceMakers Kaiwharawhara',x:1645,z:-3439,yaw:-152,blocks:[[1645,-3442]],model:wellingtonPlaceMakers},
  {n:'New World Wellington City',x:714,z:664,yaw:-122.7,entranceZ:36,blocks:[[714,664]],
    lot:{name:'Chaffers car park',paint:wellingtonNewWorldLot,clear:chaffersClearance,cars:()=>CHAFFERS_CARS},
    model:wellingtonNewWorld,signs:[
      {text:'NEW WORLD',x:-9,y:8.14,z:36.39,w:18,h:2.8,paint:0xb51029},
      {text:'NEW WORLD',x:36.25,y:6.8,z:-5,w:15,h:2.4,yaw:Math.PI/2,paint:0xb51029}
    ]},
  {n:'Maison Cabriole Apartments',x:430,z:714,yaw:-22,blocks:[[430,714]],model:wellingtonCabriole,
    deckCars:wellingtonToryLotCars,signs:[
      {text:'MAISON CABRIOLE',x:16.21,y:3.73,z:0,yaw:Math.PI/2,w:5.5,h:.6,ink:0xb68341},
      {text:'APARTMENTS',x:16.21,y:3.15,z:0,yaw:Math.PI/2,w:4,h:.52,ink:0xb68341}]},
  {n:'聚港轩 · Dragons Chinese Restaurant',x:465,z:733,yaw:-111.3,entranceZ:7.8,
    blocks:[[465,733]],model:wellingtonDragons,signs:[
      {text:'52',x:23.57,y:3.27,z:4.67,w:.68,h:.44,yaw:Math.PI/2,paint:0x373433},
      {text:'25',x:-16.54,y:1.67,z:7.76,w:.32,h:.21},
      {text:'DRAGONS',x:-22.14,y:.58,z:8.56,w:2.65,h:.49,ink:0xffda82},
      ...[-1,1].flatMap(side=>[
        {text:'DRAGONS',x:-16.08+side*.07,y:3.49,z:8.36,yaw:side*Math.PI/2,w:1.32,h:.37,ink:0xe45743},
        {text:'聚港轩',x:-16.08+side*.07,y:3.15,z:8.36,yaw:side*Math.PI/2,w:1,h:.3,ink:0xffda82}
      ])
    ]},
  {n:'Wilson Parking · Tony’s Tyre & Auto Care',x:125,z:4,yaw:-21.53,blocks:[[125,4]],
    entranceZ:25,datumY:1.42,parkingContact:wellingtonVictoriaContact,model:wellingtonVictoriaParking,deckCars:wellingtonVictoriaCars,signs:[
      ...Array.from({length:6},(_,i)=>[
        {text:i===5?'P   ROOF':'←   UP   '+(i+1),x:-10,y:2.04+2.8*i,z:-25.73,w:4.5,h:.76,paint:0x174995},
        {text:i===0?'EXIT   ←':'UP   '+i+'   ←',x:-21,y:.63+2.8*i,z:24.97,w:4.5,h:.76,yaw:Math.PI,paint:0x174995},
        {text:'EXIT   →',x:-21,y:2.04+2.8*i,z:-25.73,w:4.5,h:.76,paint:0x1c624d},
        ...(i?[{text:'→   EXIT',x:-9,y:.63+2.8*i,z:24.97,w:4.5,h:.76,yaw:Math.PI,paint:0x1c624d}]:[])
      ]).flat(),
      {text:'Wilson Parking   Entry',x:-10.5,y:3.15,z:25.42,w:5.64,h:.54,ink:0x262d39},
      {text:'P ↓',x:-7,y:3.15,z:25.51,w:1.06,h:.8,paint:0x2453ac},
      {text:'Exit Only',x:-3.6,y:3.15,z:25.42,w:4.6,h:.68,ink:0x262d39},
      ...[-1,1].flatMap(side=>[
        {text:'P',x:-6.98+side*.24,y:6.43,z:26,w:.79,h:.78,yaw:side*Math.PI/2},
        {text:'Wilson',x:-6.98+side*.17,y:9.31,z:26,w:3.2,h:.86,roll:-Math.PI/2,yaw:side*Math.PI/2,ink:0x212733}]),
      {text:'WELLINGTON',x:8,y:10.16,z:25.24,w:9,h:1.28,ink:0xffffff},
      {text:'HARBOUR CITY',x:8,y:9.21,z:25.24,w:6.3,h:.54,ink:0xffffff},
      {text:'Tony’s',x:4.01,y:5.52,z:25.18,w:3.62,h:.91,ink:0xffffff},
      {text:'Tyre & Auto Care',x:9.67,y:5.51,z:25.18,w:6.88,h:.6},
      {text:'Tony’s',x:17.62,y:5.42,z:23.13,w:4.2,h:.93,yaw:.552},
      {text:'Tyre & Auto Care',x:25.5,y:5.45,z:14,yaw:2.119,w:6.4,h:.74},
      {text:'Wilson',x:11.9,y:3.55,z:26.51,w:1.6,h:.5,ink:0x272f42},
      {text:'P',x:11.9,y:1.53,z:26.54,w:1,h:1.3}]},
  {n:'Westpac · 1 Victoria Street',x:125,z:4,yaw:-21.53,blocks:[[126,-39]],
    entranceX:-29,entranceZ:-39,model:wellingtonVictoriaWestpac},
  {n:'Aon Centre · 1 Willis Street',x:24,z:45,yaw:-111,blocks:[[24,45]],entranceZ:29,
    model:wellingtonAonCentre,signs:[
      {text:'Aon Centre',x:-31.31,y:.8,z:-13,yaw:-Math.PI/2,w:3,h:.46},
      {text:'WILLIS LANE',x:-24,y:3.6,z:29.58,w:5.26,h:.87,paint:0x151922},
      {text:'WILLIS LANE',x:-29.95,y:3.56,z:24,yaw:-Math.PI/2,w:5,h:.8,paint:0x151922},
      {text:'gorman',x:-14.4,y:3.54,z:29.57,w:4.32,h:.94,paint:0x191922,ink:0xd39c9b},
      {text:'Aon Centre',x:6.5,y:3.83,z:29.51,w:4.86,h:.83,ink:0xe7eaef},
      {text:'1 Willis Street',x:6.5,y:2.48,z:29.02,w:1.66,h:.27}]},
  {n:'Old Bank Arcade',x:2.5,z:-35,datumY:2.65,blocks:[[-8,-75]],pavement:wellingtonBankPaving,model:wellingtonOldBank,
    signs:[{text:'1901',x:0,y:20.32,z:.36,w:1.58,h:.58,ink:0x75634b},
      {text:'OLD BANK',x:0,y:2.84,z:.14,w:4.18,h:.71,ink:0x272331},
      {text:'SHOPPING ARCADE',x:0,y:2.23,z:.14,w:4.34,h:.49,ink:0x272331},
      {text:'Shop · Stay · Getaway',x:0,y:4.86,z:.35,w:4.36,h:.68}]},
  wellingtonStewartDawson(),wellingtonCustomhouseRow(),...wellingtonHunterPrecinct(),
  ...wellingtonWillisWest(),
  {n:'Willis Street · Oscar Wylee, ANZ and Spark',x:-23.46,z:60.55,yaw:68.85,entranceZ:-6,
    blocks:[[-48,29],[-29,34],[-52,50],[-48,75]],model:wellingtonWillisRetail,signs:[
      {text:'laserclinics',x:28.1,y:3.06,z:-5.61,w:3.57,h:.47},
      {text:'OSCAR WYLEE',x:20.35,y:3.06,z:-5.61,w:4.66,h:.42},
      {text:'ANZ',x:-.55,y:3.46,z:-5.27,w:1.77,h:.47},
      {text:'ANZ',x:6,y:7.07,z:-7.73,w:2.84,h:.76},
      {text:'Spark',x:-22.4,y:3.24,z:-7.56,w:2.94,h:.48}]},
  {n:'8 Willis Street · Glass offices',x:-11.5,z:4.75,yaw:68.5,blocks:[[-34,-2]],model:wellingtonWillisGlass,
    signs:[{text:'macpac',x:-5.55,y:2.99,z:.36,w:3.4,h:.66,ink:0xff793f},
      {text:'8',x:-10.4,y:2.85,z:.37,w:.72,h:.8}]},
  ...WELLINGTON_TERRACE_DEALERS,
  {n:'Knock Knock · Kent Terrace',x:478,z:1391,yaw:-111.93,blocks:[[478,1391]],entranceZ:14,
    model(add,box){
      const gold=0xeaa431,dark=0x303238,glass=0x35414e,trim=0xe1e2df;
      const teal=0x168b96,wood=0x59413c,black=0x191c23;
      // Set the doors behind the street wall, under the continuous upper floor.
      box(0,2.86,-.48,22,9.2,27.04,gold);
      box(0,5.48,13.52,22,3.96,.96,gold);
      box(-6.25,.88,13.52,9.5,5.24,.96,gold);
      box(7,.88,13.52,8,5.24,.96,gold);
      box(0,3.57,14.06,22,.18,.22,gold);
      box(0,7.29,14.06,22,.45,.16,trim);
      box(0,7.95,-.25,22.35,1,27.5,trim);
      box(-3.35,7.95,13.83,15.65,1,.66,trim);
      box(10,7.95,13.83,2.35,1,.66,trim);
      box(6.65,7.91,13.53,4.36,.92,.05,0xae393e);
      for(let i=0;i<=8;i++)box(4.47+i*.545,7.95,14,.075,1,.12,0x939699);
      for(let i=0;i<3;i++){
        const x=(i-1)*7.15;
        box(x,6.08,14.04,6.53,1.98,.1,glass);
        for(let j=-3;j<=3;j++)box(x+j*1.08,6.08,14.11,.075,2,.06,black);
        for(const y of [5.1,6.04,7.06])box(x,y,14.11,6.53,.075,.07,black);
      }
      for(let i=0;i<5;i++){
        const z=-11.2+i*5.6;
        box(-11.05,6.18,z,.11,2,5.18,glass);
        for(let j=-2;j<=2;j++)box(-11.13,6.18,z+j,.06,2,.075,dark);
        box(-11.13,6.18,z,.06,.08,5.18,dark);
      }
      box(-7.65,1.53,14.04,4.56,3.06,.11,black);
      for(const x of [-8.98,-6.32])box(x,1.5,14.12,.065,3,.08,dark);
      add(new T.BoxGeometry(5.45,.1,1.48).rotateX(.54),0x494d55,-7.65,3.14,14.63);
      box(7.9,1.47,14.04,3.88,2.94,.12,glass);
      for(const x of [6,7.9,9.8])box(x,1.47,14.12,.08,2.94,.07,black);
      box(.75,1.47,13.07,2.5,2.94,.08,glass);
      for(const x of [-.44,.75,1.94])box(x,1.4,13.14,.08,2.8,.08,trim);
      box(.75,1.03,13.14,2.5,.08,.08,trim);
      for(const x of [-.55,2.05])box(x,1.38,13.55,.2,2.76,1,wood);
      box(.75,3.12,13.55,2.8,.76,1,wood);
      for(const x of [-1.54,3.04]){
        box(x,1.75,13.53,1.78,3.5,1,teal);
        box(x,2.22,14.09,1.43,2.45,.1,trim);
        box(x,1.77,14.16,1.28,.96,.04,0x86af94);
      }
      box(-8.42,7.95,14.21,5.5,1.26,.12,0x213250);
      // The oval billboard faces approaching traffic along Kent.
      add(new T.SphereGeometry(1,40,16).scale(4.2,1.55,.17).rotateY(-1.13),trim,-5.4,10.22,10);
    },
    signs:[{text:'Knock Knock',x:-5.58,y:10.22,z:10.085,yaw:-1.13,w:6.9,h:1.45,ink:0xb64139},
      {text:'FOR LEASE',x:-8.42,y:7.96,z:14.29,w:5,h:.88},
      {text:'OPEN 7 DAYS',x:-7.65,y:3.2,z:14.67,w:4.6,h:.75,pitch:-1.03},
      ...['Childcare','Centre'].map((text,i)=>({text,x:.75,y:3.3-i*.35,z:14.07,w:2.52,h:.41})),
      ...[-1.54,3.04].flatMap(x=>[
        {text:"Millie’s House",x,y:3.09,z:14.16,w:1.39,h:.29,ink:0x27737f},
        {text:'BASIN RESERVE',x,y:2.54,z:14.16,w:1.39,h:.27,paint:0x258895}])]},
  {n:'Wellington Airport Multi-Level Car Park',x:3176,z:4545,yaw:-1.375,datumY:4.2,parkingContact:wellingtonGarageContact,deckCars:wellingtonGarageCars,
    blocks:[[3176,4545],[3159,4643]],model:wellingtonAirportParking},
  ...WELLINGTON_COURTENAY,
  {n:'Paramount Theatre',x:513,z:831,yaw:158.2,blocks:[[513,831]],entranceZ:25,
    courtenay:true,model:wellingtonParamount},
  {n:'Hannah Playhouse & The Tasting Room',x:642,z:784,yaw:-21.5,entranceZ:14,
    blocks:[[642,784]],courtenay:true,
    model(add,box){
      const concrete=0xaaa69b,green=0x18362d;
      box(0,1,0,19,6,27,green);
      box(0,6.5,0,20,5,28,concrete);
      box(0,9,0,20,.4,28,0x4e5151);
      add(new T.BoxGeometry(19.8,.45,26).rotateX(.32),0x686860,0,13,0);
      for(let i=0;i<13;i++)box(0,11-i*.33,i*2-12,19.6,8.2-i*.66,2,concrete);
      box(0,3.66,14.75,19,.8,2.54,green);
      for(let i=-5;i<=5;i++){
        box(i*1.64,1.83,13.55,1.45,2.38,.16,0x293945);
        box(i*1.64,2.53,13.67,1.5,.07,.09,0xcba363);
      }
      for(const x of [-9,9])box(x,1.9,13.8,.66,4.4,.72,concrete);
      for(let i=-4;i<=4;i++)box(9.55,1.75,i*2.7, .16,3,2.38,0x263742);
    }},
  {n:'Reading Cinemas – Courtenay Central',x:350,z:668,yaw:-22,blocks:[[350,668]],model:wellingtonReading,
    lot:{name:'Reading Wakefield parking',paint:wellingtonReadingLot,cars:wellingtonReadingCars,
      clear:(x,z)=>x>=-32&&x<=28&&z>=-92&&z<=-42,carOrigin:[0,-67]},
    signs:[{text:'READING',x:-9,y:16.2,z:-38.15,w:15,h:3.4,yaw:Math.PI,ink:0xb84243},
      {text:'C I N E M A S',x:-9,y:14.08,z:-38.15,w:15,h:2.1,yaw:Math.PI,ink:0xb84243},
      {text:'R',x:3,y:15.8,z:-38.32,w:7,h:7,yaw:Math.PI,roll:-.34,ink:0x39353a},
      {text:'THE COURTYARD',x:31,y:10.1,z:-42.12,w:13,h:3.7,yaw:Math.PI,paint:0x514944},
      {text:'P   CASUAL PARKING',x:31,y:7.3,z:-42.12,w:13,h:1.9,yaw:Math.PI,paint:0x829aa5},
      {text:'READING CINEMAS',x:-17.6,y:9.8,z:38.12,w:15.2,h:2.55,ink:0xbe282c},
      {text:'STEER & BEER',x:-16,y:6.38,z:38,w:7,h:1,paint:0x484442}]},
  {n:'QT Wellington',x:530,z:535,yaw:-21.55,datumY:2.1,blocks:[[555,572]],model:wellingtonQT,
    signs:[{text:'QT',x:10.55,y:15.2,z:29,w:2.8,h:1.9,yaw:-Math.PI/2,paint:0x354527,ink:0xffffff},
      {text:'QT',x:57,y:4.15,z:8.67,w:1,h:.5,yaw:Math.PI,paint:0x454449,ink:0xffffff}]},
  {n:'247 Wakefield Street',x:530,z:535,yaw:-21.55,datumY:2.1,blocks:[[538,605]],model:wellingtonWakefield247,
    signs:[{text:'VIVO',x:9.65,y:2.45,z:62,w:4,h:1,yaw:-Math.PI/2,paint:0x203038,ink:0xffffff},
      {text:'SHOEZIES',x:12.5,y:3,z:75.76,w:3.9,h:.68,yaw:0,paint:0x19191b,ink:0xffffff}]},
  {n:'Cable Street – Tory Street apartments',x:490,z:569,yaw:-21.55,datumY:2.09,
    blocks:[[496,552],[486,565],[483,585]],model:wellingtonToryCorners,
    signs:[{text:'BARTON MARINE LTD',x:-5,y:3.55,z:-36.62,w:7,h:.65,yaw:Math.PI,paint:0xf0efe8,ink:0x273344},
      {text:'z e b r a n o',x:15.42,y:3.55,z:-21,w:5,h:.68,yaw:Math.PI/2,paint:0x26262a,ink:0xffffff},
      {text:'allfields',x:15.42,y:3.55,z:22,w:6,h:.72,yaw:Math.PI/2,paint:0x3569a4,ink:0xffffff}]},
  {n:'Cable Street – Lightplan',x:383,z:497,yaw:-35,blocks:[[383,497]],model:wellingtonCableApartments,
    signs:[{text:'Lightplan',x:0,y:3.85,z:-20.58,w:5,h:.48,yaw:Math.PI,ink:0x252733,paint:0xffffff}]},
  {n:'181 Wakefield Street',x:377,z:533,yaw:-35,blocks:[[377,533]],model:wellingtonWakefield181,
    signs:[{text:'WELLINGTON',x:-18.25,y:12,z:0,w:22,h:6.44,yaw:-Math.PI/2,paint:0x3d555e},
      {text:'181',x:13,y:3.3,z:11.83,w:1.42,h:.7}]},
  {n:'BP Connect – Wakefield',x:364,z:496,yaw:-21,blocks:[[364,496]],model:wellingtonBPConnect,
    lot:{name:'BP Wakefield drive-through',paint:bpDrivePaint,cars:()=>[]},
    signs:[{text:'ORDER',x:6.02,y:2.63,z:-11,w:2,h:.33,yaw:Math.PI/2},
      {text:'PAY',x:6.5,y:3.12,z:-2,w:1.3,h:.17,yaw:Math.PI/2},
      {text:'PICK UP',x:6.5,y:3.12,z:6,w:1.6,h:.17,yaw:Math.PI/2},
      {text:'bp   connect',x:-6.32,y:3.6,z:-8,w:8,h:.95,yaw:-Math.PI/2},
      {text:'WILD BEAN CAFE',x:-6.33,y:3.6,z:1,w:4,h:.8,yaw:-Math.PI/2,paint:0x613429},
      {text:'McDonald’s',x:-6.42,y:3.8,z:11,w:6,h:1,yaw:-Math.PI/2}]},
  {n:'Tākina Wellington Convention and Exhibition Centre',x:490,z:569,yaw:-21.55,datumY:2.09,
    blocks:[[425,537],[452,523]],model:wellingtonTakina,
    signs:[{text:'TĀKINA',x:-72,y:2.35,z:25.38,w:5.2,h:1.14,ink:0xe99c74,yaw:-.35},
      {text:'TĀKINA',x:-84,y:4.21,z:-35.65,w:4.4,h:.92,ink:0xe99c74,yaw:Math.PI}]},
  ...wellingtonWharfBuildings(),
  {n:'The Boatshed – Star Boating Club',x:297,z:221,datumY:1.54,blocks:[[297,221],[302,243],[299,253]],model:wellingtonBoatshed},
  {n:'Te Wharewaka o Pōneke',x:303,z:291,yaw:-36,datumY:1.82,blocks:[[303,291]],model:wellingtonWharewaka,
    signs:[{text:'TE WHAREWAKA O PŌNEKE',x:0,y:4.72,z:27.23,w:7.9,h:.63,paint:0x542f2c}]},
  {n:'Hikitia Floating Crane',x:365,z:303,yaw:6,datumY:0,blocks:[],model:wellingtonHikitia,
    signs:[{text:'HIKITIA',x:0,y:5.57,z:15.04,w:5,h:1.04,ink:0x292e2b}]},
  {n:'City Gallery Wellington',x:102,z:211,yaw:-21,datumY:3.45,blocks:[[102,211]],model:wellingtonCityGallery,
    signs:[{text:'CITY GALLERY WELLINGTON',x:0,y:12.07,z:18.07,w:9.14,h:.85,ink:0x292e32}]},
  {n:'Wellington Town Hall',x:109,z:316,yaw:-21,datumY:1.85,blocks:[[109,316]],model:wellingtonTownHall,
    signs:[{text:'T O W N   H A L L',x:0,y:15.86,z:32.17,w:9.4,h:.92,ink:0x675542}]},
  {n:'Te Ngākau Civic Square',x:100,z:260,datumY:3.45,blocks:[[129,244]],model:wellingtonCivicSquare},
  {n:'Deloitte Wellington',x:139,z:-413,yaw:-22,blocks:[[139,-413]],model:quayDeloitte,
    signs:[{text:'Deloitte.',x:0,y:41.6,z:-25.45,w:12,h:2.2,yaw:Math.PI,ink:0xffffff},
      {text:'Deloitte.',x:14.42,y:41.6,z:16,w:12,h:2.2,yaw:Math.PI/2,ink:0xffffff}]},
  {n:'Whitmore Street Corner',x:180,z:-550,blocks:[[180,-550]],model:quayWhitmore,signs:quayBNZSigns},
  {n:'Rydges Wellington',x:196,z:-636,yaw:-22,blocks:[[196,-636]],model:quayRydges,
    signs:[{text:'RYDGES',x:0,y:54.2,z:28.84,w:11,h:1.85,ink:0xffffff},
      {text:'RYDGES',x:-9.3,y:54.2,z:18,w:10,h:1.8,yaw:-Math.PI/2,ink:0xffffff}]},
  {n:'Waterloo Quay Frontage',x:247,z:-639,yaw:-33,blocks:[[247,-639]],model:quayWaterloo},
  {n:'Lambton Interchange',x:260,z:-910,yaw:36.61,blocks:[[255,-897],[268,-910],[285,-922]],model:wellingtonLambtonInterchange},
  {n:'Wellington Central Telephone Exchange',x:165,z:-679,yaw:36.61,blocks:[[165,-679]],model:wellingtonCentralExchange},
  {n:'Stout Street Shelter',x:140,z:-704,yaw:36.61,blocks:[[140,-704]],model:wellingtonStoutShelter},
  {n:'Bunny Street Corner',x:242,z:-701,datumY:2,blocks:[[242,-701],[292,-688]],model:quayBunny,signs:[mcBunny.sign]},
  {n:'Bluebridge Ferry Terminal',x:422,z:-724,yaw:38,blocks:[[422,-724]],model:quayBluebridge,
    signs:[{text:'bluebridge',x:0,y:6.35,z:-8.22,w:12,h:1.6,yaw:Math.PI,ink:0xffffff}]},
  {n:'North Kumutoto',x:250,z:-430,yaw:0,datumY:1.8,blocks:[[226,-435]],model:queensKumutoto,bed:kumutotoBed,parkingContact:kumutotoContact},
  {n:'Kumutoto Site 9',x:215,z:-466,yaw:-22,blocks:[[215,-466]],model:queensSiteNine,
    signs:[{text:'BELL GULLY',x:0,y:17.69,z:29.31,w:8,h:1.04,paint:0x364954}]},
  {n:'Kumutoto Site 10',x:281,z:-576,yaw:-33,blocks:[[284,-574]],model:queensSiteTen,
    signs:[{text:'pwc',x:-10.8,y:21,z:53.45,w:4.2,h:1.95,ink:0xffffff},
      {text:'pwc',x:-14.45,y:21,z:34,w:4.2,h:1.95,yaw:-Math.PI/2,ink:0xffffff}]},
  {n:'Eastbourne Ferry Terminal',x:278,z:-521,yaw:-33,blocks:[[276,-522]],model:queensEastbourne},
  {n:'Shed 21',x:337,z:-660,yaw:-33,blocks:[[340,-664]],model:queensShed21,
    signs:[{text:'21',x:0,y:14.01,z:38.48,w:1,h:.67,paint:0xe8dbbf,ink:0x353332}]},
  {n:'Shed 11 – New Zealand Portrait Gallery',x:159,z:-328,yaw:-22,blocks:[[159,-328]],model:queensBrickShed,
    signs:[{text:'New Zealand Portrait Gallery',x:5.68,y:2.78,z:0,w:3.62,h:.59,yaw:Math.PI/2},{text:'11',x:5.54,y:4,z:5.5,w:.84,h:.78,yaw:Math.PI/2,paint:0xffffff,ink:0x30303a}]},
  {n:'Shed 13',x:186,z:-393,yaw:-22,blocks:[[186,-393]],model:queensBrickShed,
    signs:[{text:'13',x:5.54,y:4,z:5.5,w:.84,h:.78,yaw:Math.PI/2,paint:0xffffff,ink:0x30303a}]},
  {n:'Foxglove',x:207,z:-320,yaw:-22,blocks:[[207,-320]],datumY:1.8,model:queensFoxglove,
    signs:[{text:'FOXGLOVE',x:8,y:1.18,z:-18.04,w:7,h:1.36,yaw:Math.PI,ink:0x141922}]},
  {n:'Master Kong',x:223,z:-379,yaw:-22,blocks:[[223,-379]],model:queensKong,
    signs:[{text:'MASTER KONG',x:-.91,y:2.72,z:-12,w:6,h:1.2,yaw:-Math.PI/2,paint:0x222428}]},
  {n:'Harbour Board Offices',x:143,z:-229,yaw:3,blocks:[[139,-229]],model:queensBoard,
    signs:[{text:'HARBOUR BOARD',x:-1,y:11.99,z:34.41,w:8.1,h:.52,ink:0x37332c}]},
  {n:'Wellington Museum',x:159,z:-137,yaw:10,blocks:[[159,-137]],model:queensMuseum,
    signs:[{text:'WELLINGTON MUSEUM',x:0,y:4.81,z:-27.42,w:11,h:.69,yaw:Math.PI,paint:0x243442}]},
  {n:'Queens Wharf – Outer Shed',x:302,z:-263,yaw:9,blocks:[[302,-263]],datumY:1.8,model:queensOuterShed},
  {n:'TSB Arena',x:211,z:-110,yaw:10,datumY:1.8,blocks:[[214,-111],[238,-66],[252,-127]],model:wellingtonArena,bed:queensCourtBed,
    signs:[{text:'BIN44',x:19,y:4.45,z:-91.66,w:4,h:.88,paint:0xf4eee4,ink:0x292424},
      {text:"ROSIE'S",x:18,y:4.55,z:-52.66,w:6,h:.78,yaw:Math.PI},
      {text:'TSB Bank Arena',x:0,y:11.6,z:51.1,w:17,h:2.4},
      {text:'TSB Arena',x:0,y:8,z:-52.4,w:11,h:2,yaw:Math.PI,ink:0xfab253},
      {text:'6',x:45,y:6.08,z:-57.3,w:1,h:.9,yaw:Math.PI,ink:0x267e86}]},
  {n:'The Crab Shack',x:232,z:-242,yaw:10,datumY:1.8,blocks:[[234,-241]],model:wellingtonCrab,
    signs:[{text:'CRAB SHACK',x:4.75,y:4.35,z:30.78,w:2.35,h:.61,paint:0x533d34},
      {text:'5',x:0,y:5,z:30.77,w:1,h:1,paint:0xffffff,ink:0x233442},
      {text:'THE CRAB SHACK',x:6.13,y:4.7,z:22,w:6,h:1,yaw:Math.PI/2,paint:0x503638}]},
  {n:'Dockside Restaurant & Bar',x:273,z:-219,yaw:10,datumY:1.8,blocks:[[273,-219]],model:wellingtonDockside,
    signs:[{text:'DOCKSIDE',x:0,y:4.76,z:-11.75,w:6.6,h:.92,yaw:Math.PI,paint:0x233848},
      {text:'DOCKSIDE',x:0,y:4.43,z:8.28,w:8,h:1.12}]},
  {n:'Frank Kitts Park',x:225,z:68,yaw:10,datumY:1.55,blocks:[],model:wellingtonFrankKitts,bed:wellingtonParkBed,
    signs:[{text:'MARKET',x:27.73,y:3.36,z:32.4,w:6.1,h:.75,yaw:Math.PI/2,paint:0xa34b53},
      {text:'MĀORI ARTS GALLERY',x:27.34,y:2.04,z:55.2,w:6.28,h:.65,yaw:Math.PI/2}]},
  {n:'Capital E – City to Sea Bridge',x:199.85,z:249,yaw:10.3,datumY:1.53,blocks:[[182,259]],model:wellingtonSeaBridge,
    pavement:wellingtonQuayWalk,clearTree:(x,z)=>x>=-49&&x<=25&&z>=-19&&z<=23,
    signs:[{text:'CAPITAL E',x:-22.4,y:4.6,z:20.94,yaw:.322,w:6.4,h:1.26,ink:0xf7cf4a}]},
  {n:'Te Matapihi – Wellington Central Library',x:25,z:180,yaw:-110.5,datumY:1.72,
    blocks:[[47,192]],model:wellingtonCentralLibrary,
    signs:[{text:'L I B R A R Y',x:-4,y:12.48,z:3.24,w:7.8,h:1.08,ink:0x31383b}]},
];
// Hutt Road, OSM ways 269480146, 397042066, 328246306 and 792147444.
// Origins follow the mapped outlines. Blocks refer to the older city pack.
function wellingtonHuttFront(add,plan,height,wall){
  wellingtonFootprint(add,plan,-3,height,wall);
  wellingtonFootprint(add,plan,height,height+.24,0xb3b8b9);
  const white=0xfff9ed,glass=0x294351;
  // Place a shopfront on a sloping edge of the plan. Distances are in metres.
  return (left,right)=>{
    const [x,z]=left,angle=Math.atan2(z-right[1],right[0]-x);
    const c=Math.cos(angle),s=Math.sin(angle);
    const panel=(u,y,d,w,h,depth,color,roll=0)=>{
      add(new T.BoxGeometry(w,h,depth).rotateZ(roll).rotateY(angle),color,
        x+c*u+s*d,y,z-s*u+c*d);
    };
    function windows(mid,width,count,y,h,trim){
      panel(mid,y,.12,width,h,.22,trim);
      const bay=width/count;
      for(let i=0;i<count;i++){
        const u=mid-width/2+(i+.5)*bay;
        panel(u,y,.25,bay-.13,h-.2,.08,glass);
        panel(u,y+h*.31,.31,bay-.14,h*.23,.06,0x668895);
        panel(u,y-h*.12,.32,bay-.14,.06,.06,trim);
      }
    }
    // Stroke lettering is part of the same merged mesh as the walls.
    function sign(text,mid,y,width,bg,ink=white){
      const glyph={
        A:'062046 1333',B:'06003041423303 033344453606',C:'40000646',
        E:'40000646 0333',H:'0006 4046 0343',I:'0040 2026 0646',
        K:'0006 400346',L:'000646',M:'0600234046',N:'06004640',
        O:'003041453616050100',P:'06003041423303',R:'06003041423303 2346',
        S:'400003434606',T:'0040 2026',V:'002640',W:'0016233640',X:'0046 4006'
      };
      const k=width/(text.length*6+2);
      panel(mid,y,.48,width,9*k,.26,bg);
      for(const [i,ch] of [...text].entries()){
        if(ch===' ')continue;
        for(const line of glyph[ch].split(' '))for(let j=2;j<line.length;j+=2){
          const a=+line[j-2],b=+line[j-1],u=+line[j],v=+line[j+1];
          panel(mid+((i-(text.length-1)/2)*6+(a+u)/2-2)*k,y+(3-(b+v)/2)*k,
            .65,(Math.hypot(u-a,v-b)+.62)*k,.94*k,.1,ink,Math.atan2(b-v,u-a));
        }
      }
    }
    return {panel,windows,sign};
  };
}
function wellingtonAnimatesCafe(add){
  const plan=[[-18.3,19.9],[19.3,21],[14.3,-20.7],[-19.6,-20]];
  const front=wellingtonHuttFront(add,plan,9,0xc9c8bd);
  const {panel,windows,sign}=front(plan[0],plan[1]);
  const yellow=0xffd21c,navy=0x15375b,cream=0xfff3d6,coffee=0x392e2b;
  // Continue the yellow cladding around the exposed Animates corner.
  const sideLength=Math.hypot(plan[2][0]-plan[1][0],plan[2][1]-plan[1][1]);
  front(plan[1],plan[2]).panel(sideLength/2,4.5,.04,sideLength,9,.1,yellow);
  panel(24.2,4.5,.04,26.8,9,.1,yellow);
  windows(24.2,25,12,2,3.7,navy);
  panel(24.2,4.04,1.14,26.8,.29,2.3,yellow);
  panel(24.2,3.86,2.24,26.8,.08,.1,navy);
  sign('ANIMATES',24.2,6.65,19,yellow,navy);
  for(const u of [12,36.4])panel(u,2,2.1,.18,4,.18,yellow);
  panel(5.4,4.5,.04,10.8,9,.1,coffee);
  windows(5.4,10,5,1.82,3.54,cream);
  windows(5.4,9.8,5,7.52,1.85,cream);
  sign('LA CLOCHE',5.4,5.28,9.8,coffee,cream);
  for(let i=0;i<18;i++){
    const tint=i%2?cream:0x953d36;
    panel(.3+i*.6,3.8,1.13,.6,.16,2.26,tint);
    panel(.3+i*.6,3.59,2.23,.6,.45,.09,tint);
  }
}
// 162–168 Hutt Road. Keep the surveyed ground outline; the aerial roof
// edges are displaced by parallax. The side and rear yards face the railway.
function wellingtonBestStart(add,box){
  const plan=[[-10.9,-10.9],[-1.6,-10.8],[-1.7,.5],[10.5,.7],[10.4,11],
    [-1.8,10.8],[-1.8,11.4],[-11.1,11.3]];
  const slate=0x495664,trim=0xe1e4dc,wood=0xa99375,blue=0x165b94;
  const front=wellingtonHuttFront(add,plan,5.35,0xb6bdbd);
  // Stepped metal roofs, with raised seams and fascia over each wing.
  function roof(x,z,w,d,y,slope,color){
    const rise=w*.5*Math.abs(Math.tan(slope));
    add(new T.BoxGeometry(w-.5,y-5.4+rise,d-.5).rotateZ(slope),slate,
      x,(5.4+y-rise)/2,z);
    add(new T.BoxGeometry(w,.21,d).rotateZ(slope),color,x,y,z);
    for(let i=0;i<=12;i++){
      const dx=(i/12-.5)*(w-.12);
      box(x+dx,y+.12+dx*Math.tan(slope),z,.044,.045,d,0x8994a1);
    }
  }
  roof(-8.55,.2,5.6,22.95,6.41,.09,0x657281);
  roof(-2.1,6,7.5,11.5,6.12,-.085,0x73808d);
  roof(-3.6,-5.23,4.15,11.45,6.04,-.08,0x73808d);
  roof(6.13,5.83,9.33,10.86,5.89,.05,0x586779);
  const entry=front(plan[7],plan[6]),south=front(plan[5],plan[4]);
  entry.windows(2.4,3.75,3,1.87,1.78,trim);
  entry.windows(6.7,2.45,2,1.43,2.8,slate);
  entry.panel(6.7,3.06,1.05,3.7,.19,2.15,blue);
  entry.sign('BESTSTART',4.6,4.23,7.2,blue);
  for(const x of [4.99,8.4])entry.panel(x,1.5,1.95,.13,3,.13,slate);
  for(const x of [2.25,6.05,9.85]){
    south.windows(x,3.02,3,1.9,1.64,trim);
    south.panel(x,2.92,.35,3.24,.12,.74,slate);
  }
  for(const x of [3.15,9.1])front(plan[3],plan[2]).windows(x,5.35,4,1.51,2.86,trim);
  // Timber privacy fence, turf and two tensioned shade sails.
  box(7.42,-.87,-5.05,18.1,2,11,0x638446);
  box(13.54,-.87,5.74,6.06,2,10.56,0x68894e);
  function fence(x,z,w,angle){
    const side=(u,y,d,h,c)=>add(new T.BoxGeometry(d,h,d<.2?.2:.12).rotateY(angle),c,
      x+u*Math.cos(angle),y,z-u*Math.sin(angle));
    side(0,.68,w,2.46,wood);
    for(let i=0;i<=Math.ceil(w/1.8);i++)side(w*(i/Math.ceil(w/1.8)-.5),.85,.14,2.3,0x78644d);
    side(0,1.94,w,.12,0x876b4b);
  }
  fence(16.5,.2,21.5,Math.PI/2);
  fence(7.45,-10.52,18.1,0);
  fence(13.45,10.94,6.1,0);
  function sail(corners,color){
    const g=new T.BufferGeometry(),vertices=[];
    for(const [x,y,z] of corners){
      vertices.push(x,y,z);
      box(x,y*.5,z,.1,y+.22,.1,slate);
    }
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    g.setIndex(corners.length===3?[0,1,2]:[0,1,2,0,2,3]);
    g.computeVertexNormals();add(g,color);
  }
  sail([[10.9,3.1,7],[16.2,2.6,7.8],[16.2,3.35,.9],[10.9,2.7,.3]],0x66b5d4);
  sail([[10.9,3.15,-.3],[16.2,2.65,-9.9],[6.2,3.3,-9.9]],0x4283bd);
}
function wellingtonActiveExplorers(add){
  const plan=[[-20.5,17.1],[-20.5,-16.5],[-6.8,-16.6],[-4.4,-17.5],[.3,-17.9],[4.8,-17.2],[6.4,-16.5],[20,-16.4],[19.9,13],[8.9,14.1],[8,14.8],[3.9,16.4],[-.6,17],[-5.2,16.2],[-6.1,15.5]];
  const trim=0x28786b,mid=7.2;
  const front=wellingtonHuttFront(add,plan,9,0xb5bcba);
  const {panel,windows,sign}=front(plan[0],plan[14]);
  windows(mid,mid*2-1,7,1.79,3.25,trim);
  panel(mid,3.58,1,mid*2,.24,2,trim);
  sign('ACTIVE EXPLORERS',mid,4.85,13.8,trim);
  windows(mid,13.6,7,7.22,2.2,trim);
  const wing=front(plan[9],plan[8]);
  for(const y of [1.8,6.8])wing.windows(5.5,10,5,y,2.5,trim);
  // Split the low timber fence at the entrance.
  for(const side of [-1,1]){
    const w=mid-1.5;
    for(const y of [.35,1])panel(mid+side*(1.5+w/2),y,3,w,.12,.12,0x957550);
    for(let i=0;i<w/.3;i++)panel(mid+side*(1.5+i*.3),.63,3.1,.19,1.26,.1,
      [trim,0xf7b532,0xb7d25e,0xd6744b][i%4]);
  }
}
function wellingtonPlaceMakers(add,box){
  const plan=[[-47.4,16.7],[-13.1,20.4],[9.6,21],[47.3,22.1],[47.1,17.7],[50.5,17.4],
    [48.8,-13.5],[45.5,-13.2],[45.1,-19.4],[44.1,-19.3],[-15.7,-16],[-15.7,-17.6],
    [-20.6,-17.2],[-20.5,-15.8],[-49.1,-14.2],[-48.5,-1.8],[-52.1,-1.6],[-51.7,4.8],[-48.1,4.5]];
  const blue=0x164781,front=wellingtonHuttFront(add,plan,9,blue);
  for(let i=0;i<3;i++){
    const a=plan[i],b=plan[i+1],w=Math.hypot(b[0]-a[0],b[1]-a[1]);
    const {panel,windows,sign}=front(a,b);
    for(let u=.4;u<w;u+=.8)panel(u,4.5,.035,.085,9,.06,0x345d91);
    panel(w/2,8.8,.07,w,.42,.19,0x14315c);
    if(i===1){
      sign('PLACEMAKERS',w/2,6.92,20,blue);
      windows(w/2,17,8,2.05,4,0xd6e2ea);
      panel(w/2,4.2,1.63,20,.38,3.28,0xedb820);
      for(const u of [2,w-2])panel(u,2,3,.2,4,.2,blue);
    }else for(const u of [w*.27,w*.73]){
      panel(u,3,.13,10,6,.21,0x152539);
      for(let j=0;j<14;j++)panel(u,.22+j*.4,.27,9.45,.38,.09,0x939ea9);
      for(const side of [-1,1])panel(u+side*5,.65,.64,.22,1.3,.22,0xfac326);
    }
  }
  for(let i=-4;i<=4;i++)box(i*10,9.32,0,2,.16,24,0xd7e3e6);
}


// Continental Cars BMW / Wellington MINI Garage, 138 Hutt Road.
// OSM 269480147. +Z faces the road, +X faces the southern vehicle yard.
// Aerial layout between the dealership and La Cloche. The BMW wall
// steps back at z=0.8. Keep the middle clear all the way to the rear yard.
// [bay centre x, first z, count, heading, empty bays]
const WELLINGTON_DEALER_ROWS=[
  [27.6,13.3,5,90,[1]],
  [24,-1.8,7,90,[]],
  [37.6,15,6,-90,[3]],
  [36.4,-2.4,6,-90,[]]
];
const WELLINGTON_BAY_WIDTH=2.8;
// Stock changes per page load, never when the national map rebuilds nearby tiles.
function wellingtonDealerStock(random=Math.random){
  const pick=pool=>pool[Math.floor(random()*pool.length)];
  function shuffle(pool){
    for(let i=pool.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [pool[i],pool[j]]=[pool[j],pool[i]];
    }
    return pool;
  }
  const outside=[[7,23.76,86],[26.7,18.2,0]];
  for(const [x,z,count,yaw,empty] of WELLINGTON_DEALER_ROWS){
    for(let i=0;i<count;i++)if(!empty.includes(i))outside.push([x,z-i*WELLINGTON_BAY_WIDTH,yaw]);
  }
  const inside=[[-19,17.6,-20],[-12,17.6,-15],[-6,17.6,10],[6,17.6,-10],[12,17.6,15],[19,17.6,20]];
  const modern=['x6mf96','x7g07','m3g80','f60jcw','f56'];
  const used=['e46m3','e46330ci','e90323','e60m5','e82135i','e87120i','r53','r56','f56','m3g80'];
  const trades=shuffle(['gti7','gt86','fit14','cl7']).slice(0,pick([1,2]));
  const yard=[...trades,...used];
  while(yard.length<outside.length)yard.push(pick(used));
  const showroom=['x6mf96','m3g80','f60jcw',...shuffle(modern.slice()).slice(0,3)];
  function park(bays,stock,indoor){
    shuffle(stock);
    return bays.map((bay,i)=>[stock[i],random(),...bay,indoor]);
  }
  return [...park(outside,yard,false),...park(inside,showroom,true)];
}
const WELLINGTON_DISPLAY_CARS=wellingtonDealerStock();

function wellingtonDealerSigns(store){
  function label(text,x,y,w,h,dark=false){
    const map=asset('tex:dealer:'+text,()=>{
      const canvas=document.createElement('canvas');
      canvas.width=2048;canvas.height=Math.round(canvas.width*h/w);
      const ctx=canvas.getContext('2d');
      ctx.fillStyle=dark?'#141519':'#fafafa';
      ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.fillStyle=dark?'#fafafa':'#15171b';
      ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.font='bold '+Math.round(canvas.height*.84)+'px Arial, sans-serif';
      ctx.fillText(text,canvas.width/2,canvas.height*.54,canvas.width*.91);
      const texture=new T.CanvasTexture(canvas);
      texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=8;
      return texture;
    });
    const sign=new T.Mesh(asset('geo:dealer:sign:'+text,()=>new T.PlaneGeometry(w,h)),
      asset('mat:dealer:sign:'+text,()=>new T.MeshBasicMaterial({map})));
    sign.position.set(x,y,21.97);
    store.add(sign);
  }
  label('Continental Cars',0,4.98,9.8,1.36);
  label('BMW',8.7,4.98,2.8,1.36);
  label('MINI',22.23,7.32,4.23,1.55,true);
}
function wellingtonDealerReady(root,models){
  for(const shop of WELLINGTON_SHOPS.concat(WELLINGTON_LANDMARKS)){
    const stock=shop.lot?.cars??shop.deckCars;
    if(!stock)continue;
    const store=root.getObjectByName(shop.n);
    if(store&&!store.children.some(child=>child.isLOD))
      wellingtonDisplayCars(store,models,RallyRuntime.bakeTrafficModel,stock(store.yardGrade),shop.lot?.carOrigin);
  }
}
function wellingtonBMW(add,box){
  const white=0xf1f0ec,black=0x181a1e,steel=0x939b9d,glass=0x314a56,red=0xbd2730;
  const base=[[-23.7,21.3],[24.8,21.3],[24.7,.8],[21,.2],[21.1,-21],[-23.2,-21.2],[-23.4,-12]];
  // Recess the interior behind a full-height grid of mullions.
  const front=wellingtonHuttFront(add,[[-23.5,12],[21,12],...base.slice(4)],8.65,0x585e62);
  wellingtonFootprint(add,base,-2,.24,0x96999a);
  wellingtonFootprint(add,base,8.72,9.15,white);
  box(.5,4.42,12.12,47.6,8.45,.2,0xb4a68d);
  box(.5,4.28,16.55,48.45,.27,9.36,0x8b8f92);
  box(.5,6.58,20.99,48.34,4.19,.12,glass);
  box(-23.57,4.48,16.51,.24,8.54,9.6,white);
  box(22.9,4.56,6.44,3.95,8.53,11.48,black);
  box(24.78,6.58,16.56,.12,4.19,9.56,black);
  for(let i=0;i<=16;i++){
    box(-23.6+i*3.02,4.55,21.31,.115,8.56,.18,steel);
    if(i<16)box(-22.09+i*3.02,4.08,17,1.3,.075,.42,0xfff2c5);
  }
  for(let i=0;i<=3;i++)box(24.78,2.2,12+i*3.08,.14,4.08,.14,steel);
  for(const y of [3.45,4.32,5.73,6.12,6.51])box(.55,y,21.4,48.5,.09,.14,steel);
  for(const x of [-3,3])box(x,3.21,21.27,.46,6.13,.48,black);
  box(0,2.05,21,5.56,3.6,.13,glass);
  box(0,2.04,21.12,.13,3.58,.14,steel);
  box(0,3.81,22.15,9,.24,2.48,white);
  const face=front(base[0],base[1]);
  box(0,4.98,21.78,9.8,1.36,.3,white);
  box(7.85,4.98,21.78,4.55,1.36,.3,white);
  face.panel(45.93,6.54,.19,4.98,4.25,.21,red);
  face.panel(45.93,6.54,.33,4.67,3.96,.09,black);

  // Quartered roundel beside the dealer name.
  const disc=(r,z,c,a=0,length=Math.PI*2)=>add(new T.CircleGeometry(r,32,a,length),c,6.42,4.98,z);
  disc(.59,21.99,black);disc(.43,22.01,white);
  for(const a of [0,Math.PI])disc(.43,22.03,0x188ac7,a,Math.PI/2);
}
// Keep the showroom floor level. Outside, sample the road-adjusted ground
// once per metre and use the same triangles for asphalt, paint and tyres.
function wellingtonDealerLot(strip){
  strip(-23.7,24.8,21.3,26.3,0xa6a7a4);
  for(let z=-21;z<22;z++){
    const right=41+.09*z;
    strip(z<1?21:24.8,right,z,z+1,0x686b6c);
  }
  for(const [x,z,count] of WELLINGTON_DEALER_ROWS){
    for(let i=0;i<=count;i++){
      const at=z+(.5-i)*WELLINGTON_BAY_WIDTH;
      strip(x-2.55,x+2.55,at-.043,at+.043,0xf1f0ec,.013);
    }
  }
}
// Register the actual asphalt triangles (excluding raised paint). Work in
// metres relative to the store to preserve precision on the national map.
function wellingtonLotBed(store,parts){
  const c=Math.cos(store.rotation.y),s=Math.sin(store.rotation.y);
  const {x:ox,y:oy,z:oz}=store.position;
  const bins=new Map(),bin=4;
  let left=Infinity,right=-Infinity,near=Infinity,far=-Infinity;
  function visit(tri,fn){
    const [a,b,d]=tri;
    const endX=Math.floor(Math.max(a.x,b.x,d.x)/bin),endZ=Math.floor(Math.max(a.z,b.z,d.z)/bin);
    for(let x=Math.floor(Math.min(a.x,b.x,d.x)/bin);x<=endX;x++)
      for(let z=Math.floor(Math.min(a.z,b.z,d.z)/bin);z<=endZ;z++)fn(x+z*1024);
  }
  for(const geo of parts){
    const p=geo.attributes.position.array;
    for(let i=0;i<p.length;i+=9){
      const tri=[];
      for(let j=i;j<i+9;j+=3){
        const x=c*p[j]+s*p[j+2],z=c*p[j+2]-s*p[j];
        left=Math.min(left,x);right=Math.max(right,x);near=Math.min(near,z);far=Math.max(far,z);
        tri.push({x,y:oy+p[j+1],z});
      }
      visit(tri,key=>{
        if(!bins.has(key))bins.set(key,[]);
        bins.get(key).push(tri);
      });
    }
  }
  // On each overlap the difference of the two planes is linear, so its
  // maximum occurs at a clipped polygon vertex, including edge crossings.
  function clearance(a,b,d,poly){
    for(const [u,v] of [[a,b],[b,d],[d,a]]){
      const side=p=>(v.z-u.z)*(p.x-u.x)-(v.x-u.x)*(p.z-u.z);
      const out=[];
      let prev=poly[poly.length-1],f=side(prev);
      for(const p of poly){
        const g=side(p);
        if((f<0)!==(g<0)){
          const t=f/(f-g);
          out.push({x:prev.x+t*(p.x-prev.x),y:prev.y+t*(p.y-prev.y),z:prev.z+t*(p.z-prev.z)});
        }
        if(g>=0)out.push(p);
        prev=p;f=g;
      }
      if(!out.length)return 0;
      poly=out;
    }
    const dx=b.x-a.x,dz=b.z-a.z,ex=d.x-a.x,ez=d.z-a.z,det=dx*ez-dz*ex;
    const sx=((b.y-a.y)*ez-(d.y-a.y)*dz)/det,sz=((d.y-a.y)*dx-(b.y-a.y)*ex)/det;
    let drop=0;
    for(const p of poly)drop=Math.max(drop,a.y+sx*(p.x-a.x)+sz*(p.z-a.z)-p.y+.025);
    return drop;
  }
  return function recess(x0,z0,size,pos,idx){
    const x=x0-ox,z=z0-oz;
    if(x>right||x+size<left||z>far||z+size<near)return;
    const target=pos.slice();
    const point=i=>({x:x+pos[i*3],y:pos[i*3+1],z:z+pos[i*3+2]});
    for(let i=0;i<idx.length;i+=3){
      const a=point(idx[i]),b=point(idx[i+1]),d=point(idx[i+2]);
      if(Math.max(a.x,b.x,d.x)<left||Math.min(a.x,b.x,d.x)>right||
         Math.max(a.z,b.z,d.z)<near||Math.min(a.z,b.z,d.z)>far)continue;
      const det=(b.x-a.x)*(d.z-a.z)-(d.x-a.x)*(b.z-a.z);
      if(Math.abs(det)<1e-9)continue;
      let drop=0;
      visit([a,b,d],key=>{
        for(const tri of bins.get(key)||[])drop=Math.max(drop,
          det<0?clearance(a,b,d,tri):clearance(a,d,b,tri));
      });
      for(let j=i;j<i+3;j++){
        const k=idx[j]*3+1;
        target[k]=Math.min(target[k],pos[k]-drop);
      }
    }
    return target;
  };
}

// Smooth short steps where the nearest road bed changes under a parking row.
// Only move interior samples surrounded by four full asphalt cells. Boundary
// samples, road crossovers and the original driving surface stay fixed.
function wellingtonParkingGrade(cells,vertex){
  const interior=[];
  for(const key of cells){
    const [x,z]=key.split(',').map(Number);
    if(!cells.has((x-1)+','+z)||!cells.has(x+','+(z-1))||!cells.has((x-1)+','+(z-1)))continue;
    const p=vertex(x,z);
    if(!p.fixed)interior.push([p,vertex(x-1,z),vertex(x+1,z),vertex(x,z-1),vertex(x,z+1)]);
  }
  // Symmetric passes preserve a planar slope, independent of strip order.
  for(let pass=0;pass<10;pass++){
    for(const [p,l,r,a,b] of interior)p.next=.5*p.y+.125*(l.y+r.y+a.y+b.y);
    for(const [p] of interior)p.y=p.next;
  }
}

function wellingtonGradedLot(store,sample,{name,paint,clear,bed:makeBed=wellingtonLotBed,flat},lotBeds,parking){
  const paving=[],cells=parking&&!flat?new Set():null;
  const c=Math.cos(store.rotation.y),s=Math.sin(store.rotation.y);
  const origin=store.position,heights=new Map(),parts=[];
  function vertex(x,z){
    const key=x+","+z;
    let p=heights.get(key);
    if(!p){
      p={fixed:false};
      p.y=sample(origin.x+c*x+s*z,origin.z-s*x+c*z,p)-origin.y+.012;
      heights.set(key,p);
    }
    return p;
  }
  function grade(x,z){
    const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j;
    const b=vertex(i+1,j).y,d=vertex(i,j+1).y;
    return u+v<=1?vertex(i,j).y*(1-u-v)+b*u+d*v:
      vertex(i+1,j+1).y*(u+v-1)+b*(1-v)+d*(1-u);
  }
  store.yardGrade=grade;
  // Clip an oriented marking to each asphalt triangle, including its diagonal.
  function clip(points,dx,dz,offset){
    const out=[];
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length];
      const f=dx*a[0]+dz*a[1]-offset,g=dx*b[0]+dz*b[1]-offset;
      if(f>=0)out.push(a);
      if(f*g<0){
        const t=f/(f-g);
        out.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);
      }
    }
    return out;
  }
  const shoulders=[],paths=[];
  function strip(left,right,start,end,color,lift=0,transform=null,shoulder=null){
    // Path sections use signed width and normalized distance along the path.
    // Continue their clipped edge into the grass without cutting the terrain
    // beneath the outer lip. Adjacent sections share the same end profiles.
    const path=transform&&!lift&&!shoulder&&left===-1&&right===1&&start===0&&end===1;

    if(path){
      for(const side of [-1,1]){
        const edge=t=>transform(side,t);
        const a=edge(0),b=edge(1),dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
        if(length<.001)continue;
        const border=(u,t)=>{
          const p=edge(t),q=transform(0,t),r=Math.hypot(p[0]-q[0],p[1]-q[1])||1;
          return p.map((v,i)=>v+u*.46*(v-q[i])/r);
        };
        strip(0,1,0,1,color,0,border,(x,z)=>Math.min(1,Math.abs(dx*(z-a[1])-dz*(x-a[0]))/(length*.46)));
      }
    }
    const pos=[],shades=[];
    const emit=([u,v])=>{
      const t=shoulder?shoulder(u,v):0;
      pos.push(u,shoulder?-.38*t:lift,v);
      if(shoulder)shades.push(1-.54*t,1-.33*t,1-.68*t);
    };
    let outline;
    if(transform){
      outline=[[left,start],[left,end],[right,end],[right,start]].map(([u,v])=>transform(u,v));
      const xs=outline.map(p=>p[0]),zs=outline.map(p=>p[1]);
      left=Math.min(...xs);right=Math.max(...xs);start=Math.min(...zs);end=Math.max(...zs);
    }
    for(let z=start;z<end;z=Math.floor(z)+1){
      const next=Math.min(end,Math.floor(z)+1);
      const row=outline&&clip(clip(outline,0,1,z),0,-1,-next);
      for(let x=left;x<right;x=Math.floor(x)+1){
        const r=Math.min(right,Math.floor(x)+1),diag=Math.floor(x)+Math.floor(z)+1;
        const corners=row?clip(clip(row,1,0,x),-1,0,-r):[[x,z],[x,next],[r,next],[r,z]];
        if(cells&&!lift&&r-x===1&&next-z===1){
          // For rotated strips count only cells fully inside the clipped polygon.
          let area=0;
          for(let i=0;i<corners.length;i++){
            const [u,v]=corners[i],[a,b]=corners[(i+1)%corners.length];
            area+=u*b-v*a;
          }
          if(Math.abs(area)>1.999999)cells.add(x+','+z);
        }
        if(!row&&r-x===1&&next-z===1){
          for(const i of [0,1,3,1,2,3])emit(corners[i]);
          continue;
        }
        for(const side of [-1,1]){
          const poly=clip(corners,side,side,side*diag);
          for(let i=2;i<poly.length;i++){
            emit(poly[0]);emit(poly[i-1]);emit(poly[i]);
          }
        }
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    if(shoulder)geo.setAttribute('color',new T.Float32BufferAttribute(shades,3));
    if(path)paths.push(geo);
    if(!lift&&!shoulder)paving.push(geo);
    (shoulder?shoulders:parts).push([geo,color,xform(0,0,0)]);
  }
  paint(strip);
  if(cells)wellingtonParkingGrade(cells,vertex);
  for(const [geo] of parts.concat(shoulders)){
    const p=geo.attributes.position;
    for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)+grade(p.getX(i),p.getZ(i)));
    geo.computeVertexNormals();
  }
  if(lotBeds){
    // Increase clearance under narrow paths without lifting the riding surface.
    for(const g of paths)g.translate(0,-.045,0);
    const bed=makeBed(store,paving);
    for(const g of paths)g.translate(0,.045,0);
    if(clear)bed.clearTree=(x,z)=>{
      const dx=x-origin.x,dz=z-origin.z;
      return Math.abs(dx)<160&&Math.abs(dz)<160&&clear(c*dx-s*dz,s*dx+c*dz);
    };
    lotBeds.push(bed);
  }
  // At 220 m a depth step can exceed the 25 mm terrain recess. Keep the
  // sampled driving grade and separate the two visible layers in depth only.
  let pavedCount=0;
  if(parking){
    const base=new Set(paving);
    parts.sort(([a],[b])=>Number(base.has(b))-Number(base.has(a)));
    for(const geo of paving)pavedCount+=geo.attributes.position.count;
  }
  const yard=new T.Mesh(mergeGeo(parts),store.material);
  if(parking){
    yard.geometry.addGroup(0,pavedCount,0);
    yard.geometry.addGroup(pavedCount,yard.geometry.attributes.position.count-pavedCount,1);
    yard.material=[-1,-2].map(units=>asset('mat:wellington-parking:'+units,()=>{
      const mat=store.material.clone();
      mat.polygonOffset=true;
      mat.polygonOffsetUnits=units;
      return mat;
    }));
  }
  for(const [geo] of parts)geo.dispose();
  if(shoulders.length){
    const verge=new T.Mesh(mergeGeo(shoulders),store.material);
    for(const [g] of shoulders)g.dispose();
    verge.name=name+' shoulders';
    verge.receiveShadow=true;
    yard.add(verge);
  }
  yard.name=name;
  yard.receiveShadow=true;
  store.add(yard);
  return yard;
}
function wellingtonDisplayCars(store,models,bake,stock,carOrigin){
  const lod=new T.LOD(),cars=new T.Group();
  // Measure LOD distance at the parking rows, preserving local car coordinates.
  if(carOrigin){
    lod.position.set(carOrigin[0],0,carOrigin[1]);
    cars.position.copy(lod.position).negate();
  }
  lod.addLevel(cars,0);lod.addLevel(new T.Group(),190);
  store.add(lod);
  const baked=new Map();
  for(const [type,roll,x,z,degrees,indoor,deckY] of stock){
    if(!models[type])continue;
    const paint=RallyRuntime.parkedCarPaint(type,roll);
    if(!baked.has(type))baked.set(type,asset('geo:dealer:'+type,()=>bake(T,models[type],CAR_SHAPES[type],true)));
    const group=new T.Group(),{parts,trimMap}=baked.get(type);
    group.name='Display · '+type;
    group.rotation.y=degrees*Math.PI/180;
    const grade=store.yardGrade;
    if(deckY!=null)group.position.set(x,deckY+.01,z);
    else if(!indoor){
      const dx=(grade(x+1,z)-grade(x-1,z))/2,dz=(grade(x,z+1)-grade(x,z-1))/2;
      const normal=new T.Vector3(-dx,1,-dz).normalize();
      group.quaternion.premultiply(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),normal));
      group.position.set(x,grade(x,z)+.01,z);
    }else group.position.set(x,.25,z);
    for(const [key,geo] of Object.entries(parts)){
      const color=key==='paint'?paint:key==='tail'?0xb92127:key==='head'?0xe8eff0:0xffffff;
      const material=asset('mat:dealer:'+type+':'+key+':'+color,()=>new T.MeshStandardMaterial({
        vertexColors:true,color,roughness:key==='glass'?.17:key==='paint'?.3:.68,
        metalness:key==='paint'?.32:.14,map:key==='trim'?trimMap??null:null
      }));
      const mesh=new T.Mesh(geo,material);
      mesh.castShadow=mesh.receiveShadow=true;
      group.add(mesh);
    }
    cars.add(group);
  }
}

function wellingtonSpotlight(add,box){
  const plan=[[-25.5,20.9],[-25.6,-20.9],[25.4,-20.3],[26.6,16.7],[-15.9,18.7],[-15.9,21.2]];
  const navy=0x14335b,white=0xf4f5f1,red=0xd52036,metal=0x899198;
  wellingtonFootprint(add,plan,-3.5,8.7,0xa5acb1);
  wellingtonFootprint(add,plan,8.7,9,0xd5d9d9);
  for(let i=0;i<plan.length;i++){
    const [x,z]=plan[i],[u,v]=plan[(i+1)%plan.length];
    const len=Math.hypot(u-x,v-z),angle=Math.atan2(z-v,u-x);
    for(const [y,h,c] of [[.38,.76,0x535f67],[8.86,.52,navy]])
      add(new T.BoxGeometry(len,h,.18).rotateY(angle),c,(x+u)/2,y,(z+v)/2);
  }
  // The long shopfront is slightly skewed relative to the side walls.
  const face=(x,y,d,w,h,depth,c)=>{
    const a=Math.atan2(2,42.5);
    add(new T.BoxGeometry(w,h,depth).rotateY(a),c,x+Math.sin(a)*d,y,
      18.7-(x+15.9)*2/42.5+Math.cos(a)*d);
  };
  for(let i=0;i<42;i++)face(-15.4+i,4.6,.04,.055,7.8,.09,0xbec4c7);
  face(5.3,7.95,.13,42.45,1.26,.17,navy);
  face(5.3,7.26,.18,42.45,.12,.19,white);
  // Glazed vestibule with recessed sliding doors, mullions and a projecting canopy.
  face(4,2,.22,13.4,4,.38,navy);
  for(let i=-3;i<=3;i++){
    const d=Math.abs(i)<=1?.5:.68;
    face(4+i*1.8,1.87,d,1.75,3.54,.22,0x254855);
    face(4+i*1.8,3.15,d+.13,1.63,.8,.08,0x6394aa);
    face(4+i*1.8,1.42,d+.13,1.63,.09,.08,white);
  }
  for(const x of [-2.55,10.55])face(x,1.97,1.86,.24,3.94,.24,metal);
  face(4,3.93,1.22,14.4,.29,2.48,navy);
  face(4,3.76,1.24,14.3,.06,2.36,white);
  for(const x of [-3.6,-1.6,9.6,11.6])face(x,.54,2.9,.16,1.08,.16,0xf4bd32);
  // Five curved ribbons on the projecting end of the facade.
  const colors=[0xf18b21,0x2495ce,0x8cbe3b,0x824699,0xf5cb24];
  for(let i=0;i<5;i++){
    const pos=[],index=[];
    for(let j=0;j<=18;j++){
      const t=j/18,y=.85+7.66*t,x=-24.12+i*1.65+.48*Math.sin(t*6.28+i*.24);
      pos.push(x-.66,y,21.33,x+.66,y,21.33);
      if(j){const k=j*2;index.push(k-2,k-1,k,k,k-1,k+1)}
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(index);
    g.computeVertexNormals();add(g,colors[i]);
  }
  // Vector lettering stays readable without a web font or an external texture.
  const letters={
    S:'400002424404',P:'0400404202',O:'0004444000',
    T:'0040 2024',L:'000444',I:'0040 2024 0444',G:'400004444222',
    H:'0004 4044 0242'
  };
  function sign(cx,y,z,scale,angle){
    const start=new T.Matrix4().makeRotationY(angle).setPosition(cx,y,z);
    const part=(g,c)=>add(g.applyMatrix4(start),c);
    part(new T.BoxGeometry(57*scale,7.2*scale,.23),white);
    part(new T.BoxGeometry(56*scale,6.3*scale,.11).translate(0,0,.16),red);
    const glyph=new T.BoxGeometry(1,1,.08),pieces=[];
    for(const [i,ch] of [...'SPOTLIGHT'].entries()){
      for(const line of letters[ch].split(' ')){
        for(let k=2;k<line.length;k+=2){
          const x=+line[k-2],v=+line[k-1],u=+line[k],w=+line[k+1];
          const px=((i-4)*6.1+(x+u)/2-2)*scale,py=(2-(v+w)/2)*scale;
          pieces.push([glyph,white,xform(px,py,.26,0,0,0,(Math.abs(u-x)+.86)*scale,(Math.abs(w-v)+.86)*scale,1)]);
        }
      }
    }
    part(mergeGeo(pieces),0xffffff);glyph.dispose();
  }
  sign(4,6.45,18.23,.45,Math.atan2(2,42.5));
  sign(4,4.26,20.37,.124,Math.atan2(2,42.5));
  // Northbound approach sees the southern return before the entrance.
  sign(26.28,5.95,1,.38,Math.atan2(37,-1.2));
  for(const x of [-11,6,16]){
    box(x,9.53,-7,3.8,1.06,2.4,metal);
    box(x,10.11,-7,4,.14,2.6,white);
  }
}

// Karori memorial garden, LINZ Wellington 2025 BQ31_1000_1931 (CC BY 4.0).
// Local origin is the middle seating circle, NZTM 1746797.5, 5428966.8.
// This is scenery only. Keep it outside the landmark and shop POI registries.
function buildKaroriGarden({root,toWorld,yardSurface,lotBeds}){
  const p=toWorld(-1984.68,-960.08),yaw=(p.yaw||0)+.066;
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const sample=(x,z)=>yardSurface(p.x+c*x+s*z,p.z-s*x+c*z);
  const base=sample(-8.3,0);
  const site=new T.Group();
  site.name='Karori memorial garden';
  site.position.set(p.x,base,p.z);
  site.rotation.y=yaw;
  const parts=[],unit=new T.BoxGeometry().toNonIndexed(),leaf=new T.IcosahedronGeometry(1);
  // The terrace runs with the road. Keep the outer wall level with the
  // garden even where the coarser hillside DEM falls away to the east.
  const levels=[];
  for(let z=-42;z<=42;z+=6)levels.push(sample(-8.3,z)-base);
  function grade(x,z){
    const t=Math.min(13.999,Math.max(0,(z+42)/6)),i=Math.floor(t);
    return levels[i]+(levels[i+1]-levels[i])*(t-i)-.012*(x+6)+.06;
  }
  function box(x,z,w,h,d,colour,y=0,a=0){
    parts.push([unit,colour,xform(x,grade(x,z)+y+h/2,z,0,a,0,w,h,d)]);
  }
  function bush(x,z,r,h,colour,y=0){
    parts.push([leaf,colour,xform(x,grade(x,z)+y+h*.48,z,.13,x+z,.08,r,h*.62,r*.93)]);
  }
  const edge=[[-6.1,-40],[1,-34.5],[5.25,-28],[7.25,-17],[7.98,18],[.6,37]];
  const stone=0xb7afa0,cap=0xd8cdb4,gravel=0xe1d0ad;
  const ground=[],colours=[],cuts=[];
  // The perimeter shares the lawn vertices. Only the terrace cuts the DEM:
  // the outer strip must intersect the original hillside, never its own cut.
  const turf=new T.Color(0x738850),verge=new T.Color(0x526b3c);
  function quad(a,b,d,e,colour,lift=0){
    const rgb=new T.Color(colour);
    for(const [x,z,y=grade(x,z),fade=0] of [a,b,d,d,b,e]){
      if(!lift&&colour!==null)cuts.push(x,y,z);
      ground.push(x,y+lift,z);
      if(!lift){
        const variation=.96+.055*Math.sin(x*1.6+z*.58)+.04*Math.cos(z*2.4-x*.38);
        rgb.copy(turf).lerp(verge,fade).multiplyScalar(variation);
      }
      colours.push(rgb.r,rgb.g,rgb.b);
    }
  }
  function apron(a,b,dx,dz,ex=dx,ez=dz){
    const row=([x,z],dx,dz)=>{
      const y=grade(x,z),u=x+dx,v=z+dz;
      const end=Math.min(y,sample(u,v)-base);
      return [[x,z,y,.32],[x+dx*.52,z+dz*.52,y+(end-y)*.42-.06,.76],
        [u,v,end-.36,1],[u,v,end-2.5,1]];
    };
    const l=row(a,dx,dz),r=row(b,ex,ez);
    for(let i=0;i<3;i++)quad(l[i],r[i],l[i+1],r[i+1],null);
  }
  function ribbon(a,b,w,colour,lift){
    const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz),n=Math.ceil(l);
    const v=(i,k)=>[a[0]+dx*i/n+k*w*dz/(2*l),a[1]+dz*i/n-k*w*dx/(2*l)];
    for(let i=0;i<n;i++)quad(v(i,-1),v(i+1,-1),v(i,1),v(i+1,1),colour,lift);
  }
  // The kerb curves east just before the junction at the southern tree.
  const west=z=>-6.1+1.72*Math.pow(Math.max(0,(z-22)/15),2);
  for(let j=1;j<edge.length;j++){
    const [x,z]=edge[j-1],[u,v]=edge[j],dx=u-x,dz=v-z;
    const len=Math.hypot(dx,dz),angle=Math.atan2(dx,dz),n=Math.ceil(len/1.6);
    for(let i=0;i<n;i++){
      const a=i/n,b=(i+1)/n,t=(a+b)/2,X=x+dx*t,Z=z+dz*t;
      const left=f=>[west(z+dz*f),z+dz*f],right=f=>[x+dx*f,z+dz*f];
      const section=f=>{
        const [u,v]=right(f);
        return [0,.12,.36,.64,.88,1].map(k=>[west(v)+k*(u-west(v)),v,undefined,
          .32*Math.pow(2*k-1,4)]);
      };
      const l=section(a),r=section(b);
      for(let k=1;k<l.length;k++)quad(l[k-1],r[k-1],l[k],r[k],turf);
      apron(left(b),left(a),-.42,0);
      apron(right(a),right(b),2.3,0);
      box(X,Z,.22,2.58,len/n+.02,stone,-2,angle);
      box(X,Z,.29,.08,len/n,cap,.58,angle);
      if(i%2===0)box(X,Z,.33,.76,.33,0xa49c8b,-.05,angle);
    }
  }
  // Sweep the outside bank around the corners, including the narrow tip.
  function corner(point,start,turn){
    const offset=t=>[Math.cos(t)*(Math.cos(t)<0?.42:2.3),Math.sin(t)*2.2];
    for(let i=0;i<8;i++)apron(point,point,...offset(start+turn*i/8),...offset(start+turn*(i+1)/8));
  }
  corner(edge[0],Math.PI,Math.PI);
  corner(edge.at(-1),0,Math.PI/2);
  corner([west(37),37],Math.PI/2,Math.PI/2);
  for(let i=0;i<10;i++){
    const step=(.6-west(37))/10,x=west(37)+i*step;
    apron([x+step,37],[x,37],0,2.2);
  }
  // Gravel spine, diagonal entrance, three roundels and the road crossing.
  ribbon([0,-34.3],[0,36.05],1.82,gravel,.028);
  quad([-6.1,-39.52],[-6.1,-37.24],[-4,-37.94],[-4,-35.66],gravel,.028);
  quad([-4,-37.94],[-4,-35.66],[.91,-34.1],[-.91,-33.3],gravel,.028);
  quad([-6.5,-39.52,grade(-6.5,-39.52)-.19],[-6.5,-37.24,grade(-6.5,-37.24)-.19],
    [-6.1,-39.52],[-6.1,-37.24],gravel,.028);
  ribbon([-6.1,0],[0,0],1.7,gravel,.028);
  // Let the gravel roll down into the pavement rather than end above it.
  quad([-6.49,-.85,grade(-6.49,-.85)-.18],[-6.49,.85,grade(-6.49,.85)-.18],
    [-6.1,-.85],[-6.1,.85],gravel,.028);
  quad([-.91,36.05],[-.83,38.2,grade(-.83,38.2)-.23],
    [.91,36.05],[.83,38.2,grade(.83,38.2)-.23],gravel,.028);
  for(const [z,r] of [[-22.2,1.94],[0,3.18],[21,1.87]]){
    const at=a=>[Math.cos(a)*r,z+Math.sin(a)*r];
    for(let i=0;i<32;i++){
      const a=i*Math.PI/16,b=(i+1)*Math.PI/16;
      const mid=(a+b)/2;
      quad(at(b),at(mid),[0,z],at(a),gravel,.033);
    }
  }
  const lawn=new T.BufferGeometry();
  lawn.setAttribute('position',new T.Float32BufferAttribute(ground,3));
  lawn.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  lawn.computeVertexNormals();
  parts.push([lawn,0xffffff,xform()]);
  const footprint=new T.BufferGeometry();
  footprint.setAttribute('position',new T.Float32BufferAttribute(cuts,3));
  const bed=wellingtonLotBed(site,[footprint]);
  footprint.dispose();
  bed.clearTree=bed.clearLamp=(x,z)=>{
    const dx=x-p.x,dz=z-p.z;
    if(Math.abs(dx)>16||Math.abs(dz)>46)return false;
    const u=c*dx-s*dz,v=s*dx+c*dz;
    return u>west(v)-.7&&edge.some(([a,b],i)=>i&&v>=edge[i-1][1]&&v<=b&&
      u<a+.6+(edge[i-1][0]-a)*(b-v)/(b-edge[i-1][1]));
  };
  lotBeds.push(bed);
  // Paired rose beds with pale stone kerbs and low bronze tablets.
  function plot(a,b,z,d=1.12){
    const x=(a+b)/2,w=b-a;
    box(x,z,w,.13,d,0x665240);
    for(const k of [-1,1]){
      box(x,z+k*d/2,w+.13,.21,.14,cap,-.025);
      box(x+k*w/2,z,.14,.21,d,stone,-.025);
    }
    const n=Math.max(1,Math.round(w/.78));
    for(let j=0;j<n;j++){
      const u=a+(j+.5)*w/n,f=Math.sin(57*u+31*z);
      box(u,z+.34,.49,.075,.26,0x8b8273,.14);
      box(u,z+.34,.41,.023,.2,0x51453a,.216);
      bush(u,z-.16,.36,.42+.16*f,f>0?0x465d34:0x607338,.12);
      if(f>.1)bush(u+.09,z-.16,.095,.13,f>.75?0xb65054:0xf0d3b0,.51+.14*f);
    }
  }
  for(const z of [-30.4,-27.5,-18.8,-15.8,-12.9,-7.2,-4.35,4.35,7.2,10.1,15.96,18.83])
    plot(-5.55,-1.15,z);
  for(const z of [-18.8,-15.8,-12.9,-10.05,-7.2,-4.35,4.35,7.2,10.1,12.95])
    plot(1.15,z< -14?5.6:6.48,z);
  for(const z of [-1.65,1.65])plot(3.3,6.5,z);
  for(const row of [[-5.55,-2.16,-22.9,3.95],[2.19,5.12,-23,3.8],[1.2,3.95,-28.7,3.2],
    [1.2,6.4,17.35,3.8],[-5.55,-1.2,-10,3.75],[-5.55,-1.2,12.9,3.95]]){
    plot(...row);
    bush((row[0]+row[1])/2,row[2],1.47,1.57,0x405732,.1);
  }
  for(const k of [-1,1])for(const h of [-1,1]){
    if(k<0&&h<0)continue;
    const a=k*h*Math.PI/4;
    for(let i=-2;i<=2;i++){
      const r=2.65+i*.103;
      box(k*r*.707,h*r*.707,1.65,.066,.087,0x805438,.43,a);
    }
    for(const t of [-.6,.6]){
      const dx=t*Math.cos(a),dz=-t*Math.sin(a);
      box(k*1.87+dx,h*1.87+dz,.11,.46,.44,0x403e39,0,a);
      box(k*2.04+dx,h*2.04+dz,.076,.53,.075,0x403e39,.39,a);
    }
    box(k*2.08,h*2.08,1.65,.32,.08,0x755039,.6,a);
  }
  for(const [x,z,r] of [[-4,-9.8,1.8],[-3.7,12.9,1.95],[-3,39,3.25]]){
    box(x,z,.29,5.1,.29,0x69513d,-2.4);
    bush(x,z,r,1.43*r,0x385633,1.53);
    bush(x+.47*r,z-.2*r,.65*r,r,0x567346,1.85);
  }
  const geometry=mergeGeo(parts),positions=geometry.attributes.position;
  const uv=new Float32Array(positions.count*2);
  for(let i=0;i<positions.count;i++){
    uv[i*2]=positions.getX(i)/3;
    uv[i*2+1]=positions.getZ(i)/3;
  }
  geometry.setAttribute('uv',new T.BufferAttribute(uv,2));
  const mesh=new T.Mesh(geometry,asset('mat:karori-garden',()=>new T.MeshStandardMaterial({
    map:typeof gravelSurfaceTexture==='function'?asset('tex:gravel',gravelSurfaceTexture):null,
    vertexColors:true,roughness:.94,side:T.DoubleSide
  })));
  unit.dispose();leaf.dispose();lawn.dispose();
  mesh.receiveShadow=mesh.castShadow=true;
  site.add(mesh);
  root.add(site);
}

// Wellington City Council 2024 District Plan, MapServer/32 OBJECTID 1,
// CPK-WIL-A, projected to Wellington local UTM 60S. Route vertices
// approximate supports. Dimensions and sag are illustrative.
function wellingtonGrid({root,toWorld,terrain}){
  const route=[[-1423.49,-3073.59],[-1406.48,-3053.41],[-1416.7,-3028.52],[-1406.25,-2880.92],[-1420.18,-2690.91],[-1539.54,-2554.79],[-1709.24,-2319.49],[-1808.33,-1929.6],[-1865.58,-1703.49],[-1862.03,-1519.52],[-1940.69,-1142.46],[-1972.07,-992.15],[-1923.12,-812.58],[-1897.41,-350.07],[-1908.18,-66.3],[-1860.57,241.11],[-1817.14,520.46],[-1768.02,592.91],[-1535.87,801.59],[-1337.29,1003.43],[-1198.51,1146.81],[-1086.78,1266.73]];
  const V=T.Vector3,up=new V(0,1,0),arms=[[18,4.3],[22,5],[26,4]];
  const geometry=asset('geo:wellington:CPK-WIL-A',()=>{
    const parts=[],cube=new T.BoxGeometry(),disc=new T.CylinderGeometry(.19,.15,.09,8);
    function beam(a,b,w=.105,color=0x707c80){
      const d=b.clone().sub(a),length=d.length();
      parts.push([cube,color,new T.Matrix4().compose(a.clone().lerp(b,.5),
        new T.Quaternion().setFromUnitVectors(up,d.normalize()),new V(w,length,w))]);
    }
    const rings=[[0,3],[4,2.2],[8,1.65],[12,1.14],[15,.9],[18,.85],[22,.78],[26,.7],[29,.16]]
      .map(([y,r])=>[new V(-r,y,-r),new V(r,y,-r),new V(r,y,r),new V(-r,y,r)]);
    rings.forEach((row,i)=>row.forEach((a,j)=>{
      const k=(j+1)%4,b=row[k],next=rings[i+1];
      beam(a,b,.13);
      if(!i)beam(a,new V(a.x,-5,a.z),.56,0x99978e);
      if(!next)return;
      beam(a,next[j],.19,0x929c9f);
      beam(a,next[k]);beam(b,next[j]);
    }));
    for(const [h,r] of arms)for(const sign of [-1,1]){
      const tip=new V(sign*r,h,0);
      for(const z of [-.72,.72]){
        const base=new V(sign*.74,h,z),top=new V(base.x,h+1.55,z);
        beam(base,tip,.15);beam(top,tip,.14);
        beam(base,top.clone().lerp(tip,.5));beam(top.clone().lerp(tip,.5),base.clone().lerp(tip,.7));
      }
      beam(tip,new V(tip.x,h-1.5,0),.095,0x344044);
      for(let i=1;i<=9;i++)parts.push([disc,0x447674,new T.Matrix4().makeTranslation(tip.x,h-i*.15,0)]);
    }
    const merged=mergeGeo(parts);
    cube.dispose();disc.dispose();
    return merged;
  });
  const steel=asset('mat:wellington:grid',()=>new T.MeshStandardMaterial({vertexColors:true,roughness:.7,metalness:.18}));
  const points=route.map(([u,v])=>{
    const {x,z}=toWorld(u,v);
    return new V(x,terrain(x,z),z);
  });
  const wires=[];
  let previous;
  points.forEach((p,i)=>{
    const direction=points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(0,i-1)]);
    const tower=new T.Mesh(geometry,steel);
    tower.name='CPK-WIL-A '+(i+1);
    tower.position.copy(p);
    tower.rotation.y=Math.atan2(direction.x,direction.z);
    tower.castShadow=tower.receiveShadow=true;
    root.add(tower);
    const ends=arms.flatMap(([h,r])=>[-r,r].map(x=>new V(x,h-1.5,0))).concat(new V(0,29,0));
    ends.forEach(v=>v.applyQuaternion(tower.quaternion).add(p));
    if(previous){
      const a=points[i-1],span=Math.hypot(a.x-p.x,a.z-p.z);
      const steps=Math.max(4,Math.ceil(span/14));
      let sag=Math.min(10,span*span/11000);
      // Lift the shared span over ridges in the active terrain window.
      for(let j=1;j<steps;j++){
        const t=j/steps,b=a.clone().lerp(p,t);
        sag=Math.min(sag,(b.y+16.5-terrain(b.x,b.z)-6)/(4*t*(1-t)));
      }
      ends.forEach((end,k)=>{
        let last=previous[k];
        for(let j=1;j<=steps;j++){
          const t=j/steps,b=previous[k].clone().lerp(end,t);
          b.y-=4*t*(1-t)*Math.max(0,sag);
          wires.push(last.x,last.y,last.z,b.x,b.y,b.z);
          last=b;
        }
      });
    }
    previous=ends;
  });
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(wires,3));
  const lines=new T.LineSegments(g,asset('mat:wellington:grid-wire',()=>new T.LineBasicMaterial({
    color:0x343e43,transparent:true,opacity:.72,depthWrite:false
  })));
  lines.name='CPK-WIL-A 110 kV';
  root.add(lines);
}

// Esri World Imagery, 174.7419,-41.3121 .. 174.7463,-41.3102.
// Metres east/south of OSM 172485632. WellingtonNZ's Brooklyn Wind Turbine
// accessibility guide identifies the summit kiosk, signs and portable toilets.
// Small fittings are illustrative. Keep the open ridge free of invented decks.
function brooklynLookout({root,toWorld,yardSurface,lotBeds,displayModels,park}){
  const p=toWorld(-2520.72,2773.68),site=new T.Group();
  site.name='Brooklyn · Hawkins Hill lookout';
  site.position.set(p.x,yardSurface(p.x,p.z),p.z);
  site.rotation.y=-.0225; // true north to national AEQD at the summit
  site.material=asset('mat:brooklyn-site',()=>new T.MeshStandardMaterial({
    vertexColors:true,roughness:.93,side:T.DoubleSide
  }));
  // Eastward cross sections [east, north edge, south edge]. The main parking
  // apron is on the south side of the road, separate from the hairpin pull-off.
  const lot=[[-154,15,22],[-153,13,28],[-150,12,36],[-146,13,41],
    [-142,14,42],[-135,16,41],[-129,18,40],[-128,18.3,35],
    [-118,22,32],[-112,25,31],[-108,28,31]];
  const bend=[[-92,36,39],[-84,41,45],[-73,44,53],[-64,45,57],
    [-60,45,57],[-54,43,54],[-47,40,48],[-40,35,42],[-33,32,35]];
  const concrete=0xc6bfaa,seal=0x727376;
  const lawn=[[-47,21,36],[-37,14,34],[-20,2,28],[-4,-4,21],[5,-10,7]];
  function inside(rows,x,z){
    for(let i=1;i<rows.length;i++){
      const [a,b,c]=rows[i-1],[d,e,f]=rows[i];
      if(x<a||x>d)continue;
      const t=(x-a)/(d-a);
      return z>=b+(e-b)*t-1&&z<=c+(f-c)*t+1;
    }
    return false;
  }
  const clear=(x,z)=>inside(lot,x,z)||inside(bend,x,z)||inside(lawn,x,z)||
    Math.hypot(x,z)<6||(x>-48&&x<-34&&z>17&&z<42);
  function paint(strip){
    function ribbon(rows,color){
      for(let i=1;i<rows.length;i++){
        const [a,b,c]=rows[i-1],[d,e,f]=rows[i];
        strip(-1,1,0,1,color,0,(u,t)=>{
          const north=b+(e-b)*t,south=c+(f-c)*t;
          return [a+(d-a)*t,north+(south-north)*(.5-.5*u)];
        });
      }
    }
    ribbon(lot,seal);ribbon(bend,seal);
    // The summit walk widens into two round pads. Use a single continuous
    // outline to keep joints coplanar without overlapping concrete faces.
    ribbon([[-46,20,22],[-45,18,25],[-42,16.6,26],[-40,16.5,25],
      [-38,17.3,23.7],[-36.5,17.8,21],[-20,8.5,11.7],
      [-4,0,3],[-3,-2.5,3.4],[-1,-4.4,4.4],[1,-4.4,4.4],
      [3,-3.3,3.3],[4.4,-1,1]],concrete);
    ribbon([[-49,38,42],[-46,34,41],[-44,30,39],[-43,25.67,38],[-42,26,37],
      [-40,25,32],[-39.5,24.675,28]],concrete);
    ribbon([[-42,37,39],[-38,29,38],[-36,24,33],[-33,25,26]],0x93918a);
    ribbon([[-22,-1,1],[-20,2,8.5],[-19,3,7.94],[-17,6,6.8]],concrete);
    // Pale painted separator at the vehicle entrance.
    strip(0,1,0,1,0xe7e3cf,.018,(u,v)=>[-132+14*u,19.5+6*u+.22*v]);
  }
  // The shared Sanctuary Fenceline trail already owns tyre contact here.
  // Pin its neighbours to the same profile instead of paving the raw ridge.
  function sample(x,z,vertex){
    const h=yardSurface(x,z,vertex);
    if(!park||vertex.fixed||x<p.x-54||x>p.x-12)return h;
    let y=park.height(x,z,null,h);
    if(y==null){
      // Continue the last riding surface across the verge for one grid cell.
      // A raw DEM sample here can be well below the trail's vertical skirt.
      const edge=park.nearest(x,z,4,h,'1217.0');
      if(!edge)return h;
      const t=Math.min(1,Math.max(0,(edge.distance-edge.trail.width*.5-.85)/1.45));
      y=edge.y+(h-edge.y)*t*t*(3-2*t);
    }
    if(Math.abs(y-h)>1.25)return h;
    vertex.fixed=true;
    return y;
  }
  const yard=wellingtonGradedLot(site,sample,{name:'Hawkins Hill · parking and summit walk',paint,clear},lotBeds,true);
  const bed=lotBeds[lotBeds.length-1];
  bed.clearLamp=bed.clearTree;
  // Tint only the overlapping section. Keep the original trail triangles,
  // including their buried skirts, so crossing a streaming seam stays smooth.
  bed.finishTrail=(tile)=>{
    if(tile.x0>p.x||tile.x0+160<p.x-56||tile.z0>p.z+45||tile.z0+160<p.z-6)return;
    const {pos,color,index,routes}=tile.soil;
    for(const {id,start,count} of routes){
      if(id!=='1217.0')continue;
      for(let i=start;i<start+count;i++){
        const k=3*index[i],dx=tile.x0+pos[k]-p.x,dz=tile.z0+pos[k+2]-p.z;
        if(dx< -51||dx> -14||dz< -3||dz>42)continue;
        color[k]=.62;color[k+1]=.57;color[k+2]=.44;
      }
    }
  };
  // Fine aggregate breaks up the large unmarked parking surface.
  if(typeof gravelSurfaceTexture==='function'){
    const pos=yard.geometry.attributes.position,uv=[];
    for(let i=0;i<pos.count;i++)uv.push(pos.getX(i)/4,pos.getZ(i)/4);
    yard.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    yard.material[0]=asset('mat:brooklyn-gravel',()=>{
      const mat=yard.material[0].clone();
      mat.map=asset('tex:gravel',gravelSurfaceTexture);
      mat.color.setScalar(1.15);
      return mat;
    });
  }
  const grade=site.yardGrade,parts=[],unit=new T.BoxGeometry();
  const wood=0x87694a,post=0x584b3b,green=0x174c45,cream=0xeee8cf;
  const box=(x,y,z,w,h,d,color,yaw=0,pitch=0)=>parts.push([unit,color,xform(x,y,z,pitch,yaw,0,w,h,d)]);
  function label(text,x,y,z,w,h,paint=green,yaw=0){
    if(typeof document!=='undefined')wellingtonShopSign(site,{text,x,y,z,w,h,paint,yaw,ink:cream});
  }
  // Individually sunk posts follow the outside curve. Leave the throat clear.
  function posts(points,spacing){
    for(let i=1;i<points.length;i++){
      const [a,b]=points[i-1],[c,d]=points[i],n=Math.ceil(Math.hypot(c-a,d-b)/spacing);
      for(let j=0;j<n;j++){
        const x=a+(c-a)*j/n,z=b+(d-b)*j/n,y=grade(x,z);
        box(x,y+.25,z,.17,1.03,.17,post);
        box(x,y+.65,z,.18,.085,.18,cream);
      }
    }
  }
  posts([[-153,23],[-150,35],[-145,40],[-141,41],[-130,39.5]],2.65);
  posts([[-73,52],[-64,56],[-60,56],[-53,52]],3);
  // Low timber seating faces the harbour, leaving the centre of the pad open.
  function bench(x,z,yaw){
    const y=grade(x,z),c=Math.cos(yaw),s=Math.sin(yaw);
    const at=(u,v,h,w,d,t,col)=>box(x+c*u+s*v,y+h,z-s*u+c*v,w,t,d,col,yaw);
    for(const u of [-.76,.76]){
      at(u,0,.1,.115,.42,.65,post);
      at(u,-.22,.56,.105,.09,.7,post);
    }
    for(let i=-1;i<=1;i++)at(0,.15*i,.47,2.04,.136,.075,wood);
    for(const h of [.68,.85])at(0,-.22,h,2.04,.075,.14,wood);
  }
  bench(-44,21,1.48);bench(-39,22.5,2.6);
  // Roofed interpretation panel with a relief map and a separate trail sign.
  const x=-41.5,z=17.8,y=grade(x,z);
  for(const u of [-1.26,1.26])box(x+u,y+.94,z,.16,2.65,.18,post);
  box(x,y+1.31,z,2.56,1.53,.14,wood);
  box(x,y+1.23,z+.08,2.31,1.05,.04,cream);
  box(x,y+1.22,z+.109,1.36,.93,.025,0x80a696);
  for(let i=0;i<6;i++)box(x+.89,y+1.58-.12*i,z+.11,.38,.042,.02,green);
  for(let i=0;i<9;i++)box(x-.55+i*.13,y+1.2+.23*Math.sin(i*.82),z+.13,.15,.055,.016,cream);
  box(x,y+2.23,z,3.15,.14,1.23,green,0,-.13);
  label('BROOKLYN WIND TURBINE',x,y+1.92,z+.09,2.28,.25);
  for(const [a,b,text,w,angle] of [[-51,43,'Wind turbine  →',1.8,0],[-120,30,'P',.64,Math.PI],[-21,3,'Windmill  →',1.42,0]]){
    const h=grade(a,b);
    box(a,h+.75,b,.115,2.26,.115,post);
    const size=text==='P'?.64:.32;
    box(a,h+1.62,b,w+.06,size+.06,.13,green);
    label(text,a,h+1.62,b+.07*Math.cos(angle),w,size,text==='P'?0x225585:green,angle);
  }
  for(const a of [-150,-148.55]){
    const b=18,h=grade(a,b);
    box(a,h+.02,b,1.35,.38,1.39,post);
    box(a,h+1.18,b,1.22,2.14,1.28,0x286761);
    box(a,h+1.14,b+.65,.99,1.9,.055,0x40877f);
    box(a,h+2.3,b,1.33,.16,1.38,cream);
    box(a+.35,h+1.1,b+.71,.09,.25,.07,post);
    label('WC',a,h+1.75,b+.69,.4,.21);
  }
  const fittings=new T.Mesh(mergeGeo(parts),site.material);
  unit.dispose();
  fittings.name='Brooklyn · visitor facilities';
  fittings.castShadow=fittings.receiveShadow=true;
  site.add(fittings);
  if(displayModels)wellingtonDisplayCars(site,displayModels,RallyRuntime.bakeTrafficModel,
    [['fit14',.2,-149,27,88],['crv',.71,-133,37,-8],['gti7',.39,-60,53,64]],[-119,31]);
  root.add(site);
}

// Brooklyn Wind Turbine, OSM node 172485632 in Wellington local UTM.
// Meridian Energy: 44 m hub, 20.8 m blades. Local +Z faces the prevailing NW wind.
function brooklynWindTurbine({root,toWorld,terrain}){
  const p=toWorld(-2520.72,2773.68);
  const white=0xf3f5f3,trim=0xc1cacc,dark=0x42535b;
  const material=asset('mat:brooklyn-wind',()=>new T.MeshStandardMaterial({
    vertexColors:true,roughness:.61,metalness:.09,side:T.DoubleSide
  }));
  const fixed=asset('geo:brooklyn-tower',()=>{
    const parts=[];
    const put=(g,color,...args)=>parts.push([g,color,xform(...args)]);
    const tube=(top,bottom,h,y,color)=>put(new T.CylinderGeometry(top,bottom,h,40),color,0,y,0);
    tube(3.65,4,3,-1.27,0x999994);
    tube(2.25,2.35,.42,.37,0xc4c3b9);
    tube(1.02,1.89,43.5,22.25,white);
    tube(1.94,1.94,.16,.65,trim);
    tube(1.49,1.49,.075,22,trim);
    tube(1.13,1.13,.39,42.65,dark);
    for(let i=0;i<28;i++){
      const a=i*Math.PI/14;
      put(new T.CylinderGeometry(.055,.055,.13,6),dark,2.04*Math.sin(a),.64,2.04*Math.cos(a));
    }
    // Recessed service door, threshold, louvres and handrail.
    const box=(x,y,z,w,h,d,c)=>put(new T.BoxGeometry(w,h,d),c,x,y,z);
    box(0,1.84,-1.83,1.15,2.48,.16,dark);
    box(0,1.84,-1.92,1.03,2.36,.05,trim);
    box(.35,1.74,-1.97,.18,.05,.07,dark);
    for(let i=0;i<6;i++)box(0,1+i*.075,-1.96,.65,.034,.04,dark);
    for(let i=0;i<3;i++)box(0,.29+i*.12,-3+i*.32,1.44,.12,.33,trim);
    for(const x of [-.68,.68]){
      for(const z of [-3.12,-2.24])box(x,1,z,.052,1.36,.052,dark);
      box(x,1.68,-2.68,.06,.06,.94,dark);
    }
    // Rounded direct-drive nacelle with a stepped generator housing.
    put(new T.SphereGeometry(1,36,20),white,0,44,-.55,0,0,0,1.87,1.95,3.36);
    for(const [z,r,d,c] of [[1.4,1.81,.86,trim],[1.84,1.77,.25,white],[2,1.49,.15,dark]])
      put(new T.CylinderGeometry(r,r,d,40),c,0,44,z,Math.PI/2);
    box(0,46.1,-1.25,.06,1.14,.06,dark);
    box(0,46.65,-1.25,.8,.05,.05,trim);
    const geo=mergeGeo(parts);
    for(const [g] of parts)g.dispose();
    return geo;
  });
  const moving=asset('geo:brooklyn-rotor',()=>{
    // Radius, chord, thickness, twist (degrees), sweep, upwind deflection.
    const sections=[[1.2,1.02,1.02,30,0,0],[2.5,1.1,.95,24,0,0],
      [4.6,1.93,.64,18,.28,.03],[6.2,2.05,.48,13,.32,.06],
      [10,1.62,.32,8,.21,.14],[15,1.13,.21,4,.07,.28],
      [19.8,.67,.12,2,-.08,.51],[21.65,.36,.08,1,-.17,.73],[22,.07,.04,0,-.22,1.05]];
    const vertices=[],indices=[],n=20;
    sections.forEach(([r,chord,thick,twist,sweep,bend],i)=>{
      const a=twist*Math.PI/180;
      for(let j=0;j<n;j++){
        const t=j*2*Math.PI/n,u=Math.cos(t)*.5*chord,v=Math.sin(t)*.5*thick*(1-.38*Math.cos(t));
        vertices.push(sweep+u*Math.cos(a)-v*Math.sin(a),r,bend+u*Math.sin(a)+v*Math.cos(a));
        const k=i*n+j,l=i*n+(j+1)%n;
        if(i)indices.push(k-n,k,l,l,l-n,k-n);
      }
    });
    const blade=new T.BufferGeometry();
    blade.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    blade.setIndex(indices);blade.computeVertexNormals();
    const nose=new T.SphereGeometry(1,36,20);
    const parts=[[nose,white,xform(0,0,.27,0,0,0,1.46,1.46,1.93)]];
    for(let i=0;i<3;i++)parts.push([blade,white,xform(0,0,0,0,0,i*2*Math.PI/3)]);
    const geo=mergeGeo(parts);
    blade.dispose();nose.dispose();
    return geo;
  });
  const tower=new T.Mesh(fixed,material),rotor=new T.Mesh(moving,material);
  tower.name='Brooklyn Wind Turbine';
  tower.position.set(p.x,terrain(p.x,p.z),p.z);
  tower.rotation.y=-.75*Math.PI+(p.yaw||0);
  tower.castShadow=tower.receiveShadow=true;
  rotor.name='Brooklyn · 44 m rotor';
  rotor.position.set(0,44,2.72);
  rotor.castShadow=true;
  rotor.onBeforeRender=()=>{
    // 12 rpm. The free-roam clock holds the blades still in paused photos.
    rotor.rotation.z=.32-(game.race?.signalTime||0)*Math.PI*.4;
    rotor.updateMatrixWorld(true);
  };
  tower.add(rotor);
  root.add(tower);
}

function buildWellingtonLandmarks(options){
  if(options?.campus&&options.toWorld&&options.terrain){
    wellingtonGrid(options);
    brooklynWindTurbine(options);
    if(options.yardSurface&&options.lotBeds)brooklynLookout({...options,park:game.track.park});
  }
  if(options?.campus&&options.yardSurface&&options.lotBeds)buildKaroriGarden(options);
  if(options?.campus){
    buildWellingtonCampus(options);
    buildKaroriCollege(options);
  }
  for(const landmark of WELLINGTON_LANDMARKS.concat(options?.shops||[],options?.campus?WELLINGTON_MARAE.concat(WELLINGTON_KELBURN):[])){
    const point=options?.toWorld?options.toWorld(landmark.x,landmark.z):{x:landmark.x,z:landmark.z,yaw:0};
    const yaw=T.MathUtils.degToRad(landmark.yaw??0)+(point.yaw||0);
    // Sample the entrance where the bare-earth model dips below the building.
    const dx=options?.landmarkTerrain?landmark.entranceX??0:0;
    const dz=options?.landmarkTerrain?landmark.entranceZ??0:0;
    const terrain=landmark.datumY??(options?.terrain?options.terrain(point.x+Math.cos(yaw)*dx+Math.sin(yaw)*dz,point.z-Math.sin(yaw)*dx+Math.cos(yaw)*dz):
      CITY_API.wellington.terrain(landmark.x,landmark.z));
    const geometry=asset((options?.landmarkTerrain?'geo:nz:wellington:':'geo:wellington:')+landmark.n,()=>{
      const parts=[];
      const add=(geo,color,x=0,y=0,z=0)=>{parts.push([geo,color,xform(x,y,z)])};
      const box=(x,y,z,w,h,d,color)=>add(new T.BoxGeometry(w,h,d),color,x,y,z);
      landmark.model(add,box);
      if(landmark.model!==wellingtonLambtonStation)options?.landmarkTerrain?.support(parts,point.x,point.z,terrain,yaw);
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
    if(typeof document!=='undefined'){
      if(landmark.model===wellingtonTePapa)wellingtonTePapaPoster(mesh);
      for(const sign of landmark.signs||[])wellingtonShopSign(mesh,sign);
    }
    if(landmark.bed&&options.lotBeds)options.lotBeds.push(landmark.bed(mesh));
    const surface=options.yardSurface??((x,z)=>options.terrain?.(x,z)??terrain);
    if(landmark.pavement){
      const name=landmark.pavement===wellingtonBankPaving?'Old Bank footpath':landmark.n+' footpath';
      const walk=wellingtonGradedLot(mesh,surface,{name,paint:landmark.pavement,clear:landmark.clearTree},options.lotBeds,false);
      const pos=walk.geometry.attributes.position,uv=[];
      for(let i=0;i<pos.count;i++)uv.push(pos.getX(i)/1.2,pos.getZ(i)/1.2);
      walk.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      if(typeof document!=='undefined')walk.material=asset('mat:wellington:brick-walk',()=>{
        const tile=document.createElement('canvas');
        tile.width=tile.height=256;
        const ctx=tile.getContext('2d');
        ctx.fillStyle='#afa99f';ctx.fillRect(0,0,256,256);
        for(let j=0;j<12;j++)for(let i=-1;i<6;i++){
          ctx.fillStyle=['#f5f3ef','#eeeae7','#e7e4e0','#fcf8f6'][(i+6+j*3+i*j)%4];
          ctx.fillRect((i+(j%2)*.5)*256/6,j*256/12,41,20);
        }
        const map=new T.CanvasTexture(tile);
        map.wrapS=map.wrapT=T.RepeatWrapping;
        map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
        return new T.MeshStandardMaterial({map,vertexColors:true,side:T.DoubleSide,roughness:1});
      });
    }
    if(landmark.lot){
      const sample=landmark.lot.flat?()=>terrain+.004:surface;
      wellingtonGradedLot(mesh,sample,landmark.lot,options.lotBeds,true);
      landmark.lot.furnish?.(mesh);
    }
    if(landmark.model===wellingtonBMW||landmark.showroom){
      if(!landmark.showroom&&typeof document!=='undefined')wellingtonDealerSigns(mesh);
      const glass=asset('mat:dealer:glass',()=>new T.MeshStandardMaterial({
        color:0x618499,roughness:.14,metalness:.4,transparent:true,opacity:.26,depthWrite:false,side:T.DoubleSide
      }));
      const panes=landmark.showroom?.panes??[{w:48.3,h:3.97,position:[.55,2.24,21.18],angle:0}];
      for(const {w,h,position,angle} of panes){
        const geo=asset('geo:dealer:pane:'+w+':'+h,()=>new T.PlaneGeometry(w,h));
        const pane=new T.Mesh(geo,glass);
        pane.position.set(...position);
        pane.rotation.y=angle;
        mesh.add(pane);
      }
    }
    if(landmark.deckCars)mesh.yardGrade=()=>5.6;
    const stock=landmark.lot?.cars??landmark.deckCars;
    if(stock&&options.displayModels)
      wellingtonDisplayCars(mesh,options.displayModels,RallyRuntime.bakeTrafficModel,stock(mesh.yardGrade),landmark.lot?.carOrigin);
    (options?.root??game.stageGroup).add(mesh);
    if(landmark.model===wellingtonCableCar&&options?.toWorld&&options.terrain&&options.root&&
       options.shops?.some(s=>s.model===wellingtonLambtonStation))wellingtonFunicular(options,mesh,material);
  }
}
