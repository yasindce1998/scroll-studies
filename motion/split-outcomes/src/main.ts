import './style.css';
import { playRun, WAVE_SAMPLES, type Run, type Side, type Tone } from './sim';

type Key = 'flaky' | 'fixed';

interface View {
  root: HTMLElement;
  steps: HTMLLIElement[];
  lines: HTMLOListElement;
  canvas: HTMLCanvasElement;
  badge: HTMLElement;
  big: HTMLElement;
  sub: HTMLElement;
  jitter: HTMLElement;
  toast: HTMLElement;
  toastMsg: HTMLElement;
  button: HTMLElement;
  shown: number;
  rate: HTMLElement;
}

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const WAVE = { flaky: '#ff6a5c', fixed: '#2fc37c' };
const WAVE_BASE = '#ffffff1f';
const RATE_SMOOTH = { drag: 18, ease: 6 };

const page = document.querySelector<HTMLElement>('.page')!;
const stage = document.querySelector<HTMLElement>('#stage')!;
const grip = document.querySelector<HTMLElement>('#grip')!;
const rerun = document.querySelector<HTMLButtonElement>('#rerun')!;
const runN = document.querySelector<HTMLElement>('#run-n')!;
const status = document.querySelector<HTMLElement>('#status')!;

function viewOf(key: Key): View {
  const root = document.getElementById(key)!;
  const q = <T extends Element>(selector: string) => root.querySelector<T>(selector)!;
  return {
    root,
    steps: Array.from(root.querySelectorAll<HTMLLIElement>('.steps li')),
    lines: q<HTMLOListElement>('.lines'),
    canvas: q<HTMLCanvasElement>('canvas'),
    badge: q<HTMLElement>('[data-badge]'),
    big: q<HTMLElement>('.big'),
    sub: q<HTMLElement>('[data-sub]'),
    jitter: q<HTMLElement>('[data-jitter]'),
    toast: q<HTMLElement>('.toast'),
    toastMsg: q<HTMLElement>('.toast .msg'),
    button: q<HTMLElement>('.ripple')!.parentElement!,
    shown: 0,
    rate: document.querySelector<HTMLElement>(`[data-rate="${key}"]`)!,
  };
}

const views: Record<Key, View> = { flaky: viewOf('flaky'), fixed: viewOf('fixed') };
const tally: Record<Key, { pass: number; total: number }> = {
  flaky: { pass: 0, total: 0 },
  fixed: { pass: 0, total: 0 },
};

let split = reduce ? 50 : 0;
let target = reduce ? 50 : 0;
let dragging = false;
let vertical = false;
let areaTop = 0;
let areaBottom = 0;
let height = innerHeight;
let runs = 0;
let run: Run | null = null;
let started = 0;
let animating = false;
let last = performance.now();

const clamp = (value: number) => Math.min(100, Math.max(0, value));

function stepEnds(side: Side) {
  let clock = 0;
  return side.steps.map(step => (clock += step.ms));
}

