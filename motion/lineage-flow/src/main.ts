import './style.css';
import {
  DOLLARS, KIND_LABEL, LINKS, NODES, SLA_HOURS, STALE_AGE_HOURS, STALE_SOURCE, TOTAL,
  ancestors, bandLineage, endpoints, fmt, gatesOf, linkById, money, nodeById, nodeLineage, nodeRows,
} from './data';
import { Flow, type View } from './flow';

const page = document.querySelector<HTMLElement>('.page')!;
const stage = document.querySelector<HTMLElement>('#stage')!;
const canvas = document.querySelector<HTMLCanvasElement>('#flow')!;
const tip = document.querySelector<HTMLElement>('#tip')!;
const totalButton = document.querySelector<HTMLButtonElement>('#total')!;
const amount = document.querySelector<HTMLElement>('#amount')!;
const delta = document.querySelector<HTMLElement>('#delta')!;
const breakButton = document.querySelector<HTMLButtonElement>('#break')!;
const breakNote = document.querySelector<HTMLElement>('#break-note')!;
const readout = document.querySelector<HTMLElement>('#readout')!;
const steps = document.querySelector<HTMLElement>('#steps')!;

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const METRIC = 'monthly_revenue';
const EMPTY = 'Click the total, or any step, to see the rows it takes in, the rows it drops and the checks that decide.';
const none = new Set<string>();

const flow = new Flow(canvas);
let selected = '';
let hovered = '';
let stale = '';
let intro = reduce ? 1 : 0;
let trace = reduce ? 1 : 1;
let ready = false;
let countStart = 0;
let shown = reduce ? TOTAL : 0;
let renderedKey = '';

const staleLinkSet = new Set(LINKS.filter(link => link.origin === STALE_SOURCE).map(link => link.id));
const staleNodeSet = endpoints(staleLinkSet);

const chips = new Map<string, HTMLButtonElement>();
for (const node of NODES) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'chip';
  button.dataset.id = node.id;
  button.style.setProperty('--c', node.color);
  button.setAttribute('aria-pressed', 'false');
  button.innerHTML = `<i aria-hidden="true"></i><span>${node.label}</span>`;
  button.addEventListener('click', () => select(selected === node.id ? '' : node.id));
  button.addEventListener('focus', () => hover(`n:${node.id}`));
  button.addEventListener('blur', () => hover(''));
  button.addEventListener('pointerenter', () => hover(`n:${node.id}`));
  button.addEventListener('pointerleave', () => hover(''));
  steps.querySelector(`.chips[data-col="${node.col}"]`)!.append(button);
  chips.set(node.id, button);
}

function hover(key: string) {
  if (hovered === key) return;
  hovered = key;
  sync();
}

function select(id: string) {
  if (selected === id) return;
  selected = id;
  if (id === METRIC && !reduce) trace = 0;
  sync();
}

function focusOf(key: string) {
  if (key.startsWith('n:')) {
    const id = key.slice(2);
    const links = nodeLineage(id);
    return { links, nodes: endpoints(links) };
  }
  const links = bandLineage(key.slice(2));
  return { links, nodes: endpoints(links) };
}

function activeKey() {
  if (hovered) return hovered;
  if (!selected) return '';
  return linkById.has(selected) ? `l:${selected}` : `n:${selected}`;
}

function view(): View {
  const key = activeKey();
  let lit = none;
  let litNodes = none;
  let active = false;
  if (key) {
    const focus = focusOf(key);
    lit = focus.links;
    litNodes = focus.nodes;
    active = true;
  } else if (stale) {
    lit = staleLinkSet;
    litNodes = staleNodeSet;
    active = true;
  }
  return {
    lit,
    litNodes,
    active,
    staleLinks: stale ? staleLinkSet : none,
    staleNodes: stale ? staleNodeSet : none,
    staleSource: stale,
    intro,
    trace,
    animate: !reduce,
  };
}

function cell(label: string, value: string, bad = false) {
  return `<div><dt>${label}</dt><dd${bad ? ' class="bad"' : ''}>${value}</dd></div>`;
}

function check(label: string, value: string, bad = false) {
  return `<li><span>${label}</span><b class="${bad ? 'bad' : ''}">${value}</b></li>`;
}

