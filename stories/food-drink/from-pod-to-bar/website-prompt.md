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

## File: `src/motion.ts`
SHA-256: `3ee9ad26c6ec7f0af8f218af4345d6fbabae231dd36a4027c267754bc726daba`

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

let pending = 0;
function schedule() {
  if (pending) return;
  pending = requestAnimationFrame(() => {
    pending = 0;
    apply();
  });
}

const root = document.getElementById('root')!;
new MutationObserver(schedule).observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-progress'] });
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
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
qdyuk2ygAAAAAElFTkSuQmCC
```

## File: `reference/1440x900-scene.png`
SHA-256: `acb60be21cc696cd3379caae81e0203b1953c6b0d9938b4922469c25fda664ca`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdCWCT9eH/8afN1aTp
lfRIoQdHy1VEqhyKgEqdAtMhbrBN/E1xOmUbuA38bep+U/ebuv2F3zbYpu7QuYmb6IaoEzxABeSW
AtpytFB6QNMj6ZE0aa7m/03LUdKDtrQ0T/t+7buYfPsk+eZJWvJ8nu+hvC5juAQAAAAAACBn4RIA
AAAAAIDMEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAA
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
AQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8AB
AAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAA
AAAA2SPgAABAAgAAgNwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAA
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
AwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAA
AAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAA
AIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAg
ewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4B
BwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEA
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
WCe1s8d8yzlj+ZK7TObdmw/kWb1qU9bC2SZXyYFCc5uX5q7Y/NLWuc/OfvRxz4uvH7SqjZnZWdmG
E88/+V5u4b5Xtlz/xJyFjz2gejO3XjJkLVw8Xl2w+ZUtgazBuue9F/dkPbZ4yRNR6zfmefRpI7Kn
DndvfHnlJsvu19/JnbJo3vJF5S/tM7uVaXPumJNct2v1plyr5LaX7i7xPDQ9J2fjXzdajTMWLVwW
mKKl86ETqnGLFi1zbw5MpTk158FsVd7aTbubd681f+du67ScB+bn2d/ZbTflLJo/L0t17pPgtpaa
pWlZ82bOkcrsbkdxflGJ1VJilbKnzJwzS2d2eyyFJ/I7fV/an1NmlvOVh3/5/IFufK3svJ3t8VoK
zO4Fo+bOm2TPdQZWUcm/yFGK9cA7z2/PevLBn7w0dcfmbccKxL7KmnjTRG3umj8/f4BTuMDAd6TI
etuMC2rik6PFUbTE6f3QE+i4MSw+QteTjhsut/dUibWujj/sGCDCw8KMCSLaiFapLumop8HuKiu1
hubKuJHRmrZrxB4p6uIJVWCgkVvAIUKD/K2PPGS564H5c6bk3HXmy5bHUpC38em/vrKlzNobf3bc
hVsff0xasfTWFc9fr5E85bs3P7d50r1TpB4o2fTX5epFjy2+48kc8XenOnfDpm3q26baHV08B+62
Hlv98C8LHlh41/Sch3Jmi1danpe3e+PO9maL9Ba+9ael1pxli2fmPDgxsMqGzZy7fcebzROUWves
f/oF1YMLlr0RGJlSl7dx3XPmW+9tmZrSXVdQ4sgaN+mu6bONGo+l+MTu51e/8lbzOhqdPKZbshZY
3ONG5Dww+a4olctSmrtl7aNrd+S298KsB9Yvf9iybOn8h564PvBmlZtLDuwNdL9x129bterR4oUP
Llj0pGiYq7pg+2sr1mw5s56r27Lxyf9zP3Dng1+7/8lF4qmri81l75oD/7C4A58Bx4NLb7v3kWlR
Go+t+OjGJ159fkvz9Kjuio2r/pq89LYHX/z9w+KLWvGB11dvnvrAtZ3tZcuB1zc5pj7w3dujAi9w
19rVK18620nBeuz5J9eql9+6bPU0jeQo2Pz2i5tzHjo73az4KP52jWnJgtkrntZpJPO6Zb9cfaDo
lVXrDA/ccu8T06IkT97z/7v01YpO3pde02k721Wyfd3K1++8d9Y9z4g9b9nxyJKXizt/Cnf95md+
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
5g0FEoCQ9e6nJ26+Jj0z7YKRjUmpsakZ8aWF1RIuI4fDfbKoWn1KmZCkjzfqwxWXfG48LCwqWiuK
z9tktdotVTZnIx060H1hUmyMVkQb0dHasF5duKepyS/St8qKOqejFwZqycK4yenaNn213tl+vLCs
VgJwlhx7cKgyv3bfssIDm19ftzV90u2z73jUlJqnHh5VuHXdmr3pM3LmPHjfgyW/enp7fdDdrHve
Xv3GqJWLFi3bXfbEJoth+vxlc4zmDaufDxx/Ktt5ltm3uDe988S38yymSQ8u//qjy6vLH94SOKxV
a2csX/bknOiCbZt+u9tszLr23kdmJkepOuoZpjelmPTO3E3r15VL6dlXTp0++9HHJevD63PPjD1Q
RWXPXuje+uJjr+baTbcvvfuuR+4uX/LcBnHo2M0nCjBOvHfB0Q1rVj1V6NGr622GrBXPLptrqs7d
8tqLed5MsXOWLTdKv3zkjQrzlnVP2Gc+uPR69Z7Xnt/YfFSs1k5dsOj21jM1aEw5iyZvW/vyA49Z
oqbcumLposfslqWrjrU3aKLjVxHIEe5ZtWKylLfjlbXHLMZRNy29L0NkDR30/9BnzHzyqUXZ7qPv
Pr8+z22aOu/uFaYYjdt85sdq45zHf/zYDF3x7q3PvVQqZU1aOO/+VQZp6ZP7zHvWr3xd9+gCU/7a
tevynJLbUVzo7GT7kpbUQRM/Y9HM3LdeXfqYWTJIZnv0VPFaxs1/wlS6bct7zx9IuWn29Q89bswu
MWZKeW++tHZ31rVz5ix6zGpuN8zqdD8ox31tyapl46WCvRtW5xUbR839yuxnntI+8vCr28wXPoa9
VCQXhuWLpro/Wf3SQZELuK2l5kC6MX/Vs7Mz7UfffeO9PItx6pyZS55aEvXw6ucPOPPfWvti9vKH
Hlg4r/C51wtVUxcvWpBZ9+ET6zaX2PRrX35Of/eSiZZ1q97JFS22V+dZpS7MZyI+//PVe9Y//e0D
5Xqtu0TqauMD71G0Kc3oLjnwysZSe/KIqVMmzV22RG//lfilc59/8A5+ufTD731q2V1pll2bXttW
IGXOmP3oLGOUpk4CEKLCfvPq/tUPz1IoLug1MOHa4RVlNe7GgTkAPpS53d5TpbXm03XGeH1iYnSv
rEahUIYnJEaL4nS6a2scdTUNJB3oCp1ObTTqYw06pbI3h6IIXo/PUm2rqrR5BtO0uDHGyIys4EmO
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
2qPr3D1DXMAfCDfKcChfWqervd1utUjnztlaznQ0n25rMdusVrut0+VwyLLHxxXy0JQ+3nTXgtzo
WH3Xh5Sf23V//MuW0uPCIFN+2yu/aZUETLjVhlAl0VTSZyr6FaqqLiqSpeLzY4WSR5CaKvZWNYS7
qFy+g9y555UNey7c2/rW7vyVa16ee1e+sarU7KzZs7/h3kXzSlK21jZJoQYXJdMTLNX7K8xKPJFW
snyWsb70icc2lwVHhvh0e2nT2nXLH1ias+fFqvNDRbgb31y7ees1hjJNmVmycIJj9wvrf7wj1LJj
x8Ganzz1WOH5R40z5z9UnFC/de3KtceDr/ZeeVnNqlceXrQkt2p9ZU+FiRnTH1h+h1j19srHdlYH
W2J8WlrW+cpLJQ/MLS37fcuV7R6i85cuKjSc3LB67aZQkVt3HLeuW7N4eUne5+9UnB+xyPHZa799
9eNghebXfium/MuTCxYUbn291Bx+1FP1xvpQmxFhe6UzdcPyO7OPP7P6t6FHyytsptceLCjM2F1b
7e25qvNnq7b0pdc+DTZRafj41U15+Stnzc7eXV3pbag+2SB5Ci99BwEAtzXlwuw/3z5cVWf9pyVT
un7wbkiI/qvFU44fbD76l0a/n2s49Iryo+Kwe5Tl8o1KxqHRRGq1kaFbjXKr0QZXtMqKTtkYXFEe
vTnDfPj9fp/X7/H6lFuvN7geXA2vBBefx+P1ePwCVCsyMmLarKyxk1O6fVSyyz/+z/1HTjEeHTDw
htvY1IbsaQ88WFKcOy7YEyTM7Zlg1JaavVJtVVnDoqUzCyZsalIu+FOmF+SbWstK68yykiOMuzNb
Z/24subC7xm54dhnDZ5HcvMyjVXhyT7cDZUVDdcabjp6QmGWydZYVn2h34rcUVXW6C40nX+0OC/V
fXLD9pMXXt7bUHmgQV6WX2gSK5t6KCwle3q+yVH9RqgzS4hUW17RULKwcFzKWy0NV3zlpvxck958
WZFS455Ky7J7J+ZmaCuqw6dCqbDjQoUWpUJbcVZhdvT5gMN2Utk//KgsWc5IQkZD1YV0x2s1d0pC
VqZROateY49VhV/MXF1nvvio2SIJ6SnGGEHoFAAA6OJPe08eOWV55nt3JSdd3ZA7IjIyJz9tdJax
vPR4h9UhADfE5wv4fD65F5+URkYGf+o0kRHK/8HbIGU9QhNeUWiU29Dd4Eqk8rlmwB/w+QPKrZKt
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
AABJRU5ErkJggg==
```

## File: `reference/390x844-demo.png`
SHA-256: `06db2eff788c890b424dba3d2273d3640a067fbada005b276483ed50a75fb89c`

