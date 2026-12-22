// Run with a local preview and Playwright, e.g. UNCAPPED=1 node nz-input-bench.mjs
// Measures DOM event to simulation sampling. This excludes physical keyboard,
// compositor and display latency. Do not count map workers' animation callbacks.
import {chromium} from 'playwright';
import {writeFileSync} from 'node:fs';
const url=new URL(process.argv[2]||'http://127.0.0.1:8137/');
for(const [key,value] of Object.entries({stage:'nz-wellington',at:'-41.285741,174.776415',
  drive:'manual',autostart:1,traffic:'busy',fps:'mini',weather:'dry',light:'day'})){
  if(!url.searchParams.has(key))url.searchParams.set(key,value);
}
const uncapped=process.env.UNCAPPED==='1';
const corrections=process.env.LONG==='1'?40:16;
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',
  args:['--enable-gpu',...(uncapped?['--disable-frame-rate-limit','--disable-gpu-vsync']:[])]});
try{
  const page=await browser.newPage({viewport:{width:1672,height:889},deviceScaleFactor:2});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>{
    const frames=[],keys=[],pending=[];
    window.driveProbe={frames,keys};
    for(const name of ['keydown','keyup'])addEventListener(name,event=>{
      if(event.code.startsWith('Arrow'))pending.push({code:event.code,name,at:event.timeStamp});
    });
    // Hook as the runtime is exposed, before its first driving frame.
    Object.defineProperty(window,'__RALLY',{configurable:true,set(runtime){
      Object.defineProperty(window,'__RALLY',{configurable:true,writable:true,value:runtime});
      const input=runtime.input,{update,end}=input;
      let start;
      input.update=function(dt){
        start=performance.now();
        const result=update.call(this,dt);
        for(const row of pending)keys.push({...row,latency:performance.now()-row.at});
        pending.length=0;
        return result;
      };
      input.end=function(){
        if(start!=null)frames.push({start,ms:performance.now()-start});
        start=null;
        return end.call(this);
      };
    }});
  });
  await page.goto(url.href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__RALLY?.race.state==='racing',null,{timeout:90000});
  await page.keyboard.down('ArrowUp');
  for(let i=0;i<corrections;i++){
    await page.waitForTimeout(660);
    const key=i%2?'ArrowLeft':'ArrowRight';
    await page.keyboard.down(key);
    await page.waitForTimeout(85);
    await page.keyboard.up(key);
  }
  await page.keyboard.up('ArrowUp');
  await page.waitForTimeout(200);
  const data=await page.evaluate(()=>({...driveProbe,errors:window.__frameErrs||[]}));
  const {frames,keys}=data;
  if(process.argv[3])writeFileSync(process.argv[3],JSON.stringify(data));
  if(errors.length||data.errors.length||frames.length<2||keys.length!==2*corrections+2)
    throw Error(JSON.stringify({errors,frameErrors:data.errors,frames:frames.length,keys:keys.length}));
  function stats(values){
    values.sort((a,b)=>a-b);
    const q=p=>Number(values[Math.ceil(p*values.length)-1].toFixed(2));
    return {median:q(.5),p95:q(.95),p99:q(.99),max:q(1)};
  }
  const intervals=frames.slice(1).map((f,i)=>f.start-frames[i].start);
  console.log({uncapped,frames:frames.length,fps:Math.round(10000*intervals.length/(frames.at(-1).start-frames[0].start))/10,
    firstFrameMs:frames[0].ms,firstInputMs:keys[0].latency,mainMs:stats(frames.map(f=>f.ms)),
    intervalMs:stats(intervals),inputMs:stats(keys.map(k=>k.latency)),over50:intervals.filter(dt=>dt>50).length});
}finally{await browser.close()}
