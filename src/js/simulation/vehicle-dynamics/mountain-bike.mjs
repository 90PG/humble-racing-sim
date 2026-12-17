import {framePositions} from './mtb-frame.mjs';

// Mākara 29 uses the Specialized Stumpjumper EVO Comp (S3) as its geometry reference.
// Wheelbase 1216 mm, fork/rear travel 160/150 mm. The 29 × 2.4 tyres, 15 kg
// bike mass and 400 W rider limit are game choices. See reference/makara-peak/bike/README.md.
// https://www.specialized.com/us/en/stumpjumper-evo-comp-sram-gx-eagle-fox-rhythm/p/199749
const bike={length:1.960,width:.78,height:1.055,base:1.216,seat:.992,clearance:.157,
  kerb:15,lean:42,rim:0x2e3941,rate:11,singleFrontDisc:true,barY:1.035};
export function mtbSpec(){
  const mass=bike.kerb+75;
  return {id:'mtb',name:'Mākara 29 · 软尾山地车',tag:'软尾山地车',bike,bicycle:true,
    drive:'rwd',bodyLength:bike.length,wheelbase:bike.base,axleTracks:[0,0],tw:.48,tyreW:[61,61],
    tyreProfile:[[100,622/25.4],[100,622/25.4]],wheelR:.372,mass,brakeForce:790,
    cgHeight:.91,maxSteer:.82,wdF:.5,bal:0,rollF:.5,tire:4,
    paintColor:0xe85b24,accentColor:0x134c50,caliperColor:0xe3a031,rideLift:0,
    aeroDownforce:0,aeroDrag:.0034,speedLimiter:false,topSpeed:24,
    suspK:5300,suspD:480,travel:.16,rearTravel:.15,peakWatts:400,
    // Tooth counts. The existing catalogue stores crank revs per wheel rev.
    gears:[52,42,36,32,28,24,21,18,16,14,12,10].map(n=>n/32),final:1,
    pedalRate:6,shiftTime:.13,idleRpm:0,reverseRatio:0,maxRpm:145,redline:125,
    shiftUp:101,shiftDn:70,launchRpm:0,
    torqueCurve:[[0,79],[40,72],[75,50.93],[100,38.19],[125,23],[145,0]]};
}
export function mtbShape(){
  return {bike,framePositions,rimColor:bike.rim,cockpit:true,sill:bike.clearance,
    body:[[-.98,.03,.372],[0,.39,1.035],[.98,.03,.372]],
    cabin:[[.72,.14,-.45,.34,.14,.72],[bike.height,.13,-.33,.32,.13,bike.height]],
    roofline:[[.32,bike.height]],windscreen:[bike.height,.14,.29,bike.height]};
}
