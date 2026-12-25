# A Vessel in Pieces — Website rebuild prompt

**Scroll / Studies · Vol. 11.02 · History & Archaeology**

Rebuild this finished editorial site in an empty directory. A display can show the shape of a pot without pretending every part survived.

## Scroll direction

Desktop: a pinned four-plate scene begins at the top of the scroll rail. Each quarter introduces a new plate; the final portion of each interval crossfades to its successor. Scrolling upward reverses the sequence. At widths below 960 px, heights below 680 px, or with reduced motion, the same illustrated steps open in normal document flow. The interactive activity works in both layouts.

1. **Record each fragment** — Photograph and number sherds before any treatment. The records preserve the starting state.
2. **Compare the edges** — Look for matching breaks and consistent curvature. Not every piece found nearby belongs to the same object.
3. **Dry-fit the joins** — Test likely fits without adhesive. A tempting join can still misalign the vessel profile.
4. **Make losses visible** — A support or fill can suggest the outline. A contrasting color makes it possible to distinguish what survives.

## Interactive activity: Separate the reconstruction

Show fragments, their fitted arrangement, or the display with a distinguishable fill. The controls expose Fragments only, Dry fit, Display fill. Keep the accompanying text readout in sync with the illustration.

## Rebuild and verify

1. Use `python3 tools/rebuild.py stories/history-archaeology/a-vessel-in-pieces/website-prompt.md ./rebuilds/a-vessel-in-pieces` from the collection root, or create the files from the fenced blocks below. Copy the text exactly; decode `base64` blocks into raw bytes. Every block carries a SHA-256. No runtime asset download is required.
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
SHA-256: `5c93e33b37d94a0b7fe61642b655eae54632a218794ed4c003b2d8280a8edd13`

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
  --paper: #f5e7d9;
  --ink: #483238;
  --accent: #884435;
  --wash: #e8cdb6;
  --mat: #483238;
  --light: #fff0da;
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
SHA-256: `548fff0dd11144b891eedb9bd3b969e4c6fabd21b83b3c00dc72af0ab1836cb9`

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
  "title": "A Vessel in Pieces",
  "deck": "A display can show the shape of a pot without pretending every part survived.",
  "layout": "feature",
  "visual": "Separate evidence from reconstruction",
  "cover": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#483238\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M62 28L62 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M96 28L96 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M130 28L130 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M164 28L164 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M198 28L198 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M232 28L232 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M266 28L266 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 28L300 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M334 28L334 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M368 28L368 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M402 28L402 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M436 28L436 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M470 28L470 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M504 28L504 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M538 28L538 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M606 28L606 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 28L640 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M674 28L674 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 62L692 62\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 96L692 96\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 130L692 130\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 164L692 164\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 198L692 198\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 232L692 232\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 266L692 266\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 300L692 300\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 334L692 334\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 368L692 368\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 402L692 402\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(360 199) scale(1.22)\" opacity=\"1\"><path d=\"M-126 -91Q0 -106 118 -91L91 53L63 105Q0 121 -64 105Z\" fill=\"#dfc496\" stroke=\"#f7ca9b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"5 7\"/><g transform=\"translate(0 0)\" opacity=\"1\"><path d=\"M-122 -88L-33 -94L-17 -28L-52 13L-100 -17Z\" fill=\"#bb7657\" stroke=\"#492e36\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(0 0)\" opacity=\"1\"><path d=\"M-29 -92L114 -88L109 -29L55 18L-16 -28Z\" fill=\"#a85d47\" stroke=\"#492e36\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(0 0)\" opacity=\"1\"><path d=\"M-104 -19L-51 14L-13 62L-35 112L-64 101Z\" fill=\"#d29367\" stroke=\"#492e36\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(0 0)\" opacity=\"1\"><path d=\"M-13 62L54 18L92 42L61 101L-35 112Z\" fill=\"#b56b51\" stroke=\"#492e36\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g></g><text x=\"360\" y=\"400\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">FILL IN PALE OCHRE</text></g>",
  "frames": [
    {
      "title": "Record each fragment",
      "note": "Photograph and number sherds before any treatment. The records preserve the starting state.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#483238\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M62 28L62 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M96 28L96 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M130 28L130 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M164 28L164 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M198 28L198 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M232 28L232 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M266 28L266 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 28L300 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M334 28L334 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M368 28L368 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M402 28L402 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M436 28L436 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M470 28L470 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M504 28L504 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M538 28L538 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M606 28L606 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 28L640 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M674 28L674 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 62L692 62\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 96L692 96\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 130L692 130\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 164L692 164\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 198L692 198\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 232L692 232\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 266L692 266\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 300L692 300\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 334L692 334\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 368L692 368\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 402L692 402\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(360 199) scale(1.22)\" opacity=\"1\"><g transform=\"translate(-67 -34)\" opacity=\"1\"><path d=\"M-122 -88L-33 -94L-17 -28L-52 13L-100 -17Z\" fill=\"#bb7657\" stroke=\"#492e36\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(68 -34)\" opacity=\"1\"><path d=\"M-29 -92L114 -88L109 -29L55 18L-16 -28Z\" fill=\"#a85d47\" stroke=\"#492e36\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(-67 40)\" opacity=\"1\"><path d=\"M-104 -19L-51 14L-13 62L-35 112L-64 101Z\" fill=\"#d29367\" stroke=\"#492e36\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(68 40)\" opacity=\"1\"><path d=\"M-13 62L54 18L92 42L61 101L-35 112Z\" fill=\"#b56b51\" stroke=\"#492e36\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g></g><text x=\"360\" y=\"400\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">SEPARATE SHERDS</text></g>"
    },
    {
      "title": "Compare the edges",
      "note": "Look for matching breaks and consistent curvature. Not every piece found nearby belongs to the same object.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#483238\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M62 28L62 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M96 28L96 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M130 28L130 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M164 28L164 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M198 28L198 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M232 28L232 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M266 28L266 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 28L300 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M334 28L334 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M368 28L368 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M402 28L402 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M436 28L436 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M470 28L470 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M504 28L504 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M538 28L538 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M606 28L606 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 28L640 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M674 28L674 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 62L692 62\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 96L692 96\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 130L692 130\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 164L692 164\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 198L692 198\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 232L692 232\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 266L692 266\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 300L692 300\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 334L692 334\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 368L692 368\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 402L692 402\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(360 199) scale(1.22)\" opacity=\"1\"><g transform=\"translate(-67 -34)\" opacity=\"1\"><path d=\"M-122 -88L-33 -94L-17 -28L-52 13L-100 -17Z\" fill=\"#bb7657\" stroke=\"#492e36\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(68 -34)\" opacity=\"1\"><path d=\"M-29 -92L114 -88L109 -29L55 18L-16 -28Z\" fill=\"#a85d47\" stroke=\"#492e36\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(-67 40)\" opacity=\"1\"><path d=\"M-104 -19L-51 14L-13 62L-35 112L-64 101Z\" fill=\"#d29367\" stroke=\"#492e36\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(68 40)\" opacity=\"1\"><path d=\"M-13 62L54 18L92 42L61 101L-35 112Z\" fill=\"#b56b51\" stroke=\"#492e36\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g></g><text x=\"360\" y=\"400\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">GROUP BY EDGE</text></g>"
    },
    {
      "title": "Dry-fit the joins",
      "note": "Test likely fits without adhesive. A tempting join can still misalign the vessel profile.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#483238\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M62 28L62 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M96 28L96 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M130 28L130 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M164 28L164 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M198 28L198 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M232 28L232 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M266 28L266 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 28L300 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M334 28L334 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M368 28L368 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M402 28L402 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M436 28L436 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M470 28L470 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M504 28L504 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M538 28L538 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M606 28L606 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 28L640 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M674 28L674 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 62L692 62\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 96L692 96\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 130L692 130\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 164L692 164\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 198L692 198\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 232L692 232\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 266L692 266\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 300L692 300\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 334L692 334\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 368L692 368\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 402L692 402\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(360 199) scale(1.22)\" opacity=\"1\"><path d=\"M-126 -91Q0 -106 118 -91L91 53L63 105Q0 121 -64 105Z\" fill=\"none\" stroke=\"#f7ca9b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"5 7\"/><g transform=\"translate(0 0)\" opacity=\"1\"><path d=\"M-122 -88L-33 -94L-17 -28L-52 13L-100 -17Z\" fill=\"#bb7657\" stroke=\"#492e36\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(0 0)\" opacity=\"1\"><path d=\"M-29 -92L114 -88L109 -29L55 18L-16 -28Z\" fill=\"#a85d47\" stroke=\"#492e36\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(0 0)\" opacity=\"1\"><path d=\"M-104 -19L-51 14L-13 62L-35 112L-64 101Z\" fill=\"#d29367\" stroke=\"#492e36\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(0 0)\" opacity=\"1\"><path d=\"M-13 62L54 18L92 42L61 101L-35 112Z\" fill=\"#b56b51\" stroke=\"#492e36\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g></g><text x=\"360\" y=\"400\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">DRY FIT</text></g>"
    },
    {
      "title": "Make losses visible",
      "note": "A support or fill can suggest the outline. A contrasting color makes it possible to distinguish what survives.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#483238\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M62 28L62 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M96 28L96 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M130 28L130 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M164 28L164 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M198 28L198 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M232 28L232 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M266 28L266 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 28L300 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M334 28L334 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M368 28L368 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M402 28L402 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M436 28L436 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M470 28L470 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M504 28L504 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M538 28L538 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M606 28L606 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 28L640 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M674 28L674 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 62L692 62\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 96L692 96\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 130L692 130\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 164L692 164\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 198L692 198\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 232L692 232\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 266L692 266\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 300L692 300\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 334L692 334\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 368L692 368\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 402L692 402\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(360 199) scale(1.22)\" opacity=\"1\"><path d=\"M-126 -91Q0 -106 118 -91L91 53L63 105Q0 121 -64 105Z\" fill=\"#dfc496\" stroke=\"#f7ca9b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"5 7\"/><g transform=\"translate(0 0)\" opacity=\"1\"><path d=\"M-122 -88L-33 -94L-17 -28L-52 13L-100 -17Z\" fill=\"#bb7657\" stroke=\"#492e36\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(0 0)\" opacity=\"1\"><path d=\"M-29 -92L114 -88L109 -29L55 18L-16 -28Z\" fill=\"#a85d47\" stroke=\"#492e36\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(0 0)\" opacity=\"1\"><path d=\"M-104 -19L-51 14L-13 62L-35 112L-64 101Z\" fill=\"#d29367\" stroke=\"#492e36\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(0 0)\" opacity=\"1\"><path d=\"M-13 62L54 18L92 42L61 101L-35 112Z\" fill=\"#b56b51\" stroke=\"#492e36\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g></g><text x=\"360\" y=\"400\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">FILL IN PALE OCHRE</text></g>"
    }
  ],
  "demoTitle": "Separate the reconstruction",
  "demoIntro": "Show fragments, their fitted arrangement, or the display with a distinguishable fill.",
  "control": "Object view",
  "options": [
    {
      "title": "Fragments only",
      "note": "Four illustrated sherds shown without reconstruction.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#483238\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M62 28L62 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M96 28L96 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M130 28L130 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M164 28L164 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M198 28L198 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M232 28L232 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M266 28L266 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 28L300 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M334 28L334 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M368 28L368 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M402 28L402 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M436 28L436 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M470 28L470 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M504 28L504 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M538 28L538 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M606 28L606 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 28L640 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M674 28L674 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 62L692 62\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 96L692 96\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 130L692 130\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 164L692 164\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 198L692 198\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 232L692 232\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 266L692 266\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 300L692 300\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 334L692 334\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 368L692 368\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 402L692 402\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(360 199) scale(1.22)\" opacity=\"1\"><g transform=\"translate(-67 -34)\" opacity=\"1\"><path d=\"M-122 -88L-33 -94L-17 -28L-52 13L-100 -17Z\" fill=\"#bb7657\" stroke=\"#492e36\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(68 -34)\" opacity=\"1\"><path d=\"M-29 -92L114 -88L109 -29L55 18L-16 -28Z\" fill=\"#a85d47\" stroke=\"#492e36\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(-67 40)\" opacity=\"1\"><path d=\"M-104 -19L-51 14L-13 62L-35 112L-64 101Z\" fill=\"#d29367\" stroke=\"#492e36\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(68 40)\" opacity=\"1\"><path d=\"M-13 62L54 18L92 42L61 101L-35 112Z\" fill=\"#b56b51\" stroke=\"#492e36\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g></g><text x=\"360\" y=\"400\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">SEPARATE SHERDS</text></g>"
    },
    {
      "title": "Dry fit",
      "note": "The positions suggest a vessel but leave gaps.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#483238\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M62 28L62 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M96 28L96 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M130 28L130 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M164 28L164 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M198 28L198 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M232 28L232 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M266 28L266 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 28L300 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M334 28L334 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M368 28L368 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M402 28L402 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M436 28L436 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M470 28L470 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M504 28L504 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M538 28L538 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M606 28L606 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 28L640 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M674 28L674 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 62L692 62\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 96L692 96\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 130L692 130\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 164L692 164\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 198L692 198\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 232L692 232\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 266L692 266\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 300L692 300\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 334L692 334\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 368L692 368\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 402L692 402\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(360 199) scale(1.22)\" opacity=\"1\"><path d=\"M-126 -91Q0 -106 118 -91L91 53L63 105Q0 121 -64 105Z\" fill=\"none\" stroke=\"#f7ca9b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"5 7\"/><g transform=\"translate(0 0)\" opacity=\"1\"><path d=\"M-122 -88L-33 -94L-17 -28L-52 13L-100 -17Z\" fill=\"#bb7657\" stroke=\"#492e36\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(0 0)\" opacity=\"1\"><path d=\"M-29 -92L114 -88L109 -29L55 18L-16 -28Z\" fill=\"#a85d47\" stroke=\"#492e36\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(0 0)\" opacity=\"1\"><path d=\"M-104 -19L-51 14L-13 62L-35 112L-64 101Z\" fill=\"#d29367\" stroke=\"#492e36\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(0 0)\" opacity=\"1\"><path d=\"M-13 62L54 18L92 42L61 101L-35 112Z\" fill=\"#b56b51\" stroke=\"#492e36\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g></g><text x=\"360\" y=\"400\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">DRY FIT</text></g>"
    },
    {
      "title": "Display fill",
      "note": "Pale ochre represents added material.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#483238\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M62 28L62 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M96 28L96 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M130 28L130 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M164 28L164 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M198 28L198 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M232 28L232 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M266 28L266 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 28L300 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M334 28L334 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M368 28L368 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M402 28L402 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M436 28L436 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M470 28L470 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M504 28L504 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M538 28L538 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M606 28L606 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 28L640 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M674 28L674 412\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 62L692 62\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 96L692 96\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 130L692 130\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 164L692 164\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 198L692 198\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 232L692 232\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 266L692 266\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 300L692 300\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 334L692 334\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 368L692 368\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 402L692 402\" fill=\"none\" stroke=\"#ba8d72\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(360 199) scale(1.22)\" opacity=\"1\"><path d=\"M-126 -91Q0 -106 118 -91L91 53L63 105Q0 121 -64 105Z\" fill=\"#dfc496\" stroke=\"#f7ca9b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"5 7\"/><g transform=\"translate(0 0)\" opacity=\"1\"><path d=\"M-122 -88L-33 -94L-17 -28L-52 13L-100 -17Z\" fill=\"#bb7657\" stroke=\"#492e36\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(0 0)\" opacity=\"1\"><path d=\"M-29 -92L114 -88L109 -29L55 18L-16 -28Z\" fill=\"#a85d47\" stroke=\"#492e36\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(0 0)\" opacity=\"1\"><path d=\"M-104 -19L-51 14L-13 62L-35 112L-64 101Z\" fill=\"#d29367\" stroke=\"#492e36\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(0 0)\" opacity=\"1\"><path d=\"M-13 62L54 18L92 42L61 101L-35 112Z\" fill=\"#b56b51\" stroke=\"#492e36\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g></g><text x=\"360\" y=\"400\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">FILL IN PALE OCHRE</text></g>"
    }
  ],
  "sources": [
    [
      "Historic England: Archaeological conservation",
      "https://historicengland.org.uk/research/methods/archaeology/archaeological-conservation/"
    ]
  ],
  "method": "Illustrative practice example, not instructions for treating a historic object.",
  "audio": null,
  "table": null,
  "lab": null,
  "category": "History & Archaeology",
  "volume": "11",
  "issue": "02"
};
```

## File: `tests/behavior.json`
SHA-256: `457e91121219a028f992553983a76a737b6b96f8929e6316fc3ebd1eb0730e0c`

```json
{
  "frames": [
    "Record each fragment",
    "Compare the edges",
    "Dry-fit the joins",
    "Make losses visible"
  ],
  "options": [
    "Fragments only",
    "Dry fit",
    "Display fill"
  ]
}
```

## File: `index.html`
SHA-256: `7505a2bd7bd934c0230d364ade7850ed0b605aab482563fe2f212c2d4b593d5c`

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#f5e7d9" />
  <meta name="description" content="A display can show the shape of a pot without pretending every part survived." />
  <title>A Vessel in Pieces — Scroll / Studies</title>
</head>
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>
</html>
```

