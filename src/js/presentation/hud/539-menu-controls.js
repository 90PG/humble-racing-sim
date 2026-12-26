// 通用步进器。旧车库的 data-ddir 与快捷调校的 data-dir 共用一条输入路径。
function bindMenuSteppers(root,apply){
  function target(event){
    const button=event.target.closest('.stepper .st-btn');
    if(!button||button.disabled||!root.contains(button))return;
    const dir=Number(button.dataset.dir??button.dataset.ddir);
    if(Math.abs(dir)===1)return {button,row:button.closest('.stepper'),dir};
  }
  root.addEventListener('keydown',event=>{
    if(!event.target.matches('.stepper .st-btn')||event.altKey||event.ctrlKey||event.metaKey)return;
    if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight')return;
    event.preventDefault();
    event.stopPropagation();
    adjustMenuStepper(event.target,event.key==='ArrowRight'?1:-1);
  });
  // Enter、空格、辅助技术、手柄 .click() 均只触发一次，鼠标触屏已在按下时执行。
  root.addEventListener('click',event=>{
    if(event.detail!==0)return;
    const hit=target(event);
    if(!hit)return;
    const focused=document.activeElement===hit.button;
    apply(hit.row,hit.dir);
    if(focused&&hit.button.disabled&&hit.row.isConnected)hit.row.querySelector('.st-btn:enabled')?.focus({preventScroll:true});
  });
  root.addEventListener('pointerdown',event=>{
    if(event.button!==0||!event.isPrimary)return;
    const hit=target(event);
    if(!hit)return;
    event.preventDefault();
    const {row,button,dir}=hit;
    button.setPointerCapture(event.pointerId);
    const hold=new AbortController(),options={capture:true,signal:hold.signal};
    let timer;
    function stop(ev){
      if(ev?.pointerId!=null&&ev.pointerId!==event.pointerId)return;
      clearTimeout(timer);
      hold.abort();
    }
    for(const name of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(name,stop,options);
    window.addEventListener('blur',stop,{signal:hold.signal});
    function step(delay){
      if(button.disabled||!button.isConnected||!button.getClientRects().length)return stop();
      if(apply(row,dir)===false||button.disabled||hold.signal.aborted)return stop();
      timer=setTimeout(()=>step(110),delay);
    }
    step(540);
  });
}
function adjustMenuStepper(active,dir){
  const row=active.closest('.stepper');
  const button=row.querySelector('.st-btn[data-dir="'+dir+'"],.st-btn[data-ddir="'+dir+'"]');
  if(!button||button.disabled)return;
  button.focus({preventScroll:true});
  button.click();
}

// select 是唯一的值来源。指针箭头、手柄步进和完整列表都走原有 change 处理器。
function chooseMenuOption(select,index){
  const option=select.options[index];
  if(!select.isConnected||select.disabled||!option||option.matches(':disabled')||select.selectedIndex===index)return;
  select.selectedIndex=index;
  select.dispatchEvent(new Event('change',{bubbles:true}));
}
function stepMenuChoice(select,dir){
  const n=select.length;
  for(let i=1;i<=n;i++){
    const index=(select.selectedIndex+i*dir+n)%n;
    if(!select.options[index].matches(':disabled'))return chooseMenuOption(select,index);
  }
}
function enhanceMenuChoices(root,translate=padText){
  for(const select of root.querySelectorAll('select:not([data-menu-choice])')){
    select.dataset.menuChoice='';
    if(select.disabled||select.length<2)continue;
    // 保留显式 label 关联，方向按钮放到 label 外。
    const label=select.parentElement;
    if(label.tagName==='LABEL'){
      select.id||='choice-'+(select.dataset.wheel||select.dataset.roomField||select.dataset.roadField)+'-'+root.id;
      label.htmlFor=select.id;
      const field=document.createElement('div');
      field.className='choice-field';
      label.replaceWith(field);field.append(label,select);
    }
    const wrap=document.createElement('span');
    wrap.className='menu-choice';
    select.replaceWith(wrap);
    const arrow=dir=>{
      const b=document.createElement('button');
      b.type='button';b.tabIndex=-1;b.dataset.choiceStep=String(dir);b.textContent=dir<0?'‹':'›';
      b.setAttribute('aria-label',dir<0?translate('上一项','Previous option'):translate('下一项','Next option'));
      b.onclick=()=>{select.focus({preventScroll:true});stepMenuChoice(select,dir)};
      return b;
    };
    wrap.append(arrow(-1),select,arrow(1));
  }
}
function openMenuChoice(select){
  const title=select.getAttribute('aria-label')||select.labels[0]?.textContent||'';
  const {grid,add,show}=padSheet(title);
  let group,selected;
  for(const option of select.options){
    if(option.disabled&&!option.value)continue;
    if(option.parentElement!==group){
      group=option.parentElement;
      if(group.tagName==='OPTGROUP')grid.append(controlsNode('h3','',group.label));
    }
    const b=add(option.label,()=>chooseMenuOption(select,option.index));
    b.disabled=option.matches(':disabled');
    b.setAttribute('aria-pressed',String(option.selected));
    if(option.selected)selected=b;
  }
  show();
  (selected&&!selected.disabled?selected:grid.querySelector('button:enabled'))?.focus();
}
