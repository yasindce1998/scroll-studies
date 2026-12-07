# The 36 m² Home — Website rebuild prompt

**Scroll / Studies · Vol. 02.01 · Architecture & Interiors**

Rebuild this finished editorial site in an empty directory. A six-meter square puts every furniture decision on the walking route.

## Scroll direction

Desktop: a pinned four-plate scene begins at the top of the scroll rail. Each quarter introduces a new plate; the final portion of each interval crossfades to its successor. Scrolling upward reverses the sequence. At widths below 960 px, heights below 680 px, or with reduced motion, the same illustrated steps open in normal document flow. The interactive activity works in both layouts.

1. **Empty shell** — Start with the walls and door openings. The diagram is a 6 m by 6 m gross footprint, not a measured apartment.
2. **Make room for work** — A shallow desk against the wall leaves the central area free.
3. **Pull up chairs** — In dinner mode the table moves into the center; chairs need clearance when pulled back.
4. **Trace the walk** — Check the path from the entrance past the table to the kitchen. Draw the route with furniture in use.

## Interactive activity: Move in

Switch arrangements and compare where the middle of the room is used. The controls expose Workday, Dinner, Clear route. Keep the accompanying text readout in sync with the illustration.

## Rebuild and verify

1. Use `python3 tools/rebuild.py stories/architecture-interiors/the-36-m2-home/website-prompt.md ./rebuilds/the-36-m2-home` from the collection root, or create the files from the fenced blocks below. Copy the text exactly; decode `base64` blocks into raw bytes. Every block carries a SHA-256. No runtime asset download is required.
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
SHA-256: `3c3cc15aeb7102f3a43123c24445f9fd035cd119793c7bdb8518700f0c1887b3`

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
  --paper: #f4eddf;
  --ink: #263b48;
  --accent: #7a402f;
  --wash: #e1cfb8;
  --mat: #eaddc8;
  --light: #263b48;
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
SHA-256: `e141ef1ad74c985d94459f1a16bee8f9853f4c8fd45dcfaf3a908f89a11d9dc7`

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
  "title": "The 36 m² Home",
  "deck": "A six-meter square puts every furniture decision on the walking route.",
  "layout": "split",
  "visual": "Draw the route first",
  "cover": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#eaddc8\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M53 28L53 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M78 28L78 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 28L103 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M128 28L128 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M153 28L153 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M178 28L178 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M203 28L203 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M228 28L228 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M253 28L253 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M278 28L278 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M303 28L303 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M328 28L328 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M353 28L353 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M378 28L378 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M403 28L403 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M428 28L428 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M453 28L453 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M478 28L478 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M503 28L503 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M528 28L528 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M553 28L553 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M578 28L578 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M603 28L603 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M628 28L628 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M653 28L653 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M678 28L678 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 53L692 53\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 78L692 78\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 103L692 103\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 128L692 128\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 153L692 153\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 178L692 178\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 203L692 203\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 228L692 228\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 253L692 253\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 278L692 278\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 303L692 303\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 328L692 328\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 353L692 353\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 378L692 378\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 403L692 403\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><rect x=\"115\" y=\"70\" width=\"450\" height=\"280\" rx=\"0\" fill=\"#f6eee0\" stroke=\"#263b48\" stroke-width=\"8\"/><path d=\"M360 72V153H563M115 190H254V72M300 350H396\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"128\" y=\"85\" width=\"116\" height=\"84\" rx=\"3\" fill=\"#8cbbbc\" stroke=\"#263b48\" stroke-width=\"2\"/><rect x=\"142\" y=\"95\" width=\"32\" height=\"57\" rx=\"0\" fill=\"#f8ecdb\" stroke=\"#263b48\" stroke-width=\"1\"/><rect x=\"475\" y=\"83\" width=\"80\" height=\"36\" rx=\"0\" fill=\"#ba805c\" stroke=\"#263b48\" stroke-width=\"1\"/><rect x=\"470\" y=\"282\" width=\"76\" height=\"37\" rx=\"0\" fill=\"#99b8ad\" stroke=\"#263b48\" stroke-width=\"1\"/><path d=\"M351 380V312Q351 190 418 175H510\" fill=\"none\" stroke=\"#a33420\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"9 8\"/><text x=\"340\" y=\"45\" fill=\"#263b48\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"middle\">6 m</text><text x=\"602\" y=\"220\" fill=\"#263b48\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"start\">6 m</text><text x=\"115\" y=\"397\" fill=\"#263b48\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">ONE SHELL / THREE ARRANGEMENTS</text></g>",
  "frames": [
    {
      "title": "Empty shell",
      "note": "Start with the walls and door openings. The diagram is a 6 m by 6 m gross footprint, not a measured apartment.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#eaddc8\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M53 28L53 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M78 28L78 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 28L103 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M128 28L128 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M153 28L153 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M178 28L178 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M203 28L203 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M228 28L228 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M253 28L253 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M278 28L278 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M303 28L303 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M328 28L328 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M353 28L353 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M378 28L378 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M403 28L403 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M428 28L428 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M453 28L453 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M478 28L478 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M503 28L503 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M528 28L528 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M553 28L553 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M578 28L578 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M603 28L603 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M628 28L628 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M653 28L653 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M678 28L678 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 53L692 53\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 78L692 78\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 103L692 103\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 128L692 128\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 153L692 153\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 178L692 178\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 203L692 203\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 228L692 228\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 253L692 253\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 278L692 278\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 303L692 303\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 328L692 328\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 353L692 353\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 378L692 378\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 403L692 403\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><rect x=\"115\" y=\"70\" width=\"450\" height=\"280\" rx=\"0\" fill=\"#f6eee0\" stroke=\"#263b48\" stroke-width=\"8\"/><path d=\"M360 72V153H563M115 190H254V72M300 350H396\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"340\" y=\"45\" fill=\"#263b48\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"middle\">6 m</text><text x=\"602\" y=\"220\" fill=\"#263b48\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"start\">6 m</text><text x=\"115\" y=\"397\" fill=\"#263b48\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">ONE SHELL / THREE ARRANGEMENTS</text></g>"
    },
    {
      "title": "Make room for work",
      "note": "A shallow desk against the wall leaves the central area free.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#eaddc8\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M53 28L53 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M78 28L78 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 28L103 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M128 28L128 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M153 28L153 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M178 28L178 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M203 28L203 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M228 28L228 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M253 28L253 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M278 28L278 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M303 28L303 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M328 28L328 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M353 28L353 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M378 28L378 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M403 28L403 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M428 28L428 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M453 28L453 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M478 28L478 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M503 28L503 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M528 28L528 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M553 28L553 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M578 28L578 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M603 28L603 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M628 28L628 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M653 28L653 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M678 28L678 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 53L692 53\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 78L692 78\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 103L692 103\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 128L692 128\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 153L692 153\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 178L692 178\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 203L692 203\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 228L692 228\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 253L692 253\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 278L692 278\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 303L692 303\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 328L692 328\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 353L692 353\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 378L692 378\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 403L692 403\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><rect x=\"115\" y=\"70\" width=\"450\" height=\"280\" rx=\"0\" fill=\"#f6eee0\" stroke=\"#263b48\" stroke-width=\"8\"/><path d=\"M360 72V153H563M115 190H254V72M300 350H396\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"128\" y=\"85\" width=\"116\" height=\"84\" rx=\"3\" fill=\"#8cbbbc\" stroke=\"#263b48\" stroke-width=\"2\"/><rect x=\"142\" y=\"95\" width=\"32\" height=\"57\" rx=\"0\" fill=\"#f8ecdb\" stroke=\"#263b48\" stroke-width=\"1\"/><rect x=\"475\" y=\"83\" width=\"80\" height=\"36\" rx=\"0\" fill=\"#ba805c\" stroke=\"#263b48\" stroke-width=\"1\"/><rect x=\"470\" y=\"282\" width=\"76\" height=\"37\" rx=\"0\" fill=\"#99b8ad\" stroke=\"#263b48\" stroke-width=\"1\"/><rect x=\"132\" y=\"282\" width=\"130\" height=\"44\" rx=\"0\" fill=\"#dcc29f\" stroke=\"#263b48\" stroke-width=\"2\"/><circle cx=\"196\" cy=\"261\" r=\"15\" fill=\"#556f78\" stroke=\"none\" stroke-width=\"1\"/><text x=\"340\" y=\"45\" fill=\"#263b48\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"middle\">6 m</text><text x=\"602\" y=\"220\" fill=\"#263b48\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"start\">6 m</text><text x=\"115\" y=\"397\" fill=\"#263b48\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">ONE SHELL / THREE ARRANGEMENTS</text></g>"
    },
    {
      "title": "Pull up chairs",
      "note": "In dinner mode the table moves into the center; chairs need clearance when pulled back.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#eaddc8\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M53 28L53 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M78 28L78 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 28L103 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M128 28L128 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M153 28L153 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M178 28L178 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M203 28L203 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M228 28L228 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M253 28L253 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M278 28L278 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M303 28L303 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M328 28L328 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M353 28L353 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M378 28L378 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M403 28L403 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M428 28L428 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M453 28L453 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M478 28L478 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M503 28L503 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M528 28L528 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M553 28L553 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M578 28L578 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M603 28L603 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M628 28L628 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M653 28L653 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M678 28L678 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 53L692 53\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 78L692 78\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 103L692 103\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 128L692 128\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 153L692 153\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 178L692 178\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 203L692 203\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 228L692 228\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 253L692 253\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 278L692 278\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 303L692 303\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 328L692 328\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 353L692 353\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 378L692 378\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 403L692 403\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><rect x=\"115\" y=\"70\" width=\"450\" height=\"280\" rx=\"0\" fill=\"#f6eee0\" stroke=\"#263b48\" stroke-width=\"8\"/><path d=\"M360 72V153H563M115 190H254V72M300 350H396\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"128\" y=\"85\" width=\"116\" height=\"84\" rx=\"3\" fill=\"#8cbbbc\" stroke=\"#263b48\" stroke-width=\"2\"/><rect x=\"142\" y=\"95\" width=\"32\" height=\"57\" rx=\"0\" fill=\"#f8ecdb\" stroke=\"#263b48\" stroke-width=\"1\"/><rect x=\"475\" y=\"83\" width=\"80\" height=\"36\" rx=\"0\" fill=\"#ba805c\" stroke=\"#263b48\" stroke-width=\"1\"/><rect x=\"470\" y=\"282\" width=\"76\" height=\"37\" rx=\"0\" fill=\"#99b8ad\" stroke=\"#263b48\" stroke-width=\"1\"/><rect x=\"270\" y=\"228\" width=\"148\" height=\"62\" rx=\"12\" fill=\"#dcc29f\" stroke=\"#263b48\" stroke-width=\"2\"/><circle cx=\"298\" cy=\"209\" r=\"12\" fill=\"#556f78\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"298\" cy=\"307\" r=\"12\" fill=\"#556f78\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"348\" cy=\"209\" r=\"12\" fill=\"#556f78\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"348\" cy=\"307\" r=\"12\" fill=\"#556f78\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"397\" cy=\"209\" r=\"12\" fill=\"#556f78\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"397\" cy=\"307\" r=\"12\" fill=\"#556f78\" stroke=\"none\" stroke-width=\"1\"/><text x=\"340\" y=\"45\" fill=\"#263b48\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"middle\">6 m</text><text x=\"602\" y=\"220\" fill=\"#263b48\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"start\">6 m</text><text x=\"115\" y=\"397\" fill=\"#263b48\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">ONE SHELL / THREE ARRANGEMENTS</text></g>"
    },
    {
      "title": "Trace the walk",
      "note": "Check the path from the entrance past the table to the kitchen. Draw the route with furniture in use.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#eaddc8\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M53 28L53 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M78 28L78 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 28L103 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M128 28L128 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M153 28L153 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M178 28L178 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M203 28L203 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M228 28L228 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M253 28L253 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M278 28L278 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M303 28L303 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M328 28L328 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M353 28L353 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M378 28L378 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M403 28L403 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M428 28L428 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M453 28L453 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M478 28L478 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M503 28L503 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M528 28L528 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M553 28L553 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M578 28L578 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M603 28L603 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M628 28L628 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M653 28L653 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M678 28L678 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 53L692 53\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 78L692 78\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 103L692 103\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 128L692 128\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 153L692 153\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 178L692 178\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 203L692 203\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 228L692 228\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 253L692 253\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 278L692 278\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 303L692 303\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 328L692 328\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 353L692 353\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 378L692 378\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 403L692 403\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><rect x=\"115\" y=\"70\" width=\"450\" height=\"280\" rx=\"0\" fill=\"#f6eee0\" stroke=\"#263b48\" stroke-width=\"8\"/><path d=\"M360 72V153H563M115 190H254V72M300 350H396\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"128\" y=\"85\" width=\"116\" height=\"84\" rx=\"3\" fill=\"#8cbbbc\" stroke=\"#263b48\" stroke-width=\"2\"/><rect x=\"142\" y=\"95\" width=\"32\" height=\"57\" rx=\"0\" fill=\"#f8ecdb\" stroke=\"#263b48\" stroke-width=\"1\"/><rect x=\"475\" y=\"83\" width=\"80\" height=\"36\" rx=\"0\" fill=\"#ba805c\" stroke=\"#263b48\" stroke-width=\"1\"/><rect x=\"470\" y=\"282\" width=\"76\" height=\"37\" rx=\"0\" fill=\"#99b8ad\" stroke=\"#263b48\" stroke-width=\"1\"/><path d=\"M351 380V312Q351 190 418 175H510\" fill=\"none\" stroke=\"#a33420\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"9 8\"/><text x=\"340\" y=\"45\" fill=\"#263b48\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"middle\">6 m</text><text x=\"602\" y=\"220\" fill=\"#263b48\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"start\">6 m</text><text x=\"115\" y=\"397\" fill=\"#263b48\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">ONE SHELL / THREE ARRANGEMENTS</text></g>"
    }
  ],
  "demoTitle": "Move in",
  "demoIntro": "Switch arrangements and compare where the middle of the room is used.",
  "control": "Floor plan",
  "options": [
    {
      "title": "Workday",
      "note": "Desk at the perimeter; the middle stays free.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#eaddc8\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M53 28L53 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M78 28L78 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 28L103 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M128 28L128 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M153 28L153 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M178 28L178 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M203 28L203 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M228 28L228 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M253 28L253 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M278 28L278 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M303 28L303 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M328 28L328 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M353 28L353 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M378 28L378 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M403 28L403 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M428 28L428 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M453 28L453 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M478 28L478 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M503 28L503 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M528 28L528 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M553 28L553 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M578 28L578 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M603 28L603 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M628 28L628 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M653 28L653 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M678 28L678 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 53L692 53\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 78L692 78\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 103L692 103\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 128L692 128\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 153L692 153\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 178L692 178\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 203L692 203\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 228L692 228\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 253L692 253\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 278L692 278\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 303L692 303\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 328L692 328\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 353L692 353\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 378L692 378\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 403L692 403\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><rect x=\"115\" y=\"70\" width=\"450\" height=\"280\" rx=\"0\" fill=\"#f6eee0\" stroke=\"#263b48\" stroke-width=\"8\"/><path d=\"M360 72V153H563M115 190H254V72M300 350H396\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"128\" y=\"85\" width=\"116\" height=\"84\" rx=\"3\" fill=\"#8cbbbc\" stroke=\"#263b48\" stroke-width=\"2\"/><rect x=\"142\" y=\"95\" width=\"32\" height=\"57\" rx=\"0\" fill=\"#f8ecdb\" stroke=\"#263b48\" stroke-width=\"1\"/><rect x=\"475\" y=\"83\" width=\"80\" height=\"36\" rx=\"0\" fill=\"#ba805c\" stroke=\"#263b48\" stroke-width=\"1\"/><rect x=\"470\" y=\"282\" width=\"76\" height=\"37\" rx=\"0\" fill=\"#99b8ad\" stroke=\"#263b48\" stroke-width=\"1\"/><rect x=\"132\" y=\"282\" width=\"130\" height=\"44\" rx=\"0\" fill=\"#dcc29f\" stroke=\"#263b48\" stroke-width=\"2\"/><circle cx=\"196\" cy=\"261\" r=\"15\" fill=\"#556f78\" stroke=\"none\" stroke-width=\"1\"/><text x=\"340\" y=\"45\" fill=\"#263b48\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"middle\">6 m</text><text x=\"602\" y=\"220\" fill=\"#263b48\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"start\">6 m</text><text x=\"115\" y=\"397\" fill=\"#263b48\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">ONE SHELL / THREE ARRANGEMENTS</text></g>"
    },
    {
      "title": "Dinner",
      "note": "Central table, with seating on both long edges.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#eaddc8\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M53 28L53 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M78 28L78 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 28L103 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M128 28L128 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M153 28L153 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M178 28L178 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M203 28L203 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M228 28L228 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M253 28L253 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M278 28L278 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M303 28L303 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M328 28L328 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M353 28L353 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M378 28L378 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M403 28L403 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M428 28L428 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M453 28L453 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M478 28L478 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M503 28L503 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M528 28L528 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M553 28L553 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M578 28L578 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M603 28L603 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M628 28L628 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M653 28L653 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M678 28L678 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 53L692 53\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 78L692 78\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 103L692 103\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 128L692 128\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 153L692 153\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 178L692 178\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 203L692 203\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 228L692 228\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 253L692 253\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 278L692 278\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 303L692 303\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 328L692 328\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 353L692 353\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 378L692 378\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 403L692 403\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><rect x=\"115\" y=\"70\" width=\"450\" height=\"280\" rx=\"0\" fill=\"#f6eee0\" stroke=\"#263b48\" stroke-width=\"8\"/><path d=\"M360 72V153H563M115 190H254V72M300 350H396\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"128\" y=\"85\" width=\"116\" height=\"84\" rx=\"3\" fill=\"#8cbbbc\" stroke=\"#263b48\" stroke-width=\"2\"/><rect x=\"142\" y=\"95\" width=\"32\" height=\"57\" rx=\"0\" fill=\"#f8ecdb\" stroke=\"#263b48\" stroke-width=\"1\"/><rect x=\"475\" y=\"83\" width=\"80\" height=\"36\" rx=\"0\" fill=\"#ba805c\" stroke=\"#263b48\" stroke-width=\"1\"/><rect x=\"470\" y=\"282\" width=\"76\" height=\"37\" rx=\"0\" fill=\"#99b8ad\" stroke=\"#263b48\" stroke-width=\"1\"/><rect x=\"270\" y=\"228\" width=\"148\" height=\"62\" rx=\"12\" fill=\"#dcc29f\" stroke=\"#263b48\" stroke-width=\"2\"/><circle cx=\"298\" cy=\"209\" r=\"12\" fill=\"#556f78\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"298\" cy=\"307\" r=\"12\" fill=\"#556f78\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"348\" cy=\"209\" r=\"12\" fill=\"#556f78\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"348\" cy=\"307\" r=\"12\" fill=\"#556f78\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"397\" cy=\"209\" r=\"12\" fill=\"#556f78\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"397\" cy=\"307\" r=\"12\" fill=\"#556f78\" stroke=\"none\" stroke-width=\"1\"/><text x=\"340\" y=\"45\" fill=\"#263b48\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"middle\">6 m</text><text x=\"602\" y=\"220\" fill=\"#263b48\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"start\">6 m</text><text x=\"115\" y=\"397\" fill=\"#263b48\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">ONE SHELL / THREE ARRANGEMENTS</text></g>"
    },
    {
      "title": "Clear route",
      "note": "Dashed path shows one possible walk from the door.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#eaddc8\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M53 28L53 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M78 28L78 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 28L103 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M128 28L128 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M153 28L153 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M178 28L178 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M203 28L203 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M228 28L228 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M253 28L253 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M278 28L278 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M303 28L303 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M328 28L328 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M353 28L353 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M378 28L378 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M403 28L403 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M428 28L428 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M453 28L453 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M478 28L478 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M503 28L503 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M528 28L528 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M553 28L553 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M578 28L578 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M603 28L603 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M628 28L628 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M653 28L653 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M678 28L678 412\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 53L692 53\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 78L692 78\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 103L692 103\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 128L692 128\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 153L692 153\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 178L692 178\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 203L692 203\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 228L692 228\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 253L692 253\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 278L692 278\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 303L692 303\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 328L692 328\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 353L692 353\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 378L692 378\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 403L692 403\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><rect x=\"115\" y=\"70\" width=\"450\" height=\"280\" rx=\"0\" fill=\"#f6eee0\" stroke=\"#263b48\" stroke-width=\"8\"/><path d=\"M360 72V153H563M115 190H254V72M300 350H396\" fill=\"none\" stroke=\"#263b48\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"128\" y=\"85\" width=\"116\" height=\"84\" rx=\"3\" fill=\"#8cbbbc\" stroke=\"#263b48\" stroke-width=\"2\"/><rect x=\"142\" y=\"95\" width=\"32\" height=\"57\" rx=\"0\" fill=\"#f8ecdb\" stroke=\"#263b48\" stroke-width=\"1\"/><rect x=\"475\" y=\"83\" width=\"80\" height=\"36\" rx=\"0\" fill=\"#ba805c\" stroke=\"#263b48\" stroke-width=\"1\"/><rect x=\"470\" y=\"282\" width=\"76\" height=\"37\" rx=\"0\" fill=\"#99b8ad\" stroke=\"#263b48\" stroke-width=\"1\"/><path d=\"M351 380V312Q351 190 418 175H510\" fill=\"none\" stroke=\"#a33420\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"9 8\"/><text x=\"340\" y=\"45\" fill=\"#263b48\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"middle\">6 m</text><text x=\"602\" y=\"220\" fill=\"#263b48\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"start\">6 m</text><text x=\"115\" y=\"397\" fill=\"#263b48\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">ONE SHELL / THREE ARRANGEMENTS</text></g>"
    }
  ],
  "sources": [],
  "method": "The plates are original illustrations made for this edition.",
  "audio": null,
  "table": null,
  "lab": null,
  "category": "Architecture & Interiors",
  "volume": "02",
  "issue": "01"
};
```

## File: `tests/behavior.json`
SHA-256: `13cabd8850aa677ccfb31bde58e967c2cfea57a5cc2d4f4d3298a19e97c631c7`

```json
{
  "frames": [
    "Empty shell",
    "Make room for work",
    "Pull up chairs",
    "Trace the walk"
  ],
  "options": [
    "Workday",
    "Dinner",
    "Clear route"
  ]
}
```

## File: `index.html`
SHA-256: `204f65c31885c7b36a0fa45e81e3be6e61b82d5ecf7cf2971f9bc278cbae9641`

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#f4eddf" />
  <meta name="description" content="A six-meter square puts every furniture decision on the walking route." />
  <title>The 36 m² Home — Scroll / Studies</title>
</head>
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>
</html>
```

