# First Crack — Website rebuild prompt

**Scroll / Studies · Vol. 03.02 · Food & Drink**

Rebuild this finished editorial site in an empty directory. Color, sound, and aroma are clues to what is changing inside a roasting coffee bean.

## Scroll direction

Desktop: a pinned four-plate scene begins at the top of the scroll rail. Each quarter introduces a new plate; the final portion of each interval crossfades to its successor. Scrolling upward reverses the sequence. At widths below 960 px, heights below 680 px, or with reduced motion, the same illustrated steps open in normal document flow. The interactive activity works in both layouts.

1. **Green coffee** — Unroasted beans are pale and dense. Color is only one piece of the starting condition.
2. **Yellowing** — As water leaves the bean, its color and smell change. Roasters track the pace of these changes.
3. **First crack** — Pressure inside the bean helps produce audible pops. This is an event, not one universal temperature.
4. **Decide where to stop** — More time and heat change roast character. Cool the beans promptly at the chosen endpoint.

## Motion layer

Lines drawn without a fill draw themselves. On load, the cover's strokes draw in over about 1.4 seconds, staggered. In the pinned scene, each plate's strokes draw as you scroll through the first half of its quarter and stay drawn, and each plate settles in from a 3.5% zoom. Scrolling upward undraws them in reverse. With reduced motion, below 960 px or below 680 px height, the strokes are simply drawn, with no zoom and no animation. Dashed lines are left alone. All of it lives in `src/motion.ts` and `src/motion.css`, loaded by a second script tag in `index.html`.

## Interactive activity: Compare endpoints

Inspect two stylized endings to the same profile. The controls expose Lighter endpoint, Darker endpoint. Keep the accompanying text readout in sync with the illustration.

## Rebuild and verify