function nodeReadout(id: string) {
  const node = nodeById.get(id)!;
  const rows = nodeRows(id);
  const isStale = stale === id;
  const feedsStale = !!stale && !isStale && ancestors(id).has(STALE_SOURCE) || (!!stale && id === METRIC);
  const checks: string[] = [];
  if (node.kind === 'source') {
    checks.push(isStale
      ? check(`Fresh within ${SLA_HOURS} h`, `${STALE_AGE_HOURS} h old`, true)
      : check(`Fresh within ${SLA_HOURS} h`, `synced ${node.synced}`));
  }
  for (const gate of gatesOf(id)) {
    checks.push(check(gate.check, `\u2212${fmt(gate.rows)} rows`, gate.rows > 0));
  }
  for (const item of node.checks) checks.push(check(item, 'passed'));
  let warn = '';
  if (isStale) warn = `<p class="r-warn">${STALE_SOURCE} last synced ${STALE_AGE_HOURS} h ago. ${money(DOLLARS[STALE_SOURCE])} of the total rests on it.</p>`;
  else if (feedsStale) warn = `<p class="r-warn">Built on ${STALE_SOURCE}, which is ${STALE_AGE_HOURS} h old. ${money(DOLLARS[STALE_SOURCE])} here is unverified.</p>`;
  const cells = rows.rowsIn === null
    ? cell('Rows out', fmt(rows.rowsOut))
    : cell('In', fmt(rows.rowsIn)) + cell('Dropped', rows.dropped ? `\u2212${fmt(rows.dropped)}` : '0', rows.dropped > 0) + cell('Out', fmt(rows.rowsOut));
  return `<p class="r-kind">${KIND_LABEL[node.kind]}</p>
    <p class="r-name"><i style="--c:${node.color}"></i>${node.label}</p>
    <p class="r-note">${node.note}</p>
    <dl class="r-rows">${cells}</dl>
    <ul class="r-checks">${checks.join('')}</ul>${warn}`;
}

function bandReadout(id: string) {
  const link = linkById.get(id)!;
  const from = nodeById.get(link.from)!;
  const to = nodeById.get(link.to)!;
  const dropped = link.drop?.rows ?? 0;
  const checks = link.drop ? `<ul class="r-checks">${check(link.drop.check, dropped ? `\u2212${fmt(dropped)} rows` : 'passed', dropped > 0)}</ul>` : '';
  const warn = stale && link.origin === STALE_SOURCE ? `<p class="r-warn">These rows come from ${STALE_SOURCE}, ${STALE_AGE_HOURS} h old.</p>` : '';
  const note = link.lookup ? 'Exchange rates joined onto each priced row.' : `Rows that started in ${link.origin}.`;
  return `<p class="r-kind">${link.lookup ? 'Rate lookup' : 'Band'}</p>
    <p class="r-name"><i style="--c:${from.color}"></i>${from.label} \u2192 ${to.label}</p>
    <p class="r-note">${note}</p>
    <dl class="r-rows">${cell('In', fmt(link.rows))}${cell('Dropped', dropped ? `\u2212${fmt(dropped)}` : '0', dropped > 0)}${cell('Out', fmt(link.rows - dropped))}</dl>${checks}${warn}`;
}

function renderReadout() {
  const stamp = `${selected}|${stale}`;
  if (stamp === renderedKey) return;
  renderedKey = stamp;
  if (!selected) readout.innerHTML = `<p class="r-empty">${EMPTY}</p>`;
  else readout.innerHTML = linkById.has(selected) ? bandReadout(selected) : nodeReadout(selected);
}

function renderTotal() {
  const unreliable = !!stale;
  page.dataset.trust = unreliable ? 'unreliable' : 'reliable';
  totalButton.setAttribute('aria-pressed', String(selected === METRIC));
  delta.hidden = !unreliable;
  if (unreliable) delta.textContent = `${money(DOLLARS[STALE_SOURCE])} of this rests on a ${STALE_AGE_HOURS} h old source`;
  breakButton.setAttribute('aria-checked', String(unreliable));
  breakNote.textContent = unreliable ? `${STALE_SOURCE} is ${STALE_AGE_HOURS} h old` : 'All sources fresh';
}

function sync() {
  const key = activeKey();
  const focus = key ? focusOf(key) : null;
  page.dataset.selected = selected;
  page.dataset.hover = hovered.slice(2);
  page.dataset.staleSource = stale;
  for (const [id, chip] of chips) {
    chip.setAttribute('aria-pressed', String(selected === id));
    chip.dataset.lit = !focus || focus.nodes.has(id) ? '1' : '0';
    if (stale === id) chip.dataset.stale = '';
    else delete chip.dataset.stale;
  }
  renderReadout();
  renderTotal();
}

