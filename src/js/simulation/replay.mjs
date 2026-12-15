// Fixed-size chunks keep memory bounded and avoid allocating a frame object per sample.
// Each vehicle stores its position, unit quaternion, speed, heading, steering, lamp,
// wheel heights, wheel angles and visibility. Playback never advances a rigid body.
// Optional trailer quaternion and accumulated bogie angle occupy 21..25.
export const POSE_SIZE=26;
const CHUNK=256;
const floatSize=Float32Array.BYTES_PER_ELEMENT;
export class ReplayTape {
  constructor(cars,{hz=20,seconds=1800}={}){
    if(!Number.isInteger(cars)||cars<1||cars>8||!Number.isFinite(hz)||hz<=0||
      !Number.isFinite(seconds)||seconds<=0)throw new RangeError('Invalid replay dimensions');
    this.cars=cars;
    this.stride=1+cars*POSE_SIZE;
    this.interval=1/hz;
    this.capacity=Math.max(2,Math.floor(hz*seconds));
    this.chunks=[];
    this.first=0;
    this.length=0;
    this.next=0;
  }
  get bytes(){return this.chunks.length*CHUNK*this.stride*floatSize}
  get start(){return this.length?this.time(0):0}
  get end(){return this.length?this.time(this.length-1):0}
  time(i){
    const slot=(this.first+i)%this.capacity;
    return this.chunks[Math.floor(slot/CHUNK)][slot%CHUNK*this.stride];
  }
  append(time,write,force=false){
    if(!Number.isFinite(time)||time<0||(!force&&time+1e-8<this.next))return false;
    if(this.length&&Math.fround(time)<=this.end)return false;
    const slot=(this.first+this.length)%this.capacity;
    const row=this.chunks[Math.floor(slot/CHUNK)]??=new Float32Array(CHUNK*this.stride);
    const base=slot%CHUNK*this.stride;
    row[base]=time;
    for(let j=0;j<this.cars;j++)write(j,row,base+1+j*POSE_SIZE);
    if(this.length<this.capacity)this.length++;
    else this.first=(this.first+1)%this.capacity;
    this.next=time-this.next>=this.interval?time+this.interval:this.next+this.interval;
    return true;
  }
  sample(t,read){
    if(!this.length||!Number.isFinite(t))return;
    let lo=0,hi=this.length-1;
    while(hi-lo>1){
      const mid=(lo+hi)>>1;
      if(this.time(mid)<=t)lo=mid;
      else hi=mid;
    }
    const a=(this.first+lo)%this.capacity,b=(this.first+hi)%this.capacity;
    const A=this.chunks[Math.floor(a/CHUNK)],B=this.chunks[Math.floor(b/CHUNK)];
    const i=a%CHUNK*this.stride,j=b%CHUNK*this.stride;
    const fraction=B[j]>A[i]?Math.max(0,Math.min(1,(t-A[i])/(B[j]-A[i]))):0;
    for(let k=0;k<this.cars;k++){
      const u=i+1+k*POSE_SIZE,v=j+1+k*POSE_SIZE;
      // Never fly across the map when a car is reset or teleported.
      const jump=(A[u]-B[v])**2+(A[u+1]-B[v+1])**2+(A[u+2]-B[v+2])**2>225;
      read(k,A,u,B,v,jump&&fraction<1?0:fraction);
    }
  }
}
