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
SHA-256: `d742971f5a508284239e2988d2eedd8db049da122f1e3689550a91f635e6d13c`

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
SHA-256: `f4b50ac18ce81efea7fdea0bda65ae1753dda5996bc09d50b09b38c2e7f72607`

```json
{
  "name": "scroll-studies-the-price-of-a-basket",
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
SHA-256: `fb5d327577e6274473070a6f52b43c73afa2682e81f96068f222992bf166792d`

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
SHA-256: `f54333e1f1558781c77d1c207b04c400e19087595ac0314a2235ea1763a9c37d`

```base64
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
```

## File: `reference/1440x900-scene.png`
SHA-256: `859cc72d89700852b82c2ec0d3ae68ef51f2a5e058397a6866354e51704e3222`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdB2AT1QPH8Svde+8B
HdCWVUAKyJCpLFEQZagsFVTE/XeLeytOcA9EVFARBBmyN0oRKKsFOqCle+/d/t8lJQ2lJOmCHn4/
//zr8e5d2uaSa94vb5iE9BsmAQAAAAAAKFk7CQAAAAAAQOEIOAAAAAAAgOIRcAAAAAAAAMUj4AAA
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
AAAAQPIIOAAAAAAAgOQRcAAAAAAAAMkj4AAAAAAAAJJHwAEAAAAAACSPgAMAAAAAAEgeAQcAAAAA
AJA8Ag4AAAAAACB5BBwAAAAAAEDyCDgAAAAAAIDkEXAAAAAAmVi77gAABSxJREFUAADJI+AAAAAA
AACSR8ABAAAAAAAkj4ADAAAAAABIHgEHAAAAAACQPAIOAAAAAAAgeQQcAAAAAABA8gg4AAAAAACA
5BFwAAAAAAAAySPgAAAAAAAAkkfAAQAAAAAAJI+AAwAAAAAASB4BBwAAAAAAkDwCDgAAAAAAIHkE
HAAAAAAAQPIIOAAAAAAAgOQRcAAAAAAAAMkj4AAAAAAAAJJHwAEAAAAAACSPgAMAAAAAAEgeAQcA
AAAAAJA8Ag4AAAAAACB5BBwAAAAAAEDyCDgAAAAAAIDkEXAAAAAAAADJI+AAAAAAAACSR8ABAAAA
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
gAMAAAAAAEgeAQcAAAAAAJA8Ag4AAAAAACB5BBwAAAAAAEDyCDgAAAAAAIDkEXAAAAAAAADJ+/8B
AAD//190NKMAAAAGSURBVAMAy/32RndrQHQAAAAASUVORK5CYII=
```

## File: `reference/390x844-demo.png`
SHA-256: `9282214adb06792646037fdad3bfb512997e1754623e717094d4ca1acb8afa57`

