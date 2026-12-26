// The stored rimStyle is an index. Append new choices, never reorder old ones.
export const rimStyles=[
  'factory','five','six','seven','split','multi','rally',
  'deepMesh','hexMesh','wideFork','splitEight','cutFork',
  'broadSix','lipTen','cutTen','slimTwin','dishedSix',
  'twinSix','bracedTwelve','splitFive','sweptTen',
  'straightSixteen','deepFive','sweptThree','roundEight',
  'factoryB','factoryC','factoryD',
];

const factoryLetters={factory:'A',factoryB:'B',factoryC:'C',factoryD:'D'};
export function wheelFace(sp,style){
  const key=Number.isInteger(style)&&rimStyles[style]||'factory';
  const letter=factoryLetters[key];
  return letter?'oem-'+sp.id+'-'+letter:key;
}

// A section is [distance from centre, tangential offset, half width], in rim radii.
// Mirrored sections form pairs, forks or latticework. Lip width, step and dish
// are also fractions of radius. See reference/blueprints/车型基准.md for model/trim choices.
const spoke=(count,sections,details)=>({count,sections,...details});
const twins=(count,sections,details)=>spoke(count,sections,{paired:true,...details});
// Fit castings. Extra section values give the half-width of the front land,
// its crown in mm, and its offset towards the outside of a pair. The last
// two allow the shoulder to move independently of the diamond-cut surface.
const fitRim=(sections,details)=>spoke(5,sections,{
  paired:true,lugs:4,pcd:.100,lugPhase:0,phase:Math.PI,flangeHeight:.017,
  hub:.35,lip:.052,step:.014,dish:.05,cap:.14,capTint:1.3,emblem:'H',
  ...details
});
const mesh=(count,spread,details)=>twins(count,[
  [.25,.012,.034],[.41,spread*.24,.027],[.64,spread*.67,.023],[.91,spread,.019]
],details);
// 原厂造型参考
// e90  BMW 335i M-sport 193M. Five twin spokes interleaved with single blades.
//      https://bmwoemwheels.com/rim-models/bmw-wheel-style-193/
// m3g80  G80 Competition 826M. https://www.bmw-m.com/en/topics/magazine-article-pool/bmw-m3-m4-rims-wheels.html
// gryaris  GR Yaris Circuit Pack, forged BBS. https://global.toyota/en/newsroom/toyota/30976389.html
const mDouble68=(dish,spread=.136)=>twins(5,[[.29,.068,.062],[.53,.089,.047],[.83,.122,.043],[.95,spread,.060]],{
  oemName:'68M · 17″',hub:.356,dish,lip:.078,step:.038
});
const mDouble67=spread=>twins(10,[[.26,.034,.039],[.58,.065,.025],[.96,spread,.033]],{
  oemName:'67M · 18″',hub:.298,dish:.110,lip:.063,step:.033
});
// Stamped disc with narrow ventilation slots on both competition base cars.
const ek9Steel=spoke(16,[[.34,0,.071],[.56,0,.111],[.73,0,.101],[.815,0,.155]],
  {hub:.43,lip:.185,step:.042,dish:.085,ridge:.12});
