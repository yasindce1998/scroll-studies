import { COLORS, COLUMN_NAMES, LINKS, SLA_HOURS, STALE_AGE_HOURS, arrival, nodeById, nodeRows, type LinkDef } from './data';

const SAMPLES = 48;
const GATE_U = 0.58;
const LOOKUP_W = 3;
const MONO = 'ui-monospace, "SF Mono", "DejaVu Sans Mono", Menlo, Consolas, monospace';

export interface Band {
  id: string;
  link: LinkDef;
  color: string;
  xs: number[];
  top: number[];
  bot: number[];
  gate: { x: number; top: number; bot: number } | null;
}

export interface NodeBox {
  id: string;
  x: number;
  top: number;
  h: number;
  rejected: number;
  color: string;
}

export interface Layout {
  width: number;
  height: number;
  narrow: boolean;
  barW: number;
  nodes: Map<string, NodeBox>;
  bands: Band[];
  headers: { label: string; x: number }[];
}

interface Particle {
  band: Band;
  u: number;
  speed: number;
  lane: number;
  bad: boolean;
  fall: number;
}

export interface View {
  lit: Set<string>;
  litNodes: Set<string>;
  active: boolean;
  staleLinks: Set<string>;
  staleNodes: Set<string>;
  staleSource: string;
  intro: number;
  trace: number;
  animate: boolean;
}

function cubic(a: number, b: number, c: number, d: number, t: number) {
  const m = 1 - t;
  return m * m * m * a + 3 * m * m * t * b + 3 * m * t * t * c + t * t * t * d;
}

