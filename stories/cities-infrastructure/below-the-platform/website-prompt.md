# Below the Platform — Website rebuild prompt

**Scroll / Studies · Vol. 10.01 · Cities & Infrastructure**

Rebuild this finished editorial site in an empty directory. A second line gives riders a route around a closed section.

## Scroll direction

Desktop: a pinned four-plate scene begins at the top of the scroll rail. Each quarter introduces a new plate; the final portion of each interval crossfades to its successor. Scrolling upward reverses the sequence. At widths below 960 px, heights below 680 px, or with reduced motion, the same illustrated steps open in normal document flow. The interactive activity works in both layouts.

1. **Draw one line** — With only one line, a closure in the middle separates the two ends.
2. **Add a crossing route** — A second line gives the system a parallel path.
3. **Mark the transfers** — Two shared stations connect the routes. On a normal day the direct line is simpler.
4. **Close the center** — The direct connection through Central is unavailable. Transfer onto the other line and back after the closure.

## Interactive activity: Compare two trips

Switch between normal service and a Central detour. The controls expose Normal service, Central closed. Keep the accompanying text readout in sync with the illustration.

## Rebuild and verify

1. Use `python3 tools/rebuild.py stories/cities-infrastructure/below-the-platform/website-prompt.md ./rebuilds/below-the-platform` from the collection root, or create the files from the fenced blocks below. Copy the text exactly; decode `base64` blocks into raw bytes. Every block carries a SHA-256. No runtime asset download is required.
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
SHA-256: `b677933e283e9e04ab6b610fbe3a59f4f93fafc35b8bdb8ff38b7bd02c73ff58`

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
  --paper: #1f2f38;
  --ink: #f7f0d9;
  --accent: #a8e0c7;
  --wash: #314855;
  --mat: #243941;
  --light: #fff2c9;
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
SHA-256: `76baff32a9c880e96432347f0578ca5bfbaf0c6fb622891d97c50dca3573ca55`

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
  "title": "Below the Platform",
  "deck": "A second line gives riders a route around a closed section.",
  "layout": "poster",
  "visual": "A network one connection at a time",
  "cover": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#243941\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M60 28L60 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M92 28L92 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M124 28L124 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M156 28L156 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M188 28L188 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 28L220 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M252 28L252 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M284 28L284 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M316 28L316 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M348 28L348 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 28L380 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M412 28L412 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M444 28L444 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M476 28L476 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M508 28L508 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 28L540 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M604 28L604 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M636 28L636 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M668 28L668 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 60L692 60\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 92L692 92\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 124L692 124\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 156L692 156\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 188L692 188\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 220L692 220\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 252L692 252\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 284L692 284\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 316L692 316\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 348L692 348\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 380L692 380\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 412L692 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M106 221H615\" fill=\"none\" stroke=\"#fd9475\" stroke-width=\"15\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M230 145V317H489V145\" fill=\"none\" stroke=\"#90d0b4\" stroke-width=\"13\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"106\" cy=\"221\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"230\" cy=\"221\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"358\" cy=\"221\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"489\" cy=\"221\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"615\" cy=\"221\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"230\" cy=\"319\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"489\" cy=\"319\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><text x=\"104\" y=\"187\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"start\">WEST</text><text x=\"615\" y=\"187\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"end\">EAST</text><text x=\"360\" y=\"401\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">NORMAL SERVICE</text></g>",
  "frames": [
    {
      "title": "Draw one line",
      "note": "With only one line, a closure in the middle separates the two ends.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#243941\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M60 28L60 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M92 28L92 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M124 28L124 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M156 28L156 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M188 28L188 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 28L220 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M252 28L252 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M284 28L284 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M316 28L316 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M348 28L348 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 28L380 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M412 28L412 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M444 28L444 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M476 28L476 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M508 28L508 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 28L540 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M604 28L604 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M636 28L636 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M668 28L668 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 60L692 60\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 92L692 92\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 124L692 124\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 156L692 156\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 188L692 188\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 220L692 220\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 252L692 252\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 284L692 284\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 316L692 316\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 348L692 348\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 380L692 380\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 412L692 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M106 221H615\" fill=\"none\" stroke=\"#fd9475\" stroke-width=\"15\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M230 145V317H489V145\" fill=\"none\" stroke=\"#506269\" stroke-width=\"13\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"106\" cy=\"221\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"230\" cy=\"221\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"358\" cy=\"221\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"489\" cy=\"221\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"615\" cy=\"221\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"230\" cy=\"319\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"489\" cy=\"319\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><text x=\"104\" y=\"187\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"start\">WEST</text><text x=\"615\" y=\"187\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"end\">EAST</text><text x=\"360\" y=\"401\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">MAIN TUNNEL</text></g>"
    },
    {
      "title": "Add a crossing route",
      "note": "A second line gives the system a parallel path.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#243941\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M60 28L60 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M92 28L92 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M124 28L124 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M156 28L156 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M188 28L188 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 28L220 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M252 28L252 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M284 28L284 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M316 28L316 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M348 28L348 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 28L380 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M412 28L412 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M444 28L444 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M476 28L476 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M508 28L508 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 28L540 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M604 28L604 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M636 28L636 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M668 28L668 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 60L692 60\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 92L692 92\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 124L692 124\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 156L692 156\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 188L692 188\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 220L692 220\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 252L692 252\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 284L692 284\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 316L692 316\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 348L692 348\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 380L692 380\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 412L692 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M106 221H615\" fill=\"none\" stroke=\"#fd9475\" stroke-width=\"15\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M230 145V317H489V145\" fill=\"none\" stroke=\"#90d0b4\" stroke-width=\"13\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"106\" cy=\"221\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"230\" cy=\"221\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"358\" cy=\"221\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"489\" cy=\"221\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"615\" cy=\"221\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"230\" cy=\"319\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"489\" cy=\"319\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><text x=\"104\" y=\"187\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"start\">WEST</text><text x=\"615\" y=\"187\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"end\">EAST</text><text x=\"360\" y=\"401\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">SECOND LINE</text></g>"
    },
    {
      "title": "Mark the transfers",
      "note": "Two shared stations connect the routes. On a normal day the direct line is simpler.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#243941\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M60 28L60 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M92 28L92 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M124 28L124 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M156 28L156 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M188 28L188 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 28L220 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M252 28L252 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M284 28L284 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M316 28L316 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M348 28L348 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 28L380 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M412 28L412 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M444 28L444 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M476 28L476 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M508 28L508 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 28L540 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M604 28L604 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M636 28L636 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M668 28L668 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 60L692 60\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 92L692 92\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 124L692 124\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 156L692 156\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 188L692 188\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 220L692 220\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 252L692 252\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 284L692 284\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 316L692 316\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 348L692 348\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 380L692 380\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 412L692 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M106 221H615\" fill=\"none\" stroke=\"#fd9475\" stroke-width=\"15\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M230 145V317H489V145\" fill=\"none\" stroke=\"#90d0b4\" stroke-width=\"13\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"106\" cy=\"221\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"230\" cy=\"221\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"358\" cy=\"221\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"489\" cy=\"221\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"615\" cy=\"221\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"230\" cy=\"319\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"489\" cy=\"319\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><text x=\"104\" y=\"187\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"start\">WEST</text><text x=\"615\" y=\"187\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"end\">EAST</text><text x=\"360\" y=\"401\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">NORMAL SERVICE</text></g>"
    },
    {
      "title": "Close the center",
      "note": "The direct connection through Central is unavailable. Transfer onto the other line and back after the closure.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#243941\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M60 28L60 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M92 28L92 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M124 28L124 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M156 28L156 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M188 28L188 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 28L220 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M252 28L252 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M284 28L284 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M316 28L316 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M348 28L348 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 28L380 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M412 28L412 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M444 28L444 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M476 28L476 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M508 28L508 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 28L540 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M604 28L604 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M636 28L636 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M668 28L668 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 60L692 60\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 92L692 92\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 124L692 124\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 156L692 156\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 188L692 188\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 220L692 220\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 252L692 252\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 284L692 284\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 316L692 316\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 348L692 348\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 380L692 380\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 412L692 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M106 221H615\" fill=\"none\" stroke=\"#6a665f\" stroke-width=\"15\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M230 145V317H489V145\" fill=\"none\" stroke=\"#90d0b4\" stroke-width=\"13\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"106\" cy=\"221\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"230\" cy=\"221\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"358\" cy=\"221\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"489\" cy=\"221\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"615\" cy=\"221\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"230\" cy=\"319\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"489\" cy=\"319\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><path d=\"M344 207L372 235M344 235L372 207\" fill=\"none\" stroke=\"#ff6f62\" stroke-width=\"7\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M106 221H230V319H489V221H615\" fill=\"none\" stroke=\"#fff6cf\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"5 7\"/><text x=\"104\" y=\"187\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"start\">WEST</text><text x=\"615\" y=\"187\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"end\">EAST</text><text x=\"360\" y=\"401\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">DETOUR AT CENTRAL</text></g>"
    }
  ],
  "demoTitle": "Compare two trips",
  "demoIntro": "Switch between normal service and a Central detour.",
  "control": "Service state",
  "options": [
    {
      "title": "Normal service",
      "note": "West to East follows the direct orange line.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#243941\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M60 28L60 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M92 28L92 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M124 28L124 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M156 28L156 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M188 28L188 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 28L220 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M252 28L252 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M284 28L284 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M316 28L316 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M348 28L348 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 28L380 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M412 28L412 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M444 28L444 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M476 28L476 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M508 28L508 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 28L540 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M604 28L604 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M636 28L636 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M668 28L668 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 60L692 60\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 92L692 92\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 124L692 124\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 156L692 156\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 188L692 188\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 220L692 220\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 252L692 252\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 284L692 284\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 316L692 316\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 348L692 348\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 380L692 380\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 412L692 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M106 221H615\" fill=\"none\" stroke=\"#fd9475\" stroke-width=\"15\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M230 145V317H489V145\" fill=\"none\" stroke=\"#90d0b4\" stroke-width=\"13\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"106\" cy=\"221\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"230\" cy=\"221\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"358\" cy=\"221\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"489\" cy=\"221\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"615\" cy=\"221\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"230\" cy=\"319\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"489\" cy=\"319\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><text x=\"104\" y=\"187\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"start\">WEST</text><text x=\"615\" y=\"187\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"end\">EAST</text><text x=\"360\" y=\"401\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">NORMAL SERVICE</text></g>"
    },
    {
      "title": "Central closed",
      "note": "Follow the dashed detour between the two transfer stations.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#243941\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M60 28L60 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M92 28L92 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M124 28L124 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M156 28L156 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M188 28L188 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 28L220 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M252 28L252 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M284 28L284 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M316 28L316 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M348 28L348 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 28L380 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M412 28L412 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M444 28L444 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M476 28L476 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M508 28L508 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 28L540 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M604 28L604 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M636 28L636 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M668 28L668 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 60L692 60\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 92L692 92\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 124L692 124\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 156L692 156\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 188L692 188\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 220L692 220\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 252L692 252\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 284L692 284\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 316L692 316\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 348L692 348\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 380L692 380\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 412L692 412\" fill=\"none\" stroke=\"#8ca1a2\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M106 221H615\" fill=\"none\" stroke=\"#6a665f\" stroke-width=\"15\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M230 145V317H489V145\" fill=\"none\" stroke=\"#90d0b4\" stroke-width=\"13\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"106\" cy=\"221\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"230\" cy=\"221\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"358\" cy=\"221\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"489\" cy=\"221\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"615\" cy=\"221\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"230\" cy=\"319\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><circle cx=\"489\" cy=\"319\" r=\"12\" fill=\"#f8eaca\" stroke=\"#263942\" stroke-width=\"3\"/><path d=\"M344 207L372 235M344 235L372 207\" fill=\"none\" stroke=\"#ff6f62\" stroke-width=\"7\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M106 221H230V319H489V221H615\" fill=\"none\" stroke=\"#fff6cf\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"5 7\"/><text x=\"104\" y=\"187\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"start\">WEST</text><text x=\"615\" y=\"187\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"end\">EAST</text><text x=\"360\" y=\"401\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">DETOUR AT CENTRAL</text></g>"
    }
  ],
  "sources": [],
  "method": "Fictional subway diagram. Lines are schematic, with no geographic distance or travel-time inference.",
  "audio": null,
  "table": null,
  "lab": null,
  "category": "Cities & Infrastructure",
  "volume": "10",
  "issue": "01"
};
```

## File: `tests/behavior.json`
SHA-256: `0be3042297d049b928299c7e9818b1f2b5fae9475d297642ddf54f94fd79ae4e`

```json
{
  "frames": [
    "Draw one line",
    "Add a crossing route",
    "Mark the transfers",
    "Close the center"
  ],
  "options": [
    "Normal service",
    "Central closed"
  ]
}
```

## File: `index.html`
SHA-256: `e378aea851e698eb1d0c5514395512182a41ae5eb6789f0417cb33c3399f0fbb`

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#1f2f38" />
  <meta name="description" content="A second line gives riders a route around a closed section." />
  <title>Below the Platform — Scroll / Studies</title>
</head>
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>
</html>
```

