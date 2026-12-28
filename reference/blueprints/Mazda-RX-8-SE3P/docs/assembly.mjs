// Use the shared extractor for the actual in-game shell, stock wheels and glazing.
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {CAR_SHAPES} from '../../../../src/js/application/runtime.mjs';

const [out,id]=process.argv.slice(2);
if(!out||!id?.startsWith('rx8')||!CAR_SHAPES[id])throw Error('Usage: node assembly.mjs <out> <RX-8 id>');
await import('../../Toyota-GR86/docs/assembly.mjs');
const rim=CAR_SHAPES[id].rimColor.toString(16).padStart(6,'0');
writeFileSync(join(out,id+'-colors.json'),JSON.stringify({rim}));
