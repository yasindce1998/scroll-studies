import './style.css';
import { events, severityLabel, type IncidentEvent, type Severity } from './data';
import { Field, GLYPHS, HEX } from './scramble';

type Filter = 'all' | Severity;
type VerifyState = 'idle' | 'running' | 'ok' | 'blocked';

interface Entry {
  event: IncidentEvent;
  index: number;
  pos: number;
  time: Field;
  source: Field;
  sev: Field;
  title: Field;
  detail: Field;
  hash: Field;
  fields: Field[];
  marker: HTMLElement;
  ttl: HTMLElement;
}

const N = events.length;
const STEP = 1 / (N - 1);
const LANE = 28;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const CHIP = { cipher: 'Encrypted', decoding: 'Decrypting', clear: 'Decrypted' } as const;

const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const page = $('.page');
const track = $('#track');
const rail = $('#rail');
const markerHost = $('#markers');
const stamp = $('#stamp');
const count = $('#count');
const relock = $<HTMLButtonElement>('#relock');
const verifyButton = $<HTMLButtonElement>('#verify');
const verdict = $('#verdict');
const readout = $('#readout');
const bar = $('#bar');
const announce = $('#announce');
const filterButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.filters button'));
const out = {
  id: $('#f-id'),
  chip: $('#chip'),
  time: $('#f-time'),
  source: $('#f-source'),
  sev: $('#f-sev'),
  title: $('#f-title'),
  detail: $('#f-detail'),
  hash: $('#f-hash'),
};

const group = (hash: string) => hash.match(/.{1,8}/g)!.join(' ');
const pad = (n: number) => String(n).padStart(2, '0');

const entries: Entry[] = events.map((event, index) => {
  const seed = (index + 1) * 7919;
  const marker = document.createElement('div');
  marker.className = 'mk';
  marker.dataset.row = index % 2 ? 'down' : 'up';
  marker.dataset.sev = event.severity;
  marker.style.setProperty('--pos', (index * STEP).toFixed(4));
  marker.innerHTML = `<span class="dot"></span><span class="lab"><b>${pad(index + 1)}</b> <span class="ttl"></span></span>`;
  markerHost.append(marker);
  const time = new Field(event.time, seed + 1);
  const source = new Field(event.source, seed + 2);
  const sev = new Field(severityLabel[event.severity], seed + 3);
  const title = new Field(event.title, seed + 4, GLYPHS, 0.6);
  const detail = new Field(event.detail, seed + 5);
  const hash = new Field(group(event.hash), seed + 6, HEX);
  return {
    event, index, pos: index * STEP,
    time, source, sev, title, detail, hash,
    fields: [time, source, sev, title, detail, hash],
    marker,
    ttl: marker.querySelector<HTMLElement>('.ttl')!,
  };
});

let live = false;
let dragging = false;
let clock = 0;
let scrub = 0;
let target = 0;
let focus = 0;
let lastFocus = -1;
let filter: Filter = 'all';
let verifyState: VerifyState = 'idle';
let verifying: { field: Field; index: number } | null = null;

const indexOf = (position: number) => Math.min(N - 1, Math.max(0, Math.round(position * (N - 1))));
const visible = (index: number) => filter === 'all' || entries[index].event.severity === filter;

function nearestVisible(index: number) {
  for (let d = 0; d < N; d++) {
    if (index - d >= 0 && visible(index - d)) return index - d;
    if (index + d < N && visible(index + d)) return index + d;
  }
  return index;
}

function stepVisible(from: number, direction: number) {
  let i = from + direction;
  while (i >= 0 && i < N && !visible(i)) i += direction;
  return i >= 0 && i < N ? i : from;
}

function snap() {
  target = nearestVisible(indexOf(target)) * STEP;
}

function decodeDue() {
  let launched = 0;
  for (const entry of entries) {
    if (entry.title.begun || scrub < entry.pos - STEP / 2) continue;
    for (const field of entry.fields) field.begin(clock + launched * 0.07, reduce);
    launched++;
  }
}

function setText(node: HTMLElement, value: string) {
  if (node.textContent !== value) node.textContent = value;
}

function pointToTarget(clientX: number) {
  const box = track.getBoundingClientRect();
  const x0 = box.left + LANE;
  const x1 = box.right - LANE;
  target = Math.min(1, Math.max(0, (clientX - x0) / (x1 - x0)));
}

function describe(index: number) {
  const entry = entries[index];
  return `Event ${index + 1} of ${N}${entry.title.begun ? `, ${entry.event.title}, ${severityLabel[entry.event.severity]}` : ', encrypted'}`;
}

function verdictText(entry: Entry) {
  if (verifyState === 'running') return 'Recomputing SHA-256 over the sealed fields…';
  if (verifyState === 'ok') return `Verified. Recomputed digest matches ${entry.event.id}.`;
  if (verifyState === 'blocked') return 'Decrypt this record before verifying. Scrub to it.';
  return entry.title.begun ? 'Sealed, not yet verified. Press Verify hash.' : 'Sealed record. Scrub to decrypt it.';
}