```base64
iVBORw0KGgoAAAANSUhEUgAAAYYAAANMCAIAAADXDp1JAAAQAElEQVR4nOydC1wTV9r/B0gmkAuX
BIFwvwiigBakIooiWnAVuqIttlq3vGX1FbcV33ppbW21tfWytbZbbVfcWvqna22rXYu7oBWKiGAR
l4sKKILcLwlIwiUhkAmX/5kkIHdIBBn1+X6mNiRzZs6cOec3z3nOmfPQZtnbYgAAANRAFwMAAKAM
IEkAAFAIkCQAACgESBIAABQCJAkAAAoBkgQAAIUASQIAgEKAJAEAQCFAkgAAoBAgSQAAUAiQJAAA
KARIEgAAFAIkCQAACgGSBAAAhQBJAgCAQtCs2foYAAAANQArCQAACgGSBAAAhQBJAgCAQoAkAQBA
IUCSAACgECBJAABQCJAkAAAoBEgSAAAUAiQJAAAKAZIEAACFAEkCAIBCgCQBAEAhQJIAAKAQIEkA
AFAIkCQAACgESBIAABQCJAkAAAoBkgQAAIUASQIAgEKAJAEAQCFAkgAAoBAgSQAAUAiQJAAAKARI
EgAAFAIkCQAACgGSBAAAhQBJAgCAQoAkAQBAIUCSAACgECBJAABQCJAkAAAoBEgSAAAUAiQJAAAK
AZIEAACFAEkCAIBC0DDNoZtM2fAnz+fs9DFx/bl/ZsVWdii/1p3mPe3FeVYedky8pTnvv3e/ThRW
d4z5oDT2ixvmLZPceueksH7YnXQ9VvgfWMjp+xVx7+a2ryvKMPaLf/H/Hzs98qs2WVVNQ3Ji/rmS
DgV5WP//mSo7//e0v5d00E0s3oqa44vV/PVIdlrjsKcxnvbM0f+1Nen9u03w+eH/JjcO+l7101//
myzBAAAYF/RczHgaJcBoBktXz3vFhVZb0aTDN53tQi/9b51SevBnFjq6yhvvVre2s7jPeNjM0K2/
UtyuGNtRja2dNgTo3/jP3cuNXcPv1Y11dGNtrdVt+o6mdKKmJiX//u3bddnV8nZdfMaz9s8YE4W5
tRVdbFdH3jOWiv/+VyzqIBokBnNnmzvrN1/LbzWfO+tPHgYV6Tkn8+QjZExPD9PvUrTrcyzZunWF
5Vdy6m6WSUQdmF5XZydGNNR3mVgxDdrEGf+tzbsj/G+JtKkLAwBgXNDYSqJzTBdOpSPb5JOva0yC
F+xdaLbQjnHtrhzD5Fd+/j1ZaRaxLKce2DbD2o5tQmtsHZOhxPBYaGVSU3qhYpS960sqvi7BjN31
57oyW0tKvz7X2Nr3Z4X0SsKtCx1mb22d48thmxlgdyUoCTqszf94OC9zxUx8uXhLzbmMltYRz9Ja
L4w9V++1wmy2ue7dK7f/fledq9bG+z+fu083sdn7jCmrvvbUudKysZuBAACMAY19SSyuIWrqjY1d
1u5mLHGbFGOYmdHpyp8UHb37sFHvprFeJh1bi6WbWSx3wvIyaqrHo4WzTNjmBhhR31jdpvy7Q3rl
Uk0jZrRinedCLlb139JrjRgAANREYysJN9BnIXtB32RFMK+1BDV6PRaXjiM96tnB2GnqWy/bmohr
Pr/U2DSmQ+q6ets7tAk+KZSPsZc3LHTT/30v5H+Rg6mm/Kt/VfWaMPWFpb9VWIUhT1Ob4N8Zza0Y
AAAURWMriWhTkE1aUvPxvpSvCzsxrFMhURA9v9JNLF9fN8MVE5/78eaVxjG5WOgc3jJPRnVGxd12
7KFpLyxsqEO6yWWy+n7d0ZL8e70Uw+ryyzMawfEDANRFY0lStElbFZiJGfIT0Uzs2Gysq1GsNm7Q
eNbrG7x96fX/7x/XvkajXWM6nq61u5MHJrqQLx0H4wX5ks5d/ySugTAwW7HAxLjPL9J2pRK1dTys
IQYAwESisSS11tdn13biU93f+svct9B4fFvDlQplh4vGXvHy7OfMscaadutnp/1lhdsG336iMDT6
7Od8TaSF5dnj5d9RdJXeKL4ixsw9HX1NtJx1xTKzCF/hvmIaA+Vv2sIZf1lsOU0fAwDgEaB5o+2Q
/vzzrSsVCnM7LkvccP7H/CsqNaHRzTjktCCTqbbPzXNavtBp2bMmJqO5qszsHOdyJdcyxuh1Ggtd
ConoQoaYMOD/caERS6tDIHPvuYX2s83JyzF3tV++2MraAAMA4BGgE+zugk0WNINlry1Yq8h/52Rt
NYymAwCg3ezt8Ts5nSi59/8K60GPAABQMalWEgAAQH/gtVsAACgESBIAABQCJAkAAAoBkgQAAIUA
SQIAgEKAJAEAQCFAkgAAoBAgSQAAUAiQJAAAKARIEgAAFAIkCQAACgGSBAAAhQBJAgCAQoAkAQBA
IUCSAACgECBJAABQCG1WlWTOfPHgJ0ush/5RUfbTJzu/rYZAIJMC3XHB3r+tnYb3+aruysH/++E6
RNOkLCzzgMhX1/lbKAoz/nkk7upDLbFqMGfbrp2BvD7fKO7G7Nt9uu4xao9aLXRL1NXcqcLYdAw3
sDY3Un8nFtaTYY9ayqplGDA8dHPnpaGzrJBq1BVfTLhZrnGsKAOXwAUBrqjatdWkXrp4q6VfbSNa
akqqWOStMbQ2Z2LA8Dz0jRgfjF0XvBToaII+zVyyKvBa7rcP034UTVVVZVUKOil0FiY49jiijSTJ
CtP++mYa1u+ZLCv49ujBJDEYR6NCN3cLWqm0McVG+amatwQ63cp/6VJvJmmQSrOQJPX9UVF988s3
b6IPzNkvfrZviRkGDMvD3ohxglB09ERmVRCtiodrQR1Fp49vO42uzTBgz57N3o/lM2lSwwEAwFOP
7M7F4zG8df7mitJLJxMepx7WBAGSBACTiqKt4PQ375zGABUw4gYAAIUASQIAgEJMTMeNZf3a33Y9
b9P3q6qzb31y8laHseuslauD/WbamLAVrXVVZXeK089fShkwbNQD09p58UtLA2Zam5kYsZATnWiu
rqquKS3KvXwz/VadTJlmiGFvccbBN7+7LuXOCVwc4O/mYsMzYdMJqagGDUakXvopofj+sP11mpXv
wpWBsxxseGbmPHTGVjSMWCeqL72d8suV6yOMzppYB4Qu9ptuPcWaZ81lYoSsvk5YX1VXVnjz+u8F
BaqEg8uE670t1ntbny8aL0fvPHxzuOxNCdz42bZn+oQUpzu8tOunl/rsQZSefevzk4Udw1za4pdW
L/R0Qtclqy+pLivMSvklY6SL0ro0+jJSTZj90rqQOTPJgSF05LLsS2d/yrjRe1iW+fx1oavmuTig
cUOpqAzd9KRL8Zerm4YqHLq59Rz/BYt9XazMDY25TLKmkLdbiLJ6PSkrvbB/7dLmRoy1KEaYhDFl
5txVqxfPcbVAtVH9k6iujWfeN7R76+8nth7I7lcB6Ab2M2cFBHq7T0etgMnCUVpZY5WwBtWuWxmJ
ScU1k+SVnzgepS8JDRWFvf3Owp4JTXSWuaM72hYt8Iv5/ODpAWOfNJfQP78d+YxJz9+tYhGBBrad
3NDmE7gykhDdTf3lyyPZ9UMMe9ONXYPe37jSk/vgcDib5zAdbc94ep/66+G0osHzdMjpIX/eGGij
qk6oTtdLacZcCwe0TXfzCQ7KjTl+9JeywU3CeObizdvCPM17/pY2N2JMMxtHtLnP830+AiPqCi5G
f3cyS1FTUlqNMfvkU9FYJ2oleo+kuF/XMsKIi0JcV1YiNMb7jO9KRdWNfRJI62qkQ6XEDZ/ZuHHn
SseelsI0c3JBm0/g3P98ePxk9lDPA21LY2ygmrD2/Xd8ewcEWVwL98C17v4L/nPgy5MZLZj1rI37
Ihf3Fim6dzN90ebnG/vRgWs1/U5Kc3ntzb0vOT4QAaK5vhFlX3W7UVbDXvr91Gfojvc2XULDG/Hw
RcHizl/3583BjgMH5btahWVCOg3DTSzM2EOko5vP2vxJpJ/5g4ypWoGJjaOJqnatK/3P4W9OZjxR
I90TI0mtwsSjnxWw6BjbZeXGpdPI4kYyEbp13UKTuqLMrILcwhbc2mHOooXuZHEz3detWXWr3+N9
im/YVqUeNWb9cvzktdzeBx2L+0xgyJ8ifB1w3rSZDlPY2TW9w94zQw9+spTUO7bzqs3eZmxF9e+X
ElNv5haK6NbOnot8QwLd0AFNvFFjMDj4YWJBn8cL3cThpd1vrJpOjqxXXz715fFrPZqFHo8hGzcv
decaeUa8+Tbr84++LesjnTTUtN5+x1cpsqLMn878cr6gqE55FXQDl0XBGzcucWBjuLmbu6shPaM6
8eChxL75FN+Meeubq3XYGGnKjtudHddnfFdRlhA9hlmpTKvQP69aadNUciM/63ZBHWbsNCMg8Blr
1D5wx+cjg3Lf+vlGf4HWtjSGYriasNqbVVWQnnU7v1TGcnSb4+89DT0/cJvnI4ILqq65vPPnxSbN
ZVk3c7OK6jGei//ixdPJ6W9m88IiAosOnu/XAuls0ixCFuLFoz/H/17WazUwrR38Vob+KdjFbN7a
tzHZ7gPZai1T1I39RmhaFIqqm99+KEKPDbrrgoiXVA9UpttLkUsDbRRVRbm3CgpK2oxnzg1YpJyI
1F4csz2uoHWQqj44vYGx0iquzzoTE5ORW9qm6PneZZ7vynWhPjaOz7/zZ8V7X5681YY9KUyQldRR
c6u4hpR5uh+BTSO/sfBbZ1j2yycbH1TiaxfP31Y/BHDHOYEOZwuL1T/Rue7B3spHaFX66UvX+/ZE
WsU34r6732pwsF8Xpj+4kRkuvHTg6PHUnrpbl12enZ1y+cX39yxxQFbGzJUbI8p2Hy1u6jmd3+Y/
K6sdVn/5m4/6WewdNRlxBxtb3v8kbBpOn/bSq3+69cnxbPXtZ85c/MY2tR6lH/jsaGqfpqJoK0r6
+SMptnfPcNPcHxXm3i8FVqV8+F5MRq81lJbye+j7e5aiosBsvBfPTCxI7WMoaVsawzBkTTAoOvnJ
xgd28bWLqWXKY5L5eSnS2hjPOvyX765Wq39OTLpZ/s5bEaQKM90C3ayS0soHyrDi7snvYpL6jaDL
qssSo79pZb21bRHPZF5IyMzbo2V1EFoUhaKlKPs2+plJzFCo+tTm3s/7izKP7PqsV0nPZ6QXRn4U
6cYaYzbEGTGHL/Wbf49qV+qlo+jpQp7dcek67/Rdg8vkceURurer0k6e7vdQVdQVxF+uUn22dnWw
7r1FONNeZVETiiZiiCPV37lZJsVGoPH3uJ9+H2jNNt1K+ClVpD6d/9I51mo5Rj2vl+Yp5+CjJ21c
wWBXjqwkKz6rWfnRwm/lLCuVKwDV19VLVV6D1lsXz/4+hPHclJWWeGfya0pTRtxPGf16Z023rqQU
qm6FkYu3ed+2oWVpaETVpZMJ/frpspIbKbdUXzAdvC2KTsdfr+7zc2tdekJWvfIjbjPLwbzvsTrq
s9L+80vcL7+LhihoRUtBqsqssfBcZG2MacZ4FUXj72di+s0iRnKWln6r6m6JcGRHkKKxOiUh+ey3
l/KHeh9IVlJwvYQ8KsvV293myZnN8+gkqf7WzbKBd6CjvrBaXdomNlMGd6dxmzm+FoOnoCrqbsbs
/Wzv4UtFQwuTqCCpbAgnMXq2XL6hqtmoH+HnzSOrEN3QH8i3cgAAEABJREFULdBb7dSoullQNZTX
VtFSnlWt0kZ0+92UTYLp9EzATLUnouz3gpohlUchKrolxCYZUf7vZU0DvlO0lJWo1dnY3ILV25a0
LQ2NQHZTdevAY9ZUqfODScty7wzU99bS2+qHEJtnz+3rEcbuZ1z69vil4dztRKtMdSpjRxvjsZol
SsatKJoLMgbWRlSBj7+1/52D10aZMt5anfLtzyeThnvFRNHaqjwubu5i8+S8PPTIxLW5vFA0uGSJ
RiFqLWS/Gjd40DAIUUGh6Hkb9IBCJvFbH3FPxZzMKqjrUycUbeW3ioc9FSEqqhv6JrZWF5dJlyhd
iXQrVwtjet19Ns/dSf2aXmNVdf0wVaS1ToTySVZQtrW7jUFidZuJ4wxrde9fVNPbyR9IR9G3+1d9
i00mUmFR1eAOS0dTXQtqS+QVsOgPnu7algamAc01Q9WE1sY2dX7qqssHGQUKQtaEMqO8cayhjBG6
CdfF1cHB1cbexhqNuylHppQgH7bq/2wucvFgYx+fGq+ikFbnl7RgDwOdNsXJwcXRxsHJ2srGHI27
9RYAS+2eZxqzaOjLJ6Pr9sgkqa2xcSjLmmgjVDUR71PRFG25P8Xnzg5XDpnRHQLDPwoMJ+pKC7Ky
01NvZN4Sj+JSlbY0tg79zFRIW9BwjLJmk4My6KnZxOKa9Yzqmcxbu/frYW4rbtgzPMQ0NjGgYwpj
J576oYuG/Kg84kG0DDkYpHqdiiz4PnWArmVptGly/UPXBIzozVjfwa/eXzt6d8AG+IFZ3ICIP28M
dhztJVOmRm+hjltRDFP+Y2TgeO4w0Nla9J8pyiOTJNQANLgziuprh99TRGxbu9hJbZHi5o6ewWgL
2ywuTU9Nu5SQdWPYqTHDj6QTMkVPzcbZhjjZIpkPqirOs7bBRoOOHk2o5j14DhOKVuxhFpSYYFBh
EGPeWcvS0EiSR6kJGtUT9GAJeefNCG+VOSPK/SX+YkYZ6gPWNKrvyIgL6YzIeBWFRuXfnym+L77/
zhKVMd56J+NsXEZBSV11XYtqRh7yZgbt2RX5eL5bOwLU9YrJSrO//L/b8d6z/OZ5z/F1s+71NHEd
/VaiLST98GdHx3XtgepfPtl5fLRRbTUG2JOOJqUxaVj5h77Uo0eXDnxyPLVlIuzVySkKE4eQCLUe
EbfOfPThpaInblbkkFDbUY98RhnX0HYSo1nN9g1ZudjP26LHR8lDA7T1dUPOyKAPa8XidHrPo4+Q
tpB9RkImU/swkN009tJQtEoVvcdk4SghhQ2lsaNlaUwSdEOXeS7q+lByJTFrXPVosouCaTPLU22a
NecmZJU9HXqEPT7vuHXUZKcdf+/DPz3/9t6fep4WuGPAcgfjwfLDNjRhDV2H6GyeWY+kIcdkKznO
Kq7vcaayTAxZY+2SdzRViXqyYWj1pPTktS2NSQKVvIm629JYV9eobf9oSCa9KFgm5mpfFnJWqt+e
eiqgpCTRuXNWh762epb94FFbRcuNk9/E/K6aDIKxbCyGmGyC8+yHWVCRZe3soH7LRFFTKCT9joQw
t2c4nGXuYDasC5RmFfjqga/3HP5kzXylZ6Kx9LZ6+BfjWTka0IdL5bv4tc0vbnxttr1GI9CThbal
MUk8sHmRR29IDyLOYmpZ8JNdFPiDMypah1ZbOk71h4Y2UFKS2Lw5wUufX73AxWQoY0chK7tVp75H
xJAPD55noMOUwTeLfMnjGfX4iLQoPUs5uY6cZn1DPS/Pxm2O0zBOIpZNUKjvNBsLK6y6RvnmQZ/Z
fXSHeW5DT5NjWQSsC3s+eEnAdOYDHyfR88TD+1ydUoU3bg4NmW04ei1TXzVd/Z8SY9fZ6x5e+7Qt
jcmBkN2X9r5oxBuqedKsZlqbDJ98pBsxk146qUXRKm3pMcONzEyGuDa6ubWnDUjSo4TtEhA45Aww
upkTT/UIqS+srh9KlEy8g0NmDqxDxjODX/JXr5RenXqxd3Jd063Eny6rnocWSzcGzxliwNXAbXXo
Uif0ofl6ws2eV6XE6acv3lUKDWvm0lXzuINrh5X34gAylazg8oO5lAqiTf3Qw5m9rYjOtQkIXbo0
ePEc89HcFgpF7xQHFrv3GmlmvktXBS9ZusjB+OFWXNayNCYFhaisUD0TFXedO8dpYNHRHb1XBQ47
VDbqjWie1KJorSrqeYkaPWJdBj1iDdxWLvVkY08eVPYl0aetXPMn3wFWA83eP3SdSlnqMn5KGGoc
RFqUWWL4/DtvvLHcwUplMrDM52984+A+8gU3jHz/45fjMcUPJjQrWq4e/+as0uTBnZZs/fjPK2c/
0Be6uUPItjd2vuSCky86/fDT7w98qLJbl748nKF8kPL8tkVG+PdVJdRlC31js6+J8n2Cf/Z5/U3R
2PM4xc09p6uujmY2e6476lESVbmlo/po2+7fUb+IYObq5qC6QBOb+fPItld/53a5FHsotC2NyaCj
KOlSvup6ccc/7Y58zf9Bj9145oKte8JHaLSj34hJLQpF9e3/pKoF12zRn9/ftuDB7HA6d/7mN7YF
jz4x4XFEJ9jdBdMQpuuCzRsXWA0ToaTodOzxyx2eEa++5M2j4wZm5kaqx3ZrnbCRULQWXvzySHYN
ZjinZ4feIzTWCVsJRdOthKP/FHpGRUbMs1AnFAsbe4YbcBOemdKX3Hjr4vEj8X1fI+jzYnfG4b1Z
Lhv//Pz0Id5Fqf/9zGdHh1qcBN3miPCIlS4mDy6HzjLhmajrtOxuwjdfRt+uGWJxkgUbN4f5KE1o
QiyqV8/xVy18oahO+uavRwY8P5H3Ifz9baqXFWT1VS1ETynVJx3deeT26DPrTBxe2/2G6upUxa5e
3UJaELPnV/oLKwNs+q+8QXriZTUJ330WV6cwcVi37cU55kycxTNTty9lHjBZ+S/fHT3f8+aqtqUx
qFQf3Ogha0I9d0bEtlA3E3qfBTqa66vaCEKUG/PNt9kK++VrN65Ewks3sVHPTVVdsqIu45+HE280
YsazQ99+R7XGAKa+3roWDGUVnUxaeim1xT1Y1VtXrUCiuP/7D4fV736P7UZoVBQsh5XbXhyq/Ekv
dcHp2Jg+DyeU860Rs5BV++Daieb6ujai92axzIO2bY6c9yAIEiFtbiLoqjWh6rOS81kLF09X3kTV
MjXS4t9vGz07x6xfhBLVT4To+vFvHosFA7Qa3cTNrabbDPDl4VwLa9JzzFNYozvRwrJxcOjf60Jl
hKoUQRipHkfGg3YwQYWIHgiNhnjrzcS9H153neEX6Dt/prODjerIysKtKsosvZ2elHG9cKQZw4rG
29++ty83cPHSB0u4Cctu3UyJG3a5ONQRu3r88+txDn7L5/p5u9j3nJSoK7r+e1Zm6s3rhUMnbLqV
9te/ZNl7ey8N9HZztba24ZFLzZWUpWcV5aKE2YPnmnfUJH2zs+pGSDDaHxUCqbxEXWnm5cSTp2+P
aaZvYxm6uoLAhX7zZrg42ijzKau+lZV4Mu5ircNGJ0frfl0M1JjJgsVtyBcRFKjVOTpac/vuwDRT
3giFOf3BSwnalsZgRqkJdEMrdAn9bBkjMxv0lDKs4aL8KHBza+Sp6fuzuqaxbFjKJteUHffR/xUt
XRe81NtR9aoQi4XVlxQUFGbEn86utnnxYHBPOSgrGMvcAKVT3pSx3QiNigI3sBqm/FHTaOrvEqJz
zR2cLPq5/nDVtWOYufJmtdYlHthXExi8aqW3mw2plTibTq8SFhVWX0+6eDELC9jju1jlTmTzyDIk
2s0kHAebvnHcen7CDMqHdapRC22sJGrS10oiV5WcRLcrAADaAmtvAwBAIUCSAACgECBJAABQCJAk
AAAoxGPv3qZbz9q4LdilX4QS9XCvesLB0/N2EAA8/jz+S/bihlZONtb9piyrh3t7JhwAAPDY8ORM
AgAA4AkAfEkAAFAIkCQAACgESBIAABQCJAkAAAoBkgQAAIUASQIAgEKAJAEAQCFAkgAAoBAgSQAA
UAiQJAAAKARIEgAAFAIkCQAACqGFJNFcXnv3x1/3bJxtgI0fVoEb//nvcTgm03HWuo2L51gPv8IB
3fCZ0NB1/SJ3G8zZ9vHZU3+eb45RCBProNfGFmny0fFwBYVK/rU/H4g9fPbXY2d/3hhAqdIeEWP/
P3/z74/f8NWmcjIdZ2/85N1v/n0MXfXh1+ycfBe/Nr6hjx+X+jxmHv/FSfrDsvFeGuxgfCujbzyl
fuCG7oGLQ1pFKUllTRh1obMc/IIXs7CsS9ktT8aKT8zpc/+00pt162LMyaJ6sahIjD350A191oUt
dRRdOhmbWyVqqhJzXtrw/Oyq8vPZ5a3Y+PCY1Oex86RJEkBZcBMbY0yUm3AxPuMxiCY2ThgYmzOJ
qoT4X66Vkw8Wg2cwYBTGW5KQGbky7E+hsxy4dIwQlf1+Keb4pYLeOI6oM7JxzSplvC1CXFWQFBd9
8vb9oWyAKbNDt76z1Lr0l4MHEgsGhIFkceevXrp4pouLkwULVzRWleUmxJ1MKGtSYFbL3zgY5YaM
4sV7PltM7ir8z1uffNs3nB7LYePf3lpKRglde/Q/a9H/WrNid354U/Ujbj37tY1L/bxtWERV7ukf
jv9SpgrmhTqVBzfb5J68gvkv9HTisaqS9771cwHuHLIxLGSmjQl5LaXXT/8QHVfdG7KNbj7Sr/0v
x3z+utBV81wcUN0lg80VpMQlpBC+Bz8JI2PzvrTr5EtoJ8XdmH27T7c4BC4N8Xd2cVUVoLAoIz4m
5sHzFp30pc1rl860oEurCjIuXSxx2xjpkHtg35dqCaDZB4ZGrPN2IaMnyupvpcX0xuakG7j1Bgsj
mqsLi3OT4n9KqpMNc5NZjnM3bl48B10dIcxNOBV9srj3Jg594XTDgD17NnuTa36qbk3j5aPbDt5u
Gr4+0B0X7/1bKJ50Jt98gR86GlZ69q3PTxZiw14CNtZK0nNDLTJj0vDAxXOceOiSy36PO370WtGw
JYkNj4HLMDflQRQvbO1nqLIR5VfyuQu9DDGMtzn22GbsQXSv4WsL6oLt2jm76p9xLXOCvVENab0c
vfPwzQdNRqv6jCnjoUa8tpSszGThFMRH/xBPGWNcz8WMp2ESXZ7n/AB3vfJLV7MFA2qDgduGv+xa
69JecOXcz2m3Gg2nL1q0dKbiVnqJSEG2vZXvbf+zj15ZasLZhJv1uJ3vskXeRvcyrovbMczQyfs5
H3ZlKnlMK/8Xd7wTaJh76q8HUgpbBp2fbeEdOMtYVJz+6+WM8hbc3GVBkLeFIOd6aVtrS60As/ae
zrjzU2zMv66mJ2XfKL4v6VvSCqmwtonn7mHWeOXrv//7t0vX06+XlNd38ect9HO3c/e0wSp+v/Dr
7VbTWQuCPHgVWVkV8i5V3hY42jqbNaWe+tuhf1/MLRN0O0Ts/b9Ql46SdPJamtgufn9cNF16M7OQ
jHVLN5+x8eNhf+0H3XD+/23dtoRZnv7buf9cSkktFiqMWM2VRWFLm2gAABAASURBVKW1lQKGi7dd
e+aZ6JhLV1Izrt2ovU/oOy2eO9Pgfm7S5dSsslYDC/dFAT7csvSs++1dZO1c+/GWVS5tBUkX4lOr
8emLwwIdDA3kZalpykZLcwmN/CDKx6Qu/7fTSSklHRY+i0J92GXX82taMas/oJ+8OgvS/v3LbxeT
cu/UYTw9SXFxU/vAoqdbKQtq+kzL9sLfLybdFhlMnRO0cLpeXsaNlpEu/HbL/fKSSoLnOd1AdWuu
XC8TErwVw9cHPROHgD94THVyYlUlHv/45M+pt4uq2qyDh72EsVeSnhs61cHRoOY/Px09Gp9eazJn
5dI5PacerSQHFAlzuJsiaamvLKzDp3tYqCpbUtaN3MI6nuss09r//O3kL0nX01PyiqpaO6eMUFtU
Be443U5+/cQ3x2IvXS+sFYo6uh6uPhvPDH3/45Wz8Or0hIsX0+twe6/lf3TVK8i9VTeMr+PRMp5W
Et161qpARyTkH6mF/Nr1wo17ty1eOS/rsySxsffSkJlY7pHPDp5XxiBOyiqI2rXTP8Qv4Wh8aW9Z
0O0Dw3Zu9iZST3w03LLZjWW/7P2y54/sxNNpKz9+a1Wgm9nltJq66qJCsYIwqi+8fX3o3kFHTWFZ
jVTh2Vpd8Htv/GiV21KW/+1RlE/0XUq2CP880s3f2fj37N4nUlPWGfUzvI6GzA8/G1H6gU+Opiqf
LUkFRe+8tXHlUvfU7643osYfOvyv/bODG7o4GbbeOhUTfU2dmQz1I67oTnUToWBVFeVm9JpXLdeP
H7/ekzQxLi1l45vv+/u6cW9frcOmeC8OcJJlHlZfApZ0o2zPrkjvB7dm5Wo3+p1fdr+XqLQFrqVn
t3z08eKV/pdyT7dYTbeg12X9dDSuJ3u3r2IjoCg6ebTnJt5Al7Y5cKnn+W+u1o144aXFuYUtrURb
762Z4h82en2oyzh+NE1pJrfQrWdHDHsJdYqxV5KeXetTf46OU0biTor7aeaMzd7e9ibFNxpHKclB
hTHCTREXZBV5ShXYg8pmwGnswKQt5bdu94Q+pbmNXltkBSdjT/aJ3N0Hzeszbu63brEDURD9XnSi
spxTUos2/i1y6eoZKXcosVD9eEqS8XQ3F7YsP/uBfVh/J6tc+ozLbBvjy21W3i4mRPUvvdGKFW1F
vxc1Bs6a42p4sVTl6jSwCv7z+97W9QnRn8UM3aFT5dnKd+FLKxe4OVqY9AZurjOfwsZqGjHtkVbn
3lHfdYW4qqhaNsecjCvfk43msowy9WeWhedMC7zqysXeWN4KcX5GmcLbwdPR4Hohb6Rfs/sLJdFS
VNLy/KLQN7YZpiRlpQ8RrbsfaDxx1brFc1wdrLk94yuEwsGEdrWO7uDtYNLnEtBJC7LKCG916Gpj
p2fcubKik+g5rk4nK8nKr1q82NvB7Jes+jtCRaB3xDsKq6Rr6ZfL7o9cL4nq3Ac3UVyUVd06j7y0
q1JNLhzd69HrA1Z/62ZZzz0d8RLqBrWlUStJc/ktobq0FbL7dS2YN88M9fkbDQaVZAu6RsJ72M7E
8DdlDEbHyHUpW/mNtDrzllhjrRimPjeZu8xxpTf+npZbpc6eorHs+q0Wv9nP2HOzaygQI3ocJYnG
YhnQsbZWseJBOHVFWyuB4WwDnE5nsWiYVNbY+uA+Ea2yVoLOIsOKKKsgbuTibYRLb/yUVDRCqzCe
GYLcTMYlGdcT0mqqRfUEes6sfZ5Lx7GHg2jr260iyPww+/7aJO35GTdgsemY+ZKPfljS/xDN5Pcj
/4r1b5mKlqtHP8Pqwl5auTJy0cqIuqLrl69cPJ9dMFTNQN2iiD2RflhBemp8SpWovrGDNS84wh+d
Ef2Gypc28BIa23r/wk3QrWG6R+37Kar/QUsM6VhH+flvPlIEr1u38E/bFv5pszA/NeNiQtrVwmGc
0P1vYmtrG4EZsHANL3ws9QFTtEofpBrxEgYyeiUhyJrZB7LfieO0oUqyo7UR6cXQkjTSTRkLoxSa
MhNES6sWxssw9ZmOzohjJosijy8asL+QRY35JuMoSR2trUiMDEy4pDCpSoNONzTGMYJoIxSKVlT5
2IZm6H5j6lrIMjFC3rWaXi8qIUw/ehFbvTZiT7jiw9iU0iEfMjQr/1kORFH04VOJatesuVnooy1L
dLNJeboZE5NR369ao15JC0YYjvTrYFrFV789fvVbzNhxxpxA35CV67fadOw8cHPwgC7L1dvTvDn3
wHdfpqqOQ3ObGayu+QpUvh1k/e5TEso23JPlxrZWTFb2y6lfbvWTBqJVWE/eqraipJ93J/1MN7Ge
4z938cqQba681rd+uDGk1ck2NOl3Ew1Y6DlEKEYplgGMpT6odhzrJfTlISqJuiRpeN+SZA07I2mk
mzIWRim08Zz6p0IhbWmVYo2FZ2IShP2KjWgpo4CJhI1vx621qriaeMbF38H4slhp5tCsvL0d2Irq
QmGTog2/I2wNdJkzkxdfquz50w1d/J1NsJb06gcPc4X4ZsyHbdieP2/cE44Np0qEgsBkip56zHRy
m+9Ex3oaj4L8lTZSnSAU5OMRPQwxra9TeD2rKmSl+RRpWXz2YFNi5F+Hpan0dmKMiOU66yUbBxMc
SZJM+eDuk00CXV0H2fhVmNigMS8Mr1L+0VZ2q6wx0NlzOjelWmmu07lu3mjITp2BpsKsIrG3iw29
Hg0GDf/IVTRWX42LazJ38wy2sDah3WgcqvxxdF7eRfVN5LrNc8DFt3NL20YrlgG03R+xPgy+O2O8
BDUjVpKRM0aWpL+Dm5NhenWLKmP2My2Gnds40k0ZjEIhVRDonvZeXquWtaVPBjSrzwpkiZfK1tlY
Y6WXrlNDgwagtSQZmM10mYM/qBroYVV0L+uX1AVbA8M2R9BR3xgzmRGyzo1ekvxLKlnnajISLgU6
PL/u1QgiMbdRwXJdvG6eUf3lHxLv9LsTiuqbxz/8BqnS5j3h9A9jEweqUkfNrbKmYN+QYOf8mDJ8
uvdLm0On9VEgorG6HvN1CV4QgFUjZyrp/Bs4HNNWU92C+85eGihC2UD7FxRqahZ3lMXFpXhvfn7f
HpfL165mlzUSBg6+6Gkp+ungD9frRv61/5FMnDfuDrOqu309u6heSkdDsyHT6U1JReiBqWgUVzdi
bt4LFhca1BOKptKysqqbZVJfn5W+KYVXylgOSyPDn3d6cKT7v19KCZ21amP4Ojo568LYe/FLM5m9
3SVFXcFPJ2+8HxV+8O+zUpJuFtW1YebOc3xd8NRvDia0zYnauMq8LvfyzaJGBeqJhARaEOhcw7pC
6C7IkiUu5SrP8qeZ9Ls/XcytG7VYBh5ljPWhl5EuIW6Ae3uUSjIyypJ8c9XmPzcRpy6WYi6hayMX
oV6baMidW0e8KYPoaCoVKtguAcGzW5Gt1yoqulOnUaENhYb1WSG+FJMw/+OwbV9Z+yVdyy0UtbLM
PefNcpBe+uzw4+zexjEjz5ciPft+VZe89/9+vn7k84NVYX8KXbttpWpe0pmPeuclNZZ9u/fzmo1r
VkVELlXNQ/np6JDzkpSqFIvvC4/c82fsw28GqFJTVtzRGPq6lZuPo1NgzXeTzvyzLvglG/WvssIr
30abr1u5dOMeJj54XhJ59Jbck7FnWaEBkZFL8X7zOMaOorE45r1PyiLCVvkujlhE9vnr7xTkJl0r
E4/+az+QtVzd5uLqvXLeUhPV9JmYo78k3CbHBxRlvxw9Y/La0pfe8WWp5yXdjDl8JiIi6P0fwnB0
zFtXYn6xeSm4x7ZvLftp71Fs89qlUZHPo79Ksi4mFC0NNmxVexRIh9HuxsUR6xb6RTyzFH0hFeZn
ZJBeVQXWVCImXB38IrxXsenkfUk9dfB0RsFw04vFN+KT2jyVNxEdJJe8ieoxQQ0uHNOgPvQw/CUM
2nXkSjIKvSW554NVqpL86UbAyqETo7o60k0ZRM3vZ6Id177kH74TZUw9L0mTQhsiBxrXZ1nhpY/e
av5TZMic4DCflagSNpfdupmSWlZPAT3CILTkEwvdcP62tzbPLDv6JhqexwDgcQFeKHliMHBZvnQO
XlZEdmLIPuBLiwzrE64UgB4BjxUgSU8MCgznzYlYukrlNCGE+QmxMTHFT8armMDTA3TcAACgELCE
GwAAFAIkCQAACgGSBAAAhQBJAgCAQoAkAQBAIUCSAACgECBJAABQCJAkAAAoBEgSAAAUYrJfKDGx
Dgr1xm9duqh9gASa2+Zd7/sLj79+PGW097mM/f98eFvfoB0DMuMQsjE0aGafFUsxWf6RfR+dF1Pj
HWkAePKZZEkalwCKrVXVZYWiRgJ7OGj2/qHrFpkXJcT9ckvYSmB0G98/rZuBAQDwCHkCXrvtKI/7
5p047OFh2Rhi0rKU05dU1haz1WUVBgDAI0ULSVKFuys7eviG/cqlfjMt8Lqi9F/ifkptsQ8MXhU8
y8WG2Xon4+TRM+plaocP8kd3XTxUAMU6xfBBEIeKOHg0N/DtBx23EWMKDovJjDf+tnkxGUPdQhn2
T5Z7ZN/R6oFlZeUbEhExl4y/iHJ1J+vs8bhEcs18mtvGt94PbIn5vy8Tq8m1X0P27YqYqcg8vP+z
JGT60VxWv7l3NfbTW5//UopNme370kuLfVxR3mSNJWW5WZd+OXmbCkv5AQBF0NZK4s6K2GZdlJH2
UwzNPXDp0qhIM+9mK5u23KS46yyXgOCFGzfXlb13iQzEihuZ2fCI6ptnk+JbzR08vb0XR25ktX5C
Rpiqyoo5ar5x80I868w/k4QKTNFUKlIogyC+H+mGlWRd/KWgxgQdbenOPQYH3+td95PuEBhKz4o7
+peb99kGRFWHWd+MjXC6ES5HWhZ/OLpm9Zo/zRT952hCgRTlpIUw77fLFN+w9/csZKFcRaNcOQQE
Loz8mIe9RQbDUi6rOsvdyTCxuoXOtXGzJkNBOMy0ZiXdblKu3Iw1phXVdTBdF2/dE2ZdknExJr6s
rg1j8xysDcigGSBJANCD1h23B/EFU261TfnbWk+nosNvfadcwDArv5V3cN1sT5sr5YUdIwX5a20Z
HECRbj17+CCIPe7rPhEH0SX0k6QxxBQc6mraym8VGPv3C/vH7CtJLGu/1b7GVckH3/tZGbfjWkpq
9fufrF210uX64dutpUVlUl+XmebGqS2Y9QwHXJh/h+7g6GLFut3KtnF3pDdlF9W0oo6hszUmvPTt
mZM9a++OGMERAJ5GtJUkaVlvuDtFq+i+FLOuKihSrxbc0VTX0oo5WJnQlfFwNIsEOXIEwXrlN30j
Dg6+ookIPElHBpcTvSn1ZnlvKBQko1WKP7nOsDK5XSAuK6hWeLo6mLHK6N4OrMailCSmVYSDgzmt
xsTZhS0ru1WNroZeVVaNPbN086t4AlK0m0UPEwgTAJ5QtJWkvoHrCIxQKAhp24OQkoSCjISlXN5Q
00iQY4gg2C/i4AAmKPAkGZAPnVfc1mdYT0GutG9uZIwrA6LeEWHBbi5pkzSzAAAQAElEQVQ2t+mu
vNaShKJCg3Ii1NOJV2btYkzUFZSQEZAUhYl/fa9l3WuhSyOfWRopq87KSky4eCljlAi3APBUMdEj
bhoH+RtjBEHFOJ1ujCgIJEZ0M64h0h+1guBMM2QGKmTKoKkd9cidtHKW58wZmLmiJqmqvo6eX0df
6uvmacLD6i4W9QQgarp17cs3r31JN3Rb5B0QGBTxjrXxW5+fLBxDpGYAeDqY+EkAowT5GxhAceQI
gqOri/YxBUdC0VhdXodNm+ntYnL7uvJoTJsZnjb01ltFqNOKaK2+XSZd6B68EMNFZ0tbFK1YUaHo
pcAFfjizKbWsfkAAIkVLQdKlGqm1555ZVjZMemELOLgBQMVES9IoQf4GB1AsGjGC4EOeTnsaq+JP
Z3lu843YLGQlVbfivDmrQ5A5dva0eghfIa7KrZb5zORhVVlFVaQg1iD/0UpfM6w5M6tOqUg0++Xh
mwNpRRk386taFGyLOaHeJkRZUZVSlB0X7P3bWuusE1sPZN8HfQKeYibcSholyF/r4ACKdSNEEBzV
SnqomIIj0VGTFPuRVBQRsXjjHtW8pIzo91TzkpQoWsrvCLGZjvWFRar4uq1VBeVSXxO8OlfpSEJH
aK2rqse8PUPDArhMXCoqu3Xp6PFL6dBrA4A+QIQSAAAoBKwEAAAAhQBJAgCAQoAkAQBAIUCSAACg
ECBJAABQCJAkAAAoBEgSAAAUAiQJAAAKAZIEAACFAEkCAIBCgCQBAEAhQJIAAKAQIEkAAFAIkCQA
ACgESBIAABQCJAkAAAoBkgQAAIUASQIAgEKAJAEAQCFAkgAAoBAgSQAAUAiQJAAAKARIEgAAFELj
0JJWM6ZiAAAAY6Pm9j2N9tcm2m3m9XwMAABgNHzmuGMaAh03AAAoBEgSAAAUAiQJAAAKAZIEAACF
AEkCAIBCgCQBAEAhQJIAAKAQIEkAAGDUASQJAAAKAZIEAACFAEkCAIBCgCQBAEAhQJIAAKAQIEkA
AFAIbRYn0QzcwHmB36olXh7OtnZ8JkPeXFtZmfNbYuy5/AopzT1y57F1TgxMkXds96bvhQT2aMF5
qw7v3enJxDDBD5s/+jy3bfQUttNWhXrZ4Zi0ID32QpUUmwgM3JcFBLuZYoTgWlxKamUHBgBPDRMs
SVybV9/d9sZcowffMIwsnT0snW3xynfeS1Ngjxs4z2vV6iB7DJPYVcYnV0knQkRxpsuS4BfmkkKJ
ZaaDJAFPFRMpSbhhYFRUjx415/2WnpRbKcGMXNxc3d1MH7VBBADA48AEShLXM3jDc6bkJ3nlvz44
/Hlai0qGEs4lYTiNjXX0PTuDZ7vq3fUvL3Cy5ChExZlfHzp19nZPN4rNC1y3NnyJK9nvwxQSgSA/
+cxnJ1G/rycxbjg3LGxDqIcL3wjtIKoozE5LiT2ZWyxVZWP+G5HBvlP5PAbKSXPtvbwfo0+dzW0b
UhNxi2kbtq8N8bQldyZzLqsVluTExX15rlRMGPi/u/fQclPVnhzP9WcurUcfas8fjNh/V4xONGP+
G5uCfWeoT1Sem/71kbikYWwcnGsTuDp41RJXZZ5loorKvILKnOSEeJHXF8fDPVRnx/gvHP77C2Q2
Cj/bePis1Gn4vKkPy/dZvjMq2NeOiUka8tISEoignaF8DFNkf7F7yxlVv5jmvCT0jQgfdwtTDgOT
iwT5aXFfRV/Pn5guKABoysRJkoHLEi975SdJbuKPmS39JIDo6N8E6C4rNm1Vt0M6z9lv54eK2o3f
XUMNnW3z6oGdb5DuHvWvHL6t77ptMW6ntryTRDYktsXLH+zc+qBvSOfZeQSxZalxpCTxl7x67MMA
y97zoG6jm9/Wo04uew4eTG4ZQpXYtl7KNi+XNEtxIx6DaWnnYbnF1Q7/aMv3Ddjw8Be8+sWBAHvl
Z7lcwWAY2c8N3udmy9t25Mfbg1QJ54W8u3PnXOVFyZtFUpRn10V2rpbi9Iu/DX+OkfJGerW4Pi8e
2h/soipGjqnH8nCPgYcwmBu17dBqJ7WmydGTgD87dNMxZ9Mt75zPEWMAMOlM2IgbzrTkq3VEVCkQ
jd5PE8Qf+uiV/z2WKFD+xfcKcjMgH+nLwjao9EiQ+dnm7WGbT6h24HiGvr7MAid3WLtBpUeSEnSE
sD9ueWXbsS8v5JFn5E7bEKnSI1ne6SOvrH1n1+lCifLoIZGhXtyhciHO++6Dj1b84bUFy/5v2ZIN
r+xJLJejb+keoQHu3LbU/TsWb04sV+4oyT0Rtvi1OX6vhSITCZ0oKsCe/Lbwy81bliz53xXvJBah
hByP17cEOLMHnYXL93ImL0py7UQYOtGK1+cs/ssr247EZja33rv852XbD16TqcrkX9v+gk4xZ8lf
f7zXMWLeSJlbtC5ApUeia6ei/md75BeZtf1Py/YMeGMFqUfy4sQdazcsWPaXyJOF6BgMt7Cd6xzZ
GABMPhM/4jY2RGlnvryAOiCVZ9MEQatRX4PJtzDCcWz2c67KVia7HIN6W8iuufpVjJfvLi8OxnR/
ztXufCHagaPcITv62MFzSunLvF6cSX7FXeDny1cevTjl8xjSaCqOOeXuuXeNMxIlDyR51zIHZoMQ
C7MrpgWte9VrKp/PY3JwprqXxOXbs7Frw9gRXDcf9Ylw/qrtO0PIT3S+MiHD1sODm1Q8oFskbRag
Q/FIYd35rlO5UJBfUJhfkJckHsmTPXLecnAn/6kqs6swNjrlGpKwylNf+3jsmdtrYNJcFvioNIth
4fX6AY/XyQwbqY7Bd3Pi46XF4OEDJpsJkyRCJhLIMKWBw7Pl8/DSkQenRMIGQrkDQaiH4ZAeIVOL
z6Yr/2oWCBWqA0iEDSJkf6B2xTblsB/sUC6UDTgD+hVXJREJJIQ6VxUiGUZaKEwem44Pykbf/ld/
6DiOympoyWCwjdSHQh1DO6N+v+FMNntQQmnVD9Fn3N8Nm80znf1cwGwMIx1GmCLv5MEd0aXD9Z9G
yxsTV2VCinqCHaqLFQib0fe9u6ECUX/kmNpzBlwCKkxkJGIAMLlMnJXUVpRZIlpuyiM7WUEv++T1
urdJlO7tPiKlkEsUQ0gW0jUpUigkOkZ8C6QgpE+aY0EeEyGXNkukD3awt2CqdugF/ar6k8Pjc1Bz
JUiBsOOpmiWZkMDo/U6HWwSu87MnPzVf/uLYV8l3K7Bpbx/f+QK/705DTFyQ95wI9eYitl2tGIOt
Ic48v2lFot0MJxdnD//lXr5ufA7qgi0Lmh0XnTSkLoyaN0JGajqyedhGPJUI4qSl2TfnEqk680Un
d0dGV4FHG6AgEzh7W5CZ8EOBsg0wbF84sPfYBy++vMwzcMmcV7dHfvPt+1t9DEY/BNGQX6DyLTEX
Raxd5cmz85z/eoSX6gEvKCgRtD7YYXbkpp0rHO3YNO5U95dfmY/cK9KKvCKl6whzDngzwtPZ1iIw
Ym2Is/IbSWV2xaCJkTidg6ttroqCkgoxxvfs6fr15kjSLCE9OBiHa8vv8b6gE+WJlF8iD9cKGy5p
rdD4nu4vR0V+8e4cu8HGGM4Ljlrz6gIjwe27Sed+fm/bsbPFyoLCmUrpRHKp8iUZWVqoDb1R80aI
S1LvKVMxXMMjA+ba8rxWIC8bs89ZO8pzC1XeJZcVYeE+huSRcUP3BfNf/2Dzx2EWg7MJAI+eifQl
SavOHop1P7B+EdlyjDyeC/Z4rve3ZsGYDtGRf/rUD55Ra1BXi++z9ahP7w/ygsSvTpei53z+yVOx
blHhbkyM4xSy4/2QHcqfRZm7kq/mV+Z8GZ1pt8PHEmN6rI76fnVv6obL0WdSK1GDHJBhQUZmycvO
yAFsG37000ChgmNn2r9/g1p+ZZEQ87DDMLugI/8OQtZWxr7dOy7kfB2T6UKeyHTRlr2LImUSjMlR
OmnkuYVDXBbOdPEJWrM66A1JQ7lYgXP5lsrTyCvzikgTSVGbK5A8h07N9N3xaTq6ooqEyI1xo+SN
EF0+mbJqBjnixpu79sjctYNPK85M+Oq80+7ltgyOR/jhL16WyDAOU+VLKhLGqexIAJhc9FzMeBol
MJzCrampH+POhLgqNTmv3oBrbWVurB7jxyQCQVFuyi8XiiukmJm3X8hMLg3rqs9KSciTdmK6Zt7+
K2ai7ob6G0IqupacWY6Z2kwxYnPoNHJeUk3OuRM7Pr10U9nB6WwT/TcxPU/GsbY2MuboKyVWUY7S
JpfXE13iu1mJuQ3GdnyeEYdJU85Lupv19UdHvrrcRNpIeszpSwP8+Mj6kOZfuHJNSAgKi+pxc3tb
c2OmPkevITXmzB0zLxdjdJrG6/HpN8VdWJuotEbGd3WyN1bZLIrqtJSke63372bFXxOwrc3N2Uwm
U59Bw+SCkv9mZvx4NjOnsq1zUMlw+OZmbKxTj2PG55owyJ3Tz/20/0haPnL+YF3imjIR29rDwZSp
emQ0F8fH5+fcGiVvbTW3M+4q7F0dbMi8yYp+O/NDte0cO3102RXJvybdk3d2tpWmpV+q0LOx5hqT
+STLU1R8Oz3t1zPni4vFME0cGGesrcwk9zXzUOoEu7tolMBqxlQIwE1R2Ly5nkaC3FLVJFL21Pm7
D69fhJ44kryDm4+cvQeKAzxqfOa419y+p1ESqkwCAB4enO205t1NvhxMLmoQSDGeumenyDsXlwh6
BDwmgCQ9ORBSQXZupftCWw7P1J7sjitqi/My4hK+vlAKg2vA4wJI0hOEtOq7d/d8hwHAYwws4QYA
AIUASQIAgEKAJAEAQCFAkgAAoBAgSQAAUAiQJAAAKARIEgAAFAIkCQAACgGSBAAAhQBJAgCAQoz/
CyU+c9yxJ5Qhl0C4nv4tBjy2zPF7bcA3T3AFHhcmeiGQCXnH7YlcvWSEmrrqD5sw4DHk7K/Hhvwe
lt8Zjkeg19BxAwCAQoAkAQBAIUCSAACgECBJAABQCJAkAAAoBEgSAAAUAiQJAAAKAZIEAACFAEkC
AIBCgCQBAEAhQJIAAKAQIEkAAFAIkCQAACjE4xPtFue9fHjvVk+mvOBUxLakYnVIaZrzK9tiIozi
3/3or5ltGG7x6vG9G4gzEZuTignMbtnmmO38RNVPjyd0E2u/0MV+Mx3snSxMcEWrWFRfXZb+U1x8
dosCm2zo5iv/tuslIm7nW5fKJz83jwM4zz8ibMMSDzs+k4HJaisqiwpKUuMSEm6PVj9xw7krgmYT
OT9cKBUTQ+/yBNR2FZMmSSwOZ96S5wzYHDabLZVK26XS9N8SZdLRg9cz3ILCfTL3JrcMdWsUouKS
fKxh9KM8cozY+OogVzcHnqS9k6Ovl1cqOp14R9I6QlOm2S9fuzXS1xoT5iZl/JIkasV5bjPd3L19
//SOYev/fZlYjQGTiMYVGDcM3L5t33LT8tzMs3GFRVK6vbOrl4+Xf0FK0u02YuST4Uazlwe9LG2I
R5KEPeFMjiTNW7zE3MZ25apVpqamlpaWtbW19+/fZxoZ1VdW/J5yaaSU8oZajZcI8gAAEABJREFU
wtR/tZ9L5vn8wXefECXs/2sCRjmenWn1xiqPz38t/SW/9F6dbKo504an//e3l3x++lZOfu2QSZiu
CzciPZLeiH7vm8TSDtWXKXGJGMt8fqBDK1glk4oWFRi39Xl5CV/02+HID/J7ZOUyaoBsvIPAgAdM
giQtCAx61m/Bq6++2vuNpZJZs2Z99913NBrtSlLisInFhWfTTDesDnp1QeZ7F0QD72X/jpsattPL
7watWuBhjzcXZcYd/PSyukawLQIjwsIXuLrwmXKJoCg3L+FM3Nnc8Td6kR4tmmO/4vNsUw7dy95o
7lTj+hYip7zl+cPZ+1dPw3R0cvJqBiWiOfjPnYbLck+eSenRIzWtdVfj6tSfWQ6v/e3NxY2Xfqqy
DvJ3sWYr8o/s++h8i5lvSETEXDcbIxyT1d/JOns8LrFQeV3mM7Z+EulyK3rn4dtNygPQree+/7e1
rIRP3v+2WqY+WvxPJS5Bgeho9Na6govR3/2U0dtJJA23zeu8HbiK+ju3L8ZlsEa8cLq5Q8hrLy71
tjFj04m6qoJbaWdj0goaMeOZC15aPsttpoM1l0lIRTWFWWej469W914mzT4wNGK1twvKP9FcXVJ8
PS7+bGqdjMWdv3rp4pkuLk4WLFzRWFWWmxB3MqGsqVedTayDNq5Z5e1oxsYIcVVBUlz0ydv3J0C7
tavAOMeUw8BEwub+lbZD2udvrueirZHBvlPRngpRRd4PR2J/zGwh2I5vH3//BTv0e/iZS+Hof5Jr
JyLevVoxpJINU9tx22kvrw7w93R1sTNiyGW19/LOxpwiD07+aOD/7t5DPpVfnm72D/VBzUH625GI
/bmCSVLKRy1JXNMpplbWfW9nX9D3paWlXFNTcUPDMAdQVJxPSFqwLXB1gHvazzmj9tAY/JDt6yty
089GZ/Lc/EKWh3+BY5HvXi7GlFb0AkXGhbiDBQKRlM6zdWLjdBxrG98bYWyoj+wjpEeB7qY7n3dk
0PVU37cTnfv/fe/d03fjt82OLL0vbe1/WjrPxdUCkxZl3hKP1qborJmLX2Jl/HPvB7lSJqu1xdg3
7P09C1klWRejC2pMHAICF0Z+zMPeik4cIG3DHm1pCJH2095T+VKLpZGvrtr2av3/RScq9cIqMPz9
KG/8TsbZ00VN5m4BG/9sxaVjd4Y5kPmMjR9vXmwuzE2NP3urBXd0Qc3BwSSjoLGDZW5txm5DkhFf
h1nNnOU5b+nmd7Cm9+KQWqEK6RIa+X6kG3GHzH85wXTxnuXiaogjScKNzGx4RPXNs0nxreYOnt7e
iyM3slo/+SxJWUQs85XvvPmnmW35SWfO3lFYeS9Y+lLk++yju48WN2HjidYVmBAUlouCFoVFHWIn
xJ5Ov1Y58HZwPV888mmwi7Qw/kxCvsh07vKAN/ZHcbYf/iq38scjsbzt4b5EyucxOeg5LBdVDq0X
w9V2AsPZpi529IrMhITTMrazh7+P1xsfGBHbDv94uycbPK8NqwvPHjm4t1jBwZtFk2e5PWpJ8l2y
ZOXKlSPsEBoa2ilv/8+PPwy7h7jwh9N5/lv8wpek5J9rxkZDlHlix/588haey0ws3hYdGbTKM/Ov
BUbuzkaS3NjPjvQ+bXKxCeDFwGl/u1hmaEDbEfxAjxD6uN7WZY7XSpo//7V8ddD0mF9u9kuGM5Fl
gbWK6lvHcA6i6uzRM4mFqG6J77OsV672Na5KPvjezzfIFn4tJbX6/U/Wrlrpcr3HMhoFadFP0XEp
pKNKfDYm0fOTYD9vXkp1nYJlHRA6i1Vy8SOkHWSurqVnvbh33xKzoY+ClCXUz7zqPx9+/m22yvC8
Ft/zW03SDx8l9fxxPu0X31cPvjMrwPFiQXYb3XrWytVuRFbs7g+v1SjFOOV8Tz+oseyXvV/2JMtO
PJ228uO3VgW6mV1OQ3tO8V4aMhPLPfLZwfNKhUrKKojatdM/xC/haPyYtHisaF2BCWHuwQ9OMd5d
6xsaPjs0XFJRmJGZHh+XqdYmtkVQRJALkXdw25Gz98hv4pMLdx6PWvWKR3zB9YqCkgqpwldamZ2W
XzGiWAxd2zPbpLevvrf5as9eV3+0nXPo6PqQhfz421U9j3VZTsyJr5InUYvUPGpJojP0Ufd7hB2m
TJlCwxnYSHQUJyckhm4LWR3klXZGhI2MrCit95HSUVGQU46FzfYxZec25xc3r3kubPe7RgkXMhMz
RRPkEXe358bllTqZMZkMvQE/GbPo0yxYVaL2V+ZaDE44sGaQvaq3nrdR/aHIj/7gozi1AUVU3Syo
Urc61FfydKI3pd4sb1SnU1QV5VYp/uQ6w8pkTJJEVBWX9fQLFY2ieindwYZJR3+YO7jZ0JuSbpb1
qGRT6c2iumEkiWXhOdMCr7t0tXCIjjAaRgxYHbx0nouVORNXfyczMzegY23GTs+4c2VF396uH8I4
pFn5Lnxp5QI3RwsTds93deZT2FhNo4GVt4sJUf1LYU8fU9FW9HtRY+CsOa6GF0vF49h7e5gKLM5N
2vJaptcCn8AFXrM9XYNWoy3s8qGD750TYhau/jPoorSUjB7riRCXpOY2B/p4uXCvV4y1dg5T2zOr
pOSYXeia5R7utmT/UYXIwpSDV6l7jpLK1NzJ1yPs0UuSsbEx6nWPsIOVlRXHyBAbGfHdH0/nBe1A
hlL6VyPvKUdjIH0qpFRGEHSczUQtL+nTg5hw7YawsJ3Phb0pKExNTjkbdz1HiI0vEnkn8meHzjYf
8lcLY/zCzYZWedfAH4jm+40KzJFnhrw1KnFprUo8+lkBi85yXRrxkkOfXRWK1pbebh8dN2BhilZx
3+6nohU5w82NjHFsDCgUClnfBkx+xmlkUtwAR4eqUzz4lWhrkg7T2HEDY9J/JGodXMfpXL/Nb0R6
t+WmpuWWCGsaWwhz3z+tm4XhSPdoLBNSmBqlisHHNZ4ZsvWdpcYlGdcT0mqqRfUEzS107fNcOpk3
Op3FoqGb29j6wCAiWmWtBJ1lzkTVBRs/HrYCS1tyLiShDSN7aoH79q9dtA49Wb/Lx5lIKXjPRZ17
rv/+cgFnTDdOtfMwtR2juYdt2rfJVnAlPf43QZGwQYrbrooMcyHLvAeiWUINN/ujlqSmpiY0PDHC
Ta2pqZE0t2CjUZGcEB/qsYY0lOgj7cdg8rjMXg8Rzjbi4ApCddukoqToo0nRGHeq+6Llfi+je2ar
iPhgnL16HIYeGl+raBjaay5sIlwsWCzGoAmripaiO0JspoPPTG5Kteoh31Fzqxi5wY0xbwJzGO50
CgJdKd2Ma4iqsUz1FeoDmtAxhUypDgqCbL99EuB0+thqvPLIGMuETN1T6+ksVKeHLC6lWuEmPKSD
Nf3VhW7uEjDTqD7pm8NHi1U5NPZFeqT6saO1sU2BGZiw0Vna+qejWfnPciCKog+fUjm20IHMQnuu
BMkyEiO2oRkSJkytSiwTI+QFr6mTYePKeFVghLggJ/Ve6OypppZsLEfaLJFgooJTn53rXwGJ5iL0
mByjKg1X23FTr+ec8OK4g/vV49S4BXMVjo1d6x4lj3r2dichR8OlI+yAflXI27FRkZaePZ0j4vus
8TFljNTPY7oscOKpy55mv9DLjtGQnSnoawiL7+WfjY6Lv6dg2/XuOW7klYnReH9Jvay1faBHo6mV
uCtstebpo30GpesoS7qI3NWe68ICHDV4bCgaq8vrMJOZqBuj/oZpM8PTht5aVXRfSj6ia8TIEWxh
3DNUZmzjYobTx3TkurKCKszE1cG6Jy3TydnFfJi9W4W5t4SE+Yw5rgaDj6QgFATRUxp0Q5d5br29
v6aSG/lipr3/DLPBmUKpMGTBdfSc3W2+U+9ObffvCFtxmzkzefTew/o7m2AtZdVt4zvmpn0FxtF4
f/8vuHwXCyYmbUBeA0JYmHpPxrazxYrzU9P6bJlVpEQRCtKEwUd9fAxf2wkF2uQ9asf38XHnYNTk
UVtJV3/7TY+hj4ZLh9vhl19+SU9KGsORsIq0hPgCr3A3o16DYEh4PmE7I7GzuTLcwis8zIm4FkuO
9HOnvX1grb0gLzWzUICG2zwD1rjRRecLa8fbdj2dWPj3txY/fzjr8IWyt4IdkVdb9b1c0fnZhXKZ
vHP7MocNB5IHJ1RU34w5nvX+Nu/Iv+3yScrILRG1YkwrG2sr1xkmmKJ8OLd3Y1X86SzPbb4Rm4Ws
pOpWnDdndQgyLs6evq20VkS5qUWrIoMiVgtjzgtZMxe+9Jo30q4xub1bq1PibgZsC31js+z4ydtN
5rPWRYU44NgwBdZRFBeX7h35/LZI7OSlglaamaubpys992hsfFV1brUiYt5iv6TYlEaUvbCIQF6v
4YWu+pe4gvcj1r69jflLqpAwsXD3nmVVF//Z8eKaW2VNwb4hwc75MWX4dO+XNodO69NAazISLgU6
PL/u1QgiMbdRwXJdvG6eUf3lHxLvjPOsDq0rMNstNPoDL0luXkZmYYXScvFfHRbCl2UfS8kmH0mi
+GNxgYfX7vvWNvBC+rWCBgmb77vAy0WauGv/9QpMVlHRzFjgs2pZwzWxAo245dwecqrwMLWdUOTn
CrCwgDULcj7LVNgvCN4Z6YUUSYJRkUctSeKG++La2u+++27IYdTY2FixoKZJPJrPWoW06uzpzJAP
/Xgj7CNvSIxJwZevP7SajsmbizJjt3xKjokie7i4Qubh5hO+IJhHzgEpyTh2OPZcvni8JUkilX9+
+ub+1S7vni7KLW/xtDc0M8RV85IaJAT6/pMfbrTKhjxrR01S7Pvisj+tWzwneKWn+ktZ9a2s6LcS
Um4N90IJmeojqSgiYvHGPap5SRnR7/XMS8I6yhNOHTVfGxG8+bOXyJ7Df05fpK9bPEbTkDwyPWzz
urUfnUC2iCg/Ie6ia2jAMDsr6m4ff+9ozca1L0VFPo8ETSysL71Zj7pXirpLR76bEhn8p78fjSS9
6Tfio5M9I3x78190Ovr9xrCNr4VtXoR+ltXXCYtukT0RWVbc0Rj6upWbj69EZ2++m3Tmn3XBL9n0
pGss+3bv5zUb16yKiFyqmpf009GJmJekdQUmKtJjT9MDF3qE7wrqMVBkRedjD55Rj3lJbydt2dz8
+pbQRSvWLlqNkdU1Nyc+uUTZkWvJiDkRyw4LiYp6gTH8vKThajvWkXPyxEH22g3bP71ESlFl4snY
8tC1szEqohPs7qJRAqsZU0eOBeozx33UYKGLly83MrP44x//aGZmhtyBqPuNzF30eJE23E8+T8HZ
1yTDXdf19G9HjXbr5WG1NcwDjfej8bUiYSvyH6He3LZlDn/98ebNgloMmCTO/npsyADcT2QFHhfG
UjgD9q+5fQ/ThMl5oeTS+fN2jo76dDrR0aGvr9/e3k7X0/vvpeTa6irsSSQnr2ZjWUNY0PRX5vJb
5Z0sht6t8sY/H0huk8G7BI8lT1sFfpRM2mu3FaWlFaXHsaeGVqn8/529gQFPCk9bBU9pW4UAABAA
SURBVH5kwHpJAABQCJAkAAAoBEgSAAAUAiQJAAAKAZIEAACFAEkCAIBCgCQBAEAhQJIAAKAQIEkA
AFAIkCQAACgESBIAABQCJAkAAAoBkgQAAIWYkJUAfOa4Y08TZ389hgFPEE9bBaYU4y9JGq3w9AQw
eA0w4LHmaavAVAM6bgAAUAiQJAAAKARIEgAAFAIkCQAACgGSBAAAhQBJAgCAQoAkAQBAIUCSAACg
ECBJAABQCJAkAAAoBEgSAAAUAiQJAAAKAZIEAACFGP+VAFh6ujo6OhgAAE86so6OLmycGztYSQAA
UAiQJAAAKARIEgAAFAIkCQAACgGSBAAAhQBJAgCAQoAkAQBAIUCSAACgECBJAABQCJAkAAAoBEgS
AAAUYkICcI9+Vj0dnKbX2dWtWSpdHZREozQ6ynMpOjU7ka4OpqOjo0X2UO40TITR9XQVnV0aJUHZ
09XR6dDwTHq6Ot3aZE+no1OzMn+I7GEa3l4tq4Se8qI0SYTpKV/b7Ox+NDVWmyoxvjW2s7NL0zs4
XkyOJOE0XTpNt1vRqVEqBq5HKLo6uzS7W/o4rbNdoVESJBMIuaJDo1QMuh7R0YVpmD0mgyZpIzRK
QtMlS6+L0DB7NL2Orq4ODeu6AU6TtnfoYBrUTlR4uObZQ0lQ2yU6NKsSKHttqNA1afVILvXpNFmX
hlWCRvYnujs0rrFypC6atG2kLPq4Xme7Zrdp3GtsJynBT5MkoXaB9KiN0OwGo6cHqn+aPgqQOabp
iTpp3TS9bk1ToVrRrujUtM3r07s0PRFdrxuVn6apUF1HeSOroCbgdFR6mlV0JEfoH02zh0A3Vq7h
U4pO3lzNHudIktCd0jR76BSokbZrXmNREo1qrI5SXzTOHq1bT8sa26GpwTjRgC8JAAAKAZIEAACF
AEkCAIBCgCQBAEAhQJIAAKAQIEkAAFAIkCQAACgESBIAABQCJAkAAAoBkgQAAIUASQIAgEKAJAEA
QCFAkgAAoBAgSQAAUAiQJAAAKMQkrSqpq8PA9Wh6mgmiPq6nq6vTpeF6SShVVzddoyQ08jw6ero6
GqXSp6Mr0nhlPwZdj2OgWfZQxlQ51CgVQ7mMJ4Ou6XJOel0aZg/lDKdpmjv1Em44TcMqQddDSbs1
XMINlXk3ptlF0VFd1VH+q1H20PVoWGN1tCrzca+xhKJL3qHxilfjwmQt4dYtV3RquiAWKnRNV5xC
DQPdLZlc4xUOlat8aZZKB9NBd1HTJdzoNI2zhxoGTuvWNBVCiyXclMuJdWi0Viuq5Vg3TdPsdXXr
dWu+hBt5m+SarSqJ2i1C0+whFUPNvV3D7CGdaJd3dGi2qiR5UY+oxuroyIdZdFDTFYfHkcmRJHS5
6NGhqUGBignpkcapND8R2l9HR5vsdWp+ru4uTNMkuihv3dpclBbZ61SWuUZJUNPt1NPmNqEUWpW5
ZnYzucK3llUC0+KiOjQ8l05PRcI0oUu7GkvmratzktbYHg7wJQEAQCFAkgAAoBAgSQAAUAiQJAAA
KARIEgAAFAIkCQAACgGSBAAAhQBJAgCAQoAkAQBAIUCSAACgECBJAABQCJAkAAAoBEgSAAAUAiQJ
AAAKMTmLk+go14XRcJEvcn9dHZ0uTLPVZ7Q5kQ65AJlW2dM4FaZN9jDlZWl6Hu1S6aCL0mjxHB1l
8Wl1UdqUOXm27gmvEqrF0bTKnmapHnGNVZ5tiNKbxPVKJmlVST1dfVyPrqenUSoGSqCnq9nqODqY
Pp3WzcQ0QrlGH6bpopcoe3Sarqarz+jT9QyZuEZJVKtKarqEIE7T6+ru6ujUrMzRberGcI1qKCo7
uuaLXtKVq0oyaJpmj6ajoWKijOF0zc6C9awqiWuYPQaucY3VoUaNJVdYVDxNq0oqOrs627vaNFxV
kmNAl8k7NF5xiok1ywiNUuA0XS3WomTr09sVGq8qiVqIptkjV5Wk67a2a5Y9JoOmxaqSqB02t2qW
PZquDlIKabtCo1QG5HrEGq8qiaqCtI3o0lCS0J1qadPsoshVJXUwTddB5XRrXGORkHdrXmMZNF09
LWtsh6ZL9E004EsCAIBCgCQBAEAhQJIAAKAQIEkAAFAIkCQAACgESBIAABQCJAkAAAoBkgQAAIUA
SQIAgEKAJAEAQCFAkgAAoBAgSQAAUAiQJAAAKARIEgAAFAIkCQAACjE56yXp6mB0Pb0ummYLtdD0
dBl0vU6NFiTSIVc7Y9A0U146TU9PV0fTVOSJurv1NFzaT09PmxOh0mPQNFv5SLmsmsYLD9J0yTLX
aJE0PTJ72pR5NzpLt4ZVQlcHVyUcM7rkAngalzlOIwuvW4saq+GqfjqPtsbi3agCDlGROrq6NV6Y
bJyYpIVudXRQzdDTcBE8XR0dch0tLVJpmATdXS1SoTpLXhQ24dnTJbOHaXFR3Ziuhgt5Kq9IV7M1
VPW0vbndGKZFUSivS4Ps6WqbPR1tqgQ6ly6mo9kSbo+uxupiyps7RKqu7q5O7GmSJCTAckWHpqtK
ouKTERqvKknXfLU97VaVRHVCi1UlGTQ9TU+ErqiL3q1pKoQWq0rSaRqXA43UCEzTVMjS0WJVSXSb
2tAlabiqJNo0zZ52q0qiGttGaLyqpBZ1T7tVJZU1FlaVBAAAGB6QJAAAKARIEgAAFAIkCQAACgGS
BAAAhQBJAgCAQkzOJACAmhixcQN9OlOfxtKnMfVx9IHL0dfRxXBcj0HTo9H0lNMjdOg0Mkoqjaar
+tDZ2aXo6FLNMEBDyuhDVxcma1fIOzrl8k70obVNIWvvUH5Q/ttO/okBwFCAJD11WE1h84z0p3CZ
ZiYGpsZMUxODKcYG6F+WvmZxwB+Sxpb2Rom8WSJvkrQ3SdulMkVTi7yuUVYvltXcl2LA0wpI0hOO
g6WRjTnbztJwqrWJLd/QzGSs0eY7kcmj6FQQHR1EJ/qALJ/Ozu4u9H/Vv+QLB+gz+rJLV1eXnD2s
p6vcyDnEOuhf8lsdGl2PTqfRcD06jqysfl4CE0N9tA139kphS3WdpLKuRVDfWn1fWiFobpNPToh6
4BEDkvSk4ebIc7Y1cbI2srUwnGpjMtxuBOpMSeUymbxNSrRJ0b/y9lZCgTRIgQSog2ifkPaPM2h0
BlIoXaRTTDbDgM1gcRgGLAaTgyMjra9mocyjbR5m1ftNTb3kboX4Tpm4sExUWtuCAU8oIEmPPXYW
nKm2JtNsTVzsTJxtuUPu03Rf2tIoa0Zbg7StlZA2t2OTASHvIIZ/6YFhQDdg4WxDfbaJAcfIgIXM
qCmc3l+tzDhoW/ysHfrcJu9AwlRYLi6vbcm+I2gjNHtLBqAyIEmPJZZTWDMcTb2mm8+w5zEN6AN+
VbR3iO5LkPq0NLZJkAyJZdjjgLxNgbamhta+XyJjimXIMOKxOMZMIx5TJVIGDJqnqznaVPvcKr5/
4279jaL6uxWNGPCYA5L02KCP6z3jMmX2dIvZ083NeawBv4rrJY31UpGwpbFBKpPIsScFsncpld/v
01ND8oQ2Y1PlvzwWclfNdJ6Ctlcxt9Z24kYh0qb7WQXC+qY2DHgMAUmiOkiJ5s20mv+M5VwPy77f
I5dzQ23zfUGzuE6K9Ah7amgWtaKtskj9p8kUtpmlkZmNiSnfEA0azn/GGm3o+5Lqxt9vCq7l1ZYL
wPH0OAGSRFFwmq6PO3+hlzWyiRi4+jZ1d3U1NrTW1zTdr24W1Um6u6m1rMSk0Hhfira7N2v09HRM
kTZZGZtZGRlyWU7WyMdv8qfgGbX3JRm3BBm3au+UizCN17ADHjWTI0k0XR0GHQ0WazZ3XJ9cs0an
S8P1ktCJ2Pp0jZLQ9ND4NbmajEap9Mkr0tF0OSe8f/bQJXpON58309LL1ZzBUN+d1ua2+ppmUolq
mxUEjIUPTWdnd11VE9rQZ+Qmt3I0tXbiId+T5RTOC0vQ5nK/UZacWZGaVdVGdLK7NasSdD2yOtC0
qLGYTle3ZuslaVdjdce1xhIdnZourTVeTI4koZuELrhd4/W6dAg0RK3hgljI3ND0RHh3N7pVmqZC
SdCNVHRqrJiqE5lzmSELnRY/a8vucVfL24jqew1lhUJJ0+QMkD2+oFHFe3m1aGOycGsnpE2mRqbs
KSbMl/8wPSxwWvbtuv+kl9wqbhj7AZFBqqOjo3mN1UVVQqMaS64BrXmNZXR3645rjSUn4E8SkyVJ
5EVrugAjknNFZ5emZgjaX9MTkYt/YrpaZU/jcyGjz3Oa2fMLnVAHrfdLQYW4orBOUAnjRw+LrJUo
ulWLNkMTpqObhc1UUxqdNseDjzbUoSutbk5IL711b3RtIo0knW7Nq0SXpjVWR6sai4wxPS1rbBfV
VpUEX9KkwWbSl/raP7/AaUrPjGqiXVF2p660QNDepsCAcaWlUXYjvTT/WrnN1Cn2M8yNeWxLZZ/O
z9P6Tpno+19v5xbexwAKAJI0CSAxWv3ctOV+jgY93iJpU1tJvqCiuK6zAzzWE0hHR1dZYR3auGZs
hxkWFnZcHKdNd+B9vGlBUYX45Pnb2YX1GDCpgCQ9UlgGtBefm4Yso14xahA038sXCMrFGPAIEddL
xfX3aDRd++kWrs9Y0/VpLnbcvZv8kMWEhOlGEVhMkwZI0iMCidHKAJcVC516J1sLykWFudUDJisD
jxJkNCEXeNkdgcN0/rRnrHB9OrKY9r2+4FbxfSRMBaUiDHjkgCQ9ArqRz+h/QtwN2QzV38KqxjtZ
lSBGFAF1lklhui1wcrd0nmmJhGmm85RPtvj/frMm+l83Rc0w3PlIAUmaWBwsjTa/5DnNXv02bH11
Y8F/QYyoSGdnd9HNmlKVMLlboq7cvFlWnq7mP1y8E5dyDwMeFSBJE4UBQ+9PwW4hfo6qGKStLe25
aSX3a5sxgMJ0KLru5lYjYXJ71s5+mjly+UX80SPIx/7vp3PvwpyMRwJI0oSwaLZ1xAoPnpEBpnwZ
rSi3ujivtqsLRtMeDxTyzhvppWWFQi+/qcZT2NbmnP2bF17OrvrH2ZvNUgIDJhKQpHFGH9fb8eqz
va/I1paJbmWUtbVCPX78aG6QpcTdtHe1cHvWFjmYFs22me1qti/mWt49cHtPICBJ4wnflPX++rlW
ZuSaPqinhp609TVNGPAYo1NeWFdb3uDmbWfvas5hMfa/vvCfCbdP/3YXAyYGkKRxw3u6+RtrvFQT
jqru3c9JvQc9tScDor0zN720urRhzpJpyFwKf97NzYn3Sex/W9thkv34A5I0Dujp6iDPUeiiqRg5
cNOZl1FedqcOe8zBcRqdTi6STafr0XE98l86+b45gnzjXBf9i5GfdZV/KV34nZ3KkAHon96QAco/
0Yeuzu5O5dteqrACnR2dBNGhUDxOC9Ter2259K8bvkunG5myvWdYfPn24g//kQGLMY07IEkPC9Kj
3f/r6z3dAn1uk8ozEgubRY/NGD/SEwaDhtQHV/6LPveojzYVA40t6umR/x97kvY2hZxQEPJh2yJN
AAAQAElEQVQOuXJZbkKO/uzooqpStckUl8/lefjaO87gm3FZh99ctOvvaYXlMBI3noAkPRTIUng3
wkelRy2NsvSEAjmF35jF6XpMNs40wHEGHWkQEiAaTQP5mAj0Dej6g9YOR2OUcjmpU+1IpIgOpWAp
KGJSIYvv5tWyFrHsGT8nfQbto01+7xxNu1cNHsNxY3IlSTtXi0apdDRP0nuWUVKhDsvb4T6qwTVk
GaUl5CsoFmsM9amYLBxtLBaDydLH8UkWoDFCo+uhjcXu92VnR5e0tb1VIpcoYz1hk+qmQx1z1BX1
WujE1Kfve2PBri+vjKhKVKmxQyXBhkk1actvTo4kIacEcgMzNOwdMOhkuGeNrHqkGqq1KDFNoOmR
7hKcNkr21vzB1c+TXOZZXNfy+4XbFHmMI9tHKUBIiRjoA/ZwINcPQZDB3RTkvx3IH0SurttNGgvk
J9VfyvW+0Ge9ntCSqD+I/qMp/9RVxpgkP+qRnifVr6rpoxqhR9M1MmKiTfWnVNIukbS3SuWtre2T
0tGrKKpH1tyzi13YBvSP/7Lg7b+lNg+a6kG1Gjs4ewz60Ms5yRUdbZO0funkSBK5rlUboek1cwzo
MnmHpku4GTHxZplm04KUke91ZfKR4tY/O8MiZKET+nC/pikj8c7kLiqCWrihoT6HY2BkbIDsC0xz
UP8IeXMUSp8OEiDS99xBylBn50Q1d4ay50h6shh0hj75QV+TCOBsjj7aVJ+RMEmRNknbpdL2zke4
IFlNmajrt0I0DMdh4ZvXer195MqAyqlFjUVSZKh5jWXQSK0fucYOhq1Pb1d0wBJuTwIWpqy3wp/F
lP6j33+9M1mD/UwW3ZBjwDFistkaWENtbYS8HfloFOhfudJZI9ewKo8LcvkQ50WedVKn9Emd0kdD
fjjSKfqAyN2DYbEZLLIEDNFnpE0tTbLmlrZHswyeoKLxxtUSr4XO0x14aNT1619uYcDDAZKkMQy6
7gcb5iEnArLbryU+aj1CFj2brY+sIWNjJh0f0+1DVo+sFXVw5LJWAv1L5dlSqgjgSFb6fom88iwO
g83SZ7Fx5AtH3b8RjoDUGW2WmIm8nWhqamtukrVO8NT5irv3TS2MbF3MQhdNvV0munqjBgMeApAk
jXl5qauNBTk/Ozv1XmvLowviyDHUNzFmGZswR7UaEK3IzyJDfRnkCVYgOwh7nCFQR1Isa1TG7EV+
KBby1nP0WUxSenSH90kx9HFzC7QZIb94c7OsqVEmkbRNkNfpRnqp8RS2oQkz6mWvG4X1MIXyYQBJ
0gwjNiN0kTP6UHpbUFs24e86IZuIY2hgYsw0Mh5didrbCUlLu6S5DY1JPakTx9F1SdCgW084XwMm
nUVaT8iGImc2DJkElRuXx0Yb8sKj8mluamtqah1flxPyuCF7efGqZ5Cre3Wgy7f/KcAAbQFJ0oz/
eX4G6kfI2xT51yqwicRAn2Y6xdCEyxpZiZBzkpQhCeqhtKPP2FNGm0yBtob7ZLBfGk2PzSFNJzTO
iKRqcP8ODfUZKcXdpouLerJNzTIk323t42NCInu5KLd6xhy7P/pP/U9aaQOE/9YWkCQNsJrCfm6O
PfpQdKtmgoai0Ei5CZdtymMbsEYafkJ9MfSob25sQ2NMEMFVBVJk1DtDG6YsRiQ9yLpEvV2dQfEg
0YA52fVDA3bWGNImkai1USx9eLup5LbAeZYlMtZe+YPrFz/mYoBWgCRpABpSQb4MMrRRgRAbbzgc
fR6PZcJjj7CPXK5QtTrZg0HiSdYjcraRDjnnSFc5Naa7m1zQGqnD5PYckb6IRa1o09PVMTQ2MDFh
IYUack8mOYeLYWVt3NLUJhJJJZJ2raOadyi6im/WIkPpOR/7f10qqq6HtUO1ASRprBix8bkefPSh
MLd6HE0kOl2Xx2PzTNnDuUIw5bA9kiHko0WdFGySUPqVGepX4XA9hj5d+TbcsPWni4yy2YkGJVUK
hf5VEB1ISdH2KNWqs6u7UekaR/lHIwPGyo7b4N1Qn86Yy0IbQXSKxVLxfYlcq4mCKkOJzqAv93P6
x1mYEKANIEljZY4bqUdYd3dl0fiE+mIycTMLQ2Njg+FGtVF7bmxsFd2XjJe/QyPIacQGdOVEcOSd
wfWRYmoypRgZTbgeqV8Df+jubpd3tMkIpLNtSoXqeCSx55EOquwmpE1GRgZIngyNDHQH9elwXM/C
wghtLS1t9cIWZDRhmoAMpeoSkcMMi9mu5higFSBJY8XL1Qwj439JFA890R7J0BRzoxHmN7Y0k50I
lVvk0YO6kFxkMpgYqN7rH2d0dPT16WgzwViqL1TWExJf5Brr6p5wAwppU2OjDG1IYJE2cU3Zhsjf
NOipYGhogDYkmvV1LeLG1rG/PVZX3YgkydqcY2Zs0CZ/vKdfTAogSWOk20v5un9dtfbr+aNHMhqK
nmJmiBrkkDsQ8g5RgwR5WxWKRz921o2G0pHPBZkP2q1MojV0nGaENmNml21XcxMpFshCmXhpQuYa
1kROCGhDfWeusu/MGNR3NmDidg6mfCuThvqWhgbJWFzg92uau7u6kV9t9gzz9FyYNqkxIEljwsyE
xVauoVGv1TIUaCDfzMzQdAp7uMVAGkVSpW/10U287IVG00Wt0XREZ1YvnR1d5JohhAL5+JG3hSBf
4CIXbOvuRM0Q+Yy6VQdETmV0yeh/5Nu2yhcG9fR0GagbyCS9UcMdHO2NvPto6+rsaiINmdaWlkcR
Q02h6KoTtqCNzWEgvx4S5QEdOtSbs7Q2seAbNoik9+ukI089Rf3QhrqWKXwjR2tjkCQtAEkaE1wj
dSerRaxZZwp5LiytjadMMRzyV+QtqkeP3/vSiXu7dQSMDPVRt8XYhDXybm0y5UutreRccGIMnVbS
n43+N8yeSJvIVQqYaCOXK8CHeicGaRPKGNp6ykfyaF6mlUrkaKuuEpuacqaYcQa8r4Nk1czMCG2V
5Q2iEVfpaxHJkCRxDfUxQHNAksaEifKlc/T01nQ64lRnMxZ7iKrZ3k6gx7J4ktafRGaRhYXhCGaR
QtGhHONrkz7EoPiQIPEl53b2mD80mg4qH64JOdo1eGcaXc/SCpknRki16+uaH83yL0j+6upa0Ia8
aVPMhnD5WdlwR5YkQvlCCUiSdoAkjQlVRDYtVowc3OyR6/r+fQn6F5sMUAcNtfDh3tclZ2CKW5ua
Za2PKloZ6us1ky/HtulWiFCPCTmzDJVF3RfUjTIzN0SbWCStFzY/svHHpkbkZqLpM2gD1nvpHG2I
kFDmECRJOyZHknR1MORfoOtp9vxFHgo68lBoYsOjURUylYYLhtFJJ0i/VCbK6kVoPoCCOh18S2PV
Z+S6rq+TtE/SO5mmUzjIMhpOjJAzq6FBOuAV/EdJ7yA9ckWh8T4TLos5aP051atqEjQ8X9cy0W4m
ZBzZ2HEHL+HU1kpUVDaMnFauvMWmJkzkSns0NZY2qMaOBT09HXoXaotDZA8NfXZO0mTXyZIkHVSI
OE2zayaTdHV36mh2g5Un0lCSaLrKNfoenKijk+yv0TVfHU0oaEamB2pmjWgcrWNylp00NmZa2ZgM
6bVpb1Mox/iknZRZxwu5ourrJWjTN6CbTTHkTRk4nZ1jaIC2dhkhrGtuFI//PAl09y1tuNxBHUnU
ZxfUNKFxt1FnzKusKll7B01PB+/S1bDG6oxLjR0LKFE3DTXGIaqlorPr6ZKkDjQ8Q2i8kiYqdS1W
lURPqlYNrRu8c+CqkvXKqq/P0mDZw17EkxewhMGg2dhyUQMe/BNyWgtqm5ubqft2KJLLykpRbS3p
bDY1MxzwPNBn4vYOU5jMlprqcQsQgiqYuYUhGhsdsOYJGk1Eql1b06gU7tHni+ozyd56Y0ubXNGp
xaqSyN7RtMYyOrVZVRLJH6wq+bjSqByeRzWVjuspiMfghXtUrflWxlPMhhjpQwNnQkHToxlff3iQ
s0kobEEbMlummHPQOF3fX024zHGRJGRNkx1bvtHgWRqyVnllhahNEzei6tElbpm0XvBjDUjSmGjq
acD6BriCoPq6EzxTFhqoGty6Hi8xGoBY3Io25OJBw/O9ExfGZYI7l8fi840GD0R0KDprahqRT13T
d5sNlLrZJHksy3nSAUkaE1X1UqKjE6fpGU9hSSjc2cFxPVt7Uw5n4FiPnOioqRI3P/6L+EiVK//j
eCMyAJH35CFNJCMjA0tLY9QHHPB9d3fX/XqpoLZJ+YawxmstmJiRilkCwd20AiRpTCDP9K2i+94z
LPh23Kp7DRgV6UZdDysrkwF+kK6urvt1LUJByyN4feyRQRCdDyNGqJuGuoHIZzRYjBCNja3Ija11
iAQjU6a+0krKvj3+K9g8DYAkjZWs20IkSeY2JsgJSrVlZJFxZG9vyhpkHLU0t1VXieXw8mcPejTd
KVM4plPYQ77H1yppr65ulMkeak6WpR0P/dsskZfWtnAMRn9HBxgASNJYybpThynHd82sjIRVFLLJ
Ue8DjT3p6vXrX3R0dlZXiidijPwxhaFPMzczGjylQEWbjKitbRqX+avIjkb/ZubXYoBWgCSNFUFD
q6BByjdlO8ywoJQkIW/IAD0iiI7iQiGheOqW4h4SQ0P9KeaGhkPNhMCUXjZhbZMWPuwhMTZlGfFI
R1JW4fgsqvUUonEc5KeZ+LRS9K+FLddkCgujDoPuIY7TXKbz+ZbGwy088JRgasqePsPSydl8SD1S
KDpQr/ZOfo1y4tj4rBfs4euA/m1olP03X4ABWgGSpAH/SSu530R2hdx9HDDKUFvdNHghATpdz4Jv
5DHL2sFxiAG4Jxs6TRfJscdMaxs7nv5Q3hyppL2spD7/Vs39esk4Ov3NbYxNLciJYN//eoeYpJn6
TwDQcdOAzs7uk+fvvLl2tinfENW/Omp035qb227n1/BM2chxO/gVNmNyVTZWezuBRrVR9+RJje+G
KVcxVy2tzWbr6+gOYfWgwcdGcWtdXYt8Yl7cdZtjh/6trpckZU5sQK0nG5AkzUi+XhG2xMXanDNr
vmPKLzcVckr4azo6yEXI6utakKvbdApn8Bsk+vq4jS3XytpYImlXvnkv63hSHuMGBnR01UiJBr+m
2wtyrjXUS8a4LKR2OM+yNFK+Fhf7n4InaLrFJACSpBmotn16Muvw//mjEfc5i12uXrhNnTBqvSu3
Mhg0MzNDEx5Lr/8cJTK2ohETbZgtt1VGtCBtapa1tT2W0aLZbAaSIWNjg5EXw0R9NNQ7Q5c5oTLB
NWO7eZMm0rU8we+3YKztoQBJ0pjiysZv/p3/vytnmlmbTHvG+u4Nyi1mKpd3VFWJa2oauVyWqRnH
wGDQhEAdMgIS2vhWxsiCQEYTMp0k0naM2o93HR3M0MjA2IgMLkIbcVWGrs7uxkbpxPXR+sIwoPsE
uqKuYp1Y9uk/r2PAwwGSpA3nLt/zmGrq62E5fbatqE7SIGjBqAdyGzU0kKsgsTkM5GZCxtGQHhY0
buFnOgAAEABJREFUPDfFzBBtXZ2dLS3tyDOFFIoia5UgDTJgMshVcQ3ItXH1DWiDQ9f2hVyysrmt
qZlU2EfjNUM5nBs4TZ+Jd3R0fvR1Rhs1OvKPNSBJWvLZP7O+fHuJOY/lE+SaceG2uF6KURXVktJk
TGpkXxiTsYD0hlrrS1dPT+ULRz1AguhsayfaZURbu6IdbW2KR+MfIVfmZuLIrDMgF+fGUQ90SBkd
gAIZekoZapE8UkNPRxeb89w0rjk5yhb9r5tltdpHrwF6mRxJounq4DQycrNGqRhKW13T1WdQKiZD
s8tUrSo56m4fn8jY+xc/E47+/OVu15IK79dQukaSMamVL9OjQuGw9Y2MDZBCDR0vREeHjGrLoJFe
JyXd3WRgkra2DiRPbW0EUqh2uWJcGj+NpqcMDUBqkAELZ+Aa3CmUGWTQId+ZrLX90Xv09Gg6vkHT
p1iRS4b++3Jxanb14GqmTY3VwfAJq7EDQNlDiTqGyl5HZ9dkzWOYHEnq6u7u6Orq0DAsRycZ01nj
xe46NT8RurfdmO6oqarrpe9+mfbRpvmmxsx5S6dfT74rqBi35cQmkG4Mjbuhrbqq0YBJN+SQw1Ws
4eNcYmQ70WXo44z+q76iMXXksulEctVJfkB/dXeRq6OS4ZPID+QXyOpBPS3yH1T50VF0dXT10L9K
9DCaVqErZa3ypkZZC3LMP/ATPWo9otF05y+fobKPfrpY+GNi4ZC7aVFjdTCdTtpE1diB2SObBtkS
h/pp0nrukyVJ2sgwg04m0bSwUKFroffoHGNJVSmU7Pgi9ZMt/lOMmT7PTSvIqiy++TgNuLTJFGhD
bmCani7q0xkbMzkcfd2xLeGs1JWJr0A9AbtlMjnKKvp30v1cbEP9uUtdOcakCflNXN7ZlOLh9tSi
xiJx0e/S07TG6oy5xvYFp3UTnZ2wquSTRr247a0eVXKfY2/KN/rvb0WaxlaadNATQrUaP9lxYNAM
DOgGBgz0L0OfjjpTOrqPzgxBRpac1CC5DMlQGyFrJSg1vZNva+K92EU13jeyHgHaAZI0DiBVevPT
lHcifNwcTS1sTJa8MOta4p3mxsdyvTTkxkYD52hr6sk/6nHpG9DRZqBPRx09hj4Dx8fz1TnU02tv
72hrJZQaRJpC1JxijjqeHj52Th6WmPJl3SM/5lzOrsaA8QYkaXxolMg/+kfGC0tcXnzOhWmo779y
Zm7qvaoSEfb4g7xDpFj0X0WIDKuNHEM0chV6Mso2+Z+OnjLQtvIz+heZVuTCUp0dSl8T8jqhIfpO
0sek+qaL/Jcctp+USL+aghR5bpCriRkHfa6pl3x0IqOqjrpjrI81IEnjBrIvTl64c6Oofuf/zOGw
GN6Lp1k6iW5dLUPPf+yJg5QVbNgo208W3Q7TLdy8ben65DTxlKzKL3/KbX8qLnxyAEkaZ24U3X/9
r8m7IuZOs+da2vHMLI3v3qhGPu9uePHpMcSIy/RaONVYufCboqPzH2dvnb9ahgETCUjS+CNqbt/+
t8vP+09d94fpTAO627N2ts5TbqSVNgipOMkbGBI6XXfGs3bIPlK59vOK7x/7180KSk7Tf8IASZoQ
kH/23OV7V7Kr1q+cuWi2DRowXvC8u7BCfCenqqlh0iJNAmMBecGQD9vZwxJX9tQaGmUn4vKuFwh1
HvXkp6cUkKQJBPm8D3333wtXyza/5GltzrGw46JNUCm+k1XVLAJhohykGLnxnWda4cqF35DfPe7y
ve8v3JYruhj0p3p9zkcJSNKEk1/S8JeDvwXNtXs5yNXUhMm35aJNgCymbBAmqoDEyNGdjywjhnLV
BOT4u5JTHZtQUCeCeAqPGpCkR0FnV/eF38vRtjLA+eXAaWwWzrfjok1YKS69LaTI6pRPJ3o0HacZ
/Kkz1WKEkWse1f4z4XY5uI0mCZCkR8ovKcW//l4aumjqC0umGTBoFrZctEmb28ruCMvv1D92c74f
a5gchuN0CzsXM7xnfe5bxfWx8QWF5Y/Di4pPLiBJj5o2eecPF+/+J630hcXOf/B1MGQz2EYGHnMd
ps+2rSyqL70tkDRBLPmJxdqRZz/DYgrfqPeb0uqm//ef/GyIdEQBQJImB6lMERt/G20rFjo952Pn
aG1Mo+s5uvHRJq5rqSy+X1MqIiBK7bjCNtR3mG5u6/zALMJIy+j+v5KLVHFDASoAkjTJXMmuPnel
ZLo99/mFTvNnWdJoelxzQ7TNmudYV91Yfe++oKLxiVm6f1IwYOFWjqbIMlK9DoIpvdc37tZfvFae
W1gvfTyXHn+CAUmiBHfKxWhjM+kBs20WP2vrYsfV0dVReZo6FJ2CcnFVyf366maYAj52mEiJnEyt
HExNzB4E3W5olCX/t/JqTk2JAFaApCiTI0l0PR0DnIZrONdDn65H19Pt7NZsQSx9XE/TFb5o5EpA
OnSaZnE3GTQ9nK6r6XJO+jjNqM/6jGjsGW3mPOZCT5v5z1iZcZmoQ2fjPAVtCrnifm1zXXUTGqF7
It+be3hoNN0plkamVkbm1saq9YxUNEvl1/MFmfmCO2UiVCXQnTJi4Rodma5cQ4qhcY2lUb3G0obO
nlzROVnv8U2OJHV0dkvbFW0aXnOXAb2N6NBoxSnljFu8WcMGjG4VTU+nVUNXDlufjm6kQsP32nV1
dAZnD31TVNl04twtN0fTAG/bBc9YsVk4nUG3dDBFG9pB2iyrq2qur2lqqG1+yrt16BZzzdhmVsZT
rIy5Zpy+Szs1Sdp/v1mbdqMm79793nanp6vD0qe3yDSrEuhxiE6keY3t1rTGoux3d+PNGmYPaSW6
LtkjqbETzeRIUre2S5Nq2nFB+2vR11Em0iaD2nSrRkqjU1AqQtuXp3NnOk/xnm4+e7q5vSU5TsQ2
YqLNyZ2PPjfel4jqJOI6iUgoaZc9FdaTHk3HZAqHa87hmXNM+UYDAii1SOVXblRfvVGLXNeD05L1
QZsqoSVa1FhtT6NdjaWcKwB8SY8HqHWhLebf+VxDxrNufB93Cw+nKUzlyBFqnGjD3MndZJJ2Upvq
W5oaZC0i2ZM00YnJZiCvEM/CENlE5PUOIrewDhXRjaL7RZUwsegxBiTpMUPcIr90vTI9t7q1vcPR
0tDVgTfNnutqx7U2J1spk6OPNuupU1Q7y9sICfI7tbRLm9rQB2lLO/oXexzgGBmwDPUNTQw4JuiD
gSGXSR8UvIRQdJbVNN2615B7t/5m0X0MeCIASXqMKa1tQZtqBR+2Ad3VgdQmV3uui70JSxlNhGGA
o820z5xARLtMLpPIyYVl0b8yok1Kfkb/tk/GcDgaoTdgMZgcBhogMyD/ZbCM9Pt6pvuCBuxLq5vu
VTWW1jSjDxVCiSETl7YRlFwXF9ASkKQnBNRcs27XoU31p4Upy96C42BlbM83RO4nlQ2lQp/JQNuQ
B0GuKHmbAm1Eu0Le3qH8V/mntpM2aTQ9Oq5Lw2l0uh6NofwXR9/Q0MZk48igGyGtrE1RJmgW3JdW
10srBC2VwhYhvAT7FACS9GQibGhF27V8Ye837o48K3O2hSnbzIQ5xdjA1IRpzh1ojOgzcbRhjxxR
cxva7ovbahqkdQ2tSIOq6iRo5B4Dnj5Akp4WUGcH+X0HhPriGembKuUJ/cth4hwWncmgMfXpyg19
oLEMcAOGxjPIemmXd6CRaWTvtLYpZO3khj60tXe0yBT3m2T3G9vqG2VC5Zp2Brge6n+hMWkMeLoB
SXqqETW3o+3u8EF6jVjqWV04XZdO06Xr6aF/aTRdnKarp/wX/dnZ2a3o6Orduru6dHR1mqRyQgHv
wQAaA5IEjAmkL0qJGd2pRNPV0cdpoEeAdmg2Ax0AAGBCAUkCAIBCgCQBAEAhQJIAAKAQIEkAAFAI
kCQAACjE5EwC0NUhl62h6Wq2nIIuSoKSYZqMLmt1IrS/FqnIJHo6WLemF4VpfCI9LbPX3a15Kh2y
zDVaMkNPT1e77Ol2Y51aZa9Lk5fcUC3S1apKoLqkVY3VLEqujo422dO6StBQ/eseokF1dXdP1puD
kyVJOsoJwZqVIE5DxYd16mlg2aHqQNfT1cc1u0yURJdswBolwuioRuhgHbqaGZ50PT1Ns4dqOdkO
NXzxA6fpofqH0mmUCl2UAa6nUVGgik6uVajhReF08ubqaBjlGmVPv0tPo8ajq8yepmWOKxds1NG4
xuopa6xmiw7ij7DGkjrbOUSNVXR0yTueqlUlu7rRFWu6Rh+6WzJUThqqN9IJabtm77ij+ofavEzz
d03bFZ0dGq7RhyqTptlDSVADbm3XLHvouYfyRmi4BCV6/Eo0XCEAKTPSI00vyqBLmxdKUDtEJ9JM
klA16sY0zR5Duapk+8TXWB2taiyDpqunZY3VbNHLRwD4kgAAoBAgSQAAUAiQJAAAKARI0pMGzpse
9tcjZ86f/D4u+ujekBkcjBuw49zN3xKv/3rp9x+/P7FlhQdLuR/L87UPvz1/Eu15fG/QVA76xibs
xMnjW5xIv3nPZ6btc0ev/3bh80W26Fue97txMe8GmPm8dzL95m/pN89fOH/k3Vemc0fKjfmCLQe+
R2dJjrsQt2OJvSrMLMtzR0z6zZPvBrB6dzRxD37r2xNnzp++cP300S3TVaHXcPugT9N+Sz4RMrXH
l4/bz9t+Igbl+Uzcgch5JnQMeNIASXqywG2WffThOt7ve15a90ro5kP/rlJFLCHKLn6w4vnn1+4/
j82P2BSA9IU989WoFVjcm6+98qd9uQ6vbvmjzbAjeHKM4/28jwO9zw6E4NIn/7Ni8/6YEruIHVFL
TYZJy/Lc8uG7S6Un//Ja2JKwV96Or5AovbYcW5+ZeEUZ5jx/qkrOkPTsOBRhk31k4/LVy5ZsPnZJ
rMo2d+azfMk9oeV8N0ul+ODmy95a71b+xcbQ17bFSBe89erskeQQeCwBSXqiwB1mPTdNmvn9xdsS
9JeiMuvmPUnvj4rW8juZV6swnjmbQXcOmMWuvZpbpiBE965kiS0CZlkMp0mSymt3Wc/9cSq737eE
tLYk7d/fnc7C3f4wiztkWt7UJfO5lWd+TCtHSqQQ371zT0R+zbaf5cm5E3fyJjZtnh25AC/dwjvA
icj6179uicnT1d3Oq1Mu0WTiNt9GmvJjWq25jzd5Btxy+gJ7ouDSPTGhEGZdrcBneTuzMODJAiTp
iYLNc+JidQVl0mF+tnBzpRf8+3KlnM01ZWMSqVRpjRANrTgH6dRwR5VW/vpfwjvIzXTQL4RUUCvF
LS24Q6VFx7TgEBXlwv65odt6P8su+28m0hTO9AXTSE3hOZhjojtVov7JTdGvREHKzSt5Urv505Em
4RwuBxloEjLThLxRTOAmPHwS1uUFJhKQpCcMdWhJlRcm/Wbc/qUm5J8OSz849+ul1G8i8PiYf5cg
JSKwMQShbFH/X1R++TfR9GXzLLCHB7fwnG8iuHpTWFuSWcZ2m29LGl8MbHB22NPmO8vvZJY1Vl69
STjMR5o+a08AABAASURBVIIIQcefBkCSniikoiqx3MTOFCfKE7cv33y6UKz6XulLemHN/35RMG39
jgjkPJZKGwiMw2YrbQzclEVI6qRytUz12h0PZEsuzDxXwv/DfLsBNgnO5luyiVqheKiV+9ExhRKc
b9mvV4e6lnNn2s59//tL//1+12LbqfNm2XIwUVkdxrPh9osXyXILmGXn+sLhS7/9+s0aZ4dZCzxM
MIlYguF8jtL/zjDh4kSjiACdesIASXqiIMquxuXhPmHP2qq0BuurBq112YnRMXcs/vjqEnusOOWm
1HK+J3Ja86Y+580VptwUSqWVtVKuvRPZRbK0cTMlBOXSnknEhDArsYAxy82qnyZxZy4N9SYKfr0p
HlIYRPfSssRTI/4vYh7p/+ZOmz6VR7fwmG9R9sNmv+f8Zj33h3Un7nGe9bTEhFdTStiL/vJGIDnw
xzGf4WGOcuUzDbvy/iuLZz3n92zYnl+lzvOns2vvpJXjbouncnHkfppvR9zMKm7FgCcLkKQnC6Ix
7ZNDcdiqw3Enz50/4ClKuXC3rydHUXnxuwu1TqFhM7Bb3x05h4V+/u33/9zlVvbdF+TYXGvuyR9z
OS8fjov5/u/r+bd+PJ3VJ0yA6Pb5c/d6jSHu/L8cvxD3/V/niWIOHbnYOIyp0pr5yZ79vxILPvr2
XBraOcSOa+a52IbIyypWOt2l5TdzJeZzvS2w8sRDO2JK7NcdPX/6QvLRTYu5Jg7z3DhVmbeUWkc0
Flytwmc+68apu/DJiQL7Lcfjvj0cwU775LtsMQY8YegEu7tolMBqxtTM6/kj7MDS0x315UkGnXyj
X9N33DgGdC3ecTNi4s0yzax77d5xY+vTtXjHzYTFaGzVLGCZdu+4MRk0Ld5x641QMnZU4QA0fsdN
q6BJWkS7RbUT3amWNs0uSrt33LSosTrKi9K0xmr3jpuyxj7UO26yDlSfRmrsPnPca27fwzQBrCQA
ACgESBIAABQCJAkAAAoxOeslqVb5wjQEJenupnV2aeANQV4tXLkIGaYJdD095RqMmvWxcdUSbp0a
L0KmafaQn4tOLuGmWfYY5BJu5NqDGqXC9fSQE0qjotDTJV1dBl2aXRRy1qCTaJg7THlzaV2aZE9X
qypBLsam6QJuylSo6DTzJenoaFEl6ORyq9rUWEyH1jmU9xM5mBSdkxMcdJKi3SqX0dR0JU1lEs3W
39TR8kTdOpqnQvWhq6tb81QaJyHPoqv5RWHaFEU3StWlWU0nW4ZWN1eboiCTaJqqW1UUmp4IKZJW
2cM0rbHalF5Xt46uNjW2e5gaq6m6jSOTI0nIx9/d0anp8AoSdZRE0xE39PjV9ETofqCnjqapkOUi
7+jSdMStA6dpeqIuPXJ9Uk1ToceoFiNu+rheu4YnQrYYemJrvD6kDqbFiJvq5mo64oYMMk1PhCmX
iHwENVZHqxpLPuO1rLGdVFtVcnIkiVBos6xvq4ZLmirp1nSdVky58LAWVqtMrkX2ME2HexEobxr1
XlW0ER2Y5tmTyBSkqaRJl6WjqxsVBaYhpPBpnj1NZwBgSstF2q5xmT+yGtutVY1Fz0KdR1VjJ5rJ
kSTtykGr4tPp0twE7ca0yaJ2d7dLKwtZi3N1a589TV0ojzJ7mBZokz1MGx5ZjcW0KkAK6hEGI24A
AFAKkCQAACgESBIAABQCJAkAAAoBkgQAAIUASQIAgEKAJAEAQCFAkgAAoBAgSQAAUAiQJAAAKMT4
v1DSRb7NPDnLGgAA8CiZiDdSxl+S2jpBjwDgKUHj9x9HBTpuAABQCJAkAAAoBEgSAAAUAiQJAAAK
AZIEAACFAEkCAIBCgCQBAEAhQJIAAKAQIEkAAFAIkCQAACgESBIAABQCJAkAAAoBkgQAAIUASQIA
gEKAJAEAQCHGf72kvge3W+D38hIvD2dbOzsjBqaQiBrKi0tSLyScTRNKCYxi0Lyi3o9ebYthiuwv
dm85I6RcBgHgKWCiJIk9dc7WXeEhzsw+39E5PL4H2jxNiY2Hf7zXgQEAAPRnYiSJO+31DzeF2Kn+
UJRfS0nNLCmX0nl2ti5TndztFMMmxGlsvEMqxQAAeDqZEEniewYsUuuRIH7P4YPJop5O0FX0H842
wAnSRGL7rDl5OMgSwyS5Z74qdn15ias9T9VpEhFsXuC6teFLXO34TLLHJxDkJ5/57GR+hVKtuEsi
z3zow8Ew0W+HX/kgX9z3m/OHX9mfL7Xw3H08KoiH/s78LKbBd7WfF+o5SgTZF04djM6v6MkN32f5
zqhgXzsmJmnIS0tIIOijXhrOdQyJDHvZx5bPYzLkzeX3CjPOJ8SeqxLjvMCo8A1LPOw5qh0VIoGg
KDPh6+jr+b0KixvODQvbEOrhwie7saKKwuy0lNiTucVSmvOKtTvX+Xjw1UalRCQoL8j5MTouqbLX
lqQ5Lwvbus7HxcKIw8DkkoaK3MQvj6RcE4KxCTxRTIAk4YbuC1x5yo+S3ITYNNEApwwhbRvwDccz
bKdnn7/ZNq8e2PmGZ2+nj87h2/qu2xbjdmrLO0n5GtlQPJ+tO3pPw5+9etNOwUcqPxHX58Uv9gfb
M1Q/mXosD/cY7WC47ZzdhzcF8Xv+ZhjZu/nwicKzF5AkGbl7KvVI3iwimDwOnYfyHLrJxYIe+e5V
UgTZFi9/sHPrXKPei+LZeQSxZalxSJLolm4eSj2SiUQYj8cke7gLgz2cjbDN3yQJ0c4Gc6O2HVrt
xOg9M8fUZeHaI26uBzcfO1sJqgQ8OUyElUTn8dTmhqhYoBIkZMV8/6EPr2eP8tMfRRwp7Zum9krs
wZgcEcfWUkLYLQvfoNIjQeZn+89kYK4b3l2PhIDjGfr6sjwkKJgmlP8W+1lMZoVd2LEDAZYY0/05
D7tzwmKMt2hdgEqPRNdOfXgkh/AM273Dx3KEA+GG/pFrVXokr8j8KjoutUDB9/Tw5QrISyQakqIP
JxUX5ivNFu6M+Vs/JPPMmxsUMjXzq9uY87K1G1R6JCmJjz4Vm9aAO7v6etKV5aMovxAbdbok5x4p
1riF48vbo95AO/N9Vi2ISz0jwj0D3lih1CN5ZfynJ2ILmP5Rm8gdeF4bIj0yPsgVgCseeFKYkI6b
xg1EkHLw08vXUAcMyy/GLV7e4arUCtnlmFNnc1sI7OpXMV6+u7w4pKC4IkERjf1M8sIfYy5fq8Rw
rLBCEmDJwRhcPo+NVeBO/lOZqh1io1OuIUNDeOrrBR575jKHOxLOdQ3xVGqKvOTHfSd+vE1KjyD5
co7695aiggbfJaG7PW35fCMeTudwVd+bor4ndo85+zlXZZdOlh197OA5pRBlXi/OVO3TUVFQyVng
9+Y6J0u+KY/NZLNV2aDznU1xrNllgY+LskRqk898iSwyDEN9Ol/P8NkMjOfp58XNTdBMpQGAukyA
JBEykUCGKc0cHnK54KVovF+cHL0s+YT7KzuPbXrQ++hFLqwUPHC4MPlslZHVLBAqVJojETYgGUJN
msE25eDYA0nC1f9nDJcZabNEdQhCIVd9wOkMnDwLjqt3EEk7VNkWCJsxbFhJwpBSqJM0FIkH9pVQ
n+7jo5sW8YZIx8DpeJ+LKhfKBgop6tMdeH+r5xCnZmB0HPVb1QqF3E8NqnIipA0iqfKycSMOG91E
6LsBTwgTMVWyrSizRKUanLnBL/sY4qMlIOR9xuCQoklVfxrxLeiqtBwLU1Vjl6skhlD0tGqlvmA0
noXpMGdRDG1IETJCrVA92kS2/BHd24RMPZeKberCHSDlNPfQYJUe1f52InLtBr/FW3ZdaR7youwt
mAOyyvUMDlfqkbw4cdf/blnstyHsUJ68zyVI1GmR+8mUrco1GxlTqiOjAgE9Ap4cJmT2tiAz4YcC
VSviv3DgQMz+F19d4Rm4xMvf05QxamKiIb9AoPzEXBSxdpUnz85z/usRXqqBLEFBCfKbECKBSNlk
eW4eLlzkfHFdtdxp9CP3PYm4JPWejPzEQWkduTjGnuHzso/pSEmElRn3lBfFcHp51/qXF1hwcZqd
z/zXw6ZxSTtIJWcKQUFhPuoGWnioe3mDLmp25KadKxzt2DTuVPeXX5nvziXNKNVeUkFh/r0WKZvv
v9y1z+V0lOeW1Co/WS4Je2OZjZ3ttJcjQ2cr95BXFhZBrw14gpiYeUnSqrOHYt0PrF9EOoOZLguD
XRaOPXFH/ulTP3hGrXFmIv/u1qM+vT/ICxK/Ol1K9lwqc+Jvh271pGP8gEM/B2BaQIgun0x/eUaQ
PYPuse79X1fI5BzmKKJGCOOPnfI9EO7Lwxh2PlsP+GxV5So3Nv7c3aLMwtpQviVGn73lwLnVDRjy
WDH6X9TJU7FuUeFuTIzjFLLj/RDVOKAoc1fy1aLinDyRDzKyeAujTn4vkOCmlrx+9po4M+7r8047
l/MZDNuQXXtDen8Q5X0dnV4Mvm3gCWKi3nGT3rv63saPDsbllUv6fCtvKM/N+dexI7tiSkcYyieE
dz/fvHvXyZwigUxpDCkkgsqMk4fXbfshVWURSIVnDx35IVegPLai9lrCh1/kSDDNEGf+sOXdMxkV
KlsJq/jt1MHzgpGTSG9f3vHaRwfPF5aLZPKeK8opILMhzjzz3qGUbOREQ90rPrM2Ofaz3xr6XZT4
7leb34k6lp4naO7plCnKCwqRE42ovP75/lOJBQ1ycqICn1GZcvBYXr/LIUQJ+3dH7EvMrmiWKBPL
JQ1FV05FbTzyXW4bBgBPEDrB7i4aJbCaMTXzej4GAAAwGj5z3Gtu39MoCawEAAAAhQBJAgCAQoAk
AQBAIUCSAACgECBJAABQCJAkAAAoBEgSAAAUAiQJAAAKAZIEAACFAEkCAIBCgCQBAEAhQJIAAKAQ
EyJJuIXnJ+e+vZ7esyX/7fTxyNeXWLDHlvjVb/+RdnyR86grvz0a1PkJHCY/NLslL37x7aFk8koP
7V5gMNKhuDarIl8cy5p2I+ZEXTLcJZEXkkc749MHFMvjzgRGu5UXp3x+MkeEMe18AtYs9wn/0IlH
fLQ3rQV7kuA6hUcGexGZPx46lS9uri0YaakQnO0UuCKIg2XGZ7bAGkcAMCQTKEmEtCQ7TRk0LTkn
o2JbzCZXrwV8blqLGHtywNmmfLZCcCEx9lwpBMQEgIdnAiWpDx2C23kCzJXDZpJLZZMWgjJQYoSP
OxlkUVabm/L5objUYeKRcT0XbY0M9p1qymEoRBV5PxyJ/bHHykA/bVjhNdvTyZ7HJKMtFmTGHukN
x0jj+/htWBfkP4PPYchExSUZmYmxMeq4kiMck8zbivA9ET4uPEVtQd7Z0+mcoS+K5vwKqbPk4pGr
37+0GsMqEiM3xhELgl9e4uru5mTJweQiQX5a3GfR14ulGD4jMOboWjLQyLq9l9ahNIq8Y7s3fS8k
Bl3s8Fc0ImTcyrVvrPZy4dExeUNRWuJnR5JyxMru3tH3N2Bxm7aRIfBQn/rj41GL2IWfqWKg47xV
+/e+yU/ZsvG1krbPAAAQAElEQVTnHMLAa1lo+GofMgynvLn8dmHG+bivLwilQ177gCJaF/UycSZi
c1IxYeD/7t5DPpVfnm72D/Vx4TOlvx2J2J8rsZ3z+pbQIPJeKCQVhYkxsV8lkwEN+mVAdSbc4vXj
e1+Wnlq37TK6WXbLNsds56dGp+DLg/ydTVHGitLOHPz0am84P9xi2obt4as8+bi0Mict8WzxyMWk
jtDprrrGe4Wpp+Nik5XXiLrVUeGv+qhuXGXOhTMHY/J7o1GRkawi167ysbXk0OWCypzclNjoy2Tx
op77gtCtkcrYpagmF2R+98WZs7dVxrKB+7KhKwMwAo9GkkhrAscUosoGZbwQmntY1BdbPLDizLNf
5FXwXINXBB86wNyx7bvUQctIcz1fPPJpsIu0MP5MQr7IdO7ygDf2R3G2H/5KuZoix8LWki3LvnDm
RwFm5+nluyB494eYaNvPqK6wZwR8vH+t/b30s9FxRUIZuYa/nXLlf2KUY9otW39khw9ekB57slDE
9wiJ2mSHGnnB4GvqECSfek8a8HpUAJ556qsLAolUUETQZzvzeURlUkyKADNy9/HxD910CJdFfJov
rsz87FP+zu3qnQlUGsUNg7tvI1zRiBh4RUYdWm0ruJbyZUwl5uyzatnaL/j0TdvO50sb8gsasGUe
LtyUfGkH287DhQxbYOvlzDx7r4Xg8r2c6aLMwnIpZrdi06EdroIriV+dLhGIFTjX1h1nDun2UhUR
pioinmtg1CaXAUXE89qwuvDskYN7ixUcvFliQYbkXISVJJ6JzRExvZYHv/DhTg720d7ksXVgGfzA
dT6pJ09EpDVwfEJ3RoXvljZEfnqXLBK244YD28JtGzIunEotxpxRcS1Bj5nmYQ6krnhEAVnxigim
u4+Xu5sRnizE2BavfrjzDU9Z9vlT3xUokKth1bqoL9iHVWfBLdx3Ht4WYiHISI77LreZDMDn5urC
Tc8Rd/AXrP3iQABHXZOdgpcF7Dxsim0+cpaUezpvuMoA/fbhmXhJwg2cFwS8ERVgKUjfFVclJeML
eb26zgMvOKNsMGiPq4mZzdGfBr26JDFjgNXAtgiKCHIh8g5uU95jDItPLtx5PGrVKx7xBdfRI7Ti
wndbLvTsfO5y7II/x3zgFeKckJPZxrFztccE8dGnvupZCjZpLMfEbUJWe7GLE7ZsUz20Ud7WRB9+
EOC2L1JhVUZuycuEH6eyMCOtSvXwSz1yNLVnh7NnUryidn6xxG82Nz9J2JJfUCkiFH13HswIV4SN
UMa2XuHLnJA9smW/Kszk1dSCzdG7gl5dkPneBVF5bolohddcpEGVMktPJ46oMJuwdfG0ZV/Ix+w8
3NmyotxKKWbg4cbHBZlff/pzqlr+8pOGPBl7UBHlygYVkSwn5sRX6sDrBnO3h/qyS77cfPA7ZfC7
sxcKRUd3rloX5J6JTDNsLCD1P3hG2TW+cOZrT4/dPj4u3LvXxBjfJyjEWXZ532F0meSRLuQU79+7
cy42XCmhikdcO6GOP4xhCefUl8j3CV7jiWUcOrhDFWLvQmbO9r2HloQGxSFbEnNfHRZoUfnDuwc/
V92FC1d/7CmKwHV+vIrEHdt+UEYhvBr/W+UXR8NfXe16eT/SnZbhKwMGDMcEShLHc/2ZS+vVf0gK
v3wnVnUneM5es3my/JjMop52KS3OzK4MCpnrxD8jrOhzBNzC1X8GXZSWktHTcyEji+Q2B/p4uXCv
VwgxnGsTsi501QJXO37vYv4yARmVqE1SUVKOea3avh6PS09Izs0Xj+mYAraTly1ddCGnN2/i4px8
wdCSNCTsqZ7hEUH+bqjn1bOkv1zhwqUlCccU2miEKxqh8fLcPNw5suzMkt5g54KCzCKJl4ePLS9Z
JCrOK5L6uXjyuZnN7m6mRMGpeGnwVmdXe3Yh4YnGHAQ5xWRoudoCAbHc580PFXbn05OSS4eLoItb
kEUk6F9E2YKgkL47SSpTc3vywjad7WbKECbm9HY/pejXhjUrXN1taTljWgS1uSi3J9CfKtyej6kl
Gr4VG7j4OPEkldcKes5FNOdlVsrnDh1pRl3xovMGXZqBnY8rT16ZUdDcc5y2vLRC0XIvfzejs0Km
rycf5T9p0NgFKgrfqXRRck5RT+0i0POmUvGGm4c9N18sftjK8HTyCEbcjFAHJGSZ14YtQfnbzqPn
Ks5FDYw5e8en6Tv6Jyg2GtBNwHEmh4Hxnos699yAQws4ZHhIXuD2bTt9ZBnJKRmnBeXiZsLC7/UI
L0wZg0h6+/yO7c1vRIa9sMXrhS2y8muZZ88lxKeJsBGPic7IwBRSQZ/obw9CsI0OsvC3HogKxPKS
kuPiKxpQ94ezIPTNJXRsjBGdRryi4aGx2ahIZVLxg2wThAz1kXHye6S5lTmVCl/UMCwafG0VRTEl
+dISyQInd1s+4cbHhCmqoOHF545tIUJfjwh4Y1fAG9sF2cnpZ+NSkm4PaofKIpL0LyLpgCIieiJ6
kgmYPDZdLmyQ9BECQiSTM5h8zsjX1YNcJuknIuhcdBynoWLB2XSM6PtrhxQVGmY6dCmRFY+8mwMV
CVeG8JPK1EFGVTmUyiRyOofPHDL/6nSoLqHaIu4bK1QhlSgwCyMe/tCV4Wnl0Yy4ZWYUR0XvCH19
Rd6W76sIsUyKyYpOx36XK+u7v1wqIB9feN8jNEskmKjg1Gfn+j/YiOYiIWnvhHga1V44tuvTu6pH
KHeBV9/7Lc69unfj1b24odcSn5DlwVs/sOVtPvj1iMckbMnQIxweHX8Q3JvORoowtv4F283Hl9+c
secE8pIov6B5eYaOvQaOekXD0CElmxmTx31gTOE42SqQMBHKSyPdSSs8fH2a7fCGs8UNAmlhBRE2
e6ErhkzCzLxatQXSln/hh00XfkCWmv8Sv5DVofvcTCWbv7vW342FjinHUFvtU0Q4k42a9HDeLiQZ
UozBNUX5qVAnoLORDShXtl5MISdIielTCnR8jBO3CAWBpLD//jibOWwpkdpB6stAk5NQBu9kG/H7
xA3mcI2QJ75cIEMXiVSsf/6xvkVhyUWP0qqe0zP5PLVKsj0fqjI8tTya2dsdxehBUYx5rA72tUVy
kJknYlra0msz81PTHmzXckUDPCyEsDD1noxtZ4sV99szNbNKKScKgiA39d64occCD8vBJydaci4k
fXk6T8Tg29kxsRGPSQhLcipRP8jJvmdaJ9vZ1cMCGysEJkctrTdLXFt/T9s+mkIKBD6SyTO2KxoE
GsMqlzPdlzjx1I2TZoe8LRw0HCZQdmk6apE7CXcKDHXliUvyKzvQZWYL6e5Lgtx5sgd9ot6LEFcl
nTkTm9aAWfDtB8b1VRWRgu/m5dJTRFzUIRqhZ4sEsaIZOa38nXsOhYrFh4+JK0nrjOyIkYMPfG7P
RVvY2nPHZj1hbUXkddnOdu6ZfYobov7pMCOkmAh1MEVMlyUe/IGS1yYoEEgY6GaZ9h7HfYkrD3UY
K2WEVJCRK5BbePi7DZx+icxP9Bjjefp49GSebevha0tHt4Ms01EqAzA0j2jEDZOWnj2dF7TLK3y5
TUZ03tcxOUd2rI/51iv+fE4+qpHIv7PQlfHbsR1n+ru3CVH8sbjAw2v3fWsbeCH9WkGDhM33XeDl
Ik3ctR/5kipRv33rgqCg8yfixab+69ZuXW6qtOox5Sj1+j3L6XlXcnIqmwk233+1D09ekl8hI4iO
kY4prYo/nROyK2z3dtnBmDwR3+v17aFo5F4+xqusQB4WP//Vfl4FKUVsp1VR69c497kacUO5GPPy
CQhZwhQQaMStJL+/T4EY6YpGPO+9zO+SAz5evnZ3JP1sbjPG9Xg5wgMvTvwuWV2e0grkTgpYxDeq
PZ9XTioQOQzHWW2LyQuvKR1JqBEGbo8K5wsyfsvJR8NtFh4vL+PLK3OKBns91EUUtHN789fJAlS2
wev8lIo0TD6JlozTcdk+4au2hwtiMgUE3W5ZWAgyH75IyCYNq46itPSKFWEbIheJonMEfI/wiDBf
zlgLXJCWGL96Z/j2TSIiFg3/u68O3/kcKrGGoTNSmfPd6bwvNoUfepcZi3KORht9vOyFcbuO3K1I
i4tfvm1NxPo3iYRrYgXbLeiNhUa1v8WeVfqP8k+fSfKJWvNuFBaTmCOl8908fN3oGYdO/Hiv8seT
mb67/N7cLmBfqJTi6JaFuhCFsd/nIXsKH7EyAMPxqCQJjSWlJSQWe6xZFuwbF5107likOGhrREDQ
Jq8X0G8SQXZaOmpLg7tH0ttJWzY3v74ldNGKtYtWo94d8nTmxCeXKK0kYfyhE/yo0Nf/39c70S8V
OT9+kegb6adM1yEVVtZiPr6r14bwmAxJQ1Fu4odHEpOUIz4jHhONeZ2IwtfuiQiPPoWe1Q3ZcWf+
5RYWMrZrJCpzP99/6s3I4C/+vRY5XGpzUz47bbthRU9XQloa++kpXmTwhg/9OEPOSyJGuKKRT9yS
+unBHRVr31gdvm+1al7SqS2qeUmq38WV1ypli3hYhdomUgb1Xm1rWZmnFh1SIhvkbk6BkT7hHDo5
MSc5dsfJ9JyhhgaVRRS+JyJs33OqIkpIxUN9JbLhhhHJkJybZajAN7zrp5qXFL+nZ14S+hXdmk9N
d0asPXIqHHn0Lp+J+xd77RgLHBXp1+8cxraHrzpwIBzVIzQYfzInJMx2mL078r8/EileuzNy7Z7n
SBdVrVCQn6tUZHHp5+8crIgKfzUy6gXVvKSTh3vnJRHC/IPbDpdHhW/YEbUGnUUkEBTnCJSOJ1QU
W6QNWyODdh5QzUtKP7hNPS9plMoADAOElgQeFvaMwC8OhzHOfRQZXQXTAIG+aBFa8tFZScATA27r
/nIoX1QgkCIjgs0PXB3mgRUe/E0AegQ8PCBJgOYQaAQg+I3VRqq/RMWZX35wKv4ezLUBxgGQJEBj
kG/l843/9zkGAOMPLOEGAACFAEkCAIBCgCQBAEAhQJIAAKAQIEkAAFAIkCQAACgESBIAABQCJAkA
AAoBkgQAAIV4LCSJZrcg8M3IOc59QlOOMYIgbjv/2IV/nI5yHFNUy7HBnur5elSgv63WE9/7RqPs
2c6smcvFAAB4LF4oofMXBK3xqSyKexBwhlw96x69fDJe9OTY+axa4cTLTU+t1Oqtrn7RKBUYzpy7
OvyFcZRMAHiceVzfcZPmnt+yEXscGRiNEjdkL1GEgCQBgJIJkSR8auCx42GMC2eyLQJCPMlogqKC
9C8PnUpQvSzO5gWuCw7xdHWfqvypoiQj7syX50pVwa2UoQRtM2JSsOcCfJ1NORWX/l/F7P9ZaIRh
pnt+/nYP2kOUvmPjN3lukd+/65Txwe69aar16ocOGTh4Tbjhg0qOFIqyF7sVW2N2eHAwLOTA35XL
jAl+2PzR57ltIwcm7GGoaJSbEwdlcehD4bZzDh1dz087GPEpqWVcn1djDgdYFp+J2KyMPWXh/vHx
KPfMIxH785+keMLAWYzPCwAAEABJREFU08bEWUl0l9Aw9pVTO17LEfE8NmwP33OASWyLTqpEimXE
tzWVV+TEnq+U8p3m+viEbIliSz9Sh+JCMEz91wXknIuNfEeAcbH27lwpvv4Nz4YfPo0jFzmUNuQN
bHPDhgwcFEt22KCSI4Si7Isg88zB08zdq/n5J2N/LJBhhKy8uG3kwIR9GCoapVTRb93qEQ4lrMwQ
Kl53c7Vnl+ZLaZaeTuSy3LYe7haJ+feUMSPZiopcWLQIeLyZyI5bRcreT5VBiiuvHvyUb/9pkHLh
7SqpuPS7dz/r2en62ZMprx5+P3y5Bz/5cq9JIso8pbYyyNBvsiLkc5E2F+Xm94bD7esLHiFkYL91
30cMKkkMF4qyP4SwKr+ggZAbCQryUtUGGsZfMkJgwn7+piGiUeKGfXcYMcZhQxEZt9bVhZuYTxi5
u5lKivNEFqq4tTJ7Tyc+UXm2uBkCqQKPNRM44lZbkFPeYyRIi3PyhHQ71GxIkSBH0D4+uv/CBeVg
068H3nBjciz4/Af+lOaitBLBmNuWKmRgUXLeyEnUQSUzBwaVxJ29XLiYMhQlf9X29W+HebprNvg1
TGBCjq2/m9EYw/+M7VDkgtki3HauM1MZ31FR9FtKhpBOxq1lG7mQEdlKiiBmIfCYM3FWUv+Qe4RM
QJCjSwwc47qF7vsgmHcv/fK5lIqKBgFB91odvoZLfxBORq5BNMeRQgb2Z+RAlcOFohy9HzRyYEJM
hI2d0Q4lVcWt9bG1Izxc8IazuSVF/GbklbO3oM9VRmQrh24b8Jgzgb4kpVL0gDP5ONnY5ATNfomX
C1F4cF/sWZW1glvwV48xbteQDB8ysD8jB6rEhglF+dXt0eyOkQMTasRoh+qJW+sxG7PliAvzhS3I
bpIscfX3MXJhDxGRDQAeOyaw42bp5mXfG3LP2cvDAjlfld0xQiHHZPKeJsee6hE4dWRJIoOaypGi
DdMLGj5kYD9GC1TZu1+/UJSDDyknkDlG7/P9iIEJMY0Y7VBk3FoBZuGzyoePHEnIJkJ2UwVhGxTq
ZUkIcopl4EgCHncm0r1t4bdze0PsBYGUzQ9GfmVxzq7zpEOXdIis8FsTOi0nugR389mwPcxjlBCg
HaJiAbHaNSR0jjRXRo64FQj7/jxCyMB+VsNIgSpz8GXDhKIclBtCVFmL+bmvCAjGKqVoxK2gdOTA
hBox2qGUcWvXOdkzZBmZZIAQQliZLcR83ZhYcZ4yUKWB/7vIHS6L3f7RV7ngVwIePybQl1R0IS7b
LmjPATJeq6gg88NDseQMANQ/yjyzN5r++upt58j+WnPe+VNfCkI32I10rIq0UwdPh29Ysv4QSqKa
l9Tv9+FDBvZn+KCSHbzhQ1EOOkjK50f4r68O3nmAyVDPSxopMKFmiEc5lLSisEgUZMmuzFANrhEN
pN3kZltbUFIL3Tbg8WdCQkuqp0qe+Sgiugq6EgDw1KJFaElYCQAAAAoBkgQAAIWYEF8ScS/pz0uS
MAAAAA0BKwkAAAoBkgQAAIUASQIAgEKAJAEAQCFAkgAAoBAgSQAAUAiQJAAAKARIEgAAFAIkCQAA
CgGSBAAAhQBJAgCAQoAkAQBAIUCSAACgECBJAABQCG0WJ/GZ444BAABMABpLkqbLVgIAAIwd6LgB
AEAhQJIAAKAQIEkAAFAIkCQAACgESBIAABQCJAkAAAoBkgQAAIUASQIAgEKAJAEAQCFAkgAAoBAg
SQAAUAiQJAAAKARIEgAAFAIkCQAACgGSBAAAhQBJAgCAQoAkAQBAIUCSAACgECBJAABQCJAkAAAo
BEgSAAAUAiQJAAAKAZIEAACFAEkCAIBCgCQBAEAhQJIAAKAQIEkAAFAIkCQAACgESBIAABQCJAkA
AAoBkgQAAIWgVUvbMQAAAGoAVhIAABQCJAkAAAoBkgQAAIUASQIAgEKAJAEAQCFAkgAAoBAgSQAA
UAiQJAAAKARIEgAAFAIkCQAACgGSBAAAhQBJAgCAQoAkAQBAIUCSAACgECBJAABQCJAkAAAoBEgS
AAAUAiQJAAAKAZIEAACFAEkCAIBCgCQBAEAhQJIAAKAQIEkAAFAIkCQAACgESBIAABQCJAkAAAoB
kgQAAIUASQIAgEKAJAEAQCFAkgAAoBAgSQAAUAiQJAAAKARIEgAAFAIkCQAACgGSBAAAhaBhmoPz
LHasf/aPjgZYg+D7E9eOlCmUX+vae8/+/H8cHOgYJmu9W1QSfbooRdQ11oPSOK9FLQpryV5/orZ2
+L0sZ8396S+2HOVneYMo5WLuoStiEfkXfd7aoL/7sx7s2ly5++Nr/27BeG6zf4pyIlJT/nTqPsd3
/j//x6r2bOL6i00STNd7ddCJJYa9KeSlua8eLr7bQQ8ID/p8Hqss+bf1p8XYrLlxf5mS9fekN2+2
44aWn3/oN5+J9iUahE1ZqbcOXVKdfTgGnoI8y92sV4+U3sWYr0Ut2+IoOvTRle9bjHftfC7MoPLt
j69dbEHFa//3D+d40x8kuftr4vpfUIaHxd57/j83WCmLhWioup/y660jWRLl/roeK5f88w+sq1//
+mZWOzEgmQGXPK8F1vD7lZdihaKRM9wxbAkjLF2cd6x2nWeDqoQo62bJt/8pz2rDAEALNJckGvOP
q+eGOeqVlYo4jvyI9TPzPs5OUdY/UxtDhkiUVdWKWUzxfmbmLkXL3RH1pS88G/s/2rRfPXZ/LPtL
SitThNg0N9s/vOKLNSfvvvmgsdXml1wVdZKfRPV3ZSMfpqu2oOh7mpn3s7bTmG1Zv1fdLRI1dDz4
2WGWw8xfxbeGSEg0yPRMLcz+8NJC047Ev1yRESOc4kbR95ghx9zqj+4seVXlxdJ2SZmYPMuoBS8T
pfxX1IA+dHSWF7TLsdFBxXJVRJ/mZhW2wZjRlri7QDHy/hwebyYPkyswjqOFg4FQ1DZihnsYXMJI
Q3dt8pxPb711o1JiYDzT28Y+GSQJ0BKNJQk3MvuDC46enDuPVPFWLfn7EouljvopBe2oNmf9krz8
F3IfnovHiajppgZ6+FiPqu+9xNa0qujnUsUYdu6svVHw8UWJqbfeTxuspjnqMx5IUtutS7f2FYzl
ICS1BaWH7t6PcrSdhjX9Gn/j5wEGj6nlUoeCu4OTVRW+ebhI4jbnxAZbD28Lh9+RBTH8KYpKDxVh
vFn6Ae4sSVHRodPiEYydvsiFldGni0c48hDnulG472KL5cKF371iNs2axSloGvFcupaOFpZY48Xf
FQHzeB483azqrjFkeIgS5ljwpjGx2tTrb566j4oQp9EZmmQbAPqisSRxeMaWTEwk6rJ/Bln8rRLM
zNKcjheoRUHVSzLFsIa7RR+frikf2zFxc8swFyzrdFXZWKuyHsPAOOAZYw7WllXa14IwmLl45q5Z
nciykNwt+famrLc58aa5bFlrhVsYc8Z4BkVjlpDlPW+K5e9D/tpVW1Z5V2Y7n8ezZJbebcG0hM5Z
+rynvYzuzUNmUb9fGBa2katZpJXU1nQRGR1jPAVNf5oLi4F1StqI0QwrfJqbMS6qunqzfdo81/mO
+t9Xj2Du9TJECUsaROUyJ2//+X9nlpy5UvzvovYxyi4ADEZjSWIY6KNWLWHyXlk5RVLUitSBY0pn
oM6M8leJsObfqfT5z9hOm2Yf5lb+e13TGGqn7sx5TtPaat4uaB9Dk0DoTVsVlLaK/NSQnxXdP5Wl
u1OY8kOD4f2f+0gSw8LqjxaYBijab/1XZr/Eft7dod1hhKJLgkSEPnZLcEgMZj7rNHPIX5i8AH+e
MiciyX8rs1pG98r1FgvWXPPrqIVpwPG2NsBaMI4h6rvh9i7GpldkY+k1Dy5hoq7y4xP0Hatnzn92
+nvPTo+4kfX2/yvNg44boBUaS5K8TUG28+bKN49lc5BXdV4n0azofSATIuGRU8Lo+PL33l74xyVO
HhnZv49WNXFDsxe99cuSS8ZeiWv/m/XFfxWWz7hEzJu5a6H49Uu9wtf265Ffdw7Vcavt497GxkRX
bVFZ1sI5Ac8MLao4XZeD/NwyBTHWbuJQKOr7uLf7/dLjax/7sZQutqp2eVvL77+XjzqwwLGw8DDF
GKYu7zkq/3bgTzOorR39FgxZwl3lBcWv7ymxtLaKfGX2H5+ZGfmM8M0M2dgeMADQD40liZC1SBSY
vQXHlNbEceRwsM4GkXrEjWOABKuLIC2IdglqSwa6HDRsNEot13V4xtkbu3/kpmTM1n6nBA0q3ZRg
1dj8Z3y9n51if6UpbwKcF0SL+GJB+x9IU2WIxmVqbYUcKPJSUdnDSNK4gnxJhy42ja0Yde0dzCyx
1pSfcv9d12Xp+8yOZ7jeFropZWMeIe0Dbsh0wNrvtnTVVldFJ9sGOFpZWuAMDCQJ0AaNJUkiFF6t
6pw2zfPgNgeOoyEmq7lYpuwj0FivRS0JYzbdqpJIDKYEWGCS/PujjXkh2TL840KepODqVdHYs6Bn
+YzbezwFx8bSm4lJWpTy13M4tacDI8eDfk6uHdnKsHRzfGWWGenHYRr/IeQZh6LKmIy+g/pEVkZN
mb+hw4BkPJvITVbT3HmmWFvKFWHtxLhyH/iS0IjbjeIzRe0P0cLxaQs93nNRGrNton//WpWn0J/p
xmHIkLLXpogwS5rotWdtPRxYeJlktLMMUcIcm+mfb7KU3xXmiTB7NysORtwSEmMZIgSAwWg+CaBD
8u332ZaveAQ48rCG+jOnc39VNeIOxd0qCeZvNt/CDJO13vo9K/qX8vLRmqulo3MAT/Lr/xNpoEio
0+Fo+0dld0MuLPvibD8neq+nA2vWz8uoHdHxrGvp5vKKv2oOjoH3PBcPi9Z//1csepDnLklVVUrV
dAeb/umYJvPdyVlRvybnHrrZPlG2QK8vCcPuKqr+/VCShJlOc/jjNOUnheDulaq7CmNvGxwNUpQ1
k981CEW1CgcHN57lJUn5aIcaXMKSqrLvf2e++IztH93RE0vw7/+X9wX02gBt0Zllb4tNFjTmi5uW
RHbcWP91VTkMGwMAoN3s7XGDjhNFhUcKhKBHAAComFQrCQAAoD/w2i0AABQCJAkAAAoBkgQAAIUA
SQIAgEKAJAEAQCFAkgAAoBAgSQAAUAiQJAAAKARIEgAAFAIkCQAACgGSBAAAhQBJAgCAQoAkAQBA
IUCSAACgECBJAABQCC2WcKM5h22L2eLK6Pdl8+VDH713TjTs8qY47+XDB7Z60of4SZS5a2N0khB7
+qDZLQgIX+3nZWvK4zGV5amQiBpEwobyisLUC+lJuS2wXCzwtKFnYWyEaUYXh+/kYq1PSKVNbXrG
HJXK6NvPtJXlZt68P0yICz0639XJxkAhaZbK9Dgc1P7kzbU1jaJmaX1F3qXLxYKHC/vF9Zwfuc7P
f57HM0bNd+49Di0Z5wW++dYXb/jN4BtxmHQaJhMJZJ04k8PhGJuZ2zu7LVr+nB9+IzELVAl4utBm
oduK5O82JZMf8BmBMUfXuoH3eaEAABAASURBVKjsJY7rhh2h+dt+zhEPlYZoSfr0r0nKM7pH7jy2
zonIPLXpg+uC8WlwNN4Mv1WhpOEmsauMT66SUr0dG8yNitoXqlzPU1ISf+TEZxeEUuUP3BlzNmwJ
f8GNiWF0NpuOAcBTxnj6khjOwTsj3fkPF/71aQCf6hO+TLW+sOBf+w/v7dEjhPj29c/3HIsXYADw
dDLO7m375evfXMIDURoZvpuX2rSsyEnKHdhlJYQliZkNGAA8lTysJJERBCV5sSdzegKxGS2KCl81
dVIDn1AdGs6mj6jabdc+3THH77XQT0ulGAA8XTysJKnGicrPnzp4vqezwfF4fUeQFxsDhqFDKmxQ
a42Fq7styDcAPGCc2gMhSo0+EWu3M9yN9Mgy3MJ2RpZEHrkr1s7NjBt6LQtetcDW3o5vxzdiKIfG
BZWCooL0H07mFvexHPCpi44dD/foMx+B47n+zKX1fY4lyz60e0vf2Qm44dwVwasWOtlb8Pl8NPSu
EAkEtUJBxbXMH871O/gD2BaBKMlyV3uuEY8cYZTVVggqikuyMzNT00orNLdkRAWZ2QK/ID4qKac1
63xSP7haMXH+eNzAfUnwq6FeHrZGbA55vRKBoLyisig3JyE5L184dAg99lTP8NV+7s58voWpJbpk
NDwqbKioKMk4l3A2s6VvYQZ+sHffwr6DtoJ/bfvor5ltvTsEf7B3T98d5IWfbTz84z3yvINvHyZI
2bHxu1Qxxvec/+orQYvc+DxOj4+/IiFy48850t4cuoevDniQQ0lzuVAgqKjMzsxJTbs79E2hwK0H
RmX8HtHi0thDsS5H1/tyyL/sQ9dvzT24N1mkaVvDLdxf37V+jWdPJZbLRASTx+NzeHwXT6/AJZlf
7Yn98XZPjSeaK+5VclA/iMu35Ki+aq6t6BP9mWguFyseHNzW/c1dm5TjWZh6EhDG5PFtPdDm6ROy
rvCH/ce+Sus37s71Wb7vg7DZnJ7sSJpFBJ1n52Rp5+T7XNAbmKI2N/HzfT+najKvihAWxp7MdN/h
Y4lhvIVrd4ZV7vi+aiKqNyrMNw9EveDc06rlzSIxhquud67fC5swSUVO7KcnvuvnzzJwXxG+O8rH
vkcpJKJmnGdkaWdEXvJCv8DTx/ZG56s1lFBIKiuLKkxxnM7nmzKGyIJCJFTtwLTnj226CZsXGLFp
d6gTY9g9aMoc+vXJYQOBm9o7G9k7u6pvSkH614dOJdx7ILgUufXAqIxnr0F67+rBT12PfehnSf5l
GhS1Nqfi2Nl7GoSyZc9YtO9AuC8PfVQU/Xbqy5OZOffaCPJZZeMbGvr6Oi9Lvs/Wo3y7Dw5/rqw9
RGXu3o255OzNV7bFbFJOAsg9s2Xb0EZHn4M3ZBw7dvBMqXoKAnp4hoXv3ORlyXFd88FO/IODn/dU
Tdx2zs53lZVSkPnZp3GJuUK13YcbOPv4bYhau4hPt5zh6s6lpQo1idjL5Xt48nnqP5izN23bRxze
dWa8VYlt8TJqhEiP5JXxR2Jjkx881bkzPMM3hSPd59i5+toyf8xtUxcYbugfte3jUFuysYvyfoiO
+zGtVCBVXq+nz5rIsBBnpsfqbdG2sTs+uJxPHq3tWvRn16LREd13H98Wwh+UB6Lt2pHPrpElOf+L
4+t7m7f6x8qcz99tQKMhuFvA1nVeygJheq2LWrXclqgozMjNyymW8Tz9Qp5z4vWmQTmMjPp4tdPA
HJLXy/OPCN+92oOD0S3dPGbz6b2SRKFbD4zGODsyBMmnDrrZHlqtrNM8rzd3BBRtS8ofW1NT2keq
eoOVxx2O6tPvkwqrkqKPFVWsj97lw2PYvvDu+optR368rUFV6HPw5oxDh3ecE/axpFqufX9sh3RT
9A4vDoP/QlRYTvE3ytnk5OxqlT7mnY47m9k3SVtxWtJeAcY7vtYD0wycO23Dgahw9LiWC7JzMfe5
fAZm5Ltl2z5sCFXiLnhxX4TXoCFMWdHpE3v7XsJQsJ39QjxJo0CSmfD1hdK+U8DEt3M/f6cZO/r+
Gue+KWjOK9bvVumRJO/gtiMPHifoejMv7y2ulBzeucaZzpuLjJSGLZ/mP+y0MqIlPzOfzCrhIV+n
/Ibvs4bbcPnQ9gdvApxLTyyIit7iwVHlcBkSHachcoiQilKPHNlB7PxiXT8Lizq3HhgL4/6OW9u1
mBNf58pUf5BOpYhp3DElpLksCQ2xU34UZX59crAfqqMiLe6HAmUvjOMRvs5DkwlQNJfQnoNXZMYm
D27MHcVpiYkqBz3f5+UlFspj0y3tVJ0RhZRQDD6oVJiXU6nANIJtserdTaQeoeaB2s+7h/eqhwVI
VdodZjFgVIDD5rs485FPrf/m5GLHHPXqORZqQ4wgFPLBP0sFGQX9pj/hFmSpKlu+oujcmcTB5q24
9MeTmaqhVfsloRM0ripKO/X5hb79fXTfUxJzK/OKBe3mruHrvEbKIdaRfz4xR9L3G8rcemBsTMBr
t9KqHw/FXlZPCqC7rF7/xhLD0dWDaxu8XP1wQ97f/CGngEsbMq5UqloXzyfAd+xjVejgC9QHry3I
KR/SapMKcgqa1Xle6GHXTxuY7gtc7fAh8nMWPXXfjY2vHKO9ZuC1bv3rc0mXiuTaGXLGNiFKOoI6
NqrzGi1CqrTCou95Ki4cXeL32hy/DREnK9Gfot8O/4H887XVRzSYH8Bz85o9xGOhLf/0sah3jnyV
2axqpXwflV2AEGRcEQx5fAFyzKvuLMMpcLnT2B42GtGcnVYywPgihLl/3bznzx9cbXUP8uWPkkNC
WJJxT/bgb6rcemCsTMhKAETl9c8/TSxX/2UaEhUeOJp84BZOLhaqj8g3KRjGK94hqqxUax3Ddu4Y
LAUVbAsnD/XBZRUFDUM3ZkImEDb3HNvVhWxtbeW5laonLmfu+uija4JnGPQ/Y4fg9t3UzKoxjrzg
U702rFA1D0H89zlqh5dUeHb/kR+KVY9c00U7onYvG9RRw5l8WyNyssVwmR8KUXFeuUq/+X77jm99
fYEFu/9xpZVV19LuqgfdcAN7T1u1q0dUmS8epqWJBflCtXVg6eZkOe5TPSSVOcUtQ/+EG7qMJYeE
6MfNr8/x27E3jfTZU+TWA2NnoibFCNLiDp60/WKdq8qptHVHQMU7IzmV2DxbS7UDAI3RyIbzURAi
gVSumg1lZOlshCeP6a1UnGfLUx+c6RWx7eTqYXbj9rhn0fANm6bqKsYWuL6hHKbhuAXt+UfQHokg
LzcvKTk9Na1KQ08KzeW5ILV/tyIvteLBIBchLv1qzzHe4ShyWgDGD9q1jSAOH+w7WMnm+zojSaos
utcw9nMS9zK/PhdwZLXyzRWeR/iBA+Hy5vLbeRm/Zcan5RcPtEON7PhM9UexQDTsnUID5zLMTTl2
xrXls7H88W2TRPPwY7RM/phy2A9q3HpAAyZunl5bTkzs51N37lT2UzieyKlUEnWkVDzM3hx2r8mj
IIhhe+l93SJjfyu1z8ExBo9vzxstAYPOJiehdJCd0HcOEts3vb6Qr67YHL7HQrQFbZU3ZCenxI99
CRHcyN1TXe8lFSUDeh1o6PDgnliOelSIH/JulJw43Dv6w3Xz8eIrhaxYo24CGg47HEWE70Qjlerr
MrL39EPbmh2y8muZ8RdS4tOqegaSmLye8pSjQh72maCQ9N4dNpMz7q8OoYMPd+ox5rA/lLj1gCZM
5NRhQhj/aaz70Sjl2DDpVNqQiwZZZUPvi00gfQ7enPjOO++labASCiGu+vHddxNneAY95xO4wMuD
36ODDNPZy8NmLw9dE3dkx5ExjD3hRnY9LUoibZYM2l96+/KH+02P7A8mX39Do4ofbCPePfxVZguB
WwStJmcwFaVlFmlqkqARpeijq+McA5f4+C/08nXrnTrEtJ8b8MbcgPCCMzveOZ8jxp5UKHHrAU2Y
2FUlkWPyy/0JRWrDBg2yrg20Hdq0kUt7O2t0HB/W/EE/9Y7vSqVjHfIY48FHAI2a/3gk+s9h//uH
/zn85fnC2gcjWHSX0E0DfNLDoOitugxs6HfcxJk/79qfXqveyXbN/qgNPoZ2S0LD0Vi+KOeH81pO
XCKEpQnf//DWxh1LXty962RmnuBBuXHcwvZtn0O6bwmZqKc8GaiQh7senM7pLUCpTKJRa3xIk2qM
OewPNW49oAETvtCtODfuw+g89bAs32drlJ/dUPdQKqrsudl0nsWwfmucx2erNam5trh5jC2i38G5
zIepQ+J7+d/t/2vokg1hexJ7pJY5OzTAfVRHL/KhitUWIptvOlyXpyI59r0veoqL4RS+f2/0dh8e
psi7kJBaiT0kBDm9S9m6/vdYYoX6S55PkD8azieaKwRqFy/G5fOGvRw674FDp7JP97NX5uhDzrrG
US8PezjGmsN+UOLWA5rwCNbe7ig+F/vZb+rVNjhz125dwh9ca4nKkiL1xHy6pRt/mPVNaDxbW7U3
QF55rUI2RklCB89/cHDTYasQbui/fevJ7z/85oP5zmQGaM7Llr8dFeg/xHBhR0XyGSS16prJ5duP
Oh5ONOcXqAuBMdVr9rBDkB35547tOl2iPjLDCHln5QVnPj+p8aoAXM/5r29/cZXnEDMwxLevH/z0
jLpdMUxdyC7JgzEmjGfrzh0me1y+u4Xa1qgtKKntzdMD5w5zSB9fHzez1owth7ihV9iLb29f8/oK
Ry5Fbj2gCY8kHAA5++bEvyrUD1IOjznEPtLKhPPqdshz83Ef8jazTX0X2qrnLmWmZPSdEtIjTjj2
oD3gFo4vR61BFSuQW5vU5+A9o8IDwW29Xl7m4WJnyxALSAcBznRZEPTC6uBg56EyjIaB71X2zDUc
i7e1o/xKuroiczxeHWGqJ4Hc0sf2/tZnHiNuxNb4+U7jTfV7OTT41SVDn0daUVKkdiGh8QTyfwJU
pOpz8n0X8odsvXw3n9mqZ4K8BBXpAx8UMmHU7xIy0UjooLQGHgtcR/Usj8pYcohu4obI4BdCg3zt
lJVCWkmBWw9owCOKUEKI736170yeZIRdOoounIlX9SZ4PhvWTeMObEk0uwWha5QrDShXaMrr41bs
kIrVnThGn2Egtp3fy6uDXljh58Luc3C+35uRnkN0HtkWqyJDZ5OvyeWdPV/ZxyQxmr3My3mo6s+x
MFV1RuSVhWNxPEtvp391Rt08LJ9b/3HktOFUCeeauvAevKRKLtcZNcdOq16HJTmndMhT8Pkq3ZdU
ZitnJJAvA59WzXymu6wICxo8OZvr+PI6H5WylCfH9XuZg2guKlY3UjtP1wFqgU/1WrXAFHtoRs8h
buAbGkTeRHlJ4m+qm0iJWw+MnUcXNEl6O2VvdKZo+B1I2dpzQjXt2z406lBEX1Wi2S0LP7Rd2R7k
lf/af+Js/xfcJIISgaqt23q4WyhrKm44e4kHOfgtLMwQdvQ9uOVzUV/sfzGwT4Xmzpjz9oGdW8n5
Cs0Z0afi+7+pwJkbtnOd4wCJZM9nNVsOAAAQAElEQVSY/2aEOj9nY9KLx1Qv23Jijh1U92GZHqt3
xhx+cUDXAOda+L8SefLbnaRLWyIo7ykvy+fCd0c4auO1IP13iwb4O3AkLluUjRCTZZ+M6/FSkV3s
vXFK0eR47DywPrhPEaEkr3+4bY1yUQHRtdi9A0eaOop+U9uADLfQnREP1JZ8xWxLMDuzx0J8KJQ5
PD10Dsl3aCM27QzlkxcVE9tbQ6hx64GxojPL3lbTNHZLXt25zpV09+BG9qSzUyESNJCDL0RD6pFj
X+UOP85K9th3HlpOTgqQXDm2bqhwALjFtA3b1788VzlcLWmoFZMDVTjb1JJHNgZJcfpXh06dvd02
5JE/Xq70Usmby4Wynrw1X9730Xs970z1O7gq26TX05Sj6g3KK+M/PfbZg5WwDbxe2bRvk4e6xyFp
eLDOifrgmFyQ8/WnsT9majI/pfft854vJILK8grUX6Dz7WxdVK9WyRuyz536LCa3guu583BUzxv2
zXm/5aifyURJ0smrIw/e8xe8+PG7wR7qp3lzbe8E1N6FROSVidEnPjtT1f8wNOcVa/dEBrhwsAd3
FkdebZVd0JB9OvZg7+IkAxIuW39ol49l3+LCyfmNot9O7DhJ33pUvRKARCAQEQqiIv2zL0rct6wN
sWP2lid5xooG0g4imrNPnvh86MVt+uVQImhQ7dSzQE3D5UOH954TDhAKStx6YAxoIUlDxnFTIbu8
5523kltGSo0etgfIld6GkyT1XjM8Q5b7+Xs6udgZqVYdKyrIS01Oj08TDvtMwg2cF/itWuI1283J
ntQvhag47/LpuK8uDHq9vufg9nZGqnc4awtyMq7kJKXl5Ax6ZQm3sAlcEhC00NVlKl/toJXLyHW/
igszklPi00TaPSPJw4YG+E/lW9qhDpQRp3fpn4rC7Mz0H09n5vQsecGeOn/f4fW+Azwx8pIvNx78
btSFX9g8rwU+IUt8vNz4luq10Mh1y8orKvPTUuKTh1+EjM2buyQg5DkP96l89RJu90pycjPj43Jy
RlyLA5XtmtAALzdb8sYpU2WcT/zuwl2RxaDFSQTpO97O9P/rUEuaKPOZ/cXuLWeGX+2gfw7lIkFF
ZWVeQd6133JS77WNkL1Jv/XAyGhjJQEAAEwQEIAbAAAKAZIEAACFAEkCAIBCgCQBAEAhQJIAAKAQ
IEkAAFAIkCQAACgESBIAABQCJAkAAAoBkgQAAIUASQIAgEKAJAEAQCFAkgAAoBAgSQAAUAiQJAAA
KARIEgAAFAIkCQAACgGSBAAAhQBJAgCAQoAkAQBAITSTJHxq4DfJ315PH2Y7s2aujeOb3/8j+eh8
7eIgagLNa/v+tAubgy1G35U91fP1oYMpP0loUCAYbvHqt/9IOx7o/LC3acST9jtLvz1x2/nHLvzj
dJRWkel64dqsinzxZR/Dh7gImt2CwDcj5/SNHzk+eaMM3CWRF5IP7V5ggGkB1/HlD94+fe4fqHWn
HV008Y2aRLNWSggzP39XwFPljO36alSwhzjlYEyOKpCWXCrIlxr5YpSDY+ezaoUTLzc9tXK0KEOP
M5KKyqKCBtGY4oopRMUl+VjDBIf9mdiz4GynwBVBHCwzXvtganT+gqA1PpVFcdcfRIgkmsvvlYgq
ZE99gDaa85Kw15/j58edic0ViASVgkdSIhoaDtKW/Mx81Ufcgh5IYC7iyuy0PoEG2UYYMDl0FJ+J
/vOZse1LiBL2/zUBm2AezVnGG0KY/9fN+RhAPsuNMElJ/MmkBCH2yJigvgx6+Cx/fXWAr5spIcg7
e+TE12kPnmNcz0VbI4N9p5pyGApRRd4PR4YJGcp2fPP4zhBpYmyF06oFTmT4QEHh2egTXw0ZAZXN
C1wXHOLp6j6VrzxsSUbcmS/PlYoJzG7F1pgdZMzXkAN/DyF3Ffyw+aPPc9swnOcfGf76ElcyDqWk
IS/5zMHonkcl2yIwIix8gasLnymXCIpy8xLOxJ0dIoqvgfuy4JeXuLq7oexhcpEgPy3us56DoE7u
seNhjAunsi0CgjxteVhJ7OaDX93GnJeFbY3wcecbMTBZbW7K54fihrXdyLi4a99Y7eWCcihvKEpL
/OxIkirC7VAH/zRj+e4vlggOvnZUVYGU8V3DV3nycWllTlri2WKPnVFOGR/s3pvWRnapju/dQJyJ
2JxUjIpo2eaY7fzU6BR8eZC/sylD3lyUdubgp1fzVRdiO+3l1QH+nq7KaJGy2nt5Z2NOjSnKa/+z
DL8bb9X+vW/yU7Zs/DlHqk74+vG9L0tPrdt2GT3t2LbuqyJCV/mgQlZIBJX5uek/xFzO4QbGHF3r
wsCwdXsvrUNpFHnHdm86x3wd1Rlx4tcVtqvQneUosg/t3pFrumro/BsEfnBg33PoIWq65+dv96Bj
iNJ3bPwmA5//xfFw3oWDEUdKpWO7CxncgBAfWx5DUVuQ8tWhM0nqkJ80vo/fhnVB/jNQnZQhgzEj
MzE2ZohAwaryT9wfW+xJVic+IchJjvsyJo/wDNqwzs/XjY8rG9FX6kY0Uq0b6r4POBttTDWQ6777
uCrqJ19ZOLIMVJLnRPjUOa9vCQ0ir0ghqShMjIlF7VF5ZgP/d/ce8qn88nSzf6gPajjS345E7M/V
wrCaCEmic2aE7bOozEhO+PwKP3B1UPi76wUbj5xVXjbX88Ujnwa7SAvjzyTki0znLg94Y38UZ/vh
YcJ20zluwRvwlIPvHssR8QOj1r/x7jZc+tFfMwcH4Dbi25rKK3Jiz1dK+U5zfXxCtkSxpWTobUHm
mYOnmbtX8/NPxv5YIMMIWXkxqUfBH7y/ZyGz/FrKlzGVmJvPmtBNR7hY5AfXKzDDwO3b9i1QZFyI
O1ggEEnpPFsnNk7HsbaBxYvTec58HlGZFJMiwIzcfXz8QzcdwmURn+aL1bvSXZaF4ZlnPnwtR8Bm
EpWYe1jUF1s8sOLMs1/kVfBcg1cEHzrA3LHtu9QhnkIGXpFRh1bbClQ5dPZZtWztF3z6pm3n86VD
HryjX9RYtuOGA9vCbRsyLpxKLcacFwTvXoKeAc3YcDD4get8Uk+eiEhr4PiE7owK3y1tiPz0rlgZ
/dzFjl6RmZBwWsZ29vD38XrjAyNi2+Efbz+SXjB32usHtr3AzvvXudj8YtQHZNq5mXJwGlGZ+dmn
/J3bA/DMU19dQDUfdRIbCMyWrDOoJbPTv3r3nQwJky1txriuw+S/LfvkiS/Z69/wbPjh0zhSDaUN
eeiC+/nFxnIXguUX4na9lifi+7y+fe3uHQ2CbUnoV/aMgI/3r7W/l342Oq5IKMPIYmTiyOkxZCtl
8EO2b6rIRTvn8H2CVq3etM8ij3A2rU1L/Oo307mhQWu2hxdVHE2oHK3WjXLfaWOtgdKSH/YfKX8l
vKdwUPE2Y7Zzdh/etAgrSTwTmyNiei0PfuHDnRzso73JPc8nnteG1YVnjxzcW6zg4M0irTp6E2Ml
ESVfv3PkR+Wz4vI9LHq/X6CPaXylkGBbBEUEuRB5B7cdOav8NT65cOfxqFWveMQXXK8Y8gLkJV8f
OpVA1v6WH/fH2h/fFrTO58fcywN3Fpd+9+5nPX9cP3sy5dXD74cv9+AnX64QVuUXNBByI0FBXmqa
Wsu4C4I3LDQqjzuoanXYucyM4m3RkaGr3PI+LzZydzaS5MZ+duRqz1lyh7nMltQjR1N7/jp7JsUr
aucXS/xmc/OTem+wMP3gp5eVD9UW3HbOm+s88IIzPRX6amJmc/SnQa8uScz4fmCkadzWK3yZE3rU
bFE/aq6mFmyO3hX06oJMpLODD04+k/skR9U6xFl2ed9htDOZ+kJO8f69O+diIyBIPnXwjNIuuHDm
a0+P3T4+Lty718SY9PbV9zZf7dnr6o+2cw4dXR+ykB9/u+oRRKDGuXwXriLv5KnPe4soWfW/lvyC
ShGh4FQWZqT15ETlkZZXxh46dZasM8qCEg6bf/G9kiKxApM2F+Xm97bJvj7csdwF+b3Eg9FXSSOl
Mumrkx6zo/z8nVPyczs4dq72mCA++lTv4zYJGwlRZuwO1VmSKzG799cs5P9rm/rpm3gPs/8UmcO8
JHTFI9a6ke87upxXx1gDibbi3Dzekr6FYzB3e6gvu+TLzQe/Uz6Nzl4oFB3duWpdkHtmj3mLyXJi
hunHjJkJkSR5ZV52jykorSgslwaQzwf0h4Wr/wy6KC0lo+dXQlySmtsc6OPlwr1eMWR/tfJBsHa0
c0ZBc4inhzv38qCd0dBJwIbVAbOn8nm9gecFfD4bqxAPPqiBywIPS3nJl+dLen7sqMjNLCfWzvYx
xQua84ub1zwXtvtdo4QLmYmZI4V+R2N54RFB/m5OZO9PffEKFy4tSajOc21uTlHPOXjOXrN5svyY
zKKeI0qLM7Mrg0LmOvHPCAeILM/Nw50jy84s6b29goLMIomXB+ogJItEgw4+8AJ9nHiSymsFPakJ
ETqUfC4fGxZU8wTqfBEygbAZ8zG1RC1crOy5rAhds9zD3RY9b9V7iyyQqVIlnXh/JyEWoGt8Yd2m
j3kpCeczM+61jXpOeZ86Q/IQ+R/LXRAUlPQUHCYRNkgwWz6XiRRTUlFSjnmt2r4ej0tPSM7NF498
qub8tBJ1N4dorhDIMLzkWrFaywiRQETQ+XZGOEZmZPhaRx9035vzMivlc03Vl6NJDRwI23S2mylD
mPigbKWVqbkNa1a4utvScm6rrh99I3rISjERkqQgiH6jFeRnsuOD/mWiOsF7Lurcc/1TyAWcoccX
FRKpTPLgWAqRFBnATMagnbmeofs+CObdS798LqWiokFA0L1Wh6/h0hlDHhWnc9h0jOH0xj++fqP/
L7VsOk60JH16EBOu3RAWtvO5sDcFhanJKWfjrucMUkzcwn3rgahALC8pOS4enVSs4CwIfXMJOvKD
DEtRhnv35yJdZs7e8Wn6jv4HKjYadEE0NhvtLJOKFb1Xj0oVFQXOZuJDHXzABeLoAom+RYfa9ohD
SPJ+O6ODoy4JjpPVwz1s077/z979xjSR7nsAn5PAEJtWEsoLuskWsgjHLJCTlmRHcmWBgCQCCQQv
RHo2NpcLsUQtUSDLuln/sCuQKBrd3chevRiMh2PkaOAEMAE9iGigm1heQA0W2VBOQnnRNqmd1HTK
i/NMy58ifwss5zm7309MRNvOn84z35l55mF+FUrr8xddT6zmWRvPKgt1RfFsKLM7HG+uVTVZdRpt
sTa9WGufMPR29D96/Gbt/ccr8M6AdQnZxvJvaisIQsCr89+beKrFv+6pqXae1BUdqVQfqXRPDRse
dXZ3Da5xhCPfP+9dXAUP+bNs85FZiJNl1m91q2z3Od7hFJj5SAqmBa7ASuTSUA/J3MBGZXd7wiQK
2cKXKThd2z5K7epQHbGtuBi7qe1q5/JuL8FpXr1Ln2SHRLZ0+R0ql0oYwer5cLVDYjLV8cJ446VW
f48V2W6K4rXbnOB1kdN1z/TDG+3Dy45djoNqdQAADs1JREFUpMfOd8Dj7X3N3/c1MxH7EtNzDh4l
bVrpLb3wYV+dNIFLUTiHzt8m19L+xVCrClaG4FJ7dbh5xm1+0Hp3ZFmUeHjril7AOZ4nrVAiF9vQ
/HkBy4bLWWaVuF9tBQXSvllJYND7mmPw2Eh1Viw70dFYP997wkZJCllmR0eokN1P3JMDZjq/+/kJ
s2/uXjh/90JINKfOO5xdWKOPZ89Vtts3Ne1tLf9mt8JaHCMv646/rGP3qjO5vJzcMxeUcvEWx7b6
4NZrdfPbfdm3R9Jz8edgWuAKJOl4Jiwikqz+wvEgVKqQhHm8vGv55tue3Y2k2fGBt+7EaCUz0Tew
yduKSrVa2Tvm24psRGxKQrjr7egq58ACObC4Pcz8xpbuSzq0L5RZeJtH8B1klt793jw4OnOYi5E6
f+xcr0PE8XbsUbNNmqAuj46VsytuHwiMh2wPYeHgFqFMUymZsOm1pmY3GUbtXJIydKZ5bGKjFkBu
Z0x51ImZseQCwTdfskNy8TLvFOlx33hveG8embTn7D+QIO+a9r2dlSdzseQOC7MF4gp6Fw8DCo5L
lDE7SbxOdDMJkYoIcjAQ/4ONUsZELG2+BXMWw8+3rEw8VxEdFyllyOmGmAvshuc76y2/uA97yBTW
iKjtbYXFBXhnfNw3xStTGtTRpAfj9ZZHUfmntk6r8233zNjkuL190765sHvjVYrF1Q2qBa6Yr3PM
4mSyktLiOowjc/Oz5hSM48WY2E3xnxlJ5Dyv62bHoSbNpTvKQ49fDJtsLqkiJVUdz/d+Xb9G93aY
UlujFe4ZrIIkMb8oL8L68IphxTvnpsiWyD9YUvBHY/Mkm8CVVxclhQXOdnqGOZiYn5HLTPPkjpvp
F8tIx4+DSZcqvrl34EXf83HSWyFPUB9SSYw3bv5oUX7ZoImxjg4Yxq3kdpsqoyQh1N4zPrNi8XiL
0cwfTCs+qDb1m6Wxhfqykrh113529FaL8UZNWcsddVePcYzsh6Rz7fP9YU9u1rR/2L3NvzXcfZrx
XY7mnC700Qi5bZR0tDSJnei9+1R854YHeetgb9eEWqsvO8H2kv5vOZddriJHy+AjSbCNjViZooyS
VONVgzcmNbdWpyZN3MXsoDnz4AtLflG5Lt3ebLQqkrSlRSnk9rbvNakq57I+yWUyDohdXZLEzAK1
zGkcEYdfCg7blINRcxl5mRKr4BuWyQe7/HP2CatQvD+v4DOenDiQO26m2cBpbGMrhMTll53PCR19
Tjq2nIJUkVbMyT2TY9segbl+qxO3e3GttrrCLrSS2/+JxdraLHLVZpv/MoJpgR8S3g096HjFaQur
tdYWsj+GRh8uyiPna9e7XzmYHbTbv2PBv+6rPOU8UVmQnq9JLyYnMKRX1dj1dHKN80avy9Tbatlf
frFKJvY4jT+sv33NsMpwAYehva459ERxVad4veYc7Wn7wVpQHr040/5rNxQninNrGyRh8+OS3vXV
f+ua0Jws4I5WZpD4clnJjZv+Act7cjSYsLiTEjhtaq7cP8TpZlNr5+J9/SXC9Mi1+rbTutzrf9eE
Md6Zkf6rD5Tl+ZK1135uovOmzpF9pjQju0J9hBHn+mrwBWnrq6w9ubFypbHGojlZrL1U7B8R01a5
MCJmY/wvt75qYqq15DKnhMyH3PTtHC/MDw/osNikOeO9241STXn1lX+Iu/J0773WqQJNMrOT+JHe
i1cia0s1N9q0ZDM/a+94KNX4BpGJPbtTdnUyl5tcEC7zjSq6f76jddB3jsL/0nqlTa7LLb94UDY/
Lino5bcMtjU+0JZnll0mX7J/XFLgp7e+Feb4WXIg5FKKNXlySZjLZibreKO3b9sjJzZodYvbvaFB
69/u94x5RcrFpQqiBa7Av35Wc8pNdt7yswf945K6zi+OS9oxf/hTjJKhk3+opKO1tOql5de/s/Mb
x+49dPabc6rJuuPNfbs4EhcgWL/t30T9PduTmJ+bxk6OzYpdj+Tyszwr3NrR/wp5BHRDJP1WkTsv
kWm6XK2/T81jfdVx+2rzmx296gfYeRRfuAHA7w8e4QYAFEEkAQBFEEkAQBFEEgBQBJEEABRBJAEA
RRBJAEARRBIAUGQLkbRK6avow6eePq3/klu9VtSuFMZaViZsWe0q8XHu/30i/5MIdvU3AwA9thBJ
vtJXh7n4zQeMrzCWeRcLYwmOafPb6an5chfhyTnZR7OUgQ/58ZU8s9rx27wAlNmN33Hb/cJY/EhP
5fF1Xg+m5BkA7KJgI2n10ldT/helysJqscJUDOteXggssDDWZotbMb6KVEf1mhKVUi7Wq5ocuNfa
2L70EMgIVXqtviAlLlywjA90dAc+5oZcuP3lrK9m2Yjiy5++OSI+OEnb/g8t+cs1fLv0rEGurwss
eSaWctZrj3H+wljTxsftjS1j/kc4rV/jDAB2VrCRtHrpK/GayFeIymoydDUbZVzG0ayyxUJggTZf
3IqNSqxtqsqLsr162nbL5I1Lzc6rrJUz39a0i8/9k+5Lv1SvTRbGu262jwmKAwVltVHhYYL1w6nw
0/dvtMqrtSlC/zVfoXCSOCRr5MuWKerYxdqTKvernra7Jm80l1H4hf66tGlp4deucQYAOyvoC7dV
S1/5u2msT2/rbvievvh41NpUV7tQCCzQpotbhSQWFx2KtvWeXyhc93h07MI3tcW5yU//f8CxJ7Eg
O5EZv1rV5K8W1zU4ee4nffYqTx6ds5gmLbw3hQ8sFL5srRVcbomKGbrcWNPpL31lMFbXXc4syO6Y
nzizdo0zANhZOzgIwGk2TDoWClFNmWweqa8Q2HK+4laKwuqyL4tUiRFrT0yqSFEpwizGRyPvFiuR
GQcnhYjYA3F7yLlViiqSmV2qFucv8cZsxZ5obr/cM00+vjCj96OD43aZMi1hsZLMihpnq60aAGzf
znVvLy8EJiwVAlv2sOHNFrdiJVJpKKPIbv579vIXnGIJNrEcUKhgDXhgsOC1B/1Uaf+MfDXdeLed
X1pOgXe7PKEyhWS+XOqaNc52pQI1wO/Jv+GpkpsqbiW4eRIxVuPV5hfLKwW4Z0zvGEF8rD0rCyhM
RpJla8UOBa/4hHxpuEK6FDGyiHBZmHfKuqUSQwCwDVuIpA1KX23W+sWteOuAYfpokULBT95fpSSJ
bWjCVsjtj4/qn/Bfu0kV6rjwNWbkFc9x2NA1lve91WR15exPU0XefzvrL32VmLlfzjh7p90YtwSw
y7YQSauUvtr0Zzdf3GrO/KC9i6sqaWpIfPKiTyzKLolP5VIUtlvn7w7Mvjc+6B1L1dZe1DCXO4yC
slBXJt7pX726mNticYalcoWHbcMOr3iP//Wy0x/LYEdXTlVJadlpoZu8QZqQffLz8JknrY9M7zde
IenHp3+qK2H79cfvorcbYPu2cuG2svTV1GY/GkRxK0EsBv/thE5zLDX7TBa5KPPOmEaHel6YfXu+
8PbZ12eZWn1B7f9liNWshnt/eMKVc6vNU3g31HK7VVqUp9cfCZsfl7TsDY5frn3VaNFrj+n0R/zj
ku41LY5LAoDdhHIAAEARPAkAACiCSAIAiiCSAIAiiCQAoAgiCQAogkgCAIogkgCAIogkAKAIIgkA
KIJIAgCKIJIAgCKIJACgCCIJACiCSAIAiiCSAIAiiCQAoAgiCQAogkgCAIogkgCAIogkAKAIIgkA
KIJIAgCKIJIAgCKIJACgCCIJACiCSAIAiiCSAIAiiCQAoAgiCQAogkgCAIogkgCAIogkAKAIIgkA
KIJIAgCKIJIAgCKIJACgCCIJACiCSAIAiiCSAIAiiCQAoAgiCQAogkgCAIogkgCAIogkAKAIIgkA
KIJIAgCKIJIAgCKIJACgCCIJACiCSAIAiiCSAIAiiCQAoAgiCQAogkgCAIogkgCAIiFMkLjPEhkA
gM0x/DwW1Pv/8KcYJQMAQAdcuAEARRBJAEARRBIAUASRBAAUQSQBAEUQSQBAEUQSAFAEkQQAFEEk
AQBFEEkAQBFEEgBQBJEEABRBJAEARRBJAEARRBIAUASRBAAUQSQBAEUQSQBAEUQSAFAk6HIAhII7
dFqXmxIXzlgnjYb+1paXRsf8S6xSdbpGk62KlDGM/fltff3LCT5Era9rLlb4XnfPTEwaO9qvdv6T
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
