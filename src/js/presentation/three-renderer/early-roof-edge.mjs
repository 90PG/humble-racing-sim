// Millimetres from the windscreen header. d increases towards the boot.
// The glass runs from the fixed quarterlight to the door shut, independent
// of which roof is installed. See the tracings in tools/na-nb-soft-top.md.
export function earlyRoofEdge({header,post,foot},nb,hard=false){
  const [,height,z]=header[0];
  // Both hardtops sit on the same header, 32 mm above the cross-section
  // datum. Only the NB fabric bows pitch down towards the rear shelf.
  const fabricNB=nb&&!hard;
  const point=(x,h,d)=>[x,height+h-(fabricNB?0:32),z-d];
  const s=Math.sin(.026),c=Math.cos(.026);
  const tilt=([x,y,f])=>[x,height+(y-height)*c+(f-z)*s,z+(f-z)*c-(y-height)*s];
  const mount=p=>fabricNB?tilt(p):p;
  // The leading corner is shared with the fixed quarterlight. The same
  // door pane must meet either roof, including when the DHT is swapped.
  const rail=nb?[
    [535,-83,146],[540,-80,210],[548,-82,415],[555,-87,506],
    [566,-96,590],[576,-110,619],[582,-130,630],[585,-150,632]
  ]:[
    [554,-109,146],[554,-108,210],[559,-111,415],[565,-116,506],
    [572,-125,590],[580,-139,623],[586,-159,636],[589,-179,638]
  ];
  const glassEdge=rail.map(([x,h,d])=>{
    const p=[x,height+h,z-d];
    return nb?tilt(p):p;
  });
  const door=[post,...glassEdge,[686,nb?838:793,z-596]];
  // The jamb and the outer edge of the crown lie on one side plane.
  const rim=(h,d)=>point(542-.432*h,h,d);
  const corner=hard?[rim(-70,593),rim(-84,629),rim(-105,644),rim(-129,646)]:
    [rim(-87,593),rim(-100,629),rim(-125,644),rim(-150,646)];
  // Intersect the two outer facets. Each strip keeps its cross-slope
  // between bows, including at the change of pitch above the seat.
  function bow(d,h,edge){
    const lip=rim(edge,d);
    const y=h-11.32,x=(edge-y-.2*410+1.32*lip[0])/1.12;
    return [point(0,h,d),point(210,h-2.52,d),point(410,y,d),point(x,y-.2*(x-410),d),lip];
  }
  // A short swept section joins the curved windscreen header to
  // the transverse bows without a diagonal crease across the front panel.
  function crown(){
    const transition=fabricNB?[
      [0,23.099,66.742],[212.228,21.655,86.735],[360.315,17.010,121.015],
      [534.503,-18.103,119.069],[571.121,-66.650,143.247]
    ]:[
      [0,40.993,38.577],[195.516,39.485,62.512],[380.708,33.366,115.648],
      [534.197,1.201,98.712],[567.927,-49.745,158.477]
    ];
    const bows=fabricNB?[bow(210,31,-67),bow(415,36,-69),bow(506,34,-74),bow(734,6,-104)]:
      hard?[bow(210,47,-49),bow(415,55,-51),bow(506,53,-56),bow(710,15,-81)]:
      [bow(210,47,-49),bow(415,52,-66),bow(506,48,-74),bow(699,15,-97)];
    return [header,...[transition.map(p=>point(...p)),...bows].map(r=>r.map(mount))];
  }
  return {point,rim,bow,corner:corner.map(mount),crown,door,foot};
}
