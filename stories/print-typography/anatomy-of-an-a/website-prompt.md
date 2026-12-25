# The Anatomy of an A — Website rebuild prompt

**Scroll / Studies · Vol. 05.03 · Print & Typography**

Rebuild this finished editorial site in an empty directory. Starting with two diagonals, discover why drawing type means drawing the space around it, too.

## Scroll direction

Desktop: a pinned four-plate scene begins at the top of the scroll rail. Each quarter introduces a new plate; the final portion of each interval crossfades to its successor. Scrolling upward reverses the sequence. At widths below 960 px, heights below 680 px, or with reduced motion, the same illustrated steps open in normal document flow. The interactive activity works in both layouts.

1. **Mark the proportions** — Cap height and baseline stay fixed while the weight changes.
2. **Draw the skeleton** — Two diagonals and a crossbar set the proportions of this particular A.
3. **Add the stroke** — As the strokes grow, the counter between the diagonals shrinks.
4. **Set a line** — Spacing is easiest to judge in a sequence, not with a single centered glyph.

## Interactive activity: Change weight and spacing

Compare three glyph weights, then adjust the live specimen. The controls expose Light, Regular, Heavy. Keep the accompanying text readout in sync with the illustration.

## Rebuild and verify

1. Use `python3 tools/rebuild.py stories/print-typography/anatomy-of-an-a/website-prompt.md ./rebuilds/anatomy-of-an-a` from the collection root, or create the files from the fenced blocks below. Copy the text exactly; decode `base64` blocks into raw bytes. Every block carries a SHA-256. No runtime asset download is required.
2. In the extracted directory, use Node.js 22+ and npm. Run `npm ci`, `npm run lint`, and `npm run build`. Run `npm run preview` for manual use.
3. Run `npx playwright install chromium` if required, then `npm test`. `PORT=4174 npm test` selects another port. The test suite checks layout down to 320 px, narrow and reduced-motion alternatives, keyboard operation, and forward/reverse scroll. Chromium compares the three included Linux baselines.
4. Optional: `npx playwright install firefox webkit`, then `BROWSER=firefox npm test` and `BROWSER=webkit npm test` for behavior and layout without the Chromium screenshots. On supported Linux distributions use `npx playwright install-deps firefox webkit` if libraries are unavailable.

## Source and reference files

## File: `src/audio.tsx`
SHA-256: `bb9ffcbf2ba4a28d770de4e01836684d46a1e8faf40d123c17397c570e96344f`

```tsx
import { useEffect, useRef, useState } from 'react';

type AudioDefinition = { kind: 'beat' | 'synth' | 'comp'; voices: string[] };

function note(ctx: AudioContext, bus: GainNode, time: number, duration: number, pitch: number, amplitude: number,
              wave: OscillatorType = 'sine', cutoff?: number, endPitch?: number) {
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(pitch, time);
  if (endPitch) osc.frequency.exponentialRampToValueAtTime(endPitch, time + duration * .6);
  env.gain.setValueAtTime(.0001, time);
  env.gain.exponentialRampToValueAtTime(amplitude, time + .018);
  env.gain.exponentialRampToValueAtTime(.0001, time + duration);
  osc.connect(env);
  if (cutoff) {
    const filter = ctx.createBiquadFilter();
    filter.frequency.value = cutoff;
    env.connect(filter).connect(bus);
  } else env.connect(bus);
  osc.start(time);
  osc.stop(time + duration + .02);
}

function schedule(ctx: AudioContext, kind: AudioDefinition['kind'], index: number) {
  const now = ctx.currentTime + .06;
  const master = ctx.createGain();
  master.gain.value = .55;
  master.connect(ctx.destination);
  const layers = Array.from({ length: kind === 'beat' ? 3 : 1 }, () => {
    const bus = ctx.createGain(); bus.connect(master); return bus;
  });
  if (kind === 'beat') {
    const bar = 4 * .5;
    const roots = [110, 98, 87.31, 98];
    for (let m = 0; m < 8; m++) {
      const start = now + m * bar;
      const root = roots[m % 4];
      for (const beat of [0, 1.5, 2, 3.5]) note(ctx, layers[0], start + beat * .5, .23, 130, .45, 'sine', undefined, 44);
      for (const beat of [1, 3]) note(ctx, layers[0], start + beat * .5, .11, 186, .15, 'square', 2400, 63);
      for (let j = 0; j < 8; j++) note(ctx, layers[0], start + j * .25, .07, j % 2 ? 1760 : 2200, .022, 'square', 5900);
      for (const beat of [0, .75, 2]) note(ctx, layers[1], start + beat * .5, .32, root / 2, .34, 'triangle');
      [2, 3, 4, 3].forEach((ratio, j) => note(ctx, layers[2], start + j * .5 + .12, .23, root * ratio, .09, 'triangle'));
    }
    return { layers, duration: 16.15 };
  }
  if (kind === 'synth') {
    [110, 130.81, 164.81, 196, 164.81, 130.81].forEach((pitch, i) =>
      note(ctx, layers[0], now + i * .47, index === 2 ? .13 : .43, pitch, .18, 'sawtooth', index ? 480 : 7800));
    return { layers, duration: 3.15 };
  }
  const takeA = [264, 300, 332, 293, 263, 220];
  const takeB = [261, 297, 330, 287, 255, 212];
  const phrase = index === 0 ? takeA : index === 1 ? takeB : [...takeB.slice(0, 3), ...takeA.slice(3)];
  phrase.forEach((pitch, mark) => {
    // A voice-like synthesized phrase: three formant bands, no microphone or pre-recorded sample.
    for (const [harmonic, level] of [[1, .13], [2, .045], [3, .022], [5, .015]]) {
      note(ctx, layers[0], now + mark * .4, mark === 5 ? .7 : .33, pitch * harmonic, level, 'sine', undefined, pitch * harmonic * .997);
    }
  });
  return { layers, duration: 2.95 };
}

export function AudioDesk({ definition, index }: { definition: AudioDefinition | null; index: number }) {
  const [state, setState] = useState<'Ready' | 'Playing' | 'Stopped' | 'Unavailable'>('Ready');
  const [muted, setMuted] = useState<string[]>([]);
  const [solo, setSolo] = useState('');
  const active = useRef<{ ctx: AudioContext; layers: GainNode[]; timer: number } | null>(null);
  function stop() {
    const current = active.current;
    if (!current) return;
    active.current = null;
    window.clearTimeout(current.timer);
    void current.ctx.close();
  }
  useEffect(() => () => stop(), []);
  function setMix(layers: GainNode[], ctx: AudioContext) {
    definition?.voices.forEach((voice, i) => {
      if (layers[i]) layers[i].gain.setTargetAtTime((solo ? voice === solo : !muted.includes(voice)) ? 1 : 0, ctx.currentTime, .015);
    });
  }
  useEffect(() => {
    if (active.current) setMix(active.current.layers, active.current.ctx);
  }, [muted, solo]);
  // New chart selections never start sound. Stop stale playback when the selection changes.
  useEffect(() => { stop(); setState('Ready'); }, [index]);
  if (!definition) return null;
  async function play() {
    stop();
    let ctx: AudioContext | undefined;
    try {
      ctx = new AudioContext();
      const playing = { ctx, layers: [] as GainNode[], timer: 0 };
      active.current = playing;
      await ctx.resume();
      if (active.current !== playing) return;
      const { layers, duration } = schedule(ctx, definition!.kind, index);
      setMix(layers, ctx);
      playing.layers = layers;
      playing.timer = window.setTimeout(() => { stop(); setState('Stopped'); }, duration * 1000);
      setState('Playing');
    } catch {
      if (ctx && active.current?.ctx === ctx) stop();
      if (!ctx || ctx.state !== 'closed') setState('Unavailable');
    }
  }
  return <div className="tool audio">
    <button type="button" onClick={() => state === 'Playing' ? (stop(), setState('Stopped')) : void play()}>
      {state === 'Playing' ? 'Stop audio' : 'Play audio'}
    </button>
    <p role="status">Audio: {state}</p>
    {definition.kind === 'beat' && <>
      <fieldset><legend>Mute tracks</legend><div className="choices">{definition.voices.map(voice => <label key={voice}>
        <input type="checkbox" checked={muted.includes(voice)} onChange={() => setMuted(muted.includes(voice) ? muted.filter(item => item !== voice) : [...muted, voice])} />
        <span>{voice}</span>
      </label>)}</div></fieldset>
      <label>Solo track <select value={solo} onChange={event => setSolo(event.target.value)}>
        <option value="">None</option>{definition.voices.map(voice => <option key={voice}>{voice}</option>)}
      </select></label>
    </>}
  </div>;
}
```

## File: `src/lab.tsx`
SHA-256: `73234dae4d89febe60ccab35c352e1c5d99b7fe9c4a6501abeaa1031b88f5cbe`

```tsx
import { useState } from 'react';

type Dial = { label: string; min: number; max: number; step: number; start: number; unit: string };
type LabDefinition = { kind: 'exposure' | 'runoff' | 'beam' | 'shrink' | 'basket' | 'bias' | 'type'; dials: Dial[] };

function calculate(kind: LabDefinition['kind'], values: number[]) {
  const [a, b, c] = values;
  switch (kind) {
    case 'exposure': {
      const relative = (8 / a) ** 2 * (125 / b) * (c / 100);
      const stops = Math.log2(relative);
      return `${stops >= 0 ? '+' : ''}${stops.toFixed(2)} stops of displayed brightness versus f/8, 1/125 s, ISO 100. Light at the sensor: ${((8 / a) ** 2 * 125 / b).toFixed(2)}× baseline (ISO does not change how much light arrives).`;
    }
    case 'runoff': {
      const paved = a / 100;
      return `${Math.round(b * 100 * (paved * .9 + (1 - paved) * .2)).toLocaleString('en-US')} L of modeled runoff from a 100 m² block. The model assumes runoff coefficients of 0.90 for paving and 0.20 for planting.`;
    }
    case 'beam': return `Left: ${(b * (1 - a / 100)).toFixed(1)} kN · Right: ${(b * a / 100).toFixed(1)} kN. Static reactions for a simply supported beam; self-weight omitted.`;
    case 'shrink': return `${(a * (1 - b / 100)).toFixed(1)} cm after firing in this model. Use a test bar for your clay body and firing schedule.`;
    case 'basket': {
      const old = a * 1.535 + b * 3.188 + c * 1.363;
      const recent = a * 4.146 + b * 4.101 + c * 1.912;
      return `Dec 2019: $${old.toFixed(2)} · Dec 2024: $${recent.toFixed(2)} · Difference: +$${(recent - old).toFixed(2)}. Eggs contributed $${(a * 2.611).toFixed(2)} to that difference.`;
    }
    case 'bias': return `${a}° from warp · ${(Math.sin(a * Math.PI / 90) ** 2 * 100).toFixed(0)}% of the model’s maximum shear response. This is a directional illustration, not a measured stretch percentage.`;
    case 'type': return `${a} units of stroke · ${b} units of tracking. The letterform stays the same height while the stem and spacing change.`;
  }
}

export function Lab({ definition }: { definition: LabDefinition | null }) {
  const [values, setValues] = useState(() => definition?.dials.map(dial => dial.start) ?? []);
  if (!definition) return null;
  const [a, b] = values;
  return <div className="tool sliders">
    {definition.dials.map((dial, index) => <label key={dial.label}>
      <span>{dial.label}: <strong>{dial.unit === '1/' ? `1/${values[index]} s` : `${values[index]}${dial.unit}`}</strong></span>
      <input aria-label={dial.label} type="range" min={dial.min} max={dial.max} step={dial.step} value={values[index]}
        onChange={event => setValues(values.map((value, i) => i === index ? event.target.valueAsNumber : value))} />
    </label>)}
    {definition.kind === 'bias' && <svg viewBox="0 0 320 125" aria-hidden="true">
      <path d="M35 62H285M160 5V120" stroke="currentColor" strokeDasharray="4 6" opacity=".35" />
      <g transform={`rotate(${a} 160 62)`}>
        <rect x="101" y="42" width="118" height="40" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M114 62H205L195 55M205 62L195 69" fill="none" stroke="currentColor" strokeWidth="2" />
      </g></svg>}
    {definition.kind === 'type' && <svg viewBox="0 0 420 148" aria-hidden="true">
      {[0, 1, 2].map(i => <path key={i} transform={`translate(${35 + i * (106 + b)} 0)`}
        d="M0 117L40 30L80 117M16 83H64" fill="none" stroke="currentColor" strokeWidth={a} strokeLinejoin="bevel" />)}
      <path d="M12 124H410" stroke="currentColor" strokeDasharray="4 6" opacity=".35" /></svg>}
    {definition.kind === 'beam' && <svg viewBox="0 0 320 80" aria-hidden="true">
      <path d="M23 42H297M23 44L13 62H33ZM297 44L287 62H307Z" fill="none" stroke="currentColor" strokeWidth="3" />
      <path transform={`translate(${23 + 274 * a / 100} 0)`} d="M0 8V35M-5 28L0 35L5 28" fill="none" stroke="currentColor" strokeWidth="3" /></svg>}
    <output aria-live="polite">{calculate(definition.kind, values)}</output>
  </div>;
}
```

## File: `src/main.tsx`
SHA-256: `8bd9242b68c9bc24dc8ec8244640d82bb0478a10c073c85ebc84a3cdede09cc0`

