import './style.css';

type P = { x: number; y: number };
type Link = { p0: P; c1: P; c2: P; p1: P; lut: number[]; len: number };
type Request = { t0: number; ms: number[]; cum: number[]; total: number; next: number; demo: boolean };
type Ember = { x: number; y: number; vx: number; vy: number; t0: number; life: number; h: number };

const NODES = [
  { id: 'gateway', name: 'Gateway', base: 8, desc: 'The front door. Terminates TLS, rate-limits and routes the request to the right service.' },
  { id: 'auth', name: 'Auth', base: 14, desc: 'Checks who you are: verifies the token and loads your permissions.' },
  { id: 'api', name: 'API', base: 22, desc: 'The business logic. Validates the payload and decides what data it needs.' },
  { id: 'cache', name: 'Cache', base: 6, desc: 'Remembers recent answers in memory so the database is asked less often.' },
  { id: 'database', name: 'Database', base: 64, desc: 'The source of truth. Disk reads, joins and locks make it the usual suspect.' },
  { id: 'queue', name: 'Queue', base: 10, desc: 'Hands slow work (emails, webhooks) to background workers so you never wait for it.' },
];

const SCALE = 14;
const BOTTLENECK_MS = 40;
const MAX_MS = 400;
const TRAIL_SECONDS = 0.34;
const SAMPLES = 34;
const LUT = 40;

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const page = $('.page');
const canvas = $<HTMLCanvasElement>('#map');
const ctx = canvas.getContext('2d');
const title = $('.title');
const readout = $('.readout');
const dock = $('.dock');
const list = $('#nodes');
const sendButton = $<HTMLButtonElement>('#send');
const slider = $<HTMLInputElement>('#slider');
const lessButton = $<HTMLButtonElement>('#less');
const moreButton = $<HTMLButtonElement>('#more');
const resetButton = $<HTMLButtonElement>('#reset');
const valueOut = $('#value');
const totalEl = $('#total');
const culpritEl = $('#culprit');
const sentEl = $('#sent');
const calloutEl = $('#callout');
const calloutText = $('#callout-text');
const tipEl = $('#tip');
const tipName = $('#tip-name');
const tipMs = $('#tip-ms');
const tipDesc = $('#tip-desc');
const inspName = $('#insp-name');
const inspDesc = $('#insp-desc');

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rootStyle = getComputedStyle(document.documentElement);
const SERIF = rootStyle.getPropertyValue('--serif').trim();
const MONO = rootStyle.getPropertyValue('--mono').trim();

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const ease = (t: number) => 1 - Math.pow(1 - t, 3);

const STOPS = [[255, 199, 102], [255, 122, 42], [255, 59, 47]];
const heatOf = (ms: number) => clamp((ms - 10) / 80, 0, 1);
function heatRGB(h: number) {
  const x = h * 2;
  const i = Math.min(1, Math.floor(x));
  const f = x - i;
  const a = STOPS[i];
  const b = STOPS[i + 1];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}
