import {letterDoors} from '../../../../src/js/presentation/three-renderer/nd-equipment.mjs';
import {bindThree} from '../../../../src/js/presentation/three-renderer/three-context.mjs';
import {ndSoftTop} from '../../../../src/js/presentation/three-renderer/nd-soft-top.mjs';
import {ndRFTop} from '../../../../src/js/presentation/three-renderer/nd-rf-top.mjs';

const T=window.THREE,$=q=>document.querySelector(q),all=q=>[...document.querySelectorAll(q)];
bindThree(T);
async function init(){
  const bytes=Uint8Array.from(atob($('#data').textContent),s=>s.charCodeAt(0));
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  const {cars,library}=await new Response(stream).json();
  const canvas=$('canvas'),stage=$('#stage'),slider=$('#progress'),play=$('#play');
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,65);
  const white=0xffffff;
  const shadow=document.createElement('canvas');
  shadow.width=512;shadow.height=512;
  const ctx=shadow.getContext('2d');
  const gradient=ctx.createRadialGradient(256,256,0,256,256,256);
  for(const [x,alpha] of [[0,.8],[.56,.6],[.74,.33],[.96,.01],[1,0]]){
    gradient.addColorStop(x,'rgba(19,28,35,'+alpha+')');
  }
  ctx.fillStyle=gradient;
  ctx.fillRect(0,0,512,512);
  const shadeMap=new T.CanvasTexture(shadow);
  // A white overhead strip and two dark walls give the glazing a reflection
  // even when the document is opened offline.
  const studio=new T.Scene();
  studio.background=new T.Color(0x888e97);
  for(const [angle,y,w,h,color] of [[.4,5,12,3,0xffffff],[1.9,1,17,4,0x3b434c],
    [3.4,4,18,3,0xffffff],[4.6,2.4,14,3,0xb7c4ce],[5.3,-1,14,2,0x373f45]]){
    const box=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color,side:T.DoubleSide}));
    box.position.set(7*Math.sin(angle),y,7*Math.cos(angle));
    box.lookAt(0,0,0);
    studio.add(box);
  }
  const pmrem=new T.PMREMGenerator(renderer),env=pmrem.fromScene(studio,.03).texture;
  const scene=new T.Scene();
  scene.environment=env;
  scene.environmentIntensity=.56;
  scene.add(new T.HemisphereLight(0xfffcf9,0xb2c1cf,1.4));
  for(const [x,y,z,power,color] of [[3,5,-4,1.86,0xfff4ef],[-4,2,1,1.14,0xe2edff],[1,4,4,1.26,0xffffff]]){
    const light=new T.DirectionalLight(color,power);
    light.position.set(x,y,z);
    scene.add(light);
  }
  const parts=library.map(item=>{
    if(!item.xyz)return new T.MeshStandardMaterial(item);
    const geo=new T.BufferGeometry();
    for(const [k,a] of [['position',item.xyz],['normal',item.n],['color',item.rgb]]){
      if(a)geo.setAttribute(k,new T.Float32BufferAttribute(a,3));
    }
    if(item.i)geo.setIndex(item.i);
    return geo;
  });
  const models=new Map();
  function vehicle(id){
    if(models.has(id))return models.get(id);
    const {rf,items,lift,color,cloth}=cars[id];
    const root=new T.Group(),cabin=new T.Group(),driver=new T.Group();
    cabin.position.y=lift;
    scene.add(root);
    root.add(cabin,driver);
    const paint=new T.MeshStandardMaterial({color,roughness:.37,metalness:.32});
    const roof=paint.clone();
    roof.color.setHex(cloth);
    const glass=new T.MeshStandardMaterial({color:0x34495b,roughness:.19,metalness:.52,
      transparent:true,depthWrite:false,opacity:.53,side:T.DoubleSide});
    const tail=new T.MeshStandardMaterial({color:0xe32032,emissive:0xe32032,emissiveIntensity:.25});
    const slot={paint,roof,glass,tail};
    for(const [g,m,mat,isDriver,detail] of items){
      const mesh=new T.Mesh(parts[g],slot[m]??parts[m]);
      if(detail==='doorMark')letterDoors(mesh);
      mesh.matrixAutoUpdate=false;
      mesh.matrix.fromArray(mat);
      (isDriver?driver:root).add(mesh);
    }
    const top=rf?ndRFTop(cabin,glass,paint,roof):ndSoftTop(cabin,glass,roof);
    if(!rf){top.toggle();top.settle()}
    const floor=new T.Group();
    root.add(floor);
    function shade(x,z,width,depth,opacity){
      const mesh=new T.Mesh(new T.PlaneGeometry(width,depth),
        new T.MeshBasicMaterial({map:shadeMap,opacity,transparent:true,depthWrite:false}));
      mesh.rotation.x=-Math.PI/2;
      mesh.position.set(x,-.005,z);
      mesh.renderOrder=-1;
      floor.add(mesh);
    }
    shade(0,0,2.83,5.8,.46);
    shade(0,0,2.38,4.8,.31);
    for(const x of [-.75,.75])for(const z of [-1.155,1.155])shade(x,z,.62,.93,.83);
    let current=0,forward=true;
    function seek(t){
      if(t===current)return;
      const towardsOpen=t>current;
      // On direction changes start the other stroke from its latched end.
      if(towardsOpen!==forward){
        top.settle();
        current=top.closed?0:1;
        forward=towardsOpen;
      }
      if(t!==current){
        if(!top.moving)top.toggle();
        top.update(Math.abs(t-current)*(rf?13:forward?2.4:2.8));
      }
      current=t;
    }
    const model={root,driver,rf,seek,paint,roof,color,floor};
    models.set(id,model);
    return model;
  }
  let mode='both',time=0,playing=false,opening=true,last=0,factory=false,wire=false;
  const views={front:[38,16,1,0],rear:[126,14,1,0],side:[90,0,1,0],back:[180,3,1.28,0],above:[90,89.99,1,0],
    detail:[114,14,1.72,-.675],deck:[164,27,2.58,-1.32],pipes:[197,3,4,-1.91,-.286,.285]};
  let [yaw,pitch,zoom,z,x,y]=views.rear;
  const readouts=all('article').map(el=>({el,pick:el.querySelector('select'),
    desc:el.querySelector('.reading span'),clock:el.querySelector('.reading b')}));
  const duration=rf=>rf?13:opening?2.4:2.8;
  let lastWidth,lastHeight,animation;
  function draw(){
    const rect=stage.getBoundingClientRect(),w=rect.width,h=rect.height;
    if(!w||!h)return;
    if(w!==lastWidth||h!==lastHeight){
      renderer.setSize(w,h,false);
      lastWidth=w;
      lastHeight=h;
    }
    renderer.setScissorTest(true);
    stage.classList.toggle('closeup',zoom>1.22);
    slider.value=Math.round(time*1000);
    play.textContent=playing?'Ⅱ 暂停':opening?'▶ 开篷':'▶ 关篷';
    for(const {el,pick,desc,clock} of readouts){
      if(el.hidden)continue;
      const {root,driver,rf,seek,paint,roof,color,floor}=vehicle(pick.value);
      const sec=time*13;
      desc.textContent=time<=0?'闭篷':time>=1?'全开':rf?
        sec<.45||sec>12.5?'侧窗升降':sec<2.9?'后拱抬升段':sec<9.2?'顶板与后窗联动':'后拱回落段':
        time<.18?'侧窗升降':'顶架折叠段';
      const percent=time===1?100:Math.floor(100*time+1e-8);
      clock.textContent=percent+'%  ·  '+(rf?'单程 13 秒':'开 2.4 秒 · 关 2.8 秒');
      for(const m of models.values())m.root.visible=false;
      root.visible=true;
      driver.visible=$('#driver').checked;
      paint.color.setHex(factory?color:rf?0xc71c32:0x99a3a9);
      if(rf)roof.color.copy(paint.color);
      seek(time);
      floor.visible=!wire;
      root.traverseVisible(o=>{if(o.isMesh&&o.parent!==floor)o.material.wireframe=wire});
      const view=el.getBoundingClientRect(),ar=view.width/view.height;
      renderer.setScissor(view.left-rect.left,rect.bottom-view.bottom,view.width,view.height);
      renderer.setViewport(view.left-rect.left,rect.bottom-view.bottom,view.width,view.height);
      const wide=Math.max(4.78,2.88*ar)/zoom;
      camera.left=-wide/2;camera.right=wide/2;
      camera.top=wide/(2*ar);camera.bottom=-camera.top;
      camera.updateProjectionMatrix();
      const a=yaw*Math.PI/180,b=pitch*Math.PI/180;
      const target=new T.Vector3(x??0,y??(z?1.02:.66),z||-.045);
      camera.position.set(9*Math.sin(a)*Math.cos(b),9*Math.sin(b),9*Math.cos(a)*Math.cos(b)).add(target);
      camera.lookAt(target);
      renderer.render(scene,camera);
    }
  }
  function select(group,selected){
    for(const button of all(group))button.setAttribute('aria-pressed',String(button===selected));
  }
  function seek(t){
    playing=false;
    cancelAnimationFrame(animation);
    time=t;
    if(t===0||t===1)opening=!t;
    draw();
  }
  function tick(now){
    if(!playing)return;
    const dt=Math.max(0,Math.min(.25,(now-last)/1000));
    last=now;
    time=Math.max(0,Math.min(1,time+(opening?1:-1)*dt/duration(mode!=='soft')));
    if(opening?time===1:time===0){seek(time);return}
    draw();
    animation=requestAnimationFrame(tick);
  }
  play.onclick=()=>{
    playing=!playing;
    cancelAnimationFrame(animation);
    last=performance.now();
    if(playing)animation=requestAnimationFrame(tick);
    draw();
  };
  slider.oninput=()=>seek(slider.valueAsNumber/1000);
  for(const btn of all('[data-time]'))btn.onclick=()=>seek(Number(btn.dataset.time));
  for(const btn of all('[data-mode]'))btn.onclick=()=>{
    mode=btn.dataset.mode;
    select('[data-mode]',btn);
    for(const {el} of readouts)el.hidden=mode!=='both'&&el.id!==mode;
    stage.classList.toggle('single',mode!=='both');
    draw();
  };
  for(const btn of all('[data-view]'))btn.onclick=()=>{
    [yaw,pitch,zoom,z,x,y]=views[btn.dataset.view];
    select('[data-view]',btn);
    draw();
  };
  $('#colors').onclick=e=>{e.currentTarget.setAttribute('aria-pressed',String(factory=!factory));draw()};
  $('#lines').onclick=e=>{e.currentTarget.setAttribute('aria-pressed',String(wire=!wire));draw()};
  for(const el of all('select,#driver'))el.onchange=draw;
  let drag;
  canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY,yaw,pitch];canvas.setPointerCapture(e.pointerId)};
  canvas.onpointermove=e=>{
    if(!drag)return;
    const [x,y,a,b]=drag;
    yaw=a-(e.clientX-x)*.36;
    pitch=Math.min(89.99,Math.max(-10,b+(e.clientY-y)*.32));
    select('[data-view]',null);
    draw();
  };
  canvas.onlostpointercapture=()=>{drag=null};
  canvas.onwheel=e=>{
    e.preventDefault();
    zoom=Math.min(4,Math.max(.7,zoom*Math.exp(-.001*e.deltaY)));
    draw();
  };
  document.addEventListener('keydown',e=>{
    if(e.code==='Space'&&!['SELECT','BUTTON','INPUT'].includes(e.target.tagName)){
      e.preventDefault();play.click();
    }
  });
  new ResizeObserver(draw).observe(stage);
  draw();
  $('#issue').hidden=true;
}
init().catch(error=>{
  $('#issue').textContent='未能启动预览，请使用支持 WebGL 2 的浏览器。';
  console.error(error);
});