```tsx
import { useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { content } from './content';
import { AudioDesk } from './audio';
import { Lab } from './lab';
import './style.css';

type View = { title: string; note: string; art: string };

function Illustration({ art }: { art: string }) {
  return <svg className="illustration" viewBox="0 0 720 440" width="720" height="440"
    aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: art }} />;
}

function ScrollStory() {
  const rail = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);

  useLayoutEffect(() => {
    const motion = matchMedia('(min-width: 960px) and (min-height: 680px) and (prefers-reduced-motion: no-preference)');
    let pending = 0;
    function update() {
      pending = 0;
      if (!motion.matches || !rail.current || !stage.current) return;
      const rect = rail.current.getBoundingClientRect();
      const distance = rect.height - stage.current.offsetHeight;
      setProgress(distance > 0 ? Math.min(1, Math.max(0, -rect.top / distance)) : 0);
    }
    function schedule() {
      if (!pending) pending = requestAnimationFrame(update);
    }
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    window.addEventListener('pageshow', schedule);
    motion.addEventListener('change', schedule);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('pageshow', schedule);
      motion.removeEventListener('change', schedule);
      cancelAnimationFrame(pending);
    };
  }, []);

  const index = Math.min(3, Math.floor(progress * 4));
  const current = content.frames[index];
  const fraction = Math.min(1, progress * 4 - index);
  const next = content.frames[index + 1];
  const mix = next ? Math.max(0, (fraction - .79) / .21) : 0;
  return <section id="story" aria-labelledby="story-title">
    <div className="shell divider">
      <p className="eyebrow">01 / The sequence</p>
      <h2 id="story-title">{content.visual}</h2>
      <a href="#field-notes">Read the illustrated steps ↓</a>
    </div>
    <div className="rail" ref={rail}>
      <div className="stage" ref={stage} aria-hidden="true" data-progress={progress.toFixed(4)} data-frame={index}>
        <div className="shell stage-layout">
          <div className="scene-copy">
            <p className="eyebrow">Plate 0{index + 1} / 04</p>
            <p className="scene-title">{current.title}</p>
            <p>{current.note}</p>
            <div className="meter"><i style={{ width: `${progress * 100}%` }} /></div>
          </div>
          <div className="scene-art">
            <Illustration art={current.art} />
            {next && mix > 0 && <div className="overprint" style={{ opacity: mix }}><Illustration art={next.art} /></div>}
          </div>
        </div>
      </div>
    </div>
    <details id="field-notes" className="shell notes">
      <summary>Illustrated field notes <span>04 plates</span></summary>
      <ol>{content.frames.map((frame: View) => <li key={frame.title}>
        <Illustration art={frame.art} /><h3>{frame.title}</h3><p>{frame.note}</p>
      </li>)}</ol>
    </details>
  </section>;
}

function Demo() {
  const [index, setIndex] = useState(0);
  const current = content.options[index];
  return <section id="demo" className="demo" aria-labelledby="demo-title">
    <div className="shell demo-layout">
      <div><p className="eyebrow">02 / Try it</p><h2 id="demo-title">{content.demoTitle}</h2><p>{content.demoIntro}</p></div>
      <div className="console">
        <fieldset><legend>{content.control}</legend><div className="choices">
          {content.options.map((option: View, optionIndex: number) => <label key={option.title}>
            <input name="comparison" type="radio" checked={index === optionIndex} onChange={() => setIndex(optionIndex)} />
            <span>{option.title}</span>
          </label>)}
        </div></fieldset>
        <Illustration art={current.art} />
        <p className="readout" aria-live="polite"><strong>{current.title}</strong><br />{current.note}</p>
        <Lab definition={content.lab} />
        <AudioDesk definition={content.audio} index={index} />
      </div>
    </div>
  </section>;
}

function Sources() {
  const table = content.table;
  return <section id="notes" className="shell sources" aria-labelledby="notes-title">
    <p className="eyebrow">03 / Behind the plates</p><h2 id="notes-title">Notes &amp; sources</h2>
    {content.method && <p>{content.method}</p>}
    {table && <table><caption>{table.caption}</caption><thead><tr>
      {table.headings.map((heading: string) => <th scope="col" key={heading}>{heading}</th>)}
    </tr></thead><tbody>{table.rows.map(([label, ...cells]: string[]) => <tr key={label}>
      <th scope="row">{label}</th>{cells.map((value, index) => <td key={index}>{value}</td>)}
    </tr>)}</tbody></table>}
    <ul>{content.sources.map(([label, url]: string[]) => <li key={url}><a href={url}>{label}</a></li>)}</ul>
  </section>;
}

function Story() {
  useLayoutEffect(() => {
    const details = document.querySelector<HTMLDetailsElement>('#field-notes');
    const motion = matchMedia('(max-width: 959px), (max-height: 679px), (prefers-reduced-motion: reduce)');
    const sync = () => { if (details && (motion.matches || location.hash === '#field-notes')) details.open = true; };
    sync();
    motion.addEventListener('change', sync);
    window.addEventListener('hashchange', sync);
    return () => {
      motion.removeEventListener('change', sync);
      window.removeEventListener('hashchange', sync);
    };
  }, []);
  return <div className={`edition ${content.layout}`}>
    <a href="#main" className="skip">Skip to content</a>
    <header className="shell masthead"><a href="#top" className="brand">SCROLL / STUDIES</a><nav aria-label="Primary">
      <a href="#story">Story</a><a href="#demo">Try it</a><a href="#notes">Sources</a>
    </nav></header>
    <main id="main" tabIndex={-1}>
      <section id="top" className="shell hero" aria-labelledby="title">
        <div className="hero-copy"><p className="eyebrow">Vol. {content.volume} / {content.category}</p>
          <h1 id="title">{content.title}</h1><p className="deck">{content.deck}</p>
          <a className="start" href="#story">Start the story <span aria-hidden="true">↘</span></a>
        </div>
        <figure><Illustration art={content.cover} /><figcaption><span>FIG. {content.issue}</span><span>{content.visual}</span></figcaption></figure>
      </section>
      <ScrollStory /><Demo /><Sources />
    </main>
    <footer className="shell colophon"><span>Scroll / Studies — Vol. {content.volume}.{content.issue}</span><a href="#top">Back to top ↑</a></footer>
  </div>;
}

createRoot(document.getElementById('root')!).render(<Story />);
```

## File: `src/style.css`
SHA-256: `b46b4d8399c8ac6270bc7ab08fa8d5c375e8d43872c1775a605f46e4f8d22acc`

```css
* { box-sizing: border-box; }
html { background: var(--paper); color: var(--ink); }
body { margin: 0; font-family: Arial, Helvetica, sans-serif; font-size: 1rem; line-height: 1.55; }
figure, h1, h2, h3, p { margin: 0; }
button, input { font: inherit; }
a { color: inherit; text-underline-offset: .2em; }
:focus-visible { outline: 3px solid currentColor; outline-offset: 4px; }
section, details { scroll-margin-top: 1rem; }
.shell { width: min(1352px, calc(100% - 2 * clamp(1rem, 4vw, 4rem))); margin-inline: auto; }
.skip { position: fixed; top: 1rem; left: 1rem; z-index: 5; background: var(--paper); padding: .6rem 1rem; transform: translateY(-250%); }
.skip:focus { transform: none; }
.masthead, .colophon, figcaption { display: flex; justify-content: space-between; align-items: center; gap: .4rem 1rem; flex-wrap: wrap; }
.masthead { padding-block: 1rem; border-bottom: 1px solid var(--rule); }
.brand { text-decoration: none; font: bold .85rem monospace; letter-spacing: .12em; }
nav { display: flex; gap: .25rem 1rem; flex-wrap: wrap; font-size: .91rem; }
nav a { padding-block: .35rem; text-decoration: none; }
nav a:hover, nav a:focus-visible { text-decoration: underline; }
.hero { padding-block: clamp(2.5rem, 8vh, 7rem); min-height: min(780px, 86svh); display: grid; gap: clamp(1.5rem, 4.5vw, 5rem); grid-template-columns: minmax(0, .87fr) minmax(0, 1.13fr); align-items: center; }
.hero h1 { font: var(--weight) clamp(3.3rem, 7.8vw, 8.4rem)/.92 var(--display); letter-spacing: -.063em; overflow-wrap: anywhere; text-wrap: balance; margin-block: .45rem .26em; }
.deck { font-size: clamp(1rem, 1.5vw, 1.38rem); max-width: 36ch; text-wrap: pretty; }
.eyebrow, figcaption, .colophon { font: bold .75rem/1.5 monospace; letter-spacing: .1em; text-transform: uppercase; }
.eyebrow { color: var(--accent); }
.start { display: inline-block; margin-top: 1.6rem; padding: .65rem .9rem; background: var(--ink); color: var(--paper); text-decoration: none; font-weight: bold; border: 1px solid var(--ink); }
.start:hover { background: color-mix(in srgb, var(--ink) 86%, var(--paper)); border-color: color-mix(in srgb, var(--ink) 86%, var(--paper)); }
.illustration { display: block; width: 100%; height: auto; }
figcaption { border-top: 1px solid var(--rule); margin-top: .8rem; padding-top: .5rem; }
.feature .hero { grid-template-columns: minmax(0, 1.12fr) minmax(0, .88fr); }
.feature .hero figure { grid-row: 1; grid-column: 1; }
.feature .hero-copy { grid-row: 1; grid-column: 2; }
.poster .hero { display: block; position: relative; min-height: 0; padding-block: clamp(1.75rem, 4.5vh, 3.5rem) clamp(2rem, 4.5vh, 3rem); }
.poster .hero-copy { display: grid; grid-template-columns: minmax(0, 1.7fr) minmax(0, .7fr); column-gap: 1.5rem; align-items: end; }
.poster .hero-copy .eyebrow { grid-column: 1 / -1; }
.poster .hero-copy h1 { grid-column: 1; grid-row: 2 / span 2; margin-bottom: .4rem; }
.poster .hero-copy .start { justify-self: start; margin-block: .75rem .5rem; }
.poster .hero figure { width: min(100%, 840px); margin: 1.5rem auto 0; }
.poster .hero figure .illustration { max-height: 48svh; background: var(--mat); border: 1px solid color-mix(in srgb, var(--ink) 12%, transparent); }
.divider { padding-block: 1.3rem 2.25rem; border-top: 1px solid var(--rule); }
h2 { font: var(--weight) clamp(2.1rem, 5vw, 5rem)/1 var(--display); letter-spacing: -.04em; overflow-wrap: anywhere; text-wrap: balance; margin-block: .3em; }
.rail { height: 370svh; }
.stage { height: 100svh; position: sticky; top: 0; background: var(--mat); color: var(--light); display: grid; align-items: center; }
.stage-layout { display: grid; grid-template-columns: minmax(0, .64fr) minmax(0, 1.36fr); align-items: center; gap: clamp(1rem, 3vw, 3rem); }
.stage .eyebrow { color: inherit; }
.scene-title { font: var(--weight) clamp(2.25rem, 4.6vw, 5.25rem)/1 var(--display); letter-spacing: -.045em; margin-block: .25em; overflow-wrap: anywhere; text-wrap: balance; }
.scene-copy p:last-of-type { max-width: 35ch; text-wrap: pretty; }
.scene-art { position: relative; }
.overprint { position: absolute; inset: 0; }
.meter { position: relative; margin-top: 1.5rem; max-width: 18rem; height: 4px; background: color-mix(in srgb, currentColor 32%, transparent); }
.meter::after { content: ""; position: absolute; inset: 0; pointer-events: none; background: repeating-linear-gradient(to right, transparent 0 calc(25% - 2px), var(--mat) calc(25% - 2px) 25%); }
.meter i { display: block; height: 100%; background: currentColor; }
.notes { padding-block: 1.4rem; }
summary { cursor: pointer; font-weight: bold; }
summary:hover { color: var(--accent); }
summary span { margin-left: .55rem; font: .8rem monospace; }
.notes ol { padding-left: 1.4rem; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1.5rem; }
.notes h3 { margin-top: .4rem; }
.demo { background: var(--wash); padding-block: clamp(2rem, 6vw, 6rem); }
.demo-layout { display: grid; grid-template-columns: minmax(0, .65fr) minmax(0, 1.35fr); gap: clamp(1rem, 4vw, 4rem); }
.console { border: 1px solid var(--rule); background: var(--paper); padding: clamp(.65rem, 2vw, 1.5rem); min-width: 0; }
fieldset { margin: 0 0 .85rem; padding: 0; min-inline-size: 0; border: 0; }
legend { font-weight: bold; margin-bottom: .4rem; }
.choices { display: flex; flex-wrap: wrap; gap: .4rem; }
.choices label { display: flex; align-items: center; gap: .35rem; border: 1px solid var(--rule); cursor: pointer; padding: .35rem .55rem; min-height: 44px; max-width: 100%; }
.choices label:hover { border-color: var(--ink); }
.choices input { margin: 0; flex: none; accent-color: var(--accent); }
.choices label:has(:checked) { background: var(--wash); border-color: var(--ink); }
.choices span, .readout, .sources p, td, th { overflow-wrap: anywhere; }
.readout { margin-top: .7rem; }
.tool { border-top: 1px solid var(--rule); margin-top: 1rem; padding-top: .75rem; }
.tool button { min-height: 44px; background: var(--ink); color: var(--paper); padding: .5rem .8rem; border: 1px solid var(--ink); cursor: pointer; }
.tool button:hover { background: color-mix(in srgb, var(--ink) 86%, var(--paper)); border-color: color-mix(in srgb, var(--ink) 86%, var(--paper)); }
.tool button:focus-visible, .start:focus-visible { outline-color: var(--ink); }
.tool p, .tool fieldset { margin-top: .6rem; }
.sliders { display: grid; gap: .7rem; }
.sliders label { display: grid; gap: .2rem; }
.sliders input { width: min(100%, 25rem); accent-color: var(--accent); }
.sources { padding-block: clamp(2rem, 7vw, 6rem); }
.sources p { max-width: 72ch; text-wrap: pretty; }
.sources ul { padding-left: 1.2rem; }
table { width: min(100%, 48rem); border-collapse: collapse; margin-block: 1rem; }
caption { text-align: left; font-weight: bold; margin-bottom: .5rem; }
th, td { text-align: left; border-bottom: 1px solid var(--rule); padding: .35rem .35rem .35rem 0; font-size: clamp(.76rem, 2vw, .96rem); vertical-align: top; }
.colophon { border-top: 1px solid var(--rule); padding-block: 1rem; }
@media (prefers-reduced-motion: no-preference) {
  .start, .tool button, .choices label, summary, nav a { transition: background-color .18s ease, border-color .18s ease, color .18s ease; }
}
@media (max-width: 959px), (max-height: 679px), (prefers-reduced-motion: reduce) {
  .rail { display: none; }
}
@media (max-width: 719px) {
  .hero, .feature .hero, .poster .hero-copy, .demo-layout, .notes ol { display: grid; grid-template-columns: minmax(0, 1fr); }
  .hero { min-height: 0; }
  .feature .hero figure, .feature .hero-copy, .poster .hero-copy h1 { grid-area: auto; }
  .poster .hero figure .illustration { max-height: none; }
  .hero h1 { font-size: clamp(2.6rem, 11.7vw, 5.3rem); }
  .choices { display: grid; grid-template-columns: minmax(0, 1fr); gap: .45rem; }
}
:root {
  --paper: #e5eeec;
  --ink: #233844;
  --accent: #7b4520;
  --wash: #cadbda;
  --mat: #233844;
  --light: #fff2dc;
  --rule: color-mix(in srgb, var(--ink) 28%, transparent);
  --display: Arial, Helvetica, sans-serif;
  --weight: 750;
}
```

