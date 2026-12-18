// —— IndexedDB 缓存（干线几十 MB + 常用分区包不该每次访问都重下；各国包共库，URL 为键天然隔离）——
const jidb={db:null,
  open(){try{const q=indexedDB.open('feichi-nation-maps',1);
    q.onupgradeneeded=()=>q.result.createObjectStore('packs');
    q.onsuccess=()=>{jidb.db=q.result};q.onerror=()=>console.warn(q.error)}catch(e){console.warn(e)}},
  get(key){return new Promise(res=>{if(!jidb.db)return res(null);
    try{const q=jidb.db.transaction('packs').objectStore('packs').get(key);
      q.onsuccess=()=>res(q.result||null);q.onerror=()=>res(null)}catch(e){res(null)}})},
  edit(change){
    return new Promise((resolve,reject)=>{
      const tx=this.db.transaction('packs','readwrite');
      tx.oncomplete=()=>resolve();
      tx.onabort=()=>reject(tx.error);
      try{change(tx.objectStore('packs'))}
      catch(e){tx.abort();reject(e)}
    });
  },
  async put(key,bytes){
    if(!this.db)return;
    try{
      await this.edit(store=>{
        store.put(bytes,key);
        if(key.startsWith('nz-dem8-'))return;
        // Multipart URLs are serialized as a JSON array.
        const identity=k=>k.replace(/([?&](?:v|r)=)[^&"\\]*/g,'$1');
        const base=identity(key);
        if(base===key)return;
        const prefix=key.split('?')[0];
        const keys=store.getAllKeys(IDBKeyRange.bound(prefix,prefix+'\uffff'));
        keys.onsuccess=()=>{
          for(const old of keys.result)if(old!==key&&identity(old)===base)store.delete(old);
        };
      });
    }catch(e){console.warn('地图缓存写入失败',e)}
  },
};
jidb.open();
// 城市三件套/走廊瓦片与区包共用同一 IndexedDB 库（URL 由 build 注入 ?v= 版本参，换代天然隔离）。
// 061-city/064-corridor 经 window.gzCachedText 取用；旧构建无此全局时各自退回直连 fetch。
window.NATION_CACHE=jidb;
