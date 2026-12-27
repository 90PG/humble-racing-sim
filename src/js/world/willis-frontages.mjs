// Distance south along Willis from the old bank junction (m), upper treatment,
// bay pitch, shop frontage widths (last fills remainder), fascia colour.
// Approximate architectural studies, not a tenant directory.
const west=[
  [52,'lantern',2.4,[6,13],0x243f46],
  [78,'terracotta',3,[8,5,11],0x722e32],
  [97,'cream',2.8,[12,7],0x20262c],
  [117,'fins',2.1,[5,10,5],0x324a58],
  [132,'cream',3.4,[14],0x183d34],
  [142,'terracotta',2.5,[9],0x55312c],
  [166,'fins',3.5,[7,12,5],0x243047],
  [192,'ribbon',4,[9,5,12],0x334153],
  [203,'cream',2.7,[9],0x66362c],
  [225,'terracotta',3,[6,10],0x1e353a],
  [244,'fins',2.6,[9,9],0x23343a],
  [264,'watch',2.6,[9,5,6],0x333236],
  [282,'fins',2.6,[9,8],0x23343a],
  [304,'cream',3,[7,6],0x5a2428],
  [353,'hotel',3.1,[7,14,9],0x263d33],
  [372,'terracotta',2.4,[4,8,7],0x862f20],
  [394,'cream',3,[10],0x2c4645],
  [431,'terracotta',3.3,[8,6],0x29222a],
  [459,'ribbon',3.5,[9,9],0x1e3647],
  [477,'fins',2.3,[11],0x344249],
  [498,'cream',2.8,[5,9],0x41282a],
  [520,'ribbon',4,[17],0x414950],
  [580,'lantern',2.4,[13,9],0x32534a],
  [614,'terracotta',3.4,[7],0x55322b],
  [672,'ribbon',4.2,[9,15,10],0x364446]
];
const east=[
  [79,'cream',2.7,[7,6],0x542533],
  [85,'terracotta',2,[6],0x283938],
  [107,'ribbon',3.6,[6,15],0x1e3341],
  [144,'fins',2.5,[8,13,13],0x273442],
  [178,'lantern',2.8,[10,7,16],0x264c46],
  [203,'ribbon',3.1,[14],0x2e3237],
  [260,'cream',2.6,[7,6,8],0x802c24],
  [280,'terracotta',2.4,[7],0x3b2b25],
  [295,'cream',3.2,[6,8],0x193c35],
  [324,'lantern',2.5,[8,11],0x42373e],
  [395,'ribbon',3.8,[12,15,15],0x2b3737],
  [414,'fins',2.4,[6,8],0x202e39],
  [435,'cream',3.3,[8,10],0x604030],
  [462,'terracotta',2.7,[6],0x333338],
  [499,'fins',2.9,[7,11],0x22454b],
  [519,'cream',3,[14],0x6f3830],
  [563,'lantern',2.8,[6,11,12],0x23493b],
  [582,'ribbon',3.2,[6,12],0x242f43],
  [591,'terracotta',3,[10],0x762f20],
  [616,'cream',2.6,[9,8,8],0x2d3434],
  [646,'fins',3.7,[12,18],0x46555b],
  [672,'lantern',2.4,[8,7],0x413237]
];

export function willisFace(e){
  let x=e.x+e.dx*.5,z=e.z+e.dz*.5;
  const national=x>160000;
  if(national){x-=165290.54;z+=21880.36}
  const u=national?-.406:-.361,v=national?.914:.933;
  const s=u*x+v*z,t=v*x-u*z;
  // Exclude returns, rear walls and the two bespoke northern corner models.
  if(Math.abs(t)>18||s<(t<0?31:66)||s>672||
     (e.u*u+e.v*v)*Math.sign(t)<.87)return null;
  return (t<0?west:east).find(([end])=>s<=end);
}

