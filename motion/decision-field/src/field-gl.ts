import { MODEL, RAMP_T, rampRgb } from './model';
import type { FieldFrame, FieldRenderer } from './field';

const VERT = `#version 300 es
in vec2 aPos;
void main() {
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAG = `#version 300 es
precision highp float;
uniform vec4 uRect;
uniform vec4 uM1;
uniform vec4 uM2;
uniform vec3 uRamp[7];
uniform float uRampT[7];
uniform float uLT;
uniform float uTime;
uniform float uIntro;
out vec4 fragColor;

float logitAt(vec2 uv) {
  float lin = ((uv.x - 0.5) * uM1.x + (uv.y - 0.5) * uM1.y) * uM1.z;
  return lin + uM1.w * sin(uM2.x * uv.x + uM2.z) * cos(uM2.y * uv.y + uM2.w);
}

vec3 rampAt(float t) {
  vec3 col = uRamp[0];
  for (int i = 1; i < 7; i++) {
    col = mix(col, uRamp[i], smoothstep(uRampT[i - 1], uRampT[i], t));
  }
  return col;
}

void main() {
  vec2 px = gl_FragCoord.xy;
  vec2 uv = (px - uRect.xy) / uRect.zw;
  vec2 c = clamp(uv, 0.0, 1.0);
  vec3 bg = vec3(0.0196, 0.0157, 0.0471);
  vec3 iris = vec3(0.42, 0.30, 1.0);

  float dOut = length(max(abs(uv - 0.5) - 0.5, 0.0) * uRect.zw);
  vec3 outside = bg + iris * exp(-dOut / 140.0) * 0.12 * uIntro;

  float L = logitAt(c);
  float p = 1.0 / (1.0 + exp(-L));
  vec3 f = rampAt(p);

  float g = L / 0.75 + uTime * 0.04;
  float dl = 0.5 - abs(fract(g) - 0.5);
  float dg = fwidth(g);
  float contour = 1.0 - smoothstep(dg * 0.5, dg * 1.5, dl);
  f = mix(f, vec3(1.0), contour * 0.14);

  float dt = abs(L - uLT);
  float wl = fwidth(L);
  float core = 1.0 - smoothstep(wl * 0.5, wl * 1.5, dt);
  float halo = exp(-dt / (wl * 10.0 + 1e-4));
  f += vec3(1.0, 0.72, 0.36) * halo * 0.22;
  f = mix(f, vec3(1.0, 0.95, 0.85), core);

  float n = fract(sin(dot(px, vec2(12.9898, 78.233))) * 43758.5453);
  f += (n - 0.5) * 0.035;

  vec3 inside = mix(bg, f, uIntro);
  float inMask = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
  fragColor = vec4(mix(outside, inside, inMask), 1.0);
}`;

function compile(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
}

export function createGlField(canvas: HTMLCanvasElement): FieldRenderer | null {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false });
  if (!gl) return null;
  const vert = compile(gl, gl.VERTEX_SHADER, VERT);
  const frag = compile(gl, gl.FRAGMENT_SHADER, FRAG);
  if (!vert || !frag) return null;
  const program = gl.createProgram();
  if (!program) return null;
  gl.attachShader(program, vert);
  gl.attachShader(program, frag);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(program, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const uRect = gl.getUniformLocation(program, 'uRect');
  const uM1 = gl.getUniformLocation(program, 'uM1');
  const uM2 = gl.getUniformLocation(program, 'uM2');
  const uRamp = gl.getUniformLocation(program, 'uRamp[0]');
  const uRampT = gl.getUniformLocation(program, 'uRampT[0]');
  const uLT = gl.getUniformLocation(program, 'uLT');
  const uTime = gl.getUniformLocation(program, 'uTime');
  const uIntro = gl.getUniformLocation(program, 'uIntro');

  const rampFlat = new Float32Array(rampRgb.length * 3);
  rampRgb.forEach((rgb, i) => rampFlat.set(rgb, i * 3));
  const rampT = new Float32Array(RAMP_T);
  gl.uniform4f(uM1, MODEL.c, MODEL.s, MODEL.k, MODEL.amp);
  gl.uniform4f(uM2, MODEL.f1, MODEL.f2, MODEL.p1, MODEL.p2);
  gl.uniform3fv(uRamp, rampFlat);
  gl.uniform1fv(uRampT, rampT);

  let viewHeight = 0;
  let scale = 1;

  return {
    resize(width, height, nextScale) {
      scale = nextScale;
      viewHeight = height;
      const pixelWidth = Math.max(1, Math.round(width * scale));
      const pixelHeight = Math.max(1, Math.round(height * scale));
      if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
      if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
      gl.viewport(0, 0, canvas.width, canvas.height);
    },
    draw(frame: FieldFrame) {
      const { x, y, w, h } = frame;
      gl.uniform4f(uRect, x * scale, (viewHeight - (y + h)) * scale, w * scale, h * scale);
      gl.uniform1f(uLT, frame.logitThreshold);
      gl.uniform1f(uTime, frame.time);
      gl.uniform1f(uIntro, frame.intro);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
  };
}
