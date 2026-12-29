// Lines are evaluated on the painted material in shell coordinates (metres).
// The glass, lamps, grille, scoop mouth and number plates have their own
// materials. The stripes therefore follow the creases without a second skin.
const stripes = /* glsl */ `
varying vec3 vMiniPanel;
uniform vec3 miniInk;
uniform float miniLayout, miniHatch;

vec3 miniStripes(vec3 base) {
  vec3 p = vMiniPanel;
  bool bonnet = p.z > 0.72 && p.y > 0.60;
  bool roof = p.y > 1.25;
  bool hatch = p.z < -1.42 && p.y >= miniHatch && p.y < 1.04;
  bool through = miniLayout > 1.5;
  if (miniLayout < 0.5 || !(bonnet || (through && (roof || hatch)))) return base;

  // Classic bands fan out toward the cowl. Parallel bands stay outboard
  // of the widest scoop and the plate and continue across the roof.
  float t = clamp((p.z - 0.86) / 0.96, 0.0, 1.0);
  float centre = through ? 0.348 : mix(0.402, 0.312, t);
  float width = through ? 0.074 : mix(0.086, 0.076, t);
  float u = abs(abs(p.x) - centre);
  float aa = max(0.00025, fwidth(u) * 0.55);
  // Filter both edges independently so the fine contrasting border
  // fades to its actual coverage even on a small selection card.
  float outside = 1.0 - smoothstep(width-aa, width+aa, u);
  float inside = 1.0 - smoothstep(width-0.007-aa, width-0.007+aa, u);
  vec3 keyline = miniInk.g > 0.5 ? vec3(0.009) : vec3(0.91);
  return base * (1.0-outside) + keyline * (outside-inside) + miniInk * inside;
}
`;

// F60 S3A7 / S3A8. Each half of the bonnet has a broad stripe and
// an inboard pinstripe. The second pair runs low on the two doors.
const countryman = /* glsl */ `
varying vec3 vMiniPanel;
uniform vec3 miniInk;
uniform float miniLayout;

float miniBand(float d) {
  float aa = max(0.00025, fwidth(d) * 0.55);
  return 1.0 - smoothstep(-aa, aa, d);
}

vec3 miniStripes(vec3 base) {
  vec3 p = vMiniPanel;
  if (miniLayout < 0.5) return base;

  float t = clamp((p.z - 1.08) / 0.98, 0.0, 1.0);
  float u = abs(p.x) - mix(0.442, 0.328, t);
  float bonnet = min(abs(u) - 0.052, abs(u + 0.084) - 0.015);
  // Let the lower corners follow the silver grille bead.
  float lip = 0.841 - 0.022 * abs(p.x) - 0.31 * max(0.0, abs(p.x) - 0.325);
  bonnet = max(bonnet, max(lip - p.y, 0.87 - p.z));

  float h = p.y + 0.021 * p.z - 0.451;
  float end = abs(p.z + 0.021) - 0.735;
  // The lower band kicks up at both ends. Stop short of the arch liners.
  float side = max(abs(h) - 0.041, end - h * 0.52);
  side = min(side, max(abs(h - 0.072) - 0.013, end - 0.035));
  side = max(side, 0.82 - abs(p.x));
  return mix(base, miniInk, miniBand(min(bonnet, side)));
}
`;

export function miniStripeFinish(T,model,options){
  const sport=options.styles.includes('sport');
  const ink={value:new T.Color()},layout={value:0},hatch={value:options.hatch??0};
  function bind(coat){
    coat.customProgramCacheKey=()=>sport?'mini-sport-stripes':'mini-stripes';
    coat.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{miniInk:ink,miniLayout:layout,miniHatch:hatch});
      shader.vertexShader='varying vec3 vMiniPanel;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\nvMiniPanel = position;');
      shader.fragmentShader=(sport?countryman:stripes)+shader.fragmentShader.replace(
        '#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb = miniStripes(diffuseColor.rgb);');
    };
    coat.needsUpdate=true;
  }
  let painted=false,roof=false;
  return choice=>{
    if(!options.choices.includes(choice)){layout.value=0;return}
    const [style,color]=choice.split('-');
    ink.value.set(options.colors[color]);
    layout.value=style==='full'?2:1;
    if(!painted){bind(model.paint);painted=true}
    if(!roof&&style==='full'){bind(model.roof);roof=true}
  };
}
