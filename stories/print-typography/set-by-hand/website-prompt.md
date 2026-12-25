# Set by Hand — Website rebuild prompt

**Scroll / Studies · Vol. 05.02 · Print & Typography**

Rebuild this finished editorial site in an empty directory. A line of type is a physical assembly before it becomes an impression.

## Scroll direction

Desktop: a pinned four-plate scene begins at the top of the scroll rail. Each quarter introduces a new plate; the final portion of each interval crossfades to its successor. Scrolling upward reverses the sequence. At widths below 960 px, heights below 680 px, or with reduced motion, the same illustrated steps open in normal document flow. The interactive activity works in both layouts.

1. **Pick the sorts** — Each individual metal letter is a sort. Its face reads in reverse so the impression reads forward.
2. **Lock the forme** — Spaces and furniture fill the gaps, and the assembly is tightened so the pieces cannot shift.
3. **Roll a thin ink film** — Ink goes on the raised image areas. Too much hides detail around the strokes.
4. **Pull a proof** — Check impression, spacing, and inking before repeating the run.

## Interactive activity: Inspect the type bed

Switch between individual pieces, a locked line, and the proof. The controls expose Loose sorts, Locked forme, Proof. Keep the accompanying text readout in sync with the illustration.

## Rebuild and verify

1. Use `python3 tools/rebuild.py stories/print-typography/set-by-hand/website-prompt.md ./rebuilds/set-by-hand` from the collection root, or create the files from the fenced blocks below. Copy the text exactly; decode `base64` blocks into raw bytes. Every block carries a SHA-256. No runtime asset download is required.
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
SHA-256: `4cd0242f4225398359bb5487d983ebcf444d1b91c33bdcabbe6c89ddd0830c61`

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
  --paper: #faebd9;
  --ink: #392c30;
  --accent: #8e4c3c;
  --wash: #e4c8a3;
  --mat: #392c30;
  --light: #fff0ce;
  --rule: color-mix(in srgb, var(--ink) 28%, transparent);
  --display: Georgia, serif;
  --weight: 500;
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
SHA-256: `7b362f8085c8a5eff3aea661eb792c40fd6d1f84c224d2068abc89dcc7db9173`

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
  "title": "Set by Hand",
  "deck": "A line of type is a physical assembly before it becomes an impression.",
  "layout": "feature",
  "visual": "From individual sorts to proof",
  "cover": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#392c30\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"94\" y=\"78\" width=\"532\" height=\"284\" rx=\"8\" fill=\"#a07b57\" stroke=\"#f6dab1\" stroke-width=\"3\"/><rect x=\"112\" y=\"105\" width=\"496\" height=\"204\" rx=\"0\" fill=\"#50352c\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"148\" y=\"127\" width=\"424\" height=\"163\" rx=\"0\" fill=\"#ffedcc\" stroke=\"none\" stroke-width=\"1\"/><text x=\"360\" y=\"237\" fill=\"#40283d\" font-family=\"Georgia,serif\" font-size=\"105\" text-anchor=\"middle\">TYPE</text><text x=\"360\" y=\"399\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"23\" text-anchor=\"middle\">PROOF IMPRESSION</text></g>",
  "frames": [
    {
      "title": "Pick the sorts",
      "note": "Each individual metal letter is a sort. Its face reads in reverse so the impression reads forward.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#392c30\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"94\" y=\"78\" width=\"532\" height=\"284\" rx=\"8\" fill=\"#a07b57\" stroke=\"#f6dab1\" stroke-width=\"3\"/><rect x=\"112\" y=\"105\" width=\"496\" height=\"204\" rx=\"0\" fill=\"#50352c\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"rotate(-18 213 204)\" opacity=\"1\"><rect x=\"176\" y=\"151\" width=\"75\" height=\"107\" rx=\"2\" fill=\"#a18265\" stroke=\"#eec598\" stroke-width=\"2\"/><text x=\"213\" y=\"223\" fill=\"#40283d\" font-family=\"Georgia,serif\" font-size=\"51\" text-anchor=\"middle\">T</text></g><g transform=\"rotate(-6 335 204)\" opacity=\"1\"><rect x=\"298\" y=\"151\" width=\"75\" height=\"107\" rx=\"2\" fill=\"#a18265\" stroke=\"#eec598\" stroke-width=\"2\"/><text x=\"335\" y=\"223\" fill=\"#40283d\" font-family=\"Georgia,serif\" font-size=\"51\" text-anchor=\"middle\">Y</text></g><g transform=\"rotate(6 457 204)\" opacity=\"1\"><rect x=\"420\" y=\"151\" width=\"75\" height=\"107\" rx=\"2\" fill=\"#a18265\" stroke=\"#eec598\" stroke-width=\"2\"/><text x=\"457\" y=\"223\" fill=\"#40283d\" font-family=\"Georgia,serif\" font-size=\"51\" text-anchor=\"middle\">P</text></g><g transform=\"rotate(18 579 204)\" opacity=\"1\"><rect x=\"542\" y=\"151\" width=\"75\" height=\"107\" rx=\"2\" fill=\"#a18265\" stroke=\"#eec598\" stroke-width=\"2\"/><text x=\"579\" y=\"223\" fill=\"#40283d\" font-family=\"Georgia,serif\" font-size=\"51\" text-anchor=\"middle\">E</text></g><text x=\"360\" y=\"399\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"23\" text-anchor=\"middle\">LOOSE SORTS</text></g>"
    },
    {
      "title": "Lock the forme",
      "note": "Spaces and furniture fill the gaps, and the assembly is tightened so the pieces cannot shift.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#392c30\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"94\" y=\"78\" width=\"532\" height=\"284\" rx=\"8\" fill=\"#a07b57\" stroke=\"#f6dab1\" stroke-width=\"3\"/><rect x=\"112\" y=\"105\" width=\"496\" height=\"204\" rx=\"0\" fill=\"#50352c\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"148\" y=\"127\" width=\"424\" height=\"163\" rx=\"0\" fill=\"#b69878\" stroke=\"none\" stroke-width=\"1\"/><text x=\"360\" y=\"237\" fill=\"#40283d\" font-family=\"Georgia,serif\" font-size=\"105\" text-anchor=\"middle\">TYPE</text><text x=\"360\" y=\"399\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"23\" text-anchor=\"middle\">LOCKED FORME</text></g>"
    },
    {
      "title": "Roll a thin ink film",
      "note": "Ink goes on the raised image areas. Too much hides detail around the strokes.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#392c30\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"94\" y=\"78\" width=\"532\" height=\"284\" rx=\"8\" fill=\"#a07b57\" stroke=\"#f6dab1\" stroke-width=\"3\"/><rect x=\"112\" y=\"105\" width=\"496\" height=\"204\" rx=\"0\" fill=\"#50352c\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"148\" y=\"127\" width=\"424\" height=\"163\" rx=\"0\" fill=\"#b69878\" stroke=\"none\" stroke-width=\"1\"/><text x=\"360\" y=\"237\" fill=\"#40283d\" font-family=\"Georgia,serif\" font-size=\"105\" text-anchor=\"middle\">TYPE</text><path d=\"M180 265L540 265\" fill=\"none\" stroke=\"#cc6355\" stroke-width=\"10\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"360\" y=\"399\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"23\" text-anchor=\"middle\">INKED SURFACE</text></g>"
    },
    {
      "title": "Pull a proof",
      "note": "Check impression, spacing, and inking before repeating the run.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#392c30\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"94\" y=\"78\" width=\"532\" height=\"284\" rx=\"8\" fill=\"#a07b57\" stroke=\"#f6dab1\" stroke-width=\"3\"/><rect x=\"112\" y=\"105\" width=\"496\" height=\"204\" rx=\"0\" fill=\"#50352c\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"148\" y=\"127\" width=\"424\" height=\"163\" rx=\"0\" fill=\"#ffedcc\" stroke=\"none\" stroke-width=\"1\"/><text x=\"360\" y=\"237\" fill=\"#40283d\" font-family=\"Georgia,serif\" font-size=\"105\" text-anchor=\"middle\">TYPE</text><text x=\"360\" y=\"399\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"23\" text-anchor=\"middle\">PROOF IMPRESSION</text></g>"
    }
  ],
  "demoTitle": "Inspect the type bed",
  "demoIntro": "Switch between individual pieces, a locked line, and the proof.",
  "control": "Press view",
  "options": [
    {
      "title": "Loose sorts",
      "note": "Individual pieces before spacing and lockup.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#392c30\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"94\" y=\"78\" width=\"532\" height=\"284\" rx=\"8\" fill=\"#a07b57\" stroke=\"#f6dab1\" stroke-width=\"3\"/><rect x=\"112\" y=\"105\" width=\"496\" height=\"204\" rx=\"0\" fill=\"#50352c\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"rotate(-18 213 204)\" opacity=\"1\"><rect x=\"176\" y=\"151\" width=\"75\" height=\"107\" rx=\"2\" fill=\"#a18265\" stroke=\"#eec598\" stroke-width=\"2\"/><text x=\"213\" y=\"223\" fill=\"#40283d\" font-family=\"Georgia,serif\" font-size=\"51\" text-anchor=\"middle\">T</text></g><g transform=\"rotate(-6 335 204)\" opacity=\"1\"><rect x=\"298\" y=\"151\" width=\"75\" height=\"107\" rx=\"2\" fill=\"#a18265\" stroke=\"#eec598\" stroke-width=\"2\"/><text x=\"335\" y=\"223\" fill=\"#40283d\" font-family=\"Georgia,serif\" font-size=\"51\" text-anchor=\"middle\">Y</text></g><g transform=\"rotate(6 457 204)\" opacity=\"1\"><rect x=\"420\" y=\"151\" width=\"75\" height=\"107\" rx=\"2\" fill=\"#a18265\" stroke=\"#eec598\" stroke-width=\"2\"/><text x=\"457\" y=\"223\" fill=\"#40283d\" font-family=\"Georgia,serif\" font-size=\"51\" text-anchor=\"middle\">P</text></g><g transform=\"rotate(18 579 204)\" opacity=\"1\"><rect x=\"542\" y=\"151\" width=\"75\" height=\"107\" rx=\"2\" fill=\"#a18265\" stroke=\"#eec598\" stroke-width=\"2\"/><text x=\"579\" y=\"223\" fill=\"#40283d\" font-family=\"Georgia,serif\" font-size=\"51\" text-anchor=\"middle\">E</text></g><text x=\"360\" y=\"399\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"23\" text-anchor=\"middle\">LOOSE SORTS</text></g>"
    },
    {
      "title": "Locked forme",
      "note": "A single unit ready for ink.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#392c30\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"94\" y=\"78\" width=\"532\" height=\"284\" rx=\"8\" fill=\"#a07b57\" stroke=\"#f6dab1\" stroke-width=\"3\"/><rect x=\"112\" y=\"105\" width=\"496\" height=\"204\" rx=\"0\" fill=\"#50352c\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"148\" y=\"127\" width=\"424\" height=\"163\" rx=\"0\" fill=\"#b69878\" stroke=\"none\" stroke-width=\"1\"/><text x=\"360\" y=\"237\" fill=\"#40283d\" font-family=\"Georgia,serif\" font-size=\"105\" text-anchor=\"middle\">TYPE</text><text x=\"360\" y=\"399\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"23\" text-anchor=\"middle\">LOCKED FORME</text></g>"
    },
    {
      "title": "Proof",
      "note": "The resulting reading side is shown face-up.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#392c30\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"94\" y=\"78\" width=\"532\" height=\"284\" rx=\"8\" fill=\"#a07b57\" stroke=\"#f6dab1\" stroke-width=\"3\"/><rect x=\"112\" y=\"105\" width=\"496\" height=\"204\" rx=\"0\" fill=\"#50352c\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"148\" y=\"127\" width=\"424\" height=\"163\" rx=\"0\" fill=\"#ffedcc\" stroke=\"none\" stroke-width=\"1\"/><text x=\"360\" y=\"237\" fill=\"#40283d\" font-family=\"Georgia,serif\" font-size=\"105\" text-anchor=\"middle\">TYPE</text><text x=\"360\" y=\"399\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"23\" text-anchor=\"middle\">PROOF IMPRESSION</text></g>"
    }
  ],
  "sources": [],
  "method": "Diagrams show letter shapes in reading order for clarity. Physical type faces are reversed.",
  "audio": null,
  "table": null,
  "lab": null,
  "category": "Print & Typography",
  "volume": "05",
  "issue": "02"
};
```

## File: `tests/behavior.json`
SHA-256: `1d9d80fbe540d88b2d6589967f92b4f5adb41366f7c202d6b8533af1ef819781`

```json
{
  "frames": [
    "Pick the sorts",
    "Lock the forme",
    "Roll a thin ink film",
    "Pull a proof"
  ],
  "options": [
    "Loose sorts",
    "Locked forme",
    "Proof"
  ]
}
```

## File: `index.html`
SHA-256: `d5964cb9e54beee344cd3803eec91e91ada933c015bb1ba259908667f38777b6`

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#faebd9" />
  <meta name="description" content="A line of type is a physical assembly before it becomes an impression." />
  <title>Set by Hand — Scroll / Studies</title>
</head>
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>
</html>
```

## File: `package.json`
SHA-256: `8082b2dfcf6705ece1b51e42aeff63ec75eca148455184aedb922c9ea1423486`