const rgba = (c: number[], a: number) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a.toFixed(3)})`;

const ms = NODES.map(n => n.base);
let selected = 4;
let pointerIdx = -1;
let listIdx = -1;
let sent = 0;
let completed = 0;
let tracedTotal = 0;
let introDone = reduce;

let W = 0;
let H = 0;
let dpr = 1;
let R = 13;
let dockTop = 0;
let compact = false;
let topLimit = 0;
let origin: P = { x: 0, y: 0 };
let pts: P[] = [];
let sides: number[] = [];
let links: Link[] = [];
let nameFont = 11;
let msFont = 18;

let clock = reduce ? 20 : 0;
let displayTotal = 0;
let shownTotal = -1;
const requests: Request[] = [];
const embers: Ember[] = [];
const ripples: { x: number; y: number; t0: number; h: number }[] = [];
const popups: { x: number; y: number; t0: number; text: string }[] = [];
const pulse = NODES.map(() => 0);
let lightX = 0;
let lightY = 0;
let targetX = 0;
let targetY = 0;
let demoFired = reduce;
let touchTimer = 0;
let lastPointerType = 'mouse';

const buttons = NODES.map((node, i) => {
  const li = document.createElement('li');
  const button = document.createElement('button');
  button.type = 'button';
  button.innerHTML = `<span class="n">${String(i + 1).padStart(2, '0')}</span><span class="t">${node.name}</span><span class="ms"></span>`;
  button.addEventListener('click', () => select(i));
  button.addEventListener('pointerenter', () => { listIdx = i; refresh(); });
  button.addEventListener('pointerleave', () => { if (listIdx === i) listIdx = -1; refresh(); });
  button.addEventListener('focus', () => { if (button.matches(':focus-visible')) { listIdx = i; refresh(); } });
  button.addEventListener('blur', () => { if (listIdx === i) listIdx = -1; refresh(); });
  li.append(button);
  list.append(li);
  return button;
});

function totalMs() { return ms.reduce((a, b) => a + b, 0); }
function slowestIdx() { return ms.indexOf(Math.max(...ms)); }
const hoverIdx = () => (pointerIdx >= 0 ? pointerIdx : listIdx);

function bez(l: Link, t: number): P {
  const m = 1 - t;
  const a = m * m * m;
  const b = 3 * m * m * t;
  const c = 3 * m * t * t;
  const d = t * t * t;
  return { x: a * l.p0.x + b * l.c1.x + c * l.c2.x + d * l.p1.x, y: a * l.p0.y + b * l.c1.y + c * l.c2.y + d * l.p1.y };
}
function makeLink(p0: P, p1: P, bulge: number): Link {
  const dx = p1.x - p0.x;
  const flat = Math.abs(dx) < 2;
  const l: Link = {
    p0, p1,
    c1: flat ? { x: p0.x + bulge, y: p0.y } : { x: p0.x + dx * 0.5, y: p0.y },
    c2: flat ? { x: p1.x + bulge, y: p1.y } : { x: p1.x - dx * 0.5, y: p1.y },
    lut: [0], len: 0,
  };
  let prev = p0;
  for (let i = 1; i <= LUT; i++) {
    const p = bez(l, i / LUT);
    l.len += Math.hypot(p.x - prev.x, p.y - prev.y);
    l.lut.push(l.len);
    prev = p;
  }
  return l;
}
function at(l: Link, u: number): P {
  const target = clamp(u, 0, 1) * l.len;
  let lo = 0;
  let hi = LUT;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (l.lut[mid] <= target) lo = mid; else hi = mid;
  }
  const f = (target - l.lut[lo]) / ((l.lut[hi] - l.lut[lo]) || 1);
  return bez(l, (lo + f) / LUT);
}

function layout() {
  W = innerWidth;
  H = innerHeight;
  dpr = Math.min(2, devicePixelRatio || 1);
  const pixelWidth = Math.round(W * dpr);
  const pixelHeight = Math.round(H * dpr);
  if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
  if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
  canvas.style.width = `${W}px`;
  canvas.style.height = `${H}px`;

  const small = W < 600 || H < 500;
  R = small ? 9 : 13;
  nameFont = small ? 9.5 : 11;
  msFont = small ? 14 : 18;
  dockTop = dock.offsetTop;
  const top = Math.max(title.offsetTop + title.offsetHeight, readout.offsetTop + readout.offsetHeight) + 8;
  const bottom = dockTop - 8;
  const pad = small ? 38 : 48;
  const yMin = top + R + pad;
  const yMax = bottom - R - pad;
  const cy = (yMin + yMax) / 2;

  topLimit = top;
  compact = W < 900 || H < 500;
  const range = yMax - yMin;
  const nodePts: P[] = [];
  sides = [];
  if (W < 600 && range >= 200) {
    const cols = [0.27, 0.73];
    const rowsY = [yMin, (yMin + yMax) / 2, yMax];
    const xs = [cols[0], cols[1], cols[1], cols[0], cols[0], cols[1]];
    for (let i = 0; i < 6; i++) {
      const row = i >> 1;
      nodePts.push({ x: W * xs[i], y: rowsY[row] });
      sides.push(row === 0 ? -1 : 1);
    }
    origin = { x: W * 0.07, y: yMin };
  } else if (W < 600 && range >= 110) {
    const cols = [0.2, 0.5, 0.8];
    for (let i = 0; i < 6; i++) {
      const top1 = i < 3;
      nodePts.push({ x: W * (top1 ? cols[i] : cols[5 - i]), y: top1 ? yMin : yMax });
      sides.push(top1 ? -1 : 1);
    }
    origin = { x: W * 0.06, y: yMin };
  } else {
    const sx = Math.max(28, W * 0.07);
    const ex = W - Math.max(34, W * 0.07);
    const sp = (ex - sx) / 6;
    const amp = clamp(range / 2, 10, 112);
    const pattern = [-1, 0.8, -0.9, 0.9, -0.8, 0.7];
    for (let i = 0; i < 6; i++) {
      nodePts.push({ x: sx + sp * (i + 1), y: cy + pattern[i] * amp });
      sides.push(pattern[i] < 0 ? -1 : 1);
    }
    origin = { x: sx, y: cy + pattern[0] * amp * 0.15 };
  }
  pts = nodePts;
  const all = [origin, ...pts];
  links = pts.map((p, i) => makeLink(all[i], p, W * 0.2));
  pts.forEach((p, i) => { buttons[i].dataset.x = p.x.toFixed(1); buttons[i].dataset.y = p.y.toFixed(1); });
  refresh();
}

function nodeAt(x: number, y: number, reach: number) {
  let best = -1;
  let bestD = reach * reach;
  pts.forEach((p, i) => {
    const d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d <= bestD) { best = i; bestD = d; }
  });
  return best;
}

function placeOverlays() {
  const h = hoverIdx();
  if (h >= 0 && pts[h]) {
    const p = pts[h];
    tipEl.classList.add('on');
    tipEl.setAttribute('aria-hidden', 'false');
    const w = tipEl.offsetWidth;
    const th = tipEl.offsetHeight;
    let below = sides[h] < 0;
    let y = below ? p.y + R + 16 : p.y - R - 16 - th;
    if (y < 8 || y + th > dockTop - 8) { below = !below; y = below ? p.y + R + 16 : p.y - R - 16 - th; }
    tipEl.style.left = `${clamp(p.x - w / 2, 8, W - 8 - w).toFixed(1)}px`;
    tipEl.style.top = `${clamp(y, 8, H - 8 - th).toFixed(1)}px`;
  } else {
    tipEl.classList.remove('on');
    tipEl.setAttribute('aria-hidden', 'true');
  }

  const idx = slowestIdx();
  const show = ms[idx] >= BOTTLENECK_MS && introDone && h !== idx;
  const spot = show ? calloutSpot(idx, calloutEl.offsetWidth, calloutEl.offsetHeight) : null;
  calloutEl.classList.toggle('on', Boolean(spot));
  if (spot) {
    calloutEl.classList.toggle('side', spot.side);
    calloutEl.classList.toggle('below', spot.below);
    calloutEl.classList.toggle('above', !spot.below);
    calloutEl.style.left = `${spot.x.toFixed(1)}px`;
    calloutEl.style.top = `${spot.y.toFixed(1)}px`;
    calloutEl.style.setProperty('--lx', `${(pts[idx].x - spot.x).toFixed(1)}px`);
  }
}

type Box = { l: number; t: number; r: number; b: number };
const hits = (a: Box, b: Box) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;

function calloutSpot(idx: number, w: number, h: number) {
  const p = pts[idx];
  const blocked: Box[] = [{ l: origin.x - 16, t: origin.y - 16, r: origin.x + 48, b: origin.y + 26 }];
  pts.forEach((q, i) => {
    blocked.push({ l: q.x - R - 8, t: q.y - R - 8, r: q.x + R + 8, b: q.y + R + 8 });
    const up = sides[i] < 0;
    const nameY = up ? q.y - R - 10 : q.y + R + 17;
    const msY = up ? nameY - nameFont - 7 : nameY + msFont + 3;
    blocked.push({ l: q.x - 48, t: Math.min(nameY, msY) - msFont, r: q.x + 48, b: Math.max(nameY, msY) + 4 });
  });
  const cands = [
    { x: p.x - w / 2, y: p.y - R - 18 - h, side: false, below: false },
    { x: p.x - w / 2, y: p.y + R + 18, side: false, below: true },
    { x: p.x + R + 16, y: p.y - h / 2, side: true, below: false },
    { x: p.x - R - 16 - w, y: p.y - h / 2, side: true, below: false },
  ];
  for (const c of cands) {
    const x = clamp(c.x, 8, W - 8 - w);
    const box = { l: x, t: c.y, r: x + w, b: c.y + h };
    if (box.t < topLimit + 6 || box.b > dockTop - 6) continue;
    if (blocked.some(b => hits(b, box))) continue;
    return { ...c, x };
  }
  return null;
}

function refresh() {
  const total = totalMs();
  const idx = slowestIdx();
  const hot = ms[idx] >= BOTTLENECK_MS;
  const share = Math.round((ms[idx] / total) * 100);
  page.dataset.totalMs = String(total);
  page.dataset.slowest = NODES[idx].id;
  page.dataset.bottleneck = hot ? NODES[idx].id : 'none';
  page.dataset.requests = String(sent);
  page.dataset.completed = String(completed);
  page.dataset.inflight = String(requests.length);
  page.dataset.selected = NODES[selected].id;
  page.classList.toggle('is-hot', hot);

  culpritEl.textContent = hot
    ? `Slowest: ${NODES[idx].name}, ${ms[idx]} ms of ${total} ms (${share}%)`
    : `Healthy. Slowest hop: ${NODES[idx].name}, ${ms[idx]} ms of ${total} ms`;
  calloutText.textContent = compact ? `${ms[idx]} ms · ${share}%` : `${ms[idx]} ms · ${share}% of the request`;
  sentEl.textContent = String(sent);
  if (reduce) { displayTotal = total; }
  if (Math.round(displayTotal) !== shownTotal) { shownTotal = Math.round(displayTotal); totalEl.textContent = String(shownTotal); }

  buttons.forEach((button, i) => {
    button.setAttribute('aria-pressed', String(i === selected));
    button.dataset.heat = ms[i] >= BOTTLENECK_MS ? 'hot' : ms[i] >= 25 ? 'warm' : 'cool';
    button.querySelector('.ms')!.textContent = `${ms[i]} ms`;
  });
  const node = NODES[selected];
  inspName.textContent = node.name;
  inspDesc.textContent = node.desc;
  slider.value = String(ms[selected]);
  slider.style.setProperty('--p', `${((ms[selected] - 1) / (MAX_MS - 1)) * 100}%`);
  slider.setAttribute('aria-label', `${node.name} latency in milliseconds`);
  valueOut.textContent = `${ms[selected]} ms`;
  lessButton.setAttribute('aria-label', `Remove 10 ms from ${node.name}`);
  moreButton.setAttribute('aria-label', `Add 10 ms to ${node.name}`);
  lessButton.disabled = ms[selected] <= 1;
  moreButton.disabled = ms[selected] >= MAX_MS;
  resetButton.disabled = ms.every((v, i) => v === NODES[i].base);

  const h = hoverIdx();
  if (h >= 0) {
    tipName.textContent = NODES[h].name;
    tipMs.textContent = `${ms[h]} ms`;
    tipDesc.textContent = NODES[h].desc;
  }
  placeOverlays();
  if (reduce) draw();
}

function select(i: number) {
  selected = i;
  const button = buttons[i];
  if (list.scrollWidth > list.clientWidth) {
    list.scrollTo({ left: button.offsetLeft - (list.clientWidth - button.offsetWidth) / 2, behavior: reduce ? 'auto' : 'smooth' });
  }
  refresh();
}

function setMs(value: number) {
  ms[selected] = clamp(Math.round(value), 1, MAX_MS);
  refresh();
}

function send(demo = false) {
  if (requests.length >= 8) return;
  if (!demo) sent++;
  const snapshot = ms.slice();
  const cum = [0];
  snapshot.forEach(v => cum.push(cum[cum.length - 1] + v));
  if (reduce) {
    completed++;
    tracedTotal = cum[6];
    refresh();
    return;
  }
  requests.push({ t0: clock, ms: snapshot, cum, total: cum[6], next: 0, demo });
  refresh();
}

function posAt(r: Request, T: number) {
  const t = clamp(T, 0, r.total);
  let k = 0;
  while (k < 5 && t > r.cum[k + 1]) k++;
  const u = clamp((t - r.cum[k]) / r.ms[k], 0, 1);
  return { ...at(links[k], u), k };
}

function update(dt: number) {
  clock += dt;
  displayTotal += (totalMs() - displayTotal) * (1 - Math.exp(-dt * 9));
  if (Math.abs(displayTotal - totalMs()) < 0.5) displayTotal = totalMs();
  if (Math.round(displayTotal) !== shownTotal) { shownTotal = Math.round(displayTotal); totalEl.textContent = String(shownTotal); }
  lightX += (targetX - lightX) * (1 - Math.exp(-dt * 4));
  lightY += (targetY - lightY) * (1 - Math.exp(-dt * 4));
  for (let i = 0; i < pulse.length; i++) pulse[i] *= Math.exp(-dt * 2.4);

  if (!introDone && clock > 1.9) { introDone = true; placeOverlays(); }
  if (!demoFired && clock > 2.4) { demoFired = true; send(true); }

  let changed = false;
  for (let n = requests.length - 1; n >= 0; n--) {
    const r = requests[n];
    const T = ((clock - r.t0) * 1000) / SCALE;
    while (r.next < 6 && T >= r.cum[r.next + 1]) {
      pulse[r.next] = 1;
      ripples.push({ x: pts[r.next].x, y: pts[r.next].y, t0: clock, h: heatOf(r.ms[r.next]) });
      r.next++;
    }
    const head = posAt(r, T);
    const h = heatOf(r.ms[head.k]);
    if (h > 0.3 && T < r.total && embers.length < 160 && Math.random() < dt * 60 * h) {
      embers.push({ x: head.x + (Math.random() - 0.5) * 6, y: head.y + (Math.random() - 0.5) * 6, vx: (Math.random() - 0.5) * 36, vy: -10 - Math.random() * 26, t0: clock, life: 0.7 + Math.random() * 0.6, h });
    }
    if (T >= r.total + 4) {
      popups.push({ x: pts[5].x, y: pts[5].y, t0: clock, text: `200 OK · ${r.total} ms` });
      requests.splice(n, 1);
      completed++;
      changed = true;
    }
  }
  if (changed) refresh();
  for (let n = embers.length - 1; n >= 0; n--) if (clock - embers[n].t0 > embers[n].life) embers.splice(n, 1);
  for (let n = ripples.length - 1; n >= 0; n--) if (clock - ripples[n].t0 > 0.9) ripples.splice(n, 1);
  for (let n = popups.length - 1; n >= 0; n--) if (clock - popups[n].t0 > 2.2) popups.splice(n, 1);
}

function popupY(p: number) {
  const n = pts[5];
  const above = n.y - R - 32 - p * 10;
  const below = n.y + R + 30 + p * 10;
  const labelsBelow = sides[5] > 0;
  if (labelsBelow) return above > topLimit + 14 ? above : n.y + R + msFont + 52 + p * 10;
  return below;
}

function draw() {
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  if (!pts.length) return;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const introT = reduce ? 99 : clock - 0.15;
  const hov = hoverIdx();

  if (!reduce) {
    const g = ctx.createRadialGradient(lightX, lightY, 0, lightX, lightY, 260);
    g.addColorStop(0, 'rgba(255,140,60,0.09)');
    g.addColorStop(1, 'rgba(255,140,60,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  links.forEach((l, i) => {
    const p = ease(clamp((introT - i * 0.2) / 0.5, 0, 1));
    if (p <= 0) return;
    const h = heatOf(ms[i]);
    const c = heatRGB(h);
    ctx.setLineDash(p < 1 ? [l.len * p, l.len] : []);
    ctx.beginPath();
    ctx.moveTo(l.p0.x, l.p0.y);
    ctx.bezierCurveTo(l.c1.x, l.c1.y, l.c2.x, l.c2.y, l.p1.x, l.p1.y);
    if (h > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba(c, h * 0.11);
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.strokeStyle = reduce && completed ? rgba(c, 0.85) : rgba(c, 0.2 + h * 0.4);
    ctx.lineWidth = reduce && completed ? 2 : 1.2;
    ctx.stroke();
  });
  ctx.setLineDash([]);

  if (!reduce && introT > 1) {
    ctx.fillStyle = 'rgba(255,214,170,0.55)';
    links.forEach((l, i) => {
      const v = 3 / (ms[i] + 14);
      for (let k = 0; k < 3; k++) {
        const u = (clock * v + k / 3 + i * 0.17) % 1;
        const p = at(l, u);
        ctx.globalAlpha = Math.sin(u * Math.PI) * 0.55;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    ctx.globalAlpha = 1;
  }

  const small = W < 600 || H < 500;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(200,170,140,0.7)';
  const ap = ease(clamp(introT / 0.4, 0, 1));
  ctx.globalAlpha = ap;
  ctx.beginPath();
  ctx.arc(origin.x, origin.y, 3.5, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,214,170,0.8)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.font = `${small ? 8.5 : 10}px ${MONO}`;
  ctx.fillText('CLIENT', origin.x, origin.y + 18);
  ctx.globalAlpha = 1;

  pts.forEach((p, i) => {
    const a = ease(clamp((introT - i * 0.2 - 0.3) / 0.4, 0, 1));
    if (a <= 0) return;
    const h = heatOf(ms[i]);
    const c = heatRGB(h);
    const isSel = i === selected;
    const isHov = i === hov;
    const hot = ms[i] >= BOTTLENECK_MS;
    const beat = hot && !reduce ? 0.5 + 0.5 * Math.sin(clock * 3) : 0;
    const glow = 0.1 + h * 0.3 + pulse[i] * 0.4 + (isHov ? 0.14 : 0) + (isSel ? 0.06 : 0) + beat * 0.08;
    const gr = R * (4 + h * 1.5 + pulse[i] * 1.2);
    ctx.globalAlpha = a;
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, gr);
    g.addColorStop(0, rgba(c, glow));
    g.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = g;
    ctx.fillRect(p.x - gr, p.y - gr, gr * 2, gr * 2);

    ctx.beginPath();
    ctx.arc(p.x, p.y, R * (0.6 + 0.4 * a), 0, Math.PI * 2);
    ctx.fillStyle = '#130a06';
    ctx.fill();
    ctx.strokeStyle = rgba(c, 0.9);
    ctx.lineWidth = isHov ? 2.4 : 1.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x, p.y, R * (0.34 + pulse[i] * 0.12), 0, Math.PI * 2);
    ctx.fillStyle = rgba(c, 0.55 + pulse[i] * 0.45);
    ctx.fill();

    if (isSel) {
      ctx.setLineDash([3, 5]);
      ctx.lineDashOffset = reduce ? 0 : -clock * 9;
      ctx.beginPath();
      ctx.arc(p.x, p.y, R + 7, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,226,184,0.85)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineDashOffset = 0;
    }
    if (hot) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, R + 11 + beat * 5, 0, Math.PI * 2);
      ctx.strokeStyle = rgba(c, 0.25 - beat * 0.12);
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    const up = sides[i] < 0;
    const nameY = up ? p.y - R - 10 : p.y + R + 17;
    const msY = up ? nameY - nameFont - 7 : nameY + msFont + 3;
    ctx.fillStyle = 'rgba(214,184,152,0.9)';
    ctx.font = `${nameFont}px ${MONO}`;
    ctx.fillText(NODES[i].name.toUpperCase(), p.x, nameY);
    ctx.fillStyle = rgba(h > 0.3 ? c : [255, 228, 196], 1);
    ctx.font = `${msFont}px ${SERIF}`;
    ctx.fillText(`${ms[i]} ms`, p.x, msY);
    ctx.globalAlpha = 1;
  });

  ctx.globalCompositeOperation = 'lighter';
  ripples.forEach(r => {
    const p = (clock - r.t0) / 0.9;
    ctx.beginPath();
    ctx.arc(r.x, r.y, R + p * 40, 0, Math.PI * 2);
    ctx.strokeStyle = rgba(heatRGB(r.h), Math.pow(1 - p, 2) * 0.6);
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });
  embers.forEach(e => {
    const age = clock - e.t0;
    const p = age / e.life;
    ctx.globalAlpha = Math.pow(1 - p, 1.5) * 0.9;
    ctx.fillStyle = rgba(heatRGB(clamp(e.h + 0.1, 0, 1)), 1);
    ctx.beginPath();
    ctx.arc(e.x + e.vx * age, e.y + e.vy * age, 1.4, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;

  const tau = ((TRAIL_SECONDS * 1000) / SCALE) / SAMPLES;
  requests.forEach(r => {
    const T = ((clock - r.t0) * 1000) / SCALE;
    if (T > r.total + 0.5) {
      const fade = clamp(1 - (T - r.total) / 3, 0, 1);
      if (fade <= 0) return;
    }
    const head = posAt(r, T);
    const finished = T >= r.total;
    let prev = head;
    for (let j = 1; j <= SAMPLES; j++) {
      const t = T - j * tau;
      if (t < 0) break;
      const p = posAt(r, t);
      const f = 1 - j / SAMPLES;
      const c = heatRGB(heatOf(r.ms[p.k]));
      const fadeOut = finished ? clamp(1 - (T - r.total) / 3, 0, 1) : 1;
      ctx.strokeStyle = rgba(c, Math.pow(f, 1.5) * 0.2 * fadeOut);
      ctx.lineWidth = 10 * f + 2;
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.strokeStyle = rgba([255, 236, 210].map((v, n) => v * 0.4 + c[n] * 0.6), Math.pow(f, 1.3) * 0.95 * fadeOut);
      ctx.lineWidth = 3.4 * f + 0.4;
      ctx.stroke();
      prev = p;
    }
    if (!finished) {
      const h = heatOf(r.ms[head.k]);
      const c = heatRGB(h);
      const g = ctx.createRadialGradient(head.x, head.y, 0, head.x, head.y, 30);
      g.addColorStop(0, rgba(c, 0.8));
      g.addColorStop(1, rgba(c, 0));
      ctx.fillStyle = g;
      ctx.fillRect(head.x - 30, head.y - 30, 60, 60);
      ctx.fillStyle = 'rgba(255,246,232,1)';
      ctx.beginPath();
      ctx.arc(head.x, head.y, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  ctx.globalCompositeOperation = 'source-over';

  requests.forEach(r => {
    const T = ((clock - r.t0) * 1000) / SCALE;
    if (T >= r.total) return;
    const head = posAt(r, T);
    const c = heatRGB(heatOf(r.ms[head.k]));
    ctx.font = `${small ? 10 : 12}px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = rgba(c.map(v => v * 0.5 + 127), 1);
    const x = clamp(head.x + 12, 4, W - 60);
    ctx.fillText(`${Math.round(T)} ms`, x, head.y - 12);
  });

  ctx.textAlign = 'center';
  ctx.font = `${small ? 11 : 13}px ${MONO}`;
  popups.forEach(pop => {
    const p = (clock - pop.t0) / 2.2;
    ctx.globalAlpha = Math.sin(clamp(p * 1.6, 0, 1) * Math.PI * 0.5) * (1 - Math.pow(p, 3));
    ctx.fillStyle = '#ffd9a0';
    ctx.fillText(pop.text, clamp(pop.x, 60, W - 60), popupY(p));
  });
  if (reduce && completed) {
    ctx.fillStyle = '#ffd9a0';
    ctx.fillText(`200 OK · ${tracedTotal} ms`, clamp(pts[5].x, 60, W - 60), popupY(0));
  }
  ctx.globalAlpha = 1;
}

