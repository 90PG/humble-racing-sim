// Compare every shared trunk way, including regions with different vertex thinning.
const fs=require('node:fs'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const source=fs.readFileSync('src/js/world/road-network/061-japan.js','utf8');
const decode=new Function(source.slice(source.indexOf('function nationDecodeRoads('),
  source.indexOf('function nationPackLoad('))+'\nreturn nationDecodePack;')();
const load=id=>decode(Uint8Array.from(zlib.gunzipSync(fs.readFileSync('maps/nz-'+id+'.gz'))).buffer);
const trunk=new Map(load('trunk').roads.map(r=>[r[0],r[7]])),shared=new Set();

function deviation(a,b){
  let maximum=0;
  for(let i=0;i<a.length;i+=4){
    let nearest=Infinity;
    for(let k=4;k<b.length;k+=4){
      const x=a[i]-b[k-4],z=a[i+1]-b[k-3],dx=b[k]-b[k-4],dz=b[k+1]-b[k-3];
      const t=Math.max(0,Math.min(1,(x*dx+z*dz)/(dx*dx+dz*dz||1)));
      nearest=Math.min(nearest,(x-dx*t)**2+(z-dz*t)**2);
    }
    maximum=Math.max(nearest,maximum);
  }
  return Math.sqrt(maximum);
}

const regions=require('../tools/nz-regions.json').prefectures;
const grids=[];
let comparisons=0,maxError=0;
for(const {id} of regions){
  const before=comparisons;
  const pack=load(id);
  grids.push([pack.elevGrid,pack._elev16]);
  for(const row of pack.roads){
    const a=trunk.get(row[0]),b=row[7];
    if(!a)continue;
    shared.add(row[0]);comparisons++;
    const location=id+' way '+row[0];
    for(const k of [0,1,-4,-3])assert.equal(a.at(k),b.at(k),location+' endpoint');
    if(a.length===b.length&&a.every((v,k)=>k%4>=2||v===b[k]))continue;
    const error=Math.max(deviation(a,b),deviation(b,a));
    assert(error<=2,location+' deviates by '+error+' m');
    maxError=Math.max(maxError,error);
  }
  assert(comparisons>before,'no comparable roads in '+id);
}
assert.equal(shared.size,trunk.size,'missing regional copies of trunk ways');
// Check coarse samples against coincident regional nodes. Exclude overlaps
// because the national layer averages grids of different resolutions there.
function checkTerrain(id,key){
  const pack=load(id),[x0,z0,step,nx,nz,base]=pack[key+'Grid'];
  const data=Buffer.from([pack[key+'Data']].flat().join(''),'base64');
  let checked=0;
  for(let j=0;j<nz;j+=3)for(let i=0;i<nx;i+=3){
    const x=x0+i*step,z=z0+j*step;
    let regionCount=0,value=null;
    for(const [[x1,z1,h,w,d,b,scale=1],grid] of grids){
      const u=(x-x1)/h,v=(z-z1)/h;
      if(u<0||v<0||u>=w-1||v>=d-1)continue;
      regionCount++;
      if(Number.isInteger(u)&&Number.isInteger(v))value=grid[u+w*v]/scale+b;
    }
    if(regionCount!==1||value===null||value<10)continue;
    const actual=data.readInt16LE(2*(i+j*nx))+base;
    assert(Math.abs(actual-value)<=.501,id+' terrain '+[x,z,actual,value]);
    checked++;
  }
  assert(checked>1000,id+' too few terrain controls');
  return checked;
}
console.log({regions:regions.length,ways:shared.size,comparisons,maxError,
  terrain900:checkTerrain('dem-900','dem900'),terrain1800:checkTerrain('trunk','dem')});
