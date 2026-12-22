// Two camera paths around the stock assembly. The only extra
// geometry is a soft contact shadow tied to the four tyre contact patches.
export function turntable(T,scene,car,renderer,count,nose=false){
  function texture(size,paint){
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=size;
    paint(canvas.getContext('2d'),size);
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;
    return map;
  }
  scene.background=texture(512,(ctx,n)=>{
    const g=ctx.createLinearGradient(0,0,0,n);
    g.addColorStop(0,'#d5dfe9');
    g.addColorStop(.55,'#f3f6f9');
    g.addColorStop(1,'#dbe2e9');
    ctx.fillStyle=g;
    ctx.fillRect(0,0,n,n);
  });
  const map=texture(1024,(ctx,n)=>{
    ctx.translate(n/2,n/2);
    ctx.scale(n/7,-n/7);
    function shade(x,z,w,h,opacity){
      ctx.save();
      ctx.translate(x,z);
      ctx.scale(w,h);
      const g=ctx.createRadialGradient(0,0,0,0,0,1);
      for(const [t,k] of [[0,1],[.45,.88],[.75,.32],[1,0]])
        g.addColorStop(t,'rgba(14,24,35,'+opacity*k+')');
      ctx.fillStyle=g;
      ctx.fillRect(-1,-1,2,2);
      ctx.restore();
    }
    shade(0,0,1.57,3.20,.29);
    for(const z of [-1.18,0,1.18])shade(0,z,1.23,1.49,.73);
    for(const {position:{x,z}} of car.children.slice(1)){
      shade(x,z,.42,.52,.5);
      shade(x,z,.235,.215,.96);
    }
  });
  const floor=new T.Mesh(new T.PlaneGeometry(7,7),new T.MeshBasicMaterial({
    map,transparent:true,depthWrite:false,toneMapped:false
  }));
  floor.rotation.x=-Math.PI/2;
  scene.add(floor);

  const aspect=16/9,rad=Math.PI/180;
  renderer.setSize(2560,1440);
  if(nose){
    // Start above one corner, dip to grille height, and finish nearly
    // side-on. Move the camera, leaving the factory car and lights fixed.
    const camera=new T.PerspectiveCamera(13.5,aspect,.1,60);
    return i=>{
      const t=i/(count-1),s=t-Math.sin(2*Math.PI*t)*.085;
      const a=(-53+123*s)*rad,b=(1.5+15*(1-s)**5+6*s**3)*rad;
      const focus=new T.Vector3(0,.49,1.88-.36*Math.sin(a)**2);
      const eye=new T.Vector3(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b));
      camera.position.copy(focus).addScaledVector(eye,5.55);
      camera.lookAt(focus);
      renderer.render(scene,camera);
      return renderer.domElement.toDataURL('image/png').split(',')[1];
    };
  }

  // Project the true bounds and smooth the framing across both ends of the
  // sequence. The lens shift and uniform field of view preserve proportions.
  const centre=new T.Vector3(0,.61,0),distance=11.8;
  const points=[];
  car.updateMatrixWorld(true);
  car.traverseVisible(obj=>{
    if(!obj.isMesh)return;
    const pos=obj.geometry.attributes.position;
    for(let i=0;i<pos.count;i++)
      points.push(new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(obj.matrixWorld).sub(centre));
  });
  const path=Array.from({length:count},(_,i)=>{
    const a=(-41+360*i/count)*rad,b=(11-4*Math.cos(2*a)+5.8*Math.sin(a))*rad;
    const eye=new T.Vector3(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b));
    const side=new T.Vector3(Math.cos(a),0,-Math.sin(a)),up=eye.clone().cross(side);
    let left=Infinity,right=-Infinity,top=-Infinity,bottom=Infinity;
    for(const p of points){
      const z=distance-p.dot(eye),x=p.dot(side)/z,y=p.dot(up)/z;
      left=Math.min(left,x); right=Math.max(right,x);
      bottom=Math.min(bottom,y); top=Math.max(top,y);
    }
    return {eye,bounds:new T.Vector3((left+right)/2,(top+bottom)/2,
      Math.max((right-left)/(2*aspect*.82),(top-bottom)/(2*.72)))};
  });
  const camera=new T.PerspectiveCamera(14,aspect,.1,60);
  return i=>{
    const box=new T.Vector3(),sigma=.012*count,span=Math.ceil(3*sigma);
    let total=0;
    for(let k=-span;k<=span;k++){
      const weight=Math.exp(-.5*(k/sigma)**2);
      box.addScaledVector(path[(i+count+k)%count].bounds,weight);
      total+=weight;
    }
    const {x,y,z:h}=box.divideScalar(total);
    camera.position.copy(centre).addScaledVector(path[i].eye,distance);
    camera.lookAt(centre);
    camera.fov=2*Math.atan(h)/rad;
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8]=x/(h*aspect);
    camera.projectionMatrix.elements[9]=y/h-.025;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    renderer.render(scene,camera);
    return renderer.domElement.toDataURL('image/png').split(',')[1];
  };
}
