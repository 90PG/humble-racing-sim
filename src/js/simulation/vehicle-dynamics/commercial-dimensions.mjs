// Dimensions in mm. The longitudinal origin in the simulator is midway between axles.
// The rear track of a dual assembly is measured at the centre of each pair.
// underrun: section height, depth and ground clearance of the rear guard.
// See reference/blueprints/车型基准.md for source links, model notes and tyre data.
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
    model:'Sprinter W906 313 CDI LWB high-roof camper',chassis:'NCV3 MY14 313 CDI',
    length:6961,width:1993,height:2815,front:1021,base:4325,rear:1615,
    tracks:[1710,1716],tyre:'235/65R16',dual:false,kerb:2245,
    // 170 HR drawing gives the rear overhang. NZ camper fittings are estimated.
    bodyEstimated:true
  },
  bus:{
    model:'Alexander Dennis Enviro200 11.5 m',chassis:'Enviro200 diesel',
    length:11500,width:2470,height:2860,front:2500,base:6500,rear:2500,
    tracks:[2090,1800],tyre:'245/70R19.5',dual:true,
    // Published nominal length / wheelbase take precedence. The brochure's
    // rounded overhangs total 11.6 m. Rear overhang, tracks and NZ body layout
    // are modelling estimates, never an operator-specific fleet specification.
    bodyEstimated:true
  },
  // FUSO NZ FV2440T chassis dimensions. NZ bodybuilder proportions are
  // modelling estimates, documented separately in reference/nz-commercial.
  logtruck:{
    model:'Shogun FV2440T 6×4 logging body',chassis:'FV84HT2FBA',cabFamily:'shogun',
    length:11320,width:2490,height:3200,front:1370,base:6380,rear:3570,
    tracks:[2075,1865],tyre:'275/70R22.5',dual:true,rearWidth:2485,tandem:1320,
    cabHeight:3175,kerb:7720,bodyEstimated:true,stake:2000,underrun:[120,80,530]
  },
  stocktruck:{
    model:'Shogun FV2440T 6×4 livestock body',chassis:'FV84HT2FBA',cabFamily:'shogun',
    length:11320,width:2490,height:3900,front:1370,base:6380,rear:3570,
    tracks:[2075,1865],tyre:'275/70R22.5',dual:true,rearWidth:2485,tandem:1320,
    cabHeight:3175,kerb:7720,bodyEstimated:true,
    crate:{length:8400,height:2700},underrun:[140,80,490]
  },
  milktruck:{
    model:'Shogun FV2440T 6×4 milk tanker',chassis:'FV84HT2FBA',cabFamily:'shogun',
    length:11320,width:2490,height:3650,front:1370,base:6380,rear:3570,
    tracks:[2075,1865],tyre:'275/70R22.5',dual:true,rearWidth:2485,tandem:1320,
    cabHeight:3175,kerb:7720,bodyEstimated:true,
    tank:{length:8250,width:2320,height:2180},underrun:[115,80,540]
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
  '235/65R16':[235,65,16],
  '245/70R19.5':[245,70,19.5],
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
