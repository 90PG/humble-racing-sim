import {RaceSession} from '../../simulation/race-rules/session.mjs';
import {clamp} from '../../simulation/math.mjs';
import {t} from '../../infrastructure/i18n/index.mjs';

// Place the car far enough behind the timing line for a flying start.
function spawnIndex(track){
  if(!track.loop)return track.startIndex??9;
  const target=track.length-clamp(track.length*.09,260,560);
  let lo=0,hi=track.count;
  while(lo<hi){
    const mid=(lo+hi)>>1;
    if(track.samples[mid].length<target)lo=mid+1;
    else hi=mid;
  }
  return clamp(lo,1,track.count-2);
}

export class RaceController extends RaceSession {
  #services;

  constructor(services){
    super();
    this.#services=services;
  }

  reset(){
    const {world,grid,view,driver}=this.#services;
    world.resetReplay();
    grid.dispose();
    this.resetTiming(world.track.loop);
    this.waterTime=0;
    this.signalTime=0;
    this.worldTick=0;
    this.nzArrival=null;
    const car=world.car;
    car.reset(spawnIndex(world.track),world.track.startPose);
    car.topSpeed=car.rpm=car.slip=0;
    view.reset();
    driver.nextT=0;
  }

  start(){
    const {world,grid,driver,view,audio,lesson}=this.#services;
    lesson.exit();
    this.reset();
    this.rivals=grid.build();
    this.raceLaps=this.rivals?.raceLaps??0;
    this.state=world.track.roam?'racing':'countdown';
    view.open();
    audio.resume();
    if(world.track.roam)return;
    this.countdown=world.fast ? .15 : driver.on ? 2.6 : 3.7;
    world.warm();
    this.message(view.intro(world.stage,world.track,this.rivals),2);
  }

  pause(){
    if(this.state!=='racing'&&this.state!=='countdown')return;
    const {network,view,audio}=this.#services;
    this.prevState=this.state;
    this.state='paused';
    if(network.on)network.menuPause(true);
    view.pause();
    audio.pause();
  }

  resume(){
    if(this.state!=='paused')return;
    const {network,view,audio}=this.#services;
    this.state=this.prevState||'racing';
    this.prevState=null;
    if(network.on)network.menuPause(false);
    view.hideMenu();
    if(!network.hostPaused)audio.resume();
  }

  message(text,secs=2){
    this.#services.view.message(text,this.state==='paused');
    this.messageT=secs;
  }

  showSplit(text,delta,isRecord=false,secs=3.2){
    this.#services.view.split(text,delta,isRecord);
    this.splitT=secs;
  }

  updateCheckpoints(x,z){
    const {world,audio}=this.#services;
    const event=this.gateEvent(world.track,world.car,x,z);
    if(!event)return;
    if(event.kind==='lap')this.completeCircuitLap(event.valid);
    else if(event.kind==='flying'){
      this.message(t('race.flyingStart'),1.8);
      audio.beep(760,.2);
    }else this.checkpoint();
  }

  completeCircuitLap(valid){
    const {records,view,audio,lesson}=this.#services;
    const timed=!this.rivals&&!lesson.active;
    const lap=this.completeLap(valid,timed?records.time():null,timed);
    const saved=lap.record&&records.save(lap.time,lap.splits,lap.trajectory);
    const note=lap.record?t(saved?'race.recordNew':'race.recordUnsaved'):'';
    const time=view.format(lap.time);
    this.showSplit(t(valid?'race.lapSplitValid':'race.lapSplitInvalid',{lap:lap.number,time,suffix:note||view.delta(lap.delta)}),lap.delta,!!saved,4);
    this.message(valid?t('race.lapDone',{lap:lap.number,time,note}):t('race.lapInvalid',{lap:lap.number}),3);
    audio.beep(valid?980:440,.2);
  }