## File: `package.json`
SHA-256: `ebce82db3769f3968cab34ae7fccfb8ac15b631031ebb4935893ed745f9d61bb`

```json
{
  "name": "scroll-studies-a-vessel-in-pieces",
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
SHA-256: `61f2f4f0c20ce1d0674aed202d5ef7667cd2a88603b2c170815f04de4922ef6b`

```json
{
  "name": "scroll-studies-a-vessel-in-pieces",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "scroll-studies-a-vessel-in-pieces",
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
SHA-256: `a91734d7f01eecb3fc5ecfd4790040d429ce40f569347e3edaa65299644175e4`

```base64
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
AAAAAACMh4ADAAAAAAAAABgPAQcAAAAAAAAAMB4CDgAAAAAAAABgPAQcAAAAAAAAAMB4CDgAAAAA
AAAAgPEQcAAAAAAAAAAA4yHgAAAAAAAAAADGQ8ABAAAAAAAAAIyHgAMAAAAAAAAAGA8BBwAAAAAA
AAAwHgIOAAAAAAAAAGA8BBwAAAAAAAAAwHgIOAAAAAAAAACA8RBwAAAAAAAAAADjIeAAAAAAAAAA
AMZDwAEAAAAAAAAAjIeAAwAAAAAAAAAYDwEHAAAAAAAAADAeAg4AAAAAAAAAYDwEHAAAAAAAAADA
eAg4AAAAAAAAAIDxEHAAAAAAAAAAAOMh4AAAAAAAAAAAxkPAAQAAAAAAAACMh4ADAAAAAAAAABgP
AQcAAAAAAAAAMB4CDgAAAAAAAABgPAQcAAAAAAAAAMB4CDgAAAAAAAAAgPEQcAAAAAAAAAAA4yHg
AAAAAAAAAADGQ8ABAAAAAAAAAIyHgAMAAAAAAAAAGA8BBwAAAAAAAAAwHgIOAAAAAAAAAGA8BBwA
AAAAAAAAwHgIOAAAAAAAAACA8RBwAAAAAAAAAADjIeAAAAAAAAAAAMZDwAEAAAAAAAAAjIeAAwAA
AAAAAAAYDwEHAAAAAAAAADAeAg4AAAAAAAAAYDwEHAAAAAAAAADAeAg4AAAAAAAAAIDxEHAAAAAA
AAAAAOMh4AAAAAAAAAAAxkPAAQAAAAAAAACMh4ADAAAAAAAAABgPAQcAAAAAAAAAMB4CDgAAAAAA
AABgPAQcAAAAAAAAAMB4CDgAAAAAAAAAgPEQcAAAAAAAAAAA4yHgAAAAAAAAAADGQ8ABAAAAAAAA
AIyHgAMAAAAAAAAAGA8BBwAAAAAAAAAwHgIOAAAAAAAAAGA8BBwAAAAAAAAAwHgIOAAAAAAAAACA
8RBwAAAAAAAAAADjIeAAAAAAAAAAAMZDwAEAAAAAAAAAjIeAAwAAAAAAAAAYDwEHAAAAAAAAADAe
Ag4AAAAAAAAAYDwEHAAAAAAAAADAeAg4AAAAAAAAAIDxEHAAAAAAAAAAAOMh4AAAAAAAAAAAxkPA
AQAAAAAAAACMh4ADAAAAAAAAABgPAQcAAAAAAAAAMB4CDgAAAAAAAABgPAQcAAAAAAAAAMB4CDgA
AAAAAAAAgPEQcAAAAAAAAAAA4yHgAAAAAAAAAADGQ8ABAAAAAAAAAIyHgAMAAAAAAAAAGA8BBwAA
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
thcS/vZ/PyWOjaddSgIdHD100p5mY8ePpv8+v+bJrhqoVKrlNz9EHO1sWsY/3vrEStlLTy+PVU89
MCohltghKCTwiWcfXHjD7P9+8g3NTTptQ+/r9Zff++tLT9h5m+0YDAbak0/ZfchKm1EJcauefsDT
7qKt4yYk0FNxUekH7/y7sMAxk2gqK6pfX/NeeZm1aSn/d++tS/6ygNjBXeK27PYbZ8ye+s3/fjx6
qMspOV9/8aNarf7LrTcQ+1RX1dCrdHXp5KnjH37i3m6VHaFJBz0dPnj83x9+2d21bOB6gI4KQN9i
sVrneqTnNxBnokfyJ8b6PXtLTNxgj7Zbm7SGjScrfjtVoVTbmB29M6O6vKH5L4dYLLhOFoXtLrqf
p0yJfvnlpTExga0bm3TGfQXy/QVylU5PHK1Kqd2WJWtNN7hczsqVyX2TbkhlKpmsV4XZAeAa9tXn
P0gbZK0/isQuD666+5ufPqHdUZpxDIkIsyz7KhK5+Af4RUVHzFs084W1T37+3YdzF8yweeNSqexP
TKrvjFaj3fnnPpvNwiMHe3n3Q3XwosKSt9/4l5V0gyZf//j49e4mEZFR4W+++yJ9F3XVgKZm77/1
cV1tT0L5775cbz3duOu+29a8/qxn95ekCQkN+uenbybPnkJ6Td2kfu0la+kGj8/7+z9esjPdaOXt
4/nM84/S300rbX787tfTp9KJfT76x+ddDS+aMy/5qdWP9KyoKk1G/vHxaxL3fi6aCwMQAg6AvmVa
S6X5rGWWCnEyNxFv+ewh982LkIivyibyapRf7C8+WyDtaoW21Jz6zPLmkuw8HmfVqtmenmICXZB4
iGgAtGLFFDfXKwMsC6XazZdkOXWOPLxQ2KDZmd3YuiKwSCR45pn5I0eGkT5RWorhGwDQuZPHTh/a
n9r647TkCZ9+8d6c+TP4AhtliVxdxSsfvfut99fQM9Zb7t97mEAHhw6kyhttF2Gdb7XL6iS0E/7O
6x/RCKarBt6+Xq+9/YKHR08KYwuEgpffeM5KYRGlsulf731OuulM2jnrg5WW3Lzgxpvmk1549In7
xk9IJL3zyYf/s1JSlB78eH7Nk8NihpIeeeDhu6zX2vjk/c/tKf1Lc5CLFzqvDhMUHHDvQ3eSXggM
8l/71mqxWEQA2kDAAdDnnLmWSleiQtyfuyVmapwfu6VAAw1a9EayL7Pum8MldYr2Y4OzKxSpOVcG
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
AAAAAAAAAMDuIeAAAAAAAAAAALuHgAMAAAAAAAAA7B4CDgAAAAAAAACwewg4AAAAAAAAAMDuIeAA
AAAAAAAAALuHgAMAAAAAAAAA7B4CDgAAAAAAAACwewg4AAAAAAAAAMDuIeAAAAAAAAAAALuHgAMA
AAAAAAAA7B4CDgAAAAAAAACwewg4AAAAAAAAAMDuIeAAAAAAAAAAALuHgAMAAAAAAAAA7B4CDgAA
AAAAAACwewg4AAAAAAAAAMDuIeAAAAAAAAAAALuHgAMAAAAAAAAA7B4CDgAAAAAAAACwewg4AAAA
AAAAAMDuIeAAAAAAAAAAALuHgAMAAAAAAAAA7B4CDgAAAAAAAACwewg4AAAAAAAAAMDuIeAAAAAA
AAAAALuHgAMAAAAAAAAA7B4CDgAAAAAAAACwewg4AAAAAAAAAMDuIeAAAAAAAAAAALuHgAMAAAAA
AAAA7B4CDgAAAAAAAACwewg4AAAAAAAAAMDuIeAAAAAAAAAAALuHgAMAAAAAAAAA7B4CDgAAAAAA
AACwewg4AAAAAAAAAMDuIeAAAAAAAAAAALuHgAMAAAAAAAAA7B4CDgAAAAAAAACwewg4AAAAAAAA
AMDuIeAAAAAAAAAAALuHgAMAAAAAAAAA7B4CDgAAAAAAAACwewg4AAAAAAAAAMDuIeAAAAAAAAAA
ALuHgAMAAAAAAAAA7B4CDgAAAAAAAACwewg4AAAAAAAAAMDuIeAAAAAAAAAAALuHgAMAAAAAAAAA
7B4CDgAAAAAAAACwewg4AAAAAAAAAMDuIeAAAAAAAAAAALuHgAMAAAAAAAAA7B4CDgAAAAAAAACw
ewg4AAAAAAAAAMDuIeAAAAAAAAAAALuHgAMAAAAAAAAA7B4CDgAAAAAAAACwewg4AAAAAAAAAMDu
IeAAAAAAAAAAALuHgAMAAAAAAAAA7B4CDgAAAAAAAACwewg4AAAAAAAAAMDuIeAAAAAAAAAAALuH
gAMAAAAAAAAA7B4CDgAAAAAAAACwewg4AAAAAAAAAMDuIeAAAAAAAAAAALuHgAMAAAAAAAAA7B4C
DgAAAAAAAACwewg4AAAAAAAAAMDuIeAAAAAAAAAAALuHgAMAAAAAAAAA7B4CDgAAAAAAAACwewg4
AAAAAAAAAMDuIeAAAAAAAAAAALuHgAMAAAAAAAAA7B4CDgAAAAAAAACwewg4AAAAAAAAAMDuIeAA
AAAAAAAAALuHgAMAAAAAAAAA7B4CDgAAAAAAAACwewg4AAAAAAAAAMDuIeAAAAAAAAAAALuHgAMA
AAAAAAAA7B4CDgAAAAAAAACwewg4AAAAAAAAAMDuIeAAAAAAAAAAALuHgAMAAAAAAAAA7B4CDgAA
AAAAAACwewg4AAAAAAAAAMDuIeAAAAAAAAAAALuHgAMAAAAAAAAA7B4CDgAAAAAAAACwewg4AAAA
AAAAAMDuIeAAAAAAAAAAALuHgAMAAAAAAAAA7B4CDgAAAAAAAACwewg4AAAAAAAAAMDuIeAAAAAA
AAAAALuHgAMAAAAAAAAA7B4CDgAAAAAAAACwewg4AAAAAAAAAMDuIeAAAAAAAAAAALuHgAMAAAAA
AAAA7B4CDgAAAAAAAACwewg4AAAAAAAAAMDuIeAAAAAAAAAAALuHgAMAAAAAAAAA7B4CDgAAAAAA
AACwewg4AAAAAAAAAMDuIeAAAAAAAAAAALuHgAMAAAAAAAAA7B4CDgAAAAAAAACwewg4AAAAAAAA
AMDuIeAAAAAAAAAAALuHgAMAAAAAAAAA7B4CDgAAAAAAAACwewg4AAAAAAAAAMDuIeAAAAAAAAAA
ALuHgAMAAAAAAAAA7B4CDgAAAAAAAACwewg4AAAAAAAAAMDuIeAAAAAAAAAAALuHgAMAAAAAAAAA
7B4CDgAAAAAAAACwewg4AAAAAAAAAMDuIeAAAAAAAAAAALuHgAMAAAAAAAAA7B4CDgAAAAAAAAAA
HfkCAAAJ/klEQVSwewg4AAAAAAAAAMDuIeAAAAAAAAAAALuHgAMAAAAAAAAA7B4CDgAAAAAAAACw
ewg4AAAAAAAAAMDuIeAAAAAAAAAAALuHgAMAAAAAAAAA7B4CDgAAAAAAAACwewg4AAAAAAAAAMDu
IeAAAAAAAAAAALuHgAMAAAAAAAAA7B4CDgAAAAAAAACwewg4AAAAAAAAAMDuIeAAAAAAAAAAALuH
gAMAAAAAAAAA7B4CDgAAAAAAAACwe47EruRkKggAAAAAAAAA2F64XEbsB0dfnU8AAAAAAAAAAOwZ
uqgAAAAAAAAAgN1DwAEAAAAAAAAAdg8BBwAAAAAAAADYPQQcAAAAAAAAAGD3EHAAAAAAAAAAgN1D
wAEAAAAAAAAAdg8BBwAAAAAAAADYPQQcAAAAAAAAAGD3EHAAAAAAAAAAgN1DwAEAAAAAAAAAdg8B
BwAAAAAAAADYPQQcAAAAAAAAAGD3EHAAAAAAAAAAgN1DwAEAAAAAAAAAdg8BBwAAAAAAAADYPQQc
AAAAAAAAAGD3EHAAAAAAAAAAgN1DwAEAAAAAAAAAdg8BBwAAAAAAAADYPQQcAAAAAAAAAGD3EHAA
AAAAAAAAgN1DwAEAAAAAAAAAdg8BBwAAAAAAAADYPQQcAAAAAAAAAGD3HImd0dee3XfmSJraKHKb
t2HJmlkTeObbNdc/3XfhQqZaS7jSDT/7n4UTeYN40Obcj4/uvS79n9/Nmtr33ejanD//9oLS2P02
t1V/XPnTqY6a7xNe/kux2xM/+/1PJXVnv3h1n1q68ee/nT+B6CsO/uHYmequO4jmLN6xOUhM+kNX
FRw5mHEhlzlGiTRM+tCj4WHuzPOkz9x98C9pdLeNz/zfP8bOEJhK5bpi/4ffppXRfC+/FZseemia
k6lMCnb97ozCLfr3zHGRW2f//O/9132e/uOS+e6OtSlfvLy30njHgdDXv339d5lloum/+eNDcv6N
g787esE9bsdvZ7ib19LfOHsw+VhandZIqCD5//z2PnbrQzpGAAAAAAAAgBFlZwFH87Uvz+xPU4uC
fNyqK7/Zm+Q39ZGFbOWf0Ab19Vqumx9fW9ZMBqu2+Gxuc9CjwV79hiI8/uR5j947VdNw9ZviMqMk
8gE/d3fJNJEVJUhJIuf5uVPsotsMCb//lfUVx3afOVPG95NP9ybqa5nK3IUyU8BhxvWbM2OGiMs+
qvdUN6rzLufSqglFcQ3VZYd2p3j/4cEwKwIG0Yzpc/xMuyOWzOh+INrrKVf1Mvltq9df2pewP83A
7IObF58Y1BpmUTCkYwQAAAAAAAAYYfYVcOhr0zLVxG3mr347zy034dUPKtNy6+eZGmvwvMN/+6dw
zaUTL39QSQan5Xqmoojy2xg2YYBGH4LJ8386mdA3DuYWlxk8Fz4xP0xArCIaxMpMUnONiSrC7vvN
86Z2E3Sznjh1+/uEsJ/Oe2Jqj6dNc+0Kk264PfDI75+cXPfvo6+fLD57tT4sesJAm+J6zZm9qvem
LrQyrUwbJulx0/UrJ9MMlJ/8f35nbrih11NkaMcIAAAAAAAAMNLsK+AwqKu0hJrqarhaXEYkIlJW
d63BOLjeKHfQ37iQonabHysddp+Kuu8zD2mcDGVq421/0Nac/TQll4kDqAkzFs6Uu/dX6Dy+ZKob
UeYm/+mtG0sX3Tvn3ok9Q4P63C8vGEVcQjl63XvvvBkCHmnRVqsNhCedIREzUcgMN9FJdfV1gz56
wkBpQ2t1WsaRKraxhWhq8APzJ1vWp7heM9wM167m1s3utnJL3fUb1YR4RU8PMq8nEAiGeowAAAAA
AAAAI82u6qG0sdlgIBRRp31xuXaaD1Ob1hqajWRYNFcvZ2onr5gjGVZKYmIoKvymyLzY88GM6qxv
1KYlvmHG9AEq/wLfFc/HkX3fnsm9sj/3ypGge3/1/H1h4s67tJalXSkzLXmRwDlswNFqqGUKwVFA
mfqt8LhMsRi0emuKRXu18MxVdoEKmiCfM1nQsdf8GTOm1X574ZJ6aveDMDQTwuXzub0/1qCOEQAA
AAAAAGCE2Vc9lHKiKGKkJq/604Oi69++/g2h+E5kOOjatDM3KHlc2EhUyP26DTLa4w9u0v/544PW
d98QeM9Y+7sZq2orvvk06VDa5YNfBf/+Zx3NK4hk6R9/1rOLCpcvdqJIvd7YyvxipFuZaIOiHM3d
R3pLbbqG8+hrNFaK7z5PPuEvmYWUoduNFFPUrQZDK+nVII8RAAAAAAAAYETZ1TSxPP4EdxExVtXV
6Vu0VbV1hIi8+cMZz1JfduWbKv68hT6jaMoPur5K08L8P8/d94GfBvsRoq2u77c5hqPIbQJF6Lpr
9XrSUlfGziPjNtWVDTgovohPjFq11sg2wKjWtBI+X2xVefH8oqd71VUqtcTYuRVviRsh1d9frzZP
5EK30AQAAAAAAABglLCvFhwCtzkz+BcuXPngLbWoutJA3MLCLF1L6Nqib86WlZXVGcxDS9S6Bc2X
RXv3376jPverYsPU2XIvG5dC5/gU7AwjMx+Y1d+gIbT2+r4/fFvnPTXMj6thhxohXl4TqO77bB6D
wzSLygPzprrziDhs5hyv4m/OnPlztas2t47w/eaZB0wVSMKm8c9cUP7lDw1BVK2ymojmTPXramTR
NQYHEUvmzJNN6xbzUF6Bc6ZlFF3taq8hCJq5KKxgf+6l139XKZ9Gqq47Ln1+SbT7UI4RAAAAAAAA
YKTZ2VAJgrAn4lYZLpzMrKwWuc3ZGLe0o7OGsar4zEllnWnZNLTEddnU/8/e/btEGccBHH9CuqGj
zsHIdDi4k+iWp6GhQwgiF4dqEGrJuaGWdpfmpv6IhqJBqIYadPBAXFxcHsUfIPgTHHQ4wQNBBfFO
EEHQ4XP3eq3PszzwLM+bz/fzPLo8cDQ2ViazrvRDqe+mv8Wb+ymSwl5/9dKP/1yhf3i4+GdqdTJr
3Ol5UB199u5lb8vJj+YOjqTnMK2eBI4kX3w/9ubh9+nxme39pKv8erB6euIm/3jkxav92v/Z9fnj
29MnoyOl1lmVsx0cxxcLaWWgu+VtyN1Ln/eOZ+vN4ZHc/aFPb7trs/8mFmdqh7fLT88Ng1zlGQEA
AOC63apvLiQd6WDpx69vc6XPY4MDbbM5or728+vvvzvFj19aZisAAACg/XVu4KhnE9lGX2Wo0laL
MRu7W8t7d8vFvAEKAAAAOknnBg4AAACgbYT6iwoAAADARQQOAAAAIDyBAwAAAAhP4AAAAADCEzgA
AACA8AQOAAAAIDyBAwAAAAhP4AAAAADCEzgAAACA8AQOAAAAIDyBAwAAAAhP4AAAAADCEzgAAACA
8AQOAAAAIDyBAwAAAAhP4AAAAADCEzgAAACA8AQOAAAAIDyBAwAAAAhP4AAAAADCEzgAAACA8I4A
AAD//7OlDJ8AAAAGSURBVAMAriMcxrWtxzkAAAAASUVORK5CYII=
```

## File: `reference/1440x900-scene.png`
SHA-256: `6a34a672067d14c4192ac2248ac10480e317ce7593b412bf09fbb4c60455fb46`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdB2DU9f3/8c/3ZnK5
7EUmI4BskSUoiKIIbi1qa7W1trW22qVttf5a/bXaZf9tbX+tHWpbbbW2WvcCURBEEBmyCZAEMiB7
317f//fuwuXuMkggyeWbPB9N8Xuf2yO57+f1/XzeH93KOQsFAAAAAACAmmkEAAAAAACAyhFwAAAA
AAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAA
QPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9
Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4AD
AAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAA
AAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAA
gOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6
BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEH
AAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAA
AAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAA
ANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1
CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIO
AAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAA
AAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAQAAA
AEDtCDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQ
PQIOAAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+A
AwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAA
AAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAA
AIDqEXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACg
egQcAAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4B
BwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEA
AAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAA
AADVI+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA
9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0C
DgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMA
AAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAA
AACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAAAACA
6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoE
HAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcA
AAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8ABAAAA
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
AAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA
0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPg
AAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAA
AAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA
0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPg
AAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAA
AAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA
0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPg
AAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAA
AAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA
0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPg
AAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAA
AAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA
0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPg
AAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAA
AAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA
0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPg
AAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAKJKctkAAAG9SURBVAAAAAAA0iPgAAAAAAAA0iPg
AAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAA
AAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA
0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPg
AAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAA
AAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA
0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPg
AAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAAAAAA0iPgAAAA
AAAA0iPgAAAAAAAA0iPgAAAAAAAA0vs/AAAA///WocrxAAAABklEQVQDAPPsaYjVFSAfAAAAAElF
TkSuQmCC
```

## File: `reference/390x844-demo.png`
SHA-256: `6ef8cd4b5876b75513707e30d6ded86c5074f497fd0ea9e001abdb482d9b2813`

```base64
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
```

## File: `reference/README.md`
SHA-256: `7af2bf3a817a76c41b6beb6974c22c8ca4089300a712cd90bfe92ef6dcd1b12e`

```markdown
# A Vessel in Pieces — screenshot references

Headless Chromium 159.0.8154.6 on Linux; device scale 1, en-US, light color scheme.

- `1440x900-hero.png`: desktop opening.
- `1440x900-scene.png`: desktop plate 03 at 62% progress.
- `390x844-demo.png`: mobile activity with its second comparison selected.
```
