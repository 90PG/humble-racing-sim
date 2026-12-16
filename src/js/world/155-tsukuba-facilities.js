// 主直线与内场设施。局部坐标为右、上、前，各结构按所在路段的切向放置。
function tsukubaFacilities(kit){
  const {zone,frame,sign,gate}=kit;
  const white=0xe5e6df,steel=0x667178,navy=0x112f76,glass=0x365164;
  zone('Control line');
  const {point:p,block}=frame(0);
  for(const x of [-11.3,8.1]){
    block(x,2.7,0,.46,5.8,.52,white);
    block(x,.45,0,.8,.96,.9,0x999b99);
    block(x,4.96,0,.86,.24,1.15,steel);
  }
  block(-1.6,5.82,0,20.84,1.33,.96,navy);
  block(-1.6,5.1,0,20.9,.13,1.16,steel);
  block(-1.6,6.53,0,21.05,.1,1.08,white);
  const sections=[['TC','#10378b'],['course','#ce2923'],['grid','#edece7','#181b20'],
    ['course','#ce2923'],['TC','#10378b']];
  for(const face of [1,-1]){
    for(let i=0;i<5;i++){
      const a=-1.6+(i-2.5)*4.16*face,b=a+4.16*face;
      sign(p(a,5.17,-face*.49),p(b,5.17,-face*.49),1.3,...sections[i]);
    }
  }
  block(0,4.73,0,2.55,.69,.59,0x181d22);
  for(let i=-2;i<=2;i++){
    block(i*.47,4.73,-.32,.37,.43,.09,0x090c11);
    block(i*.47,4.74,-.38,.24,.26,.048,0x651e1c);
  }
  gate(0,[[-8.7,5,-.58,12.1,6.6,.58],[-1.3,4.36,-.35,1.3,5.06,.35],
    [11,0,-.3,11.6,5.1,.3],[-8.4,0,-.3,-7.8,5.1,.3]]);

  // 控制塔：下层通道、连续转角玻璃、蓝色塔冠和靠维修道的竖式计分牌。
  zone('Control tower');
  const tower=frame(0,21.9),b=tower.block,q=tower.point;
  b(0,1.65,0,8.7,4.2,10.8,white);
  b(-1.15,2,0,6.62,3.52,9.32,glass);
  for(const level of [4,8.1,12.15]){
    b(0,level,0,9.26,.5,11.14,white);
    b(0,level+.87,0,8.69,1.46,10.75,white);
    tower.light(0,level+2.76,0,8.38,2.35,10.47,glass);
    for(let i=-2;i<=2;i++){
      for(const side of [-1,1]){
        b(i*2.075,level+2.76,side*5.245,.095,2.4,.09,white);
        b(side*4.21,level+2.76,i*2.26,.09,2.4,.095,white);
      }
    }
  }
  for(const side of [-1,1]){
    b(0,16.83,side*5.5,9.18,1.64,.22,navy);
    sign(q(-4.56*side,16,-5.63*side),q(4.56*side,16,-5.63*side),1.61,'TC');
    b(side*4.5,16.83,0,.22,1.64,11,navy);
    sign(q(-4.63*side,16,5.45*side),q(-4.63*side,16,-5.45*side),1.61,'TC');
  }
  b(0,17.7,0,9.4,.16,11.4,white);
  for(const [x,z,h] of [[-3,-3,2.5],[1,4,3.6],[.5,1,5.5],[3,-2,2.9]]){
    b(x,17.8+h*.5,z,.078,h,.078,steel);b(x,17.8+h*.8,z,.95,.07,.09,steel);
  }
  const board=frame(21,10.1),score=board.block,f=board.point;
  score(0,3,0,.87,6.7,.92,white);
  score(0,10.16,0,3.64,8.15,.72,white);
  for(const side of [-1,1]){
    score(0,9.88,side*.4,3.46,7.46,.12,0x101b21);
    sign(f(-1.68*side,13.63,-.48*side),f(1.68*side,13.63,-.48*side),.6,'YAMAHA','#eeeae3','#a52e26');
    sign(f(-1.68*side,12.62,-.48*side),f(1.68*side,12.62,-.48*side),.99,'position','#101b21','#fa8f38');
    for(let i=0;i<9;i++){
      score(0,6.56+i*.67,side*.478,3.17,.58,.04,0x1a272f);
      score(-side*1.38,6.56+i*.67,side*.51,.18,.22,.05,0xb6b4a5);
    }
  }
  tsukubaPits(kit);
  tsukubaStands(kit);
  tsukubaBridge(kit);
  tsukubaBoards(kit);
}