function render() {
  const entry = entries[focus];
  if (focus !== lastFocus) {
    lastFocus = focus;
    verifying = null;
    verifyState = 'idle';
    page.dataset.eventIndex = String(focus);
  }
  if (verifying && verifying.field.state(clock) === 'clear') {
    verifying = null;
    verifyState = 'ok';
  }
  if (verifyState === 'blocked' && entry.title.begun) verifyState = 'idle';

  const decoded = entries.filter(item => item.title.begun).length;
  page.dataset.decrypted = String(decoded);
  page.dataset.verify = verifyState;
  page.dataset.filter = filter;
  setText(count, `${decoded} of ${N} decrypted`);

  const state = entry.detail.state(clock);
  readout.dataset.state = state;
  readout.dataset.sev = state === 'cipher' ? '' : entry.event.severity;
  setText(out.chip, CHIP[state]);
  setText(out.id, entry.event.id);
  setText(out.time, entry.time.value(clock));
  setText(out.source, entry.source.value(clock));
  setText(out.sev, entry.sev.value(clock));
  setText(out.title, entry.title.value(clock));
  setText(out.detail, entry.detail.value(clock));
  const hashField = verifying ? verifying.field : entry.hash;
  setText(out.hash, hashField.value(clock));
  bar.style.setProperty('--p', hashField.progress(clock).toFixed(3));
  setText(verdict, verdictText(entry));
  verifyButton.disabled = verifyState === 'running';

  track.style.setProperty('--p', scrub.toFixed(4));
  setText(stamp, `SCAN ${pad(focus + 1)}/${N}`);
  const valuetext = `Event ${focus + 1} of ${N}, ${entry.title.begun ? (entry.title.state(clock) === 'clear' ? 'decrypted' : 'decrypting') : 'encrypted'}`;
  if (rail.getAttribute('aria-valuetext') !== valuetext) {
    rail.setAttribute('aria-valuenow', String(focus + 1));
    rail.setAttribute('aria-valuetext', valuetext);
  }

  entries.forEach((item, i) => {
    setText(item.ttl, item.title.value(clock));
    item.marker.dataset.begun = String(item.title.begun);
    item.marker.dataset.hidden = String(!visible(i));
    item.marker.dataset.focus = String(i === focus);
  });
}

function frame(now: number) {
  const dt = Math.min(0.05, (now - previous) / 1000);
  const wall = Math.min(0.25, (now - previous) / 1000);
  previous = now;
  clock += wall;
  if (reduce) scrub = target;
  else scrub += (target - scrub) * (1 - Math.exp(-dt * (dragging ? 18 : 9)));
  if (live) decodeDue();
  focus = nearestVisible(indexOf(scrub));
  render();
  requestAnimationFrame(frame);
}

let previous = performance.now();

for (const entry of entries) entry.marker.dataset.begun = 'false';

track.addEventListener('pointerdown', event => {
  if (event.button !== 0) return;
  dragging = true;
  page.dataset.scrub = 'dragging';
  rail.focus({ preventScroll: true });
  pointToTarget(event.clientX);
  event.preventDefault();
});

addEventListener('pointermove', event => {
  if (dragging) pointToTarget(event.clientX);
});

function release() {
  if (!dragging) return;
  dragging = false;
  page.dataset.scrub = 'idle';
  snap();
  announce.textContent = describe(nearestVisible(indexOf(target)));
}
addEventListener('pointerup', release);
addEventListener('pointercancel', release);

rail.addEventListener('keydown', event => {
  const current = nearestVisible(indexOf(target));
  let next: number | null = null;
  if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next = stepVisible(current, 1);
  else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next = stepVisible(current, -1);
  else if (event.key === 'Home') next = nearestVisible(0);
  else if (event.key === 'End') next = nearestVisible(N - 1);
  if (next === null) return;
  event.preventDefault();
  target = next * STEP;
  announce.textContent = describe(next);
});

filterButtons.forEach(button => {
  button.addEventListener('click', () => {
    filter = button.dataset.f as Filter;
    filterButtons.forEach(other => other.setAttribute('aria-pressed', String(other === button)));
    snap();
    const shown = entries.filter((_, i) => visible(i)).length;
    announce.textContent = `${filter === 'all' ? 'All severities' : severityLabel[filter]}: ${shown} events shown.`;
  });
});

verifyButton.addEventListener('click', () => {
  const entry = entries[focus];
  if (verifyState === 'running') return;
  if (!entry.title.begun) {
    verifyState = 'blocked';
    return;
  }
  verifyState = 'running';
  const field = new Field(group(entry.event.hash), (focus + 1) * 104729, HEX, 1.2, 0.035, 0.25);
  field.begin(clock, reduce);
  verifying = { field, index: focus };
});

relock.addEventListener('click', () => {
  for (const entry of entries) for (const field of entry.fields) field.reset();
  verifying = null;
  verifyState = 'idle';
  scrub = 0;
  target = 0;
  announce.textContent = 'Record re-encrypted. Scrub to decrypt.';
});

setTimeout(() => {
  live = true;
  page.dataset.phase = 'ready';
}, reduce ? 0 : 350);

render();
requestAnimationFrame(frame);
