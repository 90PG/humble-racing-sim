// Course 2000 的路肩、缓冲带、护墙和防护网，共用同一组横断面。
function tsukubaCourse(kit){
  const {road,at,frame,quad,zone,beam,sign,rail,low}=kit;
  const white=0xeeeae0,green=0x278e72,stone=0xada18c,red=0xc72d29;
  function ribbon(a,b,d1,d2,color,h=.02,kind='paint',step=2){
    const n=Math.ceil((b-a)/step);
    const offset=(d,u)=>typeof d==='function'?d(u):d;
    let left,right;
    for(let i=0;i<=n;i++){
      const u=i/n,m=lerp(a,b,u);
      const l=at(m,offset(d1,u),h),r=at(m,offset(d2,u),h);
      if(i)quad(left,right,r,l,color,kind);
      left=l;right=r;
    }
  }
  function runoff(side,color,points){
    for(let i=1;i<points.length;i++){
      const [a,from]=points[i-1],[b,to]=points[i];
      const n=Math.ceil((Math.max(from,to)-7.2)/3);
      for(let j=0;j<n;j++){
        const offset=f=>u=>side*lerp(7.23,lerp(from,to,u),f);
        ribbon(a,b,offset(j/n),offset((j+1)/n),color,.018,'apron');
      }
    }
  }
  // 主直道外侧绿色铺装，第一弯、两处发卡与最终弯外侧为不等宽砂石带。
  runoff(-1,green,[[-114,7.35],[-84,10.1],[-21,9.6],[20,8.8],[45,7.35]]);
  runoff(-1,stone,[[122,7.35],[173,11],[208,17.5],[232,18],[272,15],[300,9.7],[336,7.35]]);
  runoff(1,stone,[[542,7.35],[578,10.6],[613,15],[652,14],[682,11],[715,7.35]]);
  runoff(-1,stone,[[1135,7.35],[1180,12],[1212,14.3],[1258,11.4],[1282,7.35]]);
  runoff(-1,stone,[[1685,7.35],[1740,14],[1780,25],[1824,19.5],[1879,11.6],[1935,7.35]]);
  // 直道留出排水槽，彩色缘石只在切弯和出弯段出现。
  const kerbs=[[184,216,-1],[235,298,1],[308,378,-1],[433,474,1],[492,540,-1],
    [560,592,1],[604,666,-1],[669,728,1],[783,813,-1],[813,849,1],[852,901,-1],
    [957,1012,-1],[1115,1167,-1],[1182,1244,1],[1255,1310,-1],[1725,1770,-1],
    [1805,1912,1],[1928,2004,-1]];
  for(const [a,b,side] of kerbs){
    const n=Math.round((b-a)/1.6);
    for(let i=0;i<n;i++){
      const x=lerp(a,b,i/n),y=lerp(a,b,(i+1)/n);
      const p=at(x,6.12*side,.014),q=at(y,6.12*side,.014);
      const v=at(x,7.38*side,.084),w=at(y,7.38*side,.084);
      const color=i%2?white:red;
      quad(p,v,w,q,color,'curbs');
      quad(v,at(x,7.44*side,.008),at(y,7.44*side,.008),w,color,'curbs');
    }
  }
  for(const [a,b,side,w] of [[241,296,1,1.25],[324,383,-1,1.8],[589,673,-1,2.5],[850,912,-1,1.65],
    [1182,1246,1,1.45],[1251,1318,-1,1.3],[1810,1921,1,1.8]]){
    ribbon(a,b,7.4*side,u=>side*(7.43+w*smooth(Math.min(u,1-u)*6)),green,.035,'apron');
  }
  // 维修道从最终弯出口进入，沿车库向第一弯收窄。
  runoff(1,0x686b6e,[[-115,7.35],[-86,13],[-60,24],[97,24],[121,17],[157,11],[177,7.35]]);
  ribbon(-95,-48,6.3,u=>6.35+u*5,0x686b6e,.012,'apron');
  ribbon(-62,110,9.25,9.45,white,.051);
  ribbon(-53,104,14.7,16.35,green,.052);
  ribbon(-54,104,14.68,14.88,white,.059);
  ribbon(110,163,u=>9.25-u*3.6,u=>9.45-u*3.6,white,.048);
  ribbon(-85,-48,u=>5.5+3.75*u,u=>5.7+3.75*u,white,.042);
  for(let i=-50;i<=103;i+=6)ribbon(i,i+.15,14.85,18.2,white,.062);
  ribbon(-.2,.2,-6.17,6.17,white,.017);
  for(let i=0;i<24;i++){
    const m=-5-i*4.25,d=(i%2?1:-1)*3;
    ribbon(m-.14,m,d-1.32,d+1.32,white,.021);
    for(const x of [d-1.32,d+1.2])ribbon(m-1.45,m,x,x+.12,white,.022);
    ribbon(m-3.8,m-3.68,d-.45,d+.45,0xeeb541,.023);
  }
  if(road){
    for(const s of [-1,1])ribbon(0,2045,s*5.98,s*6.13,white,.028);
  }
  tsukubaChicane(kit);
  const fenceColor=0x596769,panel=0xd4d3c9;
  function barrier(name,side,profile,type='rail',fence=0){
    zone(name);
    for(let k=1;k<profile.length;k++){
      const [from,dx]=profile[k-1],[to,dy]=profile[k];
      const count=Math.ceil((to-from)/(low?6:4.4));
      let a=at(from,side*dx);
      for(let i=1;i<=count;i++){
        const m=lerp(from,to,i/count),b=at(m,side*lerp(dx,dy,i/count));
        const h=(p,y)=>new T.Vector3(p.x,p.y+y,p.z);
        const along=(y,width,height,color)=>beam(h(a,y),h(b,y),width,height,color);
        const length=a.distanceTo(b);
        if(type==='rail'){
          along(.47,.16,.72,0x969d9b);
          for(const y of [.23,.51,.79])along(y,.24,.215,0xd2d4ce);
        }else{
          const dark=type==='tire'&&i%6<3;
          along(.35,.56,1.22,dark?0x313438:panel);
          along(.97,.57,.055,dark?0x44464a:0xe5e5e0);
          if(type==='tire'&&!low)along(.52,.58,.04,dark?0x181b1e:0xa7a69f);
        }
        rail(a,b,type==='rail'?.125:.28,1);
        if(fence){
          beam(h(b,.62),h(b,fence),.087,.087,fenceColor);
          along(fence,.055,.065,fenceColor);
          if(!low){
            along(1.45,.04,.035,fenceColor);
            const top=h(b,fence+.47),t=kit.section(m).t;
            top.x+=t.z*side*.36;top.z-=t.x*side*.36;
            beam(h(b,fence),top,.085,.085,fenceColor);
          }
          const v=(fence-.86)*1.8,u=length*1.8;
          quad(h(a,.86),h(b,.86),h(b,fence),h(a,fence),0x718081,'fences',[0,0,u,0,u,v,0,v]);
        }
        a=b;
      }
    }
  }
  // 日本漫游在第一弯前有连接外部公路的入口，留出双向通行宽度。
  barrier('Home straight',-1,[[-86,14.4],[-43,12.2],[0,11.6],[106,11.6],[road?119:142,13]],'wall',3.65);
  barrier('First corner',-1,[[road?134:142,13],[184,16],[209,20],[266,17.5],[310,12.2],[352,11.7]],'tire',3.25);
  barrier('Pit wall',1,[[-60,8.25],[-45,8.15],[96,8.15],[112,8.7]],'wall',2.1);
  barrier('Pit exit',1,[[168,11],[202,10.5],[233,13.5],[275,13.5],[324,11.2],[420,10.8]],'rail');
  barrier('S bends',-1,[[352,11.7],[421,11.2],[470,13.4],[523,11],[556,12]],'rail',2.8);
  barrier('S bends',1,[[420,10.8],[482,12],[523,12],[572,11]],'rail');
  barrier('First hairpin',1,[[572,11],[601,16.5],[647,16.3],[684,15],[710,12]],'tire',3.1);
  barrier('Dunlop',-1,[[718,10.5],[783,11],[832,12],[871,12],[891,12]],'wall',3.1);
  barrier('Dunlop',1,[[710,12],[789,14],[829,15],[865,11.7]],'rail');
  if(!road)barrier('80R',-1,[[891,12],[947,11.3],[985,12.5],[1060,11.65]],'wall',2.75);
  barrier('Second hairpin',-1,[[1060,11.65],[1105,12.6],[1160,13.7],[1208,16.9],[1242,15.6],[1294,12.8]],'tire',3.05);
  barrier('Back straight',-1,[[1294,12.8],[1420,10.8],[1650,11.4],[1700,13]],'rail',3.35);
  // 80R 与后直道之间仅有约 23 m，内侧共用一排白墙。
  barrier('Back straight',1,[[1274,10.8],[1330,11.1],[1435,11.3],[1480,11.5],[1593,11],[1682,10.6]],'wall',2.45);
  barrier('Final corner',1,[[1682,10.6],[1750,11],[1837,11.2],[1890,12],[1921,14]],'rail',2.15);
  barrier('Final corner',-1,[[1700,13],[1750,19],[1775,27],[1815,24],[1870,14],[1935,13],[1959,14.4]],'tire',3.5);
  // 制动距离牌。缩进外墙前，背板和单柱与字面共用同一朝向。
  zone('Braking boards');
  for(const [brake,side,distances] of [[185,-1,[150,100,50]],[583,1,[100,50]],
    [807,-1,[50]],[1170,-1,[100,50]],[1720,-1,[200,150,100,50]]]){
    for(const distance of distances){
      const {point,block}=frame(brake-distance,side*9.05);
      block(0,.92,0,.095,2.1,.095,0x636c6d);
      block(0,2,0,1.86,1.01,.1,0x183954);
      sign(point(-.86,1.55,-.065),point(.86,1.55,-.065),.9,String(distance),'#faf9ed','#172d47');
    }
  }
}

