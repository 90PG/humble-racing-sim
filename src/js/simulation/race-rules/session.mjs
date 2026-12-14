import {crossesGate} from './checkpoint.mjs';

export class RaceSession {
  constructor(){
    this.state='title';
    this.cameraMode=0;
    this.round=0;
    this.resetTiming(false);
  }

  resetTiming(loop){
    this.round++;
    this.prevState=null;
    this.stageInvalid=false;
    this.countdown=this.time=this.penalty=this.resets=this.progress=this.trip=0;
    this.messageT=this.splitT=this.cpGuard=0;
    this.nextCp=this.lap=1;
    this.lapStart=0;
    this.lastLap=null;
    this.lastLapValid=true;
    this.lapInvalid=this.finishArmed=this.carSwitched=false;
    this.outLap=!!loop;
    this.rivals=this.raceBestLap=this.playerFin=this.finishDeadline=this.finalRows=null;
    this.raceLaps=0;
    this.resetSamples();
  }

  get phase(){
    return this.state==='paused'?this.prevState:this.state;
  }

  markCarChanged(){
    if(this.phase==='racing')this.carSwitched=true;
  }

  markTeleport(loop){
    this.lapInvalid=true;
    if(!loop)this.stageInvalid=true;
  }

  resetSamples(){
    this.splits=[];
    this.rec=[];
    this.recT=this.gi=0;
  }

  gateEvent(track,vehicle,x,z){
    if(this.cpGuard>0)return;
    const last=track.checkpoints.length-1;
    const crossed=(cp,width=track.width*.55)=>crossesGate(track.samples[cp.index],x,z,vehicle.position,width);
    if(track.loop){
      const distance=track.samples[vehicle.trackIndex].length;
      if(distance>track.length*.4&&distance<track.length*.6)this.finishArmed=true;
      const finish=track.checkpoints[last];
      if(Math.min(distance,track.length-distance)<track.width*2&&crossed(finish,track.width*2)){
        if(this.finishArmed&&!this.outLap){
          return {kind:'lap',valid:crossed(finish)&&this.nextCp===last&&!this.lapInvalid};
        }
        if(this.outLap){
          this.outLap=false;
          this.finishArmed=this.lapInvalid=this.carSwitched=false;
          this.nextCp=1;
          this.lapStart=this.time;
          this.resetSamples();
          return {kind:'flying'};
        }
      }
      if(this.nextCp===last)return;
    }
    const gate=track.checkpoints[this.nextCp];
    if(gate&&crossed(gate))return {kind:'split'};
  }

  recordSplit(track,previous){
    const number=this.nextCp++;
    const time=track.loop?this.time-this.lapStart:this.time+this.penalty;
    this.splits.push(time);
    const best=previous?.[number-1];
    return {number,time,delta:best==null?null:time-best,finish:number===track.checkpoints.length-1};
  }

  completeLap(valid,best,allowRecord=true){
    const time=this.time-this.lapStart;
    const record=allowRecord&&!this.rivals&&valid&&!this.carSwitched&&(best==null||time<best);
    const lap={time,number:this.lap,record,valid,delta:valid&&best!=null?time-best:null};
    if(record){
      lap.splits=[...this.splits,time];
      if(this.rec.length>2)lap.trajectory=this.rec.map(([t,...p])=>[Math.round((t-this.lapStart)*100)/100,...p]);
    }
    if(this.rivals&&valid&&(this.raceBestLap==null||time<this.raceBestLap))this.raceBestLap=time;
    this.lastLap=time;
    this.lastLapValid=valid;
    this.lapStart=this.time;
    this.lap++;
    this.nextCp=1;
    this.lapInvalid=this.finishArmed=this.carSwitched=false;
    this.resetSamples();
    return lap;
  }

  stageResult(best,length){
    const total=this.time+this.penalty,par=length/15+20;
    return {total,record:!this.stageInvalid&&!this.carSwitched&&(best==null||total<best),
      delta:best==null?null:total-best,rating:total<par*.82?'S':total<par?'A':total<par*1.22?'B':'C'};
  }

  crossFinish(){
    if(this.playerFin!=null||this.lap<=this.raceLaps)return false;
    this.playerFin=this.time;
    return true;
  }

  finishExpired(){
    if(this.finishDeadline==null&&(this.playerFin!=null||this.rivals.list.some(r=>r.finishTime!=null))){
      this.finishDeadline=this.time+120;
    }
    return this.finishDeadline!=null&&this.time>=this.finishDeadline;
  }

  sample(dt,car){
    this.recT-=dt;
    if(this.recT>0)return;
    this.recT=.2;
    this.rec.push([Math.round(this.time*100)/100,car.position.x,car.position.y,car.position.z,car.yaw]);
  }
}
