// One rigid factory DHT, with separate door glass and deck weatherstrips.
import {T} from './three-context.mjs';
import {topSurfaces} from './soft-top.mjs';
import {earlyRoofEdge} from './early-roof-edge.mjs';

export function earlyDetachableTop(glass,paint,{windscreenMesh,fabricTop}){
  const nb=fabricTop.series==='NB';
  const {point,mount,pitch,rim,bow,corner,crown,door,foot}=earlyRoofEdge(windscreenMesh,nb);
  const {surface,strip,pane,rubber,group:rigid}=topSurfaces(glass,'MX-5 DHT',paint);
  const {surface:fit,group,pane:doorPane}=topSurfaces(glass,'MX-5',paint);
  group.name='NA/NB detachable hardtop';
  rigid.name='DHT';
  group.add(rigid);
  const pivot=new T.Vector3(...windscreenMesh.header[0]).multiplyScalar(.001);
  rigid.rotation.x=-pitch;
  rigid.position.copy(pivot).sub(pivot.clone().applyQuaternion(rigid.quaternion));
  paint.side=T.DoubleSide;

  const rows=[...crown(true),bow(754,6,-96.75)];
  // Continue the outer facet back to the sloping edge of the glass.
  rows.at(-1)[4]=rim(-99.125,792);
  const lip=rows.map(row=>row.at(-1));
  surface('DHT shell',paint,rows.slice(1).flatMap((r,i)=>strip(rows[i],r)));

  // Follow the wrap in plan as well as the arch in rear elevation. The
  // sides of the glass turn forward almost to the top of the C-pillars.
  const line=(...points)=>points.map(p=>point(...p));
  const upper=line([0,-14,806],[210,-18,802],[408,-29,800],[495,-48,806],[544,-78,810],[562,-109,828]);
  const shoulder=line([0,-108,978],[248,-111,964],[432,-119,943],[531,-132,912],[573,-145,880],[591,-160,853]);
  const belt=line([0,-207,1144],[279,-209,1126],[458,-213,1086],[566,-218,1018],[604,-221,961],[627,-223,876]);
  const lower=line([0,-255,1212],[310,-257,1194],[497,-259,1143],[597,-260,1054],[619,-260,978],[641,-258,910]);
  // Run the diagonals from the outer top to the inner bottom. The other
  // diagonal pinches the glass where it turns down beside the pillar.
  const ribs=lower.map((p,i)=>[p,belt[i],shoulder[i],upper[i]]);
  surface('DHT rear glass',pane,ribs.slice(1).flatMap((r,i)=>strip(ribs[i],r)));

  // The two lower rails were fitted together so the painted ledge
  // between them turns on the section lines, not across each quad.
  const top=rows.at(-1),edge=[top[4],rim(-159,810),rim(-224,826),
    rim(-262,837),rim(-278,854),rim(-281.42,883.955)];
  const sill=[...line([0,-270.613,1258.878],[245.754,-270.037,1252.173],[461.799,-270.397,1217.182],
    [550.491,-271.413,1174.146],[622.144,-273.651,1093.537],[655.279,-276.763,1000.38]),edge[5]];
  surface('DHT rear seal',rubber,[
    ...strip(top,upper),[top[4],upper[5],upper[4]],
    [top[4],edge[1],shoulder[5],upper[5]],[edge[1],edge[2],belt[5],shoulder[5]],
    [edge[2],edge[3],belt[5]],[edge[3],edge[4],lower[5],belt[5]],
    [edge[4],edge[5],lower[5]],
    [lower[1],sill[1],sill[0],lower[0]],[lower[1],sill[2],sill[1]],
    ...[1,2,3,4].map(i=>[lower[i+1],sill[i+2],sill[i+1],lower[i]])
  ]);
  const base=[rim(-372,608),...line([705.589,-352.105,885.033],[690.222,-337.851,1030.143],
    [648.933,-326.057,1128.696],[559.048,-313.652,1217.665],[442.424,-304.442,1265.348],
    [257.459,-299.12,1288.68],[0,-298.427,1294.064])];
  const jamb=[lip[4],...corner,base[0]];
  const [a,b,c,d,e,f]=jamb;
  surface('DHT pillars',paint,[
    [a,b,lip[5]],[b,c,lip[5]],[c,top[4],lip[5]],[c,d,top[4]],[d,e,top[4]],
    [e,edge[1],edge[0]],[e,f,edge[2],edge[1]],
    [f,edge[3],edge[2]],[f,edge[4],edge[3]],[f,edge[5],edge[4]],
    [f,base[1],edge[5]],...strip(sill,base.slice(1).reverse())
  ]);

  // Only the seals below the rigid part bridge to body-specific points.
  const opening=[...lip.slice(0,4),...jamb].map(mount);
  fit('DHT door seals',rubber,strip(door,opening));
  fit('DHT door glass',doorPane,[[foot,...door.slice().reverse()]]);
  if(nb){
    const front=rows[0].slice(1),seated=front.map(mount);
    fit('DHT header seal',rubber,[[rows[0][0],front[0],seated[0]],...strip(front,seated)]);
  }
  const hem=base.map(mount),skirt=hem.map(([x,y,z])=>[x*.998,y-24,z+2]);
  fit('DHT base seal',rubber,[[door.at(-1),skirt[0],hem[0]],...strip(skirt,hem)]);
  const chrome=new T.MeshStandardMaterial({color:0xbac1c8,metalness:.46,roughness:.32,side:T.DoubleSide});
  // The chrome cap folds over the sides of the catch all the way down
  // to the boot lid. Keep the front edge tucked into the painted flange.
  const catchRow=(d,y)=>[point(422,y,d),point(470,y,d)].map(mount);
  const cap=[catchRow(1228,-295),catchRow(1282,-286),catchRow(1323,-296)];
  const pad=cap.map(row=>row.map(([x,,z],i)=>[x+(i?5:-5),nb?883:836,z-3]));
  fit('DHT rear catches',chrome,[
    ...strip(cap[0],cap[1]),...strip(cap[1],cap[2]),
    ...strip(cap.map(r=>r[0]),pad.map(r=>r[0])),...strip(pad.map(r=>r[1]),cap.map(r=>r[1])),
    ...strip(cap[2],pad[2])
  ]);
  return group;
}
