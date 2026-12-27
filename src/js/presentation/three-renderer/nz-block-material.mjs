// Four packed channels per texel: R glass, G frame/mullions, B glass gradient, A wall multiplier.
// Hardware mipmaps average these masks into the far-field glazed/wall ratio.
export const NZ_FACADE_LAYERS=16;
const clamp01=v=>Math.max(0,Math.min(1,v));

// Layer roles: 0/8/9/12/14 ground, 1/2/3/11/15 stone-or-render upper, 4/10 curtain, 5/6 brick, 7 util, 13 louvers.
const SPECS=[
  {wall:'panel',frame:.034,barW:.010,sill:false,windows:[{cx:.5,cy:.49,hx:.425,hy:.37,vx:[.34,.66],vy:[.73]}]},
  {wall:'render',frame:.036,barW:.011,sill:true,windows:[{cx:.5,cy:.56,hx:.30,hy:.255,vx:[.5],vy:[.56]}]},
  {wall:'render',frame:.032,barW:.010,sill:true,windows:[
    {cx:.26,cy:.54,hx:.16,hy:.28,vx:[],vy:[.59]},
    {cx:.74,cy:.54,hx:.16,hy:.28,vx:[],vy:[.59]},
  ]},
  {wall:'panel',frame:.032,barW:.010,sill:true,blinds:true,windows:[{cx:.5,cy:.56,hx:.385,hy:.22,vx:[.36],vy:[.66]}]},
  {wall:'spandrel',frame:.026,barW:.009,sill:false,windows:[{cx:.5,cy:.53,hx:.455,hy:.355,vx:[.25,.5,.75],vy:[.52]}]},
  {wall:'brick',frame:.042,barW:.011,sill:true,windows:[{cx:.5,cy:.55,hx:.235,hy:.285,vx:[.5],vy:[.57]}]},
  {wall:'brick',frame:.032,barW:.010,sill:true,windows:[{cx:.5,cy:.57,hx:.33,hy:.24,vx:[.33,.67],vy:[.57]}]},
  {wall:'util',frame:.030,barW:.010,sill:false,windows:[{cx:.5,cy:.64,hx:.215,hy:.13,vx:[.5],vy:[.64]}]},
  {wall:'render',frame:.038,barW:.011,sill:false,windows:[{cx:.5,cy:.50,hx:.30,hy:.365,vx:[.5],vy:[.72]}]},
  {wall:'panel',frame:.028,barW:.009,sill:false,windows:[{cx:.5,cy:.48,hx:.44,hy:.35,vx:[.25,.75],vy:[.78]}]},
  {wall:'spandrel',frame:.022,barW:.008,sill:false,windows:[{cx:.5,cy:.54,hx:.46,hy:.375,vx:[.333,.667],vy:[]}]},
  {wall:'stone',frame:.040,barW:.010,sill:true,windows:[{cx:.5,cy:.55,hx:.24,hy:.30,vx:[.5],vy:[]}]},
  {wall:'panel',frame:.028,barW:.0105,sill:false,windows:[{cx:.5,cy:.54,hx:.45,hy:.19,vx:[],vy:[.43,.475,.52,.565,.61,.655]}]},
  {wall:'louver'},
  {wall:'render',frame:.032,barW:.008,sill:false,deep:true,windows:[{cx:.5,cy:.49,hx:.345,hy:.425,vx:[.5],vy:[]}]},
  {wall:'stone',frame:.046,barW:.011,sill:true,keystone:true,windows:[{cx:.5,cy:.54,hx:.235,hy:.275,vx:[.5],vy:[.58]}]},
];

function hash(x,y,salt){
  let h=Math.imul(x+374761393,salt|0)^Math.imul(y+668265263,salt+1013|0);
  h=Math.imul(h^(h>>>13),1274126177);
  return ((h^(h>>>16))>>>0)/4294967296;
}

