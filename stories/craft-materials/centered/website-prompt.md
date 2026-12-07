# Centered — Website rebuild prompt

**Scroll / Studies · Vol. 09.01 · Craft & Materials**

Rebuild this finished editorial site in an empty directory. A clay vessel changes before, during, and after its time on the wheel.

## Scroll direction

Desktop: a pinned four-plate scene begins at the top of the scroll rail. Each quarter introduces a new plate; the final portion of each interval crossfades to its successor. Scrolling upward reverses the sequence. At widths below 960 px, heights below 680 px, or with reduced motion, the same illustrated steps open in normal document flow. The interactive activity works in both layouts.

1. **Prepare and center** — An even mass that spins on the axis is easier to open evenly.
2. **Open the center** — A broad bowl opens the wall outward. Leave enough material at the base for trimming.
3. **Pull and shape** — A narrower vessel brings the shoulder back in. Keep the wall thickness consistent for drying.
4. **Fire the dried piece** — Clay shrinks in drying and firing. The amount depends on the body and firing schedule.

## Interactive activity: Compare the profiles

Switch between profiles, then estimate shrinkage using a simple calculator. The controls expose Open bowl, Narrow vase, Fired vase. Keep the accompanying text readout in sync with the illustration.

## Rebuild and verify

1. Use `python3 tools/rebuild.py stories/craft-materials/centered/website-prompt.md ./rebuilds/centered` from the collection root, or create the files from the fenced blocks below. Copy the text exactly; decode `base64` blocks into raw bytes. Every block carries a SHA-256. No runtime asset download is required.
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
SHA-256: `e820b5452c9a788500768a45be7377ff6700df4c10f7e7ac35d7e4286355b210`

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
  --paper: #fae9d7;
  --ink: #432a2b;
  --accent: #8f442f;
  --wash: #edd1b7;
  --mat: #432a2b;
  --light: #fff0ce;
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
SHA-256: `acdddfbf400ab8de830139c1604c6a305cffd2f026ca141f3133d1b82756be8c`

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
  "title": "Centered",
  "deck": "A clay vessel changes before, during, and after its time on the wheel.",
  "layout": "split",
  "visual": "From spinning clay to a fired form",
  "cover": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#432a2b\" stroke=\"none\" stroke-width=\"1\"/><ellipse cx=\"357\" cy=\"351\" rx=\"232\" ry=\"52\" fill=\"#6f443f\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M298 99Q282 121 309 143Q303 178 263 224Q215 305 306 324H415Q503 310 451 223Q413 174 412 143Q438 119 419 99Z\" fill=\"#ca876c\" stroke=\"#f3c5a0\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><ellipse cx=\"359\" cy=\"100\" rx=\"61\" ry=\"16\" fill=\"#744438\" stroke=\"#f2bb91\" stroke-width=\"3\"/><path d=\"M360 55L360 375\" fill=\"none\" stroke=\"#ffdfb7\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 6\"/><text x=\"32\" y=\"401\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"start\">CLOSED FORM</text></g>",
  "frames": [
    {
      "title": "Prepare and center",
      "note": "An even mass that spins on the axis is easier to open evenly.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#432a2b\" stroke=\"none\" stroke-width=\"1\"/><ellipse cx=\"357\" cy=\"351\" rx=\"232\" ry=\"52\" fill=\"#6f443f\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M264 292Q279 213 359 218Q454 218 481 292Z\" fill=\"#ae7961\" stroke=\"#f3c5a0\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><ellipse cx=\"360\" cy=\"239\" rx=\"69\" ry=\"16\" fill=\"#744438\" stroke=\"#f2bb91\" stroke-width=\"3\"/><path d=\"M360 55L360 375\" fill=\"none\" stroke=\"#ffdfb7\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 6\"/><text x=\"32\" y=\"401\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"start\">PREPARED CLAY</text></g>"
    },
    {
      "title": "Open the center",
      "note": "A broad bowl opens the wall outward. Leave enough material at the base for trimming.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#432a2b\" stroke=\"none\" stroke-width=\"1\"/><ellipse cx=\"357\" cy=\"351\" rx=\"232\" ry=\"52\" fill=\"#6f443f\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M190 187Q211 307 309 324H416Q524 295 530 187Z\" fill=\"#c48b74\" stroke=\"#f3c5a0\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><ellipse cx=\"360\" cy=\"186\" rx=\"168\" ry=\"16\" fill=\"#744438\" stroke=\"#f2bb91\" stroke-width=\"3\"/><path d=\"M360 55L360 375\" fill=\"none\" stroke=\"#ffdfb7\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 6\"/><text x=\"32\" y=\"401\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"start\">OPEN FORM</text></g>"
    },
    {
      "title": "Pull and shape",
      "note": "A narrower vessel brings the shoulder back in. Keep the wall thickness consistent for drying.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#432a2b\" stroke=\"none\" stroke-width=\"1\"/><ellipse cx=\"357\" cy=\"351\" rx=\"232\" ry=\"52\" fill=\"#6f443f\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M298 99Q282 121 309 143Q303 178 263 224Q215 305 306 324H415Q503 310 451 223Q413 174 412 143Q438 119 419 99Z\" fill=\"#ca876c\" stroke=\"#f3c5a0\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><ellipse cx=\"359\" cy=\"100\" rx=\"61\" ry=\"16\" fill=\"#744438\" stroke=\"#f2bb91\" stroke-width=\"3\"/><path d=\"M360 55L360 375\" fill=\"none\" stroke=\"#ffdfb7\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 6\"/><text x=\"32\" y=\"401\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"start\">CLOSED FORM</text></g>"
    },
    {
      "title": "Fire the dried piece",
      "note": "Clay shrinks in drying and firing. The amount depends on the body and firing schedule.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#432a2b\" stroke=\"none\" stroke-width=\"1\"/><ellipse cx=\"357\" cy=\"351\" rx=\"232\" ry=\"52\" fill=\"#6f443f\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M315 115Q301 134 324 153Q316 185 281 227Q240 296 316 313H405Q480 299 436 226Q401 183 400 153Q422 134 406 115Z\" fill=\"#b66850\" stroke=\"#f3c5a0\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><ellipse cx=\"360\" cy=\"115\" rx=\"46\" ry=\"16\" fill=\"#744438\" stroke=\"#f2bb91\" stroke-width=\"3\"/><path d=\"M360 55L360 375\" fill=\"none\" stroke=\"#ffdfb7\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 6\"/><text x=\"32\" y=\"401\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"start\">FIRED FORM</text></g>"
    }
  ],
  "demoTitle": "Compare the profiles",
  "demoIntro": "Switch between profiles, then estimate shrinkage using a simple calculator.",
  "control": "Vessel profile",
  "options": [
    {
      "title": "Open bowl",
      "note": "The walls slope outward toward a wide rim.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#432a2b\" stroke=\"none\" stroke-width=\"1\"/><ellipse cx=\"357\" cy=\"351\" rx=\"232\" ry=\"52\" fill=\"#6f443f\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M190 187Q211 307 309 324H416Q524 295 530 187Z\" fill=\"#c48b74\" stroke=\"#f3c5a0\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><ellipse cx=\"360\" cy=\"186\" rx=\"168\" ry=\"16\" fill=\"#744438\" stroke=\"#f2bb91\" stroke-width=\"3\"/><path d=\"M360 55L360 375\" fill=\"none\" stroke=\"#ffdfb7\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 6\"/><text x=\"32\" y=\"401\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"start\">OPEN FORM</text></g>"
    },
    {
      "title": "Narrow vase",
      "note": "The shoulder narrows to create a neck.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#432a2b\" stroke=\"none\" stroke-width=\"1\"/><ellipse cx=\"357\" cy=\"351\" rx=\"232\" ry=\"52\" fill=\"#6f443f\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M298 99Q282 121 309 143Q303 178 263 224Q215 305 306 324H415Q503 310 451 223Q413 174 412 143Q438 119 419 99Z\" fill=\"#ca876c\" stroke=\"#f3c5a0\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><ellipse cx=\"359\" cy=\"100\" rx=\"61\" ry=\"16\" fill=\"#744438\" stroke=\"#f2bb91\" stroke-width=\"3\"/><path d=\"M360 55L360 375\" fill=\"none\" stroke=\"#ffdfb7\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 6\"/><text x=\"32\" y=\"401\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"start\">CLOSED FORM</text></g>"
    },
    {
      "title": "Fired vase",
      "note": "The plate exaggerates the dimensional change for comparison.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#432a2b\" stroke=\"none\" stroke-width=\"1\"/><ellipse cx=\"357\" cy=\"351\" rx=\"232\" ry=\"52\" fill=\"#6f443f\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M315 115Q301 134 324 153Q316 185 281 227Q240 296 316 313H405Q480 299 436 226Q401 183 400 153Q422 134 406 115Z\" fill=\"#b66850\" stroke=\"#f3c5a0\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><ellipse cx=\"360\" cy=\"115\" rx=\"46\" ry=\"16\" fill=\"#744438\" stroke=\"#f2bb91\" stroke-width=\"3\"/><path d=\"M360 55L360 375\" fill=\"none\" stroke=\"#ffdfb7\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 6\"/><text x=\"32\" y=\"401\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"start\">FIRED FORM</text></g>"
    }
  ],
  "sources": [],
  "method": "An illustrative calculation. Test the actual clay and schedule rather than assuming a fixed shrinkage rate.",
  "audio": null,
  "table": null,
  "lab": {
    "kind": "shrink",
    "dials": [
      {
        "label": "Original width",
        "min": 5,
        "max": 40,
        "step": 1,
        "start": 20,
        "unit": " cm"
      },
      {
        "label": "Total shrinkage",
        "min": 0,
        "max": 20,
        "step": 1,
        "start": 12,
        "unit": "%"
      }
    ]
  },
  "category": "Craft & Materials",
  "volume": "09",
  "issue": "01"
};
```

## File: `tests/behavior.json`
SHA-256: `9e4a9b59a3fef4c641a977723045fe6d513eef21a4239c49b40eb50cbf969a38`

```json
{
  "frames": [
    "Prepare and center",
    "Open the center",
    "Pull and shape",
    "Fire the dried piece"
  ],
  "options": [
    "Open bowl",
    "Narrow vase",
    "Fired vase"
  ]
}
```

## File: `index.html`
SHA-256: `3bf13094fdc0a9b94c6f93e22509033127d70c4f4d0ac67d1ad46fac5688657c`

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#fae9d7" />
  <meta name="description" content="A clay vessel changes before, during, and after its time on the wheel." />
  <title>Centered — Scroll / Studies</title>
</head>
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>
</html>
```

## File: `package.json`
SHA-256: `7782c59b44f42e6a71901d222cb5ae3a62e860385f7b09744d72e989951e96f4`

