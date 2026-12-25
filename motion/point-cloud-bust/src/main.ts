import './style.css';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { buildDots, mulberry32, type DotData } from './dots';
import { bustFragment, bustVertex, dustFragment, dustVertex, lightFragment, lightVertex } from './shaders';

const MODEL_URL = `${import.meta.env.BASE_URL}noa-bust.glb`;
const FALLBACK_BYTES = 1.5 * 1024 * 1024;
const TAN15 = Math.tan((15 * Math.PI) / 180);
const TARGET = new Vector3(0, -0.15, 0);
const NIGHT = '#0f110d';
const INK = '#c9d4b8';
const SAGE = '#7fa8a3';
const CREAM = '#f0e5c8';

const page = document.querySelector<HTMLElement>('.page')!;
const stage = document.querySelector<HTMLElement>('#stage')!;
const loader = document.querySelector<HTMLElement>('#loader')!;
const ring = document.querySelector<SVGSVGElement>('#ring')!;
const counter = document.querySelector<HTMLElement>('#counter')!;
const label = document.querySelector<HTMLElement>('#label')!;

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const dpr = Math.min(devicePixelRatio || 1, 2);
const ease = (dt: number, rate: number) => 1 - Math.exp(-dt * rate);

// Loader ring: 96 dots clockwise from 12 o'clock.
const SVG = 'http://www.w3.org/2000/svg';
const ringDots: SVGCircleElement[] = [];
for (let i = 0; i < 96; i++) {
  const angle = (i / 96) * Math.PI * 2 - Math.PI / 2;
  const circle = document.createElementNS(SVG, 'circle');
  circle.setAttribute('cx', (92 * Math.cos(angle)).toFixed(2));
  circle.setAttribute('cy', (92 * Math.sin(angle)).toFixed(2));
  circle.setAttribute('r', '1.6');
  ring.append(circle);
  ringDots.push(circle);
}

let shownPercent = -1;
function setProgress(progress: number) {
  const percent = Math.round(Math.min(1, Math.max(0, progress)) * 100);
  if (percent === shownPercent) return;
  shownPercent = percent;
  counter.textContent = String(percent).padStart(3, '0');
  loader.setAttribute('aria-valuenow', String(percent));
  ringDots.forEach((circle, i) => circle.toggleAttribute('data-on', i / 96 < progress));
}
setProgress(0);

async function download(): Promise<ArrayBuffer> {
  const response = await fetch(MODEL_URL);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const total = Number(response.headers.get('Content-Length')) || 0;
  if (!response.body) {
    const buffer = await response.arrayBuffer();
    setProgress(1);
    return buffer;
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.byteLength;
    setProgress(total > 0 ? Math.min(1, received / total) : Math.min(0.95, received / FALLBACK_BYTES));
  }
  const bytes = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes.buffer;
}

function parse(buffer: ArrayBuffer) {
  return new Promise<DotData>((resolve, reject) => {
    new GLTFLoader().parse(
      buffer,
      '',
      gltf => {
        try {
          resolve(buildDots(gltf.scene));
        } catch (error) {
          reject(error);
        }
      },
      reject,
    );
  });
}

function fail() {
  page.dataset.phase = 'error';
  loader.dataset.error = '';
  counter.textContent = 'Could not load';
  label.textContent = 'Refresh to try again';
  ringDots.forEach(circle => circle.removeAttribute('data-on'));
}

function probeWebGL() {
  try {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('webgl2', { antialias: false, powerPreference: 'high-performance', alpha: false });
    return context ? { canvas, context } : null;
  } catch {
    return null;
  }
}

// --- Shared state, driven the same way with or without WebGL -------------

const camera = new PerspectiveCamera(30, innerWidth / innerHeight, 0.1, 100);
const light = new Vector3(-1.4, 1.2, 1.6);
const lightTarget = light.clone();
const head = new Vector2(0, 0);
const pointer = { active: false, touch: false, last: 0, ndc: new Vector2() };
let assemble = reduce ? 1 : 0;
let lightOn = reduce ? 1 : 0;
let dustOn = reduce ? 1 : 0;
let ringRadius = 1;

function fitCamera() {
  const aspect = innerWidth / innerHeight;
  const distance = Math.max(2.35 / TAN15, 1.7 / (TAN15 * aspect));
  camera.aspect = aspect;
  camera.position.set(0, -0.15, distance);
  camera.lookAt(TARGET);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  ringRadius = 92 * ((2 * distance * TAN15) / innerHeight);
}

