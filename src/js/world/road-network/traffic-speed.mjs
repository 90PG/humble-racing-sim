// The draw belongs to a driver, including a local profile reused on a later
// trip. It never consumes the shared route generator or depends on frame rate.
export const SPEEDING_FACTOR=1.1;
export function speedingDriver(c){
  if(Number.isFinite(c.cap)||c.busLine||c.trailer)return false;
  const id=c.residentId??c.profileId??(c.tripId!=null?c.id:null);
  if(!Number.isInteger(id))return false;
  let h=id^0x9e3779b9;
  h=Math.imul(h^(h>>>16),0x7feb352d);
  h=Math.imul(h^(h>>>15),0x846ca68b);
  return ((h^(h>>>16))>>>0)%10===0;
}
export function trafficSpeedFactor(c,fast=speedingDriver(c)){
  return fast?SPEEDING_FACTOR*Math.min(1,c.pace/(c.basePace||c.pace||1)):c.pace;
}
export function trafficLimit(c,limit,roundabout=false){
  return roundabout?Math.min(limit/3.6,6.1):limit/3.6*(speedingDriver(c)?SPEEDING_FACTOR:1);
}
export function cruiseSpeed(c,limit,roundabout){
  const target=roundabout?Math.min(limit/3.6,6.1)*c.pace:limit*trafficSpeedFactor(c)/3.6;
  return Math.min(target,c.cap??Infinity);
}