## File: `package.json`
SHA-256: `7535af198c67c888d5de1d6bb46c873f661a54dbfaefb70cdba09a31788afae4`

```json
{
  "name": "scroll-studies-below-the-platform",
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
SHA-256: `832c3ac934796955c27ee1c7e7e38bcb9053eeb90dc40315f0ac144cfb69d345`

```json
{
  "name": "scroll-studies-below-the-platform",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "scroll-studies-below-the-platform",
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
SHA-256: `10df6eb7ae2ff2757e5c502be3edee8d1eb89cce958eb64a245bc686450a6a00`

```base64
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
```

## File: `reference/1440x900-scene.png`
SHA-256: `490a7feb5dc280012c9ae7e88e1d637172f1fadd09a2be68fba35af5c56529a6`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdCUCUdeL/8e/AXMAA
DoJ4gBWYCpZYHuRNJWZph7ZWth1mZVn/rN3VbTdbu9a2st1f2ambZmVZuWlbuplaeaSFaQEleAQV
4AGDIMxwzAzH/ztc4gEzXA888H7t5MLwnXlmnu9zfT/P83y/2n4jLxUAAAAAAABq5iUAAAAAAABU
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
BwAAAgAAAGpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgA
AAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAA
AACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAA
qB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpH
wAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAA
AAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAA
AABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAA
UD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSP
gAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AA
AAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAA
AACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAA
oHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKge
AQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8AB
AAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAA
AAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAA
QPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9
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
BlZtdQvn3jrJw5efdatLutHFqb4Pjkp3J3W8vNv/O8pz4I0XOPRrtjx/Ltw5/5yucs9n3gmbbGAv
+3Db3X9bOemuf2Ydy2u8vOf7s6b6LtnNcI96vXbsxf1FZ9dxagTo4CqrruOo+3XR6x//efF7nvQ5
+t8v997whyX1RwRgiLt24a3V6g0nb0B44z9f3ffEm550Ubnx62TZxKo7zhb0ctcx6PQ6re7k+bz/
W/nZn55918NV8qY/vlR/1OdK1skOpqKysq5SjlpO3Dzv5ZXrtrvtOj0nr+C55etnP7b8ZLpRKdsT
VG67MfoY669cb/xnq9zq/nQo0+0Lz7bVpR6h/is4StwF1SHm5tyS14pCuwcY9G76Kzr4m/sdbTd/
X0/OnHc+aZmWBS+sfeuZuxop03Y373yTmHb/793cg33JkIgvvk0RXUb71gjQ8VVqXIfLXrX3qsgj
MPkYMTgiftTgCSMHnXajuEw0vvx234ZtP2TXG6i70nUdSIVg3I124h9gsuSU1tXg198fkI+YgX3j
R104cfSFPYNPGdTmwC9HvvhG1mBi5rHj9Z+nvdRx+Af651mOazQ1Z7w27/pRPhpaJWWz6stvU/63
PfFITn7dk9UNYIbC6WhkjciMw6tSVFdNga3kXyv/J0PJq8YNuXRE9MiLTrlDvKjE/lVCitzebvnm
p/rPV1RW99hA5ban0/abbre6ciVdv/WH07e6lew34aL6gKOo2M0Nq717tPPoep50XhDoQZl5s67o
FuAnuqRdP7jpH9tthNRsCcnpVlupv8nYSJnfTRy2bssPKT+3aAi6uBEDZJIy/cFXhRq0Y40A6qBx
HWl5aU5eQrg7OV0+Fr3+cYDJJ9jsH+Dnk5NXWL8FVaeqKcXRdns7owarhzN7fsUGk68xJMg/0ORr
ybfm5hfaz7hFseqcciXH2R2KDCcqG10l/f2MuflWWaeOs1eoIN3omDSumq1e4WoqqNBW8v7/vpEP
UXWWMSQo0Ol0Wk7Y8s52J7jrtWxtOwgPtrq5J+RW11pqP/22HSJI1Kf+gKPETcAhG1oP333ls//+
TLST+iflGtL/HDeda1zQv8+NV8UK1YofNejGK4e/u/7brxL2N+Pll18S3XgBmUGINvPp1sSbpzR2
C73Jz7j0iduun/tKzvHm3D7tijZuvnyIsp1WqLpGAHXQaMorKzSus8anHHLJg2/5OOsrqo7Sq67e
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
6FiUoJKSTC43Mj4+HiUllUplMulsNhclqLi4KJUqGhkZiRKUTqfHCqIETesKPakPKUoVFafTuVw2
SlBxcToVRSOjia7QTCYzGm+fia7QVLxCCxtLcltoUVFRcXFxLpfoFhpvLPHf7GjSK7Qk3ieMjye3
QuO90MG9X5IrtDhepyMjCa/QTFyw8fYSJaikpKSw90t2habT2aT3fsXxYXRmDmep4z3x9h3OctN+
ehIfHw8c6E7ytOedLx0BwMyITwcTrvln4hOIkdxYgqlKfHIWnypls4meEcbnSUVFUcIzjZc0XqEJ
VxQnzgiTPA2NF7MoXZzw321paXwinkp4pvHf7UicqSQYk8XVmIOn+Mmdi8eLGdeHEy7bVFHR+Nh4
0nu/TCZem0lWwuOCLQQcie6IMpn4DylKuGzjVGVsLPnDWcnbdDhLeCefSn4LfVsPZ5KIGSfgAGBG
xJXS+Fje19cfJWju3LmDA0NJnrWUZDJz5pQmvJgVFXPjK8QJzzS+nDg8PDwwMBglJa7GxEva3z+Q
ZJ2ttLQ0XtKEyzY+v48r/wnPdM6cOUNDw0NDQ1FS4sWcO7e8v78/yVP8srI5xenihMs2rj7FO8CE
Z1peXhavzeHh5OKGuDIczzTxxSxPpZLe5cbhUVwDj/90owTNmsNZ/g9p1hzOBhNuBzQ76YMDAAAA
CJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInmFiAQBmiXTjr/7e/7p+aTzVu/Nv
fumuLS8fHCW2ZNGKP7rvN9ZXDzz1udtvebLn0FijJbUXfOi6y69qrKtfXB71dbY073787x99cNu+
w4ORLlrxxfwbj5xLrqers7V528YHnnp6z8jBB8ve+4k7739fTTzV0/TQL/zOc62Hhr+cf8Fn77v1
2sX5Nz5//103bm4/YqTTdMM1t/7tR5aVRtHwS5t+4eNPNx8zaGam8qrb77x3TdVw00NXH/mZpyt9
buOaj35w3dr6moUVmfiLdbS/9mpL61PPPP3w1vbeg3Ope98tf/vbyyuP8xGHF/Pkiqik9uKv3Hfj
2oo3F0Lh2fr3fPW+Gy4sGdhy712/9ti+bKb2E/fdueG8qWfd8cyXrv70zs5jHp27+Krrrrymsa5h
6TkLK6Lhvs69ba3feuybG5/Z05mbmMW6b9x33YqSqT8z6tp+y0f/7PHXI4B3Mi04AABmnXnn/8RP
LfkhF7pqGq/86h/fetsVy89fXF7aN1BaUXP+qjW33f17X7mubt6J3peprD5nxZprv/K1Oz976YI3
15cr61euXnx41jUNKy9cfLxPqmpcU1tamCxdurJxcTJX5spW/+qtj/7xDdc2xkFAZrivuyObWbh4
6Yo1l952+80bzp+W7zBFEWXbW7e0xElDpmFV3ZLMsW9YUr+8IX5dds+W5u5sdMpK6ld9ceOn7r1+
zdrz44XK9fTl4rVZf/7qD93ygWuWut4JnDns0QAAZp+SpVeuW/JQ88u9x3vB/GUf+81rL6yOhr/3
7B1/8shjzYPR/Nr1H/zA3T9bv/amD3+s+TOfbho84tW5nQ985pc37clG6Zr6pWsvXXfztavrS865
9iPXbW/ZuPlwO44o6huIKuoub6zavGeiGUjZijXLl0QDPdnyyjdlISWL6y6vL8+3d8hmKitqL284
9K4ZVPPjV999/bLKKPfSEw/d8cD2pv3xl48Xqn7d+is/tKZsijf07fqDj967ac/hB6qqKsfGxnp7
+45+3Q8rolzn9h1tw431lfXL66q3tR7VVqKyblVtZRSvi1072wuFmdvz+f9+0+cnvvClNz96++qF
2bYv/tbn7395YIpvOH/Z7b+/YX2cInXt2nj/Iw9uzTfZKJlfe/kVV978vqrhY1/d/din7rr12Z4I
IEBacAAAzDLZ7jjXePdPXLhi/nFfcm7jxevy97J0Pvb1Rzc3D8axQnb/ns1ff/Sx9vjBc65av6wm
M+X7RjpbWjf/+Vc/cv8L+Spy9bKrGqqODC46Wnbt7CvPhxoTb59ft66xZrht1/PtU3zWwvqVDRVR
1Lb94a2dUVTesKZuYSaaYWUNl62sj6KeHQ/deu+2QroxsVC7N/3JvT/9y/dufGkkOl3HK6KRvU27
W/KP1K6tPTpJmVuztj5/d8/e5t2t/dEpSjdec8018arMttxz58bPPzt5Q0q8Nh/f9Gfv3/DFzW2n
v0QA7xQCDgCAWaZ919MvDUaLGq9vrDxOlwtlDauWLcy/cvfTzUdczN/f+nRTvm+HhQ3L89HDccV1
9V3N+bYW5TW15aVHPrN/91PNA5UNk3epFO5PybXs2PXqmxtmZCob1uS/w97mFx7f2tqRn+nKFdXR
zMqUn7u4PP7d076v4809euQGe6etm48piqi3bWdTW/z7nMbGmiNvApq3dFlj/i6e17bveK03OkXz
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
5rOGF3Z2RdPj+EXU01KYy3mrr18Tx0ndO3e0nkafnyNNmzdvjldlSf1td234xKW1NYVEo2T+4nXX
3fx/Nv7GNUv1zQGcOezRAABmsVzPlid27V2zZskxj+/fvfGBZ1fffWn94tW3//Hq2/oGSismO3Fo
+ftNG09ioNbWHU8/3rbyQ0vPuebalQ83vRCdpIraSxryfW20NO9+0yAsI63xg1F9ffWydfWVj79+
uNZf2njDE9+8YYpP2/vkr97x9Jbo1JRWLL382hsvvzaeHOjoiiqrJ/pVjTOXrZ//+guvHpPsVCz/
5Nce+OSbP6V966999GtPn7DlxdFFtK314Cdnu/ZsaRm4vLqqvjrfu+qW5oFjx3jN1H7ivjs3nHfE
IyVLb/3Sn95amOx45ktXf3pn56Gn9u/+1Kc3zrtrw/rFyzfcvnxDvMr7osqKQs6RbXn82C9Vtf72
L6y//c1f9rUHP/6ZT8/oAL0Ap00LDgCAWa1zsrHGsV7d9pcf+OhXH97xWn6c0UK6Mdy268HP3fWB
+1/sPJkRPfa3bN68q6fQQuGa80+2EceC+pUXLi58qYMDxB6pt+3F7YUeJVasqa2JZsLgzq//2S0P
PPtUU1tHPlQoX1hIN4bbWx554J4rNnxtc8v03J8y6XhFlOtu2rFnYiDeKVqynLpsy45bN9x+y8Nb
t7z0WkdfppBuDOx9afuD9/7l5rZpXSKAt1XqvIsuiwBgus2ff1Yul+vr648StGjR2V1d++P5Rkkp
yWTmV5/1+usdUYIqKuam0+kDB7qjBFVXzx8aGhoYSO76bSqVX6EdHftGR0ejpJSWllZWzuvo6IwS
FM8xlUp1d5/GXQinrqZmQbx5xus0SkpRUdHZZ9e88UbH2Nh4lJSysjnlc8v3dU7XXSUnpaqqcmxs
rLe3L0pQXLbxn9DwcDZKSrwXqqmpbm9/I0pQeXn5nDml8X4+SlB8OMtmc/39DmfTz+GMaacFBwAA
ABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAA
EDwBBwAAABA8AQcAAAAQPAEHAAAAELzUeRddFgHAdKtZuCBdXBwBADADxsfHOzr2jY2NRRyUjgBg
BvR096ZSqfFkD7rpdHpkZCRKUipVXFw8muxMU0VFcdmOjY5GCSoqLo5PpJJeoZn0SC7Zsk2lit6e
FRqNjSZatsXp4viceHxsPErQ27BCi2Kp0ZGEN5ai8fEo4Y2lOJ0ejfcJ42f+Cp0tez+Hsxlzhh3O
pBvH0IIDAAAACJ4+OAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAA
AIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAA
gOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA
4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDg
CTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJ
OAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4
AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgA
AACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAA
AIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAA
gOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA
4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDg
CTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJ
OAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4
AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgA
AACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAA
AIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAA
gOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA
4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDg
CTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJ
OAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4
AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgA
AACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAA
AIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAA
gOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA
4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDg
CTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJ
OAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4P0HAAAA//9JeXiLAAAABklEQVQDAFnS
LzZTzGfsAAAAAElFTkSuQmCC
```

## File: `reference/390x844-demo.png`
SHA-256: `21dd88cfc24478b69c34097ac9a3ad29925afbfa66a1cbe8e996358b8093b36d`

```base64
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
```

## File: `reference/README.md`
SHA-256: `bc5fe30f97a02412e343b8aa1a50dbe2ef4649073ba74277ead2cb26fab875ff`

```markdown
# Below the Platform — screenshot references

Headless Chromium 159.0.8154.6 on Linux; device scale 1, en-US, light color scheme.

- `1440x900-hero.png`: desktop opening.
- `1440x900-scene.png`: desktop plate 03 at 62% progress.
- `390x844-demo.png`: mobile activity with its second comparison selected.
```
