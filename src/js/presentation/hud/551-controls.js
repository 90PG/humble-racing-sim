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
const PAD_OUTLINES={
  xbox:'M80 38 C104 34 130 40 180 40 S256 34 280 38 C302 42 315 57 321 81 L336 145 C339 159 335 171 323 175 C306 179 291 170 278 157 L251 130 C244 123 233 121 221 121 H139 C127 121 116 123 109 130 L82 157 C69 170 54 179 37 175 C25 171 21 159 24 145 L39 81 C45 57 58 42 80 38 Z',
  dualsense:'M69 34 C93 27 122 31 180 31 S267 27 291 34 C313 40 320 67 325 89 L343 152 C348 171 337 183 325 183 C307 183 291 161 274 136 C263 120 248 126 234 128 C216 131 200 139 180 139 C160 139 144 131 126 128 C112 126 97 120 86 136 C69 161 53 183 35 183 C23 183 12 171 17 152 L35 89 C40 67 47 40 69 34 Z',
  'switch-pro':'M76 37 C108 29 126 37 180 37 S252 29 284 37 C309 44 317 60 323 87 L333 134 C339 160 333 172 318 176 C297 181 281 165 264 144 C253 130 240 126 219 126 H141 C120 126 107 130 96 144 C79 165 63 181 42 176 C27 172 21 160 27 134 L37 87 C43 60 51 44 76 37 Z',
  generic:'M95 34 C121 31 149 37 180 37 S239 31 265 34 C291 37 306 48 317 75 C329 105 343 146 335 163 C330 176 317 180 302 175 C283 169 272 149 257 132 C248 123 236 120 220 120 H140 C124 120 112 123 103 132 C88 149 77 169 58 175 C43 180 30 176 25 163 C17 146 31 105 43 75 C54 48 69 37 95 34 Z',
};
const PAD_GRIPS={
  xbox:'M48 84 L34 145 Q30 168 47 165 Q66 160 90 132 M312 84 L326 145 Q330 168 313 165 Q294 160 270 132',
  'switch-pro':'M42 79 C49 108 73 126 96 144 M318 79 C311 108 287 126 264 144',
  generic:'M57 90 C46 115 37 146 42 157 C48 169 66 155 80 137 M303 90 C314 115 323 146 318 157 C312 169 294 155 280 137',
};
const PAD_LAYOUTS={
  xbox:{family:'xbox',shoulder:[54,9,66],bumper:[45,30,89],face:[269,76,21,9.5],dpad:[132,102],sticks:[[88,75],[228,102]]},
  'xbox-one':{family:'xbox',shoulder:[54,9,66],bumper:[45,30,89],face:[269,76,21,9.5],dpad:[132,102],sticks:[[88,75],[228,102]]},
  dualsense:{family:'playstation',shoulder:[56,7,52],bumper:[49,25,65],face:[268,72,22,10],dpad:[92,72],sticks:[[132,105],[228,105]]},
  'switch-pro':{family:'nintendo',shoulder:[59,13,70],bumper:[49,30,87],face:[271,80,22,10.5],dpad:[131,102],sticks:[[88,69],[223,104]]},
  generic:{family:'generic',shoulder:[61,11,56],bumper:[54,29,72],face:[269,77,20,10],dpad:[91,77],sticks:[[133,100],[227,100]]},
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
  const {family,shoulder,bumper,face,dpad,sticks}=PAD_LAYOUTS[model];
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
  const pair=([x,y,width],left,height,face)=>{
    for(const [index,edge] of [[left,x],[left+1,360-x-width]]){
      const cap=spot(index,'rect',{x:edge,y,width,height,rx:8});
      label(cap,edge+width/2,y+face,name(index));
    }
  };

  svg.append(svgNode('path',{d:outline,class:'pad-shell-edge',transform:'translate(0 3)'}));
  pair(shoulder,6,28,13);
  svg.append(svgNode('path',{d:outline,class:'pad-shell'}));
  if(model==='dualsense'){
    svg.append(svgNode('path',{d:'M93 126 C108 113 111 92 123 73 L133 38 H227 L237 73 C249 92 252 113 267 126 C248 120 222 139 180 139 C138 139 112 120 93 126 Z',class:'pad-center-panel'}));
  }else{
    const grip=PAD_GRIPS[model==='xbox-one'?'xbox':model];
    svg.append(svgNode('path',{d:grip,class:'pad-grip'}));
  }
  pair(bumper,4,17,12);

  const [dpadX,dpadY]=dpad;
  const dpadShape=model==='xbox'?'disc':model==='xbox-one'||model==='switch-pro'?'cross':'split';
  if(dpadShape==='disc')svg.append(svgNode('circle',{cx:dpadX,cy:dpadY,r:24,class:'pad-disc'}));
  if(dpadShape==='cross'){
    svg.append(svgNode('path',{d:'M-7 -20 H7 V-7 H20 V7 H7 V20 H-7 V7 H-20 V-7 H-7 Z',transform:`translate(${dpadX} ${dpadY})`,class:'pad-dpad-cross'}));
  }
  for(const [index,angle] of [[12,0],[13,180],[14,270],[15,90]]){
    const direction=spot(index,'path',{d:PAD_DPAD_CAPS[dpadShape]});
    direction.classList.add('pad-direction');
    direction.setAttribute('transform',`translate(${dpadX} ${dpadY}) rotate(${angle})`);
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
    const touch=spot(17,'path',{d:'M127 39 Q127 35 133 35 H227 Q233 35 233 39 L224 72 Q223 76 219 76 H141 Q137 76 136 72 Z'},'Touch pad');
    touch.classList.add('pad-touch-surface');
    svg.append(svgNode('path',{d:'M131 46 L137 70 Q139 79 147 79 H213 Q221 79 223 70 L229 46',class:'pad-light-bar'}));
    pill(8,105,46,22,12);
    pill(9,233,46,25,12,'···');
    svg.append(svgNode('path',{d:'M171 88 H189 M173 92 H187',class:'pad-speaker'}));
    round(16,180,109,8);
    svg.append(svgNode('rect',{x:173,y:122,width:14,height:4,rx:2,class:'pad-mute'}));
  }else if(family==='xbox'){
    round(16,180,53,10,'Xbox');
    pill(8,145,68,24,13);
    pill(9,191,68,24,13);
    if(model==='xbox')pill(17,165,90,30,13,'Share');
  }else if(model==='switch-pro'){
    round(8,153,57,8);
    round(9,207,57,8);
    round(16,204,76,9,'⌂');
    pill(17,150,71,16,16,'▣');
    for(const x of [168,176,184,192])svg.append(svgNode('rect',{x,y:116,width:4,height:3,rx:1,class:'pad-indicator'}));
  }else{
    pill(8,123,65,24,13);
    pill(9,213,65,24,13);
    pill(16,166,80,28,13);
  }
  sticks.forEach(([cx,cy],index)=>{
    const axisX=index*2,axisY=axisX+1;
    svg.append(svgNode('circle',{cx,cy,r:22,class:'pad-well'}));
    const stick=spot(10+index,'circle',{cx,cy,r:15});
    stick.classList.add('pad-stick');
    stick.append(svgNode('circle',{cx,cy,r:11,class:'pad-stick-ring'}));
    padDiagramNubs.push({el:stick,axisX,axisY});
    label(svg,index===0?136:224,model==='dualsense'?154:149,`${index===0?'L':'R'} · ${t('controls.axis')} ${axisX} / ${axisY}`,'axis-label');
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
    bind.textContent=RallyRuntime.gamepadBindingLabel(settings.padBindings[bind.dataset.padRemap],t,family);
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
}
function renderControlsPanel(){
  const padRoot=$('pad-bindings');if(!padRoot)return;
  const capturing=game.input?.capturing||null;
  const pad=game.input?.gamepad;
  const model=RallyRuntime.detectPadModel(pad?.id);
  const family=padBindingFamily(pad,model);
  padRoot.replaceChildren();
  for(const group of RallyRuntime.CONTROL_GROUPS){
    const actions=RallyRuntime.BINDABLE_ACTIONS.filter(action=>action.group===group);
    if(!actions.length)continue;
    const section=controlsNode('section','pad-group');
    section.append(controlsNode('h4','',t('controls.group.'+group)));
    for(const action of actions){
      const row=controlsNode('div','pad-row'+(capturing===action.id?' capturing':''));
      row.dataset.padRow=action.id;
      const name=t(action.label),label=controlsNode('span','pad-action',name);
      label.append(controlsNode('small','',RallyRuntime.keyboardBindingLabel(action)));
      const binding=settings.padBindings[action.id];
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
  const menuPadIndex={F13:12,F14:13,F15:14,F16:15,F17:0,F18:1,F19:9};
  for(const [label,padKeys,keyboardKeys] of [
    ['controls.menuMove',['F13','F14','F15','F16'],['ArrowUp','ArrowDown','ArrowLeft','ArrowRight']],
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
    const assigned=RallyRuntime.reassignPadBinding(settings.padBindings,id,result.binding);
    if(!assigned.ok){
      controlsMessage('controls.conflict',{action:t(RallyRuntime.CONTROL_ACTION[assigned.conflict]?.label||'')},true);
      renderControlsPanel();focusPadAction(id);return;
    }
    settings.padBindings=assigned.bindings;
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
      const assigned=RallyRuntime.reassignPadBinding(settings.padBindings,id,null);
      if(assigned.ok){settings.padBindings=assigned.bindings;game.input.release();controlsMessage('controls.cleared',{action:t(RallyRuntime.CONTROL_ACTION[id].label)});savePadBindings(id)}
      return;
    }
    if(event.target.closest('[data-pad-reset]')){
      event.preventDefault();settings.padBindings=RallyRuntime.normalizePadBindings();game.input.release();
      controlsMessage('controls.resetDone');savePadBindings();
    }
  });
  for(const name of ['gamepadconnected','gamepaddisconnected'])addEventListener(name,()=>{syncControlsPanel()});
  syncControlShortcuts();
}
