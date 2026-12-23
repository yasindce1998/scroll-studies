import './style.css';
import { N, labels, sample, score, toLogit } from './model';
import { createGlField } from './field-gl';
import { createCanvasField } from './field-2d';
import type { FieldRenderer } from './field';

type Rect = { x: number; y: number; w: number; h: number };
type Coords = { u: Float32Array; v: Float32Array };

const TAU = Math.PI * 2;
const POS = '#f7f3ff';
const NEG = '#14082c';
const STEP: Record<string, number> = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 };

const page = document.querySelector<HTMLElement>('.page')!;
const copy = document.querySelector<HTMLElement>('.copy')!;
const side = document.querySelector<HTMLElement>('.side')!;
const slider = document.querySelector<HTMLInputElement>('#threshold')!;
const readout = document.querySelector<HTMLElement>('#threshold-value')!;
const fpOut = document.querySelector<HTMLElement>('#fp')!;
const fnOut = document.querySelector<HTMLElement>('#fn')!;
const precisionOut = document.querySelector<HTMLElement>('#precision')!;
const recallOut = document.querySelector<HTMLElement>('#recall')!;
const moveButton = document.querySelector<HTMLButtonElement>('#move')!;
const mistakeButton = document.querySelector<HTMLButtonElement>('#mistakes')!;
const pointCanvas = document.querySelector<HTMLCanvasElement>('#points')!;
const pointCtx = pointCanvas.getContext('2d')!;
const tip = document.querySelector<HTMLElement>('#tip')!;

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

function freshFieldCanvas(current: HTMLCanvasElement): HTMLCanvasElement {
  const next = document.createElement('canvas');
  next.id = 'field';
  next.className = 'field';
  next.setAttribute('aria-hidden', 'true');
  current.replaceWith(next);
  return next;
}

function createRenderer(): FieldRenderer {
  let canvas = document.querySelector<HTMLCanvasElement>('#field')!;
  try {
    const gl = createGlField(canvas);
    if (gl) {
      page.dataset.renderer = 'webgl';
      return gl;
    }
  } catch {
    // fall through to the 2D canvas below
  }
  canvas = freshFieldCanvas(canvas);
  page.dataset.renderer = 'canvas';
  return createCanvasField(canvas);
}

const renderer = createRenderer();

let plot: Rect = { x: 0, y: 0, w: 1, h: 1 };
let viewW = 0;
let viewH = 0;
let dpr = 1;

let seed = 1;
const cur: Coords = { u: new Float32Array(N), v: new Float32Array(N) };
const goal: Coords = { u: new Float32Array(N), v: new Float32Array(N) };
const scores = new Float32Array(N);
const alpha = new Float32Array(N).fill(1);
const kind = new Uint8Array(N);

let threshold = 0.5;
let shownLogit = toLogit(0.5);
let mistakesOnly = false;
let intro = reduce ? 1 : 0;
let clock = 0;
let last = 0;
let hovered = -1;
let measured = '';
let pointerX = -1;
let pointerY = -1;

const hash = (i: number) => (i * 0.61803398875) % 1;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

function box(el: HTMLElement) {
  return { left: el.offsetLeft, top: el.offsetTop, right: el.offsetLeft + el.offsetWidth, bottom: el.offsetTop + el.offsetHeight };
}

function layout() {
  viewW = innerWidth;
  viewH = innerHeight;
  const wide = viewW >= 1000 || (viewW > viewH && viewH < 560);
  page.dataset.layout = wide ? 'wide' : 'narrow';
  const c = box(copy);
  const s = box(side);
  measured = `${c.top},${c.bottom},${s.top},${s.left}`;
  if (wide) {
    const margin = viewH < 560 ? 56 : 96;
    const left = c.right + 40;
    const right = s.left - 40;
    plot = { x: left, y: margin, w: Math.max(160, right - left), h: viewH - margin * 2 };
  } else {
    const top = c.bottom + 16;
    const bottom = s.top - 16;
    plot = { x: 20, y: top, w: viewW - 40, h: Math.max(120, bottom - top) };
  }
  dpr = Math.min(devicePixelRatio || 1, 2);
  page.dataset.plot = [plot.x, plot.y, plot.w, plot.h].map(n => Math.round(n)).join(',');
  renderer.resize(viewW, viewH, Math.min(devicePixelRatio || 1, 1.5));
  pointCanvas.width = Math.round(viewW * dpr);
  pointCanvas.height = Math.round(viewH * dpr);
}