function tsukubaPits({zone,frame,sign,low}){
  const white=0xe9e7db,steel=0x88908f;
  zone('Pit garages');
  for(const [start,count] of [[-57,9],[13,17]]){
    for(let i=0;i<count;i++){
      const m=start+5.6*i;
      const {point:p,block:b,light}=frame(m,21.8);
      b(0,-.32,0,10,.77,5.65,0x8a8983);
      b(3.6,1.76,0,2,3.65,5.67,0x393c3c);
      b(2.56,1.65,0,.09,3.12,4.65,i%5===2?steel:0x20292d);
      b(0,3.66,0,10.8,.32,5.67,white);
      b(0,3.94,0,10.6,.25,5.66,start>0?0x609891:0xbac5c2);
      for(const x of [-4.4,4.2]){
        b(x,1.66,-2.65,.24,3.97,.26,white);
        b(x,4.55,-2.65,.06,1.17,.06,steel);
        b(x,5.1,0,.05,.07,5.74,steel);
        b(x,4.53,0,.053,.06,5.74,steel);
      }
      b(-5.3,3.32,0,.26,.74,5.65,white);
      light(-3.4,3.19,0,.18,.085,3.5,0xf6efda,true);
      sign(p(-5.445,2.96,2.79),p(-5.445,2.96,-2.79),.72,i%2?'BRIDGESTONE':'BATTLAX',
        i%2?'#e6e3d7':'#191e21',i%2?'#232732':'#eeede7');
      if(!low){
        b(-4.56,2.7,-2.62,.1,.46,.59,0x22427b);
        sign(p(-4.62,2.48,-2.36),p(-4.62,2.48,-2.88),.43,String(i+(start>0?10:1)));
        if(i%3===1){
          b(-4.32,5.48,0,.05,3.14,.05,steel);
          b(-4.31,6.03,.47,.055,1.85,.91,i%2?0xaf2923:0x22427b);
        }
        if(i%4===1)for(let j=0;j<3;j++)b(-2.5,.53,j*.6-1.4,.7,.92,.46,0x29343a);
      }
    }
  }
  const {point:p,block:b}=frame(9.4,20.5);
  b(0,4.02,0,11.2,.48,7.2,white);
  b(0,5.29,0,11,2.22,7,0x425a69);
  b(0,6.72,0,11.5,.7,7.6,white);
  for(let i=-3;i<=3;i++)b(-5.52,5.28,i*1.06,.13,2.32,.09,steel);
  b(-5.66,3.96,0,.16,.88,7.25,0x242d37);
  sign(p(-5.75,3.56,3.55),p(-5.75,3.56,-3.55),.8,'MAZDA SPIRIT RACING','#242d37');
  for(const [m,d,len] of [[-70,33,16],[123,21,18],[145,22,22],[-7,49,27]]){
    const {block}=frame(m,d);
    block(0,1.7,0,8,4.7,len,0xc9cac2);
    block(0,4.2,0,8.65,.38,len+.45,0x698784);
    block(-4.05,2.4,0,.15,1.1,len-.6,0x53616a);
  }
}

