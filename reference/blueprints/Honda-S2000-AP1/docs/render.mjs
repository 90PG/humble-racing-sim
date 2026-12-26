// From the repository root: node <this script> <output-dir> [candidate-mesh].
// Review both revisions with game materials. Requires esbuild and Playwright.
import {execFileSync} from 'node:child_process';
import {writeFileSync,readFileSync,mkdirSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve,join} from 'node:path';

const require=createRequire(resolve('package.json'));
const {build}=require('esbuild');
const {chromium}=require('playwright');
const root=resolve(process.argv[2]);
const modulePath='src/js/simulation/vehicle-dynamics/s2000-mesh.mjs';
const calibration=JSON.parse(readFileSync(new URL('./calibration.json',import.meta.url),'utf8'));
const source=execFileSync('git',['show',calibration.baseline+':'+modulePath],{encoding:'utf8'});
// Baseline is the previous committed JSON literal. No second asset in the game.
const before=JSON.parse(source.slice(source.indexOf('{'),source.lastIndexOf('}')+1));
const candidate=resolve(process.argv[3]??modulePath);
const plugins=[{name:'ap1-candidate',setup(builder){
  builder.onResolve({filter:/\/s2000-mesh\.mjs$/},()=>({path:candidate}));
}}];
const bundle=(await build({plugins,stdin:{contents:`
export * from "./src/js/application/runtime.mjs";
export * from "./src/js/presentation/three-renderer/three-context.mjs";
export * from "./src/js/presentation/three-renderer/car-object.mjs";`,resolveDir:process.cwd()},
  bundle:true,write:false,globalName:'api',logLevel:'error'})).outputFiles[0].text;
