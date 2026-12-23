import './style.css';

const page = document.querySelector<HTMLElement>('.page')!;
const stack = document.querySelector<HTMLElement>('#stack')!;
const layers = Array.from(stack.querySelectorAll<HTMLElement>('.layer'));
const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('.legend button'));
const slider = document.querySelector<HTMLInputElement>('#spread')!;
const toggle = document.querySelector<HTMLButtonElement>('#toggle')!;
const detail = document.querySelector<HTMLElement>('#detail')!;

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const REST = 0.62;
const notes = [
  'The base: a near-black surface and a faint grid. Everything else sits on top of it.',
  'Seven boxes and their sizes. Layout decides where things go before anything is drawn.',
  'Cards, panels and the sidebar: the filled shapes that group related content.',
  'Charts, icons and the avatar. Pictures that carry data, with no words attached.',
  'Every label, number and nav item. Type sets hierarchy more than colour does.',
  'The parts you can operate: a segmented control, a button, a switch and a link.',
  'Focus ring, ripple, tooltip and cursor. The feedback that says it heard you.',
];

let spread = reduce ? REST : 0;
let target = REST;
let pinned = -1;
let hovered = -1;
let px = 0;
let py = 0;
let tx = 0;
let ty = 0;
let lastMove = -1e9;
let time = 0;

layers.forEach((layer, index) => {
  layer.style.setProperty('--k', String(index - 3));
  layer.style.setProperty('--i', String(index));
});

function fit() {
  const w = innerWidth;
  const h = innerHeight;
  const narrow = w <= 760;
  const scale = narrow ? Math.min(w * 0.92 / 760, h * 0.42 / 770) : Math.min(w * 0.5 / 760, h * 0.78 / 790);
  stack.style.setProperty('--s', scale.toFixed(3));
  const rig = stack.parentElement!;
  rig.style.top = narrow ? '47%' : '51%';
  rig.style.left = narrow ? '50%' : '53%';
}

function paint() {
  stack.style.setProperty('--sp', spread.toFixed(3));
  stack.dataset.spread = spread.toFixed(2);
  stack.style.setProperty('--rx', `${(-ty * 7).toFixed(2)}deg`);
  stack.style.setProperty('--rz', `${(tx * 12).toFixed(2)}deg`);
  stack.dataset.tiltX = tx.toFixed(1);
  slider.value = String(Math.round(spread * 100));
  toggle.textContent = target < 0.15 ? 'Explode' : 'Collapse';
}

function activate() {
  const active = hovered >= 0 ? hovered : pinned;
  page.dataset.active = String(active);
  layers.forEach((layer, index) => {
    layer.dataset.state = active < 0 ? '' : index === active ? 'on' : 'dim';
  });
  buttons.forEach((button, index) => button.setAttribute('aria-pressed', String(index === active)));
  detail.textContent = active < 0 ? 'Pick a layer to see what lives there.' : notes[active];
}

buttons.forEach((button, index) => {
  button.setAttribute('aria-pressed', 'false');
  button.addEventListener('click', () => {
    pinned = pinned === index ? -1 : index;
    if (pinned >= 0 && target < 0.3) set(REST);
    activate();
  });
  button.addEventListener('pointerenter', () => { hovered = index; activate(); });
  button.addEventListener('pointerleave', () => { hovered = -1; activate(); });
  button.addEventListener('focus', () => { hovered = index; activate(); });
  button.addEventListener('blur', () => { hovered = -1; activate(); });
});

function set(value: number) {
  target = Math.min(1, Math.max(0, value));
  if (reduce) { spread = target; paint(); }
}

slider.addEventListener('input', () => set(Number(slider.value) / 100));
toggle.addEventListener('click', () => set(target < 0.15 ? REST : 0));
addEventListener('wheel', event => set(target + event.deltaY * 0.0014), { passive: true });
addEventListener('keydown', event => {
  if (event.key === 'Escape') { pinned = -1; activate(); }
});

addEventListener('pointermove', event => {
  px = (event.clientX / innerWidth) * 2 - 1;
  py = (event.clientY / innerHeight) * 2 - 1;
  lastMove = performance.now();
});
addEventListener('resize', fit);

let previous = performance.now();
function frame(now: number) {
  const dt = Math.min(0.05, (now - previous) / 1000);
  previous = now;
  time += dt;
  if (!reduce) {
    spread += (target - spread) * (1 - Math.exp(-dt * 3.2));
    const idle = now - lastMove > 1800;
    const gx = idle ? Math.sin(time * 0.45) * 0.55 : px;
    const gy = idle ? Math.cos(time * 0.33) * 0.4 : py;
    tx += (gx - tx) * (1 - Math.exp(-dt * 3));
    ty += (gy - ty) * (1 - Math.exp(-dt * 3));
  }
  paint();
  requestAnimationFrame(frame);
}

fit();
activate();
paint();
requestAnimationFrame(frame);
setTimeout(() => {
  page.dataset.phase = 'ready';
  if (!reduce) target = REST;
}, reduce ? 0 : 350);
