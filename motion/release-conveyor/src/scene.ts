export type Tone = 'idle' | 'pass' | 'fail';
export type GateVisual = 'idle' | 'armed' | 'scanning' | 'pass' | 'fail';

export const GATE_X = [-210, -70, 70, 210];
export const PAD_X = -350;
export const EXIT_X = 350;
export const STOP = 56;

const GATE_Y = 128;
const GATE_H = 150;
const BELT_X = 380;
const BELT_Y = 110;
const DEPTH = 18;
const HALF = 28;
const TOKEN_H = 52;
const LABELS = ['01 BUILD', '02 TEST', '03 SCAN', '04 DEPLOY'];
const NS = 'http://www.w3.org/2000/svg';

type Point = [number, number, number];

function iso(x: number, y: number, z: number): [number, number] {
  return [500 + (x - y) * 0.866, 385 + (x + y) * 0.5 - z];
}

function pts(...points: Point[]): string {
  return points.map(p => iso(p[0], p[1], p[2]).map(v => v.toFixed(1)).join(',')).join(' ');
}

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, parent: Element): SVGElementTagNameMap[K] {
  const node = document.createElementNS(NS, tag) as SVGElementTagNameMap[K];
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  parent.appendChild(node);
  return node;
}

function line(parent: Element, cls: string, a: Point, b: Point) {
  const [x1, y1] = iso(...a);
  const [x2, y2] = iso(...b);
  return el('line', { class: cls, x1: x1.toFixed(1), y1: y1.toFixed(1), x2: x2.toFixed(1), y2: y2.toFixed(1) }, parent);
}

