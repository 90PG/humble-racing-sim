import {vehicleField} from './vehicle-records.mjs';
// Millimetres in shell space. Seat the entire 40 × 88 mm foot just inside
// the deck at ±485 mm, by default 264 mm forward of the rear bumper. Span is half-width.
// Published blade widths in mm. Fit the full-size blade or omit it.
const universalWings={
  originM6:{name:'ORIGIN Labo. 3D',width:1340},
  aprGtc200:{name:'APR GTC-200',width:1520},
  originEagle:{name:'ORIGIN Labo. Eagle',width:1570},
  originSnake:{name:'ORIGIN Labo. Snake',width:1600}
};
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


export const rearWingFits={};
for(const [id,{insetMm,universal,...fit}] of Object.entries(vehicleField('wing'))){
  if(universal){
    fit.universal=Object.fromEntries(Object.entries(universalWings).filter(([,part])=>part.width<=2000*fit.span));
    fit.styles=[...fit.styles,...Object.keys(fit.universal)];
  }
  rearWingFits[id]=insetMm?insetWing(fit,...insetMm):fit;
}
