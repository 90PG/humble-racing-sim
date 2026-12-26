import test from 'node:test';
import assert from 'node:assert/strict';
import {CAR_SHAPES} from '../src/js/application/runtime.mjs';

// Honda Integra Fact Book 1995.08. Pixel centres in the original JPEGs.
// Each row records [v, left u, right u] on the outer pillar, inside the mirrors.
// The front and rear scans have different scales and ground lines. Do not
// stretch either drawing to make the printed height match the printed width.
const elevations={
  dc2:[
    {image:'008-001',mid:151.1,ground:175.3,width:200.4,rows:[
      [57.5,66.27,236.27],[52.5,69.26,232.50],[47.5,71.96,229.72],[42.5,74.50,226.95],
      [38.5,76.91,224.50],[33.5,79.50,221.81],[28.5,82.50,218.92],[23.5,85.81,215.50]
    ]},
    {image:'008-003',rear:true,mid:156.6,ground:182,width:202,rows:[
      [62.5,73.01,239.92],[58.5,74.79,238.15],[53.5,77.00,235.87],[48.5,79.50,233.50],
      [43.5,82.84,230.92],[38.5,85.52,227.07],[34.5,88.20,224.51],[29.5,90.95,221.74]
    ]}
  ],
  db8:[
    {image:'008-006',mid:148.5,ground:178.5,width:200,rows:[
      [60.5,64.50,231.91],[55.5,67.50,229.10],[51.5,69.50,226.85],[46.5,72.10,224.00],
      [41.5,74.50,221.50],[36.5,77.50,218.50],[32.5,79.50,216.50],[27.5,83.08,212.82]
    ]},
    {image:'008-008',rear:true,mid:150.1,ground:184,width:202,rows:[
      [64.5,61.50,238.50],[60.5,65.50,234.50],[55.5,67.83,231.50],[50.5,70.06,229.50],
      [45.5,72.50,227.00],[40.5,75.85,224.50],[36.5,78.00,221.50],[31.5,80.95,218.50]
    ]}
  ]
};

// Slice triangle edges in the exported player mesh, in millimetres.
// A station need not pass through an existing vertex.
function section(mesh,parts,axis,at,within=()=>true){
  const {xyz}=mesh,values=[];
  for(const part of parts){
    const indices=mesh[part];
    for(let i=0;i<indices.length;i+=3)for(let j=0;j<3;j++){
      const a=indices[i+j]*3,b=indices[i+(j+1)%3]*3;
      const start=xyz[a+axis],end=xyz[b+axis];
      if((start>at)===(end>at))continue;
      const t=(at-start)/(end-start);
      const point=k=>xyz[a+k]+t*(xyz[b+k]-xyz[a+k]);
      if(within(point(2)))values.push(point(1-axis));
    }
  }
  assert.ok(values.length,'empty section at '+at);
  return [Math.min(...values),Math.max(...values)];
}

for(const id of ['dc2r96','db8r96','dc2','db8']){
  const body=id.slice(0,3),db=body==='db8',early=id.endsWith('r96');
  const {mesh}=CAR_SHAPES[id],lift=early?0:10;
  test(id+' follows both sides of the front and rear cabin elevations',()=>{
    const errors=[];
    for(const {image,rear,mid,ground,width,rows} of elevations[body]){
      const scale=1695/width;
      for(const [v,left,right] of rows){
        const y=(ground-v)*scale+lift;
        const [lo,hi]=section(mesh,['paint','frame','roof','glass'],1,y);
        // Looking from behind reverses the axis on the page.
        const sides=rear?[-hi,-lo]:[lo,hi];
        for(const [i,u] of [left,right].entries()){
          const error=Math.abs(sides[i]-(u-mid)*scale);
          assert.ok(error<=20,id+' '+image+' at '+[u,v]+' off by '+error.toFixed(2)+' mm');
          errors.push(error);
        }
      }
    }
    assert.ok(errors.reduce((a,b)=>a+b)/errors.length<=(db?14:7),id+' mean pillar error');
  });

  test(id+' keeps the crown and both glass headers distinct across the roof',()=>{
    // 008-001/003 and 008-006/008. Width-calibrated distances below
    // the crown, independent of the ground-to-apex error in the scans.
    // [half width, roof fall, windscreen fall, backlight fall], mm.
    const samples=[
      [0,0,61,37],[170,3,65,41],[250,4,69,46],[345,15,72,54],
      [420,22,77,60],[458,30,78,65]
    ];
    const height=(db?1355:1320)+lift;
    for(const [offset,fall,front,rear] of samples){
      for(const x of offset?[-offset,offset]:[0]){
        const [,crown]=section(mesh,['roof'],0,x);
        const [,screen]=section(mesh,['glass'],0,x,z=>z>0);
        const [,back]=section(mesh,['glass'],0,x,z=>z<-700);
        // Allow less than one original pixel off-centre. At the centre
        // the two clearly separated strokes give a tighter measurement.
        const near=(label,y,target)=>assert.ok(Math.abs(height-y-target)<=(offset?7:3),
          id+' '+label+' at x='+x+' drops '+(height-y).toFixed(2)+' mm, expected '+target);
        near('roof',crown,fall);
        near('windscreen',screen,front);
        near('rear glass',back,rear);
        assert.ok(crown-back>=28&&crown-screen>=44,id+' pinched header at x='+x);
      }
    }
  });

  test(id+' preserves the swept wing, mirror height and bumper returns',()=>{
    const rear=db?2300:2180;
    const near=(actual,ref,label)=>assert.ok(Math.abs(actual-lift-ref)<16,
      id+' '+label+' at '+actual+' mm, expected '+(ref+lift));
    for(const side of [-1,1]){
      const [bottom,top]=section(mesh,['mirror'],0,side*890);
      near(bottom,db?920:886,'mirror base');
      near(top,db?1042:1011,'mirror top');
      const xs=[0,370,455,510,560],ys=db?[1233,1221,1207,1177,1145]:[1183,1172,1156,1136,1100];
      for(const [i,x] of xs.entries()){
        const [,wing]=section(mesh,['paint'],0,side*x,z=>z<-1450);
        near(wing,ys[i],'wing at '+x);
      }
      for(const [x,y] of [[200,early?334:275],[716,264],[758,280]]){
        const [edge]=section(mesh,['paint'],0,side*x,z=>z<-rear+395);
        near(edge,y,'apron at '+x);
      }
      const [low,high]=section(mesh,['head'],0,side*510);
      near(low,578,'lamp bottom');
      near(high,682,'lamp brow');
    }
  });
}