const ek9Alloy=spoke(7,[[.26,0,.118],[.44,0,.091],[.81,0,.077],[.93,0,.108]],{hub:.345,lip:.11,step:.039,dish:.042});
const factory={
  e60535d:pair(5,.278,.067,{hub:.354,dish:.064,ridge:.37}),
  cl7:spoke(9,[[.275,0,.093],[.54,0,.066],[.79,0,.051],[.972,0,.077]],{hub:.343,lip:.064,dish:.072}),
  r53:blade(8,.083,.086,{lugs:4,hub:.391,lip:.092,ridge:.30}),
  e46330ci:twins(5,[[.25,.052,.059],[.58,.084,.037],[.94,.152,.051]],{step:.04,lip:.093,dish:.085}),
  e46330cd:mDouble68(.09),
  e46325i:blade(7,.084,.056,{lip:.089,dish:.066,hub:.341}),
  e46330i:mDouble68(.085,.133),
  e46325it:blade(10,.058,.046,{lip:.087,dish:.065,hub:.337}),
  e46330it:mDouble68(.096,.14),
  e46325ti:pair(5,.202,.054,{lip:.074,dish:.062}),
  e46325tilci:pair(5,.158,.061,{oemName:'97M · 17″',lip:.073,dish:.091,step:.043}),
  e46m3:mDouble67(.079),
  e46330cicab:mDouble68(.089,.138),
  e46m3cab:mDouble67(.081),
  e82135i:pair(5,.175,.052,{channel:true,lip:.058,dish:.112}),
  nb1:spoke(5,[[.31,0,.121],[.57,0,.095],[.916,0,.133]],{lugs:4,hub:.352,lip:.108,dish:.059}),
  nb8:blade(5,.122,.081,{lugs:4,hub:.337,lip:.098,ridge:.33}),
  nc1:blade(10,.064,.041,{hub:.321,lip:.071,ridge:.45,dish:.038}),
  // 日规 RS 的 17 英寸十辐。中期改为立体辐面，后期沿用轮廓，改深枪灰色。
  nc2:spoke(10,[[.28,0,.071],[.48,.012,.05],[.77,.022,.042],[.955,.026,.067]],{hub:.325,lip:.059,ridge:.48,dish:.061}),
  nc:spoke(10,[[.28,0,.071],[.48,.012,.05],[.77,.022,.042],[.955,.026,.067]],{hub:.325,lip:.059,ridge:.48,dish:.064}),
  // S 和 Limited 为八辐。日规 Spirit Racing 标配 17 英寸 RAYS 六辐锻造轮。
  nd115:blade(8,.066,.050,{lugs:4,hub:.352,dish:.056,lip:.072,ridge:.44}),
  nd120:blade(8,.068,.042,{lugs:4,hub:.325,dish:.077,lip:.065,ridge:.45}),
  nd215:blade(8,.065,.048,{lugs:4,hub:.349,dish:.062,lip:.071,ridge:.43}),
  nd220:blade(8,.066,.042,{lugs:4,hub:.328,dish:.081,lip:.064,ridge:.45}),
  nd315:blade(8,.062,.046,{lugs:4,hub:.354,dish:.061,lip:.067,ridge:.42}),
  nd320:blade(8,.064,.039,{lugs:4,hub:.321,dish:.074,lip:.062,ridge:.43}),
  nd:blade(6,.115,.094,{lugs:4,hub:.34,dish:.091,lip:.096,ridge:.34}),
  nd12r:blade(6,.115,.094,{lugs:4,hub:.34,dish:.091,lip:.096,ridge:.34,cutLip:true}),
  nd1rf:blade(8,.068,.042,{lugs:4,hub:.325,dish:.079,lip:.064,ridge:.46}),
  nd2rf:blade(8,.066,.042,{lugs:4,hub:.328,dish:.083,lip:.063,ridge:.46}),
  nd3rf:blade(8,.064,.039,{lugs:4,hub:.321,dish:.076,lip:.061,ridge:.44}),
  gti7:spoke(5,[[.28,0,.149],[.49,.028,.096],[.76,.102,.123],[.97,.145,.202]],{hub:.307,lip:.05,dish:.064,ridge:.32}),
  // Golf R Cadiz 18 英寸，五根带黑槽的直辐。见 Volkswagen-Golf-R-Mk7/photos/cadiz-jp-2014.jpg。
  golf7r:spoke(5,[[.27,0,.112],[.47,0,.108],[.86,0,.146],[.977,0,.172]],{lip:.048,hub:.302,dish:.049,channel:true}),
  // Focus RS 19 英寸铸造轮，十组细双辐。
  focusrs:twins(10,[[.28,.043,.028],[.56,.062,.024],[.96,.091,.032]],{lip:.055,hub:.315,dish:.061}),
  prado14:pair(6,.197,.078,{lugs:6,hub:.418,lip:.12,dish:.103}),
  // Honda am_it0107040（前期制动剖面）、am_it0409007/008（后期整车）。17×7JJ，五组双辐。
  dc5:twins(5,[[.26,.078,.084],[.42,.092,.061],[.70,.155,.043],[.946,.19,.048]],
    {pcd:.1143,hub:.35,lip:.057,dish:.074,step:.024,cap:.146,emblem:'H'}),
  dc5fl:twins(5,[[.27,.066,.075],[.43,.082,.057],[.69,.131,.046],[.944,.152,.066]],
    {pcd:.1143,hub:.321,lip:.061,dish:.074,step:.026,cap:.112,emblem:'H'}),
  // Honda am_it0409027，17×7JJ 五辐，辐条沿外缘收窄。
  dc5s:spoke(5,[[.26,0,.142],[.40,0,.119],[.72,0,.084],[.949,0,.078]],
    {pcd:.1143,hub:.342,lip:.056,dish:.063,step:.022,cap:.135,emblem:'H',ridge:.42}),
  eg6:blade(6,.118,.086,{lugs:4,hub:.365,lip:.132,step:.041}),
  // RNN14 14×6J，四孔宽五辐。日产 Heritage 420 号量产车。
  gtir:spoke(5,[[.31,0,.229],[.51,0,.187],[.76,0,.158],[.92,0,.204]],
    {lugs:4,hub:.42,cap:.146,capTint:.53,lip:.103,step:.034,dish:.048,channel:true}),
  evo3:blade(15,.045,.032,{lugs:4,hub:.372,lip:.113,step:.054}),
  e87120i:blade(7,.095,.064,{hub:.346,lip:.071,dish:.083}),
  r1:twins(5,[[.156,.029,.037],[.45,.055,.023],[.92,.172,.031]],{lugs:1,hub:.191,dish:.045}),
  cf450sr:spoke(5,[[.156,0,.061],[.46,.045,.034],[.93,.114,.046]],{lugs:1,hub:.196,dish:.044}),
  zx820rr:twins(3,[[.165,.019,.066],[.48,.067,.04],[.93,.239,.047]],{lugs:1,hub:.205,dish:.046}),
  fv2653:spoke(10,[[.32,0,.135],[.5,0,.104],[.71,0,.07],[.9,0,.12]],{hub:.46,lip:.106,dish:.117,lugs:10}),
  fp1640:spoke(10,[[.34,0,.117],[.51,0,.115],[.74,0,.073],[.89,0,.11]],{hub:.45,lip:.118,dish:.101,lugs:10}),
  mt03:spoke(5,[[.16,0,.06],[.55,.058,.043],[.92,.117,.053]],{hub:.21,dish:.036,lugs:1}),
  mtb:spoke(32,[[.09,0,.005],[.95,.05,.005]],{hub:.09,lugs:1}),
  monkey125:spoke(5,[[.21,0,.102],[.53,0,.083],[.94,0,.098]],{hub:.26,dish:.048,lugs:1}),
  mc22:spoke(6,[[.19,0,.068],[.57,.026,.047],[.93,.051,.058]],{hub:.2,dish:.045,lugs:1}),
  sv650:spoke(5,[[.16,0,.065],[.48,0,.041],[.93,0,.052]],{hub:.2,dish:.035,lugs:1}),
  gsxr750:spoke(3,[[.19,0,.091],[.5,.068,.058],[.95,.135,.074]],{hub:.21,dish:.042,lugs:1}),
  vstrom650:mesh(16,.186,{hub:.21,dish:.06,lip:.071,lugs:1}),
  // Launch Edition polished Rattler, six fasteners and five broad spokes.
  vipervx:spoke(5,[[.27,0,.154],[.44,0,.097],[.76,0,.073],[.96,0,.126]],
    {hub:.327,lugs:6,lip:.066,dish:.10,ridge:.38,flangeHeight:.017}),
  // 2006 Z06. Approximate visible flange above the bead seat in metres.
  // Each paired spoke straddles a lug and converges at the lip.
  c6z06:twins(5,[[.27,.126,.062],[.40,.119,.048],[.77,.103,.041],[.93,.092,.056]],
    {hub:.295,lip:.096,dish:.093,ridge:.36,lugPhase:0,flangeHeight:.020,capTint:.88}),
  f458italia:spoke(5,[[.24,0,.146],[.43,0,.095],[.84,0,.055],[.99,0,.085]],{dish:.088,ridge:.48}),
  f458speciale:twins(5,[[.25,.067,.05],[.51,.098,.037],[.80,.152,.032],[.98,.235,.045]],{dish:.116,lip:.037}),
  a3rally:spoke(15,[[.27,0,.055],[.46,0,.033],[.79,0,.027],[.98,0,.043]],{hub:.335,lip:.062,dish:.075,step:.021}),
  // 323i M Sport 194M，七组平行双辐。https://bmwoemwheels.com/rim-models/bmw-wheel-style-194/
  e90323:twins(7,[[.31,.057,.054],[.45,.079,.054],[.75,.095,.051],[.96,.103,.061]],{
    hub:.35,lip:.065,dish:.076,cap:.124
  }),
  e90:twins(5,[[.28,.045,.045],[.42,.05,.036],[.78,.071,.032],[.96,.084,.039]],{
    lip:.051,dish:.081,hub:.338,intermediate:[[.30,0,.044],[.45,0,.021],[.96,0,.017]]
  }),
  m3g80:twins(5,[[.25,.051,.045],[.52,.146,.039],[.73,.252,.033],[.97,.315,.039]],{fork:.55,lip:.046,dish:.125}),
  // Audi Sport 46R. Five titanium arms framed by machined V branches.
  sq7:twins(5,[[.23,.093,.04],[.43,.113,.038],[.51,.147,.031],[.97,.386,.027]],{
    oemName:'46R · 22″',phase:Math.PI/5,hub:.261,lip:.039,step:.011,dish:.092,cap:.116,
    centreArm:[[.23,0,.091],[.44,0,.06],[.95,0,.05]],machined:true
  }),
  x7g07:pair(10,.122,.038,{hub:.343,lip:.071,dish:.055}),
  x6mf96:twins(5,[[.25,.063,.063],[.43,.097,.062],[.75,.203,.066],[.93,.27,.093]],{fork:.64,lip:.079,channel:true}),
  taycan:spoke(5,[[.26,0,.115],[.49,.05,.126],[.74,.135,.198],[.96,.195,.28]],{lip:.056,ridge:.28,channel:true}),
  broncoraptor:spoke(6,[[.32,0,.15],[.51,0,.099],[.72,0,.105],[.87,0,.164]],{hub:.39,lip:.18,bolts:24,step:.054,channel:true,lugs:6}),
  // 2014 日规 VA Type S 的 BBS 锻造双五辐与 GT-S 的宽双五辐。
  wrxsti:twins(5,[[.26,.06,.043],[.47,.095,.038],[.71,.146,.032],[.97,.192,.047]],{hub:.31,lip:.061,dish:.088,ridge:.39}),
  wrx:twins(5,[[.27,.075,.064],[.48,.098,.057],[.78,.122,.067],[.97,.162,.097]],{hub:.335,lip:.056,dish:.063,ridge:.31}),
  ep3:spoke(7,[[.25,0,.11],[.46,0,.085],[.82,0,.066],[.954,0,.096]],{hub:.332,lip:.074,dish:.054,ridge:.36}),
  ep3fl:spoke(7,[[.25,0,.11],[.46,0,.085],[.82,0,.066],[.954,0,.096]],{hub:.332,lip:.074,dish:.058,ridge:.36}),
  fd2:spoke(7,[[.25,0,.108],[.43,0,.083],[.79,0,.055],[.962,0,.084]],{hub:.314,lip:.067,step:.028,dish:.061,ridge:.39}),
  // FL5 reverse rim, Honda 2022 press photograph 007. Five pairs of straight, tapering spokes.
  fl5:twins(5,[[.293,.108,.055],[.367,.126,.052],[.55,.191,.034],[.884,.312,.023],[.957,.354,.035]],{
    lugs:5,pcd:.120,lugPhase:.5,phase:Math.PI,hub:.315,lip:.043,step:.017,dish:.084,cap:.139,capColor:0xca1229,emblem:'H'
  }),
  ek9:ek9Alloy,ek9race:ek9Steel,ek9fl:ek9Alloy,ek9flrace:ek9Steel,ek9rx:ek9Alloy,
  // 日规运动轮组，照片及配置见 Honda-Fit-GD3/docs/README.md。
  // GD3 1.5S / 1.5W 15×6JJ. Parallel cutouts and a recess on each tip.
  fit01:fitRim([
    [.31,.097,.096,.094,-.3],[.39,.139,.104,.098,.75],[.445,.145,.089,.082,2],[.55,.146,.082,.078,3.75],
    [.82,.153,.082,.077,2.1],[.98,.161,.089,.082,0]
  ],{oemName:'1.5S',phase:0,hub:.34,lip:.041,tipRecess:true}),
  // GE8 RS 5MT 16×6J. Narrow slots and broad, bevelled shoulders.
  fit08:fitRim([
    [.35,.11,.108,.104,-.3],[.405,.131,.117,.093,1],[.465,.133,.111,.076,2.6],
    [.565,.136,.104,.061,4.4],[.83,.149,.106,.067,3.6],[.97,.159,.122,.075,0]
  ],{oemName:'RS',hub:.378,lip:.058,dish:.059}),
  // GK5 RS 2017. A narrow dark rib separates adjacent pairs of milled blades.
  fit14:fitRim([
    [.181,.057,.056,.053,.16],[.294,.088,.085,.033,.16],[.39,.108,.09,.042,1.8],[.565,.124,.087,.067,3.4],
    [.728,.148,.087,.071,3.1],[.816,.168,.092,.068,1.8,.012],[.98,.194,.095,.076,0]
  ],{oemName:'RS',hub:.312,cap:.13,capTint:.045,lip:.043,machined:true,cutCentre:.204,
    intermediate:[[.29,0,.04],[.45,0,.028],[.842,0,.044],[.96,0,.082]]}),
  // GS4 RS. Black hub with separate, bright V-shaped lands tapering to a point.
  fit20:fitRim([
    [.323,.1,.099,.009,-.26],[.414,.112,.11,.027,1.3],[.562,.128,.12,.038,3.3],
    [.714,.15,.107,.042,4.5],[.875,.174,.096,.051,3.2],[.97,.183,.106,.061,0]
  ],{oemName:'RS',cap:.135,capTint:.036,lip:.046,machined:true,dish:.074}),
  s2000:spoke(5,[[.265,0,.134],[.44,0,.081],[.78,0,.072],[.95,0,.102]],{lip:.086,dish:.057,ridge:.34}),
  na6:spoke(7,[[.29,0,.128],[.52,0,.084],[.79,0,.066],[.91,0,.092]],{hub:.35,lip:.14,step:.058,lugs:4}),
  na8:mesh(14,.33,{lip:.15,step:.073,cap:.24,lugs:4}),
  gryaris:twins(5,[[.25,.047,.043],[.47,.117,.043],[.73,.184,.037],[.96,.276,.057]],{lip:.062,dish:.095,channel:true}),
  // ZN6 GT Limited 17×7J，双五辐切削亮面。见 Toyota-GT86/photos/uk-wheel.jpg。
  gt86:twins(5,[[.254,.065,.046],[.45,.076,.042],[.88,.114,.055],[.982,.122,.063]],{hub:.307,dish:.08,lip:.056,ridge:.34}),
  cayman98727:twins(5,[[.28,.061,.062],[.54,.086,.044],[.81,.13,.038],[.961,.158,.056]],{hub:.34,lip:.058,dish:.085,ridge:.39}),
  cayman987:spoke(5,[[.27,0,.135],[.43,0,.119],[.78,0,.073],[.965,0,.121]],{hub:.305,lip:.058,dish:.103,ridge:.36}),
  rx8:spoke(5,[[.265,0,.121],[.52,0,.092],[.83,0,.108],[.974,0,.15]],{hub:.307,lip:.059,dish:.092,ridge:.31}),
  gr86:spoke(10,[[.254,0,.066],[.45,0,.048],[.84,0,.042],[.99,0,.066]],{lip:.047,dish:.088}),
  f45tourer:twins(5,[[.28,.078,.063],[.51,.111,.072],[.78,.176,.068],[.96,.23,.089]],{hub:.35,lip:.075,dish:.04}),
  f60jcw:spoke(5,[[.27,0,.112],[.47,.012,.078],[.78,.036,.078],[.96,.064,.105]],{hub:.34,lip:.075,dish:.055,lugs:5}),
  // Corolla E150，15 英寸钢圈配银色全轮罩，五孔固定。
  sedan05:spoke(8,[[.34,0,.137],[.53,0,.096],[.74,0,.087],[.908,0,.134]],{hub:.399,lip:.125,dish:.034,lugs:5}),
  pickup15:twins(6,[[.31,.06,.058],[.50,.092,.058],[.74,.123,.049],[.93,.186,.073]],{hub:.375,lip:.097,dish:.082,lugs:6}),
  hiace200:spoke(8,[[.39,0,.125],[.59,0,.095],[.84,0,.128]],{hub:.42,lip:.155,step:.04,dish:.065,lugs:6}),
  van20:spoke(16,[[.45,0,.105],[.615,0,.065],[.734,0,.063],[.86,0,.11]],{hub:.545,lip:.19,step:.05,dish:.094,lugs:6}),
  // 2012 Aqua S，15 英寸钢轮的八孔原厂轮罩。见 Toyota-Aqua/photos/side.jpg。
  hybrid12:spoke(8,[[.40,0,.153],[.54,.005,.148],[.76,.014,.188],[.89,.023,.241]],{hub:.42,lip:.139,lugs:4,dish:.025,ridge:.43,cap:.145,hex:true}),
  nhw20:spoke(6,[[.29,0,.138],[.53,0,.096],[.78,.018,.117],[.92,.032,.17]],{hub:.37,lip:.122,dish:.042,ridge:.32}),
  liftback10:spoke(5,[[.36,0,.2],[.54,.02,.18],[.78,.065,.235],[.91,.104,.299]],{hub:.45,lip:.12,dish:.038,ridge:.26}),
  city13:spoke(6,[[.29,0,.143],[.51,.024,.083],[.78,.06,.091],[.95,.079,.143]],{hub:.36,lip:.098,lugs:4}),
  zc31s:blade(10,.098,.067,{hub:.32,lip:.078,lugs:5}),
  utility16:twins(5,[[.29,.076,.075],[.52,.125,.098],[.8,.21,.104],[.93,.246,.13]],{hub:.39,lip:.101,dish:.048}),
  // RM4 24G (2012). Five narrow slots line up with the lugs. The polished
  // faces widen towards the rim. See Honda-CR-V-RM4/photos/wheel-detail.jpg.
  crv:twins(5,[[.29,.101,.08,.04,-.5],[.54,.128,.094,.065,2.7,-.014],[.962,.259,.204,.151,.9,.04]],{
    hub:.316,lip:.052,step:.018,dish:.097,phase:Math.PI,lugPhase:0,cap:.16,capTint:.72,oemName:'24G · 17″'
  }),
  gt93:spoke(5,[[.28,0,.17],[.48,0,.11],[.74,0,.115],[.925,0,.156]],{hub:.355,lip:.112,dish:.079}),
  tour01:spoke(5,[[.27,0,.165],[.52,0,.118],[.82,0,.082],[.965,0,.126]],{lip:.074,step:.03,ridge:.3}),
  r32:spoke(5,[[.26,0,.134],[.44,0,.108],[.72,0,.084],[.908,0,.12]],{lip:.122,dish:.093,step:.043}),
  r34:spoke(6,[[.245,0,.118],[.39,0,.085],[.77,0,.065],[.96,0,.082]],{lip:.061,dish:.125,ridge:.32}),
  r35:twins(7,[[.28,.062,.053],[.46,.079,.045],[.79,.107,.032],[.96,.124,.046]],{lip:.054,dish:.103,ridge:.44}),
  sport95:spoke(5,[[.25,0,.122],[.39,0,.094],[.81,0,.08],[.95,0,.087]],{lip:.084,step:.051,dish:.095,channel:true}),
  saloon03:twins(5,[[.25,.062,.058],[.41,.079,.046],[.79,.111,.051],[.95,.141,.068]],{lip:.082,dish:.066}),
  grs184:twins(5,[[.27,.062,.056],[.46,.092,.051],[.8,.146,.047],[.955,.188,.069]],{hub:.32,lip:.068,dish:.085,ridge:.39}),
  majesta04:spoke(14,[[.285,0,.066],[.42,0,.057],[.75,0,.045],[.955,0,.063]],{hub:.344,lip:.061,dish:.071,ridge:.39}),
  // Stylised faces for the commercial models. Tyre and rim sizes live in wheel-fitment.
  campervan:spoke(6,[[.36,0,.19],[.58,0,.14],[.8,0,.115],[.94,0,.145]],{hub:.4,lip:.125,step:.05,dish:.085,lugs:6}),
  bus:spoke(10,[[.32,0,.105],[.52,0,.085],[.74,0,.075],[.9,0,.1]],{hub:.44,lip:.115,step:.04,dish:.085,lugs:10}),
  logtruck:spoke(10,[[.3,0,.115],[.5,0,.09],[.72,0,.08],[.88,0,.105]],{hub:.42,lip:.12,step:.045,dish:.115,lugs:10}),
  stocktruck:spoke(10,[[.31,0,.11],[.51,0,.088],[.73,0,.078],[.89,0,.102]],{hub:.43,lip:.118,step:.042,dish:.105,lugs:10}),
  milktruck:spoke(10,[[.32,0,.108],[.52,0,.086],[.74,0,.077],[.9,0,.1]],{hub:.43,lip:.116,step:.04,dish:.09,lugs:10}),
  containertruck:spoke(10,[[.3,0,.113],[.5,0,.09],[.72,0,.08],[.88,0,.104]],{hub:.42,lip:.119,step:.044,dish:.11,lugs:5}),
  tractor:spoke(8,[[.3,0,.24],[.52,0,.17],[.75,0,.13],[.92,0,.17]],{hub:.4,lip:.11,dish:.15,lugs:8,cap:.3}),
};