export function buildNzFacadePixels(size=128,layers=NZ_FACADE_LAYERS){
  const data=new Uint8Array(size*size*layers*4),aa=1.1/size;
  const rect=(u,v,cx,cy,hx,hy)=>{
    const mx=clamp01((hx-Math.abs(u-cx))/aa+.5),my=clamp01((hy-Math.abs(v-cy))/aa+.5);
    return mx*my;
  };
  for(let layer=0;layer<layers;layer++){
    const spec=SPECS[layer%SPECS.length],base=layer*size*size*4;
    for(let py=0;py<size;py++)for(let px=0;px<size;px++){
      const u=(px+.5)/size,v=(py+.5)/size;
      let surround=0,inner=0,bars=0,grad=.45,ao=0,wallMul=.96+(hash(px,py,layer*31+7)-.5)*.06;
      let r=0,g=0;
      if(spec.wall==='louver'){
        const ph=(py+.5)%6,blade=clamp01(Math.min(ph,4.2-ph)+.5);
        wallMul=.42;
        r=0;g=Math.round(blade*255);
      }else{
        for(const w of spec.windows){
          const s=rect(u,v,w.cx,w.cy,w.hx+spec.frame,w.hy+spec.frame);
          const n=rect(u,v,w.cx,w.cy,w.hx,w.hy);
          surround=Math.max(surround,s);inner=Math.max(inner,n);
          let bar=0;
          for(const x of w.vx)bar=Math.max(bar,clamp01((spec.barW-Math.abs(u-x))/aa+.5));
          for(const y of w.vy)bar=Math.max(bar,clamp01((spec.barW-Math.abs(v-y))/aa+.5));
          bars=Math.max(bars,n*bar);
          const localV=clamp01((v-(w.cy-w.hy))/(2*w.hy));
          grad=Math.max(grad,spec.deep?.10+.22*localV:.18+.64*localV);
          if(spec.blinds&&localV>.55)grad*=.74+.26*Math.cos(v*size*1.9);
          if(spec.sill){
            const sill=rect(u,v,w.cx,w.cy-w.hy-spec.frame*.95,w.hx+spec.frame*1.35,spec.frame*.5);
            surround=Math.max(surround,sill);
          }
          if(spec.keystone){
            surround=Math.max(surround,rect(u,v,w.cx,w.cy+w.hy+spec.frame*1.05,.04,spec.frame*.72));
          }
          const topShadow=rect(u,v,w.cx,w.cy+w.hy+spec.frame+.018,w.hx+spec.frame,.022);
          const sideShadow=rect(u,v,w.cx-w.hx-spec.frame-.012,w.cy,.014,w.hy+spec.frame);
          ao=Math.max(ao,(spec.deep?.32:.17)*topShadow+(spec.deep?.18:.11)*sideShadow);
        }
        if(spec.wall==='brick'){
          const course=Math.floor((py+.5)/3),phase=(px+.5+(course%2)*4)%8;
          const mortarY=Math.min((py+.5)%3,3-((py+.5)%3)),mortarX=Math.min(phase,8-phase);
          const mortar=Math.max(clamp01(.62-mortarY+0.5),clamp01(.55-mortarX+0.5));
          wallMul=(.95+(hash(Math.floor((px+(course%2)*4)/8),course,layer+11)-.5)*.10)*(1-.20*mortar);
        }else if(spec.wall==='stone'){
          const course=Math.floor((py+.5)/8),ph=(px+.5+(course%2)*12)%24;
          const my=(py+.5)%8,mortarY=Math.min(my,8-my),mortarX=Math.min(ph,24-ph);
          const joint=Math.max(clamp01(1.1-mortarY),clamp01(.8-mortarX));
          wallMul=(.98+(hash(Math.floor((px+(course%2)*12)/24),course,layer+23)-.5)*.07)*(1-.22*joint);
        }else if(spec.wall==='util'){
          wallMul=.88+.11*Math.cos(u*Math.PI*2*8);
        }else if(spec.wall==='panel'){
          const seam=Math.max(clamp01(1.1-Math.abs(u-.25)/aa),clamp01(1.1-Math.abs(u-.75)/aa));
          wallMul*=.88+.12*(1-seam);
        }else if(spec.wall==='spandrel'){
          wallMul=.92+(hash(Math.floor(px/16),Math.floor(py/16),9)-.5)*.03;
        }
        const band=clamp01((.065-v)/.025)*clamp01((v+.01)/.01);
        wallMul*=.88+.12*(1-band);
        wallMul=clamp01(wallMul-ao*(1-inner));
        const wG=inner*(1-bars),wF=Math.max(Math.max(0,surround-inner),bars*inner);
        r=Math.round(wG*255);g=Math.round(wF*255);
        if(r+g>255)g=255-r;
      }
      // Outer columns and top row are plain wall so fract() wraps without a seam or baked cap.
      if(px===0||px===size-1||py===size-1){r=0;g=0;wallMul=.95;}
      const i=base+(py*size+px)*4;
      data[i]=r;data[i+1]=g;data[i+2]=Math.round(clamp01(grad)*255);data[i+3]=Math.round(clamp01(wallMul)*255);
    }
  }
  return data;
}

const textures=new WeakMap();
export function nzFacadeTexture(T){
  let tex=textures.get(T);
  if(tex)return tex;
  const size=128;
  tex=new T.DataArrayTexture(buildNzFacadePixels(size,NZ_FACADE_LAYERS),size,size,NZ_FACADE_LAYERS);
  tex.name='nz-facade-atlas';
  tex.generateMipmaps=true;
  tex.minFilter=T.LinearMipmapLinearFilter;
  tex.magFilter=T.LinearFilter;
  tex.wrapS=tex.wrapT=T.ClampToEdgeWrapping;
  tex.colorSpace=T.NoColorSpace;
  tex.needsUpdate=true;
  textures.set(T,tex);
  return tex;
}