1. Use `python3 tools/rebuild.py stories/food-drink/first-crack/website-prompt.md ./rebuilds/first-crack` from the collection root, or create the files from the fenced blocks below. Copy the text exactly; decode `base64` blocks into raw bytes. Every block carries a SHA-256. No runtime asset download is required.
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
SHA-256: `20b00349cc4ed2cc41296413f81640a270c00b51d9966621445e18becc53cf0c`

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
  --paper: #f4e5cd;
  --ink: #33251f;
  --accent: #8d4626;
  --wash: #e2c49e;
  --mat: #33251f;
  --light: #fff0d2;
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
SHA-256: `841b257e2174df91a3453eb4f6b5a8e221a5c5f5ebf44d3655380427789f4bbf`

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
  "title": "First Crack",
  "deck": "Color, sound, and aroma are clues to what is changing inside a roasting coffee bean.",
  "layout": "feature",
  "visual": "A roast profile in four cues",
  "cover": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#33251f\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"translate(172 126) rotate(-27)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#a6ae69\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(299 126) rotate(-10)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#d1ac70\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(426 126) rotate(7)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#b88151\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(553 126) rotate(24)\" opacity=\"1\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#80523e\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M85 352L655 352\" fill=\"none\" stroke=\"#c6aa89\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M85 337.52L196 293.32L307 269.4L418 249.64L529 241.84L640 234.56\" fill=\"none\" stroke=\"#edab67\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"85\" cy=\"337.52\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"196\" cy=\"293.32\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"307\" cy=\"269.4\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"418\" cy=\"249.64\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"529\" cy=\"241.84\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"640\" cy=\"234.56\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><text x=\"84\" y=\"389\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">EARLY</text><text x=\"660\" y=\"389\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">LATE</text><text x=\"360\" y=\"424\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">ILLUSTRATIVE ROAST PROGRESSION</text></g>",
  "frames": [
    {
      "title": "Green coffee",
      "note": "Unroasted beans are pale and dense. Color is only one piece of the starting condition.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#33251f\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"translate(172 126) rotate(-27)\" opacity=\"1\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#a6ae69\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(299 126) rotate(-10)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#d1ac70\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(426 126) rotate(7)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#b88151\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(553 126) rotate(24)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#80523e\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M85 352L655 352\" fill=\"none\" stroke=\"#c6aa89\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M85 337.52L196 293.32L307 269.4\" fill=\"none\" stroke=\"#edab67\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"85\" cy=\"337.52\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"196\" cy=\"293.32\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"307\" cy=\"269.4\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><text x=\"84\" y=\"389\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">EARLY</text><text x=\"660\" y=\"389\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">LATE</text><text x=\"360\" y=\"424\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">ILLUSTRATIVE ROAST PROGRESSION</text></g>"
    },
    {
      "title": "Yellowing",
      "note": "As water leaves the bean, its color and smell change. Roasters track the pace of these changes.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#33251f\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"translate(172 126) rotate(-27)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#a6ae69\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(299 126) rotate(-10)\" opacity=\"1\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#d1ac70\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(426 126) rotate(7)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#b88151\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(553 126) rotate(24)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#80523e\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M85 352L655 352\" fill=\"none\" stroke=\"#c6aa89\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M85 337.52L196 293.32L307 269.4L418 249.64\" fill=\"none\" stroke=\"#edab67\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"85\" cy=\"337.52\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"196\" cy=\"293.32\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"307\" cy=\"269.4\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"418\" cy=\"249.64\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><text x=\"84\" y=\"389\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">EARLY</text><text x=\"660\" y=\"389\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">LATE</text><text x=\"360\" y=\"424\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">ILLUSTRATIVE ROAST PROGRESSION</text></g>"
    },
    {
      "title": "First crack",
      "note": "Pressure inside the bean helps produce audible pops. This is an event, not one universal temperature.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#33251f\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"translate(172 126) rotate(-27)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#a6ae69\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(299 126) rotate(-10)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#d1ac70\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(426 126) rotate(7)\" opacity=\"1\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#b88151\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(553 126) rotate(24)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#80523e\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M85 352L655 352\" fill=\"none\" stroke=\"#c6aa89\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M85 337.52L196 293.32L307 269.4L418 249.64L529 241.84\" fill=\"none\" stroke=\"#edab67\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"85\" cy=\"337.52\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"196\" cy=\"293.32\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"307\" cy=\"269.4\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"418\" cy=\"249.64\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"529\" cy=\"241.84\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><text x=\"84\" y=\"389\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">EARLY</text><text x=\"660\" y=\"389\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">LATE</text><text x=\"360\" y=\"424\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">ILLUSTRATIVE ROAST PROGRESSION</text></g>"
    },
    {
      "title": "Decide where to stop",
      "note": "More time and heat change roast character. Cool the beans promptly at the chosen endpoint.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#33251f\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"translate(172 126) rotate(-27)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#a6ae69\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(299 126) rotate(-10)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#d1ac70\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(426 126) rotate(7)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#b88151\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(553 126) rotate(24)\" opacity=\"1\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#80523e\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M85 352L655 352\" fill=\"none\" stroke=\"#c6aa89\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M85 337.52L196 293.32L307 269.4L418 249.64L529 241.84L640 234.56\" fill=\"none\" stroke=\"#edab67\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"85\" cy=\"337.52\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"196\" cy=\"293.32\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"307\" cy=\"269.4\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"418\" cy=\"249.64\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"529\" cy=\"241.84\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"640\" cy=\"234.56\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><text x=\"84\" y=\"389\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">EARLY</text><text x=\"660\" y=\"389\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">LATE</text><text x=\"360\" y=\"424\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">ILLUSTRATIVE ROAST PROGRESSION</text></g>"
    }
  ],
  "demoTitle": "Compare endpoints",
  "demoIntro": "Inspect two stylized endings to the same profile.",
  "control": "Roast endpoint",
  "options": [
    {
      "title": "Lighter endpoint",
      "note": "Stops earlier, leaving the bean lighter and the developed roast flavors less dominant.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#33251f\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"translate(172 126) rotate(-27)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#a6ae69\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(299 126) rotate(-10)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#d1ac70\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(426 126) rotate(7)\" opacity=\"1\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#b88151\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(553 126) rotate(24)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#80523e\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M85 352L655 352\" fill=\"none\" stroke=\"#c6aa89\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M85 337.52L196 293.32L307 269.4L418 249.64L529 241.84\" fill=\"none\" stroke=\"#edab67\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"85\" cy=\"337.52\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"196\" cy=\"293.32\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"307\" cy=\"269.4\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"418\" cy=\"249.64\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"529\" cy=\"241.84\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><text x=\"84\" y=\"389\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">EARLY</text><text x=\"660\" y=\"389\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">LATE</text><text x=\"360\" y=\"424\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">ILLUSTRATIVE ROAST PROGRESSION</text></g>"
    },
    {
      "title": "Darker endpoint",
      "note": "Continues longer, with a darker surface and more prominent roast character.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#33251f\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"translate(172 126) rotate(-27)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#a6ae69\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(299 126) rotate(-10)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#d1ac70\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(426 126) rotate(7)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#b88151\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(553 126) rotate(24)\" opacity=\"1\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#80523e\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M85 352L655 352\" fill=\"none\" stroke=\"#c6aa89\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M85 337.52L196 293.32L307 269.4L418 249.64L529 241.84L640 234.56\" fill=\"none\" stroke=\"#edab67\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"85\" cy=\"337.52\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"196\" cy=\"293.32\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"307\" cy=\"269.4\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"418\" cy=\"249.64\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"529\" cy=\"241.84\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"640\" cy=\"234.56\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><text x=\"84\" y=\"389\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">EARLY</text><text x=\"660\" y=\"389\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">LATE</text><text x=\"360\" y=\"424\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">ILLUSTRATIVE ROAST PROGRESSION</text></g>"
    }
  ],
  "sources": [],
  "method": "The curve shows relative progression only; it is not a roast recipe. Probe placement, batch size, and machine affect readings.",
  "audio": null,
  "table": null,
  "lab": null,
  "category": "Food & Drink",
  "volume": "03",
  "issue": "02"
};
```

## File: `tests/behavior.json`
SHA-256: `b7b494636b53539f70923a7aca8c6a75a925a4b9eabf30e148bc1a0b2cac9f54`

```json
{
  "frames": [
    "Green coffee",
    "Yellowing",
    "First crack",
    "Decide where to stop"
  ],
  "options": [
    "Lighter endpoint",
    "Darker endpoint"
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
SHA-256: `d08a7f528d090620aedae9c5a424af077b3e9678aa3992f2a37789503415958a`

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#f4e5cd" />
  <meta name="description" content="Color, sound, and aroma are clues to what is changing inside a roasting coffee bean." />
  <title>First Crack — Scroll / Studies</title>
</head>
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script><script type="module" src="/src/motion.ts"></script></body>
</html>
```

## File: `package.json`
SHA-256: `1b9f53b38e688b167ead2485b30b2ff8707957661f96c3e3a9dc8327e851b7b4`

```json
{
  "name": "scroll-studies-first-crack",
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
SHA-256: `0e9114f66edc97b92d03cd35c70d1f670e9814d543502528b29bd73b31ac1e14`

```json
{
  "name": "scroll-studies-first-crack",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "scroll-studies-first-crack",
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
SHA-256: `d6d897679a9033d7160a4c42e3b514d6c0a020a8acdf1cca2a0b337993ec3999`

```base64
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
C4tX/72sbHOZa1FOrJVXh96ZOVo/0lq6YUPZpAuKTbrskQnLPgEAAAAMOq05zy7WlW452DJnUu+1
fer8ux+82997i4prx+O3Ll8l5t320M1z7O4tK//fimXLK+++78fdZ5Rd5atX2pbctvS2OXnSmdlK
+5o3Vr1VumRc9+6Pui1rN7hGLuldmB8Xf3vpc6/bb7r2sbsnZkdr6dv+veyttWWLxnTVrUsnv1dt
EdNuml547HV9zvlLn3DFtUXl2I+e6OobcNeyDamX37b8/mmm+nXPrnj07jsq73r4pkknfAT89e+v
XHfxbXc/Mq/YJKUY/++O5StbJ11/2/JF0zJF5Y4NpW6XEGmuPf/vjl+s1s67fum1c4q19Vtee+rx
5fe57rp/cb5ry7MrVtbMW7p06bRMbWt1aWnN4G1pSBB5NRk1lSy+eI5dtK77fzde9pVLr3vk3xsa
fT1e7XJ5/NEtEiPtx/o6+Hc+dd/Sb159e7SRRPbpl5/fvR/E7291RwMqc2rX1gqNuasqxOVyD1KF
kOvg6lV7tdPOW1Tc12xMlz1dSkO0/vJVy265+Nybf/jo2n0ukXA6c2b0kXS5W/teK+Xf+ejVX1lw
5mXR4yt/XP/pR5U27eIl02yi/q0Hr7vqnK/c9fNVe1oovwIAAABky1Ky8PrLJ7auvPuyc6+96rq7
fvjg82tK23zHuHPLlrfW1meef9O1F5RkpmWPPOv6by8uaFy3euenDTuN05Zce828kWlarU6rLZi3
sNglpQxt0df4Gzes3ilKFs5LaB2Bed6VNy2eXmjW6sxaS7H0zqUP5qCz69+rXPdWmXnS+XMyxUA6
zqPnq9+8akN78eJvX79oZI49c/ria286P1P6qEpb+/B+tUWLb7ryrJJU6WF0lb21usx0/k3f/tq8
kTlmU07J3C9cPldKbVpKX19bmbfktv+7YE5+mj1z4qIrr1+cWrpqg3TK39/a7jfnTSuJ3j+tYNz8
8xdNl1X5hpBdBYeu+Lxf/nP6zrXrVq1dt27DW4/esbfs/k9jv75xVZZHG81oJy65+4YLCo7x1Rrc
L2LLltdXV2Yuuml6fxrwpM696cHnz9+8evXatWs3bHju0S1l7sfuv2RMEiRsh3twaKWk6fCt5nFf
e/iReRvWr1791tp1O1evuLusbxkkAAAAgKSUOvf6u/97TVtFWXnplvVr1750343PFiy+7eGb5qYd
uZ7yu+obXdq8aYc7X5htJcW250oPtrrmRVcw5szi4s9q53UF0xdPe37F6s0V8xZlV65fXaqZtnR6
TgLXaFpjQUneZ70EzXnnnz9y1XOvbWmdNF97cPXqavu8/5sWXwF7Hxzz0dO21tT7bSXTDncbNUkf
rXZtY6XLP/dEyz2tfWRJdveD7HdV1ri0I6cVH7FYlm5vrHdFT0s/2vPm7KJWlyiYNq/Ev2LZ1XuL
i4umzZu3aN70iQQcA06bOfH8y6Sjbt0jNy57a+3KdUvmXNJdPmQ2G6X/b62Uvk+mpx31a6+deNPD
3y5Yu+KO53auWrl58aGKKa3WHt3x4Xe1+aOFHAFXq7vrvZkG44vpr1733Hp/yZWL+93FV1iKp19x
0/Qrrjn4zB1LH9/y0nOl834854RZj0Zoo7tF/CIQDXKklE4c2vnzeT5Xo/QsF3aT3dznR+IYPTi6
mArnLPr2nEXXVK5dduOjG1a/tO7ySRdkCwAAAABypU0tLJGO6RcsuWrzo3fdukr6I3/6FwpEP0kL
kp4jETKnnT/d/OBbGyqnl6x+q9I+9/ppie2NqO3eQX/4xex5501b+eSqDdXF5rfWteYvXjR2kE7E
Hu3RW9Sfd3BkWbxW03Npd6xVnNY857Ynlh5tLTbv7ifyNqzbvKX0YOlzK557PG/x3XfdPk9Osy/l
tUXFvW/duvWV7u4Xur9aflfTp/sntPaS6dGVddlLj67cXOePljPt3FLtPOJ9aDPnLrnq/GzhWvf8
qtJD78pcMEl6Q3/Z5i2VftG6d92WJiEyiktsg9CAw1n61nOlpjmL5xX2J03xte5Ys/bTXR7a7ofC
3doaOPFbak3ZdilJqSmNPjL+urLNla5ogGr//L/ub9zw3Ftl0UKMSQVxF4a0lK5fs6Xx0Nfi0Feu
3UWXYAAAAGCY0NgLpDPE7vquXeq9z6BqzdmZZn/NlvpD6y/hai8tc2uP3VsgbdrCefaDq1a+tHJd
Y/a804sHuFBdlz3x/Dmm0lWvP7dqg6t44by+tA6QogTRh/VXX3326FnsI7O17rKyw90Y3JWlNX5z
XoF01llKZsza6EaST19VX9p4jF4FWntBntl/cEtZ25G3F4+0+/euK2086pvp7CPnL77s5qW3/+GJ
B5cUNG5YV+4UciKzMbH1a/+2bO2K6IBSe6C+rCZaXlA88dPpIUJXPO+aRa8vW12zZeXyr6yKDjr1
T7vtiWn5R8Zv9omXXz5x7aNdRRx3z8vRRltaXD4n4751W1Zcd+3jWk903V183uIjY8KatQ/eVdpd
y6A1Tlty8829oqzjv/ZY2jasWldfMG/pnH6mYq0HV973l/uELbsgU+uvrqyXvrVGTiu29eEtU0sW
TbSve7/08R9fvNIoXB7pe6l43pzeEYZny+N3feXRptbo903R+UvmfBq+uHeu/OOja2vqK9ulFzY8
+uA3n8tcdP3NX5vWo/bEv3PlsqWrPx0Tu+imm7/WVZnir3ztwQe3RL8tszX++vLoT72CscVyq3cC
AAAA0M255fkVq8WceWO7l2Ouys3PPbXTbz93Wtcf+fbsVP+6vfWt87qHFaRNu/jy4rueevRvJbdd
1t1kdFVl5vldm/SPvn42jzz//PxVj/+3UjvxpkUjB76eInXa+dPtt770XHQi5/Q+nHvW2rMzta6a
snr3XHsME2eP++jZpy85P/OOlU8+nn3tkq4mo4+ubiu5/ryuXTO24ml5rpVr15ZNv6LY1LLlrZUb
msQx0h9LtA3ihkcf/X8F4spPm4yKaYvnFpZcfM2cdQ+ueOQR//9dPm9cjmjcvG79BjF2yfkjXete
W9Wav2jexDF2rbNyR2m9sC+S2exLeQUcppLLr7zc//raSPBQcAAAEABJREFUdXvLWqUn/dh5iy+9
fknPeTyp82+76yH7kyue21DvamoVtmnTMo725daOWXTxvJU71657/rnS6TdL63Nt5llLl7oeXPHo
uhop3TCXXLz07os/P1rVVd/VvyNKY251+0SvGSvHf+1R+crWPbfBXXL9wv5GklIic8315c+tWr+l
cq/0z2VPO3fJNVee37cepTmLrr27Xjy+anNpvUeKikrmXXbbks/NW5IePXNGQUl0etMXPts7428t
21ta1vTpC+Vlre3Z0RSk17d0a2X5p+1vbAWfvtY+7bLrF2tXrd1QGX2MMkrOv/iaa86bLruevAAA
AAC6WAqmzyt4bfXKt0rLomsoYR87b9FND18+b3p0Ha4tPv/iOWtX3HrZS5+OiR15+f1LtY/+/alb
b3jQHx0Tu+T+qy6fdpxoQFsw79ySlXvLShbOKxiMJbaleOH5xa893jq9j+1FLSXnXV7y4KM3XvV4
TGNij/vomaZfv/R++98ef/Su57rHxN501/WLR3atLrVjFl97W/3fnrrxqkf9InvOpUvOn1i57hj/
hjb/C3ffZX7q2adWLH08WuxvLD7/hjnR2zMvWHqfeeWzTz21/LkHPVpzXnZ2RsniSV0bhdpLV/59
5YruypTo/e++fOSgzBVNGIWr5hOBoeHevGLpHRvG3v3YzfMHvIcNAAAAAMiGr+zFO259yX7bg/cs
GpQeEK49j9y6fEPJ0sduYxKCjMmrB8fw4nf7ixdef9OVc0g3AAAAAOAwf+O6lS+V2ucunjM4HS79
FWv/u7Z+5OLFY0k3ZI0KDgAAAABAsqhb/eB1D27Wliy85qae++UHiq/sxVtv/EuZfdri66+9ZlE+
AYesEXAAAAAAAADZY4sKAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA
2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYI
OAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4A
AAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAA
AADInlrIyoYNWwQAAAAAABh4c+ZME/KhcNV8IgAAAAAAAOSMLSoAAAAAAED2CDgAAAAAAIDsEXAA
AAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAA
AABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAA
kD0CDgAABAAAAOSOgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDs
EXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQc
AAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAA
AAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAA
AGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZ
I+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4
AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAA
AAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAA
AMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACy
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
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
0DwCDgAAAAAAoHkEHAAAAAAAQPMIOAAAAAAAgOYRcAAAAAAAAM0j4AAAAAAAAJpHwAEAAAAAADSP
gAMAAAAAAGgeAQcAAAAAANA8Ag4AAAAAAKB5BBwAAAAAAEDzCDgAAAAAAIDmEXAAAAAAAADNI+AA
AAAAAACaR8ABAAAAAAA0j4ADAAAAAABoHgEHAAAAAADQPAIOAAAAAACgeQQcAAAAAABA8wg4AAAA
AACA5hFwAAAAAAAAzSPgAAAAAAAAmkfAAQAAAAAANI+AAwAAAAAAaB4BBwAAAAAA0DwCDgAAAAAA
oHkEHAAAAAAAQPMIOAAAAAAAgOYRcAAAAAAAAM0j4AAAAAAAAJpHwAEAAAAAADSPgAMAAAAAAGge
AQcAAAAAANA8Ag4AAAAAAKB5BBwAAAAAAEDzCDgAAAAAAIDmEXAAAAAAAADNI+AAAAAAAACaR8AB
AAAAAAA0j4ADAAAAAABoHgEHAAAAAADQPAIOAAAAAACgeQQcAAAAAABA8wg4AAAAAACA5hFwAAAA
AAAAzSPgAAAAAAAAmkfAAQAAAAAANI+AAwAAAAAAaB4BBwAAAAAA0DwCDgAAAAAAoHkEHAAAAAAA
QPMIOAAAAAAAgOYRcAAAAAAAAM0j4AAAAAAAAJpHwAEAAAAAADSPgAMAAAAAAGgeAQcAAAAAANA8
Ag4AAAAAAKB5BBwAAAAAAEDzCDgAAAAAAIDmEXAAAAAAAADNI+AAAAAAAACaR8ABAAAAAAA0j4AD
AAAAAABoHgEHAAAAAADQPAIOAAAAAACgeQQcAAAAAABA8wg4AAAAAACA5hFwAAAAAAAAzSPgAAAA
AAAAmkfAAQAAAAAANI+AAwAAAAAAaB4BBwAAAAAA0DwCDgAAAAAAoHkEHAAAAAAAQPMIOAAAAAAA
gOYRcAAAAAAAAM0j4AAAAAAAAJpHwAEAAAAAADSPgAMAAAAAAGgeAQcAAAAAANA8Ag4AAAAAAKB5
BBwAAAAAAEDzCDgAAAAAAIDmEXAAAAAAAADNI+AAAAAAAACaR8ABAAAAAAA0j4ADAAAAAABoHgEH
AAAAAADQPAIOAAAAAACgeQQcAAAAAABA8wg4AAAAAACA5hFwAAAAAAAAzSPgAAAAAAAAmkfAAQAA
AAAANI+AAwAAAAAAaB4BBwAAAAAA0DwCDgAAAAAAoHkEHAAAAAAAQPMIOAAAAAAAgOYRcAAAAAAA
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
```

## File: `reference/1440x900-scene.png`
SHA-256: `f3d7db0075827e1cddbb01f0d915a05e632c0c79930f005b04b7daf51847a0da`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdCWCU9Z3/8d/cd67J
nZCEAAlCIko8AA+oB2qLuhXbLfbA7q629Whdta1HW7Vbj12Pf6u2W7VbdbcVtxW2VVoVpeVQg0cQ
TTgSIAfkTibXHJl7/s/MAEIScpBJMk/yfnU6PkyemUxmJpP5fZ7v7/tTl83LFwAAAAAAAHKmFAAA
AAAAADJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAA
AIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAg
ewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4B
BwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEA
AAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAA
AADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA
9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0C
DgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMA
AAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAA
AACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA
7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsE
HAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcA
AAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAA
AABkj4ADAAABAAAAuSPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAA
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
AAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAA
ANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2
CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIO
AAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAA
AAAAyB4BBwAAAAAAkD0CDgAAAAAAMIRQKCTkg4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQc
AAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAA
AAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAA
AGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZ
I+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4
AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAA
AAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAA
AMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACy
R8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFw
AAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAA
AAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAA
AJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABk
j4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPg
AAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAA
AAAAgOwRcAAAAAAAANlTCwAAACBCp9PodDq9TqvTa3U6rV6vFSHR7/a4XO7+/vDJ4/EJyFmCxZSa
mpyalhw+tyalhTdS1Gql0+V2Ol39/Z6+PkdtXVNV5f6enj4BALJCwAEAADCjpaQkZmWl5WSnZWSk
qdQjl/c6nf3SqaWl4+DBw9JgWEAOSkvnnX/+4ksuWmpNTRrlVTo7uvftq63cvb+iYs+BA4cEAMQ9
Rdm8fAEAAIAZJjc3o6AgZ1Zupk6vFafKZuutrT0snaQj/wLx5/RFxSsuPPvCC8pS05KH3MHX7/I4
7CERVGt0Kq100qjUQ7weenvtH35U9c72nVu2figgEwaDTq8PnwzSuUGnUir7+90u6eRy97vcHi/V
WBiVUCikUCiETBBwAACAkRmN+qQkS0pKkvRZWatRa7UarVYdDIZc/Z7ozAVpfOty9nd19wYCQYE4
lpmZWliYK0Ub0pN4/OUBnyfg7Q/4vSHpKQwGpPNQ0C9tSF9SqtQKlVqpVEsbSrUmvKHRqjS646/e
2tJx4ODhhoZmn88vMNWk39LLr7hg9RcvycvPPnah3+OxNRx0dXV4XC6f0y79xkrRxuDrKlUqY7LV
mJRiTJZOaYlZOUr1Z0Xfts6e37302v/932aB+JOYaElLS05JSUxPT0lNTR5xf4fd5XS6GpvapYzS
6ewXwFAIOAAAwHRgMhny8rKk4/xpaSkDBsPD6O11dHf1SkmHdGy/tbWDvCN+SIOfc88tzc5OP3ZJ
KBjwOHr8nn6/1xUKje2Zko7za40JWmOiFHkcu9DvD+zatbeq6oDAFLGmJn1p9WWf//yFCQmm6CU+
t6urobazbn9Pc6M0UhFjpFKrU/LnpM2Zn5Q7S6E4MoOpo6Pr9y/9ZeNftvrJs+LA7Nm5cwpzpexS
rTn1/gPSc1pf11Rb39TvcgvgOAQcAABAxgwGXXHx7Py87OSUhCF3CAT8gchRfmlbpVBKFOGDvqrB
e0qDn7r6ptraxpaWDoGpo9NpyxYvmFeUf+xDqt/j9jq7vC57SIx5xDuAWmPQmhK0BotCdWRw1dfn
KH9vV0trp8Akkga33/j6Vdd95fNHRrmhkO1QbcvuT3pbGkUsaAyGrNNOzy45U6U5MoelsbHtkUee
q9pNnjU1kpMSpF/qOXPydLqBAbS9p8/R3evud/s8Xunk9fp8Ho/0hmwwGjT6SBvho+dGi1lvMhx/
3bbWztq6poMHD0l5pQAIOAAAgExZUxJLSudJBwOPvzAQCPR7nW5fv8fr7vf1B4In/cirVqmNWqNR
Z5LGu9oT5y9IhwRr6xoP7D/UzboMky4vL+v88xZrjw6BfG6nu6/D7439QVq9OVmfkKpQHom6DjU0
v/9BJXXvk2PBaXPuvueGWbmZ0nbQ7+84WN30yUf99l4Ra2qtNnvhmVklZ6i14d/xYDC4fsNbv3nu
FRo6TBqtRl0wO7doXv6AvirdbZ193b327l7pXIyFKcGSmpmWkpVmMBmPXeh2ez/9tLq6uo4qPBBw
AAAAmUlOTjj33NLMzLRjlzjc9n63w+lxevyn0jxSpVCZ9CaLIclssBx/eWtLx+49Bw8fbhWYeCqV
8pxzSouLZ0f/GfC6XT1tfu8EJg4KhdKQkKozJ4vIp+GAP1hZVVNZWcMYaeLo9dpvf+vLV199cXQE
0tt8eP+2tzzO0a5u09blSjTr9FqVGAu1TpdftjTztNOj/2xqbn/kkecqK/cLTCTpN3rhwrmlpUWa
Y1NRQqKvq7u9qc3W2h4Yd8GF0WKSkg5rVobBfCTpkLLpXZ9U799fHwyOt9QL8kXAAQAAZEOn1Zy5
eEFxcUH044v0OabP1W2zd/oCsTkeq1QoTHqLxZAgnSuPTuC3251799TuP9BAQ8qJk5Rk+dznzk1M
NIf/EQy5+to9jm4xKVRqrSExXWMwR//Z2+t48813XS5KOWJv1qzMRx7+15ycDBFZD6Xu/W0dB2tG
ed2awz1/29nscId/B684N3dhQYoYI3Nq+rwLLjGmpIrIGrtGlgAAEABJREFUW8d/PPrb11/fLjAx
5hTOWly2wHR0Okm/09XZ1Nre2Opxx34Bo4SUpILT5poTj8TTvT32v/39fekXWWBGIuAAAADyMH/+
7DPPOO3YKqHdjs4ue6c/OCHzrqWkI8GQlGy2Hpu94vf59+6t/eTTamZ6x1x6uvWylctU6vBh+YDP
47A1Bf3eIffs6nb12d0pScaEBL2IKbXWaEzKUEUmMnjc3rc37+jo6BKInbPPLvnpA7cYDHpp/NFW
vbvug3cCPu8or3uwue//ttcff8mXlhfmZ5rFWCkUOSVnzjpziSpSU/A///Paf/12vUBMpaWlLF26
KCUlMfpPV5/zUE1tV/uE97hJSU/NKyo0Hu1W++GHVbvptzIjySvgUGVbkwQAAJhhtFrNykuXzZ9f
qI6MgV0eZ2NnQ19/XzA0UXXI0u26fe4eZ1e/x6lQKLVqnUqlysiwzpub73Z7urvpzREzWZmpK1ee
p4o8s257l9PWHDpJaNXSZv/402Zbl6uxuddu96SlmJSqmH2KDUrJirNXeq7VOoP0Mps3N8/p7O/q
in1XiJnpujVf+OEP/ln6RQ74vXvf3ti8e1doLNFkeVVbZ+8JfVjq2/pKZqdo1EoxRvb2lq5DtakF
c1UazaJFxTk5Ge+8s1MgFjQa9ZJzT1+6ZJHBGM4f+x2u2qqauj01/U6XGLdgMOQLBFXKkz7j0ndp
O9wcDAQSU5Kk8W1OTrr03tLU2EYkPQMRcAAAgPiVlGS54vILUqzh44H+gK+lu6mzrz0QmqTPrL6A
z+Huk5IOadugM0qf4PPzs2flZvT02GlIOX6zZmVefMkSlUopRUrOrqZhpqX4vIEPdx0+lmg5Xd6W
9j5rklGnO/WVJgfze5xBn1djMCuUiry8LOnpbm5uFxif73//m2u+8nlpyOFx9H268RVHR5sYo8YO
R0vXCb9uPn+o2+6Zn3cqQwOfu99Wtz8lf45ap5szZ1Z2dvr27RUC4yP9vqy89LzMrFShEB6Xu3Z3
TW1Vdb/DKcZNCrK7HB6bw+1wS+/GPoNWrVKedPhq7+7tarNJGYdGpzWbjXPn5jU2trndo60VwvRA
wAEAAOJUbm6GdHhfbwhPHHD09x3uqD+1NqLjFAqFXB5nn6tXo5IOQuuMRsO8efl6vba1pXPiqkim
vYwM66WXLFNKh2RDIYetyecebs58Y3NvR+cJgyW/P3i4uVca7CQmxnK6SsDv8bmdkYxDmZ6ekpGe
cuhQSzBI29FTdO8937r88vOljb7Wpqq/rPe6TmXEa03Qf3LQNqBxZJfdYzaoM1KMYuz8Xm/nwZrk
3DyNwShlHDq9tqJit8ApMRh0K1acvWjRfCkQlN4qW+oOV39c5eyLWQsMm93t8h7pfyS93Xr9AfPR
iYpD8nm97Y0tSqXKkpSo1qgLC2dJMWV//xT84cBUIeAAAADxqKAg56LPnatUhWuSO3vb2npbpzZL
CIYC9v7efq/ToDGqVOrU1OTZhbm2zh4nDSnHzmIxXXH5BSq1ShoROTsbfZ4Rxr1Op7e9c4h9Oruc
0pfC01WUMftEGwr6va5etc6kVKml+zm7IOfwoVavj4VFx0alUt73k+9cfPESaburoXbPpleDgVMs
vNJpVVqNqq7FPuDy+lZ70axE4ylV8QT9vs7a6pSCQo3eUFoyr6fXvm9fncAYZWWlXXHFBcnJ4Qo7
l92598NPOpraQjGNfbsc7uNvLhAM6TVqtWq42UnSHejp7Op3ulIy06Rd5xTmtbbZqLmbOQg4AABA
3MnLy1qx/GyFUiEdPG+yNfT2x0s3BF/A1+vskj5wG7RGnU47d16e9GFb+vQcopRj1LRazeevuCA6
Ud/Z1Tx87UaU2aizdbs8niEWsnE4vR2djrRUs3rsHRlOKhTyOntUKo1Kq5ee5Tlz8zgIPCbSqPLB
n33v/PPLpO2OA9XVf38j0tnm1GVZjY0djl7nCTGT9DvXYnOdXphyauMZKXDpqj+YVlik0mrPPff0
vXtrm5qYkTQGixYVn3femdJzHQoED++v2//JXq8n9pNB+n3+wInVO1KYadCOnGq5HE6X3WHNTFep
lYWzcw8damGuygxBwAEAAOKLdFRQOvCrjKQbhztr+71xd+St3+tyuu1GrUmtUqdnWGfNyjx8uJV1
ZEdD+uh5+WXnJUcWWejv7ZByhFFdS6nITLP02d397iEqKby+QGtbX0pyjFtyhJOXQECjl6ITVUF+
zqFDzR4PdRyj8sjDt0uRgbTRuq/ywPa3RSzkZ5g/qbUNmC3kdPsNOrUUf4hTEvD5ug7Xpc+Zr1Kr
lyw546233nW53AIj0WjUl16yZF5ReMVuj8td9cHHttYOMTGkcMPtO6H2R8o7Egza0Vy33+ly9tpT
s9KVKuWsWVkHDhwKBJhuNv0RcAAAgDgSnrxwxQUqlTIUCjXZGvp9A8cbjTWdDXvaOpv63E6ftJvW
oBFTwR/09zq7pQ9SBq3RYNTPmZPX3tFFFfSIzjqrZPbsHGnD67L3946h36RSpcjKTJAyr57eIYag
gUCopa0vwaI3Gkc18hklv88d9Hu0hgS1RpWfn1NX10SMNaIf3futCy4I12607v304HtbRIxoNSqz
QXOgaeAaRo0dzgX5STqtSpwSv8ft6GxLnzdfp9OWlha98cZ2qrGGZzIZvvD55dbUZGm7p8O2+4Nd
XvcEFjepVAp7/8DKnRFnqRzjdvVLJ2tmmlaryUi3Hjh4WGC6I+AAAADxQgosLr/8AqNRL32Gbe46
5BzUmqGnzd50oCsYCAX8wX67p6vF3t1qD/hDWr1GpYndDIVRc3mcbq/LrE+QDmlKGYfX6+vs7BY4
Cas16YLzFwuFCHilUWWjGCPpU6s1xWQx6do7HYMHodIlre12g0FjMetE7AT83mDApzVYpKc4Ly+r
rq6RhSeH8bWvXXnttSuljZbdn9SWbxUxlZ5saOly9ThOmGgQDIZsfe4FBcniVHnsfUqlMiEzJy0t
WafVfkTD0ZNLSU78/OcvkDIO6fftUE3dwaqaUHBi8yClQtHvHTRLRTmqWSpRLrtTpVJZkhNNZqPZ
bDx0qEVgWiPgAAAA8WLJktNzczOkjY6+9l7XEJMXGva2+zwnliv7g47u/o7DvS67R61W6mJ6AH80
wkvJ9veZdGa1Wi3d+cQE8+HDrRwEHkyllNKr83V6bSgYtLc3hEKnWCtuNmkzUi2dNoffP8QttHc4
dBpVYkJMl1bxeULB8FwV6SB/bk5mbW1jgHVVhnLhhWV33H69tNHTdKhmyyYxAQrSLZV1Xf7ACb9f
UuSRkWJIsZx6sNXX2pSUk68zmUtK5u3Ze5BmHEPKyLBKv8JarSYYDO6tqGxvbBWTYvAsFSnVshjG
8FbfY+tJSE7QGw0pKYnd3X29vXaB6YuAAwAAxIVZszLPPrtURMoi2nqah9zn8L7Ok13d4/J1tzm6
W+0iJPQmTXj90ckSCAX6XD16jV6r1iUnJ2RlpdbVNQWDZBwnOOushbmzMqWN/p42v9clxkGrVeVk
Jvba+/vdQ0wY6bA5NWplUqJBxE7A65Y+Mqt1Rr1Bl5aecuDAIYETFRcXPPLwv0qHyvt7una/viE0
MRmQRqNMtuiqDw/sOtza5TpjrnU8A5vuxoaMogVKtfqcc0pfffXvzEUaID8/++KLl0jPb8Dn3/PB
rr6uUXXPiYnBs1SkN1ejVqMay9pJ3e1dGXnZSpUyMzO1urqetZ+nMQIOAAAw9TQa9eWXX6BWqwLB
wOHOupNVQPR1On3e4SYIBPzBvq7+jsZen9uvN2jUpzozf6xCItTX36sUCoPOZDIZs7PS6+qb+Ax9
THp6ynnLzhQK4Xe7XGNpvXEySpUiOzPxZC05Ortc0hgoJeUUe08Oye9xqaTXk0ZnNhuVSkVLS6fA
URaL8aknf2SxmLwuZ+XG9X7PBLbqtCbobX1uW98JfR/c3oBBp8qymsSpCvi8XqfDWjBXr9cZjYb3
3/9U4KiCgpzPrThHoVT4PN7K8p1O+8grH8XQkLNUpHhDpxnD27v0XuHz+lIyUqW/NSqVsrmZIp1p
i4ADAABMvcVnnpadnSZttHU3u30nbdVpTjR4XF6ve4SDq1I84rJ7Ohr7vP0+o0Wn0kxSzOHyOgMB
v9lgMZoMubkZdXVNNO2PWrnyPH1kcoqj49ApT04ZYPiWHN29/Ypwy4BYZhy+fofWYFGq1BkZqZ2d
PX19kzrMi2cP3H9LUVF+0O+v/MsGt33Cj+3nppo+3t854Elv7nItmmMdZe/JIbm6bUk5s3Rmy/z5
s7dv39nd3ScgRN6srBUrwot29ztclTt2evqnYKEZfyDkGdT7xqQfW4dpZ58jMSVJZzSkpSY3NLS4
3Sz8PD0RcAAAgClmMhmWX3iW9AHa7XW19w43r1s6gp6SlZCSaVEohcflH3EaSL/D29nU6/cGjBa9
Uj0Zk1bcPrc/4DUbEgwG/azczLp6KeOY6T0p8/OzpRGjtOHu6/QNahw7TmaT1ppsam3vG5xxdPX0
63XqBEss+3H43E6dKVGhUObNCj+5Xi8Lx4ovfGH5P/7j5dLGgff+1tPYICaeVqMKBEKNnSe8lqRL
/MHQ7CyLGIe+tuas+SUKpbKoqOAvf4lxk1Q5yspKu+TiJeE3Z1d/5Xs7fV6vmArSiNXpOSHXDoRC
CQbdWEeyvV09mXk5SpXSYjHW1o65zzFkgYADAABMsWVLz0ixJkobTbZD/uDIU9/VGlWC1Zg+K8Fg
1gX9QU94evbJP9CEhKvPY2vukz7UGhN0k/DRx+Pz+Pweiz5Bb9Dn5mbU1h6e4XNVLrro3HD5RiDg
tDWJCaDXq5MSja3t9sEZR6fNmZgQy7VjQ6Gg3+PWGROjk/lraurFzCaleA8+eJtarZKijfr33xGT
JSvF8MnBgd1G27v7FxVaNeNYUEl6cpUqVXRFlZaW9oMze1XRtNTklZedJ73UvW5PVfmUpRsStUrZ
1z/wu+s1qrEW7AT8frVGY0lOTEgw19c3ud1T9hNh4hBwAACAqSQdSVsW6c7Q5+rpcY5hjVXpQ4ze
rE3JsljDx2xDHpdvmAULpS/12Vy9HU6jRafRj3Z9wVPm8Xu8PrclUseRmWE9WNs4Y9dVmT07t7i4
QNro7+3wn3zy0TgZDJqkBMOQdRxtHY7UZJM+dk96MCAFakGN3iQ9uQF/oL29S8xUKpXyiSd+KGUB
Prer6vU/Bf2T15hT+tYKpWhoPWGWUOTZDxVkjquIw97emj5vvlqrmzMnb8P/vS1mKqs18fLLz5ei
K7/XV7XjY/dUzEw5nlcKv0+c8Se9BvSaMf9eO/vs2QW50p8PnVbb0NAsMO0QcAAAgKl0xhnz09JT
RLh843AwdCqzOVThgg5TWm6iRqf2uLwB/0nLJfzegK3FHvIHzcn6if4M5JW+WcBnNiSYzMbk5IS6
ugkpXoh/F198rk6nDfp9zu6JHUsYDZoEs761feACkNKgt73TkVUDIvoAABAASURBVJ2ZoI7dHCW/
t1+tNajU2syM1Nq6xhk7UeW6675wycVLpI19b290ddvE5MpMNlTVdXtP/H3v7HWfMS9lPJ04wkU6
bre1YI7FYpIGwNJxfjHzSOHdF76wXKvVSBHe7h0fuxwxnll2CoLB0IDFYhVjb8MRvp1AUKfTmZMS
kpIsBw8c9vqYZTbdyCjgmLzF3gAAwORQq1RFRQXShtPt8AXGVS2sVCvTZiUuWJo3uzTDmKA76X4h
0Xaot/rDJrdjwouTe1w9tr5wr/68vKxzzz1dzDzSDy6NEkW4fGMy1ixISzUtKske/OHW6wt8UtUS
2xoaV1dLKBhUqpTh9jGy+TgdS9IR/q9/7Uppo7Nuf0/TFEzlkA7gn1eSPuBCKe/45MB4a2o6DlZ7
neGk7GtfXSVmHml8eMklS6RcUnq33FdROclrppyMVj2wV7TXf4rtjRprD4WCIenHjPYGAqYKFRwA
AEw3RcUF0hhY2mjvafYFYnEkTaHQm7SpOQnmJL3PKx1oH7pmPlLK0adSK02JsexAOZjL69KpdTqN
Pi0t2e/3z7TpDEuXLjKbTUG/z9XTKiaF2aQ1GbXtnQOHZG6PX4ohYrioinScXzpp9GajyeCfkRNV
fvD9f5o3Lz/g9+3d9Gpgig6DpyUa9h3ucZ+4dLSt111WnDreo7ghkZybn5KSWLV7f3Nzh5hJlpx7
evRt+VBNbUfTJP3mjkjKs/pcJ6TSUmJp0mmUyjE/0QG/35xgNphNCQnmqt0HBKYXKjgAAMCUWbhw
rnTu83udsV5cw5JinHtmztwzs3TGoWuYQ0HRWGOrq2wNBSe2O0ZLd2N/5Kc766ySrKxUMWMkJpoz
M8NL/3ockzr4z8ywFOanDL78YL3N4YjlwpAeR7ffE25McOaZpxmNE5uUxZuSkrmf+9y50kbjJx95
XVM2f0Ea3F5YmjXgQofbf6htvHepdV+VL/LkrvnKF8RMMnt27vzTCqWN7nZb48HJWBNnlBThIo6B
40HPqRZxdDS1Sed6gy66PDkwJQg4AACYVqzWpOj8hW7HRM3el2KO086dlTPXqlINfUinp9154OPm
gH8CV3KV4pOmrkP+SH3KiuXnGAw6MTMsXDhPhIOkoMfZKybXnNmpiQkDE4dQSFTubRWxnajS3SLd
oHRsefGZC8SMIcUKP7jzn0R43d/epk8rxJSaNysxwTiw0+Tu+vFmasGAv21vpbRRVragsHCWmBmS
khLOP3+xCC+w7ar5eLeIM5pBrVX8/lNcoKqrvdPvC9f3zZwnF3GIgAMAgGklNzcjutHn6hETRqFU
pOcnnbYkz5w09DF2R4+7+sMmn3sCF4AIBIPNtsPSSFin135uxTliBtBqNXPmhEcOXldvKDTZq+Qq
FOKMkuzBqVaf3dPQOIaVekYU8HukH1DamDN3VlLSuBbvkJHLLjs/Lz9b2qjbsTUUB0sgF+cmD7ik
+nCPzzfe1LJ59yehQPhGvvH1K8UMIOVWF190rpTWSYHv3o8+DQQmMPY9NZpBbTh8p/ryC4VCtpZw
Y6DZs3NVSoaZmBq88gAAmFaiAUe/1xWY+AGwRq+etzg7d55VMdQHCo/LV1PR5PdMYMbR7+vv6G2R
NtIzrGeeeZqY7uYUzpJGSlKm47ZPTXMKvV69oChj8OUHajs9MX2iXb3t0iBfoVAsmRl9ZKWf9Pq1
V0sbfe2tXYfrRRwozksccEkgKA622MX4+Nyutpo90saFF56VlTX9JzKcecZploRwSV1tVbXbNVEr
Oo/HEBUcgVP/29EeaS8ivU1l56QLYCoQcAAAMH3odNq01HCjBKd7vOOQ0VIo0vKSistyNTrV4C96
3f79H7cE/RMYtXQ5uxz94R920enF074ZR8HsHBFZTjUYmLJVGLOzEjLSzQMu9AdCB+piOSUqFAxE
m4xkZqXlzICR0iUXL8nICL96D1eUi/iQaTUOnqVS19Inxq2pskJ6gpVK5eevuFBMa8nJCSWl4Tll
PR1dHc1tIi4NXv3XP44CInt3rz+ywPNMSK8Qnwg4AACYPmblZojIBILJCzgiDAm6+WfnDrmOrNvp
PbCrJRiYwIyjpbvR5/dJP7h0TFitVolpSq/XZaRbpQ2fKwaDzPEoKc7U6wYOfZtbez0xnZHktndF
5zJM+9ochUKxdu0/SBsOW3tP8xQsDXsy8/MHzlKpbYnBG4vb3tfb0iRtnH/+mWL6UioVK5afLT25
fp9//yd7RLwaXMEh5RvBcaz/3GsLT1jLJuDAFCHgAABg+sjIDB8E9gf8bl8sF7YYDbVOXVSWk5xh
HvwlZ6+7cf9EdTyVBEPBlq7wsNBg0J91VomYpuYU5obTq5Dw9k9qejWYWqOcN2dgsYw0KKo7HMtO
HKFQ0G0Pv2xSU5PTM6xi+lq+/KzozLJDH8VL+UbU/FlJAy7p9wTau2Mwz8LWUCsinRoyM6dt1dUZ
i+YnRjrI1FZV+7xTVnI1GqpBi8IGxrEMVk8k4EhKTjDoZ0rvZ8QVAg4AAKYPqzU8IOn3TM0Ckwql
oqAkw5o9RFdIW1Nfn80lJky/rz+6asz8+bPTUpPFdHR0foorGJzAtiajlJVuGVzE0dTcE9vlgT2O
7mi7zdKSuWL6+tKXLhOR8o3uxjhaQFSSnmxINmsHXNjUGYO3F1v9geiGFO6I6chiMZWWFkkbXW2d
nZG+m/FMqRgYcITGUcHRZzvS3zqTIg5MBQIOAACmCaVSkZycIG24fVPZyi7vtPTk9CHqOBp2t/m9
Ezgy7+xtC09UEeKCC8uU066Bv9FoSEsLd1eZ8vKNKCnMyssdeHjfHwi122IZroVESMo4RHjuVVZC
gllMRznZ6QsXhOOblqpdIv7kpJkGXGLrdYtx87qcjs5wT4rzzlsspqNzzimVfkeCgcDByn0i7g0q
4BhXwNHvdPk8XkEbDkwRAg4AAKaJ5KQEReRAnNsbgxHIeOQvTDcMOvDr9wVbamM5hWGAoAi1djdK
G9JIeNGiYjG95OVlhv8TEj5XXAQcklk5SYOXjG1ti/Hdczu6pMGWUIiShdOziOOa1ZeIcGGOp6Ou
RsSfxEG/yB29sXl7ic5SKS2Zl5BgEtNLZmbqrFnhX9jGAw1xPjklSjGogmOclVg9neEOwelp07OY
DnGOgAMAgGkixXrkiLrHN8WLEUqHLgtPz1QOGv3amvu8rgn8uO/yunqd4QxFGjWZzUYxjUTbiwZ8
7niYnxKlVitzswauJNre6QgGYjlLJRQMeJ3hpqpz5+bp9VoxvWg06ssuO1/a6Ni/LxSY8HWdT0Gi
aeBj3t4Tm7eXrkjAIQ2tL7hgus1SWbJkkXTu6Xc318VRy9jhKERsuezhSq7ERIsi1rcMjIiAAwCA
aSI6P8Xr9wZCUz9S0ho0BQszBlwoHYlvrp3AbqOSjr62YDCoVCnPOXtadRuNzmb3eyawj8kpKMhL
GTCACQZDtu4Y30m3wyZCQnpO587JE9PL8gvPMpvCSVxrdaWIS4nGgQGHzx/y+GKQsrm6bW57OLo6
//xpNUulqCg/KdJbtGHfwWAwHkOrwQb/xRhnMBENOKSk22KZnjPLEM8IOAAAmCaild4+v1fEh8Q0
U0KKYcCF3W1On3sCaxACwUCXo1PayMvPTo80rZgGLBaTwRBej8DvneLanAH0enVqysD5BX2OGM+Q
Cvil1C4cmsyZM0tML6tWLZfO7R1tru4uEZcGT1GR+HyxGbdHW42eVbZAp9WIaUGpVJx5RnhVY0dP
X/z3Fj0mJAZWXSnGV9TR7zySckazHmAyEXAAADBNmCKHgv2BeAk4JGmzEgdf2NU6sV0kuh2dgUBA
2jh3yeliWsg4ukiqzx1fFRwS86ApDHZ77Jco9rh6pfPklMTpNF6yWhPPiAyG26qrRLwy6dWDD+Z7
YhRw9LWEm+ZoNJqF02WVnKKiAoNRL23U7zso5GPworDK8VVwuF390eqVxEQCDkw2Ag4AAKYJkylc
LuELxFFPu4RUk9408NisrblPTKRgKGSzh4+dWq1J0+OYfzTgCPq9oVBAxBm9fuDz22ePfY/bcGvV
yLIO06mI47xl4akZoWCws3a/iFcKhWJwGw6fPzYBh7OrM7pROHs6PK3SY7Xo9HB7Y3t3b19Xj5CP
IQIO5XibZ/Q7wmksFRyYfAQcAABMByqVUhsp8/b746tpf/qgIg5Pv9/ZO7HrvPQ4u6JTdcoWL5Ae
GSFzqZH2sX5v7Csjxk+vUw+4pH8CpiCFQkGf2yFtFBZOo4DjvDOlc3tbc8AXR1VXg/kHxRmxWoXZ
43T43OG3gtmFOUL+5s3Li5ZvHD5QL+TDP6i7rUIhVON+jr394WfWbDIIYHIRcAAAMB2YzUdaIcRV
BYckJStBpRn4ecNum9ipFtLhyM6+cBGH0WQ47bQ5QuYSImXeQX88BhxG/RDdE2K7kEqUxxUu/DGZ
DJkZqUL+dFrN4sXh+Sldh+tFHHN7/I5BidWQT/qpcXWHizhmF+QKmYuUb8yXNpy99p6OOO2oMqTB
AYc6FqFwdH1cnW66rXyE+EfAAQDAdKA7uoJmIM5mMSiUioTkgQfx+h0Tfsi6r7/X4wsfQiwpmSvr
Ig5pSB+9//F5nF8/1Fg3MAErnvr6HdFZKnn5WUL+lixZpNGEH7quQ3UijrX3DC62Cpn0ahEj0Vkq
8+bJfn2cOXNmmczhNzp5lW9IPP6BfzI0ypgEHOH3K51OJ4DJRcABAMB0oFGrohuhOFgjdgCtYeAY
uN8xGcUIXfbw2Emv1xUXzRaylZBwZJ3FQNysj3O8YHCIYg2FYrwT+IcSivZYzclJF/K3LDI/xW2X
grhuEcc6egcu3GM2aGP4/LpsHSLSZzQnO03IWWnJPBFZHrWrrVPIits7MODQHv1rMh7+yFrCBiMB
ByYbAQcAANOB+uhH0mAo9rMDxklnGHi81zORK8UeI40do504ZL1GQ2Li0YDDF49TVOzOIe6VWjMh
nzB9nnAbjsREi0n+E/vPPTe8xE9XQ7yvtdHRPbCCIzVRL2LHcbTPaMHsXCFb6RnWxEg3zebaQ0JW
pL8Xgys49NoYBBzRKSriuL9NwOQg4AAAYDpQq46ECKGgDCo4REgE/ZNxP7sd4eGTNB7OyckQ8hSt
4AiGe8fGXXQlcQwKOHTaiRrPhGepRMi9iCMzMzUp0lelN7JOajzrGNQPODfNKGLH1d0lIkVnhYUy
DjjmF4drxAJ+f2dLu5AVe//AujClIlYVHEcCDtpwYJIRcAAAMB3EdQXHkG0a/JPRK6TH2RMI+KWN
BacVCnkyGcPVCsHITxGHnM6BAyStZqICjmDAF4yU5ORkyzWuiipZeKSkqK+tWcQxW5+7vXtgP+Dc
NJOInVAw4OoOT9IplG0Fh1armV0QXgWm/XBLMP7y5WEEg6G+QQGHQRubBivBo414VCoqODCpCDgA
AJgOAkc/WE9I94Px0ejVg+9VwD8ZQUxIhLqdNhE+5p9hscTyyPOkicZsuqutAAAQAElEQVRD0jhQ
xKXBFRwm0wTOuo8uFivfepyoksicqf6+Hr8nHqcdHfNuVVtInPCrK/0iZ6fE+PfI7bRL52npViFP
xUUFCmX4UWppaBKyIqUbg/Nwky42S+Qca9QSh22hML0RcAAAMB14j054Virj73CZYtQXToAeR1co
FB6myXS9WJ02XOAdtwFH36B+sclJE9ggw+cJ97xUa1TWlEQhWwsjDSkd7W0ijnX09Ncc7h1w4dyc
BGWs1yQKeMKzYIyGWLb2mEzzI9VhvZ3dble/kI9AMGR3DyzfUKsU+hhVcBwLteOvphDTHAEHAADT
gddzNOBQxF3A4XH6Bn/G1Wgn6X4GQkF7f3icVlRUoJZhsbQ2MoM9GJcBh63LFQgMfGpTkiawUibg
OTKGtKYmC3nSajVzCmdJG/aOFhHHtn/aOvjCM+emiliLrn9sMsky4MjIsEZb3rYeklv5hssz+G3Z
oo9dv4zPKjhIODCpCDgAAJgOPN4jx+JUyrj74+5x+QZcIn30VWkmL2vodYYn+avVqnlF+UJuoi36
4rOCo7beNuASjUZpNk9gT8Fg0B8KhB+KVNkGHEXz8pWRX1J7e/wGHK02V22LfcCFiWZtXoZZxJo/
8t5lMMhyZZxo942APyCv1WFdHr/dPfBtWaVUmPWxmZ8iwiV6BByYGgQcAABMB8emqKjib4qK2zWw
EFqjm9Q76fK6/IHw4zN3bp6QFaVSEW0fG4cBR0+vu6tnYE1+RppFTDC/N/xN01KThDzl5WdHNxy2
OB0S93t8r5UPsdzpBadnigng94ZnOZnNsgw48iMBh621XUbD+H6vv9M+xGyaZJNOEbseTqqjfa99
vjhtkIzpioADAIDp4LMeHPE3RcU9qIJDb5zshQP7XD3SudWaZDBMYAvMmPtsTk38DZ8O1A0xPs/P
nfDCimjAkZScoFLJ8nNsfl444HD39cZncwKPz/+HLXW9gxbHyUk1zJ81IaFSIFLBoVQqddqYlQ9M
jsyM1Oj7ia2lQ8iElG509A2Rbug0KqMulo+/JvJsBoNBAg5MMgIOAACmg2MfIuOwgsMzaLBkSpzs
+fY9zp7oRkF+jpCPuD0obLd7bF0DFxBNStRP6PyUqEAk4JAONUtxlZChvPws6by/t1vEH38guH5r
fUePe9BXQivPmiUmRsB3pE+t0SSzIo6CgnBWFfAHejq7hBycLN1QKoTVEuP3ZHUk4Ojvj+t1gjAt
EXAAADBNuN3RA6HxFXAEfAGXfeBnXGPCZJdR+KRhsTc8II8OL+UiGIzTFRb3D1W+UZg/GSt9+r1H
ht/WFFkGHNEKjjgMOILB0KvvNjTbXIO/tGxhpnXCQslja+XKbiGVwkizWFnMTwmGQl0Od2efa8iv
piYY1LFu3qSJNA9yuwk4MNkIOAAAmCZ8kVkqKkV8/XHvbnUM/vBvTpqCQ7XRWSqZGakaTWzWQZxc
k7Ws7ii0tTs6Op0DLkxOMqSlmsTEC4WCQX/4pZ6QEPuGlxNNrVFnZ6dJG/19PSLO/PX9Q4Mbi0ry
0k1LF6aLCeP3HanwMsmqgiM1NVkbmdMR//NTHG5vc5fD4faFhnobSTRq9RPwlqiJrG/tpoIDk46A
AwCAacLuCI85NerJbm8xPFvrwCGTKVGnVE/BJxBHf/ieKJSKvFmyKeL4LBuKm3zD6fRW7h1i+Y8F
RRlisgQjLWMTEicjT4mtY6+9/p44quDoc3r/9+8H9x3qHfylBKP66vMKYth7crDA0f5BOln1x8nK
DK+YGwwG43l+itcfaOl2djk8wZOUmFj0mkTjhDzs0R4c/VRwYNLJ8QgGAAAYgs3Wm52drtfG0VFQ
t9Pr6hv4ATc5Y8IX2hiSP+j3+Nw6jT4vL+tg7WEhB/FW+u73BXd+2hQIDLxXWRmWSei+cUzA51Xr
jHKs4Eg7urqt12EXcUB6gX18wLb901aff4jJUEa96ksr5ui0EzvrTXm0WWzAF49rIZ9MVqQSx9Hd
G4fzUwLBoNPjd3l8Xv9wc9wSjdoJSjdEOK4KTzhyOFwCmFwEHAAATBNdXeEDsGqVRqVUBuKjd0NX
c9/gC5PTp+zAu8vjkAKOnNwMpVIZt+0tjheKUITFQdVtSOyqanb1D1wTR6tRzZ83gVMYBgsGwpMa
zCajQhGfS5GcVEpKYnTD2z/1A79uu+evOw63dA19T6R0Y81Fc5MtE15VoVAdGY94fT4hE9IvZEZG
uIKj1xZHU40CwZAUakgnjz8wYtGX1aI36SZq2Rq1RhPtwdHbGxdBHmYUAg4AAKYJ29GP2nqNwelx
iikXCtkGTem3JOvVuin7+OFyO5PNqWq1Kicn/fDhViEH7n6PwahXxEHv2P11nbbuIQbDpy/M0mon
9e4FIl0bFEqFxWLu63MI+UiOBByhYDDgn+LB/Pt727Z/2nayr05auiFRqY8GHF7ZBBzp6SnRVYp7
u6Y+4PAHgv1ev8vr8/iOhbbDpRtqpcJqMeg0E/g7azpaXdXTQ8CByUbAAQDANCGN9Pz+gDR6j5OA
o8/m8vsGVkmk5iSIqePyusIrrypEZmaqbAIOj1cKOJSqKQ44OjqdtfVD9BrIz02yphjF5Ir24BDh
PqMmeQUcVmv49e929Imp09bl+sv7h7v6TtocIS1Rd82Fsy3GSZpzdOy17fF4hUxkZYbnpwSDQXt3
r5giHl+g3+fv9/h8gdFXMYUsBm2SFJhOcE8fozn8nhAKhajgwOQj4AAAYPro6upJT7fGSRuOrkHt
RXUGddIUNeCICoakQ50ug85oPTpTIP55IotoTm0Fh8vp/WR38+DLkxMNxXPTxKQLHi1/MBpltrBo
SnL4hefrn5r80esLbPuk5ZODttDJj/Cflpd42Tmz1KrJmxJ1LOCQUQVHVlZ4foq9a7IbcEjfzu0N
uHw+6TwQHNu3NmrViSatZlKiUqMlXMFhtzuDQVlNIcO0QMABAMD0YbP1SgGHTjP1AUfAG+hpHziK
S5uVJKaay+OQAo6UlKm/J6Pk8YRHfQrllH1m8/uCH33SOLixqNmkXbwoR6GcgvVdQqFgtBJHp42v
NYNGZI288Hz9/WLS7Tvc8/edzU63/2TzF1RKxefOzDpjbqqYXCrtkYkw0nhYyERaWop07uidvEoc
KSno6/fa3d5TSFT0GlWSSadVT15IajSHGy0xPwVTgoADAIDpI9pnVKOe+j6jnc19Az6Iq9QKa/ZU
lm9E9XvDXSS0Oo3JZHA6p2CcOVbuyDqLyimq4JCexI+rmvrDo+IT6HSqs8+YpVZPWevTUDCgUElD
Y5kFHCZzOHz0eyZ17Ux/ILjpw8Y9DcN1i8hMMVxx7ixrwhRUxGiN4cGw3e7y++WxiorZbIyu/OKa
lEQmGm043N6xFkOoVQqTTmPWh/8ciEmkUChMSeG3+s7OOFoLGTMHAQcAANNHV5z0GQ2FOhsHTk23
ZicoVVO/FIjXf2Sef0pKoiwCDpfTLZ0r1RO13sHwqve3d3UPfJTUKuXZi2ZpdVM5ayYacOjkFnBo
tOHnMRiYvJG80+3fsK2urfukL3WdRnnh6Vmnz0lRKKagGEei0YdDn67uOFqOZHhJiUeC2okOOIKh
kL3fK53GFG1o1Uq9Vm3QqCe0jegwLEkJykik0traKYBJR8ABAMD00dXd6/X6tFqNUWeawoCjz+by
egYO4VJz4qLthS/gCwaD0udva0qSLPqM9kUHUQqFUqUOBvxiEjW39jU0Dhx2SqPgM0uzTeYpThaC
wYA0hNLrpib3OWVaTfiz96Q9jz5/8H/erHG4T/rtTstL+twZ2UbDVI4IohUc3V1T1q1zrBIj5QlS
jOtyTtRav2ONNpQKEQ01pHOVcmqCqmMSIvOwAoFgRwcVHJgCBBwAAEwfoZA41NAyd16exZDU0dcu
pkhn48Cp6ZYUvc4YL2NRr9+t1xpTrPLoM2q3H1klRKnWTmbA0dvnrto7RAA0rzA1ZdKXTRksFAwn
aFq5BRwaTTgYCk1KBYfbG1i/te5k6UaCUXPZ2bn5mVM/a0yjD7+curqmcmWZMUlMDHfQ7Hf2hyZm
GqA/EGzrdY2mh6haqTDojhRrTFUBzmCJ1nDA0dFum+QOrEAUAQcAANNKw6FmKeDQqDV6td7td4tJ
53X7e20DD2ymZsdRmuDxecIBh0wWUuntPRJwqNQa/2S1bggFQ7uqmgcPTzLSzbPzU0QcCPcZDU+W
kdlHWU2kgiMw8UGV2+N/+e8HO3uHeMUoleKc4vQlC9PVcTBlTKIxhAOO7h7ZVHAkJIRLTlyOCVmf
2OMLdPS5hg03Qjq1yqBVG7TSqykunsHjSTmLJVLB0cL8FEwRAg4AAKaVpqZ2vz+gVqvMBovbPgUB
x+DuG2qtKindJOKGN5ITmM1GrVYT/ytT+nx+t9ur12uV6smbFVJ/uNs96Mi/xaw7fUGWiBPyPDas
ioxIQxO8dqar3//yloNdfUOkGya9+osXFGTGQQ3OMTpTuCCio1020xkMhnArVo8z9u+uLo/PZncP
8+LQa1TJka6hIl7RgANTLn5/PQAAwCkIBoNNTW3ShsUwNRUKvR0De3+kZltE3JRPS7y+IwM/KeMQ
chCdpaJSTVLA4fMFauttAy7UalRli3KUUz29/zOK487lw+0Kv/bUmgk8xOhweX+/ef+Q6UZWivEb
lxXFVbqhtyQo1eFHozHyriUL0YDD5/WKmOp1eTpPnm5oVIq0BEN6ojGe0w1JcrpVRGLZ9nabAKaC
vAIO0/Kf/OajD18Ln97571d+fdM1i5OO/KnX5qz59fqP3nl0bdEQUzHNJat//450rXVPrko/tv/a
364/clNHT6/cXhwOkM2zb/ndCZe/++vL80f8RGHOuebBX/xd2v9v//nYV2abj1yqyV/1/VfeidzO
337z+0fXLs8f00xRU9ntv/j7H29aah1px6G/+1HanGt+se6zHxAAMN011DeL8IhUp1VPdifIoD/o
dp1YE6EQabnxNRnEc3Smh1Yjjw4O0VkqKo1OTIr9Bzv9gYHjrNOK0nW6eKr8lef0focrPHtr4p7K
YCD4yra6XucQdUlzcxK+clGhSR9f5duGxOToxqFDLUIOFAqFNrIUTmyLv/r6vb2uoRMTpVIkm3RZ
SWaDVgal96nZmSLybNJ/A1NFjhUc3vr3tm2p6raWXXHPgzevHDky0FiLSrN1Xo8wFy2dbTnySa+n
auOr69e//V59+K2k+b2316//8/rytuPeV7orNr2+fr10+vO6TXUjzbHTlKy+7Y6VhaK+stqTu+KW
265fHC3E1aYWpWtt+yq27Kho1havuPbuW5Zkjfqjpjar5Jrl6fVbXq+0ndp3P/LV/JXX37iMZAMA
ZpDDja3RGniLIUFMLkfPwNUojWadOq4GxuEefkdGJnJpUdllC8/6UWq0iomvWHA4vI0tAycZJSbo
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
X/jWkShh86bynmeevOr6lX8uf7HpJD964wv33vdi1bEH6oGVa5e8VPFGgzZn5Y3DPIw9W5+4f+vR
m9jw8isbb3/oyUsvKbO+v6ll+IfxJEUcJ/mJvOZh78ZQt9S86ZcPP7ezRfppNz73gDn3mVuuXV22
/eFyMbqn7yjPvmcfeW5j+GFpX/fTnxcce1iOPIgnvOCX3nXdUsu+p759T/Rh3LBxh+3XD61ee8WG
8hcrRO6VX1liqX7lu999seLIM/Ivzzx59egazppK16xdmdX40vfvfKI8+trYvC76leEfFqo4AAAA
AEwWWS4Taym7ef27r3307v+88NC1ZZbGLY8/+MTWo/Xw9rotFd1Hts3pSxfn6uq3bdh59Kve9oqt
1V7r/GVFJq+tscYmStfe9tDtly8vMn22joS3raqm27Js7f33rb1mabpZjI2nfkdF/ZGRsza7dEWJ
trP89fKjl3ht1dLd0xYtLraO6tZaqqqbj8QJPkdLu10kZ1lN0s20VDV6sy+848Gb1q4qzjrZEhjm
3KVl6aK5ouK4715e1X30y6ai5aXZntrXNlYfGWULX/3ObfXe9LKl6aNfVcNT/9nt2+ur6+3arIJk
6erWogvLUh1VGz+b8OKo2VZRLwqWlp70DtdXHXdXa6W7askvK7WO/DCai8695dFHX3l9fWRtnZef
WVOos6QXWTVihIdxbD/R2J9NR82W6pYjrzxffdWOepFctjTXPMqnb6SH5YgTX/BlJem6ls/2F47a
rTvbdQWLSwo02uzisgKtrariWK8aW82OymYxKtFfpZYdmyoHFmWM/0UOAAAAADEh51VUHF5bc2N9
S4/j+KPEnm6H9+joTmeyWLQi++pn3rj6xBvoNps1wlb1+Hfva77lhuvX3Lxizc2d1Ts2bfjz+o1V
Dd6eTQ/fI5pvuHHNtfesvPaO5sotmzZv2LCtomU0q7R4vQ6n/ej90WpNZp1IXfmj11YO+AHazaOK
ELwej/fYD+cJT5HR6HRCK3w1Gx691bvm1huuuPW+K269q7Fi09vrN7yxqerEwadOY9Fqvc09ns9u
z2f77M5pwg+OLuPW5zfceuJ3bbaYRjcfJ/Lzep2e4+9w+Ja1OqHRWqUbMZfd/V/v3X3iNapNupPc
lMfRZv/su0p31Smke6LVDP8warMW3/Hoj1aKik1vvfRafXuLzWteft0d0p7HRVYneRiH/BlP9hNJ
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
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
HgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfA
AQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAA
AAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAA
AED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQ
PQIOAAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+A
AwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAA
AAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAA
AIDqEXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACg
egQcAAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4B
BwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEA
AAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAA
AADVI+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA
9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0C
DgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMA
AAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAA
AACq9/8DAAD//2eCieEAAAAGSURBVAMAe/x2CME8kAUAAAAASUVORK5CYII=
```

## File: `reference/390x844-demo.png`
SHA-256: `4a31530f280236e1ceff7bcbd55b0260194b899ffb37c0e05dbbca3aa8a619f0`

```base64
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
JEs3rQzzY5A/pe6rMmBY4bvvFpJHzlyxbd2aQDCXgKnlXtewHkPvjydPbPjsXHXJl6f/+kcT0e8b
ojm7xG15J/FP/7t35RPxv32D7uxoxnAvgSTQuUrVUN/5RIAXpm9TNxpYkbHxK9yxlurq0rJvstqw
d7dIAhj9+xvbqz875R+fvHZLIE1vdGEaqweTItqq9+3Ol9IXbElfSkpDZ8OHWUcK29ji6PiXAmlN
Zee//PBQC7Y2XdLvdbJNyjZrpsbS/LcO1+BzH1v1hr+HobHk1Dfbs3Q70uP7rTxjb22plClZkv6O
v0en8uMPCt8/wH53ywI/skvVU3nsyI6vdUGLlmwKZ+ur5R9/0NjUjfnfSbzPUPnNx4aoDVs2RzK0
3x07uf/9z7Atq9eEuKDfOirObM8u65j76Ko3BOi80tMXsrN0xu3LY+z1vwjTjZJjlTErE/76Wy99
tfT9Ayd3M9g7V/p5hC/ZktSzO78t7OX45/goWdTjAz0Cppx7Xcmu/Hg5ZuMfe252fP3+nwb1CGHq
7Sn538yAx5+K2bittqwodPFjjqaInCNeLlhdj95gQpfDjVz6duTAT1Gi+Kii379fWdK84I1Al4Gt
LmErE9ZEstE3D9Ja6d+qV8kPvl94yWtJxm8lZskw1UvPFKvZcWlrN4SzzKkJgj44sPvkhdrI+DCG
naRs6VQePVljDF42oDJhkhD29h1nP7u0ICPaqz/vgU+8jkwS9KuXaM1K5aUD8rJmkR+fRrQpj0vb
fJ9ZnZHsTypdVEiEz2dpn9ZZpU8LXLPOYvuw4l9LaFIdKTpVHRco4mJtZafkLbMX7diyNJhhPm84
L2tH4fFTjVGv+TPtlKCTb2z86xKz1zxqyZoKZdalyvplfmEMrwAfFk7Tcvn+YSEuGADcE+61JLXW
1y9YFdBaX2vs1tv81N3ZceNKJccvQPbZz+OQJAR9yFUY2r47JS281FCP+kr9m5xb2nqwQUly9YsK
ZFsfb0LWwe5TlU2B8TvXLei3p4zayktqI++J6EDWwG6soCh/5qWG8uaesMCRkrpDR1115U1mRLLA
b8CRjPsIxPyzxyvU2mgv82FOvny/wWEvphfbA2ts6iSFVa9S1nezIsJ5AwpC44YIAmgNxJ3kneh8
Qdig1cPgRYSwCy8p6w0irrFRpuplS0L8BgxD3MtfzKftr1Y2GvyD7Xi1WcH8QTccjctnYZe0HajD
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
YII=
```

## File: `reference/README.md`
SHA-256: `715c4781394307da29a30722aa703ab7e9068c744dcf6031084abdad0b5d86c8`

```markdown
# First Crack — screenshot references

Headless Chromium 159.0.8154.6 on Linux; device scale 1, en-US, light color scheme.

- `1440x900-hero.png`: desktop opening.
- `1440x900-scene.png`: desktop plate 03 at 62% progress.
- `390x844-demo.png`: mobile activity with its second comparison selected.
```
