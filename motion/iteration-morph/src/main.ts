import './style.css';
import { LAST, sample } from './tracks';
import { copy, critiques, stops } from './content';

const $ = <T extends Element>(selector: string) => document.querySelector<T>(selector)!;
const $$ = <T extends Element>(selector: string) => Array.from(document.querySelectorAll<T>(selector));

const page = $<HTMLElement>('.page');
const stage = $<HTMLElement>('#stage');
const fit = $<HTMLElement>('#fit');
const card = $<HTMLElement>('#card');
const cardTag = $<HTMLElement>('#card-tag');
const annot = $<HTMLElement>('.annot');
const track = $<HTMLElement>('#track');
const compare = $<HTMLButtonElement>('#compare');
const num = $<HTMLElement>('#num');
const nameEl = $<HTMLElement>('#name');
const detail = $<HTMLElement>('#detail');
const pins = $$<HTMLButtonElement>('.pin');
const notes = $$<HTMLElement>('.note');
const marks = $$<SVGPathElement>('.hl');
const stopButtons = $$<HTMLButtonElement>('.stops button');
const cursor = $<HTMLElement>('#cursor');
const cursorDot = $<HTMLElement>('#cursor .dot');
const cursorRing = $<HTMLElement>('#cursor .ring');
const cursorSticker = $<HTMLElement>('#cursor .sticker');

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const narrowQuery = matchMedia('(max-width: 760px), (max-width: 900px) and (min-height: 521px)');
const fineQuery = matchMedia('(hover: hover) and (pointer: fine)');

const ghost = card.cloneNode(true) as HTMLElement;
ghost.removeAttribute('id');
ghost.removeAttribute('role');
ghost.removeAttribute('aria-label');
ghost.classList.add('ghost');
ghost.setAttribute('aria-hidden', 'true');
ghost.inert = true;
card.after(ghost);

const rows = [copy.row1, copy.row2, copy.row3];
const questions: [string, string][] = [
  ['.plan', 'which plan is this?'],
  ['.price-row', 'where is the price?'],
  ['.feats', 'what do I get?'],
  ['.toggle', 'monthly or yearly?'],
  ['.row-1', 'what does it cost?'],
  ['.row-3', 'what is due today?'],
  ['.btn', 'what happens if I press this?'],
  ['.fine', 'is this buried?'],
];

const timers: number[] = [];
let t = reduce ? LAST : 0;
let goal = t;
let shown = -1;
let dragging = false;
let compareOn = false;
let pinned = -1;
let hovered = -1;
let focused = -1;
let last = performance.now();
let px = -1e4;
let py = -1e4;
let dotX = px;
let dotY = py;
let ringX = px;
let ringY = py;
let magnetEl: HTMLElement | null = null;
let cursorState = 'off';
let stickerText = '';

function clamp(value: number, low: number, high: number) {
  return Math.max(low, Math.min(high, value));
}

function setText(el: Element, text: string) {
  if (el.textContent !== text) el.textContent = text;
}

function fill(root: HTMLElement, index: number) {
  const q = (selector: string) => root.querySelector<HTMLElement>(selector)!;
  const qa = (selector: string) => Array.from(root.querySelectorAll<HTMLElement>(selector));
  setText(q('.plan'), copy.plan[index]);
  setText(q('.price'), copy.price[index]);
  setText(q('.unit'), copy.unit[index]);
  qa('.ft').forEach((el, i) => setText(el, copy.feats[index][i]));
  qa('.row .k').forEach((el, i) => setText(el, rows[i][index][0]));
  qa('.row .v').forEach((el, i) => setText(el, rows[i][index][1]));
  setText(q('.btn'), copy.btn[index]);
  setText(q('.fine'), copy.fine[index]);
}