function setStale(on: boolean) {
  stale = on ? STALE_SOURCE : '';
  if (on && !selected) selected = STALE_SOURCE;
  else if (!on && selected === STALE_SOURCE) selected = '';
  sync();
}

totalButton.addEventListener('click', () => select(selected === METRIC ? '' : METRIC));
breakButton.addEventListener('click', () => setStale(!stale));
addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    selected = '';
    hover('');
  }
});
steps.addEventListener('keydown', event => {
  const list = [...chips.values()];
  const index = list.indexOf(document.activeElement as HTMLButtonElement);
  if (index < 0) return;
  const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0;
  if (!step) return;
  event.preventDefault();
  list[(index + step + list.length) % list.length].focus();
});

function pointIn(event: PointerEvent | MouseEvent) {
  const rect = canvas.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top, w: rect.width };
}

function target(x: number, y: number) {
  const node = flow.hitNode(x, y);
  if (node) return `n:${node}`;
  const band = flow.hitBand(x, y);
  return band ? `l:${band}` : '';
}

function showTip(key: string, x: number, y: number, w: number) {
  if (!key) {
    tip.dataset.on = '0';
    return;
  }
  let html: string;
  if (key.startsWith('n:')) {
    const node = nodeById.get(key.slice(2))!;
    const rows = nodeRows(node.id);
    html = `<b>${node.label}</b><br><span class="dim">${rows.rowsIn === null ? `${fmt(rows.rowsOut)} rows out` : `${fmt(rows.rowsIn)} in \u00b7 ${fmt(rows.rowsOut)} out`}</span>`;
  } else {
    const link = linkById.get(key.slice(2))!;
    const dropped = link.drop?.rows ?? 0;
    html = `<b>${link.from} \u2192 ${link.to}</b><br><span class="dim">${fmt(link.rows)} rows</span>${dropped ? `<br><span class="bad">\u2212${fmt(dropped)} \u00b7 ${link.drop!.check}</span>` : ''}`;
  }
  tip.innerHTML = html;
  tip.dataset.on = '1';
  const left = Math.max(0, Math.min(w - tip.offsetWidth, x + 14));
  const top = Math.max(0, y - tip.offsetHeight - 12);
  tip.style.transform = `translate(${left}px, ${top}px)`;
}

canvas.addEventListener('pointermove', event => {
  const { x, y, w } = pointIn(event);
  const key = target(x, y);
  canvas.dataset.cursor = key ? 'pointer' : '';
  hover(key);
  showTip(key, x, y, w);
});
canvas.addEventListener('pointerleave', () => {
  canvas.dataset.cursor = '';
  hover('');
  showTip('', 0, 0, 0);
});
canvas.addEventListener('click', event => {
  const { x, y } = pointIn(event);
  const key = target(x, y);
  const id = key.slice(2);
  select(key && id === selected ? '' : id);
});

function resize() {
  const width = Math.max(120, Math.floor(stage.clientWidth));
  const height = Math.max(100, Math.floor(stage.clientHeight));
  flow.resize(width, height, width < 640 ? 4 : 112);
}
new ResizeObserver(resize).observe(stage);

let previous = performance.now();
function frame(now: number) {
  const dt = Math.min(0.05, (now - previous) / 1000);
  previous = now;
  if (ready && !reduce) {
    intro = Math.min(1, intro + dt / 1.6);
    if (trace < 1) trace = Math.min(1, trace + dt / 1.1);
  }
  if (ready) {
    const k = reduce ? 1 : Math.min(1, (now - countStart) / 1400);
    shown = Math.round(TOTAL * (1 - Math.pow(1 - k, 3)));
  }
  const state = view();
  flow.update(dt, state);
  flow.draw({ ...state, intro: 1 - Math.pow(1 - intro, 3) });
  if (String(shown) !== page.dataset.total) {
    page.dataset.total = String(shown);
    amount.textContent = money(shown);
  }
  requestAnimationFrame(frame);
}

resize();
sync();
amount.textContent = money(shown);
page.dataset.total = String(shown);
requestAnimationFrame(frame);
setTimeout(() => {
  ready = true;
  countStart = performance.now();
  page.dataset.phase = 'ready';
}, reduce ? 0 : 350);

(window as unknown as { __lineage: unknown }).__lineage = { bandPoint: (id: string) => flow.bandPoint(id), nodePoint: (id: string) => flow.nodePoint(id) };
