// 声浪架构（单声源）：内燃声只有参数合成一路——构建期 src/audio/bake-engine-lab.js 用
// 流体/管路求解器把每个工况点的循环压力波烘成 48 阶周期波网格（转速×负载，highCam/排气
// 旁通阀另立网格），运行时 473 的 createEngineLabVoice 按 rpm/负载四点双线性混合，同步
// 振荡器保持点火相位。旧的逐缸合成（Engine_Sim 移植）与谐波叠加回退连同「现有声浪/
// 参数合成」声源开关一起删除——'ev' 只是电机声，本就没有内燃声浪可切。
// 效果层与声源解耦，全部车共用同一张链路：
//   排气 makeExhaust：各缸排管=负反馈延迟环（1/4 波共振器，环内低通按 1.8 倍模数截断，
//   防止管路梳峰与发动机谐波重合的"尖叫共振"）→ 单程渡越 → 集排（反射×0.7、损耗×1.5）
//   → 消音室（前馈梳状腔室，腔长去相关以错开透射峰 + 吸音棉低通）。管长随负荷/转速热态
//   轻微伸缩。放炮/回火直接打进管路，带着排气的共振与颜色；涡轮啸叫/气流/泄压、变速箱
//   啸叫、断油限幅抖动也挂在同一条链上，与声源无关。
const F458_BANKS=[[[0,180,360,540],1,0],[[90,270,450,630],.96,0]];
// The two 90° V-twins fire 270° / 450° apart. The 750 uses an even-fire four.
function bikeSound(sport,pipe,order){
  return {labLevel:.12,bus:.48,drive:3.2,jitter:.76,
    banks:[[order??(sport?[0,180,360,540]:[0,270]),1,0]],body:sport?295:176,bodyGain:[3.8,1.6],
    resonance:sport?490:282,resonanceGain:1.8,mechanical:.043,muffleScale:.42,
    exhaust:{bank:sport?.56:.68,collector:.39,refl:.43,damp:.48,muffler:[.20,.13,.068],tailpipes:[pipe]},
    gas:1.22,inertia:sport?.13:.19,limiterBand:230};
}
function shogunSound(bank){
  return {diesel:true,labLevel:.17,bus:.45,drive:2.7,jitter:1.4,banks:[[[0,120,240,360,480,600],1,0]],
    body:72,bodyGain:[3.2,.9],resonance:105,resonanceGain:3.1,mechanical:.09,muffleScale:.71,
    exhaust:{bank,collector:1.1,refl:.36,damp:.6,muffler:[.31,.21,.13],tailpipes:[3.7],pipeMix:.7},
    turbo:{spool:[700,1320],time:.36,pitch:[250,880],gain:.02,airGain:.04,release:.011},
    gas:1.19,inertia:.66,limiterBand:75};
}
// Four-stroke road engines. The lab uses the actual firing angles, pipe lengths
// and engine dimensions for each model, including the two-bank sixes.
function roadSound(bank,collector,body,resonance,inertia,options={}){
  const {banks=[[[0,180,360,540],1,0]],turbo,cam,diesel=false}=options;
  return {bus:.46,drive:2.9,jitter:diesel?1.35:.97,banks,body,resonance,mechanical:diesel?.064:.034,
    gas:1.21,inertia,diesel,muffleScale:cam?.69:.61,
    exhaust:{bank,collector,refl:.49,damp:turbo?.58:.51,muffler:[.34,.23,.14],
      ...(turbo?{turbineCutoff:diesel?1140:1710}:{}),...(banks.length>1?{bankB:bank+.045,crossoverMix:.5}:{})},
    ...(turbo?{turbo:{spool:turbo,time:diesel?.34:.21,pitch:diesel?[290,860]:[425,1480],
      gain:.024,airGain:.042,release:diesel?0:.013}}:{}),
    ...(cam?{highCam:{onRpm:cam,offRpm:cam-200,onLoad:.45,offLoad:.35,
      intake:[342,585,.0118],exhaust:[135,370,.0105]}}:{})};
}
const SIX_BANKS=[[[0,240,480],1,0],[[120,360,600],1,0]];
const ENGINE_SOUND={
  sq7:roadSound(1.48,1.28,96,168,.47,{banks:[[[0,180,270,450],1,0],[[90,360,540,630],.97,.001]],diesel:true,turbo:[1000,2550]}),
  x7g07:roadSound(1.35,1.18,103,180,.41,{banks:[[[0,120,240,360,480,600],1,0]],diesel:true,turbo:[1200,2450]}),
  e60535d:roadSound(1.42,1.26,108,184,.435,{banks:[[[0,120,240,360,480,600],1,0]],diesel:true,turbo:[1150,2250]}),
  e90323:roadSound(1.22,1.08,189,451,.3,{banks:SIX_BANKS}),
  e46330ci:roadSound(1.24,1.11,181,437,.31,{banks:SIX_BANKS}),
  e46330cd:roadSound(1.34,1.2,119,203,.408,{banks:[[[0,120,240,360,480,600],1,0]],diesel:true,turbo:[1250,2330]}),
  e46325i:roadSound(1.2,1.12,189,448,.3,{banks:SIX_BANKS}),
  e46330i:roadSound(1.24,1.11,181,437,.31,{banks:SIX_BANKS}),
  e46325it:roadSound(1.2,1.12,189,448,.3,{banks:SIX_BANKS}),
  e46330it:roadSound(1.24,1.11,181,437,.31,{banks:SIX_BANKS}),
  e46325ti:roadSound(1.2,1.12,189,448,.3,{banks:SIX_BANKS}),
  e46325tilci:roadSound(1.2,1.12,189,448,.3,{banks:SIX_BANKS}),
  e46m3:roadSound(1.42,1.19,201,533,.34,{banks:SIX_BANKS}),
  e46330cicab:roadSound(1.24,1.11,181,437,.31,{banks:SIX_BANKS}),
  e46m3cab:roadSound(1.42,1.19,201,533,.34,{banks:SIX_BANKS}),
  e82135i:roadSound(1.32,1.02,172,392,.335,{banks:SIX_BANKS,turbo:[1300,2990]}),
  e87120i:roadSound(1.14,1.12,202,439,.278),
  cl7:roadSound(1.16,1.07,217,785,.243,{cam:5800}),
  crv:roadSound(1.14,1.05,206,735,.242,{cam:5400}),
  ep3:roadSound(1.07,.94,232,846,.218,{cam:6000}),
  ep3fl:roadSound(1.07,.94,232,846,.218,{cam:6000}),
  fd2:roadSound(1.1,.97,238,858,.214,{cam:5800}),
  fl5:roadSound(1.13,1.02,186,506,.235,{turbo:[1500,2600]}),
  dc5:roadSound(1.08,.93,234,842,.219,{cam:6000}),
  dc5fl:roadSound(1.08,.93,234,842,.219,{cam:6000}),
  dc5s:roadSound(1.14,1.02,218,768,.232),
  eg6:roadSound(1.06,.97,256,909,.207,{cam:5500}),
  fit01:roadSound(1.03,1.0,262,875,.215),
  fit08:roadSound(1.05,.99,258,886,.212),
  fit14:roadSound(1.06,.98,252,916,.206,{cam:5300}),
  fit20:roadSound(1.03,1.01,263,868,.21),
  r53:{...roadSound(.99,1.03,225,546,.24),blower:true},
  nb1:roadSound(1.12,1.07,196,408,.231),
  nb8:roadSound(1.15,1.09,204,415,.237),
  nc1:roadSound(1.17,1.02,191,462,.239),
  nc2:roadSound(1.18,1.02,192,467,.24),
  nc:roadSound(1.19,1.01,193,470,.24),
  nc1rht:roadSound(1.17,1.02,191,462,.239),
  nc2rht:roadSound(1.18,1.02,192,467,.24),
  nc3rht:roadSound(1.19,1.01,193,470,.24),
  nd115:roadSound(1.06,.94,212,532,.202),
  nd120:roadSound(1.14,1.03,190,480,.248),
  nd215:roadSound(1.06,.94,216,538,.201),
  nd220:roadSound(1.14,1.03,198,504,.233),
  nd315:roadSound(1.06,.94,216,538,.201),
  nd320:roadSound(1.14,1.03,198,504,.233),
  nd:roadSound(1.14,1.03,198,504,.233),
  nd12r:roadSound(1.18,1.06,210,528,.21),
  nd1rf:roadSound(1.14,1.03,190,480,.248),
  nd2rf:roadSound(1.14,1.03,198,504,.233),
  nd3rf:roadSound(1.14,1.03,198,504,.233),
  gti7:roadSound(1.18,1.08,179,358,.283,{turbo:[1450,3150]}),
  focusrs:roadSound(1.29,1.18,166,331,.32,{turbo:[1750,3650]}),
  golf7r:roadSound(1.23,1.12,177,351,.296,{turbo:[1650,3520]}),
  prado14:roadSound(1.41,1.32,153,301,.372,{banks:SIX_BANKS}),
  gtir:        roadSound(1.08,.98,169,398,.24,{turbo:[2400,4400]}),
  evo3:roadSound(1.15,.967,199,417,.245,{turbo:[2150,4100]}),
  r1:bikeSound(true,.423,[0,270,450,540]),
  cf450sr:bikeSound(false,.385,[0,270]),
  zx820rr:bikeSound(true,.526,[0,240,480]),
  fv2653:shogunSound(1.76),fp1640:shogunSound(1.64),
  mt03:bikeSound(false,.59,[0,180]),monkey125:bikeSound(false,.46,[0]),mc22:bikeSound(true,.51),
  sv650:bikeSound(false,.72),gsxr750:bikeSound(true,.49),vstrom650:bikeSound(false,.90),
  vipervx:{
    // Odd-fire 90° V10 with independent side pipes.
    bus:.54,drive:3.45,jitter:.8,banks:[[[0,144,288,432,576],1,0],[[90,234,378,522,666],.78,0]],
    pitchRpm:[650,6400,6450],body:205,bodyGain:[5.3,2.4],resonance:440,resonanceGain:1.25,
    mechanical:.026,muffleScale:.70,
    exhaust:{bank:1.35,bankB:1.38,collector:.89,refl:.46,damp:.56,muffler:[.40,.28,.18],
      crossoverMix:0,tailpipes:[.63,.65]},
    gas:1.17,inertia:.5
  },
  c6z06:{
    bus:.56,drive:3.7,
    jitter:1.0, // 循环间燃烧抖动指数（旧 pulse.j 口径，下同）
    // C6 Z06 7.0L LS7：1-8-7-2-6-5-4-3，十字轴曲柄、奇数缸在左、偶数缸在右。
    banks:[[[0,180,450,630],1,0],[[90,270,360,540],.60,0]],
    pitchRpm:[650,7000,7050],
    body:225,bodyGain:[5.8,2.8],resonance:370,resonanceGain:1.4,
    mechanical:.027,muffleScale:.67,
    exhaust:{bank:1.58,bankB:1.71,collector:1.17,refl:.50,damp:.55,muffler:[.46,.31,.21],
      crossoverMix:.44,tailpipes:[1.27,1.59]},
    gas:1.22,inertia:.49
  },
  f458italia:{
    bus:.52,drive:2.55,jitter:.42,banks:F458_BANKS,previewRedline:.995,
    body:215,bodyGain:[3.7,.6],resonance:1700,resonanceType:'highshelf',resonanceGain:1.6,
    mechanical:.013,muffleScale:.83,
    // 三尾管。低负荷经中央消声出口，外侧两路旁通分别保留各列的排气脉冲。
    // 波导管长度、阻尼和阀门开启曲线为声学估计。
    exhaust:{bank:.94,collector:.86,refl:.29,damp:.67,muffler:[.43,.27,.16],
      pipeMix:.94,bypass:{rpm:3400,fade:1900,cutoff:5050,tails:[.39,.41]}},
    lab:{compression:12.5,intakeLength:.32,intakeMix:.33,closedChamber:.43,openChamber:.15,centralOutlet:true,level:.155},
    gas:1.22,inertia:.34,
    pop:{rate:.55,gain:.032,band:[235,560],tail:.12},shiftCut:.012,limiterBand:115
  },
  f458speciale:{
    bus:.54,drive:2.58,jitter:.43,banks:F458_BANKS,previewRedline:.995,
    body:240,bodyGain:[3.9,1.8],resonance:1380,resonanceType:'highshelf',resonanceGain:2,
    mechanical:.016,muffleScale:.91,
    // 独立双出口与更短的进气道，保留低中频厚度，并在大油门时突出进气。
    exhaust:{bank:.82,collector:.71,refl:.29,damp:.70,muffler:[.33,.21,.12],
      pipeMix:.91,bypass:{rpm:3600,fade:1400,cutoff:5700,tails:[.31,.34]}},
    lab:{compression:14,intakeLength:.31,intakeLift:1.05,intakeMix:.63,closedChamber:.33,openChamber:.11,level:.171},
    gas:1.22,inertia:.31,
    pop:{rate:1.65,gain:.053,band:[300,810],tail:.17},shiftCut:.007,limiterBand:115
  },
  a3rally:{
    bus:.51,drive:2.6,jitter:2.0,banks:[[[0,180,360,540],1,0]],
    body:240,resonance:1040,mechanical:.075,
    exhaust:{bank:1.05,collector:.85,refl:.5,damp:.48,muffler:[.22,.15,.10]},
    gas:1.30,inertia:.15,
    // 稳态频谱测量：950/2220/3700/5180/6438/7600 rpm、负载 0/.4/1，每格为 2–16 偶数阶
    // 的峰值振幅 ×10000。仅作为烘焙声浪的逐阶振幅标定（bake-engine-lab 的 calibrateHarmonics）。
    labReference:[
      [[562,583,178,171,140,135,25,8],[865,1085,330,335,295,363,68,28],[1015,1583,467,512,507,819,183,88]],
      [[584,383,120,97,32,8,2,3],[1095,732,289,171,75,37,8,9],[1923,1269,678,304,152,247,18,46]],
      [[481,106,57,4,4,6,2,6],[882,263,139,9,14,20,8,14],[1566,685,374,6,51,91,58,73]],
      [[974,116,11,5,1,5,5,4],[1725,296,26,14,13,22,19,12],[2950,808,7,154,102,98,28,41]],
      [[465,86,6,3,5,4,1,4],[1050,371,35,20,25,22,48,22],[2383,819,162,170,170,133,96,126]],
      [[229,12,16,17,10,3,10,6],[505,36,55,43,41,15,15,38],[1207,63,256,110,224,119,78,133]],
    ],
    turbo:{spool:[2200,4800],time:.24,pitch:[530,2380],gain:.105,release:.18},
    gearbox:.048,pop:{rate:12,gain:.27,band:[175,580],tail:.73}
  },
  // 987.1 2.7, shared central outlet.
  cayman98727:{
    labLevel:.162,bus:.48,drive:3.25,jitter:.48,
    banks:[[[0,240,480],1,0],[[120,360,600],.97,0]],
    body:196,bodyGain:[3.7,1.7],resonance:461,resonanceGain:1.5,
    mechanical:.037,muffleScale:.62,
    exhaust:{bank:.91,bankB:.93,collector:.64,refl:.46,damp:.47,muffler:[.32,.22,.13],
      // One path per cylinder bank, meeting at the same central outlet.
      crossoverMix:.5,tailpipes:[.67,.67],pipeMix:.84},
    gas:1.32,inertia:.26
  },
  // 987.1 flat six, alternating banks feeding the central twin outlet.
  cayman987:{
    labLevel:.167,bus:.5,drive:3.45,jitter:.48,
    banks:[[[0,240,480],1,0],[[120,360,600],.97,0]],
    body:182,bodyGain:[3.8,1.8],resonance:435,resonanceGain:1.52,
    mechanical:.038,muffleScale:.6,
    exhaust:{bank:.91,bankB:.93,collector:.64,refl:.48,damp:.45,muffler:[.32,.22,.13],
      crossoverMix:.5,tailpipes:[.65,.68],pipeMix:.84},
    gas:1.34,inertia:.28
  },
  // 2GR-FSE V6, alternating banks at 120° intervals.
  grs184:{
    labLevel:.157,bus:.48,drive:3.1,jitter:.62,
    banks:[[[0,240,480],1,0],[[120,360,600],.86,0]],
    body:156,bodyGain:[3.9,1.7],resonance:354,resonanceGain:1.35,
    mechanical:.029,muffleScale:.72,
    exhaust:{bank:1.34,bankB:1.39,collector:1.08,refl:.45,damp:.53,muffler:[.41,.28,.17],
      crossoverMix:.38,tailpipes:[1.24,1.3],pipeMix:.72},
    gas:1.28,inertia:.36
  },
  // UZS186 3UZ-FE，双排气、低机械噪声的自然吸气 V8 合成标定。
  majesta04:{
    labLevel:.145,bus:.45,drive:2.85,jitter:.54,
    banks:[[[0,180,450,630],1,0],[[90,270,360,540],.72,0]],
    body:128,bodyGain:[4.1,1.65],resonance:292,resonanceGain:1.24,
    mechanical:.021,muffleScale:.82,
    exhaust:{bank:1.46,bankB:1.5,collector:1.22,refl:.44,damp:.58,muffler:[.46,.31,.18],
      crossoverMix:.5,tailpipes:[1.32,1.4],pipeMix:.78},
    gas:1.2,inertia:.46
  },
  saloon03:{
    blower:true,labLevel:0.165,bus:.51,drive:3.4,jitter:.86,
    banks:[[[0,180,450,630],1,0],[[90,270,360,540],.74,0]],
    body:145,bodyGain:[4.6,1.9],resonance:332,resonanceGain:1.55,
    mechanical:.032,muffleScale:.65,
    exhaust:{bank:1.48,bankB:1.53,collector:1.26,refl:.45,damp:.59,muffler:[.47,.32,.19],
      crossoverMix:.49,tailpipes:[1.35,1.43],pipeMix:.78},
    gas:1.22,inertia:.45
  },
  gt93:{
    labLevel:0.155,bus:.49,drive:3.5,jitter:.68,
    banks:[[[0,240,480],1,0],[[120,360,600],1,0]],
    body:148,bodyGain:[3.4,1],resonance:348,resonanceGain:1.8,
    mechanical:.026,muffleScale:0.76,
    exhaust:{bank:1.46,bankB:1.37,crossoverMix:.56,collector:1.04,refl:.42,damp:.55,muffler:[.35,.22,.14],
      turbineCutoff:1720,tailpipes:[1.28,1.25],pipeMix:.8},
    gas:1.21,inertia:0.33,
    turbo:{spool:[1600,3600],time:.23,pitch:[400,1480],gain:.027,airGain:.049,release:.019}
  },
  tour01:{
    labLevel:0.137,bus:.49,drive:3,jitter:.68,
    banks:[[[0,120,240,360,480,600],1,0]],
    body:162,bodyGain:[3.4,1],resonance:388,resonanceGain:1.8,
    mechanical:.026,muffleScale:0.65,
    exhaust:{bank:1.28,collector:1.04,refl:.42,damp:.55,muffler:[.35,.22,.14],
      turbineCutoff:1720,tailpipes:[1.47],pipeMix:.8},
    gas:1.21,inertia:0.3,
    turbo:{spool:[1500,2700],time:.23,pitch:[400,1480],gain:.027,airGain:.049,release:.019}
  },
  r32:roadSound(1.23,1.09,181,434,.28,{banks:SIX_BANKS,turbo:[2450,4550]}),
  r34:roadSound(1.14,1.02,192,453,.26,{banks:SIX_BANKS,turbo:[2050,4010]}),
  r35:roadSound(.87,1.26,141,329,.32,{banks:SIX_BANKS,turbo:[1550,3200]}),
  sport95:{
    labLevel:0.17,bus:.49,drive:3.8,jitter:.68,
    banks:[[[0,240,480],1,0],[[120,360,600],1,0]],
    body:188,bodyGain:[3.4,1],resonance:442,resonanceGain:1.8,
    mechanical:.026,muffleScale:0.81,
    exhaust:{bank:1.16,bankB:1.37,crossoverMix:.56,collector:1.04,refl:.42,damp:.55,muffler:[.35,.22,.14],
      turbineCutoff:1720,tailpipes:[1.12,1.25],pipeMix:.8},
    gas:1.21,inertia:0.27,
    turbo:{spool:[2300,4500],time:.23,pitch:[400,1480],gain:.027,airGain:.049,release:.019}
  },
  e90:{
    bus:.49,drive:3.1,
    jitter:.65,
    // 335i N54：1-5-3-6-2-4，1–3 缸和 4–6 缸各驱动一只涡轮，脉冲相差 120°。
    banks:[[[0,240,480],1,0],[[120,360,600],1,0]],
    pitchRpm:[650,6900,7000],
    body:170,bodyGain:[3.6,1],resonance:385,resonanceGain:1.6,
    mechanical:.025,muffleScale:.71,
    exhaust:{bank:1.37,bankB:1.42,collector:1.02,refl:.44,damp:.56,muffler:[.36,.24,.15],
      turbineCutoff:1650,crossoverMix:.56,tailpipes:[1.23,1.31],pipeMix:.82},
    gas:1.21,inertia:.35,
    turbo:{spool:[1350,3000],time:.22,pitch:[390,1370],gain:.024,airGain:.046,release:.016}
  },
  m3g80:{
    bus:.52,drive:4.2,
    jitter:.8,
    // 满负载重锚：删除前经典声道实测 −9.2 dBFS（S58 声浪比 GR Yaris 档高 6.5dB）。labLevel 只扛满载
    // （b=0，按 raw 网格解出），低负载端 a=−5.6 把怠速拉回车队常态 −43——否则烘焙波的通用怠速
    // 包络叠上 labLevel 会假响成全车队最响怠速。
    labLevel:.332,
    labGainDb:[-5.6,0],
    // S58B30：1-5-3-6-2-4，双涡轮，点火间隔 120°
    banks:[[[0,240,480],1,0],[[120,360,600],1,0]],
    pitchRpm:[700,7100,7200],
    body:185,bodyGain:[5.2,2.2],resonance:400,resonanceGain:1.9,
    mechanical:.032,muffleScale:.63,
    exhaust:{bank:1.30,bankB:1.36,collector:1.08,refl:.40,damp:.46,muffler:[.28,.18,.12],
      turbineCutoff:1750,crossoverMix:.52,tailpipes:[1.18,1.26],pipeMix:.84},
    gas:1.26,inertia:.38,
    turbo:{spool:[1350,3300],time:.19,pitch:[360,1420],gain:.03,airGain:.055,release:.015}
  },
  x6mf96:{
    // S68 的跨缸列集排按双涡轮支路分组。参考 S63 双涡轮每支路等间隔收四缸，点火相差 180°。
    // 两支路交错 90°；传播时差、消声器和阀门开启量为合成估计。
    bus:.40,drive:2.75,
    jitter:.82,
    banks:[[[0,180,360,540],1,0],[[90,270,450,630],.89,2]],
    body:148,bodyGain:[2.8,1.1],resonance:240,resonanceGain:2.4,
    mechanical:.020,muffleScale:.52,
    exhaust:{bank:1.42,bankB:1.48,collector:1.16,refl:.29,damp:.62,muffler:[.41,.27,.16],
      turbineCutoff:1480,crossoverMix:.59,tailpipes:[1.18,1.24],pipeMix:.75,
      bypass:{rpm:2600,fade:2650,cutoff:2050,maxOpen:.50}},
    gas:1.23,inertia:.46,
    turbo:{spool:[1400,3000],time:.23,pitch:[340,1280],gain:.004,airGain:.027,release:.003},
    limiterBand:95
  },
  taycan:{bus:.39,electric:true,motorOrders:[4,12,24]},
  broncoraptor:{
    bus:.55,drive:10,
    jitter:2.4,
    labLevel:.307, // 满负载重锚：删除前经典声道实测 −10.6 dBFS；怠速回 −43
    labGainDb:[-4.9,0],
    banks:[[[0,240,480],1,0],[[120,360,600],.60,11]],
    body:116,resonance:380,mechanical:.067,
    exhaust:{bank:1.35,bankB:1.28,collector:1.65,refl:.52,damp:.60,muffler:[.46,.30,.20]},
    gas:1.18,inertia:.34,
    turbo:{spool:[1600,3600],time:.42,pitch:[330,1580],gain:.075,release:.085},
    gearbox:.018,pop:{rate:3,gain:.097,band:[85,220],tail:.28}
  },
  wrx:{
    // FA20 DIT，较早建立增压，保留较轻的排气与泄压声。
    bus:.49,drive:2.8,jitter:1.5,labLevel:.35,labGainDb:[-6,0],
    banks:[[[0,540],1,0],[[180,360],.98,1]],
    body:144,resonance:552,mechanical:.048,
    exhaust:{bank:1.16,bankB:1.16,collector:1.32,refl:.52,damp:.51,muffler:[.44,.27,.18]},
    gas:1.18,inertia:.26,
    turbo:{spool:[1350,2600],time:.18,pitch:[380,1770],gain:.056,release:.073},
    gearbox:.023,pop:{rate:3,gain:.07,band:[95,270],tail:.28}
  },
  wrxsti:{
    bus:.53,drive:3.0,
    jitter:2.3,
    // 日规 EJ207 双涡管、等长头段。增压建立和换挡泄压按高转发力模拟。
    labLevel:.418,
    labGainDb:[-8,0],
    banks:[[[0,540],1,0],[[180,360],.97,1]],
    body:156,resonance:610,mechanical:.055,
    exhaust:{bank:1.23,bankB:1.23,collector:1.20,refl:.62,damp:.41,muffler:[.36,.21,.13]},
    gas:1.25,inertia:.23,
    turbo:{spool:[2400,4500],time:.24,pitch:[420,2040],gain:.093,release:.13},
    gearbox:.04,pop:{rate:8,gain:.16,band:[105,340],tail:.51}
  },
  ek9:{
    bus:.47,drive:2.8,jitter:1.4,banks:[[[0,180,360,540],1,0]],
    body:265,resonance:920,mechanical:.056,
    // Honda 1997 Fact Book cv97-006：高凸轮进气 BTDC18/ABDC45，排气 BBDC45/ATDC10。
    // SLAS Appendix G (2012), p.18：正时按 1 mm 升程测量。切换转速、负荷与回差为估计。
    highCam:{onRpm:6200,offRpm:6000,onLoad:.45,offLoad:.35,
      intake:[342,585,.0115],exhaust:[135,370,.0105]},
    exhaust:{bank:1.03,collector:.93,refl:.54,damp:.47,muffler:[.27,.19,.10]},
    gas:1.22,inertia:.21,
    pop:{rate:2,gain:.063,band:[180,435],tail:.23}
  },
  s2000:{
    bus:.46,drive:2.6,jitter:1.3,banks:[[[0,180,360,540],1,0]],
    body:215,resonance:820,mechanical:.026,
    // Honda 1999 Fact Book 013：日规高凸轮区 5850–9000 rpm。回差与负荷为估计。
    // AP1 高凸轮参考测量：1 mm 升程处持续角 247°/243°，中心线进气 ATDC98°、排气 BTDC100°。
    highCam:{onRpm:5850,offRpm:5650,onLoad:.45,offLoad:.35,
      intake:[334.5,581.5,.0122],exhaust:[138.5,381.5,.0111]},
    muffleScale:.76,
    exhaust:{bank:1.13,collector:1.10,refl:.51,damp:.52,muffler:[.32,.20,.13],pipeMix:.30},
    gas:1.22,inertia:.22
  },
  na6:{
    bus:.43,drive:2.32,jitter:1.65,banks:[[[0,180,360,540],1,0]],
    body:205,resonance:410,mechanical:.031,muffleScale:.52,
    exhaust:{bank:1.15,collector:1.13,refl:.48,damp:.61,muffler:[.37,.22,.16],pipeMix:.23},
    gas:1.20,inertia:.22
  },
  na8:{
    bus:.44,drive:2.4,jitter:1.7,banks:[[[0,180,360,540],1,0]],
    body:190,resonance:380,mechanical:.029,
    muffleScale:.52,
    exhaust:{bank:1.18,collector:1.16,refl:.49,damp:.62,muffler:[.39,.23,.16],pipeMix:.23},
    gas:1.20,inertia:.24
  },
  // f60jcw：B48 2.0T 四缸涡轮占位声浪（以 gryaris 涡轮层为骨架、行政化静音档），MINI 会话按实车调优
  f60jcw:{
    bus:.5,drive:3.1,jitter:.8,
    labLevel:.15,labGainDb:[1.4,0],
    banks:[[[0,180,360,540],1,0]],
    body:150,bodyGain:[3.5,.95],resonance:290,resonanceGain:3.6,
    mechanical:.03,muffleScale:.72,
    exhaust:{bank:1.12,collector:.95,refl:.42,damp:.6,muffler:[.38,.25,.15],turbineCutoff:1750,
      tailpipes:[.35,.35],pipeMix:.76},
    gas:1.2,inertia:.35,
    turbo:{spool:[1900,3300],time:.24,pitch:[400,1600],gain:.05,airGain:.07,release:.06},
    gearbox:.04,
  },
  gryaris:{
    // G16E-GTS：三缸等间隔点火，单涡轮。丰田技术报告给出的尾管共振在 315 Hz。
    bus:.49,drive:3.05,
    jitter:.85,
    labLevel:.145, // 满负载重锚：删除前经典声道实测 −15.7 dBFS；labGainDb[+1.6,0] 微抬怠速到车队常态
    labGainDb:[1.6,0],
    banks:[[[0,240,480],1,0]],
    body:153,bodyGain:[3.8,.9],resonance:315,resonanceGain:4.6,
    mechanical:.022,muffleScale:.67,
    exhaust:{bank:1.10,collector:.91,refl:.40,damp:.57,muffler:[.39,.26,.16],turbineCutoff:1720,
      tailpipes:[.335,.335],pipeMix:.78},
    gas:1.23,inertia:.27,
    // 真车口径（2020 欧规 Circuit Pack）：单涡轮啸叫是 G16E-GTS 的招牌，媒体原话 "raucous turbo
    // whistle"（evo 长测），不能按行政车静音档标定——旧值 .025 与 e90/m3g80 同档，实测涡轮层
    // 比拉力车低 5.6dB。原厂泄压走内循环（生态盒旁通阀），收油/升挡的 whoosh 清晰可闻但不是
    // 外泄压阀式的爆响（STI .13），取 bronco 与 e90 之间。挡位啸叫同样出名（"touring car-esque
    // gear whine"，同 evo 评测），旧版漏配按拉力车 .048 的街车档补上。
    turbo:{spool:[1650,3100],time:.23,pitch:[430,1680],gain:.065,airGain:.090,release:.075},
    gearbox:.04,
    revWarning:{from:6600,to:7200,hz:27},limiterBand:100
  },
  gt86:{
    // 日规 FA20，等长排气，两列气缸和左右双尾管。进气共鸣与负载增益为估计。
    bus:.49,drive:2.75,jitter:.66,banks:[[[0,180],1,0],[[360,540],1,0]],
    body:198,bodyGain:[3,1.1],resonance:515,resonanceGain:2.7,
    mechanical:.026,muffleScale:.74,
    exhaust:{bank:1.04,bankB:1.06,collector:1.09,refl:.42,damp:.57,muffler:[.37,.22,.15],
      tailpipes:[1.02,1.05],crossoverMix:.65,pipeMix:.61},
    gas:1.21,inertia:.22,limiterBand:85
  },
  rx8:{
    // 13B-MSP. One exhaust pulse per rotor per shaft revolution.
    bus:.46,drive:2.65,jitter:.34,banks:[[[0,360],1,0],[[180,540],1,0]],
    body:226,bodyGain:[2.6,.85],resonance:745,resonanceGain:2.9,
    mechanical:.014,muffleScale:.71,
    exhaust:{bank:.93,bankB:.93,collector:1.12,refl:.39,damp:.53,muffler:[.35,.18,.12],
      tailpipes:[.91,.94],crossoverMix:.72,pipeMix:.63},
    gas:1.23,inertia:.18,limiterBand:90
  },
  gr86:{
    // FA24：水平对置四缸的两个缸列汇入原厂双尾管。负载升高时加重座舱内的进气与发动机声。
    bus:.49,drive:2.8,jitter:.64,banks:[[[0,180],1,0],[[360,540],1,0]],
    body:183,bodyGain:[3.1,1.1],resonance:475,resonanceGain:2.2,
    mechanical:.025,muffleScale:.76,
    exhaust:{bank:1.07,bankB:1.09,collector:1.12,refl:.43,damp:.58,muffler:[.38,.23,.15],
      tailpipes:[1.02,1.05],crossoverMix:.65,pipeMix:.62},
    gas:1.22,inertia:.24,limiterBand:85
  },
  hybrid12:{
    hybrid:true,labLevel:0.083,bus:.43,drive:2.65,jitter:.72,banks:[[[0,180,360,540],1,0]],
    body:172,bodyGain:[3.2,.9],resonance:310,resonanceGain:2.4,
    mechanical:.019,muffleScale:.58,
    exhaust:{bank:0.91,collector:.96,refl:.34,damp:.64,muffler:[.32,.18,.10],
      tailpipes:[0.63],pipeMix:.68},
    gas:1.19,inertia:.25,limiterBand:100
  },
  nhw20:{
    hybrid:true,labLevel:0.085,bus:.43,drive:2.65,jitter:.72,banks:[[[0,180,360,540],1,0]],
    body:164,bodyGain:[3.2,.9],resonance:298,resonanceGain:2.4,
    mechanical:.019,muffleScale:.58,
    exhaust:{bank:1,collector:.96,refl:.34,damp:.64,muffler:[.32,.18,.10],
      tailpipes:[0.81],pipeMix:.68},
    gas:1.19,inertia:.25,limiterBand:100
  },
  liftback10:{
    hybrid:true,labLevel:0.088,bus:.43,drive:2.65,jitter:.72,banks:[[[0,180,360,540],1,0]],
    body:152,bodyGain:[3.2,.9],resonance:285,resonanceGain:2.4,
    mechanical:.019,muffleScale:.58,
    exhaust:{bank:1.05,collector:.96,refl:.34,damp:.64,muffler:[.32,.18,.10],
      tailpipes:[0.88],pipeMix:.68},
    gas:1.19,inertia:.25,limiterBand:100
  },
  city13:{
    labLevel:0.117,bus:.43,drive:2.65,jitter:.72,banks:[[[0,180,360,540],1,0]],
    body:196,bodyGain:[3.2,.9],resonance:390,resonanceGain:2.4,
    mechanical:.019,muffleScale:.58,
    exhaust:{bank:0.85,collector:.96,refl:.34,damp:.64,muffler:[.32,.18,.10],
      tailpipes:[0.58],pipeMix:.68},
    gas:1.19,inertia:.25,limiterBand:100
  },
  zc31s:{
    labLevel:0.117,bus:.43,drive:3.1,jitter:.72,banks:[[[0,180,360,540],1,0]],
    body:196,bodyGain:[3.2,.9],resonance:390,resonanceGain:2.4,
    mechanical:.019,muffleScale:.58,
    exhaust:{bank:0.85,collector:.96,refl:.34,damp:.64,muffler:[.32,.18,.10],
      tailpipes:[0.46,.46],pipeMix:.68},
    gas:1.19,inertia:.21,limiterBand:100
  },
  utility16:{
    labLevel:0.123,bus:.43,drive:2.65,jitter:.72,banks:[[[0,180,360,540],1,0]],
    body:139,bodyGain:[3.2,.9],resonance:260,resonanceGain:2.4,
    mechanical:.019,muffleScale:.58,
    exhaust:{bank:1.23,collector:.96,refl:.34,damp:.64,muffler:[.32,.18,.10],
      tailpipes:[1.18],pipeMix:.68},
    gas:1.19,inertia:.25,limiterBand:100
  },
  sedan05:{
    labLevel:0.109,bus:.43,drive:2.65,jitter:.72,banks:[[[0,180,360,540],1,0]],
    body:165,bodyGain:[3.2,.9],resonance:345,resonanceGain:2.4,
    mechanical:.019,muffleScale:.58,
    exhaust:{bank:1.07,collector:.96,refl:.34,damp:.64,muffler:[.32,.18,.10],
      tailpipes:[0.89],pipeMix:.68},
    gas:1.19,inertia:.25,limiterBand:100
  },
  pickup15:{
    diesel:true,labLevel:0.139,bus:.43,drive:2.65,jitter:1.22,banks:[[[0,180,360,540],1,0]],
    body:122,bodyGain:[3.2,.9],resonance:235,resonanceGain:2.4,
    mechanical:.056,muffleScale:.58,
    exhaust:{bank:1.33,collector:.96,refl:.34,damp:.64,muffler:[.32,.18,.10],
      tailpipes:[1.69],pipeMix:.68},
    turbo:{spool:[1000,1850],time:.23,pitch:[350,1150],gain:.015,airGain:.035,release:.012},
    gas:1.19,inertia:.42,limiterBand:100
  },
  hiace200:{
    diesel:true,labLevel:0.125,bus:.43,drive:2.65,jitter:1.22,banks:[[[0,180,360,540],1,0]],
    body:118,bodyGain:[3.2,.9],resonance:208,resonanceGain:2.4,
    mechanical:.056,muffleScale:.58,
    exhaust:{bank:1.18,collector:.96,refl:.34,damp:.64,muffler:[.32,.18,.10],
      tailpipes:[1.72],pipeMix:.68},
    turbo:{spool:[1000,1850],time:.23,pitch:[350,1150],gain:.015,airGain:.035,release:.012},
    gas:1.19,inertia:.42,limiterBand:100
  },
  van20:{
    diesel:true,labLevel:0.125,bus:.43,drive:2.65,jitter:1.22,banks:[[[0,180,360,540],1,0]],
    body:110,bodyGain:[3.2,.9],resonance:208,resonanceGain:2.4,
    mechanical:.056,muffleScale:.58,
    exhaust:{bank:1.18,collector:.96,refl:.34,damp:.64,muffler:[.32,.18,.10],
      tailpipes:[1.96],pipeMix:.68},
    turbo:{spool:[1000,1850],time:.23,pitch:[350,1150],gain:.015,airGain:.035,release:.012},
    gas:1.19,inertia:.42,limiterBand:100
  },
  f45tourer:{
    // 三缸等间隔点火。街车单尾管保留低转脉动，压低进气和涡轮高频声。
    bus:.43,drive:2.65,
    jitter:.72,
    labLevel:.114, // 满负载重锚：删除前经典声道实测 −18 dBFS（家用通勤，车队最静内燃档）
    labGainDb:[3.6,0],
    banks:[[[0,240,480],1,0]],
    body:139,bodyGain:[3.4,.8],resonance:254,resonanceGain:2.6,
    mechanical:.018,muffleScale:.54,
    exhaust:{bank:1.12,collector:.96,refl:.34,damp:.64,muffler:[.32,.18,.10],turbineCutoff:1420,
      tailpipes:[.42],pipeMix:.68},
    gas:1.19,inertia:.30,
    turbo:{spool:[1100,2300],time:.20,pitch:[350,1300],gain:.013,airGain:.032,release:.011},
    limiterBand:100
  },
  campervan:{
    diesel:true,labLevel:.121,bus:.43,drive:2.65,jitter:1.16,banks:[[[0,180,360,540],1,0]],
    body:114,bodyGain:[3.2,.9],resonance:196,resonanceGain:2.4,
    mechanical:.052,muffleScale:.6,
    exhaust:{bank:1.26,collector:.96,refl:.34,damp:.62,muffler:[.34,.20,.11],
      tailpipes:[2.1],pipeMix:.68},
    turbo:{spool:[950,1750],time:.26,pitch:[330,1050],gain:.014,airGain:.033,release:.012},
    gas:1.19,inertia:.42,limiterBand:100
  },
  bus:{
    diesel:true,labLevel:.152,bus:.44,drive:2.7,jitter:1.3,banks:[[[0,180,360,540],1,0]],
    body:88,bodyGain:[3.2,.9],resonance:132,resonanceGain:2.8,
    mechanical:.07,muffleScale:.66,
    exhaust:{bank:1.5,collector:.98,refl:.36,damp:.6,muffler:[.30,.18,.10],
      tailpipes:[3.2],pipeMix:.7},
    turbo:{spool:[850,1650],time:.30,pitch:[300,950],gain:.016,airGain:.036,release:.014},
    gas:1.19,inertia:.5,limiterBand:90
  },
  logtruck:{
    diesel:true,labLevel:.165,bus:.45,drive:2.75,jitter:1.42,banks:[[[0,120,240,360,480,600],1,0]],
    body:80,bodyGain:[3.2,.9],resonance:118,resonanceGain:3,
    mechanical:.085,muffleScale:.7,
    exhaust:{bank:1.62,collector:1.0,refl:.38,damp:.58,muffler:[.28,.17,.10],
      tailpipes:[3.8],pipeMix:.72},
    turbo:{spool:[800,1600],time:.34,pitch:[280,900],gain:.018,airGain:.04,release:.016},
    gas:1.19,inertia:.56,limiterBand:90
  },
  stocktruck:{
    diesel:true,labLevel:.158,bus:.45,drive:2.75,jitter:1.38,banks:[[[0,180,360,540],1,0]],
    body:84,bodyGain:[3.2,.9],resonance:126,resonanceGain:2.9,
    mechanical:.08,muffleScale:.68,
    exhaust:{bank:1.58,collector:1.0,refl:.38,damp:.58,muffler:[.28,.17,.10],
      tailpipes:[3.6],pipeMix:.72},
    turbo:{spool:[800,1600],time:.34,pitch:[280,900],gain:.018,airGain:.04,release:.016},
    gas:1.19,inertia:.54,limiterBand:90
  },
  milktruck:{
    diesel:true,labLevel:.148,bus:.44,drive:2.7,jitter:1.34,banks:[[[0,120,240,360,480,600],1,0]],
    body:92,bodyGain:[3.2,.9],resonance:140,resonanceGain:2.8,
    mechanical:.075,muffleScale:.66,
    exhaust:{bank:1.5,collector:.98,refl:.36,damp:.6,muffler:[.30,.18,.10],
      tailpipes:[3.4],pipeMix:.7},
    turbo:{spool:[830,1620],time:.32,pitch:[290,930],gain:.017,airGain:.038,release:.015},
    gas:1.19,inertia:.52,limiterBand:90
  },
  containertruck:{
    diesel:true,labLevel:.16,bus:.45,drive:2.75,jitter:1.4,banks:[[[0,180,360,540],1,0]],
    body:78,bodyGain:[3.2,.9],resonance:112,resonanceGain:3,
    mechanical:.082,muffleScale:.7,
    exhaust:{bank:1.6,collector:1.0,refl:.38,damp:.58,muffler:[.28,.17,.10],
      tailpipes:[3.7],pipeMix:.72},
    turbo:{spool:[800,1600],time:.34,pitch:[280,900],gain:.018,airGain:.04,release:.016},
    gas:1.19,inertia:.55,limiterBand:90
  },
  tractor:{
    diesel:true,labLevel:.146,bus:.44,drive:2.8,jitter:1.8,banks:[[[0,240,480],1,0]],
    body:104,bodyGain:[3.2,.9],resonance:170,resonanceGain:2.6,
    mechanical:.09,muffleScale:.5,
    exhaust:{bank:1.34,collector:.96,refl:.34,damp:.56,muffler:[.30,.18,.10],
      tailpipes:[2.6],pipeMix:.66},
    turbo:{spool:[900,1700],time:.28,pitch:[320,1000],gain:.014,airGain:.034,release:.013},
    gas:1.19,inertia:.5,limiterBand:100
  }
};
// 以 100 km/h 匀速的滤波后电平配平。低通泥草声需要比宽带胎噪更大的输入增益。
for(const id of ['ek9race','ek9fl','ek9flrace','ek9rx'])ENGINE_SOUND[id]=ENGINE_SOUND.ek9;
const ROAD_SOUND={
  tarmac: {hz:780, q:.8, roll:.034,skid:.055},
  circuit:{hz:860, q:.8, roll:.034,skid:.055},
  wet:    {hz:1450,q:.7, roll:.036,skid:.036},
  snow:   {hz:1550,q:1.1,roll:.038,skid:.018},
  ice:    {hz:1950,q:1.2,roll:.025,skid:.016},
  mud:    {hz:320, q:.8, roll:.088,skid:.020,lowpass:true},
  grass:  {hz:600, q:.8, roll:.064,skid:.020,lowpass:true},
  gravel: {hz:380, q:.6, roll:.032,skid:0}
};

