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
// 剪影按实物比例勾勒：顶边近平直、肩键区微凸，两侧握把外张下垂、内缘收腰，底心在握把之间下凹。
const PAD_OUTLINES={
  xbox:'M64 46 C90 36 122 32 180 32 C238 32 270 36 296 46 C308 51 316 66 321 86 C327 108 335 132 339 150 C342 166 333 180 318 180 C303 180 294 162 284 142 C274 122 262 114 246 112 C234 110 226 116 216 122 C205 128 192 132 180 132 C168 132 155 128 144 122 C134 116 126 110 114 112 C98 114 86 122 76 142 C66 162 57 180 42 180 C27 180 18 166 21 150 C25 132 33 108 39 86 C44 66 52 51 64 46 Z',
  dualsense:'M62 46 C88 34 122 30 180 30 C238 30 272 34 298 46 C310 52 318 72 324 94 C330 118 338 140 342 158 C345 174 335 186 319 186 C303 186 294 168 284 148 C273 127 261 117 243 114 C231 112 221 118 211 124 C200 130 190 134 180 134 C170 134 160 130 149 124 C139 118 129 112 117 114 C99 117 87 127 76 148 C66 168 57 186 41 186 C25 186 15 174 18 158 C22 140 30 118 36 94 C42 72 50 52 62 46 Z',
  'switch-pro':'M70 42 C98 33 130 30 180 30 C230 30 262 33 290 42 C304 46 312 62 318 84 C324 106 332 128 336 146 C339 162 329 176 314 176 C299 176 290 158 280 140 C270 122 258 116 242 114 C230 112 222 118 212 124 C201 130 190 134 180 134 C170 134 159 130 148 124 C138 118 130 112 118 114 C102 116 90 122 80 140 C70 158 61 176 46 176 C31 176 21 162 24 146 C28 128 36 106 42 84 C48 62 56 46 70 42 Z',
  generic:'M88 38 C116 32 146 30 180 30 C214 30 244 32 272 38 C294 43 306 58 314 82 C322 106 332 132 336 150 C339 166 328 179 312 179 C296 179 288 160 278 141 C268 122 256 115 240 113 C228 111 220 117 210 123 C200 129 190 133 180 133 C170 133 160 129 150 123 C140 117 132 111 120 113 C104 115 92 122 82 141 C72 160 64 179 48 179 C32 179 21 166 24 150 C28 132 38 106 46 82 C54 58 66 43 88 38 Z',
};
// 握把分模线：贴着握把内缘的细弧，把握把和机身主体分开。
const PAD_GRIPS={
  xbox:'M66 90 C56 112 44 138 38 156 Q34 170 46 166 Q62 160 84 130 M294 90 C304 112 316 138 322 156 Q326 170 314 166 Q298 160 276 130',
  'switch-pro':'M64 84 C72 108 88 126 104 140 M296 84 C288 108 272 126 256 140',
  generic:'M66 92 C56 116 46 142 42 156 Q39 168 50 164 Q64 158 86 132 M294 92 C304 116 314 142 318 156 Q321 168 310 164 Q296 158 274 132',
};
const PAD_LAYOUTS={
  xbox:{family:'xbox',shoulder:[58,8,58],bumper:[48,28,78],face:[266,72,20,9.5],dpad:[120,116],sticks:[[96,74],[238,110]],dpadScale:1.05},
  'xbox-one':{family:'xbox',shoulder:[58,8,58],bumper:[48,28,78],face:[266,72,20,9.5],dpad:[120,116],sticks:[[96,74],[238,110]],dpadScale:1.05},
  dualsense:{family:'playstation',shoulder:[58,8,54],bumper:[50,27,68],face:[260,78,20,9.5],dpad:[96,80],sticks:[[132,104],[228,104]],dpadScale:1.15},
  'switch-pro':{family:'nintendo',shoulder:[60,10,62],bumper:[52,29,80],face:[268,78,20,10],dpad:[96,112],sticks:[[94,74],[232,108]],dpadScale:1.2},
  generic:{family:'generic',shoulder:[60,10,56],bumper:[52,28,72],face:[266,76,20,10],dpad:[94,78],sticks:[[132,102],[228,102]],dpadScale:1.1},
};
const PAD_DPAD_CAPS={
  disc:'M-6 -17 L-13 -17 L-8 -22 Q0 -26 8 -22 L13 -17 H6 V-8 L0 -3 L-6 -8 Z',
  cross:'M-6 -6 V-19 H6 V-6 L0 0 Z',
  split:'M-7 -8 V-17 Q-7 -20 -4 -20 H4 Q7 -20 7 -17 V-8 L0 -5 Z',
};
const PAD_PS_SYMBOLS=['M-3.5 -3.5 L3.5 3.5 M3.5 -3.5 L-3.5 3.5','M4 0 A4 4 0 1 0 -4 0 A4 4 0 1 0 4 0',
  'M-3.6 -3.6 H3.6 V3.6 H-3.6 Z','M0 -4.5 L4.4 3.5 H-4.4 Z'];
