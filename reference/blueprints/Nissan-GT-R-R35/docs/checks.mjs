// The Integra review harness checks raw and assembled meshes in the same cameras.
import {checkBody} from '../../dc5-checks.mjs';
import {readFileSync} from 'node:fs';

const {images}=JSON.parse(readFileSync(new URL('./stations.json',import.meta.url)));
const silver=0xb6bdc3,red=0xc0272d;
const view=(name,ref,yaw,pitch,crop)=>{
  const [u,v,scale]=images[name];
  return {ref,yaw,pitch,crop,u,v,scale};
};
const catalogue=[
  {ref:4,yaw:38.045,pitch:4.968,roll:.346,d:11.377,scale:505.062,u:1267.8,v:855.42,crop:[42,288,2268,1218]},
  {ref:5,yaw:135.175,pitch:11.227,roll:-.085,d:9.733,scale:247.848,u:572.493,v:419.304,crop:[44,148,1176,632]},
  {ref:6,yaw:99.918,pitch:2.439,roll:.192,d:15.232,scale:208.723,u:515.647,v:495.578,crop:[0,206,1024,550]}
].map(v=>({...v,color:silver,sun:v.yaw-42}));
const caption='NISSAN   /   GT-R     ·     CBA-R35     /     2008';
const curves=[
  {...catalogue[2],crop:[2,378,428,246]},
  {...catalogue[0],crop:[606,678,860,494]},
  {yaw:-145,pitch:16,sun:-186,scale:421,aim:[-.89,.757,-1.21],color:red},
  {yaw:145,pitch:8,sun:104,scale:758,aim:[.598,.36,-2.23],color:silver}
];
// Reuse the whole-car photo calibration. Only narrow the field of view.
const sidePhotos=[
  {...catalogue[0],crop:[1000,465,1314,730]},
  {...catalogue[2],crop:[128,299,738,410]},
  {...catalogue[1],crop:[93,220,756,420]}
];
const sideLights=[
  {yaw:35,pitch:8,sun:-6,scale:229,aim:[.81,.675,-.12],color:silver},
  {yaw:90,pitch:1,sun:48,scale:186,aim:[.84,.69,-.07],color:silver},
  {yaw:136,pitch:10,sun:95,scale:207,aim:[.77,.66,-.07],color:silver}
];
const sideReview=process.argv.includes('--before')&&process.argv.includes('--side')?{
  'flank-camera':{w:745,h:375,labels:['2008   /   R35'],columns:['调整前','调整后'],
    views:['before','current'].map(model=>({model,yaw:35,pitch:8,scale:148,sun:-6,color:silver}))},
  'flank-revision':{w:756,h:366,labels:['前斜','侧面','后斜'],columns:['调整前','调整后'],
    views:sideLights.flatMap(v=>[{...v,model:'before'},v])}
}:{};
const tip={...curves[3],yaw:135,pitch:7,scale:1190,aim:[.623,.35,-2.23]};
const corners=process.argv.includes('--detail-before')?{
  'exhaust-revision':{w:560,h:304,labels:['R35    /    四出排气'],columns:['初稿','修改后'],
    views:[{...tip,model:'detailBefore'},tip]},
  'surface-revision':{w:646,h:372,labels:['前轮拱','灯尖与翼子板','后肩','排气口'],
    columns:['初稿','修改后'],views:curves.flatMap(v=>[{...v,model:'detailBefore'},v])}
}:{};
await checkBody('r35',new URL('../',import.meta.url),{
  launch:silver,blue:red,blackPillars:true,viewScale:148,lightingScale:128,
  photos:['photos/heritage-front.jpg','photos/rear-2008.jpg','photos/side-2008.jpg'],
  studio:catalogue,
  ends:[view('front',0,0,0,[-9,-7,302,223]),view('rear',1,180,0,[-9,-20,302,223])],
  profiles:[view('side',2,90,0,[-15,-245,2450,1164]),view('top',3,90,90,[-15,-42,2450,1164])],
  revision:{caption,matchPaint:true,angles:[38,137].map(yaw=>({yaw,pitch:8,scale:157,sun:yaw-43,color:silver}))},
  details:{
    ...corners,...sideReview,
    'flank-photo':{kind:'photo',w:648,h:360,labels:['前斜','近侧视','后斜'],columns:['2008 年实车','游戏实装'],
      views:sidePhotos.flatMap(v=>[v,v])},
    'flank-light':{w:652,h:289,views:[
      {...sideLights[0],scale:278},
      {yaw:-35,pitch:16,sun:-76,scale:258,aim:[-.81,.69,-.15],color:red},
      {...sideLights[1],scale:201,sun:114},
      {...sideLights[2],scale:255,sun:156}
    ]},
    'surfaces':{w:645,h:370,views:curves},
    'lamps':{w:754,h:378,labels:['前灯与进气口','尾灯与后围'],caption,
      views:[0,35,180,145].map((yaw,i)=>({yaw,pitch:5,scale:348,
        aim:[0,i<2?.53:.71,i<2?2.006:-2.02],sun:yaw-49,color:silver}))},
    'sides':{w:920,h:349,n:1,views:[90,-90].map(yaw=>({yaw,pitch:0,scale:183,sun:yaw-39,color:silver}))},
    'oblique':{w:720,h:365,views:[18,69,118,167,-28,-154].map((yaw,i)=>({
      yaw,pitch:i<2?4:i<4?8:30,scale:i<4?145:101,sun:yaw-44,color:silver}))}
  }
});