// ===== 管路声学（与构建期烘焙同一套定律）=====
function pipeDelay(L,gas){return 2*L/(343*gas)}          // 管的往返时间（热态声速）
function pipeFrequency(L,gas){return 343*gas/(4*L)}      // 1/4 波共振频率
// 环内低通在共振点的相移（RBJ 系数）：延迟环的有效往返=延迟线+低通相位，不补偿会低 3%~6%（近半音）
function lowpassPhase(f,fc,Q,sr){
  const w=2*Math.PI*clamp(fc,1,.49*sr)/sr,cw=Math.cos(w),al=Math.sin(w)/(2*Math.max(1e-4,Q)),a0=1+al;
  const b0=(1-cw)/2/a0,b1=(1-cw)/a0,a1=-2*cw/a0,a2=(1-al)/a0,t=2*Math.PI*clamp(f,.01,.49*sr)/sr;
  const c1=Math.cos(t),s1=Math.sin(t),c2=Math.cos(2*t),s2=Math.sin(2*t);
  const nr=b0+b1*c1+b0*c2,ni=-(b1*s1+b0*s2),dr=1+a1*c1+a2*c2,di=-(a1*s1+a2*s2);
  const ph=Math.atan2(ni,nr)-Math.atan2(di,dr);
  return Number.isFinite(ph)?ph:0;
}
function tunedLoopDelay(f,fc,Q,sr){const w=2*Math.PI*f;if(!(w>0))return 0;
  const d=(Math.PI+lowpassPhase(f,fc,Q,sr))/w;return d>0&&Number.isFinite(d)?d:1/(2*f)}
