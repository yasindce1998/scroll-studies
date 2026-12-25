# How a House Stands — Website rebuild prompt

**Scroll / Studies · Vol. 02.02 · Architecture & Interiors**

Rebuild this finished editorial site in an empty directory. Raise a small timber frame, then follow the weight of its roof to the ground.

## Scroll direction

Desktop: a pinned four-plate scene begins at the top of the scroll rail. Each quarter introduces a new plate; the final portion of each interval crossfades to its successor. Scrolling upward reverses the sequence. At widths below 960 px, heights below 680 px, or with reduced motion, the same illustrated steps open in normal document flow. The interactive activity works in both layouts.

1. **Foundation** — Foundations transfer load to the ground. Their design depends on soil and site conditions.
2. **Walls and studs** — The wall framing carries gravity loads where its top plates support the roof structure.
3. **Roof framing** — The roof sends its weight to bearing walls. Openings require framing that can span the gap.
4. **Trace the force** — The dashed lines follow a simplified gravity load path. Wind and earthquake loads require their own paths.

## Motion layer

Lines drawn without a fill draw themselves. On load, the cover's strokes draw in over about 1.4 seconds, staggered. In the pinned scene, each plate's strokes draw as you scroll through the first half of its quarter and stay drawn, and each plate settles in from a 3.5% zoom. Scrolling upward undraws them in reverse. With reduced motion, below 960 px or below 680 px height, the strokes are simply drawn, with no zoom and no animation. Dashed lines are left alone. All of it lives in `src/motion.ts` and `src/motion.css`, loaded by a second script tag in `index.html`.

## Interactive activity: Read the cutaway

Choose which part of the build to inspect. The controls expose Ground, Timber frame, Gravity path. Keep the accompanying text readout in sync with the illustration.

## Rebuild and verify

