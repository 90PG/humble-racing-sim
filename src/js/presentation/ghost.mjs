import {clamp} from '../simulation/math.mjs';

// Cursor belongs to the current lap. Seeking back also handles a new recording.
export function showGhost(ghost,trajectory,time,index=0){
  if(!ghost||!trajectory?.length)return 0;
  const last=trajectory.length-1;
  let i=clamp(index,0,last);
  while(i<last-1&&trajectory[i+1][0]<time)i++;
  while(i>0&&trajectory[i][0]>time)i--;
  const a=trajectory[i],b=trajectory[Math.min(i+1,last)];
  const f=b[0]>a[0]?clamp((time-a[0])/(b[0]-a[0]),0,1):0;
  ghost.root.position.set(a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f,a[3]+(b[3]-a[3])*f);
  const dy=b[4]-a[4];
  ghost.root.rotation.y=a[4]+Math.atan2(Math.sin(dy),Math.cos(dy))*f;
  ghost.root.visible=true;
  return i;
}
