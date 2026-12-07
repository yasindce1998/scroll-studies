# Where the Shade Ends — Website rebuild prompt

**Scroll / Studies · Vol. 12.02 · Data Journalism**

Rebuild this finished editorial site in an empty directory. Two monitored New York City blocks show different tree cover and different average temperatures.

## Scroll direction

Desktop: a pinned four-plate scene begins at the top of the scroll rail. Each quarter introduces a new plate; the final portion of each interval crossfades to its successor. Scrolling upward reverses the sequence. At widths below 960 px, heights below 680 px, or with reduced motion, the same illustrated steps open in normal document flow. The interactive activity works in both layouts.

1. **Choose two blocks** — NYC Health compared monitored sites in Brownsville, Brooklyn, and Edenwald in the Bronx.
2. **Reveal canopy** — The Brownsville site was classified as low canopy and the Edenwald site as high canopy. The drawings use symbols rather than measured tree positions.
3. **Read the air** — The source reports an 82°F average at the Brownsville site and 79.8°F at the Edenwald site.
4. **Read both together** — The two sites differ by about 2.2°F. Vegetation, buildings, and other factors differ too, so this comparison alone does not estimate how much cooling trees caused.

## Interactive activity: Toggle the layers

Show canopy, measured air temperature, or both for the same monitored blocks. The controls expose Tree canopy, Air temperature, Both layers. Keep the accompanying text readout in sync with the illustration.

## Rebuild and verify