```base64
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
fHubb/gThAT7LJgf+8XquBfcuqerzS8ubrJwnOHz7aOOytEBg07rwegUFvu+P5rTl17MWDfwATtt
/1oUuGcxO+H5F0R9FU+vyD176pUvf863ZHnse7bqenCr7k9FCp3VTbHvtaFZrkN77oMNlUrvyRti
xbrnTTqtwnDWTaU79gxMjwx01nD7CVM3LBrH76th0FhesvOzA+uyGvo9GK8pzsUuuR6yvn+512mU
w3Jdhrh5zOHHz/c+t624S60kvilpnczpZZ6tHk6786E0yFCt7nmM6Hu86tqW+y1AU0VaelW3c8Jj
Ogti/SJFLu4OxsZ/07mvvl2fr0H3Bc3BM2mlR3xZ6aEzV8/ly2p7L6muPDcl3eOrF3v1CPTHPUmj
9rvODP25DzI9y2ubVtfdpjQ2rjn60tycjG6dAMTwDw1ZEOHhzbc3etOUZedf2/SrtLcckbVnxJx/
BhNDe8cvlvxSZcEOivPfXQgRzY7t3/Q+KsmlNan0LQn+Xd5cxQ9X4qnzkBqh/WPIe+wsjj2Pghq7
XNM2S3KrV3VvH6oVxVUPMODVOzQbDqtbp6NJIcMt2+5PRTyOfp8FUMqkxd1axTy/LatN4zUmdOiB
NZdiL/RKTPRKxDk2NVRK60olVfnSmuKSW90USppfVDyLHzIs0+kN17kPGjpFnUyH3Ls1DHWaym4v
OpjaTarSom7DkVbBixZuiOjaXbLUimyHYR8SEY3/sINcJmsslUrzS2pKy6uudcu3RZpepIiMsO/x
yeHsM45VcqPrCwdn13xL+WKJ2RsVVLqh5OaSxIh54/9Wj+9/l3DIGfL5krRqRUP3KmfV2Tm6tyOA
RaGrYDWUFV0a7NdbjdA4jp7dHO36mvSi7s1jbU1pesl9Psa1anW3ozF5bt0dFk01+bJBe3DhZ4D3
eK/Z86M/ePP//v3lX1YFdO3TYcFqGiYJGP5zf1DkFekl3d8VVcpK06XdSsj25jNoOk1DU/f1nnh9
lzV6WVlNP18HI6Ba4/GKyWEhSUvmfLHu9RMrJozrsrmtsqzXF6ntRSEfLPXjd11ZeyXjnW+vm91Q
dHcBu2sSdX5+3SC8MT94fbohliTs3Txb2v2SUOjuNiYdojHYvG51tKXi0Flpu430sl/Pr/mqQIqG
Bvx0EnXLvu33E2cOmddLdc3x7y8N4iu2KllNlyYXNlF69vn7dZ1rm+qKpb2/cU2lu3O7nqC+Tfvw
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
SZtWY1xPodOj31r7/Jote1567rnkV+nWPWdMY7jE+tDX5ZZURjh5MlpLc0tkHI9EITsNDZTW4tPH
3znR4D1//gfRLqyeUmj1jSe+L3hmYcw3r9lry3I2pZ59p4Xy1VIfQnd0Tef2Hlx/RTUuaOLbExxR
WXHa2eNvqWd8tcTLvn3f9MNXQ2YZ9lXrefc81xp+PfPOnmKtyPv1WR6spor0/cdL5W1akWmrsr6u
soUREjU1nqOXldxIz720Ro6+ejPEk9HnSR1+68gtXsDEt+c7ImnJoTNn35K3ffHmRE/jw0XX9vvF
bFbY5A3r+PaK0t17LmxK5Xz15kR38nVyh1uSLl0uxP01Cwnw1l/+W/zc1Ak9b67LTno523yFKOH9
fXF8ulaacTBXLp67b12smKjSwdN82UtXZFQYE/WxVVFS1sQNXLxySbCDcU2gxVkxqaI33l4Yw8cX
k7Pg9cUVZdsOHby2wCvUVVW0a3+x1jdun+l+Do7x4yYmZ+zKDvedwTNJLFW4zLQvcuh+XHXh6fQ8
nfdHm16dbUgQEyr6MHn7iXbnfX1hxt5CNPXtZFPbKiLI125z4umT56OXz+YzXIUiV9PpyA6tv1LC
DN34djhxso2WSmXcgyaOWZkQTGx1Dn8joSjr8+wLVeEC4SDXVknmlYhlK1oVTed3bOrQI4xeo7n4
9dYngsPCl638X+aF8c890/P+VLpn8Dj73NJzsmBP3q1z+QqeT7SnTR0aGKqcw8fWnVGHvLxwdZi9
BdV1Do9aHc0nBGvClNWKxte+yzkkHZcktFaW5aZeUYyLfemL+QY5C/YM4B9/7dvc9GjPeL7pbrIP
bt/33saaru5cekmDYDKhMoSBvSaLf35rU25l+3behGkbOup+sP/s4DOvfFWULvPDWSML1FeknZXZ
h877Yomh0RfsNVnw4ytf56T9Jv5gAtOYhCoMTprvRWiQg3/i/IqcvUWXZH4dZSYPwz3iVllV4+Dg
YCGBo6NjRWVVr5uxe3vN8t0bkzv+Pg4n7nZNY1VWld7VV+TRXsts3fyD3EzLlrciGlss5MgvH3x3
R3rGdbkG9QFN6B3Y0a9huYX5cpRlRSUqVH/9St5tm7DpAR3tC7qbz1ShriSvXN65r39gb30irbyw
QI7cfHw7Eti5TfXqaEmpK/IkNTT+VK+Ovh5DPEnkopJeKFOYHaUpK/XrrSXcZavijJ2v/pTKQ+jm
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
l/5bWFkls7FhtLSon3B3nRwynsW07mM3pmj52zG+TNRcJ8vKzs44tu+KVLdvbbiAhoBHg/upGI1F
W9d+nVbOmToncvl0Ll0nu3Lx3KfvZmYkvJESJ7JFw4qmLPuz1Oz6wJiPEkSudlzxyNeIYebhSFLJ
jZoT6RfnzJkz6Zlprq6u1dXVt27d+nrvkbnPT3tSwLO0J5Mr9vIJIi6zz7TooLDNn6zIzs6rDRXw
qQgY+dxXxWg6v3tfWhUvYePyN/w4xlUx0aHTdqQkpe7bJnzn/UAOGka0jbXViDt1TsxsPwYCBs5D
kKSSspqC3yvWrl3bscbVgL+//z//+c+7CIksq1InVFsmVqJ2MdJK9yZv3ms3c6VQknpGUnGbOvWd
NSkR3Oay7G27T2Zclyt1FK4gYFlS/AIvY13RlV88m5Z5LatQWqPSG7qBMcsTgjsbXLgvsH//1tPF
FVqub+iUhOkMTa8lMbScs92Wx7EvHLuSV9eCmM5T4xd/PFfY8YjuvRjGVrdp38KqFm7U8n8n+5g/
2zXSzKQV32ujFwbWZp7Iq5LrKC6+oW+8vjCmU4jVBafSPjtYVEhkzfWdFPNeYrixP6u5fmTx6kzX
tz9KiTDdmc15++avl8Sse38lvmc6jVaedqZIclvPcvNe8vriJe339kCM8KDcX8XArZLUbIVH9Cud
ZSbghC2a91z2304cvBbvixvRRiMLVi5inz+YbehSuU1dFP/+jM4LhBrLDu0+uDevvEaFaE6CWYvi
34jm99bC0tTmb99xJKOwFl8LrptoVsKiZaG4k9iUsfmjdzMJ38IP7yb/gJDL9OX/TvK55yC68uwj
W1Ov5FUptFQbj8Dw95JmBtkZLqWh+3n8siTvuvHIwqlxcV2KgQu59+Dey8YaKwgKDU+ID/Vrd1w0
1+bv3Z1xKLtczrzn7EYOw+3ebla1njh98c9//nOPW/H6oyfPqVr6rvaaRtmVM0e2Z8pZvv6Bzh13
pl559eT2Qu6y9R//9I9VywPZzdfTk5L3/VDLjUlYvPHtmWG0ok9Xb99bpjYk1snr8MUTxCfiTXNn
C1Hhsb+vSC1qNh1KfSV1W9KhcttJcz96e+ZzzOLtm49kq/QWiqS9fe2zg7VhSat++vajHXGcwj0p
yUelxjOxWAzDvnXXdh2s9U1YdRLvu0jQQ03S6guPfX+BGfXZrpSfti8Kasx+94O0842mohYc3J64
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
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
