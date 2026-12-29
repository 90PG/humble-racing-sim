import {referenceShell} from '../../../gc8-reference.mjs';

const T=window.THREE;
const el=id=>document.getElementById(id);
const stage=el('studio');
const labels={
  gc8sti:['GC8G4ED','WRX STi Version VI','typeR'],
  gc8r:['GC8G2FD','Type R STi Version VI','typeR'],
  gc8wrx:['GC8G48D','WRX','wrx96']
};
const authors={
  typeR:['Mona x Supercars','https://sketchfab.com/3d-models/subaru-impreza-wrx-sti-version-vi-gc8-457f01e7e8d14b088e3f092c1be9e75c'],
  wrx96:['Mac CGI','https://sketchfab.com/3d-models/subaru-impreza-wrx-1996-0f780b0178e94ab294be62e5bd2fc07e']
};
const angles={front3:[36,10],back3:[141,10],left:[90,0],front:[0,0],back:[180,0],top:[90,90]};
const radians=Math.PI/180;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));

async function unpack(){
  const packed=el('models'),bytes=atob(packed.textContent);
  packed.remove();
  const buf=new Uint8Array(bytes.length);
  for(let i=0;i<bytes.length;i++)buf[i]=bytes.charCodeAt(i);
  const decoded=new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(decoded).json();
}

function assembly({model,ids}){
  const shell=new T.ObjectLoader().parse(model),paints=new Set();
  shell.traverse(({material:m})=>{
    if(!m)return;
    if(m.uuid===ids.paint||m.uuid===ids.roof)paints.add(m);
    if(m.uuid===ids.rim)m.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',
        'diffuseColor.rgb=vColor.rgb*mix(vec3(1.0),diffuseColor.rgb,vColor.a);');
    };
  });
  return {shell,paints};
}

// Only the player shell gets an inspection overlay. Keep wheels and
// brake geometry separate, just as in the budget reported by the game.
function triangulation(shell){
  const grid=new T.Group();
  const line=new T.LineBasicMaterial({color:0x132338,transparent:true,opacity:.64,depthWrite:false});
  shell.children[0].traverse(m=>{
    if(!m.isMesh)return;
    const wire=new T.LineSegments(new T.WireframeGeometry(m.geometry),line);
    wire.applyMatrix4(m.matrixWorld);
    grid.add(wire);
    m.material.polygonOffset=true;
    m.material.polygonOffsetUnits=1;
    m.material.polygonOffsetFactor=1;
  });
  return grid;
}

function shadows(){
  const c=document.createElement('canvas');
  c.width=c.height=128;
  const context=c.getContext('2d'),g=context.createRadialGradient(64,64,0,64,64,64);
  for(const [k,v] of [[0,'#1c2639ba'],[.62,'#15243e84'],[1,'#162d4a00']])g.addColorStop(k,v);
  context.fillStyle=g;
  context.fillRect(0,0,128,128);
  const tex=new T.CanvasTexture(c),group=new T.Group();
  const mat=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,opacity:.74});
  const pad=(x,z,w,d)=>{
    const mesh=new T.Mesh(new T.PlaneGeometry(w,d),mat);
    mesh.rotation.x=-Math.PI/2;
    mesh.position.set(x,-.002,z);
    group.add(mesh);
  };
  pad(0,0,2.85,5.34);
  for(const x of [-.734,.734])for(const z of [-1.26,1.26])pad(x,z,.51,.94);
  return group;
}

