// 主菜单出发地选择器：原新西兰 16 区专用，推广为全部站点口味的主赛道选择 UI。
// 行=出发地，三类：大区行（jp-県 / nz 区全国卡，nat.outline + 目的地列表）、城市行（北京等
// 旧城漫游，CITY_API 地标全归一行，出发走 nav 目标）、普通行（SS/RT 静态赛道，点选直选）。
// 全国图内赛道入口卡（jp-circuit-* 等）折叠成所在大区的目的地条目（mark.stage=卡索引）。
// 分组按构建口味探测：HD=北/南岛；japan=东/西日本；base=拉力/赛道/北京；main=以上并集。
function nzRegionChoices(indices,marks){
  const regions=indices.map(i=>({i,region:STAGES[i].nat,marks:[]}));
  for(const m of marks){
    if(m.hideFromPicker)continue;
    let target=regions.find(r=>r.region.id===m.region);
    if(!target){
      let nearest=Infinity;
      for(const row of regions){
        const d=RallyRuntime.regionDistance(row.region.outline,m.driveX??m.x,m.driveZ??m.z);
        if(d<nearest){nearest=d;target=row}
        if(!d)break;
      }
      // Small offshore points can lie just outside the simplified boundary.
      if(nearest>3000)continue;
    }
    target?.marks.push(m);
  }
  return regions;
}

// 行构建（模块级缓存保 mark 对象身份——homeMark 指向缓存里的条目，重建会丢选中态）。
// 分组表：jp 県按八大地区归边（东日本=北海道/东北/关东/中部，其余=西日本）。
const NZ_PICKER_ORDER=['rally','tracks','beijing','jpEast','jpWest','nzNorth','nzSouth'];
const NZ_PICKER_LABELS={rally:'home.picker.rally',tracks:'home.picker.tracks',beijing:'home.picker.beijing',
  jpEast:'home.picker.jpEast',jpWest:'home.picker.jpWest',nzNorth:'nz.north',nzSouth:'nz.south'};
const JP_EAST_REGIONS=['hokkaido','tohoku','kanto','chubu'];
let nzPickerRows;
function nzPickerBuild(available){
  nzPickerRows??=(()=>{
    const hd=!!window.WELLINGTON_HD;
    // 大区行：全国卡（nation 场次带 nat.outline）；HD 口径与旧版一致（惠灵顿城卡不进行）
    const regionIdx=available.filter(i=>STAGES[i].nation&&!STAGES[i].circuitTrack&&STAGES[i].nat?.outline?.length);
    // 城市行：旧三城漫游（base/main 的北京）。HD 只挑大区，城市卡不进行
    const cityIdx=hd?[]:available.filter(i=>{const s=STAGES[i];return !s.nation&&!s.circuitTrack&&s.cityMap});
    const marks=[];
    // 全国大区地标：城市覆盖 POI（makeNationWorld 投影进全国系，带 region）+ 各国静态地标表
    if(typeof NATIONS!=='undefined'&&NATIONS)for(const N of Object.values(NATIONS))
      for(const m of [...(N.cityEntries?.()||[]),...(N.cfg?.extraLandmarks?.()||[])])marks.push(m);
    // 城市漫游地标（城市系坐标）：出发后 navSetTarget 导航（startHomeRace 的 !stage.nation 分支）
    for(const i of cityIdx)for(const m of CITY_API[STAGES[i].id]?.landmarks||[])marks.push({...m,region:STAGES[i].id});
    // 全国图内赛道入口卡：作为目的地条目按 nat.start 就近归区，点击直选该卡
    for(const i of available){
      const s=STAGES[i];
      if(s.circuitTrack&&s.nat?.start)marks.push({n:s.id?tOr('stage.'+s.id+'.name',s.name):s.name,
        x:s.nat.start[0],z:s.nat.start[1],driveX:s.nat.start[0],driveZ:s.nat.start[1],stage:i});
    }
    const rows=nzRegionChoices(regionIdx,marks);
    for(const r of rows)r.stage=STAGES[r.i]; // 大区行补 stage 引用（nzRegionChoices 只带 i/nat）
    for(const i of cityIdx){
      const s=STAGES[i];
      rows.push({i,stage:s,region:{id:s.id,name:s.name,capital:'',region:s.id,outline:null},
        marks:marks.filter(m=>m.region===s.id&&!m.stage),city:true});
    }
    // 全国图内赛道卡已按 start 归入所在大区；所在県包缺席的站点（公开版日本站）没有大区行收留，
    // 落成「真实赛道」普通行直选，保住菜单入口
    const hosted=new Set(rows.flatMap(r=>r.marks).filter(m=>m.stage).map(m=>m.stage));
    for(const i of available){
      const s=STAGES[i];
      if(s.cityMap&&!s.nation&&!s.circuitTrack){continue}
      if(s.circuitTrack){if(!hosted.has(i))rows.push({i,stage:s,region:null,marks:[],plain:true});continue}
      if(s.nation)continue;
      rows.push({i,stage:s,region:null,marks:[],plain:true});
    }
    for(const r of rows)
      r.group=r.plain?(STAGE_REGIONS[STAGES[r.i].id]==='rally'?'rally':'tracks')
        :r.city?'beijing'
        :r.stage.nation==='nz'?(r.region.region==='north-island'?'nzNorth':'nzSouth')
        :r.stage.nation==='japan'?(JP_EAST_REGIONS.includes(r.region.region)?'jpEast':'jpWest'):'tracks';
    return {rows,groups:[...new Set(rows.map(r=>r.group))].sort((a,b)=>NZ_PICKER_ORDER.indexOf(a)-NZ_PICKER_ORDER.indexOf(b)),
      allKey:typeof NATIONS!=='undefined'&&NATIONS&&NATIONS.japan&&NATIONS.nz?'home.landmarks':'nz.all',
      titleKey:hd?'home.section.trackNz':(typeof NATIONS!=='undefined'&&NATIONS?.japan&&available.every(i=>STAGES[i].nation!==undefined||STAGES[i].menuFallback)?'site.japan.name':'home.section.track')};
  })();
  return nzPickerRows;
}

