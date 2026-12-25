# From Pod to Bar — Website rebuild prompt

**Scroll / Studies · Vol. 03.03 · Food & Drink**

Rebuild this finished editorial site in an empty directory. The first chocolate decisions happen long before anyone pours a mold.

## Scroll direction

Desktop: a pinned four-plate scene begins at the top of the scroll rail. Each quarter introduces a new plate; the final portion of each interval crossfades to its successor. Scrolling upward reverses the sequence. At widths below 960 px, heights below 680 px, or with reduced motion, the same illustrated steps open in normal document flow. The interactive activity works in both layouts.

1. **Open the pod** — Fresh seeds arrive wrapped in pulp. Fermentation and drying change the character of the bean before roasting.
2. **Roast and winnow** — Crack the roasted beans and separate the shell. The nibs are the pieces used for grinding.
3. **Grind and refine** — Grinding releases cocoa butter. Further mixing and refining determine texture and flavor development.
4. **Temper and mold** — Controlled heating and cooling encourages stable cocoa-butter crystals, giving a well-tempered bar its shine and snap.

## Motion layer

Lines drawn without a fill draw themselves. On load, the cover's strokes draw in over about 1.4 seconds, staggered. In the pinned scene, each plate's strokes draw as you scroll through the first half of its quarter and stay drawn, and each plate settles in from a 3.5% zoom. Scrolling upward undraws them in reverse. With reduced motion, below 960 px or below 680 px height, the strokes are simply drawn, with no zoom and no animation. Dashed lines are left alone. All of it lives in `src/motion.ts` and `src/motion.css`, loaded by a second script tag in `index.html`.

## Interactive activity: Inspect the material

Look at three stages before and after the material flows. The controls expose Nibs, Ground cacao, Set bar. Keep the accompanying text readout in sync with the illustration.

## Rebuild and verify

