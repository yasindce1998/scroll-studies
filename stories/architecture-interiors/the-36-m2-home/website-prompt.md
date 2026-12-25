# The 36 m² Home — Website rebuild prompt

**Scroll / Studies · Vol. 02.01 · Architecture & Interiors**

Rebuild this finished editorial site in an empty directory. A six-meter square puts every furniture decision on the walking route.

## Scroll direction

Desktop: a pinned four-plate scene begins at the top of the scroll rail. Each quarter introduces a new plate; the final portion of each interval crossfades to its successor. Scrolling upward reverses the sequence. At widths below 960 px, heights below 680 px, or with reduced motion, the same illustrated steps open in normal document flow. The interactive activity works in both layouts.

1. **Empty shell** — Start with the walls and door openings. The diagram is a 6 m by 6 m gross footprint, not a measured apartment.
2. **Make room for work** — A shallow desk against the wall leaves the central area free.
3. **Pull up chairs** — In dinner mode the table moves into the center; chairs need clearance when pulled back.
4. **Trace the walk** — Check the path from the entrance past the table to the kitchen. Draw the route with furniture in use.

## Motion layer

Lines drawn without a fill draw themselves. On load, the cover's strokes draw in over about 1.4 seconds, staggered. In the pinned scene, each plate's strokes draw as you scroll through the first half of its quarter and stay drawn, and each plate settles in from a 3.5% zoom. Scrolling upward undraws them in reverse. With reduced motion, below 960 px or below 680 px height, the strokes are simply drawn, with no zoom and no animation. Dashed lines are left alone. All of it lives in `src/motion.ts` and `src/motion.css`, loaded by a second script tag in `index.html`.

## Interactive activity: Move in

Switch arrangements and compare where the middle of the room is used. The controls expose Workday, Dinner, Clear route. Keep the accompanying text readout in sync with the illustration.

## Rebuild and verify

1. Use `python3 tools/rebuild.py stories/architecture-interiors/the-36-m2-home/website-prompt.md ./rebuilds/the-36-m2-home` from the collection root, or create the files from the fenced blocks below. Copy the text exactly; decode `base64` blocks into raw bytes. Every block carries a SHA-256. No runtime asset download is required.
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
SHA-256: `5a553826cb5520732ed9015fc56d23879374a0268b3e8d079a58069ffc6d551c`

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

## File: `src/motion.ts`
SHA-256: `1610ad0d6d85a7a75e602efc4c048864cc79d66d716363c3f6ee61344599cda7`

```typescript
import './motion.css';

const desktop = matchMedia('(min-width: 960px) and (min-height: 680px)');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const ease = (t: number) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };

function prepare(svg: Element | null) {
  if (!svg) return [] as SVGPathElement[];
  const paths = Array.from(svg.querySelectorAll<SVGPathElement>('path')).filter(path =>
    path.getAttribute('fill') === 'none' && path.getAttribute('stroke') !== 'none' && !path.getAttribute('stroke-dasharray'));
  paths.forEach((path, i) => {
    if (path.hasAttribute('data-draw')) return;
    path.setAttribute('pathLength', '1');
    path.setAttribute('data-draw', '');
    path.style.setProperty('--i', String(Math.min(i, 24)));
  });
  return paths;
}

function dots(svg: Element | null) {
  if (!svg) return [] as SVGCircleElement[];
  return Array.from(svg.querySelectorAll<SVGCircleElement>('circle')).map(dot => {
    dot.setAttribute('data-dot', '');
    return dot;
  });
}

function clear() {
  document.querySelectorAll<SVGPathElement>('[data-draw]').forEach(path => {
    path.removeAttribute('data-draw');
    path.removeAttribute('pathLength');
    path.style.removeProperty('--i');
    path.style.removeProperty('stroke-dashoffset');
  });
  document.querySelectorAll<SVGCircleElement>('[data-dot]').forEach(dot => {
    dot.removeAttribute('data-dot');
    dot.style.removeProperty('opacity');
  });
  document.querySelector<HTMLElement>('.scene-art')?.style.removeProperty('--settle');
}

function apply() {
  if (reduced.matches) return clear();
  prepare(document.querySelector('.hero .illustration'));
  dots(document.querySelector('.hero .illustration'));
  const stage = document.querySelector<HTMLElement>('.stage');
  if (!stage || !desktop.matches) return;
  const progress = Number(stage.dataset.progress ?? 0);
  const index = Math.min(3, Math.floor(progress * 4));
  const within = progress * 4 - index;
  const draw = index === 0 ? 1 : ease(within / .5);
  prepare(document.querySelector('.scene-art > .illustration')).forEach(path => path.style.strokeDashoffset = String(1 - draw));
  prepare(document.querySelector('.scene-art .overprint .illustration')).forEach(path => path.style.strokeDashoffset = '1');
  dots(document.querySelector('.scene-art > .illustration')).forEach(dot => dot.style.opacity = String(draw));
  dots(document.querySelector('.scene-art .overprint .illustration')).forEach(dot => dot.style.opacity = '0');
  document.querySelector<HTMLElement>('.scene-art')?.style.setProperty('--settle', String(1 - draw));
}

const root = document.getElementById('root')!;
new MutationObserver(apply).observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-progress'] });
reduced.addEventListener('change', apply);
desktop.addEventListener('change', apply);
apply();
```

