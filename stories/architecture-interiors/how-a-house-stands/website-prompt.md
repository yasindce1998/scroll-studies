# How a House Stands — Website rebuild prompt

**Scroll / Studies · Vol. 02.02 · Architecture & Interiors**

Rebuild this finished editorial site in an empty directory. Raise a small timber frame, then follow the weight of its roof to the ground.

## Scroll direction

Desktop: a pinned four-plate scene begins at the top of the scroll rail. Each quarter introduces a new plate; the final portion of each interval crossfades to its successor. Scrolling upward reverses the sequence. At widths below 960 px, heights below 680 px, or with reduced motion, the same illustrated steps open in normal document flow. The interactive activity works in both layouts.

1. **Foundation** — Foundations transfer load to the ground. Their design depends on soil and site conditions.
2. **Walls and studs** — The wall framing carries gravity loads where its top plates support the roof structure.
3. **Roof framing** — The roof sends its weight to bearing walls. Openings require framing that can span the gap.
4. **Trace the force** — The dashed lines follow a simplified gravity load path. Wind and earthquake loads require their own paths.

## Interactive activity: Read the cutaway

Choose which part of the build to inspect. The controls expose Ground, Timber frame, Gravity path. Keep the accompanying text readout in sync with the illustration.

## Rebuild and verify

1. Use `python3 tools/rebuild.py stories/architecture-interiors/how-a-house-stands/website-prompt.md ./rebuilds/how-a-house-stands` from the collection root, or create the files from the fenced blocks below. Copy the text exactly; decode `base64` blocks into raw bytes. Every block carries a SHA-256. No runtime asset download is required.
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
SHA-256: `08f42588c0af4ddd6d598e35bfa48fab31e0b6ca79e438963d8cc20c89582f4a`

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

