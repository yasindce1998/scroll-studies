export const bustVertex = /* glsl */ `
uniform float uTime;
uniform float uAssemble;
uniform float uSize;
uniform float uGlint;
uniform float uShine;
uniform vec2 uHead;
uniform vec3 uLight;
uniform vec3 uRingCenter;
uniform float uRingRadius;

attribute float aRand;
attribute vec2 aShade;
attribute float aPart;

varying float vBright;
varying float vAlpha;
varying float vShine;
varying float vGlint;
varying float vLens;

const vec3 PIVOT = vec3(0.0, -1.0, 0.0);
const float TAU = 6.28318530718;

vec3 turn(vec3 v, float head) {
  float ay = uHead.x * (0.25 + 0.75 * head);
  float ax = uHead.y * head;
  float cx = cos(ax);
  float sx = sin(ax);
  v = vec3(v.x, v.y * cx - v.z * sx, v.y * sx + v.z * cx);
  float cy = cos(ay);
  float sy = sin(ay);
  return vec3(v.x * cy + v.z * sy, v.y, -v.x * sy + v.z * cy);
}

void main() {
  float head = smoothstep(-1.3, -0.6, position.y);
  vec3 n = normalize(turn(normal, head));
  vec3 home = turn(position - PIVOT, head) + PIVOT;
  home += n * sin(uTime * 1.4 + aRand * 60.0) * 0.006;

  float r2 = fract(sin(aRand * 91.7) * 43758.5453);
  float t = clamp((uAssemble - aRand * 0.45) / 0.55, 0.0, 1.0);
  float e = t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0;

  float angle = aRand * TAU;
  float radius = uRingRadius * (1.0 + (r2 - 0.5) * 0.06);
  vec3 start = uRingCenter + vec3(cos(angle), sin(angle), 0.0) * radius;
  vec3 arc = vec3(sin(aRand * 40.0 + uTime * 0.3), cos(aRand * 31.0), 0.9 + r2 * 1.4) * sin(e * 3.14159265) * 0.45;
  vec3 pos = mix(start, home, e) + arc;

  vec3 toLight = uLight - home;
  float lit = max(dot(n, normalize(toLight)), 0.0) / (1.0 + dot(toLight, toLight) * 0.32);
  float key = max(dot(n, normalize(vec3(-0.5, 0.6, 0.7))), 0.0);
  float facing = normalize(normalMatrix * n).z;
  float rim = pow(1.0 - abs(facing), 3.0);

  float b = 0.3 + key * 0.22 + lit * 1.5 + rim * 0.14;
  b *= mix(0.55, 1.0, smoothstep(-0.3, 0.25, facing));

  float ridge = aShade.x;
  b *= ridge > 0.0 ? 1.0 + ridge * 0.7 : 1.0 + ridge * 0.5;
  b += aShade.y * (0.26 + key * 0.3);

  float leaf = step(1.5, aPart) * step(aPart, 2.5);
  float frame = step(2.5, aPart) * step(aPart, 3.5);
  float lens = step(3.5, aPart);
  b *= mix(1.0, 0.9, leaf);
  b *= mix(1.0, 0.78, max(frame, lens));
  b *= mix(1.0, 0.7, lens);
  b *= 0.7 + r2 * 0.5;

  float glint = smoothstep(0.09, 0.0, abs(position.x - uGlint)) * (leaf + frame + lens);
  b += glint * 1.2;

  float band = home.y - home.x * 0.5 - uShine;
  float shine = exp(-band * band * 4.0);
  b += shine * 1.3;

  vec4 mv = viewMatrix * vec4(pos, 1.0);
  float depth = -mv.z;
  vBright = b;
  vAlpha = mix(0.75, 1.0, e);
  vShine = shine;
  vGlint = glint;
  vLens = lens;
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * (0.45 + r2 * r2 * 1.3) * (1.0 + shine * 0.6) / depth;
}
`;

export const bustFragment = /* glsl */ `
uniform vec3 uInk;
uniform vec3 uBlue;
uniform vec3 uCream;
varying float vBright;
varying float vAlpha;
varying float vShine;
varying float vGlint;
varying float vLens;

void main() {
  vec2 c = gl_PointCoord - 0.5;
  float r2 = dot(c, c);
  if (r2 > 0.25) discard;
  float a = exp(-16.0 * r2) * vAlpha;
  vec3 ink = mix(uInk, uCream, clamp(vShine * 0.6, 0.0, 1.0));
  ink = mix(ink, uBlue, 0.6 * vLens);
  ink = mix(ink, uBlue, clamp(vGlint * 0.7, 0.0, 1.0));
  gl_FragColor = vec4(ink * vBright * a, 1.0);
}
`;

export const lightVertex = /* glsl */ `
uniform vec3 uLight;
uniform float uOn;
uniform float uDpr;
void main() {
  vec4 mv = viewMatrix * vec4(uLight, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = 240.0 * uDpr * uOn / -mv.z;
}
`;

export const lightFragment = /* glsl */ `
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  if (r > 1.0) discard;
  float core = smoothstep(0.14, 0.08, r);
  float glow = exp(-4.0 * r) * 0.45 + exp(-12.0 * r) * 0.7;
  gl_FragColor = vec4(vec3(core + glow), 1.0);
}
`;

export const dustVertex = /* glsl */ `
uniform float uTime;
uniform float uOn;
uniform float uDpr;
attribute float aRand;
varying float vBright;
void main() {
  vec3 p = position;
  p.y = mod(p.y + 6.0 + uTime * (0.03 + aRand * 0.05), 12.0) - 6.0;
  p.x += sin(uTime * 0.2 + aRand * 40.0) * 0.15;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = 22.0 * uDpr * (0.5 + aRand) / -mv.z;
  vBright = (0.1 + aRand * 0.18) * uOn;
}
`;

export const dustFragment = /* glsl */ `
uniform vec3 uInk;
varying float vBright;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float r2 = dot(c, c);
  if (r2 > 0.25) discard;
  gl_FragColor = vec4(uInk * vBright * exp(-16.0 * r2), 1.0);
}
`;
