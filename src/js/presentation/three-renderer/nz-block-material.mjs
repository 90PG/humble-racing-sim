// Four packed channels per texel: R glass, G frame/mullions, B glass gradient, A wall multiplier.
// Hardware mipmaps average these masks into the far-field glazed/wall ratio.
export const NZ_FACADE_LAYERS=12;
const clamp01=v=>Math.max(0,Math.min(1,v));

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
  {wall:'panel',frame:.034,barW:.010,sill:true,windows:[{cx:.5,cy:.55,hx:.24,hy:.30,vx:[.5],vy:[]}]},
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
      let surround=0,inner=0,bars=0,grad=.45,ao=0;
      for(const w of spec.windows){
        const s=rect(u,v,w.cx,w.cy,w.hx+spec.frame,w.hy+spec.frame);
        const n=rect(u,v,w.cx,w.cy,w.hx,w.hy);
        surround=Math.max(surround,s);inner=Math.max(inner,n);
        let bar=0;
        for(const x of w.vx)bar=Math.max(bar,clamp01((spec.barW-Math.abs(u-x))/aa+.5));
        for(const y of w.vy)bar=Math.max(bar,clamp01((spec.barW-Math.abs(v-y))/aa+.5));
        bars=Math.max(bars,n*bar);
        const localV=clamp01((v-(w.cy-w.hy))/(2*w.hy));
        grad=Math.max(grad,.18+.64*localV);
        if(spec.blinds&&localV>.55)grad*=.74+.26*Math.cos(v*size*1.9);
        if(spec.sill){
          const sill=rect(u,v,w.cx,w.cy-w.hy-spec.frame*.95,w.hx+spec.frame*1.35,spec.frame*.5);
          surround=Math.max(surround,sill);
        }
        const topShadow=rect(u,v,w.cx,w.cy+w.hy+spec.frame+.018,w.hx+spec.frame,.022);
        const sideShadow=rect(u,v,w.cx-w.hx-spec.frame-.012,w.cy,.014,w.hy+spec.frame);
        ao=Math.max(ao,.17*topShadow+.11*sideShadow);
      }
      let wallMul=.96+(hash(px,py,layer*31+7)-.5)*.06;
      if(spec.wall==='brick'){
        const course=Math.floor((py+.5)/3),phase=(px+.5+(course%2)*4)%8;
        const mortarY=Math.min((py+.5)%3,3-((py+.5)%3)),mortarX=Math.min(phase,8-phase);
        const mortar=Math.max(clamp01(.62-mortarY+0.5),clamp01(.55-mortarX+0.5));
        wallMul=(.95+(hash(Math.floor((px+(course%2)*4)/8),course,layer+11)-.5)*.10)*(1-.20*mortar);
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
      // Outer columns are identical plain wall so fract() wraps without a visible seam.
      if(px===0||px===size-1){wallMul=.95;grad=.45;}
      const wG=inner*(1-bars),wF=Math.max(Math.max(0,surround-inner),bars*inner);
      let r=Math.round(wG*255),g=Math.round(wF*255);
      if(r+g>255)g=255-r;
      if(px===0||px===size-1||py===size-1){r=0;g=0;}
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

export function nzBlockMaterial(T,night){
  const mat=new T.MeshStandardMaterial({roughness:.79,vertexColors:true,flatShading:true});
  mat.customProgramCacheKey=()=>'nz-block-atlas-v1';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.night=night;
    shader.uniforms.nzFacadeTex={value:nzFacadeTexture(T)};
    const vary='varying vec3 vBays; varying vec3 vStyle; varying vec3 vWall; varying vec3 vFrame;\n';
    shader.vertexShader=vary+'attribute vec2 facade;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      float floors=facade.y,style=facade.x/65535.,shade=fract(7.23*(facade.x/65535.));
      float office=step(5.,floors)*step(.29,style),brick=step(.74,shade)*(1.-office);
      vBays=vec3(uv,1.-step(.5,floors));
      vWall=mix(mix(vec3(.70,.68,.61),vec3(.38,.415,.41),shade),vec3(.36,.19,.125),brick);
      vFrame=mix(vec3(.12,.13,.13),vec3(.64,.65,.61),step(.6,shade));
      float layer=1.;
      if(floors<1.5)layer=-1.;
      else if(office>.5)layer=shade<.68?4.:10.;
      else if(brick>.5)layer=shade<.87?5.:6.;
      else layer=shade<.32?1.:(shade<.56?2.:(shade<.80?3.:11.));
      vStyle=vec3(style,floors,layer);
    `);
    shader.fragmentShader='uniform sampler2DArray nzFacadeTex; uniform float night;\n'+vary+
      shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 bayPos=vBays.xy,gradX=dFdx(bayPos),gradY=dFdy(bayPos);
      if(vBays.z<.5){
        float style=vStyle.x;
        float lobbyLayer=style<.33?0.:(style<.67?8.:9.);
        float layer=vStyle.z<0.?7.:(vBays.y<1.?lobbyLayer:vStyle.z);
        vec4 s=textureGrad(nzFacadeTex,vec3(fract(bayPos),layer),gradX,gradY);
        vec3 glass=mix(vec3(.034,.055,.063),vec3(.11,.162,.196),clamp(.40*style+.50*s.b,0.,1.));
        vec3 col=mix(mix(vWall*s.a,vFrame,s.g),glass,s.r);
        float cap=smoothstep(vStyle.y-.16,vStyle.y-.11,vBays.y);
        col=mix(col,vFrame*.72,cap);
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
