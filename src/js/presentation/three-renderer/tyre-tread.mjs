// ========== 胎面样式：参数化轮胎截面 + 程序生成胎面贴图 ==========
// 全部汽车共用一条参数化截面（取代旧的统一旋切胎）：肩部圆角（二次 Bézier）、周向沟槽（几何环）、
// 块状花纹（角向径向调制）按配方品类选择。样式只按 310 TYRE_COMPOUNDS 的品类映射——
// 每个配方一档视觉品类，车与车之间的差异仍来自真实尺寸（宽/扁平比/轮辋），与物理同源。
// 车库换配方经 syncWheels→fitCarWheels 同步材质（tyreTreadMaterial 按样式懒建缓存）。
import {T} from "./three-context.mjs";
import {lerp} from "../../simulation/math.mjs";

// 配方序号 → 样式键。追加配方时补一格，不重排（与 rimStyles 同约定）。
const COMPOUND_TREAD=['touring','touring','performance','wet','rally','performance','touring','semi','touring','performance','at','winter','rally','slick'];

// 样式参数：
//   corner  肩部圆角半径（m；半热熔最圆、性能胎次之——低扁平比截面自动收小）
//   grooves 周向沟槽 [中心, 宽度, 深度]：中心/宽度用 -1..1 = 内平带半宽的分数（截面里限幅）
//   sipe    横向刀槽（贴图，干净几何风）：rows=胎面带横向排数，pitch=每贴图周期（≈32cm 周长）
//           的切口数，w=切口宽 px（S=512），slant=斜率，grid=砖块网格（拉力/AT），
//           sipes=块面细纹密度（0=无）
//   block   角向块状调制深度（m，0=关闭）与一圈块数；相邻截面站交错奇偶 → 联块错缝
const TREAD_STYLES={
  touring:{corner:.010,grooves:[[-.62,.10,.003],[-.21,.10,.003],[.21,.10,.003],[.62,.10,.003]],
    sipe:{rows:2,pitch:5,w:22,slant:.5}},
  performance:{corner:.009,grooves:[[-.44,.12,.0028],[0,.12,.0028],[.44,.12,.0028]],
    sipe:{rows:2,pitch:6,w:20,slant:.65}},
  wet:{corner:.011,grooves:[[-.62,.13,.0036],[-.22,.13,.0036],[.22,.13,.0036],[.62,.13,.0036]],
    sipe:{rows:3,pitch:5,w:20,slant:.5}},
  winter:{corner:.010,grooves:[[-.6,.11,.0032],[-.2,.11,.0032],[.2,.11,.0032],[.6,.11,.0032]],
    sipe:{rows:3,pitch:5,w:16,slant:.55,sipes:12}},
  slick:{corner:.018,grooves:[],sipe:{rows:0,pitch:0,w:0,slant:0}},
  semi:{corner:.018,grooves:[[-.52,.06,.0018],[0,.06,.0018],[.52,.06,.0018]],
    sipe:{rows:0,pitch:0,w:0,slant:0}},
  rally:{corner:.012,grooves:[[-.62,.14,.0045],[-.24,.14,.0045],[.24,.14,.0045],[.62,.14,.0045]],
    sipe:{rows:2,pitch:4,w:20,slant:0,grid:1},block:.004,blocks:20},
  at:{corner:.013,grooves:[[-.56,.17,.005],[0,.17,.005],[.56,.17,.005]],
    sipe:{rows:2,pitch:3,w:26,slant:0,grid:1},block:.005,blocks:20},
};

// 有效配方的视觉样式。setupTire=车库替换配方（≥0 生效），缺省回落车型原厂装车配方。
export function treadStyleKey(spec,setupTire){
  if(!spec||spec.bike||spec.bicycle)return null;
  const t=(setupTire!=null&&setupTire>=0)?setupTire:(spec.tire??1);
  return COMPOUND_TREAD[t]??'touring';
}

