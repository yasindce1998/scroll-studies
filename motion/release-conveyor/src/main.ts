import './style.css';
import { createScene, GATE_X, PAD_X, EXIT_X, type GateVisual, type Tone } from './scene';

type Step = { ms: number; enter?: () => void; tween?: (p: number) => void; t?: number; started?: boolean };

const page = document.querySelector<HTMLElement>('.page')!;
const svg = document.querySelector<SVGSVGElement>('#scene')!;
const ship = document.querySelector<HTMLButtonElement>('#ship')!;
const shipLabel = document.querySelector<HTMLElement>('#shipLabel')!;
const statusEl = document.querySelector<HTMLElement>('#status')!;
const stamp = document.querySelector<HTMLElement>('#stamp')!;
const stampText = document.querySelector<HTMLElement>('#stampText')!;
const runsEl = document.querySelector<HTMLElement>('#runs')!;
const gateEls = Array.from(document.querySelectorAll<HTMLLIElement>('.gate'));
const switches = Array.from(document.querySelectorAll<HTMLButtonElement>('.sw'));
const gateStates = Array.from(document.querySelectorAll<HTMLElement>('.gstate'));
const speedButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.speed button'));

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const scene = createScene(svg);
const KEYS = ['build', 'test', 'scan', 'deploy'];
const NAMES = ['Build', 'Test', 'Security scan', 'Deploy'];
const VISUAL_LABEL: Record<GateVisual, string> = { idle: 'Idle', armed: 'Armed to fail', scanning: 'Scanning', pass: 'Passed', fail: 'Blocked' };

const armed = [false, false, false, false];
let speed = 1;
let running = false;
let runs = 0;
let queue: Step[] = [];
let pointerX = 0;
let pointerY = 0;
let smoothX = 0;
let smoothY = 0;
let previous = performance.now();

function easeOut(p: number) { return 1 - Math.pow(1 - p, 4); }
function easeInOut(p: number) { return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; }
function lerp(a: number, b: number, t: number) { return a + (b - a) * t; }

function setGateVisual(i: number, visual: GateVisual) {
  gateEls[i].dataset.state = visual;
  scene.setGate(i, visual);
  gateStates[i].textContent = VISUAL_LABEL[visual];
}

function resetGates() {
  armed.forEach((on, i) => setGateVisual(i, on ? 'armed' : 'idle'));
}

function setSwitch(i: number, on: boolean) {
  armed[i] = on;
  switches[i].setAttribute('aria-checked', String(on));
  gateEls[i].dataset.armed = String(on);
  if (!running) setGateVisual(i, on ? 'armed' : 'idle');
}

function setStatus(text: string) {
  statusEl.textContent = text;
}

function setStamp(tone: Tone, text: string) {
  stamp.dataset.tone = tone;
  stampText.textContent = text;
}

function setStage(stage: string) {
  page.dataset.stage = stage;
}

function setTone(tone: Tone) {
  scene.setTone(tone);
}

function setAlarm(on: boolean) {
  page.dataset.alarm = on ? 'on' : 'off';
}

