// Run from the repo with node reference/blueprints/BMW-E92-335i/docs/review/build.mjs.
// No local server, CDN, external fonts or module loader needed to view the result.
import {buildSync} from 'esbuild';
import {gzipSync,gunzipSync} from 'node:zlib';
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const path=rel=>fileURLToPath(new URL(rel,import.meta.url));
const program=buildSync({
  entryPoints:[path('viewer.mjs')],platform:'browser',target:'es2020',
  format:'iife',bundle:true,minify:true,write:false,legalComments:'inline',
}).outputFiles[0].text;
const drawings=execFileSync('python3',[path('plates.py')],{maxBuffer:32<<20,encoding:'utf8'});
const old=gunzipSync(readFileSync(path('prior.json.gz'))).toString();
const three=readFileSync(path('../../../../../src/vendor/three.js'),'utf8');
const source=[three,'window.REFERENCE='+drawings,'window.PRIOR='+old,program].join('\n;\n');
const data=gzipSync(source,{level:9}).toString('base64');
const page=readFileSync(path('template.html'),'utf8').replace('/*PAYLOAD*/',data);
const output=path('../../checks/model-inspect.html');
writeFileSync(output,page);
console.log(output,(Buffer.byteLength(page)/1048576).toFixed(1)+' MiB');