```json
{
  "name": "scroll-studies-centered",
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
SHA-256: `75f8a0fca1028019bb004310292039b45eaa7996cf7154f92b81d72bd2b4350c`

```json
{
  "name": "scroll-studies-centered",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "scroll-studies-centered",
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
SHA-256: `40181e42a83ae5eb2b10fa75699e7d98a08cab894eb8f4d3576017209548d48f`

```base64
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
vgFWID+bkb3qrTW29HGwXUF+0Zuvrfzk488femTWzcMGi2vuYPyhV19602SqhYL0BAAAEABJREFU
EVdh5/Y90nnvv7zxQjtO1nAdHdj//T//8Z/cnDzRfn5KSV04/4+3DB/y0KOzewcFiGtLiqLeXPZ2
q8s8twt51Z6U6/31L/+Xduq0uDrS81288KW5jz049W4WqAaAayEitDHgqGCG0ba4MMloQM/uAgDa
qCusovLTydSqqlZOwwYG9RJd3b5d++c/+kz7phsXZJw++6fnXn17+RopThLX0Ndf7lr6/OtXmW5Y
nEpJW/TkC2Uyn+VLqn/pVVj6/F/bt31+wXcHDj/+yDPSe0lcQ5WVlYueevEapBvyqr26urr/rv9s
waPPXH26YVFbU/P3t//56svLTZ2yTzIAdCXubqpAf/Optfq6+sryCgGbGQ2VlkJYcE97+66z4COA
a6Mr9OBItGF8SkBgFw84pIbQuvfWW9/G3cNt9Nhbbx5+k0bj4eru1r27Rl+uL5cuZfpzOXkHDxz+
7sAh6US6lT1s+/xrU41p4aL54pr436fb/vH2v0T7OZ2W8forf3vl9SVCtl554a+trrzTOyjg1jEj
Ygb1d3VTu7m5emjcS3VlDS90eepPp+O//e54YpKVu9fV1r669K3Kyqrbp4wTHc9gqHjumZfbNOPG
FZNR7UlZzKtLV+zfc1C0t327D2Rl5v7pz4tvhE5tAHC9jL453FIw6EqlX+oCNjNWVdeYahwUDo5K
RUigz6kzbZgnCwC6QsBx7OiPrW4T0NtfdF2r3nr3i/99ZWWDHl7d5//u0VtGDLnkerWrWrr09BN9
w0NHNUzCunP7nnX/3HBhksLL7fhyt9R4++OLT4sO9v3BI+2bblgcOZS4a8feseNHCbmR0qgXn1tm
ferT/gMi5j/5SFCf3pdcL2Vb0kUqRET1m3r3pLLS8s//99XGDZ9esgBHU2+98Q/phZ424w7RwV5+
/vVrkG7Irvb++Y//2JhuuLg4D71lcHhEaE//nr49fXoH9ZIiSymR0ZfpM89mf7Xtmx9PnLzkLmfS
M557+k/vfbBSAAA6xrDBjQFHeYFWdEoOSkV9vag1dcY+fRW6Mjcv86LsEaF+BBwA2kT2AYfJaEq6
7Ov75a79nALXRnVV9asvL5eyACvbjLt99GO//bXUChI2GDdx9Mgxwzd+tHn9uo0tbSO1u56veGXp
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
r049czlnPbg3z2bMOGhtxdMq5buWP70yVek1ZPw4Y/XB3I0pBdO8AYeXFDt6dG9ReiBlw5I8m0G7
mr3Ye7LGkbE5rXTs5PM8V8nWbQWzBsS2nCSbBk6bOT06a8eXGVbD4Nsm9x+YZGrxHm7buzGrOjHp
7NU49q989aW1hZ7Lb5Mo+nZ33vRLBhwVW1c+tzRFPSBSeK9w4Sgpd4j4SyyiVB88UCQkg7Bmf1ts
HzxIOybyoAlTRq5Zlrrms/0THhlYvml1eq1hxOw7L7Yq2Zw06T5R6ij6tvlwJYaGx/c3eHayeteq
xW+mW7WXsbbgyzcXWyJfmTPAePHNEtbitEKHFCw5D6uv8pToMNEq6lk02vOySlLcALP27HJ40tT7
lIMHNm7PdYQOuz1paGJ/c4tDL/UbMTbOmbsrI/XDlVJ8f2/04H2k9+hxwz35hRQxOKrF5kpmk2yt
yk1Z91K585Vls4deak+0RaJGTEzyfNTKoUO8L6JyeN3iNz9XMy/1qFRkfPTiyn5vPzM2ouWOnPvn
4OXMy8gtj6nOqBL6RMABAECXFNxv8sxHzvklzRg5dsbPh0XbUlPKDElTHpkzoPn7jFK6Y01Kpeg1
/ZUXHtF+4VHs1c5WfKE6L0fx1rQC9XfIhQseifh28cPL9mzMqJjg+f1Hjpyy6PUp1bte/MWyPQIA
royIpJnJZ67WzpBiJj6YPFH+9g8Pv7yzutSq5qwWpWLXpv0Oacjc1xdNlna8+OSSlO2b8yY9FN+8
sNnsLEjLMuTVms2SVbnE0yrlWfkOEXZv8sJkz6W14lDO2obQobNmPxKv7H7xqZe2HT5Q7hhlMVzw
PbmZM3frt8UTbjzPk1VkbM62zj5rkmHQ5LsHJYYW78rYHz1i5pyp5/zqbs1I2Vt9Y++Wk8q/Xbe1
UISPe27ZHE8xAUe1XRKX2MnD6oeFVYq5b9kLnoIbrVhEfersjGK5/8TJ8o6NWbnVyiCjZ8sibrxv
ckzqh9tXb00am7GpRPS6c1bSxUsKWBInPZQo7GmOHxyuyr0b06wiZvabL8yMOPjGoy9/tXVb7qwB
wy/+MWav2pttMydNGVK0ITet1D4hrFWfelLk2FkPnFPcQ9uw+MGfZG/PLYqZOGf2OcV8zIl3P5Ic
U7Hm+blvFlZW1yridPphGjrj5+crsRI8ct5rv0m0rXv6t6ty0nbkzRyaeMliNeqzTJ2dPLjlLtjz
UjbnOM3jn1g+P8m6/uW5b2ZsSCsdOS2y+dnP8+fQ/OxmcXhPRpa12mCWbHr8NYI2OAAA6JJq8zeu
XrF81Yrl763eevgS31Gq1d+vnCLqxlvivYGIbLRc+uvUBThKimxCCuttz0rNE+ERwll+sOJSFwYA
0GHK01Zrb32rVqzctKf8nHcfNb0trbQLKXpAuKfySHFelVOEDowzybIpNjFSvVQuKLedmjk4PD60
YteGHUWmWPUn8UsVaZMjBkQZROXaRc+9+MmObKsiG86zRHXZAe0d0mCWL50LhCUMNhel7MhznPuA
IWbYIOf+jVnW1r61SlJU4kBxaHNaZYv6FcJelJFrVS+MRw9srgRhsBgvsZNKdeGePCGiR4/1VrFp
xSJqvpGfVqhYBowckxiulKqZwundGDRt+kiz88Cbr65IqZVGTJ0e397PHbutoKhWhMfERhiEJXJo
dLCoLiyuvsTRUQOp/eVS7JikUXEGLYJp5aW8s3THB+97zq5P1IxJtJLiqMizOYV6Ip1VrGb/mve8
H9OfpFWes7myMXLYGPWEtBUX2VrzOlszPlvlOe3/uiat2LOAo6iwQkjh8X2NshweH2MWzpLsc57l
nD8HDylsYLRz/5pNBbJ6PIUeUYIDAICuqTJ987p0bUQqihw7oe9FfptSlFpF/dZjDDUqB1f84rfr
ioUIn/jK248MbUcpDsVpt9eqVwIlW1d/VN1/mDrF7nAQcAD40TgO7fzU2whRqEgaPfx0EwbOjCX3
z1L/lQZN/E3yOE9hAadDvQyWTEZP3CDL6j/qFOepdyzZHD9ASdlQEDVuSkTW3qJLPK0cMX7eIsfy
5atTt72/eNv7YeMfWzivZRWVsnWP/XKdZ0xKGD/y0i0+CDlu9HBlderW0pHnPhI6bEJk8Zrt+xNb
nQgYB9+WWPn+1pTi6DPTFLv23mwwGkTeZ3MffSfXKQzjn1i5cMzFmhmxO9SIRDIa2vDhYC/TQg2L
5KgWBrm2IK2wenJY81M0F+IoVDOmO2eMaH9DD4qjWo0njAbZU9tDVjMXp6PSrm7pRdaoVKihhtPQ
W6m0y8FqEH+gXBkU15otsB34csMBz1isMXFsvPnSTXes/e19a9V/Q0c+NveBs14yZ0nK5hLPmNk+
uLmCSQuy0aCel87WfYA6i9M/L/auyzZwQlKURbF7XiyDUfLUWzGpL1mF3aamZc2v3Xn+HLzPaugd
b9jzYZZx9Pjw8iyhQwQcAAB0ScHnb+ztfGQ5WPteaK+yi6SRM6YUf7Bhr2g39culJBRp4JzXH7cc
/uujm9Uvne0uDQIAbdbvgeVvna+KijANGR1TkZZRWVR1qvKIZNAuhhW7ol22K4r6j+S9IPReVEoR
iWPHF5ojknrbD4pWsCROXfj2pOq8jI+WLF+3bdX7YwYvnHC6ZQcpdvy4oRaD+mv5xAlJrbqYlyNv
mRC5ec32XOEUlnOeaNzQ9Uu/2hXZ2vRYNsROSDK/mLZD1J6ZZtTKmDjtDmEZoOYL9jXpjkuvR4uC
1EXUPCFctIpS9O3+CuGsWLf4Jc/9vKwSe5Kl+SLb0G/ypIFrVuZGT7ozsVWfVhfaKqPRUydIOxza
yymk0LBLlJFxFKQddoranUuX7dTuSnvybDPjWtEMR2tbJG2xRL8RQ+WsvTlVxeXOsxdr2c73eSjN
cZLUmidr0YCrl3pMtHzEYdcSEkXRKpt4E5NTfvjn0Ly94YlJY7MleUyMYb3QI6qoAABwzTNGaiVR
i7NSyw1Dp02fGGc653F7+eGc7MOtKsErG8ItJuEszS13KNWlJeXays3tbc8DADqMFDMxee6i5ETJ
kbF6zSHP+5nBHKG+3dkKihyKcJRkV6lTwiPOXHDKxgEzF76waM5gc2suMe2VFdpKZUtc0n2zbjSI
2orylsXXQrUGF5J//tC0pKjWviUGRyWNG2jPOqAGBOc8YoyZmGQqSD906Uji9BJxo8dGVB3ItInT
BVQiBvSWhDUjrUAMmDhr0kDLpVciWyKj1A+LorS9Rd61KMqlKoJUZB+qEKG3zH36paW/S769lyjP
allvSI3X1ZRFkqV2l97wrMUUa5FEdWlBtaIm9blFtcIYFm656Cq1uja10qDp81954aXnHhhicJak
HawWV4Q58e75i+beGSVKNn6SWt7qAo1K1f60UvW06Rfdzt8IDJZQs5osZZfahWLNK7SqWxLdos3d
8/w5NDNGT/rNsgWPt7JRks6HEhwAAFwz7KU7Nm7b7+kRwJ62YYU4OHLaJK38tjFy4owRX72S/tHT
z+Ymmq1ptrN/LbTuXfny4m3KsOdeXzThkj9wqb8TDjZ/uf3zFxcVW0oPOETshMTm3yqVyj0bN+3N
K8x3CGdRyuqVlVHx4++cEEn6AeDHYoiacPfEDzI+3/jZ3hmDx0bI/SZPGrJ+5d4lixZslQvSbVLC
g3e2tyUIe94nCxaky4mJQyNE/q4UhwhWs5JL9fB5gffkU+SIxImJwXtTas9dUDbHTkjqvXZdyZlJ
jpyNm3ZmZBVob7Dpq1faBo6ZMqVlsQg5cuTkAe/lZJ3OSuToEdMnfHbgy80vPlo2NNqRWyHkeHEJ
xv53zkjcsTRj1RNP7h8zQOQVGmY9/eyZzwVP20/Zzb133TZtTD+jLTftsNM8eNSYpOEWYVdS3v8y
JTe7SomL7MiOR+XI4dOSzJkpqxa8vN9SurdC9L530tCL5jX28gx1f6OmjR6Z1FdWTMVrVq/Mziqw
j7G06wOpOmPTul1aTzHCUbh55aqKxHF3Tj67Wqhl8PQZgzcvzVi3vnDkme5dPG1w7GruRWXitNPl
empz17+z4J1v9+Y7pUGTbotr5wlpjJ80ZdD2VduWP2fvq2RkOQ3qy33OYT/nz0F0DZTgAADgmqEc
3vzOus9TytRRZ37K5x9uSC33fteVoyY/s/zNx+6MFwUpWSXGwXfOmTqwvcGDJemBeb8a0Vs5dKBI
jr39sXnT+p7pq+WDdes+zahUx61ZX61dt3rr4db//AgAHUC7RB8sOdJXrz+oFdqPnrRw2RPTE0VB
tiP2rseWLprar71X3sbo8TMn9xfZKevWppTIidOfeWHeJRPhC74nnyKbh0y+8byVN4xxoycOalHh
QLHlrl+97ssMrd1Lh/YGuy7tnMYp5fCkcUPPulg2j5r/h+XPTR9qPLw3vVD0G/fAjBsvVYxD7jdt
7tKXHrwtTuR+uX1vudSywIvwtv20doM2fLC9xH6qoETE4N6eDxRPmRFnQdrhVjfO2VrhEx5b+tL0
kcbS3OrQ2x574ZWz+xP5AaUi42CJMPX2Nvkpm/rFmURF1v6i9n0iKRVpn320dnuutnTV3i83vLfx
0A/af5WjxkwfGy4KNn6yt/z0RK0NDu/h+uiDlJZlJCvTU/bmi96jp89fOKndJ6Qw9p356gvJd/W1
Zx8WiVPmv5U8MeIH6zr7z6Fr8FEqcgQAAAAAAICeUYIDAAAAAADoHgEHAAAAAADQPQIOAAAAAACg
ewQcAAAAAABA9wg4AAAAAACA7hFwAAAAAAAA3SPgAAAAAAAAukfAAQAAAAAAdI+AAwAAAAAA6B4B
BwAAAAAA0D0CDgAAAAAAoHsEHAAAAAAAQPcIOAAAAAAAgO4RcAAAAAAAAN0j4AAAAAAAALpHwAEA
AAAAAHSPgAMAAAAAAOgeAQcAAAAAANA9Ag4AAAAAAKB7BBwAAAAAAED3CDgAAAAAAIDuEXAAAAAA
AADdI+AAAAAAAAC6R8ABAAAAAAB0j4ADAAAAAJR9sWYAAA23SURBVADoHgEHAAAAAADQPQIOAAAA
AACgewQcAAAAAABA9wg4AAAAAACA7hFwAAAAAAAA3SPgAAAAAAAAukfAAQAAAAAAdI+AAwAAAAAA
6B4BBwAAAAAA0D0CDgAAAAAAoHsEHAAAAAAAQPcIOAAAAAAAgO4RcAAAAAAAAN0j4AAAAAAAALpH
wAEAAAAAAHSPgAMAAAAAAOgeAQcAAAAAANA9Ag4AAAAAAKB7BBwAAAAAAED3CDgAAAAAAIDuEXAA
AAAAAADdI+AAAAAAAAC6R8ABAAAAAAB0j4ADAAAAAADoHgEHAAAAAADQPQIOAAAAAACgewQcAAAA
AABA9wg4AAAAAACA7hFwAAAAAAAA3SPgAAAAAAAAukfAAQAAAAAAdI+AAwAAAAAA6B4BBwAAAAAA
0D0CDgAAAAAAoHsEHAAAAAAAQPcIOAAAAAAAgO4RcAAAAAAAAN0j4AAAAAAAALpHwAEAAAAAAHSP
gAMAAAAAAOgeAQcAAAAAANA9Ag4AAAAAAKB7BBwAAAAAAED3CDgAAAAAAIDuEXAAAAAAAADdI+AA
AAAAAAC6R8ABAAAAAAB0j4ADAAAAAADoHgEHAAAAAADQPQIOAAAAAACgewQcAAAAAABA9wg4AAAA
AACA7hFwAAAAAAAA3SPgAAAAAAAAukfAAQAAAAAAdI+AAwAAAAAA6B4BBwAAAAAA0D0CDgAAAAAA
oHsEHAAAAAAAQPcIOAAAAAAAgO4RcAAAAAAAAN0j4AAAAAAAALpHwAEAAAAAAHSPgAMAAAAAAOge
AQcAAAAAANA9Ag4AAAAAAKB7BBwAAAAAAED3CDgAAAAAAIDuEXAAAAAAAADdI+AAAAAAAAC6R8AB
AAAAAAB0j4ADAAAAAADoHgEHAAAAAADQPQIOAAAAAACgewQcAAAAAABA9wg4AAAAAACA7hFwAAAA
AAAA3SPgAAAAAAAAukfAAQAAAAAAdI+AAwAAAAAA6B4BBwAAAAAA0D0CDgAAAAAAoHsEHAAAAAAA
QPcIOAAAAAAAgO4RcAAAAAAAAN0j4AAAAAAAALpHwAEAAAAAAHSPgAMAAAAAAOgeAQcAAAAAANA9
Ag4AAAAAAKB7BBwAAAAAAED3CDgAAAAAAIDuEXAAAAAAAADdI+AAAAAAAAC6R8ABAAAAAAB0j4AD
AAAAAADoHgEHAAAAAADQPQIOAAAAAACgewQcAAAAAABA9wg4AAAAAACA7hFwAAAAAAAA3SPgAAAA
AAAAukfAAQAAAAAAdI+AAwAAAAAA6B4BBwAAAAAA0D0CDgAAAAAAoHsEHAAAAAAAQPcIOAAAAAAA
gO4RcAAAAAAAAN0j4AAAAAAAALpHwAEAAAAAAHSPgAMAAAAAAOgeAQcAAAAAANA9Ag4AAAAAAKB7
BBwAAAAAAED3CDgAAAAAAIDuEXAAAAAAAADdI+AAAAAAAAC6R8ABAAAAAAB0j4ADAAAAAADoHgEH
AAAAAADQPQIOAAAAAACgewQcAAAAAABA9wg4AAAAAACA7hFwAAAAAAAA3SPgAAAAAAAAukfAAQAA
AAAAdI+AAwAAAAAA6B4BBwAAAAAA0D1/oSt70zMEAAAAAAC48oaNSBT64aNU5AgAAAAAAAA9o4oK
AAAAAADQPQIOAAAAAACgewQcAAAAAABA9wg4AAAAAACA7hFwAAAAAAAA3SPgAAAAAAAAukfAAQAA
AAAAdI+AAwAAAAAA6B4BBwAAAAAA0D0CDgAAAAAAoHsEHAAAAAAAQPcIOAAAAAAAgO4RcAAAAAAA
AN0j4AAAAAAAALpHwAEAAAAAAHSPgAMAAAAAAOgeAQcAAAAAANA9Ag4AAAAAAKB7BBwAAAAAAED3
CDgAAAAAAIDuEXAAAAAAAADdI+AAAAAAAAC6R8ABAAAAAAB0j4ADAAAAAADonr/QGUfVV29v+keq
zdm95y0P3/HzEd1k73Tbkb+/vWvnHtsJ4Tfo//vp0xPNchtW2pD59poVhQOfWTisz4UXU6oyX523
K8fZclrPny6+d1qMvy3986feONzz/pkv/Kv52OZ1v/2LddC///SZsd2Eo/R/n1u3sezMAt1H3vH7
X8eaxMUopYf+8W7azkx1H02DEgdOnpGQEKq+To49f/xgaapyZr7Qwb9bPC7e4Dkqhd/99U+p3xxR
gntF3/Pvk+7oH+A5JoeWPLNpf+jNL6j7JaxfLf7HqsLIR16545ZQ/6odnzz1pzLnD3ZEKUx9fv6+
ou5xc1+5fXhw+f/OX7szdMLvnx0U6p3LUf7Vuzs+3n3shFNIcTc9/exI7dnbtY8AAAAAAHQonQUc
DYf+b9OqVFv3uF49y8q2/GlLdMxdt2kX/0Jx2I5U+Yf2CT5xpEG0VVXBlkwlbkb/6y4aisjB4bfM
GNrHVpP91eEip2nYbdGhoeY4UyuOoGQaNjY6VNJGe8abgy8+s6P04//atPFIcPTwuF7Clpeeu/+2
GzwBh5df9MiB8SY/ba29mtfpWWTHN2VCkvxqy4re+69dvV66NaEVAUP3+LiRfTybYzIParkjJ4p2
ZjuGDj9n9pOpb3+xKrVW3YaevYJFrfWEOmpo1z4CAAAAANDB9BVwOI59s8cmQgcnPzsmNPOL3/5X
6TcZNbd4CmvIkQnPvJJg2/3pU/9VKtrGdSQ9K0+KfiSh2yUKfRgibvnXCKGU/2/m4SJHxK33/yTB
IFrF1IaZlVprnhpVJNw870lPuQmlwSECWjwekvCvY34Wc9bLZjv0XWqZ6Hnb1Bcejqj6YM1/ri/Y
kj0iYVS3Sz2VX6+RST89f1EXJWd30YkE81mTCrPWp9ZKfW56eqG34IbDIYn27SMAAAAAAB1NXwFH
rbXMJqSYkNrsw0eEqbsoqso76WxbbZQfcFTs3GENHTt20GXXqTiWvu89W4DjiNV5zgO28i0ffr1f
jQOkboMmDh4eerGDLgeb+4SKnMwdi/5QcdcdCSMTzWeHBjWZ/7fLafITkv91iUNviTfIwnWizFYr
5EHxZpMahcT37L4+r6yw1jGq26XSBndZato/yrTCFt1j+t86NqJ5fsnvuvietYdyM6uSWszsOnak
/KgQ142Ki/POZzAY2ruPAAAAAAB0NF1dhypKQ22tkIQtdc3+Y/17qVfTJxyKU1wWW3bmHlvEvaMu
LyXxqM3L25LnHT17ZU7b3q9snrFgR3zcJS7+DZH3/GaC+Ms3GzOzVmVm/SNuaPKTIxPO1B9xF6Vm
FXnGrhN9R2oBh9tR1eAU/sGSp96K7K8eltoTta05LCey8zZmayNSXLfhIyMMp7baED8wrir1693W
Pi13wqEI4WcIvsDGt2kfAQAAAADoYPq6DpUDJEk4pfCfvXJr98LU578SkuHycgmlKvWLCmnEhKEd
cUEe3aKR0bMeCB349OJbW199wxA56P8tHPTTqtItH2x5L3X//37eP27WqeIVwnTX4p+eXUXFz2AK
kMTJWqdbveNUXGq0IUl+3uoj0nlWf6Y5jwu1xioF97xleLelew5JDnXjT02U1BndjlqXOK827iMA
AAAAAB1KV93EysEhPU3CWXasyuE6UXbsmBDdewVfTnuWjiNZW0qDb7ktshN1+aGcLLNpIYIcGnnr
v/aPFuJEWc1Fi2P4dw8NkdSo5lCNQ7iqjmj9yIT26aZFG1KwySCcJ2w2dXln7VGbWxiCu7fqeAX0
GRXXq6os54Rwnn6WSHNPIY6mFx31duSiuBQBAAAAAEAnoa8SHIaeI+ODv96RtfwP1u5lZbWiZ0JC
cwEEpapgy+aiI0eO1XqblqjqGTf2hpGRARdd3cn9nx+ujRkxvNcVPgqn26fQehi54dYRF6sOo5wo
+uuC1KrI6IQ+/rbsgiIhrusV0qIgxqk2ODy9qNw6tk+oLEwJg0f2Orzli02vloXYMo+J4OhbEkO0
pzCYhvYP3rgjd+lzJ+OkYzllovvI6D5nClmcaYNDmMw3j72hf4uYR+oVe3P/9Lxs9+kphrjBkxMO
rcr85vn5ZcP6i7JCv2lP3jkytD37CAAAAABAR9NZUwmGhPsn/NSx69M9ZUe797z53yfcdaqyhrP0
8Mb1ucc8456mJYqGxvS/eMChlB7eku039N/79rrS1+Jn2qcQ3W2RIy968S93j5x8Z/SnO4q2ZCvB
oeE3/2LEz26LaFHz40wbHCLUPXSUFnAIQ5+fL5x63d+++Ti1olb4xf3rzTc317gxDJox9i7Hro17
ynLU3CFh6P+b0bdlWZXTbXCoD3ZPGNi/ZU+xckjC2PCPs8vOFB6RQ2/7jxmmHfs2fnXomx1uKe6m
swqDtGUfAQAAAADoaD5KRY64JjUc+mDN0szYuQtH9u8yLUc4Sv/+h08/rYpOXtSibAUAAAAAAF3f
tRtwOLI355ZFDrwtvks1jKnYyvNsIXExBgpQAAAAAACuJdduwAEAAAAAALoMXfWiAgAAAAAAcD4E
HAAAAAAAQPcIOAAAAAAAgO4RcAAAAAAAAN0j4AAAAAAAALpHwAEAAAAAAHSPgAMAAAAAAOgeAQcA
AAAAANA9Ag4AAAAAAKB7BBwAAAAAAED3CDgAAAAAAIDuEXAAAAAAAADdI+AAAAAAAAC6R8ABAAAA
AAB0j4ADAAAAAADoHgEHAAAAAADQPQIOAAAAAACgewQcAAAAAABA9wg4AAAAAACA7hFwAAAAAAAA
3SPgAAAAAAAAuvf/AwAA///0d/pyAAAABklEQVQDAOICUMd2Kzz0AAAAAElFTkSuQmCC
```

## File: `reference/1440x900-scene.png`
SHA-256: `029f2ba81072746de7be1c2d12fa5c3d7f59b969bc00b45b4e51214a035b5ce7`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdCUCUdeL/8S/HDMcM
1wByKKACKl7kQZKmeRVlWqmb2maHq7WbHVqtboe/Wvt3u5XubrpbWm3Wpu6W7moWRmq6GmZqqIgK
qIDCcA0MzHDMcPyfYWBAQARPnuH9asLv853nmWeOB53n83wP5wn9BwgAAAAAAAA5cxQAAAAAAAAy
R8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFw
AAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAA
AAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAA
AJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABk
j4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPg
AAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAA
AAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAA
ACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADI
HgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfA
AQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAA
AAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAA
AED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQ
PQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+A
AwAAAQAAALkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwA
AAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAA
AACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAA
ZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj
4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgA
AAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAA
AAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAA
yB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJH
wAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAA
AAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAA
AABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAA
kD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSP
gAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AA
AAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAA
AACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAA
IHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMge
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
vArzi4qLSrOysk8cO/2/XT/nnMsTlyciMixu8piBgyO9vDw9PdWOTg55uYV5ebrss7lJh47v+O5H
AQCAnfJQuQZ387GWy0oY5PKaMjcMw+HjpRYA0IURcLTCx8ezZaV0Ni79/OaHjxVtzuu+cvlnX22I
v9C9E+JGPv/yY21sfjZL+/DMRcIuDBjcJ27SzQMH9wnt2b3VFTQuSo2vt3Tv0JiBDwhRrNMnxO/9
z1cJ7Qka/vnVe90C/dpYIf1k5m8fftG2+ODcqXfeNU6KWpquIy1Kt/A+oWMnxP7mt7/a9s3/Vq9a
X3pJfYall/DI/BmRfXs1q+8RGiTdhg4fMPme8c/84Tf7fvzlw/fX52oLBAAA9qV/ZGNnXjkOwCFr
Vab6FhwKZydXF0VFQ48VAOhqCDiac3V38fXzaVlfrCsVaJ/b7xwz9d44KTjo0FbeGq9f3XeHdFv7
0aZ/rP5SXCFqD9Wrbz8zMLpP26splIo77x7Xp1/PPyx4u6Qj1508PFVPPvPQ+Ntuuuiabu6uUpIS
fUPUK//3lyO/nBAAANgRW/8USZkMB+CQVBiMJmOZkKHqJh2CAvy8Ms5xKQVAF0XA0VxEZFir9adP
ZQq0z/RZt/cKD2lZf+xoalZGzrmzudnn8jQar8Agv4Agv169Q4J7BDRd7YHf3HPDsKgXf/9OmbFc
XB5ff583/vRs7wt8pi1F9u31yltPL3zs/7VzfXeV22t/erb/wMhW7zUaygoLiqqrqrsF+Ko8VNZK
H1+v91YuefWl93cmJAoAAOxFv/Bga6G2uqZCnnPEnvxhv5An2xgckp49uhFwAOiyCDiaCwkNbllZ
W1u7Z/chqbDxX/FOTo0jsw6/cXBYr+6i3TLPZH+5/hvbokrtfvudtwh7V1FWuXXzjv9+9f3ZLG2r
K0y6a9yvH5oSGORvqxkU3fcP//fbl59bfqHH/GbLD2qPxmG0vLw8Jt5+c8vVXvzjfFu6Yao0pZ44
k5dbaDCU9QgJlOKVoO4BLTcZGN1n1gOT163dItrhlTcXtkw3KsordiQk/uffCWmpGbbKgEC/m0YP
uXPK2F4RloYtTy+ek3bijAAAwC44Ojr26RlkLZeX0j/lWjOVV9rKYT38xD4BAF0TAUdzt90xqmVl
elpmsU4vFT7467qm9Uv+n0+HAg7pBDu1yWltz949ukLA8darf9+9s61LIlv/u0O6Lfl/j4+dEGur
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
3f+n3x+P8tdt/8J1y6L51r/55l+6qjsqvvT4Yy/Mzbip7tv5t0+/EUUD13z2xpXZs79X9eizjzy0
47Xki7p+2/Xr3/mo4qMv7S0u23Ld3Jdl2eWf2rayuHv3/kK0kKRSqbjemCpXjkzPvDE2vefw2MjR
8f3jhdHiTBJBag2/WQXOW621jWucfBtJvpn87Oj4T46MvT46dWh6ZmK2Uq7V1Q3oQAIHABdNdv0n
P3/d8ije+72dr3yIxStOuaNlm67ekPz/2J5dx96+o+qhvXveSP6/cvM1g60E0N2fH8glMeLIWPXD
jLB4P0deem7PaBStPRkO5lF+5daNq1ojL17Ze+TtkSbFgy+/cjSKcuuv3TScO9d7Vo+MHGgNXlm2
ctU7t6kWd/9oz9jQ1l++PPlA+y+7fuua0p5n9hY/5MyaMJzRO356ZPz1sclDU8XxmfJMXG2YHA+8
S7M15aQ2OVs+Oj3z1thUEkmTVPr62HTybST5ZlJpzUBRNKDTmaICwMWS679y2+XJ6+63du99qxhd
iNzadau6o6hwdM+hU0JJfGzPmxPRpqHhy1blo4MTlVKxkLyIX7n1xsuHdu+emO/X89WxA3sOx59a
PnTlxsHsC6V5bCjZgZWrW+MvSvt2Hzvlbkv7dx8o3rIqv3ZdEjjOufDH3OWF0qn9Ii7sfXGkdM+2
669a9np045bVhb2PjkxsjRaXUqWWHCfONJvd2a6erkxPNtPdlU3e5royEbDIxPV6UjQq1Xq5VitX
6/G7ppwkqTQCgiJwAHCx5IYu3ZBvLaU5cqG1IZ9f2Vo4tDJ5+hqg1XbRiPLLBvO5aKJ44JknX7ll
07artj/w/137/Sce+/tnnt27b2weQ0TpyFiSV5KeMtTqKdH8yQ0ND7Tuv3j6LJK4UJq7diiJO2cv
RNn1W9YlX5nxkV37TnvfiT3P7i1+cssNWy6Prl0Xjzy+53B1sQWO06RSlVo9OabKyZnZqD2iNUke
3V2Z9tHVnSSPTNprG1hIavVGJQkZtSRq1CvVpGjU3jV1zT95CJ7AAcDF0t2fb82biOP4guanJHID
7WUokns6fReSUjsB5LrnpmdU9z358MPbVv3ujevymz69/avJEcWHXnrqrx75m53vTiz5Tz3wN//4
wOmXHfq7r/z6Qz8+12odcXXu0XPd/bncyaETH9zam/7472867ZLKK9/59a8/NlJNXmq3Pr3Kuz69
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
```

## File: `reference/390x844-demo.png`
SHA-256: `56dd31cf62b3e8d5c03c16e9e6d85364dae47d2cbd015c7a9ff25f248be10d86`

```base64
iVBORw0KGgoAAAANSUhEUgAAAYYAAANMCAIAAADXDp1JAAAQAElEQVR4nOydCVyTR/rHR+V9hSRo
EptAg0CUQwwKcQVaDkVYoVRaxPXYemwrPXDr0aptlR7ardoW7S7aVbsrtovtKu2i/kVaqFUXREV2
Adeggsglh6SQaBIkCfi+qP9Jwn0JCvoiz/eT2vAeM/POO+/vfeaZyTxmVM0VBAAAwAyGIwAAAMYA
kgQAAIMASQIAgEGAJAEAwCBAkgAAYBAgSQAAMAiQJAAAGARIEgAADAIkCQAABgGSBAAAgwBJAgCA
QYAkAQDAIECSAABgECBJAAAwCJAkAAAYhFlddRkCAABgBmAlAQDAIECSAABgECBJAAAwCJAkAAAY
BEgSAAAMAiQJAAAGAZIEAACDAEkCAIBBgCQBAMAgQJIAAGAQIEkAADAIkCQAABgESBIAAAwCJAkA
AAYBkgQAAIMASQIAgEGAJAEAwCBAkgAAYBAgSQAAMAiQJAAAGARIEgAADAIkCQAABgGSBAAAgwBJ
AgCAQYAkAQDAIECSAABgECBJAAAwCJAkAAAYBEgSAAAMAiQJAAAGAZIEAACDAEkCAIBBgCQBAMAg
QJIAAGAQIEkAADAIM9R37ty6+r/9iVdL1Ego+c1L8yX2FsbNtOrCydzM/OoS5R3Lp22mhXhOn8Ah
ep0orbgaF3vZYs6sP7hadH+QMvmrn1N/bbtpuEN4+BvPcpA6f+9fckoaDZvMeTyb8Q6hLxgKhpPd
+9V/S3gT34r0xH/eyjsd888yNHXG2vl2o7rNhio4mLj3fEPL3+aSaetfHjcKbz+SuPe/DW0PNXeb
tn7RuO6TAgCgT4xY/+YS1DfqSuP/ceGq3tJBPOJ6Yfm1RqupJunRV5/KUBBjrcdZj6grlcsuVpMu
juMte2mGUddPZ53R2oTPtOf2IGMjhg9Hwy3GWFo0qG/qh4vcnKQutpMmWNlYjrjboPxfplzNsvKY
zEfqmrJSeaWFrafYgmCzLdXl/ytQ6kTjJo3R5iTlXKzjzpw7dWKPBRtuNoJgj7j96626u6MmPTNe
Onmso9B8BN4+HG/njLHQyW82mo8Xe0uenjxx7DjjLgAA+oM+W0l3VIVlxVpsmwS84U4dj/05Nb+k
fKa1C7ZsLO3mRY4z6smdqqdT/vpTbcmv9b8VcXqVal31uYv1Qn9nkUXPx1k4PvsbR4MVU3VVSbr4
eYbatVMDM5HDc/Mdza6ejokrq1fW1yNEIAsH34kO53MKThUWIO3p0ruWbpM8RT1ryAj+BEnoeAFd
WCmvF3iHeLpYtNk+AalytZcLq4US91C/0b03AwEA6AV99iXdUclrG5AFz6L2cmk9j0egulpF3R3j
rhHNzydV92t9I7IQ8shepllTWHgVWXu79scTTlN1Sm09Gs635ZiUhBCOC5zKbvz18v6DZWrE8/Sz
gX4WADCVvltJjQ0UQmRD6ZXkUtKFh1AjVdfY9gCq/FTaP8838KZOm27bO0miVZf/o7SQBLhYooek
sfDcpxvOYaEVPeM7d2qLwDUZStjTZCmZ5G3XS6EEAODR02craYSZueGRtnQP+OidZx3MsaiRlq26
dkeV+59/HruBxk/6wwvj+L2zeW6VFuao+d7PCCzQQ8N5apIz2wzdVanvtN1MCO28nXFp2JP8bPgI
AADG0ndJshRYmKF6haKertfKlTQyx504k2vmjirvP3sPljU6eyz/w2/seyswtVf/W0WPd5YK+8FH
bCZynr1w5mzn4Q2FlzMrqTZ7SAtDIUdYmIEnGgCYTN8liT9eLDK7W/JT2t5/nsbj8ZbjxfbGDhce
bv/hYImikS20vJV9Mjvx5/9lV1D3TY6Wl5yrICc923/+HYvRU2aM46Fb2WcrVOjBuKO6mp987HKJ
GiGtMvNY9r/zamkEAMAjoO9TJQmh47w5Dnbm2hLs3nae+NLzTRN8Ght0dYYpO7qS84VnMq6cSc8/
V1F/vye5vuS/19RCZ0/b/vTvWNhOnD5+eEP+lcxeaGJX3FFcvJyaUSk3+MhuXf7vldTzqnoEAMAj
YNjN3J/R44JWF+/f/T/04qwI997NFQAA4AnnQWZv9xuN9AiHGZ4TnEGPAAAw8VitJAAAgPbAz24B
AGAQIEkAADAIkCQAABgESBIAAAwCJAkAAAYBkgQAAIMASQIAgEGAJAEAwCBAkgAAYBAgSQAAMAiQ
JAAAGARIEgAADAIkCQAABgGSBAAAgwBJAgCAQfTfEm46hSynQJZfUlQuVyjravWNOPHRTwmFAkuu
QOgkmSB1dxBzIRLjIKU+7+uYT/6tbrPFTPLHdX/yh3gvvYSuys08eDSzSK5W1hoWUGaN5glEImf3
SZ6TWHkJP50obhT7z1r+0hShYcnnrmr7tbUfzBQOhXhf/SJJ9WXpyXu/+0+RvnkDYS4Q8ZCuTnND
XnQDoStXs0+fiUdotKN0xvPTQj3suRBKjXnoyi6cyKzQ0GZcR88gHyG73U4zttjeyd6CQrRGroTg
CH2DUmV8s/fL00rDd5ZA4mEvIOrK8q+WX1GXX8nLm2KtvKjENZr/8/EUb5elThZDvLYfWpJ0ilPf
7P0q06joTzkEzZ4W5DGhnTWkU2SdTP72hzx8Q2qLZUd3yo6Olr4bvcSLiwAmQWuK/3MwqQS3f5aH
yKejJBHimUs+nYm/qE79JearnAYE9Ba66vThvSY9sp/28YbZrqaa1SmO//WvX19sQCNankGCIEzf
W2r7VsZft3+ZWYeGEg8nSbryA9F7jxYbGqho+uIPXpvShWXJFnrNjnB1z/zqL4ezbxi30PU0vGaB
IQJVl5ddYuw/mLs/P821RenZQt+Fwbl0Hsvzt3NGp/9UjjtuYeFi8Gw8jCRRqlN/32fSI5bb3Pe6
1KNm2GLv5W/Vf7Y5pQjECBhS0OryG6YI9ZY27QM6s8XT39s43fBturM/App44BE3ozmaYzQpCYf5
Cz1s7uceYjt5z5/OQwAwpKBpqimaIMFlPdaAQIOEB5UknfzEz1dNFs9o72m+vTI4LZz8pSIEAADQ
LQ8o27ri7Gy56StP6mPXS1c1WzRphkdJBiVid6FgtCY/JzG9oKxcUWUcZSBG80QioY14UtDzHq6C
tid0PyCtKT916HhiTom8tpFg8UQSafjcQF9xi7VcX3Yu9WCSLK9crScsRY52rh7es/xdbNo4cjXZ
+1fHyPRtkmZ5LN7xzhSWpjw7PftUztUifC5txnpKKBbbec4MDHLnd2EdUrcKc2Xpp2V5ZWpNbZ3e
4DG2FIlENiKRu4+nr3sHz3EXmY72XvrFW5O4qL4qO/NgUrasXKlv7vAKfvvmttcdmlOgFbk5R9Mv
l8lxpeGC4aFlgUAkFDu5zJjZodK6R5n9p3f+ld+mQ63PObBy4YE2R5i7r1r7oU834/26qoyk44nn
SspvNBCjRU5OdtLp3kGeNuzuM6SqLqf8LJOVVxlutB7hO4XLbGMv8vSfNsOpl4HYux0mp8sunzqZ
fe5KRZm8jkbmAnsbkf2EoLBpXjattfEwFd7bVkpVJW7cHl/etszy+Pffj2/5i+Uyd2rN4TMPP6/i
VmF6WkqOvKpMIb+BL9lsNC4PbgMTPYLat+02ZVPJTqYmn75a1jRZx1BLYnuRxEPq6/74R8MfTJLq
y3JLlKavLKGrqJfNCGuSffg7b4V33k6psn7Y/9XPFc2txHz0aFRbqy7HnytXz6VnB/1xySue/B7r
qlFXlb03+l/nbjT9TevV5TlpX+ZknvrDm6tn2bANnq+/NY0MGnbXya/k4c+p09Pei5otbdZUgity
clRoaMPoq7y2KeWy9B/2fZMjb31oG/U35Pn4k5Mn+8PS1bPs2953XVHynzanlbccTJgLnrKg9Gp5
8VX8yT6d9q3jtLffmuV1P72gNOWJf9sXf7H70RY8tPzdvq/+3VQu/GwIiEbdDWV5rRIPLacnpXq+
tnT5zJ6kobmEluKJdrraxtZLxnotsiTaHsDusp3gOr+wN/pAa53X4jrBn/+c8F788R+79C3Wl6Uf
/uLvsubGYyl4yoyqxZVjqJ/sf6clTv/9e6952tz/qehqmJxSZX/3w97WVoRpUJaX4E9uzuVZby1d
6t5TQ+1NhfellVoI7B3sUT0ezJHL1aYCsp4SCVrux2jhU/bmThUPNdJPaQoO/nX/0SumAVD8puRx
6Xp8G/PxJ0eWkuSw6K3F4ZJ2V60rOv3FX5Lym9q2odlwiXpNeUk2/pw+8y0yF3kEvvFaoOvjGxB/
oNCSVNWBjduPmt4Aomkfb5rtev+G3z26quS//u3bi4ZqHT1x2tKF06ROfEN62NbIORP/XZqx+swl
f3jjveaHX6esKlM2IPpW9qF/pRQb5mRKwmYJclLOUSKp+yRPCQ9p5LLMzHNG1zsi7F7ZtER8et8n
PysEEyd5ekxw4jYqc7MTTze1LcFvX9/2ukv7K6CrTn697hvDiDgazRtdq64lBJ7PT/f3mOAsQAp8
806mpuQoja3IzCnsjQ8WtrxFkS73h9XRObXI0v2l3y/1d7BpmQ+hU+XlpMabZm/hweCo2a13Xaco
LMfvN7oq/ejXxtHi0R6zfHWpKVeQaKKLFBeYXV907kzKRTVqeWnryhP/ujfeUGlm9r+du2Khp7ip
BPg1fmb3X1Nymyrtzfdm2fTu5rReMjYMt70zRdj1YS2TAHCdzxZgE00ndHef4OkuYuvV+dmZJy6a
RN/c849r3+v4wr8l+27fFz9XGLJwnLa8jS5Tysvxf/shxfhojfb4/Z9W9UaVmtJsGSZnPWVJYzPh
qQlBs719JtqJybqi/KunTqY2NQMkCFr75hueox60wvvcSpvQFOze8HW6QbVFiz5f1dWYWpsq7Wgl
tVxdF1MlqarsL6P/ZRzF5vm8tuSNmS351heePPzlN0bdJ0Szol5f2qJKygs7Nhw4h4sq8nj9j8G+
pkswnlKVKzv43dFz8kbD8/L5m6E2j23sb8T6N5egvlJX8uORSzXGJ5Kwkr4YYD9qBHpQbmV9E/u3
LK0hqYlhf3rnOTdri6Z6HzFyjK2zzxTLkrNXauhG5cUipWjSs7aGXhjJHiUU8IXWIzUX/puNKxHd
VZaW6CW///zD8GDPcWLbp8VOzs8+40DlZl3FtX+3Vq5U5V1tnPHO2qh5U6VONna2ti6ev5Gyyk5d
VN/F/RTVXSc/NxvztqW6W1f6vxMXDHvR7YbbT3m8/afXXvKxtxljYW5uMcbaxs3nmams6xkXb9Lo
rupqid5JOtV6pOlMuubysbPyER7zN0ZMFpq3qRfSQiiWTBZUncpSYmtCzp84zam52kj2GHw5gtHm
SlnqxVqc6W15URk94dVP31rx4hRDgcX20mlSe+XFc+UN7PGeQb8xk33z9R5jpQl+++qfXne3bm2q
I8wF456dYllw9orSUGkVyF3qNqY3zav1kgmRW5DP090IWX1ZZmZznRfpneZ++qd5oc86O9g+bTd+
3NRnJolqZP+9jt25jUod71nvtg0DP///+uyH4ts4ffuADWGC3wAAEABJREFUDR++6MZt3TeCLZR6
4Pv1v6u1d2/Lr1aOcfMZz+5dm7pd+d//GHPEdjFl6TF3c9Ts37oIhaNG4kZiLR73rJ9UUCPLNhyg
L82/IXpmkh1O+EEqvM+ttImGG9lp/ys3vP0sJ898xoU7ovsqHS7w8J0htujq6oYLfuM9rW2daEr+
GbMv/VdDsp6rVqzyf7rNacSY8RM9RTczsqpv38W6fNvJR2JtbrwFmUnfZuJbbCZZ/PJrv2nb7SBG
Wdv+ZhLb0GzujpbO9HR+iEf6IXkQ9zala2idWMSyeBg51RWdiT9teq8Kglpf9a2QNtL5M00+cfW5
w2cKdd0kZBj1m9TuJcIWzZjpYCqb8mKe3j00XNL2ZhNin2meo41fa8tz5fWoW8zd5wX7dnxpEGL/
WeGOpu6M+tRRWRXVvEMkDQ+btTTMpUvLVyjxdDVk2liUeVVOoR4ylS6cHdwu01GuM73dHe3EYnOq
pdIIh9nPO3TOiLRxneVhGtyUn/q5QIMGBlznL0nbmTMkX/p80wgGXX61qLbNLk1J4qE80/QcaZi3
c2fBY9sHPT+BZfjWmH/0dL4O9b08duFzPTo2IZLvM3eWxJguqs1LPCnvJuHeVfhDttJ+gy47l3zC
1E2x95jdhUOTELpP8zWV6EZOYo7C2NYaNWUqk2nflTMXkQIHT9HjHxN8oBE3mm6pc4I0Ix/cH1Zf
lC5r8pKLXHxEFl0dYyH2mNA0TieXnci/1WVChKNUMrqjanBFgubH1VLiKerYkLgiqb3pBtRVyeu6
1YfRDjPcu/I4soWe3iJTlnSxLLvZ1UQKXEIXBs5wsug6NcKMZTpHXl5Vi7qF5eAj6Zgp2ynww81v
vTeTX36yqdIIe1fnrn1So8TuoqbHMFeWp0QDAeE4SdIpd7bAwcYk9HpVmaZV6BX5mU0TZVn2nk5d
e3C5jg5NmnDjakZxDy+J7srjKRV1URukjcMMSZMNXJ4jK+tSL3qu8H5qpf2GTp5xusLU4ESSSV33
zLHh6Wh6LTUWnStRtmvfDYWZJYrOLZ7k+f7xzY83zPUVPIyZ8bA8kCgSqEWFaKrRMO3iwVQJu1eK
m/zNLJGdsJuuAimwF49GRs9rXdEVtc5zVOcDBWJh55ECgsVnNX0TuXbRksxYXLyxzuCm1XXvXRQ4
iFld7iC4YnsuqjA877QiT14XLm7Tpqn6qvJyPBBWVoSHflQafWPTduzsbJrCXqehaENVdpm0yEE8
GnWNTtFSaVx7oaCbmmcLDG4Cg1Wil+cr630F3UjkQyAQi7oYnSEsDR5cw81q0LX6mevlufKmvwQi
Udf1ibtTfAELGW0rdVmZinK36VOz4nZZHgOWYkc+yjGqirK8TEO7djISeqzwfmul/QWlwQ5s01dz
G0deNxmZce0tcU0ig8VaUKb3tiEtbNztR/9bjctYm/OvD6MV2I3tZdOu68C1sX/sP/R6EEkiSUvD
q970FOvrH3w+Nq2QN7/A8SPUrTLjVs41tXKkqVLokH2ne2DG7fmRY1mwukidIIn7Xz4L90y7eTKI
0UL8OjF6uRs05fWUj0mZ8aDS0R3tRui6gm7s4Vc1BNeS3d3jSKvkzT0xZebhD4u77jjTOlVz1dYr
lNji6HdJ6qbOCTOic4EoXIbmkazyzC83X+1alLBeN1uOGnmdvo9vOu5TZt00IYIr4LGQURPxSGtt
I+rku+2xwvurlfYb9I0qRVPjaZB9/7f3krouFB7Ja/5Wp8EvXS7BdQ8OdyswOelrr6T9+d0048+A
J/n4eHpNFDLkx/APZCWx+DZclGt86+GxdjxkbvNAF4N9Ui3WCUGYdX+zLVreajRWwC6NMsKspyL0
vLdnyG7PJUlzolma9XQDbShXfWHKvk/+WWLqsdtPnxXu7+AkEgpbx90KdkeZxl96giC6rYy2lYb0
anm5Gt2HRr2u8YEN2Z7opla7ehTrlS12omFgXo7uB62vo1CfMMNvmO72EewW4a43WsQdxbSXFf6w
rbSfoKmGliZA31CW3685Ya031j/u3QhD33qT/d2/9p5ufmPqlfmn0/Dna0LgPt17hr/U02nU45Wm
B5IkNk9ib5kiN773lPIqfReW8NCEqpLF/9CsRy+9+afZA/CqbNNe7MPWfLrQhhnvtt5CTJy7Lcp7
kBWaufCCNqx9Q9IXE5htM+PNtZ5hBRk5snOnL+fLmxd1oJW5/07K/XdKh0ktj54H+0HJKGcPhybb
m1bkl/XZE2mCZJu3vlhwR6a74+j61tdU992ogYJq7O51TaHWzheLMCfwXb0ia/pdMcsh1GdATHeS
aK00fQ+VxiwsBM0/76IHahWIRprqvgVRLRVlwe7j65OBrZTA5nnT10bdA9Un28YlePZLf/rLlrg/
v/n6bye08e41FiXF7UhX9NFE7U8e8DduXPdpM5oGGOryMit6N8xMV6X/8GFUzHtRf91x0jhoTghF
gqZ9OqWq+5tdp2zOgGsjfMT6rdfX67u5P4ZZt02FNufaW5B4kFXefBVcYXdO3IelTaVRmrrBIUmk
hVBk2fRdY5gcPxBobnSnF7RGqWpyrhOWotF97Bkwr5UST9k0e8PqNcrGh5EPto1D8Otv7Pjm811R
AU5NaTbk/pxdNuDzGLrlQX92y7afFebaNMyccyajrBetTCc/9XNOUbm8vLxRYG+cScHmuzaNU+Jx
oQpFN7VA4VGSJq+npdNE3qM2KZUlVfoud9CaovLmRih0NT5ydEvrwH6Wrt3OjfqHfCDbVFqtvFzR
fdNRZB/6E34BfH5UNlATk3qPhVjSLNG1yqruNYmqyt6xKea9DXGJRX02vTVlck3XT2dd2RVF01c8
LtbX1ZaZ10pJrp1Tk0HQqCxTdN+gbsm+3/teVMyfvr5gNHvoquzTB45m5nXRHgihe/Dy1yY03SOl
Qvn43nUPHg5A6B0638043YMuOfh9TtV9tBqPQ6WkGCd3jfYOCGqatmNYG8DetF9ecK7r+Yr1ZTlX
m2eFSIMkvf49XX9RW3IqV9XFdp0iO7P592UTpZ6GGTFtBqE0dZquhEwnLyjrYTpSr2hTaeVXs7ub
5ElVnUvKyS+Xy5FQ0Ct7rWVJQ0M3p3WzrvzU0eR932fKHq6RciXenk+ZUi8/d0XdTWOpL/p36rkr
8nIlIer7rAW6OFvW1TAnVVVyKr/JY2LvIRX3WS2Y10rZwtZpwLmXu7NoqKqriSevlpfLdQLTaFp9
VWba0R+OnyrvctoUIbB3aDIHe/D2DzwPEaEEe+/fjFg00aBK+ouHv/jmQvcd0Pqykz98ahqHYk2Y
P3dSy++n2E7TmhdRUp74vgtzETuMD5403Wuez9xpzo/B7daQm5TaydCgscImFpseXd6M2aZJzITA
ya7pptZePZHfScgoxalDOQ8/b9FQab815SNP+S61q5cervAkY/F4PrNce+lLJlkWJu1qGjAyopPL
Dv6QlvJzdtVDehe4DuHzjBPXUWP+94dPdOV/1OSn7jtpqB57/2kP8rNPuiIx6XLHRkipzh1OyTe9
Hka7hs8UPUALYl4rJWy8Z80yTfS98Z+931/uwjykFOd+MF44yzXcp+3vGupkJ692+ajqlU3TSwiR
g80AuR16wcMFTcLtLOqt5d6GuyU/fWDlO3/be/JyWXuzXFOUvXfTtnXf5BmMA5bd7Ld+32HavtfL
S19xM/Z6riR9+vfMtvcbm/FfRR82zjYwl/xhyRs+jyEeBstR6olyvoj+4Xi+ylQ0SlOS/LedH/7z
qrGdmzmFvbSo+SfmbEfvWRObZoRn/33vjpSS1raiKU/euffbK42oHxjltXBJU6UVp30Wvf94/q3W
NqYpP/X13j/907C4qui3sxe79/aNzRI5CJtmll8tavpl+q2i9AKDSIgcnB42ugxh4//S6jA7Qyr6
km83792bXtV6q6lbefilFW1YQYFwDFga9gAjA2b23lJuzr8+2XlaVtWkd5qy7L2bY75qWrtaEPTa
A89LZl4rZdvPXzXXx2h4yv+978OdqW3NWF3V5X1/+dtXhhUWLT1fnu3Z/qprc45+dbK8g67qqi7s
+05meEgJu1kLpY9xSPSBVgLoyK3Ckyl7v88pbxuhRMBnEditaFgQx4i5029nvzLP07nLtx+lkh0+
vDvpqrFPYy4Q4XMRrauT3zA2ptEOs177/aI2i5Noso/uSCrBYw2tqzqMFtjjZ2b0hKVvhbqyb2V9
feBgcT2tU8lvNK3bIBAJWYSZzcy5y2faoLLMr77JrKJpvVzZdB9ZPNxTIFjCoNdMitnuZ/F/Cqs7
8Jek3C46XDzPPyxZ3umX3/ui96WUt0iPGespSzb2fRpC5fDcn5+Ezp0xJWVaqoK0n/bG82bJ36WV
6ZHecD2mCmxeHoRlF/7m7K4fJOqW7PC/9iZdNZldxFMCbABolOraphlA5pKwJavnuvRl/tst2Xdf
f/GzsfND8EQiC9RUgZY+a9csRWk91jl2XR39yniAslypby0SQQqkr/wxsNlwoKvOpXz13Zmmn78Z
qt2M1uDKaepYjfYIe++P0/tiZbT5rfwf3lzKzvzi713ZoaMdZr+5uEWdqaoLe795gArvSys1RCX5
V2J5N4uTGCotmJ35r70nFe0WJzFVKTHabZJZwYWbHXaJuLhDxZvx2kuhLT/Nxe+5b36Ib16UYrQI
u9Wxw1vd5K8kREGrlrZZL8XYWTEZB4YEeSJu03StlieFEEkX/XFuqFP/z/XvPf3yK7tRzjNf+mJ6
cGHO5XO5xjhucrVSbrJjzQUTXTx9PGZ49BjEjeRLF76x+/mq7HOZ5zJLCssNI1nEaIGTh6unt+eM
jkGWaF2tvKi4vdugVllea2jiBhONalCWY9raI42m8ujLjHPM9Ap8eruG2zTnkJabZpS1h+s0/cNo
h4z0zNYl3EQiV3fvWc9Lu1gmjeuydNNayc/Hj568XGRYdLlRX9vItXfw8ZgwY7a3lFWyO/tMU543
5MZJbgpdvUUZdqC0u8Q6eXnTdGclfp0JUFeVNgpX2vbnq2TnMtMNldY0ZY4lmuA7XerpPkEq7qtH
Y5T05Te3uctOnLucl48rUG1o5Y6uM8JC53taKE/2WOd4fLzTTWmaxacRtrGbCRuf2Z96TCvMkZ3I
vJxfJJebbtNoEW4knh4unpKHGKsiLUT+L21znHTq5zZLuDk6SP29Z3m3X8yMVj9QhfepldYry0vK
2+XRcsdNldaIysqLOsx0NVUp0j01aljr2EnzLtOvVdr5Irn2oe+sn1FVkPHvnHP55WXlpqfOTDBR
6uNjWIfHud1DZyGeGbHXoyorJyf9XEFhMU7Q9ONtS4HIxtPdztPH20fCf+wzxvrFSnryaGcl7Xhn
CkR4Yio9rSgEDEYgADcAAAwCJAkAAAYBkgQAAIMASQIAgEGAe7sduqLUHd/J2kUoaRoeNrN5/qXl
/uA9ZQh02ckuRtC7GCYHBhsQfrMduIHjkex2PwVpHh6m5Q+44PvdmuAAABAASURBVAEwADTquhpB
72KYHBhsgJUEAACDAF8SAAAMAiQJAAAGAZIEAACDAEkCAIBBgCQBAMAgQJIAAGAQIEkAADAIkCQA
ABgESBIAAAwCJAkAAAYBkgQAAIMASQIAgEGMWP/mEtRn6KrsY3v+fnDvvqT4hNTjmfmXSqvrSKHY
2mJEr5PQ5f6wYt3RmgmeUw0r6tcXpp85IydtbUfdf/UPqurAh5/F5I7x8Xm6F0vH1+d9vW1NnNzB
Z5K1OeormvzMY9m1lvbCUb2/sEEOVXXhn3u/3/33w/sTjmcRE5xrDq7enEF4/MYZV4HmwqcrvvwR
TZzhMlD1QVVdPpZWoh9jbc0e0bwlc/Oa3ScIt2lObGbehM6NpH3bHti8njweYHESWnHuX3/aKaPt
XX3nBktEZjp5RX5OwansCTPc+xLeYLTI2bHRnmUsAFWXf/J4IsvSx8fmMcSO7JZ6Rc7pg+dsRD6T
bIbKOkm3ZIeTUvJ5QS8t9hSP4oqErHKhkyMteFSXr5fLEg9X+TpJpf39MA8YXTWStm17oPN64uh7
rVGKE0myWvuAbZtCxU31MiV49myKovtUS2zx9Pc2IoBZUA1KZT3LMXj2zClNq9VxZ3/ojoA+AW37
Yei7JNF1Gh1i4fdn+80kaXytaS5/EbW/yv/NbQvtScMijUc/3HhG7jhr24ZAg37pCnZH7ct3f2Pb
6w4o94fVfynxilr7hr3qwObtRw0Rr/61cuG/UJs4RbqyC/HfHc8qVtbSZqPtHbxmBs6f6dAcv6hR
k3v64NEz2VfqkGhC+Gtzw3sMxK6TXzjwzZlTuRW1hMBz7kvt4kFqypO/O5qSW6HUI+IpO595c5f6
Y2OtXvZ1zGf/ViOk/PObMsNhTz37wfsuJzb16urY3Sbbc6bI2NOM+SzX/pV5lueSsovkDYYYZ/Pm
vjGz6wCwmnNxq/+u8HzJk87MzC5W04SlvfesFS97miLf417PZxuP0v5zPTVnknPltbTdK5+/GWrT
WHjy6N6jl8tvNCAWz8kj8I2XvfHxVFnqh++nGCOPHV75yuHWPAjTWV2YLbqy7PjvUjOKlXrDDZqE
70JLVEJNUfbBQ2eyruBMjcHUvL3nz7xPnEvDtezM0yOUsnlDimGDaPamVfObgoLXFZ08nfizLFeO
BG6er7w+y6vVjMJuhJR9P8jy5XU0YS5yD1z62jSpMX5Z0+XPnOujzEzMqTCUpOO5Heg2qW6uyL7s
u06NJHqeU3Fz25ZYGPwMG3eeEMx9b2b9Cdxci+sFE6Wz5oXOEKmyk44nnrtaXmvhNH3W8oWeTY1D
U3I8KfNcfklROS6DpchxQtDCWaFOuG131SCj50nZ92tpg40H8CUN1xdmn7twNa+mnm1lbccd2X6n
mS7/v+fkT/n62Y8aQcv/e/LHi7V3G4Y7TXMTs0foyv978LjSIey3021G0jWXj2Wqbfy8p9pYWts/
pbuUJxc8+8c3X5wV4DnDY5zNKEJXlPrZZ/8no21958x80V8iHlFbUDrcxcOei+oupZ27XFxyPr/B
zn/abz25uvyck5k3RM9MseviPjQq/5eZmldxKVdp4fLMi8GSMbfLzx07U8Ca6ONk7I9rSvZu3v1/
xaRT4PNzn5dYa0tSkzJKBJOeFXO5VjZc1dVcje3sP8596blnZvhIHESWVO+urvtk2T1miveaCny9
RMn97ZJFf1zs60Tn/3g4Rzle6mU9svPlNVTKjmWWFV+8YR360vo3Z81wbMhNSjlWznvWwwandafu
+pnjeVdLS27ZB696a+7vAlzGCYiKn/Z+8s8ic4nv7+f6/maMLj8t/dhVc6m3/RjL0c4uIqo0T85v
vhH+UleiWlY+fPJMT4MvqaEap9Yw4ZnfGn1Jhhv0SWL2nadnzAl+0ceWLs/+KekqMcXNhUtQVac/
2/h/hVzX0Dn+L858dqqjJa0fIRh/Hw+IOd9GxKrOvtw4+Q+LXpvtHegvnTyea643XkLx1XwV/9nn
pz2DC5iZk1rKftbb3pgaXXVy34df/U9l5TZ3QcC0CSOrM9P+L5OSPOMiNG++/HI57TLzjyvm/M6b
Kz958v/yLZrP7UBPSXVzRTY2ok6NxNoCtbRtrH13mpqrrLhxnJ9v0KRR1RfO/XJWXn31v+c0tr99
7hnpGN354xkyVpOHjrpZciKrmuf+TFDAb9wFSHlVdjJNPtrDzWHUSEurLvIie25pg5C+W0kkf8Zr
ERpqf3xm2peZaV+NFkk8PIJmSr1MsVVJS2eJECVdLaqdbiOoK8tVsxxdufIKWVn9DAF+z5QoCdGs
jusiE0J7exuuGcGyl7g7CE3bKFXGodQi7rMfbJgnNdlFPp6hTbtMJ9kvjlo6w/jq9rQ3+3Bz5ql8
la9/d+HYLVxfXvqeMVi7r4+r5K/b//zzGZnPS15cuiw9+ZSc5x/15gpTdGYfV6e/bv/y0Okij3mu
NiIngTlBWDpJXFybbDO6d1fXY7LsnveaMrL0Wjg31N1QUV5hs/Nz/5aRXqFxn9RdhEvBb+cun2U0
zTxnLa9VfPhdakr5pKUtYZRF3m+87GmMaj0KKS/s/bmCO/31P73pYkjNZ4qX4/73YtISc6WrPfni
iY1illl2mxuhUJ4hMrta4ZdSGG4Qy/XtjUtM4ap9PezZG/cmJxXMeGsKklcokGjGwtnhTiYTw0GK
egFb6CyyZBG3bMQOUklT4ZvutijgvajpRtNvkvPorz/8QZYt97YRE0hz9eChq/TEsG1R043ulSk+
Ev6HG1MP5ng7zWxqSoRj4BsvTTHsFXgvWlgg+3vzuR3oMSl9d1fURSNBui6uzWb+2qXG2O5IKqhb
HSOTkYu3rTL1jidwNdu/ypSVzbTB94i08VzxjmfTST5Tgp+f8EXU4fRcxQwbG3ZXDbIXbWmQ8UCT
ALgO4e9/sGvT4leel4rZqtx/J/35/U2rvy4wBgwmBE72XFouK7tFaeQyORL7e/qK6LJcpY6qK7qC
b6uD8+heeC5rS7KLGwQTpzh1/RSaEfaTnJrNb7bAXsxqVMrrqO5SY4k8nVrUapSzhx3rRkmuvB5R
almOnBZJgxxHte71dmDh3Lteabt3V9dzsr3JlCWS2DcLCttSPNpMr1Tpur08Syd3EbulhBMn2SB1
Xr6q5XCRZFKLHa8pyyustXTyELXUK9fJ1ZlVl5cj16G+UFuOb9Bod+9WPzRb5OPO0xddLdMglsDO
hpCf+Gb/gZMFVX1Lt2sE2EJtugRCIMaFV1fVGiJ3a4pkebXmkpmt7l5SNMHXvrEstzV8tUBs1+Ke
Zwv4Led2oOekHvKKCHvXlljtBJfHJczE7jbN3VgLgcAcadTNYcpvFaYf/WLDp0tffnfBwncXvHkg
u7ZBgTtxXabb5wY8CHjgQQFC6DQlFH+QoSub+Ne/xZ8+njHTIVRMsEUOTqzMsitKDVlQRAtnOdo5
KfmJueVVynpZWaPA0743wzeUrh67J1j4ndBd9mxzojUdM4JAtK4R37au0yYsWETbcy0I1KijaUTX
a/SNSJ720etp7U+w1Om7TAj16up0PSbbi0wJlkW7NxxOs7ax60ZpONqcy269PJJtziIaNcbjDVsJ
M/ZTFi27KX09jdodb6gcFqL19fhB6/1r1XiDUO3pryNOt9/B4utoRGL/7gYL7Ac8+s3XR7+xtPeQ
Bj0/bcYDx5vHl9D2NUaY4T9oCl+fBb4cPWrI3fnZgp3tz3Csp6muzjU2eNO5HTLpOamHuyIzgmvZ
0lwJAt8OMzbLvOVcEt8omjbeX9x5/Ndn38htpkvD/UWC0ZZspDjxTVIh3c3d73sDZj79MU7JFUk9
RAevqMsMLx/C8Ke9WXZ+gQxV6LgTnASjbCR27PSr+VdURdiTN1HQm3ZPsi0Mz5WyoVuV6RN67JKn
UbOfUqfB7xwzNpYxwkKAR2pF0uUve7b3eJpxDUZKfdcXe9+r6znZB8i0Z+gGw9U1P2OUrsGg5qPN
ulRzkoWfhzplm+ORHjdrgwj2qZ6NNwiNdg974/n2nlTC0ma04f9ssecbGz3foG6V5eadOpn6dXQ5
venNUHE/D+2TXEsWMrd56aVwJ4t2SbMEfZ24cN+kurki1J9gq+dcCe04a/lr05uMNU3jiR6Ov09b
GpQ8yLwkiiLIdve7vso41mMz2pSapdhdiH6Qpejq2e4OuMGy7R3ESHbiZwV2tcwXdzkuZsYizGj8
KqCaFWi0g6ej+ddXLhRpHKRc9LBg12txXbCNse9GqfJzyvVPTXIXWSDSzNVbRPygqGKJZjh1voVm
JGF4H7d/QfXi6khej8n2vPcBqCvKles8RxmlgVZeuVyFeKYXeOeuHkvkICRkhZkVGs8mz5QiX1ak
NxM78Vl9ynO0g6/EPF+uIEXTXXu4QeQosaf3fLIq+2JekbIe3U+SsPFLGgxY1Eu49pNcn5LlldOi
5yd1jrFHoT7Qc1KtdLwii64ayQODXyTY5CdaqgnfncLWGFCdGiTZ723p8dN3SdKVfLv5cKFggq+H
i1hgQdD1Zdmp8Zl1o73DfESmmjQ4XAT0GfkNc0+J0QPAsncXNWZfaSAcJziN7ipN0kIosqAzs09k
8rDaE6NFzjZ833mB6dEpO/5KLJ09gUvVVV25mq20W7pquhg9AI35h/51gAjA6qbJPbMvB0n+MM2o
dITYf/aszL8d3RhT9FtvH4lISGCn9eVsOX/RO7Nd2QTXXoi75afSL7CdRhEEDz+37F5d3X2S7XEv
egA0mUe/EtQH4aFi5eWD318l3H8/q5uXJGnjOn9m5hc/H95tTxuGljUFid/n0Y4B8737GDWT5PvM
DT21+fBnUXIff09PRx5BK3Iz88pY0957cwKV/q8v05GTj6tUNArpFNlJMiXLfrbIWCRdVfI3SdnE
s8tfm9I5S2K0jYD4T356dhayYRN4rN3mPu8j7oRFCyd9uPPAOrlsxnSpxMaCVpZkY0PD/6W3/YWo
T/SUFE/T7RV10UjQA4NHhzyE9A+ZR6+4vjIRyXPP7P1GhhWp+aHpIq9+b0uPnb5LEts+aO40lJl3
4rv/KJv7qwK3Wctfbm1hbAF+OM/I9TbupgcDVzS2LK7IDb7hrhu+hXTeS6/ok1O++zpF3zwvySnw
gw2W+75J+Sr6DC7naJFQ7C7t25u8GeIp6aLnzU9hL4DeYId7/uGN5bOanZhsPHK3yub7pMSc41//
G3c8zbB72MdfauqNcD1mrXjp6IGf//XZD40t00B6dXU9JnufvX2+PIHPQm/aVEjDvKTff/iyZ/cC
M0r68psfi47uPXr4sx9M85Lmfmqcl9RXSLH3B5ssD/5w/NTJw+eScDF4Tu6T/P1FLOwtEdkJUI7s
aMGJGw00zsLd++3XAn1NM5vourKikiKBtEuzgrTxeOM1xb7DaV9G4851m3lJ3V+80Of3X7Dt9h46
c+qHvBTaMHPa3cMj1JFH9tFK6jEp7CHt9oo6NxIn9MAQ4pkvLb9x9ODexp+vAAAQAElEQVRfNy0x
tFU7/4VzRT8flTXv7qpB9mtbYgAQWnJwY5oqGbThrcWDxG6nipI/jJbZ/HHVas9RCAA6AQG4gUcJ
rSyv0NtPC3cHPQK6BiQJeJQQNjPf3D0TAUB3QMcNAAAGAUu4AQDAIECSAABgECBJAAAwCJAkAAAY
BEgSAAAMAiQJAAAGAZIEAACDAEkCAIBBgCQBAMAg+lOSNOfilr689UBR7xchowu/37r4j/uzNL04
lqo6EBW19C8XFGjQ0ZfLfAwMYPF0uT+88fKne/Mf3aKr/ZOj5sKnr0W9d7SqF2sJ1Bempyae65fl
fAEDj9lKYovsnZxE7MESRvBBYfhlDpG7MCCYoqKmy0GS+ovH+7Nbwsb/pT/5oycdhl/mELkLwODg
QSSJUpacOHT8RE65XI9YIpGru+fsMG/n5uX/aL0i4/vUxPSr5XpLY8y8KTbdhjl83en0zk/Sbd6O
XuLF7WMgQEqV8c3erzLRjFVvvOJpqTx3JjHzcn6+XKlvZD0lcvIMWGqKk2NCU574zeHEXDnNEkn9
A2bZX93x9+bIf4akbsl+Pnzg55LyWsOSZhL/2ctf6nqpU6ooed3mHJs/rnnPp2ltDZ0hQGa5b9Rb
S41JdRNPEfeMYvpwmT2Xth10Vc8X3p4+FC/sjfnsC4k/y4o0FmKPaYsWejvprqYcPnMit0SDRJ4L
W0JdGgNh5tgvCjPP/lmWb4hV2SlyZ4cCdx+7sVN135KdTDrwc4ExBKZA4j4paG6gr40FvvWyk2dO
5BQUmmKOiuy9wsIWdRtMEed4fN/hnHxTpMaJE2bMCp7lzkf3u5Vt0ZVl46qQ5ZfjkhAsntjde/7C
aYbQLLqqbqKi0pr8M3u/OyMzRBYxF0yULnot1FDylhrLtV802zL7Z0PoUO7017e96TJ4I0H2Ow+w
0G35wb/sPapzmDV37iIbPonqFWUqPd0UDgPRylN/3Zfn7hH08iR97pmD/z6wg83/08LmBko3Fp08
SnnPfi96ApdqIAVER8eQ4YDjhP+s9/7iwNXkxf/16Jd/4zXH1WpbBsXxv+/9Nt9yVtTSxYYgt/Ua
ZbmGZT/r5WlcVJefI8v4+cAXyOLTl413WleV+Je/xZfzPJ+f62OPijLTdpxU1NKWTUlhafv7377M
rLf39n7dQ0QX56T8vO8T3dJP35zU1yW/qarTX2xOUjg+G/pagJg7CqdcpmzE9nwX6fRwmT2XtiON
PV34wxQvaf9e+wlBYbN95JeP/pz0hVLuqi/XOXrPf1lalnP6xDf72YK1b7g3Pbp0rezbJIfZb761
2h6VpR/d8c+9X6A3P5jVWRiNsRu/uYocPeb/cQJXV3IqKeWzzXUfb5jdxerdhlfO3748bbwvC0Vs
vVqWXZIvpw0PNl1fVawixJ7zZ/JITYUs5/KJv3+tI1at9um8wixdlb7/w7/nERM95r82QUA0FOVf
zstXB7nz+9RJ1Snlcr2l9PnZ4VykzJedykz5Qok+jQoUs4VBr/1e89d/nWM/+8bCKVijiNGGaFSa
3JQ/RZ/RNF1mxamfz3y5uY7evGRG81uHviGLPzph1stvrXZCOtoS9KgtfZckvaJIaSZZOHvRzGZL
on3MeK7/kj+9bAxz6OHA1cd8lSMrC7NvXQa4bZhDRHf2Vd8/ECA2Iv6272C5aFHUkuZwzxausyNc
m/f7+nv7H935ycmcvDAX/NrH76vkcgufVW+aljH09Zng9JedX+Y0HawrPhOfqbYPW9Wkmz6TpPb4
sTme/PyExX0Mp6HvSzzF7i6z59J2oqcLf5jiIYHH2++EGm/TJBtdzCf/lun+sPaDWcY77iGko/bK
zpXr3FuEz9Lz5d8vdjcognT275eXt0TubJ9mj7EbO750is8czKyXvPbWB827fGcGNu1j24S+FdF8
4JQZM70l0X+NTy9R+PA7rraNc/w+j/Be/Okfm1ZhxlVk2tOnNXCFnrPfa472iHw8g3wOrftL9im5
91Ini66ioioyjmYr7QM+jjJV4BQfd9FnG/+VeLTC0xSZ3YC5dOHcxZ6GGnv4YBdPGH2XJJZQLGhM
OfTDVzrvIJ9JroIOVi6vNcwhaSl2FBL5Co2+NUJY2zCHXdIpEGBFlSkWkxEa2xTRBdm0yxsbfj+j
TZR6qqogJSntVG6VHHe+TBBmhtBA3MaqKyW1hJ2nU8syhnwnDxErxySG9WU5BUrC7pXpbUIzSqRi
4nB+vpoS922FfGP0QRm2INBM7xneLg90mT2Xtgu6v3DiYYoncp/UvBq3GVfEJwgLqYTXVF7c/eGi
DE2djkJs06bOkTszDZE7vbjt2kZT7MaXO8RuPJ6YW66ZKWyvJob7IidsZrnzuroFtCI/5+jRTFmx
vGX1dyRSaHRI2P6iNEWX82otXb0d+hjqoBO6qoyktJSckjJ5S4hH8yplPepyceHa8uzyBq5/aw2T
Agcfe7OvrxRU6RycTRtZ9p4PEzXgieZBwgEsinpT9P3Rgz/869wP/xrtKJ0xc1qod/NK+IQZt836
7cbgL22i4rUPc9gF9wkE2EgXXz6HkNNL0zxt2tpNJd/G7DuFJszwD55lzxeyzbDlvPdkozG4DK3T
NaL2kRpJriXR1GXEextwZ/Pbd9//tn1BRLV9HkXuQ/TBbi8T9VjaTvR04Q9ZvDYPG2mIhtgmNqcx
kKchRGXL8d1E7mwfvvE+YSDblcN4XwgbLtFFY9EVnfkiOkU/8Vmfud42Ah6XrM87evhoV6E3KX1d
xziaDwLuQn79Za6lj/80nzCeAOusUvbtd5e7C5NE6eppQxy9NlFRSTM22wwp6/TNpxAsSy6Mb3bD
g7i3Sa598JtvBb9JK4ouZ6f/5+Df95ahtR/6PwLVN2O5zV7uXrD3h71fEG+81+xD1ZVnZ8ktPKPm
vtG0ojNdVtZyCmFoDcZQri1Qmrrm9kRw2eaI4M36Y7Bn+zbCFoi6elYt8cPYdgNNtXsSHjr6YM+l
7UiPF94FAxUcka7XtykhjZ9JU+TO9vQlDCSuB3NE12lafJRtkq/KyS4nJix/fd4MgXEDpVIc7SKg
NmqKo9ku7mabHO5zK1vRlJ/KrRP5L33j5eb2ln8ZdR+2jcSK3CEqKtWg0TQisp1wA93xMPOSjDG4
5z3rOrpBXq5+RPMySHPxzJc+fNm+CvtQj5Y3ZUqYkUSbZ0CnyMhRND/GFjYTHUbTFdlFt5qTUBXl
yJvtfQsbDxcRUpThwUGJg2ubj7irYT78UAlZjQplXbMnol5RrNDTnZ4HU/TBWRMEtNoQfbAP9Fza
TvR04d3z4MXrBn15dpGq+Y9beTkV+qcc3EUdVcAYu7GxqpwWObaralfxqE7qj4f5XER4ODFX3dnp
Q7IIgjBrebwp5dVz5V1LEtdJ6jq6Li+zpLOR2dtbaYDAlUy0Rg+uLzpXokQtR7aJimqCJXQSIGXu
hbLmR4KSF+ASsuzthODH7gV9tpKostNffJPHlkh9JLiG68vSj8tqLT0debi2H9HkZNJCPHPJh9T+
PxlGdt54b7Y9W+TiNDon66gsyN5DoJdnfP9DSnFjy8uVK5kWai+L/+ZfAnqaKbRkfG4d9nmZ9rIl
AUunF3z2zc512dg15mDDRYr8y+fy66SvLQkXd3q1ch383S3/nJR0UDQ31AmVnTu+72d5c1K0ood4
ir2m59J2oOcLb0//FK8bGmTf/+sAaorcuTeTbo7c2eHaegoD2UGV2I7T5ntf/vK7uK+o0Bk2ZnjM
C4+4kTN//4bnKIGTg+Bw9tH0Etfn7ehy2YFvjubru/EScyfMnzdB9s2/viAa5vvwkE6dn3u5ihu4
eqEDu6db2R7sKbM323syLdvj955cdf7Jo7v/rWx9cLqIiioKCvM4t/M/X30jfMUf+81U2YdSiogJ
r4S5dFlGTfb+1TGXnf647pH0MwYBfZYkkisUc2WynNSvktR67Ol0nDA/KjDI/RHXpoV41pIP0P7P
/rn3MxTxwexJS9+cve/71A9fP4y7DAKPaW+8JN93uPn9z7YJf+dN9M3hxJ1fH8UNzNEj/PkJiT/X
GYKpGxglff3NLeKUb49mx//9DG1ogRM8p3tLBV0+q6O8Fi55hcZJbTtKo9ETp81/2fXgd6Z3cA/R
B/sSnPk+pW0Pt8cLb0c/Fa/LpHuI3Nn+wB7CQHaE5Pu+tootOrz3h33naOx84QlE9kFG05UtCV79
Gr3vUFzED9ijbyl5fvYrouPx5V0XzWbm0k9Hp+z97vCfTxs6awKRUCKxNIp2D7eyY0l8Xl+i+S5l
3/vvf4lLYi+d/8eAjG8ym3d3ERVV6DP3U65w73emAJnmgokeb29qmZfUNf0Uv/tJYAhGKKmXfR3z
Ra7D25tf8hoEA7AML61p4p/De5tfksJoNtAfDIU4bnTZuTMyWigWYGcnrczNPPjvOlGYtytDH6HB
VVoA6GeGRGhJglZkfJcSb/ISswTuz/9+6Vx7xroaB1dpAaB/gdCSAAAwCFjCDQAABgGSBAAAgwBJ
AgCAQYAkAQDAIECSAABgECBJAAAwCJAkAAAYBEgSAAAMAiQJAAAGAZIEAACDAEkCAIBBgCQBAMAg
QJIAAGAQIEkAADAIkCQAABgESBIAAAwCJAkAAAYBkgQAAIMASQIAgEGAJAEAwCD6HKGksPIRBbUF
AOAJwNm2bwG/HiRo0lRPKQIAALgf57NlqI9Axw0AAAYBkgQAAIMASQIAgEGAJAEAwCBAkgAAYBAg
SQAAMAiQJAAAGARIEgAADAIkCQAAxBxAkgAAYBAgSQAAMAiQJAAAGARIEgAADAIkCQAABvEgi5P0
BlXWrpXrT6nxN4fFu76a40C27KEqkz5dsT2PRojtuzp2ix8fPQ5UF/6y/NOTNQhZBW3+epkHBz1a
dCXH9sclyQquKHWGP0Uz5wozD8vwd+Hcz3avdOYgxYmP3o3J0CMknr/7s1clJAKAocFAWUl8SYC3
lfFbSUZ6sa51B6XMOVZIG75xp4a4Ph49etxQxcdjtp44b9QjtpVovLuz7dCsCADoxEBZSYgj9vcT
pRyWI1SWebZqgcTZZIhQFRdOFxsVyUoaJOGhJwyKokjyviaNtrqsxviF99yHsVFTDDWjrZos0Rgs
R2vxo7bYAIBJDJgkIfb4QK+xhxOvI3T9bEbpImc3w6NGVWadKjAqktDL18VoGmgrzh7YlZieX6Y2
2AyC8dLgiJWhHtam55pS5WccjD9+Tlam0NEET+QgcXaRes0K87IlDY/xuaQjicdkBZX4YWYJHZxd
JGKPkNBmpaNqzibs2ZdxsUKpoxE+1y1wwbKlfra9fOJbe3a+K5cKMuNPXcS5sAWTQyLeifSyIo3X
cujjFbuLcNouCyOnq44fPFukppwiv/pkjiOpLU6Liz2SmS83XhR3rMRzQeSSIEc2au2RGVD/8un8
X9pl29xx6wpKfTFpX9yhvJIajeGCbJ29Fy2NCBkHEgY8SQycJCGOna+3Q+LBzsnUzQAAEABJREFU
EoQqs9KLF7hJ2VhE0lPLjDtFHoGGB0+VFbd+ffJ14yaCTdA6ZWnGgQ35hWt3rAmyI7X5CetXJF43
7bQSkCp5QYa8IJ+eHOhly1GciH6/6dkmuEIOpSiR4c91a19/CY9Euivx29bvzTOqH2ITSKeWnz+8
Y0WxcvuWOQ59eohrMnZtxUmwCPxdp7x0eNs67brtUV5telp0waHdJp1FhoPaXZQBneZ69omY7LyC
rZ+s8kIPCFWVvOnjXRmmhc8JAtHqyryUre8VFH+ydaUrqBLwxDCQI24cG/9AJ+M3ZU5qodZgEGVk
lhg32E6ZiU0GbeHBXcZHly2N3P1t0k/fH9gePh4/1ersnTGnKilKXVxk7OBgF+/Xh374W/zxQ0cP
f7F5bbBBU6iqi8UGPcI+8gPHv/72/777Oe3b2N3rIryEpMFZkxa7z6BHxMTwrYfjDx3/NmYFVkRE
5x6ISSqkUJ8gXN747OBP3x36fvV0o3dMkXrkZHH7NGiB94oPYw9/tWvbEjdOUdNFIdbkNwwbN79h
yBohecquxCtaYdCW7w5s9jVuQcIXPzmYdujntEMHNniyeyxETWpcnFGPxr64bt8v3yf98uXaAMMq
66WHd8Vl6RAAPCkMoJWEEGnr5+uyrwhbEIqsjAKVM5maZbIdxvv5YlnRytLOVRr/pspSYj4+afii
qzGaG3TxhVJt8GS+AIuPGpWd3BWrk4rH2olx18zNb5yxU8e15ROohtZlJcTEFI23tnGRODk4enm0
7x7S1Vk718kMIkVpTA9uZVZZzTxnW9Rr2K6zjAYdsp4S6ic4fViJ6LKcfGW4o6DlEN5zESvnTTHY
TXyhVran6aImzlk2bwruYNrOW7zgrCzuiiHvk8ULJkrZqK9Qipxjeabyq7MSNi1PMGxTmTYoL8qq
KC9nGJMDngwGVJIQaT1lpuRAQS6NamQnsi5wsuSGrYSTf6DY4AvS6pve77Tmekn7WEyURqWl+F4L
lr1YtfPHIvWVjJQrGU27bGds2BbpYz1u1srFFzftO18jP/+j/HzTPmyYfLRxkY2uutlwUMuvq9sl
TKsU2j6ZSSSX1/S4E2w+NkyUOA1ddbskrBxtWrpOVPNFsfmCphNJrhWfhRC26XRqQ959lySkq9HS
zd/KSmva71PpcKIgScCTwcBKEiJtPEJciVwZjTSnY/cRRnUgHH297QxPEMlh4afT4P/1XbF7S4BV
F+cL/dd+7h9ZdaW4qvRs2smzsgJsRFVmHDw7x2OeDUfywpYfglXFZaUVeenH0jKz5Tqkv5R0vCAk
kmfNNmoH4bLiz1vn2XTxuKpQb9EqK7WUBx+nQasrmlw5bOu2SRJEm79aLkqnUqopZDiP0tSoTP5s
No/zYNLBtuLgDi1WJVH47s+XSR5A1ABgcDDgs7etpDPcTE+QWmN80RMuIVOMI1bY/z3FxTg4pstI
+Mexa1rDV0pVfOFE/K5Nu7KwaGjzj++JP1uCbCZKvUJXrt+w1td4OK3FfRZKcS5+f7JMw3F09gic
886W9Yvdjb5lrU6HSCuJq9B4ZEF8XHK+UQgpXaXsbELM1r8cq+qbL4nOOxh7/GK1uiR1f1yq0ngF
Yg+JoDtpwRflYBrxu3Jkz6ELlSpFzqEDCVeMW3jOU+0eSE1IrouX2PhNfiL2SI7KeAVaxZWzP+3c
tP1IMfiSgCeHAbaSMNauQVLW+eZhb+yaCfJqfp750iUrZ5RuPnUdKU9vfe/0Li4be3yMusX2dDX8
X5V3Ym9G4t7dQlvcM9LVVJrmOgtcpDgFzfXUxLi9ibt4grF8NlKVXW8ywVzHcxBHGr5qbt6mw2W0
Wha74o04HrdZEJGL3RLUR7QZ+9Zn7Gv5Uxg4Z6ajwfjp+mi+NCLSt2RrhgKbbHs/jdzbskMwPXKB
xwNOiSQdwiIisrbE5ep1uYkb5iazeYRObapSUfg8BABPDAMvSYg3OWQKLyPD5NJhS33dWns9pG3g
yu2OXgdiE87JqhQ6gweabevkJvXyDnE1mBrWUm9PRWm1Tq0qKzWoEXe8r++seaFBUsPO8YGeLkip
1SpqSpSGwTUrV/+w0HDTlCXE81j52V6v5H/sO36pWKlW4w4XIZzoilP29xP0re9kNWPZUm56bOIl
tWHalGleUo/CQtqGrNntKO1mXtKDwnFesONLl6QDcYdkJZUanZpGBHe81NXNz3eWHfTjgCeHYTdz
f+7TCYWVmiERgPsx/wgOAJ4EzmfLnG25fToFVgIAAIBBgCQBAMAgHoEvaXDCn/LOD4feQQAAPFLA
SgIAgEGAJAEAwCBAkgAAYBAgSQAAMAiQJAAAGARIEgAADAIkCQAABgGSBAAAgwBJAgCAQYAkAQDA
IECSAABgEP3/G7fz2TIEPFo6LxfzfAAs7MZcfk47hIBuGJCf3Q6JBZUYQ3fvgITv/4wA5rFg4bsI
6B7ouAEAwCBAkgAAYBAgSQAAMAiQJAAAGARIEgAADAIkCQAABgGSBAAAgwBJAgCAQYAkAQDAIECS
AABgECBJAAAwCJAkAAAYxKCTJF3J2SN/+ej9V16Y93zw6yvWbf/HsUIVhR49VMXxdS8sXHOoagAz
p6qOLF84b/Xxmsdxgd2gOvX5RwsWvrv488w2V05Xnfzb4pe3HiiqRwDwcDy2ANx1uvpT2fkV16st
WKx6vV5s+7S/h4TDNu/pHEqRHrMl+hfl2IDQ8JVzrEjN9ay0hK0fnDwbuTkq2IGDgL6ir6vLT89U
lF4jLS2pujorBweJv7cFh33fE+mLqSlXXN9wH4UAoF95PJJ05Vr10eNnZs+e/axfgEgkksvlSqVy
5z+P/u75GRPshd2cRFWmxu78RTN5xWcb541r0p/AGd5eu9dvjouJF2+NdAZR6hNVReWZ//pXwPKo
Kb+3Ezi4KEsK1JUVP23/3G/x4qfHj+3pTJZAhJSnjsqCJk4XkwgA+pHHIElXympkVys2bNjQskVk
xN3d/bvvvruHkEuXqqQtSomXURMXLwsb10Z6SFu/xRGeF2KOHTkftt7f2tCf+mh5nC4kYmr18ZNZ
ZWqaELrPeHVthL9d86NDqXMOxcYdyitV6xFbMDkk4p1ILyvjTtO5dFjk9OrjB88WqWmW0DNg2drF
PtbdP3aU4uKhIwlJWZcq6Y4ZId2VpLhd8VmlNYaMXPzmrFxpNOUoRfK6d/egBbu3vWCLj1Vd+Pz1
T09T0rVffxRkjc9Sp3/03l+qQ7d/NccBDSDy4oqyiwWRCanaG4rrudll2ecsBVa2Us9lB9N+/HgN
PqAnVeLaz5rOj/8hLTFXutqzs6FEV507k5h5OT9frtQ3sp4SOXkGLH1pio2pkqsyP9t4lPaf66k5
k5wrr6XtXtk0W/P3v50YHbxIXJ6SflVea+a+au2HPpaa/DN7vzsjK6+jkblgonTRa6G+NhY48bKj
Oz/8mbd8c4SvABk7kjFfXSR81q4xlgR3Ib9e9z16ZdPrwTZE2zIp0uPWfaOYEfXWUolF0yZKcTz6
r9/qvT/eEOpMqGQnz5zIKSgsVtbSZqNF9l5hYYv8bZrMRZ0i6+TxoycLim40EKMFTpJJQWGBvmJj
OtQt2c+HD/xcUl7bgFg8if/s5S9NEoJMPwSP2pdUp284+svpl19+ucu9ePv/paTp6rvwnWgrss5V
Iiup1LbD/Sa5Ln7jCHXRuWJ10xaKLj0cl8kJ3fDdtwf2RrqpTkWviz2nMu1SpEd/sGFvHpIGr9yw
OjLEpubwtnUxWaqW1Ci6ICkhk4/P3btv9xKXiuPR0ccru3Pl4IPjt+88izwWRa5dMYNfcaI1I6xH
8VvWb8+gHA0ZrQwTa1Nj13/0UwllLLCXDarIKzAeqa2WleKC68pyTOVX4S86nsTZaiCbdb1Of+6H
f734yfaC1JS4V148Fv1hxjd/xf/GvRJWeOoXvP3MP/ffrr/dfQIWNh6BM0R12Uk5ZbrOexs1ynIN
y37Wy79/+49hvmKzop8PfPFDQeuBdGPRyaMZxLT3ojfu+vwl36fwe7FRf/H4wXz+/Kh1sX99a6m7
pSY35U+bU/KICfP/uHj5HzwFyv98ufmHU0oaIULg5MDVy2XyW4akNApZeQNuVkVXlMb068tyFUgw
wVlAdCiTUCJ1ZSmzz8lbikEpC9KLG0XeUjEWHrq+qlhFiD2N2Xm7jlad+PvXe5vu5S3Zd3v/fLiK
6xP69trX33tzdpCjhY6mjUmoMv6+87MfSpDE+/VVi1/xFyp/3vfJN5c1CHhwHrWVlJ6dh/trPRyA
957OufL8NPcO26lqhQ6xbO3YnR5Vkmct4KBCRbWeQrymbQ6ha1cGTDRYUwGrNmpKlyccTA31mDeO
yk/+R5py/MLPmnp5gV4ejtvWxCQkzpO+6tiUMCGZsyrSzyB81sGvRl44H52RWRFs69iNQlgHR21Z
YszIz18qXNOcEVl94eChIt5zH26NmsI3ZOTnLdm+ckNiQpbv+348K4kzT5txsUIdZM2ukRWqrVyn
ktdKZXKtHw9VY6liu3iJBrQTmp9+LmD5+oZbmn/v2HKHapWextsNabuixV5+M1ZE5aWf+k3IjG6T
4NrNCnM99fczB3Ol7/lYtt9n4To7wrX5D19/b/+jOz85mZMX5uLFbd4q8n7jZU9ngxEyChtOhi2E
/fw/zvI1mjZcbEgezVbaB3wcFWo8ZoqPu+izjf9KPFrh+boDW+TgxMosylXrsCdLfrWMFrhPbCwq
KldSDmwsVWX1XHd7QefbJXDwl1hm52YXaRykhmLQ8hxZGRItcjfaNGyb0Lcimg+dMmOmtyT6r/Hp
JQofvpCqKyuvG+3++zcWTmkqvruL6f+64jPxmWr7sFV/WmhvKKbPJKn9vg+/OZ78/ITFYgIBD8Sj
tpLKr1c/9dRTPRwgEAiuVVahh0Mo9bJtfqZJa+lUO1SJO3GUrvTsBQXhNDNE3LLTSuo7nqy6JFO2
WEJWjk4tFgrbWshDykoV3ceMkKo4u0CNzTcxv/lIvsTTha25dLZMixDHztWFoyvIUmopTYFMyZYG
zfISqvMLa7RUTX5eDSl2c7y/g/lhqCkp5dra3bhWRNfrO+yqr1UrivL5tvY1xUU9pkEIPQKD7Otl
SZmFnQwlqqog8W9/W/1Hw9jcgoXvf/SDnK5VKXWt1SiSTLJpf4mEvatri2lTW55d3sCVuLQcQwoc
fOzN5FcKqnBeLJHU3kxZVK6haMO/Apcgfwe2sqRQSeuUV4tqLZzcBV1V3yhn/wmC2quniozmlU6R
kSlHjp5SkSlTWpGfuffzmBWvvWso8yvbvr7SoL+h0ODsSEuxvWVtTsqOr09nFLUd3a0vyylQEnYz
pouasyMEEqmYUOTnqxk0RjrYeNRWkgWLjd1GPRxgY2Njbs7qvJ3kC9koW12hM3R92u2h1NVKLSJc
+Cy83dAUSILPJ1qPIUkeiSgtPpHSavX47Rj7yqLY9omPVTU/VSTB4bdN3tBeKQqn2qe4rI8AABAA
SURBVFUjNxzcZUa4P4b/ZfE5bZIi2WyOYS/OicMRezgSmVh9qm3OVyCHEGcXjpidKiuo9iKzqpDd
HBf+wHojRlqOwv7siz8e7HLvrWq55LnZJMfyPqmw7YPCJp3amXkwx3Nx2+2akm9j9p1CE2b4B8+y
x7fNDPfC9p5spFsUiTBjP2XR3oowI7gWLVVJ6epp2ow12rz1GNKMzTZDyjo9ToRtKXYXosNXi5Qu
VL6abR/sLKkXo6TccrWzplxJiMLFFl2Wl4sFaHRO1ukSjecUQp6TLTeTvDbBZE/pis58EZ2in/is
z1xvGwGPS9bnHT18tLbRWORR0tfe/MA+5cDhpC//nUQ85eAz89nQmVPEbFqna0C08tt33/+2fUai
WpgM8eA8aknC4/14fK0HVaqqqmpo6OKOGiwLXnKmTFapHdduvB8bGmev0cS4qS2WBUWrVHSrclGU
4Z3Fxz0+ksdh4TdZeNQC7/bPPNta3CRnfYKitYbeYktGOoWWRtaGriXBwf9qsNXTqmVanVqLSA7b
8JiR3PHYnbRPdl5WVULZhDty+aTUAe07L8tDxbRV4MA6kjC36+rw+JrAcUKXe/F2RdEVSlt333SE
7gGhjpfjk057Tm/dqCvPzpJbeEbNbZ4iQJeVoV7Q2hRJtgVBYIdUA91atw0aTSMiLViG6iMEYnsB
LcvOLUByJPYXckc3SkR0Sm6JTKNAokDx6G46TWyRj6fgVHqOrMpBkF4gJxzCJaZ2QFflZJcTE5a/
Pm+GwJSdSnG0sfVEki+dtQR/dMqS7HPZyUkHvpATn77pwGWbI4I364/Bntx2ObIFInBwPzCPuuM2
zk6Ex/t7OADvFY99uosdfNfQQDF95cieY9e0rVupyrMH4rL1PL9Q79ahLqSQZVU2H0RVywyWiJeY
R7Jt/aaMRVUlWq6L1NWtzcfB+gGbEM6otDkj7IDPqSaMGRkE1IrQF6QWtTjOa2QZBTpirERolFMS
u5OsqMLkQzId38lgE/HHTbWjLib9dFHNHi8VDfRsBitHR/X1CsE4Z7ORHSeCjSBHPjXOWVVZhjuw
90+IbTMjTDpannP0tKKtEURiO4hofkpxFymnzd7ewBI6CZAy90KL75ySF5wrb2TZ2wmNCs8WTRCP
rsv7d2aeXuhub4nfNU5OfE3u6RNXGgROXTmSmrAQe08S0OWnTstO5CpHu0ulgqYdJIsgCDNWc5Ep
5VWcXefz2QKHGc/j7qqZplyhobCP30WEFGV6SyeJg2ubj1gAjqQH51FL0vSpkqNHj/ZwQGJi4gzP
iV3tYbstigh3oC/t/mDNpv1HjmWdSz2eEP3xms0ZaqsZyyKl/LbHVhzftev4uay8nLPHd25KKOX7
zg8chxsqRxq+LIR7afsHK9bF4RRysrKSY3etW74loViHHozqtD3NGe2JTr7enBFp57kYj7KlxcbE
n82R5eWk7v9LbDY1MXRJoGkoHHGspS4cWlGpYUumGLxRpMDFS6irlOvYuE/HQwOMq7932q7PzczN
f//lt5ZC65bt+Pui3fHDhg/He139n+lNUlz3wPCJSClvNanYIhen0XVZR2VlOuzcKT/+zf6U4kbU
p4eULQoK8xDc+M9X35zOwrZPbva336QU4dG3MJcmBzNXKBWb6+VKfdPgGmHjbsetVSppS/FEQQ9+
OLa9dIZ9Y35S0rkblq7eDs3edsMonkBfcjS9REfRmqLsvTuP5rc42XTlBz7/66d/Sz2VXZCXX5Dx
c/LRK41cRxEWPrYkYOl0y/xvdq77/Ghy+mVZ7uXj3//wpw17E8ug4/bgPOqOG4dF/m5W4Hfffdfl
PIBvv/12QVgQy2Jk1yfzXZft+Gxs7L6EY4mxaaZN3PEBSyMigz3amjkk4RKyZHL1kc3rlQYvrPuM
qLURPk2KxfNY+0mM44HY+LS4rckGv4St1DskeKr1A7mTe85o5Sdb7eJ2xcdu2GualxS5fWWbKeZ8
GzcJ62QG2Ty4hu0mJyEqU9tJXfhooDFnmU/7wys/frwGj/e/duAY7qbJL18QuUqFzhK8N+njt2e8
+tpIC4tepUUKfWd7pFz5T6vpy5209M3Z+75P/fD1wzQyE3hMe+Ml+b7DfXpKCaHP3E+5wr3fpX0Z
bZqX5PH2JtO8JBOWThOFRE4F17HJJjLq4H+UtEgqHtVzaaXeooPFFfRTE2Y4tR7JlgSvfo3edygu
4ocGnLjk+dmviI7Hl5vKYim2scjPzz6QaZyyZO/g9dqbs6c7GFvMKOnrb24Rp3x7NDv+72dog+d9
gud0b6mgd1UHdMWwm7k/9+mEwkpNz5Ejz2fL7htasqBc8X8paWFhYUKhEPuzsf8I99ewfYT1yGns
GPQQNE13XPrnrfNshkh/vssKfz5g3n1DS/5aKj/zz+9mrFjPtxULnSZiYVJfL0vd+bl/xKvW9tYI
GBjwiN7QiXaLG6ezLbdPpzyeH5S42AvffnXu6Zwrp9NPmZubNzQ0jLMbu+a1eayRj+03d0OQp8eL
wt9/L+/U2fM/fE2wObRO+/SEib/7YD1BjkAA8Jh4bBLAHmn2vO9khD/A44MkR0wJnobwBwCYwZNm
lZB2wdt+CkYAAAxOYAk3AAAYBEgSAAAMAiQJAAAGAZIEAACDAEkCAIBBgCQBAMAgQJIAAGAQIEkA
ADAIkCQAABgESBIAAAwCJAkAAAYBkgQAAIMASQIAgEEMyEoA57NlCHjcLFj4LgKAwUb/S9J9l5QE
HgFDZ91C4AkDOm4AADAIkCQAABgESBIAAAwCJAkAAAYBkgQAAIPo/xE3mAHwaICRTeCJZEDmJcHT
MtCA7gNPKtBxAwCAQYAkAQDAIECSAABgECBJAAAwCJAkAAAYBEgSAAAMAiQJAAAGAZIEAACDAEkC
AIBBgCQBAMAgQJIAAGAQIEkAADAIkCQAABjEgKwEMDAoTqx7NyZb324b4br260ht9LsHyIjd24Kt
SPTQUFdi311/bFzU12t8+AgAgEfMY5OkOl39qez8iuvVFixWvV4vtn3a30PCYZvf5zS2NCIq1IXT
rD0kd6w1q8DR1YXkEv2gRwAAPGYejyRduVZ99PiZ2bNnP+sXIBKJ5HK5Uqnc+c+jv3t+xgR7YU9n
crjjJVPc2tsvPms/8kEAADwJPAZJulJWI7tasWHDhpYtIiPu7u7ffffdPYRcelalDlBVR1a3dtxU
qVsjo6v8VwZTx5Izryh1tuExXy2ZSKpzDsXGHcorVesRWzA5JOKdSK+WXp62OG1nzIHMKzrSwdV/
3hxvqpuMtIV7ln98wjpy95aA1nOz9qz4KMMh6s8bA4U4nYRDGedlhaU1eoItcPAKXhwZ6mHddKgq
P+3AvuRMWZmaZgknunoEBi8Om8I37VQVHtkVl5hVpNAhwsrJf2nkspBxHAQAQ5FHLUl1+oajv5xu
q0dtefnllz/55JO3l85hWzxEN4yWn4g97rF05fYtIqSlrUhFevTH0Wm68QHBK/3EVP6pxMPb1mnX
bY/ywsYWVZEWvW73eVIavsLXhaw6d2h7dIWG5ozrIlmOeLqfTXLSqZxq31A7U/HUBakyBWfKMqlB
Q3XVZde13KnzIhbwUY0s40TqgU3VaPu2OQ4cnMtPm1fvq5EEha8NH8/nIUpRWk3rEDJYe6q8nas/
TqkWTQ2LXCJBlak/JW79WI0+3xhiAz1RYAjyqCUpPTsP99d6OADvPZ1z5flp7l3vrjm1Ye6plr+E
L36yeyW381G8wIi181wNhgYfaWVx/0hTjl/42dZIZ8OWQC8Px21rYhIS50lfdaQLko5cpKQrd6wz
qYy/n+tfln96smtDiXQI9LU9lHAySxlkZ9QLVdGJLCXPK8LF2JG08ovY6Nd8bGDArEBsQKWdrAh2
kLC1FUU1SDwzMmKBxKQzrh5Nx1Elx/afqBTM3PrJO14844meLpvei973U4HfMjewlIChx6OWpPLr
1c/4BvRwgEAgSD+VilA3ktTevU1YizlI0+kgrpufuPlx1pWevaAgnMJDWraQVlLf8WTsJZmSsqMK
ZEpkF+zW3L1CfLG3hHuym4WtSTuvmZKEuNSsyrA5DriTKEu7pBVMDXRtcm1pr6XHJyaezSup1NBN
Z7Aqq3VIwuZYO40lM1JitqOw4KDAKbYtWkMpz58to21DZ0l4zZt4LoGunLN5mRU6NwkbAcAQ41FL
kgWLjd1GPRxgY2Njbs7qdndn9zbVSZIIFqdlSA5RWq0ed+ViX1kU2/6osSodopCaQqQ1l2ztI5E8
fve5kwKPQOe4XRnpxcEOjrrzqXlq64CgJuFQpMd8Gp3FnR4SOn2RwIrPRtUZe3ZlUUaDi3R8YeMO
dtyuhIPbPz24nTve13fWvNAgqZCkdGotjSoT176Y2D4nrlaLAGAI8qglqV6vw+NrPahSVVVVQ4Me
PRxE61eSx2EhQhAetcCb3845w7YWk2QVDzt6sGZh4WjeqdPS3SdMWnnNcCNjM1OrwjlVJ2T02DDf
8SaTR1V4IkszNmTdqpXOpg1aWRZqkxLHMWDVjoBVlLokK/tk0pFd6wqprz6ZY8cWcghk67t2ZUD7
SVUEzxFMJGAo8qglaZydCI/39yBJeK94rAj1G2xbvyljk9JKtNyIwHGdHMZCF4kApeYVqIKtrI0b
tFXni5UIOXeXHGntGiRlR589nk5WFVA24YGt/UGSJEh+y+woXUFqngLRVh3P5zn44ZHBa+eyswtw
n85R4BYoJmKrKjniIOimAcCjl6TpUyU7vzuKx/u7OyAxMXHNq79D/QdHGr4s5MKG7R+sOBs8K9DV
1jAclpUu03isXbPAke0SNsctdffOTVwiKtyFlKfv2pVYgv05PaQnnBziyttwKvZ7RExc7G/XLEEc
sbcjsTMpMdNvhTdfeTEpLuZHebO5RtUc2x19DLkEek6142HVy4zPULCdF9ixDS7zkIjw1I8Prni3
4MVgf6nYitSUZmVlVggjtkSAexsYgjxqSeKwRv5u1ozvvvsOj/d33vvtt98ueHEmy7x/h795Hms/
iXE8EBufFrc1mTYYTlLvkOCp1garhLQLiNqGdsYciH4F7yLGBiyIfC4tLqun5PiSGVOtMk7WEC6B
XrYtJSWF/mvXqHcd2PP6omickIPvkvXh6THHTfvYdk5CdCon/kJyjZ5mC1y8gqPWzmmSM47zq9s+
s43dl3A2YdePuHSE0N3LP8R3LOgRMCQZdjP35z6dUFip6TmY7fls2X2j3RaUK/4vJS0sLEwoFGJ/
NvYf4f4ato8WhAU5jR2DgPvRm0oGgMcObqjOttw+nfJ4flDiYi98+9W5p3OunE4/ZW5u3tDQMM5u
7JrX5rFGDqKfAQMA0P88NglgjzR73ncywh8AAIBmYL0kAAAYBEgSAAAMAiQJAAAGAZIEAACDAEkC
AIBBgCQBAMAgQJIAAGAQIEkAADAIkCQAABgESBIAAAwCJAkAAAYBkgQAAIMASQIAgEEMyEoJNu1+
AAAQAElEQVQA57NlCAAAoO/0vyTB0mIAADww0HEDAIBBgCQBAMAgQJIAAGAQIEkAADAIkCQAABgE
SBIAAAwCJAkAAAYBkgQAAIMASQIAgEGAJAEAwCBAkgAAYBAgSQAAMAiQJAAAGET/rwQwK3D+vXv3
EAAATzpffhXtPNER9StgJQEAwCBAkgAAYBAgSQAAMAiQJAAAGARIEgAADAIkCQAABgGSBAAAgwBJ
AgCAQYAkAQDAIECSAABgECBJAAAwCJAkAAAYBEgSAAAMAiQJAAAGAZIEAACDAEkCAIBBgCQBAMAg
QJIAAGAQIEkAADAIkCQAABgESBIAAAwCJAkAAAYBkgQAAIMASQIAgEGAJAH9wDQft5EjCQQAD03/
R7sFhiDc0ezhw4YhAHhoQJKAfkCnb4CY60C/AJIE9AOp6RcQAPQH4EsC+gGWxUgEAP0BSBLQD/x2
xm8szEkEAA8NSBIAAAwCfElAP1BYcp2+04gA4KEBSQL6gauFlQgA+gPouAH9gKODjZkZtCWgH4Bm
BPQDE53tCDOwuIF+ACQJAAAGAW82oB9IPX2h4TaFAOChAUkCegWHNdKcNDMfSViMJEYavpDmI83w
FuN3YviwYQ1U422KNvx7m9Y3UBR9p74B/0nX36YbbjfSjXcQAPQCkCSgIwIe20bIG2vNG2s1WiTg
2lpzuaNYHY6hqEaabqRomqLuYL1hj+HfvnULe7hJkiCIEViwOhzfcJsu/1X1q7K2qqa2/Nebvypv
Xa/RIADoBEgSYLCAPCfZScZbj7Xi2duMsTAuM6K8eevGzVsqVe3p4kq1RovNnttUI/4XKxH+0iEF
b3+P//3n4u02fTcsTFidSPzvSPyv2ShLizH8UTz+KKep44VPTSEIQ8O7dv3m9Rp1SeWN/14qq75x
CwEASNJQxmKkmd9vHH1/4+DubIP/bGigK68rM/+TX1l1o7xS0aekdFr93Xt3226h6Tv4o+vmeCsh
19bmKduxgkmO1tOmOi4Nf7b0+o2sS2WnsopqVHUIGMKAJA1FRowYHuI7ccFzv7Fkm1f9qjqdcbmo
pAp/QQ/KxfP5fTq+RqHBn5wLxfj76FFsZycbx/FPz505ZV7wb46dzU84dr5OfxsBQxKQpCGHSDj6
o8jnnxaMunylHIsR7p2hh8aCbdGgr7/3QGsm1d7SZZ8vxB8Lc9L32YnP+br89tkJOw+cysy9hoCh
B8xLGlrYi/jRq2cPv3d3775j/5d0rl/0CCP1cCXJh10JoL6BOnkq969/+/Fa2a/rXg0KfMYZAUMP
kKShxR8XTMNO6D1xP/9ao0aMRKdvOJSYcV5W/NrvvBEw9ABJGkJMdrF1sBNcLbyO+pvy0uuNjf25
EkDelXKW+cjfBXsiYIgBkjRUMDMb8dbS54fdQxOcxqL+Rl5ZfefOXdR/uDjb4gQXzZk23k6IgKEE
SNJQYcazrnwuR37t19GWrJdfCjTv1xhHtmKbEf23EkDgdDevqc6KSgWlr1/z2gsIGEqAJA0VXgiQ
3lKo9LX6iqvXrYXcVcteDAqQ8kazUX8w1v5psxEPO3o7kjTznOq88vXQZz1dqop/rb1RV11YZisa
4zMV/NxDCJgEMCTAD7bYzqriUiH+Tt+my/MruILRHlInb0+XskrFxctl+QUVFP14loUcNgyNH/e0
m0Ts4jx2xIgRaqXm2qUyUzfwtr6h7qZmYZjvufOFCBgagCQNCTwmjcf/6tRNQ/737iG1orb25q1R
PMun+JywWc/gT0mpvLS85nrVjcqqG6iPdPg1SW94aswou7FP2dtaOY572oI1sl7XUKvQ1Krq6Nvt
lLFOqbZ1GWcr4lfKH3wmJzCIAEkaEuCeWoO+ocPGu3fuaW7cwh/sBuKMZgtGc8Z6PzXSGGikukal
Umk1t7R12gatVn9LW6/TNuB/G7v5QX8PejTK0oLDtrC0tLDk4A9r9CgWj8sRCkePJMlGuvG27nad
6tavJTrqNt3l6fW3DL8vsXtaAJI0RABJGhJYPTX6DtWtatxpvFt7sw5/8PcRZiNYHAtzFmn3NN9B
bDWyfYA2iqKxNtXpG+7dbTdTe7RQcOvmzXttBt1YFiOxDJm3j6SEdQd3G6n62yq5ul7bQDXc37Ci
GgxShXUNAUMDkKQhARaQO3d69XOPO4136jTaujYLh5DmhBlhNmLE8GHDhxv+HTGMNXzEcDP817Dh
xo34C2sUi6Dq79CNd+/ew2qFPUH3KFqjoAzfDFvu4mQb9NS9ew8YpruxX2cYAEwGJGlIIFeoJOOf
Rg8EtlNMpkoP8PR3a39V3L07EMJhULFGWAFuyACTAIYEVwqrzFnmxIAFpFVXVQ+MHiGWpWGawq8K
hv78Beh3QJKGBNkXSxrv3OFZP4UGBjNyoMSOPYarr79dUCJHwNAAJGlIQNGN2bJijmAMGhj4ttbD
zUagfmfYMEsh/3+XYZWSIQRI0lDh/37JxsNn3AEzlAYC3tOCkeYjk07kIGDIAJI0VCi69uu/My4L
xo8dQfT/mEbdDfW9/vYlDRs2jDfWKktWVHjtVwQMGUCShhDfHjqFh+lFEx3w0476lfraug4zlR4e
wbixd+6hPQdOImAoAZI0hLilrf9iTxJrFEfkMg71K5wx3GHD+7MtjRLyx4y1+kvsjzc1WgQMJUCS
hhbYVfz3/cdHCfgCexHqP1jcUcOG95vlxeJaWjuJf0mXnQfH9tADpkoOOY6fufi0FW/Oc174u7Kc
cYPrFqM5Y10d84sq937/bwQMPUCShiLfHkrX6RoWh/uZWZhXX732wL/zaOHGtet3797BLmn0cJhb
sm1dnfKLrm/68jD8iGRoAh23Icqhn/+7eefhkZacMbbW6KExTt3uh46btaN9cUXN5r/+Hw2/IBmq
gCQNXfKLqiwsyMY+rnPUJWPsbfplquSdO3cqf735uBaTA5gAdNyGLhInQ9xt/a1+GNIa0U9Tt+81
No7hchAwhAFJGrpMGG9DU4bVi9BDY0ikP+YlNVL0UzyQpCENdNyGLq7ONg23+mfWj0Ze0y8rAdzW
N1gLeCNGQLMcusC9H6KYjyQmOtpq1bWoP+ivZU/q67QEYQax24YyIElDFJ+pzsOHDbul7J91iHg2
/bMSQEOd/k7jHZfxNggYqoAkDVH8n5HoNLfuMm+svb5ON9ERJGnoApI0FGGzRk52sau70W9LNd5S
qu7d6R9102tu/WbyuOH9/cNgYLAAkjQUCZ4uvXf3HtYR1E9gN/m9floIoFahMh9JTnEVI2BIApI0
5MD2R9hvf3NLobrbf7/Y4Ah4/bUSQONtSn9L6+vpgoAhCUjSkMPnNxN4XI6qqgb1H6xRlv24EoBW
VYu972YwFWBIAnd9yDH7OQ+dupaqb0BM5Zax7+brMQEBQw+QpKEFHsxyHidSyZWoX1Feq+zHwTu6
4bZWfSs82BMBQw+QpKHFGy/9tkFXr72pQf1Kv69yq65SjLOzcoHZAEMPkKQhxG8mjRtvb3WjvAr1
N0+NG9u/QZO0Kk2DvuHF3/4GAUMMkKQhRMT8Gfpburob/WwiYYYP7/+GpK6q8Z46YQzPEgFDCZCk
ocKzU5xsRU8NhImEjD+XvXevn/tumuobjbfp+bOeRcBQAiRpSGBmNuK13wfqaut06ltoAKj9VXGv
39elvXfvZoU8eLqbcMxoBAwZQJKGBHOff+YpvmVNUTkaGAgLczQAvwDBhhLVQC2dNx0BQwaQpCcf
bGXg7o+qqgZ3r9DAwBMJh4/oT/d2C9hQ8vFwcbC3QsDQACTpyWf1q8/fbWxUlg2IF2mguaVQNej0
b7z0WwQMDUCSnnB8p06QONtWF5X3+9ShttxS3OyvlQA6U1Nc6eJo88wUJwQMAUCSnmTYrJFv/iEI
GxoD5NVuoaFOd2/AFE9fW6epubl8SRBJwFLxTz4gSU8ya18LHUmY/VpUhgYYS+GYfvzZbWcUpZVs
i5GLw/0Q8KQDkvTEMtN38lQ3h1+vXrs78GFjLSzZw4YPYFu6QzfeLJe/OHOqnc1TCHiiAUl6MhnD
s4xc9FuNXDHQXbZHhkquaNDVvx0xCwFPNCBJTyDDhqGoN2ejO3erS6+jR4KitOIRLONdXVg2zlbw
4m+nIuDJBSTpCWTRbD8He6uqKyX37g54l62JARzNa+W2rv5mZfUr8/3HWvMR8IQCkvSk4TbRft6s
Z5Wl1xu0evSoEIy369+VALrjRrmc0jW8tyxs+HCIF/BkApL0RPEU3/L95eFaVS32vKBHyKOMJ4Id
9rZPj1nwgjcCnkRAkp4czMxGfPz2vBH37lVdKUWPltv6+nv3HknnDSGqvuFGhfz3L/g4iq0R8MQB
kvTk8FbE8zZW/Ov5xY/OhdRM7a/Ke3ceXabYo6Sv063/Y9hIkkDAkwVI0hPCC4G/me41UX61FPuA
0SOHZFugR8uvV0p5o9iRi+C3b08aIElPAu4T7V97KfBmhXwgVozsDVxrwaNxb7dA36aqi8p+6zvZ
+zfOCHiCAEka9NjbCD5cOQe7tBVlcjSUwPqr+fXG6lefh8VwnyRAkgY33FGsTWvn37lNVV0pQY+P
2pobd+88agcWprq4/N6dOx8sDx8GUwKeFECSBjefrFlgQRLX80sGdO2R+3Jbq0f3HkMB8DCfPL9E
PFa4aDb8IvcJASRpEDMrYIr9WEHVleLG2xR6rIyyempAf3bbA7f1DTcr5fNDvZ8WchEw+AFJGqxY
mJNLwqfhHlND3aObpd0d5hzWsMc3nVp1veZ2w+1X589AwOAHJGmwMj/0WfORhOLaoFy+tn/B3beb
ZXJPqdMEBxECBjkgSYMS3mj27CBPVVVNI0UjBqAoeRQrAfRAreKm/pb2j4tnImCQA5I0KImYH3Cn
sfFGxa8IaEZRWjnO1mrGsxIEDGZAkgYfIiveNC8XzfXqR//Dke4QOtg94qmSnam/pau7qVkcPg0m
BAxqQJIGH3NDnrnTeEf1qxIB7blZ+atgzKjpXmAoDWJAkgYZozgWM7wlGrni8U5E6kCDVs+E8mBD
SaeuXRjmg4BBC0jSIOPFmYZlXm9er0FM4lbNDYb0IpXlcmsh7xmpIwIGJyBJgwnsJQnxlxp/vfE4
h7c6M5LDQsxw4WBDSau+FRbkgYDBCUjSYMLDzcGSY6GqZJaJhBlt9dTwEUxpS2q5wtXZFg8CIGAQ
ApI0mPitzyR9rZZ+3D8fYTjamxr6Nv2cvxQBgxCQpEED22Kkp7tj3Q01Yh6aauXjnSrZAezbCp7m
Zva45yUADwBI0qAB99qGDx9Wq7iJmAf1OJay7AHVr0rzkYTv1AkIGGyAJA0a3Cfa12nq7tCNiHmM
flowjDG+JEzjbaq+Tjf9mYkIGGyAJA0aPNzGU3U6xEhGsiyGMWzStFZVi0Uc+m6DDpCkwYGNNX+U
JUtfW4cYyT0GTdtsAju5sR65u9ghYFABkjQ4cDLGLMPDbYiRKEsrGOXeRsZo3bfrb2PTEgGDCpCk
rmjyKwAAEABJREFUwQG2kvDYP3N+Z9sRRv7Stf6WVuJki4BBBUjS4MDGik/VNyCmIhz/+FcC6Mxt
rd7W5ilYGGBwAZI0ODBYSXrmShIzadDqhg8bZm8jRMDgASRpcDCaY9HIyOF/E3jEnYGdynrjquTi
sU8hYPBghoDBwPDhw5g3qNVKHSMncGKVpBqop/ijEDB4ACtpkIA9IgwcaW/G3JLNTJdNY2Mjy4JE
wOABJGnQcI/BkjRKOGbYCCZOSrx75w7LfCQCBg8gSYMD9S3dCJJAQB8ZhoZZmIOVNJgASRocVFTd
ICzMEVPRyBVMW1XOxHCzEVQjc4cFgM6AJA0OKuQ3zdksxFQMc6YY2a0cYWamUjN0yjvQJSBJg4NL
BeXkSMKcbYEYyeinhYxaCaAFgjRTMfVXOECXgCQNDgpK5DdUt0ZZjUGMZCTLnGkrAWBGsg3rE1yr
UCBg8ACSNGg4nXXFUsBn4JOPuXv3LgPnKHDGcPX1twuvQUzgwQRI0qDh5zQZOZLkM/LnETeuXb97
h3Gzt1m8UbK8MgQMKkCSBg1K1a0fT+bwbJ8ezrwZQMOGM852sxjF4Yy2TP9vPgIGFSBJg4l//Zh5
9969p53tEcMQjLNl2koAfFvraoX6v7JiBAwqQJIGE1p9w65vfxkl4PNEAgR0D5s7atQY7sGU/yBg
sAGSNMg4k3UlJe1/wvG25hwGTVPS36q7d5cp7m1srz3tMq7o2q+p5y4jYLABkjT4+Pr71OKy6rGT
nJijSlqlmjmLk4gmjMPyGP1VIoN/FAh0C0jSYIIYPpxFmHFGEl/G/nj915v27i4sriViAOajOAyZ
nGDtZG85hrszLkVdy9BoLkDPwHpJTGT4sGHkiOGk2QjDx/RlxAhixPC2k5L2ffvLgrn+kknONyt/
VZb/ih7rDzqwe+uGvv7e440IMGyYzcTxWI9+TM7U/KqSPD3mzt271J27FH2HunPH8KWxEX+hG+8i
WPuWwYAkPX7Mhg0bSYwwJ8wMnxEjSGLEiOH3t17v3Ln7fULas89MfD7Yk80fXXWllG64jYYqpMVI
kcv4kWyLhEPply5fM23E1WiBP0THRn6bbrx95w7+V3sbi1QjfQc6eAwCJOlRM3wYGmlmUB8sQxZm
I/B3s4f4ddh//nuluES+cEGAo9fkm9erb5T/+lh+ka+uqn6MQZPG2FoLx43VaLTffZNSeV153+NH
GirfDJmPFBh7vXfv3rvd2Hi78e7tO43YpDKp1T1mBl0ZAoAkDThYcAzmj5mZhdEOGmk2on9/FHLj
Ru3uvyVNneocFDjFAXegKn5VVysfcTeObqDQ42C0cMxT9iJsIl2QFf2Y/F+KolHfGT58mAVJGNee
bFrs7c7de/WNjQ0UXU811uN+X2Mj9PUeGSBJAwLWHfZIgk0QFiPNyIGfbH333t3snAKZrMjHRzJj
mpRva31LoaqtVlKPSim4Iqtb1cq7j3DQDYvRmLHWIzkWv/56M+WHtGtl/flDNuy145AEp3nNPFCo
RwlIUj9x7545aYY1iDXSjE2SZo9jpQ668U766Uv/+W+B52+cvJ91dbB7Wq+pq1XcrLuhvjPAvSps
pxh6pAOvSDgjrvVTo60FZoTZr9U3TyX/Jy+/DA0wbRXqnlGedLcp3e1GPUUzNdTnIAYk6aEYhu6x
R5KjzEeOwl0yZvz07PZt+mxmPv5McB77rNdEJ2fx085inaq2VqnS3tQMkDYNtOSxRrE5fC6LP9qC
w7p9m/qfrDjnf4Vy+WMIizJs+DAWSeAP9kPdu3cPC9Othoa62xT4yPsLkKQHAZvtlliJLEjLkSNH
MO8XpyauFl7HHwtzcqKL3aRJ45wnjMMb69R1lFarr63T12r78bf7N8urUL8yfMRwc0u2OYfNGsWx
GMUxI8102vqL+WVFxVUFVysRM8A+QY45gT/4ez1F32qgauspipEL/g4iQJL6wr17HHOSa2GObaLh
wwfHLNP6BoNNgT8kSTg6PD1O/LTY3sp2kjPedUt9q79UCT+c9+7dRf00SoUFiDOKg79oNHUV8psV
2YVFJVUKpQYxGKODnLAaxcb+JnV9Q63+9h2YPP5AgCT1CnLEcB7LnMvCA/dMDA3UG/BoVP6VCvzB
30eOJMaJra2t+MNH9I+IiB1tr5fJG/up+0ZRjfJfb1ZV3cCdUDTYsCDNLEjO05bsuts01iZtw22Y
T9AnQJLuA4s0E3JYnCcr8A5+1HH3px97QL53h+X85/JgVJABAruccL8ef+g7d29o9Wp9A2N+lcx0
QJK6hU0SQksL7L1GwP2oqqxpZN6qkkyAGDH86dEcAYd1Q1uv0teDMN0XkKQu4IwksRixIJRjrykr
lSOge8xGDLcezRZYWtzQNtzU6UGYegBWAmgH7vRbWbLseZagR31CZCMYzsigSYxixPDhVqNY4jGj
zQkwBboFmlErZsOHOQq4AksWA1eSZjjjHMcSDFvolrHgt53DU6N5FiMR0BWg1k2wSTNb3igzeNUD
A8+wYcNseJbmpFl1rRbG4zoAkmRgDNvCehSLmSHSBgWy8wUP9pPXoQxudeZmIypUt2Did1vAKEAs
wgz06CHRaethYuADgMdzRaM5CGjDUJck7DWy4VqCHj0kblOcCXDZPhCjWeajRsJYSitDXZI4JDGS
AL/sw2I5ij0cxgQeFD7HAgHNDHVJYsELqj+or78N/bYHBrsOQM5bGOrGNpuEydn9wP+yIM71gzN8
+HBzwqyebkQAWEn1NIwT9QMjwdh8CO7evQd61MJQlyQ9DF33Bx7PTgJVemD08F5sw1CXpFsN1G0a
1twCHicqXQMCmhnqknT3HqrS1N2DSTUPR2V5dSOspvhA1Oobbj2m+C7MBKZKYrO58aauHgEPQUXZ
r3caYXGSPkPfuVMFgcLbA5JkoPqWvuYWtIwHx8ZWOAJ+HthHsB+zWKm+CxZ6e6AZNaHU1l+tuQne
7gdDPN7GDFYC6DV37t6rVN0qvVELy951Bn4E0Ap9516pUjOGY2FlCXORgYFCd5u6rtbSd0GNugYk
qT3Dht3UNdQ1UGNhFbe+cCHnCqwEcF/u3r1XfUuHHZfwm8oeAEnqAurOXWxUs0kzwRMXCGCA0MMw
do80Nt69odfjwX48wgt61DMgSd2ioxp1qlvmhJmAbTHKgoSWBDwAtxsbb2gb1HqQ7N4CknQfGujG
Sk2d2a1hoy1Gcs1HWsAcZaAXYLPoVkNDbQOlu00jeJn1BZCkXtF49x72MeEPMWLYKHPQJqBrulAi
0KM+ApLUN/ConEmbzIZjbSItzUk2ScLw3BDnNn3n1u3bt+qpegqU6GEBSXpAsN2k0t/GHyxHliNH
YmcTZyQxYjjM8xpCNNA0lqFbt6mGlp9JghI9NCBJDwseQ6ltuI0/9+7dw75w9kiCTRD4Xwh28uRx
7+69+sZG3CnTUbT+Ng0ziwYCkKR+Aw/J3W68gz8qZBheGWk2gk2aWZBm5gRhAetSD1ru3ruHu2N4
+FWP/71Nw68/BprH/qgQtv4hv/OfwLfUpO2KL5k8L/j2se9OKEyz7niTpr30u99wqKvH9x7LvW0T
/Mo8TxGbQyp+2fVt9piwj9b+1mok7sdfP/7nA6qwyN85o5r//fv/vk3Nvdk+B864lz5eHixmI0TV
/PTVlu817gvn+tojVWbSD+m0Z9TbL00mdZf+8+MPx7LJwNVvWKVFf3tFHLb6d+wfo7/LuYkeGJM8
If1tZAiie2+kmRkWJnPDZ4QFQYD7ibE03rlTT+MP3YBliL7TCNOsHy2PWZLYk0JeD6a/+/zPFSO5
/Ns0f8xYu9vNI1mccc+98pvKvV9l27++/JVJtzJ/EzDmfzs+OaMaI+TX0aRYSF7++p3o/6nxkaTN
7xbrTsV8nTsm7KUVtCr6TGXbxR5Gsnnk9e/e+vLUr4a/rILefG7MmR0xuuc+XhggP0Ra6k598kXG
0/NWrw3R/4tnJZrgO3Uscv6N7dMKTv/NkbyHhjU03sEfVG9QKNzFI81GWJiNGEkQ5mYjsEjhP2He
02MB3wvKeGuwAOFOWQNo0OPm8UoSYT1pMir8vkKLaK2mBhH8tvvGjHUg1T/JaRW6hl4YRyZd04oD
X3pBdzzz0hUt4iGSN+nF16Oeoahrp+IvGU6g1Ff+9x/VC791GHOm8td22ZBjxr248k33Ot2Vn36u
mSykChVara7iJtvX2qLEsJ/W3lRrb+poxNaVlaLfhPiOvF7yEPbRfcHqQ9+5iz94qKZlIxYmbEON
HDEC9/hIs+HEiBHgLO93sPrcvnOHou9Qd+5g9cF6VE83Ql+MUTxmK4kcQ6Cb3axfNZKNzZTmfeTw
6jOfvnXV44WFb/51YcmuT79HSHvzWm7mZS2lrr6NHJpPokYSXSzwr1UXZ/4vt05X8yvFI5tSpRCJ
v44gx/q88bbnGHbF3i+qqDDq5tUSy+c9C3+umDQBPVrwE9LQfn3LEcOHYYXCw3gkMQJ/IfEXsxFm
I+AH9/fn7t17WHRokwA1YgG6a/oXAYzn8UoSrSrUkFOtOKhK3XlfnVqLxvEsEckRktrrWiwjlCLn
hy8rb769fJKQuEzRv17OTm/quJlOIXCf7rbiXCcDh7qtuXL+v+cMphMx8VcdZwy2sXR8S0qlxe30
+rlvv/iR+u3qN6aJU/ABmrQP3/s/jvNrj1ySOnPn7j393UaEDan2v0bAfTzCbLjZcIMlhTt82C+F
R/fwn/iDVWyI2Fb0HdzDunf3LjY27zXevYP/NW6522R+AoOWx2wl1aR//6Mo5KW1z1jbk9m795Zw
eBNf+tOeuTSqK/3pr9+mlYcsXPvuc5Y81eFjdc4hH66dxvlVjcawi7+t0pOkVfCbf5lKo9s1GX+N
142Z8LuP/+Redj3j2+9ytT1kSFdk/ke79uV1zsiKvPy3y/qJYYaturL/pN18O2hizaBw5+D+xh2D
PYU/Xf/43myYQZhGjBjWIlJNWwwfhDdi5zrBSGsLawo2cPC/dwyfe8aP4UvjPdMWLNN3G++As+dJ
ZtjN3J/7dEJhpWaqp7SHA2YFzoelrAcFeNDPqFmG0b9hBpDx/4b/DIaW0d8+HG97eKvrHvYio7uG
/yHTIop3jU3kngHDv1hkjTIEzWaQ8eVX0c4THXs44Hy2zNmWi/oCzJcZumAFoIyGBwIAxgBjOgAA
MAiQJAAAGARIEgAADAIkCQAABgGSBAAAgwBJAgCAQYAkAQDAIECSAABgECBJAAAwCJAkAAAYBEgS
AAAMAiQJAAAGAZIEAACDAEkCAIBBgCQBAMAg+n+9pJTUgwgAAOCBACsJAAAGAZIEAACDAEkCAIBB
gCQBAMAgQJIAAGAQIEkAADAIkCQAABgESBIAAAwCJAkAAAYBkgQAAIMASQIAgEGAJAEAwCBAkgAA
YBAgSQAAMAiQJAAAGARIEgAADKL/l3AzUJ227uXdl2jDV+Fz67ZHefENX6mSQx+v3F2Ev7ms+HLr
PBsSAXScmigAABAASURBVAAAtGPArSRF6pGTxRQCAADoBQPfcaOLEuNlKtRfUBTVp+0AAAwmBqbj
1h51WkLiPNdXJUTnPTmxsXuOZV9Xm/5k8WxtXPxCIxb52XIMf2vz969ZkXgdIbbn0mXSvMRDslI1
MXX9n6Psjne5fUuIEKkKk2MPJGQVKtQ0IlhCO1f/pUuW+Bk6iVTF8fWvxxbQiO27OnaLHx+p0z96
OzpDj3i+G75e48NHNce2vLFVhk+buv5LQ1Jt0Rb+Y/UHB0sQ4nlGfbXe39qwjapI+2j57ks6RExc
un3HC1YVaXtiEtKvKI0dVkSwBbYS15mLFs+R8kxpUNUXkuOTT2YVltboEZs71tHJRTLFP2yGh7Wx
C0upLybtizuUV1KjwWXg2Tp7L1oaETKOgwBgCDHAVhLPdbIt/l9ZSvyFms5WDKW5mGXUIzaXx8OC
pVdXFmV+v2N9zNkOB+uy98XszS5V0x0S6LCdqj77+fIPdv2SpzBtofWKkuyDG95dH1+oRYjkO022
M55VnFeK/9bKLxbrDX+rr12q1uH/lcjKDKcRYjdHbseicsT+IU4GTVXnpecrTLnVyE4V6AwnuIRM
sSWxQmVlGvSIYPO4bJy5TlmafSp23af/yDcchFQXdq7+NPZHGdYjgifgId313OyT3x85X20sKlWV
vOm99bszCox6RCBaXZmXsvW99bvytAgAhhADbCVxxKGLuNe3ZqgzEpOLXf077CWF/is/CXJ0bbKJ
Ks7u+WjHyUqkPpucXuG1wLGt+5sY+1zE2qWefFVZDYeNtF1up3P27TtdY9jK810atdKXV5wYvSm5
lKYL9sWd8PpkjqPQTSI4WKJENUWl1ZQbKiyoMSWiLCjWUHa6S/kaw1/WzpOtO3veSVuvAJfYoku0
/mJqXk2g0IpS5qQWGuSELQ3yMlhhHMmcqN0RbhKh4WRs8hzasWlvno4uO3koL3yjF1mdZ8yOmLzm
z1vCjK59reJKfhWyMwhdTWpcXIYh97Evrtuy0ssKVZ2I/jgmTVN6eFec159XebERAAwNBrrjRgi9
wsMnZsVdKUvZl+0i7bCX7eDIzTl7JFFWWFmt0Wl1WpPPiVaWYLOlrSTZBq9dGTwRK5c1z8rQoetq
uyprU5ZRU9jSiJXBblhWrBcsC7uw/rAc+7NOZlWFOo4b7+XM/lGpQ1UXi5XeKK8SDwi6O9G5RZVZ
12ok+oJqw9k8idSqq84SaYelh3UpQ6+TZVys9vWnLpzONygSzytgqrEfR1qLx6tkybFHCirkimod
RWmM1hFSVyt0FOLwbazY6LqOvhQft7NCbGsnHi9xdpFO4Ri6lIqcY3lNB2clbFqegL9QKtMG5UVZ
FeXlDKOTwBBh4H1J5LiZi3yTN5xSZCckUu3dSdVZn6/edrqm8zkU3b7jxrYW87uSibbbKa1Ga7Ke
OAIex/QIEzw73CGUY+XQVutxkhxH6Xgi4xJNl2YVFpC4myZwCwnQVRRlFucV5GsqDQrDGu9lw0dd
IpwaMoWXkaHW5Z3IqhpLZZQYjhdMDXEyHq+7Er9t/d48upurIa19I1bKamIyrtfITh6WNe0ixOHb
Plwm0dVom87T1ZSVtq8QnUpnOB0BwJDgUbi3+V5zwt0zYnM1l3LbbqZKUhNMejT2xdVRS70c+Lqc
6Pc2/KLpIgmSILpMus12ksM1CJFBfpRqLTZLDH+oK5r8TBxrFmlwJ4k9HNGlK0gtO3UCabA95SZx
peyIzFzZiWO00S80bmpnR1LLhUhmTLXKOFlDFxxLTqSKDCnbes2SGL3XqryDh/JM/bjILZFBUiFZ
8dP61/cVtEoU6RCyZm/g0sristL8rBPHss+XaBBdduJQ3vyNzlYcwlh0Ufjuz5dJoJsGDF0eyext
0sZ/0Qxhx600pTLZQiwribMDn0TVeSlZGvTAcGymmgb1dLK4XccvVqsrzybsSZIb9wlcTC4eUugi
ERk2qPMuYbe6nXS8NXe8xAb3jy5dMTmSnFz43VskfOcgP8Pp9JVTp0sMG8aHzHAwmWmUrmkWAt/G
xVHIQbqSY6cK2ppMqrwjsT+dq2bb4lG2ecu2bFk61ag8lAr377guXmLjQfITsUdyTNWCPU1nf9q5
afuRYh0CgCHDo7CSMHzpCws8M3Zl69tsY9v6TRl7WH4d6c9vffeVeC5SyRUP8/Rh4YuMyCyOPa9G
6ox96zP2Ne8gxr8YsbjJ9GCPlTrzDstNsw6EknFWJBtJxbzvy5q2SJt87d3AHh8YMP7wgdKmhJ1m
+jXPQee7ektY5/EFViavffnCWI6+prK9vFKKzEP7Ln2/j20lwr4qdYXcZL/Z4vKQJCcsIiJrS1yu
XpebuGFuMptH6NSmuhKFz0MAMHR4VL9xMxhKAWPbb+NIF0RtCJ1qy8LD/4pKvVXIipXPCdBDwHEM
3vL1ZyufcxXyjOYSwRI6eM7f/Ofta71aTB++o+v4po4Ry0EqwvrDwbZS6xYx5z5ZeM2c2NRZJKQB
Hi1jc6QwKGp9ZICTIWe1vAa5RqxfPLltb5Nj4x3oOt5BxKaUpSVYjwjeRN/5Gz7bvNTZkCPHecGO
L7eumeFiyyUQbdAjgjve0zd8zZJZdtCPA4YQw27m/tynEworNVM9pQgAAOB+nM+WOdty+3QKrAQA
AACDAEkCAIBBgCQBAMAgQJIAAGAQIEkAADAIkCQAABgESBIAAAwCJAkAAAYBkgQAAIMASQIAgEGA
JAEAwCD6fSUA3cWYd9f/qOxmL2vqhj+vRXGR0VWzdnz+6oAtDERVHP9oeRy99M/9Hy2Oqjqy+t0D
ZMTubcFWZB/3DnG019KPySjJjCAJDzEYqiIr+azGNnCGh/VgvYWq1K0D/YgNHP0uSezxi9ZsDTQt
FERVHovb9Yt+6orIcEe28fYSPDsukiFgKKItS96XoFsk9ZfwmPysaysyDu675i/xHbySNKjp//WS
ONbObtamrxSvmE38Qts6unpIW9W6/2K6AQDwpPGIlnDrDK2tSo89knBMVqrluoQsXhvp17p2mqrw
yK64xKwihQ4RVk7+SyOXdRfOTFt1LinhYNKFAkMkIpGL1Ct00Rx/x2b5ozQFST8lHMo4X4mEngHL
1i72aX3v6a4kxe2KzzKGVBO4+M1ZuTLYtD4klb9/xepTtlFfbAxs6l9os3ZFflTov+3zZdLOZjBV
mRoXE5tRUIPGunvNWhTQce3tbq/F0MP9KMs5YhE381BaQaWe99yHu6OmtLtM6to/ln+Qwl+8zDEP
V9R1Nc229VywNnJBc2A4bXGa4epkhsBwBFvg4BW8ODK0OSqc6dwFEY6FiYZziakbNi2Qbe2cI1md
FRez/4RMrqMJnq3rzMjIJX6GFTi1sj0r1snctvz5HUN8lKbg6WPnfrJ9pSvHFGKvuZao6jxs/qSc
LbyuQ2xbsZtXwPxFwRPbL2DeEkQP7X1v9l7UJlJLtzeiKyjDSqH7Tl0s0dAEd6xUGjRvQbiXEJn6
6SGR3qrkxKwyNeUU+fUnc+xQ5dkDe2IzLlbig1ljveYsWxvqYVo3i1LkJCWnnL1QkG9cuKpNyDxD
l2dztg6hxDWvJBoOFc/f/dmrEhJR6pxDsXGH8krVhnJODol4J9Kr675594l3cayp5GGR06uPHzxb
pKZZHRtqz/nivYbYfxeMtSea7OUVunSOf6cFtrT5RzatO3BdsnTDxhcmMj4u4GOSJFp+YtO2i14z
Zq300mUl7/9xRzRHuDXSuJiZKm/n6o9TqkVTwyKXSFBl6k+JWz9Wo883hnT2Cqlzdm3ZnEp4z1sS
JRHgnqGuokxrWG7WtIIsXRC//S920tBFkd4VGYmHkqOjBbu3vWBrSEV3JX7L+r1lVr6hKyPFqBjv
jV1fTW3d9oJDH0111dnYjzafot2DIpa68lSylJitJTU0cm/ZfZ9roWsy4uKl4Ss/j5IgHcXtqrXQ
uuyEBHJOxLZIF478ZMz2uE2xVs2xLXXVZde13KnzIhbwUY0s40TqgU3VaPu2Oc2PtOHcA9rgZdu+
nMyhdRyWWtYpR1NEBsp1VuQcN44GP0sHN3ys3vzZO348jt0UF86pAlmV1gvfF01pVhVOsSa/sIZy
5ZCUOr+ohrTB/XGkLdz/0ZaDWtfwpZERdljLdDXFCuOiv+2qkrT2XBlVFROdrA2MXGW4fIJtJyD7
diOwH2D7mq3ZpPuMJWukVqS+QJZ1Uaac5WWKUkUXJMVRgREbvpbyKT1hjSqTtq3ZLkMTZyxZL+Vp
807EH9iwWrN1R4Qb37AqcWW+gnAMWBwmIFVFOWezUrZ+qiU/ez9QyPdasvYNffTeKrcmbwPLyhHr
kSI9+uPoNN34gOCVfmIq/1Ti4W3rtOu2R3l1ETmi+8S7bELGkicQIYs3fOfKV2X/Y1Nca0PtOV+8
N+bj6F+MeyPFHK0y52zexQqqgySpsuI2bDqu9VqxNSrAdjD0RB+blcQLWbPV+L5Ffq487bsxZzNK
Fzm7caiSY/tPVApmbv3kHS+jLRDo6bLpveh9PxX4LXPr8MhSmtJiDc9rxcpIv6aW4TWl7X7CLnwj
btyGs7xc+J+uic3IrAi2xS2s+sLBQ0XYRtgaNcVwYqCft2T7yg2JCVm+7/v1xfNKXTsZn6GeuNig
Aoab7ectNYTnbY4w0ptrYXlERr7qZ2is/G5rasqSlXN8DBrEC18Znrk84YRM4W8MxmvlF7HRr/mw
wIBZgXtWfJR2siLYocWpSTgvjlrsb0ca09epO+aouxKbkKl1jfzqwznGY/z9pLbrPtgffyrcC+ua
2M2RyJQVqilnjrYspwKN93RSF+cVqEIdrDUFsmvIeo4LfpmrqgqqicmRERFhze8Mr66uguQ5SMRs
kkB2Tm7ScU1HVmf14UaoZPtjs8mA1duj/Exmgn9IcFNFm/5nF7xyZYDRCuDhB3HPPhnlvrT5JeTn
LxWuWX5k/9lgg2nGGTdn4/rmdP2CwoLd1r0fd8wYno9j42LH5RDqtt4GrSz5H2nK8Qs/a3prBnp5
OG5bE5OQOE/6qmOnp7yHxFHXEJI5q3AvAadkHfxq5IXz0U0NVZvfU7547/5U3eQ1n29prnn/sDnt
E6Zqzu7/aNMpMmTNtpVeg2W85XFJksDFq3lJWdKwID8hq1IbItIqz58to21DZ7UOyvBcAl05Z/My
K3RuHYYP8ImOXPUvB6JjNKEhXt6mBf/bYNW6kDZp5SjmoYxKFe45kKri7AI1d7KfuEUF+BJPF3bG
pbNlWr8+eF4pFX5Qaasw15aXD8fOy8M2Mblpd8/XYtzAdsbF7jETgrBzHd9cUJJjI+TQpRUaChkv
Fo9hxScmns0rwX2TpkNYldU61FxRhKOnWwcfbdscKc0lWRWyXtB6DMdmqtQm7lDWxepQBzuui9QG
xcsKVMG86rxSyiYoLOBiTMLFYl0QWXWxmOb5ORtaOcfGwZpO3LfrL9rg0EAvN+s+DPH0fCM6vIBU
+VmX8MGBrt2Q+FPjAAAQAElEQVQ9WmOlXi19f1V+xiU1y22lV8utIe2k/o4JCVmF6jAbK2Ok4oT4
4zn5Za3LvdtWqbSoqxB+utKzFxSEU3hIyyLIpJXUdzwZe0mmpBw7G+99StyAlaNTy0WxrYU8VGRs
qHSP+XLx3uvkuHAvQRf1QRrC85Qm7V6XWsif99GGSNduX3jM4zFJEkG0bXGGCkTG0G2UTq2lUWXi
2hcT25/A1XYRiJrnsfaTzY4H4vbti/5xH2Hl6h8WFB7m19RtIQlO21gjJGEwhI3dOlqroxCLz2m7
l83mIEqr0/UpYppWR1M4F3bbdHic5gW3e3EtBId7XwkkOSyybUkNEeuMgeEQtts/jc7iTg8Jnb5I
YIWLUZ2xZ1cW1RoCjyD5bLJ9+u1yNJaQtOa2qwlrNoHUhpIjtpXE2YrKyCnWjK0oVPNdJ0tcCTvK
4KzhYJ1iuxhXLkcc54htn4yNjTuwd/fpvbt5E31nhoWGBzrze1GPPd8ITseDNR0PbldNBMeaTbZJ
WYv05zcvf35z+8ufaOhTaouTsW9FKw3yXxpsay3gkbqL8bEHVTTdddKUVqvHrobYVxbFtt8xVtVF
+ApsvPQl8U4NFRnaj7Ghoh7zZRn2kuN4ZFcVgk+nlRdTlTTf99Uwp0GkR+gxdty6hmQL8SNt67t2
ZUD7lyHBc+zq9UsKPeatwR9tdV5malpi/I5NFSTuaffswiM4uO1qarTNXidkEBdso5EctqE5kFwS
tYtsSXWMdNkMPh67Q9poAH7ItRTdpGr3uZaHDoWkKjyRpRkbsm7VSmfT9WplWahjwyd6SoHELwZC
p9LgmmguIa01RL5rElYONtA4xwuyZJcqlGxHV1u+AEmEuixZDqewhhQvaL4jJN85NOrz0CiqJj/r
3LETB7ZuKUV/3hLSs/VnLFzPN6KLg/Wqtgf3kDIfO+ZYY99YuUDCblf3HJEVSZWcTSslpWvXLgsy
DQ1Tipp4uvvESB6HhQhBeNQC7/ZCy7YWdzaRKvuWOHrQfGkO3ktp1FRXgUexThGi0KgFVPzuv6wj
iG2RPoNnQgPTJEngFigmYqsqOeKgvszy4li7Bs3jUlkZe4qr1BS6T5QRO1crIqMgtUjl1+SexL7h
Ah0xXiLkGB4wrhWHrqnG72STPaGrya/SdfWSMwSqtEMJsqKaeeNMHQSquvBSBUKSh7qWXkOS2PTj
E81tTVeQmqdAtFUfEhCOt+Oi1IzzFaEOJp+Itup0lhzxgxxMz4AhEidx+uxPyRRyCMPdB9LWy4md
lJGYqkN2C8Z3NIRIK4nfHGt06eyOkmKlFgk73gWSjU0cdRtrt+cb0QG+xHcyL+NSal6Nn999r5Hv
6DXZKuNSMWU7r7MPhSI5uOKIFq2iqmXpxTRq7R2zCCzNrS8aY3SvpLQSLTcicNx9n+yeE+8LPedL
jjfuTc9SBoV16jwaX5OE9ZSIbevQum3R69A72yL9B4kqMUySDCFhI8JTPz644t2CF4P9pWIrEo/1
ZGVWCCO2RHR0b2sL8fBEKd/L309siIyWfzwhl+a9KL6vG4+081wcdnzT4dgYRyocO3pUFxJis6mJ
4UsCjbeW7zrTi7s5ft9+u8hwCSpNTdhzqAw7v7pKyBRbPG7TLiJqqRcevfpH9AE8zk08wLU8AByx
tyOxMykx02+FN195MSku5kf5fcyijrDdFi2YmrV7f3Qceyl2r+pKUvcnV3K917/g0lQ87ngvGyK7
SEG4mmwiPAznQJ7IrEFj/Zp8OlTxT5tistlSX3+pjTGgZkKOmustEXRxfaRgLB/lZB0/IcV54RE3
sUPPN6IDfOmSpdI123dvIvWLAwVIq7yUlVXJnxMV6drlwa9Geq3ZvGNFRUZQiO9kOzZdnXcuNY8O
WRkVYmMlcbXSph08luc2z4kqzoiLibukax1fIPnjrMgTF4+lnUPjOCTLSjLOShq+LOTChu0frDgb
PCsQW4tYOrPSZRqPtWsWdDTeyZ4T7xOcHvPlSEKXBGZF79r6F2pJkB2Bh1/xiBsZtmJVm5EBkj9l
2ZY16KPtWJWQSZWoawnL34ujQrd+1R+NcABgmiQZfBOvbvvMNnZfwtmEXT9i24QQunv5h/iO7Vx9
JNfBjn1JlhaXapwA4uDqveaTBSGGUTzqPnnwPFZ+stUubld87Ia9pukwkdtbp8PwfCLXRFKxBze9
fZBGPPfQxSs9D+yq6jIhvl/klg1ETGzsyh93Y9maujAiXBZ34gGu5QEghf5r16h3Hdjz+qJorIMO
vkvWh6fHHO9bGnYBG79ix8Xsj9t0wjQvKXxz07wk037DA4aKrttJXUzvWI54Kh6Gy2a7eDWJDsm3
Gc/POH/2SMz3Sh3BHSuRLtk6Bw/Md5EZZ9yCqEj1riNx60/omucl9XgjOhbWNmzddv6BnbtiN/+C
65IrtLNxm8ftzrdkFbhiF8dp177kE7HZibjueeKpfjPCJQZnMCldELWW2rNv63ycKeJOnhsRaZcQ
V9xSJzNWra3asy8xej0eNDDNSzJ4LWMcD8TGp8VtTTa42Wyl3iHBU7vy5XN6TLyP9JivoQF8xraL
3Rm77TRuAGyBlZ3zrE6mEGnthVWJWrc9ejWNtq3wt0YMB+K4AQAwUEAcNwAABjcgSQAAMAiQJAAA
GARIEgAADAIkCQAABgGSBAAAgwBJAgCAQYAkAQDAIECSAABgECBJAAAwCJAkAAAYBEgSAAAMAiQJ
AAAGAZIEAACDAEkCAIBBgCQBAMAgQJIAAGAQIEkAADAIkCQAABgESBIAAAwCJAkAAAYBkgQAAIMA
SQIAgEH0f2jJ89kyBADA0KDfozr2vyRB4EkAAB4Y6LgBAMAgQJIAAGAQIEkAADAIkCQAABgESBIA
AAwCJAkAAAYBkgQAAIMASQIAgEGAJAEAwCBAkgAAYBAgSQAAMAiQJAAAGARIEgAADAIkCQAABgGS
BAAAgwBJAgCAQQykJFGKnEN7Nq1+a17wvLDfvbVuU1yyTEH1fIrq7EcvLFwRf43qRfLarF2Lgt/c
KdOhh6QvmT5YYdrv1V05diQh9Zq2db/uYsybYS/tylGhB4FSX0n9aeemj1e89HpYwLznAxYuevn9
TbFnK7Xtj6rOS961dc1LLz8f8PIry7fuScpTPcwFA8DA0P+rSjahurBn3bbEEu7UuaHLwoQkpbiY
mrhrTdrJNz7avMiZ091ZJG+81Fltze5VFnyxi4QezyEQE+h9YSjNpaSEBA7XP3AcB/UH2qKDu/Zl
qlv+ptWVRZnf77hYrNm68QUHYx4q2f7N6xIL6KYjFFeyE69knzgWvnHLEjc+AgDmMECSpD63Kzax
Qjx/+7pXpTzTJv8QX++Yjzfs3R7n+NkqL17X53FcX93yCeodHMcXNu5ADOFxF4bguc+YPy/YR0JW
nk3YsyvjOo102YkJMt/3/XhIm3cwxqRH3Klr1q3yQuditsRm63VXEvcc8toa6dw/yggA/cGASBJV
fOrAWaUwZOUCaVvp4XksXTL97LYT8dnh0mBbEvdW3v0oyzliETfzUFpBpZ733Ie7I3XRL+9WL/ps
+6JxpDGlytS4mNiMgho01t1r1qIAet+WBDJi97ZgK9LQG4r8KM97259XSdlUxfGPlsfRYZHTq48f
PFukpllCz4Blaxf7WJOoKZ3khNSsi7IyhY5mW4ld/MKXRfrZkve5EK1sz4p1Mrctf37HCxtuVMmh
j1fuLho795PtK13xY6zN379m9SnbqC82BvLaFsZwpqowISY2IauM4og9QsLDHVtSvPaP1e8dLMHf
di8N2I3/x/ZdHbtlimmnrjorYdeRZFx+jth7aeSqsN6JBV+68utv+fymi7EKW6w+eyEmW4/TU6v0
FOJRFRdyKo37bGcsDnS24qCgpQEp2cnXESrNyqrBRmvX2aivJB2IOyQrrdToECF0cHULDF4wz8uW
VJxY964xfXH41ojxWUcSjuWp+a7+ixZEBNrUnD1yIP5UTomOM9E3Ym1EkGPvDF4AaGYgJImqlGVV
0gJ/P3HHps538pFyT2dlXKyeYWtn2EDXZMTFS8NXfh4lQTqKy0EX2h6uOhv70eZTtHtQ5FJXjkp2
ImZrQQ2N3LvLli5ISiBCFm/4zpWvyv7HprjoaMHubS8YdYdWVxeqOc7hK0P5SHPxbEb64R2bEHv7
yik9P/McuykunFMFsiqtF1YHTWlWFd5Yk19YQ7lySEqdX1RD2oR3fuq01xI++jiuWOA9L9LfERWk
JkQnKdU015iiTejaFepNu9M5Qasi/bCwEnwx7jldN1bFzo8KXQKDl6z1LTiWkLJ9O2n92Tsmc1Kb
t/P1j1M4i3d9NcehCxkl+fx29UBRph4a28qaRSKqprioxvg3z9GgR4ZSWDvZstF17NqqKCvVIofO
tUBVndj0cUyGpvlvWlEiO6ni+od42bbmVZb80ce0KSudLGVrYcExYU1umclhpr5yKmYT2+qrCDew
wYC+MBCSRKsrNDTBHc/v7FhhC/ks/PK+rm32aiCWR2Tkq35C/M3Q1Nv6d6lrJ+Mz1BMXb99meg79
vKX7169IrOw+Y0IyZ5XJ9rEOfjXywvnojMyKYFtH/DfbbdF6t+bD/EOCZ8Z/sD7p1MVFU3x69qRw
xG6ORKasUE05c7RlORVovKeTujivQBXqYK0pkF1D1nNcrDuKhEqWnFjMnr7xE0OnCWfnJ3XZ9G50
hmknaeXobMsnSI6zm5erVdMZpqeY6732k3eMpwR52VDLPz1/rEjl5dVHVw+F7ZSEXEP1EhNDww1W
KkVpdabqJjhEc1nZhm+GbHVqLfZyd7yEmtT9e0x6xHYKXxsR7iVAFUU5+RSv/YG0XVBU1AvsrF2b
9hbRSF+aWzV+7rq1YcTJ6G2JV2hUmXUif4GbFxhKQB8YMPd2L2E7e0uEXe6hVFgCaKsw15buFcfO
y822J0mycnSyannmrIU8VFSpok3PG+68JMYnnsi6dl2tbzqCIGrw08jvsfNGcl2kNiheVqAK5lXn
lVI2QWEBF2MSLhbrgsiqi8U0z8/ZqmMCuuuyPDXp5OPY3GklhS5+zuyMKtQzbLGHpPkUjo2bHSu9
WqEzFZDjuuqHQ6vQfaEqj8V+tPWUAl+cQ1DUxlCH+/VMMV045PFQaappdJA1deWaZYHGGyTxCpV0
OI7lvWiBvyOPIn0d9hUZfFU8r8WLvBz4FAoUJ14pQkhTU42vgN2LUgBAEwMhSQQPD5nRmuvNctAG
nUKlR4TNWMPIlPFNzuHyumuw+N1OERx+m3csyRb2MKRF4oPbpmU4kqKwCcBGqrw9H207gaRBIQvC
HYVWHEKddWBnEk3ffxSctJI4W1EZOcWasRWF2GMyWeJK2FGJWWVqDtYptotU1KlfQmmxDchht30Q
CQ6bvN9YHD6m9VJJ44ei+zJMr7sYv23T3jydQY9CN26L8Giyr0gOn2uqblrbkqBOZ/pGsjmczjdA
V6My2VXc8XY92DhcxjKOEwAAEABJREFUK5OFSLKbLo4vMHUMSUQ25UjRCAD6wkBIEn6MXYUoOeds
mdbLtd0Tqyo6J9MguxnjDdpxv8bKwZ0LWq1qM9OH0inw0973QWttcVpmJdt7a2TzSB9VUtzbczl2
ruM5xwuyZJcqlGxHV1u+AEmEuixZDqewhhQv6MJ9S3I4LFzUtmqCvTsD+2xSinO7tkX/WIYzYXsu
3rxxzsQ29c62E1shGXZXqYsLa7RefA7SVhdVmurV2nV8F/XJtmp6Z2hKK3RI0p0qYd0xaFEbSWs5
EqY8AQ/IgEyV5EhmhLsTimNxCTJ1m83qnH37T6tZU+cFOPTC5UnyxR52RI0sr2XKn7Yi62IlehBI
AsMhm58dbVX62Sq6lxqBi+FIKM7+lFyMHLyww5609XJiV2ckppYhrFZd9PvYY6XOPG3V+eKWa1eX
ZJW1UVYCm0yUwQmN+geqKnnTB5uNeoRsfReHienivIsyw6ek2pAHx9E3aKLRjqk8dSC1sKa68MS+
NIWxJJOxu7rzFeDuqpfY+E1/ftf2PamFKi2lrbiQfOhsiRYBwIAyML4kclzQysWZq/cdXPNB6dxQ
f4lpqmRySraS5xu5LNCmV84FctzMRb7JGxKid7Hx6DJJVaXvO25QpPt2gTphGDjjn8qMz5jlOMNK
W5Yeu8vgfO1tMtzxXjZEdpGCcDXZRDg1B/JEZg0a6+dq1dWV8KWh4ZKMuOjdVlERMx1R6aHYmF+U
CAmar4ttZcemU9NSUgXe1iQecZtod78i9Dzipr2WKWseGqvMiN2Q0bJn7NzPdq90JnFNLg0+sR6P
+mvOb/9gactuh+AlIV3eC9IhLCJCtiUOj/TrihI3f5Bo2sybsTnQDwHAQDJQ7m3D1MGvuAd2JZw4
vO/8YeMmtmjqwnXLlnrZ9kqQDPD9IrdsIGJi4zb/gi0AwdSFC/ypA+c5BNFXfynfa1lUxJ7YI2te
jMVSJPQNXfVG2Z59vfwliqEfaoWKrttJmwbXOOKpeBgum+3iJeja2uOMW7DxExQTm7D+7Th83RNn
LF7heTC2rHk322Ppykjt/sRdnybq2s1LGjj4Xou3bOXu3HXkfKXJu88a6ztn2drQbkfoOc4Ltn05
uXVekvEUqasVjOgDA8ywm7k/9+mEwkrNVE8pehw0zYdc+tnWeeNgEAcAmM/5bJmzLbdPpzzuSQA9
o8o7cqyK72iDR+Uo7ACK33+JlK71swE9AoAnFWZLEvYMy47E7lUavxK8ib6RGxcHWYMiAcATC7Ml
ie/66ra/vYoAABgqwBJuAAAwCJAkAAAYBEgSAAAMAiQJAAAGAZIEAACDAEkCAIBBgCQBAMAgQJIA
AGAQIEkAADAIpv+gBBhobut1N8vLb143rPsyZqztGHv7kSxYLRt4bIAkDV3uNjae+z4+91hKh+1T
Ql94dsFLw82gbQCPAWh2QxRV1fUTu3fdKC/rvOtC8k/X8/OeW/X2aCtrBACPFvAlDUXu0PTxnX/t
Uo9MKK9d+3nH9nt37yIAeLQMrJVUkC37zy/HVbW3qHv3EMAYRtapSK2652NuVpT/8Lc4nsd0BACd
YLMsBGN4tgIOm+jnR3sAJenKf3OSfjhI6G8RDbqRjRCygincu3dvGP7fsGH3PVKfl/3i2+8PGw6m
NNARvV6vVCr/c+nas27j2Gb9qUoD2Noyj5/AejRSqx4OesQkDFrUCz3CNNRqauUPFhMGeMJhsVj2
9vZPP/10paKfo9YMoCSpb+mwfYQAhtGnPvSNonwEAN0gEAgUN9SoX4ERN6AnGimwcIFHygBaSbxR
bNocJt0xj1512prgj3NEANAN2J0kfIqH+pUBlCTv4CCaNeo2h3fXDBbwZxDD7g2718vO27BhfHsH
BACdwO7t8vLyX3/91VbYz7H9BrDjNvEZj2HDzWASAAMha5Uj9bfue9got2cys7IRAHTCNAng2cn9
PNyGBtqX5OIpdXlMcSiBHrhD0wkfva+6fr2HY3hjx/5+zYoRRJ/DnQNDif43NWDKyVAEC81zK942
GzmyuwPwrpCVb4MeAY8ekKQhCt/O9o3Yb6aEvtB5l3vILLyLb2uLAOCRA5MAhi7Dzcx8Fi2ZGj4H
FicBmANI0lAHC5BoogR/EAAwAOi4AQDAIECSAABgECBJAAAwCJAkAAAYBEgSAAAMAiQJAAAGAZIE
AACDAEkCAIBBgCQBAMAgQJIAAGAQIEkAADAIkCQAABgESBIAAAwCJAkAAAYBkgQAAIMASQIAgEGA
JAEAwCD6fVVJ3cWYd9f/qOxmL2vqhj9vCRR23kFVZCWf1dgGzvCw7lXQN23WrsiP8ry3/XmVtA+r
sqpSt0ZGV83a8fmrkl6eRV2JfXf9sXFRX6/x4d/v0IrjHy2Po5f+ees8G+YErlPJftoTf6ogv0zR
FAtdHLH3swWOLQWkamQZyalZl2RlldVKHY3YPJGtNGBxZGjzjaAqzybE7TuVU6JBVk7eYQtenTfF
quls3cVd768/TM/c+tk7Xv0cXxAYsvS7JLHHL1qzNZA2fqcqj8Xt+kU/dUVkuCPb2IwJnh23y9O0
FRkH913zl/j2UpIeGRw7ZxeJDWewBsek1PkZp7PLut+vydkXezCXbtmgU8sL0g5skBWu3bEmyI6k
ipNjNiUWkOKZb8ygjiWf3rtdzfl8S5hBc7X5x+OS5LyA1UtAj4D+o//X3uZYO7tZm75SvGI28Qtt
6+jqIR2kK8yTtiErt4WgwQvHznX6c84OjtySpAOnK7s6giQIK9fQpaGzvGyo/Iy4XQfO1yCkzk5I
KvJe6aTOl5XQSBgSsWyRK2WnPL8hozTrmjbMhk9VnYg9UkBK1y71skIA0G882nAAWtyOY/en5uFO
BMETeyyKWDnPlW/qT23Oxh2LxDWvJBqOE8/f/dmrjpqcpOSUsxcK8uVqmuDZOnsvWhoRMq434X5V
+WkH9iVnysrUNEs40dUjMHhx2BR+s6VDa6vSY48kHJOVarkuIYvXRvrZGhM1dev8VwZjcyDzilJn
Gx7z1QIU39pxazpg7QvUsSOZuUodgU9f2nJ6p0Jc2LNuW7LWa9W2FUHW97kWbXHazpgDmVd0pIOr
/7w53sV7NqW26S1S6pxDsXGH8krVesQWTA6JeCfSy6pXhhtp5bfkfT+cgiL5bMLpSrrTfqF/1N+C
+OymxPxCI6qzzu8uwl/V1WoKn6el8DkkhzAcQBr+xRtoiqpJ3X8gl568YrG/HURXB/qTRyhJVFXy
pvd3ydhTw5YukbArzyan7N6yQfXJ1khnvteStW/oo/dWuTV18VhW2NlB6SrzFYRjwOIwAakqyjmb
lbL1Uy352ftduaLa5VPx0+bV+2okQeFrw8fzefhpLK2msd41+YJo+YlN2y56zZi10kuXlbz/xx3R
HCEuA6dlb+xxj6Urt28RIS1txUElHVI3HJAWFLly90aRVpYQHb273ektZag+u3Pd7nRyRtSOCB/c
FdX2dC1URVr0ut3nSWn4ihkuHOW5pO3RxRqaM645LUV69MfRabrxAcEr/cRU/qnEw9vWaddtj/Iy
XJE2b+frH6dwFu/6ao7DA4kDh9/OgKWoJtniWQtJrGiOYiEqun42LdMPUcfy1AiNdbQhVLI9+7Kp
iYuxqoIgAf3Lo5Mk7GdNkJHeUZ9sNGlKoJcH//31SQnpIetC7Wxc7LgcQt2ui0eOm7NxffPZfkFh
wW7r3o87llcTKOy5p6CtKKpB4pmREQskpufF1aP9AbyQNVtXuhpExM+Vp3035mxG6SJnt2ZR4QVG
rJ1n3Gt44qnO6dvOi1gW4oyTtgpcsixLtqn96QbDojht10exF61Dt2xc4mYSQk4P16IrSDpykZKu
3IHrwVBgfy/xX5Z/erI5Z21+8j/SlOMXftYkfLjeHLetiUlInCd91bGfBYGqyDgQX2b4xpYuCBMb
spMuWDa3LObwiegVJwyV47l41TxB6b5dp2tE4VHBE3tjsgJAX3hkkqS7npWnIMVLJC02Dnu8n6vw
cEZmsSbUrkvDBw8GnUqIP57TOlqE9aBKpUVWPT4JHGunsWRGSsx2FBYcFDilU69K4OIlbtpGcsdL
bAhZlVqLTzNt4rr5iXtMXjDesWVAjeA5ctFZRZvTkVaWHB2fcV2yeGvUCw6cXlwLqSiQKZHjC24t
fn2+2FvKPZll+kNXevaCgnAKD2kpFWkl9R1Pxl6SKSlcEo7rqh8OrUL9gLb4ePS62PO4eGzX+VtW
BJl6ZCTPZ+XnPpHqygoN4tvY8klt/v71x+TC59bNd9Th7uSBQ1kFNYiH+5uLIiICGTTUCAxSHpkk
UVqtHpFsdps2S5JskqB1Kprq6gRsHWxad0ArDfJfGmxrLeCRuovxsQdVNH2/nEjHFzbuYMftSji4
/dOD27njfX1nzQsNkgqbciYIHqdtGfA/bQpAsDg9j651ON3wj771dIq+npVxnRbMCvNto0c9XgtF
Y58NyWG1qRk2j8NqSdFQb7Q89pVFse0LMlalQ/0Gpco6sOGj5FLaoEcR29Yt6DBJguTZOhqH1ahr
KbHJpRzPqKWuurPbo3fLdLae899gX4o/lbh5O2H9Sa9nVwBA1zwySSI5HAJpNWothZr9zFqtRkcT
VibXaUeoyrNppXhAZ+2yINP4HaWoib+vHDXBcQxYtSNgFaUuyco+mXRk17pC6qtP5vSum0Ogh4Ak
XBatmVURt3PTNnLjumVNo+M9XgtJ8LDfTKvXtVaMTo1lqHm3QZ4IQXjUAm9+u/KzrcX9ZJJQJcd2
b9qaocBfrTxXblkZ6tidrFCVxw4k5BJT1yzx5lOZZwt1iOUdGfmqH3lFVbj2cNl5mWKJBLxLwEPx
yGZvs60kYjZdmC7TNNsU6oJUmRoJ3RwNM5WwmUDgobA29hLJwQM8RIvtQFXL0ot7K0nNSfAc/IIX
z5MKaWVBdT/aFD1nauO/9pNVXprEjz7dk6Vu2tbDtZBCF6kAFWddrG6+eFVZpkzTnBzb1m/KWFRV
ggcHpa5ubT4O/TOBS3cl/tP1Jj0ixLOWBlhpyy7K8gyfYnUH65WqzorbJ6MmLogIsSFBeICB4dG5
t6285ixwz4uL3R1HhntbI3X+8X/8ohn7YuRMo/FC8sdZkScuHks7h8ZxSJaVZJyVxNVKm3bwWJ7b
PCeqOCMuJu5S67BZD1A1x3ZHH0MugZ5T7XhIW5UZn6FgOy+we4QdClIYFPURit4S89GnaMuH2Fbq
8VrYLmFz3FJ3x0UfIA1zfLC3e39mDfYkNyXGkYYvC7mwYfsHK84Gzwp0teWjGlkWVnaPtWsWYHPm
PiNuVGXSpyu257XR8rK4NxbF4f87GE9BmgKDsWOELkvZui2l5cCJS2N3vGDbmqY6Z9+BTK14/soA
Y0bYFejMzpBlxu77RwXr0jE5QuKpLb1jAHhQHuEkAI7zgi2f82Jj9+/6NNE0L2nFJ6Z5SRjSbsaq
tVV79iVGr9fQpnlJ0gVRawuXTssAABAASURBVKk9+7bO34t7MdzJcyMi7RLiiu+bDcm2cxKiUznx
F5Jr9DQbO7ODo9bOedTTZ0ibFlWiNn64yq+nayHtAqK2oZ0xB3auT6YRMTZgwYKA4/vzWc1OLZ7H
2k9iHA/ExqfFbU02eHtspd4hwVOtH6nXRitLjPtFOfbFlc1uJtI2cEWUdh92bx/ci93b0vBFEUvA
kQQ8NMNu5v7cpxMKKzVTPaUIGDi0hf9Y/XEKP3L3tgCYGA0Mas5ny5xtuX065dHO3ga6hFKcS8pQ
W4ttsV1EqQuOJSSWcP0jpaBHwBAEJIkZYM/x7gMmnw5h5Rq0fmkE/JYVGJKAJDEAUmiYjrgSAQAA
S7gBAMAgQJIAAGAQIEkAADAIkCQAABgESBIAAAwCJAkAAAYBkgQAAIMASQIAgEGAJAEAwCBg9jYw
CLit190sL7953RD1acxY2zH29iNZsOrAkwlIEsBo7jY2nvs+PvdYSoftU0JfeHbBS8PNoAE/acAd
BZiLqur6id27bpSXdd51Ifmn6/l5z616e7SVNQKeIMCXBDCUOzR9fOdfu9QjE8pr137esf3e3bsI
eIIYWCupIFv2n1+Oq2pvUffuIQDoCyPrVKRW3fMxNyvKf/hbHM9jOgIeLWyWhWAMz1bAYRP9/GgP
oCRd+W9O0g8HCf0tokE3spFCANBr7t27Nwz/b9iw+x6pz8t+8e33hw0He/+RotfrlUrlfy5de9Zt
HNusP1VpAG9k5vETWI9GatXDQY+APmLQol7oEaahVlMrr0TAo4XFYtnb2z/99NOVCi3qVwZQktS3
dNg+QgDQd/rU0b9RlI+Ax4FAIFDcUKN+BUbcgEFPIwVm+JPDAFpJvFFs2hzmswEPRK86bU3wxzki
4HGA3UnCp/p5kfgBlCTv4CCaNeo2h3fXDAIOAn1j2L1h93rZeRs2jG/vgIBHC3Zvl5eX//rrr7ZC
DupXBrDjNvEZj2HDzWASAPBgkLXKkfpb9z1slNszmVnZCHi0mCYBPDu5n4fb0ED7klw8pS4QhxJ4
IO7QdMJH76uuX+/hGN7Ysb9fs2IEQSDg8dD/pgbM5gAYChaa51a8bTZyZHcH4F0hK98GPXrCAEkC
mAvfzvaN2G+mhL7QeZd7yCy8i29ri4AnC5gEADCa4WZmPouWTA2fA4uTDBFAkoBBABYg0UQJ/iDg
SQc6bgAAMAiQJAAAGARIEgAADAIkCQAABgGSBAAAgwBJAgCAQYAkAQDAIECSAABgECBJAAAwCJAk
AAAYBEgSAAAMAiQJAAAGAZIEAACDAEkCAIBBgCQBAMAgQJIAAGAQIEkAADAIkCQAABjEAEmS7sqh
XR8tf2tR8LznA+bN23RW1WafVhb3SoBhe/vPy5tSewguris5tv/z1W/NC5gX9rt3P4r5KUfFrJjL
VMXZPR+9+4rxelfE5186diQh9ZoW9SemLBY1ZVFYcmzLvBfeP1LRbT1os3YtCn5zp0yH+hnqSuxb
Yb/bfk71AOfqrnSsGd3FmDfDXtqVo+r3vAaIPhSpL7dAfW7T68+/sDW9fbKqs9sXBbz8UaoCDRkG
Zu1tSlealVeq5Y6VuqLsvA47OY6hUdu96NaDFemxu1Oqnac6drPAO6U+t+vjzT/qJ78YuixMgFRl
OTjx6gAPPnOC6Kpz9u1LlAlmRa72duTxrFnnNyUkcLj+geP6LxJo+yzsbDjFNi4SyqqHOuCLXST0
eE7/xxTi2Dm7SGw4D1D9lOZSUt9q5sHzAgYnAyNJpDB0299C8RdV1uev513qsJcjnCgVtvxFVVTt
r0Zs6QwPu67bnUp2YM8xevrmz973M53lFzQPMQtKX1OtY0sWLAjzM2gEVXUe9TcdssB4RWzx6ukM
juMLG3egAYC0DVm5LQQ9Eh5lXgAjeOwRSqiarLQCHdc7xNWq6/2K84ey1I5zFngJe5mitvhs3K6E
zHy5miZ4Dq7eYXMWh7nyDR2Edz/Kcn0nyqsk6cjJs2XITuq/aMliP1ZlasKBQ9kXS3Q89+BlUYt9
rMkui5GTlJxy9kKBKVlbZ+9FSyNCDK96qvjImjcOlBoOil36XCwyG/8bUen/KvCfu5cG7Mb/Y/uu
jt3ixzcULC1u15H0fLnOUDCv+Wsj50iMhiF17R/LP0jhL4hwLEw8JruuJqZu+POWwDaq3SGLFgin
yK8/mWNHUhXHP1oeR4dEequSE7PK1JRhe1B1bORHed7b/rxKym46ICxyevXxg2eL1DRL6BmwbG2b
i8UXuC92Z5JMQQlc/ILnh3FTPopVL/ps+6JxnaoD91zeXX9sXNTXa3z46P4pt96Ya/9Y/d7Bkg41
M8W0U1edlbDrSDJOgSP2Xhq5KsyZ0ykvQ/899ciB+IycEiXN5o6XSP3D5oT72XTKqe/3Wlt1IjZ2
f2qeQocInthjUcTKea781haVtjPmQOYVHeng6j9vjneHvjKlzjkUG3cor1StR2zB5JCIdyK9rAbG
rFPlpx3Yl5wpKzPU80RXj8DgxWFTTL2FbltXJ/CRCYcyzssKS2v0BFvg4BW8ODLUw5ophujjliSq
KjO1jLbyDZLwuj5AVZiZr+dIdenR7244W2ZUGWl4ZES4l7DLKtTmH9mw7kAJRxoUOceNj2+hLDPr
mjrE1XTb6JqMnZvK3EKCI9ZSF5MSEjdvrQnglVSw/MOW+lOylPjkmBgb2y3Btp2TpnSV+QrCMWBx
mIBUFeWczUrZ+qmW/Oz9QCFp57t2Kzdx1+50MmhVpJ8VhxhJV/E/353OMf5JIoIv5psKtvpAAd91
Fi4YR3Mu6Ujs6i30Vx8taOqu0rrshAPa4GXbvpzMoXUcbtvMO2ZhKB5Vk3pg57G2JaQLkuKowIgN
X0v5lJ7ALay6wyXgAxKIkMUbvnPlq7L/sSkuOlqwe9sLxovVXYzdtuGwYvxzi5d4cbWyjD2bChU6
ejzqHT2l3AaOTejaFepNHWvmuum+fFToEhi8ZK1vwbGElO3bSevP3vHq2CRqUnet35xn9dycZYts
rPgEVV11XUthfeiyJfThXlNVyZve3yVjTw1bukTCrjybnLJ7ywbVJ1sjDbJIVaRFr9t9npSGr/B1
IavOHdoeXaGhOeOar12RHv1xdJpufEDwSj8xlX8q8fC2ddp126O8+KifoSp+2rx6X40kKHxt+Hg+
D2ddWk1jN1UvWlc7dNVl17XcqfMiFvBRjSzjROqBTdVo+7Y5Dv3nZXgYHrMkaYszTlyhhXMDXLq5
gZRWo6aQOiPxIA9X9woXsiw9PjlufVHBhs82Bnaym3D72HekgB+0eccyD1OCgQFz2h1BuK1cZzrR
X8queXl3Zr7z5q9WGg/2ciGVa2Izcqpn2HbuQnLGzdm4vvkPv6CwYLd178cdy6sJFFqRQgepwWWT
yXF28zLaehQ7l0+QLX8atlQZCsbxjNqxxt/4OvL3c+Ys35IYf2HmRr+mSyecF0ct9jdm3bEyOmeB
n8/qZDK1vd/ULnjlyoCJhoZleJg7O9cJyRysBYaH0Dr41cgL56MzMiuCbR1JClsox6rGzv1o60pX
w9mBvh6On67Ynod6TXcpd7gMK0dn2w41g0yXwPVe+8k7foZiB3nZUMs/PX+sSOXV4anW1eSXUVa+
ESvneDQ9PFN6LlQv77VK9lOCjPSO+qSpRQV6efDfX5+UkB6yLtQOq+2Ri5R05Q783XTjXP+y/NOT
zYaSNj/5H2nK8Qs/M+mX4VzHbWtiEhLnSV917Ge7Q1tRVIPEMyMjFkhMKbt6mHb0pnW1wcovYqNf
8x+BAbMC96z4KO1kRbCDhBHROh+vJOlKU7OuI/H8QHEPAk1hTzghjtj24QLjPfaX2ny0PDYnSVbp
18mcUeVhk0oY6NedwCG2q7+kSchIkmvFR9cl0vFNB5M8awFJ5V1X0agLrxZVIzuVEH88J79M0aID
tlUqLbLqzbvFaOvx/IKntpjHHLG/l+DEWVmpyo9vTIFw9HR7OON5rNTLtsfCWDk6tXQo2NZCHiqq
xBeLSG2xrFTHnerVchdIK4mnA1HY+0HN7lLu7flssUeLmcyxcbNjpVcrdBRqP4DBtnIUk4dP7dxE
hofN8Pcad5/hjd7ea/p6Vp6CFC+RtLzh2OP9XIWHMzKLNaHWugKZEmt9663hi70l3JMy0x+60rMX
FIRTeEibqpP6jidjL8mUlKMN6lc41k5jyYyUmO0oLDgocErrve65dXV+FrTX0uMTE8/mlVRqmkeZ
WJXVOgSShKvyxFk5MXGxv2P3dcEh2XjIyE7aUt2ktau3I3Gp+loNhTpIEqXV6SiCY83qrq0SHDa7
ZR9J4q4D3tJ6MEkQiKa6ehDxy3DTugNaaZD/0mBbawGP1F2Mjz2oomnUK4wFQ+pfPp3/S/sdbKGu
KTuC5LPJh1EkEl84m+z5gHYPsWEkjjJcLZvW4mojeG3kjDRWVG8lqfuUe5mA4b60pmb8UHTn3K1C
1mznJOyJTY7dkBzLFk0NDJ41L8DHjt1tmr2615RWq0cku23dkSSbJGidCh9AYyOdtOa2uTUkj89q
/m48l5bHvrIotn3uY1V9n3thyKJT86NMPVNDlZKG8Qo29pMe3P7pwe3c8b6+s+aFBuGRovu3rrYo
0mM+jc7iTg8Jnb5IYMVno+qMPbuyKMZMqnmckqTKzzhfQ7gs8rLt/kkiOWIHa3QJN+7WYwjTV7KL
g3HDolXVeqoPL+jeQFWeTSslpWvXLguyNm1Q1MT3Uo5aCoZ4XktXzms/+E1yx7a+xPp/tL6XGJ5V
mla36emZNJR5kLZ+S7b4LcHe6JyzaSnxB6Jlyq1fRUx8KCcIyeEQCPsHtK1WmVarwU5i7BYkSYNS
U1h32jQpnbbl1pM8DgsRgvCoBd4dLDprsUFXUe9hG5ROp6lUUajVWKZ0Kg1l2NW0heMYsGpHwCpK
XZKVfTLpyK51hdRXn8zpVetqBtsBWZqxIetWrTQNICCtLAv1oS0POI9RktSXjsnUbNcIL0FP8sGx
8fYSJR+TFVSHOhj7U5Sq8HwFzXZ07qLHxHf1lrDOy84WqFw9+tW7SHJIgiRaXqRUtSy9mEbdZoGP
JPALttX1ynf1l7IuVlSRdi+4dT7rcT/8HEfpeHZWQVaZ1svVNM5Vk59dQtO2qN/pVDMPBsfGI2QB
u0KWmYQ93OjhJIltJRGzD8vSZZogO9OYibogVaZGQjdHLraeXCQClJpXoAq2Mr2NtFXni5UIOZvO
tfWbMjYprUTLjQgc93BvQdLWy1X4/anzsqolkuakKGXOWcPgj3cHS5DkOfgFW5HXzmVnF+AOl1eP
ratTRlhnST7RIrAFeJwR0VaIKQyUJGmrr5Via0VViO1ebXXZpSwejySs2ugIfqpPyDRs6YypHR0o
uou73l2fxI746jOj84jtEjbH7djuXas/LV00w+TePq8WhS/y6qISSaH/0jkn1x2I3kQuWyTlUZpK
mSyz2mnZxhccHqq9YN+Kq5U27eAqvPBnAAAQAElEQVSxPLd5TlRxRlxM3CUd6laSSLaVHZtOTUtJ
FXhbk3hcaaIdLtiSE6tjN7xeNj0kwEciIKiq86nZpZzQDQMwNNNXSGuvBSHJHx3eFWMdMQt3oquz
DuwrHJAXZxc10/uT1edidhxUiaYHetnysUv+QuKxMsJu8fiHHiey8pqzwD0vLnZ3HBnubY3U+cf/
8Ytm7IuRMw3NjzQ0v9TdOzdxiahwF1KevmtXYolp/MAARxq+LOTChu0frDgbPCvQ1dYwhpWF1c1j
7ZpOo10dGnZHOJI5rwZkR+/9dH3FjJlezlakJvPQkZRc9tT1c4xCQ9Uc2x19DLkEek6142FlzIzP
ULCdF2C1Isk+tC6OGPs9diYlZvqt8OYrLybFxfwof4wWemcGSJJ0lYe2rz8sb/rrSmL0+kSEBLO2
G+bIGDdRNVmnLhqnI933gSTtAtZu0cTEJKTszktBLOFE38iopaHSrj0I+L5u3sHdE3MgZn0yrmie
rc14L9+HH9zkSBdEraX27Ns6f68eDw9NnhsRaZcQV9zd4WyPpSsjtfsTd32aqGuel+QYvOUr7v7Y
hJNJsae/x0UTuHh5zQwRM2Pgle0WuW4jGbtz37YNWGrx4OaiYLQvjej/SdOda2ZKr8/FLwYBcSgv
cdcphZpmW4ndAldsXeTbD0PXHOcFWz7nxcbuN5bKMC9pxSct85Jw84vahnbGHIh+JZlGxNiABZHP
pcVltZzM81j7SYzjgdj4tLit+ABsOEm9Q7Cnue+uYvxCjfqM7RgXl3R81y/4eWHxHJznb45c4mey
3Ui2nZMQncqJv5Bco6fZuP0ER62dYxqiJXvfunAua9eodx3Y8/qiaHw9Dr5L1oenxxxHjGHYzdyf
+3RCYaVmqqcUAU80Nalb10RX+e/4fBkzRmGAQcr5bJmzLbdPpzz22dsAI9Dmp6XkE+PteCRJaatl
ibHZWsnSWY6gR8CjBiQJMELqCpIOxFWaPEh4gHnxxpXBtv3ebwOA+wGSBBgw/Eb3uxcQADxuYAk3
AAAYBEgSAAAMAiQJAAAGAZIEAACDAEkCAIBBgCQBAMAgQJIAAGAQIEkAADCIgZEk7bX0Q0dO5KvR
w9I57FdHVKlb5wW/9Y/8fo9W1oz22omYLW/8buHzAfPC1qXVoCcRqurI8oXzVh+v6ddlUqiK4+te
WLjmUFW/pDpgYen6xH2CuPUx1h4Do9Q9fgZm9ra2LHlfgm6R1F/Ce6jfJPQ97Fe/U3P2wJ4fy8bP
jYjwsuFZi3gIALqjz7H2IEpdZ+AHJT1DqSoUFM81fFGwz2Nf1ghgOH2OtQdR6rqg/yUJm+vrX48t
oBHa+97svXgDMXnNn7eE2ZCG5WIP7InNuFipoQnWWK85y9aGNkes7So+l5Ta30XYL78ulYFWlSXv
OmIIgkZxxwcuXrsyoGkZHVVecvzxdFleQQnOlDtWIp0VuXhO88rzuNMXGV3lvzKYOpaceUWpsw2P
+WpJ6xKF2rydr3+cYuiqyTfPzUCI5b3hy42BvB5ift0nweZFP7y3fb6qZb0n3Gla926cNnTrDuOR
3SZOVSZ9uiIWLfvqw9CmaAXUlV3vrk9tinF236ybrqnrIHft6b7S7l/+LhqE4uKhIwlJWZcqaaH7
jFfXRvi3RlvQXUmK2xWfVVpjiIDm4jdn5cpghzar3CfExCZklVEcsUdIeLhjS4q6nJh3N511bg7u
ZqT67KblO0r8Pty9dgqn15fTHPHNedlSbnp8WkGlHvHaRpEz1ViPQdxarvJBYu196HLsgz5ExOtD
rL1BTP9LEmntuTKqKiY6WRsYuSoEKxHBthMY9Chp25rtMjRxxpL1Up4270T8gQ2rNVt3RLjxu4nP
1U3Yry6g5cnR2229ZoSv9aXyMxIP796gRds3BuBTKK2ioJqyDVwQtIhFFcvSUzNi12nIr9aFtjwV
tPxE7HGPpSu3bxEhLd1u8VyOeMHGD8fG746V2cxfG+7BZ/MceT3H/LpPgghZSYOn8rdlJuUtljYt
94db/Ml85GLS0Psm3jM9Zo16CHLX/rAeKu0+5e8MRRfEb9/p6BW6KDJIm5cSfyJ6HU18tdIUJ/JK
/Jb1e8usfENXRopRcUbiodj11dTWbcYlQLXXEj76OK5Y4D0v0t8RFaQmRCcp1bRp5R22S4iv7bHj
KVkKjxDT8mZUZdaJHK04PKSLirpvG6Brsg4c8pq/8vMonNGhXTG7tu9pjiJ3nyBubXiwWHs1natr
gGLtDR4GoONG8hwkYjZJIDsnN2mzfquy9u+TUe5Lm+vXz18qXLP8yP6zwVvCuN3F5+J0Efara3iB
K7aaXo+Bvh5229Zgi6nYa5mETdoFvLMloOmgQL/QedJNr8eezKoKsmt9sfACI9bOM6453VHw2FYS
VxdrFkFyXaRTTKsaq7J6iPlF3i9BvMV5VqBNetLx89XSIMPbT1dwLKOUI43yMoRs7TGgGOoNPWXd
Q5C79m/+niqtx/J3jXVw1BaTAWW66QkHU0M95o0jqy8cPFTEe+7DrVFT+MaMvCXbV25ITMjyfd+P
p5IlJxazp2/85H1jcDd/P6nLpnejM5qS5DgGzJQcj0vKqgw06VfViaRCJFkc1NUCT71oA1zvyMg5
XoZzfRZFXMr6OL0pipyu5yBu7bN5gFh7VOfRkoGLtTdYeESTAFT5GZfULLew1mAkpJ3U35EuzSpU
m+Jz1ZzauSnuyNlrqgcZnuG6tI1BJvWyRcqL2Lw1/Km+cixu0/I35xkHQZ6fuyNTra8p1rTJhOvm
1/vVZnWmmF/eHWJ+6QozizW9S5DtEBLsgvJSzhrHoVR5J84qhV4Bk617mXjP9Ji1KcidtPsgd630
UGk9lL9rhG2iy5HW0ql2qNLQbUGq4uwCNdfFr9Xy5Us8XdiaS2fLtLgqZHlq0snHsXk4gRS6+Dm3
Caxk4xPmyik+frLY8MBri0+lVxBuId2FurlfG2CL3Vq0jMMdzye0xihyWMSNQdykHYK4oYeg77H2
lMaIeMgUa8+lY6w9Bq2Z3V88Ivc2rdVpkf785uXPb263nZiooyhk25f4XF1AsPhtBi1IDssQOklF
U/gtlLR7w/Yy2+d8F4SIrfhcNqpKidlX0DZGGMHi9GHAo8eYX71LEGtxqJT9l2MZJSE2/Kzj57Wi
oKauUy8S75kes75vkLuWAyt7rLTuy9/l1RKc1mAYhuvhGXrTxoBMhn/b3TjDtXOM5TRUBY047arC
ENmpzQNo6kKeSyqc7yguSMpQ8L2WeQkf4HJQhyhyqE0UufsEces7jzHW3uDhEUkSwedyEGvsGysX
SNrfEo7I+E7oJj5XL7WC1tRoWwMZUiqN4dnDTwKlzEnNoyYuXru2OT69ik7pXDbUe3qM+dXbBIWT
wzx5H2WkZLnaJuVRjgtmNq1v3XPixlg37QJu0TTVMbYl0VPRexfk7v6V1l35u0yN1rbNkdIpsNYY
H0tjoMd2Nw6LlFprKCdhqAoWPrjt80bjR7Pt1Zq6kMeOn5dNSTcEJgvoOl5Q79pA19wniNsjZfDE
2ntYBqbjRrI5hpdh6wa+o9dkK/p6MWUrcXWTtvk4tp+4ZIzPNd/PhlYZ4nO1C/vVE/qC1KLm6WZU
pSyjhBa4SbHjkzB8yNaXXI0so+Ch5m8aY37RhemyFrO/TcyvXsOXBPjbadJ3xSZcQS6t3Y37JM62
FrApRWl18yNBaUoqetmhM+VqCHKnMAS56/m4+1daN+XvGoUsq7S5JWgrsnKqCQcvMb7rHDtXK6Lt
jTNmpCPGSoQcxB4rdeYZIqa1ZKwuySpr75UxdiEpWVxMwnlKHBTixHnQy+kW3FuUCFBFXmuNNQVx
ewwYY+1pDLH2mjY0xdpDTxwDYyWRgrF8lJN1/IQUO+rwiJvYgS99NdJrzeYdKyoygkJ8J9ux6eq8
c6l5dMjKqBBWTnfxuboI+9X1C1mbtX9XPDULj+waYpAVcXxXhGPvAEm4+NlQsccTZJ7LpNiFkbwr
JkPdGoPrQegx5lev4YiDwpwTt+fpeJ6hbRzDPSfOcfTzsT6VHLvfjb9gMinPjI87kEv34WJ6CHLX
7jDu/Sutm/J3TXXanl02iwNtSKoqPTb5Ot93gykKo53n4rDjmw7HxjhS4fjGqS4kxGZTE8OXBBoS
5EtDwyUZcdG7raIiZjqi0kOxMb9gLRC0K6mhC0lEZ2gI9wXedt2UojeX0y3snoO4PUoeXay9x83A
SBJn3IKoSPWuI3HrT+ia5yVZBa7YxXHatS/5RGx2Iq5Lnniq34xwiQB3RrqPz9VVQLTO2REi/8hg
6tDuDXtpRHDHB67YvDLA1B90CFv5TnXc/k1vzMZvWLbTzMjIsYfizqOH4P/Zu5uQNu8AjuPPJc9h
elBBM+oLsrGSGrSBtoFNQRdWF3SKY66H6UFLlx5sWZW1emgVtduqoHY0Dsxgeuh2SAsVZ0dHwa2g
EyJSUXTSuSIJAzsh8RA9xMvyYtW6PEm0ffSf+v1cgzEt8iPPY/x/Iza/Yua/B++/NznrNhafeDPm
J0/UVzVbvN32rs8frktvvPVhdW3ZcN+oFLvYInex/KcpvP4w/1CNzlydu3SvvdE/KJq040VNDbXP
P0yUfPJCa0dWv/Un27XvQ59LsvRsfi7J/yPU3Cp12+yNX/T7X8Wxoqq6U3dsiy8+e5rOpE8Ym80r
Nyi/U3upn4FoEbf9tG+tvQNGx+1ABD+lZV0pudl6Ni5DaYK8fs+jtss35gzt3114tb31uBAXrT06
buLzuRcWnzod9oEpyVhXGn+hNEFe/6prbtE1N/zDb6u6utK8w7FHh6S1xyTtL9/yo+4W25+ajPyK
poZ8bdy96Rbk9bsf9125OelLzf2k7mL5a/XnFJEcjtYeF24A1LKHCzeOcAMgECYJgECYJAACYZIA
CIRJAiAQJgmAQJgkAAJhkgAIhEkCIBBRJunAMoTqVBUB7A3vkgAIhEkCIBCVTgIIl4osSN9Ibo3a
+wZ+nw51/gyG05VnKjYPcvetzA8N2++OTbqknV29SGXKCBlC/1Xc465zndPGq70N+o3jypZGr57r
VWzyuZ/cs/YPOv4KxB217xTWWM6bDyz/DRw2qkxS+FRk4Eh1n+tBT33HhHy8qLreoJXX5qcc01PL
JcZgIDCYIezKMpR+ZnnXOTZ49/62rl6kMmXEDOEuuWdvXWr5ZenIiXJLdY7kGhke7GjxSN80m9MP
ywkYwIFSY5JWlVKRknvqtm1Cfv9ST9NGNL3QXBx6JHRzWZNV0dz5UfCoU6Mu5at620ZXL/CFimXK
dG/EDOFu+P5+cPuhK/WDjtZQ7FQyndK1Xb4xMDxfcD6Pd0qA+tS4l6SYinTPOWY8SbkmvdLRX1qD
/nl4T/Y/yWZXL2KZMlqGMHa+5cnRxfXM/JKczQPfk3UmfaJ7dtwZwy/vALw0VS7ctAqpyHXvys6a
4HY7unqBbNlWV0+5TBk9Qxgr36rH/1Sutb9C6AAAAf9JREFUwYaywRcfSPJ6JQD7QKXb2+FTkdpA
TXDNvb0mGJuIZUrZEyVDmBDcwK3HfZJCPFZOSEvUSJn5DRuBk63vn/zanXAMiEnls7eDqcgE59T4
UCAVeSwnPzd5bGZk9llBgXY3TxMsU47NLPgyK43/v+gLZAiHnkwueN4L3QDakSGUkzJSNKvOZY9P
Cr0/8zpnn62uh7k1JKfmmbI1tn9cidmn4zIcAsQ9NSbJ84dSKjLRUF1jqO/pbZPXqkypknd5xuFw
pXzcZNFH+X1WpDJlepQMoZx00ny0v8PeN5R+0XTEO3e/3zr2r/+1hPk28tvm2oqRljt1X86XFRca
srXyylOHY9yZVnu91n972z3aY7nm0DV+e92cJgFQgRqTJCunIuXM8is9KT/estraf/VfDyWlZaXn
VSbJsTynYpkyaoYw8LVNblvfQEtNb+AW+qc1Z3xWe/j71YlHz3Z+nWkbsI/arT+vB2uIxkJzfsa2
AeMvTwD1UCgBoBYKJQDiG5MEQCBMEgCBMEkABMIkARAIkwRAIEwSAIEwSQAEwiQBEAiTBEAgTBIA
gTBJAATCJAEQCJMEQCBMEgCBMEkABMIkARDIXg66nZyYkgBABbuepN0eWwkAsePCDYBAmCQAAmGS
AAiESQIgECYJgECYJAACYZIACIRJAiAQJgmAQP4DAAD//5e6ShcAAAAGSURBVAMAF/CuNN9YEkoA
AAAASUVORK5CYII=
```

## File: `reference/README.md`
SHA-256: `1a924adfb2eba2ab7c753593ac06b3e8866bfa72a7fdc65dc061ce43d17dbe74`

```markdown
# Centered — screenshot references

Headless Chromium 159.0.8154.6 on Linux; device scale 1, en-US, light color scheme.

- `1440x900-hero.png`: desktop opening.
- `1440x900-scene.png`: desktop plate 03 at 62% progress.
- `390x844-demo.png`: mobile activity with its second comparison selected.
```
