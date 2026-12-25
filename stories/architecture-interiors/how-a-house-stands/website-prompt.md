# How a House Stands — Website rebuild prompt

**Scroll / Studies · Vol. 02.02 · Architecture & Interiors**

Rebuild this finished editorial site in an empty directory. Raise a small timber frame, then follow the weight of its roof to the ground.

## Scroll direction

Desktop: a pinned four-plate scene begins at the top of the scroll rail. Each quarter introduces a new plate; the final portion of each interval crossfades to its successor. Scrolling upward reverses the sequence. At widths below 960 px, heights below 680 px, or with reduced motion, the same illustrated steps open in normal document flow. The interactive activity works in both layouts.

1. **Foundation** — Foundations transfer load to the ground. Their design depends on soil and site conditions.
2. **Walls and studs** — The wall framing carries gravity loads where its top plates support the roof structure.
3. **Roof framing** — The roof sends its weight to bearing walls. Openings require framing that can span the gap.
4. **Trace the force** — The dashed lines follow a simplified gravity load path. Wind and earthquake loads require their own paths.

## Motion layer

Lines drawn without a fill draw themselves. On load, the cover's strokes draw in over about 1.4 seconds, staggered. In the pinned scene, each plate's strokes draw as you scroll through the first half of its quarter and stay drawn, and each plate settles in from a 3.5% zoom. Scrolling upward undraws them in reverse. With reduced motion, below 960 px or below 680 px height, the strokes are simply drawn, with no zoom and no animation. Dashed lines are left alone. All of it lives in `src/motion.ts` and `src/motion.css`, loaded by a second script tag in `index.html`.

## Interactive activity: Read the cutaway

Choose which part of the build to inspect. The controls expose Ground, Timber frame, Gravity path. Keep the accompanying text readout in sync with the illustration.

## Rebuild and verify

