// Inspect the millimetre triangle export at the original sensor coordinates.
// Run node reference/blueprints/ef-measure.mjs OUT [DIR_CONTAINING_EF8_AND_EF9_JSON].
// Does not refit the cameras. The two off-centre slices on each photo were
// reserved for inspection, separate from the centre used to fit the camera.
// Side views measure both visible glazing boundaries in clear columns.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const source=readFileSync(new URL('../../src/vendor/three.js',import.meta.url),'utf8');
const T=new Function('window',source+';return window.THREE')({});
const read=path=>JSON.parse(readFileSync(path));
const deg=T.MathUtils.degToRad;
function cameraAt({size:[w,h],pose:[az,el,roll,u,v,d,f]}){
  const cam=new T.PerspectiveCamera(2*Math.atan(h/(2*f))*180/Math.PI,w/h,1,100000);
  const a=deg(az),b=deg(el);
  cam.position.set(d*Math.sin(a)*Math.cos(b),650+d*Math.sin(b),d*Math.cos(a)*Math.cos(b));
  cam.lookAt(0,650,0);
  cam.rotateZ(deg(roll));
  cam.translateX((w/2-u)*d/f);cam.translateY((v-h/2)*d/f);
  cam.updateMatrixWorld();
  return cam;
}

// Rows in native pixels, measured left-to-right. [x, hatch break, lamp top,
// lamp bottom]. The hatch break is the bottom of the Civic's dark band
// or the upper edge of the CR-X's auxiliary window. Exclude badges and trim.
const sections={
  EF9:{
    'rear-1989-sir2.jpg':[[226,320,359,438],[526,319,358,438],[824,319,358,435]],
    'rear-1991-modified.jpg':[[285,292,313,353],[448,291,312,353],[607,292,313,353]],
    'rear-right-fia.png':[[175,302,322,365],[270,304,325,368],[429,307,330,374]],
    'rear-right-1989-sir2.jpg':[[158,356,381,434],[224,354,382,436],[397,349,381,441]],
    'rear-left-1989-sir2.jpg':[[455,292,334,421],[745,302,338,405],[825,304,338,400]],
    'rear-quarter-1989.jpg':[[409,204,221,248],[501,202,218,244],[582,198,215,240]],
    'rear-right-1990-red.jpg':[[123,182,197,226],[207,194,213,248],[342,210,231,272]],
    'rear-left-1990-red.jpg':[[352,250,272,318],[428,208,229,268],[481,172,190,224]],
    'side-1990-red.jpg':[[288,161,228],[354,154,225],[440,152,223],[505,153,219],[542,164,218],[560,181,218]],
    'side-right-1990-red.jpg':[[97,218,258],[110,207,257],[150,197,258],[213,194,259],[300,194,260],[352,202,261]],
    'side-1989-sir2.jpg':[[139,324,371],[175,295,372],[251,285,375],[317,282,377],[420,281,381],[512,288,384],[566,315,386]],
    'side-1991-modified.jpg':[[390,239,298],[475,207,296],[540,205,294],[620,206,290],[704,209,286],[755,224,284],[777,240,284]]
  },
  EF8:{
    'rear-1991.jpg':[[365,177,302,377],[515,175,302,377],[650,176,302,377]],
    'rear-right-1991.jpg':[[197,245,321,365],[234,238,323,368],[303,231,324,372]],
    'rear-left-1991.jpg':[[467,287,357,401],[585,291,359,401],[682,296,362,401]],
    'rear-left-1991-glass.jpg':[[757,275,385,451],[866,275,386,451],[1015,279,387,451]],
    'rear-right-1991-glass.jpg':[[178,319,408,462],[209,318,409,464],[306,319,412,469]],
    'side-1991.jpg':[[194,284,321],[254,262,323],[335,246,326],[410,244,329]]
  }
};

// White Civics also show the light opening. Read it separately from the
// colour break. Interpolate through small reflections on the oblique views.
// Heavy tint, the scan and the dark catalogue car obscure this edge elsewhere.
const windowBottom={
  'rear-1989-sir2.jpg':[290,288,286],
  'rear-right-1989-sir2.jpg':[337,332,325],
  'rear-left-1989-sir2.jpg':[262,275,278],
  'rear-1991-modified.jpg':[277,275,275]
};