1. Use `python3 tools/rebuild.py stories/data-journalism/where-the-shade-ends/website-prompt.md ./rebuilds/where-the-shade-ends` from the collection root, or create the files from the fenced blocks below. Copy the text exactly; decode `base64` blocks into raw bytes. Every block carries a SHA-256. No runtime asset download is required.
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
SHA-256: `c36bf77eac2cf39e99a8a5042487769936eea19352aa567d10cc3df73ee555c0`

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
  --paper: #eee6d5;
  --ink: #342d35;
  --accent: #82503e;
  --wash: #ded6b8;
  --mat: #342d35;
  --light: #fff0ce;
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
SHA-256: `ee88ab8ff2ca338470ed061ce73af0dba1ffab02372422facf8b5f4817a1b118`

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
  "title": "Where the Shade Ends",
  "deck": "Two monitored New York City blocks show different tree cover and different average temperatures.",
  "layout": "feature",
  "visual": "Layer the land use and the heat",
  "cover": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#342d35\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"1\"><rect x=\"41\" y=\"88\" width=\"303\" height=\"220\" rx=\"0\" fill=\"#b26e51\" stroke=\"#f1d6ac\" stroke-width=\"1\"/><rect x=\"173\" y=\"89\" width=\"42\" height=\"218\" rx=\"0\" fill=\"#3e3945\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"59\" y=\"110\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"234\" y=\"110\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"59\" y=\"169\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"234\" y=\"169\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"59\" y=\"228\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"234\" y=\"228\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"135\" cy=\"123\" r=\"18\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><circle cx=\"250\" cy=\"123\" r=\"22\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><text x=\"192\" y=\"60\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">BROWNSVILLE</text><text x=\"192\" y=\"338\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">CANOPY: LOW</text><text x=\"192\" y=\"380\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"26\" text-anchor=\"middle\">82 °F</text></g><g transform=\"\" opacity=\"1\"><rect x=\"376\" y=\"88\" width=\"303\" height=\"220\" rx=\"0\" fill=\"#936d50\" stroke=\"#f1d6ac\" stroke-width=\"1\"/><rect x=\"508\" y=\"89\" width=\"42\" height=\"218\" rx=\"0\" fill=\"#3e3945\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"394\" y=\"110\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"569\" y=\"110\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"394\" y=\"169\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"569\" y=\"169\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"394\" y=\"228\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"569\" y=\"228\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"470\" cy=\"123\" r=\"18\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><circle cx=\"585\" cy=\"123\" r=\"22\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><circle cx=\"470\" cy=\"169\" r=\"26\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><circle cx=\"585\" cy=\"169\" r=\"18\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><circle cx=\"470\" cy=\"215\" r=\"22\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><circle cx=\"585\" cy=\"215\" r=\"26\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><circle cx=\"470\" cy=\"261\" r=\"18\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><circle cx=\"585\" cy=\"261\" r=\"22\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><text x=\"527\" y=\"60\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">EDENWALD</text><text x=\"527\" y=\"338\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">CANOPY: HIGH</text><text x=\"527\" y=\"380\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"26\" text-anchor=\"middle\">79.8 °F</text></g><text x=\"360\" y=\"420\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"14\" text-anchor=\"middle\">SCHEMATIC BLOCKS / OBSERVED AIR TEMPERATURE</text></g>",
  "frames": [
    {
      "title": "Choose two blocks",
      "note": "NYC Health compared monitored sites in Brownsville, Brooklyn, and Edenwald in the Bronx.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#342d35\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"1\"><rect x=\"41\" y=\"88\" width=\"303\" height=\"220\" rx=\"0\" fill=\"#645b56\" stroke=\"#f1d6ac\" stroke-width=\"1\"/><rect x=\"173\" y=\"89\" width=\"42\" height=\"218\" rx=\"0\" fill=\"#3e3945\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"59\" y=\"110\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"234\" y=\"110\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"59\" y=\"169\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"234\" y=\"169\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"59\" y=\"228\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"234\" y=\"228\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><text x=\"192\" y=\"60\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">BROWNSVILLE</text></g><g transform=\"\" opacity=\"1\"><rect x=\"376\" y=\"88\" width=\"303\" height=\"220\" rx=\"0\" fill=\"#645b56\" stroke=\"#f1d6ac\" stroke-width=\"1\"/><rect x=\"508\" y=\"89\" width=\"42\" height=\"218\" rx=\"0\" fill=\"#3e3945\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"394\" y=\"110\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"569\" y=\"110\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"394\" y=\"169\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"569\" y=\"169\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"394\" y=\"228\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"569\" y=\"228\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><text x=\"527\" y=\"60\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">EDENWALD</text></g><text x=\"360\" y=\"420\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"14\" text-anchor=\"middle\">SCHEMATIC BLOCKS / NOT MEASURED TREE POSITIONS</text></g>"
    },
    {
      "title": "Reveal canopy",
      "note": "The Brownsville site was classified as low canopy and the Edenwald site as high canopy. The drawings use symbols rather than measured tree positions.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#342d35\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"1\"><rect x=\"41\" y=\"88\" width=\"303\" height=\"220\" rx=\"0\" fill=\"#645b56\" stroke=\"#f1d6ac\" stroke-width=\"1\"/><rect x=\"173\" y=\"89\" width=\"42\" height=\"218\" rx=\"0\" fill=\"#3e3945\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"59\" y=\"110\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"234\" y=\"110\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"59\" y=\"169\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"234\" y=\"169\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"59\" y=\"228\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"234\" y=\"228\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"135\" cy=\"123\" r=\"18\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><circle cx=\"250\" cy=\"123\" r=\"22\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><text x=\"192\" y=\"60\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">BROWNSVILLE</text><text x=\"192\" y=\"338\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">CANOPY: LOW</text></g><g transform=\"\" opacity=\"1\"><rect x=\"376\" y=\"88\" width=\"303\" height=\"220\" rx=\"0\" fill=\"#645b56\" stroke=\"#f1d6ac\" stroke-width=\"1\"/><rect x=\"508\" y=\"89\" width=\"42\" height=\"218\" rx=\"0\" fill=\"#3e3945\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"394\" y=\"110\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"569\" y=\"110\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"394\" y=\"169\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"569\" y=\"169\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"394\" y=\"228\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"569\" y=\"228\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"470\" cy=\"123\" r=\"18\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><circle cx=\"585\" cy=\"123\" r=\"22\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><circle cx=\"470\" cy=\"169\" r=\"26\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><circle cx=\"585\" cy=\"169\" r=\"18\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><circle cx=\"470\" cy=\"215\" r=\"22\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><circle cx=\"585\" cy=\"215\" r=\"26\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><circle cx=\"470\" cy=\"261\" r=\"18\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><circle cx=\"585\" cy=\"261\" r=\"22\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><text x=\"527\" y=\"60\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">EDENWALD</text><text x=\"527\" y=\"338\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">CANOPY: HIGH</text></g><text x=\"360\" y=\"420\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"14\" text-anchor=\"middle\">SCHEMATIC BLOCKS / NOT MEASURED TREE POSITIONS</text></g>"
    },
    {
      "title": "Read the air",
      "note": "The source reports an 82°F average at the Brownsville site and 79.8°F at the Edenwald site.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#342d35\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"1\"><rect x=\"41\" y=\"88\" width=\"303\" height=\"220\" rx=\"0\" fill=\"#b26e51\" stroke=\"#f1d6ac\" stroke-width=\"1\"/><rect x=\"173\" y=\"89\" width=\"42\" height=\"218\" rx=\"0\" fill=\"#3e3945\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"59\" y=\"110\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"234\" y=\"110\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"59\" y=\"169\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"234\" y=\"169\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"59\" y=\"228\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"234\" y=\"228\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><text x=\"192\" y=\"60\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">BROWNSVILLE</text><text x=\"192\" y=\"380\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"26\" text-anchor=\"middle\">82 °F</text></g><g transform=\"\" opacity=\"1\"><rect x=\"376\" y=\"88\" width=\"303\" height=\"220\" rx=\"0\" fill=\"#936d50\" stroke=\"#f1d6ac\" stroke-width=\"1\"/><rect x=\"508\" y=\"89\" width=\"42\" height=\"218\" rx=\"0\" fill=\"#3e3945\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"394\" y=\"110\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"569\" y=\"110\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"394\" y=\"169\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"569\" y=\"169\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"394\" y=\"228\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"569\" y=\"228\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><text x=\"527\" y=\"60\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">EDENWALD</text><text x=\"527\" y=\"380\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"26\" text-anchor=\"middle\">79.8 °F</text></g><text x=\"360\" y=\"420\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"14\" text-anchor=\"middle\">SCHEMATIC BLOCKS / OBSERVED AIR TEMPERATURE</text></g>"
    },
    {
      "title": "Read both together",
      "note": "The two sites differ by about 2.2°F. Vegetation, buildings, and other factors differ too, so this comparison alone does not estimate how much cooling trees caused.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#342d35\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"1\"><rect x=\"41\" y=\"88\" width=\"303\" height=\"220\" rx=\"0\" fill=\"#b26e51\" stroke=\"#f1d6ac\" stroke-width=\"1\"/><rect x=\"173\" y=\"89\" width=\"42\" height=\"218\" rx=\"0\" fill=\"#3e3945\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"59\" y=\"110\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"234\" y=\"110\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"59\" y=\"169\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"234\" y=\"169\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"59\" y=\"228\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"234\" y=\"228\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"135\" cy=\"123\" r=\"18\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><circle cx=\"250\" cy=\"123\" r=\"22\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><text x=\"192\" y=\"60\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">BROWNSVILLE</text><text x=\"192\" y=\"338\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">CANOPY: LOW</text><text x=\"192\" y=\"380\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"26\" text-anchor=\"middle\">82 °F</text></g><g transform=\"\" opacity=\"1\"><rect x=\"376\" y=\"88\" width=\"303\" height=\"220\" rx=\"0\" fill=\"#936d50\" stroke=\"#f1d6ac\" stroke-width=\"1\"/><rect x=\"508\" y=\"89\" width=\"42\" height=\"218\" rx=\"0\" fill=\"#3e3945\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"394\" y=\"110\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"569\" y=\"110\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"394\" y=\"169\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"569\" y=\"169\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"394\" y=\"228\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"569\" y=\"228\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"470\" cy=\"123\" r=\"18\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><circle cx=\"585\" cy=\"123\" r=\"22\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><circle cx=\"470\" cy=\"169\" r=\"26\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><circle cx=\"585\" cy=\"169\" r=\"18\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><circle cx=\"470\" cy=\"215\" r=\"22\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><circle cx=\"585\" cy=\"215\" r=\"26\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><circle cx=\"470\" cy=\"261\" r=\"18\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><circle cx=\"585\" cy=\"261\" r=\"22\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><text x=\"527\" y=\"60\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">EDENWALD</text><text x=\"527\" y=\"338\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">CANOPY: HIGH</text><text x=\"527\" y=\"380\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"26\" text-anchor=\"middle\">79.8 °F</text></g><text x=\"360\" y=\"420\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"14\" text-anchor=\"middle\">SCHEMATIC BLOCKS / OBSERVED AIR TEMPERATURE</text></g>"
    }
  ],
  "demoTitle": "Toggle the layers",
  "demoIntro": "Show canopy, measured air temperature, or both for the same monitored blocks.",
  "control": "Visible layer",
  "options": [
    {
      "title": "Tree canopy",
      "note": "Brownsville: low. Edenwald: high. The city also classified grass and shrubs as low and high, respectively.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#342d35\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"1\"><rect x=\"41\" y=\"88\" width=\"303\" height=\"220\" rx=\"0\" fill=\"#645b56\" stroke=\"#f1d6ac\" stroke-width=\"1\"/><rect x=\"173\" y=\"89\" width=\"42\" height=\"218\" rx=\"0\" fill=\"#3e3945\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"59\" y=\"110\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"234\" y=\"110\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"59\" y=\"169\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"234\" y=\"169\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"59\" y=\"228\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"234\" y=\"228\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"135\" cy=\"123\" r=\"18\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><circle cx=\"250\" cy=\"123\" r=\"22\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><text x=\"192\" y=\"60\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">BROWNSVILLE</text><text x=\"192\" y=\"338\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">CANOPY: LOW</text></g><g transform=\"\" opacity=\"1\"><rect x=\"376\" y=\"88\" width=\"303\" height=\"220\" rx=\"0\" fill=\"#645b56\" stroke=\"#f1d6ac\" stroke-width=\"1\"/><rect x=\"508\" y=\"89\" width=\"42\" height=\"218\" rx=\"0\" fill=\"#3e3945\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"394\" y=\"110\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"569\" y=\"110\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"394\" y=\"169\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"569\" y=\"169\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"394\" y=\"228\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"569\" y=\"228\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"470\" cy=\"123\" r=\"18\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><circle cx=\"585\" cy=\"123\" r=\"22\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><circle cx=\"470\" cy=\"169\" r=\"26\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><circle cx=\"585\" cy=\"169\" r=\"18\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><circle cx=\"470\" cy=\"215\" r=\"22\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><circle cx=\"585\" cy=\"215\" r=\"26\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><circle cx=\"470\" cy=\"261\" r=\"18\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><circle cx=\"585\" cy=\"261\" r=\"22\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><text x=\"527\" y=\"60\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">EDENWALD</text><text x=\"527\" y=\"338\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">CANOPY: HIGH</text></g><text x=\"360\" y=\"420\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"14\" text-anchor=\"middle\">SCHEMATIC BLOCKS / NOT MEASURED TREE POSITIONS</text></g>"
    },
    {
      "title": "Air temperature",
      "note": "Brownsville: 82°F. Edenwald: 79.8°F.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#342d35\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"1\"><rect x=\"41\" y=\"88\" width=\"303\" height=\"220\" rx=\"0\" fill=\"#b26e51\" stroke=\"#f1d6ac\" stroke-width=\"1\"/><rect x=\"173\" y=\"89\" width=\"42\" height=\"218\" rx=\"0\" fill=\"#3e3945\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"59\" y=\"110\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"234\" y=\"110\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"59\" y=\"169\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"234\" y=\"169\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"59\" y=\"228\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"234\" y=\"228\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><text x=\"192\" y=\"60\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">BROWNSVILLE</text><text x=\"192\" y=\"380\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"26\" text-anchor=\"middle\">82 °F</text></g><g transform=\"\" opacity=\"1\"><rect x=\"376\" y=\"88\" width=\"303\" height=\"220\" rx=\"0\" fill=\"#936d50\" stroke=\"#f1d6ac\" stroke-width=\"1\"/><rect x=\"508\" y=\"89\" width=\"42\" height=\"218\" rx=\"0\" fill=\"#3e3945\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"394\" y=\"110\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"569\" y=\"110\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"394\" y=\"169\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"569\" y=\"169\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"394\" y=\"228\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"569\" y=\"228\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><text x=\"527\" y=\"60\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">EDENWALD</text><text x=\"527\" y=\"380\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"26\" text-anchor=\"middle\">79.8 °F</text></g><text x=\"360\" y=\"420\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"14\" text-anchor=\"middle\">SCHEMATIC BLOCKS / OBSERVED AIR TEMPERATURE</text></g>"
    },
    {
      "title": "Both layers",
      "note": "The higher-canopy site was about 2.2°F cooler in the reported averages.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#342d35\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"1\"><rect x=\"41\" y=\"88\" width=\"303\" height=\"220\" rx=\"0\" fill=\"#b26e51\" stroke=\"#f1d6ac\" stroke-width=\"1\"/><rect x=\"173\" y=\"89\" width=\"42\" height=\"218\" rx=\"0\" fill=\"#3e3945\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"59\" y=\"110\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"234\" y=\"110\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"59\" y=\"169\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"234\" y=\"169\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"59\" y=\"228\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"234\" y=\"228\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"135\" cy=\"123\" r=\"18\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><circle cx=\"250\" cy=\"123\" r=\"22\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><text x=\"192\" y=\"60\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">BROWNSVILLE</text><text x=\"192\" y=\"338\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">CANOPY: LOW</text><text x=\"192\" y=\"380\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"26\" text-anchor=\"middle\">82 °F</text></g><g transform=\"\" opacity=\"1\"><rect x=\"376\" y=\"88\" width=\"303\" height=\"220\" rx=\"0\" fill=\"#936d50\" stroke=\"#f1d6ac\" stroke-width=\"1\"/><rect x=\"508\" y=\"89\" width=\"42\" height=\"218\" rx=\"0\" fill=\"#3e3945\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"394\" y=\"110\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"569\" y=\"110\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"394\" y=\"169\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"569\" y=\"169\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"394\" y=\"228\" width=\"96\" height=\"39\" rx=\"0\" fill=\"#c09e79\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"569\" y=\"228\" width=\"88\" height=\"39\" rx=\"0\" fill=\"#b88c72\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"470\" cy=\"123\" r=\"18\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><circle cx=\"585\" cy=\"123\" r=\"22\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><circle cx=\"470\" cy=\"169\" r=\"26\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><circle cx=\"585\" cy=\"169\" r=\"18\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><circle cx=\"470\" cy=\"215\" r=\"22\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><circle cx=\"585\" cy=\"215\" r=\"26\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><circle cx=\"470\" cy=\"261\" r=\"18\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><circle cx=\"585\" cy=\"261\" r=\"22\" fill=\"#70915e\" stroke=\"#e8d996\" stroke-width=\"1\"/><text x=\"527\" y=\"60\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">EDENWALD</text><text x=\"527\" y=\"338\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">CANOPY: HIGH</text><text x=\"527\" y=\"380\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"26\" text-anchor=\"middle\">79.8 °F</text></g><text x=\"360\" y=\"420\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"14\" text-anchor=\"middle\">SCHEMATIC BLOCKS / OBSERVED AIR TEMPERATURE</text></g>"
    }
  ],
  "sources": [
    [
      "NYC Health: The urban heat island effect in NYC (2021)",
      "https://a816-dohbesp.nyc.gov/IndicatorPublic/data-stories/urban-heat-island/"
    ]
  ],
  "method": "Uses the two block averages and qualitative land-use categories reported by NYC Health. These are site readings, not neighborhood-wide temperatures or satellite surface temperatures.",
  "audio": null,
  "table": {
    "caption": "Two monitored sites in the NYC Health example",
    "headings": [
      "Block",
      "Canopy",
      "Average air"
    ],
    "rows": [
      [
        "Brownsville",
        "Low",
        "82°F"
      ],
      [
        "Edenwald",
        "High",
        "79.8°F"
      ]
    ]
  },
  "lab": null,
  "category": "Data Journalism",
  "volume": "12",
  "issue": "02"
};
```

## File: `tests/behavior.json`
SHA-256: `5d6a218bc4f228172b56b9649bf065391195fcb220035c319e69724fbed435ec`

```json
{
  "frames": [
    "Choose two blocks",
    "Reveal canopy",
    "Read the air",
    "Read both together"
  ],
  "options": [
    "Tree canopy",
    "Air temperature",
    "Both layers"
  ]
}
```

## File: `index.html`
SHA-256: `21112ea96af10e282cc07e91b5a47fdd9b7a06e0144ff8391a102c0816397624`

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#eee6d5" />
  <meta name="description" content="Two monitored New York City blocks show different tree cover and different average temperatures." />
  <title>Where the Shade Ends — Scroll / Studies</title>
</head>
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>
</html>
```

