import './style.css';
import { Monitor } from './monitor';

type Phase = 'healthy' | 'outage' | 'recovering' | 'recovered';

const SLO_BUDGET = 600;
const STEP_SECONDS = 60;
const CHECK_MS = 720;
const CARD_NAMES = ['p99 latency graph', '5xx error logs', 'pod health checks', 'checkout canary'];
const CARD_COUNT = CARD_NAMES.length;

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

const page = document.querySelector<HTMLElement>('.page')!;
const canvas = document.querySelector<HTMLCanvasElement>('#pulse')!;
const trigger = document.querySelector<HTMLButtonElement>('#trigger')!;
const reset = document.querySelector<HTMLButtonElement>('#reset')!;
const stateWord = document.querySelector<HTMLElement>('#state-word')!;
const statusLine = document.querySelector<HTMLElement>('#status')!;
const clockNote = document.querySelector<HTMLElement>('#clock-note')!;
const clockParts = {
  h: document.querySelector<HTMLElement>('#ck-h')!,
  m: document.querySelector<HTMLElement>('#ck-m')!,
  s: document.querySelector<HTMLElement>('#ck-s')!,
};
const ecgState = document.querySelector<HTMLElement>('#ecg-state')!;
const bpm = document.querySelector<HTMLElement>('#bpm')!;
const bar = document.querySelector<HTMLElement>('#bar')!;
const budgetLeft = document.querySelector<HTMLElement>('#budget-left')!;
const budgetPct = document.querySelector<HTMLElement>('#budget-pct')!;
const summary = document.querySelector<HTMLElement>('#summary')!;
const sumMttr = document.querySelector<HTMLElement>('#sum-mttr')!;
const sumBurn = document.querySelector<HTMLElement>('#sum-burn')!;
const slots = Array.from(document.querySelectorAll<HTMLElement>('.slot'));
const cards = slots.map(slot => slot.querySelector<HTMLButtonElement>('.card')!);

const monitor = new Monitor(canvas, reduce);

let phase: Phase = 'healthy';
let verified = 0;
let clock = 0;
let checking = -1;
const checkTimers = new Map<number, number>();
let pointerX = 0.5;
let pointerY = 0.38;
let glowX = 0.5;
let glowY = 0.38;
let last = performance.now();

