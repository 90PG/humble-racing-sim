// Dimensions in mm. The longitudinal origin in the simulator is midway between axles.
// The rear track of a dual assembly is measured at the centre of each pair.
// underrun: section height, depth and ground clearance of the rear guard.
// See reference/车辆设计规范.md for body options, source links and tyre data.
export const commercialDimensions={
  fv2653:{
    model:'Shogun FV2653J Hi Top 6×4',chassis:'FV84VJR9FBB',length:6740,width:2490,height:3605,
    front:1370,base:3910,rear:1460,tracks:[2075,1865],tyre:'275/70R22.5',dual:true,
    rearWidth:2485,tandem:1320,kerb:7765
  },
  fp1640:{
    model:'Shogun FP1640G 4×2',chassis:'FP84HGR2FBA',length:6115,width:2490,height:3155,
    front:1370,base:3800,rear:945,tracks:[2075,1865],tyre:'275/70R22.5',dual:true,
    rearWidth:2475,kerb:6175
  },
  campervan:{
    model:'HHT5040XLJ',chassis:'JX6580TA-M5',length:5780,width:2000,height:2800,
    front:933,base:3750,rear:1097,tracks:[1740,1704],tyre:'215/75R16LT',dual:false
  },
  bus:{
    model:'Rosa Custom 2WD',chassis:'BE740JRMUFBD',length:7730,width:2070,height:2640,
    front:940,base:4550,rear:2240,tracks:[1665,1505],tyre:'205/85R16',dual:true
  },
  logtruck:{
    model:'DD5160JMC',chassis:'CA1160P9K2L3E',length:9000,width:2500,height:2700,
    front:1330,base:5050,rear:2620,tracks:[1800,1800],tyre:'9.00R20',dual:true,
    stake:1600,underrun:[120,50,530]
  },
  stocktruck:{
    model:'HFC5162CCQP70K1E1V',chassis:'HFC1162P70K1E1V',length:8995,width:2500,height:3800,
    front:1290,base:5300,rear:2405,tracks:[1830,1800],tyre:'9.00R20',dual:true,
    crate:{length:6750,height:2500},underrun:[140,45,490]
  },
  milktruck:{
    model:'CLW5160GNYB5',chassis:'BJ5163XXY-XP',length:8430,width:2480,height:3100,
    front:1365,base:4700,rear:2365,tracks:[1883,1847],tyre:'9.00R20',dual:true,
    tank:{length:5700,width:2000,height:1400},underrun:[115,50,540]
  },
  tractor:{
    model:'BCS Strike 35 HY',chassis:'Compact DT · Garden',length:2860,width:1510,height:2530,
    front:575,base:1542,rear:743,tracks:[910,1090],clearance:280,
    tyre:'23×8.50-12',rearTyre:'33×15.5-16.5',dual:false
  },
  containertruck:{
    model:'NNR 45-150 Vanpack',chassis:'NS-NNRFB-HHS',length:6175,width:2215,height:2970,
    front:1110,base:3395,rear:1670,tracks:[1680,1485],tyre:'195/85R16',dual:true,
    cabWidth:2040,rearWidth:1915,box:{length:4300,height:2100}
  },
};

// 9.00R20 uses the highway envelope in the Triangle TR929 tyre table.
// Keep the imperial marking rather than invent an aspect ratio.
const sections={
  '275/70R22.5':[275,70,22.5],
  '215/75R16LT':[215,75,16],
  '205/85R16':[205,85,16],
  '195/85R16':[195,85,16],
  '9.00R20':[259,null,20,1019],
  // Garden tyre markings give the nominal overall diameter in inches.
  '23×8.50-12':[8.5*25.4,null,12,23*25.4],
  '33×15.5-16.5':[15.5*25.4,null,16.5,33*25.4]
};

export function commercialSpec(id){
  const d=commercialDimensions[id];
  if(d.front+d.base+d.rear!==d.length)throw Error('Overhangs do not match '+id);
  const axleTracks=d.tracks.map(mm=>mm/1000);
  const tyres=[sections[d.tyre],sections[d.rearTyre??d.tyre]];
  const diameters=tyres.map(([mm,ar,rim,od])=>(od??(rim*25.4+2*mm*ar/100))/1000);
  return {tyreW:tyres.map(([mm])=>mm),tyreProfile:tyres.map(([,ar,rim])=>[ar,rim]),
    tyreDiameters:diameters,wheelR:diameters[1]/2,
    dimensions:d,bodyLength:d.length/1000,wheelbase:d.base/1000,axleTracks,
    tw:(axleTracks[0]+axleTracks[1])/2,dualRear:d.dual};
}
