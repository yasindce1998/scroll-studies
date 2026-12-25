# The Shape of Heat — Website rebuild prompt

**Scroll / Studies · Vol. 09.02 · Craft & Materials**

Rebuild this finished editorial site in an empty directory. A glassblower manages heat so a soft form can change without collapsing.

## Scroll direction

Desktop: a pinned four-plate scene begins at the top of the scroll rail. Each quarter introduces a new plate; the final portion of each interval crossfades to its successor. Scrolling upward reverses the sequence. At widths below 960 px, heights below 680 px, or with reduced motion, the same illustrated steps open in normal document flow. The interactive activity works in both layouts.

1. **Gather glass** — The hot glass is collected on the end of a blowpipe in a studio furnace.
2. **Return to heat** — Working time is short because the surface cools. Reheating restores workability.
3. **Shape between reheats** — Rotation, gravity, and pressure change the form. The shell stiffens as it cools.
4. **Anneal slowly** — After shaping, a controlled cooling schedule reduces internal stresses.

## Interactive activity: Compare the material

Inspect three states of the same object. The controls expose Gather, Reheated, Annealed. Keep the accompanying text readout in sync with the illustration.

## Rebuild and verify

1. Use `python3 tools/rebuild.py stories/craft-materials/the-shape-of-heat/website-prompt.md ./rebuilds/the-shape-of-heat` from the collection root, or create the files from the fenced blocks below. Copy the text exactly; decode `base64` blocks into raw bytes. Every block carries a SHA-256. No runtime asset download is required.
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
SHA-256: `c492f8e6374e5a4bb5ed70d7e6a7c58f91d1e485d680009f8b3908de73153195`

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
  --paper: #302733;
  --ink: #fae7df;
  --accent: #febd96;
  --wash: #473740;
  --mat: #2c2633;
  --light: #ffe8d5;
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
SHA-256: `ed1014093f37e70af2ef9be7199bd936b8c1b4811206cd12db445817e71cc894`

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
  "title": "The Shape of Heat",
  "deck": "A glassblower manages heat so a soft form can change without collapsing.",
  "layout": "poster",
  "visual": "A vessel between heat and time",
  "cover": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#2c2633\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"1\"><rect x=\"20\" y=\"53\" width=\"244\" height=\"341\" rx=\"7\" fill=\"#4b3336\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M41 314V171Q41 105 140 105Q242 105 242 171V314Z\" fill=\"#842f31\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M80 285V178Q80 136 142 136Q206 136 206 178V285Z\" fill=\"#dd683e\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M71 231L395 231\" fill=\"none\" stroke=\"#9b8182\" stroke-width=\"10\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><ellipse cx=\"395\" cy=\"232\" rx=\"116\" ry=\"77\" fill=\"#e6ad85\" stroke=\"#f9e0be\" stroke-width=\"3\"/><ellipse cx=\"412\" cy=\"220\" rx=\"66.11999999999999\" ry=\"43.88999999999999\" fill=\"none\" stroke=\"#ffe0ad\" stroke-width=\"3\"/><text x=\"675\" y=\"390\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"21\" text-anchor=\"end\">SHAPE</text></g>",
  "frames": [
    {
      "title": "Gather glass",
      "note": "The hot glass is collected on the end of a blowpipe in a studio furnace.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#2c2633\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"1\"><rect x=\"20\" y=\"53\" width=\"244\" height=\"341\" rx=\"7\" fill=\"#4b3336\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M41 314V171Q41 105 140 105Q242 105 242 171V314Z\" fill=\"#842f31\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M80 285V178Q80 136 142 136Q206 136 206 178V285Z\" fill=\"#dd683e\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M71 231L331 231\" fill=\"none\" stroke=\"#9b8182\" stroke-width=\"10\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><ellipse cx=\"331\" cy=\"231\" rx=\"37\" ry=\"51\" fill=\"#ffa756\" stroke=\"#f9e0be\" stroke-width=\"3\"/><ellipse cx=\"348\" cy=\"219\" rx=\"21.09\" ry=\"29.069999999999997\" fill=\"none\" stroke=\"#ffe0ad\" stroke-width=\"3\"/><text x=\"675\" y=\"390\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"21\" text-anchor=\"end\">GATHER</text></g>"
    },
    {
      "title": "Return to heat",
      "note": "Working time is short because the surface cools. Reheating restores workability.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#2c2633\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"1\"><rect x=\"20\" y=\"53\" width=\"244\" height=\"341\" rx=\"7\" fill=\"#4b3336\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M41 314V171Q41 105 140 105Q242 105 242 171V314Z\" fill=\"#842f31\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M80 285V178Q80 136 142 136Q206 136 206 178V285Z\" fill=\"#dd683e\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M71 231L350 231\" fill=\"none\" stroke=\"#9b8182\" stroke-width=\"10\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><ellipse cx=\"350\" cy=\"229\" rx=\"74\" ry=\"64\" fill=\"#ffa85d\" stroke=\"#f9e0be\" stroke-width=\"3\"/><ellipse cx=\"367\" cy=\"217\" rx=\"42.18\" ry=\"36.48\" fill=\"none\" stroke=\"#ffe0ad\" stroke-width=\"3\"/><text x=\"675\" y=\"390\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"21\" text-anchor=\"end\">REHEAT</text></g>"
    },
    {
      "title": "Shape between reheats",
      "note": "Rotation, gravity, and pressure change the form. The shell stiffens as it cools.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#2c2633\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"1\"><rect x=\"20\" y=\"53\" width=\"244\" height=\"341\" rx=\"7\" fill=\"#4b3336\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M41 314V171Q41 105 140 105Q242 105 242 171V314Z\" fill=\"#842f31\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M80 285V178Q80 136 142 136Q206 136 206 178V285Z\" fill=\"#dd683e\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M71 231L395 231\" fill=\"none\" stroke=\"#9b8182\" stroke-width=\"10\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><ellipse cx=\"395\" cy=\"232\" rx=\"116\" ry=\"77\" fill=\"#e6ad85\" stroke=\"#f9e0be\" stroke-width=\"3\"/><ellipse cx=\"412\" cy=\"220\" rx=\"66.11999999999999\" ry=\"43.88999999999999\" fill=\"none\" stroke=\"#ffe0ad\" stroke-width=\"3\"/><text x=\"675\" y=\"390\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"21\" text-anchor=\"end\">SHAPE</text></g>"
    },
    {
      "title": "Anneal slowly",
      "note": "After shaping, a controlled cooling schedule reduces internal stresses.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#2c2633\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"1\"><rect x=\"20\" y=\"53\" width=\"244\" height=\"341\" rx=\"7\" fill=\"#4b3336\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M41 314V171Q41 105 140 105Q242 105 242 171V314Z\" fill=\"#842f31\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M80 285V178Q80 136 142 136Q206 136 206 178V285Z\" fill=\"#dd683e\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M71 231L416 231\" fill=\"none\" stroke=\"#9b8182\" stroke-width=\"10\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><ellipse cx=\"416\" cy=\"233\" rx=\"128\" ry=\"75\" fill=\"#83b9b1\" stroke=\"#f9e0be\" stroke-width=\"3\"/><ellipse cx=\"433\" cy=\"221\" rx=\"72.96\" ry=\"42.74999999999999\" fill=\"none\" stroke=\"#ffe0ad\" stroke-width=\"3\"/><text x=\"675\" y=\"390\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"21\" text-anchor=\"end\">ANNEAL</text></g>"
    }
  ],
  "demoTitle": "Compare the material",
  "demoIntro": "Inspect three states of the same object.",
  "control": "Glass state",
  "options": [
    {
      "title": "Gather",
      "note": "A compact, hot mass on the pipe.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#2c2633\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"1\"><rect x=\"20\" y=\"53\" width=\"244\" height=\"341\" rx=\"7\" fill=\"#4b3336\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M41 314V171Q41 105 140 105Q242 105 242 171V314Z\" fill=\"#842f31\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M80 285V178Q80 136 142 136Q206 136 206 178V285Z\" fill=\"#dd683e\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M71 231L331 231\" fill=\"none\" stroke=\"#9b8182\" stroke-width=\"10\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><ellipse cx=\"331\" cy=\"231\" rx=\"37\" ry=\"51\" fill=\"#ffa756\" stroke=\"#f9e0be\" stroke-width=\"3\"/><ellipse cx=\"348\" cy=\"219\" rx=\"21.09\" ry=\"29.069999999999997\" fill=\"none\" stroke=\"#ffe0ad\" stroke-width=\"3\"/><text x=\"675\" y=\"390\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"21\" text-anchor=\"end\">GATHER</text></g>"
    },
    {
      "title": "Reheated",
      "note": "The soft form spreads; rotation helps retain symmetry.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#2c2633\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"1\"><rect x=\"20\" y=\"53\" width=\"244\" height=\"341\" rx=\"7\" fill=\"#4b3336\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M41 314V171Q41 105 140 105Q242 105 242 171V314Z\" fill=\"#842f31\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M80 285V178Q80 136 142 136Q206 136 206 178V285Z\" fill=\"#dd683e\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M71 231L350 231\" fill=\"none\" stroke=\"#9b8182\" stroke-width=\"10\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><ellipse cx=\"350\" cy=\"229\" rx=\"74\" ry=\"64\" fill=\"#ffa85d\" stroke=\"#f9e0be\" stroke-width=\"3\"/><ellipse cx=\"367\" cy=\"217\" rx=\"42.18\" ry=\"36.48\" fill=\"none\" stroke=\"#ffe0ad\" stroke-width=\"3\"/><text x=\"675\" y=\"390\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"21\" text-anchor=\"end\">REHEAT</text></g>"
    },
    {
      "title": "Annealed",
      "note": "The already shaped vessel cools under controlled conditions.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#2c2633\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"1\"><rect x=\"20\" y=\"53\" width=\"244\" height=\"341\" rx=\"7\" fill=\"#4b3336\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M41 314V171Q41 105 140 105Q242 105 242 171V314Z\" fill=\"#842f31\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M80 285V178Q80 136 142 136Q206 136 206 178V285Z\" fill=\"#dd683e\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M71 231L416 231\" fill=\"none\" stroke=\"#9b8182\" stroke-width=\"10\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><ellipse cx=\"416\" cy=\"233\" rx=\"128\" ry=\"75\" fill=\"#83b9b1\" stroke=\"#f9e0be\" stroke-width=\"3\"/><ellipse cx=\"433\" cy=\"221\" rx=\"72.96\" ry=\"42.74999999999999\" fill=\"none\" stroke=\"#ffe0ad\" stroke-width=\"3\"/><text x=\"675\" y=\"390\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"21\" text-anchor=\"end\">ANNEAL</text></g>"
    }
  ],
  "sources": [],
  "method": "Studio process overview; no operating temperatures or equipment settings.",
  "audio": null,
  "table": null,
  "lab": null,
  "category": "Craft & Materials",
  "volume": "09",
  "issue": "02"
};
```

## File: `tests/behavior.json`
SHA-256: `70747712960ce11c5e35488ff165d600f6f60eff0521b65e6f583521f277acc8`

```json
{
  "frames": [
    "Gather glass",
    "Return to heat",
    "Shape between reheats",
    "Anneal slowly"
  ],
  "options": [
    "Gather",
    "Reheated",
    "Annealed"
  ]
}
```

## File: `index.html`
SHA-256: `5d6c1b380b7b90c8544160b7521f55f9b09d664236bcc6f72b15ee3ab7bea7de`

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#302733" />
  <meta name="description" content="A glassblower manages heat so a soft form can change without collapsing." />
  <title>The Shape of Heat — Scroll / Studies</title>
</head>
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>
</html>
```

