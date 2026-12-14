// ========== 长地图（点对点拉力赛段）：路线生成 ==========
// 线-弧原语（直道 / 变半径圆弧）切向连续拼接：半径即设计值，无样条过冲；
// 宏观航向每 0.3-0.56 km 大幅偏转（转向处强制回头弯），路线一路向前蜿蜒而不是原地折叠；
// 沿路 450 m 以外的老路保持间距（逐级放宽重试）；以内的路段允许贴近、甚至跨越自己——真实道路的做法是抬高分离：
// 贴近的后一段抬成路堤、跨过去的后一段是桥（高程在 applyLongProfile 里落实），这里只要求所需高差落在纵坡预算内。
// 兜底为确定性阶梯路。
// LONG_SELF：沿路 90 m 内的连续路段不参与（发卡自身的弧长可达 86 m，它的两端不需要任何高差）
const LONG_DS=3,LONG_CHUNK=100,LONG_RUNOFF=100,LONG_SELF=30,LONG_EXEMPT=640,LONG_LIFT=6.5;
// 贴近 / 跨越自己时的高差需求（两段路的中心距 d）：W+10 以内要跨过 → 桥面高出下穿路面 6.5 m；W+10…W+30 为路堤，高差渐降到 0
const liftNeed=(d,W)=>d>=W+30?0:d<=W+10?LONG_LIFT:LONG_LIFT*(1-smooth((d-W-10)/20));
function generateLongRoute(st,rng){
  const twist=clamp(st.twist==null?.5:st.twist,0,1),km=Math.max(.5,st.km||12),target=km*1000,D=Math.PI/180,TAU=Math.PI*2;
  const U=(a,b)=>a+rng()*(b-a),wrap=a=>{a=(a+Math.PI)%TAU;return a+(a<0?TAU:0)-Math.PI};
  // 短语权重：全部弯道 R≤160、转角 ≥22°——sweeper（大半径缓弯）在视野/图上就是直线，已废除；
  // 推进职责由连续交替的 R70-160 弧承担，喘息由 hairpin 之间的短连接提供
  const W={gentle:.24-.04*twist,medium:.28+.05*twist,tight:.2+.09*twist,hairpin:.06+.1*twist,s:.12+.04*twist,esses:.07+.02*twist};
  // 变半径弯：三段相切圆弧，半径逐渐收紧或放开（小转角 / 小半径不拆）
  const arc=(R,turn)=>{
    if(Math.abs(turn)<50*D||R<46)return[['a',R,turn]];
    const a=U(.28,.38),b=U(.26,.36),tighten=rng()<.5,m=tighten?[U(1.02,1.16),1,U(.84,.96)]:[U(.84,.96),1,U(1.02,1.16)];
    return[['a',R*m[0],turn*a],['a',R*m[1],turn*b],['a',R*m[2],turn*(1-a-b)]];
  };
  // 按宏观航向偏差决定左右（1/4 概率纯随机）；want 给定时（同向弯连挂≥2 个）以 80% 概率反向——
  // 山路的签名是方向不停交替，顺着一个方向连挂缓弯在视野里就是直线
  const dirOf=(steer,want)=>{if(want)return rng()<.8?want:(rng()<.5?1:-1);return rng()<.25||Math.abs(steer)<.05?(rng()<.5?1:-1):(rng()<.5+.3*clamp(steer/1.4,-1,1)?1:-1)};
  const phrase=(steer,want)=>{
    let kind='esses',r=rng()*(W.gentle+W.medium+W.tight+W.hairpin+W.s+W.esses);
    for(const k of['gentle','medium','tight','hairpin','s']){r-=W[k];if(r<=0){kind=k;break}}
    const out={prog:[],turns:[],straight:0,kind};
    if(kind==='gentle'){const t=U(22,60)*D*dirOf(steer,want);out.turns.push(t);out.prog.push(...arc(U(70,160),t))}
    else if(kind==='medium'){const t=U(28,75)*D*dirOf(steer,want);out.turns.push(t);out.prog.push(...arc(U(72,150),t))}
    else if(kind==='tight'){const t=U(60,115)*D*dirOf(steer,want);out.turns.push(t);out.prog.push(...arc(U(30,62),t))}
    // 发卡转过 205° 以上：回程与来路张开 25°+，不会贴着来路平行走出豁免区后被自己困住
    else if(kind==='hairpin'){const t=U(205,235)*D*(rng()<.5?1:-1);out.turns.push(t);out.prog.push(...arc(U(14.5,21),t))}
    else if(kind==='s'){const s1=dirOf(steer,want),t1=U(22,48)*D*s1,t2=U(22,48)*D*-s1;out.turns.push(t1,t2);out.prog.push(...arc(U(38,85),t1),['s',U(0,16)],...arc(U(38,85),t2))}
    else{let s=dirOf(steer,want);const k=2+Math.floor(rng()*3);for(let i=0;i<k;i++){const t=U(18,38)*D*s;out.turns.push(t);out.prog.push(...arc(U(60,130),t));if(i<k-1&&rng()<.5)out.prog.push(['s',U(0,10)]);s=-s}}
    return out;
  };
  const hairpinList=()=>{const out=[];for(let k=0;k<10;k++){const t=U(205,235)*D*(rng()<.5?1:-1);out.push({prog:arc(U(14.5,21),t),turns:[t],straight:0,kind:'hairpin'})}return out};
  const straightPhrase=()=>{const L=U(90,150);return{prog:[['s',L]],turns:[],straight:L,kind:'straight',sched:true}};
  const wantHp=km<2.5?Math.max(2,Math.round(km*(.8+.8*twist))):Math.max(1,Math.round(km*(.35+.55*twist))),wantSt=0,hpEvery=target/wantHp,stEvery=wantSt>0?target/wantSt:1e9;
  // 翻岭连续回头弯：2-4 个发卡交替，中间以短直道连接
  const chain=()=>{const out={prog:[],turns:[],straight:0,kind:'chain'};let s=rng()<.5?1:-1;const k=2+Math.floor(rng()*3);for(let i=0;i<k;i++){const t=U(205,222)*D*s;out.turns.push(t);out.prog.push(['a',U(15,22),t]);if(i<k-1)out.prog.push(['s',U(45,85)]);s=-s}return out};
  // 从 (x,z,hd) 起沿程序走出样点（等弧长 LONG_DS）
  const sim=(x,z,hd,prog)=>{
    const out=[];
    for(const op of prog){
      if(op[0]==='s'){const n=Math.round(op[1]/LONG_DS);for(let i=0;i<n;i++){x+=Math.cos(hd)*LONG_DS;z+=Math.sin(hd)*LONG_DS;out.push(x,z)}}
      else{const R=op[1],k=Math.sign(op[2])/R,n=Math.max(2,Math.round(Math.abs(op[2])*R/LONG_DS));for(let i=0;i<n;i++){hd+=k*LONG_DS*.5;x+=Math.cos(hd)*LONG_DS;z+=Math.sin(hd)*LONG_DS;hd+=k*LONG_DS*.5;out.push(x,z)}}
    }
    return{out,x,z,hd,len:out.length*.5*LONG_DS};
  };
  const simLen=prog=>prog.reduce((a,op)=>a+(op[0]==='s'?op[1]:Math.abs(op[2])*op[1]),0);
  for(let att=0;att<96;att++){
    const sep=[60,48,38][Math.min(2,att/6|0)],sep2=sep*sep,exIdx=Math.round(LONG_EXEMPT/LONG_DS),ring=Math.ceil(sep/32),W=st.width||9,zone=W+10,zone2=(W+30)*(W+30),sin20=Math.sin(20*D),budget=.6*(st.maxGrade||.09)*LONG_DS;
    const legA=target<2500?170:320,legB=target<2500?330:560;
    let x=0,z=0,hd=U(0,TAU),hdMac=hd,s=0,macroAt=U(legA,legB),lastTurn=-1e9,hpAt=U(280,520),stAt=wantSt>0?U(500,900):1e9,ok=true,lastSign=0,driftRun=0;
    const pts=[0,0],grid=new Map(),log=[];
    // 视距：候选里连续多少米处于近切线状态（每 3 m 航向变化 < .0067 rad，即 R>450）——
    // 山路与平原高速的分界就是这条（排期喘息直道 / 发车 / 收尾除外）。一刀切 240 m：放不下就靠
    // 120-stage 的换籽重试（最多 3 次不同种子），绝不放宽成"等效直道"
    const SIGHT_MAX=160;
    const sightRun=out=>{let best=0,run=0,ph=Math.atan2(out[3]-out[1],out[2]-out[0]);
      for(let i=2;i<out.length-2;i+=2){const h=Math.atan2(out[i+3]-out[i+1],out[i+2]-out[i]);let dh=Math.abs(h-ph);if(dh>Math.PI)dh=TAU-dh;ph=h;
        if(dh<.0067){run+=3;if(run>best)best=run}else run=0}
      return best};
    const sbs=(st.switchbacks||[]).slice();
    const key=(ix,iz)=>(ix+32768)*65536+(iz+32768);
    const commit=out=>{for(let i=0;i<out.length;i+=2){const px=out[i],pz=out[i+1],k=key(Math.floor(px/32),Math.floor(pz/32));let l=grid.get(k);if(!l){l=[];grid.set(k,l)}l.push(pts.length*.5,px,pz);pts.push(px,pz)}};
    // 自身间距（逐点查）：沿路 90 m 内的连续路段不查；450 m 以外 ≥ sep；之间允许贴近 / 跨越，但
    // ① 所需高差 liftNeed 必须在纵坡预算内（0.6·maxGrade·沿路距离），
    // ② 桥区（中心距 < W+10）内不许与老路近乎平行地叠在一起（交角 ≥ 20°，否则会成了一段长长的双层路）。
    // strict（收尾直道）：桥区一律不让，终点附近不架桥
    const clear=(out,base,hd0,strict)=>{
      for(let i=0;i<out.length;i+=2){
        const px=out[i],pz=out[i+1],ix=Math.floor(px/32),iz=Math.floor(pz/32),hx=i?out[i]-out[i-2]:Math.cos(hd0),hz=i?out[i+1]-out[i-1]:Math.sin(hd0);
        for(let a=-ring;a<=ring;a++)for(let b=-ring;b<=ring;b++){
          const l=grid.get(key(ix+a,iz+b));if(!l)continue;
          for(let k=0;k<l.length;k+=3){
            const dj=base+i*.5-l[k];
            if(dj<LONG_SELF)continue;
            const dx=l[k+1]-px,dz=l[k+2]-pz,d2=dx*dx+dz*dz;
            if(dj>=exIdx){if(d2<sep2)return false;continue}
            if(d2>=zone2)continue;
            const d=Math.sqrt(d2);
            if(strict){if(d<zone+2)return false;continue}
            if(liftNeed(d,W)>budget*dj)return false;
            if(d<zone){const q=l[k];if(q>0){const ox=pts[q*2+2]-pts[q*2-2],oz=pts[q*2+3]-pts[q*2-1];if(Math.abs(hx*oz-hz*ox)<sin20*Math.hypot(hx,hz)*Math.hypot(ox,oz))return false}}
          }
        }
      }
      return true;
    };
    // 发车直道：端点状态必须同步前进（否则后面的短语从原点重新起画、整段叠在直道上）
    const launch=target<2500?60:150,st0=sim(0,0,hd,[['s',launch]]);commit(st0.out);x=st0.x;z=st0.z;s=launch;
    const finRes=clamp(target*.1,80,220)+Math.round(Math.min(LONG_RUNOFF,target*.12/LONG_DS))*LONG_DS,schedEnd=target-finRes-120;
    while(s<target-finRes-60){ // 剩余不足收尾预算时直接进入收尾直道
      const steer=wrap(hdMac-hd),room=target-finRes-s,base=pts.length*.5;
      // 宏观目标长期拧不过现实（偏差 >69° 已持续 200 m）：顺着实际走向重抽，避免一个劲往老路里撞
      if(Math.abs(steer)>1.2&&s-lastTurn>200){hdMac=hd+U(-60,60)*D;macroAt=s+U(legA+30,legB+40)}
      let ph=null,res=null;
      // 候选打分：硬约束（不与老路冲突），软目标（朝宏观目标、短语结束后前方 150 m 仍开阔）
      const consider=(c,needLook)=>{
        const r=sim(x,z,hd,c.prog);
        if(r.len>room||!clear(r.out,base,hd,false))return false;
        if(!c.sched&&sightRun(r.out)>SIGHT_MAX)return false;
        const free=clear(sim(r.x,r.z,r.hd,[['s',150]]).out,base+r.out.length*.5,r.hd,false);
        if(needLook&&!free)return false;
        const sc=(free?2:0)+1-Math.abs(wrap(hdMac-r.hd))/Math.PI+rng()*.15;
        if(!ph||sc>ph.sc)ph=c,ph.sc=sc,res=r;
        return true;
      };
      // 排期：翻岭连续回头弯 / 发卡 / 长直道按目标数量定期强制插入（打分制天然偏爱顺滑候选，不给排期就一个都排不上）
      let forced=false;
      const force=(list,needLook)=>{let got=false;for(const c of list)got=consider(c,needLook)||got;if(got)forced=true;return got};
      if(sbs.length&&s>=sbs[0]*target-250&&s<schedEnd){if(force([chain()],true))sbs[0]=1e9;else sbs[0]+=.04}
      else if(s>=hpAt&&s<schedEnd){if(force(hairpinList(),true))hpAt=s+hpEvery*U(.7,1.3);else hpAt=s+150}
      else if(s>=stAt&&s<schedEnd){if(force([straightPhrase()],false))stAt=s+stEvery*U(.7,1.3);else stAt=s+150}
      if(!forced){const want=driftRun>=2?-lastSign:0;for(let k=0;k<10;k++)consider(phrase(steer,want),false)}
      // 救援：常规短语在拥挤处全部放不下时，改试小 footprint 的候选（短直道 / 小半径弧 / 发卡），尽量避免整轮报废
      if(!forced&&!ph){const rt=U(70,110)*D*dirOf(steer);
        for(const c of[{prog:[['s',34]],turns:[],straight:34,kind:'straight'},{prog:arc(U(48,90),rt),turns:[rt],straight:0,kind:'tight'},...hairpinList().slice(0,3)])if(consider(c,false))break}
      if(!ph){ok=false;if(typeof LONG_DBG!=='undefined'){LONG_DBG.box++;LONG_DBG.info.push([s.toFixed(0),steer.toFixed(2),x.toFixed(0),z.toFixed(0),log.length,att])}break}
      commit(res.out);x=res.x;z=res.z;hd=res.hd;s+=res.len;log.push(ph);
      // 同向连挂计数：连续 ≥2 个同向转弯短语后，下一个短语 80% 概率反向（dirOf 的 want）——打断"一路顺拐"的视直线
      const sum=ph.turns.reduce((a,b)=>a+b,0),sgn=Math.sign(sum);
      if(Math.abs(sum)<15*D)driftRun=0;else if(sgn===lastSign)driftRun++;else{driftRun=1;lastSign=sgn}
      if(Math.abs(steer)>.6)lastTurn=s;
      // 宏观转向：腿长 300-560 m、偏转 90-150°，转向处强制一个回头弯/发卡（走廊端点的"折叠扣"，
      // 山路的宏观形状 = 短走廊 + 端点折返，而不是千米级的长廊）
      if(s>macroAt){hdMac=hd+(rng()<.5?-1:1)*U(90,150)*D;macroAt=s+U(legA,legB);hpAt=Math.min(hpAt,s+40)}
    }
    if(!ok)continue;
    // 收尾：终点前 250 m 拉直 + 终点后 300 m 缓冲直道；被占则先以大半径缓弯引出
    const finS=clamp(target*.1,80,220),finR=Math.round(Math.min(LONG_RUNOFF,target*.12/LONG_DS)); // 收尾直道 / 冲出缓冲随里程缩放
    // 终点门前只留 ≤90 m 计时直道，过线后的冲出缓冲用大半径缓弯甩出去——
    // 220-500 m 的收尾切线在弯占 90% 的山路里是数得出来的一根刺
    const finGate=Math.min(finS,80),finSweep=arc(U(240,420),U(16,30)*D);
    let fin=null;
    for(const lead of[[],[['s',0]],[['a',320,18*D]],[['a',320,-18*D]],[['a',240,30*D]],[['a',240,-30*D]],[['a',420,14*D]],[['a',420,-14*D]],[['a',180,55*D]],[['a',180,-55*D]]]){
      const r=sim(x,z,hd,[...lead,['s',finGate],...finSweep,['s',finR*LONG_DS]]);
      if(clear(r.out,pts.length*.5,hd,true)){fin=r;break}
    }
    if(!fin){if(typeof LONG_DBG!=='undefined')LONG_DBG.fin++;continue}
    commit(fin.out);
    // 成品验收：每公里弯数、发卡数、长直道数（来自短语日志，口径与设计一致）
    let corners=0,hairpins=0,longStraights=0;
    for(const p of log){for(const t of p.turns){if(Math.abs(t)>=25*D)corners++;if(Math.abs(t)>=140*D)hairpins++}if(p.straight>=120||p.kind==='straight'&&p.forced)longStraights++}
    const cpk=corners/km;
    // 验收下限略低于排期目标：排期偶尔被几何挤掉一两个发卡/直道时，整轮 36 次尝试不至于全部报废
    if(cpk<3.5+3*twist||hairpins<Math.max(1,Math.round(km*(.3+.5*twist)))||false){if(typeof LONG_DBG!=='undefined'){LONG_DBG.stat++;LONG_DBG.log.push([cpk.toFixed(2),hairpins,longStraights])}continue}
    const n=Math.round(pts.length*.5)-1;
    return{pts:new Float64Array(pts),n,long:true,sep,meta:{corners,hairpins,longStraights,cpk,att}};
  }
  // 兜底：确定性阶梯路（长直道 + 90° 弯交替），永不自近
  const pts=[0,0];let x=0,z=0,hd=0,k=0;
  const put=out=>{for(let i=0;i<out.length;i+=2)pts.push(out[i],out[i+1])};
  while(k*420<target){const r=sim(x,z,hd,k%2?[['s',420],['a',90,90*D]]:[['s',420],['a',90,-90*D]]);put(r.out);x=r.x;z=r.z;hd=r.hd;k++}
  put(sim(x,z,hd,[['s',250],['s',LONG_RUNOFF*LONG_DS]]).out);
  return{pts:new Float64Array(pts),n:pts.length*.5-1,long:true,sep:0,fallback:true,meta:{}};
}