// B/C/D are per-car alternatives inspired by period trims, race and accessory
// wheels. Widths, sweep, branching and hardware vary independently of finish.
function blade(count,half,tip,details={}){
  const sweep=details.sweep??0;
  return spoke(count,[[.28,0,half*1.38],[.46,sweep*.19,half],[.76,sweep*.71,tip],[.94,sweep,tip*1.31]],details);
}
function pair(count,spread,half,details={}){
  return twins(count,[[.27,half,half*1.17],[.44,half+.024,half],
    [.77,spread*.72,half*.84],[.97,spread,half*1.1]],details);
}
function vents(count,hub,lip,details={}){
  const half=.81/count;
  return spoke(count,[[hub-.02,0,half*1.63],[hub+.075,0,half],
    [.92-lip,0,half*.97],[1-lip,0,half*1.65]],{hub,lip,step:.043,...details});
}
const silver=0xc4c9d0,graphite=0x666e78,black=0x424952,white=0xe1e2df,gold=0xcda461;
// 2013 SRT Viper brochure, wheels 4 and 5 share the Venom forging.
const venom=machined=>twins(6,[[.30,.071,.066],[.44,.086,.049],[.74,.137,.037],[.96,.185,.063]],
  {hub:.322,lip:.058,dish:.112,flangeHeight:.017,color:graphite,machined});