1. Use `python3 tools/rebuild.py stories/architecture-interiors/how-a-house-stands/website-prompt.md ./rebuilds/how-a-house-stands` from the collection root, or create the files from the fenced blocks below. Copy the text exactly; decode `base64` blocks into raw bytes. Every block carries a SHA-256. No runtime asset download is required.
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
SHA-256: `08f42588c0af4ddd6d598e35bfa48fab31e0b6ca79e438963d8cc20c89582f4a`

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
  --paper: #242e27;
  --ink: #faf0d8;
  --accent: #f4c27a;
  --wash: #384539;
  --mat: #23332d;
  --light: #fff1cf;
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
SHA-256: `f2750e07d8c096728afd6b05a0894ec7021bcd18d4957820252736a04c1e8f8c`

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
  "title": "How a House Stands",
  "deck": "Raise a small timber frame, then follow the weight of its roof to the ground.",
  "layout": "feature",
  "visual": "From roof to soil",
  "cover": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#23332d\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M60 28L60 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M92 28L92 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M124 28L124 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M156 28L156 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M188 28L188 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 28L220 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M252 28L252 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M284 28L284 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M316 28L316 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M348 28L348 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 28L380 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M412 28L412 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M444 28L444 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M476 28L476 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M508 28L508 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 28L540 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M604 28L604 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M636 28L636 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M668 28L668 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 60L692 60\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 92L692 92\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 124L692 124\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 156L692 156\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 188L692 188\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 220L692 220\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 252L692 252\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 284L692 284\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 316L692 316\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 348L692 348\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 380L692 380\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 412L692 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M62 358L516 358L665 312L209 312Z\" fill=\"#546358\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M105 343L496 343L603 306L212 306Z\" fill=\"#adaf81\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"105\" y=\"343\" width=\"391\" height=\"30\" rx=\"0\" fill=\"#647067\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M120 340L120 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M172 340L172 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M224 340L224 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M276 340L276 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M328 340L328 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 340L380 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M432 340L432 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M484 340L484 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M105 346L497 172H117L305 68L497 172L595 125L407 21L305 68\" fill=\"none\" stroke=\"#e4b879\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M117 172L497 172\" fill=\"none\" stroke=\"#f0c787\" stroke-width=\"10\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M305 68L497 172V341M305 68L117 172V341\" fill=\"none\" stroke=\"#ff7459\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"15 9\"/><path d=\"M104 324L117 341L130 324M484 324L497 341L510 324\" fill=\"none\" stroke=\"#ff7459\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"50\" y=\"416\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">SCHEMATIC SECTION / GRAVITY LOAD PATH</text></g>",
  "frames": [
    {
      "title": "Foundation",
      "note": "Foundations transfer load to the ground. Their design depends on soil and site conditions.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#23332d\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M60 28L60 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M92 28L92 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M124 28L124 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M156 28L156 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M188 28L188 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 28L220 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M252 28L252 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M284 28L284 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M316 28L316 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M348 28L348 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 28L380 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M412 28L412 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M444 28L444 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M476 28L476 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M508 28L508 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 28L540 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M604 28L604 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M636 28L636 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M668 28L668 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 60L692 60\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 92L692 92\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 124L692 124\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 156L692 156\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 188L692 188\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 220L692 220\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 252L692 252\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 284L692 284\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 316L692 316\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 348L692 348\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 380L692 380\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 412L692 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M62 358L516 358L665 312L209 312Z\" fill=\"#546358\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M105 343L496 343L603 306L212 306Z\" fill=\"#adaf81\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"105\" y=\"343\" width=\"391\" height=\"30\" rx=\"0\" fill=\"#647067\" stroke=\"none\" stroke-width=\"1\"/><text x=\"50\" y=\"416\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">SCHEMATIC SECTION / GRAVITY LOAD PATH</text></g>"
    },
    {
      "title": "Walls and studs",
      "note": "The wall framing carries gravity loads where its top plates support the roof structure.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#23332d\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M60 28L60 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M92 28L92 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M124 28L124 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M156 28L156 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M188 28L188 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 28L220 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M252 28L252 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M284 28L284 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M316 28L316 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M348 28L348 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 28L380 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M412 28L412 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M444 28L444 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M476 28L476 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M508 28L508 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 28L540 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M604 28L604 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M636 28L636 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M668 28L668 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 60L692 60\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 92L692 92\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 124L692 124\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 156L692 156\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 188L692 188\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 220L692 220\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 252L692 252\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 284L692 284\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 316L692 316\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 348L692 348\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 380L692 380\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 412L692 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M62 358L516 358L665 312L209 312Z\" fill=\"#546358\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M105 343L496 343L603 306L212 306Z\" fill=\"#adaf81\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"105\" y=\"343\" width=\"391\" height=\"30\" rx=\"0\" fill=\"#647067\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M120 340L120 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M172 340L172 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M224 340L224 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M276 340L276 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M328 340L328 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 340L380 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M432 340L432 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M484 340L484 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"50\" y=\"416\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">SCHEMATIC SECTION / GRAVITY LOAD PATH</text></g>"
    },
    {
      "title": "Roof framing",
      "note": "The roof sends its weight to bearing walls. Openings require framing that can span the gap.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#23332d\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M60 28L60 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M92 28L92 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M124 28L124 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M156 28L156 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M188 28L188 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 28L220 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M252 28L252 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M284 28L284 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M316 28L316 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M348 28L348 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 28L380 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M412 28L412 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M444 28L444 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M476 28L476 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M508 28L508 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 28L540 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M604 28L604 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M636 28L636 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M668 28L668 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 60L692 60\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 92L692 92\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 124L692 124\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 156L692 156\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 188L692 188\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 220L692 220\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 252L692 252\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 284L692 284\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 316L692 316\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 348L692 348\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 380L692 380\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 412L692 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M62 358L516 358L665 312L209 312Z\" fill=\"#546358\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M105 343L496 343L603 306L212 306Z\" fill=\"#adaf81\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"105\" y=\"343\" width=\"391\" height=\"30\" rx=\"0\" fill=\"#647067\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M120 340L120 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M172 340L172 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M224 340L224 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M276 340L276 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M328 340L328 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 340L380 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M432 340L432 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M484 340L484 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M105 346L497 172H117L305 68L497 172L595 125L407 21L305 68\" fill=\"none\" stroke=\"#e4b879\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M117 172L497 172\" fill=\"none\" stroke=\"#f0c787\" stroke-width=\"10\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"50\" y=\"416\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">SCHEMATIC SECTION / GRAVITY LOAD PATH</text></g>"
    },
    {
      "title": "Trace the force",
      "note": "The dashed lines follow a simplified gravity load path. Wind and earthquake loads require their own paths.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#23332d\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M60 28L60 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M92 28L92 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M124 28L124 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M156 28L156 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M188 28L188 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 28L220 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M252 28L252 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M284 28L284 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M316 28L316 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M348 28L348 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 28L380 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M412 28L412 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M444 28L444 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M476 28L476 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M508 28L508 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 28L540 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M604 28L604 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M636 28L636 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M668 28L668 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 60L692 60\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 92L692 92\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 124L692 124\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 156L692 156\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 188L692 188\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 220L692 220\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 252L692 252\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 284L692 284\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 316L692 316\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 348L692 348\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 380L692 380\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 412L692 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M62 358L516 358L665 312L209 312Z\" fill=\"#546358\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M105 343L496 343L603 306L212 306Z\" fill=\"#adaf81\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"105\" y=\"343\" width=\"391\" height=\"30\" rx=\"0\" fill=\"#647067\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M120 340L120 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M172 340L172 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M224 340L224 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M276 340L276 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M328 340L328 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 340L380 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M432 340L432 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M484 340L484 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M105 346L497 172H117L305 68L497 172L595 125L407 21L305 68\" fill=\"none\" stroke=\"#e4b879\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M117 172L497 172\" fill=\"none\" stroke=\"#f0c787\" stroke-width=\"10\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M305 68L497 172V341M305 68L117 172V341\" fill=\"none\" stroke=\"#ff7459\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"15 9\"/><path d=\"M104 324L117 341L130 324M484 324L497 341L510 324\" fill=\"none\" stroke=\"#ff7459\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"50\" y=\"416\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">SCHEMATIC SECTION / GRAVITY LOAD PATH</text></g>"
    }
  ],
  "demoTitle": "Read the cutaway",
  "demoIntro": "Choose which part of the build to inspect.",
  "control": "Construction view",
  "options": [
    {
      "title": "Ground",
      "note": "The footing spreads load to the soil.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#23332d\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M60 28L60 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M92 28L92 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M124 28L124 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M156 28L156 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M188 28L188 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 28L220 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M252 28L252 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M284 28L284 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M316 28L316 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M348 28L348 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 28L380 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M412 28L412 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M444 28L444 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M476 28L476 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M508 28L508 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 28L540 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M604 28L604 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M636 28L636 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M668 28L668 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 60L692 60\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 92L692 92\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 124L692 124\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 156L692 156\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 188L692 188\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 220L692 220\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 252L692 252\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 284L692 284\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 316L692 316\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 348L692 348\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 380L692 380\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 412L692 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M62 358L516 358L665 312L209 312Z\" fill=\"#546358\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M105 343L496 343L603 306L212 306Z\" fill=\"#adaf81\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"105\" y=\"343\" width=\"391\" height=\"30\" rx=\"0\" fill=\"#647067\" stroke=\"none\" stroke-width=\"1\"/><text x=\"50\" y=\"416\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">SCHEMATIC SECTION / GRAVITY LOAD PATH</text></g>"
    },
    {
      "title": "Timber frame",
      "note": "Follow the members supporting the roof.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#23332d\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M60 28L60 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M92 28L92 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M124 28L124 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M156 28L156 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M188 28L188 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 28L220 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M252 28L252 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M284 28L284 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M316 28L316 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M348 28L348 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 28L380 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M412 28L412 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M444 28L444 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M476 28L476 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M508 28L508 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 28L540 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M604 28L604 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M636 28L636 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M668 28L668 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 60L692 60\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 92L692 92\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 124L692 124\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 156L692 156\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 188L692 188\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 220L692 220\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 252L692 252\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 284L692 284\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 316L692 316\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 348L692 348\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 380L692 380\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 412L692 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M62 358L516 358L665 312L209 312Z\" fill=\"#546358\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M105 343L496 343L603 306L212 306Z\" fill=\"#adaf81\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"105\" y=\"343\" width=\"391\" height=\"30\" rx=\"0\" fill=\"#647067\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M120 340L120 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M172 340L172 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M224 340L224 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M276 340L276 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M328 340L328 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 340L380 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M432 340L432 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M484 340L484 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M105 346L497 172H117L305 68L497 172L595 125L407 21L305 68\" fill=\"none\" stroke=\"#e4b879\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M117 172L497 172\" fill=\"none\" stroke=\"#f0c787\" stroke-width=\"10\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"50\" y=\"416\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">SCHEMATIC SECTION / GRAVITY LOAD PATH</text></g>"
    },
    {
      "title": "Gravity path",
      "note": "The roof reactions continue through the walls to the foundation.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#23332d\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M60 28L60 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M92 28L92 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M124 28L124 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M156 28L156 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M188 28L188 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 28L220 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M252 28L252 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M284 28L284 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M316 28L316 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M348 28L348 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 28L380 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M412 28L412 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M444 28L444 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M476 28L476 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M508 28L508 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 28L540 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M604 28L604 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M636 28L636 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M668 28L668 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 60L692 60\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 92L692 92\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 124L692 124\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 156L692 156\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 188L692 188\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 220L692 220\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 252L692 252\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 284L692 284\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 316L692 316\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 348L692 348\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 380L692 380\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 412L692 412\" fill=\"none\" stroke=\"#c8b987\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M62 358L516 358L665 312L209 312Z\" fill=\"#546358\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M105 343L496 343L603 306L212 306Z\" fill=\"#adaf81\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"105\" y=\"343\" width=\"391\" height=\"30\" rx=\"0\" fill=\"#647067\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M120 340L120 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M172 340L172 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M224 340L224 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M276 340L276 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M328 340L328 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 340L380 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M432 340L432 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M484 340L484 173\" fill=\"none\" stroke=\"#e5bb73\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M105 346L497 172H117L305 68L497 172L595 125L407 21L305 68\" fill=\"none\" stroke=\"#e4b879\" stroke-width=\"8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M117 172L497 172\" fill=\"none\" stroke=\"#f0c787\" stroke-width=\"10\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M305 68L497 172V341M305 68L117 172V341\" fill=\"none\" stroke=\"#ff7459\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"15 9\"/><path d=\"M104 324L117 341L130 324M484 324L497 341L510 324\" fill=\"none\" stroke=\"#ff7459\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"50\" y=\"416\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">SCHEMATIC SECTION / GRAVITY LOAD PATH</text></g>"
    }
  ],
  "sources": [],
  "method": "Concept diagram; no member sizing, connection specifications, or construction approval.",
  "audio": null,
  "table": null,
  "lab": null,
  "category": "Architecture & Interiors",
  "volume": "02",
  "issue": "02"
};
```

## File: `tests/behavior.json`
SHA-256: `522e896b252106c707b22e13c1a255d9ec9378643d7fe89f84d143598b93a11e`

```json
{
  "frames": [
    "Foundation",
    "Walls and studs",
    "Roof framing",
    "Trace the force"
  ],
  "options": [
    "Ground",
    "Timber frame",
    "Gravity path"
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
SHA-256: `189e88870982a7935e550b20ea8ab98cd8c246b9943e3374c5317b0934789252`

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#242e27" />
  <meta name="description" content="Raise a small timber frame, then follow the weight of its roof to the ground." />
  <title>How a House Stands — Scroll / Studies</title>
</head>
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script><script type="module" src="/src/motion.ts"></script></body>
</html>
```

## File: `package.json`
SHA-256: `4c1c7951849fe181fa78650a800e4c1e56c895b060adf84da1622e712527f2e2`

```json
{
  "name": "scroll-studies-how-a-house-stands",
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
SHA-256: `513ba8757fa53b532cba3dfafdf5b11ac2c5ccbeb5d818b2d095ff982dbde001`

```json
{
  "name": "scroll-studies-how-a-house-stands",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "scroll-studies-how-a-house-stands",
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
SHA-256: `4b866c2cbe394d2411260c321436459b7448e86aa22d86a16523ffe18761a74a`

```base64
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
AACweQg4AAAAAAAAAMDmIeAAAAAAAAAAAJuHgAMAAAAAAAAAbB4CDgAAAAAAAACweQg4AAAAAAAA
AMDmIeAAAAAAAAAAAJuHgAMAAAAAAAAAbB4CDgAAAAAAAACweQg4AAAAAAAAAMDmIeAAAAAAAAAA
AJuHgAMAAAAAAAAAbB4CDgAAAAAAAACweQg4AAAAAAAAAMDmIeAAAAAAAAAAAJuHgAMAAAAAAAAA
bB4CDgAAAAAAAACweQg4AAAAAAAAAMDmIeAAAAAAAAAAAJuHgAMAAAAAAAAAbB4CDgAAAAAAAACw
eQg4AAAAAAAAAMDmIeAAAAAAAAAAAJuHgAMAAAAAAAAAbB4CDgAAAAAAAACweQg4AAAAAAAAAMDm
IeAAAAAAAAAAAJuHgAMAAAAAAAAAbB4CDgAAAAAAAACweQg4AAAAAAAAAMDmIeAAAAAAAAAAAJuH
gAMAAAAAAAAAbB4CDgAAAAAAAACweQg4AAAAAAAAAMDmIeAAAAAAAAAAAJuHgAMAAAAAAAAAbB4C
DgAAAAAAAACweQg4AAAAAAAAAMDmIeAAAAAAAAAAAJuHgAMAAAAAAAAAbB4CDgAAAAAAAACweQg4
AAAAAAAAAMDmIeAAAAAAAAAAAJuHgAMAAAAAAAAAbB4CDgAAAAAAAACweQg4AAAAAAAAAMDmIeAA
AAAAAAAAAJuHgAMAAAAAAAAAbB4CDgAAAAAAAACweQg4AAAAAAAAAMDmIeAAAAAAAAAAAJuHgAMA
AAAAAAAAbB4CDgAAAAAAAACweQg4AAAAAAAAAMDmIeAAAAAAAAAAAJuHgAMAAAAAAAAAbB4CDgAA
AAAAAACweQg4AAAAAAAAAMDmIeAAAAAAAAAAAJuHgAMAAAAAAAAAbB4CDgAAAAAAAACweQg4AAAA
AAAAAMDmIeAAAAAAAAAAAJuHgAMAAAAAAAAAbB4CDgAAAAAAAACweQg4AAAAAAAAAMDmIeAAAAAA
AAAAAJuHgAMAAAAAAAAAbB4CDgAAAAAAAACweQg4AAAAAAAAAMDmIeAAAAAAAAAAAJuHgAMAAAAA
AAAAbB4CDgAAAAAAAACweQg4AAAAAAAAAMDmIeAAAAAAAAAAAJuHgAMAAAAAAAAAbB4CDgAAAAAA
AACweQg4AAAAAAAAAMDmIeAAAAAAAAAAAJuHgAMAAAAAAAAAbB4CDgAAAAAAAACweQg4AAAAAAAA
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
```

## File: `reference/1440x900-scene.png`
SHA-256: `7ad4ee4c2b6975677acaf8248cb3ace1328ef874d5851b8c26116dafc05fab97`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdB3wUdf7/8dlsdjfZ
9EoS0gskgUCoAUIRpEpRAZFiARWx3Yl3ev6uqL8Tvfvp6d+KithQEUQBpfcSCBBqaEmA9N5Ib7ub
Tf4TohwiZHdSlmx4PR/70JCd2Zmdmd3M9z3f+XwtgwZECAAAAAAAAObMQgAAAAAAADBzBBwAAAAA
AMDsEXAAAAAAAACzR8ABAAAAAADMHgEHAAAAAAAwewQcAAAAAADA7BFwAAAAAAAAs0fAAQAAAAAA
zB4BBwAAAAAAMHsEHAAAAAAAwOwRcAAAAAAAALNHwAEAAAAAAMweAQcAAAAAADB7BBwAAAAAAMDs
EXAAAAAAAACzR8ABAAAAAADMHgEHAAAAAAAwewQcAAAAAADA7BFwAAAAAAAAs0fAAQAAAAAAzB4B
BwAAAAAAMHsEHAAAAAAAwOwRcAAAAAAAALNHwAEAAAAAAMweAQcAAAAAADB7BBwAAAAAAMDsEXAA
AAAAAACzR8ABAAAAAADMHgEHAAAAAAAwewQcAAAAAADA7BFwAAAAAAAAs0fAAQAAAAAAzB4BBwAA
AAAAMHsEHAAAAAAAwOwRcAAAAAAAALNHwAEAAAAAAMweAQcAAAAAADB7BBwAAAAAAMDsEXAAAAAA
AACzR8ABAAAAAADMHgEHAAAAAAAwewQcAAAAAADA7BFwAAAAAAAAs0fAAQAAAAAAzB4BBwAAAAAA
MHsEHAAAAAAAwOwRcAAAAAAAALNHwAEAAAAAAMweAQcAAAAAADB7BBwAAAAAAMDsEXAAAAAAAACz
R8ABAAAAAADMHgEHAAAAAAAwewQcAAAAAADA7BFwAAAAAAAAs0fAAQAAAAAAzB4BBwAAAAAAMHsE
HAAAAAAAwOwRcAAAAAAAALNHwAEAAAAAAMweAQcAAAAAADB7BBwAAAAAAMDsEXAAAAAAAACzR8AB
AAAAAADMHgEHAAAAAAAwewQcAAAAAADA7BFwAAAAAAAAs0fAAQAAAAAAzB4BBwAAAAAAMHsEHAAA
AAAAwOwRcAAAAAAAALNHwAEAAAAAAMweAQcAAAAAADB7BBwAAAAAAMDsEXAAAAAAAACzR8ABAAAA
AADMHgEHAAAAAAAwewQcAAAAAADA7BFwAAAAAAAAs0fAAQAAAAAAzB4BBwAAAAAAMHsEHAAAAAAA
wOwRcAAAIAAAAMDcEXAAAAAAAACzR8ABAAAAAADMHgEHAAAAAAAwewQcAAAAAADA7BFwAAAAAAAA
s0fAAQAAAAAAzB4BBwAAAAAAMHsEHAAAAAAAwOwRcAAAAAAAALNHwAEAAAAAAMweAQcAAAAAADB7
BBwAAAAAAMDsEXAAAAAAAACzR8ABAAAAAADMHgEHAAAAAAAwewQcAAAAAADA7BFwAAAAAAAAs0fA
AQAAAAAAzB4BBwAAAAAAMHsEHAAAAAAAwOwRcAAAAAAAALNHwAEAAAAAAMweAQcAAAAAADB7BBwA
AAAAAMDsEXAAAAAAAACzR8ABAAAAAADMHgEHAAAAAAAwewQcAAAAAADA7BFwAAAAAAAAs0fAAQAA
AAAAzB4BBwAAAAAAMHsEHAAAAAAAwOwRcAAAAAAAALNHwAEAAAAAAMweAQcAAAAAADB7BBwAAAAA
AMDsEXAAAAAAAACzR8ABAAAAAADMHgEHAAAAAAAwewQcAAAAAADA7BFwAAAAAAAAs0fAAQAAAAAA
zB4BBwAAAAAAMHsEHAAAAAAAwOwRcAAAAAAAALNHwAEAAAAAAMweAQcAAAAAADB7BBwAAAAAAMDs
EXAAAAAAAACzR8ABAAAAAADMHgEHAAAAAAAwewQcAAAAAADA7BFwAAAAAAAAs0fAAQAAAAAAzB4B
BwAAAAAAMHsEHAAAAAAAwOwRcAAAAAAAALNHwAEAAAAAAMweAQcAAAAAADB7BBwAAAAAAMDsEXAA
AAAAAACzR8ABAAAAAADMHgEHAAAAAAAwewQcAAAAAADA7BFwAAAAAAAAs0fAAQAAAAAAzB4BBwAA
AAAAMHsEHAAAAAAAwOwRcAAAAAAAALNHwAEAAAAAAMweAQcAAAAAADB7BBwAAAAAAMDsEXAAAAAA
AACzR8ABAAAAAADMHgEHAAAAAAAwewQcAAAAAADA7BFwAAAAAAAAs0fAAQAAAAAAzB4BBwAAAAAA
MHsEHAAAAAAAwOwRcAAAAAAAALNHwAEAAAAAAMweAQcAAAAAADB7BBwAAAAAAMDsEXAAAAAAAACz
R8ABAAAAAADMHgEHAAAAAAAwewQcAAAAAADA7BFwAAAAAAAAs0fAAQAAAAAAzB4BBwAAAAAAMHsE
HAAAAAAAwOwRcAAAAAAAALNHwAEAAAAAAMweAQcAAAAAADB7BBwAAAAAAMDsEXAAAAAAAACzR8AB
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
eGZKY6PvlWOvPDH/ldisZb9Y9B21lJAYN0rTvqVn9q35+w3HHbEj7sqZMW/GuIW/ei5mzW9aC791
u4d968ExWhEQ/K3Zf7+2de3VcXJMoh0/7VsTSz+rbd8e98mys+Lm9PvvSj8iiSmT0iPkzONUy00p
F/RYio0IV8mFoY4bFjvK2XPYcek6UrssRt8EY6M7OSXucnO76DiNbxU02pTkOHcPHw4aphFysQRH
RI/tskepk6PjNb44KzI2apT8ojrh/nvS5Bdi75798jjfhqhDE0LlSOq2Kd+/7cSnxl6O+thhifLu
IlpCo+XDPLQva9teYo5j65f/5t3qbiXWWbwDcNSrY2I18uuB4XFdVyxiWOiV7boArjena5qa7XwN
9IyAAwAwKBqMNqM/Lss0bdqwY8rYebcn3hRs2XO60fpV+Rlx16jIsOCWs01VPf31l7zWFl8vD2dD
fdPpzhsNtBaLr7XiNjcYT8ttELW60e57U3OT6XRNDz04bE12+e2qFmt1TVPV6T/+v/v/2D7zodZm
+XNue11t0+nG0OTMm4fKr0aN/s6U0V0/njp2hGfL0dNdV0+tbmhdYovRZKjpeSiN8HjfQoWrpfZM
0+mu6cLZk3+tsn4/LiJOcp2pGcihPU//zx9fz7pz7d1DUrVtc1ZHm13yWrqaLZU1TT1e07T5rgCO
SYyKd1rkErjE/MPjW1q3yH7+Fp3TuUSrvMQuFzStx6rl69WRwQH2LmuiDnX57lgwGSq+ketFhDY5
5I96LI1yndrOFPxP4feXfEt3y54aOQ3y2k29lnPPtDflTb41zHF8w58Pf3n54zW4vzxtmpGsjYu0
n206V+9eq823Ls6GuqbTZ7qXbU3TiSNHvzrzL2/87ajp947+7wP/e6r1U8Nvu3WU7xL+sG/5HiFz
TlhqVpxjz+dn2n5rsv3fV5XT701OCbP9n0hLjBQ1hR98Vt9DCbetgHA1nW3d7Xty6TrqPFiMl1mk
rWxNjtYyaK6paTrd0yrYTtXJ15QT1YGNDedWIDwqzDeoZ0PV16d8u5mUfseY1kfJpE+YlN71w3E3
3xLuePuYrcejPjwqaqicHjTUHCipPn1G9ElnidX3VmIDcdSrQ5ucvl3X1uTbdTtfPttyRbsugOuO
3dH//nfXLQIOAMCgcDjdcrNODD63o/U+Za/H7nDKFzSKP/mq7Iej0r/1ndtjPivr6bmwboe77c5x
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
AMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDx
CDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIO
AAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAA
AAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAA
AIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDi
EXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQc
AAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAA
AAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAA
ABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADF
I+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4
AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAA
AAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAA
ACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACK
R8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFw
AAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAA
AAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAA
AFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAU
j4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPg
AAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAA
AAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAA
AKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAo
HgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4v1/AAAA//+2BpwSAAAABklEQVQD
AI3O9FFe3PsZAAAAAElFTkSuQmCC
```

## File: `reference/390x844-demo.png`
SHA-256: `ddc9c15b08b1b8370301cb0096352fc2ff74e31ff50ed0eabd218d68b70aca66`

```base64
iVBORw0KGgoAAAANSUhEUgAAAYYAAANMCAIAAADXDp1JAAAQAElEQVR4nOydCVxTV9r/L0tugCTs
IBAMi2wiytJKbA0dhdGCVtBaapWp1qnVWl+1delbdWbUd0btf9R2WsdaWztWO9haaqu2KmpBW2Jr
sGWRRfZAJBAghCUJkBuW/7kJSxK2C4JGfb6ffDTcnHvuuWf53XOec+5zzH2m+WMAAADGgSkGAABg
NIAkAQBgRIAkAQBgRIAkAQBgRIAkAQBgRIAkAQBgRIAkAQBgRIAkAQBgRIAkAQBgRIAkAQBgRIAk
AQBgRIAkAQBgRIAkAQBgRIAkAQBgRIAkAQBgRJg7TrDHAAAAjAPoJQEAYESAJAEAYESAJAEAYESA
JAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEA
YESAJAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEAYESA
JAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEA
YESAJAEAYESAJAEAYESAJAEAYESYYyOHZmP/xvMBz7rTscb6M+fzP6to1xw2nTzN86UnnIPdLXGF
PDu7/KOfpHc7KEdqZvXSspDnlEWbv5XWDBrINHjukwe5DN1DRGXh+pNVpZjVS8ufXOVuRh5qaxVJ
Gq/8XHKmol1NRvvkKs+2709mfFDRTrNx/Mufp87Eav7xn/zrTYNexs4/4OiLrva9f7fV/fOT3CtN
mN2kgKPLdI7r/AQAwJhg5j5p4ohOwMws5i0MXuFpJq6UY8524R7mJXn1d9XoOC3saffA9uY74tY2
a5swP5cgU9k1oUpNLVY7zsQ3uHjGj+UpTZ2Dh+oiP0Tr3Rbcx55GSGp+LGzILay/JSHaTGlBwW5h
1ur8vLryTqtAjm3YhHZBXpNUra5T0WdOcfCnK24UtrqE+q8MsBDeunO8gBgiYUjYLDvb2ywYbCtT
SYn4WnF9plAp7cDMTDs7O9V1TZ32zpaWbU03suuyi6WCuy0N1JUXAIAhGXEviWZrO9udRpQX7jlV
axcV9i7XfrY7/kshgXUQ185lXdE0Tgabc/DPkzhsK3uzZiWl5ooHP+FsL6n8obJ96HA1pVVHSlEv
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
DoiYHoDfOIamhwa+om3YGm1lYLjGxPNcazN2XSfnQ9FzJf1GacLK+esXVh+6Ws1EU43LuA5IcbDh
0izOSLoxd+/8tTsbjxy6IbUPmb8+gVzKMMiJ7eQ0JQPNDM5UoPxB01LFkiEr8Kgx95mzdtssLP9W
Rqa4iWC4RszjOhCleeRaXK1mWIXEr1qPXRGg5hYyd024Vd53V9LJuj105Zekfn0tZgeamVUfv5Aj
w218UTu1LT36r4tZLQPcmoI964M9KzhZR179V/qD2sh7VKu31c2pn74rK49fM58bvzIsXnOsXig4
/s+kb24Nv0pYUXx1x66mNa/Er1zH1S7rSH7/w55lHWhS6dhWpXR9wtzNb2vXJQkO7Olel4T6UKJG
WgiqQ3NtWERLdXnON+9fSNSu6WgsPLT378XLliWEz90wkxz2VBflpCMz6iC1RCHOKWmY7coQCbST
a6jfVFyN+XGqi3Mko1nJ2p5/9uDGxmWbly3bPpPs21fXVefnNY1q7KOWF11JFAesfGszi5y6Kjh3
+NihLM3wUy1J/uSY6yvxa/Z/tEVjyf7m+JXwBN5QkbWUJX5yyj5h/sq3uKwB1yWpm/mfvrujatma
eSt2zdeuSzq1VbMuiQqKYv6hz13XzJ+/+W0rut66pMFoL7l6ZGPjwvXxvMiEqXHogLI6M51/Ll86
mBmu+PrZLPbc7W+T4ltfJNj76YmeFQAoqmP7nFesn7v5P4swrKEg6ewF/MW5w49Q0C1/fnAXtmrN
wnf+m4ASUHop6QKxcO5gLwaJ0k8d9Fyx8ukVe1H+aBfvDFWBR027oq4U6Xv4vGXRdlZ0pbQ479re
zy+kkrYRjSQ1ZHxzXR2esCGOQWaa4LuDB5O6px2JISu/LP+brXuk61+J3/DWbDIPa6tFeQJtF7j/
raVjDx7YWtKY6F5Kd2rtnuuih2y1NDB+aJdKlu7a8XHqwzNxNmrAEwAAAEYESBIAAEYEDNwAADAi
oJcEAIARAZIEAIARAZIEAIARAZIEAIARAZIEAIARAZIEAIARAZIEAIARAZIEAIARAZIEAIARAZIE
AIARAZIEAIARAZIEAIARAZIEAIARAZIEAIARAZIEAIARAZIEAIARAZIEAIARAZIEAIARAZIEAIAR
AZIEAIARMeKtJQM8PDAAAABqFFRUjCj8aHa75adnYgAAAMPBCw/FRggM3AAAMCJAkgAAMCJAkgAA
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
mW6Go/n+wQJ89913qWk/DfSL8lbiZ58Gbnstfs+ZwLRLaTkFMiVu7z3Zw2s6ar0SNAgaOMJmUUaB
IioqPvJsfnIB03/J+g3LffVDELW3UnKbt0dsisNUxWculgxsnCZktcisEx4euzAyRUyQM263SRM4
Ji/hf5e1eBeXqcr76mzJUEs9EWzeqzvXME5nNtBdZqxaMxXL+uh0FnmKMLNIGhv5clxo+tFcemDk
us3Lg3VEUyUTVmFRwXGRCzFhM5pxyy8SYwDwaHK/JUkqk0rqa0+ePDngOoATJ07UyGpljYMMnGS5
72/9i3Dl8lXREctfj9AeU1UX8r/ZuyVxUKMymlnft+/EtjWLPzm7Co3XxJnJ+5K81sUydMOIs1Jv
1c+IciAKUtKEgxmnFUXHDh5zXLN43a4Ia4zI/vjtFaeEpAwSDbfSipq5ftmXBGVDT8Crai4e59Nj
1v4bDcrIdUnHVh/sXg8lTT+5/ShtU/z2H8nxWkP2pZPvSRav43SfJ89P3XfIfVP84p17mXS9dUkA
8KhhMmPOUyM6IcDDY+jNbHnhocPudvts5FwnW4fY2FhnZ2dkz0b2IzReQ/0jmbwhOeUK9nCBOy/c
+c+9gbmb1x64NLghSbNU0vnSjrfJKf8HBJWiAYAxBFW5goqKEZ3yYF4ouZx6xcvDk+GQwF4AABAA
SURBVGaBtxNqSwvL1rZWc5r5T+l8cdVDNSLBbaeFeHmHxr4VwbiTeJ4vwQAAuEce2Gu3wopy9MEe
ZnCXsE07N4bjNdmXjuxOLBrrl34B4HHkgUnSIwAhSn1lfirFwMLk3TOSMQAAhgZcuAEAYESAJAEA
YESAJAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEAYESAJAEAYESA
JAEAYESMy2u3vPBQDAAAYOSMvSSBkzAAAEYNDNwAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAi
QJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAixt4TQKc5zcTE
BAMA4JFHTYx5U4deEgAARgRIEgAARgRIEgAARgRIEgAARgRIEgAARgRIEgAARgRIEgAARsS4bJoE
ABSh08xip3NenOntbGt5Lafq2I+FlVIlBjzGgCQBDwZbK3zx055xXE8bK1x7ZPZUN/T5Pr3i2NXC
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
xpynRnRCgIcHPz1ziACd5jSK/gYBHWiToxdwJZc/z1JiAPCwoCaGbuq88NCCigpsJDz62wE8JKjv
JH97BwOAxx1YKgkAgBEBkgQAgBEBkgQAgBEBkgQAgBEBkgQAgBEBkgQAgBEBkgQAgBEBkgQAgBEx
9kslTdvhxQAAAEYJ9JIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIA
ADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAixtyFG23a
mn9+leA9eABF+oGth1zfPJbgT8eI7I/fXnFKSGAjhhX+6rcHYtkY1iz4YOmO1NFEMQJobrwFmxKi
pvu4O9HRn0T6h2+u/kY8vtcEgMcS2ICbAvZB69avmOeq+S6vKZPUCmXgORMAxoUxlyS18NKR1XkM
nPzOCI5f+1ooE32rSzv27qVKlSaAtKROiB9bT4ZB3yuNqq/BYtJUCrVBknB7Z297zbeKMyvWnryl
GORknMHClHLoOwHAPTD2vSS5qIgv0n5lYBFKDCMlSS4p5POL5N1B0OBu1SGdgRvmwj14ZHuUA4bV
p23fdzM4fmlMiLO8RHA68eTpLBpv5fJVkWGTmURZ+pl3D33Ll+hfD7edvnLboegwbwdcVV+WcvzD
3eeFPRfCHAMj31qzmBeoGXCpGsqyUg8f+vKSiOzj4C7cvUe2zyMvenNfYmNUPC/Yldmctn/pbn5V
n6zoj0M9Fp+4uBjDKk9u2HGRu/2E5hbuJB3ju0QvDPd2wso+3bjjks+qnQlcFJX2jOb6SmG+4OTR
7otiuPPL+9/fRsp05eldx8q4i5fz/FmKwpSkr94/L3SLfmldfES4B6O5WHD44JGv85U99+gcufLV
dZFB3q5MdMXmaiE/6di754ukIH/AI4eRDdwcuDsPRNA1X62nRGza6RclYgT7aps37h2xYg9Wqy8Z
mHXo0l2huPY73cF73pZ/sPC312sMPW68tZ/sjdbKiUpF0Ol23tzFBwO9HLfu/SJfZ+TlMGPbBmy0
4JPj35jc9yfNbUqQRo8UdfWYkwPT2sE9OML9oI8ttvHDS3pi6r5w2y669lZZUxdt8A+OqmVPcdce
cPKN2LVTWbX2CF+GJN1r1Z5/bArVZgKhwnBrV/95G/YHeOxafSizClQJeLQwthk3vDnt2Io/73gv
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
sY/bI7ABNwDcP3BO6PI4d2leZTPSR6b7vPjlwVjurpRK0KOxAiQJAEYCgTkGLt4Ub6f9q6447b3d
Om8FAfcMDNwAABgvYANuAAAebkCSAAAwIkCSAAAwIkCSAAAwIkCSAAAwIkCSAAAwIkCSAAAwIkCS
AAAwIkCSAAAwIkCSAAAwIkCSAAAwIkCSAAAwIkCSAAAwIkCSAAAwIkCSAAAwIkbjwo0XHooBAACM
AyOWpJE6ZAIAAKAODNwAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIA
ADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAi
QJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAiQJIA
ADAiQJIAADAiQJIAADAiQJIAADAiQJIAADAizKU1MgwAAMA4gF4SAABGBEgSAABGBEgSAABGBEgS
AABGBEgSAABGBEgSAABGBEgSAABGBEgSAABGBEgSAABGBEgSAABGBEgSAABGBEgSAABGBEgSAABG
BEgSAABGBEgSAABGBEgSAABGBEgSAABGBEgSAABGBEgSAABGBEgSAABGBEgSAABGBEgSAABGBEgS
AABGBEgSAABGBEgSAABGBMgzU64AABAASURBVEgSAABGBEgSAABGBEgSAABGBEgSAABGBEgSAABG
BEgSAABGBEgSAABGBEgSAABGBEgSAABGBEgSAABGhDk2cnD7CVtXPhnrZYHVSxL/m/5hsVpz2NST
G/r+S55eNAxrURYWl318puSarJNqpObMlev+EN+csep4ddXgodzCwk//eSJL811VX3/t6u39fFk9
+Rft6SVRH0Uw+oI23/3bvvTzcsxhcujpdd7EzZ9e/q+UxX3qi5fdqs79uOpqkxwzfXLxH4/NZvWe
oRJmL/+gpLCdNvtPUe/PYAjTrq06LcOmhZ9d7fTbf358K0OF27u+/87TM61QWEIqafqNn7v/uvbq
g2F4Cc1VMpZ/ICzErFZunLvRXbb/XX5is+2OzbPjre7+7770y3IMn+Dx0TtPPknrO6Xwyo+rzqME
D4qn5r40lyGkldJrV3I+zFBowptOjZ39xVyrG19ceUugIgxOs7Qnr+uCSW/yl/y3pn7oBLcPmsMI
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
woab0//8+kJmVElSAADePDtRux2U32BXiWv+x0/N+MzO0wfKG0P8cuHqK1amhhWW9Mrm5lj8gueP
+1pvtBqWw+mvHihVXn55YwmdkFHU9shk3XORxAi3IF7ofqQ2WnNz2Ai+ADcXUtqxG5SNXTE1xY3/
IsZrSxMjyjZbUWUSAgAAmfm9FUr8WyUditL6Ddfa/Zsh52orQkv+AAAAYeAPSgAAIBEQkgAAIBEg
LQkAAImAXhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIA
ACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQC
QhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIA
ACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQC
QhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIAACQCQhIA
ACQCQhIAACQCQhIAACQCQhIAACTi/wMAAP//1hdvfgAAAAZJREFUAwC8xGfGL9s+NQAAAABJRU5E
rkJggg==
```

## File: `reference/README.md`
SHA-256: `bd7e42d6a466d9352280b9af254dc7b50e459eb23e15c45cee4446b8016b140b`

```markdown
# How a House Stands — screenshot references

Headless Chromium 159.0.8154.6 on Linux; device scale 1, en-US, light color scheme.

- `1440x900-hero.png`: desktop opening.
- `1440x900-scene.png`: desktop plate 03 at 62% progress.
- `390x844-demo.png`: mobile activity with its second comparison selected.
```
