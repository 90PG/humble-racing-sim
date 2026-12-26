import {Play,Pause,RotateCcw,X,Clapperboard,createElement} from 'lucide';
import {ReplayTape,POSE_SIZE} from '../simulation/replay.mjs';

function writePose(c,row,i){
  c.root.position.toArray(row,i);
  c.root.quaternion.toArray(row,i+3);
  row[i+7]=c.speed;
  row[i+8]=c.yaw;
  row[i+9]=c.wheels[0].pivot.rotation.y;
  row[i+10]=c.tail.emissiveIntensity;
  for(const [j,w] of c.wheels.entries()){
    const channel=w.channel??j;
    row[i+11+channel]=w.pivot.position.y;
    row[i+15+channel]=w.spin.rotation.x;
  }
  // 敞篷车没有拖车，复用其姿态槽记录翻灯行程。
  if(c.popups)row[i+21]=c.popups.travel;
  if(c.semi){
    c.semi.pivot.quaternion.toArray(row,i+21);
    row[i+25]=c.semi.axles[0].rotation.x;
  }
  row[i+19]=Number(c.root.visible);
  row[i+20]=c.trackIndex;
}

function icon(button,glyph,label){
  button.replaceChildren(createElement(glyph));
  button.title=label;
  button.setAttribute('aria-label',label);
}

