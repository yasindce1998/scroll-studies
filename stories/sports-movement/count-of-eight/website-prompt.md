# Count of Eight — Website rebuild prompt

**Scroll / Studies · Vol. 08.02 · Sports & Movement**

Rebuild this finished editorial site in an empty directory. Read the same dance phrase in its footprints and the shape of its upper body.

## Scroll direction

Desktop: a pinned four-plate scene begins at the top of the scroll rail. Each quarter introduces a new plate; the final portion of each interval crossfades to its successor. Scrolling upward reverses the sequence. At widths below 960 px, heights below 680 px, or with reduced motion, the same illustrated steps open in normal document flow. The interactive activity works in both layouts.

1. **Counts 1–2 / Set** — Start with weight centered. The first step establishes the direction of the phrase.
2. **Counts 3–4 / Travel** — Shift the weight along a diagonal; each printed mark indicates the next contact.
3. **Counts 5–6 / Turn** — The body turns over the supporting foot as the free foot changes the line.
4. **Counts 7–8 / Finish** — Return the weight to a steady base, leaving the next direction open.

## Interactive activity: Change notation

Compare marks alone, an upper-body cue, and the closing pose. The controls expose Footprints, Full body, Closing pose. Keep the accompanying text readout in sync with the illustration.

## Rebuild and verify

