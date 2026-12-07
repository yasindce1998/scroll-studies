# From Pod to Bar — Website rebuild prompt

**Scroll / Studies · Vol. 03.03 · Food & Drink**

Rebuild this finished editorial site in an empty directory. The first chocolate decisions happen long before anyone pours a mold.

## Scroll direction

Desktop: a pinned four-plate scene begins at the top of the scroll rail. Each quarter introduces a new plate; the final portion of each interval crossfades to its successor. Scrolling upward reverses the sequence. At widths below 960 px, heights below 680 px, or with reduced motion, the same illustrated steps open in normal document flow. The interactive activity works in both layouts.

1. **Open the pod** — Fresh seeds arrive wrapped in pulp. Fermentation and drying change the character of the bean before roasting.
2. **Roast and winnow** — Crack the roasted beans and separate the shell. The nibs are the pieces used for grinding.
3. **Grind and refine** — Grinding releases cocoa butter. Further mixing and refining determine texture and flavor development.
4. **Temper and mold** — Controlled heating and cooling encourages stable cocoa-butter crystals, giving a well-tempered bar its shine and snap.

## Interactive activity: Inspect the material

Look at three stages before and after the material flows. The controls expose Nibs, Ground cacao, Set bar. Keep the accompanying text readout in sync with the illustration.

## Rebuild and verify

1. Use `python3 tools/rebuild.py stories/food-drink/from-pod-to-bar/website-prompt.md ./rebuilds/from-pod-to-bar` from the collection root, or create the files from the fenced blocks below. Copy the text exactly; decode `base64` blocks into raw bytes. Every block carries a SHA-256. No runtime asset download is required.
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
SHA-256: `c3154983ebe0e6acf8aafb78275bc957cdaea35aba68964877a3ddbc824ebe2a`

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
  --paper: #2f201e;
  --ink: #f9e4bd;
  --accent: #ffb974;
  --wash: #4b2c26;
  --mat: #3b2421;
  --light: #ffe6ba;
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
SHA-256: `a79aff74f0e9cbe663785c2e50f715243054ff79f6d5f17f2878a03738295f99`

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
  "title": "From Pod to Bar",
  "deck": "The first chocolate decisions happen long before anyone pours a mold.",
  "layout": "poster",
  "visual": "Four transformations of cacao",
  "cover": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#3b2421\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M66 28L66 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M104 28L104 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M142 28L142 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M180 28L180 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M218 28L218 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M256 28L256 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M294 28L294 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M332 28L332 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M370 28L370 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M408 28L408 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M446 28L446 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M484 28L484 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M522 28L522 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M560 28L560 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M598 28L598 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M636 28L636 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M674 28L674 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 66L692 66\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 104L692 104\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 142L692 142\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 180L692 180\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 218L692 218\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 256L692 256\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 294L692 294\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 332L692 332\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 370L692 370\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 408L692 408\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M151 257Q258 90 549 134Q585 297 225 337Z\" fill=\"#d9974a\" stroke=\"#fff1ac\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M169 247Q320 108 539 143\" fill=\"none\" stroke=\"#874222\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M169 257Q320 130 539 143\" fill=\"none\" stroke=\"#874222\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M169 267Q320 152 539 143\" fill=\"none\" stroke=\"#874222\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M169 277Q320 174 539 143\" fill=\"none\" stroke=\"#874222\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M169 287Q320 196 539 143\" fill=\"none\" stroke=\"#874222\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"360\" y=\"398\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"24\" text-anchor=\"middle\">FRESH CACAO</text></g>",
  "frames": [
    {
      "title": "Open the pod",
      "note": "Fresh seeds arrive wrapped in pulp. Fermentation and drying change the character of the bean before roasting.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#3b2421\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M66 28L66 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M104 28L104 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M142 28L142 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M180 28L180 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M218 28L218 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M256 28L256 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M294 28L294 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M332 28L332 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M370 28L370 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M408 28L408 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M446 28L446 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M484 28L484 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M522 28L522 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M560 28L560 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M598 28L598 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M636 28L636 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M674 28L674 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 66L692 66\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 104L692 104\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 142L692 142\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 180L692 180\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 218L692 218\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 256L692 256\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 294L692 294\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 332L692 332\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 370L692 370\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 408L692 408\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M151 257Q258 90 549 134Q585 297 225 337Z\" fill=\"#d9974a\" stroke=\"#fff1ac\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M169 247Q320 108 539 143\" fill=\"none\" stroke=\"#874222\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M169 257Q320 130 539 143\" fill=\"none\" stroke=\"#874222\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M169 267Q320 152 539 143\" fill=\"none\" stroke=\"#874222\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M169 277Q320 174 539 143\" fill=\"none\" stroke=\"#874222\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M169 287Q320 196 539 143\" fill=\"none\" stroke=\"#874222\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"360\" y=\"398\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"24\" text-anchor=\"middle\">FRESH CACAO</text></g>"
    },
    {
      "title": "Roast and winnow",
      "note": "Crack the roasted beans and separate the shell. The nibs are the pieces used for grinding.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#3b2421\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M66 28L66 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M104 28L104 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M142 28L142 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M180 28L180 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M218 28L218 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M256 28L256 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M294 28L294 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M332 28L332 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M370 28L370 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M408 28L408 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M446 28L446 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M484 28L484 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M522 28L522 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M560 28L560 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M598 28L598 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M636 28L636 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M674 28L674 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 66L692 66\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 104L692 104\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 142L692 142\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 180L692 180\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 218L692 218\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 256L692 256\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 294L692 294\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 332L692 332\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 370L692 370\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 408L692 408\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"\" opacity=\"1\"><path d=\"M125 146L161 132L179 160L144 177Z\" fill=\"#9d4833\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M187 165L223 151L241 179L206 196Z\" fill=\"#c06145\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M249 146L285 132L303 160L268 177Z\" fill=\"#773825\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M311 165L347 151L365 179L330 196Z\" fill=\"#9d4833\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M373 146L409 132L427 160L392 177Z\" fill=\"#c06145\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M435 165L471 151L489 179L454 196Z\" fill=\"#773825\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M497 146L533 132L551 160L516 177Z\" fill=\"#9d4833\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M125 204L161 190L179 218L144 235Z\" fill=\"#c06145\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M187 223L223 209L241 237L206 254Z\" fill=\"#773825\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M249 204L285 190L303 218L268 235Z\" fill=\"#9d4833\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M311 223L347 209L365 237L330 254Z\" fill=\"#c06145\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M373 204L409 190L427 218L392 235Z\" fill=\"#773825\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M435 223L471 209L489 237L454 254Z\" fill=\"#9d4833\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M497 204L533 190L551 218L516 235Z\" fill=\"#c06145\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M125 262L161 248L179 276L144 293Z\" fill=\"#773825\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M187 281L223 267L241 295L206 312Z\" fill=\"#9d4833\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M249 262L285 248L303 276L268 293Z\" fill=\"#c06145\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M311 281L347 267L365 295L330 312Z\" fill=\"#773825\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M373 262L409 248L427 276L392 293Z\" fill=\"#9d4833\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M435 281L471 267L489 295L454 312Z\" fill=\"#c06145\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M497 262L533 248L551 276L516 293Z\" fill=\"#773825\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"360\" y=\"398\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"24\" text-anchor=\"middle\">NIBS</text></g>"
    },
    {
      "title": "Grind and refine",
      "note": "Grinding releases cocoa butter. Further mixing and refining determine texture and flavor development.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#3b2421\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M66 28L66 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M104 28L104 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M142 28L142 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M180 28L180 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M218 28L218 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M256 28L256 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M294 28L294 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M332 28L332 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M370 28L370 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M408 28L408 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M446 28L446 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M484 28L484 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M522 28L522 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M560 28L560 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M598 28L598 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M636 28L636 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M674 28L674 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 66L692 66\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 104L692 104\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 142L692 142\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 180L692 180\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 218L692 218\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 256L692 256\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 294L692 294\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 332L692 332\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 370L692 370\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 408L692 408\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"\" opacity=\"1\"><ellipse cx=\"356\" cy=\"255\" rx=\"200\" ry=\"93\" fill=\"#9f5039\" stroke=\"#f0b573\" stroke-width=\"5\"/><path d=\"M198 252Q359 174 526 251Q394 335 269 275Q353 213 442 261\" fill=\"none\" stroke=\"#d08358\" stroke-width=\"9\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"360\" y=\"398\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"24\" text-anchor=\"middle\">GROUND CACAO</text></g>"
    },
    {
      "title": "Temper and mold",
      "note": "Controlled heating and cooling encourages stable cocoa-butter crystals, giving a well-tempered bar its shine and snap.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#3b2421\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M66 28L66 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M104 28L104 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M142 28L142 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M180 28L180 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M218 28L218 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M256 28L256 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M294 28L294 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M332 28L332 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M370 28L370 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M408 28L408 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M446 28L446 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M484 28L484 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M522 28L522 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M560 28L560 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M598 28L598 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M636 28L636 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M674 28L674 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 66L692 66\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 104L692 104\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 142L692 142\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 180L692 180\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 218L692 218\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 256L692 256\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 294L692 294\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 332L692 332\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 370L692 370\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 408L692 408\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"\" opacity=\"1\"><rect x=\"207\" y=\"101\" width=\"96\" height=\"65\" rx=\"8\" fill=\"#713729\" stroke=\"#d28357\" stroke-width=\"3\"/><rect x=\"207\" y=\"174\" width=\"96\" height=\"65\" rx=\"8\" fill=\"#713729\" stroke=\"#d28357\" stroke-width=\"3\"/><rect x=\"207\" y=\"247\" width=\"96\" height=\"65\" rx=\"8\" fill=\"#713729\" stroke=\"#d28357\" stroke-width=\"3\"/><rect x=\"312\" y=\"101\" width=\"96\" height=\"65\" rx=\"8\" fill=\"#713729\" stroke=\"#d28357\" stroke-width=\"3\"/><rect x=\"312\" y=\"174\" width=\"96\" height=\"65\" rx=\"8\" fill=\"#713729\" stroke=\"#d28357\" stroke-width=\"3\"/><rect x=\"312\" y=\"247\" width=\"96\" height=\"65\" rx=\"8\" fill=\"#713729\" stroke=\"#d28357\" stroke-width=\"3\"/><rect x=\"417\" y=\"101\" width=\"96\" height=\"65\" rx=\"8\" fill=\"#713729\" stroke=\"#d28357\" stroke-width=\"3\"/><rect x=\"417\" y=\"174\" width=\"96\" height=\"65\" rx=\"8\" fill=\"#713729\" stroke=\"#d28357\" stroke-width=\"3\"/><rect x=\"417\" y=\"247\" width=\"96\" height=\"65\" rx=\"8\" fill=\"#713729\" stroke=\"#d28357\" stroke-width=\"3\"/></g><text x=\"360\" y=\"398\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"24\" text-anchor=\"middle\">TEMPERED BAR</text></g>"
    }
  ],
  "demoTitle": "Inspect the material",
  "demoIntro": "Look at three stages before and after the material flows.",
  "control": "Chocolate stage",
  "options": [
    {
      "title": "Nibs",
      "note": "Solid kernel pieces after the shell is removed.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#3b2421\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M66 28L66 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M104 28L104 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M142 28L142 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M180 28L180 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M218 28L218 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M256 28L256 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M294 28L294 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M332 28L332 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M370 28L370 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M408 28L408 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M446 28L446 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M484 28L484 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M522 28L522 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M560 28L560 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M598 28L598 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M636 28L636 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M674 28L674 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 66L692 66\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 104L692 104\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 142L692 142\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 180L692 180\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 218L692 218\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 256L692 256\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 294L692 294\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 332L692 332\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 370L692 370\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 408L692 408\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"\" opacity=\"1\"><path d=\"M125 146L161 132L179 160L144 177Z\" fill=\"#9d4833\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M187 165L223 151L241 179L206 196Z\" fill=\"#c06145\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M249 146L285 132L303 160L268 177Z\" fill=\"#773825\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M311 165L347 151L365 179L330 196Z\" fill=\"#9d4833\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M373 146L409 132L427 160L392 177Z\" fill=\"#c06145\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M435 165L471 151L489 179L454 196Z\" fill=\"#773825\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M497 146L533 132L551 160L516 177Z\" fill=\"#9d4833\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M125 204L161 190L179 218L144 235Z\" fill=\"#c06145\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M187 223L223 209L241 237L206 254Z\" fill=\"#773825\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M249 204L285 190L303 218L268 235Z\" fill=\"#9d4833\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M311 223L347 209L365 237L330 254Z\" fill=\"#c06145\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M373 204L409 190L427 218L392 235Z\" fill=\"#773825\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M435 223L471 209L489 237L454 254Z\" fill=\"#9d4833\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M497 204L533 190L551 218L516 235Z\" fill=\"#c06145\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M125 262L161 248L179 276L144 293Z\" fill=\"#773825\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M187 281L223 267L241 295L206 312Z\" fill=\"#9d4833\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M249 262L285 248L303 276L268 293Z\" fill=\"#c06145\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M311 281L347 267L365 295L330 312Z\" fill=\"#773825\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M373 262L409 248L427 276L392 293Z\" fill=\"#9d4833\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M435 281L471 267L489 295L454 312Z\" fill=\"#c06145\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M497 262L533 248L551 276L516 293Z\" fill=\"#773825\" stroke=\"#ecb97c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"360\" y=\"398\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"24\" text-anchor=\"middle\">NIBS</text></g>"
    },
    {
      "title": "Ground cacao",
      "note": "Released fat allows ground cocoa particles to flow.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#3b2421\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M66 28L66 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M104 28L104 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M142 28L142 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M180 28L180 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M218 28L218 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M256 28L256 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M294 28L294 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M332 28L332 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M370 28L370 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M408 28L408 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M446 28L446 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M484 28L484 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M522 28L522 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M560 28L560 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M598 28L598 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M636 28L636 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M674 28L674 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 66L692 66\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 104L692 104\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 142L692 142\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 180L692 180\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 218L692 218\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 256L692 256\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 294L692 294\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 332L692 332\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 370L692 370\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 408L692 408\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"\" opacity=\"1\"><ellipse cx=\"356\" cy=\"255\" rx=\"200\" ry=\"93\" fill=\"#9f5039\" stroke=\"#f0b573\" stroke-width=\"5\"/><path d=\"M198 252Q359 174 526 251Q394 335 269 275Q353 213 442 261\" fill=\"none\" stroke=\"#d08358\" stroke-width=\"9\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"360\" y=\"398\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"24\" text-anchor=\"middle\">GROUND CACAO</text></g>"
    },
    {
      "title": "Set bar",
      "note": "Tempered chocolate solidifies in a mold.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#3b2421\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M66 28L66 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M104 28L104 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M142 28L142 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M180 28L180 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M218 28L218 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M256 28L256 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M294 28L294 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M332 28L332 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M370 28L370 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M408 28L408 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M446 28L446 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M484 28L484 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M522 28L522 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M560 28L560 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M598 28L598 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M636 28L636 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M674 28L674 412\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 66L692 66\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 104L692 104\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 142L692 142\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 180L692 180\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 218L692 218\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 256L692 256\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 294L692 294\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 332L692 332\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 370L692 370\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 408L692 408\" fill=\"none\" stroke=\"#da9465\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"\" opacity=\"1\"><rect x=\"207\" y=\"101\" width=\"96\" height=\"65\" rx=\"8\" fill=\"#713729\" stroke=\"#d28357\" stroke-width=\"3\"/><rect x=\"207\" y=\"174\" width=\"96\" height=\"65\" rx=\"8\" fill=\"#713729\" stroke=\"#d28357\" stroke-width=\"3\"/><rect x=\"207\" y=\"247\" width=\"96\" height=\"65\" rx=\"8\" fill=\"#713729\" stroke=\"#d28357\" stroke-width=\"3\"/><rect x=\"312\" y=\"101\" width=\"96\" height=\"65\" rx=\"8\" fill=\"#713729\" stroke=\"#d28357\" stroke-width=\"3\"/><rect x=\"312\" y=\"174\" width=\"96\" height=\"65\" rx=\"8\" fill=\"#713729\" stroke=\"#d28357\" stroke-width=\"3\"/><rect x=\"312\" y=\"247\" width=\"96\" height=\"65\" rx=\"8\" fill=\"#713729\" stroke=\"#d28357\" stroke-width=\"3\"/><rect x=\"417\" y=\"101\" width=\"96\" height=\"65\" rx=\"8\" fill=\"#713729\" stroke=\"#d28357\" stroke-width=\"3\"/><rect x=\"417\" y=\"174\" width=\"96\" height=\"65\" rx=\"8\" fill=\"#713729\" stroke=\"#d28357\" stroke-width=\"3\"/><rect x=\"417\" y=\"247\" width=\"96\" height=\"65\" rx=\"8\" fill=\"#713729\" stroke=\"#d28357\" stroke-width=\"3\"/></g><text x=\"360\" y=\"398\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"24\" text-anchor=\"middle\">TEMPERED BAR</text></g>"
    }
  ],
  "sources": [],
  "method": "The plates are original illustrations made for this edition.",
  "audio": null,
  "table": null,
  "lab": null,
  "category": "Food & Drink",
  "volume": "03",
  "issue": "03"
};
```

## File: `tests/behavior.json`
SHA-256: `38c66e0f51174706f32c29c796695b60ce88d96fa7c23a60769f669e44d45894`

```json
{
  "frames": [
    "Open the pod",
    "Roast and winnow",
    "Grind and refine",
    "Temper and mold"
  ],
  "options": [
    "Nibs",
    "Ground cacao",
    "Set bar"
  ]
}
```

## File: `index.html`
SHA-256: `dc2fd60228b8fe8eccfeb0343121d2ad57df71bc1c7d514c2b5bf0fa57221331`

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#2f201e" />
  <meta name="description" content="The first chocolate decisions happen long before anyone pours a mold." />
  <title>From Pod to Bar — Scroll / Studies</title>
</head>
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>
</html>
```

## File: `package.json`
SHA-256: `11135f50cfe7a4476e890a7ba3d8d01e9b487a648b570b719396b0464e6d621f`

