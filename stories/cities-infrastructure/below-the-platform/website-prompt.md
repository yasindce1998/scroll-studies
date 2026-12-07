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
SHA-256: `3717e141feda81568fbed5b56518ea133092ec6f501c30e3c9e3666208b1c729`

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
SHA-256: `5cbf3dcbaed702d036c9454f2f90aaa9ee9df6dcfa9790bf5007b31146566e73`

```json
{
  "name": "scroll-studies-below-the-platform",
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
SHA-256: `79801cb1b6a925a1a94ef4f0a291263f3be107676ffd78efa233b158965c2675`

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
SHA-256: `8887d0f643b757ad3256e5d5f31c725f09e74c36e440aba4a5104b1f329d8c40`

```base64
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
```

## File: `reference/1440x900-scene.png`
SHA-256: `525dc831da3f53a9409003c8c88546255e9062f924c73ca674c72a439cd567e5`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdCUCUdeL/8e/AXMBw
DIJ4gBWYCpZYHuRNm5ilHdpa2XaYtZX1z21/q9tutnatbWW7W9ZWummWlpabtqWbqZVHapgWUIJH
UAEeOAjCDMfMcPy/A4h4MDNcjzzwfu3kwvCdeWae73N9P8/zfL/a3sOuFAAAAAAAAGrmIwAAAAAA
AFSOgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADV
I+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4
AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAA
AAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAA
AKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACq
R8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFw
AAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAA
AAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAA
AFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABU
j4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPg
AAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAA
AAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAA
AKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACo
HgEHAAACAAAAakfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUI
OAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4A
AAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4ADAAAA
AACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAA
qkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoR
cAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwA
AAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAA
AABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAA
VI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj
4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgA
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
AQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1tAIAgDYQHByk1Wqrq6uFgnx9fSsrK4WylJ+opkZV
VZVQkI+vT3VVtZor1MtPrvH19VG4Qn00PkIjFK7Qmnlb5fVsaR1aX21FZYVQkFxT5OytrFK2Qn18
5Hytqu7wFaqpmajCFepTs/VTuEJ9Xds+pStUW7MhUrhCfRTfnckKbaOtn6axP6h/d3aK/BYnThQp
/F3aOQIOAECbqEk3qhwOp1BQgCnA7rBXVSp3GCoPWXQ6XVlZmVCQXq/TaHwdDodQkJ+fn2wlOp2K
VqhJVqjdrmTLX1aoVqd1lJULBRkMelGtUXhl8ffXyhlbUaFc61S2S/V6vbO8Qsljcbkh8tX7OsoV
nbcGo0F+R6W3fgE6OUUlW6cyx5HborIyRb+m3N7KKlV43hqNvudjd6Y/T7szRbd+cpsgMw6F5+35
252VV1WRRLQ5Ag4AQJuQbSd59GCzlQgFBQQElJWWK3nUotfpjEaDwl9THifJ+EjhicrDUJk1lJYq
F+XI03rym5aUlCrZZjPIsEGvV3jeyoaibPwrPFGj0Vhebi8vV64xI79mQIB/SUmJkof4fn5GX62v
wvNWNhTlBlDhifr7+8natNuVyz1leCQnqvjX9NdolN7kyma/bIHLRVcoqNPszlwLUqfZnZUpf5Fp
J0QfHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKge
AQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8AB
AAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAA
AAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAA
QPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9
Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACqp+k97EoBAEBrCw/r
4qv1FQAAAGgD1dXVFkt+VVW1wElaAQBAG6iorHQ4nWWlZUJB5lCz1WqtcFYIpWh12sDAwMKCQqEg
P38/X19fm9UmFBQUFGh3OO3l5UIxGk1oaMiJE8VVlZVCKTq9PiDA70RhkVCQf4C/RqMpsZUIBQWH
BJeVlTnsDqEUjY+P2RxcWFhUXVUllGKQ/AzFJ4qFggJMAVXV1WUlpUJBIeaQkpISp8MplCIj7ODg
oIKCE7KNJZRi9DPqdDprsVUoyBRoqqyolOuLUNB52p2ZCmWFKuj87M6CA+12h73cLhTTZrszuakh
3TgDAQcAoK1U1mQcQllOZ4VT6YlWK/w19ZV62R5WeKLyKKqyskLJiWo0rn9lbVYqGHDIRrhsrCk8
b41VVcpXqDzvV1Gh6Brq4+O6M9rpdCh5OC4b4fpqvcLz1q/KRfGtn6xQRddQbU2u4XAol5G5JqrT
abXa87CydJbdmegUu7OqaoWPT87L7qzTog8OAAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAA
AAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAA
QPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9
Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4AD
AAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAA
AAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAA
gOppBQAAbcPX11ev0wll6XRajVCOVif3pBqFv6acsT4+PgpP1Eej8fXVKjpRjasmdTqd/LZCKVqt
Vk5W6XnrI+eu0kuRnKJWq+gaqqmpR51OX11VJZSi9dUqP29lhQrFJypnsFx6q6uqhVJ8tb7yX71e
L6qVm6hcaM/PytJZdmeiU+zOfDRKH5+02e6sWlQ7nRUCDWh6D7tSAADQ2sLDutQe/gIAAKDVVVVV
5+fnVymYbLZ/XMEBAGgTFZWVZeXlNluJUFBERNeCgkKn0ymUIk8BmUND8vIsQkEmU4A8VXviRJFQ
UGiouby8vLS0TChFnvGSFWqxHK+srBRKMRgMQUGBFku+UJCcojxFXFRULBQUFtZFrp6yToVS5Hna
rl3Djh2zKHks7udn9A/wP55fIBQUHBxUVVVltdqEguS8lYuQ3e4QSpFbobCw0KNHjwkF+fv7G40G
uZ0XCjKbQxwOZ0kJu7PWx+4MrY4+OAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSP
gAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AA
AAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQGkxZiAAAEABJREFUPQIOAAAAAACgegQc
AAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAA
AAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKqnFWpiHPuH
370+zuz60WHNzNi7dPmm1Wk2h/xVF37XvJmPxx6Z/7tFi7IqznhZYL8xy+dfE6cv2/righkbC2vL
3zd/5uxYXcNimWv+NeWNHGtA91nzf3d/zKnn7alrrp+TnOV0+9ECwm+dOXV2Yo8g27GNy1Y8+tER
q+tZbXTSlNdmxsfohbAVpqelvrJ406bcCuH19x36wH2vD85+ZPZH2wqbMfWTdOG3PvHgM0P86r6g
AAAAAACgo1FXwFHLmflNepY+PCH+imeiAh2zV6z2EBlow2OiI/VOu/CLHdw9aHNhviuqsKZs3L4i
M7Bn/IDRUbrcb/ZsyyvL3F1oP/Uqa/LmvVk2+UNFcdbhYuGeNn7ClMcTe9hzstIDopPumZKVtejF
tHL5fFiM2VCQnZxlFRG9EoYnPi0OZzybdsgpvKGPiJ46zJy1ZVVKYfOmXvfX6MTxM4f4CQAAAAAA
Oi41Bhy2XR+tmZuqnfzYH54f3mNgN62HgENnjB3cw3A0fXVe9OSY6FhTuutqCGf5rnXrdwnjqIej
R0dpUzZ+OneL7fSJHF697KPVucIrAeFJid0Ntr1zn1yRHDNl1WPxY4f3WJgmU43yXW+8duUbriJh
gycuf2JkuE5nEF7SxgxOSNBnL9hgsTZz6i76yD4P395HZB4rjukqAAAAAADooNQYcLjoQ3sMjPIT
orDY5umOD1OPUdHG4qy9GzMCJ9wRnRCh3VboxU0iph6T77hxoCv0KE/ZuHn1vnJ3H8ZkjjbrRGGh
iI1PEIWHHCI60hyuE9aaKzXChk35+MlB4UJYMr6auyQ1y7vLN0RA9wkTetl3r/B4S4u7qetMSbdc
N9qZNm+NeHgWAQcAAAAAoMNSY8Bhnjrvyak1P9kzUjfmeGj/B0ZFDwzVFe/zCxdldn3UwH5m/T6L
Q3gUmJB4RYLrh7LorOS1+8rdvUQXGGQSoiRw1KT42LwDdiEMJmP9lRrFOXtXbzCOGtw/LnbQ1MF7
tmYd8aYXjLABV0yIKFz3Rna+x6KNTz1s8NiHh4utCzYlO8Y8LAAAAAAA6LBU2gdH2q68Mnte9tqN
aakl7gtro/tFR+qFIXHS84mu3w3x3cPXWTz3gmHb/+jv3vL2FhVnWbEr/yhcOnteRsSIdwcPsjsq
6rvzcOSmv/j39AURfZ5+YfpNExIGbvTUY6ikM4+d0MeQsX51RrnwqLGpu94kPkYUZg0e87A5Olw+
M2Dk1MGfLN1t8yLfAQAAAABATVTaB8cnc3d70fIXrqsbYgeEG2xZC9/4KsXhN/aWG2+K7htrSjvk
MWJoCofDli/f0BweY9bmR/XqqRfFeYXFrgxFG2gW9sIKGSg4bGWue0YC/IL0nt8wMDZhamzF1hf3
e3M/S6NT1wmhd91rkzSuR13RmPgJA75aQcABAAAAAOhw1NoHx7npw5PumBhZ4PrRnpO2cF1WcWj3
0TF+9py96zanZziN9gFjbpoYlRBl3FToKR851QdHRXFW6tINOflusobCwxtTj02d2H/Ok9NzA6LD
ReGHOw67bi0JCL9/3n1T9ZaUTEtxQFRSlChOzcooEJ6YEpLiIvNS56XZhDcam7qzcOUfn1pZUyRs
2I2rnrzCvuZfty9hmFgAAAAAQAfUsQIO4Tdw+BUDa3/MLFy9LktE9YkNFZbdRyyueKL80D5L8cQ+
Qweb9WlHPF3FUN8Hh7CnWlbLgMNd4fLk5R/ND73x/uHRcbZjW99f+8rummzCYc3ILBTjeo2O6iVs
hSmbP1mwZI/HizL0kX2nDvZLWb4nxcPdN56mDgAAAABAp6HpPexKgXZEGz/9viVjLI/+cdWmPAEA
6hUaahai2uHwcuyo1hFgCigrK6uqrBJK8fX1NRqNJSXeZtKtQq/X+fj4lpd7d7dmK/Hz86uoqHA6
Fa1QkymgtLSsqkrRCjUYDaUlpUJBBoNeHpLZ7XahIH9/P7l6yjoVStFoNAEB/iUlpdXV1UIpWq1W
ri9yKRIKkotQdZXc+il6T7Cct+Xl9srKSqEUHx8fuRTZbIpu/XQ6nVbrW1am6NZPbuSrqirZnbUF
vV4vF6ROszsrrapq5a2f3JyWKLvDav862BUc6qczGvKyFi7Zk0y6AUDlZGNGHrXo9RqhIDkxnVZX
7atc80nj4jpEEwry9fWRc1fhicrvKQ9/Xd9WWbI900rtYa/exEfjoxEa2SQWCpJxlaYmtxIKklUp
G4o+PkpWqGtaskK9rItWIbdC8psqPG/lbK3WKF2hcvbKNEduHIRS5FZIiNqtn5IV6luz9VN4DfWp
2c4LJZ3cnSkXcGhcWz+ll9ua3VkbraGNbtzO6+5MtK6q6ipNqUbJ1Lj9I+BoZ5y2XevW7xIAoHry
rLvd7lT45F5ERNfiYquSp2X0Op05NKSgoFU7r/ZEngiSLZkTJ4qEgkJDzfIkm5JnwuXBp6xQ+TWV
PCltMBiCggILCk4IBckpykPtoqJioaCwsC42W6mSJ05lK7Fr17ATJ060+jlMN/z8jP4B/gpXaHBw
kNwAWq2K3jIs563NZrPblbtsRG6FwsJCFd76+fv7G40GhSvUbA5xOJwKX9pw/nZnis7bTrY7K1Zy
d9ZpKZfyAgAAAAAAtBECDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAA
AKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDq
EXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4ADAACgCQKCTV0v6Kb3MwgA7Vt4VNeQiFABoNPQ
CgAAAHgS2iNs5K8Tu114KtooKSrJ2Z/91X82l1tLBYB2Y+jE4X2HxgaHh9Q/Y8k5tnv9rsxv9wsA
HRoBBwAAgFsazWVjBydcP1yrPe3AKSA4oN/Q2AviLvz8nfU/f58lAJxvMtQY/9uJ4VERZzwfHtX1
mt9OPPBN780rNjrKHAJAB8UtKgAAAO4MnThsxOTRZ6Qb9fxMfhMfnNSr/0UCwHklV8Ypf/rN2elG
vT5D+t0w89cyshQAOigCDgAAgEaF94oYPD7BY7Gxd11t8DcKAOdP0t3XGj2thhEXdh80bogA0EER
cAAAAJybr853/L0TfXw8Hy/5BwaMufUqAeA8iR1+Sa+4C70pOWTiMHM3eh4FOiYCDgAAgHPr0Tuy
YT+F7vUZ0k+r1wkA50P/EZd6WVKr1co0RADoiAg4AAAAzi0gOKBJ5U3mQAHgfPAPNnlfOCCkCYUB
qAijqKA1zbx97MN3jHVf5oaHFqT/eFh0Akv/ds+Iyy92UyC/0Drs1nkCANBe+Zn8m1TeP8j/RF6B
AKA4v0A/7wsHBDUtuwSgFuoOOC7sGdb7gq7el/85N//H7GOiBeJ69+jR1dtLVaUfDh46aikSAABA
hTTapl3r6uPL6AzA+eFNXzn1ND5cxg50TOoOOK4dM+D3d43zvnxKRvaUR14TLfDKnN/06tHF+/Kz
nn//v198JwAAAAAAQFvqXLeoDIztFd83KnV/jmiW8aMuaVK6ARUZculFSSP6uy/z7sc7fzl8XAAA
AAAA2p9O1wfHnTeO+MPzK0WzTJ1whUAH1b93j7snjXRf5svkDAIOAAAAAGifOt3tZ1eP7B/arG6T
o6PChw2MEQAAAAAAoP3pdAGHQa+74/rmXIhx769HazT0HAYAAAAAQHvUGTsQvuWahKZGFUGBfteO
HiAAAAAAAEC71BkDjvDQwBuuuqxJL7ltwhUB/gYBAAAAAADapU46BPSt1w5tUvnbJiQIAAAAAADQ
XnXSgGNQ/wv7RXf3svA1owd07xoiAAAAAABAe9VJAw7h6jR0lJclb5vQtMs9AAAAAACAwjpvwDF+
1KXejBfbL7p7QjyjwwIAAAAA0K5pRWdl0Otun3jFguWb3Be768bhCowOawowXnxBxAU9uvTqFtrF
bAoKMAbKh8kYFOAn/2TyN5j8jaVljtJyu/y3pMyRd7xoX9bh9Myj3+79Oe94sVBKlxDTzdcM6XdR
9+7hwT0iQiK6BMsnC4pKNnz1w18WrBFoPaMGX9znwm5R3UIvigz39dEUFJUeP2H9/sChL77OOGEt
Fa3nqmGxMsIb0CcyONAvwGgI8DMEBfqJmmotKbWfKC796VB+clrW5zvTj5+wCaApfHx9/LRGvV4v
FCQ32EFBgdXV1UIpmhqhoWahIF+5XdD4KDxRrVbr7+9vNBqFskJCglupQr16Ex+NjxQaWndrqr9f
075vYKCp/rXe8/XVykONZrywJeRSZDK5qlQox3VAFRIS4mVdtApZm76+vgrPW7myyGVWp1P0MFtu
E0wmU0BAlVCKnKJwLbdmZSvUt+EaetrnEU0ga8f7pUKr1Wm1vgaDTijo5O5M0QrVCI3iGyLfmn1o
W0y00SXi/O3Oglr98ETuH0+cKFLysKf967wBh3TTuEHuA45gk9+EMfGibcT17pE0PC6ud8++F3br
GeH5INXfTy8foqZgbEz3xKH9ap//4UDumk3frd60x1ZSLrwz5NKL3nvxfvdlnvv3usX/2Vb/6xUD
Y+66YfjY4f3PLhkaHBDVPVS0qn7R3d96dnqYOdB9Mbky/23R/95avU000cUXRvxv4e9FE73z3G89
lrnhoQXpPx4WzTVqcJ8br7p85KCL5VxtrMyO737859LPUvbliBaYnDTo11cPju8bpdefeyMgP0Bt
zV7aN/L6Xw2c98jk7/fnLvzgy8++2isA71RXVVeKKofDKRSk0+ucFc6qSuWOCOXBmTxUcjgcQkF6
vc7HRyg8UflNKysrnU5FK1R+UznFqipFK9RH61u/3FY2cVmqcFY2Y5k3GOSBuEbhlUUutxUVlRUV
FUIpshlTW6FKHovLrynbwwrPW5mSyQ2g0ls/nU7WplxJhVLkjJUxgcIbIp3O1fJv+bytakoFyVSl
qqpS8d2Z/jztzhTeyGuUX0PP6+6slbd+8g1JN86g7oDDm+rcsmvfmJNZwBl6RJivu3LgJ1+mNPba
2667ws/Y6LnHL5IzfpUQK5r7Ca+7Mv7eX48RLXZJn0j5mDX96lXrv/nn2xtspXbRquThyOx7xk+f
PEoe8rkpI1qPTDfefu5eNy38WvKgc+4rH33w6S7RIZj8DX958HqZO3gsOfyy3vIhq/uxf34omu6+
m8dMnZAQ2a3JmZRMOl79yx179v78wpvrv03/WQCeyA2g3JfbbCVCQQEBAWWl5Uoeteh1OqPRoPDX
lKdp5RlihSeq1+vtdntpaZlQity3yG9aUlKqZJvNYDDIb1o/b9NmppAAABAASURBVO1NbLyVlZc1
o17k8b3ckypcofLsZXm5vbzc27MjLSe/ZkCAf0lJSasf4rvh52f01foqPG9l80mmcgpP1N/fT9am
3a5c3FBzGtxP8a/pr9Gce5PbpKVKblW8/+QyPJItcLnoCgV1mt2Za0HqNLuzMiV3Z51Wx++DY2dq
5pFjJxr7661uOxCdem2jo8PKs/QHfzoqPFHg9pZaMoi588YRn735hwmJA0TriegStOLv9/92yhg3
6Ubr8jLdkGcoZs1/v8OkG4MvufCT13/nTbpRb8r4IYv/erdoil49unz06v+bfc81zUg36g3qf+F7
L9438/axAgAAAADak44fcFRXiw/Wf9PYX4dcclFj48XKpMDN6LBu3vM86tol6O9/vPWa0ZeK1uDv
p1/2wm9lg9ZjSY1onRzHy3TD7nA+8ux7a79MFR3CFQNj/v3MtGaEDqOH9P3X3Nu9LHzVsNgPX36w
/8WRosVk2vXwHWMXPn2X654pAAAAAGgfOsUoKu+tS7Y3cmeXRqO5e/LIc/7ptglXiEYUFJWs+qw9
BhyipvH5wqwp8X2j3JTx5tYeWeQfj956UWS48EJ1a3Qu5WW6UVJqn/HUO6roCcLjfJZ/vzzuwtef
uMPU3D7exo245PorB3osljS8/xtP3hUSFCBaz68SYpc/f58AAAAAgPZB3QGHNzeAyCIFJ2zrtqQ1
VmDCmAG1w0Y0JBvbQy69qLGX/Pfzbx0O5TrlaiqjQT/v95PdFPBmvt3wq8uuGhYnvOPT4gs4LunT
05t0o9hads/jS7btPijUwON8Nvkb3nxmmqllPdjPmj7efYG43j3nz75ZtIFL+0YumHObAAAAAIB2
oFNcwSG9tfqrxk6nG/S6O68ffsaT0yaNaKx1WllZtezjnaKNldsdx44XZ+Yc+35/7k+5FvlzaVkT
eo3qe1H3q0f2Fy0Q17uH94Vb2NWITDeWPnuPx3Tj+AnrHX96c8/eX0RH4WfUB5paOkJV964hN1x1
WWN/7dolaOGTdwb4G4TXfvwl76ilyMvC14wecN/NrdBXLgAAAAC0UGcZJnZf1pHdP/zc2EUZN48f
8q/3vqhPQIIC/SYmNjo67JfJGTlHCkRry8qxfLXnQGaORYYae388fM4xX2VjdXLSoPEj+3vTk8L0
m0Ypdh9HSwKO2nQjONDffbG840XT/rT4x+xjAmeZOiHhv59/d84/PXrvtd3Cg4UnBUUlMgTcunt/
/Ri3ci0YeulFj9yZJMMy96+dfc8167f9kH3kuAAAAACA86ezBBzSynXJjQUc8hz4hMQB9Z1W3nn9
cINe19j7vLv2a9F6LAXW1Rt2//fLlIM/53ksfOx48Rsrv5QPGV78+b4J7gtfHneh/F5uRpBpqn1Z
h/fs/SXnaMHhYycC/AyhwQFdQkyyDXxJn8iqqmaO0e1lupF7tGDanxf/crjVmtBytsx46p2Gz4y8
/OLfXDfM/avmL/40K9fivkx2C8Kv9B8PJX//07d7f971/c89ugaPvLzPbyZe4U08Maj/hSGB/ies
pWc8f2HPsOt/5bmHjnc+2v7M65+c8WSxtWzTjnT5kEuaXN7cv8P9t4yZ89JqAQAAAADnTycKOD7Z
nDpr+vjGBkaZem1CbcCh0WhuHj+ksTf5MTvvqz2t0wFEZrblz//4z38+2y2absmH28JDTff+2sOt
AQkDoj/a9K1osTWbvl30wZYffzl3BNP/4p4jB10sms7LdCMrx3LXn9/0/qYJb9hK7bLp3vCZyAiz
x1d9fzB353eZom28+Z8tz//70/pfC07Yfjhw6L11X78y5zfDL+vt8eWXxfX6MnnfGU8+eNuvPL5Q
vursdKOhvy1ad0GPLu47ZLnhqstefe+LVkzTAAAAAKCpOksfHKJmSAs3acKQS+vGi52YGO9mdNh3
P2m1yzfkh2leulHr3x9s9XjdxOVxF4gWe33Fl3+c/0Fj6Ya09+ChhSs3iyYaGNvLm3Qj/cfDU2ct
bN10ox2aPf+DhulGvWJr2cPz3vUmOOjfu+cZz8io7ppRl7h/1dH8olnz3xeePPXax+67gDHodVOu
HiIAAAAA4PzpRAGHtHzt127Gi502aYSo6c6gsZcXFJV8sL69jA4rP4zH2yV6dQ8VLbNt98F/LP1M
tDaZbrw1b7rHdOP7/bm/+eOighM20aGt/TLFzYU2MuP4cKPnIKxnxJmp3KhBfYwGvftXLf94p3x/
4YlMWLbtOeC+zLCB0QIAAAAAzp/OFXC4Hy92/MhLL4u7QEWjw+blF7svEBTgJ1qgqqrq+TfXNekl
1aLaY5k+F3aT6YYpwMPoIbvSsibPfPWcna12JHImv7byS/dlvk3PFp4E+J05P0dc7vnGlu3feXu/
lZtLeGoN6Bvl7+chTwEAAACAttOJ+uCo9fZHOyYnDTrnnwL8Da8+/hs3r13+SWt2L3pO40ZcclFk
WM8Ic8+uIeaggCCTUX4qf6OheU3HQFMTBgc922df7d3/09EmvUQjPA+nMu93k/V6Dwve51+nP/DE
O6IT2Lb7gMf+Zb3pXdXkf2bAMeSSi9y/pLC49IcDh4R3DngKOPQ67ZUJ/dZtThMAAAAAcD50uoAj
/cdDu3/4aXAjbb+uXYIae+HnO9OzD7fVQJg3XzN07LC4YQOjPd5T0CRBJn/RXBWVlS+9s0G0AY/p
xv+2pD3ytxWic9i62/M1FAVFJR7L+PudOe6PTMrcv8Qc5H/ws+dE6+lzQbd1goADAAAAwPnR6QIO
4RovdtdgTye3z/bu2p2iDUy/adTdk0d2C/M8FGgzhAYHiOY6+POxrByLUNyqz3Y/9o//iE7jsKXQ
YxlbSXlVVZWPj7sbyjSaM37VBPi36PqdZjC3YHkDAAAAgBbqXH1w1Pr4yxRLgbVJL/kxO2/b7tYZ
HbZelxDTf//18J/vm9BG6YZUWVklmiu/sGmzqFX857NvOlW6IeUcKfCmmL2Jnb+EmU0ajefbhVpX
SGCL+nwBAAAAgJbojAFHdXX1ynXJTXrJe580rbxHPSLMK/9xf9xZQ3u2Ll/f5tfvsYJiobiRg/r0
6tFFdBpyUfzpUL43JauqPPfe2lBIUPPvTmo2j8PiAAAAAEDb6YwBh3A7XuzZrLby99fvEq1q/qwp
F/YMF22sJVdwHDt+Hq7g6BYW/M5z98r0R3QOhcWlXo7LI6MQ0RTVTQxEWoVO6ysAAAAA4DzpjH1w
iJrxYtdv+/6Gqy73pvDqTXtad3TY268fNnRAtPflj5+wFlnLrSVlZzx/Uc/wILc3BbTkCo4iW6k4
H3pGmJc9d+8df3rzcJ7nzinUrqrK2wSqqVdwHDsfdxgBAAAAwHnUSQMO6c3/bPMm4KisrHr7o+2i
VU2fPMpjGXnGflda1vJPdq7f9kNjZZb+7Z4Rl1/s5k1acgXHedSrRxeZcdw2a2He8fNwm0zHUGwt
k6mcxwFrAAAAAKDD6Lztn31ZR/bs/XlQ/wvdF9uye7+X3UB6qV9096juoR6LPbtw7dI1HoIVP6PO
fYGWXMHRdryZ7TLjWPrcPbfP/vfxEzaBZim0lkR0cdd/bWbOsReXrBetOEUvhrMFOjl9xJCXXrk/
ybT/rw//8+3Ms64N1HW59eknnhkitr701Iwv/Wf+/Yn7e5/zbY68+/jLL+07eaOlLmjsTbc+PPGS
mG7+BuEsPpqflbk/efuOFV9mHXL6jZ39xOtXux00umDXIw8vWpcnAACo1zPxoY8fvyzoXH8q/mbJ
9XN3HGpwu3/d3k02cbI3/ubh93eddUioN0dPvfemaUOiI0Nl+6XUkn0kI2P/xi+3bNhXXiWMY2f/
mV0VWkunPsG7Yl2yx5b28o9beXTYgbFRHsusWv+Nx3RDUqAXj6aqFp7vpHj6tU9mT7965KA+7ov1
7hWx7Pnf3vEoGUcz/XL4uPuAIyoidOvuA617+xUA9xy244fkJi00KMYsj/DOWvv0/pFmfyHyDx0t
dYi6XnvtBUdyz9gK2nJ+Ljl5XBkQdd/Ts2fH1xR2FFlsuqBu3QfKR6x/RuqiQ3nCkpOTnu08OWq0
LrxXWNDp72nPy7E4BAAA51Kam11kP+0ZZ/6Zz4jw2MsG1p7A7dV3dC/trozTdnD6qOEv/X16Uk0B
u62o2CF3RjHyMbDb8R/+uju3ml0VWlOnDjg+/iLl0XuvDQ8NbKxAzeiwB0Sr6hHuuQfNrbv3eywj
P3ZocID7Mu3zFpXq6qr7n3znnefu9ZguXXyhK+O4bdbCE9Y27xDEm94wfH3U1CnvN2k/Db3UXVcv
er121OV9Pv86XQBQjKMoM69U9PIPM8mA48yelYQ+KMwkyxzPLKw/L1a69bX5D24+8349kylAq5V7
cG38dbfOlOlGwQ/zX1i2dPfxmsM/bfTwpIev9rO7filLXfmvG1aefFlA9NOvPDa1V9HGl579/Y4y
AQCAez9++uDDn2Z4GJvBL3pIdLgrvHAaTN0T4rvrM3JOxRG6LpMfvEmmG8Xp/5s7/+N1OTXZhy5o
1HU3TY2qPcIvZ1eFVtRJR1Gp5Rov9n/uhkdZsbaVB0+RunYJ9FgmZV+OxzK3XzfMYxnlb1HRyP95
LKPROBwV9z7+VvqPhz0WlhnHO8//1n1fqq2itNzusUy3sGChHjtTMj2WuWJgEzq7BdAKnKWHCuTx
nH94qL/+rD/qTcGRMuCw5R8q8O7SqoDuSYnRBlG08bUlJ9MNqSJrx6e/f2L1po7fUzMAoB0I6D46
NkyI7LWf/WARutgh0TENbqPXd+s7MTZY2PbPf/lkuiE5i7etfuvBl7/52dthLQFvdeqAQ1r+yc7G
xou12spXfposWluAn8FjmS4hJvcFenXvMv2mkULNbKX2u/70ZlaOxWPJ2JjuS+fd09YZh6203GOZ
HuEhQj2S07LkMuy+zK/HDY7r3VO0TOLQvqteflAA8IozP+e4XegCo/wNNVftLv7ozYObFiyf2EXm
HQZTcKD8v4Kj3l6Iq/cPcl0JUnqo0MmluwCA8yKwV9+h3YQ4mrVp83cZNmGIuSy226m/1u3abPn5
BdwWDSV09oCj4ITtnf/uSN2XffbjzQ+3tkX3BIXFnu+2iO/roZ+OP913rdGgFyp3wlp656P/zj3q
uQ/XS/tGyozD5O85G2q2YpvngGPKNUMuvjBCqMcnm1PcFzAFGBc+dWfXLkGiWVzRxksP/vuZuwf2
6yUAeKXCcrSoWIig0KAgnQiKiI52Bdr+PWO7yfXQYO4WrhfFefn5XsYVjtJim8zow4YO7xWmEwAA
KE4bGX9JjF5YMn7IyM7amu0UpqixMUH1DRW7rcgqd2rd+o6N76L61gvUgFEkxQtvfioU5M1IE/83
bdyu73/68Zdz9BQcFOj35EM3JA3vL7zQ/oeJzTtefNefFr87/75u4R7u/pAZx5J50+/68+Ky8jY5
T5mZfcxjmW5hwf9b+Pv/bUnb//PRY8eLz+4Z5OvULFuJ56BEMa+998Vab5PXAAAQAElEQVRN4wYZ
9O7aPfJLvTv/t6+99+WaTd8K7yTER48b3n/MkL4X9AwTAJqopqe0oTHmsCC5C+7V3XXTshDhUd3D
dfvtocEyx7UcPV4sUwtvDgNLjqzbsH9q70vibpr9WfyuFWu3rNuemVHIKTIAgFJ0wfFDogyiNOOb
HEtJUUrqERHXK3ZIVNDmvfk1f3cc/WF1alHCiLCbHn9i4NXbl36yY9s3OYe4MwVthoBDaWkHPPev
ERzo/8E/ZixctXnhys31T4aHBg4dcNHs6df0jPDcTWmt9jlM7Bmyjxyf9uc333vx/lBPN+ZcFnfB
m3+ddu/jS9si45BRS+7RgshunkfwvXbMAPk4559ueGiBNx2LKEZ+qXf+u+O3U8a4L3Zhz/AXZt8s
i7215qu9Px46+yvIWO2yfr0u7RPZL7p7fL8odfVFArQ39gLXBRpxpi6BJv+gmC4G2/61md0mRkVH
h27PjQgKkseIOQ17p/dPevwfBx8//S2Obn7oT2t2ufqWr8j4bOX8+IceH9E9qPfQ+x+RD2GXh5Lv
fLzgy6x8Dh8BAC3U+6aPP73p9KdKk196avrauo6f9N2ik2L8hWP/1swih6g4lJqVO7VXZOwlsea9
22q7gnIWr31z2dCI6Tf19o8ZkvTMkCT5VG76rqXvfLxi93EBtDYCDqV9vjPDaisPNBndF5MFZt09
Xj6OWooKimzdwkM8jpmiXpk5lrvnvLX8+d96nC1DL42WGcfdjy1pi7uHvtpz8NYJCaJjeeHNT0dc
dnFc7x4eS158YcSzv6/bgR0/YT1yrMho1AUGGAP9/fz9uKIQaDWukWILhDAFh5uCe8YE27O3bPpG
jI7tFtvN3x7q7xqQr6C0YYh79jCx9pyj1vrwouToyif+sil2yP23Jo6KjY4J1Rm6XTL1j5dMnrxx
xhPvb8sTAAC0wFnDxDqKswpOJejhMZfFynOUP2amHHUdnOfn/JBSkBjpGizWb1th3RgojpyUPz3w
f28nJt133ZCE2F7hel1k3IjHnxsx9bNXZ715MLdaAK2IgOM8+HDj7mmTvO0itFt4sMfbNzqA9B8P
/XbuW289e4+f0UNbWmYc/3562r2Pv+WsqBStatX63R0v4JBmPL1s1T9nNKmjjS4hgfIhALQFR5Fr
FNhuwWERUQNDheWb7IwfgyxiRGxUWK4MOBxHsvIaXnrhZpjYU7/mZ3wz74lv5A9hMQMnT06ceuUl
kb2TZk38JmVxllUAANBcHoaJrRsgNjdjb1btXfgFOdsySyeGdh8YG6ZPbTBYrKjI2Pzp7zd/6hrL
fPCIaTeNmTCkV8zVt9729YsvfM8Fh2hNnb2T0fPi1eWfW20t7alh8659X+05IDqQPXt/eeiZZd5c
mjH8st6vP3GHr6/nIWmbJO1AzsYde0WHcziv8KGnl7VR3yUAmsxZeuhokdAHxfaOjjY5s1KPWnKy
smy6nrHd4sz+wnb8kK35V6jlZ6Ysmv/qg2/ul2fbYuKjI+l5FADQduoGiBWRI+5eteSZ9fKx8JGH
Y/3FWYPFNlCRtXvL3Ln/mre9SMbygy/vahJAayLgOA+KbGVzXv6wJT2Afr8/96Fnlms0Hlr47b+T
0TNs233wDy+s9OZjjxna79XHb2/1jOPp1z4utpaJDidlX86df3oz54jnAWsAtD2nxdXLRnBMbFS4
yM/IKbIW5KQcdUbGXBIdKs995Z9xQ0rTVViO5luEMOh1em4vAwC0mboBYqXQsJhe3WsfkTWJhSHm
svhujd8r4CzKlVm/LKYjiUcrI+A4Pz7d+v1z/14nmiX78PHfzl3qzZUOquhk9Azrt/3w2D+9Sn/G
Du8vMw6PKU+THLUU/fHFVUVWz0P5qk5KRvb1D77838+/EwDOs4r8o8eLhX9sfK8gV7RRIY/zMnJK
Db36DgwVxYVHrU253EofcPbhoza8W5hrcJaSUitXbgEA2krdALHFqcuuvubei8eefNzw7NJsIUxR
o2P8a2J2beDZIYbOP7yb6x58a0kHPLOI84uA47xZumb77559r6TU7v1LqqurP/kyZcrvXz9+wqsT
fKq7gqPW6o17nvzXR/LLeiwpM46X/jxVtKrPv06fPPNfn25Na1LVqIKt1D7rhfdvn71o8659VVWt
sGzIBez7/bmvvffFDQ8tEAC8VlyYXyxPW5l09rysLNfmvOxQ6tFivb9B/unocYv3NyPrukz+42PL
fzd8aMTJmEPnF5t409N39jUIZ2Z6loX7mgEAbaRugFhn1jdZuQ13NyVHkjPyhQh2DRYrg/iIS+b8
/c//nNw3un68hIAuY++cPmeEDDiOpP1Q0NLLFoHT0cno+fS/LWkHf8mbceuV11050GPhb77/6fWV
X27b3YR+N9R4BUetlet2mfyMj/72Wo8lrx0zwFlRMeuFD0TryT58fOa89+QP1185cMSgixMGRHs/
NG/7l5yWJR/9orvLBW/UoD4eR64520+5lrT9ubu+/0kGJceOFwsATWQvOHrIJmJMIvfHnNoMwpKz
P9dxSZzeeSjn9M7qhf/oB2evv/P01zuKv1617LU9NWe9TGEJI6a/e9304qNHLEIX3i2stj/h4tSP
563OoYdRAECL9L7mtYXDzzjpZ83ZNPeFLZmhNQPEiiMpGfmnXy9YlvFNluXqsMj4y2LNe5NloN8t
ZuKDsyc+WGo5WlQsgiO7uQJ9IZzpn6x864cyGqRoXepenuSpY/kQ58mLb30mH6JlDv6c93/PrXzp
7Y1XDYvr37v7RZHh4ebA0JAAg15XUFRiKykvtpXJluT7n+7KyrGc8dppf14smkVmJRdf/SfRBtZu
SU3POuy+TLZ3PUG8+Z+t6ZmHvRygNCTQ/0Qb3Ffy8Zcp8iGa6+Vlm5Z/stNNAbvXg93+3/MrdTpf
NwVOFDft6+/LOvK7Z10hzsDYXkMvvejyuAt6dDUH+OnlDPc3GuS/pWWOkjK7rdS1BB4vKjly7MSR
/KKcIwW7f/iZUANoIddIsfKMlakoKyO/9qjRejQ7yybiQktzjxadcVuJIbR7TOgZbxB8NEQnjyCF
8/i6lxYaJidOjI+O7dU9xhWdZCdn7N/65Y7V23PyuXwDANBS/pG9/M96sltg/QCxR/dvzT7zNhNL
5g8ZtqHh3WoGi0394cV5S/Inj3CNZd6te7hwWrL3p2T8sGnD9rWpxfrTBwUDWk7Te9iVAgCA1mY2
hzidTputRCgoIqJrQUGhnK5Qil6nM4eG5OVZhIJqhonVnjhRJBQUGmouLy8vLVXufmmNxlWhFsvx
yspWHhfcDYPBEBQUaLHk1/56+fihw28Y5f3LP3r5g9x9OaKJ5BQ1Gk1RkaLxcVhYF7l6yjoVSvHx
8enaNezYMUtVlee7UFuLn5/RP8D/eL6i3WwHBwdVVVVZrYpeei/nrVyE7Hblut6RW6GwsNCjR48J
Bfn7+xuNBrmdP/tPM155xFfrK7xz6GDumn+872VhuTtzOJwlJezOWh+7M7Q6Ag4AQJsID+vi/bEm
0D71Hdn/0qsu97781nc2HvvpqACguMlzfuOj9fbubMsvx7YsbemF2MB5V11dLRN5JVPj9o9LggAA
baKistLhdJaVKtpBujnUbLVaK5ze3v/VclqdNjAwsPBcpxPbjp+/n6+vr03Z88NBQYF2h9Ou4Al/
ec4rNDTkxIniKgVPeen0+oAAvxOFdacTm7oAW4utBcebvDD4B/hrNJoSZS93Cg4JLisrcyh4wl/j
42M2BxcWFlVXKdcJukHyMxSfUPTqmABTQFV1dVmJooOyhZhDSkpKnA7lTvjLCDs4OKig4ISoVq5x
ZfQz6nQ6uaKd/adq0YSPUVHh9H5VNQWaKisq5foiFHSedmemQlmhCjo/u7PgQLvdYS9XcDyBNtud
yU0N6cYZCDgAAG2lsibjEMpyOiucSk+0WuGvqa/Uy/awwhOVR1GVlRVKTrR2HHBZm0pe0ysb4bKx
Vv81K5rYFHc2axYZq6qUr1B53q+iQtE11MfHdXbd6XQoeTguG+H6ar3C89avykXxrZ+sUEXXUG1N
ruFwKDoetVan02q1Lf+aciH0/k1cK0tn2Z2JTrE7q6pW+PjkvOzOOi2GiQUAAAAAAKpHwAEAAAAA
AFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADV
I+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPa0AOpmB/aIui7uwz4VdL4oMDw0O
CA70l/82VnjTjr0znlomAAAAAADtGwEHOguTv+Gh3/zqmlEDekaYBQAAAACgYyHgQKdwxcCYZx+5
Kap7qAAAAAAAdESqDzhm3j7WZDK6KfDLoePvfrJToBOT6caip+7yM+oFAAAAAKCDUn3AcfO1QyK6
BLsp8HXKjwQcnVm38ODX595BugEAAAAAHRu3qKCDm3HrlaYAowAAAAAAdGgEHOjgJo29XAAAAAAA
OjoCDnRkiUP7enlzyq7vs44cKyooLjnj+QM/HRUAAAAAgHaPgAMdWUJ8tMcyP+VaHnpm+cGf8wQA
AAAAQLUIONCRRXXr4rHMvDfWkm4AaGvVolpTLTRCU+36T8if5FOi/h+NRqDd+/n7rKOZh8tsZeW2
Uqfdofc3+gX4+QcHRMVe0C26h4DqVNesiDWr5MmVsrr2adZIVbMeL8r87mDx8WK7rayspMzXx8cY
6GcM8Avp1qX35X0M/gYBtajZR2rq/hPV1fVPV7OWojEEHOjIAvw83J9SWVm15Zv9AgDaTHW1qwHl
42oynTxIqz0q05z6p6ruqI2koz0qOHI8ZeM3sr3kLHees8A3a3f6B5suHtrv8rGDBdo9uUr61K6I
DVbJkytl3QpYXVOsuiaQFFCPtC++3Z+cbsk+1liBLe9ujIq74JLRA/T+fgLtVs0+UXNyv1mvwW+a
mjW0piT7TZyOgAMdmccOOPLyiwQAtJ1q4SvDDU98ao7P5HFa9cnzxwLtQvUvaVkpn+0+dd6wEaVF
ttSNu9O3phpNfhxvt1u10cbZraazaWrij+qaKzqIOdq/2qbue08ssRZYPRbOSf9FPkK6hQq0R9U1
l1Z5sZLWlHCVra6uEmx1cQoBBzoyjxu7yioPx6wA0DzVrmjjHM2iIJNfmDkwKMDvWEHx4WOFDf9U
d7jmijloIrcDNZfeFB4+fsbTJn9jeGhgsMk//4TVUlBsd1TU/8lpd8qHDLSqBE3i9qeRtLF2lQwM
MOYXWi2FVkeDCq1fJau4Hr4dq7tKTqM5O92I6BIUHhrsdDotJ2wFJ2wN/3TiaIFP7dVzVGz70Ui0
0XCrK9fTcvupi+lqL8PycV3OwX4TdQg4Wk2XENPN1wzpd1H37uHBPSJCIroEyycLiko2fPXDXxas
Obv8hT3DLooM69U9tEdXc3Cgn9y/Bvob5AosfzAFGEODA2SZImtpaZmjpNxeViiYlQAAEABJREFU
bCvLzMnfn3X4+wOHv03/WShoQJ+ocSPiYnp17RkRekGPLr6+msLiUrmTSM88/NW3B9dtThMt0CPC
PKT/hRdf0LVXjy49uoa4ZkKA0eRvMBr0ctZZbWVFtrJi16O8sKjEcsL6y+HjPx/K/+HAIdHOXDUs
NiE+ZkCfSFmVAUZDgJ8hKNB16aP8FiWl9hPFpT8dyk9Oy/p8Z/rx0/evbar3BRE3jbv8op7h3cKC
ekSEmoP85ZNH84v+9d7nK9ftOudLOkyNAOdZbbrRwNAB0deMHJiYENslJLDh82n7sz/f+cOn21KP
nrygzHVsVy0Pu6toUJ1Hrg5TTm8MX9bvgqQRl1417JLu4SENn8/IOvTl1+nrtqTkHK2LQmTF+bhu
EBdoPzTizH41hlwac/WISxMT4rqGBjV8/oeDOZ/v3CtXyfr8sbZCq2g9tUuyVetzepNYHrqMGzkg
6YpLhl12ccOSJWX2bbv3bdj+/aadP9Q/KWMRubKSSLYL1XUXM9YbWLPVHdvIVvd/W1Oyj5za6mqI
q3CSpvewK4V6vPL4b8aPulS0tk079s54alntz0Muvei9F+93X/65f69b/J9t9b9eMTDmrhuGjx3e
/5yFt397cNqfF9f+fPM1Q+P7Rva9qJt8yBajaBZbablsJ7+3dleTko6lf7tnxOUXuykgA9Fht85r
+Mwf771m/MhLo7q7u4Sv2Fq2aNWWhe9vFk3RLTz4vilj5OeJjgoXzZL+4+Hv0n/Z9cNP2/cclE3u
2icf/e019/56jGg9qfuyf/2719wUmJw06NdXD47vG6XXe5sVfr8/d+EHX3721V7htZm3j334jrHu
y9zw0AI5T+p/lZ9qyvjBl8ddeM7CryzbtGD5pobPtFGNoJMzm0PkeTObrUQoKCKia0FBoZyuUIpe
pzOHhuTlWeqf0ZzeRWHS8Evvv+VXfS7s7v59Pv7i29dXbjqUV1D/TJWoEo0crJlMAVqt9sQJRW+y
Cw01l5eXy9xdKEXORVmhFsvxyspKoRSDwSAPsu3l9vpnhg28+OHbx11ycZT7F27c8b2swR9/OdVr
tUypvGwTBwUFymWmqKhYKCgsrItcPWWdCqX4+Ph07Rp27JilSsHLJ/38jFWVVU7HqW3ClQlxD05N
6nuRh1VSNp9efXdD7tEGq6TXFRocHFRVVWW1KndKQ5LzVi5CdrtDKEVuhcLCQo8ePSYU5O/vbzQa
5HZe1N9zdLJSZLTx4NSxk8YOcX+H8tH8E2+u+vKD9cn1z1RXV7u/SEfuzhwOZ0lJp9udKaBud1ZY
1DDdkFvdh25LGtC3l/vXfvH13lff29Bwq1tZXe3NOtpJdmedFldwtIjcFM6+Z/z0yaN8fX3clKn/
ed4jk0WLmfyNN1x1uXyk/3joxbc+27b7gGhtssX+3Kxf9+4V4bFkUKDfrOnjb7zqspnPvuflWCSP
3Jk0bdLIgJZ1YR3Xu4d8/Ob6Yf/bkva7Z98Tirvv5jFTJyRENv0Gzkv7Rr76lzv27P35hTfXt8XF
OKHBAf/889Thl/X2/iUdo0aAduKMdGPOAzfecs0V3rzw+l9dLttdM55akrY/u+6taoZbgcKqKiud
FacOQO/9deLMO8Z780KZZI0e3O+Rvy3b/m3dftnViYPAeVYhq7NBhf5+2jV3T/LqXMi1oweOGtTv
tFWSCm1nfDSn7gOUJ/nffOa3Ud09D5/XLSzk8RmTEofGybXV4XTdkaSpuV6Lyj1fHHZHw3TD+63u
r67oP+LyPg23uj4a6hEEHC0Q0SXo5Tm3Dep/oThP4nr3XDJv+sYdex9/eU1B6934MG3SiDkPXNek
l/S+IOKDf8x45G8r3I9IItOQN564c8ilFwk169Wjy4LHpva/OFK0gFxs3nvxvtfe++KMKyla6PK4
C19+bGq38GAP5erPdXSIGgHakdPTjb/93y0Txlzm/asDA4zLX3jwgScX7/juoKgJOIJ1vjdf3MVw
Voau1+vlyfDycn+hID8/v4qKCiVPJ8pZYAoIKInQVVdVCUXk2uz//elUxyiz7p5w542jvH+5Qa97
/Ynpj/595adbU0RNDfr5am7pHWbS+3p4ocEgS9vLA4SC5Jlwh8Nf1qlQilw7AgL8S7pqq6sVaoP8
VFz+v19O1P8675Gbr7vycu9fXrtKPvjUW1996zq8qVklfX7du4uf1lOFGg3yOzrsgUJBct6W240N
05y2JrdC/v5+tnBfoSCdTidP+JeVGf+bVZBbUne5ygU9wt7+2wOhISbv32fkoL5L/3b/PXP+XVZz
zYus3CHhAQndzl1lRj9jpes6oCChoABTQFl3fZWCJ/x9fX3lN5VrqFBQnr3qPwdOXQQ0a/qEO29o
8lb3T39f8b+tqaJ2ICRP1+OgwyPgaCZ/P/2yF357UaTn6/kb3tQnN45urvVonqTh/buGBv5m9qKG
/Zw1292TR/35vmtF05kCjPP/eMt1D7yUd7zRK2zfmjd9QN8ooWZXDYt97v9+HRLUCsegckl4+I6x
/fv0/P3fVpSWtcIFpbEx3Zf+bbrHgWOE6xCz7siyA9QI0K40PKCacevYJqUb9f7x6O23/N8rvxzO
lz8XOytLK6r/cFlP0amFCEVUVFVfueZUx1JTrk5oUrpR76+/m5JzJP+Hg7ny5/LK6qNlzpcG9xI4
RaEKLa+oGr36VIXe++srm5Ru1Hvxj7fd/sfXfsx2XaZa7KyyOqpmX06FNqRQhTb0wUFLfboR4Gd4
/cnpTUo3al1ycdTfH/3Ng0+/VfvrbkvJ3KEXXBzC8LHKVajc6l798akuUSYnDWlSulHvmd/dnH3k
eO1WV8OlVp1eKze2OwBvzirIIv949FZv0g1RO9hRG4vv1+vlx25zX8bj95J//831V8h0o9mRpznI
/+nfTWrsr/f+erTa29IyS3rjybtaJd2o96uE2OXP3+e+jDeLkFGvf/Xx271JN0TtyAAdokaA9qX6
VDd1Iy7rM2PqWNEs/n6Gf82dVv/rewcsx0qVu6m+M1v78/H88rpTBbLl85cHJ4lm0Wl9X318WrCp
rpn0WfaJzCJ6JjoPVh60WJ11Z78T4nvPvONq0SxylVzw2F31v67KPH60hFXyPFu092j9zy/Mvi0y
opljvo4c1PfeXyfW//r6D0cEFLTu54LDJ9emSy6OfPL/3SSapXarGxJYd1Wj64YXMo5OjIDjTN40
72/41WVXDYsT3vFR5Aop+Xmuv3KgmwIev1d4aOCTD93Ywgu6ZHN9YOy5T2s8cGuiULO43j3nz75Z
tIFL+0YumOMun/KmZ+8nHrq+Vw/P953Wql0m1V4jQHtTv/308dE0u21cq1f3sHtuSqz/9b8/HRdo
ex/8mF//818evFG0gDyZfN8tV9X/uupgvoDiVp2sUNcqOaNFFRrZPfT+W35V/+vqLCr0fPrqcPGh
k63iUYP6yodogXun/Kp27ELhiiMLbU76gFTOqh9PdWjawv2ma6t7868EQMDRPHG9e3hfuGFk4P7+
lCJrae7RgvQfD+3/6Yj84URx0/pqnn7TSNEOTLl68NlPXjUsNjjQq3vF7Q5n3vEiORMO/pwnf7A7
FLzZu3FduwQtfPLOJnXD+eMveUct3g5wcM3oAffd3KLxX5q6TKq9RoD2prrB5Rs3jx/Wo6tZtMw9
v04MOnkJwKacEwJt7IS94jtL3W533IhLY6NbelvQrdeeWgw25lKDSpOnhbOK6waImTxuqAwNRcvc
PTmxvhnMKnl+bco51VHOo79tWrdxZ/M36h++va5Ly6pq8TmVqxS51d1zcqubNLwVtrq3NNjquq7h
4CKOzoo+ONpcY9dElNsd27/9Me1A7k+5+Qd/yWs4xFFDowf3nZA4YNzw/qYAo3Cr/8WRiUP7bt61
X7Qq+cFkJlq/U/fonON3jPV0wUv24ePLPt6xMyVz/09Hz/iTnHpcTPeLeobH9ApPiI/2ZmyXVvfo
vdd67rlTiIKikrdWf7V19/76EVuDAv2GXnrRI3d6Ho5u9j3XrN/2Q/2A3m1KLpNqrxGgvWm4qZ8y
fqhoMZO/8drRl6383w75c9rxUkuZM9xPJ9BmNmSfajJNuTpBtJhO6ztp7JB/vbdB1DS29xWU9gtV
tFPYTm7dz6f2p1OuboVVUjaDJ4wZuOzj7fLnjMIyVsnzRabJn59MDAf1v6jl0ZV0w1WX/23Rf2tH
VJHp1Q3R3l4Si5bY2CBLapWVVG51JycNfvXdjaLu8mcSjk5KZQHHvz/Y+t8vvmv4zLxHbnLf9pZN
zVfe9TBQheW4VbTMvqzDe/b+knO04PCxEwF+BvmRuoSYZMv2kj6RVWf1/f5Fcsb/tqT99/PvvHln
2VqWjxdD1787/z6PvX5MGDOgtQKOZf/dsf27g8mpWbZSu/y1R4T5+isH/uFuz/evRnYL7d415Mix
0/Lv3he4awPLtvSU37/e2EAw8vmv9hyUj9pfo7qHjr0ibszQviMuv/iMkh9u+FbWQsNn/u+uqy++
0N2kjx0vfuLVjxr7a5HVddf0hT3Drv+Vu9t/ar3z0fZnXv/kjCeLrWWbdqTLx5/vmzD9Jg/dJt1/
y5g5L60WrcHhqEg7kJOyL/tQ3glLQbG5ZoGM6BI8atDFsoLkMqlMjQCdSLWovYAjyOR38QXdRGsY
culFtQGHlJpvGxvV0qtC4Ebq8boTib4+PgNjLxCtoeEYVWnHSwg4lJSWX1r7g59R3/fC7qI1DL4k
pjbgkHYfs11zAavkeXCkxFHfV86QS6JFa9D6+g7oE7V770+iZlUVUERa/qmt7mVxF4rWMPjSGJmc
1P7MMCqdlsoCDtlmEwdOe+bJ/3eD+5cU20pl81K0mTWbvl30wZbGrr/of3HPkYNOtfre/WSnDA4y
cyyiiSwF1nv/snTl3x8ID3U35NglLRu7tJatpPz/nl/5ZfK+hk8ezit8Y+WXPx+yvPzYbT4+Hu5s
ShgQ/dGmbxs+42dwd5Zj86593g9zm3Ok4K01X8lHSKD/DVcNNOhPvfOPZ10I89spo92/m91R4XHx
ePA2z3f0ydl1drrR0N8WrbugRxf3XbfccNVlr773xRnZUFPZSsvfXrP9nf/uKCg69x762jEDZMI9
dri7T9JaNQL4+vrqdUovEjqdVsnDGq1O7kk1Piev4GjFa5piorrW/3ysjLvD2lbeyZ5cZQrcWtux
6AY1eJSeYpWVd3J4sosviPB43OKlmF6nKjSPCj1PjjbYGDZcxVpIvlVtwCE3tq5bDhlktO3Vr0Q9
I8yttdVtuN+UuYlvIyM6+/holD4+qVmidDqdr08rdxBRLaqdTuVG+1YFblFpkddXfPmPpZ+5KbD3
4CH5qP/1yVf/K5pLnlT/Mjnj5mvcXcEVHRVuCjDKhEI0V5G19NY/LGwsr1m/7Ycvvs4YO7y/+ze5
qOeZlwu6X5krm3WT3Alr6dsf7RBtTO7hrhl1ifsyR/OLZs1/X3jy1GsfDxvY29+v0fiUfjMAABAA
SURBVIFO5MZ9ytVDFizbKJrLWVH5/55Zvv3bH92U+d8W15h5D9yS6KZMe64RqIg8J+Zr0Pv5GYWy
goICheJcw9LVrDjm1htoyRx0atTDI4za0MaOlNS1mkJbrwZDAk+91ZFSIipF1a8yDdejFmr4Vgyk
cr7kNZjzrbi97RJyaschF54epiZ0u4bmOXIy4AgNbrWVNNh06kI5vV4XbG70BnOtVhsQoPRVdSEh
QaK1VVVV5+fny38FTiLgaL5tuw+6Tzda3e4ffnYfcMhzFLHR3b/5/ifRXP/5bHdj6Uatzd/s9xhw
hASdub0osrkbIW/8iEuWfLjN+y45lTRqUB+jwcPYq8s/3lls9TwE4JFjJ7btOXD1SHdxybCB0QuW
iWZ79d3P3acb9dRbI1CRisrKsvJym03Ry30jIroWFBQ6nco1JuUpIHNoSP1Q3IEnewZtOXODGzAL
7JyfaVuF9rplxmRqzUjOHORfWOy6V6KwnIBDUfV3MQQFtNoqGdigNzRWyfOl4Zxvxe1tcKBfw0kQ
cCigvioDA1p1qxscUFhzFXN5ub3s6LFzlgkNNZeXl5eWKjeAt0bjOj6xWI5XVjJMT5tjFJVmqqqq
ev7NdUJZuXmFHsuEBjc/jLQ7nIs/3Oa+zP4szyOEh5w1PIc8t++mfPeuIe/Nv/+O64eL9mfE5b09
ltn+3UHhHffhkTSgb5SbSzzcsxRY//3BFi8Lq7dGgPapPuAotpWKVlLbMK4VpOeERNsK0tXN4WJb
qx3yyqWivhKpQYWZDXWXpp9ovYzV1qA5FKT3FTgfGs75YmurbW8bnvgJZm1VRPDJqixqvf2mZK2v
Sm4z6qxYgZvps6/2nj26RDPExnSP7xcVGREaGWHuFh4cbPLzN+oD/A1eDuF5tiBT8wOOj79MlY1k
92WOFXrumuHsKzgO/nz0qivcdfoQ1T107kPXy0d+ofX4CZv8GIfyCnPyCjN+PPJtxi8tuemmhYZc
cpH7AvLg9YcDh4R3DngKOPQ67ZUJ/dZtThNNt/D9L50V3qbC6q0RoJ0rONFqranjhac2yF2N7K/b
Vpif9hebq1Pt4173QOTRiQYRVbgfNaioLkZdod21TywsarVVMr/w1Ft19afDqfOjS4ON4fGiVltb
G25vuwc081QTmkSupD8V1251W20llYflFZV1wztUV5NxdFLsbpujorLypXc2iBaI691z0tjLRg/u
Gx0VLlqVOaj5Ace23Qc8lsnL99wFptFw5nL1+df7HrjVc1edUpg5UD7OGFT1cF6hjAZS9+V8m/7L
ju+8ugWjtVwU6WH4MTnDD372nGg9fS7otk40OeDIOVKw/JOd3pdXb40A7VP9cdT+nw5XVlb5+rbC
BZLpmafC0zAGpGxj9XP48LFCa0l5q1wynZF1qgYZUlRhcob/WOTK4jOz8xzOCr2uFY54MzJz638O
M1Ch50fDjeG+rCMTxlwmWkNG1uHaHwK0PlofmsVKCDuZVR3KK2itre6+BvtNoSHh6KQIOJrj4M/H
spo+EkqtuN49Hpz6K/cdMbREUAtuRzya77nPhcrK6qqqqqZ2SJ6Skf39/txL+zZzkJceEWb5SBza
T9QM8vL51+mrN36rQLtao9EE+Ct9E6Y5uDk9Zm3dvV9WjfflVVojQLulORlxlNmde/b+NHRAjGix
r/acGs1qUNfz0HNqp9I/1P+zbFeCX1VVLef8NaM9jw7u0dbdp2rwktBW6w0R3pAVuvOo65y8XCV3
/5A1/LI+osW27dlf//MlYQz6e35cGGg0+GrsNcc8chX7w93XihYrLC75/kBO7c8DwlhVFXJJl4D1
2XXnTbft2Xdtq2x1G+w3q6sFg+F0TvTB0Rz5hVbRLDdfM/TDBQ+1XbohXIMyNn9VPuRFHx9SZbP6
6f3H263TIaspwHjDVZe//dy9y1/47QU9uoi2FGY2KT9OWEhgcyIqS9OXSTXWCNBuNdwsrlr/tWgx
uaP5IrluEOuYIGMPLpluY9deEFr/86rPdokWKy13rNuSUvtzsN53UNdWGyYA3hgbFVL/8wefJosW
O1FcsmH797U/d/fX9Qkh4Dg/9L4+v4qsq9yfco+l7c8WLdZwo91wyUGbGt/LXP/zf1ppq7t283e1
P1cLxvrtvAg4muNYQbFouvtvTZz3yGStbzvtlaqysurYca++V1VVlWi6r/YcnL/4U9F6EuJjPvrX
w950AtpsIUHn4fCled2v5OU3eZlUY40A7ZdGU30y5fhs+/eZ2XmiZf696gvHyZHtOeBWQE+TQQZJ
tT/LE/7JqS29JG35x9uKTvaAmBRl5lBbYfFhpvoL4L9I3tvwdqHmefM/X9avktdcYBY4f5IabBJf
eme9aBnZKl66ZmuDN6dyFSK3uheHtOZW991Pvqrf6jJoamdGwNEcx443+Wz58Mt6/99d40Q7Vljs
bQc/3vdkeYZFH2x5duG6svJWGzre5G98Zc7t/aK7i7ZRfT7GlNZpmxOBHbF47hvlbKqrEaA9q26w
wXj13Rb105RfaK2/iEDno7mtTyv31oRzuqtf1/qfFyxv0TVuZzSZ7ortKqC4u/pF1P/82nubRAvI
VXLl/+pO8ms14rY+VOj5NDbKXH9RW8sbxm+v2Wortdf+fHUvM93lKOnOvq251X1rdd1ggtXkG50b
AUdzNGM0o3mPTPa+3wpbSfmhvMIfDuSm7stu+DjwcyuM29JyVZXN32q8tXrb5Jn/+iI5Q7SSQJPx
sfsmirZxrLn3Iimv4XCSTaKuGgHaNc2pg6rPv967euM3olnsDufvn1tWcTJKvju2a1d/7k9Rwk29
w3oH151O/P5AzqIPPhfNUllZ9cf579U3mSbHdOkd3PzusdBsd8VG1DeDt3yT0exV0umskKtk/eUb
t/eLkGeeBc4fGfvOuqxn/a9/WbDq+IlmHrClZPzy7/98WfuzjK5mN3hbKGByzGlb3YXvfyGa5Yyt
bjX5RudGJ6NKmDohIbJbqMdiBUUlazbuWfrR9qOWc3f2OeTSi9578X6hcj/+knf/3Ld7RoTcNnHY
0EsviovpoW/ZeOPDLou5YmDM1ymZorUVW8scjgp9Rx8OXUU1ArRz1dWnbvp98tUP/Y368aPiRRP9
33PLZaJd+7PR1a1S9atpZ15dr9frZWheXq7ogM1+fn4VFRVOp1MoRiNMAQElpWXVzbo1shnizH61
Q28I12U4G4NMfrdeO1w0kWxuNexeNFDnc3YNnsFgMMgvay+3CwX5+/s75E6uokIoxdV1d4B/SUlp
tVLtj0tC/Q6X1F2lKFdJndb3uisvF030hxferV8lDT4anabac4UaDfI7OuytdoGkN+S8LbfbK5t7
mW0zyK2Qv7+fzdZqY3x6Q6fTabXasrKyCH9dXqlrc3Q0v+jev/x78TP3hYY0raebHw7mPPDk4vo0
+ZJQ/zVZ+ecsafQzyia006FshZoCysrKqyqVq1BfX1/5TUuUrdD4rkH1W91/vbchONDYjK3u3AX/
abjVZfyUTo6AQwkjB13sscxPuZapf1h4/IS7Ab0D/DrOSbxDeSfqO4AYM6RvTK+uvbqFRnYzR4QF
9Qg3BzWxo81fXRHbRs3pQmtJRJdgNwUyc469uKSl93+eNsUiRfcr9dRSI0C7VtMTh+bkcdUfX1xR
ZCu75ZorvHy1taR8xlNL6vvMk29VWln9xt5zdOdhMgXIQ/wTJzwPfdWKQkPNMlIpLS0TSpFhUURE
V4vleKWCh/haX9+qyro85dmFHx87bp15x9VevtbucD7yt2Xbv60bc7265jziW/uOeXxhUFCgbPwX
FTWnh69mCwvrIpumSsZksj3ctWvYsWOWKgXvAG1YoXNe+iD/hPXuSWO8fK1cJWfOe3vP3p9qf5UV
WlZVvTDdcw87wcFBVVVVVqtNKEjOW7kI2RVMVeRWKCws9OhRz0t4K5LBnNFoKChw9YuvcT1c29vM
7GNTZ7365jO/jerubWfnX6ccnDnvnXJHXWIrK/fb4yXycc7CZnOIw+EsKVH0CE1u/eTXVDJT1ut0
5tCQvLxmjhTZPHJ3pjfo69PAmq1u8cw7xnv58nNudUk3OjkCDiX0u8hDlwRy5bz7scXu0w2pz4Xd
REe05Zv98tHwGZnBX3pxz74XdRty6UW1Y5G6d3lsL9E2fjl83H3AERURunX3AXkOTHQg7blGgHbO
dWjV4DqOeW98tOeHrPtvuSqmV4T7F/73iz1vrPz8UF7BqbfiFNT54CsbbVqNw153McWb//lyX9bh
h+8YFxvt4dr19V+lLfrg8x9/OdX65Srp9kCn11VWVFacvMHkn0s//eFA7oNTx3qzSi56/4uco8fr
n6lm2Ml2pqq62qfmyiBR0xnZbbNevefXV8pM2c/o7ozgsYKipWu2Lf/4q/pnZM1WaU5l01CY0c9o
L7fX7zff/M/mfVlHHrxt7CUXR7l/4bm2uuw4of6Ao9rTVas+vue/nxF5Dtx9gYM/58nz58KTiy/o
LJ1aFZyw1baxF32wJSYq/M2/3u3+Hh/vA/um+ibtp6GXRrspoNdrR13e5/Ov00WH1n5qBGj/5GGy
PFz2OXmsJo/A5GPogOik4QPGDuvfJSSwYeG0/dlffL133Zbv8hqMY1Xtug6kiqbU+RIYZLIcK6+v
wa++3S8f8f16JQ2/dNyIS7uFnTaozf6fDn++U9ZgSsOWsFRFvtFuBAYHFliOazR1B4Qbd3wvH42t
kj8czPni6/T/bU05fKyw/klXA5hRJ9sfWSOujKO6LuMospX9Y+n/ZCh57eiBVw6NG3bZaRdQl5TZ
v0xOl9vbTTt/aPh8VXVtmEzlnk9n7Dc9bnXlSrp283dnbnWr2W/CRfUBR5mnK/HCzYHivIroEmTQ
e+iQ+cAvni93DAn09+bMeceTmWOZ89Lqt5+7102Ztrt5Z2dK5kO/ucp9mSsGRnf4gKOh81sjgDpo
XEdaPppTCfuutCz5mPfGR0EmvzBzYFCA37GC4oYtqHo1TSmOts+3s2qwtrfvF5esM/kbw0MDg03+
lkJrfmGx/awr+Kpd7SVO9bcvMpyodrtKBgYY8wutsk4d565QQbrRPmlcNVu7wtVVULGtbOX/dsqH
qDkIDw8NdjqdlhO2gnNdKF1zVQ5b2/bBi61u/gm51bWW28+8bYcIEg2pPuAoKfXQI1ePriHivPKm
84JgL8rMmn51SFCA6JR2fOdhADCPEVKzJadlWW3lgSajmzK/Hjd4zabv0n/00OWYe4lD+8okZcrv
XhNqcB5rBFANjaayukrjOmt82iGXPPiWj3O+ouYovebqDY7S2oOaGgztHlZ0tKDh07bScvk45yt8
dVqjyVhcUEwNtkc1Z/s1Z0UV7lZJUdt2ZpVs32TN1tyaEGgOLD09xcg7Xtzw4riGQiLMBXLVpmLb
FddKWlWTWp22nrrZ6rryRw0rKU6j+mFiS8o8BByyofXob68R509jG9aG+lzgoXONS/r0vOVZQocd
AAAQAElEQVTaBKFaScP7v/nMtCsTmnkFylVXxLkvIDMI0WY+2ZzivoApwLjwqTu7dvFwI1JjZLSx
6qUH//3M3QP7KddvhaprBFCL2uMt2Uh2XQLtdtiIKtfZpyr5cJ1L5Cit3ZB1cdHAmFv/cle/YXE6
t3f1+web4pMG3zHvnuCIEGqw/dK4roSXq2S1p1Wy2nWTkWvNZZVUhdpauuOZe0b8ekx4Lw83dEfF
XXD1byeO+U0S6UZ7VLO6VdcmF+5X0pqrNqpcA6awkuI0qr+CIzev0GO7/95fjxk/8tL/bf3+2PGi
YwVW5+kDaFmOW1P354g2U2wtk1PUaX3dlInqHvr0zElzF6w5519lY/Kvj0wSaubrqxkztJ98ZB8+
vmbTt1/u2rf3YBOud/j9tCT3BfKbO/65N15774ubxg1yf0lCt7Dgd+f/9rX3vpTfTngnIT563PD+
Y4b0vaBnmFCcqmsEUBdNg8M1Tc2dxnUD2NUcudX9o9FwhNZuhfbo8qs7x//qTvHz91lHMw+X2crk
yUSn3aH3N/oF+PkHB0TFXtAtuoeAStScHnapFlWa2tXv5CpZXdtNcN3KyCqpPvFXDZIP6/GizJQf
i/OL7LayspIyH19fP5PRGOAX0q1L78v7GPwNsuShg7kC7ZamrhOj2oxDU/efaJB41N0GyA1GOJvq
A460/bk3jRvssVhkt9D7bj73qGCbduyd8dQy0Zb2/njI48n5qRMSoiPD/vbv/zVsZw7oEzVl/OBb
J6j42o0z9OrR5Xd3JsnHsePFO747mLb/UOq+nLQDjQZMIy7v/eDUX/X1NAxNRuYR0Wbyjhe/898d
v53iYVS5C3uGvzD7ZlnsrTVfyRpP//HwGQWCAv0u69fr0j6R/aK7x/eLkpmIaAfUWCOAWtUfsWnq
fj31B6jBhZdGX+i222mojeasVbK+JQUVC+wSPPCqQQIdQG2ucfqvZ/wEnEH1AcfGHXv/8uB1Wl9f
0Y5t2bXfm7sPEuJjPnr14WJrmaXm7HdMVEceM6Vrl6Abxw6SD/lzud2RmX2sovLMEXG6hgZ1964L
lU0727aPzxfe/HTEZRfH9fZ8gu7iCyOe/f1NtT8fP2E9cqzIaNQFBhgD/f3823e/m+qqEQAAAAA4
g+oDDkuBdevuA79KiBXt2Puf7rrn16NM/kZvCsvz/N70S9qRGA36/hdHiuayO5wKNKdnPL1s1T9n
NKmjjS4hgWcMPqcWqqgRAAAAAGhI9Z2MSq8s31R51qnmdkWmMO9+vFO0jDyp/tg//uOxmNvueDqm
f733RVm5Q7Sxw3mFDz29TIEJdQDK1AgAAAAANNQRAo4fDhx65+Mdon175d3PU/dli+aSCc4fnv/g
58PHPZbsbB1irVr/zesrvhSKSNmXc+ef3sw5UiDQOCVrBAAAAADqdYSAQ3r2jbUbd+wV7ZjdUXHf
E+/8lGsRzfLC4k83bP9BoAEZ+jz9r48f++eHQkEpGdnXP/jyfz//TuAs56VGAAAAAKBWBwk4pAef
WjbvjU/2/9R+x24oOGGb8rvXdn6X2aRXHTte/NDTy5d8uE2oWbGt3FZaLlrPll37bvrdv5adjyt3
bKX2WS+8f/vsRZt37auqaoV7o2Qu8P3+3Nfe++KGhxYIpXSkGgEAAAAA0QE6GW1o6Zrt8tH3om5X
j7gkYWD0wL699Pr29QWLbGV3/unfd904fPrkUT0izO4LFxSV/Pfzbxcs2yRb1ELldnz342WTnkyI
j74iPvryuAvjYrqHBAWIppNxz5fJGf/5bHfKvhxxXiWnZclHv+juM269ctSgPoEmr3qQbeinXEva
/txd3/8kgxL5vYSyOl6NAAAAAOjkOlTAUWv/T0flQywXzfPN9z9dfPWfRFt6+6Md8nH1yP4DY3vF
RvfoHh5iDg4wB/nLM+oyy7CVlB8+duKjz7/75MsU0XqfbdqfF4tWMujXT4lmSU7Nko/an3t17zKg
X2RcTI/IiNCeESFyJoSHnjbgSGFxaYlrhpQXFJX+lGPJPlpw8Jej23YfFE1xy+/fEG1pX9aR3z37
nvxBVuXQSy+6PO6CHl3NAX56f/kwGuS/pWWOkjK7/BbFtrLjRSVHjp04kl+Uc6Rg9w8/ex9qLFi+
ST5EG1C+RgAAAACgjXTAgEMtPvtqr3yIzir7yHH5WPtlqugQUjKy5UOoWQerEQAAAACdTcfpgwMA
AAAAAHRaBBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4ADAAAA
AACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9bQCAIA2oNFo9HqdyRQglKQRfv5GQ6VeKMXX
11dOVeGvKWesj4+vwhOV39RgMPj4KH1qJCDAv6qqSihFfk2Nz6kKNeibtiz5Gf2aUS86nVb5pcjH
R2M0GrRaX6EUuU0QrgoNqK6uFkrRym/o46PwvNXqtNVV1QpPVM5eo9Go0+mEUmq3Bgp/TfkFfX3P
XaEa0QRyTff+k9ds/eQcZnfW+vR6vY/ia+j52535VVW18tZPbk5LSkoFGiDgAAC0CXm0LY8e9Pom
HXO2eKLy8Ferq/ZVrvmkcXEdogkFyeN7OXcVnqj8nq7Gv0bRChU17ZlWag979SY+Mt4Qrmyu9lc5
q0VTaHW+9a/1noyrNDW5lVCQrMqatr+SFeqaVk0LXLk1VG6FasNWoSA5W6s1SleonL2uNMdXuTab
3AoJUbv1U7JCfWu2fi2dt3K58P5NapYioewWt353ply8q3Ft/ZRebmt2Z220hja6cTuvuzPRuqqq
qzSlGiVT4/aPgAMA0CbkWXe73WmzlQgFRUR0LS62Op1OoRS9TmcODSkoKBQKkie7ZEvmxIkioaDQ
UHN5eXlpaZlQijz4lBUqv2ZlZaVQijytFxQUWFBwovbX0rLyprxaWK22+td6T05RHmoXFRULBYWF
dbHZSmWdCqXIVmLXrmEnTpxo9XOYbvj5Gf0D/JtRKS0RHBwkN4ByYRAKkvPWZrPZ7Q6hFLkVCgsL
VXjr5+/vbzQazlmhTVqqnM4K75cKsznE4XCWlHSS3ZmiK0sn250VK7k767TogwMAAAAAAKgeAQcA
AAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8ABAAAA
AABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA
1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqJ5WqIZx7B9+9/o4cyN/LUtesGD6ukKHUORjDM5+
5JEV6/KE0nTh9708c6Zj/ZTZ2zOcXr/KHHXrpP6GtK9W7LZ5NX90plETRiY49y7dkJNfNxXj0Icf
XJJomfvgstXKf+t2LzB6wP3jAlPWJm/KrTh3iXPN0vO5ILnl+eu0Ip0xPjFxWlKfgTE9IvXWzMzs
XZu3L1yXdcj7xRsAAAAAaqgo4ChPWbNqxo7aD6ztmXjd44nG5PfXLM0or3mmwpJlbft0Q5X0AT0m
ThgRKPau9jLg0AcmjBsxzVa4WrbG656qsOYcycgotDCLzyUoKn7qhB5hqXsaTQTOMUvbL89fp7UE
hN86a/ozw02Z3ySvWLI5XwTGDhg0ecZ9E4Z/Mv1v21MLBQAAAAB4T0UBh8jPytqUVfujNj7Wahci
N+PApp3lAm2uIuOjFVM+EkDr0cYmTZo93Jjy/qIZS07mPuuSV6dNXTzzuudvOXL7G1ntPwwCAAAA
0H6oKeBohHboAw8uSbL+9XfLVsoTzjrzXfNmPh5fsfHFlx/ZaHPIKOTm+969RSyYvWhRVoXrToFJ
182aFBcXqhMOa/qOzfPe2L7r3CeKtT0HD3r45hFJsV2D9GWWzOytu5MXLUvPOnnlvCFqwJwHEicM
7hHkOLb1/Y/mrsmqvfVAH9ln2qSEpPhesVGBBkdZbuaBFcs/WVp36UTtXQmH568pT5oQF9vNr3jz
O1NeTLeERk97YOK0AT3CTcJecHjj+6vmfnTEevJjxE6Y9NztA+JCK2Sas2LNniA3cyIgfMId4+8b
Fh3Xzc9uO5aRduDDNZtWOwatmn9dnF6IWx769hZZyJmy+LXffHAkaEDCzAnxQwd0jwmVhQszM1IX
vbFpnZyBAVFPv/zQ1ChZctJnayfJ/yv+ZtWUp/aGPXD6LSrm7rc+MOn+wb0iXZ/5WPLGtXOXHai9
rSA66e5VM7tuXPyVYdzIpBizwTWfN81dkJxa0uiHXJl2zpRKNoDHz7klfqBrTlozM7M2rdm0cIvF
2oKp66NHvPvyeP2GtdtCEyYP7hGud+Zm7Hlxwdp1WRUNJjpxzu39B3YLNIiy3NTkeQs2nbqQQWce
e8fEWUnRcqYJW2FK2t4P39+0K2bqqpl9Zb3c9OSTN7kKHVs6+7V5Db9RI7PU/YIkhQ1ImDM9cXSM
OUjvtOQcWPrGmqXnvgbn3MtVcdSA2Q9cMyHW9fLinJx1y9bMr517OvOtT8x8vNue6b9bu6u2UnTd
Z7384DTb2uvnJItxd5/768jvfs+Ns8bI765zfffNn85dkpbR5DptwBx916RoQ+bm+e83vKqlImPD
+oVjoh9PGjN6bfbq3AoPixMAAAAAnNQBAo6KrNQjlgl9EmKMK3Nt+tDuCVF+8tnYAT2CNh7I1wXG
DggXhckpeRWujiTumf76pPDcb5LnLz8iogdMHXfdkgjtb+ZsObuxFNhvxEtPXBOduWfF4i0ZeVZh
MsdGaQ0yJqhtfIbGzflD94zdexa8kTowKfGme6ba815+dIur8WmoKZm5+6sP19iCovskDY6b/edA
+5wlb+872UgO7T9zUtaKNxY9mlkRqLcWhfZ5et70myIKkzd/umBfRdywhMkz7gsXi2a4Mg5tdNKU
xTPjDRl7Fr6fZenWZ/IDU13Ny4xzzQadacLM6S8Nd27dsOkv+wrzbSIsqleQXisy0+ctCH965hWG
3Z+8uMFid93LY5G5T1BE954B1l0bU5fmaWMG9B81PPH5x4RlzvpdhRbZkA57eNJo556/LkvNdwh7
4eFcpwhrOK2A7vf9+b7Z8eXJGz5duK8iZnDC1FvuWBzw1u2vnDzlrjdPvGXQxvfXTNlpCRw89ukH
Jj5vs7j+2siHlPP1rHa7Nv7GO5bM6GvPSF3x+oEMp2ng4L4DY80G2URv9tRPzqm4cYmODZsembE/
v1v8rIeve35mYW7dMiAnOn3JjGiR6ZpoZmj0TRMSX3/SOGPOR5vyXLnA5Mfue364MX3Hnvm7jxQH
dE8Y3GNglN/a3evnrvF7flJ4Su0NU86yrMzT2/Yl556l0W4XpLAB4xfPS4yzZX24ZnNKgXn0uITZ
T0wPmrPoxcaCgzOWq4gBL8y7LUlkr12zObnAnDAuYepj0wPFoke3eOinJvecX8f13R+U3z2zdt3p
sSxTGQAAEABJREFUN2jaxNsWh4rbn03LEt7X6WnCYuISuonctXszzlj7nIW7dh+xx/caGxu4NrfQ
iwoFAAAAAJcOEHCI4qz9GbYBAwd0DdtiE1F9YvWFyRna2Jjo6IADxabuCTFay+6srBKhj+x/f1IP
eXL7nhfTa87279m0747ls0bePzztkY1ntvqConpFi2Orl3xS355cd9rfy5OXvFX7qtW7LYaX7kxI
jA7fkSbf1rov+fd/TD5ZbM/SyEGvz79x8vDw1fvqL8ooS16+an5dO9M49IHxE6Osa5/9V22zVmxI
T3nswacnjUzYsmqTI3zypLigzM3TZe7gagTuWbd74vJ5IyPPORf05oExpuLUj+a9safuMpOd6bV/
Sck4ku9wBuZkb92Zc/IziKyNH92z8eQv67aHDZuy6rH4yTGbd+0uz8rIzipxjrZl79px4OQVK8aG
k+o5eOS0eLF1waIZtb26bkhNnvnQ64ljJ6xb8vbJSyFyt6yd+1GWa3IbPn1lQJ/nBw+INWdtczT6
Ic/8NpFx99/S1/7Nqtufqiu5et2Wlk795KU69syv5i7Z42pX5ya/+EGfhAfik2K2p6ZV1Ew02pDx
6cnMS85w6/J5I+4fs33rB5agwWMeHmxKWfza9A/qqnLlB+LkHLbaJwQ2fsOUm1nayIKkD59w+4g4
x/6/zFm2suZLrd6S9fRLd0y9uf/qjD1Z5+6A87TlatTDY0ebsufPXrSoJllbuXFv/vz7pt6SsGL3
+l1ugwdH3pGzv07YsLEPDw/MXLuoLlZYl7otc/rye8ZOjT0wL9PbOj1DUIQ5SDgzcsrtZ/6lojjP
ahdRPaOMhpNPua9QAAAAABAdY5hYR8GR5JyK8Ng+PQOM0YN7BRXuX70xyx7RKzZCGxTVZ6CpPCPN
UixEeGzcQFNZyu5sy8n2YW5GeoYtcODg7uG6M9+zOCc7S3SdOnPq0zfGxZvPioFsh7dm1GUijgJL
Sk6ZbK2F6Wt+15lG3Xjj4tce3fPJcwc/e27v4imjQ3Xhsi1XPwnbkY2pJ/tDDTCPHhBuyEldkXby
1gNnYfKObHto1OgYoz6iV0KUzpJxoP4Ud35mesrRxuZCYUqmLWjI+Odnjb91sDlQeKB33eVxx3/f
fuKHz1yfc+eTgyL1xsgIP73wSM7k6HDHka0ZJ7+F05ayI8ti6p4UG3jy5daM1GN1YYqzPLfmEpie
AVrvP2R4TP+E0LKMLftzna039ZNy92Xn1s1S2ZYuLBaBPc3GmonGy4mmbEyrn+HWzNRdOUJOMVJn
jB3eN1IcWbvbYhWtp5EFSR8RnRSrs+xO3pZTF9k4CrM3pdkMMX1iQxt7q9OWq4RYsyEvK/nky0XJ
kY1phQa5OkQ1I9OU3z060nF49cbs+k5nM9NSsxzmoYPN+iYueM3ioUIBAAAAQHSMKzhkKJCyr1BM
6DUwymzoZy7O3JSS4ZfhGD86xpwR1SvcYVmaaXXdlBHgZxDlxYUV9SewHc6yYocwuJ4/k3Xflhlz
ymdNHzt1xp1TZ5RlfpO6Yt321TtPNm4d5dZTDe8K1ylovV/Nz9r4Sbe9dE/33B2pqzcfycizFuvD
p06/JlbfYD47rFbnyWan3i8oQCe6jXx35cgzph8YoDXYjHrhLM4rO3WK21GWX9LI+JlO27oFi0Te
xIcnJT6TmPj40ayNW/asWJe6K+9cA2HozBNnTn9mcNnWzcnb1liyCsvsEfGz7ogTOi+WB502yKQV
NvlJTr2zvUTOSW1ghLH+c576jjWzSL6s5gYfLz+kNsgcKCvLYqtwtOLUT84pu6OifpbaXX913Xyk
l/+a5ZLglzDz0b0zT59optFQN12rtaRVBxZpZEEy6I0yrQlPvHNz4hnlCwN1jb3VactVWIDOnlfY
cGAhe0G5XWZYpqav8rXfXd9j9st/nX36X3LluuM80oQFr4HiAhkt6cK6uS7TOL2WtUERsvYr8usv
7vBQoQAAAADg0jHOglYcSsu2TOo/ekAfEVGRtfFIbp4xOU87dXif0WazyKvtgEMUl8ikoHu42U8v
ymsbVHpdYLhe2J1l9nO9aX5a8p8eSf6TzjQ0MX5yUuLjj/UKn/3ai/vcfhCdOSExypC5fe6L6+t6
tYwYMFUvDI2Vd5QVy8DiaPpfl+w55Dj9G+2z2c2uzxkYqm3QAvQL0usa7dugpHDdkmXrloiw6D5j
xw2aNmnKS1HOKc+mWc4qqI+InjwgMHfDikdeyaqNbMKG9RdethidFcW2CmEKrDmFXtfslHlEkL4i
K8+Lxn8jH/LQablNRXFhTWWZTlVW60zdnQp7obVYlB1as2Zh6ml3mthLLLmlFWE10w1sMN22Y7eV
W23CkvHpvHVHTls4ndaMPC9eLxOBEmEIDQ/Ti5P3s9SkBnJ5k99COB3O07+CXusuL5DzvKBCOA6v
eGPT1oLTXlicc9i1/HhVp2cqzsnKsF2RNKB/bEDOrobdcOjMQwd3NzgsyTkM/AwAAACgCTrIZd7F
OQdkYylhwhVCX7gw0+ooKUvZVzgzKWGC3s+yOetQSW2Z7CxH/4FjosI3F9Y0vbQxg+NiTc6sDIvF
TUvMadu1cXuWrcfo+LjoKKN+n6fGrUMWsDrqWmbayMHxA02NFy6xbNxtmTYpPLIk++3dZ3Xf4MhO
zhFT+/WKDsipjUsCY6LiI4SwCffysw6sXFwY1C9uZlSPML0MOFwJTthpLVin3eG0O09+bZ1p4PDo
SCEOnfwKxY6aRu+5316GL8eKx0UnDTAvdfVXWvPyxOhwYV3XlBbpGR/yjMawJTM1uUBWVnTk5jO6
nGidqZ+TZd/elIL4gZG6Q4vTMs5aJDJ27M9NjJ84OHx11pEz7lKxO8rtQs6uxtcmD7P0rOJ5WRsz
y2ZHdRVZ2zc1I7hxWFNyrCKxT1KMcVdtJzLmHkmDzaIgyxX2ue7yKBP9wiPN2l01F6ToI3pEm3Wi
oLGvU56xc3/uuPjogML56464uUPHfZ2e+RlzD6zYfCxpYsLsW/aeGiZWaGPHjb8/3s+y46tNmW0e
JAEAAADoSDpIwOEoOLI1pywp3ixy9qa4+h1wDa1SPGlQpLBu3H24uKaMNXPPws2DXhp33fP36Fak
WkVon2l39DVkfrVwi+XsITxiJ0x9Lkmk7kiXp5HtpvCxkwaEO3JScsod7ueY05qSVigmJdw1PH3e
bmf08LFPT+8fJLOVRl9QkbFm7erBd0+b94eBm/es3Z2d7wiMHR43KqLwlb99tCnvyOo16ZNnjX9+
ZsXcZXvzu/Wf9fDYOL045/Umwhz99BMTo/MObNydfcgmwuITpsXqLBuyDzmEo7Awq1AkDB45ecye
Q44KS1Z2ap6cXRWPD0ucsGHV6sLApFsmzRlnPjlCjFSWlWMzDB80dVyhPGNvLzycfFqsU5G1Y8vq
pF7T7pjyuHPz1gIRFJswa3hg7uZPVmR4Hhm0sQ95Bkdu+sI1WUvuufG1WcZFmwvtoeEJg/tG521+
5I0DzZ+6J4689FeW7108c8qq1wes3pCekmcVEdFjh0cbNq+a8dGR/N1bXtnd//k77nzJ9OnqjIrA
qOiEwT3sG1fN3VgoZ9EhMWjghEGTxZFiZ1lWRk7WmePyuJ+lZ3FaVi/ZPHHeNS+91n3Cxj1bMwqt
pvBRw/rHlnz1+xfTspyevonTtnXN5uTB102dOSl3max0Y/S4sZO7Wbe+vjnZ1TFnRcaO9MwJiQ/f
k2BZnHqoW9/7bh872nRquTrH10nd9OKOvi/d8+DHg9PW7difUSjCYvtPHBCY/MY7L+b0aLROA6Lm
vPzQNN3X0x/56FwdgpYnf7B2RfwdU2+5b3l08uqd2fkiMHZA/OTEXkFHUx9dnO75awIAAABAAx2l
oz6nNWNfoYj3y804kFV3vcb+DNugcL1la2Z5fW+UmxYsmpFz3axJN740SSfPcqfv+GT6G9t3naPp
VVGcly3beKMmTZwc6mewFaanJT/6xua1rkap+zlWvuv9VXMDrnt45qPfmlxdSK59/5OsCeMTGn+B
ozDrr3NeS59+3f3DRzyemCg/pfwK2zamZdScTs/auOoe/aTnbp/47uJJMqJJXrt+Rez4yed+I2t6
Tnl8bPz9wxPD9U5LTs7WxUsWrTuQL1uJzpyFC9aGTU+c+Vh8kHCmLH7tNx8cWb1gVeQD42e//uQz
skGbs3fp61+NumfQyZlp27p8zULT+MkP3DlVL4q/WTXlqb2nTaswa95TizIfmHT/9DunyoZxwbHk
95fMXXbgkMcWqZsPeaaK1A+W3F448enp1z2f6LrnIjfPkpJqtbdk6p5VZKxbcXvB2Dl3DJpwT9+p
8gnbseQde1ak1fQD6ixc/exr9ntunDXptpdukX8qzMw7vDqvTP7JsW/PX98Inz0p8ekn/Qzi2NLZ
r807YzBXj7P0LNZ9W6bPLpz9wNixE65LmlQz61L3rt6ck+vd17Tu2z5jtnX2A9fMnBUfpHcW5+Ss
fnbZ/C11nchY0zb9aYHx6dvHL1l8nVwEN67ZtMI0cfKp1579dWzrXvxXceZ1sybETZsxyCDXr6NZ
W3d+vTGn3F2d1l001FivITJROvDXOYsyXQv/yNlDap8ry9yx+dHFmzblcvkGAAAAgKbR9B52pQAA
oLWZzSFOp9NmKxEKiojoWlBQ6HQqdwmQXqczh4bk5VmEgkymAK1We+JEkVBQaKi5vLy8tLRMKEWj
cVWoxXK8srJSKMVgMAQFBVosdXfOXT5+6PAbRnn/8o9e/iB3X45oIjlFjUZTVFQsFBQW1kWunrJO
hVJ8fHy6dg07dsxSVVUtlOLnZ/QP8D+eXyAUFBwcVFVVZbV6uqm4Vcl5Kxchu125DqzkVigsLPTo
0WNCQf7+/kajQW7nz/7TjFce8dX6Cu8cOpi75h/ve1lY7s4cDmdJCbuz1sfuDK2uIwwTCwAAAAAA
OjkCDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKqnFQAAtAEfXx8/
rVGv1wsFaTSuETerq5UbhFJTIzTULBTk6+uj0fgoPFGtVlszQKNRKCskJLiVKtSrN/HR+EihoSG1
v/r7Ne37Bgaa6l/rPV9frcY1cmGTX9gScikymVxVKpQjv6Ws0BAv66JVyNr09fVVeN7KlUUuszqd
oofZcptgMpkCAqqEUuQURc2Im8pWqG/DNfS0zyOaQNaO90uFVqvTan0NBp1Q0MndmaIVqhEaxTdE
vjX70LaYaKNLxPnbnQW1+uGJ3D+eOFGk5GFP+0fAAQBoE9VV1Y7KijIFx5mXzKHmsrKyCmeFUIrr
uFcbaLPahIL8/P3kQaHCE5WH2naH015eLhRTc9RbUlJaVVkplKLT6wMCfGzWktpfHXZHU14tykvL
61/rPf8Af3mIX2Jr8gtbIjgkuLzc3tQv2BIyO9Lrg2WFVlcp12YzSH6GZlRKSwSYAqqqq8tKSoWC
Qsy68vE/WFUAABAASURBVPJyp8MplOKr9Q0ODrLJ5VbBxpXRz6jT6c5ZoU36EJWVld4vFaZAU2VF
pdy5CAWZQ/XnYXcWaFJ4ZTm5O1N0okHBgXa58Su3C8XU7c7K2mJ3RrpxBgIOAECbkHtceQTpcCp3
tF3L6axwKj3RaoW/pr5SL9vDCk+0ylWhFUpOVFNz+k3WZqWCAYdshMtjxfqvWdHEprizWbPIWFWl
fIXKNbSiQtE1VJ54F64KdVRVKXc4Lhvh+mq9wvPWr8pF8a2frFBF11BtTbPK4VAuI3NNVOcKlVv+
NeVC6P2buFaWzrI7E51id1al9PHJedmddVr0wQEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ao7z
wjj04f/74cM7Jkd4VVofOWj5h8+sfyAqULSmwOgBsx4YMTbyVD8s+ugRqz555r/Tu7fFmAdhY6bu
+OTR54bV9FesC7/vtWd+eGlEbCt3R62NHjZizvQBsQHivH6M06fSYm20ALi02RwAAAAAAIURcHRe
QVHxUyeMHBt1XjqarcjPzEnJsRaL1qXtOXzktKT4WJOX5dvoYwh74eGMzMNZrdUhtNOalZmTkaNk
X88AAAAAoDKMooLzwVm4+u+LVovzrc0+hjVtyz2PiNbiyDsw948HBAAAAACgcWoLOALCJ9ySOHlA
1MCYrkF6pyUnZ+vaT19cl5N/rlF+9NEj3n15vH7D2m2hCZMH9wjXO3Mz9ry4YO26rJMDSutMoyZd
N2tSXFyoTjis6Ts2z3tj+67Chq9dvyti0IT4HuHi8MK5HxseumdywfpH1mmnTrpidIzRkpm+dMmn
K3LMk28fO3V4dJypPH3HprkLklNrztvrI/tMm5SQFN8rNirQ4CjLzTywYvknS3fbvBpKS2ee8MCU
WYnRkXpr+u49b2+wNvibMT4pcdqYPgNje0SahL3gWMqOLfOW7MmQEzVHPz3/7gm29bfP3p5xcob0
HDN11WN9MhYsmLGusOGkoyfcvWpm3yAhbnryyZtcTxxbOvu1+bbaPwaOvnHktElxCd20Z80x89h7
bpw1JjpGzjFbYcrmT+cuScto5DoFfUT0zIdvnBrf1WA7nLxj+4qshl8w/L6XZ850rJ/i+qjGsX/4
3euDD89fU540IS62m1/x5nemvJhuCY2e9sDEaQN6hLu+5uGN76+a+9ERa4M3nzZ9/NTB3SNNOvvR
w8lpyQuX7A1/4HcvJQbKGfH8O889LwsVpM54ZMWmPNH4fG74MUR0kpwnXTcu/sowbmRSjNngWiRO
VWjdRBv/SA2FjZn68axeW599+U87y13XlQwe9PDNI5Ji5UJbZsnM3ro7edGy9KyzF1q5eN8x/r5h
0XHd/Oy2YxlpBz5cs2llWrk+ctCSl28M27hoyhs5VlE7u7If/fve2BsTJ8SHG/Ky1q1Zv2CzNTbp
mvsn9hkYZSyuqbXVNbXWYElOmBxfs9ZkpL24YM3qrHMPqx42IGHO9MTRMeaa9evA0jfWnFxoz11N
h5QevAwAAAAAzk1tAYfe2DPKZM9JX7hxS3FE1OjB/W+acWdQyWuPbCxsJDjQxY1LdGzY9MiM/fnd
4mc9fN3zMwtz52ypabIah94z/fVJ4bnfJM9ffkRED5g67rolEdrf1P219rVjDbs3PTpjySFToP24
dprQBcWOfSniyMYtm+en9ZqYNOjxP5sTcsyxImvF8rXb+sVPHjfx+cLDNa1QYTCZY6O0mbu/+nCN
LSi6T9LguNl/DrTPWfL2vgoP31FnGjvz7pfGBcrA5a+7C8P7xT88y9WMz6z7qzY8pnu4M3vdsu25
Inzg4D5JE6e8pi+bsiA9vzD7ww1HJt8xaELsnoy08prC5lFJfcKPHpi7+8z5k7t7/dw1fs9PCk95
f83SjHLhLMvKLBcRNd96wtSn8w6sW7N2Y7cB0yZccWqO6cyTH3vw+eHGzNo51m/QtIm3LQ4Vtz+b
dq62etTMJ+6+P6pw64ZPNmaJuGFjnk+UbWZbo986tP/MSVkr3lj0aGZFoN5aFNrn6XnTb4ooTN78
6YJ9FXHDEibPuC9cLJpREyjoI2r/emzr5k0L02yGmOjR/aJjzXvWvb9qfsCU2fGFSxdsTrZViJLC
lALRNHrzxFsGbXx/zZSdlsDBY59+YOLzNsvtr2Tln5rouT+SG4H9Rrz0xDXRmXtWLN6SkWcVNQuG
QS/EGTNNZ5owc/pLw51bN2z6y77CfJsIi+oVpNeeuz+U0Lg5f+iesiN5weLAhHEJU2fe2XOwNTqq
bNuGTRtN0ZMnXPH0TEvGnO0Z9UvyxPFBO9bOmLE3P7T/wzMnPv+E1j5n1brcMxfFsAHjF89LjLNl
fbhmc0qBefS4hNlPTA+as+jF2sXprGqykG4AAAAAaDfUFnAU5ix66q2Tv+xZ+f72++Y9eH9Sn8jN
yVmNtLXsmV/Nrb3AITf5xQ/6JDwQnxSzPTWtQh/Z//6kHvIs9D11Z6H3bNp3x/JZI+8fnibjkroX
5+2Zu6D2mg6bbLHXPGVZ+Lcli1whRfK2HOOqWf0TMtdMeapm6hsOZJkffHpwfGxAzq4SYd2X/Ps/
Jtd/1KWRg16ff+Pk4eGr93loD+uj+k8b3jV3w5J7/n5AtqvFuj0bc+57955edX922ja98damk4VX
frR59QP3LRkzKCE0fV1eRcaO5ORbbpyQ1Gtpmuu1+qi4m2K1mZuTU866isGRdyQlw2qfEJibcWDT
zrrma21b2p6X/Mjs9btcbePUFMd9706qm2Nhg8c+PDwwc+2i2ga/WJe6LXP68nvGTo09MK++AXxS
z8EjJ8eUb3zxrbrsaUN6+hMznxnS+NcWZcnLV83fUhvEGIc+MH5ilHXts/96dIut9uUpjz349KSR
CVtWbSo0Dpw0fmLEsaVPvTZvd810N+55u+5NsjMKK4TNmpGW7u7CDbdyt6yd+1GWq442fPrKgD7P
Dx4Qa87aVjvRRj+SuzcMiuoVLY6tXvJJfUyw7pzl9OaBMabi1I/mvbGnbmHemV73l3OUrkhZ/lbt
VTmr06yRL183Ojr7kT+uWOf61nt22QJX3RE/Kio5oz5Ny0l+dEGya0nOTZ67wBw9b8R947pvXZJz
2qIYED7h9hFxjv1/mbNsZc31Hau3ZD390h1Tb+6/OuPkRzqtmgAAAACgHVFdHxza6GEJD09KSIjp
Gl7fkeTR7j1NIquRRmbuvuzcuvPYFcV5hcWiR0+zUQYW4bFxA01lybuz689C52akZ9j6DxzcPXxz
oaX2mdT0jNPf1p6zd1tOXaPRUlhocTitaVm5te/gLMvNKxMx5kiTcKUDOtOoCWOnjes7MMocdLKF
aokwB+mOWN2e9w6P6RNrsm7dfTi/7omKrH1ZmY5ehpMFAqPj7r8jcWy/7q77RGo5RKxZKwMOR97+
1bttzw8elBBxYF2eceC4QbF6y9KN2fmiCXIz9p48819xKOOwZVL/mjlWETs8OtJxeP6pd6vITEvN
ckwcOtisTztyeovXGDu4V7jt8NaMky1hpzV19xH7EHOjU7Ud2ZhqrSscYB49INyQk7wi7eQdPc7C
5B3Z9sFRo2OMmzJq/pq3fW1GuWh91ozUY3XNfmd5bp5VDDb3DNAKh9uPtNvdJynOyc4S/afOnGpY
m/zhlgOphY1cwuMoTMm0TUsc//ys8A83Jq/bXeguCLNl188uR0lhrk1E5xw4eblKhSXPWix6RZvl
2l03Lbls168g1sy9qXmJkwf0itTlZDR4S31EdFKszrIjuX4JdxRmb0qzTRzcJzZ0T1ZtYNSwmgAA
AACgPVFZwBE2YOw/H0sMz0zdtC45M6fwkMMvYdLEaWadodFXOO2OivqxJ+yu9p7r7gC90AYF+BlE
eXFhRX1rzeEsK3YIg+v5utcWl5Sd+W62cvupF1S4QpOS+vZqheumA71W74odtPGTbnvpnu65O1JX
bz6SIRuc+vCp06+J1Xuc4a4PJhxl1lNvK+wFhVaHs/ZT6SP6zHnizoli/9otm1bLOVBQETh87OOJ
J8/yO23JG/fmDh80ebB5647wycN62DPWrMv0dFPMGd+xpMEcc56cYzptkEkr9D1mv/zX2ae/ILdm
jp3W6NVpDbKwo7xBlFNRXFhmF40HHA6r1Xnyc+r9ggJ0otvId1eOPL2QNVBmDXq/sACdPa+wTdrZ
cs47G84u+bPOdTuJ+4/klnXflhlzymdNHzt1xp1TZ5RlfpO6Yt321TstZ+YXTtu6BYtE3sSHJyU+
k5j4+NGsjVv2rFiXuivvXNXnmrcnn5dLuEPWWpm9fm7LJVMva63+gzmLC532Bq/NdTiFPlCvP63a
DHpjoF6EJ965OfGMaRUG1g8i27CaAAAAAKA9UVfAYYweExfnyPrLi6tW1nYfoAvvOal5X0EGE7K9
3T3c7KcX5bWtPL0uMFwvm/RlDQfjbObAnDpzQmKUIXP73BfX1/U5GjFgql4YvPtgQm/W6049ZTDJ
lmfd70H9Bo3uZt367Ko/bantz0I7NH68QZxqc+Zn7FmdOWhm0oAE0UuWTF5+ILNVOkpwVhQXVAjH
4RVvbNpacFoTtzjn8Flt9Qq7TbaxjYbTvoXXNeUoKy5xiqPpf12y59BpKUbFoX024QjML3EaQs1h
epGlWB8Q7j+SJ/lpyX96JPlPOtPQxPjJSYmPP9YrfPZrL57dG0tJ4boly9YtEWHRfcaOGzRt0pSX
opxTnk2ziBbSBdWEgHXVpDdGysXJZnWcnhDJ8M5qE5aMT+etO3LaYu+0ZjT3fh8AAAAAUIy6Ao4K
V8tZOB0n2/OBMX0mxuhEUzuSrOG6ccDRf+CYqPDNhTV9cGhjBsfFmpxZGZbW6TrRdX1HfRtSGzk4
fqDJq9dZMg9k2PrExvcI3FnTE4R8bb/oSL2wnHxbu6Oi2HGybWzunjSgq9AfPvX6Esumjdn3z0yc
E+EXfnTP6t2Ndpdgd5Tbhdbg7TJQnrFzf+64+OiAwvnrPHQj4iqclm1J7DU0xrQ2t+aeDp0pdkCP
IOHdyf8Sy8bdlmmTwiNLst8+x90fhVvTLNMm9EmK3bzrzL9W2Eucdr1W6EQr8/CRvOO07dq4PcvW
Y3R8XHSUUb+v0SF18rMOrFxcGNQvbmZUjzB9ywMOERkbF23Oyq+5SyUwpn98hDNzR82tVQ1mlCMv
a2Nm2eyoriJr+6Y8LtMAAAAAoDIqCziyUrMtEwbdNbFP8uIsQ+ygh2eOH6hv5ntZM/cs3DzopXHX
PX+PbkWqVYT2mXZHX0PmVwu3WBzn7taxKZzWlLRCMSnhruHp83Y7o4ePfXp6/yCZqnjxUkfO3qWb
R7w+aepLBSvmbSkMGzxmzj2u8VxrW7nFOfszbIOSJg1avS85I6DX1AemTIs54w0qcncnby3oOzFU
ZK7Zk9x4/5f2wsOHxKCBEwZNFkeKnWVZGTm5wp381E0v7uj70j0Pfjw4bd2O/RmFIiy2/8QBgclv
vPPiWZ2MHtqdJYfRAAAQAElEQVTx1epJ990/87Z8x5oVWdqBkyY97RrA1W1vnA2+QsaatasH3z1t
3h8Gbt6zdnd2viMwdnjcqIjCV/720aa88pQ169cOvmPaH+4Uy79Ktml7xvYd3U+7dcGqt7Mq8jMt
9knRkycOKpZ1WlKYkmHJb52rPNx/JDcv1MZOmPpckkjdkZ6cY7WbwsdOGhDuyEnJKT8z3TBHP/3E
xOi8Axt3Zx+yibD4hGmxOsuG7EOtcidOxKCnZ1oXbThSbAqffPuIuIL0RzacfY+MZfWSzRPnXfPS
a90nbNyzNaPQagofNax/bMlXv3/xHAPl9Ey64+NZfTJeXzD9Iwu9cgAAAAA471TWB0f+7vWPLtbN
nnTH5kny1LM1ZcP6+UcTZ0aJ5nDaNi1YNCPnulmTbnxJvpvDmr7jk+lv1I6Z0nLlu95fNTfguodn
PvqtSQjb4bXvf5I1YXyCNy+tGSflETFl1i33fXaPqzvJD5dtdtwyIrDmj47c9Hl//3TO9MQlK68z
CGduavJf1/SYOcHY8A0cBdmb0qwThxeu3pzt5lIL6749f30jfPakxKef9DOIY0tnvzbf5uGDrXvx
X8WZ182aEDdtxiCDTFuOZm3d+fXGnHNd0VCSs+Cpt8TDN0598g/3y5KZqSveL5s8qavwjqMw669z
Xkufft39w0c8npgop52bcWDbxrSMmqt1HHkH5s55K+uBG2fOvHOafPOCY7mZ6Ydqei3J2rF27pob
Hx5z4+uyTgtSZzyyYlMr3V7h/iM1rqI4L1sGSaMmTZwc6mewFaanJT/6xua1Z9+fIpfAnPL42Pj7
hyeG652WnJyti5csWndABjQtjduEM33Dpl1RI59/0uyKMTLSHl2w5uwxYkVNdyHTZxfOfmDs2AnX
JU2q+Uipe1dvzsllOFgAAAAA7Z6m97ArBToWfUSfp1+YnpRzcvxadGL66BHvvjxev+a1KUuOcJ0F
FGY2hzidTputRCgoIqJrQUGhnK5Qil6nM4eG5OW1/GayJjCZArRa7YkTRUJBoaHm8vLy0tIyoRSN
xlWhFsvxyspKoRSDwRAUFGix1I0Ydvn4ocNvGOX9yz96+YPcfTmiieQUNRpNUZE3F3q2mrCwLnL1
lHUqlOLj49O1a9ixY5aqqmqhFD8/o3+A//H8Zt3P3FzBwUFVVVVWq+deulqRnLdyEbLbldvby61Q
WFjo0aPHhIL8/f2NRoPczp/9pxmvPOKr9RXeOXQwd80/3veysNydORzOkhJ2Z62P3RlaneqGiYU7
enP4wH7dB44bOzH02OpXUkk3AAAAAACdBAFHhxI0YOxLj8UHFRzeuHjNgt3KnZMBAAAAAOD8IuDo
UPK3rBi+ZYUATnJkbZ9y3XYBAAAAAB2djwAAAAAAAFA5Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAA
AIDq0ckoAACAt2wnbOXWUqfdofc3+pn8/IMCBID2p6ykzG4rK7OV+fr6GE1+8qE3GgSAjo6AAwAA
wB3r8aIf9xzI/PbAsV/yzviTj49PZL9e0YP6RA/sbfQ3CgDnT2VFZU7GL3JV/Sn1R0eZ44y/BnYJ
ir7s4t6X94m4qLsA0EERcAAAAJybvbT8s3+vle2lxgpUVVVlp/8sH9tWfn7pmIGVlZUCgOKqq0XG
9h92f/p1aVFJY2Wsx4tTN+2Rjy6R4f2G9RcAOiICDgAAgHPL2Pq9lyUrnZUpm/ZofDSiWgiNAKCc
6mofodm68nMvix/PtWxftVlTLVz/07C6Ah0KAQcAAMDpqqs1st1zVsunZ0Ronwu7hYUEBgf6Hz9h
tRRY0w5kF9vKTr2uqtpHo6mSZ5NpNAHKqBY+mnMMmzD4kuhuYcHh5kBHRWV+QfGhY4U/HMxtWMC1
gsuEo5qMA+hQCDgAAABOqXBWnJFuhAT6TxmfMG7EpX0v6nF2+V1pmeu2fLdm0+76Z2TGIVtNVaJa
Q8MJaEuaanHGWjb8sotv+NWg0UNiA/zO7FLUUmjdtOP7lf/b+VOupe7lrhfLRLKKjAPoMAg4AAAA
6lRVVxcXWRs2mWbeMf7264YbDfrGXjJ0QIx8/L/br16wbP1/P99T+6R8B6OfISwyXHjBP8BfljfZ
goSCgoODA8vKHA6HUIrGx8ccEqwNNlRXVQul6A16o2T2FwoKMAVUVVUFlZYJBYWYg/1LAp0Op1CK
r69vcHCQb6BeKMhgNOr1Or8urtGLio8XlxRY6/90ycWRT/6/m/pc2GgHouHmwKkThsvH+q/S/rbw
o8Li0trnfTQ+XHUFdBgEHAAAAHUqnRWu7gpr6HXaVx+/64qBF3vzQtl2embmlIsiw196e33tM84y
R1CX4KvuGi8AtLafv8/632sf1f864vI+L/35DoNe581rx48cMKBP1L1/+Xfu0YLaZ2ruVgHQEfgI
AAAAuFTXpxvSomfu9TLdqDd9cuKf77u+/tf9X6f/svcnAaBVldnKNi5ZV//rmCGxrz8x3ct0o1aP
rub3XnwoqluX2l813KMCdBQEHAAAAC6aBhepP/v7Wy6PvVA03dQJw6+78vL6X3eu3qbkHRlAZ7Dn
02Rned3NONFRXZ//w62i6UICA/41d5qfse4WG9fqX82qCqgeAQcAAIDr6o36gOO6xMsnJl4mmmve
IzdfFNm19ueCw/n7k9MFgP/P3r1A11EedgKfK90rWbIsYVnG5mC5uxKpI3BX9m5tCi4ONKaU4pIt
tD3QJmlCOXibNik0oadNKBSSdNOQJjQk9LhLExqa4raLt0uhKY8N4AS22GmwOAbhJtImsqkFkmXr
Ld2rx869kt+yY2Np4LN+v6NzNLqvufON5vH955vvmyY9nftf+uZ3D/75xU+8v/yY/kRP0n84d+En
NvzXg3+m9MMB4RNwAAAcaqGeSRf/zml3nHHLr195cHrHs9sjYJq88u0dB6evv+qipefURKfh6p/5
zw11k6MjpfLjH0VA0AQcAADjBy/eXvHT/+ns6tMd0OTS1Q2La6ompt/44evDA0MRMB3aXvnBwekP
/uK7otP2a7/w0wenNeGA0BlFBYAZkS4uLi0tqaiYGyVrwYL5UeIWLz47SlzyMy0pyVRWzouStXDh
gmjm9XT3DQ1ODup5+cU/EU2Hq9618i8ffmZi+ocv/+DHV70zAk7PYO9A5643JqbPrz938cKzotP2
7osu+KMvF4+MjEaFBlwLptrnxIezefMczs6cmZ4xh7Px8fGOjs4xPT0dRsABwIwYGR0dHBrq6+uP
ErRo0dldXftyuVyUlJJMZn71Wa+/3hElKI6N0un0/v3dUYKqq+cPDQ0NDAxGSUml8iu0o2Pv6Oho
NPOKCtduy+eU/PR/WRZNh8vX/MTBgKPrtc5oVQScps54Uzog3sSi6TC3rPTile/Ysu3VeHp0dKy9
/Y2jXjB//lnZbK6/3+Fs+jmcMe3cogIAzHapA1e/zvuxRfEl3Gg6vPM/nnNwerAvuTNpOIMN9R/a
lM6vOzeaJkd+lIvhEDABBwAw6x24835eeVk0TYqKiirK50xMD/UNRMBpG+o9FHDMq5gTTZOKuYc+
anxcRxwQMAEHADDrHbhkOzI2FgFvV0XFh9KHkZHp21o12oAzhYADAJj1DlSa9u2fttvscyOjfQcG
TymvTLp7QjgjlR3W02dXd180TTr39R76IyXtgIAJOACAWe9AjaaruzeaJm/sPdRtXnmVgAOmQXll
+cHpfd3TFkfu3T+ZlYwfNmI0ECIBBwDApM79fe0d+6Pp8NLOtoPTNUvegpEX4cyz4NyFqdRkANH0
b23RNPlu8w8mp7TegMAJOACA2e7wSs2jz26PpsM/bWmamIjrY0salkbAacuUZs45b3LEkye+/VJu
ZBoG3dzxvV2vvd41MS3fgNClIwCAWS51qGn6pseef9/Va0pLMtFpaNvT+a1/fXViuqK64sUntp3g
xaWlpfGch4eGowSVl5dns9mRkZEoKXHQM3dueX//wPh4crXIdCadyWQGBxIdprd0Tmm8jNnhbJSg
uGyHhodHp6PCf5KKiorKy8v6+qbtPpGTEa/NTEnJxPTAUPbhJ7Ze9/MXRafna//wrcP+Go/cogIh
E3AAAERxpXui5fsbXT1/9Q9bbvqVd0en4U/+xz+OjU1W47s7u7c+9n9P8OLKynlx5b+7uydKUE3N
grhqOjQ0FCUlrg+ffXbNG290HCyZBJSVzSmfW763sytKUFVV5djYWG/vtHWBeTLiso3/hYYTTFXS
6XRNTXV7+xtRguJgrqQkczCO/NLXn1h/6cqD4zG/Cc2tr/3zt1+amI4/NkpJNyBsgQUc33v8MxEc
6Zb//lDEdHj0maYIYNY6rBHHxr/95iU/+c6GunOjN+XRZ1781r/unJhWZYLpFSdlB/PInr7BT9zz
d3/28fdHb8rA4PDv3X3oNHJc6w0Inz44AADyDt45kRsZ/a27Hnhzg1C+2PyD27/49wf/HBt3Uz9M
s/FUavxAdxlPv/BKnEhGp258fPyjn/36D/+9c/LPfBYZAaETcAAAFBxWvenc1/ve37vv9c7uU/qA
pld/+Ft3fXVkdGziz3yTEM03YAYcnhx++W+e+MrmZ6JTEYeYH/vs3zz33X+b/LRIEglniMBuUXnH
Fb8fAQDMjOJMZjSXm5je3d51/Ufv/eJtv778HbUn895Hnv7X2+451HYjvj48ntLkHWZGKr+JHQwQ
7/mrf27v6Pn4hqtP5q179/fe+tm/+c7L/+/gI2PuJIMzhU5GAQAmFRWlyuZV9B3oHrJzf9+vfuzL
F698x/vfc8nFK398yrcMDmW/+cLLX3n42e/9sP3gg+OTI4WoM8FMGYvGi/LBxORWtumfnn/8uaYP
/uK7fuGylQvOmjflW+KN9MFHvv0PT33niM/JByURcGYQcAAAHFI6p7SnpzcVHao4Pf/i9+Kfyoqy
d//UBef92OKF8+dVVZR37Ovt3N/z0s62b3/337LZIwZbjcONscgFYZhZ8RYaZxOHZxz7uvs//8A/
xT8r3vljF618x6IFlQurq3K5XMe+vtfau/7Pv7y8q33vUR+S7yXHpgpnEAEHAMCRUhMdGE4OqjKh
p2/wfx154XdK+Zv5U2pMkISJjCM1HhUdGShuf/WH8c+J3zvZ74ZtFc4sAg4AgCnkK06FhhgnmVcU
Ot04ol8AYKZNbG6j42PxdlqUOulNtfBbOys48wg4AACmMFFxGovy14cPv2PlKPnrwPm+RCcrS9IN
SN6BmKPQm8Z4nHRM/bJCtDFxT0pK4w04Iwk4AACOa6IBx/iBBh3RxM0r+QfHo/HJ5w/Ul4C30mS6
mBofPdixxsSvyTFgJ1JImyqcyQQcAAA/WuqIClMURXragLepo9tRHb3xAmesoggAAAAgcAIOAAAA
IHgCDgAAACB4Ag4AAAAgeAIOAAAAIHgCDgAAACB4Ag4AAAAgeAIOAAAAIHgCDgAAACB4Ag4AAAAg
eAIOAAAAIHgCDgAAybwdwwAAEABJREFUACB4Ag4AAAAgeAIOAAAAIHgCDgAAACB4Ag4AAAAgeOkI
AGZAKpUqKclUVMyNkpSKysrnlI6WREkpLi6O55rwYsYFW1RUnPBM4yUtLS0tKkr60sjcueVjY2NR
UuLFTBUlvUIzmXTy/0VFRak5c0rT6eIoKfE+Icqv0Lnj4+NRUtLxEhYVJVy26Ux6fGw84ZnGxTtn
zpxMJhMlZWJvkPjGkikuLnor9n5xCTucTb+SkpKioqJZczgrGxub5r1fvDvt7x+IOIyAA4AZEZ86
xNWZkpJUlKB4Zpl0Zrw4uepTKi9/ihYlKD6/T6WKEp5pvJz5yn8q0RUaFeoz01QfPqkPKYrjjSif
zUUJiuOqVCG3ihIUr8pC3T/JFZqfV6EGntwWWtgRJb1C42IdTyW9QuPizac5xcnV2eK9UBRN7P2S
XKHFhb1fwlvoxOEsStKBw1ly8W4qv/dL+v+2cDiboS30uDu3t/RwFk27wcGhJC8DvP0JOACYEaOj
o7lcrq+vP0rQokVn9/T0xvONklKSycyvPqura1+UoPhiV1yT2b+/O0pQdfX8oaGhgYHBKCnxyWe8
QuPFjP+XoqTEl/UqK+d1de2PEhTPMT7V7u7uiRJUU7Ogr28gXqdRUuJa4tln1+zfv3/ar2GeQFnZ
nPK55Qmv0Kqqyri+0dvbFyUoLtu+vr7h4WyUlHgvVFNTnfDer7y8fM6c0oRX6Pz5Z2Wzuf7+WXI4
S7RsZ9nhrCfJw9mspQ8OAAAAIHgCDgAAACB4Ag4AAAAgeAIOAAAAIHgCDgAAACB4Ag4AAAAgeAIO
AAAAIHgCDgAAACB4Ag4AAAAgeAIOAAAAIHgCDgAAACB4Ag4AAAAgeAIOAAAAIHgCDgAAACB4Ag4A
AAAgeAIOAAAAIHgCDgAAACB4Ag4AAAAgeAIOAAAAIHgCDgAAACB4Ag4AAAAgeAIOAAAAIHgCDgAA
ACB4Ag4AAAAgeAIOAAAAIHgCDgAAACB4Ag4AAAAgeAIOAAAAIHgCDgAAACB4Ag4AAAAgeAIOAAAA
IHgCDgAAACB4Ag4AAAAgeAIOAAAAIHgCDgAAACB4Ag4AAAAgeKnzLrosAoDptmBBdVFRanR0LEpQ
SUkmlxsZHx+PkpJKpTKZdDabixJUXFyUShWNjIxECUqn02MFUYKmdYWe1IcUpYqK0+lcLhslqLg4
nYqikdFEV2gmkxmNt89EV2gqXqGFjSW5LbSoqKi4uDiXS3QLjTeW+H92NOkVWhLvE8bHk1uh8V7o
wN4vyRVaHK/TkZGEV2gmLth4e4kSVFJSUtj7JbtC0+ls0nu/4vgwOjOHs9TxnnjrDme5aT89iY+P
+/d3J3na8/aXjgBgZsSngwnX/DPxCcRIbizBVCU+OYtPlbLZRM8I4/OkoqIo4ZnGSxqv0IQrihNn
hEmehsaLWZQuTvj/trQ0PhFPJTzT+P92JM5UEozJ4mrMgVP85M7F48WM68MJl22qqGh8bDzpvV8m
E6/NJCvhccEWAo5Ed0SZTPyPFCVctnGqMjaW/OGs5C06nCW8k08lv4W+pYczScSME3AAMCPiSml8
LO/r648SNHfu3MGBoSTPWkoymTlzShNezIqKufEV4oRnGl9OHB4eHhgYjJISV2PiJe3vH0iyzlZa
WhovacJlG5/fx5X/hGc6Z86coaHhoaGhKCnxYs6dW97f35/kKX5Z2ZzidHHCZRtXn+IdYMIzLS8v
i9fm8HBycUNcGY5nmvhilqdSSe9y4/AoroHH/7pRgmbN4Sz/jzRrDmeDCbcDmp30wQEAAAAET8AB
AAAABE/AAQAAAARPwAEAAAAET8ABAAAABE/AAQAAAATPMLEAALNEuvE3Pv4/r18aT/Vu/7tfvXPL
qwdGiS1ZtOJP7v3t9dUDT372tpuf6Dk41mhJ7QUfuO7yqxrr6heXR32dLc07H/vHRx54fu+hwUgX
rfhC/o2HzyXX09XZ2vz8xvuffGrXyIEHy979sTvu+9maeKqn6cFf/v1nWw8Ofzn/gs/ce8u1i/Nv
fOG+O2/Y3H7YSKfphmtu+fsPLSuNouFXNv3yR59qPmrQzEzlVbfdcc+aquGmB68+/DNPV/rcxjUf
fv+6tfU1Cysy8RfraN/zWkvrk08/9dBz7b0H5lL3szf//e8trzzORxxazJMropLai//83hvWVhxb
CIVn69/1lXvfd2HJwJZ77vzNR/dmM7Ufu/eODedNPeuOp7909ae3dx716NzFV1135TWNdQ1Lz1lY
EQ33de5ua/3Wo9/Y+PSuztzELNZ9/d7rVpRM/ZlR19abP/wXj70eAbydacEBADDrzDv/p35myY+4
0FXTeOVX/vSWW69Yfv7i8tK+gdKKmvNXrbn1ro//+XV18070vkxl9Tkr1lz751+94zOXLji2vlxZ
v3L14kOzrmlYeeHi431SVeOa2tLCZOnSlY2Lk7kyV7b6N2555E/fd21jHARkhvu6O7KZhYuXrlhz
6a233bTh/Gn5DlMUUba9dUtLnDRkGlbVLckc/YYl9csb4tdld21p7s5Gp6ykftUXNn7qnuvXrD0/
XqhcT18uXpv156/+wM3vvWap653AmcMeDQBg9ilZeuW6JQ82v9p7vBfMX/aR37n2wupo+PvP3P5n
Dz/aPBjNr13//vfe9Qv1a2/84Eea//jTTYOHvTq3/f4//rVNu7JRuqZ+6dpL19107er6knOu/dB1
W1s2bj7UjiOK+gaiirrLG6s275poBlK2Ys3yJdFAT7a88pgspGRx3eX15fn2DtlMZUXt5Q0H3zWD
an7y6ruuX1YZ5V55/MHb79/atC/+8vFC1a9bf+UH1pRN8Ya+HX/44Xs27Tr0QFVV5djYWG9v35Gv
+1FFlOvcuq1tuLG+sn55XfXzrUe0laisW1VbGcXrYsf29kJh5nZ97r/d+LmJL3zpTY/ctnphtu0L
v/u5+14dmOIbzl922yc2rI9TpK4dG+97+IHn8k02SubXXn7FlTf9bNXw0a/ufvRTd97yTE8EECAt
OAAAZplsd5xrvPOnLlwx/7gvObfx4nX5e1k6H/3aI5ubB+NYIbtv1+avPfJoe/zgOVetX1aTmfJ9
I50trZv/8isfuu/FfBW5etlVDVWHBxcdLTu295XnQ42Jt8+vW9dYM9y244X2KT5rYf3Khoooatv6
0HOdUVTesKZuYSaaYWUNl62sj6KebQ/ecs/zhXRjYqF2bvqze37u1+7Z+MpIdLqOV0Qju5t2tuQf
qV1be2SSMrdmbX3+7p7dzTtb+6NTlG685ppr4lWZbbn7jo2fe2byhpR4bT626S/es+ELm9tOf4kA
3i4EHAAAs0z7jqdeGYwWNV7fWHmcLhfKGlYtW5h/5c6nmg+7mL+v9ammfN8OCxuW56OH44rr6jua
820tymtqy0sPf2bfziebByobJu9SKdyfkmvZtuO1YxtmZCob1uS/w+7mFx97rrUjP9OVK6qjmZUp
P3dxefy7p31vx7E9euQGe6etm48piqi3bXtTW/z7nMbGmsNvApq3dFlj/i6ePVu37emNTtH8+mvX
1Mef3/HcNx77/uDRz+ZGpm+JAN56Ag4AgFkm2/0vz+7sjCovvGLlkinbRGSq6mqr4t89u3a2HnGn
xWBrU3uh3UFtQ/Wbu9O554XndvYU7lIpmbg/JbvnW9vah499YUXtuob4O3Q3N7XubnmxOf4a1XWX
1FdGMyuX7cvX+CuXLl4y461FjtG/Z0tzPj+qP//wtirpOE6qj4OofCcdg6f6kfOWXtCYb4nT/cLT
ra/JMoAznYADAGC2Gdz7vRe++XpU2XjxuvOmyikqquqq8zXsnq7uniNrxT19nfmAo6Sqbv4JAoD0
koZCp5hRd2tz9xGNDrK5zqathbtUli1ZNHl/ypO7pqh519QXOh/t27WleaC3fVehA86aC1edUxPN
pNzA9m274gWsbLz2MzdfvHrRzHVXN2URDTZvy7dVKa1d3nCwrUqmfEXj4nwTjOZCynOKFtYuXRL/
ynY2vz4QAZzpdDIKADDrZPf/+ze27P6VX66/5tL6h5p3Ht2AoqSstHDvynDf4FFPDfcPFB7JlObH
Tz22QUG6pnbphWveddN1KyvjNOSVpx5qOrq7yuH21seaB9Y2rF63pjt/f8pD21unqLeX1a1aFtfM
4/ijqSvfAef2V/IdcC5pXFE3d2fnKfdDcfJGWp/edPeqmz+5pub8K274+hXv62hr3d7c8sJz2x7b
Ntl7xdEqln/yq/d/8uhHB7fc80f58VyneMOJiqgj31Zl9cLq2kvqyx57vVC8FbWr66uiaKB5266O
U26CkS6tKMvf/5Id7MyeZF8bVetv+/z6245+dOqhZwHeZgQcAACzT27opS3/8sJ7funCNRdfuGnn
liOfjMON0uO/dTLgOOKxzIob73j5xsMe6Gp78qFHPrdp+xSdYub2bn96Z8+qlRuuy1Vm92z8Tltv
9pyjXzO3Zm1j/sHdza27858w0vqd1t3X19cvXbb2vLKtTad8p8Yp6G/f9Kk7W6+4esP61WvPq1q4
dNnl8c8VP39r24tfvH/TQ8/vPeVeMCadVBFl21ufbBlY21izovGcec+39hY64FhRaMny5JsbIHZu
YU1lc8MzPfwMwNuAgAMAYDbK7n5pc9PPX7hq+TWrFmxpOvKpyRRjaoVoI3eCFxTkOlt27T5OU4vd
zVu3961cW52Jvr/jye9P0bJg3tLlFxbGcDnYrWZv247t7ZfXL156yU/WbGza9WZThpOTG9z66N/G
PzX1F6xbtXztxSvXnl9TunTlrXctv/yhu2/4y9Yj5n6yw8ROMZspiijX3fTcruHGZUsa6pZkWptz
6bqGiZYsLza1v5nhTrL9+TVVWpIpLTnJdxgmFgiYPjgAAGalXNcLj7/YEVWtvaLQh+XhsoMTF/xL
K45qqRGVZsonA47s4fdL5Lbff+cF6258x5W/+0u3P/jQKwNRdf31N9/wgYapr6VlC3epxBOvbJuq
icfB/im6Wl/YdaCxRt+ub7V0x7/r48p/Ut1/dra8vGnT337oI79/0YaND7fl8q0wLrv4BGPrntBJ
FtHI7uYdLdmodOnyxsXpKFPVsOqcuMBbmnbufjNdhI5M3mRUUlZT4romcOYTcAAAzFKvNT3/VFtU
2vCuq2qPDDKyA60Tg4lUL6g8Mk2orK6qnHjBvqkq3Lmepuefvf2OLz/w/SiqWLbh/avrpgwjcns3
/8FH3rHuxvcc1RpiQqZm9Zra/PepXn3P1+//3lOFn298/p41+YFdSs9buXpp0nX13pZt934tDoPi
r3ROXfXpzf1HFVFv286t7fmuNy6sLy+prl1bW54fIPY7nW+u0UrHrrbd8a+SmoZF5RHAmU7AAQAw
W+1refi5luGSpVddUXdEwNHf2VpoLlG5qLam4vAnys5tWJwPOLpam09wx8S+nQ9s2hrHAZWrrr5p
1SkP7FqyuG5tfb42Pty1p7h4yycAAAsrSURBVKXtsJ/27kJjhNq1DVUne7/F9OnZVxg+JkqXRtPh
BEXUv2dL054oqlrRWLukvjCcSvvOLW1vstuR3raXm9ri31UXXlZ3bvID3wIkS8ABADBrjTQ/8/z2
vmjJqtUNRwQZk+OVRktXXtNwqPpdsmjZNavyfX92NO848ZClr237xuZX8gO7Xn7tyrpTrFcvbFi5
Iv4yfTs/9Qd3/twNf3jo54N3390Uf2b5ilV1C2esrl5TX1c399iH00vq6/Pjrfbtfa3vzfSFcazj
F9Fk4S9pWH5JYSiZfGnvi96kiQwrLtU1V151XtnRz2bS86QewBlEwAEAMHtl217c3NQdlVQtPLJR
xGtNzz6Vv/Jfc+2Hrvv1xsr4yZL5ddd/6Lr1i+MH9zz2+M7OE3cJ0b9r86M78i0UGtdd31gWnbxM
ZZxfVE4MEHtUI5Fc5/ZtbXFdvTJOQKqjmVFWt/6Dj3z99vt+8+JL6isniyRT1rj+us/cuKw0nzW8
uL0rmh7HL6KelsJczlt9/Zo4Turevq31NPr8HGnavHlzvCpL6m+9c8PHLq2tKSQaJfMXr7vupv+9
8bevWapvDuDMYY8GADCL5Xq2PL5j95o1S456fN/Ojfc/s/quS+sXr77tT1ff2jdQWjHZiUPLP27a
eBIDtbZue+qxtpUfWHrONdeufKjpxegkVdRe0pDva6Oleecxg7CMtMYPRvX11cvW1Vc+9vqhWn9p
4/se/8b7pvi03U/8xu1PbYlOTWnF0suvveHya+PJgY6uqLJ6ol/VOHN57nNfe/G1o5KdiuWf/Or9
nzz2U9qf+80Pf/WpE7a8OLKInm898MnZrl1bWgYur66qr873rrqleeDoMV4ztR+7944N5x32SMnS
W770xVsKkx1Pf+nqT2/vPPjUvp2f+vTGeXduWL94+Ybblm+IV3lfVFlRyDmyLY8d/aWq1t/2+fW3
Hftl9zzw0T/+9IwO0Atw2rTgAACY1TonG2sc7bXn//q9H/7KQ9v25McZLaQbw207Hvjsne+97+XO
kxnRY1/L5s07egotFK45/2QbcSyoX3nh4sKXOjBA7OF6217eWuhRYsWa2ppoJgxu/9pf3Hz/M082
tXXkQ4XyhYV0Y7i95eH7775iw1c3t0zP/SmTjldEue6mbbsmBuKdoiXLqcu2bLtlw203P/Tcllf2
dPRlCunGwO5Xtj5wz19vbpvWJQJ4S6XOu+iyCACm2/z5Z+Vyub6+/ihBixad3dW1L55vlJSSTGZ+
9Vmvv94RJaiiYm46nd6/vztKUHX1/KGhoYGB5K7fplL5FdrRsXd0dDRKSmlpaWXlvI6OzihB8RxT
qVR392nchXDqamoWxJtnvE6jpBQVFZ19ds0bb3SMjY1HSSkrm1M+t3xv53TdVXJSqqoqx8bGenv7
ogTFZRv/Cw0PZ6OkxHuhmprq9vY3ogSVl5fPmVMa7+ejBMWHs2w219/vcDb9HM6YdlpwAAAAAMET
cAAAAADBE3AAAAAAwRNwAAAAAMETcAAAAADBE3AAAAAAwRNwAAAAAMETcAAAAADBE3AAAAAAwRNw
AAAAAMETcAAAAADBE3AAAAAAwUudd9FlEQBMt5qFC9LFxREAADNgfHy8o2Pv2NhYxAHpCABmQE93
byqVGk/2oJtOp0dGRqIkpVLFxcWjyc40VVQUl+3Y6GiUoKLi4vhEKukVmkmP5JIt21Sq6K1ZodHY
aKJlW5wujs+Jx8fGowS9BSu0KJYaHUl4YykaH48S3liK0+nReJ8wfuav0Nmy93M4mzFn2OFMunEU
LTgAAACA4OmDAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAie
gAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6A
AwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoAD
AAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMA
AAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAA
AAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAA
CJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAI
noADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAie
gAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6A
AwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoAD
AAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMA
AAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAA
AAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAA
CJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAI
noADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAie
gAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6A
AwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoAD
AAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMA
AAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAA
AAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAA
CJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAI
noADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAie
gAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6A
AwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoAD
AAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMA
AAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAA
AAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAI3v8HAAD//4QYN7AAAAAGSURBVAMAC2otID9n
2L4AAAAASUVORK5CYII=
```