1. Use `python3 tools/rebuild.py stories/sports-movement/count-of-eight/website-prompt.md ./rebuilds/count-of-eight` from the collection root, or create the files from the fenced blocks below. Copy the text exactly; decode `base64` blocks into raw bytes. Every block carries a SHA-256. No runtime asset download is required.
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
SHA-256: `5d6e6debd9e8c4c62373f476a685d586ee9320f217ed803fd0d7b7f66dd6f78a`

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
  --paper: #f5e8e5;
  --ink: #372443;
  --accent: #823f67;
  --wash: #e6cad9;
  --mat: #372443;
  --light: #fff1dc;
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
SHA-256: `b0ce299604ec9e57ba65815740e0fcc97c96d5a19464a24016c475efdd5dc0ca`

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
  "title": "Count of Eight",
  "deck": "Read the same dance phrase in its footprints and the shape of its upper body.",
  "layout": "feature",
  "visual": "Eight counts across the floor",
  "cover": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#372443\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M70 28L70 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M112 28L112 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M154 28L154 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M196 28L196 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M238 28L238 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M280 28L280 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M322 28L322 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M364 28L364 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M406 28L406 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M448 28L448 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M490 28L490 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M532 28L532 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M574 28L574 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M616 28L616 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M658 28L658 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 70L692 70\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 112L692 112\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 154L692 154\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 196L692 196\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 238L692 238\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 280L692 280\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 322L692 322\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 364L692 364\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 406L692 406\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"rotate(-22 210 301)\" opacity=\"1\"><ellipse cx=\"210\" cy=\"301\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"210\" y=\"307\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">1</text></g><g transform=\"rotate(-11 270 301)\" opacity=\"1\"><ellipse cx=\"270\" cy=\"301\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"270\" y=\"307\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">2</text></g><g transform=\"rotate(0 288 226)\" opacity=\"1\"><ellipse cx=\"288\" cy=\"226\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"288\" y=\"232\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">3</text></g><g transform=\"rotate(11 379 205)\" opacity=\"1\"><ellipse cx=\"379\" cy=\"205\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"379\" y=\"211\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">4</text></g><g transform=\"rotate(22 459 264)\" opacity=\"1\"><ellipse cx=\"459\" cy=\"264\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"459\" y=\"270\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">5</text></g><g transform=\"rotate(33 518 284)\" opacity=\"1\"><ellipse cx=\"518\" cy=\"284\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"518\" y=\"290\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">6</text></g><g transform=\"rotate(44 430 341)\" opacity=\"1\"><ellipse cx=\"430\" cy=\"341\" rx=\"21\" ry=\"31\" fill=\"#633f5f\" stroke=\"none\" stroke-width=\"1\"/><text x=\"430\" y=\"347\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">7</text></g><g transform=\"rotate(55 365 302)\" opacity=\"1\"><ellipse cx=\"365\" cy=\"302\" rx=\"21\" ry=\"31\" fill=\"#633f5f\" stroke=\"none\" stroke-width=\"1\"/><text x=\"365\" y=\"308\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">8</text></g><g transform=\"\" opacity=\"1\"><circle cx=\"394\" cy=\"107\" r=\"13\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M378 131L353 165L298 221M378 131L443 76\" fill=\"none\" stroke=\"#edd39b\" stroke-width=\"11\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"443\" cy=\"76\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"298\" cy=\"221\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/></g><text x=\"42\" y=\"67\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"start\">COUNTS 5–6</text></g>",
  "frames": [
    {
      "title": "Counts 1–2 / Set",
      "note": "Start with weight centered. The first step establishes the direction of the phrase.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#372443\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M70 28L70 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M112 28L112 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M154 28L154 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M196 28L196 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M238 28L238 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M280 28L280 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M322 28L322 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M364 28L364 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M406 28L406 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M448 28L448 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M490 28L490 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M532 28L532 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M574 28L574 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M616 28L616 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M658 28L658 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 70L692 70\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 112L692 112\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 154L692 154\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 196L692 196\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 238L692 238\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 280L692 280\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 322L692 322\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 364L692 364\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 406L692 406\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"rotate(-22 210 301)\" opacity=\"1\"><ellipse cx=\"210\" cy=\"301\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"210\" y=\"307\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">1</text></g><g transform=\"rotate(-11 270 301)\" opacity=\"1\"><ellipse cx=\"270\" cy=\"301\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"270\" y=\"307\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">2</text></g><g transform=\"rotate(0 288 226)\" opacity=\"1\"><ellipse cx=\"288\" cy=\"226\" rx=\"21\" ry=\"31\" fill=\"#633f5f\" stroke=\"none\" stroke-width=\"1\"/><text x=\"288\" y=\"232\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">3</text></g><g transform=\"rotate(11 379 205)\" opacity=\"1\"><ellipse cx=\"379\" cy=\"205\" rx=\"21\" ry=\"31\" fill=\"#633f5f\" stroke=\"none\" stroke-width=\"1\"/><text x=\"379\" y=\"211\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">4</text></g><g transform=\"rotate(22 459 264)\" opacity=\"1\"><ellipse cx=\"459\" cy=\"264\" rx=\"21\" ry=\"31\" fill=\"#633f5f\" stroke=\"none\" stroke-width=\"1\"/><text x=\"459\" y=\"270\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">5</text></g><g transform=\"rotate(33 518 284)\" opacity=\"1\"><ellipse cx=\"518\" cy=\"284\" rx=\"21\" ry=\"31\" fill=\"#633f5f\" stroke=\"none\" stroke-width=\"1\"/><text x=\"518\" y=\"290\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">6</text></g><g transform=\"rotate(44 430 341)\" opacity=\"1\"><ellipse cx=\"430\" cy=\"341\" rx=\"21\" ry=\"31\" fill=\"#633f5f\" stroke=\"none\" stroke-width=\"1\"/><text x=\"430\" y=\"347\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">7</text></g><g transform=\"rotate(55 365 302)\" opacity=\"1\"><ellipse cx=\"365\" cy=\"302\" rx=\"21\" ry=\"31\" fill=\"#633f5f\" stroke=\"none\" stroke-width=\"1\"/><text x=\"365\" y=\"308\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">8</text></g><g transform=\"\" opacity=\"1\"><circle cx=\"347\" cy=\"98\" r=\"13\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M347 122L345 174L318 232M347 122L381 135\" fill=\"none\" stroke=\"#edd39b\" stroke-width=\"11\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"381\" cy=\"135\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"318\" cy=\"232\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/></g><text x=\"42\" y=\"67\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"start\">COUNTS 1–2</text></g>"
    },
    {
      "title": "Counts 3–4 / Travel",
      "note": "Shift the weight along a diagonal; each printed mark indicates the next contact.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#372443\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M70 28L70 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M112 28L112 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M154 28L154 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M196 28L196 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M238 28L238 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M280 28L280 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M322 28L322 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M364 28L364 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M406 28L406 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M448 28L448 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M490 28L490 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M532 28L532 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M574 28L574 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M616 28L616 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M658 28L658 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 70L692 70\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 112L692 112\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 154L692 154\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 196L692 196\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 238L692 238\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 280L692 280\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 322L692 322\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 364L692 364\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 406L692 406\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"rotate(-22 210 301)\" opacity=\"1\"><ellipse cx=\"210\" cy=\"301\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"210\" y=\"307\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">1</text></g><g transform=\"rotate(-11 270 301)\" opacity=\"1\"><ellipse cx=\"270\" cy=\"301\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"270\" y=\"307\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">2</text></g><g transform=\"rotate(0 288 226)\" opacity=\"1\"><ellipse cx=\"288\" cy=\"226\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"288\" y=\"232\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">3</text></g><g transform=\"rotate(11 379 205)\" opacity=\"1\"><ellipse cx=\"379\" cy=\"205\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"379\" y=\"211\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">4</text></g><g transform=\"rotate(22 459 264)\" opacity=\"1\"><ellipse cx=\"459\" cy=\"264\" rx=\"21\" ry=\"31\" fill=\"#633f5f\" stroke=\"none\" stroke-width=\"1\"/><text x=\"459\" y=\"270\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">5</text></g><g transform=\"rotate(33 518 284)\" opacity=\"1\"><ellipse cx=\"518\" cy=\"284\" rx=\"21\" ry=\"31\" fill=\"#633f5f\" stroke=\"none\" stroke-width=\"1\"/><text x=\"518\" y=\"290\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">6</text></g><g transform=\"rotate(44 430 341)\" opacity=\"1\"><ellipse cx=\"430\" cy=\"341\" rx=\"21\" ry=\"31\" fill=\"#633f5f\" stroke=\"none\" stroke-width=\"1\"/><text x=\"430\" y=\"347\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">7</text></g><g transform=\"rotate(55 365 302)\" opacity=\"1\"><ellipse cx=\"365\" cy=\"302\" rx=\"21\" ry=\"31\" fill=\"#633f5f\" stroke=\"none\" stroke-width=\"1\"/><text x=\"365\" y=\"308\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">8</text></g><g transform=\"\" opacity=\"1\"><circle cx=\"335\" cy=\"101\" r=\"13\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M337 123L343 174L400 232M337 123L265 157\" fill=\"none\" stroke=\"#edd39b\" stroke-width=\"11\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"265\" cy=\"157\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"400\" cy=\"232\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/></g><text x=\"42\" y=\"67\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"start\">COUNTS 3–4</text></g>"
    },
    {
      "title": "Counts 5–6 / Turn",
      "note": "The body turns over the supporting foot as the free foot changes the line.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#372443\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M70 28L70 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M112 28L112 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M154 28L154 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M196 28L196 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M238 28L238 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M280 28L280 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M322 28L322 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M364 28L364 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M406 28L406 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M448 28L448 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M490 28L490 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M532 28L532 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M574 28L574 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M616 28L616 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M658 28L658 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 70L692 70\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 112L692 112\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 154L692 154\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 196L692 196\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 238L692 238\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 280L692 280\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 322L692 322\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 364L692 364\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 406L692 406\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"rotate(-22 210 301)\" opacity=\"1\"><ellipse cx=\"210\" cy=\"301\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"210\" y=\"307\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">1</text></g><g transform=\"rotate(-11 270 301)\" opacity=\"1\"><ellipse cx=\"270\" cy=\"301\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"270\" y=\"307\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">2</text></g><g transform=\"rotate(0 288 226)\" opacity=\"1\"><ellipse cx=\"288\" cy=\"226\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"288\" y=\"232\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">3</text></g><g transform=\"rotate(11 379 205)\" opacity=\"1\"><ellipse cx=\"379\" cy=\"205\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"379\" y=\"211\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">4</text></g><g transform=\"rotate(22 459 264)\" opacity=\"1\"><ellipse cx=\"459\" cy=\"264\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"459\" y=\"270\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">5</text></g><g transform=\"rotate(33 518 284)\" opacity=\"1\"><ellipse cx=\"518\" cy=\"284\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"518\" y=\"290\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">6</text></g><g transform=\"rotate(44 430 341)\" opacity=\"1\"><ellipse cx=\"430\" cy=\"341\" rx=\"21\" ry=\"31\" fill=\"#633f5f\" stroke=\"none\" stroke-width=\"1\"/><text x=\"430\" y=\"347\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">7</text></g><g transform=\"rotate(55 365 302)\" opacity=\"1\"><ellipse cx=\"365\" cy=\"302\" rx=\"21\" ry=\"31\" fill=\"#633f5f\" stroke=\"none\" stroke-width=\"1\"/><text x=\"365\" y=\"308\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">8</text></g><g transform=\"\" opacity=\"1\"><circle cx=\"394\" cy=\"107\" r=\"13\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M378 131L353 165L298 221M378 131L443 76\" fill=\"none\" stroke=\"#edd39b\" stroke-width=\"11\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"443\" cy=\"76\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"298\" cy=\"221\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/></g><text x=\"42\" y=\"67\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"start\">COUNTS 5–6</text></g>"
    },
    {
      "title": "Counts 7–8 / Finish",
      "note": "Return the weight to a steady base, leaving the next direction open.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#372443\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M70 28L70 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M112 28L112 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M154 28L154 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M196 28L196 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M238 28L238 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M280 28L280 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M322 28L322 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M364 28L364 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M406 28L406 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M448 28L448 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M490 28L490 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M532 28L532 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M574 28L574 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M616 28L616 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M658 28L658 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 70L692 70\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 112L692 112\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 154L692 154\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 196L692 196\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 238L692 238\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 280L692 280\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 322L692 322\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 364L692 364\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 406L692 406\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"rotate(-22 210 301)\" opacity=\"1\"><ellipse cx=\"210\" cy=\"301\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"210\" y=\"307\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">1</text></g><g transform=\"rotate(-11 270 301)\" opacity=\"1\"><ellipse cx=\"270\" cy=\"301\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"270\" y=\"307\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">2</text></g><g transform=\"rotate(0 288 226)\" opacity=\"1\"><ellipse cx=\"288\" cy=\"226\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"288\" y=\"232\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">3</text></g><g transform=\"rotate(11 379 205)\" opacity=\"1\"><ellipse cx=\"379\" cy=\"205\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"379\" y=\"211\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">4</text></g><g transform=\"rotate(22 459 264)\" opacity=\"1\"><ellipse cx=\"459\" cy=\"264\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"459\" y=\"270\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">5</text></g><g transform=\"rotate(33 518 284)\" opacity=\"1\"><ellipse cx=\"518\" cy=\"284\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"518\" y=\"290\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">6</text></g><g transform=\"rotate(44 430 341)\" opacity=\"1\"><ellipse cx=\"430\" cy=\"341\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"430\" y=\"347\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">7</text></g><g transform=\"rotate(55 365 302)\" opacity=\"1\"><ellipse cx=\"365\" cy=\"302\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"365\" y=\"308\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">8</text></g><g transform=\"\" opacity=\"1\"><circle cx=\"370\" cy=\"91\" r=\"13\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M368 113L368 168L377 225M368 113L432 135\" fill=\"none\" stroke=\"#edd39b\" stroke-width=\"11\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"432\" cy=\"135\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"377\" cy=\"225\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/></g><text x=\"42\" y=\"67\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"start\">COUNTS 7–8</text></g>"
    }
  ],
  "demoTitle": "Change notation",
  "demoIntro": "Compare marks alone, an upper-body cue, and the closing pose.",
  "control": "Dance view",
  "options": [
    {
      "title": "Footprints",
      "note": "The floor pattern isolates order and direction.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#372443\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M70 28L70 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M112 28L112 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M154 28L154 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M196 28L196 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M238 28L238 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M280 28L280 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M322 28L322 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M364 28L364 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M406 28L406 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M448 28L448 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M490 28L490 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M532 28L532 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M574 28L574 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M616 28L616 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M658 28L658 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 70L692 70\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 112L692 112\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 154L692 154\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 196L692 196\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 238L692 238\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 280L692 280\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 322L692 322\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 364L692 364\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 406L692 406\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"rotate(-22 210 301)\" opacity=\"1\"><ellipse cx=\"210\" cy=\"301\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"210\" y=\"307\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">1</text></g><g transform=\"rotate(-11 270 301)\" opacity=\"1\"><ellipse cx=\"270\" cy=\"301\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"270\" y=\"307\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">2</text></g><g transform=\"rotate(0 288 226)\" opacity=\"1\"><ellipse cx=\"288\" cy=\"226\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"288\" y=\"232\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">3</text></g><g transform=\"rotate(11 379 205)\" opacity=\"1\"><ellipse cx=\"379\" cy=\"205\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"379\" y=\"211\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">4</text></g><g transform=\"rotate(22 459 264)\" opacity=\"1\"><ellipse cx=\"459\" cy=\"264\" rx=\"21\" ry=\"31\" fill=\"#633f5f\" stroke=\"none\" stroke-width=\"1\"/><text x=\"459\" y=\"270\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">5</text></g><g transform=\"rotate(33 518 284)\" opacity=\"1\"><ellipse cx=\"518\" cy=\"284\" rx=\"21\" ry=\"31\" fill=\"#633f5f\" stroke=\"none\" stroke-width=\"1\"/><text x=\"518\" y=\"290\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">6</text></g><g transform=\"rotate(44 430 341)\" opacity=\"1\"><ellipse cx=\"430\" cy=\"341\" rx=\"21\" ry=\"31\" fill=\"#633f5f\" stroke=\"none\" stroke-width=\"1\"/><text x=\"430\" y=\"347\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">7</text></g><g transform=\"rotate(55 365 302)\" opacity=\"1\"><ellipse cx=\"365\" cy=\"302\" rx=\"21\" ry=\"31\" fill=\"#633f5f\" stroke=\"none\" stroke-width=\"1\"/><text x=\"365\" y=\"308\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">8</text></g><text x=\"42\" y=\"67\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"start\">COUNTS 3–4</text></g>"
    },
    {
      "title": "Full body",
      "note": "The upper-body cue shows the turn that footprints cannot show.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#372443\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M70 28L70 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M112 28L112 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M154 28L154 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M196 28L196 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M238 28L238 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M280 28L280 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M322 28L322 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M364 28L364 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M406 28L406 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M448 28L448 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M490 28L490 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M532 28L532 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M574 28L574 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M616 28L616 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M658 28L658 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 70L692 70\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 112L692 112\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 154L692 154\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 196L692 196\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 238L692 238\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 280L692 280\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 322L692 322\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 364L692 364\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 406L692 406\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"rotate(-22 210 301)\" opacity=\"1\"><ellipse cx=\"210\" cy=\"301\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"210\" y=\"307\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">1</text></g><g transform=\"rotate(-11 270 301)\" opacity=\"1\"><ellipse cx=\"270\" cy=\"301\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"270\" y=\"307\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">2</text></g><g transform=\"rotate(0 288 226)\" opacity=\"1\"><ellipse cx=\"288\" cy=\"226\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"288\" y=\"232\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">3</text></g><g transform=\"rotate(11 379 205)\" opacity=\"1\"><ellipse cx=\"379\" cy=\"205\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"379\" y=\"211\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">4</text></g><g transform=\"rotate(22 459 264)\" opacity=\"1\"><ellipse cx=\"459\" cy=\"264\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"459\" y=\"270\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">5</text></g><g transform=\"rotate(33 518 284)\" opacity=\"1\"><ellipse cx=\"518\" cy=\"284\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"518\" y=\"290\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">6</text></g><g transform=\"rotate(44 430 341)\" opacity=\"1\"><ellipse cx=\"430\" cy=\"341\" rx=\"21\" ry=\"31\" fill=\"#633f5f\" stroke=\"none\" stroke-width=\"1\"/><text x=\"430\" y=\"347\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">7</text></g><g transform=\"rotate(55 365 302)\" opacity=\"1\"><ellipse cx=\"365\" cy=\"302\" rx=\"21\" ry=\"31\" fill=\"#633f5f\" stroke=\"none\" stroke-width=\"1\"/><text x=\"365\" y=\"308\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">8</text></g><g transform=\"\" opacity=\"1\"><circle cx=\"394\" cy=\"107\" r=\"13\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M378 131L353 165L298 221M378 131L443 76\" fill=\"none\" stroke=\"#edd39b\" stroke-width=\"11\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"443\" cy=\"76\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"298\" cy=\"221\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/></g><text x=\"42\" y=\"67\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"start\">COUNTS 5–6</text></g>"
    },
    {
      "title": "Closing pose",
      "note": "The final count returns the weight to a stable base.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#372443\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M70 28L70 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M112 28L112 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M154 28L154 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M196 28L196 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M238 28L238 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M280 28L280 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M322 28L322 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M364 28L364 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M406 28L406 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M448 28L448 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M490 28L490 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M532 28L532 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M574 28L574 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M616 28L616 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M658 28L658 412\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 70L692 70\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 112L692 112\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 154L692 154\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 196L692 196\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 238L692 238\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 280L692 280\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 322L692 322\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 364L692 364\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 406L692 406\" fill=\"none\" stroke=\"#d7b1c5\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"rotate(-22 210 301)\" opacity=\"1\"><ellipse cx=\"210\" cy=\"301\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"210\" y=\"307\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">1</text></g><g transform=\"rotate(-11 270 301)\" opacity=\"1\"><ellipse cx=\"270\" cy=\"301\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"270\" y=\"307\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">2</text></g><g transform=\"rotate(0 288 226)\" opacity=\"1\"><ellipse cx=\"288\" cy=\"226\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"288\" y=\"232\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">3</text></g><g transform=\"rotate(11 379 205)\" opacity=\"1\"><ellipse cx=\"379\" cy=\"205\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"379\" y=\"211\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">4</text></g><g transform=\"rotate(22 459 264)\" opacity=\"1\"><ellipse cx=\"459\" cy=\"264\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"459\" y=\"270\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">5</text></g><g transform=\"rotate(33 518 284)\" opacity=\"1\"><ellipse cx=\"518\" cy=\"284\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"518\" y=\"290\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">6</text></g><g transform=\"rotate(44 430 341)\" opacity=\"1\"><ellipse cx=\"430\" cy=\"341\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"430\" y=\"347\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">7</text></g><g transform=\"rotate(55 365 302)\" opacity=\"1\"><ellipse cx=\"365\" cy=\"302\" rx=\"21\" ry=\"31\" fill=\"#cf8595\" stroke=\"none\" stroke-width=\"1\"/><text x=\"365\" y=\"308\" fill=\"#fff1d7\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">8</text></g><g transform=\"\" opacity=\"1\"><circle cx=\"370\" cy=\"91\" r=\"13\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M368 113L368 168L377 225M368 113L432 135\" fill=\"none\" stroke=\"#edd39b\" stroke-width=\"11\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"432\" cy=\"135\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"377\" cy=\"225\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/></g><text x=\"42\" y=\"67\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"start\">COUNTS 7–8</text></g>"
    }
  ],
  "sources": [],
  "method": "The plates are original illustrations made for this edition.",
  "audio": null,
  "table": null,
  "lab": null,
  "category": "Sports & Movement",
  "volume": "08",
  "issue": "02"
};
```

## File: `tests/behavior.json`
SHA-256: `a2d17cfb24a1cdea743ed4671a2b4daee8522fd6e62614ce5c18d9c8a80edee6`

```json
{
  "frames": [
    "Counts 1–2 / Set",
    "Counts 3–4 / Travel",
    "Counts 5–6 / Turn",
    "Counts 7–8 / Finish"
  ],
  "options": [
    "Footprints",
    "Full body",
    "Closing pose"
  ]
}
```

## File: `index.html`
SHA-256: `f485ab1a714ee3b88f9f7416dff6b4daf4c927363b261b8685e56ef684a29b09`

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#f5e8e5" />
  <meta name="description" content="Read the same dance phrase in its footprints and the shape of its upper body." />
  <title>Count of Eight — Scroll / Studies</title>
</head>
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>
</html>
```

