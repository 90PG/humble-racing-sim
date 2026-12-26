// Metric faces, drawn here from the instrument references in reference/车型仪表.md.
// The scale is part of the cluster. The live redline and shift light are part of
// the powertrain. A tuned car can exceed a factory speedometer's last mark.
const e90Cluster={layout:'twin',speed:260,tach:8,accent:'#ff9d52',ink:'#ffc086',needle:'#ffac63',flip:true,start:-123};
// The HUD uses face identity to reload the instrument bindings on a vehicle change.
const ndCluster=speed=>({layout:'triple',centralRevCounter:true,speed,tach:8,accent:'#f9eeec',needle:'#f9eeec',ring:'steel'});
const VEHICLE_FACES={
  x7g07:        {layout:'mRoad',speed:260,tach:6,accent:'#ef9149'},
  e60535d:      {layout:'twin',speed:260,tach:6,accent:'#ff964f',ink:'#ffb471',needle:'#ff9255',flip:true,start:-122},
  e46330ci:     {layout:'twin',speed:250,tach:7,accent:'#ffa760',ink:'#ffaf70',needle:'#ff9f5e',flip:true,start:-120},
  e46330cd:     {layout:'twin',speed:250,tach:6,accent:'#ffa760',ink:'#ffaf70',needle:'#ff9f5e',flip:true,start:-120},
  e46325i:      {layout:'twin',speed:250,tach:7,accent:'#ffa760',ink:'#ffaf70',needle:'#ff9f5e',flip:true,start:-120},
  e46330i:      {layout:'twin',speed:250,tach:7,accent:'#ffa760',ink:'#ffaf70',needle:'#ff9f5e',flip:true,start:-120},
  e46325it:     {layout:'twin',speed:250,tach:7,accent:'#ffa760',ink:'#ffaf70',needle:'#ff9f5e',flip:true,start:-120},
  e46330it:     {layout:'twin',speed:250,tach:7,accent:'#ffa760',ink:'#ffaf70',needle:'#ff9f5e',flip:true,start:-120},
  e46325ti:     {layout:'twin',speed:250,tach:7,accent:'#ffa760',ink:'#ffaf70',needle:'#ff9f5e',flip:true,start:-120},
  e46325tilci:  {layout:'twin',speed:250,tach:7,accent:'#ffa760',ink:'#ffaf70',needle:'#ff9f5e',flip:true,start:-120},
  e46m3:        {layout:'twin',speed:300,tach:9,accent:'#ff9f52',ink:'#ffaf70',needle:'#ee493c',flip:true,start:-120},
  e46330cicab:  {layout:'twin',speed:250,tach:7,accent:'#ffa760',ink:'#ffaf70',needle:'#ff9f5e',flip:true,start:-120},
  e46m3cab:     {layout:'twin',speed:300,tach:9,accent:'#ff9f52',ink:'#ffaf70',needle:'#ee493c',flip:true,start:-120},
  e82135i:      {layout:'twin',speed:280,tach:8,accent:'#ff9150',ink:'#ffb16b',ring:'steel',flip:true,start:-125},
  e87120i:      {layout:'twin',speed:260,tach:8,accent:'#ff9852',ink:'#ffab69',needle:'#ffa26d',flip:true,start:-125},
  cl7:          {layout:'triple',speed:180,tach:9,accent:'#ff6065',needle:'#ff4a48',ring:'steel'},
  dc5:          {layout:'twin',speed:180,tach:9,accent:'#ee5743',needle:'#da3a24',ring:'steel',dialFace:'#d2d4de'},
  dc5fl:        {layout:'twin',speed:180,tach:9,accent:'#e64d44',needle:'#d31f2b',ring:'steel',dialFace:'#f3ecdc'},
  dc5s:         {layout:'twin',speed:180,tach:8,accent:'#e85136',needle:'#ce3036',ring:'steel',dialFace:'#e7e6e1'},
  eg6:          {layout:'twin',speed:180,tach:9,accent:'#ffb068',needle:'#f47743',ink:'#ffdbac',start:-119},
  r53:          {layout:'ivory',speed:250,tach:8,accent:'#f88048',needle:'#ff5c35',flip:true},
  nb1:          {layout:'twin',speed:180,tach:8,accent:'#abdda7',needle:'#f36245',ink:'#f5f7e5'},
  nb8:          {layout:'ivory',speed:180,tach:8,accent:'#fb9059',needle:'#ea553d'},
  nc1:          {layout:'twin',speed:180,tach:8,accent:'#ff9162',needle:'#ff5845',ring:'steel',start:-122},
  nc2:          {layout:'twin',speed:180,tach:8,accent:'#ff9c64',needle:'#ff5947',ring:'steel',start:-123},
  nc:           {layout:'twin',speed:180,tach:8,accent:'#ffa267',needle:'#ff6049',ring:'steel',start:-123},
  nc1rht:       {layout:'twin',speed:180,tach:8,accent:'#ff9162',needle:'#ff5845',ring:'steel',start:-122},
  nc2rht:       {layout:'twin',speed:180,tach:8,accent:'#ff9c64',needle:'#ff5947',ring:'steel',start:-123},
  nc3rht:       {layout:'twin',speed:180,tach:8,accent:'#ffa267',needle:'#ff6049',ring:'steel',start:-123},
  nd115:ndCluster(200),nd120:ndCluster(240),nd215:ndCluster(200),
  nd220:ndCluster(240),nd315:ndCluster(200),nd320:ndCluster(240),nd:ndCluster(200),nd12r:{...ndCluster(200),peakMark:7.2},
  nd1rf:ndCluster(200),nd2rf:ndCluster(200),nd3rf:ndCluster(200),
  gti7:         {layout:'twin',speed:280,tach:8,accent:'#ff4246',needle:'#ff484c',ring:'steel',start:-132},
  focusrs:      {layout:'twin',speed:300,tach:8,accent:'#21aafa',needle:'#57c6ff',ring:'steel',start:-132},
  golf7r:       {layout:'twin',speed:320,tach:8,accent:'#5db0ff',needle:'#428fff',ring:'steel',start:-132},
  prado14:      {layout:'twin',speed:180,tach:7,accent:'#b0dfff',needle:'#fb7452',ring:'band',start:-136},
  gtir:        {layout:'twin',speed:180,tach:9,accent:'#ff9357',ink:'#fafafa',needle:'#ff5228',start:-126},
  evo3:         {layout:'twin',speed:180,tach:9,accent:'#ffb347',ink:'#ffdda3',needle:'#ff6547',start:-126,italic:true},
  r1:           {layout:'arc',tach:15,accent:'#87c9ff'},
  cf450sr:      {layout:'inverse',tach:12,accent:'#65f0eb'},
  zx820rr:      {layout:'arc',tach:14,accent:'#ff7864'},
  vipervx:      {layout:'viper',speed:360,tach:7,accent:'#609bff',needle:'#ff5047',italic:true},
  c6z06:        {layout:'corvette',speed:340,tach:8,accent:'#9be4ff',italic:true},
  f458italia:   {layout:'italia',speed:360,tach:10,accent:'#f9bb40'},
  f458speciale: {layout:'speciale',speed:360,tach:10,accent:'#ffe43b'},
  sq7:          {layout:'twin',speed:300,tach:6,accent:'#f24243',needle:'#ff3933',ink:'#f0f4fa',ring:'steel',start:-135},
  a3rally:      {layout:'twin',speed:280,tach:8,accent:'#e6f1f4',ring:'steel',start:-135},
  e90:          e90Cluster,
  e90323:       e90Cluster,
  m3g80:        {layout:'mSport',tach:8,accent:'#75cfff'},
  x6mf96:       {layout:'mRoad',speed:330,tach:8,accent:'#92b6ff'},
  taycan:       {layout:'power',accent:'#7cdeff'},
  broncoraptor: {layout:'baja',tach:7,accent:'#ff9b52'},
  wrx:          {layout:'twin',speed:180,tach:8,accent:'#f57864',ink:'#fff4ef',ring:'band',needle:'#ff5544',start:-146,italic:true},
  wrxsti:       {layout:'twin',speed:280,tach:9,accent:'#ff776c',ink:'#ff9785',ring:'band',needle:'#fff5e3',start:-146,italic:true},
  ep3:          {layout:'triple',speed:180,tach:9,whiteTach:true,accent:'#fa5346',needle:'#d62822',ring:'steel'},
  ep3fl:        {layout:'triple',speed:180,tach:9,whiteTach:true,accent:'#fa5346',needle:'#d62822',ring:'steel'},
  fd2:          {layout:'multiplex',tach:9,accent:'#ff4142',needle:'#ff3539',italic:true},
  fl5:          {layout:'typeR',speed:320,tach:8,accent:'#ff344b',ink:'#f4f7ff'},
  ek9:          {layout:'twin',speed:180,tach:10,accent:'#ffc76c',ink:'#ffd19b',needle:'#ffd140',start:-132,italic:true},
  ek9race:          {layout:'twin',speed:180,tach:10,accent:'#ffc76c',ink:'#ffd19b',needle:'#ffd140',start:-132,italic:true},
  ek9fl:          {layout:'twin',speed:180,tach:10,accent:'#ffc76c',ink:'#ffd19b',needle:'#ffd140',start:-132,italic:true},
  ek9flrace:          {layout:'twin',speed:180,tach:10,accent:'#ffc76c',ink:'#ffd19b',needle:'#ffd140',start:-132,italic:true},
  ek9rx:          {layout:'twin',speed:180,tach:10,accent:'#ffc76c',ink:'#ffd19b',needle:'#ffd140',start:-132,italic:true},
  fit01:        {layout:'twin',speed:180,tach:8,accent:'#9fd8f0',ink:'#f2f7fa',needle:'#2f9fd0',start:-130},
  fit08:        {layout:'twin',speed:180,tach:8,accent:'#9fd8f0',ink:'#f2f7fa',needle:'#2f9fd0',start:-130},
  fit14:        {layout:'twin',speed:180,tach:8,accent:'#9fd8f0',ink:'#f2f7fa',needle:'#2f9fd0',start:-130},
  fit20:        {layout:'twin',speed:180,tach:8,accent:'#a7d8c8',ink:'#f4faf8',needle:'#1f8f74',start:-126},
  s2000:        {layout:'arc',tach:10,accent:'#ff9847'},
  na6:          {layout:'twin',speed:180,tach:8,accent:'#bee0ba',needle:'#f58450',ink:'#f1f4db',ring:'steel',start:-116},
  na8:          {layout:'twin',speed:180,tach:8,accent:'#bee0ba',needle:'#f58450',ink:'#f1f4db',ring:'steel',start:-116},
  gryaris:      {layout:'twin',speed:280,tach:8,accent:'#ff6258',ring:'open',start:-150,italic:true},
  gt86:         {layout:'triple',whiteTach:true,speed:260,tach:9,accent:'#ff7448',needle:'#ff4536',ring:'steel'},
  cayman98727:  {layout:'triple',speed:300,tach:8,accent:'#ef9a46',needle:'#ff4131',ink:'#e1e6e9',ring:'steel'},
  cayman987:    {layout:'triple',speed:300,tach:8,accent:'#ef9a46',needle:'#ff4131',ink:'#f2f2ee',ring:'steel'},
  rx8:          {layout:'rotary',tach:10,accent:'#ff6243',needle:'#ff432d'},
  gr86:         {layout:'boxer',tach:9,accent:'#ebf2fa'},
  f60jcw:       {layout:'twin',speed:260,tach:8,accent:'#e62938',needle:'#ff392e',ring:'open',flip:true},
  f45tourer:    {layout:'twin',speed:260,tach:8,accent:'#ffac65',ring:'open',flip:true,start:-132,needle:'#fff7dc'},
  sedan05:      {layout:'triple',speed:180,tach:8,accent:'#b7e2ff',ring:'steel'},
  pickup15:     {layout:'twin',speed:200,tach:6,accent:'#6cc4fb',ring:'band',start:-137},
  hiace200:     {layout:'twin',speed:180,tach:6,accent:'#efbf85',ring:'steel',start:-125},
  van20:        {layout:'twin',speed:180,tach:6,accent:'#9bd9ed',ring:'steel',start:-128},
  campervan:    {layout:'twin',speed:200,tach:6,accent:'#85ddca',needle:'#ed8153',start:-115},
  bus:          {layout:'diesel',speed:140,tach:5,accent:'#ffcd69',band:[2,3.5],flip:true},
  logtruck:     {layout:'diesel',speed:120,tach:3,accent:'#afd8a4',band:[1,1.8],flip:true},
  stocktruck:   {layout:'diesel',speed:140,tach:3,accent:'#84cefc',band:[1.1,1.9]},
  milktruck:    {layout:'diesel',speed:140,tach:3,accent:'#ffb76b',band:[1,1.8],flip:true},
  containertruck:{layout:'diesel',speed:160,tach:4,accent:'#c6dae2',band:[1.2,2.1],flip:true},
  fv2653:       {layout:'shogun',speed:120,tach:3,accent:'#98cbff',band:[.9,1.5],flip:true},
  fp1640:       {layout:'shogun',speed:120,tach:3,accent:'#98cbff',band:[1,1.6],flip:true},
  tractor:      {layout:'tractor',tach:3,accent:'#aedf75',band:[2.3,2.5]},
  sv650:        {layout:'lcd',tach:12,accent:'#c9d8bc'},
  gsxr750:      {layout:'sportbike',tach:16,accent:'#ffd086'},
  vstrom650:    {layout:'adventure',tach:12,accent:'#ccdbbe'},
  mt03:         {layout:'inverse',tach:14,accent:'#c6f4ff'},
  mtb:          {layout:'cycle',accent:'#b6edcf'},
  monkey125:    {layout:'roundLcd',accent:'#d6dfc6'},
  mc22:         {layout:'screamer',speed:180,tach:20,accent:'#ffd991',needle:'#ff8359'},
  hybrid12:     {layout:'aqua',accent:'#80ddfb'},
  nhw20:        {layout:'prius',accent:'#94edbd'},
  liftback10:   {layout:'prius',accent:'#94e9c7'},
  city13:       {layout:'twin',speed:180,tach:8,accent:'#ff9d63',ring:'steel',start:-140},
  zc31s:       {layout:'twin',speed:180,tach:9,accent:'#ff9d63',ring:'steel',start:-140},
  utility16:    {layout:'triple',speed:220,tach:8,accent:'#80c6ff',ring:'band'},
  crv:          {layout:'triple',speed:220,tach:8,accent:'#80c6ff',ring:'band'},
  gt93:         {layout:'supra',speed:180,tach:8,accent:'#e9af77',ink:'#fff6df',needle:'#ff8957'},
  tour01:       {layout:'triple',speed:180,tach:8,accent:'#e1c996',ring:'steel',flip:true},
  r32:          {layout:'twin',speed:180,tach:10,ink:'#d6e5dc',accent:'#cbe2d1',needle:'#ff7646',flip:true,start:-135},
  r34:          {layout:'twin',speed:180,tach:10,ink:'#f1f2f2',accent:'#ddeaff',needle:'#ff5339',flip:true,italic:true,start:-136},
  r35:          {layout:'triple',speed:340,tach:8,accent:'#ff684b',ink:'#eef1f2',needle:'#ff472b',ring:'steel'},
  sport95:      {layout:'twin',speed:180,tach:10,accent:'#e0e6d4',ink:'#e5ecdb',needle:'#ff7348',start:-138,flip:true,italic:true},
  saloon03:     {layout:'ivory',speed:320,tach:8,accent:'#e9e3cd'},
  grs184:       {layout:'twin',speed:180,tach:8,accent:'#e5eeff',needle:'#ff4939',ink:'#f2f6ff',flip:true,start:-120,ring:'steel'},
  majesta04:    {layout:'twin',speed:180,tach:8,accent:'#9edbff',needle:'#f4fcff',ink:'#d1f1ff',flip:true,start:-120,ring:'steel'},
};

