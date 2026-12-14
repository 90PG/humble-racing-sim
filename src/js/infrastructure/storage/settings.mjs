const KEY='feichi3.rally.settings.v1';

function migrateRecords(storage,renames){
  const moves=[];
  for(let i=0;i<storage.length;i++){
    const key=storage.key(i);
    if(!key?.startsWith('feichi3.')) continue;
    const parts=key.split('.');
    // Only rename the car segment, never the "rally" family.
    const index=parts[1]==='v2'?6:5;
    if(!Object.hasOwn(renames,parts[index])) continue;
    parts[index]=renames[parts[index]];
    moves.push([key,parts.join('.')]);
  }
  for(const [old,key] of moves){
    if(storage.getItem(key)!=null) continue;
    storage.setItem(key,storage.getItem(old));
    storage.removeItem(old);
  }
}

export function readSettings(storage,renames){
  let saved;
  try{ saved=JSON.parse(storage.getItem(KEY)); }
  catch{ return null; }
  if(!saved || typeof saved!=='object' || Array.isArray(saved)) return null;
  try{ if(renames) migrateRecords(storage,renames); }catch{ /* A full store must not discard settings. */ }
  return saved;
}

export function writeSettings(storage,settings){
  try{ storage.setItem(KEY,JSON.stringify(settings)); return true; }
  catch{ return false; }
}
