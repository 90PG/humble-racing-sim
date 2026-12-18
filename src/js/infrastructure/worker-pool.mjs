// Short-lived CPU jobs. A failed worker never leaves the start button waiting.
export class WorkerPool {
  constructor(source,limit=2,timeout=45000){
    this.source=source;
    this.limit=limit;
    this.timeout=timeout;
    this.pending=[];
    this.running=new Set();
    this.idle=[];
    this.completed=this.failures=0;
  }

  run(payload){
    return new Promise((resolve,reject)=>{
      this.pending.push({payload,resolve,reject});
      this.pump();
    });
  }

  pump(){
    clearTimeout(this.recycle);
    while(this.pending.length&&this.running.size<this.limit){
      const job=this.pending.shift();
      this.running.add(job);
      let worker,watch;
      const finish=(error,data)=>{
        if(!this.running.delete(job))return;
        clearTimeout(watch);
        if(error){
          this.failures++;
          worker?.terminate();
          job.reject(error);
        }else{
          worker.onmessage=worker.onerror=worker.onmessageerror=null;
          this.completed++;
          this.idle.push(worker);
          job.resolve(data);
        }
        this.pump();
      };
      job.abort=()=>finish(new Error('cancelled'));
      try{
        worker=this.idle.pop();
        if(!worker){
          const url=URL.createObjectURL(new Blob([this.source],{type:'text/javascript'}));
          try{worker=new Worker(url)}finally{URL.revokeObjectURL(url)}
        }
        worker.onmessage=({data})=>finish(data.error?new Error(data.error):null,data);
        worker.onmessageerror=worker.onerror=e=>{
          e.preventDefault?.();
          finish(new Error(e.message||'worker failed'));
        };
        watch=setTimeout(()=>finish(new Error('worker timeout')),this.timeout);
        worker.postMessage(job.payload);
      }catch(e){finish(e)}
    }
    if(!this.running.size&&this.idle.length)this.recycle=setTimeout(()=>this.close(),15000);
  }

  close(){
    clearTimeout(this.recycle);
    for(const job of this.pending.splice(0))job.reject(new Error('cancelled'));
    for(const job of [...this.running])job.abort();
    for(const worker of this.idle.splice(0))worker.terminate();
  }
}
