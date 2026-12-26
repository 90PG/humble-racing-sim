// 统一操作面板：动作目录生成手柄改键、键盘标注和菜单提示。
let controlsFeedback=null;
function controlsMessage(key,vars={},error=false){controlsFeedback={key,vars,error}}
function controlsNode(tag,className,text){
  const el=document.createElement(tag);if(className)el.className=className;
  if(text!==undefined)el.textContent=text;return el;
}
function controlsKeys(parent,keys){
  const labels=[...new Set(keys.map(key=>RallyRuntime.keyboardKeyLabel(key)))];
  labels.forEach((label,index)=>{
    if(index)parent.append(document.createTextNode(' / '));
    parent.append(controlsNode('kbd','',label));
  });
}
// 正视图的轮廓与控制件位置分别按实物绘制。输入编号使用 Gamepad 标准映射。
const SVG_NS='http://www.w3.org/2000/svg';
// Player's perspective in both views: the left trigger stays on the left.
const PAD_OUTLINES={
  xbox:'M180 94 H123 Q84 80 61 112 C38 145 13 228 20 273 Q23 297 48 303 C62 303 94 246 116 242 H244 C266 246 298 303 312 303 Q337 297 340 273 C347 228 322 145 299 112 Q276 80 237 94 Z',
  'xbox-one':'M180 98 H137 Q124 86 101 91 Q70 97 58 121 C35 171 11 244 24 276 Q30 295 54 300 L104 253 Q115 244 130 244 H230 Q245 244 256 253 L306 300 Q330 295 336 276 C349 244 325 171 302 121 Q290 97 259 91 Q236 86 223 98 Z',
  dualsense:'M180 91 Q113 91 62 104 C41 137 13 229 31 284 Q35 300 72 303 Q97 229 118 232 H242 Q263 229 288 303 Q325 300 329 284 C347 229 319 137 298 104 Q247 91 180 91 Z',
  'switch-pro':'M180 97 H119 Q84 87 60 115 C39 147 12 235 20 272 Q28 302 58 299 C81 296 95 238 122 235 H238 C265 238 279 296 302 299 Q332 302 340 272 C348 235 321 147 300 115 Q276 87 241 97 Z',
  generic:'M180 98 H110 Q63 91 48 149 C25 219 6 285 43 298 C77 310 90 233 120 233 H240 C270 233 283 310 317 298 C354 285 335 219 312 149 Q297 91 250 98 Z'
};
const PAD_LAYOUTS={
  xbox:{family:'xbox',face:[264,149,23,11],dpad:[137,200],sticks:[[96,149],[222,199]],dpadScale:1.13},
  'xbox-one':{family:'xbox',face:[261,152,23,11],dpad:[138,201],sticks:[[99,152],[221,200]],dpadScale:1.14},
  dualsense:{family:'playstation',face:[274,153,23,11],dpad:[86,153],sticks:[[131,199],[229,199]],dpadScale:1.34},
  'switch-pro':{family:'nintendo',face:[264,145,23,11],dpad:[135,193],sticks:[[95,145],[225,193]],dpadScale:1.25},
  generic:{family:'generic',face:[265,151,25,12],dpad:[95,151],sticks:[[131,199],[229,199]],dpadScale:1.25}
};
const PAD_DPAD_CAPS={
  disc:'M-6 -17 L-13 -17 L-8 -22 Q0 -26 8 -22 L13 -17 H6 V-8 L0 -3 L-6 -8 Z',
  cross:'M-6 -6 V-19 H6 V-6 L0 0 Z',
  split:'M-7 -8 V-17 Q-7 -20 -4 -20 H4 Q7 -20 7 -17 V-8 L0 -5 Z',
};
const PAD_PS_SYMBOLS=['M-3.5 -3.5 L3.5 3.5 M3.5 -3.5 L-3.5 3.5','M4 0 A4 4 0 1 0 -4 0 A4 4 0 1 0 4 0',
  'M-3.6 -3.6 H3.6 V3.6 H-3.6 Z','M0 -4.5 L4.4 3.5 H-4.4 Z'];
