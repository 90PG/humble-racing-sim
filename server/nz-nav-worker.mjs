// Run the regional scan and gzip off the HTTP event loop. At most one
// regional road stream is indexed at a time. No writes to the site directory.
import {parentPort} from 'node:worker_threads';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {indexRoads} from './nz-nav-codec.mjs';

let current, tile;
parentPort.on('message', ({name,id,namesStart,namesEnd,order}) => {
  try {
    if (id !== current) {
      const bytes = readFileSync(new URL('./data/nz-'+id+'.gz', import.meta.url));
      tile = indexRoads(gunzipSync(bytes, {chunkSize:256*1024}), {namesStart,namesEnd});
      current = id;
    }
    const bytes = tile(order);
    parentPort.postMessage({name,bytes});
  } catch (error) {
    parentPort.postMessage({name,error:error.message});
  }
});