## File: `package.json`
SHA-256: `29cd436081b02fe59c7cbf59ca42a59b3e868f955dddc2d6cec09d86fbfd8df0`

```json
{
  "name": "scroll-studies-the-shape-of-heat",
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
SHA-256: `346f5c096ec663aadb05d2615f31c6de9534bbdd38e4964deb8a7162c4c72abc`

```json
{
  "name": "scroll-studies-the-shape-of-heat",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "scroll-studies-the-shape-of-heat",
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
SHA-256: `9ffe15f1d484e14251d6d03da0b254b1c7439df332dd76d46b51d36ef63312ec`

```base64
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
qWb6YgDAQRFwAAAAAJOl+50iFH9DXQtXcXVJQIjecG/sqJ8oPUGs6P6fz137H6931nDWvv+a+69f
UbW8sc7f/FJIAADejGliAQAAgElyLv7ANffcdvF5DeOzwzqLV57zb9efXyfE8I4tu/qO9omKF61K
TRDb27xh18ShKPGOl7a8GktNFnvCESeLBYDZih4cADLPSArLshRFEYDMEqZlf5n5IgOzlL9g8ZqL
bllzUay3uyMoAlVlYxOjdGz8wY+eaj3aKUucdac3VKcykc07DsxEjI7ml1rFiYsOO1nsIVRf+Nl7
TnnDjLDx9v+949q7GO0CIKcQcADIPMs+zjItXeO8EHKLp9INvsbA7BR/6a4fXBM6/91nrjjhhLK6
EiGC3a8+27z5qSf++OCLO45+RMnYBLHGjqdae9+QYYTaN77U/tFF1YtPX5iaLFYcC1dZXd0btwVq
xzubAECOUFYsWikAZE5JWUnXvl6RGyzruC9e+xyixKMJQGZdkWQsKQAAx2ASBw/ZpqK8pLc7Vw7q
ADlRgwNAVggnRChuCkBawzGTdAMAACCDGKICIFv0Ra2EaebrCp38IRfTsgZj1rBh8tUFAADIIAIO
AFlkyLBGEpbfqeia4qIkB7KbnWsYSWEkrWDcSlhU3wAAAMgwAg4A2cUwRX/MGi08CgAAAABHixoc
AAAAAABAegQcAAAAAABAegQcAAAAAABAegQcAAAAAABAegQcAAAAAABAegQcAAAAAABAegQcAAAA
AABAegQcAAAAAABAegQcAAAAAABAegQcAAAAAABAegQcAAAAAABAegQcAAAAAABAegQcAAAAAABA
egQcAAAAAABAegQcAAAAAABAegQcAAAAAABAegQcAAAAAABAegQcAAAAAABAegQcAAAAAABAegQc
AAAAAABAegQcAAAAAABAegQcAAAAAABAegQcAAAAAABAegQcAAAAAABAegQcAAAAAABAegQcAAAA
AABAegQcAAAAAABAegQcAAAAAABAegQcAAAAAABAegQcAAAAAABAegQcAAAAAABAegQcAAAAAABA
egQcAAAAAABAegQcAAAAAABAegQcAAAAAABAegQcAAAAAABAegQcAAAAAABAegQcAAAAAABAegQc
AAAAAABAegQcAAAAAABAegQcAAAAAABAegQcAAAAAABAegQcAAAAAABAegQcAAAAAABAeg4BINMq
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
gg==
```

## File: `reference/1440x900-scene.png`
SHA-256: `a64f6457dd665087a5b99ba5db3d4731d8a4eb76fbb0cd5f2b68dcf918db86aa`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdB3wUZf7H8Wd3syWb
Te89gdA7SBNQiiLYEAv23tupZ7nz1LN3/atn17O3EysqgiiIgPTee0iAJKT37bv/CRuWzabHlJ3N
5/0a48yzM8k2kp3vPM/vCRjYe4QAAAAAAACQM6UAAAAAAACQOQIOAAAAAAAgewQcAAAAAABA9gg4
AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAA
AAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAA
AMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACy
R8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFw
AAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAA
AAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAA
AJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABk
j4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPg
AAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAA
AAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAA
ACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADI
HgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfA
AQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAACAAAAMgdAQcAAAAAAJA9Ag4A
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
AABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAA
kD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSP
gAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AA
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
hGlnXnvB6Jp3kbk0c/vOZfO+e3N+boVQJ4waf/Olp03uLz3JVYV79i1bvei9D9YfsKgHX3L/+1eL
N26Wnk9Xzxf9uLsff2t89oM3vzInz333Fokpk8f1ig7JWnTTHR/+WRnV6B1o6P0w6epL75KeqMig
mp03rp/z2Xc1b2wXQ8oFd595ufStNNWebzNNyqDLLpg8eWjPvjUPpOrw3i2zP/js02PdKJp9i0YO
nfrv28+Unk9z1o5Fc376M/XSJybnPn5tzSOqvUstuP+a/lM/e+WyvtJH00sfXn6p1GDZ9NZj1/xQ
+xInjj/jrgsmjxsQba7/6k+79B9XDx8cf/Qf8obfn33xO3oVAUC3UlRS+dLbP7376W9nTBk+c/ro
Xj09RlUrlZrwKGmxm83m4gJz4RGHhT6CvkKhUmkjo3RRsarAoPq3Hiks/fGXNd/9vDqvoFQAQHuT
e8AhNAa9RlgKswsrjv5dSxh/6VtPTQ7es3L2fzZnRvabMW3Cv58PFXe88tXe3E9e/SDq7qvHWZY+
+8FK6SzKUpydY1EnxKUmGMrWzJ/9Sa46fdiI8ePPfOJhUXjv7LXFDe4vgj1/tiHlmofvv2tY9Zp5
X763zZo+evKsS+94y/DC1S/urO1Loo2efumERZ99eOn/s3cv0FWWB77wXy7ZsSEhFqJDwkyEAUuK
JaLcPBJmSlyj5AyfyLcks9YEZ4mMg9ql4AHrsYq2qHUUHUHXeBkH8ZuSrlVwLQ2HHmJ7DNMh8Rhu
hXCIoYYTyAwJo0lKSIjuvQW+vcNFQG7i9bW/33q782a/l/28l0qe/37e57m/OWPs1AfvLHmks/nj
pWc6qsyJc+ctLMqsW7vq8er3sy676vb7cgdmRBqOW6PvFdfenl696P7/XtWZltHZHovk5uRmxho3
LVm9qiN7aMHYK2+4a3bfzgX3lLd0NG5dXT/1joKrhpXu2HC4/tkvt2hsTlC/rKr+hBpj07rlD69I
e2Radk3pKz/b1hXEuhpqG/uubpwyY0LR8Mrtm7ur05Gs8UUjspq3Ll/XcrY/JVIyTnt6jx3FxOmx
Nc/f/8r6zuziO2+ded/Nu29fvCJZj00ZNOnWF+ZdFdm2dknpOy3Z+VPuvCNZkd52+k9LnO3bCipL
Xyq5vzF15NT5c6c/f1/8lvvXHM1lInmTpqaue+2BmU/uTs+MNWdOeejBRyakNVSveXrpruCyCTdN
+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
ldzUL+XwpyVDitr9j4y8Kn/A1qpgyA0jL2rZvLxqz7nVz2Pt61dvaioomDI2q6oye0rBJdHapavr
z2Hbs5/eWDQWjx63RXI+0l3mSFpq4lI2d328NNbVeuaxgKNd+467FolLE4tFIukff1ZH59GWBYev
Xeold7+w5O4T97E7PfG58e0rn7s9NnXOjIl3/6jw7rlN6yvWLi9bU17b1VH7y9n3dM2ZNbX4rjnF
d+1vqK5eXvZGWWXzOX0fET3uVjlLAU68VY/cae0dnfHT7fn4WyWWvM2C7tssJf/GO564LbdpbXXZ
m7u272nfF8kunvVXecff3qe7RRMfGolE97Qfd/7jHW3nVf7TSlz9465vED969VMi/RI76TNm3j9s
nHfiFu+mpQYAkNTQ+N7Cfyxb9E+rrv3zy28oGnfliD89YXGPHikZfRNT8MeXHIh+GG9vi+39fSLy
8ADLZ9Q7rU8k89spF367d1r66dbZ2fje6+XVZW9s2NfRFQB8ucI/isq7s1+eN3XO9Vtv/3ljd30p
MrBf2scZQiRtYL/E19FdHadsvjEgb8rIC3eXP/fDp+oO11H7F4wKzrEKFeuOTtIzk193B0cqfhn9
MjNS4y3Nn7ErxHiyKp6anXFcRTQ1PS1R4Tz9JmmDr7kyL/bOgsdeWnH4K/FI9sBpx9VjYy3rV29t
+fGIG4ZnNUQmjO6/t+rNupZz/ia8tXbt6/UFdxSNGx0MLcjeu2Fp97MtZ/NZTu/hqm/f/inH1Za7
z8AZPjc1rW/6cYecnhaJxGInhgJHqtOH6+rRXcuffa3yxFYYHY2Hn93oqikvvaW8NNIvt7BwwpRp
UxcOv6hj9itVbUHr5jXzb18zP5I5unDclKLJ9z40JGv2gkW1QXdSk3L88z5nulxnL8CJK3ffaRnH
3WnnJJI1+pohqe/+6uHHlh/pc3TAuOJIcPaE7fCHJgK1fpkfX65EqNEv5XzK/6nFY23tHcH+uhWv
LPntCX8YxTqbmzTfAOA48fiBX/6vTYlpwMXf/vP/MvzPrvruVaOGnbROr9QLel2cc8HFOYcOHoi3
743tbYt37DsY9y/KuerRq1fv9IzUb/dP6Xthz5TT/h1Ru/3f16575zdv1RrzFfgKhX4Ule0Vr5VN
ue+maZPHVz5X3ta8fU9w+cir8vttPdx7QkbuiPG5kX2b63cnK3jxZJOHSMpxVex4NJZw7HvpzPwJ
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
```

## File: `reference/390x844-demo.png`
SHA-256: `61723c1a733408db16def80a0b731364618d164630d60e1645ea1428b41f339e`

```base64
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
ezNb8PbBo9ve9bqn2+phNYMR5DGzkhjjvQJe8u8vNCvT2itwdsA0G5rfEQNfyF08nOtijJ226JU5
9qjoyL6tn36xN1OspEOuHk1UcvHFGnHdvQWSfAwKHJZwA+4FIzbXiKxLPXkqtwZWt7s3lGX/+ceH
CLhnScK9ns+iZ8rTD9fYzvGfbMNkKKSlad8kJhVogmXrc6eoI9jxLFlEW0vNhSLhmeQjVAhWa/+o
z9+2FB4pIKYLPOxNCPLqxeLU3XsyOkMvU4Gk3wh7ydXWlInIFnH+sX27T/3VFdETb/3bK3M8bMcz
GaRUXFp2Jvmg0PSNzWunmyA0bnXC/tV4p5aCmA+/KugWOtV6dtTnK6hQ4C9+tPtF6ofGH9f/c1+N
NsnxXv+zdK6fh9M4svsldF5gne2c6fgCVaV7Nmz8uZnp6rv8b0Ee9uNYhKqlrvTHbxJPFneGcqRi
ui5f5OFExRptu1x2Zu+eEwW6g9zrLJ8LE1fpuhClxfQFQTNdJznZW6pPeqHo5+8T0y7KVX1cV9l1
xDDzWhK+VDDZxpRBRTc8+/3ufxXWaAqRaTF90SuhXpMnYk1RNl4sKz196kRa2XUdeVRHMw6f60FF
ysTVVJC695uMMjliuoZ+HhOkjmAYtvP7MEReOLA+9odu0dV15ipRW4UmHnMDXprr4cZlXK7MSfwq
6WxXRN9Blx5jrKt/kDb0I3m1TnS+KPPEYXVUZLarb9hsLzdXWxtTfHVX6ioLkr85cVaTiLZCv9+W
xpiDq9veqKVGePJf3/9UN27monlzcIEw2y4WnNj9VVZn/Nj+m+JdqLtOr0znUQ1DUXfh7JHExByJ
sscOPu+8HTANp6ZqLEpL3H2kUqpuN7jjtnPVpKIvNnxZoK6FfupOs3VR2FJ8x5kaUVvLhKd/OFFq
v0J3M3ik0HOwsUNDY/S4Z2fMdNaryf7lnOQmIkw9Zvk942Bjo/z96N59e0+VjnLyCw20v1Jwrrr1
NpMXuG5jmPO139NS0lN+zhHWXDUce7tOVI/vorH23gHP2zs+O/5y5r5tO/59WmwydW5IkP1V4a+1
8tu4Ebi+s2HtAgdVdV5qctrvcuakF4JedFaWaiK4arc6tVfmpR8/lVemZFjaj79RXnDuT/E1rou7
Wf2Pu75Lzsz5JVtYWae4cbsr6zda6xqR7VSnMRU/7Nv74y+/ZBYILzS1IvUl2E6a6mRc99vpn35r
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
```

## File: `reference/README.md`
SHA-256: `a3bb77edf24cb136c234d72302446a597760fb1cc2cc104efc377987145dfb36`

```markdown
# The Shape of Heat — screenshot references

Headless Chromium 159.0.8154.6 on Linux; device scale 1, en-US, light color scheme.

- `1440x900-hero.png`: desktop opening.
- `1440x900-scene.png`: desktop plate 03 at 62% progress.
- `390x844-demo.png`: mobile activity with its second comparison selected.
```
