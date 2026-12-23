const $ = s=>document.querySelector(s);
const photo = k=>'../photos/user-'+k+'.png';
const views=[
  ['9770','左前全车','车头到前挡的折点、侧窗下沿、红灰斜带和宽体轮拱。'],
  ['9754','右侧轮廓','后窗角落在后轴附近，肩线缓慢抬升。原图左边裁掉少量翼端。'],
  ['9766','左前近景','机盖左右两对风口、翼子板和细长镜座。'],
  ['9768','左后全车','上翼向下包住两端，下翼和尾窗之间保留间隙。'],
  ['9767','左后侧面','对照宽体后轮拱的垂直收边、门板斜带和侧裙。'],
  ['9755','车头','大中网和两侧红色导风口、下沿进气格与折角灯组。'],
  ['9764','前杠低机位','看中网上沿与机盖的间隔，以及进气口的红色内壁。'],
  ['9763','右前近景','检查另一侧的导风口和黑色图形。原图车头局部出框。'],
  ['9765','翼座近景','检查双层尾翼的开口、折回端板与中间两根支撑。'],
  ['9756','右后局部','对照后灯下沿、排气口和后扩散器竖鳍。'],
  ['track','林道赛段','一汽奥迪的林道行驶画面，用于复核低宽前脸、外扩轮拱和翼高。','../photos/audi-20-front-high.jpg'],
  ['profile','车展右侧','同为五门车身。展车轮胎和悬挂姿态与游戏碎石配置有差别。','../photos/exhibit-20-right.jpg'],
  ['head','车展正前','灯角、中网宽度和两侧开口。','../photos/exhibit-20-front.jpg'],
  ['tail','车展正后','尾翼宽度、尾门下缘和扩散器。','../photos/exhibit-20-rear.jpg'],
  ['toy-side','车模侧面','拓意 1∶64 右侧，比较红灰带的走向。','../docs/xcartoys/right.webp'],
  ['toy-front','车模前斜','拓意 1∶64 左前，比较风斗、通风口和腰线。','../docs/xcartoys/front-quarter.webp'],
  ['toy-rear','车模后斜','拓意 1∶64 右后，比较尾翼与尾门的相对位置。','../docs/xcartoys/rear-quarter.webp']
].map(([id,name,info,src])=>({id,name,info,src:src||photo(id)}));

function tile(parent,src,label,cls=''){
  const a=document.createElement('a');
  a.href=src;a.target='_blank';
  a.innerHTML='<figure>'+(cls?'<div class="frame '+cls+'">':'')+
    '<img alt="'+label+'" loading="lazy" src="'+src+'">'+(cls?'</div>':'')+
    '<figcaption>'+label+'</figcaption></figure>';
  $(parent).append(a);
}

function images({id,name,src},ver){
  const [p,[w,h],[x,y,cw,ch]]=cameras[id];
  // The press image was fitted in a crop. Use the uncropped, native file here.
  const [W,H,X,Y]=id==='track'?[2880,1500,1448,408]:[w,h,x,y];
  const style='width:'+W/cw*100+'%;left:'+(-X/cw*100)+'%;top:'+(-Y/ch*100)+'%';
  const ref='<img class="photo" alt="'+name+'参考" src="'+src+'" style="'+style+'">';
  const link='match/'+ver+'-'+id+'.png';
  const car='<img class="car" alt="'+name+'模型" src="'+link+'">';
  const frame=body=>'<div class="frame" style="aspect-ratio:'+cw+'/'+ch+'">'+body+'</div>';
  const label=/^97/.test(id)?'IMG_'+id:id==='track'?'一汽奥迪':id.startsWith('toy')?'拓意 1∶64':'广州车展';
  const model=ver==='after'?'本次重建':'上版模型';
  const title=label==='拓意 1∶64'?'车模':id==='track'?'赛道图':'实车';
  const figure=(left,right,html)=>'<figure><figcaption><b>'+left+'</b><span>'+right+'</span></figcaption>'+frame(html)+'</figure>';
  const pair=figure(title+'　·　'+name,label,ref)+figure('游戏模型　·　'+model,'近似同机位',car);
  return {ref,car,frame,pair,link,label,p};
}

let current=0,version='after',mode='pair';
const slider=$('input[type=range]');
function mix(){
  if(mode==='pair')return;
  const boundary=100-Number(slider.value);
  if(mode==='overlay')$('#stage .car').style.opacity=slider.value/100;
  if(mode==='wipe'){
    $('#stage .car').style.clipPath='inset(0 0 0 '+boundary+'%)';
    $('#stage .mark').style.left=boundary+'%';
  }
}

function active(root,choice){
  for(const b of $(root).querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.value===choice));
}