// 消音室透射峰重合代价：腔长太可公度时前级透射峰填满后级陷波， broadband 抵消就失效了
function peakCoincidence(delays){let cost=0;
  for(let i=0;i<delays.length;i++)for(let j=i+1;j<delays.length;j++)
    for(let a=1;a<=6;a++)for(let b=1;b<=6;b++){
      const fa=a/delays[i],fb=b/delays[j];
      if(fa>8000||fb>8000)continue;
      const d=(fa-fb)/45;cost+=Math.exp(-d*d)/(a*b)}
  return cost}
function decorrelate(delays,spread){const out=delays.slice();
  for(let i=1;i<out.length;i++){let best=delays[i],bc=Infinity;
    for(let s=0;s<41;s++){const k=1+spread*(2*s/40-1),trial=out.slice(0,i+1);
      trial[i]=delays[i]*k;const c=peakCoincidence(trial);
      if(c<bc-1e-12){bc=c;best=delays[i]*k}}
    out[i]=best}
  return out}

function gravelGrainBuffer(ctx){
  const rate=ctx.sampleRate,buffer=ctx.createBuffer(1,Math.round(rate*8),rate);
  const samples=buffer.getChannelData(0);
  // 大小不一的颗粒碰撞以随机间隔叠加到同一段可循环的噪声里。
  for(let start=0;start<samples.length;start+=Math.round(rate*(.007+Math.random()*.023))){
    const duration=Math.round(rate*(.007+Math.random()*.015));
    const strength=.07+Math.random()**2*.65;
    for(let i=0;i<duration;i++){
      const t=i/duration,envelope=Math.min(t*14,1)*(1-t)**2;
      samples[(start+i)%samples.length]+=(Math.random()*2-1)*envelope*strength;
    }
  }
  return buffer;
}

