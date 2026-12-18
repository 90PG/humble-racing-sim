// Local x/y in an OSM ring correspond to world x/z. Clockwise rings face up.
const paint = [0xeee8d8,0xdddcd2,0xd0cec0,0xd7dedd,0xb3c0bf,0xb1bcab,0xd7c9ae,0x96a4ac];
const brick = [0xa36b50,0x925b49,0xc19a73,0x83766c,0xd0baa1];
const timber = [0x495355,0x565856,0x656e72,0x726654];
const steel = [0x555a61,0x414850,0x829097,0xadb2af,0x606866,0x373e43,0x82473e,0x465e54,0x68737d];
const tile = [0x984e3d,0xa95f44,0x614d46,0x686868,0x464749];
const pick=(palette,t)=>palette[Math.floor(t*palette.length)];
const dot=(p,n)=>p.x*n.x+p.y*n.y;
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});

function houseEdges(points){
  return points.map((p,i)=>{
    const q=points[(i+1)%points.length],dx=q.x-p.x,dy=q.y-p.y,length=Math.hypot(dx,dy);
    const along={x:dx/length,y:dy/length},out={x:-along.y,y:along.x};
    return {p,q,length,along,out};
  });
}

// The lower envelope of two planes gives a gable. Two more slopes at the
// ends make a hip. Cut the actual outline at their intersections, including
// re-entrant corners and the vertical infill above each wall.
export function roofPlanes(edges,hip,survey){
  const longest=edges.reduce((a,b)=>a.length>b.length?a:b);
  const axis=survey?.axis;
  const basis=axis?[{x:-axis[1],y:axis[0]},{x:axis[0],y:axis[1]}]:[longest.along,longest.out];
  const axes=basis.map(n=>{
    let lo=Infinity,hi=-Infinity;
    for(const {p} of edges){
      const d=dot(p,n);
      lo=Math.min(lo,d);hi=Math.max(hi,d);
    }
    return {n,lo,hi,span:hi-lo};
  });
  if(!axis||hip)axes.sort((a,b)=>a.span-b.span);
  const planes=[];
  for(const {n,lo,hi} of hip?axes:axes.slice(0,1)){
    if(survey?.shape==='flat')planes.push({n,dist:()=>0});
    else if(survey?.shape==='skillion')planes.push({n,dist:p=>hi-dot(p,n)});
    else planes.push({n,dist:p=>dot(p,n)-lo},{n,dist:p=>hi-dot(p,n)});
  }
  return {planes,width:axes[0].span,length:axes[1].span};
}

function clippedFace(points,plane,planes){
  for(const other of planes){
    if(other===plane)continue;
    const next=[];
    let a=points.at(-1),da=other.dist(a)-plane.dist(a);
    for(const b of points){
      const db=other.dist(b)-plane.dist(b);
      if((da<0)!==(db<0))next.push(mix(a,b,da/(da-db)));
      if(db>=0)next.push(b);
      a=b;da=db;
    }
    if(next.length<3)return [];
    points=next;
  }
  return points;
}

function roofEdge(p,q,plane,planes){
  let start=0,end=1;
  for(const other of planes){
    if(other===plane)continue;
    const a=other.dist(p)-plane.dist(p),b=other.dist(q)-plane.dist(q);
    if(a<0&&b<0)return null;
    if(a<0)start=Math.max(start,a/(a-b));
    if(b<0)end=Math.min(end,a/(a-b));
  }
  return end-start>1e-6?[mix(p,q,start),mix(p,q,end)]:null;
}