function paintSide(key: Key, side: Side, t: number) {
  const v = views[key];
  const ends = stepEnds(side);
  let start = 0;

  side.steps.forEach((step, i) => {
    const li = v.steps[i];
    const end = ends[i];
    let state: string;
    let p = 0;
    if (t < start) state = 'todo';
    else if (t < end) {
      state = 'run';
      p = (t - start) / (end - start);
    } else state = step.state;
    if (li.dataset.state !== state) li.dataset.state = state;
    li.style.setProperty('--p', p.toFixed(3));
    const ms = li.querySelector<HTMLElement>('.ms')!;
    const text = state === 'pass' || state === 'fail' ? `${Math.round(step.ms)} ms` : state === 'run' ? '…' : '–';
    if (ms.textContent !== text) ms.textContent = text;
    start = end;
  });

  while (v.shown < side.lines.length && t >= side.lines[v.shown].at) {
    const line = side.lines[v.shown++];
    const li = document.createElement('li');
    li.dataset.tone = line.tone;
    const time = document.createElement('span');
    time.textContent = `${(line.at / 1000).toFixed(2)}s`;
    const text = document.createElement('span');
    text.textContent = line.text;
    li.append(time, text);
    v.lines.append(li);
    v.lines.scrollTop = v.lines.scrollHeight;
  }

  let tone: Tone | 'idle' = 'idle';
  let message = 'Waiting for a click';
  if (t >= ends[1]) {
    tone = 'info';
    message = side.stutter ? 'Double click, retrying' : 'Clicking Place order';
  }
  if (t >= ends[2]) message = 'Order sent';
  if (t >= ends[3]) {
    tone = side.passed ? 'ok' : 'bad';
    message = side.passed ? 'Receipt shown' : 'No receipt';
  }
  if (v.toast.dataset.state !== tone) v.toast.dataset.state = tone;
  if (v.toastMsg.textContent !== message) v.toastMsg.textContent = message;
  v.button.classList.toggle('hit', t >= ends[1]);

  const done = t >= side.total;
  const badgeState = done ? (side.passed ? 'pass' : 'fail') : t > 0 ? 'run' : 'idle';
  const badge = done ? (side.passed ? 'Passed' : 'Failed') : t > 0 ? 'Running' : 'Ready';
  if (v.badge.dataset.state !== badgeState) v.badge.dataset.state = badgeState;
  if (v.badge.textContent !== badge) v.badge.textContent = badge;
  const big = done ? (side.passed ? 'PASS' : 'FAIL') : t > 0 ? '…' : '–';
  if (v.big.textContent !== big) v.big.textContent = big;
  const outcome = done ? (side.passed ? 'pass' : 'fail') : '';
  if (v.root.dataset.outcome !== outcome) v.root.dataset.outcome = outcome;

  drawWave(v.canvas, side, Math.min(1, t / side.total), WAVE[key]);
}