## File: `tests/story.spec.mjs`
SHA-256: `32d552818daaf5464462b3475860e7e1e0b878ecd0e3390895edf505c266bc7b`

```javascript
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const { frames, options } = JSON.parse(readFileSync(new URL('./behavior.json', import.meta.url), 'utf8'));
const settle = page => page.evaluate(async () => {
  await document.fonts.ready;
  for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
});

async function seek(page, progress) {
  await page.locator('.rail').evaluate((rail, p) => {
    const rect = rail.getBoundingClientRect();
    scrollTo(0, rect.top + scrollY + p * (rect.height - rail.firstElementChild.offsetHeight));
  }, progress);
  await expect.poll(async () => Math.abs(Number(await page.locator('.stage').getAttribute('data-progress')) - progress)).toBeLessThan(.002);
  await settle(page);
}

async function bounds(page) {
  const problems = await page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const errors = [];
    if (document.documentElement.scrollWidth > width + 1) errors.push('document overflow');
    for (const item of document.querySelectorAll('a:not(.skip),button,input,select,summary,h1,h2,h3,legend,th,td')) {
      if (!item.getClientRects().length) continue;
      const box = item.getBoundingClientRect();
      if (box.left < -1 || box.right > width + 1 || (item.clientWidth > 0 && item.scrollWidth > item.clientWidth + 1)) errors.push(item.textContent || item.tagName);
    }
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const element = node.parentElement;
      if (!node.textContent.trim() || !element?.getClientRects().length || element.closest('svg,script,style,.skip') || getComputedStyle(element).visibility !== 'visible') continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const rect of range.getClientRects()) if (rect.left < -1 || rect.right > width + 1) errors.push(node.textContent.slice(0, 80));
    }
    return errors;
  });
  expect(problems).toEqual([]);
}

test('six viewports, reduced motion, navigation and local assets', async ({ page }) => {
  const errors = [];
  const external = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => { if (!request.url().startsWith('http://127.0.0.1:')) external.push(request.url()); });
  for (const [width, height] of [[320,568],[390,844],[768,1024],[844,390],[960,680],[1440,900]]) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.locator('h1')).toBeVisible();
    if (width >= 960 && height >= 680) {
      await expect(page.locator('.stage')).toBeVisible();
      await seek(page, .62);
    } else {
      await expect(page.locator('.stage')).toBeHidden();
      await expect(page.locator('#field-notes li').last()).toBeVisible();
    }
    await bounds(page);
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('.stage')).toBeHidden();
  await expect(page.getByRole('heading', { name: frames.at(-1), exact: true })).toBeVisible();
  await page.goto('/');
  const skip = page.getByRole('link', { name: 'Skip to content' });
  await expect(skip).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(skip).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#main$/);
  await page.getByRole('navigation').getByRole('link', { name: 'Try it' }).click();
  await expect(page.locator('#demo-title')).toBeInViewport();
  expect(errors).toEqual([]);
  expect(external).toEqual([]);
});

test('forward and reverse scroll and desktop baselines', async ({ page, browserName }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await settle(page);
  if (browserName === 'chromium') await expect(page).toHaveScreenshot('1440x900-hero.png', { maxDiffPixelRatio: .002 });
  for (const [p, index] of [[.12,0],[.37,1],[.62,2],[.88,3],[.37,1],[.12,0]]) {
    await seek(page, p);
    await expect(page.locator('.stage')).toHaveAttribute('data-frame', String(index));
    await expect(page.locator('.scene-title')).toHaveText(frames[index]);
    await bounds(page);
  }
  await seek(page, .62);
  if (browserName === 'chromium') await expect(page).toHaveScreenshot('1440x900-scene.png', { maxDiffPixelRatio: .002 });
});

test('mobile comparison updates artwork and readout with the keyboard', async ({ page, browserName }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#demo');
  const art = page.locator('.console > .illustration');
  const original = await art.innerHTML();
  const choices = page.getByRole('radio');
  await expect(choices).toHaveCount(options.length);
  await choices.first().focus();
  await page.keyboard.press('ArrowRight');
  await expect(choices.nth(1)).toBeChecked();
  await expect(page.locator('.readout strong')).toHaveText(options[1]);
  expect(await art.innerHTML()).not.toBe(original);
  await choices.nth(1).blur();
  await page.locator('#demo').evaluate(section => section.scrollIntoView());
  await settle(page);
  if (browserName === 'chromium') await expect(page).toHaveScreenshot('390x844-demo.png', { maxDiffPixelRatio: .002 });
  for (let index = options.length - 1; index >= 0; index--) {
    await choices.nth(index).check();
    await expect(page.locator('.readout strong')).toHaveText(options[index]);
  }
  if (await page.getByRole('slider').count()) {
    const output = page.locator('output');
    const previous = await output.textContent();
    await page.getByRole('slider').first().press('End');
    await expect(output).not.toHaveText(previous);
  }
  const play = page.getByRole('button', { name: 'Play audio' });
  if (await play.count()) {
    await expect(page.getByRole('status')).toHaveText('Audio: Ready');
    await play.click();
    await expect(page.getByRole('status')).toHaveText('Audio: Playing');
    const mute = page.getByRole('checkbox').first();
    if (await mute.count()) {
      await mute.check();
      await expect(mute).toBeChecked();
      await page.getByRole('combobox', { name: 'Solo track' }).selectOption({ index: 2 });
    }
    await page.getByRole('button', { name: 'Stop audio' }).click();
    await expect(page.getByRole('status')).toHaveText('Audio: Stopped');
  }
  await page.setViewportSize({ width: 320, height: 568 });
  await bounds(page);
});
```

## File: `src/content.ts`
SHA-256: `afeab98f8ce59b13ed331a5117236445d006fdcd1c78b4397fd7d981330b28fd`