export function createScene(svg: SVGSVGElement) {
  svg.setAttribute('viewBox', '0 40 1000 660');
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');

  const defs = el('defs', {}, svg);
  const glow = el('filter', { id: 'glow', x: '-50%', y: '-50%', width: '200%', height: '200%' }, defs);
  el('feGaussianBlur', { stdDeviation: 4, result: 'b' }, glow);
  const merge = el('feMerge', {}, glow);
  el('feMergeNode', { in: 'b' }, merge);
  el('feMergeNode', { in: 'SourceGraphic' }, merge);

  const floor = el('g', { class: 'floor' }, svg);
  el('polygon', { class: 'floor-plate', points: pts([-400, -140, -DEPTH], [400, -140, -DEPTH], [400, 140, -DEPTH], [-400, 140, -DEPTH]) }, floor);
  for (let x = -400; x <= 400; x += 50) line(floor, 'grid', [x, -140, -DEPTH], [x, 140, -DEPTH]);
  for (let y = -140; y <= 140; y += 50) line(floor, 'grid', [-400, y, -DEPTH], [400, y, -DEPTH]);

  const belt = el('g', { class: 'belt' }, svg);
  el('polygon', { class: 'side-y', points: pts([-BELT_X, BELT_Y, 0], [BELT_X, BELT_Y, 0], [BELT_X, BELT_Y, -DEPTH], [-BELT_X, BELT_Y, -DEPTH]) }, belt);
  el('polygon', { class: 'side-x', points: pts([BELT_X, -BELT_Y, 0], [BELT_X, BELT_Y, 0], [BELT_X, BELT_Y, -DEPTH], [BELT_X, -BELT_Y, -DEPTH]) }, belt);
  el('polygon', { class: 'deck', points: pts([-BELT_X, -BELT_Y, 0], [BELT_X, -BELT_Y, 0], [BELT_X, BELT_Y, 0], [-BELT_X, BELT_Y, 0]) }, belt);
  el('polygon', { class: 'pad', points: pts([-380, -92, 0.6], [-322, -92, 0.6], [-322, 92, 0.6], [-380, 92, 0.6]) }, belt);
  el('polygon', { class: 'pad exit', points: pts([322, -92, 0.6], [380, -92, 0.6], [380, 92, 0.6], [322, 92, 0.6]) }, belt);
  for (const y of [-74, -24, 26, 76]) line(belt, 'flow', [-372, y, 0.8], [372, y, 0.8]);
  line(belt, 'edge', [-BELT_X, -BELT_Y, 0.8], [BELT_X, -BELT_Y, 0.8]);
  line(belt, 'edge', [-BELT_X, BELT_Y, 0.8], [BELT_X, BELT_Y, 0.8]);
  line(belt, 'edge', [BELT_X, -BELT_Y, 0.8], [BELT_X, BELT_Y, 0.8]);

  const gates = GATE_X.map((x, i) => {
    const group = el('g', { class: 'rig-gate', 'data-i': i, 'data-state': 'idle' }, svg);
    el('polygon', { class: 'glass', points: pts([x, -GATE_Y, 0], [x, GATE_Y, 0], [x, GATE_Y, GATE_H], [x, -GATE_Y, GATE_H]) }, group);
    el('polyline', { class: 'frame', points: pts([x, -GATE_Y, 0], [x, -GATE_Y, GATE_H], [x, GATE_Y, GATE_H], [x, GATE_Y, 0]) }, group);
    const [lx, ly] = iso(x, GATE_Y + 58, -DEPTH);
    const label = el('text', { class: 'glabel', x: lx.toFixed(1), y: ly.toFixed(1), 'text-anchor': 'middle' }, group);
    label.textContent = LABELS[i];
    const beam = el('line', { class: 'beam' }, group);
    return { group, beam, x };
  });

  const token = el('g', { class: 'token', 'data-tone': 'idle' }, svg);
  const sideX = el('polygon', { class: 'face face-x' }, token);
  const sideY = el('polygon', { class: 'face face-y' }, token);
  const top = el('polygon', { class: 'face face-top' }, token);
  const chip = el('g', { class: 'chip' }, token);
  el('rect', { x: -70, y: -17, width: 140, height: 30, rx: 6 }, chip);
  const chipText = el('text', { class: 'chip-text', 'text-anchor': 'middle', y: 4 }, chip);
  chipText.textContent = 'a4f9c21';

  function placeToken(x: number) {
    const h = HALF;
    top.setAttribute('points', pts([x - h, -h, TOKEN_H], [x + h, -h, TOKEN_H], [x + h, h, TOKEN_H], [x - h, h, TOKEN_H]));
    sideX.setAttribute('points', pts([x + h, -h, 0], [x + h, h, 0], [x + h, h, TOKEN_H], [x + h, -h, TOKEN_H]));
    sideY.setAttribute('points', pts([x - h, h, 0], [x + h, h, 0], [x + h, h, TOKEN_H], [x - h, h, TOKEN_H]));
    const [cx, cy] = iso(x, 0, TOKEN_H + 40);
    chip.setAttribute('transform', `translate(${cx.toFixed(1)} ${cy.toFixed(1)})`);
  }

  placeToken(PAD_X);

  return {
    setGate(i: number, visual: GateVisual) {
      gates[i].group.dataset.state = visual;
    },
    setBeam(i: number, progress: number | null) {
      const beam = gates[i].beam;
      if (progress === null) {
        beam.style.display = 'none';
        return;
      }
      const z = progress * GATE_H;
      const [x1, y1] = iso(gates[i].x, -GATE_Y, z);
      const [x2, y2] = iso(gates[i].x, GATE_Y, z);
      beam.style.display = '';
      beam.setAttribute('x1', x1.toFixed(1));
      beam.setAttribute('y1', y1.toFixed(1));
      beam.setAttribute('x2', x2.toFixed(1));
      beam.setAttribute('y2', y2.toFixed(1));
    },
    setToken(x: number) {
      placeToken(x);
    },
    setTone(tone: Tone) {
      token.dataset.tone = tone;
    },
    setTokenOpacity(opacity: number) {
      token.style.opacity = opacity.toFixed(3);
    },
  };
}
