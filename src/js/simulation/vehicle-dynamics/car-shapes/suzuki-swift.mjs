// Suzuki Swift 族（swiftShape：city 与 sport 共用车窗灯组轮廓）。
// 自 body-shapes.mjs 按车族拆分；条目为纯数据对象，聚合层 CAR_SHAPES spread 合并。


function swiftShape(sport){
  // 2007 Swift 五门三视图及俯视图，侧视按 2390 mm 轴距，正视按 1695 mm 车宽等比取点。
  // https://drawingdatabase.com/suzuki-swift-2007/
  // https://carblueprints.info/eng/prints/suzuki/suzuki-swift-5-door-2007
  const front=sport?1.95:1.94,height=sport?1.5:1.51;
  const frontSill=sport?.135:.163,chinRise=sport?.049:.063;
  const grille=[sport?.362:.382,.562,1.88];
  const chinSlope=(front-grille[2])/(grille[1]-frontSill-chinRise);
  const noseEdge=[[0,front],[grille[0],front],[.474,front-.046],[.657,front-.108],[.719,front-.159],[.797,front-.235]];
  // 灯底和下唇沿同一斜面，转角处的进气口也沿用这条折线。
  const archZ=1.596;
  const lampFoot=([x,z],y)=>{
    const foot=frontSill+chinRise*(z-archZ)/(front-archZ);
    return [x,y,z-chinSlope*(y-foot)];
  };
  const screen=[[.967,.995],[.403,1.412]];
  const [cowlZ,cowlY]=screen[0];
  return {
    rimColor:sport?0xc3c7cb:0x929aa0,sideTaper:0,sill:sport?.138:.164,frontSill,
    // 控制翼子板的镜面高光，使灯罩边界在车库小图中仍然清晰。
    archLiners:true,wrapGlass:true,paintRoughness:.54,
    // 轮拱上缘以上收向窗台。
    flankProfile:[[1.016,.658],[.995,.679],[.865,.755],[.676,.838],[.528,.8475],
      [.37,.838],[.25,.824],[.138,.79]],
    body:[[-1.815,.625,1.016],[-1.58,.8475,1.016,0,.34],[cowlZ,.8475,cowlY,0,.319],
      [1.36,.8475,.865,0,.189],[archZ,.8475,.676],[front,.688,.464]],
    rearProfile:{curve:[.356,.046],corner:.187,fold:[.74,.094],recess:.026,recessRow:3,
      rows:[[1.016,.15],[.676,.044],[.528,0],
        ...(sport?[[.32,.009],[.202,.046]]:[[.37,.021],[.28,.045]])]},
    noseEdge,chinRise,chinSlope,
    // 从中网到前挡的机盖折点，按半宽、高度、纵向位置排列。
    hoodSpine:[[.446,.792,1.724],[.46,.881,1.566],[.58,.94,1.36]],
    // 每行从内角到外角，灯底、腰线和灯顶转折沿用同一圈车漆边界。
    headlightRows:[
      [lampFoot(noseEdge[2],.554),lampFoot(noseEdge[4],.582)],
      [[.509,.695,1.728],[.724,.695,1.613]],
      [[.542,.781,1.631],[.725,.781,1.497]],
      [[.598,.831,1.504],[.677,.836,1.432]]
    ],
    upperGrille:[grille,[sport?.42:.429,.685,1.819]],
    glassCurve:{front:.018,rear:.012,side:[[.414,1.201,.016],[-.12,1.211,.021],[-.744,1.216,.016]],
      // 九个窗框点之后是前、中、后三个侧窗拱点。
      faces:[1,0,9, 2,1,9, 10,2,9, 3,2,10, 11,3,10, 4,3,11, 5,4,11,
        6,5,11, 7,6,11, 8,7,11, 10,8,11, 0,8,10, 9,0,10]},
    screenPlan:[.124,.074,.069,.093],rearGlassHalfWidth:.561,
    cabin:[[cowlY,.679,-1.535,cowlZ,.658,1.016],[height,.472,-1.098,.21,.47,1.487]],
    roofRoll:[1.418,1.04],
    roofline:[...screen,[.257,1.481],[-.315,height],[-.93,1.491],
      [-1.114,1.481],[-1.238,1.442],[-1.535,1.016]],
    glassRoof:[0,6],
    sideGlass:[...screen,[.193,1.416],[-.353,1.413],[-.91,1.398],
      [-1.011,1.383],[-1.026,1.348],[-.986,1.092],[-.949,1.04]]
  };
}

// Axles and body limits use the dimensioned chassis. Cab contours are
// simplified side-view samples, measured back from the foremost bumper.

export default {
  city13:swiftShape(false),
  zc31s:swiftShape(true),
  // 2016 XA40 GX，四视图与导出脚本见 reference/blueprints/Toyota-RAV4-2016/。
};
