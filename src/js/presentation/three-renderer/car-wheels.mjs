import {factoryWheel,wheelFace,rimDesigns} from "../../simulation/vehicle-dynamics/wheel-fitment.mjs";
import {treadStyleKey,tyreTreadGeometry,tyreTreadMaterial} from "./tyre-tread.mjs";
export {treadStyleKey,tyreTreadMaterial} from "./tyre-tread.mjs";
// ========== 车身模块：wheels ==========
// 车轮与轮毂：轮辋辐条、轮胎旋切、卡钳、车轮装配与适配（含挂车备胎）。
import {T} from "./three-context.mjs";
import {motorcycleControls} from "./car-moto.mjs";
import {lerp,clamp} from "../../simulation/math.mjs";
import {carMesh} from "./car-mesh-kit.mjs";

export const DRIVING_WHEEL_SEGMENTS=32;

// The spinning alloy is a single indexed mesh. Local +Y points out of the car.
// Radii and spoke widths are relative to the rim. Axial clearances are in metres.
export function buildSpokeRim(radius,inner,width,design,lugs,bike=false,beadRadius=radius){
  const {count,sections,paired,hub=.32,lip=.085,step=.018,dish=.073,cap=.137,bolts=0,pcd}=design;
  const seat=width/2,edge=1-lip,turn=Math.PI*2;
  const faceY=Math.min(seat-.004,Math.max(.044,seat-.004-step*radius));
  // Bike spokes sit between the braking surfaces on the two sides.
  const hubY=bike?.006:Math.min(seat-.005,Math.max(.040,faceY-dish*radius));
  // The mounting pads can extend beyond the circular centre into individual spokes.
  const padRadius=design.padRadius??hub;
  const height=r=>bike?hubY:lerp(hubY,faceY,clamp((r-padRadius)/(edge-padRadius),0,1));
  const vertices=[],colors=[],indices=[];
  function vertex(r,a,y,tint,x=0,z=0,paint=1){
    vertices.push(radius*(x+r*Math.cos(a)),y,radius*(z-r*Math.sin(a)));
    // Alpha masks paint so polished lips and hardware can share the draw call.
    // Single-finish castings get all shading from their normals and lighting.
    if(design.singleFinish&&paint)tint=1;
    if(typeof tint==='number')colors.push(tint,tint,tint,paint);
    else colors.push(tint.r,tint.g,tint.b,paint);
    return vertices.length/3-1;
  }
  function quad(a,b,c,d){
    indices.push(a,b,c,a,c,d);
  }
  // Split normals across profile creases, share them around the circumference.
  function band(r0,y0,r1,y1,tint,{n=DRIVING_WHEEL_SEGMENTS,x=0,z=0,paint=1,phase=0}={}){
    const start=vertices.length/3;
    if(!r0||!r1)vertex(0,0,r0?y1:y0,tint,x,z,paint);
    for(let j=0;j<n;j++){
      const a=turn*j/n+phase;
      if(r0)vertex(r0,a,y0,tint,x,z,paint);
      if(r1)vertex(r1,a,y1,tint,x,z,paint);
      const k=(j+1)%n;
      if(r0&&r1)quad(start+2*j,start+2*j+1,start+2*k+1,start+2*k);
      else if(r0)indices.push(start,start+1+k,start+1+j);
      else indices.push(start,start+1+j,start+1+k);
    }
  }
  const barrel=inner/radius;
  // Deep cast windows taper inward from the front lip, ahead of the brake.
  const casting=design.castWindow;
  const throat=casting?.inset.at(-1)[0]??edge;
  const backY=casting?Math.max(.028,faceY-casting.depth):faceY-.011;
  band(barrel,-seat,barrel,backY,.29,casting?{n:count*6}:undefined);
  band(1,-seat,barrel,-seat,.5);
  if(beadRadius<radius){
    const bead=beadRadius/radius;
    band(1,seat-.003,bead,seat-.009,.64);
    band(bead,seat-.009,bead,.009-seat,.64);
    band(bead,.009-seat,1,-seat,.64);
  }else band(1,seat-.003,1,-seat,.64);
  if(!casting)band(throat,bike?-.009:backY,edge,faceY,.42);
  if(!casting)band(barrel,backY,throat,backY,.54);
  const shelf=bolts?1-lip*.41:edge+lip*.19;
  const shoulder=1-Math.min(.043,lip*.43);
  const polished=bolts||design.machined?{paint:0}:undefined;
  band(edge,faceY,shelf,faceY,bolts?.46:.92,casting?{n:count*6}:polished);
  band(shelf,faceY,shoulder,seat-.003,.72,polished);
  // 12R has a narrow machined line on the outside of the black forged rim.
  const bevelEnd=design.cutLip?shoulder+.009:(shoulder+.99)/2;
  band(shoulder,seat-.003,bevelEnd,seat,1.21,design.cutLip?{paint:0}:polished);
  band(bevelEnd,seat,.99,seat,.96,polished);
  band(.99,seat,1,seat-.003,.64,polished);

  // Sweep a bevelled cross section along each blade. Intersect the end rings
  // slightly to close the seams even on a 14-inch wheel with a deep lip.
  const bevel=[[-1,-.011,.34],[-1,-.002,.61],[-.76,0,1],[.76,0,1],[1,-.002,.61],[1,-.011,.34]];
  const channel=[[-.76,0,1],[-.32,0,1],[-.19,-.002,.49],[.19,-.002,.49],[.32,0,1],[.76,0,1]];
  const profile=design.channel?[...bevel.slice(0,2),...channel,...bevel.slice(-2)]:
    design.ridge?[...bevel.slice(0,3),[design.ridge-0.5,.002,1.17],...bevel.slice(3)]:bevel;
  // Only the two thin front lands are diamond cut. The sides and central
  // arm retain the selected wheel finish, using the existing paint mask.
  const machined=[[-1,-.012,.24],[-1,-.002,.46],[-.56,0,.83,0],[.56,0,.83,0],[1,-.002,.46],[1,-.012,.24]];
  const crownShade=crown=>1.14+(design.crownTint??.15)*crown;
  function castProfile(half,land,crown,shift){
    // Keep the shoulder and the face independent. The two tiny bevels
    // prevent black vertex paint from bleeding into the machined surface.
    const centre=shift/half,w=land/half,y=(1+crown)*.001;
    const sheen=crownShade(crown),left=centre-w,right=centre+w;
    if(design.teardrop){
      // The raised facet starts as a point half way along each broad spoke.
      const ridge=Math.max(0,crown)*.001,highlight=1.16+Math.min(.48,ridge*225);
      return [[-1,-.012,.21],[-1,y-.004,.6],[-.88,y,1.16],
        [left-.07,y,1.12],[left,y+ridge,highlight],[right,y+ridge,highlight],[right+.07,y,1.12],
        [.88,y,1.16],[1,y-.004,.6],[1,-.012,.21]];
    }
    const face=design.machined
      ?[[left,y-.0005,.85],[left,y,sheen,0],[right,y,sheen,0],[right,y-.0005,.85]]
      :[[left,y,sheen],[right,y,sheen]];
    return [[-1,-.012,.21],[-1,y-.005,.52],...face,[1,y-.005,.52],[1,-.012,.21]];
  }
  // Reuse the actual shoulders as the outer boundary of the bolt pads.
  const shoulders=[],landNormals=[];
  // Use the longitudinal slope of the casting, independent of how the
  // quads were triangulated or which edge touches the socket wall.
  function landNormal(id,a,slope,across=0){
    const c=Math.cos(a),s=Math.sin(a),k=1/Math.hypot(1,slope,across);
    landNormals.push([id,k*(-slope*c-across*s),k,k*(slope*s-across*c)]);
  }
  function blade(angle,sign,path,cross){
    let previous,joined=false;
    for(const [r,offset,half,land,crown=0,shift=0] of path){
      const top=height(r),row=[];
      const section=land==null?cross:castProfile(half,land,crown,sign*shift);
      // A split casting starts as one broad spoke. Where the two inner
      // edges meet, span the crown to the centre and omit the hidden wall.
      const stem=design.joinedRoot&&offset===half;
      let peak;
      for(const [j,[u,depth,tint,paint=1]] of section.entries()){
        const k=sign>0?j:section.length-1-j;
        // When a milled U wraps around the root, the two lands also
        // share their centre edge. Carry the unpainted mask across it.
        if(stem&&(k===1||k===2||(k===3&&design.machined))){
          peak??=vertex(r,angle,top+(1+crown)*.001,crownShade(crown),0,0,design.machined?0:1);
          row.push(peak);
        }else row.push(vertex(r,angle+(sign*offset+u*half)/r,top+depth,tint,0,0,paint));
      }
      if(!previous&&design.socket)shoulders.push(row[2],row[3]);
      if(design.socket&&design.joinedRoot&&offset&&r<.5){
        const j=sign>0?4:1;
        landNormal(row[j],angle,.1,sign*2.8);
      }
      if(design.socket&&r<.5){
        const axis=angle+sign*offset/r;
        for(const index of [2,3])landNormal(row[index],axis,.06);
      }
      if(previous)for(let j=0;j<row.length;j++){
        if(stem&&joined&&j===(sign>0?0:row.length-2))continue;
        const next=(j+1)%row.length;
        if(row[j]!==row[next])indices.push(previous[j],row[j],row[next]);
        if(previous[j]!==previous[next])indices.push(previous[j],row[next],previous[next]);
      }
      previous=row;
      joined=stem;
    }
    // Paired small reliefs on the flat spoke pad. The paint mask keeps
    // these dark at every finish, in the same draw call as the alloy.
    if(design.padRecesses){
      const [station,offset,size]=design.padRecesses;
      const [r,,,,rise]=path[station],y=height(r)+(1+rise)*.001+.0005;
      for(const side of [-1,1]){
        const a=angle+side*offset/r;
        band(0,y,size,y,.035,{n:6,x:r*Math.cos(a),z:-r*Math.sin(a),paint:0});
      }
    }
    if(design.tipRecess){
      const [r,o,,,h]=path.at(-1),[r0,o0,,,h0]=path.at(-2),d=edge-.043,t=(d-r0)/(r-r0);
      const a=angle+sign*lerp(o0,o,t)/d;
      const dot={n:6,x:d*Math.cos(a),z:-d*Math.sin(a),paint:0};
      const y=lerp(height(r0)+h0*.001,height(r)+h*.001,t)+.0013;
      band(0,y,.016,y,.19,dot);
      band(.016,y,.024,y+.0004,.58,dot);
    }
  }
  // Each half-window runs from the rounded root along one spoke, then
  // across the rim to the opening centreline. The front and back contours
  // have separate widths so the casting does not pinch to a point.
  function castBlade(angle){
    const pitch=Math.PI/count;
    for(const sign of [-1,1]){
      let previous;
      function strip(row){
        if(previous)for(let j=0;j<row.length-1;j++){
          if(sign>0)quad(previous[j],row[j],row[j+1],previous[j+1]);
          else quad(previous[j+1],row[j+1],row[j],previous[j]);
        }
        previous=row;
      }
      const root=vertex(hub,angle,hubY+.006,1);
      const corner=vertex(hub,angle+sign*pitch,hubY+.006,1);
      function wall(r,a,y,innerR,b){
        return [vertex(lerp(r,innerR,.13),lerp(a,b,.13),y-.004,.87),
          vertex(innerR,b,backY,.47)];
      }
      const rear=[];
      for(const [i,[r,,half]] of sections.entries()){
        const [innerR,innerHalf]=casting.inset[i];
        const a=angle+sign*(i?half/r:pitch);
        const b=angle+sign*(i?innerHalf/innerR:pitch);
        const y=height(r)+.006*(edge-r)/(edge-hub);
        rear.push(vertex(innerR,b,backY,.5));
        strip([i?vertex(r,angle,y,1):root,i?vertex(r,a,y,.99):corner,...wall(r,a,y,innerR,b)]);
      }
      // Close the back of the spoke, then turn the outer edge of the
      // aperture into the barrel. Keep back normals off the polished face.
      const spine=casting.inset.map(([r])=>vertex(r,angle,backY,.5));
      const centre=vertex(0,0,backY,.5);
      if(sign>0)indices.push(centre,rear[0],spine[0]);
      else indices.push(centre,spine[0],rear[0]);
      for(let i=1;i<rear.length;i++){
        if(sign>0)quad(spine[i-1],rear[i-1],rear[i],spine[i]);
        else quad(spine[i-1],spine[i],rear[i],rear[i-1]);
      }
      const arc=[spine.at(-1),rear.at(-1)];
      const rearTip=casting.inset.at(-1)[1];
      previous=previous.slice(1);
      for(const t of [.5,1]){
        const a=angle+sign*pitch*(1+2*t)/3;
        const b=angle+sign*lerp(rearTip/throat,pitch,t);
        strip([vertex(edge,a,faceY,.98),...wall(edge,a,faceY,throat,b)]);
        arc.push(vertex(throat,b,backY,.5));
      }
      const outer=arc.map((_,i)=>vertex(barrel,angle+sign*pitch*i/3,backY,.5));
      for(let i=0;i<3;i++){
        if(sign>0)quad(arc[i],arc[i+1],outer[i+1],outer[i]);
        else quad(outer[i],outer[i+1],arc[i+1],arc[i]);
      }
    }
  }
  // Castings specify the exact endpoints. Plain blades extend into both rings.
  const span=rows=>rows[0].length>3?rows:
    rows.map(([r,o,w],i)=>[i===0?hub-.022:i===rows.length-1?edge+.016:r,o,w]);
  const centreArm=design.centreArm&&span(design.centreArm);
  // A pressed disc has continuous metal between the bolt pad and vent row.
  // One sector wraps a punched opening. The bevel and return form its inner wall.
  function stampedDisc(){
    const pitch=turn/count,crest=faceY+.006,shoulder=faceY+.009;
    band(hub,hubY+.001,.452,hubY+.003,.74);
    band(.452,hubY+.003,.508,crest,1.04);
    band(.508,crest,.55,shoulder,1.32);
    const sector=[[.55,-1],[.67,-1],[edge,-1],[edge,0],[edge,1],[.67,1],[.55,1],[.55,0]];
    for(let i=0;i<count;i++){
      const add=(r,u,depth,tint)=>vertex(r,(i+u/2)*pitch,
        lerp(shoulder,faceY,(r-.55)/(edge-.55))+depth,tint);
      const outer=sector.map(([r,u])=>add(r,u,0,.98));
      const hole=(scale,depth,tint)=>sector.map((_,j)=>{
        const angle=(j-3)*turn/8;
        return add(.686+.092*scale*Math.cos(angle),.62*scale*Math.sin(angle),depth,tint);
      });
      const bevel=hole(1,0,1.25),cut=hole(.86,-.003,.54),back=hole(.85,-.009,.17);
      for(let j=0;j<8;j++){
        const k=(j+1)%8;
        quad(outer[j],outer[k],bevel[k],bevel[j]);
        quad(bevel[j],bevel[k],cut[k],cut[j]);
        quad(cut[j],cut[k],back[k],back[j]);
      }
    }
  }
  // A full front aero disc shares the alloy mesh, while the rear keeps its
  // exposed spokes and deep lip. Keep the centre nut recessed and visible.
  if(design.aeroDisc){
    const metal={paint:0};
    band(.185,hubY+.003,.23,faceY-.004,.16,metal);
    band(.23,faceY-.004,.254,faceY+.004,.49,metal);
    band(.254,faceY+.004,.80,faceY+.002,.84,metal);
    band(.80,faceY+.002,edge,faceY,.65,metal);
    hardware(4,.75,.036,faceY+.002);
  }
  if(design.stamped)stampedDisc();
  const path=design.stamped||design.aeroDisc?null:span(sections),intermediate=design.intermediate&&span(design.intermediate);
  for(let i=0;path&&i<count;i++){
    const angle=turn*i/count+(design.phase??0);
    if(casting){castBlade(angle);continue;}
    if(centreArm)blade(angle,1,centreArm,bevel);
    if(intermediate){
      const mid=angle+Math.PI/count;
      blade(mid,1,intermediate,bevel);
      if(design.pairedIntermediate)blade(mid,-1,intermediate,bevel);
      if(design.armRecess){
        const [r,,,,rise]=intermediate[design.armRecess];
        const y=height(r)+(1.6+rise)*.001;
        const dot={n:8,x:r*Math.cos(mid),z:-r*Math.sin(mid),paint:0};
        band(0,y,.017,y,.23,dot);
        band(.017,y,.023,y+.0003,.59,dot);
      }
    }
    for(const sign of paired?[-1,1]:[1]){
      blade(angle,sign,path,design.machined?machined:profile);
      if(design.fork){
        const r=design.fork;
        blade(angle,sign,[[r,path[1][1],.033],[.78,.094,.026],[edge+.016,.086,.035]],bevel);
      }
    }
  }
  if(design.brace){
    const r=design.brace,y=height(r);
    band(r-.018,y-.008,r-.018,y+.001,.45);
    band(r-.018,y+.001,r+.018,y+.001,1.16);
    band(r+.018,y+.001,r+.018,y-.008,.51);
  }

  // Each sector spans one bolt. Connect the mouth directly to the cap
  // and spoke roots, leaving the entire bore open down to the nut.
  function socketHub({depth,shoulder}){
    const lugs=design.lugs,pitch=Math.PI/lugs,d=pcd/(2*radius);
    const bore=Math.min(.017/radius,(hub-d)*.91,(d-cap)*.91);
    const lipY=hubY+(casting ? .004 : shoulder), floor=Math.max(.028,lipY-depth);
    const sides=16,recess=cap+.012;
    // Each ridge is shared by the two neighbouring lug seats. It climbs
    // from the cap, then meets the centre of the fork at full thickness.
    const ridges=casting?[]:Array.from({length:lugs},(_,i)=>{
      const a=design.phase+turn*i/lugs;
      return [vertex(hub,a,hubY+shoulder+.009,1),
        vertex(.318,a,hubY+shoulder+.007,1),
        vertex(.243,a,hubY+.005,1),vertex(recess,a,hubY+.002,1)];
    });
    if(!casting){
      band(cap-.016,hubY,cap,hubY+.001,.32,{n:20,phase:design.phase});
      band(cap,hubY+.001,recess,hubY+.002,.85,{n:20,phase:design.phase});
    }
    for(let i=0;i<lugs;i++){
      const a=turn*(i+design.lugPhase)/lugs+design.phase;
      const x=d*Math.cos(a),z=-d*Math.sin(a);
      const rim=[],mouth=[],bevel=[],seat=[];
      if(!casting){
        const base=6*i,right=(i+1)%lugs,leftRoot=ridges[i],rightRoot=ridges[right];
        // The narrow spoke opens around the bore. Each side then flows
        // into the next wide spoke rather than ending on a circular pad.
        rim.push(leftRoot[0],shoulders[base+5],shoulders[base],shoulders[base],
          shoulders[base+1],shoulders[6*right+2],...rightRoot,
          vertex(recess,a+pitch/2,hubY+.002,1),vertex(recess,a,hubY+.002,1),
          vertex(recess,a-pitch/2,hubY+.002,1),leftRoot[3],leftRoot[2],leftRoot[1]);
      }
      for(let index=0;index<sides;index++){
        const j=index-3,t=j*turn/sides;
        if(casting){
          if(j<=3)rim.push(vertex(hub,a+pitch*j/3,hubY+shoulder,1));
          else if(j===4||j===12)rim.push(vertex(d,a+(j===4?pitch:-pitch),hubY+shoulder*.73,1));
          else rim.push(vertex(cap,a+pitch*(8-j)/3,hubY+.001,.88));
        }
        const rise=casting?0:.002*(Math.cos(t)-1);
        mouth.push(vertex(bore,a+t,lipY+rise,casting ? .94 : .46,x,z));
        if(!casting)landNormal(mouth.at(-1),a+t,.13);
        bevel.push(vertex(bore*.87,a+t,lipY+rise-.002,.34,x,z,0));
        seat.push(vertex(bore*.78,a+t,floor,.095,x,z,0));
      }
      // The broad spoke continues past the fork towards the cap. Its
      // two flanks descend independently into neighbouring bolt pockets.
      if(!casting)for(const sign of [-1,1]){
        const outer=sign>0?5:1,step=sign;
        const at=k=>(outer+step*k+16)%16;
        const edge=[rim[outer],vertex(.318,a+sign*.334,hubY+.012,1),
          vertex(.243,a+sign*.313,hubY+.004,1),rim[at(4)]];
        const axis=a+sign*pitch;
        landNormal(rim[at(2)],axis,.33);
        landNormal(rim[at(3)],axis,.41);
        landNormal(edge[1],axis,.33,-sign*.16);
        landNormal(edge[2],axis,.41,-sign*.16);
        for(const id of [edge[0],rim[at(1)]])landNormal(id,axis,.06);
        // Keep the steep flank separate from the top along the waist.
        const flank=edge.map((id,k)=>{
          const v=vertex(0,0,vertices[id*3+1],1,
            vertices[id*3]/radius,vertices[id*3+2]/radius);
          landNormal(v,axis,.2,-sign*[2.8,2.1,.8,.12][k]);
          return v;
        });
        rim[outer]=flank[0];
        const face=(...v)=>indices.push(...(sign>0?v:v.reverse()));
        for(let k=0;k<3;k++){
          const p=edge[k],q=edge[k+1],u=at(k),v=at(k+1);
          face(p,rim[v],q);
          if(k<2)face(q,rim[v],rim[at(k+2)]);
          face(mouth[u],flank[k],flank[k+1]);
          face(mouth[u],flank[k+1],mouth[v]);
        }
        face(mouth[at(3)],flank[3],mouth[at(4)]);
      }
      if(!casting)for(let j=9;j<=13;j++)landNormal(rim[j],a+pitch*(11-j)/2,.34);
      for(let j=0;j<sides;j++){
        const k=(j+1)%sides;
        if(casting||(j>=1&&j<=4)||(j>=9&&j<=12)){
          if(rim[j]===rim[k])indices.push(mouth[j],rim[j],mouth[k]);
          else quad(mouth[j],rim[j],rim[k],mouth[k]);
        }
        quad(bevel[j],mouth[j],mouth[k],bevel[k]);
        quad(seat[j],bevel[j],bevel[k],seat[k]);
      }
      // Return the two exposed shoulders between blades into the back plate.
      if(!casting)for(const j of [1,4]){
        const side=k=>vertex(0,0,hubY-.012,.34,vertices[3*k]/radius,vertices[3*k+2]/radius);
        const front=k=>vertex(0,0,vertices[3*k+1],.74,vertices[3*k]/radius,vertices[3*k+2]/radius);
        quad(front(rim[j]),side(rim[j]),side(rim[j+1]),front(rim[j+1]));
      }
      const nut={n:6,x,z,paint:0},top=floor+.006;
      band(0,floor,bore*.785,floor,.04,{...nut,n:sides});
      band(bore*.59,floor,bore*.59,top-.0015,.41,nut);
      band(bore*.59,top-.0015,bore*.45,top,.94,nut);
      band(0,top,bore*.45,top,.62,nut);
    }
  }
  if(design.socket)socketHub(design.socket);
  // Cast spoke roots merge into a smooth centre. Leave the mounting
  // holes at the real pitch circle when the player changes rim diameter.
  if(pcd&&!design.socket){
    if(design.cutCentre)band(cap,hubY+.001,design.cutCentre,hubY+.001,1.24,{paint:0});
    // The Rally Spoke 536 retains a thin enamel ring around its cut hub.
    if(design.hubRingColor!=null){
      const r=design.cutCentre;
      band(r-.016,hubY+.0015,r+.011,hubY+.0015,new T.Color(design.hubRingColor),{paint:0});
      for(let i=0;i<lugs;i++){
        const a=turn*(i+.5)/lugs+(design.phase??0);
        band(0,hubY+.0014,.018,hubY+.0014,.03,{n:6,x:.221*Math.cos(a),z:-.221*Math.sin(a),paint:0});
      }
    }
    band(design.cutCentre??cap,hubY+.001,hub,hubY+.001,1.15);
    band(hub,hubY+.001,hub,hubY-.012,.42);
  }else if(!design.socket){
    band(hub-.017,hubY+.001,hub,hubY-.002,.86);
    band(hub,hubY-.002,hub,hubY-.012,.48);
    band(cap,hubY+.001,hub-.017,hubY+.001,.94);
  }
  if(!casting)band(hub,hubY-.012,0,hubY-.012,.52);
  if(!design.socket||casting)band(cap-.016,hubY,cap,hubY+.001,.18,casting?{n:count*6}:undefined);
  const cover={n:design.hex?6:20,paint:design.singleFinish?1:0};
  if(design.hex)band(0,hubY-.001,cap,hubY-.001,.22);
  const capTint=design.capColor!=null?new T.Color(design.capColor):design.capTint??(design.hex?.66:.074);
  band(0,hubY+.003,cap-.035,hubY+.003,capTint,cover);
  band(cap-.035,hubY+.003,cap-.016,hubY,.8,cover);
  if(design.emblem==='MINI'){
    const scale=cap-.035,y=hubY+.0035;
    band(.36*scale,y,.45*scale,y,1.35,cover);
    // The wings rotate with the cap and keep their polished finish under repaint.
    for(const side of [-1,1])for(let i=-1;i<=1;i++){
      const bar=(x,z)=>vertex(0,0,y,1.35,side*z*scale,-side*x*scale,0);
      const tip=.84+i*.06,z=.17*i;
      quad(bar(.44,z-.045),bar(.44,z+.045),bar(tip,z+.045),bar(tip,z-.045));
    }
  }
  if(design.emblem==='S'){
    // Two opposed strokes on the rotating centre cap.
    const size=cap-.035,tint=design.emblemTint??(capTint<.2?1.6:.055);
    const mark=(x,z)=>vertex(0,0,hubY+.0035,tint,z*size,-x*size,0);
    for(const sign of [1,-1]){
      const [a,b,c,d,e]=[[-.89,.33],[.06,.94],[.87,.34],[.45,.12],[-.28,.425]]
        .map(([x,z])=>mark(sign*x,-sign*z));
      const f=mark(.89*sign,.33*sign);
      indices.push(a,e,b,b,e,d,b,d,c,a,f,e);
    }
  }
  if(design.emblem==='rings'){
    const size=cap-.035;
    for(const centre of [-.57,-.19,.19,.57]){
      const ring={n:16,x:centre*size,z:0,paint:0};
      band(.196*size,hubY+.0035,.252*size,hubY+.0035,1.24,ring);
    }
  }
  if(design.emblem==='H'){
    // Flat inlay on the rotating cap. Vertex colours keep the bright and
    // dark finishes legible at garage size without adding a decal material.
    const tint=design.emblemColor!=null?new T.Color(design.emblemColor):design.capColor!=null||design.capTint<.2?1.85:.12;
    const scale=cap-.035;
    const size=design.bareH?1.28*scale:scale;
    const mark=(u,v)=>vertex(0,0,hubY+.0034,tint,-v*size,-u*size,0);
    const outline=[[-.61,-.64],[.61,-.64],[.78,-.49],[.85,.45],[.7,.63],[-.7,.63],[-.85,.45],[-.78,-.49]];
    const ring=design.bareH?[]:outline.map(([u,v])=>[mark(u,v),mark(u*.9,v*.88)]);
    for(let i=0;i<ring.length;i++){
      const [a,b]=ring[i],[c,d]=ring[(i+1)%ring.length];
      quad(a,c,d,b);
    }
    quad(mark(-.49,-.49),mark(-.28,-.49),mark(-.42,.48),mark(-.56,.48));
    quad(mark(.28,-.49),mark(.49,-.49),mark(.56,.48),mark(.42,.48));
    quad(mark(-.36,-.12),mark(.36,-.12),mark(.39,.06),mark(-.39,.06));
  }
  if(cap>.2){
    band(0,hubY+.004,.103,hubY+.004,.072,{n:16,paint:0});
    band(.103,hubY+.004,.122,hubY+.003,.91,{n:16,paint:0});
  }
  function hardware(n,distance,size,y,phase=.5){
    for(let i=0;i<n;i++){
      const a=turn*(i+phase)/n+(design.phase??0),x=distance*Math.cos(a),z=-distance*Math.sin(a);
      const bolt={n:6,x,z,paint:0};
      band(0,y+.002,size*.59,y+.002,.59,bolt);
      band(size*.59,y+.002,size,y+.0003,.042,bolt);
    }
  }
  if(pcd&&!design.covered&&!design.socket){
    const d=pcd/(2*radius),size=.016/radius;
    for(let i=0;i<lugs;i++){
      const a=turn*(i+(design.lugPhase??0))/lugs+(design.phase??0);
      const hole={n:10,x:d*Math.cos(a),z:-d*Math.sin(a),paint:0};
      band(0,hubY+.0013,size*.81,hubY+.0013,.015,hole);
      band(size*.81,hubY+.0013,size,hubY+.0027,.145,hole);
      band(size,hubY+.0027,size*1.1,hubY+.0012,.68,hole);
      const nut={...hole,n:6};
      band(0,hubY+.0041,size*.42,hubY+.0041,.75,nut);
      band(size*.42,hubY+.0041,size*.64,hubY+.0016,.32,nut);
    }
  }else if(cap<.2&&!design.covered&&!design.socket)hardware(lugs,.224,.056,hubY+.001,design.lugPhase);
  if(bolts)hardware(bolts,(shelf+edge)/2,.021,faceY);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,4));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  for(const [id,x,y,z] of landNormals)geometry.attributes.normal.setXYZ(id,x,y,z);
  return geometry;
}
export function wheelLathe(profile){
  return new T.LatheGeometry(profile.map(([r,x])=>new T.Vector2(r,x)),DRIVING_WHEEL_SEGMENTS);
}
// Keep each alloy and each fixed brake assembly to a single draw call.
export function joinWheelParts(parts){
  const vertices=[],normals=[],colors=[];
  for(const [geo,paint] of parts){
    const {position:p,normal:n}=geo.attributes,color=paint==null?null:new T.Color(paint);
    for(let i=0;i<(geo.index?.count??p.count);i++){
      const k=geo.index?geo.index.getX(i):i;
      vertices.push(p.getX(k),p.getY(k),p.getZ(k));
      normals.push(n.getX(k),n.getY(k),n.getZ(k));
      if(color)colors.push(color.r,color.g,color.b);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  if(colors.length)geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return geometry;
}
// Only the visible rim and tyre meet at the flange. Brake clearance and
// nominal tyre dimensions use the bead-seat diameter from wheel-fitment.
export function wheelGeometry({width,radius,rimRadius,rimWidth,innerRadius,discRadius,brakeGap},style,spec,axle,big=false){
  const half=width/2,seat=rimWidth/2;
  const stock=rimDesigns[wheelFace(spec,0)],chosen=rimDesigns[style];
  const face=chosen.frontCover&&axle===0?{...chosen,aeroDisc:true,bolts:0,machined:true}:chosen;
  // An exposed replacement centre still mounts to the car's original studs.
  const design=stock.fixedPcd&&!face.pcd?{...face,pcd:stock.pcd}:face;
  const lipRadius=rimRadius+(design.flangeHeight??0);
  // 汽车胎：参数化截面（肩部圆角+沟槽/块纹按配方品类）；摩托车保持圆截面旋切
  const tyre=spec.bike?wheelLathe([[rimRadius,-seat],[rimRadius+.01,-half],
    ...Array.from({length:13},(_,i)=>{
      const a=i*Math.PI/12;
      return [radius-half*.76*(1-Math.sin(a)),-half*Math.cos(a)];
    }),[rimRadius+.01,half],[rimRadius,seat]]):tyreTreadGeometry({width,radius,rimRadius,rimWidth,lipRadius,styleKey:treadStyleKey(spec)});
  const rim=buildSpokeRim(lipRadius,innerRadius,rimWidth,design,stock.lugs??5,!!spec.bike,rimRadius);
  if(spec.bike)return {tyre,rim,radius,width,style,
    ...motorcycleBrake(spec,axle===0,radius,discRadius,innerRadius-brakeGap,big)};
  const disc=new T.CylinderGeometry(discRadius,discRadius,.021,DRIVING_WHEEL_SEGMENTS);
  const hubRadius=discRadius*.48;
  const hub=new T.CylinderGeometry(hubRadius,hubRadius,.014,20).translate(0,.017,0);
  // A short arc clears the wheel barrel by the same margin as the fitment test.
  const outer=innerRadius-brakeGap;
  const [a,span]=spec.caliperArc?.[axle]??[-Math.PI/2,.32];
  function arc(inner,outer,y,depth){
    const path=new T.Shape();
    path.absarc(0,0,outer,a-span,a+span,false);
    path.absarc(0,0,inner,a+span,a-span,true);
    path.closePath();
    return new T.ExtrudeGeometry(path,{depth,bevelEnabled:false,curveSegments:4})
      .rotateX(-Math.PI/2).translate(0,y,0);
  }
  const padColor=big?0xd53924:spec.caliperColor??0x36444f,bridge=discRadius+.002;
  const brake=joinWheelParts([[disc,0x505960],[hub,0x333a40],
    [arc(bridge,outer,-.021,.042),padColor],
    [arc(discRadius*.73,bridge,.012,.009),padColor],
    [arc(discRadius*.73,bridge,-.021,.009),padColor]]);
  return {tyre,rim,brake,radius,width,style};
}
export function buildCarWheels(parent,spec,tire,rim){
  const wheels=[],halfWheelbase=spec.wheelbase/2;
  const brakeMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.7,metalness:.34});
  // 汽车胎用按配方品类缓存的胎面材质（含贴图）；摩托车/自行车回落共享哑光胎色
  const tread=treadStyleKey(spec),tyreMat=tread?tyreTreadMaterial(tread):tire;
  const style=wheelFace(spec,0);
  for(const [axle,z] of [halfWheelbase,-halfWheelbase].entries()){
    const base=factoryWheel(spec,axle),stock=wheelGeometry(base,style,spec,axle);
    const {halfTrack,radius,width}=base;
    const spread=axle&&spec.dimensions?.tandem?spec.dimensions.tandem/2000:0;
    for(const dz of spread?[spread,-spread]:[0])for(const side of spec.bike?[1]:[-1,1]){
      const pivot=new T.Group(),spin=new T.Group();
      pivot.position.set(side*halfTrack,radius,z+dz);
      parent.add(pivot);
      pivot.add(spin);
      const rubber=carMesh(spin,stock.tyre,tyreMat),alloy=carMesh(spin,stock.rim,rim);
      const brake=carMesh(pivot,stock.brake,brakeMaterial);
      rubber.rotation.z=alloy.rotation.z=-side*Math.PI/2;
      let rotor;
      if(spec.bike){
        rotor=carMesh(spin,stock.rotor,brakeMaterial);
        rotor.castShadow=false;
        rotor.userData.hideInHoodView=true;
      }else brake.rotation.z=rubber.rotation.z;
      // A paired wheel still uses one suspension pivot. Both treads share spin
      // and geometry, with the brake and contact centred on the axle track.
      let innerTyre,innerRim;
      if(base.twinOffset){
        innerTyre=carMesh(spin,stock.tyre,tyreMat);
        innerRim=carMesh(spin,stock.rim,rim);
        innerTyre.rotation.z=innerRim.rotation.z=-rubber.rotation.z;
        rubber.position.x=alloy.position.x=side*base.twinOffset;
        innerTyre.position.x=innerRim.position.x=-side*base.twinOffset;
        innerTyre.userData.hideInHoodView=innerRim.userData.hideInHoodView=true;
      }
      brake.castShadow=false;
      brake.userData.hideInHoodView=rubber.userData.hideInHoodView=alloy.userData.hideInHoodView=true;
      // Both faces of a motorcycle wheel are exposed.
      if(spec.bike)rim.side=T.DoubleSide;
      wheels.push({pivot,spin,rubber,alloy,innerTyre,innerRim,brake,rotor,stock,front:z>0,side,z:z+dz,radius,width,tyreKey:tread,
        channel:axle*2+(side>0?1:0),rolling:spec.bike?radius:spec.wheelR});
    }
  }
  return wheels;
}