```json
{
  "name": "scroll-studies-from-pod-to-bar",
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
SHA-256: `e4f7c421ecc389d12e57e8d1c9580d2e032366e11112a55ab579057432c9123c`

```json
{
  "name": "scroll-studies-from-pod-to-bar",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "scroll-studies-from-pod-to-bar",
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
SHA-256: `1a3ed679b21d5fceecd8aa0e16e3a8daaa271e4defde6e400492dd1e82b725b8`

```base64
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
2LdybZZx1igaXdMmwkfjmpKVJ24G79Yq3bmCouKb8JtJ09K5oKgkr8AkGp2b0tHerulNOdOcHe3V
qmaZOTfhTLNr2qR9G5eTuptzpkmbPq03mkoui0bn6dbceLE4/6acaSpHu6ZNz96MM625o31LVbPf
bsaZZt+0ifedeqYZCk2GwmLR6KRvFalCnZN/UTQ6ZTMH1+aK0/oLotE52DXVtlKmZucLAGgUdFEB
AAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAA
AACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAA
IHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMge
AQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8AB
AAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAA
AAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAA
QPYIOAAAAAAAgOw1uddbKwDcPEp7O9EArly50qRJE9EAWrk2UzZTmEouiUZn17SJg53dxeIS0eia
iCZOjnaFRSVXxE3gpLAvKr50+cpN2Lijg5204ZJLl0Wjc5De7yZNbt6Z1vRi8U3YtPSpld7ugqKb
cJILzrRGJ23Z3q5p0c0505o4Kew40xqTg31T6V9lU8lN2LR906Z2dk1uypkmfbqkY15oquWZps+/
2EBfxQ33M8l4M75MAFxnLwCgJqSfhtKPpHPGi6LROTrYt2jeJNdwEzYt/URzcmyuvxmblni0bJ5f
YLopFTC1qpn04/LCxWLR6FRS9cuuyXljkWh0zRT2Ls6Km3OmNW3SrKV97k060zQtm+cVFBXfjAqY
2sXpoqnkppxp0nstfcDPX7gJZ5pUz1c6OdyUt9uuadNmLZ1v2pnm1lw64DclZXB3cZLO8ZuS7Lg4
O0oV6rw77EyTIrzWrrU/04pvxkkCQNYIOADUzJXLQvpVWmi6KRcomkhX/G7KppuWXua5Sa/afKFJ
ShluysU3Kc+Sqrs35YU7KaTftU1vyqaly3qXL9+cM82u9FS7aWeaEBdNl27KFWbpgJtu1pnmeFmq
7d+kL5Ymzs0cbsqm6rwJsQAAEABJREFU7Zua3+Wb950mpC+0m3KmXbp5Z5qz42Up4LhJXyxNL92k
7zQHO+l75crNOtMA3IEYgwMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAA
AIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAg
ewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4B
BwAAAAAAkD17AQAAAIsUjvb29nZNmzZpWsrOrklTu7I7pf+3a3J1YekSqZj5T7umV66ISyWXSkou
X7p86VLJ5ZKS0j/Nf5HuXHFsKpycFY7NioouFgsAAFBnBBwAAOB21lzZzLVF8wvGi87NFc7OzZyd
Hc235qU3Z0d1S+fmzs2EvV3ZX68+ZC6mkO40VzqJxlVYUGQORC5dKvvzj0CkWLojuSI9UFRUYjAU
5ucXGKSbodCYf1H605BfWPZX8x1DoQAA4M5DwAEAAGSpLLlwdXWW/mzRwtnF/GdzF1fnFq7NXVte
XS79ae8gp187Ts6Oos4uX758wXBRSjryDQVleYf0p9FQdse8pMB4UenQtMDOXvqr0XDxypUrAgAA
+SPgAAAAty6tl3sbD7c2mhYeHi09PFu2btOipZsUWzR3U6sEqtG0aVOVq7N08xRqW8pfMErBhxSI
FOTnF+hz8s+eydfnGvRn8/V66U/D2bN5FwtNAgCAWx4BBwAAuMkcmync27opWyjNKYbGHGS0Md9p
IaUYTZo0EQ3gUtHFy8XFl0uKL5tMVy6VmO+b/1pyqdh0pWx5ibTQJN25cvnKlSuXxeUrwtzOwXzH
/P8rpX9eNt8TUonLpX+a20FcuVJW8tKl69tqYm/fpGnTJk2aCumPJmV3mkp/NGlqJz1ofqhpE/OS
Jnbm12oez6PJH4Xtml4rY35C2UNN7O3sHBybKhR2Ckfp1tT8p6KpY+2bfjRXOkk36bBXV6DgwkUp
7MiRIo8c6WaQ/pTu55QlIDn5RsNFAQDALYCAAwAANJIWLZVl+YWHRwvzHenm0bKNpqXKpa5DXUjx
xKWLFy+ZLl66WCjdKSm6KEUY5e4XNXWwN2cWJinRKBKN60pJSeP0ACmNPBRX846rfyqkKMTO0bH8
wtI7zWq0ZufmzaRbO22rKh8tumjSnzXk5OTlmLMPQ2kIIsUf0hLznfy8AgEAQKMg4AAAAA1CCjK8
27dp36FNBx8P7w6tpft1GWCi2GgoKbgg3YoLjOYs448U46K0UEBKeUwm6SaE0ZbCTRUO1/KOa/GH
OQpR2Ds1t3dysndytm/mbGOrEMdmCs92aulW5aNS/JGVlZv1mz7r9DldlvRnbpPCorPGi6YSur0A
AOoZAQcAAKgHbTQtpSyj7OYt3dq3lq7512gN4vKlkoJCKb8oKSwouWAOMkrjDCnUKLh0kWlB6llp
Y5biEsuF/p+9+wBss77zx/9oPdpbtiUPeY/EcXZIQggQZqFcy7WFoy1X7lquwFHoAkpLWwpd9Aod
tD2gBXr0un7l2j+0zEAIkE12HMd7W8O29t76fx/JcWxZtmVbtqL4/aorHj16pEfjiaTvW9/v58tm
M0nH2byDKyKnQk7ilKzhCMjrO/sAIhJ/VFZpyV/KeqvFRcIOo8FqHEqcGu3kdHTYSQEAAMwXAg4A
AACYMxaLVV5ZUNdQWt9QUkf+6ovnNKNqPBYNe9xhtyvkdiVO3SGPM+LxkksoOH/EYhGvh/ylv5TF
YrIPgYgzHoJMWGDiDxZ7httWa2Tkr2lNxcSVoVDEbGTyDgPJPhLBh8loMwxZ/T509wAAgNkh4AAA
AIDZcTjsyuoikmXUN5SS09q6YoGQzuiaJMvwekLJLMPlCnmY0zDTZkaWkefi8YjPR/6muZhFMo5E
pw8RV8TkIEzqwcQfQmYUDIk/mBqrqWiaq68oJH8p6x12z1h3D+Y0+WcdMTtiMRxFAABwDgIOAAAA
SIPL49TU6JhEY0Vp/YqSqhodaXzOcp1YLOx1n+2UwfTLCLudTJYRRyt0GYonirz6g5Q17cVciYSW
SHlSOS2VkT8eOZUpprsthVJC/lau0qesNw5aDYnUw5Qo83HsaA+JQigAAFiuEHAAAAAAg+bzGpvK
q2qL6xqK6xtKK6oKubxZvifEwuGg3Ur+AuTUYQs6HCTjoAAyEPF4yB9lNk1ceS71kEhpmXzm1INI
KW4a8Ic+/2+/6OkyUwAAsCwh4AAAAFi+RBLBuvVVa9dXrttQXVdfzOZwZt4+6vcxWYbdFrAxuUbY
46ZggnA4GmH+4pFoLByJRcOxSDgWipLTaCxKwp9YPEaR/ydOqTgjsTKxTKIhcgmzEGcW2GyKxSbI
CcWcMmcoNofFYpGz5IVis1hx8n82WSDrmQVyEdmIxVzCrGFzuCwezebxOEIhj8oTC0w9BEL6I/+8
+Wc/fpkCAIBlCQEHAADA8iKVCtdtrF67vopEG9V1OqbdPK142O0K2G1Bm5U5tVuigQC1nAQD4VAo
Fg5FSXIRJAvhaGIm1ihZQ05JeBEmEUYkFokyoUY0el6PxBHwOTyamRaWy2PTieCDOctjJ1ayuTyy
nNyAuYg6n8wp9aitK6YAAGC5QsABAABw4ZPJRRs21azdwIQaldVaphvANOLhkN9q8VtG/KMjAcsw
acFTFy6vNxTwR/z+SMAfDgSjfl844CfJRYTEFqFgNHJ+BxZzRR4g+ctw42TMQSIPms8WCHkkHBEI
uXwBM0usUMATSzKrL7uYUlIPSVl58fYryUJdQwkFAADLFQIOAACAC5NCKdm0uXbN+sp166vLKwtn
2DLi9fgtwyTRILlG0G67wGqCul1Bryfs85MsI+onQUYgccoEGZm29pehREeVmJeaNt7i8dgCknck
Ig+SfQj4PGZhbA136fuABG225IJQxNeVKE0GOwUAAMsPAg4AAIALB4fDXr2uYuvFK7Zub6is0k67
XSxGgoxkqOEbHY76fVT+i0ZiHk/I6w15PMxcLh4vMzutzxehcofLYXF5bPLH43A4XBZTSINFkf8n
imVQzH9YVKK8BrM8dlFiGzabHYsyxTmShTmiTKEOKh6NJ9bEzy4w9TuYsh6JbZg1UXIJ+Q8ViSx6
qdcwMzwn5HaH0l7K5bIEfC6fiTxI8MEVJjqAJJaZEITmZ//7J3nJ45EwebopZpRKCQIOAIDlCQEH
AABA3lMoxVsvWbF1W8NFW+okUmHabWKhYHLgCTkNWEbi0TzuvxAORz3uEMkvmBTDHfZ4mT4agQDJ
MljUoknWsBirUpEoZsHUsyARBpeJMLhcDmnVJ5bHFs6HShZ+fzhRNyQaDsUjoWgofLaYCFNVZKyk
SLLCSCSSzW475NY8EfK6hCkqTdEW8vxIpLSU+eMzCzJaLhdQCxawWYWFTKhXW1f8/u7TFAAALD8I
OAAAAPLVisayrZc0kFyjYWVZ+rIasRiJM7wmg89kIM0/isrLsSfxeNzlCjodQacz6HKShUAgkDad
mWe6QQILgZAnFCS6G4i4fCbFYCcrbjILTCVODofLpvJNNBIj+QuHzaVpbjzZB2S8r0eio8fZZeY4
icaoZPGRCIk8ItFwJEZCikgi+GASkEg0Go6TU+Za5FBjpn9JPN0s8uqwWIlBTcx/yJqJZxOHG3Ng
kl0zm8eT/4+E43ZbwGEPUtS5WXjEYp40EXZIZXyphFmYa0ePoMOWDDhq6nQUAAAsSwg4AAAA8olI
ItiypW7rJSu2bKtXqqRptwl73D6zgeQa5C8eyeUYjfkJBaMOe4DEGU5ngOQaLnco0QpfEImURBg8
gYArFI3ViRAygya450O9zExEImNdLUIkdAgxoUMocq7/RZiZ4SWWvDSxZpGSLFbif0xoMR4msVhn
T85GHufOsiZeb+LlY1kUk5MkL4gzBV+9npDJNJaMkNVsLktAc2kBWyDg8Gny2nF4fHZdfcF0d44p
H5NQW4c6owAAyxQCDgCYGzabEtAclZRPLTkeh81hs3Oy6+S38ZzsmmKec5ZcREdiiz6ofiqa/P7L
YnE4i9jtfzpCmstmsXJ0pHG4nNwcaeQhk2Mt7a71lUUbt9Ru3Fy/YpWe3L+pG5Bf233DpkSoYQy7
nVT+iMViblfIleig4XQwuUbmk31MIy4U8sRinljCzPchEfNEElqlElLnn2AwEvBHyOMdm3eWiS2Y
PhShZGwRjiUCi1gweGHUQ41P7NORkIg7zvYHGVsXZzGBR5yKRuLeSNjrS65mJUOV06csH7tpRdpb
T/RRYmiLlboCaTCQpj4IeV+RCHi8XPTHEdIcKkfvaeSdnJej9zROotLMvHft8oUusMmMAGCxIeAA
gLmZYXZJAMi60vKCy65cfemVTboSTbrL40GbjRmBMmzwjQxTuUjB5iEQiCSDjGSi4XaH591Bg8R/
IhE3mWIk4gx+Is4gIdX5MqKExDfJ2VsSk9FG/IHw2FlfhJzmySs2o0RoMfH1G/uUiLOSA1NY8fG1
Ezt+jJ+MjWaZOHVPnBn3wk6MfmFNGXnE6u+zlVeoqCmCTjszCIfFvPS19SWnT/ZSkOfYE8IwAIBM
IOAAgLmJRuOBUNTmDlJLjvykz+dxcrJrduJH9ZzsmpAJaacvFAzn4CdcPpfjC0bI3qklp5JQXA47
J8+5iM8lP/PmZNccNkshZo40XYny6mvXX3XtmqqadNUE4jH/yLB7sM892J8XE6CQ/IJkGVaL32bz
W0Z9pKlPzQv5lyiR0DI5XyZPnMoEYjGPmXQk10KhaCARYST/mCAjOR+tL5z3nS+YsIH5L3OSaGmO
NzfHBpywzg48ScGaODBlym1O6LKRTD6YYSln98GmmJBiujw9HJwmForFQk4nrVCSxaIyzft726Zu
IuBxPYGw2z/t9LeLhyVlHlBO3lgkAh55b8nJrsmOZSI6V5+eALAMIeAAAAA4X6gLZNfeuPnBi5mi
oVMvjceiPrPRM9hPoo1YKAep05xEIzGbzUdCDeuo32oLzGvi0ngyzpDK+HIZsyCR0mx2zrpm+H0h
P9P5IsJkGYEICS/Gu2ZEc9eLnsNhMVO6cNnJkqg8HlMVlcfjMNPNJmelTUw6y0rMQcthzjBnE1PS
MglCLBo7W0Y0lhwUE2TGy8RCwUiQpDaB6KSYYZq8YkbxsVhkYleOxG0mk5N44o91rmDHrDcfr6nX
THdZyOVIBhxl5RoKAACWHwQcAAAAOSZXiK+4evVV16xdva5y6q/W8UjYazSQUMNrHCRtUOo8FgxE
Rkd9Vquf5BpOe2COjf64SMSTyfhSOV/O9M6gyTI7dyNNnM6A2xl0uUIuFzkNetxL98wz87bwE1EF
d2xiWmYyFy6by8znwubxueSUyyPLLL6Al+FtksDC4w37yJ9v/DTi82a7wMHZcSbxicNPJtYXJRuc
DTZY03X9SIfLpWgeV1csXjq4kXsAABAASURBVLN+phlSIn5/cqGwUEkBAMDyg4ADAAAgN8QSweVX
NpFcY/2mag4ntW4o+Q3dYxj0DPV7jUPx6Pk6zCExgavF4k+EGj7SZp7TtQUCjkIpUKmESrVQpRLw
eBwqR5g4wxUif2RhseMMsZgnEHJEIjoxjQtHIGTOjs1Ky+NwF1b/kmRMJLzwjmUZIa+XOev3hSOR
bPcxiY/NBXtunAnFSt8NI1leI1Fo49wMLLMFG2wWJVcKirTiggKRWi3MMOoK+zzJhaIiOQUAAMsP
Ag4AAIAlJRDS2y9rvPKatZu31vLo1F/gowE/MwhlqN9nNlLx87G6Xiwas9kCVovfYvHZrf5QeA5j
T0jrXankK1RCJtRQ8kXiHEzRGovFPO6QKxFnuFwkzgh53aFYVp9pHo8tFCSmoRWRU55QmDhllrk0
PztfvQIkyGBSjJA32RfjbL+MxR0sw1T9ZAq7ksVobJYxJcmhKckAZKxf0mw1qrlclkot1GhEJNRQ
qgXzGI4U8XqTC4VaBQUAAMsPAg4AAIAlUlWj/djNF1973XqhKHXSxHgsSnINV2+X12Q4P3MNtys4
bPaazR7LqD+WcR5A2sIyBV+lFCpUApVKIJPxZ23lZpffF3I6Qi5nIBKNu91BlzPkdmenfAlfwBYJ
eXzB2fCCLIh55FQk4nGyNwup35cYTsL8RXyeEEkxvImzizf9CnlczCMSMJMlk51EIrFggKk8wlRL
ZTFlNKLT7prpqjE2+oSKjw+2mvkFJ5mXWiPUFIg0GiFJNxY4UReJeZILcoWYw2FHoxfALDUAADAH
CDgAAAAWF5fHueKq1f9808VNayqmXhq0WZ09Ha6+7vOwbmg0Ehsd8ZFQg0QbXm+mozYkYp5SJVSq
+MypUrCUdTRisRiJMBJz0AZIruFwBsKhhTdx46TBL5HQEiktYWaipaUSWizlZb/caTxOnmSma4kz
4HKT05DLHVyMHhkcDivRqYQrYP7GOpjwaXY4zAQZLleQPHWjI/5My3PEEwVEk+nGudEnM+UUPN5Y
qFGgEZHkK4uzj0f83vFlXbFqaNBCAQDAcoKAAwAAYLEU6ZT//PGtN9y4UaGUplwUDQbcfT2O7raQ
w0GdZ9zu0LDJTUKN0VFfhj0FpDK6oIA0WcXkNPPKlwsXCkbsdhJnBBOhRsjjCi5wsIlAwCFBhljM
S6QYfJJoSKX0omQ0ixtnxAX8RGwh5AiZGh9c4dk/kmjQNFPrxO8POx1B8tTZrH6Hw+5hOrZkHDRM
LCY6Pv5kxmvzeKxENw2xplCokAsWaXLfxBCVsQqnhVoFAg4AgOUGAQcAAED2bb1kxT9/YsuWbQ2p
v/PHY16TwdnT6RkaoGLnUf95prPGqJcZhGLKtLNGTkINcj9JokHa5Hab32YL+P1zK2s6EZ/PYbpj
kDhDkuigkVjO4uiSSRYtzuBy2WIxlzwQEsqIxbSIPBZyKuamHHjxGDNCx+EIuvpcJAxyOIPMkJNJ
ZkscEqEGm8PM6Dp+5M58naUJNVJEfD6uSEyhzigAwLKEgAMAACBr5ArxDR/ddOPHt+pKVCkXhVwO
V08XiTaiAT913vB6QmaTx2z2Wka8mdQrIBEAM7KgULSUoQZpkCdDDQdpmduD1LyoVIJkkJEMNSRS
ehEnbTkbZ7hciclZshNnMNPokhRDlAgyyGMhpxIJb7qqpeFwNNFBgzxjTN8WlzMwjzyNy2HxBVyS
SwTD0VCQuX7iRmZ6IDkJNSaK+LzJgKOwCHVGAQCWHQQcAAAAWVCkU97y6Us//JGNIrFg8iVxr3HI
0X6GqR563iDtXuOQxzDocmVQcZPDYZFEo0gnKS6WCIVLEWqQxrndFrBa/cmeGqG519HgsJnipqSB
LVMKFHK+XCHgchexFEg4FHEkhnuQLMblCDldgYX0zmGzKXGiR0my5Eeyd4lIxJ25XGcwGLFbmSSI
PGPkdEoHjYyIxFy5nE/T7HAk7mECmmAkg+485A5rNMLCQnFBkVihyEGoMVHkbJ1RBBwAAMsQAg4A
AIAFaWzSf/LWy7bvaORwJvUIiAWDzp5Oe8eZiNdDnR9I83toyG0Ycnncs7daSVtXq5XodOKCQvES
FAp1u0M2i4+ZgNbqczmDc6gHkUDTHIUykWiQXEPJl0r4i9jMjsfJvSVxhssZYHINR3DeI2Xml2Uk
JWMgkmU4EomGzzfn+0CeIamMViiFcjnN47GDgcioJTA64otExvtozHA34uSKhUUikmuQdGMpS8nO
LHq2WK9UJqQAAGCZQcABAAAwHywW67Irm2759PZVqytSLgrarY7OVldvdzw6n1/Rs85u9xsH3QaD
2+OZJdcgLV61Rlikk2h1YplMQC2m8W4adqvfavNPnu5k1uZ9XCKm5Uq+XC5QKARyBV8oWsSuJePD
PZKnLmdofuNNyNNL8guZnC+V8+UysiAguUbm8+ZGozHyUjpsQXJKEo25lQVN4HLZcgWtUAjJM6ZQ
8PkCrnXUNzzs7eywZ5jRSMS8wiKmp0ZBoShZrPR8Mz4bkVSKgAMAYNlBwAEAADA3fAHvn2686OZP
bi8uVU+6IBZ1D/Y7Os74R0eo84DN5jcy/TXcsxYN5QvYWq20SCsuKhLx6EX8bhCNxCwW3+iIb3TU
67AH43NJCWiarVQJVSqBSiNSKfmLez+jMac9YEsO97AFZg2GpsGkMCTLkCXiDLLATMgyl8llY7EY
iVSYOCPRU8PtCk1+xmZPNwRCLgky5AomBiILYglNbtNmDYwMe3q77eQ2M7kRPp9D4ozCQnGRViQU
0dT5LRoaq9Iik4soAABYZhBwAAAAZEpTIPvEv1zy0Y9vSen9HvX7HF3tjs7WaCBA5ZrN6jcYXIZB
92xjFuJKpUCrk2q1YqVKkHk/grlKtqiToYbVGohnPI8ruUcyGa1Si5hQQy2UyvjU4kmMOknOzEL+
nM5gfO7zzQqF3ESWwZcyvTOYXIMz94EboWDEavVbLcwfiTbmWsuDx2MlYyDmVC3kny1BSh6d2ewZ
GfaODvsi0dlHoHC5LLWGhBqiwiKxXM5fvMMj68YDDvTgAABYhhBwAAAAzK6qRvvp2y6/8uo1XN6k
j07/iNnR0eoe6s/5nK9Wi88w5DIaPDPnGjweu7BIpNVJSK6xeNOgkHTA4QiMkub0iM9i9Wc+oIOm
OWqNQKUSKdUCkr8s4kQnFBUMhEng4rAnSpnag+HwXF/BuFTKZ3pGKPmJP+G8763bFUyEGj5yOteB
Jyw2iwQQTAaUCDWkUno8jAiHo0ODLhJqkL9MKnSQ65Goq6BQTHINtUY4p84m549YZKy7jUh8vnc2
AQCArEPAAQAAMJOtl6y45dPbN1xUO3FlPBJx9XXbO1pCDgeVQ/G4xeI3DDH1NQIz1lAg7V5tsbhI
K9EsZsPVSUKNEe/IiM9q8WeYF5C2OMkIVJpkjwOBRLKI3TSikVhyutnkoI+5VuVkogQZnaheISSJ
xkJmZolFYzb7WDcNmzUQCk2s1TJ7uiER88jTRTIglVIgVwom9hOJx+NWi3fE7COhBnmwmQwCIscG
STSSZTUWNVFaGvGzUSOPh2+5AADLDt76AQAA0iPRxufvura2oWTiyng4ZO9ss505NV7LMCdInNHX
a+/rdc7cShcKuWV6WXmlgvlhf3GEQ5HhYd+wyTts9gQym5qUxSKhBl9TyLSoNRrRok7g6nQGrBaf
ZcTvcocSk7PMAYfDdI5QqgTyRB1TpXJBQx6CwYh11Ge1+W0WpqBGbC5DYGiao0yM01EqBWpNmq4i
wUDYbPImBqH4MomWBAIOSTSKmBEoEoHwgvo2GI+eDTjopZjSGAAAzisIOAAAAFLVNJR+8/arGpvK
J648H6KNeCxuNnt7e+zDZu8MP85zuSxdibRcLycJwiLNlupyBsyJUMMy6s+spR6XyfkFJNQoEC1q
T4FYLOawBSwWv9XKdCQJheY08IQZdaJK9CUhaYJMttC5ZoOByMiIlzxFo6PeTKbmHcdmUwqlYKyo
qkoolqTLp+Jxuy1AjgezyZ1JuVByMQlHtFpxkU5CIhvqAjXeg4Om8S0XAGDZwVs/AADAOVU12nu+
fMOmLfUTVzLRRkebrTWX0YbfH+7rcfb1OmaczjNOEoTycllJqYyzCN0iIpHY6Ihv2OQxmz0Zju+Q
SHiFhWJNIRNqjBe8XIw7xtSwGCWJhs9m9UfnkmnwaDZJENRqgTJRzXThyUvAH2GKj1h8llHfXKZf
YbIVpYrcDSEz8ETBn24kUbLLjNnkISFX8FyXmWnTDYGAU6QVa3XSwkIhbxm0+eOxc92IuDxOJHxe
TNUMAABLAwEHAAAAo6RUfecXrrv8qtWsCRNG5DzaiMfjZqOnt8dBMoUZGrFSKa0vl5dXyBdjuIHX
EzKR5rTJMzrqy6SUqkjELSgQJ8s6LN7wh2AwYhn1W0iiMep3OAOZzzjLZlFyOckRBGqmjIVQko3B
O15vyDLiS96fWSflnXhPFEqBuoAZp6PRCGZOH5xMlxnyKnitltm7zDCdNQqERVqmlOwF3FkjrYkB
B01zEXAAACwrCDgAAGC50xTK/uPOaz90wwYO59yv9zmPNnzeUG+vs7/XEQgkW2hp0g2a5pTppXq9
nDTUqWxz2P0Gg8docLtdsz8DbDZLUyDUaiVFOski1vsIR5npZkeYCppu9xxeF7GYJ5PzVWqBRi0i
gQKVDR53kBl7YvFZR32Z1yvlcFgqlVDDFB8RqNSimeeRjUZiIyPJzhoZdZlJdtYguUZRkWg5dNZI
b0IHHlb+zG4LAABZgYADAACWL7lC/G+3X3XjxzdPrEeY22gjHo+bjO7eHufw9F02WGyWTisur5AX
6cRZnhIlHrdYfcYhJtfIpEUtFHKTM84WFIkXqVZoNBqzWf0jTK7htVsDGXfUiMvlfE2BSK0RFRSI
+ILsfOFxu0io4UvmGjNPWzMRzWOrC4RqNQk1hAqVYNaXzOsNm01us8lLHvKsXWbIIaLSCLRaKYk2
FMrl1VkjLRb3XEwZDs1tohwAAMh3CDgAAGA5EkkEt952+U23XCIUnZuXNLfRBmnW9nXb+/ucZ+ci
SZNuqFQCfbm8rFyW3SKdsRhTXMOU6K8x60woyeEP2qLFrFUZjzscgZFhJtSwWPzRaEaxBsl9lEqB
pkBIcgS1Omv1JlyuwOio38qMQPFlOE0MlehModEw8Qq5PyRqoWbrSkBeAqvFZzIyM6FkUo6U6axR
JCEJF8k1LoC5XbOIxT73bIQQcAAALDMIOAAAYHmh+dybP7n905+5XCo/N1QhMUNKq+1M89JHG6Rl
azR4+nodI8Pe6bpsiERcfbmsvEKRfjaN+YpGY8Mmj8HoGTZ6QrPNLSrgc0iiwYyAWLThDx5PcHTY
NzLiHRnxhTOb/YTLZatVAhVTxoIJNdic7PQiCQUjZrOXvCIjZm/moYZEzCOJBkl/SKghkfAzuUog
EDGbPGajhzzkSGSWh0xCEpVKSEKHgcheAAAQAElEQVQNLdNZI/uDki4MbO7YwRkM5HIiZwAAyAkE
HAAAsFxwuJyP/vPm226/Uq2Rja/MYbTh9YR6ehwDfc7gNF02SOu9pESqr5AVFIio7FUTCIciJpPX
ZHAPD3sjkZk7R8RJi1qrExdqJSqlgFqEigbBYITJEYa9oyOZVrKgaU6im4ZIrREqlIJs1VkgSZPN
Ghg2e0bMPrvDP+usqwnM3LeJEqHCgkJx5gNhnM6AyeAxGTOa3vVctITOGhlgna2kEwzOYV5eAAC4
MCDgAACAZWH9ppqvffPjJaWa8TU5jDZsNn97q8VknLbKhkTCq65VVlQosjjbaywaI7nG4IDTbPLG
YjPlGuQ+FRQKi0tlpaVSejHmdo3HScOePPxhkzfDKIHDYWkKRIWF4sIiUXbHxfi8YRMTajAJy4Q+
FNPepeTUJ0y8UjD71CcTxWNxq9VvNLjJA58w08o0ZVZYlJJESyTU0ImV6KwxF+cCjgACDgCAZQcB
BwAAXOBUasmX7r/xiqvXTFgXd/V0jR4/HA0GqKVFfrRvb7PZrP7EuTSN24JCUU2tSqcTZ6u7BGlX
j476BvtdRqM7POM4FBabVVgoKimVFheTXCP7PQXCocjwcHJOEG/w3LiPGR5mXKkSJEINsVojzGI5
1UiEmY2F3A2Sa3gym9VVIuUxNS+KxJpC0ZzKqUYjsWGzh+kyY/SEQrOMdiG3XKQV6YqlWq1kMV6C
5YDFOTtEJYSAAwBg2UHAAQAAFyw2m3XTJ7d/7vNXiyTnfvMPOeymA+8H7VZqCcVisaEBV0ebzTXN
5Kak8V6ml9XVq6WyjGo3ZMJu8w8OOIcG3WcnmqWm23WRVlJaItUWixejuIbLFTCbvMMmj2XUn0mx
ULGYRAnMtCyFRaJsjsiIx+2OwIjZNzLssVr8sQzuCk2zCwrF5M4UacVCEY+ai1AwYjQyRVtHh73R
2cqJCIVcXbFYWywlAVOWp8VZftjjAQd6cAAALD8IOAAA4MK0orHsG9+5ubJKO74mFgqMnjzm7Gwn
jV1qqUQisb4eR2eHzT/NrKICAaeqWlFVrczWYBCvJzTQ7xwccHk8MzXwuFwWabeXMLmGhMvNcmeB
WDQ2OuI1mZg5QXze2StrJKIEZgQKiVpE4rlFCTOzW/0mkydxN8KhzAqXqjWCwiJm7lulas5jQ8iT
bzC4jQaPzeqbdeiNQsFnOmsUYxBKNrHpsUK8wSCmUAEAWHYQcAAAwIVGJhd94Us3XPdPG8+Vn4zH
nN2doycOL2W5jVAw2tVp6+m2T9euVioE1XXK0jJpVn60DwUjAwMukmvYbTONu+Fy2TqdpLhUqtWJ
OZwsdxbw+8Mmo9tsYupZZDC3a1yhFJBEQ5eIEljsrFUwjUZiI8NeJtcweWbuvTIuMQKFGQtTwIxA
mWPcE4/bbAGj0W0yeNzneuhMU1yDzSosEJJcQ1ciEQqzGeVAElc4NjuSy+WjAABgmUHAAQAAF5Qb
P77l83d/SCYXj68JWi3mD/YG7TZqqfh9oY52W1+vM20jn6QuJGKoqVNpCkTUgoXDUZPBTXKNkRFf
fPpIgaQHRTpJmV5WXCxhZzvXcLkChiEPuRsOR3DWjUnCUlgo0uok2mKJQJDN7yEkXjEamSlXR0e8
sQz6atA8dkGRiIQaWmYEypzn343FEjGKwWPKIEahaXaRVsz019CJs95fBibiisb+WVlGnBQAACwz
CDgAAOACUV2r+8bDN9evKB1fEw34LSePOrs7qKVCmvrtrdahAXfaqIHHY5dXyGtqlSLxnJvTU1kt
PpKhDA26Zu4roVILysrlZaWyrBettNuYOUEMBrfHPXuxA4mEx4QaOommIJvlQpneE1a/2ewxGT1O
5+zdc1gUpVQLi4pERUXz7DZCEiWzwWM0uYdN3shsvVQkYh7JcXTFEo1GlMUuKjADruBswDHqpgAA
YJlBwAEAAHlPJBHccfeH/vkTW8+1nOMxR2e75dSR2FLNpDA64u1otw2bvWkvJQ3dqlplRaV84b/e
h0LRgT5nb6/D7ZqpPU/2WFYh1+tlYkkWwpRz4nGrxW8wuIwGj883S40D8moUFCQ7a0jFWa2sEYlE
h80+s5EJGsKzVdYgd6OwUCwScwuLJAWF8yxcGgpGhobciaKhvtnG3sRV6sQglGKxTJbNGW0hE1zh
WEGT0REHBQAAywwCDgAAyG/XXr/h7i99WKWWjq8JWEfNB/eEnEvSvInHjUZ3R5vNNk3lC02BqKZW
WVwsWei0r/H4yIivr9dBkoXY9FOA8Gh2WZlUr5erNFkY/zJh58zeTYkWfiA4y3AMoZCb6KwhLigU
z2lG1Vn5vCGmsobBM2rxx2abB0Ug4OgSA2GKisTzHpUT8EcMQy7DkNtimaVoKIfDKiwS64ol5LXO
Vr1YmDMWiyMYC5VGR10UAAAsM/gABgCAfKUv1zzw0E1rN1SNr4n6faMnjrh6u6jFF4vFBvpdHe3W
tAM02GxWWZmstkG58N/wg4FIX6+TRBte77S9UdhsijSty/RyEitkcQBILBobNnsNBrfZ6AmFZ+ko
IZXRxSXS4hJJducEicfiVpvPbPKajV6Xa9YaH3GlQkhCDfI8zGMOlHE+b5jJNQxum9V/NtdIn24I
+JzkIJSFxCiQLYkCHGOv1OgoanAAACw7CDgAACAvfeozl/3HXdfy6LMDH2Ixe8cZy6lj8ciizw0Z
Dkd7exxdnfZAuplfSYu3slpRXbPQaV9Jw56EC729DhIuTN9XIa7RiPQV8pJS6fxGXqSVLJ85OOAy
Gb2RyCy5hlLJLy6RkTsgkWZzLAx5ksnDNzMzoXhDoVn6jJBgoaBIrNNJdCXShRQu9XiChkGPccht
d4z3x0mfa4hEXCbNKZVo1KKF9s2B7BkvwEExRUZRgwMAYNlBwAEAAHlGUyj7zvc+PbHjRsjpMO57
J+RY9DEp0Wisp8vR1mZJW/eBz+fUN6hJurHA6Vd93lBfr7O/z+n3TxvW8AXs8gpFZZUym7Ut4vHR
Ud/QoHtoyDVzYQvSolerhcWl0pISyTzmH5mB1xs2GVwmk9c66pttDEp2BqEQLmfAYPAYhtwu5yw9
RCRSXgnTS0W6kO4hsHjGp1CJRqJ2GwIOAIBlBwEHAADkk8uuWPWNh28WS8abl3F7W8voiSNUJvOC
LkQ8PjDgOnN6NG1lTZrHrq1XV9cqF1hyYmTY29VpM5s805d7iBcWiSsqFcUlkiwORbFb/YODrqEh
d8A/U/8XNptVUChKtPCzWWaCGYRi9ZuNzHyrbvesM6FkZxAK4bAzs8CQQMfjmaUSrVzOLymVkEAH
RUPPczyJLLlgGLJSAACw/CDgAIC5IU0qAc1RSfnUkuNxyG+07JzsmpVobeZk11SiVSkX0ZHFbsCn
Q3M5LBaLw8lBD3whzWWzWBOfc6GYf9eX/unyq9eOr4l4PKaD7/tHzNQiI4lDS/OoM93P+yTRqKlV
1tYpefT8P1Kj0dhAn7O70+4aa96necIXo8uG2xkcGHQZBlwe70wtfHIUFOnExSVSrU6SxYEwTNnU
UZ9h0G0Yci/ZIBTCZvUbh5jZbb3emXONuEolJI+6pEwqFmd1JhpYNHyFMrkw0Duc9h2bvK9IBDwe
NwfVUoQ0h5r8nrZkyDs5+QDNya6Zj5AFPGqXNxSZtSsXAMAECDgAYG5IxED+hHQO3j04bBZp8eZk
18mAQ0Rzc/I9izxqPo/Di+fgGzkTbTDPeg6ec/J1nDXh5a5bWfblb35CpZGPb+Dq6Rw+cmCxK244
7IFTJ4YtFv/Ui0iTu6pWWV+vXkhfBr8v3NVl7+91hKYdEpL9LhukYT806BoccLqcM3WXoGk2STSY
XEOb1fKZiYlmh4ZcJNqYdUKWbA1CIRGS3RYgoQaJNvwz9lJhsSiNJjn6RiYQ4mtSnuErVMkF48Bo
2g8LkhfT5M2FnYPQloShrER0Sy05LnnvYOfm05OdqFAz710HQtFIcNHLKgHAhQSf3AAwN+FIzBsI
jzj91JIj35AK5AKD1UstOfK1tFonH8rFromKQil5woPhKLXkdEqRLxhx+mYdNZB9Kgmfy2GTB87h
sG//z2s//ZnLx5v30WDAfHCP1zBILSavN9TSPEqCgKn9KUjmU1kpW7GygL+ArgSWUV93p81o9MSn
ic0EfI6+Up7FLhvBQITJNQZdE2YGSYPLZSUmZJGRYCWLo2AIm8XH5BpDnpkjhiwOQonFYqPD3oFB
t8ngmbVaalGRqKRUlt3RN7C0WHyFIrl07GR/2g+LYpXY7Q+5/WFqyamlAtLYt7gC1JKTCHhyMZ2T
T0+SJukLJIYcfXoCwDKEj3AAADh/lZZpHn3s1rqGkvE1XtOQ+cD70cAiNhKCwUhbi6W3x5HoGT0p
CCDtE71evqJRI5pv6BCLxgYGXN2ddue09SzjRYXi8ipFSamUlY3pOUgj32jw9Pc5R4a9Z8OUNDdL
UrxCrZjkGsXFUk5WO/DbbX5DonBp2vIl47I4CCVZLTWx01kGv5CdFukkJcVSbbGYR+NLUX6jFXKS
PiaXe7oWfeQaAACch/BZDgAA56kPfWTTbXdeyxeMlT+Ih0Mjxz9wdnVQiyYaiXV2WDva7el+7Y+X
lslWNmok8x1MHvBHerptPd3O6ZrcAj6nvEJeWa0QZanig8MeILnGwIBzxilR4mqNkOQapaVymp+9
+hoU5XQEhgZdQ4OzlLrI1iCUpAyrpXK5bF2xRMd0EpFwc1GOARbD+PiUgD9kNNgoAABYfhBwAADA
eUehlDz8/U9u2Fw3viYwOmLc/27E66EWRzwe7+2xt7VY01aFIC3hxibNvGfQcLuC7W3WoQHXdMXy
FEp+bY2qRC/NypCQUDAyMODq73U6Z5z0VCan9WWyUr1MlNUKmh53aKDfOTTk8rhnzDX4nJJSKdm7
WiOiFizDaqk8ml2skxaXSguLRBwOco0LzXjA0d1logAAYFlCwAEAAOeXzVvrv/29T8oV4uTZeCxq
OXXUfqaFLFKLwzDkbmkeSTtXaFGhqHF1gUI5z0oQNpu/vdViMk437WtcVyytqVUWFIqpBSMZzbDJ
29/nMJq88ennHRCJuGVlMn25XCrP5pQKXi/JNZi6oS7XTKkKiRhKS6QlellhgYha8AAcrzc8OOAc
GnTNXC2VUKkFK1cWFGqz8DzDeUuoLkgudHUg4AAAWKYQcAAAwPmCL+Dd85V/uvHjW8fXBB020/53
Qw4HtTgsFu+pE6MOe5qKHiqVoGl1obpgnv0LSKjR0Wa1WpPleFNb8lwuq7xCXlOrEkuy0HvC7Qoy
Q1H6nYHAtPUmyB5LSmVkp5qCLPSYGOcjEcMgyTVcDseMuQaPGRJSWiYr0ooXXlgkGIgw41AGXDbb
LKVY5HKapDklenkW59aF8xSLJdCMBRxnWgYoAABYlhBwAADAeaFIp/zpL2/XVxSOnY/HbK2nLaeO
UbEYtQjczmBz84jZlKa2v0IpWNmo0eok04PsFgAAEABJREFU1NzF4/HBAVdHm226jgxCIbeqRlFV
reTxFlrwIhyODg26SLRhs87UzldrBOUVTMnShe9xnN8XTtTXcNntM+UaJFUhTyOJGAq14oUPCSGP
1zDkJk/v6Ih3hllgCImYV6qXkf1mt5cKnM+EBUUsztjX2uNHuikAAFiWEHAAAEDurd9U8/3/+oxU
NjYSJBYKGve+4zMvSj9z0jg/0zI60O+aOj+rTMZfuUpdXCKj5i4aifX22Ls67dPNFUJyk5paZWlZ
FgptOOyB7i7b0KA7Gp12KApJUsorZCTayEonkaRk1wnDoNtq9c0QMZDHR3KN0lKprkS68FwjEoma
jB4SppjNvrNDb9LvWiDklibqeqgWNrks5CNRoTa5YLe5UWEUAGDZQsABAAA59sl/vezOe67jcMb6
F4Qc9qH33lqMeqKxWKyr3dbaap2aC9A0e+UqTVWVch6FIULBaHeXvavLNs1kJfHiEmlNrWrhY0NI
hkLyhd5u+wz9Jki4QHZXXiEvLBSz2FmYZZZKVC0dSszzahkdzzXSTzRbUCQuK2NyjYX3FolGYyNm
7+CAy2TyzJDjUGfrepBcQ6MRZeshQ94RFuqSC4cOLOJESwAAcJ5DwAEAADnDo7nffORfrrxm7fga
z0Cv6cD78WiUyja7zX/4kDFdJdF4ZaWisamA5s/5M9HvC3e02/p6HWlb4FwOq7xSUVOnWngBCLcr
2NPtGOh3hMPTNvWVSr6+UqHXy7I1FIUENwYDM88ryTXO9nZJEx+QRIhkN6Vl0tKyLOw6HouPjPqG
BpxGg3uGB0slnl5diaSsTF6oFWVl9hnIYyyWsGCsAMexI10UAAAsVwg4AAAgN9Qa6RNP3l5TXzx2
Ph4bPXHE3nqayrZQKNp8cri/zzm1fa5UCNZv0soVc57/1ecNt7VaBvqcaacroWl2dY2SRBsLbPDH
YjHjkJtEGxaLf7pt+AK2vlxeXiGf9yy2KeLxuDkxG4vZ6InNlDDEVWpRmV5aViabRzY0da9Wq5+p
6zHkCgZmqrrCZrOKtOIyvUynk3C4yDWAISwoPFeA4ygKcAAALF8IOAAAIAcam/Q/+um/KZTS5Nlo
MGDcs8s/MkxlW1+v4/SpUZJxpKQbNM1ZtbqgokI+1zEpfn+47Yy1r8+ZdipWPp9TU6ck6QaXu6Bo
w+sN93XbyV6CwfSdWdgsSlssIbmGVidZ+LwkSR53kOyRpDYzzMZCJYqJlCX6awhFWZiaxGEPJOdh
ma52SRJ5iAWFIrLT7FZLhQuDsOBcAQ6TwU4BAMByhYADAACW2o2f2Pql+z7C5Y19BgXtVsN7b0V8
Piqr3K7gsSPmsxO1nkOaypVV8samwrm2k0m00d5q6e11pY02BEJuXZ2yslq5kLKa5JbNZm9Pt33Y
7JmulKZIxK2oVFRWKfiC7HyIRyIxw5CLJEFWy0yzscjk/NIyqV4vF2VjytVQMJIIU1zTTTdzVlyt
FpXqpaWlsmw9XrjwSEpKkwsH97dTAACwjOG7AgAALB3S+P/6wzd/6MMbxte4+3vMB96PZ3Uu2Gg0
1tZi6eywTQ0ilCrBho1amXxuozlItNHRau3tdcbSRRskcahrUFdUyhdSCSIYiPT2OEjKcLYjw9R0
I15UJK6qVjJdNrJUStNq8fX3OYcG3STjmG4biZRHwgV9uVwizcJsLLFYzGRkxr8Mm7zxGbeUy+my
MlmJXi7ORp4CFzCOQCjQFCWXD+xppQAAYBlDwAEAAEtEoRT/6Kf/3thUPnY+Fhs9cdje1kJl1eiI
58gHZr8/dbwDX8Be1VRYXqGg5oLkDm1t1t5ue9oEhjT+6+vV+gr5QgaJOOx+ksUYBt3TFbzg0WyS
nlRVKbM14SvTe6LXSaINtzs03TZcLrusTFpeqVCpszPlqt3mH+h3Dgy4pplrZoxEzCvVy0i0IZXz
KYAMkMM0uRAMhPbuOUMBAMAyhoADAACWQk2d7vEnb9cUyJJnF6PoRsAfOXnCbBhKnV+WhA9V1cqV
qzRzGpNCUoD2NmtPd/oZUmRyfkODqqRUNv/OFPG4yegh0cYMBUSVKkFVlaJML2NzslBNM57YI8k1
zEbP9L0n4gUFIpJrlJRIs1LCkzyNZI/9sw1FEQi5paXMlCjKLOUpsHxIyyqSCwf2tpHjjQIAgGUM
AQcAACy6K65e881Hb6HpxSq6EY/Fu7tsZ1qsU4dakIxg4yadVDaH7gBMtNFu6+22RyJpcgCFUkCi
jeJSGTVf5E729zq6O+0ebzjtBhwOq7RMWl2jIvuissHjDvb2Ogf7nIHgtNVDhUJueYWsvEKRlX4i
GQ5FIblNcYlMXyErLBRna9wNLCscgVBYODY+5Z23T1EAALC8IeAAAIBFxGKx7vnyDTd/+tLxNa7e
ruFDe7NYdMNu9x89bHI5U0dbCAScpqbCsgo5lbFoJNbZYe1ot6etSSGT81c2aopLpNR8+X2h7k5H
b689HE7f6pdIeVVVivIKOY/Owgc0eRRDg66+XqfNOm0nERIrFBeLSa5RVJSdiCHDoSgqtZDkKaVl
MkyJAgsh1VckC9ZEwpG972d5vBsAAOQdBBwAALBYSCv9ez+6dduljWPnY9GRYx84OrJWBTAcirSc
Hu3pdqSU5CRnqmuZMSmZz9Uaj8f7ehytZyxpZ0gVi3krGjV6vYyab60Nm83flSi0MU13BqaAaHWd
SquVUNlgsXj7e51kd5HotP0nZHK6okKuL5fT/Cx8GUgMRXH19ztdzpmGoohEXH151vqJAEj1YwU4
9r1/BuNTAAAAAQcAACwKgZD+yS9vX712rPkRDfgN770dsI5SWTI44Gw+MZIYczEpdFCphRs36eY0
5YfJ4D7dPJq24qZAwGlYqa6oVMxvhpR4LG4wuLs77dZp+lCQWyURQ22dak6DaKYTDET6+hwk2vB4
wtNtw+OxSsvk5ZVylSoL1S6SQ1EG+h1m44xDUTis4hJJebmisEhEsTAUBbID41MAACAFAg4AAMg+
mVz0s//+fF1DSfJs2OMefPu1iM9LZYPXGzp22Dw6mlrCQyDkNq0uKNPPYUyKzeY/dWIk7QgOmmbX
1atrapXzK/AZDjE9Gro6bWenfU0l4HMqa5RV1Qr+gjtQMNVDDe7+fueMKUO8oFBcXiEvLZVmpWSp
3e4f6HUODM4yFEWtEZBco1Qvzbw3DUCGZJU14+NT9ryH8SkAAICAAwAAsk2tkf7q2btKywqSZ4MO
29A7b0QDASobujttp0+NRCe3qdksqrpOtWKlhpvxxB8eT7Dl1KjB4Jl6EZfDqqlT1dYp51cIIxgI
d3XYe3oc4XD6lr9czie5SVm5bH69QiZyu4J9fY6BfmcwMG3KkBgVIi+vVIjFPGrB5jIUJWs7BUhL
WbciubDrrZMYnwIAABQCDgAAyK6SUvWTz9xRpFUmzwasI4PvvBkPh6kFC/gjhz8wjo6kdtyQSemL
thbL5JlOOEICiNYzlr4eZ2xKbwc2m1VZrVixQj2/shR+X6ij3dbX44imTxviumJJda2qsFBMLUw4
HDUMuft6HTbrtLERm6keKimvUhQVZmFUSIZDUbhcVnGJtLxCVlAgxlAUWFTikjKueKxmzd/+sp8C
AABAwAEAAFlUVaP9xTN3yhVjDXifacjw/q54NEotGGnPHztiTJl8hLSg6xtUDSs1GXaFmGGSFHJT
+nLZylUFQuF8ehy4XcH2Nutgvytt4580+/Xl8ppapUS60EIbXk+os8M20OecoXqoQsEvr5SX6eU0
nYVRIcxQlD7X4IArFJrhdYxrCkTkMZaWYSgKLJHx7hu9PeaW5gEKAAAAAQcAAGRL05qKJ578nEgy
1pPCM9Br3PcuFY9TCxMORU4cHx4ccKesl4h5m7YUKzOrlDnjJCnxklJZ4yrN/NIHh93fdsZqNLpT
ap0mCYXc6mpFZY1y4ZOhmk2e7i77sNmTdkdUomhImV5WUamQKzLtzDKDcDg6OODs63E6HDMORRFz
9Xp5RaVcJMasKLB0eBKpSDdW4uf//WEPBQAAkICAAwAAsmDTltof/fSz9NmiFc6u9uEP9lELZhn1
fXDIGPCnjK6PV9eoVq0u4GRWLNNi8R47Yva40wyTUaoEa9cVKec1n8jIiLejzToynBwykxo6SKS8
+gY1SRwWWGgjGon19Tq7u2xnJ0aZmm7EiwrF5ZVyXYmUk43qoU5HoKfLPjjgmqGTCJfDKi6VllfI
CwowKwrkgILpvsEceF6P/83XjlEAAAAJCDgAAGChrrxmzbe/+0nO2bEJtpaTlpNHqYWJRmMtzaNd
nbaUJr1QyN20RafRZFTGwu8LnTo5YhhKU0lUJOKuWl1YWiaj5s5ocJNow2ZLX/9CqRDUrVCXlEgW
2PL3esPdndb+Ptd0xUpFYm55uZykDFnpPRGJxIYGXT3dDod9hnKwcZJo6JmpWGQcbhbCFIB5YHG5
8qq65PKrLx8Oh1BeFAAAxiDgAACABfmnf77ogYc+wRprzMdHjhx0dLRSC+N0BD44aHS7QynpBmnP
r1lfmEmVh1g01t5mJTHE1HqfXC67vkFdWzfn+V/j8fjggKujzeZypR+1UVAgrGtQF2kl1MKMDHtJ
smM2TTcaJV5YJK6uUel02Snk6XIFujsdTJeNyLRTsYjFPJJrlJfLMBQFck5RXcemmeOQ/JP8P5QX
BQCACRBwAADA/H32jqs/+/lrxs7EY6b977n7e6kFiMfiHR3WMy3W+OQ5Tmias+kibZFOmsmNGA2u
UydGfL6pv+vGyyvkq5oK+YK5ffyRdtRAn7Ot1er1pp0Ohpkepb5erdKIqAWIRmNkL91djrMBSmp4
wRQr1ctr6lQSaRZShmgkNjjo6u1x2G3TdtkgYVBJiVRfIStY8MwvAFnB4nBUq9Yml/e822IcslIA
AABnIeAAAIB5euChT3zkY5uTy/Fo1Lj3Ha9hkFoAEh8cOWS0Wv0p67U68cZNukymbvW4Q8eOmCwW
/9SLNBrhmnVFcy3ASXIWkgK0tVrSlvBgsajSMln9CpVMtqC6nn5fuLvL3tfrCIWmGY0i4lbVKCsr
5Tw6Cx/cblewp9s+0O9MmZVmIqVCUFHNTMXCxVAUOJ8oahs4fOafG4kdf/3fr1MAAAATIOAAAIA5
43DY3/ruLVdduy55Nh4JD+5+MzA6Qi1Af6/j5ImRlFESNI+9el2Rvlw+69XD4Whry2h3p2Nqk10i
5q1aXVBcOsdyG/FEtHHGmhgpk4rNZpWXy+oa1GLJgjpTWEZ93V02o8Ez3WwzJJeprlUVF0tY7IWO
RolFmSobvT3OqRHSOC6XVVIqrapSKtXzKbwKsKiY7huNa5LLe95t6etZ0HsOAABceBBwAADA3LBY
rO/+6F8v3bEqeTYaDAztfiNos1HzFQxGjh0xmYzelPWFhcKNm0sEsw4nicf7+pwtzaPBYOoUsDwe
u2GFurpWObepTOLxoSE3iTbS1trgcliV1Yraei/1OXoAABAASURBVLVAMP/P0Ggia+jutE83CSu5
v2V6WW39QvuGJHncwe5ux2CfMxSetsqGTM6vrFToK2QLn9EWYJGg+wYAAMwMAQcAAMzNQ4/8y7l0
w+8beOvVsMdNzZfZ5Dl62JSSTZAQoWlNYWW1ctar223+E0eH7Y7UKhIsFlVRqWhcpclkYMtERoPr
TIvF5UzTa4NHs2tqVdU1SpqefwQQDES6uux9PY6pcUySQMitqlJUVSvmes+nIjGKYcjd1+uwjE7b
ZYMkKaVlssoqhXphBUQAFhu6bwAAwKwQcAAAwBx8+YEbP/ThDcnlsNs5uOuNiM9LzUskEms+OdLb
40hZr1QJNm8pnnW2jnA4evrUaG+PfWoxzoJC0dp1RVIZn5oLo8HddsaStksFzWPX1Kmqa5UL6d3g
sAc6O2yGQVdsmtEoKrWApCclpdK59TdJx+sJdXfZ+/ud4dC0XTYkUl5VlbK8Uo4uG5AXFLUr0H0D
AABmhoADAAAy9e+fv/rj/7ItuRx2uwfeejUaCMzrlii71f/BIWPKpCSkXd+4qqCmVjVrvYmhQdep
48MBphPEpC2FQu6atYVzLbdhNrlbWyx2e7oBKVx2Ta2ytk457+qesVhsaNBN4obpJishD7a0VFJb
p1YoFzoahezLMOTu7XFaRn3TbUN2V1IiqaxSYGIUyCNsmlavQvcNAACYBQIOAADIyMdv3va5O8Zm
hI0G/IO7XptfukF+fW07Y207Y0npxyCX0xdtKZm124XfFzp+dNhsTu02QnKOmjrlisaCOc36YTZ7
2lostnTRA5fLqqpW1tWr5j1UJBSM9HTbe7odgUD60Sh8AbuyUlldo+QLFvpxTKIisq/+XmcoFJ1u
G7GYV1Elr6zMwuAXgCWmWb2BTTNvDui+AQAAM8BXHAAAmN2112/48tduTC7HQsHBXa/Pb2RKMBA+
uD91IliSTTSs1NSvUM08NCMei3d12lvPjEYiqWM8lCr+hk26OdXjtNn8p06M2NLNJ0LuRWW1csUK
9byDAJ833NFu6et1xqYZIKJUCKprFSVlMg5nQaNRYrGY0eDp67GPjPimDtVJImt1xZLKakVRkZip
TQKQb2iZXFHXkFze+foxdN8AAIDpIOAAAIBZbL+88aFHbk4uxyORoXfeDDkd1NzZbf4De4cCk4tr
CvicrZeUKlWzTErqsAeOHjY5namjSGia3dhUUFmpyLzp7vEEW5pHDUOeqRex2KzKSln9Co1QyKPm
xeMOtrVaB/tdaetskLtYXCqpqVGpCxZa0dPnDfV2O/r6HcFA7OxtpxKJuOWViqoqxcJ7iADkUNHm
S5JHuM8TePKJf1AAAADTwDceAACYydoN1Y/+6F+TfSvisejQezsDNgs1d10d1tOnRlPqa2o0ws1b
i/mCmdKESCR65vRod5cjPiUz0JfLmtYU8jPuZxEMRtrOWEguMLXMJ2k86StkK1YWiMTzjDacjkBb
q8Uw5E6bNfBodmWVgkQbAuFCP3lHhr3dXTaT0TNtlw0WpdWJKyuVRVrxrNVMAM5z0vIqYUFRcvnZ
X+90OuZZ1RgAAJYDBBwAMGdcDltI52DaBT6Pw2axcrJrdqJ3QE52TTHtVZaAeezU0qtfWfbtH/0r
h5t44PGYcc87/mEzNUfRSOzIYeOUHhPx+gb1ysaCmVvgw2bPsSNmvz+Ssl4i4W3YpMt8ZlNyHzo7
rB3t9khk6qCReFm5fOVKjVhCU/Nis/haW63DY2VBUh+OTM6vqVXq9TL2AkejRGP9/c7uTofLFUy7
I0Ig4FRUKqqqlQuPUQDOBywut3D9Rcnlwf6RV/96YIHvw+SdlObm5iOMy3yC5eZzhDxksvNcPWry
Ms571/7piwoBAKSFL0AAMDc8LpsEDSrpQqd7mAfy/YzDZudk16xEY1ItFcSpHCAPXCaiY/Gl3nll
re6bP/pXmj/Wo8F8aJ/XMEjNkdcT2r93yO0OTVzJ47Ev2qwr0klnuGIwEDlx3Dx1IAn5tly/UlNX
r8pwLtV4PN7b42hrsaQMjUnS6sRNTYVS+dwmlB1H8pf2Nqtl1J92z7piaU2toqBQQi1MwB/p7rT1
zlRANF5UJK6sVpA9slBlAy4g6lVrOMKxHPPXP/2HQjzPf6rjyEeYhE0L6Bx8ASa7ZjHvYDn4COOy
2RwOKyefniTUIe9J89613RP0BSMUAEDGEHAAwNyEIzFvIDzi9FNLTkhzC+QCgzUH/ZPJ19JqnXzI
mpuu0RWFUvKEB8NL+kNWeWXhNx/7jEA41pwYOXrQ1dNJzdGwyX3ooCml04RMzr94W+lMI0Hi8Z4e
e0uzJRxO7W1RVCRat0ErEmfa1cJocJ0+NerxhKdepFAKVq8t0GjmNVVqPG40uttabQ57mulXyNFS
Vi5rWDH/LiHjyO13tFuNQ+7YNOkWX8Aur2CqbGT+nADkC75CqWpoSi6/9cbx3XvaqAUrVond/pDb
H6aWHInISVPf4prn1NoLIRHw5GI6J5+ePA5bXyAxWDGwCACWCAIOAABIpStR/uo3d0qkY4U/bS0n
He1n5nIDzIwnZ06PtrdbU0ZSVFTK164rmmGwhs8b+uCQaerkJgIhd83aopLSmTp9TERu4eSJYXu6
+V8lEt7KVQWlZTJq7sjjGhpwtbVb3a7Q1EvZbPIAFfUNKqFoQXFDLBYzDLm7Ou1p738SMw9LnbK0
TJphTxaAPMNm6y7ZQSUO72Ag9Iuf/J0CAACYDQIOAACYRK2R/vLXdymUY1GCq6fTcvLoXG6ACgUj
B/cbLBb/xHSDzWat36jVl8tnuGJPt+30ydFINLW7AolFmtYU8ngZjeJ2u0OnT40kanCm4vM5K1Zq
Kqrk8wgFSOjQ1+vsbLd5vWl+++VyWFXVytp65cwFU2cVCkV7uu093Y6AP32vbPILcHFJduZhATif
aVavp2WK5PIvfvIPm9VDAQAAzAYBBwAAnCMQ0j9/6o4irTJ51jPQZz64dy43QDns/v37DCntc5GY
u/XiUrli2mHYfl/4yAfG0SnFLIRC7saLdAWFGQ0kCYeZ+VZ6uhxTx3NwuazaOjUJILjcOde6i0Zi
vT2OjnZrIJBmlBDNY1fVKGvqVPTCCvi5XcHODttgvzMaS78B2VE5Mw+LUihaUIYCcP4TaApVK8cG
p3xwoP2lvx6kAAAAMoCAAwAAxrBYrB8+fltF1diMjD7TkHHfboqaQ3HT3h77yeMjsckVI4q04ou2
FM/Q/6Kv13HqxMjU+U0qK+VNawsziSTi8TjJNVrPjIZCqTfCIrdTpVjRqJ5H3wqSmHR12rs77Wmr
e/L5HJJrVFUrMuxakl48bjJ5yF5GR3zTbSKV0tW1ivIKBYeD0Shw4WNxucXbLkv2/3I7fY9+608U
AABAZhBwAADAmLvu/fCmLXXJ5cDoiOH9XVTGU7fEorGjh82Dg66JK1ksauUqTX2DZrprBQKRI4cM
IyML6rgxOuI9fszscacZOVJcLFm1pkAimfPMC8FAuLPTTkKTdNPKMnevtl5FcpOFJA6RSLSv19nT
afd4p6t3GC/SSqprlVrtQudhAcgjhesu4orHhsh97zv/z2FHfUoAAMgUAg4AAGBc/aF1n/rMZcnl
oN06+O6b8Wim87b4vOH9+4ZczuDElTTN2bqtRK2ZtlTEQL/z1PHhUOpUKfGqKiVJJTLpuOH1hptP
DhsNaQbnK1WCNeuKVCohNUd+X6ijzdbX60g7VEQs5tU1qMor5Asp7Unudlenrb/XmTY9oRIVPfQV
8to61cLnYQHIL8Iirby2Ibm887Wj+96fW3ljAABY5hBwAAAA1dikf+g7NyeXw2734K434uFMp1Ec
HfEe3G9ImdJVrRZu3loiEKb/lAkGwkePmM2m1B9mRSLuhk0Zddwg0UB7q6Wzwx6bMoEquZFVqwvn
MUmK1xNqa7UM9rvSzskqldEN9epSvYzFZlHzNTri6ep0mIzulMllxpE7X12jrKiU82h8QMOywxGK
irftSC5bRl2P/+glCgAAYC7w/QkAYLnTFisf//nnuDzmEyEWCg698wY5zfC6rWcsrS2jKc312nrl
qqZCFit9G95ocB87YppSLCNeVa1oWl3E4c7WMyIeHxhwnT41MrXkJ4fDqm9Q1dWr2XMcOeJyBdrO
WIeY8TVp7rNCya9v0JSUSCjWPKONWDQ20O/q6rK5nMnJZdPcjqZAWF2jKi6WLCRAAchjbHbpZVdx
BGO9rr7z0B98ngAFAAAwFwg4AACWNYGQ/umv/kMqTwwkiceMe98Je92ZXDEcjn5w0Dhs9k5srnO5
7I0X6YpLpGmvEgpGThwbHhpKvX2RiLtxs06jmb3jht3mP3F02O5I0+wpK5OtWlMgFM6tkqjN5m9v
tSTmlGVNzR1UauGKFaoinZSar2Ag0t1l6+l2pi1TSiVmzy0tk9Y1qGQyAQWwjBVu2MxXjdXreeG5
t08c7aEAAADmCAEHAMDylZw2pUxfkDw7euKoz2zK5IpuZ3DfvkGfd9JcsFIpffElpdOVjRgZ8R4+
ZAgGUjtuVNcw3T1m7bhBkoLmUyMD/c6pMYRcTq/boCNhBDUXLleg+eRoIqChpt5mYaGwfoUmwyqn
aTnsgc52m2Eo/YAXQsDnVFYryMOn+fgshuVOWl6lqF2RXD58sOM3//0mBQAAMHf4UgUAsHzd85V/
Gp82xTPYb29tzuRaQ4Ouox8YU2pwlpXJ1m/Ups0pYrFYy2lLZ7s1JUcgLfyLtpZoCqatQjp+9c4O
e3urNVGSc9It8AXsxsbCikr5nAaP+LzhltOjgwPOdENF4rpiCYk25lGddJzZ5O5ot1lG/dNtoFQI
quuUpWXShVQqBbhg0AqFdsv25PKwyfbNr/0vBQAAMC8IOAAAlqnrP7Lx5k+NNSpCDrtp/7uZXKvl
1Eh7u23iGjabtXptYVW1Mu32Hk/w8AFTYlDJpDRBVyzesKmYpmeZKsUy6jt62OSdMpEqi82qqVU0
rNDweLNPtjIuGIicabH09zoSvSpS0o14aamsoVE976Ei8Xh8cMDV0W49W2gjFQlhikskNTUq9WyZ
DsDywaZ5pZddzeIw/5AD/tD9X/qtF6U3AABgvhBwAAAsR41N+q998xPJ5VgoMPTuzlknhY3FYiRr
GByYVEFDJOJuubhEoUzf34FECSePD0eikwZpcDms1euKKioV1IyCgfCpE6ODTOHPVFqteM26ojlN
oRoORTrabF1d9mg0dcQIyTn0FfL6BpVEyqfmJRaN9fY4OzutKWN2xtE8Nnm81bVKoWhuJUIALnSs
4m1XcMVjZW6+++0/9XSZKQAAgPlCwAEAsOwkp03hJH4ypeIxw3tvR3zema8SDkcP7B2yWCYNu1Cq
BNsuKaP5nLTbHztiNkypJ6pU8i/aWioWz9jOj8e7exxnmkfC4dQwQiLhrV2vLSyaQ2kMkj50ddo7
2q1T5m1h9lSmlzeuKhCJ55k7kIfZ3Wkntz9dDVGplK6gRyuiAAAQAElEQVSuVZRXKDgcjEYBSFV0
0cUiXUly+S9/eP+9d05TAAAAC4CAAwBgeRFJBOemTaGokWMf+EdHZr5KwB/Z+96Ayz1p5EVxsWTT
luK07XabxffBIaPPN6k7A4tF1TeoVzRqWDPWy3A6AkePmBz21HlqeTx2wwoNCQsyr1sRj8f7eh2t
Z6zk/k+9tEgrblpTMO8BKeQ2OzusvT3ORGWQNNRqYV2DWlcsoQAgHdXK1fKa+uRyS3P/L3/2CgUA
ALAwCDgAAJYREi786Cf/Nj5tiru/x9F+ZuaruJyBfXuG/JMzgtp6ZdPqoqkbx2PxtjZrW4slpeuF
SMTdvKVEOeNEJyQpaDk92tNlj0+ZdqRML129ppAvmEM/i6FB15mWUY87PPUihVKwdm2hSjPPQhhe
T6it1TIw4I6nnx8lC2VKAS54sopqzdqNyWXDkOX+Lz4fm27CIQAAgIwh4AAAWEY+d8c16zZUJ5eD
Nqtp37szbz864j2wzzC5k0J83QZtZVWakqJ+f/iDA0arNXX2EH25bM26opmrgRqG3CdPDE/taiEW
8zZs0mnmUpVzeNh75tRooqxpKqmMbmzUFJfKqHlx2P1tZ6xGozvd9CvMqtJyWUODWiqbZy0PgGVC
pCvVbh2rcGyzuu+94xmX00cBAAAsGAIOAIDlYt3GqttuvzK5HA34h97bOfP2Q4OuI4eME39V5XBY
my8u1WrTDLswDrmOHTGHwpPGa3C5bBJPlJRKZ9iLzxs6ftQ8PJzavGGzWfUr1HX1qsyrV5AA4uTx
kakJC5XoQtKwUlNeLmex5zCh7Lhhs6e9zWYZTd7J1FsgT0tFpYLcVdQQBZgVX6UqufQKisX8u/Z5
Al+869fDZgcFAACQDQg4AACWBaVK+r0ffWas/kUsanjvrajfP8P27a3WltMjExvzfAH7ku16uSK1
aEU0Gjt9aqS7K7WJoikQbtpcLBRO2+aPxWKd7fa2M6PRKVUsyHVJMiIWZzpPiscdbGkeNRg8Uy+i
aU7DCnVl9XzKfMZjcYPB3dFmdTiCaTfg0eyaGlV1jTJtpVUASMGTSEt3fIjFYb5/hkPh+774XG83
pk0BAICsQcABALAsfPexW+WKsclHho8cDFgt021JWvXHjpr6+1wT0w2pjL7k0rKpaYXfHz6wdyil
/c9isxpXqusa1NT09UStFt/RwyaPJ7VGhoDPWbWmUF8upzJD7sCZ06MD/a6plTu4HFZNnaq2XjXz
6Ji0SGrT3+fsbLd5veG0GwiF3No6VWWVgsPF9CgAGeGKJWVXXc/hMyEpyTe/9eDvT53oowAAALIH
AQcAwIXvji98aO2GquSyq6fT2dU+3ZakYX9wv2HYPGnWWE2BaOu2kqkxwYjZ+8EhQ8r0qxIJb/PW
kqkdPcZFItHmEyO9vY4pYz3ilVXKVU0aHp3RZ1MoFG1vtXR32WNTOoCQhKWqUr6iUUPz5/wxFw5F
enqc3R22QHCamV9ldF2dqqxclvl8LgBA0g391R/misZi1id++Le9752hAAAAsgoBBwDABW7dxqpb
/+2K5LLXNGT+YN90WwYD4X17DQ77pPKc+nLZhk26lLld47F465nRtlZrSkhRViZbv1E7Q6eGkRHv
0Q9MiTlZJl1RJqfJXpTKjGYeiURinR22znZbuila42V6WeOqQpF4zuUwyMPv7LD3dDumm/lVpRbU
1auLS6QUAMxFSrrxu6feeP3vhykAAIBsQ8ABAHAh0xTKxktvRAM+ZtqUWPrWu8cT3PveoM83cR6T
+IrGghUrNSlbkiDg0AGjxeKfGFKw2dSatUWV1UpqGuFw9NSJkf4+Z8p6Lpe9slFTXaPMpPxnLBbr
7XG0tVqCgTSPQqsVr1pTIJMJqDnyesMdrZb+ftd0E1UWacX1Deo5TeYCAEk8sbTs6uvH042f/uil
Y+81UwAAAIsAAQcAwAWLw2E/9sS/jZXeiMcMe96JhUJpt7TZ/Pv3DE4cbELShk1bSqdOgGK1+A7t
N6QM3xCJuVsvLp1hWMqw2XPkA1NwyqCP4mLJ2vVagTCDD6N4fLDf1XJm1OeNTL1QpRKsXlOo0sw5
gHA6Am2tVsOQa9qZX/XS+hXqeYQmAEAl0g39tR/mCMb+bZJ0469/2VdZNM+pmgEAAGaGgAMA4IJ1
x93XNawsSy5bT58MjI6k3cxkcB86aJjYsYPHY1+8rVQ9pcNCR7u15dRoSieHIq34oi3F0xXyDAWj
J08MDw64Utbz+ZwNG3XaYgmVAZPR03J6xOVMk87I5PzGVRpd8ZyHjZBMp7XFcrbayJSZX9lURVVy
5tdMZ3IBgBRp0w0KAABg0SDgAAC4MG3aUvup2y5PLvtHh63NJ9Ju1t1tP3nMPLGFLxJxt12ql0on
NezD4ejhQ0azaVLxUXKdxtUFdfVqahpDg66Tx4endtwoK5etXVeUyeQmblfw+FFzYjhMKnI/VzZq
mPlWWLOPbZnIYfefOW0xTy6kOo7msStrlDW1Sj4fH5EA84d0AwAAlh6+vQEAXIA0hbJHf/ivyeVo
MGDc8w5Fpaku0XxquLPdPjHdUCoE2y4tTZl8xOkIHNg/lDI2RMDnbL64RD3NqJBQMHLkA9PUEEEg
4GzYpCvSzt5xg0QqZ1osPZ32qfebz+fUr1BXVSvmOo8JiTZaz1hMxvTRhkDIra1VVVYruJj5FWBh
+EpV6Y5rOYKxssFINwAAYGkg4AAAuAA9+sNbpbKxpoVx7+5oILUHRCwaO/yB0TDkmbhSqxNv3lrC
4Uxq3vf1Ok4cM6dUJtVohJu3FvMF6WcqGeh3njoxnDJ9LFFeIVu9NoOOG/F4X5+zpXl0atcPEj3U
1qtq61RzzSCYXhstlpQeKOMkUl5dvVqPmV8BskFUVFxy2VUs7tiXTKQbAACwZBBwAABcaD5xy7bV
ayuTy/bWZv+waeo2B/YNDQ/7Jq6pqVWsXquduCYWix09Yh7sTymfEa9foVm5UpN20hO/P3zsA9Pw
iC9lvVDI3XCRrrBQTM3GbvOfODpsdwRS1rPZrMpqxYoVanqOI0ecjgCJNkxGT9pLpTKa3GZpmWyu
41wAIC1Zda32om0Ui8kKyXvIj773f6++jBlhAQBgiSDgAAC4oBTplP9574eTy0G7dfTEkanbmM2e
lHRjzbrC6hrVxDXBYOTA3iGbbVLQQNPsizaXFGrT5xR9vY7mkyPhcErHjXhVlXLVmgIud5aOG6Fg
pPnkaH+/Y2rJT61OvGadVizmUXNBoo3WMxajwZ12hhSplG5YqS5DtAGQPerV69Wr1iaXA/7QNx/4
3cH97RQAAMBSQcABAHBBefh7n6T5TBAQj0aY0hvxNKU3JOJzBUQ5bOqiraW6ybOZuJyBfXuG/P5J
RTeUKv6Wi0uFwjQpQzAQOXLYNDyl4oZIxL1oc/Gss7eSn3l7uhwkjEiEI5PiBomEt3a9trBo9q4f
EzHRRovFaExGG6n5hUTKW7FSU1oqS9sJBQDmg8XSbt0uq6hJnnPY3V+6+zdd7SYKAABgCSHgAAC4
cNz8qUvGB6dYTh4Ne9xpN5NI6S0XF586MSIQctet18oVgomXmoyeDw4MRSf3wygrl23YqE1bosJk
dJN0I5xacSNeXaNa1VTAma1YxuiI9/hRs8cTTlnP5bIbVqhr6pRzqovhcgVaT1sMhmmjjYYVmrIy
RBsA2cTicku2XynSlSTPGoYs997562GTnQIAAFhaCDgAAC4QxaXqO79wfXI5YB21t7XMtHGJjPyl
ro3Hz7SMtrXaJq4jUcDqtUVVNcqpNxIOR0+dGO7vSynSQYnFvE1bilUqITUjvy908viIMU11jHiZ
XrZ6TRFfMIcPKSbaaLEYhqaJNiS8hpWINgCyjyuWlF52Na0Ye4toOzP45bt/43b5KQAAgCWHgAMA
4ALxyA8+NT44xbTvXWqOIpHoof2GlNocNM25eFtJ2jEmdqv/0EGDzxeZvDpeXaNctbowZSqWFNFo
rKPN1tFmiaZOtELJ5fS6DTqVepZwZKJEtGE1DLmmHZDSoCnVI9oAyD6RrqR42+Vsmp88e3Bf6zfu
+10oFKEAAAByAQEHAMCF4OZPb1/RqE8uW04em25wynS83vC+9wdSxomQrOHi7WVTi27EYrG2M5b2
NltKfQ8Bn7Nxc/Gs9TIMQ+7mk8NTkhGKR7MbVxVUVSkyr/rpdgVbWyxD00UbyV4bJNpAGVGARaBq
XKNZvS45YQrxxxfefeoXr8XT1f0BAABYGgg4AADyHjM45e7rksuJwSmn53JtyjLqO7BvMBye1Cwp
LZVuvEjHntIRw+MOfXDQ4HAEU+9DsWT9Jh1NzzRVCrnusSMmiyW17zrJHyqr5I1NhTzeLDOtjCPR
RlurdXDAmT7aEPOYGVLK5Yg2ABYDi8st3na5uGQsVA0GQo9+60/vvTO3dx4AAICsQ8ABAJD3zg1O
iUXnOjilu9N26sTIxGyDZAKNTQV19eo0G3fZTp8cSRlXwuOx164tKquQU9MLh6OtLaPdnY6pv+2q
1ML1G4pkcgGVGY872NpiHRxMH22IE9GGHtEGwKLhSaQll19NyxTJs2aj/f4vPtfbM0wBAADkGgIO
AID8dsutl54bnHLiaOaDU2Kx2NEj5sH+SSVCeTzWlotLCgolKRsHA5EPDhlHR3wp6zUFwk2bi9PO
HTsmHu/rc7acHgkGUuttCITcptUFZfqZkpGJmGjjjGVo0J3oAp8m2qhfQaIN2ZxmXQGAOUkU3djB
psemmj76QedDD/zO4w5QAAAA5wEEHAAAeay4VH3H3R9KLs9pcEowGDmwd8hmm9QskUnprdvLSFKQ
snHaiWDZbFbjKk1tnWqGkhl2m//E0WG7I7Xxw2KzauuUDSs0XG5GYQQTbbRahwZcaUf3I9oAWAos
lmbNBtXKpvF48Q//s/vpX76OohsAAHD+YK2p0FMAkDsSbqZFB+aEfONcpC76RQqhTERTcH546Me3
1TSUUYmZU/peeynsdmVyrXA4untXn8c9qaSoVifetLk4pQpGLBo7eXy4t9eZcgsyOX/z5mKpnD/d
LkLBSPOpkf4+59SuFlqteM26IrEko6MoEIicOT1KbidtG0ok5jY0aPQViDYAFhdPItFdcoVApUme
DfpDv/nZ34/ub6MAFpPR6vUGF2VSnsX7muSJRCkAyB304ACAuQmFY05vaMTpp5ackOYWyAUDox5q
ybFZVLVO3ml0UrlQUSg12X3BcOp3ppp6XTLdILxGQ4bpBsVUFfWnpBsrGjUrVmpSNvN4ggf3Glzu
0OTV8bo69comzXSZAvnW2N1pbz1jCYdjKemGWMxbt0E76zQrSSSF6WizdnXao9E02YZIxG1YqUGv
DYAlIKusLtq4lcUbCyV7u80P3f/CQL+Fmq/KIpnB6glFYtSSK1aJ3f6Q2x+mlpxaKiANaosrB8N5
JAKeXEwbrF5qyfE4bH2BpNuc6ccTAMACIeAAAMhXhkGr2WjX3oNqxAAAEABJREFUFivJsqSsXNmw
KsMhKiqVgMthRRLBAYfDumhLia44tejG0KDr6GFTSrggEHI3bylWa0TT3fLoiPf4MXNKekJwuaz6
Bk1tvTKTPCIajfV2O1pbLSmDYpJItFG/Ql1eIUe0AbDYWFyudvMl0vKq8TV//cu+n/7oJQoAAOC8
hIADACBf+X2hL9/9m6d/e7dcwfSJKFh/UcTvc/f3zHpFvoB78fayw4eMTJeKjTqpdNJoEZIvnDhm
7u9L/cFNXy5bs7aQR6f/4AgFoydPmAcH0pQ4LdPLVq0umKkQ6bh4fLDf1dIy6vOl6ZPMRBsN6vJK
RBsAS4GvVBdvv4InkSbPOuyeR775x8MHOykAAIDzFQIOAIA8Njgw+sW7nnn6+S8IhExIobv40mgw
4DMbZ72ipkB03Q01U9e7XcED+4Y8nkldMDgc1oZNutIy2XS3NjToOnl8OBhMHUQjk9JrNxZpNBmN
STGbPC3NI05naOpFNM1pWKGqqlEi2gBYEixV42pN0zrq7L+4Y4e7Hv7GH+22TCdpAgAAyAkEHAAA
+a2rw3T/l577yS9u59E8isUuueyqwV1vBCwj1Nz19TpITpEyLIWEFFsuKZFI0tcTDQYiRw+bzObU
od00j72isaCqWsFiz17FzWEPnDoxbLGkKezC5bKqa1V19aqU6qcAsEh4Uplu2+Xj9USjkeizT735
v/+zmwIAADjvIeAAAMh7x4/0PPTA/z72k39js9ksDrd0x7UDO/8Rcjoyv4VIJEZyCsNQ6s+zVVWK
1WsL2Zz0/SZIIHL65EgonFIpI15ZpWxcpaH5s3/EeDzBlmaLYcg1dbIVcr6yStHQqBEI8FEFsCTY
bPXKJtWqtSz2WJ5oMti++cDv2tsMFAAAQD7At0YAgAvB/j2tP3z0xYe+8y9kmc3jlV153cCbr4S9
GfUndzkDB/YZvN5Jw1K4HNbGi3TFpemHpfh9ocMfmC2jvpT1Uim94SKdSiWkZhMMhFvPWPp6nDGm
v0hqulFSImlcXTBdtxEAyDq+UqW7+HJarhhf8/JfD/7ip/8I+EMUAABAnkDAAQBwgXj9H0eUKvF/
3nsDWeYIhGVXXdf/5t+jgVmmJOzttp86MRyd3AlDLqe3bCsVi+k0V4jHu7scLadHI5OneGSzqLoG
dcNK9axlMiKRaGe7vbPdGkk3/6tKLVy9tjCTiAQAsoLFZmvWbFA2NJKl5BrLiPORb/3x+JHZKxYD
AACcVxBwAABcOP74wnsajfzmT20ny1yxpOyK6/rfeiUeDqfdmCQUhw8ZTUZPyvqq6sSwlHQ5hdcT
Ilex2VJDE7mcf9HmYql8lg4XsVist8fRdsY6tRwpIZPzV60q0E6ZsBYAFo+wsEi7+VKeVDq+5pWX
PnjyJ3/3eYMUAABAvkHAAQBwQXnyib9LJILrP7KJLNMKZdnl1w6+83o8mhooOJ2BQ/sMnsnDUng8
9oZN2uKSNMNS4rF4R4e1rcWS0teDw6YaGjV1depZionG40ODrpbTlpSBMEkiEXfFSk15hZxizV6R
FACygk3ThesuklXXja+xjLp++MhfDh1opwAAAPITAg4AgAvNDx99Ua4Qbbu0kSwLCgpLLr1y6N23
SMQwvoHfF96zeyClOKhCKdiytViUbliK2xn84JDR6Uz9RVelEmzaXCyW0NSMRke8p06MTL06xcz/
yq5vUFfVKDkczP8KsGRYiroGzer1bPpcr6vX/3Hkpz9+CR03AAAgryHgAAC40MTj8Yce+N+f/PI/
1m+sJmdFulLdxZeZ9r07voHTGUhJN2pqlavXFk29qVgs1t5qa2+1xCaXy+By2auamFlgZ+5zQXZ0
+uTI8LBv6kUk0KiuVdU3qHg0PokAlo5AXaDdfAmtUI6vsVndP/jO/zu4Hx03AAAg7+FrJQDABSgS
jt7/xeeeef4LNfXF5Ky0vCoS8I8ePZS8tKBALBRy/f4IxQxLYW28qESXrvKFwx44fMjodqfOoVBU
KFq/SSsUzdRxw+cNtZweHRxIN/8ri9KXy1Y2FghFPAoAlgpHIChYd5GssmZ8TTQa/f9ePPDr/34D
HTcAAODCgIADAODCFAyE773rmad/+wV9eQE5q6xvjPp8ttZmsszhsrdfXtbSbKHi8VVrisTi1KAh
Fo21tIx2ddjjkztu0DR79ZpCfYVipv0GI22t1p5uR5zp9ZGabpAkZdXqQql0llEtAJBNLBZ5B1Cv
Wsumz/3T6243fOsbfxjoG6UAAAAuFAg4AAAuWC6n7947nn72d/dqCuXkrGbdpkgw4OrpJMsSCX/z
1pK017JZfIc/ME2tBlpSKlm3Xkvzp/3giEZinR22jnZbygyySUqVYM3aIpUa878CLClBQaFuy3ae
VD6+xjLqeuYXr3Ye6x4wOSkAAIALCAIOAIALGWnJ3HPHM0//9m65QkzOajdvI6fJjGOqSCTafHK0
t8ee0vOCz+ds2KibeQLXgX7n6ebRQGLYSwqplF7VVKArkVIAsIRIqFGwbqOktHx8TTQSffHPe599
emckGK4oklEAAAAXFgQcAAAXuMGB0a9+4dlfPXsXX0BTLDbJOKLBgNcwmLLZyIj36AemRGGOSelG
ebl89bpCHo8z3e27nIGjR8x2W2DqRQIhd2UjM/8rC/O/AiwhjkCoWb1eXl1L/smPrzx1ovcH3/nL
0KCFLHPZ+CcJAAAXIAQcAAAXvrbWofu++NxPfnE7j+aRBk/x9iuGdr/pHzYnLw2HoyePDw/0u1Ku
JRRyN1ykKywUT3ezoWCkpXm0t9cxtdYGj8eqa9DU1GL+V4AlxeLx1CublPWrWNxz3/FGhh2//Okr
77x1kgIAALigIeAAAFgWjh/peeiB/33sJ//GZrNZbE7pZVcPvPVa0G41Gz1Hj5iCwejkzePV1crG
1QVcbvqOG/F4vLvL3toyGg6nVhIlN19do6hv0NB8DgUAS4bNVtTUq1et5QjOVbrxevx/eOG9P//h
PRJHUgAAABc6BBwAAMvF/j2tP3z0xa9/+yYm4+Dy1BsveekHvx7qs6dsJpHwNm4uVqmmrQY6OuI9
fszscYenXlRcLGlam2ZaFgBYVFJ9pWbtBp7kXFmNcCj8/7144H+e2+Vy+igAAIDlAQEHAMAy8vo/
jpDTh77zL12Hz/zj538OelMLZ9Q1qFY1FU53db8vdPL4iNHomXqRTEqvWV9UMP14FgBYDIKCwsIN
WwQqzfiaeDz+1uvHnv7lGyPDDgoAAGA5QcABALC8kIxDxIkHjx1LWa9Q8Dds0skVgrTXikZj7a3W
jnZrbMoMsDya3dhYUFmlYKFsIcASEqgLNGvWi7ST5ns+dKD9lz99pbfbTAEAACw/CDgAAJadvW8e
3VQwKYxYtaaork453fZDg67Tp0Z8vtQx/OQmqqoVK5sKZphjBQCyTqTVqVetExZqJ67sbDP8/Cd/
P3G0hwIAAFiuEHAAACw7o/64IxhX8Jn5TUoaym+451+EvNjArteoKd0zXM7AsaPDNqt/6o1oNMJ1
G7RSGZ8CgKUi0pVqVq0VFEwaR0aijd8++/b7u09TAAAAyxsCDgCAZSdGsQ6OxEsl8U99/rrrP3VF
cmXJ9isM7++i4vHk2XA42tI80tvjPLviHLGY17S6oLhURgHAUhGXlKlXrRGoEW0AAABMCwEHAMBy
FImz+tzUfz25U1tXvn5jNcU0n/S6iy8z7Xs3Hov39jjOtIyGQqkdOrgcVv1KTW2dks1mUwCwJCRl
5erGNfwJZUSJDhJt/OatPe+2UAAAAHAWAg4AgOUrEo7e/8Xnnnn+CzX1xeSstLzK0D7wzu/fdrlD
U7aN68vlTasL+QJ8cAAsCTZbVlmtalhFyyfVx2lvHSLRxt73zlAAAAAwGb6nAgAsa8FA+N67nnn6
t19Qinm7fvtK2/5TU7dRKgRrNxQpVUIKABYfm+Ypalcq61ZwhKKJ6xFtAAAAzAwBBwDAcudx+X70
nz+rkMSjodR5UgQCzqqmAn25nGJhCliARccVS1QrVsmrallc3sT1bWcG/+fZtxFtAAAAzAwBBwDA
sqYVUisVlIgXjk4elcLhsKtrFQ0r1FwupoAFWHR8lVq9crWkrJxiTSpwc+hA+5//9/3DhzooAAAA
mA0CDgCAZUrMjTepWBpBmq4ZtZsbr/r3G9wth31mIwUAi0lSqlc2rBIWaieuDIfCb71x4o//+25f
zwgFAAAAmUHAAQCwHNXIqAZFmplQwizup775r9XrV5BlmeaqwbdeC9gsFABkG5um5dX1ipoGnlQ6
cb3b6Xvpbwde/NNem9VDAQAAwFwg4AAAWHbkvPjUdCMUjXc44/2ekPt3B364po7D4bA43NIrrh14
69WQ00EBQJYI1AWKugapvpL8E5u43jho/X9/ev+Vlw8HA2EKAAAA5g4BBwDAsjO1YGivO9bhoMJx
5oL9e1q/+60/f+cHn6aYH5n5ZVde1//G3yM+LwUAC8DicGSV1YqaBr5Kk3JRS3P/n37//nu7muPx
OAUAAADzhYADAGDZcYRYQ554qYSJMyyB+Glb3BOZlHm8/eYJpUryxfs+SpY5AmHZldcPvPWPaCBA
AcDc8aQyRd0KeWUNSQwnrg8Fwwfeb/n9/77f2jJIAQAAwIIh4AAAWI5O2Khhf8wfZcIO8tPy1A1e
/NNeknF85rNXUkzzTFp2xXUDb78aC4UoAMgQiyUp1StqG0Ta4pR/ZYYhy0v/d3DX60dpihqyoNYG
AABAdiDgAABYpkx+1swb/PpXb5SVqHZcu44s0wpl6Y5rB99+LR6NUgAwI55UJq+uk1fWcISiieuj
0eiBvW1/e3H/BweYaV/FfC4tFVAAAACQJQg4AABgWk89/jLN5227fBWVqIxYcumVQ+++RaFMAEA6
LB5PVl4pr6oVaIpSLrLb3P946YOX/u/gyDBK9gIAACwWBBwAADCteDz+2Hf+3yOPC9dvrCZnRbrS
4m07jHvfoQBgApFWJ6uslZZVsLip36xOHe/524sHdu9qjkbQ+wkAAGBxIeAAAICZxKKx+7/43C9/
feeKRj05K9FXFG26ePjwfgpg2eOKxPLqOlllDU8iTbnIanG9+eqxV14+NNBvoQAAAGBJsNZU6CkA
yB0Jl0MtAvLDO4vFohZBgVwgEdChXPwUyWGzeBxOIByhlhyLYgn5HH8wkpOxGUKaGwxHY7kYGMLn
cciOI9GYSCL4wZO360rHpre0nj5hPXWMAliWWByOpKxcXlU7tXpoNBI9erDj3Z3Hj33QGY/N8m+W
vKdxOWzyr5tacuQDQkhzfMEcvJ1S58d7GrXkeFw2OVZCkRzsmstmczisnBxpbBaLPOf+0DyPNKsr
EFicu714X5M86KsFkFPowQEAc0O+GpIvSXZPDmYM5fO4CjHL5s7BrslXNCFfbHXnZp5UrVLs8oVy
EiqppQLy5dIbCJOn/ct3/frJ3/xnoVbBrF+1NuLzOrvaKYDlg8USa8hu2F4AABAASURBVIulFdWS
0nI2j5dyYW+X6Y1Xj779+nGX05vh7ZF2vkTIy8l7GofNFihFthy9p+lUYoc3mJOUQSMT+oLhnCQ7
MhGfNKid3iC15HJ4pJEIr1A+/yMtnIuDBADyGgIOAJibeIwi30r9oZz8QMEiv/jlZNfsxM88OXrU
zA9NJGXIyY9vJM8KR8Ze7iGj/Quff+qZ//mCUsX0xi+66OJYOOzu76EALnTCQq2svEqir+DwUyc9
cTt9b+08/trLR9pah6g5IsmpSMDLyRsLl820G3P3nkaRN7Sc9GUg72mhSG4+wkT8GAk4crJrkmeR
B56TXfM4cfKC5+pIA4BlCAEHAABkymiw3XvHM8/89gsiCWnmsXQXXxoNBnxmIwVwIeKr1CTXkJZX
cUXilItisdiRQ52v/v3we7tPR8JovAEAAJwXEHAAAMAc9PYMf+WeZ598+g6az6NY7JLLrhrc9UbA
MkIBXCh4UrmsslpWXkkWpl565vTA2ztPvP3GcZvVQwEAAMD5BAEHAADMzelT/V/7ym8ff/JzHA6H
xeGW7rh28O1Xg3YbBZDP+Cq1pLRcWlpOK5RTL+3tNr/1xom33jxmMtgpAAAAOC8h4AAAgDk7fLDz
u9/688Pf/xSLxWLzeKVXfGjgjX+EvW4KIL+wWMLCImlphaS0jCuWTr3cOGTd9dYJEm30dJkpAAAA
OL8h4AAAgPl4+80TEongvm98nCxz+IKyq67r3/lK1O+jAM57LDZbpCuVlurFpfqpdUMJy6jrnbdO
7tp5oqV5gAIAAIA8gYADAADm6aW/HtQUyP/tP64iy1yxRE8yjjf/EQuFKIDzEpvmiYvLpKUV4uIS
Fpc3dQO30/fuO81vvXni+JHueDxOAQAAQF5BwAEAAPP37NNvyhWif77pYipRmpGpx7Hr9XgkQgGc
N1hcrlhXoqhtEGlL0m7gsLnf3X36vXeaDx/spAAAACBvIeAAAIAFeeKx/0+plFx+1WqyLFAXlF52
9eDuN6lYjALIKZK4SYpLxMVlwiIti82ZuoFhyPLeOy0nDrV1thpGnX4KAAAA8hwCDgAAWKiHv/GH
H4v5F22tJ8vCIl3J9isM7+2iKPTwhyXHZosKteKSMklxadpJXomuDtN7u5vf3326u9NEzqqkfA6b
TQEAAED+Q8ABAAALFY3Gvn7fC08+fUdjUzk5Ky7RF1108fAH+yiAJcEVicTFZeLiUrG2OG1xDaL5
ZB8JNXbvOmU2Yp5XAACACxMCDgAAyIJgIPzVe5596rm7K6u15Ky8pj4aClpOHKEAFgtLWFCQyDXK
+EpV2i2i0WjLqf4De9sOHGjrajdRAAAAcEFDwAEAANnhcQfuueOZ535/b5FWSc6qVq6O+H2O9jMU
QPawaVpCQo2SMrGumE0L0m7jsLsP7u84sLf14P52rydAAQAAwPKAgAMAALLGYffc8/mnn/mfLyhV
UnK2cMOWWDjs6sHMFLAgLC5XWKAVF+lEWh3TWYOVpmRGPB5vOzN4YF/bgb1trS2DFAAAACw/CDgA
ACCbjAbbvXc889/P3S2VCclZ7eZt0WDAa0CDE+aIzRZqCkUk1CjSCTUFVLppUAi3y3/4ENNZY//e
NqfDSwEAAMAyhoADAACyrLdn+Mt3/+a/n72L5vPIj+3F268Y2v2mf9hMAcyCJVCpRYmeGsICLYs7
7beUrg7Tgf2tB/a2nT7ZF4thvh4AAABgIOAAAIDsazsz+LWv/Pbxn3+Ow+Ww2JzSy64ZeOuVoN1G
AUxByxWJUKNYVKhl0/zpNvN5A0c+6Dq4r23fnjNWi5sCAAAAmAwBBwAALIrDBzu//Y0/fO9H/8oi
uNzSKz40sPPVsNtJAVAUTyJhEo0i8qflCETTbRYKRU6f6j92uPPYke6W04PRSJQCAAAAmAYCDgAA
WCzv7Wp+4od/u+8bHyfLHL6g7EqScbwS8aFQwvLE4iuVQk2RsLCQnHLFkum2i4QjrWeGjh7uIqHG
6ZN9JOOgAAAAADKAgAMAABbRS389qFRLP3fHNWSZKxKXXXl9/5t/j4WCFCwDLA5HWEDijEJhQZFA
Xcim6em2jEWj3Z3mDw52kFDj5InegD9EAQAAAMwRAg4AAFhcv/31W2q19MZPbCXLPKmU6cfx9mvx
cJiCCxGHzxcy854kQg2lmmKzp9syHo+TUIMZfnK029xjHrF6XD7kGgAAADB/CDgAAGDRPf7Dv4kl
gqs/tI4s85XqssuvHdj1GhWLUXBBoOVyoUbLjD0pKOJJZDNv3N87cvRI57EjPccOd7mcvuTKYpWY
AgAAAFgYBBwAALAUvvutP8nloou21pNlQUFhyfYrDO/vIj/iU5CHWGy2QK1JFNQoEhYUsmnBDBuH
QpH21qHmk/3NJ3ubT/Y57CjCAgAAAIsCAQcAACyFWCz+4Ff+5+dP39G0poKcFZfodRdfZtr3LgV5
gs3jJ+MMUYGWr1KzOJwZNnbY3YlEo4+ctrUOhVEoFAAAABYfAg4AAFgi5Jf8r97z7DO//UJltZac
lZZXxUKh4cP7KTgvsXg8oVrDV2oEao1ApZ557Ek8Hu/rHW4+0d98qq/5RN/QoIUCAAAAWFoIOAAA
YOn4vMF77njm17/9QnGZmpyV1zaEfV5by0kKzgMsLjeRZTBxBjnlSUmiwZph+4A/dKZlMDHwhOms
4fUEKAAAAIDcQcABAABLymH3fOGOp5/7/b1KlZSc1azZEPH7XD2dFCw5JtFQJRKNZB+N2RINYnTY
0XwqMfbkRF9HuyEWQxUVAAAAOF8g4AAAgKU2Muy4945n/vu5u6UyITmr3bwtFgl7BvooWGSJRIPp
ncFPnNIk0WCxZ74KCaTaWofazpC/QbJgGXFRAAAAAOclBBwAAJADvT3DX777N7/89Z0CIU3a2MUX
Xz4U2ukzGynIKp5Ewleo+AolX6HmK5U8iXTWRMPt9DGJRlsy1BgaNtkpAAAAgHyAgAMAAHKj7czg
/V967me/+jyHy6HY7JLLrhp867WADcUp54/F5SayDBVfqWJO5Uo2Tc96La/H395mJFmGzWA9eLir
r3+UAgAAAMhDCDgAACBnjh/p+fY3/vDdx25ls9ksDrf0imsH3no15HRQkBmeRDqWZZBcQ6liOmjM
VkSD8PuCne0GpoMGM/ZkcKB/LFSqLJIZrR4KAAAAID8h4AAAgFx6b1fzDx998aHv/AtZZtP8siuv
63/j7xGfl4IpmA4aiThDwPTRUPLlShZv9g4aRCgY7uwwtbUOJked9PUMx+MoDgoAAAAXGgQcAACQ
Y6//40hBgfzzd3+ILHMEwrIrrx946x/RAOYcpXhSGZNoyJOjTpQZdtAgzEZ7V6epp9vU1cGcDvSN
YroTAAAAuOAh4AAAgNz73fO7CovkN35iK8W06qVlV1w38ParsVCIWjZYbDYtV9BSOXMqk9FScipn
cTP6mPa4/T1dpu4uc3cnc9rVafT7ltFTBwAAAJCEgAMAAM4Lj//wb2KJ4OoPrSPLtEJZuuPawbdf
i0ej1IWIIxCS/GLsL5Fr8CSSDHtnRCPRgf5RpoMGiTO6mVBj2IyqJQAAAAAIOAAA4Lzx3W/9SSSi
t13aSJYF6oKSS68cevctKt+rRbBYTCnQc70zmFCDTfMzv4HRYQcJMno6zV1dpp4uU2/PCMk4KAAA
AACYDAEHAACcL2Kx+EMP/O8vnrmzaU0FOSvSlRZv22Hc+w6VP5g6oHJlol+GnBlmQk4lUorNyfDq
0WjUMuzs7DT39w7394/094709Y54PShHAgAAADA7BBwAAHAeiYSjX73n2f/+zX/W1BeTsxJ9RdGm
i4cP76fOPxyhkIQXPImMJ5XxJBKaLEikHIEw81vw+4ID/aP9fUyQ0U8WeoaNBmuZStxlclIAAAAA
MEcIOAAA4Pzi8wbvveuZ5//3i9oSFTkrr22IBAPWU8eoXEmMMSF/Z+MMaTLLyLAC6Dib1T2WZfSN
JBem1s7gsDMqwwEAAAAAUyHgAIC5YbMpAc1RSedQQSBbeBw2h83Oya5ZieqPOdk1xTznLLmIjsRi
1JKjuRwWi8XhLHmrOxZ99IEXvv/zzyk1MnJOvWptxOd1drVTi4xkFrT0bI8MMZNlMNGGWEKx2HO6
nVg0Omy2D/ZZhgZGhwZHB/tHh/pHp440mXpEsVnMsZazI41FKcT8nBxpPC5bLOByOTnId4Q0lzzt
OXnOyb8v8pBzsmvmSMvte5qYjuZi6mLyaksEPHK8UUtOSHOo3B1p5AM0J7tmPkIW8KhdvlAkiimu
AWAOEHAAwNywWPiFGZaCddT56AO/+97PPyeWMoM+ii66OBYOu/t7qGxg8/g8qZgnknDFEt7ZP7LM
4QuoOQqHImaTzWywmYw2s9FqMthNBhtJN1AHFABggRJJHAIOAJgDBBwAMDfRaDwQitrcQWrJkR9a
+TxOTnbNTvyonpNdEzIh7fSFguEcNJj5XI4vGCF7p5acSkL194188T9/88tf3ykQ0iRb0118aTQY
8JmNmd8IRyDkicVckSTZEYNZZk6lbB6Pmjuvx28Ysg0NWgwGq2HQahyyDg1aR4azOUUrh81SiHN2
pMlFfIc3GIrkoAeHgMf1BiKunBxpUvK0s3PynIv5XC5HkJNdc3N9pDm9oVwdaZ5A2O0PU0uOJWV+
IMjJcy4R8Mh7S052TXYsE9G5OtIAYBlCwAEAAOevtjOD93/puZ/96vMcLodisUsuu2pw1xsBy0jK
ZlyRKNkFg0kxmDgjsSwSs7jzCTIIp90zMGAxMBGGhQQZhsSfw+6lAAAAAOB8hYADAADOa8eP9Hz7
67///o9vI8ssDrfsimstp46zuVyeRJromiHmSWTUApiN9qHBUaOBOTUYbEaD1WKyS3icQYuHAgAA
AID8gYADAADOd++9c/qx77744Lduopg6oLyC9RdRc+T1+EeGncNmu9nsGDbah0ecZpN9dMRhMtin
bizic0nAQQEAAABAXkHAAQAAeeCVlz6Qy0V33fvhmTczk/DCzPyZmPzCZTLYRkedRoMt4M9BcQcA
AAAAWEoIOAAAID/84YV3ZTLRp/9th9PhNRqsVot72OxgOmWYmNOREefosJMCAAAAgOUKAQcAAOSN
p37xGvmjAAAAAACmYFMAAAAAAAAAAHkOAQcAAAAAAAAA5D0EHAAAAAAAAACQ9xBwAAAAAAAAAEDe
Q8ABAAAAAAAAAHkPAQcAAAAAAAAA5D0EHAAAAAAAAACQ9xBwAAAAAAAAAEDeQ8ABAAAAAAAAAHkP
AQcAAAAAAAAA5D0EHAAAAAAAAACQ9xBwAAAAAAAAAEDeQ8ABAAAAAAAAAHkPAQcAAAAAAAAA5D0E
HAAAAAAAAACQ9xBwAAAAAAAAAEDeQ8ABAAAAAAAAAHkPAQcAAAAAAAAA5D0EHAAAAAAAAACQ9xBw
AAAAAAAAAEDeQ8ABAAAAAAAAAHkPAQcAAAAAAAAA5D0EHAAAAAAAAACQ9xAnk4/NAAAQAElEQVRw
AAAAAAAAAEDeQ8ABAAAAAAAAAHkPAQcAAAAAAAAA5D0EHAAAAAAAAACQ9xBwAAAAAAAAAEDeQ8AB
AAAAAAAAAHkPAQcAAAAAAAAA5D0EHAAAAAAAAACQ9xBwAAAAAAAAAEDe41IAAHPBZlMCmqOS8qkl
x+OwOWx2TnbNIv+jqJzsmmKec5ZcREdiMWrJ0VwOi8XicFjUkhPSXDaLlaMjjcPl5OZIIw+ZHGs5
O9JYlELMz8mRxuOyxQIud5kdaeTfF3nIOTvScvueJqajsTi15MirLRHwyPFGLTkhzaFyd6TxcvSe
xnyELOBRu3yhSDQHxwkA5C8EHAAwN+SLKUkZSJOAWnIcNot8Kc/JrpMBh4jm5uR7FnnUfB6HF8/B
N3Im2mCe9Rw85+TrOCtHL3fiSKNyc6QlDrWc7Dqx99wdaWwWaYMlW91LLNdHWo7e0xi5O9IoSsDj
xuI5eEMlH2E0ecnZOTjSuFx2rv51c9lEbo605D/qee/aG4hEolEKACBjCDgAYG4ikbg3EB5x+qkl
R74hFcgFBquXWnLka2m1Tj6Ui10TFYVS8oQHwzn4kqdTinzBiNMXopacSsInDd6cHGkiPlctzc2R
Rlq8lUUyQ46ONLLrYQf5wTQHPTiKVWJPIOzKyZEm5ZP27mgujjQxn6vM0ZFG2toVy/VIc/tDbn+Y
WnLkXYU09i2uALXkJAKeXEzn5OUmaZK+QJKrIw0AliHU4AAAAAAAAACAvIeAAwAAAAAAAADyHgIO
AAAAAAAAAMh7CDgAAAAAAAAAIO8h4AAAAAAAAACAvIeAAwAAAAAAAADyHgIOAAAAAAAAAMh7CDgA
AAAAAAAAIO9xKQAAAFgSdP3HfvG//9nIn2GTgZ0PPPSoyUnRZTf99zNf3ERPvjTkttjMvYdfe/53
L++3hyZfprr2oT/81w7pDLcdPPnjm7/6ct/EVTztxm03fuTadauraypVfCrksZhNvYMt+3a/9ua+
M8bw2FbS6juffebWBorq/es9//rUcfekW5VcfNdvn/q4jqI6n7/jnp93e6gFoYtXXHnTDddfvKam
UivlU0GXzdzX3fLOP/7yf/u73FM359X8+xPPfGklP/Hofv6vD77YHp7x5nk1O6698SPXrFtdU64h
z63HajAbu0/v+7+//uU9f2jK1pKNn3vmuU+WM4u29791x3f+bg9Ne7+Vm2/6zE0fWlNboVfLKLdh
YKDv5Nu/T/MyAQAAwOJBwAEAAJAvaKlGK9X80xc3bdv8s4e/89vWhaQJtHrNZ797/63btBPXSTT6
WvK3adv21d+742vvmpe0dc5b+Yn7H3pgR/mEAIgvU5WvJn9ryqk77vntYOrdobXrtunHNudXb25S
vdw+PN1dpos33vnoAzdvUk1YJ1GX1JC/plpJ/+nH9lhT749+26bysWVV47YVkjf229LeOl105Td/
+MhH9eMrpCX6RvK3cU3tt77++JvDyDgAAACWBgIOAACApeY+/OyTf+iaGk+ww96Y2Tdplevk73/8
1xZ3iIQPquLqxm07rtyk5VOqLV966D7jPT94c2oHgVDniz/7/b50LfGgvdN4dpkuu+67j9y6TcKs
Npw5tH//8VNmoUzD0hSW1G3cvk1PLTVe6fX3PPKty3TMsqf/8OHj+062WEMSdVntpk3T3R+6uHpz
veTsOUntthWqvw+nD2XUKz77o2/evPrs4z1y8vipbg+lKm9YseaSbU3pb127buO5/aqbNtVK9x+y
prnnK+966BvJdMPV9f6b7x7vpcq3XX7lthopX3/9dx/oNz74h+aZ+5UAAABAdiDgAAAAWGoeY9eh
3UdsU9Zz2KzKItmkVSFby5H9e8aCiXdf/u2fX//iDx//7Eo+pd1+0zb97le6UtvzIWvbyT27Z+k1
IFl9zc2JdMP6zvfu+dq7A4mtya4NVk8oEpPUb7yy3u5Zwo4HvKL1n/7PRLph2P39L//X6xNHmvz2
OUn9xZulaXqrqOq31TLPlsdkoHQlEvXqbbWad83GNDe/7ta7bmLSDU/L8w9//amTE+Mflbpo46Ur
TFMeLF28ZksFM0TI3WumK7X8kjWbK8WHrN4pm2269SOJMTKGN79++4/HXqk//PX3137pF/91rY6/
5sZbN+361n4zenEAAAAsPhQZBQAAyCPelhf/fMjCLPEr15RrqHnhaetXMkNTgmf+8vy+gSltb0/7
kZf/vtBqGnO6P7UfueUyNVkYeOl7P3t9Sh0NT/v+XUem9lUR125bwVzJcvIvL55kCnRoVmyvEE+9
dbp4202JDMJ9+NkfT043GCHH8XcOTS3woV29qYZJT8x7XnylK0gW9Ou26SVTbly78Z/WMa+C5/jz
fz50LlsJm3f/+S+HmT3pLr52XTEFAAAASwABBwAAQD4JWQaPGxNtdKlKJeVR8yItViZKV4Q9bir3
pDWbLqliFtr2vdbszfRa6prNq5mUxt2+7/j+w10usqht3FaTJoO4eEcig7AdfzFNmpMerSTpCVOx
1dJ6aN/J473M1fQbV2ilqZs17qhm1gUHDjZP7qURMrc0dzELshXb65U0BQAAAIsOAQcAAEC+CSZP
Q6HgPIs7kKsy/+EXNVZKqFyTVKxpTJQ6NbUfMWccuEgqN66rJP8NDRxuHTC2HuxjHlH5xo36KRlE
7aZEVBEcPN6X8bAbKVOylGLSk8OdxoFDzWayzK/ftq54cqLEV5UXJ6qWuocH3CmvRdjWNpwo2aHS
NagQcAAAACwBBBwAAAB5RUoa1Yn2srGr00rNS9h8uNXELGiv/+Y37/tIdW7b35LiFQXMHQiZ220Z
j4vh6betSaQiA8ePmENu85lTTAZBVa6ZmkHUViQyCMvAgCXTPEhVv2ldCXOXuva1mkPe/n2tzDOd
mKhl0lMlLdImRwm5zdYp0YzHak4+HFUxenAAAAAsBRQZBQAAWGqS4prNO6gpjfmwo6PVH5v5qjz9
jo9dybS9PQdffKUrTX8HWt2wZvuONLOohIzdx9vHKlnYmnfuOnXtratpSrPmxu8+c+VnD+/Zd3i4
37T/vWOtw8Fpdy7Vrrx4o2TyTdOr9QtrvfNI+z+RSXislox7WNDaxo01idKerceNJLYI9x85abpV
r+PXbNmofbF9woSy5zKIYWum3UN45dvWMBVPgwMtp5iBJ572wy2uay+VpU7UQtMSdeLBB9320JSn
LeS2e8hKPkVLVRKasqHOKAAAwCJDwAEAALDUpJtuf2jT1NWeQ9+/89k9/knraFXjxospd7JxTEsq
tt382W1SytPy++89/ve0U6XQtTc98MhNaS5w7/uvf//SzrHGubv1+S/dY3rg/ns/xMQE0spN11cy
d+jfH6Ksp/7x/M9/93qaop4Updl2139to7KNr5EkI5JQKON8o3jFpYkpTqzNhzsTsQXJIDot/6TT
0DXbVmhfHByvtUGTJy2ZQWR845RUv3J1YtpX48lDfUynj5Cl9VC759JNEvXqTbXSd83nOs7QVKKW
yTS3fi4IoQAAAGDxIeAAAAA4j8nW3PrdNRNXuE/99eHv/W5Xe8bFOKcRsna//LU7dz1/8Uc/fe2l
q9eMF+NQr/6n+5/btO6Br/7gzeHzts+BavW2xBQnns593cleHyFLN5NBaCTS+m21mp0D4xOazD1b
YNKTeuZqplOH+5OdPkK2zn0DwU0r+Zo1m+vFe/aPP/mZPUOh8/aJBAAAuKAg4AAAAFhqppcfvOPb
R2xT1nPYrMoi2czXla7++H33hzxfe+5Q+gIcnoPfveMb/5dpNuFp3/+Hb+//Q6LS57988sPrNl+0
lkk6tFd980vH+779csqMrb1/vedfnzo+eaCH5OK7fvvUx3XU/AUTI1MSXS1IrJBBcEMrG5NTnARJ
qHF25EfI1nK4O7htDV/DzFqyy2gfWx0KJRMQPk3T/EwSCZ62aZue6Zdh6zwyPldueKD5pJlaWU5p
122rkew/6Tl768HEIBTm1tPd0bOPEAkHAADAUkCRUQAAgPOYZffXr7vqkjVXXXHJp+954GevnWJa
1tJNn/zGA5drszruwdN38p3nf/mVT/zrPc+fYapJyDbd+CH9ksywErZZ7YkchVafHasyi7NTnAR7
D7cYxyOYsPnImQFmQdW4Ta8a39httyUTGWmZOpNbpyWN2xIzv7oGD506VxPE03ukxcAsTJyoJRT0
JG+cTytp/pRbkioliZUetx0JBwAAwBJADw4AAIA8EHIPH3/zlZYj5tBzj91YSal33HLj6n1PH5nn
NLHT87a8+OdDH3n0Ug2lrS+T0N2exW+Ze4wDDmqbmKJV9UUSatA22/aSsSlOKH7D7b/ee/vUDXQb
Ly6XnhzLNYLmzl4PVSmhNFqthkdZZ3nGaM2KzasT8Yhszf0vv37/1C0SE7WcSfZtCY2nJ6qp6QlT
WzSxka3Xk/HsMAAAADB/6MEBAACQN0LWI395fndiytKa627apF2E4pUht92caLTTtGRpamN6ek/2
JVIN3epN5epZN+fVblozy4iY4jWbK85OFhvydJ4aYPqkTJ3kNR2SnjRqZtyCr98yfjtBW2fyrmvK
mPRk8v3UVpQlAg5Pfx9mUAEAAFgKCDgAAADyycDuP79+imkvq3fccmU9j8o2WqpUJYZgeNyeJWqW
W1v3fzDMLFRuu261cpaNpfqVGxNTnBje/PoVzOCdiX8f+dKbifRHv27jePgTHtj/bheTcEjWfXTb
+OiSaYjHJoiluv7yuY+m3PgVH/2vgy7mdmquWDN26yQ9OdztTuzx0qbJcROtbdyWmMjW1X28104B
AADA4kPAAQAAkFfc3S+9uC/RjF95401rVNR8qHbc9fiPbtleMTUfETfedMt2pgtDyHxqcKk6Hnhb
/v5GG5NBaK+//z+vm3KvJPUXX7lRmYwP6OIVWxJTnFjb93W6U2/I0364hckg6Jpta8bzhlDv7r/s
NpMF/urP3P/ZNam9OGjFuis21ySDD6l2c1MyPWk91Jta7jRkbD3Uzjwj0vpNtWO9PMLm5n2JPUrW
ffaWzcXj2/K0O265eROzJ3fz7hYjBQAAAEsANTgAAADyjHn333a17bi5gdLt+Pj2ipMv902sK0Gr
G9Zs35E2mgibTp3sSs69QqsaP/TxLR+6pfOdf7y2r9VsZTYvLCi4dOONt1xbneh30Pr2/oElG1jh
a33zt//f5kdvaeCX7HjoOdW63795KDGsg5bq1+245sor9AM/u2PPEaYfhLYp2S+CmSB26oMMWVqP
t3su3STh129rLH5loC+51r7nqWff3/jNSzWSxs/+8BcVf31pd6vZTa4sUa3e9KHrdjRR73/9/Xe7
mPRkzbpK5hrW5sNT0xOS+bQ0D1CbaihmstixiVpC7bv/8H/XrPvsSn7JtT98VvWX5/9x3EqpNv7T
Z2/dxIy2CZ75/VP7BjBABQAAYEkg4AAAAMg37q6XXjx83bc2SWWbbrypZtePWyfUOYvNrgAAEABJ
REFUsKRrb3rgkZvSXs329gN3fOfNxHAJN1P2UkpJaq/45BevmLKh5fDvv/VfqXPELi5v81OPPa54
9KEP6Ul8cP2X1lw/6dKzCQGtrE1OcRIcONScLsQJ2Y7vGwhuWsmXVTOTxfbZk9uE+t59/Gta9U9v
b5TR5VMfsin5H55247n0JN34nPDAvpP9n60pp1TrtulVu+2J8hve4099/wfqR77x0Rp+yaabv7Xp
5vHNXV0vffv7LzZnMPEtAAAAZAOGqAAAAOSd8MDuP+/qZZZqP/SxCSMjMmXb//NPX3HHwz/7x8E2
W3BsXchh7j2x+5W//Ne3P3/z15/eb1/qbgehkde/dsenvvTs26fMwXNrPaa2w6/97Hs//r/BxOCQ
6u3JKU56T06YIHaisLn5ZHKyWBKFTJzm1nbkz/fceMePXzzc7zq3MmgZaH//pad/+MIhK9OrZd22
RO+VYPeh9vSjczy9+5OTxeo2biwfL+cRGt717Xs+fdfPXtrXZUrcuNvQdfDFn93zL/c8vnsYvTcA
AACWDGtNhZ4CgNyRcDnUIojH4ywWi1oESjGfx2WPOP3UkhPS3AK5YGA0B/MtsllUtU7eaXRSuVBR
KDXZfcFwlFpyOqXIF4w4fTloo6kkfC4nN0eaiM9VSwWDlhwcaRw2q7JI1mXKzZFGdm2wekKRGLXk
ilViTyDsysmRJuVz2OzRXBxpYj5XKRUM5eJI47JZFcv1SHP7Q27/UvZOGkPeVcjHssUVoJacRMCT
i2mDNQediXgctr5A0m12UeeZxfua5Ink4MMaAMahBwcAAAAAAAAA5D0EHAAAAAAAAACQ9xBwAAAA
AAAAAEDeQ8ABAAAAAAAAAHkPAQcAAAAAAAAA5D0EHAAAAAAAAACQ9xBwAAAAAAAAAEDeQ8ABAAAA
AAAAAHkPAQcAAAAAAAAA5D0uBQAwR1wOW0hzqCXH53HYLFZOdk32S05zsmuCxWIJmMdOLT2yVx43
Ny83Ocw4HFbOjjR2jo40dk6PNIoS0JycHGrkgdM5OtISr3bujjRWbl5u8qCpXL6nMY89J0caJ3dH
Gpf5BMvNc04eMidH72nkUZMXfN679oeiFADAXCDgAIC5Ic1d8sVUJRVQS458PyNfynOyaxbT9KPU
UkGcygHywGUiOhbPwc5p0gjhMK84teQScRZLJc1NE4jLZuXmSGMxfznZNZVIGeQifm6ONKYBxsvl
kZajxjZp/uXoSGPl8khjsRTi3Bxp5CNMwqYFdA6+AJNds5gXPQfPOZfN5MU5ebnZCzvS7J6gLxih
AAAyhoADAOYmHIl5A+ERp59ackKaWyAXGKxeasmRr6XVOvlQLnZNVBRKyRMeDOfghyydUkS+XDp9
IWrJqSR80vbLyZEm4nNJmJWTI420eCuLZIYcHWlk18MOXygSo5ZcsUrsCYRdOTnSpHySnI7m4kgT
87nKHB1ppK1dsVyPNLc/5PaHqSVH3lVIU9/iClBLTiLgycV0Tl5uEiDqCyS5OtIAYBlCDQ4AAAAA
AAAAyHsIOAAAAAAAAAAg7yHgAIC5yUkRivNi57mVu4eeqz3Hl+XrHU+U4cjd3nP2lJNdx+M5PMqX
3a5z+++LtUzfzXP574vKkXgu/3UBwHLEWlOhpwAgdyTcRSmqR5oKrMVpJyXq8VGRaA6+sbASRdpy
MmybEPA4gXBuyrnzuZxgJDe75nHY0Vgslovvp4kJB6hILvZNdkweOI60pYQjbenxeZxgro603O2a
5rIjURxpSyqHL/cMFu9rkieCmV8AcgkBB0CO5V3AAQAAAJDXEHAAXKgwRAUAAAAAAAAA8h4CDgAA
AAAAAADIewg4AAAAAAAAACDvIeAAAAAAAAAAgLyHgAMAAAAAAAAA8h4CDgAAAAAAAADIewg4AAAA
AAAAACDvIeAAAAAAAAAAgLyHgAMAAAAAAAAA8h4CDgAAAAAAAADIewg4AAAAAAAAACDvIeAAAAAA
AAAAgLyHgAMAAAAAAAAA8h4CDgAAAAAAAADIewg4AAAAAAAAACDvIeAAAAAAAAAAgLyHgAMAAAAA
AAAA8h4CDgAAAAAAAADIewg4AAAAAAAAACDvIeAAAAAAAAAAgLyHgAMAAAAAAAAA8h4CDgAAAAAA
AADIewg4AAAAAAAAACDvIeAAAAAAAAAAgLyHgAMAAAAAAAAA8h4CDgAAAAAAAADIewg4AAAAAAAA
ACDvIeAAAAAAAAAAgLzHpQAgpzyRKAUAAAAAAAALgx4cAAAAAAAAAJD3EHAAAAAAAAAAQN5DwAEA
AAAAAAAAeQ8BBwAAAAAAAADkPQQcAAAAAAAAAJD3EHAAAAAAAAAAQN5DwAEAAAAAAAAAeQ8BBwAA
AAAAAADkPQQcAAAAAAAAAJD3EHAAAAAAAAAAQN5DwAEAAAAAAAAAeQ8BBwAAAAAAAADkPS4FADm1
+aJVFAAAAADkv0MfnKYAIHdYayr0FAAAAAAAAABAPsMQFQAAAAAAAADIewg4AAAAAAAAACDvIeAA
AAAAAAAAgLyHgAMAAAAAAAAA8h4CDgAAAAAAAADIewg4AAAAAAAAACDvIeAAAAAAAAAAgLyHgAMA
AAAAAAAA8h4CDgAAAAAAAADIewg4AAAAAAAAACDvIeAAAAAAAAAAgLzHpQAgp2jtuu/99t7LpefW
GF977NYftHso7vr7Hn36Rt34+mDLHz97z1udoeS1Vt1936duWKeTUpbmPTt/9eRbx2zU/ND6dV9+
6LYbGuWUqfnPjz/1q0P+xGpu+XW3/fi+Syr4FOW2dBw/9JunX3pvIEIBAAAsmGr7Z57/4Y7icyt8
7z789Qd2uciSpGbbgw/ddFmtnLK2/Y18Ku1xMZ97qlXffuarN1C7773jdwc9sg//4IcPr7O8cM93
f3Umotr+uT/88BI1cyNht2ng9KGdv3z6g07P9PumtZ/5xaNfaORNXNf3l+9+9smekP6iHz9z19bE
J3LQaupo2fu7p3ee++xTVX3tF9/6eDllffuJT3/ndPJTt/y6e55/aD3d+eJd97zWodr289/ertuV
/BAnj0T74Ttv+48rG4ppX9+Z5vf+8uJv9lhDM33uk12Ufea+u267VCd1Ww68/Owjz7fbmAfPXX/v
o0/fnPw+4DN2dh976cWfvDxItlddeeeLj2yWuo898u9PHWu8/flHNqvdzY/c8ZNXB5hNJSuvfvoX
n6rj+w58/9v3v25NfH2YeFNjzn67mOFbB7f8ypu+fe+OJjVl7Tz0y++/8GoX85zQNVc/9cynmkLN
j93z5N8GNHc/8+ht1Eufvee10+Se0cL1H/3U3TdvbtJR1v62A6+9+psX200haia0bMtnb3/wpqZi
vq/v/Rcf/cG7pz3Jl2v6p2sGEu3H7r39P66sVvOpYP/eR7/+3FsDY5eUf/Qrz9/fJA12//KOx37X
FZn9KrTs6m88+v2r5FT/q3fe8X/HPLPcYQDILfTgADg/BAfefW33X18ifzv/tseS+A4QMR3a/afX
DnW4ybLz6Nu7//ZatzW5saTsPx6595NbdFK+z2gLqxvXr9LON6yk1Tfce/vHG0Wmlm6Prum2+266
TDV2ibpWR9u6j75/6KiZV3fphx+8s0lHUwAAANkSNDW/8lLys+/V9/p9zCpJ2W0P3XZNrZwfDPPV
DZ/8xu036DP6gAv2H9v5fptVVb31xtv+Y7tsxs8r5+nXdpKdHugPkzPGg3vJ3v92yHKu9e0eePft
Qx0hTdOlN3351uqzn4qk/dvQpKWCQUpS21QhmXSL/NrNV9cKJ+9FuOXOex++sUFqbn73UHdI33TZ
Zs2ke5Xmc1942Z13fYGkG1Q4KNVsvfWur0x+IMbjh3YetEhrm26491M31Ex4WqT6DbXy8nV69eR7
oK5t0vHDQUpUt1knGbuhiOn4zj+9tPuV45bkk/YK2fvYt4tpv3XQNZc8eN81TWpeMMhT117y4P3X
rJr48KUNHyYPbfIzrtv+qe9/8ZImeuDA+819lP6yq6rVs32F0F35qYdvJWEBc4crLr3t23fWq2Z5
uqZHIon7vvrg9SSqCFtNFiut0Um44xfVbdZLg74gX7ehUU5nchWJbj35ESgYprQNqyYcjbPcYQDI
EfTgADg/mJv//OSEnwUSTHve+umh5rtrN9dRA289/7u/nf3xQbf5mhsaee7jL3zx68zPBbREJqHm
2beC1jdc3SgKtrzw0FcPqe/81pM3Nl3dKHtvD/kNLXLsye/d+CSzjWrzJ5/+wTVqWoR8AwAAsshz
fOcvHz89sQOiqvGSq2t57oNPffYbx6SfffCpWxs+vF3zyh/Modluytqy87EfdFfc+eDzt+rVKjlF
uabdNOQ/9vL/HaO4W+5r2lrOO/36H3+0K9l1kRr7mDMf+t3jrxkbP/n8E9dIVRopPdaNQtfYoCMf
x7vCl11ZTRq6x85M/OTVb71S/+e/TFhBy+tqNVSw7Tfff/LPTDcBrkpCTfqQn/K5T2sbrt6so0x7
77/nhebym55+4pqt1zXp9uzrH3vwvo6X/vjoHt7Hnnj0K+vk5Woedbb3gdvKq9vc5K4VWd3hcxlH
oiVPm469Ym64obapTnL6YOKJNu1596d7mK4fl63TuI+/+pPHe8bvwjTfOrh1V12yShpufurbX3w5
fM13Hn1wC3mNdp8+7j97PfIryPq6Xc0THht5rqrVlO/dJ5/85i6mA45EJQzN3LuBVm+9vklNDfzp
nsd+ZWr49jP3XrP9kqbn29+zTft0zXRj+vW3bNeQZ/Khr77w1kCEfE1Sj39Nkui2kifq+O7m8h1N
JBJ63ZrsVzLDVSTa6iaVr3nXMemV60mQ9Oczib4ws95hAMgR9OAAOD9om2659zNfu+8zX7v36stm
+bWKq1tHvjeEO95v7kh80oc8Ltt8e0VK1NXkpyKrKVyxvUlqsrgpuU5/LshQbf/c63t/+wb5hte1
87GnD/XP+gUTAAAgY5J113yBfPDd98mv3XlRLdMpgKvW68gHnKnLZApFjMcHrBSvuFanzixfpyXy
cr2Gopz9A84Ff14x90RKcpMBU3JoB0WL6tbpaVv3gT1tJkq3deKP/yR6OG5Sb75klXrCsJeQs6PT
QvEb7v7hV7/96XW1qojNM/mniCmf+7RKVyGh3Oa2PlvE09/WZ6WkOr16clcRSqWr04oot+m0aTxf
8PV1WtSbr7lM6+sb8J3bMtGS93Qee++gKaRt2DD/np4inV7DpywdXU6Px9nRZaEoed2ErwrWljar
fvPV5ROH/ERMneS1E13+jQd/fN/ll9VwPTb/LK+IRLOKPC4r87hCtoHTA2Fy/8sn3uc5fE1iuq5U
8Cnr8UNHE8OLyNck09mvSZLypjpVuO/QsYOdPkljU7lk1quQsKapnLIc23PstI0ESfqxo3HWOwwA
OYJ/hwDnB77+8uv1iSUL//jeGatd8KQSHjPS2DY2jpRPMb+r3JXBD1xpdisRkS9wbknDLZERUWMA
AAqZSURBVHc2eA6ZmBvXMd9akjfl6T/0ymuirZvX1zVe8rHNew90DWJ4KQAAZAtf13TDjYkl97HT
LzGFM/hqOVP6ycoMHgmFfOTDSKrOqP9g8fUPvnE9+a/zwO+f/c0hF7UQtTc9/8ZN5L/G91947Pdn
OzhImGEglCcsVVHBkKiC/Pj/svVsUYmw8eCx4M2br15pmnBX/Qeff+ox+rb/uL7hhrsabri1+6+P
P/XTXdZzn9RTPvdpqUbCPPhwiHnsYQ/T80E+IdwRXf7Iz/eS/7q7//T4H8crShCegQH3lh0VpkPv
Was36MdWkpb8KhXPHRKpKV+IX72qUUOfMc8r9+GppSLyxHpCzIsSdPuCY18Vxh6Lu//QUfqmrVfq
j064jmnXHx+SUF/57OatN9629cYbj/7+qYfG6omkR9MiZhBNyOdmtgm7g2GKL9JJybedyHRP1/R3
mCuRMMeM1eObskOubmV1OT98gJbTIR9fVb2hnHvQFpnpKiTY2qznhwYolSjoYXKQcslxky2DOwwA
OYKAA+D8kFK5akZBTzgZc3g6D/3tffnHLtVR8xUkn83kP7a993/0Oel19zx/fTjkCY9/uocGTv/q
B6d/o1314C++esONO1a9/ruD6HsJAABZYn3tiU//YNIQlaCVtJ9JqMF0B6ATQyND7mSbMzzl2pPW
BPubT4eqSQahk5CPNmpB3AMHunjr1+nUOhF19qaYvEBH8alrHrw/cZ4Z9ME0dJNC5mOvdl5y91VN
1om3Yxv82w++98qT6q0f/dSDd63/+Gevee/4n859jE753A+FEqUlpDyaeey8Ce3nMcaWZo+2qU6t
mVwSK0we+3sH9VbzsQ66+uxKbsXKBh2f4l9128NXMedpJpExm+bzzITdbh/51iGhmR9X+FJRIoGa
EASETG8dMl1z3SV1Id65QTgh17EXn7715Rdqt3/4K/d9eMNNN33y/cd+dWbaxj8Js5hAhxZJmYfG
k/J5VDDscU94iefwNSniSeQUUsmUaIyWN63T80lUdNddlyce2qoaDX2c5D7TX0Wl31oroqQNt93f
kDg/lonMfocBIEcwRAUg7/hNnSY3xavbXk137fvNi22m4OTLJepVm+u3rEzt1ppWyGryBCl1uU4t
EaobmcJm1mSZN/Jrhoqb/JgPeRJfsMY+xQEAABZJxGq2eCieWq9R01x1jU5N2tJmJ/MZFPJZPYke
DRKmmVpBEpCQzzRh0Ie15dWHvv7UKyaq4soPX1OzsB/wzId+8/ATPz3o5Ndec8tYmU+SF1TrKMu7
Tz15/9ef/MnbFkrVsL58QlXRkOXorrZQbQMz9dgYbnmNmoQUIY/1vZdf2tnPjC6Z+YM5ZLWQT3ep
tppkNLSuukJNBW0D1nNNel/HX5699wev9lHyrTdvrpt4U57uX933vbsebz4Xr9DyunU6vrvthe8/
cf/Dz77SGZYyiQw1H+R5NpMvBpoKvZym5eU1zCAgsmZCwBHue3svyVaaJvzaotJryaOgQv7OXa/+
eY+F4mt0at5Me/E4+2xhSq2r03Fpia5OS15fS59tnr0h3OZuE0Wp161vSpb9pLnJGqu0Sre+VhTs
3PnYw0/c//1Xm93MkJNkWjTdVZghLWqq7+0XHvr6E4/8/piV0q1fmSgWm9U7DABZhB4cAOcv3far
b9levUHLFEi/+rOfKT++94XXe2whynRo587+po9vuf3pZzb3UXrydWpiaS9J7Y5vP/HhCtPOe+/4
06wdLjwDbQcGwnWNn/r+E5dIG3WU+9jOlkSnU4nutice/BhtOk3CFEn1ZeWU+3hzB7pvAADAYrId
372zc/MnL739578w0TXVfHfz314bYNr4HsvRFtNttesffOKbN3g0G2p5wZbm5smfSiFz299earv6
rqaP3Vi98/H2BX1khaw7/7D3li0f3nrjJXV7Xjsdkq/awuQF7+05/t4ApaM333bV+lUr5fS5Qpth
0/G9R62brxkv8klrtt7/rbtVAweOmzyq6qvLKarfZJ2xAwJz//dYtl6/4+EndFZVQwXlfPelYynV
rzzHd//54I4Ht1xzy+a9j+6adiQOrdJvIS35gWM7d53uDAmD6z58w43VJJF5z+af4Q5M860j0vH2
zqPX3bbhznufuoqqayQBwat/Oz7pdkIDzW+1+DZsEZ1dwa248a6fX8c7fbzNFNKs366hgt0d1vDM
D/69l5o/2bj+tu88uMqm26Cj+l7aecBMzY+n5dDf3r/mwUt3fO8Z/YEWZ3GtaOf3n/jdmYikfP0q
NWXadWjnrh6PxLLq5muaapsqVB/0m6e7ClWxjgm23tp16K09frpffsNH19eRNS+a+7N6hwEgi9CD
A+C8xdVt3vHJ6zfXMXO/yzdcteNj11cnvziFzO0/uuPbj/zlmFXVtKFWZDy483ezTpk2Hc/gCz9+
YWenT9dYLTG1/XV8WC9THc1ElVdvveqSaxp5HW//8aHv70ORUQAAWFyenl99/bFfvm2S6nXUmZ2P
fPWpP4/NFeI/9vsXXjhoonTMOBR3595fPb23MzUviHTs2vmelaq48prL9Qv9Dc/TQqIEH79xxy2b
ZRKVfr1eRJm7+xOpibW/2xjkVWypnjhUJGTufuuQZcJ5y9G/7D5g02y4fscN60T977/40MMvzvKr
Q8j13uOP3f/7Q1ZVtc5z7E8Pf/fR110pH7yhkPXdF/f2UfLLUjpxTJbsd2DtH0j8ZOE3tZjclGZD
yjy1qab91uE58+5DX332lTO8Cj2v47UXvvjV106nPPMh64FdE/qPUJG+t3e+0hKu2Lzjhquqqa69
v/zGk38+M0vvhv7Xn7r34VcPeHSrVJZ3n3rsi08uIKIKWf/2g+/e/9Te0yHd5VetL6csic4+3OJ1
1cWUr68l8ZXJ4zzd6aTU1VuSPXHSXoWWr2rU84OWDlOiKIzNRH7pYfrCqLJ9hwEge1hrKvQUAAAA
AAAAAEA+Qw8OAAAAAAAAAMh7CDgAAAAAAAAAIO8h4AAAAAAAAACAvIeAAwAAAAAAAADyHgIOAAAA
AAAAAMh7CDgAAAAAAAAAIO8h4AAAAAAAAACAvIeAAwAAAAAAAADyHgIOAAAAAAAAAMh7CDgAAAAA
AAAAIO8h4AAAAAAAAACAvIeAAwAAAAAAAADyHgIOAAAAAAAAAMh7CDgAAAAAAAAAIO8h4AAAAAAA
AACAvIeAAwAAAAAAAADyHgIOAAAAAAAAAMh7CDgAAAAAAAAAIO8h4AAAAAAAAACAvIeAAwAAAAAA
AADyHgIOAAAAAAAAAMh7CDgAAAAAAAAAIO8h4AAAAAAAAACAvIeAAwAAAAAAAADyHgIOAAAAAAAA
AMh7CDgAAAAAAAAAIO8h4AAAAAAAAACAvIeAAwAAAAAAAADyHgIOAAAAAAAAAMh7CDgAAAAAAAAA
IO8h4AAAAAAAAACAvIeAAwAAAAAAAADyHgIOAAAAAAAAAMh7CDgAAAAAAAAAIO8h4AAAAAAAAACA
vIeAAwAAAAAAAADyHgIOAAAAAAAAAMh7CDgAAAAAAAAAIO8h4AAAAAAAAACAvIeAAwAAAAAAAADy
HgIOAAAAAAAAAMh7CDgAAAAAAAAAIO8h4AAAAAAAAACAvPf/AwAA//+ffzDYAAAABklEQVQDAO28
qdyuk2ygAAAAAElFTkSuQmCC
```

## File: `reference/1440x900-scene.png`
SHA-256: `2da1e4c3e80da428ffe8b5bb3d18c34a8c41760953b42716cd8ca6be6161fbb9`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdCWCT9eH/8afN1Vw9
0hvacrUgFJGqgCKgUg9gKqLCNnHzmE7ZBm4D/5u639Rt6vYTtt9km7pD5yZuQ52iTtAJKiDIWUBb
jlZKD2h6JE2bNHfT/zctR5setKWledr3y68h+fZJ8s3V5vk830N5ReYoCQAAAAAAQM4iJQAAAAAA
AJkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2
CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIO
AAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAA
AAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAA
ALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDs
EXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQc
AAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAA
AAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAA
AGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZ
I+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4
AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAA
AAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAA
AMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACy
R8ABAIAEAAAAuSPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsE
HAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcA
AAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAA
AABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA
2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYI
OAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4A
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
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
97k6215ofoxpO17aLOXOmpaVYCzZuPyRXdOeEo9l7ePrtPMXzpqWqbMW7Vv7wpvrSqPn3r3g5hnj
sgzO1s9D6zeY1J3nYc4tD9596YTUGI3krMjb/OyqdzrobGIYteK5H988Qpxb/OqHi8U/9h1/vf/R
7aXe4DOz7P7rp2UmGDU+S0n+2tVrXtspblw54fZlqx5IyV+56pG3K4P3ZRr1wDPL7zDte/LBf3nv
/p8ncmMkKeHRtS88Kn5k2fbwkjWW2ctX3y29uGTVmpNvaeW05U+smlH+5JI27/+8lFm54p0jHX3l
wVXPF0jdanyw/fG5i6+fO3lcdmZKczuP7lj35vNvn/xInvXDpU4Ze8/yxfMnp6gdZXlbN64rlACE
rY92l1132YhJWUmtK03J0aPGJxcfrJRwHjmd3mPFNaryyKTkmPgEQ6/nHz0jIsIYrRWlMT1gtTos
1fZBswIFzqfgqiixuniTXryXIvp04Z5AIFBb66w013mGzDvzwstGRrWLh974qLC8qkECcIoce3Co
sm67d1nRvo2vrd084tKb59zySEp6vnqUsWjz2tW7RszMnfvAvQ+U/uqprfUhV7PufOfZ18euXLx4
2Y7yxzdYTDMWLJsbb1737PPB/U9lB/cy53rvhncf/1a+JeXSB5Z/9ZHlNRUPbQru1qq1M5cve2Ju
dOGWDb/dYY7Pvvyeh2elGlUlnTTXkJKWYnDlbXhzbYU0IueiaTPmPPKYZH3ozbyTYw9Uxpw5i7yb
X3z01TxHys1L77zj4Tsrljy3Tuw69vCOguIn37Pw8LrVq54s8hnU9XZT9opnls1Lqcnb9K8X8/1Z
4slZtjxe+uXDr1eaN6193DHrgaVXqnf+6/n1zXvFau20hYtvbj1TgyYld/GULWtevv9Ri3HqDSuW
Ln7UYVm66khHgyY6fxTBHOGuVSumSPnbXllzxBI/9pql92aKrKGT/h+GzFlPPLk4x3v4veffzPem
TJt/54qUGI331LRJ6vi5j/3o0Zm6kh2bn3upTMq+dNH8+1aZpKVP7DbvfHPla7pHFqYUrFmzNt8l
eZ0lRa4uti9tSR00CTMXz8p7+9Wlj5olk2R2RE8Tj2XCgsdTyrZsev/5fWnXzLnywcfic0rjs6T8
t15asyP78rlzFz9qNXcYZnX5PCgn3LZk1bKJUuGudc/ml8SPnXfTnKef1D780KtbQuaEcpSJ5MK0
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
ikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIR
cAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwA
AAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAA
AABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAA
FI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj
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
QPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8
Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4AD
AAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAA
AAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAULz/HwAA///srz5jAAAABklEQVQDAItA4d+t
qdp8AAAAAElFTkSuQmCC
```

## File: `reference/390x844-demo.png`
SHA-256: `06db2eff788c890b424dba3d2273d3640a067fbada005b276483ed50a75fb89c`

```base64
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
938g4uNj1RXazxUyl22o8/bFljcOwTedKNV3d/Tpjm7d8b8Z+YB5s/KjTQ1nPp3+4Xjj3bdzTJBY
5Wfffa+R3WusbJ8V1nvfHnW+5kQxl6Rg7JbxoZ7uW+1vrAITkfq/f2k4KA98p8t48X++73bsza1v
OK+ytZ769sfXTNyfq1oqYseuf1XZbpcufsTjnJme7GtpuzVo9806RF1d11ygWJySx9RWeqpvQiAL
mX79jjY5bGkm5nvndM3iNyZVqsr1RXkqhUywjY4YHrV0dAf/JaxrT9qFustZTFfVuTrDezbqs8t3
KlJmu0tP/W2MzJ7de6C0rLYo6aMw99Tz9rr6Z2P+TbO9jfIhaVRhdcWJLKXMZX3WcrOufb6pSD9N
v3RRk6IIZTzuqbejXS1t9w3vhI1WR/3nsnNfqD9ineanbV9f+dni/0DEJycu6rWqcIbx2i2TQx1t
P7T/08EAFYI+S2L3/VftBU260mseNhgdksRULka68FrEJ6cb9EfEPHLPWG2MQilnlz44M2LoHbbJ
4pLy9Jq8ff4o3JOmqzhJ8ojxemSRKV9UnEndyzK/npD41IxkYfzR4Oz6TVmRqrlUeTCJnR56PjrF
KNOyYv0rIliMf+3o7Xoybif/cE0+6+l/2Gkw88zGPE4XE/5RnFp7oaJc5V/3Oauh/689BrOL/Ox8
9aT/Uc+kPfAj/ul3kD/dXSNOcYGlH2u/rig5EG5/bXxmcspVXFq0hNlh76dGrGRRo/eFkzWWRsdG
y5iZifEZ3zoqMjXnvyB55PUwkpjPted0f4xgdlxIYn7Z6SwlYxk3C4p0XZl2/usiuRerYGyjw4Zn
r53yBO5kdYF6o9lLVbm1FeqPhOnR2dD4nLLa/Ch/62KlkdFR3imT8dnwpCdqf56urOTTrRyb4dfw
LwAAAP//tH+fqAAAAAZJREFUAwCcWGAQWxExuQAAAABJRU5ErkJggg==
```

## File: `reference/README.md`
SHA-256: `5a887db8c5854c897084517a48e9e4ac9629553cf330ec8cb1e91d1ff5e2c124`

```markdown
# From Pod to Bar — screenshot references

Headless Chromium 159.0.8154.6 on Linux; device scale 1, en-US, light color scheme.

- `1440x900-hero.png`: desktop opening.
- `1440x900-scene.png`: desktop plate 03 at 62% progress.
- `390x844-demo.png`: mobile activity with its second comparison selected.
```
