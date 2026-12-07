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
SHA-256: `671f80581484c8ad9ee93b02a145f4fdfe42eee40e7a597ba13c8c8ffafe048e`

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
SHA-256: `e30e5cc9110b7829f57ed2edc602c7408bbaff430e690e50b65f0eddb37c65be`

```json
{
  "name": "scroll-studies-a-vessel-in-pieces",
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
SHA-256: `1a5dbde39400dcc54b8396c7e9e32556c1bb80b1b74a15083c7573b4fde81a1b`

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
SHA-256: `e62afed9de604e090402d7cf3a894165218bd0ac9aa89c75bd78af1d6149a43e`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdB0CTZ/4H8Cc7JEDY
shFEBBVEcSsq7jpabWun19YOu+y08zq8ruu6tncd13+nHbY9tbVa9wIHigsHqKDsvUcge/6fEEBk
JAES4NXvpzkvvHmy3oSQ5/s+z+/hyssuEQAAAAAAAAAAJmMTAAAAAAAAAACGQ8ABAAAAAAAAAIyH
gAMAAAAAAAAAGA8BBwAAAAAAAAAwHgIOAAAAAAAAAGA8BBwAAAAAAAAAwHgIOAAAAAAAAACA8RBw
AAAAAAAAAADjIeAAAAAAAAAAAMZDwAEAAAAAAAAAjIeAAwAAAAAAAAAYDwEHAAAAAAAAADAeAg4A
AAAAAAAAYDwEHAAAAAAAAADAeAg4AAAAAAAAAIDxEHAAAAAAAAAAAOMh4AAAAAAAAAAAxkPAAQAA
AAAAAACMh4ADAAAAAAAAABgPAQcAAAAAAAAAMB4CDgAAAAAAAABgPAQcAAAAAAAAAMB4CDgAAAAA
AAAAgPEQcAAAAAAAAAAA4yHgAAAAAAAAAADGQ8ABAAAAAAAAAIyHgAMAAAAAAADAsvrk95984LXD
lQQGLi5hGPnlfRvXbTx+uVhB3IJHTEpYumzqyEH8K5drqs788uvafekl9VpRYPTUZcuWzw4R0+2y
jK+eeG9P85tR5D0scvxNy26f7i9uvaIse9sXP/6ZUkiv5x09dcUzyya03qymdNtLL6+95DX33Tcf
jhG3f0SWL7WZpuLw+8/+WL/kpXeXhfNtap+27YfN21Nymh5w9NQbFi6d3vRMSVXSW69/fkxxdXNR
7DNvvjbbm2gK1j37+p95fks/em15pJjUHXvr4S/PkjHPfPXUVHfarP74x69/sF9quoZYEhAWvfC+
u+ZFtj6p+uPvv/7BIWnbmx3/wrsvTncznZWlffbERweu+nUXTXn13WcnuZkfb11a0rpf95xIr1aI
vYZGj5m3bGFCpBsBAAAAAABm0hSlbdu4/UBqjqnz5RMcGhk5fvbcuXHefFOX5K115K53X5voQ/pJ
c8en08v8Fn702v2R3e278dzChkTIJLymWy/e/NHLW7ye/fih0e6kZ7ree9BzzAo4NJX7vn3rk9MK
05vLiycvPLtzIz96TJuAo/745+99sL+amBpISHF68sEJS80BRwuRj59YXlZ16fT2D8qI+2v3N0cS
VclffLrW1HXniXiKqvQ9H7zFe/e92yKcSV/R5B/ac4FEPjwt2KY3tCxj3esfbS+m50RubqQq/fif
Mq/xcSFND5jnFjhkcKhUK68uqVSY0pxALzFNK9x5xHZiLzdNdUl68tcvFVa999Ly5l9+njhsyNCi
sqrisnotvRu/gEFeHW9WFBjsY97G9xrccqkmN+n913/N0ppyEzcizTq2p949enykW88DIQAAAAAA
6EcVxz5//csT4gmLlt07OIh+ySdVRZklMi0ZIPh+c599KVZmOqutPL728yQy7cEVs72a+icin8Ae
dETEI5c9NZLYyQDfe4zFrIBDkZeWoyC8EY+/+eoCfz7R1OXmVIlFrRdrcpM3HKLphmT8My89M9uf
r6m6nKm96p3LG3L7ay8tClM0jUQoO5tapokxDZfQFJ3eliIlvMgVH69e5J752bMfHchL3pY+t2X0
gePVZe7eUeY2adn4QTblG5q6wssVhPgkvPHZfSNpqCGrupyrCGiOY9xGr3hu9Aqiydzw3OrtJYEJ
z37U3aSGN+K+1a/O5p0xpUWFu385Pfe1eB/T4zL9Sr+3rD75rZc/OUZGrFz92nTvDlcdcvurLy0K
av8s6nMzS7TEbdqT/3oxzt00/KTgslzSncQFAAAAAAAGkLri9At1XlNW3bs8rqXLFRfT9H/1x99/
6/Nj9ODxl48u/NLUuXjm3Tdne2vqMvZ8vfHP1Jx6Oc8tNHrhirsWNY1WkGf+8vLr6UPvGqPYl3wm
TxFw4/Ihp9dnxj357sqo5tutS/vs2S/zp61+c0V4d2IJvk9YVPP4kYrqP/nJmrAhI2L8+XVpHz/7
XuWkJRFFSUnpZdrI2+6RJP5WNffN9+aFNndiTMNPvpcveffNmYFXdWvqk99/fa1s2btvxZN9nz73
TSZNI95enkwvaO3m2GPvNdFUHd/y64bN6fn1Wp7PkPHL7lqxINx0+5rSTS+9tSfsyY9WmXdO24Ek
mrzN772+xWvpAnJkx+n8SsmMN998Ylh18q8bNxzMbJrfEDn+hoXLF8S40yclK0j6deOf5u0+kVPv
u2u5eTaApv7Mll//3Jd5uVhKnx0vdOqq1+6dOohJY0qYFXDwxHzaKdaWpKbnT/KKcOe7h0W1eRtp
KjNNvWgSOve2if6mF4HvHRHT+Q2ZkzEeae5iy4tz6BV5w8bE0rcwf8jUaMmB/dL8TKlmklufvJia
4pQ9J+TBSxfYPEyKLzI9sLqcI+mloZP8xc5dPtOe43uPXpIweP/G/Nz0PLk54Og5nti0q+szj5/N
jUwIE/MHhdgt+wQAAAAAgD7HF0vERJqfVlgXF3V1395twouvrdJcPUVFlrH2pY+SyIQVbz463l1x
duOPX731XsmLrz1hPqIsLzuwMWfpqtUr4/xohyjfY3/KjuTLy6LMsz8q05LO0r7S7GC7jf7WKLK2
7HF/6N53X4ykD0+bW/XX28lHcqeGNvXGNEXpSelk5MrowK57QD6zn/yXrFdTVLree8SUpHzy3iep
krmPv/ZijKgyZfPXX7+3pnj1lcSna9rK43+mJNz/4r+mhImIvHDd6+/9WRe5dNVrc6MlpDjzRKZW
Toi7LHvd6x8l8Sfc9uyb48N4VWlJ63749GP56hcX+MvTN361sXr8M6tXRXvx6souXCpjXE0BZgUc
4ogFC2NTfjx77NeXj/3qFjph4Ypli9pMUtLKTTmTW5CfW1cDFrQ5699/aw+pLilWEJ8xi2b7NV1X
I69TmAIqsYhv+pkndhYRItU03VpfBByywj07MvnRD04Ns/Xe+IOily4IvrylcM/bL+/heY1YsGTF
XfGh9p5QQ3/rTHNI5NJ6mYa42/bYtDlrH3lorfm8T8Krn903uulRuUfPnRed/mf68c+fOP6Vz5Ap
ptooUe5MigIBAAAAAOAKceTcFTflfP77ew9ukXgHegWEjUlYMHV8ZOdHiOvSk05USBJeay7wl3Df
XSWZ7+3el145Kb6p084buuze2yb5m687eGJC6MbNe9KqRk/3JprSM/syNcPuGm/XcQSiiUtWLIgx
H8Tlh02d6nM8eV/O0sgYMdGUHEvOE0evivMmjmRh72kq0pNSpYNveHTF9BD6o8+Cu1bkZr6f0pT4
WE04eH4JK5clNO1kus+TciVTXnxwuTlFipy4KJKYtycX+y396K55TePu3acvWVGZ/vqO0yWz/cV1
Uq3Ya0RkiA/txDmHTw0KJ0zDsCKj/LCZr62NPn/oeNLB5COnj//yek7Jqy2xn20UxYWm8pu8IUtf
fDAhqItfkr6dO1GXvudIsdf4ldHdKcDjNnrlW9/NTk3al5x88PSFLd++nKt499V5oX1XNKRLrTU4
eDRpat3qHL78vX/NSD2+Z9/xEymZB754L7/4pTdtyCABAAAAAGBAchu94uXv7q4vzs25kH76xME9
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
AAAAMB4CDgAAAAAAAABgPAQcAAAAAAAAAMB4CDgAAAAAAAAAgPEQcAAAAAAAAAAA4yHgAAAAAAAA
AADGQ8ABAAAAAAAAAIyHgAMAAAAAAAAAGA8BBwAAAAAAAAAwHgIOAAAAAAAAAGA8BBwAAAAAAAAA
wHgIOAAAAAAAAACA8RBwAAAAAAAAAADjIeAAAAAAAAAAAMZDwAEAAAAAAAAAjIeAAwAAAAAAAAAY
DwEHAAAAAAAAADAeAg4AAAAAAAAAYDwEHAAAAAAAAADAeAg4AAAAAAAAAIDxEHAAAAAAAAAAAOMh
4AAAAAAAAAAAxkPAAQAAAAAAAACMh4ADAAAAAAAAABgPAQcAAAAAAAAAMB4CDgAAAAAAAABgPAQc
AAAAAAAAAMB4CDgAAAAAAAAAgPEQcAAAAAAAAAAA4yHgAAAAAAAAAADGQ8ABAAAAAAAAAIyHgAMA
AAAAAAAAGA8BBwAAAAAAAAAwHgIOAAAAAAAAAGA8BBwAAAAAAAAAwHgIOAAAAAAAAACA8RBwAAAA
AAAAAADjIeAAAAAAAAAAAMZDwAEAAAAAAAAAjIeAAwAAAAAAAAAYDwEHAAAAAAAAADAeAg4AAAAA
AAAAYDwEHAAAAAAAAADAeAg4AAAAAAAAAIDxEHAAAAAAAAAAAOMh4AAAAAAAAAAAxkPAAQAAAAAA
AACMh4ADAAAAAAAAABgPAQcAAAAAAAAAMB4CDgAAAAAAAABgPAQcAAAAAAAAAMB4CDgAAAAAAAAA
gPEQcAAAAAAAAAAA4yHgAAAAAAAAAADGQ8ABAAAAAAAAAIyHgAMAAAAAAAAAGA8BBwAAAAAAAAAw
HgIOAAAAAAAAAGA8BBwAAAAAAAAAwHgIOAAAAAAAAACA8RBwAAAAAAAAAADjIeAAAAAAAAAAAMZD
wAEAAAAAAAAAjIeAAwAAAAAAAAAYDwEHAAAAAAAAADAeAg4AAAAAAAAAYDwEHAAAAAAAAADAeAg4
AAAAAAAAAIDxEHAAAAAAAAAAAOMh4AAAAAAAAAAAxkPAAQAAAAAAAACMh4ADAAAAAAAAABgPAQcA
AAAAAAAAMB4CDgAAAAAAAABgPAQcAAAAAAAAAMB4CDgAAAAAAAAAgPEQcAAAAAAAAAAA4yHgAAAA
AAAAAADGQ8ABAAAAAAAAAIyHgAMAAAAAAAAAGA8BBwAAAAAAAAAwHgIOAAAAAAAAAGA8BBwAAAAA
AAAAwHgIOAAAAAAAAACA8RBwAAAAAAAAAADjIeAAAAAAAAAAAMZDwAEAAAAAAAAAjIeAAwAAAAAA
AAAYDwEHAAAAAAAAADAeAg4AAAAAAAAAYDwEHAAAAAAAAADAeAg4AAAAAAAAAIDxEHAAAAAAAAAA
AOMh4AAAAAAAAAAAxkPAAQAAAAAAAACMh4ADAAAAAAAAABgPAQcAAAAAAAAAMB4CDgAAAAAAAABg
PAQcAAAAAAAAAMB4CDgAAAAAAAAAgPEQcAAAAAAAAAAA4yHgAAAAAAAAAADGQ8ABAAAAAAAAAIyH
gAMAAAAAAAAAGA8BBwAAAAAAAAAwHgIOAAAAAAAAAGA8BBwAAAAAAAAAwHgIOAAAAAAAAACA8RBw
AAAAAAAAAADjIeAAAAAAAAAAAMZDwAEAAAAAAAAAjIeAAwAAAAAAAAAYDwEHAAAAAAAAADAeAg4A
AAAAAAAAYDwEHAAAAAAAAADAeAg4AAAAAAAAAIDxEHAAAAAAAAAAAOMh4AAAAAAAAAAAxkPAAQAA
AAAAAACMh4ADAAAAAAAAABgPAQcAAAAAAAAAMB6XMMotC+8lAAAAAN30x/YfCQAAAFzTMIIDAAAA
AAAAABgPAQcAAAAAAAAAMB4CDgAAAAAAAABgPAQcAAAAAAAAAMB4CDgAAAAAAAAAgPEQcAAAAAAA
AAAA4yHgAAAAAAAAAADGQ8ABAAAAAAAAAIyHgAMAAAAAAAAAGA8BBwAAAAAAAAAwHgIOAAAAAAAA
AGA8BBwAAAAAAAAAwHgIOAAAAAAAAACA8RBwAAAAAAAAAADjIeAAAAAAAAAAAMZDwAEAAAAAAAAA
jIeAAwAAAAAAAAAYDwEHAAAAAAAAADAeAg4AAAAAAAAAYDwEHAAAAAAAAADAeAg4AAAAAAAAAIDx
EHAAAAAAAAAAAOMh4AAAAAAAAAAAxkPAAQAAAAAAAACMh4ADAAAAAAAAABiPS65vLBYBAACAgcZo
JAAAAADdcl0HHDTd8PNyMRgc+x2KzWIZjY79nmaOaRz9XZA+EYMR+8omfbOvHH0X2Fe264N9xTLd
C/aVbXfRN/uKzXL8nw/TjnLsR2LTK2Jw9K95j/aVXKlpVGgIAAAAgM2u9xEc9CtXeY2MOJKnxIl+
RdNo9cRhREIej8OWytXEYejXU283UUWtnDiSl5tIKlNpdQbiMM5OfBabNMod+KWZw2Z5uokqHbyv
vN1FdQ0qnd6B+8pFxKc9EpkjOxhcDtvdRVhVryCO5OMhrqlX6B3Zh3MVC/QGg1ypJQ7D43IkYkG1
1LH7apCHuKpO7tDursRZQH/HFSoH7isBjyMW8WulSuJIvp7OFTUyhyYDbi5CtUanVOuIwwj4HPoX
hH6YEEfy93Jx9J9aAAAAAIIaHAAAAAAAAABwDUDAAQAAAAAAAACMh4ADAAAAAAAAABgPAQcAAAAA
AAAAMB4CDgAAAAAAAABgPAQcAAAAAAAAAMB4CDgAAAAAAAAAgPEQcAAAAAAAAAAA4yHgAAAAAAAA
AADGQ8ABAAAAAAAAAIyHgAMAAAAAAAAAGI9LAAAAAGCgkxd8/cpfh3kj//6PhCgxqT+1/dV/50pu
v2PNYm++6dLirV/v25baqBB5TVw++6FpTRtJh2a9UV+wfu3hw6l1UsKJXHHH87M8Wm5QV3ooae2m
rMxqPfGKfP6dOTHi7tyspnzrO1sOhy9c87dAC9ejT+TFf+d6mZ6Ie/X+Ta+urYtceecL01wJUad9
te7Dw4rWlqK4ee8/E+FmOivP2H94/dbcnGriNSQkbtb4pdO86V3Up2x58YtCRdtb9xr593dMe9X0
XFKSvl6XlSMlXjGxK1ZOjmm6oTZX4Uj8vKKmTbh7cQi9pCpl+xtf5PLib1zzMP1RnfHzxn/ulkev
vPPpaa6W9ramNnVTytZjBTnVel7UpDXPjw2x/troSk3PukIrCnvsg4WT3Mwb1Wnfr/swselx8UR+
wb5xi+OXjm29a3nGrgPrthYUSvVEEnz3Cwvnh3CJpmrrP/63oTrs6Q8WxvHM76hRa/4xLbx51zek
fPLbf1M1vKgZbz8f7W++IXnxun/8ubvsykORTFzw9qohbqTL3UVMu+K3f+4mM1+5c0WUoP0T6fwq
dLdUHVqX9OeximqtKDgm6ubl4+O8uT3cwwBw/cIIDgAAAICBT+weTfvB1XWlUh3tQFZn06DBJTzc
3M2Tp67bvYGmGzwOUVQf+3r3n9lqYm8aRV1BFccrWNThEvpgqhUSLy8e6YH6jPTD1e4zZ/l2KxVp
g+M3MW7RvLBg0727j5k5alG8V9ND1FWl7Pv32qxCnu/E+BAvRfmxY9XmUEMUErVo0ah58YNMzbwC
4ueNWrQ4zPzgNQVnv/46M0eq5/H01WmpX6zNqGpzT6IhQ+Mn+vKqK46tT/ozw7SHvWPi4oNJ9bHU
1FKdpip36+E64hexOM5K31uek7puW26ZJGzmvJHxQ1xt222K7ECKB4QAABAASURBVLQ6LY/PU1Sl
F7R7cTnBcZHxUQJpTu62tUfT680baSCy+9/rcmm6IfJy9+I1ltXb8Jaopzeu4Yk42oLcAunVF/FM
+3bePNNp0UR385vA8u7qVNdXkaeu/eubxIpqBUfiJdAWFKSV6klP9zAAXMcwggMAAACAAUT+Ua68
1LqcKvUsL3VBYQPtqUf6NR0eryrcn6ogwXFrXhnvlZ30xoeZxw6VLwoP6Wlk0Dm+f+wL/4xtGstQ
cvUl4pj774zRlK//x8Ztiu7eakNaYqE2PD7Ov8dfSbneo2Jvj/LVpuUWKgbNun1ay/gRfXVGnYK4
zHt44fJw017SyHX85icSsfiOCE3pqezDFWUhI2/7W0TLGAJ1YUpmjlY05vFlj8epEz/c+Etaelrp
0Fktj81rUtx9810Lf974xm55vSkvEBCx18zFYYe/yN22K9eNl5qu4ETfPmqI1f3OE/BMOQu960Bb
XyMaPWTr/SaO9Eo7n51RJx/VNg8SRS2etjy4Ydc7//ulsKFKoSNuXCIv2b2rRCEKuPuVhfNDBESj
rtdyrN6JvLowWyqKnhdQuLskvVQ+ybvNnUja7ltiy+7qTJdX0ZRm7TqmIH4jn38lwTSmw/SAm97b
PdvDAHD9wggOAAAAAAbgeoX7ehFFQaFCrm3MKdXz/AJCmo6ky6Xl1QoiCQnwEnPd/H39RERaUCfV
kIFPU3A5MVsQMz/E27b21adSf/n58J/H6rTW23K8wt1FpHH3B5u+2JqRXa/ji61mKOpSGhvxXKJC
RHy+a0iwiND9XHX1wAeNvKBMTohruL95EAO3eYhB4r4vdtcRr6j5Ez2sDi7gSbz9JKT68OFEmwfa
yMsKCxSCkLiwuBBOdUZxdYcXV6Ooy5HSGMLbX2J6mprqkuwywgsZGmOOwPgCt7ZPX1G1f1PSuvVn
s68apqGrziiv5nnFjA0LF6mz0+rkbS+UVuxff2jdz4fW/e9sapWO2Li72uvyKtKCgkIt8YsZap76
0vSAzVfpyR4GgOsYRnAAAAAAMIHYK8BPcj4zo1oaIy+QEq84L0lTV08rVytMRRg4pskOPAGPR7SK
BgXNAAZ6R1CduT+z2ityxRCBjVdQ5GQl5pjPWn1uXO9ps59WHFi7KffY+n3H1h+fuHLhfdO8LR37
16ilcj29osi0HzkiN/qoGuql+tbLC9f974F1pskaE1fOnhnS8h3aNMQgONFUoYMTuXhUpNXBBfLy
3Z8nZUqCI3mFf/6cGvXM0NL1h9PD4x+aZaFIiq46u7yaCKIUCq2Iq80uLJDGhni3folv3P2Pr3fT
//cKvnvVePMgC61WrTW9JQSizm+0MT3xfHq7bZoG0ywYkau2Ss0T6U33qAkUt15dW3c6sa7pnEgR
NTSO3ru13dWJLq+i0ypMD1jkLdBmH3rhH+fK6LOZeePb9zeNQuruHgaA6xpGcAAAAAAwgsgryp+j
KC3Ozi6p1vJDotzNfT0e3zTlQavQm8Y10J6tlvZsRbweVcToU1W5+9PUQ+ZHhNgcxATffsd36x59
f8Ug256cOGr+wg8+v//tp0cOETUeW3c01XKJCD5HIubQzrYpGyJ6hWkSClcsujKzQzQkODqYQ7QN
VQrS5gFwvWNi47xMc05mxlkfXCDPTk/MEcTcnLBy+VBJztm1m7LSM6qqLE/tMUcP2rrEr3f/ckxB
FHVXl+Hg+MUFm0qjVDdWa5tTDx7P/JZQKzodyCMKe/rzJ37+6sZ4rzYbFdVpBXpSnfvLFwcOlxFt
YWG2VHflUq/I57964ud19PTAylFiW3ZXJ7q8CpdmMTzTyBI1kYTMmxfgddXVureHAeD6hoADAAAA
gBH44vAhrkRaYaqXyXMf4t888IEncffiEUVplVRD5NXlZQp6JNxdYkNHUFNflZ1dXlClI/1AV5Ca
nsMLmxXjShxDXlVrmmTBF4eMHb84hk8UjWUKy89U7ObVNGmiVE008lLTqimiYO8ro0u8Jk1+/JnZ
YyT6nK2pLbU8m/AEpiEJPL7YhtxFq1AoiLpeqpPETF4axylMTD1WzfUPFll6uaQVNHqQxEx6+vkb
n398ZDBPkZ1W3Wb+iChm8fznH4/0InWHt+ZWNSUafMkgfwnRFuRmVJufsk5jbcpSfUFBoYIzZNG8
51+58bHbA0TaqjQrM2is7K5uXUXk700TjLKMwmpRyKzFI4MlV1+vO3sYAK5vmKICAAAAwAwCrygv
yTZ6zJ8Qv6HhkuavcXz/sJlxqZnHUv79YaGotKSauM+bFejW5mqm0hX1TdMCeK5x80dGuZmvqCs7
vO+N9dV+i5atucP6IiaaqpzE/YWFhdUKoi87dmJDldeQadGTTCGLOvtQ6rGCuoxq2n03VWrICAmb
Fx/oZmUpkZLE/XVe0xJ6PeNAV3XufGJaSeu9F8SMnDeWHudXF27969+pgsgYXzdSl3ZMQ0S+wSLL
X3wFQ2ZFDDmceuzrv+pD1DkZelFcbJzfVVfheYcsnu91en3urmNV0fN7svKuKDxiiKgwfe1f/y4I
cTMNuNAQr+CJFgvC1pcW5Cg4fnFh0aM8+BpBmtf53dklZZqQ8DZ37xYVtygq64e01MTCsNvDBcQt
cN58r9T1hT/8Y2NqnDspqPO+/cYVoyzci7o6rYK+cyZOCosJ4Wokdbs3lRRmVMsniZuv01SDI60p
X/CKGjnTtIet7i5Fxq6j605xmvZbwMyZQ7z5XV5F7Bc5Ly7jm9TUf/6jPNKtIVNKJAQAoAcQcAAA
AAAwhMg/wI+XJdWaS4q2bnadtHIp3+vw+sPlUq+hd6+Knx911YH0NqUrXMhYGnCQHtCW5u7ellnd
dF6akbU7oyA6JMIUcGjk2YfP7s4wF18wVWo47UfiJloOOHRVaefTFL5LJ7r3esYBTVtStx1WtN57
ptQ3vqn77TctbqL0XOqx81LC94sZ+dDtkydZq2UqDpn8/Csuv6xPTS3gRs6bt/zmCP/2j08QPDF2
zNZ9p3edzZw4J6b7e5LvPXTlM/Jffj6XmnheSx+YH7+sLGtralzkrK4mX6jL0sqlRERDEFMDvsuQ
ED5JLc6u1oX7t71dj7hFQ7dlZB7eWjDzmQhvIghffPMar9Rtuy6nHs7SSoLvdrM4tkLTkJFdRyTN
qRlf4h4iIYkZBWXykHBzgys1OIhEGjDRtIet7i59Wer5subrKKLiacDR9VX4HtOeucP/0In1WzPS
M/SSqJFL5weg2gYAdB9LXnaJMMctC+8l9sNikUEezuU1MuJInhKnRoVGo9UThxEJeTwOWyq3/5r3
rdhslrebqKJWThzJy00klam0OgNxGGcnPotNGuUOrC3PYbM83USVDt5X3u6iugaVTu/AfeUi4hsJ
kSkcuK+4HLa7i7CqvtvLCnaLj4e4pl6hNxiJw7iKBXqDQa60oax/T/G4HIlYUC117L4a5CGuqpM7
clcRibOA/o4rVA7cVwIeRyzi10qVxJF8PZ0ramSO3FXEzUWo1uiUagfOHhDwOfQvCP0wIY7k7+VS
Wt1I+tsf238kMFBoqnZ9uCnRb/7f7w/pUdgCAADQKYzgAAAAAIC+pNWL4iYsjwtAugEAAHaFgAMA
AAAA+pLYd9p8XwIAAGBnWEUFAAAAAAAAABgPAQcAAAAAAAAAMB4CDgAAAAAAAABgPAQcAAAAAAAA
AMB4CDgAAAAAAAAAgPEQcAAAAAAAAAAA4yHgAAAAAAAAAADGQ8ABAAAAAAAAAIzHJdc3NovlKXEi
jsTjciRigcFoJA7DYdPnQbhcB8ZVLBaL3onD9xWH7eYsdOy+4rBZhPC5HOIwdF9xHL+vuHRfuQiN
jtxX9C7orQt4jt1X9H3r6H1FXw53V6c+2FdCvgM/UekvOb2XPthXHq4iI3HsvhLwiJPAkfuKTX8H
Hb6v6Cvi4fCPRA79sBIJecRh+mZfERbpwV0oVTqFWksAAAAAbHa9Bxy0z9Oo0BBHoukG/Yqm1RmI
w9BuFYfDkisd+EWQfpWXuAgcvq+cBXKVVqd34L6i3SraqVaoHLivaBfRVezwfUXTDblSozc4sCNK
u1X0F0Sp1hGH4bJZziKH7yt3F6FMqTE4cl+JhTyDg/cVjf9ETjxH7yueK91XakfuKuLsxNPpjSqN
I/cVl+0kcPi+4ks4MoXGkbuKOIv4Wq1erdUTh+HzODTEdPS+EvC4PbgLvSP/FgAAAMA16boPOAjR
OPK7I0W7PTTdcOi9cE2jEtgOvQt6lI/uLEfvK3qIncYbDg2DaBbEYhsd+kToq9EH7ytj0/vKoWEQ
7fY4+okYOGz6RBy+rwihvUSHhkE0ZNQbHPtrTn87nAx98TtI78KhAYdewKXvW4c+ERZ9a/GNfbOv
HBpw0FTO4fuKZcqDHL2viOM/EgEAAAAIanAAAAAAAAAAwDUAAQcAAAAAAAAAMN71PkUFAAAAAAAA
bLd354HDB1JIjyxfcVtE5BAC4BgIOAAAAAAAAMBWlZXVF85nkh6RNcoIgMNgigoAAAAAAAAAMB5G
cAAAAAAAAMB1atvm3efOnM+5nMcT8COGhcXPmDx+0hgCzISAAwAAAACu2Pjblv+t29TpRSwW66sf
PvH0cicD3qGko//511fEAe5YfvOyO28iDvDLj79v2rCV9Bp9ePRBEgCwRipt+Pi9L86nXZluU11V
czT55A2LZt/74B08Ho8A02CKCgAAAABckbjnUFcXGY3GpH2HCAAA82m12jf+/n7bdKPVzm37vvnv
TwQYCCM4AAAAAKBZ+rmLlZXVFhrs333o1jscMn4BAJji7ntvpaeuLn121asFeUVkwPvt500F+cVd
Xbp/z6EJk+LixscSYBSM4AAAAACAZkl7rQzQoPHH+bQMAgDAZAaDYduW3ZbbbNuyhwDTIOAAAAAA
ABOVSnX0yCmrzfbvwSwVAGC2/JxCvU5vuU12Vi4BpkHAAQAAAAAmh5KOajVaq81SjpykUQgBAGCs
emmD1TYKuVKt0hBgFNTgAAAAAACTxL2HbWlGQ5BDSSlzb0ggA9i0hMn01HG7Rq25785VarXa8tUX
LJ7zwCPLSd+yUNdgw6+b1//yZ7uNT65+ePrMyQQAui9kcJDVNj6DvARCPgFGQcABAD0hEvIEAq6A
zxMKOHweT6PV5hfXtWvjLnGaPn6oUHDV54xOZ0g5m1dSLm3X+Ml7p/l4OrfbmFNYvfb3E+02rrxz
8g3To9ptpAn7ax/tyCuubbtx9PCAFx6exWGzVWqdWqNVabRqtV6u1OxJzjxyKq/dLTx695RBXi5q
jU6t1qk0OpVaS095RTUpZwratRTwuWHBHlqNgTamLekt8zgcvcZAAACYrLioNOuSreOxE/ceGuAB
R1f4An58wsR9uw5abnYgMfneB+/gcgfEV2XT4jUdsieR2GnSlLEEAHrE08tdLBbJ5QoLbULDQggw
DQIOADChfXt/H1caWAgEHCGfy+fzJM6C/OLa5NT2QcDjf5s6e8qwjreL0ZYBAAAQAElEQVTw1me7
s4uqTZEHzT74HC6XM3fKsIQJ4R1bjo0N3nYog8NmcbgcZyeeQq3zlDglTBraseWICD8tl20kLDa7
9cSeEtNJ4i52EjxwT3xFncxgJEYD/SpoNBiMgwe5CQWmBcx5PI4LEbQ29vFxCQr1MRgNhP5HGxqI
k4A7Nz6SdOaTnw9JG1VajZ5GM1odZXj6nviwYK92zRRKzXv/ty/9UlnbjUG+bvfcPI7DYdMcRNMU
mtBMRKHSHj9TkF9SSwAABhKrff62aBRCA5HAIH/CQLPmTLP6ZBVy5bEjp6ZOn0gGgE6XtomfPomG
NQQAeurWO2/68dvfurqUzeEsXbaIANMg4AC4ZrlLnGZMCHd1FgoEvKbMgisUcDls9rbE86nnr1oT
y8/b9b9vLev0RjiiZDaLJTBlFlx6OwIBd+yozsPsxx6ZpTUa227hsVgGYmQ1/UeMNEygx6Dov0av
ALe775jU7uoyvZ4QVruNWoNhyuSI9htZrI6NaaLh5Svx9JW03cgmpFGvZ7VrSYxcF6fp8e0zmkad
XsBp/wDoA77z9vYP1ZXDIR2InPiPPDSjQanRaWkOQtMQUyAyyFUU5uvWsfG4mODPf0lWqnRKpYae
tFq9k5D38StLfL1dFQqNSmsaaUKjEHpRdmH19xuPt7u6eQhJo0wjbVQ2yq2MsgYAsAXNeg8mJnfr
KjQjuO+hOwkDRUSGBwT6lhSXW26WuO/wAAk4Op06NHNuPAGAXrhx6fyszOyjySc7vXT5fcuGDgsj
wDQIOAAYZuhg73ExQTSSoFmDs0joLhG6OosMRsPrH+8or27g85tmjjTlEQumRXU6gMLXVzKpsEog
4AuFNLMwDdYQCbgGo5HdlEeYMwqD6V+jlhjvWDah3dU1TVmAkdUUFZgSAPovodGGwdj+jujGSo2O
2Eamt3WKB71Zrd5oS0t6i3Kbb1ZuMMhta9ug1zeYcpOmKs2m+ITFMt2Xkc3nufF5bVuaExYOYbFZ
RrbpX7rF1NjL3+3F1Qtbm+n0Bq1a6+tmmqEjEvFF5MoRuaihvjlldQ1NQ0ho/MLmc5RK7eoHZoyK
CmhtUydVNsiUFTWy7zccq6huJAAA3Xfi2OmGBlm3rkIDkXseuJ3NZmTF+plzp//8/XrLbc6dPl9T
Xefp5U76lUwmP3a0/dI2IaGB4UPR9QLordUvrxqz9zD9NJA2XPkG5evns+qZh6JGRBBgIAQcAAOC
j6fz4AB3V2cnVxehxHRycnUWllQ0fLchpW0zoYD3xD3xQf6dfNl64J6pMo3eWSwQiQVOQlM3m88y
9bqJKa2gWHrT1A3TFq6LYMTwwHZXr9TamkQYmrKATi9SyNVyhVqh0BgMxtBQb3JNo3tWb/4/0mXa
YmPCwuWwuSJBlVbLZbFoR4Hd9C+HRaMQltqov+O29scP3a8eQuIucaKnkACPsuqG5NQ8uUwtk6lk
CjUNnyaNDnlqxXQaoEgbVPUNNAdRSWWqhkblwRM5HcugAMD1LGlv94ZvUDQQobHIxMmMLAORMHvq
urUbjEYrcfn+PQdvu2sJ6VfJB451XNpm5uxpBADsIWFOPD1dzszJupQjFAqGDA0dHBZMgLEQcAA4
lquzQOLs5OIsdHN1krgIAnzdLlwua1e30tNN9NU7t3e87ugRROThxOPxRGI+TS4kEhHdKGaztabq
EU0jJlim5IL+v85o8PR187z66hojsX0ARVc0al1TZqFWyDU0uZDLVfRfhZKep1mGhiYa5ovoeaVS
3faLYlSU/xNPzCVgM72Rnsx70MoX7nq9nmcwNOcgTYEIzULodSbGD5sw9crUGxpziDlsU12Vphol
/oOuzN8ZMczv85+SpQ1K+lKatwj4nMfunurhJqqqk9fVKxoV6oZGVZ1UkVtUI23EYpAA1ziptCH1
5FnSfTQWYWjAIZG4jps4+kTKacvN9uxMWnbnTaYP2f6zf++hdls4XM6M2VMJANhPROQQeiLAfAg4
AHorYJBEJORlFbSv/hUT6f/yo7PNRS7bih0R5OblKpE40cCCntzcRBJnIe3ZsompUkXzOAujqXaF
xmAc3mGoRdNMit4u2GHq2ZqiCq28KaFQ0uRC2ZJW0KhCoZE1nW/sRc82I6O0qqrR29uFgL0ZTemV
eXqQJc7OQvpvjVZnmttiSkPMc2ToeeIX7P36KzcR01qPOhpkSBsUHKNxQmRgxxuplcofePF/7W9Z
xA/0c2+UqaSNSpkC68MDMF7S3sMdxzJERIZfzsy2fMVTJ87U19a7ebgRBkqYFW814KirrT935kLs
mJGknxQXleZm57fbOGFSnLOzmAAAQAcIOAC6J8BXMn38EF8vVx8vZx9PF/emURXUT5tObD9w0U0i
8nAXB/i5sTjsmGF+bdMN07oeTbNFnD3ENy4e3e5mq7S9GmpBb9wUUijMAyuaAgt52/Om2MJ0ahp/
oe71sA4bXb5cxuawtm09U1cn53LZXC6H/svjcc3nefRfep5D/+VweWzThdym87QNt+U8h7Y3bzEt
y2K+VNAhMwILTCVLup5Hw+NzPT2dPZsW6G3Q67iExWHRE+GymifVu7o4/f35hTQRM58a6L9S5VPL
p7q5OrXeCA1BGhrVJeX1/12XrFBpCQAwTWKHMQI8Pu+5l1c9sfJFtdpKJeOk/UeWLltIGGjshFhX
V2erlUeS9h7qx4Bj9/bEjhsTZqO8KABA5xBwADQTOfEGebp4ezoP8jSHF85qte7j7w+0bcPhsFbc
OiFuZCfLlN4wf9TcRe1jixqtqbOnb1pApAdUKppKaM0jLGTmuSH0vFIrk6mahlpozWMu5EraoN96
lVw2S8BjC3n0X465T1xc1/xtODu7oqCg+vjxHOIAfD6NP5qSkabchCYiPB6bz+ey2aymLRxzMmI+
35KtmCISHodjTk9aQhPTdg7bnLNcuU1e03XpDZLrhkJvbJOD6M2TX/RGY1CQZ7t3vIh3VREQD4mY
ngYHemQWVJ1KK6J5VmuINnp44I2zR9ZJFWWV0rLqxorKBoVSU9egJAAwYGRcuNxxPZEJE8d4erlP
jh+ftO+w5avv2ZHI0ICDzWbPmB3/16adlpulHD31kEzeLyMmdDrdgQ5L27h7uI2OiyYAANAZBBwA
Jm88fUNMpH/H7fUqtdpA3NxEbhIniauTs7NQyGFpDIamsRim2MJADAYj7QQa9NxOyshrOxw11+kN
cjnNI9TylpIWyqaSFi2DLJoCi6aLaBudvrdTUXqGz2ELeCwhjyPgms440TOmCIPD55o2Ck3n6XY2
vVRoigbaz0xed6SkstE0bSErq3zYMD/iGBqNXkP0pE96ygI+tzlJaY5F2qQqXHZLktLUhmNOTOj/
m9ubsxJz4MJuk55wWi81j2FxcuKTAUZPWmuCtFer1bOInts01oPTNPmF07SqzqLFYxYuHkMbNMpU
NbWymhrZ6DBf/w7TlHIKq5/75xYCAANDpxHGzLnT6b+z5kyzGnBUVlZnnL8cNZKRyw3MmjvNasCh
1+kPJh5deOMc0ueOHTmlkLf/OzdrTnz/1gQBABjIEHAAmAwd7NVui85o0BiM4yYObbed5h1qg77t
FoNBr1JqzauHmKaEyM1TRVSmupum882ZhSnUUGo06j6aHtIW/R5kjioE3LbxBKfpTHOQYd7YdJ7V
yzX/Aj2E5oCjtlbu5Xkt1OBQa3Tqvio04STkNQcoPE6beTrctqmKKUPhNCUm5jk+rVlJ67VacpbW
OT5t5wfZZY6P0eLkFxdnIT0NDvYSsllao8EcgrReOiTYiz4qrVZPAKC/adSa5IPH22308fGKiR1O
z9DYIiDQt+P4jnb27zvE0IAjMMjfllIj+/cc6JeAI2lfJ0vbmLMnAADoFAIOAJOzGaWTRg+mPbEG
ncFgNOrbTA9pWSVErWguw6lpCSyalxRRqjTWqj3aHz14I+SaIwn6b1Ns0fRjS3LRNNSCy+abG3DZ
fXm0hwYcpwsazOfbDkIZ5+803FvYsb1Ob9TTfW4wFSgxryRiMJj+NZ1v3mgqvKo3mC81nTG0aWZo
3WIwvXCm83Q7abnBlpuirythwiEvpeNrWPCai55wmsORpnykaciJORnhcDjNwUprVtK0pSlMMZ1p
bWaaDcQxhyltttBrccyDVjhsDZcj59Af6TvQ9PeGw2IblJqMS6VINwAGiORDxzpW2UhoM0YgYfa0
dT9ssHwjRw+dePCR5UKhkDDQzNnxVgOOgrzi3Kz8sKGDSR+qqa47ezq93cboUVGDfK/xVdgBAHoD
AQeAyclzhTTg4NHeF9EfOZa9Yf1xlbofqlqI+KYBFE78prkhV+cXLYMsOE3VLkwpBhmoAtyvfMet
q5ObVjBtCoBqFJ2PXuHSXjHpi+ihKRNpzlCuxB/EFIgY2oYjTaGJriVwaWpmbkmar25oqhdruHL1
pltm6Uw3b750QCcpNFxoyhf67h3u6eW87NYJMTFBNEPclXRhb+JFAgADQ9LeTsYIzGozRmDm3Phf
ftxotBjk04jkyMHjs+YxcmRBfMLE775ep9VY+Ujcv/dgHwcc+/cc7LhxBsqLAgBYhIADwORUeiH9
9kYPWAnZ7KNHs+yVbrQtwClsqlhhnhLC57KdzOdNgyyaBlw0VbUk1wQa0Hg586plpn2Ym1vp7+dW
UlpPz1cr+vmgvWl9EA6rb5ZgaclEDKYkxUCagxJT/GHQG1mtQ0sMRtKaubQORdG1bGzOVprGrbTN
VvRtspU+HzzUEzXVsj170mjAQc+XltUTABgYKsqrLl641G5j7JhoTy/31h8lEtex40edPH7W8k0l
7jvM0IBDKBROnjr+YOIRy80OHUi594E7+YI+qpdEv5Mk7W1f/UQkdpo8ZRwBAICuIeAAMGmUqzOy
K4YP9RWwWWKxwEJLPofVWl+zpW7FleEVgqYynOZiFmLBwB1k4WgB7kJzwFFZ2TBubKg54GjQGLR6
Q8taK9c4DpvV9ET74j3Q3Tk+aq3BFI7QnMXQPHmH5iStjQ3mqzSPTGneqOt1jqJUNlcxKS1HwAEw
UOzdfaDjxoTZUztsmWY14Mi8mEXjEobOnpg1d5rVgEMhV6YcOTV95mTSJ9LPXaysrG63ceq0SX2W
sAAAMBQCDoBmSceyacChMRhHjgw8d66QNE0YifIXh3g5NU0YMcUZous4s+iWQA/huaJG83m+4Mrn
TI1S7+t8XQQcfanP5vhQGl1TXEKujDcxByLmqihXUpLmESvG85VqZVM64uoqov9KG5SyRhUBgAHA
YDAc6FDDUiR2mjhlbLuN4yaOdnV1bmiQWbw9sntH4j33304YaER0pI+PV8dAoZ0D+w73WcCRuLeT
xWtmzbXD/BSptEFa33SSNjZIG+QyhUgsoq+vxM3V1dXFVeLs4elB+hXNkvJyC2SNMqVSpVKqlQql
VqdzEgmd6H8ioYuLs5eXe0CQP+lz+XlFNVU19FEpFSqV2vQvj8t1EpkelZNQV6UO+AAAEABJREFU
6CpxGRwW5OTkRPpbZUWVtL6xvp6+0g0NUtOvLX19XVxdJG4uLqaX2KVf1jyGHlOrNGVlFVUVVaWl
FTqtlr7lRCL6RnPy8HQfOiyMQAcIOACa7TtyiZ7+8cpNo0YF//LLUbpFodHL1PrBXiIC3dS2DIdC
cWUBkmqFzte5b+aIgEPwuSzSnTDlXHlznCEWm446lpTUEgAYGM6cSqurbT+iKmHWVC63/ZdDNpud
MGfalj92WLw9krT30PL7lvVyHa7+Mmv+9N9++sNym7RzF/tmlIpMJj929FS7jQGBvuERPezM0B7v
6ZNpZ0+npZ/LVKmspMz0FQyPCI2JHRE7JnpY5BA2py8O7dDY5Wzq+YwLly5fyi7IK7baXigUhkcM
Dg0bTB/qyOhINw834hgXz1+6eD7zUkZ25sXLCoX1gD4w0J/GHGFDQyMihvTZ0kJarfZCWubZ1PQz
qenFxaVW20skrjGjR8SOHhk7NsbNzZXAgHQw8Wji3oPFRWX1ddKu2khcXSZMGTdh0pjYuGgCLa73
gIPFImKhY7tbHA7bic916LB8Pp/DZrEc+kRYplU4WI7eV2w2y0nA43MNxGH4PI7lF/3CxZKZCcPD
wrxzc6voj3mVCnogmo0F57vJWch1c+LWK01VRcvLpW3qjGLtjOuI0WjUtPw2u7g40beBVqGhH4aO
XtTHtPgLm+3ozyv6HEROPIcWQeHSPxx8rkM/f5oWynH4viI9+lOr0em1Ogf+OYBOlyCdu2Bmp41n
zom3GnA0NMhST5wdN3EMYaCEWfFWAw5iGlhx6M6/3UIcLPnAsY5FT+fcMJN0U12ddMvvO1JPni0t
Kbf9WgaD4XJmDj39/r+/RCJh9KgR02ZOnjh5LHEA+ghTkk8cP5J64XymsTsr0tGY5nxaJj2Zfwwd
EjI6LmbM2JhhUeG9j9joHjifnnks+eTxlFQLfctO0XyBnpIPmZZeFotFo8aMHB0XPWZcrINyhOSD
xw4mHqGPVtOd1expnHT4QAo90fMhgwPjxo9eeNPcazvpyMvOf+6pNaRHFi+Zf99Dd3Z60dbNu374
5jfSIy+99lSnn5Y0rqKfM39t2l1eVmH1RqQNjXt2JtKTu4fboiXz5i1IGAhjiPodRnCYAgjiSPSb
KZvD4hAH3gv9+kt7DA59IvQLNqtP9hWNaohj95XpyVh4IhkZpTTgiIkJNgccGr2xsEaJQRw9EOAh
rC8xDYwsK6sPCHAvKakjpikqOgLXDYX2Su/UxVnoweXOmxRRWFB9/Ey+Qz9MOE0JCsfx1V5oNODQ
JaL74LO9aV+x+mBf9eAu2AakGw4kk8lPHD/dbuOQ8MGBXYz8p9sjhw/NvJhFLKKhCUMDDk8v99gx
0R2XZW1n/55Ddyy/2dErr+/fe6jdFg6X07E2igU6ne6vP3Zu2rhNqezVrECFQkU7+fQ0dFjY/Svv
jogMJ3ZCO+S//vQH7R8Se8jLKaCnTRu20kxh/KS46TMnR48aTnrk4vlLX332gy3jIKySyxVHD5+g
J3o+PCJscvz4hFlTXSUuxB4K8ou+/uJHq7+SNtxOMT3t+Gvv4qXzlty6gKGLPV8z9u488OtPG63O
B+yorrb+5+/X//7blpuXLbr59sXk+na9Bxz0u2mDXE0cicdly5U0iHfggWuRkEcPijr0idAv2UI+
19H7is/jyJQahx6yc3bis9ikUd5lzn0+s1QqVcTFhW7enGreklOhQMDRAwHuwgslzR/Qrq7CkhLT
mUaNUaMz8K+V9WLAMnWb2qQuLk68pi4BPUanVOsUKgcuUivgccQilqM/r+gHb4NM7dBVbOgHr1qj
o7uLOIyAzxEJHf53kH7wOvouoLtoEqHXtf9mMnPuNAtXSZgVb7U3derkWXpwWCJh5KHghDnxVgMO
2os4ezptdNwo4jD5uYW52fntNk6YOMb2ugnHj6b+9P16Ww7/2i7rUu7Lq98aNyH27vtuCwoOIL1z
+lTa/32+tqbK/pMWaaaQtO8wPfkM8poxa+rMOfHePl42XlfWKPvxu/91Wv2k97Iv59LTLz9ujBs3
asbMKWPHj6ahFemRBmnjrz/9vm/3QaP9InaVSrXxty17diTdeueNc29I6DhPDfrAuh82/LlxO+kF
Gmj+8tPv5RVVjz6xgnUdDz9HNwOgvbTzRZ6ezj4+zd/PsisVBLov0OPKQYC2f4KrlZilcr1Qtgkr
3Vyb3w+FpSjDAdD/9u5MbLeFx+fNmDXFwlWmzpggEFhaZYyioUmnM18YYeLkOJHY+ujuxL2OfYL7
9xzquDFhtk3lRWmP96vPf/zgnU/tm260Onn87LOrXjPPv+ixDb9ufmfNR45IN9qqrKimd/TIitW7
tu23pX1VZfWLz7zhoHSjFf0FOZFy+oN3Pnvob0+RHinIL3rm8Vf27jpgdMAAQppOfvd/61578Z8K
uZJAHzIYDJ9+9HUv041W+3cfpLdmdOgQ04EN+RxAe7k5lXPjo2JHBe/Ze57+KFfry6UqXwnG7HWP
m4gnFnDo3qPn6+vlrdtrFDp/F9QZvS60HcHh7mLqNuj0+pLy7s1nBgC7y87KLSluX5Rh0pSxlken
00unTBtvtQeYuOfgklsWEAaiR61nzJy6Y+tey82Op6TKZHIHrUOh0+kOJLYPUNw93EaPjbHl6h++
8xl9eJbbBIcETo4fPzImysW0soazROIqlTbKGmX0lJOdf/xI6vn0DAtXN+j1n7z/X7VSNWvedNJ9
thyjnjx1XHhEqMTdzd3dTeLmKpE4u3u4S00LgjTSU15OQVFRSeb5LBtnkdTXW/+jU1Zasebld2uq
6yy0CQj0GzdxtLePl7u7xM1d4kr/c3MViZxoMkIfG81rcnMK6On0yXPEBtKGRtJ9aWcvfPD2p5an
HfEFfBrVTZg81sfby0XiTB+wWqVubJA1NsrqautPn0o7mnxCWt9g4RYuZ+as+ft7a95+3tnFmYDj
0d96mnmlnjhL7OdQ0tGgIP/rdq4KAg6A9h5eNknC5cTFhpgDDiq3UoGAowcCPYSXykzRRnmFlMNh
6/Wm7m4NRnBcN5RtAg4PiSngyCuquY6PKAAMFIl7OgkpZs6ZZvWKtI3VgINGJ5czs+1YrKEvzZo7
zWrAQQ/CH9iXvGjJPOIAx46c6njwfObsaVZHm9PM5d03PrE8hyhqRMSDj94zODSo3XaJxEXSVBhi
WNTQBYvn0BBh947ETRu3Wahb+d9Pv6fd7O7uhH27DlpIN2hecMfym6cnTBYIOxkoRIMY89SnEdGR
5i0X0jO3bdl9IuU06R21SmMaUdJ1ujFhUtyyO24MDR/c6aU0QaCn8KFhE5rqsNKcKGl/8ubfd3S3
OqlVBxKPfPbR1xYa8Pi8v91325z5M2jG0XY73Z/05OXjGTokZMy4UQ8++re0cxd/++l3GmR0dVO5
2fmvPv/OmndfomkOAQdb+82v9k03zDb8tnnytAm+fj7k+oOAA6CDpm8Rw8MHicUCedO88ewKxeSh
/bwsPBMFujcHHMTI8vR0rqw0Ha+oUaDO6PVCrb8yRcWjaYpKbhHmpwD0M9prPXwwpd1GHx8vW4oy
0h5yQKBvx9Ef7ezfe4ihAcfgsGDaj83rUAKjnT07Ex0UcHQ6wWfWPCvZU0V51VuvfVhWamlayt/u
v93GkTWuEpdld95Ew6wfvv3VXCCzU7RXplarb7n9RmKbqspqepWuLp06bcKjT93frQqXNOmgp+RD
x//77+/oIyE99cuPG7radSKR8PlXnoyJHUFs5uzivHjJ/OkJUz77+OvTp9KInfy+/i/Lq/xERA55
cvXDfv6DiA1iRg2P+eh1epD/h29+k0o7H81RVFT699Vvvvney7YXMRnI6O/1H9t/7OpSuh96Vu+W
vtb01NWlzz+1Jtfah8nF85c6zqJy83CLnzZxzLgY01ghF2f6o2n4UkMjfbEyLlw+fTLtUob14rJa
re7/Pvv+H/98iVx/UIMDoL1TaYX0XyGbPSo22LylWqaVKh1YE/FaRQOO1vNCQfO0FJnWVGeUwHWg
7QgON2dTpd68wmoCAP0qpbMxAla70K1sGehxOOlYtxatHFBm2rBYCY14si/nEnurqa7rWOV0ZEzk
IF9vC9dSq9Rvvmop3aAH9v/5r1e7O2/I08t99UuPz180y0KbX3/6w/Y+/Kf/+lql6nxuxdz5Cc+8
+FjP1u+gyci/PnuT9gJJj6Sfu7j9r87H7Dg5Cf/58ZpupRutaEj0yhurb1w6n9gDDdQspxtjxsa8
88ErNqYbraYlTH7rg79b2HWVFdUfvPOZAQtaOQz9nPzi39+23eIf4Pvqm89+9/N/7nvoTvreCw4J
pOkGaXpHBQb5jxgZeevtN9Jf50+/es+Wd2b6uQwaoJDrDwIOgPaOnyug/3JYrLiY4NaNORVyAt3k
6cIX8po/ZFRtVs2oVGCWynVB3ZJkubo6aQ2GWqn8RFN6CAD9qGOJBxaLlTDb1oAjYU681ekS9HC6
hSP/Axzt9dmyvMX+PfavRrl/z8GOGxOsJUqf//tbCyVFuVzOS689PSxqKOmRhx69x3Ktjc8/+rrR
hiUtaQ5y8ULnHa2AQL/7H7mb9ALtE65590WxuCcL3v360+9dXfTQY/cGdbFqso3uffDOGbO6sbhv
pwoLir//+lcLDWhH94VXn2RzerImC935b7z/soVaG7nZ+Zs2bCXgGL/++Ht5WWXrj39bcdtnX79v
yyJN9IVb884L9NfTasukfY6tmzswIeAAaO/sxRJ107qMY0YG8njNfzCyK1BQuicC3Jtn0lZVX6mn
hVkq14nWERwuLk4XS2ofePF/dVL8HgH0p5rqurQzF9ptjB0TTQ/XE9tIJK5jJ8RabcbctVScncUT
J8dZbXYw8Yh9R6kYjcakDvVNBALB5CnjLFzrwL5ky1nSo0/eHztmJOmFx568PyJySFeXShsav/z0
e2IN3V1dXXTzbYt4vN6WHg8ZHPTwqhWkm2jfsqs6FD4+XtNnTia99vhT9/cmJaHvsY/f/UKr6XIQ
cWCg/8uvP92bHRgUHPDU6pUWGvz286acrDwC9nb5Uu7WLbtbf3zmxceW3LqQdMf8RbOeXP2w5TYp
ySfVKqaOp+sxBBwA7en0htQLRfSMmM8bMaJ5sfeSOpUaEyu6L6hlsViDwchu+bxBndHrhErb/Cvj
4iIsKqkjANDfOh0jMHNO9w4yz7RhuMf59IyK8irCTAk2zFIxjVJJtucolfRzFysr20/im54wuV3B
yLZKS8q//m+XZQWomNEjej+CgKLZAZvdZZfheEpq4t5DFq6uUqm6WtuF3uz4idbjJFtMmTZ++Ihh
3bpKUtcPe/ykMcQe2BzOQ4/fS3rq26/WFRVZWizm8WcesPAOsdGYcaMmWczR/vOvr5g76WzAajs0
ZuXj90ydNoF0H43hRsdZWmJJqVSlHGHqeLoeQ8AB0IljZ0yzVLgs1uhRzbNUjJil0jOKDusAABAA
SURBVCMB7k7mMywWy9W1efhojRIjOK4LqpYRHK4uguLiGgIA/arTMQKurs7jJ3Wvhzl2Qiy9ltVm
+3YfJMwUOybGvWneu2X2Hfu9f08nnW0LtVFMS0u+9R91191O2u9d9dSDxB4GhwYtWDzbQoMfv1uv
13V56OLIoeNdjUEY5OstEjsRO7n59u4dAN/f9ZJAYeGhxE5GREf2rObu8aOn9lv8JZq/cKa9qvk+
8MjdTk5d1kApKS7bvTORgGPQNG3eglmkp265zcpasGdPnyfXGQQcAJ04frbg7MWS0lrZyJjg1snG
OZUKAt3k48rncdrP1lZojUodBnFc4/RGY2uNUWdnp6JijOAA6GedjhGYljCZy+3emnr0qHuCDaVG
af/fyMx1oenf/Vlz4q02O5+Waa9RKjKZvOMYh4BA3/CIsK6usntHkuVj+3Pnz/D0ttsCcLfecZOF
QRyyRtmhpKNdXXr5UpfLkXp42Do3yhajYkdaKCfRTm1NbV1tfVeXenhaT7hsNzl+XHevQgOjr76w
NDyHzeHcfvfNxE7cPdxnWnzP79q2n6G/zgMch8u5f2WvatBEjYywXIe4IK+IXGcQcAB0QqPVvfHp
rr8Szzs58cPDm1eQzqtS6g34cO8e+jWxdS2VhoYr5dOr5Qg4rnFK7ZUpXc4uwuJSLBAL0M8SOzte
PeeGBNJ98xbMtNqG9h7P2G+ZzD42c+50W5rZa5TK4QMpHcc4zLmhy51Mu5rb28ze79T8RbOJ/bi4
OseNszQSfvvWvV1dJGvocgBsV+uq9Azt80faXE61ocHSsFyVqufrznbU3bkzVPKh49L6BgsNpsSP
d5X0cO2YTs2YaWk2U3lZ5cljZwjY28LFc3q/EG90rKVFvosKS7Ta62stSAQcAF06m1ZEv0OMapml
ojMYC6pRIrHbAloCDoP+So8XZTiueao2a8SKBFy1CvOSAPoT7UkeO3qq3cahw8ICe1QBkR4wjBph
vSfJ3AL+9AmOjIm02ow+Qbssotkxe6LHdS2UAjmTmm558EhM7IjuLhpq1bSZUyxcmpdTkHH+cqcX
yRq7jBIK8ovsuwqp7c9a1mhp8Rf6wIj9BIcEkm7atX2f5QbzbrAeMnZL2NDBluuh7txm5SFBD9x4
sx3WEo4ZZamQMO3LFOYXk+sJAg6ALlVUNuTnV48aFdK6JacSZTi6LaClzqiRGDktA1yrsVLstU7V
pihvqK/bUytsOhwKAA5yYP+RjmMEZtowEaMrCbOtX/f4sdMyGVP/btryBO0ySiU/tzA3O7/dxgkT
xzg7i7u6itWu5twFPRmYY1nc2FjLKwTv2Lqn0+0yeZfvAZ1OX1JSTuwnINDPxpZyi+/MQrsGHDw+
z/aFiqi87Pyulncxo0lE1MgIYm9xFhdISjt7obDg+uonO1pEZLi7PWZpDRk62HKDvJxCcj3p3qxL
gOvNufTCJTfGBfi7lZSaJmpmVShmjzBa/gMP7fhJBBw2S28w7TeBkKtQmCqioc7oNa/tCA5XZyfF
9bdKGcCA0rG8KO10TUvo+UKY8dMnffd/v6jVlkby63X6pH3Ji5fMIww0eer4r7/4yfITJE2DL+LG
W18314JOy4taiFfKyypOnzxHusbmcMZPsM8iIG0JhPyQ0CAax3TVIOXIqarK6o7j7QUCgYWb3b1t
/4OP/o3YyZwbZtCTLS0tP6qTx89WV9Z4+XgSO/n6x3/b3njr5l2WG0yKH08cIGLYEMsNdvy195En
ur0cL3RlwmT7LCHk7e1Jf+sN+i6PHVZXX1+F3jGCA8CSs+mmrDo6pnmWikprKJfac1rm9YDNZvm7
NX+NUKmajx/S3q9cg2V3r2VtR3BIXIV5WEUFoP8UF5VmZ+W120g78EKhkPQUX8CfOt36uoZ7Gbv4
An2C0xImWW128sQZqbSB9JROpzuQmNxuo7uH2+ixXRa8SDl8klg0LDKMw+UQBxjaddFT0jQS/tSJ
sx23u7qKLVxr57Z92Vm5pM+5uloqYKFRa778bC3pDwaD4eiRU5bbRA63//ANKsJaBZMjh48TsB9b
5sHZgv6++1gM41TK66vzgoADwBIfN5FYbxzTZpZKNhaL7b7WWSp6/ZWj+jUKDOK4linbjOCQuAhz
ChFwAPSbvTuTOm6cNdf6SiiW2TLDpaS4vF+6r3Yx04bFYvQ6/cHEo6Snjh05pZC3L+81c/Y0C2NF
L168TCyKiLS10GZ3DR0WZrlB1qVOXmu/ACvTRr745Dt9n6+t5us/yPKA3LOn0w8fSCF9Ljc7v6tV
dc3ow44a7pCX2N1d4u1tqeAlfa/aa+UgoK/j4NBgYieD/HwsXGrfar4DHwIOAEsWzRrp4sQfOcTH
1bV5nfbsCiwW222tC6mwWFc6vdWoM3pNU7cEHBwOy0nIz0PAAdBPdDpdxyU8fXy8RkT39uAhPYwc
EOhrtVniHqaWGo2IHGLLE9y3K4n0VGJndVhnzbMUrFxMv0QsclDvl7Jakja3w0AhKjIq3PK1CguK
X179ZklxGelDIrFTSGiQ5TZf/Oe7zb9vt28ZVKsyrAVYoUNC+AI+cYyAICtpVNZlpuaVA01AgF93
l+i2QGJxSR37rgo08CHgALDk/CXTIvNCNju2ZS2VOoVOqry+FlvqPX83QcthElbrAROU4bi2KVum
qLhLRGqNtqyq50O4AaA3Thw73dDQfsGIOfNnEHuwZTnVwwdTNGqmVuGx5QmWFJdfzswm3VdTXXfu
9Pl2G0fGRA7y9e7qKvl5RVYPxg4Os9th4XYkbhLLDYqKStUdKi5FjrA+nyInO//Zx1/58bv/KRR9
t1yd1eRFq9H+vHbDs4+/ej4tg/SVjPNZlhuEDLaSy/SG1aVncxBw2ElIWLfX1rHAck0ZjOAAgCuO
ny0wnxkbe2WWyuVyzFLpHi6H7evafLShdUBolRwBx7VMrW0eweHmIsopwPANgH6TtK99iQcaNM+a
b5+FjRJmT7VaeFshV6ZYqykwYNnyBKn9ew+R7tu/52Bn92hp4k/GBSvDN9hsdscyn/Ziy1Igly+1
z3okEtcxXZcUaaXT6f/atHPVA8+v+2FDSVEpcbwE21YRKiosWfPye2+99q8D+5P7IKq7cD7TcgOf
QY56fUlT/RfLDXKy8gnYg5e3PV9HocWAQ6u5vr5yI+AAsKSyRpZXZOqbjR4eIBTyzBtzMEul+wKv
lOFoPrCvNRCZGrNUrlmtIzhcXYX7Uy4TAOgPUmlDx3VMx4wbRfucxB7o7YyfaH3BDtozJMxEn+C4
iaOtNjucdKy7XV+j0dhxaRt6GHbyVEsLZGResPJx6tDeL4/HE4msFKbNvtzJLJXbly8ltpE2NP65
cfuTj7z8/FNrtmza2SBtJA4TPjTMluTF7Ozp9M8+/ua+O1d9/u9v085dJI5Bkx1Zo8xyG4e+xG7u
VgbpZGXl9vGcnWuVWOxE7IdvMeC43iDgALDixDnTimgiLmfkiADzltJ6tVKDnnn3BLh38pWoGrNU
rl3KliTrUl5l4tEsAgD9Yf+ug7Qj3W7jTNsOXNsoYfZUq23Szl6oqa4jzJQwy/ruUqvVyYeOke5I
O3uxsrK63cbpCZMtl1coKa0gFvkM8iaOZHWWSllpeceNNEqYOz+BdEdudv5P3/1vxV2r3vnHx/t3
H6yvrScOsGLl3d2qZ0FfaBpLvfH391fe+/S6HzdePH+J2FVJcbnVNoMG+RCHsRp9atSauhqHvBbX
G5FYROxHKHRUWRYmsltpE4Br1bEz+bcvGs1iseJGhZxKzTdvzK5QRAe5ELBZoEcnQXWNQj/YjcC1
R6OjXarmQd0KpZZYH98NAA6xd9eBdltcXZ1tGXNhu7jxsfQ2O5b56PBIku5YfjNhoLETbHqCSXuT
bVl1pVViZ7NaZlpb2kYpt1KioiCv6PUX3yUOU18ntdxA1tj5NN4VK+/KuHi5qLCEdNPpk+foiTTV
FokdM3J0XEzk8KH2qs7oH+D76BMr/vOvr0g30cDuzw3b6EksFsXEjhg1euSYsTGe3h6kdxRK6yVI
fvjuNwHfUb1ZmUxmtU1jo6z3zxREInsGHDwBj0ALBBwAVuSX1JaU1wf4ukWPDKIxh/lQWE6lHAFH
t/C5bB9XXmWDtmkyM92Hpi5vNVaKvUap9VfGrxqMBsLCaEGAfpBx/nLHMQIzZk1ls+35K0lvjXbL
N/++w3KzfbsP3n73UlvqWQw09AkmzJm25Q8rT/DihUsV5VUW6oO2JZPJj6ekttsYEOhrdR1WekXL
DaTSBnoi/aehofN75wv4r7/93FuvfVRYUEx6JD+3kJ7oO00gEIwaY8oUJk6Kc/Po7XGSaQmT6V79
7v/WkR6RyxUpR07SEz0fHBJoSjrGj4oZNZz0iLzRepW37P4u8yl15Lyh64eTk5CAY+BLJ4B1H36T
uH7nObaQO2xY8+pZ+dVKrR5TELundZZK63DpGqwUe41S6toOicf4DYD+sX9fJ2MEZs2zT3nRtube
MNNqm7ra+nNnLhBmsnFSz56dicQ2hw+kaDXtV2Sbc4P1SRxy2UAvc94g7XIIgIenxzsfvjoyprfr
E6vV6hMpp7/5708P/O2p997696kTZ0jvLFg855kXH+v92qs0u9m6edcbf3//0RWrN/y6uaaqlnQT
jUvIgNcgxbJodsDAsJcxEHAAWFdQUrdl91mtTh8zqnlpLoORFFT33Upm14aOZTi0BtKgQsZxDVLp
EP8B9DOVSnX00Il2GyMiwwOD/Im9DfL1Hj5imNVmST1aamQgoDttWNRQq80S9xyysf7i/g7lRTlc
juX1UyiFQtmxospA09hg6fC+SOz0xrsvP/bU/c4uzsQeTh478+4b/37onqc3rd+qkPf8i9nUaRM+
+7/3Jk4eS+yhsrJ6/S9/rrzvGZq/XEjPtP2KChkDAo7GRuvTWAD6EaaoANhEqdJlZZWPjg3ZsP64
eUt2hTx8kJiAzYI6LcOh1LkKOQSuLao2IziMLCMLgzgA+tyRg8fpge52G2tqah1UoKHjXJiOkg8d
f+ixe+zVs+1jCbOmXsqwUi+5oUGWeuLsOGslTvJzC/Oy89ttHD9hjLOzlS8VA3/4BjH1fuU05bE8
DWrW3OnjJ8b9sX7r7p2JGnssvFpbU/fLT7//vn5rwpypt96+2N3D+nK2HXn5eD7/yhNnU9N/+/mP
7Kw8Yg80f6Gn8IiwW25bPH6S9do3MgUTAo4GBBwwoCHgALDV2bSi4VEBwUGehU0Lx+ZWmQ6kMHE6
cX9x4nPcRdw6ha7tLqtW6kN78j0EBrS2Izj4XJ5Wj3E6AH0taf/hjhtrqmp7MGzejg4fPHbDotmE
geITJn739bqO80raSdx32GrAsW/3wY4bbVmMRs+EubH0q5GsUe4qsVKnzMXV+b6H7lx628I/N2zf
v+eAQqEivUYTvV3b9u/fc2jprQuX3LJQ0KN1JWLjounp1Ikzm3/fnnHBPkuAZV/Off/t/0S275UE
AAAQAElEQVREDlnx0F0RkeEWWup1DPhziYADBjgEHAC2OpdetOyWcTGjgswBh0prKK5TdToqAboS
6OFUp2gkTbVazdlQjQJd32tQ2xEcfD5Hi2IrAH2rorzKXn0z+9q/9zBDAw6hUDh56viDiUcsN6OH
66XSBgtrbep0uoNJ7W/E3cNtzLhRxBpnF+vjRqdOn/jMC48ShqA7isYc9HT8aGryoWNHD58gvUZD
qA2/bt6768Ara54JDR9MemTs+NH0VF5WcSgphb7o5WWVpNcuZ+a8vPqt+QtnPvTYvV21cXG1/hJ/
+tV7AYF+BAC6gBocALZqaFBmZZXHxAS3bsmtZMBIwgEl0KOlDEfLKA4spHJNah3BIRRw5Uo7DD8G
gG6xvdplH8vLzs/PLSTMNMvaGq6kafzCgX2HLTQ4duRUx1IRCbPjbRkQ6uwsttqs47wkRpgwOW71
S4//8sdXz7z4WPyMSVZn61hVV1v/+svvWp1VZJmv36Db7lryxbcffvT523csv3lIT+OStnZtT/zo
3c+7Gqnh7Gx9ApdGxciXGKDPIOAAsFVIgPvkqMCRg709PJr//GRVIODonqDWgKPlAL/eSKSoM3rN
aR3B4STEwuwAfc1gMCTuGbjlPPcP4Mdm2YjoSB8fL6vNLD/BxM7ij9k2L23jYm0Qh1rJ4N6vUCic
Om3C088/8uP6/65554WFN83x9Or5LFaFQvXGKx/kZuWTXhscGrTszps++M8bX//wyf0PLx81ZiTp
haPJJ//9r//r9CJbBukoEXAAWIQpKoTNdnQNBRabxXLovdDbp8fDHX4XfbGvTHfh0Huhz4NNengX
gb7uQr7pV2b0qOD9SRfpmQalrqpR4+3S23XFrh/OQq6rE5fut7YbaxQ6CeqMXltal4nlcNjtft1M
H1eO/rxq+sDqi88rDsuhCxqwmj57Hf3ZznLwXZCmPLMHd2E0Dvz1Igao1JPnGgbwJPkDicn3PngH
l8vIr6Cz5k//7ac/LLcpKS7PvHg5cnhEx4tqquvOnT7fbuPI6KhBvt7ENi6uzpZfXKXKDsUsBoKY
2BH0dP/K5TlZeSdSUo8fTS0qKiXdpFZrPnz3sw//84a9Stt6enssvHEOPalUqhMpp+np9Klz6u7X
ST16+MSwyPBFS+a1227L0BWV8hp5iQEc5HoPOOh3O283EXEk+u2exxU69Gta0xdUYu57Ow7tqDh6
X9GukJuLkDi0w9A0uFMo6Mm+Ki6tNRiM9Gv6uNEh5oCDNM1SQcDRLYHuwotKWdtVNWqU+jAC1xR1
y+Dbjp+x9DdIyCfOTg78rTF/JDr+s53lJXH4XQj4XGcR4/dVz+5CrtTKML+pR5L2JrfbwuFyvl/3
aR8sX1JeVvn4g89bbqOQK48dTaUH6gkDJcyK/9/Pm6x+qdu/51CnAcf+PT0sL9rK2cWF7mYLDVRM
HsHRqSFDQ+npzntuLSkuO3Lo+L7dB2hOZPvVKyuqf1u36aFH7yF2JRQKpyVMpieNWnPqxJmU5JNH
k0926xbWfvPrpKnj2w1RcXV1sXpF5TX3EgPY1/UecBiMxopax6655SlxalRoNFoHDsIXCXk8Dlsq
d+DnHf2eTb+eOnpfebmJpDKVVufAIuG0W8Vik0Z5D780n8soGT0icNQwX6GQp1KZSqlnV8gnDHEj
YLMAGnCUyuhRfCNpXj20WokyHNcapdZImoZ90Q6qXHPV6ytxFtDfcYVKSxxGwOOIRfxaqZI4kq+n
c2Wt3KEjDGjgq9bolGoH/oII+Bz6F6SuwbHHA/29XBz95wNaSaUNp06eabfRtARpnyzO6uvnEzVi
qNX6pkl7DzM04KDd0dgx0WdS0yw3O3LoxAOPLKd94LYbaSxCn3i7lgKBYHL8eGIzF2uv47UXcLQK
CPS77a4l9HT65Lmd2/adPpVm4xV3bdu/5JYF3jZML+oBvoA/OX4CPa2oqd23+9CenUl1tfU2Xvf3
37Y8/MR9bbe4uFr/PVWpHPvXDYDpUIMDoBuOny2g/wo43FEtpUYrGjQyFfrn3UADjuZzLV3DGoXe
gJHo1xC1rjndoOQqHIEH6FMHE492rF84fdYU0lemJ1gfj3D2dHq3DsIPKAmz4622UavVRw4eb7cx
7ezFysrqdhunJUyiPWRis4AgK8tn1NfXG671lbnHjBv1yhurP/r8bRo22XiV9b9uJg7m4elBw5cv
v/vXPfffZstiKNS+PQerrn5L+AX4Wq0jW1tja4ACcH1CwAHQDSfSCsxnxsZeWUslB2updIeHM0/I
a/rkafkT3lRn1IHDdqCPKdt0rhBcAfSxfbuS2m2RuLrE2bAEqb3EJ0zk8a1XF07cy9RSoxMmjxGJ
ra8Q37GYaKdPedZcW8uLmg0fGWG5gVarKy2tINeBwaFBr731nI1zT44cOq7T9cXhKPrmv+mWhZ98
8U5QcIDVxgaD4cD+q9YMFomcrK7VUlRYTACgawg4ALqhTqq8lGtaC31cdDCH0/zrk42Ao5uCPZsG
cbTp+9Zglso1pHUJlSYOr/QJAK2yLuWWFLcv0DB91hQ2u+++7wmFwklTxlptNpDXebGMy+UmzLI+
SiXzYlZxm6KYMpn8eEpquzYBgb5Dh3WvCNXwkZFWj/AXFlxHHeD5i2Y9/fwjVptp1Jrc7ALSV9w9
3P/50WthNiwreykju92W4dGRlq9SXNjtYqsA1xUEHADdk5RimlrM4nOiovzNW4pqlFo9BiB0Q/Ms
FdaVbnCNAivFXjtUOvw6APSPTlODmfO6N0ag92yZxFFZWZ1+7iJhpplzptnSLLFNxY3DB1K0mva1
h+bckEC6iR7hDxsSYrnN9dYBjp8xaf7CmVabFReVkD5EX6nVLz0mEAgsNyvpsDTM8JHDLF+lqLD0
mp+FBNAbWCYWoHt2H86kp/feunVUTND586aDJAajaS2VYX59Ub/t2hDkYQo4TBVGjc0H+GsUGMFx
7VC3GcHBYhkxiAOgb9Bj1MmHj7XbGD40NCjIn/St6FHD3T3crJZaTNp7iLYkDDQ4LDg0fHBedr7l
ZvQJLr9vmXn4zP4O5UU5XI4tSVBHI2KicizedVFhX/Tk/7duU6fb71h+M+lz9z5wJ83LOg5fakta
30j6lq/foJWP3/PZx99YaFNb274YzQhrIzgMBkNJSbktU2B64/TJc5cv5XTcHhEZPmZsDAEYwBBw
APRE2vmi0bEhv/yaYv4xpwIBRzd4uQh4HJZWf6UbXE0P+huNbBZ6wtcCJaaoAPSHlCOnFPL2yyvM
6M4SpPbCYrFmzYn/ff1Wy82OHjm1cpWq3VIjTDFz9tTvrAUcDQ2yk8dOT5g8Nj+3sGMaMm78aGdn
m0pRtjN8RMRfm3ZaaHDx/CWj0chy5J9U+rw2/ral4/aQ0MCOAcem9Vs12iujV4ROwiW3LCB2xRfw
b7p5wX8//d5CG2mdtO2PlzKyzqSmt90ydkJs+FA7L1s/Y9bUX378vbamy5K6Op1eoVCKRFequpgG
6YQPzrX47rqQlunogOO3dZs6fQzP/X0VARjYEHAA9MTZc0XxU4aFDvbOy6+iP+ZWKdA/75YgD2Fu
lbL14D79Jlav1HuI8Il0LVBpr0xRwfgNgD5zYF8nYwTip08k/SFhzjSrAYdWoz2UdHTuDdYnFwxA
0xIm//Dtbx0XrGknad9hGnDs232w40Uz5/Rk+AYVGxctcXWRNnQ5HqG+TnohPXNkTBRxmBPHTne6
feLkcR03/vnH9nbRm90DDipy+FDLDdTqq1b1unwpp11Gw+Vy7B5wkKZAKvnQcQsNNCp124CDNK2t
YzngSEk+OX/RLOIwtTW1nT4AGiSNHR9LAAY21OAA6InLWeVKpSZmVJD5R43eWFSDZcm7IdC9/SG7
GiUmlF4jVC1jc4ym5WKRbwD0hZrqurQOJS0mTIpzdumf0YW+fj7DRwyz2mz/nsOEmZydxZMmW6+l
evL4WdpXPJh0pN12dw+3uJ52FHk83uKl8y23SUk+QRzGaDSePN55wDFhchyxQX2t/Rc6DQjyd3W1
9G5393QjFtVUOWTp4mHWkheJu6TdlrnzZ1oe3XM+PaNB6sAZNylHUjvdHjd2FH37EYCBDQEHQE/o
9IYLGaWjRrVdLBYBRzcEepgDjjazVBBwXCvUrUVGWVglFqCP7O2wOiw1Y+YU0n9mzLJ+79mXc4uL
mFoRM8G2UqMfvfffjlOHZs626bpdmbdolpOTpak9x46m0hiCOEbKkZONDfKO2/38B4UMDrLlFqpr
aokDDLZYftXd3VrAUeuQgCM0zNKj8vRy73gkQCDkL7xpLrHo6GFHZVj0nbN3R2KnF42fNIYADHgI
OAB6KCe7PMDPzcOj+XBBVoWcgM0GSQQcNv2bzmr9BoY6o9eMKzU4MHwDoE/QD9KOkyAkri6j+7UW
4JTpE3h86wd79+08QJhp1OgR7h5uVptlXszquHHWvF4FHCKR0/zFsy00qK+THtx/hDjGhnV/drp9
/kJbJ01cuphNHEAhU1i41MPaCI5LF7McsTqJXG7p+6G7h3un229YNJsv4Fu44tbNux20lsqJlNNF
ncWObh5uk6aOIwADHgIOgJ7g87j3Lx3nzeONGzPYvEWu1ldK1QRsQ6MN8yyV1h5wrUqnN+KA/7UA
y8QC9LFzZy50XLJkxpx48/od/UUoFE6aYr07dDDpiE7HyIDbVEt1bk9yihEjIwf5epPeWXTTPC6X
Y6HBuh83dlyYtvdOnTjTVe933kJby6kccczog9quZ77Q34WIyHBikUwmTztr/6WL62qkFi6NGDak
0+0urs7zLJanKS+r2LF1H3GAjf/b0un2JbcswPwUYAQEHAA9odHqzD3z8aOvjDzMrlIQsFnLLJVm
RiOrTolBHIxHjySrdQiqAPpU0t5DHTcm9LSGpR3Z8hhMS40cP0OYaeacngQcM+3x0ri5uS5fcbuF
BjTz2rRxG7ErtUr93ZfrOr2oW73fSxlZ2ZdziV3VVNdZWKxkRPQwF1fr9Wi2bdlD7C0zI8vCpROn
dlnJ5dY7Fvv4eHV9VbLxty2NDTJiV3t2JublFHTc7urqPH8hI+sBw3UIAQdAD51MK6L/Rg/1FYsF
5i05FQg4uiGgaQRH265wjQJlOBjPND+ldWYKpqgAOB497Hy8w5IWQ4eFBQX5k/4WHRNlyySOpH3J
hJkG+XqPjIns1lUEAsHk+PHEHhYvmTdhkqWinht+3WzfEif/9/kPlZXVHbdL3Fznzk8g3fHDt78S
u0rad8jCpROn2DS34kxq2sXzl4j9aNSalOSTXV1K95uFWrzOLs6r//446Rr93V/7jT13Y2FB8Vef
/9jpRTffvhjDN4ApEHAA9NCJc6aEm8tmj24pNVrVqJGpMAbBVv5ugnb9Xyykcg1Q69quEYuhHAAO
d/hASseZCDNmTSUDAIvFmj1vutVmp0+ek0obCDMlzO7ecIxpCZMs11bollXPPmT5IP8//v5+VWeR
Z+EMmwAAEABJREFURA9sWr/1UNLRTi96+PF7BcLuPamMC1mb/9hB7KS+vmHrn7stNJgSP4HY5rOP
vrbju/GPDVvV6i7nL0+aMtbyWmPhQ8MeeGS5hQYHE4/89vMfxB6qK2ve/ccnnV4UEhp0w6LZBIAh
EHAA9NDpCyVanalDPq7NLJXL5Sg1ais2mxVgyjhQZ/SaomozP4VFMIIDwOES97ZfaZXD5UydZmt3
ztFsiVroX4H9uw4SZpo8dbxAILC9fc9mtXRFJHJ64dUnOV0X46irrV/z8nvSXi8punXzrl9++r3T
ixbeOGeCDSvmdvTz9+tPpJwm9vDpR1/JZF1+AaOP0Jb5KWaVldXvvfkfYg/p5y7+/r+/urrUyUm4
5NaFxJoFi+eMmzjaQgN6F7u27ye9U1db99qL/+x0eA59nC+++hSXyyUADIGAA6CHNFrdmQvF9My4
kYE8XvN3i5xKzFLpBvMslVa1Kj3qjDIdKowC9KXiotLc7Px2GydOjnN2sbU752i+fj4jRlqfxLF3
1wHCTHwBf1rCJBsbBwT6RkQOIXYVOiTk0VUrLDSoKK967onXehwl0ODgs4+/+eGb3zq9NCx88P0P
Lyc99e8PvzzQ6wlK76z56Nzp811dGhjov/y+20h3XM7MfuPVD+rqpKQXzp4+/883PrHQ4MFH/uZt
cfRNqydXPzw4LNhCg2/++xN9jXpcj+Pk8TPPPbmmsouRPquefaj3NXEB+hLSOICeSzmdP35UiJDH
GzE84Oy5QrqluFal1hkEXESHNgnwEJJcaZuj/Kwapc5HhEmeDKZsM4LDSDCEA8BuNvy6+fy5jHYb
a2s7qaqYk1Xw+ovvdnojS25dMGbcKOIAWzfvPtlFF7qioopYQztXf3/ubS6nk5EIK1fdGzgA6olY
MHPONBsDmtndLFRho4Q58WJn8ftvdznuoLamjl46eeq4FSvv8vD0IDZL2nv45+/XSxs6HwBC85q/
r3ma9IJarfnsk29OHDt9/8q7vXw8STfRcGTj//4qL6uw0Obp5x/uwZygtDMXnn707/RRTZ85mXQT
fTwbf/vrwH5Lwc2ESXEzZts6j0wkcvrnh69+8M5nZ0+nd9WG3l3qyTP3PXhXt6anVVVW//rTH13N
PKLue+jOiV0Mz9m788DhAyldXbG8tJJ0bd0PGzb/3vkEJe9BXk88+xCxt9KS8v/7dG1Xl5aXW3oL
HU0+3jFHbuUkEioVqs7vtLicdI3u+a7mVb3w2pPOzuKO2+nr9dlH33R6lZqaWtK17Mu5Xf1RGBoZ
9jeL5YqZCAEHQM+lnMmbPiF8kK8kOibIHHAYTaVG5cMDXAjYIPDqERykqc4oAg5GaztFBfEGgB0V
F5VcOJ9pS0vav+qqyzd9Vrd7azYqLy238eF15VIXi02olCoysEVEDqFd/RKLnRnSNHWoB71lG42f
NOa9j9e8+4+PuwojiKmfdpKeaH916oyJllfwLS+rTD97cdPGrZUVXdbv8PMf9Ma7L7l7uJNeO56S
Sk+xY6JnzJoydNgQXz8fy+2l0oZ9uw7s2XmguqrGQjOBgP/sS4+Fhg8mPSJrlH360Vc/rV0/PWHy
xMlxQSEBTk5Olq+SdvbCzm37rA6WGTVm5JPPrSTdIRAKXnvruS/+/W3HKWmtGhtMY23+WL916vSJ
0xIm0xeoq5ZqlTo3u2DXjv3JB4+Rrt374J2Ll8zv6lIaSvb4V74gv7iri4IaAogDqJWqHj/amuo6
eurqUjd3SX2PBvsUFnS5E/T6zmvSqdSanj0LmUze1RUFTt2YYccUCDgAek6t0b/x6a55s0fMnjmi
dWNupQIBh424HLavhF9Wr2ntCKMMB9O1TlFpKq2ChAMArguz5s346bv/WW4zbvxoicSVOMzQYWH/
/Pj1d9Z8RA9WW2h27OgpehKJhOHDhohFIpHYSSwWcXjchvqGxkZZfV1DQV6hWq2xeFemdOOt91+2
S7rR6uzpdPMIBR6fFxgc4O4ucXEWiZ3p/5zMlTgNeiON+ejJapZEmpY1/fs/VtN9QnqnvrZ+yx87
tjTVQ/X0cvcP8HWmx9ZdRC4uzq1lKRRyRV5OYX5egUJhPYxLmBO/6ukHSY88/vSDg3y9f/t5k4U2
9NXf8OtmegodEuLp6SESC0ViEX3ICrmygb7CjbKyknILuVWr+x6ylG4ADGQIOAB662x68ZIb48LD
fbKzTePxcquUeoORw0bXziYB7sJyqYZ2hs1fX7CQCtOpr4zgYLGwTCwAXB9mzJryy48b9TpLf8IS
5jh8aRtfP58PP31j8+87Nv+xo+PaOm3RrnjamQukRyZOHvvgo8ttTzf+tuK2nVv3Wzhe3Q595HnZ
+Xmk52LHRD+86l6fQZYqR4wZO6owvzj50HGNtTSnleUj+VbRUGn5itvmLZhFeuHWO24aMTLq+29+
sTBpwiwvp4CeSPc5uzivWHnXjJlTCAAzIeAA6K2KCik9xcSEmAMOncFYWKMM9RYRsEGghzA1/8p6
bPUq+v3QyOWgY8xUytYioyzUiwWA64VE4jp2XOzxlNSuGrh7uNEeNXE8oVB4x/Kb5y+Y+fMPGw8m
HjHatXS3j4/XQ4/fO2ZsTLeuNfeGmfSUk5W3b9fB5EMptgxz6DGfQV73PXinLau6BAT6Pf70g/c/
fPfhA8f27zmUfTmXONKsudOW33ebq8QOI3yjRkZ8+J83Dh9I+fXH3yvttAawGT0sMWfejLvvu3Xg
VCkG6AEEHAB2cDataOyYwZs2nTT/mF2hQMBhoyCPphmtVwINVq1S5+OMMhxMdaUGB4ZvAMD1JGH2
VAsBx4zZU9nsvitA7ubh9sSzDy1eOv+b//6YeTGL9Fp4RNgNi2dPnTahx8uFDhkaSk/3P3L3hfRL
Z1PTz505b/uYDqvYHM7ouGj6EoyfMMbCorkdOTk5zb0hgZ6qK2tOnTx79nT6+XMZSvuVffHy9pwx
c/KsedMtDyfpgfgZkyZOGbt9y54/NmxVyJWkd5ychDNmTV20ZK6v3yACwHAsedklwhy3LLyX2A/9
+j3Iw7m8poeLKtnIU+LUqNBotA4ceC8S8ngctlSuJg7DZrO83UQVtXLiSF5uIqlMpXXkMpPOTnwW
mzTKbR2OaKPQwV4vPLvgrbf+LCsz1RkS8tiPzQohYJufkourGzWt/eFx/k7DvYUEmOnX9Dpt02+w
kb6enE6+zUucBfR3XKHSEocR8DhiEb9W2tsvfJb5ejpX1MgcOkzFzUWo1uiUagcWphHwOfQvSF2D
Y4s4+nu5lFY3kv72x/YfCcD1p6ioNPXE2TMn0y5evGzQd+/rKA0LJk6OW3jj3GFRQ4m91dXWnU09
f/L42ezs3Jqq2p7dCE1eJppWJJlix4Ig59MyTp9Ky7hw+XJmNukRZxfn2NEjEuZMix0zkjiYWqU+
d+ZC6qmzp0+m1dZ0ewaNr5/P/EWzZ82dJhI5EYBrAkZwANhBY4NSZDDGjgopK0ujP6q0htJ6lb8b
euk2CfRwqmrUktYyHKgzylh6o1HrwHwSAAC6LSjIn56W3LKAHuc/fepcXm5BfV1DQ0OjrFFeX1ff
QI8sqVRisUgoEjoJhPRfiZtrcEhAQIBf0OCAoKBAgbDba6zaiEYSCXPi6YmY6nQqc3Py83ILC/KK
KsoqFUol7bcrVWqNSmWe0uLiKhYKnEwP0Ung7e05JCIsYtiQ4SOHEQcYGRNFT+bzNB4qKijOzc4v
yC9ukDbSx6RSaUwPTaXRarROTk0PSkgfldDZWRQyOGhYVPiQoWGDfO08XsMCgVAwftIYeqLnc7Py
z529UF1V3dAga5A2SOsb6WOWShv4Ar6TUOgkEpoep1js7esVFBwQGOgXPDjQ28eLAFxbEHAA2MEj
d01xFfInjx68c1eaeUtupQIBh40C3IVnCxtaj4RXK1BnlKlUWtTdAAAYoERip6nTJ9ITGXjoY2sb
Kwwc5nho8tTxhAnChg6mJwJwfeu72YAA17CCYtPQyuFhPq6uzQP8cioUBGwT7NmUBLV0jRs0Bp0e
/WRGUrWdX4YSHAAAAADQtxBwANjB0TOm5cxYLNaY2GDzlhq5Vqp0YJWBa4kTn+Mmumo0WbUSs1QY
6UqFURMkHAAAAADQpxBwANhBTkFNVa2phN742Cu1RbPKHVuT9VoS6CFs2x2uwSwVZlK2GcGBQTgA
AAAA0McQcADYx9HUfPrvmKgAHq95fbLsSsxSsVWgu2lqj9HY3CmuwQgOZlLrEGsAAAAAQL9BwAFg
H0dPm2ap8Hnc2Jgg85bSOrVSg5EINglwF7BMQziaR3GgzihDoQYHAAAAAPQjBBwA9nE5r6qy2jRL
Zcyo4NaNORjEYRuJiCcWcFp/bNQYNDosN8o8VW2SKfOivwAAAAAAfeZ6XyaWzWJ5uYmII/E4bDdn
ocHowJHbHLapJ9E6M8IRWKZ7YffBvnJ3cXL0vqL/CngOeed/9euR6VOGDR0e2Lolp1I+MtCFgA2C
PYUXS2Stx/0vVqtjfZ0IMIRWb0jMl1fIm+cWsdgszy4+LrgclpBPREIecRj6iUh/0x39eWX+8+HQ
OTlcDpvP44id+MRh6LNgO35f0V/rHtyFQqWlJwIAAABgs+s94KB9aalMRRxJ4iykX9G0OgcOuRcK
uFw2W6bUEIehX4LdXISO3lf0LmQKjU7vwEP3IgGPpkFyx3xpTr9cllVY9c83l0VG+mdmlhJTwKHU
6gw8LoZKWaFQ60vq1G0nNZyrUJU0aqcEidyE1/vH1MAn0+j35cqk6qvmp3T1ceHsxKe/4yqNA8us
8LkcJyFXKlMTR/KSiOhzdGjA4SIS0A9EtUP3FY8j5HMb5I7dV95uoh78+dAbUNIFAAAAugc9B6J1
8Eh4o9FIv8079F54XCObGB16F+ymgQ+O31fE0ftKzzOy2A58IlqZJiurImZUkDngoAprlUN8xAQs
2nK6okGpYxEW/X1pndpQrdBvudQ4apAQQzkGslqlbm+OTKVv7ovSV9DIoa8hy9DFbxmNlWnH1bGf
V/TejY7/vGr6SHRoF9y0rxz8kUg/2+m9aB0+I4ylxaQzAAAAcDwcWAaws3PphaPbLBabXYEyHFb8
daaiTNp8AJnLZU+cOMQcqJmdq1BtzpRWK7CuykBU0qDdmdV4dbrBZrHxlwUAAAAA+gG+hgLYWVp6
saurU1CQh/nHnEqF0YiB1l06mlXXNgO6//7p99wT//LLiwP83Vo3StWG7VkNJ0oUOj325AByuUa1
L6+xdWVYI803uCwWG7VFAQAAAKB/IOAAsLOGRmVJcW1MTPNaKiqtobTOsbVLmCurXH4sp771x0WL
R48ePZieCQjwePnlG5fcFMfltpbOZWVUq7dckpbLMJRjQDhVokgpVrYWhfUf5BoU6EnjDQIAAAAA
0E/wZRTAzkKDPGNCvKY0ddTNsrFYbGdo7rPjXGXrj2PHhi64YVTrj2wOe+686NdeWxI62Lt1o0xr
3J3TeEWqCrEAABAASURBVKRIjkVk+5HeYEzKl12ovlKWMnLooPdfWVJZ20gAAAAAAPoPAg4AOwsY
JOFzuZGDvV1dm0tjZqEMRwdSpfbP1IrWGSehod733hvfsZm3t8tzzy+4446JQsGVVUWzazV/Xmoo
kmL9yH6g1hl25TQWttn5E8eFvfncwka5Sq1x4FpRAAAAAABWIeAAsLPU80WGpqUVJowdbN7SoNTV
NDpwEV/GoZ3kP06Wq1tGYdAU4/HHZ3M4nX8csVisadMi16xZGhXl37pRpTMm5ssO5MuUWgzl6DsN
av22yw3ViitBxoIFo55+aCaXw8kprCUAAAAAAP0KAQeAnSlV2su5ppkXE6+apSIn0MRgNG5Jrahv
WRXFyYn/5JPzRCKB5WtJ3ERPPDH3vvvinZ2vtCyQajdnNuTUqgk4XqVCu/1yg0zbPOqGw2Hdv2La
okWx/KY/I7lF1QQAAAAAoF8h4ACwv+2JFzbtOOvu4iQUNk+syKlUEmiy93x1cUvVVTab9fjjsz09
nW287vjxQ157benYsaGtWzQGY3KRYnd2o1yDoRwOVFCv2Z3V2LqPBXzuU0/NGzsujGv6I2KqM5qH
ERwAAAAA0N8QcADYmdFgOHIiZ92mk8/+Y5PE1cm8Rmy5VK1EhQJCTuXWXyiRtf54773xYWE+pDtc
XIT33z/9iVWzW0ucUOVy3eZMaUaVCivyOsL5SuWBfJmhZcEUNzfRCy8sCg/3JaYJRM1tsguqCAAA
AABAv+ISALCvNl3sisoGU6/QaDrIfblcNipYQq5juZWKQ5frWn9csGDUuHFhpEeihgeu+cfSPzed
Sk6+bN6iM5ITpcqcOk18sFgi5BCwB4PReKxYkVWraU0y/P3dn3hyrqQlXdIajVkltev/PNUox0Qh
AHAImUz+58ZtlzKy83MLvX28hkSELrpp3uDQIAIAANABAg4Ae2OzaL+wNeZgNf1nNBovlMiG+7vw
uNfpsKkKqXr7uYrWH8eNDVu0aDTpBSch/667Jo8bP+TnHw9X1zSPCqlR6rdeaojxFUZ7C1lsFoFe
0OmNSQWy0kZd65ao4QEPP5TAF1z1h+Po2YLU80UEAPrD80+tyc3OJ31LKBRK3FxcJS4SicRV4uzu
7u4f5DskfHBQcACxt7ycgg/e/rSysrnKT2FBMT0dOXT8gZXLZ8+fTgAAAK6GgAPAzlgsFo/P0aj1
7TaWSdVfJRXOj/YK97W15MQ1Q6bS/Zlarm3ZJWFh3ivun0bsYWj4oNdeX7J169nExAvmxWvonZwp
V+XXaaYEiz1F+IjrIYXWsDdXVq+68jaeMmXonXdOYrPbJ3TFJai+AXB9UVHlqory9hPTBAJ+SGhQ
WPjgSVPGjYyJIr1WXlbxyvPvqNXtB4hp1JovP/uey+fOmDmFAAAAtIFv/wD2JxTw2gUcpGkoh0Zv
/OtsVaBb4w2xXi4t9UeveVqdYdOpckVLgUpPL+dHHplF7IfH495889hx40J/+vFwSWm9eWOd2rA9
q3GEtzDWV8jBUI5uqlfq9+Y1KloWTGGxyNKl42bPHtFp46KSOgIAQIharbmcmUNPu7btDw0fvGjx
nKkzJnK5PfyqaTAY/vXefzumG62++/Kn6Jjhnl7uBAAAoAWKjALYH5/PaS3FIXbiekn4bS8trld9
e6DoWM710i3cfq6yWqY1n6fRz6rH5zg7C4m9BQV5vvzyjYsXj+a2TAKiL8D5KtXmTGmVXEfAZmWN
mu1ZDa3pBpfLefjhWV2lGxqNrrJSSgAArpaXnf/ZJ9+svPeZLX9sJz1y6WJ2nsXZNwqFKmnfIQIA
ANAGAg4A+2Ox2caWJSfkSt0jiyPmxvlxOVfGEdBLj1yu+yapoKpRQ65pBzNrcqual8hls1mPPjZr
0CBHVVplc9g33DDqlVeWhAR7tW6UaY07shpSiuQaPdaRtS6vTr03V65rqSDj7CxYvfqGmJgui/mV
lNRh4RoA6Iq0vuGn7zf8/bm3Kyu6vdBSVlau1TbZl623AQCA6woCDgCHMLb53bqYXz9rjO/qZVGh
vuLWjSwWq1Ft+PlIya60Ko3u2lxB9nxxY2p+Q+uP994bP3SoL3GwQYNcX3hx4W3LJgj4LeOiWazL
tZrNmQ2lDdd4nNRLZ8uVhwoVrXmFj4/Liy8tDgnx6qq9kMUO9XIZ2nUDAADqUkbW6lWvHtif3K1r
Seutjw6rq8UIMgAAuApqcAA4BM0vjMRoHrNxLrd+QpS3h4vgkcURZ7Jqtx4vkSuvTJq4WNKYVSGf
O8JzmL8LuYYU1Sr3nq9u/XHevOgeLwrbXXTnz0iIGhUb/OOPhy9fLjdvVOqMe/PkoW6acf4iJx6y
3avojcbkQnl+vbZ1y5AhPo8+Olsk4lu4ljOX5ebpMnHM4KyCagIA/eHD/7xh4dK9Ow/83+drLTQY
MTLyzfdfJjarq5MqZHK5XFFeVnk5M+dSZraNa7goFKrPPv4m82LWI0+sILYJDrG+EGxQSCABAABo
AwEHgGOwWK1lOHLLZAqVTiQ0/bqNHuoRFSzZfrzkxKVqYp7GwmJp9cbtadWpBY2LY31cnK6F38o6
uXZLakXrWIDY2JAbbxxD+pa7u/jpp+cfO5b9++8nFYrmMnV59drSRum4APEQdz6BJhqdYX++rFJ+
ZRhRbGzw/Q/M4HKsxEBc05ucVFbLCABcH9zdJfREz0REhk9LmEzPSKUNf6z/a8+OJK3WerWjvbsO
8Pm8+x9eTmwQOiTYapvBodZDEAAAuK7gMCaAw7Qs3mE0krTcKyVFhQLOLdOCV900zEsiaNu8rF71
7aGiY9l1BgOzq0WotPo/TpVr9M35RnCw54oV01is/lnKZOLE8NfXLBkzOqR1i1pPkgvle3MaWxd2
uZ7JNPrt2Q1t043582JWrpxpNd3gmV5Q02uaV4zhGwDXL4nE9f6Vy7/45sOJk8fa0n77X3v/3LDN
lpbBIYFjxsZYaODh6T5jFpaJBQCAqyDgAHAYFmkdwpCWV9/uwiAf8bO3RM0b68dr6UmaZrUYydGs
um8OFFVI1YSZdAbjn6kVDS1zcNzcRKtWzeHxOKT/uLo4PfhQwqOPznZxubJ6S6lMt/mS9FK1yngd
F8msVmi3XW5oUDfvATabde+9U2+8yaaxNrymwIqGcTmFNQQArm+e3h7Pv/LEI6tWCATWB8et+3Hj
/j0HiQ2eeu5hX79BXV36zAuPOrs4EwAAgDYQcAA4TJsxC+ZZKu0u53BYM0f7Pndb1BB/57bXkmsM
v6SU7jxXqdYyb4jBjnOVZfXN6YxQyHviibmOWBS2B6KjA9esuXny5KGtW+jePVai3JnV2KC+Nou8
WlbSoN2ZLWt96gI+94kn5kyYEG7j1c3zU4rL6/V6LKMCACZzbpjxzoev2tLyv//5vrSk3Gozml98
8sXbS5ct5HCvSsmjR0X939qPho8cRgAAAK6GGhwAjsRmEYOp+2eepTJxuHfHJm7O/JULh57Lqd2a
UtLYtvhoqTyrQj5nhFdUAGOKj6Zk12VXKMznWSzWo4/O8vNzIwOGSMRfvnzKhInhP/5wqLZWbt5Y
pdRvudQQO0g40lvIYvfPPJq+d7lGlVKsIC2LGbu5iZ5YNdfPvxsvFo9lysfzimoJAECL0CEhTzz7
0Gcff2O15W8//b765VVWm/EF/OX33XbL7YuzLuXm5eT7+PqEDw319sHiTQAA0DmM4ABwJIuzVNoa
NcTjuWXDJ0Z5tZYmpQfIdQayM7163dGrgo8BK6tcnpJ95TkuXz65DxaF7YGh4YNef33p7NkjW7fQ
DOp0uWpbdmMdE/Zz750oUaQUK1vTDX9/9xdfWtytdIO0VJjJzKkkAABtzJg1dfb86VabHU0+mZ9X
RGzj5OQUEzviplsWTpoyDukGAABYgIADwJGszVJpSyjgLJ0a9OTSSB+3q+Z0VEjV3x4sPHq5zmAY
uHMByqXqHeeu9HVnzxo+adJQMlDx+dybbx774ouLfH0lrRtrlfqtlxtPlyn1A3g/95LOYNif25hR
faXCy4jhAc89d4PE1Yl0k1Sv+/Wv1MSULAIAcLX7H7rblmIcP373GwEAALArBBwADtbFWipdCfAS
PXPLsAXj/fjc5iuaio8SVkquqfhoa3mLAUWq1G46Vd5aimHkyMClN48jA15IiNffX7lpwcLY1hVD
6DNIr1RtudRQJb8Gh3KodYZdWbLixitPbcqUoY8+Nkso7MmKuVX1yo07zmq018WYFwDoFoFQMH3m
VKvN0s5cqKrEMkwAAGBPCDgAHMzmWSqt2Gz29FG+q5cNHxro0uZmWHKN/reUku1nB1bxUdpt/uNk
uarlIfn7uz/44Iz+WhS2u2i0sWhh7Mt/XxwSfGXMc6PGsCOr4VixXMvw9XrbalDrt11uqFFdKae6
dGnc3XdPoW820iMlJai+AQBdmr9opi3NUk+cIwAAAPaDgAPAwbozS6UtN2f+gzeEL5812FXEbXtr
mWWyr5IKLhQ3kgHAYDRuSa2oV1xZFPaJJ+by+QyrXuzn5/7iS4tuXjqW21qon8W6VKPZnNFQ0qAh
zFcl122/3CjTNkdtNNZ55JFZc+ZEk14oKrY+HAkArlshg4P8/AdZbXbu7HkCAABgPwg4ABzO2M1Z
Km1Fh7k/d9vwycO9WmMSFoulM5Dd56t/OlIsVWpJv9p7vrq4TmU+zzetMzpXIul2NYcBYvackWvW
LAkPv/KNXKEz7suTHy6Uq3UMHspRJNXsym7QtBQWEYkEzzw7PyYmiPROMUZwAIBF4RFhVtucO31B
r7seF+oGAAAHQcAB4HCs7s9SaUvA49w0JeiJpcN8Pa4qPlrVoPn+YPHhSzX9VXw0NU96oURmPk+f
48MPzxxQi8L2gKeny7PP3nD33ZOdRLzWjbl1ms2XGvLqGDmU40KlKjFPZmhZMMXby+XFFxeGhvqQ
XisqwQgOALBkyNBQq23UanV5ORZjAgAAu0HAAeB4PZ2l0laAl+ippZELJwTwrio+Sk7kSr8+UFTa
Moyiz+RWKg5eunIM//bbJ0ZF+ZNrwpQpEWvW3DxyZGDrFpXOeKhQvi9XptAwZiiHwWg8WiQ/VaZs
ffuFBHu98OIib29X0jv05gRG4u0mIgAAXfP1sylLldY3EAAAADth2FR5u6Pf/J2derKCgO04HLaT
gMtvndvvAHweh81mOfSJ0B1Fu9MO31dslkjA0/McOB6B7itHv+j0tWB32FdarV6jMk0nMc9SmTjc
m3QfveVpMT6xQ9w3HCrIaqnBQV8XhUb/v2OlQ33Fc0Z6CXkOfKe1qmrUbDt75ZjbjBlR06ZFkmuI
q4vTY4/NTk3N37DheGOj0ryxpFG7+ZJ0rL8owlNABjadwZCULy9ts2BKTEzQA/dP59mjPIoTh+XK
4T5937Sn3/yTdB+PyzH/jhCH4XJYXDbb0Z9X9BmIRXziyOFT9KOdxTftL+IwXC6by+E4el+RHn3q
aujHJiYvMJkHLXaaAAAQAElEQVSLi9iWZnW1UgIAAGAn13vAQbEcPIqFZVonlGVgO/JbMMt0Lw59
Iuymo8Asx4/4aer3OHBfmZMahz4Rc8et3V3w+GxNyxiLtLz6ngUcZq5i3oM3hJ/Pq//raLFUoW29
16xyeV6VMiHKMzrIhTiSXK3742S5rmVeTGSk3623jifXori4wVGRfht/P3H8eI55i9ZAUooVOXWa
+CCRs6AvsqQeUGoN+3NlbRdMmTZt2O23T7TX0ja8pqF/tVJFz36PWKQPfgdNn4l98HlFP66MLId+
trMcvq8I6YvPdmNP7oIhazFBl5xdnG1pJpUi4AAAALu53gMOeji9Ue7YqfX08JtcpaVHoojDiIQ8
eqDPoU+EHnEVCriO3lcCHleu1GgdWdCRHkWk37Md+kToMVcBv7N9RXtcTV0h8ywVkbBXv30jQ92G
BrrsPlWWcqGqOWowFR817r1QfaZQeuPoQW5tqkjYkVZvWhRWoWl+P/v7uz/88Ew2+5rtiIjEgnvv
jZ84cchPPybX1SvMGyvlui2XGmJ9naK8BewB1glrUOv35DTKWxZMoY/ullvGzZw5gtgPr+nlzi6o
6dnvEduZRX/HFSoH1scV8DhiNsvRn1diIb9RrnZo/RsOm63W6JTqnkxqs5GAzxGxHP530MVJ4Oi7
gAHI1oCjbqAHHFJpg7S+6SRtbJA2yGUKkVjk6uoscXN1dXVxlTh7eHqQAaaujj7ohgZpI33YDQ2N
skY5n88TCOl/AoGTQCgUurtLQoeEkH4lk8lND48+SNNDNZ3hCwR0x5r2qpuLROLq7eNF+tvlzGz6
IBUKlVqtov9q1Bq+gC8S0V0oFImd3Nwl4UPDCAAMJBjBAdBHjKaaGabeUG9mqbRFe3E3TgocF+H5
vwP55bVXanBUN2q/P1gUFyqZEuHOtevgdqPRuO1sZbWsuWvq6ur0xBNzBQKHJCkDyrBh/q+vWbp5
y+lDBzOaXkOiM5JTZcrcOnV8iNhNOFA+SCsV2v05stY6IVwu54EHpo0aZeevsOYiMPnFNQQAoNf6
qUy2FZUVVadPpp09nZZ+LlOlslLlis1mh0eExsSOiB0TPSxyCJvTP+P78nIKzp05f+7shbQzF2y8
Slj44KDggMFhwUPCB4+I7ouppo0NsrOn08+ePk//rbch2/IP8B01euSo0SPo7qXxDHE8GmHQ3Zhx
MetyZlbGhSxbrkL3Xmh4yJDw0IhIeq63i5QBQC8h4ADoI+a5N+bD/b2cpdKWn6fTU0sjj1ys2nuq
TK01tN7ZqaYlTm4cPSjw6rVXeuPwpbq8quaCFDwe54kn5jB3UdjuojnO7bdNmDhhyNq1hyorm0vi
1aoMf11uiPFxih4k5PT3UI6Ces2hgisLpohEAvoChYTY+fAXj2We04CAAwCskDXKbGnm5ua6dfOu
H775jfTIS689NW7iGGIndXXSLb/vSD15trSk3PZrGQyGy5k59PT7//6ix/ajR42YNnPyxMljSZ/I
y87fsW1f6vGz0obG7l43Nzufng4mHqHnxWLR+ElxYyfEjomL4QvsX5dny6adx46cpHupW9eiLwQ9
7dy2j54fMTJywuS4hTfNJQ6gVqlPHj9z/Oip1JPn1OrujTjLyc6np33kID3v7e01emzMmLHRfZbI
AEA7CDgA+gqraY6K/WaptGKzWfEjfWJC3bYcLbqQ39BybyyV1rDhRFm4j2jOSC8nfm8PKJ0vbjyV
L225cfLggzMCAgbcoFxHo3nBK6/etHP7uT17082r8xqNrHMVqvx6zdRgsZeo3z5Rz1cqU0uvLJji
7eWy6ok5vV8wpSNey5Cg3MJaAgDQNXqs3pZmEndJXW3/Lzut0+n++mPnpo3blMperUqmUKiOp6TS
09BhYfevvJse0icOU1Nd9+tPvx/Yn0zsQS5XJO07TE8CAT92TMzU6eMnx08g9nD08PGf126orKgm
vXPhfCY9/fXnrjuX3zx91hSW/Y4r7N6x/9efNtkYyVlWVVW9Z2ciPdHzo+PobpwwY9ZUAgB9CAEH
QB9iEXPAYa9ZKm1JxPx75gy5XNSw4VBBo+LKpP2sCnlelSIh0iMmREJ6qqhWuff8la8mN988Ljr6
Oh2EyeNybrxpTNzYwT/+eLi4uPlLuVRt2J7VMNxLONrXicvp06EcBqPxWLEiq1bTdjlYmm6IxQ45
cMRuGr5RWFqr0zNmxVwA6Bc2dhfdB0DAcfxo6k/fry8vqyD2k3Up9+XVb42bEHv3fbcFBQcQu1Kp
VH+s37Zty26N2v7VbdRqzfGUU/S09pvfZs2dNmd+gqeXO+mRoqLSbz7/kaYSxH6qq2o+++Sbvzbv
vPueZXHjY0nvFBeV/vc/31/KsGkqSnedSU2jp++/+mVK/ISEOVMdmnYBQCvHV5kHgFZtjjak5dUT
B4gIcn3htuHx0d6tdT/pIQ69kezLqP0hubi2R3X+6uTaLakVrbOkJ04MnzXLnkUrmSggwOOllxYv
WRLHu7IuL+titXrLJWlZY98VU9TpjfvzZKZ0o0VMTNCzz853ULpBKfWG/NLaX7ecJgAAFpWWlNnS
TOJm/7FmtjMajV99/uMH73xq33Sj1cnjZ59d9VryoePEfirKq1aven3Thq2OSDfaqq2p2/jblpX3
Pv3uG/+meQ3pJvqsV6961b7pRquCvOJ/vvEJfe2Mxp4XcTl7+vzzT61xULrRSi5X7NmVRNOuj979
nACA42EEB0AfalpUkuWAWSpt8XmcRRMD44Z6bjhYUFqjbN1eK9P+eKg4drAkPsKdy7E13FRp9X+c
KtforywKu3z5ZAJNVeXmzo0ePXrwD2sP5eVXmTfKtMY9ufJwd+04fyc+17EJslJr2JMrq3fYcrCd
onf2zYbjFzNLCQCARRkXLlttIxIJ/f0HnUkl/eXDdz47nmLl7oNDAifHjx8ZE+Xi6kxPEomrVNoo
a5TRU052/vEjqefTMyxc3aDXf/L+f9VK1ax500mv5WTlvbPmY6m0wXIzN3fJhElx9JH7+HoPGuQV
EOTf2CBrbHrMJUVlF85fSjt3oabK1pmGp06c8fJ2HzqsG8uF/Llh27ofN1puI3F1mZowMW7caBpy
SSTO7h7uMplc1iiXyWTlpZUnj585eey05XIYe3YmanXaVU8/SLqP3vh7b/3HcpuoERGjRo90d3fz
8HRrXdhFIVeal30pLS4vLCzJupRjy1udktZ3u0gKAPQAAg6AvuXIWSpt+Xk6Pbl0WMqFqt2nylUt
qxQbWawz+dKMUtniWJ8gT+v1QfUG45+pFQ3K5gkvvr6SpkVhMfLrCm9vl+eeX5CcfGnzn6nKlqVP
s+s0xY3ayYHiIImjlpjpg+Vgu1JciuobAGBdxsVsq21Gj43przVHaF/63Tc+ybxo6eg97d8++Og9
HdfFkEhoX9eFnhkWNXTB4jkN0sbdOxI3bdxmYUjFfz/9XqlULVoyj/TC6VNpH/7zM8sDN266ZcHU
+AlhQwe3225OZ+iZiMjwhDnx9Ez25dzEvYcPJh61ukxMd33z3x93bU+00MDTy/2hx+4dN2F0u+3O
zmJ6IsQnfGjY1OkT6ZYD+5J/+en32pouJzEl7T1Mw6PVL68i3VFcVGo53Vi8ZP6NN8/rdAFgkdiJ
nvz8B9FX37yltKR8+197dm3bTwBgAEDAAdC3WKZCo3ZfS6WLu2JNHukTHea+5Uhxen5961aV1rDx
ZHmol9O8aC+RwNKHwO70qrJ6tfm8WCy4ThaF7S66n+PjI2Oig3/6OTkjo3log0pnTMyXhUh4EwKd
nLh2/vpeqdDuy5FpHbwcbKekDcqGBjt/FQaAa8+5MxdsqcFBj96Tps4kPXXV5vmn1uRm5xO7qiiv
euu1D8tKLU1L+dv9ty+5ZQGxgavEZdmdN82cM+2Hb389evhEV83WfvOrWq2+5fYbSY8cSDzyxSff
Ggxd1j+iXe5nX3isY7TRlfCIMHq6655b/vuftcdTThF7UKs0H73/ReqJsxbazJg19YFHlotENq3C
NmP21Mnx4zf/sWP9L3921eZo8knFa/967a3niM3+/eH/dXVRyODAF159ytfPh9jMP8D3oUfvmTNv
xgfvfErfWgQA+hWOxAL0LdNaKs1nzbNUiIO5iHjL54Q+MH+IRHxVNpFbrfjmQNHZfGlX81dTsusy
y+Tm8zweZ9WqOe7uYgJdkLiJaAC0YkW8i/OV+hcFUu3mjIbsWjWxn4J6ze6sxtZ0QyQSrF59Q9+k
G1RJCYZvAIB1O7fusdqGzWZ3PIbfB9Qq9ZuvWko3eHzeP//1qo3pRitPL/fVLz0+f9EsC21+/emP
06fSSPedOnHms4++tpBuTJk2/uPP37Y93Wjl7OL8wqtP0P45sYfP//2N5XTj/oeXP/HsQzamG2Z8
Af+2u5Y8/8oTFgaQnj2d/tP364ltaFaSl1PQ6UU08Xn7w1e7lW60GhwW/PEXb0eNiCAA0K8QcAD0
uZaAwzxLhfSJiCDX52+Lmhbtw24p0ECDFr2RJGZ2Xnw0q1yekn2lDOqDD84ICfEiYM24cUPWrLl5
3NgrE5U1BnKkSLE7u1Gm1pNeS69QHsiXGciV5WBffHFhX740RcX9v5ojAAxw1ZU1J4+ftdpsWsJk
kbgbHV17+fzf31ooKcrlcl567enW2QfdRZMCy7U2Pv/oaxsX0G1VU1X76b++ttAgIjL8ydUP0yCA
9BTNZR5edS/pnX27DloYwELdfvfShTfOIT0ycfLYJ1evtFBkassfO2yphWFagGbD1k4vosHW088/
0q3wpR2hUPj3fzwbEnqdLjMHMEAg4ADocyxW65AJB62l0ikel7NwYsDTtwzzv7r6Rp1c98Ph4sQL
1a0Lf5ZL1TvOVbY2WLIk7rpdFLYHRGLBivunPbFqtqvrlf1cLtdtvtxwsUrV43rvBqMxuVB+ulzV
djnYF15c5O3ddwsQCFhsP4ziAQBrvvriB6tteDzuXffcSvrcgX3Jljvhjz55f+yYkaQXHnvy/ojI
IaQL0obGLz/9nthMr9O/9/Z/5HJFVw18fLz+vuYZLre3s87n3jBz4U09TB9IU1WL775eZ6FBwuz4
2+5aQnohfsakG2++wUKDT//1ldV6IoeSUugu7fz2p0/08x9EeofmIy+//jR9exMA6CcIOAD6XJ/P
UmlrkLup+OiSKYFCfttff9aZoob/SywsqFY0qnSbTpW3rJpiWhR27txoAt0UNTxwzT+WTps2rHUL
jY9Oliq3ZzVKVd0eymFeDjanru+Wg+2Ivl3ceZy5kyOGh/sSAIAubN+yx5ZZGIuWzPP0cid9q7Sk
/Ov//mihQczoETNmTSW99vCqFRbmUxxPSU3ce4jY5ue1GyyXIHnx9afN1UN77/6Vy30G9WRIoEat
+dc7lqqfStxc73voTtJrt9+11NPbo6tLKyurv/nvz8SiQ0lHu7po7Hj7TJjy9vHqcaUVAOg9BBwA
/akvZ6m0YrFYk4Z79z3D0wAAEABJREFUP79s+KgwtysbCUujN/5xquLH5CJVS4GHYcN877nHDl/1
rk9OQv4dd0x6/vmFXp5XvnrWKPV/XZKeLVfqbR7KodAatmc3ljZeCcJobvLwwzN5/D49QMRrGTnS
KEeRUQDoXH5u4fdf/2K1mYur+JbbF5O+pdPpPnjrPxaWHeUL+Kue6smCox0NDg1asHi2hQY/fre+
q3EEbZ1JPbd18y4LDaZMGz/YrhMibl7Wk9dl7de/FhVZWj78gYf/1rQ8Sm8JhPyHH7M0lebA/uTC
guKuLq2prrMwjSU8ohvr4Fq28Ka5XG7/LA8EAAg4APoD+8ok0r6cpdKWs4h316zQhxaEtys+qtaa
Yhej0ejrK1m5ciaB3gkN9X7t9SVz54xkt7zoBsI6V6HaeqmhRmF98E6DWr89q6G+ZdAHDRluvXUc
zU0szEN2EG7T49fp9cXl/fOOBYAB7uzp8688/47VZmwO59kXH3dy6uvqG7t3JFnuhM+dP8PC6IDu
uvWOmywM4pA1yiwMJTAzGAxffrrWQgP6h8Du03wS5kx1chJ26ypFhSV7diVZaBAU5E+DGGInceNj
LRe5+GtTl5HQ+bSMrq9HPDzdiJ2IRE6jx8YQAOgPCDgA+gOLZWzpn+aUymRKLekn4QEuz98WlRB7
ZdKpaQINiyYwrOXLJzs59bxiGbTi8bhLlo59+eXFAf5XvjxJ1YbtWY0nSxV6Q5dDOSpk2m2XGxTa
5gb0cNDKlQkzZ44g/YHbNLEqp6Cmp1VEAOBa9tefu9567UOrFRCox5+6Pya2rz/HaGq/fctuy23m
L5pN7MfF1TlunKUu7vate4lFx46eqqm2NMZz+swpvn69rRnRDpfLnTh1XLeuss3ajl140zxiV5an
ESUfTGmQNnZ6kUwmt3BFtdqeS55FjRhGAKA/IOAA6H8XC6Sk//C4nPnj/J+9NTLYW9S6kfZhN244
ScB+AgI8Xn75xhtvHM3lNn/w0p18sUq9OVNaLutkKIdpOdjcflsOtiN+0wiOvKIaAgDQQtYo+2P9
XyvvffrHb3+zpf1d99xilyIX3XUmNb2ivMpCA5q59L7AZDvTZk6xcGleTkHGeUurfuzaup9YNPeG
GcQB4qdPsr2xQqE8uP+IhQYikXBaQjdu0BbxMyZZGB2j1er27Ezs9CL6diVdy8spJPbjb++3EwDY
CAEHQP8wtpmlci6n/5feHOTu9PiSYbfEB7UWHy0orP7pp8ME7IfNYc+fP+qVV5aEDvZu3SjTGndn
NxwtkmtaVrGh0pqWgzUa+2052Hbo4+A0TYrJLaomAHAdU6lU+bmFyQePffPlTy88tebeOx7/9ac/
LA80aHXDotn9VXxx57Z9lhvMXZBA7C1ubKzl6YQ7tu7p6qKiwpIL5zO7vioRiZ0iIsOJA0SPiuLY
XD9i785EGihYaDBjVrxAaOd62O7ukvCIUAsNdmzd12mJE7nc0giOgvwiYj+BwQEEAPoDFjEC6B8s
0ywVo3nB2OymWSrOTjzS38ZHeg0Lcv1886WGpvIQx47lhIZ6x8dHErCfQYNcn39h4YGDGVv+TFVr
mr4XslhZtZriBu2kQHGgC/dIscK0YEqb5WBXPTGnLxdM6Yjb8hU9Ox8BB8C1Iy+v4PUX37WxsVqj
qSyvbGiQke5zchI++Ojf+mXsBlVeVnH65DkLDdgczvgJY4i9CYT8kNAgmgd11SDlyKmqympvn07C
6y2bdhKLxowd5aBiTGw2O3xo2KWMLKstDQbD9r+sTLSZMDmOOMDQYWGXM3O6ulRa33Dk8PFpCZPb
becLLP0l3b09ce78GfTNQOzBz3/QH9t/JADQ5xBwAAwI5/PqJw73JgOARMz/2+ywL7deNpeGWL/+
eGCgJ405CNjVjOlRMdHBv/x6NONiiXmLQmtIzGsUctkq/ZUqF6NGBa9YMY3P7+fPaq2R1CtUR0/k
5hXXEgC4VijkSsvDBOxi+IhhTz//iB3rd3ZXymErMy6HRYZxHLPmxdCIMAsBh9FoPHXi7A0dan/Q
4MDqYx4d58AV3MOHDrYl4Mi+nGt58A4NCyKGDSEOQCMYyw1OHjvdMeBwdXWxcJXCguK//ty15NaF
BACYDFNUAPoPm9Xake2vtVQ6FTxIfOPkQPN5g8H45Zf7GxuVBOzNw0P8xKo599471cmJb6rcyTIN
5VDqrhTxTEiIevjhmf2ebpglpxV9878UAgBgM3qY/YVXnnzrg7/3Y7pBXbx42XKDiMihxDHoHrDc
IOtSbseNhfnFVsu1Rg531GOmYsdEjxgZ2fbk6+/bsVnGhUuWb2dIeAhf4JBq5cOirDz9rEt5HTf6
B1ipi7H+183lZZUEAJgMIzgA+o9pwRIDaaqzkFsmU6h0IuFA+ZWcNNw7v1x+tqk4iEym+vLLxOee
u8FCTS/osdBQ70GDXPNNUz9M7wTziGN6WO+mJaPnz4slA0ZxMcqLAoCtokdFLV22eNTo/ln1qZ2L
6Vb64VEOCwsCg/wtN8jN6qQfftFacMDlcuy+fkpbY8aNoierzTIuWhnlERkVQRxjkK833Qm6zgpt
mFVVVdfVSd3dJW03Dh9hZcqtRq155YV3Vj19/+g4608fAAYmBBwA/at5Ai09ap+WWzdAZqmYLZse
XF6rLK8zHUTKz6/auOHE7XdMJGA/BoMhcf/FrdvOaLXtv6KxWKyk/Rke7i7jxztkcG8PFBX3fylc
ABjIBAJ+SGhwWHhIwqyp4RFhZGDIzyuyOhpicFgwcQyJm8Ryg6KiUrVKIxBeNcwh09qQk4BAPzIA
ZFywEnCEDA4kDuPm7lZdZSl5z76cO27C6LZbRGKnoOCAosISC9eqr61/+/WPx08ac+8Ddzg0RQIA
B0HAAdCv2CyjvnmpjLQBU4bDjMth3zd/yH82ZSrVpu73wUOZYUN8xo0bKN9Zma68vP7nn47k5V+1
bKGXmFstby5H3yhT//DD4WPHcu68c5K3twvpb8WlqL4BACZCoVDi5iJxc5VIXFwlrm5ubgFBfjTX
CBqQy0ZYnUbBZrM7LfNpF55e7lbbXL6UHT1qeNstF6wNORkIAUdhQbHlVVcpHz8Hfqtxc5dYDjhy
svLaBRzEtKrLlJ/XbiDWnEg5TU8Jc+KnJUyOufrVAYABDgEHQL8awLNUKHdn/j1zwr7elmWuCvHz
z8mDBkmCgz0J9IJeZ9i77/yOHWd1uivrwroJObMj3X1dBNlVikM5UoW2+aLMzNK33968cEHs7Nkj
2Jx+myIkbVA2NKgIAFxbRoyMfPP9l8k1LfOCldEQPoMcuAI3j8cTiYQKhaXPz+zLeW0DjvKyyvo6
KbHIP8CX9Derw0yoQT4ODDjc3V0tN6A7tuPGGxbN3vLHDhsXA0rae5iePL09ps2YNHPOtIGw2wHA
KsyoB+hnRtZVs1TIABPm5zx/fPMUYtoh//LLfXK5mkBPlZbWvff+tr/+Ot2abtCXf0yg8x1xg2i6
QX8M9xbdHTdopK+YtBQb1Wr1m7ekvvvuXwUF/bNEK4ewdAq86ADASCWlFZYb+Axy7NhJq7NUykrL
2/5YWlxGrHH3tD4wxNFKi8otN2Cz2V4+Djwi4mp9x3by0guEgvsfXk66o6aq9s+N259Y+eILT63Z
smlnYUExAYABDCM4APpZ0zr2zV3ZgTZLxWzGqEGFlfIL+aYDSlKp8quvEp9+ej6bzSLQHTq9Ydeu
tN27zunbrALrIeLMinAf1BRttBLw2DOGukUOEu2/XFenbJ6xUlJa/8EH26ZNj7rxxtFOQocUpe+K
C5ftHey94tbxa38/QQAAGEUpt7IKWEFe0esvvkscxupwDFmjvO2PjVf/2Cmhk5D0N4XSyo41GAwO
3bHlFVaWO+lqBk38jEnpaRn7dx8k3ZSTnU9PP333Py9vz9i4kbFjokfFjhSJnQgADCQIOAD6G4tl
ZBlYA3WWitkdCYM/3ZRZJTUdxs/Ortj858mbbxlPwGbFxbVr1x4sK7vyNZfNMsYFuY4NcuF0ERX5
uvLvGOOTWtRIT+ZIxGgkBw9knDmdf/f/s3cvAE3dh/7AfwFOgCSYRCHIQ54KsRgKpBOZqKVSbNVV
baft1P9Ve7u6btZd297V7la3ardqb1u31s7VddVu6l21q9qKVopFESvQ8pBIDSAPeUpAk0AS4ITH
/5wkvJS3xHLw+xmzh3CSc84vJ4/f9/weq2YrFHYcue0WfMse9uxQAwDAFQbDIHmBXt/A/JAfTkND
r62bTKZB7+Lq4kx+aIbGwfcz/7Ka/HCYp54JWfqcAO6XG59uaW5JO5dORqS+7kbyl+eYH8LOzBJ6
v3JGdIxybI5BA3APQhcVgB/eGO+lwuA7Oax7JJj51/pr8pnvc3KuERgCc2vb8eNZO3Z80TPdmCSk
noz0jPaf4DhgQxjmrzP9JzwV5ek1obvJRkND0549yR988LVeN/iXyzvnyH5OsDtZimliAYCDjIbB
G0T8sBr0vRoaGIbUguOHbzVgMo31gmU06PqNrjb95rnHlj1C7tj3+QX/949//9dzv938wmtM5MHk
JgQAflAIOAB+eDwerzPiYHupkDFp0gTnlfMDun7dvz+1qgrzhg6itFTzh9ePnz6tam+3dUtx5JFZ
AW5PRngwGccQH0QqcHrifo+HpomdewwyeulS+bZtR8+eu9LR0UHsyanz1CytxCwqAMAxJlOTvd8k
71xjQ2PPX41DCDhcXcdAC47B+v6MBfreZXuLNc/87PU3/8fX15uMhqKCkj3vfbRu5fN73/9YU1tH
AOAHgoADYAxg8o3OJpTWXipkTJruJ34owjYnvNnc9pe/JDc10QT6YqZbP/t35ltvndRoui8feQip
p6JkD0yZMIIRTO6bLFr1gGyaR/dVu6Zm8+FPMt7cmVhVZcfowRpwmFvbqmv1BACAU8Z+8w1iGXSj
vb27D6DBOHjrPOcx0EXFxImyHWy2lOlhIX/+4I2fP/cfQ5nQdyhaWlpOn/z6uadfevP190qL0dYV
4Adwr4/BwXxzd3S071iJTNXV0YFn160wj8+z9yZ4bPXb7mXFHotDu6MdL7YwFUumvmbXA3GyVF6H
u4n2NtuXG2svlTE41KhVwgNe5RrT1Wr2kohWa9y7N2XjxoTu9idgUXy19h//TKur675w5MR2NnGL
8BE53EFZCfiOC+QTp8uaUq7qG1varDdeK6/fseOL+PgZCxfeT1Gj/5ZOWXa4rOrmaA0ry75d3YW3
xLvzfuXo0EHs+X51N8qKfVO0d1mRET0d7e1j/9I7jHVtbRwYPIg50Q2NxgliN+uv7W2DX+Rwcvrh
v8BzomwbBmzB0eWRxfOZny9PnPn86Kna66PT+CLj4nfMT+y8Wf9v7Qq7ziYDALe45wMOB96kCQJi
T8y3uglCZ7t+S2O+yzM1TL6TI7En5nvw3SgrkbM96wtshYGplzhT9j3zR1BWzPebGzeM1q/zY3Mu
FSvmTFv9cOCfPr2iM5qZX7wMCpYAABAASURBVAsKar74Iuexx6IIWNB069FjWefOXul5o9cEav40
qUQw1D4pA/Ob6LpS6ZJxreFSlcH6Wmlr6zh9WpX1Xemq1T8ODR2dprZdrN1irtfqR+vlz9Sn+R0d
AufRKY0+Ma9yB/u/tzOvhYkT7NsNnklqKCcHoT0nzWHLimf3smLedUewCWMzbWwyE4A7IHITDroO
UwXd9JvnyJghFIkGXael6Ycf6IEp2/q6gcZmkk6UfPjPPxPusMYcV/IL085dTDuXYRiNJipp59KZ
n+c3/fzB+FgCAHfFvR5wMBeINFr7NrGbJHZtNNG0uY3YjcCFohwd9EY7ftoxtQUPicDeZeUuEegN
zWZ7TtYgcuXzHEij0Y4dK5g6yaQRlRVzkd86geiYnUvFypXvuPaR4PePFZgte/vll3lBQR4zZkwh
97zCwpp//PPCzRvdDWKZ1DHGXxzuLRzdRi6UIy82SBzq4XqmSFtvtF3rq79h+POfk2bODH7iiR+5
uY3aDIJNbR1Gk+mrC4Wj9fIXi5yZ17ip2Y4VV2fKUSjg39Tbt3/45EmiOq3Rri0MJG4uLXRrU4sd
+6w58x2ZTxBtQzOxJ293N3t/fAD0SSRi334HbgvU0jK2RoUcSijTPAb22W2w/RxrBTtE08NCmJ//
XL/68uWC79Kzv83I0dTWkzvz3q6/NTe3MOkJAQD7wzSxAGOFuaPDOg7HGO+lwvCa6PpUXMA/k0ut
v/797+d++9vHPDwmkHtVUzP92b+/u3ChsOeN3mJ+/DTJBFd7NVXwcOOviJTlVRnTy/WtnQlqZmZx
fn7FE0/MnDVrKhkNhtbWTa8epmk7RrQAAPbD1MMbBhyIYSy0huiJCWUGXad5DEzVIRqspUmTyb7J
qV05ODqG338f8/P0+tWlV8u++/ZSRno2s0BG6m97/uHg6JDwaBwBADvDIKMAYwVzjb/rGtOYnUul
y4xAyewZtgimpaX1L38509x8jzYmv3KlettrR3umG5QD78Fg8ePhHvZLN6wceLwIX9Fq5WQ/SfeA
c0Yj/Y9/pP3pT1/2HARkxJgHQboBANzlNmGwenjz2KqHi9wG76LSPAb2edCWJh0dHXTLeBiJPHBq
wPKfLXnrz6/t3b9r3c9Xhs2QkxH5YPf+q4UlBADsDAEHwJjRoxfDWJ5LpcviaJ8pMlu/+tpa/d//
fo7cY0ymln/84/x77yXpe/SG8BXzVyplM7wH/4Y6WkTOjo8p3BfIpQKq+xQqLLy+ffuxU6cutd7Z
OHAVmAwYALhM5OY28ArNY6wFh9sQuqiMheBANGHwj7mxFh7doUkeExcvXbBt5ysfHXrv58/9x9SQ
IDJM7//p7wQA7AwBB8AY0tE5UYW1lwoZ2xwceGsTgtwEtp5u+fmVTHWa3DOY433ttWPp6cVdtzg7
8R6aJlka7uH2Q4yfMs1DsEo5OcxTQDp7m7e2tn3xRc4f/3C8tHTkY8JXVt4gAACc5TZYg4ixFnAM
pQWHTvvDz9vtNpSWJmOsbEeLWDzhkcXzd+763du7X3/o4TkUf6itNcuvVZ4/e5EAgD0h4AAYQ7jV
S4Wwg7ZS6xYEd80fylSn1epqMt4ZjS37Pkp9//3kxsbuhhv+EueVSs/7Jg9+5c1+nCmHuBDpTyNk
4h4Jy/Xr+v/938R//etiU/NIrvhVVKIFBwBwmM8Ur4FX0Ol07W1jqCPeFH/vQcelrq6uJT80X1+v
Qde5UX+TjGsBgVN+9V/P7Pno7YRHH3Ic2myG//fPf7e3c2CGXQDuQsABMJZwrZcKw8ddsOTHvl2/
7t2bcvOmgYxf2dml27Yd/fa77m60Lk68h0OkP1G4C/n2nap5iCZP4P9MKZvp59bz/T01teC13x/N
zikjw+HE4xkaTQQAgLPumxEy8Apmc+tYyAu6uLq6BgT7D7zO9aoffoenzwgdNIipKK8k9wCpVLx+
w5ptb2wWCAefO7z2ep36+yICAHaDgANgbOFWLxWrWfd5RARLrcvNzea//CWZpjkQzQxXY0PTnj1n
PvzwXGNjd6figInOq5SeoZ4CMpY4OfBm+k/4mdJzsojfdWNDQ9OHfzvLPDt63ZAyC4rHc6ectv3X
QgIAwFn3zZAPWg8vvza26uEzwkIHXqGq+jr5oQkErsFTAwZep+La+G/U2UV+X8gf39ri6jr4NO0F
V64SALAbBBwAYwvzNcyhM+PgRC8Vq+Xz/Lwn2S5cVFfr9u9PJeNL5rclr207plJVdN3i4sR7RC5d
HObuOjYabtxOKnD6aaRH3DQJ37H7y/3ly5WvbT+amlrQ0dEx8N2dHQapEgAAjH1MPTxosAYRleVj
qx4eFj7IPB26mzoz/cPPXHbfjEGCmHukBUeXKX4+v9j49KCrVVbcQ7kPwN33A4yEBwAD4fGErvxG
A9tGwNpLReDCgdepk6PDugXB7/z7SlML25M5N7c8+avL8Q/PINynb2g68I+0/O+ret44zcN1XrDE
heJARhw2WRg40SW1WHe13tbwpLnJ/K9/XcxIv/ofa+Z4ek7o746U5Zrntapx3oMaAMa9sPDpxVfL
BlihoryK2N+/DnzW5+1PrX78lltm3D+dx+MNHEPnXy6IiPqBP2SZIObzo18OsMLdacHxZeKZPkdd
jZ03y3eKN7m7YudGX8pWff3V+QHW0esaCADYDQIOgDGnsXPUcWsvlVn3eRAumCCk/uPhoL0niqzf
yI4e+84/wH3atMmEy775pujfn2U2mbovlLlSDvEhEv+Jg/ezHTsEfMdHpk8qv9n0dZHeQNvG0ist
q/vD68ceeSQ84ZFwJp+6/V5OloCjpByzqAAAt90XFvL5Z6cGWOH7y2yjtkF7styJb9Ozj/zf8dtv
9w/0vT3gcHV1DQz2LxkwlMn57pL9Ao5Xf/OHK/mFt9++8cX18x76cdev1u4/AwQxen1DVWWNzxCG
Ix0xk7Hp7389cPuwnQ4ODgt/8vAtN6amfFNd1at3z6M/eVgsHmQi4eF64snHBg44dHoEHAB2hC4q
AGNOB+FkLxVGkJfo0Wjb1RLmC88HH3yt03F1iMqbN43v/vn0gQMXeqYbcpnrqgdk3Eo3uvhNZHf+
fu/uif1a29pPJOb+4fXjxcWaW1ZmPhscLd/1iysQcAAAt0UoFeIJA1VidVp9vkpN7CkzPbvP22f9
+Ed93j43LoYMKCcrj9hHc3Nzn4NEMJHBj6Ije94iELg+EB0x4IORtHPpxJ4y07P6nJTkvhkhE25L
Lr5Jy2Ripp4/1RU1ZLRN9pJJpOIBVqCbx+fsuQBjBAIOgLGHxxO72arQXJlLpcu8cM+wANvnuslE
79mTbDaPoen3hig1Vf369mPqgu7vPQLK4Sdhk+JDJ7o4jdERN4aCcnSYEyxeEeExSdDdfK+2Vv/2
2yf/9X+95pGlOiO2UgQcAMBxFEX9ZNkjA69zMS2T2E1HR8e3GX0HHNE/VvZ5e8IjD4lEA807XlV5
vV5jl/fnS9n5fUYGYYrQ22cJ+emTj5EBXUz7ltjTt+k5fd4e/eMHyBDU19ulDKffN9DcPdKJA8Uf
AHCHEHAAjEUNvXupEE55Ki7AQ+xsXa6ouPnPf6YR7rhR37hr15f/+ld6c0t3w437JgssDTcGHxqd
E2Ru/CcjZTH+E5x6DCOaep6dR1alsg0I50TYP7XQ5qrregIAwHELFs8feHqL9G+yBh16ecQuXvi2
scF4++1e3p7+AVP6vIuzC//Rn8STAWX00yrkDn1zPqPP25Uz+2isMTUkaMaAQ6JWlFdVVY5+Kwmr
mzdufpfZd8ARM3tIAceNG3b5ihUQ7DfAXydOkhIAsBsEHABjUWtbe1dfYG71UmHwnRzWPRLM/Gv9
9bvvSs+du0LGPOar7dmUK9v/cLyoqLuDrpuz41LFpIemSZ253HDjdg4OPKWf21NRMh9xr3lk9+xJ
/tvfUhoam1pJR1tbe9L5AgIAwH0CgesjA+YFOq3+3JkLxD4OHzja5+2PLJo/wL0WPZbAd+YPsMLp
xDNktDXoG7+58N3ttzs5Oc558Md93mXZTxeTAR39NJHYx/F/n2pt7aOVaHSMUjpxSCFC4ZViYgdG
w0D9c4e4bwAwMgg4AMYkHq+980oS53qpMCZNcF45P6Dr18OHM0tL68gYptHo33nn1OEjGXRLd1Er
vIQrlZ6+knHScON2ElenZeEe80Mkzj0GGc3Jufb733927puiPx+68NGRDAIAMC4sXrLAacCo+sDH
R+wx9+p3mTkVfU0LKpkoWbDooQHu6DZB9PCCeQOsUFVZc+7rb8ioSvoypb2tj8jgwfhYiaTvWbci
lAo/f1/Sv5SvzpdfG/35YvX6hqQvz/b5p6f+3+NkaL77NsdkaiKjTXtzoEtT00KDCADYDQIOgLGq
s/sAF3upMKb7ieMjbVOodHR07NlzprFx9L9DjIrkry7//vdHew60KXZxfFzhPm+qhHK046D6Y8R0
T+GqB2ShHt09q5ubzP/4R5pafTem9wMAuDuY+vnqdU8OsAJTKf3syAkyqlqaW/6+50Cff1r6xEKK
oga++4qVSwfuzvDJwc/6zCNGRq9vPHGs72lfH1/+kwHu+Mtf/6fjgOHRh3/5JxltH7y3n26hb799
ZkzUwIFLT22tbacTvyaj7XJevw1X+c78W8ZqBYDRhYADYKzika7ewJzrpWIVr5w81ds2hrnB0Lxn
z9dtbe1kLKmt1e9444vPjnY3x2VKPdJH+LMombfEmdwzBHzHh+UTH5sxaYJL9zfUmzcaCQDAOPKT
pQuiY5QDrHD40LHKitHMdv+6e79GU3/77WLJhIRH4ga9u8hN9Jv/2TjACrXX6z795AsySvb/7VCf
Y4UwheY5eaAZ66eFBq15+qkBVsi/rD6bPJoDcp05fS7jYlaff1r+5BIyHJ8d+cJgMJLRc+Vy4QAt
OH4UHeHk5EQAwG4QcACMVbzutgNc7KVC2CPgrX44cKKbrQtxWVndkbHU5eHLLy+99trR8h6zhEhc
HZ+4XzY7SOLkeC++N/pJXRx7nHVjLIwCABgFG174uUzmPsAKv//tzrq+IokR+OyTL1JT+u5Csv5X
a5xd+GQImOxg7c9XDrDCJwePZnyTRe7Y2TNpfe4txaf+4z+fHPTui5Yk/GjWQA0T3n/3o5ysS2Q0
5OXm/+2vfTcJWfTYw0HTAshwmIxN7769t8+JY0ago6Pjn/sPD7BCdMyPCADYEwIOgDGs8wXa0UFU
pdzrpcJw5TuueyS4q6NHamrBt9+WkB9adbX2D3/4/PPPu4deZ+r1Sl/RU1GekycM6RvnuPT9daO2
yZajyeXexGH8d88BgHuNQOD6m1c3DtCfgrn2/rtXduj1d9qE7YtjXx78x6d9/omphA9xElOrnyxd
MHB28Ke3/lp6tYzcgexvL73/p7/3+af/ePrJyV6eZAg2vrh+gPCova1t5+vvFRXc6XeA7y8X/PG1
XX2OluIfOOU//vMpMnxZmbn/+PCLMyH0AAAQAElEQVRfZDR8+q/PC64U9ffXwGD/2XNnEgCwJwQc
AGNYj8vpl0o42UuFIZO4PBUX0PXrP/+ZVl5ul2nnh6K1rf1EYu4bb3xeVXWz68aJAscVEbKYQLHT
PVylb2vvyLxm+0Lv5OR4X+hkAgAwHjGVzOc2rBtghdrrdS89vyXz4ggnYTUYjO+987f9f/u/Pv8a
NDXg6fWryTBtfGG9f2C/40rQLfTW3+4YcR+Q1JRv3npjd59NGMIjwxb+5GEyNEx49PKWX4tEwv5W
YFKJLZv/+O9PPicjxdx3y8t/7DPdcHFxefnVX4+498cXx0/v33uI3JnDh47968BnA6yw6b9/QQDA
znjGGi7NAvjEojVk9DCVR8+Jous3DMSeJoldG000bR61IaBuJ3ChKEcHvbGF2I2DA89DIqi9OZp9
FG/nLhHoDc3mVju2jBe58nkOpNFIE7txdOBNkgg0o1RWnhKhpp6tdjKn69bVCoELV/ttfnGxMu2y
bSIVsdj11VeXCoV3e5CLa9fq//GP8zU1+q5bHHgdyikTHpji5njPt1bIrWpMK2mwLv8kQbFuxazf
vvXFlasaMtrEImfmNW5qHv2pCro4U45CAf+m3r6D2k6eJKq9YeggdiRxc2mhW5ta7Ng9zZnvyHyC
aBuaiT15u7tV1//wQ7r8O/FjMu7see+jmsra/v6q1eqqq64PcHeB0DUw0J8M5tHH4mNm27Fd/YXU
zAFmPC2+Wtbc3O8p6ufv6+Ym6vNP7h7SjS/1W59k8oudr/+ZDOjHsT9a9+zKiZMmkiFL+er8Pz/6
RN/Q9wnv4zv5tTc2j2yWUJOpaee2P19WDTTtOrPD6zesFfVTILfT3dT9fe/Bb85n9vlXX1/v7W/+
doLYjQxHVUX1ti1v1dcNdCWDedae2/h0iDyYDFnBlaK///VAcT8NVfjO/C3bXrpvRujAD7Jj+5++
Tc8hA+7YL55fGzp9Ghmm/MvqwweODfzs/OcvVg89LQKAEcMgNwBjWovZVrex9lKJnu5BuGlRtE9V
van0Opv76PVNH3zw9X/91wIHh7vUiMzc2nYyMferry63t3dXSCcJqYRQKfMvueeZ29q/vWaLevnO
Tk8sjGAWXPj3bm8dAK4ouXqt5A76JpiMTUzFbNDVomcPoz/FCNy8eXMou9GnAeYfZdKE/u/HzrWx
453fvfH7d/oLIxjfpH3L/Mz68QOxD84aOOK5XqNR5X7/2ZEvNLX9jt/h5e054nSDWNpHvLZj85/f
+qC/cT2sO5z1bV5M7I/mJ8wduLafm6U6k3SOWb+/FSZ7ef5+x+bhphsMnyneO//0e6ZgrxaV9rcO
86y98uK26WEhc+NiYmbPdJvQbyLToG9Uf1/0+dFTV/IL+1vH2dn51W0vDppuDAWzY7996XX/AN/5
CfPCwqcHBE4Z9C5nv77w5YnkQbvePLHiMaQbAHcHAg6AMU1naHZy5LW1sdXySyU67gYcDg68/3g4
6J1/X2k0sZHN1au1n3323U9/ejd6opaWaj7+OE2jaei6xZFHfuTvFuXj5oBhJixyKg0tnWOKPvqw
YoLIhVkoLB395hsAAGPHtNCgP76z9Q+/e3vgdi7p33zH/AgELlNDg4UCgUDoKhQKHCmnBl1DY6NB
p224Vlre0jJIy1Am3di+85URpxtdfv3Sepls0gAzp7S0tJw9k8b8TPaSeftMFoqEQpFAKBA6WAbD
6mhvL756jYmT6AF3WObpvo3JYqRiMiISyYRtO155Z+ee7zIHai7BZBbMzwe7P2aSDibjYItW5Orq
4tLQYDQ0NjboDRXlVXp9w8Db4jvzRyvd6HKtrPKjvQety0wZeni6i0QCkYVD55hidZobleVVA4Q4
Pf1iw7qHH32QAMBdgYADYGzj8TwnuVXXsr0qrHOpcLeXCrPn6xYE7z5WYG1F8fXX3wcHe0ZGDt46
esTMdOvnX2QzG+ro0ZHA042KD5FKBWi4YdNsbs+usl3AFAr5ixNmMAs3dEZjkx17cgEAjAVMCvC/
77527NOTx/59ss+RHbqYTM15OflkRGb9+IFnnlt95+mG1c/+46eKiLAP9/yTqf8PsNr1Gg3zQ4Zv
hmL6hheemeQxjI45t3N2cX7ld/+V8tX5A//4VHdzkEHEBmidMTBfX+8NL/ycCaqGuP6jix9mvhjk
ZqvIkDHh18D518Ame3n+8tdPhynkBADuFgQcAGNdc+s46aXC8HEXLIud8u/zFdZf9+9PlckW+/iM
zne+WxRfrf3HP9Pq6rrbHjs58KL93O73FTnw0HCj23cVja2dYwQlLAgXWWYuLP3hBoIFALibXFxc
nlr9+CMLH/rn/iPnvr7Q0TGaQ+vIZO4//9WaqAfCyaiaET5911/+cO7MhUP//PRG/ahNsiYQuKxe
t2LBwvlklMQ9PGf23OjPj546euTkAAOpjACzqytWLVv0k4cdHB2Hfq/7I8OYnxt1N898lfp10vm6
utGZD7hPzHm1/GeP/WTpIwNM2QMA9oCAA2Csu6EzjY9eKlYz5e5ltcasQnYSE7O57S9/SX711SWu
rqM53ANNtx49+t25c716dHtNoOZPk0rQcKM3I92mqraNvuHm5vrgXLmTJf0prUTAAQD3EMlEyfMv
/Pwnyx75218+Vn9fRO7Y1JCgR38SHzs3esTzegyMx+M9GB/74zkzj3926tindxofuE0QPrIoftFj
CQMMhzEyfGf+T59aEv9I3P/981MmU+hzrpZhcfeY9Mii+Q8/Mm/oY6neYpLHxBUrly7/2ZKSq2U5
2apLWZfV6qvtbaM2G0Dw1AAm2ZnzYMwAE8oAgP1gFhXMojIkmEVl6EZ3FhUrL+ZEtQwhwfW5VKza
2jt2HyuovmGb5CI01Ov55xNGaziMwsKaf/zzws0er2vm2kmMvzjcW8hDw43bfF2k/f66ybr81FMx
D84NlfHZDGjHnuSMS9eIHWAWlaHDLCqja1zOogL2UFFRnZWZm/Nt3vffFw633stcrp/1YyWTFIxg
Jo4RY9KNnCxV1reXsr+9pNc1DOu+TF6weOmChEfinF3sPrC0TteQlZmT/W1eXu5lk2nYbzvTw0Ie
XfxwzGzlsFptDEVTU1NezvdZ3126Wlh8rbRyZA/i6+t9vzJsfsI8/4DBhyYFAPtBCw4ADqiua7BO
NzIOeqkQSwa0bkHwO/++0tTCfnEsKKj54ovsJUuU5M40NdOf/fu7Cxd6deX1FvPjp0kmuKLhRh/0
za1XOtMNqUQQO3saU11v62ivqzdcUlcRAIB70pQp3szP0icWmoxN2d9dKi25ptM2NDQ0GhqNOq2u
gbkU09wsFApcBC6uzi7Mv2LJBD9/Hx8frykBPlOm+N6FpOAWLi4uMbN/ZJ3npVBdnHcp/0adtrGh
sbHBoNPqG1gGZh1XZpcFrq4CV6l0QkCQP7PP/oF+Pr5e5G6RSCYw9X/mh1m+lJN/Jb/g5k2ddT+Z
XKZB32gwGF1dXZxdXQSuzO66iNyEzBPh7es1xc+HnQ94tFuXdHF1dY3+sZL5sf5aVFBSVlJ+rayi
qqLaYDS1MM93c0tLM83sHmEHq7I+8QxnsVQcFOwfKp8aMn0q2msAjBEIOAA4gOfA62jrsDY/GAe9
VBgThNR/PBy0N7HI2tn59GlVcLBsxoyRX/S4cqX6H/84r+9x0Z5y4M0OnDDD217fh8aBi2UNXQ0Q
fvJYlIOjA/Prt0XXd75zigAA3PMEQtfYebOYH8IdIfJg5oeMedbhMMiYNC00aOgDlwLAWONAAGDs
4/FIZ+8K61wqhPuCvEQLZ/p0/fr3v5+7fl1Phs9kavn44/PvvZfUM93wFfNXKmVINwZww0hfrbOV
mKeneOZM25e5yqqbBAAAAACAgxBwAHBD15V2ay8VMi7MDZeFBYityy0trX/5S3LzMIdmyM+vfO21
YxkZxV23ODvx5k+TLA33cOP4SCX29k1pdz/tJY9FOTiwHwfNzfSJU5cIAAAAAAAH3esVAAcez0Mq
IPbk5OggcXMZ3VnHbsEcBYPPt+M0VDzCc3S4G2UlneBq/7IiLnw7nvl2Kqv29o6bN2wDl46PXipW
T8UFvPuZuk7PDpFbX9/497+f++Uv5w9lNFCjseWTT9K/+660543+EueHQqVCPqZkG4Smkb6mtQ1L
7O0tjYj0ty5nZhQ7OzrY9ZXu6ODgwu8Q2nNUFOb8uQvvVw4OPHc7b4IpK2fKUSSwY39+pqzuwucg
87Y4gk2YmsxGew5GCwAAAOPPvR5wtHd02Hv0eCbdMDbRdp0ZxNXZydHRwWCy48wgzFd5qZuLvctK
OsGl0US32rOsBC4UU3c2NtnxSzNTsxLbp6x4DqTDUjbWXipcn0vFiu/ksO6RYCbjaDazx5afX3nq
1KWFCyMGvldWVtnhw+mNjd2F7OLEmxMsCZXZuZ42Xpwv6e4N9PgTD1gXGhqaLlws1Bma2+34EiRu
An5rW7tdZwbhU47Mu6LeYMeJpRgeEoGusdmeeSyZIHSmzW3NtD1nUaEcXexfVjKpcARvie12PREB
AABgPEITbsJ81Sb21NHR0dbeYdetMI/vwLPvJhwsA1zav6xIW1u7XbfS3t7BxAR23USH3crKmU/R
luuZ42MulS6TJjivfjjww5O2biYnTuQGBcnkcu8+V25saPrXJ+k5Ob1mMA12d5kXLBGg4cbQlN1s
qmmw5aFTp3reN50dCUXs5JhbWNPS3MokjO32rLS32/8tkQkZO+7C+xWziVa7FpW1rOz7lujoyGO2
Yu+yIvZ/OgAAAAAIxuAA4JB2Sy8e6/KlEh0ZR6b5TIhXTu76de/elLq6httXy8ws3rb9aM90w5Vy
eEQufXT6JKQbQ3exx+gbjz/ONt8QOTq4Ojg88uNQAgAAAADAWQg4ADjD3NrmP2WidXnczKXSJT5y
snzKBOtyc7P5L385Q/doma9vaHp/91f79583Gru7YoV4uK5Sek71QLeUYSiub7phshXsjBm+AQEe
zMeA0JGNh5LOqwkAAAAAAGch4ADgEqpzeNTxNJeKFY/HWzk/YKKbbTzF2lr9/v2p1uVvvinatu2z
/O+rulZ2pRx+EjYxQT7RhcKb2DC0d3RcLO0efeOxx6KIpfkGjxAmTvq/z7MIAAAAAABnYQwOAC6p
uK5zcnSw9mYfT3OpWDlTjtYBR81t7MgGubnlx49nXSurVxfU9FxNLnONDRa7OKFPyrAVaEy65jbr
slIZ4Os7kSlEgaX5xudnLusamz0nCgkAAAAAADfh4icAlxhMdHCAu3V5/PVSYcgkLk/FBViXOzo6
Tn+Z1zPdEPIdHgubGB86EekGGZGMsu7RNxYvjmT+dbOUZKOh5dNTlwgAAAAAAJch4ADgGBcXyrrQ
0UEul42roUatZgRK5oTLmHSDx+MRHq/79snClUqZ30RXAiOSV9VooG0zWfw4Zpqnp9iJR1wc2E+B
w4nZLfR4C8sAAAAA4F6DgAOAY4qu1XctrrH7PQAAEABJREFUXyoeV8NwdFkc7ePg0B1tTHBxXDpj
0oPTJM5ouDFS5raObysM1mVHR96ixRGEHZKDNBhb8otqTqR8TwAAAAAAOA5jcABwjLHZTHiExw5S
Qa5WGwxNZpErRcaXs7nXOzpsy9M8XB+aJqUceQTuwKWqxiazrfnGvLnTpVJ2rI3WtvYX/nj0xg0j
AQAAAADgPrTgAOCgHh038sdjL5VzKo1tqaMj2n8C0o071GJuz660Nd8QCvmPPBpuXb6QXoR0AwAA
AADGDQQcABzUo76fVzLeAo4r5Xpjk208iMBJrhJXNDS7U1mVDXSbrUnMwkcjRCIXZqGpif7iJAYW
BQAAAIDxAwEHAAfxeBRlG42ieNzNpZKYXsXrbKJyvw9mLb1TRrrtUpWtmYZUIpgzT25d/vrslcbG
ZgIAAAAAMF4g4ADgJGcXW7uGjg6iKh0/Q43W61vqdLZat9TVyVfiQuDOfFve0Nl6gyxaFOHkyL7t
6xuazqTkEwAAAACAcQQBBwAn8fndHTfGUy+Vo2kVXSOMRE0REbgz+ubW/BqTddl9kmhWzFTmTX+S
k9MUkSufQt8fAAAAABhXEHAAcJKDAy802NO6PG56qdDm9qvVjdZlV8oh1ENA4M5kljV0tt4gS5Yq
HRwchI6OlANP4EI58xFwAAAAAMC4goADgKu8J4utC+Oml8oXFyu6lhVeQibEIXAHtCZzYZ2t+Ya3
t1SpDHQkRGjponLhuxLNDQMBAAAAABhHEHAAcNXNBpN1PAUyXnqpZF+1xTSOPBLujf4pd+qbUn1H
54w7S5YomX/dnNixadvb2v9x9FsCAAAAADC+IOAA4Cp1sUYh97Yuj4NeKmmq2tbOwTCnebi6UHh3
uiOaRrr0Zot12d9/kkLhS/F4Lg5sqZ4+r0bzDQAAAAAYf1CFAOCq1rZ2mYebdXkc9FJJydV0LUf5
uhG4M+dL9F3Ljz8xk/nXzZFtvtHS0no4MYcAAAAAAIw7CDgAOExvbB4fvVSuVjc2Npmtyz5i/kQh
ReAOXLvZXNNAW5enT/eeNpUdj5ZvGdPk2Fd5usZmAgAAAAAw7iDgAOCw3CvV4ff5WJc53Uvli4tV
vM7ZYe/3wegbd+qb0u7mG8uWPWBdyC6sTrlY9O/TeQQAAAAAYDzCNIEAHNbUbG402cZZsPZSiZ7u
QbhGb2i5ftNELMNhTnB2DJzoQuAOFNU13TDZoq6ICD9f34nMgplu/cvHqTduGAkAAAAAwDiFFhwA
3FZYVte1zNFeKp9dqCCku/lGV1MOGIH2jo6LZbbmG0xBPvZYlHX563NqpBsAAAAAML4h4ADgOB6v
o3ORi71UWtvaC8obrcuUA+8+TwGBO6CuNTY0t1mXf/Sj4MmTJcxCUxN9+iv0TAEAAACAcQ4BBwD3
OdiaPHBxLpWTGdVdAU2Yl4BywpvSyLW1d2Res83/6uDAW7LE1nzj9FeqJo7PIgwAAAAAMCjUJQC4
r0eXDs71UvlWfcO6wCMdET6YHfaOqGoMBtrWfCM2NkQqFToRntnYcuasmgAAAAAAjHcIOAC4j7O9
VDIL6um2duty4CRXkbMjgZEyt7V/29l8w8nJ8dGFETwemUg5TpGKZob7EQAAAACA8Q4BB8B4IBQ5
Wxe41Usl+buarmXMDnuHcioNLZ1p0YMPThdPcBU6ODhYRmwtq7xBAAAAAADGOwQcAOPB3OipDp2T
j3Cll0qFxqgzmq3L7kInH7EzgZFqNrdnV9nGauU7Oz3ySLgjE3s5sC1iznxTWK1pIAAAAAAA4x0C
DoDxQF1cqwyfYl2+Ws2NXipHv6nomhEWzTfuUFZFQ6tt8A3ycPwMgYAvdGQjr9a2tkPHswgAAAAA
wD0AAQfAeFBaeVNxn3fXr5dKxnovFWNTa5WmybrsSjmEemB22JEz0m151UbrskDgHB8f5sgsOLLN
N06cyb+pNxEAAAAAgHuAE7m3MVc43QR8Yk+Ojg4CF8qZsuPoiRTFXqu164HwLOxeVg48oQvV1t5B
7IZPObKtBuxZm3Zw4DncnbJypdp7lBWz6OjIa2tjb1GV6GLu8yBj2NG0a12Tvyi8hA4OPAIjlXmt
oa3zRHj00XBnZ8rNiX3DaTQ2n0r5flinIvNEiATOHR32fA06OTLvio72fMaZx3dydLD3a5B5IxEJ
nYk9y4pyYt/bmX+I3TAPTjk62rusyIg+alvMbbS5jQAAAAAM2b0ecDDs+OW0axN2rS4QyzHw7sqB
ELvrsPNW2Ae389NhfXR7lxWzFfanxy156uqoGVO+vVROOudSEbiM0Rd4e3t7/jXbqBCOPBLujf4p
I6drav3+uq2NhlQimPfgdGbBOq3O4cQcU4t5WI9meQF22P81OE7er4jd39s77sbTQcbL0wEAAAD3
vHs94GC+ORpMNLEnZ8qxqaXVrpehBC5sGw67HghzXVfg7GTvsnLhO5mazebWdmI3Ilc+z8G+Tzpz
ydXF/mXl6syWVWtbd1llXa78xVMx1oCDsL1UdDH3uZMx6avs611NT0JkzPmLvnIjl3mtoavquGhR
hPVq/+ep33+TVlRWdZMMk9CFMppoezaiYl8gzGucOXuJ3TDvusxblr1fg8ybCbMJu9bbmWezhW5l
PkGI3TjzHXk8u38OThA423sTAAAAAARjcACMJy2tbY6Otpb/Y3my2G/y67uWI33RfGPkbprMhXW2
oUwmuYtmxUxlFsx06xcnL40g3QAAAAAA4DQEHADjx6enLgkFtslWi8fqXCpXyvXNtK1Bk6+YP1FA
ERipb0r1XcvLliodHNi39K/PqRsbmwkAAAAAwD0GAQfA+NFobNEbu2u2l0p0ZOz5/JvKrmXMDnsn
ahvospst1mUfb0lUVCCzoG9oOv1VHgEAAAAAuPcg4AAYX9jpbmyLY7CXynWt6WaDrU4+wdkxYKIL
gZFK69F84/HHH7AuJCVfbhqTLXcAAAAAAOwNAQfA+MLEG50JR0nNmOulcuxCVdfuRfiKusMYGKZy
bXNNg23UxuBg2fT7fJ15DqIOUlejJwAAAAAA9yQEHADjTdfEKh0dJK9kDDXiaKZbS6sN1mXKgTdd
JiAwUullDV3LP/3pTAcekVAOImcqOsKPAAAAAADckxBwAIw73W04SF7pGBqG4/OLlaRzx2Z4CSkn
vP+MUEl9k8Zgm2ZVoZji7+8ucnDkWQr364tFBAAAAADgnoQKBsB4I3ZzjZoxxbo8pnqp5BbZmpPw
SAeGFx2x9o6Ob8ps/VCYJOvxxx9gsg2BI/tmnppxtaT8BgEAAAAAuCch4AAYb5rp1jnRwdbljo6x
MtRoal5tW4dtOWiSQOTsSGBECjUmXZNtnt0f/SjI01Ps5mh7Jz/4eRYBAAAAALhXIeAAGG9a6FZH
J0dHR1tvkLyxMVnsuUu1XcsRvkICI9Le3pFe1mhddnDgLVmipHg8Fwc2LTrx9feaGwYCAPcMuvb8
9hVrnli05okXTpTS5M7UpWx55olFG9/LMnY+et3pzcwtL36QZySjzq4PPg7Unt+6dM0T6/6WM+Ym
Q+vfGNlnLhbd8BhLzx3e+cKL/2+p5bW/9K2UWgIAPSHgABiHcr+vUipsg00Wj4FeKlerGxubbPsw
SUh5TXAmMCL5tUYDbWu+MSc2VCoVWjunmJrMhxOzCQDcQ2hNVlq+NR8oSLtQgqQA7gK6cO9mpl79
4pFrdxqpwYhoLx56/c3EzIJ6flDUg0sSFq2KDeDANSOcNnBXOREAGHe+VZU//cTMzNxrxNJL5XKZ
bqbcnfxwPv+msmtGWKUvRt8Yoda29sxrtuYbTk6Ojyy8n1kwmVs72sm+TzMbjS0EAO4ddE1mcrFt
tGFSk5Zcvkw+fTRrOnxBSPzSRaFUpCdFAGBM0JVdVOkICVi77Y3l/nwCAH1AwAEwDukbmye4CRwd
eW2WcS/ySn7IgENvaKnVNhHLHB+ulMNUd1cCI3Kp2thkts0CPH/+feIJbEl+/U3hoU8yCADcY4wl
GWcLzESoWLVSkPi3jLqstELt9EgpGT3CwPjFgQQAxg6z0cikmgKZTIx0A6A/CDgAxqfs7yuVCj9r
I46r1Y2m5laByw/zev93WjnpnB42wlvk4MAjMHzmtvasClvzDRdX6uGHFcxCUxP9xclLBADuOcbS
1OwqQiTK2Nh54rrjGUkaVYpaFxkjGdK96bqck4knklX5pfWUb/AMZdyy5cH0beuc3vrKXpU44Y1t
68M7m4YYrqUcOnbiYnGVRm8mlEDm7hMkj41PiIvxtqxhvLx76+9O6af9fMvL4TVHDyZlqsrraEGA
QjF76dLFSo+Bq2TakvQLydmZeeVVlTU6phInFHv4yhNWLe9xx7q07Vt3pZun/XzbtqXevR9Nl7Zz
665U/bS127YNcmXbWHkxLTE5O19dXKUzUxKvAHmvQyi9mJFyMbuwgNkNvYkQSuLuI49etnZR7JQe
7WPoa5+9sPVgqdeytzcnGDM+OZaWqypnHyxQsWjdmsVKyWCVT1qTlXLgSEp+Sb2Oqa9SzJH6hSij
E5ZGz5Decldd4cljnySrCgvqTZTYRxG9asPyaM9bH16rTk88mZajKi7TmCWB8jBl9OKl0SFdD6VN
37l+TyaJ2vTer2M9bTtQemTHS/uLCRW87p3Ni4Nsa2rO/fnFN7P5cze+9bKyj6xMm/fOhrcvWMb1
Ktu/9Wf7bTff1ppgSPtM115JOZ5yIa+4sLSeyPzCFPKZ8+Jild6DtUIavaJjXgWpKWkXi4tKyjUa
k+V89gpUJqxbOyewZ0vT2vNb13+YL419dcdScvHY0WR1YferZk7IbcU00uNiDfg80oV7t75yvMa6
Zuabv37iTXbBZ8mWt56d2uf5RtdevZCalplVXFpRU6djj0/i6RexZOnq+OnSQU7QYb6QLe8nSenq
QnWNke8VoOj5ghr6aQMwahz/56XnCXccPnSMjB4ej4hc+YYm+3YHE7hQtLmtrb2D2A3l5OjowGsx
txG74fF4QheKuXxM7Ikpqxa6td2eZcWnHJnnnbZnWTnweAL7l5XQlWpuaW3v6Lesrtfp42Km5Vyu
tP46Sezs6y4gd11rW/uRcxXWZScHsmC61MkBQ/+MxHflDRU625vVokUR06d7MwtJyZcv51eR0cO8
JZqazXZ8BTLpDN+JeY2bW9uJ3Tg5OjCv9KYW+w49IxLwjXb++HBxdmI+PJgXEbEbpqyYT5BmO5eV
m8C50fTD97x+ctUyMm5o1Z/8PanMKJ71/5Y/NG2iiyb7bEH9DTowdt4QxnA2XDvxx+3vJhZdN7uH
xyiCpe1VF778/IKWR2uqdFRAXHy0NTpoMxWnnMnSuATHxz1grRYarhzYuuMfF6p0tItfWESEwkvK
N1//PjuzxOWBuWGT2FXMmsyUs1cNjkSf/s8v8ts9QyNCAia0VGSrvk1JUfPvmxk20Vafuf3BiS5v
37vvn6ohIrcJUrGQb27UGUw3qlQpaWqhYqbcGs8RMkMAABAASURBVBkI3UQ1F1PKKrRdW7ShK77d
t/9iHV/x0/+MDxX3O0sXXZv+4eY/vv/5peLK+sY2Nw9vz0nC9sZSVWbJxJj4EClzP0P50TffTfy+
3VXK7IaAIi3Mbugqi9JPq4z3RUV6utgeqE1/5XSKSufo0qz+9/4UdY3ZxV3QZjSZdDWqlEvNiphI
zwEqbnRl8oevvvFlkcbg4BkYFhEmn+JibijP/+ZS49R5sQGWTRjLU05k17UL2oq+3Pf599cbKMkE
R5PJ0FhTfOGiJiDmR919Pem6jD07Xn3/TH6pRkdTHu4ujVXlZd9nn/niO43X/ZEBQrYsHJ2NuSlZ
lQYXZUy0t+Xx6ZuZhz7L0rSTdoNZHhsXZD1rjIWfHTtTag5+/ImFQX2dR44ODsxhacsrdO2C0Oi4
2DC5PDhEERWpDAl1dxnGPjNJysWDr27++Oz3VUzF20U20VVbU3a1OCsl9TI9LSZygCBsNIuOvpa2
e/tnqgZKOMFNIhUQo76xUV93NTsptT4gpkdvWtsDUs0FX/5fslYyLTgs1JN/oyj32+/OpNX7xCj8
RI53fFxDeR6ZN2sHR5Gbo7a8zkg8ouLiZoaEyOXKWYrQrtOytxvpH+38a4aGiKUT3IQiqk2nb2yo
L/s2LfWauzLGf8JAc9kN+YXMFI/69M4X3j78TVmVxtA2wV3YrqkuLctNPZOipqbPDGFfpAOfNgB2
gBYcAONTg6Hl74fTmbSlwxKCXC7RRf8QvVROZlR31ZblMqGzE2aHHYkmc1tOtW2GFDc314fi7mMW
9A1NZ1LyCQDce7TqjFwNIbKoWAXbZCMkPjbg+JEyVVpORdSCKQNfE6VLkw8dyDZRgQkvb19l69Ki
zftoy7uJpYPk8pr0xBMFZsmsZ954eY6seyNGTYle2HtspbrsbP6jG99+VmldTZt3+PWtifkHPz6t
2Py4vL8ERhCy9MU9G/x7PnLlxcTdOxPzDx3LjHkuzhIZSEPjYgPTjpZmnC5ICFF2NVehq9JT8o1E
Mjd25gCHT187sfPDJOYwfaPW/WpNQnhXOwvmEExC6y8ir4SX33oyyKN7L+m6y8c/3rlflbQ/I27H
gsBeD6/PTSVhaze/tXw6W5CG6pT3396dWpN0KCNB/pBvfztiKE86kqEjfsve3ry6R2nQ2uoq0vs6
hFF9oSB40aubV8ewdWO6Nmvf9neTSjMOpyZELrddtNekHtp9qtxMeT24YePT8ZZr5nR12t49zI1n
3/84JGgjez7wxSFKL6IqL8qrNyol7DrG4twK9pI+ZTaVZhVr4z0s+1+TU1BPSHBEkLjvPed7RC9d
LtWoLpTWyGIWrevz8vsQ9pmuOP/BrqQqs9eDm55ZPXeqpTUBrc1L2rXzSP6nHx5Q9mgxZM+i48ui
1r8XGzil5+NcTdm7Z29q2sGTcTPWTe21E8bizBLFuneeW2yNfujqlF3Mc522b78i7OVZ0js8rqE9
j9Lwh1aHK1Jqs/M1JDB+6dPzBmmuJVEs33ZgY2B3aw1aW5J9YOees+lHjqoUzysHb+01+AvZcPWT
XYdydUQQtfzlFxKsjWi0ead37zyUm33knf3Bb2+YLhzKaQMwqnApFWD84vFEItt8JUWWXirkrvuW
/bZk0dERgeFFR+q78sbWzlZHCxeGU3wnJx7bfKPph54fBwB+CLr85GwdIT4x0SGWt1W+b1RcKMVU
6lKy6gdpKmMoTjquNhOvuGeXdg/YIQ1/cl2sx8B3JLRRq2ciEImvV+8OGEJZ0G3N72Wx61Ypu6IK
afiidQu9iLk88aS6/7k7+dKgnukG+8i+MYueZu5oVGeq9bbbRH4PxsspUp/Z86GYg0ouJsR9Zrxi
gEFIbKOWUMGrXn5ucXjPg2AOoSvREPr2TDfY/fKYsWTlslDKXJKRX3tr6XrMf2aTNd1g98179spF
YRQxl6jKBpjTxqyvY/JqiXuAtPd2pN6Bt/YcEEQ8+9zTMbYr/3xP5YrlUUw9viqrXGPdEbou55za
xJwJC9fYasXset6xa9ewo6d0nw98WaiceX41qmLrHY0l6kId8Zm7aLYvMalVZZb8nNYUF9YS4hs8
Q3YnNdDB9pkY848fyzVS09Y+tz5+aucRM7X3hA3rFOwze6r/k2QUi44h8uiZblgeZ+qCtUsjhKQq
Pbvq1lnXqWkrlyd0NWzhe8+2rKm7mHShhL7T4xrq8zg8fE//3sXCvMRmrV4bK2GCuXPlQ5p1abAX
MvOayqxkXjSKpzckdHURkoYvWP8sW9qWgYEIwN2HgANgPOvqgdXRQVRlOnJ3XSrW0q22Bhz+UheJ
K5qMjYShpU1VY/uqNcldNCc2VODIc6eo+/wGq48AwHhE16pSVExtyG/mXL/OupB7RHwwU7MuSs2u
GrAmZKxUMZd/ia9idu8+CMLQ6EhfMiC+JMiPueZbdvzDXfvO51QMVD+SKKJ7j00gDJwb5cMEMyrV
bfXG3mhjpTovLfnrE0cOf7T34Ed7j51gow2TpqSrjxPfNyYuUkhMWSmZFbbbtKo0tpYVGB0XOkAH
HVqjUlcxFV9FXKzvYBV4Q11pVlbKydOf7bPsxv7E3FozU7uu0t7SyEUcEuPX80D5Une2LQRt0hn6
fxqEXmFTKKLL/mDX/hMXr2oGeL6EwbGKXu/zfE8v5uHNhnpbcRjLc0uYM8Gr+0ywEvnNnufHrFil
KrZ+8AunyEMkxFypKtMy9zRW5al1RDwtJmpmqJhoivMr2WdTx+QyZiJhopA7uRgx6D4byjOzmCsf
7jMU7r2fBuYEk7MnSUVxXX8nySgWXSdae+3yxfTTJ08c2HeQfa6PZFcxhaGt0dzyVFN+sUqvXmmB
pzxOIWBq+5lqS/pwJ8c15Odx+GhtxdWMc+dPH7Md4OFUNtowauq1Q4hMBnsh05oCdR37mooN690n
SxYeO4N5s9AU59Ri+mr4AaC+ATCetXV0dKWY31yu4xFyf7DUmbpL/UROZnYPD3G/Dwcmav/Bmeg2
Y0tbY0uboaXVQLc3tLRZbmlv77CNzPqTxZGOjg4iR/YZdOajvw/APYjWZKXlGwkVGtsjpODLlLFh
QnVuQdqFkrjAfruBMNWdeuaSKiX1uvUiPZ+5Kk6RyoE2LFUsXTe/fPeZ8sxPP8z8lFCy4MiY6Nlz
o2bKbx1cQDJFfMvUskKplwdFqoz1Oqa+00/9WZt3gm3M31dNzmg2M/VN21Y85Qmz3DPPqJPSa+Km
+PPputyT2TpChcXHBgxUMzcbtWwzEOEUL+FA+Yax9OTHO9/PqOvzEcy31HoFEuktByqwPDiThpB+
8b3j1i7P3H4oX5Wyj/khgoCoqMh50Q/OCr+1mSMlvmW0UoovFjAb7NwNmjYZmfIUuvtIb3nG+RKZ
u4CUm7QmmrYUnNAvMkhwIbs8p8QUJzUVquqZq+6RQe6BdLDgjOqyWk/LzaVZ5WZmZ8L97mgqnsH2
mRjrq9ir+jVHX/zl0T4fwdj/gD2jV3Qsujpl954PzpT38VzRZvMtOyF09xDd2khE5ilmDkRXa7rD
4xrG8zgcdG3WgZ0fJhaY+vrbkMaJG+yFbDZajl3q6X5rdxeKORYmCLEcF8Bdh4ADYDzj8XiiCc6G
hmZm+bq2+d/nKz7/pkoRJP5RqHuQl307jJTXGXQG2yfoRIGT30TMDttNazIb2CCj1dDSzsQZTKjR
0MwmGq0DjrDr4y2ZOTOYSTccCK+9vf1fJ7IJANxr6JrM5GL2vbUyadcLaT2qH2YNW5eoSUsuXyaf
PmiiPJJBX/kesS9sCZiXlplVXqRW5RQUZx5nfg75PLrxtQ3KwWvFA1fPatP3sumGOOzRRXFKvwBf
L5mnRMjvnOyjF0nIwmifM4llySmFj64N0WSfVpmIMCouxvvO+/Zrs46w6YYw+MHlcTNDvXw8md1g
Iou6lC1bd2f3UWoj26JQvmDb7uC0c9n5JeX56aqy7DTm56hQsW5H5xAPQ3v0YWydLw5QepHs4sKs
Gq1vfU6lmQpSBEj5kiBFIJVdmFWsmeeeq9YTKjgyVEzuxFD3SRw2P7rPQIrvqxigi8xoFR07ourB
PUxaR/lGL1sSFRbk5+PpLpPymTPgnQ3vXhhWtbxXVjCS47LLmBR0ddKuPYkFZo+ohMXxipApXh4y
D6mIGPMOvvhKUh25A/xbl2lLGWBkDRg7EHAAjHMufMpAmrt+Nbe1ZxdpmZ+JbvwHQiYpQydKhHb5
VPriQvelwPt97sXRNxqZzMLSHMMWYbS0WltnNLeOcJaSxx9/wJH5eufINso5l1FcdV1PAOAeYxtI
gliuGJf2sYKl3/v0yH7yBr5UzPylSlujo0mvjhp0fZl2KBd1+b7Kh3yVlkVDdU5q4oG9aWWnDh2e
K+85gKKuQn9LhceoraljKo0yd2E/0YtGlZajI4JZKzdtmNVj35lLxH280QmDYhMUSftU2UlZCaQg
pcjMDi8a4UkGRDEXwylSb6yoMdJT+/nc0xWey64jVNjaZ9Yv7BGX0CatlrlSfWc1/1tIp8YunRpr
eXSNOjvp4KGj2aoD+zIitjzkO/TPZL6YHS9EV1+lNRLPniVL6zT1zB4LPMWdR8qXyYN9SHGVWlUo
ry8zEh9lMFPf5nsGh/iS/BJVkVps6bskD5HauaIqFLO9eDTiiKXLHw8a0bZGpegMNWnp5YT4Ld60
ptd4pbRJ12e6YayvM9CkV+GYNOzJSUl8BXd6XMN4HoeKrlSlqc1EFrf+5VWRPb6C0Ub90NObwV7I
zGtKzL6mauuNpPeYrGZrexax9NYmTgB3AwIOgHHuxWcfqqy6efwrVWV1r4a/NxvppKwa5ifE1y1q
2sTIqRPJ6DGazOWaJmLpV+HixAv1GLfNN5rMbYbmtkaa+dfWqYRNMSzL5I5NmOA6caJwolQ4yd0t
NMRr+n0+QkdbtxQ03wC4JxlLU7PZgSRmPfP2ljmyW/5ouPLB8zuSNKoUtS4ypu8pEoSech9JUlWl
KrPEOKNHJGEsyMgZsH9KH0TekQuX0yrVm6n1pSX1dHh3FUynyijUhvcIWTp3Oyi4n7ibNhpM7Aim
UnGvepyhPFNV38fqfO+Z8YpPVNmZR47otDWEeM2Olw/WhIQvlQfLiJqdeLYyup8qqNnEpjyUUCjo
Ff5UqjOHWzjDwEQPs1as0+dkHyorUVcZh1NLl3rNkAvOptdkpvZutmMov3COqb1TgYruMR2Enopp
sqSq0uykZJOOuM8MtQwVwXePkLsfPaVOOSlgniBJqHzw6xEUW2U1G4bUx6EPIr9IufispvxscvGC
ZwdvajSgOyg6s15nYI5F4CHsWQOnNapsdjah22vl5vK0rJqEKd0zgNC1astQOF4BQZaT9k6OazjP
41CPj67XMQciFPTuqqMrvFhsGvKDDPZCZl5TchmTmqnS8mujZD2G4dDkpV1mvnLKgsO6Wq3c4WkD
MBwYZBRgnKuo0c6fI//Taz/dvHnxvAenC2+7ClBY2fg8iSeJAAAQAElEQVSvlGu//zjv+DeV128O
/YNvIMcvVhLbqBEkbLLIyZHbbzVt7e26JnOFtvn768bMaw1nCrXHVfUHvrv+12+q/p5+/ZPcupPf
30wtaciuNFyta6ppoIeVbrgKKG9v6YwZvnPnhj72WNTatXP+a9Mj27c98d67/7Fjx5O/+c3iZ34e
t2zZA/eF+TjxiMBSkl+eu6K5YSAAcK/RFqdcZOrzghlz5bLb/yrymx3jRYg+J1mt6e8RpPJF85h1
ahLfP5TWOVCoseL8B3tTBmu1biw9dzolr65XLw1tTX4FcxFbLPPsHUxo0j7Y+3Wp7V2Krjx3ZO/J
GnaWk4UKWd8PzhdKxey0C6mJaZ1Dh9K1eQdefzexn2RBpoybKSPm0ux8HTscSZx88AqgMChu2SwB
MRcffudIRq9BUo2akjrL7wKJlNkLU86ptMLOt1ht3umd2w8VjWK9THvl9Mms0l5v4bSmxPKUSf1k
w6vIekQsjPIgpOrkoU+yuq5h6C4fOXSilIkrohb17LYjZYfhYJ76XJWeSIIjbBOICH2UwRKiz89m
z6sQpdeg2xd4suMyaCvrRzrspSRySUIARaqOf/zRxd6nEzsx8Nens/o/E0ex6CixjKmim9WJ3ZOb
GEuTP35zd3Y/X4PMRYc+PpDVucPaqyd2H8k1EkoRF2frGnMHxzWs53GIxyf0kjDPU2nG0a6dMVSn
7X5315n6YTzKYC9kS1sqihhVB/ZmVHYeM11x/sB+thinLYwL68zL7vi0ARgGtOAAGOe+y6uInx3q
wOOFBMiC/D2eeOJHqrzy9PSr+flV7T1GfGii277Jr2N+fCa5PhAyMWLaRIHzCN8f2tvbVaW2jzAe
jzPDi7Z3dJjodnZcDEuLjMbmNkNLm4FdaB1xp5IuTk4OUqmw62fSROZfEbvgLuLzh1rOfAdbTvTp
qVwCAPcerTojV8PObTA7vM9JlCxzHBxPZC6o5lRELZjSZ51IOGPlc+sqduzLTtv1i4wDCkUgKc9R
1ZuFfmGy8nzNQFvXZSXuPnPoA195pMLPg2+qKykuVNUw7/WSWUtXKHs1GPEIDTanfvzSxcRpSj9+
pTq/0sTOsrn2uaeVkv4eXKZMiAvMTixV7f3FSymz5FIjs1c1ZuI+TSEo6rMRhzR4wVy/s5+y17dD
4qN8hlL/43vMfnZNTsmeC6VJb/4iSWA5EKGxJj9LpZEtf+OdxYF8YcjShLD0Q/mqI688nRGh9CIV
qtxSExMHhPmW549SIw7aUJ6y99De98UBUYqQKQImJCpVq4s0ZkL5LVoXGzjMiqxUuXzd/OI3z5Qn
bt2aHyUPkBJdiTq3lEmd3Gc/u7x3TyVBgNKPSleb2SvwisDOP0mDFAHCDKauzuxARNCg3XD4MkV0
iFCVn77nxQ1pkXIviVDsExO7QC4Z+j4L5QkbnlW//r7q7Osv5QYqIsLZVMVsqC/Myi7TkYC12+KU
fQ/oMJpFJ/J7cHlUyq7squNvP5clZ6IfTR67dSpQHqBRl90+RA3zApEyhfxSSqBihtRUmG2Z1kQW
vWFTXNd2R3xcZHjP45Dwp0Qtm5v45pn6C2++UnhKESLUF2YV15kpH0WwVjXURhyDv5D53nHPLs/c
fCg//cOX1qdEKrwExvr8LHUd85yELn/60a4GL6Nw2gAMHQIOgHEu94ptKhOJE9u7oYNyco0KiIwM
aGhsyswoyUgvqurddaXqRlPVxarEjOr7/MUPhE6a5uPm4MAjw3Em53pXcjLN3VUwxib7aDa326Yp
sQzz2djSbrB0KjGamYiD3AkmzZkwwdUSYYgmThRIJwonSkTMv8zPBLc77aRTX2+oqr5ZW3Gz6rru
hm50GtoAAKfo8pOz2UAhPDqsnwqP0Dd6ZmDi0VJ1SlZ93JR+rvqK/Bdv2eZzMvFEcna+KjuTUD5z
l69bqdDs3T5gwCEMWLpmnTQ7R6XOOcVWkplr4B6BigcXLlodP733uA2UZO6aDWvVh/ceu5CezawW
EBU7e+nSxUqPgWqgoulP79gWcujI4XPqovQMwsY4cavXLgpQ73mpz4CDbXog9/i0vE4SlaAc6vVt
vuesDe+4h+07cjRVXVepvlCpJpT7NGXc6vgoa1N6YdCCV992P7z/WEpWeW4qk54Ips1fs3q5vI4p
nFEKOPieUas3mC9kqfLz0pLYvoaUQOY+bW7U4pWLYqeM4HqAJHrD5teCDu07kl2WnVFmvSkwetG6
5bcVOF8WFOxD1GXMM8622ugkZeIbKrfATHyDQzwHL0j+lOhnN5Xv3ZWUX6q6UKpibgkQKeLkkuHE
C/zAhRvf8E375FDiBZXqrOVBmKL2UUQlLI9bFO/f30ONatHxfeOfe0OWcmB/Uk6BpQuS0G/m2uWr
ZpkPb+474Fj06jMJp47sO67KLCUCWfDMmLhly+f0nkV1hMdlMfTncYgk0S9seUN+7MDxjEJV9gWm
sHwVy1YuT5Cmvf7KEAOOIb2QmZfMy2+LP9l7LCW7OPOMZTxgyj3s0aXr1s4J7NHdaTROG4Ch4hlr
Cgh3PLFoDRk9TG3Ec6Loup1bek8SuzaaaNrcRuxG4EJRjg56YwuxG6aK6yER1N6073RP7hKB3tBs
bh2FwQv6I3Ll8xxIo3Ek48cPkaMDb5JEoLFzWXlIBdqG5ta2IZXVwgenP/rgdN/Jts/hz89+T/iO
gf4eHh5uzK/l5fUX04u/+7bY2FexiAWUMmQik3RMmuBMhub3H19q6uyj8WSkzEP0Awwx1dbe3tDM
JBetliyje5hPA93WesevRVcBNVHCxBYia3OMiROFEqlwklQokQgdne6oM44j4VEOhM/jOVtSpdyS
67nfV5eW1V0rq29uaRULnev19o02PCcK67TG9jttsDIQsciZeY2bmu3YEdeZchQK+Df1TcSeJk8S
1d4w2LOoiMTNpYVubWppJXbjzHdkPkG0Dc3Enrzd3arrG8kP7d+JHxOwL+Pl3Vt/d0o/7efbti31
tnPVxXh57/bfHa/xePTFtzeEYx5ysJfa81vXf5gvjX31nZ+PoCUFN93NFzLA6EMLDoDx7+TZK8yP
i7NTdIS/qzP/y9Qr1tsFAueggEmBAR7LFoT/6mcxGTllKd8U5V6u7Nl1RW8yf51b+3Xu9aDJogfk
7ooACZ8aqA5/pVzflW54TeDbNd1o7+gw0paOJJ2dStgBPtlbWpvMo9GphE0xujuVMCnGRKlo0iQR
33mU3zldHHhCRweKd2vBZn9blsikURaU09hqCAMA8AOiK7KPnqshVHDCQjnSDQAA6IKAA+Be0dzS
ei6juOctJlPL5e+rmZ+Y6b5OHhNmPxDM/OgaTKnpV1MuFF6r0vZYl1dy3cj8fE5VhgdJfhQ6yc+z
76+UJ9KrupYjvEdndthmc5ulI4mtU4mhxdrHhB0g4847lbi5sTOVdHUqYUKNiRNFTJYhnnA3Zn5p
ajZfu1YX6D5B4tV9YaiwtO5yQfWlK9V5BdUEAAC66S4nJ13IKs65yPbz95i/KC4IF5gBAKAbAg4A
IK//JWlGiJe/z0R/b+lUf4/HEsKZn+Jrdf/47LvCq9dberSQZ7KGzIIbzI9M4vxAyMSokElurt1t
NOr1LfW6ZjY2IETEdwx0dxnyLpDW9g7LuJ7WFIMJL1oNzWyQ0Ui33nmnEhdXapK0u1MJ+2OZflV6
x51KBsaUhBPhUTyeI4/te+JIHBxIR+F13eXCmpKy+rKyuprrOiajmT5VtmJhVHn1zTx1dX7R9WZ7
dkkAAOAwWp97LDGplF2URK184VnlvdJpAAAAhgZjcGAMjiHBGBxDNwbH4Bgu2SRRuNxHLHI+fV7d
aGohbYTvxGs197EtBx4vdIrbj0InyaeIHR15H5woLKmxHXhsoDjC99YWHB0dHQZrpxJrimHtXWKJ
M0a9U8lEqW3ZfZLbqHcqGQo3R0dhX/Pjvv/PtOQLw37jpZwcMQbHEGEMjqHDGBwAAAAwnqAFB1sp
IvbE4/GcHB3udHqGATEVSyaAsOuBOFquydu/rAhTVnatMDAFxVxDt29ZObCFZfeyIpZnfHjTmwzV
Tb3pbEaR0IXJzXjs0A9OpMNSdB2t7ROEzvoedSHmxL5S3sD8CF2dlFMnltQYSOc+ebhR12426Zut
o3u2WWcqMdCjkMhMmOAyaaKbRCqYNMlNLHa1tsVgfiaIBeRuceQRpvSZf52YFzjzhHcQXWvrTZ1J
o2nQ1DXU1jUwC0sevO8BhR+zstHUcq1aW1mjq7quL66oLyjRjOD0cGJehDy7n1eE3YSjXd+vmBOJ
ecuy72vQkdkIz/6vQfbpsO/7FY8pKwe7HojTXSkrMqK3xPb2jna7hm0AAAAw7tzrLTi8JrnRrXZs
W8Fg6ohtzLc0uwYcDmzNp7XNjptgHp85ENqebSsIe43aoa3Nvl9oHS0znra127esmDqD2f5l1dpm
19Oq37JibmVqKlqdya7H6OpCWUfEYPOLiSKJRDBxkoj51Trzi105WPIj5ujbOjpuP8KJTk78vubN
3fXh199fre15C/Mc+flMrL9h0BtG4fK4pa7Ls/d5xXdiT1271imZpIY5b+36GmTKiqm126l9Uxe+
k6PZrm+7lvSBeZHb9T2RzXx59i8rynEEzRibms3GUW3pgxYcAAAA49693oKD+e5Yr7Nvk+/x1EXF
3mU1nrqo2Lus7NpFxcpNwGfqVQZT/2XlwPY54XXYavsdzDJv2E1KJk0STZoonDzJTTaJHSDDnW2a
4eruLuLzKbq9o6Wjj3jFybKVDmJJHzrY1iX91f/4PEJ67xLzeOa+HlPs5ODI1IrZRhnd6zOJ3tlL
ZQ0NTQ2GZubfxsbmhsamzc88NElqG2CVplvLa3SVNWzrjKz8SmPTrZWxmvpR6wF317qo3NCb0EVl
KCZPEjEvc3RRGQpvdzd7vyUCAAAAEAQcADByDmyb83Y24+ggA9aJmQvRIqGzVCLw9JhQUa2tqNVZ
Om+xvSGYf9t55L+eibv9XkJH8unZ752cHJi6PfOvo+XfB6Z6iVxufeNqa+/QtbVZk4vmZrq1tb2t
rV3iwp/o1sdMKBWahqzCanadVuZ/bcyCWOSydN59t69ZfV23528pt9z4X9s/m+ItaWhs0Tc2G0y2
VHGC0JkAAAAAAMAPCgEHANwRNqjgsSNStLe3ObSzDSrYhhw8HrvE/oldgblYrzW1MD8l1ezUszyH
Xr3xi0rq3tjzVViIl0TkMsHNlersq39JXX3kZO4tm9v6/ILIMN9bbnR04L3zzunvr17veeOyBMV/
PD7z9h1OSVMfTVLdcmNV+U33znYZzbS5obFZqzddLrp++90NJvrKVQ0BAAAAAIAxBgEHAIwOBwdH
YokmrH08eMMZATXzUjnzM5Q1t713+r6pkx16j4Khb2yqqNHdsiaTYlwuvM4kLQIXvuaGwdREN9Ot
/c3AOoJpTQAAAAAAYExBwAEAHHNLS40BFJXVMf/KJgpv6Ext/ClD/QAAEABJREFUmI4BAAAAAGBc
s/vMcAAAAAAAAAAA9oaAAwAAAAAAAAA4DwEHAAAAAAAAAHAeAg4AAAAAAAAA4DwEHAAAAAAAAADA
eQg4AAAAAAAAAIDzEHAAAAAAjGfGvP2/WLTmqc1fV9KDrVp7fuvSNU+s+1uOlsDYQJce2fbEojUb
916lu27Zt4W9Zd+1QZ9PgDvwQ51pdSlbnnli0cb3sowEYPgQcAAAAADcW4xZf/tPS+ShGTNV5DG4
SxZ04d7NTB3vxSNIE2BkcAoB3FVOBAAAAADGL8ozavFPBfSUYCmfAPfxJcq4ZaTeQynG8wn2hDMN
OAkBBwAAAMB4xvcMX7wunMB4IQ1/aDWeT7A/nGnARQg4AAAAALhAm75z/Z5MErXpvV/HelpvokuP
7HhpfzGhgte9s3lxkO06q+bcn198M5s/d+NbLyulljE4XnwlRadY89a2h3z5dSlbtu7ONrHrqT5+
btnH1rtQijXvbntI1r0xXeHJY58kqwoL6k2U2EcRvWrD8mjPW6/jatXpiSfTclTFZRqzJFAepoxe
vDQ6pEdDEaP64CsvJlUFLn/rncWBPe49jF3q89px7fmt6z/Ml8a+umMpuXjsaLK6sLSe8g2ewVxw
Xj4nRNpjDy/+ZePrGWTWM29v8Mo/kng6q7isUi+c+9xbL8+yrGUsvZhyIjm7SF1epaN8FMwhRMXF
dx6CNu+dDW9f0LGLZfu3/my/7TED1m57Y7m/bb8M1TnJSUnpxYXqch3ffZpCPiMmNmHu9O7dpq99
9sLWg6Vey97enGDM+ORYWq6qXGemJIGKRevWLFZKeh+fsfJiytGTGcw6RqFXSHhUwsoEn1sPni7d
t/2lT8t9frrtrXXW3TBe3r31d6f0036+7WVlTeKhpMy84iqdWSALjly+cv3CqcJb7q+9knIkKeWi
ukhDPAKDw+IXPRljOvDCuxfMik3vvdR5avWLrr2ScjzlQl4xU+ZE5hemkM+cFxer9LZuxfaMy+Je
fW9tpKj3HUtOvPLCkTJh9Kbdv4zteo6GU4APGtOOHsvILyivM/otf+G+b975skoW++o7P4+U3rah
54+USaJ/s/uX0dK+j6L7xHjWK+dIYlKWmjmHPUIVkfEJK+Kn92zrRNdevZCalplVXFpRU6czE0og
8fSLWLJ0de/V+j7TZi2apk78duBT6LYC1mSlHDiSkl9SrzMymxN7+PqFKKMTlkbPsGxvaK+p/ndp
7s83hn79xt+KqVnPvbtl1i0lp0l+d+MuFbE9SO8zja5L2c68Ts1hv9r26kLv3juvy9i59c1Ufe/j
GvDF1b3NupyTiSeSVfndL+Fg9OWBO4GAAwAAAIALhMERQVSmqjinUhfrKWFvofWFWeXsgrk8s0S/
OMjDsp6xKqvcRKhApV9flTtBQPyiBH5aUnoNkcgfnOdnqZdSktBgYVe9w1if8s72C9n1bOVKIjDp
9FXZSW9u1v9mxy+ju2q/dF3G3nd3nSo3s/cWeMgEulLVBebneOKDm15cP89jOG3ah7BLfTLWJO3a
nqmmpimDZwf51RWoMo9/mHlRvWnHmtjeWYy5NvuDzdm5lcyDust8/QRCir3VcO3Errf3pestZcsc
qblKlc38JJ1Ubdj2TNwUPhF6zV6eQJJTLpSaBaHRsXIxezc27rG12Kcr0ndv3XNBY91ddw+zvig9
jfk5fW7ltpcXBPaq3ptKj+95JVWtIwKJTExp9LrS7INba3RvbHk6vCt/MF7e9/brnxabiTggKjpC
aq4rSNn1onpmqJ4MidmkOrbzUEaRkdmGu4Sq12mKL7y/Q2PcsmW5f9c26IrzuzZ/mMnsh6985nx3
yliTu//t/CyFxDykbWguHnx9Z1KV9VmXufO15blnmJ+UlJ++uGXddGYrQt/YmYFJR0uzU1RLI2Mk
Pe5qLDuXUWYmEmV0mLRrZ4ZRgIVH3j2dXmxiDs7Xy0fmLvL9cYLizD7m+cqri5zn0XNDhSfTygjx
mBc3QzrI4bAnxlZVrsErIjzqQbm+KCs76f3szKw1r71sywgYOtWxj/armChHJvXii0zaynpdpfrs
+ztys5557eU5vvzbHrDnmTbBY+byBH7/p9Bt6MrkD3+3K4OJRAS+wRFKLwnRV1WUZzJnRZBixryR
9BS57eR39VLGhuwvzlel5dZGxfV8pdD1mclqMxFExCt8b98U3yMiXi7Izi5MVlXFe/fMVkit+myW
nolZ45RencHfYC+urtV27tjHhJtCv4i5sczBliV/uDUrKpIiACOGgAMAAACAC/jiEKUXUZUX5dUb
lRK2ymoszq1gLylTZlNpVrE23oOt0BlqcgrqCWHSEHFfjyIMnLd4tagmM73GOCX6ybV9NZEwqi8U
BC96dfPqGDanoGuz9m1/N6k043BqQuTyqdbVNamHdjPpBuX14IaNT8dbrt7T1Wl79zA3nn3/45Cg
jQumDL0yNoRd6pOxOLNEse6d5xYHWervdHXKrrd3p6bt268Ie7nXpWlzaXZ+YNymvy6PndIjTTi0
h6mACRSLNvxqUbT1dkN1yt53d5/J+GCvfNoWporrEb10uVTDBDc1sphF62655E4zVbgPL2ioaUue
Wb9ylrU2zpTVgZ17ErOZwpH3vkSvz00lYWs3v7V8utS6ofeZXa1JOpSRILfVpY3qxL1MPVYoX7Vt
4+Ny6xHVpe3esetMPRmaqvQMj1lr3tj0UAi7M8bCY3u2/01VdOxYztzOJj903YX9h5h0w2P+c9s2
zJLZtnt659ZD+UbmeRjk8Zlw5INdTLrh9eCmZ1bPnWq5Ek9r85J27TyS/+mHB5Tb1jNhjchr9rzg
o6XF+alqbUyPZ8FQk5bOhHHuM+fJpSMqwPx0EvHzzRuWTu96TM2jik9U2TmnVJUx3XkE0aqTLtYQ
4pcQHzzYAVlOjNBFr+1YYY1CmK1/sPXds+lH9ibLuxopSBTLtx3YGNjd7oDWlmQzO8msdlSleF4p
ufUBbz3TaN/+TqHbGcqTjjDpht+ytzevlnfvPq2triICMiJ97BJdN1shyM9Wp2TVz+7RFoOuVKUx
+YZEEafw6POhpOGxkZLsCwVpOZVxgUHdh6JRpV02EkoRG2F7Goby4mI3WJp86EC2iQpMeHn7Klsz
HG3eR1veTSwdWt4G0BfMogIAAADACXxZqNyDrU4UW6caMZaoC3XEZ+6i2b7EpFaVGdgbaU1xYS0h
vsEzZEOPGG4hiHj2uadjbK0w+J7KFcujmNpVVVa5bYoTui7nnNpEiM/CNbZ0g13PO3btmsWBbI2Z
qTjdlUbm1LSVyxOCOqttfO/Za5dGCInuYtKFkt7bp+SrX17Zo87J1NUzDifXEEn0hk0rortuF3nH
PbsmwZeYs9MyB5tTV3MxMbHALIhauWHtrK62BkxZrd6wNIAiZclphYZe63vMf2bT8s7Kuch79spF
YRQxl6jKbFNh6nKOp1URMm35ysVdNVu+R+yqlTMlZKh8F71gSzcYwpD45QuYp0NXnlNp2wZdmXEi
3cQc9bp1s7rODqE8bt3y4CE8ujH/+LFcIzVt7XPr46d21vf50vCEDesUFKnPPKW2TC7M95kVO40i
uqyM3Noedy5gipTZw6jZobajG0EB9kw3GLLwuJkyYlalnC3pmk+UrsxKYRIcShE303co579XwrOL
uhp6sFtfGyshpvzjKWWGrhv9A3v1quBLg2ZZVtPnniu/dSLT28604THr65jtStwDpL0egS/1Dhzx
EMG37xLfIzJeLiDmwlRVj0mL6LKstCK2iU1sWH/dlKTyOKU7IeVnex44XZ2TzLwbCMI6230M9cVl
KE46zgQqXnHPLu3uZCQNf3JdrAcBGDkEHAAAAADcIJwiD5EQc6WqTEuzXVHy1DoinhYTNTNUTDTF
+ZZ6rI6pMzO1FCYKEZEREgbH9r6Ey/f0YiogZkO9yVodMpbnljD5htfMuX696mEiv9nz/JgVq1TF
OmJ/lF9sV5N4237K4xQCtsOOunfCEqQI69VphdaoMgqNRCCPCrmlLifyCmNbvtQUVZjIQHRM5ZCp
R/vEyG/JkfiyYHYQkNryKm3PXRCHxPTqMcSXurPtbWiTzmBZTVueo9YTEjyz9xERz+AHw8VkaDyU
Cp+eT7pIHODJBFMmk8FkO+q8bCZDkYRHh/Tqu8H3UUYFDProhvLMrHpC3Gco3G85YkmQ3IcpkYri
OksowPdUxDGJh1GVoqrrLALd5XOqOkICZkV3Zhl3WoAsafCCucz5Vp6WXNwZ4dRknmQ7WUQ+qhhS
vuEbFevb6xSWyqMjZIRUqjN7zVdMayuuZpw7f/rYiQP7Dn609+DhVLaGb9TUa2/JwW4904ZJ6BU2
hQmHsj/Ytf/ExaujM2VyX7skY9tiMNlQjyDPwBQj28QmoquJTV/7FxIf5cG2FUor7QyA6FpVClPk
TE5me9MY6ovLWKnK1zBPgWJ2UK+nQBgaHelLAEYMXVQAAAAAOELoFxkkuJBdnlNiipOaClX1RKiI
DHIPpIMFZ1SX1Xpabi7NKmcqeAHhflIyUpT4lqEvKb5YQDHBha3dOE2bjGyPBncf6S1XqvkSmbuA
lJu0JpqpN9l7bkmhu4folm0IZJ5sDUpX2yueEAjFvYfzMOsq65mDMafveWbRnr4emjIamTBH0u8R
0CaNZRNF77/ys/f7XMNU16uVvUAivWVcAYFll8zEuhqtr9OyoxXIpLcdkYw5oqEMw0Gxo3vcchM7
2oiZtu2JWafRM4uSIPdbnzapl0xIygZ8dGKsr2JbaNQcffGXR/tewRZ/sQ0E5iksgzVka+YuYIMG
bfEFJhyhgmfP60zERqEAGcKA+Nhpxw8VXUzLWRUeKyVGddrZAjORRSeED6kRACXzktySA7JnNSEa
vVZrtp7Bll4zHyYW9BV40bf2pLjtTBsmvnfc2uWZ2w/lq1L2MT/MCzkqKnJe9IOzwn1Hmlf2vUvS
4Dil+4Uz5RfOlS8IYoehNZbYmtjEhQ7U/EQYFD3TNymxUpVSoJvBds+hmbCDbfcR09XuY6gvLlpb
z5xQFHPu3bJ7fPcA5rmuJAAjg4ADAAAAgCP44gClF8kuLsyq0frW51SaqSBFgJS5hK4IpLILs4o1
89xz1exof5GhQ73s39dW7vDvQ2LfTva3PDq/70ELqcDouHBxH3+jxIFy8SCHafmzx6y4mZ59PbjU
K6J3VGHvtGdIrAmEgdwBcdj86IC+Ktt8X0VXTVWmjJ0hyc5UZ2RWxvkG8TV5aTlst5HoXt1GRqMA
+VOiFiiPFaVnJ12snrlQcDmZbaLiMzcuZOTxXm90ddKuPYkFZo+ohMXxipApXh4yD6mIGPMOvvhK
Ul0fO3Snw2MK5Qu27Q5OO5edX1Ken64qy05jfo4KFet2dI4107++X1N975IkJF7hcSalLD2jdPnU
GSJjYTLbxManu4lNP0R+sfF+ifvLc5OLtUql1MBGJGy7j/jgW4p80Nek1IMAABAASURBVBdXd7ci
AjCaEHAAAAAAcAVfJg/2IcVValWhvL7MSHyUwUytku8ZHOJL8ktURWqxpdW3PERqzwo1X+zBVLV0
zCV9I/HsWemidZp65kq3wLProrGlgmPWm3s36KC7rvbfCWN9nYEmvY7UpKnVs20ZfAcekZFZwZ0i
9cIp0SueVY6kLswXyKTMJswy5aLVCz1Goaz5YnbYWJ1eo73tiDRDnEVlUJTQl4m96pnnyEh6jXZJ
a2s0gw4yKhSzfWo04oilyx8PGuyIpcEPKsWZZ4rZBgK+YssYDVTY3O4EZPQK0CNiYZQkPa0wObtM
Lk5KZ9uJJMzzG+IYGGZNjc5AZD2r9LaGKmKpZaod27ibsrj1L6/qOestbdQbid1Ip8YunRpr2Y5G
nZ108NDRbNWBfRkRtrE5R+c1JQyKnembkliZfaFgaUgQO24OIX4PDl50/ABl7LSDh4ry0vJrFZG1
GWmlbDeTuNCuoWKG+uLiS8XMX6u0NTqa9OpPRNeXaTHIKIwcxuAAAAAA4Ayhp2KajJDS7KRktY64
h4RaBkTgu0fI3YlOnXJSxQ6yECr3GaRBu6WORJtHmDJIvWbImdppTWZq70EWbZdzqUCFrZpECd0l
zKa09Zpe6xnLsopNd75L5vK0rJpeIyXUqlNUzAO7BwQN3P6CyYkU7LARWSm5FYNtkGJ3zGy4pcYl
CFAGU8RcmJxRdUcNIjoJvcKCmA0VZ/Y+IlJbfDZvtAIOvizIz4M56ryMQm3P2+mqrOyyQe8t8ouU
i9kBJrsGvBiIZMY8drCGsvSMwhLVBeZJEcrjlN49npRRK0BpaNzsQGIuSDqwLzHXSARDHV7UojI7
rbLX0WjVGblMRCjzs45bYabrdcwzLxT07q2kK7xYbCJD1vcpNBTMiTprxbpFAczdS9RVlj0dzmtq
QCK/2Fl+TOCVeU5dZm1iExo7lKLjM3GGnGLfbVTll1Oz2XYfytge7T6G+uISesp9mFSkUpVZ0vtI
CjJy0D8F7gACDgAAAADukLLDcDDhQq5KTyTBEbZJCoQ+ymAJ0edn1zBVxxCl18CXYSmpO1OzMGvL
60Z4GZq9bM6ONXjy0CdZXcOJ6i4fOXSCuZwriVoUY6vK8qVs0xJizD58JKtrBpaMfe++c6p+NHbJ
XHTo4wNZnSNZaq+e2H0kl52uMi5usMb8/KDoZXPFxKj6aG9Kae8KNq29mnIyvetGgSfbzF5bWd97
2FS+b8yiOF+mXn1s95Er2t4Pri1JP5F8dXhFy/eYuTCaKYGigx8fuNh5RIarJ/Z+nDl647UKg+IS
Qpmqaca+3V93HiCtuXhk98HiIdxbErkkIYAiVcc//qhrD22MlRe/Pp3Vq8eGkK0tM9XXjE/2J+Wb
iUAZG9FryMnRK0CRX1w8U+G2nvziyIWK4UwfVJO0+0haZz3cWHJ+3940prwDOju5UEIvNk0ozTja
/aRUp+1+d+hz95J+T6G+aK+cPpnV+4SkNSVqJnJhXvgyy0k99NfUYPgB8yzz3aQfO3CEiaCokPih
FR3f2zIJiyn/yLGjqZZ2H/G92n0M9cUllS+a58U8BYnvH0qrsD3bxorzH+xNub3vj+bi4Xe2//md
fVmjM/AqjGvoogIAAADAIcylbz8qXc1cDhYEKQI7m4BLgxQBwgymek8ov4igQQbg4MsUs0OPlRWk
vb6hJkLp5yMSSEKjF8zzH/rkllLl8nXzi988U564dWt+lDxASnQl6txSPSHus59d3j3po8h/0arY
tNfTqk69+9wpgURGGdlxLqmAqGBNdrH5DndJ6BcmZXbgpZRAxQypqTDbMnWLLHrDprjAwetpHrHP
PpNf8W5S9qGXVieFxSjYcQ2JmTmKHFWNSRL9m5hZgbb9ig4RqvLT97y4IS1S7iURin1iYhfIJUQ6
ffWm5aVbjxR9uuO51OBIRTA7bQ1tqlKrmHKgop6ZGT91WJOFSmNWbvppzeufFie+/lKKr2KGr6kw
vZidJSdUXFQwSo04RP6LN60p2vxhZvrHL61OnKb041eq8ytNlK/cp1ZdRaiBRwoRyhM2PKt+/X3V
2ddfyg1URISzOZrZUF+YlV2mIwFrt8UpezyAyCt2ll/ip+VFTBLH5A5zb5ubY9QKkB8YExd2SM2e
/L5RCYqhT6tL2APXpOz6RdoBhSKQLs8pYEfHlMxas2GVbdP8KVHL5ia+eab+wpuvFJ5ShAj1hVnF
dWbKRxGsVQ2xxUT/p9BtaEN5yt5De98XB0QpQqYIiLamVK0u0jCvGL9F62JtZ/WQX1OD75mvIlZO
FanK85lcUqiIU7oPMRqSKWJnCFWZlaoiwrb7iLy13ccQX1zCGSufW1exY1922q5fZLBPASnPUdWb
mde1rJztatejYIyV6gvpxSQweNkqAjAwBBwAAAAAHMKXBQX7EHUZoSytNjpJg8N8qdwCM/ENDhl0
okqR/4INa6re+fhsaXHumeJcppaicI+N8R9OhVwSvWHza0GH9h3JLsvOKLPeFBi9aN3yxcpeQypI
Y9Zse1W8e29Svsak0xBKplj27MoEftLW7N5Tyfa3SwMcitBv0avPJJw6su+4KrOUCGTBM2Pili2f
M9QBJqXh63dsCWOuQidn56em5Ftuo2R+YfMXxS5M6Mpo+FOin91UvndXUn6p6kKpirklQKSIk7Nd
FoTyxdve9jpxKDHxYnHmGWsjCEoSGDx7ydKEJdEyMlzCGetefEuecvh4Wo6KqT0SQWjss2sXBRZ8
+MpoBRzs4czZtNs95UhS0kVVUXo2odwjfrpm9TzzvhfUVZRg0PEXAhdufMM37ZNDiRdUqrOW0mBy
Nh9FVMLyuEXx/r2fK2HAvOiA4+VlTJ1bFhXXV+4wagXoGRwbSuVmmwPi40KGM9sI5Ru76dWEs/uP
nEjPziSUR2hUZHzCivjpPUZBkUS/sOUN+bEDxzMKVdkX2Lsolq1cniBNe/2VoXYJGeAUunVNz6jV
G8wXslT5eWlJ2ewOCmTu0+ZGLV65KHZK95Mz1NfU4HvmHhEvp1QqNi1VxEYMfYJbTzk7xkoqO95N
SLzCp49ZWob04mITty3bfE4mnmBWU7FPgc/c5etWKjR7t/cOOACGgWesKSDc8cSiNWT08HjEc6Lo
+o1R6TrZr0li10YTTZvbiN0IXCjK0UFvbCF24+DA85AIam/acUAlhrtEoDc0m1vbid2IXPk8B9Jo
tGP7NkcH3iSJQGPnsvKQCrQNza1tdiwrNwG/gxCDyY5l5eToIHVzqdMNr9PocMkmCm/oTG3tHcRu
Jgid29rbjU12HBOLcnIUC53r9fYtK8+Jwjqt0Z5FRcQiZ+Y1bmq2Y1k5U45CAf+mvonY0+RJotob
BnsWFZG4ubTQrU0trcRunPmOzCcI82ZC7Mnb3a26vpH80P6d+DGBcaP2/Nb1H+ZLY1995+eRozVf
xj1Me/EvL72eYVSseWvbQ77D6N8xVtAV53e++GEuLX/2vRcXTBnSATCHvPH1DDLrube3zBp+FAUA
YxfG4AAAAAAAuDfQRu0twyLUZh3Yn6EjgrB4BRfTDUKMhaeSco1EEpMwcwonDwAARhG6qAAAAAAA
3BPoksTXNydqPBWRCi8h0Wsqy8tUNTpCPOauWT/Xg3AKXZF14lR2fl52bqmJUMGLlsvRmgcAEHAA
AAAAANwbpPJIpTqntj4/Va0zmimZX8jchEWzouNipkq51vrBWJJ29Hg223WT8kvY9NzioGEN6goA
4xMCDgAAAADgFM85247NITB8fM/w1VvCV5PxQDrv1/+cR0ZGGvPLfyb+kgDAuHOvDzLqNcmttd2O
wzQSy5CT7e0ddh2IzoHHHApps+dGeOyBONi7rJwcHNra2+1dVsy/7SirIUBZDZ0jj9eBshqau1NW
Dg68NvseBztErl1H+SWWjw+mnOxaVg7MJ6EDGZtlZWyiR3fgXgwyCgAAMO7d6y04mC+ON+w8g4PU
zdXQTJvtOYuKqwvFVEsaTfadRWXiBFd7lxWzCeYo7DqLisCFYurthia7zqLiIJngYu+ymiR21Rla
2uxZvxK6sm1VjU32nUVlgsjZ3rNdTJIIdA3NbfaMBkQCPhML2HVmEMrJkdmKtsG+ZeUuETBPh11r
1G5C59bW9qYWO5YVn2JnBtE12ndmEA+p8KbeZNf0eoLQmTa3NdP2nEWFcnRxofR2LivPiaIRvCXa
+dIAAAAAjEPoomL3K1cdpIOp+dh1K2wLEZ59N2F9aPuXFbsJ+x4IcznUzmXFPCHkrpRVu93LqqPD
zgfCXsvvsHtZEfYo2u1+XnXY9+lwaL97ZWXXjTCnlb3Lytpo7m6UVZt9q+DWpi52PZA29nXecVfO
K6QVAAAAYHeYJhYAAAAAAAAAOA8BBwAAAAAAAABwHgIOAAAAAAAAAOA8BBwAAAAAAAAAwHkIOAAA
AAAAAACA8xBwAAAAAAAAAADnIeAAAAAAAAAAAM5DwAEAAAAAAAAAnIeAAwAAAAAAAAA4DwEHAAAA
AAAAAHAeAg4AAAAAAAAA4DwEHAAAAAAAAADAeQg4AAAAAAAAAIDzEHAAAAAAAAAAAOch4AAAAAAA
AAAAznMiADDGTVZu/usL8ybd/odrh5//3b5cM2VZ4ce3rWA4/96vfp+uoQkRTX32r68tm1z00S/+
cOSqua9tCGJe+ePWhYLv/vjbbafqzWQkpDPX7Xo73vPWm+m8d3/76pEaMxEoXnztzaXepOX7D37x
5jHrbvDF0f/9h1/Npb965bfvpJkG3wbfa/m7f3w6jN/96I11tVevnPzoX4m5+p673VUmhoz3fve/
qhs9/zT1kZ1//X/Tr5/6zS8OqAx9bISaPGvrR88/4Hb7X64dXv+7fd8PtXik981avvqRH0f4e/JN
xd/nnTv872Npt5Yts87S5XOVYVODvYR0Y3Vx7qXkw599lWsy8/3W/fWNFdN6b1EWsfnjX83jf/f2
07uSr1OK5//45grvW4riqwP/OpbZWRS3FVfXup1PCgAAAADA+IGAA4AzbtZUG2nbsqMjr72hutZS
PzfTpsqr1yoMFJMXTPESEmKsvaanibm2Rn83a7C0oaa4qJrmE77I25NJW1rqKq6bCa2ruNl7L5zv
i5/v/9XVq0YyYsbi81nqGzR/kkfQffcHR3qsf8vf97c7d2fqu9YQTX0geBJT57csSFUFdWT46Js1
9V0FzjJcq6CHemdpxJPb33os2FlXnJNXTAuCI+Y+/UZ4+FuvbzveFStQQUvWb30pxpMYK/KvnMs3
Cyd5B82cv+JG1rncK0N/4gz5Fy8WGYnIIyhsenDk3Kcjp0/5/e/eO9PrqTfUVGt77jn7pAwhTgIA
AAAA4BQEHAAc0Xhp30tvJpfbfvOQCrQNza1t7ewvN6/se+m3+wgR3veTne8+FVx+ZsfGT9QGcpcZ
v/9y+9NfMvV23yWb3n/pfu2ZDza9caXPFCN4/hz5katZN8lI6fMO/3NvrqXBzmsWAAAQAElEQVSK
LvJa+NtXn5/jP29F+LHc85W2arwgKHqqZ2PR0VPmh1dMVQROOFk4/Pp8TfruX3xwcWQ7yfea9/R8
Jt345q3f7TjOttoQRvxk+1tPPbDqsQcyPrh4nV2Fmjp3/Xom3ahOfOX1D9I68wiRl3KqecgpCoOu
OP/5ewfL2bvzxXNffPWVhd7zlsccy/iypPsEqP7qj7+zFRcAAAAAwPiFMTgA4G6ii3Ou0V4PPBwp
pshoMNScO3yxgkkG/KZ6ijpvFHkrI93p61kXz2dVtHjIoyZLyF1F+d0Xc5+Q3LhyLsPWJ8X4/Xep
V2niFT5vqthyg0D+6PxwN3Iz+V+HM3u0tjDUZOWOsIsQofVZx1OLWwh/8lRfEQEAAAAAuNcg4ACA
u8mszUj97oZE+Wi4J5/YidBPGT6ZX5t/teTqVfV12mNGxJS7W+GX+k/3dSaG8islXQ1A6Pri/HpC
JEGRHkLmV5G7PMyLEJ0q7apmOA02hoQ2m0f9MQEAAAAAxjx0UQHgCDf/h9etk3f2O3B1JuUXEj87
p+HcOJH0ze+TM+p+PGfuA37pJ6rInRJ5zVsRM4UwacLVWlvhUFMip09xrjuXUW00mLPy9cviQ6P8
qNzLw6z0e83a8Nep63rcyVD+5e4/nikZvO8PJZrsziQqhhu6nps03mR+9RZOFAv5hBZ5BE/mk5Zr
6msD9xzxX/j7P8ZYHoXHIw7OQvdJhDT2sy5fHP7o3GAmWLn6fUWvnfR++LevPdBrMJGrh//4UXI5
xhgFAAAAgHEFAQcAV0jC4+PDe/xey8tOOqfREs4xqU9drJj/SPx8/5R/3BjJAxBx+Ir/t2F+5yCj
7ICm184dzrMNwMF3l0f78xvz8q6yY45WZF7VLXxAEeFFXb42zAo9f6KX98Ret7AjuA7pniI+nxCz
wdRjjFIzbWDbVfDdLF1z+BQTcxDaZKAH2SmRl/eArU/4U+Y89vxkIxFJfMPCp3vxSc3FDz5Kr6QH
fJAWoxR9WAAAAABg3EHAAcARjZfe/sVtg4wSLjIbrl786uojT8+ZE3riGBkJYfCcucG2ZWNFTpZ1
mljr79TkqcqpfPpqntrSPURbdKnGEBMcO33K4Wslw2rDUZO6bcSDjFoN0AdnqHvSPU0s5eQoDox+
5n9/Na/3w4rCYh4Osy0b8j/f8ftPsq7f8iDVR5/HIKMAAAAAMP4h4ACAu85Qc/HUlRUvPTD/vhQV
GYGBauzSsAfkboRMDF/xvB8bI/AlAuYfv3D55DMld6tTBm1gm25QfIGQTzobcVB8EcVEE4ZGdh/M
tMloYHaSEvEp5jcycvSVv/7u5YPloqnh81Y9tS7+sa2/N7380hd3fw4dAAAAAIAfHAIOALj7zLUZ
qXk3no96JLymnYwmvlg+cyrb/cL/gYf9e/5hqjJM/FV5/V1JOMyG63oD2xtF0LOxBV/E9kox3tSz
kYehrvgmPc/LI2gyRa6Owk5pr+Yde6OOTHptfeQjy+dc3HGqHgNsAAAAAMC9BrOoAMAPwHw9Lzmj
ThQxJ1w2OtPF2oj8HwiTkJrkV5esenSO7Wfj75NriVA+019qt3lbbqG9dqWypffMtXxx0DR3QnQl
OXVGwk6qos6vIcRDOX+6bLT2iq45dyC1gkgeWBITjCE2AAAAAODeg4ADAH4QprxTFyv53tODBGT0
SKcqw73IzatXek4jYqoqLLhBJoY9cNeq/eby7y9+TxOvBxbOcbfmN8L7YuIjhKQm79xV61ghZvWp
M3mNZGL8088vn9qVvAinhsfHuo848tHmnjmZY+SHzV8aLR7V3AgAAAAAgAPQRQWA+0Rec1fNDxdR
/En+ns6ETL5/+fMCLW02fp96+FS5sWs1Z++Yp1d79pq3xGzMPXP4TE3nOsKgR596/j7bqBGUkyPz
r7Ey8+SRvMohDIpJ+YUvXaL05BPRNH8+OxbGI+tfnEUTU8mZL072NV6G8erF9O8f+el9o9isQuAb
fZ8nofNyrml77LBZW6EqN86NnB4zVXAxs3NPJt+39Pl183odl6nk1Bcnv+9cYeLUhevXKXutUK8+
/mXyUHqUsI0pvoy/77Efv/TqzuhLlY2SoDkPBDvrvjv4+XedI4Car6Z+8MH0rS/FPPCL1/YvKcrL
r9E6eynnTDMfe/1i2kg7mNA13xzOWho5N2Z5THDGl2rbztsmnemxnrk248tjaejGAsAxTyxaQwD6
8e/EjwkAwD0PAQcA51Ei73mPPvrjSZ2/u/n/eCE7/oRh0tXEM+U9ZioVTp8TP733fW8y65yv6Vpn
YmTMw5G916hpyzqVVzmEyUREk5WLVsR7dv7Kt42CQeeVp36Va+qjLm2oSf26+LH7po9awiFyfyDS
m5Br6qLeVXezvuT7GjpyqnyOvzDziu1YnW2l1INlV7sCDmfvBxZ6917BKM1NTbY1wRiENvOTLRur
V62e/0BE/HQ3Jnm4dPiPHx3olSmYS47v3lR0adUvnng4ctoDXtMI0RWfP3XyzLVhTfZyC03uqXNF
s1aEPbIw4qI603pbz0lnbGr5WScRcAAAAADA+MIz1hQQ7hjdaxc8HvGcKLp+w77zDUwSuzaaaNrc
RuxG4EJRjg56YwuxGwcHnodEUHvTSOzJXSLQG5rNraM77GQvIlc+z4E0Gu+kCjkIRwfeJIlAY+ey
sk0T22bHsnIT8DuYFMJkx7JycnSQurnU6ew7g6lsovCGztTW3kHsZoLQua293dhkx8SAnSZW6Fyv
t29ZeU4U1mmN9iwqIhY5M69xU7Mdy8qZchQK+Df1TcSeJk8S1d4w2LOoiMTNpYVubWqx43zQznxH
5hOEeTMh9uTt7lZd30h+aOPg+jZacMAA0IIDAICgBQeTcTA1E2JPTBVO6EK58O1Y1JQTkz/w7Hog
TEHZexPEEg0wAYRdK6J8J0fCIzwhj9iNw10rKwG/3a5lRbFdVJhjIXbDnLiOjnYvK+YQmLLqsGdN
lCmrjg4HRwc7jmrkeHfKyoHnJnS2d1kx74rMD7EbpqCYx7d3WVk/PuwacDDvV8wzYu0sZifsc+Fk
97IiZCQftUy402LPawMAAAAw/tzzXVQ6SJs9r4GzW+ggTC3Urlthaj48B/seCM+Bx3yPt3dZMdrs
XFbtTGHZ+UA62C103IXzqq29vb3NjtWrDieHDru/QHgdHY534bxiXoN2DYMsZWXvJ93hLrwGLedV
R4ddy6rdwd5viewbYsfdeb9qt2sYxJxU9i8r4tjBuxtlNfxN2LUlEQAAAIxL93rAwXx9Mjbbtx+6
i7NTE91q1y4qzFFQjg52PRDmKqLQhbJ3Wbm6UE0tZrt2UeHx2LqPXQ+EiVBc7V9WAleqqbnVrl1U
HCypll0PhLl67Ew52bushAK+qdls15ZBjo4ObBeVZvt2UWGu59u7rERMWTXRdq1YOjk53IUuKo52
fktkuAmdjU1mu9bBKcrxLnRRYV7p9i4rscjF3psAAAAAIJgmFgAAAAAAAADGAQQcAAAAAAAAAMB5
CDgAAAAAAAAAgPMQcAAAAAAAAAAA5yHgAAAAAAAAAADOQ8ABAAAAAAAAAJyHgAMAAAAAAAAAOA8B
BwAAAAAAAABwnhO5h3V0kDqtkdiZtqG5ndmSPTW1mJuIfbW3d9TrTMTObjY0MRsi9mRspomdtbV3
3LB/Wd3Q272sDE12L6vWtvYbDfY+eQnzdLTZuawaTS3EzsytbTcb7V5WzMvczkVFGo0tdt4CaTG3
mRubiZ0xHx8dhDkUHrGbBkOznT89SAvdZja3ETurvWkgAAAAAPZ3TwccxFIXJXZm73SDWJKau+Bu
lFU7ymqoxk1Z3YUDaUNZDdldeUskd8HdKis7phvkrpWV/bfSdneOBG4n9Hpw7crFSj8fTwmf0EZt
fVVJeVWFOu14Wq7GzPxdoohbNtePIqaq1KQkld5M7gjlq0h4NMqHbzaq046eKTf1v1ezH40L86RI
rSrpVHaZ9UoT5Z6wbdv6cCEh1Sc2b9+nsvt1gr53AwAAOO5eDzgAAAAAxiGh36JXNz/NRgZWfKHU
O0TJ/HhpU5mAg7mF8giNTVg4lck+So0ZTMBB7gwlVSQsfciXEKNvzdnUclN/eYnQa+bSBbFSQrSC
/NQfLlkYC7tBCQLk7jp1ue4OsyUAAOiEgAMAAABgvJEoEhZb043avNOp2YUVZqHUK1AePM3XPPqt
IyiBgNi/zcVYRQkFxGgafkYhmLZk45Z1wZqTe3buza5DxgEAMBoQcAAAAACMN0Kp2Np4ozT1yIH9
t3UYEQave3vr4inWX/iBy7f/azmzYMx455XdKq9lG1bGKfylfMsfaaOmtjz/1JEDJ4stDQ2oaWs3
b1tuafdx7FCOZ1yc0l9Kyi/mCmJmutseO3ztu8fWMgua5Lde2aXS9disx/yNb7+gtLUqkc56Yd+s
F5iFihObN6d075pv1LMrl8aGewiJsfJi4r69iZb2JhaU+8xVK1fMlft4CtlON7XlOccP7bPtWB8E
gVELliY8qPTzlQoJrassKS8rUV84nlQa+lzfu/HikSIj23Nn9dqEiCBvtgRonaZEdWL/oSSVJcLo
0ZUmZW8KNTchUu4hrE37d8mMJ2IkhNSlbN++O93SFkYif/adVxZ4EmLIeu/FPWcrb99FMxOL0Ezh
L3zuZfLuzr0qZBwAAHcOs6gAAAAAjDfG2nprr4vAR5/ZsGnlup/GzlS4C4ZyT6HfDEu6QRt0Wprt
2iKbMj3u2c0vL/HrfXd+4NK1j8dYchA+GT3eszf8fAGbbrC74huzYsOz0R6UbceWbdv28nJloCXd
YKIBoefU2Ge3vvaswrZCb5Qsav32X6+On86kG5ZjEfjKw2MXxs30pQbYvMfcZ97YsTZO7m3Ld/gS
mXzO0zu2rJ8r7n0377hnV8XKrftJX0vNqLTcOyJebt0ZSVB0pCe7oM1Ky6/tM7owF53a8/rudA2b
cWx8uZ+jAACAYUELDgAAAIDxRleQdCIr+mmlkIj8o+P9mVsWM/83VOckH9m3P7vKWLzvF8+k/XTz
tnWWthhHtr+yv9xaC6ck6qM7t5WqiuvYgIQKmLty06aHfPn8kIVxIckf5+p6bSTnyMcHksuFvl60
WvWXKSvf2LGAHYMjb/8rW1Oq+qrU15159z9UUZve+bVl8Iv0d17Yc8HaOoNyD+xch1+b9dHuI/mi
uA2bFgTyiVQRG+aZcbaSCohfucLS6UaT/JedezPKiN+il198WinxXbjmyazOdhM9UJ7yAGYrhC7c
t33rp+zRURKvsHAvUmKu0/SzGxLFhrVzZOySsfDYhx+cqvF5dM36pdOFTJyxdmla3se5PYfqMFw5
sfdQUgHx8aVK1eaz6rjVcr5UyQQo2YmlVMg8heVx6jKT1f03zTCXnfpwJ01efmEWm3HQ7+7cr6rj
u08L9eJrivMr791ePwAAI4aAAwAAAGDcMdYkbt9at2rlinhloLTzRpF35NJnKM32kFo3LQAAEABJ
REFU14/X9FfpNuvKL1fKY5evCQvykkkFAkpga8sg9fIRUT0DDu3FQx8ctAweUVnP/CqYQkZlv3OO
HErKrjdTKReWxAXK+UQk9pFSpNY9bG6wdUeEiqWb3l7KLPBF1jYlHtOUXoJ0/S15gNlQo6MJG80s
XblhSrmuojy/oLjwYvYAI3pK5NERlmYXpCTlo0PsyKNlh46EhG9dHESIpyJWLsjN6lqXvnzo4wNn
2GKssjTeyDypWiZXCvnT4+b5pRgFMxUe7K0VGRcKBs4pzGVnPnydmF99YU7g0o0vkLd3pwev37JC
mPrGi7vUSDgAAIYLAQcAAADAeGSuz9z/buZ+IvANnqGIenBhXHSQkMkHQuKjfJIT+5s3xGPWmle3
sJOh3Ibi9+5DoausMY7+sBEmTa11wE4zTXdul1CEL5AJbT1hhJ7ewt73EQoFQorcMs6nuTTjwH7F
C2uVMun02PjpxNqGha4+vXPHvvS+58RlHse6DaO2xmTdOq2v0jIlxWxQIBEKehSAvqqi14NUZaVk
1irjPEng3NiZtQJLUEIXJmeUDj4/i7nqzMevm82/2fRQyNIXN01RC0ezyw8AwL0FAQcAAADAuCMU
CGiTtc5vqizOrCy+XElkOxYHsqNquEssNfU+KvmUV+zyWEu6ocvYu+fgOXUV6Rws81a02UBGkm/Q
A9/JbO7+u7l7eA/apDPSll+rT2/Zvjd7KI0bTEXH330uWTwtNDgwPGr2LMWMKRLC945dqEjMSqvq
azeM7KifbJghlHqxUQe7fbGP1BqnmHXsVCmCvvbTQqc+nXpt9nJ/vmfs6lXE0jmmOC2rZmitMMxV
qYfeJITJOAKV4czvGgIAACOBQUYBAAAAxhuJcs3bB95649U1q5ZEM3X7mXNjn1wZax3ngtbW6Nhm
BWaz1hqA8IUyW+RB+JSAb80U9FXq4iod8QiPjfQc0hbNhnprqwcmHfAQDrCeSWewLAjdZdIhDXtq
uVd9obrGsuQdt26pdaBQSuIVMX/Rhlc3rlL08TiUTLHqV4tmy8xF2dlJ+z98/fUjly3bpaSW4UL7
2g1jparMemNQ3NMrowJ8vWavXB4XZLnFwCREg0QzZclJ+ezd+VJLrx6jKi23cogRkCBi7cZNK+VC
AgAAdwQtOAAAAADGIaHIQxbzUEjMQ71upatTjmRYRwDVVqo1dHggn8jm/fqv85g/XT3wwp9zs64t
DvLnE//Hd7wVW2sWTvEYYq3brC0vrSUhUwiZsmDLwQXsaBrvbN15pv7WKj5dX1iiI2xjiqmr39mz
mtmN5Lde2l0z6MMXHj90Qr5xsVzID1rw8gdxRoNZKLLuWt3pk33dQ+g+I37F4wtXrNdWaw1sxxbr
YCIatXVa2b52Y1f2gf1ZPhuUMiIMWfpry0AfVnUZ+49lMmnFgBOdmGtVKVl1kfMso28QXU6ySjPE
fIOihL5+gczOdG6uMK8ek8YCAIwAAg4AAACA8caoTvponz5SKQ8J8peJ2FtoQ52mRJ105EhStm3w
CFNBygd7vdavmtM9Cilpyj+y5wNq5bL4cF+RRCa9lrZvvzl+bdxQBhDVqY/uPSh5dmn0lAEjEbM+
89CHJ0QrE5TewxprwqxR79v8Ss6SlU8ulAd4SoQiPqF1leri/KyMlJK+OoJoay5nXaV8BUKpu+8U
dlPakqzMk0lHk9W6fnfDXHbq3Vcq41avTYgIsgQitE5Tojqx/1CSyjR44mDW55zKqJy3mO3jU5t9
IU8/1JDCrL/w+q8vEAAAuFM8Y00B4Y4nFq0hAAAAAMP078SPCcfhW9DYJ1As37ZtcSCfVB7b9srf
iu/mNCjj4AwHALhzaMEBAAAAAHAnKJ/5KzcsV/hYe/QY8hJPlWOSVwCAuw8BBwAAAADAHRFI/QKm
eFh6wlw5sfvDlEqMoQEA8ANAwAEAAAAAcCfMRZ9u/9mnBAAAfliYJhYAAAAAAAAAOA8BBwAAAAAA
AABwHgIOAAAAAAAAAOA8BBwAAAAAAAAAwHkIOAAAAAAAAACA8xBwAAAAAAAAAADnIeAAAAAAAAAA
AM5DwAEAAAAAAAAAnIeAAwAAAAAAAAA4DwEHAAAAAAAAAHCeE+GUfyd+TAAAAAAAAAAAekMLDgAA
AAAAAADgPAQcAAAAAAAAAMB5CDgAAAAAAAAAgPN4xpoCAgAAAAAAAADAZWjBAQAAAAAAAACch4AD
AAAAAAAAADgPAQcAAAAAAAAAcB4CDgAAAAAAAADgPAQcAAAAAAAAAMB5CDgAAAAAAAAAgPMQcAAA
AAAAAAAA5yHgAAAAAAAAAADOcyKckpulIgAAAADDFKFUEAAAABjXeMaaAgIAAAAAAAAAwGXoogIA
AAAAAAAAnIeAAwAAAAAAAAA4DwEHAAAAAAAAAHAeAg4AAAAAAAAA4DwEHAAAAAAAAADAeQg4AAAA
AAAAAIDzEHAAAAAAAAAAAOch4AAAAAAAAAAAzkPAAQAAAAAAAACch4ADAAAAAAAAADgPAQcAAAAA
AAAAcJ4T4RK69MiOl/YXd99AKTZ88FKcJyHa9O3r9+Qau/7gnvDGtvXhQusvRvXXH+w+llmqJ7Lg
mUuWr1s6XUpGyKg+8c7OY7ka4qFIWP/yikjrA9F1GcePJSarCitNlK88buXKJ+d5CwkA3Evo6rT9
hw4nq6posY9CkbB06WKlB3t77fmt6z/MN3evGLB22xvL/fn0tQMvbD1ayt5CSbxCYhJWrHpoRtd7
k+Hqgc3bmb96PLr57Q3Tbe8n2vSd6/dkGjvvEh677NnFkZ13oSu+3vr8x0VmwczfvPHyPIn1ttJ9
21/6tLznblKKNe9ue0jGNxbu3f7K8ZruP0iif7P7l9HSgQ7ws82vHCzo8VBRz7y7fY7McO3A5q1H
tba7G/MOvvhKElmy+e1npwvp6hObt+4r6D54n59ue2sdc+x1p7e+slfF3E4JZMyxL1q9clagiAyh
uMQPbtv2vFJQuHfrK8nuG96zvP9bC3/vxwdS1XVGQgXGvbx9LVss/e1w/4dItFnvbHj3gq77Bo8l
W95+dqqwe4cJEboHhMoTVq1cIBd2lnz6vl2HUgqYjxjF4g3PrFZaCr82ffvzzKcS+2G0zlO1s3O5
64Opr633+/xqL/7lpdczeuyX+6I3tj1teyhj6clDuw9mlOnMRBi8bNuLq207Zrx87MPdh7LrjIKA
+Ss3bZjjy7c81Lk/b3wz2xy68q0dC3y17E5WxVuOkTmQ2rwTe48kZpXr+F5hythFKxOip/BJz2O/
5Unpd4d1aTu37rrovu6dzYuDSOXJt196vzxs07Yt8R797nCPh+o6RltxDfD5brh2+v0PD6SWm4Re
M1c+s2HpVKH1wHdv/d2pep+fbnlj3VSS9beNW1Vhr257IUZCAAAAYLzjVsBh4xEVN3MKxS5JgwOs
X+Qov7iVi2Sq7KT0GiowOk4ZPNOTsq5M155/Z+vH7HcjobsPX1+YXqyLny4VkZHQ5n2080iu1j1M
QRWqEnfvDX7rZSX7XY6uz8+rFyqi40LrC9OzE9981yzdMtC3WAAYb4yFB/fsOl4uCY2a7Uk06uyk
rLg4pUf3u4BE/uA8P/ZXShyoEPO77+gVMT+YX6nOOfXxzlrqjS22WiitLb5cSSgh0alVVYbpIT3f
soTBs+e661TZ+alHNNJgNkew3KwrUFWZKQFlKlWVG+dJLDfyJcq4ZaTGWKmyvTeGu3uEBgu7N0/5
zIqNsLxb8mVynyG9ablHPBrlwz4CJQm1HJHIPSzI/eiZmiItzQQc2pJiHRFEKrzYP/HFIQuXLvJV
Xzij0gnlD8YHhyh7HjsRSCiTpjz3+J4qA/XGC0rp4MWlz01WaxVRvXdJl7P33V2nathd8nWnjPVV
BjpSyu93hwfFlnCwhG8tH/cedxGHzVcINerM7LS9Rq+QHYsDmXXoayd2fZjEhDgURTSqozs/Dnjv
17GeXXepLyyo0ZlVZUYyVP08vwxBaHSsXMw+W5RXZOdnnObcx6+/z2YflMxLRkxVtSZiCTi0Fw/t
+lu2jt0tU9mZD3dJvbatm9r1UOaCtMzKON+exUFXJ+1696CKCoiKDmM+K/NSMufGsgEHXxASv3RR
kF6Xl3Kh1OwzKy7C192n55PS/w73qe8dFvrNXrnIQ6MvTE4rMrpHzI/ykXYeY7+f78bLh/bsTa1h
DpEy1mT+bc9HU7Y8r+xOMapS00qXTw0kAAAAcA/hYsAhCIxf+vS83pdiRN6xS1dETtFnptcIlQnr
1k3t/O5lLDuZlGukpq3dvGW55QqVwUhGlm4w3xfVGbka5srVxleXUElbt+7LS8uvVbJfZEXTV2+f
bt2iJvmtjbtUpSX1dLiQTwDg3kCbSgtqiFCx+uVfW9oU0EYD6VnNo6ZEL1v7kO/tbwqS4MXrfh5J
XfngxR1JJeo6oy3gYNMKfnBcPJWWrC7U0iGiHvf0jV7x7AJpycFXXkzS1uppYt2QrjSv2OwbneCr
SlKrqwzh1kxEGv7Q6nBizPrbbe+NVuKwJcufHlYaK/SLW7UqtldDD6FPuJ/gjLq0RE+CqKqCejPl
F+ErsP4pJH5xiMK9Kl2V7xu1bO2CXiVAyZ9+58XZdMbOFz/Mzcoo1Cq72o/0W1zMceZl5GoVPj1u
oStUR5larm/cqzssDTcMOi2fP+AOD0YWtexZS3hxC6amverncfy8dza8fUFbo2MyCz4xlmScLTBL
5j731qYo3cm3X/mbKimreuZCb+u9KYnYmKfOry0nEjHRDW3rfT+/LKli0bp1/r32i76WdjxDR/kt
27HZ0nDDqDVYK/91uclMuuG36u3Nj3sWv/fC22dT0wqXT43s/vgrP3uufMHCHg9lrMmvMJPQpRu2
WI/daKStWxYGxi8OJHThXtWFUtO0hcufVgqHuMN96G+H+eyHeCxdfUKdVlTpF7eux1PW3+e7tjjl
Yg2Rxb36ztqQ2sOvvJiYeVKtVc7qfqo1qpQCnQ8BAACAewgXAw5TafKxjwooy+W46AXz/Af8LqVn
rp4x30pjZ9ku3PFFI25YQetqa5grkyHC+syLRCgTE1V9mdYY62m5Tmlbx6ir0JuJWOYpRroBcA/h
C3yC3IlK9cHWtwqXJCyaG+7bO0g1V2Qc3V/DvllI/WIfnRPS+69GTXlpLSGeAqHtqryuNKvcLI2e
OUtceDIxp0C/eIpH7+3R2soaLVMTl3vZ3tEMNbkFJmFoVKxcn7L/tkykX/r840c+SmffTmXKuASl
x+D3MZanHDxYyGfbVoTMi4sNYrcvCZLLqOwqdb1xlqCoQk88YwOlQ3wL5PM95TODqFyVtQGI7V79
FBdF+coDDMUpWfUreu5RparUSDzmRodYq7YiiXSwHR6EJvvoXj3bgoPyilwYG+nZ81hoo7ZGYyRU
ULC1fY6xslxDqIBQPyGfz5f7SYiaKQdzZ8AhDAoWVqYdrTR5yN3pdD0ZqtueXwutKnHfXoxzk7AA
ABAASURBVDFFKL6vYlH8dKa0aG15bgkbMcy2HZfQ1j7RoC+tNBGZXyDzCSX1muErOKsqr9LSkcxZ
wWeebsG0KHFVelrhvODuRxe6T/OkMguOvL61ZtmShLgY/+GE9H3vcF/r9bPDw0dra6q0RKCU+0iZ
SEUeIEmsqiyvM8yyPaCQSdn0+clq3VwCAAAA9w5OdlGpy05JzGYXqCiv2IEDDmLWGcxM3UPIN+W8
89LrZ5jvl36r3tvyeNBI8gezxsRsky5JO5BljpQzN+i1vVod06UnP9z5ablg1poVSvT1BbinCGes
3LiJfLzvuCrpfVXS/uBlL29c3fN9QKc+e1zNLlDBslnR3emDLu311WnWxYBZ0T622mlNrlpPpJRR
S5j3rrKscm28R3elveDQr5cdYntPzH9mw6O26/m0priwlggVJg0t4BuL+8pE+mSuSk+psixJDPK4
oQQcpD73VFIuuyCoCoq25gV8mR8TLqSUlGs0gkINkcwK9hh6rZVPCdlcx0zT5u6suL/iEsrjFPWH
UzOqfHscg9HE3FPoKaCGvMODMBZfOGUd7MmdKKO7Aw6zavfTP2d3KjRuw7OxlgYmtNFg2bqIYn/j
i5lH1xj1xs5WDJQ0OECTfbbWb5FcXDfEgKOv59fKVJCRZB1SxJfMnMsGHMRooplVRYJbj8ps0hmY
rEdAWTq0UCKKuUVj7CphgSwmln8wJUXt1T20Bt9/8csbTXs/PpGetk+VdiAwbsOWlbGeQzgj+t/h
PvS3w8Nnput1zMc733aIbBxD643dx+MeOder6nhavkJAAAAA4J7ByS4qPYbQGxQlYa5W0SajkZoW
s+hBTeJZNRkxSsp8TzIJlWv+uoG6vHtrEhEIe3xH02Yd2fV+tjEw4eUNfbesBoDxTOQd++wrsWvr
Lp88svtvGUf3Jc0MXdHVUoNSrHlrW5/vDF4Rjyp8hJQsKHp2Z1xLV6ryNUyimrjrTcvvJeoqg7L7
QrcweGaoOSe7XMNcorc9IK1Rq6rMZvOpD3dZfr81E+nXYMNe3k4YtemDX9/a40PkFRYkSFKrC0sE
GiPlM9hl/F5os5GtlVreqzv1W1x8QeDcKMnO7AvE1L2ykI02jLWmHgHJYDs8sMDlb73TVxcVIg6b
5afJUtVV1pttf+ULRZatG8w0W+Vmow2+sDtq4Yu8Zs6KqtPIw6TFF8jQ9PH82tiGaO15E8UGK2aD
6dYhPpgKv4jtOWVmK/xmMxP0UwKZtYTZIIlQnoo4edKBZJWQ7r4T3zN89Za3V2ivXtj38QdnUg4c
jAp7IXzwkutrh/sIm6gBd3j4KCZOooiGth2ikWYDHWGPDUvCY8NO7Um56EUTAAAAuFeM92li+WKf
IDExl2eq9bKYuGVzvW751mWsvVaovlZpGNJjCWViAdFXVeppWl9WqSeU2Kfzy5Q27/DOnUkaxfJt
O1ZFjniOFgDgKlpboWPrUXyPGQsXJQQy1/FrNOYh3E8SvHjVqqfXrVg8z79rOhSNulhD3Gf/auOr
b7z47HwvUqvO1fSoo/lGr3p544a5YnNB4oks67gOeibRMEsUq1598bVtzy0KpSxDk5K7SBCg8KJ0
5RfOFdcR95CgoffRo2mtOrPETCR+Q+zVImCSIM/6fJWedBaJ0NNPRpE6VXapofMxiX1QfnHPPvfq
swrKqDp6vNhaRRdK3SXEXFdQY2TOgZJy5vmQTOk1Lmnkul9ve3lByNAjnz6e337xpV4+noRUZudU
Wg+ath08XxwgpYi2plRLE0N9IRM9CN09epQwnxJHxMsJOzBt5020rrLWaHnMqbNXJYRQRKepNw+l
KPvYYUrKXA8w66u0ZrYxSaXeTAQSkWCgHR4+vtRdJiSmymKNge35UqUjlMxP0vMkEvrFKcVl2cUm
AgAAAPcKTnZR6YOhOi05LV9VzHy3MmYl7SPFMxfGWdoVC0MWJoSlHsp/f/srF+VUpdps9utxN13O
/rd3pZojfrNty7zBm3PL5NEhwuzcg+++nkUVqsyUIjrM2ny3Nn3vzsQio3iaTJ926GAaRfkoExaE
o5cKwD2D1mfu3X5A4xWp8BNq1WmlhAR6yXrkqd2DSlDiwJjYOPkA7w/6IjatkM+MUTJpqdGccfhM
RqG6ng7y7lE99YhckhCQeuTC8YxlygW+xppMtYmaEjVTGe7Lp/l57omfFudW0jPkg0YGXWNwsLOo
PLhQOXjrs64hLXqNgsSXyoNlJCk/m3mjjA3z7KrNGwuTU9Ly1GVGYq7MPrpfHzKrx3ujueb03j2n
1dlFRuKzJDZEOrTi4nvNjA8+XKDuqpjzfaOXxaTsSk16/fnymQqBpsQc+/LGxVP4A+7wiAl95y6K
O6JKSk7KWTI91pMIQ+MSQtMOpn74usHPrFKbhVGL53rdaRu+W57fzofrHIOjx+AgouCEJYq091UH
N2/NnxVMSsqFyze+wHyc8b0jH42SqDIObn87X1qTq2FKOG5Gr/CdkspjI2QZZzWdNxiLD2/+sFCq
iJQLjOrsfDPxkLkPdRiOW3dY6KEM9jielrRze1UoVZpdQyTRM62dg/rb4QH09/kuVSTEeGWeStq1
tcZDqyoj7g8uVMh67jBfEjg3yud4YhUBAACAe8V4CTjM5SmHEnMtF9TMpRlJpcVEaRsZThi04NX3
/JIOHjuRms1cWoz46dLYEXcg8Yxavylh996UfBWRKOLW/cr2SDRtHYxDX3Qmqciyog+JiguXoJ8K
wL2CLw5bmBB5PC3nVJJJ6D5t7son18b1Gkm0a1AJQgJEitny/t8ftOU5JSbK0zZpKyUL9qHSSrPK
dQu9ZT3WEgZFL56VuDs9KVEVvZpSFeqIbJ6f5Qo93yPIT0CyLzOZiNx7sHeh7jE4iEQ/bd4QAo7u
IS16jYIk9JQHSJLYq+i+PaabpfWFJ48lFliyCCNbAkVUdI/3Rn1RejYReoUtWbpuZe+5RQcqLr5M
GRsmVOd2Xfnne8Ru2ixUJJ44mXHhjIkKjHuy1wCrfe/wyLFVdHnK37KPnrwauW6qUOT/+LbNwv1H
jqaW8xUJm55dOqRxKwbT8/ld3zmYS/cYHN2Dg/ADFz73hjTt6PGUzDNpJmHwMk/bkBOyec+8wXff
dzDtstb9wZ8/t3rpbbO3SoPjYrzOHq/p3GRwwvJo3fHslON6IvGb+dM1q5YPo/PSLTssVSxd91PT
vuPZlsxLsejZpZ1tG/vd4X71+/kujHx282u+h/YdUdVJo1ZtW7n4ttGvmL16MDTpYAEBAACAewTP
WINPfgAAAAAAAADgtvE+BgcAAAAAAAAA3AMQcAAAAAAAAAAA5yHgAAAAAAAAAADOQ8ABAAAAAAAA
AJyHgAMAAAAAAAAAOA8BBwAAAAAAAABwHgIOAAAAAAAAAOA8BBwAAAAAAAAAwHkIOAAAAAAAAACA
8xBwAAAAAAAAAADnIeAAAAAAAAAAAM5DwAEAAAAAAAAAnIeAAwAAAAAAAAA4DwEHAAAAAAAAAHAe
Ag4AAAAAAAAA4DwEHAAAAAAAAADAeQg4AAAAAAAAAIDzEHAAAAAAAAAAAOch4AAAAAAAAAAAzkPA
AQAAAAAAAACch4ADAAAAAAAAADgPAQcAAAAAAAAAcB4CDgAAAAAAAADgPAQcAAAAAAAAAMB5CDgA
AAAAAAAAgPMQcAAAAAAAAAAA5yHgAAAAAAAAAADOQ8ABAAAAAAAAAJyHgAMAAAAAAAAAOA8BBwAA
AAAAAABwHgIOAAAAAAAAAOA8BBwAAAAAAAAAwHkIOAAAAAAAAACA8xBwAAAAAAAAAADnIeAAAAAA
AAAAAM5DwAEAAAAAAAAAnIeAAwAAAAAAAAA4DwEHAAAAAAAAAHAeAg4AAAAAAAAA4DwEHAAAAAAA
AADAeQg4AAAAAAAAAIDzEHAAAAAAAAAAAOch4AAAAAAAAAAAzkPAAQAAAAAAAACch4ADAAAAAAAA
ADgPAQcAAAAAAAAAcB4CDgAAAAAAAADgPAQcAAAAAAAAAMB5CDgAAAAAAAAAgPMQcAAAAAAAAAAA
5yHgAAAAAAAAAADOQ8ABAAAAAAAAAJyHgAMAAAAAAAAAOA8BBwAAAAAAAABwHgIOAAAAAAAAAOA8
BBwAAAAAAAAAwHkIOAAAAAAAAACA8xBwAAAAAAAAAADnIeAAAAAAAAAAAM5DwAEAAAAAAAAAnIeA
AwAAAAAAAAA4DwEHAAAAAAAAAHAeAg4AAAAAAAAA4DwEHAAAAAAAAADAeQg4AAAAAAAAAIDzEHAA
AAAAAAAAAOch4AAAAAAAAAAAzkPAAQAAAAAAAACch4ADAAAAAAAAADgPAQcAAAAAAAAAcB4CDgAA
AAAAAADgPAQcAAAAAAAAAMB5CDgAAAAAAAAAgPMQcAAAAAAAAAAA5yHgAAAAAAAAAADOQ8ABAAAA
AAAAAJyHgAMAAAAAAAAAOA8BBwAAAAAAAABwHgIOAAAAAAAAAOA8BBwAAAAAAAAAwHkIOAAAAAAA
AACA8xBwAAAAAAAAAADnIeAAAAAAAAAAAM5DwAEAAAAAAAAAnIeAAwAAAAAAAAA4DwEHAAAAAAAA
AHAeAg4AAAAAAAAA4DwEHAAAAAAAAADAeQg4AAAAAAAAAIDzEHAAAAAAAAAAAOch4AAAAAAAAAAA
zkPAAQAAAAAAAACch4ADAAAAAAAAADgPAQcAAAAAAAAAcB4CDgAAAAAAAADgPAQcAAAAAAAAAMB5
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
AABJRU5ErkJggg==
```

## File: `reference/1440x900-scene.png`
SHA-256: `ed07bb1eb851531950cf5541c8b6548c21b5ca9fb0f7af3ae3b940de26883fc1`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdCWBU1d338XNnTSaT
fV9ZAhhAkE0EBREUwV2L2rrUpX2srXbTLtY+j/atdvN52tpN22q12mq1WvcNREEQ2UF2AiQBkpB9
zyyZ9b53ZkIyM1lIIMnkJt9Pp3jnzJqZSeae3z3nf3TLZ80TAAAAAAAAaqYRAAAAAAAAKkfAAQAA
AAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAA
ANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1
CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIO
AAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAA
AAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAA
AKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDq
EXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQc
AAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAA
AAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAA
AFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADV
I+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4
AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAA
AAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAEA
AAC1I+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA
9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0C
DgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMA
AAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAA
AACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAAAACA
6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoE
HAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcA
AAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8ABAAAA
AABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA
1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUI
OAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4A
AAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4ADAAAA
AACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAA
qkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoR
cAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwA
AAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAA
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
rV+bnp56zfVLT3nzyhM177z5kei/q6695J5v39b7dX700L3KqduLGhuaXS5Xv143RWZW2rMv/Fr0
6i/PnGKt2d/9+tlV738i+u/yq5Z86747ermC8vZ9sOYfole33XRfbXW96I+p0yZ+8aarzp03I7hR
SR+UU1Z2+rRzCq5bsfxYSdnfn3l166Zd4rSYzNG3fPla5ZMZG2cOuyjaFO1bODk1UUlVZp877a5v
3Lz78wMvPP/Gvj2HBACMDvuOVNpsTpPJMGNKjk4reU4Od1cCjkumCgyl7MSo2lanLHeWfK23MUUF
p2D3jeA4+Ykh4ABGKAKOUys8UFRX05CSlhTWPnPW1OCAo+80Wu0PH7x70ZJ5fbny1LMnKadTXm3V
++u7DTiSUhKUfu8pb650U08v4MDQUD4t3/vhXXqDvverjR2f+5NHvvO73zy7euWnop9W3HjZDTdd
ER8f18frnzNzinJSwpSn//pSeWmlAICRzuuVt+w+vnj+RGU7f1za4aLqQLvV4alsastMiBIYKjlJ
xl2lIS11LKSCXjndXlkOXgKJNRGBkYmAo08OHy7pGnCcPf0s0X9mc8xPfvbd07stRqdrVlz69Xtv
7eOVlfjs/h/e1dpi2bzxc9Fn3//R1y6+dEFYY8WJ6t2fHzhRXlVT05CYGJeWnjJ5Sv6U0Lht7vwZ
BVPyf/HIE8o1BQCMdFt2tQccl15Y0BFwCP8gDgKOoZSbFL4mvUcWTW3uhCj2bNE9uzuswqjMKA5g
ROJroE8O7i86f8GcsMYx43ISkxM6xk2s+mC9ObZzCm58XOySpRd0vav7f/hfwelGeVllZUVNTXWd
0WBMSUuYPGWiMUpNM0hLio+/8drK4JZ582dmZqUHt2zasKOqurbbm9ssdiVO78vrFsxisYU96LJl
i0zmkH2dD1eut1ptvdzJ8WNl4rQcLSkLfnRTdNSyyy8KvoLNal+1cl3vd2K3tom+mTXn7I50o6G+
cdfOg6WlJ6oqa+PjY7Oy0rOy05SPk2/ySKh7v3PHvj2HLZY+LV74k0e/O++CWcEtjQ3Nf/7jPz9d
t7XrlZWY45vfuS14pkxcfOwjv7j/N//71Pq1WwUAjGg79pU5HG6jUXfReROe+Ps6+WSPqbjatmBS
ksBQiTZoE026RmtIGfg6m4eAAz1xhFcYJd0ARia+Bvpkz+7Cro2SJM2bP+ODdz8JnP3XP94MvnTy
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
/SHmsGZHS6MjALX3BxkN6u9aa2MAPl/GUL26swWkdUyoXqd+umvOB+DzFaLVDBkcXl1n9/8urlF3
8iHGuoamlkA0UYkcFKZ+jQek9r76haa+ZA4ifsNBRPjdtR9E1AMB6UY3BBwAgH6hHm+dTpcjED+L
1V+HQisCsugQnVb9tRGQRbcKyKK16o9T76ID8ttU3dVaWgKzp6k/K1sCtJM7XZ5ftQFZtEGv07k1
gdnTNBr1l3xg3mtvfbTmwH20FcUZkD443N60OlCfLw4i/sdBxJ8CeBAZwKg8DAAAAAAApEfAAQAA
AAAApEfAAQAAAAAApEfAAQAAAAAApEfAAQAAAAAApEfAAQAAAAAApEfAAQAAAAAApEfAAQAAAAAA
pEfAAQAAAAAApBciAADoD24Bv3IHbpu7PQvWiMBws6/hOhDAnTxgi3bz0fYvDiIYEDTzJ90mAADo
azqdxu0SLncAfjbotJ6fSU5XABat0ahL17Y4XSIQ9CFapSUwizbodQ7FKQIhgK86RKd1qQLx0ziA
O7lWo9FohdMZmM+Xus0D9XbrQ3RKS6B28gAu2vOF5g7ITs5BxO84iPhZAA8iAxgBBwAAAAAAkB59
cAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAA
AAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAA
AOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkR
cAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAA
AAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAA
AOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkR
cAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAA
AAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAA
AOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkR
cAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAA
AAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAA
AOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkR
cAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAA
AAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAA
AOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkR
cAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAA
AAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAA
AOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkR
cAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAA
AAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAA
AOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkR
cAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAA
AAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAA
AOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkR
cAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAA
AAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAPxSz2MAAAHoSURBVAAAAOkRcAAAAAAAAOkRcAAA
AAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAA
AOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkR
cAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAA
AAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAA
AOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkR
cAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAA
AAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAA
AOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkRcAAAAAAAAOkR
cAAAAAAAAOn9/wAAAP//wRNIWQAAAAZJREFUAwBm3IB/14X7AwAAAABJRU5ErkJggg==
```

## File: `reference/390x844-demo.png`
SHA-256: `a6731d3be28536c087966988de6e7c0a10630b8227c6ed8045a940685e5f69f5`

```base64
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
v51IHNu3s8I/Y4F76dkymbKdO3vZ1hV8WUFx/rXbsupmDXld/5hn52dY7UCrl5dlHj5XeqcNDwiM
n5cYU5u7+6rvq1teiuGiXsZ3O987QyxYvoRdkXu2XKZxFUbHZ7z4tEh/O+/L4vzyuxrMJ+al9JXJ
/tZnyz5aVFxN3WOAOH1FelowZbsRyuz3/pY/cd6ygLuocBT3O9i+YejX9DB0U22Sf+zbeUGDYc27
364gE3vGbtiSHompSpG9U3Bb1tyOT/QUhYlTnk2MFw5qCeqV2R/szyW3q/zi7Ve+QP/DjnrxvddC
LD82S3OPFuVfq9ewfWKe75VtcvvZo2fyyutVrRju6Rf/XHrXJr2o47Zv+8XeBTI7PeZ+cV55g4bw
W7ZlZVrPNtn9Hko3vombN83jlx/d9GmlHsPyPng/j/zW59m10bf+/rXM2J2eIV6xbkMyHyddBOey
jpdLlTqC6SKISFy2IiGSy+zObe7h3NzyBoLtEzk7MS1gkBIxKq5czr1aKa1Uqlo72J4+oqjEZahO
msXS8lCSMwLq88iHwox8ZVV65T8dqkLIX7HpoCp+RTxxsai0SqNnckSz51tX+365le09WBPzm3Ur
w1wtORzgTkey+pGdd7JpLHvOvfhr8r6wid11YIDqN4Kb1NvHMHxJzvrbZcUSmbSxne3l7c/t2/Nv
r684912t/EZV/YTglNQZoayG4sLvpJgo/qmJZAVQSfd/8PmFFu+k55MXzJyM1Vee+7ekJSAiRsDC
8U7Zxes17NDZZMr7ki++LW3qaMc8ZyYIuQyjqqQo9zY7NT0maIK1S97Z1cNfPMVZfqMeT1j46tJZ
yTODg/jMlhslF6S10nrXmRkZry6dOTOEP4mhvV5QqfGemvRM9MypEzpb6grPXVf5PjXTj3xUhKLs
411flBqFqc8np4S6ygv+nXtD0457xyeTrpNO7b1L+VW3qm/f0vLiU2Jj+O2Sb68UVt+vKb5e7xWZ
NidskrH2Ul6FNjgqypusQ/rqwp07vi7t9E5aRN4jUXv969MyfPpToaiGdWq/L/zu+9t1CvfwjJ8v
WbZgquvt4uz8BkFshD+bOcHbl9tyW6KZnL46/aVnopPiQoO8jdLDmX85rw+aM2dJ2syk2BB/vE3P
9Q4a3OGCu/oEeOhvVir4sb9Y/eO0OTOSooSCCZiKLJa6728oOoNnpM4RTWipLMy/pQmOiPGmzqap
yfzg0JfVLNGclOdTp/po7174+mqNp3imkM3AOltulhTWus+0LpC7NVph8rq16c/PCRHy3V0ZAz+U
2TOSZoq4LdU17ZOT5gQLvH0F7MbSm8bwpS/8bEFs8uyIiBC/cL9OWU/6mBj0yFw7FQVHt/1N0uL1
1PNLEmdPdWm8evHLqwZxbAjflZTd3P89mH2bFZma8vzsye1VRTn5co2BFTT7aVu+JEP9jauSdu/Z
yTOTogJcW5sll65cb/ObHTGJrJOWhyKv6QjOWIuyFCX2Y7ffvOZQFTJX+5pqfVDagnUr5iUF6C59
WVDaGWyp9n1zW5yTX2OVW+MgdzqS1Q95Xcg6cK+mGQnwC7/ImCkibn39xXVVIKoDbFvVz/XRdzsc
t5JwXtKKpRriWPbVor1Xiw5M9BFHzUhJjogRWhsvGHf2Sxsp6waLDuTq9x0oq5Av8Bez22QFBaX6
Kcs2LTe/VOOjQwR/+VvO6bK0iCQh21ccwCytrNMQ/my9UqLEhOF+mtq7Mk2CkK+VVSoxfqKoX23D
uXxxsB8XZ2C+/uIwcx/BvNuyS+SL6RnRPDIz5D9909Yu7TooIik5VvyXv2VfrFHFRfGRJ7igSEqI
Vr69NMWcqwjfA+9lFfbZ6Jof9epr80TkLYkF+n3bL5Trl67bkEptGx4ZNZkPAAAQAElEQVTNJ7Ye
kVyt00eEsAlV8RdFMnbYq2+/FM8336M/+70jeV/fTlobYemhTwxZsjQpho8+uactTSx9r6CwUh3P
57EFviJPVxx3F4WFiM1JCaW8VsuNWLzypa5jI0KwoWHyA/wFExk4208cEci3fGkuFveYFSvXRJMP
KymCT7yXJblYp4lAVzPKL54rVHKT3li5JoJ6lHFi0f59e78slkWni22+KgVPr1waRRWIux0PRau/
yMTMG5qz+SJfdzZTKwgIjAzrMveCfdi90iOJlOZ8ISNC07b+JoEyZyLiQ7nb3ivKKYtFBpS+sjiv
1jV+7cpXqXtBFYnMbRk2AK7iBUvFXf+IT3w66fTfthdcly4Iiel2mjD9l6yeF09VAC7WRu5R7kAV
6iqS1PnLEv3JzMbNW1Zxe7el2iO3ce/cxoWIPv5bT241twe5U0uaEax+qA68mJ5G9kWwmAXzkyoy
i811oH/1GwuGNTbBDUz/zRvx1dLSK5XFFbclF/LQn2Duso0/C+m6Ea4ooqtPhLsLg/l4pQp19zBc
K61UYfxkcbeysPmRYfzss5VSVYJQgMqCj52WyTRPc5vvygl+UvIM6eECaW1bEq6S1hq5Uf58+0Xb
zT8mmGf1b6Oqsiz3dImkugH1Siz4NqNc8XG1rEqNBcT35IrrGxPGKSzvdT5BeJjQcktMroCHM10j
Q7vc+bi7YCJWrNHqCYytqSutbudGx/Y4btm+8eG8wjKZXBNBmcEM3HeKsKukcDafzzbKlVoCszU4
gEovwF1z8dzef2hTEsXojh72reXmGxncpSBsvtjXpVilRtnmYmrJNSXhm5DS/SvmLpoZyL5WU6ps
EwfbqCeC0DDBaFr1muoK6X0X8VKxoOuecUFIfEBBbnmdJtldVVmjwf1jArpyi/NEUf7sMtVAZyMU
t/O+LiosVyrut1u+YjJVeiPW1Q3EA8LEfV549lchSzlwhQHdNZTJRXm7piarPbtNYc5tT9mi3Pp2
53bQO+Wba8rIVD/zudzQu7/rTcB2F05k5pvrAD0cscMeLmXygyPS0B9GdZL3Z2ZfLChODkwTUidk
MrlWlRUnb9VI2hxEm6a1A/d0tx64wfnIONRqWpEjwZUf7M8nyiW1WoGyTsMNFAcH4r7n8sqVGjbS
KVckWPY3AZztbl3E+urLu1H/Jyw2/vlYgSePi7dJT+fm3jfnyqghkOvE1SpXrly33s4anMHmWn2D
o5uyTs9E90jo2wjSidaGnq7mYtavLvbOkBtPT3TnzRW3LgHyKDIntqqEe+SKlRsCzmV/kbf3Qh7u
OSU+OTYtOUI4XC1Al2ZbXxj9GXseDaYs2vZGUe8jOHq9zRMx2PzRterJksTaJZ/uXvVp7ysHtaGx
FD2qMGzXXhUJlepA1VlTk/XJ0UIsJGl2cloAj89masrPZRYYiR5DmIFzez0UzKEqZKZPtSf/00b9
2pVb65Nz3XGmyo47NX8a4erXq/p01wF6MBIzOLi+kdG+OVVq+X3jECfEmVw3hv4+Kedd7c+oVyAD
AUkAeSAbmQ/s72Tlt6VKNTtgioDLw4J5+gqZhF2nwn3Thz+6j3yH1+W4aM2K9CSzIUyoVaeNPbnC
Lc+yqwqi9tmGDQucaifciLSVqb1H39GrbHjGMM6LTH0J/elVNaVXr+edPr5bydy8eqQta9yV74b6
TRFrls7obYqitz052oA9clCjZWMughcXpwf31j43Ph9natA7g2izbkhIp4gBsqmvvV6qdI15I32l
uU+Keqm1/VMN3hYGrUJDwGSj6k3qjlVuNdru3A56p5hDjHz1e+QMZ14SQTB7v0/aFNVqgomsx6HO
hvNQ7wy7UiFRJAjN9hQamKtoxrixQrP9jNQtgFlcVpxPYMJkVKZMAXL7FpTnXW3DfJOF3OELKM5G
eWZ2v1gI1e3i2g6zh4C0+UN52EXUeYwSmIeNNMrSSh02PLiB8WEuUmUz7ptgQzaGeBkxqYFL268s
Nj8wKdWdKC/PqlVphjaz0c0yyVY6gPXVF5wnRqP1x1QKtm9S8KhP7CItGvQ2sr5P6rWvsWq1XNST
8ixHHXZBamD/likI8+cW1CGDOoZrVhmtvEKpH/B6TJxJFojln6jWXVMRRj7mWJ4HrkJD4CoIC+QW
3C6t1sZHm3OrlpWh3FryM/idOma/DF79hmCw6vfIcLyR62uyPsiVeYbER4mEyHQn2uTXirKv6rgz
58cLhjybq/jZ5MjyL3IOnWE/Fy7A2+RXz+UrOTGr4kUWSXcXRvDxinoVc4rZJmL7ioR4SWkzJogK
dPSNYQXqZgby9WW5F2vEqf5EbXn24TPSVqyrPrmKkhPFV7/IPngOfz6M8nafQ1fEJmLDAefFPzev
8INTO7cq42fPIL0/hEpytVLOjn99aNMGmSR89v2awovl7GB3HCm4rzZ3/xk5Nyw+yhf1WjXVJblV
Hdy5vlRRoI7DyexK3pLV8yP7nxdZPb6uxNXr+Vd4MXwmPtFXJBji0sLZ89OuZOa+t082NzY+DF1C
Ky+vLFXyMl6bLx5pnxE+0YePl0gvlpVivmyU1WB0OR56jUsqSgrDUMVgsn19hdyQjBfF2z49vkVZ
kTQ7XIxup/lu6ZUaYvbiVxP5qEjSgsuzD57kr56fFIDJz+YeuKjBBlAIVItE3LLS0+UpAVF8vbL4
+Mm8Ox0O1v3Bq9AQkLkNQIec5BPx6GFpyouzy3U9Bw96p5hDjGz1C+ahgaa8w2dK8dg1KyIeogE6
gOOSxPZPeS4eu1qZf7Sk28nHD39mzVK7cowLol7f5Jp9+Fz2/hLzvKS0X1nmJZnzQz54rF4hEFkG
19jIbmKUVriKIngP0y7YYcmvrjBmfXn0V8eRd5Mjnjd/mW9Bdm1Prl59A8s8fC7zo2ICYwhmJqfP
LMmpdmUP6xngwqc3bHLPOV5QWHCq+GvyQYsixEmz7ZpFzY2et+bFM9lnT+6830FODNmUKPR1lVZd
z75ynpwLExAYs+Ln6bOpoUysTVVdI6sOHMA0cI18fvGy1nN5R7PyWnvNSxoQtn/Gb34pOHYmt6wg
80IHcq/wQ8Xxs8NHw4eNCnzliuasL4v2fqQjMJ/0Tb/MCPZNX5WuOVqU/VGJvmteEj9u8Va2X+YX
xYXHKvNQN2eiT2TUjDSzj5/tm752JXY4N/ejT7LRv4JmLFnqmntMaft6XPGy1fOzjiFP2Sn0fPlR
CStfVGZ94VjffPAqNNTBvumvUbn9NCuXym16qij3rJbvZm6AzEHu1FGbZSSr35b0SEIrr74r8wx/
ZKaTk7LkFAb0QV+X/UFm/sT0rb+JcvAl9QjR1xzYekQWtdw8lRQYV5DzEndXBL66aXEMvV08RPW5
bX8pF6z+5avR7tgjARYoUhDq0oJyjaevgM3ECK3sYkFerXv8GyH01SNy8p1Mjoekp/qDHo0HjPIr
lyUEn/R1kAuSS3IuaAXPxorp7nI2qmrr9AHx6RGPSI8wsJIsIEk6duzAuXpzJwiNtSc912u5CQA8
HEZFUe7eo9flZl+Hm2fk7OSeFS2AFSBJAADQCAjhBgAAjQBJAgCARoAkAQBAI0CSAACgESBJAADQ
CJAkAABoBEgSAAA0AiQJAAAaAZIEAACNGAtJ0iuLzxYWVmt7viGU2Vv/9KuPy1XYKKAp3/n6n7ac
Vprj+8mOffzKhmOlGuwhGJGTDBdClff//vSrP3+nou6HUEjzTn8nUfXEEiMU321//U/bzqoewdJt
ffnJN179KLOyrX/GBj6m/9O378CHx74LPUwBDnFsr6roKFrp2ZPbNu9Y9crWVajuKWoyN//p7YO3
qSVQvSvkQ11l7BmLZbdjuomgw1sk0g3clR8QKMLd8YH2aKRHxgak/9O388BHlkNaQsjLs45d10c8
s+ZFXz6XJ+QaNQH+mnG8i+qAPGmRABzfIpF2uMf8bHkMRkOGnbFHdke0LbqhIe43aDBuTOrTSV17
uqSsXZmCPYYMT5KMmsrLmUeLJbU6AnPhh0ZkrJgXL7DeOtF6l751G+J6tnkgLdutp/puIji767Tl
l3NOF5dWaTHfkK4NFy0/DbbFYB8IteSL3MwCmYrgiqJj05N7bUVpvUUihrXJrxTlfF0uqdUQbhxh
cEh8cmJaNB/vvgvfu3lXa6gNIEUpSxcvibBl1mlq8k+XFFfVyFBpMDmC4JCUl+alUXtRmDcF1C/4
5eYF3dvwtsmOZW4vcF22aXlKryCcRvnpv207y1uzaWk8GRJFXfiXfQcqmPG/WkfFqaE2azyGkUfx
1Xl/3peDz9/6m6fxa333aEzf9MslbuZC0MoKinPPlkuUGD88atmKeTG2zahB91y0cbMD7+aIukVd
GSOD+elt7IgZg5fbfPr5Vgc+zB6NRPW5Lb33H0Vdy00f18X/5pfLUEu2I4c9e3YOWIB2lBihlp4t
yi2QSpVGfmhUxooBA64OvAekNdri/fv2XiUjL+d/8H6+1Q/c2cveWx3ymMWrGI4kacrPbf+oWBM0
Y8kqEbe1vvBs8d4PtMSml5Isz6xDX1GQo3962RuvidlGPbtXpBWcL165uvnAwWJ93MKVs1HFYLJ9
eTimIo8qP7O71jcmNXlZXEPx6eLs/Rjf0j6pjfcOyzDLFe8Wnj6/8wPdxrfn2wo30yY9dnTnObVw
9jNrwt31lRVZ++tQ1RHauhHVlZPbP63hz05c9iyfz2USKpWiZ6cQdBfns/XxK99YHMlWFx8/lvnx
Eew3KzPC+tYYQq+WNRsFM5OTnnUlamXFV8uz/qLFN5FbwuECcUpYwYGL12XJvpZYsfq6/KsN7LAX
Y/rWUTKcJlcvlSi18Xx3TKOS1LZjWLusUqWPdmcj6UR+Nn58n23suBHz1rzYtve4Srw0PS3AFcdQ
x4RJliXRITt97IBvSMqz6THKijz0gA5yu/YI64NR01yvYfunLY3nIm9FWUXxueO7MdfNP7VV0fXK
3I8zs2t5MakL4wMw2dWCvQVqjdFmJB2t5OiR3VeYManzXg3moW6yXqnUG42oQGw9fXW/TDUXHr+e
9OLirWv5+sqCvQdP7mXzNr5ERYbqm4eivQWqAfIwOLZzaPlxsAIcqsSoYzMDkMClJ7XeRa+rvR8Z
cVuh2sg9IP98XsadkvJSothNW1pQlPXnI8Sm5el9tzJ2j3xu6esB5w4cV4ksDxrVOmXe4Tw59hgy
jA24VcWny1QBiRt/Y97oLiI+3Gfne1/knq6L+VlXeMNeu/T1htzWrd8mgpadYfwz3liaRB0VE8Dc
9ufvzBsuDr7xHt43d9LciyrBvOWWjS3jIiIFR7YcvWvrTtpU1UrCMyJjaZJll+Gw3qFgmVMyLHfh
nrJisbz2SP5paUpwVJ9L4oKoNa9FWf4RF5GSKtq9NbewQpUkQHfnLk4Wcz8uz69MFFNB+TTl1yUa
buSKwP5ayvadIiJ3Z1HrI9wxpUxOeEaGGmXVdSoiUKhXSmrbuOHUNnbWTktbKB8yUQAAEABJREFU
ezRaytI38fXfJFB7K4lF3CPbjlWUKp5OF/Z/3HbsudiFxv7dHAntQDtiDvj0ezPMPRrtZ+Acmhm4
AO0oMf7TXdtAmutqQe7V+MhU314Vx649IC2wBf7iZh5u/aD1WCmbocAeQxyXJE1daW07d7ao25DG
+YHxAYzMKplCj3yH1Df9d+kbGgY6qtsKYHv6CdmXzRsu6gfdeK9P4Ed9rUze6hrZvbElsj5CwwTM
OltXRDaFL36uLHM/My15RnyEb589P/AAkdUWmL4xoe75ZTK5Porft61qZUWUlV6r0Xe9Zbm1WrO1
xQ2eES8oy794WxURxcfUpRdv6/lRVts3WkFGGWeWVtdpCF8C/ZcfkjG7TXH8rkyVwG+ltrGLcGAb
O35YYNcDYqLb5GLligG2tBpyz8UuuvZHtGc3x4fdEXOYezQ6wFA5HKQAhywxvtWmmzg/JFJQkF+u
1CT79qqr9uwB+UTisCSRO9gR5EZ3PY8QZ7LZTKy5e3c2G7v02UPvDRfNu+UZiSE33sP7ZY/p2muH
P2pnK5sx8/mJL21mF2Qdv5z1SXGWm2fkzNiU1KgYs1MM3QXbemiGukeiTd/3lY46lSd3HlYKZkek
J/rwJ6JOlir/cJ6M6Np5hu2blOyff+x6qSoihSgvrDQKX5phe2NInNydBftCJlOFEJVqdkCyKKxN
iJ2R1KpF9x3cxo7cidDqyeJMnNrmzEbKofdc7LlTR3ZzfLgdMYe7R6MjDJrDQQpwyBKjjrVuHehM
5n0frbFnD8gnE4cliRKODo2qrUcNiDaNxoj13n4TGzkc2niv/wZhlr3MbMMURM/bED0PeTol167n
f31ub5Vm46b5lK3XQei1hPUWmPo+92g+u1pypYYImrdmRZenRmPM73OJ8FjxFycLL9bwietyPHBZ
+EA7uaC3MbnZb2nFbUyJCWfzuVyj2NeYV1Ej0agw38SH2cZuIOzbc9GSPbYjuzmOzo6YQ+zRiDE5
eO9dMAli4F3JBsjh4LI5dIkRHfrerQO5MjHPvjsDPwZ7QI4Sjk+VRP4LPqaqqJB31QtkxxbXdrAD
/OztV1ANm9BjdkJtvGdU1BoFwYHiMKs/oY3xL3aASIhrZdWqrtMbNdUyhbEDG+qmIhOT06P4hAZ5
uC3fIV91zxREvRKNA7KDRf3e8+h9SG7I150TVWWF7H7vJPyQlAh3eUFuVkEzOyI2ZuDd7shN67g6
aUGJVM+PRL0V1DMK5mnKi/Mr28mtyW0pmY09Gh3C9p6LNpO6krs5Iu2u7Z7lOOhujl1QO2ImpgQw
NNSOmI4+/X55COQSqMvTnQfzHo1dd8N157ONqmZtV3kgd6Gqx2ltZw4Hx44SU1VVdrcOvbJSomII
+7kFzHtA6sk9IHvX6mD+UJuGPuYMYx8335RnZxR/WnLgsOey2chjpy794pwMFy17NsRece+/ieDg
Wjboxnt9Xz58cfrs4p3Hjx1gv7QsiqevLDpwtHKA+q8t/cex3Pv8+JlhAnK4TZZ3sQH3De/JjLEu
9+AZ9vPh1GaTZ/JV/PQV4n7XcxdF84ljJbmV4mVhmKK8OPNwRb8dDl1FyRGCi0UKjJsyO3CwUuIi
JXIpLmvGAmaY3WqCCH/u1yUqjBMfZlvw++/R6NAr1qE9Fx3YzVFflz3QjpiOPv3+eRhsj8bApAj3
3afP5Pii0XRMfrUg62yDwznEHrrEVGVZRz2XzOTjyId9/LKCG/H6TN++J36oPSAdQHPt2KZPpKJV
r21I5GHjgWH0BZj8uPTNXM/Mo+Z9AV34oVGvbuqal2QP7H6bCM4e8ooDbzHYF1fxS8tfx09mHvv7
24dRyilpLz3DPlagt3ladIZzNXlHy1T3yQkm4pnPb1xAeRPIVyWDHZ68xFeW/dFnGqoipr+2eElY
/3tkCpMXr1Gdydn/4SutqC/pl/TSQsHZM5K+dxwW6VukwCOG2tvaXRTGx8vquUEWm4hsABNLVIRv
ZIDtce7+ezRa5iXZiUN7Ltq/myPyiw20I6bDT79fHgbbo9E95sWXlhG5ufs/yUXu5tD4JT8Ny/mn
yqEcEg9ZYjhDNHueuLlo90caanvOqFdXzLe5WdvD7AHpKOPIPQU7lNjCPFXSc/HW1yJGZCs3vbxw
+3sF+EvrNqbyn2yrfMQZN3s0AnYCW0uOLoRKKVMqi78okpPWO+jRwzNO92gE7AUkaVQxyguObf+6
mRsQvmztPHiNjwg40Vx89Hx29x6N8xYvex62/H18gI4bAAA0AkK4AQBAI0CSAACgESBJAADQCJAk
AABoBEgSAAA0AiQJAAAaAZIEAACNAEkCAIBGgCQBAEAjQJIAAKARIEkAANAIkCQAAGgESBIAADQC
JAkAABoBkgQAAI0ASQIAgEaAJAEAQCNAkgAAoBEgSQAA0AiHtwOQKYa5USkAAE8gIoFjezUMZ4eS
qNhIDAAAYCjKSiSOHgIdNwAAaARIEgAANAIkCQAAGgGSBAAAjQBJAgCARoAkAQBAI0CSAACgESBJ
AADQCJAkAABoBEgSAAA0AiQJAAAaAZIEAACNAEkCAIBGgCQBAEAjQJIAAKARw4mX5BgGddWlwjMX
Sm9J5fVqjBckChVHJi5MSQrmdKVoyt+2Zc9lPYYJX9i5eYWY1f8cOunnmzbk1mMYO+HV3ZsTPLCH
o+XmmbOS+haMF5Y0P3kyBxseQ2cbAABHGV1J0knP79mReaWx5xv1HekV9Hc65/N5K3+3fo7/WDRk
Q4Mk95BZ4IRJw5ckAABGntGUpJYbf+/WI47oRxkp0d5YY0ne5+fkBEbUnzuwy0OwdXWIPYrACU55
871IHYaxPIQPayKNGF5Rqzb8cTGBlM07GEwkABgZRlGSWm4UWvQIF6/evmGRud0mx0R4bN/0Lzn6
WHOhsCojJNq9+wjCUFe871BuoUShx9h+Celr1y+KoBRIV52/a1Pfjpuu9vLR/blFlXI10ioOPzAy
ZcXatGifbnUwNJbkHz6SX1GtUBNINkQRsfFpy+PxI9v+cFplTqG/vPfV9L3og9eCjTvXT7MWR0Pt
+Xd/nVlBYHjkyg+2PmO25louffL2u8VqDPNbvPG9tfyyQzv7dtwM6vJTWYdPSmsaNehQnr8oLmPZ
itQpHOqEW36deYvovgV14bZNu9DhvPjf7flVvAfWePaD13dJ0FFRb763OdULA4AnktFzb+tqSqTm
nQPYsSmJPXYEJ3BhWri59TdKr9XprA5R5O06kCcx7zegr7+c/YfNn5drbZ+9peTIpv/cm1tK6hHO
wTGdquZy9rtv7c2vNZivfidn54YtWUWVpB6Rp2uUXTmdf62BwOyD5ROZEkmGMSekxWUN5nOqKy5I
1eQHYVyqyIZxZ7h3ZseWP3xafIvSIxwj1HXSvF1btuy/Sdl3ogh/KifV0hp0U1pFRTV1o2p5RYOO
7NHekJOZw4XhwVwMAJ5URk+S9OoWS/v39hdYN2AWh+/n0ZVG10sjCP/49Ts/2LtzTSLVerE7eScu
Nxn6n1t7+8T+PGQ0YZzI1Ts/+efnBw68lx6Io3Zduu/jwjoDZqgu3HfILIjcqFWvf3D4kwN/3fzm
KynhHG7E+p3/tzPdjzoNMlj25mYey838a28TicqlV1SqWZNkhSUqMg8N0qISDfpfPDLpR7Z8YI0X
sg5fJhP4LXh974kD/zzx3vq5pLjUnDxwuESHufPDxXwqnexOo8HQKKuyuNhUVdUag1ZVUUkei/mI
IryhGwg8uYymL8nhlsWOW5aRIkZ9Fq8Vy0qvvV+qx4iqSzJdqlefM+mqC6/UUZ8M8rw92/PRB0Lf
SIkbUS2p0SURJYW3qH/y5q1ZnzGdFECPkKSAEMwRPKYnxXkXf9NI1FyQ1C/kc6TF5aRJh4enxtgQ
DUPTtbMWq7ClJGfHWzlkZlrMX6gqbigMsSGBsSL2aZUeQ/aRKg6TIkn1ihQREll9ibxRrK9qoDIc
FunljgHAE8voSRLbywMZGWSbbGxU6LApPT4enQoNwFNwvck0mq5fuF4+li2fOB58DnUwodPrDH3F
zYC+NH8iNPV3NL1/06i1el6DWQtwLzF/+ANqHqKUWYJvTiqIysJr1WIPs+JwUIfOy5bY6pu0FotP
3yiv6f2brkVPkE76yCC8uIIgakpkt3DUTeOHpybpa2VXqqW3pJp68mh2YKyANv57ABgDRk+SOH6x
It5pFXK+6C/lF1XHWNzbyMd0Kq/CrCj+oqhe9oamCUmJmNQQXYvKnATnsDn9BICFvqQEi52wZufm
Od59fzfcsUgb0SRV6RZOHm5HiBM0N8bvJHKry785mceWkIrES0gK97GZmO3ljrqOSFcE6Ts3/0Js
Swk9hFHBWEUlpr5RmI+EmBMZESY2BOBXJJL8swR5dlwYDY4k4MlmFGdve0Smp4fh5CdCenDj9v/N
/raw4NvjH27fQg23oTYcvjgttFcnRX8lKztf2tQo/fZwVill5+Chs2w4kjkBkaE86oDLOYfP3qXE
y9BSfSM/+9Md+0taMJZ3mNg8ZKU+d2BPdsmdFoNBe6/41Plis/Obw+dR+dI3yNXawW6BExz/I+oW
6i+Ye4L8uFSxbSuGxQ2NFVKfFPmHcq+1UBfSNlVdOrNvxydfVVN5ZPFDxQIqW9IKJNX+kYE+3KAw
Admz63IkhXqAIwl4ohlNX5L7lPnrM8o2ZpE2kU72zSHZN1Y/8hKWrU3ta7/gdcV7NhT3/Dso7YUE
spfUd5zMI/LltUk17xfWY6qiXVuK9nPZBo2eSsSOEROkGyh93WLZjpMyAtOUHdpddsh8GLJf4uMx
FstDGOiDVSBv1J3cTUtzSR/W7957J5ln4xZYAjS49nml1JIB//iU4IE6gqygBcuWl+w8ItHrJbnv
rshj83C9Wm+57mJzGo5fpIh3UkEN22FeYqE3i4NNF/L+Jbd8Eyn2A0cS8GQzumvcOMHzf/+/G5bP
FXnhPV+yvcU/em3jB+/0n7otSHlzTVqYuc/F9kvI+OO2lyMsTbSPKLH8k19576+vpycIvcgZAKQe
sf1FcQsyfrFcTEkLL3rtxt1blyWGCXhdl2aHiUM9qH+4hyx9c2VikD1blbP8Y5PCu1QoMDU+cBDJ
cA95cft7f3wtaao/F0f+dqRHODcwJj79tYw0f8spPILFgZaP7KBIciCSg2ylnm+EMJUceMJxUpac
cugAmUIfFRuJPVIMd07t3PQxaap4Ld64c+00aLcAMC4oK5GIBPa8+3sY/WW3D0nLjX2b9+bdMXuW
hElzwY4AgMcZ2kuSQVNfRw11BcWkr165SAyKBACPM7SXJJ85W3PmYAAAPBlACDcAAGgESBIAADQC
JAkAABoBkgQAAI0ASQIAgEaAJAEAQCNAkgAAoBEgSQAA0AiQJAAAaARIEgAANGLkF5SUlUgw4HHH
ZjSIl9JXYgCGHcvNxIDhMipr3B559BLgkTLIW+fQp1uwJ5tVr2zFgIcAOm4AANAIkAomYOMAABAA
SURBVCQAAGgESBIAADQCJAkAABoBkgQAAI0ASQIAgEaAJAEAQCNAkgAAoBEgSQAA0AiQJAAAaARI
EgAANAIkCQAAGgGSBAAAjaD9brc9NOVv3rKnVN/rO1y8ft+mFB9snNJy43x+NTduYaw/C3t0tFze
tu6AOmPzexlTHuVlh4tRfjZzy9H67n/jbhwu31ecnLhkdiAfx0YKQlGefbyouLxBY8SEL/5izcSC
7UfblmxamSZgYnpl8cXbRHBUUrA7BowyYyZJWl3rt9+V19Yr3dhsvV4/JWByUmy4O9t1iMM4kcvf
TAvldNVEFtfPAxu36Jou531eIPRLfrSSNKa0PtBVFBYr79x1dZ/Qpn3gGxwcMWemK4c9+FE4evBL
01MCkDq0qZobpFe+Kzz8Wem1ZzasTRKxsZFAK/nyTF4lL+WlF2MC3Lm+fHYtXxRstEieXpn/RYF+
QUh8sPvIaSBgm7GRpMoa5Vf/Lli8ePGsOSmTJ0++d+9eU1PTXw/nLH42ZapwUJuHww0ST48YxzL0
RHNPVleUfWzer96e+VOhtyi0UVbVXHv3i90fzPmPlwWBkwc91FUQHBgZbH5jRaSkxqccO7rz6/N7
j/I3rxZzsYeGaFOp2tjBM9KTIywyxJ2/IQIDHj1jIElVNUpJVc3mzZu7v5lMMWPGjM8++wz9cwhV
6oPh7uG3tp3xWLIiWJZ7VlKvxqN+t3XzLOzaqby8y5IqqUJN4Dx/UVzGshWpUzhdB+mqv923J/tK
pR4PEictSY+rztxRIHxzz6/iPbCWgo9e36VI2bwyqCTvqwJJPSaMXpK+enEkJs0/mpV/RarAfCJf
eG3Ni9N5mNXZDu/PLZQq9OhaQTEvrF+5SMyxylvGL4KlJ8i8EWz/mBdeW0kdq7u2Z8u7p1UYpnh/
RTGZ2Dvl9/+7Khq7V3w658Qpya1GPc4ThE6PSctITwrm2LpzXdWprH3ZpTWNeozDn5qQvm7tM0FU
x8JQe/7dDVmGBSuTGvNPXJKhy3rFJK1enxHv09cYayz4aNMuRdzWzeumd13CcO+rLVsOa9O2bn85
dES7Kfeq6+6U31r/+dcPVI3y66XVVy9N8PKZEhX76+wzx//wNoY5CQIFdp/MXbxgflrF33OvlUie
C0niMzVXjm46qIr/aSxRVFx6R6P3Tfz1fNVnR1Qxv/nlyrAu05tQ5f1lX3Zrwsa351nbVoS8cNu2
83Ly46m3f3Wq5wem37ItK1Owsu1bT8mMGHZ8/yvH0bcM8Yp1G5L5YC6NEo9akrT6ti//XWCtR9b8
/Oc//+Mf//irn7/IcXPBHIDQl+Z8rktZve29cA6h43Axg6K+UoUHJ728gM9qkV27XJq3a6cO3/xW
shdGtthvP9x8oIwVmf5KUqi76sqpvR9WawiO0Op8irwPDwROT0lbHdOEhOnQ3sbqGKxa5Zea/otU
zbWc3CM7srw//FUSpZw66VfbNmbf8hCnrUoPd9dcOZV7cONOw4cbXrToCJm3E6z05dtWhnIU+Xv2
HtmR6f3hG0k+nNDFa1a37D0oEbzwWnqUB46x+EHu6msf7nz/Ah63OONNMZ/DwnS1cp2BsHXLuqrs
nVsOyb0T0tauEmLVxbknM7c0Elu3zg8yy46BuHU6h5Wa8c4+Ma+l9PCOrF27+B9snd+nh+g9PSXK
Y/eV09KXp8eaTU9ddWG+FAtdmxQ4onrUpmst+vz4+s9Pf3/+69M7/2Q0tJu/Z7q4LHx7y4t//GD3
Sz9e8tZ6Fze7e7Bs3/iZPrnHlVJlWxKfyquxufBYSeTzize/xsf0Rj5bFck9WlpQsyTMYkbpa68X
VmOin84Q9u7r4YKINW+45x39ohiPXfliOCU2RtWVc5kXqV/54pWrmw8cLNbHLVw5G/3IZPvyQI9G
j0ctSch/hPprgyRAvxaVfp+WGG3758bCd1cUdv/La8HGnWup+oWLXn4zIymArNBU05qy6J03ulIl
pCxMCd+y7fBZaWOylzdqzKdzK4jItdtfn0+lT4oV/u9bO78x9LoOb9bKzespy2GukF275cgFxQs7
N66gbJ/EYKz+rdwiaVOSjxeyKQqP5N7ixLy5/dUkygZJShBxNuzMzZakvJNg6V/yIl9euyie1C/e
orXpVzbk5EvIYzkBwlAfNi7lTp3e1RU13L1TreHFrlm7uuvY2Ok2iwFrkJzIkfHmbfjjW9PJlMkJ
ceJP3n4390RJ/FuzLOYbHpa+dlUCqUE+z6xYJbm2q/hKXYp/cO827yGaP1dQdDq/rCEyhcy/rups
cQ0n8s3YySPr3SovvDLvVxta72vO/GV7tx4hjO3t/97zZ1Hc7NTX3i4vvBD74yS7T8lke/LYmFqD
3NFdcGfOX5MaSFYIUoRcU2byiwtKJCrSjEKqKCsql7NDXg3vZ+DgPGGYv9CNUcr2E0cE8qnvVKpi
/Gob9au7MBg9Jwbm6y8O8wUxGm0etSTV1ilmJf1okAReXl4F+eexgSSpt3ub5SPkYKjvg+HBMeG9
eiWGxhuFJ7Lzr1XKm3Rd3/kr1FrMm6WquqHCgtN60nsI4yK535RYX4YbPktk6cmwuN4+bEwnivLv
+oLD57GIxkY9EjFkgqHeHy8hJbr7bO7CxFh+/iVJTUuCB3kEjgeIA7ucXyx3gTeHqKnVGDAvG22e
xQ0K5qrPZe/ao0lLjYkTew2kCy3VpVVqlElht1fNQxwTyimuuCTXzbK8w72DRd5dx3N8+B6YrL4F
GVx9TskJTE0JPZ115pIicckUVos0/5LKK3ZZ+EgPYjbI7sx8Wdh057ahVd/np1aNWnlL6hkwpfj/
bmMOSBLWTx044mhfKwPIVTg7VlRwJr9MFZ/qi2tqCss0/Ij5Yj4G0JlHLUluHA5yGw2SwM/Pz9Vt
4EGU/u5tg4ps9h5sllVb00nzdmzJ1kWmJC1L8fNBCqKvyM480UKQlpCBUBMYzmFzetKzPdz7mPJs
D2vvDQtH6XuSs9AXGKEl+1MGnV5nwNTndv78XJ988tH3GHUS8lirvOHkUUR/baDgRa/f+Pvg7MNZ
WbtOZ+He4sSFKYsWJAT160MROiSIbB4Ht84zm0PlB52FyjPbw7rNkp8JW31AVkBkWiR7DzKOUgW8
kvxrOkFKqnjExw9cJ05E/uxrXx6z+atGqYicv8jFfQLmAEbNffQMmFxuVx1murLZveozLghJCSs4
cLFCPpvPLS+R6D2TZgeOgC8cGE0etSS16nRofG0QVaqvr2/r9yK1A+vmZ6i/VFjDily/fpVlypKh
qTG7qzWycGRFEJSUeFhUQd+iHcYVqZNR0saLXbZ2sbCXC3rYsxNYXtFLfoX+dA03r1wo/Cp7745a
/L23YvucjJJITZPOSmJ0erWOzI/jPQuv8IUxvG3FZ0rEfqekRPCSFDEHG2na7t9H42uewkCbv3J9
BQ23pO3aB5j9EGrpNSXhFij27Zk40u/eeeJkMffj8vzyKYKCGiIgOSl4qFkmwFjzqGdvBwr90Hj/
IAnQr1MCBh8PHhrcHUd0GzaGBklRdbck8UOn87Hq0oqGLu9Ri/yKRIMNDw9xUiRbV6dgBUyLmG71
J57sMbQzhswkals23dccn2kpi9PTgnF1tUJt6Perv9gL11ddkLV0fdMoKa7S4X7IKY45fhNhSUn+
mqL9mScqsdDUGL9RmCTlGyL6oU7uFRTCYvfNoNtEru9UcXPtXZ+QELvPp5Wezc2p6uBHx0byB3ut
coNnxAu0xUdzc+9gokSxYHiuINwVKT0xzNcW4BiP2kqaHRv+13+cQOP9AyXIyclZv+on2EPB8g4T
e+sKT5y9GbFYZKguPrwnq0Jn8Xuj5hy6ID284MDhXdms5TFemL7qVPaVRnNvZxiX8kpcnpG/MfPd
9fLE1KQ4MR83KMoulN7hpL3Tz7TpfzAvWMBRS/PPXuaEcXE04uavObEj645HTNIsoRcHU1fmn5AQ
vAVC734awQqIWbowf8fJzD3BxKIwLtYiOXGwlAhLf3ku6ZY2YA7iLvzRQtFXH0v1vJi0kXZsmwmf
M/OLv/wZjfenvf7O17v+hLza5u+ZLBf0DdIp5OR+8bfrBz5Bm6K6RkIwCZVKWiGTlMsUrRg7/JlX
lw41KYntm5Tsn3f4rn5iWEr4cEfucZ6Ai0kqSgrDwgU4GnHzFXLH0bKHccajLll3N5clC5757LPP
0Hh//18zMzN/sujHbNeHbRSc6UveXE8cPLL754f0pK968bLVATmHqy2/sgLmvLUN27cne9+WPORW
8pu75IW5+Z9L2ZxhVVhW8DO/38n9/FBO/unMon+Rg8ZTY2NSUoX2WCseszLWr8o6nHPgXeTf8k75
/c70wAB2+Y3Cwxeo6VRB4rjXNr6QOs3WqXjRazdu9c/al5357iHzvKSV73XNSxrGTXhHxgTiUnUs
8tNjo4Grm+uc/1h6/A9vo/F+4fQY+Y3SB00N5nlJ7p5ex/7wdsrPV7BcBpz5QWC60qOfl6JPTI4g
wFc4MzEtIiwmwp879CNj8kPDhMy7mghkT2HDhO2bvipdc7Qo+6MSPcxLGmWclCWnHDpAptAPvplt
WYlkyN1ub8kbc06fe/755729vZE/G/mPUH8N2Uc/eS4t2O+Rj4hobx/euP2Mx8qd2+Z4Y08mhrpT
uzft18zfbpnoMDgDPeKX0lcOvtutsqah4MiR1Nc2eAYE+kwVI//RD3V38/73zykrf+4T4IWNCkZF
wdFt/9Sm/HZlxiNxJK16ZStswN0NqioigWNLfsbG/pwq9H5tVUZhScWFgm9cXV3b2tqmCP1/vfpl
N5dHkh9DU/GpYrWP0A/ZRYSm6mzOV3e4iasjn0g9MrRUy2tqS08ckWCxa9KCR96xbY1voM+Lv31T
8u2l4n8ecuFw2nU639Cwl975DY4zsJHHqJEr5crK3C9kWMTzKQHg2B4fjFmXmO3CTJs9A5s9AxsT
GksPf5pt9leisfaUN5etiB2eM2mcY1AV7dl+sBL3S0h/a3289+iv/sVZTjHzEjD0N9oQ6uLDmVl3
mIKoxFdXREBHa7zwRHrpWF7xa7fEr8UAjDV50YcHFmGPIzg/7b/+Ow0DxhkQwg0AABoBkgQAAI0A
SQIAgEaAJAEAQCNAkgAAoBEgSQAA0AiQJAAAaARIEgAANAIkCQAAGgGSBAAAjQBJAgCARoAkAQBA
I0Zl2W1ZiQQDnkhWvbIVA4CHYOQlacj4bcDjCoQuAx4e6LgBAEAjQJIAAKARIEkAANAIkCQAAGgE
SBIAADRi5EfcYAbAowTGN4HHjFGZlwTt5NEA6g88fkDHDQAAGgGSBAAAjQBJAgCARoAkAQBAI0CS
AACgESBJAADQCJAkAABoBEgSAAA0AiQJAAAaAZIEAACNAEkCAIBGgCQBAEAjQJIAAKARoxIJYHRo
yt+8ZU+pvuufOJvH9QgQ/2hx+qJZk1mWLw1VB7dsOSt8c8+v4j2w4TIiJ7GF9u6ZQ9m5l6T1wUUA
AAAQAElEQVT1agKPWfPecs2ejbm8N7duTvbqc1Fdyaevb5PGbd26bjoHA4AniTGTJK2u9dvvymvr
lW5stl6vnxIwOSk23J3tOsRhnMjlb6aFcjBdi6apWnrlbOGRd4uvLH79nbXTzerBDhCFigUcHKMh
jZezD5+WBy1etjxW4OEt8MakgZEiD3da5hUAxoixkaTKGuVX/y5YvHjxrDkpkydPvnfvXlNT018P
5yx+NmWq0GewIzncIPH0CLP8JM9ZlJH21Y7tB0/u3RO89Z1ULxbG8k99ZWsqRksM6loVwROnZzzT
ZXwl/HpbAgYAgBVjIElVNUpJVc3mzZu7v5lMMWPGjM8++wz9cwhVssZ9StrajCu/ziw7VVw/d1EQ
q0+fS3enIPfz7OJrd1QEhxsYFpm40NzL05Xv2fLuJdGKDPaVk8UVjXqMI4hbtmb9khAb3SRD07VT
eXmXJVVSBepv8fxFcRnLVqROQSkNteff3ZCly9j8XsaUrp6jrurg9i2n2at3bpgfwOo5ifbmvl9v
z2tEnxTvryi2Ojs76nfmjhsAACSP2r2t1bd9+e+Cn//85zZ/Rd/nnD6va23H7IblE5koxrE6aU1L
358aCw5seT+/MThl9e9e//3v17ycLMR0BNH1K6EuPpitCF2/+cDh936fwS//dOeOnLuG/hcw6Osr
VXhw0stvvrr+lZRwD1Xerp37CprISwfEpEWy688WVmm7b0925oKcE5kSZ61HCHfhC+9sWJ3AxTji
F3634Y/vbUR/v3styQs6bQDQm0dtJSH/EeqvDZIA/VpU+n1aYjRmJyy2tzcXk+p1uj56omuslBPe
8SvWLop2N38zvXcCbtzaNStiSQvFI2PN+uot75/Mu5b8Sl+XtvuURe+80fWPhJSFKeFbth0+K21M
9vLGeOELY3jbivMk6RGzeOjnlpLCshZ+1EJxP7c4x1ssDvVh41Lu1OmWjqfBXfY5BgBALx61JNXW
KWYl/WiQBF5eXgX55zH7JQnBsvktxztYiJ8s3LcDX7QwKTF2ikefZBxhnLi7x8QLTRCxL0jLanXx
Hn1MF0PjjcIT2fnXKuVNuq7v/BVqLebtjnmEJSX5F545K2mMneONNV05K9H5JM0P42EAAAyLRy1J
bhwOchsNksDPz8/VjY05gF7doMdYAg4HSU4vQ8k79dX3ODkHD+UdfDfvIEcQNTclbXFSfECXvwhn
s61EiuWO/kVQHbtekqST5u3Ykq2LTElaluLnw+ex9BXZmSdaCMuV3IU/Wig6c6jwSkN8GlGcLyEC
VyUFumMAAAyPRy1JrTodGl8bRJXq6+vbWvWY/TTICiv1mL840MYcIpb/rJc3z3oZ0967drkwLzt7
l0S1defyULNkEHq9lYIZtOhfOAfvayLVXyqsYUWuX78qxexzNzQ1ZhO9LhGbEnHkQP5ZqReBUopX
xwpYGAAAw+RRu7cDhX5ovH+QBOjXKQGTMTvR3j2zP6tMx45aGO83iBK4T45OXfJCgoBoUdR3d750
sivS7pyoKy7L9N7iqIC+Y264O47otqcMDZKiaqJXCp/ItFhuzenMg6cUnNh+jm0AABzhUVtJs2PD
//qPE2i8f6AEOTk561f9ZMDjdZo70hs4i1A3yK5dkpSVytUYPnXx6+vJSUl9UBfv2XuiRZA0N8bP
Azc0SnLPynH/jMAezdFfO3TgMJYe5YGpS/L2XSDCX0mL7mtqsbzDxN66whNnb0YsFhmqiw/vyapA
otYrGScUCeK53HqMn5YqHtn53gDwpPGoJcndzWXJgmc+++wzm/MAMjMzf7Lox2zXgQ0NneTIu+R+
ijiP7xcgjPpJUnRsTNx0L1sH4N5iPitH+tX+wiY1wfYWRiSv2ZoRH+Te/XP8isXs/I93nkASwxHE
vbJh/ZIp/c/Dmb7kzfXEwSO7f34IdSe54YuXrQ7IOVzdO41/TJR/bj0enxIG6z8A4KFwUpaccugA
mUI/+Ga2ZSWSIXe7vSVvzDl97vnnn/f29kb+bOQ/Qv01ZB/95Lm0YD8+NupQUyVLxO98+Er0SFg1
uuqvtryVg6/aunXJ5EfZbbOnqAFgDEFVVCRwaLRqjBaUTBV6v7Yqo7Ck4kLBN66urm1tbVOE/r9e
/bKbyzhaBkxiaLhbVScvOpJb4xH/u+TJ4EYCgIdkzCSA7cJMmz0Dmz0DG8cYak7t/cO/FLyg+NXv
ZMSDGwkAHppxZpWMEJyI9Tv/iT08rNDV24+txgAAGCkghBsAADQCJAkAABoBkgQAAI0ASQIAgEaA
JAEAQCNAkgAAoBEgSQAA0AiQJAAAaARIEgAANAIkCQAAGgGSBAAAjQBJAgCARozKstuyEgkGAADg
OCMvSRBUDACAYQMdNwAAaARIEgAANAIkCQAAGgGSBAAAjQBJAgCARoAkAQBAI0CSAACgESBJAADQ
CJAkAABoBEgSAAA0AiQJAAAaAZIEAACNAEkCAIBGjHwkgJ8sWmUymTAAAB53duz6Q0hoMDaigJUE
AACNAEkCAIBGgCQBAEAjQJIAAKARIEkAANAIkCQAAGgESBIAADQCJAkAABoBkgQAAI0ASQIAgEaA
JAEAQCNGZQPuIWE4OzEZzp12L4VzdnJCSe1fOofO39npwEI7hrNzR2ennYmdUH4cSk+CofzYmR7d
LPqvA4Xj7ITSjmLhMJw7OhwqHKcOu2+WfoXj3Gl/boZTcxwsHIdudhiF04mh4un/EyqDjs6xWak6
NpKE9Aj9EUZ7nyXOZKAH39FhZ3KUnkkYjXZXFcwFZ7QabD4aG6DnzsIZbe0OSACquIZOe3OPJADV
LAcKh+FY4bBwpoFwsHA67G5FzuT529qNdqZ3tHBQtSFfTqNYOIx2u2sC0hiycNrtlwCyZnYaHCwc
YrQKh8VkkBXBdvIxWzk/NpKEhByVhcFob1mjit7RYTLa/a5mMJzQg7Rf5XGcYf+DR5KEVMP+zDM6
nXAmZn961CCcMCeHCsfYYbLfkGE6WDisDoYDmUGF4+RI4ZjQy8lkf3qMKh/79RoZAoSxw/67ZTLJ
zNtvQ6KXpf2ZR68aZPfYn55pcu50dqRwnEh7cPQK59EAviQAAGgESBIAADQCJAkAABoBkgQAAI0A
SQIAgEaAJAEAQCNAkgAAoBEgSQAA0AiQJAAAaARIEgAANAIkCQAAGgGSBAAAjQBJAgCARoxNJABn
JyecyXCyWw9ZTEans4nBcLIzPTo55kjgGJzh5MJi2JnYCXPCGc72p0f3iXJuwuxNz6SCkzhUOAxn
U4cjhWNypHCYjtws9WSdXUx2F46zM3W79oJT8Tecne2/WTJthwM1wbkTZ9odncSxmmOu9g6UvLMz
mXu7iwdnoCdrsr9wWFRVs1k4DgXeGFnGRpJQGVBRbOx9Nh3Opk5H0ncyTCix/c++04TZf3InJ3Rm
Z/vTY86dTk4OpHcmw9U5kB8k1h0dnfaHmOhgOlo4JgcyQ0ZucSA9dcQoF44j0cjIwnEkwJ1DNceE
CsfZgcJxIk/vQOEwnMicO9CsGJ0DFU5n59joETZmkkTWcsyh+EcOyTaqVQ7FgUFJ7T+5k5Nj6U0m
MjqgQ+dH/+dQ4Rg7HYiXhKqhQ4XT6WDh4B3ODhQO6TrotD89FV/UgfwgO8DoiF6bb9Y0OjXH2Yl6
WA5YH84MkyOFQ4bQdKRwOhwrnEcD+JIAAKARIEkAANAIkCQAAGgESBIAADQCJAkAABoxNiNuwJjA
cWPxJrpNmuhWcVtp/ibx6aAAXw/0Qatr+yr/e/OX76ybN4Hjgj7cvqs6dOwK+sCfxPn1z+cwnMkX
2DeXb5+9WIU+TBdPfnlhlPmQz05cqbqjQh9+nBj6o4Sp1C5gnR//o7CxWYu+XPZ8zFMhvuiDro3Y
9bd885ZK8+eIPbhsNBapatH+u7DSfJ7QIG8WTk7zqW9Qt2haMeDJAyRp3BM+1Zc3kT1xgmtFpeLW
XVIXZscEvjh/BneCG5KSLbtOSSoV6MtXlyemzRGbD/nP3x9tUJFiERse4ObG1Nxvs9636259i/mD
/N4P5g8PtO3Zp66bP6tadOYPtYqWf351zfy5oUlr/lBepWxu0bdTO1Dd17aZv0TS1j3NpXuLt4nu
LtwJrjyuG3eCy7+pbzw9OKtenMnjslHOb1TW7fjrefO9/HbtPNUP2ma1PutkiVTWgJHK5fXUVF+1
prVZrTPfHfDYAJJEX6hG68ZgONXUkRqB44zfrk2Z7M1FX96t++H3H55CXwb5T9r862dRc9Xc1xuN
HWZJ0jxoK/zujuZB6w8a3Z1ai6zsPVKE/tAHtguzjdrd0GQyfXSwAKO2/0L/IfePQ//njP3zq9I+
OWk3GMur+rZ8ZMX0N2QUTfeRUiBNsv7yynU5+uuTMvs0qXEMcpNRy2zj5hbdf+3M7ZOs4pZyM3Wn
GGU6mT8gI85joluQ36SJE9x0rYZqeTP6cv3P58yKClQ/aEWm2fa/nm2n7nHe7ND7ujaknuYyBOgP
SNLYgzo1CdFTeBPc3Dkunxwp1Nwn2/m7by2c4j8JyUp9w/33PiHNCILouF2julZehxRH2fTAfOyd
uh9++vohy9aSXftMI3OpvPIeNW/RRE7URF87mc0gctPKtg6D+Yve6w5M1D9N5PoC867V5q9MToTB
aEJGDjnh09RzEHnqXqegNoseedDNah70qCGLWipUUl6H/vqk3PPZt5nHriC9nuDu0t61o2zktMn+
vlyuuyvSyt9t/xJ948lj/+pnSXq9oeV+6+Vrd7/v6sMCNAEk6ZESHOCZNidMOHlSoL8HakIXS2vQ
l2KRt8BrInq937tzHzUVc0rSCDJLTJeeIBH4/ItrJot29PS0DOTupibzUqhuVXDqSkFZQBjL2ckF
d3bDGW4shivL2ZXp7Io7u+AM9F/yA9MyylF0q+Weuh3r7LScjbq8od3obD6bCbPu3/VTIJP5P21E
u5Mll2bR6iVkls18Lf906jR1kpON0f9bNM6p+166ZLT7hofmga4d/Vl/85e/fdNnQ1d9G3HrjsrT
g43KPCzYyyxJz8yeuvon8dVy1R35D1lflRgMDuy+C4wsIEmPlKmBXnEzAjOPF9fdo7oS5HIqp+On
yroTOHV1oczNsLfEYH2apxspKAw3F4vEuJolhkVKDCk9TCQ6VAK714UGqduQJJklJJiHT3CxcSC5
5I30XmMd1PIL9KGT2oaeXMqAvjSRayyQpUV9oBTHOsumrnu0/JPcwr6jAzPLl5PlG6zPhvTWt0x0
EJZvTF2FRZp8Fjk2dZVgtwwS7UaUhx6jzglr1bX/3xcl5uO7z1xYLGtsfDBZwJ0m8nFoGTAw4oAk
PVKKSu6sWza7uKSmvc3StJx6Nz9yZTkSEcqiocSFsmtwJ0pfSMVxY1EfmM44c+QncPh7uGLmhotG
2djMaV6u2AhBdi0ptUKKZjSRHcEOqo/YQQkG+d+eb8j/dloSY0YTJXzdP1HrQS3pMfM3TmZNRMnI
EqyPmAAAEABJREFUzmO3AlLlStlg3YVs6tLEvsKHlKtCek9yS1F4tbrbAQ+MCSBJjxStvv3419dd
XXAkSSJvt1Bfd6Q+LGTLMEm5YbvYa86MEn6T3JCvmegkQxc0t45k5wX5sKmqNuoGCOn46lY9zGLQ
dZrX03ZSJp7FjiM/u7Oc0ZdEp6lGbWjUdYB1RAfGRpKQbYwzyTA/dqZHFgEZb8TuJcssHF3Byf4V
zix0fhfczsToTYzOb/9iceQsZjo7dXt/j319w+wjaic6p012x2iGgOdS19KO8qrSj0tjgcV0Gobw
NWrRzXZEhAr0rQal6oFpdGoO6hEySfe8vdlDldiZ/HOgmaCqRYXDsguUedQGO221E+R/I4xPUrwk
VAqE0Wgg7L9nhkPBSdCzb0clavfp0UB79xjNkJDBQ5ww+9Ojk3cynNv7eEydsPqWduTocGHSawK9
/yRXJEmo5DTtnai3xWQ8EaZDGzKrMNOqn8R/feHm3Xst9kuSQzXHrC32p2cynKnz22uuorFSlHP7
pQQpJDFAnBqT/UUw0oxZCLfOTsyhKGLmPwfSU54Ie/NjciAzTo6mR64O517pFySLSyV1jY33bzfo
wv0mYHTCj3QnaczeX1Wr0dfdXhNgXNNq7HQyOU3x95DX/4CelGl0ag7WiTlajZ0cayaklIxes3o0
wBq3MQD5kl5eFI0+IEnCaAaSpK7Bd6xZ/6SMhbcbTbgLA40O1ik1GDCmgCSNAVdv1M6JEyFzq0bV
RreYfqiz4MN1MY/TN7c+EWNPyLJoM3aiDsxfDn6DAWMNSNIYUKdUNzY/8PWZgPSoRqXHaIY/MpSo
KYuqJ8NKQiYS8g6iZ3Hp2l0MGGtAksaGP/zl63uN5FJVWQP9JGkSOR0J2UkPDJ2GMRp2eZQg3zYG
0AaQpLGhuUXnRM0SvtWoN9HMv2iRJHPfre3xN5TaKNmNi5rCcWNhwFgDkjRmcCe4OjOd2onOey1t
GJ1gMZ29JuDmwf8noe/WSllJ8VFT0IA4Bow1IEljxvPzIp79UTj6cLuRpn03jBx0e/w93G3UfLfO
zs52WG1LA0CSxoxrN+uWzI9EH6qUtJMkP7OH22Qa2WUl9KSdspLUGnrZqk8sIEljxve3GtgurIkT
XB+0GVUPDBidCJjkhlEebu0T4OE2+5JO/FuCATQAJGnM6Ow0/d9XJRx3Msq1jGZ9NzcWw4PNNK/G
GqeL3ezHPOKma6fXW+GJBSRpLPnq/Pf3Gu9jtJzG7T/JzbxSWPW4991I97apJ64cMLaAJI01TmTA
64b7Bm0bvYwR5OE2z054/K0kotODx8YAegCSNMbMjgkSTfHG6Nd3C5hk9nA//ivdUMeN4+aCAfRg
jOIlMch4iThub8QynOFsjq9qZ3oW05lJHmJncsyFzIm90+RQO8WpAEh2pkdJGc5OAwWHYruxfvnT
hP/e/uXtBv0M4USMNri7Mie4Mh+0EchIajV2uDHHOLzcKIEsQUMnuQGCeZ4kqjldmyHYhUM1h4yX
xHC2P/4RGS/JyYlpd8mTkWRMmBG3N/c4GZuUYTMSAGHsMBBj8yoaG0nq6Ohs7TAZjPbeswvLsXhJ
nS7MdjRQ5MCkaJau1V7vJtIiNxdc30bYmZ6KV8doGyBKzsWS6leXzWYwneXNrXQLnxQwyeX7egL5
WJCh5D/x8ZQks2/7QavBXAFMrnhrO2EanZqDJMmFxWxtdyRekrNTu93SQEUWNNkfL8mVNWC8JKwr
ovmjBzpuYwyStuvSe0FCT1Qv7tCs72YOxY091lFKWqkG/IOadsMLY4zTmDn7QZLGno8OFtRSYXpk
jfRqGH7Iw02NQz3GUUrM8yRhtI0+gCSNPRptG+rWoZZR3dRKqxB/HhwWx4XsCzQ+7laSCTSJNoAk
0QK2G85iMYgOk1zVitEJ5E7CKFNC95iu/4LIJHQDJIkWJMeJ/mNJLEa/qQCo72a2Hx7XxW4gSXQD
JIkWlJTXpT8TgXoPt2gW0c3Pw60rDvfj6U4yL3CDfht9AEmiBY3NWmXTA2/+RL2hQ6Gm0ZJ0rwks
FyaDDAnwmLqT2sFKohkgSXQh+1SZB5ccdKfhNG7UahsfUyvJ7N52cgIziS6AJNGFb6/KpHeaMPot
wQ3wJD3cRCembX8MDaU2cn9TMJRoBEgSnXAiNyv6QWfUtNo7NfwRMNnD4uFWPY6zk1rJfW7BRKIR
IEk0Inyq74xwP/ThFp3iTPpMdGFQ23A/fu6kDpOJdCWBItEJkCQagd7Xr62ci9HMnYT8LJN5rihz
j1+UklbD478l1LgDJIlGfH9b6crCORxWfUtbK52mJgo9XU1Oj+HUJJiUREPGJhIAspSdnB1Y2edE
YnIsvbOTk92hAJwcWWZIxiVxcjTz9qa/fL1m2lTf78rkyFCK8J+A0QM/DzfM1IIcwQ/aOya4PD4h
AbTmRfZWTwd9ICuO3Q5vx2oCVXUcqTmYw+mxYZzfxs2O4bqmsZEkZ2cnFk6GjrEzPRn8iOGMdzoQ
CMbJiWl/saL0bi64nYmdyPQM+2N+kfGSGPbWrKNflDKZZEpZo44+kuTpbimcK/X6xACOK/44GNdK
LXGxluwgu7BwRldMGJychOXACBzOcKTmUPGS0EF2pnem4iU5O9urMejkJpNpoMhc/UHVHrXBgeIl
EWO0DcQYxUvqNLW1G0cvXpKbg/GSkF7YH/+IjJdEBRWxM/3g8ZL6gE6LKgqSvbt0Wuz25bUGjHpz
1j0wnpDen+nnFjJpfIdhrP6h/VtKjzqdsXZUD62qokPxkhyqOeMpXtLYAb4kOsJhu6B6RZNYJaeu
N9a1tKP2ZGKizjPW3tlZVKv/t+yBftz6hq8rW5EeIevGjePi5AxNgF7A86AdT0cGrFuRiNFj3K1Y
1iJV6JASWVxoqFOAegcYdk+LzCWNVNVuolM0lSExdZoK5bqyhjYmw+m9/3q+1UCj+V+AGZAk2lFx
Szk7Jgh5EG416Me2wd9S6opuqUlfhnNvDzDTudMJM5pMxfX607ce3B8ns7qJjs68aq2shYxLG/90
cDthHFdy+qQAkkQ79DrDyt98xpvo1k503lO3Y2OEUtOee70RfXB1Y/UfVXKiBhyQ9dTU2nGy8n55
I72Cz/VHT3SeuvVAqTOiPHcynLgT3Mq+r8cA+jE27m1gMJwwXSuB/pBpckHa/MLTvq74ox531+iJ
498pkN+zkxzysT3iQ/XjnEydncg/WqJoq24xzJ3C4bnSsUapWzv+Xf1Aj6wiKs/ofnK/+R4DaAlY
SbTDqauXhBRBoTHsy5dfr72PPUKQdXaipKGNMA2iRz04O5soc+mH1o4vKu+XKVs7aGYuKR4Ycm/d
R1aSyZnUIwygNyBJdMQ8FWVJon/MVI+OTuz8980HL9Q+mrW4qP+VU6r8QUeY7NEjCovbGzmYMKfr
DW1ImOgT7+1OS/u/q1FvzYR0E7O6HU8PDgbQEpAkOuJMzXa7fe/B0h8Fvvr8VA93VoveePBC3Tc3
mztHeRbJv8tV9S3tndQQm0MHkmEMUD/OGdO0d+beevDdPf2YT3i5ptBfkOtRJlDGrG8nMkzwh9ef
xQBaApJER5B5guPO5Xc0BqIz0Md9Q8a01FhfZLWU1mj2npfXNo/W5IAr1eqKei3qhTk5D6eDQ04T
YDi7uuKdmKmiqT1HqlFqx8ZcQp3HgrvaG43t5JoJnLwf61/DgnzqG1owgJaAJNEUAzVV/fu7aoya
xfvjGMFbGdOCBO7txs5/fdeAfM9tI70/cnWjvrCqBTPbRw8RZRGZeKR3yRnTEqYzt+9fqtUZOh7p
pEqDsTNP9qBGTSD7CHfFnZz6VvLgKZ7V8h8wgJaAJNEVShQkd9TdX3hOdPnP50JfThayXRg1qrZ9
5+WlVr8+JGjI/8syatXIw+mRGdK75OzcSfbjnKp+MJyQ3r93395dqh8SHdGBnNmNug5k65mYtpcW
1tQ1Xy6twQBaApJEV8gF2qbv5ff7LFmKDfV8++WnZoZ5Ik/NN5UtBwpqW3QP29oftBmPf6dEpgzp
cxm5KNRmtzcatmszdv77ju7bu9r2UV7J+UOr8avKB/cNJmpwjRRXm8k+zy2rVY6YmgMjC0gSjXF2
Qs5sc9/NGrYL8ydzha8uDuVPdLnfajz0bX1eeZOxc5itnewJXkXdwM4RsY/6g9xSndQalGo1gcyl
Oy2jZS7V3ydO3brfhqR6GL55gDaMUbwk0g3qxDDZW2/IMCamTvtjJKP0DHQBuyfIkKFMGE52pnbG
yHgRDLtnuDCdyfXc9qdHmSfNCxPq9TibDJ03qtUzRJP6J0Nu77d+Mq3gRsPZUqWk9kGlQrcoyjvI
i405AhryP1nS0KIzOjGdnAcIauHQzZqDafRL74QqWmdHJ5K/C3KdrKU9Uch2Y47k/E/ZD+2Fch0Z
Logq7u7vyVqA/unUo9denhyPiZyqO402z4Myj05gZ7wkJ8cLh6qZdtcEhhMDPRaGvS8bqsqjF4C9
1Z5BvS2sC6cb1NrGarx0rCSJbHi4I2VHhdayMzmZ3hw7xqH0diY26ylud3pnso0425/enBNz4aD2
La0l+24408bhqMo+E+0bFeLxrwty2T1tTknDZA+XxTE+9s/2RkP+dS1tKH84a8BDULnjI1I46Ikw
TUaio/6B8cTN+zMnu031dMVGgpJ7+vKmdnKY0oXZZ6wQlbypd3y+F38cpW9tvyNX2TwVA72cmI7U
nJEqHJsnR1UHpTc5kJ76X7szT1mvNg1KIxKljicpXhLqjxg6O+yPl4QKzqF4SejZOxQvicFgtNkd
WNYci8/+9Mid0sl04Pw4kxyFtxQO8tKayL6bTUPJzKQJLmvTp167/cNXl+rrW9r/el4+eyovLthj
yAt91zXk34GZOgbOHtPRwsEGLRxy+hK5AvZiXaushUgKYLs/RJhK1EtDZpdcQ0Y4Qt70Thu+Kqc+
IYECAzy+OFcxUA6RBrQZHFiO61DNMTd++9MzGSYH4yVhDsVL6l84dAB8SfSGej437BhZiw6Z9NuX
n4oXeyK5R2P5+/LlqgeDLdlFQ/4Xqqi5OaPjQhoEJOidDLLX3qAlTlTe/76pbXgBD9BL5+vbD0g9
Qtln2hu3c8rkSXfrYAYAfQFJojdOTiwWQ9pv3M0mri6MF+cI1y8J8+a56to7/lF079SNRptu76YH
BsuQP+NR65EZ8ppULAH0hr56r/WrqgeaNsemWWkNHV/duq9q7TA5OHFh4/tf1ipguI2+gCTRnXai
09hhY9xtIAK8OW++JF4wczJy2Evv6T45e/e2UmudAA35oyG2ER/yHwZkZGkWg4E7o8H7Lyrv32ho
tdOnqtITX1bdv9/eSbpZyDjrDtzFHTCR6A1IEu2xu+/Wc4Sz84+ifN5++SnRZHdkXX1xrfFIUZ2u
jVzbQZBD/spWw2gN+TsK6fHFGaS5hGHXlG0nK++3DLWnLhrsP31LSzp8kDcXwtQ+dsATpT3UBid2
9t2s4aS2NGkAABAASURBVLmzkNt7+bxAdzbe8IDY/01tYeUPX5U1tugIrPcy1DGHmrvk1Ekt2f2i
6kGpYsAlu1XNbWerH3SaTJ3IeeR4pJFfrUgK9B/a8Q+MISBJ4wFnJ9R3uynXYI4zPdjjtxlPxYk9
URO/ckdzp0lP7uBEv5mE1NZ7zuSOAxgmaWzPqbzfZ3Nd5AK/Wq+7VNeKhvQ6yc7acKrurOgpOBPC
FtIakKRxgHk6w43qYTplkdv7pTnC154P9fVwxegoR1aYA3s7OyHvdW7V/ct1eoJyzyMn/fk72u9V
BnJGmwvTaVhdTk8em+3Gqq5VYQCNAUkaDzg5TZzgiqyk9odY/S/04bz5k2l+nm6EccxmwdmJZQ2K
s1Nlc/uJm/fvtLSfua2te0Duls10wZ2G6wKb6O5aUaXs6IA9AGgNSNL4QK1tR3035FHCHo5V80Vu
LAa5hIBmE+T6YF6y2+GE6YjOC3d1TXojNfnooaorGmvb8pfTGEBvQJLGB2bPiaT6YSfUTOTgP08L
Jk+IJInmewZ1djKp5SzmjeudSG8SGDiPPyBJ4wSqt3KzVvPwO7UHC9wXxk8mT9lBU1UipcfYiUw5
V4bzwqcmrZstmD6Zg5kwRoepA9mKw80zxNseF4AkjRtcXHFqzuRwxt36kDzdJzyQS36iYffNZGJQ
8UXE3uzlM72DPd1whvNcEe/lKG+uG7MTObqRQ81xVWK74Qfe+ynHjYUB9AYkadzQRpCD4g/fdzPz
05RAL64LOeTeSRdXN2n+dHQg282N6fxcuGdqmIerVQAT7wms/4jxTgicgPLs1NFpctDECw7ga/Xt
utZHFNwSGDZjM0eDik/kgBoyyRhCJvujk6D0nTjDZHdbYzo7sewO30OOUzOc7U/vTEU+sT89c2An
7kQubu674cyHfZewmM6rnxV9dFzaTnQymE7OA0+DZjAcKxyGIzdLhgQipyOR0ZRMHZ3IPAr3Yc8O
nuhi6wwMZ6enAyZO5bPPVrUo7htQz865d3Sk/pirGTK7pk7h365RDZkx85OyX+scqznOjtUcVDjO
DkT9wnAyIA/mhDnQTDCqcPr/1EHtGIqNBWAljSfM692GN2eyP54TXX724yD0AXWFxtBz3GkykXFq
iA4Oi/FCJD8l1MNl0EaLum8vzfBKmcrDnZ3QUUaD0Z6NpJqatfmXqjCA9oxRvCQqqov98ZLQ68Wh
eEno9UIQDqg8jjMcyAxlCNifnkHNTXQkOJRVvKTeGAijEzVncnrwyKyKmOo38ccxvv8uVRrbjQOt
wmV1OFg4zg4UjrOR7IUhTYmc7D47iIvbvUYk3JcTNMm14LZG1tyKFM3oZHsnW2RlmEMCFZbesee0
yEQ1GB3Yr9ehmuNMxSG0Pz3TRMYjtT895uRYvKTuwsHoBFhJ4wpyjwAMWUnEyMXVnxfjKw6YSH56
xFUTddJQazB2urswkNWTHMLDHVyzxmYxFjw1aVG4JxunIrySwQ1glsC4ByRpnMFgMkaw74ZRkxKX
zQucNIH1KF3dpk6Tc2cnumKUn/uyGG8B1wUbLoGTXJc/7T1dwEF65ISU2pYwsXBmQlQgBowHQJLG
GR2U0/5G9UgGIXPBGcjVjYwUclb3aBsalDnj3GlCLqGMKK+kYK5DAx02Qb6nuSHkLAEeG6fG40x9
LL6E6CkvPhuJAeMBkKTxhpOTN999ZPtuCG+e609TArFRnj9p6iTFCKnG0wHuP43xQeP62MhhniUQ
J5xA+sSQJKFeYdeNiISeNXWw4/b4ACRp/OHMGOG+m5mIIF7ydG9slFTJYhxhk9jMpdHeCYFc5ihE
JEDO4LgpE/8j1sdngsVcMlILlQP9PWV3IQDA+AAkafyhUJGLb0e272bm2bjJQb7UqouRXS6PjCNS
5rAEpBcxPnx3HBtNeGSX0DtlKo/FwDrQwCvRceL09cLvqjFgPACSNA4ZhXE3M2iI+uc/DuZxcNKA
GYkBONR1cu4gV6t5T8CRG/tp4QTsURHuy/lZrG+wpyuSwrLv62De9ngBJGl84oRRsUpGuO+GYLsy
Vz0rIvfyfPhQAZRxhM6RGDQRmS2TOKNrHPWH7cIwUfssmka+jwiMFiBJ4xPKETMafTeEYJJbRrIQ
e5gAJl3Gke9E1oqnfaL9H51xZE3jA8Od5nYXF+aPZk3FgHECxCEenzg5CXwmfC8fmfVu/YkOmSRv
0F38XoV1OBaliJw9bDAi48jZmTSOIie7O43dPigX75BW5MJ54TgL6vm4Aayk8QqH4zJKfTczz83y
D/BmIzkxtBvtPYY0jshBrslc0jia7jdhDPXonqa9TmNwcnb68Rxx9d1mDBgngCSNV2qVpBiNUt8N
oxZArUoL5rgyyXH0oVzdpMuGWiCCOzmlhPBemO41wWWMDZNvq8nyYeIMX6+Jt+82YcA4ASRpvNJm
IMPjfz8K427duLvhSJWcnYZyKplMjA4TSiP0cF3+tE+4YOyDN1arWpu0hImcw+X86uajLfdbMWCc
MEbxkpydcDIYjL3pWUxGp7OJYfeyTJyKbtFptxMEZzi7shh2pkaDUch948KyO+oNGdLH2Tz0Yw9M
6j7tKZwONO5GdN6s1UwPGq3tEoU+nOdnB+QU1Tp3mpiujD4dMeQ5Iif+dJhwhtNcEVfsQ4tIsihX
F2vIqVu4KxPVhPsP2u1/WGTIIRbTzprjRKW3/+RUzWHYXy2Zzgj7wx+hzJB12NnZ3sgBLJyMQ9Zh
a2GjQ4E3RpaxkSQyfGBnpwPBRlAxd5AxTu1Mz2SQBWr/s+/oNBF2Z8YZc2IwnO3PPBVVC7M/PRX+
3q705rFtiUw9epKEmPUUv0apLZO1EG1GJ9y5W5VMneQyV2Q/BU5yfWYqj213yxxtKhv16lYjek4C
74mdHZ1NP+jsrzkdTJORTG33y8zkQNMl98N0dnaoqTNMzg6dn4xabnd6pjPZBm1KkmnsIpaMlSSZ
Ojow+3fU6mBQQQftTt/Z2dnR0Wl/qZJRxOw/uZMJdyQz6PGiumJ/emenTqRKdqYPEPBGb9ytm4xk
YaO67V5zayfqLDpTIovG+E0mV9x5bghvqhcbow3oUV6iTCSTk9OvVyYXXpV9db7C/pBAnWS4FPvf
ZWR6+5+sycnUiWqy3emdkDI6O5C+w9lkcqQmdzBQ4k6IlwSMJJMmscn1brWjNe5mhslwXm3ZAI60
bxmdSDSxqd7s5U/70kqPEBVKnc5ANrLZTwd78jjnL93CgHEFSNL4pvEHHfpv+Z3RGnfrZiIH/9mP
g8iIlybMlemc/tSk+eJJyErC6ATqhly5+wB9MDGcXl4YlXXyO+Ih9gcGxgSYQja+UTQ9YLEYN+9q
DEQna5QFwpfnivxoE10YGTFerky6eI6suX5P10qQOy4hh9fuzAvV8mZXmCQ53gAradzTYTIZjCZp
3ej23RDHCmtRhyhCwKGnHrUbO7+rJU0k82obpEcYMA4BSRr3MKiojOXVo9t3QyMGN+UadCk6TDuy
SWmtltxpxRkLE/ngOB1FE7AHkKRxj5Oz0xR/j4q7ozhnEnHmOwVyGkf4clhMOtaZNqLz+j0t+jBx
gtsfXp+PBiIxYHwCkvQ44OvDpda73cdGjcs3yaiM0ye7Y7Tkivy+EY3dO2EvL4qWVCqg1zZ+AUl6
HDDHJ5PcGa3w0lK5ps3QGeTpwnWjo7dY294hUZAjjxMnuqWnhP/jxHcYMG4BSXoc+F7W6M2fgPpu
o7QI4OTFOvTfKL+xCXs0JMU1900mrNMZu69r3/D/cuqUoz4lAhg9QJIeE5TNWnLO5N2R77s1tLT+
8MDgyWH6PcRua6NHi5642ajHqA3pMBhoG/+AJD0mmJfpSmpGvu92oog0kWL86WsiYeQqH2z6ND8M
GP+AJD0uODl5enAqaka479ZmMNYotK5M56lebhj9aNYRt5vbyNlS0wS/W/cMjP0/BoAkPT5ETJs8
4n23Ly7VoQYf7e/uPHbxIQehkAplizk7vbJ09r9O3YDlI48BYzOAwnB2YuFM+3dexpnOHUxTp91L
nM2BYEx2mwssprPJFbczIgVqm+Tb2O7l0ygn6H7tb9IMMiqRk2OFwzB1dprMQSZQ3y0yeMRm5ZTd
VqOMRNJyeuQ9TXttSzsq2dlPB7mzXfIvVbFd+m6CggoHlaT9QSFQzXGyfxNyJ6rmuNi78wrqXJNh
wuwOgOTMcEJ1AVVlO9MzmWQoAJxhd2QVfMDCITo6RnWa2yCMjSShUmgnjAa732mdGJOMl2R/l8QJ
Q+e3vyIi1WhtJ+xN7ERWqlaDvelRlUINA/WA7EzPYjLQ+e0vHBPGNFKFc+1mnWgKv6KmGX22X9EG
oeC6sqPTFOHLpuf0SHMoW+RFKpPWb96Ve1/X1j8NWThGByJtIdVAT8r+6CRkzbG7JpCvSdyBmoMe
Iqo8qCbbmZ5lIt+UBqMDNQe1EtvxksYuYMkYxUvCSJmx/7ZN1DYZjqXvdGBnDZMjz4DMuGkUM0/O
+DM5OZTeHIf2ga69vY0wz5mMCBoBQ+nCjUaM7LXR0bF9p9kSyhZZrTo9gf5sJiMnBziyx8ow0juQ
mDq1gyenUfpHA/iSHivMb8gbIzFnUnbvgbatI2gSTadHmuO0YQynaSE+GPAYAZL0eIGcUEzGiIy7
fXGpHv13Bi1XkFQ16n7Qk7shZKRHL02PxoDHCJCkx41nZk99+PVu93UG5Q+tnhymv4crRjOoULZk
EBL3ia4vpEVmfVGKAY8RIEmPG87U3JwbDxdn8nhhLUauIKGjifS9UvegvcPkhL0wf/r1m/eq7jRi
wGMExNx73CivUgQFeFbU/DDscTc0PlVZe9+V6RzmTa+42hiZN1PxXUucttMFNwkDTER63AAr6XGj
VqHmcd0epu92+uo9NIQ3w49Dw+mRknotGcoWI71mqh90Gm0bBjxegCQ9hpTeJD3Tw+67Xb3Z7OyE
RQpo12sjOjq/qyNNpEl8jg+fpmvugIcEOm6PI05OJsx0867mqlQVGcxzKCR+6e3mdqIz3JdNh91H
HrQbdYaOB22d2jajodPUrCXajSYnhtP6n829VdP0f1+CY/sxBCTp8SQxLujSd3f+9W3tiaK6GcG8
2DDPkMl2mRV5VxXovzMeoWO7jeh80GbUEx332zq07R3IdX2/vQNpkNbQdx4DUlonJ+fwMN/QYK8P
/5aPAY8jIEmPJ+GhkyPC/P56pMhk6iy99UPp7RaeO2tm6KSnwzzRh4GOamhpbdESQg+XSWx7123Z
SUdnJ1IcJDfadovu6No7NKTudFjPoDJRrgTyCyezApn3GHcy74Nkolbb/PS52GOnr2v1Bgx4HAFJ
ejy5cLV6wy9TcvZP+/mGw/eRD7jTpNYZ/l2q/HeJQjR5wswwz/BAXv993/51gRr7nzzMRbadnSaq
n9WhNRgftHdS0mN8QCqR0XpkzGQyOTmTm0ubKKuHwXQyO6zNy1E7rXzq5hWqoimeYUHet+82Vd0h
43//PfuyTP5Ou1blAAAQAElEQVQDBjymgCQ9nkhlDa/81z8DBLwHunYy3CLDaff/vFhdozpXVPV9
pUKm0LrgtVEij9iwSVO8LX20NoOxtlHHc2MKJw0RGgnpjo6ydEhfj/kDZQHpyaXC1oKCRIdaSEXZ
OJhZhUhjh/y3OY0zw5nBcDIOMJY/gePy/36b7u/rgQbXvjgnMUuS/B7EsX2cGVtJcmjBn8nB9Jgj
6R06udMop8dGKn2tomex26//59jUQK+nI4XRT/l9lvNdO9FRLG1Gf95cl6fDJsWEep66XI9OEdPl
RTIYO++T3SsjpTidSIbutxkpDeq9chyZPE7mrhZl0zhhLjijDWmTkyXyLGalUmarx8mS4e6cm8sH
S50dGhspFE72QMq1/g//Qt880LXtPlhQ36DRtxFW6TEHn+xop3eoJmAOntxpNKv9IOnHbP7HGMVL
Yjijiot32BsDEGc4d5pMHfZHvTFHybH70biQM57tfQZkvCSms5OTvQNS5nhJDIa9N4vOjfKCd9j7
aOwvnHsN979oKEeF485xQcmRf8eLy/nhB92pKwr0R+0Ri1U26cvuaZEMEb2jUzGZ6D6cjJ3k7HB0
OwhnMp/Uf60gC4fhzOwXasdrkjt3ggsycMxBV34UH5L4dJALiynw5v73n79s/EFHHex87fu6r86X
19S1cNwscb7vNT5AF+n+J5NB2lpG3O7CYTqzcEdqDu6MMI1OzUFFhaqls93xj8xhtph27y08jMLB
cYbteEnGDsMYxcMbG0lCLs3WDpP9gV1cWIyODpP9S0k7XZjtZNQbzG5Y5n2H7AG1OjcX3Oq9PQSo
YuFMhv3xknBKkxwqHGOHqcPuwjG5MNu6Cqe2kQw5ZEIXRKYP5UpWagneRHaQL8d/Mu+G9F7TD1q2
K2vLbxaEBXujX/V6w5r/+mcrde+/XfsM151cAXenruVvn19CHzy4bm+sSmZRtfxi6Z1T39xEX8ZN
D9j0qzTVD1r1g7Z/HL96o/IeRgrN/QtXqmvqf0B2nNHY0U513M4WVQ6ZeeTeRjaU/dHFXFlM1Lrs
lySTCW9tJ0yjU3NQMSMVbm23tyZQ8ZKc2u2WBlTyyE83eoXzaABfEkDul4ucOmScJmQHYZjqQSv6
q5STjhtk46FmsfH9L5FbhzfBzd3dpbVLi0/lf8/junlMcPvhfqv5G52e+NfX112YDNSKWjR685dX
btS+8J9/63NFZA2ZPyCLi3y3A0AXIEmABadBl48gNzn6s/6m4payTxoDYayoUrixcL3dIToBoA+w
oAQAABoBkgQAAI0ASQIAgEaAJAEAQCNAkgAAoBEgSQAA0AiQJAAAaARIEgAANAIkCQAAGgGSBAAA
jQBJAgCARozNGjcncjkn5mz3cktnKuapQ+nJoBl2L3F2cnIgM2RgDkfSk0E9nBy7WczB9M5OJpMj
+R/FwnH4Zs35tze9kzMZ9daRh0WWv8nk0M2Smyk4kt7OtGROHLpZZyfzIQ6kN2FOjha+ycnGzZpM
2FjFBxgbSUIFzSJjcNhrozGZzuSS8Q57S4kMMYMej71BGsgQP64se6NNU/GSGCaWnckt8ZKc7I6q
w2CQcYgYdhcOKkiGs3Mnw97Cwan4O/bH32AOo3DsPrkzA92pI4XDdEZZZziPZuGYHCgcx2qOMypM
hqsjhePsSOGgZmJyqHBw1ASdTTbjJXV02B/kZGQZo3hJnaa2dqMDIYFMjsVLcsNMDsVLQk/e/sXr
ZLwkDLM//ajHSzI5Fi8JyVGbI4Xj7GjhmBwpHCo4Sbvdm9ayOhyMl2RyMCSQE+ZQvCSHag4VL8k0
ivGSOh2Ml2SiY7wk8CUBAEAjQJIAAKARIEkAANAIkCQAAGgESBIAADQCJAkAABoB2wEA1uDidf+9
bbGXTqv/4drXB/edqxau+Mt7s5nNOoP23qXDfz/xw9wN/8k/9T8HL2m5s369fqHyH9uPyHXWJ2AJ
l/91cxpH3WLAMO33h//8JbFw3ep5IQHu+trvL+z78wWfX6xbMpXnMcULU9xr+eHuF7s+/fcdewfF
gScBkCSgN1p99eldW/epYzesX5Fx94NiQifL/eit3Ja41ZtfnlXwhwun7q5fOE8orXhq4ZS7OQd7
6xGFXif/90c795dZNk3C/vdPstvrN8Z9t/29y41Ip/74P6fcQ1b/v6XYX98/+D0BmyYBfYCOG2AL
g0ryrYIzdQrPPDOZhXMmcNxZXBah+S77gm7eS+t+Eas7/fWNHzAAGFnASgIGwGAwsNgsDMd94pf/
10xRCFGw+x8yLUZoS3KvzdsYXbLtW5XNactsjvDH//XHpw2E9tbpD9/7ts7evWABgAQkCbANPoHF
0qoNGJtoKD7y//I5q9cvEXBZmIbA9A1yVYNv0w8DaE3fjhsAOAJ03ABbsLiiOEFLxd0msyFk0EtP
32DNWxDriwHAqAKSBPTGnR28YP3Hh/+4TnAz57S8u2tGyC/9WyH48RyBvcvezbDQwNx/v7sudtqc
n737wdLYSRgADI6TsuSUQwfIFPqo2MhBEvxk0aohw9OwcDTS4mT/kmWUvqOzs8Pu4CSuLKaB6Oi0
e0G3myve2ubAYncXFrPN7vXc6E6ZDGf713MzyUgAmGOF09Fp/3puVxdmu6HD/hBCbFdc70DhOLmw
GA4UDsOJ4exssLtwcKYzyrfR7sJxwRlGhwvHaH8kAIdqjrOTE3pY9seEGE7hmDD7A2agJ4WqWaet
wum0/XVfduz6Q0ho8CAJykokIgEbc4QxC+HmUBQbBtlIkUFnb1mTIYoYTk72x99wItPbmdgJI0P8
2J+e4eSMYDDszTx1s+j8DhaOk92F44Qk0qlzdAqHClHmSOE4k/E3HEpPhjOyPz/o/OhO7S4c8slS
l7AzvcOF4zzKhUO+auzPjzPTGeuwXTjOnR1PUrwkZL8g7bc/JBDCoXhJ6Nk7FC+JyWDYH7LHHKjQ
/vQM507c5MD5O5kmh+IlIRyKl8RwsHBwBwsH/Z8DhcMwORQvycTEHIqXhDLjUEgg1KrbCaNpdGqO
Od6j/emZDJND8ZJMOOZQvCRHC+fRAL4kAABoBEgSAAA0AiQJAAAaMTa+JEcjjRsMHQ71d9scGTRB
tLY5MMUYnbnV7nDLGBVovJNwYGWpw4VDdDh2sw4Wjt7RwjE4UjhoJNWR23XIxYZwyDGEcCjwNuZg
zUFOG/uH2zDSRYhGme1PjhGEY82EHFvEaMf4mL3taMGZHDzAUQefaZTTj+rJoXBGMP2oF86oJR5G
+kcDdNwAAKARIEkAANAIkCQAAGgESBIAADQCJAkAABoBkgQAAI0ASQIAgEaAJAEAQCNAkgAAoBEg
SQAA0IiRX1Di7y/oNI1N8CcAAB4lOMuxuMf2MPKS9Je/vocBAAAMC+i4AQBAI0CSAACgESBJAADQ
CJAkAABoBEgSAAA0AiQJAAAaAZIEAACNAEkCAIBGgCQBAEAjQJIAAKARIEkAANAIkCQAAGgESBIA
ADQCJAkAABoBkgQAAI0Y+XhJJA3fbll3oILo+ifO5nlwef6ixNSUlFkhHixsxDE03PjqUO43N2T1
avKq7Ji0uMa8b+rQpSPX73s7xQelaLp2Nv9aHcHyjkxbON17FPIAAMDDMzqS1AdCr25Ef4qa0sIj
/vFr31k5P5iDjSTqa4cOHLmgIT/iXC9/vl8An9XYO4lBUZid+w360lsfngySBAA0ZZQlCRelv7kk
HNM0VUsKzxbfUmNYXfH+zQTrw1dTfGyrgsFgYLEcFAyDvr7BrEei1f+7cVEAOtzQWC1M1GIYi+vn
gQEAMF4YZUlicUOnT49HopA8J21h/J6Nu4uQnaIuPXFSFrd2Gqflxv++tZOyXOLXLudeyS6uqNOw
4+Z4Xvu2msDwmJUfbH7Gn1KnxrMfbdhVqsewwFVb38uYYq1YOunnmzbk1pv/QcgO/ucrB60zQHXc
oqo/ef3dYr35m8bCd1cUkh+CMj74cFEQmEsAQCcenXub5RP5wmKROXp4/Q1Zo8Hqt8bi/bvyyuo0
yA/kNEGUGstG3xGSwit1VCJDU0WBlBQUXJySIAANAYDHmEfiS7LA8g4W8jBZE/qoU6h1vX7Dw1LW
r08PxzU1Om6g7u6Jy/lNhOybs7L5a6fhLdL8SlKR2JFJcf26exzxy7tPxB9/a8uRO6Rmrd+3iXJm
3z381pYTdyxpPGb96h9Hk/7312aLLOn3H74SDb05AKAl9JgEgIteXr8sKdjLIyAkWuzlEZaSFkZ+
XV9QWN5iaCwprCL1ixu9MBLc0gDwePMoJQm5nOVq80eOgGc95sYRBFlPDXAXJC2MJDtv6tK8S9Ky
CzJyYN87MkXMwwAAeKx5dJJkaJAgr7Z5rpLfdFEve4eFY722qGN5x6bFeaMP+rIjmUcl5EF+s5JC
H6q3NfJ74AEAMOKMsi/JoKm6cYPnTjRVl57JKbxltpF4MS8sEA0xMclDNH+u8Jt/yTG1ihopE8al
ih5qLhOL7WE+vkVV32KI9oAeIADQkVGWJEKW+/7OXOtv/OPXv7MyJWBIReAEpqaEn8w0TwHHI5N+
5P9wIsLiTg3mY3dUGCE9+GtyooDXgo07108b2SmbAAA8JI9kxG1YC0pYATFps3IqyDnZ7PDUmId2
bPOiV69Zrsv8/LKCwAAAoClOypJTDh0gU+ijYiOxR4G6cMeWXUiSePFv7vlVEgzbA8B4o6xEIhKw
HTrkUc5Lshvt3a8+zsyTKuobST9SYGoaTCMCgCcEWkoSprkjldWT62bxwHlr3lweAh4fAHhCoKUk
uU//9cHMX2MAADxxQAg3AABoBEgSAAA0AiQJAAAaAZIEAACNAEkCAIBGgCQBAEAjQJIAAKARIEkA
ANAIkCQAAGjEiM/e1pXv2fKH06oBfmVH/W7reizr9V2K+ds3rxDTcqFIy+Vt6w6oMzabt0JpuXE+
v5obtzC2OziKruTT17dJ47ZuXTcdFrr0pX9xPRYYqg5u2XJW+OaeX8X3W25pqD3/7oYsw7KtW5dM
HsZND1liT1p9G3FJ4gRlvPrHueb4H0T92az95/RRr6xcFMymojrivAAudgOjNTg3KFLU4m1evqxr
upz3eYHQL9mqxngIQ8VEoDuEqeyPreICBgNKrC8jv8aN4xMS4WP+aOBVs/FzhF+wONpK4FsweuM+
bcXmaYP8zgme/852DACA0WDMlt0adIrCg7knzkpqdNypqRnrVyX4u3f91nL7q/1ZX5XImnQY7i1K
XL7yF6lTbNqsLQUfoT5g3Kok4kL+lUoVgXMD52asXzsnqPtU2nv5hzKPXpCSp+IJozOWrV0yzaPr
p+LTOSdOSW416nGeIHR6TFpGelIwx6rjxq/Ys+VdshOqeH9FMXmId8rv/3dVaGUfQ1pXdSprX3Zp
TaMe4/CnJqSvW/uMOQMWk37ByqTG/BOXZGqC7RWTtHp9Rrxl6yfdnYLcz7OLr91RERxuYFhk4sL0
RbNsGP+Ghpt5R3Lyq+E30wAAEABJREFULsvqdRjbXxgRm/RCxjOhHoa6UzvfPoSt3rlhviVKp6Fq
/5YtBVb9i5bbx/dkniiRExxhdGp6erBk1y6rnBuarh3J3Hda0mTgT52V8sICbt67md09VvRz3aXs
g4fI/T4JnO0Xm756fVp3gOAW6befH8m7IpGTNxUmjp6b8vJCUc1+G8UV7d7nmd08k51fdENadQed
lusnjkxblbHI1kYPhuozW97KxpZv3tqzmaihKnvblmz2ip0bzHsaD5zDAct2gMJ0rOLZgFBV5OSe
OF1aUUd4RSateG1ZkvmhaG/87693V8Ru6Alh2nB5268Hq2B9S6xfwQx41+iBnsrLuyypkirUBM7z
F8VlLFtB3cLDFeYjZYwkiVDk70DPKSltbYyuJO/z03t3cfhbV1NBSFpu7tu4Pa9BELVw5dIwrP5C
3le7tquxze+kDtBRJxTffJof98qa3ZsFOmnuvl0H3tVh770zh4xCabh3Zse2/RJ21MJlS8PY9Zfz
zny6892WjdSF1Nf273z/Ah63OONNMZ/DwnS1cp2hT7xJTujiNatb9h6UCF54LT3KA8dY/KC+1UVX
lb1zyyG5d0La2lVCrLo492TmlkZi69b5ln10DcSt0zms1Ix39ol5LaWHd2Tt2sX/YOt8ZKU3FhzY
8r7Ue1766gyBtwduaFTU6wiUg763qb39+badJ3Ti9GUrlwfwWZi+sVqlMxiGLGNMe/f4tu1Hqvlx
i1cmBmNVF3J3nUY1ldud8/JDu989qQqcl7E0lquTFB/cgZoiEWj5Fend7k0fS7CwpJffjPTQSvOz
s9/dqPnj9uURHkhqz+zYmNUkTklfnx7kwcUMqjsNhM6u4sIMWlVVA+GXvCQlg22olhRdKD64RYPv
fH1+v9jHLP/IFHHOwQJJ/YIplvNo5YVnFXjYsigf1uA5HLBsByxMlsMVr9ddEbey9+4LRm+1lSla
KdLcXVsI/MNX4oeI82VXifW50iB3Te5EX6nCg5NeXsBntciuXS7N27VTh29+K9nrYQrzETNmVpJH
6qtb11LvjVliD92WPZeL72SERLgb7pzNzq/j/2jrxl/HUm/O5JipO7bsOpJXlbAqYoCn5bVg5fol
5lNlrG9RbNqf+1V1zC/EnBZJ3gkJHvfmxneSvcynivLY9ofTOYWpr8/30dyp1vBi16xdnWAp89jp
/c/MCRCG+rBxKXfq9Ondz6bXnpgNkhM5Mt68DX98azr5e3JCnPiTt9/NPVES/9Ysy5sfD0tfi2xA
9Nx9nlmxSnJtV/GVuhT/YKKxUk54x69Yu6jrrTjd9u3pFFWNePiqZSsWdrWNWPP/DKFK6PZzq9mJ
72w05yQpOTJ027Zdly2/GhpKT5xV+C3eYHkKyfFRwTvf/ljaffDnRyRE5DKzemJYQuJ0/qa3cj+/
lBK6cLKuTtaECVNWLXtRbMlRtPl/bBVXH1gBc369eY7lH8kJ85dE7lifmV+iSAmY0k+TJkenig7v
KSyqSwmiRkJ01cVXGvDQjEgyS4PlkDtg2Q5cmMOoeL3wTnnr9y+HunfnJOdEQVr0kimDyxnHjhLr
xaDPheU+ZdE7b3QlTUhZmBK+Zdvhs9LGZC/v4RfmcHz2D8NYTQLgT40VWuxYFjdQLMBbqP1vDapr
l+SEf/z8sG5Lnhc6F6mL9EqdboBTcUO7T4WxvCNj/DBVhURlwHT1JdImljBO7NWVkhOUIPbSya5U
a9BFg4K56svZu/acKZQ22WFy2KalurRKzQ2dJeyuTh7imFCOpuKSvDu73sE9O0RxfPgemKq+Bb2w
Od7BQryxcN+OI19dutsySA44gkBvouLIgT3Z35Y36DB70dVLpGqWKK6nT+SF8tkdc1RXTXWZrYtO
HBOIW3z2LdLiCjU7fEFMt88VvWYTg4k7JTI1eRciP5b8zJ69h0/dqNNiDqKuOntkx1sbfrZk5Uvp
K19asfeKWt9UrbEZEN07MimUo7pywVyYuqoLpU0ccUqk11A5HLhsByrM4VS8XnhNj/HrUi5UC6P9
sfoSuXrYFWsABn8u5FaJN87v27z5P1+myvaFTfslen2jQk09o+EW5qNmjKwkHPfgWP8L/Ye0q5Hl
qdYRWF3upqW5vQ/g6gaqGDibx+kZ/GK5szksArV5AiN0Wj36lW0l8jiLzcIJXQthwLyi12/8fXD2
4aysXaezcG9x4sKURQsSgux5H1pB6PQGrFcGyCtykKdMj/JL1m4WzvawHpujbpXqIXqnvvoeJ+fg
obyD7+Yd5Aii5qakLU6KD+jnu3APWbFto9/BrM8PHSg6hPHC4lMWpqXPHXJXBXT7BMZhW58O9+Cy
cEVPzns/BRZKzMLUXb/qMH3Z+2+/9H6vk+JhetTLYZEOfvbh/TknPt554mNuYEJ82uK0lOledrxO
UQfhwLaP5X7z4l9IFXp7cDmYIm9PVhWBnghmw2vjI06Zzt51qbhq2bRoQpZfouJNXxbuM3QO/Qcq
24EKcxgVzxoWzvHArWohzmOZ68YIM/hd66rzdmzJ1kWmJC1L8fPh81j6iuzME2RtpxhuYWKP1kyi
WVRJFtsbNW//+PVrk7x6DbLjvOAB/IwEVZm6MGj1OoO5fuAcNE6v06i1Bqyr+ep0Gh2Be7nj5L9Z
XtFLfoX+dA03r1wo/Cp7745a/L23Yh3qO+McpHiaJqsMYDqUH7J52zFHgOU/6+XNs15GjvZrlwvz
srN3SVRbdy4P7SeLLI+Q+W9tmf+WoVFaeuVs/tFdO+9gWzenerFY6DatzQvCYCCI7qyRt6+3blBE
i8ZAWOWcIFqsDQWUuKsN4aRYsP1WrXkhrPeNuAvMFh8neM667XPWGdR3SkrzT+Xu3yIjPty4KBgb
AoOq7IKUCMtYv36+5YXcQuQNdgAvfG4k71JpoWSJH1ZY0ciPWi/ysCuHA5at7cKcO3jFG0pbDISu
Qd/jBzToG1GV8Da/DUmhx6wekwEjhr1HzqB3bai5VFjDily/flWKecjb0NSYbX2pYRfmI4VuksQP
nyvEDynqOcIUeydSaqpK5LpZ5g29DY2S0nqMnxKJPJcc7zAh+6SkSKJJCTC/wNVVBRI1xg8P5lof
z/GZlrKYaygpPlitQJZ2b0nCcfLlN2Ad4viLvfDiqguyllkWLWuUFFfp8CDkMsfsxh3185dwaiVX
TiMvLBY6oKWG+lYJi3ywikt77yCnLObF8eZzDJKaRgIz+4YNmpo6TXfW/CLFvFOSK1J1ksWr1VR1
Sa7v2vWXExwZyCm9hYoudpql6KSlNQThR/3qERwT7l1cUU34LZ42WKVk8YJmPePNkl8pLa1q0GPB
7MGLizKIcZyFd5+y8UZx1aB9Aw9xfJRHYdnZYj+DRO0dn9LVsbI3hwOWbe/CTBU5XvF60SQpvaOd
ZvY66epKyxrwwAVCHpkxrp8HrqtTof4jpU3oVykSLE53gQxRYr0Y9K4NuDt5tu5ugaFBUlRNWFfo
hy3MRwLdYm+zglKXLbqw/cSGLVULUhIjhd4sDXoPX6njr/j98oG8jOoLWXt89GlhXKyx9OghCSt2
zSLKpPKOTX8hUnrk0IHDrPQ4b0xdmX/4nMZvwcqUYBYaxkKDX3c8YpJmCb045E8nJARvgZB8Hr0M
dRYvWMBRS/PPXuaEcXE0INLjmaJ+DohZujB/x8nMPcHEIpSBFsmJg6VEWPrLc6nx5sHuVF28Z++J
FkHS3Bg/ckhIkntWjvtnBPZrDmj4dseeUk5kfOJ0AQfT15zNuabmxoVRkhccH+dTmHcwO9xjSTiu
uJKdRW5W3uUM8YhMSw8uPrLngLchLcoDU5fkHS5BgsW35Nwn5oXUvHdPHtjjvSwtmE0W3RFZT8Pw
iFyxKmbT+3s31BanpMaHB7CJBukVZOCkrnkzla8+e+DDs1jo3Jhofy5yGF/JLm7iiF7wZ9ssrl43
xOKGJgiIQ6i0Y1ZHIm9L3r6Pi9UYxhuknDxEKbGCb05nHcEwv8XxPT3rwXLIvjZA2Q5cmMOpeL1o
KDy4X/BysoBlUBQeyqv3iP9dMuXbZnFJv/KunIOnBOuS0aBw3uH9xU09vdShSqxvaQxy15O9w8Te
usITZ29GLBYZqosP78mqQJXZ4yEL81G7t+m3HQDq7W/d7Hco68SlnP2nURvBvSJjklLj/QaqFrgg
cVUKcfLAu4cIjJyXtOb3a+dYlN495MXfb/Y4lHl0/85c87ykVzZa5iUhn3oAu/xG4eEL1AyOIHHc
axtfSLWx+a0HGsVblXU458C7asIyL6nX77zotRu3+mfty85895B5XtLK97rmJQ0K8l/xWTnSr/YX
NqkJtrcwInnN1oz4IBu9NkGQB3Htcu6ef6n01ESel7emz4+llNF92tJ3Vur25Oz5dT6BsdFw/ooF
eQcvdZfklBc3b8T2ZJ54f+cJ1H8IS3phceSJkxovy7xzTsSq19/BM/dl7X6X9HuJ0zJSsKxClsUv
xvJOXvOBu2j/kbz8Q6W56DnwhFGzkhaFIfOTxfEXeWOFZdmZeY16At1ybMqb69PN03D6F1fvWTas
oIVr1jdmfb7jjf9AF+WIfrRqpd/JrLLBCooTlBrjdzq3HhPEzRVa+74GziExYNkSgxSmgxWv123h
U1MzIhpy39+iog5MevO1ZV0zAFjec9e81ZJ5MGv7q5+STuYXli8h9ud0v/iGKrG+Vxr4rjHW9CVv
ricOHtn9c1QVMW744mWrA3IOVz9kYT5q6Ly15NCYp0rSd7kcvdBd27NlR4n4zQHmyzQWfLRplyJx
++ZfQGECI8TjsrUkMDIY7hTkXUN2gTfyWRJNJflHT2v8fpLSM8FK+u0ZKR4UwMXRKCTq3Rws1YlR
Jw70CBhLQJIeZ3BCUbQ/+4i5k4DGwhevWW29TydLf+t09pE6swcJjeVnvLM2BRZ/AmPL+O64AQBA
Z4bRcYMQbgAA0AiQJAAAaARIEgAANAIkCQAAGgGSBAAAjQBJAgCARoAkAQBAI0CSAACgESBJAADQ
CJAkAABoBEgSAAA0AiQJAAAaMWqRAAbZ1HDgDfCwoXeLtHc7RgAAxiOjI0mDb2o48AZ4lgQD7xZp
73aMAACMT0ZFkgbf1BAbZAO8rm8H2C0Ss3c7RgAAxiejIUkDbGp4WdH1T0PjjcIT2fnXKuVN3SGI
/ckN8LwtQtN/t8gscrdI8RRyy8CThft24IsWJiXGTvEA6wgAHi9GQ5KG2NRQJx10AzxskN0i7d6O
EQCA8cloSNLgmxoa6ofYAG+Q3SIx+7djBABgPDIakwCoTQ0NsivS7j0DzZsaWrC9AV4vqN0iu343
7xYZHtl7/xZqy8AXEgREC7llIAAAjwej4t4edFND1tAb4A24W+Qg2zHqyvdv+cMp9vIPN78YDB4m
ABivjM4kgEE3NeQMuQHegLtF2rsdIwAA45RHs0PJEJsaWgO7RQLAYwN9tpYcYlNDAAAAm4zWgpIh
NjUEAACwBWwtCQDAaAFbS3es20QAABAASURBVAIAML4BSQIAgEaAJAEAQCNAkgAAoBEgSQAA0AiQ
JAAAaARIEgAANAIkCQAAGgGSBAAAjQBJAgCARoAkAQBAI0CSAACgESBJAADQCJAkAABoxHDiJZWV
SDAAAIBRwGFJcjT6CQAAgP1Axw0AABoBkgQAAI0ASQIAgEaAJAEAQCNAkgAAoBEgSQAA0AiQJAAA
aARIEgAANAIkCQAAGgGSBAAAjQBJAgCARoAkAQBAI0CSAACgESBJAADQCJAkAABoBEgSAAA0AiQJ
AAAaAZIEAACNAEkCAIBGgCQBAEAjQJIAAKARIEkAANAIkCQAAGgESBIAADQCJAkAABoBkgQAAI0A
SQIAgEaAJAEAQCNAkgAAoBEgSQAA0AiQJAAAaARzwmQRBgAAQA/ASgIAgEaAJAEAQCNAkgAAoBEg
SQAA0AiQJAAAaARIEgAANAIkCQAAGgGSBAAAjQBJAgCARoAkAQBAI0CSAACgESBJAADQCJAkAABo
BEgSAAA0AiQJAAAaAZIEAACNAEkCAIBGgCQBAEAjQJIAAKARIEkAANAIkCQAAGgESBIAADQCJAkA
ABoBkgQAAI0ASQIAgEaAJAEAQCNAkgAAoBEgSQAA0AiQJAAAaARIEgAANAIkCQAAGgGSBAAAjQBJ
AgCARoAkAQBAI0CSAACgEUzMcYzq6xc/PlguVWGC2Nlr10aFcMzf37/09y8+Pd9CYBhb4DN9bvzy
+VN4LHtPargn+cufSjirM157mjNwKl3JnsN/uWygPrP404JfWDF37hQX6pe6w/9z4oyiJyk3YeG7
60U8rP3m3//v/53Hnvnv/1g9rf3Srv/75MbE5X/KeHYyEzMoj/539lc9hzDEq3/623mTWLq7B//7
i/Mqj/n/k7EiBLux7/Cfb/j95k/PxvIw9Xe57/ylWo/SstmCKcL5S+fOC3HBBrsr5dH/yf5Kbv0V
usqK386biDVJ/vy7b2QhP9rx35Hsuxf++N/X9XMWvrsOZRhrunD8nf31RM8h/Jf/lPHclEEele7S
rsOflFDFwmYLp017cWlc7GQqvaHpyz/983NF8K/eT5/F63fY7Qt//J/rCmwCVTgug2eYNWAJk2e6
ee7bo19Wy1QYXzQldl7cC3O9BnmKADAww5Ak9a2D+69L9R7iaUZpybf7j/P/8DN/sv4Z9HKFkS8S
TvHC7t2UXz56Fhf8dO3TdtbMdvmFcjk3+DfT7EnPEs0JnUI0lVyWfroL4/3Pj6d3NzbcI2aO0Asn
P/KnebCHOM2E6c/GErfrvv22Qc/3mxPrKw7hWEloS8kF5QshvjYOZLPZhF5xU3rofT3+p/S5XszB
LjEvlrinu3dDKlEwhAnTpvEniEJc0FUM2BBwp01NEFJ3wPOYxrXnObFECcFe+oYbJSV/udf+X/+T
MlRZGlW3lSqMgWP629dbdNN8OYNm2IKNEjY2XTr7l4NyQuCXMMdFfVt5+bJqPkgSMEwcliRj040q
qQa9ORf+NsFw4k/ZX5XclL3oPx1VQJbv0v9etZRM037zn8f//NV9HdFh71nVdecv6wXPRQjtqci4
R8Jzc56d3D4dQxaT6q7GOJ3XdRtcn3lL5063tzVwps2bLZr23e1vGxRTIl7+WWgfM0J1o0qm5vc/
TPjc83+Y71JyMPuTb+u/valP8JrIGvQS07D2G/vkEoXL9GfnLA2xs8QZgoS4l5HJhtkNPjHhxZRn
+ffP/eWfh242oWKZxhn8Wvq7N1pw0bQ5rKpvbyo1Bl9Kj4fKsI0S7lDdbNFjE+avS19B2YwGndGB
bANALxyWpA7VXVT/2F7slpKbGN+Lhd1ouYdEwVL7zb2kB8iQEC9KXRE70b5zGu/dKL+B+S2PdaAF
6u7KL982YFyPydYWhKbh3NELN3CyfU6bFxHbY7/ob3598fB3xnt3h7ROLOBCoUAj//ZmVILNn1kT
p8X6cr+tVt1uIeZOHHYLJO7dOvGPFlxTr0JF1uuXDsXlK5/fI7/jTgl9Zq6vnTJr0Khk9zow3IWN
D5VUrZTc7eAmBMfylOe/vHtbEzXZCxsaGyXM4Id4sM/Lz7x/XPNc1Pw5U0N4w3EHAACF41YSoW/H
MBfdzeuf33SZjioxYdD0uD0Y/Nio+fqqy5cbpOfLb8ydMm+yHRcwqErOKdmx6dN5mF0QDUd+t/cI
+YkdszYu0voooqX0fAv1ia2fNtVKkjoUJeUKzAFwL785k1VffXtXNED3D+ewUMMkCCOBPQSa+m/P
1Nv+5eatMzepC4kmxib4coaUPULVVSwYNzZ0yL6eToFkCOPiejXmgutVkrs6uzpbNkqY6TU39Tf6
bw4er0a99ctHixPWpq+CjhswTByWJCbOJo1z3qz0N39hvLTn8Hmcxe15ITO9ZkStmBH1wrx///5P
0jPnlAlmN9OgqG9KvlV5PbPO1+5K7DFn7axY/MGN88XnD39zPuT5Z7uFjy/+7Z9+bKvjNsHKvY3Z
B2faHOGZj6U3BEabPxM6g550K7kMaY4MAj7Nyr3d65cuX7v95yJ9SaEhXAZ3ypSEhCleQxxpVFxv
UCGb96uzn1D/vn2zRfc0Z+hHYLuEOdOeTX//Gd3dG1cO7i+/fPhi5LTFc+2xuQCgLw5PAmBwJ6M+
gf7ePZ1B90B+z4CxOV5ssyIYdV29IpzNQbYFoe+ww4L44cZ5OTEtImGy3eqIs4QhU2JnRS16xpet
r7984769nTHHYLCnTIvltkhkNk+vk5Uo9RhLMGUiXcwB0pc0Z8XP5j43d0g9Qpbp/duy+xg/eNVv
nv+v3/5ojgAZZXLVcMtR1/SDDv0PizPl6bjnprMw/QOF3ogBwHBw3EriTwsV4g3Sw6f+fNkolaOR
4KnmcWDDvbI//+m6frJviIClu31LjrEihxzzQkfdlZ6/7RK7foqdnTYSouXyl9+q2O13S+RIFLhc
Zk8D7PZ0kONBEc88PbiVgYaur5fcrlOQnt7yz/+hEs+NtUwpoMB5XgmxHme+aulzmOq7ix/faCm9
qce4U+dNt9Nf5ig9viQ04pYwJzLEgQLqh77p2+P5MpyBPnJDpj0zy4ujabhxt4ONel5Po5LXEZev
fHu57rbKOGXIF4ONEm6Xf/nFX0pcxNN9eVjLjcvoLeUrZIM7CRgejtcc1uRpq1c3HTx6S4rc29Nn
rF4abG4sLLZHCN945ma14ibGFvg9s3r2C0P7fXXSc1WqyVGrRS6YAxhk35bLyA8M4Zy5S62d6D2e
Doyr8UsYXJIMD258XWKZaKNCPh1l02RxwhSrAW/MRThLLDpzSdb7OL1MXoq8ZtPEi5bOjX0YpRiU
bl8Savvc6dMezmf8QHK+XEJ9whVeCbO8iLt3kZwLLO8MF37IBPzblpK7+nmTh1JYGyXsIpgbm6C5
XnK5XIPMxukRryydPQt6bcAwcdIpKrGxwtB08+P/uYityHhz1ijZGgAAjC/G1L4mCMa05+ZMnw56
BACAmTG1kgAAAHoDy24BAKARIEkAANAIkCQAAGgESBIAADQCJAkAABoBkgQAAI0ASQIAgEaAJAEA
QCNAkgAAoBEgSQAA0AiQJAAAaARIEgAANAIkCQAAGgGSBAAAjQBJAgCARgwnhFvj2Q9e3yXpHemf
m/i7zeuTBwlD35S/edOeUlvbA3gn/f7DV6I9sCcPQ+ONwhMnCyuqVY0tGoIsGzbPm8vzEfgFixNT
k+KDYeMh4IljOJKEewhCwzQ6A0YQmvo6DfWdpujjzPDg1+cHDCRKOC9AHNhCJta1yJvU6Auunz+5
3RLuI+Q8zL5DFLrqy2cKZGoC54UlzU+ePA6askF97dDuHSdlXSKNxIhtaFGpG/XqRkWNpLToZPbU
V7ZuXTIZNo4FniiGI0kescu3xpIfDLXnt/w685a5VekkB3flBW1dFOpu8yBe9Nq3o6mD6nK2v/2p
jDNr5R/fiR0h28jQIs3//F9SlBF2gjBpHEiSrurIzndPysmPHFH6m2tWzLJIj6665MTBzBOlGnLP
qRY9BgBPGCPpSyIqs/dk3WjBgCEwNJQePU3pESZM//2GX8zqMYU4wbEr3no1zR8DgCeTEXZv1588
cLCgCQMGRS0trdJRn4IiU8T9TDoPYWKsAAOAJ5KRkCROzPJX4rv2M9MU7c/Krx2d/WcfEwwGnb7b
hWQrASdi7fZjuZm7V4eAIwl40hgJScJxv1nL1i8WWv6pLt33cf4dLQYMAMvDR2BR8DpJRQPINwD0
MEL7uLF40cvWLK/edoSaG0BIsvZkC7eunjZcN7Ou6mzumUuymjpFY51Gj+Fsb4GfvyAoNj59Yay/
teXQ8O2WdQcqrKYW6C/vfTV9r1UKdtTvtm5Ott58VY1O/tUleX21or5RQ6ChQH/y5IGRSWmp0/1t
+uYNTddO5X51VlLTqFHrSB+6V5AwKFgYPis+MTbEw3FLhhMcE+2dn9eISkp6Iqs07s0E71E0h3R1
l/I/P1lcVatSq/XU/Qr9/IWhsTGJs8RBA+Te0HAjL7vwGiqiBkWTmsA4XD/0CIJFcQvTUsTWG/yq
iz/c8v45jdU3ghd2bl7R0xtVF+/Y8v4FqwS4eP2+TSk+1Od+jw/zT/vjzuUR7lhL9eUTR/KuSORN
uq6fgzI++HBREMsqhyepHNaSOcQ5fG/0HNFDiY2Jiwzxtj3GMvaPHhiSkdta0n3KotdW3tp44Iqa
/FfNvw78Xbz517Mc35+65ebxD/ceKe2qxDiXx9KoG+W30F9pcf7ppHXvLEvpnrDD4gZGinQtBNEi
r1db0pvnFnQnCHLv+Zeh5cbnO/aekJhHspDS8XkGvbpOXoH+LhfnZouXv/Pqi9N75VknPbNjW1aF
uis7PD6PpVffkV5Bf+fyDmJsv4T0tesXRTg0dughfmFV0rX3C5HXTX0hc1+k8J2FozPY33Lz79t2
51Z2jdzhXC8PJFGyCvR3Of/Exxg7KH7p+pWLevmzDHVnM9/fU1jfMz2BS6g19XfQH7rlwvyfrHlz
+fSu1oh7BIimBqkIQl9fp7I16wznBIum1qIEmpo6DWYPRNO1g3s//Jds4OFGQ11B1vu78nty6M1n
6TT1lar6SsmV07kHMdwrMmX1mxnxPj2FSpdHDwzFSO52ywqYs/Yt2Z0t+ZR/W/XNnsyI4FdTfBxo
a4bab3dtOXAFmQ8YHrhg5eqMmAgfsrUYWu5eO5tz8FBpU13hnrfkd7Zu+IW59nhM/8W26WQdPbXz
7Y+pSQCxy36/OcF7iJPzE197dd3CkK6GqKs6lfnhx8VNaumRLTvV3SdHNFzeZ66U/klr31ySJPbq
PqSupPjz/VlFdfr6ktIabVqEQ29MrapCouiq6vqyj7fvYm18M3WkVclw78yHlB7hwrQ3V74Q22M7
6GpLzhzKOnJZpb8judagt5IkdfnB3e/+i5ot5R2zfO2SlNgp1J3pGqWlJ/Zn5VVqKv618+26NX98
Zw5lrnJCM97YnoHu6Oa+X28n7b6zBGoTAAAQAElEQVS+cCLMCVoub1u3t0zX+0ePyNXbN+oMmK46
b/+npWSBGDRVR3Z/flqOB0UmTo+MDmO3SApzT0vVPcfoyg/u7Mph5PK1GV05pCyak5l7DknUSNUk
pRUNS7oliUaPHhiKEd6A2yM2461V8i2HqBqjLv37nvzAzfOD7Hxk2puHd5jrDRb4kw3W/T6Wx5T4
jFeDvA9ser9YTchz3z3gt3OQaZm2aOk+OTfudxt7TzTnhC5cs5WDWU6+Kyf6w1XUbHJDXUk+ZfTh
4RlL5oute38c/9hn1v8eU2/IrHDUF6S9ffzdnUfQ6xoXRMXiFZflBKa5smv7LsyGKulufPXhoWJ1
30uwAzPWrBtsrjxG5b40r5Q0CnizlrycHGL9LucExL74Jl+/ZcuJyt5HnM3cYW7tvJj1261fJxxv
8Zx1WwVeW7YfqSTUlw+8f4j73trpDzv/i8ULorqBOpYEnYos6cbiI2f5ib/7oOcBJcfHifdu2kXd
CZnDA7ts5xCdzSs64/Xf4zs3fSrtZa/R59EDdjDia9w4oYvXrI6xDCTpS7P3HLmts+tAVNty8u5Q
H72TXl7S3w/F8kZNK5Lqhekkn2dLHJkAZbhTkG05eVDSC7H9GzPLOzYt0TwbqLHwxKV7VGUj1NXm
zghuc345y0cc5+/gxHPDvfxdu0k9Qs1j/evvvLPhzQXm8X6kSjv3nL3Xp5IbWmRVlfKaO33+pDWN
Q8+i1DXILVYLjtsQL3dBXGTvqQYt0hNHzC0fn5qxJLG/eesekrI8ydw660/l5FePSov0mrtydS/V
YPnHpqTEiMKDuTiVQ/UgOcRYQclpcb26X7R59IB9jMKyW9bk+evXJFr6TgRyKh0uUQ99lFb+zVnL
y40XGRNqs3/O4ofPFZkrgvpyflkDZi9aedFZy9INv+kxfjYdme6C6DC+Oc9VF6SNvZqbvt83lvwk
vrnxj9tXJtrbOTXcOZW57zLpUuElZKyeO5nF4sWvfX19Apf6VVW0a+e+gibr63gkv/GP3MxjuZ9+
8IoI/dNrwcbPyH9m7syYYr+JqJYUV9nQb1bgklf/+N6G1dPNV8cab+SbTVTU0UuaLrB5fo+wmHDz
kyVkeWfl9r1sHIIfnizq+/DJ7vmWrW/NYUmHziHmIYwOtppaQZdHD9jL6EQC8Ild92Z6oOUtosjb
k1U41FC3oUVeVWf+iPuJBQP0CFge/kLLK1Anv1Zth9J1nbzccnK2Xxh/gJPjvGBL4ySqJTVka+P4
xYrMl0NdlU1bPi+u1fXNT0BIhHiKnc4EQ0Px4Syz7ApTlsdbRtlYk1PefH252fpDDrj3dx681NSv
sPSN1SqUQ28x3/6+EsdfHGRO3Vj47lsfHS/pe1rUHY6YHuJvyb2uXiK3mF4eAr+BhgBZgtAu66BR
KmsccTuJI4z2H+gWdfUlduQQ80rZtvdY7s5fTDd7IWnx6AH7GWFfUjec6UvWr5JZevWNxfv2iAM3
P+M/8PMjGuVdAyhsngd7wMW7HgIejjWRKTWNDXoDxrOnSqCTN1lOrr92aPuGbNsmNxq2s3wyaNRa
A+bB8ohd8kKM5CDVm1FLct//z1yMIwhPiElMToqLnOxgdTTUX8ov65q0HWfdotxDXnzn9aaNO/PI
xqPI27Eb27xhXaxV90OrKKtEtpUwqqvl2AMrIH7FgsItZs9LY+mRLaVHcDRAGUlmPmFa3zFvg76x
e0TMQzCgm4rF9vZAeUD6iBENcjW6nZFtkxw2ZyBFQjlstCOHvaHHowccYLQkiezVL1yzrnLbHmpO
ir40a89J4eaMkAHrm0Hf9cZFno8Be+ksVo9bxP5VqVYnR3VUUTPkAYS+kZyEwkImzKJ3NnL2H9h3
Tm6p2DpFxblc9LcfOadTU1JSkfPVLlkkx5JKLPWeFyDy6qMIHtNX/36N2jyFgpDnbduJW43+6KpL
K5BaBcVH+zvUFDihq1/f6pH54aelljU+aCS+tBD9HUEO8oSktNSkpFlTup6IvklruUWcxR7kpHh3
zgkyGsQIw2IP7KGxN4fW0OLRA44wepJEjoCkrF1TVW1++RO3DmUeDUPNzN7KNDrw097bus6hkSL3
KSlvbYvLuFF4ubjoLJKGLh0kFGWns8pOZ0/9yYbN9kwKNWiaWrpalAfXhmM2YM76zZptG7PJyApo
9GfLbtbWDStQVg1NV7IL65FDNzXSz+EWwAtd8sbu5LvXLhUXXSi+IumeOqSvuZy3/3Le4ZhlW9+Z
H+SOPQGM3aMHHGGUo0p6TF/xZsZUy4sPDbJmFzcQNhOyON2dNYIwEAOdz2Agul96bA971Y3F6jm5
jiAwx+EETJ+f8crWfXs/++vGtQsi/XqqIXHrX7s/7DdSZisTeE92B7hBjnjRO++k+FlOLDvx7u7j
UnVjSc5R1H3gxbyQPGV472RyCsXCl9/avvOfR9/73StJ4d49hgiyXnfsL6F832yvrjmlhGEw85Po
XiqEczm2MmS7KAzDKfbe2JtDa2jx6AFHGPVAtxxx2vr1XZMCGgv37y+utznJ10PoZ6lvenWLfqDH
TLQo1JbDud4+bDubKO5tdfIG4mHqECdg2vz1b+/+/NO9W9O7pFZfllNYM+SaPhbbo0tDdQ2qgcaq
PGYt+92bMV0dNumRjVs27ShsIse800cg8Kb75Pglr2w9eOCzv/bEP2m6kHel1kA6ify7HFUtiqaB
ygg5dFosDh3cR8izthC6H4atY9G75GF7eXbmsDe0ePSAIzyC2Nss/9SV6+eZB1nR+EXm/lOK/qLE
8hCFWhoJUS9VDNBiDS11csswGxqaCbZ3tYr1yRurFQO/K9XXDn6wYf3mLXsuU2NJhrpLZw5nny+3
NYLuHbtk/frILqlVNA79AuYGdoUc0VeWDrzaFhXXmndWibvsAQ2SYHbMsvULHTaRdNWXjx/8Kl9q
oyw5AQmr31lmaVeEoorMPScwUmi5nRZF/UBjaQZFVZ3lVr3FIisffff8Hb3aljFi5WYeNvblkFwg
+dXf939+vOCuji6PHnCAR7MdAC9+7asvBFnqrNrmND93wY8WWtqhWlJaZXMepEFVdsEyx4SXkBLl
0/0Di8XqNumtKoj2dn72538/eP6ajt998qaS0oGiFBhqJSdOS2ruyHU+Aspvqa+/kHviUE6+7dkG
LO9gsWX2FY7bMW2O5RebFG5Opys9emSQqZ6c0IxXu6ZQUjel0+sdf7/rqgs//1f2iQu29Z3lLQyy
FKBlOMFjekqcZc6RvPCGwuYFW5CYWmYGidJShT1GkjvXz2ID6htr+2dWd6dEau+UjYGxJ4dkeLz9
2bknc4saMfK2rOrV2D16wAEe1Q4l7iEvv7UsfDBPIMt/bkaaWbYaCz/PudmvIRkaL+WcMO9CwIl8
OSPSuh+Do8Fj6gNqvYauqqqrKz56KDf3ZGG9AUcnX2Q5ef7+QyUt/auz4V7RoewKHRn+6YW51tPw
NGWnJDZfyboGi8mGB4j97HBykqPyy7uax7kDu7JvD6hKLar6hh7hJiqzP7R4fBym/lK+rVc9ZtCp
Gs3f84Th1EJCcjHwcnOfkbiVnVPUP+gVkvgjhebBO7+FS1KCre02buB0y2zDmst95xYaGiS5BQrs
4emTQxuWpq7qVB450wIXpyWYHyKLDo8esJ9Ht2kSKzhp/Wvxg/W13ENWvLPSPO275l+7d2Rbr0RB
epT17q5iatWRKP33a/oscOP4i73Mbb1OcstS6dRVZyVk+/EXh3qwSE3sOnn96d2bdnx1zapC62pL
/r5t+x5yXjU3bu2yuN5TctWXs/ac6rssRld7+eB+S34WrYq3b3SeXG2zfp7Z/NFXHNr29uavyvs0
EW3TtVOfbli3jYyFwBEEdrmiSQnLuTscVwjy3+35tq6PdaC9m7c/m5okxY5aviTOYi6RfcY3f0LN
j1eX7nk3s9cEV+3dr3bsPlJJLS9LWPO7VX3Grlh+CSlmG5CQZO8/ebNHBltufrUnRzcrZeoINN3e
OdzSO4foiecc2PUvOXlTa5eldNcQWjx6wF6cdIpKR49pKTmy64jUaocSMu4MD6dm2a9d86J4kKqn
vrZ/+7snyRcmb+7rH9jcDqDl9ld7Dhy+THX7OXw/b3KiCvJq11NubXZYyi/ezEgJ4Ng6884dJ6kp
JDjfz5+N6VT1ZA+Rm/j7rW91x0ixPjmVbQ6mb2lQWYI84sK0d15fPat7Fp7uzqkD735carHdeXzU
N7G4Xywnx3D/+BVv9gnuMSToTX7gw/2lTT2xNURBwQIvjr6pWl51R2W+hajly1YviPUnbuyzTKFE
cMPnxQeaB+w9hCkL5gw+eK+78dWOHdkV/WO2EPrGOhWZe47wR2vX/CJ1Su/cG+oKsvfsz7ulxnqe
bPchGD9q1Zr1i6fZmitoaCzI3PK+xYyyPDsyaInGe8Grv1tMHNxgiQTA8xeic+IBKetWiSoOZebX
Et3lSQ6r+fNJtxSLG758zS/+P3vnH9JGmv/x+cJ35o+MkARiJKemNe7GKTZSDSQRU93sSsoaoXr3
jd2veqfu1yq9pj2sy5lCzXIqVMul8u3ZK7qyKljhmuOiYCwN3mbrRjRCtJiVTe2prdUVo5AITv6Y
+edm8sNGk/irdje9fV4UajLzPPN5fn3mM88zed7iiLewSBbuKN9AvI/qrteGb6sQE00POJjjuKRI
Om5+mB813b4m3reRtl/9o4Xe6S2qS/KBv561PLZO2ReW6JFAb+EmFInk+YqcjH3e2qV3jTA/nZ5z
LPh+lQqz0kQKtbokO+zn9a9nrY+t47MLS0v+YQbHi6Ty3CxJtkgYPtTcr2wT1m/HHPPO4GIfzIxP
4qVgqZLc/e2B9q8H26h13LFMDfXVnYFBdf4ULF2sKC6SpQSrht5YI7gL1RtgrOYv9QfvhUB45ids
ljHbjHN5I2g9vYWbgH9OJldkR9+EjNj4nko4Oj23uBzYwk2QSifJE6Xs++YyFXRYhqxTjoX5lS2S
8oMYJslXqnI/YONhm5NwFX9qlY5rI25pQtuZXne7KT8+6pV2WwizeKexVKEIk2RLz0b/3VlMND1g
X47jkgAAAOAdAQS4AQBADAFcEgAAiCGASwIAADEEcEkAACCGAC4JAADEEMAlAQCAGAK4JAAAEEMA
lwQAAGII4JIAAEAMAVwSAACIIYBLAgAAMQRwSQAAIIYALgkAAMQQwCUBAIAYArgkAAAQQwCXBAAA
YgjgkgAAQAwBXBIAAIghgEsCAAAxBHBJAAAghjiGSyKWBps+U2n7/crOxI/DN6p/q/3Gr8CH27/6
v6L6zlkcegvcs9/8Y9C+8lYS8rQKs1+COQgx36P9rOyvtuMpNMYAxGv7sOGbUA0yyD3ZXFJdb3j1
VlX1HnIi3ext2X5lHRy2nICIL2AXMRgl4RuT5kcG2+rb9Ddi6/uRQePocmgejORUIcZH31u9ZHzF
ZnxonlkPUauCmSmi1NNcBgT46cGXzQODTNJA2QAAEABJREFUw46tX9r94F3z39AvBSQp/3JTPvQf
RdyZ8sYzEADwH8Q7dEmE89EXWmtiXVNDXkCzlIq3rzcv5DQ1fu5Tb3Y7v3v00DzlWPaQjPg0LDNX
UVKQ+rJL1/J4E4LW7pTb6DRcxa2/VJ62///19jV5jYIYNU893/QmqW7rSxJd3xkHbTM+IUkY5ZwW
Ky5VKjMTECqi7tfqjEtU4u4rqm7qP4bsyr3GrI0enW6UX9fxeyn8r6/rWy3cCn3jee6OvKm9t77Z
lkJbS8sZ4ovf9XeZrM41LwmzUrKKNVF0TYlX/Tean7CLypOdpqfOVaokSaILNdUlYpYvY/z7Dl2L
PbVczZwass6veFmf1Os1vPkRs3nSL1gIs5JSJerS8lDJWcIzMzLQP+SgBTJRXro4S1mqSl/svn5n
2gtBppu/N9En8Yv1jeUJ08213R514231KX858MXJ/q7BKX/OKZikQFVScMYnUkmsTBh6em1ztOIj
I1GsqtIoM6MLS0Y+mdiwtje323lVrfWFAjot8fq7Nm33PFZ9u+F8EkKsPDUbx6bnHMsbOMng8oXZ
qqpKmV+fmnj9TUv9AKGuv4TajEO2eTfjtExZXqUQbjuGB8xmO/X8w5dUVtQWfIDu1NsEVW+MqSHb
nK8eJKXVmqIP0CMZfHAf9Tef+nOB0zjq8DVfVvHVil9n7Kjs4vMjA52GaV9bcD6UqWprPk6Jo4uj
u9b3ggpYe3X/2wvRQphXm24V/AqITb49P1uURLx+0qYd2MAUKo0qhc2EiM2ldRKHUOHF6ir3gx4H
r/iq6hwbhhAO3QOoBOSapdeSWVp9u5EHbZPcOMjjWF7FmZkXS4vZkMth+3bM0LYO3W4qTInjKTXV
7rbucVRRWyWNp/Jg86lhubFz7Ti+XMYzP7bOrEuDgrGe+aeODVRUleHzR87hZq3hBRtTVqrS47am
Rkw9Wj1xt/7XgogjgvROG/pxZW1zdSa6ae190NWsh5q05RmBk0mXrd8gKqxprMMgnGCixObq801Y
IC/5lIO4F2Ymp83tehxuvOFzhfSw72ht/6f3dK6ippKP4pszE865FVIuVmsqve29a+mXKwoFDBhi
cCmnsPvZljZbZ3iJihSU2WzI89wxZV/25J9hU85i5N7N+w4oTV5SJ2JvOy0GQ4t260+tZWcjyA3v
c3K8vKZiRnuvv8MsbCoUIq/M9weeQVmaGqnP75Ae14IHTS2sUbKgrbkJm3XowR2IcbsmWBEE+cLw
oFMgUqpLc15PG4cG2lzLZ7cXcExxqUa6NGE233+AJjTVBtWSSY+tx4AV32isE0AvRwfufqVvg7S3
ik4hRzAYOgRU8w0aEVVZc4UQXbN0PHjY1se9+wd5Al2j8wa9rneZK1NSbQEt2kxDfToX2dR0ISUh
q7ZuraPdjOdW1ObzYAhGkznAH50IP5tLwlcWNiC+orL011igKTP9/yXzhQkM2Mn8MCNjp0v5H9dZ
uaWaojN0h/V9z80ua8gOZpd3/kJub32L1bKiSMFQriA1kQ3DaGq6+Ax3Vx5+kNN50sShQYt9U5Hs
u7O5F6i/WeJSIZuesLc+NL1As+par8h9Us5yWSparzcZHIoGWeRODmPldWo57d1YF65Wv1zUPzFM
K7GdEIyRWVlRnh0fNBwtbPhDMKVMUaBI1zX3jzpdefFc2q2YH41506827txy5QWF/tILk5govJUo
wDKDY3yXS6J8GWU2W3GrtTKTHagTf0rI7Xj00EGKSv/cdMHnO2Q5GZybN0yPJhTC8Bv7/iezxZ9f
Vb7QDXYaeOWQqd/ByPljqSIgeI2eVf/hbDAbeb5CYWjWjVi/V2dId2qNK79xq0QYR/2VlYjrvnxs
wy833SqibVDIeOQ1/czTBVy8UzympKa6XOyrN3W1ZlF3Z8g8k3dZyj6KwdAhYIlKagqltA9iFdao
puoHLY4NeUI8tO4wDi5Qge2fbmTQ18yTSbC/ftFiMtqlN7KpGJSPIjCUnJqecQo4oxPkZ3NJaEJq
ImJ70vEAKlB8lJuRFHdgCmZ6Nn9XlEIteRhMw5POl1S4HviKsbruhTD0wLyQpCwFNtg/Nr1a8KsU
hFrjs87hnHN5GN3z3AtTz70smSJzR1o+jp8j5lgmHC/dMnYknwQLROkhJ0tETPOEYwkPuiQ0VYKF
atsTrlmr0WCZeU494AS/S1rzbEPcOHxp0rGK8FXio99y3U7K7PhcqZAdfsQ252Gk12QlITvFF+UI
Bo32BU/Br7hHPBnNKNKULeh677VAUPwn16vy3hSNeD07bDB9a19e9XiDVQNvbBNQ8BkqUZx1OtDQ
1BMrB4YZ5zKCJUWYiWzI6t7CCQgN1Bs/pN5YQlkqY8z57DUuZaPHLl0kYDgZOx2sNCSOx0XJl6+p
Set4fHF63kP3up0aZWNZQtQ2N7GMZ7MO7mSAY/GzuSREcKGhlUFNfBjv6433madlUuVFpSIjPupQ
hBnortWyDet9fbudmZOvlKs58WwGtG7r6ZomyUNennMuN7W/yza+qEgReJ+NOT0JckUa3c0I3EuN
Cs8/9b/75+4kKAePvLhChWNM5I3dMG0n6fUSO5+ZrJBSUXFQm86AixTyUkViAoeFeOcMfUY36Tud
xLe9EMxnIUf2SD6zYZQKMMMOkdQhyPvszhe/ubPb7jQvQV0VOerJKOVZEh8uvISwYrXojQN0/9DT
cs8CiRT5RSoBhxsHe+yGzhGS2GkRBGawQxYHEQhGGCFNCsMIffU3dQwzGCG2IXEM+nhYAx+pdBGB
UUZofcN0ZdKX8RnDYIX2Osok1FfVVC1AgHfCu3RJCJMamqFfEAQZOqhRwfna1vO1hGfJPm0ZMXXp
Fsi72kJB9PxCP9CPWluJ+ddrawJTnvjsNHRIf+TLjCuWpyN9U2NrKmoGwUEmfipN8d3AEZRB3aWp
h7iai7uDMt9tPBIkiW+F9H4Sx8k9wykEYnXC+hIRaTSVigT/Fxsuw47dMBrHgMgtzyEHU6h1tNkk
FSSSYSlhNhOFGImV1cVpux0WFRGEXeTgk7f/ZewYfAkxGaTTODCdWSfzf48vWqdWGJKmilqxf26Y
WFqE3ooQt05nt019glEYPrLBx4V2VdAWNVX/5ivc68Hpqn5v3yR5D3iHLglhM6kY2OWiYuDA8tMG
vYAV5jYQVkr2x1xkeWp6ep567KLmbulud2C4AyPUeeydHorPjzk3IDIYqMPUcz5JkvsMbSQBU4gY
7ROWcXhtnuAV5gUdEBuTixhzK2tI8oXDzY9C5KLj2boyyT9Tvr085dhiYKKUKLdROI6yG95xWMS6
Y3yRhAIXQlNkosQR6zg1yRU2D+IbCSQerV7YmCSN0eWgFrPOZO42my3ISufa5hbJxItnDhylB52M
f2/oG37OUd6qV+EDX7b3dYr5Dfk+U+lihbiM7bXxiTWS5EHHBl+Ycm4oEvzPbp65yQUvV3QuGT2i
wccHTcLiYdv82II7W+yvUWoVZR6HUzAObYQvxKMetwEny7uMktjYR2LmHcPAo6QKFQa9fDrYM7QM
QRzfMcI12n13FBLmZmUmMSF8bcpg20BTi5MYtIsS8FCP0zI6iaYxYWrFbddETBBqokEAd46YpmTV
Evbm3OOBjsdrvqDbB8LgJjHIMat5jCPhwtSKmzA5/MYWn56PsVqsPX+ngnx1zpupiPicMrVF29ei
Wc7Jl0swDkysPRubXkKVDTfEUeKkBWP7AFomjYe81JqxeZ1aLsyKMjwQbhrGxa3G0R/OXkwlFm39
HQNzOBR0SRCKKUtyp9u77nUQakUyjK8vUytuSEF1bTYLZvO5iGVu1GqD+CjM4GKndk2UIPHyMpVF
Z7jbBn+uFrGIrVWHY2o9tarhQgpbVF6ZdfPOg/rXNkW+ND2ZQa47p8acZH51XX7YBPC+J+N2Q9fQ
WuL/1FOz9ShUUTPbfKerb1hwnVqLRJNFQraVakelQM7Fl6293cPPSeitwgnvTG93P0QtvEIeu7lz
jEy/rMwMb4ADSkf50O7+Wc6lG2WZh7vB7IAkZ10qsLQN9XUIyMI0JjWPbuyZJtNUJbl+F8yhouYZ
u8WSIU2kfHEyP4V9oh7xl8o7nUtiSauuVJF9xrabRpJa1lCW1GQ96lrzHULQpFQuZH1m6DO7vCTK
+VCsqNOofItWEDubWvAe6B/sbvGQgfeSwvOmHIfmirvL0HPtcjvV81OkJXWq8Q5L8DCaWVZdhRuG
u/QmPPBeUngeVDx0jmv71gVTnjExdNpC8PEtPfNR76Dlcd/43+nO96E4S5HPjxb3MLKKSpId/bpW
DzXBniQqbqwuyYg61UBND9dpyJ6H937X66Xn7C+WViUP9i++KZdc04gm93X23hunyoVyuEmpygR6
ZCPJ8pqraz0DpnYdNZ3vfy9pd85YYWMr8+sOQ4fO7Js/5p0WS312INy86j/HpXY9NFt6p01UnMXi
n8uWF6ZFnESPfvK6vbPD4hKom9S+dU+6fauVz/WP7g4K6RV3cVVdaU+v6ealPsrweJmytnL564de
6LjAXGn5RYaFmmqkZ254ksv1mqJTRzOYPurdcDpfPMeO9VsAVmaNtilpoNPQ19Lrfy+p4rbvvSSa
uFPFNyrcXaZ+ncUL3ks6Of4LX3sOAY6N/127hGp9o+wQizuAQ+J/xRRruHv5qKHNXrZ/+Ms1/Yvs
+ts1Z8CE9HvBL+cHJYBfIviKg1pMKL6YCvzR+wJwSYD/ZFCsRN8JAd4jwIMbAACIIcAWbgAAIIYA
LgkAAMQQwCUBAIAYArgkAAAQQwCXBAAAYgjgkgAAQAwBXBIAAIghgEsCAAAxxHF03E5EEO0kxNr2
ITZ03LZfWTr+fL2s+jeqis8av3NBb0l4oU6Y8EaJCcU0+idv9Z9VfTUTpe0OaeQJdLl3IZxHvOrX
VP+2eTJy99itk3hs3vFwO0mOEyWdhCDaSYi17UNs6Li5Jg1fP15m5ZX+sUnbVCNiQW9HpEKdKJEa
hc0XYqmn42J7z7JDGXkSXe6nF85DGPECTChgwm+1ycA7Hm4nyjF+4/aeCqL99GYTntebJAtTqT+W
vuXP2X8+UHo/YijG+emM/BmE81hSzRdS6BfEMX7jRj0BBQXR2EF9rk8r5C6LcWKBVmTLkldp1NLA
9vj40lMT5Z5nljZJlHk6TZRToCrMZs51+MXagkQTa2vCnmjvzYnr9ZrgzhLrk83XDlIuy2WYAjpu
AfbquPkdxPaPlt6+v405N3AIZvEz1aU1RX7JM8j91GeJRkmMmqYcm16Y+WF+qaZSFtAs2P7R9njQ
OOJ44fLCLJ4wI0upVsn36Clt/9B5rdX8JhZnSP54m9azO/Ciu7XqhDsqCW/E6UILJYMipiL/Ndw1
MGxfoK/CTc0pq/h8RyfO/cMTg2V81jm/tEXCzERMpKxUF2JUAIfPRGoU4fOvrjc7JU1NtRnoIVTP
iJWnAx29thcuKFFEVYuceKg3IqX6po/DN7TDFyZPRoIAAAV5SURBVKPI8EUgsFeJpiHLNWQyU90M
5UvKdkTf/PqAQSOP0uUy4yBi3d7fYbA4fIJ9SZiisqIkOz6qBl+V9+5hhfP2QLhnzV1d5hmq2iFG
vEhaflUt9++QGdjfprQh32s2WKhGhEOlAKkHN63ub6F16I7euL6jT3oGjJN+Kb3Us9mK4tIsvDdy
2WOTk9gJgCBfPB5E8tUNnRjLPd3fNtDezvEr2LieduvuOLmfqKrUPC4bJlxrq/RG64cWa0PX9r9y
FOUyxQE6brTNPz5pa+5yMM4VlF5KY6xOmp98pW9xa5uqguKFlCU9VkVVtb6Bh88Otrd3t6Mc31HP
TJf+zhgsuaiuwzgoAuGvl3EibPfZOH5xQ32ioTtYRgZLwDrURXdr1YVkGFmczh2eivyhU9tqXued
K6i4lAatjpmH21s9UKN/O1pie3N+nUzMK1KoGcSiY3zM1qPbgvXXLyRHbpQw9lE9g9wTfS13rKRI
UVWGoW6HpePevIuERFHabj2aDF/k80mXrbN5QZinuKSRzo8Omu8/gBMar4n3Pg0fqctB6/YO7b1x
IiDYNzNiNra0um81Xstm7Vx0lwYf5IAO7n5nwneXdNsNX+rM7oDS3IJlyNyu3SLvXgnqTZFeu6F9
JVXyaZGmYGtq0GTcLQUYktF+jUsd/bpRb1rhSArUl9KYhMv5bNa56pZKDtWyscLJbE4Cp6lq/Lqm
CR+XVzpm2m1TK4okAel6vkxypeU1hUGXnBFIcEixtu19XdI+ymUH6LhBbofZ6IAldVq/ti2Ul3WO
3fzl40Fr/vWg2CSUWFRalf8B/SFPXWV3tE3altQfnEW2lha3WOLqmqqgpps4I5JxKBfD9pTRbT/4
onu06kJAIonTQWGpiCXDA8sK56MmbWC45mV92KZrf2iel1WejYOQ5PPXGs8HkuXJLhSJ2jR9Fvua
IvkUGqlRIkw+RFM9I15ZDDZPmpp2Kz49NYnoka7etApFZh8ZvigpmBKN1u8sFGIecUP/bHTBLd6z
9TB+lC6Hz48MTuFYlb6+MNkv2CdK1DU/MlgLxf4iQHs1+ELn1/fpfnsgfhw3WF0pqqYmf9gryxHz
W+q7jYYFyU74D/FLbgW6gV83MCAFuDujpVFD9Malj5pXeMWt2vJAHcouqAOZh7dszHIyLwFQo2Un
MkcTOGxoc9VN0sNSwIdd1s62h8MTr9yHmu0PE2vbB79ymSiCctlB4Kt25wYSKhOGpsiweHxhanEr
+A3ntIAXLBPMEjAh96YHp3VKUgRMz6ShveOJ1blxlBWMw1z0KMV/Q0gqYnNmYplMkl5I2wkfWMJc
KmZxTq343YtnfvRh24363xZVUOuAvyl/MOXxbixuHVrbJYLq2QatekY9mSw/WyG5Imxny2A0KSs9
KXpO26+sPX/V1l7/TEVb8rublg18i5bhiwbKz8SChUJ5Z5MY+PpmmIzVUboctVzgWIO4oRp8vEwR
j1ycnlsPptyrwRfC4bufm2piLytDlBiMTZAELEcArzocq0E1gXApQO+iY2nPDWH/xvUdhZKkOYL3
e7u6k4iSaH2u0MUO+m+/fBc3/8ptdLCn19zTYu5BeedyFcqLcmly9CrbK9a2H/solx2EXy5tl64R
jDAQmMTdQVknGA5VMPRdwusbt6xMjfaWwNA/MND+eADmYjkFisJPZYeIhA9z0SMUPySXkFSE14OT
0Irp5iXT7pOYON2/iZWR7ub7y4mfSIvz+VxabmjN3DEwT9IGHLIjR1M9g3EvQexRamNwoxbnyDJ8
1HXfWIj4/rkjnH6ELuerK5jLREOLQ3enLU9QB2aPBt+u1IfufoSvZlB2yJmIT+xvfQsPSFxFlwJE
9xoctXEjFed95N8AAAD//8+FjVEAAAAGSURBVAMAzFaYnKLpt68AAAAASUVORK5CYII=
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