## File: `src/motion.css`
SHA-256: `1f3d9d991e36c998da71567e9b75081ca441518c500146e84a8385b5bffa054a`

```css
@keyframes draw-in { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
@keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }

@media (prefers-reduced-motion: no-preference) {
  [data-draw] { stroke-dasharray: 1 2; stroke-dashoffset: 0; }
  .hero [data-draw] { animation: draw-in 1.4s cubic-bezier(.2, .7, .2, 1) both; animation-delay: calc(var(--i, 0) * 70ms); }
  .hero [data-dot] { animation: fade-in .6s ease-out 1s both; }
}

@media (min-width: 960px) and (min-height: 680px) and (prefers-reduced-motion: no-preference) {
  .scene-art { transform: scale(calc(1 + .035 * var(--settle, 0))); transform-origin: 50% 50%; }
}
```

## File: `tests/motion.spec.mjs`
SHA-256: `409f7da521f6f1417be68bead7e57a8b5c4635b77c5543e45d96d71a4d9cf7bc`

```javascript
import { expect, test } from '@playwright/test';

const drawn = page => page.evaluate(() => {
  const paths = [...document.querySelectorAll('.scene-art > .illustration [data-draw]')];
  const offsets = paths.map(path => parseFloat(getComputedStyle(path).strokeDashoffset));
  return { count: paths.length, min: Math.min(...offsets), max: Math.max(...offsets) };
});

const scale = page => page.locator('.scene-art').evaluate(el => { const t = getComputedStyle(el).transform; return t === 'none' ? 1 : parseFloat(t.slice(7)); });

async function seek(page, progress) {
  await page.locator('.rail').evaluate((rail, p) => {
    const rect = rail.getBoundingClientRect();
    scrollTo(0, rect.top + scrollY + p * (rect.height - rail.firstElementChild.offsetHeight));
  }, progress);
  await expect.poll(async () => Math.abs(Number(await page.locator('.stage').getAttribute('data-progress')) - progress)).toBeLessThan(.002);
}

test('cover lines draw in on load and finish drawn', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.locator('.hero [data-draw]').first()).toBeAttached();
  expect(await page.locator('.hero [data-draw]').count()).toBeGreaterThan(2);
  await page.evaluate(() => Promise.all(document.getAnimations().map(animation => animation.finished.catch(() => null))));
  const offsets = await page.locator('.hero [data-draw]').evaluateAll(paths => paths.map(path => parseFloat(getComputedStyle(path).strokeDashoffset)));
  expect(Math.max(...offsets)).toBeLessThan(.01);
});

test('plate lines draw through the first half of each quarter and undraw in reverse', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await seek(page, .51);
  await expect.poll(async () => (await drawn(page)).min).toBeGreaterThan(.95);
  expect((await drawn(page)).count).toBeGreaterThan(0);
  await seek(page, .56);
  const partial = await drawn(page);
  expect(partial.min).toBeLessThan(.95);
  expect(partial.max).toBeGreaterThan(.05);
  const dotOpacities = await page.locator('.scene-art > .illustration [data-dot]').evaluateAll(dots => dots.map(dot => Number(dot.style.opacity)));
  if (dotOpacities.length) expect(Math.min(...dotOpacities)).toBeLessThan(1);
  await seek(page, .62);
  await expect.poll(async () => (await drawn(page)).max).toBeLessThan(.05);
  expect(await scale(page)).toBeLessThan(1.002);
  await seek(page, .51);
  await expect.poll(async () => (await drawn(page)).min).toBeGreaterThan(.95);
  expect(await scale(page)).toBeGreaterThan(1.03);
});

test('reduced motion leaves the lines drawn and the plates still', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.locator('.hero .illustration')).toBeVisible();
  expect(await page.locator('[data-draw]').count()).toBe(0);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  expect(await page.locator('[data-dot]').count()).toBe(0);
});

test('phones draw the cover and keep the page inside the viewport', async ({ page }) => {
  for (const [width, height] of [[320, 568], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.locator('.hero [data-draw]').first()).toBeAttached();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
    await expect(page.locator('.stage')).toBeHidden();
  }
});
```

