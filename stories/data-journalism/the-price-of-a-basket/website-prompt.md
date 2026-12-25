# The Price of a Basket — Website rebuild prompt

**Scroll / Studies · Vol. 12.03 · Data Journalism**

Rebuild this finished editorial site in an empty directory. A dozen eggs, a gallon of milk, and a pound of white bread tell three different price stories.

## Scroll direction

Desktop: a pinned four-plate scene begins at the top of the scroll rail. Each quarter introduces a new plate; the final portion of each interval crossfades to its successor. Scrolling upward reverses the sequence. At widths below 960 px, heights below 680 px, or with reduced motion, the same illustrated steps open in normal document flow. The interactive activity works in both layouts.

1. **Eggs swing** — U.S. city average prices ranged from $1.481 in December 2020 to $4.250 in December 2022 in this six-point snapshot.
2. **Milk climbs more gradually** — A gallon of whole milk moved from $3.188 in December 2019 to $4.101 in December 2024.
3. **Bread adds another line** — White pan bread went from $1.363 to $1.912 per pound over the same two Decembers.
4. **Add the basket** — One unit of each totals $6.09 in December 2019 and $10.16 in December 2024 after rounding. Eggs accounted for the largest part of the increase.

## Interactive activity: Build a small basket

Inspect prices by item, then change the quantities to see how they affect the total change. The controls expose Eggs per dozen, Milk per gallon, Bread per pound, One of each. Keep the accompanying text readout in sync with the illustration.

## Rebuild and verify

1. Use `python3 tools/rebuild.py stories/data-journalism/the-price-of-a-basket/website-prompt.md ./rebuilds/the-price-of-a-basket` from the collection root, or create the files from the fenced blocks below. Copy the text exactly; decode `base64` blocks into raw bytes. Every block carries a SHA-256. No runtime asset download is required.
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
SHA-256: `cb10e07b987018c962fcfa898123daaaecc82ea8db7b1eff849f22210d3fb4d1`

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
  --paper: #f6edda;
  --ink: #283842;
  --accent: #924a36;
  --wash: #e7d2b4;
  --mat: #283842;
  --light: #fff2cf;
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
SHA-256: `c2e7b034c8d24c4cabfe7f89d1d726004df1b8e3bbdc8a63fe870e216e017763`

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
  "title": "The Price of a Basket",
  "deck": "A dozen eggs, a gallon of milk, and a pound of white bread tell three different price stories.",
  "layout": "poster",
  "visual": "A receipt across six Decembers",
  "cover": "<g transform=\"\" opacity=\"1\"><g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#283842\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"1\"><path d=\"M116 348.0L656 348.0\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"353.0\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">0</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 301.67L656 301.67\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"306.67\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">2</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 255.33L656 255.33\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"260.33000000000004\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">4</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 209.0L656 209.0\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"214.0\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">6</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 162.67L656 162.67\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"167.67\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">8</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 116.33L656 116.33\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"121.33\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">10</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 70.0L656 70.0\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"75.0\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">12</text></g><path d=\"M116.0 207.01L224.0 196.17L332.0 184.37L440.0 108.6L548.0 150.18L656.0 112.65\" fill=\"none\" stroke=\"#ffad83\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"116.0\" cy=\"207.01\" r=\"6\" fill=\"#ffad83\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"224.0\" cy=\"196.17\" r=\"6\" fill=\"#ffad83\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"332.0\" cy=\"184.37\" r=\"6\" fill=\"#ffad83\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"440.0\" cy=\"108.6\" r=\"6\" fill=\"#ffad83\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"548.0\" cy=\"150.18\" r=\"6\" fill=\"#ffad83\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"656.0\" cy=\"112.65\" r=\"6\" fill=\"#ffad83\" stroke=\"#283842\" stroke-width=\"2\"/><text x=\"116.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2019</text><text x=\"224.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2020</text><text x=\"332.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2021</text><text x=\"440.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2022</text><text x=\"548.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2023</text><text x=\"656.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2024</text></g><text x=\"114\" y=\"43\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"start\">FIXED BASKET / $</text><text x=\"656\" y=\"416\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"14\" text-anchor=\"end\">DECEMBER OBSERVATIONS</text></g>",
  "frames": [
    {
      "title": "Eggs swing",
      "note": "U.S. city average prices ranged from $1.481 in December 2020 to $4.250 in December 2022 in this six-point snapshot.",
      "art": "<g transform=\"\" opacity=\"1\"><g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#283842\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"1\"><path d=\"M116 348.0L656 348.0\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"353.0\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">0</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 292.4L656 292.4\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"297.4\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">1</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 236.8L656 236.8\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"241.8\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">2</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 181.2L656 181.2\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"186.2\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">3</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 125.6L656 125.6\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"130.6\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">4</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 70.0L656 70.0\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"75.0\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">5</text></g><path d=\"M116.0 262.65L224.0 265.66L332.0 248.59L440.0 111.7L548.0 208.61L656.0 117.48\" fill=\"none\" stroke=\"#ec9975\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"116.0\" cy=\"262.65\" r=\"6\" fill=\"#ec9975\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"224.0\" cy=\"265.66\" r=\"6\" fill=\"#ec9975\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"332.0\" cy=\"248.59\" r=\"6\" fill=\"#ec9975\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"440.0\" cy=\"111.7\" r=\"6\" fill=\"#ec9975\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"548.0\" cy=\"208.61\" r=\"6\" fill=\"#ec9975\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"656.0\" cy=\"117.48\" r=\"6\" fill=\"#ec9975\" stroke=\"#283842\" stroke-width=\"2\"/><text x=\"116.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2019</text><text x=\"224.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2020</text><text x=\"332.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2021</text><text x=\"440.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2022</text><text x=\"548.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2023</text><text x=\"656.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2024</text></g><text x=\"114\" y=\"43\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"start\">EGGS / $ PER DOZEN</text><text x=\"656\" y=\"416\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"14\" text-anchor=\"end\">DECEMBER OBSERVATIONS</text></g>"
    },
    {
      "title": "Milk climbs more gradually",
      "note": "A gallon of whole milk moved from $3.188 in December 2019 to $4.101 in December 2024.",
      "art": "<g transform=\"\" opacity=\"1\"><g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#283842\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"1\"><path d=\"M116 348.0L656 348.0\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"353.0\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">0</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 292.4L656 292.4\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"297.4\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">1</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 236.8L656 236.8\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"241.8\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">2</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 181.2L656 181.2\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"186.2\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">3</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 125.6L656 125.6\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"130.6\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">4</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 70.0L656 70.0\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"75.0\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">5</text></g><path d=\"M116.0 170.75L224.0 151.45L332.0 139.89L440.0 113.87L548.0 125.16L656.0 119.98\" fill=\"none\" stroke=\"#93d2bf\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"116.0\" cy=\"170.75\" r=\"6\" fill=\"#93d2bf\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"224.0\" cy=\"151.45\" r=\"6\" fill=\"#93d2bf\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"332.0\" cy=\"139.89\" r=\"6\" fill=\"#93d2bf\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"440.0\" cy=\"113.87\" r=\"6\" fill=\"#93d2bf\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"548.0\" cy=\"125.16\" r=\"6\" fill=\"#93d2bf\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"656.0\" cy=\"119.98\" r=\"6\" fill=\"#93d2bf\" stroke=\"#283842\" stroke-width=\"2\"/><text x=\"116.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2019</text><text x=\"224.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2020</text><text x=\"332.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2021</text><text x=\"440.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2022</text><text x=\"548.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2023</text><text x=\"656.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2024</text></g><text x=\"114\" y=\"43\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"start\">MILK / $ PER GALLON</text><text x=\"656\" y=\"416\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"14\" text-anchor=\"end\">DECEMBER OBSERVATIONS</text></g>"
    },
    {
      "title": "Bread adds another line",
      "note": "White pan bread went from $1.363 to $1.912 per pound over the same two Decembers.",
      "art": "<g transform=\"\" opacity=\"1\"><g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#283842\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"1\"><path d=\"M116 348.0L656 348.0\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"353.0\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">0</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 292.4L656 292.4\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"297.4\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">1</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 236.8L656 236.8\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"241.8\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">2</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 181.2L656 181.2\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"186.2\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">3</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 125.6L656 125.6\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"130.6\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">4</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 70.0L656 70.0\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"75.0\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">5</text></g><path d=\"M116.0 272.22L224.0 262.49L332.0 262.82L440.0 243.86L548.0 235.47L656.0 241.69\" fill=\"none\" stroke=\"#ebc272\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"116.0\" cy=\"272.22\" r=\"6\" fill=\"#ebc272\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"224.0\" cy=\"262.49\" r=\"6\" fill=\"#ebc272\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"332.0\" cy=\"262.82\" r=\"6\" fill=\"#ebc272\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"440.0\" cy=\"243.86\" r=\"6\" fill=\"#ebc272\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"548.0\" cy=\"235.47\" r=\"6\" fill=\"#ebc272\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"656.0\" cy=\"241.69\" r=\"6\" fill=\"#ebc272\" stroke=\"#283842\" stroke-width=\"2\"/><text x=\"116.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2019</text><text x=\"224.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2020</text><text x=\"332.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2021</text><text x=\"440.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2022</text><text x=\"548.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2023</text><text x=\"656.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2024</text></g><text x=\"114\" y=\"43\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"start\">WHITE BREAD / $ PER LB</text><text x=\"656\" y=\"416\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"14\" text-anchor=\"end\">DECEMBER OBSERVATIONS</text></g>"
    },
    {
      "title": "Add the basket",
      "note": "One unit of each totals $6.09 in December 2019 and $10.16 in December 2024 after rounding. Eggs accounted for the largest part of the increase.",
      "art": "<g transform=\"\" opacity=\"1\"><g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#283842\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"1\"><path d=\"M116 348.0L656 348.0\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"353.0\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">0</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 301.67L656 301.67\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"306.67\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">2</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 255.33L656 255.33\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"260.33000000000004\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">4</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 209.0L656 209.0\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"214.0\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">6</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 162.67L656 162.67\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"167.67\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">8</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 116.33L656 116.33\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"121.33\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">10</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 70.0L656 70.0\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"75.0\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">12</text></g><path d=\"M116.0 207.01L224.0 196.17L332.0 184.37L440.0 108.6L548.0 150.18L656.0 112.65\" fill=\"none\" stroke=\"#ffad83\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"116.0\" cy=\"207.01\" r=\"6\" fill=\"#ffad83\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"224.0\" cy=\"196.17\" r=\"6\" fill=\"#ffad83\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"332.0\" cy=\"184.37\" r=\"6\" fill=\"#ffad83\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"440.0\" cy=\"108.6\" r=\"6\" fill=\"#ffad83\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"548.0\" cy=\"150.18\" r=\"6\" fill=\"#ffad83\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"656.0\" cy=\"112.65\" r=\"6\" fill=\"#ffad83\" stroke=\"#283842\" stroke-width=\"2\"/><text x=\"116.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2019</text><text x=\"224.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2020</text><text x=\"332.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2021</text><text x=\"440.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2022</text><text x=\"548.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2023</text><text x=\"656.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2024</text></g><text x=\"114\" y=\"43\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"start\">FIXED BASKET / $</text><text x=\"656\" y=\"416\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"14\" text-anchor=\"end\">DECEMBER OBSERVATIONS</text></g>"
    }
  ],
  "demoTitle": "Build a small basket",
  "demoIntro": "Inspect prices by item, then change the quantities to see how they affect the total change.",
  "control": "Receipt chart",
  "options": [
    {
      "title": "Eggs per dozen",
      "note": "One dozen large Grade A eggs; compare the December points on a shared item scale.",
      "art": "<g transform=\"\" opacity=\"1\"><g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#283842\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"1\"><path d=\"M116 348.0L656 348.0\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"353.0\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">0</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 292.4L656 292.4\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"297.4\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">1</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 236.8L656 236.8\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"241.8\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">2</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 181.2L656 181.2\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"186.2\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">3</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 125.6L656 125.6\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"130.6\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">4</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 70.0L656 70.0\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"75.0\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">5</text></g><path d=\"M116.0 262.65L224.0 265.66L332.0 248.59L440.0 111.7L548.0 208.61L656.0 117.48\" fill=\"none\" stroke=\"#ec9975\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"116.0\" cy=\"262.65\" r=\"6\" fill=\"#ec9975\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"224.0\" cy=\"265.66\" r=\"6\" fill=\"#ec9975\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"332.0\" cy=\"248.59\" r=\"6\" fill=\"#ec9975\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"440.0\" cy=\"111.7\" r=\"6\" fill=\"#ec9975\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"548.0\" cy=\"208.61\" r=\"6\" fill=\"#ec9975\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"656.0\" cy=\"117.48\" r=\"6\" fill=\"#ec9975\" stroke=\"#283842\" stroke-width=\"2\"/><text x=\"116.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2019</text><text x=\"224.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2020</text><text x=\"332.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2021</text><text x=\"440.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2022</text><text x=\"548.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2023</text><text x=\"656.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2024</text></g><text x=\"114\" y=\"43\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"start\">EGGS / $ PER DOZEN</text><text x=\"656\" y=\"416\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"14\" text-anchor=\"end\">DECEMBER OBSERVATIONS</text></g>"
    },
    {
      "title": "Milk per gallon",
      "note": "Fresh, whole, fortified milk; same December spacing and item scale.",
      "art": "<g transform=\"\" opacity=\"1\"><g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#283842\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"1\"><path d=\"M116 348.0L656 348.0\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"353.0\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">0</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 292.4L656 292.4\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"297.4\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">1</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 236.8L656 236.8\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"241.8\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">2</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 181.2L656 181.2\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"186.2\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">3</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 125.6L656 125.6\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"130.6\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">4</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 70.0L656 70.0\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"75.0\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">5</text></g><path d=\"M116.0 170.75L224.0 151.45L332.0 139.89L440.0 113.87L548.0 125.16L656.0 119.98\" fill=\"none\" stroke=\"#93d2bf\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"116.0\" cy=\"170.75\" r=\"6\" fill=\"#93d2bf\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"224.0\" cy=\"151.45\" r=\"6\" fill=\"#93d2bf\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"332.0\" cy=\"139.89\" r=\"6\" fill=\"#93d2bf\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"440.0\" cy=\"113.87\" r=\"6\" fill=\"#93d2bf\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"548.0\" cy=\"125.16\" r=\"6\" fill=\"#93d2bf\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"656.0\" cy=\"119.98\" r=\"6\" fill=\"#93d2bf\" stroke=\"#283842\" stroke-width=\"2\"/><text x=\"116.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2019</text><text x=\"224.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2020</text><text x=\"332.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2021</text><text x=\"440.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2022</text><text x=\"548.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2023</text><text x=\"656.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2024</text></g><text x=\"114\" y=\"43\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"start\">MILK / $ PER GALLON</text><text x=\"656\" y=\"416\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"14\" text-anchor=\"end\">DECEMBER OBSERVATIONS</text></g>"
    },
    {
      "title": "Bread per pound",
      "note": "White pan bread; same December spacing and item scale.",
      "art": "<g transform=\"\" opacity=\"1\"><g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#283842\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"1\"><path d=\"M116 348.0L656 348.0\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"353.0\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">0</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 292.4L656 292.4\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"297.4\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">1</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 236.8L656 236.8\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"241.8\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">2</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 181.2L656 181.2\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"186.2\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">3</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 125.6L656 125.6\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"130.6\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">4</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 70.0L656 70.0\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"75.0\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">5</text></g><path d=\"M116.0 272.22L224.0 262.49L332.0 262.82L440.0 243.86L548.0 235.47L656.0 241.69\" fill=\"none\" stroke=\"#ebc272\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"116.0\" cy=\"272.22\" r=\"6\" fill=\"#ebc272\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"224.0\" cy=\"262.49\" r=\"6\" fill=\"#ebc272\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"332.0\" cy=\"262.82\" r=\"6\" fill=\"#ebc272\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"440.0\" cy=\"243.86\" r=\"6\" fill=\"#ebc272\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"548.0\" cy=\"235.47\" r=\"6\" fill=\"#ebc272\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"656.0\" cy=\"241.69\" r=\"6\" fill=\"#ebc272\" stroke=\"#283842\" stroke-width=\"2\"/><text x=\"116.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2019</text><text x=\"224.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2020</text><text x=\"332.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2021</text><text x=\"440.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2022</text><text x=\"548.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2023</text><text x=\"656.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2024</text></g><text x=\"114\" y=\"43\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"start\">WHITE BREAD / $ PER LB</text><text x=\"656\" y=\"416\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"14\" text-anchor=\"end\">DECEMBER OBSERVATIONS</text></g>"
    },
    {
      "title": "One of each",
      "note": "The fixed basket sums one unit of each item and uses a larger dollar scale.",
      "art": "<g transform=\"\" opacity=\"1\"><g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#283842\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"1\"><path d=\"M116 348.0L656 348.0\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"353.0\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">0</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 301.67L656 301.67\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"306.67\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">2</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 255.33L656 255.33\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"260.33000000000004\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">4</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 209.0L656 209.0\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"214.0\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">6</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 162.67L656 162.67\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"167.67\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">8</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 116.33L656 116.33\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"121.33\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">10</text></g><g transform=\"\" opacity=\"1\"><path d=\"M116 70.0L656 70.0\" fill=\"none\" stroke=\"#fae7bd\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"2 5\"/><text x=\"104\" y=\"75.0\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">12</text></g><path d=\"M116.0 207.01L224.0 196.17L332.0 184.37L440.0 108.6L548.0 150.18L656.0 112.65\" fill=\"none\" stroke=\"#ffad83\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"116.0\" cy=\"207.01\" r=\"6\" fill=\"#ffad83\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"224.0\" cy=\"196.17\" r=\"6\" fill=\"#ffad83\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"332.0\" cy=\"184.37\" r=\"6\" fill=\"#ffad83\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"440.0\" cy=\"108.6\" r=\"6\" fill=\"#ffad83\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"548.0\" cy=\"150.18\" r=\"6\" fill=\"#ffad83\" stroke=\"#283842\" stroke-width=\"2\"/><circle cx=\"656.0\" cy=\"112.65\" r=\"6\" fill=\"#ffad83\" stroke=\"#283842\" stroke-width=\"2\"/><text x=\"116.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2019</text><text x=\"224.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2020</text><text x=\"332.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2021</text><text x=\"440.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2022</text><text x=\"548.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2023</text><text x=\"656.0\" y=\"383\" fill=\"#fae7bd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">2024</text></g><text x=\"114\" y=\"43\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"start\">FIXED BASKET / $</text><text x=\"656\" y=\"416\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"14\" text-anchor=\"end\">DECEMBER OBSERVATIONS</text></g>"
    }
  ],
  "sources": [
    [
      "BLS via FRED: Eggs",
      "https://fred.stlouisfed.org/series/APU0000708111"
    ],
    [
      "BLS via FRED: Milk",
      "https://fred.stlouisfed.org/series/APU0000709112"
    ],
    [
      "BLS via FRED: White bread",
      "https://fred.stlouisfed.org/series/APU0000702111"
    ]
  ],
  "method": "U.S. city averages in nominal, non-seasonally-adjusted dollars. Only December observations from 2019–2024 are shown; connecting lines do not describe intervening months. The fixed basket is not a CPI index and does not represent every shopper.",
  "audio": null,
  "table": {
    "caption": "BLS December averages by selling unit",
    "headings": [
      "Year",
      "Eggs",
      "Milk",
      "Bread"
    ],
    "rows": [
      [
        "2019",
        "$1.535",
        "$3.188",
        "$1.363"
      ],
      [
        "2020",
        "$1.481",
        "$3.535",
        "$1.538"
      ],
      [
        "2021",
        "$1.788",
        "$3.743",
        "$1.532"
      ],
      [
        "2022",
        "$4.250",
        "$4.211",
        "$1.873"
      ],
      [
        "2023",
        "$2.507",
        "$4.008",
        "$2.024"
      ],
      [
        "2024",
        "$4.146",
        "$4.101",
        "$1.912"
      ]
    ]
  },
  "lab": {
    "kind": "basket",
    "dials": [
      {
        "label": "Eggs (dozens)",
        "min": 0,
        "max": 5,
        "step": 1,
        "start": 1,
        "unit": ""
      },
      {
        "label": "Milk (gallons)",
        "min": 0,
        "max": 5,
        "step": 1,
        "start": 1,
        "unit": ""
      },
      {
        "label": "Bread (pounds)",
        "min": 0,
        "max": 5,
        "step": 1,
        "start": 1,
        "unit": ""
      }
    ]
  },
  "category": "Data Journalism",
  "volume": "12",
  "issue": "03"
};
```

## File: `tests/behavior.json`
SHA-256: `af8f890236ec9e5ee539fb60cb29594787b26b9e397847b442214e7a365f33ee`

```json
{
  "frames": [
    "Eggs swing",
    "Milk climbs more gradually",
    "Bread adds another line",
    "Add the basket"
  ],
  "options": [
    "Eggs per dozen",
    "Milk per gallon",
    "Bread per pound",
    "One of each"
  ]
}
```

## File: `index.html`
SHA-256: `2475db5d837c394d0c9a6b9283c863ab87b2888c25cbc7761482f2c19b57b331`

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#f6edda" />
  <meta name="description" content="A dozen eggs, a gallon of milk, and a pound of white bread tell three different price stories." />
  <title>The Price of a Basket — Scroll / Studies</title>
</head>
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>
</html>
```

## File: `package.json`
SHA-256: `4f9d9a6a82a184a0e605a113a376a3c5f8f139e87285eb8d3cb52f7561a43475`

