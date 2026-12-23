export const GLYPHS = '0123456789abcdefABCDEF#$%&*+<>/\\|=~?!@^';
export const HEX = '0123456789abcdef';

const mix = (a: number, b: number, c: number) => {
  let x = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35) ^ Math.imul(c + 0x165667b1, 0x27d4eb2f);
  x ^= x >>> 15;
  x = Math.imul(x, 0x2c1b3c6d);
  x ^= x >>> 12;
  return x >>> 0;
};

export const glyph = (seed: number, i: number, bucket: number, pool = GLYPHS) => pool[mix(seed, i, bucket) % pool.length];
export const hexGlyph = (seed: number, i: number, bucket: number) => glyph(seed, i, bucket, HEX);

export type FieldState = 'cipher' | 'decoding' | 'clear';

/** Text that is ciphertext until decoded, one character at a time, left to right. */
export class Field {
  private start: number | null = null;
  private readonly offsets: number[];
  private readonly total: number;
  private readonly base: string;

  constructor(
    readonly text: string,
    private readonly seed: number,
    private readonly pool = GLYPHS,
    span = 1.05,
    maxStep = 0.02,
    jitter = 0.2,
  ) {
    const step = Math.min(maxStep, span / Math.max(text.length, 1));
    this.offsets = Array.from(text, (_, i) => i * step + ((mix(seed, i, 77) % 1000) / 1000) * jitter);
    this.total = Math.max(0, ...this.offsets) + 0.08;
    this.base = Array.from(text, (c, i) => (c === ' ' ? ' ' : glyph(seed, i, 0, pool))).join('');
  }

  begin(at: number, instant = false) {
    if (this.start === null) this.start = instant ? at - this.total : at;
  }

  reset() {
    this.start = null;
  }

  get begun() {
    return this.start !== null;
  }

  progress(clock: number) {
    if (this.start === null) return 0;
    return Math.min(1, Math.max(0, (clock - this.start) / this.total));
  }

  state(clock: number): FieldState {
    if (this.start === null || clock < this.start) return 'cipher';
    return clock >= this.start + this.total ? 'clear' : 'decoding';
  }

  value(clock: number): string {
    const state = this.state(clock);
    if (state === 'clear') return this.text;
    let out = '';
    if (state === 'cipher') {
      const bucket = Math.floor(clock * 7);
      for (let i = 0; i < this.text.length; i++) {
        if (this.text[i] === ' ') out += ' ';
        else out += mix(this.seed, i, bucket + 9000) % 100 < 9 ? glyph(this.seed, i, bucket, this.pool) : this.base[i];
      }
      return out;
    }
    const bucket = Math.floor(clock * 30);
    const age = clock - (this.start ?? 0);
    for (let i = 0; i < this.text.length; i++) {
      if (this.text[i] === ' ') out += ' ';
      else out += age >= this.offsets[i] ? this.text[i] : glyph(this.seed, i, bucket, this.pool);
    }
    return out;
  }
}