mkdirSync(root,{recursive:true});
const browser=await chromium.launch(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{} );
try{
  const tab=await browser.newPage();
  await tab.addScriptTag({path:resolve('src/vendor/three.js')});
  await tab.addScriptTag({content:bundle});
  const result=await tab.evaluate(({before,calibration,motion})=>{
    const {GameContext,CAR_SHAPES,CAR_ORDER,bindThree,createCarObject}=window.api;
    const T=window.THREE;
    bindThree(T);
    const game=new GameContext();
    game.scene=new T.Scene();
    const {CAR_SPECS,resetPowertrain,applySpec}=game.simulation;
    applySpec('s2000');
    const {makeCar}=createCarObject({game,settings:game.settings,CAR_ORDER,CAR_SPECS,resetPowertrain,applySpec,
      carColorOf:(id,part)=>part==='rim'?CAR_SHAPES[id].rimColor:CAR_SPECS[id].paintColor,
      contactShadow:()=>new T.Texture()});
    const ren=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
    const scene=new T.Scene();
    scene.add(new T.HemisphereLight(0xeaf4ff,0xa49d90,1.16));
    const sun=new T.DirectionalLight(0xfff6ea,1.7);
    scene.add(sun);
    for(const [x,y,z,k] of [[2,4,-5,.9],[-4,3,2,.65]]){
      const l=new T.DirectionalLight(0xfff6ea,k);l.position.set(x,y,z);scene.add(l);
    }
    const files={};
    const {mesh:current,trimChart}=CAR_SHAPES.s2000;
    for(const [i,prefix] of ['before','after'].entries()){
      CAR_SHAPES.s2000.mesh=i?current:before;
      CAR_SHAPES.s2000.trimChart=i?trimChart:undefined;
      const m=makeCar('s2000',true).models.s2000;
      m.driver.group.visible=false;
      scene.add(m.shell,m.wheelsGroup);
      sun.position.set(5,7,4);
      const collect={};
      // Read back assembled positions, triangles and materials. Skip the driver.
      for(const child of m.shell.children){
        if(child===m.driver.group)continue;
        child.traverse(n=>{
          if(!n.isMesh)return;
          n.updateWorldMatrix(true,false);
          const g=n.geometry,p=g.attributes.position;
          const xyz=Array.from({length:(g.index??p).count},(_,i)=>new T.Vector3()
            .fromBufferAttribute(p,g.index?g.index.getX(i):i).applyMatrix4(n.matrixWorld)
            .toArray().map(x=>Math.round(x*1e6)/1000)).flat();
          const key=Object.keys(CAR_SHAPES.s2000.mesh).find(k=>{
            const mesh=CAR_SHAPES.s2000.mesh;
            return k!=='xyz'&&mesh[k].length*3===xyz.length&&
              xyz.every((v,j)=>Math.abs(v-mesh.xyz[3*mesh[k][Math.floor(j/3)]+j%3])<.0011);
          });
          if(!key||collect[key])throw new Error('Unexpected shell node '+n.name+' '+xyz.length/9);
          collect[key]=xyz;
        });
      }
      files[prefix]=collect;
      function view(name,yaw,pitch,W,H,scale,cx,ground,d=0){
        const a=yaw*Math.PI/180,b=pitch*Math.PI/180;
        const cam=d?new T.PerspectiveCamera(360/Math.PI*Math.atan(H/2/scale/d),W/H,.01,100)
          :new T.OrthographicCamera(-cx/scale,(W-cx)/scale,ground/scale,(ground-H)/scale,.01,100);
        const target=new T.Vector3(0,d ? .6 : 0,0);
        cam.position.set(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)).multiplyScalar(d||10).add(target);
        if(pitch===90)cam.up.set(-1,0,0);
        if(d)cam.setViewOffset(W,H,W/2-cx,H/2-ground,W,H);
        cam.lookAt(target);
        ren.setSize(W*2,H*2);
        ren.render(scene,cam);
        files[prefix+'-'+name]=ren.domElement.toDataURL().split(',')[1];
      }
      m.paint.color.setHex(0xc03329);
      view('front3',45,14,840,410,165,410,310);
      view('rear3',137,13,840,410,165,430,310);
      for(const [name,[w,h,cx,g,px,mm]] of Object.entries(calibration.views)){
        const [yaw,pitch]={side:[90,0],front:[0,0],rear:[180,0],top:[90,90]}[name];
        view(name,yaw,pitch,w,h,px*1000/mm,cx,g);
      }
      m.paint.color.setHex(0xbcc4cc);
      for(const [key,[yaw,pitch,d,scale,u,v]] of Object.entries(calibration.camera)){
        view(key[0],yaw,pitch,640,480,scale,u,v,d/1000);
      }
      for(const yaw of [0,35,75,105,145,180,-35,-145]){
        sun.position.set(-4,3,-2);
        view('light'+yaw,yaw,7,700,300,140,336,222);
      }
      // Hold the camera and paint fixed and move just the main light.
      for(const yaw of [45,137]){
        for(const [j,pos] of [[-5,3,1],[1,5,5],[4,3,-4]].entries()){
          sun.position.set(...pos);
          view('sweep'+yaw+'-'+j,yaw,14,840,410,165,420,310);
        }
      }
      if(i){
        m.paint.color.setHex(0xc03329);
        m.roof.color.setHex(0xc03329);
        sun.position.set(5,7,4);
        files.roofs={};
        function pose(label,model=m){
          let count=0;
          model.shell.traverseVisible(node=>{
            if(node.isMesh)count+=(node.geometry.index??node.geometry.attributes.position).count/3;
          });
          files.roofs[label]=count;
          view(label+'-front',44,14,820,385,163,392,298);
          view(label+'-back',137,15,820,385,163,423,298);
          if(model!==m)return;
          view(label+'-side',90,0,455,195,100,222.5,171.5);
          view(label+'-rear',180,3,440,333,197,220,305);
          view(label+'-roof',90,90,455,220,100,222.5,107.5);
          view(label+'-edge',78,9,700,313,297,203,504);
        }
        function detailView(name,yaw,pitch,scale,[x,y,z]){
          const a=yaw*Math.PI/180,b=pitch*Math.PI/180;
          const u=x*Math.cos(a)-z*Math.sin(a);
          const v=y*Math.cos(b)-Math.sin(b)*(x*Math.sin(a)+z*Math.cos(a));
          view(name,yaw,pitch,800,400,scale,400-scale*u,200+scale*v);
        }
        const top=m.shell.softTop;
        pose('open');
        detailView('exhaust-rear',180,0,411,[0,.494,-2]);
        detailView('exhaust-side',126,8,913,[.454,.362,-1.995]);
        top.toggle();top.settle();
        pose('cloth');
        // Keep the rear three-quarter camera from the full-car plate.
        // Inspect the same cloth strips in neutral light and with edges.
        detailView('cloth-corner',137,15,460,[.08,1.088,-.886]);
        const panels=['AP1 shell','AP1 canvas quarters'].map(name=>top.group.getObjectByName(name));
        const cloth=panels[0].material,neutral=cloth.clone();
        neutral.color.setHex(0x909799);
        for(const part of panels)part.material=neutral;
        sun.position.set(4,3,-5);
        const closeup=name=>detailView('cloth-'+name,123,13,813,[.462,1.105,-.988]);
        closeup('facets');
        neutral.polygonOffset=true;
        neutral.polygonOffsetFactor=neutral.polygonOffsetUnits=1;
        const ink=new T.LineBasicMaterial({color:0x103544});
        const wires=panels.map(part=>{
          const wire=new T.LineSegments(new T.WireframeGeometry(part.geometry),ink);
          part.add(wire);
          return wire;
        });
        closeup('wire');
        for(const wire of wires){
          wire.parent.material=cloth;
          wire.removeFromParent();
          wire.geometry.dispose();
        }
        ink.dispose();
        neutral.dispose();
        sun.position.set(5,7,4);
        top.toggle();
        const fps=motion?24:4,frames=6*fps;
        const frame=j=>{
          m.driver.group.visible=true;
          view('frame'+String(j).padStart(3,'0'),107,9,640,314,128,326,266);
          m.driver.group.visible=false;
        };
        for(let j=0;j<=frames;j++){
          if(j)top.update(6/frames);
          if(j%(fps/4)===0){
            const key='step'+Math.round(j*24/frames);
            view(key,90,0,483,262,215,120,426);
            view(key+'-rear',125,11,604,360,216,171,449);
          }
          if(motion)frame(j);
        }
        if(motion){
          top.toggle();
          for(let j=1;j<=frames;j++){
            top.update(1/fps);
            frame(frames+j);
          }
        }
        m.shell.fitHardtop(true);
        pose('dht');
        // Same field of view at both ends of the rear window. Include
        // silver paint at grazing incidence to check for false creases.
        for(const yaw of [78,90,126,115]){
          const a=yaw*Math.PI/180,b=(yaw===90?0:yaw===115?20:9)*Math.PI/180;
          const x=.516*Math.cos(a)+1.107*Math.sin(a);
          const y=1.073*Math.cos(b)-Math.sin(b)*(.516*Math.sin(a)-1.107*Math.cos(a));
          if(yaw===115){
            m.paint.color.setHex(0xc8d1d9);
            m.roof.color.setHex(0xc8d1d9);
            sun.position.set(-4,2,-5);
          }
          view('dht-corner'+yaw,yaw,b*180/Math.PI,745,389,825,372-825*x,195+825*y);
        }
        // Genuine Honda hardtops photographed by HMR. A tilted camera
        // with a centred principal point accounts for the short lenses.
        sun.position.set(4,6,-3);
        for(const [id,[w,h,yaw,pitch,roll,mm,f,u,v]] of Object.entries(calibration.roofPhotos)){
          const a=yaw*Math.PI/180,b=pitch*Math.PI/180,d=mm/1000;
          const cam=new T.PerspectiveCamera(360/Math.PI*Math.atan(h/2/f),w/h,.02,100);
          cam.position.set(d*Math.sin(a)*Math.cos(b),.6+d*Math.sin(b),d*Math.cos(a)*Math.cos(b));
          cam.lookAt(0,.6,0);
          cam.rotateZ(roll*Math.PI/180);
          cam.translateX((w/2-u)*d/f);
          cam.translateY((v-h/2)*d/f);
          ren.setSize(w*2,h*2);
          ren.render(scene,cam);
          files['dht-'+id]=ren.domElement.toDataURL().split(',')[1];
          // The seal and glass together give the perimeter of the
          // rear opening. Keep only the near side in each photograph.
          const outline=[];
          for(const part of ['glazing seal','rear glass']){
            const g=m.shell.dht.getObjectByName('AP1 DHT '+part).geometry,p=g.attributes.position;
            for(let i=0;i<(g.index??p).count;i++){
              const point=new T.Vector3().fromBufferAttribute(p,g.index?g.index.getX(i):i);
              const x=point.x*Math.sign(yaw);
              point.project(cam);
              outline.push([(1+point.x)*w/2,(1-point.y)*h/2,x]);
            }
          }
          files['dht-'+id+'-outline']=outline;
        }
        m.shell.fitHardtop(false);
        scene.remove(m.shell,m.wheelsGroup);
        // Use the actual NC soft-top family for a like-for-like comparison.
        sun.position.set(5,7,4);
        for(const id of ['nc1','nc2','nc']){
          const other=makeCar(id,true).models[id];
          other.driver.group.visible=false;
          other.paint.color.setHex(0xc03329);
          other.roof.color.setHex(0xc03329);
          scene.add(other.shell,other.wheelsGroup);
          pose(id+'-open',other);
          other.shell.softTop.toggle();
          other.shell.softTop.settle();
          pose(id+'-cloth',other);
          other.shell.fitHardtop(true);
          pose(id+'-dht',other);
          scene.remove(other.shell,other.wheelsGroup);
        }
      }
      scene.remove(m.shell,m.wheelsGroup);
    }
    return files;
  },{before,calibration,motion:process.env.AP1_MOTION==='1'});
  for(const [k,v] of Object.entries(result)){
    if(typeof v==='string')writeFileSync(join(root,k+'.png'),Buffer.from(v,'base64'));
    else writeFileSync(join(root,k+'.json'),JSON.stringify(v));
  }
}finally{await browser.close()}