```typescript
type View = { title: string; note: string; art: string };
type StoryContent = {
  title: string; deck: string; layout: string; visual: string; cover: string; frames: View[];
  demoTitle: string; demoIntro: string; control: string; options: View[]; sources: string[][];
  method: string; category: string; volume: string; issue: string;
  audio: Parameters<typeof import('./audio').AudioDesk>[0]['definition'];
  lab: Parameters<typeof import('./lab').Lab>[0]['definition'];
  table: { caption: string; headings: string[]; rows: string[][] } | null;
};
export const content: StoryContent = {
  "title": "The Anatomy of an A",
  "deck": "Starting with two diagonals, discover why drawing type means drawing the space around it, too.",
  "layout": "split",
  "visual": "A letter from three strokes",
  "cover": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#233844\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M60 28L60 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M92 28L92 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M124 28L124 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M156 28L156 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M188 28L188 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 28L220 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M252 28L252 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M284 28L284 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M316 28L316 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M348 28L348 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 28L380 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M412 28L412 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M444 28L444 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M476 28L476 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M508 28L508 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 28L540 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M604 28L604 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M636 28L636 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M668 28L668 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 60L692 60\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 92L692 92\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 124L692 124\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 156L692 156\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 188L692 188\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 220L692 220\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 252L692 252\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 284L692 284\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 316L692 316\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 348L692 348\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 380L692 380\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 412L692 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M111 342L609 342\" fill=\"none\" stroke=\"#99aeb6\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 6\"/><path d=\"M111 98L609 98\" fill=\"none\" stroke=\"#99aeb6\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 6\"/><path d=\"M224 342L358 98L492 342M277 254H442\" fill=\"none\" stroke=\"#f1c874\" stroke-width=\"53\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"224\" cy=\"342\" r=\"6\" fill=\"#ffedcb\" stroke=\"#254455\" stroke-width=\"2\"/><circle cx=\"358\" cy=\"98\" r=\"6\" fill=\"#ffedcb\" stroke=\"#254455\" stroke-width=\"2\"/><circle cx=\"492\" cy=\"342\" r=\"6\" fill=\"#ffedcb\" stroke=\"#254455\" stroke-width=\"2\"/><circle cx=\"277\" cy=\"254\" r=\"6\" fill=\"#ffedcb\" stroke=\"#254455\" stroke-width=\"2\"/><circle cx=\"442\" cy=\"254\" r=\"6\" fill=\"#ffedcb\" stroke=\"#254455\" stroke-width=\"2\"/><text x=\"111\" y=\"381\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"start\">BASELINE</text><text x=\"611\" y=\"79\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"end\">CAP HEIGHT</text></g>",
  "frames": [
    {
      "title": "Mark the proportions",
      "note": "Cap height and baseline stay fixed while the weight changes.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#233844\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M60 28L60 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M92 28L92 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M124 28L124 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M156 28L156 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M188 28L188 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 28L220 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M252 28L252 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M284 28L284 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M316 28L316 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M348 28L348 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 28L380 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M412 28L412 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M444 28L444 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M476 28L476 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M508 28L508 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 28L540 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M604 28L604 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M636 28L636 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M668 28L668 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 60L692 60\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 92L692 92\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 124L692 124\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 156L692 156\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 188L692 188\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 220L692 220\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 252L692 252\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 284L692 284\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 316L692 316\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 348L692 348\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 380L692 380\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 412L692 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M111 342L609 342\" fill=\"none\" stroke=\"#99aeb6\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 6\"/><path d=\"M111 98L609 98\" fill=\"none\" stroke=\"#99aeb6\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 6\"/><path d=\"M224 342L358 98L492 342M277 254H442\" fill=\"none\" stroke=\"#f1c874\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"224\" cy=\"342\" r=\"6\" fill=\"#ffedcb\" stroke=\"#254455\" stroke-width=\"2\"/><circle cx=\"358\" cy=\"98\" r=\"6\" fill=\"#ffedcb\" stroke=\"#254455\" stroke-width=\"2\"/><circle cx=\"492\" cy=\"342\" r=\"6\" fill=\"#ffedcb\" stroke=\"#254455\" stroke-width=\"2\"/><circle cx=\"277\" cy=\"254\" r=\"6\" fill=\"#ffedcb\" stroke=\"#254455\" stroke-width=\"2\"/><circle cx=\"442\" cy=\"254\" r=\"6\" fill=\"#ffedcb\" stroke=\"#254455\" stroke-width=\"2\"/><text x=\"111\" y=\"381\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"start\">BASELINE</text><text x=\"611\" y=\"79\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"end\">CAP HEIGHT</text></g>"
    },
    {
      "title": "Draw the skeleton",
      "note": "Two diagonals and a crossbar set the proportions of this particular A.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#233844\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M60 28L60 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M92 28L92 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M124 28L124 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M156 28L156 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M188 28L188 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 28L220 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M252 28L252 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M284 28L284 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M316 28L316 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M348 28L348 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 28L380 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M412 28L412 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M444 28L444 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M476 28L476 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M508 28L508 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 28L540 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M604 28L604 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M636 28L636 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M668 28L668 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 60L692 60\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 92L692 92\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 124L692 124\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 156L692 156\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 188L692 188\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 220L692 220\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 252L692 252\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 284L692 284\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 316L692 316\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 348L692 348\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 380L692 380\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 412L692 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M111 342L609 342\" fill=\"none\" stroke=\"#99aeb6\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 6\"/><path d=\"M111 98L609 98\" fill=\"none\" stroke=\"#99aeb6\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 6\"/><path d=\"M224 342L358 98L492 342M277 254H442\" fill=\"none\" stroke=\"#f1c874\" stroke-width=\"15\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"224\" cy=\"342\" r=\"6\" fill=\"#ffedcb\" stroke=\"#254455\" stroke-width=\"2\"/><circle cx=\"358\" cy=\"98\" r=\"6\" fill=\"#ffedcb\" stroke=\"#254455\" stroke-width=\"2\"/><circle cx=\"492\" cy=\"342\" r=\"6\" fill=\"#ffedcb\" stroke=\"#254455\" stroke-width=\"2\"/><circle cx=\"277\" cy=\"254\" r=\"6\" fill=\"#ffedcb\" stroke=\"#254455\" stroke-width=\"2\"/><circle cx=\"442\" cy=\"254\" r=\"6\" fill=\"#ffedcb\" stroke=\"#254455\" stroke-width=\"2\"/><text x=\"111\" y=\"381\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"start\">BASELINE</text><text x=\"611\" y=\"79\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"end\">CAP HEIGHT</text></g>"
    },
    {
      "title": "Add the stroke",
      "note": "As the strokes grow, the counter between the diagonals shrinks.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#233844\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M60 28L60 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M92 28L92 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M124 28L124 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M156 28L156 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M188 28L188 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 28L220 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M252 28L252 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M284 28L284 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M316 28L316 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M348 28L348 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 28L380 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M412 28L412 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M444 28L444 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M476 28L476 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M508 28L508 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 28L540 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M604 28L604 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M636 28L636 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M668 28L668 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 60L692 60\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 92L692 92\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 124L692 124\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 156L692 156\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 188L692 188\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 220L692 220\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 252L692 252\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 284L692 284\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 316L692 316\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 348L692 348\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 380L692 380\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 412L692 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M111 342L609 342\" fill=\"none\" stroke=\"#99aeb6\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 6\"/><path d=\"M111 98L609 98\" fill=\"none\" stroke=\"#99aeb6\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 6\"/><path d=\"M224 342L358 98L492 342M277 254H442\" fill=\"none\" stroke=\"#f1c874\" stroke-width=\"30\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"224\" cy=\"342\" r=\"6\" fill=\"#ffedcb\" stroke=\"#254455\" stroke-width=\"2\"/><circle cx=\"358\" cy=\"98\" r=\"6\" fill=\"#ffedcb\" stroke=\"#254455\" stroke-width=\"2\"/><circle cx=\"492\" cy=\"342\" r=\"6\" fill=\"#ffedcb\" stroke=\"#254455\" stroke-width=\"2\"/><circle cx=\"277\" cy=\"254\" r=\"6\" fill=\"#ffedcb\" stroke=\"#254455\" stroke-width=\"2\"/><circle cx=\"442\" cy=\"254\" r=\"6\" fill=\"#ffedcb\" stroke=\"#254455\" stroke-width=\"2\"/><text x=\"111\" y=\"381\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"start\">BASELINE</text><text x=\"611\" y=\"79\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"end\">CAP HEIGHT</text></g>"
    },
    {
      "title": "Set a line",
      "note": "Spacing is easiest to judge in a sequence, not with a single centered glyph.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#233844\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M60 28L60 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M92 28L92 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M124 28L124 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M156 28L156 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M188 28L188 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 28L220 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M252 28L252 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M284 28L284 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M316 28L316 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M348 28L348 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 28L380 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M412 28L412 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M444 28L444 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M476 28L476 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M508 28L508 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 28L540 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M604 28L604 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M636 28L636 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M668 28L668 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 60L692 60\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 92L692 92\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 124L692 124\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 156L692 156\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 188L692 188\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 220L692 220\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 252L692 252\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 284L692 284\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 316L692 316\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 348L692 348\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 380L692 380\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 412L692 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M111 342L609 342\" fill=\"none\" stroke=\"#99aeb6\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 6\"/><path d=\"M111 98L609 98\" fill=\"none\" stroke=\"#99aeb6\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 6\"/><path d=\"M224 342L358 98L492 342M277 254H442\" fill=\"none\" stroke=\"#f1c874\" stroke-width=\"53\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"224\" cy=\"342\" r=\"6\" fill=\"#ffedcb\" stroke=\"#254455\" stroke-width=\"2\"/><circle cx=\"358\" cy=\"98\" r=\"6\" fill=\"#ffedcb\" stroke=\"#254455\" stroke-width=\"2\"/><circle cx=\"492\" cy=\"342\" r=\"6\" fill=\"#ffedcb\" stroke=\"#254455\" stroke-width=\"2\"/><circle cx=\"277\" cy=\"254\" r=\"6\" fill=\"#ffedcb\" stroke=\"#254455\" stroke-width=\"2\"/><circle cx=\"442\" cy=\"254\" r=\"6\" fill=\"#ffedcb\" stroke=\"#254455\" stroke-width=\"2\"/><text x=\"111\" y=\"381\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"start\">BASELINE</text><text x=\"611\" y=\"79\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"end\">CAP HEIGHT</text></g>"
    }
  ],
  "demoTitle": "Change weight and spacing",
  "demoIntro": "Compare three glyph weights, then adjust the live specimen.",
  "control": "Preset weight",
  "options": [
    {
      "title": "Light",
      "note": "Thin strokes leave a large counter.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#233844\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M60 28L60 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M92 28L92 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M124 28L124 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M156 28L156 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M188 28L188 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 28L220 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M252 28L252 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M284 28L284 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M316 28L316 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M348 28L348 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 28L380 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M412 28L412 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M444 28L444 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M476 28L476 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M508 28L508 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 28L540 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M604 28L604 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M636 28L636 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M668 28L668 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 60L692 60\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 92L692 92\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 124L692 124\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 156L692 156\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 188L692 188\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 220L692 220\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 252L692 252\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 284L692 284\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 316L692 316\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 348L692 348\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 380L692 380\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 412L692 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M111 342L609 342\" fill=\"none\" stroke=\"#99aeb6\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 6\"/><path d=\"M111 98L609 98\" fill=\"none\" stroke=\"#99aeb6\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 6\"/><path d=\"M224 342L358 98L492 342M277 254H442\" fill=\"none\" stroke=\"#f1c874\" stroke-width=\"15\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"224\" cy=\"342\" r=\"6\" fill=\"#ffedcb\" stroke=\"#254455\" stroke-width=\"2\"/><circle cx=\"358\" cy=\"98\" r=\"6\" fill=\"#ffedcb\" stroke=\"#254455\" stroke-width=\"2\"/><circle cx=\"492\" cy=\"342\" r=\"6\" fill=\"#ffedcb\" stroke=\"#254455\" stroke-width=\"2\"/><circle cx=\"277\" cy=\"254\" r=\"6\" fill=\"#ffedcb\" stroke=\"#254455\" stroke-width=\"2\"/><circle cx=\"442\" cy=\"254\" r=\"6\" fill=\"#ffedcb\" stroke=\"#254455\" stroke-width=\"2\"/><text x=\"111\" y=\"381\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"start\">BASELINE</text><text x=\"611\" y=\"79\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"end\">CAP HEIGHT</text></g>"
    },
    {
      "title": "Regular",
      "note": "A wider stroke reduces the opening.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#233844\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M60 28L60 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M92 28L92 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M124 28L124 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M156 28L156 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M188 28L188 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 28L220 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M252 28L252 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M284 28L284 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M316 28L316 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M348 28L348 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 28L380 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M412 28L412 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M444 28L444 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M476 28L476 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M508 28L508 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 28L540 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M604 28L604 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M636 28L636 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M668 28L668 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 60L692 60\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 92L692 92\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 124L692 124\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 156L692 156\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 188L692 188\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 220L692 220\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 252L692 252\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 284L692 284\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 316L692 316\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 348L692 348\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 380L692 380\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 412L692 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M111 342L609 342\" fill=\"none\" stroke=\"#99aeb6\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 6\"/><path d=\"M111 98L609 98\" fill=\"none\" stroke=\"#99aeb6\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 6\"/><path d=\"M224 342L358 98L492 342M277 254H442\" fill=\"none\" stroke=\"#f1c874\" stroke-width=\"30\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"224\" cy=\"342\" r=\"6\" fill=\"#ffedcb\" stroke=\"#254455\" stroke-width=\"2\"/><circle cx=\"358\" cy=\"98\" r=\"6\" fill=\"#ffedcb\" stroke=\"#254455\" stroke-width=\"2\"/><circle cx=\"492\" cy=\"342\" r=\"6\" fill=\"#ffedcb\" stroke=\"#254455\" stroke-width=\"2\"/><circle cx=\"277\" cy=\"254\" r=\"6\" fill=\"#ffedcb\" stroke=\"#254455\" stroke-width=\"2\"/><circle cx=\"442\" cy=\"254\" r=\"6\" fill=\"#ffedcb\" stroke=\"#254455\" stroke-width=\"2\"/><text x=\"111\" y=\"381\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"start\">BASELINE</text><text x=\"611\" y=\"79\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"end\">CAP HEIGHT</text></g>"
    },
    {
      "title": "Heavy",
      "note": "The shared cap height makes the weight difference easy to see.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#233844\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M60 28L60 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M92 28L92 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M124 28L124 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M156 28L156 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M188 28L188 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 28L220 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M252 28L252 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M284 28L284 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M316 28L316 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M348 28L348 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 28L380 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M412 28L412 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M444 28L444 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M476 28L476 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M508 28L508 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 28L540 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M604 28L604 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M636 28L636 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M668 28L668 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 60L692 60\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 92L692 92\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 124L692 124\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 156L692 156\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 188L692 188\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 220L692 220\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 252L692 252\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 284L692 284\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 316L692 316\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 348L692 348\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 380L692 380\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 412L692 412\" fill=\"none\" stroke=\"#9cb1af\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M111 342L609 342\" fill=\"none\" stroke=\"#99aeb6\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 6\"/><path d=\"M111 98L609 98\" fill=\"none\" stroke=\"#99aeb6\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 6\"/><path d=\"M224 342L358 98L492 342M277 254H442\" fill=\"none\" stroke=\"#f1c874\" stroke-width=\"53\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"224\" cy=\"342\" r=\"6\" fill=\"#ffedcb\" stroke=\"#254455\" stroke-width=\"2\"/><circle cx=\"358\" cy=\"98\" r=\"6\" fill=\"#ffedcb\" stroke=\"#254455\" stroke-width=\"2\"/><circle cx=\"492\" cy=\"342\" r=\"6\" fill=\"#ffedcb\" stroke=\"#254455\" stroke-width=\"2\"/><circle cx=\"277\" cy=\"254\" r=\"6\" fill=\"#ffedcb\" stroke=\"#254455\" stroke-width=\"2\"/><circle cx=\"442\" cy=\"254\" r=\"6\" fill=\"#ffedcb\" stroke=\"#254455\" stroke-width=\"2\"/><text x=\"111\" y=\"381\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"start\">BASELINE</text><text x=\"611\" y=\"79\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"end\">CAP HEIGHT</text></g>"
    }
  ],
  "sources": [],
  "method": "The plates are original illustrations made for this edition.",
  "audio": null,
  "table": null,
  "lab": {
    "kind": "type",
    "dials": [
      {
        "label": "Stroke weight",
        "min": 3,
        "max": 26,
        "step": 1,
        "start": 11,
        "unit": ""
      },
      {
        "label": "Tracking",
        "min": 0,
        "max": 20,
        "step": 1,
        "start": 4,
        "unit": ""
      }
    ]
  },
  "category": "Print & Typography",
  "volume": "05",
  "issue": "03"
};
```

## File: `tests/behavior.json`
SHA-256: `125b2cb7634f54621a4bff539f6ae70b5789ea1cb98a82368a92843197f398ce`

```json
{
  "frames": [
    "Mark the proportions",
    "Draw the skeleton",
    "Add the stroke",
    "Set a line"
  ],
  "options": [
    "Light",
    "Regular",
    "Heavy"
  ]
}
```

## File: `index.html`
SHA-256: `0d26bcde55769ee83aa50525fe2770f53f689dea2bbaa1284b50bdb626fbf0d2`

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#e5eeec" />
  <meta name="description" content="Starting with two diagonals, discover why drawing type means drawing the space around it, too." />
  <title>The Anatomy of an A — Scroll / Studies</title>