function rgba(hex: string, alpha: number) {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${Math.max(0, Math.min(1, alpha))})`;
}

function sample(band: Band, u: number) {
  const f = Math.min(1, Math.max(0, u)) * SAMPLES;
  const i = Math.min(SAMPLES - 1, Math.floor(f));
  const k = f - i;
  const lerp = (arr: number[]) => arr[i] + (arr[i + 1] - arr[i]) * k;
  return { x: lerp(band.xs), top: lerp(band.top), bot: lerp(band.bot) };
}

const columns: string[][] = [[], [], [], []];
for (const node of nodeById.values()) columns[node.col].push(node.id);

export function computeLayout(width: number, height: number, reserve: number): Layout {
  const narrow = width < 640;
  const padTop = narrow ? 26 : 34;
  const padBottom = narrow ? 18 : 8;
  const barW = narrow ? 8 : 12;
  const gap = narrow ? 14 : Math.max(22, Math.min(34, height * 0.045));
  const availH = height - padTop - padBottom;

  const heightRows = (id: string) => {
    const rows = nodeRows(id);
    return rows.rowsIn ?? rows.rowsOut;
  };
  let scale = Infinity;
  for (const column of columns) {
    const sum = column.reduce((total, id) => total + heightRows(id), 0);
    scale = Math.min(scale, (availH - (column.length - 1) * gap) / sum);
  }

  const left = 4;
  const lastX = width - reserve - barW - 4;
  const colX = [0, 1, 2, 3].map(i => left + (i * (lastX - left)) / 3);

  const nodes = new Map<string, NodeBox>();
  columns.forEach((column, col) => {
    const colH = column.reduce((total, id) => total + heightRows(id) * scale, 0) + (column.length - 1) * gap;
    let y = padTop + (availH - colH) / 2;
    for (const id of column) {
      const h = heightRows(id) * scale;
      nodes.set(id, { id, x: colX[col], top: y, h, rejected: nodeRows(id).dropped * scale, color: nodeById.get(id)!.color });
      y += h + gap;
    }
  });

  const outY = new Map<string, number>();
  const inY = new Map<string, number>();
  const slots = new Map<string, number>();
  for (const [id, box] of nodes) {
    outY.set(id, box.top);
    inY.set(id, box.top);
  }

  const bands: Band[] = LINKS.map(link => {
    const from = nodes.get(link.from)!;
    const to = nodes.get(link.to)!;
    const x0 = from.x + barW;
    const x1 = to.x;
    const xm = (x0 + x1) / 2;
    const y0 = outY.get(link.from)!;
    let w0: number;
    let w1: number;
    let yt: number;
    if (link.lookup) {
      w0 = LOOKUP_W;
      w1 = LOOKUP_W;
      outY.set(link.from, y0 + link.rows * scale);
      const slot = slots.get(link.to) ?? 0;
      slots.set(link.to, slot + 1);
      yt = to.top + 6 + slot * 9;
    } else {
      w0 = link.rows * scale;
      w1 = arrival(link) * scale;
      outY.set(link.from, y0 + w0);
      yt = inY.get(link.to)!;
      inY.set(link.to, yt + w1);
    }
    const xs: number[] = [];
    const top: number[] = [];
    const bot: number[] = [];
    for (let i = 0; i <= SAMPLES; i++) {
      const u = i / SAMPLES;
      xs.push(cubic(x0, xm, xm, x1, u));
      top.push(cubic(y0, y0, yt, yt, u));
      bot.push(cubic(y0 + w0, y0 + w0, yt + w1, yt + w1, u));
    }
    const band: Band = { id: link.id, link, color: nodeById.get(link.origin)!.color, xs, top, bot, gate: null };
    if (link.drop && link.drop.rows > 0 && !link.lookup) band.gate = sample(band, GATE_U);
    return band;
  });

  return { width, height, narrow, barW, nodes, bands, headers: COLUMN_NAMES.map((label, i) => ({ label, x: colX[i] })) };
}

export class Flow {
  layout: Layout | null = null;
  private ctx: CanvasRenderingContext2D;
  private particles: Particle[] = [];
  private emph = new Map<string, number>();
  private nodeEmph = new Map<string, number>();
  private time = 0;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
  }

  resize(width: number, height: number, reserve: number) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pixelWidth = Math.round(width * dpr);
    const pixelHeight = Math.round(height * dpr);
    if (this.canvas.width !== pixelWidth) this.canvas.width = pixelWidth;
    if (this.canvas.height !== pixelHeight) this.canvas.height = pixelHeight;
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.layout = computeLayout(width, height, reserve);
    this.particles = [];
    for (const band of this.layout.bands) {
      if (band.link.lookup) continue;
      const count = Math.min(24, Math.max(3, Math.round(band.link.rows / 2200)));
      for (let i = 0; i < count; i++) this.particles.push(this.spawn(band, false));
      if (band.gate) {
        const bad = Math.max(1, Math.min(4, Math.round(band.link.drop!.rows / 400)));
        for (let i = 0; i < bad; i++) this.particles.push(this.spawn(band, true));
      }
    }
  }

  private spawn(band: Band, bad: boolean): Particle {
    return {
      band,
      u: bad ? Math.random() * GATE_U : Math.random(),
      speed: 0.11 + Math.random() * 0.07,
      lane: 0.12 + Math.random() * 0.76,
      bad,
      fall: 0,
    };
  }

  update(dt: number, view: View) {
    const layout = this.layout;
    if (!layout) return;
    this.time += dt;
    const rate = view.animate ? 1 - Math.exp(-dt * 9) : 1;
    for (const band of layout.bands) {
      const mid = band.xs[SAMPLES / 2] / layout.width;
      const lit = view.lit.has(band.id) && mid >= 1 - view.trace - 0.0001;
      const target = view.active ? (lit ? 1 : 0) : 0.5;
      const value = this.emph.get(band.id) ?? 0.5;
      this.emph.set(band.id, value + (target - value) * rate);
    }
    for (const id of layout.nodes.keys()) {
      const target = view.active ? (view.litNodes.has(id) ? 1 : 0.25) : 1;
      const value = this.nodeEmph.get(id) ?? 1;
      this.nodeEmph.set(id, value + (target - value) * rate);
    }
    if (!view.animate) return;
    for (const particle of this.particles) {
      particle.u += particle.speed * dt;
      if (particle.bad) {
        if (particle.u >= GATE_U) {
          particle.u = GATE_U;
          particle.fall += dt * 34;
          if (particle.fall > 26) {
            particle.u = Math.random() * 0.3;
            particle.fall = 0;
          }
        }
      } else if (particle.u >= 1) {
        particle.u -= 1;
      }
    }
  }

  draw(view: View) {
    const layout = this.layout;
    if (!layout) return;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, layout.width, layout.height);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, layout.width * Math.min(1, view.intro) + 1, layout.height);
    ctx.clip();
    for (const band of layout.bands) this.drawBand(band, view);
    for (const particle of this.particles) this.drawParticle(particle, view);
    for (const band of layout.bands) this.drawGate(band, view);
    ctx.restore();

    for (const node of layout.nodes.values()) this.drawNode(node, view);
    this.drawHeaders(view);
  }

  private drawHeaders(view: View) {
    const layout = this.layout!;
    const ctx = this.ctx;
    ctx.font = `600 ${layout.narrow ? 9 : 10}px ${MONO}`;
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = rgba(COLORS.paper, 0.4 * view.intro);
    layout.headers.forEach((header, i) => {
      const right = layout.narrow && i === 3;
      ctx.textAlign = right ? 'right' : 'left';
      ctx.fillText(header.label.toUpperCase(), right ? header.x + layout.barW : header.x, 10);
    });
    ctx.textAlign = 'left';
  }

  private drawBand(band: Band, view: View) {
    const ctx = this.ctx;
    const e = this.emph.get(band.id) ?? 0.5;
    const stale = view.staleLinks.has(band.id);
    const color = stale ? COLORS.alert : band.color;
    const alpha = (view.active ? 0.05 + e * 0.46 : 0.26) * (0.35 + 0.65 * view.intro);

    if (band.link.lookup) {
      ctx.save();
      ctx.setLineDash([3, 5]);
      ctx.lineDashOffset = -this.time * (view.animate ? 14 : 0);
      ctx.strokeStyle = rgba(COLORS.slate, 0.25 + e * 0.6);
      ctx.lineWidth = LOOKUP_W - 1;
      ctx.beginPath();
      band.xs.forEach((x, i) => {
        const y = (band.top[i] + band.bot[i]) / 2;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.restore();
      return;
    }

    const gradient = ctx.createLinearGradient(band.xs[0], 0, band.xs[SAMPLES], 0);
    gradient.addColorStop(0, rgba(color, alpha * 1.15));
    gradient.addColorStop(1, rgba(color, alpha * 0.75));
    ctx.fillStyle = gradient;
    ctx.beginPath();
    band.xs.forEach((x, i) => (i === 0 ? ctx.moveTo(x, band.top[i]) : ctx.lineTo(x, band.top[i])));
    for (let i = SAMPLES; i >= 0; i--) ctx.lineTo(band.xs[i], band.bot[i]);
    ctx.closePath();
    ctx.fill();

    if (view.active && e > 0.6) {
      ctx.strokeStyle = rgba(color, 0.55 * e);
      ctx.lineWidth = 1;
      ctx.beginPath();
      band.xs.forEach((x, i) => (i === 0 ? ctx.moveTo(x, band.top[i]) : ctx.lineTo(x, band.top[i])));
      ctx.stroke();
      ctx.beginPath();
      band.xs.forEach((x, i) => (i === 0 ? ctx.moveTo(x, band.bot[i]) : ctx.lineTo(x, band.bot[i])));
      ctx.stroke();
    }
  }

  private drawGate(band: Band, view: View) {
    const gate = band.gate;
    if (!gate) return;
    const layout = this.layout!;
    const ctx = this.ctx;
    const e = this.emph.get(band.id) ?? 0.5;
    const stale = view.staleLinks.has(band.id);
    const strength = view.active ? 0.25 + e * 0.7 : 0.55;
    ctx.strokeStyle = rgba(stale ? COLORS.alert : COLORS.paper, strength * view.intro);
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(gate.x - 3, gate.top - 3);
    ctx.lineTo(gate.x, gate.top - 3);
    ctx.lineTo(gate.x, gate.bot + 3);
    ctx.lineTo(gate.x - 3, gate.bot + 3);
    ctx.stroke();

    if (layout.narrow || !band.link.drop) return;
    const shown = view.active ? Math.max(0, (e - 0.55) / 0.45) : 0;
    if (shown <= 0.02) return;
    const text = `\u2212${band.link.drop.rows.toLocaleString('en-US')}`;
    ctx.font = `600 10px ${MONO}`;
    const w = ctx.measureText(text).width + 10;
    const x = gate.x + 6;
    const y = gate.bot + 8;
    ctx.fillStyle = rgba('#070d1c', 0.82 * shown);
    ctx.beginPath();
    ctx.roundRect(x, y, w, 16, 4);
    ctx.fill();
    ctx.fillStyle = rgba(COLORS.alert, shown);
    ctx.fillText(text, x + 5, y + 11.5);
  }

  private drawParticle(particle: Particle, view: View) {
    const band = particle.band;
    const e = this.emph.get(band.id) ?? 0.5;
    const stale = view.staleLinks.has(band.id);
    const pos = sample(band, particle.u);
    let x = pos.x;
    let y = pos.top + (pos.bot - pos.top) * particle.lane;
    let alpha = (view.active ? 0.15 + e * 0.8 : 0.6) * (0.3 + 0.7 * view.intro);
    let color = stale ? COLORS.alert : band.color;
    if (particle.bad) {
      const gate = band.gate!;
      x = gate.x;
      y = gate.top + (gate.bot - gate.top) * particle.lane + particle.fall;
      alpha *= Math.max(0, 1 - particle.fall / 26);
      color = COLORS.alert;
    }
    const ctx = this.ctx;
    ctx.fillStyle = rgba(color, alpha * 0.28);
    ctx.beginPath();
    ctx.arc(x, y, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgba(stale || particle.bad ? '#ffd2c4' : '#f4fffb', alpha);
    ctx.beginPath();
    ctx.arc(x, y, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawNode(node: NodeBox, view: View) {
    const layout = this.layout!;
    const ctx = this.ctx;
    const e = this.nodeEmph.get(node.id) ?? 1;
    const isSource = view.staleSource === node.id;
    const suspect = view.staleNodes.has(node.id);
    const alpha = (0.3 + 0.7 * e) * (0.2 + 0.8 * view.intro);
    const w = layout.barW;
    const body = node.h - node.rejected;
    const tint = suspect ? COLORS.alert : node.color;

    ctx.fillStyle = rgba(tint, alpha);
    ctx.beginPath();
    ctx.roundRect(node.x, node.top, w, Math.max(2, body), 2);
    ctx.fill();
    if (node.rejected > 0.5) {
      ctx.fillStyle = rgba(COLORS.alert, alpha * 0.8);
      ctx.fillRect(node.x, node.top + body + 1, w, Math.max(1, node.rejected - 1));
    }

    if (isSource) {
      const pulse = view.animate ? 0.5 + 0.5 * Math.sin(this.time * 3) : 1;
      ctx.strokeStyle = rgba(COLORS.alert, 0.5 + 0.5 * pulse);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(node.x - 4, node.top - 4, w + 8, node.h + 8, 4);
      ctx.stroke();
    }

    const def = nodeById.get(node.id)!;
    const right = layout.narrow && def.col === 3;
    ctx.font = `${suspect ? 600 : 500} ${layout.narrow ? 9 : 11}px ${MONO}`;
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = right ? 'right' : 'left';
    ctx.fillStyle = rgba(suspect ? COLORS.alert : COLORS.paper, (0.3 + 0.65 * e) * (0.2 + 0.8 * view.intro));
    const below = layout.narrow && def.col === 3;
    ctx.fillText(def.label, right ? node.x + w : node.x, below ? node.top + node.h + 12 : node.top - (layout.narrow ? 5 : 9));
    if (isSource && !layout.narrow) {
      ctx.fillStyle = rgba(COLORS.alert, 0.95);
      ctx.fillText(`${STALE_AGE_HOURS} h old \u00b7 SLA ${SLA_HOURS} h`, node.x + w + 14, node.top + node.h / 2 + 4);
    }
    ctx.textAlign = 'left';
  }

  hitNode(x: number, y: number) {
    if (!this.layout) return null;
    for (const node of this.layout.nodes.values()) {
      if (x >= node.x - 5 && x <= node.x + this.layout.barW + 5 && y >= node.top - 2 && y <= node.top + node.h + 2) return node.id;
    }
    return null;
  }

  hitBand(x: number, y: number) {
    if (!this.layout) return null;
    let best: { id: string; d: number } | null = null;
    for (const band of this.layout.bands) {
      if (band.link.lookup) continue;
      for (let i = 0; i < SAMPLES; i++) {
        const x0 = band.xs[i];
        const x1 = band.xs[i + 1];
        if (x < x0 || x > x1) continue;
        const k = (x - x0) / (x1 - x0 || 1);
        const top = band.top[i] + (band.top[i + 1] - band.top[i]) * k;
        const bot = band.bot[i] + (band.bot[i + 1] - band.bot[i]) * k;
        if (y >= top - 2 && y <= bot + 2) {
          const d = Math.abs(y - (top + bot) / 2);
          if (!best || d < best.d) best = { id: band.id, d };
        }
      }
    }
    return best?.id ?? null;
  }

  bandPoint(id: string) {
    const band = this.layout?.bands.find(item => item.id === id);
    if (!band) return null;
    const pos = sample(band, 0.3);
    return { x: pos.x, y: (pos.top + pos.bot) / 2 };
  }

  nodePoint(id: string) {
    const node = this.layout?.nodes.get(id);
    if (!node) return null;
    return { x: node.x + this.layout!.barW / 2, y: node.top + node.h / 2 };
  }
}
