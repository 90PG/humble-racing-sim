import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {roomPages,report} from './fixtures/room-pages.mjs';
import {openDriver,roadStart,onAll} from './fixtures/road-room.mjs';

// The host decides the time of day of a room. A preset or an exact instant
// chosen in the view panel becomes room config through the relay and lands
// for everyone. A guest cannot move it.
const winter=Date.UTC(2026,5,20,19,30); // 2026-06-21 07:30 NZST
const evening=Date.UTC(2026,5,21,5,45); // 2026-06-21 17:45 NZST
const morning=Date.UTC(2026,5,20,21,15); // 2026-06-21 09:15 NZST
const panel=()=>{
  const buttons={};
  for(const b of document.querySelectorAll('[data-daylight]'))buttons[b.dataset.daylight]=b.disabled;
  const row=document.getElementById('daylight-custom-row');
  return {role:net.role,state:net.state,config:net.config,time:lightMode(),utc:net.environment.utc,
    hour:net.environment.hour,buttons,custom:!row.classList.contains('hidden'),
    date:document.getElementById('daylight-date').value,clock:document.getElementById('daylight-time').value,
    inputs:[...row.querySelectorAll('input')].map(i=>i.disabled),notice:window.roomNotice??null};
};
const confirmed=(page,time,timeAt)=>page.waitForFunction(([time,timeAt])=>net.config?.time===time&&
  (time!=='custom'||net.config.timeAt===timeAt),[time,timeAt],{timeout:30000});

await roomPages(async({open})=>{
  const pages=await Promise.all(['A','D'].map(id=>openDriver(open,id,{car:'c6z06'})));
  const [h,b]=pages;
  await onAll(pages,()=>{
    const message=game.race.message.bind(game.race);
    game.race.message=(text,seconds)=>{window.roomNotice=text;return message(text,seconds)};
  });
  // The host's own "custom" setting founds the room on that instant.
  await h.evaluate(at=>{settings.daylight='custom';settings.daylightAt=at},winter);
  await roadStart(pages,['A','D'],{weather:'dry',traffic:'off'});
  for(const p of pages){
    await confirmed(p,'custom',winter);
    await p.waitForFunction(at=>net.environment?.utc===at&&lightMode()==='custom',winter,{timeout:30000});
  }
  const [own,guest]=await onAll(pages,panel);
  report('room-time-founded',{own,guest});
  assert.equal(own.hour,7.5);
  assert.equal(guest.hour,7.5);
  // Host: every time button but "auto" works and the date and time boxes are live.
  assert.deepEqual(own.buttons,{live:false,dawn:false,day:false,dusk:false,night:false,cycle:false,custom:false,auto:true});
  assert.equal(own.custom,true);
  assert.deepEqual(own.inputs,[false,false]);
  assert.equal(own.date+' '+own.clock.slice(0,5),'2026-06-21 07:30');
  // Guest: the same pinned instant on display, nothing to change.
  assert.deepEqual(guest.buttons,{live:true,dawn:true,day:true,dusk:true,night:true,cycle:true,custom:true,auto:true});
  assert.deepEqual(guest.inputs,[true,true]);
  assert.equal(guest.date+' '+guest.clock.slice(0,5),'2026-06-21 07:30');
  // The pause menu lists the pinned instant as its own choice instead of showing the first preset.
  await h.evaluate(()=>game.race.pause());
  const picked=await h.evaluate(()=>{
    const s=document.querySelector('[data-road-field="time"]');
    return {value:s.value,label:s.selectedOptions[0].textContent,disabled:s.disabled};
  });
  await h.evaluate(()=>game.race.resume());
  assert.equal(picked.value,'custom');
  assert.ok(picked.label.endsWith('07:30'),picked.label);
  assert.equal(picked.disabled,false);

  async function advance(ticks){
    for(let i=0;i<ticks;i+=60){
      await h.evaluate(n=>{
        Object.assign(game.input.state,{brake:1,throttle:0,steer:0});
        for(let j=0;j<n;j++)runRoadStep(1/60);
      },Math.min(ticks-i,60));
      await delay(150);
    }
  }
  const landed=async at=>{
    for(const p of pages)await p.waitForFunction(
      a=>a==null?net.environment.time!=='custom':net.environment.utc===a,at,{timeout:30000});
    return onAll(pages,panel);
  };
  // The host moves the pinned instant: three seconds of notice, then it lands directly.
  await onAll(pages,()=>{window.roomNotice=null});
  await h.evaluate(()=>{
    const input=document.getElementById('daylight-time');
    input.value='17:45';
    input.dispatchEvent(new Event('input',{bubbles:true}));
  });
  for(const p of pages)await confirmed(p,'custom',evening);
  await advance(200);
  const [moved,guestMoved]=await landed(evening);
  report('room-time-moved',{moved,guestMoved});
  for(const row of [moved,guestMoved]){
    assert.equal(row.clock.slice(0,5),'17:45');
    assert.equal(row.date,'2026-06-21');
  }
  // A time-only change announces the time, not the weather.
  for(const p of pages)assert.equal(await p.evaluate(()=>window.roomNotice),await p.evaluate(()=>t('net.changeTime')));
  assert.deepEqual(guestMoved.inputs,[true,true]);
  // A preset from the host travels to everyone and drops the pinned instant.
  await h.evaluate(()=>document.querySelector('[data-daylight="night"]').click());
  for(const p of pages)await p.waitForFunction(()=>net.config?.time==='night'&& !('timeAt' in net.config),null,{timeout:30000});
  await advance(2000);
  const [night,guestNight]=await landed(undefined);
  assert.equal(night.time,'night');
  assert.equal(guestNight.time,'night');
  assert.equal(night.hour,0);
  assert.equal(guestNight.hour,0);
  assert.equal(night.custom,false);
  assert.equal(await h.evaluate(()=>document.querySelector('[data-daylight="night"]').classList.contains('on')),true);
  // A guest cannot move the room's time, whatever the panel or the API is asked.
  await b.evaluate(()=>{setDaylightInstant('2026-06-21','08:00');changeLight('custom');changeLight('day')});
  assert.equal(await b.evaluate(()=>net.config.time),'night');
  assert.equal(await b.evaluate(()=>setRoomTime('day')),false);
  assert.equal(await b.evaluate(()=>roomTimeControl()),null);
  assert.equal(await h.evaluate(()=>roomTimeControl()),'environment');
  // The room moves on with the next host, who now owns the time.
  await h.evaluate(()=>netLeave());
  await b.waitForFunction(()=>net.role==='host'&&game.roadWorld?.host&&!game.roadWorld.promoting&&!net.recovering,
    null,{timeout:90000});
  assert.equal(await b.evaluate(()=>roomTimeControl()),'environment');
  await b.evaluate(()=>setDaylightInstant('2026-06-21','09:15'));
  await confirmed(b,'custom',morning);
  for(let i=0;i<200;i+=60){
    await b.evaluate(n=>{for(let j=0;j<n;j++)runRoadStep(1/60)},Math.min(200-i,60));
    await delay(150);
  }
  await b.waitForFunction(at=>net.environment.utc===at&&lightMode()==='custom',morning,{timeout:30000});
  report('room-time-handed-over',{panel:await b.evaluate(panel)});
},{road:true});