export function nzHouseBatch(T,x0,z0,hash){
  const pos=[],uv=[],surface=[],rgb=[],shell=[],details=[],caps=[],plinth=[];
  let indices=shell;
  const measured=[];
  const colour=new T.Color();
  // All dimensions use metres, apart from wall v which counts storeys.
  // Door and garage each take five bits (16 bays on two floors). An
  // integer code survives interpolation even at the end of a long wall.
  function face(vertices,tint,kind=0,bay=0,floors=0,entry=-32,ground=0){
    const base=pos.length/3;
    for(const [p,h,u=0,v=0] of vertices){
      pos.push(cx+p.x,h,cz+p.y);
      rgb.push(Math.round(tint.r*255),Math.round(tint.g*255),Math.round(tint.b*255));
      uv.push(u,v);
      surface.push(kind,Math.round(bay*1024),Math.round(floors*1024),entry);
      plinth.push(Math.round(Math.max(-15,Math.min(15,ground))*2048));
    }
    for(let i=2;i<vertices.length;i++)indices.push(base,base+i-1,base+i);
  }
  let cx,cz;
  const trim=new T.Color(0xece8da),shadow=new T.Color(0x4b5153),deck=new T.Color(0x897762);
  const wall=new T.Color(),roof=new T.Color(),gable=new T.Color();
  const upright=(p,q,a,b,c,d,tint)=>face([[p,a],[q,b],[q,d],[p,c]],tint);
  const concrete=new T.Color(0x92918a),hedge=new T.Color(),fence=new T.Color();

  function driveway(path,ground,clear){
    for(let i=0;i<path.length-2;i+=2){
      const a={x:path[i],y:path[i+1]},b={x:path[i+2],y:path[i+3]};
      const length=Math.hypot(b.x-a.x,b.y-a.y);
      if(length<.1||length>85)continue;
      const count=Math.ceil(length/.85);
      const along={x:(b.x-a.x)/length,y:(b.y-a.y)/length};
      const offset=(p,d)=>({x:p.x-along.y*d,y:p.y+along.x*d});
      let prev=null;
      for(let j=0;j<=count;j++){
        const mid=mix(a,b,j/count);
        const section=[-1.22,0,1.22].map(d=>{
          const p=offset(mid,d);
          return [p,ground(p)+.045];
        });
        if(prev){
          const center=mix(prev[1][0],mid,.5);
          if(!clear(center,along,length/count*.5,1.22,true)||
            section.some((v,i)=>Math.abs(v[1]-prev[i][1])>.34*length/count)||
            Math.abs(section[2][1]-section[0][1])>.42){
            // End at the first street, sidewalk or obstacle. Never resume
            // paving on the opposite side.
            if(j>2||i>0)return;
          }else for(let k=0;k<2;k++)face([prev[k],prev[k+1],section[k+1],section[k]],concrete);
        }
        prev=section;
      }
    }
  }

  function garden({p,along,out,length},entry,home,random,ground,clear,level){
    const at=(u,v)=>({x:p.x+along.x*u+out.x*v,y:p.y+along.y*u+out.y*v});
    const observed=home.garden;
    if(observed?.length===0)return;
    const green=!!observed||random(640)<(home.joinery==='sash'?.36:.56);
    const depth=green?.27:.055,height=observed?Math.min(2,observed[1]):.72+random(641)*.46;
    hedge.set(random(642)<.5?0x43582c:0x546741);
    fence.set(random(647)<.6?0xe1e1d6:0xab9072);
    const material=green?hedge:fence;
    // Work back from the kerb, leave openings for both the door and car.
    const offset=observed?observed[0]:Math.min(9,home.setback-2.45);
    if(offset<1.8)return;
    function carAccess(mid,radius){
      const path=home.drive;
      if(!path)return false;
      for(let i=0;i<path.length-2;i+=2){
        const dx=path[i+2]-path[i],dy=path[i+3]-path[i+1];
        const x=mid.x-path[i],y=mid.y-path[i+1];
        const f=Math.min(1,Math.max(0,(x*dx+y*dy)/(dx*dx+dy*dy||1)));
        if((x-f*dx)**2+(y-f*dy)**2<(1.52+radius)**2)return true;
      }
      return false;
    }
    const count=Math.ceil(length/1.65),span=length/count;
    let last=null;
    function endPanel(){
      if(last)upright(last.c,last.b,last.r-.23,last.r-.23,last.top,last.top,material);
      last=null;
    }
    for(let j=0;j<count;j++){
      const u=(j+.5)*span;
      if(Math.abs(u-entry)<.82+span*.5||carAccess(at(u,offset),Math.hypot(span*.5,depth))||
          !clear(at(u,offset),along,span*.5,depth)){endPanel();continue}
      const a=at(u-span*.5,offset-depth),b=at(u+span*.5,offset-depth);
      const c=at(u+span*.5,offset+depth),d=at(u-span*.5,offset+depth);
      const A=ground(a),B=ground(b),C=ground(c),D=ground(d);
      const l=Math.min(A,D),r=Math.min(B,C);
      // An uphill road can be a full storey above a garden. A plausible
      // hedge on its own is not evidence for a continuous front yard.
      if(Math.abs(r-l)>.68||Math.max(Math.abs(A-D),Math.abs(B-C))>.38||
          Math.min(l,r)<level-1.7||Math.max(A,B,C,D)>level+1.7){endPanel();continue}
      const topL=l+height,topR=r+height;
      const panel=(a,b,l,r)=>face([[a,l-.25,0,-.25],[b,r-.25,span,-.25],
        [b,r+height,span,height],[a,l+height,0,height]],material,green?7:8,span,height);
      if(!last)upright(a,d,l-.23,l-.23,topL,topL,material);
      panel(d,c,l,r);
      last={c,b,r,top:topR};
      panel(b,a,r,l);
      face([[a,topL],[d,topL],[c,topR],[b,topR]],material);
    }
    endPanel();
  }

  function porch(edge,center,span,depth,floor,eave,ground,wide){
    const {p,along,out}=edge;
    const at=(u,v)=>({x:p.x+along.x*(center+u)+out.x*v,y:p.y+along.y*(center+u)+out.y*v});
    const half=span/2,high=Math.min(floor+2.47,eave-.03),low=Math.max(floor+2.14,high-.24);
    const a=at(-half,-.035),b=at(half,-.035),c=at(half,depth),d=at(-half,depth);
    face([[a,high,0,0],[d,low,0,depth],[c,low,span,depth],[b,high,span,0]],roof,1);
    upright(d,c,low-.13,low-.13,low,low,trim);
    upright(a,d,high-.13,low-.13,high,low,trim);
    upright(c,b,low-.13,high-.13,low,high,trim);
    face([[a,high-.13],[b,high-.13],[c,low-.13],[d,low-.13]],shadow);
    if(depth<.85)return;
    function box(u,w,v,front,y,h,tint){
      const A=at(u-w,v),B=at(u+w,v),C=at(u+w,front),D=at(u-w,front);
      upright(A,D,y,y,h,h,tint);upright(D,C,y,y,h,h,tint);upright(C,B,y,y,h,h,tint);
      face([[A,h],[D,h],[C,h],[B,h]],tint);
      if(v>0)upright(B,A,y,y,h,h,tint);
    }
    box(0,half-.1,-.025,depth-.09,Math.min(floor-.25,ground(c)-.2,ground(d)-.2),floor,deck);
    const n=wide?Math.ceil((span-.5)/3.2):1;
    for(let i=0;i<=n;i++){
      const u=(i/n-.5)*(span-.5);
      box(u,.066,depth-.31,depth-.18,floor,low-.05,trim);
      if(wide){
        box(u,.11,depth-.355,depth-.135,floor,floor+.32,trim);
        box(u,.12,depth-.36,depth-.13,low-.26,low-.125,trim);
      }
    }
  }

  function landing(edge,entry,level,begin,ground,clear){
    const {p,along,out}=edge;
    const at=(u,v)=>({x:p.x+along.x*(entry+u)+out.x*v,y:p.y+along.y*(entry+u)+out.y*v});
    // Land on the actual downslope terrain, counting the last step onto
    // the ground. Reject the entire stair if a tread would leave the plot.
    for(let n=1;n<=9;n++){
      const finish=begin+n*.295;
      const left=ground(at(-.66,finish)),right=ground(at(.66,finish));
      const rise=(level-Math.max(left,right))/n;
      if(rise>.21)continue;
      if(rise<-.025||Math.abs(left-right)>.36||!clear(at(0,(begin+finish)/2),along,.7,(finish-begin)/2))break;
      const steps=[];
      for(let j=0;j<n;j++){
        const v=begin+j*.295,h=level-j*rise;
        const a=at(-.68,v),b=at(.68,v),c=at(.68,v+.295),d=at(-.68,v+.295);
        const base=Math.min(ground(a),ground(b),ground(c),ground(d))-.22;
        if(Math.max(ground(c),ground(d))>h+.08)break;
        steps.push({a,b,c,d,h,base});
      }
      if(steps.length<n)break;
      return ()=>{
        for(const {a,b,c,d,h,base} of steps){
          upright(a,d,base,base,h,h,concrete);upright(c,b,base,base,h,h,concrete);
          upright(d,c,base,base,h,h,concrete);face([[a,h],[d,h],[c,h],[b,h]],trim);
        }
      };
    }
    return null;
  }

  function add({x,z,points,area,h,y,bottom,road,room,sample,land,survey,clear,ground}){
    // Map packs have lost most building tags. Exclude utility sheds, large
    // spans, non-residential land and multi-storey commercial blocks.
    const residential=land===13;
    if(!survey&&(area<(residential?42:47)||area>(residential?485:335)||h>7.5||(h>0&&h<2.5)||[0,11,12,14,15,16].includes(land)))return false;
    const edges=houseEdges(points);
    if(edges.some(e=>e.length<.02))return false;
    const random=s=>hash(Math.round(x),Math.round(z),s);
    const hip=survey?survey.shape==='hipped':random(627)<.57;
    const {planes,width,length}=roofPlanes(edges,hip,survey);
    const wings=residential||area<.8*width*length&&area<=335&&h<=6.4;
    if(!survey&&(width<4.6||width>(wings?22:18.5)||length>(wings?29:26)||length>width*3.5||area<width*length*.46))return false;
    const convex=edges.every(({p,out})=>points.every(q=>dot(q,out)-dot(p,out)<1e-6));
    const pieces=convex?[points]:T.ShapeUtils.triangulateShape(points,[]).map(([a,b,c])=>[points[a],points[c],points[b]]);
    if(!pieces.length)return false;
    cx=x-x0;cz=z-z0;
    const floors=survey?.levels||(h?(h>=5.6?2:1):(random(628)<.26?2:1));
    const style=random(629),material=survey?.wall;
    const kind=material?(/brick|stone|masonry/.test(material)?4:/metal|vertical/.test(material)?5:3):
      style<(survey?.slope ? .75 : .63)?3:style<.89?4:5;
    const tiled=survey?.roof?/tile|clay|slate|concrete/.test(survey.roof):kind!==5&&random(630)<(kind===4?.32:.11);
    const joinery=({casement:0,sash:1,picture:2,aluminium:3})[survey?.joinery]??
      (kind===5?3:kind===4?2:Math.floor(random(644)*3));
    wall.set(survey?.wallColour??pick(kind===3?paint:kind===4?brick:timber,random(631)));
    if(survey?.wallColour==null)wall.multiplyScalar(.9+random(632)*.13);
    roof.set(survey?.colour??pick(tiled?tile:steel,random(633)));
    const tint=survey?null:sample();
    if(tint)roof.lerp(colour.setRGB(tint[0],tint[1],tint[2],T.SRGBColorSpace),.72);
    gable.copy(kind===4?trim:wall).multiplyScalar(.88);
    const floor=y+(kind===3?.26:.15);
    // Both measured elevations share a ground datum. Include the fascia in
    // the measured envelope, including on a flat roof.
    const eave=survey?y+survey.eave-.16:floor+((kind===3?2.66:2.58)+random(634)*.24)*floors;
    const storey=(eave-floor)/floors;
    // The maximum of the clipped roof need not lie on the centreline of
    // the enclosing rectangle (e.g. a U plan). Scale the actual faces and
    // the matching gables by the same rise, once, from eaves to ridge.
    const patches=[];
    let runMax=0;
    for(const plane of planes)for(const piece of pieces){
      const patch=clippedFace(piece,plane,planes);
      if(!patch.length)continue;
      patches.push({plane,patch});
      if(survey)for(const p of patch)runMax=Math.max(runMax,plane.dist(p));
    }
    const pitch=survey?(runMax>1e-6?(survey.ridge-survey.eave)/runMax:0):
      Math.min(.33+.18*random(635)+(tiled?.055:0),5.5/width);
    let front=null,best=0;
    for(const edge of edges){
      if(!road||edge.length<2.3)continue;
      const facing=dot(road,edge.out);
      if(facing<.46)continue;
      const outside=points.every(a=>dot(a,edge.out)-dot(edge.p,edge.out)<.35);
      const score=facing*Math.min(9,edge.length)*(outside?1.32:1);
      if(score>best){best=score;front=edge}
    }
    const record=survey?{id:survey.id,start:pos.length/3,base:y,bottom,storey}:null;
    for(const edge of edges){
      const {p,q,length:span,along,out}=edge;
      const bays=Math.max(1,Math.round(span/[3.28,2.68,3.92,3.65][joinery]));
      const bay=span/bays;
      const at=u=>({x:p.x+along.x*u,y:p.y+along.y*u});
      const preferred=Math.round((bays-1)*(.34+.32*random(637)));
      let entry=edge===front?preferred:-1,garage=-1,entryFloor=0,porchDepth=0;
      const drive=survey?.drive;
      if(edge===front&&bay>2.87&&bays>=2){
        if(drive){
          const approach={x:drive[0]-p.x,y:drive[1]-p.y};
          const slot=Math.floor(dot(approach,along)/bay);
          if(slot>=0&&slot<bays&&Math.abs(dot(approach,out))<6&&
              Math.abs(ground(at((slot+.5)*bay))-floor)<.42)garage=slot;
        }else if(!survey&&kind!==3&&bays>=3&&random(636)<.7)garage=0;
        if(entry===garage)entry=garage>0?garage-1:garage+1;
      }
      const base=(bottom-floor)/storey;
      const outside=points.every(a=>dot(a,out)-dot(p,out)<.12);
      let stairs=null;
      if(survey&&edge===front){
        entry=-1;
        let bestCost=Infinity;
        for(let i=0;i<bays;i++){
          if(i===garage||bay<1.42)continue;
          const center=(i+.5)*bay;
          const threshold=[-.63,0,.63].map(u=>ground(at(center+u)));
          for(let f=0;f<floors;f++){
            const level=floor+f*storey,drop=level-Math.min(...threshold);
            if(Math.max(...threshold)>level+.06||drop>1.85||eave-level<2.02)continue;
            const cost=Math.abs(i-preferred)*.54+drop+f*.2;
            if(cost>=bestCost)continue;
            const size=Math.min(bay-.16,2.6),depth=survey.porch==='verandah'?1.54:
              survey.porch==='canopy'||kind===5?.76:1.12;
            let lip=0;
            if(outside&&eave-level>2.28){
              if(room(edge,center,size,depth,level))lip=depth;
              else if(room(edge,center,1.65,.65,level))lip=.65;
            }
            const stair=depth=>landing(edge,center,level,Math.max(0,depth-.09),ground,clear);
            let steps=stair(lip>.85?lip:0);
            if(!steps&&lip>.85){lip=0;steps=stair(0)}
            if(!steps&&drop>.23)continue;
            bestCost=cost;entry=i;entryFloor=f;porchDepth=lip;stairs=steps;
          }
        }
      }
      // Four joinery styles share the existing attribute. Pack in integer
      // bits above the door/garage pair, including the no-door sentinel.
      const code=(entry+entryFloor*16+1)*32+garage+1+joinery*2048;
      // Split a sloping retaining wall into bays. Hide each buried opening
      // as a whole, while keeping the storey heights and roof horizontal.
      const parts=survey&&(survey.slope||floor-bottom>1.35)?bays:1;
      for(let j=0;j<parts;j++){
        const u=span*j/parts,v=span*(j+1)/parts;
        const a=at(u),b=at(v);
        const level=parts>1?Math.max(ground(a),ground(b),ground(at((u+v)*.5))):y;
        face([[a,bottom,u,base],[b,bottom,v,base],[b,eave,v,floors],[a,eave,u,floors]],
          wall,kind,bay,floors,code,(level-floor)/storey);
      }
      const overhang=survey&&span>1&&room(edge,span*.5,span,.32,null) ? .32 : 0;
      for(const plane of planes){
        const part=roofEdge(p,q,plane,planes);
        if(!part)continue;
        const [a,b]=part,ya=pitch*plane.dist(a),yb=pitch*plane.dist(b);
        if(Math.max(ya,yb)>.001)face([[a,eave,dot(a,along),0],[b,eave,dot(b,along),0],
          [b,eave+yb,dot(b,along),yb],[a,eave+ya,dot(a,along),ya]],gable,6);
        let u=a,v=b;
        if(overhang){
          indices=details;
          u={x:a.x+out.x*overhang,y:a.y+out.y*overhang};
          v={x:b.x+out.x*overhang,y:b.y+out.y*overhang};
          const first=pos.length/3;
          face([[a,eave+ya+.16],[u,eave+ya+.16],[v,eave+yb+.16],[b,eave+yb+.16]],roof);
          face([[a,eave+ya],[b,eave+yb],[v,eave+yb],[u,eave+ya]],trim);
          // Join the wall to the roof when omitting the overhang. The
          // inner edge of the two quads already contains all four vertices.
          caps.push(first+4,first+5,first+3,first+4,first+3,first);
        }
        upright(u,v,eave+ya,eave+yb,eave+ya+.16,eave+yb+.16,kind===5?shadow:trim);
        indices=shell;
      }
      if(edge!==front||!road||entry<0)continue;
      const level=floor+entryFloor*storey,center=bay*(entry+.5);
      if(record){
        record.front=front.out;
        record.entry=[x+at(center).x,level,z+at(center).y];
        record.steps=!!stairs;
      }
      if(stairs){
        indices=details;
        stairs();
        indices=shell;
      }
      if(!outside)continue;
      indices=details;
      const wide=garage<0&&kind===3&&span>=6&&(survey?.porch?survey.porch==='verandah':random(638)<.57);
      const depth=survey?porchDepth:wide?1.65:kind===5?.76:1.12;
      const size=depth===.65?1.65:Math.min(bay-.16,2.6);
      if(eave-level>2.28&&depth){
        if(wide&&depth>.85&&room(edge,span*.5,span-.44,depth,level))
          porch(edge,span*.5,span-.44,depth,level,eave,ground,true);
        else if(room(edge,center,size,depth,level))porch(edge,center,size,depth,level,eave,ground,false);
      }
      if(survey&&!survey.rear&&survey.setback>4.3&&(survey.garden||random(639)<.79))
        garden(edge,bay*(entry+.5),survey,random,ground,clear,level);
      indices=shell;
    }
    if(record)record.roofStart=pos.length/3;
    for(const {plane,patch} of patches){
      const {n}=plane;
      face(patch.map(p=>{
        const run=plane.dist(p);
        return [p,eave+.16+pitch*run,p.x*n.y-p.y*n.x,run];
      }),roof,tiled?2:1);
    }
    if(record){
      record.end=pos.length/3;
      if(survey.drive){
        indices=details;
        driveway(survey.drive,ground,clear);
        indices=shell;
      }
      record.limit=pos.length/3;
      measured.push(record);
    }
    return true;
  }

  function geometry(){
    if(!pos.length)return null;
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    // Fixed-point facade dimensions leave the integer opening code exact.
    // Flat shading uses derivatives, so there is no normal buffer to upload.
    g.setAttribute('house',new T.Int16BufferAttribute(surface,4));
    g.setAttribute('plinth',new T.Int16BufferAttribute(plinth,1));
    g.setAttribute('color',new T.Uint8BufferAttribute(rgb,3,true));
    g.setIndex(details.concat(shell,caps));
    g.userData.nearCount=details.length+shell.length;
    g.userData.farStart=details.length;
    g.setDrawRange(0,g.userData.nearCount);
    g.userData.houses=measured;
    return g;
  }
  return {add,geometry};
}

// A pair of overlapping ranges keeps one draw call and a shared, complete
// building shell at all distances. Hysteresis prevents flicker on the edge.
export function nzHouseDetail(mesh,size){
  const g=mesh.geometry,{nearCount,farStart}=g.userData;
  if(!farStart)return;
  let near=true;
  function update(camera){
    const dx=Math.max(0,Math.abs(camera.position.x-mesh.position.x-size*.5)-size*.5);
    const dz=Math.max(0,Math.abs(camera.position.z-mesh.position.z-size*.5)-size*.5);
    const visible=camera.isOrthographicCamera||dx*dx+dz*dz<(near?205:174)**2;
    if(visible===near)return;
    near=visible;
    if(near)g.setDrawRange(0,nearCount);
    else g.setDrawRange(farStart,g.index.count-farStart);
  }
  mesh.onBeforeRender=(renderer,scene,camera)=>update(camera);
  mesh.onBeforeShadow=(renderer,object,camera)=>update(camera);
}
