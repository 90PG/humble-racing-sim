import {spawn} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';

export const road={v:2,mode:'road',stage:'nz-wellington',site:'nz',region:'wellington',
  build:'fixture-2026',canResume:true,car:'e90'};
export const circuit={...road,site:'main',mode:'race',region:'',stage:'test-loop'};
export async function localRelay(t,env={}){
  const child=spawn(process.execPath,['server/relay.mjs','tests'],{
    env:{...process.env,PORT:'0',RELAY_HOST:'127.0.0.1',RELAY_ROAD_ROOMS:'1',...env}});
  t.after(()=>child.kill());
  const [line]=await once(child.stdout,'data');
  const port=Number(String(line).match(/ready on :(\d+)/)[1]);
  return async(proxyPort=port)=>{
    assert.ok(Number.isInteger(proxyPort)&&proxyPort>0&&proxyPort<65536);
    const url='ws://127.0.0.1:'+proxyPort+'/ws';
    const ws=new WebSocket(url);
    t.after(()=>ws.close());
    ws.binaryType='arraybuffer';
    const messages=[];
    ws.onmessage=e=>messages.push(typeof e.data==='string'?JSON.parse(e.data):{t:'bytes',bytes:[...new Uint8Array(e.data)]});
    await once(ws,'open');
    assert.equal(ws.url,url);
    const send=data=>ws.send(data instanceof Uint8Array?data:JSON.stringify(data));
    async function get(type,pred=()=>true,timeout=1600){
      const end=Date.now()+timeout;
      do{
        const idx=messages.findIndex(m=>m.t===type&&pred(m));
        if(idx!==-1)return messages.splice(idx,1)[0];
        await new Promise(resolve=>setTimeout(resolve,5));
      }while(Date.now()<end);
      throw Error('Expected '+type+', received '+messages.map(m=>m.t+' '+(m.reason||'')).join(','));
    }
    return {ws,url,messages,send,get,async ask(data,type,pred,timeout){send(data);return get(type,pred,timeout)}};
  };
}
