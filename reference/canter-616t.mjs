// FUSO NZ MY25 Canter 616T City Tipper, FEA61BR3SFBM(T), 4x2 AMT.
// https://www.fuso.co.nz/sites/default/files/2026-06/FNZ_MY25_Canter_616T_Tipper_Spec_Sheet_3.0.pdf
// https://www.fuso.co.nz/sites/default/files/2026-01/FNZ_MY25_Canter_616T_Tipper_Tech_Drawing_1.0.pdf
// mm. Front bumper is the longitudinal datum. Rear track is between twin sets.
export const tipper={
  length:4680,width:1880,height:2120,cabWidth:1695,
  // Dimension to the inside rear face is 1140. Overall overhang = 4680 - 990 - 2500.
  frontOverhang:990,wheelbase:2500,rearOverhang:1190,rearToInside:1140,
  tracks:[1390,1235],tyres:['205/85R16','205/85R16 Traction'],
  deckHeight:965,inside:[3050,1780,370]
};

// Flat panels follow the side elevation. Contour samples are graphical only.
export function canter(T){
  const m=new T.Group(),d=tipper;
  m.scale.setScalar(.001);
  const white=0xf3f2ec,glass=0x263748,rubber=0x22252a,metal=0x98a2a7;
  function part(g,c,x,y,s){
    const mesh=new T.Mesh(g,new T.MeshStandardMaterial({color:c}));
    mesh.position.set(x,y,d.length/2-s);
    m.add(mesh);
  }
  function panel(points,w,c){
    const path=new T.Shape(points.map(([s,y])=>new T.Vector2(s,y)));
    const g=new T.ExtrudeGeometry(path,{depth:w,bevelEnabled:false});
    part(g.rotateY(Math.PI/2),c,-w/2,0,0);
  }
  function block(c,w,h,l,y,s){
    part(new T.BoxGeometry(w,h,l),c,0,y,s);
  }
  const [length,width,h]=d.inside;
  const start=d.frontOverhang+d.wheelbase+d.rearToInside-length;
  block(rubber,700,190,4310,585,2340);
  block(white,width,h,length,d.deckHeight+h/2,start+length/2);
  block(metal,d.width,115,d.length-start,d.deckHeight-57.5,(start+d.length)/2);
  block(white,width,h,d.rearOverhang-d.rearToInside,d.deckHeight+h/2,(d.length+start+length)/2);
  panel([[start,950],[start,2050],[start+75,2050],[start+285,950]],width,white);
  panel([[0,430],[0,1130],[425,2080],[540,d.height],[1380,d.height],[1510,1950],
    [1510,500],[1360,500],[1280,700],[1130,805],[730,805],[540,660],[470,430]],d.cabWidth,white);
  panel([[15,1220],[430,2030],[520,2030],[280,1240]],d.cabWidth+2,glass);
  panel([[325,1240],[570,1980],[1325,1980],[1310,1500]],d.cabWidth+2,glass);
  block(rubber,1080,155,30,730,15);
  const radius=(16*25.4+2*205*.85)/2;
  for(const side of [-1,1])for(const i of [0,1]){
    const x=side*d.tracks[i]/2,s=d.frontOverhang+i*d.wheelbase;
    for(const offset of i?[-115,115]:[0]){
      for(const [r,w,c] of [[radius,205,rubber],[203.2,210,metal]]){
        part(new T.CylinderGeometry(r,r,w,24).rotateZ(Math.PI/2),c,x+offset,radius,s);
      }
    }
  }
  return m;
}
