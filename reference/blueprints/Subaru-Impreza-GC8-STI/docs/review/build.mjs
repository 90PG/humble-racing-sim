// Local review only. Pass the four-door Blender export and optionally
// a --snapshot directory made before correcting the body sections.
import {execFileSync} from 'node:child_process';
import {gzipSync} from 'node:zlib';
import {existsSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {resolve,join} from 'node:path';
import {buildSync} from 'esbuild';

const here=name=>fileURLToPath(new URL(name,import.meta.url));
const read=name=>readFileSync(name,'utf8');
const [folder,before=here('../../checks/model-history/pre-glb/')]=process.argv.slice(2);
if(!folder)throw Error('Expected the GC8 sedan export directory and optional prior snapshot folder');
const out=resolve(folder);
const source=JSON.parse(read(join(out,'gc8-references.json')));
if(!source.refs.typeR||!source.refs.wrx96)throw Error('Re-export with both GLBs linked in refs-3d');
// Keep the user's Blender export and the archived snapshots read-only.
function assembled(base,snapshot){
  const work=mkdtempSync(join(tmpdir(),'gc8-review-'));
  try{
    execFileSync(process.execPath,[join(base,'docs/checks.mjs'),work,'--snapshot']);
    return JSON.parse(read(join(work,snapshot)));
  }finally{
    rmSync(work,{recursive:true,force:true});
  }
}

// Count the shell only. Wheels are the second child of each snapshot.
function withCount(snapshot){
  const {object,geometries}=snapshot.model;
  const count=object.children[0].children.reduce((sum,mesh)=>{
    const {data}=geometries.find(g=>g.uuid===mesh.geometry);
    return sum+(data.index?.array??data.attributes.position.array).length/(data.index?3:9);
  },0);
  return {...snapshot,count};
}

const data={source,cars:{}};
for(const version of ['STI','Type-R','WRX']){
  const base=here('../../../Subaru-Impreza-GC8-'+version+'/');
  const {id,paint}=JSON.parse(read(join(base,'vehicle.json')));
  const snapshot=id+'-reference.json';
  const history=folder=>{
    const path=join(folder,snapshot);
    return existsSync(path)?withCount(JSON.parse(read(path))):null;
  };
  data.cars[id]={
    current:withCount(assembled(base,snapshot)),
    prior:history(before),
    initial:history(here('../../checks/model-history/initial/')),
    colors:paint.options
  };
}
const app=buildSync({entryPoints:[here('viewer.mjs')],format:'iife',bundle:true,write:false,
  minify:true,platform:'browser',target:'es2020'}).outputFiles[0].text;
const three=read(here('../../../../../src/vendor/three.js'));
const packed=gzipSync(JSON.stringify(data),{level:8}).toString('base64');
const html=read(here('template.html'))
  .replace('<!--ASSETS-->',()=>'<script type="application/octet-stream" id="models">'+packed+'</script>')
  .replace('/*VIEWER*/',()=>three+'\n;'+app);
const page=here('../../checks/model-inspect.html');
writeFileSync(page,html);
console.log(page,(Buffer.byteLength(html)/1048576).toFixed(1)+' MiB');