function tsukubaStands({zone,frame,beam,low}){
  const steel=0xced1ca,roof=0xe3e3db;
  const colors=[0x25313b,0x5c798a,0x962e26,0xc5bda1,0x353943,0x193c73];
  const rng=mulberry32(1970);
  function stand(name,m,d,length,rows,covered,number){
    zone(name);
    const side=Math.sign(d),{point:p,block:b}=frame(m,d);
    const top=1.4+rows*.49,depth=rows*.9;
    b(side*depth/2,.08,0,depth+1,.52,length,0x95938c);
    for(let j=0;j<rows;j++){
      const x=side*j*.9,h=1.33+j*.49;
      b(x,h-.19,0,.93,.36,length,0xbfc3bc);
      b(x,h+.08,0,.45,.13,length-.25,j%3===1?0x6588a0:0x527591);
      if(!low)for(let i=-length/2+.65;i<length/2;i+=.74){
        if(Math.abs(i)<1||rng()>.32)continue;
        b(x,h+.43,i,.3,.57,.41,colors[Math.floor(rng()*colors.length)]);
        b(x,h+.86,i,.24,.28,.23,rng()>.55?0xaf8970:0x383633);
      }
    }
    b(-side*.58,2.25,0,.057,.064,length,steel);
    b(side*depth,top+.8,0,.07,.075,length,steel);
    for(let i=0;i<=number;i++){
      const z=length*(i/number-.5);
      b(-side*.58,1.19,z,.09,2.25,.09,steel);
      b(side*depth,(top+.8)/2,z,.16,top+.8,.16,steel);
      beam(p(0,1.04,z),p(side*depth,top-.53,z),.22,.18,steel);
      if(!covered)continue;
      b(side*(depth-.1),(top+2.28)/2,z,.21,top+2.42,.21,steel);
      b(side*1.1,(top+3.5)/2,z,.122,top+3.65,.122,steel);
      beam(p(-side*1.8,top+3.75,z),p(side*(depth+.7),top+2.34,z),.14,.15,steel);
      beam(p(side*(depth-.1),top+1.2,z),p(side*2,top+3.18,z),.12,.11,steel);
    }
    if(covered){
      const tilt=-side*Math.atan(1.4/(depth+2.5));
      b(side*(depth-1.1)/2,top+3.18,0,depth+2.91,.17,length+.5,roof,tilt);
      b(-side*1.91,top+3.82,0,.14,.28,length+.5,0x3c5c7b);
      for(let z=-length*.4;z<length*.48;z+=6.3)b(-side*1.9,top+3.53,z,.4,.27,.6,0x414649);
    }
  }
  stand('Main grandstand',4,-14.6,39,11,true,6);
  stand('Home straight bleachers',67,-15.3,50,7,true,8);
  for(const m of [628,640,652])stand('First hairpin bleachers',m,18.8,18,5,false,4);
  for(const m of [811,827,843])stand('Dunlop bleachers',m,-16.3,16,5,false,4);
  for(const m of [1792,1811,1830])stand('Final corner bleachers',m,-30.5,19,5,false,4);
}