## File: `package.json`
SHA-256: `a0aeea7a8a6bad389699aa5d0893e895a8a138e3b989b816e2ff1bc8a53a4e03`

```json
{
  "name": "scroll-studies-where-the-shade-ends",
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
SHA-256: `f3a27fce3052a313f9a3a7ca3a9e4c52d7637a61b0d2debf6dccec0fe51d4300`

```json
{
  "name": "scroll-studies-where-the-shade-ends",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "scroll-studies-where-the-shade-ends",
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
SHA-256: `3c5c5a71b8aa68bf19fd2e17d08fccfe0638d28865eb9c04cf4d0b7de288de76`

```base64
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
OAAAAAAAAADA5SHgAAAAAAAAAACXh4ADAAAAAAAAAFweAg4AAAAAAAAAcHlTTHWXCQAAAAAAAACA
K0MNDgAAAAAAAABweQg4AAAAAAAAAMDlIeAAAAAAAAAAAJeHgAMAAAAAAAAAXB4CDgAAAAAAAABw
eQg4AAAAAAAAAMDlIeAAAAAAAAAAAJeHgAMAAAAAAAAAXB4CDgAAAAAAAABweQg4AAAAAAAAAMDl
IeAAAAAAAAAAAJeHgAMAAAAAAAAAXB4CDgAAAAAAAABweQg4AAAAAAAAAMDlIeAAAAAAAAAAAJeH
gAMAAAAAAAAAXB4CDgAAAAAAAABweQg4AAAAAAAAAMDlIeAAAAAAAAAAAJeHgAMAAAAAAAAAXB4C
DgAAAAAAAABweQg4AAAAAAAAAMDlIeAAAAAAAAAAAJeHgAMAAAAAAAAAXB4CDgAAAAAAAABweQg4
AAAAAAAAAMDlIeAAAAAAAAAAAJeHgAMAAAAAAAAAXB4CDgAAAAAAAABweQg4AAAAAAAAAMDlIeAA
AAAAAAAAAJeHgAMAAAAAAAAAXB4CDgAAAAAAAABweQg4AAAAAAAAAMDlIeAAAAAAAAAAAJeHgAMA
AAAAAAAAXB4CDgAAAAAAAABweQg4AAAAAAAAAMDlIeAAAAAAAAAAAJeHgAMAAAAAAAAAXB4CDgAA
AAAAAABweQg4AAAAAAAAAMDlIeAAAAAAAAAAAJeHgAMAAAAAAAAAXB4CDgAAAAAAAABweQg4AAAA
AAAAAMDlIeAAAAAAAAAAAJeHgAMAAAAAAAAAXB4CDgAAAAAAAABweQg4AAAAAAAAAMDlIeAAAAAA
AAAAAJeHgAMAAAAAAAAAXB4CDgAAAAAAAABweQg4AAAAAAAAAMDlIeAAAAAAAAAAAJeHgAMAAAAA
AAAAXB4CDgAAAAAAAABweQg4AAAAAAAAAMDlIeAAAAAAAAAAAJeHgAMAAAAAAAAAXB4CDgAAAAAA
AABweQg4AAAAAAAAAMDlIeAAAAAAAAAAAJeHgAMAAAAAAAAAXB4CDgAAAAAAAABweQg4AAAAAAAA
AMDlIeAAAAAAAAAAAJeHgAMAAAAAAAAAXB4CDgAAAAAAAABweQg4AAAAAAAAAMDlIeAAAAAAAAAA
AJc3lbiUi5dKCQAAAAAAAACMvajZ4cR1TDHVXSYAAAAAAAAAAK4MTVQAAAAAAAAAwOUh4AAAAAAA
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
```

## File: `reference/1440x900-scene.png`
SHA-256: `6b87fc75fcf051fe0ab626b4f17085a44c4479312d4297f51698bd7fab885933`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdC0BUdaLH8b8FM4Iz
Sowkgw/QZGgBV8RXeFdxQ0kL19R8ZZvZ9rAytpRK7WUvtU3dIitLy2wzTVddC7NESrScTEFcgV0H
VmfUGAyHwBnBOZDeMwOiIDL49uD3c+duw8x/zjlz5sxx/r/zf3j16NJTAAAAAAAAKNl1AgAAAAAA
QOEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8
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
AIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDi
EXAAACAAAACgdAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+A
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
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
9C1ZSdPfEwAAAACAC0MLDgAAAAAAoHjKbsFx//jbH3lgqDgvx8qdZcec5eXOo0ePlZQeLfzFZrXa
DhYc/mn7f4p/PSIAAAAAAIByXLtdVJr7qOWbuKGep3b9O3/rtux/ffkDScc1JWFwn9DObRsoUFnx
29sLVgsAAAAAwNWHMTjq0fX3neXb3aMGfPTJV8tWfnvixAmBa0DfPl1u7R/dQAHnMYmAAwAAAACu
TozBcVatWmmefHzUxx9MbXPjDQIAAAAAAFzFCDg8CL85ZOH8p0KCAwUAAAAAALhaEXB4ptfr/vbq
xGbNmgkAAAAAAHBVIuBolI4h+j+PHSgAAAAAAMBViYCjscbcFScAAAAAAMBViYCjsQIC/Lp3CxMA
AAAAAODqc01ME9t/0BNHj5af/kjboNb+N7Rsc6P/mJG3du1yUyOXc2tst4ydewQAAAAAALjKXBMB
x5l+Ljgs33bn7N343Y4/3fF/z0+9tzGvCr85WAAAAAAAgKvPNRpwnO6LdT906qgfN9rzGKL+/i3F
BegYor+l5++ifh/arm2Ar6/a17e5b3N1cx/10aPlZWXOo2Xlv/5qz9r9v23b/3Ph7URaaJrfFBLU
rt2N7fSt5c3Wanw1Gp8WLXy0Gh9NC/lOc/l+ebmzrPyY63/LnEWHS0z5B015B3dl5xcVlYiLpFPH
oDtuuyU6KvSGG1q21Ppqtb6HDhUXWA9bC4tz/mtO/XaH/JYF6iN/QL17/q5zx6A2gf4d2t7olCpK
Shy2X4/Ix8bm7/8tLh6drmVMr8huUZ1v6thWPjZ8fdTyrYXGx3lMcpSVHz16zG4v+88ey/bMPd9u
yhQAAAAAcLUi4HB5c/4/B8f39r/BQ36hO6+AQx+ou3tUXP++UYGBunoLtHAlDj4Bwi8kWN8tyjDh
z4Md9rIN3+5Y8OEX51T/Dwtt379ft7DQdp07tdPrdR7L+/io5VvVfUNo+/+L6VJ1/z97zOu+3pby
9dajjmPifP0uLDjpiTG/j+xU5/E2bfzlWzchbh90y1NPjMnMylu+Mu27zTvFZTd25K2TE0ef00vU
zVXbt7zfcBlbcemgoU+LC3DnkL5/7Nete7dQtVp15rN3jxogZ1LyHnv3g38d+uVXcb7kQ27ksNjb
BvTsfFO7egvIb1a+6fxbyfcjwjveNay/JFVs2567YNGXpvwDAgAAAACuMgQc1fL/V9Crh4f8ot4K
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
jOoe+Nkn+352+cPisvbEp32nbq8RUjqfO3shii9sXFQVFe5Ae2ZqnMWzjz2aaIrH5gk4iuPnpgKj
2qqpPgCXJjqZet9h/NzUtJqVHFgx3901kD81tPOTjnc3p5797pHsO/3XvNBxnUtZ2WyvjWvXr1hc
yLyRvqkm5URh/MLUiyqzOjZU19aUz2d8dKJ0VTeOi25UYuP509350+ne/D/ufnp557KpmUqjCoyf
z2aOpc9G3d39g2/99MXNWx7pfX3fpZbq2NCJwdFU66rG+r5oeXPNmeyJwVsOyGILp97YGhquIGKr
amxbmayOqjf+/P9tvPJp8+rKR0gpjQ4OpA8Plw5n0n1PfvBW54+eOpbd0f8fNHHpje7KGRVHQtfZ
8OjQ8cPHCqVjhw4P/GLXDzdtfSyT3Tu9qdsrseK8N/JdLU/4S2IWFQDgP5HRQq7c2K6tq5kaFGI0
n8lfiJItDzb/eaYzmFYq5DO9+W+0YeqbV7TGS191vf/3L73+4+k/r3584kx14/K2htud+KB0bjA7
XKxOpFob7uQcCtU18w7NUCoMF4pRXbzxchYQq2+M10ZjhfzUWxM3cWATffv2HsxFyQ2b/6bthpdm
9qWsRH3rmkeaoq+6Pz9+U69ClC4UchNR9cLG+OUjWRBvXlgdjeTy5+Zqmd6gxEqjX+dHyxFJQ+3N
Xp7x/MHdPV/FWjZtbKm/srXTmcELdc3LWpuWtdZeyPeevuW5cuqbWhLVUUWz7cQWtrY3Vo+e2Lnj
Yu398T+8/6fB0uLmlc210c0q9H76Yfpc4+rHOptuq9vRTbnuXXknt58/9uHHJ0rNqU2p6dp+eyVW
Kk31jYp9cyaX0tjo5LVncFfKE/5yCDgAgLsmFk+0NS2Y1ZCsire2xKtLhdzIWDT1ykNm/7HhKPnI
U6nWy82M2IJE0z1/5ukVFyRWtTQWR/q6jnYf7k9P/zl0ID04Fku23/5ksZODXT3Hx2JLN2965EoL
p2pqmtVb2nJtclnzovJj7XPztntLhYEvT5WqEytTiZn9VjWv6miuLuUyA5fe1Kj4wM4O7NnVPRzd
+8jWx9oWTX0wz6Wc19SUwB3J8f59NzVmx5SJwd4Tw9HCtlTTzKWJxZvWtjZEhdOZG0y+c1WJ1Ta0
tjXMbsPWJppa68uhz9AttK7Hsz37+y40rn4odbkAS+eyvfloUcvaznLqMZzJnrvFNvui+zZsXrG4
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
ACB4Ag4AAAAgeAIOAAAAIHgCDgAAACB4Ag4AAAAgeAIOAAAAIHgCDgAAACB4Ag4AAAAgeAIOAAAA
IHgCDgAAACB4Ag4AAAAgeAIOAAAAIHgCDgAAACB4Ag4AAAAgeAIOAAAAIHgCDgAAACB4Ag4AAAAg
eAIOAAAAIHgCDgAAACB4Ag4AAAAgeAIOAAAAIHgCDgAAACB4Ag4AAAAgeAIOAAAAIHgCDgAAACB4
Ag4AAAAgeAIOAAAAIHgCDgAAACB4Ag4AAAAgeAIOAAAAIHgCDgAAACB4Ag4AAAAgeAIOAAAAIHgC
DgAAACB4Ag4AAAAgeAIOAAAAIHgCDgAAACB4Ag4AAAAgeAIOAAAAIHgCDgAAACB4Ag4AAAAgeAIO
AAAAIHgCDgAAACB4Ag4AAAAgeAIOAAAAIHgCDgAAACB4Ag4AAAAgeAIOAAAAIHgCDgAAACB4Ag4A
AAAgeAIOAAAAIHgCDgAAACB4Ag4AAAAgeAIOAAAAIHgCDgAAACB4Ag4AAAAgeAIOAAAAIHgCDgAA
ACB4Ag4AAAAgeAIOAAAAIHgCDgAAACB4Ag4AAAAgeAIOAAAAIHgCDgAAACB4Ag4AAAAgeAIOAAAA
IHgCDgAAACB4Ag4AAAAgeAIOAAAAIHgCDgAAACB4Ag4AAAAgeAIOAAAAIHgCDgAAACB4Ag4AAAAg
eAIOAAAAIHgCDgAAACB4Ag4AAAAgeAIOAAAAIHgCDgAAACB4Ag4AAAAgeAIOAAAAIHgCDgAAACB4
Ag4AAAAgeAIOAAAAIHgCDgAAACB4Ag4AAAAgeAIOAAAAIHgCDgAAACB4Ag4AAAAgeAIOAAAAIHgC
DgAAACB4Ag4AAAAgeAIOAAAAIHgCDgAAACB4Ag4AAAAgeAIOAAAAIHgCDgAAACB4Ag4AAAAgeAIO
AAAAIHgCDgAAACB4Ag4AAAAgeAIOAAAAIHgCDgAAACB4Ag4AAAAgeAIOAAAAIHgCDgAAACB4Ag4A
AAAgeAIOAAAAIHgCDgAAACB4Ag4AAAAgeAIOAAAAIHgCDgAAACB4Ag4AAAAgeAIOAAAAIHgCDgAA
ACB4Ag4AAAAgeAIOAAAAIHgCDgAAACB4Ag4AAAAgeAIOAAAAIHgCDgAAACB4Ag4AAAAgeAIOAAAA
IHgCDgAAACB4Ag4AAAAgeAIOAAAAIHgCDgAAACB4/w4AAP//IWHy7wAAAAZJREFUAwAnhITQtIfA
LgAAAABJRU5ErkJggg==
```

## File: `reference/390x844-demo.png`
SHA-256: `abd9295e83aed43a7bf6a7381515b77ac2750ec121b4488fe40b0cb3c1955417`

```base64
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
ACWLnmP3l1d1AAAAAElFTkSuQmCC
```

## File: `reference/README.md`
SHA-256: `451542a1d30eb3e228502b581bbb7f0ac433bc59ee5b891b3838b8f7e7157d79`

```markdown
# Where the Shade Ends — screenshot references

Headless Chromium 159.0.8154.6 on Linux; device scale 1, en-US, light color scheme.

- `1440x900-hero.png`: desktop opening.
- `1440x900-scene.png`: desktop plate 03 at 62% progress.
- `390x844-demo.png`: mobile activity with its second comparison selected.
```
