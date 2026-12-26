// Cosmetic parts use stable names so new designs never renumber saved choices.
// A bare factory deck already serves as the "remove" option on a wingless car.
const bare=['factory','street','gt'];
const removable=['factory','none','street','gt'];
const hatch={styles:['factory','none']};
// Millimetres in shell space. Seat the entire 40 × 88 mm foot just inside
// the deck at ±485 mm, by default 264 mm forward of the rear bumper. Span is half-width.
// Published blade widths in mm. Fit the full-size blade or omit it.
const universalWings={
  originM6:{name:'ORIGIN Labo. 3D',width:1340},
  aprGtc200:{name:'APR GTC-200',width:1520},
  originEagle:{name:'ORIGIN Labo. Eagle',width:1570},
  originSnake:{name:'ORIGIN Labo. Snake',width:1600}
};
function deck(seat,span,styles=bare){
  const universal=Object.fromEntries(Object.entries(universalWings).filter(([,part])=>part.width<=2*span));
  return {seat:seat/1000,span:span/1000,universal,styles:[...styles,...Object.keys(universal)]};
}

// The VA sedans share a lid and can fit each other's factory part.
const vaDeck=(factoryLabel,swap)=>({
  ...deck(1077,800,['factory','none',swap,'street','gt']),factoryLabel,swap
});

// Some older Blender shells share the wing feet with the deck. Keep the
// original geometry intact. Only build the alternative painted panel when
// removing the factory part. The cut selects the raised points, in mm.
function insetWing(fit,above,behind){
  return {...fit,barePanel({xyz,paint}){
    const panel=[],boundary=new Map();
    for(let i=0;i<paint.length;i+=3){
      const tri=paint.slice(i,i+3);
      if(!tri.some(j=>xyz[j*3+1]>above&&xyz[j*3+2]<behind)){
        panel.push(...tri);
        continue;
      }
      // Cancel internal edges in opposite pairs. What remains is the
      // exact perimeter of each foot, in the winding of the missing skin.
      for(const [k,a] of tri.entries()){
        const b=tri[(k+1)%3];
        if(!boundary.delete(b+':'+a))boundary.set(a+':'+b,[a,b]);
      }
    }
    const next=new Map(boundary.values());
    while(next.size){
      // Fan each convex seat from its foremost point. On the Evo the
      // centre of the front seam also preserves both collinear edges.
      const pole=[...next.keys()].sort((a,b)=>xyz[3*b+2]-xyz[3*a+2]||Math.abs(xyz[3*a])-Math.abs(xyz[3*b]))[0];
      let a=next.get(pole);
      next.delete(pole);
      while(next.has(a)){
        const b=next.get(a);
        if(b!==pole)panel.push(pole,a,b);
        next.delete(a);
        a=b;
      }
    }
    return {xyz,paint:panel};
  }};
}

const ndDeck={...deck(860,770),setback:.390};
function nd3Deck(factory){
  const lips={msrLip:'nd',r12Lip:'nd12r'};
  const styles=factory?removable:bare;
  const options=Object.keys(lips).filter(k=>lips[k]!==factory);
  return {...deck(860,770,[...styles.slice(0,-2),...options,'street','gt']),setback:.390,lips};
}
const nd3Bare=nd3Deck();
// The RF's shorter lid leaves clearance for the moving rear buttresses.
const rfDeck={...deck(841,770),setback:.305};
const caymanDeck={...deck(789,760),setback:.372};

export const rearWingFits={
  gt86:deck(954,790,removable),gr86:deck(990,790),rx8:deck(959,780),
  r32:deck(952,790,removable),r34:deck(1006,790,removable),r35:deck(1015,805,removable),
  gt93:{...deck(970,810,removable),setback:.288},tour01:deck(924,780,removable),sport95:deck(1022,795,removable),
  a3rally:hatch,gtir:hatch,
  wrxsti:vaDeck('wrxsti','wrx'),wrx:vaDeck('wrx','wrxsti'),
  evo3:insetWing(deck(981,755,removable),1020,-1799),
  dc5:insetWing(deck(978,765,removable),1100,-1600),
  ep3:hatch,ep3fl:hatch,
  dc5fl:insetWing(deck(994,765,removable),1100,-1600),
  dc5s:deck(997,765,removable),
  fd2:deck(1027,787,removable),
  fl5:hatch,
  ek9:insetWing(hatch,1290,-1170),
  ek9race:insetWing(hatch,1290,-1170),
  ek9fl:insetWing(hatch,1290,-1170),
  ek9flrace:insetWing(hatch,1290,-1170),
  ek9rx:insetWing(hatch,1290,-1170),
  e90:deck(1007,805),e90323:deck(1007,805),m3g80:deck(1033,850),saloon03:deck(982,810),
  e46325i:deck(1027,775),e46330i:deck(1027,775),
  e46330ci:deck(993,780),e46330cd:deck(993,780),e82135i:deck(1020,775),e60535d:deck(1059,820),
  cayman98727:caymanDeck,cayman987:caymanDeck,
  f458italia:deck(923,860),f458speciale:deck(929,860),c6z06:deck(934,850),vipervx:deck(916,845),
  cl7:deck(1065,780),s2000:deck(913,775),nb1:deck(871,745),nb8:deck(871,745),
  nc1:deck(873,760),nc2:deck(873,760),nc:deck(873,760),
  nc1rht:deck(873,760),nc2rht:deck(873,760),nc3rht:deck(873,760),
  nd115:ndDeck,nd120:ndDeck,nd215:ndDeck,nd220:ndDeck,nd315:nd3Bare,nd320:nd3Bare,nd:nd3Deck('nd'),nd12r:nd3Deck('nd12r'),
  nd1rf:rfDeck,nd2rf:rfDeck,nd3rf:rfDeck,
  sedan05:deck(1077,780),taycan:deck(906,860)
};
