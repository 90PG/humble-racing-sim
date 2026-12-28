import {nameAliases,setLang,trName} from '../src/js/infrastructure/i18n/index.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {regionDistance} from '../src/js/world/streaming/region-distance.mjs';

const read=file=>fs.readFileSync(new URL('../src/'+file,import.meta.url),'utf8');
const T=new Function('window',read('vendor/three.js')+';return window.THREE')({});
const source=read('js/world/062-nz-landmarks.js');
const {marks,build,city}=new Function('T',source+'\n'+read('js/world/062-wellington-landmarks.js')+
  ';return {marks:NZ_EXTRA_LANDMARKS,build:nzLandmarkModel,city:WELLINGTON_LANDMARKS}')(T);
const stages=new Function(read('data/nz.js')+';return NZ_INDEX.map(nat=>({nat}))')();
const choices=new Function('STAGES','RallyRuntime',read('js/presentation/hud/532-nz-picker.js')+
  ';return nzRegionChoices')(stages,{regionDistance});

function parts(mark){
  const all=[];
  const add=(geo,color,x,y,z)=>{
    geo.computeBoundingBox();
    const b=geo.boundingBox.translate(new T.Vector3(x,y,z));
    assert.ok(geo.attributes.position.array.every(Number.isFinite),mark.n);
    all.push(b);
    geo.dispose();
  };
  build({...mark,yaw:0},add);
  return all;
}

test('all 16 regions offer a local destination and each NZ departure occurs exactly once',()=>{
  const sites=marks.concat(city.map(m=>({...m,region:'wellington'})));
  const rows=choices(stages.map((s,i)=>i),sites);
  assert.equal(rows.length,16);
  for(const row of rows)assert.ok(row.marks.length,row.region.name);
  const names=rows.flatMap(row=>row.marks.map(m=>m.n));
  const facilities=['Wellington Free Ambulance','University of Otago Wellington','惠灵顿区域医院',
    'Te Wao Nui 儿童医院','新西兰上诉法院'];
  for(const n of facilities){
    assert.ok(city.some(m=>m.n===n),n);
    assert.ok(!names.includes(n),n);
  }
  assert.equal(names.length,sites.length-facilities.length);
  assert.equal(new Set(names).size,names.length);
  for(const [id,n] of [['auckland','伊甸公园体育场'],['otago','但尼丁火车站'],['wellington','旧圣保罗教堂'],['nelson','尼尔森基督教座堂']]){
    assert.ok(rows.find(r=>r.region.id===id).marks.some(m=>m.n===n),n);
  }
});

test('Wellington destinations keep English names and bilingual search in both locales',()=>{
  const sites=marks.concat(city.map(m=>({...m,region:'wellington'})));
  for(const lang of ['zh','en']){
    setLang(lang);
    const row=choices(stages.map((s,i)=>i),sites).find(r=>r.region.id==='wellington');
    for(const {n} of row.marks){
      assert.doesNotMatch(trName(n),/\p{Script=Han}/u,n);
      assert.ok(nameAliases(n).includes(trName(n)),n);
      assert.ok(nameAliases(n).some(a=>/\p{Script=Han}/u.test(a)),n);
    }
    assert.ok(row.marks.some(m=>trName(m.n)==='Wellington Airport Terminal'));
    assert.ok(!row.marks.some(m=>m.n==='Wellington Free Ambulance'));
    assert.equal(trName('惠灵顿区域医院'),'Wellington Regional Hospital');
    assert.equal(trName('Te Wao Nui 儿童医院'),"Te Wao Nui Children's Hospital");
  }
  setLang('zh');
});

test('mapped landmark replacements remove their original pack POI without moving the new centre',()=>{
  const src=read('js/world/road-network/061-japan.js');
  const features=new Function(source+'\n const cfg={extraLandmarks:()=>NZ_EXTRA_LANDMARKS};'+
    src.slice(src.indexOf('  function windowFeatures('),src.indexOf('  function commit(built,'))+
    ';return windowFeatures')();
  const pois=['otago','auckland'].flatMap(id=>{
    const b=gunzipSync(fs.readFileSync(new URL('../maps/nz-'+id+'.gz',import.meta.url)));
    return JSON.parse(b.subarray(12,12+b.readUInt32LE(8))).pois;
  });
  const {landmarks}=features({pois,overlayLandmarks:[]});
  for(const m of marks.filter(m=>m.pack)){
    const [x,z]=m.pack;
    const original=pois.find(p=>p[1]===x&&p[2]===z&&p[7]===m.kind);
    assert.ok(original,m.n);
    assert.ok(!landmarks.some(p=>p.n===original[0]),original[0]);
    assert.equal(landmarks.filter(p=>p.n===m.n&&p.x===m.x&&p.z===m.z).length,1,m.n);
  }
});

test('the Sky Tower has a continuous section and Eden Park has four grounded floodlights',()=>{
  const sky=parts(marks.find(m=>m.model==='skytower')).sort((a,b)=>a.min.y-b.min.y);
  let top=0;
  for(const b of sky){
    assert.ok(b.min.y<=top+.001,'gap above '+top+' m');
    top=Math.max(top,b.max.y);
  }
  assert.equal(top,328);
  const park=parts(marks.find(m=>m.model==='edenpark'));
  const poles=park.filter(b=>b.max.y-b.min.y>40);
  assert.equal(poles.length,4);
  for(const b of poles){
    assert.equal(b.min.y,0);
    assert.ok(park.some(p=>Math.abs(p.max.y-46)<.001&&p.intersectsBox(b)));
  }
  assert.equal(new Set(poles.map(p=>[Math.sign(p.min.x),Math.sign(p.min.z)].join())).size,4);
  assert.ok(park.every(p=>p.min.y>=-2&&p.max.y<=46.01));
});

test('Sky Stadium roof, turf and orientation use metre-scale Wellington dimensions',()=>{
  const stadium=city.find(m=>m.n==='天空体育场'),bounds=new T.Box3();
  let turf;
  const add=(g,color,x=0,y=0,z=0)=>{
    g.computeBoundingBox();
    const b=g.boundingBox.translate(new T.Vector3(x,y,z));
    bounds.union(b);
    if(g.type==='CylinderGeometry')turf=b;
    g.dispose();
  };
  stadium.model(add,(x,y,z,w,h,d,c)=>add(new T.BoxGeometry(w,h,d),c,x,y,z));
  const span=bounds.getSize(new T.Vector3()),grass=turf.getSize(new T.Vector3());
  assert.ok(Math.abs(span.x-185)<.05&&Math.abs(span.z-235)<.05);
  assert.ok(Math.abs(bounds.max.y-turf.max.y-26)<.1);
  assert.ok(Math.abs(Math.PI*grass.x*grass.z/4-16162)<1);
  assert.ok(Math.abs(stadium.yaw-2.77+11.2)<.1);
});