1. Use `python3 tools/rebuild.py stories/architecture-interiors/how-a-house-stands/website-prompt.md ./rebuilds/how-a-house-stands` from the collection root, or create the files from the fenced blocks below. Copy the text exactly; decode `base64` blocks into raw bytes. Every block carries a SHA-256. No runtime asset download is required.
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
SHA-256: `e5ad3d12d58d3db7c7fff3f938f811233f5ce6973345cb7a1556210393a322b4`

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
  --paper: #242e27;
  --ink: #faf0d8;
  --accent: #f4c27a;
  --wash: #384539;
  --mat: #23332d;
  --light: #fff1cf;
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
SHA-256: `f2750e07d8c096728afd6b05a0894ec7021bcd18d4957820252736a04c1e8f8c`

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
  "title": "How a House Stands",
  "deck": "Raise a small timber frame, then follow the weight of its roof to the ground.",
  "layout": "feature",
  "visual": "From roof to soil",
  "cover": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#23332d\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M60 28L60 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M92 28L92 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M124 28L124 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M156 28L156 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M188 28L188 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 28L220 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M252 28L252 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M284 28L284 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M316 28L316 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M348 28L348 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 28L380 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M412 28L412 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M444 28L444 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M476 28L476 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M508 28L508 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 28L540 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M604 28L604 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M636 28L636 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M668 28L668 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 60L692 60\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 92L692 92\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 124L692 124\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 156L692 156\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 188L692 188\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 220L692 220\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 252L692 252\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 284L692 284\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 316L692 316\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 348L692 348\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 380L692 380\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 412L692 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M62 358L516 358L665 312L209 312Z\" fill=\"#546358\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M105 343L496 343L603 306L212 306Z\" fill=\"#adaf81\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"105\" y=\"343\" width=\"391\" height=\"30\" rx=\"0\" fill=\"#647067\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M120 340L120 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M172 340L172 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M224 340L224 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M276 340L276 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M328 340L328 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 340L380 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M432 340L432 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M484 340L484 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M105 346L497 172H117L305 68L497 172L595 125L407 21L305 68\" fill=\"none\" stroke=\"#e4b879\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M117 172L497 172\" fill=\"none\" stroke=\"#f0c787\" stroke-width=\"10\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M305 68L497 172V341M305 68L117 172V341\" fill=\"none\" stroke=\"#ff7459\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"15 9\"/><path d=\"M104 324L117 341L130 324M484 324L497 341L510 324\" fill=\"none\" stroke=\"#ff7459\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"50\" y=\"416\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">SCHEMATIC SECTION / GRAVITY LOAD PATH</text></g>",
  "frames": [
    {
      "title": "Foundation",
      "note": "Foundations transfer load to the ground. Their design depends on soil and site conditions.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#23332d\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M60 28L60 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M92 28L92 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M124 28L124 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M156 28L156 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M188 28L188 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 28L220 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M252 28L252 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M284 28L284 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M316 28L316 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M348 28L348 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 28L380 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M412 28L412 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M444 28L444 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M476 28L476 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M508 28L508 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 28L540 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M604 28L604 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M636 28L636 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M668 28L668 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 60L692 60\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 92L692 92\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 124L692 124\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 156L692 156\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 188L692 188\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 220L692 220\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 252L692 252\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 284L692 284\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 316L692 316\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 348L692 348\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 380L692 380\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 412L692 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M62 358L516 358L665 312L209 312Z\" fill=\"#546358\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M105 343L496 343L603 306L212 306Z\" fill=\"#adaf81\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"105\" y=\"343\" width=\"391\" height=\"30\" rx=\"0\" fill=\"#647067\" stroke=\"none\" stroke-width=\"1\"/><text x=\"50\" y=\"416\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">SCHEMATIC SECTION / GRAVITY LOAD PATH</text></g>"
    },
    {
      "title": "Walls and studs",
      "note": "The wall framing carries gravity loads where its top plates support the roof structure.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#23332d\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M60 28L60 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M92 28L92 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M124 28L124 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M156 28L156 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M188 28L188 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 28L220 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M252 28L252 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M284 28L284 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M316 28L316 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M348 28L348 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 28L380 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M412 28L412 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M444 28L444 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M476 28L476 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M508 28L508 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 28L540 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M604 28L604 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M636 28L636 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M668 28L668 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 60L692 60\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 92L692 92\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 124L692 124\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 156L692 156\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 188L692 188\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 220L692 220\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 252L692 252\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 284L692 284\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 316L692 316\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 348L692 348\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 380L692 380\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 412L692 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M62 358L516 358L665 312L209 312Z\" fill=\"#546358\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M105 343L496 343L603 306L212 306Z\" fill=\"#adaf81\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"105\" y=\"343\" width=\"391\" height=\"30\" rx=\"0\" fill=\"#647067\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M120 340L120 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M172 340L172 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M224 340L224 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M276 340L276 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M328 340L328 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 340L380 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M432 340L432 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M484 340L484 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"50\" y=\"416\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">SCHEMATIC SECTION / GRAVITY LOAD PATH</text></g>"
    },
    {
      "title": "Roof framing",
      "note": "The roof sends its weight to bearing walls. Openings require framing that can span the gap.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#23332d\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M60 28L60 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M92 28L92 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M124 28L124 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M156 28L156 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M188 28L188 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 28L220 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M252 28L252 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M284 28L284 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M316 28L316 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M348 28L348 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 28L380 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M412 28L412 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M444 28L444 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M476 28L476 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M508 28L508 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 28L540 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M604 28L604 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M636 28L636 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M668 28L668 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 60L692 60\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 92L692 92\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 124L692 124\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 156L692 156\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 188L692 188\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 220L692 220\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 252L692 252\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 284L692 284\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 316L692 316\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 348L692 348\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 380L692 380\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 412L692 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M62 358L516 358L665 312L209 312Z\" fill=\"#546358\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M105 343L496 343L603 306L212 306Z\" fill=\"#adaf81\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"105\" y=\"343\" width=\"391\" height=\"30\" rx=\"0\" fill=\"#647067\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M120 340L120 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M172 340L172 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M224 340L224 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M276 340L276 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M328 340L328 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 340L380 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M432 340L432 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M484 340L484 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M105 346L497 172H117L305 68L497 172L595 125L407 21L305 68\" fill=\"none\" stroke=\"#e4b879\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M117 172L497 172\" fill=\"none\" stroke=\"#f0c787\" stroke-width=\"10\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"50\" y=\"416\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">SCHEMATIC SECTION / GRAVITY LOAD PATH</text></g>"
    },
    {
      "title": "Trace the force",
      "note": "The dashed lines follow a simplified gravity load path. Wind and earthquake loads require their own paths.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#23332d\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M60 28L60 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M92 28L92 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M124 28L124 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M156 28L156 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M188 28L188 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 28L220 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M252 28L252 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M284 28L284 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M316 28L316 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M348 28L348 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 28L380 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M412 28L412 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M444 28L444 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M476 28L476 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M508 28L508 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 28L540 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M604 28L604 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M636 28L636 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M668 28L668 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 60L692 60\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 92L692 92\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 124L692 124\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 156L692 156\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 188L692 188\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 220L692 220\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 252L692 252\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 284L692 284\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 316L692 316\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 348L692 348\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 380L692 380\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 412L692 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M62 358L516 358L665 312L209 312Z\" fill=\"#546358\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M105 343L496 343L603 306L212 306Z\" fill=\"#adaf81\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"105\" y=\"343\" width=\"391\" height=\"30\" rx=\"0\" fill=\"#647067\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M120 340L120 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M172 340L172 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M224 340L224 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M276 340L276 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M328 340L328 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 340L380 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M432 340L432 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M484 340L484 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M105 346L497 172H117L305 68L497 172L595 125L407 21L305 68\" fill=\"none\" stroke=\"#e4b879\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M117 172L497 172\" fill=\"none\" stroke=\"#f0c787\" stroke-width=\"10\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M305 68L497 172V341M305 68L117 172V341\" fill=\"none\" stroke=\"#ff7459\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"15 9\"/><path d=\"M104 324L117 341L130 324M484 324L497 341L510 324\" fill=\"none\" stroke=\"#ff7459\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"50\" y=\"416\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">SCHEMATIC SECTION / GRAVITY LOAD PATH</text></g>"
    }
  ],
  "demoTitle": "Read the cutaway",
  "demoIntro": "Choose which part of the build to inspect.",
  "control": "Construction view",
  "options": [
    {
      "title": "Ground",
      "note": "The footing spreads load to the soil.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#23332d\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M60 28L60 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M92 28L92 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M124 28L124 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M156 28L156 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M188 28L188 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 28L220 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M252 28L252 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M284 28L284 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M316 28L316 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M348 28L348 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 28L380 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M412 28L412 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M444 28L444 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M476 28L476 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M508 28L508 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 28L540 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M604 28L604 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M636 28L636 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M668 28L668 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 60L692 60\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 92L692 92\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 124L692 124\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 156L692 156\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 188L692 188\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 220L692 220\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 252L692 252\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 284L692 284\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 316L692 316\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 348L692 348\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 380L692 380\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 412L692 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M62 358L516 358L665 312L209 312Z\" fill=\"#546358\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M105 343L496 343L603 306L212 306Z\" fill=\"#adaf81\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"105\" y=\"343\" width=\"391\" height=\"30\" rx=\"0\" fill=\"#647067\" stroke=\"none\" stroke-width=\"1\"/><text x=\"50\" y=\"416\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">SCHEMATIC SECTION / GRAVITY LOAD PATH</text></g>"
    },
    {
      "title": "Timber frame",
      "note": "Follow the members supporting the roof.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#23332d\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M60 28L60 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M92 28L92 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M124 28L124 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M156 28L156 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M188 28L188 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 28L220 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M252 28L252 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M284 28L284 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M316 28L316 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M348 28L348 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 28L380 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M412 28L412 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M444 28L444 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M476 28L476 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M508 28L508 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 28L540 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M604 28L604 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M636 28L636 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M668 28L668 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 60L692 60\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 92L692 92\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 124L692 124\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 156L692 156\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 188L692 188\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 220L692 220\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 252L692 252\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 284L692 284\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 316L692 316\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 348L692 348\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 380L692 380\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 412L692 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M62 358L516 358L665 312L209 312Z\" fill=\"#546358\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M105 343L496 343L603 306L212 306Z\" fill=\"#adaf81\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"105\" y=\"343\" width=\"391\" height=\"30\" rx=\"0\" fill=\"#647067\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M120 340L120 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M172 340L172 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M224 340L224 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M276 340L276 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M328 340L328 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 340L380 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M432 340L432 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M484 340L484 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M105 346L497 172H117L305 68L497 172L595 125L407 21L305 68\" fill=\"none\" stroke=\"#e4b879\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M117 172L497 172\" fill=\"none\" stroke=\"#f0c787\" stroke-width=\"10\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"50\" y=\"416\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">SCHEMATIC SECTION / GRAVITY LOAD PATH</text></g>"
    },
    {
      "title": "Gravity path",
      "note": "The roof reactions continue through the walls to the foundation.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#23332d\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M60 28L60 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M92 28L92 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M124 28L124 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M156 28L156 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M188 28L188 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 28L220 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M252 28L252 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M284 28L284 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M316 28L316 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M348 28L348 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 28L380 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M412 28L412 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M444 28L444 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M476 28L476 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M508 28L508 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 28L540 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M604 28L604 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M636 28L636 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M668 28L668 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 60L692 60\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 92L692 92\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 124L692 124\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 156L692 156\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 188L692 188\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 220L692 220\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 252L692 252\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 284L692 284\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 316L692 316\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 348L692 348\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 380L692 380\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 412L692 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M62 358L516 358L665 312L209 312Z\" fill=\"#546358\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M105 343L496 343L603 306L212 306Z\" fill=\"#adaf81\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"105\" y=\"343\" width=\"391\" height=\"30\" rx=\"0\" fill=\"#647067\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M120 340L120 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M172 340L172 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M224 340L224 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M276 340L276 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M328 340L328 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 340L380 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M432 340L432 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M484 340L484 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M105 346L497 172H117L305 68L497 172L595 125L407 21L305 68\" fill=\"none\" stroke=\"#e4b879\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M117 172L497 172\" fill=\"none\" stroke=\"#f0c787\" stroke-width=\"10\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M305 68L497 172V341M305 68L117 172V341\" fill=\"none\" stroke=\"#ff7459\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"15 9\"/><path d=\"M104 324L117 341L130 324M484 324L497 341L510 324\" fill=\"none\" stroke=\"#ff7459\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"50\" y=\"416\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">SCHEMATIC SECTION / GRAVITY LOAD PATH</text></g>"
    }
  ],
  "sources": [],
  "method": "Concept diagram; no member sizing, connection specifications, or construction approval.",
  "audio": null,
  "table": null,
  "lab": null,
  "category": "Architecture & Interiors",
  "volume": "02",
  "issue": "02"
};
```

## File: `tests/behavior.json`
SHA-256: `522e896b252106c707b22e13c1a255d9ec9378643d7fe89f84d143598b93a11e`

```json
{
  "frames": [
    "Foundation",
    "Walls and studs",
    "Roof framing",
    "Trace the force"
  ],
  "options": [
    "Ground",
    "Timber frame",
    "Gravity path"
  ]
}
```

## File: `src/motion.ts`
SHA-256: `1610ad0d6d85a7a75e602efc4c048864cc79d66d716363c3f6ee61344599cda7`

```typescript
import './motion.css';

