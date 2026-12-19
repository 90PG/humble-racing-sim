import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {nzTrafficIndex} from '../../src/js/world/streaming/nz-streets.mjs';
const code=readFileSync(new URL('../../src/js/world/road-network/060-roam-nav.js',import.meta.url),'utf8');
export const lanePath=vm.runInNewContext(code+'\nroamLanePath',{window:{}});
export const player=(seat,x,z,speed=0,yaw=0)=>({seat,position:{x,y:0,z},speed,yaw});
export function roadFixture({way=1,x=0,z=0,n=560,prefix=0,step=10,layer=0,oneway=false,more=[]}={}){
  const roads=[],samples=[],junctionBySample=new Map();
  function road(id,x,z,n,extra={}){
    const start=samples.length;
    const r={id,structure:layer,_start:start,_end:start+n-1,rank:4,w:7,lanes:2,oneway,...extra};
    for(let i=0;i<n;i++)samples.push({road:roads.length,p:{x,y:layer*6,z:z+i*step},t:{x:0,z:1},w:7,lanes:2});
    roads.push(r);
  }
  if(prefix)road(888,x+500,z,prefix);
  road(way,x,z,n);
  for(const p of more)road(...p);
  const track={roads,samples,junctionBySample,cityId:'nz',nation:'nz',
    streets:{traffic:nzTrafficIndex({format:'NZTR1',stops:[],turns:[],limits:[]})},
    samplesNear(a,b,r,out=[]){
      out.length=0;
      for(const rd of roads){
        const p=samples[rd._start].p;
        if(Math.abs(a-p.x)>r)continue;
        const lo=Math.max(rd._start,rd._start+Math.ceil((b-p.z-r)/step));
        const hi=Math.min(rd._end,rd._start+Math.floor((b-p.z+r)/step));
        for(let i=lo;i<=hi;i++)out.push(i);
      }
      return out;
    }};
  return track;
}
export const nearby=(x,z,r,out,t)=>t.samplesNear(x,z,r,out);