function start({cars,source}){
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-3,3,1,-1,.1,40);
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.autoClear=false;
  const canvas=renderer.domElement;
  canvas.setAttribute('role','img');
  stage.prepend(canvas);
  const shadow=shadows(),objects=new Map();
  scene.add(shadow,new T.HemisphereLight(0xf1f6ff,0xefe8dc,1.37));
  for(const [x,y,z,intensity,tint] of [[5,4,2,1.72,0xfff6e9],[-4,3,-6,1.11,0xd1e4ff],[-4,1,2,.55,0xe3f1ff]]){
    const light=new T.DirectionalLight(tint,intensity);
    light.position.set(x,y,z);
    scene.add(light);
  }

  const state={car:'gc8sti',angle:'front3',yaw:36,pitch:10,panX:0,panY:0,zoom:1,wire:false,solo:false};
  const ref=el('ref');
  let pixels=1,frame=0;
  function get(key,create){
    if(!objects.has(key)){
      const item=create();
      item.shell.updateMatrixWorld(true);
      item.shell.visible=false;
      scene.add(item.shell);
      objects.set(key,item);
    }
    return objects.get(key);
  }
  function active(){
    const id=state.car,{current}=cars[id];
    const target=get(id,()=>assembly(current));
    if(state.wire&&!target.grid){
      target.grid=triangulation(target.shell);
      target.shell.add(target.grid);
    }
    if(target.grid){
      target.grid.visible=state.wire;
      const color=new T.Color(state.color);
      target.grid.children[0].material.color.setHex(color.r+color.g+color.b<.47?0x9dcbf9:0x132338);
    }
    if(state.solo)return [target];
    const saved=cars[id][ref.value];
    const left=saved?get(id+'-'+ref.value,()=>assembly(saved)):get(ref.value,()=>{
      const paint=[...target.paints][0];
      const {shell,coat}=referenceShell(T,source.refs[ref.value].parts,source.colors,paint);
      return {shell,paints:new Set([coat])};
    });
    return [left,target];
  }
  function draw(){
    frame=0;
    const targets=active(),stageBox=stage.getBoundingClientRect();
    const rects=(state.solo?['right']:['left','right']).map(id=>el(id).getBoundingClientRect());
    if(rects.length===2&&rects[0].right<=rects[1].left){
      // Align the road plane when the paint controls wrap onto a new line.
      const top=Math.max(rects[0].top,rects[1].top);
      const bottom=Math.min(rects[0].bottom,rects[1].bottom);
      for(const r of rects){r.y=top;r.height=bottom-top;}
    }
    const w=Math.round(stageBox.width),h=Math.round(stageBox.height);
    if(!w||!h)return;
    const dims=renderer.getSize(new T.Vector2());
    if(dims.x!==w||dims.y!==h)renderer.setSize(w,h,false);
    renderer.setScissorTest(false);
    renderer.clear();
    renderer.setScissorTest(true);
    shadow.visible=state.pitch>0&&state.pitch<60;
    const yaw=state.yaw*radians,pitch=state.pitch*radians;
    const center=new T.Vector3(0,.69,-.035);
    cam.position.copy(center).addScaledVector(new T.Vector3().setFromSphericalCoords(1,Math.PI/2-pitch,yaw),10);
    if(state.pitch===90)cam.up.set(-Math.sin(yaw),0,-Math.cos(yaw));
    else cam.up.set(0,1,0);
    cam.lookAt(center);
    // Both views use one real-world scale, even if captions wrap to
    // different heights on the narrow layout. Fit the rotated car.
    const along=Math.abs(Math.cos(yaw)),across=Math.abs(Math.sin(yaw));
    const span=Math.min(4.79,4.35*across+1.94*along);
    const rise=1.43*Math.cos(pitch)+Math.min(4.79,4.35*along+1.94*across)*Math.abs(Math.sin(pitch));
    const fit=Math.min(...rects.map(r=>Math.min(.89*r.width/span,.85*r.height/rise)));
    pixels=Math.max(1,fit*state.zoom);
    targets.forEach(({shell,paints},i)=>{
      for(const mat of paints)mat.color.set(state.color);
      const r=rects[i];
      const X=Math.round(r.left-stageBox.left),Y=Math.round(stageBox.bottom-r.bottom);
      const W=Math.round(r.width),H=Math.round(r.height);
      renderer.setViewport(X,Y,W,H);
      renderer.setScissor(X,Y,W,H);
      cam.left=-W/(2*pixels)+state.panX;
      cam.right=W/(2*pixels)+state.panX;
      cam.bottom=-H/(2*pixels)+state.panY;
      cam.top=H/(2*pixels)+state.panY;
      cam.updateProjectionMatrix();
      shell.visible=true;
      renderer.render(scene,cam);
      shell.visible=false;
    });
    renderer.setScissorTest(false);
  }
  function redraw(){
    if(!frame)frame=requestAnimationFrame(draw);
  }
  function pressed(selector,match){
    document.querySelectorAll(selector).forEach(b=>b.setAttribute('aria-pressed',String(match(b))));
  }
  function setColor(color){
    state.color=color;
    pressed('[data-paint]',b=>b.dataset.paint===color);
    redraw();
  }
  function sourceLabel(){
    el('credit').replaceChildren();
    const saved=cars[state.car][ref.value];
    el('license').hidden=!!saved;
    if(saved){
      const version=ref.value==='prior'?'标定前的精细车壳':'最初的四门车壳';
      el('credit').textContent=version+' · '+saved.count.toLocaleString('en-US')+' 三角面';
    }else{
      const link=document.createElement('a');
      [link.textContent,link.href]=authors[ref.value];
      link.rel='noopener';
      link.target='_blank';
      el('credit').append(link);
    }
    canvas.setAttribute('aria-label',state.solo?el('name').textContent:
      ref.selectedOptions[0].textContent+' 与 '+el('name').textContent+' 同机位对照');
    redraw();
  }
  function setCar(id){
    const {current,colors}=cars[id];
    const [code,name,reference]=labels[id];
    state.car=id;
    el('name').textContent=name;
    el('code').textContent='02　实装　/　'+code;
    el('count').textContent=current.count.toLocaleString('en-US');
    for(const key of ['prior','initial'])ref.querySelector('[value='+key+']').disabled=!cars[id][key];
    if(!cars[id][ref.value])ref.value=reference;
    pressed('[data-car]',b=>b.dataset.car===id);
    el('colors').replaceChildren(...colors.map(({hex,name})=>{
      const b=document.createElement('button');
      b.setAttribute('aria-label',name.zh);
      b.title=name.zh;
      b.style.setProperty('--coat',hex);
      b.dataset.paint=hex;
      b.onclick=()=>setColor(hex);
      return b;
    }));
    setColor((colors.find(c=>c.press)??colors[0]).hex);
    sourceLabel();
  }
  function fit(){
    state.zoom=1;
    state.panX=state.panY=0;
    redraw();
  }
  function view(name){
    state.angle=name;
    [state.yaw,state.pitch]=angles[name];
    pressed('[data-view]',b=>b.dataset.view===name);
    fit();
  }
  function zoom(factor){
    state.zoom=clamp(state.zoom*factor,.6,4);
    redraw();
  }
  function rotate(dx,dy){
    state.yaw-=dx*.32;
    state.pitch=clamp(state.pitch+dy*.26,-18,90);
    if(state.angle){
      state.angle=null;
      pressed('[data-view]',()=>false);
    }
    redraw();
  }
  function pan(dx,dy){
    state.panX=clamp(state.panX-dx/pixels,-2.35,2.35);
    state.panY=clamp(state.panY+dy/pixels,-2.2,2.2);
    redraw();
  }

  for(const b of document.querySelectorAll('[data-car]'))b.onclick=()=>setCar(b.dataset.car);
  for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>view(b.dataset.view);
  ref.onchange=sourceLabel;
  for(const name of ['wire','solo'])el(name).onclick=()=>{
    state[name]=!state[name];
    el(name).setAttribute('aria-pressed',String(state[name]));
    stage.classList.toggle('solo',state.solo);
    sourceLabel();
  };
  el('in').onclick=()=>zoom(1.2);
  el('out').onclick=()=>zoom(1/1.2);
  el('home').onclick=fit;

  // Both viewports control the same camera. A pinch can start on
  // either side of the divider.
  const pointers=new Map();
  function gesture(){
    const [a,b]=pointers.values();
    if(!b)return a;
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)};
  }
  const point=e=>({x:e.clientX,y:e.clientY});
  for(const panel of document.querySelectorAll('.viewport')){
    panel.onpointerdown=e=>{
      if(pointers.size>=2)return;
      panel.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId,point(e));
    };
    panel.onpointermove=e=>{
      if(!pointers.has(e.pointerId))return;
      const a=gesture();
      pointers.set(e.pointerId,point(e));
      const b=gesture();
      if(a.d&&b.d)zoom(b.d/a.d);
      const move=pointers.size===2||e.shiftKey||(e.buttons&6)?pan:rotate;
      move(b.x-a.x,b.y-a.y);
    };
    panel.onlostpointercapture=panel.onpointerup=panel.onpointercancel=e=>pointers.delete(e.pointerId);
    panel.oncontextmenu=e=>e.preventDefault();
    panel.ondblclick=fit;
    panel.addEventListener('wheel',e=>{
      e.preventDefault();
      const step=e.deltaMode?16:1;
      zoom(Math.exp(clamp(-e.deltaY*step*.0015,-.5,.5)));
    },{passive:false});
  }
  const keys={
    ArrowLeft:()=>rotate(-25,0),ArrowRight:()=>rotate(25,0),
    ArrowUp:()=>rotate(0,25),ArrowDown:()=>rotate(0,-25),
    '+':()=>zoom(1.2),'=':()=>zoom(1.2),'-':()=>zoom(1/1.2),'0':fit
  };
  window.addEventListener('keydown',e=>{
    if(e.target===ref||e.metaKey||e.altKey||e.ctrlKey||!Object.hasOwn(keys,e.key))return;
    e.preventDefault();
    keys[e.key]();
  });
  const observer=new ResizeObserver(redraw);
  for(const node of [stage,el('left'),el('right')])observer.observe(node);
  setCar('gc8sti');
  cancelAnimationFrame(frame);
  draw();
  el('message').hidden=true;
}

unpack().then(start).catch(error=>{
  console.error(error);
  el('message').setAttribute('role','alert');
  el('message').textContent='无法打开车身对照，请使用支持 WebGL 2 和 gzip 解压的新版浏览器。';
});