</head>
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>
</html>
```

## File: `package.json`
SHA-256: `7eb540f7ffd67a2addc3554e97b0d4a32fe7d988dfa6027dfc2f2dacd852fcca`

```json
{
  "name": "scroll-studies-anatomy-of-an-a",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "engines": {
    "node": ">=22.0.0"
  },
  "scripts": {
    "dev": "vite --host 127.0.0.1",
    "lint": "tsc --noEmit",
    "build": "vite build",
    "preview": "vite preview --host 127.0.0.1 --port 4173 --strictPort",
    "test": "playwright test",
    "capture": "playwright test --update-snapshots=all"
  },
  "dependencies": {
    "react": "19.2.6",
    "react-dom": "19.2.6"
  },
  "devDependencies": {
    "@playwright/test": "1.65.1",
    "@types/react": "19.2.15",
    "@types/react-dom": "19.2.3",
    "typescript": "5.9.3",
    "vite": "6.4.6"
  }
}
```

## File: `package-lock.json`
SHA-256: `228e20c0f7c9c6e5bb068a928f6351d680205977cbb1a3acdc66b7b7c52f69de`

```json
{
  "name": "scroll-studies-anatomy-of-an-a",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "scroll-studies-anatomy-of-an-a",
      "version": "1.0.0",
      "dependencies": {
        "react": "19.2.6",
        "react-dom": "19.2.6"
      },
      "devDependencies": {
        "@playwright/test": "1.65.1",
        "@types/react": "19.2.15",
        "@types/react-dom": "19.2.3",
        "typescript": "5.9.3",
        "vite": "6.4.6"
      },
      "engines": {
        "node": ">=22.0.0"
      }
    },
    "node_modules/@esbuild/aix-ppc64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/aix-ppc64/-/aix-ppc64-0.25.12.tgz",
      "integrity": "sha512-Hhmwd6CInZ3dwpuGTF8fJG6yoWmsToE+vYgD4nytZVxcu1ulHpUQRAB1UJ8+N1Am3Mz4+xOByoQoSZf4D+CpkA==",
      "cpu": [
        "ppc64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "aix"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/android-arm": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/android-arm/-/android-arm-0.25.12.tgz",
      "integrity": "sha512-VJ+sKvNA/GE7Ccacc9Cha7bpS8nyzVv0jdVgwNDaR4gDMC/2TTRc33Ip8qrNYUcpkOHUT5OZ0bUcNNVZQ9RLlg==",
      "cpu": [
        "arm"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "android"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/android-arm64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/android-arm64/-/android-arm64-0.25.12.tgz",
      "integrity": "sha512-6AAmLG7zwD1Z159jCKPvAxZd4y/VTO0VkprYy+3N2FtJ8+BQWFXU+OxARIwA46c5tdD9SsKGZ/1ocqBS/gAKHg==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "android"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/android-x64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/android-x64/-/android-x64-0.25.12.tgz",
      "integrity": "sha512-5jbb+2hhDHx5phYR2By8GTWEzn6I9UqR11Kwf22iKbNpYrsmRB18aX/9ivc5cabcUiAT/wM+YIZ6SG9QO6a8kg==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "android"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/darwin-arm64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/darwin-arm64/-/darwin-arm64-0.25.12.tgz",
      "integrity": "sha512-N3zl+lxHCifgIlcMUP5016ESkeQjLj/959RxxNYIthIg+CQHInujFuXeWbWMgnTo4cp5XVHqFPmpyu9J65C1Yg==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "darwin"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/darwin-x64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/darwin-x64/-/darwin-x64-0.25.12.tgz",
      "integrity": "sha512-HQ9ka4Kx21qHXwtlTUVbKJOAnmG1ipXhdWTmNXiPzPfWKpXqASVcWdnf2bnL73wgjNrFXAa3yYvBSd9pzfEIpA==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "darwin"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/freebsd-arm64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/freebsd-arm64/-/freebsd-arm64-0.25.12.tgz",
      "integrity": "sha512-gA0Bx759+7Jve03K1S0vkOu5Lg/85dou3EseOGUes8flVOGxbhDDh/iZaoek11Y8mtyKPGF3vP8XhnkDEAmzeg==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "freebsd"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/freebsd-x64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/freebsd-x64/-/freebsd-x64-0.25.12.tgz",
      "integrity": "sha512-TGbO26Yw2xsHzxtbVFGEXBFH0FRAP7gtcPE7P5yP7wGy7cXK2oO7RyOhL5NLiqTlBh47XhmIUXuGciXEqYFfBQ==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "freebsd"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/linux-arm": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/linux-arm/-/linux-arm-0.25.12.tgz",
      "integrity": "sha512-lPDGyC1JPDou8kGcywY0YILzWlhhnRjdof3UlcoqYmS9El818LLfJJc3PXXgZHrHCAKs/Z2SeZtDJr5MrkxtOw==",
      "cpu": [
        "arm"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/linux-arm64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/linux-arm64/-/linux-arm64-0.25.12.tgz",
      "integrity": "sha512-8bwX7a8FghIgrupcxb4aUmYDLp8pX06rGh5HqDT7bB+8Rdells6mHvrFHHW2JAOPZUbnjUpKTLg6ECyzvas2AQ==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/linux-ia32": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/linux-ia32/-/linux-ia32-0.25.12.tgz",
      "integrity": "sha512-0y9KrdVnbMM2/vG8KfU0byhUN+EFCny9+8g202gYqSSVMonbsCfLjUO+rCci7pM0WBEtz+oK/PIwHkzxkyharA==",
      "cpu": [
        "ia32"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/linux-loong64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/linux-loong64/-/linux-loong64-0.25.12.tgz",
      "integrity": "sha512-h///Lr5a9rib/v1GGqXVGzjL4TMvVTv+s1DPoxQdz7l/AYv6LDSxdIwzxkrPW438oUXiDtwM10o9PmwS/6Z0Ng==",
      "cpu": [
        "loong64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/linux-mips64el": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/linux-mips64el/-/linux-mips64el-0.25.12.tgz",
      "integrity": "sha512-iyRrM1Pzy9GFMDLsXn1iHUm18nhKnNMWscjmp4+hpafcZjrr2WbT//d20xaGljXDBYHqRcl8HnxbX6uaA/eGVw==",
      "cpu": [
        "mips64el"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/linux-ppc64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/linux-ppc64/-/linux-ppc64-0.25.12.tgz",
      "integrity": "sha512-9meM/lRXxMi5PSUqEXRCtVjEZBGwB7P/D4yT8UG/mwIdze2aV4Vo6U5gD3+RsoHXKkHCfSxZKzmDssVlRj1QQA==",
      "cpu": [
        "ppc64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/linux-riscv64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/linux-riscv64/-/linux-riscv64-0.25.12.tgz",
      "integrity": "sha512-Zr7KR4hgKUpWAwb1f3o5ygT04MzqVrGEGXGLnj15YQDJErYu/BGg+wmFlIDOdJp0PmB0lLvxFIOXZgFRrdjR0w==",
      "cpu": [
        "riscv64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/linux-s390x": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/linux-s390x/-/linux-s390x-0.25.12.tgz",
      "integrity": "sha512-MsKncOcgTNvdtiISc/jZs/Zf8d0cl/t3gYWX8J9ubBnVOwlk65UIEEvgBORTiljloIWnBzLs4qhzPkJcitIzIg==",
      "cpu": [
        "s390x"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/linux-x64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/linux-x64/-/linux-x64-0.25.12.tgz",
      "integrity": "sha512-uqZMTLr/zR/ed4jIGnwSLkaHmPjOjJvnm6TVVitAa08SLS9Z0VM8wIRx7gWbJB5/J54YuIMInDquWyYvQLZkgw==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/netbsd-arm64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/netbsd-arm64/-/netbsd-arm64-0.25.12.tgz",
      "integrity": "sha512-xXwcTq4GhRM7J9A8Gv5boanHhRa/Q9KLVmcyXHCTaM4wKfIpWkdXiMog/KsnxzJ0A1+nD+zoecuzqPmCRyBGjg==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "netbsd"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/netbsd-x64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/netbsd-x64/-/netbsd-x64-0.25.12.tgz",
      "integrity": "sha512-Ld5pTlzPy3YwGec4OuHh1aCVCRvOXdH8DgRjfDy/oumVovmuSzWfnSJg+VtakB9Cm0gxNO9BzWkj6mtO1FMXkQ==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "netbsd"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/openbsd-arm64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/openbsd-arm64/-/openbsd-arm64-0.25.12.tgz",
      "integrity": "sha512-fF96T6KsBo/pkQI950FARU9apGNTSlZGsv1jZBAlcLL1MLjLNIWPBkj5NlSz8aAzYKg+eNqknrUJ24QBybeR5A==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "openbsd"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/openbsd-x64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/openbsd-x64/-/openbsd-x64-0.25.12.tgz",
      "integrity": "sha512-MZyXUkZHjQxUvzK7rN8DJ3SRmrVrke8ZyRusHlP+kuwqTcfWLyqMOE3sScPPyeIXN/mDJIfGXvcMqCgYKekoQw==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "openbsd"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/openharmony-arm64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/openharmony-arm64/-/openharmony-arm64-0.25.12.tgz",
      "integrity": "sha512-rm0YWsqUSRrjncSXGA7Zv78Nbnw4XL6/dzr20cyrQf7ZmRcsovpcRBdhD43Nuk3y7XIoW2OxMVvwuRvk9XdASg==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "openharmony"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/sunos-x64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/sunos-x64/-/sunos-x64-0.25.12.tgz",
      "integrity": "sha512-3wGSCDyuTHQUzt0nV7bocDy72r2lI33QL3gkDNGkod22EsYl04sMf0qLb8luNKTOmgF/eDEDP5BFNwoBKH441w==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "sunos"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/win32-arm64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/win32-arm64/-/win32-arm64-0.25.12.tgz",
      "integrity": "sha512-rMmLrur64A7+DKlnSuwqUdRKyd3UE7oPJZmnljqEptesKM8wx9J8gx5u0+9Pq0fQQW8vqeKebwNXdfOyP+8Bsg==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "win32"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/win32-ia32": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/win32-ia32/-/win32-ia32-0.25.12.tgz",
      "integrity": "sha512-HkqnmmBoCbCwxUKKNPBixiWDGCpQGVsrQfJoVGYLPT41XWF8lHuE5N6WhVia2n4o5QK5M4tYr21827fNhi4byQ==",
      "cpu": [
        "ia32"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "win32"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@esbuild/win32-x64": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/@esbuild/win32-x64/-/win32-x64-0.25.12.tgz",
      "integrity": "sha512-alJC0uCZpTFrSL0CCDjcgleBXPnCrEAhTBILpeAp7M/OFgoqtAetfBzX0xM00MUsVVPpVjlPuMbREqnZCXaTnA==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "win32"
      ],
      "engines": {
        "node": ">=18"
      }
    },
    "node_modules/@playwright/test": {
      "version": "1.65.1",
      "resolved": "https://registry.npmjs.org/@playwright/test/-/test-1.65.1.tgz",
      "integrity": "sha512-y+NCIRm2LvY4slUVWvGh1nujJ8RF/hEisIsq2mtUPgdQC4L701bq5hZGMhrpeXjACvwvO9tj5dJqhvM6TP9lbw==",
      "dev": true,
      "license": "Apache-2.0",
      "dependencies": {
        "playwright": "1.65.1"
      },
      "bin": {
        "playwright": "cli.js"
      },
      "engines": {
        "node": ">=20"
      }
    },
    "node_modules/@rollup/rollup-android-arm-eabi": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-android-arm-eabi/-/rollup-android-arm-eabi-4.69.3.tgz",
      "integrity": "sha512-WDG3WNktJVR+OTqdP/OrBg2b+JXXIgIZ+Ppzp7gjaRK9C59fn3vcFhUqjtxiscE9lygTYP3EFxY9xTLUfEFRaw==",
      "cpu": [
        "arm"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "android"
      ]
    },
    "node_modules/@rollup/rollup-android-arm64": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-android-arm64/-/rollup-android-arm64-4.69.3.tgz",
      "integrity": "sha512-D5NgwE943sMSNRGoWFg9r2jPUG7EWk0/BYNgG3C/lIHAqY1M+GTA7EvQtCAJxKUv6gtb4lBOvx/0+8GS6yOIdA==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "android"
      ]
    },
    "node_modules/@rollup/rollup-android-x64": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-android-x64/-/rollup-android-x64-4.69.3.tgz",
      "integrity": "sha512-qT8AKzfYdZfAsoI/UFggqr1ghJfhW9GgGgDHTrYDviKvgGzqcteSjfaK0AwwJtbnbLu+FrMGF7RlGXfrZ1uFuA==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "android"
      ]
    },
    "node_modules/@rollup/rollup-darwin-arm64": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-darwin-arm64/-/rollup-darwin-arm64-4.69.3.tgz",
      "integrity": "sha512-UdQ9EDKcIyJEyQ7rKcxwfTVZt4SoM4o2NxTEWb6WFSK2SDEJKMEXjkEd6csGOfzKnr8xBUAtOLN7WnocRSjqdQ==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "darwin"
      ]
    },
    "node_modules/@rollup/rollup-darwin-x64": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-darwin-x64/-/rollup-darwin-x64-4.69.3.tgz",
      "integrity": "sha512-i1a4Erge+lLWo3sSlwX9LU/KK4CkaLZe7kvCc6Fc8NNKiW6mRcXcebRze9pPdGyfdA5SVcnl9pxekXK4O+Gbcw==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "darwin"
      ]
    },
    "node_modules/@rollup/rollup-freebsd-arm64": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-freebsd-arm64/-/rollup-freebsd-arm64-4.69.3.tgz",
      "integrity": "sha512-w30OkToJS0ed5UEqXBu61gg8/adzmcnvOc7qoZi+92FsOYtVmLlQGHeVqBn9GGiruk2aiDJpd1fMHwZhOhj8rw==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "freebsd"
      ]
    },
    "node_modules/@rollup/rollup-freebsd-x64": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-freebsd-x64/-/rollup-freebsd-x64-4.69.3.tgz",
      "integrity": "sha512-Ze4Bo4axd2xzxG72ltgQtOcRuY1zyw47Z8bye5gDwgehBglMA0AQwGy2dL1MZ4ZutjdImwVc8jbL/geawm3wjA==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "freebsd"
      ]
    },
    "node_modules/@rollup/rollup-linux-arm-gnueabihf": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-arm-gnueabihf/-/rollup-linux-arm-gnueabihf-4.69.3.tgz",
      "integrity": "sha512-hzMaEmx1VYvlfesicuLSI58962aaPvwK+J8Ksi1Qqy6GfM/Nsq8IDKYzw/Mg3DI5JlCwnuEcPj9ymzsAtk+sPA==",
      "cpu": [
        "arm"
      ],
      "dev": true,
      "libc": [
        "glibc"
      ],
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ]
    },
    "node_modules/@rollup/rollup-linux-arm-musleabihf": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-arm-musleabihf/-/rollup-linux-arm-musleabihf-4.69.3.tgz",
      "integrity": "sha512-EZRv+RnscDTuXinvItllk8VNO81mdYjWlupt1QexTPOuSt9UDkRHH6C2ArJBiNyaHqxA/dDAuK3vWAFKLmMgAA==",
      "cpu": [
        "arm"
      ],
      "dev": true,
      "libc": [
        "musl"
      ],
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ]
    },
    "node_modules/@rollup/rollup-linux-arm64-gnu": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-arm64-gnu/-/rollup-linux-arm64-gnu-4.69.3.tgz",
      "integrity": "sha512-8TNXGRkMqZ7QIL3KvpL0MXGE1ueqWnm1I40CQijo6G/CCKzoMUOsMdVmfgjPGl/G22+FtQMb3+6Moc6obmZ5vQ==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "libc": [
        "glibc"
      ],
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ]
    },
    "node_modules/@rollup/rollup-linux-arm64-musl": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-arm64-musl/-/rollup-linux-arm64-musl-4.69.3.tgz",
      "integrity": "sha512-VWRKTMZq9N9EWxDRYgLAxE4Ory+O9ZO7+m0RjWlTjhtEF9V9ts/fnfgEjDisF2wYmmJA40c98HuREBlIT29S+w==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "libc": [
        "musl"
      ],
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ]
    },
    "node_modules/@rollup/rollup-linux-loong64-gnu": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-loong64-gnu/-/rollup-linux-loong64-gnu-4.69.3.tgz",
      "integrity": "sha512-UNm9BN6OuckVOAYvsDT0JHGQF3Lt7gjcrZL5JzmR8JvzfMb4SGjUcWtBL+fkUjdwT81vsBvUyZMZCman6dwNxw==",
      "cpu": [
        "loong64"
      ],
      "dev": true,
      "libc": [
        "glibc"
      ],
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ]
    },
    "node_modules/@rollup/rollup-linux-loong64-musl": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-loong64-musl/-/rollup-linux-loong64-musl-4.69.3.tgz",
      "integrity": "sha512-8w6fC76ChAodM1ZAEdpNlIkV7jq+HDHpa1xawVfOdwFsgWVWQkKcYa36bFlo58PWxfinMEuMWnyyWl4Ro3mjZA==",
      "cpu": [
        "loong64"
      ],
      "dev": true,
      "libc": [
        "musl"
      ],
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ]
    },
    "node_modules/@rollup/rollup-linux-ppc64-gnu": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-ppc64-gnu/-/rollup-linux-ppc64-gnu-4.69.3.tgz",
      "integrity": "sha512-5J/hPeDhQ8hZLRpmaNpzI5G4fT0qQQC47uj1dwCdJwd8/yk8v0aiZJ0V+Sw4HGiScgMBANKVZyrzedHqRCilIQ==",
      "cpu": [
        "ppc64"
      ],
      "dev": true,
      "libc": [
        "glibc"
      ],
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ]
    },
    "node_modules/@rollup/rollup-linux-ppc64-musl": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-ppc64-musl/-/rollup-linux-ppc64-musl-4.69.3.tgz",
      "integrity": "sha512-MBOWof2RZbbM2gTUagZsEwmIUAesxvB2zxnX3Af4M69NVdqDvGEXGkV8zYfXjLoJjiU7J1mzDHABmXhz5jMlZQ==",
      "cpu": [
        "ppc64"
      ],
      "dev": true,
      "libc": [
        "musl"
      ],
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ]
    },
    "node_modules/@rollup/rollup-linux-riscv64-gnu": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-riscv64-gnu/-/rollup-linux-riscv64-gnu-4.69.3.tgz",
      "integrity": "sha512-pzpggub9hyhZ89uAcXORCg6loWFoQOoTFatNpcJuiCqRdQvQa1oK37eG+vnVdFbULAzIuRlMZu23l3433OZi1g==",
      "cpu": [
        "riscv64"
      ],
      "dev": true,
      "libc": [
        "glibc"
      ],
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ]
    },
    "node_modules/@rollup/rollup-linux-riscv64-musl": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-riscv64-musl/-/rollup-linux-riscv64-musl-4.69.3.tgz",
      "integrity": "sha512-kUlaRxOwQKcdLSo2CrHpTVFZaKrrEONZz6yDmX2UUgzSsIUvNPGlgGEQ6mxBwCYWzIrXWtu0nILkYIc+5dZWDA==",
      "cpu": [
        "riscv64"
      ],
      "dev": true,
      "libc": [
        "musl"
      ],
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ]
    },
    "node_modules/@rollup/rollup-linux-s390x-gnu": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-s390x-gnu/-/rollup-linux-s390x-gnu-4.69.3.tgz",
      "integrity": "sha512-N/xL1PKN8D+CIX6/Mdnkr/T5FuZVzov5JbzQiGGaMlsVdPBi9If0qN8E91p3ex/JT9nCYKe9WNrKeml7xi87lg==",
      "cpu": [
        "s390x"
      ],
      "dev": true,
      "libc": [
        "glibc"
      ],
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ]
    },
    "node_modules/@rollup/rollup-linux-x64-gnu": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-x64-gnu/-/rollup-linux-x64-gnu-4.69.3.tgz",
      "integrity": "sha512-uBpTadP1uQZZvVe+AV4dsTwNfs1H92Ra231OcHW2PVOYdW83PS899Wr3bXGbJO5erxWVfiZ70oPnhCPJ5utL3A==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "libc": [
        "glibc"
      ],
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ]
    },
    "node_modules/@rollup/rollup-linux-x64-musl": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-linux-x64-musl/-/rollup-linux-x64-musl-4.69.3.tgz",
      "integrity": "sha512-4MWQvR0w9Ao4REGwJoFZxKKtU//Bd6vl0wIexJaG0EhxbrzMdIKotNkih+qJxlZjdJHf6/W3ETZ0CrEXeNTTcQ==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "libc": [
        "musl"
      ],
      "license": "MIT",
      "optional": true,
      "os": [
        "linux"
      ]
    },
    "node_modules/@rollup/rollup-openbsd-x64": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-openbsd-x64/-/rollup-openbsd-x64-4.69.3.tgz",
      "integrity": "sha512-GC5b98fZgnb4MD0GSO/7XFVK7z2m/geaVS4CATdb7QA1VetuXhQJxTdlJblk4uriCmS9oexARH2fVbWR+FQOLA==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "openbsd"
      ]
    },
    "node_modules/@rollup/rollup-openharmony-arm64": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-openharmony-arm64/-/rollup-openharmony-arm64-4.69.3.tgz",
      "integrity": "sha512-jrsZxYM1Zyr0QXuHVHoRGC6tvqakkr96Vvy2eM8HYqxtmlWpjITW7pCEzDkg/X/IjLuUdyGJ693E4WJ5NcUXxQ==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "openharmony"
      ]
    },
    "node_modules/@rollup/rollup-win32-arm64-msvc": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-win32-arm64-msvc/-/rollup-win32-arm64-msvc-4.69.3.tgz",
      "integrity": "sha512-SnAwiYVNy5lfxVL7BQhtg3UbrAvAhSSonI342A5JbrznG6t8VvvkCDyLRXypQsRBvxIBVDrelpgR9yDIAlwS4w==",
      "cpu": [
        "arm64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "win32"
      ]
    },
    "node_modules/@rollup/rollup-win32-ia32-msvc": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-win32-ia32-msvc/-/rollup-win32-ia32-msvc-4.69.3.tgz",
      "integrity": "sha512-85tt4vmTGSq04BsY0FKnYif4JHD2aR+MeoC1cUbdZkTvjOIYO3iHmPTpOf2nOympL6yZngvJjLmeoBzUsGUJmA==",
      "cpu": [
        "ia32"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "win32"
      ]
    },
    "node_modules/@rollup/rollup-win32-x64-gnu": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-win32-x64-gnu/-/rollup-win32-x64-gnu-4.69.3.tgz",
      "integrity": "sha512-IpRuzCYcIfSNxcqHertICkJ7JSHM74TeN5lGleOE1jGK9dPphyIB2EfFud/8oZRrt3CVd3z10UIRzLJQflnVcg==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "win32"
      ]
    },
    "node_modules/@rollup/rollup-win32-x64-msvc": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/@rollup/rollup-win32-x64-msvc/-/rollup-win32-x64-msvc-4.69.3.tgz",
      "integrity": "sha512-dyv+ETPjCDTn03T5ZAnk+OvB+4+yg1onKgTb7jjv9LQ8KEwcvUkZmIPtNTdreULsKX0Amaod6C2W1iSFseTiwQ==",
      "cpu": [
        "x64"
      ],
      "dev": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "win32"
      ]
    },
    "node_modules/@types/estree": {
      "version": "1.0.11",
      "resolved": "https://registry.npmjs.org/@types/estree/-/estree-1.0.11.tgz",
      "integrity": "sha512-YBdNe5JcjYR0sPhJW1QIeRCmI11YhYvaRuGCs9+WCeTTb+Yhb2BE2XMe5/wAqF10FK5g3+q1PDhQABfT7aX0gg==",
      "dev": true,
      "license": "MIT"
    },
    "node_modules/@types/react": {
      "version": "19.2.15",
      "resolved": "https://registry.npmjs.org/@types/react/-/react-19.2.15.tgz",
      "integrity": "sha512-eRwcGNHve+E8qtEQSSRl6urh+rFop4v8gm6O8rGv25CodbvFdLjA1vVQ1KkiFE0w0UPOnb8tDiFKL5lp0rtY5Q==",
      "dev": true,
      "license": "MIT",
      "dependencies": {
        "csstype": "^3.2.2"
      }
    },
    "node_modules/@types/react-dom": {
      "version": "19.2.3",
      "resolved": "https://registry.npmjs.org/@types/react-dom/-/react-dom-19.2.3.tgz",
      "integrity": "sha512-jp2L/eY6fn+KgVVQAOqYItbF0VY/YApe5Mz2F0aykSO8gx31bYCZyvSeYxCHKvzHG5eZjc+zyaS5BrBWya2+kQ==",
      "dev": true,
      "license": "MIT",
      "peerDependencies": {
        "@types/react": "^19.2.0"
      }
    },
    "node_modules/csstype": {
      "version": "3.2.4",
      "resolved": "https://registry.npmjs.org/csstype/-/csstype-3.2.4.tgz",
      "integrity": "sha512-PoKaoPzQapnEoqUSnHx1u6W6ku8CVEgKsnpmmzU3m1nwkidpPBQ8V/Zq2+bWNrsOKoKLwTGdbx6xF7BXP1zLVQ==",
      "dev": true,
      "license": "MIT"
    },
    "node_modules/esbuild": {
      "version": "0.25.12",
      "resolved": "https://registry.npmjs.org/esbuild/-/esbuild-0.25.12.tgz",
      "integrity": "sha512-bbPBYYrtZbkt6Os6FiTLCTFxvq4tt3JKall1vRwshA3fdVztsLAatFaZobhkBC8/BrPetoa0oksYoKXoG4ryJg==",
      "dev": true,
      "hasInstallScript": true,
      "license": "MIT",
      "bin": {
        "esbuild": "bin/esbuild"
      },
      "engines": {
        "node": ">=18"
      },
      "optionalDependencies": {
        "@esbuild/aix-ppc64": "0.25.12",
        "@esbuild/android-arm": "0.25.12",
        "@esbuild/android-arm64": "0.25.12",
        "@esbuild/android-x64": "0.25.12",
        "@esbuild/darwin-arm64": "0.25.12",
        "@esbuild/darwin-x64": "0.25.12",
        "@esbuild/freebsd-arm64": "0.25.12",
        "@esbuild/freebsd-x64": "0.25.12",
        "@esbuild/linux-arm": "0.25.12",
        "@esbuild/linux-arm64": "0.25.12",
        "@esbuild/linux-ia32": "0.25.12",
        "@esbuild/linux-loong64": "0.25.12",
        "@esbuild/linux-mips64el": "0.25.12",
        "@esbuild/linux-ppc64": "0.25.12",
        "@esbuild/linux-riscv64": "0.25.12",
        "@esbuild/linux-s390x": "0.25.12",
        "@esbuild/linux-x64": "0.25.12",
        "@esbuild/netbsd-arm64": "0.25.12",
        "@esbuild/netbsd-x64": "0.25.12",
        "@esbuild/openbsd-arm64": "0.25.12",
        "@esbuild/openbsd-x64": "0.25.12",
        "@esbuild/openharmony-arm64": "0.25.12",
        "@esbuild/sunos-x64": "0.25.12",
        "@esbuild/win32-arm64": "0.25.12",
        "@esbuild/win32-ia32": "0.25.12",
        "@esbuild/win32-x64": "0.25.12"
      }
    },
    "node_modules/fdir": {
      "version": "6.5.0",
      "resolved": "https://registry.npmjs.org/fdir/-/fdir-6.5.0.tgz",
      "integrity": "sha512-tIbYtZbucOs0BRGqPJkshJUYdL+SDH7dVM8gjy+ERp3WAUjLEFJE+02kanyHtwjWOnwrKYBiwAmM0p4kLJAnXg==",
      "dev": true,
      "license": "MIT",
      "engines": {
        "node": ">=12.0.0"
      },
      "peerDependencies": {
        "picomatch": "^3 || ^4"
      },
      "peerDependenciesMeta": {
        "picomatch": {
          "optional": true
        }
      }
    },
    "node_modules/fsevents": {
      "version": "2.3.3",
      "resolved": "https://registry.npmjs.org/fsevents/-/fsevents-2.3.3.tgz",
      "integrity": "sha512-5xoDfX+fL7faATnagmWPpbFtwh/R77WmMMqqHGS65C3vvB0YHrgF+B1YmZ3441tMj5n63k0212XNoJwzlhffQw==",
      "dev": true,
      "hasInstallScript": true,
      "license": "MIT",
      "optional": true,
      "os": [
        "darwin"
      ],
      "engines": {
        "node": "^8.16.0 || ^10.6.0 || >=11.0.0"
      }
    },
    "node_modules/nanoid": {
      "version": "3.3.20",
      "resolved": "https://registry.npmjs.org/nanoid/-/nanoid-3.3.20.tgz",
      "integrity": "sha512-uKdg2G3GNCKQn9byYOpxbGqrT2fGO5KRt5J/8b3pok8rT6qxGWF6hxMyJiEYtAf+FVyYuD9hRaDqX5uPFYJ4ZQ==",
      "dev": true,
      "funding": [
        {
          "type": "github",
          "url": "https://github.com/sponsors/ai"
        }
      ],
      "license": "MIT",
      "bin": {
        "nanoid": "bin/nanoid.cjs"
      },
      "engines": {
        "node": "^10 || ^12 || ^13.7 || ^14 || >=15.0.1"
      }
    },
    "node_modules/picocolors": {
      "version": "1.1.1",
      "resolved": "https://registry.npmjs.org/picocolors/-/picocolors-1.1.1.tgz",
      "integrity": "sha512-xceH2snhtb5M9liqDsmEw56le376mTZkEX/jEb/RxNFyegNul7eNslCXP9FDj/Lcu0X8KEyMceP2ntpaHrDEVA==",
      "dev": true,
      "license": "ISC"
    },
    "node_modules/picomatch": {
      "version": "4.0.7",
      "resolved": "https://registry.npmjs.org/picomatch/-/picomatch-4.0.7.tgz",
      "integrity": "sha512-qcJu88Q2IWqJsDD529JKMdwGm/dvInW4HvQnRwiH9JtihJvzGOscDtHE3x1pBKeUOTysQ8kVmLnJ2kJu7yhcGA==",
      "dev": true,
      "license": "MIT",
      "engines": {
        "node": ">=12"
      },
      "funding": {
        "url": "https://github.com/sponsors/jonschlinkert"
      }
    },
    "node_modules/playwright": {
      "version": "1.65.1",
      "resolved": "https://registry.npmjs.org/playwright/-/playwright-1.65.1.tgz",
      "integrity": "sha512-vJ1FuoOrNwOKHUIVEvSt3jT1L+wjjDpwhwIstKtfvTh8XIG4FG4bIFuvNdMxi81LGfAhUgUZleVFaOLY4RIUUw==",
      "dev": true,
      "license": "Apache-2.0",
      "dependencies": {
        "playwright-core": "1.65.1"
      },
      "bin": {
        "playwright": "cli.js"
      },
      "engines": {
        "node": ">=20"
      }
    },
    "node_modules/playwright-core": {
      "version": "1.65.1",
      "resolved": "https://registry.npmjs.org/playwright-core/-/playwright-core-1.65.1.tgz",
      "integrity": "sha512-hqPpz7blSMPxWVdoeE1yiBSzXsKiVOd2k+kjCvmUywD2GPO2Dd9HfcWnq9NN0GHbNZDFgZ9JfBFr+X5/BLo0qw==",
      "dev": true,
      "license": "Apache-2.0",
      "bin": {
        "playwright-core": "cli.js"
      },
      "engines": {
        "node": ">=20"
      }
    },
    "node_modules/postcss": {
      "version": "8.5.34",
      "resolved": "https://registry.npmjs.org/postcss/-/postcss-8.5.34.tgz",
      "integrity": "sha512-P1Qzj0XXZjMda74C7qiVnBG90UKNbyNUAOeQRBW8X63RsIMV57gevRqjnkELdwtZ/S2/uQFksJhmwuN8xShLPw==",
      "dev": true,
      "funding": [
        {
          "type": "opencollective",
          "url": "https://opencollective.com/postcss/"
        },
        {
          "type": "tidelift",
          "url": "https://tidelift.com/funding/github/npm/postcss"
        },
        {
          "type": "github",
          "url": "https://github.com/sponsors/ai"
        }
      ],
      "license": "MIT",
      "dependencies": {
        "nanoid": "^3.3.20",
        "picocolors": "^1.1.1",
        "source-map-js": "^1.2.4"
      },
      "engines": {
        "node": "^10 || ^12 || >=14"
      }
    },
    "node_modules/react": {
      "version": "19.2.6",
      "resolved": "https://registry.npmjs.org/react/-/react-19.2.6.tgz",
      "integrity": "sha512-sfWGGfavi0xr8Pg0sVsyHMAOziVYKgPLNrS7ig+ivMNb3wbCBw3KxtflsGBAwD3gYQlE/AEZsTLgToRrSCjb0Q==",
      "license": "MIT",
      "engines": {
        "node": ">=0.10.0"
      }
    },
    "node_modules/react-dom": {
      "version": "19.2.6",
      "resolved": "https://registry.npmjs.org/react-dom/-/react-dom-19.2.6.tgz",
      "integrity": "sha512-0prMI+hvBbPjsWnxDLxlCGyM8PN6UuWjEUCYmZhO67xIV9Xasa/r/vDnq+Xyq4Lo27g8QSbO5YzARu0D1Sps3g==",
      "license": "MIT",
      "dependencies": {
        "scheduler": "^0.27.0"
      },
      "peerDependencies": {
        "react": "^19.2.6"
      }
    },
    "node_modules/rollup": {
      "version": "4.69.3",
      "resolved": "https://registry.npmjs.org/rollup/-/rollup-4.69.3.tgz",
      "integrity": "sha512-IvHhlznYBMqePMsPb0Z5QLJIweHo4L6gQb5XC1cfmRDMNLfnx3bCLzcepRQFjVi5jXer4areo5CjcqSvab5ftA==",
      "dev": true,
      "license": "MIT",
      "dependencies": {
        "@types/estree": "^1.0.10"
      },
      "bin": {
        "rollup": "dist/bin/rollup"
      },
      "engines": {
        "node": ">=18.0.0",
        "npm": ">=8.0.0"
      },
      "optionalDependencies": {
        "@rollup/rollup-android-arm-eabi": "4.69.3",
        "@rollup/rollup-android-arm64": "4.69.3",
        "@rollup/rollup-android-x64": "4.69.3",
        "@rollup/rollup-darwin-arm64": "4.69.3",
        "@rollup/rollup-darwin-x64": "4.69.3",
        "@rollup/rollup-freebsd-arm64": "4.69.3",
        "@rollup/rollup-freebsd-x64": "4.69.3",
        "@rollup/rollup-linux-arm-gnueabihf": "4.69.3",
        "@rollup/rollup-linux-arm-musleabihf": "4.69.3",
        "@rollup/rollup-linux-arm64-gnu": "4.69.3",
        "@rollup/rollup-linux-arm64-musl": "4.69.3",
        "@rollup/rollup-linux-loong64-gnu": "4.69.3",
        "@rollup/rollup-linux-loong64-musl": "4.69.3",
        "@rollup/rollup-linux-ppc64-gnu": "4.69.3",
        "@rollup/rollup-linux-ppc64-musl": "4.69.3",
        "@rollup/rollup-linux-riscv64-gnu": "4.69.3",
        "@rollup/rollup-linux-riscv64-musl": "4.69.3",
        "@rollup/rollup-linux-s390x-gnu": "4.69.3",
        "@rollup/rollup-linux-x64-gnu": "4.69.3",
        "@rollup/rollup-linux-x64-musl": "4.69.3",
        "@rollup/rollup-openbsd-x64": "4.69.3",
        "@rollup/rollup-openharmony-arm64": "4.69.3",
        "@rollup/rollup-win32-arm64-msvc": "4.69.3",
        "@rollup/rollup-win32-ia32-msvc": "4.69.3",
        "@rollup/rollup-win32-x64-gnu": "4.69.3",
        "@rollup/rollup-win32-x64-msvc": "4.69.3",
        "fsevents": "~2.3.2"
      }
    },
    "node_modules/scheduler": {
      "version": "0.27.0",
      "resolved": "https://registry.npmjs.org/scheduler/-/scheduler-0.27.0.tgz",
      "integrity": "sha512-eNv+WrVbKu1f3vbYJT/xtiF5syA5HPIMtf9IgY/nKg0sWqzAUEvqY/xm7OcZc/qafLx/iO9FgOmeSAp4v5ti/Q==",
      "license": "MIT"
    },
    "node_modules/source-map-js": {
      "version": "1.3.0",
      "resolved": "https://registry.npmjs.org/source-map-js/-/source-map-js-1.3.0.tgz",
      "integrity": "sha512-pdUVfIWcK0kCgK831ibqkZDcL7I9zljjOu0TQFnA+fiQ6y1CYqYB7RkTOHHO45FGMg5P/Mvk/+4ToQ7gAYAL5Q==",
      "dev": true,
      "license": "BSD-3-Clause",
      "engines": {
        "node": ">=6.0.0"
      }
    },
    "node_modules/tinyglobby": {
      "version": "0.2.17",
      "resolved": "https://registry.npmjs.org/tinyglobby/-/tinyglobby-0.2.17.tgz",
      "integrity": "sha512-wXR/dYpcqKmfWpEdZjiKJOwCNFndD0DMnrW/cYjVGttEkBfVgcLFHoNrlj47mjOVic9yyNu65alsgF4NQyTa2g==",
      "dev": true,
      "license": "MIT",
      "dependencies": {
        "fdir": "^6.5.0",
        "picomatch": "^4.0.4"
      },
      "engines": {
        "node": ">=12.0.0"
      },
      "funding": {
        "url": "https://github.com/sponsors/SuperchupuDev"
      }
    },
    "node_modules/typescript": {
      "version": "5.9.3",
      "resolved": "https://registry.npmjs.org/typescript/-/typescript-5.9.3.tgz",
      "integrity": "sha512-jl1vZzPDinLr9eUt3J/t7V6FgNEw9QjvBPdysz9KfQDD41fQrC2Y4vKQdiaUpFT4bXlb1RHhLpp8wtm6M5TgSw==",
      "dev": true,
      "license": "Apache-2.0",
      "bin": {
        "tsc": "bin/tsc",
        "tsserver": "bin/tsserver"
      },
      "engines": {
        "node": ">=14.17"
      }
    },
    "node_modules/vite": {
      "version": "6.4.6",
      "resolved": "https://registry.npmjs.org/vite/-/vite-6.4.6.tgz",
      "integrity": "sha512-RtsraAwEG68idOA6iUOoIpOlcSKROnf815aIq9qHTSrDNpLoBrBa12suyfcEd8qn0xwOVQI1Yhm1GbmTjF600A==",
      "dev": true,
      "license": "MIT",
      "dependencies": {
        "esbuild": "^0.25.0",
        "fdir": "^6.4.4",
        "picomatch": "^4.0.2",
        "postcss": "^8.5.3",
        "rollup": "^4.34.9",
        "tinyglobby": "^0.2.13"
      },
      "bin": {
        "vite": "bin/vite.js"
      },
      "engines": {
        "node": "^18.0.0 || ^20.0.0 || >=22.0.0"
      },
      "funding": {
        "url": "https://github.com/vitejs/vite?sponsor=1"
      },
      "optionalDependencies": {
        "fsevents": "~2.3.3"
      },
      "peerDependencies": {
        "@types/node": "^18.0.0 || ^20.0.0 || >=22.0.0",
        "jiti": ">=1.21.0",
        "less": "*",
        "lightningcss": "^1.21.0",
        "sass": "*",
        "sass-embedded": "*",
        "stylus": "*",
        "sugarss": "*",
        "terser": "^5.16.0",
        "tsx": "^4.8.1",
        "yaml": "^2.4.2"
      },
      "peerDependenciesMeta": {
        "@types/node": {
          "optional": true
        },
        "jiti": {
          "optional": true
        },
        "less": {
          "optional": true
        },
        "lightningcss": {
          "optional": true
        },
        "sass": {
          "optional": true
        },
        "sass-embedded": {
          "optional": true
        },
        "stylus": {
          "optional": true
        },
        "sugarss": {
          "optional": true
        },
        "terser": {
          "optional": true
        },
        "tsx": {
          "optional": true
        },
        "yaml": {
          "optional": true
        }
      }
    }
  }
}
```

## File: `playwright.config.mjs`
SHA-256: `5be0bb7c5accb95caf8950dc012e0d5aedbc7d84232276a1c9b8364254609a2e`

```javascript
import { defineConfig } from '@playwright/test';