  checkpoint(){
    const {world,records,lesson,driver,view,audio}=this.#services;
    const previous=this.rivals||lesson.active?null:records.splits();
    const split=this.recordSplit(world.track,previous);
    audio.beep(split.finish?980:760,.2);
    if(split.finish){
      if(!lesson.active)this.finish(previous);
      return;
    }
    const time=view.format(split.time);
    this.showSplit(t('race.splitSector',{n:split.number,time,delta:view.delta(split.delta)}),split.delta,false,3);
    if(!driver.on)this.message(t('race.cpPassed',{n:split.number,time}),1.5);
  }

  showResults(){
    const {view,after}=this.#services,round=this.round;
    after(()=>{
      if(this.state==='finished'&&this.round===round)view.results();
    },700);
  }

  finish(previous){
    if(this.state==='finished')return;
    const {world,records,driver,view}=this.#services;
    this.state='finished';
    const result=this.stageResult(records.time(),world.track.length);
    const {record,total,delta}=result;
    const saved=record&&records.save(total,this.splits,this.rec);
    const note=record?t(saved?'race.recordNew':'race.recordUnsaved'):'';
    const time=view.format(total);
    this.showSplit(t('race.splitFinish',{time,suffix:note||view.delta(delta)}),delta,!!saved,4.5);
    if(driver.on){
      const msg=t('race.stageFinished',{tag:world.stage.tag,time,note});
      if(world.autoTour){
        this.message(t('race.nextStageSoon',{msg,next:world.nextName}),4.5);
        driver.nextT=5;
        return;
      }
      this.message(msg,4.5);
    }
    view.stage(this,world.car,world.stage,result,previous,records.time());
    this.showResults();
  }

  updateRaceFinish(){
    const {network,grid}=this.#services;
    if(this.crossFinish())this.message(t('race.waitFinish'),3);
    // Only the host can settle a multiplayer result.
    if(network.guest)return;
    if(this.finishExpired()){
      grid.settle(this.time);
      if(this.playerFin==null){
        this.playerFin=grid.project(this.time);
        this.finishRace();
        return;
      }
    }
    if(this.playerFin==null)return;
    grid.settle(this.time,r=>r.disconnected||(!network.on&&r.remote));
    if(grid.over())this.finishRace();
  }

  finishRace(authoritativeRows){
    if(!this.rivals||!['racing','paused','countdown'].includes(this.state))return;
    const {grid,view,network,world,audio}=this.#services;
    const table=authoritativeRows??view.standings(grid.order(),network.id);
    if(!table.length)return;
    if(this.state==='paused'){
      view.hideMenu();
      audio.resume();
    }
    this.finalRows=table;
    this.prevState=null;
    this.state='finished';
    const me=table.find(e=>authoritativeRows?e.id===network.id:e.player);
    const pos=me?.pos||1;
    view.race(this,world.car,world.stage,table,me,pos);
    if(!authoritativeRows&&network.host)network.sendFinish(table);
    this.message(pos===1?t('race.victory'):t('race.finishedPos',{pos,winner:table[0].name}),4);
    audio.beep(pos===1?980:760,.25);
    this.showResults();
  }

  resetCar(){
    const {driver,world,audio,network}=this.#services;
    if(this.state!=='racing'||driver.on)return;
    if(network.road){network.resetCar();return}
    world.car.reset();
    if(world.track.roam){
      this.waterTime=0;
      this.message(t(world.car.lastResetTrail?'race.resetTrail':'race.resetRoam'),1.8);
      audio.beep(420,.15);
      return;
    }
    this.lapInvalid=true;
    this.resets++;
    this.penalty+=3;
    this.message(t('race.resetPenalty'),2);
    audio.beep(300,.18);
    if(network.guest)network.resetCar();
  }

  canTeleport(){
    // 2026-12-16 用户令：开自驾也允许传送——传送后路线自当前位置重规划，roamDrive 见路线对象
    // 更换会重置跟踪控制器，无需人工切手动。联机与驾驶课程仍禁（会干扰对局/教学状态）。
    const {network,lesson}=this.#services;
    return this.phase==='racing'&&!network.on&&!lesson.active;
  }