// 两种布局都能看见 80R 内的第二条铺装。赛道物理由原始中心线决定。
function tsukubaChicane({at,quad,road}){
  const control=road?[[872,0],[897,-5],[916,-19],[933,-27],[950,-21],[968,-6],[980,0]]:
    [[871,0],[886,2.5],[903,15],[920,30],[935,27],[955,12],[975,3],[991,0]];
  const curve=new T.CatmullRomCurve3(control.map(([m,d])=>at(m,d)));
  let prev;
  for(let i=0;i<=55;i++){
    const p=curve.getPointAt(i/55),t=curve.getTangentAt(i/55);
    const edge=d=>new T.Vector3(p.x-d*t.z,p.y-.035,p.z+d*t.x);
    const row=[-6.1,-5.9,5.9,6.1].map(edge);
    if(prev)for(let k=0;k<3;k++)quad(prev[k],prev[k+1],row[k+1],row[k],k===1?0x4f5153:0xe2ddcd,'apron');
    prev=row;
  }
}

// 场内水渠与硬化区按原地形网格高度铺设，避免狭长多边形跨过地形三角后埋地。
function tsukubaInfield({quad,zone,beam}){
  const p=game.track.terrainContact,side=TERRAIN_DIVISIONS+1,step=TERRAIN_SIZE/TERRAIN_DIVISIONS;
  function ground(x,z,h=.04){
    const gx=(x+TERRAIN_SIZE/2)/step,gz=(z+TERRAIN_SIZE/2)/step;
    const a=Math.floor(gz)*side+Math.floor(gx),b=a+side,u=gx%1,v=gz%1;
    const y=u+v<=1?p.getY(a)*(1-u-v)+p.getY(a+1)*u+p.getY(b)*v:
      p.getY(b)*(1-u)+p.getY(a+1)*(1-v)+p.getY(b+1)*(u+v-1);
    return new T.Vector3(x,y+h,z);
  }
  function patch(points,color,lift=.045){
    const shape=points.map(([x,z])=>new T.Vector2(x,z));
    function face(a,b,c){
      const lengths=[a.distanceToSquared(b),b.distanceToSquared(c),c.distanceToSquared(a)];
      const max=Math.max(...lengths);
      if(max>32){
        if(lengths[1]===max)[a,b,c]=[b,c,a];
        else if(lengths[2]===max)[a,b,c]=[c,a,b];
        const mid=a.clone().lerp(b,.5);
        face(a,mid,c);face(mid,b,c);
      }else{
        const z=ground(c.x,c.y,lift);
        quad(ground(a.x,a.y,lift),ground(b.x,b.y,lift),z,z,color,'grounds');
      }
    }
    for(const [a,b,c] of T.ShapeUtils.triangulateShape(shape,[]))face(shape[a],shape[b],shape[c]);
  }
  patch([[-217,-12],[-123,-56],[-44,-90],[-24,-71],[-82,-49],[-133,-3],[-164,10],[-202,17]],0x67696a);
  patch([[-124,85],[-83,65],[-50,51],[-33,69],[-26,104],[-33,124],[-103,119],[-124,107]],0x707676);
  patch([[-84,-12],[-60,-27],[-13,-43],[14,-27],[-28,1],[-72,6]],0x717377);
  // 最终弯、第一发卡与后直道内侧，由服务道路分开的三条蓄水渠。
  const canal=0x365b57;
  patch([[-230,-10],[-220,-5],[-229,8],[-241,23],[-254,33],[-255,23],[-246,4]],canal);
  patch([[-68,39],[-38,50],[-43,58],[-55,51],[-74,53],[-106,68],[-128,74],[-112,58]],canal);
  patch([[-141,85],[-134,110],[-105,125],[-48,130],[-99,133],[-187,132],[-222,121],
    [-241,106],[-259,72],[-249,66],[-234,86],[-207,102],[-185,101]],canal);
  // 东北侧的椭圆跑道及中央铺装，后直道外的 Course 1000 作为远景。
  zone('Training oval');
  function loop(points,width,color,wall){
    const path=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)),true);
    let prev;
    for(let i=0;i<=180;i++){
      const u=i/180,q=path.getPointAt(u),t=path.getTangentAt(u);
      const row=[-width,-width+.28,width-.28,width].map(d=>ground(q.x-t.z*d,q.z+t.x*d,.052));
      if(i){
        for(let j=0;j<3;j++)quad(prev[j],prev[j+1],row[j+1],row[j],j===1?color:0xc5c4b9);
        if(wall){
          const a=prev[0].clone(),b=row[0].clone();
          a.y+=.33;b.y+=.33;beam(a,b,.34,.78,0xbdbcb2);
        }
      }
      prev=row;
    }
  }
  loop([[240,-66],[253,-42],[259,-8],[244,26],[222,48],[166,65],[110,84],[75,75],[50,47],
    [50,15],[68,-13],[94,-40],[140,-65],[191,-79],[216,-79]],15.5,0x696d70,true);
  patch([[97,-9],[158,-50],[208,10],[146,55]],0x5e6368);
  loop([[29,194],[74,173],[214,174],[252,184],[257,214],[217,241],[149,257],[68,272],[46,253],
    [73,232],[119,230],[155,206],[131,190],[83,195],[38,223],[18,205]],5.2,0x65686b,false);
}
