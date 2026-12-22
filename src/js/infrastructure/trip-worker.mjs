import {createTripSource} from '../world/road-network/trip-source.mjs';

// One independent worker belongs to the active driver or room host. Guests
// only receive authoritative traffic. Workers never write to durable storage.
const source=createTripSource({baseUrl:new URL('.',self.location.href).href});
self.onmessage=async({data})=>{
  const {id,centres,utc,seed,extensions}=data;
  try{
    const value=await source.near(centres,utc,seed,extensions);
    self.postMessage({id,value});
  }catch(error){
    self.postMessage({id,error:String(error.message).slice(0,120)});
  }
};