function draw(){
  const {id,info,src}=views[current];
  const {ref,car,frame,pair,p,link,label}=images(views[current],version);
  const stage=$('#stage');
  stage.className=mode==='pair'?'compare':mode;
  stage.innerHTML=mode==='pair'?pair:frame(ref+car+(mode==='wipe'?'<div class="mark"></div>':''));
  $('#range').hidden=mode==='pair';
  if(mode==='wipe'){
    const f=$('#stage .frame');
    const drag=e=>{
      const r=f.getBoundingClientRect();
      slider.value=Math.round(100*(1-(e.clientX-r.left)/r.width));mix();
    };
    f.onpointerdown=e=>{e.preventDefault();f.setPointerCapture(e.pointerId);drag(e)};
    f.onpointermove=e=>{if(f.hasPointerCapture(e.pointerId))drag(e)};
  }
  mix();
  $('#choice').value=id;
  active('#shots',id);active('#ver',version);active('#mode',mode);
  const thumb=$('#shots [aria-pressed=true]');
  $('#shots').scrollLeft=thumb.offsetLeft-$('#shots').offsetLeft-10;
  $('#caption').textContent=info;
  $('#meta').textContent=label+'　·　估计水平角 '+p[0].toFixed(1)+'°，仰俯角 '+p[1].toFixed(1)+'°，横滚角 '+p[2].toFixed(1)+'°。水平角以车头为零，正值为车辆左侧。';
  $('#raw').href=src;$('#rendered').href=link;
}

function button(where,text,value,fn){
  const b=document.createElement('button');b.value=value;b.textContent=text;
  b.onclick=fn;$(where).append(b);
}

function showTab(id){
  for(const panel of document.querySelectorAll('main>section'))panel.hidden=panel.id!==id;
  active('nav',id);
}

function init(){
  for(const [id,n] of [['angles','同机位对照'],['geometry','标准版与四视图'],['garage','改前改后'],['sources','电影与细节']]){
    button('nav',n,id,()=>showTab(id));
  }
  for(const [i,v] of views.entries()){
    $('#choice').add(new Option((i+1)+' / '+views.length+'　'+v.name,v.id));
    button('#shots',v.name,v.id,()=>{current=i;draw()});
  }
  const step=n=>{current=(current+n+views.length)%views.length;draw()};
  $('#choice').onchange=e=>{current=e.target.selectedIndex;draw()};
  $('#prev').onclick=()=>step(-1);$('#next').onclick=()=>step(1);
  for(const b of document.querySelectorAll('#mode button'))b.onclick=()=>{mode=b.value;draw()};
  for(const b of document.querySelectorAll('#ver button'))b.onclick=()=>{version=b.value;draw()};
  slider.oninput=mix;
  document.addEventListener('keydown',e=>{
    if($('#angles').hidden||['INPUT','SELECT'].includes(e.target.tagName))return;
    if(e.key==='ArrowLeft')step(-1);
    if(e.key==='ArrowRight')step(1);
  });
  for(const [id,n] of [['side','侧视'],['top','俯视'],['front','正视'],['rear','后视']]){
    tile('#drawings','model-'+id+'.png',n+' · 原厂图叠合');
  }
  for(const [id,n] of [['before','游戏最初版本'],['old','上版模型'],['after','本次重建']]){
    for(const [a,d] of [['front','左前'],['rear','左后']])tile('#studios',id+'-'+a+'.png',n+' · '+d);
  }
  for(const [id,n] of [['drive','追尾视角'],['top','高机位'],['head','车头'],['tail','车尾'],['threequarter','右前'],['side','近侧视']]){
    tile('#studios','after-'+id+'.png','本次重建 · '+n);
  }
  for(const [id,n] of [['side','游戏原配 · 205/65 R15'],['road-rims','可选轮组 · 215/50 R17'],
    ['rear','车库后斜'],['repaint','蓝色车漆测试']]){
    tile('#vehicle','match/'+id+'.png',n);
  }
  for(const [id,n] of [['blender','前斜'],['blender-side','正侧'],['blender-rear','后斜']]){
    tile('#blender',id+'.png','Blender · '+n);
  }
  tile('#gameplay','match/card.png','游戏 · 选车缩略图');
  tile('#gameplay','match/running.png','游戏 · 惠灵顿赛段');
  for(const t of ['27-45','39-07','39-11','46-92','52-06','57-55']){
    tile('#film','../photos/trailer-'+t+'.jpg','预告片 · '+t.replace('-','.')+' 秒');
  }
  tile('#film','../photos/audi-20-front-high.jpg','一汽奥迪 · 林道前斜');
  tile('#film','../photos/audi-20-rear-action.jpg','一汽奥迪 · 赛道后斜');
  tile('#film','../photos/set-20-front-detail.png','制作记录 · 前脸');
  tile('#film','../photos/set-20-rear-quarter.png','制作记录 · 后翼');
  for(const [id,n] of [[9771,'灯角与风口'],[9769,'侧窗与后轮拱'],[9761,'车模机盖'],[9757,'车模左侧'],[9758,'车模右侧'],[9759,'车模后斜'],[9760,'车模发动机舱'],[9762,'车模前杠'],[9756,'扩散器与尾翼']]){
    tile('#details',photo(id),'IMG_'+id+' · '+n,id===9771||id===9769?'detail':'phone');
  }
  function openLink(){
    const [target,layout,revision]=location.hash.slice(1).split('/');
    const index=views.findIndex(v=>v.id===target);
    current=index<0?0:index;
    mode=['overlay','wipe'].includes(layout)?layout:'pair';
    version=revision==='old'?'old':'after';
    const tab=['geometry','garage','sources'].includes(target)?target:'angles';
    showTab(tab);
    draw();
  }
  openLink();
  window.addEventListener('hashchange',openLink);
}

if(location.search.includes('poster')){
  document.body.classList.add('isPoster');
  for(const id of ['9770','9768']){
    const view=views.find(v=>v.id===id);
    $('#rows').insertAdjacentHTML('beforeend','<div class="compare">'+images(view,'after').pair+'</div>');
  }
}else init();