## File: `package.json`
SHA-256: `6bb24f5b0d414f009cab9d4c742606cb3e130eaf6c637d25571ff4133cb52155`

```json
{
  "name": "scroll-studies-count-of-eight",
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
SHA-256: `a744976bed190e509f66b0f8eb43aeb52d29ea5dd902519e328510ddb4ac416e`

```json
{
  "name": "scroll-studies-count-of-eight",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "scroll-studies-count-of-eight",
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
SHA-256: `1828b8b4037d6b8f7ac10c299a94543109fc62eb3d6d83f8fd50147ab0d24bd7`

```base64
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
eAQcAAAAAADA4xFwAAAAAAAAj0fAAQAAAAAAPB4BBwAAAAAA8HgEHAAAAAAAwOMRcAAAAAAAAI9H
wAEAAAAAADweAQcAAAAAAPB4BBwAAAAAAMDjEXAAAAAAAACPR8ABAAAAAAA8HgEHAAAAAADweAQc
AAAAAADA4xFwAAAAAAAAj0fAAQAAAAAAPB4BBwAAAAAA8HgEHAAAAAAAwOMRcAAAAAAAAI9HwAEA
AAAAADweAQcAAAAAAPB4BBwAAAAAAMDjEXAAAAAAAACPR8ABAAAAAAA8HgEHAAAAAADweAQcAAAA
AADA4xFwAAAAAAAAj0fAAQAAAAAAPB4BBwAAAAAA8HgEHAAAAAAAwOMRcAAAAAAAAI9HwAEAAAAA
ADweAQcAAAAAAPB4BBwAAAAAAMDjEXAAAAAAAACPR8ABAAAAAAA8HgEHAAAAAADweAQcAAAAAADA
4xFwAAAAAAAAj0fAAQAAAAAAPB4BBwAAAAAA8HgEHAAAAAAAwOMRcAAAAAAAAI9HwAEAAAAAADwe
AQcAAAAAAPB4BBwAAAAAAMDjEXAAAAAAAACPR8ABAAAAAAA8HgEHAAAAAADweAQcAAAAAADA4xFw
AAAAAAAAj0fAAQAAAAAAPB4BBwAAAAAA8HgEHAAAAAAAwOMRcAAAAAAAAI9HwAEAAAAAADweAQcA
AAAAAPB4BBwAAAAAAMDjEXAAAAAAAACPR8ABAAAAAAA8HgEHAAAAAADweAQcAAAAAADA4xFwAAAA
AAAAj0fAAQAAAAAAPB4BBwAAAAAA8HgEHAAAAAAAwOMRcAAAAAAAAI9HwAEAAAAAADweAQcAAAAA
APB4BBwAAAAAAMDjEXAAAAAAAACPR8ABAAAAAAA8HgEHAAAAAADweAQcAAAAAADA4xFwAAAAAAAA
j0fAAQAAAAAAPB4BBwAAAAAA8HgEHAAAAAAAwOMRcAAAAAAAAI9HwAEAAAAAADweAQcAAAAAAPB4
BBwAAAAAAMDjEXAAAAAAAACPR8ABAAAAAAA8HgEHAAAAAADweAQcAAAAAADA4xFwAAAAAAAAj0fA
AQAAAAAAPB4BBwAAAAAA8HgEHAAAAAAAwOMRcAAAAAAAAI9HwAEAAAAAADweAQcAAAAAAPB4BBwA
AAAAAMDjEXAAAAAAAACPR8ABAAAAAAA8HgEHAAAAAADweAQcAAAAAADA4xFwAAAAAAAAj0fAAQAA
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
MgwtAg48EP7w2emfL/6Oz13pqNLc3FJy/qIYqLrGpqyS8u88NkHceTZHg+We6aIiVenrGq+OGeUj
7rqW1tavamx1jY33RLrRJtQ+owJHjxmp6Ecr0OHDh/v5uO9gOFtaHCManC2ebw4D4C5yWgtOm6Rq
rjZkmvbazcymig9/uTPbqpj0TNLqldEdVTKpDpn2s+37jXs2HwrZvMzQ/kfRJzRxzQdrgrs0H5Bu
cR/Y9MYnZ95Lz419ZXbnnXyn6djONGODwvDk+t8sm97R8qJaqhhs2W9y3XrjNGGxSRqFKbMsT6mf
v3JZl1YbN1TmGMfFLv0/6xLaa0Sd1enS9KOn4n8Y11nNri98b7uUbvhGfnftmnmdN9vrKrK2bv/F
MePmrZMMG3pUg7vsnXO5e49ZhDbmV+++ML3L2h0VFQ5N5xcDpTZ89fu/NXS5h++sNh3fuv3tzNy0
g3ERP+hRcy7PLg5Zkvra8vZGLraCP6a8+lFpphT3CDHhu9Kt4+nuO+G1hb/dsnZP+YndWabYZZ01
vb4elN5Un07bKqUb6hlr1qQs6ohznKaDW9amduYO1w2gLIs3vJY0010WaWO2vbbliMm4KzNh+rWN
sX22pz3d8Jn0zIq1K6P1o68v9oJVdP7Vll6zSarqa6e8+JOlCyI72v7UlxxMW5+afyR1z7Sw5F6P
e1cuU35h6Hf/451nI/w7dyv3azoAABAASURBVIt0dh3J2bPt2MT1i4K67pY+nC1dD9Pry7u1RdLN
//lvlk8IvLETmi4X7ktL2VF2+LfG+e8kdJxF1pyjH5a4/GKTtr0R2/XSsJ6zX88QB1/kr+tr0W5J
6T9pwUq1syC3tEQdkZiY3HXIjLrSI7uldEO/5N3XksK6niE3DuXX+IbOfTY06qzDmF9p081alrjg
ephYZ9r1S3e64ReVmLLuyY4GILaCjE0/25NnTN+0I2Tbjya17+fa3B3b3emGdsoPf560oH29Uqyw
a4P0ZP62t7JDfzPPMNrX8MS8JNWF3ByLIzh6+aq43ho02fNyxKx169d2Job1pvQtq7eW7d96YMaE
5yO67u3eDv3NGle7TMZT+pif7lka137JdF7OxqP7C6JWR/sK76CYxESNpSjbZNHOnJe0rGuSWlu4
+2ieQzH55dc3JXZ5vqnWbBX3xKhyDypmUcEDoa6p6cPTJeKuKLVccrYM6i760YLSAQ9T2i+n/lYp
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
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
AACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA
7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsE
HAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcA
AAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAA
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
QVQDAIoydP4CP28mAAAAAElFTkSuQmCC
```

## File: `reference/1440x900-scene.png`
SHA-256: `95b382681d81fa3ccb162cb55066c1b997c712ee67c07279e4c5391d40c2526e`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdCVzUdf7H8S8wBwwz
XMN9CHiACprhCZp4pqVWdpfbsa1bmx1b25blZttm27lutW3uVv7Laju3csusTM2jFPMgD/AAFZT7
PoZrDuD/Q8oQEBkY4PfD1/MxD2V+8/vN/Gbm95uZ3/v3/X6+qvGDpwsAAAAAAAAlcxYAAAAAAAAK
R8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFw
AAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAA
AAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAA
AFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAU
j4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPg
AAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAA
AAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAA
AKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAo
HgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfA
AQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAA
AAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAA
AEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQ
PAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+A
AwAAAQAAAKUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwA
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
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
YlxNPI6lzp9rUgzftdhuyJg2LM519JX4P1H2/hMQ410/tstbxPYsFtM3rC6KIyfWmKl769nrIgCo
tXQqNTE5WYnf2uzZTLpYKsfw8q0+mxmP2ep3x8SzYYlEIpVMxm1V3apkMpmoqyuVy1HMxPaQzKTT
5XJ5wiF53OLZsLq6ukw6FbdVdSOH5ImbOiQrlYmJiShmYnxIZscLhYh4EHAAAAAAwVODAwAAAAie
gAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6A
AwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoAD
AAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMA
AAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAA
AAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAA
CJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAI
noADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAie
gAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6A
AwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoAD
AAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMA
AAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAA
AAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAA
CJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAI
noADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAie
gAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6A
AwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoAD
AAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMA
AAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAA
AAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAA
CJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAI
noADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAie
gAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6A
AwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoAD
AAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMA
AAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAA
AAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAACJ6AAwAAAAiegAMAAAAInoADAAAA
CJ6AAwAAAAiegAMAAAAI3v8AAAD//waB+aAAAAAGSURBVAMA4hesWLR/fQsAAAAASUVORK5CYII=
```

## File: `reference/390x844-demo.png`
SHA-256: `8835039b25fc5c817da62f50048de2cdd21cb98830d7500322a97a055b104241`

```base64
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
```

## File: `reference/README.md`
SHA-256: `f20e40815cb276f5f9c86a241edd7c61e34095c30cae9db5306043865e7595ba`

```markdown
# Count of Eight — screenshot references

Headless Chromium 159.0.8154.6 on Linux; device scale 1, en-US, light color scheme.

- `1440x900-hero.png`: desktop opening.
- `1440x900-scene.png`: desktop plate 03 at 62% progress.
- `390x844-demo.png`: mobile activity with its second comparison selected.
```
