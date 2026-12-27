// The 787B wrap is evaluated in body coordinates (metres), including on the
// instanced road car. This keeps the seams continuous over the sidepods and
// avoids separate decal surfaces, fonts and texture downloads.
const wrap = /* glsl */ `
varying vec3 vBody787;
uniform vec3 orange787, green787, white787, blue787;

float edge787(float d) {
  float aa = max(fwidth(d) * 0.55, 0.0003);
  return 1.0 - smoothstep(-aa, aa, d);
}
vec3 livery787(vec3 base) {
  float x = abs(vBody787.x), y = vBody787.y, z = vBody787.z;
  bool wing = z < -1.9;
  bool mirror = y > 0.74 && z > 1.19;
  if (distance(base, orange787) < 0.0001) {
    if (wing || mirror) return base;
    // Unfold the two flanks about the fender shoulders. The green panels
    // meet at the waist, then fan back out across the low side sills.
    float u = x + max(0.0, 0.687 - y) * smoothstep(0.76, 0.99, x);
    float nose = 0.16 + (2.29 - z) * 0.76 - x;
    float cab = u + abs(z - 0.17) * 0.78 - 1.095;
    float sill = 1.095 - u + abs(z - 0.17) * 0.78;
    float stern = x + (z + 1.23) * 0.86 - max(0.0, 0.68 - y) * 0.58;
    float green = min(min(nose, stern), min(cab, sill));
    float rear = x - min((z + 1.52) * 0.68, (0.44 - z) * 0.74);
    float boundary = min(max(abs(green), -rear), abs(rear));
    vec3 ink = mix(base, green787, edge787(green));
    ink = mix(ink, white787, edge787(rear));
    // A broken white seam follows the diagonals. Fade towards the mean
    // coverage when a whole stitch projects to less than a screen pixel.
    float phase = (z + 0.75 * y * (1.0 - smoothstep(-1.82, -1.76, z))) / 0.097;
    float mark = abs(fract(phase) - 0.5);
    float dash = mix(1.0 - smoothstep(0.335, 0.375, mark), 0.71,
                     smoothstep(0.12, 0.65, fwidth(phase)));
    return mix(ink, vec3(1.0), dash * edge787(boundary - 0.015));
  }
  if (distance(base, white787) < 0.0001) {
    if (wing) return x < 0.982 ? blue787 : base;
    if (mirror) return base;
    // A pinstriped loop around the windshield narrows to a single point
    // behind the engine. A separate low sweep carries blue into side view.
    float front = (z - 0.36) / 1.18;
    float loop = z > 0.36 ? (length(vec2(x / 0.66, front)) - 1.0) * 0.66
                           : x + 0.66 * pow((0.36 - z) / 2.1, 1.65) - 0.66;
    float band = min(abs(loop + 0.093) - 0.069, abs(loop) - 0.011);
    band = max(band, 0.023 - x - max(0.0, 1.22 - z));
    float belt = y - 0.175 - 0.086 * max(0.0, 0.7 - z);
    float side = max(max(0.855 - x, z - 1.45), min(belt, abs(belt - 0.036) - 0.009));
    float skirt = min(side, max(y - 0.095, 1.70 - z));
    return mix(base, blue787, edge787(min(band, skirt)));
  }
  return base;
}
`;

export function apply787BPaint(T,material,options){
  const [orange,white]=options;
  material.customProgramCacheKey=()=>'mazda-787b-paint';
  material.onBeforeCompile=shader=>{
    for(const [key,hex] of Object.entries({orange787:orange.hex,green787:orange.accent,
      white787:white.hex,blue787:white.accent})){
      shader.uniforms[key]={value:new T.Color(hex)};
    }
    shader.vertexShader='varying vec3 vBody787;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nvBody787 = position;');
    shader.fragmentShader=wrap+shader.fragmentShader.replace(
      '#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb = livery787(diffuseColor.rgb);');
  };
}