const ndOptions=(dish,lip)=>[
  pair(4,.294,.055,{dish,color:silver}),blade(10,.056,.032,{lip,ridge:.3}),blade(6,.092,.056,{dish,lip:.115,color:gold})
];
const e46Alternatives=dish=>[
  pair(5,.175+dish,.053,{dish,channel:true}),mesh(9,.238+dish,{dish,lip:.116}),blade(10,.059,.043,{dish,sweep:.025+dish,color:graphite})
];
const ek9Options=[
    blade(5,.109,.085,{ridge:.46,hub:.349,lip:.129,color:white}),
    blade(8,.068,.059,{lip:.133,step:.045,color:silver}),
    blade(10,.058,.05,{sweep:.042,lip:.082,color:graphite})
  ];
const factoryOptions={
  e60535d:[blade(10,.067,.04,{ridge:.36}),mesh(10,.318,{lip:.101}),pair(5,.193,.056,{channel:true,color:graphite})],
  cl7:[blade(5,.105,.073,{color:white}),pair(7,.148,.039,{lip:.086}),blade(10,.068,.05,{sweep:.083,color:graphite})],
  r53:[blade(5,.144,.126,{color:white}),blade(7,.109,.072,{channel:true}),mesh(8,.292,{lip:.129})],
  e46330ci:[mesh(10,.306,{lip:.145,step:.076}),blade(7,.097,.077,{dish:.114}),pair(5,.266,.047,{color:graphite})],
  e46330cd:[pair(5,.205,.058,{dish:.08,channel:true}),mesh(9,.321,{lip:.114}),blade(10,.062,.049,{sweep:.102,color:graphite})],
  e46325i:e46Alternatives(.062),
  e46330i:e46Alternatives(.067),
  e46325it:e46Alternatives(.072),
  e46330it:e46Alternatives(.077),
  e46325ti:e46Alternatives(.082),
  e46325tilci:e46Alternatives(.087),
  e46m3:e46Alternatives(.091),
  e46330cicab:e46Alternatives(.079),
  e46m3cab:e46Alternatives(.092),
  e82135i:[blade(10,.056,.046,{dish:.120}),pair(7,.147,.037,{lip:.056}),mesh(8,.323,{color:black})],
  nb1:[blade(6,.119,.077,{lip:.125}),mesh(9,.324,{lip:.119,color:gold}),blade(8,.07,.051,{color:graphite})],
  nb8:[mesh(11,.305,{lip:.13}),blade(6,.091,.069,{color:white}),blade(8,.081,.058,{lip:.161,step:.084})],
  nc1:[pair(5,.208,.049,{lip:.086}),blade(6,.098,.073,{color:white}),mesh(8,.27,{lip:.108})],
  nc2:[pair(5,.224,.051,{lip:.082,ridge:.35,dish:.064}),blade(7,.096,.062,{lip:.074,dish:.052}),mesh(8,.284,{lip:.089,dish:.074})],
  nc:[blade(5,.115,.08,{dish:.066}),blade(10,.059,.044,{color:graphite}),pair(6,.18,.046,{channel:true})],
  nd115:ndOptions(.057,.072),nd120:ndOptions(.078,.065),
  nd215:ndOptions(.062,.071),nd220:ndOptions(.081,.064),nd315:ndOptions(.061,.067),nd320:ndOptions(.075,.062),
  nd:[pair(4,.294,.055,{color:silver}),blade(10,.056,.032,{ridge:.3}),blade(6,.092,.056,{lip:.115,color:gold})],
  nd12r:ndOptions(.089,.093),
  nd1rf:ndOptions(.083,.068),nd2rf:ndOptions(.080,.066),nd3rf:ndOptions(.082,.063),
  gti7:[pair(5,.301,.069,{color:black}),blade(10,.071,.055,{sweep:.128}),blade(5,.141,.093,{channel:true,ridge:.55})],
  focusrs:[pair(5,.247,.042,{lip:.05,dish:.068,color:black}),blade(10,.06,.042,{ridge:.41,color:silver}),mesh(5,.264,{lip:.065,color:graphite})],
  golf7r:[pair(5,.239,.047,{lip:.054,dish:.067,color:graphite}),blade(10,.064,.043,{ridge:.42,dish:.072}),mesh(5,.267,{lip:.083,color:black})],
  prado14:[blade(6,.152,.092,{lip:.142}),vents(12,.525,.143),pair(6,.17,.066,{bolts:24,lip:.155})],
  dc5:[blade(7,.098,.058,{color:white}),pair(5,.181,.044,{lip:.09}),blade(10,.064,.038,{color:graphite})],
  dc5fl:[blade(7,.092,.061,{lip:.073,dish:.08,color:white}),blade(6,.106,.068,{ridge:.35,dish:.086,color:silver}),
    blade(10,.059,.041,{lip:.079,dish:.063,color:graphite})],
  dc5s:[blade(6,.104,.069,{lip:.078,dish:.075,color:silver}),pair(5,.19,.052,{lip:.064,dish:.076}),
    blade(9,.075,.048,{ridge:.36,dish:.07,color:graphite})],
  eg6:[blade(5,.125,.09,{lip:.13}),mesh(9,.324,{step:.063}),blade(8,.079,.067,{color:white})],
  gtir:[blade(5,.11,.08,{color:white}),blade(10,.066,.045),blade(6,.11,.072,{color:gold})],
  evo3:[blade(6,.106,.074,{color:white}),blade(12,.057,.038,{brace:.595}),blade(5,.115,.077,{lip:.138,color:gold})],
  e87120i:[pair(5,.249,.061,{lip:.076}),blade(10,.069,.046,{ridge:.44}),blade(5,.133,.085,{channel:true})],
  r1:[blade(7,.05,.033,{hub:.21,sweep:.107}),pair(3,.212,.053,{hub:.19}),blade(10,.039,.028,{hub:.213,color:gold})],
  cf450sr:[pair(5,.191,.034,{hub:.193}),blade(6,.065,.041,{hub:.21}),blade(3,.083,.088,{hub:.205,sweep:.103})],
  zx820rr:[blade(5,.063,.035,{hub:.202,sweep:.095}),pair(5,.168,.03,{hub:.197}),blade(9,.043,.031,{hub:.21,color:silver})],
  vipervx:[
    venom(true),venom(false),
    // Sidewinder II has a narrow slot before the late Y split.
    twins(6,[[.31,.061,.043],[.50,.059,.032],[.61,.046,.045],[.71,.083,.032],[.96,.221,.041]],
      {hub:.332,lip:.048,dish:.116,flangeHeight:.017,color:black})
  ],
  c6z06:[
    blade(5,.113,.064,{lip:.048,ridge:.34}),
    pair(5,.27,.041,{color:graphite,channel:true,dish:.119}),
    pair(10,.118,.026,{color:black,lip:.059,dish:.111})
  ],
  f458italia:[
    blade(5,.066,.044,{ridge:.39,dish:.11,color:graphite}),
    pair(5,.238,.046,{lip:.057,dish:.125}),
    blade(10,.046,.034,{lip:.049,dish:.115,color:gold})
  ],
  f458speciale:[
    blade(5,.082,.049,{lip:.042,channel:true,color:black}),
    blade(10,.053,.039,{lip:.061,ridge:.42,color:graphite}),
    pair(5,.112,.036,{lip:.04,dish:.14,color:gold})
  ],
  a3rally:[
    vents(12,.465,.149,{brace:.624}),
    blade(6,.126,.094,{lip:.144,channel:true,color:graphite}),
    blade(16,.038,.033,{lip:.088,hub:.365,step:.042})
  ],
  e90323:[
    {...factory.e90,hub:.35,dish:.073,lip:.062},
    pair(5,.128,.057,{hub:.33,lip:.064,dish:.072}),
    blade(10,.048,.033,{hub:.31,lip:.056,dish:.095,color:graphite})
  ],
  e90:[
    pair(5,.11,.066,{hub:.351,lip:.076,dish:.061,channel:true}),
    pair(5,.267,.052,{lip:.067,ridge:.38,color:0xa4aab2}),
    pair(5,.34,.042,{lip:.046,dish:.096,color:graphite})
  ],
  m3g80:[
    pair(5,.279,.057,{lip:.046,channel:true,dish:.13,color:graphite}),
    pair(5,.162,.062,{lip:.074,dish:.114,color:silver}),
    mesh(10,.377,{lip:.06,dish:.128,color:gold})
  ],
  sq7:[
    blade(5,.154,.095,{oemName:'Tornado · 21″',sweep:.115,lip:.047,ridge:.31,color:silver}),
    twins(5,[[.26,.066,.063],[.44,.077,.058],[.94,.115,.064]],{oemName:'S · 20″',hub:.30,lip:.06,color:silver}),
    pair(10,.105,.026,{oemName:'10-Y · 20″',lip:.052,hub:.29,color:black})
  ],
  x7g07:[blade(10,.092,.051,{ridge:.4}),pair(5,.251,.074,{channel:true,color:graphite}),mesh(8,.336,{lip:.096,color:silver})],
  x6mf96:[
    pair(5,.171,.065,{lip:.049,channel:true,dish:.104,color:black}),
    pair(10,.101,.036,{lip:.063,dish:.11,color:graphite}),
    blade(5,.145,.116,{sweep:.076,ridge:.55,lip:.045,color:silver})
  ],
  taycan:[
    pair(10,.138,.032,{lip:.055,dish:.078,color:graphite}),
    spoke(5,[[.29,0,.168],[.6,.044,.085],[.83,.128,.225],[.95,.17,.31]],{lip:.083,color:black}),
    pair(5,.306,.054,{lip:.052,channel:true,color:silver})
  ],
  broncoraptor:[
    blade(6,.156,.126,{hub:.391,lip:.162,color:black}),
    pair(6,.166,.063,{hub:.371,lip:.177,bolts:18,color:graphite}),
    vents(12,.503,.183,{bolts:24,step:.079,color:0x3f4649})
  ],
  wrx:[
    blade(10,.065,.049,{dish:.066,sweep:.08,lip:.057,color:graphite}),
    pair(5,.249,.041,{channel:true,step:.047,lip:.062,color:black}),
    blade(7,.094,.089,{lip:.085,dish:.073,ridge:.46,color:silver})
  ],
  wrxsti:[
    blade(15,.046,.033,{lip:.086,dish:.095,color:graphite}),
    blade(10,.058,.051,{channel:true,step:.04,color:black}),
    pair(6,.181,.038,{lip:.074,dish:.081,color:silver})
  ],
  ep3:[blade(6,.103,.069,{color:white,ridge:.39}),pair(5,.172,.055,{lip:.076}),blade(10,.067,.042,{dish:.081,color:graphite})],
  ep3fl:[blade(6,.103,.069,{color:white,ridge:.39,dish:.06}),pair(5,.172,.055,{lip:.079}),blade(10,.067,.042,{dish:.087,color:graphite})],
  fd2:[blade(6,.104,.071,{color:white,ridge:.38}),pair(5,.191,.052,{lip:.073}),blade(10,.068,.046,{dish:.083,color:graphite})],
  fl5:[
    blade(6,.091,.063,{ridge:.43,dish:.106,color:white}),
    pair(5,.209,.046,{step:.037,lip:.062,color:graphite}),
    blade(10,.062,.039,{sweep:.054,dish:.093,color:silver})
  ],
  ek9:ek9Options,ek9race:ek9Options,ek9fl:ek9Options,ek9flrace:ek9Options,ek9rx:ek9Options,
  fit01:[
    // 2004 1.5W press car. A teardrop facet on each of the five broad spokes.
    fitRim([
      [.372,0,.232,.003,-.3],[.409,0,.249,.003,0],[.431,0,.212,.003,0],[.485,0,.177,.004,0],
      [.517,0,.169,.022,.5],[.572,0,.156,.072,2.3],[.71,0,.147,.099,3],[.835,0,.155,.118,2.1],[.95,0,.172,.132,0]
    ],{oemName:'1.5W',paired:false,teardrop:true,hub:.393,lip:.07,cap:.15,dish:.06,color:0xe1e5eb}),
    vents(12,.5,.135),
    mesh(9,.31,{lip:.128,step:.058,color:graphite})
  ],
  fit08:[
    // GE8 RS 选装与运动风格:白色七辐、开槽十辐、宽双五辐。
    blade(7,.105,.076,{hub:.33,lip:.09,color:white}),
    blade(10,.06,.048,{dish:.1,color:graphite}),
    pair(5,.2,.05,{lip:.068,dish:.08})
  ],
  fit14:[
    // GK5 RS 语境:白色双五辐、深凹十辐与金色六辐。
    pair(5,.19,.055,{hub:.33,lip:.075,color:white}),
    blade(10,.055,.042,{dish:.108,color:graphite}),
    blade(6,.115,.078,{lip:.1,color:gold})
  ],
  fit20:[
    // HOME 15-inch full wheel cover, concealing the steel wheel's four lugs.
    fitRim([
      [.195,.056,.055,.042,-.3],[.306,.088,.086,.069,.8],[.425,.121,.103,.081,1.3],
      [.625,.169,.126,.095,3.8],[.798,.167,.132,.108,3],[.96,.149,.142,.113,0]
    ],{oemName:'HOME',hub:.258,lip:.057,covered:true,cap:.125,dish:.034,color:0xd6dbe0}),
    spoke(5,[[.34,0,.19],[.58,.02,.16],[.85,.1,.17],[.97,.15,.21]],{hub:.42,lip:.065,channel:true,color:graphite}),
    blade(10,.052,.036,{lip:.06,dish:.09,color:silver})
  ],
  s2000:[
    pair(5,.136,.042,{hub:.327,lip:.089,dish:.077}),
    blade(10,.049,.042,{lip:.082,channel:true,color:graphite}),
    pair(5,.233,.039,{hub:.331,lip:.065,color:0x929ba1})
  ],
  na6:[
    vents(12,.448,.164,{cap:.215,color:silver}),
    blade(8,.092,.072,{hub:.353,lip:.145,step:.067,color:graphite}),
    pair(5,.196,.047,{hub:.328,lip:.119,dish:.075,color:white})
  ],
  na8:[
    blade(7,.095,.073,{hub:.359,lip:.158,step:.063,ridge:.51,color:silver}),
    vents(8,.434,.178,{cap:.208,color:graphite}),
    blade(5,.104,.084,{hub:.354,lip:.146,step:.062,color:white})
  ],
  gryaris:[
    blade(9,.073,.051,{lip:.057,ridge:.48,color:graphite}),
    vents(12,.418,.119,{color:white}),
    blade(10,.06,.037,{lip:.081,dish:.107,color:black})
  ],
  gt86:[
    blade(10,.062,.034,{lip:.063,dish:.074,color:graphite}),
    pair(6,.142,.043,{lip:.062,hub:.312,color:0xaaaaae}),
    blade(6,.103,.066,{lip:.077,dish:.124,color:0xa78861})
  ],
  rx8:[
    pair(5,.166,.051,{lip:.064,hub:.322,color:graphite}),
    blade(10,.072,.048,{sweep:.039,lip:.067,dish:.093,color:silver}),
    blade(6,.109,.078,{lip:.082,dish:.124,color:0xad8754})
  ],
  gr86:[
    pair(5,.191,.052,{channel:true,lip:.081,color:graphite}),
    pair(10,.109,.027,{lip:.056,dish:.095,color:black}),
    blade(7,.074,.047,{sweep:.053,lip:.056,dish:.086,color:0xb3936d})
  ],
  f45tourer:[
    blade(5,.146,.115,{sweep:.062,ridge:.4,lip:.08}),
    blade(10,.073,.054,{lip:.092,hub:.354}),
    pair(5,.265,.055,{lip:.073,channel:true,color:graphite})
  ],
  sedan05:[
    vents(12,.491,.138,{color:0x898f94}),
    blade(5,.151,.104,{lip:.114,hub:.37}),
    blade(8,.096,.071,{lip:.121,ridge:.42,color:silver})
  ],
  pickup15:[
    blade(6,.141,.119,{lip:.125,hub:.385,channel:true,color:graphite}),
    vents(12,.531,.155,{color:silver}),
    pair(6,.153,.056,{lip:.158,bolts:18,hub:.392,color:black})
  ],
  hiace200:[
    vents(12,.51,.16,{cap:.24,color:graphite}),
    blade(6,.144,.096,{lip:.12,hub:.41}),
    pair(6,.132,.062,{lip:.12,hub:.38,color:black})
  ],
  van20:[
    vents(12,.514,.166,{cap:.236,color:graphite}),
    blade(6,.137,.104,{lip:.116,hub:.402}),
    pair(6,.136,.064,{lip:.114,hub:.371,color:0x92979e})
  ],
  hybrid12:[
    blade(6,.125,.102,{sweep:.075,lip:.119,hub:.39}),
    vents(10,.512,.147,{cap:.209,color:graphite}),
    pair(5,.195,.063,{lip:.096,hub:.361,color:silver})
  ],
  nhw20:[
    blade(7,.119,.084,{lip:.083,hub:.358,dish:.051,color:graphite}),
    pair(5,.18,.056,{lip:.101,hub:.349,ridge:.36,color:silver}),
    vents(9,.481,.163,{cap:.212,color:0xabb4bd})
  ],
  liftback10:[
    blade(5,.122,.126,{lip:.118,hub:.401,ridge:.33,color:black}),
    blade(10,.076,.06,{sweep:.073,lip:.09,color:silver}),
    vents(8,.492,.141,{cap:.235,color:0xa7aeb3})
  ],
  city13:[
    blade(5,.126,.078,{hub:.34,lip:.116,color:silver}),
    pair(5,.154,.055,{lip:.096,channel:true,color:graphite}),
    vents(13,.483,.137,{color:0xb8c1c9})
  ],
  zc31s:[
    blade(5,.139,.081,{hub:.34,lip:.116,color:silver}),
    pair(5,.162,.059,{lip:.096,channel:true,color:graphite}),
    blade(7,.145,.089,{color:0xb8c1c9})
  ],
  utility16:[
    blade(5,.136,.12,{sweep:.045,hub:.365,lip:.092,color:silver}),
    blade(10,.081,.056,{ridge:.33,lip:.085,color:graphite}),
    pair(5,.152,.071,{channel:true,hub:.387,lip:.119,color:black})
  ],
  crv:[
    blade(10,.076,.056,{hub:.345,lip:.082,color:silver}),
    twins(5,[[.27,.052,.056],[.58,.08,.048],[.94,.12,.062]],{hub:.35,lip:.082,color:graphite}),
    pair(5,.158,.064,{channel:true,hub:.36,lip:.096,color:0xb2b8be})
  ],
  gt93:[
    blade(5,.092,.083,{lip:.094,channel:true,dish:.109,color:graphite}),
    mesh(12,.369,{lip:.129,bolts:24,step:.072}),
    pair(5,.14,.055,{lip:.087,dish:.112,color:0x939ca5})
  ],
  tour01:[
    blade(5,.114,.076,{lip:.11,dish:.083,ridge:.36}),
    pair(5,.204,.051,{lip:.084,hub:.34,color:graphite}),
    mesh(14,.361,{lip:.117,cap:.219,step:.061})
  ],
  r32:[blade(6,.097,.077,{lip:.115,color:silver}),mesh(12,.34,{lip:.14,bolts:24}),pair(5,.18,.046,{dish:.106,color:gold})],
  r34:[blade(5,.114,.088,{lip:.069,dish:.123}),pair(6,.127,.039,{lip:.082,color:graphite}),blade(10,.061,.046,{lip:.068,color:white})],
  r35:[blade(6,.099,.081,{lip:.064,dish:.129}),pair(5,.219,.047,{dish:.119,color:black}),blade(10,.065,.041,{lip:.071,ridge:.41})],
  sport95:[
    blade(6,.098,.075,{lip:.099,dish:.127,color:silver}),
    pair(5,.164,.041,{lip:.101,dish:.122,color:graphite}),
    blade(5,.083,.074,{lip:.147,step:.103,color:white})
  ],
  saloon03:[
    blade(5,.15,.129,{hub:.372,lip:.109,ridge:.49}),
    blade(15,.047,.04,{lip:.075,dish:.082}),
    pair(7,.159,.044,{lip:.087,dish:.078,color:graphite})
  ],
  cayman98727:[spoke(5,[[.31,0,.125],[.55,0,.104],[.94,0,.118]],{color:silver}),mesh(8,.315,{lip:.092,color:graphite}),blade(6,.127,.076,{color:black})],
  cayman987:[pair(5,.16,.052,{color:graphite}),mesh(8,.32,{lip:.08,color:silver}),blade(6,.137,.066,{color:black})],
  grs184:[blade(5,.146,.06,{color:silver}),mesh(8,.33,{lip:.1,color:graphite}),pair(6,.155,.051,{color:black})],
  majesta04:[pair(7,.168,.052,{lip:.078,color:silver}),mesh(8,.33,{lip:.12,dish:.09,color:graphite}),blade(6,.098,.06,{channel:true,color:black})],
  campervan:[
    vents(10,.478,.152,{color:graphite}),
    blade(6,.132,.106,{lip:.116,hub:.392,channel:true}),
    pair(6,.15,.062,{lip:.128,bolts:18,hub:.396,color:silver})
  ],
  bus:[
    vents(12,.48,.16,{cap:.23,color:graphite}),
    blade(10,.082,.058,{lip:.09,dish:.086}),
    pair(5,.172,.056,{lip:.1,channel:true,color:silver})
  ],
  logtruck:[
    blade(10,.088,.066,{lip:.098,hub:.41,color:silver}),
    vents(10,.49,.17,{cap:.242,color:0xb8bec4}),
    pair(6,.146,.06,{lip:.13,bolts:18,hub:.402,color:black})
  ],
  stocktruck:[
    vents(10,.486,.166,{cap:.236,color:0x9aa1a8}),
    blade(10,.085,.063,{lip:.094,dish:.1,color:silver}),
    pair(6,.15,.062,{lip:.126,bolts:18,hub:.4,color:graphite})
  ],
  milktruck:[
    blade(10,.084,.06,{lip:.092,hub:.408,color:0xd3d7da}),
    vents(10,.492,.164,{cap:.238,color:silver}),
    pair(5,.176,.056,{lip:.104,channel:true,color:graphite})
  ],
  fv2653:[blade(10,.092,.06,{hub:.44,dish:.118,color:silver}),
    vents(10,.472,.171,{cap:.27,color:silver}),pair(5,.194,.061,{hub:.41,color:graphite})],
  fp1640:[vents(10,.486,.177,{cap:.25,color:silver}),
    blade(10,.096,.068,{hub:.45,lip:.108,color:graphite}),pair(10,.116,.045,{lip:.08,color:silver})],
  mt03:[pair(5,.17,.039,{hub:.21,color:silver}),blade(7,.076,.039,{hub:.21,color:graphite}),mesh(10,.15,{hub:.21})],
  mtb:[28,24,36].map(n=>spoke(n,[[.09,0,.005],[.95,.05,.005]],{hub:.09})),
  monkey125:[blade(4,.052,.092,{hub:.26,color:silver}),mesh(12,.145,{hub:.26}),pair(5,.14,.045,{hub:.26,color:graphite})],
  mc22:[blade(3,.091,.099,{hub:.2,color:silver}),pair(3,.186,.06,{hub:.2,color:graphite}),blade(8,.049,.04,{hub:.21})],
  sv650:[blade(6,.061,.037,{hub:.21,color:graphite}),pair(5,.13,.031,{hub:.23,color:silver}),
    blade(7,.057,.04,{hub:.24,color:graphite})],
  gsxr750:[pair(3,.21,.045,{hub:.22,color:graphite}),blade(5,.064,.047,{hub:.23,color:silver}),
    blade(10,.041,.029,{hub:.21,color:graphite})],
  vstrom650:[mesh(18,.146,{hub:.215,color:silver}),blade(8,.047,.036,{hub:.25,color:graphite}),
    pair(6,.118,.027,{hub:.225,color:silver})],
  containertruck:[
    blade(10,.086,.064,{lip:.096,dish:.104,color:silver}),
    pair(10,.104,.04,{lip:.086,dish:.118,color:graphite}),
    vents(10,.488,.168,{cap:.24,color:0x9aa1a8})
  ],
  tractor:[
    vents(12,.46,.175,{cap:.28,color:0x8d9297}),
    blade(5,.148,.118,{lip:.15,hub:.42,color:silver}),
    mesh(8,.4,{lip:.14,cap:.3,bolts:24,step:.06,color:graphite})
  ],
  f60jcw:[
    blade(5,.128,.095,{sweep:.026,ridge:.38,lip:.075,color:graphite}),
    pair(5,.112,.048,{lip:.071,dish:.06,color:0xb8bec2}),
    blade(10,.071,.055,{lip:.088,hub:.34,color:black})
  ],
};

