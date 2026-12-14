import { Effect, EffectAttribute } from 'postprocessing'
import { Uniform } from 'three'

// Render after tone mapping and before the HTML instruments. Only the curved
// surface of each drop samples displaced pixels from the rendered scene.
const shader = `
  uniform float seconds, rainfall, airflow;

  vec3 hashCell(vec2 cell, float seed) {
    return fract(sin(vec3(dot(cell, vec2(127.1, 311.7)),
      dot(cell, vec2(269.5, 183.3)), dot(cell, vec2(419.2, 371.9))) + seed) * 43758.5453);
  }

  vec4 droplets(vec2 p, float seed, float spacing, float slides) {
    vec2 grid = p * spacing;
    vec3 hash = hashCell(floor(grid), seed);
    float age = fract(seconds / mix(2.6, 6.4, hash.x) + hash.y);
    float opacity = smoothstep(0.01, 0.14, age) * (1. - smoothstep(0.76, 1., age));
    if (hash.z > rainfall * mix(.39, .66, slides) || opacity < .01) return vec4(0.);

    float radius = mix(.053, .215, pow(hash.x, 1.44));
    float flow = slides * age * age;
    vec2 center = vec2(mix(.26, .74, hash.y), mix(.28, .67, hash.z));
    center.y -= flow * .19;
    center.x += flow * .14 * airflow * sign(p.x - .5 * aspect);
    center = clamp(center, vec2(.23, .21), vec2(.77, .70));
    vec2 q = (fract(grid) - center) / vec2(radius, radius * (1. + flow * .74));
    float d = dot(q, q);
    float mask = 1. - smoothstep(.65, 1., d);
    float shape = sqrt(max(0., 1. - d));
    float edgeLight = smoothstep(.39, .89, d) * max(0., q.y * .72 - q.x * .21);
    float shadow = smoothstep(.33, .77, d) * max(0., -q.y * .36);
    float streak = slides * (1. - smoothstep(.03, .84, abs(q.x) + .21 * max(0., q.y - 1.)))
      * smoothstep(.45, 1.1, q.y) * (1. - smoothstep(1.32, 2.25, q.y)) * flow * .25;
    return vec4(q * shape * mask * opacity * radius / spacing,
      (edgeLight * .34 - shadow * .26) * mask * opacity, (mask + streak) * opacity);
  }

  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    outputColor = inputColor;
    if (rainfall <= .01) return;
    vec2 p = uv * vec2(aspect, 1.);
    vec4 spray = droplets(p + vec2(.021, .034), 109.2, 15.6, 0.);
    vec4 beads = droplets(p - vec2(.028, .009), 21.7, 7.8, 1.);
    vec4 water = spray + beads;
    if (water.a < .005) return;
    vec2 bent = clamp(uv - water.xy / vec2(aspect, 1.) * 1.68, vec2(.001), vec2(.999));
    vec3 throughWater = texture2D(inputBuffer, bent).rgb;
    float center = smoothstep(.06, .48, distance(uv,vec2(.5,.53)));
    float fade = mix(.50,1.,center) * rainfall;
    vec3 glint = vec3(.79,.91,1.) * water.z;
    outputColor.rgb = mix(inputColor.rgb, throughWater * (1. - .10 * water.a) + glint,
      clamp(water.a * fade, 0., 1.));
  }
`

export function makeRainLens() {
  const uniforms = new Map([
    ['seconds', new Uniform(0)],
    ['rainfall', new Uniform(0)],
    ['airflow', new Uniform(0)],
  ])
  return new Effect('RainLens', shader, { attributes: EffectAttribute.CONVOLUTION, uniforms })
}