const linear=hex=>[16,8,0].map(k=>Math.round(255*((hex>>k&255)/255)**2.2));
const iron=linear(0x242c32),blue=linear(0x486473),ivory=linear(0xded5be);
export function willisShop(profile,w,base,lo,top,depth,strip){
  const [,type,pitch,shops,colour]=profile;
  const frame=linear(colour),brick=type==='terracotta',hotel=type==='hotel';
  const wall=brick?linear(0x9e5943):hotel?linear(0xd9cfad):ivory;
  const head=base+3.32;
  const glass=type==='lantern'||type==='fins'||type==='ribbon';
  const n=Math.max(1,Math.round(w/pitch)),step=w/n;
  const panel=(l,r,y,h,d,c)=>strip(l,r,y,h,0,d,c);
  // Shop display recesses, transoms, display plinths and projecting blades.
  panel(0,w,lo,head-lo,.025,iron);
  let l=0;
  for(let j=0;l<w-.01;j++){
    const r=j>=shops.length-1||w-l-shops[j]<2.6?w:l+shops[j];
    const trim=j%2?iron:frame;
    const count=Math.max(2,Math.round((r-l)/1.9)),bay=(r-l)/count;
    for(let k=0;k<count;k++){
      const a=l+k*bay,b=a+bay,door=k===(j%2?0:Math.floor(count/2));
      panel(a+.07,b-.07,base+.04,2.93,.052,door?linear(0x263943):blue);
      panel(a,a+.07,lo,head-lo,.13,trim);
      if(door){
        panel(a+bay*.5-.035,a+bay*.5+.035,base,2.52,.13,iron);
        panel(a+.1,b-.1,base+2.44,.1,.14,iron);
        panel(a+bay*.5+.09,a+bay*.5+.14,base+.77,.61,.16,ivory);
      }else{
        panel(a+.09,b-.09,base+.32,1.88,.068,linear((j+k)%3?0xa38060:0x637c85));
        panel(a+.15,b-.15,base+.33,.34,.092,trim);
        panel(a+bay*.22,b-bay*.22,base+.67,.49+.23*(k%3),.095,linear(k%2?0xd8b486:0x775347));
        panel(a+.09,b-.09,base+2.04,.055,.09,ivory);
      }
    }
    panel(l,r,head-.34,.36,.17,trim);
    panel(l,r,head,.24,depth,trim);
    strip(l,r,head+.18,.065,depth,depth+.035,glass?blue:ivory);
    if(depth>1.1)strip(l+.4,l+.49,head-.58,.58,.18,1.04,trim);
    l=r;
  }
  if(type==='watch'){
    // 100 Willis, from south to north: red watch shop, Sportsfuel, corner store.
    const end=Math.min(9,w),red=linear(0xbd232b);
    panel(0,end,head-.74,.73,.21,red);
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      const x=end*.5+.29*Math.cos(a);
      panel(x-.03,x+.03,head-.39+.29*Math.sin(a),.06,.23,ivory);
    }
    panel(end*.5-.02,end*.5+.02,head-.37,.19,.24,ivory);
    panel(end*.5,end*.5+.15,head-.38,.04,.24,ivory);
    for(const x of [0,end-.4]){
      panel(x,x+.4,lo,base+.74-lo,.25,linear(0x733b31));
      panel(x,x+.4,base+.74,3.12,.26,ivory);
    }
    strip(end-.6,end-.49,head-.5,.47,.2,Math.max(.6,depth*.9),red);
    if(w>12)strip(10,10.1,head-.39,.38,.2,Math.max(.6,depth*.9),ivory);
    panel(0,w,head+.25,1.06,.14,ivory);
    return;
  }
  const y=head+.25,h=top-y;
  if(h<.5)return;
  if(glass){
    // A glazed lantern, a continuous horizontal spandrel or full-height fins.
    if(type==='lantern')panel(0,w,y,h,.045,blue);
    if(type==='ribbon'){
      const floors=Math.max(1,Math.round(h/3.5));
      for(let j=0;j<floors;j++)panel(0,w,y+j*h/floors,.49,.17,frame);
    }else for(let j=0;j<=n;j++){
      const p=.11+(w-.22)*j/n;
      panel(p-.09,p+.09,y,h,type==='fins'?.29:.12,type==='fins'?ivory:iron);
    }
    panel(0,w,top-.25,.34,.23,frame);
    if(type==='lantern')panel(0,w,y+h*.68,.11,.15,iron);
    return;
  }
  panel(0,w,y,h,.035,wall);
  const floors=Math.max(1,Math.round((h-.45)/3.1)),rise=(h-.45)/floors;
  for(let j=0;j<floors;j++){
    const f=y+j*rise;
    for(let i=0;i<n;i++){
      const a=i*step+.32,b=(i+1)*step-.32;
      panel(a,b,f+.28,rise-.62,.065,iron);
      panel(a+.09,b-.09,f+.38,rise-.82,.08,blue);
      panel(a,b,f+rise*.69,.075,.13,wall);
      panel(a-.12,b+.12,f+.18,.1,.19,ivory);
    }
    panel(0,w,f,.115,.16,ivory);
  }
  for(let i=0;i<=n;i++){
    const p=.13+(w-.26)*i/n;
    panel(p-.12,p+.12,y,h,.22,hotel?ivory:wall);
  }
  panel(0,w,top-.39,.19,.31,ivory);
  panel(0,w,top-.1,.19,.23,wall);
  if(hotel||brick)panel(.31*w,.69*w,top,.6,.19,wall);
}