function format(seconds: number) {
  const total = Math.max(0, Math.round(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return [h, m, s].map(v => String(v).padStart(2, '0'));
}

function minutesSeconds(seconds: number) {
  const total = Math.max(0, Math.round(seconds));
  return `${Math.floor(total / 60)}m ${String(total % 60).padStart(2, '0')}s`;
}

function budgetRemaining() {
  return Math.max(0, SLO_BUDGET - clock);
}

function burnedPercent() {
  return Math.min(100, (clock / SLO_BUDGET) * 100);
}

function pulseTarget() {
  if (phase === 'healthy' || phase === 'recovered') return 1;
  if (phase === 'outage') return 0;
  return verified / CARD_COUNT;
}

function paintClock() {
  const [h, m, s] = format(clock);
  clockParts.h.textContent = h;
  clockParts.m.textContent = m;
  clockParts.s.textContent = s;
  page.dataset.clockSeconds = String(Math.round(clock));
}

function paintBudget() {
  const left = budgetRemaining();
  const [, m, s] = format(left);
  budgetLeft.textContent = `${m}:${s}`;
  budgetPct.textContent = `${(100 - burnedPercent()).toFixed(1)}% left`;
  bar.style.setProperty('--left', String(left / SLO_BUDGET));
  bar.setAttribute('aria-valuenow', String(Math.round((left / SLO_BUDGET) * 100)));
  bar.setAttribute('aria-valuetext', `${(100 - burnedPercent()).toFixed(1)}% of error budget left`);
}

function paintCards() {
  slots.forEach((slot, index) => {
    const card = cards[index];
    const isVerified = index < verified;
    const status = isVerified ? 'verified' : index === checking ? 'checking' : 'idle';
    slot.dataset.status = status;
    card.setAttribute('aria-pressed', String(isVerified));
    const active = phase === 'outage' || phase === 'recovering';
    card.setAttribute('aria-disabled', String(!active || isVerified || (checking >= 0 && index !== checking)));
    const chip = slot.querySelector<HTMLElement>('.face.front .chip')!;
    chip.textContent = status === 'checking' ? 'Checking' : 'Verify';
  });
  page.dataset.verified = String(verified);
}

function paintPhase() {
  page.dataset.state = phase;
  const outage = phase === 'outage';
  const label = {
    healthy: 'Healthy',
    outage: 'Outage',
    recovering: 'Recovering',
    recovered: 'Recovered',
  }[phase];
  stateWord.textContent = label;
  clockNote.textContent = {
    healthy: 'Standby',
    outage: 'Running',
    recovering: 'Running',
    recovered: 'Stopped',
  }[phase];
  ecgState.textContent = {
    healthy: 'Normal sinus rhythm',
    outage: 'Flatline · no pulse',
    recovering: 'Partial rhythm',
    recovered: 'Normal sinus rhythm',
  }[phase];
  trigger.disabled = phase !== 'healthy';
  reset.disabled = phase === 'healthy';
  summary.hidden = phase !== 'recovered';
  if (outage) bpm.textContent = '0';
  if (phase === 'healthy' || phase === 'recovered') bpm.textContent = '72';
  if (phase === 'recovering') bpm.textContent = String(Math.round(72 * (verified / CARD_COUNT)));
  monitor.setTarget(pulseTarget());
  paintCards();
  paintBudget();
  paintClock();
  paintSummary();
}

function paintSummary() {
  if (phase !== 'recovered') return;
  sumMttr.textContent = minutesSeconds(clock);
  sumBurn.textContent = `${burnedPercent().toFixed(1)}%`;
}

function say(text: string) {
  statusLine.textContent = text;
}

function startOutage() {
  if (phase !== 'healthy') return;
  phase = 'outage';
  verified = 0;
  clock = 0;
  say('Outage declared. The heartbeat has flatlined and the clock is running. Verify each piece of evidence to restore it.');
  paintPhase();
  requestAnimationFrame(() => cards[0].focus({ preventScroll: true }));
}

function resetAll() {
  checkTimers.forEach(id => clearTimeout(id));
  checkTimers.clear();
  phase = 'healthy';
  verified = 0;
  clock = 0;
  checking = -1;
  say('All checks green. Trigger an outage to start the clock.');
  paintPhase();
  trigger.focus({ preventScroll: true });
}

function completeCheck(index: number) {
  checkTimers.delete(index);
  checking = -1;
  verified += 1;
  monitor.kick();
  if (verified >= CARD_COUNT) {
    phase = 'recovered';
    say(`Recovered in ${minutesSeconds(clock)}. Budget burned ${burnedPercent().toFixed(1)}%. Summary below.`);
  } else {
    phase = 'recovering';
    say(`Verified ${CARD_NAMES[index]}. Pulse at ${Math.round((verified / CARD_COUNT) * 100)}%. ${CARD_COUNT - verified} to go.`);
  }
  paintPhase();
}

function verify(index: number) {
  if (phase !== 'outage' && phase !== 'recovering') {
    say('Trigger an outage first. Evidence is only verified during an incident.');
    return;
  }
  if (index < verified || checking >= 0) return;
  if (index !== verified) {
    say(`Verify ${CARD_NAMES[verified]} first. The evidence is checked in order.`);
    return;
  }
  if (reduce) {
    clock += STEP_SECONDS;
    completeCheck(index);
    return;
  }
  checking = index;
  say(`Checking ${CARD_NAMES[index]}…`);
  paintCards();
  checkTimers.set(index, window.setTimeout(() => completeCheck(index), CHECK_MS));
}

trigger.addEventListener('click', startOutage);
reset.addEventListener('click', resetAll);
cards.forEach((card, index) => card.addEventListener('click', () => verify(index)));

addEventListener('pointermove', event => {
  pointerX = event.clientX / innerWidth;
  pointerY = event.clientY / innerHeight;
});
addEventListener('resize', () => monitor.resize());

function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (phase === 'outage' || phase === 'recovering') {
    if (!reduce) clock += dt;
    paintClock();
    paintBudget();
  }
  if (!reduce) {
    glowX += (pointerX - glowX) * (1 - Math.exp(-dt * 4));
    glowY += (pointerY - glowY) * (1 - Math.exp(-dt * 4));
    page.style.setProperty('--gx', `${(glowX * 100).toFixed(1)}%`);
    page.style.setProperty('--gy', `${(glowY * 100).toFixed(1)}%`);
    monitor.step(dt);
  }
  page.dataset.pulse = monitor.pulse.toFixed(2);
  if (phase === 'recovered') paintSummary();
  requestAnimationFrame(frame);
}

monitor.resize();
paintPhase();
requestAnimationFrame(frame);

setTimeout(() => {
  page.dataset.phase = 'ready';
}, reduce ? 0 : 350);
