// 独立比赛复用新西兰全国地图的 OSM 中心线（© OpenStreetMap 贡献者，ODbL）。
// 平移到独立场地的原点，并将游戏计时线放在数据中的直道起点。场地环境使用通用赛道景物。
{
  const venues=[
    ['pukekohe','RT12',4212,'奥克兰','Pukekohe（历史）'],
    ['hampton-downs','RT13',4213,'北怀卡托'],
    ['taupo','RT14',4214,'Taupō'],
    ['ruapuna','RT15',4215,'Christchurch'],
    ['highlands','RT16',4216,'Cromwell'],
    ['teretonga','RT17',4217,'Invercargill'],
  ];
  const shipped=id=>!window.WELLINGTON_HD||STAGES.some(stage=>stage.id==='nz-circuit-'+id);
  if(window.WELLINGTON_HD&&shipped('manfeild'))STAGES.push(MANFEILD_RACE);
  const {power,dust,surfaces,baseSurf,roadTex,road,terrain,fog,weather,sky,sun,mtn,scn}=MANFEILD_RACE;
  for(const [id,tag,fixSeed,location,displayName] of venues){
    if(!shipped(id))continue;
    const {name,short,loop,start,width,layout}=NATION_TRACKS.nz.find(circuit=>circuit.id===id);
    let first=0,nearest=Infinity,x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
    for(const [i,[x,z]] of loop.entries()){
      const d=(x-start[0])**2+(z-start[1])**2;
      if(d<nearest){first=i;nearest=d}
      x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z);
    }
    const cx=(x0+x1)*.5,cz=(z0+z1)*.5;
    const points=loop.map((_,i)=>{
      const [x,z]=loop[(first+i)%loop.length];
      return [x-cx,z-cz];
    });
    STAGES.push({
      id,tag,fixSeed,name:displayName||short,scene:name,region:'nz',real:true,circuit:true,
      sub:[location,layout||'环形赛道'].join(' · '),intro:name+' · 准备发车',
      premise:'按 OpenStreetMap 中心线重建的固定环线。',
      power,dust,width,samples:loop.length*3,view:900,terrainSize:Math.max(x1-x0,z1-z0)+480,
      points,base:()=>2,surfaces,baseSurf,roadTex,road,terrain,fog,weather,sky,sun,mtn,scn,
    });
  }
}
