// Millimetres from the windscreen header. d increases towards the boot.
// The glass runs from the fixed quarterlight to the door shut, independent
// of which roof is installed. See the tracings in tools/na-nb-soft-top.md.
export function earlyRoofEdge({header,post,foot},nb){
  const [,height,z]=header[0];
  const point=(x,h,d)=>[x,height+h,z-d];
  // The deck rises less than the header between the two body meshes.
  // Pitch the whole top about the front mounting point, never scale the pane.
  const pitch=nb?.026:0,s=Math.sin(pitch),c=Math.cos(pitch);
  const mount=([x,y,f])=>[x,height+(y-height)*c+(f-z)*s,z+(f-z)*c-(y-height)*s];
  const door=[post,...[
    [535,-83,146],[540,-80,210],[548,-82,415],[555,-87,506],
    [566,-96,590],[576,-110,619],[582,-130,630],[585,-150,632]
  ].map(p=>mount(point(...p))),[686,nb?838:774,z-596]];
  // The jamb and the outer edge of the crown lie on one side plane.
  const rim=(h,d)=>point(542-.432*h,h,d);
  const corner=[rim(-87,593),rim(-100,629),rim(-125,644),rim(-150,646)];
  // Intersect the two outer facets. Each strip keeps its cross-slope
  // between bows, including at the change of pitch above the seat.
  function bow(d,h,edge){
    const lip=rim(edge,d);
    const y=h-11.32,x=(edge-y-.2*410+1.32*lip[0])/1.12;
    return [point(0,h,d),point(210,h-2.52,d),point(410,y,d),point(x,y-.2*(x-410),d),lip];
  }
  // A short swept section fitted in Blender joins the curved header to
  // the transverse bows without a diagonal crease across the front panel.
  function crown(hard){
    const low=nb&&!hard;
    const transition=low?[
      [0,23.099,66.742],[212.228,21.655,86.735],[360.315,17.010,121.015],
      [534.503,-18.103,119.069],[571.121,-66.650,143.247]
    ]:[
      [0,31.647,59.131],[217.212,31.279,76.585],[365.641,28.732,108.063],
      [523.181,-.355,120.516],[571.584,-65.341,147.721]
    ];
    const rows=[header,transition.map(p=>point(...p)),bow(210,low?31:51,-67),
      bow(415,low?36:hard?63:61,-69),bow(506,low?34:hard?62:61,-74),
      hard?bow(710,26,-94):bow(734,low?6:27,-104)];
    return hard?rows:rows.map((r,i)=>i?r.map(mount):header);
  }
  return {point,mount,pitch,rim,bow,corner,crown,door,foot};
}
