import './style.css';
import { Sim, type Id, type Mode, type Req } from './sim';

const $ = <T extends Element>(selector: string) => document.querySelector<T>(selector)!;
const page = $<HTMLElement>('.page');
const rig = $<HTMLElement>('.rig');
const spot = $<HTMLElement>('.spot');
const server = $<HTMLElement>('#server');
const coreEl = $<HTMLElement>('#server .core');
const srvSub = $<HTMLElement>('#srv-sub');
const logEl = $<HTMLOListElement>('#log');
const raceBtn = $<HTMLButtonElement>('#race');
const resetBtn = $<HTMLButtonElement>('#reset');
const modeInputs = Array.from(document.querySelectorAll<HTMLInputElement>('input[name="mode"]'));

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v: number) => Math.min(1, Math.max(0, v));

type State = 'idle' | 'pending' | 'checking' | 'won' | 'conflict';

const copy: Record<State, { button: string; sub: string; status: string }> = {
  idle: { button: 'Book this slot', sub: '1 slot left', status: 'Nothing sent yet.' },
  pending: { button: 'Booked', sub: 'Booking…', status: 'Shown as booked here. Waiting for the server…' },
  checking: { button: 'Checking…', sub: 'Booking…', status: 'Asking the server…' },
  won: { button: 'Booked', sub: 'Yours', status: 'Confirmed by the server. The slot is yours.' },
  conflict: { button: 'Taken', sub: 'Taken', status: '' },
};

interface Lane {
  id: Id;
  card: HTMLElement;
  book: HTMLButtonElement;
  status: HTMLElement;
  sub: HTMLElement;
  lat: HTMLInputElement;
  out: HTMLOutputElement;
  wire: SVGLineElement;
  pk: SVGGElement;
  trail: SVGLineElement;
  glow: SVGCircleElement;
  core: SVGCircleElement;
  req: Req | null;
}

function makeLane(id: Id): Lane {
  const card = $<HTMLElement>(`#browser-${id}`);
  const pk = $<SVGGElement>(`#pk-${id}`);
  return {
    id,
    card,
    book: $<HTMLButtonElement>(`[data-book="${id}"]`),
    status: card.querySelector<HTMLElement>('.status')!,
    sub: card.querySelector<HTMLElement>('.slot-sub')!,
    lat: $<HTMLInputElement>(`#lat-${id}`),
    out: $<HTMLOutputElement>(`#out-${id}`),
    wire: $<SVGLineElement>(`#wire-${id}`),
    pk,
    trail: pk.querySelector<SVGLineElement>('.trail')!,
    glow: pk.querySelector<SVGCircleElement>('.pk-glow')!,
    core: pk.querySelector<SVGCircleElement>('.pk-core')!,
    req: null,
  };
}

const lanes = [makeLane('a'), makeLane('b')];

let sim = new Sim();
const origin = performance.now();
let clock = 0;
let mode: Mode = 'optimistic';
let logCount = 0;

function put(el: HTMLElement, text: string) {
  if (el.textContent !== text) el.textContent = text;
}

function attr(el: Element, name: string, value: string) {
  if (el.getAttribute(name) !== value) el.setAttribute(name, value);
}

function stateOf(lane: Lane): State {
  const req = lane.req;
  if (!req) return 'idle';
  if (req.tDeliver >= 0 && sim.now >= req.tDeliver) return req.outcome === 'ok' ? 'won' : 'conflict';
  return req.mode === 'optimistic' ? 'pending' : 'checking';
}

function conflictCopy(req: Req | null) {
  return req?.mode === 'optimistic'
    ? 'Taken. We rolled your booking back.'
    : 'Taken. Someone got there first, so nothing changed here.';
}

function render() {
  let conflict = false;
  let open = false;
  for (const lane of lanes) {
    const state = stateOf(lane);
    const c = copy[state];
    attr(lane.card, 'data-state', state);
    put(lane.book, c.button);
    attr(lane.book, 'aria-disabled', lane.req ? 'true' : 'false');
    put(lane.sub, c.sub);
    put(lane.status, state === 'conflict' ? conflictCopy(lane.req) : c.status);
    if (state === 'conflict') conflict = true;
    if (lane.req && state !== 'won' && state !== 'conflict') open = true;
  }

  const holder = sim.holder;
  const busy = sim.reqs.some(r => r.tDeliver < 0 || sim.now < r.tDeliver);
  const serverState = holder ? 'lock' : sim.winner ? 'done' : busy ? 'busy' : 'idle';
  attr(server, 'data-state', serverState);
  put(srvSub, holder ? `locked · ${holder.client.toUpperCase()}`
    : sim.winner ? `held · ${sim.winner.toUpperCase()}`
    : 'free');

  attr(page, 'data-winner', sim.winner ?? 'none');
  attr(page, 'data-conflict', conflict ? 'true' : 'false');
  attr(page, 'data-race', sim.reqs.length === 0 ? 'idle' : open ? 'racing' : 'settled');

  if (sim.log.length !== logCount) {
    logCount = sim.log.length;
    logEl.replaceChildren(...sim.log.slice(-4).map(entry => {
      const li = document.createElement('li');
      li.textContent = `+${Math.round(entry.at)}ms  ${entry.text}`;
      return li;
    }));
  }
}