const desktop = matchMedia('(min-width: 960px) and (min-height: 680px)');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const ease = (t: number) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };

function prepare(svg: Element | null) {
  if (!svg) return [] as SVGPathElement[];
  const paths = Array.from(svg.querySelectorAll<SVGPathElement>('path')).filter(path =>
    path.getAttribute('fill') === 'none' && path.getAttribute('stroke') !== 'none' && !path.getAttribute('stroke-dasharray'));
  paths.forEach((path, i) => {
    if (path.hasAttribute('data-draw')) return;
    path.setAttribute('pathLength', '1');
    path.setAttribute('data-draw', '');
    path.style.setProperty('--i', String(Math.min(i, 24)));
  });
  return paths;
}

function dots(svg: Element | null) {
  if (!svg) return [] as SVGCircleElement[];
  return Array.from(svg.querySelectorAll<SVGCircleElement>('circle')).map(dot => {
    dot.setAttribute('data-dot', '');
    return dot;
  });
}

function clear() {
  document.querySelectorAll<SVGPathElement>('[data-draw]').forEach(path => {
    path.removeAttribute('data-draw');
    path.removeAttribute('pathLength');
    path.style.removeProperty('--i');
    path.style.removeProperty('stroke-dashoffset');
  });
  document.querySelectorAll<SVGCircleElement>('[data-dot]').forEach(dot => {
    dot.removeAttribute('data-dot');
    dot.style.removeProperty('opacity');
  });
  document.querySelector<HTMLElement>('.scene-art')?.style.removeProperty('--settle');
}

function apply() {
  if (reduced.matches) return clear();
  prepare(document.querySelector('.hero .illustration'));
  dots(document.querySelector('.hero .illustration'));
  const stage = document.querySelector<HTMLElement>('.stage');
  if (!stage || !desktop.matches) return;
  const progress = Number(stage.dataset.progress ?? 0);
  const index = Math.min(3, Math.floor(progress * 4));
  const within = progress * 4 - index;
  const draw = index === 0 ? 1 : ease(within / .5);
  prepare(document.querySelector('.scene-art > .illustration')).forEach(path => path.style.strokeDashoffset = String(1 - draw));
  prepare(document.querySelector('.scene-art .overprint .illustration')).forEach(path => path.style.strokeDashoffset = '1');
  dots(document.querySelector('.scene-art > .illustration')).forEach(dot => dot.style.opacity = String(draw));
  dots(document.querySelector('.scene-art .overprint .illustration')).forEach(dot => dot.style.opacity = '0');
  document.querySelector<HTMLElement>('.scene-art')?.style.setProperty('--settle', String(1 - draw));
}

const root = document.getElementById('root')!;
new MutationObserver(apply).observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-progress'] });
reduced.addEventListener('change', apply);
desktop.addEventListener('change', apply);
apply();
```

## File: `src/motion.css`
SHA-256: `1f3d9d991e36c998da71567e9b75081ca441518c500146e84a8385b5bffa054a`

```css
@keyframes draw-in { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
@keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }

@media (prefers-reduced-motion: no-preference) {
  [data-draw] { stroke-dasharray: 1 2; stroke-dashoffset: 0; }
  .hero [data-draw] { animation: draw-in 1.4s cubic-bezier(.2, .7, .2, 1) both; animation-delay: calc(var(--i, 0) * 70ms); }
  .hero [data-dot] { animation: fade-in .6s ease-out 1s both; }
}

@media (min-width: 960px) and (min-height: 680px) and (prefers-reduced-motion: no-preference) {
  .scene-art { transform: scale(calc(1 + .035 * var(--settle, 0))); transform-origin: 50% 50%; }
}
```

## File: `tests/motion.spec.mjs`
SHA-256: `409f7da521f6f1417be68bead7e57a8b5c4635b77c5543e45d96d71a4d9cf7bc`

```javascript
import { expect, test } from '@playwright/test';

const drawn = page => page.evaluate(() => {
  const paths = [...document.querySelectorAll('.scene-art > .illustration [data-draw]')];
  const offsets = paths.map(path => parseFloat(getComputedStyle(path).strokeDashoffset));
  return { count: paths.length, min: Math.min(...offsets), max: Math.max(...offsets) };
});

const scale = page => page.locator('.scene-art').evaluate(el => { const t = getComputedStyle(el).transform; return t === 'none' ? 1 : parseFloat(t.slice(7)); });

async function seek(page, progress) {
  await page.locator('.rail').evaluate((rail, p) => {
    const rect = rail.getBoundingClientRect();
    scrollTo(0, rect.top + scrollY + p * (rect.height - rail.firstElementChild.offsetHeight));
  }, progress);
  await expect.poll(async () => Math.abs(Number(await page.locator('.stage').getAttribute('data-progress')) - progress)).toBeLessThan(.002);
}

test('cover lines draw in on load and finish drawn', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.locator('.hero [data-draw]').first()).toBeAttached();
  expect(await page.locator('.hero [data-draw]').count()).toBeGreaterThan(2);
  await page.evaluate(() => Promise.all(document.getAnimations().map(animation => animation.finished.catch(() => null))));
  const offsets = await page.locator('.hero [data-draw]').evaluateAll(paths => paths.map(path => parseFloat(getComputedStyle(path).strokeDashoffset)));
  expect(Math.max(...offsets)).toBeLessThan(.01);
});

test('plate lines draw through the first half of each quarter and undraw in reverse', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await seek(page, .51);
  await expect.poll(async () => (await drawn(page)).min).toBeGreaterThan(.95);
  expect((await drawn(page)).count).toBeGreaterThan(0);
  await seek(page, .56);
  const partial = await drawn(page);
  expect(partial.min).toBeLessThan(.95);
  expect(partial.max).toBeGreaterThan(.05);
  const dotOpacities = await page.locator('.scene-art > .illustration [data-dot]').evaluateAll(dots => dots.map(dot => Number(dot.style.opacity)));
  if (dotOpacities.length) expect(Math.min(...dotOpacities)).toBeLessThan(1);
  await seek(page, .62);
  await expect.poll(async () => (await drawn(page)).max).toBeLessThan(.05);
  expect(await scale(page)).toBeLessThan(1.002);
  await seek(page, .51);
  await expect.poll(async () => (await drawn(page)).min).toBeGreaterThan(.95);
  expect(await scale(page)).toBeGreaterThan(1.03);
});

test('reduced motion leaves the lines drawn and the plates still', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.locator('.hero .illustration')).toBeVisible();
  expect(await page.locator('[data-draw]').count()).toBe(0);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  expect(await page.locator('[data-dot]').count()).toBe(0);
});

test('phones draw the cover and keep the page inside the viewport', async ({ page }) => {
  for (const [width, height] of [[320, 568], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.locator('.hero [data-draw]').first()).toBeAttached();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
    await expect(page.locator('.stage')).toBeHidden();
  }
});
```

## File: `index.html`
SHA-256: `189e88870982a7935e550b20ea8ab98cd8c246b9943e3374c5317b0934789252`

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#242e27" />
  <meta name="description" content="Raise a small timber frame, then follow the weight of its roof to the ground." />
  <title>How a House Stands — Scroll / Studies</title>
</head>
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script><script type="module" src="/src/motion.ts"></script></body>
</html>
```

## File: `package.json`
SHA-256: `3026af756e59aaf239a5f5f022b97cdfae1fc263ca3f4b7bc14405cc44d7f4d3`