const port = Number(process.env.PORT || 4173);
const baseURL = `http://127.0.0.1:${port}`;
const browserName = process.env.BROWSER ?? 'chromium';
if (!['chromium', 'firefox', 'webkit'].includes(browserName)) {
  throw new Error('BROWSER must be chromium, firefox, or webkit.');
}

export default defineConfig({
  testDir: './tests',
  snapshotDir: './reference',
  snapshotPathTemplate: '{snapshotDir}/{arg}{ext}',
  timeout: 75_000,
  expect: { timeout: 12_000 },
  workers: 1,
  reporter: 'line',
  use: { baseURL, browserName, colorScheme: 'light', locale: 'en-US', deviceScaleFactor: 1 },
  webServer: { command: `npm run preview -- --port ${port}`, url: baseURL, reuseExistingServer: false },
});
```

## File: `tsconfig.json`
SHA-256: `972b0bfbbc5f496e338c51f9c94ff576e7c16fac8173af906c60cdef8b4e2f27`

```json
{
  "compilerOptions": {
    "target": "ES2022", "lib": ["ES2022", "DOM"], "module": "ESNext",
    "moduleResolution": "Bundler", "jsx": "react-jsx", "strict": true, "noEmit": true,
    "skipLibCheck": true, "types": ["vite/client"]
  },
  "include": ["src"]
}
```

## File: `reference/1440x900-hero.png`
SHA-256: `3e0f1253626ad7bf07befa958990505bacae1122967c25276bfa4951fcf061af`

```base64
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
3mhtbbCiaDV2N3+4HZcamWMjmrsZjW090w0y1F7Rp0rWR8/qnI2Njbu7a69nawYc5YFWIPvEBz0N
vlcMXhStBkPrwHsFrSUOUlG8fLmRNQ04Henwi+J2NTW17ey1+rp+Jv0dvChoPXw4RcEdUzakTzW1
1Wyg36WJEv3Z9Vfm082P2NqOsusWpXDj4rzC0ku1l694TJl8+wtKq3Tf1+iF9jZTR3toWA7bwYuC
fvZBnjUaDA0Dbz6aKPUMlfromUbdjmYlNKO4dKmhs7OfwXf6pGB99MlKeqK5W1UV1x6K5jIikYOV
0g3gEX4OMso2n089uGFNfEzsr+h1qvmx8U+v++1Lez9KOqm5xJK7ia1JeeXX82PWv31hxFeK7oKR
rG1jzrsxMb+K2Z5xidyXdGlbaVHE/yHvZlHwa1OOyF35aPpzv4v71fxlO091X6TRZ7+6jD7y9ik9
geG4349BALjnjDrgYOwmPDN3Mmu6vnHf523X+n4zM7RdW7835UZH58r5kydMGH1dkfr0zJXb0w0A
K6nUsZ/lNJIxmMhM+FW4Yzt7fdP+z6+1942HWtvaN7xzvKOjY+V8JzJazUYcEfCg42HAode898r6
Fw5kFFS3GEwCiatUJmqrK9PmqtP2HziSW3/z7yhbk/Tir6xVi6vPfonWzeLePn2f1c2sVGhW3RYA
AABgBRW60Q+p+B9RzoHeTEFp7RMvfvBFdnFVQzPNOyrrmo6fvvj4i4e01Y1h0+xX/3j0tTjqivH6
kSxcqoU76r0TdW3tox2cxuyFJ5ynuzP5xdVPbDyUmvOt5dCouGQ+NP7rg+9rGmfLJ9Lsj4xWpW7c
ZrQF4CnedVExnk08eKTERFxD4+OXLw737BrGl7CN32tyi3Qy4Zh6co4VI1ZGLl3hL5jpNqYml3cI
v9b2DkPhWJvIJzpusTfxlYsIANzjJkyYMGnSRIYZ09f6gdja0sVPEAodiHUIGEFnZ6ew01rLnzCB
OAgnjdd0p33Y2dnS8rFe4diZe7x3T8vSx/f1o2zBwS3Z1mb/M25705pS8g0vvnu895OdS8McNyxy
Huh9h+lwRvP1TisWjq2d7cSJ9t3jYowvy2e33srb2zMTrLnn0N1yksNEwXWrfEfizgg2NtZbectg
oqNbPttJjpzWPxc5hYyWwM7m/dVub3+h//v5K//133/v/WTnL+c4rn98TIfGd3WdYyk6O4HdhAnW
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
gPcQcAAAAAAAAAAA7yHgAAAAAAAAAADeQ8ABAAAAAAAAALyHgAMAAAAAAAAAeA8BBwAAAAAAAADw
HgIOAAAAAAAAAOA9BBwAAAAAAAAAwHsIOAAAAAAAAACA9xBwAAAAAAAAAADvIeAAAAAAAAAAAN5D
wAEAAAAAAAAAvIeAAwAAAAAAAAB4DwEHAAAAAAAAAPAeAg4AAAAAAAAA4D0EHAAAAAAAAADAewg4
AAAAAAAAAID3EHAAAAAAAAAAAO8h4AAAAAAAAAAA3kPAAQAAAAAAAAC8h4ADAAAAAAAAAHgPAQcA
AAAAAAAA8B4CDgAAAAAAAADgPQQcAAAAAAAAAMB7CDgAAAAAAAAAgPcQcAAAAAAAAAAA7yHgAAAA
AAAAAADeQ8ABAAAAAAAAALyHgAMAAAAAAAAAeA8BBwAAAAAAAADwHgIOAAAAAAAAAOA9BBwAAAAA
AAAAwHsIOAAAAAAAAACA9xBwAAAAAAAAAADvIeAAAAAAAAAAAN5DwAEAAAAAAAAAvIeAAwAAAAAA
AAB4DwEHAAAAAAAAAPAeAg4AAAAAAAAA4D0EHAAAAAAAAADAewg4AAAAAAAAAID3EHAAAAAAAAAA
AO8h4AAAAAAAAAAA3kPAAQAAAAAAAAC8h4ADAAAAAAAAAHgPAQcAAAAAAAAA8B4CDgAAAAAAAADg
PQQcAAAAAAAAAMB7CDgAAAAAAAAAgPcQcAAAAAAAAAAA7yHgAAAAAAAAAADeQ8ABAAAAAAAAALyH
gAMAAAAAAAAAeA8BBwAAAAAAAADwHgIOAAAAAAAAAOA9BBwAAAAAAAAAwHsIOAAAAAAAAACA9xBw
AAAAAAAAAADvIeAAAAAAAAAAAN5DwAEAAAAAAAAAvIeAAwAAAAAAAAB4DwEHAAAAAAAAAPAeAg4A
AAAAAAAA4D0EHAAAAAAAAADAewg4AAAAAAAAAID3EHAAAAAAAAAAAO8h4AAAAAAAAAAA3kPAAQAA
AAAAAAC8h4ADAAAAAAAAAHgPAQcAAAAAAAAA8B4CDgAAAAAAAADgPQQcAAAAAAAAAMB7CDgAAAAA
AAAAgPcQcAAAAAAAAAAA7yHgAAAAAAAAAADeQ8ABAAAAAAAAALyHgAMAAAAAAAAAeA8BBwAAAAAA
AADwHgIOAAAAAAAAAOA9BBwAAAAAAAAAwHsIOAAAAAAAAACA9xBwAAAAAAAAAADvIeAAAAAAAAAA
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
```

## File: `reference/1440x900-scene.png`
SHA-256: `1f3fdf5306b29e4bd2643b93e5c1946a020f61a5a1c536b3a3c1fb964a340328`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdB2CTZeLH8Sdtk3Sk
6d4to4VCC1LUlqllD6UowwWc5z7AAeqJ3t91nutO8VTwFL1zo7jBURwMBRSwgtIiUKy0CB10j3Qm
6fi/pVhLgSYt7fv2bb+fy2GTPMmbvO+bd/zeZzhFjJosAAAAAAAA1MxBAAAAAAAAqBwBBwAAAAAA
UD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSP
gAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AA
AAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAA
AACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAA
oHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKge
AQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8AB
AAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAA
AAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAA
QPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9
Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4AD
AAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAA
AAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAA
gOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAQAAADU
joADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPg
AAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAA
AAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAA
AKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACo
HgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfA
AQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAA
AAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAA
AED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQ
PQIOAAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+A
AwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAA
AAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAA
AIDqEXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACg
egQcAAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4B
BwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEA
AAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAA
AADVI+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA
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
lFc2PyJtHKTZ2HKNlaYirbHSb635ESdpjR12jouLs/S3tBVyM7iGhfU59Gt6wclL1p6NQ3R0lLRZ
a/lIZmbW0aOZLR9pucY2KTOV5eWe9D5hYaFhrTYOZWX79520cQgMDOgvbRxarLGnbhx8fXwGRg5o
Waamxvzzzz+37ObT6GGMGjz4pI2Dxbpv/4HqFmusq6vrkJPX2MaNQ+rB8vLy5kekmSytHs7Of8xq
6Yf/yy+/Fhf/0Xmq9NsZFnOOXndSmYyMw3l5J3WBLL2Ph8cfYwZJGwfpV5+TndOyTGTkAGlFavnI
qRuHfv369u0T5uLq3L9feNMjBQWFaWm/tiwTEhLUt1+/lrPaZDJJ28+WZfz9/SIiOrQ727ffLGMX
uejBCDgAAFDYlCkTpbPKVg+Wl5t+/TW9+e6FF44dPHhQqzLSyUzLY/S4uNjYuPNaldHrnb/9dnvz
3XPOGTphQnyrMtK56Oeff9V8d8CAiMmTJ7Yqk52T/fG6z5rvSicV06a2Hmk+KmrQq6+80XxXOu+a
MWN6qzLWEbHPPPNc813pfGnunFniFFKZ2to/zitmz5mlbxHKNMnJyWkZFky/aJqfb+sL+EXFxZkt
TpkmThzXv1+/VmWk42/p9KP57jnnnCPNgVZlNA6aH37Y3Xz33HNjRo8e2aqMweD29ddbmu9KJ0IT
J45vVUY6+v/00/XNd/v36ztlyqRWZfqH91/z9rvNd6Vzs2nTprQqc87Q6JdeeqX5rnRONWvWTHGK
J598uuXdyy6bc2qZ5557QZoDzXdnzpzh7m5oVSa/0R+Zy9Qpk4OCA1uVKS01HT58uPnuhfEXRA4c
0KpM0g8//Hbkj8UxYkTceecNb1VGio22b9/ZfDdm2ND4+AtalfHw9Njw1cbmu9J56fyLzx3iu0e0
qaiitrSyMQHpE+gpbOkf5C0FHPuzbJ9xXXa+g0vYrH8+8WzLBxMSLj61ZFZ2dstcZkbCdC8vr1Zl
CgsKWkZXkyZPkNK9VmWkyLLlmecFY0dHDxncqoyUKfz440/Nd88///yRI2JblXF1cdmy9dvmu9Jp
+cSJ41uV8fXzXZ/4RfNd6dx18uQJrcr07df33Xfeb74bHBJ86sZhSHTUyy+/1nxXSgoSEi4Sp7Bn
jX3rrbdb3p1zuo1D7rHcoqI/woJp06cE+LfunKWkpOTIkaPNd8dPiJdiu1Zlasw1LbOS0aNHxAwb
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
AAAARJ6AAwAAAIg8AQcAAAAQeQIOAAAAIPIEHAAAAEDkCTgAAACAyBNwAAAAAJEn4AAAAAAiT8AB
AAAARJ6AAwAAAIg8AQcAAAAQeQIOAAAAIPIEHAAAAEDkCTgAAACAyBNwAAAAAJEn4AAAAAAiT8AB
AAAARJ6AAwAAAIg8AQcAAAAQeQIOAAAAIPIEHAAAAEDkCTgAAACAyBNwAAAAAJEn4AAAAAAiT8AB
AAAARJ6AAwAAAIg8AQcAAAAQeQIOAAAAIPIEHAAAAEDkCTgAAACAyBNwAAAAAJEn4AAAAAAiT8AB
AAAARJ6AAwAAAIg8AQcAAAAQeQIOAAAAIPIEHAAAAEDkCTgAAACAyBNwAAAAAJEn4AAAAAAiT8AB
AAAARJ6AAwAAAIg8AQcAAAAQeQIOAAAAIPIEHAAAAEDkCTgAAACAyBNwAAAAAJEn4AAAAAAiT8AB
AAAARJ6AAwAAAIg8AQcAAAAQeQIOAAAAIPIEHAAAAEDkCTgAAACAyBNwAAAAAJEn4AAAAAAiT8AB
AAAARJ6AAwAAAIg8AQcAAAAQeQIOAAAAIPIEHAAAAEDkCTgAAACAyBNwAAAAAJEn4AAAAAAiT8AB
AAAARJ6AAwAAAIg8AQcAAAAQeQIOAAAAIPIEHAAAAEDkCTgAAACAyBNwAAAAAJEn4AAAAAAiT8AB
AAAARJ6AAwAAAIg8AQcAAAAQeQIOAAAA9JQUjAAAAgpJREFUIPIEHAAAAEDkCTgAAACAyBNwAAAA
AJEn4AAAAAAiT8ABAAAARJ6AAwAAAIg8AQcAAAAQeQIOAAAAIPIEHAAAAEDkCTgAAACAyBNwAAAA
AJEn4AAAAAAiT8ABAAAARJ6AAwAAAIg8AQcAAAAQeQIOAAAAIPIEHAAAAEDkCTgAAACAyBNwAAAA
AJEn4AAAAAAiT8ABAAAARJ6AAwAAAIg8AQcAAAAQeQIOAAAAIPIEHAAAAEDkCTgAAACAyBNwAAAA
AJEn4AAAAAAiT8ABAAAARJ6AAwAAAIg8AQcAAAAQeQIOAAAAIPIEHAAAAEDkCTgAAACAyBNwAAAA
AJEn4AAAAAAiT8ABAAAARJ6AAwAAAIg8AQcAAAAQeQIOAAAAIPIEHAAAAEDkCTgAAACAyBNwAAAA
AJEn4AAAAAAiT8ABAAAARJ6AAwAAAIg8AQcAAAAQeQIOAAAAIPIEHAAAAEDkCTgAAACAyBNwAAAA
AJEn4AAAAAAiT8ABAAAARJ6AAwAAAIg8AQcAAAAQeQIOAAAAIPIEHAAAAEDkCTgAAACAyBNwAAAA
AJEn4AAAAAAiT8ABAAAARJ6AAwAAAIg8AQcAAAAQeQIOAAAAIPIEHAAAAEDkCTgAAACAyBNwAAAA
AJEn4AAAAAAiT8ABAAAARJ6AAwAAAIg8AQcAAAAQeQIOAAAAIPL+PwAAAP//XVFQXQAAAAZJREFU
AwCW0E7Dz1cRpwAAAABJRU5ErkJggg==
```

## File: `reference/390x844-demo.png`
SHA-256: `2c43673311a9f29a968c8e327fab43d55036cd46bd627bf3cd677e4e17ecc22a`

```base64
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
```

## File: `reference/README.md`
SHA-256: `fa6b694294f16846284155676d98695dcd1718a2476ec1390e363f93358363c5`

```markdown
# The Anatomy of an A — screenshot references

Headless Chromium 159.0.8154.6 on Linux; device scale 1, en-US, light color scheme.

- `1440x900-hero.png`: desktop opening.
- `1440x900-scene.png`: desktop plate 03 at 62% progress.
- `390x844-demo.png`: mobile activity with its second comparison selected.
```