interface Box { x: number; y: number; hw: number; hh: number }
interface Point { x: number; y: number }

function boxOf(el: Element): Box {
  const r = el.getBoundingClientRect();
  const base = rig.getBoundingClientRect();
  return { x: r.left - base.left + r.width / 2, y: r.top - base.top + r.height / 2, hw: r.width / 2, hh: r.height / 2 };
}

function exit(box: Box, tx: number, ty: number): Point {
  const dx = tx - box.x;
  const dy = ty - box.y;
  const s = Math.min(dx ? box.hw / Math.abs(dx) : Infinity, dy ? box.hh / Math.abs(dy) : Infinity);
  return { x: box.x + dx * s, y: box.y + dy * s };
}

function setLine(line: SVGLineElement, from: Point, to: Point) {
  line.setAttribute('x1', from.x.toFixed(1));
  line.setAttribute('y1', from.y.toFixed(1));
  line.setAttribute('x2', to.x.toFixed(1));
  line.setAttribute('y2', to.y.toFixed(1));
}

function drawNetwork(now: number) {
  const core = boxOf(coreEl);
  for (const lane of lanes) {
    const laneBox = boxOf(lane.card);
    const a = exit(laneBox, core.x, core.y);
    const b = exit(core, laneBox.x, laneBox.y);
    setLine(lane.wire, a, b);

    let kind = 'none';
    let from = a;
    let to = b;
    let p = 0;
    const req = lane.req;
    if (req && !reduce) {
      if (now < req.tArrive) {
        kind = 'out';
        p = clamp((now - req.tSend) / req.latency);
      } else if (req.tReply >= 0 && now >= req.tReply && now < req.tDeliver) {
        kind = req.outcome === 'ok' ? 'ok' : 'no';
        from = b;
        to = a;
        p = clamp((now - req.tReply) / req.latency);
      }
    }

    attr(lane.pk, 'data-kind', kind);
    if (kind === 'none') continue;
    const head = { x: from.x + (to.x - from.x) * p, y: from.y + (to.y - from.y) * p };
    const q = Math.max(0, p - 0.22);
    const tail = { x: from.x + (to.x - from.x) * q, y: from.y + (to.y - from.y) * q };
    setLine(lane.trail, tail, head);
    for (const dot of [lane.glow, lane.core]) {
      dot.setAttribute('cx', head.x.toFixed(1));
      dot.setAttribute('cy', head.y.toFixed(1));
    }
  }
}

function send(lane: Lane) {
  if (lane.req) return;
  clock = Math.max(clock, performance.now() - origin);
  sim.advance(clock);
  lane.req = sim.send(lane.id, Number(lane.lat.value), mode);
}

function settle() {
  if (reduce) {
    sim.drain();
    clock = Math.max(clock, sim.now);
  }
  render();
}

function reset() {
  sim = new Sim();
  clock = performance.now() - origin;
  logCount = 0;
  logEl.replaceChildren();
  for (const lane of lanes) lane.req = null;
  render();
}

lanes.forEach(lane => {
  lane.book.addEventListener('click', () => { send(lane); settle(); });
  lane.lat.addEventListener('input', () => {
    lane.out.textContent = `${lane.lat.value} ms`;
    page.setAttribute(`data-latency-${lane.id}`, lane.lat.value);
  });
});

raceBtn.addEventListener('click', () => { lanes.forEach(send); settle(); });
resetBtn.addEventListener('click', reset);
modeInputs.forEach(input => input.addEventListener('change', () => {
  mode = input.value === 'server' ? 'server' : 'optimistic';
  page.setAttribute('data-mode', mode);
}));

let pointerX = 0.5;
let pointerY = 0.35;
let spotX = 0.5;
let spotY = 0.35;
addEventListener('pointermove', event => {
  pointerX = event.clientX / innerWidth;
  pointerY = event.clientY / innerHeight;
});

let previous = performance.now();
function frame(now: number) {
  const dt = Math.min(0.05, (now - previous) / 1000);
  previous = now;
  clock = performance.now() - origin;
  sim.advance(clock);
  render();
  drawNetwork(sim.now);
  if (!reduce) {
    const k = 1 - Math.exp(-dt * 3);
    spotX += (pointerX - spotX) * k;
    spotY += (pointerY - spotY) * k;
    spot.style.setProperty('--sx', `${(spotX * 100).toFixed(2)}%`);
    spot.style.setProperty('--sy', `${(spotY * 100).toFixed(2)}%`);
  }
  requestAnimationFrame(frame);
}

render();
requestAnimationFrame(frame);
setTimeout(() => { page.dataset.phase = 'ready'; }, reduce ? 0 : 350);