function setSeed(next: number, instant: boolean) {
  seed = next;
  const data = sample(seed);
  goal.u.set(data.u);
  goal.v.set(data.v);
  if (instant) {
    cur.u.set(data.u);
    cur.v.set(data.v);
  }
  for (let i = 0; i < N; i++) scores[i] = score(goal.u[i], goal.v[i]);
  page.dataset.seed = String(seed);
  update();
}

function update() {
  let tp = 0;
  let fp = 0;
  let fn = 0;
  for (let i = 0; i < N; i++) {
    const predicted = scores[i] >= threshold;
    const actual = labels[i] === 1;
    kind[i] = predicted && !actual ? 1 : !predicted && actual ? 2 : 0;
    if (predicted && actual) tp++;
    if (kind[i] === 1) fp++;
    if (kind[i] === 2) fn++;
  }
  const precision = tp + fp ? tp / (tp + fp) : 1;
  const recall = tp + fn ? tp / (tp + fn) : 1;
  const t = threshold.toFixed(2);
  page.dataset.threshold = t;
  page.dataset.fp = String(fp);
  page.dataset.fn = String(fn);
  page.dataset.precision = precision.toFixed(2);
  page.dataset.recall = recall.toFixed(2);
  readout.textContent = t;
  fpOut.textContent = String(fp);
  fnOut.textContent = String(fn);
  precisionOut.textContent = precision.toFixed(2);
  recallOut.textContent = recall.toFixed(2);
  slider.setAttribute('aria-valuetext', `${t}: ${fp} false positives, ${fn} false negatives`);
}

function setThreshold(percent: number) {
  const clamped = Math.min(95, Math.max(5, Math.round(percent)));
  threshold = clamped / 100;
  slider.value = String(clamped);
  update();
}

slider.addEventListener('input', () => setThreshold(Number(slider.value)));
slider.addEventListener('keydown', event => {
  if (event.key === 'Home') {
    event.preventDefault();
    setThreshold(5);
    return;
  }
  if (event.key === 'End') {
    event.preventDefault();
    setThreshold(95);
    return;
  }
  const step = STEP[event.key];
  if (step === undefined) return;
  event.preventDefault();
  setThreshold(Math.round(threshold * 100) + step);
});

moveButton.addEventListener('click', () => setSeed(seed + 1, false));

mistakeButton.addEventListener('click', () => {
  mistakesOnly = !mistakesOnly;
  mistakeButton.setAttribute('aria-pressed', String(mistakesOnly));
  page.dataset.mistakes = mistakesOnly ? 'on' : 'off';
});

addEventListener('pointermove', event => {
  pointerX = event.clientX;
  pointerY = event.clientY;
});
document.documentElement.addEventListener('pointerleave', () => {
  pointerX = -1;
  pointerY = -1;
});
addEventListener('resize', layout);
new ResizeObserver(layout).observe(copy);
new ResizeObserver(layout).observe(side);
document.fonts.ready.then(layout);
function toScreen(i: number) {
  return { x: plot.x + cur.u[i] * plot.w, y: plot.y + (1 - cur.v[i]) * plot.h };
}

