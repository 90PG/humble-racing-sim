import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {repairSteepProfile} from '../tools/nz-fix-steep-810653629.mjs';
import {decodeProfileTile,applyRoadProfiles,profileWindow} from '../src/js/world/road-network/nz-profile-tiles.mjs';
import {readOverrides} from '../tools/nz-road-overrides.mjs';
import {encodeProfileTile} from '../tools/nz-road-profiles.mjs';
import {fitNzRoadGrades,reconcileNzGrades} from '../src/js/world/road-network/nz-road-grades.mjs';
const file='maps/nz-road-profiles/2aa9d8e0cf74770b5540565732820a23b535cf72f867bfc738f85ca9cd439518.gz';
test('audited Waikato road follows the 1 m data without moving the rest of the way', {skip:!fs.existsSync(file)},()=>{
  const original=decodeProfileTile(gunzipSync(fs.readFileSync(file))).get(810653629);
  const samples=JSON.parse(fs.readFileSync('reference/nz-road-audits/810653629.json')).samples;
  const repaired=repairSteepProfile(original,samples),n=original.length-7,length=original[5]*.01;
  let oldError=0,newError=0;
  const at=(p,d)=>{const v=d/length*n,j=Math.min(n-1,Math.floor(v)),f=v-j;return (p[6+j]*(1-f)+p[7+j]*f)*.001};
  for(const [d,h] of samples){oldError+=(at(original,d)-h)**2;newError+=(at(repaired,d)-h)**2}
  assert.ok(newError<oldError*.4);
  for(let i=0;i<=n;i++){
    const d=length*i/n;
    if(d<=340||d>=852)assert.equal(repaired[6+i],original[6+i]);
    if(i&&d>340&&d<852)assert.ok(Math.abs(repaired[6+i]-repaired[5+i])*.001/(length/n)<.325);
  }
});

test('the audited interval stays measured during runtime grade fitting', {skip:!fs.existsSync(file)},async()=>{
  const original=decodeProfileTile(gunzipSync(fs.readFileSync(file))).get(810653629);
  const samples=JSON.parse(fs.readFileSync('reference/nz-road-audits/810653629.json')).samples;
  const p=repairSteepProfile(original,samples),n=p.length-7,length=p[5]*.01;
  const P=new Float64Array((n+1)*4),levels=new Int16Array(n+1),owners=new Uint32Array(n+1);
  for(let i=0;i<=n;i++){
    const u=i/n;P[4*i]=p[0]+(p[2]-p[0])*u;P[4*i+2]=p[1]+(p[3]-p[1])*u;P[4*i+3]=length*u;
  }
  const road={id:810653629,rank:5,structure:0,_start:0,_end:n,anchors:[]},roads=[road],joins=new Map();
  const {pin}=readOverrides().profiles.find(r=>r.way===road.id);
  const load=profileWindow([{b:[0,0,1,1],url:'tile',pins:[[road.id,...pin]]}],
    async()=>encodeProfileTile([[road.id,p]]));
  [...applyRoadProfiles(await load(0,0,1),P,levels,owners,roads,joins)];
  assert.equal(road.surveyed[100],1);
  assert.equal(road.surveyed[50],0);
  assert.equal(road.surveyed[220],0);
  const before=Array.from({length:n+1},(_,i)=>P[i*4+1]);
  fitNzRoadGrades(P,owners,roads,joins);
  [...reconcileNzGrades(P,owners,roads,joins,levels)];
  for(let i=0;i<=n;i++)if(road.surveyed[i])assert.ok(Math.abs(P[i*4+1]-before[i])<.001);
});