## File: `reference/390x844-demo.png`
SHA-256: `5b674b5888a4a67efb66f6f4f62852c7a8a9d27ba1ae33f0610bf49025cfca4b`

```base64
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
kO3ZlDaeduOpBig33hxefP2CDFIuX/afcgR+lUArFXs76nlB7fLp9sldp83x4/utEo5vhlxvPvop
WvH2WfuSU7wf/6W1W1pnsmQvWr+9+gJAIY4TknC1NtUAAAI/SURBVHbd/jiffMQji9jD1BM3pz93
IwaCwMQ2bt0euaT48JdIdNuA+4n03yswTeYK/HzI8SmqVDzJ5V4iYJue/btec+XJ445Fcjk/EEZq
pT0yKdf0mHzOWPn2Wft6bfqFbf2Hqoc3q/SmYFwoxrCW+sDK2PRW8fqijV1zj0bq8UeKSasPZnHA
6XCcidtLi3HiqUrdrXo4iB68l5SzDQNBILXNovNi22/PRJwWc4YasBLTZK7AT1vJi9FFlYonSsK1
/P3l0MUvRmR9H/5mmPxD9DVusczbgwW0o+Vun7Wvw6i9HFJOXL001UNG8Te+gN9uD8ffan0BID9g
KAEAgEVAJgAAAFgEhCQAAFgEhCQAAFgEhCQAAFgEhCQAAFgEhCQAAFgEhCQAAFgEhCQAAFgEhCQA
AFgEhCQAAFgEhCQAAFgEhCQAAFgEhCQAAFgEhCQAAFgEhCQAAFgEhCQAAFgEhCQAAFgEhCQAAFgE
hCQAAFgEhCQAAFgEhCQAAFgEhCQAAFgEhCQAAFgEhCQAAFgEhCQAAFgEhCQAAFgEhCQAAFgEhCQA
AFgEhCQAAFgEhCQAAFgEhCQAAFgEhCQAAFgEhCQAAFgEhCQAAFgEhCQAAFgEhCQAAFgEhCQAAFgE
hCQAAFgEhCQAAFgEhCQAAFgEhCQAAFgEhCQAAFgEhCQAAFgEhCQAAFgEhCQAAFgEhCQAAFgEhCQA
AFgEhCQAAFgEhCQAAFgEhCQAAFgEhCQAAFgEhCQAAFgEhCQAAFjE/wMAAP//C0xx2wAAAAZJREFU
AwCo5FrWv7LgxwAAAABJRU5ErkJggg==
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