  teleportTo(index,arrival=null){
    if(!this.canTeleport()||!Number.isInteger(index)||index<0)return false;
    const {world,audio}=this.#services;
    const {track,car}=world;
    car.reset(clamp(index,0,Math.max(0,track.count-2)),arrival?.pose);
    this.nzArrival=null;
    this.waterTime=0;
    // A crossing can finish loading its road window before the ship docks.
    if(track.roam&&arrival?.stayPaused&&this.state==='paused')return true;
    this.resume();
    if(track.roam){
      this.message(t('race.tpRoam'),1.8);
      audio.beep(420,.15);
    }else{
      this.markTeleport(track.loop);
      this.message(t(track.loop?'race.tpLoopInvalid':'race.tpStageInvalid'),2);
      audio.beep(300,.18);
    }
    return true;
  }

  get personalMap(){return this.state==='paused'&&!!this.#services.network.road}

  update(dt){
    const {world,driver,view,network}=this.#services;
    if(network.frozen)return false;
    if(this.personalMap){this.updateRoam(dt);return false}
    if(this.state==='paused')return false;
    if(driver.on&&driver.nextT>0&&(this.state==='finished'||this.state==='racing')){
      driver.nextT-=dt;
      if(driver.nextT<=0){
        world.nextStage();
        return false;
      }
    }
    view.tick(this,dt);
    if(this.state==='countdown')this.updateCountdown(dt);
    else if(this.state==='racing'){
      if(world.track.roam)this.updateRoam(dt);
      else this.updateTimed(dt);
    }
    return this.state==='racing'||this.state==='countdown';
  }

  updateCountdown(dt){
    const {view,audio,grid,network}=this.#services;
    const before=Math.ceil(this.countdown);
    this.countdown=Math.max(0,this.countdown-dt);
    const left=Math.ceil(this.countdown);
    view.countdown(this.countdown);
    if(left!==before)audio.beep(500+left*90,.08);
    if(this.countdown===0){
      this.state='racing';
      this.message(t('race.go'),1);
      if(this.rivals)grid.go();
    }
    if(network.on)network.frame(dt);
  }

  updateRoam(dt){
    const {world,roam}=this.#services;
    if(dt<=0)return;
    if(roam.online?.(dt))return;
    this.worldTick=(this.worldTick||0)+1;
    this.signalTime=(this.signalTime||0)+dt;
    const hold=roam.boundary?.(dt);
    if(!hold)world.drive(dt);
    if(roam.advance(dt)||hold)return;
    const {track,car}=world;
    this.waterTime=track.land&&roam.inWater(car)?this.waterTime+dt:0;
    if(this.waterTime>=.6){
      this.waterTime=0;
      car.reset();
      this.message(t('race.waterReset'),2);
    }
    if(track.cityMap&&car.roadBoundary?.state!=='waiting'&&!roam.inside(car.position.x,car.position.z)){
      const nearest=track.nearest(car.position.x,car.position.z,-1,car.refY).index;
      const p=track.samples[nearest].p;
      car.reset(roam.inside(p.x,p.z)?nearest:track.startIndex);
      this.message(t('race.boundsReset'),2);
    }
    this.trip+=Math.abs(car.speed)*dt;
    car.topSpeed=Math.max(car.topSpeed,Math.abs(car.speed));
    roam.navigate(dt);
  }

  updateTimed(dt){
    const {world,grid,network,view,lesson}=this.#services;
    this.time+=dt;
    const {car,track}=world;
    const {x,z}=car.position;
    const guest=network.guest;
    if(this.rivals&&!guest)grid.advance(dt);
    else world.drive(dt);
    car.topSpeed=Math.max(car.topSpeed,Math.abs(car.speed));
    this.progress=Math.max(this.progress,car.trackIndex/track.count);
    if(this.cpGuard>0)this.cpGuard--;
    if(this.playerFin==null)this.updateCheckpoints(x,z);
    if(this.rivals){
      if(guest)network.interpolate(dt);
      this.updateRaceFinish();
      if(network.on)network.frame(dt);
      if(this.state==='finished')return;
      if(guest)network.input(dt);
    }
    if(lesson.active)lesson.update(this,dt,x,z);
    if(this.state!=='racing'||this.rivals||lesson.active)return;
    this.sample(dt,car);
    this.gi=view.ghost(this.time-this.lapStart,this.gi);
  }
}