export function measureEF(code,{mesh,folder}={}){
  const cars=sections[code];
  const base=new URL(code==='EF9'?'./Honda-Civic-EF9/docs/':'./Honda-CR-X-EF8/docs/',import.meta.url);
  const {photos}=read(new URL(code+'-poses.json',base));
  const triangles=read(folder?resolve(folder,code+'.json'):new URL(code+'.json',base));
  // Only score the exported geometry if it reproduces the indexed game
  // mesh exactly, including winding and the separate brake-light groups.
  if(mesh){
    const {xyz,glassNormals,...parts}=mesh;
    assert.deepEqual(Object.keys(parts).sort(),Object.keys(triangles).sort());
    for(const [tag,indices] of Object.entries(parts)){
      const points=indices.flatMap(i=>xyz.slice(3*i,3*i+3));
      assert.deepEqual(points,triangles[tag].flat(2),code+' stale export '+tag);
    }
  }
  const parts=Object.entries(triangles).map(([name,tris])=>{
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(tris.flat(2),3));
    const m=new T.Mesh(g,new T.MeshBasicMaterial());m.name=name;return m;
  });
  const ray=new T.Raycaster(),rows={};
  for(const [name,tests] of Object.entries(cars)){
    const photo=photos[name],cam=cameraAt(photo),[w,h]=photo.size,side=name.startsWith('side-');
    // The white SiR II has a clear hatch-to-pillar seam. Scan across
    // the visible surface, including the black border at the bottom.
    if(code==='EF9'&&name==='rear-right-1989-sir2.jpg'){
      for(const [y,observed] of [[210,484],[245,474],[285,465],[315,461],[330,461]]){
        let x=430;
        for(;x<520;x++){
          ray.setFromCamera({x:2*(x+.5)/w-1,y:1-2*(y+.5)/h},cam);
          const tag=ray.intersectObjects(parts,false)[0]?.object.name;
          if(tag!=='glass'&&tag!=='trim')break;
        }
        assert.ok(Math.abs(x-observed)<=5,'EF9 right hatch edge at row '+y+': '+x+' vs '+observed);
      }
    }
    rows[name]=[];
    for(const [x,...observed] of tests){
      // Pixel centres, nearest visible front face. Locate the actual colour
      // transitions from the geometry; no search window around observed y.
      const scan=Array.from({length:h},(_,y)=>{
        ray.setFromCamera({x:2*(x+.5)/w-1,y:1-2*(y+.5)/h},cam);
        const hit=ray.intersectObjects(parts,false)[0];
        if(!hit)return '';
        const tag=hit.object.name;
        // A-pillar and windshield can both enter the same image column.
        // Side-glass triangles lie wholly on the near flank of the cabin.
        if(side&&tag==='glass'){
          const tri=triangles.glass[hit.faceIndex];
          if(!tri.every(([x])=>x*Math.sign(cam.position.x)>550))return '';
        }
        if(tag==='tail'||(tag==='red'&&hit.point.y>580&&hit.point.z<-1400))return 'lens';
        return tag;
      });
      const part=side?'glass':'lens';
      const upper=scan.indexOf(part),lower=scan.lastIndexOf(part)+1;
      assert.ok(upper>0&&lower>upper,name+' x='+x);
      const model=[upper,lower];
      if(!side){
        const dark=scan.map(tag=>['glass','trim','stop'].includes(tag));
        let end=dark.lastIndexOf(true,upper-1);
        assert.ok(end>=0,name+' glass x='+x);
        const band=end+1;
        while(end>=0&&dark[end])end--;
        model.unshift(code==='EF9'?band:end+1);
      }
      const error=model.map((px,i)=>px-observed[i]);
      const row={x,observed,model,error};
      if(windowBottom[name]){
        const target=windowBottom[name][rows[name].length];
        const bottom=scan.lastIndexOf('glass',upper-1)+1;
        assert.ok(bottom>0&&bottom<=model[0]);
        row.glass={observed:target,model:bottom,error:bottom-target};
      }
      rows[name].push(row);
    }
  }
  return rows;
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const [,,out,folder]=process.argv;
  if(!out)throw Error('Specify a separate output directory.');
  mkdirSync(out,{recursive:true});
  for(const code of Object.keys(sections)){
    const rows=measureEF(code,{folder});
    for(const [name,samples] of Object.entries(rows)){
      const e=samples.flatMap(r=>r.error.map(Math.abs));
      console.log(code,name,'MAE',(e.reduce((a,b)=>a+b)/e.length).toFixed(1),'max',Math.max(...e),
        samples.map(r=>r.model.join('/')).join(' '));
    }
    writeFileSync(resolve(out,code+'-slices.json'),JSON.stringify(rows,null,2)+'\n');
  }
}
