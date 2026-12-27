// 《飞驰人生 3》五门 A3 · reference/blueprints/Audi-A3-Sportback-Rally/
import {a3Mesh,a3Roofline,a3SideGlass,a3Trim} from '../a3-rally-mesh.mjs';

const rally={
  a3rally:{
    mesh:a3Mesh,trimChart:a3Trim,roofline:a3Roofline,sideGlass:a3SideGlass,
    rimColor:0x252932,roofColor:0xf2f4f7,blackMirrors:true,blackWing:true,
    sill:.158,frontSill:.148,archLiners:true,paintRoughness:.4,
    body:[[-2.120,.524,.568],[-1.753,.985,.776],[1.72,.985,.702],[2.223,.501,.711]],
    cabin:[[.959,.744,-1.772,.912,.624,1.011],[1.426,.547,-1.317,.271,.558,1.336]],
    windscreen:[.976,.744,1.04,1.426],
    headCenter:[.645,.690,1.92998],frontIndicator:[.786,.698,1.78490],
    rearIndicator:[.784,.841,-1.85301],indicatorSize:[.058,.028]
  }
};

// 8Y PA drawings, mm from the axle midpoint. The donor's indexed vertices
// are shared by adjacent panels. Move both sides of each seam together.
function sportback(version,rimColor){
  const rs=version===2,sport=version!==0;
  const halfAxle=sport?1315.5:1317.5;
  const nose=halfAxle+[906,907,912][version],rear=halfAxle+[811,816,838][version];
  const width=rs?925.5:908;
  const {wing,scoop,roofRed,red,...shell}=a3Mesh;
  const mesh={...shell,xyz:shell.xyz.slice(),tail:shell.tail.slice(),
    glassNormals:{...shell.glassNormals,1:[.12,.87,.48],4:[-.12,.87,.48],44:[0,.89,.456]},
    glass:[...shell.glass,...scoop.slice(0,12)],metal:[],
    // Close the two side ducts and the rear quarter behind the wheel.
    paint:[...shell.paint,...shell.grille.slice(0,30),...red.slice(0,30),...shell.trim.slice(270,282)],
    grille:shell.grille.slice(30),
    // Wheel wells, underfloor, bonnet gap and hatch crease only.
    trim:[...shell.trim.slice(12,174),...shell.trim.slice(192,216),...shell.trim.slice(264,270)]};
  const xyz=mesh.xyz;
  // Source indices below identify the right half of the donor. Look up
  // opposite vertices by position rather than assuming an export order.
  const pairs=new Map();
  for(let i=0;i<xyz.length;i+=3){
    const [x,y,z]=xyz.slice(i,i+3);
    pairs.set([-x,y,z].join(),i);
  }
  function move(index,x,y,z){
    const i=index*3,j=pairs.get(shell.xyz.slice(i,i+3).join());
    if(j===undefined)throw Error("Missing mirrored A3 vertex "+index);
    xyz.splice(i,3,x,y,z);
    xyz.splice(j,3,-x,y,z);
  }
  // Round arch lips and tuck the sill under the doors. Only the RS front
  // wings grow wider. Allow full steering lock in the inner wheel boxes.
  for(let i=0;i<xyz.length;i+=3){
    const [x,y,z]=xyz.slice(i,i+3);
    if(x===535)move(i/3,425,y,z);

    if(x!==985)continue;
    const dz=Math.abs(z)-1318;
    if(Math.abs(dz)<=387&&y<=714){
      move(i/3,(z>0?width:908)-(y<200?20:0),y===714?695:y===647?630:y===514?489:y,
        Math.sign(z)*(halfAxle+dz*.96));
    }else move(i/3,(z>0?width:908)-(y<300?24:7),y,z);
  }
  // Production mirror glass is wider and shallower than the vertical
  // rally mirrors. The outer tips define the 1984 mm mirror span.
  move(412,810,956,470);move(413,820,1076,468);move(414,983,1042,471);
  move(418,992,973,475);move(420,920,1052,622);move(422,914,950,643);
  move(424,784,918,581);move(425,834,970,491);
  // The short roof return ends above the rear screen.
  const lip=xyz.length/3;
  xyz.push(553,1280,-1570,-553,1280,-1570,0,1305,-1644);
  mesh.roof=shell.roof.slice(12).concat(roofRed,
    23,lip,51,51,lip,lip+2,24,51,lip+1,51,lip+2,lip+1,
    23,30,lip,24,lip+1,31,lip,30,43,lip,43,lip+2,lip+1,43,31,lip+1,lip+2,43);
  move(88,850,850,861);move(86,870,742,1735);
  move(118,865,794,-1753);move(120,865,850,-1180);
  move(122,853,865,774);move(34,853,916,-1144);
  move(123,872,286,774);move(124,872,286,-295);
  move(128,877,788,-672);move(130,883,410,-389);
  move(140,884,761,-739);move(142,895,710,-979);move(143,897,719,-1039);
  move(146,893,426,-846);move(148,885,396,-490);move(150,891,425,-794);
  move(152,875,216,-461);move(154,rs?917:899,418,861);
  // Front elevation. The wider RS mask extends below the standard grille.
  move(162,374,722,2118);move(166,813,776,1655);
  move(168,825,555,1840);move(171,581,628,2025);
  move(174,702,564,1958);move(175,721,630,1925);
  move(183,372,709,2136);move(182,357,683,nose-43);
  move(170,rs?566:545,586,nose-54);
  move(186,rs?448:438,rs?278:363,nose-12);
  move(190,rs?377:355,rs?248:320,nose-7);
  move(187,486,rs?235:299,nose-8);
  move(180,width-9,548,1850);move(198,width-14,245,1862);
  move(178,809,520,1950);
  move(192,575,493,2100);move(194,sport?585:734,sport?500:442,sport?2095:2010);
  move(196,807,493,1962);move(200,837,322,1960);
  move(368,sport?556:630,sport?303:335,2113);move(370,787,260,2027);
  move(202,808,223,2012);move(204,474,rs?199:228,nose);
  move(206,736,rs?205:228,2104);move(208,width-32,181,1810);
  // Rear quarter, tailgate and lower valance. The stock diffuser occupies
  // the middle of the bumper, with painted corners out to each wheel.
  move(230,523,580,-rear);move(232,523,sport?467:438,-rear+4);
  move(234,853,564,-rear+181);move(236,882,759,-1820);
  move(238,866,222,-1822);move(240,846,257,-rear+184);
  move(242,sport?738:752,sport?282:342,-rear+109);
  move(325,521,224,-rear+32);move(328,727,234,-rear+117);
  mesh.grille.push(...red.slice(30));
  mesh.paint.push(...shell.trim.slice(312,318));
  // Fold the diffuser under the floor.
  move(326,518,207,-1867);
  mesh.trim.push(...shell.trim.slice(294,312));
  // Reflectors follow the rear corner bevel. Use a short horizontal strip
  // on A3 and upright inserts alongside the sport diffuser.
  for(const side of [-1,1]){
    const j=xyz.length/3;
    const points=sport?[[659,524],[756,532],[801,352],[782,358]]:
      [[475,554],[736,548],[774,523],[508,530]];
    for(const [x,y] of points)xyz.push(x*side,y,-rear-6+Math.max(0,x-523)*181/330);
    mesh.tail.push(...(side>0?[j,j+1,j+2,j,j+2,j+3]:[j+2,j+1,j,j+3,j+2,j]));
  }
  if(sport){
    const depth=rear+9;
    for(const side of [-1,1])for(const offset of rs?[500]:[490,600]){
      const cx=side*offset,cy=rs?296:279,rx=rs?112:48,ry=rs?71:48;
      const start=xyz.length/3;
      xyz.push(cx,cy,-depth+3);
      for(let i=0;i<16;i++){
        const a=i*Math.PI/8;
        for(const r of [1,.84])xyz.push(cx+rx*r*Math.cos(a),cy+ry*r*Math.sin(a),-depth);
        xyz.push(cx+rx*Math.cos(a),cy+ry*Math.sin(a),-depth+136);
        const u=start+1+i*3,v=start+1+(i+1)%16*3;
        mesh.trim.push(u,v,u+2,u+2,v,v+2);
        mesh.metal.push(u,u+1,v,v,u+1,v+1);
        mesh.grille.push(start,v+1,u+1);
      }
    }
  }
  const {trimChart,roofColor,blackWing,...shape}=rally.a3rally;
  return {...shape,mesh,rimColor,blackMirrors:rs,silverMirrors:version===1,
    sill:.161,frontSill:rs?.199:.228,
    body:[[-rear/1000,.523,.58],[-1.753,.908,.776],[1.72,width/1000,.702],[nose/1000,.474,.711]]};
}

export default {...rally,a3:sportback(0,0xb4bbc2),s3:sportback(1,0x72767e),rs3:sportback(2,0x303338)};