function pick(): number {
  if (pointerX < 0) return -1;
  let best = -1;
  let bestD = 18 * 18;
  for (let i = 0; i < N; i++) {
    const p = toScreen(i);
    const d = (p.x - pointerX) ** 2 + (p.y - pointerY) ** 2;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

const VERDICT = ['correct', 'false positive', 'false negative'];

function showTip(i: number) {
  const p = toScreen(i);
  const actual = labels[i] === 1 ? '+' : '−';
  tip.innerHTML = `<b>score ${scores[i].toFixed(2)}</b><span>actual ${actual} · ${VERDICT[kind[i]]}</span>`;
  tip.dataset.kind = String(kind[i]);
  tip.hidden = false;
  let x = p.x + 14;
  if (x + tip.offsetWidth > viewW - 8) x = p.x - 14 - tip.offsetWidth;
  const y = Math.min(viewH - tip.offsetHeight - 8, Math.max(8, p.y - 14));
  tip.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
}

function drawPoints(p: number) {
  pointCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  pointCtx.clearRect(0, 0, viewW, viewH);
  for (let i = 0; i < N; i++) {
    const appear = easeOut(clamp01((p - hash(i) * 0.5) / 0.5));
    if (appear <= 0) continue;
    const { x, y } = toScreen(i);
    const r = 3.4 * (0.35 + 0.65 * appear);
    pointCtx.globalAlpha = alpha[i] * appear;
    pointCtx.beginPath();
    pointCtx.arc(x, y, r, 0, TAU);
    if (labels[i]) {
      pointCtx.fillStyle = POS;
      pointCtx.fill();
    } else {
      pointCtx.fillStyle = NEG;
      pointCtx.fill();
      pointCtx.lineWidth = 1;
      pointCtx.strokeStyle = 'rgba(243, 239, 255, 0.8)';
      pointCtx.stroke();
    }
    if (kind[i]) {
      pointCtx.beginPath();
      pointCtx.arc(x, y, 7, 0, TAU);
      pointCtx.lineWidth = 2.4;
      pointCtx.strokeStyle = 'rgba(8, 4, 16, 0.5)';
      pointCtx.setLineDash([]);
      pointCtx.stroke();
      pointCtx.lineWidth = 1;
      pointCtx.strokeStyle = '#fff6e4';
      pointCtx.setLineDash(kind[i] === 2 ? [3, 2.5] : []);
      pointCtx.stroke();
      pointCtx.setLineDash([]);
    }
    if (i === hovered) {
      pointCtx.beginPath();
      pointCtx.arc(x, y, 12, 0, TAU);
      pointCtx.lineWidth = 1;
      pointCtx.strokeStyle = '#ffffff';
      pointCtx.globalAlpha = 1;
      pointCtx.stroke();
    }
  }
  pointCtx.globalAlpha = 1;
}

function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const signature = `${box(copy).top},${box(copy).bottom},${box(side).top},${box(side).left}`;
  if (signature !== measured) layout();
  if (reduce) {
    shownLogit = toLogit(threshold);
    cur.u.set(goal.u);
    cur.v.set(goal.v);
    for (let i = 0; i < N; i++) alpha[i] = mistakesOnly && kind[i] === 0 ? 0.12 : 1;
  } else {
    clock += dt;
    intro = Math.min(1, intro + dt / 2.4);
    shownLogit += (toLogit(threshold) - shownLogit) * (1 - Math.exp(-dt * 14));
    const move = 1 - Math.exp(-dt * 6);
    const fade = 1 - Math.exp(-dt * 9);
    for (let i = 0; i < N; i++) {
      cur.u[i] += (goal.u[i] - cur.u[i]) * move;
      cur.v[i] += (goal.v[i] - cur.v[i]) * move;
      const target = mistakesOnly && kind[i] === 0 ? 0.12 : 1;
      alpha[i] += (target - alpha[i]) * fade;
    }
  }
  const eased = 1 - Math.pow(1 - intro, 3);
  renderer.draw({
    x: plot.x,
    y: plot.y,
    w: plot.w,
    h: plot.h,
    logitThreshold: shownLogit,
    time: reduce ? 0 : clock,
    intro: eased,
  });

  const h = pick();
  if (h !== hovered) {
    hovered = h;
    page.dataset.hover = String(h);
    if (h >= 0) showTip(h);
    else tip.hidden = true;
  } else if (h >= 0) {
    showTip(h);
  }
  drawPoints(eased);
  requestAnimationFrame(frame);
}

setSeed(seed, true);
layout();
requestAnimationFrame(t => {
  last = t;
  page.dataset.phase = 'ready';
  frame(t);
});