// 块状花纹的角向径向偏移：一圈 blocks 格，格内凹凸由（格序+截面站序）奇偶决定——
// 相邻站交错即砖缝错位；深度 block（m），非块状样式恒 0。
function blockOffset(style,stationIndex,angle){
  if(!style.block)return 0;
  const cell=Math.floor(angle/(Math.PI*2/style.blocks));
  return ((cell+stationIndex)&1)?style.block:0;
}

// 轮胎截面网格：站点（surface 序，左胎圈→胎面→右胎圈）逐对连成环带，环带间顶点不共享
// → 沟槽缘/块缘自然出折痕明暗（与 buildSpokeRim 同一手法）。UV：u=角向（贴图周期≈32cm 周长，
// RepeatWrapping），v=弧长（平胎面带固定映射 [0.1,0.9]，胎侧 [0,0.1]/[0.9,1]——贴图按此布局绘制）。
export function tyreTreadGeometry({width,radius,rimRadius,rimWidth,lipRadius,styleKey,segments=40}){
  const style=TREAD_STYLES[styleKey]??TREAD_STYLES.touring;
  const half=width/2,seat=rimWidth/2,turn=Math.PI*2;
  const corner=Math.min(style.corner,(radius-lipRadius)*.42,(half-seat)*.75);
  const inner=half-corner; // 平坦胎面带半宽
  // 块状胎的凸块顶 = 名义滚动半径，平带基面下沉一个块深（凹格在半径下，凸起不撑大车轮）
  const treadR=radius-(style.block||0);
  const bulge=Math.min(lipRadius+.014,radius-corner-.004); // 胎侧最大鼓出点（沿用旧截面 +14mm 口径）
  // 肩部圆角：P0=(鼓点,±half) P1=(R,±half) P2=(R,±inner) 的二次 Bézier——胎侧端切线竖直、
  // 胎面端切线水平，两处光滑衔接；低扁平比时 corner 已收小，截面始终有空间
  const bezR=t=>treadR-(1-t)*(1-t)*(treadR-bulge);

  const bezU=t=>half-t*t*corner;
  // —— 截面站点 [r,u] ——
  const st=[];
  const push=(r,u)=>{const last=st[st.length-1];
    if(!last||Math.abs(last[0]-r)>1e-9||Math.abs(last[1]-u)>1e-9)st.push([r,u])};
  push(lipRadius,-seat);
  push(lerp(lipRadius,bulge,.55),-lerp(seat,half,.58)); // 胎侧中部（略收腰）
  push(bulge,-half);
  for(const t of [1/3,2/3,1])push(bezR(t),-bezU(t)); // 左肩弧（u 递增到 -inner）
  const flatStart=st.length;
  let u=-inner;
  for(const g of [...style.grooves].sort((a,b)=>a[0]-b[0])){
    const lo=Math.max(-inner,(g[0]-g[1]/2)*inner),hi=Math.min(inner,(g[0]+g[1]/2)*inner);
    const d=Math.min(g[2],(treadR-bulge)*.5),inset=(hi-lo)*.18;
    if(lo>u+1e-9)push(treadR,lo);
    push(treadR-d,lo+inset);push(treadR-d,hi-inset); // 槽底（略窄 → 梯形槽）
    push(treadR,hi);u=hi;
  }
  push(treadR,inner);
  const flatEnd=st.length-1;
  for(const t of [2/3,1/3])push(bezR(t),bezU(t)); // 右肩弧（tread→bulge）
  push(bulge,half);
  push(lerp(lipRadius,bulge,.55),lerp(seat,half,.58));
  push(lipRadius,seat);
  // v：累计弧长按平带端点分三段归一（平带→[.1,.9]），贴图与几何沟槽位置恒对齐
  const cum=[0];
  for(let i=1;i<st.length;i++)cum.push(cum[i-1]+Math.hypot(st[i][0]-st[i-1][0],st[i][1]-st[i-1][1]));
  const s0=cum[flatStart],s1=cum[flatEnd],sT=cum[cum.length-1];
  const vOf=i=>i<=flatStart?.1*cum[i]/Math.max(s0,1e-9)
    :i<=flatEnd?.1+.8*(cum[i]-s0)/Math.max(s1-s0,1e-9)
    :.9+.1*(cum[i]-s1)/Math.max(sT-s1,1e-9);
  // —— 环带：每带独立顶点；块状调制只作用在平带站（含沟槽底），肩弧保持圆滑 ——
  const rep=turn*radius/.32;
  const positions=[],uvs=[],indices=[];
  for(let i=0;i<st.length-1;i++){
    const [r0,u0]=st[i],[r1,u1]=st[i+1];
    const flatBand=Math.abs(u0)<=inner+1e-9&&Math.abs(u1)<=inner+1e-9;
    const rings=[];
    for(const which of [0,1]){
      const [r,uu]=which?st[i+1]:st[i],vi=vOf(i+which),ring=[];
      for(let j=0;j<=segments;j++){
        const a=turn*j/segments;
        const rr=flatBand?r+blockOffset(style,i+which,a):r;
        positions.push(rr*Math.cos(a),uu,-rr*Math.sin(a));
        uvs.push(a/turn*rep,vi);
        ring.push(positions.length/3-1);
      }
      rings.push(ring);
    }
    const [A,B]=rings;
    // 截面站点按表面序 traveling（左胎圈→胎面→右胎圈），切向量的右手法线 (du,-dr) 恒指向外——
    // 全带统一用同一绕向（A,Bk,Bj / A,Ak,Bk），沟槽凹角不再需要逐带判定
    for(let j=0;j<segments;j++){
      const k=j+1;
      indices.push(A[j],B[k],B[j],A[j],A[k],B[k]);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// —— 程序生成胎面贴图：v 布局与几何严格对齐（胎面带 [0.1,0.9]，沟槽画在同一条 v 线上）——
// u 一张 = 32cm 周长；横向细纹/块纹画在贴图里，纵向沟槽由几何 + 贴图双重强化。
const matCache=new Map();
export function tyreTreadMaterial(key){
  if(!key)return null;
  let mat=matCache.get(key);
  if(!mat){
    // 无 DOM 的台架路径（node 测试直跑 makeCar）没有 canvas：退回纯色胎面，几何照常
    const tex=typeof document!=='undefined'?buildTreadTexture(key):null;
    mat=tex?new T.MeshStandardMaterial({map:tex,bumpMap:tex,bumpScale:.45,roughness:.94,metalness:0})
      :new T.MeshStandardMaterial({color:0x20242a,roughness:.94,metalness:0});
    matCache.set(key,mat);
  }
  return mat;
}
// 贴图与整车同一低多边形审美：干净色块、几何化花纹，无噪点无划痕——
// 花纹可读性靠块面/沟槽的大色差（车库阴影光下近黑都糊成一片，块面要够亮才撑得开）
const RUBBER=[38,42,47],TOP=[66,72,80],GROOVE='#0e1114';
function buildTreadTexture(key){
  const style=TREAD_STYLES[key]??TREAD_STYLES.touring,S=512;
  const c=document.createElement('canvas');c.width=S;c.height=S;
  const x=c.getContext('2d');
  // 基底：胎侧橡胶灰 + 极轻颗粒（避免纯色塑料感）
  const img=x.createImageData(S,S),d=img.data;
  for(let j=0;j<S;j++)for(let i=0;i<S;i++){
    const n=((i*73856093^j*19349663)>>>0)%5-2,k=4*(j*S+i);
    d[k]=RUBBER[0]+n;d[k+1]=RUBBER[1]+n;d[k+2]=RUBBER[2]+n;d[k+3]=255;
  }
  x.putImageData(img,0,0);
  // 胎侧只画两条胎圈环带（v .045/.955 附近），其余保持干净
  x.globalAlpha=.2;x.fillStyle='#8b959d';
  x.fillRect(0,.043*S,S,.014*S);x.fillRect(0,.943*S,S,.014*S);
  x.globalAlpha=1;
  const bandLo=.1*S,bandHi=.9*S,bandH=bandHi-bandLo;
  // 胎面带：块面底色（略亮于胎侧 → 花纹对比的来源）
  x.fillStyle=`rgb(${TOP[0]},${TOP[1]},${TOP[2]})`;
  x.fillRect(0,bandLo,S,bandH);
  const sp=style.sipe;
  // 胎面带裁剪：所有花纹只画在带内
  x.save();x.beginPath();x.rect(0,bandLo,S,bandH);x.clip();
  // 周向沟槽（与几何沟槽同一条 v 线：v=.5+.4·fg；每 fg 单位 = .4·S px）
  x.fillStyle=GROOVE;
  for(const [fg,wf] of style.grooves){
    const vg=(.5+.4*fg)*S,h=.2*wf*S;
    x.fillRect(0,vg-h,S,h*2);
  }
  if(sp.rows>0){
    const gap=S/sp.pitch,bandCut=sp.grid?Math.max(6,sp.w*.9):sp.w;
    // 横向排界（grid 花纹画贯穿横槽 → 错缝竖切成砖块；普通花纹按排画斜切口）
    x.strokeStyle=GROOVE;x.lineCap='butt';
    if(sp.grid){
      x.lineWidth=bandCut;
      for(let r=1;r<sp.rows;r++){
        const py=bandLo+r*bandH/sp.rows;
        x.beginPath();x.moveTo(0,py);x.lineTo(S,py);x.stroke();
      }
      x.lineWidth=sp.w;
      for(let r=0;r<sp.rows;r++){
        const py=bandLo+(r+.5)*bandH/sp.rows,off=(r%2)*gap/2;
        for(let i=0;i<=sp.pitch;i++){
          const x0=i*gap+off;
          x.beginPath();x.moveTo(x0,py-bandH/sp.rows*.62);x.lineTo(x0,py+bandH/sp.rows*.62);x.stroke();
        }
      }
    }else{
      const len=bandH/sp.rows*.8,dx=sp.slant*len;
      for(let r=0;r<sp.rows;r++){
        const py=bandLo+(r+.5)*bandH/sp.rows,off=(r%2)*gap/2;
        for(let i=0;i<=sp.pitch;i++){
          const x0=i*gap+off;
          x.lineWidth=sp.w;
          x.beginPath();x.moveTo(x0,py-len/2);x.lineTo(x0+dx,py+len/2);x.stroke();
          // 切口受光侧一道细高光 → 倒角感（贴图 u 环向一致，转向时读作同一侧受光）
          x.globalAlpha=.32;x.strokeStyle='#969ea6';x.lineWidth=2;
          x.beginPath();x.moveTo(x0+sp.w/2+2,py-len/2);x.lineTo(x0+dx+sp.w/2+2,py+len/2);x.stroke();
          x.globalAlpha=1;x.strokeStyle=GROOVE;
        }
      }
      // 冬季块面细刀槽：细线铺在切口之间，低对比
      if(sp.sipes){
        x.globalAlpha=.55;x.lineWidth=2;
        const g2=S/sp.sipes;
        for(let r=0;r<sp.rows;r++){
          const py=bandLo+(r+.5)*bandH/sp.rows,off=(r%2)*g2/2;
          for(let i=0;i<=sp.sipes;i++){
            const x0=i*g2+off;
            x.beginPath();x.moveTo(x0,py-len*.34);x.lineTo(x0+dx*.3,py+len*.34);x.stroke();
          }
        }
        x.globalAlpha=1;
      }
    }
  }
  x.restore();
  const tex=new T.CanvasTexture(c);
  tex.wrapS=T.RepeatWrapping;tex.wrapT=T.ClampToEdgeWrapping;
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
  return tex;
}
