import {measureCalibration} from '../simulation/driver-ai/calibrate.mjs';

self.onmessage=event=>{
  try{
    const entries=measureCalibration(event.data);
    const buffers=new Set();
    for(const [,cap] of entries){
      for(const array of [cap.acc,cap.br])buffers.add(array.buffer);
    }
    self.postMessage({entries},[...buffers]);
  }catch(error){
    self.postMessage({error:String(error)});
  }
};
