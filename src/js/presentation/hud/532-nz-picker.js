// New Zealand's sixteen regions share a world. Keep the region and landmark as
// one departure choice, independent of the currently streamed road window.
function nzRegionChoices(indices,marks){
  const regions=indices.map(i=>({i,region:STAGES[i].nat,marks:[]}));
  for(const m of marks){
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

let nzPickerRows,nzAllSites=false,nzListKey='';
function renderNzPicker(available){
  const input=$('nz-query'),list=$('nz-destinations'),all=$('nz-all'),random=$('nz-random');
  const indices=available.filter(i=>STAGES[i].nation==='nz'&&!STAGES[i].circuitTrack&&STAGES[i].nat?.outline?.length);
  nzPickerRows??=nzRegionChoices(indices,[...NATIONS.nz.cityEntries(),...NZ_EXTRA_LANDMARKS]);
  const rows=nzPickerRows,current=rows.find(row=>row.i===homeStage);
  if(!current)return;
  if(!current.marks.includes(homeMark)&&!(homeMark?.trail&&current.region.id===homeMark.region))homeMark=null;
  const regionName=row=>t('nz.'+row.region.id);
  const pressed=(el,on)=>{
    el.classList.toggle('on',on);
    el.setAttribute('aria-pressed',String(on));
    el.disabled=homeStarting;
  };
  function choose(row,mark,focus){
    if(homeStarting)return;
    homeMapError='';
    homeStage=row.i;
    homeMark=mark;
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
  const regionButton=row=>{
    const b=document.createElement('button'),img=document.createElement('img'),name=document.createElement('span'),count=document.createElement('small');
    b.type='button';b.dataset.nzRegion=row.region.id;
    img.src=stageThumb(row.i);img.alt='';img.draggable=false;
    name.textContent=regionName(row);
    count.textContent=row.marks.length||'';
    b.title=row.region.name+' · '+row.region.capital;
    b.setAttribute('aria-label',regionName(row)+' · '+t('nz.count',{n:row.marks.length}));
    b.append(img,name,count);
    pressed(b,row===current);
    b.onclick=e=>choose(row,null,!e.detail);
    return b;
  };
  for(const side of ['north','south']){
    $('nz-'+side).replaceChildren(...rows.filter(row=>row.region.region===side+'-island').map(regionButton));
  }
  random.onclick=e=>{choose(current,null,false);if(!e.detail)random.focus()};
  pressed(random,!homeMark);
  $('home-stage-name').textContent=homeMark?homeMarkName(homeMark):regionName(current);
  $('home-stage-detail').textContent=homeMark?.model==='makarapeak'&&CAR_SPECS[settings.car]?.bicycle?
    regionName(current)+' · '+t('mtb.start'):homeMark?regionName(current)+' · '+t('home.landmarks'):t('nz.random');
  nzDeparturePreview(homeStage,homeMark);
  function refresh(){
    const words=navNormalizeWords(input.value).split(' ').filter(Boolean),search=!!words.length;
    const global=search||nzAllSites;
    const key=[getLang(),input.value,nzAllSites,homeStage].join('|');
    const y=key===nzListKey?list.scrollTop:0;
    nzListKey=key;
    const items=[];
    for(const row of global?rows:[current]){
      const matches=name=>{
        const text=[name,trName(name),row.region.name,row.region.capital,regionName(row)].flatMap(nameAliases).map(navRoadSearchKey).join(' ');
        return words.every(word=>text.includes(word));
      };
      const marks=row.marks.filter(m=>!search||matches(m.n)||m.aliases&&matches(m.aliases));
      // Trail starts are shortcuts in search. Only the whole park counts
      // as a Wellington attraction in the region list.
      if(search&&row.region.id==='wellington'){
        for(const entry of NATIONS.nz.park?.entries||[]){
          if(matches(entry.n)||matches(entry.aliases))marks.push(entry);
        }
      }
      if(!search&&row===current&&homeMark?.trail)marks.push(homeMark);
      if(search&&matches(''))marks.unshift(null);
      for(const m of marks){
        const button=document.createElement('button'),title=document.createElement('span');
        button.type='button';
        title.textContent=m?homeMarkName(m):t('nz.random');
        button.append(title);
        if(global){
          const place=document.createElement('small');
          place.textContent=regionName(row);
          button.append(place);
        }
        button.dataset.nzPlace=m?.n||row.region.id;
        pressed(button,row===current&&m===homeMark);
        button.onclick=e=>choose(row,m,!e.detail);
        items.push(button);
      }
    }
    $('nz-region').textContent=search?t('nz.results'):nzAllSites?t('nz.all'):regionName(current);
    $('nz-count').textContent=t('nz.count',{n:items.length});
    all.textContent=global?t('nz.local'):t('nz.all');
    pressed(all,global);
    list.replaceChildren(...items);
    if(!items.length){
      const empty=document.createElement('p');
      empty.textContent=t(search?'nz.none':'nz.empty');
      list.append(empty);
    }
    list.scrollTop=y;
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