```json
{
  "name": "scroll-studies-how-a-house-stands",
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
SHA-256: `7585977b326d628d1c172d9c5ad91a56e78da5609e045183d234c59b44bd9dc1`

```json
{
  "name": "scroll-studies-how-a-house-stands",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "scroll-studies-how-a-house-stands",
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
SHA-256: `c32a319aa12882bcdfb54f687e9ba604ed25e8716b68b2725e947b441ba6a208`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdB0BTV98G8JO9A4S9
twxRRBEUce/Wqq2ramuXrd127/l+XW/3eNva1tZWa9WqHWrr3jhAZAuy94YAWZCEhO8iaq0yMpXA
8/vy9Y3JveHm5nLJee45/8MMGh5CAAAAAAAAAABsGZ0AAAAAAAAAANg4BBwAAAAAAAAAYPMQcAAA
AAAAAACAzUPAAQAAAAAAAAA2DwEHAAAAAAAAANg8BBwAAAAAAAAAYPMQcAAAAAAAAACAzUPAAQAA
AAAAAAA2DwEHAAAAAAAAANg8BBwAAAAAAAAAYPMQcAAAAAAAAACAzUPAAQAAAAAAAAA2DwEHAAAA
AAAAANg8BBwAAAAAAAAAYPMQcAAAAAAAAACAzUPAAQAAAAAAAAA2DwEHAAAAAAAAANg8BBwAAAAA
AAAAYPMQcAAAAAAAAACAzUPAAQAAAAAAAAA2DwEHAAAAAAAAANg8BBwAAAAAAAAAYPMQcAAAAAAA
AACAzUPAAQAAAAAAAAA2DwEHAAAAAAAAANg8BBwAAAAAAAAAYPMQcAAAAAAAAAD0iu0y/4MfT382
059NoN9iEtvCto+fu+KRRbGR7kJ1Y0V60sH1G3ceKtP+s4DQZfY9Dz0yJSLAkS2rzjy4df0n2/Ia
qMclUW9//cat7l0LKerz8w79uf7LPcUNmksvLIlY8fR9d8YEOHMUlecSvvxo7R8Fl16W7f/k15/e
H1z7+0tPvpygvGaTen3W8HcWNPPbz1Y67Xlz6RdZcgOWFwXFPrLq9tkjLmxwftbBP7ev3ZPX+XbY
Los/+OSNKOG/F9ckff7EA9sqNcIhL3z9wQrfii3PPPdmkpLtM+Xbr1fHkJSXHnrzj7LO3Tv79U8/
Gu/QuYa6qbIga/03a7ekNV/cSWz7+a9/+k7Xsxcpjr/z5GN76joXcIv98OuXbnK88ocqDr7zyNN7
ulZn+cff8tQ9s0YHu4rVTTlpiX9s3bQl6dIrAwAAAACAraGaJCvvWXDTCH9PEZtqnZ3Pzjp4cPv6
Q3Uaqkny9vtPkU1LX95bfKO+8V9s+HT7XO2WZ56kWkPEOBpZWXE6u1ndeZ81fNXb306pe3P1h7tr
iGl63HsETGdbAQcrdO7qDx8fKaZa341NaqFXzOwF6nMJCWV1l1vgs59+66OprtRdtbyJ4z5s6nj/
tTvyGq44RmTVtXKhq2fwyCXPeLKlz72c0HxhRZf5Lz7zVCzVdNeo1ULPobPeeV1Tufr7M1JyvQgi
Z8+KJLkf7841JN2g8poX3n7pQl6jqG8knsFjViyqO3io651qGsqKcyQOHLZ9gDsVcygqS5vVmqZi
qTG/wPImGdvBc+j4Fz/wDHj5lUu//NqGmuKcUo2Tm6szh5DG2iJpXbFCc9VvoKy64uIO19RVSrVd
d0Ujln74+oIwTucr1xOHsNhZToqU3UmJDQQAAAAAAGwPda30nQ9WxytO/7HxYHpNs0xDnIaODBMK
qK/8/aKJrije8tEbSRcu+3Ik4x95bConYe3HBys64wmNsjjb+CvTmuZDX7x5iFhGf997NsumAg62
wD/KX0w06WueuOuXSg1heYyICFAoLx8BovC5j3SmG4rjn7/yzLZiudAzfgT733lB0ZY3n/ukQHCh
J4JrTKyXKKFZ3hmexS8Z4UDUuR+vfnO9NOKdz166yXf8ihHb0w9dpy4GbLeIFVO8GpI+PHhlb5Se
idz8QyWEVB989KHPD0kJW+IZEy6ovBgrNB/66JVDnZnCfZs+nxtQnfDm6q8TjEtqNOkbX35gh3bq
02+9MzVg/vL4LWl7z2s6TwQJX7yZ0BnHfvJGLEla98oDO67JF9UX9nD2Ve+C5eTjH8AhssQPlr6c
QIW4Ip8hoyXNMgIAAAAAADbJKWjkcMemgx99/WbXNWNKQmLnfzv7fb//RufF44f/OvDw5b7kxCfq
kVUr5nd2mdfUl2btXrf2y0OVVFvMKeahTa9HpO9IEcWPj/F1qNyxNnv0ivCkd+7+KLXraijbLfad
z54JTXpz6UcGdXW/RFucllrc9QpBLis049U1WQcTiolb7EdfP+ORtP2826ypUa6c7M3fNs28y+XQ
A6vXZyi6lr7Q/US444Fnf7v4CLn4+Py333+BvWnps4c4c1//aXkIh4R89Ov4j6hLvMc/uO3NhCpj
mo497r0uQs/Z96zsGpegbixK2Pr9u9uyOl9f6P/kZ+/fVPDO0ne7ds6VHUmo++9/O6tuyyESP2Vk
mKPy75eeeCnbZf49K1bEh1wY35CbcGj7l+sSqeYYWzJk/qoV98eHeIo6Hz+48etPugY3sF2m3HPf
/VNCQt0dqKhFXXr83Tc/+7XAoCZqP2FTNTg0WrWic6/7x8bG+LCoQ7YqLTWh4HL2xvIMGuJJ/W/p
obV7ijsPfUVlQkJxQzfHGZuwqdWJ+lLnA5FPiCf1AZadTipTaqS5B7ObCHHwj3LhkOuDFRB/y2hh
xd9/Zhn4W6HWXOgZ4R4yNcbfiU00Uuqd5lVZNIxRK+oO/plYROWdQSND3Yh5tNSuprJSsc/4+HB7
NiHysrxDaeh8BQAAAABgq+SKJrlaEBrr73FVTQpN8x9vPvdGYpMs8aubp80Ln7DobirdcIt6/YOX
VgRVrn354Wl3vPxltv2SN95+Z5bLxVVFXjfNDana+M7NNy1cuubY1oQKz5ipoy+2QVieMbNGC4sP
GtjV3SDCsNmznLK/v3v+wgnPbPvjrxS5W+yt4YKL2xJE3Wel7048r+hpde35bW/etTFXVn386cXU
G5w35uUEY9tiPe490jW84O2P5tqnr3v55sUPP7a1MvSe1799LMrJgNofHMcxS0Yot7z5SOxNj7yZ
7/XUB2+/EU8Svnn55vl33f3RnvNyFod6EUnEix+8/pRP3fp3n6Ne/5mNuQH3vP7hQn8RIR7xK16c
63J+3Tu3zV827d6X3/wzs8HW2my2VWRUeebPnUmNRBx117c/bzu94cUnp3iKrnhadCFnqi/Lrezx
YwhY8vqnuzZ88k6skDSmbDl4IQchLPGFvkBqhVLe2U9BK++MUYhI6HCdAg5JyJJ5ISRt5x8Gd5TS
lB1ff6hCTbxufenTY399++OLM0dLiMWppRUNVCzBdnC6kAcZhBNw/5pt2cf+7Lz9/syUS8lIQ9LO
P84piPuYFz//Ke339z9cFuWB2jwAAAAAADZLnrb94x3FTvPeOHBg4/4Nn/z49orFMS49fcd3GjEr
XtL09xdrNyRVVpXl/frN93+UCkbPjvK8uIImZ8fXH+/Jq1JQbbGW8wcPnRdGzO96NbbL1NlDOAUH
d1u0H4Esdft76xLPS6kfp63OPpQgtY+fHXEhQRCETp0Sqkn9I6nSqk37XvYe2ydq/ghB0Y7v39uR
V1xTmbBt7ccJTZ7xUw1r8VXs/ub7X9Pq5AqlaOis2T7Kg998Tu3YYmnz+aRDa39JoFIbjxGzprhV
bvni6w0JxZ2vv2P9x4eaQmdPCRWyxBJ7kaYuPY1aXllVkPXHtr2Hymyp+waxuVlU5Nk7777z/gc+
3HHwXC3Hd8z9b7z++iwXo1rKYnevzsoU6qL17362IbtffFr+MbdMcWs6+GeKEQV4NM27331i+oMf
fLw7JUfhGjP74W/fXmGNjMMEsuqKotLOW05BkfzSO9JIs95b/cBtL63dcjy3Xhhy04NvGJhBAgAA
AABAf9RZk+K5CTfdddszX69PqiQ+M9/48Lu/Xo/vbpIRlpOvi5hqOZdduqCrqEgqU3IkAZ5dUyOo
m86n1l3uoCEvSPw9m0TOjg0QElH41Nk+2jO7U4ssmTdoKrOv6Okvzf09oVI0Ykq8G4tIhsyP92pI
OnjG1NKhBm9Cj3tPTO0WtrL4XMXFHaKh7tephZ6hEgOuOjd27tgL91hOwZ5iTcXx7KZ/77nOx51F
If9clj627adFAWKhg5NQW5R2PJ095p3vv9319Yuvr5oS7yMgtsYGp4lV1CXs+P6xhx657Z3T9cT1
pkXxoZcmDJFXN6kJcfYJ8eyx5Vz03TNPPL27gnAC5i+KvfS7p5UplNSKHKFARD3CZomEnU/IFU1q
Yn1C/6nzIsQFe7akNRu5prYhO2Htu28uuO/Z9fkaztApK0bYG7KWuvMAv/y7wSKd71Wj7u58wZF4
OXVWuWlq0BicBHXW4Hhizp2PULcFz/72ryqtGuX5hJ1vvvzcnIfWJslJwKwFU9wM7hgCAAAAAAD9
j0bRfD4pYcMXH9595wOP7q71jJ871cf4L/karfzK9oimLmF3ltpnyuwgl8ipsQGKlN8tPLxdo5Fr
r2jrac8fPHieHTE/xst/xNR4ScXB3XnXZzIEE/fev1q7/1perfnX++phfa1anvnuvQvDJ8z753Zr
53QwmoK9j9337EsbE9Jr2MNnPfTtz598OMXFtq5K21bAIRg+a+bscMGFXUx9chc+MKGr+FJOUVmQ
V0n9r++Up1bF+gs7S7PEx/tf3U1AUXFw46aDjUQcO3fFiIuJlLwst5I6EHzGxPgI2JKQqeEOhDQV
p9Zdh4DDacSsJUHapD8Teh7i1Q22T9TiWRH+XcmOhlzYToFIIuj74NMoK6XUT3IYHkvtGZZn+DB/
TmdmJL/mhMERukydFxtA/ZKUZZ03ezYZj5gpi+M9RRe2T91VGJgj8BQSAAAAAAAYEDQNpc1qInC6
cLW48xv/P40TbUN+pYztEnm5R4DQi2p5qaVFlT00gqrSDiZIXW5atODOeJfKpEMZVu5PoSlL/CNN
Gzr7lpWLojgFx/8u6Lt0gEZu2SEs/+w9GbVbNAL/oS4XqzGwO+9zFJXnpVqqNdeg0LCFDqKLo1kE
AT4O4u4bgdqqcxUyttf4cAf2tY+L/OOvfvzSdtTk/fHL+pfffHPBnS9vKXUYPd7ftvrd29YsKqyA
8UvfGf+wurGW+k1w8nUVEyKjsolLvxXy7D1fHoz/aKpr5LyX/prVOR0pJ/urpUnFV8Vv1OG7fk9R
/PKA2ZfmB5EXJGxJW/BGbMhTa358RM3mUG3+0uNb0q6aQsX1pqffj1zV9RJN6Vs/f3PPlTli78/2
9I5cpsyLdapJfDPJuEiSIxm24qUFb1yYApYIXTwdqYOu4nyBAXO+aJrOHM+SxY4JW/T2sbka0llk
hhQlJP47wmBHLn97/z0O4s4aJBV/b00sulhPWBC/6pknYzyd3DqTiZh73vptXl3Cug/fS7ii7wmn
s8rJ1EvTxCZ88+F7nVPMssQ+U158fPUb6qbKGiXbzatzltnq4vQaGxvQBQAAAAAAXZxiVrw+myQl
Us2xzokgxG4jlywP4UgPJtUoqXijskxJ4kP8JXuLL2QTVUk7dpe9vWTVyvOaTQdrBPHL75vvVvfH
N50TLDp1++rSvD+S6m5dNMtTXfTd7lyr96fQNCfsTpS/M+tWokj6PNGAa8/ahrI6udA/0k2wu8b4
GWd73XsaaeL6hLkfzXrohdKv1yYpPacsfSreoWjbjoTO01NUFwAAEABJREFUPak8X1AnnjVlfnji
J2kaj5gFd45w6Gle2Ya0nRuyY59a9fhTZP2WpDpO0Mj4IE3CjoTzadvXpsa+uOqZ19nrNxzKLdK4
xE+ZGsNOWbsj12nK0iWSor8PJZ6p0XqEjwmVkAZpk4WTHCuzqYBDo0z/c/vv7FlTY70CHKk8o+L4
nk1fbkz4p3SFpm73R68QxeMvzBvmzHFwJor0gsruau1q03dvT5r17PioBUtiEt5MoH4D6/54913x
i48/FetKpRuy/IPvvbv+2qlVOY4Xfm4nF7lEYNSz3bowPS3r/Lo9SUZ2kZCXHV+71WVJfGykr1fn
ELJzB7ds3Lw+zZBfLW3xnq9fciePzIoIcxSq5bXnE7a/uy7r6lOGyEFMhRHnstZ/s/aKoIfl5OYf
5utw8V+OrgGOgkohm/3vuZrF7l7ii3ftiyWsC89qK9N2rj9Iboof5tm5elPO8UNr120/ZHbHEAAA
AAAAuCFkZSnHpbM6Kwb4uHZeGaVaZwlrH9i452I7fPeOM/EP/+/XqZemic37+M131KtWrHz7qxcv
TBO75d2vv0zopf2iTN99KH1uQGj2nt3XZZrShrSDB0tnrRBm/ZFgUHnRhrQ9WwpeeurzX1aYNE1s
r3uv+dAX77ykWPnIPW//9cyFaWLXvfnutrwLDVtl+savP5asXPnBL/dzSH3qjg2HijxjevgZiuL1
b74pW7Xi/sfeXtHZ5UNTdPDrhM7HK7e8+Yp8+YqVy1+/9XE2kTdVSuvO7z6t1hC1RhC6aPWSB7v6
bFDLr31pXZ7lJq+5HmhBw0MI3BBs+ylPv/9RTN5LD3WOdwIAAAAAAIAuovDbfvxgbtUXzz29p+56
9CGQRLz+2Yvx2R8ufTf1+hTgAGuwwSKjAwZbwClNWP/FpgSkGwAAAAAAAJexPWcvnxugSNySdF3S
DcIaPuv22W51f1+v8qJgJejBAQAAAAAAAP0EK3Th65seHybLP77hi7Xr05qtHXB0dhX57K4ARe7f
675+b0exbY3IgKsg4AAAAAAAAAAAm4chKgAAAAAAAABg8xBwAAAAAAAAAIDNQ8ABAAAAAAAAADYP
AQcAAAAAAAAA2DwEHAAAAAAAAABg8xBwAAAAAAAAAIDNQ8ABAAAAAAAAADYPAQcAAAAAAAAA2DwE
HAAAAAAAAABg8xBwAAAAAAAAAIDNQ8ABAAAAAAAAADYPAQcAAAAAAAAA2DwEHAAAAAAAAABg8xBw
AAAAAAAAAIDNQ8ABAAAAAAAAADYPAQcAAAAAAAAA2DwEHAAAAAAAAABg8xBwAAAAAAAAAIDNQ8AB
AAAAAAAAADYPAQcAAAAAAAAA2DwEHAAAAAAAAABg8xBwAAAAAAAAAIDNQ8ABAAAAAAAAADYPAQcA
AAAAAAAA2DwmsSnxMVEEAAAAAAAAAKwvISmV2A5a0PAQAgAAAAAAAABgyzBEBQAAAAAAAABsHgIO
AAAAAAAAALB5CDgAAAAAAAAAwOYh4AAAAAAAAAAAm4eAAwAAAAAAAABsHgIOAAAAAAAAALB5CDgA
AAAAAAAAwOYh4AAAAAAAAAAAm4eAAwAAAAAAAABsHgIOAAAAAAAAALB5CDgAAAAAAAAAwOYh4AAA
AAAAAAAAm4eAAwAAAAAAAABsHgIOAAAAAAAAALB5CDgAAAAAAAAAwOYh4AAAACAAAAAAYOsQcAAA
AAAAAACAzUPAAQAAAAAAAAA2DwEHAAAAAAAAANg8BBwAAAAAAAAAYPMQcAAAAAAAAACAzUPAAQAA
AAAAAAA2DwEHAAAAAAAAANg8BBwAAAAAAAAAYPMQcAAAAAAAAACAzUPAAQAAAAAAAAA2DwEHAAAA
AAAAANg8BBwAAAAAAAAAYPMQcAAAAAAAAACAzUPAAQAAAAAAAAA2DwEHAAAAAAAAANg8BBwAAAAA
AAAAYPMQcAAAAAAAAACAzUPAAQAAAAAAAAA2DwEHAAAAAAAAANg8BBwAAAAAAAAAYPMQcAAAAAAA
AACAzUPAAQAAAAAAAAA2DwEHAAAAAAAAANg8BBwAAAAAAAAAYPMQcAAAAAAAAACAzUPAAQAAAAAA
AAA2DwEHAAAAAAAAANg8BBwAAAAAAAAAYPMQcAAAAAAAAACAzUPAAQAAAAAAAAA2DwEHAAAAAAAA
ANg8BBwAAAAAAAAAYPMQcAAAAAAAAACAzUPAAQAAAAAAAAA2DwEHAAAAAAAAANg8BBwAAAAAAAAA
YPMQcAAAAAAAAACAzUPAAQAAAAAAAAA2DwEHAAAAAAAAANg8BBwAAAAAAAAAYPMQcAAAAAAAAACA
zUPAAQAAAAAAAAA2DwEHAAAAAAAAANg8BBwAAAAAAAAAYPMQcAAAAAAAAACAzUPAAQAAAAAAAAA2
DwEHAAAAAAAAANg8BBwAAAAAAAAAYPMQcAAAAAAAAACAzUPAAQAAAAAAAAA2DwEHAAAAAAAAANg8
BBwAAAAAAAAAYPMQcAAAAAAAAACAzUPAAQAAAAAAAAA2DwEHAAAAAAAAANg8BBwAAAAAAAAAYPMQ
cAAAAAAAAACAzUPAAQAAAAAAAAA2DwEHAAAAAAAAANg8BBwAAAAAAAAAYPMQcAAAAAAAAACAzUPA
AQAAAAAAAAA2DwEHAAAAAAAAANg8BBwAAAAAAAAAYPMQcAAAAAAAAACAzUPAAQAAAAAAAAA2DwEH
AAAAAAAAANg8BBwAAAAAAAAAYPMQcAAAAAAAAACAzUPAAQAAAAAAAAA2DwEHAAAAAAAAANg8BBwA
AAAAAAAAYPMQcAAAAAAAAACAzUPAAQAAAAAAAAA2DwEHAAAAAAAAANg8BBwAAAAAAAAAYPMQcAAA
AAAAAACAzUPAAQAAAAAAAAA2DwEHAAAAAAAAANg8BBwAAAAAAAAAYPMQcAAAAAAAAACAzUPAAQAA
AAAAAAA2DwEHAAAAAAAAANg8BBwAAAAAAAAAYPMQcAAAAAAAAACAzUPAAQAAAAAAAAA2DwEHAAAA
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
```

## File: `reference/1440x900-scene.png`
SHA-256: `51ecbd0b37623534d4a819d221da0de33792aaa8c02d0aba0ca8ae186f9b9fa9`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdB3wUdf7/8dlsdjfZ
9EoS0gskoYUaIBRBqhQVECkWUBHbnXin5++K+jvRu5+e/q2oiA0VQRRQei+BAKGGlgRI7430trvZ
5D8hyiFCdidlySav52MfGrIzO7Mzs5v5vuc7n69l0MA+AgAAAAAAgDmzEAAAAAAAAMwcAQcAAAAA
ADB7BBwAAAAAAMDsEXAAAAAAAACzR8ABAAAAAADMHgEHAAAAAAAwewQcAAAAAADA7BFwAAAAAAAA
s0fAAQAAAAAAzB4BBwAAAAAAMHsEHAAAAAAAwOwRcAAAAAAAALNHwAEAAAAAAMweAQcAAAAAADB7
BBwAAAAAAMDsEXAAAAAAAACzR8ABAAAAAADMHgEHAAAAAAAwewQcAAAAAADA7BFwAAAAAAAAs0fA
AQAAAAAAzB4BBwAAAAAAMHsEHAAAAAAAwOwRcAAAAAAAALNHwAEAAAAAAMweAQcAAAAAADB7BBwA
AAAAAMDsEXAAAAAAAACzR8ABAAAAAADMHgEHAAAAAAAwewQcAAAAAADA7BFwAAAAAAAAs0fAAQAA
AAAAzB4BBwAAAAAAMHsEHAAAAAAAwOwRcAAAAAAAALNHwAEAAAAAAMweAQcAAAAAADB7BBwAAAAA
AMDsEXAAAAAAAACzR8ABAAAAAADMHgEHAAAAAAAwewQcAAAAAADA7BFwAAAAAAAAs0fAAQAAAAAA
zB4BBwAAAAAAMHsEHAAAAAAAwOwRcAAAAAAAALNHwAEAAAAAAMweAQcAAAAAADB7BBwAAAAAAMDs
EXAAAAAAAACzR8ABAAAAAADMHgEHAAAAAAAwewQcAAAAAADA7BFwAAAAAAAAs0fAAQAAAAAAzB4B
BwAAAAAAMHsEHAAAAAAAwOwRcAAAAAAAALNHwAEAAAAAAMweAQcAAAAAADB7BBwAAAAAAMDsEXAA
AAAAAACzR8ABAAAAAADMHgEHAAAAAAAwewQcAAAAAADA7BFwAAAAAAAAs0fAAQAAAAAAzB4BBwAA
AAAAMHsEHAAAAAAAwOwRcAAAAAAAALNHwAEAAAAAAMweAQcAAAAAADB7BBwAAAAAAMDsEXAAAAAA
AACzR8ABAAAAAADMHgEHAAAAAAAwewQcAAAAAADA7BFwAAAAAAAAs0fAAQAAAAAAzB4BBwAAAAAA
MHsEHAAACAAAADB3BBwAAAAAAMDsEXAAAAAAAACzR8ABAAAAAADMHgEHAAAAAAAwewQcAAAAAADA
7BFwAAAAAAAAs0fAAQAAAAAAzB4BBwAAAAAAMHsEHAAAAAAAwOwRcAAAAAAAALNHwAEAAAAAAMwe
AQcAAAAAADB7BBwAAAAAAMDsEXAAAAAAAACzR8ABAAAAAADMHgEHAAAAAAAwewQcAAAAAADA7BFw
AAAAAAAAs0fAAQAAAAAAzB4BBwAAAAAAMHsEHAAAAAAAwOwRcAAAAAAAALNHwAEAAAAAAMweAQcA
AAAAADB7BBwAAAAAAMDsEXAAAAAAAACzR8ABAAAAAADMHgEHAAAAAAAwewQcAAAAAADA7BFwAAAA
AAAAs0fAAQAAAAAAzB4BBwAAAAAAMHsEHAAAAAAAwOwRcAAAAAAAALNHwAEAAAAAAMweAQcAAAAA
ADB7BBwAAAAAAMDsEXAAAAAAAACzR8ABAAAAAADMHgEHAAAAAAAwewQcAAAAAADA7BFwAAAAAAAA
s0fAAQAAAAAAzB4BBwAAAAAAMHsEHAAAAAAAwOwRcAAAAAAAALNHwAEAAAAAAMweAQcAAAAAADB7
BBwAAAAAAMDsEXAAAAAAAACzR8ABAAAAAADMHgEHAAAAAAAwewQcAAAAAADA7BFwAAAAAAAAs0fA
AQAAAAAAzB4BBwAAAAAAMHsEHAAAAAAAwOwRcAAAAAAAALNHwAEAAAAAAMweAQcAAAAAADB7BBwA
AAAAAMDsEXAAAAAAAACzR8ABAAAAAADMHgEHAAAAAAAwewQcAAAAAADA7BFwAAAAAAAAs0fAAQAA
AAAAzB4BBwAAAAAAMHsEHAAAAAAAwOwRcAAAAAAAALNHwAEAAAAAAMweAQcAAAAAADB7BBwAAAAA
AMDsEXAAAAAAAACzR8ABAAAAAADMHgEHAAAAAAAwewQcAAAAAADA7BFwAAAAAAAAs0fAAQAAAAAA
zB4BBwAAAAAAMHsEHAAAAAAAwOwRcAAAAAAAALNHwAEAAAAAAMweAQcAAAAAADB7BBwAAAAAAMDs
EXAAAAAAAACzR8ABAAAAAADMHgEHAAAAAAAwewQcAAAAAADA7BFwAAAAAAAAs0fAAQAAAAAAzB4B
BwAAAAAAMHsEHAAAAAAAwOwRcAAAAAAAALNHwAEAAAAAAMweAQcAAAAAADB7BBwAAAAAAMDsEXAA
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
Gpdw6MT5ZoZKabERg3oP7R8WERrk4mhvo7ZSW1s52tuKvy8rr6quqa2sqS0pqziTmHLkVHz08bMC
ALSOr4djeVVtaUWtYCoymRDi65aWU6zV6QVTsbFWerjYJme1ZWfmoWEei+/q2zfAVQAAtJuMgvJ/
f3/82EUDHbe93Ow1urorpdWCCQX7uOQUllfXtrwnuFQqpaWfp9OldJOWHXG2t1ZbK7PyywQT8nZ3
qNboistMukNDfF0z80prtW1TwcDUGhoaz7HMBD04TOdsYor4EASjRmlpD2JuIj4EAEDHdjQhT3y8
PKfPxIE+4jnFTaf5148J+cVtH4U3o5uLXWW1pqpGa8zEj00I7uN/i1FvGxqeXXFCMIKFTObl7pBb
WK43YWkStUr5xORgP3ebmz5bq9W/+NUpoa052VmL/y2paIMLyM/dHebfzfamT5VVaV9e9d8i6J4u
9mVVtdW1Ru3QNiG3sPB0s88pKKsXz5Vv5q+zenk4q2/6VGFpzWtrW3IOo7ZS2tmo8q9UCO3sf+f1
dbJV3fSpzMKqtza06pZhY4jbtqS8plbTkvbwvx6KsLFS3PSppJzyDzZfvOlTlpZyDxe77ILSW+zP
tuegVt4Z0X1IsJu1Ui60wuWcsl1x2d8duCQIZtNmA2AkAg4AADoifX2DXn/LSz0X0q+k55n0kpdf
pa60oqas0qguOTOGetXrb97MbmhoOHm5QDCC3EJWpqlPybpSpzddwGGnVlVUd6/XK2/6rE5XZ+TK
S9LNuXFbtUliVVHtX6+/eTO7Vqu5fuUDquqKyqoqqkw3+rul3CKwVp+cWSQe2zedoKomqF5/82Z2
dW1ty7a8vY3KyV6dnlsitLNajabe+ua17Sqra9vjsLlBYE1d/pVKIyPIG2i1Wuubb3ihrLLmViuv
VMj9q+suZxSaIOAI8bSfMzLwjt5e4lEk/lNf15Juejp9/d6zOasPJafmNQVepBtAJ0TAAQAAAKDD
kcmEEaHdZo8I7OvvIrRCWbV20/H0dYdTiytN12UJwG1BwAEAAACgA7FWyicP9Jk1LKC7i43QCpmF
lT8cSd12KlOrYxBuoEsg4AAAAADQIbjZW80cHjBtsI+tlVJoBZmsPiG7ZPGyw9yKAnQpBBwAAAAA
brOe3R3mjAgc1cuzqdBGy8n0gkVjkY6SqlrSDaCrIeAAAAAAcHvIZMLIcI/ZwwP7+DsLrdIgRhsy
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
joVxnDn04iu/Xz4/7+2C76nlDVG898WtKYsfDhODzWn8+PXXnnbMX/rworVyO1jKCj4oEjNy7I09
1ys5WbRpRcbcxbmtu1PDpwsXvXU/kFzVAAAQAElEQVTyUlO36basXxE+Z/GSfz8sH7JaKnZs+e3J
6TO1vU/twmTNadi2aqVdTqlmLHpD3ncs9eW1ldtqbY7LTfkKOIyllbbsLO2CnLx4yVFfWV64fvW6
D1rHs/gCDoep5KN1lbctXrFUDlDstaWbX1n/4kHfOKBrtskA4DoQHBD09o8mZwyLFP1gtDo+OFix
7a+nGizUJgIAYCAFZIy/Q9xw0qc+u3VJ3I4VK1846NcLui4tIvOBt1+Zqf5g5Zz/HqDrO/om7r6n
ti/LKFy1Ytn+66g1rjOq9OlPb100bMeKFdfVPnNtaDJ+8ubz+Q2bZizbe5LaGuiHlMRok7Wlyey/
i5bls+m3psSfrm7w5yUqmlApcUh4uX6AM3LZT2aOmTpueG/P/t0vdRW1fr05UeqwmCZzcx+vQn/p
77In3Z7Q41Ner/cbz+8WfRAUGJAxIu6k/pw/L1GJCFOvnpedNeKiineeQK83qJ/jLCrqLVv/cnLn
Yb3D2W2NWkdwiLMNFtFvv3pqwu0p0T0+VW9qyf95YeevacNjDUar2Y9XoQcHBaYnDyk/Y+jtEpV3
nrk3LTGix6fO1Fvm/OIv4spFatQxkWEVNY1ikL33z5OGRvdc4PO43jT/Pz8Vgyw9OfbsOUsfq+Rc
YPuKb0Zper509nB5w9Pr/9bjU5Iq6JbhsV9V1vvzEpXoiJBITUhlbVPnI5+8dL+qlyvL/nKs/p83
Hhb9Njw+0u50+blOxMgRQ6rrTf6skqOWguXv+RMVfRzYPTBiI0PDQiX9Wb/+OUtOiLLZnQ1Gv27Q
W1PiztQ2KfUSFflDHqCYYYY38G1irz1pxB3zpg+rL63x3Y0ifFhe/syx4tiKvTX+TDfQm7i7H1hw
l6241GgXKnXinXOfuFNd9vttJWRAAIAu5J6bN6g12uiXz8rqf7//pO5EHZeiAAAweAg4BpNDxGXl
LZ3RfiKlvuzT1as2FZRzTvz64FBl5M6dN7vtfIW1/MCO5978qHgA6rsBAG4I3kCvN1B4A/oTSTic
7o+/qP79vvLT9W2jM0g3AAAYRDdmwHFy12vjdolrznH2yEs/WvySuMYMe9+6d6/ABQyff/jk7A8F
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
AMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDx
CDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIO
AAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4gULAACURJM57buLHxmbPTI5Xi3s5rrysuPF+4q27NQd
s3Z5VXjSQw9Pz580JtP3Mkd9xYniA3vWbdpT3CCkxJy1v352sjj03A9XbqvsfP2olb96dXbqqbWL
n3ut2CmkhFkvvb5Kq7l49vavfjPjh9vqJyzc+vNpyUJUffTSjzeWtz0lJWpf/dXzeUOEqNk574dr
9zV0TjxtwepXlt4uiXN7Fv5wzce17Q9LWdO3vvGDLHWvq2r/8tcznt6uH/nYprXfz+plSUod5x+J
SBmb//i0KVlp2bcmqO2N+rIThX/avm7n0SqH6CMpccy8ed99LDsteZhGLeR2O1VacnTHn7bvKG5q
fV6VPftnmxaO7mGRzYdW/HDlls72lDTZuY/N/daY7Ky05AjJdO5UafG+zZt2fVimeuinr7/xrZje
F6Fxx7/86JkiR+aMn25dPObiGenfXz79F0fN7b+pkiZMW/x4jjZrdLLUWF5ydPf7v1u3p6r9WSlp
7urXl4+Vm1333NMvd2xrzaQfv77hkWjdmiXztva9YbqToh96Xl4LZ8G/PrdsT9MVvVE7LX+W3Cwj
5WZxmGqqSov3rN2w84RvOeS2faVb29qt+tpTuj/9bs3Wi7egvBavbHhE3gH1GxYve6m4Y9ePHbPy
jRdnp+o3P7vshQPWi19f/t5zM/7jhDl2zCu/ejF/2EWL174Roy+7jf731f9q/rtl+cMumpEUff+P
X137YIL+Tz+b8YvDhj60b1zO4u0/z41s3dVLe399RIp29pypD2WPzhom9F8d132yfd0Hh09aLnxZ
Uu6Pt/7rpHjhOLx22ZzNpzqn1/6pj2j9Rf5oVFaVlh3a8f6u3SXWK9sHErW/bPuMd5C/gvSVx3dv
+p81RXXdJqVJWfDzn13lp/7ZQ5Nfe33p7dbWz0Jn87ZtF02/dl0AuNERcAAAFESjXfDC23N8nUBT
xdHdZY0iPCF9pHb2goSqkkPHSp1tL5JScl596dm8VGGvOV58YJ9OaJJS0iY//Jh+n664wXpF87Of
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
u9dq8y2Ls6G+6czZ7m1b23Ty6LEjZ//17b8fNe2B0f+z//9Ot75r+J23j/Kdwh/2Nd8tZM4LT8uO
d+z+7Gzbb022Px+pmvZASmq47c8iPSlK1Bb96aChhxZuWwDhajrXutv35PLbqPPDYrzCJm1la3K0
tkFzbW3TmZ4WwXa6Xj6nnKQKbGw4vwAR0eG+op4N1V+e9u1mUsbdY1pvJZMxfmJG1zfH33pbhOO9
47YeP/UR0dFD5fSgoXZ/ac2Zs6JPOlvM0FuLDcSnXhXW5PTturYm367b+fC5lqvadQHccOyO/o+/
u2ERcAAABoXD6Za7dWLwuR2t1yl7PXaHUz6hUfKXI+XfHZXxtW/cFXuwvKf7wrod7rYrxx2+13c8
qnK5Wq9tcTp9ExFel9PT+uK2Xy/S4mybp7tFnoij28TdnQujGTH5toTWa2Fe3ta5JLFjVr7x4uz0
r2XH7i7tunhel6N1jh6nS55jj72XYKfH95L2Ne3yhL3+4F/19rtG3zll/PCPtg/krUCFy9EiL6TG
4wpoWyp7azPJKy7/2uNYEX3p3z6teSg/5e68ke/tK7pMvcnONXJcsEZddMzR1dJtjs7Sv52qfywt
Li1liOrzuvbaB5qk0fFq4Sj+rOyMxemQ2jaivC19Tdpc9rd3dXW5ud/4ZrCvJ+xx9drOPUqa+ODU
kVL9JwV/LLU1X3nn8kzpZ8XmiZPTv3n/yI+Lizu66e17S/uueFHbOnU7flPw0Iuz7/z2YyP/8pL8
Lin6tnFZkb4rF5Y809m2UvRDz7/+xrdu/cZIzR8q2x/Ul/7105oH8kZnJKWIMUOFfs/fSht62l4d
C+B0OHs7GXj5bdT9w3KlbdPibL0q3dO6V/f05rryz8rN9yUNzUwK/6OuvYqnalhq6nA5yfrqC996
OVTDRn5ttCTK33tuxn90FvJUpT/8/NZnx42/Z0Tw/qPNPXzqVaNv/1qaJE/k089rnX3dppdtsdiB
+NR7Xa72JnV1mYuz/cVXuOsCwE2F28QCABRDih0zd0GuNrHLNSPhSXlzpo9VC1Nl+10/zGV7thy2
igjt8ue/e//5V2oyc3LvT1EJP4pI0WpThb3ycGnXM70Wva6sUUT4iiYMwE1L2znLi7YXnhPq2//u
l/+Yk9453fCE+6dpM8P7OBFVZu5jC3KTIrosVtyEqQtyE+Q+Zknf78/ScGLbnuN2kZD/48ULss/X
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
j4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPg
AAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAA
AAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAA
AKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAo
HgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfA
AQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAA
AAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAA
AEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQ
PAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+A
AwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAA
AAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAA
AIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACg
eAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4B
BwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEA
AAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAA
AADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA
8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwC
DgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMA
AAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAA
AACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA
4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgE
HAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcA
AAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAA
AAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAA
xSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEI
OAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4A
AAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADF+/8AAAD//2wwLk8AAAAGSURBVAMA9fsY
gNHoCrMAAAAASUVORK5CYII=
```

## File: `reference/390x844-demo.png`
SHA-256: `3e40a9f3dbb53fa731d5b908a43a31dfd36c528fd9360d078d3d59c66b054bd9`

```base64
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
```

## File: `reference/README.md`
SHA-256: `bd7e42d6a466d9352280b9af254dc7b50e459eb23e15c45cee4446b8016b140b`

```markdown
# How a House Stands — screenshot references

Headless Chromium 159.0.8154.6 on Linux; device scale 1, en-US, light color scheme.

- `1440x900-hero.png`: desktop opening.
- `1440x900-scene.png`: desktop plate 03 at 62% progress.
- `390x844-demo.png`: mobile activity with its second comparison selected.
```