// Keep stock geometry for traffic. Only one replacement pair per axle stays resident.
// setup（可选）：wF/wR 是相对已装套件的 ±10mm 胎宽步数——视觉轮胎截面同源跟随（拉伸胎），
// 轮辋不跟着变宽；缺省 0 步 = 出厂口径，几何逐位不变
export function fitCarWheels(model,spec,style,setup){
  const face=wheelFace(spec,style);
  // 胎面材质随有效配方（车库替换 ≥0 生效，缺省回落原厂）同步——几何重建/原几何复用两条路都生效
  const tread=treadStyleKey(spec,setup?.tire),treadMat=tread?tyreTreadMaterial(tread):null;
  for(let axle=0;axle<2;axle++){
    const pair=model.wheels.filter(w=>w.front===(axle===0));
    const first=pair[0],base=factoryWheel(spec,axle);
    const installed=spec.wheelFit?.axles[axle]??base;
    const steps=setup?.[axle?'wR':'wF']??0;
    const fit=steps?{...installed,width:installed.width+steps*.01}:installed;
    const big=!!spec.wheelFit?.bigBrakes;
    const key=fit.size+'/'+fit.j+'/'+face+'/'+Number(big)+'/'+steps;
    if(first.wheelKey===key)continue;
    const useStock=!steps&&!big&&face===first.stock.style&&base.size===fit.size&&base.j===fit.j;
    const geo=useStock?first.stock:wheelGeometry(fit,face,spec,axle,big);
    if(first.rubber.geometry!==first.stock.tyre){
      first.rubber.geometry.dispose();
      first.alloy.geometry.dispose();
      first.brake.geometry.dispose();
      first.rotor?.geometry.dispose();
    }
    for(const w of pair){
      if(treadMat&&w.tyreKey!==tread){
        w.rubber.material=treadMat;
        if(w.innerTyre)w.innerTyre.material=treadMat;
        w.tyreKey=tread;
      }
      w.rubber.geometry=geo.tyre;
      w.alloy.geometry=geo.rim;
      w.brake.geometry=geo.brake;
      if(w.rotor)w.rotor.geometry=geo.rotor;
      if(w.innerTyre){
        w.innerTyre.geometry=geo.tyre;
        w.innerRim.geometry=geo.rim;
      }
      w.width=geo.width+2*(fit.twinOffset??0);
      w.pivot.position.y+=geo.radius-w.radius;
      w.radius=geo.radius;
      w.rolling=spec.bike?geo.radius:fit.rolling??spec.wheelR;
      w.wheelKey=key;
    }
  }
}