function box(x: number, y: number, w: number, h: number, r = 12) {
  return `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;
}

function sync(cur: number) {
  shown = cur;
  page.dataset.iteration = String(cur + 1);
  card.setAttribute('aria-label', `Pricing card, iteration ${cur + 1} of 5`);
  setText(cardTag, `v${cur + 1} · ${stops[cur].name}`);
  num.textContent = `0${cur + 1}`;
  setText(nameEl, stops[cur].name);
  setText(detail, stops[cur].note);
  fill(card, cur);
  fill(ghost, Math.max(0, cur - 1));
  stopButtons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === cur)));
  track.setAttribute('aria-valuenow', String(cur + 1));
  track.setAttribute('aria-valuetext', stops[cur].name);
  compare.setAttribute('aria-disabled', String(cur === 0));
  if (cur === 0 && compareOn) toggleCompare();
  pins.forEach((_, slot) => {
    const critique = critiques[cur][slot];
    setText(notes[slot].querySelector('.nl')!, critique.label);
    setText(notes[slot].querySelector('.nt')!, critique.text);
  });
}

function refreshOpen() {
  const next = pinned >= 0 ? pinned : hovered >= 0 ? hovered : focused;
  page.dataset.critiqueOpen = String(next);
  pins.forEach((pin, i) => pin.setAttribute('aria-expanded', String(i === next)));
  notes.forEach((note, i) => {
    note.dataset.open = String(i === next);
    note.setAttribute('aria-hidden', String(i !== next));
  });
  marks.forEach((mark, i) => { mark.dataset.on = String(i === next); });
}

function toggleCompare() {
  compareOn = !compareOn;
  compare.setAttribute('aria-pressed', String(compareOn));
  page.dataset.compare = compareOn ? 'on' : 'off';
}

function cancelWalk() {
  timers.splice(0).forEach(id => clearTimeout(id));
}

function goTo(index: number) {
  cancelWalk();
  goal = clamp(index, 0, LAST);
}

function walk() {
  [1, 2, 3, 4].forEach((stop, i) => timers.push(window.setTimeout(() => { goal = stop; }, 700 + i * 950)));
}

function scrubTo(clientX: number) {
  const rect = track.getBoundingClientRect();
  const f = clamp((clientX - rect.left) / rect.width, 0, 1) * LAST;
  const n = Math.round(f);
  goal = Math.abs(f - n) < 0.08 ? n : f;
}

function setCursor(state: string, text = '') {
  if (state !== cursorState) {
    cursorState = state;
    cursor.dataset.state = state;
  }
  if (text !== stickerText) {
    stickerText = text;
    cursorSticker.textContent = text;
  }
}

function classify(target: Element | null) {
  magnetEl = target?.closest<HTMLElement>('[data-magnet]') ?? null;
  if (magnetEl) {
    setCursor('ring');
    return;
  }
  if (target?.closest('.card')) {
    const hit = questions.find(([selector]) => target.closest(selector));
    setCursor('sticker', hit ? hit[1] : 'and?');
    return;
  }
  setCursor('dot');
}

pins.forEach((pin, slot) => {
  pin.addEventListener('click', () => { pinned = pinned === slot ? -1 : slot; refreshOpen(); });
  pin.addEventListener('pointerenter', () => { hovered = slot; refreshOpen(); });
  pin.addEventListener('pointerleave', () => { hovered = -1; refreshOpen(); });
  pin.addEventListener('focus', () => { focused = slot; refreshOpen(); });
  pin.addEventListener('blur', () => { focused = -1; refreshOpen(); });
});
notes.forEach((note, slot) => {
  note.addEventListener('pointerenter', () => { hovered = slot; refreshOpen(); });
  note.addEventListener('pointerleave', () => { hovered = -1; refreshOpen(); });
});

stopButtons.forEach((button, index) => button.addEventListener('click', () => goTo(index)));
compare.addEventListener('click', () => { if (shown > 0) toggleCompare(); });

track.addEventListener('pointerdown', event => {
  cancelWalk();
  dragging = true;
  track.dataset.drag = 'true';
  track.setPointerCapture(event.pointerId);
  scrubTo(event.clientX);
});
track.addEventListener('pointermove', event => { if (dragging) scrubTo(event.clientX); });
const release = () => {
  if (!dragging) return;
  dragging = false;
  track.dataset.drag = 'false';
  goal = Math.round(goal);
};
track.addEventListener('pointerup', release);
track.addEventListener('pointercancel', release);

addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const step: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 };
  if (event.key in step) {
    event.preventDefault();
    goTo(Math.round(goal) + step[event.key]);
  } else if (event.key === 'Home') {
    goTo(0);
  } else if (event.key === 'End') {
    goTo(LAST);
  } else if (event.key === 'Escape') {
    pinned = -1;
    hovered = -1;
    refreshOpen();
  }
});

addEventListener('pointermove', event => {
  px = event.clientX;
  py = event.clientY;
  classify(event.target as Element);
});
addEventListener('pointerdown', () => cancelWalk());
document.documentElement.addEventListener('pointerleave', () => setCursor('off'));

function layout() {
  const W = stage.clientWidth;
  const H = stage.clientHeight;
  const cw = card.offsetWidth;
  const ch = card.offsetHeight;
  const s = narrowQuery.matches
    ? Math.min(1, (W * 0.84) / cw, (H * 0.9) / ch)
    : Math.min(1, (H * 0.9) / ch, (W - 60) / cw);
  fit.style.left = `${W / 2}px`;
  fit.style.top = `${H / 2}px`;
  fit.style.transform = `scale(${s.toFixed(3)})`;
  const ar = annot.getBoundingClientRect();
  const cr = card.getBoundingClientRect();
  cardTag.style.translate = `${cr.left - ar.left}px ${cr.top - ar.top - 30}px`;
}

function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (reduce) {
    t = goal;
  } else {
    t += (goal - t) * (1 - Math.exp(-dt * 7));
    if (Math.abs(goal - t) < 0.0005) t = goal;
  }
  const cur = clamp(Math.round(t), 0, LAST);
  if (cur !== shown) sync(cur);

  apply(card, sample(t));
  apply(ghost, sample(Math.max(0, t - 1)));
  layout();

  const ar = annot.getBoundingClientRect();
  const cr = card.getBoundingClientRect();
  const narrow = narrowQuery.matches;
  pins.forEach((pin, slot) => {
    const critique = critiques[cur][slot];
    const target = card.querySelector<HTMLElement>(critique.target)!;
    const r = target.getBoundingClientRect();
    const out = 14;
    const ax = (critique.side === 'r' ? cr.right + out : cr.left - out) - ar.left;
    const ay = r.top + r.height / 2 - ar.top;
    pin.style.translate = `${ax}px ${ay}px`;
    const note = notes[slot];
    const nw = note.offsetWidth;
    const nh = note.offsetHeight;
    const nx = narrow ? 12 : clamp(critique.side === 'r' ? ax + 22 : ax - 22 - nw, 8, ar.width - nw - 8);
    const ny = narrow ? (ay > ar.height * 0.5 ? 8 : ar.height - nh - 8) : clamp(ay - 24, 8, ar.height - nh - 8);
    note.style.translate = `${nx}px ${ny}px`;
    marks[slot].setAttribute('d', box(r.left - ar.left - 8, r.top - ar.top - 8, r.width + 16, r.height + 16));
  });

  track.style.setProperty('--p', String(t / LAST));
  moveCursor(dt);
  requestAnimationFrame(frame);
}

function apply(el: HTMLElement, vars: Record<string, string>) {
  for (const key in vars) el.style.setProperty(`--${key}`, vars[key]);
}

function moveCursor(dt: number) {
  let tx = px;
  let ty = py;
  if (magnetEl) {
    const r = magnetEl.getBoundingClientRect();
    tx = px + (r.left + r.width / 2 - px) * 0.3;
    ty = py + (r.top + r.height / 2 - py) * 0.3;
  }
  if (reduce) {
    dotX = tx;
    dotY = ty;
    ringX = tx;
    ringY = ty;
  } else {
    dotX += (tx - dotX) * (1 - Math.exp(-dt * 30));
    dotY += (ty - dotY) * (1 - Math.exp(-dt * 30));
    ringX += (dotX - ringX) * (1 - Math.exp(-dt * 12));
    ringY += (dotY - ringY) * (1 - Math.exp(-dt * 12));
  }
  cursorDot.style.translate = `${dotX}px ${dotY}px`;
  cursorRing.style.translate = `${ringX}px ${ringY}px`;
  cursorSticker.style.translate = `${ringX}px ${ringY}px`;
}

page.dataset.cursor = fineQuery.matches ? 'on' : 'off';
sync(clamp(Math.round(t), 0, LAST));
refreshOpen();
requestAnimationFrame(frame);

setTimeout(() => {
  page.dataset.phase = 'ready';
  if (!reduce) walk();
}, reduce ? 0 : 350);