// Bevelled LCD segments. Build the ten glyphs once and replace only the
// changing digit paths. Axes are centred on the baseline of the speed readout.
const VEHICLE_DIGITS=(()=>{
  const top='M1 -20H10L8 -18H3Z',right='M11 -19V-11L9 -12V-17Z';
  const segments=[top,right,'M11 -9V-1L9 -3V-8Z','M1 0L3 -2H8L10 0Z',
    'M0 -9L2 -8V-3L0 -1Z','M0 -19L2 -17V-12L0 -11Z','M.5 -10L2.5 -11H8.5L10.5 -10L8.5 -9H2.5Z'];
  return [63,6,91,79,102,109,125,7,127,111].map(mask=>segments.filter((_,i)=>mask&(1<<i)).join(''));
})();

// Build static artwork only when the vehicle or its scale changes. Elements
// with a data-reading are the only moving parts and are bound once per face.
function vehicleInstrumentFace(face,spec,compact=false){
  const {layout,accent,ink='#fff9eb',needle='#ff694e',tach,speed}=face;
  const dark='#12222d',sub='#bdd0da',track='#435a68',red='#ff6454',paper='#f3ecdc';
  const round=n=>Math.round(n*100)/100,rad=Math.PI/180;
  const pt=(x,y,r,a)=>[round(x+r*Math.sin(a*rad)),round(y-r*Math.cos(a*rad))];
  const arc=(x,y,r,a,b)=>`M${pt(x,y,r,a)} A${r} ${r} 0 ${Math.abs(b-a)>180?1:0} ${b>a?1:0} ${pt(x,y,r,b)}`;
  const path=(d,color,width,attrs='')=>`<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" ${attrs}/>`;
  const disc=(x,y,r,fill,stroke='none',w=1)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
  const rect=(x,y,w,h,fill,r=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
  const text=(x,y,size,value,fill=ink,attrs='')=>`<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${attrs}>${value}</text>`;
  const lcdSpeed=['multiplex','arc','lcd','inverse','roundLcd','aqua','prius'].includes(layout);
  function number(name,x,y,size,color=ink){
    if(name==='speed'&&lcdSpeed){
      const scale=round(size*.036);
      return `<g transform="translate(${x-1} ${y}) scale(${scale}) skewX(-5)" fill="${color}"><g data-reading="speed" data-segments="true"><path/><path transform="translate(13)"/><path transform="translate(26)"/></g></g>`;
    }
    return text(x,y,size,'',color,`data-reading="${name}" class="meter-value"`);
  }
  const velocity=(x,y,size,color=ink)=>number('speed',x,y,size,color)+text(x,y+16,12,'km/h',color);
  const revs=(x,y,color=sub)=>number('rpm',x,y,21,color)+text(x,y+14,10,'RPM',color);
  const gear=(x,y,size=30,color=accent)=>`<g class="meter-gear">${rect(x-size*.67,y-size*.58,size*1.34,size*1.16,color,4)}${number('gear',x,y+size*.32,size*.88,dark)}</g>`;
  const hand=(name,x,y,r,start,sweep,max,color=needle)=>`<g transform="translate(${x} ${y})"><g data-reading="${name}" data-start="${start}" data-sweep="${sweep}" data-max="${max}"><path fill="${color}" d="M-2.6 8 L-1.1 -${r} L1.1 -${r} L2.6 8Z"/></g></g>`;
  const progress=(name,d,color,w,max)=>path(d,color,w,`pathLength="100" stroke-dasharray="100 100" data-reading="${name}" data-max="${max}"`);
  const zone=spec.redline/1000;
  function dial(kind,x,y,r,options={}){
    const isRpm=kind==='tach',max=isRpm?tach:speed;
    const {start=face.start??-130,end=-start,base=dark,fg=ink,pointer=needle,ring=face.ring,units=true}=options;
    const sweep=end-start,angle=v=>start+sweep*v/max;
    const major=isRpm?(max>10?2:max<=4?.5:1):(max<=180?20:40);
    const minors=isRpm?(max>10?4:5):4;
    const dialArc=(from,to,stroke,w,offset=0)=>path(arc(x,y,r-offset,angle(from),angle(to)),stroke,w);
    let s=disc(x,y,r,base,ring==='steel'?sub:track,ring==='steel'?2.2:1);
    if(ring==='band')s+=dialArc(0,max,accent,3,2);
    if(ring==='open')s+=dialArc(0,max,sub,1.5,2)+dialArc(0,max*.07,accent,3,2);
    if(isRpm&&face.band)s+=dialArc(...face.band,spec.id==='bus'?accent:'#8dd492',4,4);
    const warn=base===dark?red:'#b72b1a';
    if(isRpm&&zone<max)s+=dialArc(zone,max,warn,5,4);
    if(isRpm&&face.peakMark){
      const a=angle(face.peakMark);
      s+=`<path data-peak-rpm="${face.peakMark*1000}" d="M${pt(x,y,r-12,a)}L${pt(x,y,r-2,a-3)}L${pt(x,y,r-2,a+3)}Z" fill="${warn}"/>`;
    }
    const small=r<=50;
    let ticks='',majors='',labels='';
    for(let i=0;i<=max/major*minors+.001;i++){
      const v=i*major/minors,majorMark=i%minors===0,a=angle(v);
      const mark=`M${pt(x,y,r-3,a)}L${pt(x,y,r-(majorMark?10:6),a)}`;
      if(!majorMark&&v!==max){ticks+=mark;continue}
      majors+=mark;
      if(small&&i/minors%2&&max/major>7&&v!==max)continue;
      if(v<max&&max-v<major*.75)continue;
      const [tx,ty]=pt(x,y,r-(small?16:19),a);
      labels+=text(tx,ty+(small?3:3.8),small?8.6:isRpm?12:10.4,v,isRpm&&v>=zone?warn:fg);
    }
    s+=path(ticks,fg,.9,'opacity=".65"')+path(majors,fg,1.8)+`<g class="meter-scale" font-style="${face.italic?'italic':'normal'}">${labels}</g>`;
    if(units)s+=text(x,y+r*.52,small?8:10,isRpm?'×1000':'km/h',fg);
    s+=hand(kind,x,y,r-5,start,sweep,isRpm?max*1000:max,pointer);
    return s+disc(x,y,6,base,pointer,2);
  }

  function paired(){
    if(face.dialFace){
      // JDM LA/ABA-DC5. The two auxiliary pods carry our live readouts
      // in place of the factory coolant temperature and fuel needles.
      const opts={start:-180,end:90,base:face.dialFace,fg:dark,units:false};
      return dial('tach',118,60,56,opts)+dial('road',242,60,56,opts)+
        text(118,45,8,'×1000 r/min',dark)+text(242,45,9,'km/h',dark)+
        disc(32,97,29,face.dialFace,sub,2)+disc(328,97,29,face.dialFace,sub,2)+
        number('rpm',32,98,18,dark)+text(32,111,10,'RPM',dark)+
        velocity(328,98,24,dark)+gear(180,108,25,face.dialFace);
    }
    const diesel=layout==='diesel'||layout==='shogun';
    const c6=layout==='corvette';
    const opts=c6?{start:-139,end:104}:diesel?{start:-123,ring:'steel'}:{};
    const left=face.flip?'road':'tach',right=face.flip?'tach':'road';
    const r=c6?62:diesel?57:60;
    let s=dial(left,65,66,r,opts)+dial(right,295,66,r,c6?{...opts,start:-104,end:139}:opts);
    if(c6){
      s+=`<path d="M86 128 L123 89 H237 L274 128Z" fill="${dark}" stroke="${track}" stroke-width="2"/>`;
      return s+velocity(180,61,51,accent)+gear(145,109,24)+number('rpm',199,116,21,accent)+text(245,115,10,'RPM',accent);
    }
    if(diesel){
      const bg=layout==='shogun'?dark:accent,fg=layout==='shogun'?paper:dark;
      return s+rect(127,5,106,122,bg,4)+velocity(180,52,48,fg)+path('M135 76H225',fg,1)+
        gear(150,101,26,layout==='shogun'?accent:paper)+number('rpm',201,102,19,fg)+text(201,117,10,'RPM',fg);
    }
    if(face.ring==='band'||face.ring==='open')s+=path('M136 18h17m54 0h17 M136 92h88',accent,2);
    return s+gear(180,18,24)+velocity(180,71,46)+revs(180,113,accent);
  }

  function clockDial(x,y){
    let s=disc(x,y,44,paper,sub,2);
    for(let i=0;i<12;i++)s+=path(`M${pt(x,y,40,i*30)}L${pt(x,y,i%3?36:33,i*30)}`,dark,i%3?1.4:2.4);
    return s+text(x,y-20,11,12,dark)+text(x,y+27,11,6,dark)+
      hand('hours',x,y,20,0,360,720,dark)+hand('minutes',x,y,32,0,360,60,'#b73022')+disc(x,y,4,dark);
  }

  function triple(){
    if(face.centralRevCounter){
      // ND. Both needles start at six o'clock. Use the left display for the live readings.
      const angles={start:-180,end:90};
      return disc(55,66,50,dark,sub,2.2)+velocity(55,54,33,accent)+revs(55,94,sub)+
        dial('tach',180,66,64,{...angles,units:false})+text(215,76,8,'×1000',sub)+gear(207,97,18)+
        dial('road',305,66,50,angles);
    }
    const ivory=layout==='ivory',tachCentre=face.whiteTach||layout==='supra'||layout==='screamer';
    const x=face.flip||ivory?305:55,side=360-x;
    const opts=ivory?{base:paper,fg:dark,pointer:'#b12f20',ring:'steel'}:{};
    const main=tachCentre?'tach':'road',small=tachCentre?'road':'tach';
    let s=ivory?clockDial(side,66):'';
    s+=dial(small,x,ivory?48:66,ivory?43:50,opts);
    const centre=face.whiteTach?{base:paper,fg:dark,start:-128,end:128}:opts;
    s+=dial(main,180,66,64,{units:false,start:-138,end:138,...centre});
    if(ivory){
      s+=disc(180,66,33,'#115276')+velocity(180,71,29,paper)+gear(180,113,17,paper)+revs(305,113,accent);
    }else if(face.whiteTach){
      // ZN6. The right pod shows the game's gear and rpm in place of fuel and coolant.
      s+=disc(side,66,50,dark,sub,2.2)+gear(side,48,29)+revs(side,91,ink)+
        rect(152,80,56,37,dark,4)+number('speed',180,103,25,accent)+text(180,114,9,'km/h');
    }else if(tachCentre){
      s+=gear(180,101,23)+velocity(side,62,50)+revs(side,109,accent);
    }else{
      s+=disc(180,66,31,dark)+velocity(180,70,27)+gear(side,47,38)+revs(side,99,accent);
    }
    return s;
  }

  function central(){
    const sport=layout==='speciale',yellow=layout==='italia'||sport,bronco=layout==='baja';
    let s=dial('tach',180,66,64,{base:yellow?accent:dark,fg:yellow?dark:paper,pointer:yellow?dark:needle,
      start:yellow?-180:-144,end:yellow?100:144,ring:yellow?'steel':'band',units:false});
    if(layout==='viper'){
      return s+dial('road',55,66,47,{units:false,ring:'steel',start:-136,end:136})+
        disc(55,66,24,dark)+velocity(55,70,24)+disc(180,66,27,dark)+gear(180,67,36)+
        path('M259 40h86M259 92h86',accent,2)+revs(302,70,ink);
    }
    if(layout==='rotary'){
      return s+disc(180,66,30,dark)+velocity(180,72,29)+disc(60,66,45,dark)+disc(300,66,45,dark)+
        gear(60,68,38)+revs(300,70,accent);
    }
    if(layout==='boxer'){
      const d=arc(180,66,54,-144,144);
      return s+disc(180,66,32,dark)+progress('rpmArc',d,accent,4,tach*1000)+velocity(180,71,31)+
        gear(56,64,43)+revs(305,68)+path('M13 33h84M13 96h84 M263 33h84M263 96h84',track,2);
    }
    if(bronco){
      return s+path('M98 9L118 30M98 123L118 102 M262 9L242 30 M262 123L242 102',accent,4)+
        gear(51,66,45)+velocity(305,73,48)+disc(180,66,31,dark)+revs(180,69,accent);
    }
    // The two 458 screens flank the yellow dial. Use the right-hand
    // speedometer's centre for an exact km/h value at HUD size.
    const strip=sport?red:accent;
    return s+rect(3,25,105,82,dark,6)+path('M8 31H104',strip,5)+revs(55,69,ink)+
      '<g class="meter-gear">'+rect(192,80,33,31,dark,3)+number('gear',208,103,23,strip)+'</g>'+
      dial('road',301,66,55,{units:false,ring:'steel',start:-140,end:140})+
      disc(301,66,29,dark)+velocity(301,71,29);
  }

  // SVG stroke-dashoffset uses distance along the path. Space the marks
  // by the same distance, including the knee of the LCD and the BMW arcs.
  function graduatedCurve(point){
    const pts=[],dist=[0];
    for(let i=0;i<=100;i++){
      const p=point(i/100);
      if(i)dist[i]=dist[i-1]+Math.hypot(p[0]-pts[i-1][0],p[1]-pts[i-1][1]);
      pts.push(p);
    }
    return (t,offset=0)=>{
      const d=Math.max(0,Math.min(t,1))*dist[100];
      let i=1;
      while(i<100&&dist[i]<d)i++;
      const a=pts[i-1],b=pts[i],u=(d-dist[i-1])/(dist[i]-dist[i-1]);
      return [round(a[0]+(b[0]-a[0])*u),round(a[1]+(b[1]-a[1])*u+offset)];
    };
  }

  // LCD rev strips share the same length mapping as their printed scale.
  // A single stroke fills under the dividers, even on the curved AP1 display.
  function lcd(){
    const curved=layout==='arc',inverse=layout==='inverse';
    const bg=curved?'#321f18':inverse?dark:accent,fg=curved||inverse?accent:dark;
    const at=graduatedCurve(t=>[18+t*324,curved?16+44*(1-t)**3:inverse?30+31*Math.max(0,1-t*3):31]);
    const section=(a,b)=>Array.from({length:61},(_,i)=>(i?'L':'M')+at(a+(b-a)*i/60)).join('');
    const full=section(0,1);
    let s=rect(2,1,356,130,bg,8)+path(full,fg,14,'opacity=".2"')+progress('rpmArc',full,fg,14,tach*1000);
    let dividers='';
    for(let i=0;i<=tach*5;i++){
      const t=i/(tach*5);
      dividers+=`M${at(t,-8)}L${at(t,8)}`;
      if(i%5===0){
        const [x,y]=at(t,curved?21:-11);
        s+=text(x,y,12,i/5,i/5>=zone?red:fg);
      }
    }
    s+=path(dividers,bg,1.2)+path(section(zone/tach,1),red,4,curved?'transform="translate(0 -10)"':'transform="translate(0 10)"');
    if(curved)return s+gear(64,97,32)+velocity(187,105,71,'#ff6952')+revs(299,94,fg);
    return s+gear(54,87,36,inverse?fg:paper)+revs(141,90,fg)+velocity(267,103,73,fg);
  }

  function bike(){
    if(layout==='roundLcd'){
      return disc(180,66,63,dark,sub,3)+disc(180,66,55,accent)+velocity(180,74,46,dark)+
        gear(58,65,39)+revs(302,63,accent);
    }
    const tractor=layout==='tractor',adv=layout==='adventure';
    const bg=tractor?dark:accent,fg=tractor?paper:dark;
    return rect(123,adv?9:22,230,adv?114:96,bg,7)+dial('tach',78,66,63,{ring:'steel',start:-137})+
      velocity(274,adv?76:83,60,fg)+gear(174,55,29,tractor?accent:paper)+revs(177,94,fg);
  }

  function electric(){
    // The gauge is a load indicator. No invented charge level or range.
    if(layout==='power'){
      const d=arc(180,66,59,-88,135),regen=arc(180,66,59,-88,-135);
      return disc(180,66,64,dark,track,1.5)+path(d,track,6)+path(regen,track,6)+
        progress('power',d,accent,6,1)+progress('charge',regen,'#80e3ae',6,1)+
        path('M114 64H129',paper,2)+text(180,37,11,'POWER',accent)+
        text(180,113,10,'CHG',sub)+velocity(180,79,43)+gear(53,65,36)+
        text(306,39,10,'MOTOR',accent)+revs(306,72)+
        path(arc(55,66,49,-226,39)+arc(305,66,49,-39,226),track,1.5);
    }
    const aqua=layout==='aqua',d=aqua?'M22 65 Q55 32 114 32 H145':'M22 46H145';
    return rect(2,12,356,108,dark,9)+rect(9,18,149,96,'#1e3443',5)+
      path(d,track,9)+progress('power',d,accent,9,1)+text(40,31,10,'ECO',sub)+
      text(132,aqua?25:33,10,'PWR',sub)+revs(84,90,accent)+gear(188,66,25)+velocity(278,82,67,accent);
  }

  function mDisplay(){
    const sport=layout==='mSport';
    let s='';
    for(const sign of [-1,1]){
      const rpm=sport||sign===1,limit=rpm?tach:speed;
      const x=d=>180+sign*d;
      const edge=graduatedCurve(t=>[x(sport?126-40*t:101+50*Math.sin(Math.PI*t)),116-100*t]);
      const line=(start,end)=>Array.from({length:31},(_,i)=>(i?'L':'M')+edge(start+(end-start)*i/30)).join('');
      const d=line(0,1);
      s+=path(d,track,9)+progress(rpm?'rpmArc':'speedArc',d,accent,9,rpm?tach*1000:speed);
      if(rpm)s+=path(line(zone/tach,1),red,9);
      const step=rpm?1:60;
      for(let v=0;v<=limit;v+=step){
        const [px,py]=edge(v/limit);
        s+=path(`M${px-5*sign} ${py}h${sign*10}`,dark,1.8)+text(px-sign*(rpm?17:23),py+4,12,v,rpm&&v>=zone?red:ink);
      }
    }
    return s+velocity(180,60,57)+gear(143,104,28)+revs(201,106);
  }

  // FL5 +R. Keep the gear in the centre and use the same sloped rev bar
  // on the narrow display. Tick positions follow the length of the stroke.
  function typeR(){
    const w=compact?210:360,h=compact?80:132;
    const scale=w/360,at=graduatedCurve(t=>[scale*(12+t*336),scale*(17+29*Math.max(0,1-5*t)**2)]);
    const bar=Array.from({length:41},(_,i)=>(i?'L':'M')+at(i/40)).join('');
    let s=rect(0,0,w,h,'#0b1321',6)+path(bar,track,scale*12)+progress('rpmArc',bar,ink,scale*12,tach*1000);
    s+=path(bar,accent,scale*12,`stroke-dasharray="0 ${100*zone/tach} 100 0" pathLength="100" opacity=".72"`);
    for(let i=0;i<=tach*5;i++){
      const t=i/(tach*5),major=i%5===0;
      s+=path('M'+at(t,scale*(major?-6:2))+'L'+at(t,scale*6),dark,major?1.4:.8);
      if(major&&!compact){
        const [x,y]=at(t,21);
        s+=text(x,y,13,i/5,i/5>=zone?accent:ink);
      }
    }
    s+='<g transform="scale('+scale+')">'+path('M12 110H119L142 125H218L241 110H348',accent,2)+
      '<g class="meter-gear">'+rect(146,50,68,70,'#1b1d30',6)+number('gear',180,108,65)+'</g>'+
      number('rpm',66,87,compact?32:27)+text(66,103,compact?15:11,'RPM',sub)+
      number('speed',290,86,compact?53:46)+text(290,103,compact?15:12,'km/h',sub)+'</g>';
    return s;
  }

  // Compact instruments use one numeric readout per value. Keep the dial
  // or bar characteristic of the model, with fewer minor markings.
  function smallFace(){
    if(layout==='typeR')return typeR();
    const digital=['arc','lcd','inverse','aqua','prius'].includes(layout);
    const light=layout==='lcd'||layout==='roundLcd';
    const fg=light?dark:digital?accent:ink;
    let s=rect(0,0,210,80,light?accent:layout==='arc'?'#321f18':dark,6);
    const kmh=(x,y,size)=>number('speed',x,y,size,fg)+text(x,y+11,9,'km/h',fg);
    const shortRev=(x,y,color)=>number('rpm',x,y,17,color)+text(x,y+11,9,'RPM',color);
    const gColor=light?paper:accent;
    if(digital){
      const d=layout==='arc'?'M7 29 Q56 9 113 9 H202':layout==='inverse'?'M8 20 L44 9H202':'M8 10H202';
      const hybrid=layout==='aqua'||layout==='prius';
      s+=path(d,fg,8,'opacity=".2"')+progress(hybrid?'power':'rpmArc',d,fg,8,hybrid?1:tach*1000);
      if(!hybrid)s+=path(d,red,2,`stroke-dasharray="0 ${100*zone/tach} 100 0" pathLength="100" transform="translate(0 6)"`);
      return s+gear(31,51,23,gColor)+kmh(104,58,46)+shortRev(173,49,fg);
    }
    if(layout==='mSport'||layout==='mRoad'){
      const l='M38 72L13 42L38 8',r='M172 72L197 42L172 8';
      return s+path(l+r,track,8)+progress(layout==='mRoad'?'speedArc':'rpmArc',l,accent,8,layout==='mRoad'?speed:tach*1000)+
        progress('rpmArc',r,accent,8,tach*1000)+kmh(105,37,40)+gear(72,64,18)+number('rpm',123,70,17,ink)+text(159,69,8,'RPM',sub);
    }
    if(layout==='power'||layout==='roundLcd'){
      const d=arc(105,40,35,-90,135),regen=arc(105,40,35,-90,-135);
      s+=disc(105,40,38,light?accent:dark,light?dark:track,2);
      if(!light)s+=progress('power',d,accent,4,1)+progress('charge',regen,'#80e3ae',4,1);
      return s+gear(34,40,23,gColor)+kmh(105,45,32)+shortRev(174,40,fg);
    }
    if(face.dialFace){
      const opts={start:-180,end:90,base:face.dialFace,fg:dark,units:false};
      return s+dial('tach',37,40,34,opts)+dial('road',173,40,34,opts)+
        kmh(105,27,30)+gear(85,56,16,face.dialFace)+shortRev(119,57,ink);
    }
    const instrument=(x,kind,r)=>{
      const rpm=kind==='tach',limit=rpm?tach:speed;
      const bg=layout==='ivory'?paper:layout==='italia'||layout==='speciale'?accent:dark;
      const pen=bg===dark?ink:dark;
      let d=disc(x,40,r,bg,accent,1.5);
      if(rpm)d+=path(arc(x,40,r-2,-130+260*zone/tach,130),red,3);
      for(let i=0;i<=10;i++)d+=path(`M${pt(x,40,r-2,i*26-130)}L${pt(x,40,r-6,i*26-130)}`,pen,1.2);
      return d+hand(kind,x,40,r-3,-130,260,rpm?limit*1000:limit)+disc(x,40,3,pen);
    };
    const twin=['twin','diesel','shogun','corvette','triple','ivory'].includes(layout);
    if(twin){
      const first=face.flip||face.whiteTach||layout==='ivory'?'road':'tach';
      return s+instrument(34,first,31)+instrument(176,first==='road'?'tach':'road',31)+
        kmh(105,36,38)+gear(105,64,19)+number('rpm',first==='tach'?34:176,59,12,layout==='ivory'?dark:ink)+
        text(first==='tach'?34:176,70,8,'RPM',layout==='ivory'?dark:ink);
    }
    return s+instrument(43,'tach',36)+kmh(144,41,44)+gear(100,65,17)+number('rpm',151,71,16,accent)+text(190,70,8,'RPM',sub);
  }
  if(layout==='cycle'){
    const art=rect(4,3,352,126,'#102d2c',15)+rect(11,10,338,112,'#163e3a',10)
      +velocity(78,75,53)+gear(165,61,34)
      +number('rpm',248,55,32,accent)+text(308,54,13,'RPM',sub)
      +number('watts',248,93,30)+text(308,92,14,'W',sub)
      +path('M34 109H321',track,4)+progress('rpmArc','M34 109H321',accent,4,spec.maxRpm);
    return `<svg viewBox="0 0 360 132" text-anchor="middle" aria-hidden="true">${art}</svg>`;
  }
  if(compact)return `<svg viewBox="0 0 210 80" text-anchor="middle" aria-hidden="true">${smallFace()}</svg>`;
  let art;
  switch(layout){
    case 'typeR':art=typeR();break;
    case 'multiplex':
      art=path('M84 36L112 7H248L276 36',track,4)+number('speed',180,32,38,accent)+text(235,31,11,'km/h')+
        dial('tach',180,96,55,{start:-100,end:100,ring:'open',units:false})+
        gear(78,87,32)+revs(282,91,accent);
      break;
    case 'corvette':case 'twin':case 'diesel':case 'shogun':art=paired();break;
    case 'triple':case 'ivory':case 'supra':case 'screamer':art=triple();break;
    case 'italia':case 'speciale':case 'viper':case 'baja':case 'boxer':case 'rotary':art=central();break;
    case 'arc':case 'lcd':case 'inverse':art=lcd();break;
    case 'sportbike':case 'adventure':case 'roundLcd':case 'tractor':art=bike();break;
    case 'power':case 'aqua':case 'prius':art=electric();break;
    case 'mRoad':case 'mSport':art=mDisplay();break;
  }
  return `<svg viewBox="0 0 360 132" text-anchor="middle" aria-hidden="true">${art}</svg>`;
}

// Vehicle axes are positive forward and left. The ball shows the opposite
// (felt) load on a screen whose axes are positive down and right. Each
// concentric ring represents 0.5 g. Clip the radius, never the components.
function createGForceDial(dial){
  const dot=dial.querySelector('#g-dot'),vector=dial.querySelector('#g-vector');
  let prevX,prevY;
  return function updateGForce(forward,left,g){
    const scale=42/Math.max(1.5,g);
    const x=Math.round(left*scale*10)/10,y=Math.round(forward*scale*10)/10;
    hudCls(dial,'hot',g>.8);
    hudCls(dial,'limit',g>1.5);
    if(x===prevX&&y===prevY)return;
    prevX=x;prevY=y;
    vector.setAttribute('d','M0 0L'+x+' '+y);
    dot.setAttribute('transform','translate('+x+' '+y+')');
  };
}

// Phones in either orientation fold. The pause map and desktop
// keep their full toolbars, and the saved choice of instruments is unchanged.
function bindDrivingHud(){
  const hud=$('hud'),more=$('hud-more'),map=$('hud-map');
  const small=matchMedia('(orientation: landscape) and (max-height: 680px), (max-width: 540px) and (pointer: coarse)');
  function show(expanded){
    hud.classList.toggle('folded',small.matches&&!expanded);
    hud.classList.toggle('expanded',small.matches&&expanded);
    more.setAttribute('aria-expanded',String(small.matches&&expanded));
  }
  function fold(){
    if(!hud.classList.contains('expanded'))return false;
    closeFlyout();
    closePanel();
    closeAssistMenu();
    closeTireMenu();
    show(false);
    return true;
  }
  more.addEventListener('click',event=>{
    if(!fold())show(true);
    if(event.detail)more.blur();
  });
  map.addEventListener('click',event=>{
    toggleHudMap();
    if(event.detail)map.blur();
  });
  // Keep the driving buttons stationary so the first press still steers/brakes.
  $('touch').addEventListener('pointerdown',fold);
  $('view').addEventListener('pointerdown',fold);
  small.addEventListener('change',()=>{fold();show(false)});
  show(false);
  new ResizeObserver(measureHudTop).observe($('toolbar'));
  return {fold,get folded(){return hud.classList.contains('folded')}};
}

function createVehicleInstruments(host){
  const box=host.parentElement;
  const hud=bindDrivingHud();
  let current=null,redline,visible=false,compact=false;
  // Read layout once on entry. Resizing only invalidates a face when the
  // available width crosses the threshold, including changes in orientation.
  const resize=new ResizeObserver(([entry])=>{
    const narrow=entry.contentRect.width<270;
    if(visible&&compact!==narrow){
      compact=narrow;
      current=null;
    }
  });
  resize.observe(host);
  // The many printed scale labels are decorative for screen readers.
  const readings='<div class="meter-strip"><b data-reading="speed"></b> km/h <b data-reading="gear"></b> <b data-reading="rpm"></b> RPM</div>';
  let bindings=[];
  function loadFace(face,spec){
    current=face;
    redline=spec.redline;
    host.dataset.vehicle=spec.id;
    host.innerHTML=vehicleInstrumentFace(face,spec,compact)+readings;
    bindings=Array.from(host.querySelectorAll('[data-reading]'),el=>{
      const {reading,start,sweep,max,segments}=el.dataset;
      return {el,reading,start:Number(start),sweep:Number(sweep),max:Number(max),last:null,
        digits:segments?Array.from(el.children):null};
    });
  }
  function update(mode,car,speed,rpm,gear,hot){
    const sp=car.spec;
    const face=!hud.folded&&mode==='personal'&&sp&&Object.hasOwn(VEHICLE_FACES,sp.id)?VEHICLE_FACES[sp.id]:null;
    if(visible!==!!face){
      visible=!!face;
      host.hidden=!visible;
      box.classList.toggle('personal',visible);
      if(visible){compact=host.clientWidth<270;current=null}
    }
    if(!face)return false;
    if(current!==face||redline!==sp.redline)loadFace(face,sp);
    hudCls(host,'high-revs',hot);
    const mins=face.layout==='ivory'?Math.floor(worldHour()*60):0;
    for(let i=0;i<bindings.length;i++){
      const b=bindings[i];
      let v;
      switch(b.reading){
        case 'speed':case 'road':case 'speedArc':v=speed;break;
        case 'gear':v=gear;break;
        case 'watts':v=Math.round(car.watts||0);break;
        case 'hours':v=mins%720;break;
        case 'minutes':v=mins%60;break;
        case 'power':case 'charge':{
          // Signed tractive load from the tyre forces in the current direction.
          if(!sp.electric){v=car.pedal||0;break}
          const power=(car.loadAx||0)*sp.mass*car.speed;
          v=b.reading==='charge'?(car.speed>1.5?-power/(sp.regenBrake*sp.mass*car.speed):0):
            power/sp.powerLimit;
          break;
        }
        default:v=rpm;
      }
      if(!b.max){
        if(b.last===v)continue;
        if(b.digits){
          const value=String(v);
          const old=b.last===null?'':String(b.last);
          if(old.length!==value.length)b.el.setAttribute('transform','translate('+(1-value.length*6.5)+')');
          for(let j=0;j<b.digits.length;j++)if(value[j]!==old[j])b.digits[j].setAttribute('d',VEHICLE_DIGITS[value[j]]||'');
        }else hudTxt(b.el,String(v));
        b.last=v;
        continue;
      }
      const fraction=clamp(v/b.max,0,1);
      const next=Math.round(fraction*1000);
      if(b.last===next)continue;
      b.last=next;
      if(b.sweep)b.el.setAttribute('transform','rotate('+(b.start+b.sweep*fraction).toFixed(2)+')');
      else b.el.setAttribute('stroke-dashoffset',String(100-next/10));
    }
    return true;
  }
  return {update,updateGForce:createGForceDial($('g-meter')),hud};
}