const STYLE_GLSL=`
vec3 pickWall(float fam,float h){
  if(fam<.5){
    if(h<.17)return vec3(.024,.034,.047); if(h<.34)return vec3(.044,.056,.070);
    if(h<.50)return vec3(.068,.054,.044); if(h<.67)return vec3(.014,.019,.024);
    if(h<.84)return vec3(.105,.117,.130); return vec3(.040,.070,.068);
  }else if(fam<1.5){
    if(h<.17)return vec3(.205,.034,.020); if(h<.34)return vec3(.105,.023,.016);
    if(h<.50)return vec3(.332,.147,.061); if(h<.67)return vec3(.434,.266,.122);
    if(h<.84)return vec3(.254,.070,.037); return vec3(.144,.068,.042);
  }else if(fam<2.5){
    if(h<.17)return vec3(.323,.305,.266); if(h<.34)return vec3(.462,.434,.371);
    if(h<.50)return vec3(.212,.216,.198); if(h<.67)return vec3(.153,.171,.188);
    if(h<.84)return vec3(.539,.509,.434); return vec3(.091,.102,.112);
  }else if(fam<3.5){
    if(h<.15)return vec3(.791,.761,.672); if(h<.29)return vec3(.687,.638,.521);
    if(h<.43)return vec3(.571,.418,.188); if(h<.57)return vec3(.485,.175,.105);
    if(h<.71)return vec3(.275,.337,.254); if(h<.86)return vec3(.254,.323,.381);
    return vec3(.070,.084,.098);
  }else if(fam<4.5){
    if(h<.25)return vec3(.552,.497,.381); if(h<.50)return vec3(.445,.386,.275);
    if(h<.75)return vec3(.337,.323,.287); return vec3(.624,.571,.456);
  }
  if(h<.25)return vec3(.584,.604,.578); if(h<.50)return vec3(.202,.258,.231);
  if(h<.75)return vec3(.266,.068,.045); return vec3(.153,.181,.216);
}
vec3 pickFrame(float fam,float h,vec3 wall){
  if(fam<.5){
    if(h<.42)return vec3(.023,.026,.030); if(h<.85)return vec3(.270,.296,.314); return vec3(.042,.034,.027);
  }else if(fam<1.5){
    if(h<.65)return vec3(.761,.745,.687); if(h<.88)return vec3(.578,.546,.456); return vec3(.023,.026,.030);
  }else if(fam<2.5){
    if(h<.50)return wall*1.12; if(h<.85)return vec3(.023,.026,.030); return vec3(.270,.296,.314);
  }else if(fam<3.5){
    float lum=dot(wall,vec3(.299,.587,.114));
    if(lum>.26){if(h<.78)return vec3(.023,.026,.030); return vec3(.761,.745,.687);}
    if(h<.75)return vec3(.761,.745,.687); return vec3(.270,.296,.314);
  }else if(fam<4.5){
    if(h<.5)return vec3(.672,.617,.491); return vec3(.761,.745,.687);
  }
  if(h<.5)return vec3(.05,.055,.06); return vec3(.270,.296,.314);
}
vec3 pickGlass(float fam,float h){
  if(fam<.5){
    if(h<.2)return vec3(.026,.093,.133); if(h<.4)return vec3(.023,.074,.156);
    if(h<.6)return vec3(.020,.084,.078); if(h<.8)return vec3(.068,.051,.034); return vec3(.013,.034,.074);
  }
  if(h<.25)return vec3(.019,.032,.042); if(h<.5)return vec3(.025,.036,.040);
  if(h<.75)return vec3(.021,.037,.048); return vec3(.017,.042,.063);
}
`;