```json
{
  "name": "scroll-studies-the-price-of-a-basket",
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
SHA-256: `f8324d859a5eb492c9bb421c248dd90a937966d1559a72a2402f213626a1fccf`

```json
{
  "name": "scroll-studies-the-price-of-a-basket",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "scroll-studies-the-price-of-a-basket",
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
SHA-256: `20d9266f95cb7fd7b63068996cb62b3f16adbefb4214e851a1b80e9fa1eff052`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdCUCT9f8H8K/Jhtzg
kEtQQB0oDY9hMUo8IDET0xQr7JfYoZZoiZYHlVqe5VEelZYJ/5JKMM9UDDywGCUzYaIwlaFMLpkc
O5AN6/8dqAECjm0gk/frv3+/uT179ux5ngHf9/P9fr4mSqmIAAAAAAAAAAAYs8cIAAAAAAAAAICR
Q8ABAAAAAAAAAEYPAQcAAAAAAAAAGD0EHAAAAAAAAABg9BBwAAAAAAAAAIDRQ8ABAAAAAAAAAEYP
AQcAAAAAAAAAGD0EHAAAAAAAAABg9BBwAAAAAAAAAIDRQ8ABAAAAAAAAAEYPAQcAAAAAAAAAGD0E
HAAAAAAAAABg9BBwAAAAAAAAAIDRQ8ABAAAAAAAAAEYPAQcAAAAAAAAAGD0EHAAAAAAAAABg9BBw
AAAAAAAAAIDRQ8ABAAAAAAAAAEYPAQcAAAAAAAAAGD0EHAAAAAAAAABg9BBwAAAAAAAAAIDRQ8AB
AAAAAAAAAEYPAQcAAAAAAAAAGD0EHAAAAAAAAABg9BBwAAAAAAAAAIDRQ8ABAAAAAAAAAEYPAQcA
AAAAAABAyyoS177/zIf8AgIdlwkxMsrMpL3b4tMFkipi68rl8aaHBfo5Mv57XiVN3bVrU5JIVF5j
6TpgfNjEmcFuVvRxuWjlnA17SuoWMnP2Yoc8P2768Nqn6shzE7bGbeNLpGozZw5vwbyJI++tVlW0
a9Gy9TmsSaujo33NG29Ry89qrbqYHxW1SzohKjbM01Sr5c/FxRxK4EsK1WbuHJ8Rz4bc/TjSxE9W
LE6rari4CW/e8q3BLKLK3xm1crPYMWL9wrne5qTsTNTMHSfJwNXb3gqxo4tVnNiwcn5ypeYVFtbu
nj7hEWGTve99qIoTa1fOT6mst1qzEe8v2zDcRnNXnrVyzua7e/jOs6M/WLaGV/ssUZdmpmyOO35C
KJVbsDicgZPCQsZ72xAAAAAAADBO1fnn4uKPHxTk5tHGl4Mrx5sdEBw0mcsy1TRJ1q4jE2M/5LmQ
h+ROw6fJ5xzD1y9c4N3athuD5enBkVszNffV4n0bpu13WrNhWoAd0U3zew90Z1wBh7og6dvIjRfk
hDBtra0UEv6RQ6YcPz/He+3kihNbNsxPlpLaBYjkwoFTQ8OD66UYhFg6OFopigtzMmI+LVLZLVxw
J5KQJm79epWm6W5iyagqFB6f/wkjZs1EX0vSXtQ5KckCwl4S6KbVCS0Xbf7o6zgJ0YQ1tiRPmB4j
Z4Vw3bw0G2xi5erB8aisVkhFJVWaBVxZVhbWXnatOdYW1ixVZZ6Qv2pRfsGaqLl3vvy1X+n8ogJJ
sVRN97CjuyOLY8do9FKWqyOLUfsgk77pnWerc5Pnf7RPqK5dM6kQph0vtfMZ6W1jRQAAAAAAwAgV
n1n60Y6TFgPDw6Zy3KytiFqaL8qRq0kHwXQKiYriyDV3VSVnNm05rQoMXxDsVBtPmLm46nBl2twv
7C0/YiAdfO8ZLeMKOJR5mRI5MeHN/mDDWCdToi7NFRdY/HdqVufyt6XQdMN6xLyo1cFOpippZray
QROa4THzw6ipnsrangjFqYKial9NdwlNeMavJAz2kg1zJtuJVkZt3iPm7xGO8uW1VxeDMtGew0Us
Xr1uIy2qLssXFhPiMGz75ql+NNSQSzNzlS534hibgOlzA6aT6uy90+Ynilx5q9dPaWVSY8KNiNoS
zEjVpEWShF0Zk2nyqvlJYO4b9lZsWEXiJ8sWp5GAGXM3DGc1finDI+KDqKlujT+FNFckVhNW4Os/
Lhxqr+l+kitUsJgEAAAAAACMUqkkQ1DGCo2cNpd7t0XGHRSi+Z+KE2vXLk6jF49jxz0Xe68veXWZ
KGH73jiBuFBhwvLwCZ8+Jby2t4Ise/e0j7I44YNkSfxUsdJ9/EuDz+75k/tW7Az2naZcWdbSqK9y
AqO+me7ZmuujDBdP9p3+I8XSnUy+ypPN9XUyrV1bHm8cJz/lgLBY5T3xPZvkL26M+mbNGK877RNN
95OVipDYj4M8GrRYKhLXrlwnnxj7CY8kbX75G7GKiCNf4dMnWIGzflw4yJ60QvN7r5ZKmrp/96Z9
WZpxCQ4eI8MmzhnL1qxfM3pgbZznWz9F1u2c+h1J6u5bTx/LOHn4nLDEZtLH0dFe0sS4vdtOiTSd
RFzZI58NmTPWx55+KHn+gbj4mFN1nUfYIRFhc+tGA6gqUvfH70wSCSWVKpoRefCWfxgeol0TtYMw
roCDwWTSnVsjEmTl8Fi+dgx7T3a900gtzb6QRzMvD95MfydNPwgmy9eX1cLqmOTOoZJJNM1vptdA
riuDHsaRHOs9yZU52dJqnk27dBBSi/mJJxRu08eytf3GMhma71qZKFFY5MVzsrJ8wCfVBZMVMMGP
nZwoyj2Xo6gLOPRYWW0OJc3OSM31Ge9pburoabDsEwAAAAAA2p2pBYtFzgkzJaVcdsO2vc3IhQtX
qxoOUZGLNi/alECGLvn4jQC7CkF83MpPNuQtfH953RVlRfHBeHFE5JwlXCfaIMrrfvLXw3xhGLtu
9EdBZkqqwi2iYcd8vaiqhPuPs94Mj12oSUBUuaW7VvATcwO9avutV+dnJQiJ34xBHs23gFyC5/wo
12uISvN7j2gSoo0b5gvMwmdHbfC1KeDvXbV9U6Rk7jczHtxaVJVk7OQPi164coSnOVHkb/poQ0wZ
e07kwhCONZGIUrPVMkLs5bmbPtp8kOk3JyoswNOc7t5tMZsXKaI2jHWSCfetjC8aOW/Ocg6LWVYk
zCk2uh73xlVk1JwzNoRnS6Rp8RGvzHkm8ttdAml1vadlCiXNmVhuHqzmOiyoxdvWrnhp5jJNIQmH
geHBtTkIUavKqlS1jXBTzUnMsLQ0q12b5sH2IM8/eDjXlDMqxFPbbMzUceD0sa5MdfGeFcuGT4ie
vZ2fIycGZ2rhxLKgP26qpNr3lVKL18+aM+S5WZrb9NjUu1tlzxk1nWNGStKXzYnyn7526WFRaTvt
XAAAAAAAMDwr71Fzn/eUJmwYPeH9FyLXzt6wNzG7orqZhUuFKYnFNqEzwsZ7s+wdPUMiwie7VpxI
unC3YKcJNyxsJs/NnskwZTLc/QO9FFkJmZrKA0RVlJokIl6BIw3aj8DSf9yCsT4elgxTS4aVJ2+E
Q+XJJLFM84w6Ly0lx4IdyjX09eOGWth71cUXEgQV7GfD5wz3dLFj+Y0NXxBsk8dPEZZpsV6G4+QZ
E0O8behulOWePphrHjpj2nSem4uljYv30MkTNKlNac7pRIlTxOwp47lu9nYs3+Hj5o61Fh7m56mI
qqxCZeHE9abLm9u7eY4M5vkZVfcNYnRFRk09A7fu9MlMSdlz6tyJs+nrPxKLPrgb+2lHLikWkdqR
FAunjXdr5mi170EsFR4/KGGFzPBpTQEem4AZH/wWfO5AEv/YqQz+/lhBbkXsB2O82q9oSLPu1eAw
dXP976eCpef0NStHCNIPJqUn8kUHt27IkURpk0ECAAAAAECHZBMwPeq3qRXiXLFQmJF4ir94fqL7
s7O2zxhk37jvg1pWLJUxHf3uVb6wZHE8zeNy8kvlPE2LwILl5flfcU1TN5/JnEMrk7LEvEAXybmD
OQzuvAEuBhzfzjTz8Hb9b8C8pVtosFvCfn56mc9IhvhgUpE9b4qfrqVDtdbs3jMtyy9UmXN8ne7u
EHN3b0dmilQsVwdYPGClTDs3jmPdTlbL8otkTFeuZ6PGsubxQoXmsvT6+g87uEkVxJ0zlKOKnT9T
zPZ09fP3G80b5IuAo80xWb7BE+ltJv/baSvSE+PTI7h3BkdZWZjT/5Xmi6XyQfZNNvUZHvPXTPNI
+Spyvzghvra0RO2jTDsz+kKVQlmt6cihlpdV1a7NrD2KRKiKTu7PqvYeN6nVVXyJleegqTMGTQ3P
3/nR2s3C43E5vOXcB2Y9DFL7qe70n1DVaGJCBqPJT1qtKKJnObE1Y1lqfVo3U4OjlrkHN3AuN3Bm
fkrU/Dh+0tETz7PHOxIAAAAAADBWTBsP70H0Nj5Mmb597YzDx08+7zPZjbRSXS2Ce1jcYB+rjfxU
yUBOEl9sN3AOx8C1EZkW9d+O4cLj+cXvThAUeVnwT5Q5TQ50bacLsU3tvZAHv+y//vWNu8UzGab1
Pllz7VmmxYAlm+c21Rbjrd7imMoXCbLFwv2xcTGHJi2MiuYZ09yXxjVERZnD56fmK+v+UXe0VAqp
7M5RZbC8B7jTwylOWRefVaDSlGbJzMyXNVoHkxUQNjHUgcjTjiZk31mVlSvbg0FUuRkCiZqUiU8I
Kwmx9vJujxl6ZNkpcdmMgGf9PFqTplSXiRJP5d4Z5cGs2xXK0rKaB7+SyXCxM6MpkFBYJCPqgtys
PBphWFqz7k8kVNLUfeki+go3H/cHJYUPVJp9JjFTKru7DbXrr5QpUCUYAAAAAODRwGC52jBJRYHm
j3wTZoPWDcPKkWWlKk4vvtP+InKpMFfJdHWzb6YHuj2HN9KuaE98Ygxf6uLPa+uO6qaOA0K55sLD
yXGHs2SePE0BiweiUQIxoP/2npWdmzNTmZNbdHe8jzIvu1hl4eRBrzozGVYWDFWZ8t5TBTnSZmoV
MOzdnKxUEkFuRePHPV1ZKsnJbGmTLzO18xw5dsyCqLdiNy+McJWm8iUyYkyMbZrYlL3zU2I1E5Ta
1RSINceS5elxd/YQYurJmxl4en6yVJCwedwRzUSn1ZxpP/neV43Gzif8eY/Eb2o7cSzUlM80dRwU
zk1cnCZaNWfeJkaNvLZS6aTGMaE0ceNaYV3UxzT3C5u2gMfS+tnmVKQeSS9w9VvGbWUqVpa789N9
i2ungDVVFeWV0GjD1c/TWotXsjiBbFZahjDm0+HxJkShyUTY/n4eDX5k1AhiNozbXinV5A+OoWED
74Yvysz42PWnigokmh4uqds3vbSfFRLxxnTfet9/tThmxYqDd6eJDZnxxvTanikqyemlG3eoLFju
DibVJcWFNFVx9fByMLL+TgAAAAAAUEeWeXRlUlUAj+2iaQSpZZKsuF0ild0wP80QCTXLwbo6Lbeg
jOdSO9bDnhMS7rl22/Z4TuS4uiKjCRLW+BkDXeh6mly7pUdoMCsh5ngew2P+cLe2709h4xc8wH7x
6ThiNmLeIC2uPTPsHR2ZCklOsTLATocZZ1vce3YDpwcfjYyP3+wQHuFrXsDfuy6pghMxiqvZk9Ze
vixZ/OnEXJ+pnualmcdjBJWkmavRVpyQ6Zxz67bHupOJd4uMMrhjB3l4B83kpi/b+u069cRwf7YL
kaannUkl7OnBbjJ+ckKZUwjPx8uOQTdJWELsh1sb19yXxhVwmHOeHxeuSklMk4jKCbFwHfFsyJyw
ofWqztqMjIzaYrdr5f4LhYpKKTHj+rKa+jIwvIaHjIj/+lja0bjsgQto+5zJCpk3S7Zxx7o0TT1N
S69hyxeOu39qVXlJbf0ODROrMjWNzUy1frZJ1bnpcQI1ZNVpogAAEABJREFUJyKwtZGkqcOgmRHF
cYfPCCQS+nbOnGHTw8eFalej1GV4+OoSsvmwSFhSRaMiDm/MkrD75luie8/C2t3bJzwibPJ/Y2fU
0lyxUFxZ9w9VebGovNKlrHEvDKmk+G4YaOZ+91kWJ2TOsyZ7Ui7kiem/rDlBo2ZODfLrABVDAAAA
AABAB1Zu7JFupw/Exwlza+cksHUdMTx8+/O82uoVDK/goICU2BmvnL47Taxb+Idzmdt3b1sUvUyt
mSZ2+odTwn1biAY0pUY58XE5XoEjXdvjsqiVZ2Cox+nNZT5alhe18goM99q8fn7UZp2miW1x75n7
RczdYLd70/a1cXXTxM6YO2esW23rkuH1bPiS4vhtUVHr1cR5SMj0YA8xv5n3YDpNXhhlFbd325a1
m8vphW0TdtC0gNrHx89baBW/d9uur+I2VjEtWC4OLM5Yn9qBQpXC+EMxW+tGBpixg6auft6tXeYV
NZguSqmIwMOhTN+yMlLgsXrDGyPbvIYNAAAAAACA0ajOTY5clMiaHb1meLvUgJDnrlu0OdX7rdhI
zIRgxIywyOgjQ1Wl8hw2hzsoAOkGAAAAAADAPSrpyfjjQju/Ldz2qXCpFqccSixxiojyQLph1NCD
AwAAAAAAADqKgqRNL228YOrFmzmj/nj5tlKdmzwjKj7Hjj05InzmcCcEHEYNAQcAAAAAAAAAGD3j
miYWAAAAAAAAAKAJCDgAAAAAAAAAwOgh4AAAAAAAAAAAo4eAAwAAAAAAAACMHgIOAAAAAAAAADB6
CDgAAAAAAAAAwOgh4AAAAAAAAAAAo4eAAwAAAAAAAACMHgIOAAAAAAAAADB6CDgAAAAAAAAAwOgh
4AAAAAAAAAAAo4eAAwAAAAAAAACMHgIOAAAAAAAAADB6CDgAAAAAAAAAwOgh4AAAAAAAAAAAo4eA
AwAAAAAAAACMHgIOAAAAAAAAADB6CDgAAAAAAAAAwOgh4AAAAAAAAAAAo4eAAwAAAAAAAACMHgIO
AAAAAAAAADB6CDgAAAAAAAAAwOgh4AAAAAAAAAAAo4eAAwAAAAAAAACMngkxKqlnswgAAAAAAAAA
tL2AIT7EeHRRSkUEAAAAAAAAAMCYYYgKAAAAAAAAABg9BBwAAAAAAAAAYPQQcAAAAAAAAACA0UPA
AQAAAAAAAABGDwEHAAAAAAAAABg9BBwAAAAAAAAAYPQQcAAAAAAAAACA0UPAAQAAAAAAAABGDwEH
AAAAAAAAABg9BBwAAAAAAAAAYPQQcAAAAAAAAACA0UPAAQAAAAAAAABGDwEHAAAAAAAAABg9BBwA
AAAAAAAAYPQQcAAAAAAAAACA0UPAAQAAQAAAAADA2CHgAAAAAAAAAACjh4ADAAAAAAAAAIweAg4A
AAAAAAAAMHoIOAAAAAAAAADA6CHgAAAAAAAAAACjh4ADAAAAAAAAAIweAg4AAAAAAAAAMHoIOAAA
AAAAAADA6CHgAAAAAAAAAACjh4ADAAAAAAAAAIweAg4AAAAAAAAAMHoIOAAAAAAAAADA6CHgAAAA
AAAAAACjh4ADAAAAAAAAAIweAg4AAAAAAAAAMHoIOAAAAAAAAADA6CHgAAAAAAAAAACjh4ADAAAA
AAAAAIweAg4AAAAAAAAAMHoIOAAAAAAAAADA6CHgAAAAAAAAAACjh4ADAAAAAAAAAIweAg4AAAAA
AAAAMHoIOAAAAAAAAADA6CHgAAAAAAAAAACjh4ADAAAAAAAAAIweAg4AAAAAAAAAMHomxHjUFCT/
+sHOm94zJr8faEVU0oPL9u6u8Hx35Siube2z/D+2/5B7pYLY+/pMn/GEr23dq6ovfr93VSIZFT1x
en9Toh/F5fMx32cIrlSpic24lRNf7H1n96lu5CX+knU6s7BQyXTu32/iK0N4Lq14r/L035bvvD1x
WXBgj+aPR93nvUbvdTW3t/H2H/LKC+49mPeelvE37v1SoGL0f2rFe/1dmHVbdf6z99Oy1fXX0n3K
yvGhdza7iZc8cDs/+PxqRe19m2EhK2a63dnHisKD208dEsiV5t39Xxn+ZiBLs7LyKxujTwjthy6N
HtiblCd/tjfmqvObKzWfsZx/dOFWiVLzyq42zt37Bw6ZGlq7KkX+zujE46U2IcvGv9KXZG5L+CzT
+e7x1Ty7PTrxdCnpNW780pcc7m5vs8e33rvUsu/33srhvha1e6bgyu4fzp7OrFDb2Hj7sse84OPb
w0RVkLHq/TNXandRCCN7VXTaFXWDowwAAAAAAAAdmDH14DCx6e1gT24XXi5X0H9VSC+WEoaLs7O5
5jnV1azt2y9dqbjNYNwuzczculN0gxie8kZJgdqyl33jx9WlhZmlzP7+3sN8LSsys77ceOaigmhL
VZ6WWEh8NW1sLZbuamNDlKU3zx5K+uznwv/epFwqvKpimHdVX716J4EghGnuMOwFn5CQ3r0Y9F82
Q0b5hLzYv6+NSQsvaZm5S79x43xG+XdnNHhYKfjh+G6abjC6EuXNtO3H916u1mptfTyH+TswSm+k
/fzH3ov1X1IhSCm5f/8pCiWXK4g5gxReKSlVkQdi9KZb24/jTO927eXvPW6MpzPjzor2bjmRmKmy
53py+3YtFIgyK27Xf/fMyxWllyWFagIAAAAAAADGw6iGqFjYO/e1IRVXb9L2raK0pFBJ7PuwbDSX
8quv8UVX1GZDZr/49baJU/t3VWZezCyoIYbWgzdq5aoxL/iaNd6w/kOjo5+Z/r+nZ8x7ZqpvV1JY
crlU23dXXLt4+qqlf5CDrTZLm7tOX/m/r1cO7UPb+YIr1+7GAIpS2vg344zqba+WCgvu9lqwcAgM
5b3y4sD+NJGxcQh6kfdKaP/+ti2+pEVMF/cxL/GmjHFukPDckCQLqkgv36Vb/rf5vX72pCKtqXji
fva8gRGRwbNH2WgynvIGiUVpZu6V8tsNF68pvVxYynAeNqw7uSrRJpGxcOkT+pL/mL70YFn6jvF/
cYxbXYcXlbL8ciFh+A59d96o2fNe2Lhl/MRed7t+MAjDhlmaWXgxs5xho0WfFgAAAAAAAOgojKsG
hy3Lu3dXdWFJgbK6okBaQcz69re8M+bgmpwwLPv3NmMyLXv3MiNq+ZUbWlzlN5i73SIU8kLaMrex
dbHRclyDMjv5akXf/sN6aT+kxcTC2ZXrTEhFRUFFXYxSU3qxpJTB8vXr3ddcdTmzQot8QYeXNE1R
UVKqJDa9ne0tTGxdHJzNaQJVUaHlvldVXS2sogFEX5f/MiNGL9deasnpi1UNu1DIL2fKCf3gXAft
E5kmMc1te9sTdeYfqz79PTmjXME0tagXZdj3ZTEuX0y8SJz7mjEIAAAAAAAAGAsjKzJq1ru/DUNZ
fqWwqvCiXG3O8r5TbUJVoaAX/E3MNU3Srua29MHb5RW3STtTSZO3Hz90jcl5YQhHq/4YNJi5mpxJ
+o/q7dK67gJdzS26ElJ9JwJQ0cZ/hdq8q/qGimF+u/SyFiM4dHhJM9QKFQ0bGOYmmn3PYDIYRK2U
KbUY33Hth72vv5YQc9HMf8bwUfXqXDB6OA/rTy6eltyov5JyaeZVFcOClCu7mpMqfRIZYuE8cV5g
SH9maWZ2zGcJUUv5meX3utt0Zdh3dyYVhWqrvs6azwIAAAAAAABGwsgCDhP7XiwbIr96teRiQRVt
i/au6yjB7GqjafDX1Larbys14x26Wph3Je1Kmfnz8RiBqlfIyBlBttrlFdXXUi5es/EM6W9OWue2
UhPomN5pgStp4/82Kb26a+sfpwuJ+prkcsWDBsjo8JJmMJhMuhVqZY1m36tVajUNO8zrNqypnfBf
kGHex5XTqytRy28oScMkwaz/MFfGZVHmjf8iKsVVybUKuovPfLk164qaFF7UPZEhmtEr7Feip+7Y
+NxUf0vllawfjt68F5cwbJ25XGdvrmffHqgtCgAAAAAAYESMbZpYC01V0duFgtyLhbXDIu60oc1s
7WuHpRSoiKqq4FoVfaRXD21ChuqCq4WXr5br3h3gDuXFn45+nijv8+KYJf9z0673BiHlhYlpVb2C
2L0sSKuoSiWCQkJovmOuaYSX08a/smufcSPfiw55+0Vnc7U08/IDWv+tf0n11YsldYUy1ArN4BHz
ui4bNBGwsbVnEGXBzYq7hVHMe9ho6lcwzG3MibqivIIura7SjNwxN7Otl+TY84bOnhc4xOb2lYMZ
wvL679XVvDeba1MhvHJvk6o1iQbDZtSMkCXRwVO5ZqRQon2Vk8ZUsoLaLhvMHs6jQj17EVJRKPuv
swjDyv+156Jn9u+F7hsAAAAAAADGxOiuUtuw+jsT4UVJBWFyfG3vJgOmfYI8+5zOTNt+tLy36srF
2+bcx7nO9T9b1cWjZ35I1/TpYNBm7ai7E6yWS37+9MRZteubK8cE9njge9eUX7yUmC4tuEgDFFXm
wTR1bwf/Uey+FjU3+H9sPXRTbdOjR3ne3u/zCMOWO+a/cp7Nra0gM+sicZ7OtW3F8BSl9OgPR3/J
lFxTd+1zJxmpLs0sKSU2/rzevr1NVDYVib8UXrsoVfDMm49NdHhJ1eWDv+1VOPi6qC6nFZbSnd+7
rvoJYbr0HsXNyE478/lnEvMC+pRNSJCz5qNb2Pj2NUs8fenzZfI+DGk2DaT8XRtFOYwerqFjup/9
+erRNClnDOvefmDYdvfn2iQeultKVCW/fFFObDz9uW79LYh9efZeQUnm1aogF6t7m3f/8VUUXDme
Irl4ufZgHU0jfXuPGqWpM6qqkOxcdqbUxdW3V9fyi1evEeLsbIU0AwAAAAAAwMgZXcDBtOzb25Jc
kRNi2b9eZUqL3k+8F2216+cMwdWu3iEjX3mhT8OqFrcLBbSJXcumqv8w9x46TZFRmnH+UGJdq/v2
tbTsawKpPdezrwVRVyg1RS8rbqQl1s1Oa8Pw69fftsWdq7h5Ollq4/+Mt7b9PerIs9PkxNxmyLih
r4yqTQRU8ouXK2jjv27+V6aNTW8bcvyipFDh1re5uEKHlxAzF18H++SStNNVaoYlZ5z/dP974YIV
b8ZzTPu0n0+XVNh7To30H9O/rmCqufcLT41TpiUKCrMJsff1eeWF3vd9VtNe/o8POZhy9uj5bP/h
vox6j/PYfRLPXKnb3oqSzMLb5n2d7Ws3z8aluz2RXMssL+dZ3V1hE8dXffXSoUOS2mKktQfr8u3+
wzQBB9PGecwY14MpkuMXVeb2PfxfGTJllANdcXvWpAUAAAAAAABD66KUigi0v/KMU8u3y0OiQ8a4
oNYDAAAAAAAAgJ7QuH44atSEFfJi/2FINwAAAAAAAAAMAD04AAAAAAAAAMDoGdssKgAAAAAAAAAA
90HAAQAAAAAAAABGDwEHAAAAAAAAABg9BBwAAAAAAAAAYPQQcAAAAAAAAACA0UPAAQAAAAAAAABG
DwEHAAAAAAAAABg9BBwAAAAAAAAAYPQQcAAAAAAAAACA0UPAAW3j3nUAABAASURBVAAAAAAAAABG
DwEHAAAAAAAAABg9BBwAAAAAAAAAYPQQcAAAAAAAAACA0UPAAQAAAAAAAABGz4RAh5Sc+vd7K7cR
nXwWPTMoYDABAJ28FPmJSHydtB7bo+dPWz4kAAAAAADwMKAHBwAAAAAAAAAYPQQcAAAAAAAAAGD0
jGyIylOT3qm6VU0eXa9NGRM5bQIBqKfoxs38ghuk7XXpQszNzWwszWysLS3NzQgAAAAAAIDxQA0O
gI4u6fezG75NIO3O1trC2tLCxsqip5O9d59eXp6u/fv1trY0JwAAAAAAAB0PAg4AaFp5pYLe6B1h
jvjoqTN1D7o4srz7uPl69xk76kl7O2sCAAAAAADQMSDgAIBWKCiW0tvx1HObY/c+PZTzfDBv2BO+
Xbuimg8AAAAAADxkCDgAQBe3b/9zKi2D3uztrJ8L8p8w+qnePR0JAAAAAADAQ4LrrgCgl9KyytiE
YxNnLF395Y+3qlUEAAAAAADgYUDAAQCGEf/rqclvLf876xIBAAAAAABodwg4AMBgCoqlr7+/fkvM
XgIAAAAAANC+EHAAgIF9F5+45ssfCQAAAAAAQDtCwAEAhrf711Nf/t8BAgAAAAAA0F4QcABAm/j2
58OxCccIAAAAAABAu0DAAQBt5Yudv6DmKAAAAAAAtA8EHADQhj7Z9MPt2/8QAAAAAACANmZCAADa
TJ6k+McDx1+ZGEyMx09bPiQAAAAAAGBs0IMDANrW17sO3iyXEQAAAAAAgLaEgAMA2payqnrjjj0E
AAAAAACgLRnZEJU/9nxBDOrNResFQt2LIC6fNy00mEcAOrCggMGfRc984GIl0nJpWWXxjZs5uZIL
V66d/jOTGM6vx9PmvT6pu60VAQAAAAAAaBuowQEAGg4sW3rr37fXCN4g+s8b0vLv9/62+9dTKlUN
MYQ/0s8jDQQAAAAAgLaDISoA0IQeLNuoN8L2fLX0cbY7MQT+2QsEAAAAAACgzaAHR2dXXikvKCqV
FJcWFEslRaVFJTdNmQz77jaam521U4/uHG8PS3Mz0jHcqladyczJyskrq5TL5EqZoqpSpqhUKOn9
m+WybqZMGysLGytzG2tLGytLa0uz7jbWj3u5PzHImz5FoPV6OvXYue7991ZtO5mWQfTz+5nz//77
b5cuXcjDIBCKrhaUlNwoK7pxs7i0rLDk5rWCkrqn6k4bW2uLj955tX/fXqRjUypvpZ+/dEGUR7+5
9MxX0K+AokouV1bIlXJFFf2CWFmYmZt1szTvZmVpTm89uts42NvR/9LvMv10ttaWpH3l5Rf9lZEt
KbpRKdN8YWUKpeY7K6+qlCuUVdW2VpY21hZ1X1tret/KwtXZnjd4QG9XRwIAAFqrLuZHzYnlKwjx
mvDjmjFeev3VIz3w4dJlZ81DP162nGtOAIg6Z+eKlxOK2ZOjY6e7mTb9SIdTXSxK2HVojyA/r7yK
/tP9+fdjZ3gafrB02ZmomTtOkoGrt70VYtfMI8X8N2fGCux4WzZMC7Aj0NYQcHRSIrEk+fezSX+c
FecXtbxk166PDRrQhzfE5+mhj7M9XEm7u337H2FO7p/nstMzczIv5qprbje3JG3d0RttvjZ6nMk0
8eN48YYMeIrr4+7mRKA16Amw4cO3ZizekJ4pInqQK6uE2bm+/fs0ejw3v/DYqXSik9HD/TzdnFtY
4Mq1wv3Hfj+U9Ge5TN7cMvdOGxoQkA6JBgFnsy7R8/+s8NJ5UV7LC9eGCFXFzTzr4sh6nO3u4+XO
9ek3wEB9c+5XWlbJF2TRDf4rI+f+72N99Lg0eWhozBEwxCeA64N0EgBAC+oCAV+gqL2bw0/MDfTy
RjABnZsqP27tps05NcTCkRfo52Fn7u7PQim4TgIBR+dSUFy6N/GP5D/O5kmKtXwJzRcEwkv0tiV2
n3cft1lTQwOf9CXtIitH/P3epNNnztML00QPKlVNqiCL3tZ/E9/TyT5s7PAp44aj1dQqUW+Ehc9d
SfSTfSX//oCDRmzbf/yV6KSfp2uTAYdSeWtP4umjJ89cvHyNtN5LkZ+IxNdJ67E9ev605UNiOL8k
/n4wiZ9x4QoxkIJiKb0dOy2g9z3cnMYF+Y8b5d+DZUsMoW63H0xKu5yny96rT1JYuvvXU/RG74/k
DXr9pbEDOnznGgCAh0ZVdDIpV3XnH8UnkyTTvdloy0FnVl0sOplbQ2wHrt/y1sg27TRh4RYaHuJO
XNkWBDoIBBydxb///vvTwRNbYvfrExbQBuq7H3/J8fKY/+bk+1uqhkI39Xjq3z/sSzZgu+6e60Wl
n3+35/tffnt10jNhzyHm0BbNtkb4D9RzoMrNchlpeyl/Zq7aGlciLSet9M8//5COgW787oMnfjn6
RwsdT/RHo6XNMfvo7Sm/x9ctmWlqyiC6ohu8a1/y3qO/y5WG7wVzgn+O3oY96TszfBxiDgCA+8ly
0xM1V6rZc8Kt475JzxPwhWVs9ISHzkylqJSpCbFzcmnr3IHpNHLCxJEEOhAEHJ3C9aIbH6yPMVRe
IMwRRyz4bObUcbS9QQzqVrVq/7E/4g4czy+4QdqStLxy4449/7fnt1cnPxM2FjGHVp5+gqNnwFFa
VkHa2Afrdh4+8SfRycOqD1JfembOz4dOnUw7d/t2+6Utf6Sfv6VS6RZwiMSSmITEpNNna27fJm3p
9J+Z9IaYAwDgPsqclHMiQljcYSHDbQr2p+8pyTqQXRHAs9Hq1Spp6uGju5IyBOJKpquHHzcwIsyj
mSWLUg8nJ6SJhNnFMibLizNgdHDQeJ7Tva4ipae+euHTjKaDeYcG1Qfo1fWD+1NOZIqFYqnKwZXL
YY8cHhjC/W9VRJW/M2rlZrFjxPqoyYr0bfv4qUKJVG3C8vAJnx4ezrXRpujDg9+lbrNz+XHx/JMC
UZ7Kmu3NDnl+XKhFyrTFxwu9wvasCfL47y9EpZifEnOYbkmxzMKR4+szOSzEXbD55RiJ+/Pv/zjD
8+4mVWQePrTt8AW6vXI1Ydqy3N08/AJ54cE+Lq38Y5Nuf2LKmZMCcU5+UWF5DWGYsRydAp6fOCeY
ba/NqjRH9tCupCzNkXXw8OPxIsLYeRtWNKquUpp7JjEpIzVTLJJIpTQRsLB2dvWYPHVKOJelU2UN
ZQ4/JS4pI10oLlRZu3t7BAQGNvrspfxvX1iRTvyn/RTpKtx3KI6eUZIqpgWLEzhuSQTPQ5taYS2f
isVnZs/Zwa8bsSVOfHliouaOxYDVm+eGNFXgq972OKbHJ+7hi4QlanqmhU6dOJPnRHdCdf65uLjE
BIG4UEHPwEERkWFTvet9ue6vuKGd6rKszZ98FZdT4x70+vrIoR5oixgOAo5H388HT26K2avnKI/7
bdt1qLSscsnbLxuqWXg57/o7y78sLJGS9qKJOb7dE//rqS8+mu3Ry5lAiwKf0HdokrQte3AolFXv
fvylQHiJ6Or2v/+Sh6dSrvxw3Xenz5wnRuKff/7ZHLsvNuEYaUd1McebL42d9UpoRwikAAAevjJx
Ir+YEOuAQLaLHSOU57hnf3Fq0oUCHs/lga+V5+9au2H92Spi4coL9LEn0pyk2BmCgQH3Jd6y7ORF
n8TzaztHWtqyrNRSYdppeosZMmH9wjG+tY1SU0+/mZNZher6r1OXZqYfE1fRFgfz7joL+Lui1p4W
aRYzsXRgWZVJ+Mn0lnJw8twt0xuNrKnK2b9jWopISkxYDtbMkkqpOGPzR0XS1QsX+D6gyIiW71LA
j41cwc8jJs6cgaEODFmJeNuKDan+TqrG61Om79wQmSBREWuOv5+7hbogh794kWiEV6N+ixUntmyY
f4QeDhNnrwEBrjZEIc3LPRe3XerOYU92a92FBKnw6LqYC6YOjiw7JyvLygJJpVQiPrh1Q6pg2vaF
vAe0h+mRXbFhvbCK2NYd2YqcU3EzBAMCGi9XIdwXvz5Z7ezKYrm6WtGtLakszKE7OSv1zYUbJri1
bqBTmWjT2q9ihLX7hAYlFso8YQa9xcUPXPLhtMmeDQ6Zqjhr3Ye7ToprmJolqwoVUsGR2GnF6tgP
A1v+aA8+FS2cxoeNcskVHUyRqCxcRwdq8iCmnUfLQ0hUxefWLco6KamhmRSLIaVnWswKUc7sqAWO
/MWfHBepa89ABT0D09cvkpINUVM9de/3SjShCX/pR7HHSsy4k99aPZ0eIDAkBByPuE82/bA38XfS
NvYcTrl1S/XJ/Aiit6TfBR9uiKmuVpN2JyksfWXemrWL33za73ECzbO3s7Y0N9NnDIL0Zlv14LhV
rZqxeKNuFTc6gsyLVxau+bblepwdSoVM8f7q7WcycsjD8M1Ph8+L8j5bMtPcrGMWbgcAaD+l2fyT
JYQ4DAzlaK4qewXz2Pv3iYT89Hy/8Q9oUatzkuI2n61ieoza8MmUO90rymiz86s4cU2DBeW52zZq
mpSsIRNWRwX52WlWW5qZvHRtPP/svmUxnrGRmsjAym3o1OlD679Oln008jD9s4E1OmIMpzYEoe26
lRtp7uAYOm/anEDP2p4I6tpV7eMnxG7iRkc3SC4q+SlqXkTU8jC2pgUoLzqwdfOylOKEuPRJ3i01
g7V9l7Jz27bz84j1iHlRq4Od6iYHESd9O2NjRqOrbbLMQ6toumHBnv/xrKl1BVxV0sQtGxYnN1iw
Opcfk1TcqLuK5uX5+TK7VreHWZyJsT+85fHfC9Wluec2r91xMG1vjHDAcm4LPXRqj6xQiyNLzDkT
5hyKdHNp0FHl0LK1xwVxe0/w3hrvqP1mV5zY+a0m3XAYuGThtMm1e6m6OGvbRvpgxrotKZyPx3jV
652hEqenuvJWfx0W4qZZsjRz7/yPEoVnE+OEftEtzN2jzalo6RYS5haQvVeQIslz8Jk+Y6I2kwqp
xBmpHsNWfz0lRPOtUeYc/vbNrRf4WzfMYBCX4NcPzRiq2UXy3F1rN68/K47ZlxUSNUjnVOJuRsMa
PXtW9Fg3lMsxuMcIPLrWfPlj26UbdX49nvbzwRNED/Q68Bc7f3l/9TcPJd2oU3Wreu7SLdviDhFo
kbWVXlXZb1a0SQ8OegotXPON/unGP208yKJJ//7773c/H3l94XojSjcu510Pn7vqYaUbdfhnL0x9
d9W9uX4BADqrCkFSFm1ku/OG1rUeTV19Qr1MiCL3oED6gL67cnHCfrGKsCbPGPdfa9zOZ+Z0XqNO
rbJc/gmJppP/nMg7TUrK3jcoesZA+p61JT+aWH118ZmVa/cJ1SaciNejh9eNd1AK9h/iK+gjbywJ
9rw7zoKhWdX0AUwiPXlEVNpwJc5Bb9xJNyhLp5DwEC6DqHKzRArSPC3fRS3mH08sIZZDxi0IdLqb
lzM8AifOGWLWcIUVqUf4eYRwwsIm35uehskKmR42umGRbpVcWqomTEcP54adBazc3FxaP0u7qaOb
R4NYhGHvOXROhB+LVKafkrT0F1VzR3YGz73xonSdbg3Hzph78MbNH+vhc5J2AAAQAElEQVRIFOKT
2ZVEe2XiRAFd3jp0Rvi9vWTq6DNz9jjNIcvhJ0qUDd/ZY84H4XXpBtGcTiEzg1mabiuZRS2ct7qd
ilpheCxYWJduUOZegePGa6aOrJJ5j1tWl25Qlp7jw/zot0OaIyrQsUiaulSwO3JRPF/hGv5B1HKk
G20DAccja+O3CXVzELS1zbH7CopLiU6UyluzP9zUzr3cm7Nt16F3Pv7yVrWKQDNMmXr1x1NW3SJt
YP03Caf/EhK9PZQBKnOWbtnyf/vbs+KGno6nnps2/9P2HErWnKuS4qlzV9GkgwAAdFbVxRcOaEYE
uI4IdL3TUmI6BQR7MkmNIOVcXot/0cgk5wQ0JXYdOLrh2AErr6EBrvUfUBfkiAtp447D82t4Pd/F
lxdAW/gluenFysZrl+fGrY09VkKcA6etft7zzrbJJScEUk21EE6j+g4MlqebO2035oulDdqN1hye
a/3r5KZ2LBfaYldVyuTNXxXT9l0qhYJ8FTHhDG9YHYPp5De8Ye+QMklqpmYnj+Y6NVihnUeIr3X9
B6wcPb0siEq4e/GWo4mZRYa4qqMuzRelnuIn7Nu7aefuddt3b0vRrFZaIpU1f3CbPbKejY7sXSql
ODsrMSllV/zeTdvpu+yN00QbVQW5Su3Ht8vys4TlhDj4hHg36FpCM44QbxO6yYLsygZr8xzY8HRi
OHta090uK6tq/pPpdCpqyXMgt/46mTZsB81ABy9/dv3Tg2nn5kKXklfKdbgsS/fzqdgZHx0XWgyY
vyZqAY+FbqhtBENUOqguRPfh5fS1tK3+/d4k0i6UVdUfrNv53WfvkVaiF94XrNz257ls0mGc/jPz
4y++X/X+6wSaUqZfFwxb69Zfv3gQ2t7+8cBxYgj/tm8NDvp29PxPFWQR45Fx4cqiNd/UPIyuLk1S
VN2av+LrmPXvsz1cCQBAp6MuEPAFCsL08gv5rynLcOHyuBYiPr1mnhvo5d1s18vqsspSTYPNqXHF
Sqa1l50Jkfz3LrJizehUe0cWq9EqGNaauKG8StqoP4VKmrh1x+acGqbXhNWzh/7XPlRICzQX2Itj
5kfFNLlNCmXDvzPMXBqP7DCzql1bS71+tXwXlVKq+VwsF4dG/TWIlYPmkxbe+7eqsoB+QAvWfRtj
7uJAA4563Rwc/WZGnMvZmiFK3rc4eR+xcORyfUICeSO4bvatLyFZXXxu89rYuJymhgarWooeWjiy
7g2OrEZp5lHNyJ2mpp5TqdU0a9CyEV6tqNLsVTvXRr1X6Ju6uNoQoVRW1iB6sLSzsWqweQxTphl9
QEXU9KM106+h9aei1uj2NJhygGlSe1WPwbIzr78HNBtZO+JJl9KG5Rnrv6H/wwpf+MZUb736REPL
EHB0UP/qcTl596ETf7Vv7/FzF67Q66i8IQNa9arPtu9OO3eRdDBHT53xYbtPnRBEoCHaIC+v1PX3
Rq3uttb3P6hPlldeKd+8cy8xTp/v2HOCf44Yj+tFN95ZvrXjpBt1blWr3l3+5U9bPrC2xN8KANDJ
qIpOJuVqLndLTi+OSq/XOqvSNMhJ8ckkyXRvtgH6wN9dtXbNXWXm/m+XpkiJg9/yhUG+TVzasOYF
+TU5WQbTtdVTjTSvfd6lEYbX2Ld+8j6XeEoklIhS0ySClGJByvF1XiHbP57o26qrPKqigxu/jcup
cR4yanqwD9vNycWBZW9JZJm7py0+nkcMpPjMKk26Yc19dlQo19PL1dHFkeYO6pz4DS/HiIku2ni8
eetORYMwXGOZwWLbVYhKpHFb47kfh4901KtbNLQAAccj6K+HMTZ+96+nWhVw7E38/eeDJ0mHtHHH
Hu8+blwOm0A9F6/kE/00GXDok+V99f2BSrmufRHv35J27MCx53BKu/WxMgi5smr2h5sNuLcNqOjG
zYWrt2/9ZO5jj2HQJQB0IrLc9MSc2pqRCmleU63R2pIE7IBmpq40tbO2p8uUFZWqSIMGv6oyp6x+
KUqGZv4IIi0tlsqIZ4O4RF2Zp+krYe1erxBmwam4xTFiFcNjzsLwkEZNOAtre7oxJdZ+EyZO92yz
1p2272LOsjMj4oqCkip6v/4TshJpg3GYTDOWBb2oIi0oU5MGnTiUBSVNVKmw8hw0md7oPVVFjoC/
M2bfsZzEVUcGxoZ5at8mr5ZkHcyuIQ686IVTAuolI9UK6QOHhbdwZPMaHFlSIOSnlxNL/7DVkUPr
DQVSy4pbU32j3pvKy4oLFcSj4ZsWSCpok5PlqP91iFadih2PHXvmhzzh9q9ihPz5H5HVH9/3BQED
wZ+DYBgpf2bekJZruXB6Zs7KLXGko6obO1Oi9cfpJE7/lUn0Y2dj4CEqNw0772x7JRz0y7Lqyx+J
8bh9+595H3/ZkSt6/nkue+v/HSAAAJ2IMiflnIjQ1um0Q79+fbbR7ec5kxxoIz/rQHaz85dZObLZ
toRIMo7lNgivZTlnUhuMYmDYe3u40LYrbQwXN7g+X5CpaR4TBzcvhzvtNFl28uKN6YWEFTrvjfD7
O+Fbuo7wppc6JAeTxG04b7y272Lt5csipEZ4KqugftUHVVH6KXGDMhAWTn6e9JKw5JigYf3LMnFi
ZotBANPGizdmbtgApmZfFd8NTdSlubnpmaKc4pY6O6hUUplaE9awGnQ2qRDyJQ+sbtnskc1tdGTV
MnkVXZtVw1EYRC45KWx1pS0rRx+OpgpGVmLDU666mD5So5kTxlP/khOtOBU7JlM79twP5swfYkYk
/MUfxSU2PgeU4mxRemauWMcKpnAHAg4wjH///ffnQye1WbK6Wr3k0x00RCD6YXv0fDF0xPKoabEb
Fv66cyX9dZ4c99lPWz5Ys+iNoKeGmJrq9QOuQqaY98lXBO5S19TsParvjDzdbVErWtMVIvqz79q5
3oeefjp4QiC8RPRDv5L0ixk5bcLWFe/s/vIj+m2l39mDOz757rMFM8PH9XPXt4jGzvijyal/EwCA
ToK2rvnFhJj5BbJd7n/W0iOE50hIZWrShYLm1mDHnjycLqPpMJ+Yf6clLMvnr9t+urDhglaegZM4
JkRxYfN2/r2mf3U+f1NMBm2IccaO4tZNAVtv2pQFw5tszdr4PT+KwyB5+2M38RtN8qIU81MSBAap
YK3luzDc/QN5FkR+du/K/fdmb6lI3x+37mzDshdMpxFjB9EsRLgrdvO9FcpzE7bEH2t4LUyWzd91
Kre0QTpSkZNZrKotG3HnbyCV9OT2DTMWb1i8P7+FOg5MC5YV/UtWnB733zsWJW7Z3Ghi2qY1OLJ3
mtCy/DPrtp7Oa7Acw8pOUx2tMCX5xN3FaB6xacVXcRLSanYek4Lpr/LKgzH7Ttxrt8vzE7YfEqiJ
5ZCgUEP02dHyVOzQLD2nLoxa4m/dRMZRlrX5I3pufB2T0xE7zBoRDFEBg/nlyO+zXgk16dq15cV2
7UsqLWt1z7f6/Hy93nxp7NCBXo0et7Oxoje2h+voYX60GRm3/3jcvmSdO9VfvHT1+72//W/iMwQ0
hV1O6d+lhe3ek3Rg7RM6fPvTYYVBZ5OxtbYIfMKXxx3Q06mHlYWZlYU5DZIUyiqZokpOb8qq8zl5
f6Sf17maL13Vjp+OED1YmHWbHhbywthhtlaN/+6g20xvgwb0nTl13Nnzl77edSg9U/cRdis3//A0
93E9w00AAKNQms0/WUJ/B7BDfVlNPW/uFejjvr84j17rzvcb79bkD0Zzv/A35udvWH+Wv3jWmU0c
Hy8iSRVKVRauXAeJoH6nPabT+BkTTy6KF6TFvTyTH8BxslJIhQJRnpowvSbMf9btzhSw8fuOlWj6
OzgXp2/bnl7/nZgO7MljB7kwiZV30JIZositF/asiD7pMSDA14k2+6vlRSLBBWE54UREh3INMLWE
lu9i6hYYPU8cuYLPj9kwep8rz9tamn1BVE6cvVxJjqR+TGHPC1s9uSgyQRK3IvqAK9vPVS1ME0uJ
NcfLWphTSe7uXVnxmW2fXlhv4cjjsj3s6D8lQqE4T0GIK29mmEfjizwt/rIydfOLCDw+P1l68NOl
6Ud8OBaVQoG4UG3izvGQCcUPCjlqj2zuhvXCBxxZF27QeI+MOPGFZbOi9/iznRX5J4U0jrHmcswF
re7EYe47YUq4YFOcmD9/Ti6X4+nCrMjLFglLaojtgLkzeB4GqXui1anY4Vm6TV4Yxdy4eVkKzTgI
wVgVQ0PA0bmMHsYdM3xoT2d7Oxtrezvrohs3aas17e+Lh4//qX//83KZXJidO9inXwvL0ObWzvhE
ooeJIU9/MGdqly4PqExpaW424+XnxgfzZi7ZmF9wg+jkh73JL48f9cDI5pF35Vrhl9/r2///scce
829lGVpDsbY0t7Yyt7bU1PWmJ3zpzQrykBSXlv108AQxkKCAwf97Idi3f5/7n7IwN6M30kNzn8YH
r0wMVipv/S44/2ty2ukz50lrxCb8Rr/aRFc0bflyxTvazHIy5PF+21fP++7nI1v+bz/RSXml4kBS
athzwwkAwCOuQpCUpZkK1ZfHaabEhpWr3wiP4zHi3IMCaYibU9MNP0u3qR9+4HH46K6kDIEw4yQx
YQdOmBvuU7p9raDhX4VWnkEb1ltv237owFnxyeTagh8MFvfZcQsieF73smtV7bVoheTYkfs6ADhU
+Q0fVFsPQlOGM9Y1ZVvc8RPCCwfFdVN9m7lzBk4KCwwPNlQDVdt3ceFN276ZHRefkigQ89NoYOQx
aV7YZMbxyE8l9FdpvWk1bPymR/3onbJtPz9VKDopIZZefksiQlzSvo7MIVZ36z6wfMdFv+l0QiAS
8E/zNTvDjOXqMSI4cGZ4vb1EG+T5NYThETq85Q9rMzLq/RjvfZv3nxMKM45paqMOiAifONmOH7lY
/ODsgR7Zj+mRPbQrKavuyLr7T1gwlZ2z5VNBCb0Wcm8x9oI10Zy4vdtOiYRp6UJCnDnDZkaM8cr+
9uXWj1IhdnRtUe4x+3YmiQRpxQLNQ2bu/kFzIsaNdDNYA16rU7Hjo0nNvDmmjM2Lk//LOGTFdXGY
X6gX6qbrpYtSKiKd2JuL1uvT9Xr5vGmhwTzSBpJT/35v5TZiOC+FjpwR/lwL83TuO/bHZ9t2V93S
ZdqjexbOeunF0BEtLLBxx57vf/mN6Oq1KWMip01o1UtuSMtfX7hOUvjAkkxNWx41LTSoTQ6x9n7Y
m7Th2wSiK9oM/ix6JtEV3YERCz4rLNG31+gTA72+XjXv/scNfqrXsbIwG/6k7wje4Ke4Pvdf0r9x
s4LGHFclxX8Isk7/lVnXzWfDB7NG8AbROy9FfiISXyetx/bo+dOWD1tYYPnn/7f/t1Sit6f8Ho+c
9ryXpxtpvavXi3/Yl0wzzfpf9hM/rbexsrh/4dKyyvGvf3CrWkV04tSj+zdr5vV06tGqV+2MP7o5
Zh/RiZtLj/3ffEIAAAB0pEzfsnLGESl78vux01ssC6rK37lo5eYc1qSPo6O55JlS0gAAEABJREFU
2rZI66ZBqQ6aFRs1yJ60q+r8lKj5cXwycPW2t0LsCHQwdZPXFI2Y98GGYBYBPaAHx6PP0d5uxYLX
uJx+LS82YfRTg/r3eTVqrVxZRXR18fLVFp6ll69/3H+c6OqFZ4e1Nt2gerBs10XPmvrOqtu3dan6
8d3uo+NG+T+ww8ij6tfjaeu3J+hzAf8e3hAf0i7qBkRMnRDcwlCFHt1t6K1/315jRgylJ8bhk3/S
A/1PG49QuXy1wCDpxrTJo9+Z/gLRVe+ejtGzw9+ZPnHX3uSdCUdVqpoWFt7+4yGd0w1bK8svP5nb
2nSDmh425tzF3NN/6lLUNr/gRmLKmZDAoQQAAOBBquUVKqaNVb3RE6WCQ+uSpPf3sJCVKZkNinEq
Mw/H78yh19sHtuZ6u7ogR1RgwV4Q5tPG6Yaa/u1mZVnvDyFVUWLMIb6COAfxuEg3OiBVpTCziOkV
GOGPdENfCDgecfbdbb77bIGzg1ZfFXc3p9ULX5+zdAvRVfaVay08+9X3B2pu3yY68fP1+iByKtEJ
28P17f+N1+2aML3In/Jn5nD/gaQz+ffff5P/OPv9L0nCHN1mQW9CgF97jE95Zhh34ayXWlXNtGvX
x0KDePRWIVOQtrQlVsdeCfUteuulKeNGEL1ZmpvNnDqOhoZbYvYeOv5nk8vQsCDh1xSiq8+iZ9Af
KUQnH8+bFvb2x7oNJvq/Pb8h4AAAAC2oC1J2vLw134XD5nqyiFyalysWiitVxIw3O3xyg6KYFalb
Vi4WMDhcNsfRRFZcnJebq6kuwfCYM2+cbytGRjC8wj5ICyNtTi7aNGfzQZUrl+vhwawpLS4S5dQN
fxgWPb29e46AVpisyZ9snEzAABBwPMpsrS2+WROlZbpR5ym/x2lj/lRaBtFJCx37lVXVzbWjtPH+
rBeJHl6ZEPTjgRO6tZcOn/zLqAOOskr5mYwHFG68/e8/0psVZRXyEmlZ9pX8i5euGbYQJg3a9J8m
44FGD+OuXviGzt1tmhyjYSg3pOUpf+o7z+7sV583SLpxT4/uNsujIl5+Pqgbs4naX/uP6T5vDv3K
cDlsoit6LF6f8uzar38irXfx8rUr1wr79HImAAAALWFYuQ4YwVHmlUkSD2fI1SYsV8+AZ3kjAgND
fBvVOmW4c324ZfnS3KyEtEoVw8zdkx0aOCgk2C/ArUOWS2Cy/HgDRJnSPEE6v7yKWLA4Xn7hXL/Q
4YO80H0DHnUIOB5l896Y3LunI2kl2oLSOeCgrhfdaLJTenpmjs5Tw44ZMbRvbxeiBwaD8eoLz+hW
yeIvXaef6CDOnr80c8lG8lC9MiGYtLGxI59csWA66ajS/r5I9MMb3P+1KWNIG/Du03QtjzRdz/zH
Hnvs3dd0H0RT54UxT23/8RAN3UjrncnIRsABAAAPZO87Zo2vNr9bzb3GTvtmLDEaTKeQGXNDCEBn
9BiBR9SAfr11q47p93hffUpOVMqbLuHxpx4xwdTxo4jeaAOY6KRCpqDXhAnoqrer49QJQaQtuTrb
fzjnFdKB6TP7KaktJbNKj84pOqiUKy9cukp08hR3gA7RaiM0lAx+mkt08qeRh5IAAAAAoBsEHI+s
N158luiEtit6uTgQXSmbGdrw1zkdr2A72tv5eHkQvXW3tdK50fXAIR7QgqXv/K9r17b9UbPq/Tda
KCnaEfwhyCJ6ePt/49t0BM390v6+QHQ1MmAwMYSB/T2JTs5kZOvcXwwAAAAAjBcCjkcTy9a6bsJL
3Xjq0btbrmiiB4e0vPLKtUKikwCuwWbf8NC15OFfGbggrKPRw7iDBvQlbSkoYPDjbHfSgeXlF90s
lxFd0Wjj2eFPkPb1lx5jagKf8CWG4NlLx4Fpyqrq86I8AgAAAACdDAKOR9NzQToOx6jD6m5NdFUp
V97/4B/pul++9vFyJwbS3U7Hz5UuzNF5/pfOjCZKS3Sd+0Z7L40fSTq2P8/pVYBj/DMBTGZ710v6
XdfvrKO9XatmsWkBy073H0QIJQEAAAA6IQQcj6ZhQ/W6gtrdWvf2SZNDVK7kXSe68vXWsZv6/XrY
2RCdqFQ1+ddLCLSGiyNr+5ooa8u2rS5OMxR9ZutoH5euFhA9BAXo3htLN8qq6hJpOdEJx3BfWHs9
Ao7LYt1/5gAAAACAkcIsKo+gLl26+LB7Ez3oU85AXdNETwepHv3zp7z9MekAyirlBigE0mnQy/jf
rIli2ereQNVSeBuXLzWICp2mAqnTtetjA9p9AI60rJLoKul3wZDnBORhK6/UfZ8DAAAAgJFCwPEI
6tPLuZspk+jBvFs3YlBl5bq3lzqIsgrdM5rOxs7G8ps1850dWKTtBT81hHR4ZXo0tgf07W3StStp
XzcfhS+sggAAAABAJ4OA4xE0oJ9e3TcoE4aBG1TSR6C9VI4LwlrhDe7/4Tv/c+rRnbQ9++427Ty3
iG70yQvcXfWdb1UHpY9CwGH0HwEAAAAAWgsBxyPI2VHfK+dMhoFPDH2mkOggblaiB8cD2FpZzntz
UmgQj7QXtocrMQblevQmsDNQwc5WKSsz+rO9tAwBBwAAAECng4DjEWRhpu8AE5PHDNmD499//30E
GhsYotKyZ4ZxF856qXv7tsadHNqjn4ie6PlfLtO9+093mzavY3I/6SPR/YHudhq6EQAAAADoNBBw
PILMzEyJfrqaGHJ6nZuPRDRQZvydUNqCtaX5mOFDX3h22EPpTGFrDONT9Ez37GwfQhP9ERhTRmr7
oSDgAAAAAOhUEHA8gvTvwdGF/p/hyGRKYvwqZKhZ2ICfL3t8cMDoYX5M5kP7MWJjbQQBh0JRRfRg
bdG28+w26dH4zurTcQYAAAAAjBECjkcQQ+8KGl0MmW8QC3MDz8nyUNTcvk06N0tzs8fZ7j5e7hwv
D98Bnh3h2ri1pREEHBYWZkQPiqpbpN09It/Zmn8IAAAAAHQmCDigCV0eM+QQFZbdQygiALqxMOtm
bWVhY2VuZWlO4wNrS3MbK4uezvYDvT37uvckHYylftlB+7DX7/yXyfXqAKIbW2uM7AAAgDtkmbtf
Wny80Ctsz5ogDyaBetQ58WtfjpG4P//+jzM89R0iXkdVdGL/obgkkVBSqaL/9JqwZ80YQ+32Uv63
L6xIJ/7TfvqQ59LSguqcnSteTihmT46One5mmM/VpGL+mzNjBXa8LRumBdiRDqwNDnSTys5Ezdxx
kgxcve2tELtmHoEHQcABbe6xxx6jF//lyofQTgMqKGDwZ9EzCTwkXbp0oTlRpVzHQR8V8ocwNgoB
BwAAwMOgTI/5av7+YkLM2EN4fm5mLE+2fYcIldSZ21dE7C9mR0THhrVl5GHUVEW7Fi1bn8OatDo6
2vchDDGGOgg4oD3Y2lgg4IBOi+YFOgcclQ+jHIaNMVRvBQAAeNTIi04KaLrx0FvIDBY3KIJIXbjW
yDLA6CDggPZgY2UpKSwlAJ2SrY3VtYISopM8SRFpdzbowQEAAND+1FUylSZe8LJjkIfK3jdwri8B
MEYIOKA9dLfRsb1kbWn+2ZIOMbzCKMo9QMdkq8dsL+nCnJrbt026diXtiGWje8AR/nzQ8Cc7xN9E
bM+HMHUxAEA7Uor56Qf55wQ5ErGkUk4I05bl7j1wZsS4kW71Lv6r8ndGrdwsdoxYHzVZkb5tHz9V
KJGqTVgePuHTw8O5No0u0ctyz+yMP31SIMpTWbM57JAJ40K1a2tXF4sSU86cFIhz8osKy2sIw4zl
6BTw/MQ5wQ8cZKFM37JyxpEKzpsL1/tKYnalpArz81TmbI5P6ISQyVynxp0IVEWph5MT0kTC7GIZ
k+XFGTA6OGg8z8nqvyWkBz5csewsGf3BsjU8m/ovTPhoxSqhzX/9I1q3c+gOT4k5TJcpllk4cnwH
TQ4f5U60p8zhp8QlZaQLxYUqa3dvj4DAwPBgHxfmnW2rHd1Qt6Ro1aw5qzR3rEM/Xrace19Xjnt1
GTa/FeJY99CdIhGE4TF/Q9RUzzvHrODUVy99mmEa+PqPC4faN1hDfuK+Q3F0H0qqmBYsTuC4JRE8
j/9++TeswVGWtTRy88Hy2i2LWcmLubNQg+Eq8qLUpDsHRcpkcThsLs9vcuDdT/dAKmnqvkO7krIE
4kqmq0cANzA8jOdbr+TEf9VDIh3T4xP30NNMUmn13+fS7NuEpAxBdn5eOcOdvjt3UGiwn2+9nKg1
56cuB1qWvXva/ON5mrvSPYuj9tx5uEFnHLoNB/ennMgUC8VSlYMrl8MeOTwwhFv/1AUDQMAB7cFa
1xk3KuXKfh49UREAjJqdHiewSlWTlZM3cEAf0o5srHX/VXv7n9tDB3oRAABoa/KiPTFxccXW7q7W
Lh5msjJpYblUlHZ8vkAU/vGcBb42DZeuytm/Y1qKSEpMWA7WzJJKqThj80dF0tULF9QbClHK3zVj
xek8YuLsNTDUlSGTiLd9tCE10EmlxeZIhUfXxVwwdXBk2TlZWVYWSCqlEvHBrRtSBdO2L+RpUSaz
RiY4FBmTUeDIDvAfyi7LF5zlrz975mRE1IYwz3u/lmTZyYs+iefXNrYtbVlWaqkw7TS9xQyZsH7h
GF8df99qs3OU6Ts3RyaIVcSaM8TP3U5dkJOyeH7WCC/thmCXiTat/SpGWLuwhbWzhTJPmEFvcfED
l3w4bbKnOWFac8aGhHvSmCAjT23NDfLzsqwdKeLaVLxk4RbgaXJSKE6VVIQ41h5olVQoqO3yqc5P
za2c6smq2+Y8gVhOTDhct/rphqr43LoPd50U1zA1W1JVqJAKjsROK1bHfhjY9GGyYI0IG1WdlHJM
XGPp5Tfeu7Z6OoPB5twZwFKdz1/6Ueyx2r6qNGVzVlcI0/j0lnAq7JuFQV4PPCiKooSNa09mMzhc
dogn3bFZx/bHHuNnrV8zbaRjg4+v2fJFGSclmndxcXW0sqh9Vp6fsHHzqrTKO/vWVl23b/cczlr9
8bQQtztr0Pr81PFAMx0HhU+uOniEL1SYuPvzAuq2nMEKuPsRCvi7otaeFqnpXRNLB5ZVmYSfTG8p
ByfP3TKdjYzDgBBwQHvo29uF6Opy3nU/X7SXwIjRkI7o4eipM+0ccPR0Ypl1M626VU1a78rVAgIA
AO3A0mnSwpUzPVn/NY1U0vT9sVExooSY9EmNZzyp5KeoeRFRy8PYmrauvOjA1s3LUooT4tIned9t
1pad27ydphvWI2bPWT227sq8OufwV5FbL0i12BwWZ2LsD295/HfNXF2ae27z2h0H0/bGCAcs59o8
cA15ZzPcn53104xBdZf9SzP3zv8oUbArLoETNd27NmiQ527bqEk3WEMmrI4K8qt9r9LM5KVr4/ln
9y2L8YyN1K2h+OCdI8s+tI42ei3Ycz6edWdjVNLELRsWJ2uzbypO7PxWk244DFyycNrk2pdXF2dt
20gfzFi3JYXz8RgvS3Pf4Im+3Kylgoy8MqeQsImT3ZrvOcNkcbhORCgRZkplXBvNR/qUh9UAABAA
SURBVFbkp+ZreiUw1VUiQW5pMKvug6Tm0Ga/q9+dvOMOlTgj1ZW3+uuwkNqePnX7WXg2MU7oF81t
qvAH02nkhImskqxj4mIXXsicRkVGVflxG3cdKzHhPD9tSfjQujijupge+m/jzsavOuKxPexB044o
xCdz2fM3zJrqWbdjiw5s3LAsJX1VzEBOw44nmi33+G/LaynT476l6YYlJ2T57JA7fZfk+Ynbv12c
nL5yO5t9N7XR8vzU+UCb2rEnT7WuFvKFOTbc5ycuaFhChWZAKzfSdMMxdN60OYGetX1G1LWn7j5+
QuwmLoqSGpIhZwMFaA6PO4Do6kxGDgEwZk9xHyd62P9bqqJ9a/R26dKFN6Q/0YkwR3yrWptLfQAA
oCdzj/rpBtG0e/2eD5/pZaLKTRcUqxst7Rz0xp0GPNGEIyHhIVwGUeVmie7M1qUW848nlhDLIeMW
BN9rwTK8gqfMHKLVBVFTRzePBpUjGPaeQ+dE+LFIZfopiUybVTjwFkwddG9Qg71vyPyxjkQtiTss
qivkJsvln5DQq/QD5kTeSTdqFwuKnjGQNqvzBHxhGdHNg3ZORfr+dBEhnLCwcO+7DVEmK2TqhNG2
Wqy9TJwoqNSMN5kRPvnuy00dfWbOHqd5lxx+oqS1BcUZLl4ezoQUCEWltb9yZbkXcsqJe2BIiCuR
Zl8QyTUPVpeIhcU032BzHRpmJQyPOR+E38sI6H6eGczSdHHILNLhykYB/1BcTo3lkCnLIobe66xh
6jhoTuQ4DoMIk/hC+QPXYcIJD5vseW/HOoVETORZECk9IXPVjbd8YXi9dIMGB+nbkoqJrd/yeRP/
G5ll6RYyY2q4K5GfTTkpUd/dJG3OT/0OdLOUgv2H+AoTTsQbS4I9746IYWhO3ekDmER68ogIpQoN
CAEHtAe2h2t3Wx37XiWmpBMAY9bb1dGBpfsvRpoXJBw+TdoXb7COoWR1tfpE6jkCAADtQy7NEZxL
PJy8c+fuddt3r4tJPFlcQ9SVOWWNAg5rDs+1/sVwUzuWix29Ol0pk9ctWSkU5KtoU3N4w7oJTKeA
4Z5aT1SqLs0XpZ7iJ+zbu6l2e7alFNGmo7REKtMi+mZx/Dh29R8w9wgc5K5peWflaRrJ6oIccSFt
vXJ4fg1HLrj48gLor9mS3PRi3aYee9DOKZOczNZ0hRjdqCCIIzvE1/qBa5flZwnLaXzjE+LdoBsL
zThCvGl4JBVkV7Y2WbBy8+HYEpXkglBzoJXizNxCzafwGeFlrdkPtYmJNDcrR01YXmyXRoNEPAc2
3IEMZ09reohlZVWtv0BRIawd2uPFYzcqt2Hq4Mmm+7BYktf4VLwPw63RjjV1ZI/nmBF1/slsaXXD
LQ9osOXqAmG6UEEsvQdyHBuu09KR42mmOXfy658SDzo/9TvQzZJLTgik9ATnclgNO7MwWJ5u7nQD
8sXSB8dAoC0MUYF28hTX52ByGmm9awUlObn5Xp5uBMBoDfcfGP/rKaKrnfFHx458ogdLr8sHrRLg
50N0lfTH2WdHPkEAAKBtKXMOx0ZtzShs4im1TN2oVWnm0nhiDjOr2hZpdd2CKqW0uIq2wVwcGldV
t3JwZBFRU+/SQO2ohNi4nKa6HKqU2jTgXdysGyUpVnZOzgySp5BKFbTJqpZptpDYO7JYjV7JsNbk
EeVVUgXRyQN3TmVBmaYUxX2Lmbs40HZvZctrr1ZUaToI2Lk6N6o5zrR2cbUhQqmsrPW5jKYMh9mx
s/mpucrxdlVCoZRY+AR4OnmpPCyTswQ0F/BW5wgkKmLG8W1QgIOytLOxarCjGaZMM/qAiqjpYWrd
BUm6Z2oPimDrMt7WJpegp+KDVkJ3rGXj/e/saE4b/tKGiZWlhY1pgy1XSyVSGk2o0naMfm5HU6s2
kSmqqommWKxW56d+B7pZCqlmtaQ4Zn5UTNMLKLXq4gTaQcAB7cR/8ADdAg4qds+xVe+9Th6GP/++
+ORgHfvqA9wTMGSAPgFHpVy5+NMd36yJ6tKlC2kXzg6s3q6OVyXFpPVO8M/l5hd6ujmTdld042Z1
tZpuOQEAeNSVCvZq0g0Lj9CwwBFeju6OTi6O5qaaCUSWLjuraa22K1XRwY3fxuXUOA8ZNT3Yh+3m
5OLAsrcksszd0xbXTS2hK2YT9+mHMyVG54EN/dZgWntxnchZsVAgKXWtTJXUMD192HYMlqePFyOD
RhvS4azU7ErC8OB66dH1QKst0fzH3X9Yw74Vd5+0c+LoM+Wtuon3uv8BpsfAUF9WE6cEw5rtXVsJ
te3Oz1aw5gX5eTRVcpXpqvV0M6AFBBzQTvS5IHz05JlJY4ZxOWzSXmpu3z6UnEaDFXp/77blBEA/
Qwd6E/2cPX/p25+PvPnSWGJoNMVw6tHd1LTx3x/+g/vrFnBQq7bEfbt2PmlHV68X79x99PCJv5bP
m4aAAwA6gQrhqYxCYsKNmLZkbL3u9CqltKyG6IBpzrIzI+KKghJ6ibtBvUNZSfEDC2lWS7IOZtcQ
B170wikB9Zpw1Qqp9sUFCvIrGyUXsrKiQgUhDjZWmr4PDM0UJ0RaWiyVEc8GHQ3UlXmaK+TW7nfa
0iZ11/lVika7Qi2T67ZzzFh0A8rpdXg1adBcVxaUPPiqvqmdtT0h8rJi+lkaVH5VVRZIKujWshx1
KDDJcPH2cCfivOwsoXelSEHcuR60kWzq6MFxJYLcc+nZLEEJIa4eeuULD8S0dqGnDVE7c4PmjHXS
MXVSSAvkjXZsVaGm74YJy7XlPcOwcmXRU8LKjTdzxiD75pfT9vzU70A3y8La3o6QEmu/CROne7bl
4YBaqMEB7YT+agoKGEx0tXrrj7dv/0PankpV8/PBk8+/8dHHX3yvc+sOoBFzM9Pnnwkg+vn6h4Ox
CceI4ahrarbFHZoy++Nbqiau9E16NpDoisYxx063U/Wcy1cLFq355oWZyw4k8Wk0SQAAOoWa2nEN
DCsLs/qtStqQOykhOrH28mXR1QpPZRXU/52gKko9lfvA7iAqlVQzEsHCmtXgQnSFkC/RvraAVJje
sEqoUpxyLo8QS0+2u6ZRyrD39nChSYGQn96whGpBJj9dU+TCzetONU2GlR1tGFcV5FfU7/lfXSxO
1W3nWLj5edKrwpJjgoZlOItFiZkPbvdaOWrqZZCSrMTsCtJge+gjNZraI54sHaIBzWodCBFnJSSJ
pHQlXrUrYbICvFmkXHzwcFYeIc5ePh66T1XfQN11EJW8UZ8KczbXjUlqBEnn8nSuIqHOP9lwx1YX
iw5optSle8a6xT1DU54B7poqJimp+S11kNH2/NTvQFOmTPpytarRtli6jtDMrSs5mCTGUJR2gIAD
2s/MV0KJrnLzCxes2kbTB9JmlFXVO+OPjnttydqvfyos0WbSL4BWmBH+HMOkK9HDv//++8XOXz5c
H0ODCaK3i5evvRS5YtuuQ+qapkOBvr1dgp/mEl3RiDA9s22nQMrKEb+zfOuUtz8+dlpAdw4BAOhE
zOxr2/CpR/iZd5topZnJiz/ZJ9RxJATD3T+IZ0HkZ/eu3H93TgdVRfr+uE1nH/xLh2nBsqINYHF6
HP9uVUh5UeKWzdrNonpXCX/l9pScOx9HLT61d9VheqmJNXLsAJfah6w8AydxTIjiwubtfPHd0KU6
n78pJoO+iDN2FPdOY96czXGld0VHDh3IvlPEQZadsnTFboFuO4fJGjF2EI1/hLtiN//3AXN3bY8/
Vq7Fy+08JgW7ElJ5MGbfiXvRjDw/Yfshuj2WQ4JCdbuqb+caoKmjWcwXVhJbj7tziJi7cz1YpFJw
lu46My+uk45F/u9j5WhDw4FSSaPuPAwPXkioK1HlHFoV33gqkNLcMwlJuVo06WsEcXHbBHd3bJko
YctevoIwOYGhng/o22LqOXR6oDU9Jdb9d+bcUV2We+DwmboHtT0/9TzQTDOW5lupLMhvVDXWxu/5
URwGydsfu4nfsGwqTfH4KQkCtDsMCUNUoP3Q9tLoYVzaFCE6OZWWMSt646r3X3fq0Z0YTnW1+tRf
GSf5GSfTMjC9JbQdZwfWC88O+/ngSaKfX4+nZV+++s7rk57202X22Zrbt4+n/r0/8Q/+3xcfuDAN
ZZJ+1/ELSxPDGYs3Ln775bDnhhODuiopPppyJvn3s5evFhAAgE7KnDMhhJsWLxDui3gtncd1IvlZ
fHEVbehyXfMFOvVTMHXjRc/LjVxxmh+zYfQ+V563tWbC0XLizHElwgd0xDB184sIPD4/WXrw06Xp
R3w4FpVCgbhQbeLO8ZAJxVq23py9PFQpcS/zEzlcV6YkSyChwYoJN+L1Bdy7k48wncbPmHhyUbwg
Le7lmfwAjpOVQioUiPLUhOk1Yf6z92a3JfbccdO9sjbnXFg/P2qzLctKXVumlO4cB7Fm4Ebr2fPC
V0+WRiaI41ZEH3Bl+7mqhWn0c1lzvKyFOQ+8tm/uO2FKuGBTnJg/f04ul+PpwqzIyxYJS2qI7YC5
M3geOtZfqO09kSZSaTq5+LjfnYDG3tOHbZFOAwLCcAvwNFQBDgaL48e1EPHTYl+KPBPg7WRvwWDz
Ro33tiF2PnPnhYg+ShQmbBiX4hHA8dBM2qKqFGdrTkjmkGkBwZ4PCFksXLl2+TEfRSd4sP3slMKz
Es0J4+C3fF6gFnuGFTJjWnr+V3vOxr/8ynEub4CXZmiJujRXlCosltv6recN9WrN+anfgbbhBLJZ
KemCb9a+nObD9bQ2ZbACxgYGODKsvIOWzBBFbr2wZ0X0SY8BAb6a4KlaXiQSXBCWE05EdCiXZYRl
ZTooBBzQrt763/jffj+r87XWcxeuTH5reeS0CS+OG6FntcWqW9Wn/sw8nnru9zNC5BrQPl5/cey+
Y39UV+tbZuzKtcK5S7fwBvd/7cWxXE4/bV4iV1adFV5KF+YcSvqzXKZtL1IaSo4ZPvToqTNEV6u/
/JG+fNm709xcehD9XMqTJP/+d/IfZ+nHJwAAnZ6VZ9CW9axtMYcOCiT8FBppmHGCwuaE+RRsXyvQ
cZQKceFNjd3M3hl//KRAzE+jiQA7fN6ESXb8SOEDR5rYjIx6P8Z73+b954TCjGOauokDIsInTqav
XaxlwGFiHxi+LEK0bfuhY2kZmvKQQ3xCJ4RMbjhhJ/3UG9Zb02UOnBWfTBZrHmKwuM+OWxDB86o/
FsPSbfrHUVZb4zalSOTlUqlm50ycP9VDtHGtbgEHTRP8ps/50TslZj//hFB0UkIsvXhLIkLYOd9G
5GgxeMGOvWBNlHvMvp1JIkFace2lAzN3/6A5EeNGuulclIHh4unhTkQiYkJjrf9mlrHzCHA14efU
aApwOBqs4kNt/lW0dONxgfjCMfEF+gjb0i/EWzNBiZX3xO3rPeLiEhP4dw8KMWF5eI5+3m/y834u
D1y1hVv4B9MmH4nftF90UkwsHTxG8AIjwni+dtptmZ1P9JqFfvGHdiZlCFLuXEdlOrhyg0Lsih9u
AAAQAElEQVRCxo4KuLMS7c9PvQ60PTdseYRyZcyFPGF6npA+wKrm8mrLrzK8xr4V65qyLe74CeGF
g7U7UHMOcAZOCgsMD3ZDumFAXZRSEenE3ly0XiC8RHS1fN600GAeaQPJqX+/t3Ib0cln0TP1qXah
57tHvTH5lYnBLSwQve67Iyf+IvqhF8OfHe43Lojn7uak5UtoopGTm59zRXLx8lV658rVQm2G6/d2
dXzoRUZ/2Ju04dsEoit6MtBTgnRUD/dUb9JLkZ+IxNdJ67E9ev605cOWl9kSs/e7+ERiUI+z3QcO
6OPm3MPFyb6nA8ujl/MNaXmxtLyoRFoiLb92veRs1uXLeS19ohM/ra8r4Ha/q9eLX5i5TM8BIF27
PhbA9Xl2+BMjeYPur2baHElhad23NSdXknPlWmmZVsNfVy54DZPUAgAYFWX6lpUzjlRw3vxg+wQn
tPQAQB/owQHtbcbLz+kfcBSWSGkrkd5o0uHr7TFoQB+vPm5WlhbWluY9utvcuFlRXFpWUFxaVFJW
eENadKMs/3pJbj6u+sLD9+rkkN2/psiVVcRwzovy6I20jd49HceNelLnOZ7r3L79z+m/hPRG7w95
vB/9wvr272NvZ21jZW5jbWlpbpaXX1QkLbteVHqjtPx6Mf3OSrMv5yuqbhEAAAAAAK0h4ID2RttL
UW9M1qdLQn006aC3xJR2mq8BQE80g/tkfkTUiq+NqCjmvDcnC85fKig2TAWss+cv0RsBAAAAADA0
zKICD8ErE4MnjdV9BkoAozbcf+DCWS8S42FrZbn147k0miEAAAAAAB0YAg54OBa/9dKwJzgEoFOa
Mm5E+PNBxHj0dnX8YulsBgOd/gAAwODM/SJXnv11SywKcACA3hBwwMPx2GOPrV30Zv9+vQlApzT/
zcltUSG17Qwc0GfF/OkEAAAAAKCjQsABD003U+bmZZH9+/YiAJ1Ply5dPoue+bSfDzEezwzjRs8O
JwAAAAAAHRICDniYuttaxax//5WJxtRXH8CANi2fM++NSQyTrsRITBob+MPGRS6OLAIAAAAA0MEg
4ICHjGFiEvVG2OblkbbWFgSg8/nfxGdiNyxydbYnRmIA2333lg+fGcYlAAAAAAAdCQIO6BCe8nv8
5y0f+vl6kQ6mR3cbAtDGvPu40fP/uVH+xEiYm3dbu+jNpe++2s2USToYayvM9gIAAADQSaEkPnQU
PVi221a9m/Jn5v/98tvfWZfJQ+Xm0iMoYEjw00MGoAwqtAuzbqafzI94adzwb3cfPZWWQYzB888E
BAwZ8OOBE3uOpMgUVeThYTBMeEMGBAUMpjcavhAAAAAA6JQQcEAH0qVLl+H+A+ktK0cck3DsOP/c
v//+S9pRLxeHoKeGBNFcA6VP4WHw8fLY+OFbV68Xf7/n2C+Jf5C2x2SaBAzx6cbUsSMGzSXnTp/4
xovP7kk8HbfveHFpGWlHdON5Q3xoqDGKNwi5BgAAAAAg4ICOiDbzPouemV9w4//2/nYomV9drSZt
xsWRNcSn76DH+/lx2DTgIAAPW++ejh/M/d/MqaE/HjiRcDhFrjR85wgLs27DnuCM5A16eujjZt1M
iX5ouPC/ic+8PH7U0ZNnvv8l6VKehLQZGmr4ensOHtB3yOP9Bg3oa2rKIAAAAAAAtboopSICHU9u
fuGxU+lEJ6OH+3m6ORM96PPuAdwBvv37EMO5Va06nyPOuJgrpP+9cKVCpiD6oS0iun+8PN2G+nr5
+bLpJWjSsWVevJIquEB05e7mNGb4UAJai//1lLSskrQey8467LnhxKDUavXFK/nCbLEwm34F8gpL
pERXXbs+5sP2eHKg1xOD+vv292CYtFXAfa2ghG5tRnZuVk7excvXiN4c7e369HYZOKAPzSK5HDYB
AAAAAGgKAg4wMlevF2dm5+blF1fIFXK5UqaokiuqKhVKmVx5s1xGFzA3M+1myjRl0psJvUNvLFvr
3j0dXJx79HZx6OXco4e9HQEwTqVllRkXLotyJTTpo6e9QnPyV8lkSnqffhFoGlh/YTsbSw835949
Hd3dHOmdIQP6tv84DrpNNJ05L8qjmZFcQbezSqGsqpQpZIpb9L90k5n0e8qkGN1M6c3UlMmwNO/W
05Hl5uLo6qL5zvZ170kAAAAAALSAgAMAAAAAAAAAjB6miQUAAAAAAAAAo4eAAwAAAADgkaFM3xI9
5LnIafuKqonxkWXufu65WUOiksWqe4/soo/4L0opqD8QU1V0Iv7bN2e+708X1ix/tHZ5pfjU3kVR
0c9MqH1wwoYDxQTovkpYFDnkueiVmUrSGZSdiZoya8iUrxLbdW436CgwiwoAAAAAgLEpPjN7zg4+
Y+D6LW+N7HTlxZTpMV/N30/TCzP2EJ6fmxnLk23PJKWC+MhP+YWEsDwGhPo6sew8vCxIh6Mq2rVo
2foc1qTV0dG+5qSTUmduXxGxv5gdER0b5qbvdG4A9SDgAAAAAACADorpOCh8MkPl5mHFvPuQvOik
gKYbjTICpZAvoukGe/L730z3tCJwF9OaEzwuwovh59g55la3cAsND3EnruwOGG9B20PAAQAAAAAA
HZSpo8/U6T4NHlJXyVSEMFhedvVb7OpqhZoQMxc3G6QbDZl7BY/xIp0G02nkhIkjCXRSmEUFAAAA
AMCIqMX7Nkz6Rtz4Ydu64SrK9C0rZxyp4Ly5cD1XejDu+MHM3LzyGksH14Cw8Oix9bo2qPJ3Rq3c
LHaMWB8VquDH7EtPz5EUKlznbF443VMTHJRm8+MOnxEIxcISNcvDk+s7MCTYb6SnTaO3rS4WHdyf
ciJTLBRLVQ6uXA575PDAEK6TNimDLPfMzvjTJwWiPJU1m8MOmTAulJEybfHxQq+wPWuCPGq7bMgy
d720+LSUE/7Lx4EupG58B9GG+/Pvx86483kf+FlK+d++sCKd+E/7KdIxPT5xj0CcI6m0Cnz9x4VD
7TXPK3P4KQlJGYLs/LxyhjuHzeUOCg328/0vYdFqt8uyd0+bfzyv8Za2MFyl3mp9JTG7UlKF+Xkq
czbHJ3RCyGSu03+DO1o4mq7ShI9WrBLa3PcuSjGfH5eUIczOFZXXMG0dvbzZo4ODxvPqHTt5UWpS
ckKaSJhdLGWyOPSD8/wmB/q4MMkDyPMPxO3dw5fklFSqiImlA8vLkz2ibuVlWUsjNx8sb/yK+sNV
6o5XqlAsKlE7e3hyuLzwCfX3NiHF/DdnxgrseFvWjGMKju5MuiDMkcodhm3fPNVPfSZq5o6TZODq
bW+F1B+9pc1naWGzCRgH9OAAAAAAADAiDCvvwIhnGQePiKSExXt2YF0QwHRgu//XJ79GJkycH5cu
VBBLWxaLIZWWSI5t3VCoiNoS1mj4RlVO/NcJaWI5MWO5Oro7WNeuTJkevzkqhj5ImbEczGVi0TF6
258y6YOoaN5/uUABf1fU2tMiNb2raQ1alUn4yfSWcnDy3C3T2S23CUv5u2asOJ1HTJy9Boa6MmQS
8baPNqQGOqlaeA3TmjM2JNyTtlQz8tTW3CA/L8v/PghtrvNLiPMQ3kg3M7qX3P1ZVq35LJSq+Ny6
RRknJYRpy3JxdbSyqG1Ry/MTNm5elVapuW9h7WyrzhNm0Nuew1mrP54W4la/F8kDdnvtcJuqg0f4
QoWJuz8voG7MCIMV8IDBIzUywaHImIwCR3aA/1B2Wb7gLH/92TMnI6I2aHU0m1BdfGbdJ7F7xDW1
G2Dt7GptxVCXCk9vLmb5ccd41b6sOp+/9KPYYyW1O96W5ayuEKbx6S3hVNg3C4Pq7fn7yEWbPtoU
k1ND18zmDPRyYMjKpHmalZv7cSZ6WbBGhI2qTko5Jq6x9PIb721duw0MNsdak26opCe2f7X4iERz
GjDMnB3MpXeO19FJ895aMNypQcEORdGBLWuPna2s/QiOLg7mzX5ebT5Ly5vdwueFjgQBBwAAAACA
MbH35s21M8lJEfEZrpOnTmmyyGheWrqzf1jMvCBfTcNMmbnv2/nfXBDuS0wNfCvEsf6Clfw0wnsz
avkEtv3dh0r5cUtpIuAwcP68KZN9WbVNSmXm4djFWzP2bIkP8H6j7h1po3HlRppuOIbOmzYn0NNe
07hUl2YmL127j58Qu4nbYhHNsnObt9N0w3rE7Dmrx9Zdt1fnHP4qcusFKWmBuW/wRF9u1lJBRl6Z
U0jYxMn/5QsViWXnaMDhFTxuwXAW+e+zxGvzWeqoxBmpHrzVX4eFuP1X2iM97luablhyQpbPDhlZ
97g8P3H7t4uT01duZ7M/DPRgarvbTe3Yk6daVwv5whwb7vMTF2hdZDTvbIb7s7N+mjGorrtBaebe
+R8lCnbFJXCipnvXX0kTR5Pcnxip8hPW1qYbrgPnzw6f7GtzNzVQFuRW3al1osqP27jrWIkJ5/lp
S8KH1jXvq4vPbV77bdzZ+FVHPLaHeTZXHLQg7WhcTg3Lf1rsQl69/hF05ZVWmvVohpCwSrKOiYtd
eCFzGhYZLUjZtZSmGwzH0Mg3FgS7aeIbVRHd2/TBPVvjvDznTK6fKCnEx3I8Ij5eOJPL+m8lZU18
Xm0+y4M2G4wDpokFAAAAAHjkuI5afaeZTWpzgXGhHoSUS9IljecKdQ6a1qA9LM89uItfSFjh86ZN
9b3XbjT3HRu+INCalJ9LENRFEErB/kN8hQkn4o0lwXXpBsWw9w2Knj6ASaQnj4hKm904tZh/PLGE
WA4ZRxuxd9+C4RU8ZeYQg15/1faz3MXwmLMwvF66QUOc9G1JxcTWb/m8iSPvPW7pFjJjargrkZ9N
OSlRN1iD1ru9dRx4C6YOutfqtvcNmT/WkaglcYcb7+TGR7Mpstz0PZp+Ch7zF74x9b90Q7PBLp51
3V5IAf8Qbe1bDpmyLGLovc4Lpo6D5kSO4zCIMIkvlDe3erWsrJKGKixXR1aDDhV05Q8a6KGSpp8S
0RW7j516J90gmpoaIRHh4XQ3KnITBdKGkx+bjZj9xtz66UZTtPssemw2dCQIOAAAAAAAHjXu3EEe
9S87W7K8HM1oKiGVVzVc0JrDc63fHq4uyUgU0xY1O8CzUf8Cc3eOE5PU5GUXyei/5JITmnSAxeU0
al4yWJ5u7oRI88XSZtvAlUJBvoqYcIY3rIDAdAoY7vnA8g7a0/az3OM5sOFoEXWBsHa8ifdAjmPD
FVg6cjzp/pQK8xskF1rv9tZhcfw4DfrpmHsEDnLXvH1WXoOd3PhoNoV+qKw8ummcwJGuzQ2NqRCm
iKTExIvHblRuw9TBk023pFiSV6Zu5rWaE4BFiGh/7NKd/NT81iQ7ivzU3BpCHEcEujbIFGiiNNyV
kJocobhBImXhNsKb9aCVavlZ9Nhs6EgwRAUAAAAA4BFjYnVf/QWmpqKEsrpxs9TMvsFcJERWLNW0
IUv4kS/ym1y1rExJr6JbKaQFmrEAxTHzo2KaXE6hlJFmqJTSYtrgZ7k4mDV6xsrBkUU0s70ahLaf
vOLZZwAAEABJREFU5e4/LS1sTBvsNbVUIqVX9VVpO0Y/t6OpFZjIFFXV5F4nCO13e+u4uDVerZWd
kzOD5CmkUgXd7nsPNz6aTVHLyjRpi72bo1VzYZKqskBzgIhg6zLe1mZW0vwnsueMWxCUuzS5+FhC
7LEEwnTwGMHzGxk4iIYRLXe1qFZVaT6OBcvdrlEgxWA5sCyJRE6PFz0e9zabYW3/wDxM68+i82ZD
h4KAAwAAAACg82q6hWjhERrs0VTPfIYzx63e49a8ID+PpioUMF21mGujfWj7WZrYF3UPMD0Ghvo2
1cplWLO9rR9a65ep5WO6r9zdf1iTBVCZdk6cFpIUJisk6gP2cP5JQb4w+0JqjvjYfnqLd3921vbI
QS10MDFt7fYzH5jm1C2m+c+DP4uumw0dCgIOAAAAAAC4w9SOxSJEauEaGj7Fr4XaihbW9naElFj7
TZhYN61sKzDNWXZmRFxRUEIvrTe4Vi8rKZYSg9H2szSLYeXKYhKplRtv5oyH2cQtyNeUh6ifpMjK
igoVhDjYWFm0cl2a3hDW9EOV5hfLVJ5Nd+JgWrvQA0TUztygOWOddEpwGB7cQA9u7V15UWpK4qbt
fNGR+G2B7JZKzzKt7enHKZfmlSmJY/3F1NISzYAnlqO1VWsjnNZ9Fp02GzoS1OAAAAAAADA2zNrm
rlqtUhHDsnL14TjQ5CLjoLCipeUsXUdoJviUHEwSy0hrWXv50uShRngqq6D+9quKUk/lGvADaftZ
msVw8R7gTiMSQUpqvn6DTOoxZdJrzGpVa9YnFaYLG0wOohSnnMujB8GT7d7q4IZh7812p+13YcoJ
SXMbYc7mujFJjSDpXJ6c6MvSKWDshJk8erZIRbl3qoSa1mZiKnnDDbBz4nrTMKL4ZIqkwUklz088
JaHX5t0b9bjRiq6fpanNho4PAQcAAAAAgLFh2LDotW6FNKfM0NUQLT3CwwZYksqDW+IONGrVq6Sp
Sckn7jxo4/f8KA6D5O2P3cRv1PxTivkpjScoabj17v5BPAsiP7t35f6784CoKtL3x206W0Mewmdp
lqnn0OmB1kRxYd32lJyGzePqstwDh8/ktLb9zzRjaQpMKAvyK1vRZi7hr/xvA9TiU3tXHS4mhDVy
7AAX0mpWnoHh/mZ0NZs37D7RoJqmsiBXWpssMDx4IaGuRJVzaFV844laSnPPJCTlNp9qKXNOJR/I
bHhKlBUL8itpsOXseGdEj5WjDZOuStKoww4rYOwgZ0LyDu/eJriXSVWkx8fHiQmxHRTO06E7iZaf
RavNrs4/s+6TTVEbjqaXEeiYMEQFAAAAAMDYWLqG8Bz37C+OWbRSwGVzHM2YDuzQsYM8DFCDgeER
PDVauGFxSsayWe/HDPHhutHWnVpWLEkXiAvVrPDVvJFumuvvVt5BS2aIIrde2LMi+qTHgABfzWya
1fIikeCCsJxwIqJDm5+/09SNFz0vN3LFaX7MhtH7XHne1tLsC6Jy4sxxJUKJ/p0GWvtZmscKmTEt
Pf+rPWfjX37lOJc3wEtTr0FdmitKFRbLbf3W84Z6kVax4QSyWSnpgm/Wvpzmw/W0NmXQVn1gk+Uh
7nH28lClxL3MT+RwXZmSLIGExkAm3IjXF3BtiA6Y9EOFp+buOCY+PX/WaUtXdgDH0UpRLBSI8hwm
xG4Y40XPIjufufNCRB8lChM2jEvxCOB4uFhqCnaKs7P44irmkGkBwZ7NdaaQChKXJcevcmWP4Lja
M6sKcnOFQk2QwfIfN/POBjNYHD+uhYifFvtS5JkAbyd7CwabN2q8t409d8KCINH8ZEncR8vSh/h4
2dEMQsQX05SBNXrGxAA7ogvtPosWm01UZeITaRcKGTUjpo4h0CEh4HikZOWIz4vyskR5kqJShbJa
eYtSKW9VV91qRUD8wpinP5jzCgGAzic59e/3Vm4jOvksemZQwGACAADtxNwvbNqSsthVKcXCNL6Q
PmAr5Qw3SMBR2wBe+L4z99C2+HT+2fS8s7UPWrA4XN7k4FGT/ytGwPAa+1asa8q2uOMnhBcOii/U
Pmjmzhk4KSwwPNit5YvtLrypsZvZO+OPnxSI+Wl0+9nh8yZMsuNHGjLg0P6zNM/OJ3rNQr/4QzuT
MgQppwV1a3Vw5QaFhIwdpUOT254btjxCuTLmQp4wPU9z5FjVXF6LAYeJfWD4sgjRtu2HjqVlaCqb
DvEJnRAymeukc31TU8ehyzfY+O08tDNFVCgRHZOI6Go53GFzggfdKw1r5T1x+3qPuLjEBL74ZLK4
bktYHp6jn/eb/Lxf8z1HzNkTwufbZaQKRSePiDQDjhjWzh4DJo0dMzOYfW/Sk9qEq2jpxuMC8YVj
tWcO29IvxNvGlNiMjHx/u2f85vhzwrPpotqFWR4Dw6dPCefqPpuJFp9Fq82Gjq+LUioiYMwqZIrD
J/787bTg3IUrxBAQcAB0Wgg4AAAAOhJl+paVM45UcN78YPsEJ0xWCvBA6MFhxM5k5Oz+9VTyH2cJ
AAAAAAAAQOeGgMMolZZVrv3qJ0QbnccPe5M2fJtA2pKpKcOUwWAyGUyGiSmTYaq5w7CyNPdwc3R1
6tHL1bG3i4OzA4sAAAAAAAB0SAg4jM+eo6e/2PGLXFlFAAynulpNb/c//kf6+fr/9O7jNrB/n0D/
gbzB/QkAAAAAAECHgYDDyPx88OTar38iAA9J9pV8evv50ElrS/Onh3JG8gYGcH3MumFMKAAAAIDB
mftFrjwbSQBASwg4jMmJ1L+RbkAHUSlXHj7xJ71ZmHULf37U/yY9Y2luRgCgDby5aL1AeIm0nrMD
69edKwkAAABA5/AYASMhLa+MXreTAHQwiqpb3/x0+LmIJdt//FWpvEUAAAAAAAAeBgQcRmPTd7/c
qlYRgA5Jpqj6+oeDz70W/XvDmh0AAAAAAADtAwGHcbh8teBgchoB6NgqZIp3l395COcqAAAAAAC0
OwQcxmHNlz8SAGPwzz//fLQhZtuuQwQAAAAAAKAdIeAwAuJrhWfP61JeDuBh2RZ3aM/hFAIAAAAA
ANBeEHAYAd2K5wM8XBu/21NcWkYAAAAAAADaBaaJNQKC8yKiHy9P19GBfr1cHNxcHHq7OJqaMghA
G1NWVS/dEPP1qnkEAAAAAACg7SHgMAICoe4Bh6O93cdREUMHehGAdvdXRs6eo6cnjRlGAAAAAAAA
2hiGqHR0lXJlaVkl0dWCGWFIN+AhQrVRAAAAAABoHwg4OrpKmZLoys/XK+ipIQTg4Sm9WXHh8jUC
AAAAAADQxjBEpaOrlMmJrkKG+xEAQjzcnJ55mtvyMjW3bxfdKCuRlhXduCkpLCWGczL13IC+vQgA
AAAAAEBbQsDR0VUoqoiuLMy6EQBCPN2cZ70Sqv3yt2//c+TkX/+359jlqwVEbyfTzr396ngCAAAA
AADQljBEpaOTyRVEV+YIOEAnXbs+Ni7If/eXH62LntXNlEn0Q1OSW9UqAgAAAAAA0JYQcHR0t2v+
Ibrq0oUA6GNUwKDFb79M9FZ8o4wAAAAAAAC0JQQcANCS0GBe8IPqdzxQibScAAAAAAAAtCXU4NDI
yhELzl8uLi2TyRWViiqZXElvFbX/vVWtsrOxtLaysLYwp/+1sjCzsjTvbmP1uJc7l8PWv/c+tKCw
RJpfcONmuaxcJq+oVNyskFVUyitkCoXy1i2V+lZ19a1qdVVVtaLqFl24u62VFT1Glub0AFmad6P/
sLEwc+vp6OXp5t3HjYAeIsJCkn4XED0U3bhJDKe8Up4nKSq9WVFeoSiXy8vK5XVniJyeCnVnRbWq
ulpVKdfMQGRjZWFpYUZPDHqztKj7r5mLA4vt2dPLs5e5mSnpAOipfimvQCTOvyy+TsMg+jE0n4J+
GHqeq+hnUdMfNWbd6M3UvJsp/S89ye1srLrbWNrZWtE79nbWzo4sTzdnAvopq5Dxz164crWwQiaX
0d8FMmWFgv4iUMjkVfQnj6W5mbWVuY21pS39jWBpTk+tHizbob5s3/59CAAAAAB0AJ034MjLL/or
I/tMRk66UET/cm1hybIKOb3d/ziDYTKwf58nBnk9MdDbp597167oDqMXSWFp9pWruflF9NBcvV4s
zi9qVeEGmoPQW3PP9u/bi+3h6tXHjcN29/HyINAa/dxdTLp2rbl9m+jqhh49OGh4kXlRfFVSRE8J
mmvQW3llKwrT0G83vV1v5tnePR3Znq5eHq792e68wf1JO6KhRtIfZ38/cz5LlKesqm55YfpdoLcm
fxDV5+HmRG/urpqbd99efXu7EHgQuvPTM3P+ysihvw4u5UlaWFKurKK3gmJpo8dtrSz9h/TnDRnw
lN/jNGklAAAAAPCQdLqAgza0du1PPnziL3r5l+hHra6hfxbT25fkAL0OPNx/4LRJo2krmrQSvbg9
NmIJaQPvLNtKWunET+vpZUnSLv79999Ledf/Pn/p76zL5y5cadNRDBcvX6M38pvmPm3TPjvyiXGj
nnRxtCegBYaJST+PnpodqKsbZa37utGT4a9z2ecuXM64cOXKtULSZmiURm+/ndb0T7G1tnhmmN9z
o5709fYkbYbmGoeO/3kyLePipavE0GgGRG/3/smytR46yMvP18t/kHfHP9vpD4QVm3ftTfyd6MGs
m+mmZZFcTj9tFj566swvR0+nZ4qIfmgGR1dFb/Q+x8tj6sSg0cNaPUX3lth93+0+SgyNnm9DnptF
dHU4ZpVTj+4EAAAAwEh0ooBDJJb8357fjqWk63Mhujn0GuCRE3/RG21LvDIhKPBJXwIt+jvr0tyl
W+tGl7Qz2qD9+oeD9DZwQJ8xgX4hI4bSC7AEWuTl6aZPwGFpbqblkreqVRNnLC0ufQhFScsrFfG/
nqI3V2f750b5PzfSn94hhnOzXPbNj7/+fOgkaS/S8sqjJ8/QG73v4sgKfML3/Vkvkg6JphsfbYj9
9Xga0YOVhdlXK94ZwHZvebGqW9U0RvnxwInrRaXE0IQ54kVrvt3x09E3X3426KkhXVDqGQAAAKAd
dYqAI+XPzF37k89k5JC2V9enw8PNKXxCUOgoHpOJKidNq5QpH0q6UV/GhSv0tjl238K3XgoN4hFo
XleTrkQPTg7aXgT+5/Y/DyXdqE9SWLpt1yF6e2Vi0JyIiQwTfb/F1dXqrd/viz+cQu+Qh6SgWEqT
jo4ZcBgk3ehua/X1qnktj8q5IS2nucYvR0/X1WdpO5fyJO+v/obt0fPNl58bFTAYMQcAAABA+3jE
y0YolbfmLt387sdftk+6cY84v2jl5l1hs5dfL7pBoGNTVlUv3RC7cM039Gwh0IwredeJHlyNczTQ
D3uT//fu6msFJUQPCmXVrA8+p6t6iOlGR2aQdMOpR/eYdQtbTjeSfheMf/PDmITEtk437hGJr7+3
anvkR5vlyioCAAAAAG3vUQ44aLjwyrzVv6dnkYckv+DG1HdWp2e2a7YCuvnttCBs9idXJcUEmpJ9
JZ/ooWQhwp0AABAASURBVKdTD2KcaBv1xchPTvLPEZ2UllVOf29dxoUrBJpikHSjl4tDzPr3WxhP
9M8//3yx85f3V3/zUDIm/tkL4XNX6hmTAQAAAIA2HtmAg8YKNFzIe9jtVXqp8K0PvtjdjqPuQWeF
JdLZH20ql8kJNET3TKtmtLmfs4MR1ymkreKFa7/NyhGTVqLt6neWbbmsX+eXR5hB0o1+7q47173n
wLJtboEKmYL+EI5NOEYeHklh6dS5q35PP08AAAAAoC09mgHHnsMpMxZvbLd+yC27ffufNV/9tHJr
HIEOr6BY+u6yL9U1NQTqidGvceg/qL+xT6KsVtfMWbal6MbNVr1qZ3yiPpVZH20GSTc4Xh47Pptv
Z9PszKzia4VT31nVzkMUm6SoujV36ZYdPx8hAAAAANBmHsGA41RaRgdME2jmsnHHHgIdXmZ27tIN
sQTuOsk/F//rKaKHF0NHEONXXqmY/eEmZVW1lsvn5hd+vesggaYYJN14YqDXttXzWpig52a57K0P
vqCpJekwtv7ffj3nwQUAAACAFjxqAUdObv6iT78lHdL3v/xWN18jdHBHT505fUZIgBD+3xej1+0k
eujpZD/cfyB5JIjzi7756Vdtlqy5fXvxmh23b/9D4D403Vi89ls90w16Um3+eE43U2ZzC6hUmk43
JdJy0sGs3vrjhUtXCQAAAAC0gUcq4LghLZ/z0eaOPFXB0s9jha0fyQ/tb8fPR0nnduVa4ewPN83+
4IuqW9r2WWjSlHHDySMk/tdTFTLFAxc7lZZxKU9C4D516cax0wKihzEjhq6Pntny9L3Rn+242CFz
BBp+vfvxl6VllQQAAAAADM2EPCro9brIj7Z08L8a1eqad5dv/WlTdA97OwIdWObFK3+kn3/K73Hy
SNAMl/jhAcMlaMuzUqFUKKoUVdW0DX/2/CWiN1NTxvPPPEUeIcqq6v/b89uciAktL3b6L/QAaoJB
0o1JYwOXvP1yly5dWlhm265Dyal/k46q9GbF/E+++u6z94y9Ng0AAABAR/PoBBzf/PSrUVwyLauQ
r/rqp40fvkVAC/Z21hxvT463h1efXlYWZt2YDPr/pqam5t1Mzc1MyyvllXIlvcnkStpmKJfJC4qk
/LMXDDIj4zc/Hn5kAg5xftH2H7UaW2FAtAm6dO6r1pbmpA3Qo/84293Xu8+Afr2621p162bazZRp
Rm9mppbmZgplFc1oymVKuVx5s1xG79+Qlv2VkXNelEf09vOhE/97IdjW2rKFZfScL4M3uP+YkU/0
7ulobtbNwoye6t1srCyqblXT7Kmqqlp56xa9f72o9HxOXmaOuGP2U7ifQdKNN18a+9b/xre8zMXL
17bFHSJ6e3KQtw/b3adfbycHFv1B1INlWyItL5WWX7ySn5iSruf838Ic8fpv4t+f9SIBAAAAAMN5
RAKO0rLKH/YlEUNwdbYf/0zAE75etjZWtOFEG0uFJVKaSojEkkPJaQa5rH0qLYM2tGjzjEBTaJM4
+Okhfr5evt4eLo72LSxJG5lNtjPzC27sOZqy+9ApfSY3zczO5f99kTY1Cehk2bxXx4wYSgyHyTR5
ivu4/+D+vv09vTzdWljSwtyM3lwcGz9OE7HEU+nfxR+9oUdpBmVV9Q97kyKnNduJ44Ioj6YqRCe0
9T4x5GnanL7/KbNupvRG7vb9GjSg73Oj/Ovu/511SZidl3b2Qtq5i6RDMki6EfXG5FcmBj9wsS2x
+4h+Jox+atrk0TRgavS4A8uW3gaw3Sc9O0xSWPrNj4cOJuteSeSngyfGBfMG9O1FAAAAAMBAHpGA
47ufj+hfesPd1TE6ciqXw270uLMDi94G9OtN/+q9VlCybtvPv6dnEf1s2rl3++p5BOrR5BrDuEFP
DdE/U3Bz6fHua5MiwkJWb/3xNz3aVL8mpyHg0A29NB0axCMGMsJ/IM28RvgPMjczJXqgcdiLoSPo
7bvdR/VpBh9I4rcQcFzMzSetR7PUz5e+PeTxfqT1Bvv0o7dXJz1Tdauaxhx/pJ+nP6M6Tn1Ng6Qb
H8x95YWQpx+42LkLl/lnLxBdde362MfzIp4d+cQDl6RR+PKoiLEjn5z3yVc6B6n/l5C4ZtGbBAAA
AAAM5FEIOApLpPRSGNHPzPBxM6eOe+BivVwcNi2fczCJv/brn7SfMPJ+6Zk59Fqr/yBN49mpR/ez
v37d3JJHTvwVve47opMvls0eNpRDOrxRAYMmhDz9tKHHg9haWa5d9Kanm7PO/dXP6NcLvdN686Wx
L4WOJHqjqWLYc8OfeZqrZ65xv9emjPHp1/utD74gOim9WXG96EZPpx5NPltR+eAqpPdbu2SGbulG
fWbdTEcGDKY3ev/CpavJf/x9MJlPt5Y8PPqnGzR0WLFgekigVr2BPtseT/SwPnpW4JO+2i//5OD+
m5dHzv5ok0pVQ1qP7pa50yfW9VOjkVkLqdmbi9YLhLr0H6Tp/K87VxIAAACAzuFRCDi++v4A0c/y
qGmtutocGsxzc+kxK/pz3f6orbM1dn9dwNFp2Xe3mfDMU5OfC3Rg2ZI2Q3OrP89dPHfhCmm9G9Ly
guLSlofJQH39aWrwSqieWVU3U2ZIoN+UcSP6t2Xvfdo0fePFsd/+fJjoJF14qfmAQ05aiQYTT/h6
EYOi8RC9RU57/kxGzuETfyb9cZa0u9u3/4n+bIc+6QaDYfLZkpmBT2gV1CamnNG5IkmXLl3WLHyj
VelGHS6HPe+1yTTyJjqJ2XNsydvhBAAAAAAMwehLuF+5Vnjo+J9ED+++NkmHvvSDBvT9dPFMoocs
Ud7x1HOksxr8eL9j3699+9XxbZpu1FkSOZXoSrerpp1QX/een0XP3PX5Yj3TDXPzbsd+WLv03Vf7
t31tAnr6NVntQhvnsi4395Q288g2MtinbxtNqEHb7U8M8l42b1ryrnUfzH2FtCOabry/ers+6QbN
fb785B0t0w1q6//tJ7qa8fJzzwzjEp28GDoigOtDdHLgt1SdK7YAAAAAQCNGH3DsS/yd6OFxtvur
k54hOqF/dk8YrdcUmHv123ij1kaTazSpb28XX29PohODlJXtDEKD/f3uq1+jG0tzM9JeQoMDiE4E
50XNPaVo/eC1G9I2H0ViasoYFTCItJe6dOMEX/cM18rC7JvV87gcbYft8M9ekBSWEp3Y2VhODxtD
9PDOaxOJTlSqmqTf9apOAgAAAAD3GH3A8dc5vaokLJ6tV9/g2dOe72bKJLo6k5ldc/s2gbY3+PG+
RCd/N3+hHurb+O2ekS/NX/LZDqOYrfmeQT59iE5oW7q5Kp6W5t1IK12+el2hrCKPCv3Tje62Vjs+
e29Aa6aaSvtb9xlk3n71eSZTrwGb/dxdh/sPJDo5k4FaPwAAAACGYdwBR6VcqU9r6omBXnp2g2fZ
WocG6z5VBL12l3Ehl0Dbo0eK6ORaQck///xDQDtHT555cfaKJZ/uuF50gxgDezsboivxtcImH7e1
sSSt9O+//y77/HuaCxDjp3+64dSje8y6hX17u7TqVX/pOkWuuZnphGf06otX51ldJ0VOF4rwQwYA
AADAIIw74Pj9jJDoYcyIB88F+EDPjXqS6OFMRjaBtmdr3eo25z00RyPQGkdPnZn01nKj6Hjf3daK
6EqmaPrEsLXS5WRL/uNs1MqvMy/qUg2349A/3ejl4hCz/n1X59ZV9qVf0pxcHcPuUbxBBimA4sfR
sUxshUyRffkaAQAAAAC9GXfA8dc53dMBJtNk9DA/ojdfb8+eTrrPsvEnAo520fUx3U91HWpGgkpV
8/7qb775Scc5StrNY126EF1VNJN8WVvpWF/m9J+ZEQs+G/da9Bc7f0n5M7O89bOx6K8L0X2H/PuP
vulGP3fXneve06HwsD5h95ODDTObFQ3LrCx0LB+Tdg6/CAAAAAAMwLinidVn0PWIJweam5kSQxgX
5L9t1yGik/M5YqXylnnrB+13HjdKy8SSYnF+4dXrJVevF8vkSpVaXa2quVWtqr2jVra+pmOrKBSP
TnGEdvbV9wf++eefmeHjSBuQK6tyrxXSW37Bjdz8wrJyGT0fas+KmupqzR1F1S3SlhSKptfv5elG
9FBQLI1NOBZLjpHa7gwcb0+2Z89ezg70vkcvZ9LG/qX/p6vPv/uFbjzRlW//Pls+jtStxKw+Ybev
t451WO7HsrOW6fTjIj0j57UpelU5BQAAAABi1AFHpVzZXJE/bQwd6E0MxI/jtY3oGHDcvv0Pbbr7
eHkQqCc9Myft7IUzmSLafG3rZuoDlT2MC+mPDJr9ebo56zwBZyMisYQvuPDXuYuX8q6XllWSh6q5
rj0D+vWmF/MNMvfntYISevv1+J1/du36mLND914ujm7OPXr1dHB17tG7p2NPR/s2mmK2tfRJN54Y
6PX50tk612y+dLWA6MTW2sLNpQcxEPvuNnmSYtJ6l69eJwAAAACgNyMOOG7q17zp3dOBGEgv/f4+
lhqiIfQIoM3FpNMC/t8X0v6+2NadMlpFhh4c+lm45puejqxWzYjRSPIfZ38/c55/9oI+mabBVSqa
Lc7y5OD+R078RQyN5qGSwtJGk6HSUGDwgD5DB3k/Mah//z5uXfQYdPOwDPcf+OniNxkmuv8+0vnX
QXmlYshzs8jD9tDTOgAAAIBHgxEHHHrmAvTKJzGQHixbBsNEra4hOpGWd/Y/bW9Vq348cDw24VjH
LOcpM/4io0EBgz+LnqnNkgXFpTcr5NeLbuRckeRcucbXYxRYfau+/PGHzxeTVvr333+PnU7/eteh
qzpdFW9rsuaLs0x45qm2CDiaRL8+9DDVHqm9NlYWfhz2sCd9x+sxu1M7GzNi6Ir50x97TK9OKFLj
DwjKZXLdytMCQOfUEcJZ6ODO/vo1Aeh8jDrgqCC6ohc5e7S+jl0LXBxYV6/r2AYrq+i8IyBqbt/e
d/SP7T/9SlvVpKPqUN1J2pqLoz29Pc52DwnUzHlJI6ekP85+/cNBPQ/QhUtX9/+W+vwzAdq/5I/0
819+f+BiB55doupWsyfG0IFevv37tP+UKBUyRXLq3/S24Zv4Z0c8MWlsYGsnW21ndAuXvP2ynr1O
6KemP0mIkSsrkyHgAAAAANCTEc+iUlauey5gYWbgop76VAm92VmHqNDG81vRn6/6Mq4jpxudnLWl
+QshTyd8tTQoYDDRz3e7j2i55L///vvZtt1zlm7pyOnGA739Sih5eOiX6+dDJ6e8/fEbC9fn5OaT
Dun1F5+Nnh2u/5iam4/E+A7U+gEAAADQnxEHHPr0SbbUdTK/ZleoT8BR0RmHqBTduDlt/lqB8BKB
Do/GHJ8umRESqNe0yvkFN85k5DxwMZWqJmrF1z8eOE6M3BODvH37G2x6Dp2dPX9p6jurP/36Z6Xy
IRfrbcTW2mLKc8OJIdyseBQy4rJH4lMAAAAAPFxGHHDc1GOIiqWhp2XVbWrDOuXlne7C3eW866/O
W9MxCytAk+iOnov5AAAQAElEQVRl9tUL3+jftxfRw95jv7e8QKVcOWPxhlNpGeSRsOq96T2d7MnD
9s8///x08MQLs5bRjIl0GOWVijcWrTdIBaLSskehC1hZ5/tFAAAAAGBwRhxwyPW4IGmq62SEzenW
TfcVVsgVpDOhV5Lfiv4CswYYo4WzXiR6OP2nkDa2W1hg0epvMrNzyaPCxdF+x6cLerkYbMImfZRI
y2d/9EWH6iZAA5c3F64v13tohlz+KMxzVCZDwAEAAACgLyMOOPQZZnLrloHLRlZXq4iuzM1MSWfy
ecwvmDjGSPn279PXvSfRlaLq1qW86809m5hyJu2cYSZt6TgcWLa7vljcquqqbUdSWDr7w00dqmhu
nqR4xuKNek6fZG7omkoPxe0ao6+TCgAAAPDQGXHAYWtlQXSlvKV7HtH0CpW6txk6VeX8C5evJfya
QsBoDfX1InrIuND0xCJK5a112+LJo8jC3Gzpu69uXfGOfXcb8rBlX8nftusg6Ugu511/K/pzfUqE
2NpaEQAAAAAAo54m1sZG91xAWWXgensKPVZoY617UmN0tsUdIoZGEyI7W0s7G6sWZmO4WS4T5xcR
0Ftfd72mHc3Izp0ybsT9j+85etrg/XrMzUxZdtbdba1Nujab5KrVt9tnUAxvcP+D3644mnIm/tdT
Fy5dJQ/P7sOnpr84pkPlqhcvX5sV/fnXK9/VbToqfcJuAAAAAHiUGHPAYdWRAg59Lj9ad5YeHOUy
+ek/M4nevDxdxwx/YginX4/uNk49umvzkiMn/ope9x0BvenZDUHSTJ3LoynpRG9028aOfOJpv8cd
7O20rHxxQ1oe8uoi0i5MTRnPPxNAb+dFeT8dOHEy7dxDGS1SXa2O23v87VfHk46E7hOacWxbPc+s
W6uH7NnZdKJOcAAAAADQAiMOOPS5aqeuuV1eKTdgslBQIiW66jwBR/Lps0Q/IYF+r04aredcHqAP
ezu9Ao6qpsrf5OUXXdSvUwPHy+P1F58NfNKXGIPH2e4rFkyvuX377/OXT5/J/P3M+bz2nVHo8Mk/
O1rAQWozjneWf7l5WSRNglr1QjtrDFEBAAAAAA1jDjj0u2qXJcp7yu9xYgj5BTdu6VFk1KbT9K8+
mnKG6CE6cuqkZ4cRnSirO1BhRaOmrqkhepApmpjw4ugpvU6M0cO4K957zaRrV9J6VdUGLsejPbrB
Qwd60VvUG2HXCkoyL+bmSYpyrxWK84uuXm/bvKOgWCopLHV1bmIK2y6kC9HVorde2hmfWFxaRnSV
npkzd/mWbavmtepVNBAx62ZapVPpaD9frzdfGks6ABdHrTqjAQAAAEALjDng0K/jw6W864YKOETi
fKIH287Rv7q0rFIgvER0Ffnq8zqnG1R5BaZgNAw992STUeCvJ/4kunpykPfqhW906aJjs7ysvENM
m9rLxaHRmJrsK/klpWUVckVFpYL+z+U8SU6upERaTgzkr8xsV+eniUHZd7fdvjpq+nuf3tRjr57J
yIn8aPPnS99uVWJFY2LdAg66e2nGRAAAAADgkWDEAYeLI0vnq3YUbWxHTA4hhpCeKSJ6GNCvN+kE
Mi5eIbrq5+762ovPEj2UIeAwkCvXCogerCwbz+5cIVNcLyolulrx3ms6pxtEU322g85Y7N3Hjd4a
PVhdrS4oLr18tWDPkZS/MnKIHtIzcl4IaSLg+Jf+n67oa91ceny98t2IBZ/qU14kVZC1YOW29dGz
unbVdp6vfu4uRTdukta7fPX6P//889hjRjyhGAAAAADcY8R/1dHre08M8ia6+uvcRbmyihhC8h+6
l5bwdHNm2VqTTqBcj4u6zwQOIfoRiSUEDOHs+ctED6z7Snjo04fCf1B/Pb8+orzrxHiYmjI8ejk/
M4z79ap5e7cvH+E/kOiq7UbB9HXvueXjOUymXul5yp+Zi9Z+S6MHLZf3HzKA6OTff//VM6FuH/qk
eAAAAACdh3FftvLXI+BQ19w+yc8gesvMzi0t0/0isD4ZjXG5Wal7H4rHvTyIHujF5LPndR8dA/fU
3L6t5560vy+PKKvUPeDw8XIn+uGfvUiMU++ejmsXv8nl9CM6qZQrSZsZNKBvq/pfNIkGxx+s36ll
xsEbrGPAQR07bYAZfNpaN2brCq/eU1bRIQZhAQAAALQPIx6iQvS4alfnZNq5cUH+RD/HU/8mevAf
3J90DvrUbrDX7yr9kVN/aX8pGFpwIImv86CwOt3t7gs4KhREV3pO6XK96EamHiOnHjqGicnqhW+O
fuV90noGnyq7kaf8Hl/13uuL1n7777+6j3k5elJTfXblggePQnJ3c3Lq0V23USrJf/y9+O1wPeOY
tmZu1o3o5Fa1Slpe2Un6CQLAA1g4hkZMCee6ujvamBK1rEwqzs3Pyxcl7ufzSzQVxFmcYRGBbqZE
mZdyPEFYqWcVbqbrgMnPDnJnqmXZ/J3JEnnzWzX62UA/RwYpzko4kiGq+6OAwZr0cXS0rzkhRbsW
rV0vNEyf65Y0uRkAYISMuwcHvYZJ/6glukr5U5ibX0j0UCFT7D36O9HVY4895j9Yr4zGiOhzoV6p
R6Oatq9++CWJgN5KpOVf/t9+oh+WnSF7cCj0a6Xv3H2UGDl7O2sPNyfSeuWVbf632zPDuB/OfYXo
h2Ycyz//P22WDODq+LOU/hjf99sf5GFQVlVnZudqs6SlhRnRVXGJLrkPADxqLFzDP1i4fKyPlybd
oBhWdk6+3KHjJwT62dUtYeLixZs8NnDy2KBQrgFSUaadz6QJmrVNDvawb6EXmoXTyAlBmved4Of+
EOcV7AibwTBjc1xZOvbYA4A7jL6yWoCfD9FVze3bn2z6gehhc8zeJqe91NKQx/vqOVLdiHR9TJdZ
POtcytW9gsZJ/rm2nnSzMyirkM1cvPGm3nOOePfp1eiRx/QoLnBJj9Iq9LL2weQ0Yvz69O5JWk+f
jhXamzD6qdmvPk/0cyCJv3Jr3AMX4+nRoW/zzr3lsnatQ0xTlW27Dj03fcmB31K1Wd7CXPeAIzn1
HAGATo/FCQrXdIggmh4K8buWbohdt/PoAb5InF9p+JFsDDPLTtxKZ1qYMYkOzDjPv/XNmoVbZgx0
RsYBoAejb12/MPqpX46cJrrKuHBl177kqROCSOv9nn7+Fz26b1ChQTzSaXTXYzbcnDwd27GVcuVn
2+MJ6Ofchcsfro/RZ66TOqamDN7gxkVn9Ok8f0mse4nQjz//P3XNbdI2vt/7m6+X58ABfUjb022U
jb1dO41ZeP3FZ6VllT8dPEH0sOdwCtPE5L2ZU1pYJvAJjn13m9KbFaT16A+Kr74/uPjtl0nbo8na
/+35bc+RlFZNNGNhruMQFWrX/qRXJgbZ2VgRAOjErOys634K5KTs3RRz34ARC4/56xdOvTN5F8Mr
7IO0MHpHeWLDsqVCp+mRYaEcN/u6VrtKWVAsST+yd/NhsVRN/23CiYjaHuZpStQ5+3anOgaGct3s
iST5nFnQE6w7b+079Zd9U+mdgqRN0zZekNZ7W+egWT9FDbrz48lu6JqdQ9fQO/lHpy367297K9dB
S8LHhfiyrIhSzE9ctz2RX3L3OQZrxNSwmYFsd0dzzaCb4vzU/fHr7mxYEyw9Bk6eEBTKdfWwMyeq
CnGuRJQrStyfnOP1RtObMX+fUKEZuTMnIijA00mzB1QVBbkX4mJ2JwirVKTBUJoD21NMA4MCvFlW
xfzvcge8xrOhP/IPfLJ2WVptqT5b9pINUZMdCZGfWzr/24OSmvu2Tk0Uymq688e+sYF8FbX9QmEz
nwIAWmb0PTgGsN2HDX2c6GH9N/GJKWda+SKSfSX//VXbiR7cXHo8N+pJ0mnY2er+5/WxU+nS1k/n
+c8//yxcvV23YflQ5yT/3JJPd7z23jr90w1q2FBfBqPxVYnuerS0c/MLz+g0W+o3Px0+feY8aTMp
f2ZOf++zqe+u3v9bqkpVQ9rM1evFJdJy0nosu/YryvD+rBdD9a529OOB4199f6CFBeip9fqUMURX
8b+e+mFv245loz+LVn/543PTl3z/y2+tnUbXxYFFdEXPwDVf/UQAoHOTFUvremp4PTtt+byw+ZN5
IzgsrS49Wbhya9ONanlFKW3TM81d3NjjZ0Stf9614csZXhOmTufV5iA6dWBohlNI5LTJmnSDMvfg
TVw+w+9OBwcL14iPozeEDfKqTTdoNGDl6BkyY+H2GQOa7AHBdBgY/clbc4PZNN2o/SzmHt4+IWMD
R7i21F/COXBa7Jqp472d7uQ7TBsXb96CNQuXBFo3/JRO42dMCfGu2061KCVdrLnDCghm120My9Mv
wFFzp1TATy9u8g+DGuGRbyO3nCnQZBxvbWjmUwDAAz0K4yNmvjJez7ZK9Gc7c65I3npl3P2tryYl
/Jry+c49t6r1qr702pRnH3vM6AMm7elz/ZBeX/1ofczWT+Zq/xK1Wr340x1/nssmUBsEfP3DQe2X
v1kpu3jp2qU8iWEb58Of5Nz/oD5de6jodd/t/vJDW6tWrCQmIbHlprKhXLx0dfnn//fFd3smhgx7
MXSEA8uWGFR1tXqVFmM3mmTf3cAb07Kl775Km/TJ+pVkprGUlaX5KxODm1vgxdCRMQnHikvLiE42
fJuQd714wZth3UwN+bf5zXLZb6cF9LOnZ+oSxtUZwO5N9EA3QJQrGezTt3/fXk8PfdxZj7gEAIyU
NCc5TuC3gGtOLN1GBmu6amj6VMiLUpP2rovJyFOI18+KPDY5avv02r4Y8WunxUjq/sxl2opi1q7N
EYoLNbWbTNiBU1bPC/RgMnzHBnKS4vgNMvaK1Pi4TUkSK1dHVfaF5W5hsWuCPGi2krlr2ken85rq
j1CY/PVw4cDVG94KsSOk7MyiqB3H6npnMFjsu8uYFp9bt2VvumXg8nlBXkxiz+H5OaYflJiwg6fM
rB10U5D0bdT2dBFxDV84ZwHXxmPs1JmCu/0m6mE6stmaaiPqzJ1rZyRoPh3T1pHr60Ry1YUlzWyG
7YBlETwXzT1l5r7YVUeK3J+dGj2BbUXjjIhxiZlx/Pr1rOSiXdt378kh7q6MnGz1wezAud4Me27g
SNdzcWIGZ7hP7XqkJ5NEzXfNqBEdiY1SkQ1RQzUZh+qrqJgLhUwWx8uRWSIWSNq+0irAI+FRCDgG
9O0V+KQvvWRKdEUv9dM2z6k/M6Ijpw55vKVpF68VlKzZ+mPaOX2nlqR/Xz7/TADpTNgerkQP/LMX
dsYfnR6m1RXaGzcr3lu5TcvqfZ2BOL9o+4+/koeKxnnD/Qfe/7iLo721pbnOs5aW3qz45Isf1n8w
S8vl6SV0eq2etKPySgU9delPGO++vXiDvP2HDBg4oA/DRN+fvTTdmLt8i24dWIhmZFC7DligR3/1
ojfe/uCL9EwR0QPNIOh/W8g43nhp7Motu4iufjlymi+4sPSd/+k/gXdpWWXy72eTU88KhJf0r3ji
3tORxi76pOpXrxfT6yiykwAAEABJREFU275j2pZTXfz2y2HPDScA8MhQFMd9srJgatjM4EFedncf
tHQKmDBtScnayP3Fzf18UZVL0iXskLBwP08nZzszK4b5nb4Mdk4elib1A45SfvzKXRma1rtEMwzF
0o0YgjI1Pj7hrFTFSEl8PtDLm0Esrd3tTEgxyy/Qo7ZaKrHijFu9fhy9Y2pZW2SEsDhcJ8u0ykbD
cFTyIqmKaKKZCVOWu+WX5ksEOblCfoa0+ZEgLO+hdd0uSG7K+jjN1CqiuL0c34VTPQlx9AnxNuML
7i2rTo/btTlZsxvrxlWfPJw13XuQFZMdOtztgMJsBKc2Wc4/k5jTck5RI0qOjSQ1W6J4XhPeWk02
L0vzWPLhRKuUDS9tFLVrsSgAo/WIVLic8fJz+gQcdWgj8I2F691dHZ8b5T/Ul21rY9WdXhc2Nyss
kZZVyC/lXT/wW+rfWZeJIbz58ljSydArh3R/6lOlcnPMvqTfz9Jj3WQ7uY5arY795beY+MTW9gCH
tjbp2WGWzRRKfHJwf3qFmejqBP/c6P8tfG3KmBdChrVQtffoqTNbYvcVFEvJw0CbuBcvXaW37+IT
TU0Z3MfZQ3z6erg5efZy6e3q2KpV1fYISN+b+LtIjxIknP6epH2ZdO36xdLZby7acOHSVaIHmnEw
GSZTxo1o8tnnRwfs+PmIPgPT6A/8WdGfD+jXe+zIJ8YMf6K71klQWYWMfrScK/k5Ykn2lWv5BTeI
4dCEyKuPW8YFI57VGAAePrX0ZMzXJ2OIpauHH2dg6NjAkZ40ETDnBA9yT0psbmJUZ//wLR8GejTx
jAmzYb9nqaRIZviyEVUFxcra8KVGdSeDYTAJgzDNnS3uvL2Vo1Ojn9RWFjSIIfKGG6MSp2+O8Vkd
McjFjh0SrOkgounDoipKWLthXVrTc+LS9dRlKLKyYlndEqrKvDJ6SYbuNzN7C/N6/f0q8/IbrCRP
kHKieNB4R+IVyBtZbFYblKgzk9JzHjyJWU1e8q5ItXr9vEDfCXNWu4msDNmtEODR94gEHPSP0WFP
+p7WO+Mgmti1eKvec2G2zKlH93F6j0g3RgFDBhw6/ifRw8XL1+Z98lXf3i5DHu/Xz9PV28O1r7tr
pUIpLau8er3o1J+Zp/8U6jl1KLQFlq31OxETm3uWN2SAPgEHqe3H8enXP3+3++iTg/qzPXv279PL
u2+vmtu3pWWyguJSek2enhu04Uo6hupqdaogi97uPUJPaXc35949HVh21jaWFrRRbWNtaWdj6Whv
V14pv3GzvLRMdkNaTj+mIDOH/7e+PciooKcGk3Zn1s106ydz33h/3ZVres3Pvearn0wYJi+EPH3/
UzRGmTl1nJYzy7aARhX0tm57vHcft4H9+wzy6VPX1Yje7Gys6ElVdKPselFpibS8kN4vLb+cd123
Yija8/ZEwAEAerAws1RV1bX55RLxSYk4XUJc1ozxIsTUglU3NWkTl4YYjiFhvNp0o+LE9h2bT4ny
yN1imY2pq+VEl25mqpZDEXX1f8/Te3czFZVSqqj7Z1HCh2tXndVm+EaVcP/X45KsOV4ebN9BIf4D
/NxsCNMpZKxPnICf19RmyBSay2VWmhKtjpqUgS7CtHa3q+snoi5V0OTFvKntrFUu2pOSHxLmZurI
mzOV2Gu2WXxMUKRdL4yavJTd8wmhGYcXVzNfZAEBAG09OnOULpr14vns3LKKjt57i/79vfK96fS/
pPPx1zvgqHP5agG9ETAei95+ybz5aSCeHsohhkDb/78eT/v1ODE67XxKD3uC06qqJQZkY2Xx1ap5
0xd8qmfZ2hWbfmCamDSZFI8P5h1P/fv0X0JiCNlX8unt50MnycM2KmBwR9gMADBSLG547GzPUmGW
QCjKKVaqmDbcZ3letU9VlxVJNd0KalRlmplBTAnDyoFGHhLNYBMmw+pOP43KvOzcvHLiHMgL0K7f
oUou1fR6YNJ0wMnZguQ1FwKrq0rpH+92NIJhudiZkRLtKk2opcLsIuLtRq8bhk4fl1qy96SkRlNT
gzsohOch3R+7Wdh4PUyHATPD3HIOpxw7myE8m3Ewibdl/TQ/S8K0qy0X2tRmyCRZIjnPnv7C9Ayc
Hy6urcExcXxdD0i5WCBpOZqpyUk6Lnh2WoAlw752TJBMyE+VaFnazIwX8cZcfxamvwLQwaMTcDg7
sL5YFvnags/oZVvSgX0495XBPv1IpxQUMGSj7R4d5kMBo0ab00FPDWlhAXs76+H+A0+lZRBoF6OH
ccnDQw/39tXzps3/VLcpXe9ZujGWyTQZPcyv0eNdunRZu+jN1xeuv6jfWJiOZuhALy9P15xcHefM
BgCwsmS58AJ9eYENHlUVHYxPr6sAWioRFah8vJjEZfhbvw6nT+VuivoqVZAf7ulmStymr1kZUlxj
5aZtq1tVJhEVE18aQbgFbd0VpKmmsWFlVLK0cS8PlVSYW0E0nSk8527YOJduRtKml7cUP2j1NcL9
8bu8Z031Njf1DNqwLVAmV1vdqcEhTTjc1CssWNzgidPHTowuK6JZhpXjnYlRCrLrppVtajM2ntsU
c849cpALMfed8NZPE+6tS3oi5tAJmla0ODmBqjjrgEAaMLyurnNFalJWgZZDeBgMK1dXL7oxd99O
mCnVa2oDgM7kkZrF43G2O40PSAf24rgRocE80lmZmjJm/S+UPAwt146FttO/b6+V7732wMVaGMDS
pjrhieHh5hQyfCh5qGgevX3VPCsLM6KHf//9d8mn351oamaWbqbMzcsiXRwftblCXho/igAA6ESW
fXzdzuTEzPyCu32dq+VScSZ/3Sf/VaCQ56Ss2s7PaTAVVZUg/ttV+7LE8toZUu2UqTt3HcjX7i3L
RTu37z6R/6Ai4urKk3GxuwRFra2dpioRrV+0bPbOM5nFFZo5Ymm6oaoQZ55L2Ln3YG5T3UDKigWC
3Jz8IhmDRX8V0nSjNPdcwpYNkdtF0mY3o0Z05Otpi3YdyC4qvVODo6Igm79u0YrFRyQP7jSurkw9
ckZcd784IzGzUtuQQl15bMXCIc/NunuLXpyMgANAW12UUr1q2ndAG79N+H5vEul4/Hy9vlrxTteu
rQuVjpz4K3rdd0QnXyybPcxAnf8N5fbtfya/vfyq5IHBvCG9EPKUn6/3ks92EJ28+9qkVyc9Qx6q
H/Ym1c0fYVwG+/TdvHyO+Z0SXQ/w8Rffaz/Fg0HQ8OWzJTPGvfYB0cmwJzhfLJ3d5FNvLlovEF4i
HQ/9+fP9xsXefZotbZ+c+vd7K7cRnXwWPTMooBWlPc6L8mYs2qDnfNv0E2348K0mf9DRnzPT5q/V
eYKe9vHCmKc/mKNtLv/PP/+8GrX2Qrv0TMEsKgAdHG33EujwLDkTvvl4jBeTiPetnfaNuJ0H0p/9
9WsC0Pk8Uj046sx7Y/KYEQ/5+uT9aFNqw4ezWptuPHroHli54DUGo/3GRj3t57Mkcqo+0zTqP8Vj
5/SU3+NfrXhXy3SDevf1Sa7O9qS9ODuwaPii13StRnhivD7l2RbSjXb2ONudJkQME70KEtHMdMGK
r0+faaLiRm9Xx03LZj+saiNt4bHHHlv1/ustTBUEAAAdg4l7UHjM1yt/XaNJN4g8K+5IPiZ5BWgf
j2Z7e9V7ry+c9ZKefzcb0AshT8Wse6+5OTI7mwH9en/UXiOJ+rr3/HTJTNoqINCOaAPsrf+N37w8
slUtMWtL88+XztY+ENGHhVm3L1fM1X4G0EfD+GDejPDnSEcydKDXp4tn6PkNVdfcphnHn01NLuPb
v8/PX37o5+tFHhW9XBzmPqTxXAAAoD0rO1evunolZaJdG2MPalteFAD09cg2/F4MHbFz/cIeLFvy
UJmaMj6ZH/HB3P8xGAwCdz03yj/8+SDSxujR3/rJ3G6mmD28/XTp0uX5ZwIO7lj55ktjSet5ujnT
dJK0MZOuXT9f+nbvntpVgX9UvP3q+GXzpnXAsG+4/8CPo6YR/dCM452Pt54938SwoB7dbbatejdy
2oRHpgMd/eH5ysQ2//kJAAB6qBEmfMqrq6Dxyob1aZWooAHQbh7lK9sD+vb6ecsHTw7yJg+JiyPr
h8+X0MY8gfssmBEW/HQbTuUw2KfvDxsW0rYNgfbC5fTb/eVHS999VZ/dHvikLz03SJtxYNluXzOP
y2GTToMGOh9HRbzxoi6RU/sYO/LJ+W/qe9BVqprIjzZnZufe/xTN3V6bMmbnuvedHTpc2VF7O12+
LFFvhG1eHmlrbUEAAAAAoJ5HfCivrbXlVyvfPZ56bsfuI+05ZSBtRE2bPPqFkGGmpui40axPF7/5
w16PTTv3GnZmX3qN+o0Xn50R/hxGprQDhklX7uPsAD+fp/0ed3dzIoZAL1CzPVwXrvmmrMLA41WH
DX38kwWvWd+ZRq5TGOE/cPa0CX16OZOObeqEoIpKxbc/HyZ6uFWtevuDL7avjhrQr/f9zz7Odt/z
9dIDv6X+sC9JUlhKHipfb8+gpweHBA510LWb4VN+jx/csWL/b6nxh1PauWwzAAAAQIfVKWqVjQoY
RG+/p5/f8fORjAtXSFtycWRNnxwyfnSAXsULO41XJgYPHNBnwcptN6TlxBDsu9usWfgGJoVtUxZm
3diert59eg3h9OMNHtAWVTP8fL1+2vzBe6u/ybxomC8sk2ky77XJL4aOIO3ijRfH9u2d8VdGtji/
iDwk9FswN2KCb/8+xEi8/er4m5WyX46cJnpQVlXPWvL5t5/OpxnZ/c92M2VOGTdi8tjApD/Ofv9L
UpYoj7QvejiCnxo8OtDPwRDDJy3MzWgaSG/8sxfifz11JiNHUXWLAAAAAHRinagRTq8w0xv9E3DH
z4f/ysghhtbb1XF62JjnRj6JqVJahePlsXfb8l37k3ftTdJnQkfazH525JOzXx3/KE2a8LDQCIM2
BZlMBs0FutH/Mhi2Npb93Ht693Fje7r1cnEgba8HyzZm3XsHkvg7dx+9el2vC9TDnvR9+5VQL8/2
mz3kycH96Y3eKS2r/OvcRfpj50xmTkGxlLQ9d1fHoKeGBD89pD0/r6FEzw5XKKoSU9KJHuTKqpmL
N+74bIGnW9P9Vh577LHRw/zoTSAU/d+eY6fPnCdtpkuXLmyPnoN9+g15vC+N7Wyt2+SnE2/IAHqj
dy5fLcjMzs3KycuTFCmUVcpb1VVVKs1/b1UTAAAAgE6gi1IqIp3PDWn53xcuZ14UZ1y8knMlX+ch
EjTUGOjtyenvOWhA3zbqBH4pT5L8+99EJ8+OfMKIKineqlbtPnTqwG+pufmFrXrhsKGP0yuiLdc6
0Wc3+g/pT48vgYfn6Kkzuw+dPNfK7lc+bPcxw4c+N+rJFlqVSuWt//vlN6ITN5ceraqwc7Ncll9Q
ciW/kP73qqSYpjaG6t9Bc6h+7q68wQOCnh6sZ65Bv33HTumYL4we7tdcptAq3/18RKXWt9q8nY2V
lh12yipkGReuZGaLz4vENEYdvZMAABAASURBVB1QqfR9a1trC3dXJxrdcjlsLqefBebPAoA2MOS5
WQSgRWd//ZoAdD6dNOBohF7HE+aIb0grZHJFpaJKrqiqlCkq5EqZnF76UtnZWFpbWdhYWlhZmltZ
mNH/2llbenm6Dn68XxtdjuvkaHvjz3PZNHsS5UroIaAHgV6KlCmqzM1M6Q63sbak+9/aytzWyrJX
TwfagsVR6CTol5F+VWnMIczOrZAp6k6M8koFbd7Tk4G2KmmbVvNVtbZwYNk+8zTXKNK9ohs3i2+U
FRRLi0pvFt0oKyotq6iQ36quvlWtpj99qqtV9Myni5l1M+1myjBlMul/u5nS/zLpZ+zj3rNfbxfP
3i7t06emk7ggyhPm5BUUl9I9L9P8OlBW0t8FCvrroIqedXQBS3N6NBhMJqMbk2najWnejelgb0cP
gZtzj94uDu5uTkg0AKAdIOCAB0LAAZ0TAg4AAAAAAGOCgAMeCAEHdE6oFgEAAAAAAAAARg8BBwAA
AAAAAAAYPQQcAAAAAAAAAGD0EHAAAAAAAAAAgNFDwAEAAAAAAAAARg8BBwAAAAAAAAAYPQQcAAAA
AAAAAGD0EHAAAAAAAAAAgNHropSKCAAAAAAAAACAMUMPDgAAAAAAAAAwegg4AAAAAAAAAMDoIeAA
AAAAAAAAAKOHgAMAAAAAAAAAjB4CDgAAAAAAAAAwegg4AAAAAAAAAMDoIeAAAAAAAAAAAKOHgAMA
AAAAAAAAjB4CDgAAAAAAAAAwegg4AAAAAAAAAMDoIeAAAAAAAAAAAKOHgAMAAAAAAAAAjB4CDgAA
AAAAAAAwegg4AAAAAAAAAMDoIeAAAAAAAAAAAKOHgAMAAAAAAAAAjB4CDgAAAAAAAAAwegg4AAAA
AAAAAMDoIeAAAAAAAAAAAKOHgAMAAAAAAAAAjB4CDgAAAAAAAAAwegg4AAAAAAAAAMDoIeAAAAAA
AAAAAKOHgAMAAAAAAAAAjB4CDgAAAAAAAAAwegg4AAAAAAAAAMDoIeAAAAAAAAAAAKOHgAMAAAAA
AAAAjB4CDgAAAAAAAAAwegg4AAAAAAAAAMDoIeAAAAAAAAAAAKNnQgDgoRry3CwCAAAAAMbv7K9f
EwB4eNCDAwAM5t9/CQAAAID28McDABgQAg4AAAAAAAAAMHoIOAAAAAAAAADA6CHgAAAAAAAAAACj
h4ADAAAAAAAAAIweAg4AAAAAAAAAMHoIOAAAAAAAAADA6CHgAAAAAAAAAACjh4ADAAAAAAAAAIwe
Ag4AAAAAAAAAMHoIOAAAAAAAAADA6CHgAAAAAAAAAID/Z+8+AKMo8z6OT5LdTdn0hCSkQQKmQCC0
ROlSlBqRJqgoVtQTG3gip3i2O5Q7sPLqYUURQQREutKrJrQkpAJJSO+97W7KO7uTBiSUGAgTvp/L
cU/+u7OzOzN72ee3zzwjewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAA
AAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAA
ANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAG5KSocZby1aeqe1AAAA
gKugEAAANylF4My/r3zS2/SSG3L2Lp/5/ql0nSLwiYVr7ve8+GZt8hfzFi+LqVJ5BC1dNme0Zdzi
eR9+F1NVd6vSetyChctG2Jz6YvGcNSmmgx/Z8PbgTpeuPHnXw3PXhpWZD3nljS/GOBpKupzklMRz
Cbt37toYllciXC2Vx6AvVjwarGoo6IozM8IP71i2Miy27MJ7Ogct/XTOaHsh59Dyme+KL/CCW626
9Xn24XGje3i42SsFbVHC2YTw8LC168PCCwRB7TFv2RtPeta98LoF1B4Pv/7CwmCLmM3L5y6PynUZ
9Omnjw61vOT5aROWzvvPWmH0ymVT/VUtvYiibe+8PX9fsXDN9Pto5f2OoR+8PXdLnla4dirxP0Jr
FgQAALjFEHAAwE2vNDchv2lfX5eWWa41FDSZKaeSleJX/FYunTupBE1+RlqpeP+UhFL9rdqUk8tX
ng5+KeCJmX0PvhuWaFjEscfouYMdNWe3L9ucIoYUdemJtkh8TE2TdRQnZzSNMHKiQw9lCY7OLn6D
Ry8cMXzG5hVPLr84gLgCbcbBvfFpgsLR2SOwh+fQqXP8PMznvHugacbh2L1noL1QXCp06t7H3/JU
ekHjTVbdhi1976Gh9oKQnxx6KLNYZePm6Tt5qocm/HR4WEUzq1M63PvS3xYG26TtXTF/eZT4VOuz
CzGmyb0gnSnNyC0VNEJe7NlkU0ultLCbp6O4ZXIyM0qkaEGbl1ZwTa+2np3vjBGeppn7vzt8DemG
ys5j8pMznhzs6ybGMUOWjl8g5JwNXb7km7XnqgQAAAC0gIADAG52CTtXzPy/xOZGTFTFbvn2/i2G
QRmvv7FsiPLg8v8+d8Eog6rYvRu+GOM7f0jIw31OvyUGAWqXex8e7q3KWPPl9rAmyUJx6NqH3w1r
ObAoT9y54U3DAASVR9Cbb8+ZHDJrYXTK/N+uZUhCfvx3X6w6JGUWaq95y/7+ZPC4GT3C3mqMJ8z9
B/t2Ko1buVeYPMZ3SHfz3U1uCgwZLaYbYlrx5AdhifXP3DWwj3d+c09aaT3q2b+9OcIxJ/T7uR/U
JTt1MkPfmvft7oJLlwn7x3NhdU07n39++veZ9nFfvvrhdyl/JVNQeA0ePcpFd+rH/eEFV72Q2uPh
t1+e30N3au/+GI+ejuf2h2k9AgNdAl2UBBwAAACXwRwcANChlaX88uWuGG3nyQ8PD1SL/e0pD/ex
SNu5dvmpitY9njYlbNmXh9MEm6EhfbzVQiuVZYanlAuChZudsvGkEDuPIf6OmuTTu/eeThMcg4M8
rBpuUtp4d3MUtMlr1p9MbJLLpIefOtRMAGEeNHvOv0M8NdHr5y85cNFZMDeUuvPkEF/r0tNrd2Zc
/Rk9Vj0Gzewh7qNvnvtg+6HM8vTQI8s+/GL2o4sXh7ZylwEAANwiCDgAoIPLjd61fG+GaY/Rz4YM
enJ2306ZoUtXRuW26nwLSfHZU+H5gqlnQKB9a4cBql0CPSwEbWZoSnnDGBArz4BgFyEtJi42OS48
U3ALDGgSoOg0pTpBpXSrO4XkMiwCpzy69H5f07O7/vHujrCrHzdxHTj2GTW+uzLt8P5D1zIMxErt
YCXoivOLNRcMj6kq+Qu7DAAA4FbAKSoAcLPzHjNnTVBj71aTH798yardWVe9vK744I+btwXNGf/k
Q4JQtOv9DZcuax0847sVIU3m4NAl7Fz1jzXNnhcjaPMzYzJ143s4+Lkohavvutv7PPzkrFFahbVz
58Ae3m6q3F0r1/xytmFxhXeQr1jcFp5ZUiAcismdOcI3yFMRLs0YqisKD0spDvad/LcZif+3Y9up
zOYDGpXgOGLW0ql9O+WfXPju+uY3kUvwP5d5z2tSKD634633j8S2eXygdBg1sa+bNmHp5rjca1mu
pCAvV1B6B/b0tgwTAAAAcNUIOADgpmfp6N302h8uxY4q4ZpoU06v2ZsxfmpnITms+dku9XN22jQt
mHpamIqd7eYfT6fVP4SFtUopCFd93oSq89AxnRseIeHQrrV7UxpzCqVjUKCHaf7pg2f1DxhzKqV4
TMBQf8fvYjINz7YqdueqZYEvvDlk8ML3Bi8UytOi4w7uPbJ256kLz0DxnDzVcE0Ze5dAT4tfUpq9
6Imyk2fnC68a42Iqbs+2Djisegyf0cei+NT+3WevbeKMkrP714YGLQyeuvLToDSVo6ALGpVy5OC5
Ci6kAgAAcHkEHABws0tY/+8WJhm9WiqPgJkjDOGCZ9DMoO3h+4ov6i0XH1ox+XKTjLbgiueLNJW5
/8m5+klGrZw9gkeMenb2zC96+L756gpp4kyVi89QT2Xx2dOx+fr75p47Havt6xfk7bY5s26K0LLM
tf9cuM3DZ9TgvqOCegb26DuzR9/JU0OXvbvqu5gmIUt+3Mqd5aPv7zvziXG7o9ceuvQUlczDc+c2
O8lom1JaB48J8lflbtxyOvFat2pZ5ndvLE4IGfdwSJ+hLhbCiJmfjphZHL3rH/oxKUwyCgAA0CLm
4ACAjk5pPfT+kPH2uoRDh0+V2oyfPS7YTvhrlCr9EBKdpqw1wx5KslJ2r/l2/gcni+37PhziLc0k
6uYf4GcpmNoHPPnsrH++OGvh1ABHQbDu0SfQ5cJlU+J/WbP2uflvDLtn/pPrEwSX4HlPBHk15iy5
Gz9csWzl2k8PFQmeoxfO9nEU2ofKJWDGYEdN9P61p4pbs7wu79CGVXPmLH7zUMapvbu2nS237jH6
368M8rumRAkAAOAWQ8ABAB2cY4/Rz47oLCTvX/x/a5ftTBY8hz87pskFSq6dyt7F30UpaPNi81t/
XkduSkKaVnDr5uGm1EcwfoO9rfXnxfSdHDJ8pvgzpq+3mKFYeg/tZt386Ti64kPrt+/Wz3Xq621f
X9SW5+aXa3V5277csCtf8B4z44kgc6EdKALHjAq2LA/dGRbzV6/hoks/tH3hq8vXJItxT3CgC+Mu
AQAAWkTAAQAdmtrj4SdG+6tyt63cHppVEb5+87ZMZZ/7p4z3aH1X2bp7n0B7QXP2ZGjmXzhjwtLG
VCWYqpT6+S8sPUb3sNGfwzLtSf9RdT9D39ifJtgEBntYX+mRLk1AtCmhy1eeLlZ5znzinqC/Olzl
mqmcfSeP8DTNbGG6k1YozYvNLBcEcytLAQAAAC0h4ACADkzhN2bKjB7KnNDNnx7Wz7uhzTr9xfq4
YsuAJ2cHuLbqfAeVR9C8Jwa7CUUHN59KaPXwBKXDqDF9vAUhJyUzTSs49ugrJiY5Z+MSShvvUnw2
LiZfcAvs66dPKMwD7x41I8ihMctQmgeFjB4l5iyZCYn5l66gKnbv2uWnyk27D194/w0+UUXhFjR6
lIvu1N794a2a6cMxcNDDd3s4Nt07lg5+LhaCNi+3lDk4AAAAWsRgVwCQMdegYQ8P9jRVKby766+B
4h8y5Z99qgRt8rb1B8KyxDCi77P3B1iXxi39LrR+qkux5//rxpC/zx4c8nCfuPfC6qbntO4+fP5L
vhdMPVqa8MuPR8LrIgwLrzFT3uwjODq7+HX37KTSJWxetXjvNQ5PqLtMrGBt5+LXw3BeSWncd+vj
cnXmQ4J83ARdaHhK04u/avNTwpJ1o/v4DPE0P1SgdA0e9+aImfOS40JjMktUDl7+vn30p8kkfPGl
4Qqvl47iKMvc+OX2ccum9gmZ8fDh/y4Lr5+I1N57xpOzhlzw1HNDN+/afq6NsgO1x+QQX+vS02t3
ZrRuXliVc59nFzw6b3bCwZhc6+6ObpYzPp3dd6inLmb9rkMpAgAAAFpCwAEA8qXoFDh8dohnw+9u
fQbP7CNmA8kle4+E5VsMvX/KaHvSs+0BAAAQAElEQVRdzI/r18Y06b0XxH+3MnT8ouCZMwf9Er07
Vyq6+I538b3gsUsdYnc2BBxCpx7Bk3voijMzYkN3fbll15qwaz/5oullYrVFMaFh33336y8xFYLa
K9hfrCeHn8u94DF1uTExGUIfz+AgF6vwlPDNG77Q9gkK9B09Rnqe5WmnQtes2fBdeIvXqS2J2b9s
fd8v7vd++G/jDs7bEH7p06hTZH3qyPZzrZoN9BKufYaP765M27n/UEorE5Pc8F3L1uvGB/mOHuGt
/90l2CozbuMH65ftTMwVAAAA0CKj8rx4AUD76TfhaaGjqK0VjIwE4NaldJjx9htv9slcOu8/X8b8
5SEh4qO9/rchhz+a/1tx28zlAQA3nw724eHE1s8FAO2HERwAALQNqx7DZ/SxKD61f/fZNpssQ6sV
SDcAAACuBgEHAABtoyR8w5RxGwQAAAC0BwIOAABuSrq8tf98Z60AAACAq8JlYgEAAAAAgOwRcAAA
AAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAA
AED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQ
PQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7CkEAECbsHV+8LG77gtw87JTCNknXliwfW+hoa40
HTBy0KwRPgO8HK2FyrTEuHUbDq4KLdIKAAAAANoMIzgAoG2oBFNHoTTi0IFNiZUX3KB2GDzE26ow
Yd33m9/ZHJduF/ji/Jmv9DUVAAAAALQdRnAAQNvQFiZ/tCxZUKrHPhc81rfJDYXpHy36qv6XiB2h
eV+9MzKor4PVyfQSAQAAAEDbIOAAgBuvsqRQoxEAAAAAtBkCDgC4gZQ2Y6f08yqMW3Qw72rm4LC1
NDc2Ma6pqSksqWgo2tuoxX91VVUlZXUhibGxka2Vhdio1GjLK3V1q1KaWFmYiY2yCo1GWyUVzU2V
5mYqsVFcWlFVXSMVLS1MVUr9n4OC4vLa2lqpaGNpZmJiUlNbU1jcuGo7Gwsjwaiqqrq4rO40HCMj
Iztr/ao1Wl1ZRd1rUipMrNT6VZdXaCrrV22mUliY60/MKSmr1FVVS0W1uUpct9goLCmvqalbtbXa
TKEwqRVqC4rKGzeFtbmxkXF1dXVRaeVFm0Krqyotr9sUChNja0tzsVFRqa3Q1G0KU5VCLa1a3Dq6
ulVbmCnNTPWboqi0vLq6btVWalOlQr8p8ovKGldtZW5sbFxTXVNYerm9YGJiZGN58V5QKU0sDXuh
tLxSW7/qy++FC1bd3AFw6V5oPAC0uvKGvVB/AFz9Xmh6AEh74aID4NK9cPUHQPN7wVxldskBcK17
4YoHQLN74RoOAN6GDZuCt2HLe6Hd34ZNdwEA3LIIOADgRlGqRzw2+YWAsnVL9+7JuaolPlg4zc3J
Nqeg9MFXvpEq4mfoNf99TGyEnT7/2ke/SkVPF7sVbz0oNjbsOvX52oNS8Y5eXRc9M15sfPT93q0H
TkvFe0cHPnrvQLHx9/9uCI9Lk4rPzbpzRJCP2Lhv/pcNH6Pfe+nebp6dSso1U19Y0fB8vls8W+x5
RJ5Nn//+eqniZG/5/XuPiI3tB6M++G6PVAz0c/v3C5PExop1h37+7aRUnHhnrznTh4iN1z/+NTTy
vFQUK+OG9hQbj7y2Mj27WCr+c+6EXt1dNbqqkL991rDqFW8+KPZwziXnPPPOGqki9v2kTbE3LH7x
ip1S0dfL+YMF08TG95v//P7XUKk4+g6/Fx4aITb+tWLH/rAzUvHhSXdMGd1HbDz91o8JqblS8dUn
xgQFdBEbY5/6tKGn98lr9zk7WKdlFz762vdSRey0SKv+MyJp0SebpaK3e6flr88QG+t+O/HFusNS
cWj/7gsev1tsLFu5e8ehaKl439j+D04MEhvPL/4pNiFLKr740MhhA7qLjcnP/6+hj/r+3yd7uTrk
F5fPnN9wlpOwesmjJsbG4u4Td6JUcXOy+eqdh8TGln2RH/+wTyoO6On51rMTxcZnaw9s3BUuFe8Z
2fuJqYPFxoKlG0/GpkrFZ2YMu3uwv9h44O9f5xbW9eveeT7E39ulolI36bnPG1a98l+zzc2U8UlZ
c//1k1RxsLFY/R/9ptj9R+z7X/0uFQO6d35//mSx8eX6wz/tOCEVxwz2n/vAnfr9u3zL0VOJUvHR
yQMnjegtNh5f9H1KpjQrr/DanHH9eniIjbuf/KRh1Z+/+YC9tUVyZsETi1ZJFbFDKO2Fw6cS3lq+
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
r88QG7v/iFux7pBUDPR1/8ecMfr7/xq6ZX+kVJw4vNdD9wSLjfe//O1ETIpUnDN9yKg79MNdnv/3
T1l5JVLxrbkT/byctbrqh179tmHVX7z9oLXaLDEt79Vlv0gVK7Xpl2/PEhuHTyZ8vGqvVPT1cn57
7kSxsW7niZ9/OykVR9/h9+T0wWLjw+/3HD2VKBVnT7p9/LAAsbFg6cak9HypuPDJMX389NMl3P/3
r2tq6sZ2f/rafZ3srTJzi19YvE6qKBUmq95/RGyciE5+/6vfpaKXu+N7L00SG5v3Ra7aHCoVh/Tv
9twDd4qN//10cM+f8VLxvrH9pt7VV2y89vGvZ8/nSMWXHh55R6CX2Hj09e/LK+pmaPnPy1M8O9sV
llQ89ebqhk2xesmjJibGUecy3v6/bVLF1cn6gwXTxcbvR2O//PmwVBwQ4Pn3R+8SG99u+mP7gSip
OGlk7wcmBImNdz/fHnkmXSo+M3PYnUG36Rtvr8kvqvtO+N3nQ27r4lSp1c1e+F3DqlcufthMpUxI
zV34wSapYm+j/uyNmWLj4Imzn/6wXyr2us319afH6Z/q1rBNeyKk4pjBPR6bMlD/or75/djpZKn4
6OSBY4f00L/899elZxdLxdeeGtfbx1VszJj/VcOq//fmA7ZW5mnZRfPe/1mqWJirvnn3IbERFnn+
v9/ukordu3T61/P3iI31v5/8accJqTg8NbZyEwAAEABJREFU6La/zRwmNj5Zve/Q8XNS8f4JA+4d
GSg2Xv1gU2JqrlRc8Phd/Xp4io2HF67U1OcL4tvQ1d7SMS/TpfqCs890xopdJcKyA/ohG2JP8uK3
oWHmg0vfhifSirr6e93m3s1WU1qWkOzrYCFcqKeLtfiz4M7uv5/Jsff1tnJz4W0o3HpvQ087s4l+
zo8M6mZl3MxJJo5q1cQezluis17YdPr/pvRysTJreuu6iPTvT6TW6pfjOrEAbjlG5XnxAoD202/C
00JHYfjeUrjV6U9ReeId3/hX6icZVXXt+/X7d6t2fr8oMfCdKepNn+/VTnnkFffoFxdsP1x4hQcT
P1WLH+Krq2saPvqLunk4iv+WV+oycorq1qk08XTRj5kXP4KLaYhUVJurxHBEbOTklxaX1XXMbK3N
HWzUYiM9u6hCo5OKTvaWVmr95+Ok9Lzq6roP0+7OtqYqRU1tbWJq45k0YufB2EgQFxQXlyoKE+Mu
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
2Njw+6n07CKpePdgf5+uTmLj6/VHyuv7mTPG9e9kb6nRVn2x7nDD83l6xlCFwjgjq2j9rlNSxUpt
OvveO8RG9NmMPX/W/UHx7Gx3z8jeYuPw8XMnY1OlYl8/98H9u4mNLfsik9LqzkQYebtPj+6dxcb3
m/4sKq27IOjU0X06O9tUVdV8vvZgw6qfmDrIzEyZk1+6dvtxqWKmUjwxfbDYiE/K/u1wjFTs3Mlm
6t19xMafEUlhkeelYs/unUfc7iM2dhyKPns+RyoO6d+tj5+72Fiz9VhuYZlUvGdEL09Xe7GxfPWB
2vpLeMyedLuVpVlRScX3v4ZKFRMTo2dm6vdCYkre1gOnpWIne6sZ4/qJjRPRKUdOJkhFccOKm1ds
7DkaF52QKRVv7901qFcXsbFux4msvBKpOHZIj+5dOomNFT8d0uqqpeL94wc42KnLy7VfbzzasCnE
VYtPIC2rcOOucKlia20+KyRYbJyOT98XdkYqerk7ThiuPwAOHjsXHle3F/r38BzYV38A/LIrPDWr
UCqOHujr5+0iNr7ZcLSsou7EqWl393XpZK3VVq9Yd6hh1XOmD1GpTMTnLD5zqaI2Vz06ZaDYiE3I
2nU0Viq6O9veOzpQbBw9mXg8OlkwXAj2s+l9uttdMHAjMqNobVJ55y7OYnvV5tDC4gqpPmlkb4/O
dmLj0x/2N9z5sckDLSxU+YXlq7eGSRWV0mTOfUPExrmU3O0HoqSis4PV9LH6vSDuffEYkIp+3s6j
B/qJDfE4EY8WqTgw0Kt/gKfYWLv9RE5+3V6YMCzAy0M/6en/1h7SVdXtBd6GDavmbdiwKW7Ct2HT
XSAvHezDw4mtnwsA2g+nqADA9Wbae+LIx/oqIg4e2R5f6Xd777EhIYvSVr2yt+iKc3CIH6lNjI1L
KxrvKH7cFzta+puafONdU1MjFcWOUEOxurqu2NBP07d11VKxpqZxHkeNpkoqNr0oZ0WlVixqdFVN
n09ZhUZ8PuUaXZPnI0jLVjZZdVX9qrVNVi22paLYZWooikvVPZ8m6xYfXyxW19Q0XXVpufgANeKz
aly1ULdq8fk3edV1a9Hpmrzq+lWL26TxVdevurrpqit19Zuitsmr1oodWnFfXPqqNbpm9oK2yUYT
X2xdsbrJpmhYdZO9UKmpX3WTV11eqTUtU5RXXnCklFdoxOdT0eQAqK2pbe4AaNgUjUXxuTWz6vrn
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
Wftg27FHKwAAAABJRU5ErkJggg==
```

## File: `reference/1440x900-scene.png`
SHA-256: `f8f62bc957bc2f06048c17c07b9f3db45c83ce0d428ef8aaa58f9d54167074a6`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdB2AT1QPH8Svde+8B
XbRlFZACMmQqSxREGSpLARVx8nfvPXGCCwciKqgIguwhG6UIlNUy2kJL9967/b9LShqgJOmCHn4/
//zxevcubfOSa94vb5iE9h4sAQAAAAAAKFkbCQAAAAAAQOEIOAAAAAAAgOIRcAAAAAAAAMUj4AAA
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
AAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAACABAABA6Qg4AAAAAACA4hFwAAAA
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
AIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDi
EXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQc
AAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAA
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
ot79arXUKInJWfe/8G15eaXekq15klGNnLyi+57/+sPv1updONZAJ+KSJzz8iYHphpCakfv0ez/l
5RdL15wVGyPHP/xxq5oDFQAAAABwKUVOMqqxeMWOjOz81x8bb/j6FDU1NWv/OvTmFyuzcwsNKd/6
e3BofPXzli27j86aNHh4/65mZo2s2bNJGT+s3Ln0z70N/cX/+vv4HQ9/9Pj0UTdEhF5jy4XEJaSP
e/DDMTf2mDK2f2igt9RkpWXl/x49szMyeuOua3BoDwAAAABcFcoOOIR12w+dPpt638ShowZ301t4
/5HYL5du3RUZIxlMET04NGIT0p565+dPF2+cOWHw0D6dnBwaMK/q0RMJP63es2JjA2ZvvUhictZj
bywWGzcP7t73uvY9uwQavhxvKydyMfHIiNug3h2mjL2he0f/RkRI4hE+cvLcvsOn12+PkgAAAAAA
zcootPdg6Zrg5+U8+PqOYUHe/t5uLk62TvY25uamOXmFhUVl+YXF+47E/rr2n/jEdOm/pHOIX++u
Qd07tvNyd7SyMLe2Mhf/ioelsKikuKSsuLQir7D4RFzKvqjTu/ef1L1UypXUtUM7Z53RTFlFpYEp
1Q0RoaamupKI3Pzif4/GSQ3XLyK0R0f/LqF+Lo62VpbmVpZmmse2qKS8sLgkv6A0PSsvNTMvJT0n
KP3QuAAAEABJREFUITnzr7+PSwAAAACAFnPtBBwAAAAAAOA/S8GTjAIAAAAAAKgRcAAAAAAAAMUj
4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgA
AAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPBNJySJX
vG5jbamjwObdRx56ZdGl+3t0Dvhh3oOSTu9+tfq737ZJAAAAAACg1aMHBwAAAAAAUDwCDgAAAAAA
oHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACie
ifSflJaV9/3vO3SXOXbqnAQAAAAAAJTgPxpwJCZnvf3FHxIAAAAAALgmMEQFAAAAAAAoHgEHAAAA
AABQvP/oEJWrwtvDceSAbqGBXj4ezj4eTk4ONpk5Bbn5xWeTMvYcOLlp95GMrHypmVzXKeD6bsHd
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
MM3PcDx3W1GzKmbUsifVYnxTeZUVhSTOzUhPVFYUZ24xVvkPmzdNm75WKTz5RlalVX+o/Oy42JQ4
/9yunMVLHTda49uUe7TalW5Epf/p0ZTgpsKje18xOKITx6YsfVwlvLrMnTgE3LEs5UzmllfXVHb4
ySxmz+uTWhu3/eUd1fL7ku26dduLxYdsTXUmhxDhXCp29ZMhxqKiV7aUaKZNTlnyoL1+Q2d3nutv
0c0/cuXvHk31PZO55x19RZNV8A6PCei+zKm/OlRpqy3LyDlsDQpL0samLH1I2bJpVXeWJG4mZUVq
pb4ka6sxJH5s6vzU9UFGW2SAqeDEhqPKpFnjFy+fa6zdsctZiV6alLS/Lh0muEtv9pTNv/Ne9pt3
cxlDBAAAAMAPgqQuUWlt1hvrzHaHsrY6v6BrEEp56Ki0aWrxrHta11n3olzDz998KvmRxOKedqCb
3WpuFfwiojQBjcK35LBU1VqFmBBNUP/9Da4cwZme+AlCm9LHS2yffp0xUPtrZ8+aObQtb0te4TWu
T7FXb9743i6j2Fht3vZSZsTGR2cuiN2mP1ElD5y5cHyM3Zi+RmzqO0/IZx+tSN/40IIFsdmGoq5+
Iva6jI3vZLmWrbva+mtOrN50wtkvo/ZE+ib/8LXj06aG5L9eYwuNvUYJC31gqzj23NYi50VAtSc2
ZEUnLB01JfKYvrRDHhq7KDHIlPPXR18qN4vP26vLXfD4m0vCrrwWn5CZC7SqmmPL1ryX79xsUfZR
U8ZL89LmR+a+VF5nKM6v106ZFq0+eqLK4exfkzwxzK++eJ9BfJv016SIxWvZ96dNnemDkFOmX7M8
PWV8wlH3BUFthdt79Yjx0F5lqK5qdSS3VBcWlFd1DzLatdTWjM63WXZRo2LjQ9qJkaqCkjpHX7bY
Re4fGB3gKMl6b11WXdfWP+x+rLnmtecyuv8oysrKe2Tt8jT3a3QxF727rLNejlYLoSsWjwvMXLPp
OdfQufsqhIi1iTPjlPtqm4XQ2EcWDFMY9nbHUkX7iixvrh3/yMS8PI+xbwEAAABAuiR/m1hVdKzG
t02vq3afdTcZy4wtfhqtWiW77Nmtddu25BTKtZu3/mrdxMiZC+9bOXVoiEz4RtoLc4oN9qDUpfMW
xPmHhEYuWnpvivNCBsEmfK1u//21Dz+0eckw69F31u25ZlOz9oyu+4ICe3NdntHiFyomNc5LIabE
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
AAAAgOQRcAAAAAAAAMkj4AAAAAAAAJJHwAEAAAAAACSPgAMAAAAAAEgeAQcAAAAAAJA8Ag4AAAAA
ACB5BBwAAAAAAEDyCDgAAAAAAIDkEXAAAAAAAADJI+AAAAAAFLJcwQAABb5JREFUAACSR8ABAAAA
AAAkj4ADAAAAAABIHgEHAAAAAACQPAIOAAAAAAAgeQQcAAAAAABA8gg4AAAAAACA5BFwAAAAAAAA
ySPgAAAAAAAAkkfAAQAAAAAAJI+AAwAAAAAASB4BBwAAAAAAkDwCDgAAAAAAIHkEHAAAAAAAQPII
OAAAAAAAgOQRcAAAAAAAAMkj4AAAAAAAAJJHwAEAAAAAACSPgAMAAAAAAEgeAQcAAAAAAJA8Ag4A
AAAAACB5BBwAAAAAAEDyCDgAAAAAAIDkEXAAAAAAAADJI+AAAAAAAACSR8ABAAAAAAAkj4ADAAAA
AABIHgEHAAAAAACQPAIOAAAAAAAgeQQcAAAAAABA8gg4AAAAAACA5BFwAAAAAAAAySPgAAAAAAAA
kkfAAQAAAAAAJI+AAwAAAAAASB4BBwAAAAAAkDwCDgAAAAAAIHkEHAAAAAAAQPIIOAAAAAAAgOQR
cAAAAAAAAMkj4AAAAAAAAJJHwAEAAAAAACSPgAMAAAAAAEgeAQcAAAAAAJA8Ag4AAAAAACB5BBwA
AAAAAEDyCDgAAAAAAIDkEXAAAAAAAADJI+AAAAAAAACSR8ABAAAAAAAkj4ADAAAAAABIHgEHAAAA
AACQPAIOAAAAAAAgeQQcAAAAAABA8gg4AAAAAACA5BFwAAAAAAAAySPgAAAAAAAAkkfAAQAAAAAA
JI+AAwAAAAAASB4BBwAAAAAAkDwCDgAAAAAAIHkEHAAAAAAAQPIIOAAAAAAAgOQRcAAAAAAAAMkj
4AAAAAAAAJJHwAEAAAAAACSPgAMAAAAAAEgeAQcAAAAAAJA8Ag4AAAAAACB5BBwAAAAAAEDyCDgA
AAAAAIDkEXAAAAAAAADJI+AAAAAAAACSR8ABAAAAAAAkj4ADAAAAAABIHgEHAAAAAACQPAIOAAAA
AAAgeQQcAAAAAABA8gg4AAAAAACA5BFwAAAAAAAAySPgAAAAAAAAkkfAAQAAAAAAJI+AAwAAAAAA
SB4BBwAAAAAAkDwCDgAAAAAAIHkEHAAAAAAAQPIIOAAAAAAAgOQRcAAAAAAAAMkj4AAAAAAAAJJH
wAEAAAAAACSPgAMAAAAAAEgeAQcAAAAAAJA8Ag4AAAAAACB5BBwAAAAAAEDyCDgAAAAAAIDkEXAA
AAAAAADJI+AAAAAAAACSR8ABAAAAAAAkj4ADAAAAAABIHgEHAAAAAACQPAIOAAAAAAAgeQQcAAAA
AABA8gg4AAAAAACA5BFwAAAAAAAAySPgAAAAAAAAkkfAAQAAAAAAJI+AAwAAAAAASB4BBwAAAAAA
kDwCDgAAAAAAIHkEHAAAAAAAQPIIOAAAAAAAgOQRcAAAAAAAAMkj4AAAAAAAAJJHwAEAAAAAACSP
gAMAAAAAAEgeAQcAAAAAAJA8Ag4AAAAAACB5BBwAAAAAAEDyCDgAAAAAAIDkEXAAAAAAAADJI+AA
AAAAAACSR8ABAAAAAAAkj4ADAAAAAABIHgEHAAAAAACQPAIOAAAAAAAgeQQcAAAAAABA8gg4AAAA
AACA5BFwAAAAAAAAySPgAAAAAAAAkkfAAQAAAAAAJI+AAwAAAAAASB4BBwAAAAAAkDwCDgAAAAAA
IHkEHAAAAAAAQPIIOAAAAAAAgOQRcAAAAAAAAMkj4AAAAAAAAJJHwAEAAAAAACSPgAMAAAAAAEge
AQcAAAAAAJA8Ag4AAAAAACB5BBwAAAAAAEDyCDgAAAAAAIDkEXAAAAAAAADJI+AAAAAAAACSR8AB
AAAAAAAkj4ADAAAAAABIHgEHAAAAAACQPAIOAAAAAAAgeQQcAAAAAABA8gg4AAAAAACA5BFwAAAA
AAAAySPgAAAAAAAAkkfAAQAAAAAAJI+AAwAAAAAASB4BBwAAAAAAkDwCDgAAAAAAIHkEHAAAAAAA
QPIIOAAAAAAAgOQRcAAAAAAAAMkj4AAAAAAAAJL3/wMAAP//btLfcwAAAAZJREFUAwC2eue67Zao
FwAAAABJRU5ErkJggg==
```

## File: `reference/390x844-demo.png`
SHA-256: `bd97df4c6c25e1633bf551d7f90864c887bf9bb34f91bff399a1f6b6259f9550`

```base64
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
REFUAwC7FCqCC+OHfQAAAABJRU5ErkJggg==
```

## File: `reference/README.md`
SHA-256: `caade8913eb081dd08043c8f0c9571c99967da094059020948440a10c986ef59`

```markdown
# The Price of a Basket — screenshot references

Headless Chromium 159.0.8154.6 on Linux; device scale 1, en-US, light color scheme.

- `1440x900-hero.png`: desktop opening.
- `1440x900-scene.png`: desktop plate 03 at 62% progress.
- `390x844-demo.png`: mobile activity with its second comparison selected.
```