let previous = performance.now();
function frame(now: number) {
  const dt = Math.min(0.05, (now - previous) / 1000);
  previous = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

canvas.addEventListener('pointermove', event => {
  lastPointerType = event.pointerType;
  targetX = event.clientX;
  targetY = event.clientY;
  if (event.pointerType === 'touch') return;
  const i = nodeAt(event.clientX, event.clientY, R + 14);
  canvas.style.cursor = i >= 0 ? 'pointer' : 'default';
  if (i !== pointerIdx) { pointerIdx = i; refresh(); }
});
canvas.addEventListener('pointerleave', () => {
  if (pointerIdx !== -1) { pointerIdx = -1; refresh(); }
});
canvas.addEventListener('click', event => {
  const i = nodeAt(event.clientX, event.clientY, R + (lastPointerType === 'touch' ? 26 : 14));
  if (i < 0) return;
  select(i);
  if (lastPointerType === 'touch') {
    pointerIdx = i;
    refresh();
    clearTimeout(touchTimer);
    touchTimer = window.setTimeout(() => { pointerIdx = -1; refresh(); }, 2800);
  }
});

sendButton.addEventListener('click', () => send(false));
slider.addEventListener('input', () => setMs(Number(slider.value)));
lessButton.addEventListener('click', () => setMs(ms[selected] - 10));
moreButton.addEventListener('click', () => setMs(ms[selected] + 10));
resetButton.addEventListener('click', () => { NODES.forEach((n, i) => { ms[i] = n.base; }); refresh(); });
addEventListener('keydown', event => {
  if (event.key === 'Escape') { pointerIdx = -1; listIdx = -1; refresh(); }
});

let layoutQueued = false;
function queueLayout() {
  if (layoutQueued) return;
  layoutQueued = true;
  requestAnimationFrame(() => { layoutQueued = false; layout(); });
}
addEventListener('resize', queueLayout);
new ResizeObserver(queueLayout).observe(dock);
new ResizeObserver(queueLayout).observe(title);

targetX = lightX = innerWidth / 2;
targetY = lightY = innerHeight * 0.55;
displayTotal = reduce ? totalMs() : 0;
layout();
refresh();
if (reduce) {
  draw();
} else {
  requestAnimationFrame(frame);
}
if (document.fonts) document.fonts.ready.then(queueLayout);
setTimeout(() => { page.dataset.phase = 'ready'; queueLayout(); }, reduce ? 0 : 350);
