

// ========== 场景丰富化：实例化低多边形布景 + 环境动画（观众 / 飞鸟 / 云雾 / 路侧设施 / 分站地标） ==========
let propsAnim=null,envRT=null;
const _m=new T.Matrix4(),_q=new T.Quaternion(),_q2=new T.Quaternion(),_v=new T.Vector3(),_s=new T.Vector3(),_e=new T.Euler(),_Z=new T.Vector3(0,0,1);
function xform(x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1){return new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(sx,sy,sz))}
// 把多个带色部件合并为单一顶点色几何，使整套道具只需一个 InstancedMesh
function mergeGeo(parts){const pos=[],nor=[],col=[],c=new T.Color(),v=new T.Vector3(),nm=new T.Matrix3();for(const[geo,color,mtx]of parts){const g=geo.index?geo.toNonIndexed():geo,p=g.attributes.position,n=g.attributes.normal,vc=g.attributes.color;c.set(color);nm.getNormalMatrix(mtx);for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(mtx);pos.push(v.x,v.y,v.z);v.fromBufferAttribute(n,i).applyMatrix3(nm).normalize();nor.push(v.x,v.y,v.z);if(vc){v.fromBufferAttribute(vc,i);col.push(v.x*c.r,v.y*c.g,v.z*c.b)}else col.push(c.r,c.g,c.b)}}const out=new T.BufferGeometry();out.setAttribute('position',new T.Float32BufferAttribute(pos,3));out.setAttribute('normal',new T.Float32BufferAttribute(nor,3));out.setAttribute('color',new T.Float32BufferAttribute(col,3));return out}
const propMat=(metal=0,rough=.82)=>new T.MeshStandardMaterial({vertexColors:true,roughness:rough,metalness:metal,flatShading:true});
function instancer(geo,mat,cap,shadow=true){const im=new T.InstancedMesh(geo,mat,Math.max(1,Math.round(cap)));im.castShadow=shadow&&settings.quality!=='low';im.receiveShadow=true;game.stageGroup.add(im);return im}
function setInst(im,i,x,y,z,ry=0,sx=1,sy=1,sz=1){_e.set(0,ry,0);_q.setFromEuler(_e);_v.set(x,y,z);_s.set(sx,sy,sz);_m.compose(_v,_q,_s);im.setMatrixAt(i,_m)}
const qScale=n=>Math.max(0,Math.round(settings.quality==='low'?n*.5:settings.quality==='medium'?n*.77:n));
function roadClear(x,z,margin){const n=nearestRaw(x,z,1);return n.distance>((n.sample&&n.sample.w)||game.track.width)*.5+margin} // 开放地图各路宽度不同：按最近样点自己的路宽判
function inLake(x,z){if(stream){for(const L of stream.lakes){if(roamWaterMetric(L,x,z)<1.2)return true}return false}const L=activeLake;if(!L)return false;const dx=(x-L.x)/L.rx,dz=(z-L.z)/L.rz;return dx*dx+dz*dz<1.2}
// 弯道事件：窗口内航向净变化（伸缩求和，无噪声）→ 起点 / 方向 / 峰值 / 弯心
function cornerEvents(thresh,W=16){const n=game.track.count,hd=new Float32Array(n+1),ev=[];for(let i=0;i<=n;i++)hd[i]=Math.atan2(game.track.samples[i].t.x,game.track.samples[i].t.z);let cur=null;for(let i=6;i<n-W-6;i++){let d=hd[i+W]-hd[i];d=((d+Math.PI*3)%(Math.PI*2))-Math.PI;if(Math.abs(d)>thresh){if(!cur)cur={start:i,end:i,net:0,peak:0,apex:i};cur.net+=d;cur.end=i;if(Math.abs(d)>Math.abs(cur.peak)){cur.peak=d;cur.apex=i}}else if(cur){ev.push(cur);cur=null}}if(cur)ev.push(cur);const out=[];for(const e of ev){const p=out[out.length-1];if(p&&e.start-p.end<16){p.end=e.end;p.net+=e.net;if(Math.abs(e.peak)>Math.abs(p.peak)){p.peak=e.peak;p.apex=e.apex}}else out.push(e)}return out}
// 样点处的局部弯向：±K 样点航向净变化，<0 右弯 >0 左弯。路线带的 S 形小扭动会让它与 cornerEvents 合并后的 net 反号
function bendAt(i,K=7){const n=game.track.count,S=game.track.samples,ha=S[clamp(i-K,0,n)].t,hb=S[clamp(i+K,0,n)].t,d=Math.atan2(hb.x,hb.z)-Math.atan2(ha.x,ha.z);return((d+Math.PI*3)%(Math.PI*2))-Math.PI}

// ---------- 人物（观众 / 看台人群）：可染外套 + 固定肤色头部与长裤 ----------
const JACKET=[0xe23b32,0xf6c245,0x2f86f5,0xf2f4f7,0x2fae72,0xf0762b,0x23272d,0xe861b0,0x8bd04a];
function personGeometry(){return mergeGeo([[new T.CylinderGeometry(.15,.2,.62,7),0xffffff,xform(0,1.12,0)],[new T.CylinderGeometry(.04,.046,.56,5),0xffffff,xform(-.225,1.2,0,0,0,.1)],[new T.CylinderGeometry(.04,.046,.56,5),0xffffff,xform(.225,1.2,0,0,0,-.1)]])}
function personFixedGeometry(){return mergeGeo([[new T.CylinderGeometry(.068,.08,.82,5),0x262a31,xform(-.1,.41,0)],[new T.CylinderGeometry(.068,.08,.82,5),0x262a31,xform(.1,.41,0)],[new T.IcosahedronGeometry(.115,0),0xe6b899,xform(0,1.64,0)]])}
function personPair(cap,shadow){return{body:instancer(personGeometry(),new T.MeshStandardMaterial({vertexColors:true,roughness:.88,flatShading:true}),cap,shadow),fixed:instancer(personFixedGeometry(),propMat(),cap,shadow)}}
function placePerson(P,i,p,color){setInst(P.body,i,p.x,p.y,p.z,p.ry,p.s,p.s,p.s);setInst(P.fixed,i,p.x,p.y,p.z,p.ry,p.s,p.s,p.s);P.body.setColorAt(i,color)}
function finishPeople(P,n){P.body.count=P.fixed.count=n;P.body.instanceMatrix.needsUpdate=P.fixed.instanceMatrix.needsUpdate=true;if(P.body.instanceColor)P.body.instanceColor.needsUpdate=true}

function bobPeople(P,items,fn){let dirty=false;for(let i=0;i<items.length;i++){const p=items[i],b=fn(p);if(b===p.b)continue;p.b=b;setInst(P.body,i,p.x,p.y+b,p.z,p.ry,p.s,p.s,p.s);setInst(P.fixed,i,p.x,p.y+b,p.z,p.ry,p.s,p.s,p.s);dirty=true}if(dirty){P.body.instanceMatrix.needsUpdate=P.fixed.instanceMatrix.needsUpdate=true}}