1. Use `python3 tools/rebuild.py stories/food-drink/from-pod-to-bar/website-prompt.md ./rebuilds/from-pod-to-bar` from the collection root, or create the files from the fenced blocks below. Copy the text exactly; decode `base64` blocks into raw bytes. Every block carries a SHA-256. No runtime asset download is required.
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
SHA-256: `89703734b5d3660fbd38c6c25cefcb3afbd791714bea33eca098368430441c83`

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
SHA-256: `04453bb98642b73c561e206c8381e161ee2c73b845cdf7634ecf4ee53eee4018`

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
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script><script type="module" src="/src/motion.ts"></script></body>
</html>
```

## File: `package.json`
SHA-256: `a987a04c297af9a3ae83a4489e9ec06a9f84d39cb0b3d7e0f5059d670c5d77b6`

```json
{
  "name": "scroll-studies-from-pod-to-bar",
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
SHA-256: `0b9158c554d7728c781392db328badab89773bd37589136899dd60e871a9494b`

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
SHA-256: `7d2e10b0600a6bcea8353ad4600125aed7bacab46110b98b5ee41230df0b232e`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdC0BT9eIH8J/ANh4b
U4bKUAbKQxRIARXJJ6ncfJRkYab+5WZaeCvN1820NC3NUjM1E9Msur6S4mLXR6GkKIWYQgUYghiM
ZKQMHRuDbYD/3xk+AGEbsJEHv5+7a/Pst3POzs7mft/ze9j095AQAAAAAAAAAAA2syIAAAAAAAAA
ACyHgAMAAAAAAAAAWA8BBwAAAAAAAACwHgIOAAAAAAAAAGA9BBwAAAAAAAAAwHoIOAAAAAAAAACA
9RBwAAAAAAAAAADrIeAAAAAAAAAAANZDwAEAAAAAAAAArIeAAwAAAAAAAABYDwEHAAAAAAAAALAe
Ag4AAAAAAAAAYD0EHAAAAAAAAADAegg4AAAAAAAAAID1EHAAAAAAAAAAAOsh4AAAAAAAAAAA1kPA
AQAAAAAAAACsh4ADAAAAAAAAAFgPAQcAAAAAAAAAsB4CDgAAAAAAAABgPQQcAAAAAAAAAMB6CDgA
AAAAAAAAgPUQcAAAAAAAAAAA6yHgAAAAAAAAAADWQ8ABAAAAAAAAAKyHgAMAAAAAAAAAWA8BBwAA
AAAAAIBBXMcJGz5K2jrKnUvggWVD2IXrOGRS5JwpQQFie41clpV28sCek8nS6nsF+KKxs6LmjPb1
EHGUspzkg3Efx10po8ud/FfsWDRRXFdILc/LP5UQt/NYUZn2zoqdek9dHPVciETEUxdnp+1cv+/I
5Tur5bq8vOO9KO/Sw2+sWH2m8r5dMvio6a/Ma9TmrdNEx9bN2nJFZUJ5vlfgnOiI8ED9DuflJCck
xNa9HK5o8sbVSwPtGxbXXdj8xvw4uZbfe8GOt55zl32z6J330yq5kqGbd8wOJpmrXvrwiJQ5vGPf
Xr1mhJB5hkZRfDnnQMy++Izy2weJfqTfXr2y7tHb1KlrViw5JmcKuPi/u2NRuKj+RtWn1rzx5rG6
p9u4Dw9/eVZYsLezQFOam5F5OC4hPu3OmgEAAAAAgG1olSRq1oSxgRJXAYfWznKzc5KTjhxIkmtp
lWTtWy+TuFnLfiz8u37x3674NPlY6TeLVtDaEGkhlVSaxS2tq934Ry/dPLp03asxx0tI6zR79Ai0
HrsCDhvvSbPXzA8Q0Nq3XKHli4PHR2iz01Ol8rs18LGLl64Z40zvapQKrth35AhJ7KErZfXOEaVM
puSLXb0Dnl7izCt753YkwRVNXDbvlSG06q7TaOxd/cJWrtLJXt2fXkbai53/+DB/krPtqNSUdIM4
9Vn43jx9XqOWy4mrd9BzU0qTk/brX6lOXpif6+TM5Qo9xDTmUBcXKrRaRUGZjphOqVByha5+IQs3
iN2Xrbvz4dfJS6S5hc4iF7GIR4i8tKBMVqDSNfoE0iN8+/3QlsrKbj/KDwxf83akD49Zs5w4+wwJ
i1KlJ6Zltd8BBgAAAAAA8+FKBq/YODdUlX54z76sklKVliPy8/Xm23PJg1FFV0njN6xL53MIczE7
aM68MO6Z2G1J+nhCqy7IbvmVaW158pYPk4l5POhHj7VYFXBw7T0CJQKiy9y+Yu7eEi2xEQf6uisV
d88Avl/4HCbdUKduXrc8rkjFFw0JtFc2WIU0fuU72y7b61siiINCxPwzTHMJvlfI5EAh0eR//Oq6
A2UBK7bOC3cPmRp4JCupnZoYcF18p44Wy9PiGrRGaR7fxdPHiRBZypKXPksuo59YlyA/jux2rFCe
vIH54PEDn9u9NdxDlrLu1f1nWxYk6DL3rJt/SDdy8dKVYyQTZ4TEZ5zKoyvXVp7d8uFZJo5dvXQI
ubCblrnv46fJj1+5btvFxq9CJPF15xHl2e2zlp2jIS5f0jtYpDApygEAAAAAgAePyDsoQKRI3rDr
/bvN2M9kMH8y7b7fWspcPJ4d98NsfVvyFfPjSoikz5zoaROZJvP0imxO4u7YnUlyWiNwCpm5+23f
rEOZguEhQe5C2bf7cgZF+qZtjN5wqa4Sw3UJXLF1rk/aulkbrrSkBlFdmHGpsG4NXs5TtTpeSX7y
mSLiEvjujkWuaUdyxWEjA525F+M/Lxs9vXvi/FePZtWtva75ieDI/EXHs+pvj76utasX8hJmLUrh
Tlq0fYYnj3iu+TpkDb2Ge3r7jLfPyVpSdWz26NWp1y9BI5emHty3Ke4Ss36+28tb3xqbt2XW2rpL
xfUbkujvj1PEJ+lCRwf5iNSJb7yxOtt54qxpU4d76vs35KcmJezcnUWrY1yn3hOjI2cO93QVMMuT
98R+fKc3wMhZkTNH+/qIhfTatKYwbdPKXfGXTaqiPiBYFXBodVqVjhCOx5CgoDOJZ6XVsows2b2H
bcRenkybhsKTsceKmFNRJT97Rt70qrhMkqe9cwoK3D3F9A3MS0+XVmu1+cnZinCx0IOe7u0UcDDd
N4L5svhDOSZ+KrRatYb+R+w5MsQtM6morKzk7BliXlqVPPlQWsGYCR5eAT4up/KkpC20WqYph8A9
KNQvR5ZRrpJeSW7bCgEAAAAA4G+kVCmUGnufEE9xWlaDWoy2/Mjb7/AadlHhuvgv3ThvLEnftmxL
skwYOiNqwaqlYu66N4/p62sCcfgkxTdbNq47I1MSO59ZwzYPDwt2uVTX+0McMiyYLz1sYlN3k9j7
jA+T79kXvTKT7jk/sNuTy4ZN8DuZpW+3zvcKmuDHyYpJz212e9V5cRvnitrURaXZo0eYlGHCsrdW
higOb1m3JE0hHh25dNaizeIt0VuMtn/ncEVBkwNTtr39RmKemjiIX9649Dmn/P0xdD2lXG/fUC97
Lpe+wj4LNs4L16btXLsvNU8tDgmfM2vRGv7GJXuLBMMjF0wSp27ZsjpNpnWSBAWKVWxrT8KuQUYr
LyQkXpATQWDkln07k/a++vJoEb/ewwJ9ziQvzG8+JpBMXrX64N73Vg6xJ/L0+BN1HxIbPtMWiGhU
aiXTTkGnZGIUItAvbA9OnpMjPElG4uFsU7MxrTT9QJJMQ8QTl6/+7tj67ctGBTkRs9PKZXKao3CF
Iq7JQRjPM+rTnedSPmduh14Y6XJ7sTyNvjo1/XJauHVzyqE3353eR4yxeQAAAAAAWEuVcWTboXxR
xKJDP2xL2Ltq+9pnJoeImvuNLwocFuqkOL5l34E0uUx6JT4m9nChMHi8751KgS730L5tx4pkqmqV
Spl7IiWX7zuxbm1cl5HjfbmXUxLN2o5AmZHw4e6MvDK6ueqS7JOpZcLQcZ5OzPZsfMYM89FmHk6z
bFcRA0ePKwmYGGhfcCj2w0NXCkvkZ+P2bTujEA8fFmxSjU+WyIyiKFepKgX+4eES9amY7duOXSks
K89LO/fl3nN5KiIODBvlIovfvO/AmSJm/YfitiUpfMaH+PBt+E72Am1pVgYtXym7fOlI3CkTexg8
OFg2i4rq4vG50xfPW3/kVLaM6x4UtWrp0nGiFtWUBWIxMzKFRrp/7a4DF5t7t1oyXEWbuYfQM0yR
fCi9BQPwaMuPr1026cUtHx+lyaJz8Pioze+Nt0TG0QpKmaygkLnl5smUd16RtuzSplcXT38j9pvT
+XK+Z/jcpZvn+Tsh4wAAAAAAYClmTIr3xz0+f/qiXQfSpMQ9bOnGDQffHtzUJCM2IncxXyvLKiy/
vUBVml6o5jpJxHXXqzWK3IzSuw0mVJfTj2QT//FB7nzC9wsKl+guHM0062ClOlm29F6AUSY9ckYm
CAwLdWGuPU8cLpanpVxo7dChpmr+6PFFEjFXXZB954AwI4bItHxnHyejV511RC5LL6zr82Ij8nam
x/xstrrhkaPLxSJBvcvSKTtjpkgEfGcRv7owIy2LG7Ty8/UHd7z6evTQIRK2zUnCvllUiL7jyaGv
6c19XHTM8pDwKSEHztzuLqWUKTRELHL3FHMzmmnEIY1dtD139Lw14yUTI4PiM+paTNHcjnnXBXx7
AfNp5NA7zNpU6vZoj8N3GxkRwL98JD6jxePclF3M+JLenHov2Lj0Ob/wqYEp6Unlxp6k03fM4dxb
wNX3/WnqpXJF+sFElQq51uTcrpkxOBjayrwzp94/c2qb16j1W6OCx4WPOpgTz7ZEEAAAAAAA7tKq
yvPSMujtANk3ctnq9aPDR0rSv2xpb3StTtmgk4s89VjOnMXDwr3TL4we5q7K3Jlh3vYUOo2y/lQJ
1bknTuZOmjYxxCWrLCzUSZZ4LL99JkNo8ugdNvq0BhESp8EKtffXYe+vcNGXn7Pt1Y0HmmgU8+OS
52VjRwcFe0sCxkU9PWNC4sqNq1k1sQu7WnDY+Y8bOrafXd0bevso8535t9/gatnlfGZIDvewl6MD
adpHs68hw90aNxNQlibviTslJ4IhE6YG2t1eVpgv0xAiCQqS2HCdPEf6CQlRFGSUtsMb6RQYNtlL
l56QltuSLmVcif/kcX3c6/JObd2H017gxDHeJEKrlsnVhAgDQsROXBuxX4AHjwlQlfe9VC5fNHJS
iAeNLKQ5uW3+fItDhk4e7lL3Tt3eFE8o5hMAAAAAAOgQdPJCer3ZXiTgMFVouoB396FqeZ5MxRX7
uzveXsB3DnK315ZJZc1UgmQZJ1PLnMdGhj833FmWlpJp4fYUWmnm4Qydz/gJUVMCuJfTjucZv/ZM
IxJiTveOnkoulWntPfycb9eWuPS+mKsqzS2rprU5uUrH4wsFt3uz2LtL7txvrLo4mznmQ/wcufcv
F0hC/YRNPk9bcuXI3q9Xv/3hjOnrvil0Dh4uEbGq3T27ZlHhuA+PXLl8tkYuk6k4IndnAZNN5Nz9
VKiyE3eeCFkzxjkgYl7cOIWcCLkXY2elFTWqntPT98Cx/NAZnuF35gdRXU6Lz5iwdIjnK59+MkfD
4dGPYiFd0miEUeexi9/yj65bhSLr4K51x+pHWYYfbe4ViUZNChKVpK9rYRcvrsh36vIJS/VTwNJv
B1cR/RKR5l42ocmJVnHhTI5ySJDPlLe+m6QjPCbwKziT3jDC4ATMWHpollDAfCXJjh9MK7w9nrDd
kOi5r4Q4i1yYFi7Bs5buiZCl7t616Uy9ZiM8z8mrVo+8M01sasz2TcxQPTZ8ybAF82cv1SiKS9S8
ullmZdKsEjTfAAAAAABgJaeQZ5aOI+lpt6tjfJegyTM8eWUp6bJKeklTJlWT4b4eTj8W6rMJWVpi
onTp5Ohpudq4ukFGJ7qUHo5hOuk33c++LP9wWunEKeGumvzYo5ZvT6EtTz2WrnwvbCJRX9hsyrXn
arm0VMmX+Ivtjpe0fMZZg0dPW5Z24Ez4u+OiFhbGxuoHGX15uLAw7kgqcyQVuXml/HHDJvqlb8uo
FIdMeC5QSJqpBJZlHNl/MeiV6Lkvk7j424OMktRD5/IyjsRmBC2MnruUG7c/Kb9QKwwdHRbETY89
JBWNjpjslH88KTO9pFrs5+vjRORlCiWrxhll1ywq6qxDCYe54SOHiD1ETI+U1GMJO/ecu9cdS1t+
fMM6opq9MMJXxBOKiDozT6ZsYkXVWUcT08fNDQ0MnxySTe44GQAAEABJREFUxkzMo5UfXruRv2zu
K0OcabqhzDv54Zq4+6dW5Yn022U4K504LXq0SfrpaTm5uxPTW/iRVRWmxR50njw8KMBdTNO+4uyU
+D0JB0zq5FJdeCx2tZjMGefrI7LXKEtzzyRs2n2p8fYFQgENI7JzDjBD1NwNejgiF4mPu/D230TO
HiJ7GZ9pNlL/nBeIxYLbd4UFTKOSSi2plmUcOXCCjB3u68o8XZF7OjF2d2Jy+zT8AgAAAAAAc1MV
pp8tCxs7JcpH4sxcGaW1szOx8/aknGXq4ZW5R49cGD57/dfD7kwTe2Xbyo3a6GlRazcs1E8TG782
ducZA/UXWmVLyZw0zeeimYcXbU5ZRkpyYdhz/MzDZ0y69lyWkRh/edErWz95rlXTxBo+eslbNq5W
Rc2ZtTRuiX6a2N0bN8Xp5wmlh2XPrm1OUVEbPoniEXlG4v4kqTikuW2UHFi5ThU9bea8pc/pm9UU
nIhN1S+PX/mOcsa0qBmL9s7nEKWiuKw092i6Vlut1XJ8psx9em5dZZYpv3r3FfNNXtMeOvX3kBD4
W3DtRi5e/W5I/uqXWjm3EAAAAAAAQIfE7zc+ZmN48ZZ33jzWLmNAOPV5feu80Ozts9Zm4Tose7Fs
FpUOhWvPLUw7sCUhFekGAAAAAADAXVxR+Ixwd1V6fFr7jHBp4z8uItyl9PixHKQbrIYWHAAAAAAA
APCAsPGOnLd7foAqL23/ln0HGg+MaH5MU5Gtke6q/OO7Yz88VMSuHhnQCAIOAAAAAAAAAGA9dFEB
AAAAAAAAANZDwAEAAAAAAAAArIeAAwAAAAAAAABYDwEHAAAAAAAAALAeAg4AAAAAAAAAYD0EHAAA
AAAAAADAegg4AAAAAAAAAID1EHAAAAAAAAAAAOsh4AAAAAAAAAAA1kPAAQAAAAAAAACsh4ADAAAA
AAAAAFgPAQcAAAAAAAAAsB4CDgAAAAAAAABgPQQcAAAAAAAAAMB6CDgAAAAAAAAAgPUQcAAAAAAA
AAAA6yHgAAAAAAAAAADWQ8ABAAAAAAAAAKyHgAMAAAAAAAAAWA8BBwAAAAAAAACwHgIOAAAAAAAA
AGA9BBwAAAAAAAAAwHoIOAAAAAAAAACA9RBwAAAAAAAAAADr2RBWCRnsTwAAAAAAAADA8tLOZRH2
6NTfQ0IAAAAAAAAAANgMXVQAAAAAAAAAgPUQcAAAAAAAAAAA6yHgAAAAAAAAAADWQ8ABAAAAAAAA
AKyHgAMAAAAAAAAAWA8BBwAAAAAAAACwHgIOAAAAAAAAAGA9BBwAAAAAAAAAwHoIOAAAAAAAAACA
9RBwAAAAAAAAAADrIeAAAAAAAAAAANZDwAEAAAAAAAAArIeAAwAAAAAAAABYDwEHAAAAAAAAALAe
Ag4AAAAAAAAAYD0EHAAAAAQAAAAA2A4BBwAAAAAAAACwHgIOAAAAAAAAAGA9BBwAAAAAAAAAwHoI
OAAAAAAAAACA9RBwAAAAAAAAAADrIeAAAAAAAAAAANZDwAEAAAAAAAAArIeAAwAAAAAAAABYDwEH
AAAAAAAAALAeAg4AAAAAAAAAYD0EHAAAAAAAAADAegg4AAAAAAAAAID1EHAAAAAAAAAAAOsh4AAA
AAAAAAAA1kPAAQAAAAAAAACsh4ADAAAAAAAAAFgPAQcAAAAAAAAAsB4CDgAAAAAAAABgPQQcAAAA
AAAAAMB6CDgAAAAAAAAAgPUQcAAAAAAAAAAA6yHgAAAAAAAAAADWQ8ABAAAAAAAAAKyHgAMAAAAA
AAAAWA8BBwAAAAAAAACwHgIOAAAAAAAAAGA9BBwAAAAAAAAAwHo2hD243b13vRXY58q5Z7cUFFRb
DXxq9K7HHU7u/O7181VaQgTd3ZbPGRDmZkdKr3297+zmbGYhJfIJ/s8iT+5Pp5+NLZGTthL5+L4f
5TfQmZReyl2zK/Nked1i239MGfrmaJGAEE3pjfO/5myJL7pUbeo6uSK39xcOEHyf9K/Taq2hTTMv
xPXeAu3JT75b8GsVc9eu8/P/HDJrgKNAXf7jd+dWfF9255VaefR/ZPUUz0foDl8p2PJFxrd/1TJb
dHTdtGrYUHtmJaUlN88n/7b+hzKjB0fU02P+U96P+ndxJtof9yYtOK3UGipe9wZ1ofc06oqCK9Ld
B7O/r9u6yG3Tm6H6rRONovxSbsHn/809KWceEvkN+mpeL+e761BfXfHuj9/KicfAof+Z04N7JWP2
xrxLQo9P3hzs+vPJZ/ddV9o5LV86JtJO+vq7Z7/XOc2bFzard8W3W069e+fdBwAAAAAAgIcEm1pw
aMvll+SEJ+rai9aNbWw9ejoQ3c3zRVqmKmvT+fk5gx93s+PpanjO3abPHvSkyPwvjevosiTqkYHC
qt+uVAj69F0+3fV23GDDce1pqyySnfz5agGny9DRwUseteeaularPv09B5KSuF/UptTJNSVXv03O
jaO3pJyTJXXP4IQ9NWQ+TTdIjcbecejk0CX9beu2zu0uefOfPo84W2t01s69PZf/0zOgQaKlLVVb
O7t0e/zZEe+PMLrDtmFPDHjS37b45/xvk4suKWqIaTTqSmLv0Me/7/v/euRRu3oPqOUnf5Je0jk8
MuiRJf8QiW7v0NVvk/J/LGFWXpyVH/ed9A/1vWfwens87tbM28qx/cdTg2f1rvntq7PrkW4AAAAA
AAA8fFjVRaVSfb6okggdAxytuByHR1y4RC6/VK6/8s9Ufa2Vv6RGvPbf/4uXa+y7PdnfweSIwVTO
vTwGOpM/kn58eeOPMVdqnH16PVpXL69Wfv7hkfHvnlmw69z6765piDXXxtrUldp1fnJk5+Lz+T+V
m1RceSV/875f1tDbwZw7zTFE/xjgSErzFyz57/iNuX8Qh6GPdtUnL1Z9BngG2NM6/7Exrx1+N0vL
6+3ZICAoylmw7L8RO6WlhBsw0KWXsdY8Sl0N0VVlJmWs2Hdhy69q00IE7U97jw9/7cTeKzXEpcfj
vTn3HpFf3b337ILY/GJCBCJbQd0m/irecjBjb3YVfbN/++G3Nd8XZVbWX1uXRwd1dm5iK9Z9BgYv
GelY+vOFFadvKgkAAAAAAAA8dNg1Boe2IPemhiPo48LliTp7CElp0fVipgJs5ewiEJGa4is3i6tr
i/+Qy4m1a28HZ2JeViIXuk5tscI+bIBAKa8i9oI+jndr7FYDnxr7y46ndj3bueCnc+tTlSY2InD1
8wmzu/ntT6ZWywW9PedPG7Cc3v7h2kcfSfAcO/eyJ8oS+R/qWmXJtQIFEbiInJm2ElxXN3seqbj0
Z5WyuupSLt2CbR8X2wa5j44eLuklNeGJRK72hresLb6i1HC6PPmUR0BLOzZV3jyZS/MbW4/uDbeu
f+NotFH6Z4UJvYe0ly6VO/v1CnC87xFhj1mTezirr8b8t6jA5J5BAAAAAAAA0JGwK+CoLS66WUy4
vXoLXF1EvTg07ygv1T/AtePyCFFWMl0btLoaDa3229lyzT3AiEBkS0gNz61X9FOejzDJBkdgX2/f
svPjfr5WrOP2GeTzuBvHpDXaCP4xoqs2N/ekvi2GKXguPZ4c6RNJb6MlffRb59rbCujWqrXaavra
dUodIXa2IrrExsrZ0ZruMNPy4vZhsRY4WvMarlCrq1Wq6UuxNtzgxdUv8P3JgoIsOenzyPwRnV17
eW97ddAz3U09f5QKHd06j1Nv626P/GfbM19NFyt/Pr/muzIT8p2a4l8K/rBzebyXbdO7at/1cT97
szfbAQAAAAAAAFZg2SwqSvn1Swoi6iUK8Oks0FVcKro92oK2kgk1BHZMxxCuvhatqWQq/OalraRb
s1b+ciFi+dmTzNgQ+jThjuLcK2t2nXp24+9/cEQ0tnA1YYWi3h5PulX9ePp6MTFV6U+nR790cAC9
/fvst/peLVpdFX3txIZLAx0uh8OEHZVVzI5V1+oTH2sB5+5hqVHqD1R9XI4VE9PodFqdgc3aP/qY
m6uiOGbfuZgsMvCJAc8PcnmktwPP5CMsEHL0W9fe27r6xo+XyulfRSJTQwmNvOTbIquBj3YVNI6P
Ks8n51/ScQeO7jvUkQAAAAAAAMBDiG3TxKrLzxdpeS49Hu/jQNQ3z8vrGj7UlsorlMRa5CZwJlbO
PTuLmChEbUqnD1F3p0d9nPo4mnIcaktLqpSE69Hblmdj6+FiS3RVBbfH2rQS3WktolFX0HCBZ8c1
odZuO3SExLko/+srOtIGmvKKYjXTLcWVw/Q08RAyU5PImVVqi0uqCHHo5cLh2jDNXmiMUSzXNeo7
49yzRx97oimR/2FgL2ysBfbWxN5WRCq+/W/2b5xukaPFgvKbl9SmNTyxcXzUhwYPFX+U1Nu6vChm
++n1v1TyentP97E1KeSorjqfel3jJu7VKOBQXI/7Pjvm5wri4vH8QAEacQAAAAAAADyE2DRNLKNu
LAl/0UB7osy6fneKDfmV/O+LJNMHDd7meJPXuxtPLfv6p/L6AYd+6AoXjX4N55Nzv7/dJcR26OQR
qweQ818k/ivV+KiZxblFl9TigaOHbvOp6dPbWnNJWpewcEWS918f4CqXXyqp4rr1eIRT81vuTaOD
SnC7uz7pQ84fLP6jbS1NtPKSr38uHzrSc/Uie7mjuBepPJlUt87aSz/lnx8xcOCUEbsGkj59uJor
OXH1wxSRW/TcHn38Rc70KadLig3sRnXF+V9uaib3WDIv9JFLNYSug0P+yJZeqjS6d9w+I4I/eaLr
QBdrzZWCb4sahig69fffFUwf0PfRx936ZOdlVhNBd9fnR4r7+NkSYv3IY48s73nt29P1xxmtKc4t
OF8qefz+4VV0VT9+9/v5AQMHjvYNO//z96aN2AoAAAAAAAAdBttacJDa4j9v1nXoKKYhwt06eWXZ
5i0nN/+kFLh1JpdyV2w8u7fhqBb1hq7wftzF5ClOGtLKpev35v6msH2kt4PySv76vQWX9DugVZdf
Kqlx7S0Oe7TXQDvlyfgfVyQZHTSU88ijnn0qr8aZYU5T3cmDpxbES+WOItfKq3s/SVrx6+11Kv+6
8vrG1G+vWPdys7700/mXt+c0mJTEvstQf5GgVP7dVz+++6vh3ajNTDq3JklW7EgPo+QRXXmxjvQa
2DfMhLl4Xfv0GOhC/sj6fcUXuZn3BSLKovy9zPQuPtP9mEYcXOceT472HKp/g1z9PSMfl/RqOPSp
tlz+fXbT6YX2r6K9P5cTZ8n00M4CAgAAAAAAAA+XTv09JATaHdfRZfXrQ1yTkl7+QYlpTQEAAAAA
AADaiG1dVDoKnp3VpdO/fH0e6QYAAAAAAACAGaAFBwAAAAAAAACwHuvG4AAAAAAAAAAAaAwBBwAA
AAAAAACwHgIOAAAAAAAAAGA9BBwAAAAAAAAAwHoIOAAAAAAAAACA9RBwAAAAAAAAAADrIeAAAAAA
AAAAANZDwAEAAAAAAAAArIeAAwAAAAAAAABYDwEHAAAAAAAAAKtlD4oAABAASURBVLCeDQEAAAAA
AJbg9hu7e+s0H57RgupTK9/4d5pwwY7Vz7nLvln0zvtplcRyuHZB4yKiIoL8vZ0F9K+anA9f2nIh
ZN7uub6qE1tmrc2QacmDhus1avuOqABV2vKXYo6XkAcKVzJ4/Y65oSRz1UsfHpGSB5WNf/Rbu2dI
ihPembHhioqYmdPwF/a+N4yfvW/Wq8fzTDt/WHLcwIIQcAAAAAAAsIdKkXtZyuVz7i7guohdmbxD
UVyovlcN1JYWlulIe3EfHbVmSYiIEHleZmJeqbIsP8vcW3caHR23KoTbkuruw4jr8vKO96K8Sw+/
sWL1GUtGWgAPJAQcAAAAAACsoZWeW/3SuXoLbILmrY6ZItZkJMxfdKqwUc2fT9oD19FnuC9NNwoO
vjNry70r+U4XU+ITpNoMmRJ5BLSctjB9f4JalJcvN/0pZbLEQ4nFJL+wjMDDCQEHAAAAAAC0BUfA
5RCiluUp6kcZZRk/bsr4kQC0ikqa8eWGjBY9haiKjsTsP0Lg4YWAAwAAAACgw+O4Dw+bM2VYcD+x
iKeTF+YkxsRuOyNv3OBD4j95StjIQImPuzORS7Oyc1KTUg6fKSprtgmGzZDF722JcK77S+jyDSnL
G5eQ3xuDw27kstXrxwtz97yz5LRk5oywYD+Jh4hkbl8xd2+Jlus4JDIyaryvj4uzgEc0ylKZVJp1
OmX/oYw8rWjqxtULA+2Z1flN2/vDtLo1a4x2V+G7jJwUPmGEZ4CXhL5qpUyWm515/FDi4YzyBk/i
ioZETogaH+Dv7czTqIsvpuzcHHfkcnWjVyoODJkZOSzYz5Pus7wwPzMjLf5gyllpdeNtSvpMpMfQ
z9OHGY5ELS+UMiX3pJwtqW7pqhrg2vkPHzZhdECAt8RdLOQR/SG6nB67PeHIxdtdUZxCZu7eGObK
3HWe+N4nE28/s353FRtxSMjMSSEB3p4+Yo6ykL7F6YnHUo43OiBNs/MfN2FmRFCwl5irZY5k/O4j
sqZLmroVw8eqqTE4bNxHh788ZViARCwS0EOgKC6R5dY7es2NwaHfUPjYQE8fd6FWJr3/NLg3IMur
ccoQwyeDkX2AvxcCDgAAAACAjs3eY9LcmBG+IqKTyxUanlDkHvDce4sEb6xbd+ZuHY9W26atXxbm
wQznoVPKS2mlMHgEvYWFJ2yct+VScxmHLC3xG67EJ2RYAK2rZ6SkFuo0dx4SeQeN8hPe9wwO3y9y
c2QA3RDdSkGhWq5iIoaxyxatGSOmm5bn5ZwqVBCRs4ckYOIsYUFGZt5FddaJk4c1IROHOBNlfuIZ
qb7Pi05rqPMCfTmRKxaHBzBDntIsgNZC1Vpi7zNmglibeSqj/F4PBq7z2CVLRwU6E41aLlfzRPau
geErNwrJq7uO3K2vckUTFi9aOl7MHBumGOG7+46it3HhiVu2rDtUcrtXDs1oZs1eOYMeCf1G6atT
6QhXHBoRSbLT04/pD7WJq7ofXzI5etpEJ+aFyArVXCdnV4GzB93VrQH+b6/bpH8fVbL0+AT78NEh
PgJdwdm0CyX6YVC0svRCXd3ujYye9+4UT/0AtcyL5bt7htLb+GHBKzeuS5Ibyji4dkOil66fIuER
Ba3MFyg5Yu+wlRt9Uy/b31fStK2Ycqzue0+9J83dsiSIPkUpy7+QUark2ovEEvoUXl5murS5/bfx
j5z97vwQfe5DT2wFEUuC6W1M+OSE7cu3ZDTo1WX8ZGjdPkD7QcABAAAAANCxCYNHcDIPbpwVk8W0
pOC7TV02b+EI8dgZIfszjufpq9Rcr2FLF9N0Q3Zqc+ymY5dkzEIb9+ERK5ZNCIiY/UraO6vPlDe1
5urCM8ffTxNN3hhEq6q5RxPWHbtbx7Pxni4ObSLgIK6BAcWn90VvOJ5+J2bgB46PoumGLGX5os+O
17vw7uTlJmIu5ldnHfq6WOU8cogzV5oWu8H4IKP6l8OkG/KMxA83xx2/ewWeL/J30TUIEQSeo/pJ
v1nzxrZjTLjA9wpcuGreRPeQqIjE5NvjidA6bdRCJpKQJa7fvu5QEbOQ7zJ58bwFY8Th86Kysjce
0K9fPHqavsauzj26b13Mj1l3Xh3Xxc2H1I3/auqqmqCSxa994+PskrtJE5cvCp0xe8UM34mzhh3J
OJqlIlpp1pdbSgV+NOBQZB3a937DQUZpgLWU5g7yzNgNsbFnmFiJSRkio1bODZq4eNqFvK0Gph1x
CoxYSNMNTX7sso3b6qbj4YsmL1u6dIRzo5ImbsWEY3X/Tng+N4MmC42nBGKewlU0d0bw+4Uvjabp
hi736K5VW84xZzvXLmjS7BXzg3wiol7Olr55rF4qYfRkaNU+QHuyIgAAAAAA0KHJT+x6sy7dIMw4
BfF7EjM1hCcJ8HHSL+E6hk6ZECwguQd3rY6rSzeIPrxIWLc7R0OcR47zFXOJ2RQmrquXbjDb5zvz
6WX8MmlBw7Ehyy4X5bVm9lEbn5Bh/gJCZCfXrdx/vH5koJJnXW7UOkB9YcuWTcduN51QXc6IPZip
pDVwP8/bL5nrHDzCl66s+Oi+D+siCaZcSfyWXYcLCeF5jg3RF+SKQkcz7RHkp2OXbLhXY6e0JUVZ
df1TTFxVk7TlWRkl9dvRaFXy5D374vPo+xgUJDF23Zrfe/KMEBEpPbxh17a63EG/zrNxsR+fVhBB
wMQQl2Y3TU+PyGEehOQe2hd7t1avkh+OiUtVtmorphyr+/eCKxTRs0RZmiVrENwwT2m2b4iNz5gQ
Hx7R5CV8WJduME+oTD8Uu+1EKRP8jW50Yhs5GVq1D9CuEHAAAAAAAHRs6sy0/Pqt57VlMibF4NqL
+PqKMV8yNpBeipdlpska5gnVssv5Mnph293TjAFHcXZ6bsMgQyXLlykJzy9yzbLxk0NcnNq4La7Q
f4iERyvkSScvGJ1NQyNNzm5w7V1eIpPTtIHvLKir0zpJQr049OCkJuU3WFmZ9HialBCOxxAJPTi0
2BBve0JKUw9lypq5lG/iqgy9MidR0PDBkyPHL1j83OuLZ74+b0IQjah4zj4iDjGI7x0U6k5fW35y
XsOWOFp1brZMQzft58xvdqOeI5mXJk09I61/emhLchIz1K3YiinH6n5alSy3REdTkoXLX5g5rre7
KTMEcZ19/Jh+T4VpmVkNdr38QlIOfZcF3ncyvjrGTobW7AO0L3RRAQAAAADo2BTyMl2DiqRWp6V/
53H0I1TQCqezmKnmiZ/e+MnTTa6Aay8wX8ChKmvcB0F7OX3b7vT184M8RkQupTdNaWZaenJS2vEz
V2StaPfPtRc7MbO6FOcpjLf/UCnkqobX3pX6Ki6Xw617yXx7PpcZSzKv4UV7mv7ICxX08r6AL2RK
8vXX9jWNr+03YOKqmnzJXLugyNlr5gaJmniM7ip9vc1vl67ZRcw8URSy/uuQJgto+cxb3PRIK3Uv
TakokDc8UFq1rERBiH1Lt6Iy5VjdT1W0PyYh6O3IAL9hr9AbURdkZKaeTjmelJXVXIzF5Yj5t8+E
Rq9MJZcWa4iI3/DENnoytGIfoH0h4AAAAAAAAEqReSI9t4lIQEdkOcVmG2CAGfDyvpVVZsVtnZ49
eOIYXx9vz9BAScCIcHqbk5e45I39Z0vIA45X7z6XqWG1vrcCr5nl4uHTmHRDKT117GRyhrSwUFZQ
Uqkioqkb31sYSIyrO+LK/FNnmhwJU6fKlplhhMwWbqWlx6os7ejc53MmRoT4SyRBgb4egSH09tys
nI+XbfkyoyVZSRs8CPsABiDgAAAAAAB4qGlVpTIVCeAxI1NuyvjbhhIou3juy4vnmHt8x6Dhw6Jm
RYZ6hy+ckjbr9mCfJtOqC2Vq4m7v6i3kJ5W3ZhCP+pir+oSIhN5iOyKtX4O1EbkLBYSZC4aZ1aXu
GIqcfcQc0txwDCau6n5cR39m0Apd5p7tb+4tuVeEX9dWRUeMUZaVMj0yVLIjMV8mt7StwZ3d9hDZ
NHhpXHuxi7AVW+GacqyaoS25Eh9zJZ65a+MeEjJ1RuTTgb5zooelLjrexHAt9Ewoo2cCh54J3KQG
Y6/wRRJXGibJFPKWnx8t2wdoXxiDAwAAAADg4VYmTc1TEyIZOc7XyXxdUVpPVZ5+LPHjgzkaQsTe
ElHdLmmZXjY8U3ZPq8jNkNHn+owO83cibaQtk56V0oMjDh0tabAyJ8nYEAkNFwoypDItM6xJOnMM
nUMnBTQ3joaJq2oKRySwZ1pAlDXIMvjeAcEujYsqtbo7nVbuURVmZsnolgMmhIha+g4zL42ZcVYS
OlxSf9AJrotveKB9K7ZiyrEyQXVh2o/bdifm0rPCxdOjyeEw6JmQTXeI4x4S4NNg1x2DR/syU70W
5hS0KZIwYR+gfSHgAAAAAAB4uGnLU/eezNUQ1/FRC0c3rJpy7fxHj505WmTR3MMpZNTMSX0aDNnI
Ffr4OdNL7HLZ7UYNWhUzSgVx8vQwnllU5yYdSZbTmnbY0sWjguqX54v8vRxb9lq08tSEdLoy19HT
5oy+81yu48gZ0yYyA2pmxp/RN6nQyk/FpRQQIhoxbWlkn/r1dq6Lm7+LTQtW1QSdXE4TAfugKXcj
GxtxyPj1b0f6NO7TopbLaRhh7+EtbFDdLsuJT6CBkXBU9LTJ/Rq24ue7jIwcO8Gr+ab92pK63faZ
FPXyaFHdarlOvafOmxYqaFjSxK2Ycqzuw5X4z5w+OKjBozZiL18xYZrPNNMQozr3xMlUJeF5T1gw
o8+d8M7GfXjky2OcCSlNPpRZ2JKOOa3aB2hX6KICAAAAAPCwK8s48uFuyfq5AeHLN4TOyLyQXSrX
Ep6Ts49fgI+I5O7JiU8ywxANzRG4BM1ZEvBKtCwzI79QRfhisY+Xpyszz2vazoM5dX0dVHnpqXkT
PLxD1uwQT87OLyjTafPSYo9daXJcTG1JxrYtJ31WhXmMiIoZMa04LzMrT8EVewYESjRH181aW96i
XhqyMwkfn/BdOUby9Kr3giNycuVE5O0Z7C4kRHFq977j0tvFytISPjzouX6KZ+jcpYfmKnIzcnJl
OpG3b5C3feqaN948xnSRMHFV972e8tRDiZnDIwO8J8TsDbqQLSNi32B3e6KUZsrEAeIGJbPO5ChH
BPnMeGtPYGZWoUKpkqUnnDwurc46FLvJb9HSEUELP908OZs+pNZo6ZGX+Ad6uvJKD7+RcuRys71F
CpP2rfMTvxtBd3tDeHROVom9T6BERBS5eQof7/q9VEzdiinHqhEuXxI+K/KVuYqCjJwsmZrLd/bw
82Wmj9HIvtmdmNVMuKC9nPbx7hD/+QEBM5buDcnMLFTzxBJ/PzE9uQqO7tuZVk5aonX7AO0JAQcA
AAAAAFSm790ySxo2Z0b4SL+AUe51C9U0Gjh87OT+g0UWrbvJMo5s2lM6JNA3IGRYANMkQSeXSVPP
nIyNOZV+N4pQXYldv0u0PCrcXRI8QhJMiCa79DANOJpbZ9KX0WX5r8w5GXRWAAAQAElEQVSaMDJQ
7Ood5OpNiFJ24cSR48dkLX4tWvmRtetUJZFzxoX4BAZ56JcpC9Pjd++LbZD7VJ6N2Tg3L2LOjGGh
7kKfQFqYbjMnNSEtPuPOxDGmrqoxVcbR+S/J5kRHhAdKgofQSEOde2Lfzj054vlLGwQc+jBitTdn
6ZQAV78gVz+6oJSXkUIDDqIqiX/7neJJEVFTQoL9Qjz86rZdmnsxJfZo4v40gwNkasuTt6ybmz1h
ZkRQsJ9vqJgo82hwkJAbOHdLg4CDmLwVE45VoyMgTd8ZYz8yxDfIL2QiM66qTikvzT2buX93wpGL
Bna+Oi9uS3RZxCuzwkK9A0Z5M4s08vzEg3Hb4i61dI6e1u4DtJ9O/T0kBAAAAAAAAACAzTAGBwAA
AAAAAACwHgIOAAAAAAAAAGA9BBwAAAAAAAAAwHoIOAAAAAAAAACA9RBwAAAAAAAAAADrIeAAAAAA
AAAAANZDwAEAAAAAAAAArIeAAwAAAAAAAABYDwEHAAAAAAAAALAeAg4AAAAAAAAAYD0EHAAAAAAA
AADAegg4AAAAAAAAAID1EHAAAAAAAAAAAOsh4AAAAAAAAAAA1kPAAQAAAAAAAACsh4ADAAAAAAAA
AFgPAQcAAAAAAAAAsB4CDgAAAAAAluF6jfos6fNzh6LHupCHGtdl5o5Pz6V89O5wO/Igshu5bP25
lE/3RLtxidnwJf4vv/36wUP0hX9ObwnL+vAJADBsCAAAAAAAALACv3fUqnlR3hyiKc08nZNbppal
lWoJADAQcAAAAAAAALADX+IbKuEQZfqql7YekRIAqA9dVAAAAAAAAFhCIOTzCCmTycoIADSCFhwA
AAAAAKzFFQ2JnBA1PsDf25mnURdfTNm5Oe7I5ep7BfguI8cNGxvi6+MtFovseUSnlJfmpiXujDmV
Xq+GzPUatX1HVIAqbfmrcdrxkTOH+/q4C7Wy/Ky0lNg9Kekld1doN3LZ6vXjhbl73lmSJpk5PSzU
z9OVqyi4mJOckBCbVKJqvHt2QaMnTB7t6+8ncRXoivPyszLSDieknZU2tcITzlNnTRgZSEtylHLp
hYP7NsVdkrWu9wXfZeyMCRMDPf29xAJtaW52TuqxI/vPlJTdXRvfbcGO1c+5y75ZtO4Ad9icKcOC
+4lFPJ28MCcxJnbbGXmjzYoDh957sZdzUg8mxGvDN78X5poXN/2lo3km7KSo/hpadbi4kqGbP58d
zNOXdJ8Q890E5o4mZ93z78dLTXvV9Y/2acnMGWHBfhIPEcncvmLu3hKtfnSPyVPC6Fvg4+5M5NIs
uoaklMNnisoMv0Cunf/wYRNGBwR4S9zFQrqDGmWp7HJ67PaEIxcr7xUz7Zg7hTwXszHcQ562/KWY
4yUNtsMPfGb31gke8vRVr95tvWIjDgyZGTks2M+TvhB5YX5mRlr8wZR6J1iDc1sZYvDDUrfCkJCZ
k0ICvD19xBxlIT0I6YnHUo5nlBs+BuJxr+5ZHkQydkWvLw2dMSE8kHm6PC8n9URi7KGsQtV9R2z0
hKl0T7wk+jMqP+v0yYbFbPyj39o9Q1J8dN2stZfqfVJtguatjpkiLjj4zqwtV1QNj2o8P3xOREBA
P4mIJ9v/6opNGdVcp96ToyPoKeEuvv3Zl+XlpyYl7k8y9p6ylrVLZyEBAAAAAAD2sHbymPjEgO5E
Y913zNwIP1c+USh09gJ7gdhz1PDuxT/9kqeorSvJ9xqxckVEf0GtSqVWKTQ1doLOAoGr94CJo8TF
afeK3V2hff9xs4Y7K6Q5v+bdqBF5Bg8KmkhXeK8kx2N4WLi3QFPjHD59XECna3k5+fnlHM9Av8Fh
I4O42Snnb9yr0Tr1nvne8tVTAjx7OgmISq6w7t6zp6df0LhRPeXn038va7hCtXBUVMQoHyeiUmmt
bQUCocegkGC77MS0G4YqYtb8/uPDBnfT5Scl/XCnTusUOP7DrfNmDJG4dRMQRanC2tnNUzIgbMyk
Rzi5GRf/rKtDcoWhT4QFdK6ttPOd8cLIALFtpUJlbW8v6Nw9YExAt7yfU6WamtvbsHEf9/zH70WE
9BQopRcv/CarFHk+9vQYfz59OU68sovxh/PKaprbP3Merhprwuuku6nmuPcU2mikpxLTL2QX/P7L
r2cziq5Vmvaq6+9P1LhHPZ2sK2/Irt+QZZz/4VJVz9Eztm2cFu4v7t6ZUym/UcMXe3h6Dg4bNliY
e+q8vLKm+XdB6Bm9am6Et61GoVYoVGpr2y4CQWd6KoYHOf3x8893j6Rpx7xSoegWOGyAu7N9YdoP
l+pv1i501v9N8bYvPrVv2+FrzHHjiia8vnzz/JEB7s6drTVyRS1fLPbyHTBu4iB3Rfa5Syptw3Pb
6IeFcB1Hvrxo+8IxAe7dRQKdXK6xE4s9vP1GjR/QrfCX1D8MHQOBd8jkEWKuluM5/skIb11Bdn6W
TC3o7Td46KPj/BTpZwqu3TmPuS7+iz9Y/sbTfp5ioUCrkFfau7r39Bn06JTREuXlzKzbYaJVt4Ej
Jz0iVOalHDojr5cSWYlDwib6CW5mnz5U99G4c1RrhAEz/i+kj9i+8vq1a2Wlv/6U9jvxXvDBv18Y
IhZx1X9eunjut6uKTvbdvAOGe+tSjmXJOmjAgRYcAAAAAADsJPAc1U/6zZo3th1j2gLwvQIXrpo3
0T0kKiIxue7qLiHakvQPX0rJunzv+jNf0nvyvHmvDAmJmnIydcOlsoYrDJXkxC7esi1DX6Xiu0x9
e+nCISGvRGdmvf1jYb0akWtgQPGJ7bPWnqtbKB7+3Pq3wwMio6LS1m2qey7XbuSs2a8ECpXZies2
JyRfrKQFuU5uE+fNXTomaMGSsMxFx/PqXdZ2HRIkP7sveu1xpl0J1y4ocu76uQE+4yaMTGjhSBNO
feYsjgwWEWX2kdVrEpL1qYc4ZPyKZZHBgROWzsqZtSGr3rVrYfAITubBjbNi9PU9vtvUZfMWjhCP
nRGyP+P27nElAS9HD3MlitTNG5fHFemX2fhHzts8P0Bg8k6Z53CVFcXH7E8MeS5oiMS1JPPAlq/T
Va171fr9Ob0vesPxu614uF6jli4O8+DJTm2O3XTskoxZs4378IgVyyYERMx+Je2d1WfKm315Kln8
2jc+zr7XVITLF4XOmL1ihu/EWcOOZBzNatB+wdgxVxUdPpoz2S8gaHyQT9Lxu8+lb8SEEGdCpMnH
8vV7beM9KWrheDGPyBLXb193SP/W8F0mL563YIw4fF5UVvbGA/VbZ5jwYXEfPW3pFE+ePDN2Q2zs
GTmzkOs4JDJq5dygiYunXcgzfiry3AP88xKXvLo/uaRunwNXbJwXHjhtwaSc+XtL6lY4ct7sp/3s
iTzz47W7DqSV6xvOBL68avbT3kEL503IfbXe29oCwoAh5MKejat3300ubLwjIyZ6c5Rnd0W//eO9
zxrXzttLKO+4w9JiDA4AAAAAAJZSX9iyZdOx2z0dVJczYg9mKmnNll4bvjMrqbasJP1yg9b1KumV
AzFxFzTEIzDIw6nRCnW5h/bFZty5YKwqiY9JuKAkopDwiV4Nr4zK07bFnLsbecjOJHx8TEZ4kvBI
37pN872GzRwnJvL0D9fsP66vrut3pih+S+xhWtBvWLh3wxUWJq5ae6e+ra1MP5SQWKgPXNxbNv+r
k19IqDshypyd62/X85ndSzu6bjdzZFxDhgU3fMnyE7vejLlTJ1QVxe9JzNTQ1xHgc7sYreSHh4qI
JiPh47oqNKM669C+nRk6YjqzH662vWp6tNfVSzdorTt0yoRgAck9uGt1XF26wbzMwjMJ63bnaIjz
yHG+YgPz3GrLszLqd4QhWpU8ec+++Dz6EoOCJI333Ngxp3t+MlVOX3XYWO+7776Ne0gY80ZkpxzO
q4uEnINH+NKMqfjovg/vvjX0jN2y6zA9c3ieY0Ma7bKxDwu/9+QZISJSenjDrm116Yb+pZ2Ni/34
tIIIAiaGuJgw16/scExC8p2eNVppxraYNDnhBESE++tfHdfJd2ygkBDFqZjb6QazM7TY+gR6EIh3
0Fi/Vk54LD8RWy/dYAiYbilELpXJ6icm2sq8iyUdtX8KQcABAAAAAMBWGmlytqJ+VUVeIpPTyh3f
WdCwKsaXuI0cN3Tq9GcWLH7u9cUzl84IoRe+iZNYzG+8wtTTDWtD0szjl9WEJw4KdK6/SnlGWlaD
th+VWWcyiwkReQf5MOtkRkbw4RFlXnpWw2EUiKr0QqGaEGcfibD+Couz03Prr1CryJPRYhyBk70J
tcq7bDwCPV1pTT87JVXaYGwFWUZKFq3OiiRBDRITdWZafv2r2doyfW2Qay/i66vlXHphXMIjuqzT
OfUbsBBt6YXT+RpiKrMfrra96vuONl8yNtCZFs9MkzVsPVAtu5wvo1Vld0+xsbeB6yQKGj54cuT4
unPs9XkTgmiVnufsI+I0LGjsmDPNjnIOn6GbFY8c5+l0O30Qh4/35BF1+tH0uoEquE6SUC+6Zllq
Un6DQ1smPZ4mZTrjDJE02GdjHxa+dxATEsnzk/MatlXRqnOzZRq6Qj9nPjFGlpmcV1l/gTw77QLd
jNi3Lqrje/v60FRGntNoUA/V5czkyzQyEwcEmrCVJjQ+qsx7l828QI9Jc9fMGzWyn2NLPkcshi4q
AAAAAADspFLIVQ2HSFTqq3BcDvdubeZOo33e/U/ncnj3rTC3rOEKtepiGjQEOovETNBwtwIlLylV
NrwIrJVJaS3Q1UkoovWzMo7InRlskjdkdtwPs0kTdHx+g3qvqkzdcH06pZbW9+y5LauWcQR8e/of
ZUlpo0b42rLSYloPFtBaNN3u3SqoQl6ma1BQq9PSv/M4t7ufcO3dneyZYiWKhuurpkeAVrR5xCRm
P1wNtfRVNz7aXCdnMdO+QPz0xk+ebnILXHuBgTeC6VI0e83cIFFT+8blNti08WPOqMw6mpI7LtJn
eFjonqwjUuLEtObgEHn64bQ7L5Fvz6e7pKFBWGXDLVbLCxU01RHwhdz6p6yxD4vARczsvyhk/dch
pClaPnMQDLd90JTIGkVEWlUpM9+NyF7sxBwHHl/IvMwyaaNiNNErpB80P6HBN9oAdeOjyjSESdh5
QkI/+6FTouhNI89PT0tPTEpLTpO3phMMSyDgAAAAAADoqOyGRM9bOkasKUz/5mja2cuygkKZrKSa
uAS+u2PeKD5pSXrQmnoX3e7xDEVTLR3UeRfV9f7KdPcwZ6t5dl6tNvlwNcPUV93c0VZknkjPVTVV
XpZT3PzbIx4+jUk3lNJTx04mZ0gLC2UFJZUqIpq68b2FgaR1VJfT4jMmLB0SMDnE5XiJOnhSkCsh
BWdOXihpwUpMjJ9uq3uByvxTZ6RNDVGhU2XLHuChK5rqMKUqiX/7ncwzIRMDPT38AoK8PUPH01tk
8Ykt89dmFGKQUQAAAAAAYBMnycgQMb2UG79h16aMexe6uXx9w4H78YU+TjbHZCO5XQAAEABJREFU
S+pd6Obau4rtafVJLmvQhEHk4izgFqnqLeKKJUwrEblCXwnUqQppRd1ZK0vbueVcO87XoJOXKQhx
Fjg5i7iXGuyek7Mr00hBLStrydgZWn15d3uRi5BLKuutz4YeAdO7Elj4cLX1VTOtDFQkgKfIOrRv
U0Y1aRGuo//oABHRZe7Z/qZ+rtnb+HVtFlpytBvskzz1WKZ8SEjA+GFBl0snBwqZPiZH6/VGYVpk
0CMr9BbbEWn9Rhw2InemlYRS3rjVjGHKslI5IQKV7EjMl8llpHV4Lky3r8L6EzDz61rH3H4LNGWl
TOsSJwkt1mDsVa7Q/fYH7U7jGqVOw/SgsefVb4fCtNZpUdRYmZd0alPSKWYLLm4jR0+YMyvEY8y0
qKR8Q6PGshnG4AAAAAAA6Ji4XHsR04xfLVfWr2fauAcGeTR5dZsnCR3RYFwOriRgrBetd5XmXm4Y
cASG+DcYt9LOf3gAMwyENKeAqd1VF1zMYcZu8Bs2UtKel1SrizPyi/XbDW24XXHgMH9m7IP89MY9
GgzSKnLz6Ovg+I/wda/fPoIZ4dLT9AYCFj5cbX7VZdLUPDUhkpHjfJ1a3PiFIxIwNXNVwwyF7x0Q
7ELaQpZx8lQhId7D5swKDxYQzcWTifVmRdGWSc9K6T6LQ0dLGhxaJ8nYEAndn4IMaYuiIlVhZhYz
7kfAhBBR6xsAiQNGejcY7kTkFxIsYob6zNK/BarCnFyao4h8xwY2GBSD7xUwkhlSpDTrYt0HrVqp
YpIOvkjcYG/44iA/Z9Iq2pKi43H7YtOYLMzHT9iqkT5YAAEHAAAAAEDHpNXqr3LzPCdOuTMLhn64
hPXNTnHK8Ymc/fLo21UqrkufOfMjmLpldsqR7IY1ZFHIwsVjg+5MNeI9adrCcWJaPUtNyKyrVaqy
T8bq556YsyQ8qOEUHnxJn8nThwY5EUsoy045nq0jAt+o6GH+d+pwfK+hL89iXnJuUsv6ONB6Zu7R
kxeUhBcYuTTa/84xdBwZHTUnsCUX0i18uNr6qrXlqXtP5mqI6/iohaMbVu+5dv6jx84cbaDOr5PL
adBgHzQl7E6IYyMOGb/+7UiflnURuU9Z/pEz+RoiDAikx0qRejSz4Tiv8tSEdJoVuI6eNmf0nbCA
vjUzpk1kxgrNjD9T0rKmMGU58Qk5dHOjoqdN7tcwZuK7jIwcO8HLlOxJ/PS8aZPvlHQKHLU0OkRU
r3ONtiQnnhk/VThq1rSxd1fo1Hvy3IgAHtFkJB6+M0apPC+zQEN4fuEzx7nVvaVcif/L7817zp2Y
xs5/0tipwxs01eI6SfzdhYSoiwvVHbSHCrqoAAAAAAB0VGXS+ITM8PkBHuMXHQzMSc/TifwCfERE
U5hT4OLrcX95jSyzTPz0qg3hs3Kyyux9AiXMsIuytE3rE7MaDs0gz5Nyh0yLiZuQe1GqcfENEDOd
ETIP7vrwzJ25IbTy4zGxwe7zJvpFxsSFZWbkFJboNFyOyN0z1E/MU6avSvqRWIKqaH9MQtCGyIAh
Uds/H5aeV6rhOvsEerrS2mPekY/3XGnp8IqqyynrtnhuXj4sYMqiQ+OkF7LVIj9fDwEpzpMSbwnX
tC4YFj9cbX7VZRlHPtwtWT83IHz5htAZmReymfFKeU70Uj9zwuTuyYlPamYAChqOHErMHB4Z4D0h
Zm/QhWwZEfsGu9sTpTRTJg4QkzZg0qWsSZ40YiOyzCNpjXeAmW33hO/KMZKnV70XHMG0jBB5ewa7
6ydh3b3vuJS0UHXWodhNfouWjgha+OnmydmZWYVqjZYIXCT+zJEsPfxGypHLRvrvaGT5MpdhS78I
mZmdU8gVB3k705BHmbFvdcylO91WKtP37PsmcN7T7iErd0gmM81M7D30B5koM3duT8m781bRE+/L
pLD148Wj5q8eFU2TSnsRMx9NaWaeIsBbaPzVcDniwAkLx0x7WZafni2Va+1F7hJ/PzHToOds3Jdn
HuDhRNoGAQcAAAAAQEdVnRe3ZVZJ+MuzwkK9fUPFTA0s9WDczqNk5kZfj/sbqaukB1buOhIROWe8
b6g7U1tLTUuJ3ZOSXtKoXqeTp8Wu2u07J3rCqMAAWp8syMhJTkiITSppOMVsxrpXV2TNipw6OiBg
yLAA/UKNXJp1OvH4oSPHW9aSogXKMo4ueVXxytyIsYGeoWJP/VZLM48e2RZzKr01YytUFx77bG5J
zszpYaGBnsFDmB4fhzfHxavCNy+XEJXOhIpiexyuNr/qyvS9W2ZJw+bMCB/pFzDqdjMBdXFe5uFj
J/cfLDIQkagyjs5/STYnOiI8UBI8hJ5k6twT+3buyRHPX9q2gINp75B8WRccyGFaQNz/KrTyI2vX
qUoi54wL8QkM8tAvUxamx+/eF5vUqgq8flTO4kkRUVNCgv1CPPzq1liaezEl9mji/jTjnZu0JSmr
Vx4ZO2va5CEBrvR9z8s8fiIx9lBWoap+maxNi9YVRk+LGu4ZMESsf6PVxRkpO7cnHLlY74OmrUze
sG5J2ewFkQGuPKGIR+TZJ3fGHCkevWiLKQGHtjzr0L6PVUGhfp5BY8KYxjQadXFhTio9JeKyZB01
3iCkU38PCQEAAAAAgIcY12vU9h1RAaq05S/FGKxL241ctnr9eGHunndmxRR13FqSUXXHwbng4Duz
tlzpwJNu/r3oabl5R1Qwyf/41XVfXmzh6KftSzzu1T3Lg0jGrlmLfuyoE5SwAsbgAAAAAAAAaBbX
ybHR0Jvi4REvj3YmmvzkE1KkG5bCdQyNCA/mEXla4vHLD3S6AQ8OdFEBAAAAAABojo3PuHnb50rk
zKAMCi3f2d1d4uMu5BH1he2xsQ92swKW4vcbHDU+wD8wiBnLQ5N/OC6zA3epAPNCwAEAAAAAANCc
ark0PTWb4+HkGeolFPB08kJp+omU1KSUw2dK0HzDEkTuIZMjgpiJfjSyxC27YjNaMrMvPNwwBgcA
AAAAAAAAsB7G4AAAAAAAAAAA1kMXFQAAMG5W1BPRcyaTVnl5/vqfL1wkAAAAAACWhBYcAAAAAAAA
AMB6CDgAAAAAAAAAgPXY3UVlXHjoqhUvEvbL+OXSS6+sIwDsJ3R0OH70Y9LuVCq1olylUFTcVCgV
ClVp6c38P65e/L2goLCYAEC7+7u+CupUVWmrNJROU6Wp0upu3lReulSYe7not8w8WYmcAAAAQAeF
MTgAoCPg8+3prYdr4+VKZcWVP4ov5RYeOnw673IRAYCHgK0tl97qLxk80K/uTlmZ4tff8hL+dzo1
LZMAAABAx4KAAwA6MoHAof8j3vT2zOTHzqf/HheflHw6g0DLXb9+Izv7SnOP+vn1JgBs4OQkDBs1
kN4KCosPH/sx4VByubKCAAAAQIeAgAMAHgpWVlb0Ei69SaWyXZ9/+93xswRa4n9HU+ituUePffuR
yElIANjDw931lejImdPGf/rZfw9+k0QAAACA/TDIKAA8XCQS8eqVL61e8aJA4EAA4OHm6OiweMGM
z3Ys793LlQAAAADLIeAAgIfR4+Ghe79YFRzYhwDAQy/Az+vLz1aGjwkhAAAAwGbs7qJyLDGV3gwV
MNZquqCwuEJVRdpRJ6tO/fr2IgAdlKK8YvCw5w0UWP/eqyOHBxkosP9g4qYt+4lp+Hy7Lp0dOwv5
AoGDj7db3z4effq4u4q7mvJcl+6i7VuXfrDxy6//e5LAw2HqlLEL501r7tHfcwqiZq8iYA7t/FXQ
1VkocOQLHR0cHR3ELs49xF17uHb18Xbv1q2LiWvgcrkrls2qrNKcSfmFAAAAADs97GNwbNvxdTuP
OOjgYHfy+08IAJiDSlVJb0V//kXv/3T2t7qF/n6e0XOeujtpgmGLXpteUVFlOCoFgAfc9VIFvTVa
2KlTp/AxIZOeHBE8wJfeN7oSmnGsXfWvRa9/dO78RQIAAAAshC4qANDRZGXnv/Lahpfnry8oLDZa
2NraetWKF4c92p8AQMdy69at74+f/derH7wQvSbt52xTnsLjcTBAD4DZcF1m7vj0XMpH7w63M1Yw
8INjn59Len2yhAAAtAUCDgDomH6+cDFq9moDE3/Ut2ZV9ID+3gQAOiIaer66YMPry7eZUtjJSTj7
+ScJAAAAsBACDgDosCorNe+s/WzLJweNlrSzs1294iUCAB3XyeTzb7+7s7a21mjJZyLC3Hp2JwAA
AMA2CDgAoIPbs+/YqdMXjBZz6S765/9NIADQcR397qe4b5KMFuNwOQtenUoAAACAbR72QUYB4GGw
8p2dX37m6i4RGy723LP/iIv/oaKikgBAB/X5fw5PHD/MwcHIiADDhg7o5tz5WulNAvDA4tr5Dx82
YXRAgLfEXSzkEaJRlsoup8duTzhy0cg/ZFyvUdt3RAWo0pa/GqcdHjF1vK+/uzORS1OPxW3bk1Wo
Ilwnt4mzIiYPD/ARcTTy/OQ9sR8eKirTNlgJX9Jn4pTwsYGePu5CrUyam515/FDi4YxyrdEdd+kz
edaEiYG+PmIiL8y/cPTIzjMcAgBgDmjBAQAdX2WlZlvM10aLdekseB6NOAA6tLKy8m8STJoZOnTI
IwTgQcaXTI6e9nSIhK9VywplxUodT+DsERi+cutbrw935JqyBq7z2CVL188dFuzCUdGniySjZiyK
WTbUv9/gFTtWL40IcidqpYbwRJ7h85eunORSb502/pHRe/YtXRgRFOBur5UriFgSPGbC0q0bdi8O
dDe4bb7X0PU7li4cH+BOpKmn0zPL7IPnLopZEuJq0h4DABiBFhwA8FA4dTq9uKTU1cXZcLHH//Ho
xyZEIQDAXnHfJM2cPt5osaDAPocOnyYADyyVLH7tGx9nl9xtWMHli0JnzF4xw3firGFHMo5mqYyt
QeA5yiv/m5XrNiXJ6TrEw59Z//YEnxFRmwMJkSYuWRSXLK0mXMeR8xa9GyEJnRIelPTl2TLmefx+
4UujQ1yJLvforlVbzuWpmOYkQZNmr5gf5BMR9XK29M1j8qbbcXBFE6OnhYpI8Ynt89eeK9QXcgp5
Zv3aCQFMExQCANBGaMEBAA+LQ98mGy3TrWsXv369CQB0XH9dK5OVlBotFuDvRQAeZNryrIyS+t1G
tCp58p598XmEJwkKkphyFVOdGrO9Lt2gZGmJsWkKQjgCkrNtjT7d0G8l9eCRVCXNITyDXerWaeMz
JsSHRzR5CR/WpRtMscr0Q7HbTtBPljB4tK+4meYYfL+wyUPsiTx95+7b6QZVlnZk2yEpAQAwB7Tg
AICHxffHz8598WmjxUKHBGRfvEIAoOO6+PsVsbH2XD17dLO2tqqpMT7rCsDfiOsk8vfz9HBxdncX
cgmHcO19nAjhOfuIOIRUG3myRpqarbiXkGjV8hIacAg1l9MvlNx7rrasVFZGiLs9X6BfJ9fZx09M
iK4wLbNBIxFt+YWkHPmYYSLvAB+nHwtL7t+ejUeIrwch8uy09AaPVuaeySyYIvEgAPG0iKMAABAA
SURBVABthYADAB4WxbJSeZlC5CQ0XCw40HcXOUQAoOO6evW6KcW6Oncu+auMADyYuHZBkbPXzA0S
NfEYh8ulYYSxMbNVCrmqQQiiles0dLFcoWywVK3VpyC8unYZXI6YT1euLs5TNOqHopJLizVExLcX
NN2Cg1P3T7CypFTZ8JlauVSmJB4YhgMA2gwBR3urqKhcsmxLo4U3bxrtJQkAZpB3+U/RYCMBRy93
I5OtAADbVairTCnWpYsjAg54YImHT2PSDaX01LGTyRnSwkJZQUmlioimbnxvYSBpGx0xOhUKAMAD
CQHH3yD5dAYBgL9Dscz4ZVtapenUqdOtW7cIAHRQJs4G3VkoIAAPJq6j/+gAEdFl7tn+5t6Se3EE
317sxGESCsvRqgvL1MSd4+ot5CY1mBSWL5K48giRKeRNX7nTyekTCRG4OAu4V1T1nskVScQCDDIK
AGaAQUYB4CGiUqmNlqHpRvduXQgAdFzqSpNacAgE9gTgAcURMeenTlXWIMvgewcEuxDL0ipys2V0
B9xDAnz49ZZzHYNH+4oIURbmFDQdcFQXZ+cXEyLyCwlqsJN2PsMDPAgAgBkg4ACAh0h5eYUpxbo6
I+AA6MgcHOxMKaZSmdTQA+DvoJPLaWRvHzQlzN+pbomNOGT8+rcjfXjEwqpzT5xMVRKe94QFM/o4
3R44w8Z9eOTLY5wJKU0+lFnYTA+XsoyU43k6Igp6Zd7YoDu77T0ucukkSeOiXMeR0dHbty5cMcmF
TwAATIUuKg8jv369XcWizp2FnYV8ezueulJTWaWpVFep1VWK8orfL/1x44aSmElXZ6FI1MWpi6OT
k6BLZ0eho4NGW61QKG/cLL9RpiwtKy8oLCasInHr7uHhKnFz6ezoUK5SK26q5GWK3NzCa6U3iVkN
HtivezenLl0c6duk0eoq1FUVqsqbClV29mWzb+vhYWLAIRJ1Jm3g7i52dnKk712XzoLOnR1teRz6
ybp5U1l2o5yeLfLSmw/gOyh2EXXr5mRnx7t69XrRn38R+Pv0cO0qchI60VOos2PnznwB315VUXnz
ZnnZDdUN5hS6+adpA2SCAUKBgynF6GeWmBv9WujXt7dQ6MB3sLOzs7W353E5nMrKqiqNjv6/slKj
qqi6nF/E0o8hn2/Xt0+vrl3pTwy+UMi3sbZW639gVFZqK9SV9NfFzxcuEjALbXnqocTM4ZEB3hNi
9gZdyJYRsW+wuz1RSjNl4gALjyWlvZz28e4Q//kBATOW7g3JzCxU88QSfz+ml0nB0X0705r/4Kiu
xK6J9dk4O3TItJhvJ+Rm5GtcfAPE9prC/AIXT48GRTliv6DgQE6xTMg9VEIAAEyDgONh4dvHY9IT
I4ID+3i4uxotfL30Zn7+n79m5Z0///uvmXmkhdx6dh8xPHBgUN/+AV58vvH2vYVS2YWMnLRzF1PT
fquqehBHtaK/R2c89/jQR/v37NGVy216jG9ac87LL/r2f6ePJaaS1urjLXkqYtTAQF+JxNBvk19/
yzudknHkux/Lysz/4xsoK6tOLSpPKyihQwIGDewXHOjby8O1UycjT6+oqPwt6/KF9JzklIzCQhn5
Owx7tP+IYYE07uzSReB8X6AjKym9dv3G9eu0Lv3Xd8fPXrlylYAlDejvHRoSEBTo26+PB4eZ+8CQ
6uqanNwCev6cTctM/yUX48W0gqNpg2uUyc2TRYYO8ffv5+Xr407zcbee3Ux5SrHsevbFPzJ+yUn7
+eKDH3aEjRwYPmaQXz9Pl+4io4WlUtmlvCL66yL1bCbi1LZQZRyd/5JsTnREeKAkeAj92aDOPbFv
554c8fylARYfLLs6L25LdFnEK7PCQr0DRnkzizTy/MSDcdviLskM/pRTXf5xyaulk2dMmBji6xMY
RDSlFxJitx0lMzfOxSwqANB2nfp7SEjHdezbjwxPCblk2RazD/m554tVPl4NjqpOqxv62ItGnzhn
VsScWZNIq6xc/WmT9Wp6LSXiyVHjw0O9vNxIq7z0ynsZv+SaUpJedZw5Y/zggf16uJr06+1+Go0u
++KVpFPn4745QVrOEgeQVvyiZox/YsJwe3tbYhqa1+z/6vv4Q8mkJfr4uC9+bXr/R7xb9Ky4+KRd
uw/duGm2FjftYP17r44cHmSgwP6DiZu27CeWMXP6+FfmRhotNmfuWhOjvcjJj4WNGhjg58XjcUir
FJeUnj9/cd9X31/5oz1aMz065JEJ4x4dPNCPXlw1/VmXLxed+emX7xLP/lHQ9E4a/rJ9ef769rxs
+9iogevefZm0I3q20HOGtFzgAJ/IyWPo16ajo0kNCu5Ho1WaeMYfOvVj6q+EVf7er4KtmxaHDPIz
XOamQhk+YR5pLRodjhoeHBriHxzkKxC08v2tc/H3P/535AwNtdtyDcCUl9ycseNfUTTV/I2G/s88
9djYMUO6Orem1RuNesP+8S8CAABgPmjB0ZG98PyTM6eNs7MztWbeajRGefGFp556clSr63h16NOD
AvvQW+TksI+2fvXT2d/I32r+y88+M3l0S1+Uu0S8dMk/pz37j+07/5t08mdTnkI3NP25x0nLRU4e
/Xj4kN2xh/fu/46ACRxNGzLw2nXjE0MOCu634NWprY4O73J1cX5y4gj6Ph46fGbHzv+WK03qRNMK
NK3798IZo0YGk5ajL5Penp/5BK1Lr1qz68+r1wi0jVvP7vSDP3zYAKPtfQyjyQhdCb39mPrb1k++
ap+YjO3oMe8fYDxNpmc7abluzp3HjAkJGxHc0sDagH59e9HbS3OeOp50jn7bF8tKyQPgnZUv/WPs
EAIAAPAgQcDRMdHE4Z2V0UNDHyEWRn8mPhs55p8zJjgZbCnTUh7urh9tWHA2LWvr9oN5l4tIu7O2
tqJXgA1fXTRMIhGvXT33P3vdP4752kCx7t2c3l/zCv3lSlpLwHeg1aQBj3i/sWJ7ta6agEECE66T
37p1q+QvQwEHPT/n/Sty2NABxHy4XC6Nq8Y8Nvg/+47t/+r7mppaYlbhY0IWvTa9S+e2znlJ62yf
f/oWzThSfmJZe4EHh6PAYc6sSRFtToQboV/4g4P7/u9YCo3J2NWqq/0NDOpra2u8KXx6xiVisq7O
wn+EPzpyWKC/X29ra2tiAZ2FgrpviRWrYtJ+/jtHsujl4bp+7SuGu1ICAAD8LTCLSgckdHT49OM3
2iHdcHCw+2TLvxfOm2bedOOuISH+n3/6Jq2YkXa3Yd38tqQbdWj6M3PGhPfemdtcAR9vyRe7VrQl
3biL7u22TYvb2Ar6YUAvmxstc1OhMjCowWOjBv5n99vmTTfuogHEvH9Nidm61IxvpbOo8wdrXnn3
7ei2pxt1hEL++vdenRX1BIGW693L9T+fv/1s5Fjzpht1OFzO5Elh//l8Ff1uIdC8ieOHGi1TVaU5
nnSOmOyNJf+kH16aAFoo3biLfpA/2rBwdmv7Y7ZdX1+PnZ8sQ7oBAAAPJrTg6Gi6dBFs27Sk7c3m
jerm3HnThoXexjakUql/Pn8x78qfV69ev3r12pWCq/QaFK1kuvXs1qNHt+Ag30bjlTRCL2vTilkP
166ff3mYtAs7O96HH7wWHOhLzGR02OCZMwq/3HO00XL6Tn2w9hWR+bKhwAF93nrj+X8v+5hA8/z7
9TZaJv/Kn809NHXKWJroEWMuXy66kJFTdPWafkaSkrIb5R7urj1du9JzvnevHqEh/oYH36V1pM9i
li3890dtnyyDphs7t7/R6mFxmkOrcNFzJtODufztmMpKDQHTDAzqu+7dl40Ot3Ht+o20n7MLCoqL
ZaVFf/6Vmyf18uzp1tOlR4+u7m7dQ0Me6dbN0DTG3bp2idn6+ptv7/jbe/k9mOiH0ZTc/ND/TpfK
zT/bUVWV9resPPoVcSlXKvurtLRU8efVa12dhU5dhPQfhZ49uj0S4B3g72n4M0s/gC/OivDxcmv/
L/wAP89N6xe0esgYAAAAS0PA0dFsWDevHdKNPt6S9evmGR4s/eSp80e+/+n0mcZjuKpUlfT3XGra
7b+6dHcaMzpkauRY+qO8uVXNffHp7t2d1q3/kljeG0uizJhu1Hlx1qSMjEuZ2fl3l/C4nA/XveYq
7krMatSI4FEjgk6dTifQFBoc2NryjBY7m5bV5PJF86fRC+8GnnjjpnLfge9P/HDuanHjYCIrOz+r
3gkwNLT/uH+EGqhl0TrYzu3Ll7yxtf6zWmHj+/NNTDeul95M+znryh/Ff/75l7SohN4Ru4iEQkHn
zvzA/j7jHx/avZtTo6cMGzpg5fIXlr75CQETPD52yPKlsww33DgQd/xE0rnfsi43Wn45/096u/tX
v769Hhs1cMozzTYDoQnaRxsWvPve7m+PnCHQ0JxZk4w2stBodLH3pdJt9HtOwcFvjh859tP9D10v
VdCb/m721/89Sf/j7+f55ITho8MGGmjMRb/wX1888/0N7fEvYx0amG54fz7SDQAAeJAh4HiA7Nyd
QG/NPbo/9h1Pz57EoDmzIgL8vO5ffuXK1ZSffkn/JVdRrrpxo5xeFaTVJ4mkO71Y5N/Pc8xjg0hL
DArut27NvwT8Zn/iqFTq9Zv2Hvv+J1PWVvJX2Z59x44cS3lr6SwDzf4nTwqj9atlK7YbuFzc9gM4
fNiAx8NDGy28lFtwPOnnnEsF9Dq8XK6gldjevXt0c+7s5+f56JCAJg94I1wu99+LZvzfrFV3l7wy
N9LPr3FTAnrZlqZCqWlZdENl8pvXSm+69ezerWtn+mYNDX0kOMjXlPFiX5v3HAKO5owJM+lU/+HU
+UZLbDg2762ea7jX0rnz2W+/s8vES74/pv5Kb8kp6UsWzOjczHSVIifh1g8XrXx35/0poYk+/mhx
X18Po8X+dzTl2Hc/nU//vdFyWYmc3og+8dn+aTzNzqY8M2ZgUN/6ZR4bNWjsmMHHT7SgJX87oO/g
4GHPN/mQ4TY4tAoaNXsVsYBpz4bPe/lZK6tmu4UW/Xltxeod2RevEBNk//4HvSUmnVv11pzevXo0
V2zZ6//s1t1p1+5DBO6gb4Qp/+Rt/eQrMzbfoHHJZ18c+uI/R0x/Sl0kuuWTr1Yse4EGGc0Vezoi
jGaRJs479uqCDc09JHR0OH7UeGOQVSvmNNnTLeOXS8kpGfn5RTdvMr8x6D9efXzcJW7d3Hq6DH30
EVP+lQQAADAXBBwdh5dnz/snST2T8su2HXH3j6tfUFhMb3X3v4rznvfKFBN/gtCtrH/vVQNzphZK
ZQv/vbmlM9vfuKFc+PpmWn1a/Nr05srQi96rV7xIr2kTy+Dz7Whts/4SWgX9ZMc3949ySgMjejt7
Lvuzz791dxfP/ueTRkeS7+PjQa+41tWcB/T3btQQ4M+r17ZsO3jq9IVGz6KHkd4uZFz6JuEkvY5H
f5o/+8wYw70bXF2c6WE8+HVr5tnt2OzseOPHPWq0WH7+n/dPEfLGkijD6caOXf/97ItvSQvpjjDI
AAAQAElEQVTRXCArK3/juvnNtbpycLBb8/bcf817P7Pl7TgWzZ82eKCRKSGVyop3131xMvk8MQEN
zuiN1rVemfuMxM3l7vIFrz537lw2geY9MX7Ya68+Z6BA8pn0VnyzXcotnPp/b65ZFT12dNNNgWie
8uKsiApV5f6DiQRMnq8q4dvkg98kETOhif/ylTGpaZmk5VSqyn8v+3j2rEn0fWyuzJIF0//886/W
rb9FnnkqjF7eaLSQXp/Yc+C7srLyRsvpyUlv9M7u2P9NHD/0pdmT728CBgAAYAkYZJQ1DIx6WPfo
/Fem1l9y46by7Xd3Llq62eisgb9m5r3w0pqsi8ZrUDwuZ+3quQbSjYoK5tdYS9ONu2i13HDNnFYy
6QVYYhn0t+/dTjc3FcoVq3YsWPKR0TlcCgtlb63a8driTVVVRkYieGrSqDsbavBOfbn36ORnX78/
3WiE1kVpLfr5l96l18cMlxw7ejCB+zw5cbiBZkd3JRxObrRkwrhHaQXVwFP+dzSlFelGHVmJfOlb
25TNTw3L43HeefslmnSQlrg/RLsfDelmvrDKxHTjLnqiPvPcG/Vnl3AWdV7cMBmE+nr37rF4wXQD
Begb8ebKGNJaq9Z+dim3wECBl6OfppfTycNt8MB+B/euMSXdSDp5bu0HXxDzeeOtbW1MH3btPrTT
YDOc1xf/H2kbg78vGPTf/TkNQxaaBb/w0rtbPjl4f7rRyOGjPz4/5x2lxSbABgAAqA8BRwfh7+8V
Muje1VppUck/Z686+p1JnUTqrH3/C51WZ7jMkkX/5+HuaqDA+xu+/KPASJ5i2Kat+w1HLS+/FGmJ
H+t9+/aa9MTIuvs0qvj3sq3fHT9r+tN/OvvbG29tN1yGvkFCR4fRYYP86o1zuXnbVx9vjyMmo3nK
v5d/rNEYeqf6B3hL3IzPFfJQoZXwqBkTjBaTFv118OsGV25p7fTfCw1VHmjt9IO29YGnG1393me1
tc3OC+sq7rr89edJSxgtX15e8e/lW+8fK8RES5ZtrZ/9/WPsEJFlplJiOxoKr3vnXwY6l9FQ+I0V
n2iMffcaoNXolr75iYF5Yblc7ppV0S3NyDqGTp06PT52yPatr2/dtNjwP15UTU0NzRGMfpO3CE0/
zTKf687dCQZ6fdKviMmTRhJLeuGfT3bp4nj3rz+m/vpc1Fumtywrld/c/uk3BAAAwPIe9i4qL7/0
zD+nTyRm5daj8ZB+HK4ZpgOkP9QMPDrl6dF371/8/Y8F/95044aStMTl/D/3HUw0UAkcFx765ITh
Btbw7eHTLQoFmlRTU/vGm5/s/WJ1c8OY0Qva9Md61OzVtGJAzGdqvcvdb7+765df80gL0R98p5Iv
jBoZbKDM6McGRT517536Ku743v3fkRb69be8hG9PGb4+/8SE4dtiviZwx+q3X6QZh9FiMTu/adRU
6t0VLxmondKk6fW3trWldlon+XTGgbjj0579R3MFxjw26EJ62DcJJ4kJXnvlWXdjMzi+tWoHDVZI
a9GLsfMXffjl7pWmHNWH2eIF0w3Xqzd8tKeNoTBFg6q1H3y+fu285gpI3FyW/TtqeRvaiTz4ujoL
BY58GiLTfzvELs49xF17uHb18XY3POPMXZdyCz7ZEW/ejh4qlXrLxweImax8Z2dwUN/mRuOm3x7x
h5JJaxn8fcF4cuKIu/e/PXLm3fd2kxb6+r8n/zE2tP8j3gQAAMCSHvaAw+glHbPQtbn+Yzp6HW/+
oo2K8ta0BY1PONlcwCFx675koaFW6FVV2k/MdH3mr2tl3yT88PzMJ5orQH+sv7Ek6s23LfJj/b/f
nrp/jEkTxXz2X8MBxwv/nNTV+XaF8I+Cqxs37yOtsvvL/00YN9TAYBzBQWaeCIbV6Fk9MLCv0WI0
OTrxw8/1lyx//Z+G5yQ69L/kwkIZMYddnx+aOG6YgekJXnv1uayLV+q6tRvg7+c5baqRdvh79h1r
e0WOXpL97PNvX188k0Azxo4ZfLddWJPyLhc1OadGK9CM7EJGjoEZoMaODqEF4hNOEfZ4bko4vREL
o5cE9uw/1uizbxbHElNb929xc2gm/uq/pjT5kEQifnzskLZfYzAq45dLrUg36hw59iMCDgAAsDR0
UeloYj6Nb/UvKlmJXK2uavIh+qPK8NiWtKZntCOu6f6z71i5wVcRPiYkOLAPMTf68mN2xpPWunLl
6v1TUdR3N92gtu1ofR5044byzI+/GCjg1dviUwWzxatzI//10tNGi5WVKVav/az+Em8vt/oXLe9H
Qz2aNBEzUakqv/7vDwYK8HicV+ZGEmNmP/+k4QJKZUWLZnMw4JuEk5fyCgk0xdraaoHBgUUJk2q1
cuiWptfW/BxSdV6OfsbOzvg0yQ+Jkr/kTLOpqLf+OWe1JdIN6vtEM8cN9CvCwPUSA9NOm4tGo1u7
Ppa01h+FbW2sBAAAYBQCjg4l62L+f789Rdqg6GoTrdZ7uHYd9mh/A8+iNb3P/3OYmA+t7MXFGxnE
/pnJjxFz238wsaVdexrJ+CXXtGKXWj33Z52zBuetsLXl9u7dgzzcunQRfLD2lf+bPr6TsebXNNha
tHRLo8Fxpz37D8NPTDBrqEfRy8iGc73BA/sZbnTWvZtT/bF4mhQX/0O5+Ub7+2jLfgJNmThumOH+
O3mXi1o6wqthFzIuGQ5YBXyHJycOJw+xGzfKDx9LWfzGlknPLH7y6cUfbt53Of9PYhkqlfq3rMvE
rCorNRdzCpp7tF/fXsTC9h/8vi1t1nLzpAQAAMDCME1sh7Jrd1uvB34Tf7JXrwY1qOvXb0yNHGtt
bW3gWcln0s1b0yNMNSzpn/83wcB2RwwN7Obc+VrpTWIm1brqvQdaPCJGI1mmDbpm4mAKBvz406/0
Up6B4V36+XpcuXKVPJS8vdymT338sVEDadBjtDB935evjMm+eKX+wi6dBWMeMzIZjdnn4qW53g+n
zkc82WynBhq4TJ8avub9L5or8PRTYYY/qkplxX/2HSPmQyvVv+cU9PX1INDQ3VmTmhPf5i+B+/3v
SMrAIEO9sZ56ctRXcQ/vHNJdujjS4InepEUll/OLfsvKP3nqvKxETizg18wWD+Rkip/PZzfXy8PJ
SdjHx91oL7ZWq6ysit1zlLQBDWh2x/6vfjMibTt24AUAgIcEAo6Oo1R+86ezv5G2oRelGy2hv0XG
j3vU8LNoZZuYG01Mfr9U4N/Ps7kCtG7/3LP/2LztK2Imv2ZdpjVM0jYXf79itIxGozud0qbmGxS9
CF909VrvXs020/D2ktB3hjwcxC4iiVv3Pn08/Hx7+fhIerh2M/25H3y458fUxidw5OTHeDxDYwNf
vlz059VrxNxSUn81EHAQ/UgKWz6Ja27CxfGPDyUGJZ08b97ReYl+CiEEHI0EDvAxfDm9pqbmB7M2
36hzMvn8W0uft+E0+y87/cYY9mj/FAt8Y7OLxM2F3h4bNei1V6bSz/L5jJzvj59tlHK21MLXNxPL
y8s3FFsPDO5ruYAj7Vx227892tIJFAAAwBQIODqO5DNtrTM3KeKJkQK+g4ECtLp+6kw6sYCzZzMN
BBzU+HFDt++K12rMcwnop9S2xkOUorzixk1ll84CA2XOp1+sqtKSNqMXHg0EHOyd3mJ02KBH/LxM
LCwQ2HXr5mRr25qRBYpLSt9du/v+Vv3W1lYRxi6/nzufTSzgp7OZtAphYEZPe3vbKU+P/uyLJtpq
jRoR1NwMC3dZYreTTv78wj+fJFDP1GfGGi5wMeePNvaGaxL9Ykn/9dLggYa6KUU+PZotAce16zeu
X7vRoqdweRwaytvb8eyYm60pT/HycqO3qZFjT546v23H122ZXagd3LipMPCoh8SFWMyJkxYZqQQA
AMC8HvaAY8myLcmnzZwL7PlilQ9z8by9pZ2zSI1r5PAgwwV+zcw1S3X9fj8kX5g9K8JAAZojDB3S
31z92NMzcog5/Hn1L8MBR2aWSd1YjCr5y1DLajs7470zHky0lm60ot5Gt27dOvLdjxs/2tfkBclB
wX2NxkOGB3lttWpd9YX0nBHDAw2UGT50QJMBx7ChA4hBOq3uR3OkeI1czv9TXqYQOQkJ6NGAbOij
jxguczbNIl/XRD86j+GAY/DAfjRBM3tDHkug2dmmtg3yEhzYx8fbneYXfXwkRv9dDhs1kN4Ofn1i
+874B/b4GO4N2qWzI7GM2tra5NMWuZIBAABgXmjB0XH8lmX+Hr/0l3pfX3fDZbKy29Ss1wBacbqp
UHYWGgoL+j/iZZaAo7q6JsdMLXtv3lAZLnD5inmGtbtRZuhSXusaNXR49Gd6alrmF18eMdBDvn+A
kYkMmRgi4xKxjMzsfMMBB62q0cvU9zdc8u1j5KOa/fsflZUaYgEFhTIEHHcF9u/D5RqJF3/9zaTR
iFsh4xcjZ6a1tXVwkO9py7T4e9DQz+ndj2ofb8kTE0eMCRvoZPBcnfLMmIHBfZe8sbXRqMMPCLXa
0EdY2JlPLENaVKLBeBkAAMAGmEWlg6AX880+zCcV4O9ptJXvHwUWnPjN6E9Mv369iTnQX281NbXE
HIz+Crx48Q9iDmqDDWdMGV/zoUIzrBM//Bz1wqoFSz4yPP6fn7EOMgVtmEfAqCsFRoaGpRXUQUH9
Gi3kcTm9PYzMm2O5zvlX/nhIh7Nt0oABPkbL5Fyy1HtxKU9aU1NjuMwAYxFeh0SPzIZNeyKm/Pvo
dz8ZLtm7V4/Pdiy3xEzkltZFaKmAI++ypaabAQAAMC8EHB1E/hWL/PiglyKNlsnLLyIWI5UaCTj6
9nG3tjbDaVxoviqrTmco4CgrU5TKzTPzS6W6ysCjtlwEHIzy8opff8s7+PWJ56LeWrbik0smzFPo
19fDcAHpnyXEYnJzje/hgP6NK6iBA3xsbKwNP0v6p/lHRa1joe8flvLrayR1vXb9hhln6m2kWld9
tfi64TLmyoXZqKpK+/a7O9dtiNVqDQXEnYWC7VuXGp4f/QEkNNjgsS3yLmOGVwAAYAd0UekgSv4q
IxZgeIxPov8xbdG5SAulRnIHLpcbHOh77vxF0ja0ykHMxPC8d6UG+5W0iNpgdwOuwUlAOh6VSq0o
VykUFTcVSoVCVVp6M/+Pq9m//9HS6Mq3j4dA4GC4TKHUggHHX9fK6P4LDV6J9fNrXEH19zc+LGtR
kaUanuTmWTDlZJ1H/I18bVq67wNdv8TN0GCTvvpc2Fxt1tgoPuHUjRuqtaujDU+rvGrFnBdeWltQ
aMFWiuYltFgLjmJZKQEAAGADBBwdRIVKTSzAr18vwwUsWtOj/jDhl+WAR7zbHnCoK6uImeiqDbUP
r1SbbRAEjcYiY7v+7fYfTGzjyIJtEWRC/4KCAgt2UaH+/POakYDDt1ejCmq/Ph7EmN9zCohlXC22
VNsQ1vH2cjMakEmLLPu1KS36a2iooQJ2draBj/icN9Owyix1Mvn8rs+/fWn2UwbKCPgOG9575Z8v
K68s/gAAEABJREFUvtP2GcTrhAzq19e3l4+3u6vY2d6ex+Vx7XhcW1uuiRO+mMJCI8gqlRb5jQFt
cS7lcwJg0OBhzxOAhw8Cjg6iQm22+vldfL6dk7GBA83YHqFJJTK50TI9e3YnbaZWW2TwxSY2VGn+
dwrMyM3N+DyLJdeMn5ZtUVpmpBMTrQ6JXUR/Xr3XE8Glu8jwU5TKCkW5pbpFWOL7h6V6ebgaLVNa
atmvTVPao0ncXR7ygIP67ItvR40M6uNtaHReiUT8r5ee+WDjf0hreXn2nDhu6OCBfl5eboS1VCoE
HAAAwA4IODoIS1yx6WxCb95KC1dslCb8qOI72JE2q2yv3KESAceDzZTTyVyXc5ujNuFjJXTk1w84
HPhGdvvGDfMPQnyXVqOrrq4xOgjIw0DAtzdapqLCsnVFdYXx84dvwn4+DD77/H8frH3FcJknJwyL
/c+Rv661rB+ok5PjMxFhI0cEe7M517irHAEHAACwBAYZ7SCUFqhxde5sPOBQV1q24YMpQ/E5mCPg
UFVYtsp6V0V7NRWB1uHzTQk4LFxBNeFjJXBs0A/C6G5rtNXEkjpqh6mWEgiMBweWbi9WoTb+bSZA
wKF36vSFrIv5hstwudwXDfZkud/kiFH7v3x39qyIjpFuUOUKFQEAAGADBBwdxa1bxNwcjfUkJ6b9
km4Leqm8ttbISHgOfDMEHLdqzX8Am97QrXbaELQO38F4xe+mhX/rq02I2xpVpAV8I5/WyirLNh3S
Gpsd+SFhUgsOtWUDMlNaGJklF+4Yvks8a7TM2McG23BMavHq4e66K2bZ0sVRXTpbakKTv4XRf4gB
AAAeEOiiYn4fbd7vIGjw27G2lpV1WkcTLkVWWr7vvVpdZbg1tYO92YZnAzB6OtEf+pUWbrikrjKh
BUe9D0WXLsarUhqNZQOIWiR3eg4mBBwqlWW/Nk3JnfkIOO74KfVX8tp0w2Vsbbkjhg744dR5w8UG
BvXdsG6ePf5JAgAA+Psg4DC/DjNym6Oj8RYclu6iUrcJwwGHvT1+qYPZGG0QVGH53kymbKL+h8KU
a8XoQtI+TBuDw7KnULsNXdQx/Hn1+tXiaz1cuxku9uiQAMMBx8gRge+siKZRCDFB1sX8PwpkhYWy
wiLZzRuqGzfLpUUmTR7sLOp89NAmAgAAAM1AwAHNsrY2PmSgTmfZjv3EhKbvXA5OYzAbo6d9tcFp
gM1Ca0IYwePeq0eZ8lGtrUELi/ZgY22846fWwl+bmirj5w+HyyFwxy+/5hkNOAYN7Gfg0bGjB61c
PpvLNZJu3LhRfvS7n/777SkT4wwAAABoKdQMoVmmjKRoa8sjFsbjGfnJiCkqwYyMTnNj9IRsO1M+
VkrVvfF3y02Y/9XWzuK7DZTKhK8jB3vLfm2a0kXC0jO5sEuhVGa0jNjFWejo0ORcyz17dFuxbA7X
YGZUU1PzvyMp22LiLDdbMwAAABAEHGCAwoQZTOxsLV5rMroJlRK/1MFsjDbv5/EsfunbzoQKqkJx
7+NZKr9ptDyPi4CjPShN+Nq0tbXsGA2mBBzl5fjavMeU6bqo7t1FTcYTC+c/Z/hrgaYbq9d8diwx
lQAAAICFYRYVaJbipvGpIniWDzhsjV0wV6rwSx3MRmksL7O2trazs+wVeDsTWnAo6s3kUlNTq1Yb
bXhi2VzGygr/mjCUJuSt9vaW/dq0N6GFiFKJdgT3lJvWqkLkJLx/4YjhgcMeHWD4iVu2HUS6AQAA
0D7wkxSaVXaj3GgZS3dRsba2Mjo5H36pgxmZUkEVWHiARlsTesEoFMr6f1UZG7fS0qGMvR1mjmA0
el+aZGfpFhx2xs9PBb426zEx4HAWNRFwTJ0y1vCzLuUV7j+YSAAAAKBdIOCAZpkUcFh4PIIunR2N
lilHFxUwH1Maq9s7GJ8poy1sTQgjGn081cZmBrXooJI0iGyHnjusYEpwwLNwLmxnwngr5QoEHPeY
OC6Go5DfaEmXzoIB/t6Gn/XFl0cIAAAAtBcEHNCsiopKjcbIDCZdnIzPT9kW3bs7GS2DFhxgRqac
Tt26diaW5NTF+Meq5K+y+n+tUBnpotK1qdb15mJKEPmQKFcY79kncrLs4RI5GT8/b5qwnw8PvoNJ
bWrUFY0/ZaPDBhpuY3hToUw6+TMBAACA9oKAAwy5evWa4QI9xF2JJfXyEBstU1BofAB8ABMVFJYY
LePhbvy0bIuePYzMWFksu37rVoNpX4tLrht+CofL8XB3JZYhEFi2SQuL5FwqrK2tNVzGrWd3Yklu
bsbXfzlfSuAOR0eTkvqym4pGS4YPCzT8lIyMSwQAAADaEQIOMOS3rMuGC3Tr2sXoGBltYUpNIO3n
LAJgJj+l/vq3V1CN5oZZ2VeMLrmfZ+8exDLELs4E9BTlFQUFRiLXHq6WzYWNrp8GZH9eNZKIPVSE
jg6mFJPLG3fb9Ozd0/BTLvyCgAMAAKBdYZpYMCTj19yIJ0caKGBtbd3Hyy379z+IZfTsYaQmiV/q
YF51FdTeBrMAi1ZQ3d3FRsfL+OXXxrWmX37LJcZYruGJl2dPAnfQXNjw+SMWWzYPcjW2flPisIeK
iU2QSktvNFri1MVIb6OCgmIC8ODQyE7tTvjyTH6uVK4lNnwXsY+3p4+f59hxwwJEzOPKvLT4E1I5
sfcZETbRr81N8+Q53xzLLJQTsd+wiWPEzTaU0pSmHktLLVRzxb6TJwW43h6kSJH4xoo3z9BU0W3m
jrde8bP8ME9N7wYAsA8CDjCk7mq24QkgPTzElgs4jNYksy/ilzqY2a9ZeUYCjh4WDDh6exhvZ3H2
XONWS7/nFKjVVfb2hoYSsFzDE3cL99lhl4xfLhnOhbt0FnTpIrhxw/h8K61gw7Ex2qDmVxPisIeK
xIROPbdu3frrWoOAw1HgYGNjbfhZmMUcHiAa2eG3N64+I7/z92pVSVE6vaXJxCEhASKaIOjk2Sk7
92bR7MNfFDTWz76NdXxNSX58zNE8QvglkpEGAg5tafKer+NLCHFRB4/++5KFB2I31AV5CpG32LLj
2wF0dOiiAobQq9l//GHkApRfP09iGba2XKMNgH/5Fb/Uwcx++cXISSVxc6F1G2IZ/v16GS5QXFLa
ZKulizlGcsa+vu7EMjzcXQjc8dPZ34z2choY3JdYxuDgfkbLpKZlEqjH34R/xeg/hY0GvnF2Nj5w
r4kT0JqOw7EmAK2ivHhyZ126IRk8c94L7659dcXiZ6aO9veW2HPNPiGeRqchD7FWvnxdbsKuWc+/
M39zjpwAQOuhBQcY8Vv2ZU+D7c8HW+yX+rBH+xudexK/1MHs6iqoBhouWVtbjxoZ9O3hM8QCBg8y
UkHNbqZ/we+//zEwyNCHsZdHD7ee3Yv+/IuYFQ0ifbwsFZ2wUV0ubPhrMzQk4PiJc8QCHg19xHAB
WTMB2UNL6OjQq5fx8Xd/vnCx0RJjKRaDwzFzu3pnkWWncIIOTCtX6JuN2fhHRMyZIr7dQCFiwu2H
NdLYl1Zuuz3wWnXWlmXDt9A7jmPXrl4TWLp/w77YM1fKtPoHuY5iiefIKRFzxkv0DQ10BQc3zthy
iWn3MX322LKTB85ckmm9nnlU9fWp24N2q87ERAyLoXfEk17fs8S3fvME+eldkct+vD2rU8mp+ZNO
MXe8ntmzY9i9PZelf7z7SHxGkYqIvIdPWLo4LODuKjSKC4fith3MzC0p1xI7J4nnqBmRL9/esSZo
ZDmH9yTGp+XklVQSvsjb2zOgn+/IiGE+ebHN7MYEHx7Tc2dbzJFT2bIyVTV9lrtfUFR0xETvui48
97rSTF0Wrj12JDGjRCUZ/ZrPLx+doDGFy+Stby0N1JdU5n/40rsHpIQ4Df7g87mjRE3sHpdrLyCV
WXFblnDnrZ/rKyIA0BpowQFGHDn6o+ECEonYQg3Uh4QEGC5Aa3r4pQ5mRyuoP1/43XCZIYONnJyt
4+Tk6ONtJCxITDrb5PLvT6QRY0aHDSTmNuaxQUaDyIfND8kXDBcYMtifWMbggUYS51On0wnUM+7x
Rw13w6zzU9pvjZaU/FVq9Fkic8+k7iTClMzQSlyxs77CXJ21O3b1+rjYhLTUPIUpDQ00ZbJkfbrB
dRI5cWneUC67nHFg7brlCbKGT6/OiovZdOySzMyTUBfFvx3zZVqRSsuENHlJXy7Zknm7gYNG9s3b
K+Zu+TFLn27wSWWZNCt+7TvRm3Oa7gEoz1z36vvvH8qg6QbXyUVMFHkZ5+L3JqaW6AxsXn5236zn
Y+LTiph0g1LJC9OOr35+3YdnG02rVHRg7WfxNN1g7vM8x4d5M3dKTiXcbo6hvJyeqp+9Sjx8WHDT
0QXHY3zU5reHimnGsXfLku1oxwHQSgg4wIjfsi5nGBsHPmxEELGAkEF+hgvsi/ueAFjAl3uOGi4w
yDINl0aPGtipUycDBa5cuZp8OqPJh3LzpL9m5hGDLJHLjBgaSNhDp6028KiVmf5J3H/we5XBwRfo
dXh/P/N37nPr2d3wZMAaje4/e48RqCdy8hijZSoqKs+mZTdaWFWlraysMvxEodDMAYdnLwzoC60k
8AqLGq6vWKsuHT90dNuGmPnPvzb88RVL9uTIaVDBk0R98enBxf763io2/vPWnkn5/FzK5jUjhDwn
zzkbVx1L+jzl2w3f/fBpwobx3kyhyrMHT+Y2ChK0LiPnvX7w0Po9G5+e8vp7Z3Y8o6/kE/7w6ARm
bZ8fath8gxKNmP3Dsdcn13VzdBm1+RBT7NwXTLuJemsd+vqO9Qc3jK/bubIzKXUJR3FS3Dam6QRx
n/RqQtInPyStXTGavsDqvLjYbWeb+AZWlkhzmTYldkGL1yZ9+96h73aeO7b+sw3Txko4ze6GNj92
y/FCZqljUPRC+tI2R/vzmb8WHdiSmNno5Tv5z1y79tihtdvnhXj1DZocaMfsbVpKqowGKOrc0+n6
9biNHO/Z/PcCx2NM1Pa3R7nfyTiYLWgUudn5uTJDKQwA1IeAA4zbd9BIjjB4sJEkohX6+Lh37+Zk
oIC0qMRCbbwBfr5wMdvgTBNCIX/wQOODHbRUyCAjF/b3HDBUO0349hQxqP8jXr1NaI1vOhuOTYgF
Pv6WQ2uqBh61tmrBAAdDBvuNHBHY6DagP/N7XqWq/N/RFMNPH/Zof2JuI41lzd+fOFsqv0ngDvou
uPXsZrTY+fTfGw3AUUdhbIgNb3NPMNT/EW8C0Do854lvv7V93lB/p3r901VFyTHb1yWVGmrKIRD7
u+guHNq3auWW6BfXLYlJl9X1VSmRFTZsrOE0btrSKb4eImefQF8Ps4V7diOjI572c/YIDJvgZ6ff
51JZmU4/6UlO3fblaQlLXnpn+ku7YjPqWlWUZGY08Yq4TkIRE05Upu/Zt24z04blQgnxCAzQD7Da
NOXltGR9swvSb8LCyAD60kIjI6P66Q+gNP3I5foxit2Q6KhXRohFInHwEIlIIB4VGcT8ilVlxp+R
KeXS43Tlrk8AABAASURBVGf0HXa8QiZ6GZ6ehuM6ZtrmtWNvZxx78oul6etefXf5QalFBqYG6Igw
BgcYR68YX75c5OXl1lyBwEd8vL3c8i4XEfN5OiLMcIF9X6H5BljQvrjv1/jNNVBg0hMjz52/SMyn
m3PnISGGwoJi2fUjx34yUOC7xLP/eimyq3OzvfStra1f+Oek5Su3EzOZGjnWzs6WsIe6ytDPeC63
Bf8mrn9v/v19c1J++uWXXzfTO3v2HZ08KcxA553xjz+664tvq3WGWpS0VMTE4QYeramp+eLLwwTq
eWbyY6YU27P/uyaXFxTIXLob6iZP0/8dnyUQ8wnws9So3vBQ4AmDp8zePWW2Ri5NT8tMTEg8crGc
kPLUY5my0WEezcwbIj8bN2/x0SbbB2q09ZsV2Lh6O/OJ2TmLxfpEgEd4twdD1cmZhEWtUt4OrFUl
RY12T1Wm0DLPaIAnDnllXo5sw4+FJVlH4u5MRsbtPXXjvIWBTY8ZrFXWDVxC+CKhqG51PKFYRPeH
Hje1Uln/5Tt7uDdILkSBYeGSHw9Iq7MSUi446VKZfMMmaHyQu/H5WTiuI6bFbCDzlh1Pj9n4Zl6A
UksAwHRowQEmMdyIg9aa5jw/iZhPD9eu4x8PNVDg2vUbh/53mgBYzPET56RSmYECo8MGejef+rXC
Sy8+zTU4lv2BuONNXka+q6am9sgxIw0HHhsVbK5GHAKBQ9T08YRV1CpDLThsTQ5raBrVZHhx7frt
9hHXSxXfnzhrYA20YjzFtNq1iZ6cMFwiMTQcUvKZ9D+vXiNwR8QTI0NDjHfaOp507tffmu78de6C
kYjTr29vw3NOtwh9i/l8ewLQOhr13SYAPJEkdPyEpUsm1HX60MpLm61Ca0pP7T2p/wCIxi57M+HY
5+eOvTlV0nRZ88/GUrda0mRSbM8X6Bt0ELeZO7ad03eBuXs7tDygqRYkHJ/xs+OOfXRwx+vvzhs7
xEufTmqvHD7Y7GgXXMHtbmYquUJeF49rFDJ5XcMNe4GAY2g/BZKJEX2YQyJN2RSTxvye4AdMHO5s
4vyzoiHTtqwd782tzEo6V0gAoAUQcIBJDh/9MT3D0EgcI4YH+vU1Mr2l6V58IcJATY/W8dZv+g+t
yxEAS/rgwz30ondzj1pZWc2dM5mYibu7eFy4oVDvUm5B3DdJxJi9+7+7XmqoDwKNI1+JjiTm8OKs
SUKhBS7XWZK0qMTAo06dTW1U7ebWvcnl166V3b0f82m8vExhYCXTnxtna2ueCoG1tdXzURMNFFAq
K7Z+EkfgjlEjgl9f/H+Gh7yhKiurtn7yVXOPnvnxF2IQ/ZZ4IeoJYg5G32IAw5QZcTOeXBG9ct/+
o+mpGTkXzqYdiEnM0ucaXJFYxHwVcQR8e/1XUrW8sPRO7xOdVqNvp8B19veWuAqIPPtOrw2j+PYC
/epUslK5gf4VXHt+3b8kZaXFZSaPNMETBoTURbpF8TEnU+X6JypLM0+f/HDlrv15Ta1HnrN/e2Jq
ib2Hn2/4lGlb3oscqd+uVq5WapreDYHE17+ut/TFIx/GZRbIS1Pj4mIv6lveOUmGSIx0NvEZHhaq
7xQjK2GydaeQYaFiE8fkVmfu2b4kJlNlmcwIoGNDwAGmevPtmGvXbzT3KP0Zt/i1GcQcBgX3G/eP
Rw0U+OrrE82NswhgRufOX9wda6hJ/7ChAx4bZZ55SRa/Nt3GptkBIJSqijfe+sSUUE9RXvHR1n2G
y9Ddnj2rrU2uBg/s99SkkYRtrpXevHGz2R/aNhwbE6fhFIudm1yem3fvh3+p/ObK1Z+S5nV17vzy
S88Qc3g+6okerobGknjnvc+vFmPOKQZNCqLnTH737Rdp2Ge08H/2f1fyV1lzjxYWygxHZoRpMzXQ
rWd30mavvTLV8FsMYIxOU1aUnnR809qt8199f+7imG1p+oYL3N6TZwW56tsV8N09PfQ1atmhD8cN
e37wYxu/KREGj/BklmkvbXrpjchpb0QuPi4zbXs8J4lP3bCdl79+Ydzzg4fNX3KiqcyXJwz2rmtM
kfX+8y8OHvb8pPU5Jow3wfGZNO3lQGZeIVXG1/Mn/euxJ/81eNySF5Z9eSBJKtM2FXBoS5Pj9s+f
/uJjz6yY/s8Vk6bHJOtTHPdACdP9pMndEAXMiR6qz1HK02M+nDJpyfyYLP2TXMZGR4QancdVHDB5
tMudv4hCx3maPPOrTl6Yn3W56M6UNC7Bgc5mHrIYoONCwAGmoj/WV6/ZVV3d7AVtP7/ea1ZFk7bp
2aPruwZXQq9jb/74AAFoFzt3J6T9nG2gwIplL/j28SBts2j+NANzBt26dWv12s9MnxH5eNLPJ0+d
N1xm9j+fDBvZ+mjGr1/v99e8creZlVQqM9xUwXDPmnYmlRqqkXp5mtShgOaw9y/UaXWN+izQjOzT
3YaGYHg2cmzEE23NiUYMDzTcTOCruOOnThuZufYh4e/n+cWuFbOinuCa0Jj+eNK5XbsPGS7z7eEz
hgvQGOW9d/8ldHQgbTBx/FB6qhCANhD4hS+dN37C8D7udxrecZ1cvEPGrti6aGHg7ZYIPO+wpYvH
BjUY4Z3jEzn73emDvZ1siFZeWGY/cnH0VC8TN+k5Z/nMsV5G5zYWBkXPfnm4W4sbKwg8o7au3r54
VJBExCfVqrJKwhV5hwydujhycpNtK/jikaP9/b3cBNrSPJodaG2c+g2e+faqLbPqpjVpcjc4HuNn
7/k8enKImxNfP0gTX+ROD9rnb60ZLzahs4l9UMSw2yMDS4Im+gmJqYSjlm+o1+nmvaUjTH8uwMMO
g4xCC9Af65/FfvvSC081V2Ds6JDL+X9+3tpx7Ph8u03rF3RpvpW4Ulmx9M1P0DkF2tOKVTv+s3tV
t25dmnzU3t52/Xuvznzh7Rs3WjnA+ZMThxuuurSiydL7H/5nYHBfgaDZOpWVldXqFS9u2uIQfyiZ
tJCXZ8+P1i9wcLC7t7mNe1avfNHAU4x2BGhPBYXFBqai8OvnefZctuE10O+ox0YNun/5xZyC2225
66E15P4B3gYCrCULphcWyTJ+ySWt0sfHffVbhhoj0FD4I4TChAwfNmBq5NiBQX1NPBuPff/T2+/u
Mlrsy71H6UdY4uZioIyPl2TLh4tfX77VQGMQA8Y8Nuj1RVEEoI0EklFT6M1wIY7P+Gkx46c1XOg8
au7cUfUH3Y4IWVjvbx5TlqY0s1qBX9iaL8LWECN4It+o91Y3OsvD39sc3nA3Jm785L5uWsLgiKjg
CGISgedzyxc9R1q2G8zzvEOWbgxZ2vSThPftZwNawmHGRtXaeI8f5o82GADtAi04oGU++/xbwxeH
5774NL0cTVrOx1uy65Pl7gYHyVu19jO0soZ2duOm8q3VMWp1VXMFundz+vzTtwIH+JCWezn6mTeX
zjJQ4EJGzoebjXQ5uV9ZWfn6D/cYLsPjcZYu+eebS58nJqMR5CvRz3wWs7z+0Bsnfvj55wvmnE3G
0gw3yRn66CPEGBpINTnC6K+/NR1S0IyssPkBazlczqYPFrSuHUf4mJBPNi+hKVtzBa5dv2Fi56YO
aWCg77Sp/3hr2QsH967ZuG7+oOB+JqYbX8UdX/nOThNbHu3YFW+0TF9fj9jP3h41Ipi00Av/fHLt
6n8ZmI4HAB5Mxaf3Rf9zReTz+5mBTpyCokZLTBxeFADaqFN/DwlhrdAh/i8+/5SBAn5+vYlB9FJe
haqKGLPnwHdJJ38mlrdp/YLOjk0P2ufp2cPWttnvRqlUplQamh2g5lbN7Oi1xEwWL5gx5enRBgrk
5/+5fFXMlStXiWmmPRsePedpA+PtKRSqZSu2G61HWeIALnpjM60uNlpo4Nzr1t3JwDyd8jJFiazp
4bpj9x69vxk5rVJu3bi4yfJ8gZ2BPEij0V1uZuLeisrKV17bQCzDwA7X6dGza2ehoasYtEp2/doN
YsyaDz6/nP8naS+0frL+vXndunZproBOq/t8zxGjDdrv6tmj26oVcwL8DLX0PZ50buW7O1s9k+jT
EWGvL55ptBj9GjyRdO7EqfMGPrASt+6Rk0eHjx3SqIFVcUnprBffoR+QY99+JHJqtgEtXXNlZdPz
s9JPxOI3tpD2dTj+w+aa5FBvrdrx/fFmJ0AJDQlYveLFJkdXfea5pdKiv5p8Fj1uH6x91UDLEaKP
it5bH6tUVhAT2Nnx6PfwE+OHGShDvwEWLd0sK5GTv0O7fRXUx+Vx6JGxpzd7WwNf+AbQf2s+i/32
wMHjLXrW0iVRkyeNMqVkyo+/xOz6b/2xWppD45joF59q9BVBY5dVb80x8KyLv/9xq7bpXGblu5+u
erPplladrDr1MzhMuIHV1snLL1r7wRcE2tG5lM8JPLh0BQlbZmzQj+Lq5P/yqtlRgX9DH5PBw1pw
DQOgw2B3F5XOjgKjEYZhHu4mTZcocjLagdA8fPu4G6gkGGB4dkDCzB9ZQ8xnw6Y9xcXX5r38rJVV
042APD17/mfXynMXfk88fjYp+fz9zbbruIqdJz0xYnTYIMPte2UlpQuWbLryRzExxhIHkMtp4mPS
6nOP7l5ze+jk1MRvfWsrq9ZtiF7xa+6JJtagWqfVO3wXDREM5Ah32Zs8o6dZ/J5TMGfumo82LOjl
0aPJAvQ6/IuzIiaOG/rDyfPfHkmhqUGTxaytrR4bFfyPMaEhg/0NX5Xdd+C7jz7+irTBNwknrayt
lyyYbrgY/RqcPSuC3mjMV1BYQjOLq8XXrl+/6ShwEAjsHR0d/P08gwN9739iZWXV8rc+uT/+u5+B
mTLpp5u0u+NJadOfe7y5R2l+4d+v9+ZPDjaKlujF/5dfepo+scn+IN8ePt1cukH07YDmzv/gvdVz
Rw4Paq7MmMcGhQzql5yScey7VANhrl+/3pMmjhg5IqiLwTlfLmTkLF66paLCUPBtUe32VWAuNKP8
9mjKp7v+a2AY2uasWx8r4NuPHT3YaMlhQwfQG31/aeqXk1tA/12j3y31C9AUbMggv8GD/RpFG1qt
9s23P83Kzje8fgM5RZcujq1+R/oZmyWtutacvzEA2I/jEbEoxcS+MwBgVhiDA1pp31eJN24oV61o
tuM9re8NDX2E3hYonvvjj2L6O1upUpeXV/B4XD7fnu9g17kz35TRGXMvSxf9e/Nf11rTdRnAjOiV
8Bf/9R69Dh84oE9zZVzFXWdMG0dvl/IKb9xQqVTqigp1VZVWQMMCvr2Dg52Hu4uTCRncho/2Hvz6
BGmzuG+YlSx+bZopLfNpzGc0Kr1LqapYuvyT7N//ICz0n/3Hxv0jtLk3gh6rZyPHPjVppFT6F33T
S67Jxd1FLt1Fbm4uzWVS0qKSrZ8cJAbRuGTJG1sXzZ9mYMgVep5MHDeM3opl14tlpfT8Uaoq1RWV
9g52Agc7B75d965dTHmPvktMXWFwAhdoJDUt8+PtcXnNtHozxfKV2+3suMMeHWBK4UHB/eqPU/tH
wdVbtcRR6GCVamSBAAAQAElEQVRgEp9Va3adOn3BxFl+AAAAHloIOKD1jiWmXrosfXVu5NDQ/gaK
dRYKDFQIDaA/7vcfPP7lniMarcnzogNYkqK84l/zP6AV1Kjp4+nlUAMl+3i7k1bJzr6yYfPe7ItX
iJnQjOP69bJFr03v3s2JmMm1azcWv7El51IBYaeysvJ1G/7zwdpXDJThcrleXm70Royhue2ipVvo
uUFMsHHzvtS0rIXzphrOKWhSRm+k5a4WX9u5+9DR734iYAyNnGhCd/Zc1snk86a0EDRq4b83z541
6fkZE2i+36InNtcurI5UKnvnvc9/zcwjAAAAYAwCDmiTK1euLljy0ZDBfvP+9awpNQETVVfXHP3u
xx274q+XKgjAg6Smpnbfge8PH0mhNZmnnhxlxsH/aDVmx+6E4yfOEXM7dTr9fPrvC+ZNmzhuaNsn
NDmedO79DV+WW7KjUzugF8NpEDBn1iTSNrKS0pXvfFpYKDP9KT+d/S01LfOZyaOfnznBjBfkac6y
76vv9xz4rrkugUD02RzNgAqlJVkX808lp5v9NN61+9D5CxdXLp/dw7UbaTMawXz19Yltn37T6oF4
AAAAHjYIOMAMzp7LPntuxeSIUbNmPmlg6D5T15aW9dG2A6YPUArQ/mi96MPN+76KO/7qvyJHjQhu
bjAaE924qdy7/7u9B76z3GwXKlXlO2s/++Hk+X8vmiF2cSat8kfB1U8/O9Q+Iy63g527E6RFJcv+
HWXX2vFcEr5N3rztq1aMc3Hr1q24b07QGPeFqCeemfxY64bDvEun1f3vWMqOna0ZPKKDqarSqirU
6opKVUUVvaNS0VvlzZvKoj+vFRTK2qcRxC+/5k2d8ebE8cOenDiir68HaS36cVuxeuel3EICAAAA
JmP3LCrwoLHh2ISG+A8NfWRQsJ9bzxZcv6I/0DOzr5w7n/3DqQvNjc4I8GDq4dp11MjgIYP9+wd4
G5gJ6H4lf8l/vvB76tnfzqT80p79sMaOGTxqeDD9nBqYXrQ+tbrqt6z8Ez+kfXv4DOlwxC6iac/+
Y/y4RwV8BxOfUllZdSzx7J59R/+8aoZZqx0FDiOHBw4JCRgY3NfwuKGNKFUV6RmXaCJ88vQFU4Z6
hfZHvxMmjBva/xEvw51Q6qNfCz+m/nY6JT31bBYBaB5mUQGjMIsKPJwQcICl9O7lGjZqoKu4a2dH
vqOjg1DoIHTkd+niSCtLinLVzZsq+utcoai4caP890t/nE75VcnyFu8AVPiYkAA/TycnR6GQTyvM
ws58ocDBwcGOXlpXlqtu0NNeWXFDoSopkaemZRqdEMHSHh87pH9/H5GTI/1gduns6NRFwOfbM7tK
d/KmUlr0V1FRyaVcKd1V0tHx+XZjwgb79evVx8e90eDHFRWVFfrmAKXymzmXCn/NzKOBFLGMkEHM
2JNdu3ZxdOTrvzMFQkcH+v1J3xFFeYXipqqc+dpUlZbevJBx6cfUXwmwBI2uaAbat2+v7l27OImE
ziKhyInpnXTjZvmNG8rycvqJK5eVyH9K/e23rMsEwAQIOMAoBBzwcELAAQAAAADAJgg4wCgEHPBw
alO/cQAAAAAAAACABwECDgAAAAAAAABgPQQcAAAAAAAAAMB6CDgAAAAAAAAAgPUQcAAAAAAAAAAA
6yHgAAAAAAAAAADWQ8ABAAAAAAAAAKyHgAMAAAAAAAAAWK9Tfw8JAQAAAAAAAABgM7TgAAAAAAAA
AADWQ8ABAAAAAAAAAKyHgAMAAAAAAAAAWA8BBwAAAAAAAACwHgIOAAAAAAAAAGA9BBwAAAAAAAAA
wHoIOAAAAAAAAACA9RBwAAAAAAAAAADrIeAAAAAAAAAAANZDwAEAAAAAAAAArIeAAwAAAAAAAABY
DwEHAAAAAAAAALAeAg4AAAAAAAAAYD0EHAAAAAAAAADAegg4AAAAAAAAAID1EHAAAAAAAAAAAOsh
4AAAAAAAAAAA1kPAAQAAAAAAAACsh4ADAAAAAAAAAFgPAQcAAAAAAAAAsB4CDgAAAAAAAABgPQQc
AAAAAAAAAMB6CDgAAAAAAAAAgPUQcAAAAAAAAAAA6yHgAAAAAAAAAADWQ8ABAAAAAAAAAKyHgAMA
AAAAAAAAWA8BBwAAAAAAAACwHgIOAAAAAAAAAGA9BBwAAAAAAAAAwHoIOAAAAAAAAACA9WwIAPyt
evfoRgAAAACA/a5cvUYA4O+DgAPg73ftLznpEG7dIp06EQAAAAATdaQfD926iwgA/K3QRQUAAAAA
AAAAWA8BBwAAAAAAAACwHgIOAAAAAAAAAGA9BBwAAAAAAAAAwHoIOAAAAAAAAACA9RBwAAAAAAAA
AADrIeAAAAAAAAAAANZDwAEAAAAAAAAArIeAAwAAAAAAAABYDwEHAAAAAAAAALAeAg4AAAAAAAAA
YD0EHAAAAAAAAADAegg4AAAAAAAAAID1EHAAAAAAAAAAAOsh4AAAAAAAAAAA1kPAAQAAAAAAAACs
h4ADAAAAAAAAAFgPAQcAAAAAAAAAsB4CDgAAAAAAAABgPQQcAAAAAAAAAMB6CDgAAAAAAAAAgPUQ
cAAAAAAAAAAA6yHgAAAAAAAAAADWQ8ABAAAAAAAAAKyHgAMAAAAAAAAAWM+GAAA8qGysO5F21Il0
ukVukfbS7ptjtNv22nlzpOO/fdicGTfHwGcBm8PmWre5W7dITW17ntEAAC2AgAMAHlwe3Rx1NbWk
vXCsrarb8VebjbVVbe2t2lvttEFrK/pDltS21+uz6kS1349gujH6Aqvb92xpz5OTa2Olre6wr45+
Fuipcqs9Pwu3SLt99Kzoh4G032eBbo3eqmvb6e3rpH/72vWL2sZKV91hN8d8FtrxnyFrKyv6uWvp
Z4EekOKyCgIA8EBCwAEADy76w0t6TdluP/UkXfklN9TtVo106WKvVGsrNNWkXYgEtvRn880KDWkX
QnsurRiUlleRdmHHs+7iYNtuv7ltrDv1EPELrylJe/ESC9tzc+7dBFflquqadvrwuTo53FBVVWpr
SLvoKrTT6GrK1VrSLjo78KytiFzZTh89B1sbgR2XfpWRdkGjt+6d7YtKVaRd0Dyll4tje34WenV3
LLquarc4rKfI4Xp5FT0/Sbvo3tlOralWVuoIAEBHgTE4AAAAAAAAAID1EHAAAAAAAAAAAOsh4AAA
AAAAAAAA1kPAAQAAAAAAAACsh4ADAAAAAAAAAFgPAQcAAAAAAAAAsB4CDgAAAAAAAABgPQQcAAAA
AAAAAMB6CDgAAAAAAAAAgPUQcAAAAAAAAAAA6yHgAAAAAAAAAADWQ8ABAAAAAAAAAKyHgAMAAAAA
AAAAWA8BBwAAAAAAAACwHgIOAAAAAAAAAGA9BBwAAAAAAAAAwHoIOAAAAAAAAACA9RBwAAAAAAAA
AADrIeAAAAAAAAAAANZDwAEAAAAAAAAArIeAAwAAAAAAAABYDwEHAAAAAAAAALAeAg4AAAAAAAAA
YD0EHAAAAAAAAADAegg4AAAAAAAAAID1EHAAAAAAAAAAAOsh4AAAAAAAAAAA1kPAAQAAAAAAAACs
h4ADAAAAAAAAAFgPAQcAAAAAAAAAsB4CDgAAAAAAAABgPQQcAAAAAAAAAMB6CDgAAAAAAAAAgPUQ
cAAAAAAAAAAA6yHgAAAAAAAAAADW69TfQ0IA4O/Tu0e3a3/JSYdw6xbp1ImYkberkK6z3dCd78Cb
I3VvTbttsROzQbx92NwDujnSrp8F0p6bw9mCzbVoc6TFJ6e2ukZ6XUXMx+w/Hv5G3bqLrly9RgDg
72NDAAAeVLW1t66UlLfbjz1JV37JDbW2upa0C5cu9kq1tkJTTdqFSGBbU3vrZoWGtAuhPZdjY1Va
XkXahR3PuouDbXFZBWkXNtadeoj4hdeUpL14iYWXZQrSXty7Ca7KVdU17fThc3VyuKGqqtTWkHbR
VWin0dWUq7WkXXR24FlbEbmynT56DrY2Ajsu/Soj7YJrY9W9s31RqTmruwbQWnAvF0f67wJpL726
O9JPem17pQ49RQ7Xy6vo+UnaRffOdmpNtbJSRwAAOgp0UQEAAAAAAAAA1kPAAQAAAAAAAACsh4AD
AAAAAAAAAFgPAQcAAAAAAAAAsB4CDgAAAAAAAABgPQQcAAAAAAAAAMB6CDgAAAAAAAAAgPUQcAAA
AAAAAAAA6yHgAAAAAAAAAADWQ8ABAAAAAAAAAKyHgAMAAAAAAAAAWA8BBwAAAAAAAACwHgIOAAAA
AAAAAGA9BBwAAAAAAAAAwHoIOAAAAAAAAACA9RBwAAAAAAAAAADrIeAAAAAAAAAAANZDwAEAAAAA
AAAArIeAAwAAAAAAAABYDwEHAAAAAAAAALAeAg4AAAAAAAAAYD0EHAAAAAAAAADAegg4AAAAAAAA
AID1EHAAAAAAAAAAAOsh4AAAAAAAAAAA1kPAAQAAAAAAAACsh4ADAAAAAAAAAFgPAQcAAAAAAAAA
sB4CDgAAAAAAAABgPQQcAAAAAAAAAMB6CDgAAAAAAAAAgPUQcAAAAAAAAAAA6yHgAAAAAAAAAADW
Q8ABAAAAAAAAAKyHgAMAAAAAAAAAWK9Tfw8JAYC/T+8e3a79JScdwq1bpFMnYkZeYqGuppa0F461
VXVN7S3STmysrGpv3aI30i6srZj3pt1en1Unql03Z2XVqbq9zhZ6KG2srdrz5OTaWGmrO+5nwdqq
trb9Pgs2Vp3oa+vAHz16q67FZ8E82vmzQDdX066fhdb8M6Srri0uqyDmY/YfD3+jbt1FV65eIwDw
97EhAAAPqlu3bhXLVe32y9LVyaFUUaltr1/q3YT2qiqtWlNN2kUXvm1NbW25WkvahcCOS3+pl6mq
SLuw49o42nH/UqhJu6A1uu6d7a/KVaS9eHRzbM/N9RTxS26o262STA+mokJbpWunz4JIYEtryMrK
dvosCO15VlbkhkpD2oU9j+Nga3NdUUnaBdfG2tnR1rzVXQM6kU5uXfnt+VlwcxbIyipq2itxEHdx
KFNWaaprSLtwdrSr1FZXVOla9Kxb7favMgBAyyHgAIAHWnVNu/6Uqq69RbdI2gW9aFZT046bo1cF
a0m7bs6q/V4drYrfIu336ujrI+26OdLOm7ulP6TttkX6Ia9px83VMptrv5Oz7vJ/O26OuR7fbptj
WsO04+Y6kXY9mHV0Ne3XpILG+u35zxDdXG07bg4AoB1gDA4AAAAAAAAAYD0EHAAAAAAAAADAegg4
AAAAAAAAAID1EHAAAAAAAAAAAOsh4AAAAAAAAAAA1kPAAQAAAAAAAACsh4ADAAAAAAAAAFgPAQcA
AAAAAAAAsB4CDgAAAAAAAABgPQQcAAAAAAAAAMB6CDgAAAAAAAAAgPUQcAAAAAAAAAAA6yHgAAAA
AAAAAADWQ8ABAAAAAAAAAKyHgAMAAAAAAAAAWA8BBwAAAAAAAACwng0BAAAAeLjZO/Ds7Lh2djw7
B+ZPDsfa2trKmtHJrO6RkAAAEABJREFU2obetbKxsWKWMPc7MYvr/lpXxsbq1q1bNbqa6pra6uqa
O7faGv2fPPpobc2Nck11DfPXah1dWksfrNHVMn+ly5iF9D599i36qFZTTQAAAKBVEHAAAABARyBw
tBMI9DdHez5z35be5wvsHB3t6UM3b1ToIwyuUGhna8vj8jh1WQaz0J5HHjA3b6iUykqVslJZXqlS
VdE/y5XqCiW9o1bSP5VqlbJKpb9DXxcBAAAAPQQcAAAAwAKuPUXOXR2dRQLnbo5OTo5du9M/BZ07
O/CZRIMJMkgH0rkLn95MLFyp1jBRiD4Nofc1lZrrchW9r1Tp8xFlpUKhviFXXbt2U1OlIwAAAB0X
Ag4AAAB4IHRxEvTo6dStm1DU1dHJWcDcoXFGVyHNNSyXX9zSaWtra2/V1Nyqqb5VQ+/W3KquvlV7
i5DaW7W15NYt+idzh5akf9L7jNt3CPOH/tFOlFUnK3qj/7Vm/mptxdwhhP6pX2hFOll36kQ62djQ
B4mVlb48U47oH719s+GQlrOz59Fb1+6djZZUV1TJ5crS6+Xy0nL9n8q6O6WlzP0KVRUBAABgMwQc
AAAA0N5cezj16OlM4wyxq5O3l4uom2MPt662dlzSBreqdTVabY1WU1vvzxrN7TtapYKJKpjwooYJ
MmicUf3gjnZhbWtnzeVacbnWHPonT39f/yeHa83lMctvP8qz4rWgf429gy29uUm6NvloVaVWLi+/
/ld5WdndEIRJQOpCEKWykgAAADzYEHAAAACABUncnd3cu/V0c+7hxoQaPd1E9E/ScrXaqmp1ZXVl
RbVaXV2l1qnVNZX0TqU+v9DWVHWo6jd9Oaa/Iisuh4k/7kUh+uDjXgjCtebxbGwdbPhG+rzQgEmf
OjX77siull2/rigrVTLNQK4pSuVKRZmSaHXl1bcUNzEUCAAA/P0QcAAAAIDZdBd36dWrm6e3uLeX
i0ev7n369mzR06vVFTpleTVNLupuNMtgEo1KXYWSQDNqtTp6M6U5Cs07bOzsbWztbezt6J/W9vS+
HbOEuWPfycbIz0JxDyd6a/IhTZX2z6LSP4vkV4vkRUXX9X+WXv9LQQAAANoRAg4AAABopS5Ogt5e
3Xv17t7bU1x3x4Fv2mAZt2p1FUyWoVMptSqFTqnU0vvK8rrRLsBCarV6iptNPmrF5eizD3vrutSD
udnVLaE5SCeOoQ5EPFuup7crvdVfqNXorv4pp8FHkZQGH9eLmPij9K+SmwQAAMAyEHAAAACAqRyF
9v38JX393Hz79vALkHTuIjDlWdUqlVZ5U6tU6pQKbV2oUY5r+w+cWq2Ohh/NvTWdbGzupR76O9b1
4g8rbhNDgXB5nF6eLvRWf6FWW12sTz2Ym5Rp9PHnn6V/yW4yg7YCAAC0DQIOAAAAaJYD37afP40z
3Hz79aS37i5dDJe/VVujKy/Xlt/UlCu0ipv0Dq0w36qpIcByt6qrdfpWNk0+SuMPrkDIdXTk8B25
jkIOX0D/tObZ3l+Sy7Xx6N2d3hotlxZco5GHtPB62k+5P6flEgAAgJZDwAEAAAD32Dvw+vX3GN5D
5OPb09e3p6ubyEBhpsuDUh9kKPSJRvlNnUpJcCn+4UPjD80NOb3VX9iJw+ExYYcjV+DIEdA/mdTD
imvb5BokHt3o7dHh5KlnQp8IX62u0BAAAIAWQsABAADwsBM42gUN8goM6j0gyNPT26VTp07NlaSJ
RlWZXFNWWsXcrutUKvIQqK6u1WqqdTpmwpaamlu1NfR/dbPNMvfv3GEmn62tvaUvQOi9mnvLmT9v
L6mpm6z29lAjNjadrDp1srLqZGXN3Olk3cma+TtdQvR3rJiHbj9KmL9ZM3+1sbaytiI2XCsOx5rL
sbLhMDOo0Ps2Nsyf5IFxS6erkpfSW/2FdBe5jp05NOwQCJngg2nr0dmKe2+AD54tt0/fHhnnrxAA
AIAWQsABAADwMOrcxSGYhhrBnv2DevXq7dJcsVvVOppoVNUlGvLS5noosBFNGXTaaq22bp5Z+idz
X6ep0dTdubOwqsqC/Wuqq2/RY0zMiqsPOzgcfeTB/GnF4Vpz9NlHXQ5CC/B41ra2Nlze3/A7sJZJ
Pa7TW/2FVlweDTuEnj5Crz70r716uSDgAACAVkDAAQAA8LBw7uoYPMh7QFCvAcG93SRdmyxzq6Za
c/MGc+FdH2pob940ew28PdVU11ZUaCsqdMVXlXVNMLQai8cWfy99LmPqZDT2Dja2thw7O2vmT1tr
W3sODT5s9X/lctuvMUitVkMjDw5fUBdw9PZ2IQAAAC2HgAMAAKAjo1fpg4I9Qx71HTK0T7OhRrWu
svSa+q+SymuySnkpYedcrZWVOrVKp1IxcYY+1KhWq7RVmr8/yGD6mzB9T253MKH3rfR/rb3FdFdh
+rPcqtX3YWE6s9yquVVd036JkpoepYrqJh+ytiK2dhw7exsez4aZN5YJPu7csbXmcM3/G1JbfnsG
2d73DUEKAABgCgQcAAAAHRDNMmiiEfJon8Cg3jxb7v0Fbum0daGG+pqMGSWBPSOD3m2UUcFkGdX6
P3XqCm2NBWIZHs+ax7Xm2VpzedZcLq3qW1tbW1lb3xkXg0krrKzpnzZ3RtCoCzL0iQZ9tI0pgE5H
Yw/9EB61RH+HGePjFrOMVOtqtbqauj91utpqLfMnLa/V/1mtZf5s4wGhT9dHRbomH7WxseILuA4O
NnwHrj2fw+dz7B14Dg4c0gZaxU36OkknKy8fVwIAANByCDgAAAA6CJ4tJ3iQFw01QkN9m5z9pFZL
Q42/aKJR+ddfVWUPfKhx61ZlFc0v6oIMplGGWh9nmKtRhq2dTV14wePacG31QQZNMXhMiqG/Q//8
m38mGR4xtLpan3cwqQeh/71VW9cShIlCbrcNuUW0VTqd7lZdFELL1/1JEyKtPgrR/7WmhhkHhNzq
RDrdYjojddJ3SaobZ7bugU51/9UvpKeMvkAnGqDcKKu8UUb/Wrfg9sC0fAHHwYEGH//P3p0AxlHW
/QOfvWbve5Ps5tjcSds0Lb1ooRQoN4jIXwVvUTwAEVABBVEQFMUDfcEDUEFFUF/xRUTOQinQm95N
c9/X7ibZ+97ZY/7P7KZpsrmPbrPt92MMk9nZnZ1tNjPPd5/n93DfUwmIXEGTGIiaAfKko36fSKmW
ySV6g9Jh91EAAACzgYADAAAguxWX5m44d8mGc6tXri6jJ+gywEaczoC1j3yFhgYXeajh80ZcrrDH
HXY6Q25XJD6/wRoKBWlmi2Skva3gKkqIR8ILmn8yRljMAckXuP4XMZbrcJEMIKInvse5MqjDwUQ8
uYaNHg8pqAWUzCZS/0+lFCOT6PDS/n88+OCN2WrUMsv6vYzfx7BsKvXgQhMq2d1DJOaR8Ego4Cdi
8QKzqqp64tFSEbeLBBxkobTMiIADAABmCwEHACxePB7PpJNTmSISCHLV0kSmWn9ikYAW8tWZGmxP
9kX2JMvUJ9KkGcPnkZ1mqEihgM8TCfj5mfptIW08YQZ3l9rj+N2VVBjPOX/ZhvNrTAUTdtYIB6yW
gLU/0N8Tj0SoxYm0h/1Rl4tkGWGXM+x2R+bWdCfhBYkwUmMlkn0HkrmGTERNPt9tBjCRWCjEfYXJ
VzgaCnLLESY+0pOChBdU1mLZ4fyCPR5vjCwcL0pLfkr9QeW6e0RjvGAgnpqB2OV2tDQ4r/5/1eMf
NuJxK4q4hbNqiyxtlvEb8Hm8TL71yN8Wk06WsVSQFglyyGkoU+chchoiX0opPat7xeKJQU+IAgBY
lBBwAMDiRa6c3YEIm6lLS5FG5g0y0XiGmhw6pSRE2j9MjMoItVwcT7D+EENlhFwiIokD+eejMoJc
oyuktMsfpjKCpBvk6DK2O4pLphQju6uozr/gohWbLlpeUGgYtyEbdjoClj7yFbYPLc7ZT/z+iJtk
Ga6IM9lTY1aNfBKbyWTckIfUCIjU8AcSbQiFmZvvI00wEA2FoskUIxoKk+/xUHD4x3h2xRfH/9Ky
x7tdnEgueMd/lYZ7biQ7dPBG/ZC8e6qbx/DDpJIPNtU5hDc+aWIm+Xdn3K7UQm6+fvxbjOxUSgsy
+daT0HLydyxjiQNJN3whhpyHqIzQKiSRaCwYmd1pKHvK9QDAmQgBBwAsYixFIoCMXUqRJCUcjTOx
DDVKSNwQicZDTIYuZGXiBNljxnaX6ruRsd2RZpUsg0cnFHDNncwdXZK5zLj5kpUXXbJiguIaiURw
wOrr6/b3dsXDmWv7zVDAz7hcYa6PBkk0XGFmNomGRCxQayVqtVitEWs0EoWC5vEz3SmDYeIkrSDJ
RTAZZERCsVA4muyaEY2ET2WGweeTLz6PTwl4XMVTDreGJ+DxUwvcf7kvrtcDWeZ+a8mfgQQvHk/E
41zt0nhyaEw0lkiQv3vHM4iR4SjjBqqcwCb/l7yNx2O5bGM4CjleoYPHsnPrPhM5PpFKUWnu+LdY
KmnJ5FuP5U5D3OQ2VEaQJCXMxCOZCjhUiQQ55WX4TxkAwEmFgAMAAGDxWrK0cPMlKy674qwcozbt
JtI8DVj7/b3d/r7eRHRxDULxeSNDQwH7YGjIHph5CkBaxAolTYIMlZpWayQ6rYTOeJlPlysU8Ef9
Psbni5AFryeSmUlbBXxKRAu4LxH54tPkO82jaYFQJOC+C/k0dxNfRPPJBlNUPw1xWUwsGEz2KEmm
MKEQCWgYsjxVQZOpw4hUPzrecPcMLkk50XNjuABpqt8Hjzc+HpngwUhItWJl7oS3jkykUl5hpAAA
AGYJAQcAAMCiY8hRXfXhdVdds6awKL0WYyIaDVh6fD3dAWsfG8vQEKeZ8PtIqBHkQo2hQDg8o8+E
SbtdpRZrNMkOGmoJ+c6f2XQbCyLgJykGQ562n1vgQg2SAlALjRbxxRKhhHxJBVKJSCRO5Rd8IS2g
U1kGN5PLLK7HEvEEec6p6h7JOCM5KCacqvQRm2dXA643xugBKSPdNKjhheNbTXDj5JkGdz+lkjbk
ygoLFDqDjJtHd/JnwHi9JN+SySWGXJV90EsBAADMGAIOAACAxYKmhRdeXHvl1WvXnF2R1giMR8KB
vh5fH8k1+qnEYqnuQDICEmoMDQbsQ6GZpANSqVDNxRkSjUaiVtMKBZ2xOqAOe9CfSjSS03x4fQtW
j0YiTeYXEkHyu1AsFUrFAolURGILuVxEzUOcyzIYvz8a8EV8frLABHzRhZold1iydwY/2SvjRMHQ
MaNTRrYb7sLBo0b31JgUiap0ehkJNXJzZFq9ZKpQYyzG4yIBB8VNpJKHgAMAAGYFAQcAAMCpt3xF
8VUfXnfxZSvkCuno9Ww85u/v9Xa0Bax9i6S4XzAQJYkG11ljKBgMThtqsCqVxJAjMRhkObkysWRe
Df6Zi0bjLlfY6w57PBGvm/F4w3MOhYQCHokwxFx+IUp2xBBKxAIuxUiGGtxokYXIaBKJBAkvSIpB
MiNugAwJNfxMKBSdLkaYBeMOjr0AABAASURBVKGQR565iOZqdCQSbCyaSI5bGe6LkRp9Mnr7MfOk
8HjH64VOhc/n6fUSQ648h4QaOolgTv1xuIlUkgul5cZ9e1opAACAGUPAAQAAcMro9IoPXXP2lR9e
ay5OG4rChgYHvF1t3u5ONhqlTrVQMGofDA4OcT01AoFpng9pBGvUEn0q1MiTi0QnfYoT0hT3eSMk
y+C+3Nz38JwGm/D5lEIhVipFCgWtUHEdTFRq8YI/f5JlBAMxvz+S6p3hTyYaweCEWcas0w0RzZeR
CEYqSn4Xkh8TcZZh4iTL8Hq4fitsYMpXJq3cBjW62sbEeKlQIxlg6fRSwbwHGcWCgdRCXp6GAgAA
mA0EHAAAAJkmooUXbF5+1YfXrl1fmdZ1P+rzeDvbPR2tI828U8jpDFktfvLl9UxTxJS0cnVaEmpI
cwxSnUF2skMNJhJ3u8Pe4UQj7PUys5/Ik5XJRMpUkKHksgzyXS4TLeyQGTbBkuQiGWFE/QEuyAiQ
r0B0ouc60/2SJyiWCKXJLiRSmUiaDDLIsXA1PqSiSJh7ZTzJrisDg4FgYGZBz+g5YodHqUz1fPgk
w9JJSaKRkyPTk1BDuJCVU+LR4dFDcrmEAgAAmA0EHAAAAJmTm6f5+Cc2Xn3tOpVaPnp9IhLx9XR6
OlvD9iHqlEokEkODQavFZ7UEpi6rQT6q1+q5Jq4hR6LXy052fVCHPehyhh2OkMsZmsHQmHQ6vVSh
4LpmqNVimVyk1ix045nlsoxAgKtXOly+1E+yjBibmM/AIi6FGc5fFKkFsVwhGqnrSf6xfF6GxBmW
fq/bzXg9YYaZ6VCc4dldeVy/lURi1Byxk0iGGhLunztXTkINofBk/XMnmOE0TalEwAEAALODgAMA
ACATVq8t/9gnNp53wTKBYFTvhkTcb+nzdrX7+3pObenQaDRus3KdNQZsgWh00mdCmrV6g9RgkOlz
JDqddOaVI+cgEIi6HEGHM+xyhNzuyKz6aNAibn4WNVfKVKzipmhZ+PlZSLjg9TBcdwlX2OWOeN3h
+U0oy0qkImUygpEraSX3nVtO7+ATjTvsIZJouFPlRTyz67pCQo3kvC1C8uQj4eGnO8XvHck7joca
MoOBhBonfbQREWeO9+BQIOAAAIDZQcABAABwEpHG5OUfWv3xT2wsr8wfvT4WDLhbmzxtzfFImDp1
wuGYpc9n7fcNDQWnaCkr5CJjvsKUrzDkyHgnbd6TeCzhcoUdDq6nhtMRmuFcs1RyOIVcIdKoJcks
Q6JS0zI5TS20WCzBDf1wR1yuULLeBzPn3hlisUCu4FIMblyMQqRM9tGYcKBHMMCkhuG4Xdx4nECA
mW1hDplcSHbE4/MYJu7zMiS9isWmqqLClVDRiHNy5Dm5mRhtNF7ieMChUEopAACA2UDAAQAAcFIY
clTXffK8D/+/s9NGo4QGrK7WRn9v9ymcFYUb1JAsruF2hSZrMJOGrk4nNebL8/OVSpWYOjn8Psbp
DDkdQacz7HFFZviKZKCDBpWs9OHxhFwkWXBF3O6wzxeZQ9VP8lRTfTGGy3yQXENJT5EaJOIJpyvk
tHODcZzOYCSc1r9imidAggyVktZoJUqlMJHghYJREl0NDASpabBajdSQKyW5hj5HmvlQY7TE8aq6
CgxRAQCAWULAAQAAsMBWrS37+PUbz7uwZvRoFDYW9Xa1u5rrySfy1KnAJli7fbi4xqiZUNIbzEIh
P88oM5kURpOSFi98Q5ebwNURdjhDLkeIfI/OrGYEn0epNBK9XqLVSXV6iUJxUgIXEgd43CTL4EbE
uF3hcZU+pgkXyEunODHGRJTKMmjx9Nda4VCM/NOQlMfhCJNdz6pjiEjEJymPWivRaMQqpTieSNiH
QoODgd5uz7QPI5MJc/Pk5CvPKD+1ocZo8chwDQ4FhqgAAMAsIeAAAABYMJsurLnhSxcvWVY0emXU
53G3NHo6WhOnYsLXeCwxMOC39PutVv8UaQJp65rySaihyMmVLXhljUQi4bCHBgcCpOHtcoZn2A9C
KhWSLEOnk2rJd6104ftosKw/wHBDP1xht4dLNCKRmQ6KGXmGGq1YrZZw3zUS+YzHxbAs63JxtUW4
bhqO2dVMJTtVa8QajSS1axKjhILMwEDQZvXXHRmctsioUMjTG2Qk0cjLk5+8jjnzw7KxGE8oTOv6
BAAAMC0EHAAAAPPF4/EuunTF52+8aEyhDTYRsPS5WpqC1j4q81h2cCjY3eWx9Pnikxa/ZLU6qcnE
FddY+FlFkgNhBgeCJNSwDwVHPYdJ0w2SYGi0Up1BotVKc3JkYskCX6WQWMGbrGfhcg9XtYjFZlHY
lcejFAqaJAsj+cJMemeMYCIxLs6wc6EGSTfiM6tISl4sEkOotVxtEY2WJolGaqexWJy8tm2tzoGB
gN83bXDGkiec7Kkh0+llgpM83838xZmIUCgkQRs5WPK6UQAAADODgAMAAGDu+Hze5R9a87kvXmQu
zjmxNhH3dLY7649E/T4q4wKBaE+3p7vLHQxM3DIUCHikrZvMNeRiiYhaUOFQbMDmJ6HG0EAwPIMO
EQq5iOugoZeSqEWrlZyMCqZ+H0MSlo4Ot9s1u3qufD6lUnNDP7gBIGou1BDMam5UlvV4IyTRcHKz
2wZnEEMMo2mBTi8x6Lkan1qdZCSPYBNcv4+BdvfggN/lCE87AkUiFuQke2rkGeVicTZd8o30dVIq
pY7IKXgTAQBAlkLAAQAAMBcCoeDDH1n3mRs2mwp0IyvZWMzd3uxqrIsFpy3ruMDisUR/v6+r02Mf
CkzYS0IiFXKhhkmRmydb2OEesVh8aJCr+zA4EPB5mWm3l8mEObmynFyu7b3g3TRSPJ6wYyhEcg27
PTjz2Vhomp8ab6JRS9RasVIlnm3gEo3GnckpYJx2rmzqFBPujsWq1GK9XqZPZj0K5ZiRI6EgY7Nx
ry3JjJjpHpAkbgaDJDdPQUKNk9ErJzMS0eEyHHKFxGFHwAEAADOFgAMAAGB2aFp4xbVnX3Hthpw8
zcjKBBNxtTS6mo6NTHKZMXZ7oLvT09/nPz7gYkybXCjgFRSqzCWqnBwZtXD9I1iWJc34ocHAwEBg
Jr0JxBJ+bi5X4IM8Dbli4edwZROs2x122ENDyVBjhrVLSdRCkgWtVspV6OSKaMylP4vfF3Fy1TS4
bhpez0xnWhGJ+DqdRGeQkUSDLKTV+CQvL0lnbDZuppuZdP1QqmhuBEqenLy8s+tmsijFR2aKRZ1R
AACYDQQcAAAAMyWR0h//xMZPfnaTRqscWRkPBZ3Nx9ytzWxma4iGQtGeLm93t3uSBjCbkysvLlEX
FCgXsMUbjyVstoDF4huw+qetZykS8Qw5chJq5ObKVOqFb6kmEgmnM+QYCpNEg0Qb0xbU4IpoKGlN
soKGWsONPaHnOnAjGIimhuEMDQXG9hCZKt1QKEV6vSyZa0jVKvH4vImJxEmoYbP6B22BaTtriGh+
Xq481yg3GhUS6Wl1RTdqplgpBQAAMGMIOAAAAKYnEAo+dv05N3zpErXmxMwOUb/X2XjM297CJmZR
q3Ke4vGEtd/X3eUZGJh4KIpCITIXq0m0IZUtWH0NJhJLzsPiG7AFpj5WgYCnN0hJtpKbI9NoJTz+
AtfUIIdPsgzyZR8KDA2FZnIXhVyUkycvKVWr1OL51NeMhGNcqDHIlU2drL5JGvJqaLUSfbKahl4v
mSxP8XrCNovfavM7HWF2yr4w5NXUJUegGPPkJ+PlXSRGukEp5OjBAQAAs4CAAwAAYBqXXH7WV792
RX6hfmRNLBhwHDvsaW+h2BnNhbEgXI5QV5env9d7/LP9MY1bkYhfWKg0l6j1Bhm1QAKBqKXPS6IN
hyM4Rd8E0srW6KS5XFkNbsDFgk/SEY3GHfagfShktwfdzumHwyRLWkgMBqkhR5aTI51PIVWy66EB
LtQgX17fjAYfyWRC8iJwoYZeqpm8bGoikRgcDA4kc41p4xK5XJRnlOXlKQy5srTBLKen4y+akMaV
KgAAzAJOGwAAAJM6a03ZHd+6pnJJwciaBBN21Ne5m+sz1msjEo5xs6J0eiZsYJOWYG6e3FysKihQ
LlTpUKczZLP4LH3+UXucoJVO0/w8o9yUryTfF7zVzUTidjvXR4NEGx53ZNociTw/jVZMEg2S7+TM
LwWIxRJkp4PJUMPtCk1bU4PH52k1Yh1XH1RmMMimHi0SCUet1kBqEEpsypliSWxEjsWUz03iezKq
lixmPOHwP18knOmKNgAAkNUQcAAAAEyguDT3tm99eMO5S0bWsFHG2dzgaqxLZKrWhscdbml29Pf6
JuyzoFTRJNcoKdEsyEQkiUSCpAnWfq/VEgiFpupQoFCIjNwUswrSmF/YIRKpMSB2EmoMBb2+6at1
8kmyoBPnJEMN8iWcR6kRrpyHIzw0FBwc8DudEfbEKz7Zc2C1WklOrjwnT24wTN9pxeUimRFXXMPF
TVU71XHRtCDPxE3im5cnE52p/Rf4guFON+FQRuvaAABAtkPAAQAAMIYhR3XTrVde/qHVfP5wq5VN
xD2tzY5jh+ORMJUBLGu1+ttanBPWmKBpfmGRqrhYrdUvRP1FliWt+t4er6XfN2XRUFanl5ny5fn5
SqVKTC0cEiU4nEGbJUDa/2O7qEycAggFPG70Bzf2RKbVSeYzHIbs2uUOD5FIZTBot4fi8emHviiV
NFczNY+b43baTiLxWGJggOusQb5GFSKd+LhUarHJKDfmK3Q66elaWWPm+Md7cIQjCDgAAGAWEHAA
AAAMkykkN3zxous+dR4tPl61gU14O9vtRw/EgkHq5EvEE11d7rYWl98/QbtOrRaXV2qLzKoFKXLh
coX6erx9vb4p+muQNCE3T54aJTHnCUcmFGViA7YAyXFstsC0U7qSTEenl5JEw2CQaXSTVrWYIa83
PDTAjUCxDwWi0elDDalUSF6E5Fww8plMVhIKRa1cQVY/iU6mHsZEAjQSlBiNivxChVS6YBVhTwM8
wfDrHAlhiAoAAMwCAg4AAADOhz6y7pbbrtJoFSNr/D2dQ0cORH1e6uSLhKNtbe7OdjfDxNNuIs15
ki+UV2hJY5iat4Cf6en29PZ6J5lclkOa9CZuEIrckCtf2IqhPh/DTRdi9TuGglNHCxKJQG/gEg1D
jpQkO9T8Qo3ULDBDQ8GhgUA4Ep92exHNz82VkcMnoYZSOX39CzbBJguX+K22gNcTmXpjcmjcGB+T
IidPLhQucEHW0wNfOHyBGo4g4AAAgFlAwAEAAGe6krLc7z7wiWXLzSNrIi7HwAe7wo4h6uTzesOt
TS6SOCTGVdoQiXglpRoSbcjk860xGQnHenu8vT0el2vS5jdpeBcUqgqLlAs4DwuVLG9htw9XoJiw
Z8oIkmHoc6TGPHlevkKtnvf8oCzrcoVtNm6QiMs5fa1QoZCXKlBKvrQayUwiFW4mlIGgpd9ntfgj
0+QmrEYr5SprmOQ63UKMLTqt8Y62Xmn8AAAQAElEQVQHHBEMUQEAgNlAwAEAAGcuqYz+yi1XfOwT
5woEw2P+45Gw/cgBT1szdfLZbP72ZufA4ASDXxRKUUWFrrhELZjfJ/zRaLy/z0eijaHBwGQtfBHN
LyxQFphVuTmyeXaUGI2JxEi4QFr+gwOBaHSqoRpiCT8vT2FcoLKaTCQ+MMCNfBmwBkZ1h5n4uPg8
SquTpkag6PSSkaorU4vFEgO2gKXfa7NOc2gkNMnJ5cb4kKOTSHDRNVP840NUwqEYBQAAMGM41wIA
wBnq0itW3fqNqw05quGf2YS7tdl+dH+CObkfGsfjCZI4tLW4vN7xnSnYPCM3GoW0h6l5SMQTFou/
r5drgR/vGJLewhcK+fkFiqIiZa5RwVu4XMPjCZOdklzD6QhO2WmC1eokRhM3xaxOK5lvsMKyTld4
0MblGi5neLo5ZVm1WpKbJ8vNlelzZELhTCeUjTIxmyXQb/GRdGPqiqQymTA5CGXhx/icIQTi4UK2
EQxRAQCA2UDAAQAAZxxzseHb91131pqykTWhoYGBD3YyHjd1MjGReEe7s73dFQmnf+wvFPDMJerK
Kp1cMffRKGyCHRgM9HFTovhjsYl7FggEPNL2LjKTZEGxUG1vEtkMDQUHrH6SawSDIx+5T5BZ0CJ+
bp7caCJfC1C1NBqNk50ODATJfsfXLknbL00LcoZrhcpmtWsmEuvv85HAaGggkJgq1mD1ehk5LnJ0
as28x9ecwQRiCU/IlVyNx+LBQIQCAACYMQQcAABwBqFp4Y1fveyTn90kFA2fAWPBwNDBD3w9ndTJ
5PdFWltcPV3u+LjYQSYXlpfrSkpV8xmdEQpFO9vdXZ3uUdORjsHj8/LyZEVmlSlfuVCFLSPhqDXZ
WWNoMBCLTdX0V6lpruVvVOgN0vn3FnG7QsnKGgGXMzRlZw1Wqx3uJEIWZjv3aijIpHIN+9BUXVFE
yciGG4RilC/sRDNnLKFsuJhuf7+TAgAAmA2ciQEA4ExRu7Lk/h9+ylSgS/3IxuOupjpH/VE2dhLH
+ZNoo6He3tfrHd9IzsmRlldoSeIw27b3CDbB2mx+Em2Q7xM2wsmq3FxZgVlVUKCYf3mLFCYS6+3z
9fd6p275CwW8nDw5afYb8xdgDlRuWtmB4IA1MDDgnyzESRHRfJKkkFBjbomD38flGv39PrcrfHzd
BMcolvDzTUpToZK8vDOs3AEzJFIMj88asLooAACA2UDAAQAApz/S0L31G1d/9LpzR7oPhO2D1p3v
RQM+6qQJBqKN9faeHk+yl8GJRjJpDheZVZXVOpVq7gMZwqFYZ4erq9MTGq7CmN4IVyhFxSXqkhKN
eIFqW0ajcWu/r7fXN2gLHO82MUHLn+w3z8jV1CTxzfxb/qFg1GrxW/q9Q4OhKQtrcHOUkESDq+ih
k84hMHK7Qv39ZEc+n3eqog8ymdBUoCwoUBoM0gUsyAqjjfTgsFoQcAAAwOwg4AAAgNNceseNKDN0
5IC7pZE6aUKhaHOjvbPTy46t2UDa+6Xl2iVL9HMPHVh2wObv6PDYrP4JR2cIBLyCQmVJqcaQszBT
vSbiCas10NfjsVr9iUkmDCHHlZMjy+PKairmU0NkBNeNot9Hcg2XMzxFJxGaTlb0MM61ogfL2h1B
a7+f7CsYmKoXj0IhIqGGqVCJGV4zQCQb7sFhQw8OAACYJQQcAABw2hrfcSNos9r2vBcLBqmTg4nE
mhodHe2utCyAz+eVlqqrlurnPFgjEo51dnBVNkZV8RxDqxUXl2qKzCqRaKbTgkwhkUgMDQR6e31T
1CslB5WbJyssUuUXKGY+F8kUXI6QpZ8re+HzjXSjGJ9usFqNNNfE5Rpz66zBsuzQQJCEGlaLb+rR
Lmq1uKBQkV+gVKlRNDRzRPLhHhw2GwIOAACYHQQcAABwekrruJFgIoOHPvC2t1InB8PE21ocbS2u
2NgJRHlctKGqXmqYY7TBsgMDgc52t9Xin3CMBk3zi8zq0nL1fAa8jN6d3R7q6/H29fkmm5eERAo5
efLCQmX+QtT14OKGwSDJGkiScny4zQTIy5ibKzPlKwoKFGLJXF7JRDxhswVIgGKz+hkmMcUz0utl
5NAKClUy+XxLh8AcCOXHe3BYUGQUAABmBwEHACxe5FP3HLWUpTJEKODrFJI4m6EdSkQCvlwsk2So
BSWhBaQlKRJmqBoiLeQL+Nw/H5URQgGP7HFkd7RYeMNXL7vy2vUjHTcC/T22vTvi4TB1EsRiidYW
J0k3otFx0UaJunrZHHttMJFYV4e7s9MTCEQnup0lDf7iUk1+gXJBZnt1OUN9vd6+Xt9kKQN5LQ05
ssIiZUGBihbPt78GedEGbX6LxT913CAS8YxGpamAm3t1zp1E/P5Ib7e3pdkZj0/17s7JIbmGsqBQ
KZHi6uhUGunBwQTCaX9DeFy+lrk/LFSym5JBJcnYaUgkFGgV4ngiU6chmpz3+JJZxpTxeMLpx/S9
ALBI4RQOAIsXucSLROMZu7KUS4RMLB5LZC7giMbjkWiCyggSpyRYlryeVEbwk8lCxnbHsnxygKnd
Lastvvt71+Xla1M3xcOhwf17TtIssIl4or3N1dzkTOvswOdR5hL1kqWGuXUB8HrDLU3O3l4fO9Fv
o1QqLC5Rk2hDvhD9C3w+prfb09fn9fuik2zCcrlGoYpEG/OfBpWJxG1WX3+/f3AgMEXcQI7RlK/I
z1cacudeqTQYiPaSyKbH6/FM2hgjj51nlJNcw2RSzj+1gfnji0QCCVc+JhJmLOOmiSV/V9gM/mGh
kj2MyHkhU6cFSiYWRmOJaDxD5wWxSEAObravZyJjLwcAwOwh4ACARYxlvUEmY1dSGjntD0eZWIau
LMmFbDAcC0RO4gSlo5H2P7lIJ68nlRE87qNIfsZ2JxULyCeR5J/vq1+78jNfuHCk44avu2Pgg92J
6MJ/2JhIJLo6PE2N9rQiDmTH5hLV0mU5c4s2Bmz+tmbnwODEJUIMBml5pS4/XzHnaWVHBANMsvHv
m6Lxr9NJCotIrqGaf48G8r6yWPx9Y2ZgmYBKLU7mGgrtPGp5hoLRZFcUr8s16aEJBbw8EzfaxZi/
MNVDYKFIDLmphYb63vF/QMjvvV4pydgfFmp4d9FEpnr2qaQi8ncsYwmOlBaEmJgvFKUAAE4XCDgA
AOB0oNEpHvjlF2tqi1M/JpiIbc92f18PtdDIJ7rdXZ6mBntasU8SqpiL1UuW6ucwjQiJS3q7va2t
Tq9ngpbbgkwrm8JEYiTX6O3xOR3ByWYn0WokBUXKIrNSKpvvfCixWNzST3IN78BAkJ3kU1/yuukN
0vx8rqKHTD73PUbC3KH19/ockx8aTfNNyR3l5cn5ggwN14JZkeoNqYXmxj4KAABglhBwAABA1ltz
duX3Hvq0QjX8sX/YPmjZsS0WDFALi2VJE7qxwZ42moM00QvNqqVL9QqlmJqlaDTe0eZub3NOOJ2H
VCosLdeUlWnmOTaE7KW/z0eChqHB4PGPotMjAJVaXFioLCpWyeXzzTUS8YTF4u/v89os/sn62gsE
vNw8Ocka5jk2hIts+nwWcmhDI7lG+qEpFKLCIpXBIMs1yilY3CT6nNRCc2M/BQAAMEsIOAAAIIsJ
hIJbb7/q+s+cP/wzm3DUH3XUHaIWuku5pc/b0ODwpg/oYIuK1Etr5hJtBALRtmZHd5cnNlEpCr1e
Wl6hyS9UzrkCBZWsBWi1+Ht7vAO2wGTD5hVKETmEIrNKoZx3rpFI2KyB/l5u+tXYJPU1BHzKmM9N
UGLKV8ynNupMIhu5XEQim4IilUaLSV6zxsgQlebGXgoAAGCWEHAAAEC2MuZrH/nFFyqq81M/xkNB
y453QkOD1ILyesIH9ttczvQZWAwG6Vmr81TqWTeenc5Qa7PD0u8fH8Lw+LzCImVVlU6tmVeb3OsN
d7S5e7q9sUlqyqQa/4Vm1Tx3RCXH7JAAhcQNln5v2jwyI0hKYzSRXENpylcKhfPKNaz9vt5e39BA
YLJChzKZsLBQVVCknE8hDzglhDK5QMz9QkbCTE+3nQIAAJglBBwAAJCVNl1Y8/2HPimTD7fP/b3d
tj07FraeKGlOHzs61NXpTksiZHLh8trcwiIVNSssa7H4WppdTkdo/I0SsaC0QltePq/RKPF4ggQN
ne1ux0S7oJIDQ0jKUFqq0efIqPlhE6zdHujr8fX1+6KTzPPK5/PyjHKyx/yCedXyJDGN1eLr6/VN
0RVFKhWSHZF/FJ0euUa2khiGx6c01KP7BgAAzAUCDgAAyDIiWnjHnddc+/FzUj+ysejgwQ88bc3U
AmLZjg5X/TF7WtNdKOBVLdVXVelmVaKSZAG9vd6mRvuEU7FqdeKKcl2BeV6jUQKBaEe7q7vTkzZh
7Ym9aCTFZaois1okmu+kIY6hYF8fV84zHJl4X8lcQ1ZYoDIWKOazu0QiMWgLkpfO0u+bbE5ZiURQ
wPXXUBgMqK+R9SRaVBgFAIB5QcABAADZxJCj+tn/3Fi1pCD1I+N29W/fGvV5qYXjcoYO7rd60ic0
Yc3F6toVuWLJLE6dJNro6/E2kmjDP0G0kZcnq1qiz8mde8ucZVmbxU+ijYGBwIRTh4hEPBJqlJZp
5j8UJeBnuro8vd2etOljRvBIrpErKyxSmvIVJISi5sFhD/b2ePp6/ZPlNWIJv6BASaKNnBwZxZvv
pLmwSMiMxtTC4YMdFAAAwOwh4AAAgKyxZFnRzx/7olanTP3o6+6w7X6fTSSoBRIJx44eHSRt+LSw
QKuTnLUqb1Y1HbheGz2epkbHRNEGm5+vXLJMr9HOfTBFOBTr7HB1dXpCoVTckN7INxikpaWagiLl
POdDjUbjJKPp7vY6Jxn2wudROXncOJSCgvnmGn5fhOyI7C4QiE64gVDIzy9QFJlVublykqdQcBoR
iCWpKVTi8fi+va0UAADA7CHgAACA7HDZlavuvf86ES3ifkgkhg7vczXVUwskkUi0t7oaGxzJqpwn
Ws4SqbB2eU5RiXrmD8WybE+3p7nB4R/XSiePW1Ssql6iV6pmPevKiEFbgEQbXI3SiW6ViAXmEq7L
hlwxr1lRSEAzOOAncYOl3zdZgqTVism+iorU85nnlUrmSr093t5ur8sdnnADrm9InsxsVpkKlIL5
5TWwaMnzC1NvvcMHOiLhKAUAADB7CDgAAGCx4/F4t9z+oU9//oLUj/FI2LJ9a2hwgFogQ4OBQwds
aV0tSDu6olpPwoiZz/pBoo3uLk9zo2N8BwQ+nyopVVdVG2RyETUnTCRGHryzwz3haBcej8ozyktK
1CQC4M1vyIbPx3R3uHt6POHwxMNDpFIhyRqKS9VzmBx3tGg0TtKT3m7P0FBokll9Wb1BWmRWFxaq
5pmhwOKXDDg4e3YtaD0dAAA4kyDgAACARU2mkDz808+t21CV+jHicvS/91YsGKQWQijIHDk0aLH4
09YXFCpXrMyRymbaCSKRSPR0eZua7MFALeYPWgAAEABJREFUen0Kko+UlWkqqnUSyRzPuQ57kOQa
fb3eCXtSyOTCkhJNSalGIp3XOZ2JxHt7POQoJutGIRTw8guVxSWqnBz5fMpekNfKZg309nhtFl98
kr4hKpW4qFhVVKSUyefVDwWyBo8nNw0X1tmzs4kCAACYEwQcAACweBUU6h/9zZcKi4Ynj1zAohuJ
eKK5ydHS5EhrY6vV9MrVeTOfkoM011O9NsaX3hTR/IoKbUWVbm4zicRi8Z5uT2e7e1y5Uw6fz8sv
UJBcIzdXNt+4weLv6fFarQF24hlY2bxcublYTdINgXAew0NY1mEPcUNR+ryTTSsrlQoLzSqzWTX/
kqiQXaS5eXya6xBkH/R0dixY5ywAADjTIOAAAIBF6qw1ZT/95RfkimQlzkRi8NAH7uYGaiFY+rxH
jw6m9bYQiwU1tTklJeoZ5gUkGujq9JCIZHy0IZEIKqt0ZeXauSUCHne4o91NsoBkQZB0KpW4pFRl
LtHQ9LxGbbhcoZ4uL9nLZDOVJLtRKIuL59s3xOdjerq4w5ls+hVaxCfpSZEZU6KcuRT5RamFndsb
KQAAgLlCwAEAAIvR5ktWPPCjTwlF3HmKjccs728NWPupeQuFogc/sA4Mpo1wYUtKNbUrc2fe1aKv
19tQNzS+jChpq1dV68ordXOINliWJQ/b1up0OSPjb+XxeYWFisoqvUY7r94N0Wic5Bpdna4JO4ZQ
yTE1BYWK4lL1zLuxTIiJxHq6Pd1dXo8nMuEGJMnINcqLS9T5+Qo+Soee2VQl5amFd94+QgEAAMwV
Ag4AAFh0rv34OXfd+9HUcoIJ977zZsTpoOats8NVd2QorVuEQiFau86kM8hm+CBOR+jwoQG3K71Q
hUDAq6jQVi3RzWGq1CgT6+r0tLe5JuzjIJEISss05RVaWjyvs7Z9KNjV6e7v9U5S+YI1GGQkbigo
UgnnMRSFxDQ2a6Cny22ZdMwLpVLTxcWa4hLVPI8ITg8yo0kg5d6A9kHPgQ/aKAAAgLnChQUAACwu
N3/9qs9+cXNqOer39r3zZtTvo+YnEIju/6DfYR+TSvD4vOpqXfVS/QxnHvX7IyQfsY6rSMrnUcWl
mmU1BvHsy4iGgkxri7Orc+LRKDqdpKxCW1ik5PPnnjgkp1/xkmjD55u4ywY3K0qJuqREPc+ZZX3e
SHenZ4rpV8RiQZFZWVyiQYkNGE1VWplaeP3V/RQAAMA8IOAAAIDFgs/nfe/BT1x21ZrUj2Gnve+d
NxIMQ80Hy7a1uuqPDcXjY3oTkOxg7dn5CuWMmvSRcLSh3tHV4R7XIYEtKlLX1ObMYfJXpzPU2uyw
9PvHz5DKjUYpUlZW6uY1GoVlBweSXTYs/gl7UpDMJL+AxA3qvLx5zYoSjcZ7e7zdXR6Xc+LpV8g/
qylfbi7WGE1yHkpswFg8oVBpLk0tv/zvvRQAAMA8IOAAAIBFgaaFP/3VF0emgw1Yei3b32HjcWoe
/D7mg72WtOEkIhGvpja3rEwzk1Z9PJZobXG0NDlj8fSMwGiUL1+Zo1LNLoMgWYPF4m9rcTocofG3
LsholEg41tnp7u70BMaVCEnRasXmUo3ZrJrb9C7DWHZgMNjT6bH0TzbmhUuRzCWqIrN6XjuC05qq
pIwn4H49Go71WPtdFAAAwDwg4AAAgFNPrpA89sRXlywbnknB3do4uG8PaUNTc8WybHOTo6nBkRjb
eaGgUHHWKuNMxpKQJKK729NwbGj8gAvSbl+xMnfmZTtSYrFEV6e7vdU1Ye5AHrO8UltQOPfRKOQJ
D9gCJNqwWfwTvnDJESKkOamebSiThjz/7k53T7dnsllRZDKhuVhVXKKZ55gXOBOoy4bHp7zxygEK
AABgfhBwAADAKZaTp37sd181l+Qmf2Lthw84G45S8+Bxh/d9YPWOnbxDKhWuWm005itm8ggkIzh2
dNA7rmiFWk3XLM+d4YOMiEbjbS2u9lYnEx3f1YE1mhRLlhl0Oik1V6FQtLPd3d3lCYUmSBx4FJVn
kpeUqMnTnk8tDxLQ9Pd5uzs9dnsw+ajphAJefqHSXKLOxWyvMDMipVpiyCMLsWhsyxsHKQAAgPlB
wAEAAKeSudjw69/fojeouB8SccvO9/y9XdRcxeOJ5kZ7c6NzbBcGtrxSV7PcIBROP1DC7QofPjTg
HDd+RC4XLa0xmM2qWTXdI+Foa4uro909voYon0cVmlVLluoVSjE1VwMDAZKb2Kz+CRMHkumUlKpL
y7QS6XynXyG5Bkk3jo/TSdsXm5MrLy5WFRSqBELM9gqzoC4f7r6xc3uj3xemAAAA5gcBBwAAnDI1
teZHf/1lhZLrvJCIRvvfeys0aKPmyukM7d9r8fvHDABRqcVr15lmUq0zGGDqj9l7ezxpDXiJRFC9
zFBaqp5V94dQKNrS7OzqcMfHFe8QCnjFZZqqKp1UNuvSpCnxWKK7i5tW9vjEKOmJQ26urLRcl1+g
mE9RT3II3KwoXR7/JLU8FAqRuURdXKye84HAmY2nLh+uufPGqxifAgAACwABBwAAnBobzq3+8aNf
oGnuTBQLBvq2vcl43NSckAb/sWND7a3O0U19AZ9ausxQuUQ/bSOficSbGu0d7e5kwY4TG4tEvKol
hooK7aw6JgQD0eYmBwkgEuPmLqFpQXmFpqJKN+eimwE/09bmIqFDdILRLtwTNpdoysu1M5wdZkJs
grXZ/J3tbvJ9wo4h5IUtKOJqeRgMcgpgrpQlpQIxlzwOWJ27tjdSAAAA84aAAwAAToHLrlz1vYc+
meoTwbhdve+8EQ+H5vZQHnd4z67+ZOXOE61xQ45szTqTfLrZW+PxRHubq6XRkVYdQyDglVdqq6r1
JJKgZszvizQ1Onq7veNrfMpkwsoqXUmpZo6DOFh2wOZva3MPTBI6aLTisjJtUbFKIJj7IJFIONbR
7urqHKnlkb4jtZouKdWaS1SYFQXmjWeoHZ4Q+k9/3BqfbCYeAACA2UDAAQAAmXbDly7+yteuSC2H
Bqx977/NRqPUnLQ2O44ds7Oj+kqQbKJ2ZU5ZuW6ae7JsT4+34dhQ2lQgfB5FYoilNYaZzLQywusN
N9U7+vq840MBlVpcXaUrLFbNbbRINBrv7vKQ3MHvS71EYx6EBESFRaqycq1OP/capeSlsA0Eujrc
1v6Jp18RCniFZlVpqUY7n70AjKIqqxAplVSy+8br/91PAQAALAQEHAAAkFFfvvnyL3zlktSyt6vN
tmcHlZjLh7dMJLZvj2VgMDh6JUkTNpxTMO0ADZ8ncmC/1elML2poyJGuWm1UqmZR9dPtCjU2OKwW
XzJ64KU9WlWVfrZTrozw+5i2VmdPt3d8gVIqWfS0tFxTUqKmxXM/lZPXsLPTQ6KNwCRVNrRacUmZ
hmQo6LIBC4nHM9SuSi0++8w76L4BAAALBQEHAABkzseu33gi3ehss+1+n5qTAZt//z5LJDy6XcRW
VulqanOmLgWaiCcaG+ytzc60+hhiCb92RZ65WE3NmNMeJA81MJBKWEZHG/Ob+ZVlrVZ/R6trYDAw
0WgU1pSvKC3TGo3y+UzFOjTo72j3WCx+NjFBpw2RiF9kVpWWadSa6YuzAsyWurxSKOeCP/uQ91V0
3wAAgIWDgAMAADLkw//v7G9+59rUsq+7w7Z7OzV7iUSivm6otWVMPVGJWHD2OQWGHNnU9x0cDBza
bxvXW4Etr9AuqzGI6JmeE92u0LGjg4OD44uGsPn5ymW1BpVqLrlAlIl1dXo72l3Hn+GY/EIsFpSU
qEvLNTL53AuIMky8u9Pd2ek+PuAlnU4vLS1VFxZhwlc4afh8fc1ZqcW/PP12LBqnAAAAFggCDgAA
yISLLl357fs+nlr293Zbd71H4gBqlvz+yN5d/R4PM7rxn2eUr1ufP3U1UCYSO3J4oLfHl7ZeoxWv
WWuaeT8FnzdyrG7IavGPv8mUL19WkzO3Lg/kYdtaXb09nlhsgtdET0KHck1BoXI+BUQdQ8GODld/
n2/C8UAimm8uVpeVaWY1PAdgDjTlVSPdN/770gcUAADAwkHAAQAAJ92mC2seePhTqSqbQWu/Zcc7
FDvrdKO7y33k4EAsnlZPNLesXDv1Hbs63ceODjLMmJY9LeIvqzWUlWlnONAjGIjWHxvs7ZmgjChJ
WGqWGzTauQxIGRwMtDY7B2yB8TfxeVRBkbKqWj+fcSLRaLyny9PZ7vb6mIluZw058tIydX7BvNIT
gJni8/XLh7tvPPfnd9B9AwAAFhYCDgAAOLnWnl35o59+TiDgeliEBm39778923SDtNIP7rf1943p
fzGTeqJ+H3Ngv8VhTy8mai5WkWREPLPynJFwrKHe3t3pTlarGJNu5OZKl9XmzqXWBsv29flamp1u
V3j8jSIRr6RMW1GhlcpE1Fw5HSGSa/T1eePxCV5tsYRvLtaUlWnkirkPeAGYLU3lEoGUG0rmdvlf
+r89FAAAwIJCwAEAACdRTa35Z//zRYGQSzfC9sG+d7ew8dl9Zutyhvbu7h87mStbWa2rWT5VPdF4
PEHig+ZGR2JsEU2FQrRmnUlvmKZaRwrDxFsaHe1tzvGTPOj10uW1OfqcGT3OaIl4oqvL3dbs8k80
cYlMLiS5Bkk3hHMtgRGLJXq63Z3tHo8nMtHtbF6enDy+KV8+dTVWgAXHp8Ujk6f89U/b0H0DAAAW
HAIOAAA4WaqXFPzqt1+hxVw3hIjL2fvOG2wsNov7s2xTk6PxmH10RDGTeqL2oeDB/Va/f0yCIBTy
liw1VFRpZ9KwJzFBa7OjtcU1fopWEm0sXW7IzZVTsxSNxttaXR1trkhkgnadTiepqNIVFCh5/DnO
jRLwM20tzu5JppWVSIXFJerSUvV8apQCzEfu2vUk4yAL1n7n//1zJwUAALDQEHAAAMBJUWjOeeQ3
X5HJufoRjMfdu/W1WaUboVB0314riSpGrzTly9esm6qeKBOJ1x0d6O7ypI0lyc9XrFyVN5MRH/F4
orPd3dToYJj0GIJkEEtrDHlGBTVLoWC0hUQPHe7YBKNFuIlXKqt1M+xUMqEBq6+tzT1g8080rSyV
kyMtLdcWFCp585hWFmCeZMYCVUlFavlHP/hfdN8AAICTAQEHACxiPJ5GIZ59Mco5EvD5Khk9URP0
pKCFfIVUJBIKqIyQ0IJEpl5JorhY/+PHblQoueIUUb+39+1XEwwz87vbLP79H1iY6ImeCDOpJ9rT
7ak7MpjsH3GiJS+TCc9aYzTOIJVgWbar093U4AiF0oMYjVayrEZvNCmpWfJ6w81Nzr5u7/jXXijk
FRerK6r1cvkcC23EYvHuTk97u+v4nK+8tMcvKlJVVOkwMQqccjyBwLjhvNTyW68e6G7u18jn8mtJ
MjqS083tvnPD53ZHZ+yPp1DAV0lFUTpD1+c0dwLiCWY5Wi3Bst7gLP6eAwBkEgIOAFi8eMmLS4qX
uXY52Z2An6HdJS/UeRmbuYLbGcVmZneGXPWDj06sEAgAABAASURBVN6o0nCZQizg73379XgkMsP7
sgm2vn6opck5euW09UQDfubAfltadw8+n1dVrVuyVM+fwWFbLf66owPHk4ITFHLRstqcwiIVNUtD
g4GWSaZHkUgE5ZW6snKNSDTHeIsbjdLq6u7yTDgahSQmJAkqKVWJaJzlYVEwrFgtlHGjunye4DNP
vDb3P0TJXkgZnvCH/CXhZSxoJycGPk+Qqd2Rl5OEG7N+PRMUAMCihUsfAFi8yCfqTl84Y/GGXCJy
ByJMLEPXbiKhwBdkApHZ1KSYBz3FiydYcoDUSabRyn/4yxtJxkGW46Fg79bXYsHADO/LMPG9u/qH
xuYUpaXqFavyJpvENJFItLa4muqH0uqA5uTIVq3NUyim/6TX54kcOmiz20Np62lasHSZvrRcM7ti
nCzb3+9vaba7nBO81Go1XVmtLyxSzrnAp83m72h12SYejcLmGRXl5VqjSU5hNAosGmKdTrukJrX8
q5+/1Gv1UnNFfq3VMtrhO+l/x0aoZGKnL5LIVOIgpYWeABPJ1PgdoYAfjMR8oSgFAHC6QMABAAAL
RqmS/ub3t+QX6slyggn3vP1a1O+f4X193sjO7b2jZ0shn2SuWWs0F6snu4vTGTrwgdXnG9NZWiIR
rDgrbyZ9LiLhaP0xe1enOy0sIFlKRZWuaol+Vj0s4vFEd5enrcWZVtw0iYseKqt0uXmzLk2akhyN
4m1vd044GkUk4ptL1BUVWsz5CosOj2facAF5M5PFwwc6trx+iAIAADhpEHAAAMDCkMroXz91S0lZ
HsWlG5Het1+P+mb6Ua3V4t+3tz8WO/ExqVQq3HBugVYnnXD7aDR+7OhQZ4drdFOfx6PKKrTLagzT
BhMkjGhtcbY0OZNDPEaHBWxxibqmNlcimcX5MVWXtKXZEQ6nf+7K51MkoKmcRyGMQCDa1urs6fJE
oxP0LVIp6dJKbUmxWiDEnK+wGGmXLKc1XOmcSJj50Q/+QQEAAJxMCDgAAGAB0LTwf3731YoqE1lm
o0zv1jcibteM7smy9ceGmscW3dAbJBvOLRSLJz5J2YeCH+y1hLlSoCeyCa1OvGadSaWSUNPp6fY0
HBsa3VUkJc8oX7EiV6meRRIxHG00OcLjZn4VCnmlZZqqap1YMscaogM2f3uby2adYDQKiXJM+Yry
Ck1O7qyndAHIGKFCYag9K7X89O+32Cwz+5sAAAAwVwg4AABgAfzgx5+pqS3mlthE3/tbIy7HTO4V
ZWIf7LEMDIwpulFRqaldmTfhnKaJRKKhzt7S4hjd5ufzeTXLcyqrtNMWnnA6Q4cPDrhd4bT1arV4
xVm5ObmzGD9Coo2ONhd5JpFwescKoZBfVqGpqtLR4rmcZOMxbqgLiTaOD70Zc1A0LSgpU5eXa2cy
5S3AqcTnF5x3EU/I/aJ2ttv+8df3KQAAgJMMAQcAAMzXDV+6+PzNy1PLQ4f2hwasM7mXzxvZtaMv
EDhRsULAp9asMxWaJy664fcxe3b3ez2R0W1+lVq8fn3+tN0uggHm2NGhvj5f2nqZTLhseY7ZrJp5
VU4SQLS3u1qbnZFxvTZEIl55ha6CRBv0XKZHIS9Fe6uzu8sdjU5Q0VCrkZRWaMhT5QswGgWyQO7q
9WKdgSyEQ8x93342kcl5qgEA4EyFgAMAAOZlw7nVX77l8tSyt7PN1XRsJvcaX3SDZA3nnleoUk88
xqS91XXs6MDYqVLYqir9slrD1DOSRKPx5kZHW6srrX1F0/zqJYayCo1gxnkBF220uVqanQwzLtqg
+RWVuopK7dxmfh20BdranBOPRuHzCguVZeUavUFGAWQJZXGZpmppavmH9/+9p2uIAgAAOPkQcAAA
wNyZiw0PPfLZ1HCSsGPItnfH9Pdh2Yb6oabGMcNM8vJk6zYUTNjxIRKO7d9nHbCNmWtWIhWu35A/
bZu/t8tTd3QwrUAGn88rr9QsWaIX0TM9CXLRRquzpcU1PtoQiwUVVdryCq1QOOtoI5FI9PX6SGKS
7JZCpaUbEomgtFxbVqYRS3CyhmxCq9TGDZtSyy/9a/d778wo9AQAAJg/XDMBAMAcyRWSXzz2ZZmc
63MRDwX7391CmuxT32VU0Y2RxjxbvdRQU2OYcJCIzerf94Elyox52CKz8qxVeVPHE15v+ND+AYcj
lLbelK9YcVaeXD7TAhaxWLy9zd06Ua8NEkBUVetLy2fRB2RENBrv6vC0tTpDodj4W9VqurJaX1ik
nLpzCsAixBMKCy68lCfg8r72Vsuvfv4fCgAAIFMQcAAAwFzweLyHf/a5/CI9WWbj8b53t8Qjkanv
Mr7ohlDIX7c+n4QO4zeOxxN1hwc7OtyjV4pEvNVr8wsKlVPshWQHTQ32thZX2oh/EmqsWmPMzZtp
JVESbbS1ulpbnGnxCpWcwpaLNsrUcyiHEQlHW1tdne2uCQtt5OXJKqr1eXmzKHcKsKjkb7xQpFBR
XNGc0Le/8ad4LE4BAABkCgIOAACYi69+/Yq166tSy9Zd70Vczqm3H190Q6EQnbupUKGYoD6oxx3e
u7vf74+OXpmTK1t3dr5EOtWZq6/Hc/TIYDg8pk0lFPKqlxoqq7Qz7BDBRRstrrZWJzMu2pDJhdXV
+uJS9Rz6Vvh9keYmR2+Pb3y1RR6fV1SkrFqim8k0twCLlq5mpbzATHED0djvffuvAzY3BQAAkEEI
OAAAYNY2XVjzuS9clFp21h/293ZNtTVXdMPe1GgfXWMiP1+xdr1pfN0KNsG2tDgbjw2NDgFImLB8
RW5FpW6Knfi8kUMHbfah9DEphUXK2pW5UumMxqREo/H2VidJN5hoerRB4pjqpXpzsZo34/lWRjiG
gs3NjglriIpEvNIyLTm0qYMbgMVPmms0rFiVWv7L01v3f9BKAQAAZBYupwAAYHZKy40/ePjTqeWg
tc9+5OAUGyfiib17LFbL6LY9W1ObW71EP37jUCj6wW5LWuEMlVq84ZwChZKebBexWIKkJ23NzrSO
EQqlaPVao8Ewo+Ee8XhyhpQmx/heG0olTaKNoiIVjz/LaINlLRauhqjTEU7+PObuMpmwolJbUqYV
ClFoA7KeQCorOP8iisf9Mh8+0PH0k1soAACAjEPAAQAAs6BUSX/x+I1iCRc3MB5X//Z3ptg4Go3v
3N57vHnPEYl4G84tzMmdoOhGf5/vwD4rSStGrWOrq/VLl081ESy519HDA2mlOkUi/tIaQ3mFdia9
LdgE293taay3j6/3KZeLli0zFBWrqFn22iBxSU+Xp7XV6fdFx9+q1Yorq3QFJDGZfWcQgEWIT4uK
LrqCT3MDrOyDnnvv+jPLshQAAEDGIeAAAICZ4vN5P/3lF/KMWrKciET6tm1hY7HJNg4Eojvf7xld
R4PkBeedXyRXpPfFIDnI4YO23h7f6JUymXDd+qkmgvX7I4f2DwwNBceuZouLNbUrc2jxjE5wln5f
Q92Q18ekrZdIBEuWGkrKZl1rgxxLW6uro90ZCY+fUIY15SsqKnU5uaghCqcPnlBYtPlKWq0hy0F/
+Ju3/sHnDVEAAACnAgIOAACYqdvvvGbFqjJuiU30vf9WLBiYbEu3K7zj/d7RU6tqdZKN5xXR4vSi
Gw57cN9eSzA4JigpLlGvOCtXJBJM+ODxeKKp0dHa7Eyr1qlW06vXmrQ6KTUDTkfoyOEBlzOctp4W
8SuX6CsqtIJZjhwJBZmWZld3l3t0IdUUEpKYi9VV1TqFUkwBnE74/MILLxPrDWSRiUS/ddsfOzsG
KAAAgFMEAQcAAMzIlVev+fgnz0stD+zbFR4anGzLQVtg966+ePxEO99okq8/p0AwdlLVRCLR1GBv
bnKO7swuovlr15lM+ZNOBGsfCu7/ID0QoWlBTa2htFQzk7EkPk+krm7QZk1PZ4RCXnmFlsQQInp2
J0ePO9zS7Ozr8Y7vlE+eWFm5prxSKxbjhAunHR6v4PyLpblGiosd49/51p+OHe2mAAAATh1cbwEA
wPQql+R/53sfTy27Wxs9bS2TbdnT7Tmwzzo6s6io1K5YmZsWPQT8zN7d/W53ZPTKPKOcpBtiycTn
pmg0XndksKvTM3oledTSMk1Nbc5k3T1GCwWjDcfsPT2etPoAPD6vrEy9dJmBnmUM4bQHGxsdA7YJ
erIoFKLyKl1JsVqAGqJwmjKde4E8v4hKTgr7w+//Y98eTJsCAACnGAIOAACYhkYr//n/fEko4k4Z
oaGBwf17Jtuy4dhQU6Nj1Ap21RpjaZk2bbPODheJKkYP5RAIeLUrcssqtJM9ss3iP7DfGonER69U
qcUkENFoJdR0mEi8udne3upKpFfGYM3F6mU1OTL5jOaRHTE06G9scNrTK4BwdHppVbU2P19JoYYo
nL7yzt6oLC5LLT/6kxfffvMwBQAAcKoh4AAAgKkIhIKf/c+NhhwVWY4F/P3vvk1NND8C+Qh3/weW
0YVC+Xxqw8Yio3HMhCmJeGL/B9a+vjH1RDUa8dkbJp0INhKOHT5k6+/zj15JHnzpspyqJbppJyKJ
xxNtra6WJns0mv60TfmK5bU5StXs6mLYrD4S4oyeGmZEnlG+dKleN3lhVIDTg2HlGnVFdWr5xeff
f+n/9lAAAACLAAIOAACYytduv2rZcjNZYKNM37tvJqKR8dvEYok9O3sHB09MnUDTgo2bCtPqfYaC
zK4dfR7PiSlLSDpRvUS/ZJl+sslKurvcdYcHmeiYfhd6g2Ttuvzxs7GkIZlLV6e7scERHjf/a06u
rHZFjkY7o3KkIyz9XhJtuF3jXwE2v0C5ZKl+tg8IkI00VUt1NStTy2+8sv+FZ7dRAAAAiwMCDgAA
mNRZa8qu//Sm1PLA/t2MxzN+m0g4uuN9ElucaPYrlKLzNpnTBn3Yh4K7d/VFmRNRhYjmn3NuoSFn
4v4OgUD0wD5r2hgQkYi/vDantHzSkSwj+vt89ccG/b5o2nqNRrzyrDx9ziw6WbAJtq/P29zo9HrT
ow0S0BQWqkhAM9tuIABZSlVakbv2nNTyu28f/fmP/pWrRq4HAACLBQIOAACYmEwh+cHDn0mNAQn0
93g728dv4/NGdm7vHT2niVYnOe/8orSSn20tjrojQ6OHiKjV9LnnFUplE/XCYNm2VmdDvT1tvlWj
Ub5m8hKkIzzu8KGDA05HKG29UkXXLDfkF6ioGWNZtqfb09zkGB+U8HlUUbFqyVLDtB1JAE4b6sol
eeuG040Pdjc/8N3nBagzAwAAiwkCDgAAmNid37k2VXojHg5Zd20fv4HDHty1oy86avxIfr5i3Yb8
0dPBTlh0o7BQufZsE18wwbAUnyeyb5/V7RpT4UIiEaxcZSwonHTu2JRIOHasbrC7y0NRY1pdYrFg
WY2hpFTD48+0NZZIJLo63S1NzrT5aKlk+Y/SMk1VtW7idAbgNJWzap12aW1qec/OxnvvejYeT2CS
IAAAWFQQcAAAwAQ2nr/s8qvWpJatu94bX3rD2u/bu8cjD6tUAAAQAElEQVSSSJzoZFG1RLe8Nnf0
NhMU3aCo2pW5FVW68XskmUJzo6OpyckmRnfcYEkwQe4y9Syw5L5tzU5y31gsMTrd4PN55ZXaJUv1
M5lENoW02TrbXS0trvGVO4QCXlm5trJaK5bMbsoVgOzG55vOOX9kzpQtrx344f3/y05UbBgAAODU
QsABAADp9Abl937widSyp605aLOkbdDe7jpy0DYSJfB41Jq1RnOJZvQ2Tntw586ZFt3wuMP7PrB6
PWNiFLlctGadyTBdvQxLv7fuyFAgkD6KpKBAsXxlnnzG87/GYvGOVldrqyttMlrumYt45RU6ksvQ
9EyDEoDTA08oLLzgUmmeKfXjX//8zlO/fp0CAABYlBBwAABAuh/8+DNKNRcrxAL+wYN7027t7fEc
OTgwkm4IBbz1Gwvz8uSjt2lvcx49NDiTohtsgm1pcTTUO0Z33CAPXVmtW1ZjmHAYywivJ3z44IDd
nl5ug+xr5eo8g0FOzUw0Gm9rdbW3ONOma6GS08GQZ1JWrpl5HxCA04ZALC7cfIVYp0/9+IufvPjS
v3ZTAAAAixUCDgAAGOP/XXfOqjXlyUXWsmMbG0sfqWHp948si8WCjZuKNFrJyJp4PHHwgK232zv6
LpMV3QgEovv3WhxjC4IqFKL15xSoNRJqckwk1nDM3tnpTusmL5EIampziovVFG9G5TbI47Q2O9vb
3cmxLWMfSiqsqtKWlmsFAlQZgDORSKEsuuhKoUJBlmPR2IPf+/u2t49SAAAAixgCDgAAOCG/QHfb
Nz+cWnY21IUdQ+O3KStX9yeLhipV9MbzCmXyE50yQqHonh39LveJEqFTFN3o7HDVHR6MxcdU3Kio
1NbU5k6RKSQSiY42d2PDUDQ6Jtsg96io1lcv0QtnVvUwHI61NNk7OzzxeHopAZlcWF2tLy5V8/mI
NuAMJdbpiy66nE9zOWM4xNx1x9OHD3RQAAAAixsCDgAAGMbj8X7408/RYq5oBeN1248enHCznFzF
xZeVOOyh4hL16CTCaQ/u2tnPMCcKWExWdCMSju3fZx2wBUavlEqF6zaYph5XMjgQOHzQ5venldtg
i8zq5bWGGU5rwkRijY2OznZXIr3TBqVQipYsNRSZVTweZr+EM5fcVJB//sU8AXeV6PUEbr/lqbZm
KwUAALDoIeAAAIBhX/jKJdVLCymuLkbcsuMdanwAcJxaLSFfo9e0t7vqDg2Mnv9ksqIb/X2+gwes
o4uPEsUlqpWr8oTCSetc+H3MkcMDaZkIodVJVp6Vp9NLqRkg4Utrs6O9zRWLseOOSFy9VF9YqKQQ
bcCZTVezwrBiNcXjssvBAffXv/qkpc9BAQAAZAMEHAAAwKlaUvDFr1ySWnYcOci43TO848yLbkSZ
2OFDA709vtErxRL+unUFucZJO25Eo/GGentnmysxNpSQSoU1tTnmYjU1A6kyom0tjrSBLYRKLV5W
o88vUFEAZzY+LTKde6E8vyj1Y0/X4Ne/+oTT4acAAACyBAIOAACgaFr4o0c+lyo5EbYPOhvrZnjH
SYpu5FRU6dO2HBwI7N9nDYfGlCw1muRrz86fYu7V7i533ZGh0cNeCKGQV1Wtq6zWz6T8ZyKeaG9z
NTc50x6ESlYzXVpjKCpSodcGAK3RFF5wqVCuTP244736h77/92AgQgEAAGQPBBwAAEB9/VtX5xdx
kQQbi1p2bJvhvWZYdCMeTxw7OkhShpGZZSkuUuGvXJVXZJ60/4XPGzm435Y2wQp5gsUlmmXLDVKp
iJpOIpHo6vA0NdrD4fRoQy4XLVmqN5eoUWsDgFCXV+euXZ8quhGPxZ/8zet//+t7FAAAQLZBwAEA
cKY7a03ZR6/bmFoePLg3FgzM5F493Z4DH1hHj/eYsOiGyxHa94ElWRb0RJSQmytdu75AIpn4HEQC
kcZ6e1uLM21Mik4vXbU6b+rpY1NYlu3u8jQ12IPB9DlupVIhiTYwQwpACo/PN27YpCxJzQxNOeze
++5+9tjRbgoAACALIeAAgEWMR8klIpZiqYzg83hSsVAkTFAZIRTwJbSQylQHAlrIj7OsfFymoFBK
H/rxZ1LLQWufp61lJo926ICts2NMkQ5zsWrt2fljNmLZ5mZnQ93Q6H8/oYC3fGVuWbl2ske22fyH
9ttCY0eyiCX82hV5Myq3wbK9vV6Sj4ybaYWSiAVVS/WlZZqZDGwBOBOIFIr88y8Ra4ZncW6o6/7B
Pc963EG5ZKbXhyIBiQp5M99+nnjccLLM7Y7bI3caEibYDJ2GyMspEwvJ30kqI8hpSCwSzPboyObB
SIwCAFiUEHAAwOJFLmQVMxiJsFC4y3SxKGMXskI+T0oLRMIMNbZpoYBERfxxIzJuvOkynYGrrxmP
hK27t8/koZobHWnpxoqVuRVVutFrmEh8z+5++1Bw9EqtTrJ+Q75MPvFkrqFg9PChAaslraIhW1au
qVmeI6KnP2FZ+3319UNeD5O2nqYFVdW68gqtQIhoA2CYotBs3HA+nx5+P/777zuef/otsqCUzmi6
5RTyJ0XA583qLvNE/oZldnc8BZezZwifOy8ISehAZQTJp8gBCmeZ+cbiCQQcALBoIeAAgMWLZdkB
VzBjV5bmHIXdG2JiGerBYdTKfEEmkKnLRL1SEk+w7nElA5VaRWohEWVm2J3E7z+RIJDsYMO5BWlF
N5z2IEk3Rle+IFfty5YbKit1PP4E+yD/0C3NDpKbpM3eqtGKV60xarXTTwE7YPM31A+5nOlHJxLx
Kqr0FZVaUaYaDACLH08ozF19trpiSerHoD98/73P7dnVTM0eLeTnaWQ2V5DKCPLnQ2ZUZWx3RGme
asAdyljwXaiXO3zhSDROZUSeRkqiCl8oSgEAnC4QcAAAnNGe+PVrq9aUK5RSkUJVdNEVPW+9mmCY
qe9SVaUjgQLJL7RaMUk3xhTdYNmmRkdjg310c0AuF52zsUClnrh2hsMePHjA5vOO2alIxCeBSHm5
dtr5TUiYUnd0aFwtUkoo5JdXaquqtDPp+gFw5pDk5Oafe6FQPpxstrda7rnzz9Z+FwUAAJD9cNkH
AHBG6+ka+sbX/vCb398skdK0Wlu4+fLera+zsan6lSjV4suvKnc5w2kdN5hIbM9uS9qwFHOx6qzV
RuFEY0MikdixI0Pd3W5qbNeRIrNqxcocsWSa0UluV6i+bmhgIP2zXIGAV1ahqa7W02Kc4wBO4AkE
hpVrtNXLKN7w+3HL6wd/8tALUQbDDQAA4DSBiz8AgDNdU0Pv3d94+pe//rKIFkn0OYUXXNq77U0q
MdVQHYGAn5ZuOIaCe/b0RcKJUdvw1qwzFRapJrg/y3Z2ukk8wTCJ0emGXC4id0l75PECAebY0cH+
vrRqHdxAmNJS9ZJlBrEEZzeAMcRaff55F4qUw5V6vZ7AL3/60ttvHqYAAABOI7gEBAAA6tD+jvu+
/ddHfvkFPp8vzTMVbLqo/72t1Mzmr2ETbFOjvanRMXpYikpJbzivQKEQj9/e6w0f2GdNq5fB51NL
luorq/VTT3ESicSaGhyd7a60GWT5PKq4RL2kxiDNYFVagOzA5+uXn6VftoI6PjXynp2ND//gBZfT
RwEAAJxeEHAAAABn1/bGnzz0wn0/+ARZlheYjRvOs+2ZflKVcDi2d1d/WgmMsjLNirNy+eOiilgs
0XBsqL3VlRac5OTIVq8zyuVTzYwQjyfaWl0tTY5odEzXEh6PG9KyrCZHJke0AZCOVmvyN26mNcMT
M/t9ocd+8Z/XXzlAAQAAnI4QcAAAwLDX/7tfoZDccddHyLKqrDIeZYYO7J1ie8dQcPeufoY5UfBf
KOCtPduUXzjBsJT+Pt/RwwOh0JjR/hKpcMXK3ImHsYxg2e4uT0O9Pe2+hClfvnxFnlKZuTkjAbIH
T7esVr9iFY8/PIXQvj0tD//gf+1DXgoAAOA0hYADAABOeOHvO/R61We/uJksa6tr4qGQs+Ho+M3Y
BNvYYG9qtI+uoKHVSM4+N398R4xIOHZgn9VmC4xeSe5WXqlZtjx3wvqjI4YGA0cODXq96fO/arSS
FWflGAxyCgDGESmU+Rs3i/WG1I9Bf/g3//PKy//eSwEAAJzWEHAAAMAYT/7mNZ1ecdU168iy4ay1
sXDI29E6eoNYLL5rR39ytpQT6UZFpWbFWcbxj9bd5a47PMiMHVei1YnXrDOpVBNPHJvi8YSPHR4c
GEyfJEUuFy1bbigyqykAGIfH5+uWrdAtq+UJhwdtHT3c+YPv/m1wwE0BAACc7hBwAABAup889IJM
Jr7wkhVk2bh+YyIW9fd0jdx67Ojg6LlgaZq/dn2+0ahIe5BQKLpvrzVt1lihgFezIqe8XMsVz5hE
KBitPzbU0+1Jmz5WRPOXLjWUVWj4/Kk6fQCcsWRGk/HsTULF8JsxHGKeePy1//vnTgoAAODMgIAD
AADSsSz7ve/89X9+95W166vIJ8L5513U984bQZsldats1EwleoPk7PUFUll6gc+Odtexo0Ox2JiO
G4Yc2bqzjVLZpCUzotF4c5OjrcWZnKP2RLpBAo3ySt2SJToRjdMWwASEckXu6rMVRSUjaw7ub//x
g/9rs7goAACAMwauFAEAYGLf+daff/P7m5fWmMlywfmX9L79WthpJ8tVSw1OZ9hi8VdX62pW5Kbd
KxCI7v+g32EPj14pEvFqV+SVlGkm21cikehodzc1OEaXLE1izcXqmuU54zMUACB4AoGuZqVu6XKe
YPiizjnkefxXr7z95mEKAADgDIOAAwAAJhYJR7956x+eePrW0nIjTygsvOjynrdeZTzcSP4NGwsn
uAPLtrU6G+rtsdiYeWDzcmVr1+eLJZOecfp6vfV1QyQZSVtvMEhXrs5Tq6cq1QFwJlMUmnNWrxcp
lKkfY9HYv/+5699/e7/H5qEAAADOPAg4AABgUn5f+Labnnr6udvzjFo+LS66+MruN16OBQPjtwz4
mb17LG7XmI4bNC1YcVauuXjSgqBOR+jwoYG0exFqNb18RW7euLoeAJAi1upyV6+X5plG1hw60P7T
H/7LNeRWSjFxMgAAnKEQcAAAwFTcLv9tX33yqT9/XatTCiTSoouv6nnrv/HwiUiCTbAtLY7Genti
TMENqqBQuWp1Hi2e+ETj8zHHjg5aLf609VKpcFmNobhEPUUVUoAzmVAmz1m1TllcOlKnZsDm+s2v
Xtn2Njejs1yCSzsAADhz4SwIAADTsPQ7b7/pqd89fatSJRUplUUXXdnz9qsJhiE3+TyRD/ZaPJ7I
6O3FYsGatSZj/sT9L6LReMMxe0ebix27XiTiVy3RV1RqBQJMkgIwAb5IrK9dqalayuMLUmuiTPQf
z7//5z9ujYSjFAAAwBkPAQcAAEyvs2Pgm7f+4Xd/vIUWi2iNtnAzV4+jsW6gqcnJJsYkFeZi1cpV
eSKRYPyDkC07O10Nx9IrifL4vLJyzdKlBlosoABgHJ5AoK1aK0PWWwAAEABJREFUpqtZwafFqTUs
y7795uGnfvs65kkBAAAYgYADAABmpKmh9zvf+tMvHvuSQCjw+WLvbx+wWxyjN5BKhWvONuXmyie8
u90eOLx/wOtjxq5mCwpVy1fkyOWoGgAwMVVZpaF2lVB+okvUvj0tv338lbZmKwUAAACjIOAAAICZ
2ren9f7vPv/lz2z43x/8Me2m4hLVirMm7rgRCjJHjwz19/nS1qvV9Ko1Jp1eSgHABHjK4hL98rNo
tXZkVWtT/2O/fPnwgQ4KAAAAxkHAAQAAs/De1jrFYP/o+p8ymXDNOlPORB034vFES7OzpckRj48Z
xkLTgprlhtIyDSqJAkyERBulyWhDM7LK0uv4w5NvvvXGIQoAAAAmgYADAABm50i74yzDcB3Qddds
ql2V7244Mn6zvl7vsaODwWBs9EoSaJSVa5Ytz5mwrwfAGW+CaGPA6nz2mXdeeXl/PBanAAAAYHII
OAAAYHb6gjzalVi/qvjjX/9oXnkBtyoedTc3jGzg9YQPHhhwOkJpd9TppWvWGpUqMQUA6XjKkmS0
oRoVbdhcf/3Ttv++9AGiDQAAgJlAwAEAALPW4eN1vN9TdfngpcmAI3fNhng47OvuYCKx+mP2rk43
O3YOWKlUWLsyt7BIRQHAWDw+X1VWqVu6XKRUj6wcHHD/9U/vkGgjFkW0AQAAMFMIOAAAYI5++P2/
y2T0xvNryLJxw3kN+9uP7OxgoonR2/D5VGW1fslSvUDApwBgFD4t0lQu01YvE0hOlNodGnA/9+d3
//PvPYg2AAAAZgsBBwAAzFEiwd737b/+8jdfMUioN5580dk/lLaBKV+x4qw8uVxEAcAoAqlMt3S5
pryKJzoxQbJ90PPXP7/z8r8/iDIxCgAAAGYPAQcAAMydMBF/7v7f54rZtPUKheis1cbcPDkFAKPQ
arVu2UpVcRnXu+m4nq7Bv/31vTdePYBeGwAAAPOBgAMAAOaCT7GVaqpMyRPwx04BKxUvW55XYpbw
+RiTAnCCNM+kW1YrNxWOXnn0cOffnn13x3sNFAAAAMwbAg4AAJg1o5RaruVJhLy09TUXrLroC1eL
aX7PlldiwQAFcMbjCQSq0nJN5VKxVj+yMpFIkFDj2ae3NjX2UQAAALBAEHAAAMDsFMioVYb0aMPD
sDaB8pYvXCPXcMNSii6+qvvNlxNMhAI4UwnlCm3VMnVZJV98YmpkJhJ949WDz/35HUu/kwIAAIAF
hYADAABmJ1fCko+lR36MxNhGD9XHddfw3XHLU7/7w9dkColIqSy6+Iqet19jo1EK4Awjzy/UVC0l
30e/U3ye4Iv/2vXC33e4XejcBAAAcFIg4AAAgNnpDfAKFMPLHV62xcPG2OFWXFuL9Vu3/fHxJ2+i
xSKxVl904eW977zOxlE3Ec4IfJFIXVGlqVwqUqhGr+9otbzwvzvffO0gE8H0KAAAACcRAg4AAJgd
e4TaNcDqxawlSAVivNGfURPHjnZ/51t/evTxL/EFAklObsH5F/e9+xbFshTA6Uuaa1SXVymLinnC
E5MiR5notq11b72yv6W+x+HDcC0AAICTDgEHAADMmjNCvniT3bpvT+svfvSvu++/nsfjyUyFpnMv
sO58lwI47QgkEnVZlbq8UqRUj14/YHP95//2/ufFPR53QCMXCzChEAAAQEYg4AAAgIX33ttHlUrp
Ld+6hiwri8sSDDOwbxcFcHrg8eT5RSTXUOQXUaOmQ2ZZdv/e1n//a/eO9+oTCfRaAgAAyDQEHAAA
cFK8+d99YoXkxq9eRpbVlUti4ZCj7hAFkM1EcqW6skpdWimQykavtw96Xn91/3///QHmRgEAADiF
EHAAwCLGo2gRP2PVG3g8nkiYua7kfB5PKOTT8QztUcDnca9npg5QIOAJ+Pznnt5qMKiu+egGskZf
uyoWCnramimAbMMXiZUlpeqSCklO7uj18Vh8z87G117ev3dXU6rLxvi3mFDAI2/2jL31ROSNl8nd
CcneMveHhfyVpqjM7S6FnIYy1h+H/K6Qo2MzddojvytCAX+2ryd5dtF4ggIAWJQQcADA4kVa5Lka
GZWpgINc5+mV0oxdWZKGAflSSWkqI8jRkQOT0Rn6s0/yFB7XypL9/ak39Vr5xs21ZGXe2ecmolFf
dwcFkA14fL68wKwqLVfkF1J8weibLL32d7ccem/LEa+bm/M1RyWd7EGEyQocYpGAygjSZCXvvjyN
jMqIVC6csd2RswL505K53SX/lOWqpRnL2WmhQKeUZCxPIf92YqFAIRHN6l4k3bC5ghQAwKKEgAMA
Fi+SNfQN+TM2kN2coyAXbUwsQx9MGbUyX5AJZGraSL1SEk+w7kCGpnJQy2hy6Wz3hsnyvd/+6y8e
/9LZ51ST1onp3PPjkXDQZqEAFjFpnklVUq4sKubT4tHrwyFm29tH//ufD44e6pzhQ6WKjGZsFhW5
RKiU0hlrf9LJdKPX7qcygkdRpUZVxnZHlOap+uyBRKYSjkK9fMgbjkQzNLV2nkYajMR8oSgFAHC6
QMABAAAnF/k08p5v/fmxJ2+qXVlCPhMvuOCS3q1vhO2DFMAiQ6s0qrIKVXGZUK4YvT4ejx/4oG3L
6wfffecYyTgoAAAAWJQQcAAAwEnHMLE7b/vj7/7wtYrqfJ5AWLj58t63X424UI4RFgVao1EWlSqL
SmiNNu2mpobeLW8c2vLaIbcrc70GAAAAYG4QcAAAQCYEA5Hbb3nqj3+5Pb9IzxeJCi+6oueN/0YD
PgrgFBHr9CTUUJpLREp12k2WPgfJNV7/7/7+PgcFAAAAWQIBBwAAZIjXE/z6TU/+/s9fN+SqBWJJ
0SVXdm95JR5CsTrIKIk+h4QaiqJikUKVdpPHHXjnrSNbXj9Ud6SLAgAAgGyDgAMAADJncMB9+y1P
PfnMrSq1XChXmEnG8eYrCSZD9RfhTCbNzVMWlZJcQyiTp91kH/Rsf6/+vXeOHdzflrEJLAAAAGDB
IeAAAICM6ukauv1mknF8XSKlRUp10cVX9Lz1KhvL0GwycKYRa/WKQrOioEisM6TdZOl1vLvt2Pvb
6o4d7aYAAAAg+yHgAACATGtrsd79jad/+esvi2gRaX8WXnBp77Y3qUSGJuiF0x5PIJAZ8xUFZnl+
4fj+Gl1t1h3vN2x583BHm40CAACA0wgCDgAAOAUO7e+4/97nf/LoF8iyNM+Uv3GzZftWCmAehDKZ
PL9IUVAkLzCPv7XuSNd779S9+05dPBCOROPeIGZ7BQAAON0g4AAAgFNj+7v1P/ju8z/48WfIsqKo
2LTxQuvOdymAWZLoDPICkmuYxTp92k0syzY19O7a0bTr/Ybmpv7Uyhy1lAIAAIDTEQIOAAA4Zd5+
87BWp7jjro+QZWVxWSwcGjqwlwKYTnIQSoGCyzWKBFJZ2q2hYGTf3tZdOxp3vFfvdgUoAAAAODMg
4AAAgFPphb/v0OkVn/vixWRZW10TD4ed9UcogAnwxDqd3FggM+ZLc/JIxpF2s7XfuWtn4673Gw/s
b4tF4xQAAACcYRBwAADAKfbUb97Q61VXXbOOLBtWromFgt6OVgogSaRQkkQjmWsY+bQk7dZEInHs
aPeu7Y27djSiaCgAAMAZDgEHAACcej956AWZTHzhJSvIsnH9xkQs6u/pouBMxafpVE8NmdEkUqjG
b+D3hT7Y07LzfZJrNPi8IQoAAAAAAQcAACwGLMs+8N3nfy4Xn31ONcXj5597YR+zJWizUHDG4AkE
UkOezJQvN+Yny4Xy0jaIRWP1dT37Pmjdv7e14VhPIsFSAAAAAKMg4AAAgEUhHk/c860///aPtyyt
MVN8fsEFl/S+9VrYaafgtCbW6kmiQXKNZFmNCS5LOtqsJNHY90HboQPt4RDmdgUAAIBJIeAAAIDF
gmFi37z1D088fWtpuZG0dQsvurznrVcZj5uC0wmfL9EbZIY8aW6e1JDHF4vHbzI44Cahxv4PWj/Y
04JpUAAAAGCGEHAAAMAi4veFb7vpqd//6ev5RXo+LS66+MqeN1+JBnwUZDOeSCQz5EpzjdKcPJJu
TNhTw+8LHdzfnsw1Wnq60XMHAAAAZg0BBwAALC5ul//rNz359HO3a3VKgURadMmV3W++HA+HKcgq
AolElmviumnk5Ik1WorHH79NlInWHe1pqevauaPpyNFulNUAAACA+UDAAQAAi87ggPv2m5763dO3
KlVSoVxRdNGVPW+/mmBQf2Gxo1XqVKIhNRhFSuWE2wT8oWN1PUcPdR490nnsaE+UieXr5C5/GOkG
AAAAzBMCDgAAWIw6Owa+eesffvP7myVSmtZoCzdf3rv1dTYWo2BR4fEkOr00hxt7Is3JFUikE25l
H/IePdx55FDH0SNdbc1WlkWWAQAAAAsPAQcAACxSTQ29d3/j6f/57VcFQoFEn1N4waW977xBoW18
qomUKonOIDHkSHU5Yq2WJxRNuFl35yAJNbhc43CXpc9BAQAAAJxkCDgAAGDxOrS/4/7vPv/DRz7L
5/Oleab8jZstO7ZRFDKOjBLKZFyioc9JfjfwafGEm8WisZZmS7KnRufhgx0+b4gCAAAAyCAEHAAA
sKi9t7XuJw+9cN8PPkGWFeYS44bzbHu2U3Ay8WmRRJfDJRp6g1SfI5DKJtsyGAjX1/Uc4XpqdB07
0sUwGEMEAAAApwwCDgAAWOxe/+9+vV55821XkWVVWWUsFLIf2U/BwuEJBBKdPplo5JAFkVI92ZZR
JtreZmus721s6G1q6OtsH0BBDQAAAFgkEHAAAEAWeO7P23R65fWf3kSWdTUrYuGgu7mBgjnj8cRa
HTfkJDn2RKzRTDiNK5FIJLo6BkiWQRKNxvq+tlZLLBqnAAAAABYfBBwAAJAdHn/0ZYVCctU168hy
7poNiWjU29FKwcwIJFKxRifWarjvah2t1vAEgsk2HrA6j9V1NxzjQo3mxr5IOEoBAAAALHoIOAAA
IGv85KEX1BrZxvNryLJx/cZ4JBzo76VgPD5frNGQIIOLMzRasVY32QSuKUMD7saGvsb63qbG3oZj
vQaZqN/hj8Ux9gQAAACyCQIOAADIGizL3vftv/7yN19Zvbac4vHzN13Ut+3N0ICNOuMJ5fJknEGy
DC0JNWilmmQck20cj8W7uwbbWixtrdbWFktTQ1/ajCck4KAAAAAAsg0CDgAAyCaxaPzuO57+ze9v
Xlpj5vEFhRdc1vv2a2GnnTqT8ASCZNcMnVibDDU02smmbk3xegJtLVaSaLS2WttaLR1tAyTjoAAA
AABOLwg4AAAgy0TC0W/e+off/+V2c3EOTygsvOjy7jdfifo81GlKIJHQKg2tVNNq8qURKzVChZyk
HJNtn0gk+nodXAeNFi7OIN8HB9wUAAAAwOkOAQcAAGQfvy98+01PPvXnr+cZuc4LRRdf0bPllVgw
QGU9nkiuICkGrVbRSg0XZ6jVfFoy9X2C/nB7uy2ZaCRHnTRbGCZGAXWB4nkAABAASURBVAAAAJxh
EHAAAEBWsg95b/sql3FodUqhTF508VU9b/03Hg5T2YMnENAqdfKLyzK4PhoqFU8w/anZZnG1tVpI
kMF9b7Fa+hwUAAAAwBkPAQcAAGQrS7/z9pueeupPX5cpJCKlsuiiK7vfeoWNLsY5TUmWQZ4hiTBE
ChWtUIqUKlrJ5TIUjz/1HaNMtK/P4bC6Gpot3Z1D3V2DPd2DwUCEAgAAAICxEHAAAEAW6+wY+NZt
f3z8yZtosYjWaIsuvLz3ndfZ+KmsoMkTCmmVSiQnEYYqGWSoRAqSZcimqJoxwucNkfyiq2Ogu3uw
p2uIJBr9ffZEgq0wqdusp22REQAAAIAFgYADABY1HmkSslTG8JI7zNS+uJ1lbne8jO6OyuDu6o92
P/CdZ3/06BcEAoEkJ7fg/Iv73n2LYjPxe8MXiY5HGCNxhlIgkc3kvizLDljdXJDROdjVOdDTzcUZ
Lqdv/Ja8Ud8zJvkPmLn3Ho+X2bceldG3HpXRPyzJ/VEZkvp3y+yLmfH3AnlNM3ga4vMyeoBzey9k
8PUAAJgd3soSMwUAp05ZQe7gwGkyfp60KBf2Kp58ap1gM3cdxefxyN7YTF25nYLdJRvVVEak2qsZ
++cjLYJ15y259Z6PpZpb/p4uy453qAUlEEtECmUqxTg+2ERJVs7kvol43DHoHbS5BqzkyzFgcXFf
VmcsOtOeJgI+L57I4HuBz0skTuu3XmbfC1Qmd5fcYeI03R2V8fdCpt962fBeiMYSvXY/tXAW/OLh
FMrN03f0D1IAcOqgBwcALF7kqqvT5s3YpaU5R2FzBZlYgsoIo1bmCzKBSIZmu9ArJeQy3Z2p2g1q
GS0S8u3eDJX8lIoF779zLMzy7vrux8iPCnNJ3rpzB/btomZPKJMJZQqRXCGSyYWK1IJCKFfwRaKZ
3D0WjVmtrv5ee1+voy/5vb/XYbE447F5jZohYV+HzUtlSnGust/hj8Uz9ObL18ld/nCIydDAohy1
NBKNe4MMlREauVjApxy+DL315BKhUkqTP2VURtBCfp5GtrDN3SmQVnCpUZXJ90Jpnqp70JexBKdQ
Lx/yhiPRDL0X8jTSYCTmCy3GukUAAHODgAMAAE4TL/3fHo1O8eWbLyfL6solsUjYcfTgxJvy+SK5
kgsv5HJh8nsyxSDf5RRfQM0ME4n293P5xXCQ0WcnyzarK5N9HwAAAABgBAIOAAA4ffz5D2+rVLLr
P72JLOuXn0WxrL+/h+uLIVcIpTJaoRLKZNzQEol0Vg8bCTPdXUPWfkdPr93S57BZnPFA6OCxfgoA
AAAAFg0EHAAAcFp5/NGXlSrplVevJcv62lXka+b3HUiWyRgc9FitLvugZ8DmHhzgvnvcgdGbCQW8
Ar2CAgAAAIDFBAEHAACcbh5+4H+VSul5F9RMeKvb5U8mF6nwwkWWbVbX0KCXrKEAAAAAIGsh4AAA
gNPQ/fc897kvXrSs1jyYzC8GBz0DyRSjt2eIAgAAAIDTEQIOAAA4DTFM7OmntlAAAAAAcMbgUwAA
AAAAAAAAWQ4BBwAAAAAAAABkPQQcAAAAAAAAAJD1EHAAAAAAAAAAQNZDwAEAAAAAAAAAWQ8BBwAA
AAAAAABkPQQcAAAAAAAAAJD1EHAAAAAAAAAAQNZDwAEAAAAAAAAAWQ8BBwAAAAAAAABkPQQcAAAA
AAAAAJD1EHAAAAAAAAAAQNZDwAEAAAAAAAAAWQ8BBwAAAAAAAABkPQQcAAAAAAAAAJD1EHAAAAAA
AAAAQNZDwAEAAAAAAAAAWQ8BBwAAAAAAAABkPQQcAAAAAAAAAJD1EHAAAAAAAAAAQNZDwAEAAAAA
AAAAWQ8BBwAAAAAAAABkPQQcAAAAAAAAAJD1EHAAAAAAAAAAQNZDwAEAAAAAAAAAWQ8BBwAAAAAA
AABkPQQcAAAAAAAAAJD1EHAAAAAAAAAAQNZDwAEAAAAAAAAAWY+3ssRMAcCpU1aQOzjgoE4LLEvx
eNQCqshXx+MslSkCPi+RYDO2P253LJux/fH5PIqlMnZ8PA5FXk8qI8i++DxePJHR35ZM7k4o4MXi
p+3RZf69QPaVsf3xk38WM/jWy+h7gZd8PU/j90Lm33oZfy/MenfRWLzPEaAWzoJfPJxCuXn6jv5B
CgBOHSEFALBYsQm2Z8iXsUu9QoN80B1iYgkqI/I0Un84GgjHqIzQKcWkEeIJMFRGqGQ0LeTbvWEq
I6RigVomtrmCVEaIhDyjVt475Kcypcyo6h70UZlSlKOwOgMZa9eZtDJ3IBJi4lRGGFQSJhb3BqNU
RmjkNGlGOn0RKiPkEqFCIhpwh6iMoEX8XLW0z76Qzd0pkGZwca4yk+8Fsrs+uz9jCU6+Xu70hcOZ
ei+QfztyzvOFZvteyFziAwAwWwg4AGBRy2SXCir5KWvGdsgmjy5zu+M+sqYyuDs2ky9makcZ2108
cWKnGZP53WX0vZDp3VEZ/OWkeJl9L7AZ/G1JJPeXuf4pyf1k+L0Qz+AfavKnM5O7Y6mM/qEGAMgA
1OAAAAAAAAAAgKyHgAMAAAAAAAAAsh4CDgAAAAAAAADIegg4AAAAAAAAACDrIeAAAAAAAAAAgKyH
gAMAAAAAAAAAsh4CDgAAAAAAAADIegg4AAAAAAAAACDrCSkAAAA4tfQr7/rro9cWTHazc++Dd9z5
oofSr/3uXx+5auxmEa/N1rzvn08++/p+FzNqve7y+57/2WblZA9p33bv5x7ebhm1fe2FN97yyfW1
ZpOKpijGb7dZO9sPvfHKS28e6fElt6CLrvvdU3eso307f3bTN7b0jNoZXX31r//6jRqxf8/3b/ru
ywMMNSfKvE0f/+SVG5dWViefQ8SZfAL/fe5fu4afwCjGy+976meb9WSp/817P/fz7Y7JHlRecfmH
r//IuTUlZmOBQhzxOyw93Ud3/vvvr2xrTH+adMnVj/71G6tUZLHtuS/d9uT+6ISPqKu97LM3Xr5+
RXmxQRGx97Q1H3n7uWf/s8s1x6MGAACAhYOAAwAAIIuJVcbidR++e93mS565997HGv3UHIiWfeah
n3x7nT75Q8TrDPF1GoO5knytW1dJ3XTnvwZOdutdZDrn1p9999oldOpHn9evVOlMS8jXUoXjiz94
OS0+0FZetDT1bKmCleur5dt3BSZ4UGXRld978L4rzKmfyHFFVDp96TLyVSDsOfLd3c6xmxvXbqxQ
pRYr1m80P7e/fdyLKTJf842ffO/yYnHqARmxwVxDvjZuXPWze3/8fPucXnwAAABYMAg4AAAAFgvr
C3d+8UdHxreTK0zq0T92P3fbTT8nWYZIV0Ja11dff+OHVxkUq268++Z9t/0irakfaXjiS3c+Xxel
JqdY+/m77+DSDes7v/vFY//d2xUtzlV66Lw1l/6/669bGaFOPnnV5x9Ophvehtcee+K5Nxt7fBSt
zKvZfPVnbtw4wfb68k21RorLQSilyrhqY4Vi1/gXTb7+jlS64Tz03O+eeH5ngyVK0fKKtZs/+dWP
V44PbOi8mouWKlOxhYo2r11nVLa3je05QldffvfdXLqRfKHe3NsVoPOXXnnz3Xd/xHz+HXf3HL3t
ySlfZwAAADjZUIMDAAAgS0WdXe3bn3/s3u/8vZXLIczrr1iqo2ZLXnPFxkoxFWn6+wP3v0jSjdRa
v7V9659+ftO1X/zBmye7+4ao+IrPf7SWpqiel+5/4Mf/akwNSGF8A4defvqua2/68Rvpoz901RtX
FVCUd99/Xm4gx128dm3luKE4irWfvPkakm4w9c88cO/P3+XSDe5BA227Xnnqjlvu+d3RtO4btGHp
pmoFRdn2/uvNbooSV69blS9Ke541V1zNDWCJHPnnkyQG4oIkxtL4+jPPvm8nd6i4+LqVs3/xAQAA
YCEh4AAAAMhu/uZ3DyWraSjyjQp6lnemFbp8rmHutzQ6x/fWYKJ+H3VyKSs2XsHFG76d//jnTte4
m6P+9HxFXnnRShPJGZp3vr9tVw95zqXr1pekhRHyVddsJqkNZd/5zxcmGLYT8Kd3tdDVbqwxkO0b
t77x7qFOElgsPb/WOOa1VJqXreVGu0SO7jzUeeLujOXI9mRaYlq7sVJPAQAAwCmEgAMAACDb0bON
NUZhGB8XISjyl+rEVOYpSlaexeUG/vp3jthm0ldEaV7PBQ1M287GnuYjXLIjNq9aax7zCugr1q/g
xrA49m87ZJnBY5LQZCNX1MPXvK/V0rP3qI28pBUXLR2dcHBDZvK5n23NjWOeJ+Nv3d/LRUMGs9kg
ogAAAODUQcABAACQ3RTV59bkcwvO5nbnbMeTMK7WnY0OkhIs+dh93/vouK4QJ52idGkOlxu4err8
M3nuJBBZxR1sT32dze8bCSNWjk44aEN5JbcNY2samFHhTxKIrCWBCNOzs9Hmc7Xub/eRIKV2Y+pV
HaY06rmBMIzTkvY8o06Lk9uLOK9YP4+gCQAAAOYNRUYBAAAWC9N1j75xXfpK6wt3/vDpronvQMuX
XfHJG2/+1PBwjJfb0tvz4mW3PPf6LePu5/jPPV+8f3+qDkXPG797cm3RfR8xF1/xtUev+Jqvs6Gj
q33vu+++u/VIz0TjU5Qbv/23fd+mFoZIoVRwmUrE7/DNJN8QmdeeayYH29+4t5OrgtFN0pmPGPXV
G1eV/reteXjkCK3U0lxvFMbnmFG+QRIirqhHpOfQUa5zhvPozjbvxlWqpZuqtVu7hiuAkMdUpB7T
N+4xI6nIg1aIScARoAAAAOAUQcABAACQZYo/++s3Pjvq54jt0H9efObJ/x6yzGkWD2bg9ftva935
yRs/u3n9CqOydNlK8rX5w1+9k5vT5MmXG2fdK2Q2aDrVZ4Txz2S+Ftq46qIKkjM46va1OrgVzuZ9
rd7NelX5+lrdf5pH6qEOj9lhIswMnru8cuO6YvJfy5FUjVXG0rini1m1Qldz0VLFtl3HD/9474wI
lfaYDJXaC02jAwcAAMAphYADAABgsZjhNLHjML7Oxm77ROnGDKaJTQq0vfn0d998WlGydNPGczdd
vmn1ykKFatlV3//1+ot+dts3tvSMatP7dv7sprFr6Oqrf/3Xb9TMqYQHw6SeG62Ywd3p0pUbqmmu
YMfO9tSrRMKIvc3MhnWKmotWGl8eeVbDuQYt5jKHaTKO4aIelPXovu5UjxXG1rC/h1pRoa/dWKPc
td0x/JjD24uptMekh/MUhjmZSRAAAABMCzU4AAAAskz3c7ddsfKS89Z95Au3/Oi5d3oosfn8bzx4
++a8+Xcg8Hc1vv7800/dddtHL73tiZ3cEBb92o9eVX3yCnNE/b7kjCZihV457dMXGWs3cv03vO17
jx7vV8HY6ut6qFTJDMPwdoxvgOH6g9BKvWK6x+SKeqwvJf91tu5sPz53bLR7X6OV/Ldg5aYV8uF1
kUDyMSnl+H4a4uGAwx9BwgEAAHAqoQcHAABAdmICbbvebdvfaP2fX9+9UXcyUOKFAAAQAElEQVTJ
HZ/cuv+x490N5v3YjqYXHvvH+Wu/ViPWmfMVVJ2LOjn8nY1DzEY5rTWXKOj9gakSAlq36qKlXKFP
1cq7//P63Wm3qpaur9W+buGeJ2PvbbVQNaW0cUmeghqJLSYkMqaKelC683/2wo6fpd1qrNlYodjG
9alhHDZHhKoUK3SlOpoaGPU8Rbp8I5ejRAa6HQg4AAAATiX04AAAAMhmzMDWJ/5RH6Gogss/+9ny
6XsszJzP5uCGbNCpQRknib/ryGGuB0ZyjMmUu6HzSYSRTBLsPd2do79syZElXPyhS23qaEvOrkLp
125elU9N+aDGVclOIVTENvYxe6xe7vbitedWcpkKxfh6D3Vx+YWutEg35nnSpuo87hHsPT32OdVA
AQAAgAWCgAMAACC7+Zu3PfcGN1tqzeWfXJ8/67vrqpdW6CdYryhZV8kN+nDaLCezuISvbecbdQw3
Ocsnr9+oHXezSEGPPM+NNSqSRLQ9842bPnPtjaO+bvrBC1xGwpXMGD6QwKGXt7WS0Mew8frrlo4P
feSK4UE3dP7K85NFPQ797M4vjnnMG2/70TauN0zpyvXVyVEqvp5D+5NjYdZevqn0xJgdumTdlRuN
ZMG6f2frAnWfAQAAgLlBwAEAAJDlGNehF15JduLYeP3ls+3EITJeccdTLz3zi+9dvalWe/y+MvOF
n/ju9z5sIoud+7Z3ntSpT6Pdbzz7IhdxmK996MHvfnzpcD8OZd6qa770i5ee+u4VWm4Fra28aCUX
X1j2NXSldZQItO4cLpkxHEaQxGL/P558uYcLfW588Cd3X7hMn4wkaLn53KtveuyJR762ItXXw7h2
YwUXmvS8X5c+V4yzeWcr14mjYv3G5AgUKtr2xiuHyBrxys9+78ubSrgHJPnIdd/+2vkGLnbZ+sIR
JwUAAACnEmpwAAAAZD1/85sv7fxozUW6mus+uurNn2+3HL9BvOyW516/ZYJ7tD33pdue3D+cFIhV
5g3XfYN8cbUm7H6l4fggDG/DPx/7R/3J7pgQaHn2vh9Lfvbda5dw87Zc9X3GZ2eUhlTY4n8/tY2y
fFMtF0pY9+8fnutkFH/zznr75SYDN4msYldqGprA3sceeFj5k/uuMK767Pd+/1kq4nUyKl1yuAk1
kHp9aG3NRq6oR6RzV/24GXYZS+P2Zv+GdQrz2nVGZXubj2Ka33zimY2PfmOdcsXHfvKfj0W8frEq
9SSZ1hee+GcdxqcAAACcYujBAQAAkP0Y1/bn32wlCwWbr99cNJuSGdGGZx6+92f/9/6+tmTVCVqf
SjfsbXue+9FXr7398W2uDFTOjFp3/+LLX7z3f/6behrJdINxdB557X9+9mTyCeiqN64qIBs6D+3s
Gd9RgrE37j3KrS6uXZsqmcHx9b7+nZu+8O0/vrazobvfTyXTjYi97eB//vCbv3Jb04aVm1ZwCYVt
/5Ee3/gHddZva4+Q9Kd63ar81JiUaMOf7r/pG797O7mvVLrh69z53Ldvu+0xdN8AAAA49XgrS8wU
AJw6ZQW5gwOnybhtlqV4PGoBlRtVHTYvS2WIOUdhcwWZWILKCKNW5gsygUiMygi9UhJPsO5AhMoI
tYwWCfl2b5jKCKlYoJVLLM6TOpLiBKGAV6BXdA/6qEypMKnbrB4qU4pzlf0OfyyeoTdfvk7u8odD
TJzKiBy1NBKNe4MZmvFEIxcL+JTDl6G3nlwiVEpp8qeMyghayM/TyHrtfiojyBmmNHleoDKlNE9F
3ukJNkPvhUK9fMgbJr+fVEbkaaTBSMwXOsWdjxb84uEUys3Td/QPUgBw6qAHBwAAAAAAAABkPQQc
AAAAAAAAAJD1EHAAAAAAAAAAQNZDwAEAAAAAAAAAWQ8BBwAAAAAAAABkPQQcAAAAAAAAAJD1EHAA
AAAAAAAAQNZDwAEAAAAAAAAAWY+3ssRMAcCpU1aQOzjgoE4LLEvxeNQCqjCpw9E497gZIaaFTCzO
JjK0O1okiMfZeCJBZYRIKGBZNhbP0O4EAj6fx4vG4lRG8Pl8oYDHRDO0Ox6PR/75IkyMyhSpWBiK
ZG533HshGmfZzL0XuHdeBt8LCZaNZ+q9IBSQt0Lm3gvkrUd2mLH3Anmfk9czc+8FHk8iEoQz+NaT
0MJIBt8LYpEwSn41M3Uamtt7IRpPDLhD1MJZ8IuHUyg3T9/RP0gBwKkjpAAAFityTWn3hjJ1YUkZ
tTKXj1zKZqjZY1BJAuFYKFNX6hq5mFw1+0JRKiMUUpFIwHf5I1RGSGiBUiIa8oapjCBhSo5KmrHd
EUUGRSZ3Z9LKnb5wLFOtrBy11BdiwkyG2uRahTgaS/jDGXovqKQ0j095AgyVETJaSOIwhy9Dvy20
kK9TSjL2y8nnUfm6jL4XCnRy8mLGM/VeyNNI3YFIJJqh05BeKSFpUWCW4WnG4h4AgDlAwAEAi1qE
iWfsSopctDGxOBPL0JUluWImH+pGMvVBayyeIHvM2O7Ip6zkA7lI5j5GphKsKGO7iyd4bAaPLiWT
u2MpNhKLxzL15iOfVzPReAb/+ViSY2Zsd1E6IWAz989H0jcxK8jY7sifzUQG/7DwUr+cGX0vUCR6
S7CZey+QdCOD74VEJt8LAAAZgBocAAAAAAAAAJD1EHAAAAAAAAAAQNZDkVGAUwxFRs9sbLLP9Wm5
u9P40OBkwHshS3cH2e7U/8KgyCgALCDU4AAAOIUyfE2Xyd2dxocGJwPeC1m6O8h2+IUBgNMKhqgA
AAAAAAAAQNZDwAEAAAAAAAAAWQ8BBwAAAAAAAABkPQQcAAAAAAAAAJD1EHAAAAAAAAAAQNZDwAEA
AAAAAAAAWQ8BBwAAAAAAAABkPQQcAAAAAAAAAJD1EHAAAAAAAAAAQNZDwAEAAAAAAAAAWQ8BBwAA
AAAAAABkPQQcAAAAAAAAAJD1EHAAAAAAAAAAQNZDwAEAAAAAAAAAWQ8BBwAAAAAAAABkPQQcAAAA
AAAAAJD1EHAAAAAAAAAAQNZDwAEAAAAAAAAAWQ8BBwAAAAAAAABkPQQcAAAAAAAAAJD1EHAAAAAA
AAAAQNZDwAEAAAAAAAAAWQ8BBwAAAAAAAABkPQQcAAAAAAAAAJD1EHAAAAAAAAAAQNYTUgBwquXm
6SkAAAAAAACYBwQcAKdYR/8gBQAAAAAAAPODISoAAAAAAAAAkPUQcAAAAAAAAABA1kPAAQAAAAAA
AABZDwEHAAAAAAAAAGQ9BBwAAAAAAAAAkPUQcAAAAAAAAABA1kPAAQAAAAAAAABZDwEHAAAAAAAA
AGQ9BBwAAAAAAAAAkPUQcAAAAAAAAABA1kPAAQAAAAAAAABZDwEHAAAAAAAAAGQ9IQUAp9T6s5dT
AAAAAJD99n5wjAKAU4e3ssRMAQAAAAAAAABkMwxRAQAAAAAAAICsh4ADAAAAAAAAALIeAg4AAAAA
AAAAyHoIOAAAAAAAAAAg6yHgAAAAAAAAAICsh4ADAAAAAAAAALIeAg4AAAAAAAAAyHoIOAAAAAAA
AAAg6yHgAAAAAAAAAICsh4ADAAAAAAAAALIeAg4AAAAAAAAAyHpCCgBOKdq46kd/uv1C5Yk1ltce
+eyPm/2UcPVdDz15rWlkfaT+bzfe9lYrk7rX8lvv+vTVq0xKyl63fctvH3/roJOaG9q86pv33XB1
jZqy1v3jF0/8dm8ouVpYfOUNP7/rvBIxRfnsLYf2/uHJl97riVEAAADzptv0+Wd+sjn/xIrguw/c
++2tXrKkqNh4z33XXVCpphxNL5Kz0nYvd97TLb//qTuvprbdftOze/yqD/34Jw+ssv/lth/+tiGm
2/Sl539ynp57kKjP2nNs75bfPPlBq3/yfdPGz//6oa/XiEav6/rnD298vIMxn/3zp245J3lGjjis
LfU7nn1yy4lzn67sO7/+/seKKcfbj37mB8dSZ93iK2975r7VdOsLt9z2Wotu42N/+rJpa+okTo7E
+KGbb/jKxUvy6WBXQ917/3zhD9sdzFTnfbKLos/fdcsN55uUPvvu//zxwWeandzBC1ff/tCT16eu
B4KW1vaDL73wy//0ku11F9/8woPrlb6DD37xiYM1X37mwfV6X92DN/3y1R5uU8WyS5/89aerxMHd
D99/9+uO5OXD6IcadvzqYoqrDmHxxdfdf/vmWj3laN37m4f/8mob95rQFZc+8dSna5m6R257/MUe
w61PPXQD9dKNt712jDwzWrr6I5++9fr1tSbK0d20+7VX//BCs5WhpkKrNtz45Xuuq80XB7vef+Gh
H797zJ/655r85ZqCwvjR27/8lYvL9WIq0r3joXuffqtn+Jbij3zrmbtrlZH239z0yLNtsenvQqsu
/e5DD1+iprpfvfmmfx30T/OEAeDUQg8OgMUh0vPua9v+7yXyteXF7fbkNUDMunfb31/b2+Ijy54D
b2978bV2R2pjRdFXHrz9UxtMSnHQ4ozqa1YvN841rKT1V9/+5Y/VyKz17X5T7Q13XXeBbvgWfaWJ
drYfeH/vAZuo6vwP3XNzrYmmAAAAFkrEWvfKS6lz36vvdQe5VYqiG+674bJKtTgSFeuXfOq7X77a
PKMTXKT74Jb3mxy68nOuveErm1RTnq88x17bQna6uztKfrDs2UH2/uJe+4nWt6/n3bf3tjCG2vOv
++Zny4+fFUn7d0mtkYpEKEVlbYlizCOKK9dfWikduxfphptvf+DaJUpb3bt72xlz7QXrDWOe1QTn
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
cM7d379V17P7kNWvK7+0mKK6rY4pOyBwz3+7/ZyrNj/wqMmhW1JCed596WBa9Sv/oW3/2LP5ng2X
fXL9joe2TjoSh9aZN5CWfM/BLVuPtTLSyKoPXX1tOUlk3nOGpngCk1x1xFre3nLgyhvW3Hz7E5dQ
VTUkIHj1xUNjHofpqXurPrhmg+z4CmHJtbc8dqXo2KEmK2NYvclARdpbHNGpD/69l+o+VbP6hh/c
s9xpWmOiul7asttGzY2/fu+L7192z/mbf/SUeXe9J79StuXhR59tiCmKVy/XU9ate7ds7fAr7Muv
v6y2srZE90G3bbK7UCWruGDrra1739oeorvVV39kdRVZ84Kte0GfMAAsIPTgAFi0hKb1mz911foq
bu539ZpLNn/0qvLUhRNja/7pTfc/+M+DDl3tmkqZZc+WZ6edMm0y/t6//PwvW1qDpppyhbXp/0aG
9XLV0axUcfk5l5x3WY2o5e2/3ffwThQZBQCAk8vf8dt7H/nN21al2UQ1bHnwzif+MTxXSOjgc3/5
yx4rZeLGofhad/z2yR2t6XlBrGXrlvccVMnFl11onu9neP56EiUExTWbP7lepdCZV5tllK29O5ma
OLrbLRFRyYby0UNFGFv7W3vto362H/jntt1Ow5qrNl+9Stb9/gv3PfDCNJ86MN73fvHI3c/tdejK
Tf6Df3/ghw+97k078TKM490XdnRR6gvSOnGMlep34OjuSX5kEbLWW32UYU3aPLXpJr3q8De8e9+d
f3ylQVRiFrW89pc77nztWNorzzh2bx3Vf4SKdb295ZX6aMn6zVdfUk617fjNdx//R8M0vRu6X3/i
9gde3e03LdfZ333ikTsen0dExThe/PEP735ixzHGdOElq4spe7KzjzB/VXk+FeyqT14y+T3HWj2U
vnxDqifOhHeh1ctrzOKIvcWaLArjtJJPeri+MLqFfsIAsHB4K0vMFAAAAAAAAABANkMPDgAAAAAA
AADIegg4AAAAAAAAACDrIeAAAAAAAAAAgKyHgAMAAAAAAAAAsh4CDgAAAAAAAADIegg4AAAAAAAA
ACDrIeAAAAAAAAAAgKyHgAMAAAAAAAAAsh4CDgAAAAAAAADIegg4AAAAAAAAACDrIeAAAAAAAAAA
gKyHgAMAAAAAAAAAsh4CDgAAAAAAAADIegg4AAAAAAAAACDrIeAAAAAAAAAAgKyHgAMAAAAAAAAA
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
```

## File: `reference/1440x900-scene.png`
SHA-256: `99abe706f9d2d4b5a9d146e959c43377e76a2816b773adf719abbdd07c34e1ca`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdCWDT9cH/8V+bq7l6
JD2hB2ALSBGpcigCKnUKTIfoYJu4KU6nbgO3gc+m7pm6Z+r2F549k23qDp2buA3dEHWCB6iA3FBA
W45WoBdNS5seSXOn+X/TcrTpQVtaml/7fu27mHz7S/LNSX6f3/dQXpM5UgIAAAAAAJCzSAkAAAAA
AEDmCDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQ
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
AACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA
7BFwAAAgAQAAQO4IOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMge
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
AAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAA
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
S0uKiJDq6uy1tQ1fHCvPzz/+9jtbpQs2f/61M6dPTEoyR0frYmONVmuDxVJjqbSeOHHyw427S0rC
oo+MTh91xcTRmVlpI9JThg+PF+2MiTHodFF1dTabeGnqbIePlOTlHenDSV46M+nKS8XbY0RGcnKy
WRRx1+IVsViqDx0q3rErPz//mHRh4hNib7l5+pRJl5rNseLVNxi04uWorKypsFiPHi15/4Nd4h4l
AAAAAJAJGQccN35pSvuVTQoKjvv6Z7kskZs88ujvW86frKgJ+Wt6etJrr/6861tYu/bjlb/++9mL
d98198tzrxFpQutt1GqVTq8Ve7Njx0gzpk/81p1zpYiub1V6/Ik/bty050IaIxKHxXfNzc2drNVq
Wm+TnKwRLbn00pE3f3n6d+6bt/q19//xzw+kXvnBQ1+7+cvXREW1uX2TKVqUceNGStKV9yy+paio
7M23Nr/55sBMdzJseMK8m2fk5Ixubk8HRNIhioh+Lrssc8FXZ7ldno8+2bdu3ebPPj9/156fP3Hf
rFmTut7mxjkPORpdLedn33TVggWzxozOaN+AESNSrrrqssWLb96x8/Pf/f5fIgWTek482KXfWzh9
+oSQ+pYk5fLLgw1YumShCPX++tf1e/YekgAAAAAg7Mk44BiffUn7yi+OlUn9o7Gxz/qGxMfHrPjV
ksysNCkMZGalrvjlEnEwv+vN4uKiv/+9r14yathTz7wi9cS1117x0JIFiYmm826ZmZm6/Ed3jBs7
4ulf9uwuLpAINb5155zJk8f16FqaKLVIAUT55JN9z65cXVdnl/qICIO+evus82521dTxY8dkLH94
1eEjxVJP3H33lxd946aQMKtDV+SMEeXX//f3f/37YwkAAAAAwpuMA47s7A6OtBcW9VfA0VcyM4f/
6pnvJSWZpTAg9u2f+vn90TGGbm4/Z840q9X2/Iv/7ub2N+ROfuLxezv766mqWmtdQ1yssXX8MXfu
tNTUhO9+f4V0sXzphikdphvHj5cfP15RUlopik4b7MySkmwePjxh7NgRrTcTCc6ll474r0d+V1TY
B++9Jx+/Nzd3cjc3jo01rnj2+3d/+6nqU3XdvMqPfvj12+Zf3+GfPG5vdU293e5ISIgVedbZ+h/+
4BspKfG//d0bEgAAAACEMbkGHNnZo0LGO7Q4dOiENBAaGhxr1nzYuiZrdHrOxNEhm+n0USHpxtGj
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
6p742beVKnl8gp777evTp08cNqzNcjY/fWzxd7//bHn5qa6ve/31V942/3oJAHAR6bTKy0bHXzEm
MefSpITYns0P1aFAU6ChttFaZa89ZaurstfXOSXSjCEtorHBJUpFcW3L5cjIiBiz3pRgiE00mBIN
hmit1NuldqINmplXpIkizhdbGvIOV+47VPnZF9UeL2vQAuh3gyfgkIJzDeyorLQ++cR9cXHRZyvH
jM74/e8e3vDejtWrNxw/UdHNmxLHt+fMvnrG9MujojQdblBWVnnqVK2ETjy36p+TrxxrjNa3rvzp
o3erlIoPN+7u7Fqjs9KffOLeljjpL6/85+67viz1p127CvbuPXzllW16i4h7/9lPF//8Fy93kXGI
pOCnjy4OWZ84zP3v//19xf9b0rrGbI753xVLH/vZi0WFZZ1da9asKx/9yV3iTGOj44MPdt9667US
AKB/KCIjxo4wXXFp4lXZw9JToi98+EljvbP2lN16yl53ylZ7qpEOGuiCeHuId4soUkHwokoVGZdo
jEswBEuiMUqnlnolIzlalFuvy/L4/PlF1XlHqvYdrjp+sl4CgP4RcU3mSGlwETufzzz14CUdLTJa
UlK5d++hPfuO1NbaGhrsdXWi2M7+NSsrbfz4UeMuHXn5ZZnDhid0dvs+c4G7AAAQAElEQVTHjpX/
/Z8frF+/PaT+G1+/MSH+3ESnWaPTcyaObr3B4SMnDh4I7UiyfcfnXQwTmHBZ5nXX5rSuueaaCcOH
J7au2bJ1f8XJ6rMXHU73n/78Vk8bU1petXbtJ2cvip38b905u/X2IQMchNff2BRoOpfEf7Bx96FD
J1pvMHVK9tO/eEATFfov4ptvfvLaPz842bbjwFVXjb/m6svmz7+u5eJ//vPpuxu2/27V8tbbVFfX
bdq0p3XNrt0FO3bmSxdgzOj03//24faNtNkcq1/b8Orq99pfZcFXZ9377Vv0+uDxtLz9R0OeWPGO
Chnh8tdXNyQkxM656arWlbfOu1bddrqvN/61qcl/7vn895uflJVVnb04+6arRmelnb146aUjLms7
Oubw4RMHD557Qa21De0b/61vzv3OffNCKp1O91//+u6bb20WD/lspTFad/VVl+Vef+U111zeUvPU
M39JSTbfs/iWLu60fbMxxKXGG+xOT13jwE8+R0s6aIlZb3d5w6YlvrrGge/HPlAtSYnXXzE2KWds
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
z0uemSveOdKxVx9a+UKB1K3GB9tvzl1005yJY7Izk5vbeWznurUvvHX6I3neD5c6efQ9yxbNm5is
tpfmbd24rlACEJ5qbe6X3/78ewtzWlcqlIqcGZnbNhRIuEgi6uudouh06sSk6Ng4bUTEhR4MV6mV
SSmxSckxNpurptpeV+fgyDAunEIRYTIbzGZ9Txc5Pq9Gu0tEG3W1jkH/PlUoI66YmRlSGQgEfr16
bxMfUuAMOfbgUGV99d6lRfs3vr5mc8akW2ff9mhyWr56pLFo85pVuzNm5M554N4HSn719NaGkKtZ
d7393BujVyxatHRn2RMbakzT5y+dY7ase+6F4P6nsoN7mX2TZ8M7T3w7vyZ50gPLvvbosuqKhzcF
d2vV2hnLlj45J7pwy4bf7LSYs6++55GZKUZVZ8GpITk12eDM27B2TYWUkXP51OmzH31csj68Nu/0
2AOVMWf2Qs/mlx57Lc+efOuSu+585K6KB59fJ3Yde3hHQeaJ9yw4sm7VyqeKvAZ1g82UvfzZpXOT
q/M2/fOlfF+WeHKWLjNLv3zkjUrLpjVP2Gc+sORa9a5/vrC+ea9YrZ26YNGtrWdq0CTnLpq8ZfUr
9z9WY5xy8/Ilix6z1yxZebSjQROdP4pgjnD3yuWTpfxtr64+WmMefcOSezNF1tBJ/w9D5swnn1qU
4zny7gtr8z3JU+fdtTw5RuOxnP6z2jzn8R8/NkNXvHPz8y+XStmTFs67b6VJWvLkHsuutSte1z26
ILlg9eo1+U7J4ygucnaxfUlL6qCJn7FoZt5bry15zCKZJIs9eqp4LOPmP5FcumXTey/sT71h9rUP
PW7OKTFnSflvvrx6Z/bVc+Ysesxq6TDM6vJ5UI776oMrl46XCnevey6/2Dx67ldmP/OU9pGHX9ti
aXsb9lKRXJiWLZrq+eS5lw+IXMBjLbUE0435K5+dnWU/8u4b7+XXmKfOmfngUw8aH37uhf3OgrdW
v5Sz7KH7F84rev71ItXUxYsWZNV/+MSajSU2w+pXnjfc9eDEmjUr38kTLbZX51ulbsxnIt7/89W7
1j797f0VBq2nROpu44OvUXRyutlTsv/V9aX2lFFTp0yau/RBg/1X4kPnOXfjnXy4DCPveWrpnek1
Ozb8c0uhlDVj9qOzzEZNvQQgLL376bEbr8rISm8zdVNSWmxaZnxpUbWEi8jh8Jw4Xq0uVyYkGeLN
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
3R6n0+Pz+mw2p71bkpfAnC+4RdLGG/JnZqnUffwON5usz63be7Zj2Bp9A7cTJQUcumnffX3tvIzA
6tLffbxUcNWvW7m27LJNInPnzVtSMiEvd1xyjOAym2r2fvDq6xV1chiqn/DkqytKLJuWP3WxN4f+
3h+8/tK0xldefPp9sySo0+9dsOKxe/Iz4rSC/VR1+VuvvbulJvhGo8tcsW7VfEvphqbURbNzMmLc
la+8uCrwkMuIxgmPrlq6cJpRtDVX7i3dUnvF3Ybix/5qmfxwg0awtlXvfPflAReWNe/BlY9Mz00O
Fla5e+2aD/Y09R26B/vvLCjJNcZo3dbGo6Vv/nH9TnMwCo4s/smzq+9qeWu7PX/2tLzkKMFq+vz9
ja+8ecwkXbi34eerq7IXzyuRX4LpaOnmdzfs7Mqed//DC6flZkTZqvevX7NpW92F/V61KjFr9mvr
HhS3byrTz5x/V5pB6z5VvXv9mndK5cfqMp9c9w+LAj/CpX+Uf4KCYC373WPPfNZEY2QAuM00tHau
fGXnz564N8MYe8Vd8jntXXNyDn/ZfOQrhh293Xk9vs4up7z0XFWrwyO0Gm2EWhshRkSo5UUUNb2H
abw9ud1ep0NyOt2BxeF2OCR6nYQIlTps6j3jMiYm9Xlv5ZHTP9/wucPlFQAMBVW6PkFQCMl2tqHa
JOZOGWP59Je/en/r9vKKuoFjE8wAABAASURBVC4xq/C+6aqj2z+rOOsTxKiJ35lREHmmbNsnO8rq
bVHG/JJZM/UNpV+cddjsjtRvzL/XcHZv+SFLcDhoMXbG9x9aEHf897/bfbRTMN77vV+9NCf17KGt
G//nwzp76rRvLpqfav7iq6PyxmJC4f3fvHNiRp7q2O9X//aXm8srG8xnbZePKa3L/NuX/+7hHEfl
9v/eXNqszZvzg/nj4qNctaW7A6f9omH+83//wvzkzkO7/+NPuyucsYX3z5+bbtq/t7XzGoWpcx96
/FdP3q039RTmTr1n1l/O0NV+dqhJzi1Uuin3fzPfW711e6PFK4jp05/7f387N+7Mnvc//K9P6r3j
Cu778+nGxor9DfJbpiajeOacKeOmZNo/eW3d87/eVa2dsOh78+5UHfzkyy7p3L1j87+RJtXs3VJa
F3jsgmmZ6VPuK9RUb9tZetSVelfx/Dzb/k97Bs7oryqVPvO++6dMzEpRHdrxyuqNb+3vHFey4C/z
bRWfNpy12VpOdoyaPMXY8xP8qKz0s7o6E+/owMgUGyVKHq/Tfev/xKnkKpX4bm0lDpdnZ3nj1OxR
ifFRve8dlRIXlxhlOtHu5ztnnOfz+SW31+FwW63O9nb72bO206c7LeZua6fDbndL8u+0zy/nHb1H
eBl53G6PvdvV2eGwmG1nTF0nWyynTV0WS3dXl9NulyTJy99NiNDFRhTff8fo1L5PuN77pG7NWxXu
4RzVVX63d3t9TikE/t2JpJIrxUSKHq/PEQKVXFPv0cFDlqK6qNjMlV8cLbS5BVtL5d7qpp4uKpdu
IHXteW3dnvPXtry9O3/5qldm35Ovry41OWr37G96YMGcEuOWuhZbsMFFybQ4c83+SpP83pNasnSG
vrH06ac2lQVGhvhsW2nLmleXPrw4Z8/q6nNDRbia31qzactVhjI13lUyP9u++6W1/7Q92LJj+4Ha
nz/7VOG5e/V3zX20OK5xy5rla44Fnu398rLaFa89tmBRbvXaqv4KE9OnPbz0DrH6neVP7agJtMT4
rLSs67WXSx6eXVr2x9OXt3uIzF+8oFBXv27lmo3BIrdsP2Z5ddXCpSV5X7xbea5Dn/3z13+/fmeg
QtPrvxeNf//MvHmFW35bauq511395tpgmxFhW5Ujed3Su7OOPb/y98F7yyuthtcfKShM311X4+m/
qnNHq6705dc/CzRRadq5fmNe/vIZM7N211R5mmrqm2zuwos/QQDA7Uv+0vKX/17xV3+WO/POtN73
pmQYZj0YWbGrtqONITnQN/k03uXyBIaTON/KQwjOUhERqdZqNRERmnOXEWrFTUzr9/ndHq9b8rjd
XjmwkBMNeSWwBNd9TN6qBGnjDdOKs/rsWuX1+tb+Z+XHZY0CgCE10oZu0mVNffiRkuLccYGeID1c
7my9utTksdVVlzUtWHxXQfbGFvmE3zitIN/QVlbaYJLkHGHc3Vkay86q2vPjXkpNRz9vcj+em5eh
r+6Z7MPVVFXZdLXRmCKzCzMN1uaymvP9VqTO6rJmV6Hh3L3Fecmu+nXb6s8/vaepqqJJWpJfaBCr
WvopzJg1Ld9gr3kz2JklyFZXXtlUMr9wnPHt002XvXJDfq5Ba7qkSFvznirzkgcm5KarK2t6DoVc
Yef5Cs1yhdbizMKsyHMBh7Ve3r7nXslmPmUT0puqz6c7HoupyyZkZujlo+rR91tVz5OZahpMF+41
mW1CmlEvf0HXJQAAcAn5BPX1tw9+fdz8t4sma3qdBsTER31r4eRjB1oPf9Xk54wOA+Pz+e3dbnm5
9EaVKtCyQ60OD16q5EuVOrCillc08o2BFfnemzPMh8/n83p8cn4hX3o8gfXAas9KYOmJM/iNVzA5
ZZsyIzNzkrHPe23d0osbPjtUx0hDwNAbUQGHaMxb8fMnSoSvS3d+8GGj2WRx64oXrJitEcTg3TbT
x6X1ix+Rg9TtlTVRhSUTYk6Vl1YFTrlFMVInuG2WSyem89hsbsEYq5cfG7jVLdm6bFdrcSBqRJ1G
kByXbOCxWbokwdBzr06+Vzvu8fX/9vjljzul0wSevp/C9JGiEJX/5Es7n7z8kbWx4pU1ROl1Gpcc
JVxSpMtsd2mjknXnsx6bw2K7mNHYbA5JiNKJ8r3BTwCX1i8JkiS/ZId08Ra3oNWIwb0OoCp34OEX
n0zeaeCx544lAACX+++99YdPmJ//4T2JCVd2VwkLD8/JT03OSKjYVdtpsQvAdfF6/V5voCnENbcM
Dw/81qnCw+T/By4D5PUwVc+KTCVfBq8GVsLDwgKtLbw+v3wpZyuB/wYE1i/e4g2ses+FFyQXI1yc
PqpA/jzfV+c7WX1Lx09/8xlDigLDZEQFHLrc6YXJnWX/9PuXdva0FFDn5y/QXrzf0/RFRc3SpcUl
aZsk45ysqMadFT0tFCRJPtXXGPVxotByblsxMlkvZxZ220DOyANZgDsQc1ySOoi6yAv32ixuwdX8
3mvvll02M6rb1tTTyuHqhVkcNsFet3njW5WXvQnKmUhgcNBLQw65VJug1RsMonC+64cmJjlK63IH
khohmHHoIvU6+Sd+LuPQ6eScQn6BbmGQrlEVAACDV9/S+X9+UfrM39w9JWtU73tj9dHfWjTlWFXL
kcqTjMqBYRXo/eHzBYMQRgnD4ISFCxPvTMuZmnq1sW+3fFr3xpZDjP8KDJ+R1UVFEiT5fP7CGbs+
rXhamqC9OAa71FT9cY39qbtmlgiGLNG0pbS5J3CQLM21JiFv2vQ8ffWe4E269LzCdI216tgp2+U5
Qt8ctZUN5tmZ+VmxpU1dgXN8MTY73xhz4d491afmFWToOte/39Ln9NZXK8xSU15tLshL15x6vaKu
/+xA6qpu6hRK8oqzPqis8px7+XcZBcv+apPnXMChTSvMjdtSF+yHIhryCtNizMfK6uSQIlIYjP6r
usbRktzWQDSjvvZBBQDcZmx299P/uucv5038q7mTeo9nJn+ZPvEb6cax+i931Xa18+UngNASmxBZ
MHuCnMb2ea/N4X7lD+XlNSYBwHAaUQGHramq1jajePE9+TW7a3XjFi7/wZLsy7eQzJWlx6xPFzy+
UHDVbv+47vzHI0vzpo3lhU/PWLHKpNvWYhMNxUsXZEtH39oYHAhzAOfipr2l2xavenjVDy3Sxvfq
hLzFS58sSRSEtnNPX7V1/d68F5b9w5uF+0v3HKu1CPq8aXOmRVa+9tv1VY5+CpNM1RverFrz5F+/
/sa0bduqqk12wZhTXDxBLP3N029fPsio1FW2eWvlXUsXrlp66s0Kk6ROn//g/OTOz9dur7zYbCQq
/5EfrBBKy+QCCkuWFUdVb9xeNvi32f6rutajHU1Nndp7CxbNM5dZPHK0VFnTpZ/3+JtP59Wt/dmq
K14UAOA24/cLf9x25OCxtqf+1/Te3VVk8QbdrO9OPfxl87GDJwW+BAUQAuRANmfamJz81PCrzOBT
29T+8zc+p1sKcBOMqIBDajqwdvV/rnhs3ivv/YVWcJ+q3P3q5tRHH7js45Gpan+ledpMg7uutLzp
YmsKT9P2362ymVc8VvLkS3FawX6qev/LT727pWbAb0O2hg3PrBVWLV340k8fFgRrbfmWjVXzH0o9
X1lX6ep/sdUuWbawYPGKb2rlDU4dLdu7e3eT45qF1b3/m+WWkhWPzCxZNm2RfIPVVLl3/3tVXb2D
AFvN7p+stC9bvuDRn8yI0bqtjUe3/dMf1+80X3wyc9Xm7fbCx55YFBN4ns83rn3lzb5blFxLf1Vd
qwVHV9mbv39L9935y59YpBWsZb977JnPCDUAAJf6+njb4//88d/91TdmTB3T+175FCLvrowxmYby
XcdsnU4BAG4dXVxEQckEOXu92gZbdtW+8f7XXh+JLHAzhBVlZQoY+SKLf/Ls6rsann/8wqSwADC8
UhN1NofU0X3rM0wq6aMSQ7TN6Q6ZSjwd3a4+752ZP+b/LMnXRfUdnns9vpqKxrqvT9GUA8DNp1KF
TbwzLWtyytUabpg7HP9vY0XVsbPCrTPGEG13edptLuFWG6OPtktUcpkUfbRT8lhCoJL++f3+3v1G
Q9ZImyYWAACMGLsrT1bXm5/6/l2TsxJ736tSh0++OzN9QtKBvXXm09fVJBEArsuYcYbJd4+NjNZe
bYNd5U2/3lwlhwsCgJuIgAMAAIQuc6fzH177dNG3sn+wIE9Uq3pvEKePmvnAlFMnzIfKGru76LEC
YHjpYiPu/GaWwRh7tQ3MHY4/fPD1l0fOkG4ANx8Bx23CsWf1M/cKAAAoUdh7n9R98bVp5V/m39HX
JLKy5LEGY7q+vsZ0+Mtmt8RJBYChp1aHT/pG2vg7Uq42C6zso88bfvPOoQSdVgBwKxBwAAAABWht
s/39a3u+c3fGow/cEdNXs3D5lGP8Hcnp2YlHqk4e/7rV7xMAYEiEhYVlTkya+I00baTmattcOuIG
AQdwqxBwAAAAxfjo88bPD53639+dMqsgvc8NNFrN5MKx4yYZv/7iRGuDRQCAGzMm05A7PV0XH3m1
DTwe7/u7j2/cdtgpeQUAtxQBBwAAUJKubumVtyo++vzEyu/daRzV99SM0bERhXMmWs5Yq/bWd5q7
BQAYPEOSbvI9mQmjYvrZ5mDd2df+o7K1jXGOgZBAwAEAAJTnYF3bsn/++Lvfylr87ZyoiL4bjetH
x8z+7pTmuravv2h02m/9nLgAlCImPuKOu8YaM/T9bHO2w/7Gu4f2VJ0UAIQMAg4AAKBIbo9v08fH
/qes8a8X5M0pHNv3RmFhadmj5OXsyY6aiibLGb5lBdCfiCgxd3paevbofkYSdbu9735a96fth11u
BvsBQgsBBwAAULB2q+uXf/xqyyd1yxZPyxuXeLXNRo2J/+aY+NPNcszR2NFGpxUAV4qK0eZMHZM2
YZRKpbraNn6/f09ly5sffH3G4hAAhB4CDgAAoHj1rV0/fnX3jKkpf/PAZGNi9NU2S0qLlxdTc/vh
iiZiDgA94gzRE/PHJGcY+mm1Iauub1v39oGGk50CgFBFwAEAAEaI/Qdav/ja9GfF47737ZzYq0/T
aExLkBdacwAYPSZ+wrSUUSnx/W92orXzdx9Ul9eYBAChjYADAACMHB6vb8sndf/z+YnFcyYs+fbE
frY815qj0VJfc+p0C1/JAreX9OxRE6aNiYmP6n8zc6fjD/9d83FZowBACQg4AADASGN3en6/tWbr
nvqH75tUUpChUoVfbUtjhl5ebB2O+sOmpqOn3QwZCIxoEVHiuFzj2IlJ2khN/1vaHO63Pz4qB6aS
h7cFQDEIOAAAwMhk7nS++h+Vb39c++jCO+6enNLPlrr4yCn3ZOYVZDQdO3O8+pS1g+EDgZFm1Ji4
cZOMyRkJYeHh/W9ps0vvf3r8vU/qup1uAYCiEHAAAICR7ORZ289++3l2Wvz35k4svCM5LOyqgwiq
1OGZuUZ5aTvVVV9zqrXB4vf7BQC6usK6AAAQAElEQVRKplaHp08YPS7PeM3eKDJrt2vLp3VbPjlu
d3kEAApEwAEAAEa+2uYOOebIMMY+WJI9566M/jdOTI6VF6fd1VBzuuHIaZeDb3EB5dHFRYzPS07L
Hq0RVdfcuNPqeu+T2vd3H3dKXgGAYhFwAACA20WjqeuXG7/89/+ueXB29ty7x0Zo+/sgFBGlnTQ9
PSc/tbXBXF9zynzaJgAIeWFhQnKGflyucdSY+IFs397lfGdn7da9xyWG4AGUj4ADAADcXto6HP/f
Owc3bqv5zt2Z9xdlGkfp+tk4XBWemjVKXjrMtvpqU8vxs14P/VaAUCRq1ZmTksZOSorSRQxk+2ON
lv/eU/9pZYubYUSBkYKAAwAA3I66HZ53d9W+u+vY9FzjguLx35iU1M/wHLJ4g+7OmVmT7xrbeOz0
8RqT3eoSAIQG/WhdZq4xdVxiuCr8mhtLHu+eypP/vef40cZ2AcDIQsABAABuZ2EVNaflZdr4xKI7
x8zMT9NFi/1srYlQZ00ZkzU5xXza2lJ/tqXOLDEYIXCLRMdGpI1PTM1KHMgAorIzlu5t+xo+3N9g
szOwDjAyEXAAAAAE+q1s/PDIb9499K3p6QuKx41L7bf3fliYwRgrL1PuHtd2qrOlvu1kvcUtkXQA
N0NktJiWNSp1vCHOoBvI9n6/v+roma1768u+PsXMSMDIRsABAABwjuTxffT5CXnJzdTfXzy+aGqK
Wt3f/Ath4WGjxsTLy9QZvjOtnSePt7WeMHsYqhAYBhGRmjHjE1PHJ+pHxwzwId1OqbSs+YPdx1vb
GCQYuC0QcAAAAFyppsEiL3E67X1FmfNnZBriI/vfPlwVbkxLkJdp3nFnmjtbjp891WjxevmyGLhR
Gq0qbdwoOdpINMYI/Q6Uc6nGU51b99TvLG9i2lfgtkLAAQAA0LdOm+s/dhzZ9D9H75mS8mfF46Zk
jbrmQ1QqVfJYvbx43F5Tk6XleNvp5g6fj6QDGByNqErJ1KeOGzUqJTYs/NpDh/bwen2fHWzdurf+
UF2bAOD2Q8ABAADQH6/Pv7fqpLykG2MWzBw/a3p6pPban6DUGlXq+FHy4pY8pxotJ+Wko6XTzwAA
QL/U6vCUsYYx4wyjU+MHMiXKBe1dzn1VLdv2nThh6hIA3K4IOAAAAAakyWT9t01Vb7x3qPCO5OI7
U78xKUnsd4SOHhpRnZ49Wl4kp7v1hKWlvu1sa6dA0AFcQqUKN2YkpI5LTEpLUKkHkWvY7NLnh1p3
f9VSefRMsj7azqxGwO2NgAMAAGAQnJL3069a5CVSq5oxJaU4PzU/Z7R6AEmHGKEZOzFJXuSk4+zJ
ztMnO860dDi6JQG4XcXpo0alxo9OiU9MjlEN4I/oArvDXfb1qT1VJysOmxjsBsAFYUVZmQIAAENt
bHCUe7f31k8nEaFRe30+KqGS/mk1Kp/Pf32VRGrVd04aXXBHysSMhEE1qpfZOhxngknH2VOdTL+C
24E2UpM0Jn5UatzoMfERUeKgHuuSvAePnamoMR2qPevplWvcyF/x0KISKhnWSixWp+Mmjp7r9/vD
Bjy+7y1HwAEAGBYZo2PcHp/TfetbC8dGiZKbSi6vJFKUQuSnM7IqiY7UFN5hLJycMnGsITx8cB8H
/T6/5YxVTjrOtHa2n7EyWAdGEpU6LNEYOzqQa8TH6aOFQZLc3gPHzpQdOvXVkdPyvyxX20z+K5bP
FR1SSLyfUAmVDF8ldqfH6Sbg6BtdVAAAw8Lr89td7o4QaH4fpdVQyZWViOpQqsTT0e0SbrUhqcRi
dTXvrHt7Z12cTjszf0xxfmruOMMAPxeGhYcZjLHyMkk+nZM8bSc7Ay07TnZ2dzkFQJH8cYnRSSnx
o1Pj9cYYlWoQPVB6uN3eL4+c2VvV8tnB1oHM9hoZ/Ctut9369xMq6aMSjdouUcllIjRqp+SxhEAl
IwkBBwAAwBDrtLk+2FMvLwkx2pnfSJuZnzpxrH7gDxdFdUqmQV7kdXuXMzBax8mOsyc73TexTTJw
fSKixKTU+NFjAj1QxEiNMHgej7eq9uzurwK5hvxNtQAAA6awgGPv7teFkeXemY8JvK4b88yz64Wb
5dPdlfLlN2fmCyNLz+sCAAy5dqtryyd18pIYH/nNb6TKSUdWWsKgniEqNiIz1pg5yej3+dvbbIGk
o7nDfMbGjLMIHWp1eGJK3KgxcUljEmISIoXr4vX6Dtae3VPVsq+q1eZwCwAweLTgAAAAGHZtHY7/
Kq2VF0NcRP7EpPyc0dMmjIqPiRj4M4SFh+lHx8jLxPw0r8fbae5uP9vd0WZrP2uzdjqYdxY3U3h4
WJwhOj4xOiFRFz9KF5sQFRZ+nV30TWdtXx07U3XsbNWRM91Ocg0AN4SAAwAA4OYxdzo/LmuUF0Hw
j0uJm5YTCDvyxhu04iA+lanUKn1SrLz0XPW4PR1t3YHlrLW9rdsm5x2CYgaEgyKEhYXF6qMSRsmh
hk4ONeT1wU4YdClrt+uAnGgcO/NlzekzHQ4BAIYIAQcAAMAtEVbf2iUv7+yq1ajDc8cZ8ieMnpYz
Ois1frBfhqs16sTkOHnpueqW5LzD1nG2uz3YvsNuZQQ7DF6YEBcfGTcqRg41golGtEp9/YmGEBwx
9PAJS+WRM3KuUdvcThcrAMNBYQFHz8gOIw+vS1kYsQIAMLTcHp/8hba8CFurJ6TGZaYm5IzVy2FH
kj5KGDyNqB6VEi8vPVclp7ujLRB2dJwNLPYQmD0HIckfEx+ZkBgTF0w04gzRas2g5z3praG1o+ro
maqjZw/WnZXcPgEAhhMtOAAAAEKI3eEpO3Rqx+cn5PXU0bppwWYdk7NH6a5rQgqZGKEZnRqYqrPn
ak/eYW23Wzsd1g6HvOJioorbkkYTHmuIjk2I0sVHxgcG1NANSaIha+9yVtSYvjpy+kDt2U4bgRqA
m4eAAwAAIES1nLHJy9a99WFhQnpSbM7YhJwM/YT0hIzkWNX1joBwRd4hBCMPOemwdTq65Mt2u3xp
tzoZxWPkiU8MxBkxCZFx+sBKpE4rDJ0jJ8w19ea65o6jjRaT2S4AwK1AwAEAABDq/H6h0dQlLx99
3ihfFTXhORkJ2Wn6iWMTJozVj4q/np4sF8iRh8EoL7GX3thpDgxWag3mHbYOR6eFU1aFiYmP1MVG
xI/WxSVEy6GGLu46Z2+9mhOtnXUtHbWN7e2djpoGS7uNoV4A3HoEHAAAAAojuX2H6szy0nM1TidO
yjTIkUdOhj47Tf5q/jo7s1wqzhAtLxeu+n1+u80V6NjSEezYEujeYne7vAJuNW2kJjo2IjpGGx0T
EdWzEhsZGaURwoa4DU6H1XnkRHttU/vRRsvRExa761zPpjGX/J4AwK1FwAEAAKBsnTbp80On5CV4
zZ9hjM3O0Mt5x8QM/Y10ZrlUWHhY4Cw6NsKYcfFGSfI4bS6nXXLYJHu3JK84u12Obslhd0lOso8h
FhYuROvkH4EcZEQGLmMjowJZhlatGa7P8y7JU9fScUyOMxoDocYZC/O5Agh1BBwAAAAjSVijySov
H5cFO7Oow7PTEyYE8w55Ga0fyi/bRVEt6tWxfT2n1+OT8w57t8sp5x3nLs+vONwCU4T2wS9GaCIi
RW2kOiJK1EaJEREabVTwlsClRhsx9I0yrqzA728+bb2QaDSc7PTxkwKgKAQcAAAAI5bk8VXXm+Wl
52qcTpTzjvSk2LQkXWpSTLoxVhclCsNApQ7vafHR572S5HFLXrfL7XF5AyuS2+3ySi75xp7bPe7g
uhRY93o8I6ExiEYTrtFqNKJKo1XJmYUcYYgR6shoUYwUIyODQUbUUA75OUAdVmeTydps6mo5EwjF
5GjDQbcjAEpGwAEAAHC76LRJFTWn5eXCLfE6bZoxJi0pZszomAxjbKpRd4NDlg5EoOmHqBYGPIuH
5HSfCz6kYPDhCqx73F6v1+fz+DzypdcXXPcHVt2Ba/LtXq8/cOnzDdNYIaJWLacVohxbaFWa4CvS
yLcEIozz6z33iioxYghGRblx3U6pvqWrvrn9hMnacjowZm23gxmCAYwoBBwAAAC3rw6bq6POdaiu
7cItEaJKzjvSkmInjdWP1kcmGXRyAiLcUnJAcOMZgdfjC+Yd3mAC4u9JRuTbw8OEsCAhXF4JD5cv
AzcIgir8/F3By/CercJU6iEY02S4SW6vydxtauuWX8Pxlo665o761k75qgAAIxoBBwAAAC5ySt7a
5g55OdZgtjk9Hd0uVXhYcmJ0oEtLUkyqMTY9STdmdExUaLRKGDg5mJAXzcj69Ov3+80djtMW+ylz
9+lAomE3mW1ytGHpYtJWALcjAg4AAAD0x+vzt5yxycv5iVoCYqI1iXFRhviIxLhIQ1xkYnyEIT4q
cBkXOUzjetzmHC6PHF6cNttPt3XLcYZb8jWf7jrW0uH2+AQAQBABBwAAAAbN2u22dnc2tHb2vkvU
hI9OiNTHRY0K5h2GhGACEghBIuNjtGHDPBWIQvl8/k6bq73L2W4NXgZWnBevWp1XjJcxxhBtd3pI
NwDgUgQcAAAAGEqS29dyplte+rw3TifGRAWXaPlSo4vWBtc1sYEbtbooTeCqThMdMXKagbgkj8MV
WOxOt5xTyEGGpcvZ0eW0yOFFp6Pd5gqs06kEAG4YAQcAAABunk6bJC8D2fJCFDLWGKNRq8LU4ZdG
IaIYrlGFq1WBkTXU4WFqtSpwGbyqUYVpxaH5lCunEl6PT/L63B5fYMJav+D2eB2SV760Oz0O57nY
wuHyOlzu7uBVm11ySd7AXU63Xb7qcAsAgJuCgAMAAACh6EIU0mV1yWlCe/f1tHGI1KpUcg4SHq5R
n4tC5KxEFQhEAuGI3+/vSS7cPRGGV77q9XgCl1JfvT96OoZcXyUAgOFGwAEAAIARy+HyCoJXAADc
BhQwjzcAAAAAAED/CDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAo
HgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfA
AQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAA
AAAAAMUj4AAAAAAAAIpHwAEAAAAAABQvrCgrUwAAYKiNHR0jX7q9PuFWi9CovT4flVBJ/7Qalc/n
pxIqoRIqoRIqCfFKLFanQ/IKN4vf7w8LCxMUQi0AADAM/HK64fE53R7hVtOowyUquaISFZVQicIq
kd9PHFQSspV4fQ6JSqiESm5SJX6/gKsh4AAADAuvz293uTu6JeFWi9JqqOTKSkR1KFXi6eh2Cbca
lYRyJZHBStqpJJQrsVEJlfRbiUZtl6jkMhEatVPyWEKgkpGEMTgAAAAAAIDiEXAAAAAAAADFI+AA
AAAAAACKR8ABAAAAAAAUj4ADAAAAAAAouH66vgAAEABJREFUHgEHAAAAAABQPAIOAAAAAACgeAQc
AAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAiqcWAAAAMILFJBXOvX/+vIK8zPTkRFHo
MtUePV67b9d77++rMbsvbiamLX3j9ceniJc/WLKebGo60VxbLm+/v8589b2I0bmzFixa+K38yenJ
saKry9R0qPzjLe9s2dVsk67YMmnxr19fWaATBMvHP3rkn3Z1X/FM+rnPvPmLWQZBsO77xSM/+sgU
fPjo+57947P3xAQ3OLX9Hx97br/lsqeNLnz29TWLjYJg2/3jR57e0R584ZOe/PfXFmVespXLZm5t
ajp6ePfOT/bsOmyShGERPOAlswvyc4IHXD6GbRZL6/HK7e+8tfnAVXaqyV255rVHc7WBdan6V48t
f7P52tXpRhfO/85w70gcO3X+4vvvK5qalanXCjZzw/HKfTu2bNxV2eoWACDEEHAAAACMVJqsB554
5qkF2bGX3BZrzC6Ql6L7fmSp3PDz59cdsPR3givGjMnKk5eiWYt+ZKp869cvv7q/qdf2Ysr0Zf/y
7JIpugu3aOW9FC2QlyXl//HSP75R1ioMoeQZC4pTyrecGPwJtlZnyMyVl/x5f76yq+7DV19d//5h
y1DGHH0dcPkYJhrlJWNKUV7iY8tfPW7r/TjRmD89S3v+SlbR1PSNzXX9FabJmPv4sifmjYsZ1h1F
5y790QsrZyVrL9wiH8Cpc+Rl8fc+/sXPX3m7r10AwK1DwAEAADAiabIe+vGa5wJNIWTWhgNlFTXV
R45LMePzpuTmTZmakajPnZymEw5Yrnyg5fMNv95y0GaIifBqE2NTMvJmFM2cqBcEY/7Dz74grVr+
6uHLTmsNU5f98qdLJgabfrTVfb6vvOzgacOUosKiguxEwVDwly/9i/DkE29UWoUhEzv1vlnp2948
PuBowvTxL35d2qYzThyfPTY9O2dS9hidEJt133Ov5U158ScvftI0NBmHnG78ePXPZiUHr5w/4M2B
A14wKX9ybnKsIIpin48UM6fenRO4y9UlaWNFbU5RXsqOuqsmOIEdPfn3s0YP74406Q/9ePWPi4K/
P9Kp8n179h1oFNLyZxcVTzFqtelznlstSsv/6f3TAgCEDAIOAACAEUiXs2Dlyp50w1a54flLWmp8
skUI9iiZ98NHi/o8s7eZysv37O9ONUTbnJ6Obpew7g/FP16zenG6/LDsBx4s3Pzz0ostMjRZ876/
MJhuuI7819NPrCvr6cby9tYNhqkr3lizKFPQTlmwdO5H1W83D11TCTFv4Xfy3l430NDEZak9WL7n
kFvYca7m9Fnff+anf5kXK2QsfGLFweNPD0VtYs7clU/1pBtXHHBhy5vy3Qn5i78/X+hzPxrj5KJg
s4qm0reP5z86Kzl2UvEU/bYTp6Wr72j0cO/IMPXhR3vSDcvnP1t14RBtefO3WQ/99LXnCmIE/cxH
H8zft65FAIBQwSCjAAAAI46YVLzse/nBjhKNbz3//Ku9+qFI3TXvv/r0c7sG1HhBai/b8IfdbcH1
xKnFOQkX74rJmvPA1GAPBkvZxncqLxmkQzIf2LRhXzCC0OUvLMqKEYaEtaEu8JyZRfOnJwjXyd20
643n/3HHqcC6/m75LN0g3CgxoWTZ988d8M19HvD2yo2vvrSxz24j+vzZkwKH5+SBPdt3VQeOsy5v
1iS9eI0dtbz74vDtyFi0oHhMYMV1ZMeGHZcGQO66HX/YdiS4mjnrBn4KADD0CDgAAABGGjGzaFGR
PrDWVb5pc43lKptJ0kCHsZDajle29pzk6gwG3YUzYt3YqYU9o3i2HdhWcWVDAFPFjspgLKLNKchL
0QhDwXbwoz0N8n+NxYsL0kXhupkq3ik9Eqx3TCAruYFnCpAP+H3nDviB965+wPt+bMqk4smB4UvM
h8prGw6XHQw8OiYwjka/O7Id2vbekeHakZggBx/BSEqq2/5J3RUtZax1H++vC67p84rGxwkAECoI
OAAAAEYYjXFyQc9IktZDO8qGZrYLSXL10dhDlzLJGNyRq/XwqbZej2lrru6JRbRpeWN1wpCQmrZt
OeCSz8ynzy3OvIHQxGoqqzAF1/R5NxSVBJzv+hE84A2DO+D6nKLgoKS22n3HLZKtet/xQJ6QOLV4
ckI/O+qu2fll47DtSKvPTgnGKIKl8UTv+VjcpoPHzeeeMys+WgCAEEHAAQAAMMKIGVPSeia+MB3t
NUvr9dHqM2J6EgrLKfOFXhEa/cSknq4ntlZTX60JbKa2nq4SuuQU/Q2GCOe5G3ftqOySS5o654Gs
G0hNus1Hm3uaJuhzxhtvqLjo5ClpPcfB0tA8uGlZxITs2VMDXWRcx8uOyg91mw6VN7mEnsYR+qvv
qKOppWPYdiTGJKX3NOtwWRrb+tiNHF1ZAo8VtInjRw1RcgUAN46AAwAAYGQRdfqUnpNOm7lhSGZB
1aTPerBkYnD1ZHnpwe4Le4oxnDu7tVnbpd57kiSLuSfgEPVjdEMUcAhSa/mW/YHGF9mz7r+R4TNs
bZae4rQxSTFa4fqJOmPiuQN+arAHPGZ88eRAvOA6Wl4ZbGsjtR6oDPTBEZKnF2Ubrrqjs80dw7kj
fUxPjuLqtlj7aCciWc8dOiFGFz9UP1cAuGEEHAAAACOMqIvpOemUbFbhBgMOXcqk+SufXfOz4IQs
rqb3Xv7DJSOJiqL23Nmt1PeEJpLgurCtZshOhKX2ys37GoXg8BlFSdf9tJJ0PpMRdTeWvlw44PJx
kAZ1wPU5RfnBsTxNBw+Yeo6h1VR5qCmwMmZqcU701XbktkmD6qAyuB1pz08ze/EYXU6SXOd+svLP
dWhGVwGAG8c0sQAAACOLVmc4lzvIJ6eXnp5qcleuee3R3EsaK0i1G5Y/9urxy89h0xet27Ko17Na
D36w9sXfbjvaffEmURAv5gJ9n9e7LmQIN9JEohfb0Y8+PLjg8Sm6wgeK0re/U3edKc754uTz+Rsp
TyvGiOcP+OAqic6ePTU4s6ypcl/T+XlPumv3HT61OD1ZSM8vStftP2y76TsSxQs/2Kvu5nwBGhpw
AAgdtOAAAAAYWVw28/lv1+UIQhgKroZdG169PN0Qrvh6v+8dXWwK4HIPyWAg51ib9mw5YJWfv+A7
90257lEuzxcnxzAu4fq5LrTbEMVBHe+Y9MLp6YGVtgNlJy4eW9vRfbXBEVszps9Ij7kFO7rkB3vV
3ZwvwC0N5c8VAG4ILTgAAABGGEk+Dw6emopiTOA/589A3U1b1j19MFpOPfSzvv/UwqyrPNzy+YZf
bzloM8TEqgzZk2eXzJmi12bOWvnrJMMTP1lfcVnGEdxRwFXOt0VBe6Gm6zgP7uchbtP+D8raCuYk
ZhU/MOmtg4eFwbvYTkGy3dhQrJLN1XPAhZ4mFgN8Ml3OjPzgJLvmg+W1l8xBI7UdLztqm5moEzKn
5o/V1Bxy996RRjeIniGD3tHFhjdXSVIuNHlxSXZhSKbpAYAhQMABAAAwskg2U6tFEIyBuUsy9aLQ
fuF823bicNkJ+b+arJQ/dwnCVbpl2Ezl5Xv2d6caom3Off/15ltbHvnpSz+aGqPNXfzU98p++Ebl
xeE2JKv1XLcGMSa6rxNhUXdu7hXJdvJihjDArKP/VhVS64Ftu5rmLE5PLlpQmHLYIgyamKjvKc7V
1my+kRYcks3SKh8HXeCAT5QP+OmBvT5NelFBsFmFYJj97Nvlz/axiTZr5vT0zYfO9yG6ZEejxseL
QqswINexI4vVGvz90EbrtHKQ0ivC0OrOJRxWS7dNAIAQQRcVAACAEUZqPNjcc8JuHJt2w5OXdFdu
/MXanYEAQTvxz5c9NP6SWUHdliPnZ1pNSe9jGlhRl35+PpfGExemF5Ek14UEoN/ipP6bfXRXb/mo
Wn6diQX3FaUP/lVenHLVdKL5xiab6ZYPeM9xMOZMGuiMszHG/Onp1xr6Q8yaPfWS13ZxR6OyckYP
244k6+mmnoYeWn12Sh+70aWMNwaf0WU+fpaAA0DIoAUHAADACOM2HSqvcxXkaYWY6bPyU/ZtO3Fj
nQik03vW/6ly+hP5sWLeoz8s2fWPW84/oeXE4SbXLHlH2sxJyYlC3eVNCsTEtLye0+Ou5uqGi/mG
xdrfQBLi+XE7bG3t/ccOtqO7Pqz4Xl6RLv+B73x+QhgcQ1ZJz7AUgqn64rib18l0aJ98wPPl4zC2
KD/zg7qj1z7gYsrUu3MCL9R15IO1G/ZdmbCIxpLHfzQnM/CEeZc84YUdiemFkzO2ftV+7ZYn17Mj
q6n6qEmYaJSTq4yxcmJzxTC0GuOU8T0Ty1qOHu+ghwqAkEELDgAAgJFGatj3XkXwnD22YMnCLJ1w
o2xHd2za1XTuCRfnXnhCqfVAZUNwLXHq/OlXzthqnD43PzGw4jqxr7r14kAS5obTwfNyXfJEY6/a
opNzkoINK2yWhmu1q5BOl20pD8xaO7FoTs7gXmV60YPFwWEphIZ9pQfbhRsjH/AP9wV7ycROXbQ4
V3/tR2iMk4t65rNp2v9R6Y6KPbsuX3bs2lLRc8DHF0++2Djm4o50k+cvmjhsOwpMsBKcDljMmvet
vJjLnzIma86MngFcLHI21CkAQKgg4AAAABhxpNN71v0h0H1DELOXrnx0VsKVTSUGMUJlj+6yjVuD
TyhkPPC9krHnH25t+nj7geDN+pkrf3jx9sDAlt9ZtrKoJ6qo3FLedDGrcFuO1pmCa9kPfL8k57JK
dJNnLX2g5+TZVH3i2kN/miq27gkkLPrszIEHHJr0WX/zzFNFwTYIlt1vvVNpFm6U1B5o5NIVWM1Y
vHLZ3KReBzwhf+nKp5ee7+Aj6vNnTwrGDqbq8j7bj3Q3nosYdHmzJ12ScFzcUep3/8/w7chyaEfZ
ycCKduKfr1g29WKSIkYXLlu5cGJwvWHXthvOhgBgCNFFBQAAYASyHfrg5VenrvlxkUGbteRXG4vL
d2x6v9xklQTRmD/7OyXzcrXC4EgNu97a9eDqecZAI46Hc/e8eCDYkMBd9/4fti1csyhTEBJnPfPv
acU7Pqk8YjNMKSicVZQdG9jCdeSDjTuaL40qLBVbN+2b+1SRTkgseGrTxvt27qusOHxKSMsrKigs
yurp+2De986HB7uvXZa55sNdNfMz+305Wn32lILixMD8I7qxBSULZ919Pg1p3PLr9e+fvqHxN86z
Hf3g1VcnrXlulkFIv+8XGwsf3rFp874mq6gfOz5vSm7e9KkZsULjWx/1bCymTCqeHKyh7XDlie6r
PGF5ddfcmbFCTM6svMRPTK2X7ehXz82KF9KGb0dS64FNG8qLnyuIkTOyh1e/nrNvz77yRmF8flFR
cUHP+BuW3RsC2dAogwAAIYKAAwAAYERy12188SeuHz3z47kZWjG5YMHKggVXbGE9+MGGLU0DPb2X
2ivf2lo964d5WiFj7veK36o5NxKH+cD6F3+b8a/Sjb0AAAufSURBVMsf5stxRmzWzMVZMy99VFv5
+hf/cMnEKz1P1bztxRezf/nTRRNFQdDnzV4gL5cX9h8vvfjRwCpz1235qOah3PzYfrYxzvnxT+dc
cZuraferL7+y+bBlSOKNnkre/sUqyfbMUwvkZMcwZe7jU+ZevoFkazs3aqo+51z6Yz162bytl20t
RxJHbTML5BhIDikSSlvbL93RS6Jr2RPzxsUM347k6OpXr0xZ/cLCdDknSS6YtaRg1qUPatz8i7Xb
Tw/ZwQOAoUDAAQAAMFK5a95+eemOPxU/8J2SWQV5OenJsT09ECy1+3Z9uHnrtn3NtsGcoQZG4tj3
4Auz9Zc34hBsFX9a9ReHFy77/pJ5U5MvNKXoaqrc8c6GdVv77AAitVa88r8eKZ1XVFw0NS9nfHqm
McZlO9VwvPZoXXXFJ6XbD5sGXJjUuu+9iu/nzx7AeBRBrra6yn0fbd7wQdmJIR8eUw4FXn1k158K
594/f15BXmZ6cmLwgLsstRW73tvwp20VwWFTxYS82VOD7R6kpn1Xf6WSpfpQk6sgVytnQEXj9Tsq
LpkK1924Y93K0v+cUPydYdyRdLr0H5c37vveo4/OnXlxuA/JfGTftvW/fWvXaaZPARBqwoqyMgUA
AIZaaqLO5pA6um/913tU0kclhmib0x0ylXg6uq89EwSV3M6VjDFE252edioJ2UpcnnYblVBJv5Xo
o+0SlVwmRR/tlDyWEKikf36/PywsTFAIBhkFAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAA
AABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAA
FC+sKCtTAABgqI0dHSNfur0+4VaL0Ki9Ph+VUEn/tBqVz+enEiqhEiqhEioJ8UosVqdD8go3i9/v
DwsLExRCLQAAMAz8crrh8TndHuFW06jDJSq5ohIVlVCJwiqR308cVBKylXh9DolKqIRKblIlfr+A
qyHgAAAMC6/Pb3e5O7ol4VaL0mqo5MpKRHUoVeLp6HYJtxqVhHIlkcFK2qkklCuxUQmV9FuJRm2X
qOQyERq1U/JYQqCSkYSAAwAwLPw++X9CKJDrCJHvOkKoEn+ofP8TrCQkSvFRSS+hU4lchY9KLhda
lYTG233ovJ9QSW8+gUqu5A++zWJoMQYHAGBYqMLDvKHx7zaV9EYlvVFJb1TSG5X0RiW9UUlvVNJb
6FTSP2WNwaFK1ycIAAAMtdDpIEolvVFJb1TSG5X0RiW9UUlvVNIblfSmoKE0FBRwME0sAAAAAABQ
PAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+A
AwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAA
AAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAA
AIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACg
eAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4B
BwAAAAAAUDy1AAC4/fj9fgEAAAAYQQg4AOB2FBYWJgAAAAAjCF1UAAAAAACA4hFwAAAAAAAAxSPg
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
xSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEI
OAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4A
AAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAA
AAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAA
ikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIR
cAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFC8/x8AAP//H+SvFQAA
AAZJREFUAwBewEODo/pL4wAAAABJRU5ErkJggg==
```

## File: `reference/390x844-demo.png`
SHA-256: `b4c48ac59ad5499e60c707a96bc2f352374733e4ff1aa739ee571f6ab26947d2`

```base64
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
JgSUb+9+AAAAAElFTkSuQmCC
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