## File: `index.html`
SHA-256: `e193b135ba877ca7777045c003d530004029fecaaa3db16da8becc7dc90fc1db`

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
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>
</html>
```

## File: `package.json`
SHA-256: `4c1c7951849fe181fa78650a800e4c1e56c895b060adf84da1622e712527f2e2`

```json
{
  "name": "scroll-studies-how-a-house-stands",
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
SHA-256: `513ba8757fa53b532cba3dfafdf5b11ac2c5ccbeb5d818b2d095ff982dbde001`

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
SHA-256: `4b866c2cbe394d2411260c321436459b7448e86aa22d86a16523ffe18761a74a`

```base64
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
AACweQg4AAAAAAAAAMDmIeAAAAAAAAAAAJuHgAMAAAAAAAAAbB4CDgAAAAAAAACweQg4AAAAAAAA
AMDmIeAAAAAAAAAAAJuHgAMAAAAAAAAAbB4CDgAAAAAAAACweQg4AAAAAAAAAMDmIeAAAAAAAAAA
AJuHgAMAAAAAAAAAbB4CDgAAAAAAAACweQg4AAAAAAAAAMDmIeAAAAAAAAAAAJuHgAMAAAAAAAAA
bB4CDgAAAAAAAACweQg4AAAAAAAAAMDmIeAAAAAAAAAAAJuHgAMAAAAAAAAAbB4CDgAAAAAAAACw
eQg4AAAAAAAAAMDmIeAAAAAAAAAAAJuHgAMAAAAAAAAAbB4CDgAAAAAAAACweQg4AAAAAAAAAMDm
IeAAAAAAAAAAAJuHgAMAAAAAAAAAbB4CDgAAAAAAAACweQg4AAAAAAAAAMDmIeAAAAAAAAAAAJuH
gAMAAAAAAAAAbB4CDgAAAAAAAACweQg4AAAAAAAAAMDmIeAAAAAAAAAAAJuHgAMAAAAAAAAAbB4C
DgAAAAAAAACweQg4AAAAAAAAAMDmIeAAAAAAAAAAAJuHgAMAAAAAAAAAbB4CDgAAAAAAAACweQg4
AAAAAAAAAMDmIeAAAAAAAAAAAJuHgAMAAAAAAAAAbB4CDgAAAAAAAACweQg4AAAAAAAAAMDmIeAA
AAAAAAAAAJuHgAMAAAAAAAAAbB4CDgAAAAAAAACweQg4AAAAAAAAAMDmIeAAAAAAAAAAAJuHgAMA
AAAAAAAAbB4CDgAAAAAAAACweQg4AAAAAAAAAMDmIeAAAAAAAAAAAJuHgAMAAAAAAAAAbB4CDgAA
AAAAAACweQg4AAAAAAAAAMDmIeAAAAAAAAAAAJuHgAMAAAAAAAAAbB4CDgAAAAAAAACweQg4AAAA
AAAAAMDmIeAAAAAAAAAAAJuHgAMAAAAAAAAAbB4CDgAAAAAAAACweQg4AAAAAAAAAMDmIeAAAAAA
AAAAAJuHgAMAAAAAAAAAbB4CDgAAAAAAAACweQg4AAAAAAAAAMDmIeAAAAAAAAAAAJuHgAMAAAAA
AAAAbB4CDgAAAAAAAACweQg4AAAAAAAAAMDmIeAAAAAAAAAAAJuHgAMAAAAAAAAAbB4CDgAAAAAA
AACweQg4AAAAAAAAAMDmIeAAAAAAAAAAAJuHgAMAAAAAAAAAbB4CDgAAAAAAAACweQg4AAAAAAAA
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
```

## File: `reference/1440x900-scene.png`
SHA-256: `aab8b77d1a77ed95be4203664557688a107a2d9211080d790be45c256e36d349`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdB3wUdf7/8e9ms7vp
jfReIQkt1FBCi/SmAqKABVRExbPc6Xn3O9H/iVcsd7ZTUWyoCKKA0qQjEEqooSUB0ntISK+72ex/
QhQRIZtNWbLJ6/nIQ0N2Zmd3ZnZnvu/5zudrHjSgtwAAAAAAADBlZgIAAAAAAMDEEXAAAAAAAACT
R8ABAAAAAABMHgEHAAAAAAAweQQcAAAAAADA5BFwAAAAAAAAk0fAAQAAAAAATB4BBwAAAAAAMHkE
HAAAAAAAwOQRcAAAAAAAAJNHwAEAAAAAAEweAQcAAAAAADB5BBwAAAAAAMDkEXAAAAAAAACTR8AB
AAAAAABMHgEHAAAAAAAweQQcAAAAAADA5BFwAAAAAAAAk0fAAQAAAAAATB4BBwAAAAAAMHkEHAAA
AAAAwOQRcAAAAAAAAJNHwAEAAAAAAEweAQcAAAAAADB5BBwAAAAAAMDkEXAAAAAAAACTR8ABAAAA
AABMHgEHAAAAAAAweQQcAAAAAADA5BFwAAAAAAAAk0fAAQAAAAAATB4BBwAAAAAAMHkEHAAAAAAA
wOQRcAAAAAAAAJNHwAEAAAAAAEweAQcAAAAAADB5BBwAAAAAAMDkEXAAAAAAAACTR8ABAAAAAABM
HgEHAAAAAAAweQQcAAAAAADA5BFwAAAAAAAAk0fAAQAAAAAATB4BBwAAAAAAMHkEHAAAAAAAwOQR
cAAAAAAAAJNHwAEAAAAAAEweAQcAAAAAADB5BBwAAAAAAMDkEXAAAAAAAACTR8ABAAAAAABMHgEH
AAAAAAAweQQcAAAAAADA5BFwAAAAAAAAk0fAAQAAAAAATB4BBwAAAAAAMHkEHAAAAAAAwOQRcAAA
AAAAAJNHwAEAAAAAAEweAQcAAAAAADB5BBwAAAAAAMDkEXAAAAAAAACTR8ABAAAAAABMHgEHAAAA
AAAweQQcAAAAAADA5BFwAAAAAAAAk0fAAQAAAAAATB4BBwAAAAAAMHkEHAAAAAAAwOQRcAAAAAAA
AJNHwAEAAAAAAEweAQcAAAAAADB5BBwAAAAAAMDkEXAAAAAAAACTR8ABAAAAAABMHgEHAAAAAAAw
eQQcAAAAAADA5BFwAAAAAAAAk0fAAQAAAAAATB4BBwAAAAAAMHkEHAAAAAAAwOQRcAAAAAAAAJNH
wAEAgAAAAICpI+AAAAAAAAAmj4ADAAAAAACYPAIOAAAAAABg8gg4AAAAAACAySPgAAAAAAAAJo+A
AwAAAAAAmDwCDgAAAAAAYPIIOAAAAAAAgMkj4AAAAAAAACaPgAMAAAAAAJg8Ag4AAAAAAGDyCDgA
AAAAAIDJI+AAAAAAAAAmj4ADAAAAAACYPAIOAAAAAABg8gg4AAAAAACAySPgAAAAAAAAJo+AAwAA
AAAAmDwCDgAAAAAAYPIIOAAAAAAAgMkj4AAAAAAAACaPgAMAAAAAAJg8Ag4AAAAAAGDyCDgAAAAA
AIDJI+AAAAAAAAAmj4ADAAAAAACYPAIOAAAAAABg8gg4AAAAAACAySPgAAAAAAAAJo+AAwAAAAAA
mDwCDgAAAAAAYPIIOAAAAAAAgMkj4AAAAAAAACaPgAMAAAAAAJg8Ag4AAAAAAGDyCDgAAAAAAIDJ
I+AAAAAAAAAmj4ADAAAAAACYPAIOAAAAAABg8gg4AAAAAACAySPgAAAAAAAAJo+AAwAAAAAAmDwC
DgAAAAAAYPIIOAAAAAAAgMkj4AAAAAAAACaPgAMAAAAAAJg8Ag4AAAAAAGDyCDgAAAAAAIDJI+AA
AAAAAAAmj4ADAAAAAACYPAIOAAAAAABg8gg4AAAAAACAySPgAAAAAAAAJo+AAwAAAAAAmDwCDgAA
AAAAYPIIOAAAAAAAgMkj4AAAAAAAACaPgAMAAAAAAJg8Ag4AAAAAAGDyCDgAAAAAAIDJI+AAAAAA
AAAmj4ADAAAAAACYPAIOAAAAAABg8gg4AAAAAACAySPgAAAAAAAAJo+AAwAAAAAAmDwCDgAAAAAA
YPIIOAAAAAAAgMkj4AAAAAAAACaPgAMAAAAAAJg8Ag4AAAAAAGDyCDgAAAAAAIDJI+AAAAAAAAAm
j4ADAAAAAACYPAIOAAAAAABg8gg4AAAAAACAySPgAAAAAAAAJo+AAwAAAAAAmDwCDgAAAAAAYPII
OAAAAAAAgMkj4AAAAAAAACaPgAMAAAAAAJg8Ag4AAAAAAGDyCDgAAAAAAIDJI+AAAAAAAAAmj4AD
AAAAAACYPAIOAAAAAABg8gg4AAAAAACAySPgAAAAAAAAJo+AAwAAAAAAmDwCDgAAAAAAYPIIOAAA
AAAAgMkj4AAAAAAAACaPgAMAAAAAAJg8Ag4AAAAAAGDyCDgAAAAAAIDJI+AAAAAAAAAmj4ADAAAA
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
b9wirqwOqtcqbvhQVU1Ny9a8nbXK0c4qPbdYtLOa2tp6qxvXtquoqm6P3eY6JdV10i5UWd2SxEqj
USvNb7xRSiuqbvbiVQq5X1XdxfQCIwQcPbzs74kKHNnTQ9qLRMNYJy35TlDX1e8+nb36QApVNoBO
jIADAAAAQIcjpZwjwt3vHh7Yy89JtEJJZe2G2PS1h9JKqozXZQnALUHAAQAAAKADsVTKpwz0nTnU
39PJWrRC2qXy7w6mbjuRqdZSPhToEgg4AAAAAHQILnYWdw0PnDrAx9pSIVpDpj2TcfmJZUcEgK6E
gAMAAADALdZQaGNE0Khwd7ncTLSYTifMdDKZVsh0xRXGKzEDoIMg4AAAAABwa8hkYlRPj7uGB/by
dRStIkUbWpmoFzIBoMsi4AAAAABgbNYq88kDfGYO8/dwbFWhDSGFGmb1MqG92bjaALoOAg4AAAAA
xuPmYDlraMCUVhfaOHqxYHAPByFrLCBKugGAgAMAAACAUfT0cZg9PHBE6wptqDXaHaey18SkpBWU
7/v3BAEAvyDgAAAAANCOzH4ptNGzdYU2SivVu87mrth5vqRKLQDgdwg4AAAAALQLa5X5lIE+M4cG
uDtaiVZIzS//9mDK0eTLKqWCdAPAzRBwAAAAAGhjbg6Wdw0LmDzAx9qiVYU2jly89G1M6pGkAul3
RztLlQCAmyLgAAC0C6XC3NpS1c2hlbXxDebr3sqBBluiu5+LaGsONpZNPGptqWyPhTbNQqVwdbJt
zpS21hZNPBri66yp04nm8fd0EsYlu/lADNIj7bfa7Zrc4s1kqbppS1Iul1334t2d7dydhZEFed90
kUrlTc9LFQp5a9a8ET4s5uY3rShhoTQ3zqfVy9VetIiZ2U33eSsLPV81ITd6NMjNZlxv937+Tk08
s16auvrDSYU7T+fllFSL327Ea35v6pvExkrVVmte+sp15nDWiRba/MNZG/L3avvDmU6nS8m+rNU2
95DaFRBwAADahUajrarRlFXUCCPydrMvKK6oVWuFsaiUchdHm6z8UtHWKqqbOuGrqa3LzCsRRuTW
zaayWl3RvJ7hVdUeTTyalVeqrqsX+kgtIy83h7zCMk0zJm4rlhYKXRMnijrRHqtduigtpSpFpVWi
1WrVdTd7SFuvu/bFuzvbllfWVFZrhLFICYuni31OQenNzsU1dTf95NbV1bdszUvtUlsrVd7lctHO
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
BgDTZmIBx5nzqY+9+Na1f5kaPXTK6Mim5/rL6x+XlrfLQKSZOZeOnb2QlpUvJQLmcrmTg42jvV3f
HgHDBvTS/a70w+5DJ7f8dORmF/mvs/fIaenn9W7ffv3fv+rNCKQ10CYBR1J69op12/cdPZOdVyj9
M8Tfa/G906U1bNCTqNWaj77ZvP/Y2eNnLkj/7OZoN2fqmKcXzNQ7o5TUiFutvKLyk2+3Stv08MmE
xr/07O5//x3jZk4coXfeniH+N/z7vXeMVSoVohm+WLf95f99dfWf67c37Coerk4f//NPdAABAACi
7YZ9rVHX/Xgi89sDqdlFVT++NEZ6YgEAps/EAo7LxWU7Yk5c+5f+PbvrnevIqcRmjuLZfMfOnH/v
yw37j5254aPSRfuHZ0+6+s+VG3ZJbddkw0dCLbhc8tBf//PN2y+4dGvqGNYm0UBcQtIj//dmUWn5
1b9cTMt++pUP1Jq6GRP0N+8bVVRWL/5/7xw4fu7qX6RN9r8vf0jPufTm3/TUQ3V3cfLzdE1v6y3V
fGlZeY+88OZ1A9aeu5D2/GvLK6qqH5gxvunZpRzKycHuuoF75XL5rGasPSkV+vu7X36z+affP5R7
qWjWEy//9/8ea5NaIQAAwERZW5jfPtjvziH+rvatGva1oKx6/aG0DUcyyms0AgA6F0ZRaQkpMZn3
x3/fLN2Q5BcW/+P9r6/+86W3VrQg3WgkRTO7D8c1PU2Qr4eNTasOdWfOp8xa/PK16cZVHzVZO/M6
C55/7dp046qNuw5J8YHe2UMCvMUtcvZ86h2Pv5Ryk8209H9fXbpcrPdJQn/XzyJqQM+mw6lGX3y/
84bpRqPqmtrHXnwrpaW7EAAAMGmeTlZPTeu59vmxiyaEtSbdOJ9T8sqaE/e8sXvlvmTSDQCdEgGH
wQqLSh9d8rZWqxXGcvzshaYnMDMzCwv0Fa3w6XfbbvZQUnpO7qUi0Qw7Dxw/GZ98s0c37Dok9HFy
sBW3yNsr1ldUVDcxwcET8UKf37/+QX176J2rtlb96bc/6p3si/U7BAAA6EoiApz+MW/gymfGzBgS
YNnSMqL19bqY+LynPj74yHsxO07l1Gl1AgA6KYqMGuzjNVvKKiqFEWXmFuidpjXRgJRfbGwyfUjK
yPZwdRL6rPxhdxOP6o1pJA62tybgiL+YvkdfN5nk9Byhj6Pd9a+/X1iI3rk27Ym9dLlE72Rrftz7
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
+vGOZR46+ZcvfT+j4OU5L3zRds5cGjH99VcWhL373Pz/KbHqhi1+ZfXSjiXsaMbd4o7srNGx4WW7
Fy7buM8Wc9eiBcuzb0qNloSt9tDuN5/Z0M1IhLBb5m55aVaq75//sG3nPwi5eO2yX5bM/smrU8vW
5jXdNXtyerzBsvuXc54/Gps9a8EdEzPSRyb6tkVlQf72NRvy2ybYvu5bXl5nv22x8pbopsIDu9dv
+MAkTV766Iwcpenkyl2bN67a0jZyJ8T45DO/ya5atejlrWfOtdumvdHZuVNHxkpyeWH+2pc2vVfS
0cK6mHsfX7Q8Oy1RUnaP/I07G3NXzI3Z8dycX5V0HWkSce/K1S9nK79KY1/Y/LsXlAfqP1ny+K9O
tj0ZmvTIk7MWKK0hNXXeT6QRExfmZt+VkZqepOx+9vLiLzb/dtPrnyo7bfdT+/DMRfu6LuauR+cv
V/araIOvnQsObt389uaipp6nLFqv71jta+HN5rtyjZPiDQ5b5d7z7XMRw7B7H527ePpN6a2vLCz4
Ymve25sPd+zYtg/Wl6U+Mj01MVRyVBe9sWHD2j1tO3ZIxozLbbJLNPv5uac++8pP5iUp/1r4wc6F
yv9YDvz3nFUH257UJxl//PisWVNHhssXrsIlDl4AGFTCgnT3TU164PZRseF9KrRRcda+5eNT7392
ull2CwAA0DN1BRy61FsnpkuN2/eXXTCgXa4u2VVsz8mYYozfU9TWlZJiZy2avveNDXNWlekzHnh2
2T/8ZoVz/qo9Sr9dGjpx9fPLc+NrTbv/uK7ImTYtO/fxH8WK55ac6yYp730kU+k5z1lVFT71gWcf
n/+8rWr+L492N4peCs+4Y4G8Z92qjSbbsEceX7RkxYKKx1/e7MsadCkzFv1m2W2icN+rm4vqom6+
9/HvpyuhQGHr+6JuWr56+bzQojfefb2gpM4iQlLTYsKlnlZcSp/5gP7A208verEiNMJRJjJyn/rN
42mi+JM3Xvn8ZFTag/fNenV1yJIVG339ZEPq0tVPLUmq27vjf3eViLRps17IVqZ8tQNZpdicR7JN
726cv6pKRItyR8yDq555YXpIyYE9a/eXirTMBfc9/ptoMX+16WTXDqy1ePczq2ofeXxhjrxvzW8/
qbWZi8pcacoT0VOW5ha98cpzK4qdylLVKhlQalKsXLL9tzsrxPCMWyfm3Pe9X0tNc1462NGhldLn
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
07cW7ikMTZ33+KKFo4UfyGUHX8+f8erMBS/Uv/lGUZM+/rbFjyT13M121pYoW/Cm3NnTLYfNvvue
FFZdaupOc0FBnZiTvWD6wTUHnKnTH3h20ZRwZWV7ntoFFVLrDmxfd2DyC48+8bLhzbwiZ3hSmvHW
JMfODat2XnrKVyLqpmdXz0+t/mLXp8XlNhF7S/aCdKl2R7FvZETb/iIlLV62wLH5k3I5JGP2/Nzo
yjdeOnjSKaT+3GRNJWVm/fTMR2bW7a13OurLTEWXjtKdfjp4AaB73gCN9rV/yhw9rE+Xi5vt8jsH
vnr7k6/qbf4bIA0AwI1AfUVG6w6/99gy89JFD+TO/HvjzNaHbJWmdzet2WAq6jy0U67d/luTfsaC
V+dIQm4sPPC/33lpT1vvSfbVv3i2aNH8xdPvXpk9S3mgvPCLvTs/KaoX/cp5cueG70gLnn907svZ
Spex0fTu9l3SA1m2JktrOdKSep1x6qyV90WGy/by4i9eX719fX5d737pOIu2/Wp+/QMrH50+a9HN
89paIH/fGwWtb7eXrFv1oli2YN6yJxcqXd/iT9Zv+WzBnKTz7313w9NDF6y8b/k25Z31Ra9v3i49
enevr54wv/f8s5aS+ctnT174eKbyLkt10d783R+WXeXpdPn0wTXP/3Hlolm/yfsHvbIhCvas2ZK0
9L4QMdCc5g9fevEJedHy+x5/VWkHW3Heu/liznRHQ/f1Sk7mb1qVumBpduvuVP/Jksd/dfJSU28y
bd6wKnT+0mX/cShUmXjp9s3/e3L2XGPPU7uwc+6s27r6WYeSUs15/GVl37HVllSXba1uki835Ssg
m4vKmjLSjYunz4qV5Nqykr0b1q5/t3U8iy/gkC2FH6wvu2npquVKgOKoLnrj+Q1rPvWNA+rPTeY0
7/3txldD5+Y+/uQ8SVgO/PecVQcvs9R+OngB4CIerdcboBWavqQbpbW2t/af3FlQ3psrdAAAwJXS
pE6ZKK47KTOe2rIsZvuqZ58ZTOPYw9Lu/s3zc/XvPjv/f/rp+o7eibnj+9tWpO5dvWrFfkb190SX
MvuJLY8P275q1aDaZ64NQ+qPX/lRbv2mOSv2nPT31aa4riTEhbc4XGfNfj2mxiTFnD7T6M+LloP1
gYlDI0+UXfb6wiv2g7+76e9uS+rp2SWvflb41VnhR0nxkRZ7S6O1V1VjVz08ISdjeE/P3rXqw17W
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
```

## File: `reference/390x844-demo.png`
SHA-256: `ddc9c15b08b1b8370301cb0096352fc2ff74e31ff50ed0eabd218d68b70aca66`

```base64
iVBORw0KGgoAAAANSUhEUgAAAYYAAANMCAIAAADXDp1JAAAQAElEQVR4nOydCVxTV9r/L0tugCTs
IBAMi2wiytJKbA0dhdGCVtBaapWp1qnVWl+1delbdWbUd0btf9R2WsdaWztWO9haaqu2KmpBW2Jr
sGWRRfZAJBAghCUJkBuW/7kJSxK2C4JGfb6ffDTcnHvuuWf53XOec+5zzH2m+WMAAADGgSkGAABg
NIAkAQBgRIAkAQBgRIAkAQBgRIAkAQBgRIAkAQBgRIAkAQBgRIAkAQBgRIAkAQBgRIAkAQBgRIAk
AQBgRIAkAQBgRIAkAQBgRIAkAQBgRIAkAQBgRJg7TrDHAAAAjAPoJQEAYESAJAEAYESAJAEAYESA
JAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEA
YESAJAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEAYESA
JAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEA
YESAJAEAYESAJAEAYESAJAEAYESYYyOHZmP/xvMBz7rTscb6M+fzP6to1xw2nTzN86UnnIPdLXGF
PDu7/KOfpHc7KEdqZvXSspDnlEWbv5XWDBrINHjukwe5DN1DRGXh+pNVpZjVS8ufXOVuRh5qaxVJ
Gq/8XHKmol1NRvvkKs+2709mfFDRTrNx/Mufp87Eav7xn/zrTYNexs4/4OiLrva9f7fV/fOT3CtN
mN2kgKPLdI7r/AQAwJhg5j5p4ohOwMws5i0MXuFpJq6UY8524R7mJXn1d9XoOC3saffA9uY74tY2
a5swP5cgU9k1oUpNLVY7zsQ3uHjGj+UpTZ2Dh+oiP0Tr3Rbcx55GSGp+LGzILay/JSHaTGlBwW5h
1ur8vLryTqtAjm3YhHZBXpNUra5T0WdOcfCnK24UtrqE+q8MsBDeunO8gBgiYUjYLDvb2ywYbCtT
SYn4WnF9plAp7cDMTDs7O9V1TZ32zpaWbU03suuyi6WCuy0N1JUXAIAhGXEviWZrO9udRpQX7jlV
axcV9i7XfrY7/kshgXUQ185lXdE0Tgabc/DPkzhsK3uzZiWl5ooHP+FsL6n8obJ96HA1pVVHSlEv
Bp/pY6moqPzoSrNS9+f2lus/FX3fZv+X1VNnMq0mmGN3VFhNCYrWZVUA5zl/zJ5rgytqvv1doRzy
Ksp66WdXZE/Os5/uaHono+yDwvae47KvrshoNi7v+tsxpbUnL1eWghgBwJgyYlsSk8mcYIHJlJ0T
p9gzG9sUGD7BwZym+Und0RvGCo1uZPVtCmotlubguMADy/69VjQWLZxpa4VSSEib77Zp/u5oufZL
rQxjLY4LmM3ERNmVN2CcBQDGyoglCbfAmeg/M+vn/+D5rAv5jck0x3UC2HlwdsS62itqTt5obqAU
pWlgsNukNun3pQTFUd6gmNu98cYfklAHTSr+10VJbxcGdZQuV3Zg5mbI9DNsFwkAgAfIiCWJaG9X
oP+UtTsPpX9Uguw+HYSinej5lebg/ObzkwKxpjPfFl0byirUB41h+9wUXJRdhQZZ94wqv6RBgnTT
1oKpe7hDceV3GUq2pLDqBrVUAQDwQBi5JClaFO2YvQOyE5nbu1sxsc6Gxm5TC5rPevPFKTPN64+d
un0EzXZRis+U4+8ebN74Q17LGHRekC3pSu6eyw2EhcPzXGs7nV8UKo0StfWpJwAARsiIJUkpld2S
dOCePjuWT9uB5uPbGq+JNQMuM6vFsYHPOmIyCTEx2HPjPJ+1YXqiMDB0q7lPWCsKq26NmX2nsyRP
dK0Rc5niPtNhlKuuGA6Or871WeyBxqP0yWHeGyOdJ9MxAADuAyNvtB0tX10suiZpd3G3YTY2fH++
5JpWTczNJzDJZUH2nq7PPjFxAfoEW9ubDRPZBE/3mbYtN36naHWiQqda2fjD702EhdPzTzAZo4oC
d3R8lsue7kim3sWHveAJ54kWGAAA9wGTGXOewh4UZhbPvRi2HCvZ/HXtXZhNBwBgdKu3x+7i5kSF
6FipDPQIAAAtD1SSVIorvygwAACAHuC1WwAAjAiQJAAAjAiQJAAAjAiQJAAAjAiQJAAAjAiQJAAA
jAiQJAAAjAiQJAAAjAiQJAAAjAiQJAAAjAiQJAAAjAiQJAAAjAiQJAAAjAiQJAAAjIgH6pzkocE8
cNlfP17E0T1UceHvaz8vG3PXKvbTlx95e7arzhFV3olX91wX3evmLQDwcDBKScKdQnfu2RAxlG/t
lvraJlmjVFJXnZeVwU8vFLVgAAAAQzN+vSQrB2f0cfX1mxoxc+7rr0kFF04cTMqVPI5Pe/PAhe98
kDBJd0uB6ivvvvppIfivGynMwKVHds/10DmiEiat3XGxBHqRjwr3y5aEO3IXbd7/WjiHhgEAAAzG
fTVve8xesX6WC44BAAAMzFgO3ORFAn55C0FuNuvIcXL18XLst/uZVcisqZzrEuhmAwAwIGMoSWrR
rQsHz97t3U6W6Tlz2/ZVBiZwOjuAY3u1pA4DAADozzguAlCUCxKvz43QnzvHaFb2DHOsrn3AU5hu
/rzwsIiQAB83R3s7K9TJUjVIRVWl+VkZKTcysgY5y97NPzxkaugUjouTjQvDhsmwwhk0soNGtNQ3
NsnqpJJGzaxfVqGoERsUmqVPCC9uDjfcj+PKoGHKpgpxQfoN/rnruaOeK+TM2XRk9VTWQD+5zn3n
4ly9I9XXDq79KHfwyMw5Idy4WbzwQI6HnRVGNFWUi0rKc1IuXONXtQ9+1iizlDpMT39eiF783dne
KBUV56Tc4KcXt2qeUuY+CzcfSQig97tlmW50Vt7r9/41nq1zhBAl7vr7cWz2kV3LfAca89O94v9z
Kl7vkPjC69u/yW9BvXWXEJS2wEkubEcXWytUMdBHkwC1vEFbMchEpqVnZOnnYf+lGGg6Yu2nhTpJ
tea9+X97Z9r0/l2f/uHaf2XqzN5Yhrzy1w/n68bRlPL+33b/0oxho0kYmuPetmtDlLNOfMqcA9s/
PD9Q6bs8/fqRt7gOOkfq04+s/Vf6QzG5NK7rktpl5VI5xmFRCMr0DF/zSnz0FMOxHt3O0Rd9pnDj
ElqKryUdOnU9S19WcKfwbXvXcgfc1hbvmfXDNLN+hOjc4Q8P/VJP9A/oFrp+3ao4P6u+QwwbDz8u
+sTOFRw6fEqEPUhw24mxCWvXz3TtyxwcJW8q+kTN4p3718FDt5r739Sos5QiLoGzViYsjPGz6Zfc
vsnWqKcn7drxceoD6RTTXF7Y+n+v+w04n0Jj2TmiD5q544bz4hNaMi8c2ZfYNx2sKC8oaZjtqtPB
t/ed5GJVKOt9OFk5hnrq3bgDO8CFkSnpzUmaTaCvo941laLM8pZRJ4yoKzh3qzpKV+MYAVEhjslV
EsOip1kHzgxw0DskTb9e8LBMdo+redsc9VYMH2yN6AlgoOvmPnNe/2z/2rgp/W1Pulj5zl7x4T/X
v+A7WhnFOXFvbd483dogSbhT0Po31+rpkQ50NnfLmyuinO/XTGH/emPFiXlt8xZdPdIF3dS6VdGe
BnkyzllKs+a98pfPdq8YQI8eSqxC52/Yk+Bv3/M30SjKrNIrCbpzgI9tXy7hzpMCnfTjcJoUqBvA
ljOFrVdnVOKC/MaR9kl1E9ZacuNanp780AJnhfn0q7a47aQoX/1yqc1JKW7GHhLGU5LQgyKEY9Ak
6sszSpR6R+xD4re9wnXFqGEXtua1+HBbbLS4xry2jKdbmWjW4fEr4ryGVBznsLiZVBN4r/RLCN1r
dnzokC2fMTVhXoC9zoFxzlKkd6u2zZ9EpfP78EDznb9iZYhl919qaX5Rtd7vDE4ou6/123sGcAyf
bK6o39R7jMkO8NHvuUuKCySjsQD0JUxRnnEuTy8KuhcvytPS4AR7X26gvgG34pYgf1Qd4QfCOA3c
zF0Cw+LmL3wh3KAtVfOv6ncgbf1XvjLXwEaAZu7OX72WViQSqZGozV4ZP3eKThbTveauX5ix9nOd
dYaEWt5YwE/PEOSLJI0tMmTIUKqZTq4ctquPb0DEzNmhuiNwO27CnCvpp7rfBWH6zl0z29Ew+Q2l
Kb8IMsubUA9lSjg3Zkq/ANSQZCXt/ucVHPXUZ8Zv0Be1+sykQ1dFus88RV0pShJz0MhaKopKRXUt
uBMnxM+wx+Q6JczHNjddW+3GJEsHh+k5e/2LAxjI6tF8a15pcVUTYeU4xS/Ax3fSFGer4SKjOpYg
xBkH91fb0zCcPXt9QpjeqKRW8GEiX7dSEcpq0vxHwwhMrWqozsoSpNwqlZDmLfRRY2g6mO3KcZsU
OpOn38tzjV7ITcrTvrvTLskvrV7E0SkzG58pjsxbzZossuT49jdHWHECXZnX6zX2JlT/J+k/Epry
86S92TvahNWnX82oDuXpxOzKmzUpMV/HHodGbeH6ozZCxL9R+hAtyh1DSaJNSfi/HxOGCKDOu3Di
eF6r7tV9nl4YzdYLJM87tfGfV0u6Hwat6Ve/zMoT7dm1iqvThDxmzY+8Uqo17BGNOfvefkPWr0ss
q7qLPlm30pNvVe/ftWyKThPlTJnkQisjFyKgLtJcnofBmcqCD/cf/KZYG2E6asl5b/51S/hoRihE
3d30urvk6m32fNVMjK73U2n6LcqrtwlR0v6Dh7K0fW/USVn7weowvSZhO8nHyTydzIQxyNKhIDuV
80MNLXfqvO8O7kgqlPXoQvLFiygl9r5h0dNpEuVQ8REYNVrq87Pq0f9M5VSUabpNTqUUZd3KHWBZ
iVqavH/L+cZWw0vUSfLRJysz+XqGQt+UTvecGuh0XVRFfleIcwzMSS6+PdUGGZJ8B6gPrp4BLla5
pL2JZuPj18+QJG6+94TJ8q7xhbx4L52LhvBCnHJ7rXVo1BYRqJc2VTk/RXyvkxj3k/v12q2yNOnw
kaO39E3LNMeQcIORXVP6FUGJfv+WqMpIypJydfsyjElcP5vkKk1s6lZZn03R3J7sHDm6OLl6ONsw
aeQoCGc42ut3GehOHBcGVtJI9sa5hnVLXXwlKblYpwjV9alnL8SE6Inafab46onjWb22gPaSW1dS
F4bF6Xb9cCsPW3Sz7WOTpYMzgJ2CnM05sU9Hj3rTKStOP1WMPTjaFX0PKnOmk6O2YviyHbUVA03+
GhpiGK6+tpbJVeRTE5mTBFUtEXZ9IehO3etXkJ0osNe2SEirMUdXbd1gT/JxNs8vb0cBQt30olYh
gasbi4S1iC5dL4j10pm4tJsaM8WBf7274NCoLURv1NaSfyPn4Xq99L5IkrL03OfHjt8yrO64resU
N4O8twlPeOeLFw0jwG0Nhk5WPr6OeE8xYLYTo+PjE6YHeNhRM0LjVkxNQKYTx8fQhlKdniUy6Lwo
ynPSytVT/B7QuzBEwaXr+klSNlWgfr6exd1KU5tbxyxLlpeHWwAAEABJREFUBwFHJhLDd62l/KsZ
o3RUMN5zQDTrkDnxa+aH+Thb0amdwOztAKqbSoqqVVN03ky0Q+Yky9S6VmQn4vQEUxULUrHZCVM0
eY7MSW5W58ubcSfDXJIUl+rZK0afsHZR1rX0hgCd5X6a5cc3rmt7/T4GozZlwaUsKdWuqHFwXySJ
MSlu3b7w6cd2HL6h97imWdn363qwnF2p2E1xW9QJwhRqzXzZjg1x7JHoBc0Kp6Ebb0cdKKZBAhqq
i/sv1UG1U9yE+Y3SonSv1IlKag2SpCaUakNLOI6RtzIWWTpUGCsbw+gbSjPFrZgRQnOIXvfO9pkj
KrVuZdd8J81JskW6JiGbwEBHPEuKBv69zV5UlCNoCXihW7mQvcmV+UuLi98kF71opfl51YoxShhR
lYNUJkKnh0v3RUZufgnq2ttyovRHbfV5/HtfenafGcsZN2RDvXTl2qUbOXniJlW/X13DV+3UmWcl
wZE0YKMDp2mWF1i5xL62dmR6pD1d+x+t3xoFdctAbVJNtDywRR0qpVRB/eL3nqVDwsQp5tgDxzIk
fu3mmff0FFGgafsG3QM0F0+Oi5XugiNpSXG1qLy017qsDeDjqz//QK5Iah27hLVmXRcU6/Z88Em8
mRwmOQ9oMGqTpl8vfeh8b4zXCyW4W/i2HWv1FpuSNtRl8TfePZrfUzxEC6HulYcRoml59n5z40MN
p3Xq864lXeGnF4tKNM+HoVw7qdX9lpkN2KRp2AN0YNA/kUNYhe85S4dGoeyfY7TRXW3gc3vG1PcI
7jQ1ftYkgzGRqjYn+cK1lKyC/CqNaZnmELvj/7ZMGXRakFydVN4SpWNOYqFxK1vdt+CI1Bo0B1dQ
0jBXawins6f6sKtDPfUNSeU5JY1jmTBFMf9S8WxfnQAe03mBF6T4dP1Rm/hhWo7Uy3gN3Iiq9EOf
BwTqr8rHcE70/KmXitO7TQ/qFhkqAd3pG6LgwNaDw8/7dGMeaDjVisnTj2z8V7qeaQPV+0EaDYE6
IIR+A2Y4cvq/70Kz4jg9JGsC7zVLh4FQNxlMeCELyxQncz6VRYD9dBRHfS6ankVpIOveaGD2t3nV
8nfv+oyvt46c1m1OHgw0YM+vVoXqKIjzpNDptN4FRypxAdIaAqvOrFJHaO2YDFfu9DCO/i2IikS9
XZUxSpiEfz0nYYrOKyPOYXEhpYT+apWKLP5DtBypl3FcKinLupCYaWjrdwiZH9OzVphorM6r0+9W
4pyIKTaUn7o0pq3Bk0QtKq426Kky2VM5jIHPVyAzjUGZ4Zyop10NFgcx2WFRU4ZdYjMUBHafes/3
nKXDxV9bKmowOIYeM2Euw3dt2tHg10CU0GSTflZb+szk+g6TVsOcpA/UvSPtYvpH5OICkeGrSJNC
hxnyt4uKSiV6R1x5MwN6n4LdRmu9dZWO4TPD9G9Bmp/fZ0gao4RhEmTkrtU9YBOREM/THZQQpfwb
oofRR+B4rt5W1/Mv8isMDqKO0tyeGqyWZt0o1bc6WXEXxke6Dd53ozmEz1u+f+ucwIElgubi62qv
U5rI+L0yfvB1zEqRoLzJIAZysazOSye4rX/CKwtD761Na6zRejCd9NI5Zox9lupB1BWkFBvkGOYw
M379rIkDLPK0cuDNCu2NVtEoNWghdDTunu7QY9dz4L2yYc98DjY06hbCQNhsySUd/RJqeIDFnqQX
jOYQ+eJC7iDPql4UVTkl+hLs4NzbX0ZTcto7apcUi3o1ieWs36E2MP+PUcKwxtJzN/TfvGTY6I4H
VeWClPKHzLCtZXxn3GR5187l8TbodzEcps+N9Mw4Ra79aRfdusKfH6BncnLmbt/ryD175Vx6TvfQ
GjN38Q0Inx7GnRIQ4qeZPBJfOE4eV8uqkB1d7zUuh/CFa2ZVH7x+l2A4+ARyVybEc50HT5+6Oet6
TnU4T390OSn+7X0hmYKULBHGnho1Pcx3KBfjVGhX1EmRBVT3KqzQhZtfoV1CEzHdY9imkry7Y2GJ
vMcsHQ51c3rShcwpy/RXSzpGrP6/wFn85Os5eY1qpq2rr+8kH0+Oj5cjq0GwKy8zX9NXRtZig8WH
6MSYt/7KmZkjwhwDpwR4DNsOyW6gFOWSXjfEjrvmtSb7Xwok3bqvlhQXShqrUYbrzTM689bE50gS
M0VqS47v1LgXl8VPoTAYV1YbmJN0fup5jVazrlKk5LkOlH55VYFuT1wxVgnD2kt+uZY5d0XowJnW
knU94yHdQmKcFwGoJakXMuKnGLb5uDkBycXkKniiLud4kiBwnX5HhjEpKmFtVMKwsbdL8jJExCT9
frJr1Or/i1qNUUQzupy6xfAlMivf0Nm+odhYMVBrtAmduyy01z8JUfDh1oPfjIXF596ydHgU5dcO
fT31g5WG75Q4+PES/HhDnEg0FhjMXmuwmRLOm4JRRWNyVkdM0ethuobO3dCXlS1p72/bkZ+TVTvf
Q+9pRPOdu+G/c7GRoW7KzxepQgMGWD1Ui7Smu7yIOlGmWM0dYOWaWlJUqruIFHW7xiZhmpdszuUt
DB3wvYKGgpS8+odrOVIv4+7oVpZ35VyRoVy7hs/ldb+83i66fmzHJ/yKUeWfopx//Hr10GHkwoLi
Id5pUEuSPz12TjzkA0VZmpYnxe4BbWvE7hP3lKVU4i+5emzfhVI5NkJQD+vihcwh3y+pzxMIaoeO
RJp+I2f4SzeWJiUJ6ocOQw6phu1ItEsMzUndVJeL+l6jRZ3c8gHLFxmS9IerY5YwTR//asaAtb8+
n5/10HpJHH/f2y13UUfJsAwY5FRoj/UBVfHP1m79MIlqs2/KyyvtGe808z8/uH3w5lGfd2Hfp9ck
QzZOoi730D+PnCsaeNW9Siw4sOfDpKJ7W5OPWuPZUym12P3iHrKUCmS2/+PVnadSxCPLFqKcv+/w
hbyBVakl78qHGw9fGW640S66kXQ0swnDhgt2/djWw4Pqsqo24+OPTqU1Dn/PiqqC/AEKrqUkX9d4
3CrKEw0gNA2ifutIxyxhCFnRtVRh/5BItR8a70j9uR+rtyVZV5KFYQn6DkA8np7Lu1Ka3DNUUVRl
HtqVkxTCi5811cfJ0d7WBn1YaERGNFXXNclqST97kqrqCrEoK69Mz8kDMqJ//o+Xb4THz+GG+E3y
YSMjn7q+trokLyfl+pXU/GbMKTRquBQSVZkHd205Z+hVsjTrxrUk0qukeeB07B5Bl9i34++Z8Qvj
qb/4cm+MPkupIcm/unsrP2nm7LjpAS62Ni5OPV4lEUpphbi6pDwn7Tpff3q7XXLrm41bc2IXzo3w
5fiwHVm4Wq4prEuawiKsvIe/cIvk/P6/S+YvXDknbEhnA+0l1z97Ne9a9PzZEaRtyxUZ0uUN1aLy
grTr15Jv3ZVhDrELseEhbUZNMQZGa4K0MemqiqyqQERwHQwcMOisSBr7hCFaqi9dLYg18FwqzrhU
bJTr6alhMmPOUxgAAA8nuNus/ftX6M4IF3/3942nyh7G6X8tsAE3ADy8mLtMCfPR7ZoRpSm3Hsrl
SL2AJAHAQ4q5S+Ds9fF6o7b6WxdSH87lSL2AJAHAw0T/Lcj7IETJVx5iw7YWkCQAeDRQ5104lZT/
EBu2tYAkAcCjQMW1Y6RvT+yhByQJAB5q1PXCnOSkU4m36h9qq3YvsAgAAAAjYvxXbwMAAFAGJAkA
ACMCJAkAACMCJAkAACMCJAkAACMCJAkAACMCJAkAACMCJAkAACMCJAkAACMCJAkAACMCJAkAACMC
JAkAACNi9JJk7xu+5o1NRw7/62rS8Z8TD5/+1//uXOiv3caWM2vThcS9m0MssYeZoe8Cd5v5weef
fPGKN3PoWKy81//rkwu7ZnHuxw4A/bD1jl32wgsh1qPerJfpOXPzrt3fJR7/Oen4Z8sMb5bpGb7m
lTk8na10cc85RxI/+WzZxHvf8vveorIMeW3v1c/XRzuRf9g//fp3ifu3TR9FUZpzps9ZvyzcZ7Qb
sA996QfKvd7aODEq5yQ0a94rG7bNnYTX5iTfuHCpqoXpGcANCYtK2IA3/m339XrscUDdJCovlYlb
jHkDP9yKEzV3LhPLSM5qHk06UUHHx8d5Nl1KOiYQN8nEhk6dmW7c2Dkc+zw+v8rYnKuqFWJRSZFU
dq8uFmku0+fGh4iKr6aXjGrfLKJRVFJOq1Bixse93to4MRpJcpkev37uJCzv1MZ/Xs3vvpkbp7AT
PtN5PkqjbqJjCFGXe3BXLvaIY2XvZKUSX0i6cKPkIXOf2l5y8eO1F7EHjiL/4tYdGECdkUsSzYU3
l+tKlH6ceC1fT1zbS25dL9E9YMWJfW1+/MwAD1pL8a2zBz+53hte0+GPj/TVbOMlLk39+sTRXyQ9
T2DUn1y4PoEXQu7I1lJdlJH4+anzPftSMd2CYl9cGBcyyZVB7v+Vn8dPSrqWXkc+onEn/xdeWRY/
hePAwFQNIv7ZYwcv3u3v1Ap3C9+za5XLrYNrPy1Ev9qHLD+yY7ar8MLru74hk+cUunPP2sCsD9d+
lDv0XaDe/v69K+yvv7v2c+0GNeY+s+LXL+QGomQTTRXlBfwLZxP7bgo9keatmT873M+RqM05//mJ
47cG2h8ZjfL2vhOtvJIonhQXju6RpqotOJ947Ogv3YHtA2etnMsNCeR42FmplFJRkSDx87Op2h6K
9tzGK8fFnDiUWoY66+xV5rw4cvuKRX+9uAgjHaEm/n3j2buG16VZh89ftmZemK8dDSOaim9dOPT5
1axGjBn4wpHd8zU+npf959QyDJX4rndPFff1hjhzNh3R7CAW8/ZHMeSB6qSdfz/aXcQ24fPmxs8P
C3WmVRfxj356SsdHPcqoZevjwwKdNeWbd+3QJ2eH7GQ58hbOj58zdYozrb5IcPTTE8naqFBJ7Vob
mEeWlAzrKxHmlXc1Wwahgdtf98+sPrj1UHL/fV9pDpGvrFozM8CV1lScxU+6PthGldaRb/7frpk2
KA3bPzq+HR1oEGzf8TG/bugKrAcauH22blL6v/6271ZrXxmVc+JmoTKiyfUqg7lLCG/lwrk8X1cW
3lIvLE3PupaYlClSW/Le+L+9IaLE6y0hMzVb1ymrBVdOHEwq7HWzPXTlt/edueaVhTxPMrX14tL0
6xeOXxAFrhv41h44I5Yk3GkS15OmKs9IH3ojBNw1evXakCLBpcQMVsjsF2au2Kas3vgp6YgTicK2
7WsjsNKUCxcyGx1DZ82Oe2szE3t3n6bhuUxftv/t2Uyh4PzxnArbgJhZvC07bLBdH55Hl7P1X/P2
5jirgnNXTuSVSxVILfwcmTRtqoI279gc4yTNvJF0vFjtO3129Mp37LF3d/RTJaJOJKhTr/GdxLEq
zG8xdwmc5IqOsicFOpvnl7cz2QE+DLUovxqdxRzyLgyyMXDehv0rpxJFZLKL1TZTQqYG+jniv2i3
bqaxfBfudKpOv3Hh0C1O1LzZCetWVG//8PzA7ZDG8pu/knbt4D2aCF4AABAASURBVD+PZTU6Rr6y
9vV1m/GWdw9mNaOrMJ05LlZNWdeTkupoHlPCwqfP3/YmJtv7TVZjz7lT5q60Ehz957b0FitmJ8EU
W29+bTaedero9WoCU8vKq/vpoGVIwuY9810lmdc+ThJhnty4Wcv2O9E27rmYX47SII17ZQVPzT/0
tUDW0lQi1kuwJCvp4AWrbfNd8787kVTcgqlbROWtGLnbPc137trNtTmpF06lOXPj58ze9ppUgiJs
0WbU5v0rA7De8p07f+/bVtv3nBykMdB8569aX56TfOFUiu3UmLm87VtpxJ5jqfcyTkSj0dc275pt
U5x+4cMsqYMvd+U6cjPRigGCNmedPfax1arXp0iTPr2QqVRjSml+4zAVeNjLs6bMjieuHf/niawW
17hXVvVWBqbv3J1b4znl/POJF4rrmjCGo68bDUfVW6s7dmEJc0uTPnl3d7E6cP6KzYs278Te3arZ
r23oym8f+ML+HfM5jQWpFy7k1WGuvlPRI83lSu6At2YMjLyXxLCyp2GKRumwXjUlN45t/DyXHMxf
z6ne8X9bQrg+toXpjZYh8xeGM/oeueevZ8h2vRO7cHZg1jdZ2MTIhTx78ZUde79MJzPoRvIvov27
liXMC+B/lKuwdfWxVeedPXWo91H/i/Y/y8D58ZHsppT3/77vF43R5HpG3pt/3Tx/bsgvn/ENMlot
LSmWYrOm+theyVc7IuGQC3NkzpxQT5vz5U2cwEkuatG58iZimLvQixJ3C0tYOJXIPLZx/w3t/tHJ
V/XHDGrR8f0Hv9GIOL9c/cFWXlSIY3LVIBuDE6XHPz2VTGZO/TcfHfPYszlyYVhS3nWRul10/eTW
6z3Brl61n/7qkTe5MZ4XsrJ6nMATosRPT5zXnEsmrF0kU6uZ6MF4a+C9BsmUz+Iobny49XCm5pF7
g1+8/oN1cxPCBcgmmJVVykWVtaU061Zu/32xibq7+UVNxBwbSXEO/1Z3ArSmaFXttd27vskiNUiQ
T7zzwXxuhOeV/Px2TUYF4EVJG7sV6kZqVtMHO+YmzLySfnaQ3Kjj797/ZZa2MmRJycCzOOn3sHUi
zg6LD3etvnZwq7Z7dZWfVvXOBwmTBgwsKy8taUTNtak4L7NHNC3Dh6jAVIwyyoLjn5/V7PNcn5h4
JXzXfG1lYLIncbDq5MRTR3tc+qfqndYiSDyi7S9LEo/hTn/dPmtu+NWPU+uGrPxKl8gXZ/s28nft
+ixVm/6r17vjG+DWjIKRz7ipMWrWoqaSLFG3cRFZgoukKoari5U5ZuUY6utIryvI6n3ktojS8qV0
9tRAtjnuTHbBZEV92xYT4hyBWO3qN5VjiyyF1ej4lIWrdr4yi+dp2TcRY+XIDXSliwXn8nuMuOr6
rFulhC2Krf9MR7sor1RGc+V6WuFOnFA3dckv/PRamk+gK9PKxsfPFastLaltH+Yu9LH3DAuxayn5
JWew/WpU4pze+1WIS0VKmgvbZtCJJHFf5iDjqKC4ieU2NdCW/BO3nRj7yvrPDh8mZzmTjp99m+eK
W7k4WeF9F8rIEo+gB2HvFxbIaMnPKu01A0uKMkqUNoEhHPt7mCKUFGf0WEzbJcUiGWbjYkvO69h7
clFG5V8X9NpTFeWCLDHGCQlwGeRyaOQuauwNnJFfR+NMmeRyD2mz95zqw2jKR8XafaBdVFQgom4B
HbICU4lAJS4oqest32pJT2UgKwbmGrt67eZ5oYG2/aIiyJrQW71R+uV2muo9ZOXH2QERnlbVeYIs
YxKdoRl5L0nZhKqvj61mxDSEyZNoUaj7fiY0QXGcnASyRyaSOqlC51yisUWFW6HOM660YqK5kkZd
G7lagR7UTjZkC6krPLTnYHXCsoT5KyLmr6gXZqRevXLueqEIt2IyaJjz3A8/naufiCamFTrNcBsZ
RXlBiZLnE8LhqKf64NJzeQUlTk3RU6ZynK24bjRZVoGoZbi70MOcaYuqVItMqR6kYqsJtd4dkd9p
tEEkSS1v0c0ctUzZgnqmOM0co9lEvrZ5S0iL4Ma19AvVFSiXnLlr4sNQVH0xt7QoRmCHNmdaITlr
UTT2pRwlVUGgUrK6h1l8NaHUjRAliIYyDcfMcVsUrVXo6gM/rtY/QzjY5dS6aUNjw2pCjfIBH70k
kbdMFmuLTrGiLr9abU8xgiErMBK44c5HlUGvnvRWBlnxxR17WtYkLIxbuSFuZUtFpuDc1SvJt3pM
VEpUwfoiV5DzSFZMVPRDVn6yQdEMGpSxM2JJQs/tzHJ1hG9YOPtKSfHIh/SoNigxuq0rkpiesQCN
6YRMwui4tunSXGx1KijNytWWhuqitgYQdYWn/rXz1L/MOSHcmFmzY1dv8KH9fet18lysNuPDRL5+
P0UtKW4e+Baq1OF+YSHYJGZjTn5dsyhPpJg5KSLEyofRUpI/0v2L2zVFjmoqSnbrPZc9jWWlK/c0
FC2mRi2xHXcKiJliU339yG6NYR5hPz0Mu6f1P+2KFk3KbftSjtNs7HFMX0PHinaisUmBtZRcOJGY
pzfCIZTVg3Qwafa6lYFhQzb7xiakS5gmhbiuOOFWFKSKvGUMd9Q7j6Fp2xQZsgJj94Ys//q+Hdf3
0axDZqLqPX/Dm5Mcdv39aLHmN2QwYZhjPd0rJkPzLEFyTwxV+QnbFoVBgzJ6RjFwk/CvCKrxSQkJ
swP1F1kxPYN4vsMtCVM35VU1YeypEb1DKltORIgj1ijKq2snh2Z1mMMUrnacQsbJnhrOpqFJDYne
yo52UdaN419fy1dauXg6Mluq07KqVbauri2l/Fu5Op/CkgEtdmppfpEUcwqLC3FEPSaREvWbckQE
J3JOmKu6OrN8xK1RhkYfDVY+Twe4jMl6SHZASM8QALflcH1t5OU5GtOjmiDURG+vjWYdOD3AdZi4
tO120J/JwQJhFfj0pJ5hGtL6MGTglxRXU1nRo32E4BjV25YVZ+Q3WLm40SRZusWUm54/6IY/upUB
jfvCndWiPM2GrsqmCjQt6ORo31MJ7d0muVDQJFl5DhqZ+kzh9CyMNHfxDXAZNItQx1OtQtH29USH
qsDYmKBuzrp+9eiFnHrckcPuUROcrAnd32kOaGTNaigVoPmEISs/IS5IK25xRXnoROHWjIPRrEuS
3Eo6em3SrtnLPtgbcP6KIK8RmSSmcgOnhnhh6Yf/ll485H6b6uZ0NE8Rsix29Yrqr5GuW3FmLYx2
bhIcv6AxYZYmnRWEr+Otf62aeV2koDlGLFzoqy5IPJuBnkjMwHl7XglTFAvS8tCMmNWUmfNDGE1Z
5OxYe8nFU8khm+N37Au8wU9BlhHCxjc8LNxJevxfA07ltEvyS2WLZnvgLYIsEep/EXWlmXUY188K
E5bm1464YhFVGYkXC/YnrNizzirxhpSwdQ0Nmcqpu7D789zRbPWHcxJeW0GcFaDMmTJnWYxt9blP
ydvH0FxhlXrD9PmR148lN9rwFq5YP9txyMEzOSRBhpiQkLnRT6OsRjNupfn6zUZRzk+8wds5e9m2
BNq5vCbMdmr8i1Nx4ZXEGxIquoz6mxKMFziHF42hbGwRFZVJhg5fl3E8KWP/6lVH9nOTkRW2tglz
DoiYHoDfOIamhwa+om3YGm1lYLjGxPNcazN2XSfnQ9FzJf1GacLK+esXVh+6Ws1EU43LuA5IcbDh
0izOSLoxd+/8tTsbjxy6IbUPmb8+gVzKMMiJ7eQ0JQPNDM5UoPxB01LFkiEr8Kgx95mzdtssLP9W
Rqa4iWC4RszjOhCleeRaXK1mWIXEr1qPXRGg5hYyd024Vd53V9LJuj105Zekfn0tZgeamVUfv5Aj
w218UTu1LT36r4tZLQPcmoI964M9KzhZR179V/qD2sh7VKu31c2pn74rK49fM58bvzIsXnOsXig4
/s+kb24Nv0pYUXx1x66mNa/Er1zH1S7rSH7/w55lHWhS6dhWpXR9wtzNb2vXJQkO7Olel4T6UKJG
WgiqQ3NtWERLdXnON+9fSNSu6WgsPLT378XLliWEz90wkxz2VBflpCMz6iC1RCHOKWmY7coQCbST
a6jfVFyN+XGqi3Mko1nJ2p5/9uDGxmWbly3bPpPs21fXVefnNY1q7KOWF11JFAesfGszi5y6Kjh3
+NihLM3wUy1J/uSY6yvxa/Z/tEVjyf7m+JXwBN5QkbWUJX5yyj5h/sq3uKwB1yWpm/mfvrujatma
eSt2zdeuSzq1VbMuiQqKYv6hz13XzJ+/+W0rut66pMFoL7l6ZGPjwvXxvMiEqXHogLI6M51/Ll86
mBmu+PrZLPbc7W+T4ltfJNj76YmeFQAoqmP7nFesn7v5P4swrKEg6ewF/MW5w49Q0C1/fnAXtmrN
wnf+m4ASUHop6QKxcO5gLwaJ0k8d9Fyx8ukVe1H+aBfvDFWBR027oq4U6Xv4vGXRdlZ0pbQ479re
zy+kkrYRjSQ1ZHxzXR2esCGOQWaa4LuDB5O6px2JISu/LP+brXuk61+J3/DWbDIPa6tFeQJtF7j/
raVjDx7YWtKY6F5Kd2rtnuuih2y1NDB+aJdKlu7a8XHqwzNxNmrAEwAAAEYESBIAAEYEDNwAADAi
oJcEAIARAZIEAIARAZIEAIARAZIEAIARAZIEAIARAZIEAIARAZIEAIARAZIEAIARAZIEAIARAZIE
AIARAZIEAIARAZIEAIARAZIEAIARAZIEAIARAZIEAIARAZIEAIARAZIEAIARAZIEAIARAZIEAIAR
AZIEAIARMeKtJQM8PDAAAABqFFRUjCj8aHa75adnYgAAAMPBCw/FRggM3AAAMCJAkgAAMCJAkgAA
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
mW6Go/n+wQJ89913qWk/DfSL8lbiZ58Gbnstfs+ZwLRLaTkFMiVu7z3Zw2s6ar0SNAgaOMJmUUaB
IioqPvJsfnIB03/J+g3LffVDELW3UnKbt0dsisNUxWculgxsnCZktcisEx4euzAyRUyQM263SRM4
Ji/hf5e1eBeXqcr76mzJUEs9EWzeqzvXME5nNtBdZqxaMxXL+uh0FnmKMLNIGhv5clxo+tFcemDk
us3Lg3VEUyUTVmFRwXGRCzFhM5pxyy8SYwDwaHK/JUkqk0rqa0+ePDngOoATJ07UyGpljYMMnGS5
72/9i3Dl8lXREctfj9AeU1UX8r/ZuyVxUKMymlnft+/EtjWLPzm7Co3XxJnJ+5K81sUydMOIs1Jv
1c+IciAKUtKEgxmnFUXHDh5zXLN43a4Ia4zI/vjtFaeEpAwSDbfSipq5ftmXBGVDT8Crai4e59Nj
1v4bDcrIdUnHVh/sXg8lTT+5/ShtU/z2H8nxWkP2pZPvSRav43SfJ89P3XfIfVP84p17mXS9dUkA
8KhhMmPOUyM6IcDDY+jNbHnhocPudvts5FwnW4fY2FhnZ2dkz0b2IzReQ/0jmbwhOeUK9nCBOy/c
+c+9gbmb1x64NLghSbNU0vnSjrfJKf8HBJWiAYAxBFW5goqKEZ3yYF4ouZx6xcvDk+GQwF4AABAA
SURBVGaBtxNqSwvL1rZWc5r5T+l8cdVDNSLBbaeFeHmHxr4VwbiTeJ4vwQAAuEce2Gu3wopy9MEe
ZnCXsE07N4bjNdmXjuxOLBrrl34B4HHkgUnSIwAhSn1lfirFwMLk3TOSMQAAhgZcuAEAYESAJAEA
YESAJAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEAYESA
JAEAYESMy2u3vPBQDAAAYOSMvSSBkzAAAEYNDNwAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAi
QJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAixt4TQKc5zcTE
BAMA4JFHTYx5U4deEgAARgRIEgAARgRIEgAARgRIEgAARgRIEgAARgRIEgAARgRIEgAARsS4bJoE
ABSh08xip3NenOntbGt5Lafq2I+FlVIlBjzGgCQBDwZbK3zx055xXE8bK1x7ZPZUN/T5Pr3i2NXC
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
xpynRnRCgIcHPz1ziACd5jSK/gYBHWiToxdwJZc/z1JiAPCwoCaGbuq88NCCigpsJDz62wE8JKjv
JH97BwOAxx1YKgkAgBEBkgQAgBEBkgQAgBEBkgQAgBEBkgQAgBEBkgQAgBEBkgQAgBEBkgQAgBEx
9kslTdvhxQAAAEYJ9JIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIA
ADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAixtyFG23a
mn9+leA9eABF+oGth1zfPJbgT8eI7I/fXnFKSGAjhhX+6rcHYtkY1iz4YOmO1NFEMQJobrwFmxKi
pvu4O9HRn0T6h2+u/kY8vtcEgMcS2ICbAvZB69avmOeq+S6vKZPUCmXgORMAxoUxlyS18NKR1XkM
nPzOCI5f+1ooE32rSzv27qVKlSaAtKROiB9bT4ZB3yuNqq/BYtJUCrVBknB7Z297zbeKMyvWnryl
GORknMHClHLoOwHAPTD2vSS5qIgv0n5lYBFKDCMlSS4p5POL5N1B0OBu1SGdgRvmwj14ZHuUA4bV
p23fdzM4fmlMiLO8RHA68eTpLBpv5fJVkWGTmURZ+pl3D33Ll+hfD7edvnLboegwbwdcVV+WcvzD
3eeFPRfCHAMj31qzmBeoGXCpGsqyUg8f+vKSiOzj4C7cvUe2zyMvenNfYmNUPC/Yldmctn/pbn5V
n6zoj0M9Fp+4uBjDKk9u2HGRu/2E5hbuJB3ju0QvDPd2wso+3bjjks+qnQlcFJX2jOb6SmG+4OTR
7otiuPPL+9/fRsp05eldx8q4i5fz/FmKwpSkr94/L3SLfmldfES4B6O5WHD44JGv85U99+gcufLV
dZFB3q5MdMXmaiE/6di754ukIH/AI4eRDdwcuDsPRNA1X62nRGza6RclYgT7aps37h2xYg9Wqy8Z
mHXo0l2huPY73cF73pZ/sPC312sMPW68tZ/sjdbKiUpF0Ol23tzFBwO9HLfu/SJfZ+TlMGPbBmy0
4JPj35jc9yfNbUqQRo8UdfWYkwPT2sE9OML9oI8ttvHDS3pi6r5w2y669lZZUxdt8A+OqmVPcdce
cPKN2LVTWbX2CF+GJN1r1Z5/bArVZgKhwnBrV/95G/YHeOxafSizClQJeLQwthk3vDnt2Io/73gv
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
sY/bI7ABNwDcP3BO6PI4d2leZTPSR6b7vPjlwVjurpRK0KOxAiQJAEYCgTkGLt4Ub6f9q6447b3d
Om8FAfcMDNwAABgvYANuAAAebkCSAAAwIkCSAAAwIkCSAAAwIkCSAAAwIkCSAAAwIkCSAAAwIkCS
AAAwIkCSAAAwIkCSAAAwIkCSAAAwIkCSAAAwIkCSAAAwIkCSAAAwIkCSAAAwIkbjwo0XHooBAACM
AyOWpJE6ZAIAAKAODNwAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIA
ADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAi
QJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIA
ADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAizKU1MgwAAMA4gF4SAABGBEgSAABGBEgSAABGBEgS
AABGBEgSAABGBEgSAABGBEgSAABGBEgSAABGBEgSAABGBEgSAABGBEgSAABGBEgSAABGBEgSAABG
BEgSAABGBEgSAABGBEgSAABGBEgSAABGBEgSAABGBEgSAABGBEgSAABGBEgSAABGBEgSAABGBEgS
AABGBEgSAABGBEgSAABGBMgzU64AABAASURBVEgSAABGBEgSAABGBEgSAABGBEgSAABGBEgSAABG
BEgSAABGBEgSAABGBEgSAABGBEgSAABGBEgSAABGhDk2cnD7CVtXPhnrZYHVSxL/m/5hsVpz2NST
G/r+S55eNAxrURYWl318puSarJNqpObMlev+EN+csep4ddXgodzCwk//eSJL811VX3/t6u39fFk9
+Rft6SVRH0Uw+oI23/3bvvTzcsxhcujpdd7EzZ9e/q+UxX3qi5fdqs79uOpqkxwzfXLxH4/NZvWe
oRJmL/+gpLCdNvtPUe/PYAjTrq06LcOmhZ9d7fTbf358K0OF27u+/87TM61QWEIqafqNn7v/uvbq
g2F4Cc1VMpZ/ICzErFZunLvRXbb/XX5is+2OzbPjre7+7770y3IMn+Dx0TtPPknrO6Xwyo+rzqME
D4qn5r40lyGkldJrV3I+zFBowptOjZ39xVyrG19ceUugIgxOs7Qnr+uCSW/yl/y3pn7oBLcPmsMI
N1+frYv9n3ZHVaL+t3zh8fMVv7ViADAKRi5J5laxL4XHe5kJhfUsL5c//yko50DmNU29dHRn0VGN
rGnBHJyeDJ66o11eOKS+6OLg5RnLbrtxUUolvFx491oN5h84MfqlcKz52t9u9zW2qvyyG/Ud5DdZ
XWH70NF0VuUXJ5o7PfnERH+rtt9+v1tYLJPqnOIV6DGNJbs9wImEtMXM0cUp+oWZju0pb/BbiGEu
wWI5uMUGMlSVdy8L2+TlmqsMm/Et9dd+l0k1kZTfaVNhwyOvvHujnubv6xb/Zxt6a8rf7qiHDs+y
t5/mgKnUGMtzgpdlTX3rkAnuoX8OIw3d8VrwTJrydvZduZXttGB3z+sgScAoGbEk4Q5O0Z64qjjj
ncOVDnGzP5o94Vkv+rXbqMl0/nbm+jxNGIfJQcdW+ztamuEo+nYqsdKf5Lk7iku+EaopBO6oup3/
j6sKxzCz03928/e0oPdJUtvta7l77lCJhKTqjnB/cd0Gr4n+WGPyudvfyPR/dnB71iu/sP9plYVv
fVAin/zksT9PnPrEBK+bwiG0j7zEHcxhmsXsQIa8uGT/GdkQnR1dVDWVqJtZSCn3eq71e+Geq3K3
WbyTLzj5u1ux7jQNeS1TN68Jbljj5Zvq2TPsp9qb/ibupJDgAXIYSZu/FVaV9ttbp6Woq4Vb0uig
R8BoGbEksaxt3Kyw+uZOzycmYPVKOebkNoGGY92ioB0lOWKYtLj4H2eqyqm1KHyCW7wv9ts3d4VU
W6AZnWUzO9iGhbX9Vqnbg7CYNjtoxzT0DO+U3yk7frultzk5ePpuXOKGu9iwKF5B3fhbjdWTXCe3
3wf8tbOq/G5hy8SZ9vZulsJCijLTHxrr2XnBnmrakw4Ypt+M6RPcX19sRfaSWpsuX6v4jeIlzC38
vazoWIe8VT1cx4rmP9kWr79743ab/wz/mV4WieIhunu9DJDDcpmsvMX7yYinPrIWJl0vPl+sGnV+
AMCIJYluaYFatdzcPmGek7xYidSBZY3T0WBG86u8pup8Gm1m8ER/X4/4yRW/1DRRqJ2m07je/i1V
/3tHRaFJIMz84/6YFkd+k+ZnfHxb7yy3QO94zRepVd03OpJEd3GLdcFGgLrt9u8tnrM9ni4f2BxG
qDvlSERoZjh2L1hMe8J7mvarQc/CymF2hIMmJfXy3+/+Jh/eKtebLVhzVXJx2zCZyWI9iUw/regZ
g8ZuuOdkG0d+C5VRc/8cJmru/uM4bevioJnB/n8J9v9zdsb//leYAx0lYFSMWJJUajXZzpvvvrUz
kxX21BczOohmoveBTMhqPjxd8/HFir9s4cXO9p4qyPxluKqJs5xeeMJCyC+jXomrfs/44He12zSf
P88I2jFbtu5qr/C1JR++8s5AA7cqHfM2RonOquLy33hPzg4cWFRxminLEumImhjJ2MoQdZ2OeVvv
lx5bO/W4SFvSNWGbqlX+i6DiWs0wEsZycZnqgNEx37+8rPnb3cXfsrpq+CIYMIeRtatk3T/K3Dzd
Xn8pNDY46PU7NW/xW6g9YABAjxEvAiCa5XI15uDCcjSnOXqxWFiHtL57xo1laartMhDtbSgMhhrt
8Ipn6hXs8ySt7pvfFZR7+x3yyrprtysTL5YUtuDTnnDyHM204fAQzbLL+SovXwdW/1yiIVu+GzKg
qGQyIVXL1biDbEn7T9/ec144rB6R06Oejm6Y8to3v7x1mL//dzlmbf/khFGuCMFZVv4sU1LEyys/
viJFc4ZoLE/HAGA0jLg1y2skNyqD/H2D393owfJiYS1Vl8s1Qydzq5VvzI63bLotlsstnWa7YPJ8
aeGwT11LVizPXp796w0Z9SSYuU0L/Iu9muXu9qQVJi9v09GyXksHOR/0Db966AS4TfZKmOb0pD0a
JdlGx03zKq78D193Ul/9W0aVMMLfy+A0+4mvr3TzD3RwxNqupUmq7qWXNDh9tiTUB8koTipW3UOn
A/efEfQXT411qVV2/mpljtpiWiCL3iK9drv6mgxzo9WvfGLiVE8rvFwx3FUGyGGWu//7q91UxZKc
eswz2I2FEbcr1VSmCAGgPyPvYLQrjn+V6fZy0GwvB6y+LulMdnK3mqgLK+VYhNNMFyesRXn7ZsbH
5yqGNW+7+frMtpcnfzH06h5DWF4TYzU6oZKUf6BvRO+1dGDNFjk3qwuHisbULdA3IUJr77Z48gnf
qfYt52/K6vti6ySHQpX+Xu7651nZzgzEVM31yVdu789QjdfwpNeWhGGFrXfP35MkYY6+nrG+mm9q
SSG/stDc5skJOCarFzaTx6Q1siq1p1eggxtfMXyR9ctheWVF4k2rF4InxgZiconk/MXcDwQwagNG
iYnPNH/sQWFu9cLq2a9j2as+qSwfn74GAAAPF+NjhqEIjUYUF36YXwN6BACAlgfaSwIAANAHXrsF
AMCIAEkCAMCIAEkCAMCIAEkCAMCIAEkCAMCIAEkCAMCIAEkCAMCIAEkCAMCIAEkCAMCIAEkCAMCI
AEkCAMCIAEkCAMCIAEkCAMCIAEkCAMCIAEkCAMCIGKULN9yFe/DI9igHg8NE9sdvrz4l7O/YH+dE
HjqyMUJ3EzVVzr5Xd38hMhpn+kYJ7uI3LzIqKtTLi8NmuzLpKNvkDc0KpVRSKRQV8tME/CyxFHzK
Ao8QY+tVEg+OX8xLPXBJgt1/WCGvfvlhrLfOEVXxiaVrvy14OFss7hK0fP3adRHuBlt90Fl2Tujj
6j45dMa8uMUpu9atT23EAOBRYawHbg7cVXF+VHeUBQbDPmjb/j2b+ukRADzyjLktCZ8cvTiKQ8OA
0UMLiF6+0AMDgMeQcdgOwGHGy3FeKYeKYGP4UYLbTed6GfSPmotTjiWl8rOEKnuvAB+/8NAwHm8q
GzpRwCPHuOxQQnaUzh04C6br0YHbsu1xvSOqstMHjxzL1+SnJFeYn3vp/LcYzggICXKUKDEAeIQY
n02TWDNWxfvzD+ZKsdGA23vxIiOiuEHBHGe2qx3ZFZA3iGWVBfkZaWmCS+liuY7FGg9c8OUHqyYP
1F+g+6749scVeocqzry09uRthe4hmltI2LwI7vQQ/wAXZycWTu68XV0rLMlNT0s7y88VKgZLJWMa
79klMRHBHDtHe4Y1vXvv8Wa5Ui5rkMpqxRJxtiCDn1UolI1UmtWG20jSGWx7Bobpm7EJZUG6ABsL
kCl9YXz0onA/NybDmsmkazJTpVKgqT05eSO1VXm5aVkZt/IbB+z5snxCY6JmRAT6BXCcHR2004I1
YpE4O/9mSoqAn9/Yf4KBFbL8yw8X685FDFQ0jMht7/87ZoLOEUX6gbdWn6/VREibtuafXyXoxXEn
cesrR4vkTHZMbOy8iKBpHG2B1ny3/a0dfF3tpnmFcKMiwqYH+nujOkaG0dyvrLZKJC7IvPldquC2
ZIBSY3GConhcVDP77rS+pkxUdFtw82Kq4JZEPU45/FgxXvu4eUcujjlX+EXJyFojbu+3ZP2qdVH+
1gY/sOzY6OMxNSpmxa76nNNHP3svVSi/16k0mhdv6Ttrno3wYBqkwtrVPRh9IqJfU1WmHD+y75vc
Kv1roRq2btuW10Lt+sWJW7PQByXVOxjD5sUsVmV+9PzWy8IRJZVoyBbVYL66TXFCVELs9KyTtxTY
WEMLiF17YH2Udz9Np9OZTujjMMHbF8MiopZgNae3vLU7Xa9TxgqMfGf9S4umTDA8lzXBewr6hC2K
fwMNOQ8fOnk6q/H+zHw6hiw4sG1VhOsgP6MHSeRLm1ZGh7viBr+Q9+uKPt7B3IgY7kdL9UuN5cPb
tH75wtAJhhOgDhMmo09oxJLXFXcunXz36OVbhlvJ31MOP4aMoXm7Jj2voe8vVtjy+CBHbAQ4hj//
yRf7t/XXIwMcpi7Z/q9vdz4bwMRGD+4cs+2f3+5d3E+P9KG7R72+59v9z0+31zloH7Rpz86B9GiM
IBpvnUu+o9JPyJTFe7dFeuHYmELzit1ydMsArYUCjGkvbPvh44399cgAa9+obR/+65NlfiOqDKOD
zonauXNwPbL3W7Xn8FfbY/vr0ZAgTdny7X+2LumnR/owJ8e8ceKzbS8H6s7t3EsOP6aMnSSpGrPP
nc/WaUhs1FHyoTr1hnN4OzevCKe8fIAd8caBNaGOo2yijOkvbNgbQ7WeWIeu2Lue69Z9LdS3WrzQ
d4y1wQC5KJcvMuxVsCM2Htrcm4yxwN5/ecIMJ2w0uPGW791A/Vy78Ne3vBPpPL65hvrmEdHhDv0P
ay6LOy9cv2UTd8QPEsfw5XvWR7AphnaYsWnzcl7vA+wecvixZSwHbnIR/9PUqH/HuHf/TZ+6PD4s
5aCgatguO+48b82qKMOHGyEWpF4UFCJrDssjKCo6yqC2ecetWpf29u58we4dlUib6Jzod17XL/7q
tH1HU8Q6VycUYjK2wGc3rZyqr0eKsrTLJy+l3cqvRZaI6TFLNyWE6dZCdtSr61IKd/MbCdwuOMJP
rx9XffO9o9+nl1QKkaWZyXC0R6YlW7ZPGDJV8Ka4YyMHJW/vzjeiBnrUe8dsOajYvf5ort6KbfTw
37Z2oUtPeycqzx788Fj+8P1/Fidsut5ViDvnjrx/qRCZNsQKzFpzI24uXsHcGbzwsMm6mW8fum5N
tLdhfA3pl1L5eWVSjOHlO2NedJj+hOCEeeuXp+QPvox2rMd1yMqDUsJ20PaCaV6Rr74V1b9Dp7iT
xkdpFsqUuL1/8BSv4JCp3rrPRfugdetjDSyVzXlpp88lp+QLhYRtcHj0upWxwTqZQ/eNfSdBsPRQ
rvxecvgxZmxtSQ38pPPpvDd6OzuoozTvXEb3VNHgsAKjV0UYPL4U2Ymo7RX1GMhTT59L27Zn+xK9
7ol7TALv5NbLt9NryUhCwlAl0JUklaLsFj/TcPU2brswITZYr5IRdxL3rTnaY4yXFV06uju7eMOJ
XVE6qjRhXkLEF1nfFxA0R3u9sZ4AjK2/AAAQAElEQVQ4/fvTqbndVklZo1zWKMSwW+mZZ099hrt4
hXOIEb3w4Rjy/IE9Q/QW8eD4bQfqd68/1bfGAme6Tw/07mtIKiVGULok3d5Z7zry3NNJafyeeVKp
pBZ9CvKLUlMvv49UJsTPUaKNlhaAitVg2RSaE9y9ex+/12B0+YuU5w/tWRGsewGHiFVx5/lHx3t1
iCI9cd/24z3mP9x2Wri/dZPn8jX9eiuqytP7du9Lre1JM/9rMjwjgBcZYy/WJBLd6UsGC8SaM4+9
suP7gm6jnpJ//rP0LOGhDzZG6AiKdzRpSP1apB5tDj/WjPFSSaKEfyy1su9vuv/L8cOONWhe3FDD
R25F6ntJRboTdoQk89NEQZ1+KGufGdNdRrYsEz0MowL15Q9VlEuFBpODVenfXyzWO0L34WqvpVLo
1RvHkIjpLtiAEBIhP11MvQXiPpF7DPSoPudiWpm+WYkZ/vr2A7Hs3lB0Fy+9B7sCPYGpzSoolHp3
wvKKCncfRAyVwqzM7hkl3Hl6hL/BmLeO/9XhdD0DtjTr8mHdmqDBOzzI614sgBQoO3dgy3Gd6Qii
8TZfUGD5BM9w6SmRfvzAe3161HtYWZD6/fvfaPqh5J0aLBBr4J9LK9CfZCBEgi/Sa/QOsfwiAu3I
Wj+6HH68GfMZN2V60pm0yL43bJ14i5cEZh6WDX4GbhcQ6GxwTJyfIex3ijT/5m15RJRukbJQNwT/
eiQLoOicoACDHjLL77U9/1puGJDGMqjEdPdwDuOLEvRYq8R0JJTuEf3vryObq2vJSkwo0XNPKMpJ
Sxt48nsocNuohOX6byYXvrdj37ESRsy2fxzUG3TYRWzZuZP4y/Zk1KIYwRF6Y8xmUU6BDKMCGbI+
mu2gE+2GfwlWNohlShVGoO6eVFKZnSlI0V8JgdujfDB4yChuCwqbDe9WWSDIFce566aN7jLV2/7b
2wPPGyqIe+8i1N88nJjZr1tKc/PxNzSu1wtOpwqHflqgOw3mGCioHW/Nnh9WGoak2xsMCZkBU5zp
ybWjy+HHnLFfBIAeGseSyyLiexot3XthfOjZ40OcQbNmGhQ8IS2ube4fM3r+o8am95ShsZgMHFNS
r8x0pl2/ThuT7UHl2c1g2aNrNWanJKfHvqE/tiLXDWgNTN6+/uFYxJKEN7D6wouJx949X0Rx4IZz
uEvC9bpv4tQvz5ImIeWlg/scmTu36ZlmJ8zbvE2u2P2eKGgJT9diRRSk5YqpXRF1PE/zK6Pi9A1e
mvUW5BdSkcOiYmI3IUOb4PLho19e0i7pwBkswxxsFEvU/a/ZLKmUqjA9ixLOcMRRT3O8+gLNJYKB
5BinuzIMunUqKsJNptbwWG9BD3OqvS3KJfnocvjxZjz8JSmzz51Jqe/72yli8XIfxqDBByh4QkUM
VDZEvzWEqLYxRzhww2mjnpBlOZAJJUoub993Jr1+uNAO/vM27P98M4/izD07cEaAnswpCgTC7uGk
Qnh634GTxfo3T/desnPPoW2r9FzEyDPOptdSFmgl/+iBXSmVqmGCMb25iw9+sHNViKYQcQbd4I5U
yF420DUJpWHMdPQIwQa7Cn7PE3JySe2ADwAWblhJmhWNw931QHdKGTqOa6rZqHL48WZcXLihjtLJ
ZF0LiHdMPJc9WOmiwY5hhcbp+EBCg9Skv3gpRvZgIRTq4evicFTxT76yZMWKvWcu5tUMHZt3zKpN
lCa/aY4etvqPX7WuLhOy3Pd2f3CxWv8kNJacotexupN8JmVE7/EohF/vXvfMn3ftO5dxZ2iRZU1d
t37xNKZGaAwXl2OOA8oJbtg3wVRq6aCr4fsfQd3nkTVR1SBjP3m/Jxy9f9r60/9OqdNbgUeRw483
47R6W5197quU6O3zeh7g1r5TB+/uqptJg7FulcQdfZ2tMbGByRlnOrPtDc+VK5QjqjYqosFgYg4r
PvPSxpO3RzqYJxpvJZ9EH9Tw3DjsAB//8FD/AB+/YF+DBXV206OC2Kmpwy7g7lf7GWyOre6YlBDx
d++2c9y/atD5uIrkw0mjmc+Sl2R+cRB90HDDOcDHKyA0KBz9G6g/HU5Ob3MX+ZzZJ1H264k4s11o
eL95fGsXd0eDdk8o5cQgiokEyECVmP1NOcMwiIIQqmqyv6abFmuOP5uZKhx67Eb0u1NVzq5Xd389
8pc3R5TDt7Me6wXc4+XolpBknEwqpNQfIZTCEkMnZOzAMC9D9cEcA2dMM2iNqsrsvnnTfk9Ccphm
GIlKUmho1eQEhd+LNxVCWVVSlJr8/bv7Drzy6mrui3sv6j8MNbV/+Gjk1QZDCTw4JjpcPxPk+d9v
2X3+zoDZqir79ODJ1HtznkfIam+nC74++tmWrX95bv6yFYkGJejsxWFgssoCw7lq5jSuv6GgYIwA
bpDhCkOJsEyjAipFg9zgLpjujvpjcLfASN7YeGhRV4mEhq9buvJWRbKH7r0SMt3apYHuFRVidy/j
Syo5PN4LSo2c8fO9rS5I/dJwoDEwyoI0QZnBMY/ITfF6ryDgLqGvJXANlpao8tNu9T6yCIXKoJbb
e/fXAkKSm5LVoHeI7r9qZeQQHWbc3u/FzdsOrel+P8YtMGj64BLWbYMfMWppSY7BbD/mEbtn24Lp
+qokzfr+GL9mgAgkubdEI3y6Mtm8cK/BV8ArxcW1huqHxiNELT/F8GHjxHtpXbitbkyOIc+uizRc
KXon/Wb31JKi1nAExwp6Od6/JzG0gOi1h3ZGUV0zPRzS/DS+YVVkhq9ctTxkgPZPviIb7UemhKi9
ZXinzIiE5fOGeIDhzrwX1h7ds6C7Oo0uhx9vxuu1W0zT+L9Iypm3Yeqwg3Z5fvKxtMi9eqslmcEJ
e770+f7TS4Wo82xNvkgdG264oLnybCK/dyWkSlZbRWB6C20dIjZtbnBMyRV3ryRSV+XnFsga+Ulp
ZRF6LnGtuW+cOBJ2MvH7S+mFBdoX93HbgJAwXkQYLyQo3INMmPhSsiYsgx2z9kScc11xBj9dkCIQ
CkWVmnf9aY4cdzRw48XELvHVS6VKVkNl0k1eIjidtXgXV08anbirTnwRcTH5ZnaxmFzvywmLiYuM
GPAVLaRfm4Wv7E6l/oovbu+/aufGcKwyPT0jRZCRXYLupZF8mZlpiwYX07gRi6Ij9IfbSqkMDSTR
w+bMxbipi3S7MMjWvvdfXufOnM2sbCZwx9DI5bEzDF/YqU47dq57XIk6IOkiIspBb7Q+OW7nlxxB
uozmHRgW7DqmfQVZ4cnjNyO366+WZIVt+vCTmLTLZ9MKxQpUfN7BU0hfVJNdmc2ZHy1NLZJi6jL+
9ynxU+fpVjzXiL1HnHmJ50/zM7NF2mE1DT2leBEzIkKCpk/RzMdVnDmsvaVR5vBjzThKkqaj9NXZ
uKlLhu1+E7UXjx6L8tmq/xYFzuaiJjroSWXnjh3WGXUTMmF6CREVqleV2dzYbdzYnr8UWk/V0vwz
750L+7f+1CzdY8Zr22e8hlEEd/KdsQh9EoYPWpaFNHH4YBghPnv0sygfvXXAJCz/efH+8yhE4BSx
9sCa2jWHRugThuUeHoU+scOHrM9NydcMsWWZh48mB+81eKfELjxuVXjcYCfXXDx6MqV3XEl2tTKa
Q2foN0icHRqxCBsP1MLUz97neu01fKeEOTli8eSIQU9D9ofDx9OCt+u/44ZK5PWt817HqDKKHH6M
GedNk2SFp5MymikEJG23B0+kU7bNitM+2nJUf1GctpZTOZloTD20e/O5QkqB75GRmJyJktQdu0eQ
Cf3AJ8dv2RnLHh9jhCIt8cteTUFzjts/vFlH9dyG9I8PvKu3VBppxJnTxUN2CKozLmY2YGMFUXv2
0IH3BCONUC1M/mD9gZSye5+mHR69HH5sGe993NQF/DOXKigFlaZ/u/rlHe+lDbeIQ1723YE3n999
ucCw64Fq+UmqdY6ovXRwx/NbTqRUUOsmy8uy87SrN9H0TQNFLRMLTqzYeCR1JKYlada3q9fu+pRC
U2wuTntv1/5+rdouav2WTeG2GBXQjBLFeUZ52em9b2/5RncNpvL2N/uee/2D74qHiUJVkbZvw5ur
TxUZ9t0URcd2H/huEFWqyzyzeusHF8f2nS9Z0bEd6146kJw9MtFXF5z/cOmre09m1lAL35CdVdjt
zOuecvgxxcRnmj82cgbYx01V+N7GHQO9YUvzit7y5fYZhosABt3HjeYWErE8hks67rO30/Eq2SCV
1JaVpJ1O4t8e6vUUZF98aV0cN9i1v71aMcAWQ7jt9MjYhRFe3i7ocrZ9ThEljRrPkLXCikpxSS4/
v1bPYxz5MmdYFDcsONDPizPBqcdoojlR4yRQVJguyEzJqh1tDaM5BnJfjpsRwGGzezNBcwtlebm3
sgRpaRnaF1ZYPs8e2P+G4Viv/uaujQcozlWzOH688Bk8blCwD5utuX3theqqa6vQvYjEBcU5fH7m
oGudSadozy6JmDpABkoqCwTJJ5OLhnIFgTtHvrB4SYSfN8edzcJJJ40lmZcuJZ/lC6XEaL1KYsOh
cTsZFUrmrVu3K1ESVX1lgUhYMKiLSJpbeOTymLAA8k7t0MeavNUGsYSsmWJUWyoqhSJhelZRlb4M
3WsOP2aMUpIAAADGA9iAGwAAIwIkCQAAIwIkCQAAIwIkCQAAIwIkCQAAIwIkCQAAIwIkCQAAIwIk
CQAAIwIkCQAAIwIkCQAAIwIkCQAAIwIkCQAAIwIkCQAAIwIkCQAAIwIkCQAAIwIkCQAAIwIkCQAA
IwIkCQAAIwIkCQAAI2L0kuQYyHtr284vT3+e+fO5/KuJV7/4x4FlQW5GunkwzYu34J01vIARbDHP
mL75cOaFbQtdyD9wTuTnF5J+WO/HwoAHj1f0zptXD+8MZ2D3F8fILT9d/WQPjzEmwYABGdXWkrht
5Prte+P86dUZZ1PPfFehtPYN4oVz572+jS57a3NyrfFt/IKzIxYsDxcWnOMXUNzExgCiQVhSKK1Q
3o/tvABjRSUrKyihCRVjEwwYkNFIkhtv+bY4fyzz2Iod39/W5nty6jGMFsCLDFA8mtsHE5LM3Rsz
MeDxRp717Zq1YxYMGJCRSxLOjoqLYKsK3zuafFvvOaAu4F8u6Pnj/7N3dkFNXX+/388FOxdJGIgx
YsPQCYOKSOVlxsSL5Fwkz0yBGRD/lFL+PKZ1jFLKgxx5cQQ6EzLzFzpq6KOUUjQe2vRQikiLcI6E
+f+TmXOSCxNnCChQwAwZM0QjxsCQ5CI75+LsnVdAEt5qu6u/z3Smwtp77bV+67d/e72xvvQUfk2V
ODdtXywFW3k6O9Ld2aax+gS2fOJcXHNbz7KomJ+xn+ZxLuh6OmV3J0PStcw04YWqT0QpxL0vn87q
RgY67hr9WmDMzA8vlRfxA0ljP7Z3Kg2EnBlCO3ip83Kha1hhOVjCP0Qogj1/3Nd1o41QWI3Llf6X
XBSPIPta7txrwS9+pf3Pimua12RFmZn5hrdiTAAAEABJREFU0qoi/oF4z9PH6nsDutWVThLe7Kxg
qppK2+ecCPVoTpFYlJWRlsymE+JfE7qBr7o04f4XysqtOl8j/ICNLv1m0Pw4slTYIA7c6y+nY7jD
wikRpifTMUKYTBMjKisqzDyUkZIYqPI95ddDc36D4IOU3lrWSKvit6wCsTCdjS0YNANfd+s9mfmV
ZSL+kUQKXtP2G226LXVOfbmx1V3DlNx80YF9FM/Sb7pemXw03JQMzsdVFWe5h/xVM6gUsm7jhkJs
2y9YTGqO5NJpXgYhS+eyGkdb5b0av9hcwCzKunsxJcU5/BSq3aRXdin7LKzC06Ul/PTDNPf6cvru
OtVQVML/IJmw84BMPhwW+ENZwvKKGtzCe1DE+WJCo5R1BTrIfgvoulWIKId/YF/sU9W56k7dWg01
elJWCf5cwgjYyvOFiXHNj90qnc2Lj8gGGg7qZBeadFjqR9Le8x9Q1tpkvr8eb2VK+DI3mpL/Q6cY
VSl0jJxCbvJeCmad0rTJFSMm7+begryLbDskoQmH+Cmox/RAZ4qoXIgm8Vuu1ouQ2ft3Bwyv9nFz
PyxpltKRLxtDEsx7siUnxvq6vqydRrhlFdLPz1+yXWzUEMGFmSnuulqU7HiM3zvxHGEfyeZmcdhD
xFvhTzrsevwrnvRqnyD3w5rLUnr9l1+Pu/2PjT1SVImqZE03DA5WXlVdTYOU4mqSGZYf9lxvo1XX
ZC4q5QMGF4a4Fl8XpyQ0Gi9LuNjjX7/rncASBSeqpQnxFGxho+rFMA9wmNjc/e5hK5KYwcsSnahu
R92lcj0RRPBRba1Unhv3m3ZAqX/BPCKobODgIXJ+1f2xWfmVNG1bU6XORY11LWEoh50Uj1n0ipGB
lf2HBFzeyfONsa6L4SEwJbGwtvrouLava4zNyykprr6WMOZJYT3TqdrU8YIT+eLaMzOWa4PE6x2T
+ndp7+ccXUtlrWp54yBF2ZdXJlT3dJY2WencT6RVkhaX9TP5JKFGS+NIpP+oyXIbRn64NeVNxp9V
1niTJgukbpDVNgp29CPpzfMfIE+0fTfG5veknywo+uYy9T/rO4PfBjQ27ZNrCWa1ZqBt/FBejqhB
yuJaWKnIZF+3QndEUJgraXGYwy+q79HzxKO1TF/qTRT7rGl0hmgCVqH0SouAOq9XtXWbkSPCUyfq
uxjIZzKdGQtYQFSWYxjq/KzJijAQ67oRFiO95nJzCe1x39C3E08WVxBq8hEWff0kqXded7vKFhf8
NTXjhPgsD5mZWsaH9pTXPOZwThGm+rnuzJg9QVBTK2mpfWGt/4UIr5t7yzvH9ntJNCoTRVYci5FF
qKnc4lI+LSx+e0f1wH79cklZToZB+TDQ/Evqrs6vdYTw7GC3MiNTKhSlM3W6Zwg79/SHhx3q2uob
I35PHRoNPhdPyj+MjTXXt9zxRcNBzWNpZ2NJGW9wWmP2X+OZ7ZArBomHLipbr3M6m3PLeMrxUbNp
bsaBR6KlmXG9ZmPNddylCjKQx631sh/9mesmWzob8zacrceWNe0yTfCnO3cHBqv+cVMoPMbQ42VG
k3hifqJ1pLm81Ui8xkMa9d8v//D5Wv1Oj1kh77zjM84z4uc5RZMsmKa50zMkuXpFkpvF1oyag0HF
buisatUTvRXNLJJ0VSxI7Ku7KDMQsXjEhPRe/TA3M/6+ZauzeFbNbbxbSrzbKmVHVnYLV5DKmMR7
Cu9x809lIdprX1b5FWVVWkPtlW+En+TeC5jldbZYMCSJd7bsA8rUD5/6X0VEM6Jf/v5q/lnhkO6n
kOq0VSGT+XxmVPeU2tt4/Jjp29ImnxFURjPjihQvJ20u6EKrHj2kGXki/b68qCRThz+ayf2kUhA/
f68pEEmHtDoitbQkzfhV4OuF33s70Pt7zR9QBjuVgU303G79KWB+jWaDimM2sy5473vCippM6kRP
61eajZvAYxqW+fvRFlVbT/axKoEoZfjRuHdL3vKOsf0VNwzZxO9prGNpLIpt0hASgHaZ1eOLlKSs
jKSYwG+c1oeWoBC2a3HegcUmsGJR/H1OF6XQrOPah687SkK6KA19aVDpgtlijjn1+BIlJTuVEbzI
En4o5jDrppdik7IzGMjm0Nj8TBZiG3sYvn0Wvz3S5fQU3oXLV/7Xr/3T+Grj//3ph+JkCo2VyiBq
x8TLQ1+a0JqD3QqvefzB/NpZcY/lgWGNOjaxIHjtesf/+d/3iAzvf1tzhBabkMwOrw/iGc4GRk/Y
8rzNhTyf1ZoCb5fHsWDHUPb7cb6Ps3fmpy+z/ltZVaQuki+3GeNCoK+Bua22JbzJ3qPhhacm89L3
egi7Be7Flh9pJ1/SOaK0+AhLqVstGDNFcGyPa2IkvLzgNGkfWhAOL52Nhs0Saly7Y9HuwczGyUC4
Isrpxsu5yiaumdCj8T7LtN6MxB/j4cNNaqogne2ZHxyZDTUB3pkyY6xjPBYaskD43vVgDuuMA8ko
Oy+v+lCYQt10DZmelt9SK6QYbjd2R+hL4rF2ejbYF/M6bYtOJJ7NINbjtuIt7xrb7yW5lvDhSSqD
iCAbNypKZdJQj+2Fc1Wq55XbQ6GyacH2xdye1anEXUQaBaXSUWzFscHCFpFEQfaKGv8lWpvgWQx2
qrEV1+qHeu0u3ImpKBqDbAqK0lG8zMvh52L47Rv7LJqQdelyYx4ydl/TO/h00erw0gWfNAjxBDwx
JpZGRTxuJxaOOB4X/iO2qjOP+X4T/pmZWXpNWsQ0aTVDqnk8QwzvZp4RM2LCLwOeoSucIYZ4Pdia
HDwISkG3vP9ibfFwQ+HFpqDEgJSON4LLbXetLbwHpe+nRsxqSwWLoTCoFITGrbs1Xrc2hyfUoGUI
s4S9gigh3qDecN7EiAwN19LjXpWKuyV+L4o7XqAWlH01392tWfsoKy34LM+aOq7HMYl3lq3lZyTF
X4iKv3j55MHIveE+1aR5I3dAE3iXGsSpluEqucYc8SOAeTCvJ2wTzG9wdEve8s6x7ZCE9z4MJkyU
dpyfNDwzvVG74k7pQiiMRHx8F2wkNHZ/HIXwIcz/4kaCcGh8/pxwX2Td3B7RVE7k5fQPX90zrwlY
2PKMzZ8rGkvbR4SnwENjmHh7YwsY0d6bva4Y5nRhlJDLIr73M8JLHpsm4u9f0jVfb9L4O3oxx7LE
lMBTvSt4HKQk0lfFQTxberR4QeWIeIexx82t1+/4+wgom138Z+zvwry4ERBaPJvoMQVals6Ip1Mw
+/NdrqN6PY7lFcT1rL/zltG95pkuqxXbvH02gEJlMvAuTGCFl0KLwz9mHrz8eC3wQbpnvq/9Z61j
TbGdFjPuVMwt5I3ZJhWyCwpZDIeLz1LllNQ1pKIXz921rr+OxhE3VOShellr70MHsn124C1vPzsY
uFnV97RWyiFJec7RtTsP6SlZwjQ8CixNWJaQ97NFKcFPK4Mj4u5DHOYJm3eTvC2T6mkXO1NwNOG1
JNuk2uSKTUpETJManTH8n8Ec7qwlpXODY0OUweGnxa+YxiYIX8Gd1etB0Yiu77LqTItIQnpqQtA5
aInclPgIpcTwr95K6MuG1y4zMTSlaTeNzTjjMwQcZuBZMZzM48nRvnr4W4R5EC8WigIp2Xkpf4pT
4otB1hUKXp3gAAeNyxCl70WWZyzLu4xJ9ukHj17R3ktCnxmMq5tPN76403UlWqrgYNjIAtzISw/1
+Kque0ZrtCIsDm3xoW7Nsx5a3Nt8hNds0HR0qyacNPYBVuy6RGJ3Xl1lCr5m0jlo8SI7Yvve8vaz
k31Jz3TKtpFD8lzJD53pffe0+DvPPJLNz8zmHkB0Lf9dN72s6x8wcCUltRXWbjU+DEnOLS3cv6S9
MbD5lwSzjnSPFl4tapF6O/rH7GhcalY2lzHbJvvlocs62DWQd/VT+W1OnkqjnVrE/YQvOJ7qGqpr
1QWmtykcSW2Fp0eLPzTjhOQkY6FPrvf11Lz2Jwue4vTCE8IV4xKx4jZtta95ydyG/qEJ/hdSqQSR
9xowTkl5dcn7r3XVfKxYxmZcIlGxcHBaNUM7VFJ1XnxgVQ0seqWu4JvcissOZd+Um5IgkJRxovqY
12ycsxfgq0JZhq5JSpqwslacsXOnjOEIJS1lrImua18Ztv8G6gYGcw+KT1c3YANaBxJ7JOeCIN6q
VvRNbzer9WA2fUf3g6666t7bgsGRBxO2ZfwDIBKko+obVXfNO4t3e7liaTnaZ1yiJByXfHTIo/+2
zzd7bR/vbdNlyT+/8gtPe187NkP45/G8zDhDe2twcTYa9My/tVcdd05r1cYFfLktQ1TEpS8ZjFZ8
PWdVVIpJLahuyWXhxplBDwr5gd86LXPbCnybegu+ECytFVG0isaf3pU9ATvavY0tj8ib7E/ENcUC
8fnj/t+9fKLtaFQqdcTnFJserqpeqqkSVzYI/PuSBptbgvuSNsE+riyvf3GpStzQnIPn9PL5gnlc
6w8fzulfzlUv1lSVCgskomJ8LLf027h+UD0X7PljK1PDCkt6ZXMz7jrEvqTWG62GwCS6WXdb1l9R
Kaz4Bh8TbbQvCTON1jWh0qoi6Xc5+CjMqh9uU/MruRvV3qJvbf2hobzo5qCEuNKoau3nVBZQQ8bR
yGW12PmagvpvyvBCz/46pEE+EmKvIu78thuUjV0xNcWN/yLGa0sTI8o2W1FlErIz6Ac4qQdY1q3M
oL2OY/Krpi/nqyrOljeW+Pcl9TRH2pe0TbwzQ9c+c5ReOi3M/Ty7BP+Fc8GgU/eN73Svv+fF/W4d
JdfXoLgnGBTn5L4dAIjPP1svOp9ILpzgic+L8Dd85fljnU6l3lqw8DisZkfMMW7RpRPxsR6X1WRU
Ng8o1m/7onKOcGLxuQLRF/JVk5v+fUnI1tnMW/AJkIwjhzzT79BQ7t9Sjr4VK46BvXaK0vpR8+/w
/vyOxHAKGnur2CNNF2SG3fY1NgdlfXz5SgNDc646tN8C+AuxzltiUv9++fsyrKM64iaMt48d9ZKA
qDC5+ZIs98TUErHelJAtPp1NMf3w6/Sbj0cIMbHFTcDUPaoJiEd/EaJ5Cxp/NCvOrukceWfiEQIh
6Y2A4RM6FeIyf2fbNa8faGwffvTHxAibvu6UHgH+QkTxFmzxTv25O8i7xdsycAMA4K0AjnADAIBE
QEgCAIBEQEgCAIBEQEgCAIBEQEgCAIBEQEgCAIBEQEgCAIBEQEgCAIBEQEgCAIBEvO0hiXHw43Lx
KW5c+C+pUbbkdr+xMz/1L/7H1evVLhkHT0n/8U/fUbnG6/lHueKBf/Z8X8DaVS3fXuv9YdBT+Beq
8oVJOzqYYXM20Ez9qwtbvuV/44bSOHkF+XTkwaAhdAiZ126anUCWVpC/OGvULmNSheIaUeLEPUWH
ccFuMz/Dss3TZqdjV6civM3W+6OgJwlKCjhMo0ZjeRN/OruBZupfXdjy3fuzW2xxsPXLQeQvz1q1
S5T+fjzinB3sGR4MnAOlqavWIL87b4v13mL+6ri/gMwAAA/CSURBVMKWO/yz24jqj2gc/yPJhWLe
4T2+g7V0A1+1D/sPk9xEYy+kuWjilOSkJ9PRledjfe2dHVsRJgykii+VCTLej6d4luZNk+r+XqUt
++Z1yeHwIX3YxHcXP72LiTv/qxJTllYP+0/82o0K5hoIWSexhJ9+2HflzPjYr/0/3xkPiQsqHybk
FGb6xCOntF/LOwdNqwsfuWooS3j6TA1ukz00QiVxXP9rz893pt1htcse6qXO5pP7Xy+Qi9CtHAoY
MEKTRZTJRNPye9+o9SKYC9mUzX0MN7UwNzN5LzJ/q/ri16+dEB9ZuxQfB5VeKhdy3/c1xJT+Vvvt
O/5zQjbxz5j3uMLKsgJRGt6+rpdP5nQGlaJbj+RIe+uyV51FuaA8f7HNJVxfyNqr1lNXGxI05ypu
B065QjkXOq+IXYq/Bc//QhPSxeXiEi7HJ5s6bxhXKbr0zCq/ZmoQ39mEj9LCwpZbM1dk2cs/g530
kiKrP1KPlUvbixOtfkm/A4KSHMnNhJigdBcSTWPPlxqb9aEYG+1o6jS42CVV1WcbKqwVLXc2FybE
Uxtvns/2TBGpM1hcBi874wjr3wz6r+SJ0tocikHRNrLgIQYdCxjCWl2X3ahgrgGNy62Vyvlerern
5qlFuwthJh2KRUMqI+jhE+JYraLqjN7O4FXiFb+Meuqvj2xaNUIl8R8tAupvWk2b3rxC43B5nIwk
6uDq05dccz+2tpjLKsLamQhCSRLVnM7avMmQyDKZljdpvcjm2myouRUf+4Ri+LnpjMxKi/e8NlyK
ol36Hl9ysyWHHmqIHFHz1XikOqAbGMU/6Wn58sufckzqvq6BGZ8IVer7hAbJvEEp66e2FLMnejqV
U24Ec5tNbiThtUI+/3/8qHVGE7KkV5tPJixoNb23jMuUA+n8tA9SGZqRzTVTd/lK/gnsRIA7kvoj
msST5CSvqFvO+QX/EI16quH7xoKzfF2tatF/TSSNvUDmzsmO9l7f4eqLiq4h/vWiPC5r0GKNLkzo
S8326K9/1hQQrhkc+sWf38r0vB3D6JZZnS54dPGaedldqGCue3VQVkZK/Mp451ftIfEc/ZoHPlU1
ykeJr5NlVCbfx7maL8nl6LrmPFGrFsstquTG492Tcz+Z/eW/8xOyvh6Ye2Z8kilao51Jz/xAsoUm
Q5AoMpmLE2/OepHNFZ2t+Bhi08jk/o7A8mv3R9Eu5eSVCZlPh6rqb/v0uDWDajPeyz5bnK7x6z4i
Ef2TnnSIgywMdt0One094v+fy0yczVYQZ50yanTuNSZcXUiUFbXS1IxicV7CgrLpYuA8dZXmx0DS
BpqpzG2aa5NX8g9n2ytuUdQfmWm8DLrrkX42NK6xTutnnPFHeSEBhogae348lsmZoIqJx2F95kLZ
RBd6E2FCZspxPHVGPWbd7mTuLlQw14MtTpiWYnnilgbxx1wW/bV03BRmR6jwDx7Z0OTMQ77CR6ka
NVWQxUbM9w0LuzkKPkqTIVFlMjdhN9bbzFyR2JKPjetnIghPRNUuPchPQe3TY6F7McuYzoKx07I5
QXXSSP7ptMyakcSS2jrpR7yjjC0trkUp5HpoLH5mIsWmv7/9g0l3/0r+8Wy7lxRZ/ZHQyaMg7hWH
N6wP6BMaXKWPFkljz99dx1Ox1dn6JCdjKJsIE+Kpcfhz7S7vtpeXdqGCuR5CIuFLxHam8qOiZlFR
w/PHao2m7x7u+n4Pxi22qmqY24phCBqPolGrFuPXelxyunb1yYoi2BlVJnMzdmO9TcwViS35GCGO
FoFNtEuRdUleQnkwIZ4ZcNBI/onYp3+pqndfKC8tOd9Yct41r9f13Rsa1EXRv4hWyPVsZOetsftX
8k9g2yEpsvojoZPnQdYI/qFoHN6c+C27kxSOLkzopTt8z6WFn7tVdqGCuQGuxZGu1pEuvOOTJcwV
iT+qvpaElcp0dn+2DDRsMZTKRolYg2FRq+b2Mn1aj/RVWo87IIpgZ1SZzM3YpfUimCuqGspWfSyS
v0XTLsXwDNH3VifhzcRAkbX6vZGwj482VYw2oXHHhILC3KIG6UHmRjPra54Y/ieGYWuvRH36w4FE
/HOLURj7Vtl5i7y5V/INsu2BWxT1R6L76qFliMKCf8nc46l07NnUgn13ITe6MKEdH+m8oqWKwury
qyBMT4n0duxCBTNaaU3GO129gyYsNik51D1mp/FC/X96yvGjCdj8OCF4H7VqfpVEdh43cetDmw1q
GbnJostk/jHW29Bckdilj0XTLnVYZ2zIXjwp1ExJWfwkdMUSGtdsAWz5oWr46/6xlxRWchIV9fVK
iHP+kaijObzXbHMjtER2cNCHJnA4jKAtXIu68QVPQpYo7fXx1CaaqW/ulXxzbH96O4r6o0lzSyOS
50pafIJ/CMMnt/Bk6JZmhxrL4WdGFya06G/1P775eUV7A1WhXvQw2FxeNsc2UNdutDsW8RkcLreg
UKjG+1N20+yaJQlsFyqY62CkSy+f4diMaj3hwcysnFNHUPvIbPibnyCU1i4pRvBVs8STp/MPO/S1
I74ZoqhVsxsGOgy8ltMN1+jKwSkvPSkdX3HzjNyQhaZyt2S+iE02EV0m881ZL4q50DhheXVlyqIC
X41+bb3MuUsfi+K9jlllj5bfKGqoXYjFmwllicpKD2OPb/X41EmjZR2TWlB3ORd5pNUbLEseWqKo
WLDXMzthITomHof5GSLKOCEsRMwr+Irb9Jx1gxy8M1r9fEFRZXmOvUtrTciWnC4V0EPdKPdEv/I+
t1Hc0IB0DxtcMfgqIT8N1cmv/2jaQDP19zTXn8FONgFEVH8kdPKaqp5KLhRXyP2CfzrFueAmiN0R
XZjQ++gn2WcOibRc0iLCvcBltVknjMtEi7rmcM9mlhdVNgtigztrVufr3IUK5hqwpd8s7qNpfAm/
aK9/t8t3zYohI24WX8Njv6l+fpiU39Kyj7DYlLZR3hl836JWDVsclF30lFfUfFQvJ6QHX8zbzIM2
93b9KVKTbSKT+easF9lc+NCCmXLwcAqyseLvrn0ssnap16y6fs61eKm8QNri35ekba4P7kuKhnfF
NovHHT4eGvbQKM4Xv42rGtsH7vtGbc5pTWt7Yk1xkbSFRgnsS9ogC+d4b5OcKj0tvvk/JYjnhfpu
bx9NUhiqtM0oq5eZqyoq6xrF+DryqwWrSW/1zTC+rpn66Hc11x8PKJS8cQIb0u5eLO0imeolOWFk
XetszBhvKQ0tvQPvEqDjBpALelI2B5lU9k9CPHo3gZAEkAvn+O2iEgR4Z4GBGwAAJAKOcAMAgERA
SAIAgERASAIAgERASAIAgERASAIAgERASAIAgERASAIAgERASAIAgERASAIAgES8oyFpvS4jAADk
AHpJAACQCAhJAACQiJ3puH1YeUJwLJOTvIfmcb6Yn9Yp2nsDB5L5FfhcwwrLwRL+IZ8M3uO+rhtt
AWGvgNzgLZWbK+Rl7KchzgXtUKese9J3+mJQjLDfLTrBS91PW1G3lLbqnUkbixfS0/72/fVS5G7T
Z11BSR+Eeqzqys0Cd0d1k8LCyi0rKsw8lJGSGFAQvKf8emiOtOd7AgCA7KiXFENPSH6PtvxQpWy+
pugzLFIyi1qkpccYoQvQ2CNFlSnWjqbKf/+Ppg5LorhB2sCNC2ew5/jZgsSJri///eMvalVLGWVS
+elVczp7jlcWs/DUv/3HF1U9kysJhHhhSdKy7u63zTeGdRinpFkqFbJQ4lxh44gJSeYLUmnBexmc
PG4iYtLqTF7iLPekeMyiV7Rfb+7RPMIST55v9N8IAABp2UEvyWtWdZargj8NDTP553ul/MKUgYeG
4JGgntkOuWKQOOhzUdl6ndPZnFvGU46PBg9VdGm7rvn7Tc+6blASrrTkFPDvXQtI/SEuQ3e4V8Wv
jSJeuKBTz0rKs/PSfvY/mpkm5L/vmrgxNo/f7JhTNMmCpdTc6RmSXL0iyc1ia0bhbEcAIC07Gbih
DE5h2Scl/PTk/bTgAckudsIqzSJLWG4Qc5h100snM7MzGKNmf9DxEL8JXIktTujNK4KD/BRqICQ5
zerxYGpAvHB4nXihuCArI6n34bR33qCdOf0FX3SQaTDa0bijonS2c+6WISDTzuHnVBbnHEtJ3Bvq
gz1PZtMQM4kPHgaAd5wdCHCz8mqlzVy3VjOq618wO9yeBEHNaR6ChmRhsBXXahk8r93lRmhUNHSB
i5CBDCU7fVJTsWhQqgxbdoY0fDYRL/RiNuPgtKuF0MAx6pBDJzP3vRxX6nyKPczM0mvSIqZJqxlS
zT9dtGJUbvEZMSMGBm4AQGa2HZLQhPTCzHir6lqdfNI/qczk89aqSaCxtH30sFxmDJNGRbAFn3ie
LyDQ8EAT1kqk+wU5sY2UvzYRLyQ6WYYR48vm7JNpLDMqPLZnSaee9E1gUzki3mHscXPr9Tv+HhbK
ZhdDOAIAsrOD6W2fDDEW7LfgwyVBOnvdJUnp3KAqPD7K46fFr5jGJkLDJQrxm0B4QFkZPE7sqzmd
aSNpmi2IF9qntQ9fxR/L5Rfmpsc+H7s/vuyPVQihlezFQoEvJTsvBUISAJCd7avd2sw6C5bML8pN
oaIMdm55nTR33/qLKBxJbcUpYZaQz69sqD7JWBjx6/MFoHFPn28o4An5vI+rzl8SUCdUQzrbhg/z
iRc6E0uCueHZEuKF/WHxQsw2ed/wIpb36dksmnVcG9Q+9JqNc3Y0/dSJrPfQGE7mh9IGcQYlUp2o
woab0//8+kJmVElSAADePDtRux2U32BXiWv+x0/N+MzO0wfKG0P8cuHqK1amhhWW9Mrm5lj8gueP
+1pvtBqWw+mvHihVXn55YwmdkFHU9shk3XORxAi3IF7ofqQ2WnNz2Ai+ADcXUtqxG5SNXTE1xY3/
IsZrSxMjyjZbUWUSAgAAmfm9FUr8WyUditL6Ddfa/Zsh52orQkv+AAAAYeAPSgAAIBEQkgAAIBEg
LQkAAImAXhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIA
ACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQC
QhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIA
ACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQC
QhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIA
ACQCQhIAACQCQhIAACQCQhIAACTi/wMAAP//1hdvfgAAAAZJREFUAwC8xGfGL9s+NQAAAABJRU5E
rkJggg==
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
