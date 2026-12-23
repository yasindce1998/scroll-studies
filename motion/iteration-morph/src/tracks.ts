const numbers: Record<string, number[]> = {
  w: [330, 344, 358, 368, 380],
  padX: [18, 20, 22, 24, 26],
  padY: [16, 18, 20, 22, 24],
  radius: [2, 6, 12, 18, 26],
  gap: [9, 11, 13, 15, 18],
  shY: [0, 0, 2, 14, 28],
  shB: [0, 0, 6, 30, 60],
  shA: [0, 0, 0.06, 0.1, 0.14],
  sketch: [1, 0.55, 0, 0, 0],
  planSize: [11, 11.5, 12, 12, 12],
  planLs: [0, 0.04, 0.08, 0.12, 0.14],
  badge: [0, 0, 0, 0, 1],
  priceSize: [18, 40, 46, 54, 62],
  priceWeight: [400, 520, 500, 460, 400],
  unit: [0, 0.6, 1, 1, 1],
  unitSize: [11, 12, 13, 13, 14],
  featSize: [13, 13.5, 14, 14.5, 14.5],
  tickSize: [6, 8, 10, 12, 14],
  tickRadius: [0, 2, 5, 9, 9],
  check: [0, 0, 0.4, 1, 1],
  toggle: [0, 0, 0, 1, 1],
  bd1: [0, 0, 1, 1, 1],
  bd2: [0, 0, 0, 1, 1],
  bd3: [0, 0, 0, 0, 1],
  btnH: [38, 42, 46, 50, 54],
  btnR: [2, 4, 8, 14, 27],
  btnBw: [2, 1, 0, 0, 0],
  btnSize: [13, 13.5, 14, 14.5, 15],
  btnWeight: [400, 500, 560, 600, 640],
  fineSize: [10, 10.5, 11, 11, 12],
};

const colours: Record<string, string[]> = {
  bg: ['#f1ecdf', '#fbf8f0', '#fffdf8', '#fffdf8', '#ffffff'],
  bc: ['#9c967f', '#cfc8b4', '#e3dccb', '#ebe5d6', '#ece6d8'],
  planColor: ['#4a4740', '#6b675a', '#6b675a', '#4a4740', '#1b1a17'],
  priceColor: ['#8a8678', '#1b1a17', '#1b1a17', '#1b1a17', '#1b1a17'],
  featColor: ['#6b675a', '#55514a', '#3a3833', '#3a3833', '#2c2a25'],
  tickBg: ['#d3ccba', '#c9c1ad', '#e4defa', '#cdbdf7', '#cdbdf7'],
  btnBg: ['#e0d9c8', '#2c2a25', '#2c2a25', '#1b1a17', '#ff5a3c'],
  btnFg: ['#6b675a', '#fffdf8', '#fffdf8', '#fffdf8', '#1b1a17'],
  fineColor: ['#8a8678', '#8a8678', '#6b675a', '#6b675a', '#4a4740'],
};

const parsed = Object.fromEntries(
  Object.entries(colours).map(([key, list]) => [
    key,
    list.map(hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))),
  ]),
);

export const LAST = 4;

export function sample(t: number): Record<string, string> {
  const index = Math.min(LAST - 1, Math.max(0, Math.floor(t)));
  const f = Math.min(1, Math.max(0, t - index));
  const e = f * f * (3 - 2 * f);
  const out: Record<string, string> = {};
  for (const [key, list] of Object.entries(numbers)) {
    out[key] = (list[index] + (list[index + 1] - list[index]) * e).toFixed(3);
  }
  for (const [key, list] of Object.entries(parsed)) {
    const a = list[index];
    const b = list[index + 1];
    const c = a.map((v, i) => Math.round(v + (b[i] - v) * e));
    out[key] = `rgb(${c[0]} ${c[1]} ${c[2]})`;
  }
  return out;
}
