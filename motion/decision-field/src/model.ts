export const N = 240;

export type Model = { c: number; s: number; k: number; amp: number; f1: number; f2: number; p1: number; p2: number };

// the fitted model is fixed; "Move the data" re-samples the points, not the field
export const MODEL: Model = {
  c: Math.cos(0.7), s: Math.sin(0.7), k: 11, amp: 0.7, f1: 3.4, f2: 2.9, p1: 1.1, p2: 0.4,
};

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function logit(u: number, v: number, m: Model = MODEL): number {
  const lin = ((u - 0.5) * m.c + (v - 0.5) * m.s) * m.k;
  return lin + m.amp * Math.sin(m.f1 * u + m.p1) * Math.cos(m.f2 * v + m.p2);
}

export const sigmoid = (l: number) => 1 / (1 + Math.exp(-l));
export const score = (u: number, v: number) => sigmoid(logit(u, v));
export const toLogit = (t: number) => Math.log(t / (1 - t));

// true classes are fixed for every seed, so re-seeding moves points without swapping their colours
const classRng = mulberry32(2024);
export const labels: Uint8Array = Uint8Array.from({ length: N }, () => (classRng() < 0.47 ? 1 : 0));

export function sample(seed: number): { u: Float32Array; v: Float32Array } {
  const r = mulberry32(seed * 7919 + 13);
  const gauss = () => Math.sqrt(-2 * Math.log(Math.max(r(), 1e-9))) * Math.cos(2 * Math.PI * r());
  const { c, s } = MODEL;
  const u = new Float32Array(N);
  const v = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const side = labels[i] ? 1 : -1;
    const along = gauss() * 0.17;
    const across = side * 0.15 + gauss() * 0.11;
    u[i] = Math.min(0.97, Math.max(0.03, 0.5 + c * across - s * along));
    v[i] = Math.min(0.97, Math.max(0.03, 0.5 + s * across + c * along));
  }
  return { u, v };
}

// field colour ramp, shared by the shader and the 2D fallback
export const RAMP_T = [0, 0.2, 0.4, 0.5, 0.64, 0.82, 1];
export const RAMP_C = ['#07041a', '#241a80', '#6a4dff', '#d8508f', '#ff8a3a', '#ffb42e', '#ffe39a'];

export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export const rampRgb = RAMP_C.map(hexToRgb);

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function ramp(t: number, out: [number, number, number]) {
  let [r, g, b] = rampRgb[0];
  for (let i = 1; i < rampRgb.length; i++) {
    const k = smooth(RAMP_T[i - 1], RAMP_T[i], t);
    r += (rampRgb[i][0] - r) * k;
    g += (rampRgb[i][1] - g) * k;
    b += (rampRgb[i][2] - b) * k;
  }
  out[0] = r; out[1] = g; out[2] = b;
}
