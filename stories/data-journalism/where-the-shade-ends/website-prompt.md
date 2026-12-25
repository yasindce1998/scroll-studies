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
SHA-256: `7caec95a0ddb3f3d0b81c734965139a317a35001930629aa758de507a8ab2987`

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
SHA-256: `db0d93259a7affd79689872457157305e595b003e9dc46df6d8e112647fe5492`

```json
{
  "name": "scroll-studies-where-the-shade-ends",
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
SHA-256: `cdf628e14e3fb829fdec28cd993ee8af9bbb81cc6019eb8c22b8de7c58280f21`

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
SHA-256: `b69dde88a2dc6f8af0a6200f7cc2198a311c4fe034ff1dc53fd96053b8430b73`

```base64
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
sP04br34QXFD5fFLM55XMteK9bqKrkup7kr1uwWql59+Pms7PT2wpeSNvOoWcmdwfNnKG+3ocRWX
pl3svlB+FOV2tDS1k4gAMc/XERFKtX1SS6aFhU7jtwUEcElLUwNG4IA7BR9khk9YyvpfpfR+bEit
qCj/IDGfdNR9bhm0vca0pKU7+sxLiM84wGT1xHe+/eGHOjJSdXWfnzz516ef/jcyTNevd/zud++Q
8aQ9+/evv/pn8rw5ZPxVf1pLRkToLyAAMAkg4IDho7iegQbdg7QT942Ijw6ga/XVFprQlksX6ugf
P6qI9C8v7dn901FbcLYuNS0lIVSnvfkoh1Ds6mm6x3Va2t1C08SH07Na5CPPePdsxs2fLSVv/Fp7
s+267dKhIyVJmxLDiPPCr9/t2QL/5vbb6y5fDuJbPm8f0xbvfLb87o6OXuVnis+U34dtzdHQ0sEL
EPsFOKYF0NUFZ3mpKRGhAQ2hAVR7bV0LRuCAOwYfZEI6agvfOKDr/txxZy3KeE4+tFf68Hx82D3q
/ImKeHL/gYwYH/Z+w8lX/v216s7HG7SHfqNu6Fo9NW3BL5YmUgTg3rRv3x+ZG7lTfvTvP3z++QVk
MvnOdxRCv6mtbVfJSP3uv4/5CQX/+i8JQ3+J2/3lpk2//tRUT8ZTXe2VP/zxvf/OPZ76/eTvfz/Z
z28qGTdlZeVkRPz9EHAATAoIOGD4OtsjEM7Af6hzo5NmBnY0FOjZoQGJo0lf2fTjBTMTwrilth5X
Rztclwu1lWnPp6aE6utuPOomtKe5A9WjrTjFYVODDneva6W12p0HSrpqJo62y5V1vcc+JJbS06WW
xB/wLxWcbei34tNy9p0VZ8f+moaDLT/Hx4fD7kt3+dm6Xoe7g6klOpqYS75icVAkNY1YtKV6XoJq
ZmRoUACfyT6aEHDAnYMPMsNWd+FseXeeIqBS3M8N8YUdzo4Odo86f6Lrzr/xUpNY/r0Xnn+s51Lt
dZdKz3YPysF3JrQTgomgASar+++/P23Bdw8ePEFG4dVXf2draVu48HtDWbipybZnz4Fyg5HcEc1N
tt8fOvnHo+8lPfHtBWnffSQilIy1A7nH7faRNIR74IEH+L48AgCTAAIOGDa6va3BRmYFBLG95ftt
nu0flvBoEPEJ+nHukR/3eFg+Zxpf/2nPVzC1ggL9M+ueSIrMv/mgw2LvINN9A9h6V/eVT14Ae7HU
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
SUVORK5CYII=
```

## File: `reference/1440x900-scene.png`
SHA-256: `7d03e0dbab17b80a9c287d6bd7e9a8463431e0e6d0f9cae163be6389694eba68`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdC0BUZd7H8ceCGcEZ
IUaSwQvoyrALuCJqhm+KG0pamKV5yzaz7WJlbKmV2kW7qW3qtmRlaZltpmnqmpglUqKtZArCCuw6
kM6oMRgMATNCcyB9zwBeQGAQ8XLo+9nZGs48c86ZM3Ca85v/8zxufXv2EwAAAAAAAEp2jQAAAAAA
AFA4Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAU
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
eAQcAAAIAAAAKB0BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj
4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgA
AAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAA
AACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAA
KB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpH
wAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAA
AAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAA
AABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAA
UDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSP
gAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AA
AAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAA
AACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAA
oHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACge
AQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8AB
AAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAA
AAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAA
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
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
OAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4
AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOD9OwAAAP//e72o
fQAAAAZJREFUAwCwwok7YnGt/AAAAABJRU5ErkJggg==
```

## File: `reference/390x844-demo.png`
SHA-256: `8bc6b9563e0164582da2899fb6313369725ba0cf68c0d30708d85030e1f1ea5a`

```base64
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
sAAAAABJRU5ErkJggg==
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