export function installReplay(game,{format,onSeek,online,hint=()=>''}){
  const $=id=>document.getElementById(id);
  const bar=$('replay-bar'),range=$('replay-range'),toggle=$('replay-toggle'),speed=$('replay-rate');
  const buttons=[...document.querySelectorAll('[data-replay]')];
  let tape,roster,active=false,playing=false,time=0,round,stage,stored,focus,ghostVisible,previous;
  const quat=game.car.root.quaternion.clone();
  function pose(k,a,i,b,j,f){
    const c=roster[k],mix=n=>a[i+n]+(b[j+n]-a[i+n])*f;
    const root=c.root;
    root.position.set(mix(0),mix(1),mix(2));
    root.quaternion.fromArray(a,i+3);
    if(f)root.quaternion.slerp(quat.fromArray(b,j+3),f);
    root.visible=!!(f<.5?a[i+19]:b[j+19]);
    c.tail.emissiveIntensity=mix(10);
    if(c.popups)c.popups.setTravel(mix(21));
    if(c.semi){
      c.semi.pivot.quaternion.fromArray(a,i+21);
      if(f)c.semi.pivot.quaternion.slerp(quat.fromArray(b,j+21),f);
      for(const axle of c.semi.axles)axle.rotation.x=mix(25);
    }
    for(const [index,w] of c.wheels.entries()){
      const n=w.channel??index;
      if(w.front)w.pivot.rotation.y=mix(9);
      w.pivot.position.y=mix(11+n);
      w.updateSwingarm?.();
      w.spin.rotation.x=mix(15+n);
    }
    if(k===0&&active){
      const d=b[j+8]-a[i+8];
      focus.position.copy(root.position);
      focus.refY=focus.position.y;
      focus.yaw=a[i+8]+Math.atan2(Math.sin(d),Math.cos(d))*f;
      focus.speed=mix(7);
      focus.trackIndex=f<.5?a[i+20]:b[j+20];
    }
  }
  const store=(k,row,i)=>writePose(roster[k],row,i);
  function setPlaying(value){
    playing=value;
    icon(toggle,playing?Pause:Play,playing?'暂停':'播放');
  }
  function draw(){
    tape.sample(time,pose);
    range.value=time;
    $('replay-clock').textContent=format(time).slice(0,-2)+' / '+format(tape.end).slice(0,-2);
    $('replay-kmh').textContent=Math.round(Math.abs(focus.speed)*3.6)+' km/h';
  }
  function seek(t){
    time=Math.max(tape.start,Math.min(t,tape.end));
    onSeek();
    draw();
  }
  function close(){
    if(!active)return;
    active=false;
    for(let i=0;i<roster.length;i++)pose(i,stored,i*POSE_SIZE,stored,i*POSE_SIZE,0);
    if(game.ghost)game.ghost.root.visible=ghostVisible;
    game.camera.position.copy(previous.position);
    game.camera.quaternion.copy(previous.quaternion);
    game.camera.fov=previous.fov;
    game.camera.updateProjectionMatrix();
    document.body.classList.remove('replaying');
    bar.hidden=true;
    if(previous.audio)game.audio.resume();
    previous.button?.focus({preventScroll:true});
    focus=stored=previous=null;
    onSeek();
  }
  function available(){
    return tape?.length>1&&stage===game.track&&round===game.race.round&&
      (game.race.state==='finished'||game.race.state==='paused'&&!online());
  }
  function open(button){
    if(active||!available())return;
    active=true;
    previous={button,position:game.camera.position.clone(),quaternion:game.camera.quaternion.clone(),
      fov:game.camera.fov,audio:game.race.state==='finished'};
    game.audio.pause();
    stored=new Float64Array(roster.length*POSE_SIZE);
    roster.forEach((c,k)=>writePose(c,stored,k*POSE_SIZE));
    ghostVisible=game.ghost?.root.visible;
    if(game.ghost)game.ghost.root.visible=false;
    focus=Object.create(game.car);
    focus.position=game.car.position.clone();
    range.min=tape.start;range.max=tape.end;
    document.body.classList.add('replaying');
    bar.hidden=false;
    seek(tape.start);
    setPlaying(true);
    toggle.focus({preventScroll:true});
  }
  function playPause(){
    if(!playing&&time>=tape.end)seek(tape.start);
    setPlaying(!playing);
  }
  function reset(){
    close();
    tape=roster=stage=null;
    for(const button of buttons)button.hidden=true;
  }
  for(const b of buttons){
    b.prepend(createElement(Clapperboard));
    b.addEventListener('click',()=>open(b));
  }
  icon($('replay-close'),X,'退出回放');
  icon($('replay-rewind'),RotateCcw,'从头播放');
  $('replay-close').onclick=close;
  $('replay-rewind').onclick=()=>{seek(tape.start);setPlaying(true)};
  range.oninput=()=>{setPlaying(false);seek(+range.value)};
  toggle.onclick=playPause;
  window.addEventListener('keydown',e=>{
    if(!active)return;
    if(e.code==='Escape')close();
    else if(e.code==='Space'&&e.target!==speed)playPause();
    else if(['ArrowLeft','ArrowRight'].includes(e.code)&&e.target!==speed){
      setPlaying(false);
      seek(time+(e.code==='ArrowLeft'?-2:2));
    }else if(e.code==='Tab'){
      const order=[...bar.querySelectorAll('button,input,select')].filter(el=>el.tabIndex>=0);
      if(e.shiftKey&&e.target===order[0])order.at(-1).focus();
      else if(!e.shiftKey&&e.target===order.at(-1))order[0].focus();
      else {e.stopImmediatePropagation();return}
    }else {e.stopImmediatePropagation();return}
    e.preventDefault();
    e.stopImmediatePropagation();
  },true);
  return {
    reset,close,
    controller(input){
      const line=$('replay-hint'),text=hint();
      if(line&&line.textContent!==text)line.textContent=text;
      if(input.consumeUI('back'))return close();
      if(input.consumeUI('confirm'))playPause();
      if(input.consumeUI('customize'))$('replay-rewind').click();
      const step=+input.consumeUI('right')-input.consumeUI('left');
      if(step){setPlaying(false);seek(time+2*step)}
      const rate=+input.consumeUI('nextTab')-input.consumeUI('previousTab');
      if(rate)speed.selectedIndex=Math.max(0,Math.min(speed.length-1,speed.selectedIndex+rate));
    },
    get active(){return active},
    get bytes(){return tape?.bytes||0},
    sync(){for(const button of buttons)button.hidden=!available()},
    capture(){
      const race=game.race;
      if(active||game.track.roam||!['racing','finished'].includes(race.state))return;
      if(!tape||stage!==game.track||round!==race.round){
        roster=[game.car,...(game.rivals?.list||[]).map(r=>r.car)];
        round=race.round;
        stage=game.track;
        tape=new ReplayTape(roster.length);
      }
      tape.append(race.time,store,race.state==='finished');
    },
    tick(dt){
      if(playing){
        time=Math.min(tape.end,time+dt*Number(speed.value));
        if(time>=tape.end)setPlaying(false);
      }
      draw();
      return focus;
    }
  };
}