## File: `package.json`
SHA-256: `790395c1bb4d87a3dec5095b391a9359bc8a0b9e97fc01dfe2bce806b9b48ff6`

```json
{
  "name": "scroll-studies-the-36-m2-home",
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
SHA-256: `d8515917cead38c8e73e4ddf96aaf65e64ae1cd5b24a6fd39d9269ff2747712a`

```json
{
  "name": "scroll-studies-the-36-m2-home",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "scroll-studies-the-36-m2-home",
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
SHA-256: `207c7337a2eac57c447513182f280dce399142e6434b10b820c44e3208de055a`

```base64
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
oHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACge
AQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8AB
AAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAA
AAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAA
QPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8
Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4AD
AAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAA
AAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAA
gOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4
BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEH
AAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAA
AAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAA
AMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDx
CDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIO
AAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAA
AAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAA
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
zAiXDoWoL84+aLrlNUG2ytMb126yrXr2qfDxq1Y/LVZ/uMvUotWHGXybSgrMZXYBAAAAAEBv3Mvn
zMtydvx0mWnpgkeSorQ3xpzxC5+07Gf2iyt3HKy55ROtpaYS33FPPfdouG6I1tdDpbw2ZI2f/zA/
VV7ZzaEm7Lk7UjdmVkgPlJQ6ohDhErZzH237VAoFVLZDBTMN8Rrh5hOgVQtt+KT4tlF4VAEpS16a
5bilDG7rZBEyJsrnkLHT2CL2pos1Usji4egS8pyIL60rKT5ZUGw6aGy69WAZivC4ceHOMi9m7d6Y
aZbijNTtn8VHzYtVCb/I2FjfvPSbC19IfTd1l1Fa6aUSkxDqrPRzk54YKYKjJ8X4m0qiY53lNObu
P3mx25zCViNlHO+I5c8/FTV+1coFYv2f6pOf/nVcxYYXN6Yy+CgAAAAAoHfu8YsCLMbs1auyVyu9
DFFh8QlTUqYbgqVHdeOSoj47mHWreUPcYxY9/07yyC7G4VUpOs7PU1dSegdmV224dLHG2bC3tzS3
RQMqDzeVYxzTa5uk8g7WdRzrW+XV1bjITXlpO9N0c1PCvfUxk/Qx0iNJ0v+r8na+siGzoOspY5Se
bQOXCHuVua7eecvWUGeRFla1rUUhbjyxuqK4pl0A0XBh735jykiDm++YlARDQZze2XmkKL3wUs+H
qMa0cf079cuffyEqdtUqrwOVrpnrCwAAAABw/7iHAw6FxkfYapxTe9jrjPl5xoLTFvXKNXFSNOCh
VTuiCputi64FqpAxTyU60w2r8aO3UlPzK5r1Mz5Y92h4F3MP25tvK95o7mmBLku1NTRJT/QUor4g
dcHqrJJeXL5hKz2xbvmJzXp9lE4XnxAXHz0yWCX8YhJmhR8tyLd3tRn2+oa2cpV+Oi9pXRbHBDFe
2rb0xNZUb2u59Xa2lORkHkkxTPP1iJ3zWLjGEVJczD+aVyl6pca0dd2btmXPL4uRShD385Q0AAAA
AIDbcO8OMqoMfGrVrz793fOvP5c4J2Hc1InjZiXPXhjd1vGh7mJ1W/DRVNXWH0E9JNjnxgCiHqq2
LKOhPLe4wmJ3j5oS21W68TX2Jsu1dMAr2N/r1s9osVW3XSSi9PTXanvdWaHefLKg2nHDMypp6Uy9
84mKoMhx8xY9/c6LMaFdlKOImpnyyqwwldl0MCtr3bp31u4vdz7u7uym0eVmtJQUmC46bwUnzF6a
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
```

## File: `reference/1440x900-scene.png`
SHA-256: `fbf0a77a7c78394d8e56cda07abcb904ec1fff422589b52ec345d22c81a7f417`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdDUBT56H/8QdIQggB
AgRNEAEFWxS0orbQDpxvqy9lq91a1023a1272m59uf+5e2/d1tpua/fivXd1W2fX1Xo33Tp10260
aqutrbSFVcUqKFVQQBSEAAFCCEkg/wOoVctLwBzkwPfTzIWck5OTJ2/P8zvPeR5VdUmuAAAAAAAA
UDJ/AQAAAAAAoHAEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSP
gAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AA
AAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAA
AACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAA
oHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACge
AQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8AB
AAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAA
AAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAA
QPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8
Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4AD
AAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAA
AAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAA
gOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4
BBwAAAAAAEDxCDgAABAAAABQOgIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPg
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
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
AACCJ+AAAAAAgifgAAAAAIIn4AAAAACCJ+AAAAAAgifgAAAAAIIn4AAAAACCJ+AAAAAAgifgAAAA
AIIn4AAAAACCJ+AAAAAAgifgAAAAAIIn4AAAAACCJ+AAAAAAgifgAAAAAIIn4AAAAACCJ+AAAAAA
gifgAAAAAIIn4AAAAACCJ+AAAAAAgifgAAAAAIIn4AAAAACCJ+AAAAAAgifgAAAAAIIn4AAAAACC
J+AAAAAAgifgAAAAAIIn4AAAAACCJ+AAAAAAgifgAAAAAIIn4AAAAACCJ+AAAAAAgifgAAAAAIIn
4AAAAACCJ+AAAAAAgifgAAAAAIIn4AAAAACCJ+AAAAAAgifgAAAAAIIn4AAAAACCJ+AAAAAAgifg
AAAAAIIn4AAAAACCJ+AAAAAAgifgAAAAAIIn4AAAAACCJ+AAAAAAgifgAAAAAIIn4AAAAACCJ+AA
AAAAgifgAAAAAIIn4AAAAACCJ+AAAAAAgifgAAAAAIIn4AAAAACCJ+AAAAAAgifgAAAAAIIn4AAA
AACCJ+AAAAAAgifgAAAAAIIn4AAAAACCJ+AAAAAAgifgAAAAAIIn4AAAAACCJ+AAAAAAgifgAAAA
AIIn4AAAAACCJ+AAAAAAgifgAAAAAIIn4AAAAACCJ+AAAAAAgifgAAAAAIIn4AAAAACCJ+AAAAAA
gifgAAAAAIIn4AAAAACCJ+AAAAAAgifgAAAAAIIn4AAAAACCJ+AAAAAAgifgAAAAAIIn4AAAAACC
J+AAAAAAgifgAAAAAIIn4AAAAACCJ+AAAAAAgifgAAAAAIIn4AAAAACCJ+AAAAAAgifgAAAAAIIn
4AAAAACCJ+AAAAAAgifgAAAAAIIn4AAAAACCJ+AAAAAAgifgAAAAAIIn4AAAAACCJ+AAAAAAgifg
AAAAAIIn4AAAAACCJ+AAAAAAgifgAAAAAIIn4AAAAACCJ+AAAAAAgifgAAAAAIIn4AAAAACCJ+AA
AAAAgifgAAAAAIIn4AAAAACCJ+AAAAAAgifgAAAAAIIn4AAAAACCJ+AAAAAAgifgAAAAAIIn4AAA
AACCJ+AAAAAAgifgAAAAAIIn4AAAAACCJ+AAAAAAgifgAAAAAIIn4AAAAACCJ+AAAAAAgifgAAAA
AIIn4AAAAACCJ+AAAAAAgifgAAAAAIIn4AAAAACCJ+AAAAAAgifgAAAAAIL3/wEAAP//wn7SbQAA
AAZJREFUAwD089omoT6PfwAAAABJRU5ErkJggg==
```

## File: `reference/390x844-demo.png`
SHA-256: `b890f3cdc8454b5c5a3869aa37ea59b1c670c8b13a40f64d376610d87d874a49`

```base64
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
rkJggg==
```

## File: `reference/README.md`
SHA-256: `7a05183b09fd37666faf9e4a80d4434317b459ab124dab9f040545cbb7cae713`

```markdown
# The 36 m² Home — screenshot references

Headless Chromium 159.0.8154.6 on Linux; device scale 1, en-US, light color scheme.

- `1440x900-hero.png`: desktop opening.
- `1440x900-scene.png`: desktop plate 03 at 62% progress.
- `390x844-demo.png`: mobile activity with its second comparison selected.
```