function drawWave(canvas: HTMLCanvasElement, side: Side, frac: number, color: string) {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (!w || !h) return;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const mid = h / 2;
  ctx.lineWidth = 1;
  ctx.strokeStyle = WAVE_BASE;
  ctx.beginPath();
  ctx.moveTo(0, mid);
  ctx.lineTo(w, mid);
  ctx.stroke();

  const shown = Math.floor(frac * WAVE_SAMPLES);
  ctx.lineWidth = 1.6;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.beginPath();
  for (let i = 0; i < shown; i++) {
    const x = (i / (WAVE_SAMPLES - 1)) * w;
    const y = mid - Math.max(-1, Math.min(1, side.wave[i])) * (mid - 3);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function passRate(key: Key) {
  const { pass, total } = tally[key];
  return total ? `${Math.round((pass / total) * 100)}%` : '–';
}

function finish(current: Run) {
  animating = false;
  tally.flaky.total++;
  if (current.flaky.passed) tally.flaky.pass++;
  tally.fixed.total++;
  if (current.fixed.passed) tally.fixed.pass++;
  page.dataset.flakyResult = current.flaky.passed ? 'pass' : 'fail';
  page.dataset.fixedResult = current.fixed.passed ? 'pass' : 'fail';
  for (const key of ['flaky', 'fixed'] as const) {
    views[key].rate.textContent = passRate(key);
    views[key].sub.textContent = `${tally[key].pass} of ${tally[key].total} passed`;
  }
  status.textContent = `Run ${runs}: flaky ${current.flaky.passed ? 'passed' : 'failed'}, fixed passed. Pass rate flaky ${passRate('flaky')}, fixed ${passRate('fixed')}.`;
}

function renderRun(now: number) {
  if (!run || !animating) return;
  const t = reduce ? Infinity : now - started;
  paintSide('flaky', run.flaky, t);
  paintSide('fixed', run.fixed, t);
  if (t >= run.flaky.total && t >= run.fixed.total) finish(run);
}

function startRun() {
  runs += 1;
  run = playRun(runs);
  started = performance.now();
  animating = true;
  page.dataset.runs = String(runs);
  runN.textContent = String(runs).padStart(2, '0');
  page.dataset.flakyResult = 'running';
  page.dataset.fixedResult = 'running';
  for (const key of ['flaky', 'fixed'] as const) {
    const v = views[key];
    v.lines.replaceChildren();
    v.shown = 0;
    v.jitter.textContent = String(run[key].jitter);
  }
  renderRun(performance.now());
}

function paintSplit() {
  const s = split.toFixed(2);
  if (vertical) {
    const y = areaTop + (split / 100) * (height - areaTop - areaBottom);
    views.flaky.root.style.clipPath = `inset(0 0 ${(height - y).toFixed(2)}px 0)`;
    views.fixed.root.style.clipPath = `inset(${y.toFixed(2)}px 0 0 0)`;
    stage.style.setProperty('--s', `${y.toFixed(2)}px`);
  } else {
    views.flaky.root.style.clipPath = `inset(0 ${(100 - split).toFixed(2)}% 0 0)`;
    views.fixed.root.style.clipPath = `inset(0 0 0 ${s}%)`;
    stage.style.setProperty('--s', `${s}%`);
  }
  const rounded = String(Math.round(split));
  if (page.dataset.split !== rounded) {
    page.dataset.split = rounded;
    grip.setAttribute('aria-valuenow', rounded);
    grip.setAttribute('aria-valuetext', `Flaky run ${rounded}%, fixed run ${100 - Number(rounded)}%`);
  }
}

function fit() {
  const next = innerWidth <= 760;
  vertical = next;
  page.dataset.orient = next ? 'v' : 'h';
  const style = getComputedStyle(page);
  areaTop = parseFloat(style.getPropertyValue('--top')) || 0;
  areaBottom = parseFloat(style.getPropertyValue('--bottom')) || 0;
  height = stage.clientHeight || innerHeight;
}

function fromPointer(event: PointerEvent) {
  const box = stage.getBoundingClientRect();
  const fraction = vertical
    ? (event.clientY - box.top - areaTop) / Math.max(1, box.height - areaTop - areaBottom)
    : (event.clientX - box.left) / box.width;
  target = clamp(fraction * 100);
}

stage.addEventListener('pointerdown', event => {
  if (event.button !== 0) return;
  dragging = true;
  stage.setPointerCapture(event.pointerId);
  fromPointer(event);
});
stage.addEventListener('pointermove', event => {
  if (dragging) fromPointer(event);
});
const endDrag = () => { dragging = false; };
stage.addEventListener('pointerup', endDrag);
stage.addEventListener('pointercancel', endDrag);

grip.addEventListener('keydown', event => {
  const step = event.shiftKey ? 10 : 2;
  switch (event.key) {
    case 'ArrowLeft':
    case 'ArrowUp':
      target = clamp(target - step);
      break;
    case 'ArrowRight':
    case 'ArrowDown':
      target = clamp(target + step);
      break;
    case 'Home':
      target = 0;
      break;
    case 'End':
      target = 100;
      break;
    default:
      return;
  }
  event.preventDefault();
});

rerun.addEventListener('click', () => startRun());
addEventListener('resize', fit);
addEventListener('load', fit);
new ResizeObserver(fit).observe(stage);

function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (reduce) split = target;
  else split += (target - split) * (1 - Math.exp(-dt * (dragging ? RATE_SMOOTH.drag : RATE_SMOOTH.ease)));
  paintSplit();
  renderRun(now);
  requestAnimationFrame(frame);
}

fit();
paintSplit();
requestAnimationFrame(frame);
setTimeout(() => {
  page.dataset.phase = 'ready';
  target = 50;
  startRun();
}, reduce ? 0 : 350);
