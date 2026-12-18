import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const root=fileURLToPath(new URL('../',import.meta.url));
export function surveyFingerprint(){
  const regions=JSON.parse(fs.readFileSync(path.join(root,'tools/nz-regions.json'))).prefectures;
  const hash=createHash('sha256');
  for(const file of ['tools/nz-tunnel-survey.mjs','tools/nz-dem-1m.mjs','tools/nz-tunnel-roads.mjs',
      'src/js/world/terrain/nz-dem-grid.mjs','src/js/world/terrain/nz-dem-source.mjs',
      'tools/nz-tunnel-fit.mjs','tools/nz-dem-regions.mjs','src/data/nz-road-tags.js','src/data/wellington.js','src/data/wellington.gz','src/data/nz-dem-index.json',
      ...regions.map(r=>'maps/nz-'+r.id+'.gz')]){
    hash.update(file).update(fs.readFileSync(path.join(root,file)));
  }
  return hash.digest('hex');
}
export function surveyCurrent(inputs=surveyFingerprint()){
  const file=path.join(root,'src/data/nz-portal-survey.js');
  return fs.existsSync(path.join(root,"src/data/nz-portal-grids.gz"))&&fs.existsSync(file)&&fs.readFileSync(file,'utf8').split('\n',2)[1]==='// Inputs '+inputs;
}
