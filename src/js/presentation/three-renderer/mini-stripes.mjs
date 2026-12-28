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

export function miniStripeFinish(T,model,options){
  const ink={value:new T.Color()},layout={value:0},hatch={value:options.hatch};
  function bind(coat){
    coat.customProgramCacheKey=()=>'mini-stripes';
    coat.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{miniInk:ink,miniLayout:layout,miniHatch:hatch});
      shader.vertexShader='varying vec3 vMiniPanel;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\nvMiniPanel = position;');
      shader.fragmentShader=stripes+shader.fragmentShader.replace(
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