```json
{
  "name": "scroll-studies-set-by-hand",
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
SHA-256: `aed71b2122f32135a8469462cf4f6dcd2d38706a67fcdde69c6c917c1adf7635`

```json
{
  "name": "scroll-studies-set-by-hand",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "scroll-studies-set-by-hand",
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
SHA-256: `5e946213bd4269f47f02b327bbd40ec47689364330cf6455e20b77c26423751b`

```base64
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
yQdQTwQcAAAAzd+Ro9lPPPVC4rbGn9czNzdv+itz1q7bYr3YY4894ObmKurigQfCQ/tbm3Jl+Zff
rlrd0ME4TpzM+/tzb+bk1DDmhRTKzJ71okNdqrUtW7a8uVPH2raay8yHDh0Wtmzfvjsrq4bZUoJ0
WnHdmPTsWKfWfw6HMf3Vefv2pYm6++WX3c+/8I/y8jNWyiicFNNfnigam4eH24ABdk2OIywTr9Qh
5wJwrRBwAAAA3BDy84tem/HenLmfnDyZLxrJ/6JXRz323M+/7LZebPDgO6Ieqc/oCa+9+myAfycr
BRYs/PfbcxbXezyObUk7x49/pcZ0QzJ9+kQfH7v61FQVEhJkZetPW5OFLd9+V3Nq01vXXVw9561v
9mrr8ddHR136sex02d8mvvbJp/+t07X4fOlXL78yp7T0lPVif5801vrgJvU20r5ZUYL73Gp9UBgA
1wnaWQEAANxA1sVtWf/jT7179xgSdseggbcrlUpRd4cyjqxbt3nTpm0n7MhK7rprwKvTnxX1Ir29
jz+a9fob7yfvSKmtzPr1CT///OukiY8PH16HCUSlUONf//n6xx+31lbg2YmPD7zTrqlhq7nnniFS
7lPb1tVrNtx1152+Pu1rK/Ddqh9rnL705ps79uzZVTSqhR/86+ChIzVuOnv2jLDl8b8+sHPHbym/
7bu05quv16z5ftN99w65994hHW/qUNuOubl5W7cmb9iUaDCkClukCyE9oWgavXv18PVRH83KsV7s
vvsYXhSQBwIOAACAG8u5c+d27vxNWubO+0yrDezR/ZZbe3YLCupaYxeSU6dOS1mAFGRkZx3LOZab
nZ2bYTxyMN1o52vdMyJs2ktPiwZo3cbp3Xmvzp33iZVeMEVFprfnLP7yv98NGdJ/2NDQm2qvWp8+
VfZH6qFVq3/cFL9N1G7iM4/9ZfQ9ol6k8KJ3r+67du+tcWt+XuG4cdOmvfS3wYPvqLaptPTU2+98
vDWx5m5ETz7xF9HYUtMy9uz5QzTAW29Offpvrxw7/ueQqCUlpVLMIS239uwaHBLk6uLi5qp0c3eT
Djwr+5gUJWRkHP3jj4N2Pv/4cY/U+0LY6f4Hhi9atNxKAZWnx4BQe3uyALi2CDgAAABk79Zbuyb9
/Gttc4taId1Cl5b/++aHyh/d3V2VytZtlG1clMrCwuLc3JOlp06LepGeSrr3PvyuO0VjeHnaM+oO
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
AElFTkSuQmCC
```

## File: `reference/1440x900-scene.png`
SHA-256: `001c598882f41a64df48f89a6104ad4fd1e213933aa628f294f2789575b888b1`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdC1xUZcLH8UeBQWC4
OKCCF8YbSIEVVIIpqImWaCuWae6qbbKVVmaZWpnbxcwyy9auVqttaWuapb6bWIppoAZWjCVjCqIO
XgYVRmBGcGa8vGcAEYfboIge+H3f+ex75pnnXOacMT3/81yce4fdIgAAAAAAAOSspQAAAAAAAJA5
Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4AD
AAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAA
AAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAA
gOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7
BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEH
AAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAA
AAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAA
ANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2
CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIO
AAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAA
AAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAA
ALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDs
EXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQc
AAAIAAAAyB0BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAA
AAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAA
AIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAg
ewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4B
BwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEA
AAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAA
AADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA
9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0C
DgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMA
AAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAA
AACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA
7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsE
HAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcA
AAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAA
AABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA
2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYI
OAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4A
AAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAA
AADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAA
skfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwR
cAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwA
AAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAA
AACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAA
ZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj
4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgA
AAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAA
AAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAA
yB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJH
wAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAA
AAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAA
AABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyJ6zAAAAV4eP
l0dQV/+2bXxUPsoWLXmoAADAlSopMZ/ILzx67GTmvqMCuBQBBwAADe8vd98+Ii4qsKOfAAAAV4HZ
bElLz/pgyfd5+UUCKOXUqa2/AAAADaS1t/vr/xw7/O5e3l7uAgAAXB3Ozk7qTm3vGXz7yQLjvgO5
AiDgAACgAXUJbLvwtX90UbcTAADg6pNijjt6hXi4uf66M1ug2aOLCgAADaNDgO+/XktQerSqKDGc
yDfk5xcWFJoKjefFOQEAAK6Mi8LVp7W3l7e3f8f2Li4uZYUj/3KHQuG88JN1As0bAQcAAA3Aw73V
vH+Oq0g3rBbrzl9+O7BvvwAAAA3qSM4h6X/dPdx79endNqC81eRf7u6VrTv23Q+/CjRjdFEBAKAB
TPjrgKjbepQtm4zGpMQfThw7LgAAwNVhtVoPZh8QLURb//KMIzys63cbfjFbzgg0V0xZBwDAlWrt
4xE/JLLibVrKzyWnigUAALjKtDt35R7Vly23auUyOr6vQDNGwAEAwJXq3ydMoSjvBvznrt35J/IE
AABoFDu2plqt1rLlu+8MF2jGCDgAALhSd9weUrG8Z5dWAACAxnK6pOTQAV3Zso+3xw3BHQWaKwIO
AACuVFDXgLKFklOnKh4iAQCAxnHSYKhY7t4lQKC5YhYVAACulKfSrWzhZP5JAQAAGpch72LA4ePl
LtBcEXAAAHBFFIqLf5mWnD4tAABA4yopLqlYdnV1EWiu6KICAAAAAABkj4ADAAAAAADIHgEHAAAA
AACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAA
ZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj
4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgA
AAAAAIDsOQsAAHAd0B0+uXvfcQEAQLPk4twytm+QAK4AAQcAANeFM2fPmS1nBAAAzdK5c04CuDJ0
UQEAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgA
AAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkz1nIiVv0zFfmxfnZFs2Fut3pK5asTdQU
WaS3Cv9Rb7/y1I05Hz46b9m+M3arKW+Me/+9kcGuxamvvfTc+vyy+mPfe+WxUJfK1XQr5zz87n6T
stOk914ZF3Sx3Kz54sFntuRYaj00pX/8tImTYgM9jfrkJYvmfH3IZCt1DhySMG9apNpVCGNepiZt
8aK1KTlnhMPfN/zJZ9+IzH5x8tI0w2Xs/QKFf/zcWTOi3Mu/oAAAAAAAoKmRYwsOqy41LXl3oSp8
wIyXx8cG1pnROKuCegS4Ws3CPSgyUKkoKyzUJm5YvWZrqs4qvdGnbl29ZsPqtLxKIUZhetLm1Wuk
14aVSTl1hQLOocMTpsQGCt2eTEtAzMSEceFupeUuvkF+CkN2enJ6eq5LcMzQGRMj/BXCQQr/kPho
P13KFq3h8vZe/mngwJEJUe4CAAAAAICmS14tOMoUpn/9xXyNS9zLc2fFBIYGuCTW3iZC4R4cGajQ
pyfmhsQF9QhSamytISwlmrXfaIRb5LSQKLVLxvpV8zcVXbKWMSdxydLEHOEQZUBMbKCrMX3+84vS
gxI+fSUyJjpwqWavSZRo3n3tvndtVVSRD3wwd7BK4eJwvuGsjuwfochenKg3XebeS799YM+ECT1F
lt4YFCAAAAAAAGii5Bhw2ChUgaFqdyHyTEZrHVWVgZFB7qYsTbLWO3ZCSIS/c5rBgU4inoFxE8aF
2kKCYm1iYuLuklrqKpR+apWLMOSJ0MgIkac3C3Wgn0qx8RiDVAAAEABJREFU11TaIEQVPeHz1/v6
CpGv3TB/UVodXV0qHXZsfDdL2qLkurq01LZ3hVfM2DFRlrSFK0XCCwQcAAAAAIAmS44Bh9+Itz8Y
Ubpk1u6o8/5fqe4RpnIxWdx9RbHFtVtoqJ9id64DIYN3ROyACNtCsTprS9LuktpWUXgrlUKYvCNH
RQbrd5mlAk931wsfmnSaxET3yMiI4NC+8ZHbUvcdcmQUDFV4/1j/vKR3sw11Vq1576rI4QnRIvWt
temWuAQBAAAAAECTJceAwzYGR3pusUW/P2n9Dm0daYGz+sYQf1fhGjt+VqztvSI8ULU2t+6Ew7hr
zqPvONpFxVJc2lgjb+Xkp7P8B70fKSwWq7niwxzNR3M1i/3Dpr83dWh8/9D1dY0YajtK35jhPRXa
Veu0JaJONe3dtpFItcjTRcYlqEJUUkn4oPjI5SvTihxsRAIAAAAAgFzIdAyO5fPTHLjzF7bWDUHh
Aa7GPUvf3ZhhcY8ZO35oUFiQckdu3e0i6sFiKcyXNqgKUKuc89VdA1yFSZ9XGjo4K1XCYjgjLVpM
pTGE0t3TgUE4lKH940OtqXN3OdKfpca9SztytfW1iYkLLK8aFBkbvnENAQcAAAAAoMmR6xgc1XMN
iJkwJqA0vLDodixdu9ekCowKcjfnaJI2abIsbpbwuKHx3SLUbimGuvKRi2NwWE1ZO1as32+oJRUw
5CRr9CPiI6a8PlWvDPEVeetScmxHoQwY9/az8Qq9NktvVHaLUQujZm9m3dmKV/iQiIDctIWaIuGI
mvZuyV8z+Yk1pVVU0eM+fX2AZeWcJxYxTSwAAAAAoAlqWgGHcA+LGRBWtpiVn7h2r1CHBfkKQ1pO
vi2eKNFr9cb4nuGRfgrNobpaMVSMwSHMmtx1UsBRW+USzZIvPlSNHxcTEmzUpy5bvjitNJuwFGZl
5Ym4blHqbsKYl5G0fPGirXU2ylAE9hwR6a5dsk3raBRRw94BAAAAAGg2WvQOu0XgOuIcOvHZBQP1
cyYvSckVAIDrn0LhvP6rf5YtZ2fu++3nHeKyZOvyd+3lP/0AgGbKxdlp6J0h4rK0cnP7y6iyiSjE
8m9T/r0sSaBZamItOORP4a7Q71m6aJuGf+ICAAAAAOAwAo7rjKVIs/YbjQAAAAAAAPXQUgAAAAAA
AMgcAQcAAAAAAJA9uqgAAIBy/u1aOzs7CQBA82MwGItLzAKQMwIOAABQrl/0Ld7eHgIA0Pz8uEWz
L/uIAOSMLioAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAA
AADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAA
skfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwR
cAAAAAAAANkj4AAAAAAAALLnLCAfL7/4yODBUbXXGXHftGPHDFe+Fur06isTBw7sVXud2LseLz5V
IgAAAAAAVxktOADZU7gqwsNDgroHtmjRQgAAAABAsyTXFhyrVs5r376NaAjSA3ajqbiw6NSJEyd1
On129uHkrZpTJp66Qx5Gjhz46D9GeCjdpeWcnNy5b3z2xx9ZAgAAAACaGbqoCHcPN+nVrp1vcFBg
nztulkoKCoq++XbzVys3XG8xx89pf5wsKKpccs/QaOngr8ZaqNP2n//Iyy+oXDJieH+Fq0I0ottv
D316yl8rGm4EBvrPnfPY6L/OJKEDAAAA0NwQcFTDx8crYcLw+OH9Fi9Zu2btT+K68cMPqdKrcsnA
Ab3qjCouby3Uaf3326VX5ZK4IX0bOeC4d0R/u24pKpX3oIG9rqvfLQAAAAA0ArkGHN+tS/H2VlYu
iYmOCAjwq1xyylT8XeLWmrbQskXLtu1at/Fr7efr07adqmoFX1+fGdMfjI2NfGLymwJN1003BQ3o
f2vlkqysw4nrtwo5aNe2mp9uhw5tBQAAAAA0M3INOP7z+Xd2Jd27d7ILOIym4oXvfiUc4O7h9nBC
/Ij4/gqFi91HEeEh778346mn3z5z5qxAUxQU1Gn0qMGVSzZv+VUuAcex44aQkC52hUeOnhAAAAAA
0Mwwi4pN8amShe8ufyjhld9/z6z6qZRx/H38MAFcf/67/AeL2VK5JCcnd9OmHQIAAAAAmhkCjosO
HDg6ZeqCzKycqh/df/8gT08PAVxndu3a99jkNzWavSUlZoOhcMOG1McnzzMaiwUAAAAANDMMMnoJ
6WH4W28v/WTRC3blnp7uw4b2Xf7VDwK4zuzevV8KNQQAAAAANG+04LCXkZGt1WZXLe8d1VMAAAAA
AIDrEgFHNTQ7qxmJ45Zbgj093QUAAAAAALj+EHBUo9oWHM7Ozl27dhAAAAAAAOD6wxgc1cg9ll9t
uY+3pwAAAAAAANcfAo5qnCwwVlvORCoAAAAAAFyfCDiq4dbKtdpy6xmrqD8pFrlzwK29o27u2KGN
UumuVLq5e7iZjMUmU4nRVHzgwJFt23/fmJQmmoHw8JCQHuouXdp36tjO19fb21spnRyj7VQUFxQa
9+8/snPn3tS0jPz8QtF03XbbjXf2v62zOsDf388/wLegoKigwKTX5/3554HUHRkZGdnieiKvowUA
AADQnBFwVEOt9q+2vOCkUdRHSEjnhxPie/e+qepHSk936eUvfIOCOg0eHDXzub9v+Sn908Vrjh49
IZoWD6Xb8Hv6RfYKvfGGLh7KakZp9fR0l14BAX43hHQZGtdXKklL2/X9hp9/+CFVXB0vv/iIdM5r
qTCg/23bty6ppcKhQ8dGj3le1NOQu+8YdX9sjx6dKxf6+HhJr86d20u/kwkThqem7nr/w5VS1lPL
dr5d9aYUN9RSISvr0IMPvWRX+OorEwcO7CVqFXvX48WnShr2aAEAAACgcRBwVKNjh3ZVC8+dO/fn
Hp1wTPv2bZ58YnRMTISD9V1bud51V+8BA25bl7h10cffGI3FQv6kk/CPCcP79bvVzc21XitGRvaU
XmPHDHllzr/37TskmoSnp/z1/vtj66wWFdUzJEQ9ddq/9uw5KK4deR0tAAAAAAgCjmq1b1/N4/Gc
nNyiIpNwQHCw+q15U/za+NiV/7nnwC+/7D5xwmAwGNu0ae3v7xvd9+YOlcIUhcJlRPyAsNDuU6ct
aALdNHr27Hb33XdULc/PL5Duh3U5uYcO5VosZzq0b1PW/SEiPKRytW7dO33y0cw35n++YcPVasrR
aGa/8mjswEgHK/v4eL09/+kHJ7yUd6JAXAvyOloAAAAAKEPAYU/hqojpW03Liy0/pQsHSHfpc197
zMtLWbkwNXXXoo+/yczKsav87ntfSc/AJz06MiioU0WhtLzow+eemvrOkSPHRdMiRTwrv95YU9+T
Tp3aPfrIvXcOuL2ipJWb68xn/56bm//HH1mi4fyc9sfJgqKKt507t4/sFVa5gk53NDUto5Yt1DQM
bbWkL1WRFxw8eDRds+fw4eMn8k76t/Pt0L5tZ3XALeE97FZp3drz2Wnjpz/7brUb/N+6rV6eFzv7
eHspqw2S7Gz/+Y+8/EsyiBHD+0u/9lqOVpT2djmqP56XV+jfTiUdsHSNqq5S+9ECgFwkbzuY+kuz
63Pn7eVaWGQWV9+0yXe0dGohGsJ7i9JKTp8RDafqsb35r23iWlO4OLVyc3Zr5ezm5tKqlbN7Kxel
h0u7dsoOAV4KhZO4mranHtqamiOarscevl3poRAAmiICDnt/++vdVRtflJSYpTvzOtdVq/3nvf6E
3UgT7yz879dfJ9W0ipR9SK+Zzz80bGh0RWGHDu0WvPX0Q/+YXTEgQhMghRQTH3u9lgqHDh2b9c+P
wsI2vL9wesVdtLTw6ssT/zp+1ilTg50KKWGpHLLcd9+ddgHH/gNHF777lbgc5+3et2vbeszowdJC
3omCN9/+YuvWnVXXue/eAU8/9beWLVtWLuzT55awsG7VjuL52Wf/V/ltz57dHQk41n+/XXpVLokb
0tcurejYvk3Z0UqWf/WD9MrLs2+XMX3auBHxA+wKazlaAABwGSzWs9KrqLr4yc/XvW0bj/b+ys7q
1qrWbgIAcEFLgUqkZ9F/vXCDV9nnS78rqOuhvULh8trsx+zSjcTEbbWkGxXmvfnFn38eqFwiPSqf
+ezfRVORq89/ftYHjtSUbpI/+vibyiVt2rb+25ghQh7sn009/dRfpRDhyNHjj0x6rdp0Q/LNt5tf
m1vNmKZ3DaptJNSr4YknRklHe7rEPHXaO++9v6JquiGZ/9bSt99ZVrW88Y8WAICrpEXDtDW5WvLy
i3fvOZG05cC/P//t69Xa/QcMAgBQioDjoi5d2r8xd3LVmT5+/XX3F1+sq3P1KU8+0LVbx8olBQVF
Cxb+Vzjg7Nmzr762WPrfyoV33nl7fHx/0SR8t37rSUORg5VXrNwonfPKJffdO8Cu149c3HbrjdL/
Tpv+r9zc/Fqqrf9+e1raLrvC8EsHJWkEZUf78uxPU1N31VLtm29+tLtAkltvvUEAAIBG1eKArmDV
2j///Xm65ne91XpWAEDzRsBh4+7h9tSUMZ8tfqlnz+52H61fv23ajIV1bkGt9o8f3t+ucPlXGxzv
Y3Lw4NGkpB12hY89OrK+U5Bch86fP//9pZ0j6vTt6s2V33p6etx5521Cnr7+Okmny62z2v/WbbUr
6dq1g/TLFI1r27adySl1Dzfzv+9S7Eo6d24vAADAtWA4WbJx8/5PPvvtoI4xvwE0a015DA5PpfuU
Jx+o6dOWLVq2bde6jV9rP1+ftu1UVSvszz788b9Xp6RohAPGPHBXi0ubM545c+brb+runFLZ6rVb
7rqrd+USpaf7X+6JWbGy7uE/rkMHD+pXrNwgLRQWmo4ePVGvdXMO2ScCYTd2W7Nmi5Cbc+fOfbGs
7uY/kp9//sNqPePicskfybAbu+74RSsa0Weff+dIte2pf1QtvO22G6u27AAAAI3jVLF15WrtzWHt
BvTronC5ugORAsD1qSkHHB5K99GjBtd3rQMHjqan/7l5y2/pmj0OruLp6T4o1n4Agp07M0+XWER9
/PFH1vFjBru05S/39JNpwLF3r056icsiXYWzZ886OV38u/nGG7sIGdr5e6aDM/6WlJgP5eTa9XJq
36GN+EU0GinU2717vyM1T5lKpMp2R9uxQ5tffxUAABlxatmyU0evaj/Kyy8uKXF0shI/X3c3t9r+
VdlQU6hIOgR4ma01HtjJk6dNp6r5B1i7th41TT5S9dg6dfA+X2Xg8MoslrPHjp8SdWndulV9Z+uw
Ws6apZf5jMVy7szZc6L+fs84djCnYOjdwR3be4nL4uWlqOlXUeFE3qnTp+kRA+C6wywqFx05cuw/
n3+3LrHeE4P17XNL1Y4ktc8zWpMdv2orT6ciSkcG6da9Y/a+w7GmU+0AABAASURBVKI5OX/+fFHh
qdaqi3+5tmvnK2Rop2av45VP5BfYRQbKxu2iovk90/HKVY/W3Z2B3AE0QRE3B7Rq1ZAPwzP3GaTs
oPY6Li4tb49o4K5/v+3Um832d6RSKjFmZM9q6+sOFaz4xtFWhK19Wo24p5EGY7p3eI07knKHT//z
W9VyKd0YP+bmFg6PHfrAyLDaK+hzjUu/+kPUpVdEh5t7+ovLJSU1B3UndYcKcw4VGk31eGxWWGRe
/vWu+KEhQd0v559PYTe2k1611/lm7e7sAydFXeoMSq6qggKz0dQYsyADuH4QcFzUoUO7F2Ym/P3B
YbPnLN61a5/jK4aFdatauCujHluoID0/tws4JLfcHNzcAg5hm3D1kicnMh2L5IDuqOOVi4rsnwV5
NG7Akb2/Hj+zqkfrLv/xYgCgqtsi2vt4txIN52TB6ToDDleFc9/eatGgdu85UTXgqIW6k09IsN+e
zDxHKmdlG/YfMHTtohLX1E9bD54qttoVSrFG3ODuLa7zmVGqo/RQVGQNB3UFab8d1uU41CxU2J4V
ibXr944eEdqpo7e4RqTjryk+axxbUg7s+K0e/xID0AQ05YAjNzfv3pEzqv2oW/eOvq29+/a5ZejQ
vnZ3zlLM8fFHM19/4z//+y5ZOOaGkM5VC/ftOyTq78jRav4ZEXZjt2+++VE0Fe3bt+natYOqtbe3
t4eXl4ezc/WPxdzc7P816enpbjTW8S/C603tk6fYOX3a/iFDI8c6WVk5jleuerQeSlpwAECTEjug
6/4DJy2Ozc3xw6bsfzzo7XLthn7IPWbU/KGvOmV7+E0BbfxkORdbZZ3VPtLr+IlTG37MPqo3OrLK
ubPnv1n75wMjw/zbyf7rA4CDmmkLjux9h7PF4R2/aP+9ZO2rrzx6++2hdhWef+7v+YaC7dvrbnwo
SjMRu5LCQmNJyeW0iMvJ0Vct7NixrZC/++67c2D/24OCOlWdiNdBCoWLkJuqzRxqUXXQlhaiUR83
1S+OqXK0LVswKxMANCnubi4xfQKTthxwpLLRZNmWmtM/+tqMmXX+/PnEDfuqphse7tJXaOC2MNdQ
2zYefx3Zc92GzD/3OtSyRgqnvl6tHTv6ptateQgBoFlo7jckRUWmZ2e+t3fvwaofzZo5wcfHs84t
tGjRQlnlwXVhYT1uays7dsxQtdDLS965+yMP3/t94rvPPD32lvAel51uyFRBgcnxyqfN9RuVtsHV
6wCu+dECABpB+M0B7dp6OFj513R9vuHatLVM33m02o4/A/t3rWlsUZlq6dTiniE9+vXt7GD9ktNn
/vd9PcbYAgBZ44mr7UH08y98ULXBhY+P1+QnRte5ert2vlV7dVotVnG5LFXW9fKSaygQER7y7dfz
//7gMLlnNJft7Ll6jH8uPX0S11S99n/NjxYA0Aikf+SUDmDhUOVz58+v33g5Y5BdIdMpS8r2aroG
dwm0DSMimqLI2zpE3BzgYOXcY6bde44LAGgGGGTUJjc3/8vl3/9jwnC78iF337F6zeaMjOxa1vXz
q2boJovV0WnVqpLCEbu+GFI6IP3zQnb3kwMH3v7PmQkK12pmR0tM3LYv+9BR/YnDh4/v33+k2tW/
+793VKprNiwWAAAo08ZPKd1L/7ZT70jlo3rj77uO3dyznWhEm7bsrzpQiLNTi7tiu4uma0BM56O5
Rim8cKRyyvacHkF+Tk482gTQxPGfuXJffPFdrr6aAQgeHD+s9hWrzR1atrz8oROqbk+O436r1QEv
znrYLt2QzlVysmbM316YM3fxVys2SMs1pRsAAOD6EX2H2sPd0ZGwftp6oKTk8p/01JfuUMHerGr+
CXdHZCcvr6Y8vZeUVowY1qOVq0MdcAqLzL/tZD4RAE0fAUe5M2fOvv/hyqrld/S+KTgosJYVC05W
M5C1a3XNFhzUys1+3VOmYtk133hm6t9cXOzbB638Oum5me/pdA49AgIAANcJhcJpYP+uDlY+bT67
OcWhcUmv3NkzZ7+vrlOMyqdVr1s7iqbO07PV7REdHKz8Szr/AAPQ9BFwXPTj5l92avbaFbZo0SKh
SteVynKrGxb0sgMOJycnZ2f7XKBIbnOj3nBDl9tuvdGuUMo1Plq0SgAAABkKCfbrEujjYOWM3ccP
Hy0SV9+2tEOFRdXMW3f34KCWTvJrAHsZbu7p7+D3PHXK4mB/FgCQLwKOS3yyeHXVwj59bq6lEcfZ
s2erDlDq7X2ZY2pWOyOs0SSzgGNA/9uqFq5Zs8VyBWOvAgCAa+uu2O7ODqcG32/IOnf26rY/zTcU
7/i1mm4XPW9s27G9l2ge3N1dundTOVg5a1895oMHADki4LjEzp2ZmiqNOFq2bPn3v99Ty1pHjhyz
K3F3b+Xv7yvqT632r1p4KCdXyEpIj2omnP8j4xoMqw4AABqKl5dr76hABysbCk6npV/dkbbWb9x3
rkofXrdWzv2ju4jmpHs3R//NmbXfIACgSSPgsPdpdY04YqLDO3duX9Mqu6qbZqWW+rXo2KGaUcd/
35UlZKVNm9Z2JSUl5j//bKTuuAAA4CqJjOig8mnlYOWfU3OKqus/0iB27T5+VF/NOGj9ozu7uTWv
WQI7BHg6WDMvv7ig8LQAgKaLgMPezp2Zv6X/aVfYsmXLhIf+UtMqVRt9SG680dGxuCoLCamm7cPW
rb8LWak6vWtWVo6op1ZXMFArAAC4Glo6tbh7cJCDlc+cPf9D0lVpv1lScmZLcjUPTtoHePYMbdQZ
aq8HqtZubq0czXSONsrYKNcJH+9WnTp6VX05tWwW47MAzVPzSrgdtHjJ2lsjbrAr7N//1s6d2x88
WE1Xz23bfy8oKPLxuaS3523hIUvEWlFP4bf0sCvZs+dAbm6ekBWr1X6sDaWHm6iPTp3auddzFQAA
0Ag6tvcKu7FNxu4TjlQ+kFOwNyuvR5CfaFA/bT1Yctp+JtqWLVoMGdRdNEsd2nvtc6z7ifFUMxoQ
7ZabAqSXANCcEHBUY+fOzF9/3X3bbZfMA+Lk5PTQg8NeeuWTqvVLSszrv/95zAN3VS4MDevm5uZa
dfzRWoSGdvX1tR+ffPWan4TcFBaesmvE0SnQX9RHj2C1aCxWy1m7EoULfy4AoNmJ6dNZeomm65GH
bhMNZEB0133ZhtPms45UTtq8v2vn1i4uTqKB5B4z/qE9VrU88rYOvip30Sy1drjfkMl0tToNAcD1
gC4q1Vvyn/+rWnjnnbd36NC22vrLV/xgtV7yJMHFxfneEQNEfcQP729XYjAUJq7fJuRGl2M/0bp0
NmqZiaaqLl0cndT9yhUXl9iVuLvX2Hhky6ZF27cuKXs9OfkBAQBA8+PmVo+BPE8VW1O260QDOXfu
XOKGarq9eHu53hHZUTRXrq6O5kemUxYBAE0XAUf1yhpx2BU6OTlNqGEkjrwTBcuXf29X+Le/3u14
Pwu12v/uwVF2hQvfW3H2rEOPR64rVQcxkdx3353CMZ6e7sPi+orGUlxiP9qWm1v1w3+0a6dSVBoZ
5DIGFgEAoGm4Kaxde4fHtvxtp/5Enkk0hF/S9Xn5xVXL7x7U3cm5wRqJyE4rV0cbnxpNBBwAmjIC
jhpV24hjUGyvmhpxfPzp6j/+uGS6Ex8frxnPjBMOkKKTF2c97OR8yV9O33+/fePGVCFDGzfuMBpP
2RUOGxrd6/ZQR1Z/cdY/2rRtLRpLdvZhu5KaWnB06njJuGW7mRcGANCMDRnUvWULhwZrPH9eJG7Y
d77KlK71VVRk3vZzNY1BQoL91J18RDOmUDgacNCCA0DTRsBRo507M3f8orUrdHZ2/vuDw6qtL/21
PXvOv+1u7AcPjvrrmLtFXZ6dMf6GGy5p6nn48LG33vlSyFNRkWnVqk12hS1atJgxfXxwXYNrPDvj
wT59bhGN6Ngxg90wrh3a+7Vrp6paMyY6omK5+FSJTqcXAAA0V74q9163tnew8rHjp37fdUxcmU0/
ZZ85a5+SKFyc7uznaH+ZpsrxIU4s5jMCAJouuQ6mKKUM3t7KyiXtA9rY1fFUuk950n6UBF1O7po1
W4RjFi9ZW7XRwdC4vibTJW0jrdazH370tbDNvHVi2oyFc+c8Vnms0CceHxXZK/TDRav27q3mmUNU
VM/HJ47s1r1T5cKcnNxnpv9LuoW2q3zXXVEhPTpXLnF3d7Wr8+C4YWbLxWz+0KHjp4qLL2Otb1f/
KK7Al1/9cOedt6vVl4xc3b59m/8seel/3yV/tOibggL7ueulUz19+rgO7W0NZPZnH27TVuXpeclQ
YQ/9/Z7KA51s3vKbXZOZy5acohl1/6CKt07Ozv9IiH9t7pLKdW65Jfgv90RXvP3fupTgoMAhQ+6o
XMe1yvOTR/8x4tz5cxVvv/l2sxRdVbwdcvcdwcEXhya58Qb7qYXDenar/Bs2GIqWLkt86KG/eFU6
M95eSru1fH297H7527b9XlR06pocrQAANF19ojpp95xwsNdD8raDwUG+7m4u4rLsP2DIyj5ZtTym
T6DSo7lPLX/6tKOxhVuryzz/15uNm7OrdlbycFf8Ja6HANCMyTXgGDY0Wrpbrr2Oh9J99KjBdoW/
/KJ1PODYtWtf2o6MyF5hduV2mzWfNpcFHGWrTJz0+lvzp6jVF59p3H576Ge3h+7Zc2DHL7tPnDAY
DMY2bVr7+/tG9725Qwf72dp37tz73MwPioqq6araO/KmwVXG6bATH9+/8tvf0v/Mzyu8jLWuMOCQ
0pnnZr7/yaKZnp4edh/dMyxGeun1efrcvBxdrofSrX2AX/v2bVu3Lu/Km5V16Kln3l76n1fsVrx3
xCWjeBw+cryhAo7/fvXD0CF9pB9MRYkUY/mqvH/97c9jx/NVKu8u6vaVT9GhQ8cWvvtV7MBeVX9g
du6/P7byWyloqBwZ3NH7poEDe9Wy+g0hXaRXxVud7qgUGdwztK+/f23z7UkHbHdgUtYgnfBrcrQC
ANB0OTk73TWw26q1fzpS+bT57I9bDgwbEizqT3qY9MOm7Krl7dp6hN/MPKDSuXU04PDwaCIBx/Hj
p47o7Z+WeXm5CgDNG9Nh1uHTf6+pGnDU7sjREwmPvDbh7/eMvPfOymNShoR0CQmprQml0XhKuiFc
/tUGOQ4sWpVOp5/42OuzZibY9b4pExDgJ70iwkPsyjduTJ331tKqrVeuquPHDIs+/faZp8dWLoyK
6im9qlaW8qz5by8VAABAiK5dVD26q/buMzhSeffeEz3D2l7GeBlbUw9VbSfSooWIG9y9hWPjgDRt
jgcc7u7NvbULgKaNMTjqsHv3/tTUXaKepPvz9z9Y+eCEl7dt21lSUvd84yZj8frvt/917KxlX65v
GulGmQMHjiY8/Oo7C/+r1+fVWVk6aa/O+fdLr3zSyOlGmW+++XHu658ZjcW11LFYrN+tS3ngby9U
nWEHAIBma+CAbgqHx4D4fuO+c2frN9povqH41/QjVcsjbg5o46cUkAJm1+gaAAAQAElEQVSOEquD
Nd3deLoJoClr0TusUQd0bJ5uvjnolpuDu3Tu4O/v2z6gjZe3R35+4bHc/MNHj+/ff0Szc2+1w3M0
Mf1iInr27B7UvVPbtiofH6W3t6cU6xhNxQWFxszMnF9/252alnHKdA2ijco8lG4jhvcPDg5s20bl
6+fd2sfr/Llz+w8czd5/+OBBvRRXHTl6QgDApRQK5/Vf/bNsOTtz328/7xCXJVuXv2tvrrimRo8c
4O3tIXA1/W/93j/31pH7Kz0Ujz18u5CP3zRHNv100MHKfaI69YkKFA5btuKPo1U6I3i4uzz891sV
imszNaw+17j0qz/qrHbXwG439/QXV99Xq3blHC5ypGZ9T35Nvlm7O/vAydrrXNWf8Zcr/qi2i8rE
CbcJXK4ft2j2ZR8R146Ls9PQO0PEZWnl5vaXUSPKlpd/m/LvZUkCzRIhbmP4/fcs6SWat5+S06WX
uL5JCcuyL9cLAABQHxG3tP8943jVQR+rlbrj8I0hbVv7tHKk8u+7cqumG5LYAV2vVbpxvTl39vxR
vcnBym3bkGACaMroogIAAIAr0qJFi7jB3YVwqO/J2XPnf0hy6MFPcYn1p60Hq5Z3CfTpEeQnUOpo
btGZs+ccqdnSqUWXzq0FADRdBBwAAAC4Uv7tPMNvcnRCk5zDRbv31t3rc0vKwdNm+7HJnJ1a3BXb
XeCCQ0eNDtaUgiFnJ/7xD6Ap479xAAAAaAD9+nb2cHd0FtLNPx2wWGobWP3w0aKM3cerlt8R2YnZ
QCv7c89xB2t260LzDQBNHAEHAAAAGoBC4TSgXxcHK58qtv607WBNn547e/77DdV0Y1H5tOp1a0eB
C7Ky8/PyHR2jvVtXlQCAJo2AAwAAAA3jxh5tAjt6OVhZ87s+91j13SvSfjtsKDhdtfzuwUEtnVoI
XLA97ZCDNXt0V3kqafkCoIkj4AAAAECDuSs2yKmlgxlEi8QN+86ftx+atKjIvD21mvv2m0Lbdmzv
aHrSHGTsPn7s+ClHarZsKfrHONq4BgDki2liAQAA0GBa+7Tq3avT1tQcRyrn5Rf/tlN/W3j7yoU/
JO07e84+9XBr5dyvL7foFxUWnd64OdvByrfe0t7by6F5eRuQ6ZTlzX9tEwDQiGjBAQAAgIYUdXtH
lY+jt9Nbt+dId8IVb/dk5h3IKaharX90Zzc3nsyVO3fu/P8l7rVaHZod1tXV6Y6oTgIAmgECDgAA
ADSklk4t7h4c5GBli/Xspi37y5ctF5crax/g2TO0nUApq+XMN2t263NNDtaP7h3oqiAbAtAsEHAA
AACggXVs73VjSBsHK+/NytcdsrXaSNmuO1Vstfu0ZYsWQwZ1Fyh18mTJ5//9vdpGLtUK6tb6lpsC
BAA0DwQcAAAAaHh39uvSytXJwcrfb9yXe8z420591Y8ib+/gq3IXzV5xsfXH5P2ffbmz2vllqtW5
k/fwuBtatmTeGQDNBc3VAAAA0PDc3Vz69e38wyaHBsIsLDL/d+WuquXeXq69ezX38SMMhuKdGbk7
f889c/a842t1bO917/AbmVUXQLNCwAEAAICr4uae/rt2Hz+qNzpSudq797sHdXd2bkYtjq2WM6fN
Z82WsxbzmYKi0zmHig7oCowms6gndaD3iHtuaFanDgAEAQcAAACuniGDui9Zqjlfj5YHF4UE+6k7
+QjZ+mFTtoMNWBqQU8sWMX3Ut0W0b9HiGrfdcHFpeXtEe3F17NKeuIzcB0CTR8Bxdb384iODB0fV
XmfEfdOOHTOI616v20Mjwnv0COncrq3Kx0fp4+N18qTxxAlDfn6hdPwHdfrf/8jcu1fn+Aab0skB
AADV8lW53x7efkf6UVFPChenO/t1EagPVWu3+GEhfr7XxZAlrgrnvr3V4urQ5RQScACoqokEHF5e
ypAeal2Onpvhq6F375smPnJfUJB9D9jWrT2lV+WSgoIiKeN4/6Ovs/cd7tChbfv2bfbsOWg0nhIA
AKC56tM78M/MPKPJUq+1YvoEKj0UAo46f+st7ftFd3Z2olsKgOZL9gGHs7PTtGfG3jMspqwZ3i+/
aF+duzjvhKNTZ6F20umd/Pjo++67s2VLh/6y9PHxiozs+VOyZtrTY2++OVgqOXv27Jo1Wxb867/n
L69xKgAAkDkXF6e7BnZbtfZPx1dp19Yj/GYmN3VIq1ZOYTe0jbg5wMfHTQBA8yb7gOMfCfF/uadf
xdvbbw+d+exDU6e9I64PP6f9cbKgqHLJPUOj3T1k89fPjOnjhw2NrlxyusT8m2aPTnd0X/ZhF2eX
tm1b947qeeONXSvXGT1qkFpd/o8SJyen++4bmG8o/M/n39ltXO4nBwAAOKhrF1VQt9ZZ2ScdqSw9
tIob3P2aDyFx/evY3vOmsHYhPdrQagMAysg+4IgbcoddSVRUT782PtdJI44ffkiVXpVLBg7oJZd7
+Lvv7m2Xbuzevf/V1xbrdJfMUb94ydq/jrn7icdHVZRUpBsVhg7tWzXgkPXJAQAA9TKwX7cDuvQz
Z87VWfOWm/zb+CkFqnBq2aJdO2X7AGWHAK+O7b086MIDAJeSd8ChULj4+bWuWh7UPZBeKlfIycnp
kYR7K5cYjcWPPTHPYrFWrfzf5d9379bx7rvvqGlr/u18BQAAaMa8vFz79u60JaXu8cj9VNfFGJlX
rnXrVpc9jIjCxalVK2c3N2e3Vi5ubi5urZyVSoWUawgAQM3kHXBIN9t5eSerZhw5lzYxwGWIj+/n
H3BJKrExKbXadKPMt2s21xJwMPgrAADo3tXXkYCjyegV0eHmnv4CANBYZN9hb9mX39uVbExKO3L0
hMCV6d/v1spvz58/v+qbH2upv2fPwbNnz5Yt//nnAbtP/7v8BwEAAAAAwFUj+zE4Vn69saDQOO6v
Qzp1apeXX/j999s/qzLWAy5D184dKr8tKDAdPFjbDPZnzpyd/uy7ChcXaXlv5sERw/sPGhTlq/LS
5Rz7fOl3P/74iwAAAAAA4KqRfcAh2bAhVXoJNJxWborWqks6eZpP1z13fWrqrorlRZ98K70EAAAA
AACNoikEHGhwviofuxKzxSwAAAAAALheEXCgGt7e9nOzmS1nBAAAAHAd+NvomwQAVEHAgWo4OdmP
PttC+j8AAAAAAK5Xsp9FBQAAAAAAgIADAAAAAADIHl1U6jBsaPRtt97Qvr1fh/ZtW6u88k4UnCww
5uTo/9xz8Keffjty9ISATNx/f2xEeI+O7dt27Ni25LRZn5t//Lhh377DX6/aVFRkqn3djh3b3Xfv
gK5dOrRt21qtbm80njp50qjPzdu9+8C27b/v3r1fAAAAAACuKfkFHGq1//Iv59Ze59vVP7719jL7
wlVv+vv71bJWVtahBx96qeJtwoThw+/p59fmkvlEpLfSKyio08CBvR55eMT677d/+NEq6XZXXB2j
7x80ZcoYx+s/9sQbO3dmivqr8+RIX3n71iU1ffpTcnq/mAhRqxdfWpS0aYdoCPW9lLEDe/0jIT4w
0L+ixLWVq4+P1w0hXfrF3Cqd5G/XbP7v8h+qjTnatVNJvwQp56pc6OnpIb2kDUb2Cnvo7/ekpGgW
vvfVUdIuAAAAALh2aMFRDU9P9/nzptx0U1Dt1RQKl+F/6RfSQz3l6QV1NgHAtTJrZkJcXJ9aKig9
3cePGzooNvLxyW/m5uZV/igkpPOCt56SohBRq+jocCnseGTi3KsXdQEAAAAAascYHPb82vh88N6M
OtONCj16dH7zjckC16VXX5lYe7pRISDA7523n/b19a4okX4DC9+ZVme6UUatDnjt1UkCAAAAAHCN
yK8FR1HRqRUrN1QuCQ5Sh4f3qHPF/63b6uXpXvHW20t59913VK02+8VHu3cPLFu2mC17M3Nyj+Wb
TMWdOrWT7oE7tG9bdRXpTnjc2LilyxJFQ9ubpav8ZWOiI6RjqHj77eofrdYzleufOH5SXJY6T47B
ULgxKa2m1Y8czbNr+9C3z80dOrQTV4eDl/KJx+8fOLBX2bLRWLx370F9bp6rQiFdyo4d23p6etjV
l0KKiY/e99pcW08cT0/3ObMnel7Yi/TtDhw4Kv0SfHw8O3Vs27FDu1Zurnar33bbjaPvH7Ti640C
AAAAANDo5BdwnDxpXPjuV5VL/v7gMEcCjs8++7/Kb3v27F71rnhoXJ9bSjdlMhYv+uRbKUGwq+Dn
5/Paq49J69qV/3XMXVcj4Ni5M7NiTI2np/y1It0oKTHPnPVBWlqGaCB1npz8/CK70147dWDA1Qs4
HLmUt0aE/HXMEGnh+DHDwve+2rzlV7sKI+IHPPnEKNdWl+QUgwb2+vjTb/NOFEyaONLPr7VU8uef
B959/6vff8+yW/2fs/4xpMpOJ0wYTsABAAAAANcEXVQuUiicH33kXmnh8OFjDyW8UjXdkOTlFTw6
ae6GDal25d7ennfeebu4OpycnF6b89j998eWvS0qMk15+q0GTDeaHoXC6fnnHpIW/txzYPxDL1dN
NySr12z+x8TXCgqKLlnRVTFq5CApMYkf3l96u/777QkPv1o13ZC8Ouffi5estSv09HS/++7eAgAA
AADQ6Ag4LlKrA6SH9tId75NPvVX7/K8vz/6k6qiiUZFh4ipwc3N9Z8HTA/rfVvY2Nzdv0uNvZGRk
C9RMrW7fvn0bvT7vmWn/qmX81+x9hzdutJ/Y5Z5hfZ+ZOlZa+PXX3VKKUfNOhBRw7NTstSu8s//V
yrkAAAAAALUg4LD33+U/5Obm11lt04+/2JV069pRNDQfH88P3ptx2603lr09ePDoI5PmHjhwVMAB
n3+xrqDAWHudNf+35fz585VLvL09g4MCz549u/D9urvkfJe4za4kLKyrAAAAAAA0OgKOS5w0FC37
cr0jNdPStHYlXbu0Fw3K399v0YfPh4R0KXu7e/f+RyfNzTtRIOCA3Ny8//vfT3VWk9KiY7mGquWp
qbuy9x2uc/XtP/9uV+Lj41V5KhYAAAAAQOOQ3yCjV1XyVo2DNTU799iVuLZybd++zdFa+7Y4rmvX
Du+8NbVN29Zlb7dv/2PmPz+0mC0Cjvk5dZeDNfMNBf4BvnaFKVt/d2TdggKjlKRIUVTlQulnkJ9f
KAAAAHBNpf+u35uVV7U8fmiIm5uLANDkEHBc4tffdjtY02gsPmUq9lC6Vy5UeriJhtCzZ/c335js
7e1Z9vb777fPrnUwCFRVtYlNTU7kVdMoZstPvwnH5Orz7QIO5aW/CgAAAFwTBYUlhw4XVS0/e+68
ANAUEXBcYs+fBx2vXGSsEnA0xJ1t7943zZk9yc2tfPrSz7/47uNPvhWoJ+1uR8dhza8ScOSdKKhl
aFI7hUb7mt7eHgIAAAAA0LgIOC4yGYuP1KeDyenT9h1GrjzgGDw4auZzDykU5U3mPlq0aumyRIF6
Ol1idryTSNUWHMeO1z3KbAWL2WpX4tFADXkAAAAAAI4j4Lgo31C/8TvNZrNdTU7KxAAAEABJREFU
iZPTFQ3aOur+QU9OHt2y5cWN3HBDF4H6M5lKHK9srhJUmUzFwmFnzpy1K3Fu6SQAAAAAAI2LWVQu
slrP1Ku+ucqj+yvx6CP3PjVlTOV0Q9K/363x8f0F6slYn4SiqiLjFa0OAAAAAGh8BBwXnT/fop71
L2d0omrXmjUz4cHxw6qt/9TkB4KD1QL1UbVVRf1Wr2fUBQAAAAC45gg4GluLFvYxysznHoqL61O2
XFx82u5ThavipX8+LAAAAAAAQM0IOBpb1RYct98eWrZw5OjxBx96+Zdf7Oc37dKl/QszJwgAAAAA
AFADAo7GVrUFR5l9+3ImTnr9yJHjL73yyYnjJ+0+HRrXd9CgKAEAAAAAAKpDwHFd+PW33ZOemFc2
s2lBgfHFVxadPWM/DMSMZ8aq1f4CAAAAAABUQcBx7W3e8uvTU985VWlm099/z1ryn//ZVfNQur/6
ykQnJ6YgBQAAAADAHgHHtffue1+dPWs/68dn//lf1cE4uncPfPKJ0QIAAAAAAFzKWeB69dIrn3y+
5OU2bVtXLhw5cmDaLxnbt/8hAAAAgOuV6ZRl+apd4poqKDgtADQnBBzXr7LBON5fON3J+eJlatGi
xayZEx5KmH3smEEAAIDryaHDhbpDBbXXOZFXLOpitpzZ+rOu9jpenq1uCmsnrifbUnOqzhZX2enT
Z4UD9h88earYUnudsBvb+Xi3EldHnV/EZLIKB+zbbzCazI7U9PZ263ljW3F9cORnbDhZIhzaVJEA
gEZEwHFdsw3G8fl3DyfEVy708fGa/fLERyfNFQAA4Hoi3c5tTzssrpjVeq7O7XTq6HW9BRzb0w7V
Ggs4KvvASelVe51OHb2vXsDRmF+kjLqT9/UUcDTMzxgAGh9jcFzvPvvs/6oOxtGzZ/dHHr5XAAAA
AACAUgQcMvDSK5+cOG4f/48bO+T220MFAAAAAAAg4JCFssE4zp45U7nQycnpxVkJPj6eAgAAAACA
Zo+AQx5+/z3rsy/W2RX6+vq89OLDAgAAAACAZo+AQzaWLFm7U7PXrjCyV9jYvw0RAAAAAAA0b/Kb
RaV1a8/x44ZWLgkOUtvVufGGLlOefKByyVcrNtx4Q9ebbupeUeLtpbRby9fXq/JaVuvZDz/6unKF
hx76i5ene8Vbf39fuy0MHhxZeRda7f592YeH/yWmch13d1e7tR4cN8xsuTgXWtoObWrqrmp3evjo
8VvCe9it/tik+/38fCpPZvbZf74rKjKJ+rD7anWenArbf971yy/am24KGtD/1srlnTrZjwQeOzAy
NLRrxdviYnPOIX1Ij86V69R5cg4dOv7t6h8H9L/tSi7lnXfe3jOsW8Xbrl062K0eHBRYefVcff6K
rzdWvB19/yD/AN/Kle1Wv+OOmypXsFsdANCE3RHVSXqJ5mr6lD6iSWgyX+TyNPOfMQBZk1/A4eXl
MXrU4NrrhIR0kV6VSzZsTLv11pB7R9xZy1oqlXflLZtPm+0CjnuG9vX396tlC/1iLrnJ/25dSnHJ
6TqPNj6+f+W30p1/5YCjzp1KRt0/qPLbVas21TfgqHMvdienQmGhSQo4goI61fk1Y2LCK78tKCja
sWP34MFRta9ld3J+S/9TCjiu8FLeftuNw//Sr5bVu3XvJL0q3u7evb9yQjFoUOSNN3atZfXbbw+t
PP6r3eoAAAAAgKuBLioAAAAAAED2CDgAAAAAAIDstegddosAAACXS6FwXv/VP8uWszP3/fbzDnFZ
snX5u/bmimtq9MgB3t4eAgDQ/Py4RbMv+4i4dlycnYbeGSIuSys3t7+MGlG2vPzblH8vSxJolmjB
AQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAA
AAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAA
AED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQ
PQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7DkLAACAa8S52Nzi7DkBAKjsvDjjoTjv5CQA1AcB
BwAAaGwtzVbPw/mKguIW584LAEB1zri5FLfzOd3GSwBwDAEHAABoROfPux0rVB4xEG0AQO2cS6xe
B0+45RmLurQ520ohANSFMTgAAEDjcTJbSTcAwHEuptNux4sEAAcQcAAAgMajPJRPugEA9eJ+rND5
lFkAqAsBBwAAaCznz0uPIgUAoJ5cTvEfT6BujMEBAAAaidNpa8szzJkCAPXmVEwLDqBuBBwAAKCR
nHXlHx4AcFmYMhZwAF1UAABAY2nZ8oyriwAA1JPVnVlUgLoRcAAAgMZT4u8tAAD1cdbV2eLjLgDU
RWYBh8I//I21S354r3+gAwmmovugTzZ9/J+JnZpZ2ukcGD1oysReQcqLRYFDnv5h02vTI91E41P4
j/3s480fDwpq0MugGvjo/za9+UK0W6PtsVmx/WC2Ltlew+t/L4f7c24BXK6Stt5mr2vx9xEAyFZR
l7bn6aICOICusE2PS0D0oNGROVlrdmSZxHXAasjK1opCo2g0jb/HpiY3bdWLz28sCzFcQwdNGdvT
krz8o/X6srGtTPpsg0UAwGUr6t7O48hJ92OFAgBQq7OuzkWd21o9yYUBhxBw4Cqz5CfOfTNRNKLG
32OTYzEcSks5VLastIRNGtvTmJOdmrL/ukjMAMif9BzSFOhX4ufpWlTsYjK3aJR5VVqI8wJofs5L
v33I0xl3hVXZyqxSCgAOk3fAETjk6U+nBSQv2qiIGxQT5OdqLsxMWTv/rS3a6u7DFIHh01+fOFS5
61/PL165u6TKx76xTyZMGhgSoCjMTNu6cn1R3MyRvuvnPfxu2U2dc2D08Kcm9g1Xe7uKYr02fenC
5WsubsQ5aMiYKRMiQgNKP9Vs/tf8tSk5Z0o36xU+JG7cqEjbiuZC3e49qYlrF6/Pre4Aa96FsuuU
j5+NM2xYnBU4YkiI2tPFqN+15t0vFqfkV3mO7hX78iuzY72F8Ju1asksqSA/7dlHP9aVfagMjJ8W
N3pgiFpRbH+iFL7RE8c/Jn3k6yKMeRmbVs1fVH0DEEX3Qe9/PFKxfpXGv09seKCvyFk6ec4K174J
w3tFhAeqfd3NxjydNm3Zu2uTys+A/9iPX0mwrHpk8sYs6XCV/rETRo6NDgkOkGrqszS7Er9eu0ZT
UucxKPx7JEwbHx8eoDDlaFI2rs4SNbpkj27RM1+ZF5k9Z64m6P64WGn13D1JK1ct3lQYNGTkuPie
oWp3k3brR/OXJ+4rPVrhFjokbtTAnmGhgQGewpyv16YkLly0rebDCJvxZLfUl196LaXur3AJ6TyM
jYsL7xbaPcDT1Zqvy05ds+qjtfvLWkaU/bBTl2wRsf2jgvw8dZufnrw0zVTzxmvdWm3n/DIovCLv
HzNpVESwdBi2P3GJC9/dqDFc+FTVKf7J8eMiu5WdPc365W8uyciluQeA6px1dy12dxUAAAANRP4t
OFz9Ysf2SV72xSMpemXk8BlPjpll0j/+1l7DpbWU3ftMf318jCVtzjNfXLiVrUThFT1t6uw478zk
dSvS8n1DeyXMlO5vXXQXPvePHvPO6wOUWWlrFmbofHvEDek7421vMfm9NbZNOYfeP3XBlBBR8enw
ofNed3/2maUpuc6BQxLemB6iT97w0cpDeoPVVRUQqqh+BORadyFx8QwfMNq8efHML9KNASOmJIyb
OV7/6Htrcuy+S1H6ssUfKhMeC89b8VZiuskqTHlag7AFv64BcdMm5mrT1i3SeEb2HxU7/uKJUvjG
vTxrVoy7LnXzh0sOidA+o+MnLlCJx1/ekVP9ralL8JDhrmlr5zy0QK/0tuQIZXSnAGVh+vpVK/Qu
6vDwqOihL7wi8p/5RmOwP8+x0nmOtqauX/umNi/fJHwDuyoVLgpRYqn9GJRdE16fOi4wL3X98uQs
ERQdN2ug9ODP4bbNvhFTZgZqU7YsXuQVHjdgxPTJAZGFanWxFDYle0rXa8D06blZz2y0hQUKF1VQ
oK8lO2nJRr3wD43sGROf8Iai+OG3NIY6D6Nep1Hh7h/obdGlL03MNQV0jYqMGDplsqdpzovrL4RW
rn4xY/tr1n7xxPN6oRJ6c60br2VrtZxzcRncwidOfWNUQG7ZYQT1GjFkzIIAlyeeSbSFZcpOY195
9rHw4vTEVUu1VnVk//ixk99RLqj65xEAAAAAGlxT6KKSu2n5/K/32p5kr1+1OLznC5G9glR70yrd
Ualu7D/j9TGhhs0vPr8qJfdM1S0oAiNGRwfoExdMnZthW2/t1uS/Pfv+pG7lHys7xY7tq9JteO6Z
r0o3uy0x6dCC98aMGxWSPDfDFBgxbmyIQruq/B5PbEtKK3z/rcHjBm5M+7JQHRqg0KctfuublPLj
0SRV+x1q3UX5qsY9i99dm2hLNPKXfrQx8r242Ei/xBz7p+OGfdlZBinXKMzSaFJyL2y+/EQtfvzd
DNuN+vpd+rdfmXHhRKkihyfEeOvWzCu/EV2blpY19f2Jw0eE7lpY03P+3K1vvlX23L7I9nb90qnr
L3y0duPS6AmfvhwZF5SoSbt0dYVfaJC3UfPFv97dduGeX1N+jWo9Bv/IQXFBxcmvLSi//1+fnjX3
lRlRwmFW7ZIFz621rZuoKQr4eExUUPaLkz9Osp2frRqj9ycTekUGbs7afUZYilLefSflwmprvk5M
fPLZBQP7RKg0UuXaD6N+p9Gwf9nMdy682bZm2caxb88aF9fTf9OWijTEkHah+UOuUEVPqG3jtWyt
5nN+GaQ/KeOGBJqS3nt6rqb0l7ctWfvEBy8MGhedJp0TVeSg0eEidf68slMt1qelT5s1b+Dw2DUL
Vu47IwAAAADgamoCAUdhpkZf3gnAUqzPLRSRfgFKZ2Eov6Hy7B43e3hEwL61z72UqKnhObIqKCzI
szA1JefC52d0Go3O3K2s4azCv1tUdxfDpoysCx9bcnal5ox8LDRMrcrQB/UK9y3WLkmr6Ilgytqh
yRkcFxXi//XWXK3eEhf51CtWdeK2pE37a2qrX/suyjoamHP2Zl1IZywGfa7JJUjtrRCON/8vzEzL
Ke+zYCnUafPM3QNKT5RLUHRIgDnnw8TsSl9/h84yJjzST6E5VO329RpNVqWTqVB1ihs7PD46RB1Q
0dq4OMDf3b6ZgCVPm1U4OnbkrJn+ieu3JKXlXzhnbrUeQ15QZDdfY06q9kLrBkuhNi3HHOUnHGTM
TtYUln91U570c1HrMi7kRmfycwtNoput34ewnV5l9/BxE+JiQgNLS0qZRZDKOSnXpephpF88DLd6
nkbnwOgBCaP6R3QP8PW8UKbvFKAUF36FhVkp2Reubp0br3lrpprO+eVQhYaHehZr0kipQhcAABAA
SURBVC4OMpqr1WQZI0IjA1WbitWRIb7mnKXawgvnp0ibsic/LiIm1HvNvnz6qQAAAAC4quQfcJiL
TRZrpffSsoviYicQl4DwiADXwnVrtmprbCXv7Kl0t9uOxWR7Wx5wKNyVwmo0FFe6Q7OajFbh7+2r
cM5XSbfx7hHT52+ZfulWs6Rb/TNZaxdNtQyfNGHAYy8MeGyaPn3TtjVrNidVGQGk1l1IR2N7a7FY
zZW/t201l3pM1mn3BW0nSthOlMLFU+kiXAMf++STxy5dQ690L9+5PavRVFzp6H1jp02dEVmcumlz
2spcnfQt/HtNmhAhbdl+PUtR0lvzRO6YhPuHzogdOkW/J9l2QtI0hlqPQeHiKn1qkY6/ovjMpeeq
LrZ1L7QgsNjOpHR9LRXrS6fFVfrNSEdbovAPm/L65FixK2nT2nW6vFyDVRk9fMpAIVxtJ6rqYVgM
0s18acBRz9OoCh8+++WhvvvSktdu0eny9Bb3iFFjRqsqXVBzcb7pwvWqa+PKWrZW0znPvYwmFbY/
KQpRbDRYL548S7HRIhRSuUvpQZqKDaaLW7b9OTK7KAPchcgXAAAAAHA1NflZVKyZaxcn+o+cNHOq
xbJgYUpRdXfFZ2y3664BytJb3LIi6YZNeeH+XLqFs0hBiarS2BkK9wBf272u0WK7xTWJ4qyVXyzV
FFfeqMWk19t2VqJd/9UT679SqDrFDOwTN2r47FBf4+SlaZemLbXuQlxdFilYsQpzzup316YaKkdF
wqTLqeVpf8VxKfxD4sK99esXvfjW3rL6quhwUdOwcab8pEXvJy0Squ5hMXF9Rt+fMDvQ+vDLu2o7
BoswS7f6CvdKuZV0gVzEVaAM7RMVUJj20uLXNpV2vRHO4eEjXUvDIOlElR2G8uJhOCtU3uXv6nca
3dQDI4Ite958bfGaC0OxBoyq+RvVsXG38Nq3Vv0531H/sT9tf1Iswt1XdbFtjkJhy+BsP2CrFHtZ
hdLbX+lc1hZGolR5K12t+XqrAAAAAICrrBlME2vRJ85dYJk5dcbLU8Xc9xZuqqapvCErI8sYERYd
qEor6w/irA4PV7uKsiEsLAZ9Vq4IC+8VqsooG0pDGdgzMtDFqNmvNwmDVqPNjwwNdMldlJFV8x2j
xXAo6eu1+QE9o4YHqFXOaYYzl35a2y5EPdppCFtbD5PVLKUzjq5VkpWySz8kUq3M+2jtocvqv1Da
JqKieYjCKzQ6JEAIfa3rGPZlrFmUpwyNSFB38lXsqP0YsjTZ+QO7hQd5JeWURlQKr+DwQE9xFW6b
pS9ithorvosqMCY8QLjmlL4psR1GXEhUqG9iTumvSOEdERnoKorLP63HabTa4hLpvFUEAd17xnZ3
ETU2Mqp9484Obs3unF/G5CYm3X6dOSJ0YDfVpvzcsj8pkeFBnladVm+wWBVavTEuJCbcb+W+3LLL
FDYwxFcUJuUU0j8FAAAAwNXWDAIOW2OK3DVzF4iZz86YOVUhFsyvknFYctJXpAyaFzd+lmHVam2x
q3+vsWMDLzZBMGSvWJYW9ULfp6bleq7PMSr8YsYOlx6YL/0y3TZqY2764iXpC6YnfPJZr8REjTa3
UPj3iIkJUSQtfm5tYcy0yWMD9GlJmgyD1dU/fNSQAHNOelbV3gG176J+AceZ/Cy9ZVRIXHwfo6bQ
NouKNrf2FQyatR+l9Jw9adbnUWlJybZxQFSh4bHh3pp33/vIgclELbk5qTnWp6LjYhMXJxq8Y8aO
nxLnJ6pNH1Q9pr8+Rq3flZxmC258w/uPDnUxJO7XW+o4htyUjYmjIsZNm2iwfLE6yyVs1Pjptqlw
80RDM+kyskx9Y0b1TdRuzlJ2i38yYXTQxU9th5EVMe7JhEmKjekG4Rs5KCHcXZQHHPU6jWd0mmzD
8L6j4sPSF+1RhPZNmDYyrNapEmvfeG1bq/mcl04/PGu0YvPTj9o3Karx/OzbunRTn9lxY2ZNdFkj
/bpUYaMm9FRkbVi6yZZo5KQkJsZ1Gz0hYYolMdUgPEP7T4rx1ictX6293ClpAQAAAMBhzSLgsCnN
OBQvT31q5lRRNeOwFKW8teBFS8Kk4RPnjbWNSblu7VZxf19LftlAD2dy1i9+2pT31MRB01/3lp7Y
67Vpbz6zfE35UBq2gTYeNwx/akLf2Ek9R0gFRn16yrY1mjyLReRn5VlCu8VOjBzn6WLOz9Fs+uK5
ZVs11Tzfr30X9ZOTsnz+yvEJA8fPG+Ui8tOeffRjXe0rWIqS5s4xZo2ZFB8xakpfV9s32JOasiVZ
59jeLbmJ8xcHPDly0n8+mCGEWZe+cuGGyIl9q6tZmKUrDg2NHBc91NfVmq/LTv1owdK1Za1maj0G
0/7Fzy8Q08bHvz53nPRRVtqaZcVx9weIhiZFXf+au+qpiXEL/m+Mq7DqNZv/tTIwYbh7+ccVhzF9
8uiyw1i7J364t6nsgtbnNBrSVs1Z5DJp1ORvbX1JCjMSV32oj0tQ13JktW28tq3Vcs7Lg7P6dPax
/UmZ95xuzKRR42dL+zIXZqYsn/ruxvLhew17Fz4/T/fk+HETJ4/wFOZ8vWbZgvKJYAAAAADgKmvR
O+wWAXvOgcMnf/pkQNLMl+an8fAZNVB4xc6c9UJ49muPls04C6CZUiic13/1z7Ll7Mx9v/28Q1yW
bF3+rr3X+L8mo0cO8Pb2EACA5ufHLZp92UfEtePi7DT0zhBxWVq5uf1l1Iiy5eXfpvx7WZJAs9Rs
WnDURRU5aFx4sVZbaBYurv6lDe/3rUqkaT0u4RY6PC5GcSgjt1j6L7BveP+EWO/cNVvSSTcAAAAA
4Foj4LjA4qIeOH702LLm+sW61HWvvbtBe1lDbqLpsgqFX8zEoePKRrgw56Wv+WLhor2OjV8BAAAA
ALiKCDjKGTSJU+9PFEBtzmi//njM1x8LAAAAAMB1pqUAAAAAAACQOQIOAAAAAAAgewQcAAAAAABA
9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0C
jmq5Rc98c/vaR2P9HaodOOTpHza9Nj3SrdpPFYF93l//8fInuyqr/9h/7Gcfb/54UJBCXDVu4dNe
27z+iTgHvo6ye69JTw6KDnQWjrn029VjR9cV1cBH/7fpzReiq7uCCq/I+++bNLyr6uIFqt/P43KP
qWv8xPtGRXpd/u9C2XXKlx//8F7/wKv40wIAAACA6wUBx9VnKdTty87UFVuEDCjVveKHD4pRuzi6
gqy+3eVQeEfEDR4VG6gUjUqhDIwdPjgu3I90AgAAAAAc4eiDelw2S27G/MkZoolq2t8OAJqbld9s
FqKFAAA0P+fPn+OvAMidzAIORfdB7388UvH1e4uNvcbFRwSpirPStixdtEGjiEiYMCgmsluARZ+8
7Is3v95rsLUocA7927PvTxCLH523bN+Z0g24RU575Z3onDmPvp+YW7pB/x6jJo4cERkY4Oli1udo
NNLWtmgMF3an7jXlybjYyEClRZ92cbM1UAbGT4sbPTBErSjOTFk7/60tWlPpRgL7LPh4vO/6eQ+/
u7+0wDlo+PgXJkQG+1r12l2rV27zvHQzqvD+UybGRXX383S15ut2rXj3i5VpRZbyPYTFTxg+Qvqa
nlajXq/VbFuxZHNa7pmqx6IKHzTjybjIIG+Lbk/ymsQ0+/PoGz1x/GPSofq6CGNexqZV8xftyDKJ
wOFPfzq9p3Q8Q1//YKitnn7F5DkLNSJ0SNyogT3DQqWzJMz5em1K4sJF27Kq/3a1nB//2LFxceHd
QrsHlH617NQ1qz5au7/slAYOefrTaQGpS7aI2P5RQX6eus1PT16aJjrFPzl+nO372varWb/8zSUZ
uQ5c2bKtJS/aqIgbFBPk52ourHxFyq57wrTx8eEBClOOJmXj6qyajrnr9I9njVBLS+O/+nG89P+M
qYsfnplevpGafx6239WTY0aHB/rajjwnedni+V8fqvb8VHtNNaoBn7w3JthViLGzNoyValkzPprz
xFqXSR8/G2fYsFgXOEK6dp7W9PkvTV1b6B89/KmJfcPV3q6iWK9NX7pw+ZrdJdWe//hpU6dEW5Pf
eu+19bmWGn4D5Vdqwsix0SHBAe5moz5Lsyvx67VrNCUCQDNw/rztfwQAoDki3YDsybEFh0vw/ROf
2rcraeWqZHX4iCEjZwV00iq6KbPSVry7Qx09KG5SwqScOa+lFNW5IYV/2PS3pw7116duWrtUU6gI
6hEV2iNItbU84PCNmDIzMCtt2+J3d4TGxQ2dNNGc+9Jrm4qqjzhcA+KmTczVpq1bpPGM7D8qdvws
k/7xt/Ya7Os5Bw5JWDA9UqHdunTZ3vyAsLgnJ9ruMLXlH6vC71vw1tBg0551Xydq832j4gY8Nneq
57R5H0m3l6oek16fOkK5Z/XaL7RZeUbhrg7186yuA4Oye//Zc8dEWPas+2it1uIfFZ8w3d/b1aK/
8LV9416eNSvGXZe6+cMlh0Ron9HxExeoxOMv78hNWzV/pfsLowK0y75YoS0WlmJdVolQeKmCAn0t
2UlLNuqFf2hkz5j4hDcUxQ+/pTHUq1+Kwt0/UApc0pcm5poCukZFRgydMtnTNOfF9fnlm3H1ixnb
X7P2iyee1wuV0J/vNHb2s4+FF6cnrlqqtaoj+8ePnfyOckF1Z7XaK+IXO7aPlHY9kqJXRg6f8eSY
i1dE2TXh9anjAvNS1y9PzhJB0XGzBkpxUmE1GzHppYDJd9r4SMvWhUt2SAdqyc+REhZb4lHzz+PC
7yovfdOqxVprUHT/uCnP+op5z1XNOGq4ppac9IVv+c+YNkCRtvyj9XqzsBqy9BYRKP34PcMHJyjT
Ppo5M9Xo7mkqVEWPeef1AdKPf83CDJ1vj7ghfWe87S0mv7dm36Wxl7LTqJenPhVauPrlBQtTiiw1
/wZyhFfstKmzo62p69e+qc3LNwnfwK5KhYtClDTZXkgAAAAAmgR5dlHJ3Trn+a9KY4g0neKVeXER
yo/mTP2y9O4xRa/4eHLUwG6qtDpvv91CR42M9devmDlnYVrp0+n121aWf1Q2AkWxZtGCstvvxDTb
ZiMGhqhSduTWsNncTYsffzfDttP1u/RvvzIjsleQam+a3b24MmDoqAhl1rqpz3yjsR3utqS0Bz54
e3D5aJW2J+eDgy273nym/AY1cdPe6R9Pjv9bxDrttlxVQJDKmrFs+cIvD5UdQsqmGr5X/KBQsedf
zyxYWbaRlL0vfDx50IUoRBU5PCHGW7dmXvnd/tq0tKyp708cPiJ010LNoQxtocXsrdfuSkmpeGJf
lPLuOykX3qz5OjHxyWcXDOwTodIk5Yp6MOxfNvOdC2+2rVm2cezbs8bF9fTftCXnwik1pF1oo5Er
/AcOHx0uUufPe25taQKyPi192qx5A4fHrpG+l0M7zN20fP7Xe22nef2qxeE9X7hwRfwjB8WFJpHV
AAAQAElEQVQFFSe/Vn5xxfr0rLmvzIiqdhslOdpsnckaadqfnpJx4TjLxiKt6edR+rtSF258aU55
HLY+XfvyrOmjBoVvWpJy6e9BUeM1zddqD+VbrMqc7NSUC01jykYBMecsnf/Fmt3Slc3PVXYaO7av
SrfhuWe+Kv2lbUtMOrTgvTHjRoUkz82o2JWrFKO8MHlcYM6HM99bVtoQo7bfQJZfaJC3UfPFv97d
duH7agQAAAAAXPdkOcioXqPJKr97sxp0hWZznnZ3XvlNoCnPYJJiBD/fOrei9IsKD3DNTU/S1tD2
3piTqi1vXGAx6LU5xbbN1jjkY2FmWk55pGIp1GnzzMqAAKV9fqTw7xYe6GLQZmRdeJRvyNJkVDSt
8A+JudElP21Lak7543eLITvZ1rQkLFhlOwbpW4eNTZj9ZP/o7m41HogyICrcT+RmaCptJE1b0TzB
LSg6JMCcsy4x+8IN8BmdZofO4hceWeN4lsru4ZPmvrB87cfbty7ZvvWDD0YFuir9glT1TcecA6MH
vfLea/9bv8S2ne/nPhbq7unfKeDi6J2FWSnZF/IjN3VkiK9ZugSF5QWWIm3KnnzPwJhQb8fG3SzM
1OjLT7OlWJ9bKF3x0iviFhTZzbfSxZWulzYtxyzqqaafR9nvSpe2RnOhsY8lPz0l26LqFhVkP0uL
o9e0EnOOpuLKSj+nqO6lP6cL19KSsys1xxoQGqZWlZcolGEJb08e5b/nzefL0406fgOWPG1WoWfU
yFkz74uP9G3koVUBAAAA4LLJsQWH1Wi6OGeHRVilZ+n5ZmvFx0ZbJwEHJgFRuKuULubcfGNNDT0s
xaaLH1ltiwq3GrdmlipfPIbSoxKKKjesCoW7Qjp+faU5RyzFBpO14lOlq/CNnfxtrN3G85TSpnL3
LnxmgX6i9Hx+fMyo8flZ6UlrNq5evzfH7vgVLkqFi0VfePGO3WLNv7AL6VNPpYtwDXzsk08eu3Q9
vdK92htshX/YlNcnx4pdSZvWrtPl5RqsyujhUwYK4SrqRRU+fPbLQ333pSWv3aLT5ekt7hGjxoxW
uVzcqbnY/jhN0sm52NXCYio2mV2UAe5SeFH3/i69IsJ2RVxsV0Th4ipt+ZKLe8ZoqP8sMDX9PKSL
KG0/YPAH/zf40hUKbeXi0jTN4Ng1rfQtpJNQ8Yu1/WCkn9MlB281Ga3C39sWtdhKXVyDesYIkbly
Y/K+C7uu/TdgOZT01jyROybh/qEzYodO0e9J3rRtzZo0TXVDvQAAAADA9aOJz6JisUh3ni6i0o37
xdChNFlwVflKt4I5jTW6gMViuxf19HUpv/20cZfyiLI3tht4o8jXrlq49tIGBZbCrNLOIJbcvcte
fnnZy86BkZFDh/SPnz45SDFn6teXdpqxWE0mq8LT/WL+IN3QViQ+Ful+2CrMOavfXZtqqHz/L0y6
HNOFbhCVKUP7RAUUpr20+LVNZcOaOIeHj3QVVlE/buqBEcGWPW++tnhNWQMEhX/AqJpzKOk4pbBD
6e1va3NRfmutVHkrXa35etuua7uytbNYzdKWpaSp8rpKh6fFrXv7xdL5F/r0fy3apr/kwlhztdWM
C1PTNRWO7Mr2c3IJUFVKphTuAb62+OZCCGI1alYt1IZNGjv5Dct7zy0pHQa1rt+AMOUnLXo/aZFQ
dQ+Liesz+v6E2YHWh1+usXMWAAAAAFwPmnbAcSY/N88iQtS+0jP/0ntLpV+Y2rv8Q1NeqkY/anjP
mNBETVojzRBhyc3W5Ij40G5q5f6yGT2UQd1C/YXYV/bpnuR9xZPU/iJrQ0ptD8zP5KRtW6wXQZEJ
6iA/pci9ZGAHkz41Ky8+skeQ/+assihBGRAedOFbi5KslF36IZFqZd5Ha6uZ16PsnlkhKrU1kKIE
s9VY0RpCFRgTHiBcc0T9WG3Jgq2lw4W0onvP2O4uosbxQq16rd4YFxIT7rdyX+mdtcIrbGCIryhM
yim01H5l61CSpcnOH9gtPMgrKaeobMvB4YGeNUU2UhxQ2ibI0QYrJn1ymn7U/QEBpuyV9fhd2V9T
k7BlYa61pja2Hi65Iiy8V6gqo2x0D2Vgz8hAF6Nmv61zTvm61oxli140Tn5j0uQ3RFnGUcdvoIJh
X8aaRXnK0IgEdSdfBQEHAAAAgOtaE2/BYdDuSDX0jZ04Umtam2oMiB07Mj7URRjLPizRrlyVFDl5
9MzJYsnGdJNLQGhYVKhL6vzFDo5heTlMh9atTI97YeSsadY3l6TnB0Q8Nm14sKsob69hyU38KDH2
7ZGzPwuMXb8tVZtnUgZERocHmTa+OHeHITTujSfDTdodyRq9UbiHDYwL9yzUVAwzcVGJZuVGbfT4
6a+MEfPXplsCR0xMsE10arxwTjRrP0rpOXvSrM+j0pKSbcM3qELDY8O9Ne++95GmxJJ/SC/6hg3v
GydyjJZinXZ/ri4jy9Q3ZlTfRO3mLGW3+CcTRgeJ+juj02QbhvcdFR+WvmiPIrRvwrSRYbVlBmdy
UhIT47qNnpAwxZKYahCeof0nxXjrk5avLh0zpdYrW4fclI2JoyLGTZtosHyxOsslbNT46bFSOJJX
Q/Vina7QNbpP/JC8VIPVkp+j2V1765UzWSuXJ0ZOHf323NCkrUlp+w0W76Do8MiAvMUvLU25tGWG
MrzGa2ox5OkMIjxyUNzAbXqL1ZCVra0aRRiyVyxLi3qh71PTcj3X5xgVfjFjhwdb9iz9Mt3WKOli
Y6USzZfvPec5+Y2xk99QvPfcor21/QZ0gdNfH6PW70pOs6UkvuH9R4e6GBL321qjKLtO+XjWaMXm
px9dmubQTDYAAAAA0HiaeMAhDBkfvfSFYvrwKe/1nSGKM5PWLk5yfyq8/ENLbsb8ZxbonhyfMH3y
aCkByNfrs9L1tkEfGq7DQhU56xdPVVhfmDDmg/+OF6Iwfc2q1aEj4y58atqdOHVy3qQpw2OGj4kZ
JYS5MFOTnripdOjNfL0uv1dEZNyUeG9Pc7F+366VLyUuTcmv+ljdsm/LizNdZjwZN/2TAa7Cqk/d
8GFSZEJkxcdFSXPnGLPGTIqPGDWlrxQyGPV7UlO2JOtKSg9g68J3/SeNipv+urur0K+YPGehJv1f
c1c9NTFuwf+NsW1Ns/lfKwMThruLejKkrZqzyGXSqMnf2nqmFGYkrvpQH5egrmWFvQufnyddnXET
J4/wFOZ8vWbZgvI5VkQdV7YOpv2Ln18gpo2Pf33uOOnrZ6WtWVYcd39A9ZUtRWlLvliqHBn35OQR
rsKYuvjhmem1b95iG1ljTtbEMeOiBz8V61LaGmVXauKOrCqhgKWWa2rav/St5aqJcQmvRHoKa8ZH
c55YW3VXZ6Sf09OmvKcmDpr+urerKNZr0958Zvma3VVbjpRolrz3nJAyjqkLhJRxZNT4G7AUZumK
Q0Mjx0UP9XW15uuyUz9asHRt6fRA5YnJVfzTAQAAAACXrUXvsFsEAAC4XAqF8/qv/lm2nJ2577ef
d4jLkq3L37W3XvNvAwDQdLg4Ow29M0RcllZubn8ZNaJsefm3Kf9eliTQLMlymlgAAAAAAIDKCDgA
AAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAA
AAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAsucsAADAdaBroKpLYGsBAECz
1OK8AK4QAQcAANeFFhLRQgAA0DzxdyCuGF1UAAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAA
AAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAA
ANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2
CDgAAAAAAIDsOQtZ2b51iWha7ug7QfC9rszzM98XjeWn5HTpf/vFRIimpex7AQAAAIB80YIDAAAA
AADIHgEHAAAAAACQPQIOAAAAAAAgezIbg6NsZIemh+8lL4xYAQAAAADXG1pwAAAAAAAA2SPgAAAA
AAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAA
gOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7
BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEH
AAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAA
AAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHvOAgAAXAGL5UzFcsuWLQQAAGhcTk4Xn9yf
PXdOoLmiBQcAAFequNhctuDt7S0AAEDjqvz3b2FhsUBzRcABAMCVOlloKlvwUbUWLWjEAQBAo/Lx
bV2xnF9gFGiuCDgAALhSe7OPli20dHLy8vQUAACgEfmoVBXLf+49LNBcEXAAAHCltqb+WbHcM+Jm
AQAAGkvr1j7tO7YvW846oD+eVyjQXBFwAABwpbbu2HNEn1+23EHd6caeoQIAAFx9rdxa9Y3t39LJ
qeztqv/bLtCMOXVq6y8AAMAVOH/u/OGjebH9yttutA3wd3V1PX7smFQuAADA1eHXtk1M7AB3D4+y
t9o9OR8s+V6gGSPgAACgARzNPdlCiJvDupS9VbXxDeysNhmNFrPl7NmzAgAANBwvb+8bet542x2R
LgpFWUmeoWj6y5+XnLYINGMteofdIgAAQEOY/kT83XeG2xWePl1iKjSeP09rDgAArpSLq8KndWu7
QqOpZNqL/9l3MFegeSPgAACgIY27v9+DDwxowWSxAAA0iiP6/OmvfHHseIFAs0cXFQAAGtIfu3U/
/7KnXbvWHfxVAgAAXDUFhac+X7H5zffXFBUVC4AWHAAAXCWBHdrE9r/pltDO7dr6+Km8BAAAuGLF
Jea8/KJDh/OSUv5I/TXTYj0jgAsIOAAAAAAAgOy1FAAAAAAAADJHwAEAAAAAAGSPgAMAAAAAAMge
AQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8AB
AAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAA
AAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHvOAgAAAE2B
e+Q/335nWNvaqmQuezBhdZaldFnhEzfnrVn9WtuWzZlLJ734kdZaua7/0BmfvxjpKSzpC6ZNXXHE
YG8R6AAAEABJREFUtlJAr1cWPzvIV4ijm59NeD/FYL95ZejQNxZOiPCUFg+vmzVn/sYTFuESOOLZ
z58Ld63tsIQ5Y8kjk9aVHphL6PjZ7z8eXKm+Jf/oEV1WZupP25J/0uaYRINyD4rpGz+oV1Bw56DO
rV2FxZhfYMg/osvQJm/cnJReYLlQT6Huv2Dp5AjXS89hrZ8Gjpj16XPhnpfuz5h/WJd5MCt925rv
dmQZqh6PQ6fL+NOCB2dty7XYl6uiHvl04V0BpcuZXz33xDtZdZ4thTo0buiA2N6hQeq2ntJezSf1
+hO6jK2rv9iQorPW66gqXUQAuDYIOAAAAJo91+CYwcFLtdorSQ+UQf1nzS9LN44nv/FmabrRIBS+
7btIr4h+dz1mPLDx048Xrs4yNMSmFaqgUS8++1jv1pXLPH3bSi91cHjM0FsU415aoxMNy9O3Y1hv
6dV3xD+Op371/pv/1uY2WCLgru4dGnDhjToiTK3Mqu2KKnyiH396xgNhvpULXVsHdJZewVFhPo8n
fKlp4DgJAK4uAg4AAICmwar/6bvVlg5lb5Tq8EG32lpzmA+mVbREsBzMzK9hZXXMgPDPtSkGcXkU
6l5T5kyOsd0rn0pdMG/O6iNVb9uNmWnJGQXV3c5bLZnVHJjuu48Xp55SBnQOCuoSFBwc1tlDeHYZ
NHV2cOd3nn5nx5XmAooOcc9dSDeMB5I3bkvPPG5StA0NCw0KCw5r7yEaTv5PSxZ+d8QsLbn6BAR1
Cb2116CwtsK1bdSDz87If/65FUeq/Sq1nC5TxhFT1Q+UHaIiOpaueUp4eriqbwkN+E6bZa3+mBTu
kY8/O/uBspYyp3S/adIztFl6ERAcKp2BiODWQuGhUNTvqKq9iADQmAg4AAAAmgZrTvK6+cnlb/wH
zYi6ta2nEIb0dQvnOdA0o/0tQ3u3SVt3Oc0uFAG3TJnz9NDO0uKpjM/nzVlxsNrd6X9eufDDgw63
CbAYddrkjdLN/7bSty7+UcNmvTg2wlehvvehSemZr20suJKIw3/QqITS7jn5Py95bvY67YVkJ3HF
amlfqog+CQ8EN1TzBZM+MzX5Qm+RjVuEYnXi47PeeKCLq/CIGtY/dF31DSXqebqkSCssXC39/1Pp
6zYrRgwLc+0SE+azJqv6C6qKGjujLN0wZq6YPe+j5IqTucH2aWj/ccM8TJYGOCoAaEwMMgoAANDM
Hc88Kt3Ltg4fGu6vqP/aqqCEf04dESytacn8dsGL/9ZebiuQ2llzU1e/+MYPetty25gHBgQpxeVT
tIkaFG5rbmLULH5nQ5UjthrSt8yf8UlSQ/dPKWcp0Hy1Mq2stYM6LFTtIhqAS0DYLUG2QTQOJP+0
Q2M7co+gfqGqai+osnPcgwNKO7Mc3zivcrpRzqDdsnDeOi0xBgC5IeAAAABo3swFmo1aoxCeYQNi
gup5s63sPOrFZ8fdauvQod/w/ovv7Gy4ESWqYUjfkJRp24FrWP/YYHdx2RQ+QQGlnVDyj+jyraLR
WfKPpOtLz5Srj9q3IQIOhU9ovy62fEO3U5t5ID3jsFTmGRx+6QAb5ZTBfYaG2ZIPc+bWlT8XXM0r
BgCNioADAACgmbPkp29IPmobanTo4M71aBihaBP37LNPlQ5jkf/Tx8/N25Zzte+VTcdT04+XLrUN
DWp9Gc1NylUML6HwUF7+Vq6ExWIuC1ZcGmT/ioDgmGBbZJObkakzFevSD9oaiPiGRgf5VKnroo4q
7csihO7nbTqaaQBoQgg4AAAAmjtLfmZSqu2ZvzpmQKjKsXVc20Q//ez0wbZxTI2/LXlu9oasxrhV
Ls7PPGG0LSgCwjpcficV0/Gs/FO2hfa9RgzqfCWdXS6TwiPAs7QJibkgtyGakKiCewWVzl+T8fMR
6ToYMjVZttPUOqxfB1WVXas7l6UeJ3UZBeQbAJoSBhkFAADAKe13WzKHjg2WbvhvXampc/xOV/eI
f0yNH9aldJRKzcJ5GxwZr8Gzc2hUjI+5mk+shqxMrd6h+3yT8bi0K+leXunro1SIy5wv1nIifV1G
/q2RvsIjaurbn/f+duk6re7gQW1WI/XX8O89LDbYtmDO2pasq/6L13S6LKYj2vQTl55vn6CY4NIh
RQ5osgpsdfRZqTpLVJgUA/VSK7WGS2p7qMq65wgpWzkl6qlBLiIAXCUEHAAAABCmrB2JGSOCb20d
PvQW/5+21NHZxDdy9LALy56h8UM7J39YdwOOgH4TZver9pNTqW8889xqhyZwsVis5dU8PVzF5cvZ
+NnCiLYvlGY0Ab3vndH7XqnQnJ+ZtvGHdd/tTLtqSYdC1Tlm2IiEf/S1jfFpzlz5wQ81ZUM1nq7M
ZQ8mrM6qfHyqDjFhpU1pMndmlI1dajmu/e2ICOsipDwi2EWTXil3ULj7lvXQMVvz6/8lG+QiAsBV
QsABAAAA6Zb4SOq6DOOtkZ4RA6LU23KyHHgUbz5pdG3tKRRhD0wY99OrH2mLRSOwlN9Buwp32336
Zd9PW04kvfp8xsYBCQ+PGhrWunybvsExD0gvYcz4bv7sZUm6hmmPoH7gjQ0P2BfadvHGsqSsBtiF
snOvsPbS/7foUjMvDPJq1adr9Q92CRAdwsM6KNIPXjxPCsWFYUcsUlokAKAJIeAAAACATW76ltSj
kYPah8UN6pyYlVVHbWPGhzPe10ZNXfBgsKtr8KipdyVPWV17R5XMz5954sODVzrow4XxQc2i2HKl
rQWsuakbXkvdMF/VJvTW8NhBA6KiggNKm4V4hg2bvbiz/5R5y65OamM+mLb4gxW1pxsOny6XoKjQ
0kFDj2szjlecEoNOm5E/LMBXYfv0q4MXW3xYLKbyZYVC4SKdBFEfDXMRAeDqYJBRAAAA2Fj0GYml
Q40GDxoQqqp17lLzgRWz3lmWfkLzxZKV5fO2jph0b2OM1indk5cnHMZTZtEwLIYTmo0b5s94/r6Y
Bx6Y8vG6zNKRKTzDxj3cK7Ah5jjJ/2nJi9NffXb6vBffWLbu58PSYbt2jnzqzWfHhjbEBLHKDqG3
drAtHNWmHqwUx+QfSCv9Iq7B4aEBlXZkuRAMubr4XpsZZADgaiHgAAAAQJli21CjZtvcInG3+tR2
85t/MD3TNpilMGWt+GCDzrbkETH+obighrhjr5XC06csRjHoj5safrwHa07qhvmzPk4uHcnCM6xv
WMDFzxxpMGKurpJJn5mavDMleUfS6tWvPTXtkTfS8ku3nvD44NArzoRsE8QGlV6r9ne9s/6b7WkX
XimLZvUuHUzUMzgqrPLVPKXTl40t6qNu7yEAoAkh4AAAAEC50qFGpVv01lFDQx18vG9IX/3hd7Z2
H6V37AOCrm6jAPeAsA626VCFRZ954ip1lLDotUm/nbQtebYJ8nW/UGqtiC4U1XzHC0Vma13tSqxZ
6z5ZuOG4tOR66+iEQR2u7IS5+If1Utcx2qpHaL8uqordWE7pDh4pPcjW6iuZahcArj+MwQEAAIAL
bEONakqHGr0rRufYHKKWgrR/f7kx4tlB7YVn77GThmqfW33kak2loewQG9HRtmA+Unm8iQZmseSb
pO/e+pIyc4HRWDo/rcK9unyjvOOMyXSq7qOyFCR/sTq996MRnh5R40dE/vR+ikFcJoVPWL9gW+Jj
PrD6nZWpdtOiuLaNfexR6br4BvUKUu7ILd+LVZeakftgsFoIdcQtaqVWy4gaAJoKWnAAAADgIttQ
o/m2kRtiIxxtXGDR71j8762lvTo8oh7+W5z6anVU8e89LKazbcGcte0KpzhRKl1q/HaK1kHq0nTD
eEKXf2EvpgKdoTQ+8O0S4Gv/BZUBXcpGJzU51nHGkrV1xU+2Rhyifa/RV9CIQ+HbJSbY1s3ErNuW
uHFHiq0jTKXXxq2JqWV7CY0Kdq9Yy5S5bV1G6VEG9x3V24eBOAA0GQQcAAAAuMg21OhPti4nvsFt
XR1eK2fjssU/lXbr8I1MeLxPYMPfNLv4R42Y9XRfX9vy8eSvNuuupN2BwifmxXeXL35iVFTV23v3
8AceSbi1NDXI3KHVXwg4LCezMkvDAs/wcQ+E+ldeTRU0+sE+pQd2MjPjhGPtSoo1336XYeso4hFx
79Bwlbg8yqBeoaU7zs3IrO6EFOvSM0uDp7YRvSv1RjEdTPx8s760fNBjD8VWGTlFFdpnyrNDQ+m+
AkBu6KICAADQRCjVQeHqsmEjFZ5hrcvuwRUBwVExLmUDQ1hMR7TpdQ5dUazduCPz3o7Boj4sJxI/
XRkb8WiEp/DtN/axQdoX19nf6nt2Do2K8al+iApLgTb9oOGSFRSe6tCYmDZmoXANCIodNiAmuKzP
iEX37Wcf/VRwxf1TXALCBjy1cEDCwQxt5sGsjAM6k0Kl7hx2a6+YsNIdmQ+s+WLrxdlVbSOwbsgY
OiHMVajv/efnEZrkVI32oDUg7JbI3pHBpSmDOXPzmt8cPTBT1rY1qSPC+rUWnfuO7rdas/pE/b+R
e1C/0PJgJf1ItZfVkKnRGfv6egp1RC+1MquiN4ohddmbX3V544Fg1/Z9Zy0Ljf9u3ZrUAxZF26Cw
0NCw0AjpVB/9IfXTajZYz4sIAI2KgAMAAKBpcA8dP3XesLZ2pb69x87ufeFN5rIHE1Zn1XULasrc
kpQxLDisfs0wLFmbP/qiz/uPSwlA65jHx8ZkvG/XiySg34TZ/WpY2aiZkzAnUXdJmXrYo7OHXVrN
fDj5g/ffXJ115XfRRmP5KBuencOipNdgu89Ppn7w/uLU4spFJu2GOfO6vPPigADbWuFDpVflj/PT
Fs5eqXF8NA1Lga0dSr971cIj6t7BoRu/1NS3TYqyQ0xY6eU2HtRkVj9giiX/YKreEuGpEOqwcLWL
VlvRIKU47YN5L4qnZzwQ5itahw0bG3bpqTabTlU7a0x9LyIANCa6qAAAAOBSpuPJ32mNor6s2m8/
W1k2uINv30n/CPdvwI4q+YfTNyx7dty051Y0QLohhQspr04ZNvbVf32blnH01CXtEYzHM3/6bs4k
aUcHqwQO1px17z849tU3P/8h+bcDeqN0HBbj0QPpP21esWDew2PfXJNVv2FBTBlbVv9WGkwEDxjd
r019z5ZS3Su0s23BrNNq82vYtem4NqO0Z41r56iwtpfsQjoJ77x036gX3/x8c3rmceOFs2A8mLFu
wasPTqp/4AIA11qL3mG3CAAAAAAAADmjBQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAA
AIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAg
ewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4B
BwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEA
AAAAADSFIMEAAAVpSURBVGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgA
AAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAA
AP/Pjh2QAAAAAAj6/7odgc4QYE9wAAAAAHuCAwAAANgTHAAAAMCe4AAAAAD2BAcAAACwJzgAAACA
PcEBAAAA7AkOAAAAYE9wAAAAAHuCAwAAANgTHAAAAMCe4AAAAAD2BAcAAACwJzgAAACAPcEBAAAA
7AkOAAAAYE9wAAAAAHuCAwAAANgTHAAAAMCe4AAAAAD2BAcAAACwJzgAAACAPcEBAAAA7AkOAAAA
YE9wAAAAAHuCAwAAANgTHAAAAMCe4AAAAAD2BAcAAACwJzgAAACAPcEBAAAA7AkOAAAAYE9wAAAA
AHuCAwAAANgTHAAAAMCe4AAAAAD2BAcAAACwJzgAAACAPcEBAAAA7AkOAAAAYE9wAAAAAHuCAwAA
ANgTHAAAAMCe4AAAAAD2BAcAAACwJzgAAACAPcEBAAAA7AkOAAAAYE9wAAAAAHuCAwAAANgTHAAA
AMCe4AAAAAD2BAcAAACwJzgAAACAPcEBAAAA7AkOAAAAYE9wAAAAAHuCAwAAANgTHAAAAMCe4AAA
AAD2BAcAAACwJzgAAACAPcEBAAAA7AkOAAAAYE9wAAAAAHuCAwAAANgTHAAAAMCe4AAAAAD2BAcA
AACwJzgAAACAPcEBAAAA7AkOAAAAYE9wAAAAAHuCAwAAANgTHAAAAMCe4AAAAAD2BAcAAACwJzgA
AACAPcEBAAAA7AkOAAAAYE9wAAAAAHuCAwAAANgTHAAAAMCe4AAAAAD2BAcAAACwJzgAAACAPcEB
AAAA7AkOAAAAYE9wAAAAAHuCAwAAANgTHAAAAMCe4AAAAAD2BAcAAACwJzgAAACAPcEBAAAA7AkO
AAAAYE9wAAAAAHuCAwAAANgTHAAAAMCe4AAAAAD2BAcAAACwJzgAAACAPcEBAAAA7AkOAAAAYE9w
AAAAAHuCAwAAANgTHAAAAMCe4AAAAAD2BAcAAACwJzgAAACAPcEBAAAA7AkOAAAAYE9wAAAAAHuC
AwAAANgTHAAAAMCe4AAAAAD2BAcAAACwJzgAAACAPcEBAAAA7AkOAAAAYE9wAAAAAHuCAwAAANgT
HAAAAMCe4AAAAAD2BAcAAACwJzgAAACAPcEBAAAA7AkOAAAAYE9wAAAAAHuCAwAAANgTHAAAAMCe
4AAAAAD2BAcAAACwJzgAAACAPcEBAAAA7AkOAAAAYE9wAAAAAHuCAwAAANgTHAAAAMCe4AAAAAD2
BAcAAACwJzgAAACAPcEBAAAA7AkOAAAAYE9wAAAAAHuCAwAAANgTHAAAAMCe4AAAAAD2BAcAAACw
JzgAAACAPcEBAAAA7AkOAAAAYE9wAAAAAHuCAwAAANgTHAAAAMCe4AAAAAD2BAcAAACwJzgAAACA
PcEBAAAA7AkOAAAAYE9wAAAAAHuCAwAAANgTHAAAAMCe4AAAAAD2BAcAAACwJzgAAACAPcEBAAAA
7AkOAAAAYE9wAAAAAHuCAwAAANgTHAAAAMCe4AAAAAD2BAcAAACwJzgAAACAPcEBAAAA7AkOAAAA
YE9wAAAAAHuCAwAAANgTHAAAAMCe4AAAAAD2BAcAAACwJzgAAACAPcEBAAAA7AkOAAAAYE9wAAAA
AHuCAwAAANgTHAAAAMCe4AAAAAD2BAcAAACwJzgAAACAPcEBAAAA7AkOAAAAYE9wAAAAAHuCAwAA
ANgTHAAAAMCe4AAAAAD2BAcAAACwJzgAAACAvQAAAP//MIQsGgAAAAZJREFUAwAZDwNVoAPC/gAA
AABJRU5ErkJggg==
```

## File: `reference/390x844-demo.png`
SHA-256: `beec1abd59ac8f7c01bc0dd4f26c4ae71082c51698f61f78ca86012d5907302d`

```base64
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
AElFTkSuQmCC
```

## File: `reference/README.md`
SHA-256: `b1b4cbdfd75465ca68dfcd49b7e18ea5c8d45c68ab6414e9dfe147257e89f268`

```markdown
# Set by Hand — screenshot references

Headless Chromium 159.0.8154.6 on Linux; device scale 1, en-US, light color scheme.

- `1440x900-hero.png`: desktop opening.
- `1440x900-scene.png`: desktop plate 03 at 62% progress.
- `390x844-demo.png`: mobile activity with its second comparison selected.
```