// Render just the chosen model and cache a small image. The offscreen context
// is shared with the vehicle portraits and released when the menu is idle.
const nzPortraits=new Map();
function nzPortrait(mark){
  if(!mark||mark.trail)return null;
  if(nzPortraits.has(mark.n))return nzPortraits.get(mark.n);
  const parts=[],material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.78});
  let geometry;
  try{
    const add=(g,c,x=0,y=0,z=0)=>parts.push([g,c,xform(x,y,z)]);
    const box=(x,y,z,w,h,d,c)=>add(new T.BoxGeometry(w,h,d),c,x,y,z);
    if(mark.streamBridge){
      const at=(s,side,dy)=>new T.Vector3(s,46-.00013*s*s+dy,side);
      geometry=nzHarbourSteel(at,true).geo;
    }else{
      if(typeof mark.model==='function')mark.model(add,box);
      else nzLandmarkModel({...mark,yaw:0},add,box);
      geometry=mergeGeo(parts);
    }
    const mesh=new T.Mesh(geometry,material),scene=new T.Scene();
    const key=new T.DirectionalLight(0xfff0d9,2.6);
    key.position.set(-4,7,5);
    scene.add(mesh,key,new T.HemisphereLight(0xf2faff,0xc6bda6,1.95));
    const side=mark.model==='christchurchcathedral'||mark.model==='cardboardcathedral';
    const yaw=mark.previewYaw??(side?-1.05:.53);
    mesh.rotation.y=-yaw;
    mesh.rotateOnWorldAxis(new T.Vector3(1,0,0),mark.kind==='tower'?.09:.32);
    const bounds=new T.Box3().setFromObject(mesh,true);
    const size=bounds.getSize(new T.Vector3()),c=bounds.getCenter(new T.Vector3());
    const half=Math.max(size.x,size.y*16/9)*.585;
    const camera=new T.OrthographicCamera(-half,half,half*9/16,-half*9/16,.05,size.z+10);
    camera.position.set(c.x,c.y,bounds.max.z+2);
    const renderer=previewRenderer(576,324);
    renderer.render(scene,camera);
    const image=renderer.domElement.toDataURL('image/png');
    nzPortraits.set(mark.n,image);
    return image;
  }catch(error){
    console.warn('NZ preview',mark.n,error);
    return null;
  }finally{
    material.dispose();
    geometry?.dispose();
    for(const [part] of parts)part.dispose();
  }
}
let nzPreviewMark,nzPreviewMap=false;
function nzDeparturePreview(i,mark){
  const image=$('home-start-track'),toggle=$('nz-preview-switch');
  if(!toggle){image.src=stageThumb(i,mark);return} // 非 HD 模板没有写真相机切换钮，直接上地图缩略图
  if(nzPreviewMark!==mark){nzPreviewMark=mark;nzPreviewMap=false}
  const portrait=nzPortrait(mark);
  function update(){
    const photo=portrait&&!nzPreviewMap;
    image.src=photo?portrait:stageThumb(i,mark);
    image.classList.toggle('nz-portrait',!!photo);
    toggle.hidden=!portrait;
    toggle.textContent=t(photo?'nz.showMap':'nz.showModel');
  }
  toggle.onclick=()=>{nzPreviewMap=!nzPreviewMap;update()};
  update();
}