let padDiagramKey='',padDiagramSpots=[],padDiagramNubs=[];
function svgNode(tag,attrs,text){
  const node=document.createElementNS(SVG_NS,tag);
  for(const [name,value] of Object.entries(attrs))node.setAttribute(name,value);
  if(text!==undefined)node.textContent=text;
  return node;
}
function buildPadDiagram(model){
  const root=$('pad-diagram');if(!root)return;
  padDiagramSpots=[];padDiagramNubs=[];
  const svg=svgNode('svg',{viewBox:'0 0 360 194','aria-hidden':'true',class:'pad-figure pad-figure-'+model});
  const {family,shoulder,bumper,face,dpad,sticks,dpadScale=1}=PAD_LAYOUTS[model];
  const outline=PAD_OUTLINES[model==='xbox-one'?'xbox':model];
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
  const pair=([x,y,width],left,height,cls)=>{
    for(const [index,edge] of [[left,x],[left+1,360-x-width]]){
      const cap=spot(index,'rect',{x:edge,y,width,height,rx:8});
      cap.classList.add(cls);
      label(cap,edge+width/2,y+height/2+3,name(index));
    }
  };

  svg.append(svgNode('path',{d:outline,class:'pad-shell-edge',transform:'translate(0 3)'}));
  pair(shoulder,6,24,'pad-shoulder');
  svg.append(svgNode('path',{d:outline,class:'pad-shell'}));
  if(model==='dualsense'){
    // 黑色中框：包住十字键、触摸板和动作键，下端收成底尖、嵌在两只摇杆之间。
    svg.append(svgNode('path',{d:'M104 44 C126 38 152 36 180 36 C208 36 234 38 256 44 C266 52 278 58 288 64 C296 72 298 84 292 94 C286 104 272 110 258 116 C244 121 234 126 231 134 C229 143 224 150 214 155 C205 159 192 156 180 156 C168 156 155 159 146 155 C136 150 131 143 129 134 C126 126 116 121 102 116 C88 110 74 104 68 94 C62 84 64 72 72 64 C82 58 94 52 104 44 Z',class:'pad-center-panel'}));
  }else if(model==='switch-pro'){
    // 中轴亮面：−/+、截图/Home 和玩家指示灯都排在这条饰带上。
    svg.append(svgNode('path',{d:'M158 46 H202 C202 68 200 86 196 98 Q180 106 164 98 C160 86 158 68 158 46 Z',class:'pad-center-panel'}));
  }else{
    const grip=PAD_GRIPS[model==='xbox-one'?'xbox':model];
    svg.append(svgNode('path',{d:grip,class:'pad-grip'}));
  }
  pair(bumper,4,17,'pad-bumper');

  const [dpadX,dpadY]=dpad;
  const dpadShape=model==='xbox'||model==='xbox-one'?'disc':model==='switch-pro'?'cross':'split';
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

  if(model==='dualsense'){
    const touch=spot(17,'rect',{x:132,y:44,width:96,height:44,rx:9},'Touch pad');
    touch.classList.add('pad-touch-surface');
    svg.append(svgNode('rect',{x:124,y:62,width:4,height:14,rx:2,class:'pad-light-bar'}));
    svg.append(svgNode('rect',{x:232,y:62,width:4,height:14,rx:2,class:'pad-light-bar'}));
    for(const [px,py] of [[172,98],[178,98],[184,98],[188,98],[175,103],[181,103],[187,103]])
      svg.append(svgNode('circle',{cx:px,cy:py,r:.7,class:'pad-speaker-dot'}));
    pill(8,109,52,22,11);
    pill(9,229,52,22,11,'···');
    round(16,180,122,7.5);
    svg.append(svgNode('rect',{x:174,y:134,width:12,height:4,rx:2,class:'pad-mute'}));
  }else if(family==='xbox'){
    round(16,180,64,10,'Xbox');
    pill(8,140,80,26,12);
    pill(9,194,80,26,12);
    if(model==='xbox')pill(17,167,98,26,11,'Share');
  }else if(model==='switch-pro'){
    round(8,150,56,7);
    round(9,210,56,7);
    round(16,210,76,8,'⌂');
    pill(17,140,72,16,14,'▣');
    for(const x of [168,176,184,192])svg.append(svgNode('rect',{x,y:96,width:5,height:3,rx:1,class:'pad-indicator'}));
  }else{
    pill(8,123,64,24,13);
    pill(9,213,64,24,13);
    pill(16,166,80,28,13);
  }
  sticks.forEach(([cx,cy],index)=>{
    const axisX=index*2,axisY=axisX+1;
    svg.append(svgNode('circle',{cx,cy,r:22,class:'pad-well'}));
    const stick=spot(10+index,'circle',{cx,cy,r:15});
    stick.classList.add('pad-stick');
    stick.append(svgNode('circle',{cx,cy,r:11,class:'pad-stick-ring'}));
    padDiagramNubs.push({el:stick,axisX,axisY});
    label(svg,index===0?132:228,model==='dualsense'?172:150,`${index===0?'L':'R'} · ${t('controls.axis')} ${axisX} / ${axisY}`,'axis-label');
  });
  root.replaceChildren(svg);
}
function syncPadDiagramBox(pad,model){
  const box=$('pad-diagram-box');if(!box)return;
  const key=pad.connected?model:'offline';
  if(key===padDiagramKey)return;
  padDiagramKey=key;
  box.hidden=false;
  $('pad-family').textContent=t('controls.model.'+model);
  buildPadDiagram(model);
}
function syncPadDiagramLive(pad){
  for(const {el,index} of padDiagramSpots){
    el.classList.toggle('on',(pad.buttons[index]||0)>.4);
  }
  for(const {el,axisX,axisY} of padDiagramNubs){
    const rawX=pad.axes[axisX]||0,rawY=pad.axes[axisY]||0;
    const dx=Math.abs(rawX)>.12?rawX:0,dy=Math.abs(rawY)>.12?rawY:0;
    el.classList.toggle('tilted',dx!==0||dy!==0);
    const transform=`translate(${(dx*6).toFixed(2)} ${(dy*6).toFixed(2)})`;
    if(el.getAttribute('transform')!==transform)el.setAttribute('transform',transform);
  }
}
let controlsBindingFamily='';
function padBindingFamily(pad,model){
  return pad?.mapping==='standard'?PAD_LAYOUTS[model].family:'generic';
}
function syncPadBindingLabels(family){
  if(controlsBindingFamily===family)return;
  controlsBindingFamily=family;
  for(const bind of $('pad-bindings').querySelectorAll('[data-pad-remap]')){
    if(bind.getAttribute('aria-pressed')==='true')continue;
    bind.textContent=RallyRuntime.gamepadBindingLabel(settings[editPadProfile][bind.dataset.padRemap],t,family);
  }
  for(const label of $('menu-bindings').querySelectorAll('[data-pad-index]')){
    const index=Number(label.dataset.padIndex);
    label.textContent=RallyRuntime.padButtonName(index,family)+' ('+index+')';
  }
}
function syncControlsPanel(){
  const status=$('pad-status');if(!status||!game.input)return;
  const pad=game.input.gamepad,pads=game.input.pads;
  const model=RallyRuntime.detectPadModel(pad.id);
  const text=pad.connected?t('controls.connected',{name:pad.id,index:pad.index}):t('controls.disconnected');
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
    const line=t(key);
    if(note.textContent!==line)note.textContent=line;
  }
  syncPadBindingLabels(padBindingFamily(pad,model));
  syncPadDiagramBox(pad,model);
  syncPadDiagramLive(pad);
  const rumble=$('pad-rumble');
  if(rumble&&rumble.checked!==(settings.rumble!==false))rumble.checked=settings.rumble!==false;
}
function renderControlsPanel(){
  const padRoot=$('pad-bindings');if(!padRoot)return;
  const capturing=game.input?.capturing||null;
  const pad=game.input?.gamepad;
  const model=RallyRuntime.detectPadModel(pad?.id);
  const family=padBindingFamily(pad,model);
  renderPadOptions(padRoot);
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
      label.append(controlsNode('small','',RallyRuntime.keyboardBindingLabel(action)));
      const binding=settings[editPadProfile][action.id];
      const bind=controlsNode('button','btn pad-bind',capturing===action.id?t('controls.listening'):RallyRuntime.gamepadBindingLabel(binding,t,family));
      bind.type='button';bind.dataset.padRemap=action.id;
      bind.setAttribute('aria-label',t('controls.remap',{action:name}));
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
  const menuPadIndex={F13:12,F14:13,F15:14,F16:15,F17:family==='nintendo'?1:0,F18:family==='nintendo'?0:1,F19:9,F20:4,F21:5};
  for(const [label,padKeys,keyboardKeys] of [
    ['controls.menuMove',['F13','F14','F15','F16'],['ArrowUp','ArrowDown','ArrowLeft','ArrowRight']],
    ['controls.menuTabs',['F20','F21'],['KeyQ','KeyE','PageUp','PageDown']],
    ['controls.menuConfirm',['F17'],['Enter','NumpadEnter']],
    ['controls.menuBack',['F18','F19'],['Escape']],
  ]){
    menu.append(controlsNode('span','',t(label)));
    const detail=controlsNode('span');
    const pad=document.createElement('span');pad.className='menu-pad-keys';
    padKeys.forEach((key,index)=>{if(index)pad.append(document.createTextNode(' / '));
      const idx=menuPadIndex[key],nm=RallyRuntime.padButtonName(idx,family)||('B'+idx);
      const label=controlsNode('kbd','',`${nm} (${idx})`);
      label.dataset.padIndex=idx;pad.append(label)});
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
  syncControlsPanel();syncControlShortcuts();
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
  document.addEventListener('click',event=>{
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
      controlsMessage('controls.resetDone');savePadBindings();
    }
  });
  for(const name of ['gamepadconnected','gamepaddisconnected'])addEventListener(name,()=>{syncControlsPanel()});
  $('pad-rumble')?.addEventListener('change',event=>{settings.rumble=event.target.checked;saveSettings()});
  syncControlShortcuts();
}