## File: `index.html`
SHA-256: `e7a6f6e06da6f7ec2db04e25b334bec403e8db5def6fe2f33ebcd9a6a0ecdadf`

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
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script><script type="module" src="/src/motion.ts"></script></body>
</html>
```

## File: `package.json`
SHA-256: `736afb29ad0a5b222d0cfe5b7612700ec75ed314338c0c93612801cb0918a1d2`

```json
{
  "name": "scroll-studies-the-36-m2-home",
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
SHA-256: `259397200a620ef231411817277823564d1c52f5546751c134262464c5669376`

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
SHA-256: `0a3d48463a79b81192216e8f3b600f89a31eacd624cdc01228e773b2e86377f3`

```base64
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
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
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
AGCAkdKNQY42+73Ybv/QTT/6av1Q0VI4xFt89xzHqVW0knEAuKtkGHBYL3268a038xqFWjclYZyf
sBRl7Ph53oR4VRdL7n773fXZtY7bUmvWx15ccEr62XPg9BtrFiXplDcW2/f+R2syy513FFr/AK1a
aas4nbqjwRAdkRzQ5UbUHHrvrVcOSE9RBBnGxeu8RL2l2HQqdeuV0ChDiu42GYTNcmjr5pUHzI5R
R5XuQf4eFtPZdOlnX9q8F59dMS2wUzO7vnzf279Jz7silNKWu1ura4vzMl5ZXfPmuiUzAro9PlXG
dzZs3lbQ2L7X6oa2vU7dM2HVqoUpozs1laXd3Lgm9bCpReVYsrG0/krugR2LKuzbV03T36Zd6rz0
pmH/gaz8ekXo5Cnx/s6dVQ1rv9Fe7KleFNuQs/vdl3eYrI7b7lp/j7q2o7E/c96ql1bH3e6TWBkc
rQ/aYy4uMl22jW4rrc5cmO9se1uKCoutE/2cMUpztSnXLESIPqp9w2ry9+16M8MeFKLV6jw8pder
orbUeGrT2tPHlrz22+QRnqL3anJ2f/TyjrNW/5g1axYl67qNnHrzOkpVev1bb0ovmU9bla4tytz5
87xx8aL3Got2b9mdLR1Md21IQKi/l+PA9KUm9ECtnZ6S2HzwSLqpRWOISQ53vjoqhSGq/aKtZvPx
19fsSK9wPuwzLMhem5+dJf3szkz5cMXMcI0AAGDgundb7BeGcOksgPuL7AIOe1HGzk15jSp94m/X
PBbfdqq8Smqlb041tXResiFn50dSuqGJnLV2WdIMnbM5Z72UtvWjlRm567YaDO2NbcdijnRDqZuz
ZP6Kh0bfaOjWmS/V+Xa9Ec0XsrYdLBf+0sn5RfEdlnE8xee2zd3LmamvS+mGMmDOsqdXzHS2qG1l
0vZID+55PzV89PJOyUi9Kb1Iv2DVy8vjHP0LmstPbly/ZY8pd0tmYnzK6Nv3OKg5tP0jR5vWf8Kq
VxemhDv2urn89Ja3pQdPbXwvM2pNUsfWps2Ueywk7o33HktyHp/K/D+9siY9Py8tNT929W16Dbj5
GlLmezXnZ+UbvWKS566I6mIxm+lUj8VWZu16XUo3/Ce88uJjKVFtfSgavvxix8r3T+15b1d8+JIZ
tzn4nrpxUT6Z6aZCY9VMvSMjsF/OM5UKoVELa4mjJ0isxnEYpbDDZBfa0eNC2/fXIyr5+c+WjejQ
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
SURBVAMAZkZXe+4VUeQAAAAASUVORK5CYII=
```

## File: `reference/1440x900-scene.png`
SHA-256: `7d9d5ece65e7288443316bb4d77c5a29eaaaeec59386b3be462978de47c8deab`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdDUBT56H/8QdIQggB
IgRNFAELWhS0orbQFpxvqy+1q66t7a5u17p2td3W9v7n7l3d2rpua+/uvPeu3dbZdbPeTbfOdtNu
tNpOrSu2hVaFKipVUEAUlIABQghJIP8HUKsVCGiOcuD78ZSG5MnJyZNwXn7nOc+jOV2aJwAAAAAA
ANQsWAAAAAAAAKgcAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADV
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
HgEHAAAAAABQPQIOAAAEAAAA1I6AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUI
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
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
uHtWx1noWZPijM+s35hTMvebaZ9f37ttuZt2FURNWf3E/LPHnpkTF3U+ZC9Zu6nEnTLnpc4jPZE2
M8X07Wd2rd07ZfWMs7m4Linr0c62D7FTli8qyX+5MLdqSkKCxhofNzpKk2uIS5+QaD33Qv6XShu3
7ME5szrekf/tUg9L3nP9CH36/PvSz81mVnbmvJzfPrSjsGB+cjd9berTFy14eLKpc6lq91SWC8vc
RXMWJZ/9ImX2sJDCmL1o/qIJ7anE1PlzDuxftyW3ctmElBjhPbJr2xtVpjtXnMs7MlNSf7Vm1aa8
g5Pmp2t7rCt39facorqkWS+t6GiMINKyU7bJz6WbDoU6X8i8+ImlD59tAJI2b/7Zhy4s11i6a22+
Pfn2B84enGempCfIeGvXltkpSxI0ocMnfv/xc+1EMtMWzE5++snNb+23zR1+7jt5cS0JYVn0zSXn
5p02b/qU9NW/XZNbVpX5Wbev3X15Gkvz1uS70pc+IL9mHTNPmzXjwvfSTaV9Lq+RfzhjTSKn5EB9
ZkKs48A+uzEpObqqOr/CNS9WX1daVqE1L4r/LO/TWbOek/XZPpOUVNO6+zeeX5ieqqXzufGz5zya
3d5ORGTOWr6vZOXewpL5cek04gAAJYWEBE/PnLjpH+/vPnzS5/PR1SikI5V19c72MxfZN44X6vSr
9X/7YM+BEA1jPn7G4/UuXXjbo/+6UADoxsDog0Oji09ONZ99LxHmxNGG3UdOOlqEKbS+MrfUZZk0
JeN8G/twy9Txxjf2lhyxp8V87hi+vnK7LJyRlnrJsX1taVFBvT5jcUrCuYsvQq3JU+N3rt9XWTfD
HN1xT3y8xXLuUaPZFC0qy+u9Xddwz0tlaL9DF5+Sbr7wucZZ3/zeLNGN7pfcT/20XyJR8lrOrrf2
V1bUnzvI12qqnV5h6mrJDXHZSZ+9htEcl6AtemPd62LGlHkZyX4uRjBY0s8fRYcbE6I0Dpvd4ZYR
gK1gj81tnTIv6fxVRcbUzETj3rK8Kld6VE91ZfRU51d5LdMT48/VfIQ1Od3aTcDhli9ULazTZsX3
3Oewq2KPPOaPe/Szyz00lpS0VG3Oe8X2exJk0OA4kLtr/Y7iggq7w3O2RHS5fCsitKtakmFE1aHC
9Tm780urq53n7rNW1zUJ67ka6+bL463YU1KhtSwZbwrt4r10X2mfvwJLY0lKtHiKCiocM7WyxsTo
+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
AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgAAACA4Ak4AAAAgOAJOAAAAIDgCTgA
AACA4OVHAHwITUQAAHAVOVFABBwAH0pBfVcBAPABCems0SMqAAAAQPAEHAAAAEDwBBwAAABA8AQc
AAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwA
AABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAA
AEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAA
QPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA
8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDw
BBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAE
HAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQc
AAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwA
AABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAA
AEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAA
QPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA
8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDw
BBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAE
HAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQc
AAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwA
AABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAA
AEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAA
QPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA
8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDw
BBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAE
HAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQc
AAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDw/j8A
AAD//23ljsQAAAAGSURBVAMAFtQ0m5VnR/oAAAAASUVORK5CYII=
```

## File: `reference/390x844-demo.png`
SHA-256: `c52b9167108a28a8b3e7ac1a93f5113d85508df79c06becc32abfdd101417931`

```base64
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
AABJRU5ErkJggg==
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