// The park is one Wellington attraction. Its road entrance remains routable
// for every vehicle. On a bicycle the departure is the Koru trailhead.
function nzDepartureStage(stage,mark,car){
  const departure=mark.model==='makarapeak'&&CAR_SPECS[car]?.bicycle?NATIONS.nz.park?.entries[0]??mark:mark;
  return {...stage,landmarkEntry:true,trailEntry:departure.trail,
    nat:{...stage.nat,start:[departure.driveX??departure.x,departure.driveZ??departure.z]}};
}

let nzAllSites=false,nzListKey='';
// 530 主菜单 hero 预览取行：按 data-nz-region id（region.id 或 plain 行的 stage.id）解析模块级缓存
function nzPickerRowById(id){
  return nzPickerRows?.rows?.find(r=>(r.region?.id||r.stage.id)===id)||null;
}
// 地标画像逐帧建像（nzPortrait 按名字缓存）：列表重建时排班，每帧渲染一张避免同帧卡顿
let nzPortraitJobs=[],nzPortraitPumping=false;
function nzPumpPortraits(){
  const job=nzPortraitJobs.shift();
  if(!job){nzPortraitPumping=false;return}
  if(job.img.isConnected){
    const image=nzPortrait(job.mark);
    if(image)job.img.src=image;
  }
  requestAnimationFrame(nzPumpPortraits);
}
function renderNzPicker(available){
  const input=$('nz-query'),list=$('nz-destinations'),all=$('nz-all'),random=$('nz-random');
  const {rows,groups,allKey,titleKey}=nzPickerBuild(available);
  if(!rows.length)return;
  // 底部按键提示行：确认/返回键随设备显示真名（键盘 Enter/Esc；手柄 PS ×/○、任天堂 A/B…）
  let hint=$('nz-picker-hint');
  if(!hint){hint=document.createElement('p');hint.id='nz-picker-hint';$('nz-picker').append(hint)}
  hint.textContent=menuHintText('home.pickerNavHint');
  hint.hidden=!homeNavKeys(); // 触屏为主且无手柄：整行收起
  // 地区信息卡：选中具体地区（非搜索/全局）时补列表右侧空白——轮廓图、首府、地标数
  let card=$('nz-region-card');
  if(!card){
    card=document.createElement('aside');card.id='nz-region-card';card.hidden=true;
    const img=document.createElement('img');img.alt='';img.draggable=false;
    card.append(img,document.createElement('strong'),document.createElement('span'));
    $('nz-sites').append(card);
  }
  const title=$('home-track-title');
  if(title)title.textContent=t(titleKey);
  // 当前选中解析：大区行 / 全国赛道条目（homeStage=入口卡索引）/ 兜底首行（联机、?stage= 直入等不在行内时）
  let current=rows.find(r=>r.i===homeStage);
  if(!current){
    const hit=rows.map(r=>[r,r.marks.find(m=>m.stage===homeStage)]).find(([,m])=>m);
    if(hit)current=hit[0];
    else{current=rows[0];homeStage=current.i;homeMark=null}
  }
  if(homeMark&&!current.marks.includes(homeMark)&&!(homeMark?.trail&&current.region.id===homeMark.region))homeMark=null;
  const selMark=homeMark||current.marks.find(m=>m.stage===homeStage)||null;
  const regionName=row=>row.plain?(row.stage.id?tOr('stage.'+row.stage.id+'.name',row.stage.name):row.stage.name)
    :row.stage.nation==='nz'?t('nz.'+row.region.id):trName(row.region.name);
  const pressed=(el,on)=>{
    el.classList.toggle('on',on);
    el.setAttribute('aria-pressed',String(on));
    el.disabled=homeStarting;
  };
  function choose(row,mark,focus){
    if(homeStarting)return;
    homeMapError='';
    homeStage=mark?.stage??row.i;
    homeMark=mark&&!mark.stage?mark:null;
    nzAllSites=false;
    input.value='';
    renderHome();
    const button=mark?list.querySelector('.on'):$('home-stages').querySelector('.on');
    if(mark&&button){
      const offset=button.getBoundingClientRect().top-list.getBoundingClientRect().top;
      if(offset<0||offset+button.offsetHeight>list.clientHeight)list.scrollTop+=offset;
    }
    const selected=$('home-stages').querySelector('.on'),container=$('home-stages');
    if(selected&&container.scrollHeight>container.clientHeight){
      const top=selected.getBoundingClientRect().top-container.getBoundingClientRect().top;
      if(top<30||top+selected.offsetHeight>container.clientHeight)container.scrollTop+=top-container.clientHeight/2;
    }
    if(focus)(button||random).focus({preventScroll:true});
  }
  const trailheads=row=>window.WELLINGTON_HD&&row.region?.id==='wellington'
    ?NATIONS.nz.park?.entries||[]:[];
  const regionButton=row=>{
    const total=row.marks.length+trailheads(row).length;
    const b=document.createElement('button'),img=document.createElement('img'),name=document.createElement('span'),count=document.createElement('small');
    b.type='button';b.dataset.nzRegion=row.region?.id||row.stage.id;
    img.src=stageThumb(row.i);img.alt='';img.draggable=false;
    name.textContent=regionName(row);
    count.textContent=row.plain?row.stage.tag:(total||'');
    b.title=row.plain?regionName(row):trName(row.region.name)+' · '+row.region.capital;
    b.setAttribute('aria-label',row.plain?regionName(row):regionName(row)+' · '+t('nz.count',{n:total}));
    b.append(img,name,count);
    pressed(b,row===current);
    b.onclick=e=>choose(row,null,!e.detail);
    return b;
  };
  // 分组列：JS 渲染组标题与列容器（各站共用同一挂载，组随在场内容自动增减）
  $('home-stages').replaceChildren(...groups.map(g=>{
    const col=document.createElement('div'),h=document.createElement('h3'),box=document.createElement('div');
    h.textContent=t(NZ_PICKER_LABELS[g]);
    box.className='nz-col';box.dataset.nzGroup=g;
    box.replaceChildren(...rows.filter(r=>r.group===g).map(regionButton));
    col.append(h,box);
    return col;
  }));
  random.onclick=e=>{choose(current,null,false);if(!e.detail)random.focus()};
  pressed(random,!selMark);
  random.hidden=!!current.plain;
  $('home-stage-name').textContent=selMark?homeMarkName(selMark):regionName(current);
  $('home-stage-detail').textContent=selMark?.model==='makarapeak'&&CAR_SPECS[settings.car]?.bicycle?
    regionName(current)+' · '+t('mtb.start'):selMark?regionName(current)+(selMark.stage?'':' · '+t('home.landmarks'))
    :current.plain?current.stage.tag+' · '+stageCardSub(current.stage):t('nz.random');
  if(window.WELLINGTON_HD)nzDeparturePreview(homeStage,selMark);
  else $('home-start-track').src=stageThumb(homeStage,selMark);
  function refresh(){
    scheduleHomeUrl();
    const words=navNormalizeWords(input.value).split(' ').filter(Boolean),search=!!words.length;
    const global=search||nzAllSites;
    nzPortraitJobs.length=0; // 列表整列重建，旧建像班次作废（按钮 isConnected 兜底）
    const key=[getLang(),input.value,nzAllSites,homeStage].join('|');
    const y=key===nzListKey?list.scrollTop:0;
    nzListKey=key;
    const items=[];
    for(const row of global?rows:[current]){
      const rowText=[row.region?.name||'',row.region?.capital||'',regionName(row)]
        .flatMap(nameAliases).map(navRoadSearchKey).join(' ');
      const matches=name=>{
        const text=[name,trName(name),rowText].flatMap(nameAliases).map(navRoadSearchKey).join(' ');
        return words.every(word=>text.includes(word));
      };
      if(row.plain){ // 普通赛道行只在搜索/全局清单里以目的地条目出现，平时靠分组按钮直选
        if(global&&matches('')){
          const button=document.createElement('button'),title=document.createElement('span'),tag=document.createElement('small');
          button.type='button';
          title.textContent=regionName(row);
          tag.textContent=row.stage.tag;
          button.append(title,tag);
          button.dataset.nzPlace=row.stage.id;
          pressed(button,false);
          button.onclick=e=>choose(row,null,!e.detail);
          items.push(button);
        }
        continue;
      }
      const marks=row.marks.filter(m=>!search||matches(m.n)||m.aliases&&matches(m.aliases));
      // Show trailheads directly in Wellington, without creating motor-road POIs.
      if(trailheads(row).length){
        const starts=trailheads(row).filter(entry=>
          !search||matches(entry.n)||matches(entry.aliases));
        if(search)marks.push(...starts);
        else if(CAR_SPECS[settings.car]?.bicycle)marks.unshift(...starts);
        else marks.push(...starts);
      }
      if(search&&matches(''))marks.unshift(null);
      for(const m of marks){
        const button=document.createElement('button'),title=document.createElement('span');
        button.type='button';
        title.textContent=m?homeMarkName(m):t('nz.random');
        // HD 目的地卡片带地标画像缩略图（已缓存的直接上，未缓存的排班逐帧建像）
        if(m&&window.WELLINGTON_HD&&!m.trail&&!m.stage){
          const img=document.createElement('img');img.alt='';img.draggable=false;
          const cached=nzPortraits.get(m.n);
          if(cached)img.src=cached;else nzPortraitJobs.push({img,mark:m});
          button.prepend(img);
        }
        button.append(title);
        if(global){
          const place=document.createElement('small');
          place.textContent=regionName(row);
          button.append(place);
        }
        button.dataset.nzPlace=m?.n||row.region.id;
        pressed(button,row===current&&(m===selMark||m?.stage===homeStage));
        button.onclick=e=>choose(row,m,!e.detail);
        items.push(button);
      }
    }
    $('nz-region').textContent=search?t('nz.results'):nzAllSites?t('nz.all'):regionName(current);
    $('nz-count').textContent=search||!current.plain?t('nz.count',{n:items.length}):'';
    const showCard=!global&&!current.plain&&!current.city;
    $('nz-sites').classList.toggle('has-card',showCard);
    card.hidden=!showCard;
    if(showCard){
      const [img,name,meta]=card.children;
      img.src=stageThumb(current.i);
      name.textContent=regionName(current);
      meta.textContent=[current.region.capital?trName(current.region.capital):'',t('nz.count',{n:items.length})].filter(Boolean).join(' · ');
    }
    all.textContent=global?t('nz.local'):t(allKey);
    pressed(all,global);
    if(current.plain&&!search){
      const p=document.createElement('p');
      p.textContent=stageCardSub(current.stage);
      list.replaceChildren(...items,p);
    }else{
      list.replaceChildren(...items);
      if(!items.length){
        const empty=document.createElement('p');
        empty.textContent=t(search?'nz.none':'nz.empty');
        list.append(empty);
      }
    }
    list.scrollTop=y;
    if(nzPortraitJobs.length&&!nzPortraitPumping){nzPortraitPumping=true;requestAnimationFrame(nzPumpPortraits)}
  }
  input.disabled=homeStarting;
  input.oninput=refresh;
  input.onkeydown=e=>{
    if(!['Escape','Enter','ArrowDown'].includes(e.key))return;
    e.stopPropagation();
    if(e.isComposing||e.keyCode===229)return;
    e.preventDefault();
    if(e.key==='Escape'){input.value='';nzAllSites=false;refresh();return}
    const first=list.querySelector('button');
    if(e.key==='Enter'&&first)first.click();
    else first?.focus();
  };
  all.onclick=()=>{nzAllSites=!nzAllSites&&!input.value;input.value='';refresh()};
  refresh();
}