export function nzBlockMaterial(T,night){
  const mat=new T.MeshStandardMaterial({roughness:.79,vertexColors:true,flatShading:true});
  mat.customProgramCacheKey=()=>'nz-block-atlas-v2';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.night=night;
    shader.uniforms.nzFacadeTex={value:nzFacadeTexture(T)};
    const vary='varying vec3 vBays; varying vec4 vStyle; varying vec2 vFlags; varying vec3 vWall; varying vec3 vFrame; varying vec3 vGlass;\n';
    shader.vertexShader=vary+STYLE_GLSL+'attribute vec2 facade;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      float district=floor(facade.y/256.),floors=mod(facade.y,256.),style=facade.x/65535.;
      float hf=fract(style*13.71),h1=fract(style*27.91),h2=fract(style*43.13),h3=fract(style*71.7);
      vBays=vec3(uv,1.-step(.5,floors));
      float fam=3.,baseLayer=1.,lobbyLayer=0.,mech=0.,capMode=2.;
      if(floors<1.5){fam=5.;lobbyLayer=7.;}
      else{
        if(floors>=5.){
          if(hf<.28)fam=0.;else if(hf<.42)fam=1.;else if(hf<.64)fam=2.;else if(hf<.88)fam=3.;else fam=4.;
        }else{
          if(hf<.10)fam=0.;else if(hf<.32)fam=1.;else if(hf<.52)fam=2.;else if(hf<.86)fam=3.;else fam=4.;
        }
        if(fam<.5){baseLayer=h1<.5?4.:10.;lobbyLayer=h2<.55?0.:(h2<.82?9.:12.);mech=floors>=5.?1.:0.;capMode=0.;}
        else if(fam<1.5){baseLayer=h1<.45?5.:6.;lobbyLayer=h2<.35?8.:(h2<.72?0.:14.);capMode=1.;}
        else if(fam<2.5){baseLayer=h1<.55?3.:1.;lobbyLayer=h2<.30?14.:(h2<.65?8.:(h2<.86?12.:0.));capMode=0.;}
        else if(fam<3.5){baseLayer=h1<.38?1.:(h1<.70?2.:3.);lobbyLayer=h2<.45?0.:(h2<.78?9.:8.);capMode=2.;}
        else{baseLayer=h1<.5?15.:11.;lobbyLayer=h2<.50?14.:(h2<.86?8.:0.);capMode=1.;}
      }
      if(district>.5){
        lobbyLayer=h2<.5?0.:9.;
        mech=-1.;
        if(district<1.5){fam=0.;baseLayer=h1<.5?4.:10.;}
        else if(district<2.5){fam=hf<.45?1.:4.;baseLayer=hf<.45?6.:15.;}
        else{fam=hf<.5?2.:3.;baseLayer=h1<.5?1.:3.;}
      }
      vWall=pickWall(fam,h3);
      vFrame=pickFrame(fam,fract(style*91.7),vWall);
      vGlass=pickGlass(fam,fract(style*61.3));
      vFlags=vec2(mech,capMode);
      vStyle=vec4(style,floors,baseLayer,lobbyLayer);
    `);
    shader.fragmentShader='uniform sampler2DArray nzFacadeTex; uniform float night;\n'+vary+
      shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 bayPos=vBays.xy,gradX=dFdx(bayPos),gradY=dFdy(bayPos);
      if(vBays.z<.5){
        if(vFlags.x<0.)bayPos.y=max(0.,bayPos.y);
        float style=vStyle.x;
        float layer=vBays.y<1.?vStyle.w:vStyle.z;
        if(vFlags.x>.5 && vBays.y>2. && mod(floor(vBays.y)+floor(style*11.),5.)<1.)layer=13.;
        vec4 s=textureGrad(nzFacadeTex,vec3(fract(bayPos),layer),gradX,gradY);
        float bh=fract(sin(dot(floor(bayPos),vec2(12.9898,78.233))+style*173.1)*43758.5453);
        float bayFade=1.-smoothstep(.24,.65,length(gradX)+length(gradY));
        float blind=mix(.14,smoothstep(.68,.80,bh),bayFade);
        vec3 glass=vGlass*(.60+.85*s.b)+vec3(.006,.01,.015);
        glass*=1.+(fract(bh*19.7)-.5)*.5*bayFade;
        glass=mix(glass,vec3(.30,.31,.29)*(.55+.5*s.b),blind*.42);
        vec3 col=mix(mix(vWall*s.a,vFrame,s.g),glass,s.r);
        float capStart=vStyle.y-(.11+.12*fract(style*53.));
        float cap=smoothstep(capStart,capStart+.045,vBays.y);
        vec3 capCol=vFlags.y<.5?vFrame*.55:(vFlags.y<1.5?vFrame*1.05:vWall*.85);
        col=mix(col,capCol,cap);
        col*=.47+.53*clamp(vBays.y*1.42857,0.,1.);
        diffuseColor.rgb=col;
        if(night>0.){
          float room=fract(sin(dot(floor(bayPos),vec2(19.31,79.17))+style*211.)*4358.);
          float lobby=1.-step(1.,vBays.y);
          float lit=smoothstep(.64-.23*lobby,.66-.23*lobby,room);
          vec3 lamp=mix(vec3(1.7,.91,.36),vec3(.69,1.03,1.19),step(.86,room));
          totalEmissiveRadiance+=night*lamp*s.r*(.025+.75*lit);
        }
      }
    `);
  };
  return mat;
}