function tsukubaBridge({zone,frame,quad,sign,curvedSign,gate,low}){
  zone('Dunlop bridge');
  const m=870,{point:p,block}=frame(m);
  const black=0x242629,rubber=0x303134;
  const arc=(angle,r,z)=>p(Math.sin(angle)*r,Math.cos(angle)*r-6.25,z);
  const n=low?32:64,span=.858;
  const labelLimit=Math.floor(.51*n/(2*span))*2*span/n;
  const badgeStart=Math.round(.56*n/(2*span))*2*span/n;
  const badgeEnd=Math.round(.77*n/(2*span))*2*span/n;
  // 圆环有独立的内缘、胎面和两侧壁，正反两面各沿圆弧展开字样。
  for(let i=0;i<n;i++){
    const a=(2*i/n-1)*span,b=(2*(i+1)/n-1)*span;
    for(const side of [1,-1]){
      const z=-side*1.45;
      quad(arc(a,12.78,z),arc(b,12.78,z),arc(b,15.67,z),arc(a,15.67,z),black,'bridge');
      if(Math.abs((a+b)*.5)<labelLimit){
        const fraction=t=>clamp(.5+t*side/(2*labelLimit),0,1);
        curvedSign(arc(a,13.08,z*1.01),arc(b,13.08,z*1.01),arc(b,15.38,z*1.01),arc(a,15.38,z*1.01),
          fraction(a),fraction(b),'DUNLOP','#242629','#f4f4eb');
      }
      for(const bank of [-1,1]){
        const angle=bank*(a+b)*.5;
        if(angle<badgeStart||angle>badgeEnd)continue;
        const fraction=t=>clamp(.5+(t-bank*(badgeStart+badgeEnd)*.5)*side/(badgeEnd-badgeStart),0,1);
        curvedSign(arc(a,13.17,z*1.01),arc(b,13.17,z*1.01),arc(b,15.28,z*1.01),arc(a,15.28,z*1.01),
          fraction(a),fraction(b),'D','#ffd134','#ae2117');
      }
    }
    quad(arc(a,12.78,-1.45),arc(a,12.78,1.45),arc(b,12.78,1.45),arc(b,12.78,-1.45),i%3?rubber:black,'bridge');
    quad(arc(a,15.67,-1.45),arc(a,15.67,1.45),arc(b,15.67,1.45),arc(b,15.67,-1.45),i%2?rubber:black,'bridge');
  }
  for(const side of [-1,1]){
    const x=10.64*side;
    block(x,1.32,0,2.62,4.97,2.83,0xddded8);
    block(x,3.72,0,2.95,.42,3.08,black);
    block(x,.41,0,3.09,1.27,3.25,0x303335);
    for(const dir of [-1,1])sign(p(x-1.3*dir,1.15,-1.43*dir),p(x+1.3*dir,1.15,-1.43*dir),1.8,'D','#ffd134','#b9221c');
  }
  gate(m,[[-12,0,-1.6,-9,5.5,1.6],[9,0,-1.6,12,5.5,1.6],
    [-9,4,-1.45,-5.5,9,1.45],[5.5,4,-1.45,9,9,1.45],[-5.5,5.7,-1.45,5.5,9.45,1.45]]);
}

function tsukubaBoards({zone,frame,sign,low}){
  zone('Circuit boards');
  const boards=[
    [216,-23,18,'BRIDGESTONE','#e2e1dd','#2e3235'],[237,-23,17,'POTENZA','#171e23','#e9e9e1'],
    [262,-21,15,'BATTLAX','#191d22','#f1f1ea'],[299,-17.8,14,'TC'],
    [594,19.8,12,'NIPPO','#123978'],[612,20,12,'DUNLOP','#ffce25','#161b1b'],
    [820,-23,18,'DUNLOP','#ffce25','#171b19'],
    [1150,-16.7,20,'ADVAN','#15171b','#fbf8ef'],[1186,-20.8,18,'YOKOHAMA','#16191c','#edece4'],
    [1215,-21.3,17,'DUNLOP','#ffcc21','#151818'],[1261,-18.5,18,'TC'],
    [1750,-24,22,'POTENZA','#1f2324'],[1771,-32.5,20,'BRIDGESTONE','#e6e6df','#1c2131'],
    [1862,-18.6,23,'WAKO’S','#183d87'],[1884,-17.7,20,'NGK','#b81c1e'],
  ];
  for(const [m,d,len,word,bg,fg] of boards){
    const {point:p,block:b}=frame(m,d);
    b(0,5.48,0,.22,3.64,len,0x535b60);
    for(const z of [-.43,0,.43])b(0,3.05,z*len,.23,7.89,.19,0x747c80);
    const side=Math.sign(d);
    sign(p(-side*.142,3.75,side*len/2),p(-side*.142,3.75,-side*len/2),3.5,word,bg,fg);
  }
  zone('Marshal posts');
  for(const [m,d] of [[148,-18],[211,-26],[328,-16],[567,15],[608,24],[795,-16],
    [985,15],[1170,-18],[1264,-19],[1655,-15],[1776,-31],[1922,-17]]){
    const {block:b}=frame(m,d);
    b(0,1.25,0,2.38,3.55,3.18,0xe3dfd3);
    b(0,3.75,0,2.38,1.54,3.18,0x486271);
    b(0,4.62,0,2.97,.24,3.77,0x5d878a);
    b(-Math.sign(d)*1.24,2.1,0,.16,.84,1.18,0xd57724);
    if(!low)for(const x of [-1.2,1.2])for(const z of [-1.57,1.57])b(x,3.71,z,.1,1.66,.11,0xe1dfd2);
  }
}

