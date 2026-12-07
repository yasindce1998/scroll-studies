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
2. In the extracted directory, use Node 26.10.0 and npm 11.19.1. Run `npm ci`, `npm run lint`, and `npm run build`. Run `npm run preview` for manual use.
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
SHA-256: `0c8409cd99db4474b8799cefe1cb1d9661f3cd7071b36c87968ffb66b9ece5ed`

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
nav a { padding-block: .35rem; }
.hero { padding-block: clamp(2.5rem, 8vh, 7rem); min-height: min(780px, 86svh); display: grid; gap: clamp(1.5rem, 4.5vw, 5rem); grid-template-columns: minmax(0, .87fr) minmax(0, 1.13fr); align-items: center; }
.hero h1 { font: var(--weight) clamp(3.3rem, 7.8vw, 8.4rem)/.92 var(--display); letter-spacing: -.063em; overflow-wrap: anywhere; margin-block: .45rem .26em; }
.deck { font-size: clamp(1rem, 1.5vw, 1.38rem); max-width: 36ch; }
.eyebrow, figcaption, .colophon { font: bold .75rem/1.5 monospace; letter-spacing: .1em; text-transform: uppercase; }
.eyebrow { color: var(--accent); }
.start { display: inline-block; margin-top: 1.6rem; padding: .65rem .9rem; background: var(--ink); color: var(--paper); text-decoration: none; font-weight: bold; }
.illustration { display: block; width: 100%; height: auto; }
figcaption { border-top: 1px solid var(--rule); margin-top: .8rem; padding-top: .5rem; }
.feature .hero { grid-template-columns: minmax(0, 1.12fr) minmax(0, .88fr); }
.feature .hero figure { grid-row: 1; grid-column: 1; }
.feature .hero-copy { grid-row: 1; grid-column: 2; }
.poster .hero { display: block; position: relative; }
.poster .hero-copy { display: grid; grid-template-columns: minmax(0, 1.7fr) minmax(0, .7fr); column-gap: 1.5rem; align-items: end; }
.poster .hero-copy .eyebrow { grid-column: 1 / -1; }
.poster .hero-copy h1 { grid-column: 1; grid-row: 2 / span 2; margin-bottom: .4rem; }
.poster .hero-copy .start { justify-self: start; margin-block: .75rem .5rem; }
.poster .hero figure { width: min(100%, 840px); margin: 1.35rem auto 0; }
.poster .hero figure .illustration { max-height: 53svh; background: var(--mat); }
.divider { padding-block: 1.3rem 2.25rem; border-top: 1px solid var(--rule); }
h2 { font: var(--weight) clamp(2.1rem, 5vw, 5rem)/1 var(--display); letter-spacing: -.04em; overflow-wrap: anywhere; margin-block: .3em; }
.rail { height: 370svh; }
.stage { height: 100svh; position: sticky; top: 0; background: var(--mat); color: var(--light); display: grid; align-items: center; }
.stage-layout { display: grid; grid-template-columns: minmax(0, .64fr) minmax(0, 1.36fr); align-items: center; gap: clamp(1rem, 3vw, 3rem); }
.stage .eyebrow { color: inherit; }
.scene-title { font: var(--weight) clamp(2.25rem, 4.6vw, 5.25rem)/1 var(--display); letter-spacing: -.045em; margin-block: .25em; overflow-wrap: anywhere; }
.scene-copy p:last-of-type { max-width: 35ch; }
.scene-art { position: relative; }
.overprint { position: absolute; inset: 0; }
.meter { margin-top: 1.5rem; max-width: 18rem; height: 3px; background: color-mix(in srgb, currentColor 35%, transparent); }
.meter i { display: block; height: 100%; background: currentColor; }
.notes { padding-block: 1.4rem; }
summary { cursor: pointer; font-weight: bold; }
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
.choices input { margin: 0; flex: none; accent-color: var(--accent); }
.choices label:has(:checked) { background: var(--wash); border-color: var(--ink); }
.choices span, .readout, .sources p, td, th { overflow-wrap: anywhere; }
.readout { margin-top: .7rem; }
.tool { border-top: 1px solid var(--rule); margin-top: 1rem; padding-top: .75rem; }
.tool button { min-height: 44px; background: var(--ink); color: var(--paper); padding: .5rem .8rem; border: 1px solid var(--ink); cursor: pointer; }
.tool button:focus-visible, .start:focus-visible { outline-color: var(--ink); }
.tool p, .tool fieldset { margin-top: .6rem; }
.sliders { display: grid; gap: .7rem; }
.sliders label { display: grid; gap: .2rem; }
.sliders input { width: min(100%, 25rem); accent-color: var(--accent); }
.sources { padding-block: clamp(2rem, 7vw, 6rem); }
.sources p { max-width: 72ch; }
.sources ul { padding-left: 1.2rem; }
table { width: min(100%, 48rem); border-collapse: collapse; margin-block: 1rem; }
caption { text-align: left; font-weight: bold; margin-bottom: .5rem; }
th, td { text-align: left; border-bottom: 1px solid var(--rule); padding: .35rem .35rem .35rem 0; font-size: clamp(.76rem, 2vw, .96rem); vertical-align: top; }
.colophon { border-top: 1px solid var(--rule); padding-block: 1rem; }
@media (max-width: 959px), (max-height: 679px), (prefers-reduced-motion: reduce) {
  .rail { display: none; }
}
@media (max-width: 719px) {
  .hero, .feature .hero, .poster .hero-copy, .demo-layout, .notes ol { display: grid; grid-template-columns: minmax(0, 1fr); }
  .hero { min-height: 0; }
  .feature .hero figure, .feature .hero-copy, .poster .hero-copy h1 { grid-area: auto; }
  .poster .hero figure .illustration { max-height: none; }
  .hero h1 { font-size: clamp(2.6rem, 11.7vw, 5.3rem); }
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
SHA-256: `e76c3d3a6c03384e8d6607543adbb73328819b827e5cbb2787de1ad9699aadec`

```json
{
  "name": "scroll-studies-anatomy-of-an-a",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "engines": {
    "node": ">=26.10.0"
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
SHA-256: `601ee63742853b1fc689cb8ccd15453bb1a6dfd59bf6c79fae975c5afe9551a8`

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
        "node": ">=26.10.0"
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
SHA-256: `feb1a3912093a625e0babc5321c11ddd088d7b84d6754126b0492e288646fd01`

```base64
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
yeWb0safPXvO5Zt3T57k7+d3+ebBQ9HLl60ou25nb3/fvZPd3d0uP7pt+44NUZvKrrvo9ZOn3HXl
poiMXLdnz96y676+PhMmjtdpr9gUC5ccO3ZpUzSoX3/UbcOv2BSmtWvXx8cnXtoULUOHDhl0+YXS
r/n77zPT0zOeGB5oa2vuZB/7Y0sDjmZ1fW72hKb1vKV/D543t7KAnZ3NtOGBL/x61s/f7447xl65
Kf5esPjE8RNl1xs2bDh27KjLD0mb4q+/5sXFXSi72apVi8GDB15+VNoUv/02IyMjs+xm1y6de4Z3
v/xodrbh559/NZku1Unp379v27Zhlx9NTkmd/r9fL9+8bfTIxiGNLt88dfrMvLl/X745ZcrdPj7e
l2/u339w5crVZde1Ws29995zce6PSzZv3ipdyq67urlOvnuS4xWfiq1bt6WkbC+77l+6KcZfOe/G
/HkLT546VXY9pFGj0WNGXn7IZCr48885Fy4klN0MC2s1cGD/KzfFr7/+cbliTvfuXaXL5UezsrP/
9/Mv0hLKbg4Y2L9NWKt/N0Vy8vTpv1++Ke2gGjVqePnmiZOn/p6/8PJNaYW9vDz/3RT7DqxcFfnP
ptDee99kV5d/N8XGTVu2btlWdl364tx118QrN8WKFasOHDhUdl3a/4y/feyVm2LevL9PnTpTdr1x
40a33XbVppg1+6/EhEtfkDZtwwb073v50by8PGlTZGVll93s0aNbt25d/t0UWVnSp0La2wjUVvTg
AAAAuEpJ6UyVVxUUsLH5tyqezXUF8kqLFl7x1OsetrnxMy/9rCtvlFT8tdeckLepTNm+a1979c2S
K25eXw7w2t/v6ptXrca1Ly256sU25Tfdr39xyRVrVd4rr1nwtb/d1bUmbK76QSW212yZK369khts
4vLX48rrJZfTjevX6gYbwsamY4hz91BXYSHFN99ktralzQGTJYoID2jr0TzY0eb6z8zNN1RJ6Wa9
aktd+9qrPjPXL6D4Zg9euxpX37zm23TN59zmqq/AdR/yK1epUp9FcdWirv9E2YibfimkNbQp9ytz
5YrYXLvkcncdojzX7A3K2QvdaA3Lfe9sbvq+l4jiq/eLJeW+FriKTVxaigAAADVF+JA7hEX5+nql
p2cqN4uKl5dHYqJSRyOurnpFZ1Hx9/dNTkpRbhYVFxd9SkqaUIaHh5uis6gEBfnHxSUIZTg6OkiX
tLQMoQzpY5mTk6vcLCoBAb6Xe3Dc0F/PNQ0JdBRme3520ppDed89e1ufDo1v+IQFUYef+2bpbR30
L43yEmbbf9ow5YuTwgx2dnbePp6JCclCGdJ3SmpNZ2cZhDL8/Hyk76xys6i4u7smJ6cKZUgLV3QW
lcBAvwsXkpSbRUWvd0pNTRfK8PR0z8vLV24WFUV3mObw9HBfMOM7oR704AAAAACsyNAOHhZJNyRN
/bXSvz8v3XXDVmVhUdH0ZTulK80CLFM+I6yhvncri3U8AYDKIuAAAAAArIVWY/PIsABhIbd1cPF3
t98Zfe6dX9cWFF7VrcBUUPjKD6uOxCTV97Ef3FYvLGRaaekQAQDVgiKjAAAAgLWY0NPb310rLMRD
b/fpnT5Tf0r4bfnuTfvPjOvTur6/Z2FJ0bmEzD9W7o5PyfZwtv3vnb5OWotlEvV8HUZ39Z67mVHw
AKoBAQcAAABgFVyd7O4b4Ccsqom/du4TgW/MS91yIu2DP9Zf+VC/lk4vjvB0c7ITFvXIEP+lO9Py
TIrUpgGAchBwAAAAAFbhgQH+egfLH5976e2/mOy3/WTe4fPGYwkmOxubJgHaNnV1beo7CAW4Odvf
09f32+XWWDERQM1GwAEAAABUv0BPzfieFpjK5GY6hzhKF1El7u7tO3tjSrpBkdmXAOBmKAEEAAAA
VL9pw4M0djXk4FyntX10qMVKpQJABdGD45J7H33h5OkYYQnt27b87J2XBQAAAFAxzYMdB7R1FzXI
yM6ev65NjE02CQCoKvTgKBUTG2epdEOye++hxORUAQAAAFTMc6ODRM1ia2vzzG017ZcCYOUIOEot
WblWWNSqtRsFAAAAUAERLVzDGupFjdMj1K1jiLMAgKrCEBVRVFRs8TxiyYq1d90+SgAXTXv+zX0H
o0Xl+fl6z/nlKwEAAGq0J0YGihrq8ZFBd35yXABAlaAHh9i+a29GZpawqAuJSYePnhAAAABAuUZ3
86rnq8h0rdYgtI7ToPYeAgCqBAGHWLV2k1DAyjUbBAAAAHBzjlrbhwfX8NlGHh8eYE+bA0CVqO07
m9zcvA1bdggFRK7fXFDI1N8AAAC4qcl9fDxdaviYcT937YRwHwEAyqvtAcfq9ZsLi4qEAgw5uZu2
7hIAAADAjXjo7e/s7SdqgQcG+el19OIAoLjavqNZqeR0J6vXKTL4BQAAADXAw0MDnGpHs1/vYP/A
IH8BAAqr1QFH3IXEQ9HHhGK27NiTlW0QAAAAwNXq+mhv6+wpao07wr193ZjAEYCyanXAsXx1lFBS
cXExpUYBAABwvadGBtna2ohaQ2Nn+8SIGjsbLgArUXsDjpKSkuWR64TCVik5BAYAAABq1DxIE97S
TdQyg9p7Ng92FACgmNobcOw9eCQ5JV0o7NjJMzGxcQIAAAD4x9S+tS7dKPPc6CABAIqpvQHHijXK
jk+5bNkqxfuJAAAAQC0GtHUP8deIWimsob5HqKsAAGXU0oDDaDRFbdomqsSKNRuKiooFAAAAaj17
W/HosFo9n8jTowJtalHtEQBVqpYGHOs2bcvLM4oqkZGZtXPvfgEAAIBa745wnyBPnajF6vk63NbZ
SwCAAmrpXE1VXPtzReTGLh3aCgAAVMje3t7bW8HJLG1tbQMCfIUybC6eKXZxcRbKkFbe189bKENa
dxsbJTeOrY2jo4Obm4tQhrT+ir6zii5femd1Ok1JibAsJ63N1MF+otZ7dHjQ7jh7U+GNt28V7BP0
zk5CGaX7BF8F45sq2DiurnqhDGmf4+/vI5Sh9A7T1tbGwUHn7q7UACtL7dByc/MyM7NFLVYbA47E
5NRdew+KKrRp207po+bkRNVoAID6FBYWZWZmFRQUCgXY29t5eLglJ6cJZUjRRklJicGQK5Th5+ed
kpKm0FhUrU7jondOTc0QypCO1E0mU25uvlCGdLCelJRi8YygjKOjTmpspKdnCWV4erpJB2/5+SZh
UdOG+zvram8JvMvcnW0HtrD5aVXy9Q9J+wRPT/ekpFShjLK4Mzs7RyhDSjfS0jKk3aZQgEZjLyWS
KYrNkyAtvLCwMCcnTyhDSjeSk1OLixXZKeh0Wmdnx7S0TKEMD3fXfKNRuUEAAQE+iYkpwmwlCu1z
1aM2Bhyr120SVctkKojcsGXEoL4CAAD1KSm+SCiguNjm4r9KFauSDvWkg2klly+Ki5TaOCXFpUeq
6t04EuXKkBUrvnGExTeOr5v9hHCl+vuozt29fedsSkk3XJucFhXZlCi5TyhtXdso+8kpKlJuh1kT
9gkKtcAV3zhCKLxxbBTd8rVHbQw4Vq7dIGTx8fIsKCzMyJRzriBy3WbVBRz5+fl7D0bHX0hKTEqJ
T0y6kFB6KSwq9vZ09/L08PJw9/LyCGlYv2uHMHf3qp7qLCY2LiEpOT0jKytbuuRkpGdlGrKzsw3S
uRaj9D+TKd9oMhrzpZBVq9O66p1dnJ31pRz1zk4uer2bq0v9usGNG9UPDqzVVb4q7nz8hd37Dp+P
u5Cdk2PIyTVkG7IMudkGg0G6nZcnnWC8dHHRS5vXxdnRxcWlUYM6Hdq2dndTcaX0bEPOvgPR5+Iv
xMcnxCcmn49PSEhMlj480jlPT3e3enWCpEvTxo1aNm8sLGf3vkNlP0j6uiVc/OplZGT6+XpL+x8v
T3dPD/e6wYFdO7UL9FeqByYAQCHThgdq7Oi+cYmTzvahQX7vzo0TAGA5tS7gOHr89NlYmXvS3uFd
jSbTwqWrReXtOxgddyExKMAyoy6NRtMfcxYKWUKbNurasV05T5ByjY1bd0dt2b5t516TqeD6J0it
L+ly5T3NmjTs1K5Nn/AuDevXFQo4dvL06TOxsecvxJ6PO3s+PvZcfMVfazKaUqRL6o378jk5OTRu
2CCkYb3GDeu3DQsN8KPR+K/0jMxdew/t3n9wz/7DUnu7nGdKQYB0ueFDUgTWPqxFuzYt2rYKdXBw
EBY1Y85CKckSlSfFc6OG9i/nCYeOHF+ycu2yVeuvfygzK1u6SLuRvQeiy+7x9fEeOqCXdJGuCLnS
0jOWrFj799JVqWk36IsuhYzS5fLNz7/7pW6dwC4d2nbv0l7asKLCXnvv83Ubt4rKkwcuKL4AABAA
SURBVGKd+X98q7FX5E/G2MmPJiXL6ZPZtnXo5++/KgBADRoFOAzpoGAtGzW6rav3H1HJsckWHgcE
oDardQHH8sj1Qq6+4d2MJqO8gEOU9hzZeO+kscISpJzl15nzhCxjRgy6WcAh5Qi/zf57+659N8w1
yiHFRtLlt9nze/fsKv2O9eoGCfOYCgqij544cPjYoehjB6OP5+QqNXY6Nzd//6Ej0qXsZusWzQb0
6SH9Fi76ypWj+/HX2b//uUBYmtSmDR9yh5Br7q9fyWhy5xuNUkt76ar1p86cFWY7eTpGuvz591Lp
ers2LUcM6tsnvKuwkFlzF2dlG0TlNWpQ72YBx6IVa/5etPJUTKyoMKlxPn3GXOkybGCfuyfc5u9b
uepZBw4fnbdoZWVzBynmky5//b20VWizqVPukD66FXnVmBED5QUcUqYTtWlbv149hKVFHzspL92Q
DO4XIQBAJZ4bbe7RUc1jZ2fz+Iigp38+IwDAQmpXwFFQWCi7AIevt1fzpo1KSko83N2kM9ui8lZG
brBUwGFx0pb5deb8GXMWmDlWVmo7rd+0bUDvHvdMGiu7u8qf85d+/dPvojpITU3p8vGXP0V079Qn
vFvvnl1EbZKSmia1tKUWfras1OCW9uw7JF1++v3P8aOGDunfS6vVCGsixUmvvfd59LETQq4lK9eu
Wrfx9Rce79GlQ0Wen5eX/95n367ftF2Y4WD00Ueffb1z+7D7J9/eNKRh+U+WcpCQhvWlyElU3uKV
65QIONZtkBO4SBwcHKQsUgCAGnRv7tKxsVKz1aha71ZuYQ2c9p9R6lQWgNqmdo0D3LJ9jyFH5g50
YL9wcXHypH69ugtZLiQmXe4pYFVOnIq5/9EXfps93yKVwKQMaOXajZMfembvwWghS3KqUrX0Ky5q
847X3vvv+CmPHT1+WtQCZ86ee+eTb26fMm3GnIUKpRuXnY9L+PTrn8fc/fBPv/8lLytUwubtu+95
+Dlz0o0yJlPBS299Mmvekls+88zZ8/c+9qKZ6cZl23fvf2Da/62IjLrlM8cMHyhk2bv/sLQTE5a2
Tu4W6B/RXafTCgCwejY24pnb6L5xU8+ODhYAYCG1K+BYJbe8qCjtCx1edqVvRDch14pI+SughMKi
op//mDP1iZfOxJ4XFiU185579YNDR44LNUtITH746VdmzV1cs+dbkj4Dkx96duWaDQWFiswBeUOZ
Wdm/zZp/x33Tdu45IKqV9Ft/9s3/XnzjI0uNhJI+Ld/+/MeHn/9QTilsKQR84In/i4u/ICzqvc++
u2XG0b93DxcXmfPbL1waKSzq0JET8senDOglAEANRnb2rOdr4SpUNUloHaf+bdwFAFhCLQo4srIN
W3fsFbI0rF83ODCg7Hpo0xBfby8hy9qNW4xGKyqk9NJbH/86c54UcwgFGI3Gp15694SszvDWQ9o4
3/5vxtMvv5tvVGrW62qUn5//f29+LLuei/ny8ozPvPLe7PmLRfV56a1P/16ySljakpVrn3/tg9zc
G8wk/+nXP7/z8dcmBXYFUrby7qffbty6q5znaLUa2TM6LV21zrITmMkrCCKpExxg2clrAEAhWo3N
o0MDBco1bUSAPdPLALCEWrQvWbV2o+yWfO/wq2oxDOgjcyC61JyL2rJDWAGpIfT6+1/ITnwqSGo/
v/XBlwoFKFVp196Dr7333xrWjyMxKWXqk69s2rZLVCtpq37z04w3P/zSVFC50rYW8dHnP27buUco
Y/vu/VKWcc2dr7772QK5hYor6P3/fpeWnlHOE8aOHGRjYyMqr7TU6GZL7sEi128WsgwbqLJZtwHU
Wnf38vV0qXVF/SsryFM3rof8mcgA4LJaFHCsXLtRyDWoT/iVN/uYMUpltRmrYUGffPXT2g1bhPJi
zsX9NvtvoX5SGPTTb3+KmuLw0RP3T3vxzNlzwjpIDd3Hn38zIzNLVKFZcxcvXrlGKGnVuk2Hjvxb
12PeohWWKrpRjuxsw/v//aGcJ3h5ekR07yRkWbZqnbCQQ9HH5BVhkdKZwX17CgCweq5Odvf0k1lz
vbZ5cKC/XkcvDgDmqi37kZjYuGMnZFaLbN60kZ/vVaFySIN6sqcI2bn3oPmFFeWdfb382h9/nb1o
ubLtuiv9Pnu+9TSkzfH7nwtWWkc+Zab4hKRnXnpXOhsvrImUuTz/+geVqgMi+4sgvVAKGr793wyh
vMudOI4eP/31j1U0PdC2nXtWlTtj1Gi5pUa3796fnJIuLGHtxm1Clh5d2ru7uwkAsHoPD/F3otFe
MW7O9lMGEAYBMFdt2ecuXy3/rGOfnjforzGob7iQpbi4eHkFZjoonzljJTZs2Sk11EUVKioq/vHX
GtL34aMvf8xSeJIRpeXk5D798ns5eXnC+hw5durDz3+o+PNlfxESk1Pe/vgrUSVOno5Zvnq99LF5
5d1Pq3K41g+/zC7n0TatQuvVlVnSf+EyCwyxkd67NVEyO5EN6tdLAIDVq+ujHdOVYReVMLGnj68b
w3kAmKVWBBzSkfRyM6Yv6dfrBgFH317yR6ksW71eVB/ZcxaYY/P23ZY661u9TEbTzDmLhGpJYdOL
b35s8ck7LGjlmg1/zl8qFJadbTCZqq7kx/e/zH77o68Sk6r0qyd907ft2lfOE8bfNkTIsnTVWvNL
jR6UOz7FzdWle+d2AgCs3rRhgXZ28rvc1kI6re0jQwMEAJihVgQc23fvlz22v23rUC9Pj+vvDw4M
aBrSQMgSey7+2IlTojaRMialix1Umb+XrlRvJ47/fjd938FoYd2++fmPXXsPihokLT2j/KxBIYuX
lzer68De4fLmi01Ny9iyw9zKrOvkjk8Z0j/C1pb+3gCsXVgDpz5hTH1aaUM7eDby1wkAkKtWdAOT
zgkLuXr37Hqzh/qEdzt28oyQZcWajU0bNxK1idTWumfCaAu2TIKD/Fs0a9KiWeP6dYMcdA4Opf/X
Ouh0pVd0OqlJmZWdYzAY0jOzMzOzMrOzY86e37pzr/nZRF6e8c/5Sx6YfIdQm/2HjixUeP4Oi5Di
sLc//vrP/32h02kFzLBpW2nPKR9vjxs+qtVqhg3sPWuunDl6l65c16NLByGX9Bav3SBzgtgh/XsL
ALB6z44OFqg8W1ubp28LfHWuueXqANRaNT/gyM3N27h1p5BFao33Di8n4Ogqu0ihlLk8+sDddnbW
eB7S2dHR3d3Vw8PdkG1ITk3Pyc0VliCd9ZXyhe6d2wszBPr7SpFTq9AmLUKbupV78tnTw126XH//
oehjcxetNHMGmbmLlo+/baibq4tQla9++E1YgoveeVC/COmtlLawu5uLu5trivTuZmVfuJC0JmrL
2o0yG65XkvIpaSNPGjdSVAdHR52Xh/QNcE9LT4+7kCiqioe7m7RJ7e3tLiQkWaSXUOnovNXr7p4w
+mZPGDN84Ox5S2SUMtmyY0850cktSVmbvPEpLZs3kV06BACqTL8wt9A6TgKydAzRt2uQvzxBAIAM
NT/gWLNxi+zB9p3atS6nFe3n690ytKnUYBaVZ8jJ3bJ9d89uHYXV8PX2klqtQwf2CvDzvfL+k2fO
/jF7wbpN28ypbFpm64498gIOKdfoG9EtvHunpiENhXmkt0y6TJk45vUPvjh15qyQJS/PuGHrjuED
+wr1iNq8Q3aHo8v0zk7Tpk6WPifX3O/t5SldQhrUkz7STz1636y5i2fMWSjMM3Pu4hGD+0lhiqhC
Qwf0HjNykPSLXHmn1BpfvW6TchMPSd+4MSMGDR3Y29nJ8fKdicmpm7bu/G3232ZOurRlx95yAg5f
H2/pLduweYeoJGlvsGzV2skTxwhZZI9PGdQ/QgCA1XtsWKCAGR7o47Zi23mzDzwB1EY1P+BYtWaT
kKt3zy7lP6FveFd5AYdk5bqNVhJwaOzt77p91J133GZvZ3f9o1Jj7/UXHx9/bOibH3wRn5AkzHA6
pnKTxUon0gf2CR86oJfFh/NIJ4Gnf/3Bc69+sG3XXiHLgUPHrgw4Hph8RzmDVqY9/6a8yhdSiDbn
F8tM9vHzb+ZOZNOjS4dnpz3gcavpOV1d9FOnTAjv1umtj748Hy///Et2tmH2/CUP3H27qBK9enR+
9MHJvt6e1z8U1rK5dOnWuf0Lr38oLMrBwWHqPXdI6cb1D/n5eEn3S7neK+98JiUsQq5TMbHlP2H0
8EEyAg7JklWlfUNkzNQrhSPrN20XlafVavpHdBcAYN1u7+ldx4cqEmap76MZ1tFj8Y6aUJ8eQBWr
4aXapLOgstsGUms/onvn8p/Tr3cP2UUltmzbbQ21Kv39fH744t17Jo29YbpxWWjTkP999YHsuqpl
TsVUtMdEo/p1n3rkvgV/fC/9q1yxkpeeeVhekUVx8ay+UI+lK9fFnIsTZujTs+s7rzx9y3TjsuZN
G3310euB/r7CDHMWLJddHrhSpI/Zm//35A3Tjcu6dWr3f08/LCxH2pi/f//JDdONy9zdXN9/7dk6
wfJLyhuNxvPlTprTrrXM+WITk1K2794vKm/vQZnjU/qEd3V0dBAAYMX0Otv/DPIXMNvDQwK0Guag
AVBpNTzgWLZqnZCrW5f2Tlf0GL8hNxd927BQIUthUVHk+s2iWnl5un/27stSmlCRJ0tb4+1XntE7
yx9TmpdnrEgfkEnjRkz/5sNRQ/sr3Zhxc3W5d9JYIUtCYrIUnwmVmD5jrjBDjy4dXn/x8cqeq/f0
cP/svZfdK5yJXC8/P/+32X8LhQ3sGy592CryzEF9w68ZwCWbtDHfeulJPx+vWz7T2dnpP1MmCTMc
PxlT/hPGjZI7X+zKtaLy1m2UXV60lwAA6za5r6+bc60o4a80P3ftpAgfAQCVVMMDjhWR8udP6XPz
8qJXKmealVtauVb+6plPq9N+8f6rQQF+FX+J1B6bPEHmqPsyp07fuhOHhxlN4soa0KenVqMRsuzZ
f1iowcatu5JS5GcxTk4Ozz/5HyGLFAc8fJ9ZjfOlq9ZKUaBQjPT5f/qReyv+/KEDLTOFx53jR7Zu
0ayCT+7ZtUNwkPzzgafP3mJo2KA+4c6Otwhzb2jztt0ZleyLIXv+FH8/nzatZKbJAFA1fN3s7+xl
mRwckin9fF2d7AQAVEZNDjgOHD56IVFmzQhHR133ThUqh9kvvFv5gzvKceTYqaqco+Eak+8YXSe4
0kWwhg3qo9XKTAQk5rS0leCidw5pWE/IcvDwUaEGe/YfEmaYPGGsm9yBPOJir4fGjeoLufLyjEeP
nRSKmXLnOAeHSnQUatfaAm1sFxf9neNHVeolPbvKr9eTmJRS/hOkb/SIIXIq5krZ09LV6yvzitJY
MFvW0LxhA/sIALBuDw0J1Glr+LnDqqR3sGe8D4DKqsl7YXO6b/To0kGn01bkmU5Ojh3btxZyLVkh
p4+3+QL9fe8YM0xUnrOTYzMzimLk5OYJK3PD2WQrIvZ8vFCD3XsPCrmkxv/oYQOEeSaNN2vRGkg9
AAAQAElEQVS2111mrH/56gQHDOjdo1IvkeIwGWU1ryGlG5UdftW1Y1shV15+/i2fM2bEIHm/14Kl
qyv1fHnjU6R1u37uHgCwKo0CHEZ29hSwqHHdvQM95Z9XA1AL1diAw2g0rdkgv8JFn/BuFX+yOaNU
Vq3bUFIds2DdMWa4xl7mGFHzTsjfuq1VxdxcXYQshpxcYfXSMzLNKS8a0b1TBZO+cvTs2tHRUX49
+T0H5ExAUxHjRla69oSU+NSvI6ck52XS927E4Ep3lzBnguTcCqSKvj7ePbrImcI5MSll976KdhEq
KipeJ2v+lM7tw8ovAQsA1e6J4UwNa3l2djaPj2DDAqiEGhtwbNy6Iy/PKGRx0Tt36VCJ86W9e3SR
PWojOSW94s0DC6pghZEbql83WMhVkZPJVczOVuYJ+WxDtrB623ftE2YY2KenMJvUpO/TsxKJ4TUO
Rh+V8kqhgFvOA31DgZUpW3O99m1aOjtVuuCFo6ODtF8SsuTmVuhLN3r4ICHL4gp3Q9t7QOb4lEH9
6b4BwKp1DHHuHuoqoID+bTyaB8spFAWgdqqxdZ5Xrd0k5Iro3tnOrhLRj3SKu1undutlnZkUpUNp
ojq0bSWqUK8enV3NqKrg4Sb/T7hlh6icj78QExt3Li7h7LnzCQlJufn5RmOBxGgySleMpgLpP0Ix
qujBYU585u7mKrXGhSUM6NtzqdwpjaTT/nsPHq5U5lgRrUKbyeu8o5cbNJTp0U1mNQ1pbbMNOaLy
8vIq9KWT3ut6dYPOxla6v8+GzdulFatI/rJuwzZRec5OTuaUIAGAKvDsaPnnfnBLz40OmvKFggW5
ANQkNTPgSM/I3LHngJCrb0Slzzb37tlVdsCxfvP2px65z8mp6sLpDu3kFw2RuLrKD0fM7MGRm5sn
vbO7pBPBR06ciokV1Up2F6GqdCrmnJBLavGaX2+iTOvQZra2tsXFxUKWMzHnLR5whLVsKmQxJxyU
tG3ZXMhSqWKoV8qp8LiwsSMGf/LVT6KSCouKlq1ed/ttt6jpIwVV67fI2UkO6hcuezwdAFSBoR08
QgLpYqCgsIb63q3d1h2o3LxdAGqnmnnUuGLNRtlNKQ93t3ZhLUQl9ejawdFRJ6/FazIVSOHIkAG9
RFVpGtJAmMFBJ7OhJSkukvO+nI9PWLdx2+69B5QrxyBPWnqG7BqlVSM9I0PIJWOSnZuxs7MNCvQ7
d/6CkCU9w/LHNHXlltJwcJBfT0RqqMveqg5yi6GUlFR0nt2BfXp89/OMnLxKd7NasHTNLQOO3fsO
yhufMmpIfwEA1kqrsXl0WIBQlZjEfAetjb+H/D9nVe/x4YEEHAAqombW4Fi6Sv7UJH3Cu8o4ay21
W3p2kd+JetVa+RO+VJa9nV3D+nWFGcxp4FVWckr6x1/8cNfUp378dba1pRuSrGw5QwaqTElJSWqa
GQFHoCWP2IID5c/0pkTA0bBeHSGLTiO/nHvD+jJ/qERrdrXXW3JwcBg2SM5srHHxFw7catZkKaMU
lSelsfXqmlXVFQAUNaGnt5+74vtny/pwftwXSxKEqtT10Y3r7iUA4FZqYA+OYydPx56TP3+njPEp
ZaRkZNU6mYU/pKZ7YnKqn09V7LgbNqhrZn9v2RVVKyUr2zDjrwXzlqwyKVNg0iKscFKYK2VmZgkz
eHt7CMvx9pA/C0aGeb/IDdWT24PDzt5OyGVOgd4Sub3SKmXcqMF/LVgmY2qnxSvWtm7R7GaPFhUV
b9i6U1Te4P69BKyAlPtLe35bW0VOitjZ2UnL1ykW4UnfWdviEuWWL50TkfLHYmW+oRqNtNkV3Di2
drYajb1OyfxUuYVLay59JhXcOLY20o8of3/o6mh73wD58X212HUqZ2+MUQjjqQRjI381deJ4ZEjA
6gOGPJO5kw/aX/w7ruA+ofQ7qykqkn+0UA57e3tF9wl2drYlJYrvExSaQVKrVXqfULrDLC629h1m
UVFRYWFFe+/WSDUw4Fi5ZqOQy9fbq2XzJkKWzh3auuid5VUBlKyMjLp7wmihPPNjFOlgVCjsdEzs
s6+8n5yaJmCGNPM6Pjg7WnJEsZOT/JFNaZbuweHqopf9J8TeTv5u09eMb19BQaFQnq+Pd7dO7TZv
3y0qad2GrdOmTr5ZqdEde/bJGJ8itaj79+4hYAWkozonZ6eSYkUOSaV0Q1q+i3nVbcohNWZKLrYK
hDKkldfrnRSa8F1qyUjrr9zGkQ7W7e3sNBrFzlvYCOVWXkpn7BT95GjsHW2kxlJ5EcDU/u56B8UP
iixICuJ+iMwq22jfr8748C6z5gWrYq7O9vcNDPh1vbnnPMoCDuWOZqWvrbOzgvsEac0V/djb2xdL
ewahDGmHr3dxFkptHFs7e1tFd5jSTkerVSzgsNAOUzr/WliogpkQlFPTAg7pPGHk+s1Crn69ugu5
pMgzonvnJStljo5Zump91QQc5f+prgiNvbJ/y/cciP6/Nz+s4NyWKEd6ulkHAdKfZ2E5zmaU0c3I
tHDA4WDGt8CcHkzm1BKusu5CY0YMkhFwmAoKVq3dKL32ho+uk1WDuUeXji7mzVkDS5FOB2WkZyqU
skmNDS8vj5QUpRJtV1d9cXGJwaDUiEJ/f9+01IwiZXpwSFGsdLyr3Mbx8HAzGk25Fp3g7EpBQf7K
rbyjo4N0STNjJGb5pI9lTk7p/Gw3e0Kgp2Z0Z7PG/Fa9pbtSdx1JLLsemSI2tXfoEeom1GNsJ9f/
rTifbjBrX1TahrQR2VlyykJVhJ+fT1paprTbFAqQ4kh3d1flvlbSwqVdfY5iEwUGBvqlpqQr1IND
auNIcXNqarpQhqenu3QwptzxmKI7zFqlptXg2LJjjzm92fv2kjk+5dLLw+W//EJi0qHoY0J5jmaU
CC2jUC/lMms3bHnmpXdINywiNcOswz5ni87sY05ckpGRLSxKq5MfUpgzRMXJjE4xpsICUSU6tG0l
r+zF4hU3jndLx6dslhNwDK3C0ssAUFnThlusFHfVMJqKv156VbXvj/+OK1amZ5ZCdFrbR4eqrKQr
gCpW03pwrF4nf3yKu5trdnbOnv2HRTVZsXZjy1CZU1dWnM7B3I5VNooFHMdOnn79/S8ELMTMk3KW
rSarM2NpBYWF0u9iwamUHcyO+WT+XIfq+bmVNWb4oE+//llU0umY2OhjJ0Obhlxz//Zde2VElt5e
HlLUIgDAKjUPdhzQ1pKVqqrAzA3JSZlX9X2ITTYt3J52W1c1Fe8c2dnz17WJ0poLALiRGhVwZGUb
Nm3dJeTKyMx64sW3RPVZG7Xl8f/co7FX9k1RqFeY+aTTvO9+/I2A5Tg7mTXGJD8v30FnsYzDzGKx
jo6WjAas9ltgJQb17fn9/2bKmC928fI11wcc8sanDB3YR8aEVgBQNZ4brbIJnjJzCqevTrz+/q+W
XhjS3kOnVU2fbltbm2dvC3rshzMCAG6kRg1RWRO1pbBIxTVjDTm5G7fsEFZPoTbHn38vORN7XsBy
3FzNqlSUe/OBxzLIaC1f5uqip61blRwcHIYM7C0qb82GrdeMTS0oLNy4Vc5ubfigvgIArFJEC9ew
hkoVMlTI9ysSDMYbVIpJNxT+vj5JqEr3ULeOIVRoAnBjNaoHx8o1G4TKrVizqU+4WXVA1OuPPxcI
S/P0cPdwdyu/TuG5uPhUxUqUVS83Nxdhhtw8S5adyzOjroqZvwhkuP22IXMWLBOVlJ+fv3r9phGD
+12+Z/uufTLGp7Rr09LXW/68wgCgqCdGqqz6Rlya8a/NKTd7dHpk0rju3m7OamoUPDs6ePyHVVG6
DoDq1JyAI+5CYvSxk0Llduzel56RKbXJRS2zeftugyUqNnds17pfRLeQhvW9PN2ldKMiL/n4ix8W
rZA5942Vc3M1KxfIt2iZaHN6cLi5ugpUrdL5Yju327J9j6ikJSvXXhlwrN+4TVTe4H4RAgCs0uhu
XvV81VFQ6bL/LogvZ56fPFPxN8suvDiujlCPkEDHwe3dl++umSeoAJij5gxRWbqyJrRRi4uLV5lR
J1W9Vq+TP7mvuDgv1KRxI+f+9s0nb//f4P69GjeqX8F0o2ZzNy/gSEhKFpaTlJwi5DLzF4E8o4cN
FJV39Pjpk2fOll0vKCzctL3SdZGcnZx6de8sAMD6OGptHxrsL1Ql+lzumgO3mG193tbUs0kqm8Bu
2vBA+5o2GyQAC6ghO4aSkpKVa1U/PqXMishaF3AYjaZN23YKufTOTv997+WpUybI69OeZ7RkpQmr
4uDgoNXKnw/11JlzwnJOnY4Vcrm6qmyoc83QqX1YoL+vqLyFyyLLrmzbIWf+lL69uul05k72BABK
uLuPr5eL/D+s1eKj+bcucFZcLL5YckGoip+7dmKEnD9SAGq2GhJw7Nl3ODklXdQIp86cjYmNE7XJ
+s3bTaYCIYutre2Hb77QolljIVdGZraoudxc5Pd9OHVGfiRxjaxsQ1JKqpDLjR4c1WT8bUNF5a1c
s7HsG71uk5zxKUP7y6lvCgBK89Db39NHZS3q/acN+89UaAjwugOZ0pOFqtw/0FevoxcHgKvUkJ3C
ijVRogZZvGKNqE2OHj8l5Lpt2ICWzZsIM2RkZomaq2F9+UNqDx4+WlRULCxh975DwgwN6qlpYHBN
MqR/hLOjo6ik/Pz8yPWbCwoLt+zYLSqpTnBA86aNBABYn0eG+qtoOtUyH86vxDmzjxeo7ASb3sH+
/kF+AgCuUBMCDqPRJO88odVavW6TpRqWqpCeIT9i6BPeRZhBOs98Vvn+MtU4w2mHtq2FXDl5eTv2
7BOWsMG8+Y87tw8TqA6y54tdsmrdlu17ZIxPGTGonwAA61PXRzuqs5dQlVV704+cr0SF78Oxeav3
qaxD9IRwn0BPlQ0aAqComhBwrN2wRfYAB+uUkZm1fddeUWtkZssPOFo2byrMsO9gtKlA8Q+PTqsT
spg/fKZTe/kBh2TDZvm1US6TtvDWnZWejOOyRg3q1cJ5hazHbcP6i8o7FH1s1txFovIG9QsXAGB9
nh4VbGtbfecrKq+wqPiLxfGikj5fFF9UVCLUQ2Nn+9gwlc3aC0BRNSHgWLG2BlblXLl2k6g1MjNl
jvl0c3WxMa93RNXUpnVylDmfnNFoTM/IFGZoUK+OuxnpwMatO0tKzD3Q2bX3oIwz+Zd1bNtKoPoE
BwZ06dhOVJ6Mebsjunei3goAKxTWwKlnC5VNWL5wZ1Z8WqVP4UgvmbNZ/qxn1WJgO4/mwZUeTQmg
plJ9wJGYnLp3/2FR42zcsiM3txK9ClUtM0tmG95oXs+dpJS0tRu2CuXpneX/3U1Mkl+bs0yXjm2E
XFnZhsVmT8D8x58LhBk6tjOrEwrMN3q4nE4cMgzqFyEAwPo8OzpYqIohv+i39RlClu9WJOQaVTZQ
+rnRQQIALlJ9wFHDyoteVlhUtHr9ZlE72NjYCVny8/Njz1W6++Vlf85fUjW1TpycnIRcUZu3C/N0
0Rh4GwAAEABJREFUMq8HxHc/z5BiDiHX6nWbDx05LuTSajRhLZsLVKvO7dvImy+2UtxcXbp2bCsA
wMoMbOceWkf+3/Fq8fv6tOx8mUc4WblFP69OEKoS1lDfswUdAAGUUn3AsWzlelFDrVxTFaMnrIGH
u/xunyfPxAhZjp049ffilaJKODvJ78ExZ+EyM+d56dGlg7ub/C1syMn94PPvhSwJSclf//S7MEO/
3t21WoqHVTMbG5txo4YIhQ0d0NvWltn+AFgXe1vxxAiVlXhIzDDN3Sqz+0aZGVHJ0kKEqjw1MshG
TTVSAChF3UeT0pnhC4lJooaSfru4C4miFvBwk18kYu7CFTKKRKSlZ7z45seFRUWiSvj5+Qi5TKaC
z76ZLszg4OAwYcxwYYaNW3a+/9/vRCVlZRueeukdaVMLuezsbO+ZOEbACgwd0Eunk1krt4JGDGH+
FABWZ0K4j5+7VqjK10sTTIVm1c8yFZR8s+yCUJV6vg63qW2aGwBKsBdqtsK8Pg5vv/RUePdOQklr
N259/b3PhVzLV0fdf/d4UdO5u8vvVSjFQH/8tfCu20dV/CWJyanPvvxuSmrVTYTWrHEjYYZ1G7ee
OH0mrEXzpo0bdunYxt+30nHJbcMHzJy7KDNL/pwsy1atT0vLeP6JqV6eHhV5/qEjJ9788IuExGRh
hv69e8j4ZaEEKSYbNrD3vEUrhDJahTarglEwAFApzjqbBwb5CVU5GZ+3ZGeas7O5Y2qW7Ey/q5dv
SKCainc+PDRg+Z70PJPKCogAsCwVBxwFhYVro7YIuRwddV07y5kaoFK6dWqn1WlNRpnd/JZHrrvv
rnE2Nb3LXaP69YQZfvx1dljLZq1bNKvIk6OPnfy/Nz82p1uBDHWDA6Sz30ajUch1Pi5Buixdta6C
z3/qkftGDf23MKSDTnfn7SO//vEPYYZtu/bd/Z9nHps6eVDf8ibyzMo2/PHngtnzlwiz3X3HbQJW
Y8yIQcoFHIOZHRaA9ZnSz1vvoLJD5Y/mnxeWUFIiPlsU//V/zDpDU8U8Xezv6uP7wwqVFRABYFkq
HqKycetOQ06ukKtXj64ae8X/aEkNy/CuHYVcySnpew9Ei5quU/swYZ5Hn3395Xc+PXnmbDnPSc/I
fPezbx966pUqTjcktra2jRvVF9Vq5JD+5lTiKJNtyHn3k29GTHjw8+9+2bP/cExsXFl9kJTUNGnj
b9yy89V3Pxt2+/0WSTcG9g0PDgwQsBrBgf5dOsifkaccDg4OfSO6CQCwJt4uduO7eQpV2XIka+fJ
HGEhW49m7zwhv+9ntbi7t6+HXt390wGYScW7gFVrNwoz9Kuq4+k+4V0jzZgPZcXaDe3CWogarUG9
YF8f76Rks+Zd37B5h3Rp16Zl05AGTRrVb9Sgfv26QYlJKanpGdFHT2zZsWfX3oOi+kirdCj6mKg+
UtY2cdzwb36aIcwmhRrSmXzlTuaLi1Ut6b5hhUYNG7Bt1z5hab17dnF0dBAAYE0e6Othb6emE4HF
xSWfLZI/tdwNfTg/bs7zFeohayWcdLYPD/Z/Z45lurEAUCO1BhzS2fhtO+UfZ7u7u3Uwb+7Miuvc
oY2Tk0Nubr6QJWrTtqcfvk+nU1mBq8rq3C5s8co1wmx79h2SLsL6hHfrNL+qJm25mTEjBm/Ysqt6
c5YKuu+u8XWC6L5hdbp2bBvo7xufYOHSzkMH9BIAYE2aBzv2aeUsVGXxzvRTF2Qebd6MtMAlO1OH
dVRT8c5RXbx+X58Um6yyWWAAWIpah6isWrupuFh+DaE+PbtUWWELjb19rx5dhFx5eca1G7eJmu62
EQNEjdYurEVIw/qiWkkfxfdee9bX29oPU6TvC903rJO02xwzYpCwKH8/nwoW0AGAKvPc6CChKkZT
8bfLLNx9o8xXSy4YVVW2087O5omRKpvZF4AFqTbgWKeO8Sll+oab9eNWm/fLqkJIg3r9enUX1aFZ
k4aiSoy1dMtQBjcX/UdvveDoqOx8n+aQYqCXn3lEwFoNH9THsvPFjhjM7LAArEv35i5hDfVCVf5Y
n5SUWSgUIC121kaz5kSrer1auoc1MHceGQAqpcqAIyY27sSpGCGXj5dny9Cmogq1C2vpopff0XHX
3oOJyamiprvvrvH2dnaiar35f082qaqOFYP6hVdZmFKOBvXqvPHiE8IqeXm6f/D681qtRsBaOTg4
DOkfISzExsZmGONTAFgTGxvxzG0q676RmVP4v0gLDx680v9WJUo/QqjKs6ODBYBaSZUBx5KVa4UZ
BvTpKaqWnZ2tmXMEmFlRVRWCAvweum+SqEJTp0zo1aOzqCq2travPveYNbTeu3Ro+9Qj9wkr4+bq
8v7rz/l4ewhYt3GjhggL6dKxjbu7mwAAqzGqs2c9X5WVPf5uRUKekqNIDMbiH1clClUJreM0oA1/
X4DaSH0BR1FRsZmt/b69qmE+QjMDjpVrN4haQGo4DbLcyeHyDewbPmncSFG1ggMDpt4zQViBUUP7
f/3x654e7sI6NG/aaPrXHzQNqf4eLril4ED/Tu3Mndq5zOB+vQQAWA2txuaRoSor3xCXZpyz2ax5
6Crir43J0g8SqvLYiEB7tY7FByCf+r7323fvy8jMEnIFBfiFNKgnqlzrFs08zDhRGXsuPvrYSVEL
PPvYA6FNGwuFtW/b8oUn/iOqgxTijL9tqLACrUKbSZlCy+ZNRHUbO3Lw1x+/6e3lKaAStw23QFVg
N1eX7l3aCwCwGnf39vV0UdkMg58tiC9WvgZoYbH4cpEiRUyVE+SpG9/TRwCoZdQXcKxaY1b3jcH9
qqiDwDVsbGz69+4hzLAiMkrUAhp7+3dffbpBXQVHTo4a2v+zd162q77J7R994K4P33xBat2J6iaF
bl9++PqEscNFNXFwcHjn5aenTZ1c9eVXYI5undoF+vsK8wzo01P6vgsAsA4eevt7+voJVdl/2rD2
QKaoEqv2ZUafyxWq8sAAP72OXhxA7aKyg8vc3LxN23cJMwzqFy6qSd/wbn/9vVTIFbl+82NTJ9eG
9oCnh/v3n7/zwX+/XxO1RViUs5PTy88+0r1z9Z807tKhzez/fbFs1boFy1afO39BVB8p6Hno3klS
+vbrzHlRm3eIqiJFGyMG950wZpiXJ0U31EdKbG8bNvDrn34XZhgxqK+AStjZ2bm6uhQrc5rY1tZG
Wr6Hh1Kj5TUajRAlGo1Sfz2l9Xdzdy0pKREKkHbR0port3F0Oq29vZ30r1CMcisvrbllPzmPD/Fy
Ultj+NvVmTfcAvb29tIn0+Ib/7vVGV/cq6bZSdyc7R8eXvfHNelX3nlxnyCUO7MifW3d3FwU2ifY
2tpKn3zlvlZarbR5NMoVjJOOHzw8XJXZNqV/quyV3GFKm0V6cx0cFJyL0CIrbzSapCazqMVU1lqO
jNpsMhUIuZo3beTr4y2qSelP9/ZKSpE5H4ohJ3fztt1VWRSzGjnodK89P61t69Avvv/VnHf8SqFN
G7/x4uN+vtX2AbiGs5PjuFFDpMuO3fsXLlu9Z9/hnLxq2xmFNKj31ktPnY2N+2XWvHUbtxUr2dvV
2dHxtuEDbh89zBr6sEC2YQN7//T7X0ajzCHZ0v6wXl2VzVNQmxWXlEi74qKiIqEA6XhRq9VKB2RC
GVJ7QGppKLd8R0edyWQqLlbkgF06WJcO2ZVbeamlVFhYpNzynZwclVt4SYlGaixZavl1vDVD26vs
r9K6Q9mHzhpu9qgSn5w9J00bj2T3bK6mDXVbZ9c/N6UkZ/27+5KiH6mhrdwnU2oASztMhQ6lpO+s
FHoqt/LSx0ba1Su5w3QwGgsUSn+kLSPt8JVbeek0c0FBoaUaJtez1A6zsFBlcx5ZnMoCjhXmjU/p
07MayoteaWDfnr//uUDItWrtxloScJQZMbhflw5tfps1f9EKs+bN8fHyHDVswF23jxJWqVP7MOki
XTlz9tyho8ePHD0Vez4+JzcvPz9f+icv3yhdEVVCanBKudL9d9/+2+y/V6/dWGjpxoyLi37siEFj
Rw42Z9ZkWAlnZ6dB/cIXLl0tZKG8qLqUFBdLOyLpwE4oQDpel47qlDvdJC1fSh+UW76rq0tebn6R
Mo0Zna70fKpyKy8tX9FzfdLZSOUWLrWRpMaMpZb/YD8/u9J2r2oUFZV8Mj82N/fGbS0p+tFoFPnY
fzL/XLcXmtvZqWZb6TS29/X1eHXGucv3SG14YSOU+2RKRzt5efkKJcIajUan0ym38tIeR9rVK7d8
d3dXaeEKBRzSlrG3t1du5aXoStphSm+uUIaiO8xaxSYuTfHCy4CZklPSZ8xZsCZqS2ZWdsVfJZ1V
6xvevX+fHm1bhZbztE3bdh07eUbIMnxQX1/vmlkaU0pYDh85fvDIcenf6GMncnNl7s09PdxbhTZp
0bxxy+bNmjZuQM2FmuR8fMLE+58QlScdPy2e9aN0GkdAGeFD7hAW5evrlZ6eqVzA4eXlkZio1NGI
q6teCjgMhhyhDH9/3+SkFOUCDqmxlJKSJpQhHU8rGnAEBfnHxSUIZUj7EOmSlpYhzBbWwGn649Vf
crtSZm9I/nB+3M0elTJo6Wx2Rob8qvzleGlc8Jju1tIftoLGfXD01IVLRzLSd0oKOLKzDEIZfn4+
0ndWuYBDygiSk2X2B78laeHSrj4nR6liK4GBfhcuJCkXcOj1Tqmp6UIZnp7uUrqhXMCh6A7THNLB
/IIZ3wn1oLEBFfDx9njioSnS5Wxs3P7DR/bsO5yQlJyTl5ebmyu1w6W2t/S3ytXFxcNdOpHm7Oqi
d3NxCWlUf2CfnhVZeI8uHaSLwNWcnRwvdy2RnDgVc+jI8fgLidk5OYac3GxDTnZ2TrbBYJBu5+W5
6J0vXVz0Lnq9i7Oji4tLvTqBLUObBgf6C9RQ0pvboW2rXXsPikqK6N6JdAOA9Xh2tIKlzZWQayz+
bkW1NYS+WZ4wpKOXo1ZNHV6eGx009etTAkAtQMABNalXN0i6jBjcT6BqNW5UX7oI4GpSECYqb0i/
3gIArEO/Nm6hddRUOFPyv8iErFxFOghURLqhcO62rLvClSrlqISOjV26NXfZcqQSHYEBqBQzJwEA
5DAaTdt3HxCVFODn275tSwEAVsDeVjw+IlCoSmKG6Y/1yaJazd2WnZatskKGTwwPtFFTpxMAMhFw
AADkWLluo4wKuNU4VzcAXGNsd+8gTwUnfVTCt8sSTAXKTLNZYfkFJd+vTBSqEhLoOLxjzaybBuBK
BBwAADnmLFgmKm/ogF4CAKyAXmc7dZDKCkWdjM9bvFOporOVsnhnxtmkKprlzVIeGuKv1dCLA6jh
CDgAAJW2Y/f+s7FxlX1VePdOvj4qq70PoKaa0t/PzVll1eg+WxRfUs29Ny4pLhafLYwXquLnrr2z
l48AUKMRcAAAKicnJ/ezb38RlTd6+CABAFbA181+YrjK2ro7T2RvPWpFZTI3HM7af1qpyVYVcm8/
fxdHmt3pcNEAABAASURBVD9ATcY3HABQCQWFhS+++XFc/AVRSfXqBrVrHSoAwAo8MjRAp1XZYfCH
8yvdb05pVrhK5XPS2d7bx0sAqLkIOAAAFXUhMenND77YdzBaVN7424YIALACjQIchnZQWb3JxTvS
Tl2wupoXR87nrdyTLlRlZCfXAHeVDU0CUHF8vQEAN5WekWnIyc3JyUtOTVu8fM22XXuFLL4+3sMH
9hUAYAWeGx1ka6umYpNGU/HXS6204MWXS+L7hLlp7FRz0tTO1uY/A72f+jFDAKiJCDgAAKXCh9wh
FHP/3eMFAFiBLk1dOjZ2Eaoyc2NyUmahsErxaQV/bki5s7evUI9eLfTNgx2PnM8TAGochqgAAJTV
oF6dQX3DBQBUNxsb8dTIQKEqmTmF01clCiv20+pEQ76V5i8389zoIAGgJiLgAAAo65H77xQAYAWG
dfQICXQUqvLDygSDsVhYsazcop+tO4K5XlhDfZ/WbgJAjUPAAQBQUJ+eXTu1DxMAUN20GpuHhwQI
VYlLM87ZlCKs3oz1yYkZJqEqT44KtKUlBNQ4fK0BAErx9/N54cmpAgCswMRwHz93rVCVzxfFF1p1
741LpJX8cnGlpw+vXkGeurHdmDIWqGkIOAAAirCzs337paccHBwEAFQ3Vye7e/urqRCmJPpcbuS+
TKESy3ann4xXWdnOhwYHOGppDQE1Cl9pAIAiXnr64SYhDQQAWIGpg/z1DiqbPfCj+eeFqqhuhd2c
7af0U1nsBaB8BBwAAMt75rH7+/XqIQDACgR6asZ2V9lghHUHMvafyRWqsvNkzuboLKEqd/Xy9dCr
LPkCUA6+zzXKkWOnjhw/eeT4qfgLSbm5uXn5+Xn5RumSn59f8YWMGNTnmWkPCgCQ6747x40Y3E8A
gHWYNjxQY6ems3pFRSWfL44XKvTfxfFdm7nY2toIldBpbR8bFvDm7HMCQI1AwKF6WdmGVWs3rtu4
/WD0UQEA1crby+PRB+7uE95VAIB1aB7sOKCth1CV+VtTY5NVNilJmVMX8hfvTB/Z2VOox4hOnjOi
kqU1FwDUj4BDxfbsP7xg6ar1m7YLALACtw0b8OA9E5ydHAUAWI3nRgcJVck1Fn+3IkGo1rfL4ge1
ddepp3inra3NE8MDHvvhjACgfgQcqpSWnvHfb6cTbaCW27B5x8vvfCos5KuPXm/doplA5TVuVH9I
/14D+vR00TsLALAmvVu5hjXUC1X5ZU1iuqFQqFZSZuEf65PuG+Av1KN7qFvHEOedJ3MEAJUj4FCf
RSvWfPvTjJxcldWdAixu5bqNwnJWRG4g4LglKcLQOzvr9U5eHu4hDes1bxLSvGkjby81dUUGUHvY
2pZW3xCqkpZd+Nu6JKFy/4tMGtvd281ZTQ2NZ0cHj//wmACgcgQcKjNv0YrPv/tFALVeVrZh6/Y9
wnLWbNj8+H/u0em0orbasGy2AIAaZHRX73q+DkJVvloabyooESqXZyodZfP8mGChHiGBjkPaeyzb
nS4AqBnTxKrJxi07STeAMqvXbSosKhKWk5dn3Lh1hwAA1AiOWtv/DFLTKAnJ2aT8hdvTRI0wZ3NK
XJpRqMpjwwPsaRsBKseXWDXSMzLf/OgrAeCilWs3CEtbtXaTAADUCPf09fV0UVlX5Y//jitRfe+N
S4qLxX8XqGymWz937aRePgKAmhFwqMa3/5thNKosCAcUEhMbd/T4aWFpO/YckJJEAQBQOQ+9/d29
fYWq7DyRvflItqhB1hzIjD6nsppx9w3wc3WyEwBUi4BDHc6cPbci0vLnqwGVWhEZJRRQXFy8Yo0l
C5cCAKrFI0P9VTRNaZkP58eJGuej+eeFqugd7O/v7ycAqBZFRtXh06//JwBcVFJSsnq9UjHE0lVr
J4wZJgBcwd7e3tfXWyjGxkYEBSlbK8HNzUUow8bGxj9AyZ4Cim4cG+Hk5Ojh4SaUIW0cZd9ZaeM4
3mD5gR52ozor+IlVwvrDefm27kFBwoKcnZ2EMqTvrI+vV0WemWISW47ldWvqKNTjjnCf9cdFYlax
kEXaOP7+Co5zqYIdpru7q1CGtE8IDFQyP1J4h+noqGDRYkvtMHNycjMyskQtRsChAmdj4/YfOiIA
XLRr78HkFKWKnMeeiz9+8kyTkAYCwD8KCwvT0zMLCgqFAjT29p5e7omJKUIZrq4uJSXF2dk5Qhn+
/r7JySlFRTLbQuXT6bQuLvqUFKWqTkrRhtFoys3NE8qQDtbj4hKEMqSWhnRJS8u4/qHnhzawVVXv
jYKi4vf/OpWUabGvmBRtaDT2yjVyfH28MjKzTKaCijz53T9TF74UamdnI1TC3s5mfCfNC7+eFbL4
+fmkpqYVFlqyDvplWq3G3c01KTlVKEOKNqRdvdRCFsqQ0o2EhKTiYkUqzTg46KRPfmqqUoeInp7u
eXn50kUoQ9EdZq3CEBUV2HswWgD4x4o1ioxPuWL5DAcDqk6JULqmYoniVRtrSlXImiGsgVOPUKX6
pChkZlSKBdONKlAiKvGxj08rmLtFqQRTIQPaejQPlt/rRLl9TkmJ6vc3im4cQNCDQxX2HTS3+0ZI
w/p9I7oGBfgHB/nXCQyQzggJQJ2kM41Rm5WdzDVy/eZH7r/Lzo78FwDU59nRwUJVDPmFP6+s4adt
v12eMLyTl5NOTX9YnxsdNOWLkwKA2hBwqMA+M3pw+Hp7/d/TD7cLayGAGmHdxm0V7BMrW0Zm1tad
e3p06SAAAKoyqL1HaB2lCk8o5PsVCQajIkOcrEdWbtH0yMRHhgYI9QhrqA9v4brhcK2uZQCoEaco
rV22ISctPUPI9eiDd5NuoCZZta4qZjlZtZa5VABAZextxePD1dSElsSlGf/coLLhG/L8vj4pLVtN
w3AkT44MVFcxFwCCgMP6ZWUbhFztWof26tFZADVFYnLq3gNVUZJm09Zd5nz1AABVb0K4j5+7ygbh
frn4QmEN771xiamg5MslKpsHt56vw6jOngKAqhBwWDtzCr/36dVdADXIitXrRZUoLCpau2GrAACo
hF5n+8AgJaefVED0udxVe+X30lWdRTvST8YrNWWPQh4eEuiopbkEqAk1OKxdtkH+aWRnJedqBqre
stXKzp9ypRWRG0YN7S8AAGpw/yA/vYPKDmtD6zjt+W8bASvm6WJ/Vx/fH1YweSegGkSS1i47R34P
DkdH+RNcAdbmYPTRC4lJoqpEHzsRdyFRAACsnq+b/YRwHwEo4O7evh56TgkDqkHAYe2KzBiaaWMj
gBpjZeQGUbWWrVonAABW74kRgRrm9oYynHS2Dw/xFwBUgj8GAFSgoLBwddRmUbVWrIkqKSkRAAAr
1jzYcVB7KkFCQaM6e9X1UVn9WqDWosNVqSPHTu07dCQ5JTXbkGMw5GRfvEj/y8rONRqN7m6uLi7O
Ls56VxdnZ2cnF72zu7tbaNOQNq2aO+h0AopJSEqOi09Mz8jIzDJkZhtK/ytdMWTn5ebnG03SW5Mv
XfKMOXmlBaukN0Xv7Oiqd3HROzk7OeldnF31zsGBAY0b1ZcuQv2SU9IPHTmWkJRyISExITElPlH6
N1mn1Xp7enh6uXt7ePh4e7Zs3qRdm5Y18mO5cevOvDyjkKVpSINjJ8+IypO2+d4D0Uy0DADW7LnR
QQJQkp2dzZMjg578Sc6xBIAqVnsDjthz8bv3H9ojXQ5EZ5c7H6TUrJYu19+v1WhaNm/ctk3L9mGt
mjdpZEffSPPEXUg8fvJM7Lm4mHNx5+IunD0XL0UYFX+5FH9IFykVueGjUhO3UcN6jRvWD23auHnT
RsKiYmLj1mzYImTpG96tft3yjsykNvb6TVujNu84cPjo9Y+aTAVSGHcm9vyVd3ZqF9axXet+vbp5
eXqImmLlGvnjU1565tG7//O0kGXFmigCDgCwWj1CXcMa6gWgsIiWbmENnPafyRUArFutCzhSUtPm
LFi2at2m1DRz5+UyFRRI4Yh0+Vn85eio69Glw4SxI0Ia1BOVlJScMnbyo0IBz7/2oaikJX/+5OpS
RQcKJSUlp2JiDxw6Kl0ORh9LTk0TipFO4F8+hx8c5D+wd88BfXsG+PkKSzh7Lu7XmfOELNIH5mYB
x+p1mxcsXX0w+qiopB179kuXH3+bPXrYwEnjR7q5ugiVS8/I3L5rv5ClS8d20hZuG9Zi7/7DovLW
btj69CP363R0TAUAq2NjI54eFSiAKvHs6OA7PzkuAFi3WhRwnDxzdvbcxVJzpbCoSFhaXp5Rao5K
l3atQ8fdNrR75/YC5Tpw+Ojzr35QNrqkip2PS/j5jznSpWVo034R3fr26u7mYl0nf6T2/Ief/7B5
+25hBpOpYPb8JYtWRI4bNfSO24Y6OzsJ1Vq5dkNxscxqu717dhGlPWW6ygs4pM24dsOWwf17CQCA
lRncRl/P10EAVSK0jtOANm6r9mUKAFasVoyq2LJ99+MvvnXvI8+vWrdJiXTjSnsORL/4xkd3/efp
RSvWSE0jgZvIyjZUS7pxpUPRx/777fTx9zyyIjJKWI01UZvv/s8zZqYbl+Xm5v86c969j76QnJIu
VGvJSpmzmWi1mohuHaUrET262NrK3N2tXLdJAACsjNbeZkrvmjMSE6rw2IhAe4akA9athn9Hc3Pz
nnv1gxfe+EjeyVvZzsbGffzFj/c8/Gx8QpKAdcvLM7776bevvfe59GkR1SozK1tKx9744EvpirCo
C4lJ0154Mz1DleccTpyKiT0XL2Tp1qmdk5OjdMXNRd+pXZiQZc++Q4nJqQIAYE0mRXh66O0EUIWC
PHW3h3sLAFasJgccUrjw4JMvbdu1V1ST8/EJD0x7cc+BaAGrt27j1skPP3vuvMyGtPnS0jOmPvGS
pTpuXC8u/oKUcVR7iCPDCjPKi/bu2fXy9T7hXYRcK9ZYUR8fAICH3n5SuJcAqtz9/f31OnpxANar
xn4/pVhBChdkn/i1lGxDztMvvf33klUCVi8xKeXpV97LLHdKHYVkZRuefPFtpfv7nI2N+3b6TKEq
RUXFq+WOECkt/du1w+Wb4d062dvJPNe3bOV6AQCwGg8N8nPU0shENXBztr9vgJ8AYK1q5t+Ghcsi
n3jhTSlcEFZAaqF99s3/Pv7qJwGrl5CY/MJrHxQUFooqlJ+f/8wr714z1atCFi5dvf/QEaEe23bt
veEkzRUR3rWTxv7fOspOTo7dusis/nshMenQkRMCAGAF6vpob+vKMAFUm4m9fHzdat1MlIBa1MCA
Y9O2XZ9YX5qwaFnkNz/9IWD1Dh898e4n31TqJTZCvqKiwudf//Do8dOiqrz98df5RqNQiZVrNgq5
eod3veaePtfdU3GMUgEAK/H4iCA7O3P+9gJm0djZPjac+YkBK1XTAo4Tp2Ne/+ALYZVmz18SuZ7p
GFRgTdSWrTv3VPz5JUK+r3/8Y2/VVmlJTEpZuDRSqEFWtmHT1p1CFhe9c+f2ba65s3un9lqtRsiy
NmpLFXftAQA4ut2tAAAQAElEQVRcL6yBU+9WbgKoVkM7eDYKYIpiwBrVqIAjJTXt2VfeNxlNwlq9
/9n3h4/S0V0Ffp+9QFSJ5NQ0UeUWLl8t1GDthq2y53Xu3aOznd21+zedThverZOQxZCTu3GLzLQF
AGApz44OFoAVeG50kABgfWpOwGEyFUjpRlp6hrBipoKCF9/4KDklXcC6HTpyfNuufaKGOh+XoIrJ
fVaaMX9Kn149bny/GaNUVq2TP14GAGC+/m3cQ+s4CcAKdGzs0r25iwBgZWpOgZxfZ88/FRMrrF5G
ZtZn3/z87qvPCFSAp4d7i+aNWzRr3LhhfWdnJwed1kGi0zo6ODg6OmRmZWcbDFnZOQZDTmq6dCvr
QkLy9t0H4uIvCLP9OnNelw5tRA21aFlku9ahworFXUiU3d3Jw92tbavmN3yoc4c2jo66vDw5VUi2
7dyXnpEpLVwAAKqcva2YNiJAAFbj8eGBW44eKzFnrDIAS6shAUdaesaffy8VlhAU4Deof0T7sJbu
bi4ebm5SozoxKSUjM/Pk6dgVazZYZAaKTdt2RR87Gdo0ROBGXPTOvXt0bhvWIrRZ4wA/33Ke6ebq
Il2uv/98fMLi5ZHzl6w2mlFNU2pd79xzoGO71qJaubroPTzcXPT69PSM5NQ0k6lAWMLaDVuefORe
abnCWi1bvV7I1a9XdxubG9ef09jb9+7Zddmq9aLyiouLV6/bPP62IQIAUOXG9fAO8tQJwGqEBDqO
6OSxcDtdswErUkMCjt//XGB+6Y26dQKffvT+tq2uPa3t5+stXZo2bjR0YO/z8Re++O63bbv2CvP8
MH3mf99/VeAKpblGzy4R3TubnykEB/o/dN+dE8eP+vSrn9dt3CrkWrlmQ3UFHE1DGgwZ0FtqqEub
5cr7N27dNeOvhdHHLFDJZefuff1uMo6j2pWUlKyIXC/kKn8cSt/wbvICDsnKtRsIOACg6ul1tg8O
9BcWVVxcsuVE3pE40/GEAgeNTZMATfsGDqFBZCg10J4zeQfOmY5fMBWVlDT117as49CpkWVKhD42
LGj5ngxTAb04AGtREwKOhKTkeYtWCPPcM2nsvZPG3vJpwYEBH775/PLIDf/99md5vdzL7DkQvWvv
wQ5tW0nXfX28NyybfbNnSmeM3/roSyHLB28817VjO2H1wrt3Gjawd5cObYVFubno33jx8Xp1g36Z
MVfIsvfgYVHl3N1cn33sgZ7dOt7w0Z5dO0gXqX3+xQ+/5ObmCzOcjjknrNWe/Ydll6rx9fZq0axx
OU9oF9bSw90tPSNTVN6JUzExsXH161JXDACq1JQBfm7OljxqjUsveOnPlEPn/z09tnx/6b+j2js/
NdTTSVvT5hmstdINRW8tSN1wNO/yPWsOSdczuzV2eG2Ml5fe3A+Vp4v9Xb18f16dKABYh5oQcPz8
+xxhnv976qFB/SIq/vzB/cKDA32f/L93zBkv8ONvs8sCjlrLy9N96IA+I4b08/X2FIqRcqvdew8d
jD4qKk9qY19ITCp/mIxlSR+JV597TMo4yn/akAG9WjZvMvXJl3Nyc4Vcp89ab8Cxcq388qID+tyi
W4qdnW2vHp3/XrJKyLJ05dpHHrhLAACqiq+b/cSePsJyjsYb7/0h0VRYEhLsdXvfsLp+7vmmwpiE
9B8X7ViwO2fnGeOMh/31DnYCKpeUVTjx64SMnCIvN6f7hneq4+dmZ2N7NiH9l6W7tpwwjP38wu8P
BwR7mNsamtLPb87mlKxcmfO+AbAs1efTZ86eN2eqBclD991ZqXSjTKvQZm/+35PCDEeOndqweYeo
rcJaNv/7j+/uv3u8oulGmWceu0/Ite+gnGREHmmbvPfqs7dMN8rUrRP42gvThBlOnbHSorxGoylq
83YhV5+Ibrd8Tt8KPOdmVq7dWFRULAAAVeWRoYE6y3WpMBUWv/RXqpRu9G7faO47d00e0qF3+5DB
XZs9dFvXhR9MbhTkFZdW+MlSqirUBG/+nSqlG2GNA5d8NOX+4Z0Gdmrar2NjKelY9NE9nVrUyc4r
fmNuSonZNUKddLYPDbbw+CkAsqm+B8eSlWuFGUKbhkwYM0zI0q1Tu6EDei9dtU7IJa18ePdOola6
prSEohrUq9OiWWN5U3LsPxQ9uF+4UF6j+nU/evN5nU5b8Zd06dCmR5cOm7btErIkJqXk5OY5OzkK
K7Nu41bZ47+CAvxCGtS75dNat2jm6+2VlJIqKi8jM2v77n3S118AtYaNjY1Op7O3V+SYwc7OTlq+
o6NlxsNfz15jLzVglFu+ja1wcHQoLlYk99Ro7G3tbJVbeTt7O22JpkTJSSDMX/mGftqhHTyE5UQd
yTubUhAS7PXVk6M0mqu6adTxdf/h+THDnpu+eG/OIwM8vF3oxKFiR+ON207ke7s7//DcaA/Xq2YX
9nBx+u6Z24Y8M33v2ex9sca29cz9lI7t7j1nS+aFjELpuq2tjYOjrliZcyH29na2tgruE6TlSzvk
4mKlli8u7hMU2udopO+zojtMO1utthIH6jJYZOULCwsLCgpFLab6gGPPvkPCDE89Iv/cvuTBe+6I
jNoie6qOPQcOFxYV2dvx51NxrVs2kxtwHBNV4unH7ndwqPRO7bZhA2QHHKI040huWL+usDIr120U
cg3qW9E0qnfPLrKnXlq1ZiMBB2oV6XjawUFbXKzIIal0MK3o8brGXgo4hI2jjVCGjbBxcNApdLwu
bRk7RRsz0gH7xe0vFGP+yj81yk9qMQrL2X2mtILVy/f0vSbdKFPHz33KkA7fzN+6+3TewDDrnWsM
t1T2Rk8b2/2adKOM3snhydt7Pv/Nst2n880POKQv0uPDA96Ymywu7tMcdEruE+xslGzD29vaFt9s
KjrzlW4cB6Xq+Er7MykxV3TjaLU20k8RirHIyufnGwk4VCzbkHMqRn43+3ZtWjYJaSDM4OHuJp3e
X7B0tZDFZCo4FH2szXXztsDiPN3dhSxx8Rek83KKHvxJBvbp2bJ5E1F5bVqHSn8qZP8Rzc3NE1Ym
MTl19175qWXFh5v1jeguO+DYtH2XtOmcrK/zC6CQoqKizMxshQ6YpBOGXl4eaWkZQhmurnopmjEY
coQy/P19M9Izi5TpwaHTaV1c9MptHA8PN6PRpNzfgqAgfzNXvmszl7b1Lbyz3Xm69LxUy4Y3HVPQ
ooGf9O+uM0YCDlUre6ObX3w3b+jSG306//7ewnw9Q53ruMXtP5Pr5+eTkZEl7TaFAjQajbu7q3L7
BGnh0q4+J0d+ibfyBQb6padnKpT+6HQ6vd5JuY3j6emel5cvXYQyzN9hooy6a3Bs3WnWdK39I7oL
sw3oY9b4hd37q2GejlrIzc1FyJWt2GHxZfdUYAafG5LOTDasV0fIZbC+gMOckjpNGzf08/Wu4JOb
NWkYFOAnZJGiyciozQIAoLAnRgQKS4vPKLC3s9U73rSruZdb6Sja82m1+hRoDRCfXjoVgKfLTQMy
77I3Ot1iScQTI5hkDah+6g44dpsxPkWr1fQJ7yrM1rJ540B/+bNs7DZviA0qyM5W/jigrGyDUFLz
po1kt7Ql9eoGC7mUC6FlW7pSflGbvhGV+0b3MafU6JpNAgCgpOGdPBoHWr6vXCNfbWFR8en4tJs9
4djZpNKn+WkE1Ex6o6V/j8Um3+wJR2NL3+gQy73RYQ2c+7Z2EwCqlbqHqOzac0DI1aNzB0uN0RrY
N3z6jLlCliPHTtDXvXzJKemx5+POnos7F3fh3PkLhpwco6nAaJL+V2AqKL0iuyBlBeXkKNvNYUDv
nsIMnh7y/5Ra2xCVw0dPXEhMEnL179WjUs8f3C/899l/C1kORh+Nu5BoTjIFACiHVmPz8JAAoYDm
gdqj8aaV24+FBN+409+ybaXlt5oFKltNEEqT3sHVh3JXbD/Wr2PjGz5hxcU3ummAJd/oJ0YFPvhj
sgBQfVQccGQbcpJT04Rc7dq0EBbStnXo9BlCnqKi4rPn4qVz+AJX2HMgetee/Xv2R5+NPZ+TV82N
8IysLKGkzh3ChBlczZiPJi/funpwrDBjfEpYy+ZenpUrsx8cGNCwft3Tcuv4LI+Muv+u8QIAoIBJ
ET5+7opEDBO6uSzbn/Pl3K2dmtfpGHptpe1v/966/XBsHS/7Pi2cBNRsRDv9jM3ZizZG92jVYFTE
tYf9K3ccmx2539XRdnRHS1ZaCfLUDW2rn76SaYaBaqPigCM9PVOYITjIYqM6gwPNmvs6PYNyMqWy
sg3rNm7buffArr0HcnOtqOGdk6NgDQ6tTis1s4UZdA7yOyIVKTOHmTwFhYVr1ssvbCFvxFnv8C7y
A47V6wg4AEAJrk52U/rJH/9bvoa+2ueHe745P3XSG7OnDO04Kjy0rp+H0VR4NjH963lbNuw7o7W3
+Xiij5NW3eO44aG3e/cO7//8nPDcN0s3HDhzz+B2df097Gxtz15I/2PlnvlRpYPE3xrr5edm4dbQ
XT1cZq+zMVhdlTOgtlBxwJFmXi5QN8isVOJK3l6eWo3GVFAgZEkzL6mpAfKNxnmLVsycs6gKynnK
kG1QqpS0pEXTEGEeR8Vm26pim7buMsit2m1rayuvoMagPuE///aXkCU5JX3vwei2zIIEAJb2n0H+
egcFj1Glc/uOGpsPFqdNX7pTulz5UD1vzVvjvBr5MT6lJujQwOGn+/1fmpOyZFO0dLnyIR9Xu9dG
e3UJsfwgcRcpnuvr++WSeAGgOqg64JCfC9jY2EiphLAcX1+v83EJQpaMrGxRWxUWFS1Zsfa32fNT
Uq23L5+ilThDGtYX5tHYq7uSzmWr1m4UcnVo08rNRU4XUz9f72ZNGh49flrIsiJyAwEHAFhWoKdm
XPeKToklW/9WzlLr9/dNmdFxpmMJBVLe0TRA26aebmI3V429jUBN0aa+w5zHA3/flHXonOn4BVNx
SUmTAG3LYN3dPVydHZTqpDMxwvvPjUlJmUzEA1SDWjpExcnRwnmts5P8gZrpGbW0B0e2Ieeltz7Z
dzBa1GJ+PuYew9nZy58gxnpkZRvMmfXZnBmRpNfKDjjWb9r61MP36nSc6AMAi3l8RKCdXVVEDB56
u2mDLHm6C9bJSWs7tY+7qEI6je1DQwLfmCVzDCwAc6h4eGF6hvzSj87OFi4cZc40KLUz4EhKTvnP
Uy/X8nRD4uBo7gATTY0IOFau2VBcLLMgiL2dXa8enYVclZ175Up5ecb1m7cLAICFNA927N+mchWj
ASs0vKNHowDLTNcIoFLUHHCY0YPD2dLTsurNSEwyMpWdpMMKnY6JffCJl8+dvyBqPQeduQGHjU1N
qIK20ozxKV07tzMnYfTy9GjdopmQy5yRNQCAazw3OkgA6mdra/PEcItNaACg4lQ8RCUnV37pRwcH
C3cpdzCjj3p2tkHUJrm5eU/+3zu1dmDONRy05n4UbW1VH3CcOXvu+MkzQq7gQP89+w8LM9SvG3Tg
8FEhy849B5JT0n28ak7Y0QAAEABJREFUOd8IAObq3co1rKEl5+wEqlH3UNeOjfU7T9Su43yg2qk4
4NA7yz9nm59nFBZlNMmcQkXi6Gj5As7W7NvpM0k3LisREMtXRwkzzJq7WLqI6rNq3YZJ40YKAIAZ
pLh+Gme8UbM8e1vQ+A+PCQBVSMXnfl1dXYRcufkWnhcjN1f+bNdurrXoZMWxk6cXLl0tYDk2Nuou
9l5UVLxizQahZssjzQpoAACSMV296vlSswA1Skig49AO9PEEqpSKe3C4uZkRcORZPOCQv0B501uq
1PQZc4WlubroPTzc3F1dy2nqp2dmno2NE7A+O/bsU3sZmthz8UeOnWretJEAAMjiqLV9eEiAAGqc
R4cFrN6fYSqgzy5QRVQccLjq5ecC+ZYPOOQXBHFzcxW1Q2a2Ycv2PcJsIQ3r9+/VvXXLZj5eHr4V
m2Z19brNb330pYD1Wblmk1C/lWs3EHAAgGxT+vm6Oav4oBS4GT937YSe3r+uTRYAqoSae3CYMUSl
oLAwMyvbnCVc40JSipDL1cViq2Hl1m/cJszTJ7zbxLHDm4Q0EKgRcnPzNm3bKdRv1dqNjzxwl8ae
o3MAqDQPvf1dvXwFUEPdN8Dv721pWblFAoDyVF2Dw6yOD0eOnxIWcj4+wWiUX7XU1bW2BBxrorYI
Mzzz2P2vvzBNXrqRZ7Rwnx1YROSGLSYzCvRaD0NOrkV6JwFALfTo0ACdtiZMeQ7ckN7B/oEB/gJA
lVDxnxN3N7NKV5yOiRUWcvL0WWEGM38RtUhLz9h3MFrI9cDkO0YM7ifkyshQd5WHmmrVmo2ipli1
rub8LgBQZer6aEd29hRAjTa+p1egp0YAUJ6KAw5/P18HB/nVtvcdkN/YvnZRB81aVLPGtWLo/sHo
40KuRvXr3nX7KGGGzKxsASsTdyHxwOGjoqbYun1PVjZz3QNA5Tw9KtjWVt3TgQG3pLGzZRZkoGqo
OOCwt7Pr0KalkGv3vkM5OfIrg15p/abtQq76dYI83N1ELWDOTBm9wrsI85w6HSNgZdQ+O+w1CouK
Vq+rCQVTAaDKdAxx7tmitpRaRy03oK1H82BHAUBh6h7x2KFtKyFXQWHhxm27hNkOHTmRlp4h5Gpv
xq+gLplmBBwtmjYWZsjLy993qOb0FKgxatL4lDIr19aoyAYAlPbs6GAB1BrPjQ4SABSm7oCjY7vW
wgybLBFwbNwiv/uGpGOtCTgyzBgk4ulhVieX1VGbi4uLBazJvoPRFxKTRM1y9PjpmNg4AQCogMHt
3UMCOaGNWiSsoT6CLkuAwtQdcNQJCvD18RZybdm228zWSFa2YfGKtUIuW1vbDm3NymhUxJwhKrl5
8iepKSkpmT1vsYCVqWHjUy5bHrleAABuxd5WUJIAtdATIwNtmTIIUJLqv2FdOoQJuQqLij784gdh
hh+mzzSYUcgjrGUzrba2VFS2M2N3fuqM/HlqNm3ddT4uQcCaGI2mdRu3ipoocv0mKVMTAIByTYzw
9XPXCqCWqefrMKqLlwCgGNUHHMMG9hVmOBR97K+/lwlZtu3au8iM7huSQf16iVrD3U1+l7yTcgOO
bEPO59//KmBlorbsyDOjV441S05J37nngAAA3Jyrk919A/wEUCv9Z5C/o5ZeHIBSVP/tatakYZeO
7YQZvvrxt7UbtohKOnEq5pV3/ivMEBzoP7BPD1FreJhRR2Nt1Jb0jExRScXFxa++91lScoqAlal5
5UWvVFNH3wCApdzb39fF0U4AtZK3q+buPr4CgDLshfrdd9fYbTv3CDO8+eFXx0/G3HvXOK2mQgNG
/p+9u4Fr6j70x/9FyEFJkBAMzwLFpNJYHhyIQpVsCq2wTtyq3ZS7Vv/2Sr1X7a3aVdtpV12nrtXe
qneW/uq17S66FdqJa8HVyApSUIQJUlMokQLyHAkgCcqJwv97EkBAngSiHv28X7w0T5yc8z3nhHw/
5/tw7MuTB//3/9rbx3QJ+t+eXTzhYeqEJ548+hYcrXrDW+/86Z3fbxn5r7BG4/Y/7s8//y2B+wzN
qvIKishoyXx9/vfALmJhz7+46YfKKjIqmdm5bW3X7Owwch4AwADcJYLnfsKz5huZ37b839daMn6s
CJE4OTY2NhHLmDjR1sbGWq8ffTfqoYkdJuv1hhs3bxILoF+PHcT2Tbo7uLIVv9AlWGZP+OP5+dLk
b640tt4gADDeHoSAY7rM94nZwd+czSejRS/1H0k+/k1u/qa1LwQ+/tgQr6yqqd37P/+bd3701TMz
F+cpMU/+mDxMZL7eZAxy/1WYmJQStzR2JC9u1DX99vd7LxaXErj/pKkyxjKpzQJlGLG8+RFhh/4v
iYwKyxrTM3OeXjifAADAbdY9zbOxRW/e7Pzj51U1OiMZP1ZWVm5twpoaPbEMobBDILBpbrbU8qVS
25bmNnoxiViAtbX1FKltfd0drLzh2M3ETdMJf0xkrF+Mdn3r01FeSgGAITwgLQhWLP8FGbOKyup1
v3nz3+I3fPKXv3373fc0yzCYBhCtb7hSUnop9auv177yu+UvvDz2dINasewZ8pB5VPaIWDym2V4T
Dh/99/Vbhp7cl/6t/fgvn8etfhnpxn0r9eTXZAyifvwEsbz5ynAyBl/9M4sAAMBtHvOc9NSPHAmv
JH1zZXzTDRh331VdO5GvI7zy8zlOXlKMswsw/h6EFhzUdPm08Nk/yj47po4qZpWXaz785K/Ekpyl
U56KjCAPn9nBgf8Y2/AEJZofXtv+ziPeU4P8H5vm6y1/xMfXZ6reYNA1tVyursk6k59z9l+Ga9cI
3K9oVkhPMTJajyumj2Vm6JGb6uE2XfYIPd7IqBQUqeu1jS5SDJMODwh6QVUsntzRYZEZgqwmWNHl
OzlZqtJrI7AhnZ22tpaqSFhbWzlKxBaaPmnChAk2AgsWjoARUJMmTSQWYkX6rfxrv+RZ55RrbMen
Z6+P/y6w4hpxWG7PWttYT7Dk8gUCGwexvaU+E6zoZ8KEO135j0+3RQaJ6XYTnpgwwWrzUp+tf72z
rk/0t2jhW3TP0k/LiRNtiWXQnStxEhPLTDdHDxuL/jVhGIGNjbUF+yDf9oE5OtevtxsMluqexgsP
SMBBvbzm/1MXa5pbrpL7m4219bbfrKX/kofPrB8F/GM8xl/8oeIy/SHAQyfGNrzogoi70T/FbH5E
+KgDDirtq3+uiFtCAB4IHR0dbW3Xb1qmvz39Pmpjb225b2P0yyhNH65du04sg37lbWu7Npaed0Og
lY1JVpMsVzgiK6HRaGxvZ4ll0GpS75V/4jHhjKkWC1Ms4+N/XqlrHP+OHrSaZ8swltuztOTpmWW5
5dvY2Fy71n7jhkWGkLCeMIEe+Xe68gYDSfqmaVkEny4tzHnUzndKZ1HFHVyZoyU/YYIF96xQaEc/
6mkNmVgGTU/aDNcslAib4lpbyxXOhAlCtt3Yzt6lD8xRu3HDIn+seeTBCThcnKfs+t1v1m56w0Ij
Ho2XV16KD5jhRx5KyvDQ/xE7jGI+FHgw3LzZMZaEi17JjPzJ3Zt4aH5E2MH/TSSjlabKRMABDwz6
ZZRlWaPRIpUZekFMJLKz3PdpGkDQ68yWWz79ot5+vf2mZQKOTq7tia3lVn7SpIl0t1pu+cR0LdF8
w8qKrI1+hPBKQ4vxI1Utaxz/yhgNOEivwhl31qYLaZZbvr19B9vOWm4MDlHnaM7Zg19W/yzUQTSR
T7Wbl552/rc934/89QJBBz1tLbdnaR37LnwmWCjgoEulH/iWW3kal9Nj/u58YMJYPFCzeCimy2h8
QO5jv/jZU9EPZecUM5rarnruWXIvDD12LNwd2Wfz9WNIpoODHnewF5G7hWamjytGP2JZbX1DkbqY
AACAyc9nO3k786z5xgdfNVgi3QAL0bd3/L8T9YRXFFPtnpwpJgAwfh60aUppfPDLn/+U3Jd+FKBY
t/p58nD7adRPpnq6kbvrZ08tiI1ZQEbNdJkFxu4f/xxT/5T58+5e/xSzMfaIOXFyTNsLAPDAmMRM
+I+f3u2//mP0QwOb9q/7veMz9HM0U1vfbKkeBBay7mduNg9ahQzgXnoAz6f//PdfR96VeRbuyHTZ
I29t3WTNn6GPLISWwLZX1jICAblb5oTM3LhuVWfnGEKKTly9GQdXW/XZZ0Y/l7ONtfVP5s0hd9eP
584mY6DKzDLewBT3AADk1/OdJfY86xb9gaoJf/9550YHee/vtYRXPCS2v4y4GwOoAzwkHsz69rbf
rHvpxRUCm/vlT+nPnlrwP3u2C4V2BExT3rzy0mpyV/j6eG1//b8mTEAwfu+d/GfWWMbHCZ8TbMFh
qwfhJHH8UdDjZLSuXWvP/OYsAQB4uDmKbJ77iTPhlXOlrXmXLDUwLVjUifwmTQ3PJtSLX+gqssWX
VYDx8cCeS88sWvinvdulU+7xXOuMLfP6pv985aV/v5ttFu5/T82ft3RxDLEwuvf3/H7LRFtLzXQF
d+SrMfZPibjb/VPG5X3/cSqLAAA83P4j2tWOV5W3jo7OP35eTYC33v68ivCKaKLNqqdcCQCMhwc5
LJwu8/3fA38Mnjn6C7Bj5Obi/P/++w+0Mk/gNutWP/fjuRbscRAww+/9vX+gV+AJ3Aeqa+u/K7lE
RmvSJNsnQoPJvaB8YvZYWgDl/qsQ0wYBwMPMS8osnsOnmTupL/OaLtWi+QaPndMYstQ8++O7XDnF
2eHBmd0S4B56wFtDOUy2f/et3/7+9Q3T5b7kLpI6SdbHP//J++884u1JYBDbX/uv/3zh1zammczG
Ea2OPr/8mX27t93z9jvQ4+9pp8gYzJszy9aWIfeCg70oNDiIjFZHR8eJUxhqFAAeXv8V625tzaex
utvZjv/5soYAz73zt+qODj6NoSKwnrD+Z+4EAMbsoejuFfFE6P977w9/3P7qWCZ9HCE3F+eNa1/4
y+F9S2Kj71WVjEd++Yuf7n/7d+OYRDhJxO/t2rrq35Zi3I37R2dn58mvx9Y/RRlO7p0xDm765Vfp
BADgoeTnIfjx4zybAvPIaW1DC8aH5r1KLZtyVkd4JSZEMs2NZ1MpA9yHHqJK4JyQmX96583/3rl1
LKMGDmGqp9uWl1888uF/x8ZE3j/jm97/ZvjJ/y/h3Rd+/ay9SEjGYNIk20UxkR8dfCfw8ccI3E/y
zhdprzSR0aIHxuwxtKEYu4jwWWNpZ1R5ueZ7zQ8EAODhEz9/MuGVFsONw1/VE3ggHPiytp3tILzy
m194EAAYm4euHv6jwBn050qj7oK65OJ3pd9+V1KqKR/15A401Jjx2KOPP/ao/2PTLdQbxfeRqc8v
f4aMiqc7P+acnzRp4nPLfvHsL376ty9Opn31z/LLdzay15xZP1qgDBt6rJOxFOPjCvnQL1A+EZqZ
+hdyj9zbdx+JWT8KuM/XcGhCu0npf08kAABwJ54McpC58myE9YQTdfp2nlWJYTBN+ht//rrhhSf5
NHjnLLn9E4/Zf/NdKwGA0a+N+54AABAASURBVHpIGxpMcZLMnxdGf8x3zxepvyvRXGlsatUb9PTH
0Ha1lfv/amtbe3u72GGyvb1wskhEryQLhXb0XweHyY/6+gQ87kefIRY2zceL/pCHwERb22XPPE1/
mluu5hcUfftdaemlcrpHDG3X2tra6E6xs5tI9wQtczH9z15Eb3i6u0b++ImR7IWHpxgBAADuOZsJ
ZN0ing0oUK1rT/7mCoEHyGFVwy/Cpkjs+VTfeeln7tnFJZ18Gj8E4P6CnhScmf4K+kPg/kATpQXK
J+gPAQAAAB56dp7UQ8Kzadr3/732BlpvPFiusR1/Sq357S/5dIlL5j5pUahjytnR9+0FeMhhIEYA
AAAAGDci2wn//qQL4RX15bavzjcTeOAcO6uraODZpL/rnvZgBHyaewjgvoKAAwAAAADGzaonXRyE
PGsj/PbnVQQeRB0d5N0Uns37K7G3+fWPnQkAjAoCDgAAAAAYH84ONst/LCW8kvFtS+EPbQQeUJkX
rxaW6QmvrIx0mWw3+hncAB5mCDgAAAAAYHys/5m7wJpPXy9v3ux8N+XOpm8D3vnj5zzbxXa2E/4j
hk/zvwDcPxBwAAAAAMA4mOY2MSZEQnjl2NnGSi1L4IH2XdW1f/yLZ8N2PhM2xUvKEAC4Qwg4AAAA
AGAc/OYXHoRX2to7/pRaR+AhsP+LGuNNPk2TY21ttf5pns21DHA/QMABAAAAAGP1xGP2s+T2hFc+
+WdDk/4GgYdAjc7418wrhFfmB4oDH7EjAHAnEHAAAAAAwJhYWZFNP+dZ8w1d640/pzcQeGh8eLJe
f51nedYrv/AkAHAnEHAAAAAAwJjEzpZ4O08kvPKn1JprLJ/6LMAYXW27eeiresIriql2kYEOBABG
DAEHAAAAAIweI7Ba+1OeDRZQ0XD92FkdgYdM4tdabYuR8MpLse4TUGMDGDGcLgAAAAAwes/9xFli
b0N45d2Umg603nj43Ogg73/VSHjFQ2L77BNTCACMDAIOAAAAABglR5HNigUuhFcKy/SZF68SeCip
LujL6nk2MXD8QleRLWptACOCUwUAAAAARunFha52fKt6/fHzagIPsX2pPBtc1kFoszKKZzEiwL2C
gAMAAAAARsNLyvwizInwyj/+1fRd1TUCD7HzP1z/Rt1CeGV5hNTZgWcdwQDuCQQcAAAAADAaLy3y
sLa2IvxhvNmx/4saAg+9t/9W3dHRSfjDlpnwnz91IwAwHAQcAAAAAHDHAh+x+4k/zyaw/EvmlRod
zybRAEuo1LLHc3k2jc5PQyTTXG0JAAwJLZ0AAABgaFZmxAKsrCaY34BYhnnFLbd87i0mWFl1Wqhw
rAix8MqPoXB+8wtPwiv66zc//Ef9yLfXkoe9ZfesecEWXT532Ftm+RPuVuEc+LIuOtjRVsCby70T
JlhtWOz227/qLPyZYGXR5dOtsNAERnflA9OihdM5Lgvv7ORT0yRLQMABAAAAQ7GxsZ4yRUIshn6l
c3NzJpZBF95JOu3thcQyaDXP2dmCMzhaunAmTZro4DCZ3Lm50yc+NtWO8MqnOQZ7yRT7kb2YFo6t
LUMshh45ltuzxLT+dnaTiGXQhTs5ORKLsehhT0xVSJGI+0z4W57hV2EjPCLuCyHThKHy9n/ZWKoG
x31gdnZOniwilkEPexcXKbEYS39gTpxoKxaP5gNzhMsfl5U3GNpaWlrJQwwBBwAAAAzlxo0bTU0t
RuMNYgE0PaE1pfr6K8Qy6Df1jo5Ovd5ALMPV1VnbcOWmZa5I0gq2vb3oyhVLNaR3dHRob2fb2u54
xE2bCeTXLzxGeKW+mX3/72U3Rryj6GFJ6wnXr7cTCzDXZGpq6ollCIV2AoFNc7OlpsKVSp1amq+y
Rot09rG2tp4ildTXaYll0HOKZhytV/X09v6/aaMDFA5CPlWIVirtv8yutNBFelp7px/19MgnluHu
7lJb22ChJga2trYikV1jYxOxDIlEfO3adfpDLMPDw9VynwkPFYzBAQAAAAB34Nl5Ug8Jz8YC2Pf3
mhuWaRgP/HWN7fhTai3hlUecBU/PsmDzGQC+Q8ABAAAAACMlsp3w70+6EF7R1FxLy28mALf5LKex
osFS1+Qt5D9i3BgBn2YvAribEHAAAAAAwEj9f0+68KtJP/X251UEYCAdHWTfFzxrxOEiZuKUFhzJ
AoDXEHAAAAAAwIg4O9jE/ZhnNassdcs5jaUGYYEHwD8vtBSW6QmvrIx0nmxnTQDgNgg4AAAAAGBE
1v3MXWDNp2+PHR2d7/ytmgAM6Y+f8+wgEU20eXGhKwGA2yDgAAAAAIDhTXOb+NMQC04YbAnHzjZW
alkCMKTvqq6dLLDU7BsWsvSJKe4SAQGAvhBwAAAAAMDwfvMLD8Ir7WzH/3xZRwBG4L3jNTdvWmby
VcuwtrZ6aZE7AYC+EHAAAAAAwDCeeMx+ltye8Mon/2xo0t8gACNQozMmfXOF8EpUkONjnpMIAPSC
gAMAAAAAhmJlRTb9nGfNN3StNz461UAARuz9E3X66zxLxHjXrgrA0hBwAAAAAMBQYmdLvJ0nEl6h
ldVrbAcBGLGrbTcPq3gWigX6in4S4EAAoBsCDgAAAAAYFCOwWvtTnnX1r2i4/nkOz7obwP0gMUNb
38yzUWnXP+02AVU6gG44GwAAAABgUMvmSSX2NoRX3jte24HWG3DnWGPnn1JrCa94O09cPMeJAIAJ
Ag4AAAAAGJj1BPJvP5ESXiks03/9bQsBGJUvzjVpaq4RXnn+J86E8GkKGADLQcABAAAAAANbECh2
shcQXvnj59UEYLQ6O8nelBrCK1OltuGPTSYAgIADAAAAAAazLIJnzTe+Ot/8XRXPLr/D/eZMSeu5
0lbCK8vmTSEAgIADAAAAAAY03WNS4CNCwh/Gmx37/o7mGzAO/vh5dUcHnzp9hD822XMKQwAeegg4
AAAAAGAAT/5ITHglKetKjc5IAMbsUu31L/OaCH9YWVktwHyxAITwbExsAAAAALg7/L3H2nyjUX/j
m++vf1/DXtYZvaYIHnUVzJs+SSy0yPdP/fUbH/yjngCMk//5subJILEtY5HrwdqrN7JLr31fy1bp
btBTY7obM5eeGnbWZAxMJ6yWADzcEHAAAAAAQH9WVsTfy46MwZfn9e+kNrVe65qvlSYd9N/Jkya8
8Qsn5WNjWvKADn3VcLXtJgEYJw0tN45kaldGupDxlpLf+m5as/56n1NDLJywdfGYTo2Z0/jUoQzA
QhBwAAAAAEB/0z0mjuXa9bupTYnZV+mNpfMDfjTdw9lRWNeoz7lY+UWWemOi9oWfOLy4YDz7v9Q3
s0dP49o1jLPDJ+t/EebkMK5tjt7+ovGvZ/T0xq8iAwPl7vTUqL3SmvNtxZfZxfTUiJ/v8O/zR3lq
OIoEbhJBLXppwcMNAQcAAAAA9Pe4t4iM1hnNNZpuCGys97709FOh03sep2FH+ONer71/4sN/toTJ
JgZ6TyTj5MAXtayRT0NCAi/o2zsSTtT95hlPMk5ySttouiEQWL+7/mdPhj7a8/izCwJDH5v6xqGT
CenNYfJJj0+1JaPi72VXq2shAA8xDDIKAAAAAP1Ncx1lFYv65DRXxdq0PKJ3umG25CcB//XLudxr
sq6ScVJcdY1f40ECj/zl9JXLV9rJODmcwR32m//tJ73TDbNlT85cuyScEKs/nx79qSF3n0QAHm4I
OAAAAACgP0eRgIzKjZudhRXsVGeHlT+dNeALXlw8x8lBmP9D+3hNw/nfxzE1LFjQ/r/XkPFwne24
UMk+4i759cIfDfiCtc+EO9pPyvvhOhktC43gC8AjOAcAAAAA+rC2sYmJflIo6uqj0dnRkZub/8MP
P5jv2tnZPfVUpO1ErnsFwwjar10/fTq7prbW/KxEIpk/X2kj6EoHbhiNp9K/btJ1tS9wd3N7Yl6Y
tXXXF7D269f/8Q9VW1ub+e4jjzwSGhpsNaHr+tP1tms5Z870rNUMxWOPBzxuZWVlvtvc1HzixFc9
z4aE/Egml/Xcra6qPn36m567SuU8N3e3nrvff1/6r/zzpFt09FMO4q4JJjs7Oy9cKPpOXSy0tSKj
UljZ3n6jU/GI62AvmDBhwmM+zlmFP5TUso95jL6diNkPzXbiR8LI9yd7HpkVEjxNPq3nbtXlqqys
7J67yh9HuLndWreS4pLz5wt77kbHLHRwmExvCGxsbty8ef58QfF3Jean6L6mBTXJrmsMSHpUnD17
rry8wnxXZC+Mioq0te3anJs3b2RmflNf1zWryxQnpx//JKLnqDCyxm+/LSKk61kPD48nnpgzwbpr
Bg16RJ34x1fXrnXVcmWyaSHBM0n3UaFvbf3ii7SeFX788RmP+8/oudvUqPvHV6qeu6GhIb7TfHvu
Xq68/M03OT136Sq5ut4qCrqlBQW3iiIm5qnJDreOCvpUSfH35rsCgeDpp2OYibY9RZFzJreyotJ8
197ePjJq/q2iuHHjdGZWXX2D+a50yhS6C2wENt1FwapU/2xp6epV4enp8UR4mO0kW5Y1mosi7cRX
1693FYVcPi34R72K4qr+iy9Te1Y4IMBfMeOxnrtXtFdUqvReRTHLd9oj9IaNqZwvacpyzpzteXb+
/B87uzj33P1O/V1hYVHPXVvPsDp9k6torO04Cirbb3R0znhk0FFL6anh5y3N+bby+zr2UVeG3LlJ
tlzhBAb6P6a4VRTahoZTp77uuRsWNtvbx7vn7g9l5WfP5vbcjYh4wkHs2HNXffE7+oHQc/enT0fT
/Wu+TY8K+jFSWqox3504ceLCp6Im2nU1Iem4SY+Ks/SQM991cHCIjPyJSCRkTX3JbhhvZHydqb1y
xfysi4tzRMRc+sFrvkuPiq9Oprde7WrJ4uU1dc6c2ROsb30wpqZ9xbJdu2O636NBQYH0g3GClZW1
tXVjY2Nq6j8IPMQQcAAAAAD0YS8SPvaYX+9HdLqmnoDDyUki7xUlUOUVlT0Bh5uri6/vI72fpWFB
T8Ax1cvzER+f3s/m5Z9vq+wKOKZNe8Tb26v3swWFtyqc9Hu8t9fUnrteUz1Pnfqn0dg1oOCMGQqX
XjW0KVOcegcctMIzceKtAS9oXb0n4KCVVf9eNWSqvb2drvPNDjI6tc036L8Sh6Emg5hierZKd2Ps
AUex8fGgQBEtClqRNj/yuL9CKpX2vIDur94BR1CAv+3EW29qY2PdE3AwjK3/44reC6fZU0/AQet1
06f36Vag1V7pCTimOE2Ry6b1fra8rKIn4KDpUr+jorq6que2t4+XT68KJ3U299y1a11HFA04vPoe
FV9nZOpbDebbjz02nR4JPU/R26r0f/bc9X98htMUp567YgeH3gEHPSpsmVtFYW1l1RNw0HiCRiek
b1H0BBy0miqT99nY+oaGnoBDKnXqVxRlZeU9AYe7By0Kn97PFhV92xNw0HKgpdH7WVpJrqu7PlhR
pP/z6558sF9RuLu69g44AgJm0PD5HFUZAAAQAElEQVSx565QaNc74KDhCD0peu7SqnJPwDFp0kR6
cn17vdlV9C8yNrVN3CHqaD9ULxInMZerVjXeGF3AYUW4XJJ+fPUuCjdX594BB92zjo63xjG1F4l6
Bxx+fn4Cwa2iMCee5ts03ZvRKzchpritJ+AQO0x+dLq897O1tbU9AYezs3Rar6yN0ly61BNw0Izv
kUd8ej/rXFDYE3DQp3z6HhXfZJ/RarsGFX5ULuv9wUjjy3/+M6MnH4SHkFW17goBAACAB0VEzK/I
uHJ2dmpqajEabxALoNVLJyfH+npLfRuZPFnU0dGp1xvu9BdptdCu17X6qqo+nSDol3VzCw6JRKy7
orvc91lXN9eeGgINIOpq63o/6+HhNqFXC46Ghj5zf9Ar2D0tOOglSlppv3JFZ75Ll+naq+kBrRNe
bbnVV59W2p2dbwUcukadwXBrq0UikaPk1lXZhoaG9uvtjo4O7e1sW9s1enF1sqnZgmlrO+vq6ulq
7/g3r5+GSMidU1e3P3ewLtjP8+ibywd7TeyrH31X3pC03u0R59HU4nqovm3f/5W+pbn56tXWngdp
lCN1vhVwNF5p7KkDE1NTC0fHW9tVX9fQcymYcNeZJ5ubLdAj5/q165WVVT0REhnuqKABE9Or2UJN
TW3vZ93d3Ky7my3cMBqtrDpraupvPevhbt3dgoO+b0/ljXDtiazdXF2terXgaGpq7nm231HR3NxC
q4W09i4Q2NBS6VcUV7Ta3hU/WrMV9zoq+hWFWOxgP/nWUVFbW3ejO0KiEYbARmDdfZCPpShYlu2J
gczo5XqxxKHJNFLm0EXRelXf3Hxr7BWGYVxcbzWOaG5qbm0d4KiwmzSJhgA0julTFPb24l51frpK
dMV67tI4QGRvv2WRaI5sTHlc0eXrKxPqQ2dM/b9tywZ7zU83/W/p5St/+y/3qVNG00fsr6e1uz+r
HrooaGQzpVcCqG3Q9rSREYsnM/SjxPbWZvYrCrHY0X7yraZttXV1N2/cmpuZBosTJ3UFqR03O6qr
+x4Vri5ubi66xqZOelQYb/SEwmbu7m49LTjY9vb67kTMjCYgvVtw9CQjhPsjYsO1ybKyoufCpEm2
1VU19CwgFkA/7ekxY7noxMPDtbq6jtx/JI7iY4nvE/5ACw4AAACA/mituJE0DvZsTyphZNu1Df3T
mX6JRj/V1bVDPNu7omhry9jb35rKhNa0ey6H3o4GFkM8qzcZ7NkWk34PXm27SUZF5kIrZp1Fl+qq
Gpo9nQeY8PJS9ZXvK7UTBVbeo6rC9Wg3dryTVNrQ0j96o7W1oYqi1dDT/OF2XGpkio1o7mYwtPVO
N8hwR0W/Klk/vatzVlZWbm7OfZ6tHnSUB1qB7Bcf9Db0UTF0UbTq9a2DHxW0ljhERfHKlUbWOOh0
pCMvittVV9e0s9fr6waY9HfooqD18JEUBXdOWZF+1dRWk8F+lyZK9GfXX5nPNj9mbT3KrluU3IWL
8wpLa2uuXHWfMvn2F5Re1l6q1gltraaO9tQwn7ZDFwXd9iGeNej1DYPvPpoo9Q6V+umdRt2OZiU0
o6itbejsHGDwnX4pWD/9spLeaO52+TLXHormMiKRnYXSDeARDDIKAAAAAP2NOuBgbCY8N3cya7yx
Yd8XbdfZfs/q266v25tys6NzRcTkCRNGX1ekPjtz9fZ0A8BCKrXs5zmNZAwmMhN+FWbfzt7YuP+L
6+3946HWtvb17x7v6OhYEeFARqvZgDMCHnb8DDjY5vOpB9evjo+J/VVEzK8iYuOfXfvbTXs/Tjqp
rmXJvcRWp7z664iYde9cuOOmsPfAnaxtY857MTG/itmeUUseSNq0rbQo4v+Q110U/NqVd+SebJru
3O/ifhWxdOepnlaouuzXltJH3jmlIzASD/o5CAD3nQrt6IdU/I8oxwAvpqC05qmXP/wyu/hyQzPN
Oyrrmo6fvvjky4c0VY2h02xX/Xj0tTjqquHGkSxcqoW76v0TdW3tox2cxuSlpxynuzH5xVVPbTiU
mvOd+dSoqDWdGv/14aXqxtmyiTT7I6NVqR23GW0BeIqHXVR06vd37DxSYk49BRJnMWNsrivT0J/c
jFLGb1vsVFNnTrY66dWN+0uki3bt2hQgJOOrPnvT2n25TMhb+zfNG03v1PuVhQrNovsCAAAsbMKE
CZMmTWSYMX2tH4y1NV38BKHQjliGgBF0dnYKOy21/AkTiJ1w0nhNd9qPjY01LR/LFY6Nqcd7z7Qs
/VyqH2ULDm7J1lb7n3PZm9aUkq9/+b3jfZ/sXBJqv36h42DvO0KHM5pvdFqwcKxtrCdOtO0ZF2N8
mbfdcitva8tMsOSRQw/LSXYTBTfG1MNoMNwngpWV5VbePJjo6JbPdpIjp3UvRE4hoyWwsfpglcs7
X+r+fv7qf/333/s+2fnLOfbrnhzTqfF9XedYis5GYDNhgmWvf9PVG7CLytgJBDb0tLXkByb3mWDR
8hmXlTcab/QeNuUhxLuAw3A28SCXbjiHxMcvWxTm0TVPEWEbL6lzi7SuwjENVTVWjFgRuWS5n2Cm
i0U+8ccZv9b2LkPhWJrIOzpukRfxkYkIANz/aE14wgSLBBxcVcaK+2JKLIPmJ/S7tOWWT+uqtHAs
9H2d1lGtrCZYbuVp4dMKvEAw8Mpr9aTFcMNBOMp3F06csPXnTlGP26VdMJTUsFU6o/cU5lFXwU9/
JAp5ZCIZm9pmY1qBwcrKxoKFY5pykliMFTcmosUOewsfOVamwhljRDXEwi1dOISM/jMh+UzrM3Mc
HUWjPzboqfHGM1Oi/IUnLhi+r2Wrm254Odk86sb8bKbwR49MImNQqWWNnXS/j74GPsGKfigQix45
NCYglmFtOu4tufIT6DtY8q/J+JR8R4dF/ljzCN8CDp067YyWEOmitWviQnq3BWCcpgVFTyP3mlAe
FSsnfMGvtb3LUDgWxnjMW7x8HgEAHqDfllpb9ZabRUUgEDQ3XyWWMepZVEZo4sSJV1tab1rmCyV3
Hd5+guUKp2cWlcFecKak9akfOZIxmCOfRH/IeHvn86rW1vZJkyZarnDMg4xev26RBv+0mmdnN8ly
K98ziwqxDHrO6lsNQwwyOha0msrYMpZbefMgo61X9WS09n9Rve1XXmRswh+dRH/IuDpXenWM5SYW
T6Yf9fTIJ5ZBD/uWllYLJcLdg4xa6six9Cwq9LS13Mo/VHgWcLQbmnXcx5Gdm+NQ19Vbiz9esyHN
NBm39vjmVd0tI7u7SLDasxknT+eoC8pq6hraWCIQOUsVwbHxK5Xy3heT6zPWrz5Y4Kh8e/cSJj8l
8WShukSrd/7Ja9GX//CxacJnQ97r/9Y9FZ+jqbuKqDpl6+Y9ReJbfTHY8sQNmxPK3Jfv3Rarzz6c
kpF7oUJnFEh8A5eueGFJiLjfZFONlzKSkjKy8tWVrIPMT7Fg8ZKFQtWazWl105/78+4Y74Gbp7Cl
h7euSqqQLd1xcKW8a4G6c79btye9iUgiNx7aMKtrAnR96fubtx4p847fvyNuGsONxdBrbYcptB66
8lMpyUk5anVVGyOUKiKWbFyp9BaNZl/Es0dXbVPp/J87tKN701ht2o4NO/ONxDP64N7nZ3Qt1nB2
7+ZXVM2ha3e9FePRXWKG0hxV0slzBUWaOtbBy08eqoxcGhnkNpIWPPQASE1JUp0rKGthPGVBwVFx
S2W3vea2Xcntnex01bmzRRrNZa2O/k0XOrh6ymPjnl8SIrUd4C2Sk1QF3Fs4y4LClHFLFZXvbt6Z
b7dw+97XemdzbPXZ1LQUWp7FNXpGKvMPXBAVvfBW06Q7OoQMFTnZaTl5BcXllVUt9ERhHKVe00NW
rlwyb+pwPYP05WmJR1NyyjUNLeYzQuarmNdvTUasXVeanpTCbVQDcfWVh8bExgXf9iJd9mvx+7JI
yBsJmxZ09/Nqv3zucGJKVlFNZRP9y2on8XRX+M1aEKtcMK33IPx0MzOSTuapS0o1TUbG0V02XdGv
0Nrr1SeOnTxVpFZz5e+tCAiMjo1dMK27EHTn/rBuz4kmb1qkL/r1LRm9et+G7clVfQ97ffVZVdc+
0jFShb8iKCwsVtnrYOu1j6L1GYkp2QXFFXWG7hNtsA0/sGlB1wxubOmnW1d9VEEEsnV7ty3t/pXa
jHdW7c5jItYf2hzu1GcJQ5yD2lPbX33zjDFo9a63F3v0PSybT+169c3MFsWKXe896zOmae4A4KGR
clY3xoDDEgrL9P+80DJp0libgQCMDj0vnp/v7O183x2Bx89iYDMAvgUctkKxhH6Pb6o5lalZOE3h
NMjLGOdZS5e2paVmqA0CrznKUHMvA0Y623SDq0QdOK4RuXvR6p+oTUcrqw01uWkHc/PVb+1eM8+l
77IM1WkHfpue30IEtDbr7upiP1ketTyaOZGm1hFpaHSIl6kywrgovIZqaW/QHNu3JpP+ikDi7MA0
tOjK8hK21TTu2rG+V3ZQm3PwlR0ZlUTg6h+y0EWgr9cc3rH97ByP4TpRMa7Bctekisri0jpWbk4K
WqsK1aYpnHTFhZX6WU6mdWtvKi24TIinXOHC3GmhmbEN5/Zv+zCrzMjQur2Q1Bm0BWkH1zSwB7dG
DRK+DLVYe4FC5qjKKivUNMV4m4tdX366zHQ1oEpdUM/OEJkWqq85X6wlxHvm9O4cQad+f/c7R4pM
6TJdE1FbZVEe/Un+NGTj1jWx04aszOvLk3Zv35/fRoTeoRFBEqLVqA6+lB8SOnwy0qxO+Xi/yujq
KZVM9RbptZUNLXUldD8Wnl29463FPva932LH9v109RzNb9GsyTz0Un5g6G1LbC1OfXPHJ7mmPSVy
lIpYrfqMiv4kBi9769XYGX2OqBEcQvqalMOHkusdvKaKXX2F+iZtXZNWcybt9Xz1kh1b1geIBy8T
9ftbTePaCBxk/iEyeuw1aSuLVAkNdkH+y+3vsAtJ++XsnVv3pTcQkadifqSUNJVnJezMDQiUDHcc
t15KfXPzJ7n0Iquje9CcQFeRUXe5Rq06qhF4h64LMhdve332/h0Hj5sPEu6UFIsYo45bVWlQsIc9
txPZipMHX3k3xzRDIy0rKdtUkauiP6qk2PVvxQdxHxoSxYI50hNpFVkZFXF+it4JTmtxRlYVPUdC
on2F3ZuTsXPrwXTTdGk0MHJlm9VnMujP8czn3ns1Rt5vH336zpozGr0pmvFyEQ98TIm8Z/sKsopK
z15uXuBi2il0v+ebZgc0Vpwta1k6zTw1vaEyv1RPBKHB3r0/6IY7B6VBMbNcz2QUqDI0kct7H0L0
cy+Nfo4JFbFh7kg3AGCEzpRcrdG1u0vur4+NP35eTQDunc5OsudYzb7VvuR+cqn2WlGFpVpeAPAI
37qoSOTRwdJ0lVaTtP2XGYqFiyMXBCsUU/u3g7CVKGLjHNgLGeoScdDiZev7Dmxp6xK48cAhea9r
2vSC84kP9u3JzEhIjQxaKe9zydqgSS+WVF+QrgAAEABJREFULd/++5W9rtKHewg0mepcxpteve8z
yOigVbiW3Exj6IptW541hTJ6Gprs2plZczwxO9avOxrQnTucQNMNh7kvb3sjynzplVbV9r30bt6w
Yay9Z6DCUZV+Kylg6/JLaQVPJCT6qlJ1PTvTlBRwYYeR0Cv/A2YxQxda1/aV5eV6Kt9IeG6BqfQa
Lxx5fetxdf7xpAvhm0IGjhWGWiwr52p6+eU9NT2ay2iaCCMUsIaasyXaJdO4cmivLy2o753LNJ/+
6D0u3XAO2bh5TazpCnx7fcHhvfuOFOXtP6BS7IiVD1onZ0tVHybktzG+0W9tf362ed/pCvZt25Nc
NmwzSztF7Ja/rvXp1UjEUJGTvHNXWkHi0aywjdFdq2d6i6IRvIW+9PBeLt2QBC974+XomRLGVKSp
O3d/kpt/dOdh+cF1veveIziERO6xr+5fOU3aq/WH9vyxg69/pD5+ODt20BZANFlLSS4xSuasObhZ
2Xvrai81i+50gAxWm374QxoHuEauf29tuHlprcUpr289WkCTi6Gip+aCpJRcgyBo9Y63F/dqX8A2
V9STrpViy4/vMqUbniHr1r6wKKDnxKer2mZOw9ovqXYeoOmGQBG7/o2Vs0wrYChN/fD1AznqlIP7
A3b/LoweaUKFMsQrLa0yJ1sTp5gp6rUOmQX0xJGFhXeNDMKWJ++lm0OXtmZjXLj5uGqvP5ewa19y
/id7UuXvPSvv9eHTknuGhK7etmXxoNkrh5Eqgt1JUYW6SNsaIuZ2lr7ibBVNl+wYY5smv7QxSmra
xTVni1u4XM9X2qeAhzsHnfwi5/tmHCnLSSuOmRHSk2qxlTkqGh5JIiJDp97TgYoAgGesPstuXPe0
O7lvqAqbv6u6RgDuqSz11cIyfaDvfTSQ2KdZVwgA8HCaWPHs1Rs3Rrgz3JVM9fEP9r0U/2JUzK+f
fXnnO6kFI50jVuQh79ti31Yij125JFRIKnPOVfbvkWc3d+1LL97eB+EO0fpeV9XUtALz4xYFCWhd
pVDT9XZsxZk07qJ38JJ1yp6G5Yy3cll88AhG0xX50KSAGMrPljWbFqZVF9fQStyiGIWIcEmBqf9o
s6aonF4QlgX7OJHREsjit65a0F16TgGxK+kleqJVF9WMposq46Dwp9+ZWujl61bTelfmq+uIQ+jS
SJnAqMmrMJeNrqxvLqMrPUUvRBOHhfEvxHb3L7B1CVq5dglXpCUZp6oG72it16Qc07BEumj1ktk9
yZQkaOUKpSsZfnWdpvn07QIj9A5bsi7GndagTxe3DPMWq5X9Omu2lpkaCwgD49d2pRuEK9KYjatD
6IZW5meo+yZbwx1CpvXpnW5wqyyduXjVyukCtiy7oH6w04PVNzXT5yRT3SV9t85t2h33T2m/nJ10
po04hq1bEd5TVvZ+0euWeg/zm6xRx3VLEXt59j3XGLF3d4LZWpadwjUzka17df3SgN6xJl1V84az
XLkZCTN9ycaudIN7Vh7zwkbuQG3JPak2z19v7xs+l153aTiXVtx8azE6NdfGQSCLjvA2L7w2Jzmp
xCgKfm7LyvCe1MzWZVb82iUKAVGrMtR9Py5cI9cMk26YNsnVT06Pt7oLah1r3i4u1/NSxs735FJI
8w6luZ6ay/UUQf3aWw17Doq8oyNlDNFmpXZtLEevSVNVECKdGxk4+tMfAB5Kf8tptNAcMaNw82bn
f6eg+QbcF+6rlkTX2Jt/z0X/FAAO7wIOrjIfu3nvl4e3bVkRvSQ6bO50qYgY60oKjx/YterVj0fe
9axdV34+JzstNeX9wx/vS/h436fZdQau84uuXzVQ6DPPT0rGykER1idWsHWUujpyV6f1BvP7tajz
yll62Tmi7ygSjEdQhHz4662Mg8ycFFwwJQVNFWfLjIxnyIKwEC9TUsCVCtfRg1bevGf7jmHaed9Z
fatbAtdpDvS+vskwqsmIaE1PQWt6ps41plzmgpYr8GD6LkRPa33cejdr8vvkMl29b5yDFkzv0+fC
1iVwgZ+A1vQKipsHS1taq84VNHAdEBb49km47P3CQz3JiLCGiuKCUydPJn165H162CQcTeJqyG11
ZYb2od/Ct99bsHXFplY2/sp+NVg3f2UoPTYaSs839E5qhj2Euum1pXnnTqWmJpoP7MPHTzcYibGl
tGmwJiqMxNeHRjGaYwd3Hs44e3ks4/CxdUXnKmlW4h+u6DN9MuMVHC4b+lcZOxl3ommPH9i3L/Vc
qY4dYOEXCunCRQFRcwdrg8C2aIpq6GHJNdDoG9YoIgPpkdZ9UHEpwIIIby7yUJX2pAC1+RkFTYSh
B0PX8pvVXMokkIUpXPu+oa2LXEYLv768sqn3evbfR4MxNbkiLHcks1xXlCJ6JNDfDZzn58Dtd1NC
R3M9Dc316AnS7+LQ8Ocg4x0WQ+NaXb4q63LXY41FJ9NpmuYbFu2HeZoB4M40G27++WstuT8kfXOl
RmeRgS0B7tR3Vde+ONdI7g//e7LhuvF+CSIB7i3eTRPbxdZFEf2sItp8R199OvXo/o/y6krSdn6k
uDWm5mDY6lMH9uxU1QxQJ2eN+n5/NxkHyTjMEyp07T8qqtDcor5rlmLWoGugl6+lri7922uIXKS0
qlhHhsYlBV6kgqspsQr2cqHaQLwC5K6ehCYF6pJzlbpwSVNpQdWgA3CMkMhRLOrz2wwj4CbmZYlx
dLMt23sqFI5pdbQuVx/txWjOVhkZ30DFVHeJn0OyqvRsg2E2U3O+jLuoPtuvK5dhDQbuCrejd/+K
HyN29RSTIq2+adD+h2xTs44bSaFfUwVuL8vpDqoiQ2u8kLJz91HzkBn9l8xyJWA75Ft493kLo76e
W0+Jaf/23xBaeW4y6Pq0DhjuEOIYSlMPvn4gb6CjhdWzg34jdApYsi6ylJ4R6UkH05MI4yybGxY+
Tzlrrt+dNlwy6upbuMYgvtJ+O4eLY4REM9TvCmfEPrfkwr7kksLkA/SHSKYH0tVYoAyZ6WKukxvN
e1bi6S4a9BA26Lgcx8HVU9hvzRl6wAhInaG5+wRnvMKUisRP1DTUqJ/FDfbJVudmqrkxL2gU0tXZ
qLmOOytJwYGNUQcGfDujvs9xL5Q4juzDgmtyZZeeX362rC3a0WDK9QJn+7rLWLlIVVhQrG33M9Jc
jyV2Cv/+icmIzkEXRWyYNEulTsmpWDhVbstqc1MLaVITFKnEpLwAMArvp9VGBjl43OuROGp17P4v
agnAfeOdv9WE+zlI7O9xfepS3bWPTtUTADDha8DRh8hj3rNrJIbta5IqdBfyNLpZTpIhXm24mLjv
TVUN4xmyfHH4TF93L2d3N1oZNU87or+tEijgR391c1JQSaONeqVXfqmOSOf6u9uLyEx/6ZE0Ghw0
u1ZxV78lfoGu91UNR9JT02sJYgo0NJfxk7syYlEwrenl0YpfIynoymUc++2Iu34Bpz57D5duOARF
x0SHyGXciLNie4Yt/XT7qo80o1lg9waZk5Gxa8w7yqUbQtnCpVHz/Ny9XOga0nq+Nm3rhp35QxYY
I12wYZcsIiMrv+JicWFuiSY9hf584hW98b11s+6sR4O5kj26ViCSoPW7d8/LyD5bXK4uyisoKTxO
fz5ymP/yti1RHndURCOJ22xdAqP9BOqiwrQL2gVR0vb6wlMXjDRoiA7o9V6mvMJrTmSoywDJBY2x
+h2WI/2wYBxkwe4kX6POK2/0bDHnejJHRkL/FeRp8it0EW3cABwC2Uy/0bW3EitiwrxUxzWqDHWM
XFF/LuVCG7dpYR73uHYCAPzUbux8I7Hyw3X3cvL0zs7O1/5cfo21yHS8AKNzte3mG0cq9sdPI/fO
zZudv/1z5U2cGQDdHoiAgyN09XeX0IDDfHl/CPqaUzkVhHgv2bCm9wyR7cZm3ejnwx4zhl77tSOk
uY67qt+nDbm+XjuibjcSn5nT7U6cKT9bXFpbXEMcQ2abukjIArxFaXkF+aXel00XhIM97rMe+A6K
YHeG1vTyS9UCDZfLBJumeDDV9NT5ajVR01zG1e/WwKiMo1jCNcivqdMT7z4jvDbXVTVzE2e4DDpq
ifl3K00dkfp0BWKH6MHRpfYC139BNOf5N9b1nrPTqK9vGeFbVPR5C7qeDgzR6uq1etJ3XFu2uZJr
JCL2dryjtkPN6sxzdfQq/co1G2N61WNZc6OGYTHeIVHeIaab+uqzmccTEjI0aZ8cVio2BYy8U4NA
NJVWyM0b1Wci0vYmbd0wg4ya10I6Myp2ZhR3s/WyOiv1yH4atXx0dEHwpnmS7hKrqtGzcvsBswR6
HjnbkbI2XZWhve8czGxTRR0tBkeppGcdGI/QSIWoqLBAVVChVLI5GQVGIgmLDOqZR4lrSkOPJaNr
SHR8zPhGA9wwHF5EU1lSqC5u5nK9YJrrcT1fFFNJQdm5ghKpqaPT7bneSNn7KmP90/YXnUvJjybF
KjXdNCWNaQgAwOj865Lh2JnGxXPu2ZeIIxlXCn/ADBFw3/nmu9bjuY2LQu/ZqZGY2VBSjWF3AW7h
3Rgc7CDDK7C6Ki0XUAjFPV0DGEbAtd/vdzGXbdbRipZA6CbsXXtk6y7kaUbeJkBgulTLGtlxa0bg
IPOX0qqUOrPvUKlsdUFm6ch6fzgoAtwZ0laQqsotI9wFYVMiIOKSAlKZo0oraiMC95nDDcAxcKGN
2eCLZSSmYTjqLqjS8rXEUTbbk6uA0pre7KmELctIyayguYws+NZol/bO3PgFpKHgVElz7wVxV+CL
6f6QKnwH7Vhh76zghk6oyjtV1qeNQWtxdu4w/VNYvSk7Ezna9alx6itOF2lH9BZl/d6Cbjg30qS+
KKPf8J+1RVySQpx9ZHfWmcjcg0MgEvbpndF+ufD0ZXJnRB6zY5atDOOiCk2ZtvuMM1QUq89fKK0Y
KgdkXH196EbpirL7jpDKVuZn32krF/upiui45Qs9uZFxTMORcIeKFy2xCyd7hpa4jfksMKoz8ir7
vMSgVhVyI5749pnO2S1AGeRI2OKM3GLNqUyaezqERsp7fUOxk4X40KUVnMyrHO/0kzuMnQkpK0xR
cRNOK8y9gRjp7OlS0lSallrYL9e7Y4zH3MhAEWnJSvrkcGYNIe7zIxUYXhQAxmLvsZrL2uvkXqho
uL7nGMYWhfvUO59V1zWNZrT9sdPUXDuYOlxHdoCHDN8CjvqcN9f+9g/HzvWpZbHa86mHdh7W0BqN
a0B3laCrTUQbvarf5yOHXpUVcklCyq0pBgylJw++fqDwDqowjJi7DmzQljaNZUTGPkv0CosMFRJ9
/tE9x3pWrPn8sUP780d4vaK7+lfCjU0oC5abg56upKCKG5WDuCiGuSA8WKGN0ZCL5TrX0Jpegzq3
gdY/g2TmRhmMVEETH0NFbpmR5jJ9BkaVyGMjueEhTxw+eronGtCXH/8gmV6BFwVHR/sOvo0SRWyE
O623Jx/45FT3aJqtlzP2f6AadpQTbuwDGsRkpmrzhlQAABAASURBVPXUrtvrC97f8U5y1RBvwXa/
Rfb+A6rKfhvuGxnrLyCGwoSEjIru7Wi/nJFwOI8eioqY6KA7q9zamQs5NzXjYveh3Hgh9c0dR9XD
xHCG0ozUtAvaPrtGV3O+ipuqxtWlux2ErjBh6/aXNr+TWDzUMc9t1HQBacrZf+BkafcMQbU5R3cm
VpChsdrTqSf7DXHaWl+uqaehjVhuiiPtfaOWzrEjRk3Cu5+c7vNKQ+0lrWkiHsY1LCaUZhYlKfuP
lbaSWyuwX0VzKOnCxX3nEHFRRAc70AUmJSafKKOh0qxov94j1zLecxbRhIUtSd6TpO43jFjjpeyU
kz1vcedMnbMIqcktaqG53jxPc8MSoVcIPQNaCvJrSN9cbxTcgiPnOnPz7HAjp05XYnhRABgj/fWb
8f9zqapxvK+BDKdWx659v4wA3K/07R30ENW13iB3Fw0c4/+kacfYogB98a+LCntZc+KDPSc+ICJn
d1cR0Tdp67pb4Ev8F21Z0TNkgFihVEgycwo+2LoqJzDIV8zQq6MxkbNdvKOXhpx4N0+TsuvX+Yog
X4GuiJuVg/FVyOrVmpFONOu9IMz9eErNkVc3FwQrFC52DK0pxcwabibModhOjdq4QfPKjozcj7b/
PMU7dLpYV8JNHuk63ZuUVIxkvWhSIHM+rmmgN90VPcNDMtIgf3dSRutLxNVfMdwF4cEKbYwDkQy5
WNOAiydMozl6Bfd0OhF6BcgkKabuOVP75TLCGbHPL8nfmVyW8fra0iB/uSvTXFmsVjcYiWNg/Gql
91ArK5wZt35d1fb9+Rlvxmcn+AfKSEVukZYVegc5V3CdAgbnFhyz0DcvuaxwZ/y6lDkKV0NFVlEN
SxyC/KUFfRpxmN6ibPv+ouHegvFYuHrZ6c2fFJw5tGp1RmiAh0ivVeerK7lZTpeti/G5wz4RQkVs
bFDOJwVFR9eszA4NdidVhbllbbTyHORZUTBk+xRdfspO1Sd7PBVz/b0lTFtdWam6qIaWvGTOkpXB
4jtaCbo3l2x4oXTrwXS6Uc8mK+bIRVXq3Ko2xtN0fg3xi2zzxWOHjhz4xHV6YJCfVMQ2V5aoC8pa
WGIXtGJZ17QpjHR+/Atny/all6lej1eJPBWh/u4iQw1XaC7LDu6Nted6eYTErwhRv5tX8NHWX9OD
baqY1JfmFtXQsEUWuyquf3cbcVBEkKsqo65ITe94hYX3H4NTEhS/YZFm63F10vZfZshCA+RcPMqt
G1e2TPCa0Cj5aDMIU/OQM2qWa1cS5NV93DvRjE+Yk8u1MvMZ04RHxBQFKt1PJHHTygRF9ZtWBgBg
NOqajav3l/7vSzJXx7s0pE+ltv3fD2i0LZg5Be5rZfXtz7/7/aH1cmfxOMxNMBI03fj/9mma9DcJ
APTFt4DDJWzLbkF6xrmzxRp1SQ1XmRc4eE33UfgpZoaFzA3oc8HTKfj5LSva9nxUWFmUU1lEH5Cy
wcrZLkLvqPUHXVQJh9NyS9RZtOIndJ+/YtnKMJK4ecQBB63ELl2zsengnswa9ZkMrm7kqJ0RMct7
bON3uoWteW+/IinpZHq+JvdMBa2aLnr5+Vgm9ZXdFUQkZIatn/QkBY7es517KnJC1wBvSQqtr9rJ
AnyGrYwNUmhjrRsNudieml6vXKZXTc91+m0zZUoU63dt8z58NFGlLjhTY16I15zo+JVL5k0dblVF
Pku37vZKTUlSnSsoyssiAlnEsvi4QN0HW4cOOIiIvumuGYlHD2eq1Wdy1FxgFLlyZays+L1VfXup
cG+xg75FcpKqwPwWXnOWrYtTaA7QtxCKem2L/bSYt/aKD3+QfCJfk6UyVf8F0qDoJetWKuV3fizR
pb29V3r4MF1aRS7X4cJOEflc/NLAOrppQwUcQlnsC+sc885eUGelcfVtek65+gYuioldGalw6i7O
1obSSlrr9gwftiGA7VTllr3uM5NS0nIK1Wfy6BaFLn0hPlIwzPklco9evYrkFBYUqU+kcGkXI5R6
+YctWLp8Scito8LWJXzLXvHMj5ITM9R1Ver0KjVdW0VwZHxUSPdMrgx3gouS9yeqskoK00tMDznL
Fj67PD5mgD4a9n7KuZ4ZpmY43nOV3vYDvGD5e3vlyYkpKTnd+4gIJL7y+bFhsYvD3MioMa6+Mi9C
Qx9Br1yPmHppCXJLjGSqTDHW807oFRzomlRT5xgYHYzhRQFgfNCM49/3X6IZh9TB4rnppbprL+zT
tLShCgc8UK1jV7xX+sFamaeTxU+Nal07TTca73qbEQBesKrWXSFw/zKc37/5pTStbOmOgyvlqKLw
V/vlk69vOJRLQt5I2LRAQvjGPFlMzdyXd/8hSkqAHwznE7a+lFLjGr350LqgsfR2Ad6JiPkVGVfO
zk5NTS1Go0W+TNvYWDs5OdbXW+rbyOTJoo6OTr1+vLqU9ufq6qxtuHKzwyJzGNjaMvb2oitXRjTa
+Cg4Ojq0t7NtbXc8QqGTvc3vlnk9oZhMLCb3+9ZXDv/Qem3Qgp00aSL90emaiWXQw9JgaLt+3SJj
K1hZWbm5OdfUWGpqT6HQTiCwaW6+SixDKnVqab7KGi3Sssba2nqKVFJfpyWWQc8pYkVar1pkcgFH
kc3+F+UKTwt+Z8/8zrDtz2VXLRP8icWT6Uc9PfKJZbi7u9TWNnR2WqRbja2trUhk19jYRCxDIhFf
u3ad/hDL8PBwra6+H0dUkTiKjyW+T/jjgZlF5UHQrm9mGXHv6SEa85K5sQMEsugIb6Qb/MG26om9
qNeOZKvTDydzrVEilUH8Sze4KWDURTXM9Mi4MKQbvNF+OS8ps4YIvGNjFEg3AGB80UvH6z4oWzxH
smGxh2iiNRlXrddu/ndK9d/OWCrWAbCcJv2NjX/Wzp9u9Z8/dbOzHeexDlsMN945VptbTq6iWRPA
4BBw3D/Yusx9qw6Uu/orgnylxKCtLCtVm8YgCF37wqJp6EDPH3p1wtpdJ4zeQcFyL4FR11CtKdaY
+ndEbrw1RgyvMNLYHf8bS4AXms+fTD2Vr8nNUdcZaaa2ZCE+PQDAMo6d0Z39vnX7cq9g2bjlqKcv
Xv3d0UpaSyQAfGX16Te69MLm7f/mNUs+bqfGmZLW3/65vLV9glhswZZTAA8ABBz3D0bkGTjX31DZ
VJGemqc3CiSe8tBo5Txl1PwAKZpv8AkjnRkWqCnSVuZn5za1EaFU4Re2JDg8OmKWnI/NN4Bf2GZ1
yvHjpgkHXIOXvbGan5kaAPBErc747wcuhT4q+lXElAiFw4QJVmRUbtzsTL/QfDRTW/iDpdrGA9xN
9S3G+P+5FCIT/WreFOXjDtbWozw1bt7s/Oe3LX89fSVfw/WpEQj4NgMmwF2HgOM+4hQQ+7sAXCbn
P8ZjQfyWBQTgXmB84g78JY4AANw9ud/r6Y+bRPDLeVMWz3aabHcHXy+bWo2f5zT+5fQVjJgID548
jZ7+uIoFv4yQ/nyO5M5ODb3xbzm6v2ZdwSxCAHcEAQcAAAAAjFWtzvjfKbX0J+gRIb1w/SOZKMhX
OHGgC85X226oL1+7WGEoqmjLvGipgTAB7hN1zcb3jte8n1Yb/tjkx73sHve2e2zqJNHEAWph+us3
C8sM/yrT52v0F8rRmglgNBBwAAAAAAzEJfC/D/zH0z29C9mWS5rvT37294Sv61tvvcjmkZ+/nPIf
j9rqC36z9uDnl/ssYEpgxCvPLYhSuE5mjNrKywWFOUc+yz59+Qb9raBfbUz8d9/+XVDrsl9c+7Gq
iTBTww4fWBFU9pfn/lh4+wQz9o89lXjgF4q+D7ar/7pkQ/p3RpvHfrE++T+n2+rOvbT2wy9N03TY
B/48ee9C8tmuJX/6obXfRnUxnv9/O+L+Uj/EdN4jV/CDgf6Qk/UeHq6O1lcnMlzG0dHZqb928+q1
jqttxrZ2i8yhAHA/azd2/vNCC/0x3xXZTrAXWk+eZCOa1NV9xdDe8d1lhBoAY4WAAwAAAGBw+ssn
vynTEoHU0clXMevFrY94kt2/+fpqVxYgEM2e5WnLtrWLHomYNvnzy7faI3g8sTxxu9KTtF1SF2TW
E+lUz9lP/dxWffHs5caeHKGqIDvzcq/253UXy0aQMbTrfvj8s1MFzCTPwFkRXkZ1VkFB07V2zQ99
5tWUzHhmltPJLxrZwTfqqhVz82bHjRs0cLn23Xd3PFnsSHxbiQobwAD07R30p5ag+wnAOEPAAQAA
ADA43cWE//lbgYG7aR/4bPLeBbN/8qj0m7xqU8WEcXCdN01Q9c2p7x5bEBQ6dcrXF7saXAicIp6e
5cmWvb9h3zvd2QHj6KJgWnolDm3f/f1v276+4z4abP33H/3pe0ImRf7m0QivG2c///Stwv7xRDtr
F/STwGn/SP9uwApUHbdRFYxDezvb1maRaAMAAODuw0i8AAAAACNk7PUvR+T9mJ/oakHWuZOaNulj
M6Y59jzh9JiXHan8XlV5Kz5gm+oL6u/OUJptBbkl7bJZP5XhUhYAADxE8GcPAAAAYDiCSb6KGSte
iJhGrnzxzx+0XRHHJHnAVClbl3mp8TtJXXvoo/O8Jp1tMiUabNtVvZG4PhLkZVPw3WChhmCKYkak
8VYLjnbd5bPfXR2PgTCMV8/lnZU9G/UT34Tvvh/geZFT0KwZPoyd0XijnWXp2papfygzEAAAAF5D
wAEAAAAwOK+FyccXdt1mLx/ZcfD3PQNwCF1nK8Tk8tff1V2r+u5iFfnZ7MecmMIq7llD3eefFTz9
6qzf7n3zp7kXVd/knfzm+9sSBMHMZ1a8/8yt+1dzP1qyLadsPHrlt+tLvihsjHoiJOjo9wW3P+06
67dbZ/W6X3d4w67b+7kAAADwCwIOAAAAgMHpCt7+n8xLZJJUNuPpp8KXv/xCu+Hg2+e4jMPe69GZ
U0j1mR+qjKS17ocCneCZWY9O+6zKNOzFjbKvPlxSX/bbFxZGzVXOnKt8hbSps/7+1n+nn23qWbTx
/GeJCYV9WnBUjduYg9cK/lFQ9UTIM4GTv2u67cm6c7//fznNvVtwaJBuAAAA7yHgAAAAABicvu7s
uYvcIKNf5332j4vv7f335S8sUKn/dtZg4/nYDC9G/2VhXav5ZZqW5UEzglwzv7vc1SflSmH6f61L
ZxxdZs+a8fTPFj4z95e7DfVL3r14pSvFMF5RX1R9c8eDjI7QVc25k5URzzw1w/Pz257TNxacu4hB
RgEA4AGDgAMAAABgRNi6HzIr26Jknr4Sm7OsQ9ATU22J3S/e3PuLXq+JeMzus8t9xtFgm+pPf1V/
+psfru7duDIwJEh0UdVE7gLWUPflPy8vfz5s9jdVBAAA4CGAgAMAAABgxGh0wdhNZggjeSTCy65V
nfnWXwubOzvpM7aOM+L/c0FQ6COTvyq8MsAvNn5XZyRBkyeLCLkrAQchNy6dyylY9uwvZhltCWkn
AAAADzgEHAAAAAAjwoUaMjuiv1qlvyF9LChIYtR8ef5mx5KIAAAQAElEQVTL7OJrHR3c08KWx34W
8eJjMx5zLDzdNOmxQKer6qpq463fnU1/V1dVrSN3DVt38TO18b250+ntSwQAAOABh4ADAAAAhmJt
be3oKO40NVIYd1ZWVjY2NlKpE7EMGxtruuKTJk0ko+BkbzuB/huwbqOjjmu4MdFbofiRxPhtyjlN
h8ecCJmUNH99uc1+iqOoq2w6i6v1RKl4KsCjuFQUvWbdf3hf/15dVqq9zjIT5YGBj4uvnflYXWXn
JLWzEQvpdzC7x5/51dtzek0ia7x8MuVf51toGiISWBFbr9DVq6ddbe/ofvpGq/rsn3OusNJHfh6t
8BZMdFM40AefWPbrt6Ovt1dc+HPGZZ3RxlEkIGSC7WRHqZTeIJozmtq5wW50P05ymCJ1mmjeKDdu
o5puWJFOYtqzN2oLv/lrXvN4zFB7C925ltuzEyZMsLaeYLnlCwT0wLSxt+8gFmBlZdnCoSVDly8Q
CIhl0MJxdHTosNxngrW1BT8TrK2JFZloa0ssg37mODk5WugDk+5Xaxtri35gTpzYaWc3iViG6bCX
WKZs7sZnAj2nRCIhsYzx+ky4du26Xv9QT/r9wAQc2rStG3bm2y3cvve1EEsddiOiy34tfl8WCXkj
YdMCCQG4DVv66dZVH1V4xe44FC+31F/XEa1IdcrWzXuKxIt27doUcE/Pmh71GetXHyxwVL69d81s
nD4A942Ojg59q/7GjZvEAuiXdQcH+5ZmSw20KRTZdXZ0jnIcTdtrRlq9Fborle7mB67Wl/7t/ZR3
vyy/wvj80teR6M78q7rt6lV9x01zNfjqt3mVV5WBgdMFHdmVXx5JcYoKnhsS+FOm63f/ui95b2p1
K3fPRn+dK083RfDPFb3ekZUUf5H1dfMNRnTtBq0DiH0XRPj2XiOtsOQTVdl1V+enYp54rOsxwaOz
gh8lpP272k9TLrYYbfTX6JI7jW2tLc3cW7XkZ2VeDv7lVNLRbrjafLX1to0yqyYFf1FVtpDxJHV2
amm5SixTmbGdyNja2l5taSWW4SC2v3atnW0f38yni9UEK1oHttxhP8luIs0l9a2WquTQdKNVb7hh
vEEsYIL1BLHYwXKFYyektXerNkMbsQyJk7i1tfXmDYtEYzYCG3uR0HKFI7IX3rx581rbdWIZU6SS
lpZW+plMLICxZSZNsjV/7lnC5Mn29BOh/bpFPhNo6EbTjXHZszc7LHLs8QhacDwo2OqkVzfuL5He
R5VVgIGxFxM2r0mpka3YdfBZn3sZ8QDAyNBLkcYbN4yWqczY0K+6nZ2scdwmR+1n4k36ZW+0y6/K
X780fv2AT7WVbl8Rv50QV1dnI2vs+UJZnvqnH6V2vaQx8+TrmScHWbQxL3HXjEQyGPaHrOWxWba2
jL296MqV2/q0FKX+bEHqYEu+kPTOjKReDzSoX18R/zoZYKNoNdXSs6iwrKX2LI3GBIIOyx059LC5
ceOGhZZPL9XSfy238oIbAvoWFiyczk6ablho+dYd1p3Egp8JtjdtaWXScsvv7KSH/Q0aExAL6DQV
viUP+w6aZVtu+cT0mWCp9oATJtDPTEse9pYvHEsu/OGBgGO8ibyj4xZ5ER+ZiADc1xixInLJcj/B
TBdLNWEFAAAAAAC4axBwjDfGY97i5fMIwP1PKI+KlRMAAAAAAIAHAT8DDlZ7NjUlSXWuoKyF8ZQF
BUfFLZXd9pryxA2bE8rcl+/dFq3PSEzJLiiuqDN4x+/fETeNabyUna46d7ZIo7ms1RlpRc/B1VMe
G/f8khBpd4N5tvTw1lVJFbKlOw6u7B4oQXfud+v2pDcRSeTGQxtmdQ0Coy99f/PWI2VdSx5gDI5b
wwosE51JTjxZWFCi1QscvALC49cum+fC9F1vQ0WOKjE1I/dCjV7krvAPjF0a65W/c+ghG1qLP16z
Ia2Su6k9vnnV8a6HpYt27Vhatm/VB2pmzppD25RufQuoInXXqgNqJnjNoa1KN8Zwfv/ml9KaFat3
vOVfkZh4MreoopK1kwUERccuWhTicdv7GkpzVCknzxWUVFQ2Cbz8FUHBs6Ijw2ZIGDKU3u9Sk5Sk
yioq5X49ODxuxbLoaUK6VrUXVImJqvSiGq6IgpXr4pfM7l9EpLE4Iyk1u+BCqbrBKPGVB/mHLIgM
nzdN3GvjtGczTp7OUReU1dQ1tLFEIHKWKoJj41cq5b1b1tzBrmFr89IOJ2UUlGnrDEZCXzPVQxGs
jI4NmzncJvfdoSGxcTFewxVLblGppokErd31doyH3nLH6u1jcPQ6a2L12YdT6GpX6IwCiW/g0hUv
LAkR9zsMGi9lJCVlZOWrK1kHmZ9iweIlC4WqNZvT6qY/9+fdMd4DFoyu4A/rdp0wzY+o+Whz1Edd
D9/WXaX5YuqwJwtpr1efOHbydJFGXaZlnb2DAhTzIiLnh3jYk6ENtzd7DozdS0hOcpKqwPxRExoc
tXSpckbvwUFGeKT1vFiVmpajVnOfRQKJs7ssIDw6NnLBtF59yvTVZ1VpKdxranSMVEHPrLCwWGWQ
G0MAAAAAAGBoPAw49OVJu7fvz28jQu/QiCAJ0WpUB1/KDwkduAJg0Hz6zpozGj2xk3i6e7mITa9q
Vqd8vF9ldPWUSqZ6i/TayoaWupK8hG2FZ2kNc7GPqXbEuAbLXZMqKotL61i5uarWWlWoNlXMdMWF
lfpZTqYKTHtTacFlQjzlCpchqyCG6rR3t6bna2ltytXRTt/UUpmf9vqrzW/tfmmey60XnT+8/ZWk
CpY4KOaEeYmMdcUZb25Wz/UbZhgkxnnW0qVtaakZaoPAa44y1NzjgJHOdrHzdokMTVRn5Z/Muhy2
dGqvNWRrsk6q6RvNjQnsVXcy6vOTXzmcV+eiCA0LlzWVF+Rn7M/PPr1i21vPyu177YKUvTv3nDGN
REbr247GyqI8+nM8teCNHWsWTB22KmbUX0h+PTFPzdXx7ESEFoVq54Vy3Y6XgooPvvKRWi+w6yqi
M8dfaTC+t+v5maJeRfTpztc/ojuUsqO/ri9Tp9OfFNWirds2hXVlHO2Xzx0+cFwjcvdylHqJ2nQ0
GmioyU07mJuvfmv3ml4FPsJdw1ac3PfSu3k6QkSesrnBHiLSXFdVnp70sd43cKZyiO2lO3TnK0ka
bocGh3k50h2qenND4SA7lCsWWvgaIxE5u3t5CiQC5t4cq/SsObZvTaZaR+gOcmAaWnRl9B1rGnft
WN9reJfanIOv7MioJAJX/5CFLgJ9vebwju1n53gMM/KSSDpvaTSrUqWXGUXTwxb6mXYZI5AH9EpP
RnSy0BX48PVdKg3XV5GLFURNFbkq+qNKW7rl7ZWKwTOOEe9NQ3XK3t9mFTOKYMV8X7rvCtNTDqbn
FJgOoa6XjfxIa8w78ubu4wWm4d4YodTL144hbWrV0UqhPHRa19q2X87YufVgeoPpNY5SV7ZZfSaD
/hzPfO69V2Pk6PUGAAAAADAk3gUcbKnqw4T8NsY3+q3tz3fNs6Ar2LdtT3LZgIOytOSeIaGrt21Z
rOg9644idstf1/r0qtjTy+zJO3elFSQezQrbGG2qvdh7BiocaTWsUNMU481VVNi6/NI6WikSEn1V
qbqenSniXsZVII2EXuL2Grr6YdCkF8uWbN0WH8ZdeG+vP7d/x57jZTmHM2JCn+266t56IXkPTTeE
inU7Ni71M19R1546sP1NlXbIRRNbiSI2zoG9kKEuEQctXra+zyCjitgwaZZKk6aqWLjyVkjRWqxK
KyHEeVasv7j3oirz87yiNx6Kn2UunMYLR17ferwg8cPjAdvizKtEK+2J+2i6IfJftGVt7Lyppgf1
5ac+2PemKmfPBwrZ1ijv4SKOyjN5rhGrDq2N4upsbHXa3l07MzUJO34rIsK5L+9aF8XV27sqe2UZ
iTkxM6Ok5l9szPlkJ003nEPWbXh+UYC5CYPhYurBNw/kHT/w8ezpL80zHRK2LoEbDxyST71VDu26
0hMf7NuTmZGQGhnUqxxGtGv0mpQkWh/2Xr5324t+vZdZXUfshtjM1uLk/TTdECrid2yMG8EO7VMs
Xdh7cKzSsybTGLpi25ZnTWeNvjrtAN1BNccTs2P9uneu7tzhBJpuOMx9edsbUeYGPreCg6FwfbiW
SeoL08tqXMNi4wccZHQEJws9PPbspemG+8KX18Qr5U7cWrGNF9J27j6am3QwIXjwoXZHvjcNmqwy
xbq9G5eaW1hwB+r2nZk5ew7PUmwON3+ejPBIa6/P2GlKNyTB9Kzp1SiJ1VbU23UdjWx58t4P0xsE
itg1G+PCzccA3faEXfuS8z/Zkyp/71k5BmQFAAAAABjCBMIvtHJyjF4Ply5aveTWLJKSoJUrlK6D
/IZr5Jp+6QatYzlN8+nb5FvoHbZkXYw7MZSeLu6eIk3kM9tXQAzlZ8uaubusVl1cQ4SKRTEKEak5
W6Jt5x5t1hSV64lAFuwz3LTFdnNXv7Q+rKtbga3LrJVLQ0RcoFBe13XJuzk3ldYYiWLpc4t66l2M
dMGK5+Y7kjEQK2LCvAjRZGSo9T0PNheknqPvJVMqFf3qus7KdXGzegrHKSCWKxZjRVKqutH0SPvl
7MOqGuIYtmXD8nk99TqRz4LVLyzxJPp8VdblEUye5LvojZ5qPOMxPy5aIaD1yRbXmDXmdIOynRoW
F+NNSBstYfNbE33picSMOiJdsmHN0oCeDhrCGTEvrItwIE15KfndwYHIo3edk1uaRB67ckmokFTm
nKvU91ub4XYNa9DRC++OUrljv2V6eA/VP6W54Fi2xrRDl/TeoXHLBt2hvYul+xfuxbFKz5r1XekG
t3C6gxYFCQhLA5SuomMrzqSlNxBR8JJ1yp7uS4y3cll8sB0ZB8OeLIaCY8m5BoFixfqNUeZ0g1sB
p4DojSsCGaLN6j5cB3AHe1OgiHtuUU//EXqgrlxODyFdTmr6pe6DfERHGs2bTnJtNzyj33h1eZ8u
V4zUu/vXa3OSk0qMouDntqwM7zkG6LbHr11Czw61qvf5CwAAAAAAA+BZC47WqnMFDbSeELLAt0+l
wt4vPNRTdbzq9t9wUIQNUp1jDRVlpdy4Bk3axiYjS4y6Ylo5bKsrM7QrTTUrxkHm707yK9QXalrD
xPZNFWfLjAx96zBScEytyavQxXi46WvO00qmQDbb14EMTegzL0Da+wHGxZ1GNJUGrZ7WlWiVR1d+
tqiNEO8Fwe59rtNK5Av8HdIzRz8zvb2vMtY/bX9Rdlp+7Gwltw7t9YUp+XS1FbGR3v2uCUsCwhSS
PuvtpQzxSjleecHc04GtK8pRG4jIf5aiX0cPkfsMX7vkKu3FqjYybZgmHF7+Qb0bEdgKpa4iom5y
Dwpz79W2gpG4SEWkgm1qM9cm6dXsU2U0glHM9u13cd7OK8CDyVRXFle3Rkl7ltCuK1eX1NQ10Yvk
zSzL9cqp4zoI1Oj6JTDD7hq6aZ6C9KK8/Xs/1C9WhgbLRzQgF6rkRAAAEABJREFUgq7cFEDctkNd
FIPt0H7FcstdPlZvO2tsHaWuNJRpatYbWMKlAC3qvHKWCIIi+o4NwXgERciZ/MKxzg8+7B7RV5zm
wiz3oFs5V9cLJb7eXqRQU1Wq6+6Y09/I96ag/76zdVFE+9vlnqk4XaJdNO3WwDTDHWkt6pwKelMR
eVueeEuzOoPrExQUpnDtuz62LnKZI1HXl1c2dbXEAQAAAACAAfEs4GCbmnVc73T3/pdaGQe5o4AM
EHAIJY4DTIHZeCGFa8reRAZ4C5ZWIImp6sK4+im8SEVlUWkdq2AvF9KKvVeA3NWTBLkQdcm5Sl24
pKm0oGokgxpwl2olfVeEEYhFAm6+4677xpY6eoWWVvUd+y3KztVFTOtIZNQYj7kxgYeL8rJSCyrC
orwZtjKHu54smhMZett4Ga6e4n4P2Tt6uAq4uiV33Vtk1F3WcjW4M/t+HrNvoDcT6A2GdiIesi29
QOTi0OddGAFXFAI7b2GfMmKEQq4yS6uMpmqtvkHLdX9oyHjl2YwBl6vvjkIIW33qwJ6dqpoBatqs
Ud+vM9Owu4bxWLhyydkdR3OLVHuKVHSPyIJnhUaERYcFeQ/R14Pu0KY726EiF7vbD6N7cKwSoWv/
s0ZorlmzPU1aGmgYJ3V1sbttE6Q0iagjYzPsHjFoubIlNUc2rDoy4BL0bYM2dxj53hRJXYW37zsa
rml19d2jqIzkSKPF1URvOXj5Dn5esM11XJGSggMbow4M+Aqjfqy5EQAAAADAA+7BnyZ2gMpcffYe
rsboEBQdEx0il3m60wqnPcOWfrp91Uea3i+091QoHNMqaXWxXumVX6oj0rn+7vYiMtNfeiRNc7aq
2bWqsJIQiV+g67Dj/wnIPeTmHznXOe9EkSrrstLbpSItlRv2cn6Mwm2Ev8/0v8n4hiz0lw5QtoxY
Pl1s2ZEChLKFkQOOtyhwCzBXUQ0XE/e9qaphPEOWLw6f6evu5ezuRiMx88Qi+tvGahnBrrH3i31n
v+JU5rmLZRW5OYWa/Az6c+QDxcZdG2OnCcn4EAywKvfkWL3nRnqyOIRGhnsNVPzM1EDXwWOccdib
3T1l7uhIY41DLtO01V40dnQZYPtpqqtwRPMNAAAAAICh8CzgYBzFXEv1Jq7td5+G5WxLaZNxhAup
vZBR0EREc55/Y114r3b4Rn39bRfVJT4zp9udOFN+tri0triGOIaYO0fIaEU6La8gv9T7cjlL7BTB
HsMOajA8gZ2E1jyb6KVpcy+AHm119c1kjCTyWKX7iaSKNJV6bkBOOnclPzzWT3z7C+uqmrsbBXRp
barm2ts7i0XcpgtEU2muoRV5KlfGzxqHrb4TjCPXOkAn9ImO6z2vym30NadyKgjxXrJhTZ9RJI3N
urGMYiCRL1gsX8DdYmuL81ISPz6Sr97/UXbQYIOqjscOvU+PVUYocbQjpLmOa8jQJxHQ12t1xPKE
DhJHQhrEM2OXxU0bVbV/JHtTr60z3L7v6MkgkEw1NV0Z4ZHGiF2d7UhZS93l5vawQeI/+hquSI2u
IdHxMR4YTBQAAAAAYBR4NsiovbNCRis2VXmnygy9H28tzs6tGuEyWL3BQGsfIse+3QH0FaeLbp/b
wkER4M6QtoJUVW4ZYXwDZaZ6tYjeEJDKHFVaURsRuM8cflCDERDR5dArtxWn8mvaez+uKz1VNKL+
KQzDNeJnB27HLpRFRiroOquSEz7N1hGBIkYpGygj0F3IUfepoRoqM/IquU1WmIaHYFynB3rRl+Wr
ci/f7Rbz9p5BCmdarT2XVjRkQMA2c71pBEK3Ph1e2LoLeZqRhmBDY9z8wleuiFHQhZap6wYLTUQ+
A+/QevUId+j9e6wSB5m/lNbG1ZkFtb2PAra6ILN0JIcFY+7wYhjt/hD5zPOjG0IDO00rGaPB96ax
4nTffdder+aKkUgV5s4mIz3S7GQhPnSLhxwo1PwaY8HJvEoMJgoAAAAAMCp8m0VFooiNcCdEm3zg
k1OXuzKO1ssZ+z9QjbjbPyNyFNOqX11mWs98H+31Be/veCd5gIiEkXBDGxB9SSGtsciC5earubYu
8tlTCVvFjXRAXBTj03ScGykjREJrQYkHE3K0XdUqfWnKgU/Sm0by6+aL6m11Vc3tAz1v6zIrNtiO
m/myxEiE8th+I1/2aMjY88HJ0p7JMjKO7kmtoTW6uTGB5v4sttPC4yIciKGQlnlp35pYu640LTW7
1HLVM5Fs6bOBItJy4sCHaf3iFVZ79mTqafOD9GK4kKt9p9yaSsNQevLg6wcKR7lqOrqoc323i60r
K6W5D3H0kQzWloSRDrhDkxI+HtEONS3iPj1WCeMVFhkqJPr8o3uO9RRy8/ljh/bnt43k90Uu3FAv
uss1o23uIQ5aHMMFdim9yraLoSLnZEre4DMr38HeNBYkfng4r3v5OvXxA0dyDYTxj4w2D3M70iON
8Z4TPZ9mc1Vpez7I6PPWrLai63OMvmbRQk/CliTvSeo/BUzjpeyUk6VjjnIAAAAAAB5wvBuDQzgz
bv26qu378zPejM9O8A+UkYrcIi0r9A5yruAmWBkBt+CYhb55yWWFO+PXpcxRuBoqsopqWOIQ5C8t
uO3CuL2nQuZ8XMMt2V3h1z1lAyMN8ncnZbTmT1z9FV7jNKiBU9jzbyyteSWpInnHuhOeiiBPVn1G
o6NX5qc7qEtayDA1U7FCqZBk5hR8sHVVTmCQr5hhpLNjIm/NSclIQ2NmuZ7JoEmQJHiA4UXNXKfL
2MxDq3KOK4K9marCgip6JVoQtGL9upCe/izSBavXnK/aczz/k1VxaUFhgTJuQEqjrkydW1Sjdwx7
a064nFgI4x35wsYL29/MzNsZ/2JicGAQNySqUV9fXpCvqTNKl+xSzqPbJfKOXhpy4t08TcquX+cr
gnwFuqJCdRNhfBWyerXmztudtBvK0xI+2XPAQRasUHiKSVONplitbjASgfeSFUr54PvFKeyFN5Zq
X0nSDLxDR+C+PVZtp0Zt3KB5ZUdG7kfbf57iHTpdrKPBShM9frxJScVwZcxI/MOChOrcMwdXrc0O
ne4uEQnkYTHRA/WZGoy9X/TGePUrBwqP71iX5RsY6u8u4pqE1GjyuX2tWLFrYYh0wAjvDvYm/VRx
rDiybd1xX0WQo0GdX8HFMc5hWzZEdnVjGfmRJpkVvzZSs0OlUR1cpfrQdXpgqJ+YrS/Nza9gYrYd
ildwU/9IguI3LNJsPa5O2v7LDFlogJxLT9jmypLC3LI2JnhNaJTcngAAAAAAwKB4OMioyGfp1t1e
qSlJqnMFRXlZRCCLWBYfF6j7YOsIAw4iUqzftWtG4tHDmWr1mRw1V/GLXLkyVlb83qrbW/6LfGb7
2p1oaCOO3rOde7rZC10DvCUp9PqznSzAZ/xqHeKZK7cd8lMdPpaRW6TOqiKi6WEbV8a65ux5pYSI
HIcZetEp+PktK9r2fFRYWZRTWUQfkLLBytm9psxw8g1ROGbUNUnnRgYOMhCDQKJ8YctK9eEPktPP
5BEBrQQGRccuWhTSd1AASdCmXTtmJiUnqvIKMlUFpscYZ++gyEULYmJCJcSCGOmCzTtcg5MPJ2Xn
5udU5pseFEoVwcrYqOhFAeYdxHhHrT/ooko4nJZbwhUjEbrPX7FsZRhJ3DyagMPWhdZOjafyCwuK
co5z7ygQOUuDIkJi42IXTB16TErhzJVb6A5NPJaR1bVDlRtXLpIV71szsoDjPj5WiVvYmvf2K5KS
Tqbna3LPVBBH2aKXn49lUl/ZXUFEQmbIPM52qnLjhpqde9MKygrTywrpIzJh+Hy/OxqelpHHbDzo
qTqcmJZVVHjCtBBuwmD/kEVLI5dG+gy2qDvYm0L6UbMmNvWThBR1Fi1dZ9ncsKi4pcoZt47wOzjS
nEJeeG+v/PBHKSfya+pK8o6XELqbQpXLoiO9e3aKvd9y+prkxJSUHE2WyjyIrEDiK58fGxa7OGyk
QwIDAAAAADysrKp1Vwjcz9jyxFc3J5RIF23ftSlkTBN2NOa8t2pHjs530cFdy2f0v5JvOL9/80tp
zYrVu95bjDEOYXTMR5FWtnTHwZVyHh9F9RnrVx8scFS+vXfNbIsGdgCWERHzKzKunJ2dmppajMYb
xAJsbKydnBzr6y31bWTyZFFHR6debyCW4erqrG24crOjg1iArS1jby+6csVSwzc7Ojq0t7NtbdeI
ZXh4uFZXj3Xq8MFMmjSR/uh0Yx6IfRD0sDQY2q5fbycWYGVl5ebmXFNTTyxDKLQTCGyam68Sy5BK
nVqar7LG8RnbrB9ra+spUkl9nZZYBj2niBVpvWqpPtUuLlJ6zt68eZNYgEAgEIsna7WNxDLowulH
PT3yiWW4u7vU1jZ0dnYSC7C1tRWJ7BobR9oV/E5JJOJr167TH2IZFv3AHAuJo/hY4vuEP/g2BseD
rlVn6DegwMXUTxLpxV7PkGi/sU1Hqi9PP5anI4LQ2IGHFwW4I+365ta+jRQa85L3q7REIIuO8EZG
BgAAAAAAdxkPu6g8yJpzD7z6Zj6jCFYoXAT6+prKslLT6ACy+A1LZowylWBr81QpOeqCM3lqGmh6
RseFoYEGjB1bl7lv1YFyV39FkK+UGLTcsVrWwhK70LUvLJo2LkOZAgAAAAAA3AEEHPcVgVdIUFBT
ua6s4PiZFlZg5+WrWKgMWRAZPnvqqJtvGOty0o6kcc38GM+wja8umYnmGzAOGJFn4Fx/Q2VTRXpq
nt4okHjKQ6OV85RR8wOkSNAAAAAAAODuQ8BxXxHKY9bsiyHjSjhz3f7MdeP1MoAuTgGxvwuIJQ8k
F+W+FCUBAAAAAABewRgcAAAAAAAAAMB7CDgAAAAAAAAAgPcQcAAAAAAAAAAA7yHgAAAAAAAAAADe
Q8ABAAAAAAAAALyHgAMAAAAAAAAAeA8BBwAAAAAAAADwHgIOAAAAAAAAAOA9BBwAAAAAAAAAwHs2
BAAAAGBwVlZW1tbWHR2dxALoknv+tYQJE+i1nE7LLd/KiljbWJObVsQCJlhP4JZvwZW3ouVjueVT
XOFY5MDh9qz5yCSWYdHCoQsnlj3srSxcONzBad1hkeXb2FhbWbhw6BZYtHDoJhDLsOb/ZwItHIv9
NeHxZ4LZuCy8s7PDQiXMF1bVuisEAAAAHhQRMb8i48rFZQr9Ymehr0tWpprqzY4OYhkTTDXJjk5L
fduznjDBct8lue/TVlYWLBxa0+u0ZOFYW9+8eZNYhqULh9uznRxiAVam9OrmTUse9lbEcpUcyx72
+EwYnMULx+KfCRM6bvL1A5PuWfqBcP9/YF5ru3b1qp6MH4mj+Fji+4Q/0IIDAAAAhlJfj2shAAAA
wAMYg+OeY0s/fZVebfu3hNL2oV92eAN92f93uLydAAAAAAAAAEAfCDj4i72YYIo8Ph115DH2JQAA
AAAAAADcF9BFhS8YSXD0cqJ1CxbbEgAAAAAAAADoAwEHbzgFRL0YQF+Gs38AABAASURBVAAAAAAA
AADgdvwLONrr1ekZ2afzSzVVNXVNRiKwk7i4hy5eHh+pcGJuvawx571f78ghc9YcWutekJSSwr2+
RRSx/tDmcCf6NFt9NjUtJUetLq7RM1KZf+CCqOiFYR72txagTdv66s58Mn/r3t+FiW89zFanbN28
p0i8aNeuTQFC0yPliRs2J5S5L9+7LVaffTglI/dChc4okPgGLl3xwpKQfg0uDBU5qsRU+poavchd
4R8SGxfjRUaCLT28eVVSjWzproMrfWx1BX9Yt+tEE/eE5qPNUR91vUi2YtfBZ31G1MRjBEugRX3i
2MlTRWp1WQvj7K0ICIyOjV0wTXjbqg1bmAAAAAAAAACWxb+AQ3chZf9HhYyzu8TRXSZsrqtq0VVp
ThzYnpu35r3NSm+mz4vZhnP7N+dlVRHGUerq6S4SCuiDrcWpb+74JNdUtxc5SkWsVn1GRX8Sg5e9
9WrsDBEZFYPm2L41mWodEUicHZiGFl1ZXsK2msZdO9YH9CQChvOHd76SpGGJgyI4zMvRWFesenND
4Vy/NnKnRNJ5S6NZlSq9zCiaHrbQzxTBMAJ5wIg7sAyzBLbi5MFX3s2p427TLZKyTRW5KvqjSopd
/1Z8kFP3YixTmAAAAAAAAAB3hn8BhyRg2cH/2+gt6Uky2MZLeQm79504cyTxQuBrIeLeL2bL8nJ9
lW8kPLdganfKoC/dt5erkEuCl73xcvRM03IaL6Tu3P1Jbv7RnYflB9cpRtX0oCU30xi6YtuWZxVc
5V9fnXZg187MmuOJ2bF+UebYpbU4eT9NN4SK+B0b4/zMrT+0pw5sf1OlJXeK8Zi3eJmkvjC9rMY1
LDZ+hK02RryE9kuqnQdouiFQxK5/Y+UsN279DaWpH75+IEedcnB/wO6uVi360sMWKUwAAAAAAACA
O8O/WVRsXXx6pRsU4zQtPH5lmIS0FGSWt/Z7tUAW/+qqW+kGTRnKMrKqCBEGxq/tqpATbniLmI2r
Q0SEVOZnqHVkdFwj13elG5TIY37coiABTVgKNXrzQ80Fx7I1hCiWPrfEr3t9GOmCuGXzHcl9huXK
wUiY6Us2dqUblFAe88LGSCkX5ZxUN5oeslxhAgAAAAAAANwRng4yyjZe1mjKtHVN1bVNRpYlbFMN
FyPUa/Usse+dfvjOCnXpfZ+tKy6to/mDvzKoz+PEzV8Z6piX3lB6vsEwWyIkd8xBEebj1Ou+raPU
lSYXTc16A0to5V9Xfrq4hRDvBcHufVpbuCgW+DukZ7aQ+wfboimqoeGQQhni1aeQhIrIQFeVqo6m
NrpwJ4nlChMAAAAAAADgzvBxkNFzCbsOJpcMNG4F28b2fUAkEjN9qt5GfT33ixIXqaTf7zJiUx5h
0OnJqAhdHQX9HhGZ3po1r5Oxpa6JPkZTj77DhBA7VxcxIfdTwEEMuiYjjWxcPYX9er4wjt6uAlJn
aNbT5y1YmAAAAAAAAAB3hm8BB1t9Yu++5BKja3B0XGSgzNPD1UXqJCKtFz5eszmt8vbXC257pDte
oLHDHY9b8ZBhh30FChMAAAAAAADuDzwbg6P9cmFasZE4Kze++nysMmjGNC7doFiDdmSjPQgkLg60
Vq6r1/ZvW8A2V3JTgYi9uxpiCBjT/6yprUIvRr3BSEZBYCehq2rQ1jX1yw3a6uqbyX2FEUqc7eiK
6aoM7X2fYZsq6oxcOxRTv5ORFyYAAAAAAACAZfEs4GCNWi5wEDn0GWaUNKtzKkbWGYKR+MldCdEX
ZRTU9wkaaukjtE7u7CPrGk5CIHIUculDVXPvgUvb60vPXiajIfKZ6Utr+xWn8mv6pAb16lNFo+yf
Yu59ww4QuLCNl0rPX1CX1rOjWoKDIsCdIUZ1Rl5lnwUY1KpCbtANX4UXlyuNvDABAAAAAAAALItn
AQcjlIpoSlCWk5Sj7YoJ9NWn9u8c+Uyr9r6Rsf4CYihMSMio6K6Vt1/OSDicRyMSRUx0kMj8mFAW
4E1valKTTxQbzA+1Fp/cueOTglE14CCMdG5MiIQQdeLBhFsrX5qU8HF6ExkdkYuYa0BxuaZ/6xVW
m/XB9pc2b3/zWEX7aJbAuIbFhDoStiRl/7HS7nyHrc05up8rZ+nCxYHm4VRHXJiG88fee237O/sy
qodeHwAAAAAAAIDR4dkYHLZTw+OUaa+rtCd2byhIDVQIm9X5mjqjwMtfpi/SjKiXCuOxcPWy05s/
KThzaNXqjNAAD5Feq85XV3Kzoi5bF+PTM5aEU/CSuOmFCSWF+zesSnCUilitjgYdjrIgZ01BAxkF
p7AX3liqfSVJk7xj3QlPRZAnqz5D19lBMd1BXTKKRhyMxD8sSKjOPXNw1drs0OnuEpFAHhYT7Sfu
9ZJRLsHWJSR+RYj63byCj7b+OicwaKqY1JfmFnFT1chiV8UF9ExzO8LCbKvLz8vKN7q6xKxUemC0
DgAAAAAAABh3PGvBQYh43oYdB9cqgzwFuqK8dBoQuAQuf3XH23Fy0YgXYT8t5q2965cEuzMNmixV
xokz6koiDYpec3BH7IzeSxH5xO3YtjGCa8fBNtF0w04Ruerg3hcWuIx6XAnhzJVbDm1dttDfnVSp
s85o2OnKjbu2rQsTk1GxnarcuCE6SEj0ZYXpaWnJSceTLjRzTST02otVRiKQRUd4245uCYTxjlp/
cOuiub52upLCdFVGelEN6yxbuHbb2/FBvWfDHWlhAgAAAAAAAFiSVbXuCoEHi3lOGTZy48ENs5wI
AAA8XCJifkUAAAAAxkziKD6W+D7hD9614IBhsXXF6jqhIm5pININAAAAAAAAeEjwbAwOGAFG/uxu
1bMEAAAAAAAA4OGBFhwAAAAAAAAAwHsIOAAAAAAAAACA9xBwAAAAAAAAAADvIeAAAAAAAAAAAN5D
wAEAAAAAAAAAvIeAAwAAAAAAAAB4DwEHAAAAAAAAAPCeVbXuCgEAAAAAAAAA4DO04AAAAAAAAAAA
3kPAAQAAAAAAAAC8h4ADAAAAAAAAAHgPAQcAAAAAAAAA8B4CDgAAAAAAAADgPQQcAAAAAAAAAMB7
CDgAAAAAAAAAgPcQcAAAAAAAAAAA7yHgAAAAAAAAAADeQ8ABAAAAAAAAALyHgAMAAAAAAAAAeA8B
BwAAAAAAAADwng0BAACAB0hufiEBAAAAGA+hwYGEP6yqdVcIAAAAAAAAAACfoYsKAAAAAAAAAPAe
Ag4AAAAAAAAA4D0EHAAAAAAAAADAewg4AAAAAAAAAID3EHAAAAAAAAAAAO8h4AAAAAAAAAAA3kPA
AQAAAAAAAAC8h4ADAAAAAAAAAHgPAQcAAAAAAAAA8B4CDgAAAAAAAADgPRvCKxExvyIAA8lM/QsB
AAAAAACAhxXPAg4AAAAYDlv66dZVH1XcekCg2PLBtmgXQnTZr8XvyzL0PCFdtGvXpgCh+bcqTn6y
MzFb3WCU+AYujHt+ZZjUloyOoTT1wzcP51SyDorIF96In+XGmB7Wlybufichv4WukKuvYm7sspVR
PvYEAOBhZji7d/MrKi3xXXRo73I5M9zLded+t25PuuNtL2ark17duL/k1gNM8Jo/71C69f/YJ92f
/ILSw5tXJdX0foLxX/XnHVFujOFiwuY1KdpbTziGvbX/pXkS0nrhw1WbVXXcQwKJp7ciLHZdXPcn
/CBaL3y8anNa3a0HHOZv3f27MHHvv0eMo7vCX7lydexMSVeZXDy2b2diYaXBThb5/Btrld7cW7Cm
taphglf9eWu4LnHrmqSa7hUe5L3Z6pStm/cUGXs/Jlux6+CzPrZdxbjs0N5Yr/qTr6w9pAlYc4gW
F/0DeqtY7Fyny+fGdP+pGqyEyaDFNRS2+tThTw6rCukfSllAUHTskqUh0iFXeIjiIo15H795QFXQ
QCTTlRs3PzfPhSuRxox3fr270Gv1jvcW++hyDr60I4Ods+q9zVHezFAr3FicmpCQkl7SwjjLQpVR
cUuVchHhFwQcAAAADybXYOVcTzvCfRmSy8whBuO9IC5acqHw+JkaxjdsUbB8tovA/OLGnEOvvJtR
Z/rmJGIrcvOq40YbcLQWp+w8kFPpKAtyqSlI27fHb9dbUR7colhtaT0jCw6RCdvUOYXJBwxuvtuW
Thv26zwAwINLX3O2uJkIBaRera5n5VPH+JEoDY0O8TItw8nPm6uZiryj4xa51reoVRlqg0NoZLiX
o9T0yc9IgqOXkxr95e6/CP5iJz+56Nb7C7zmKENNfyMYF4VXr1ou4xuy0NdIP8azkj5k/ORcWjEc
xjNkYbCUWzYjnWn6w9RFKJsfIdUV5RVkHt3jKD8Yr7Dn/h59+PoHhToiYEibRnXwTUf391bKe9Jw
tqxQUy+vu6Ad9k0JI1ZELlnuq60rykgvM3rNiQydaicPEI/kT5tXsFIhKM89U5hcZZQHbI526SmX
20q4y6DFNRDDxcR9b6ZUSKaHLHQxVhafS8uPXBgitR92hQcqrvb6jJ270woMhBEQXYnqzb3uh3bE
ePc6jvSXT+7Zm1HnqXx7bZT3kPuXLmrP1k+yWGlQRJikqaJAlT07BgEHAAAA3Bfoha9l65V9v3eK
PBYsfj7U82DWmRpRcEz8SnnX1ya2OutYdh1xX7J92/oQ+itsq8442rYVhsqMPA29QvjqlnUuhW+u
3ZerUtcpPbgvVZLw330Qbno7bdre3+7MbGs0EgCAh1l7fam6SUBzB50q+2xZS+xUKRkLIY0znl/Q
u+0A4zFv8fJ5bHVScYa6yid6xa1nnQKiXgwgrXm3/UXoIg5avGx9VxO/Plz9Y+PjvXXHtq/6oELX
ZGgnw0cGEv+YeFNtvD/PWSvjYyVlH6/ZkKarb2a5h7S5J2m64R2/d1ucc+kfNuw6kaHSLJXP7Kpm
27mSmtNFal2TnUTQoh/mbYXyqFg51/RDnV5mUMQsWx8iJCPiIItZ9lqYMW3rqzvzmyuajKQn4Li9
hLsMWlwDYNs0xTVEqIjfvIlrXEn/5uqJ/UhWeIDiYutyThYYBKFrd70VyaTvenXnmYy0ssgX/bpX
uL40ce8nuawsfsNzsyXDrDBbX6oxEK/YNW+ZdxZraOfhNQgEHAAAAA8keuHr6L5i7kKZk59ykXLI
ziBNFWfLjMQzcIGfORBh7CWj/lLTVlnVTAQ+3gZ1VhlxdaFfmDR1bPdVI1absnUD1/5W4L5w7Zo4
PzTfAICHmq4sr5J1XxkWUpufkZVf3qiUOpExMFSkJX58keEaL8yIiFwwbYT1+QE1Fxw7ui+HXuEX
uAVHLQrp26aPbass07JE7OU5ogYRuqLUhIRzjKmxQHTMLO8+n/2s7nKNjuYmfu5ciKFvLq1qI84+
MmchkXjMnGp34kK1pontCjgEUplnW8ExFcv4yFwKC8jY1J9LPNwsMZRWDpS2t+u0pfVtxFExw7lX
MQ5awkMWVz+MnZevlBSp92zdWbo4OjYiyPsOWkn0LS5i3hFSma/YlhHIAtyESCdBAAAQAElEQVTJ
mZrK+hbiZ07KjOqUQ2pCZEufX+TX72AYYIUZF7mXUJWb8s4rTZFLF8fM9ROPtqfqvYSAAwAA4MFU
l5+RnM/dYKp85g8ZcLSzBj29EiSUitjS91dvPVJFiHPkewdemDmKhqksq9e3EYZUZCQnNcmD6CMG
08LNGDtFTPQiJi89v+bEsYwFc+SzJQQA4GHVrM6v1ot82KYWIiR1xeo6/SynMfUI0OampeVyN+zq
fMPHFnAYK8+oKk23JAbFwl419sqUrT9Nof9L565ev3JkbRbYqrzjVaZbjs0zImZ593zylxz99eKj
XHeJyDVbYnxMnRmbdQb690jAcCGIgKGLN7Y1GmgCYepQyQi9/IS5SWrRHKVXg3qsAYdBk56iMd/s
W+ot6TteTOfWVrH85edD+/ydGqyEBy2ugQhnxm18gxzan1KYfKAw+bBs+aubXgwZvqfPAMVFjPom
es1AYC8wdTahiFHXxLb3/T1NfnblUvmMPhs5wArbuii3bDXs/+BoeubxNzOPu0asemttFLqoAAAA
wP3Abu6re/+gHMEXJvqdhhFyXyUNWj2ZNXtxpOZTVS4ZNUYkEhCWzFi5e5NjeeIGFREKe307EsqV
yzcplyxN3bXqQEZSfuzsqLG1xwYA4C99+fniFtJUmLC70HRfXVDPzhCNoWmbMOSNhE0Lxic47j0K
dR+Mb2CooDSrRFtZbxzhurpGbzu0bqAuKkLZXL+23PyausvNxLwsRiih78kaWS4ZN7I07BDYOQkE
3b8gcPMPmV9MmDB3p1QyVr69Bhntt8LBIa5leQVN1TqjoE9UMWgJD1pcAxN5LIjftmCl9nzqxzs/
yDvyUco8v+dnDBsl3F5cRCASCojR2GrkMiCW4h5h6Dqb++8wvsolzuojZzIO50R2jYc15Ao7BcT8
7kDkukt5iQc+TM48ejgs6A9Knv2ZnkAAAADgISeUylwIqVIXNNjNjFkS7WvX7/nW+vKLxaUVw3V3
5jB2EkcxMWpL6w3tTTUX6+nXOHeJ+Usba2jtfpHI0Y7hHuh/lQkA4OHRyn3qCmTRa97etfmt1SES
UnO2RHv/fyq6+i/ZsnX9Ik9SqUrJqmfJWHjOin91y5YIB7YkNSm/mXuEcfB2FJCm8somlui1Fy+3
EZHU1fFWkCKaGvXa7m2blO6W7OLooIh54a2ti2SClvRPM0rHtokDYRsvN3M7mpHSv7mxvoTUa3Uj
eZfbi4vYubrQKxlazeW2dtJWWaylf9G9XHr+iAtkkdFxKxeFCttyk9LUw/4R12trudcwTtPC454N
FJG2OvqnnPAMWnAAAAA8NPTVp1Sq8xdKdfRmfmoCkc+OiZztwnDD7MeGnHg3L2Hr1vP+4rr8NuLY
+9eacw9vfzOTzH119wiu5AhlEQpXVUby7p0ax5oCA6F3zQPON+Z/uGavRuInkzmTyjN5euKu4Gf/
XgCA8cDqitV1RLxQGTKbXkh3aUtLzCvIq9DHeAz/wVhfmJhgNI2VJPAOi4kN6G6s1zNCxEhGXxpG
zxgNAw2cIVEsXaw4caAwKbVibq8pTkaDkYYuVsoyj6cfy44LjvFmPEJjQiRFOft37DrrWJ3bQGSx
UUH3ojOjvV9MXFjGm5mqpAvK10KGLeEhi6sftiXrg1cT6n1C/b1FTer0MkJ83Uc68lX/4mK8IiND
Uw/lHtj5SqZAk9/C+C+L7jvcBjM1PC4yLTcl43BmtOLW0TXACreWpbyy4xzjHxTkQipzcvRceiLk
3Z9pBBwAAAAPDbbiVGJalsF0sywnuUzDBiu5gIMw3lGbDk09eTgxLf2MWu8oW7QyWjHabrdOIcu2
rGjek1RYcNlBFrlqS0zXyPwiZ4XMMS8rP0dNBBLfkPi1y5b4jaV/OAAAn7Et6vwaViif4WL6JHR0
n+FCssoKNbpwp2Hr84aK9LQK800vMmvhrZlEe0aIGH70peHcGqOh/8AZpsV7z1k0/1P1CVVKbsym
BS5kLOx9o5bOUe08k5Z0IXxTiNhNueYgI92fmFHQJF24+qX4xYoxBSijJ+6KEpKy4wJivLseHKyE
hy6uvhiH0JjY88dUuWlqvVCqiFi2cmX0jBH/ze1XXLZTo97YJTz8UfKJ4jZZ9Jp1K5Xy/lmJULE4
NlR1MPfT4wVz1nQPfTXACtt7KuMitUmZ2clniMQzcMnLy1byrX8KZVWtu0L4IyLmVwRgIJmpfyEA
AAAAAADwsMIYHAAAAAAAAADAewg4AAAAAAAAAID3EHAAAAAAAAAAAO8h4AAAAAAAAAAA3kPAAQAA
AAAAAAC892BPEytwDY6Oj1MGeXo4iQhhm2sv12iqqitzVImZFXr6vNB7fkzkTBdC6tUpqTkaAxkb
O0VkbLSfHWG1Z1PTsqqMg62VxF8Zp/RmiLEiI+14kZY1Pco4h23Z+9ICCSG67Nc27MtqIBY28GoA
AAAAAAAA8NEDHHAIXOc89/a2KO+eBxix2zT6o2hk1Ck5FXqaPwil82KjTJmC8HxGnsZgJGMhEMsi
ImNDhIRoSb5q8ICDuPopF8XIbQlbqs+myQK5R+6H1WA8FQpSXlDVRgAAAAAAAADG4MENOATuc59V
mtINQ2lGxqkLFTpi5z1NLpvuLdGTcccI7cjD2wRCIBIKWEPbnRYA4xm2ceuaaKF63459ySXIOAAA
AAAAAGD0HtyAgxF6Cxnuhk6dePhoeoO5PUVa99MC18j1hzbMsjffk4T/7qPw39Ebl1Nf3PBJpW/0
ltWxodPEtqYn2/XNdVXqtMSjyfmmfhwC90U7dmwK4FpqpCWcZJRRoX5S+0ZNhb3MmzEvThq7439j
6f9s6b4N25PLejXlEMrW7f390qldqyh/9veqZ+kNw+m9m/9wgdxat+Dn3l6sDJoqtNVrz6s+3nM4
r7J7GZLpkfEro0P9PJwYrtNNxYXswx8kpw/WAkLgEBQZGxczSzFVas+wrfU1mrIKTV5GYg4bt3vg
1XhTRbfRTha5bN3SWTIXsT1DN19bWXQyISEt11SGvbrSnNuX1DxvcbjCRWgoOnd1+iwf+uLiI2u2
Hjd19hF4RW85uE5BS7j02PaXPlAPECuxRpYW6NSg9VvXE2QcAAAAAAAAMAYP7iCjtPLfZGpSIJkV
v2HNxtXLlkQGyhwFI/hNgcQlMIhLN9hWXXM7IbYisbdf+ItbN8cHO/R9pTQ6fvkCmm6QcUVXeF3M
bJpu0Nsi6czF6zfGmJMTgeucNe+9+0J0AJdutNNsgBF7h8T8bu+mJdPtBlqQnSJu09t0UdNoumFo
1LUxLj4zw5SLlN6iod7eIXT1toMbomZO5dINwm2+VB62/J296xd5Cvqt5/r4qJku3Hp2Gr47+S2X
atj6hUf7mlZG4B6qlHElw5aeyigfsNEM25C3f8eepGKWSLiMY5GvHQEAAAAAAAAYlQe3BYdRm3Us
IzaAG4PDLSA8NoA+xDWqaCzOTkz4OLmkpU6156cXQt7Yu8k8rufvNhzsbuVBRMVpO1/9pKCohquW
C6Rz49a/8azclvGYH6NIupBT1/td9KVJH3ycUky8PBnNhebQzTs2mcbgSNn66p78gdojGDT74399
aum291aaBr/4dPuajzTdg4zKel7FXkh584NsEvHClmfl9oRRKAO9Uis0IsXKeFOnG736/R3vJRe1
SeY899bmKLlIER8fWdDVbqIXgVjm686lJNyopQezuK0TuE4PVDg265oHXQ2R/7L4GB/ut9jytAMf
JhYL565e82KImMYZK1eG5O7K0fV6h/ZLGfs/SCkwSL0ctTVC2S9+FO5EfOZGKhKL8vRTFQv8uICk
tTg7q2zQphlsQ2HCjj3s1vVxfkGbtq8h2w4eLzNKfOUyR7bygqZubIOiAAAAAAAAwMPjAR5k1Fh3
5tBLL1fEr4ydHyC17X7UyS98/QZD3eZPspoGrT3rq0orHWfFrV0i85RKHO0YpquvipOzj4TJqbs1
1AR7PvHDBFUFfaCyimuzQMYFW554OIWGAgyrUsfIZ4uIraOHREQk08NDXUwvYNxj126LNt1yNTey
8FQoHNP6D5JqNNQ10WRBSCQh8WtfmF3VXFGsVhers0qGGCzDThYWIjctszYjOUGloXFG8kcpswOe
n8kQJ39lkGNe+q0Xlycf+Pg416+kppLeE6rSL4UvnUbcgpVBzurK4HAZtxxDgapw6JyCbeIyDvLq
xriAWZu2ErLrqH7x+t+F1exbuzO5CgkHAAAAAAAAjMiDPU0s0ZWodm5W7RQ4yAKCQiOUsVEKN/ro
1FkL/JOzMlsG+SWHoNVb3l7sY3v7M4yA6XO/pbKqefyHFtVr68zhC8uy5qULBAz9ETl0vTsjdpsq
7vMrjFgkFNBIo++CWgqSPk6ZuibWT+gdovQOIV1tWPI+fn13mnrgOXEFIqHQdIPVVWnN/UpYvVZH
b0m4YU1EIrp63a/VaUt7h0SG0jSVetE0ha1EEasMVId5mxqPFJ66MIIJaJvUCbv3tL668UUu4xCe
bhhJTyIAAAAAAACAWx7kaWJFjgK2ydRawdiiyc/QXFDrRDteC6PRgJ1EKGRICztQ+wDGMygu0pRu
6NWJez9Oyq9gfZe9tztWztz+WhpAjKaJwXAVfiNLjAM8qG8x/2LrhQ/XbFVVjuCd2aq8PRtePOwr
V3h6z1aGhwbL3RjiFBIZ7ZehzjcOtBpGvYEmH7SIGImnVEQqdPSWSCoxD9rBGvTsEOtprMw5mbtU
MU8inLl0uUzElVdtfnZBw8iKqEl9ZMdO9tVN60PoEshDPCUNAAAAAAAAjMaDO8iowD1u6/6/7t/2
xtpFiyJC5s4JWbh4WVywueFDW12TgatBs206c0MGkdT11vijAsacZRiqz5dU6IwOCmXIQOnGbYwG
XVcnETtXZ+kQv8Ga351GBy5SyYgbK+ir1GrTABj2AbHxMTLTL9q5+octWb3+7ZeVXgMsx04RvWpd
rIK5rM7KTNuz4509qmrT40JTc48BV6Ot8oKm1nTLTbkkPlLm5Rm4ZEXsTNPGtFepNfVDpRVsgzrl
jOktROaBV6uzVGodGRHGV/nGjjWxU9F2AwAAAAAAAEbjge6iIhA6TVMsoD8xfR5uzUtJKjL1T2G1
F8ual04VE0b+4rv/+yIhjSffWfVB6eliw8wAIXGJeichqMJg5+0iHNn7tdVdqGlViu2JcPa63ap1
3KSz6zd8UtC/M4hRd7mijg2yZ2iI8NKnypcIW/r+hu3J+mGWzladO5wYKFsX7kak8+J/P2+loZUI
zROdtF8oHeg3BBK/oKVRUUtXNtfWG1hG3LUh+vLz3KifA6/GkfyUwydlG6M8bBmf6A2/j+5ZmE59
+HCGxkiGjHpa1CczLkYun2Feq0t5p8pGOvMrI3D38vPw7r7bWlaqacIAHAAAAAAAADBSD/IsKqcS
P2bCAhV+PrKpplFCWUNjU406J/VwYk7XhCNGbVbih0nC5xeF3BqFlBgqjh846LRy6RuCLQAAEABJ
REFUycJgHyeR1NVQkLi/Jig+ZsbwjTiMmsyP9097Pj5S4TTki/UlKXsSxBvjlHIJuRNtmrR9q8oK
41cumusrdRIJ7WmIUF9eUKw+PfBAnm11RQXnfRUSkVAy1YNrUqHXns8/mZKkSjcN3jnwahhrTry7
VVO0bN3SWTIXbqbYdr22suhkQkJa7gg6m+jL8lIuxM7gppJh1apsjYGMkL7k6KqYowQAAAAAAABg
VKyqdVcIf0TE/IrA/UzgvnDzNm6gE33BHzbsOXEXp0HJTP0LAQAAAAAAgIfVAz6LCtw9jor4l5+b
6+vuLeGar1RkpuViklcAAAAAAAC4WxBwwDgR2Ln6+nhzvV3YioxP3jxcOMLhRQEAAAAAAADGDgEH
jJOGvDf/7VdvEgAAAAAAAIB74MGdJhYAAAAAAAAAHhoIOAAAAAAAAACA9xBwAAAAAAAAAADvIeAA
AAAAAAAAAN5DwAEAAAAAAAAAvIeAAwAAAAAAAAB4DwEHAAAAAAAAAPAeAg4AAAAAAAAA4D0EHAAA
AAAAAADAewg4AAAAAAAAAID3EHAAAAAAAAAAAO8h4AAAAAAAAAAA3kPAAQAAAAAAAAC8h4ADAAAA
AAAAAHjPqlp3hQAAAAAAAAAA8BlacAAAAAAAAAAA7yHgAAAAAAAAAADeQ8ABAAAAAAAAALyHgAMA
AAAAAAAAeA8BBwAAAAAAAADwHgIOAAAAAAAAAOA9BBwAAAAAAAAAwHsIOAAAAAAAAACA9xBwAAAA
AAAAAADvIeAAAAAAAAAAAN5DwAEAAAAAAAAAvIeAAwAAAAAAAAB4DwEHAAAAAAAAAPAeAg4AAAAA
AAAA4D0EHAAAAAAAAADAewg4AAAAAAAAAID3EHAAAAAAAAAAAO8h4AAAAAAAAAAA3kPAAQAAAAAA
AAC8h4ADAAAAAAAAAHgPAQcAAAAAAAAA8B4CDgAAAAAAAADgPQQcAAAAAAAAAMB7CDgAAAAAAAAA
gPcQcAAAAAAAAAAA7yHgAAAAAAAAAADeQ8ABAAAAAAAAALyHgAMAAAAAAAAAeA8BBwAAAAAAAADw
HgIOAAAAAAAAAOA9BBwAAAAAAAAAwHsIOAAAAAAAAACA9xBwAAAAAAAAAADvIeAAAAAAAAAAAN5D
wAEAAAAAAAAAvIeAAwAAAAAAAAB4DwEHAAAAAAAAAPAeAg4AAAAAAAAA4D0EHAAAAAAAAADAewg4
AAAAAAAAAID3EHAAAAAAAAAAAO8h4AAAAAAAAAAA3kPAAQAAAAAAAAC8h4ADAAAAAAAAAHgPAQcA
AAAAAAAA8B4CDgAAAAAAAADgPQQcAAAAAAAAAMB7CDgAAAAAAAAAgPcQcAAAAAAAAAAA7yHgAAAA
AAAAAADeQ8ABAAAAAAAAALyHgAMAAAAAAAAAeA8BBwAAAAAAAADwHgIOAAAAAAAAAOA9BBwAAAAA
AAAAwHsIOAAAAAAAAACA9xBwAAAAAAAAAADvIeAAAAAAAAAAAN5DwAEAAAAAAAAAvIeAAwAAAAAA
AAB4DwEHAAAAAAAAAPAeAg4AAAAAAAAA4D0EHAAAAAAAAADAewg4AAAAAAAAAID3EHAAAAAAAAAA
AO8h4AAAAAAAAAAA3kPAAQAAAAAAAAC8h4ADAAAAAAAAAHgPAQcAAAAAAAAA8B4CDgAAAAAAAADg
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
```

## File: `reference/1440x900-scene.png`
SHA-256: `6dcfdf14c62b527e09df5e7f5deb1c7c400ed6fb5a786d9c2221076c5fa5fd27`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdCUCUdeL/8e8AM8Mx
DPcNHqAoaGKFd5G3llipXeq23au2pdVm7b9r267flm2lbVm73Zbd2oEdmqVWmmkJlmImmHLIjQzn
zHD8v4gRojKDwvPwwPu1s8bMfGeemed55jk+z/dwixk5UQAAAAAAAGiZiwAAAAAAANA4Ag4AAAAA
AKB5BBwAAAAAAEDzCDgAAAAAAIDmEXAAAAAAAADNI+AAAAAAAACaR8ABAAAAAAA0j4ADAAAAAABo
HgEHAAAAAADQPAIOAAAAAACgeQQcAAAAAABA8wg4AAAAAACA5hFwAAAAAAAAzSPgAAAAAAAAmkfA
AQAAAAAANI+AAwAAAAAAaB4BBwAAAAAA0DwCDgAAAAAAoHkEHAAAAAAAQPMIOAAAAAAAgOYRcAAA
AAAAAM0j4AAAAAAAAJpHwAEAAAAAADSPgAMAAAAAAGgeAQcAAAAAANA8Ag4AAAAAAKB5BBwAAAAA
AEDzCDgAAAAAAIDmEXAAAAAAAADNI+AAAAAAAACaR8ABAAAAAAA0j4ADAAAAAABoHgEHAAAAAADQ
PAIOAAAAAACgeQQcAAAAAABA8wg4AAAAAACA5hFwAAAAAAAAzSPgAAAAAAAAmkfAAQAAAAAANI+A
AwAAAAAAaB4BBwAAAAAA0DwCDgAAAAAAoHkEHAAAAAAAQPMIOAAAAAAAgOYRcAAAAAAAAM0j4AAA
AAAAAJpHwAEAAAAAADSPgAMAAAAAAGgeAQcAAAAAANA8Ag4AAAAAAKB5BBwAAAAAAEDzCDgAAAAA
AIDmEXAAAAAAAADNI+AAAAAAAACaR8ABAAAAAAA0j4ADAAAAAABoHgEHAAAAAADQPAIOAAAAAACg
eQQcAAAAAABA8wg4AAAAAACA5hFwAAAAAAAAzSPgAAAAAAAAmkfAAQAAAAAANI+AAwAAAAAAaB4B
BwAAAAAA0DwCDgAAAAAAoHkEHAAAAAAAQPMIOAAAAAAAgOYRcAAAAAAAAM0j4AAAAAAAAJpHwAEA
AAAAADSPgAMAAAAAAGgeAQcAAAAAANA8Ag4AAAAAAKB5BBwAAAAAAEDzCDgAAAAAAIDmEXAAAAAA
AADNI+AAAAAAAACaR8ABAAAAAAA0j4ADAAAAAABoHgEHAAAAAADQPAIOAAAAAACgeQQcAAAIAAAA
aB0BBwAAAAAA0DwCDgAAAAAAoHkEHAAAAAAAQPMIOAAAAAAAgOYRcAAAAAAAAM0j4AAAAAAAAJpH
wAEAAAAAADSPgAMAAAAAAGgeAQcAAAAAANA8Ag4AAAAAAKB5BBwAAAAAAEDzCDgAAAAAAIDmEXAA
AAAAAADNI+AAAAAAAACaR8ABAAAAAAA0j4ADAAAAAABoHgEHAAAAAADQPAIOAAAAAACgeQQcAAAA
AABA8wg4AAAAAACA5hFwAAAAAAAAzSPgAAAAAAAAmkfAAQAAAAAANI+AAwAAAAAAaB4BBwAAAAAA
0DwCDgAAAAAAoHkEHAAAAAAAQPMIOAAAAAAAgOYRcAAAAAAAAM0j4AAAAAAAAJpHwAEAAAAAADSP
gAMAAAAAAGgeAQcAAAAAANA8Ag4AAAAAAKB5BBwAAAAAAEDzCDgAAAAAAIDmEXAAAAAAAADNI+AA
AAAAAACaR8ABAAAAAAA0j4ADAAAAAABoHgEHAAAAAADQPAIOAAAAAACgeQQcAAAAAABA8wg4AAAA
AACA5hFwAAAAAAAAzSPgAAAAAAAAmkfAAQAAAAAANI+AAwAAAAAAaB4BBwAAAAAA0DwCDgAAAAAA
oHkEHAAAAAAAQPMIOAAAAAAAgOYRcAAAAAAAAM0j4AAAAAAAAJpHwAEAAAAAADSPgAMAAAAAAGge
AQcAAAAAANA8Ag4AAAAAAKB5BBwAAAAAAEDzCDgAAAAAAIDmEXAAAAAAAADNI+AAAAAAAACaR8AB
AAAAAAA0j4ADAAAAAABoHgEHAAAAAADQPAIOAAAAAACgeQQcAAAAAABA8wg4AAAAAACA5hFwAAAA
AAAAzSPgAAAAAAAAmkfAAQAAAAAANI+AAwAAAAAAaB4BBwAAAAAA0DwCDgAAAAAAoHkEHAAAAAAA
QPMIOAAAAAAAgOYRcAAAAAAAAM0j4AAAAAAAAJpHwAEAAAAAADSPgAMAAAAAAGgeAQcAAAAAANA8
Ag4AAAAAAKB5BBwAAAAAAEDzCDgAAAAAAIDmEXAAAAAAAADNI+AAAAAAAACaR8ABAAAAAAA0j4AD
AAAAAABoHgEHAAAAAADQPAIOAAAAAACgeQQcAAAAAABA8wg4AAAAAACA5hFwAAAAAAAAzSPgAAAA
AAAAmkfAAQAAAAAANI+AAwAAAAAAaB4BBwAAAAAA0DwCDgAAAAAAoHkEHAAAAAAAQPMIOAAAAAAA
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
```

## File: `reference/390x844-demo.png`
SHA-256: `f0b47927a6c98aa5ec99ae68fa10eaaf14d50266bf8e216f6cc47f87590652fa`

```base64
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
AABJRU5ErkJggg==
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
