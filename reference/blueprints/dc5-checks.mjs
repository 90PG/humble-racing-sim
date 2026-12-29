// Run with <export directory> --raw to inspect Blender before integration,
// then again without --raw to measure the assembled player model and wheels.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

export {checkIntegra as checkDC5,checkIntegra as checkBody};
export async function checkIntegra(id,base,config){
  const [out,mode,priorPath,option,snapshotPath]=process.argv.slice(2),raw=mode==='--raw';
  const here=fileURLToPath(base),src=join(here,'../../../src');
  const three=join(src,'vendor/three.js');
  const T=new Function('window',readFileSync(three,'utf8')+';return window.THREE')({});
  const group=new T.Group();
  const ids={};
  const comparisons={},paints={};
  const triangles=mode==='--snapshot'?null:JSON.parse(readFileSync(join(out,id+'-mesh.json')));
  const folder=join(out,'checks');
  mkdirSync(folder,{recursive:true});
  if(raw){
    const colors={paint:0xfbf5df,frame:0xfbf5df,roof:0xfbf5df,housing:0xfbf5df,glass:0x34495b,
      trim:0x212832,head:0xffffff,fog:0xffffff,tail:0xe32032,mirror:0x667785,grille:0x0b1016,accent:0x212832,red:0xce2333,metal:0x939ea5,chrome:0xedf1f5,wing:0xfbf5df};
    const shell=new T.Group();
    for(const [key,faces] of Object.entries(triangles)){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(faces.flat(2).map(n=>n/1000),3));
      geo.computeVertexNormals();
      const mat=new T.MeshStandardMaterial({color:colors[key],roughness:.55});
      if(key==='frame'&&config.blackPillars)mat.color.set(colors.trim);
      else ids[key]=mat.uuid;
      shell.add(new T.Mesh(geo,mat));
    }
    group.add(shell);
  }else{
    const {GameContext,CAR_SHAPES,CAR_ORDER}=await import('../../src/js/application/runtime.mjs');
    const {bindThree}=await import('../../src/js/presentation/three-renderer/three-context.mjs');
    const {createCarObject}=await import('../../src/js/presentation/three-renderer/car-object.mjs');
    bindThree(T);
    const game=new GameContext();
    game.scene=new T.Scene();
    const {CAR_SPECS,resetPowertrain,rimDesigns,wheelFace,applySpec}=game.simulation;
    const {makeCar}=createCarObject({
      game,settings:game.settings,CAR_ORDER,CAR_SPECS,resetPowertrain,
      carColorOf:(key,part)=>part==='rim'?(rimDesigns[wheelFace(CAR_SPECS[key],0)].color??CAR_SHAPES[key].rimColor):CAR_SPECS[key].paintColor,
      contactShadow:()=>new T.Texture()
    });
    applySpec(id);
    const {shell,wheelsGroup,paint,roof,rim}=makeCar(id,true).models[id];
    Object.assign(ids,{paint:paint.uuid,roof:roof.uuid,rim:rim.uuid});
    group.add(shell.clone(),wheelsGroup.clone());
    group.updateMatrixWorld(true);
    if(mode==='--snapshot'){
      // Archive the old *assembled* geometry outside the game before a revision.
      writeFileSync(join(out,id+'-reference.json'),JSON.stringify({model:group.toJSON(),ids}));
      return;
    }
    const remaining=new Set(Object.keys(triangles));
    let delta=0,count=0;
    group.children[0].traverseVisible(node=>{
      if(!node.isMesh)return;
      const p=node.geometry.getAttribute('position');
      const positions=[];
      for(let i=0;i<p.count;i++)positions.push(...new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(node.matrixWorld).multiplyScalar(1000).toArray());
      const matches=[];
      for(const key of remaining){
        const ref=triangles[key].flat(2);
        if(ref.length!==positions.length)continue;
        const diff=Math.max(...ref.map((v,i)=>Math.abs(v-positions[i])));
        if(diff<.001)matches.push({key,diff});
      }
      assert.equal(matches.length,1,'unmatched part '+node.name);
      remaining.delete(matches[0].key);
      count+=p.count/3;
      delta=Math.max(delta,matches[0].diff);
    });
    assert.equal(remaining.size,0,'missing groups '+[...remaining]);
    assert.equal(wheelsGroup.children.length,4);
    for(const {position:{x,y,z}} of wheelsGroup.children){
      assert.ok(Math.abs(Math.abs(z)-CAR_SPECS[id].wheelbase/2)<1e-5);
      assert.ok(Math.abs(Math.abs(x)-CAR_SPECS[id].axleTracks[z>0?0:1]/2)<1e-5);
      assert.ok(Math.abs(y-CAR_SPECS[id].wheelFit.axles[z>0?0:1].radius)<1e-5);
    }
    console.log({count,deltaMm:delta});
    paints.current=CAR_SPECS[id].paintOptions;
    const others=config.compare??({dc5fl:{early:'dc5'},dc5s:{typeR:'dc5fl'}})[id]??{};
    for(const [label,other] of Object.entries(others)){
      applySpec(other);
      const ref=makeCar(other,true).models[other],first=new T.Group();
      first.add(ref.shell.clone(),ref.wheelsGroup.clone());
      first.updateMatrixWorld(true);
      comparisons[label]={model:first.toJSON(),ids:{rim:ref.rim.uuid,paint:ref.paint.uuid,roof:ref.roof.uuid}};
      paints[label]=CAR_SPECS[other].paintOptions;
    }
    if(config.references)Object.assign(comparisons,config.references({T,out,paint}));
    if(mode==='--before'){
      const read=key=>JSON.parse(readFileSync(join(priorPath,key+'-reference.json')));
      comparisons.before=read(id);
      const extra={'--detail-before':'detailBefore','--roof-before':'priorRoof'}[option];
      if(extra)comparisons[extra]=JSON.parse(readFileSync(join(snapshotPath,id+'-reference.json')));
      if(config.revision?.matchPaint){
        for(const {model,ids} of [comparisons.before,comparisons.detailBefore].filter(Boolean)){
          for(const mat of model.materials)if(mat.uuid===ids.paint||mat.uuid===ids.roof)mat.roughness=paint.roughness;
        }
      }
      if(comparisons.early&&existsSync(join(priorPath,'dc5-reference.json')))comparisons.oldEarly=read('dc5');
    }
  }

  const references=['front.png','rear.png','side.png','top.png',
    ...(config.photos??['photos/front-white.jpg','photos/rear-white.jpg'])];
  const images=references.map(file=>'data:image/'+(file.endsWith('jpg')?'jpeg':'png')+';base64,'+
    readFileSync(join(here,file),'base64'));
  group.updateMatrixWorld(true);
  // An assembled --snapshot is pure geometry, usable without a browser install.
  const {chromium}=createRequire(import.meta.url)('playwright');
  const browser=await chromium.launch({executablePath:process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
  try{
    const page=await browser.newPage();
    await page.addScriptTag({path:three});
    await page.evaluate(async({images,models})=>{
      const T=window.THREE;
      const refs=await Promise.all(images.map(async src=>{
        const im=new Image();im.src=src;await im.decode();return im;
      }));
      const canvas=(w,h)=>{
        const c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d');
      };
      const cars={},coats=new Set();
      for(const [key,{model,ids}] of Object.entries(models)){
        const assembly=cars[key]=new T.ObjectLoader().parse(model);
        assembly.traverse(({material:m})=>{
          if(!m)return;
          if([ids.paint,ids.roof,ids.frame,ids.housing,ids.wing].includes(m.uuid))coats.add(m);
          if(ids.rim===m.uuid)m.onBeforeCompile=shader=>{
            shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',
              'diffuseColor.rgb=vColor.rgb*mix(vec3(1.0),diffuseColor.rgb,vColor.a);');
          };
        });
      }
      // Keep the material boundaries and silhouettes of each revision
      // independent. Both use the very same camera and untouched drawing.
      const outlines=new Map();
      function outline(model){
        if(outlines.has(model))return outlines.get(model);
        const mask=cars[model].clone(),tags=new Map();
        mask.visible=true;
        mask.traverse(node=>{
          if(!node.isMesh)return;
          const key=node.material.color.getHex();
          if(!tags.has(key))tags.set(key,new T.MeshBasicMaterial({color:new T.Color((tags.size+1)/64,0,0)}));
          node.material=tags.get(key);
        });
        outlines.set(model,mask);
        return mask;
      }
      const render=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,alpha:true});
      const masks=new T.WebGLRenderer({preserveDrawingBuffer:true,alpha:true});
      masks.outputColorSpace=T.LinearSRGBColorSpace;
      const dir=(yaw,pitch)=>new T.Vector3().setFromSphericalCoords(1,(90-pitch)*Math.PI/180,yaw*Math.PI/180);
      const scene=new T.Scene(),key=new T.DirectionalLight(0xfff7ed,2.04);
      scene.add(...Object.values(cars),new T.HemisphereLight(0xf0f7ff,0xe8dfd1,1.36),key);
      const fill=new T.DirectionalLight(0xe3efff,1.25);
      fill.position.set(-3,3,-4);
      scene.add(fill);
      const shade=canvas(256,256),radial=shade.createRadialGradient(128,128,0,128,128,128);
      radial.addColorStop(0,'#111823aa');radial.addColorStop(.60,'#11182364');radial.addColorStop(1,'#11182300');
      shade.fillStyle=radial;shade.fillRect(0,0,256,256);
      const material=new T.MeshBasicMaterial({map:new T.CanvasTexture(shade.canvas),transparent:true,depthWrite:false});
      const shadow=new T.Group();
      const patches=cars.current.children[1]?.children.map(({position:p})=>[p.x,p.z,.58,.91])??[];
      for(const [x,z,w,h] of [[0,0,2.7,5.45],...patches]){
        const patch=new T.Mesh(new T.PlaneGeometry(w,h),material);
        patch.rotation.x=-Math.PI/2;patch.position.set(x,-.001,z);shadow.add(patch);
      }
      scene.add(shadow);

      const trace=(cam,w,h,model='current')=>{
        masks.setSize(w,h);
        masks.render(outline(model),cam);
        const c=canvas(w,h);
        c.drawImage(masks.domElement,0,0);
        const data=c.getImageData(0,0,w,h),edges=c.createImageData(w,h);
        for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
          const i=4*(y*w+x);
          if([4,-4,w*4,-w*4].some(j=>data.data[i]!==data.data[i+j]))edges.data.set([230,42,46,220],i);
        }
        c.putImageData(edges,0,0);
        return c.canvas;
      };
      window.draw=({views,w,h,n=2,kind,labels,columns,caption})=>{
        const header=labels?53:0;
        const c=canvas(n*w,Math.ceil(views.length/n)*(h+header));
        c.fillStyle='#e7ebef';c.fillRect(0,0,c.canvas.width,c.canvas.height);
        for(const [i,{yaw,pitch,scale,u,v,d,roll=0,crop,ref,aim,sun=34,color=0xfbf5df}] of views.entries()){
          const row=Math.floor(i/n),x=i%n*w,y=row*(h+header)+header;
          if(labels&&x===0){
            c.fillStyle='#132332';c.fillRect(0,y-header,n*w,header);
            c.fillStyle='#fc4a42';c.fillRect(0,y-header,9,header);
            c.fillStyle='#fff';c.font='700 24px system-ui';c.fillText(labels[row],33,y-18);
            c.fillStyle='#c7d1d9';c.font='600 17px system-ui';c.textAlign='right';
            if(columns){
              c.font='600 20px system-ui';
              columns.forEach((label,col)=>c.fillText(label,(col+1)*w-28,y-19));
            }else c.fillText(caption??'HONDA    /    INTEGRA TYPE R     ·     6MT',n*w-28,y-20);
            c.textAlign='left';
          }
          if(kind==='paints'){
            const p=views[i].paint;
            c.fillStyle=i%2?'#eef2f5':'#f5f7fa';
            c.fillRect(x,y,w,h);
            c.textAlign='center';
            if(!p){
              c.fillStyle='#b5c1ca';c.fillRect(x+w/2-11,y+h/2-1,22,2);
              c.textAlign='left';
              continue;
            }
            c.fillStyle=p.hex;c.fillRect(x+20,y+h-39,24,24);
            c.strokeStyle='#26364845';c.strokeRect(x+20.5,y+h-38.5,23,23);
            c.textAlign='left';c.fillStyle='#1d2c37';c.font='600 19px system-ui';
            c.fillText(p.name.zh,x+54,y+h-20);
            c.fillStyle='#435b70';c.font='600 17px monospace';c.textAlign='right';
            c.fillText(p.code,x+w-16,y+h-21);c.textAlign='left';
          }
          const [left,top,width,height]=crop??[0,0,w,h];
          const ratio=Math.min(w/width,h/height),W=Math.round(width*ratio),H=Math.round(height*ratio);
          const X=x+(w-W)/2,Y=y+(h-H)/2;
          const cx=((u??w/2)-left)*ratio,cy=((v??h/2)-top)*ratio,ppm=scale*ratio;
          const centre=aim?new T.Vector3(...aim):ref<4?new T.Vector3():new T.Vector3(0,.69,0);
          let cam;
          if(d){
            cam=new T.PerspectiveCamera(2*Math.atan(height/2/scale/d)*180/Math.PI,width/height,Math.max(.1,d-4),d+4);
            cam.setViewOffset(W,H,W/2-cx,H/2-cy,W,H);
          }else cam=new T.OrthographicCamera(-cx/ppm,(W-cx)/ppm,cy/ppm,-(H-cy)/ppm,.01,40);
          cam.position.copy(centre).addScaledVector(dir(yaw,pitch),d??10);
          if(pitch===90)cam.up.set(-1,0,0);
          cam.lookAt(centre);
          cam.rotateZ(roll*Math.PI/180);
          if(kind==='trace'||kind==='photo'&&i%n===0){
            c.drawImage(refs[ref],left,top,width,height,X,Y,W,H);
            if(kind==='trace'&&!views[i].sourceOnly)c.drawImage(trace(cam,2*W,2*H,views[i].model),X,Y,W,H);
          }else{
            const selected=views[i].model??'current';
            for(const [key,assembly] of Object.entries(cars))assembly.visible=key===selected;
            shadow.visible=pitch>0&&pitch<60;
            coats.forEach(m=>m.color.set(color));
            key.position.copy(dir(sun,48));
            render.setSize(2*W,2*H);
            render.render(scene,cam);
            c.drawImage(render.domElement,X,Y,W,H);
          }
        }
        return c.canvas.toDataURL().split(',')[1];
      };
    },{images,models:{current:{model:group.toJSON(),ids},...comparisons}});
    const save=async(name,opts)=>writeFileSync(join(folder,'model-'+name+'.png'),
      Buffer.from(await page.evaluate(config=>window.draw(config),opts),'base64'));
    const {studio,ends,profiles,blue,launch=0xfbf5df}=config;
    await save('ends',{kind:'trace',w:760,h:560,views:ends});
    await save('profiles',{kind:'trace',n:1,w:1410,h:670,views:profiles});
    await save('views',{w:745,h:375,views:[35,145,-35,-145].map((yaw,i)=>
      ({yaw,pitch:i<2?8:16,scale:config.viewScale??161,sun:yaw-41,color:i<2?launch:blue}))});
    await save('alignment',{kind:'trace',n:1,w:1080,h:580,views:studio});
    await save('photo',{kind:'photo',w:860,h:462,views:studio.flatMap(view=>[view,view])});
    if(config.details)for(const [name,options] of Object.entries(config.details))await save(name,options);
    if(!raw&&config.renderComparisons)await config.renderComparisons({save,comparisons});
    if(config.headOn){
      const direct=config.headOn.map(v=>({...v,crop:[0,0,1280,853]}));
      await save('head-on',{kind:'trace',w:960,h:640,labels:['正后方','正前方'],
        columns:['HMR   /   96 spec.R','实装轮廓'],views:direct.flatMap(v=>[{...v,sourceOnly:true},v])});
    }
    if(config.roof){
      const {roof}=config;
      await save('sunroof',{w:730,h:284,kind:'photo',views:[roof,roof]});
      await save('sunroof-alignment',{w:1000,h:390,kind:'trace',n:1,views:[roof]});
    }
    if(id==='dc5'){
      const rear={...studio[1],crop:[1089,435,620,434]};
      const views=comparisons.before?[rear,{...rear,model:'before'},rear]:[rear,rear];
      const columns=comparisons.before?['Honda   ·   002','调整前','调整后']:['Honda   ·   002','车身模型'];
      await save('rear-photo',{kind:'photo',w:620,h:434,n:views.length,
        labels:['2001    /    TYPE R'],columns,views});
    }
    // One camera and paint per column. Rows vary only by the assembled model.
    const overview=[31,148].map(yaw=>({yaw,pitch:7,scale:160,sun:64,color:0xb63132}));
    const details=[
      {yaw:155,pitch:4,aim:[0,.485,-2.01],scale:362,sun:108,color:0xb63132},
      {yaw:123,pitch:1,aim:[-.09,.42,-1.958],scale:382,sun:87,color:0xb63132}
    ];
    const pair=(model,views)=>[...views.map(v=>({...v,model})),...views];
    if(comparisons.coupe){
      const views=[{yaw:48,pitch:7,scale:152,sun:10},{yaw:134,pitch:9,scale:152,sun:94}];
      await save('bodies',{w:735,h:324,caption:'HONDA    /    INTEGRA TYPE R     ·     '+config.spec+' spec.R     ·     5MT',
        labels:['DC2    /    3-DOOR COUPE','DB8    /    4-DOOR HARDTOP'],
        views:[...views.map(v=>({...v,model:'coupe'})),...views.map(v=>({...v,color:launch}))]});
    }
    if(config.spec){
      await save('bumper',{w:720,h:305,views:[{yaw:19,pitch:4,aim:[0,.49,1.99],scale:350,sun:55,color:blue},
        {yaw:159,pitch:3,aim:[0,.635,-2.02],scale:348,sun:107,color:launch}]});
    }
    if(config.catalog){
      await save('catalog',{kind:'photo',w:760,h:410,views:config.catalog.flatMap(view=>[view,view])});
    }
    if(comparisons.spec96){
      const labels=['96 spec.R    /    15 × 6J    ·    4 × 114.3','98 spec.R    /    16 × 7J    ·    5 × 114.3'];
      const caption='HONDA    /    INTEGRA TYPE R     ·     '+id.toUpperCase();
      const rear=id==='dc2'?2.18:2.3;
      await save('rear-detail',{w:700,h:289,labels,caption,views:pair('spec96',[
        {yaw:79,pitch:3,scale:384,aim:[.805,.341,id==='dc2'?1.285:1.31],sun:66,color:launch},
        {yaw:161,pitch:3,scale:448,aim:[-.08,.493,.05-rear],sun:124,color:launch}
      ])});
    }
    if(comparisons.coupe96){
      const variants=[['coupe96','coupe'],['spec96','current']];
      const views=variants.flatMap(([first,last],i)=>[
        {model:first,yaw:46,pitch:7,sun:18,scale:158,color:i?launch:0xfbf5df},
        {model:last,yaw:-136,pitch:7,sun:-92,scale:158,color:i?launch:0xfbf5df}
      ]);
      await save('variants',{w:750,h:338,views,columns:['96 spec.R    ·    15″    ·    4-STUD','98 spec.R    ·    16″    ·    5-STUD'],
        labels:['DC2    /    3-DOOR COUPE','DB8    /    4-DOOR HARDTOP']});
      await save('wheels',{w:510,h:404,labels:['DC2','DB8'],
        columns:['96 spec.R    ·    15 × 6J    ·    4 × 114.3','98 spec.R    ·    16 × 7J    ·    5 × 114.3'],
        views:variants.flatMap((pair,i)=>pair.map(model=>({
          model,yaw:90,pitch:0,sun:68,scale:590,aim:[.8,.323,i?1.31:1.285],color:i?launch:0xfbf5df
        })))});
    }
    if(comparisons.successor){
      await save('facelift',{w:780,h:351,caption:'HONDA    /    INTEGRA DC5     ·     JDM    /    5MT',
        labels:['iS    /    2001    ·    1170 kg    ·    195/65 R15','TYPE S    /    2004    ·    1200 kg    ·    215/45 R17'],
        views:[...overview,...overview.map(v=>({...v,model:'successor'}))]});
    }
    if(comparisons.jdmR){
      const caption='HONDA    /    INTEGRA TYPE R    ·    DC5    /    2001';
      const labels=['JDM    /    K20A     ·     162 kW     ·     215/45 R17','AU/NZ    /    K20A2     ·     147 kW     ·     205/55 R16'];
      await save('markets',{w:724,h:348,labels,caption,views:pair('jdmR',overview)});
      await save('equipment',{w:644,h:315,labels,caption,views:pair('jdmR',[
        {yaw:79,pitch:4,aim:[.8,.34,1.285],scale:419,sun:49,color:blue},
        {yaw:158,pitch:4,aim:[0,.557,-2.014],scale:348,sun:107,color:blue}
      ])});
      await save('successor',{w:724,h:348,caption:'HONDA    /    INTEGRA DC5    ·    AU/NZ    /    6MT',
        labels:['TYPE R    /    2001    ·    K20A2    ·    147 kW    ·    LSD','TYPE S    /    2005    ·    K20Z1    ·    154 kW'],
        views:['current','aunzS'].flatMap(model=>[-37,144].map(yaw=>({model,yaw,pitch:19,scale:146,sun:yaw-50,color:launch})))});
    }
    if(comparisons.japan){
      // Align whites, blues and metallics by family. The label carries the exact factory code.
      const colours=[['NH0','NH624P'],['R81'],['B92P'],['B507P','B520P','B96P'],['NH623M'],['NH675M','YR534M'],['YR552M'],['G523M']];
      const views=['preR','preAU','postR','preIS','japan','current'].flatMap(model=>{
        const row=colours.map(codes=>{
          const paint=paints[model].find(p=>codes.includes(p.code));
          return {model,paint,yaw:-38,pitch:15,scale:56,aim:[0,.34,0],sun:-66,color:paint?.hex};
        });
        assert.equal(row.filter(v=>v.paint).length,paints[model].length);
        return row;
      });
      await save('paints',{kind:'paints',w:268,h:196,n:colours.length,views,
        caption:'HONDA    /    INTEGRA DC5     ·     原厂车色与漆号     /     游戏效果',
        labels:['TYPE R    /    日规前期    ·    2001    ·    6MT','TYPE R    /    澳新前期    ·    2001    ·    6MT',
          'TYPE R    /    日规后期    ·    2004    ·    6MT',
          'iS    /    日规前期    ·    2001    ·    5MT','TYPE S    /    日规后期    ·    2004    ·    5MT',
         'TYPE S    /    AU/NZ    ·    2005    ·    6MT    /    澳洲色表']});
      const labels=['JDM    /    5MT     ·     118 kW     ·     1200 kg','AU/NZ    /    6MT     ·     154 kW     ·     1230 kg'];
      const caption='HONDA    /    INTEGRA TYPE S    ·    DC5';
      await save('markets',{w:790,h:405,labels,caption,views:pair('japan',[
        {yaw:-38,pitch:24,scale:141,sun:-68,color:launch},
        {yaw:146,pitch:13,scale:159,sun:99,color:blue}
      ])});
    }
    if(comparisons.typeR){
      const labels=['TYPE R    /    6MT     ·     220 PS     ·     1190 kg','TYPE S    /    5MT     ·     160 PS     ·     1200 kg'];
      const caption='HONDA    /    INTEGRA   2004    ·    ABA-DC5';
      await save('trims',{w:698,h:332,labels,caption,views:pair('typeR',overview)});
      await save('rear-detail',{w:720,h:298,labels,caption,views:pair('typeR',[
        {yaw:143,pitch:9,aim:[0,.99,-1.88],scale:389,sun:92,color:0xb8c1c7},
        {...details[0],aim:[-.16,.49,-2.01],scale:408}
      ])});
    }
    if(comparisons.early){
      await save('generations',{w:698,h:332,labels:['2001   /   LA-DC5     ·     1180 kg','2004   /   ABA-DC5     ·     1190 kg'],
        views:pair('early',overview)});
      await save('rear-detail',{w:720,h:256,labels:['2001    /    LA-DC5','2004    /    ABA-DC5'],
        views:pair('early',details)});
    }
    if(comparisons.before&&config.revision){
      const {caption,angles}=config.revision,labels=['调整前','调整后'];
      await save('revision',{w:768,h:365,labels,caption,views:pair('before',angles)});
      await save('ends-revision',{kind:'trace',w:760,h:560,labels,caption,views:pair('before',ends)});
      await save('profiles-revision',{kind:'trace',w:1080,h:517,columns:labels,
        labels:[caption+'   ·   侧视',caption+'   ·   俯视'],
        views:profiles.flatMap(v=>[{...v,model:'before'},v])});
    }else if(comparisons.before&&config.spec){
      const caption=id.slice(0,3).toUpperCase()+'    /    TYPE R    ·    '+config.spec+' spec.R';
      const labels=['调整前','调整后'];
      await save('ends-revision',{kind:'trace',w:760,h:560,labels,caption,views:pair('before',ends)});
      await save('profiles-revision',{kind:'trace',w:1080,h:517,columns:labels,
        labels:[caption+'   ·   侧视',caption+'   ·   俯视'],
        views:profiles.flatMap(v=>[{...v,model:'before'},v])});
      await save('revision',{w:698,h:332,labels,caption,
        views:pair('before',overview.map(v=>({...v,color:launch})))});
      if(comparisons.priorRoof){
        const atBothDates=views=>views.flatMap(v=>[{...v,model:'priorRoof'},v]);
        const height=new T.Box3().setFromObject(group,true).max.y;
        const name=id.slice(0,3).toUpperCase()+'  ·  '+config.spec+' spec.R';
        const columns=['修前','修后'];
        // Keep the original tyres-on-ground view first. A second, explicitly
        // labelled row isolates crown curvature and header depth. Only the
        // origin changes, never the width scale or the underlying image.
        const top=id.startsWith('dc2')?[12.23,20.04]:[15.86,16.11];
        const rows=[],views=[];
        for(const view of [ends[1],ends[0]]){
          const y=top[view.ref],v=y+height*view.scale;
          const title=name+(view.ref===1?'   ·   后视':'   ·   正视');
          const detail={...view,crop:[view.u-81,y-5,162,32]};
          rows.push(title+'   /   地面对齐',title+'   /   顶点对齐，模型上移 '+(view.v-v).toFixed(2)+' px');
          views.push(detail,{...detail,v});
        }
        await save('roof-trace',{kind:'trace',w:891,h:176,columns,labels:rows,views:atBothDates(views)});
        const cabin=(yaw,pitch,scale,z)=>({yaw,pitch,scale,aim:[0,height-.166,z],sun:107,color:0x90a5b2});
        await save('roof-revision',{w:780,h:250,columns,
          labels:['后视','正视','后斜视'].map(label=>name+'    /    '+label),
          views:atBothDates([cabin(180,0,495,0),cabin(0,0,495,0),cabin(138,9,321,-.42)])});
        // The existing whole-car photo registration is kept for both
        // revisions. Select a smaller rectangle in original photo pixels.
        const roofPhotos=[
          {...studio[1],crop:[290,103,752,201]},
          {...studio[0],crop:id==='dc2'?[325,196,1270,340]:[335,103,752,201]}
        ];
        const sources=roofPhotos.map(v=>config.photos[v.ref-4].endsWith('-96.jpg')?'96':'98');
        await save('roof-photo',{kind:'trace',n:3,w:640,h:172,
          labels:['后斜视','前斜视'].map((label,i)=>name+'    /    '+label+'    ·    '+sources[i]+' 实车'),
          columns:['本田原照','修前','修后'],
          views:roofPhotos.flatMap(v=>[{...v,sourceOnly:true},...atBothDates([v])])});
        if(config.headOn){
          const detail=config.headOn.map((v,i)=>({...v,crop:i?[262,70,780,219]:[270,44,780,219]}));
          await save('roof-direct',{kind:'photo',n:3,w:690,h:194,
            labels:[name+'    /    正后方',name+'    /    正前方'],
            columns:['HMR 实车','修前','修后'],
            views:detail.flatMap(v=>[v,...atBothDates([v])])});
        }
      }
    }else if(comparisons.before){
      const year=id==='dc5'?'2001    LA-DC5':'2004    ABA-DC5';
      const name=id==='dc5s'?'TYPE S':'TYPE R';
      const labels=[year+'    /    '+name+'    /    BEFORE',year+'    /    '+name+'    /    AFTER'];
      const columns=['调整前','调整后'];
      const sides=views=>views.flatMap(v=>[{...v,model:'before'},v]);
      await save('hatch',{w:780,h:332,columns,
        labels:[year+'    /    '+name+'   ·   尾门',name+'   ·   后窗下沿'],
        views:sides([
          {yaw:160,pitch:7,aim:[0,.982,-1.93],scale:461,sun:83,color:0xb63132},
          {yaw:180,pitch:10,aim:[0,1.005,-1.92],scale:460,sun:232,color:0xb5bfc8}
        ])});
      if(id==='dc5')await save('bumper',{w:780,h:302,columns,
        labels:['2001    /    TYPE R   ·   后保险杠','LA-DC5   ·   尾灯下沿'],
        views:sides([
          {yaw:132,pitch:4,aim:[.18,.718,-1.96],scale:515,sun:101,color:0xd0d3d5},
          {yaw:-149,pitch:7,aim:[-.275,.724,-2],scale:590,sun:222,color:0xb63132}
        ])});
      await save('revision',{w:698,h:332,labels,views:pair('before',overview)});
      await save('rear-comparison',{w:720,h:256,labels,views:pair('before',details)});
    }
    if(comparisons.oldEarly){
      await save('exhaust',{w:698,h:245,labels:['调整前','调整后'],columns:['2001    /    LA-DC5    前期','2004    /    ABA-DC5    后期'],
        views:['oldEarly','before','early','current'].map(model=>({...details[0],model}))});
    }
    await save('lighting',{w:700,h:290,views:[51,127].flatMap(yaw=>[-60,42,165].map(sun=>
      ({yaw,pitch:11,scale:config.lightingScale??143,sun,color:0x6993bf}))),n:3});
  }finally{
    await browser.close();
  }
}