function startRun() {
  if (running) return;
  running = true;
  page.dataset.running = 'true';
  page.dataset.result = 'idle';
  page.dataset.blocked = '-1';
  ship.setAttribute('aria-disabled', 'true');
  shipLabel.textContent = 'Running';
  const blockAt = armed.indexOf(true);
  const steps: Step[] = [];

  steps.push({
    ms: 240,
    enter: () => {
      setStage('idle');
      setAlarm(false);
      setStatus('Build a4f9c21 is leaving the line for a fresh run.');
      resetGates();
      setTone('idle');
    },
    tween: p => scene.setTokenOpacity(1 - p),
  });
  steps.push({
    ms: 320,
    enter: () => scene.setToken(PAD_X),
    tween: p => scene.setTokenOpacity(p),
  });

  for (let i = 0; i < GATE_X.length; i++) {
    const from = i === 0 ? PAD_X : GATE_X[i - 1];
    const to = GATE_X[i];
    const blocked = i === blockAt;
    steps.push({
      ms: 620,
      enter: () => {
        setStage(KEYS[i]);
        setStatus(`${NAMES[i]}: the build rolls into the gate.`);
      },
      tween: p => scene.setToken(lerp(from, to, easeOut(p))),
    });
    steps.push({
      ms: 640,
      enter: () => {
        setGateVisual(i, 'scanning');
        setStatus(`${NAMES[i]}: scanning build a4f9c21.`);
      },
      tween: p => scene.setBeam(i, p),
    });
    steps.push({
      ms: blocked ? 900 : 300,
      enter: () => {
        scene.setBeam(i, null);
        setGateVisual(i, blocked ? 'fail' : 'pass');
        if (blocked) {
          setTone('fail');
          setAlarm(true);
          page.dataset.blocked = String(i);
          setStatus(`${NAMES[i]} failed. The line is halted.`);
        } else {
          setStatus(`${NAMES[i]} passed.`);
        }
      },
    });
    if (blocked) {
      steps.push({
        ms: 1400,
        enter: () => {
          setStage('rollback');
          setStatus('Rolling back to the last good build.');
        },
        tween: p => scene.setToken(lerp(to, PAD_X, easeInOut(p))),
      });
      steps.push({
        ms: 260,
        enter: () => setTone('idle'),
      });
      break;
    }
  }

  if (blockAt < 0) {
    steps.push({
      ms: 900,
      enter: () => {
        setStage('shipped');
        setTone('pass');
        setStatus('Build a4f9c21 cleared every gate and is live.');
      },
      tween: p => scene.setToken(lerp(GATE_X[GATE_X.length - 1], EXIT_X, easeOut(p))),
    });
  }

  steps.push({
    ms: 0,
    enter: () => finishRun(blockAt),
  });
  queue = steps;
}

function finishRun(blockAt: number) {
  running = false;
  page.dataset.running = 'false';
  setAlarm(false);
  runs++;
  page.dataset.runs = String(runs);
  runsEl.textContent = String(runs).padStart(2, '0');
  ship.setAttribute('aria-disabled', 'false');
  shipLabel.textContent = 'Ship it';
  if (blockAt < 0) {
    page.dataset.result = 'shipped';
    setStamp('pass', 'Shipped');
  } else {
    page.dataset.result = 'blocked';
    setStamp('fail', `Blocked at ${NAMES[blockAt]}`);
    setStatus(`Rolled back. ${NAMES[blockAt]} stopped build a4f9c21; nothing reached production.`);
  }
}

function advance(dt: number) {
  if (!queue.length) return;
  let budget = reduce ? Infinity : dt * 1000 * speed;
  while (queue.length) {
    const step = queue[0];
    if (!step.started) {
      step.started = true;
      step.t = 0;
      step.enter?.();
    }
    const t = step.t ?? 0;
    const use = Math.min(step.ms - t, budget);
    step.t = t + use;
    budget -= use;
    step.tween?.(step.ms ? Math.min(1, step.t / step.ms) : 1);
    if (step.t < step.ms) break;
    queue.shift();
  }
}

function toggleGate(i: number) {
  if (running) return;
  setSwitch(i, !armed[i]);
}

switches.forEach((button, i) => button.addEventListener('click', () => toggleGate(i)));
ship.addEventListener('click', startRun);
speedButtons.forEach(button => button.addEventListener('click', () => {
  speed = Number(button.dataset.speed);
  page.dataset.speed = String(speed);
  speedButtons.forEach(other => other.setAttribute('aria-pressed', String(other === button)));
}));

addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key >= '1' && event.key <= '4') toggleGate(Number(event.key) - 1);
});

addEventListener('pointermove', event => {
  pointerX = (event.clientX / innerWidth) * 2 - 1;
  pointerY = (event.clientY / innerHeight) * 2 - 1;
});

function frame(now: number) {
  const dt = Math.min(0.05, (now - previous) / 1000);
  previous = now;
  advance(dt);
  if (!reduce) {
    const k = 1 - Math.exp(-dt * 3);
    smoothX += (pointerX - smoothX) * k;
    smoothY += (pointerY - smoothY) * k;
  }
  svg.style.setProperty('--px', smoothX.toFixed(3));
  svg.style.setProperty('--py', smoothY.toFixed(3));
  requestAnimationFrame(frame);
}

for (const i of [0, 1, 2, 3]) setGateVisual(i, 'idle');
setStamp('idle', 'Standby');
scene.setToken(PAD_X);
scene.setTokenOpacity(1);
requestAnimationFrame(frame);
setTimeout(() => { page.dataset.phase = 'ready'; }, reduce ? 0 : 350);
