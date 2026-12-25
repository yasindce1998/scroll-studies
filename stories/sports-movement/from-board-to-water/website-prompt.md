# From Board to Water — Website rebuild prompt

**Scroll / Studies · Vol. 08.01 · Sports & Movement**

Rebuild this finished editorial site in an empty directory. A compact shape changes the way a diver rotates between takeoff and entry.

## Scroll direction

Desktop: a pinned four-plate scene begins at the top of the scroll rail. Each quarter introduces a new plate; the final portion of each interval crossfades to its successor. Scrolling upward reverses the sequence. At widths below 960 px, heights below 680 px, or with reduced motion, the same illustrated steps open in normal document flow. The interactive activity works in both layouts.

1. **Leave the board** — The board and diver interact before takeoff. Once airborne the diver cannot push off again.
2. **Rise** — The center of mass follows a projectile path. Shape changes affect the rotation around it.
3. **Pull into a tuck** — A compact shape has less moment of inertia and rotates faster for the same angular momentum.
4. **Open for entry** — Extending increases moment of inertia and slows rotation. The sketch is a timing study.

## Interactive activity: Scrub the flight

Select three key poses for comparison. The controls expose Takeoff, Tuck, Entry. Keep the accompanying text readout in sync with the illustration.

## Rebuild and verify