const classic={
  five:spoke(5,[[.25,0,.112],[.74,0,.082],[.95,0,.113]]),
  six:spoke(6,[[.25,0,.095],[.74,0,.078],[.95,0,.091]]),
  seven:spoke(7,[[.25,0,.09],[.74,0,.059],[.95,0,.088]]),
  split:twins(5,[[.26,.051,.05],[.46,.063,.048],[.95,.142,.046]]),
  multi:spoke(10,[[.25,0,.055],[.73,0,.038],[.95,0,.043]]),
  rally:spoke(12,[[.45,0,.125],[.63,0,.062],[.79,0,.057],[.91,0,.111]],{hub:.54,lip:.136}),
};

// 轮面实物参考仅供建模用。车库分组、选项和图像说明统一使用中英文代称。
// deB / BBS  https://bbs-japan.co.jp/en/products/
//   deepMesh = LM, hexMesh = Super RS, wideFork = RI-A, splitEight = RG-R, cutFork = FI-R
// jpR / RAYS  https://www.rayswheels.co.jp/en/products/brand/1 and /brand/2
//   broadSix = TE37 SAGA S-plus, lipTen = CE28N, cutTen = ZE40, slimTwin = G025, dishedSix = gramLIGHTS 57DR
// jpE / Enkei  https://enkei.com/product-category/wheels/racing/
//   twinSix = RPF1, bracedTwelve = NT03+M, splitFive = PF01, sweptTen = TS-10
// straightSixteen = OZ Racing Superturismo GT  https://www.ozracing.com/alloy-wheels/oz-racing/sport/superturismo-gt
// deepFive = WORK Meister S1 3P, sweptThree = Super ADVAN Racing SA3R, roundEight = RS Watanabe Eight Spoke R
const series=(brand,color,design)=>({brand,color,...design});
const aftermarket={
  deepMesh:series('deB',0xd1ab66,twins(10,[[.27,.017,.04],[.45,.046,.031],[.66,.132,.025],[.86,.208,.025]],{lip:.166,step:.086,bolts:30,dish:.045})),
  hexMesh:series('deB',0xc9c8c1,mesh(17,.354,{lip:.177,step:.114,bolts:34,cap:.245,hex:true})),
  wideFork:series('deB',0x9fa5ae,twins(5,[[.26,.05,.047],[.435,.085,.042],[.76,.22,.039],[.94,.322,.041]],{dish:.096})),
  splitEight:series('deB',0xbfc4c7,twins(8,[[.25,.018,.044],[.54,.073,.035],[.9,.207,.031]],{lip:.119,step:.038})),
  cutFork:series('deB',0x868b92,twins(5,[[.25,.06,.041],[.44,.127,.036],[.79,.245,.032],[.96,.347,.046]],{lip:.044,channel:true,dish:.12})),
  broadSix:series('jpR',0xb68a54,spoke(6,[[.258,0,.103],[.41,0,.096],[.81,0,.088],[.93,0,.11]],{lip:.113,step:.056,dish:.142,hub:.346})),
  lipTen:series('jpR',0xc0945b,spoke(10,[[.26,0,.061],[.42,0,.046],[.70,0,.039],[.91,0,.054]],{lip:.132,step:.063,dish:.095})),
  cutTen:series('jpR',0x75828f,spoke(10,[[.26,0,.079],[.44,0,.055],[.75,0,.045],[.966,0,.061]],{channel:true,lip:.069,dish:.131})),
  slimTwin:series('jpR',0x727982,twins(5,[[.25,.054,.041],[.48,.085,.031],[.78,.134,.027],[.992,.176,.031]],{lip:.04,dish:.123})),
  dishedSix:series('jpR',0x576169,spoke(6,[[.25,0,.126],[.50,.018,.083],[.86,.047,.073],[.974,.057,.109]],{dish:.155,lip:.062,ridge:.35})),
  twinSix:series('jpE',0xcdd1d6,twins(6,[[.26,.061,.045],[.42,.066,.037],[.775,.069,.036],[.90,.076,.047]],{lip:.14,step:.077,dish:.026})),
  bracedTwelve:series('jpE',0xb5bcc1,spoke(12,[[.269,0,.045],[.46,0,.034],[.77,0,.033],[.94,0,.043]],{brace:.635,lip:.093,step:.045})),
  splitFive:series('jpE',0xbcc3ce,twins(5,[[.25,.057,.052],[.38,.072,.046],[.7,.164,.035],[.96,.259,.043]],{lip:.073,dish:.06})),
  sweptTen:series('jpE',0x8b939c,spoke(10,[[.25,0,.064],[.48,.026,.055],[.82,.071,.045],[.99,.098,.062]],{lip:.038,ridge:.33})),
  straightSixteen:series('itO',0xe0e1df,spoke(16,[[.26,0,.049],[.55,0,.033],[.95,0,.036]],{lip:.086,step:.032})),
  deepFive:series('jpW',0xe1ded7,spoke(5,[[.245,0,.155],[.44,0,.122],[.69,0,.113],[.86,0,.154]],{lip:.188,step:.148,bolts:30,dish:.045})),
  sweptThree:series('jpA',0x646975,spoke(3,[[.26,0,.217],[.49,.055,.154],[.8,.143,.16],[.933,.184,.226]],{hub:.363,lip:.117,step:.083,cap:.215,ridge:.38})),
  roundEight:series('jpRW',0x666b70,spoke(8,[[.25,0,.102],[.43,0,.084],[.7,0,.069],[.87,0,.092]],{lip:.173,step:.146,dish:.044,hub:.344,ridge:.53})),
};

// The RHT shares the RS spoke patterns. Model the polished lip and
// recessed face as separate finishes, with the same barrel and offset.
for(const [id,base] of [['nc1rht','nc1'],['nc2rht','nc2'],['nc3rht','nc']]){
  const finish=face=>({...face,lip:(face.lip??.08)+.009,dish:(face.dish??.05)+.008});
  factory[id]=finish(factory[base]);
  factoryOptions[id]=factoryOptions[base].map(finish);
}

export const rimDesigns={...classic,...aftermarket};
for(const [id,stock] of Object.entries(factory)){
  const options=[stock,...factoryOptions[id]];
  for(const [i,letter] of Object.values(factoryLetters).entries()){
    rimDesigns['oem-'+id+'-'+letter]={...options[i],letter,lugs:stock.lugs??5};
  }
}
