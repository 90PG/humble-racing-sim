// Read only whitelisted game data. Never unpack an archive to disk or execute
// a directory's scripts. File handles and File.slice let a multi-GB pack
// stay in place. Individual entries are still verified by the caller.
const MAX_MEMBERS=48000,MAX_DIRECTORY=12*1024*1024,MAX_ITEM=26*1024*1024;
const invalid=()=>{throw Error('archive')};
const safeParts=path=>!path.includes('\\')&&!path.includes('\0')&&!path.startsWith('/')&&
  !path.split('/').some(s=>s==='..'||s==='.'||s.includes(':'));

export function mapFileName(path){
  if(!safeParts(path))return;
  const parts=path.split('/');
  if(parts.some(s=>!s||s.startsWith('.')||s==='__MACOSX'))return;
  // A packaged build can have one top-level release folder.
  if(parts[1]==='data'||parts[1]==='maps')parts.shift();
  if(parts[0]==='maps'||parts[0]==='data')parts.shift();
  if(parts[0]==='nz-dem8')parts[0]='dem8';
  if(parts.length===1&&/^[A-Z]{2}\d{2}-\d{1,2}\.gz$/.test(parts[0]))parts.unshift('dem8');
  const name=parts.join('/');
  if(/^(?:(?:dem8|profiles|nav|corr\/tiles)\/)?[\w-]+\.gz(?:\.part\d+)?$/.test(name))return name;
}

function add(files,path,size,read){
  const name=mapFileName(path);
  if(!name)return;
  if(files.has(name)||files.size>=MAX_MEMBERS)invalid();
  if(size!=null&&(size<=0||size>MAX_ITEM))return;
  files.set(name,{size,read});
}

export function mapFiles(list){
  const files=new Map();
  for(const f of list){
    const rel=f.webkitRelativePath;
    const path=rel?rel.slice(rel.indexOf('/')+1):f.name;
    add(files,path,f.size,async()=>f);
  }
  return files;
}

export async function mapDirectory(dir,active=()=>true){
  const files=new Map();
  // Only enumerate the chosen directory and recognized data subdirectories.
  async function walk(handle,prefix){
    for await(const [name,h] of handle.entries()){
      if(!active())return;
      const path=prefix+name;
      if(h.kind==='file')add(files,path,null,()=>h.getFile());
      else if(h.kind==='directory'&&/^(?:data|maps|(?:(?:data|maps)\/)?(?:dem8|nz-dem8|profiles|nav|corr|corr\/tiles))$/.test(path))
        await walk(h,path+'/');
    }
  }
  await walk(dir,'');
  return files;
}

export async function boundedInflate(blob,format,limit){
  const reader=blob.stream().pipeThrough(new DecompressionStream(format)).getReader();
  let length=0;
  const chunks=[];
  try{
    for(;;){
      const {value,done}=await reader.read();
      if(done)break;
      length+=value.byteLength;
      if(length>limit)invalid();
      chunks.push(value);
    }
    return new Blob(chunks);
  }finally{await reader.cancel().catch(()=>{});}
}
async function view(file,offset,n){
  if(offset<0||n<0||offset+n>file.size)invalid();
  const bytes=await file.slice(offset,offset+n).arrayBuffer();
  if(bytes.byteLength!==n)invalid();
  return new DataView(bytes);
}

// Single-disk ZIP32. Both our offline directory and the ordinary ZCode ZIP
// are below 4 GiB. Slice the central directory and the requested member only.
export async function mapZip(file){
  if(file.size<22||file.size>0xffffffff)invalid();
  const tailSize=Math.min(file.size,22+65535);
  const tail=await view(file,file.size-tailSize,tailSize);
  let end=tailSize-22;
  while(end>=0&&(tail.getUint32(end,true)!==0x06054b50||
      end+22+tail.getUint16(end+20,true)!==tailSize))end--;
  if(end<0||tail.getUint32(end+4,true))invalid();
  const count=tail.getUint16(end+10,true),size=tail.getUint32(end+12,true);
  const start=tail.getUint32(end+16,true);
  if(count>MAX_MEMBERS||count!==tail.getUint16(end+8,true)||size>MAX_DIRECTORY||
      start+size!==file.size-tailSize+end)invalid();
  const index=await view(file,start,size),files=new Map(),decoder=new TextDecoder();
  let offset=0;
  for(let i=0;i<count;i++){
    if(offset+46>size||index.getUint32(offset,true)!==0x02014b50)invalid();
    const flags=index.getUint16(offset+8,true),method=index.getUint16(offset+10,true);
    const stored=index.getUint32(offset+20,true),length=index.getUint32(offset+24,true);
    const n=index.getUint16(offset+28,true),local=index.getUint32(offset+42,true);
    const nameStart=offset+46;
    offset=nameStart+n+index.getUint16(offset+30,true)+index.getUint16(offset+32,true);
    if(offset>size||n>1024)invalid();
    const path=decoder.decode(new Uint8Array(index.buffer,nameStart,n));
    if(!safeParts(path))invalid();
    if(!mapFileName(path))continue;
    if(flags&1||![0,8].includes(method)||stored>MAX_ITEM||length>MAX_ITEM||
        (method===0&&length!==stored)||local+30+stored>start)invalid();
    add(files,path,length,async()=>{
      const header=await view(file,local,30);
      const begin=local+30+n+header.getUint16(28,true);
      if(header.getUint32(0,true)!==0x04034b50||header.getUint16(8,true)!==method||
          header.getUint16(6,true)!==flags||header.getUint16(26,true)!==n||begin+stored>start)invalid();
      if(decoder.decode((await view(file,local+30,n)).buffer)!==path)invalid();
      const payload=file.slice(begin,begin+stored);
      if(!method)return payload;
      const inflated=await boundedInflate(payload,'deflate-raw',length);
      if(inflated.size!==length)invalid();
      return inflated;
    });
  }
  if(offset!==size)invalid();
  return files;
}