1. Use `python3 tools/rebuild.py stories/sports-movement/from-board-to-water/website-prompt.md ./rebuilds/from-board-to-water` from the collection root, or create the files from the fenced blocks below. Copy the text exactly; decode `base64` blocks into raw bytes. Every block carries a SHA-256. No runtime asset download is required.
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
SHA-256: `db5523805360e91192b006ec79c48358ccd140850b0b734fafda0530e73b7dfb`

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
  --paper: #192e45;
  --ink: #f0f5f5;
  --accent: #a9dcde;
  --wash: #245170;
  --mat: #132c43;
  --light: #fff2d7;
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
SHA-256: `81babd908fe259da2040dffe8f349e54118c0a21f869c49c89120824e4926181`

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
  "title": "From Board to Water",
  "deck": "A compact shape changes the way a diver rotates between takeoff and entry.",
  "layout": "poster",
  "visual": "Flight, shape, and entry",
  "cover": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#132c43\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M128 231Q279 -24 475 126Q555 172 565 269\" fill=\"none\" stroke=\"#97cddd\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"7 8\"/><rect x=\"0\" y=\"303\" width=\"720\" height=\"137\" rx=\"0\" fill=\"#215578\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"0\" y=\"286\" width=\"181\" height=\"12\" rx=\"0\" fill=\"#c0e2db\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M0 304L720 304\" fill=\"none\" stroke=\"#b7e2df\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><g transform=\"\" opacity=\"1\"><circle cx=\"428\" cy=\"173\" r=\"13\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M410 181L397 207L442 227M410 181L446 209\" fill=\"none\" stroke=\"#f49e76\" stroke-width=\"11\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"446\" cy=\"209\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"442\" cy=\"227\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/></g><text x=\"36\" y=\"395\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"22\" text-anchor=\"start\">TUCK</text></g>",
  "frames": [
    {
      "title": "Leave the board",
      "note": "The board and diver interact before takeoff. Once airborne the diver cannot push off again.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#132c43\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M128 231Q279 -24 475 126Q555 172 565 269\" fill=\"none\" stroke=\"#97cddd\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"7 8\"/><rect x=\"0\" y=\"303\" width=\"720\" height=\"137\" rx=\"0\" fill=\"#215578\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"0\" y=\"286\" width=\"181\" height=\"12\" rx=\"0\" fill=\"#c0e2db\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M0 304L720 304\" fill=\"none\" stroke=\"#b7e2df\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><g transform=\"\" opacity=\"1\"><circle cx=\"147\" cy=\"171\" r=\"13\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M142 190L137 229L111 286M142 190L174 144\" fill=\"none\" stroke=\"#f49e76\" stroke-width=\"11\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"174\" cy=\"144\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"111\" cy=\"286\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/></g><text x=\"36\" y=\"395\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"22\" text-anchor=\"start\">TAKEOFF</text></g>"
    },
    {
      "title": "Rise",
      "note": "The center of mass follows a projectile path. Shape changes affect the rotation around it.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#132c43\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M128 231Q279 -24 475 126Q555 172 565 269\" fill=\"none\" stroke=\"#97cddd\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"7 8\"/><rect x=\"0\" y=\"303\" width=\"720\" height=\"137\" rx=\"0\" fill=\"#215578\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"0\" y=\"286\" width=\"181\" height=\"12\" rx=\"0\" fill=\"#c0e2db\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M0 304L720 304\" fill=\"none\" stroke=\"#b7e2df\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><g transform=\"\" opacity=\"1\"><circle cx=\"292\" cy=\"99\" r=\"13\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M286 119L263 147L232 166M286 119L269 79\" fill=\"none\" stroke=\"#f49e76\" stroke-width=\"11\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"269\" cy=\"79\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"232\" cy=\"166\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/></g><text x=\"36\" y=\"395\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"22\" text-anchor=\"start\">RISE</text></g>"
    },
    {
      "title": "Pull into a tuck",
      "note": "A compact shape has less moment of inertia and rotates faster for the same angular momentum.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#132c43\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M128 231Q279 -24 475 126Q555 172 565 269\" fill=\"none\" stroke=\"#97cddd\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"7 8\"/><rect x=\"0\" y=\"303\" width=\"720\" height=\"137\" rx=\"0\" fill=\"#215578\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"0\" y=\"286\" width=\"181\" height=\"12\" rx=\"0\" fill=\"#c0e2db\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M0 304L720 304\" fill=\"none\" stroke=\"#b7e2df\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><g transform=\"\" opacity=\"1\"><circle cx=\"428\" cy=\"173\" r=\"13\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M410 181L397 207L442 227M410 181L446 209\" fill=\"none\" stroke=\"#f49e76\" stroke-width=\"11\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"446\" cy=\"209\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"442\" cy=\"227\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/></g><text x=\"36\" y=\"395\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"22\" text-anchor=\"start\">TUCK</text></g>"
    },
    {
      "title": "Open for entry",
      "note": "Extending increases moment of inertia and slows rotation. The sketch is a timing study.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#132c43\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M128 231Q279 -24 475 126Q555 172 565 269\" fill=\"none\" stroke=\"#97cddd\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"7 8\"/><rect x=\"0\" y=\"303\" width=\"720\" height=\"137\" rx=\"0\" fill=\"#215578\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"0\" y=\"286\" width=\"181\" height=\"12\" rx=\"0\" fill=\"#c0e2db\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M0 304L720 304\" fill=\"none\" stroke=\"#b7e2df\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><g transform=\"\" opacity=\"1\"><circle cx=\"565\" cy=\"259\" r=\"13\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M565 238L565 197L566 167M565 238L565 293\" fill=\"none\" stroke=\"#f49e76\" stroke-width=\"11\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"565\" cy=\"293\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"566\" cy=\"167\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/></g><text x=\"36\" y=\"395\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"22\" text-anchor=\"start\">ENTRY</text></g>"
    }
  ],
  "demoTitle": "Scrub the flight",
  "demoIntro": "Select three key poses for comparison.",
  "control": "Dive pose",
  "options": [
    {
      "title": "Takeoff",
      "note": "Contact ends as the diver leaves the board.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#132c43\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M128 231Q279 -24 475 126Q555 172 565 269\" fill=\"none\" stroke=\"#97cddd\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"7 8\"/><rect x=\"0\" y=\"303\" width=\"720\" height=\"137\" rx=\"0\" fill=\"#215578\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"0\" y=\"286\" width=\"181\" height=\"12\" rx=\"0\" fill=\"#c0e2db\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M0 304L720 304\" fill=\"none\" stroke=\"#b7e2df\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><g transform=\"\" opacity=\"1\"><circle cx=\"147\" cy=\"171\" r=\"13\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M142 190L137 229L111 286M142 190L174 144\" fill=\"none\" stroke=\"#f49e76\" stroke-width=\"11\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"174\" cy=\"144\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"111\" cy=\"286\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/></g><text x=\"36\" y=\"395\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"22\" text-anchor=\"start\">TAKEOFF</text></g>"
    },
    {
      "title": "Tuck",
      "note": "Limbs come closer to the center; rotation speeds up.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#132c43\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M128 231Q279 -24 475 126Q555 172 565 269\" fill=\"none\" stroke=\"#97cddd\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"7 8\"/><rect x=\"0\" y=\"303\" width=\"720\" height=\"137\" rx=\"0\" fill=\"#215578\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"0\" y=\"286\" width=\"181\" height=\"12\" rx=\"0\" fill=\"#c0e2db\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M0 304L720 304\" fill=\"none\" stroke=\"#b7e2df\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><g transform=\"\" opacity=\"1\"><circle cx=\"428\" cy=\"173\" r=\"13\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M410 181L397 207L442 227M410 181L446 209\" fill=\"none\" stroke=\"#f49e76\" stroke-width=\"11\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"446\" cy=\"209\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"442\" cy=\"227\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/></g><text x=\"36\" y=\"395\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"22\" text-anchor=\"start\">TUCK</text></g>"
    },
    {
      "title": "Entry",
      "note": "The extended pose lines up with the water.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#132c43\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M128 231Q279 -24 475 126Q555 172 565 269\" fill=\"none\" stroke=\"#97cddd\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"7 8\"/><rect x=\"0\" y=\"303\" width=\"720\" height=\"137\" rx=\"0\" fill=\"#215578\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"0\" y=\"286\" width=\"181\" height=\"12\" rx=\"0\" fill=\"#c0e2db\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M0 304L720 304\" fill=\"none\" stroke=\"#b7e2df\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><g transform=\"\" opacity=\"1\"><circle cx=\"565\" cy=\"259\" r=\"13\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M565 238L565 197L566 167M565 238L565 293\" fill=\"none\" stroke=\"#f49e76\" stroke-width=\"11\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"565\" cy=\"293\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"566\" cy=\"167\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/></g><text x=\"36\" y=\"395\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"22\" text-anchor=\"start\">ENTRY</text></g>"
    }
  ],
  "sources": [],
  "method": "Original biomechanics diagram, not training advice; no height, timing, or pool depth is represented.",
  "audio": null,
  "table": null,
  "lab": null,
  "category": "Sports & Movement",
  "volume": "08",
  "issue": "01"
};
```

## File: `tests/behavior.json`
SHA-256: `521d70801d3777e5957fc319aaa33350bca517077c54d2928e7b4d891b7cffe4`

```json
{
  "frames": [
    "Leave the board",
    "Rise",
    "Pull into a tuck",
    "Open for entry"
  ],
  "options": [
    "Takeoff",
    "Tuck",
    "Entry"
  ]
}
```

## File: `index.html`
SHA-256: `60b8b85c9a79f860588be12037784392f50d12b706b6b2882cb18de65b312e55`

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#192e45" />
  <meta name="description" content="A compact shape changes the way a diver rotates between takeoff and entry." />
  <title>From Board to Water — Scroll / Studies</title>
</head>
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>
</html>
```

