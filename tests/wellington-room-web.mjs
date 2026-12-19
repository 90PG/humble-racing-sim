// SITE and CHROME select the local preview and browser. Reports stay in /tmp by default.
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {WELLINGTON_ROOM} from './fixtures/wellington-room.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const source=readFileSync(new URL('../src/js/world/road-network/061-japan.js',import.meta.url),'utf8');
const toGeo=new Function('const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));'+
  source.slice(source.indexOf('function nationAeqdToGeo('),source.indexOf('const JAPAN_DECODE_KEEP'))+
  ';return nationAeqdToGeo;')();
const output=process.env.OUT||'/tmp/wellington-room-web';
mkdirSync(output,{recursive:true});
const selected=new Set(process.argv.slice(2));
const boundary=WELLINGTON_ROOM.boundary;
const points=[...WELLINGTON_ROOM.samples,
  {id:'I-in',position:{x:boundary.inside[0],z:boundary.inside[1]}},
  {id:'I-out',position:{x:boundary.outside[0],z:boundary.outside[1]}},
  {id:'I-turn',position:{x:boundary.turnaround.x,z:boundary.turnaround.z}}];
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||undefined,
  args:['--enable-unsafe-swiftshader']});
const results=[];
try{
  for(const point of points){
    if(selected.size&&!selected.has(point.id)&&!(selected.has('I')&&point.id.startsWith('I-')))continue;
    const [longitude,latitude]=toGeo(point.position.x,-point.position.z,WELLINGTON_ROOM.projection);
    const url=new URL(process.env.SITE||'http://127.0.0.1:8147');
    url.search=new URLSearchParams({stage:'nz-wellington',drive:'manual',autostart:'1',fast:'1',
      at:latitude+','+longitude,imagery:'0',traffic:'off',q:'low',light:'day',weather:'dry'});
    const drive=point.id==='I-turn'&&process.env.BOUNDARY_DRIVE==='1';
    if(drive)url.searchParams.set('roadRoomPreview','1');
    const page=await browser.newPage({viewport:{width:1000,height:650}});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    const started=Date.now();
    const report={id:point.id,url:String(url),browser:browser.version(),errors};
    try{
      await page.goto(String(url),{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>window.__RALLY?.race.state==='racing'&&document.querySelector('#boot.hidden'),
        null,{timeout:120000});
      await page.waitForFunction(()=>!__RALLY.nations.nz.building&&
        tileHeightAt(game.car.position.x,game.car.position.z)!=null,null,{timeout:120000});
      report.loadMs=Date.now()-started;
      report.actual=await page.evaluate(()=>{
        const {car,track}=game;
        const sample=track.samples[car.trackIndex],road=track.roads[sample.road];
        return {x:car.position.x,y:car.position.y,z:car.position.z,road:road.id,label:road.label,
          structure:road.structure,oneway:road.oneway,region:NATIONS.nz.resident,
          insideRegion:RallyRuntime.regionDistance(NZ_INDEX.find(region=>region.id==='wellington').outline,
            car.position.x,car.position.z)===0,
          window:NATIONS.nz.windowSeq,pendingDisplayJobs:__RALLY.stream.jobs.length,
          ground:contactHeight(car.position.x,car.position.z,car.trackIndex,car.position.y)};
      });
      assert.ok(Number.isFinite(report.actual.x+report.actual.y+report.actual.z+report.actual.ground));
      report.snapDistance=Math.hypot(report.actual.x-point.position.x,report.actual.z-point.position.z);
      assert.ok(report.snapDistance<250,point.id+' runtime snap too far');
      assert.equal(report.actual.insideRegion,point.id!=='I-out',point.id+' region membership');
      const expected=point.observedRuntimeRoad;
      if(expected){
        assert.equal(report.actual.road,expected.way);
        assert.equal(report.actual.structure,expected.structure);
      }
      if(drive){
        await page.waitForFunction(()=>game.roadRegion?.track===game.track&&
          !NATIONS.nz.building&&tileHeightAt(202610,-82685)!=null&&tileHeightAt(202658,-82744)!=null,
          null,{timeout:120000});
        report.drive=await page.evaluate(async({way,turnaround})=>{
          const {car,track,race,roadRegion:guard}=game;
          const road=track.roads.find(r=>r.id===way);
          if(!road)throw Error('missing highway');
          const candidates=[];
          for(let i=road._start;i<=road._end;i++){
            const p=track.samples[i].p,d=Math.hypot(p.x-turnaround.x,p.z-turnaround.z);
            if(p.x<turnaround.x)candidates.push({i,d});
          }
          const {i}=candidates.sort((a,b)=>Math.abs(a.d-65)-Math.abs(b.d-65))[0];
          const s=track.samples[i],p=s.p,angle=Math.atan2(-s.t.x,-s.t.z);
          car.reset(i,{point:p.clone().addScaledVector(s.r,-roamLaneOffset(s,road)),yaw:angle});
          const plan=guard.inspect(car,{ready:()=>true,free:()=>true});
          const waiting=guard.inspect(car,{ready:()=>false}).state;
          const start={i,x:car.position.x,z:car.position.z,yaw:car.yaw};
          const states=[],frames=[];
          let peak=0,braking=false,minExit=Infinity;
          const started=performance.now();
          for(let step=0;step<600&&performance.now()-started<120000;step++){
            Object.assign(game.input.state,{steer:0,throttle:.75,throttleTarget:.75,brake:0,handbrake:false});
            race.update(.05);
            const b=car.roadBoundary;
            if(!b)throw Error('road boundary disabled');
            peak=Math.max(peak,car.speed);
            if(b.state==='brake'&&car.speed<peak-.5)braking=true;
            if(states.at(-1)!==b.state)states.push(b.state);
            if(Number.isFinite(b.exitDistance))minExit=Math.min(minExit,b.exitDistance);
            if(step%20===0)frames.push([step,b.state,car.trackIndex,car.speed,b.remaining,car.position.x,car.position.z]);
            if(b.state==='return')break;
            // Yield to the real asynchronous terrain and road-window work.
            if(b.state==='waiting'){
              Object.assign(game.input.state,{throttle:0,throttleTarget:0,brake:1});
              await new Promise(resolve=>requestAnimationFrame(resolve));
            }
          }
          race.pause();
          return {waiting,start,states,peak,braking,minExit,frames,turn:plan.turnaround?.way,
            warning:plan.warning?.way,warningName:plan.warning?.name,exit:plan.exitDistance,
            end:{x:car.position.x,z:car.position.z,speed:car.speed,way:game.track.roads[game.track.roadOf[car.trackIndex]].id}};
        },boundary);
        console.log('SH1',report.drive.states.join(' → '),report.drive.peak,report.drive.minExit);
        assert.equal(report.drive.waiting,'waiting');
        assert.equal(report.drive.warning,82613614);
        assert.equal(report.drive.turn,83013831);
        assert.ok(report.drive.peak>4&&report.drive.braking&&report.drive.minExit>0);
        assert.equal(report.drive.end.way,83013831);
        assert.equal(report.drive.states.at(-1),'return');
      }
      assert.deepEqual(errors,[]);
      report.status='passed';
    }catch(error){report.status='failed';report.failure=error.stack;}
    writeFileSync(join(output,point.id+'.json'),JSON.stringify(report,null,2));
    results.push(report);
    console.log(point.id,report.status,report.actual?.label,report.failure?.split('\n')[0]||'');
    await page.close();
  }
}finally{await browser.close();}
writeFileSync(join(output,'summary.json'),JSON.stringify(results,null,2));
if(results.some(report=>report.status==='failed'))process.exitCode=1;
