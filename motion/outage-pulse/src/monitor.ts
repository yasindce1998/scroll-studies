type Rgb = readonly [number, number, number];

const SIGNAL: Rgb = [255, 74, 61];
const PAPER: Rgb = [226, 232, 230];
const MINT: Rgb = [79, 227, 193];
const SWEEP = 170;
const BEAT = 72 / 60;
const GAP = 18;

function gauss(x: number, mu: number, sigma: number) {
  const d = (x - mu) / sigma;
  return Math.exp(-0.5 * d * d);
}

export function beat(phase: number) {
  return 0.14 * gauss(phase, 0.16, 0.03)
    - 0.16 * gauss(phase, 0.36, 0.01)
    + gauss(phase, 0.385, 0.0095)
    - 0.24 * gauss(phase, 0.41, 0.01)
    + 0.3 * gauss(phase, 0.63, 0.06);
}

function rgba(color: Rgb, alpha: number) {
  return `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${alpha.toFixed(3)})`;
}

function colorFor(level: number): Rgb {
  if (level < 0.02) return SIGNAL;
  if (level > 0.97) return MINT;
  return PAPER;
}

export class Monitor {
  private ctx: CanvasRenderingContext2D;
  private trail: CanvasRenderingContext2D;
  private trailCanvas = document.createElement('canvas');
  private width = 0;
  private height = 0;
  private dpr = 1;
  private cols = 0;
  private wave = new Float32Array(0);
  private level = new Float32Array(0);
  private head = 0;
  private carry = 0;
  private phase = 0;
  private current: number;
  private target = 1;
  private ping = 0;

  constructor(private canvas: HTMLCanvasElement, private reduce: boolean) {
    this.ctx = canvas.getContext('2d')!;
    this.trail = this.trailCanvas.getContext('2d')!;
    this.current = 1;
  }

  get pulse() {
    return this.current;
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.width = rect.width;
    this.height = rect.height;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(rect.width * this.dpr);
    const h = Math.round(rect.height * this.dpr);
    if (this.canvas.width !== w) this.canvas.width = w;
    if (this.canvas.height !== h) this.canvas.height = h;
    if (this.trailCanvas.width !== w || this.trailCanvas.height !== h) {
      this.trailCanvas.width = w;
      this.trailCanvas.height = h;
    } else {
      this.trail.setTransform(1, 0, 0, 1, 0, 0);
      this.trail.clearRect(0, 0, w, h);
    }
    this.cols = Math.max(GAP * 2, Math.round(rect.width));
    this.wave = new Float32Array(this.cols);
    this.level = new Float32Array(this.cols);
    this.redraw();
  }

  setTarget(value: number) {
    this.target = Math.min(1, Math.max(0, value));
    if (this.reduce) {
      this.current = this.target;
      this.redraw();
    }
  }

  kick() {
    if (!this.reduce) this.ping = 1;
  }

  step(dt: number) {
    const rate = this.target < this.current ? 6 : 2.4;
    this.current += (this.target - this.current) * (1 - Math.exp(-dt * rate));
    if (Math.abs(this.target - this.current) < 0.0005) this.current = this.target;
    this.ping = Math.max(0, this.ping - dt * 1.4);
    this.carry += dt * SWEEP;
    const n = Math.floor(this.carry);
    this.carry -= n;
    const from = this.head;
    this.fill(n, true);
    this.draw(dt, from, n);
  }

  redraw() {
    this.phase = 0;
    this.head = this.cols - 1;
    this.fill(this.cols, false);
    this.trail.clearRect(0, 0, this.trailCanvas.width, this.trailCanvas.height);
    this.draw(0, 0, 0);
  }

  private fill(count: number, noisy: boolean) {
    for (let i = 0; i < count; i++) {
      this.phase = (this.phase + BEAT / SWEEP) % 1;
      this.head = (this.head + 1) % this.cols;
      const noise = noisy && this.current > 0 ? (Math.random() - 0.5) * 0.02 : 0;
      this.wave[this.head] = beat(this.phase) * this.current + noise;
      this.level[this.head] = this.current;
    }
  }

  private yOf(x: number, mid: number, amp: number) {
    return mid - this.wave[x] * amp;
  }

  private draw(dt: number, from: number, written: number) {
    const { ctx, trail, cols, width: w, height: h, dpr } = this;
    const mid = h * 0.58;
    const amp = h * 0.26;
    const gap = this.reduce ? 0 : GAP;

    if (dt === 0) {
      this.trail.setTransform(1, 0, 0, 1, 0, 0);
      trail.clearRect(0, 0, this.trailCanvas.width, this.trailCanvas.height);
    } else {
      trail.setTransform(1, 0, 0, 1, 0, 0);
      trail.globalCompositeOperation = 'destination-out';
      trail.fillStyle = `rgba(0, 0, 0, ${(1 - Math.exp(-dt * 5)).toFixed(3)})`;
      trail.fillRect(0, 0, this.trailCanvas.width, this.trailCanvas.height);
      trail.globalCompositeOperation = 'source-over';
      trail.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (written > 0) {
        trail.lineJoin = 'round';
        trail.lineWidth = 1.6;
        trail.strokeStyle = rgba(colorFor(this.level[from]), 0.55);
        trail.beginPath();
        for (let k = 0; k <= written; k++) {
          const x = (from + k) % cols;
          const y = this.yOf(x, mid, amp);
          if (k === 0 || x === 0) trail.moveTo(x, y);
          else trail.lineTo(x, y);
        }
        trail.stroke();
      }
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.drawImage(this.trailCanvas, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.setLineDash([2, 6]);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, mid + 0.5);
    ctx.lineTo(w, mid + 0.5);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    let run: number[] = [];
    let color: Rgb | null = null;
    const flush = () => {
      if (run.length >= 4 && color) {
        ctx.beginPath();
        ctx.moveTo(run[0], run[1]);
        for (let i = 2; i < run.length; i += 2) ctx.lineTo(run[i], run[i + 1]);
        ctx.strokeStyle = rgba(color, 0.16);
        ctx.lineWidth = 6;
        ctx.stroke();
        ctx.strokeStyle = rgba(color, 0.95);
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
      run = [];
    };
    for (let x = 0; x < cols; x++) {
      const distance = (x - this.head + cols) % cols;
      if (distance >= 1 && distance <= gap) {
        flush();
        color = null;
        continue;
      }
      const next = colorFor(this.level[x]);
      if (next !== color) {
        const lx = run[run.length - 2];
        const ly = run[run.length - 1];
        flush();
        color = next;
        if (lx !== undefined) run.push(lx, ly);
      }
      run.push(x, this.yOf(x, mid, amp));
    }
    flush();

    if (!this.reduce) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(this.head + 0.5, 0);
      ctx.lineTo(this.head + 0.5, h);
      ctx.stroke();
    }

    const headY = this.yOf(this.head, mid, amp);
    const headColor = colorFor(this.level[this.head]);
    ctx.shadowColor = rgba(headColor, 0.9);
    ctx.shadowBlur = 16;
    ctx.fillStyle = rgba(headColor, 1);
    ctx.beginPath();
    ctx.arc(this.head, headY, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    if (this.ping > 0) {
      ctx.strokeStyle = rgba(MINT, this.ping * 0.8);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(this.head, headY, 4 + (1 - this.ping) * 28, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}