function makeAudio(){
  if(params.has('noaudio'))return{resume(){},update(){},beep(){},pause(){},volume(){},
    pressPreview(){},releasePreview(){},stopPreview(){},isPreviewing(){return false},previewThrottleHeld(){return false}};
  // ?silent：构建完整音频图但强制主增益为 0（用于静音测试）；默认 settings.muted=true 同样静音
  const SILENT=params.has('silent'),eff=()=>(SILENT||settings.muted||game.race?.state==='title')?0:settings.volume;
  let ctx,master,previewBus,preview,noiseBuf,bus={},cur=null,labVoice=null,labEffects=null,road,wind,skid,softRoad,gravelGrain,
      retired=[],boost=0,load=0,bark=0,prevLoad=0,
      liftArmed=false,prevShift=false,releaseUntil=0,overrunUntil=0,lastPop=0,lastT=0;
  function noiseBuffer(c){const b=c.createBuffer(1,c.sampleRate*2,c.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;return b}
  function noiseVoice(c,buffer,filter,dest,q=.8){
    const src=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();
    src.buffer=buffer;src.loop=true;f.type=filter;f.Q.value=q;g.gain.value=0;
    src.connect(f).connect(g).connect(dest);
    src.start(0,Math.random()*buffer.duration);
    return {src,f,g};
  }

  function toneVoice(c,dest,wave){
    const osc=c.createOscillator(),g=c.createGain();
    if(wave)osc.setPeriodicWave(wave);
    g.gain.value=0;
    osc.connect(g);
    if(dest)g.connect(dest);
    // 同一台发动机的各层从同一个音频时刻开始，保持点火相位关系。
    return {osc,g};
  }

  // —— 波导管排气管：负反馈延迟环=1/4 波共振器；短管撞 128 样本下限时用并联带通模态等效 ——
  // 环内低通按 1.8 倍模数截断：让高阶梳峰滚掉，否则管路梳状峰与发动机谐波偶尔重合会跳 20dB"尖叫"。
  function makeWaveguide(c,length,refl,damp,gas){
    const sr=c.sampleRate,minLoop=128/sr,span=.05,bias=.35;
    const nominal=pipeDelay(length,gas),f0=pipeFrequency(length,gas);
    const lpBase=clamp(f0*(1.8/Math.max(.05,damp)),150,12000);
    const tuned=(f,fc)=>tunedLoopDelay(clamp(f,10,.49*sr),clamp(fc,150,.49*sr),.5,sr);
    const heatMax=1+span*(1-bias);
    const shortest=tuned(f0*heatMax,lpBase*heatMax*1.35);
    const input=c.createGain(),out=c.createGain(),dry=c.createGain(),wet=c.createGain();
    dry.gain.value=.30;wet.gain.value=.90;
    input.connect(dry).connect(out);wet.connect(out);
    const loop={};
    if(shortest>=minLoop*1.25){
      const maxT=Math.max(.01,nominal/(1-span)*1.25);
      const sum=c.createGain(),delay=c.createDelay(maxT),lp=c.createBiquadFilter(),fb=c.createGain();
      delay.delayTime.value=clamp(tuned(f0,lpBase),minLoop,maxT);
      lp.type='lowpass';lp.frequency.value=lpBase;lp.Q.value=.5;
      fb.gain.value=-clamp(refl,0,.92);   // 开口端反相反射：负号把它变成 1/4 波（奇次模）共振器
      input.connect(sum);sum.connect(delay);delay.connect(lp);lp.connect(fb).connect(sum);
      lp.connect(wet);
      loop.delay=delay;loop.lp=lp;loop.fb=fb;loop.maxT=maxT;
    }else{
      // 梳共振的环时间 a=π/(2Q)·…：用同一环路增益配 Q，回退模态的振铃时间与延迟环一致
      const a=clamp(refl,0,.92),Q=clamp(Math.PI/(2*Math.max(.02,1-a)),.7,24),modes=[];
      let wSum=0;const ws=[];
      for(let k=0;k<3;k++){const f=f0*(2*k+1);if(f>.95*sr*.49)break;
        const wall=1/Math.sqrt(1+(f/lpBase)**2),w=Math.pow(1/(2*k+1),.7)*wall;
        ws.push(w);wSum+=w}
      if(!ws.length){ws.push(1);wSum=1}
      const peak=.6/Math.max(.08,1-a);
      ws.forEach((w,k)=>{const bp=c.createBiquadFilter(),g=c.createGain();
        bp.type='bandpass';bp.frequency.value=f0*(2*k+1);bp.Q.value=Q;
        g.gain.value=(w/wSum)*peak;
        input.connect(bp);bp.connect(g).connect(wet);
        modes.push({bp,f:f0*(2*k+1)})});
      loop.modes=modes;
    }
    return{input,out,nominal,f0,lpBase,refl:clamp(refl,0,.92),span,bias,loop,minLoop,
      update(load,rev,at){const heat=clamp(.6*load+.4*rev,0,1),scale=1+span*(heat-bias);
        const fbm=clamp(this.refl*(.92+.08*load),0,.92);
        if(loop.delay){
          setParam(loop.delay.delayTime,clamp(nominal/scale,minLoop,loop.maxT),at,.09);
          setParam(loop.lp.frequency,clamp(lpBase*scale*(1+.35*load),40,.45*sr),at,.02);
          setParam(loop.fb.gain,-fbm,at,.02);
        }else for(const m of loop.modes)setParam(m.bp.frequency,clamp(m.f*scale,40,.45*sr),at,.09)}};
  }
  // —— 消音室：前馈梳状腔室（腔长<128 样本下限，不能做反馈环；膨胀腔本就是陷波器）——
  // 腔长去相关：前级透射峰压在后级陷波上会把消音填回去，贪心搜索把各级错开 ±6%。
  function makeMuffler(c,def){
    const gas=def.gas,sr=c.sampleRate,span=.025,bias=.35;
    const chambers=def.exhaust.muffler.map(L=>clamp(L,.02,3));
    const delays=decorrelate(chambers.map(L=>pipeDelay(L,gas)),.06);
    const branchGain=clamp(.55+.30*def.exhaust.refl,.05,.9);
    const packingBase=clamp(pipeFrequency(Math.max(...chambers),gas)*7,500,11000);
    const input=c.createGain(),out=c.createGain();
    const packing=c.createBiquadFilter();packing.type='lowpass';packing.frequency.value=packingBase;packing.Q.value=.6;
    const trim=c.createGain();let peakProd=1;
    const stages=[];let node=input;
    for(let i=0;i<delays.length;i++){const T=delays[i],maxT=Math.max(.005,T/(1-span)*1.5);
      const sum=c.createGain(),thru=c.createGain(),d=c.createDelay(maxT),bg=c.createGain();
      const taper=Math.pow(.92,i),g0=branchGain*taper;peakProd*=1+g0;
      bg.gain.value=g0;
      node.connect(thru);thru.connect(sum);node.connect(d);d.connect(bg);bg.connect(sum);
      stages.push({d,bg,T,maxT,taper});node=sum}
    trim.gain.value=1/Math.max(1,peakProd*.72);
    node.connect(packing);packing.connect(trim);trim.connect(out);
    return{input,out,stages,packing,packingBase,span,bias,notches:delays.map(T=>1/(2*T)),
      update(load,rev,at){const heat=clamp(.6*load+.4*rev,0,1),scale=1+span*(heat-bias);
        for(const s of stages){
          setParam(s.d.delayTime,clamp(s.T/scale,0,s.maxT),at,.09);
          // 高质量流量下腔口反射变弱（平均流带能穿过去），负荷大时陷波变浅——车打开油门变响的真实原因之一
          setParam(s.bg.gain,clamp(branchGain*s.taper*(1-.12*load),0,.95),at,.02)}
        setParam(packing.frequency,clamp(packingBase*(1+.30*load)*scale,40,.45*sr),at,.02)}};
  }
  // —— 排气系统总装：各缸排管 → 单程渡越 → 集排（结角=突变截面，反射×0.7、损耗×1.5）→ 消音室 ——
  function makeExhaust(c,def){
    const gas=def.gas,ex=def.exhaust,n=def.banks.length;
    const out=c.createGain();
    const mix=ex.crossoverMix??1;
    const collector=c.createGain();collector.gain.value=mix/Math.sqrt(n);
    const muf=makeMuffler(c,def);
    const banks=[],transits=[],inputs=[];
    const bypass=ex.bypass?c.createGain():null;
    const muffled=bypass?c.createGain():null;
    let bypassFilter;
    if(bypass){
      bypass.gain.value=0;
      bypassFilter=c.createBiquadFilter();
      bypassFilter.type='lowpass';bypassFilter.frequency.value=ex.bypass.cutoff;bypassFilter.Q.value=.61;
      bypassFilter.connect(bypass).connect(out);
      if(!ex.bypass.tails)collector.connect(bypassFilter);
      muf.out.connect(muffled).connect(out);
    }else muf.out.connect(out);
    for(let i=0;i<n;i++){
      const L=(i===1&&ex.bankB!=null)?ex.bankB:ex.bank;
      const wg=makeWaveguide(c,L,ex.refl,ex.damp,gas);
      if(ex.turbineCutoff){
        // 气流经涡轮后进入排气管，削弱每组三缸脉冲的高频边缘。
        const turbine=c.createBiquadFilter();
        turbine.type='lowpass';turbine.frequency.value=ex.turbineCutoff;turbine.Q.value=.6;
        turbine.connect(wg.input);inputs.push(turbine);
      }else inputs.push(wg.input);
      const t=wg.nominal/2,maxT=Math.max(.005,t*2),d=c.createDelay(maxT);
      d.delayTime.value=clamp(t,0,maxT);
      wg.out.connect(d);d.connect(collector);
      transits.push({d,t,maxT});banks.push(wg);
      if(ex.bypass?.tails){
        const t=ex.bypass.tails[i]/(343*gas),maxT=t*2,delay=c.createDelay(maxT),gain=c.createGain();
        delay.delayTime.value=t;
        gain.gain.value=1/Math.sqrt(n);
        d.connect(delay).connect(gain).connect(bypassFilter);
        transits.push({d:delay,t,maxT});
      }
      if(ex.tailpipes){
        // 部分声能经平衡管混合，其余沿各侧尾管传播；两边共用同一消声器响应。
        const tail=ex.tailpipes[i]/(343*gas),tailMax=tail*2;
        const delay=c.createDelay(tailMax),gain=c.createGain();
        delay.delayTime.value=tail;
        gain.gain.value=(1-mix)/Math.sqrt(n);
        d.connect(delay).connect(gain).connect(muf.input);
        transits.push({d:delay,t:tail,maxT:tailMax});
      }
    }
    const col=makeWaveguide(c,ex.collector,clamp(ex.refl*.7,0,.92),clamp(ex.damp*1.5,.05,2),gas);
    collector.connect(col.input);
    col.out.connect(muf.input);
    return{inputs,banks,transits,col,muf,out,
      update(load,rev,at,valve){const scale=1+banks[0].span*(clamp(.6*load+.4*rev,0,1)-banks[0].bias);
        for(const wg of banks)wg.update(load,rev,at);
        for(const tr of transits)setParam(tr.d.delayTime,clamp(tr.t/scale,0,tr.maxT),at,.09);
        col.update(load,rev,at);muf.update(load,rev,at);
        if(bypass){
          setParam(bypass.gain,valve*.92,at,.043);
          setParam(muffled.gain,1-valve*.70,at,.043);
        }}};
  }

  function connectEngineExhaust(c,def,exhaust,connectSource){
    const pipe=makeExhaust(c,def),mix=def.exhaust.pipeMix??1;
    const direct=connectSource&&mix<1?c.createGain():null;
    if(direct){
      // 发动机直达声补足尾管驻波造成的音量低谷。
      direct.gain.value=(1-mix)/Math.sqrt(def.banks.length);
      direct.connect(exhaust);
    }
    for(let i=0;connectSource&&i<def.banks.length;i++){
      connectSource(i,pipe.inputs[i]);
      if(direct)connectSource(i,direct);
    }
    pipe.out.gain.value=mix;
    pipe.out.connect(exhaust);
    exhaust.gain.value=def.drive;
    return pipe;
  }

  // 组装一台车的引擎声道：EV=纯电机谐波；内燃车=效果链（排气波导/涡轮/变速箱/纹理/限幅）。
  // 内燃声源本身是 473 的烘焙波振荡器（createEngineLabVoice），不经过这里的图。
  function buildEngine(c,def,dest,buffer=noiseBuf){
    const out=c.createGain();
    out.gain.value=0;
    out.connect(dest);
    if(def.electric){
      const motor=def.motorOrders.map(()=>toneVoice(c,out));
      for(const voice of motor)voice.osc.start(c.currentTime);
      return {def,out,motor,busLevel:def.bus};
    }

    const exhaust=c.createGain(),cut=c.createGain(),shape=c.createWaveShaper();
    const body=c.createBiquadFilter(),resonance=c.createBiquadFilter(),muffle=c.createBiquadFilter();
    body.type='lowshelf';body.frequency.value=def.body;body.gain.value=3;
    resonance.type=def.resonanceType??'peaking';resonance.frequency.value=def.resonance;resonance.Q.value=.8;resonance.gain.value=def.resonanceGain??3;
    muffle.type='lowpass';muffle.Q.value=.38;
    const curve=new Float32Array(513);
    for(let i=0;i<curve.length;i++)curve[i]=Math.tanh(1.65*(2*i/(curve.length-1)-1));
    shape.curve=curve;shape.oversample='2x';
    exhaust.connect(cut).connect(shape).connect(body).connect(resonance).connect(muffle).connect(out);

    const limiter=c.createOscillator(),limiterDepth=c.createGain();
    limiter.frequency.value=17;limiterDepth.gain.value=0;
    limiter.connect(limiterDepth).connect(cut.gain);limiter.start();
    const texture=noiseVoice(c,buffer,'bandpass',out,.65);
    const turbo=def.turbo?{whistle:toneVoice(c,out),air:noiseVoice(c,buffer,'bandpass',out,.72)}:null;
    turbo?.whistle.osc.start();
    const auxiliary=def.blower||def.hybrid?toneVoice(c,out):null;
    auxiliary?.osc.start();
    const gearbox=def.gearbox?toneVoice(c,out):null;
    gearbox?.osc.start();

    const pipe=connectEngineExhaust(c,def,exhaust);
    return {def,out,pipe,body,muffle,cut,limiter,limiterDepth,texture,turbo,gearbox,auxiliary,busLevel:def.bus};
  }

  function setParam(param,value,time,smoothing){
    param.setTargetAtTime(value,time,smoothing);
  }

  // 换车/换声源时旧声道淡出 0.4s 再停声（EV 电机声道与内燃效果链同一退场路径）
  function retireEngine(E){
    if(!E)return;
    retired.push({E,until:ctx.currentTime+.4});
    setParam(E.out.gain,0,ctx.currentTime,.05);
  }
  function buildLabEffects(type,dest){
    const def=ENGINE_SOUND[type];
    // 效果层给全部内燃车（不再要求 labReference——那只是 a3rally 的逐阶校准数据，不是可用性前提）：
    // 没有它，参数合成模式下就只剩烘焙波干声，涡轮啸叫/泄压、变速箱、放炮、排气共振全都不在。
    const effects=buildEngine(ctx,def,dest);
    setParam(effects.out.gain,effects.busLevel,ctx.currentTime,.045);
    return effects;
  }

  // 原地油门试听：内燃车=烘焙波声源+效果链，EV=电机声道。试听音量独立于比赛静音。
  function stopPreview(){
    if(!preview)return;
    const stopped=preview;
    preview=null;
    if(stopped.lab){
      stopped.voice?.stop();
      retireEngine(stopped.effects);
    }
    else retireEngine(stopped.voice);
    stopped.onEnd();
  }
  function pressPreview(type,onEnd,amount=1){
    if(CAR_SPECS[type]?.bicycle){stopPreview();onEnd?.();return}
    if(preview?.type===type){
      preview.amount=amount;preview.held=true;
      preview.releasedAt=null;
      preview.overrunUntil=0;
      return;
    }
    stopPreview();
    init();
    const clip={type,amount,lab:engineAudioMode(type)==='lab',onEnd,voice:null,held:true,releasedAt:null,
      previousTime:0,rpm:CAR_SPECS[type].idleRpm,load:0,boost:0,bark:0,overrunUntil:0,lastPop:-Infinity};
    preview=clip;
    ctx.resume().then(()=>{
      if(preview!==clip)return;
      if(clip.lab){
        clip.voice=createEngineLabVoice(ctx,previewBus,type);
        clip.effects=buildLabEffects(type,previewBus);
      }
      else{
        const def=ENGINE_SOUND[type];
        clip.voice=buildEngine(ctx,def,previewBus);
        setParam(clip.voice.out.gain,clip.voice.busLevel,ctx.currentTime,.045);
      }
      clip.previousTime=ctx.currentTime;
      updatePreview(clip.previousTime);
    }).catch(()=>{if(preview===clip)stopPreview()});
  }
  function releasePreview(){
    const clip=preview;
    if(!clip?.held)return;
    clip.held=false;
    clip.releasedAt=ctx.currentTime;
    if(!clip.voice){stopPreview();return}
    const effects=clip.lab?clip.effects:clip.voice;
    if(!effects||clip.load<=.54)return;
    const def=effects.def;
    if(def.turbo&&clip.boost>.32)releaseTurbo(effects,clip.boost);
    if(def.pop&&clip.rpm>CAR_SPECS[clip.type].redline*.43){
      clip.overrunUntil=clip.releasedAt+def.pop.tail;
      if(clip.releasedAt-clip.lastPop>.075){
        pop(effects,.83);
        clip.lastPop=clip.releasedAt;
      }
    }
  }
  function updatePreview(at){
    const clip=preview;
    if(!clip?.voice)return;
    const {type,lab,voice,held,releasedAt}=clip,spec=CAR_SPECS[type],def=ENGINE_SOUND[type];
    const dt=clamp(at-clip.previousTime,0,.1);
    clip.previousTime=at;
    const previousLoad=clip.load;
    const load=clip.load=damp(previousLoad,held?clip.amount:0,held?17:25,dt);
    const target=held?lerp(spec.idleRpm,spec.redline*(def.previewRedline??.95),load):spec.idleRpm;
    const rise=clamp(.85/(def.inertia??.42),1.4,4.0);
    const rpm=clip.rpm=damp(clip.rpm,target,held?rise:3.4,dt);
    if(!held&&at-releasedAt>.45&&rpm<=spec.idleRpm+50&&load<.01){stopPreview();return}
    const effects=lab?clip.effects:voice;
    const rev=clamp(rpm/spec.redline,0,1);
    const pitchRpm=enginePitch(def,spec,rpm);
    if(dt>0)clip.bark=Math.max(clip.bark*Math.exp(-dt/.16),clamp((load-previousLoad)/dt/10,0,1));
    if(def.turbo){
      const [lo,hi]=def.turbo.spool;
      const pressure=smooth(clamp((pitchRpm-lo)/(hi-lo),0,1))*load;
      clip.boost=damp(clip.boost,pressure,pressure>clip.boost?1/def.turbo.time:9,dt);
    }
    const overrun=at<clip.overrunUntil?clamp((clip.overrunUntil-at)/def.pop.tail,0,1):0;
    if(overrun>0&&load<.22&&at-clip.lastPop>.07&&Math.random()<1-Math.exp(-def.pop.rate*dt)){
      pop(effects,.72*overrun+.16);
      clip.lastPop=at;
    }
    if(lab){
      const rough=clamp(.6*(1-smooth(clamp((rpm-spec.idleRpm)/1900,0,1)))*(1-load)+.55*overrun,0,1);
      voice.update(pitchRpm,clamp(load+.3*clip.bark,0,1),0,0,(1+.35*clip.bark)*(1-.45*overrun),rough);
    }
    updateEngine(effects,ctx,{rpm:pitchRpm,rev,load,shift:0,blip:0,
      boost:clip.boost,gear:2,bark:clip.bark,overrun,limiting:0,
      low:(1-smooth(clamp((rpm-spec.idleRpm)/1900,0,1)))*(1-load),regen:def.electric&&!held ? .55*rev : 0});
  }
  function stopRetired(at){
    while(retired.length&&retired[0].until<at){
      const E=retired.shift().E;
      const oscs=[];
      if(E.motor)for(const v of E.motor)oscs.push(v.osc);
      if(E.turbo?.whistle)oscs.push(E.turbo.whistle.osc);
      if(E.auxiliary)oscs.push(E.auxiliary.osc);
      if(E.gearbox)oscs.push(E.gearbox.osc);
      if(E.limiter)oscs.push(E.limiter);
      for(const o of oscs){try{o.stop()}catch(e){}}
      try{E.texture?.src.stop()}catch(e){}
      try{E.turbo?.air.src.stop()}catch(e){}
      setTimeout(()=>{try{E.out.disconnect()}catch(e){}},120);
    }
  }

  function updateEngine(E,c,s){
    // 物理层（尤其翻滚/腾空帧）可能瞬时给出 NaN：音频在这里消毒，绝不做整帧的崩溃点
    for(const k in s)if(!Number.isFinite(s[k]))s[k]=0;
    const t=c.currentTime,def=E.def,shaft=s.rpm/60;
    if(def.electric){
      const rolling=smooth(clamp(s.rpm/1400,0,1));
      const levels=[.026+.145*s.load,.012+.055*s.load+.078*s.regen,.012+.042*s.load+.022*s.regen];
      E.motor.forEach(({osc,g},i)=>{
        setParam(osc.frequency,Math.max(12,shaft*def.motorOrders[i]),t,.010);
        setParam(g.gain,levels[i]*rolling,t,.042);
      });
      return;
    }
    const bright=clamp(s.load*(.54+.56*s.rev)+s.blip*.43,0,1);
    const bypass=def.exhaust.bypass;
    const valve=bypass?(bypass.maxOpen??1)*smooth((s.rpm-bypass.rpm)/bypass.fade)*smooth((s.load-.19)/.59):0;
    setParam(E.body.gain,lerp(def.bodyGain?.[0]??4.5,def.bodyGain?.[1]??1,bright),t,.06);
    setParam(E.muffle.frequency,(580+1400*s.rev+3200*bright+1550*valve)*(1-.19*s.boost)*(def.muffleScale??1),t,.046);
    setParam(E.texture.f.frequency,430+1750*s.rev,t,.07);
    setParam(E.texture.g.gain,def.mechanical*(.35+s.rev*.65)*(.45+.55*s.load)*(s.combustion??1),t,.055);
    setParam(E.cut.gain,1-.68*s.shift-.33*s.limiting,t,def.shiftCut??.014);
    const warning=def.revWarning;
    const nearLimit=warning?smooth((s.rpm-warning.from)/(warning.to-warning.from)):0;
    if(warning)setParam(E.limiter.frequency,lerp(17,warning.hz,nearLimit),t,.022);
    setParam(E.limiterDepth.gain,Math.max(.25*s.limiting,.15*nearLimit*s.load),t,.017);
    if(E.turbo){
      const {whistle,air}=E.turbo,[p0,p1]=def.turbo.pitch;
      setParam(whistle.osc.frequency,lerp(p0,p1,.73*s.boost+.27*s.rev),t,.074);
      setParam(whistle.g.gain,def.turbo.gain*s.boost**1.65*(.45+.55*s.load),t,.058);
      setParam(air.f.frequency,680+1200*s.boost,t,.07);
      setParam(air.g.gain,(def.turbo.airGain??.13)*s.boost*s.load,t,.06);
    }
    if(E.auxiliary){
      // Belt-driven whine follows crank speed. Electric drive follows road speed.
      const frequency=def.blower?shaft*12:175+Math.min(s.speed??0,32)*22;
      const level=def.blower?.039*s.rev*s.load:.026*s.load*(1-(s.combustion??1));
      setParam(E.auxiliary.osc.frequency,frequency,t,.041);
      setParam(E.auxiliary.g.gain,level,t,.072);
    }
    if(E.gearbox){
      setParam(E.gearbox.osc.frequency,Math.max(20,shaft*(8+s.gear*1.5)),t,.045);
      setParam(E.gearbox.g.gain,s.gear>0?def.gearbox*s.rev*(.39+.61*s.load):0,t,.042);
    }
    E.pipe.update(s.load,s.rev,t,valve);
  }
  // 一次性噪声爆发（放炮 / 泄压阀）
  function burst(dest,type,f,q,gain,attack,decay){const s=ctx.createBufferSource();s.buffer=noiseBuf;s.loop=true;const f1=ctx.createBiquadFilter();f1.type=type;f1.frequency.value=f;f1.Q.value=q;const g=ctx.createGain(),t=ctx.currentTime;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(gain,t+attack);g.gain.exponentialRampToValueAtTime(.0001,t+attack+decay);s.connect(f1).connect(g).connect(dest);s.start(t,Math.random()*1.5);s.stop(t+attack+decay+.05)}
  function pop(E,amount){
    const {gain,band}=E.def.pop;
    const level=gain*amount*(.52+.48*Math.random());
    const frequency=lerp(band[0],band[1],Math.random());
    // 排气声直接打进管路：带排气的共振与颜色（原设计 popSend + popDirect 的分法）
    for(const inp of E.pipe.inputs){
      burst(inp,'lowpass',frequency,.92,level*(.9/E.pipe.inputs.length),.0025,.041+.064*Math.random());
      burst(inp,'bandpass',frequency*4.8,.76,level*(.5/E.pipe.inputs.length),.0018,.018+.04*Math.random());
    }
    // 干声：爆破音的"裂"走直达路径——管子是低通，高频细节全靠它
    burst(E.out,'bandpass',frequency*4.8,.76,level*.4,.0015,.02+.03*Math.random());
  }

  function releaseTurbo(E,pressure){
    const {pitch,release}=E.def.turbo;
    if(!release)return;
    burst(E.out,'bandpass',pitch[0]+1450,.68,release*pressure,.008,.09+.15*pressure);
  }

  // 音高映射：在怠速、红线、断油三个时刻对齐声源原型的音高。pitchRpm 存的是"该时刻的音高"
  // 而非机械转速（e90 机械红线 7000 / 音高锚 6900），分段边界仍按模拟车规格——只换听感，
  // 换挡时机不变。离线渲染（renderOffline）与实时（update）共用本函数，两路同口径
  function enginePitch(def,spec,rpm){
    if(!def.pitchRpm)return rpm;
    const [pIdle,pRed,pLim]=def.pitchRpm;
    if(rpm<spec.idleRpm)return pIdle*rpm/spec.idleRpm;
    if(rpm<=spec.redline)return lerp(pIdle,pRed,(rpm-spec.idleRpm)/(spec.redline-spec.idleRpm));
    return lerp(pRed,pLim,clamp((rpm-spec.redline)/(spec.maxRpm-spec.redline),0,1));
  }

  // 与游戏共用合成图，以固定工况离线检查效果链电平（涡轮/排气/变速箱层）。内燃声源在
  // labVoice（473 烘焙波振荡器）里、不经过本图——它的电平由烘焙网格的 lab.level 系数决定。
  async function renderOffline(type,rpm,throttle,pressure=0,seconds=1.6){
    const rate=44100,ctx=new OfflineAudioContext(1,Math.ceil(rate*seconds),rate);
    const def=ENGINE_SOUND[type],spec=CAR_SPECS[type];
    if(def.electric)return{path:'ev',dbFS:null,pitchRpm:rpm};
    const E=buildEngine(ctx,def,ctx.destination,noiseBuffer(ctx));
    E.out.gain.value=E.busLevel;
    const rev=clamp(rpm/spec.redline,0,1);
    // 与 update() 同口径的怠速量：怠速散布大、上转后收拢
    const idle=(1-smooth(clamp((rpm-spec.idleRpm)/1900,0,1)))*(1-throttle);
    const pitchRpm=enginePitch(def,spec,rpm);
    updateEngine(E,ctx,{rpm:pitchRpm,rev,load:throttle,boost:pressure,shift:0,blip:0,regen:0,
      limiting:0,gear:2,bark:0,overrun:0,low:idle});
    const data=(await ctx.startRendering()).getChannelData(0),from=Math.floor(data.length*.42);
    let peak=0,sum=0;
    for(let i=from;i<data.length;i++){peak=Math.max(peak,Math.abs(data[i]));sum+=data[i]**2}
    const rms=Math.sqrt(sum/(data.length-from));
    return{peak:+peak.toFixed(3),rms:+rms.toFixed(4),dbFS:rms?+(20*Math.log10(rms)).toFixed(1):null,pitchRpm,
      path:'effects',
      pipe:{bankF:E.pipe.banks.map(b=>+b.f0.toFixed(1)),collectorF:+E.pipe.col.f0.toFixed(1),
        notches:E.pipe.muf.notches.map(f=>+f.toFixed(1))}};
  }
  function init(){if(ctx)return;const AC=window.AudioContext||window.webkitAudioContext;
    // 显式请求交互级低延迟输出（默认即 interactive，写明以防个别浏览器/设备落到 playback 大缓冲）；
    // 老 webkitAudioContext 不接受选项字典时回退无参构造。剩余固定延迟取决于输出设备（蓝牙耳机等）。
    try{ctx=new AC({latencyHint:'interactive'})}catch(e){ctx=new AC()}
    master=ctx.createGain();master.gain.value=eff();
    // 限幅器：放炮 + 全油门叠加时防止削波
    const lim=ctx.createDynamicsCompressor();lim.threshold.value=-6;lim.knee.value=4;lim.ratio.value=12;lim.attack.value=.003;lim.release.value=.12;master.connect(lim).connect(ctx.destination);
    previewBus=ctx.createGain();previewBus.gain.value=SILENT?0:.58;previewBus.connect(lim);
    noiseBuf=noiseBuffer(ctx);
    // 预建的常驻声道只剩 EV 电机（内燃车的 labVoice/labEffects 按需建、换车时退场）
    for(const k in ENGINE_SOUND)if(ENGINE_SOUND[k].electric)bus[k]=buildEngine(ctx,ENGINE_SOUND[k],master,noiseBuf);
    const mk=(filter,buffer=noiseBuf,q)=>noiseVoice(ctx,buffer,filter,master,q);
    road=mk('bandpass');wind=mk('lowpass');wind.f.Q.value=1;
    skid=mk('bandpass',noiseBuf,.9);skid.f.frequency.value=950;
    softRoad=mk('lowpass');
    gravelGrain=mk('bandpass',gravelGrainBuffer(ctx),.62);
    // 浏览器自动播放策略：首次用户交互后再恢复音频上下文（暂停态除外）
    const kick=()=>{if(ctx&&ctx.state==='suspended'&&(!game.race||game.race.state!=='paused'))ctx.resume()};addEventListener('pointerdown',kick,{once:true,capture:true});addEventListener('keydown',kick,{once:true,capture:true});
  }
  function update(speed,rpm,throttle,slip,active,gear=1,shifting=false,brake=0){
    if(!ctx)return;
    const now=performance.now()/1000,dt=clamp(now-(lastT||now),0,.05);lastT=now;
    const at=ctx.currentTime,co=game.car||{},type=co.type||settings.car||'c6z06';
    stopRetired(at);
    updatePreview(at);
    if(game.race?.state==='title')return;
    const cycle=CAR_SPECS[type]?.bicycle;
    const useLab=!cycle&&engineAudioMode(type)==='lab';
    const def=ENGINE_SOUND[type]||ENGINE_SOUND.c6z06,spec=CAR_SPECS[type]||CAR_SPECS.c6z06;
    if(cur!==type||!!labVoice!==useLab){
      if(cur!==type){
        cur=type;
        boost=load=overrunUntil=lastPop=releaseUntil=0;
        liftArmed=prevShift=false;
      }
      labVoice?.stop();
      labVoice=useLab?createEngineLabVoice(ctx,master,type):null;
      retireEngine(labEffects);
      labEffects=useLab?buildLabEffects(type,master):null;
      for(const key in bus)setParam(bus[key].out.gain,key===type&&!useLab?bus[key].busLevel:0,at,.075);
    }
    if(cycle){
      const v=active?clamp(Math.abs(speed)/14,0,1.2):0;
      const rolling=co.rb?.travel?.some(d=>d>0)?v:0;
      const rough=co.surface==='gravel'||co.surface==='grass';
      setParam(wind.f.frequency,300+950*v,at,.12);
      setParam(wind.g.gain,.052*v*v,at,.1);
      setParam(road.f.frequency,rough?470:730,at,.08);
      setParam(road.g.gain,rolling*.036,at,.09);
      setParam(softRoad.g.gain,0,at,.06);
      setParam(skid.g.gain,rolling*brake*.017,at,.05);
      setParam(gravelGrain.f.frequency,1200+510*v,at,.1);
      setParam(gravelGrain.src.playbackRate,.62+.68*v,at,.09);
      setParam(gravelGrain.g.gain,rough?rolling*.06:0,at,.07);
      return;
    }
    const effects=useLab?labEffects:bus[type];
    const rpmV=active?(co.rpmVal??rpm*spec.maxRpm):spec.idleRpm;
    let pitchRpm=enginePitch(def,spec,rpmV);
    const rev=clamp(rpmV/spec.redline,0,1.06),spd=Math.abs(speed);
    const drive=active?clamp(throttle,0,1):0;
    // Approximate a power split acoustically, keeping wheel physics unchanged.
    const combustion=def.hybrid?smooth(clamp(Math.max((spd-4)/9,(drive-.17)/.37),0,1)):1;
    if(def.hybrid){
      const target=lerp(spec.idleRpm,spec.redline*.92,clamp(load*.85+spd*.008,0,1));
      effects.motorRpm=damp(effects.motorRpm??spec.idleRpm,target,4,dt);
      pitchRpm=effects.motorRpm;
    }
    const progress=shifting&&!def.hybrid?clamp(co.shiftT/(spec.shiftTime||.1),0,1):0;
    const up=co.shiftDir>0,shift=up?smooth(progress):0,blip=up?0:smooth(progress);
    const startedShift=active&&shifting&&!prevShift;
    const lifted=active&&liftArmed&&drive<.18;
    if(drive>.54)liftArmed=true;
    else if(lifted||!active)liftArmed=false;
    prevShift=active&&shifting;
    if(!active)overrunUntil=0;

    // 用转速和油门决定负载，切挡时快速卸载，重新踩油门时再充实进排气声。
    const demand=drive*(1-.84*shift);
    load=damp(load,demand,demand>load?17:shift>0?68:25,dt);
    // 油门突踩的"吠声"：负荷升率越陡越吠，指数回落（Engine_Sim 的 bark）
    if(dt>0)bark=Math.max(bark*Math.exp(-dt/.16),clamp((load-prevLoad)/dt/10,0,1));
    prevLoad=load;
    const idle=def.electric?0:(1-smooth(clamp((rpmV-spec.idleRpm)/1900,0,1)))*(1-load);
    if(def.turbo){
      const [lo,hi]=def.turbo.spool; // spool 阈值按声学转速域标定（与音高同域，见 enginePitch）
      const spin=smooth(clamp((pitchRpm-lo)/(hi-lo),0,1));
      const pressure=spin*(.14+.86*drive)*(1-.45*shift);
      if(effects&&(lifted||startedShift&&up)&&boost>.32&&at>=releaseUntil){
        releaseTurbo(effects,boost);
        releaseUntil=at+.18;
      }
      boost=damp(boost,pressure,pressure>boost?1/def.turbo.time:9,dt);
    }
    const overrunAmt=at<overrunUntil?clamp((overrunUntil-at)/def.pop.tail,0,1):0;

    // 回火只在收油或带负载的升挡后短暂出现；拉力车的防迟滞爆声更明显。
    if(effects&&def.pop&&active){
      const event=rev>.43&&spd>5&&(lifted||startedShift&&up&&drive>.44);
      if(event){
        overrunUntil=at+def.pop.tail;
        if(at-lastPop>.075){pop(effects,lifted?.83:1);lastPop=at}
      }
      if(drive>.28&&!shifting)overrunUntil=0;
      if(at<overrunUntil&&drive<.22&&at-lastPop>.07&&Math.random()<1-Math.exp(-def.pop.rate*dt)){
        pop(effects,.72*overrunAmt+.16);
        lastPop=at;
      }
    }
    const limiting=!def.electric&&drive>.72&&!shifting
      ?smooth((rpmV-(def.limiterBand?spec.maxRpm-def.limiterBand:spec.redline))/
        (def.limiterBand??Math.max(1,spec.maxRpm-spec.redline))):0;
    if(labVoice){
      // 参数合成直接用本帧油门请求；音频线程上的声源过渡已负责平滑。
      // 涡轮/变速箱等效果层仍使用各自的负载及增压响应（updateEngine）。
      const voiceLoad=demand*(1+.11*boost)+.15*blip;
      // rough=循环间抖动的加强口径：怠速低负载为主，断油/收油回火叠加
      const rough=clamp((def.diesel?.94:.6)*idle+.5*limiting+.55*overrunAmt,0,1);
      labVoice.update(pitchRpm,clamp(voiceLoad+.3*bark,0,1),shift,limiting,combustion*(1+.35*bark)*(1-.45*overrunAmt),rough);
    }
    if(effects)updateEngine(effects,ctx,{
      rpm:pitchRpm,rev,load,boost,shift,blip,gear,combustion,speed:spd,
      bark,overrun:overrunAmt,low:idle,
      regen:def.electric&&active?clamp(brake*.85+(1-drive)*.13,0,1):0,
      limiting
    });
    // 风噪随车速平方增长，高速封顶。四轮离地时风噪继续，胎噪淡出。
    const sn=clamp(spd/70,0,1);
    setParam(wind.f.frequency,250+900*sn,at,.1);
    setParam(wind.g.gain,active ? .075*sn*sn : 0,at,.1);
    const travel=co.rb?.travel;
    const grounded=active&&(!travel||travel.some(x=>x>0));
    const surface=ROAD_SOUND[co.surface]||ROAD_SOUND.tarmac,gravel=co.surface==='gravel';
    const vn=clamp(spd/45,0,1.2);
    // slip 包含正常转弯的横向速度和驱动轮空转。随车速提高侧滑门槛，慢速挪车时淡出。
    const groundSpeed=grounded?Math.hypot(spd,co.lateral||0):0;
    const slipThreshold=Math.max(.8,.04*spd);
    const scrub=smooth((groundSpeed-.5)/5)*smooth(((slip||0)-slipThreshold)/3.2);
    const motion=grounded ? (gravel?smooth((groundSpeed-.6)/26):vn) : 0;
    // 泥草与硬路用独立滤波器交叉淡化，避免跨路肩时旧增益瞬间套到新滤波器上。
    const filter=surface.lowpass?softRoad.f:road.f;
    setParam(filter.frequency,surface.hz+(gravel?260*vn:0),at,.08);
    setParam(filter.Q,surface.q,at,.08);
    const roll=motion*(surface.roll+(gravel ? .008*scrub : 0));
    setParam(road.g.gain,surface.lowpass?0:roll,at,.08);
    setParam(softRoad.g.gain,surface.lowpass?roll:0,at,.08);
    setParam(skid.g.gain,surface.skid*scrub,at,.05);
    // 碎石打滑时增强颗粒擦碰声。
    setParam(gravelGrain.f.frequency,1150+420*vn,at,.12);
    setParam(gravelGrain.src.playbackRate,.7+.48*vn,at,.12);
    setParam(gravelGrain.g.gain,gravel?motion*(.11+.07*scrub):0,at,.065);
  }
  return{resume(){init();ctx.resume();master.gain.setTargetAtTime(eff(),ctx.currentTime,.05)},update,
    pressPreview,releasePreview,stopPreview,isPreviewing:()=>!!preview,previewThrottleHeld:()=>!!preview?.held,
    horn(){
      init();
      for(const hz of [392,494]){
        const tone=ctx.createOscillator(),gain=ctx.createGain(),now=ctx.currentTime;
        tone.type='sawtooth';tone.frequency.value=hz;
        gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(.032,now+.015);
        gain.gain.setTargetAtTime(0,now+.24,.025);
        tone.connect(gain).connect(master);tone.start(now);tone.stop(now+.4);
      }
    },
    beep(freq=700,duration=.12){
      init();
      const o=ctx.createOscillator(),g=ctx.createGain(),at=ctx.currentTime;
      o.frequency.value=freq;
      g.gain.setValueAtTime(0,at);
      g.gain.linearRampToValueAtTime(.055,at+.004);
      g.gain.exponentialRampToValueAtTime(.0001,at+duration);
      o.connect(g).connect(master);o.start(at);o.stop(at+duration);
    },
    pause(){if(ctx)ctx.suspend()},volume(){if(ctx)master.gain.setTargetAtTime(eff(),ctx.currentTime,.05)},
    // 标定/探针口：_state 看当前声道与增压态，_render 以固定工况离线渲染效果链
    _state(){const v=labVoice||(preview&&preview.lab?preview.voice:null);
      return{type:cur,mode:cur?engineAudioMode(cur):null,boost:+boost.toFixed(3),load:+load.toFixed(3),ctx:ctx?ctx.state:null,
      jitter:v?{fc:+(v.fc||0).toFixed(1),sig:+(v.sig||0).toFixed(3)}:null,
      preview:preview?{type:preview.type,lab:preview.lab,held:preview.held,rpm:preview.rpm}:null}},
    _render:renderOffline}}
