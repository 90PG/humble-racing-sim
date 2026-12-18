// A still frame uses its own camera and depth attachment. The driving composer,
// including its bloom targets and shadow budget, stays ready for the next tick.
function nzPhotoLens(){
  const renderer=game.renderer,camera=game.camera.clone(),size=new T.Vector2();
  const target=new T.WebGLRenderTarget(1,1,{
    type:game.post.sceneTarget.texture.type,
    depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)
  });
  const screen=new T.Scene(),flat=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const uniforms={
    colorMap:{value:target.texture},depthMap:{value:target.depthTexture},
    resolution:{value:size},planes:{value:new T.Vector2(camera.near,camera.far)},
    focusPoint:{value:new T.Vector2(.5,.5)},blur:{value:0},grade:{value:0}
  };
  const material=new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,
    vertexShader:`
      varying vec2 vUv;
      void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
    `,
    fragmentShader:`
      varying vec2 vUv;
      uniform sampler2D colorMap, depthMap;
      uniform vec2 resolution, planes, focusPoint;
      uniform float blur, grade;
      float metres(vec2 uv){
        float z=texture2D(depthMap,uv).r;
        return planes.x*planes.y/(planes.y-z*(planes.y-planes.x));
      }
      vec3 lens(){
        vec3 c=texture2D(colorMap,vUv).rgb;
        if(blur<=0.)return c;
        float focus=metres(focusPoint),z=metres(vUv);
        float coc=clamp(abs(1.-focus/z),0.,1.);
        float r=coc*blur*resolution.y*.014;
        if(r<.45)return c;
        float weight=1.;
        vec2 p=vec2(.707,.707);
        for(int i=0;i<24;i++){
          p=mat2(-.737369,.67549,-.67549,-.737369)*p;
          vec2 uv=vUv+p*sqrt((float(i)+.5)/24.)*r/resolution;
          // Reject samples across an in-focus silhouette.
          float d=metres(uv);
          float w=smoothstep(.03,.24,abs(1.-focus/d));
          c+=texture2D(colorMap,uv).rgb*w;
          weight+=w;
        }
        return c/weight;
      }
      void main(){
        vec3 c=lens();
        float l=dot(c,vec3(.2126,.7152,.0722));
        if(grade==1.)c=mix(vec3(l),c,1.12)*vec3(1.22,1.02,.79);
        else if(grade==2.)c=mix(vec3(l),c,.85)*vec3(.79,1.02,1.2);
        else if(grade==3.)c=vec3(l);
        c*=1.-smoothstep(.32,.76,distance(vUv,vec2(.5)))*.19;
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const plane=new T.PlaneGeometry(2,2);
  screen.add(new T.Mesh(plane,material));
  function draw({ev,blur,grade,point}){
    renderer.getDrawingBufferSize(size);
    target.setSize(size.x,size.y);
    uniforms.focusPoint.value.copy(point);
    uniforms.blur.value=blur/100;
    uniforms.grade.value=grade;
    const exposure=renderer.toneMappingExposure,previous=renderer.getRenderTarget();
    const sky=skyMesh?.position.clone(),restore=[];
    const show=(mesh,value)=>{
      if(!mesh||mesh.visible===value)return;
      restore.push(mesh);
      mesh.visible=value;
    };
    try{
      skyMesh?.position.copy(camera.position);
      if(cameraMode===1)game.car.root.traverse(o=>{if(o.userData.hideInHoodView)show(o,true)});
      for(const guide of stream?.guides||[])show(guide,false);
      show(lineGuide,false);
      show(game.ghost?.root,false);
      renderer.setRenderTarget(target);
      renderer.render(game.scene,camera);
      renderer.toneMappingExposure=exposure*2**ev;
      renderer.setRenderTarget(null);
      renderer.render(screen,flat);
    }finally{
      for(const o of restore)o.visible=!o.visible;
      if(sky)skyMesh.position.copy(sky);
      renderer.toneMappingExposure=exposure;
      renderer.setRenderTarget(previous);
    }
  }
  return {camera,draw,dispose(){
    target.dispose();
    material.dispose();
    plane.dispose();
  }};
}

// Crop the same physical pixels in the viewfinder and the PNG. The WebGL
// drawing buffer must be copied in the same task that rendered it.
function nzPhotoCrop(width,height,ratio){
  const w=ratio?Math.min(width,Math.round(height*ratio)):width;
  const h=ratio?Math.min(height,Math.round(width/ratio)):height;
  return {x:Math.floor((width-w)/2),y:Math.floor((height-h)/2),w,h};
}