let previewPad='',previewDevice='',padDiagramKey='',padDiagramSpots=[],padDiagramNubs=[];
function svgNode(tag,attrs,text){
  const node=document.createElementNS(SVG_NS,tag);
  for(const [name,value] of Object.entries(attrs))node.setAttribute(name,value);
  if(text!==undefined)node.textContent=text;
  return node;
}
function buildPadDiagram(model){
  const root=$('pad-diagram');if(!root)return;
  padDiagramSpots=[];padDiagramNubs=[];
  const svg=svgNode('svg',{viewBox:'0 0 360 312','aria-hidden':'true',class:'pad-figure pad-figure-'+model});
  const {family,face,dpad,sticks,dpadScale=1}=PAD_LAYOUTS[model];
  const outline=PAD_OUTLINES[model];
  const name=index=>RallyRuntime.padButtonName(index,family)||('B'+index);
  const label=(parent,x,y,value,cls='spot-label')=>parent.append(svgNode('text',{x,y,class:cls},value));
  const spot=(index,tag,attrs,legend=name(index))=>{
    const group=svgNode('g',{class:'pad-spot','data-pad-spot':index,'data-pad-label':legend});
    group.append(svgNode(tag,{...attrs,class:'pad-cap'}));
    padDiagramSpots.push({el:group,index});
    svg.append(group);
    return group;
  };
  const pill=(index,x,y,width,height,value=name(index))=>{
    const cap=spot(index,'rect',{x,y,width,height,rx:height/3});
    cap.classList.add('pad-center-button');
    label(cap,x+width/2,y+height/2+2.5,value,'spot-label spot-label-small');
  };
  const round=(index,cx,cy,r,value=name(index))=>{
    const cap=spot(index,'circle',{cx,cy,r});
    cap.classList.add('pad-center-button');
    label(cap,cx,cy+2.8,value,'spot-label spot-label-small');
  };
  const ps=model==='dualsense',sw=model==='switch-pro',one=model==='xbox-one';
  const path=(d,cls,transform='')=>svg.append(svgNode('path',{d,class:cls,transform}));
  const gradient=svgNode('linearGradient',{id:'pad-finish',x2:'0%',y2:'100%'});
  for(const [offset,color] of [['0%','#fff5'],['35%','#ffffff08'],['100%','#0003']])
    gradient.append(svgNode('stop',{offset,'stop-color':color}));
  svg.append(gradient);
  const top=ps?'M85 8 Q44 8 41 41 Q42 78 94 78 H266 Q318 78 319 41 Q316 8 275 8 L238 23 H122 Z':
    sw?'M40 56 Q52 4 111 12 L125 22 H235 L249 12 Q308 4 320 56 L288 73 H72 Z':
    'M30 49 Q40 9 76 6 L116 25 H244 L284 6 Q320 9 330 49 Q300 75 256 75 H104 Q60 75 30 49Z';
  path(top,'pad-shell-top');path(top,'pad-finish');
  if(ps){
    path('M118 69 L121 54 H239 L242 69 Q180 81 118 69Z','pad-light-bar');
    path('M120 70 L124 56 H236 L240 70 Q180 81 120 70Z','pad-shell-top');
  }
  if(!ps)svg.append(svgNode('circle',{cx:sw?151:150,cy:42,r:5,class:'pad-well'}));
  svg.append(svgNode('rect',{x:168,y:37,width:24,height:10,rx:one?1:5,class:'pad-port'}));
  path('M174 42 H186','pad-arrow');
  const trigger=ps?'M63 39 Q64 5 83 5 Q106 5 107 39 Z':sw?'M49 41 Q54 11 109 11 L122 38 Z':
    'M51 40 Q52 5 74 5 Q96 3 104 39 Z';
  const bumper=ps?'M63 42 H107 V61 Q105 72 83 72 Q63 72 63 58Z':sw?
    'M44 45 L122 42 L130 66 Q77 71 44 56 Z':'M44 44 L107 42 Q124 44 126 69 Q69 72 44 54 Z';
  for(const side of [0,1]){
    const mirror=side?'translate(360 0) scale(-1 1)':'';
    for(const [index,d,x,y,cls] of [[6,trigger,sw?89:81,29,'pad-shoulder'],[4,bumper,87,60,'pad-bumper']]){
      const cap=spot(index+side,'path',{d,transform:mirror});
      cap.classList.add(cls);
      label(cap,side?360-x:x,y,name(index+side));
      if(index===6)cap.append(svgNode('rect',{x:side?260:65,y:33,rx:1.5,width:0,height:3,class:'pad-travel'}));
    }
    path('M63 111 Q64 85 117 88 L119 105 Z','pad-shell-edge',mirror);
  }
  path(outline,'pad-shell-edge','translate(0 3)');path(outline,'pad-shell');path(outline,'pad-finish');
  if(ps){
    path('M116 103 L244 103 Q240 179 287 184 Q259 191 251 211 L306 301 L288 303 Q262 231 242 232 H118 Q98 231 72 303 L54 301 L109 211 Q101 191 73 184 Q120 179 116 103Z','pad-center-panel');
    path('M113 101 H247 L236 158 Q235 171 221 171 H139 Q125 171 124 158Z','pad-light-bar');
  }else if(sw){
    for(const mirror of ['','translate(360 0) scale(-1 1)'])
      path('M42 169 L109 239 C94 246 80 297 58 299 Q28 302 20 272 Q15 240 42 169Z','pad-center-panel',mirror);
  }else if(one)path('M76 105 Q107 90 126 100 L136 103 H224 L234 100 Q253 90 284 105 L250 102 L218 136 H142 L110 102Z','pad-center-panel');
  const [dpadX,dpadY]=dpad;
  const dpadShape=model==='xbox'?'disc':sw||one?'cross':'split';
  if(dpadShape==='disc')svg.append(svgNode('circle',{cx:dpadX,cy:dpadY,r:24,class:'pad-disc'}));
  if(dpadShape==='cross'){
    svg.append(svgNode('path',{d:'M-7 -20 H7 V-7 H20 V7 H7 V20 H-7 V7 H-20 V-7 H-7 Z',transform:`translate(${dpadX} ${dpadY})`,class:'pad-dpad-cross'}));
  }
  for(const [index,angle] of [[12,0],[13,180],[14,270],[15,90]]){
    const direction=spot(index,'path',{d:PAD_DPAD_CAPS[dpadShape]});
    direction.classList.add('pad-direction');
    direction.setAttribute('transform',`translate(${dpadX} ${dpadY}) rotate(${angle}) scale(${dpadScale})`);
    direction.append(svgNode('path',{d:'M-2.5 -13 L0 -16 L2.5 -13',class:'pad-arrow'}));
  }

  const [cx,cy,gap,r]=face;
  for(const [index,x,y] of [[0,cx,cy+gap],[1,cx+gap,cy],[2,cx-gap,cy],[3,cx,cy-gap]]){
    const button=spot(index,'circle',{cx:x,cy:y,r});
    button.classList.add('pad-face','pad-face-'+index);
    if(model==='dualsense'){
      button.append(svgNode('path',{d:PAD_PS_SYMBOLS[index],transform:`translate(${x} ${y})`,class:'pad-symbol'}));
    }else{
      label(button,x,y+3.4,name(index));
    }
  }

  if(ps){
    const touch=spot(17,'path',{d:'M115 99 Q180 89 245 99 L232 155 Q231 166 219 166 H141 Q129 166 128 155Z'},'Touch pad');
    touch.classList.add('pad-touch-surface');
    for(let i=-2;i<=2;i++)for(const y of [175,179])
      svg.append(svgNode('circle',{cx:180+5*i,cy:y,r:1.2,class:'pad-speaker-dot'}));
    pill(8,101,110,10,17,'');pill(9,249,110,10,17,'');
    path('M102 105 l-2 -4 M106 105 v-5 M110 105 l2 -4 M250 100 h8 M250 103 h8 M250 106 h8','pad-grip');
    round(16,180,198,10,'PS');
    svg.append(svgNode('rect',{x:170,y:216,width:20,height:5,rx:2,class:'pad-mute'}));
  }else if(family==='xbox'){
    round(16,180,116,12,'');
    svg.lastChild.append(svgNode('path',{d:'M173 110 Q180 112 187 123 M187 110 Q180 112 173 123',fill:'none',stroke:'#fff7ea','stroke-width':2}));
    round(8,156,150,9,'');
    svg.lastChild.append(svgNode('path',{d:'M155 149 h6 v5 h-6 Z M153 151 h-2 v-5 h6 v2',class:'pad-arrow'}));
    round(9,204,150,9,'≡');
    if(!one){
      pill(17,166,167,28,15,'');
      svg.lastChild.append(svgNode('path',{d:'M175 174 v4 h10 v-4 M180 176 v-6 m-3 3 3-3 3 3',class:'pad-arrow'}));
    }
  }else if(sw){
    round(8,140,123,9);round(9,220,123,9);
    round(16,204,148,10,'⌂');pill(17,148,140,16,16,'▣');
  }else{
    pill(8,128,131,28,18);pill(9,204,131,28,18);pill(16,164,151,32,18);
  }
  sticks.forEach(([cx,cy],index)=>{
    const axisX=index*2,axisY=axisX+1;
    svg.append(svgNode('circle',{cx,cy,r:22,class:'pad-well'}));
    const stick=spot(10+index,'circle',{cx,cy,r:15});
    stick.classList.add('pad-stick');
    stick.append(svgNode('circle',{cx,cy,r:11,class:'pad-stick-ring'}));
    padDiagramNubs.push({el:stick,axisX,axisY});
  });
  root.replaceChildren(svg);
}
function diagramModel(pad){
  if(previewDevice!==pad?.id){previewDevice=pad?.id;previewPad=''}
  return previewPad||RallyRuntime.detectPadModel(pad?.id);
}
function changePadDiagram(){
  if(game.input.capturing)return;
  const pad=game.input.gamepad,model=diagramModel(pad);
  if(RallyRuntime.detectPadModel(pad.id)!=='generic')return;
  const models=['generic','xbox','xbox-one','dualsense','switch-pro'];
  previewPad=models[(models.indexOf(model)+1)%models.length];
  syncControlsPanel();haptics.tick('move');
}
function syncPadDiagramBox(pad,model){
  const box=$('pad-diagram-box');if(!box)return;
  const key=model+'-'+pad.id;
  if(key===padDiagramKey)return;
  padDiagramKey=key;
  box.hidden=padTab===2;
  const title=$('pad-family');
  title.textContent=t('controls.model.'+model);
  title.disabled=RallyRuntime.detectPadModel(pad.id)!=='generic';
  title.title=title.disabled?pad.id:padText('切换示意图，不更改实际键位','Cycle diagram without changing assignments');
  buildPadDiagram(model);highlightPadBinding();
}
function syncPadDiagramLive(pad){
  for(const {el,index} of padDiagramSpots){
    const value=pad.buttons[index]||0;
    const trigger=index===6||index===7;
    el.classList.toggle('on',value>(trigger ? .03 : .4));
    if(trigger&&el.lastChild.getAttribute('width')!==String(35*value))el.lastChild.setAttribute('width',String(35*value));
  }
  for(const {el,axisX,axisY} of padDiagramNubs){
    const rawX=pad.axes[axisX]||0,rawY=pad.axes[axisY]||0;
    const dead=padTab===3?0:settings.padDeadzone;
    const dx=Math.abs(rawX)>dead?rawX:0,dy=Math.abs(rawY)>dead?rawY:0;
    el.classList.toggle('tilted',dx!==0||dy!==0);
    const transform=`translate(${(dx*6).toFixed(2)} ${(dy*6).toFixed(2)})`;
    if(el.getAttribute('transform')!==transform)el.setAttribute('transform',transform);
  }
}
let controlsBindingFamily='';
function padBindingFamily(pad,model){
  if(pad?.mapping!=='standard')return 'generic';
  const family=RallyRuntime.detectPadFamily(pad.id);
  return family==='generic'?PAD_LAYOUTS[model].family:family;
}
function padLegend(binding,family){
  if(!binding)return t('controls.unbound');
  const {type,index,sign}=binding;
  if(type==='button')return RallyRuntime.padButtonName(index,family)||'B'+index;
  if(index>3||game.input?.gamepad?.mapping!=='standard')return RallyRuntime.gamepadBindingLabel(binding,t,family);
  const stick=index<2?padText('左杆','LS'):padText('右杆','RS');
  return stick+' '+(index%2?'↕':'↔')+(sign<0?padText(' 反向',' Inverted'):'');
}
function highlightPadBinding(){
  const id=document.activeElement?.closest('.pad-row')?.dataset.padRow;
  const binding=padTab===1&&id&&settings[editPadProfile]?.[id];
  const target=binding&&binding.type==='axis'?(binding.index<4?10+Math.floor(binding.index/2):null):binding?.index;
  for(const {el,index} of padDiagramSpots)el.classList.toggle('linked',index===target);
}
function syncPadMeters(pad,family){
  const rows=$('pad-test').querySelectorAll('output');
  const keys=[];
  pad.buttons.forEach((v,i)=>{if(v>.1)keys.push(RallyRuntime.padButtonName(i,family)||'B'+i)});
  rows.forEach((out,i)=>{
    const x=pad.axes[2*i]||0,y=pad.axes[2*i+1]||0;
    const v=i<2?Math.min(1,Math.hypot(x,y)):pad.buttons[4+i]||0;
    const text=!pad.connected?'—':i===4?keys.join('  ·  ')||'—':i<2?
      'X '+x.toFixed(2)+'   Y '+y.toFixed(2):Math.round(v*100)+'%';
    if(text!==out.textContent)out.textContent=text;
    if(i<4)out.parentNode.style.setProperty('--level',100*v+'%');
  });
}
function syncPadBindingLabels(family,menuFamily){
  const key=family+':'+menuFamily;
  if(controlsBindingFamily===key)return;
  controlsBindingFamily=key;
  for(const bind of $('pad-bindings').querySelectorAll('[data-pad-remap]')){
    if(bind.getAttribute('aria-pressed')==='true')continue;
    bind.textContent=padLegend(settings[editPadProfile][bind.dataset.padRemap],family);
    bind.setAttribute('aria-label',t('controls.remap',{action:bind.previousElementSibling.textContent})+' · '+bind.textContent);
  }
  for(const label of $('menu-bindings').querySelectorAll('[data-pad-index],[data-pad-role]')){
    if(label.dataset.padRole)label.dataset.padIndex=RallyRuntime.menuPadButtons(menuFamily)[label.dataset.padRole];
    label.textContent=RallyRuntime.padButtonName(Number(label.dataset.padIndex),menuFamily);
  }
}
function syncControlsPanel(){
  const status=$('pad-status');if(!status||!game.input)return;
  if(!$('panel').classList.contains('open'))return;
  const pad=game.input.gamepad,pads=game.input.pads;
  const model=diagramModel(pad);
  const text=pad.connected?padText('已连接','Connected'):t('controls.disconnected');
  if(status.textContent!==text)status.textContent=text;
  status.classList.toggle('connected',pad.connected);
  status.title=pad.connected?pad.id:'';
  const others=pads.filter(item=>!item.active);
  const othersEl=$('pad-others');
  if(othersEl){
    othersEl.hidden=!pad.connected||!others.length;
    const list=others.map(item=>`#${item.index} ${item.id}`).join(' · ');
    const line=t('controls.others',{list});
    if(othersEl.textContent!==line)othersEl.textContent=line;
  }
  const note=$('pad-note');
  if(note){
    const key=pad.connected&&pad.mapping!=='standard'?'controls.note.nonstandard'
      :pad.connected&&model==='switch-pro'?'controls.note.nintendoTriggers':'controls.diagram.note';
    const line=previewPad&&previewPad!=='generic'?padText('手动预览 · 仅切换示意图，实际键位保持不变。','Preview only · assignments are unchanged.'):t(key);
    if(note.textContent!==line)note.textContent=line;
  }
  syncPadBindingLabels(padBindingFamily(pad,model),RallyRuntime.detectPadFamily(pad.id));
  syncPadDiagramBox(pad,model);
  syncPadDiagramLive(pad);
  if(padTab===3)syncPadMeters(pad,padBindingFamily(pad,model));
  const rumble=$('pad-rumble');
  if(rumble&&rumble.checked!==(settings.rumble!==false))rumble.checked=settings.rumble!==false;
}
function renderControlsPanel(){
  const padRoot=$('pad-bindings');if(!padRoot)return;
  const capturing=game.input?.capturing||null;
  const pad=game.input?.gamepad;
  const model=diagramModel(pad);
  const family=padBindingFamily(pad,model);
  renderPadOptions();
  padRoot.replaceChildren();
  for(const group of RallyRuntime.CONTROL_GROUPS){
    const actions=RallyRuntime.BINDABLE_ACTIONS.filter(action=>action.group===group);
    if(!actions.length)continue;
    const section=controlsNode('section','pad-group');
    section.append(controlsNode('h4','',t('controls.group.'+group)));
    for(const action of actions){
      const row=controlsNode('div','pad-row'+(capturing===action.id?' capturing':''));
      row.dataset.padRow=action.id;
      const name=editPadProfile==='padBindings'&&['leanX','leanY'].includes(action.id)?
        padText('环视','Look')+' '+action.id.slice(-1):t(action.label),label=controlsNode('span','pad-action',name);

      const binding=settings[editPadProfile][action.id];
      const bind=controlsNode('button','btn pad-bind',capturing===action.id?t('controls.listening'):padLegend(binding,family));
      bind.type='button';bind.disabled=!!capturing&&capturing!==action.id;bind.dataset.padRemap=action.id;
      bind.setAttribute('aria-label',t('controls.remap',{action:name})+' · '+bind.textContent);
      if(capturing===action.id)bind.setAttribute('aria-pressed','true');
      const clear=controlsNode('button','pad-clear',t('controls.clearLabel'));clear.type='button';clear.dataset.padClear=action.id;
      clear.disabled=!binding||!!capturing;clear.title=t('controls.clear',{action:name});
      clear.setAttribute('aria-label',clear.title);
      row.append(label,bind,clear);section.append(row);
    }
    padRoot.append(section);
  }
  const reset=$('pad-reset');if(reset)reset.disabled=!!capturing;
  const feedback=$('controls-feedback');
  feedback.textContent=controlsFeedback?t(controlsFeedback.key,controlsFeedback.vars):'';
  feedback.classList.toggle('error',!!controlsFeedback?.error);

  const menu=$('menu-bindings');menu.replaceChildren();
  for(const [label,padKeys,keyboardKeys] of [
    ['controls.menuMove',[12,13,14,15],['ArrowUp','ArrowDown','ArrowLeft','ArrowRight']],
    ['controls.menuTabs',[4,5],['KeyQ','KeyE','PageUp','PageDown']],
    ['controls.menuConfirm',['confirm'],['Enter','NumpadEnter']],
    // Options / + 在首页出发、在输入框提交，不能标成通用返回键。
    ['controls.menuBack',['back'],['Escape']],
  ]){
    menu.append(controlsNode('span','',t(label)));
    const detail=controlsNode('span');
    const pad=document.createElement('span');pad.className='menu-pad-keys';
    padKeys.forEach((key,index)=>{if(index)pad.append(document.createTextNode(' / '));
      const cap=controlsNode('kbd');
      if(typeof key==='string')cap.dataset.padRole=key;
      else cap.dataset.padIndex=key;
      pad.append(cap)});
    const keyboard=document.createElement('span');controlsKeys(keyboard,keyboardKeys);
    detail.append(pad,document.createTextNode(' · '),keyboard);menu.append(detail);
  }

  const keyboard=$('keyboard-bindings');keyboard.replaceChildren();
  for(const group of RallyRuntime.CONTROL_GROUPS){
    const actions=RallyRuntime.CONTROL_ACTIONS.filter(action=>action.help&&action.group===group);
    if(!actions.length)continue;
    const section=controlsNode('section','keyboard-group');section.append(controlsNode('h4','',t('controls.group.'+group)));
    for(const action of actions){
      const row=controlsNode('div','keyboard-row');row.append(controlsNode('span','',t(action.label)));
      const detail=controlsNode('span');controlsKeys(detail,action.keys);
      if(action.description){const note=controlsNode('small');note.innerHTML=t(action.description);detail.append(note)}
      row.append(detail);section.append(row);
    }
    keyboard.append(section);
  }
  padDiagramKey=''; // 语言切换后强制重建示意图与标签
  controlsBindingFamily='';syncControlsPanel();syncControlShortcuts();
}
function syncControlShortcuts(){
  const actions={'cycle-camera':'camera',reset:'reset','rs-drift':'rsDrift','toggle-roof':'roof',
    'toggle-popups':'popups','toggle-drive':'driveMode','next-stage':'nextStage','regen-stage':'regenStage',
    'pause-toggle':'pause',controls:'help'};
  for(const [name,id] of Object.entries(actions)){
    const action=RallyRuntime.CONTROL_ACTION[id],code=action?.keys?.[0];if(!code)continue;
    document.querySelectorAll(`[data-action="${name}"]`).forEach(button=>{
      const key=button.querySelector('kbd');if(key)key.textContent=RallyRuntime.keyboardKeyLabel(code);
      if(button.hasAttribute('aria-keyshortcuts'))button.setAttribute('aria-keyshortcuts',RallyRuntime.keyboardKeyLabel(code));
    });
  }
}
function focusPadAction(id){
  const button=document.querySelector(`[data-pad-remap="${id}"]`);
  button?.focus({preventScroll:true});button?.scrollIntoView({block:'nearest'});
}
function savePadBindings(id){
  saveSettings();renderControlsPanel();
  if(id)focusPadAction(id);
}
function startPadCapture(id){
  controlsFeedback=null;
  game.input.captureBinding(id,result=>{
    if(result.cancelled){controlsMessage('controls.cancelled');renderControlsPanel();if($('panel').classList.contains('open'))focusPadAction(id);return}
    const assigned=RallyRuntime.reassignPadBinding(settings[editPadProfile],id,result.binding);
    if(!assigned.ok){
      controlsMessage('controls.conflict',{action:t(RallyRuntime.CONTROL_ACTION[assigned.conflict]?.label||'')},true);
      renderControlsPanel();focusPadAction(id);return;
    }
    settings[editPadProfile]=assigned.bindings;
    const name=t(RallyRuntime.CONTROL_ACTION[id].label);
    if(assigned.swapped)controlsMessage('controls.swapped',{action:name,other:t(RallyRuntime.CONTROL_ACTION[assigned.swapped].label)});
    else controlsMessage('controls.saved',{action:name});
    savePadBindings(id);
  });
  renderControlsPanel();focusPadAction(id);
}
function bindControlsPanel(){
  $('pad-family').onclick=changePadDiagram;
  $('panel').addEventListener('focusin',()=>{highlightPadBinding();if(!padTab)drawPadCurve()});
  $('panel').addEventListener('keydown',e=>{
    if(e.key==='Tab'){
      e.preventDefault();e.stopPropagation();
      const items=overlayFocusables($('panel')),i=items.indexOf(document.activeElement);
      if(items.length)items[(i+(e.shiftKey?-1:1)+items.length)%items.length].focus();
    }
    if(padTab===2&&['ArrowDown','ArrowUp'].includes(e.key)){
      e.preventDefault();e.stopPropagation();$('pad-scroll').scrollBy({top:e.key==='ArrowDown'?100:-100});
    }
  });
  document.addEventListener('click',event=>{
    if(game.input?.capturing)return;
    const remap=event.target.closest('[data-pad-remap]');
    if(remap){event.preventDefault();startPadCapture(remap.dataset.padRemap);return}
    const clear=event.target.closest('[data-pad-clear]');
    if(clear){
      event.preventDefault();const id=clear.dataset.padClear;
      const assigned=RallyRuntime.reassignPadBinding(settings[editPadProfile],id,null);
      if(assigned.ok){settings[editPadProfile]=assigned.bindings;game.input.release();controlsMessage('controls.cleared',{action:t(RallyRuntime.CONTROL_ACTION[id].label)});savePadBindings(id)}
      return;
    }
    if(event.target.closest('[data-pad-reset]')){
      event.preventDefault();settings[editPadProfile]=profileDefaults(editPadProfile);
      Object.assign(settings,{padDeadzone:.14,padCurve:1,padTrigger:1,padStrength:1,padManual:false,rumble:true});
      game.input.release();
      controlsMessage('controls.resetDone');savePadBindings();$('pad-scroll').scrollTop=0;$('pad-profile').focus();
    }
  });
  for(const name of ['gamepadconnected','gamepaddisconnected'])addEventListener(name,()=>{syncControlsPanel()});

  syncControlShortcuts();
}
