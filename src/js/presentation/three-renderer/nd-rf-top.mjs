// ND RF. The rear roof moves on a four-bar mechanism. The two roof
// panels and the backlight follow separate tracks inside its opening.
import {T} from './three-context.mjs';
import {roofGeometry,carMesh} from './car-mesh-kit.mjs';
import {ease,powerTopController,roofJoint} from './soft-top.mjs';
import {rfPanels,rfGuides,rfRig} from '../../simulation/vehicle-dynamics/nd-rf-roof.mjs';

function groupIn(parent,name){
  const group=new T.Group();
  group.name='RF '+name;
  parent.add(group);
  return group;
}

function rotate([d,h],[x,y],angle){
  const c=Math.cos(angle),s=Math.sin(angle);
  return [x+(d-x)*c-(h-y)*s,y+(d-x)*s+(h-y)*c];
}

function move(node,[d,h],[x,y],angle){
  const c=Math.cos(angle),s=Math.sin(angle);
  node.rotation.x=angle;
  node.position.set(0,(y-h*c-d*s)/1000,-(x-d*c+h*s)/1000);
}

function guide(node,rows){
  // Duplicate the end controls, as in the Blender animation.
  const curve=new T.CatmullRomCurve3([rows[0],...rows,rows.at(-1)].map(
    p=>new T.Vector3(...p)),false,'catmullrom');
  const v=new T.Vector3();
  return t=>{
    curve.getPoint((1+t*(rows.length-1))/(rows.length+1),v);
    move(node,rows[0],[v.x,v.y],v.z*Math.PI/180);
  };
}

function attachment(node,[d,h]){
  const [x,y]=rotate([d,h],[0,0],node.rotation.x);
  return [x-1000*node.position.z,y+1000*node.position.y];
}

export function ndRFTop(cabin,glass,paint,roof){
  const group=groupIn(cabin,'retractable hardtop');
  const seal=new T.MeshStandardMaterial({color:0x11161c,roughness:.75,side:T.DoubleSide});
  const black=new T.MeshStandardMaterial({color:0x171c23,roughness:.31,metalness:.28,side:T.DoubleSide});
  const stop=new T.MeshStandardMaterial({color:0xe62032,emissive:0xff0921,emissiveIntensity:0,side:T.DoubleSide});
  const pane=glass.clone();
  Object.assign(pane,{side:T.DoubleSide,transparent:true,opacity:.42,depthWrite:false});
  // Only the removable panels follow the garage's separate roof paint.
  const shell=paint.clone();
  shell.color=paint.color;
  shell.side=roof.side=T.DoubleSide;
  const materials={roof,paint:shell,black,stop,glass:pane,seal};
  function build(name){
    const node=groupIn(name==='fixed'?cabin:group,name);
    const {xyz,down,...tags}=rfPanels[name];
    const points=xyz.map(v=>v/1000);
    for(const [key,indices] of Object.entries(tags)){
      const geo=roofGeometry(points,indices,key==='glass');
      const mesh=carMesh(node,geo,materials[key]);
      mesh.name=node.name+' '+key;
      mesh.castShadow=key!=='glass';
    }
    return node;
  }
  build('fixed');
  const deck=build('deck'),insert=build('insert'),doors=build('doors').children[0];
  const front=build('front'),middle=build('middle'),back=build('back');
  const tracks=[guide(front,rfGuides.front),guide(middle,rfGuides.middle),guide(back,rfGuides.back)];
  const {anchors:[a,b],pivots:[p,q],drive:[base,header,rail,long,short],x,swing}=rfRig;
  const width=Math.hypot(b[0]-a[0],b[1]-a[1]),length=Math.hypot(b[0]-q[0],b[1]-q[1]);
  const rest=Math.atan2(b[1]-a[1],b[0]-a[0]);

  // One mirrored pair per joint. Each arm is a rigid piece with its own
  // width and pivot. Both ends remain attached throughout the stroke.
  function arm(offset,radius){
    const xyz=[];
    for(const sign of [-1,1])for(const [y,z] of [[-1,-1],[-1,1],[1,1],[1,-1]]){
      xyz.push(sign*offset/1000,y*radius/1000,z*.5);
    }
    const mesh=carMesh(group,roofGeometry(xyz,[0,1,2,0,2,3,4,6,5,4,7,6]),seal);
    mesh.name='RF link';
    return ([d,h],[e,k])=>{
      mesh.position.set(0,(h+k)/2000,-(d+e)/2000);
      mesh.scale.z=Math.hypot(e-d,k-h)/1000;
      mesh.rotation.x=Math.atan2(k-h,e-d);
    };
  }
  const rear1=arm(x[0],10),rear2=arm(x[0],10);
  function hinge(offset,[left,right],size){
    const low=arm(offset,size),high=arm(x[2],size);
    return (u,v)=>{
      const bend=roofJoint(u,v,left,right,-1);
      low(u,bend);
      high(bend,v);
    };
  }
  const main=hinge(x[1],long,10),coupler=hinge(x[2],short,7);
  const {xyz,down}=rfPanels.doors;
  function pose(seconds){
    const lift=ease(seconds/3.4)-ease((seconds-8.65)/3.85);
    const fold=ease((seconds-2.9)/6.3);
    // The frameless side glass drops only 40 mm, then rises again.
    const window=ease(seconds/.45)-ease((seconds-12.5)/.5);
    const geo=doors.geometry,pos=geo.attributes.position;
    for(let i=0;i<xyz.length;i++)pos.array[i]=(xyz[i]+window*(down[i]-xyz[i]))/1000;
    pos.needsUpdate=true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    if(geo.boundingBox)geo.computeBoundingBox();

    const u=rotate(a,p,-swing*lift),v=roofJoint(u,q,width,length,1);
    const angle=Math.atan2(v[1]-u[1],v[0]-u[0])-rest;
    move(deck,a,u,angle);
    rear1(p,u);
    rear2(q,v);
    insert.rotation.copy(deck.rotation);
    insert.position.copy(deck.position);
    insert.translateZ(-.118*(1-ease((seconds-10.4)/1.9)));
    for(const track of tracks)track(fold);
    const f=attachment(front,header);
    main(base,f);
    coupler(f,attachment(middle,rail));
  }
  return powerTopController({group,deck,insert,stop,deckPaint:shell},13,pose);
}