## File: `package.json`
SHA-256: `0d7bb715f125739c408378b004cb3c0fb02be643dfba3b57ec5e4874d8729f92`

```json
{
  "name": "scroll-studies-from-board-to-water",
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
SHA-256: `649dba9a0f4b2541c0603a3fde83070af46a6224910c5953ad42f48390d6fc21`

```json
{
  "name": "scroll-studies-from-board-to-water",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "scroll-studies-from-board-to-water",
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
SHA-256: `d4fc90d8fba257afc273698a5663fbfbc17d9cbaebc8415a7745291828149fdd`

```base64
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
Fj47YnzafRIuz4jHITe7n6jqamq7EnrXVirbBDEcgyHGzTNQ3D7Ko7ayhLbLrYyNTO5aN9zYIWjZ
wrAJNu0syOHc7dFGlraaOq9cr7mxJ+e2t4Cax2vaI3XSyF2Hx6x7zk3kt5ReiLIwIyMpMfXoidSs
qrtXGFWVyWRtEwR1nVxWqfknWWBhpHmVLm759t6pPEsiI2Khs1hoEqe2EztakerYDGluWUahSmQn
chRwpFwHzTje8nzJjXorRnaDNfGK27xNWfNI+9tHc0AaaLuVbrh9R5PGWs3ZESPGVcY5tt6r1y4M
dGjv4RwjzbO22jIm4qlL6f8qU8NWRcS36feh7RFe2/QnUclzL922xdUVxfJaYmNizL/tRYE9BBzQ
IvFUxrK3XidMPf/sU/ujfqxnUQLDx0vMZgqV3AKpTsrpAVBrw+bTJjRhoaMGfNrpc4wDDur1l59l
GXC8GTKdzaqlZUhuXuezmLnWsD+rGWpeePYpC3NTch/IkuT5j2M+NOn1l6d99+OJ1tP6dgl9aWcH
VjNbAUC3MRjiO1OTbiikcUcS4jOl0uKSwrIaBWmeIIN0o6ZuEbIJfnZePq7mmcl1/DH+7gJCClOS
slpOtje2NNjoe0vMa7ctrZCUtL5d1bUWnrrpIbpl6j1v4eoJNqqijKjY5OT8ksJimeySkgz23rzv
HX9jouU/WvThsZny9t5bY66kuvlKReqBGaGZgYHerrY2HmKRndiHXmbMzNu8fO2+zC50Y2lPl7d8
e5SyjDxZqFDgIhKaV3u48IkiI6mgWlGZn1VGnG1FrtYZxEvIJWppSqsRUk1XZBlJSe32xFHJ0qvo
Ei29YLTYSreeVJc72tghdIUm3ZBlJESdyMgtlhUWlJTWNVp6Loza5tfOIHmajhnbCCw8lyyaJF3Z
qoyrbrZzC1a/h6A9CDigxQXpxYuySw8LBhNGhgyyfGtW8MZPviSMGPTrt+rdNwkLf2RKCABrtPG/
+6MVI1jXd8g/X9zu7fFJae8vnkWYog1O38dGJZ46TRixG2rz0vMBhIXUVgU4/r7+N2FqmC2rSUxD
g6aS+8MfZ/4kLAx9ZMhzU/2///EEYWRWyHQCAH0Tx8zVX2RF1GcO7F56IP9WS8rYbIg5R9MA64Ra
WUpbm0ONLK3NOKR1lwcDeos201NVSJKSyvyCrd0DRfy0YlGA2IyQkqQT+Tc74Ssqq+l1kzrpoV17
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
AL2HgAMAAAAAAAAA9B4Cjv9n7z7gq6wPxf9/AxmQRUIGhB2QaZShAlrQOqtSrdqhbRXbqq12aFt/
rb/+bm97e+v/ttfbcWtre+u4VTtcdbQqblRAWcoQkL1HICSM7JyQ5H/AanExA8mTvN+eV/Lk5Hly
QoKcJ598v98HAAAAiDyBAwAAAIg8gQMAAACIPIEDAAAAiDyBAwAAAIg8gQMAAACIPIEDAAAAiDyB
AwAAAIg8gQMAAACIPIEDAAAAiDyBAwAAAIg8gQMAAACIPIEDAAAAiDyBAwAAAIg8gQMAAACIPIED
AAAAiDyBAwAAAIg8gQMAAACIPIEDAAAAiDyBAwAAAIg8gQMAAACIPIEDAAAAiDyBAwAAAIg8gQMA
AACIPIEDAAAAiDyBAwAAAIi8xAC0qNz8nAAAQPSVlpQFoOUIHNDyNm3eGtqEptCUEBICAMCBaUsn
Dz265wWgRZmiAgAAAESewAEAAABEnsABAAAARJ7AAQAAAESewAEAAABEnsABAAAARJ7AAQAAAESe
wAEAAABEnsABAAAARJ7AAQAAAESewAEAAABEnsABAAAARJ7AAQAAAESewAEAAABEnsABAAAARJ7A
AQAAAESewAEAAABEnsABAAAARJ7AAQAAAESewAEAAABEnsABAAAARJ7AAQAAAESewAEAAABEnsAB
AAAARJ7AAQAAAESewAEAAABEnsABAAAARJ7AAQAAAESewAEAAABEnsABAAAARJ7AAQAAAESewAEA
AABEnsABAAAARJ7AAQAAAESewAEAAABEnsABAAAARJ7AAQAAAESewAEAAABEnsABAAAARJ7AAQAA
AESewAEAAABEnsABAAAARJ7AAQAAAESewAEAAABEnsABAAAARJ7AAQAAAESewAEAAABEnsABAAAA
RJ7AAQAAAESewAEAAABEnsABAAAARJ7AAQAAAESewAEAAABEnsABAAAARJ7AAQAAAESewAEAAABE
nsABAAAARJ7AAQAAAESewAEAAABEnsABAAAARJ7AAQAAAESewAEAAABEnsABAAAARJ7AAQAAAESe
wAEAAABEnsABAAAARF5iAADYS3JKSnKnlJROnVI6d0pMSq7csXPb1q0BAKB1EzgAoF3I7JqdmpbW
OS01NSMjNT2+kbZxzZqVCxfvvU9K5843/ORHmdlZ7z/8r7f/Yd4r0/e+p9+QQR+94Py62trqysrq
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
```

## File: `reference/1440x900-scene.png`
SHA-256: `36ec986082708922add6f1d8cf65b053ff25e4254e07f47bf0e2862506088257`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdCVxU5cLH8QdlGIZV
QVmUzWVccUE0KNy3CnMhzaXSLFOzLFvM672m92Z5367ZYpmmZml4r0sa2oKluINBCiiCqOPCKouC
MsM2A+p7EDUzZQYE5ODv+5k7Pcw858w5Z+Yiz3+exdzRe4AAAAAAAACQswYCAAAAAABA5gg4AAAA
AACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAA
IHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMge
AQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8AB
AAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAA
AAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAA
QPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9
Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4AD
AAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAA
AAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAA
gOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7
BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEH
AAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAA
AAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAIAAA
ACB3BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADI
HgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfA
AQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAA
AAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAA
AED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQ
PQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+A
AwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAA
AAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAA
AIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAg
ewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4B
BwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEA
AAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAA
AADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA
9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0C
DgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMA
AAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAA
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
```

## File: `reference/390x844-demo.png`
SHA-256: `bba645ecdab1ac7c5f10c25d76839552dc462041225c7333047c5584ce6d8e09`

```base64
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
cu+PxVWtf2mt9QkzvANd7aY7yDK/+fG97y5zyI6LQ3xmjOZnluL7qxFjxksH13uNa7h1Ku1S2h1s
nBv7ZT+G+HppGb6ixzhHb4p8w67+7MVLP5y7erZU2EazxPi8Wy1/6dqU/Y+lPltYa+Otmw3kiS7j
7hXtOp55KudGwZ0mjO7xcczLwbS6C1m5PxT8eX/cpNAFkxk1f+RW4/tS94LIL3z/4/b/Xb54U1Td
iGnsY6qV9g/LPznXvz+Tl8lrp417mt7Au3yn9b7p2KX/emujx2hunmKGhST7gH8860sTZF5raENP
WThOW+jl4DaFaSe59VNW6V3SuAA/thfDfq6fXVtpwYnLdaMcJ4d6Pn23uJTbvUs4jp+OeP898n18
WmUT89llQZMteJzcP/FN/JSt27MLmB3cG8Wnfq8U/mXGnOb+wmRySWGloiv3vnanFqvJi2eMqb5y
9aIQM3vGJ37T89NbKk6c+f2HrBuX+S2mNMS/WVsv17mlOif79ATprYTE1Pgzt5Cz5xv+jM59+HFh
eClJLj7xxQnrtxe/4f7ce+7PRTfVca7/kZZTcLZMFdXGU4MCFthJMvYf25anfCeHe2P1spigOTPy
Ui5qdg5hPW3OimdptzO/fvurynr876yiy/ylX4TPWTyxbHcZUkyHXvfd3mO7rytPnzkF33eOx+Pe
a0etLdyyyot9tpG3Nt24KayXy82EvEuFXaUzU9XMC4/sOf79HcVYF++gL9axA6fRfxHWdqYIJvz6
y84zktB07CuLPF3l3B27vj2pHP6XPF5MbPjiF5zTbhbzSWMX6Pi0n+oJZYzzmrfD32AIP9+bcrys
ZaA10M4tLC4MDV7gO+77MsWnZMbk0IlGt/OKOP1eGWi7lHJCdRoXpvxEpi+L9Z09O/Pu2VbGgtCp
1jX5G3f9fFmxCQp+uSz8/P2QN4KcLx4pk4yxcRkjv5F2Ov6XzvVwMU81NV2b8nK/Y2ltC3HhdaNZ
rXLUKiwsVJUCjGeFz5lleufzT44fV67qkzmV9e8vXRw6++T1rqYA1FZ48sT+fno3Uqy0acZ4yffd
X1Qbt/jkL6pP8KLHnFfc0KUvv+4sReZcL3zznXhv/wWZvO/vdI5ef/30RlWxK0+I7Ja9+qzliV3H
4pT72Nk76Ot/sxe4WZwVdn01dufIl6d/Ucxn0/dHfpoQ+/qC0GnflV3iyzv4OSfW5nTNU9al4zMW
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
vU12f873RTfp5d/K/myR3qluetqdbV+ftT0++ceM3PTfy8pre89qt79am4R30Pi5LJOixMNx32Wl
n76cWy6QmKqv+e7lGo+VXkw5z1OshJdmOjt6hHmPLklP/7VMPt47IIwlvfBbGR40oy36GLef1YsH
x/ov3/M1rbr03XfnLjfZLohcOG+cCRKV/JheJr4/0H6Hn712fPSez+jy84r1KSBPDHxp/lyLm2d/
r21Foy2dfV/2n+g8iS4+f3RzbHLKVW5lrQRTnybe6PbifC8X1xmIs2v7rrikoka3+SvDvSzLLl0U
tKu6gfxqZ9B40fXOnYrtHxHCFOddKlXsRdSZaz46/KZL6/WsL789d7mBOmNeUAR79OXfrv+pvQa0
dC6yZdWlRHyRW21DX1s4V22Rde4kqpXpNMOpPWPvnujP00vIkyNeW+g5uuzs1drGPrcjrf9dZZif
fDuEBvPsbV7/XdmRHX0j/RwEp+NWqJ7Cdyo3c8kHx1e5qobFhMXpRY1x3j4zxxYpHwlInTSP7YQE
icpiiEabHJkZvCzIrSGnq8M/xRd1fqKzX0b91nxT5qGE3dmK4tupY4nuHjEB81j07Cw87PToP1KL
tOBgZ6+HqXkiyrGNM7sm5R4eETyhMX1rV3e46UUlH22PDV/keS4+U+Nx3Xr1sikTnolenaSch9wS
bPvxcN8A54ySYulAPRRqw2q5JaVNMpmloLQos6sIRrbuPeCDdL7Yz+olP0h/hPhaWhTJRjk7t6nm
CqXnXNm0a/+8iOBUTmJl50BafS72QVaxf1fCKcVsixI/PuzU3Y0oWVc3kM2OPstDmM3nPlu+PVdZ
KMvK5Gw8vtV/mV8Wvsl0zfUAXWzqs5NIcw7uUxXlag4dojC2x4WE+qRW/NrndlQtYj+7CnpEDKZ5
m4yXn/8Vc/Lkt9cunyq7fCpnp789xULZlR2J7syaRGssyavoesKWtIrDqerpM6ux4DynzpoVzLZU
rD4zZoC3ParMyeRrry+yIyvAmSooyu318MCujg9Pa/XLiJy8XRQ9amCiU+tfc5u7OVHH06Qk1QX8
xs7XLSJeg9ycYW9O7u4/kqPVfyTFUdF/ZD+T4nX3eog1CEr4UnxSNspJ+bLtKbe7HqeNlH0iZnNl
Vq4+zhaak+inl03NgQSlxV3d+EkFpTwxsrC3Hs52zV6dLzZrd75I7bfzxX5Wr6q/SUGpVn+ESD9U
J29XG1m12lpqKsmuqKM5BHR3XtKrz8U+9OpG1NzRw92KRFZ1A1mq3Q2kvaIbSBJ9CtudJi3J43ZV
P+WKpZBYunszdV/o7Oxis1Sri82uj/XZSTQWWVSSx2u2Zvq66Nr0I72rDDXDS0k6u7Izp1GRTKr+
qHZZQ5ME636aurymKDdX6Bsw38P+fIZkis88Bio5VFzWqwBCIVvQyFhzfWPv6zi6+mVE+pAretRR
m67iZWeHeQP2H9nHpNR6PcRUk0Koq1srRlDi6SDNURrNta6N6dl7oqSnNySZoj8gfDREHq6eKB6k
88V+Vy/lQfoj7Opxs06tVU8maZLISDRG1/Gm1ediH7DmfroRpejsBlJCUzRZSurVVoBMin8VhUbV
vcsN0MWmPjuJxiLLJS2KLvZourpNHeFdZegZHEm6u7JTdG9LsadQes6fFDOSxhpsqEgvEoX5+Xo6
Fovns+0x7tG86t4rS4Y1SbS65euks1/GB1zrQ9h/ZOfBlh93MFdzrjABR6pRSR3CXjaJ7YH6I8SU
AWFmYa/W4ybN2pZGQWKNfvR0tzeTzc0szHuOThLdrLMbURlZVzeQ+F6t6GvTuqdLazLFAt9JZLIB
bn0YoIvNAXYSZdSaWdj0LDKJZqYMR+zRaRky3CAqbjq6spOLKznlEuokD4eulCfZs1j2GqeSppJz
RVVkl4XBgQu9bZtLswqEfexGeLE5s1Rqz/Zx73Uzoc5+GR/MEPYf2SLIzBPIrBzsJBXqM5mZXVyu
fZnmwXrZ1KOHQu0x8M2HDBh+qDxYf4T4JbDqZoqi18nuteQ+z8UGicr4TQYcoI6smY7d3Yi6+nZ1
I6qzG0i5hF9RJaO6z3ftqqaR8Es6k2iYQHFnGRpokfvvYlOfnYTioL5j4FVF83peDlexNz6s7Tjc
DO+AW2dXdhg/J/F84P6I6PiGfXHnBHTviJiVikuV6g9vl5Tm5vD9l0Ysxguo5w9y+i7aYLz0Y1kL
94Tu+Fh+ICW/jmzrxvaYac3bvTXpis5+GbEH6QtwKPuPlJalJKZ6xyzdu8f9XO6veRV1GNXNz9eH
UX1g6+FMjcbXB+xls48eCinOgbGbgsjZh95L6qMHG3wYAfJ1DwtdiLgSmbSqlCNAI2LA/gjNWMu2
RAVgZ7Ztz+h1T4Ccl30yNYS1NGptjOwEvqS0KYEb5lgKziUpr9PrXaKkMJdvisK6uhENs6pO3qns
RlR3N5CVucfO+8eHLIlbSUoubkJWHpFRLAr3zLFz1Vo9kPazyP11sanPTkL1XLY2BqXlKnaM0A1z
qNcS03KVDawPbTsOM8PbknR3ZYc1Ze6N24BWRi/5MH0VHj8VqQlpsiWBGvditPB+zRNEuDAp9Rz8
Alx/pxlxceKK9aKYdRExH/sruq4UinhFucqTks5+GR+oL8Ch7D8SayiOW7+lfFXUcr/AmPmhytJ4
cc7p/LLe6fYgvWz21UOhxIrpzmLKOOR+ljHj0722G8KDlP0dqu5LQiNigP4IyWYWbiymm7CfttgG
zqebt/DWRS1ftTFCdV9SYlzXfUl60tGNqO5uIEWZu7as4a/cEB61O0J1X1Licr3uSxqgi82BdhI5
qi9KPC31US6y4r4kxSJ33rXXx3Y0tHmBkB67Hkoeg74AH7T3RNKkJduPL5EfWL0tcSg6sRk+Wv0R
0jyikvf4VO3a0nkzxNBS3SrZkBCxPoP3aDTFqG6VrNiwbN8T1dkqgX5QMiQezb4Ah7T3RLzFgW0p
Pp+QTrw80tkfIcmJ5UKpzDqWLXicG2/BQP4/AAAA//92Q4V6AAAABklEQVQDAHSW4lCsglh9AAAA
AElFTkSuQmCC
```

## File: `reference/README.md`
SHA-256: `2ebab1c306dd609f3850f478c7bc8f740f09114cf63e7895c54874d5d1d0f665`

```markdown
# From Board to Water — screenshot references

Headless Chromium 159.0.8154.6 on Linux; device scale 1, en-US, light color scheme.

- `1440x900-hero.png`: desktop opening.
- `1440x900-scene.png`: desktop plate 03 at 62% progress.
- `390x844-demo.png`: mobile activity with its second comparison selected.
```