// 外围是关东平原的低矮林带、仓库和停车场。独立场地补齐相邻的椭圆跑道与水渠。
function tsukubaSurroundings(kit){
  const {road,frame,root,zone,low}=kit,rng=mulberry32(4101);
  zone('Floodlights');
  for(const [m,d] of [[-58,-16],[29,-16],[99,-16],[140,16],[212,-28],[343,-22],[406,17],
    [542,19],[606,22],[720,19],[802,-23],[867,-17],[982,-16],[1159,-22],
    [1240,-26],[1335,-17],[1527,-18],[1690,-19],[1782,-34],[1905,-21]]){
    const {block:b,light}=frame(m,d);
    b(0,6.4,0,.15,14,.15,0x596665);
    b(0,13.14,0,.12,.18,2.27,0x53615e);
    for(const side of [-1,1]){
      b(0,13.42,side*.71,.36,.52,.64,0x414e4e);
      light(-Math.sign(d)*.21,13.42,side*.71,.07,.41,.56,0xdad9c9,true);
    }
  }
  if(road)return;
  tsukubaInfield(kit);
  zone('Paddock');
  for(const [m,d] of [[-34,32],[42,32],[82,34],[754,32]]){
    const {block:b}=frame(m,d);
    for(let i=-6;i<=6;i++){
      if(rng()<.19)continue;
      const z=i*2.9;
      b(0,.54,z,4.44,.91,1.82,[0xcaccce,0x434e56,0xb1b7b6,0x9b4036][i&3]);
      b(.08,1.2,z,2.55,.6,1.62,0x415362);
      b(.08,1.55,z,2.4,.12,1.72,0xdfdfd9);
    }
  }
  zone('Perimeter');
  for(const [m,d,w,l,h] of [[-28,-51,10,31,4.2],[51,-48,14,45,4.6],[114,-42,10,28,5.4],
    [212,-64,14,40,5],[274,-32,12,28,5.8],[351,-34,10,38,4],[1585,42,12,33,5],
    [1680,-54,24,31,4.8],[1850,-81,14,41,5.2],[1911,-55,12,38,4.2]]){
    const {block:b}=frame(m,d);
    b(0,h/2-.8,0,w,h+1.6,l,0xb4b7ac);
    b(0,h+.17,0,w+.8,.37,l+.8,rng()<.5?0x588385:0x828d91);
    b(-Math.sign(d)*w*.51,h*.55,0,.22,.83,l*.9,0x47575f);
  }
  const trees=[];
  function grove(x,z,width,depth,count,minH){
    for(let i=0;i<(low?count*.5:count);i++){
      const px=x+width*(rng()-.5),pz=z+depth*(rng()-.5);
      if(nearestRaw(px,pz,1).distance<25)continue;
      trees.push([px,baseHeight(px,pz),pz,minH+rng()*5]);
    }
  }
  grove(-88,210,124,62,175,5);
  grove(-356,-68,115,210,94,5);
  grove(160,-254,510,85,130,6);
  grove(360,64,72,315,104,6);
  for(const z of [-425,412])grove(0,z,943,76,167,7);
  const geo=new T.IcosahedronGeometry(1,0);
  const forest=new T.InstancedMesh(geo,new T.MeshStandardMaterial({roughness:.97,flatShading:true}),trees.length*2);
  const color=new T.Color();
  for(const [i,[x,y,z,h]] of trees.entries()){
    const w=h*(.3+.2*rng());
    forest.setMatrixAt(2*i,xform(x,y+h*.53,z,0,rng()*5,0,w,h*.49,w));
    forest.setMatrixAt(2*i+1,xform(x-w*.41,y+h*.69,z-w*.29,0,rng()*5,0,w*.7,h*.37,w*.81));
    color.set(0x354e31).lerp(new T.Color(0x77824c),rng());
    forest.setColorAt(2*i,color);
    forest.setColorAt(2*i+1,color.multiplyScalar(1.13));
  }
  forest.name='Windbreaks';forest.receiveShadow=true;root.add(forest);
}
