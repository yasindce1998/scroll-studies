export type Tone = 'ok' | 'bad' | 'info';
export type StepState = 'pass' | 'fail' | 'skip';

export interface Step {
  name: string;
  ms: number;
  state: StepState;
}

export interface Line {
  at: number;
  text: string;
  tone: Tone;
}

export interface Side {
  steps: Step[];
  lines: Line[];
  wave: number[];
  jitter: number;
  total: number;
  passed: boolean;
  stutter: boolean;
}

export interface Run {
  index: number;
  latency: number;
  flaky: Side;
  fixed: Side;
}

export const STEP_NAMES = [
  'Open cart',
  'Fill card details',
  'Click Place order',
  'Wait for receipt',
  'Read confirmation',
  'Assert total',
];

export const WAIT_LIMIT = 900;
export const WAVE_SAMPLES = 48;

const BASE = [380, 620, 240, 0, 260, 180];
const FLAKY_SPREAD = 150;
const FIXED_SPREAD = 22;
const SEED = 20261211;
const PINNED = [1180, 620, 1010, 540];

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function ends(steps: Step[]) {
  let clock = 0;
  return steps.map(step => (clock += step.ms));
}

function jitterOf(ms: number[]) {
  let worst = 0;
  ms.forEach((value, i) => {
    if (i !== 3) worst = Math.max(worst, Math.abs(value - BASE[i]));
  });
  return Math.round(worst);
}

export function playRun(index: number): Run {
  const rnd = mulberry32(SEED ^ Math.imul(index, 0x9e3779b1));
  const signed = (n: number) => Array.from({ length: n }, () => rnd() * 2 - 1);

  const latency = index >= 1 && index <= PINNED.length ? PINNED[index - 1] : Math.round(300 + rnd() * 1200);
  const stutter = rnd() < 0.4;
  const flakyJit = signed(6);
  const fixedJit = signed(6);
  const flakyWave = signed(WAVE_SAMPLES).map((v, i) => (i % 7 === 3 ? v * 1.8 : v));
  const fixedWave = signed(WAVE_SAMPLES);

  const passed = latency <= WAIT_LIMIT;

  const flakyMs = BASE.map((base, i) => (i === 3 ? WAIT_LIMIT : Math.max(60, Math.round(base + flakyJit[i] * FLAKY_SPREAD))));
  if (stutter) flakyMs[2] += 110;
  const flakySteps: Step[] = STEP_NAMES.map((name, i) => {
    if (!passed && i > 3) return { name, ms: 0, state: 'skip' as const };
    if (!passed && i === 3) return { name, ms: flakyMs[i], state: 'fail' as const };
    return { name, ms: flakyMs[i], state: 'pass' as const };
  });
  const fe = ends(flakySteps);

  const fixedMs = BASE.map((base, i) => (i === 3 ? latency : Math.max(60, Math.round(base + fixedJit[i] * FIXED_SPREAD))));
  const fixedSteps: Step[] = STEP_NAMES.map((name, i) => ({ name, ms: fixedMs[i], state: 'pass' as const }));
  const xe = ends(fixedSteps);

  const flakyLines: Line[] = [
    { at: fe[0], text: 'cart opened', tone: 'ok' },
    { at: fe[1], text: 'card filled', tone: 'ok' },
    stutter
      ? { at: fe[2], text: 'double click, retry', tone: 'info' }
      : { at: fe[2], text: 'clicked Place order', tone: 'ok' },
  ];
  if (passed) {
    flakyLines.push(
      { at: fe[3], text: `slept ${WAIT_LIMIT} ms`, tone: 'ok' },
      { at: fe[4], text: 'receipt found', tone: 'ok' },
      { at: fe[5], text: 'total $48.00', tone: 'ok' },
    );
  } else {
    flakyLines.push(
      { at: fe[3], text: `slept ${WAIT_LIMIT} ms, nothing`, tone: 'bad' },
      { at: fe[3], text: `TimeoutError @${WAIT_LIMIT} ms`, tone: 'bad' },
    );
  }

  const fixedLines: Line[] = [
    { at: xe[0], text: 'cart opened', tone: 'ok' },
    { at: xe[1], text: 'card filled', tone: 'ok' },
    { at: xe[2], text: 'clicked Place order', tone: 'ok' },
    { at: xe[3], text: `signal after ${latency} ms`, tone: 'info' },
    { at: xe[4], text: 'receipt found', tone: 'ok' },
    { at: xe[5], text: 'total $48.00', tone: 'ok' },
  ];

  return {
    index,
    latency,
    flaky: {
      steps: flakySteps,
      lines: flakyLines,
      wave: flakyWave,
      jitter: jitterOf(flakyMs),
      total: fe[passed ? 5 : 3],
      passed,
      stutter,
    },
    fixed: {
      steps: fixedSteps,
      lines: fixedLines,
      wave: fixedWave.map(v => v * 0.18),
      jitter: jitterOf(fixedMs),
      total: xe[5],
      passed: true,
      stutter: false,
    },
  };
}