// Build flat panels directly into one triangle buffer per material. Each ring
// winds outwards when seen from the next station. Keep the bends shared so
// 摩托车卡钳：供 wheelGeometry 的 bike 分支调用；操舵几何取自 car-moto 的控制插值。

export function motorcycleBrake(spec,front,radius,disc,outer,big){
  const rotor=[],fixed=[],{barY,stemZ,armY,armZ}=motorcycleControls(spec);
  const halfBase=spec.wheelbase/2;
  const rake=Math.atan2(halfBase-stemZ,barY-.052-radius);
  const arm=Math.atan2(armY-radius,halfBase+armZ);
  const support=front?rake:arm-Math.PI/2;
  const angle=support+(front?.565:.62);
  const offset=front?.053:.068,metal=0x939faa,steel=0x515d68;
  const paint=big?0xd53924:spec.caliperColor;
  const sides=front?(spec.bike.singleFrontDisc?[1]:[-1,1]):[1];
  const point=(a,r)=>[Math.sin(a)*r,Math.cos(a)*r];
  function plate(parts,color,x,depth,outline){
    const shape=new T.Shape(outline.map(([u,v])=>new T.Vector2(u,v)));
    parts.push([new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false})
      .rotateY(Math.PI/2).translate(x-depth/2,0,0),color]);
  }
  function pin(parts,color,x,depth,r,[u,v],n=8){
    parts.push([new T.CylinderGeometry(r,r,depth,n).rotateZ(-Math.PI/2).translate(x,v,-u),color]);
  }
  // Axle and wheel hub between the two fork legs / swingarm ends.
  pin(fixed,steel,0,front?.276:.302,.018,[0,0]);
  pin(rotor,steel,0,2*offset,.031,[0,0],12);
  for(const side of sides){
    const x=side*offset,inner=disc*.74;
    const n=DRIVING_WHEEL_SEGMENTS;
    for(const sign of [-1,1]){
      const face=new T.RingGeometry(inner,disc,n).rotateY(sign*Math.PI/2);
      rotor.push([face.translate(x+sign*.003,0,0),metal]);
    }
    rotor.push([wheelLathe([[disc,-.003],[disc,.003]]).rotateZ(-Math.PI/2).translate(x,0,0),steel]);
    rotor.push([wheelLathe([[inner,.003],[inner,-.003]]).rotateZ(-Math.PI/2).translate(x,0,0),steel]);
    for(let i=0;i<5;i++){
      const a=i*Math.PI*.4;
      plate(rotor,steel,x,.005,[point(a-.31,.024),point(a-.09,inner+.006),
        point(a+.16,inner+.006),point(a+.31,.024)]);
    }
    // Cast mounting bosses on the trailing edge of the fork lower. The
    // rear carrier starts at the axle and picks up the swingarm above it.
    const anchor=front?.099:.114;
    const landing=(a,r)=>point(a,disc*r);
    const lug=front?.61:.08;
    plate(fixed,front?metal:steel,side*(anchor+offset+.016)/2,anchor-offset,[
      landing(support,lug),landing(support,1.04),
      landing(angle-.226,1.03),landing(angle-.215,.735)]);
    const jaw=[landing(angle-.32,.85),landing(angle-.29,1.02),point(angle-.21,outer),
      point(angle+.24,outer),landing(angle+.34,1),landing(angle+.32,.82),
      landing(angle+.21,.72),landing(angle-.17,.72)];
    for(const sign of [-1,1])plate(fixed,paint,x+sign*.015,.019,jaw);
    plate(fixed,paint,x,.016,[point(angle-.23,disc+.007),point(angle-.21,outer),
      point(angle+.24,outer),point(angle+.25,disc+.007)]);
    for(const d of [-.12,.18])pin(fixed,0x323940,x+side*.026,.005,.006,landing(angle+d,.89),6);
  }
  return {rotor:joinWheelParts(rotor),brake:joinWheelParts(fixed)};
}
// Use the same contact points for the rider and the hardware.