const ray = new Vector3();
function pointerToLight(x: number, y: number) {
  pointer.ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  ray.set(pointer.ndc.x, pointer.ndc.y, 0.5).unproject(camera).sub(camera.position);
  const t = (2.6 - camera.position.z) / ray.z;
  lightTarget.copy(camera.position).addScaledVector(ray, t);
}

function onPointer(event: PointerEvent) {
  pointer.active = true;
  pointer.touch = event.pointerType === 'touch';
  pointer.last = performance.now();
  pointerToLight(event.clientX, event.clientY);
}
addEventListener('pointermove', onPointer);
addEventListener('pointerdown', onPointer);
addEventListener('pointerout', event => { if (!event.relatedTarget) pointer.active = false; });
addEventListener('blur', () => { pointer.active = false; });

function writeState() {
  page.dataset.assemble = assemble.toFixed(2);
  page.dataset.headX = head.x.toFixed(3);
  page.dataset.headY = head.y.toFixed(3);
}

function markReady() {
  if (page.dataset.phase !== 'ready') page.dataset.phase = 'ready';
}

// --- WebGL renderer ------------------------------------------------------

function startWebGL(dots: DotData, gl: { canvas: HTMLCanvasElement; context: WebGL2RenderingContext }) {
  const renderer = new WebGLRenderer({ canvas: gl.canvas, context: gl.context, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(new Color(NIGHT), 1);
  stage.append(renderer.domElement);
  const scene = new Scene();

  const bustGeometry = new BufferGeometry();
  bustGeometry.setAttribute('position', new BufferAttribute(dots.position, 3));
  bustGeometry.setAttribute('normal', new BufferAttribute(dots.normal, 3));
  bustGeometry.setAttribute('aRand', new BufferAttribute(dots.rand, 1));
  bustGeometry.setAttribute('aShade', new BufferAttribute(dots.shade, 2));
  bustGeometry.setAttribute('aPart', new BufferAttribute(dots.part, 1));
  const bustUniforms = {
    uTime: { value: 0 },
    uAssemble: { value: assemble },
    uSize: { value: 26 * dpr },
    uGlint: { value: -9 },
    uShine: { value: 99 },
    uHead: { value: new Vector2() },
    uLight: { value: light },
    uRingCenter: { value: TARGET.clone() },
    uRingRadius: { value: ringRadius },
    uInk: { value: new Color(INK) },
    uBlue: { value: new Color(SAGE) },
    uCream: { value: new Color(CREAM) },
  };
  const blend = { transparent: true, depthWrite: false, blending: AdditiveBlending };
  const bust = new Points(bustGeometry, new ShaderMaterial({ ...blend, uniforms: bustUniforms, vertexShader: bustVertex, fragmentShader: bustFragment }));
  bust.frustumCulled = false;

  const lightGeometry = new BufferGeometry();
  lightGeometry.setAttribute('position', new BufferAttribute(new Float32Array(3), 3));
  const lightUniforms = { uLight: { value: light }, uOn: { value: lightOn }, uDpr: { value: dpr } };
  const lamp = new Points(lightGeometry, new ShaderMaterial({ ...blend, uniforms: lightUniforms, vertexShader: lightVertex, fragmentShader: lightFragment }));
  lamp.frustumCulled = false;

  const random = mulberry32(0xd057);
  const dustCount = 900;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustRand = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) {
    dustPositions[i * 3] = -9 + random() * 18;
    dustPositions[i * 3 + 1] = -6 + random() * 12;
    dustPositions[i * 3 + 2] = -6 + random() * 8;
    dustRand[i] = random();
  }
  const dustGeometry = new BufferGeometry();
  dustGeometry.setAttribute('position', new BufferAttribute(dustPositions, 3));
  dustGeometry.setAttribute('aRand', new BufferAttribute(dustRand, 1));
  const dustUniforms = { uTime: { value: 0 }, uOn: { value: dustOn }, uDpr: { value: dpr }, uInk: { value: new Color(INK) } };
  const dust = new Points(dustGeometry, new ShaderMaterial({ ...blend, uniforms: dustUniforms, vertexShader: dustVertex, fragmentShader: dustFragment }));
  dust.frustumCulled = false;

  scene.add(dust, bust, lamp);

  const resize = () => {
    fitCamera();
    renderer.setSize(innerWidth, innerHeight, false);
    bustUniforms.uRingRadius.value = ringRadius;
  };
  addEventListener('resize', resize);
  resize();

  return (time: number, shine: number, glint: number) => {
    bustUniforms.uTime.value = time;
    dustUniforms.uTime.value = time;
    bustUniforms.uAssemble.value = assemble;
    bustUniforms.uShine.value = shine;
    bustUniforms.uGlint.value = glint;
    bustUniforms.uHead.value.set(head.x, -head.y);
    lightUniforms.uOn.value = lightOn;
    dustUniforms.uOn.value = dustOn;
    renderer.render(scene, camera);
  };
}

// --- Static 2D fallback when WebGL is unavailable --------------------------

function startFallback(dots: DotData) {
  const canvas = document.createElement('canvas');
  stage.append(canvas);
  const context = canvas.getContext('2d');
  const key = new Vector3(-0.5, 0.6, 0.7).normalize();
  const point = new Vector3();
  const draw = () => {
    fitCamera();
    const pixelWidth = Math.round(innerWidth * dpr);
    const pixelHeight = Math.round(innerHeight * dpr);
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    if (!context) return;
    context.fillStyle = NIGHT;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.globalCompositeOperation = 'lighter';
    context.fillStyle = INK;
    const scale = canvas.height / 2;
    for (let i = 0; i < dots.count; i++) {
      const o = i * 3;
      point.set(dots.position[o], dots.position[o + 1], dots.position[o + 2]).project(camera);
      const nx = dots.normal[o];
      const ny = dots.normal[o + 1];
      const nz = dots.normal[o + 2];
      const lit = Math.max(0, nx * key.x + ny * key.y + nz * key.z);
      const r = dots.rand[i];
      context.globalAlpha = Math.min(1, (0.3 + lit * 0.4) * (0.6 + r * 0.5) * 0.55);
      const size = (0.9 + r * r * 1.2) * dpr;
      context.fillRect((point.x + 1) * (canvas.width / 2) - size / 2, (1 - point.y) * scale - size / 2, size, size);
    }
    context.globalAlpha = 1;
    context.globalCompositeOperation = 'source-over';
  };
  addEventListener('resize', draw);
  draw();
}

// --- Timeline ---------------------------------------------------------------

function run(dots: DotData) {
  page.dataset.dots = String(dots.count);
  fitCamera();
  const gl = probeWebGL();
  const render = gl ? startWebGL(dots, gl) : null;
  page.dataset.renderer = render ? 'webgl' : 'fallback';
  if (!render) {
    startFallback(dots);
    assemble = 1;
    writeState();
  }

  const glintFrom = dots.glintMin - 0.15;
  const glintTo = dots.glintMax + 0.15;
  const start = performance.now();
  let previous = start;
  let clock = 0;

  const frame = (now: number) => {
    const dt = Math.min(0.05, Math.max(0, (now - previous) / 1000));
    previous = now;
    // The timeline follows the wall clock so slow GPUs still finish the entrance on schedule.
    const t = (now - start) / 1000;
    if (!reduce) clock += dt;

    if (!reduce) assemble = Math.min(1, t / 2.6);
    if (assemble > 0.55) markReady();

    const idle = !pointer.active || (pointer.touch && now - pointer.last > 1500);
    if (idle) {
      lightTarget.set(1.9 * Math.sin(0.45 * clock), 0.5 + 0.8 * Math.cos(0.33 * clock), 2.6);
    }
    if (reduce) {
      light.copy(lightTarget);
    } else {
      light.lerp(lightTarget, ease(dt, 5));
      const hx = idle ? 0.35 * Math.sin(0.45 * clock) : 0.5 * pointer.ndc.x;
      const hy = idle ? 0.12 * Math.cos(0.33 * clock) : 0.18 * pointer.ndc.y;
      const rate = idle ? 1.5 : 3;
      head.x += (hx - head.x) * ease(dt, rate);
      head.y += (hy - head.y) * ease(dt, rate);
      lightOn += (Math.min(1, 1.6 * assemble) - lightOn) * ease(dt, 4);
      dustOn += (1 - dustOn) * ease(dt, 0.8);
    }

    let shine = 99;
    let glint = -9;
    if (!reduce) {
      if (t >= 2.34 && t <= 4.54) {
        const s = (t - 2.34) / 2.2;
        shine = 2.8 - (1 - (1 - s) ** 2) * 7.4;
      }
      if (t >= 4.6) {
        const phase = (t - 4.6) % 4.2;
        if (phase < 0.9) glint = glintFrom + (glintTo - glintFrom) * (phase / 0.9);
      }
    }

    writeState();
    render?.(reduce ? 0 : clock, shine, glint);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

async function boot() {
  let dots: DotData;
  try {
    dots = await parse(await download());
  } catch {
    fail();
    return;
  }
  setProgress(1);
  if (!reduce) await new Promise(resolve => setTimeout(resolve, 380));
  run(dots);
}

writeState();
boot();
