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
SHA-256: `025b221d1118945c5592a8a944cdde512411c012f201c66691cec4af51c71b5e`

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
SHA-256: `7e18b97437fcf44b906318144d3d58de85caad45b6f34ab8796d65101e9c67dd`

```json
{
  "name": "scroll-studies-count-of-eight",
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
SHA-256: `4ffe6d22be5017b58089a016284edf886bdbf0676d232eeb0223b689a2a33b8a`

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
SHA-256: `690abab39a7b57f4438f6a9fe6549c6216d6e6605f751ffad01ab3bfff5766fb`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdB1yT1/7H8QNZkIQ9
ZMgScOHCvXernXbvedv+u7cdeqvde9p129u9W1u7a7V11Lr3BBcoIHuPJJBAwv9BrddayYAMAp/3
zasX85zkScKTkPN9zvkdub64QAAAAAAAAHgzXwEAAAAAAODlCDgAAAAAAIDXI+AAAAAAAABej4AD
AAAAAAB4PQIOAAAAAADg9Qg4AAAAAACA1yPgAAAAAAAAXo+AAwAAAAAAeD0CDgAAAAAA4PUIOAAA
AAAAgNcj4AAAAAAAAF6PgAMAAAAAAHg9Ag4AAAAAAOD1CDgAAAAAAIDXI+AAAAAAAABej4ADAAAA
AAB4PQIOAAAAAADg9Qg4AAAAAACA1yPgAAAAAAAAXo+AAwAAAAAAeD0CDgAAAAAA4PUIOAAAAAAA
gNcj4AAAAAAAAF6PgAMAAAAAAHg9Ag4AAAAAAOD1CDgAAAAAAIDXI+AAAAAAAMC66mUP337+vSuL
BTouufAy+syF8z/6dP22PIMIjR80btylV0waFK3833Zj2Yb3P3zn1z3ZlY2a+P7Tr7jo6tMTtNL1
dbtfvvbpn44ejOpufXtPvujcS6ce3nREXdaPL3z40cq8KpO6W/rYW2dfNPbY3RoLv7n9wTczw896
7fG70zUnPiLrW+1mKlo558YPKy+a9cYVKUq72m/+5q3vflqZV2JSx6X3HzvjzL+eTtmyWXOeWGn4
e3PFsNnPPHt6hDDmfn7jnHezoi99e+4NaRpRsW7O5W+uFoMf+uyuyWFSs+pVT86Z+2tNyy20QXGp
/c+/6fKz0449qepVD8+Zu7TmuLtVj3nkmcenBrf8WLfj5Wtf+Olvb3f1pKeemTM++Mjjrdy6/J33
F6/aWq7XhvdJH3zWFWdOTwsWAAAAALyTKXfzN58uXrw++5DU+YqK75vWe9hp084eGaFs6ZI89oa4
6I2nx0UJDzna8Tnptujz3557a5qjfTdFaGpy37qgw501U978p2+dHz3n7f8bHibapvVXD23nXQGH
qXjhmw88tVPfcnAFaXV5G3/4Tpk+4riAo3rVC0/P/bVcHG4g8nYuWjry/NOPSzGE0ERFa3VFJZlb
vnikyBQ299ajkUTZshfmvdLSdVdolIaSrb/NnaV4/bWL+wYIdzFlLV28TfS+e0q8XQd03e537p23
IE+0hDWh4tDW9V/UhU8akZDS8oAV2vjkPik1Jl15drGhpUF8uFYblBKqEPbTBoWYag5tXfXK7Xkl
r8264eibv+Ut3Se3qDivqMok/SM6Piq8T9iJdxsSHx2qPHylMij5r62m/b/NuXf+btPhexY1u1f+
Vhk6YGxasFYAAAAA8EJF6569981V2sEXXHFNn/ggrWiszNudrWsUHYQqevK/Z/XVtfxoKlr3zgvL
TVOuufX0I11HdVR8G85MawZdcdcg4SQd/NXzWt4VcBjytubphWLYzMcfPydGKUyV+7OLtepjm037
V320VEo3gsbMnjXn9BilsSwz0/C3LrQy+eqnZ12Qajg8EqFow7qiG9JbhkuYcrcsWFkjlL3venvm
2aF7Xr7xhZ+yVv20dVrf8e4aYlCx56fvi0LHHTdsxCpTZV5msRBRk1764NpBUqhRV5aZZYg6GscE
D7/5vuE3C1PGV7fe+Et2/Ng5b1/hYFKjGHjTrGdPU2xoSYvyfnx/y1lPjYtSSddr+l5x1xtXVC+b
9eATK8XwO2Y+PjXixJsqky+VXuGEE59F5f7deSYRMuWWdx4dGdryEZOVqQsnmwQAAAC8VGXu5m2V
4dNn3nDDyL/CgpFDJrf8X/Wqhx97QupeiXcuG/vOsbHkpordP746f8H67BKdIiSlZaj4BYdHK+gy
Pr313p19/zVYt3DVhixD/IVX9l//5eYRd75xZ5+jXbmKHc/eOC9ryqyXb05x5PyoMiq1z9HxI1Hl
XyhXmVJ7D0qPUbbc29N5487tm7ds0dYiU9rFtwctert02suvnZmiOtK6ZfjJy7oz33hhWrzq+Dus
XvbwnDd0F73x4jix8IUbXs1uFNkPzlglbQiZcuc7jw4JFQ5o/dU7zFi24evP3pm/s2VeQlTy2Csu
uuGcPi333zJ74LEFqXe+c9+RF+f4gSRHfg669BzF6u+37C4OOuuFx+9OK1/2/vyPlu5pGSQS33vs
OWfeMGNAqPSk6nIXvf/ZF0uPDB7pPfmmy284MhvAWC3t94uFezLzaqSsRZEy9oGnr5kc7U39Nu8K
OBTKlqEBjVnrd2aNC+8bpgxN7XPcYWSqzNgh9aJFytirx8W0/BJUEX3Trd2dUhwdX6DLbel+K/oO
GRSvFKrkMelBP/1ak5VRbhof7JZfpilv5c+rdPGXntPb3nesUtHywCr3LN9amDI+Rhtg45m2hSpi
+EUjkn/9JXv/5izdkYCj7ZSHc6iqjM0b9vefnqpRRqc4LfsEAAAA4HbKgPBQsSVza17lyD5/79sH
j3107kOmv09Rqdv9zu0v/ChG3P3iLcNDa7Z9+uHLs58+9MjcB46cUdYVLf40+9KZM+8eES11iPLC
lvz+/crMK/ocmf1RvHXZBqmvdHq800Z/mwy7v14cesc1bzzSO6plLH3p17NWLs+alHJ43Lopd+dP
W8WgOwbHt94Dijp95ju6dk1Raf3VEy0J0VNPz12vPn/mrMfTg4pXzn/51RceyJ358rHEx8ozK97y
xZ+T7n70xbEpaqHLe+fep7+o7H39zLmT04NE3p4NGY06IULrst6594VFqhE3zL58eKpaenk/euuF
x3WzHj8nRrd1/sufFo2dPfOB9HBlZVFmRpHXjbj3riKjmr7nnDksVFSt/Oy2Gdeff80b36wrMx23
WaczSDlTSEJKaGsDFkzZHz0854bLHmwpJBE1+PyjI5RMpkqDqeUgUytbDmKF9nBvXLo3k3CLurzF
32cr06dNTrU3TlFGD750RrzCVPTT7AfPnnzPA/NWZtUJp1NqY0KlI1pnqNTZ/UqYst+8/PrJY69q
uVzw3w1/ParQ9GmXpqtF8frnrr152gWPPvv97kqjAAAAAOCltGnTbrgwufKzpy+YfPvV1zz6wJNf
Lcuobq3bULl12bLioOl3XD49LSI0OmXyTdecHV+z6tedf1XwUwy84vKrxyeEqpRKlTJ+3OQUnZQy
lLVsMRZu+HWPSJs8NsqZp5414869dcaA+AClMkCpTRk3Nqpm1cLsI9NZ8lYuy9L2njYiQriSlVfP
VLTzp/U1yTOuuWFqSlRYxKBzrrn1tCDpUWVW2HG/yuiz77xoclqw9DLq9i9blKWedscNl41PiAoI
jkobefZFQ6TUpjJj2bK86EtnXj59ZEJoWETfqefecE5Q5vcr84zCVFlj0kYPTJPaa0ITUsaePm6Q
Vw3fEF5XZFSZOvnZr/tnLl3209Itq9avf3NmdvZTf8V+9tHnFWWLwzMpHr1hekIrvy33/hIrty5e
lBc++c7+jhTgCR5+5xMLTt+8aOHK5Uu3bPz6nW1ZNW88dWaK+4qGtOpYDQ5lQsL/wsiAlMtee3Hs
uvWLf123bOWexS88nZU7y54MEgAAAECHFDz85tkL/lWdl5WduXXz8iWrnrjxl7gZd758x5DQE8c+
mHTF5Tpl9MCEv6ZjBIT3SVV/k5FbWTeupUegDU9J/d8EdmVC/7PSv3v515154yZH5W1ZnKEYNLt/
O0eU/41SHZ8W/78HGRA/7fT4H+ev3FYxYKwye/HCotBxlw9qa+lQu7X66ikrc4tN6r7px6IFTXxa
tHJpeZ7ONNxW90kZGt8n6siLbNLlFemU8QNTT+gst1xfoms5Lf3m8VdHxVfqRHz6yL6md+Zenp2c
Gj9o3MhJ4wb3JeBwOVVE39Mvli5X//nGrbPXL/t0/aUjjk6O0mrVUse6Kjersm7IyQdxKJNvee2G
+CXzHvw6+8dPt5x1dMSUUhmqbqnEUWcwGaX7b9RVGo7cmzt+mcbCVV/vNKWde1Zfh+vcaFOHXHDn
kAv+lfv5vY+9u3XxgoyxD4y0mfUojsQ3R7NVU2PLD0cmvPyDSVdY2TKGSR2qtfuVaKUGx2Ga+JGT
bxg5+ercZXNu/HDjrz+vuqjP9GgBAAAAwFupguPThkiX6Vfot8177J4fFq+6qP/ZCcJBR2oRHBMx
6LT+2qdWbsgb3HfhyrzQwTekO7k2olJ7/O6UUePGDfr0s5/WF6ZoV66qjD5rarybTsSe7NWbbPtm
/6tFeuKQGalnd1xXrLVenELb/+4P7jtZX2zcnA+iN6zcsz0jK3P+OwveCj/rkVl3j/emtS+9a4qK
PuvPlRty9Uf+ceS31agr+2v+hDI0bUDLGiRZy9/4dEexsaU0S+bWXN0J96EMH37FRdOihH7lzz9l
HL0rbUIf6YaNWZu35ZlERfbqrTVCBKWkuaMKpi5z2YIMxfAZI+IdiSRNFbuXLck6OstDeeSlMFRW
2lF0V6WIClMLUZ65tUgnTMX7d+TpWlY2Cf3nUzWWbZi/Pls6+hMGtP/9XZmxbtnWsqO/iyMfXqYa
nc5Nc4AAAAAAuJgiNCFIIWpKWpYC+Vs3uyVPiArXmoq2Fx/tf4m68t37DS0jvlsZgR6aPm5saNFP
n/78xcpyKX1w9UB1ZXT/aSPUmd8vXvDDTl3quLEpdpx7buUkcVv979XThiZEKQ1ZWUV/dZb0eRlF
Jm10vHTWWaXQBiiOFFg4zFCcUa4/+R0qQ+Ojtaa87furT7w+NT7UlLc6o+zkNwtLGXvOmbf++643
Pph7aXz5hpV5OuFNvGsER2Px0vlzl77TskBpaGNxVsvvMiQ15a/VQ4QydezVU5bN/bV8+2cvXPZD
y0KnpvQb3klPOLF7Htb//IuSl716eBDHIy3lM5VRg88f8fMTK/e8cu3N7ygb9YcrlZ51YkxYvuzJ
xzKPRH1K9aArbrh1fITdW1tTveH79cXxIx4Y4WAqVpn9xSPznzi8BKzSVHSoWPoQiR+YGmTHLSP6
TukdsnLL7rceO/tThTi8EFHyuJHxf/vIaNz+1tOXvlpT1fK+iZ5++bH6OvrMT995Y0lRcV7LCJcN
r75ww/zwSTffcln6ce9/U/YXs+Ys/muZ2El33nLZ0VI9y5596s1GbXhclMJUXFQivUvik1Oi3DFE
BgAAAIDT6bb+/PJC/bBxfaICWhaC0OXuWPD+nsbQSQNbpkiYQqOCTCuziivGRR2e6xGafub5KY99
NO+zPvede6TI6I954dPvHBwl3c9J7z0gedrp4T++9dshZfIt7hhPETzo9P6hty9fINRjZg+249yz
MjQqWqnLyyrWDw9rw4qzVl+9sMGXnvbzA59+9k7UNZemq4tXzn/j15q+N007PGsmKCU9XPfpsmX7
+1+QqqncuviL9TWilVdHm37mpelb3nj1nThx0V9FRhWDZgyJ7zvt6hHrn3vhzTdMF50vPQBRtm3l
+o2i96Wnx+v+/O2nyuhJ4/qnhElPbmdmsQidGuRdfTbvO+uWWAAAEABJREFUCjjUfS8693zTsmUr
87Irpd9Y/JgZZ95wxcjjqs4Gj50565nQD1/+emeJrqZKqAemh5/s161MmXLm2E/nLV/584LMwbdK
/XNVxOTZd+qeevONleVSuqHpO+mBR8/959Kq+uLD9TtaKLSVLZM7lHZvPSnT/vUL1jf2vWmyo5Gk
lMhcfVPhgu/Xb8/Lk3bXLX3Spf86d7p9NUqjpl4zp1i88/2e3cUGKSrqO+7Mu6/4x3pL0qunDYpL
a1m96ey0Y+/Yxsr92buzav76R1F2ZU1UxYnDRqryiqqO/qiO/2ur9Il2wwzFT0t3HsqS/hXU57Rp
V//r1EEdoGIIAAAAgDbQxvcek7Bs8acfZma19KFEaPyYKde8dNHYw/1wZcrp04YvfeeeGcv/WiY2
4YKnZypf/eyj2+99ztSyTOylT11+QbqVaKCl1GjfTz/MSps8Nt4dXWxtyuRpKcvfrexvZ3lRbdrk
89NeePPGm99t0zKxVl89zaCbZj4e9tk7rz624MgysXfMvOGcI1UAlCkzrrm76LOPbrz5TZPoNuKM
S09LzlvZyj5UMWc/Mkv7/vyPXnjs3ZbB/ork024Yfvj66bPnaj+d/9H78xY8ZVBow6Oiwvue07+l
dIOyOvPT77544UgnTp182jVzLkzwroDDR19cIOAZ+m3Pz3lgffKct28d6/IaNgAAAADgNUz7Fz9w
+8+hMx+fM9UtNSDqst64/YUNaXe+cR8rIXgx76rB0bkYDabUyTfcce5w0g0AAAAAOMZYturTxZmh
I84a4Z4Kl6a8pd8tK44+65xk0g2vxggOAAAAAEBHUbzw+Rue2qnsO/bqO4+fL+8qpv2L777xs6zQ
3mffdM3VU2MIOLwaAQcAAAAAwAGrV26eM2uecK/Pv34pKjrc/vaXXXBPcXG5cL34hOgPP3vW/vZ5
uUXXXP6A8BIzH7zu9DMnCC9BwAEAAAAAALweNTgAAAAAAIDXI+AAAAAAAABej4ADAAAAAAB4PQIO
AAAAAADg9Qg4AAAAAACA1yPgAAAAAAAAXo+AAwAAAAAAeD0CDgAAAAAA4PUIOAAAAAAAgNcj4AAA
AAAAAF6PgAMAAAAAAHg9Ag4AAAAAAOD1CDgAAAAAAIDXI+AAAAAAAABej4ADAAAAAAB4PQIOAAAA
AADg9Qg4AAAAAACA1yPgAAAAAAAAXo+AAwAAAAAAeD0CDgAAAAAA4PUIOAAAAAAAgNcj4AAAAAAA
AF6PgAMAAAAAAHg9ufAqG9fvFAAAAAAAwPWGjegvvIePvrhAAAAAAAAAeDOmqAAAAAAAAK9HwAEA
AAAAALweAQcAAAAAAPB6BBwAAAAAAMDrEXAAAAAAAACvR8ABAAAAAAC8HgEHAAAAAADwegQcAAAA
AADA6xFwAAAAAAAAr0fAAQAAAAAAvB4BBwAAAAAA8HoEHAAAAAAAwOsRcAAAAAAAAK9HwAEAAAAA
ALweAQcAAAAAAPB6BBwAAAgAAAB4OwIOAAAAAADg9Qg4AAAAAACA1yPgAAAAAAAAXo+AAwAAAAAA
eD0CDgAAAAAA4PUIOAAAAAAAgNcj4AAAAAAAAF6PgAMAAAAAAHg9Ag4AAAAAAOD1CDgAAAAAAIDX
I+AAAAAAAABej4ADAAAAAAB4PQIOAAAAAADg9Qg4AAAAAACA1yPgAAAAAAAAXo+AAwAAAAAAeD0C
DgAAAAAA4PUIOAAAAAAAgNcj4AAAAAAAAF6PgAMAAAAAAHg9Ag4AAAAAAOD1CDgAAAAAAIDXI+AA
AAAAAABej4ADAAAAAAB4PQIOAAAAAADg9Qg4AAAAAACA1yPgAAAAAAAAXo+AAwAAAAAAeD0CDgAA
AAAA4PUIOAAAAAAAgNcj4AAAAAAAAF6PgAMAAAAAAHg9Ag4AAAAAAOD1CDgAAAAAAIDXI+AAAAAA
AABej4ADAAAAAAB4PQIOAAAAAADg9Qg4AAAAAACA1yPgAAAAAAAAXo+AAwAAAAAAeD0CDgAAAAAA
4PUIOAAAAAAAgNcj4AAAAAAAAF6PgAMAAAAAAHg9Ag4AAAAAAOD1CDgAAAAAAIDXI+AAAAAAAABe
j4ADAAAAAAB4PQIOAAAAAADg9Qg4AAAAAACA1yPgAAAAAAAAXo+AAwAAAAAAeD0CDgAAAAAA4PUI
OAAAAAAAgNcj4AAAAAAAAF6PgAMAAAAAAHg9Ag4AAAAAAOD1CDgAAAAAAIDXI+AAAAAAAABej4AD
AAAAAAB4PQIOAAAAAADg9Qg4AAAAAACA1yPgAAAAAAAAXo+AAwAAAAAAeD0CDgAAAAAA4PUIOAAA
AAAAgNcj4AAAAAAAAF6PgAMAAAAAAHg9Ag4AAAAAAOD1CDgAAAAAAIDXI+AAAAAAAABej4ADAAAA
AAB4PQIOAAAAAADg9Qg4AAAAAACA1yPgAAAAAAAAXo+AAwAAAAAAeD0CDgAAAAAA4PUIOAAAAAAA
gNcj4AAAAAAAAF6PgAMAAAAAAHg9Ag4AAAAAAOD1CDgAAAAAAIDXI+AAAAAAAABej4ADAAAAAAB4
PQIOAAAAAADg9Qg4AAAAAACA1yPgAAAAAAAAXo+AAwAAAAAAeD0CDgAAAAAA4PUIOAAAAAAAgNcj
4AAAAAAAAF6PgAMAAAAAAHg9Ag4AAAAAAOD1CDgAAAAAAIDXI+AAAAAAAABej4ADAAAAAAB4PQIO
AAAAAADg9Qg4AAAAAACA1yPgAAAAAAAAXo+AAwAAAAAAeD0CDgAAAAAA4PUIOAAAAAAAgNcj4AAA
AAAAAF6PgAMAAAAAAHg9Ag4AAAAAAOD1CDgAAAAAAIDXI+AAAAAAAABej4ADAAAAAAB4PQIOAAAA
AADg9Qg4AAAAAACA1yPgAAAAAAAAXo+AAwAAAAAAeD0CDgAAAAAA4PUIOAAAAAAAgNcj4AAAAAAA
AF6PgAMAAAAAAHg9Ag4AAAAAAOD1CDgAAAAAAIDXI+AAAAAAAABej4ADAAAAAAB4PQIOAAAAAADg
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
REbHhAcGaguLyooKyoqKyrL3565euaWuzlr19M2bMm67+bFnX5hJwQt0WAQc7yuLXAAAEABJREFU
AHCU2l9+x5X9RDtcOD05uX/3AQMcmKpdVKyb+9iKgiJORgFoi4xdWTZPjHeLClMoFaKTWrNq6+MP
v2594MaV18wYP2l4cvKJKU9MbKR0ESJN+vnWOy7PPVjw54pNVoaBSH2/O2998uHHbpswebiAHdat
2ercdOOITet3/rZ49anTxggc9u7b30jHrZUGISGBV1577vgJQ0LDgk/YlJTUXboc++eObXt/W7Rq
4c8rWrurA1mHbr7hkWdfuu/4WwEdBwEHABx14bSkkIC2F9Bq9vExB6kHhAXaf5OMzLJHn/pTp3f+
gGoAXcTmzbYLcCR03vkpv/z0x0vPfdDc3Nxag4TEmIcfvz0xya5XICEp9sqk2ImTRzz+yBtWFtR8
7OE3bi6rvODi6a01uPLac6TLSTfZeZrdIS/Me7C1TdMmX9fmiSGpPROWrfq4ta3/ee3zr79aJKyq
qdY9//SJT9bPTzVuwlDpEhUVHhikjewWZtDXV1fX1VTX7t2bu3H99i2bMu1Z9ePt174YOWpgYKDW
ShsrS9JcesHdJcUVrW197qX7hw5v1wkPtzGbLc888fbS39daaTNqzKAH/v1/1l+rYwYM6iVdxo0f
8txT71ZV1560TXlZ1R03PfHYM3emp/exclc/LX6rtU2rV22Z8+ArrW3t2SvxrfceE0CbUIMDAI46
w/HSG8dYfH2MAepmucz+m6xYmTvr4eWkGwDaY9tmewpwxIjO6M/lG1589n0r6caUU0Z98OkzdqYb
x8TFR/33/cdPO3NCaw2kPb752udWTnHjiNfnfVJV9b8eskajvnvmNd/98sasOTeOHT8kpWfCkWVf
1Rr/mNjIPmkp55w35cln75n//byzz51s886lvvcPC5aILu/NVz+znm7ceucV0qtqZ7pxzIjRg975
5KlevXu01kCvN8ye+cKBA4cE0MEQcABAiz7JweEhbVx5ziyXmQI0wu664tKX448+2/HsS2ubmiwC
ANrh4IF8m23iO+MIjqLC0ueeftdKg9SeCQ/MvkG01T0zr+mbZq0k06svfXwoj5qjrZJO0R/f8T5l
2uhPv3rhrHMmq1RK6zcMCNDcde81r789R/rBesvFi1aJrm3lik3fLfjdSoNzzpt6/oWnijYJDQl8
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
Fre2VaFU3HTLJcKW8y84Zf7nvxiNra5V+dMPyy+85DR7Am77fb9gqZWt0r4uufwMYbceKfH79ua0
tjX/UHFxUXlUdLhoh5df+EjAKuvFUGwuhnrM74vXvP3ml/+8/v1PnrY+2qg9Lrn09O1b91hp8NP3
y/r0TRbOU1OtW/XnZisNunfvNm7CUAF0AIzgANDZnHZqcvqgCJvNSkr1L85jijKATkilUj79/D0h
IYGtNbBYLI/OeV06zyzcpbio7KnH3rLS4MKLptvTqw8MCjjjrElWGhQVli5a+KdwnhXLNlhfjmTy
KaPCIxxYOSIlNd56g8W/rhTtsHjhquz9eQJW+atVVrbqDfXCPiXFJ1+WKLp9EZV1I0YPSkrqbqXB
4l9XFRSUCOf56P1vTVZDn0uvONPmIkeAexBwAOhU4uMCb7zO9jlJs9ny+NMr6xuaBAB0RlHREc+9
fL+fX6u9uKbGptn3veSsig/WSaHDPbc/bWX1yp69k6761znCPlJL64HCxx98b/8ZeOukJOj9d7+x
0iAwSHvjzRcLRwwZ2s96gwXzFxsMDaJNcg4WvPnaZwK2RESGWtlaXVUj7HPSZX2lo0LlpxKuNHPW
dVaGKTU3N7//9jfCSUpLKn76cbmVBn3TUqadPk4AHQMBB4DOQ6HwnfPgOKVSZrPlR5/tPJBTLQCg
80pOiX/sqTutlLQ0Gk0z7342L7dIuFJ2Vt5t//dYcSsnuiVRUeFPP3+vUqkQ9gkM1D765B1WGpSV
Vn7y0Q/CGb79+rdDecVWGsx59NbQsGDhiITEmGSrgzh0OsN/XvtcOK64qGzmXc8eq/5wznlTBVqR
lGStEkplRa2wz0kPbOtlVpyiT9/k/7vFWrK2fNn6TRt2CWd47eVPzK0XJQkM1Dz65O2+vnQq0VFw
LALoPG79vyGxMQE2m23bUfzNd55cJREA3GPo8H6PPHG7lXEctTW6W//v0R+/WypcY+vW3Xfe+mRV
davdRY1GLaUbVmbTnJTUu7vl9susNPj0ox+XLV0v2kd68G+98aWVBldcffaQoWnCcZMmD7fe4Jef
/vji05+FI5YtWSf9Kisrjmb3QcHa62+8UGF3bNTV9Ei2NsXj0CFrqdYx0qt9MPskq/ZYr5XrLBde
fJr1MjqPzHmt/fHl++98s3qVtdWXH37i9rBwB6ZoAa5GwAGgkxg/Nv7UqbZLatXUGp95YY0AgK5B
6gK99vZcKwPy9XrDKy9+dOO/5jh3gVWDvv6l5z+89/anpR9aayOd9X3smTsTkmKF4y64eLr13t2z
T/53fzsm4BzKK57z4CtWlgvtm5ZyzXXniTaZNGWkzTbvvDX/8blvVJRX2WxZUFAiPdQnHnmzqup/
QdLNt12m1vg7a6pO55PSM9HK1sxddq1Bs+Dr35qbm/95/aDB7gg4JLPm3BgV1WqxD+mt9+DMF6Q3
uGirP5atl7JCKw2uvGYGS8OioyHgANAZREZo7rptuM1m0hcRKd2orTMJAOgykpPj3n7v8QGDellp
I2UB1105+63XP29ovVKG/X5fvObKS+//+YdlVtoEBmmfefG+9Hac65Z6dz1anwsg9e3vvv2pto3j
WLdm6+03P2YlmonsFtaeYfnRMZGTp9rOOJYvW3/15Q++8Mx7K1ds+ufvZd+eg19/9eut//folRff
d8I59oHpvU+dPlagdf7+Kimiam2rFAps3WpjpKfJ1PjLySpTKJQKK/fsXFKG9ehTd1pZ8ra4qOzm
6x9pW9L3+Sc/Pjb3DSsNho8ccO315wugg2GZWABeTy73nTNrrJ/K9gfaN9/t2b7TmXXFAcArBIcE
vPjKgy88+97iX1dZaTb/y0U//7Ri+PD+I8emjxo9yKF1LqUEefu2PcuWrP/zjw21NTrrjXukxD31
7D1STCDaQerXvfrmQw//+9XNmzJO2kBKKJ54+I2N67bfec/Vfv52FX2Ueq1vv/Hldwt+t9KmZ++k
p56/N9TBaTUnuOX2y9au3lpvK06SnsLCn1dIF3G42EFgUEBwcEBpaWVpSYWVW911z9XCDk888h+l
6uRzWAYM7CX1XT/58Ictm0/+2lpfpGP58vX79uWcdNNV/zq3tVRr7ux5xwqIHK/easnVI0nWSTcp
lcpnX5zZ2g3POGtCZkarIzU+ef/73s/18G/9sHn5+Q9qa0/yaE87Y5yVwjdOl9oz4Y23H35w5vMl
xSc/JPIPFd9202M33HjhBRdPF/YpL6t6+rG3rEc8008fd+8D1wmrZt33YkPDyY/w2mprHxGH8opa
+50eLzk5/ra7rhDA3xFwAPB61101MDnJ9vzP7INVH322QwBAlyR1uh749/9JnfPXXv7ESjOpR/3H
8g3SRRwuJZA+pG+3qLDo6IjIbuHSD8e3lHpBZaUVOQcLDmQf2r8/N2t/npUhD8c7ZdqYWXNuFM4g
ZRzPvHjfM0+8vfT3ta21kTKdtWu2TZ484tTTxvXu26O1ZtITWfjzH0t/W3v8RI9/ks5aP/rkHSqV
UrRPaFjwDTdf/OpLH9t/E6k7LV3yrZaHkH7Ljzxx+7FZPwqlwsosld2Z2a1tCgpqKWiVl1u4fese
4bjy0irpctJN1a2/vBk791t/8VvT2oP0s7qUycQpI1975dPWeuDbtu6+8dqHHn7i9uSUEyvC5ucX
z31wXk5OwT9vpVQqrrrG3vWAnCUhMeaNdx594J7nWlseWDoG3nzt8x+/Wyq99aR3wQlv5GMsFsvG
9Tt/X7x69cotRqO1sa5X/+tc6SJs2bVjf9smyEjBX9sOPEAQcADwdkMHR884q5fNZob6xsefXmWx
NAsA6MLOPf+UwUPSPvnw+2VL1tlsLPXxtv39LG5UdERYWFBFebWVVVGsiI6JvOX2S8eMGyKcRybz
/ffDN0fHRFgpFlBbo/v+u6XSpXtcVGz3bgEBGq1WrdH6G/QNOp2+rs5QWlxx4MAhW7sSZ5496Z77
rxVOcs55U1et2LRlc6ZwEil2efyZu4cO+1/dU2pwWOHvr7r62nPe/s9XrTXIzy+54ZqHIruFxcVF
Jfbo3tjYWFBQmp9X1NpYCcldM69xdFUdpwgNCZz3xkOPzHlt0/qdrbWRns4H730rXfqkJYeGBmu1
/toAjUql0klq9XW6eimptKfmy/2zb5jOorDowAg4AHixkGC/++8ZZU/LF+etKy3TCwDo8qTzvQ89
csvlV5/94bvfrlyxyaHbFheVSRfhuMAg7ZXXnHPOuVNcNHr/XzdcMGx4/1de+Mh6qdT8Q8X59i2Q
cYK4+Kgbbrp47HhnRjOSp56/95GHXlu3ZptoNymyeWHegz17JR5/pfURHLjostP/WL5x754DVtqU
llRIl9amQf3t3i493YM9f7Xa75nn713484oP3/vu2GI6J7U7I1u0ycD03nfec3Vim6oCA25DkVEA
3srHR8y+b4xWY3uc8OIlB9auLxAAgL8kJXV/9Mk73vnwiVFjBglXkivk51807bP5L5x/4akurU3Q
f2Cvdz9+8oHZ/xce6cxFK4OCtbfddcX7Hz/t9HRDHJ7R8NRz97S/V9wtKuy1/8w5Id0QjOCwxcfH
55Enbk9MdEKP/dIrzrzp1kuER/n6+p559qRPvnz+ymtmtH8W1fGkj4unn7vn5ddmk26g4+vqIzh8
fXwjQj2zdLOvrywsNLjZEwPmlUp5cFCAtkkt3M7fT/q8lU4neGBVdmm/0ue+R37dcrlM2rtWwW+V
AAAQAElEQVRHdu3r6yOTee4g9/GRdn3SFdSc4rwZKWl9I2w2Ky7Rf/11ttteBH+VSiGX+zn1i4Wd
pHeX9F1N+lgTbqdQyKX3tWcOcpmvXCb31EHuI3w8tWvpgyU0JMhitgi3kz7IpY9TtZ+fcCVDQ4Pe
YFdBB7RHckr8k8/ek7UvVzqPvXH99vasq/pPaf1Sppw6esKk4SHtq8dpP+kzcNrpYydOGT7/84Vf
fv5LfftWhJG+r5x7/tSrrjnHyioVTnH/7BtGjBz47ttfW6/ceVKBgZpLLz/zvAtPlR7tP7cygsMm
KRt6/e25jz/85vp120WbJCTGzHzweuloFx2Dv7/q2uvPn3HulLf/89WSxWva+TVMevNe/a9zz5wx
qc1rBgFu5qMv9qazmpPHXiWcR+p9JcXHllfYnmzmCmGhIZXVNc0WD3w3DQ4KlL41NjZ64A+eVqsx
m8319Q3C7fz9/KQTRzqdByYpKBQKjdq/uqYtdbPaSer7hQQFVlRWC08IDwspl3btmoCjV8/Qhx8a
LX2Xtd6sqcky66EV+QU26vk7UUCAxtTYZGxwwjqLjlKr/aUXpD0r3reZUqmU4sua2jrhdjKZLChQ
W1lVIzwhIjy0rLxSeIKUbtTU6qRPVOF2gYFao9FkvQRd+zWYGo0mZ+5i2SoHqjl2WZVVtWtWbt60
MWPThp12Vgw9QUJibI8e3Xv2Tpo4eURrtQzdQ0o3Nq7bvm7t9vVrtztUulKKDIaNGDB85MCRowc6
tI5M+3234PcF8xcXFpTa07hX7x5nzpg4ZeooOxeIgXXr1mz9+stFW7fstv8mfdNSLrpk+riJw2x+
G/GUyorqNau3rl+zffOmjAZHvplEx0SOHDVwxKiBg4f0lSuoaQBv0tUDjsS4mAN5nnkFkuJi8gqK
zZ4IOGK7RUrZSr3RAx0w6VSnqbGxps59vc1jggK00hnmskoP5FlSx09KGQpL2jJpuZ2kvl9cdLec
/ELhCT3iux88VOCKERyBAco3550WGmL7lNqb/930869Zwo0iw0Olb9V1eg9EaSFBAdIJlgpPdPWl
CC9QqykqbUvRwXZSyOXR3cKlj1PhCSmJcVk5tgsTukJ8THRRaVljU5Nwu6iIsDq9weuGVxBwOOrI
IiklJRVlZZUV5dUlxeVlpVXSPyvKq4KCtUFBAcEhgVLaJf0QEhoYGxvVIyUutWeC6JB2Z2RJHTzp
idTU6Gur66qqaqqra2uqdYFB2uBg6fEHHXkiEREhA9P7DBjUS3hUcVHZls2Z27bsLsgvkTJrvb6h
5f1Wb2x5qCFBMbGR6UP7Sj3P2NhuAs6WnX1o04ZdezKzMjOyy0r/ll+HhAQGBGqk4yQhqfuAgT37
9U+NirY9jLTjkBIc6UlVVNTUVNfW1uiqKmurq6VvKwbp+A8JDpTexS3vguCA6NiIocP7JyV1F4B3
IpAD4H0enDnannRj4+ZCN6cbANBphEeESJc+aR1l4H17SM/Ci56I1G0+/cwJ0kXA7ZKT46SL6IxG
jk6XLgLo7Ag4AHiZ88/pPWhAlM1m5RWG515aKwAAAAB0DQQcALxJz5TQa64YYLOZxdL87Ivr9AYq
qwEAAABdBQEHAK/h7yd/6IGxMpntOt4//3IwK9sz9YMBAAAAeAQBBwCvce+dI8PDbS9vnJFZtnCR
M1c6BAAAANDxsaAxAO8weULC6JG2a3rX1RmffnGNa5amBQAAANBxEXAA8AKnTE66986R9rR8/pV1
lZVetnolAAAAgPZjigqAjm7i+IS7bhvu4+Njs+UPP+/btKVIAAAAAOh6CDgAdGiTxifcd/coe1pm
H6h8+70tAgAAAECXRMABoOMaM6q7nTNTGoxNT7+wRgAAAADoqgg4AHRQUrrx4L2jfX1tz0yRvPH2
5sIinQAAAADQVRFwAOiIRgyLkdINmcyuQsgrVuYuXX5QAAAAAOjCCDgAdDijhsXOmT3Ozsbbd5a8
8voGAQAAAKBrI+AA0LEMSY+a/cAYOxtnZJY98sSfRpNZAAAAAOjaCDgAdCBSujF31jg7Z6bs2Vfx
0KN/kG4AAAAAEAQcADqOAf0jpXRDoZDZ01hKN2Y/vJx0AwAAAMARBBwAOgQp3XjsoQl2phtZ2ZVS
utHQ0CQAAOgyli9b/+N3S0WbXPd/F/brnyoAoFMj4ADgeX37hEvphlJpb7rx4FwnpxtqpSLQ30+r
UuqMptr6BoOpUQAA0MGUl1Vu37pHtElNTZ0AgM6OgAOAh0npxhMPT7Qz3cjJrZbSDYPBCQGESi4b
lBA7IC6qd3SExk91/KYqff32vKKtOfl7i8sFAAAAAG9AwAHAk3qlhkrphp/Krs8iKd24/6Fl7U83
lDLfiX1STu2fqv17rnFMiMZ/Yp8e0kXXYPx5254/dmcLAECHsXb1tiWLV+/Zc1BXp+/Vt8fQYf0v
umS6AAB0eQQcADxGSjeeenSSnenGofxaKd3Q6UyiHeQy3wm9e0zr3zPQ38+e9lICcsnIgWmxkR/8
uYl5KwA6mpuum7tvb47wcl8ueDmyW5idjc1N5rfe/HLB/MXHrtm0fqd0Wbt6y0MP3xwWHiIAAF2Y
XWsxAoDTJfcIkdINf3+FPY2ldOO+fy9tZ7oR5O8366xJFw4fYGe6cUz/uOg550ztEREqAAAeNe+l
j49PN47ZvnXPzLuebSSJBoCujREcADxASjeeeczedKOwqE5KN2prjaIdooMD7jh1bIjGX7SJdMM7
p4197pc/CqpqBQDAEzas2/Hzj8tb25qbU/jeOwtuuvUS0XldePFp0qW1rZ1jRA8AtAcjOAC4W0J8
kJRuaDRKexq3pBuz25tupHYLf+DMiW1ON45QKeRSRBKsdmz0BwDAWb7+8lfrDRZ8vdhisQgAQFdF
wAHAraR047knJtuZbpSU6qV0o6q6QbRDfFjwHdPG+CnsGi1iXZDa785pY5VyuxZ8AQA41+7dB6w3
MDeZs/bnCQBAV0XAAcB9uscGSOlGQIDKnsZSujFz9pJ2phvBar87Th2jkDktkogODjxvaD8BAHAv
o9Fk0NfbbFZRXi0AAF0VNTgAuImUbjz/5BQ7043ycoOUblRU2P4ua4WfQn7ntLGtrQXbZuN79ViW
mV1aqxMA4FFvvfeYla0//7j8pec+sNJAo1Gn9IwXbpSXU1jV1kpGKpWye/du+fkl1psl9egu4IWK
Cksvv2imlQa///GBjBGUAGwh4ADgDtFRWindCAqyq4DF4XRjaTvTDR8fccuUUdHBgcLZfH19zhva
761l6wQAeDMp3Xj5tdnCjZ5+4u3fF60WbZWcGm894JAim6jocAEA6KqYogLA5VrSjafsTTcqq+ql
dKO0TC/aZ0qf5J5REcI1BiXEsGosALjZRZecJpNZ++562ZVnCgBAF0bAAcC1IiM0UroRGmLXCiZS
unGfM9KNAD/l9P69hCtRiQMA3KxPWsqtd17R2tZRYwZdegUBBwB0aUxRAeBCkRHq55+0N92oqWmQ
0o2iYifUtjild5LCxTN1U6LCw7TqCp1BAADc5Zzzpvbqlfjc0+/l5hQcu1KrVV/3fxeefe5kAQDo
2gg4ALhKcJDykTlTwsPV9jRuSTf+7Zx0o2dUeJ8od8zBHhQfszQzSwAA3KhPWsoHnz594MCh/Xty
a2p1fdOS+/VPFQAAEHAAcJGwMP+77xwQFmZX3Y26OqOUbuQX1AlnuHLMEOEW6YkEHADgGT16xEkX
AQDAcajBAcD5QoL9Xnhqqv3pxv0PLXNWujE0KTYiUCPcIjkyLNDfrucIAAAAwNUIOAA4mZRuPP/U
lG6RdqUMer1JSjdy82qEk0zskyzcxcfHZ3BCtAAAAADQARBwAHCmwECVlG7ERAfY01hKNx6cu9yJ
6UZUUEBKN3dU3zgm2b27AwAAANAaanAAcJqWdONJe9ON+vpGKd3IPlAlnGdqvxThXhEBbpoOAwAA
AMA6Ag4AzqHVKqV0I657oD2NpXRj9sNOTjf8FPIRyfHCvSIDtQIAAABAB9DVAw4fH5+gAM/0T3x8
fAMDtBaLRbidXC7TatRKpUK4nbRTmUwmPMHfz08u8/XIr1upUCjkco/sWubb4siuw7T+gxNiIrTq
ULV/iEat9VOW1emr9PVVhvqD5dVb84pEO2g0irmzR9mZbhiN5iefXV9cbHLuazI4Plrh9qNLrVJG
h4UYTI3HrpF+3T7Cx9fXR7idn0olfbB45EhTSe9tTx3kEl+Zpz7Jpc9yT+1aetoBWo3ZbBZuJx3k
Gn9/uYvfbkaTqcFoEuhcLrv8zOmnjzvhyshuYQIAAGdgBIeP1PUUnuBzOGhobvZAGRQp1pG+GSs8
8duX+tvSfz3ymh/p6ntm1zJf6TX3yK5bdixERKB2Yq/E9LioI6//MREBmiMzLEb0iDulb/KSPQd3
FpQIx0k9nYceHBHX3a6ZKVK68dxLG/MO6Zz+gvSM8kw5jG7BAflVtcf+6Xvk/eWhg9xTR5onD/KW
Zy089UkuRLPH/oj4tPwR8UiU5uOWg7ypqUmg00lIipUuAgAA1+jqAUdzs6W8slp4QoBGXVlVY/bE
CA6VQllTq6s3GoXbRYSGmBoba+p0wu2ks6zSWUeP/Lr9/VRSH8wjuw7Vaian9xkYHSF1hKy3DNOq
Lx6aNjIp5sdNmRmFDsQcarVi7uxJdqYbJpP5348uz9xdLlwgOSJEeILFZDr+lxsZHlpfb6zT64Xb
hQQFSEdaRZXTirbaT6P2D9RqPHKQK+RyP5XSU5/kwYEBntq12s+/qrq20RMpgDxCVqc36A31AgAA
oCNhFRWg0wrR+P/fpOFD4qJsphvHJISF3Dx11JjURDvb+/nJn3lsUkpyqD2NpXRj7hMrXJRuRAZo
A/39hCf4+PBBCgAAAHgeU1SAzim1W/hNU0ZqVErhILnM98qxg5MiQ75at73RbG2EkZRuPPWovelG
Y2NLurFjZ6lwjV4xEcJDPDFFAADgVvmHilav3FpQUFpVUV1ZVVNRXl1aUqFW+wUGBYSEBkZGhiYk
xfZI6t5vYK/Q0CDhtbZszti3Jydrf25xUXlFRVV1Va3R2BgUrNVo1GqNf1hY8IhRA8eNHxIW7pkh
kwBgEwEH0An1io6449QxJ1TccMjYnklhWs1rv622NDeftIFKKZPSjd497aoMJ6Ubjz290nXphqR3
dHsCDl//3snRffxMu7OL9hgcrdl4uM4JAKATytqXu/LPTSv/2JSTU/DPrQZDg3QpLirbnZEtlm88
cmWPHnEjRw8676JTvSjpqKys+en7ZT//+EdF+UlWN6up1kkX6Ycskbt+7fZXX/o4rV/KtNPHnXn2
JAEAHQwBB9DZxAQH3jxlZHvSjSP6xEReOXbwRys3/3OTlG488fBEO9MNs9kipRubtxYLV+re9u+R
vqrUXgnjIv1Usvrig8JxjOAAgCO+/urX/7z2xQlXPvLE7eMnDhMOOmvaTXq9QTiuZ6/Et957TLRb
rid73wAAEABJREFUeWnls8+8u3nDLuGgAwcOSZdv5i86a8akK689J/Afq4n//OPyl577QLTJg/++
4dTTxgnnqa83fvHpT998tbihwYHSbBm7sqTL/C9+ve6GCyZMHm7/Dc1N5lMmXivapG039PX1XfLn
hwJAl8HUcaBTCfL3u2PaGD+Fc9YAHpWScGZ6nxOuVCh8pXQjra9dIyakdOOJZ1e5Ot0QLSvCtG2p
Tl9lamriKD/d7upGYWwoN7VhyU1fanAAQOfyy09/XHvl7DakG8eYTI0Lvv7t2itmbdqYITqq7Ky8
666c9elHPzqUbhyTf6j40bmv33Xbk0fGdwBAR8D3cqDzUMnlUroRrPYXznPmoD4jk+OP/VNKNx57
aIKd6YbF0vzkc6vXbywULhak9mvbYpnKpOSksYH1a/dWC6WsqaG+qi0LUhhMjQIA0CmUl1Y+OPOF
F599v23jR05QVVlz/93PfvDuAtHxrFm19fabHi8ubm/l7x3b9t564yP5+S4/kwEA9iDgADqP84f1
jw1x/ozfy0enh2nV0g9yeUu6MXBAN3tuZTZb3v9wjxvSDUn44YfnKHl8csLE8MYtuwsOWFQhfr4G
Xb2hLcs2l+uc8CUYAOBxhQWl//evORvW7RBO9cmHP/z3P1+JjmTlik0PPfhy2wZu/JP0ut16w6M5
BwsEAHgaNTiATiIqKGBsz0ThAgq57MxBfT5bt3XurHF2phsWS/MzL64pctdXnTCtRjhIHhufOCVG
7N+Zt0tnVgX7ByrMdXWmNn3TK69laC4AeL2y0oqZdz5TXV1nT2M/P1X/gb1iYiKiYiK7x7X8ZdTV
GurqdGWllcuWrv9nqc4vP/slOCTookumiw5g7eptj819XThVXZ3+mSfe/s+7j1J4G4BnEXAAncSF
I/r7uqzc5YiU+LRTg/v1t3dmygvz1q1em98jvrtwC4dHcMj8AgfHaeW6coNSE6s1mbX+AaKxwNDk
eAWOGkNDk6Ut4z4AAB1HVVXtvXc8Y898jdPOnDB23JBRYwa11uDm2y9bvXLz998tPaGEx1uvf94j
OW7osDThUQUFJf9+4KWTburfssZtYEBgQFCQRq+rr6muq66u3Z15wM6BHvv25vz43bIZ500RAOA5
BBxAZ5AW0y0tNkq4iI+IHK5IjHIg3fjjz1zhRn5KRz/KLObyap1aGzS8X/hfNzUFhAXHN1TmNTQ7
ckflOr0AADjbT4vfam3T6lVb5jz4inCqB+59Pj+/xHqb7nFRDz9+W3JKvLBlzLgh0mXHtr1vvvaZ
1O0/dv3Tj/3nw8+ftX7bEaMGPv38vcJlnnvq3ROu6ZuWcur0MRMnDw8MCjjpTTZtzFj2+5pFC1cK
W95+88ux4weHhYe01kAmly1b9fFJNxUVll5+0UzRut//+EC6uQAAqwg4AK/n4yMuGNFfuEz4MLk6
yq56Pc3NHkg3JJZmh0IJIcymmrUZNWtbfvRRq4NG9U/sozTLtdoQZXVeg0PDOMrqCDgAwLu999+v
s/bZ+Ms1afKImbOu9/dXCbsNGNTrrfce++zjH9/77zdHrqmqqn193qf9B/QUHiKFFDu37z32z5DQ
oJtuvfSUaaOt32rosDTpctY5k6VwJDfH2uzThgbjd98suf6mCwUAeAhFRgGv1ze6W3RwoHCN8KEO
pBuvvL7B/emGxGxxMOA4TrOxSajkltry4sXbc7fXOjpJ5WBppQAAeC0p2vj8k5+ttxk8pO+/H7nZ
oXTjmMuvOvv40hu/L1q9dVOmlfauq2Fhbmw6fj0XKWf5+ItnbaYbx/Tpm/zSa7NiY22U4lq+bL0A
AM8h4AC83tAerip10ZJuxNj7KSGlG78vOyg8oe3xRgu5QmZpqqppWy353YWlAgDgtZ59+p1mq8MA
pS79o0/d4evb9u/MN9122eQpI47903oE0Nzcvr9prfvx+2Vlf4XyyanxTz1/j0bjWAWrkJDAZ16a
qVIprLQpKizdt8czXwYAQDBFBfB2KrksPTFWuEDYYJn96cbrb23yVLohWipqtKPMp9lQ9tPaMtEW
Vfr6UpZQAeC1svbl3X37U8J5yrxtUNsnH3yfvT/PepvHn7nL0SDgn+6+/9pNmzJqazz5J2PL5qMj
R0KCA5998b62PSkp7jnjrEnffvOblTbLlq7r2TtJAIAnEHAA3q1/XJSfwvlvZCnd0HS3t5SXlG4s
XJwlPKfJ4qrzXdZlFJQIAPBaer1h+9Y9oquSnv6nn/xkvc0ZZ01MTHLCWQQpTbjq2nNef+VT0QFc
fd25oaFBoq0uuez0H75bYm791MK2LnxQAfA4pqgA3m1YUpxwttBBDqQbb7+3xbPphqTKYBCesIf5
KQDgtRYtXNVoarTSQK6QX3PducJJZpw71WYBCzdISIw965zJoh3CI0MHDelrpcHBA/kCADyEgAPw
Yj5CJHcLE04lpRvaeAfSjR9+3ic8raS6Trhdo9m8Pa9IAAC803dW51lIzjxzgpUVTx0lk/ledOlp
wtMuumR6++uYDuhvbSEYKTYqLOAEAADPIOAAvFi3IK3Wry1F3VsTMkCmjfP1NZt9msw+tuqcffDJ
9o6QbkgKPRFwbDqQL2UcAgDghbZu3W2zE35G+0Y6/NP4icPbU6y0/ZRKxYTJI0S79R/Uy3qDgwcZ
xAHAMwg4AC/WvR1zaP8ptJ9vaGSjX41OWWdQ6QyqGp1CX+9jOfkk20+/3Pn1t7tFx9BksVTq3D1L
ZdU+qsQDgLf6+btl1huEhYckJzt5EmhQsHZQem/hOaPHpKvVfqLdklPirTcoK60SAOAJBByAF+sR
4bT5KX6RIjTSKPv7bGRZY5NCV//PZVgXfLf7868yREdSUuPWQRyltbpsb1ssAABwhMViWb1qi/U2
o0YPEi6QbrV6hatNPmWUcIaAAI31RVgMHqqNBQCsogJ4saQIp80Njurf7Nt4ksEavhaLvMHUdNxE
mNrspmW/HhIdzP6Sij5uLN62YvcBAQBebmB675dfmy2c5+uvfv3Pa1+IDi9rX67JanlRyYhRA4QL
pKQmCM8ZMqyfcJJu0WEHslpNMfQtZ0cAwAMYwQF4sbAAjXAGRYCQN7e63ptvU9Oxn2uzzdUZljCt
v+hgtuUWCncxS6f+9ucIAIB3ysiwvfhX336pwgX6pCULD4mIDPX3d1rdrqiocCtbDXoCDgCeQcAB
eDF/pUI4g1zt21qtDYnPX2vd1x2U0o2WspqB/k6YwetchdW1FXV64RZ/ZGY3NDYJAIB3yti533oD
KQgICQkULhAYqHXiyiwOiU+MEc4TGBRgZauegAOAhzBFBfBWCl9fhcze9VyPUmojJvaJ6hnQcrOm
+vq80pINudXlTU265mbfVjOOZllLElqXY67aeXTRkA4YcEg2HSyYNqCncDFdg/HHrR2luioAoA0y
M7KtN+jh7PKix0vtmVBR7oEanImJscJ5/K0u4qbXU4MDgGcwggPwVoFtKIQu9xWGyuIlOw7+siNv
bakppHv86b2Cg30b9c1mWaufBha5XJdnrtrxvyVR1Uql6Hi25RUI15u/foexieEbAOCtqqvqiovK
rLeJi48WLhPZLVR4QqhTV15TWB1D2tjEMuoAPIMRHIC3asswCkNt2arav/5RrjP4pU4JDAzxra62
VOTKImN9fc0nDuKwyHxrymSV2/72TcVZU2Oc62BZVX5ljXOXzj3BvqKyDQc6XIFVAID9cnNsp+Hx
Cc6czXECPz+nFcJwbL/+ztyvyq8jnuoAAEZwAN5KrWhXyuCj1AakBsqMBn1VS6hRu89SXacyq/4W
epqVispiVcXWE1MPtaqDZqPfb9olXMZiaf5szVYBAPBmdXYUbAoNc2FW7tygwYH9qpwZSTj33gDA
WRjBAXgr/zamDL7qUUN6DjlcG0xfVfbH3srqo/lF+SaLMVERkKhUyM2iWdTXymozLA0VJynM0c5s
xXV2FZRklZSndAsXLvD52q0ltToBAPBmdXZ8krt0kIW/yjMBh8qpT0qucLAKGAC4BQEH4K3qjW2r
BGEx7t57sFytio0ISQoNG56gK99bU3d0W12OpS7nWMtWJ9A2tr7kisfNX79j9tmThbP9vnPfqn05
AgDg5exZ4EOtduFq6H4eKtStUnXQkxMA4ERMUQG8laGxUbSJubq2Zn9x6R87sxYeNIZERvZQ+wjH
1BiMoqPKq6jefDBfONXW3MIFrpz8AgBwm1o7RnC4tMCETO6hr98+jv61BwDvwwgOwFvVm0zCCRSy
gJavWg6VO683tTFbcY8v1m1LigwP1TjnFFl2ScX7f2wQAABbJkwcnpKacMKViUndRUeiq7Vdg8Pf
Q3VAAQDtRMABeCuD0eGUQR4bE5XkaygxmIVSFRsWlNTNX15fWdDg6GJuBudkK66iazB9tnHn1SMG
BLa7kNvWnIL3Vmxs6sBTcgCg44jsFiZdRMemN9ieoqIi4AAA70TAAXirNgyjaG4SioSk+EGHZ+E2
GRtKCgr+yK086HBa0cFHcEhqG0xvLF1797Qxfm2th2qxWH7csnvRzr0CANCJyO34u9DY1NH/zAEA
ToqAA/BWjRZLbX1DoCO1yswlhQc/KxTtVqGzPb7X44pr6p78cdlNk0bGhjq82p+xsentZesyC0sF
AKBzCQhQ22xjrO+4paYAAFZQZBTwYgdLK4Un5FfWCG9QVqt/8qdlv+7Ya7F7jkmT2bJid/bcBb+R
bgBAp6TV2g44GoyunInZ3CwAAK7BCA7Aix0oqxyYECPcy9RkLqmxXYK+g7BYmn/YnLFyz4HxvZNG
piQEt77yn9nSvCE776etuyv1BtHZRQUHhmr8gtXqQD+VydxUW2+s1tdnlVYIAOjstAFam23qXblY
mKG+Q9exAgCvRsABeLH8Cg+MpMgpr/S6c0+V+vrvN2dKl4HxMaNTElKjwtSqliUAq/T1tQ0NxVW6
HYcK9xSV6Y2d/Etn99Cg9ISYU/qlKuUn+fA3NjbtKSxbfyBvS06BAIBOSqPxt9mmocGVAYeh88fo
AOApBByAFztUWS3c7oCH5sU4xfa8Qukiup6JvZMmp6VGBlo7b6lSyAcmREuXfcVln6/ZWuw943QA
wH6BdtTgqHLlTEyD3vYyLgCAtiHg8FH7OVCj0Zk79vHx9/OzeGL5SZnMV6VSSg9AuJ1cLpP+65HX
XKlQSHv3yK5VSoVM5pJdNwlR12AMcO9qdqV1Bjufi8/h33WzJyYb+/r6+qlUMl+ZcDu5TCb9xs1m
DxxpCrnC1/fEz7TBCdHT+veMCNDYfz89oyLmnnPKmqzchTv2NTQ22XMTlVIp8/X1yPtLel/7+vh6
6pNceOgDTbQc5NIfEZWiyQN/xw8f5Mpmi2vf2o1NTdJFAM4W0z3KZpuCQ8XCZfT6BgEAcI2uHnD4
+vgEBwUIT5A6YEGBWo/0/aT+QIBGbfb3QLYipQwKRbMUNQi3k8vlnvp1Sx0/hVzmol3vLakcmhAt
3MVssTzSsNcAABAASURBVJTWG+18Lj6+PkGBtqc6u4KUKAVo1RaLB95fUrohdf+UyjYuT9seUoYn
BZfSZ8uRfwb5qS4Y3Cc2uC0HntR5HtszsVd05DurtzbZkcNKsan0FvPI+0t6ytLePfVJ7uO5PyLS
sw7QajzyR0T6HNe0ZIhK4Up1ekOjjoADzhcXH6XRqPVWyy3lu7LOdEV5lQAAuEZXDzgszZbCkjLh
CUlxMcWl5WZPjOCI7RZZWV1Tb/TAEmgRoSGmxsaaOg8MfQ8K0ErxSlmlB75VSGdZQ4ICXXSk/enT
7M6AY9eh4qxD9k7x6BHfvai03CMdsLjobmUVVUZTo3C7yPDQ+npjnd4DK+mGBAVI6UZFVcvI6l5R
4TeMGaRuXxc0IkA9vVfif/9Yb7OlRu0fqNVIv27hdlKsE90t3FOf5CmJcZ7adXxMdGl5pUfGOERF
hEnpg97AMHt4qz79kjet32mlQWF+iXCZXOocAYDLsEws4N32FZeX1bmvL73x4CGBDm9qWsod08ap
nXGCfXBS7MTePQQAdCK9eydZb1BcVG42u+QUVKOpsaSYJasAwFWowQF4vfXZeWcO6iNcz9jYtMOV
05LRfjJfn+smDB/Wo7twnnOH9tuaV1hjYNI4ACfYvy9Xp/t7Lu/jk57ujr9ix/TqYyO3tVgse3Yf
SOuXIpztQDbnCQDAhQg4AK+36cAh9wQcW3IKTE1mgY7KR4irRg5MiQwTTqVSyM8dkvbhys0CANrt
zdc+2751z/HX+Pr6LvnzQ+FGffom22yzYd12VwQczE8BAJdiigrg9YprdBkF7hhY8XvGfoEO7MwB
PZ2ebhwxMiUhLjRYAECnEBoa1CfNRsaxYd1O4QJbt+wWAACXIeAAOoNvN2YIF9t4IL+wqlagoxqd
kiBdhMtcOmqgAIDO4syzJlpvsHfPgTpnl7hqamz684+NAgDgMgQcQGdQUFUjBRDCZSyW5u837xLo
qHpFhV81bohwpR6RYUkRIQIAOoUpp47WaNTW26xdtUU41Z9/bq6v98Aadl5BobCxvLrFEysPAvA6
1OAAOokfNu8akhjr6+sjXGDVvpwKnUGgQ/JTyK+bOEK4Xv+46INlHlhoGQCcTqlUnDp9zHcLfrfS
5uv5i089bZxwni8/+1mgFRqtjbypyWyxEYH8JTensLKy+sRr3V7LFoBHEHAAnUS5ziDFEONtLX3X
Bo1N5p+2Zgp0VJeMHBjorxKuNyAu+sctHAkAOokZ5021HnBk789b9Muf088YL5xh2dL1WftyBVrh
b+sPmcnY6G/fH7u33/xy3ZptJ1wZEhy44OfXBYDOjikqQOfx7aadxTV1wtm+XLe9roEhtR1UWmy3
ka4svXG87qFBQWo/AQCdQnxC9CnTxlhv887bX+v1zhnA+N7bXwtYpbb6J8b+X0RpccU/r4yIckkR
bgAdDQEH0Hk0NDb9Z8naelOjcJ5FO/au3p8j0CH5KeRXjxsq3KhvTKQAgM7itruuCAkNstKgqrLm
kTlOOO3/2cc/FhWWClgVYXUhsCq7K50XnGxpuaiocAGgCyDgADqVklrdu39ssDQ3C2fIKCj5YbPL
12dBm106Mt09k1OOiQkOFADQWQQEaO6692rrbTZv2PWf1z4X7bB44ar3/vuNgC09enS3srWi3K4i
ULW1OqOx8WR3HicAdAEEHEBnI6US32zYIdqtpKbuneXrnZOUwAWkrGFEiru/rnULChAA0ImMmzB0
4qTh1tt8/dWi11/51Gxuyyoea1dve/ap/x77p5+f6sprz7HS3sfHJcXCvUKi1YAjP79Y2GHj+p0n
vX7QYCqMAl0CRUaBTmhZZrauwXTlmMEKuUy0SWZByQd/bmpobBLoqM4Y1Fu4XbDGXwBA53LHPVdv
37qnqtraDIhvv/kt52D+3MdvCwzUCvvUVOvee+ebn39YdvyVd95zdWOTtZmkzc1d98xCktWAY+/u
g8IO331zksKxCqUirV+KANAFEHAAndOGA4cOVVbfMGmEo3MKmsyW7zbtWpqZJdCBhWnV6Qkxwu3U
Cv5qAJ1H1r68u29/SriXtNMTrrFY2jIywomCQwKef/WBu299qq5Ob6XZls2ZN/5rzrXXnz9m3GCN
xtqaplK0sfDnPz775CeDvv7468dPHDbt9LE//7hc4GQGpveWkojGVkqJbVi3o6He6Gd1Yub+fbmZ
GSf5AjNgYE9ZW0/5APAufFUFOq2i6rpnf15xw5SR/aIj7LxJpd7w1tJ1eRXVAh3bKf16+vp6YI6h
v0opAHQYLz77vpVx+xXlNj7M9XrD9q17RIc0674XG1pZwKu2WmflhofyiqykNldcPWPI0LR/Xt+j
R9xLrz54753P1NZayzhKiiueeaJlvsmQYWnpQ/pGx0TGxkTGJcQ0NzfX1erranVlZVXLlqxd+vva
f942IjL0/lnXi3Z7ZM7rNa0MNpGeu5Ubvv/2N998teikmx576s6AAM0/ry8uKj9+fs3xykorRev2
Zh5o7bfQp2/y/9188Uk3SY9h4uThvy9afdKtRqPpw/e/venWS0UrysuqXn7+g5NuOu3MiQJA10DA
AXRmTRbLz7uy31+2bmzPpMl9koO1J59fIJ0923moeNHOfQfLKgU6PLVSMTbVTUvDnsDfcyM4QjXq
EI1fiEYdpvVvbvYprKrJr66p1jcIoAvbvy9n394c4eVOGtfu2rG/beuz1tcbraQ2Z5w1sbVNyakJ
L8578K7bnrZnv5s3ZkgXYbfY2G7PvXyf2hmz/DJ37Zd68sJxBw/mt7apqcl80uuNDca2RWB1dfrW
bujnZ20IxulnTGgt4JDM/+LXnIMFsx66KSj4xIlCG9btePLR/5x0DI6UXk2eMkIA6BoIOIDOz2Bq
/G3XPunSKzqiW5A2TKMJC/D3VyoqdYaKuvpynT6nvKrc6rhcdCgjU+LlHhpqK/VDZD7C7K4Z4mFa
df+46LTu3XpFRShP9pSlYzunrGpfRXVegV3F5wDACinj+O8Hjz3xyH92Z2YL5xkyNO2RJ2+3PqsF
RwxM7z185AAprWitgbTp3DNviU+IjontlpAYW11VU1hYdii3sLq67qTtVSrlrIdvEgC6DAIOoAvZ
W1QmXQS83OCEWOE57kk3xvdOmto3JdLWoi1qpaJvbKR0mZwav2Z/zpKMLF2DSQBAW0XHRL721pxv
5v/2/n+/NpkaRbudc+6U2+6+0iOTCr3U/bNvuOrS+08oX3KCvNwi6bJuzTZhlY+Pz+NP3ZmczAKx
QBfCpy0AeJNAP2VytzDhOHls9+5juweFy9uzAqGulSnxziI9thHJ8U+cf+plo9IjHVmSNtDfb/qA
3rPOmtzN7gUOAOCkpDDiokumv/vRE7379BDtoNb433PfNXfce/WJ6UYXXifFHqGhQY89dYda7Sfa
x99f9e9Hbhk6or8A0JUwggMAvMngxO7SKSnhKJlf0OCk8ARF+KCejWUl1dsPle2vNZkdvpvaehfW
vBgYHzNjcJ+YkCDRVmFa9YNnTXr1t9VUkwHQTt3jot/478Pbtu7+7ddVK1dsMhgc+PQbMKjXaadP
mDh5mOpk9SYM9dYGmvn5UctZDB6S9p93H/v3/S/m55eINhkxcuC9918bHhkqAHQxBBwA4E0GJ7Vl
fopM+pYXJXQr1+XkKoMGxUWMGxrab1/Wj/n1Ds7nqNC1peafTXKZ7w0Th0sBh2g3f6XirmljH/nu
9yqrw5uBzuGt9x4TndRPi98SnialyemD+0qXu2Zes3rllqW/rynIL6kor/lnFVJ/f1VQcGBIaGD/
AT3POGtSXHyUlbutN1j7dAoMsjEMbf5384S7JCTFLlv1sfAE6TV89+OnFi9c+c38RYfy7K2y5Ovr
O37C0MuvPjs5JV4A6JIIOADAa6iVitRu4cJhcnWfaP+m6vzchqZqQ8Uf1RUrfeUq0eR4tYr8yhrh
bAF+qttPHRMfFiycRKWQXz9x+PO/rBAA4AwqlXLy1JHS5dg1hQWlFRXV0vXBwQGRDk4brLc6FC7I
kdl5nZtSqTjrnMnSZdOGXTt37tudmZ25K+v42hzS6x8QqAkM0AaHBKT2SpLSpf4De550vVsAXQcB
BwB4jT4xkW2Yn+ITEByepPHVyCMn9ZJvy604aDCbLU1tGorh9IAjJjjwjmljgtVOWDrxeMmRYdP6
91y8c58AABeIiY2ULqJN9DprIzi0ARQSOtHQ4f2kiwAAO1BkFAC8RkxIoHBcc115zjebclYWG5Xh
MWcM6TEqsM1rzDo34OgVHfHAmROdnm4cce7Qft3b9HIBgEtZXx8kMJABCADQdgQcAOA1YkPbWICz
ua62env2wW82Hjpg0fRLDg1vy4d/k9lSWqsTTpIcGXbb1NEqhQsHEp6V3lcAQAdTUlJhZWsgS0EB
QDsQcACA14hrxwojLcwNugO1ZpWff0BbPvzzK2uctbahlG7cOW2MQt7moSR2SesepZIzExNAB2Kx
WLKzcq00SGxTJWkAwBEEHADgHRQyWZiDtdN8AoJDU7XHpQi+shClT5OpwWARjttTVCqc4Ui6oXR9
9CCX+Q5KcMLKLADgLLm5hUZjY2tbQ4ID21zaAwAgCDgAwFt0C3J03LKvMj4hdtqQ1FO7a9Ut/5aF
h3dLDRLlJbqqtgQcW3IKRLuFB2huP9Ud6cYRwzgXCqAj2b83x8rWoSP7CwBAOzB2FwC8Q5Cfn3CM
xbh//6GQ5Kg+PVN6JJiMvkqNQtSWFawsNDi+QGylzpBXUS3aRyGT3TZ1tJ/CfX96ekZHCACw6oP3
vj3+n5OnjExIdNXgr80bd1nZmj6YykEA0C4EHADgHfxVjn9imwzVq3bWbNEGpXbThvg211ZV7iqv
dzzdkGw+mC/a7V/jh0YFBwg3Usrl/gp5fWOTAIBWfPLB98f/09fH5+p/nStcwGg0rVi+0UqD4SMH
CABAOxBwoEvT+inDtBqLpbm2oaHG0CA6Nunsd7+4qPT46JiQoEB/v0B/VW29sba+obRWt7eobPuh
wmp9R38KaI82T+toNuiqt+vaOfpiS25756dM6ZuSnuiBCSNhARrnrm4LoHPbuX2vcI0Vy9abTK0W
4BgwqFdoaPsqSQNAl0fAgS6nV1T4wPiYpIjQmJDAE5ao3F1YmpFfvKugtLi6VnQkcaHBpw/slda9
2wldXCnjkC7dQ4MGJ8ZeOmpQRkHxD5sz2z+PAB2TzNdjVZMq6vQHy6pEO6R0Czt/mGfmlkshJgEH
APtt37anuqouOMTJw82am5u/+GyhlQaXXXGWAAC0DwEHupAwjf9lw9L6xLRan1zaJF0uONydW7Hn
4G+79okOQDrvfe6QNLkdC2qmxUZJlx15RT9szijoYBkN2q/Rc/MsFu1s13tB7ut7/cThvr4+whPC
tP4CAOxmNlt++mHZldfMEE718w/Lc1sv1ZzaM4H5KQDQfgQc6BL8FIqzBvYalRxn5znwsADNecP6
TeqbvHD7ntVP3xfoAAAQAElEQVT7cyyWZuEJGpXyugnD+sZ2c+hWA+Kj+8dFSY/85627BTqRhibP
BBzVhvo1+3NFO0zumxKs9ljKEOivEgDgiO+/XXL5VWf5Om/cnEFf/8G7C6w0uOJqJ+cpANA1sUws
Oj8/hXz2WRPHpiY4OsI/RON/+ej0J86f1s/BiMEp1ErFA2dO7NumXfv4+JwxqM/dp43TqpQCnYXR
QwHHbzv3mS1tWVb2COkgPDO9t/CcBpNZAIAjqiprPvv4J+E8b772eXV1XWtbExNjx00YKgAA7UbA
gU7O18fnlqmjIoPaPpM2VKu+9ZTRpw/oJdxI5utz2yljIgO1oh16RkX8++xJ0YEagU7BI0Vk6+qN
q/YeFO1w9uC0NpdHdYraBqMAAAd98O6CNau2Cmd44Zn3Fv68orWtSul8xr9vEAAAZyDgQCd3xeh0
qZ8v2sfHx+fsIWm3TBmltKMQhlNcP3FEj8hQ0W6B/n6XD0tLinDCXXUacl+Zv0KhVigVMjf9Np2l
pFZndvtsqSUZ+0zmtg/fiAoKGNcrUXiUzsjqQgDaYu7seb8tWiXawdxkfvjfr1pJN6QvGA8/fnuv
Pj0EAMAZqMGBzmxAXNTononCSQbER88+a/Krv62q1NcLVxqVEp+eECOcRO7re9spo5/6cVmFziC6
HinOCPT316hUKrlc4esr+0eo0WQ2N5rN9Y2NdQ31uoYGz1RbsY+lubm8TtctyMmF/a0orq5blpEt
2mHagJ7S13fhUXX1JgEAjrNYLM888d+N63fefMfloSGBDt22qbFp0a8r53++MD+/xEqzm267ZNSY
QQIA4CQEHELmsbO4Pi279sRXf2mfvjJfjzxxqavj6+umXfv6+lwwfKBwqqjggAfOnPTcwhXVBgfO
CUvPWHridj5rhUx2nrNX09SolHdOG/vsLysa3L4Mh1wmk7rlwu3kPj4R2kB/hUJla3KE9Aili79S
GarRSA9VbzRWGQx6U9snNRw+yH1cdJDnVlS7LeAwmy3v/bnRYt+h69uyRMqJLZVy2dCk7qLNZHJV
uJ+vwVBf1/YhJBKDqdGFnznNHvsjIn2Syzz0/mr5QHP9J7nUt2xu7siRI7qKpb+vXb92+9RTR48c
PcjmQifGBuOWzbs3rt/x54pNlbZWbb/+xgsuvPg0AQBwHh99cYHwHpPHXiWcx9fHp0dC96Ymz9Sf
U8jlTeYmj3x5k7pzZg99cZTJfKX9umdRkhEJ0ZN6JggXKNfVf7Jhp9HucftHOgNNZruOtHHJ3cf0
aEefsHV5VbVfbMp0529dOsgb3VwXs1kopP02+/i2LzpsEs1G0dzcpvtw6UHeOzLsnIGpwi1W7M9b
m1NoZ2PpFZf+Z/77QT6oe+T0to27lsnVvVPjRkcfXf9EX1O5dvehPYY2vKZNZssLyzYIl/HAQf4X
uVwmveAe+SMiRRstx7iLP8lr6nRVNc5c7nrZqo8FcDIOfb3s2SsxITE2Kuav2a/Nzbo6g05vMOjq
a2t1O3fYtah2QIBm7uO3DRmaJgAATtXVR3BIX9By8u39Bu9cSXExeQXF7VmboM1iu0VWVtfUGz1Q
eC8iNMTU2Ch9bRUupvVTjpowRLhGuNb/jL5JryxeZef3e38/VUhQYGFJmc2Wgf5+wycPE64RHxLY
I1C9NDNLuEuP+O65BUXuidKUcnm4NiBIrZZJ0Ua7x0XJpQ57syivrS2rq3P00UeGh9bXG+v0euEC
hUXFZ6b1kLu+FsyB0oovV22y/7lr1P6BWk1RafnxV14yqE2leWXygFHpSYPUpn37sreUN6lDw4Yk
hI7r01i3vajA4Shhf0m5Sz/kUxLjPPVHJD4muqi0zCPxSlREWJ3eoDe4drIe4DYhwYFV1famafv2
5kgX0Q49eyc9/tQdEZFhAgDgbExRQec0rmeSn1IhXKZnVMQ1Y4e8/+cm4VTnDevn0sqXZ6X3WZed
pzd2qpIEcplvdFBwkL9aOJWvj09kYJDWz+9gWVnHGSVvMlt2F5X2j4sWrmQwNb63YmM7n3VkoDYx
IkQ4zNe/X1r8ID/Dmq0Ht9QeHhBSmF9QXjc8zkffljg4q6RcAIBV8394ddOGnUt/X7t65WYpoRYu
ExcfdekVZ50ybYxMRpl/AHAJAg50ToOcV6SzNcOT4/eXVKxs3wqax1PJ5UMTXTI55Rgp9JkxOO3z
tc5Z987jfIRPRIA2LCBQ5rJaNmqlKj4sLLeiQnQYW3OLXBpwmJrMry5e1f6StON6JQnH+QRHRg8P
k7JJ2eih/Uc3mnILD/2RXVdnqlnbxlqnWcUEHABskOKGEaMGShdjg3HF8g1r1myX8g6DUwuKJyTG
XHrlWadOGyMAAK5EwIFOKNBPlRDehlPHDjt/aP+dh4ocKjhqxaCEaLnrT+mM65W4LDOruKZOeLkg
f3VUUJAblnoN8POPDAwsrXVmLYD22Hjg0NmD+wSr/YULmC3Nby9dl1NeJdotLTZSOEyu7ZcQqDLX
78rIWVMtoqJiJibHT6zPWlhobFOtJLPFkl1WKQDAPio/1amnjZMu5ibzjp371q/ZvmHt9pycNpar
8/X17ZuWPHzkgBGjBqW6pigYAOAEBBzohIYkuXYcxDF+SvnV44bOW7xKOMPghFjhej4+PpeNHvTS
ryuF15KeQlxIaKC/S3r4JxWuDajU6Zo8UTHnnxrN5m827Lh+4gjhAh+v2pRRWCLaTa1UxIQECUep
A0N6aMy5mTkry1sSjbzCkv3dUnpHaAIKjdWiDXYXlDSZO8RvDYB3kcll6el9pMtNt15i0Nfn5hYW
FpQWFZYW5JeUFlfoDfX19Q31DUZjvamurqXiklrtJ4Uj/v7Sf1Qqf2VUt/CRY9JHjOwf6MaFvQEA
goADnVK/uG7CXfrERI7rmbhyX45oH4XMN617lHCLnlERPaPC93nn0H2lTJYQFq5SuLDAyj/5+vhE
BAQW1bSpk+0Cmw4WjO9V1jM6QjjVj1sy12cfEs6Q2i1cOE4WoPVXGXV7Ko+O15DJlQF+vqJWtHWp
q1XtfmMCgFrj36dvsnQRAIAOjxJH6IRigh0/ddwO5w8bEKz2E+0zMN4d81OOmdjbK7+oaVWq5Mhu
bk43jgjVaNwwHcZ+X67bLpynyWyR7nDh9j3CSVKi2hJwWIymRuErD5AfKakiC48MT1A1lpS0rR6I
rsG4Pa9IAAAAoMsg4EBno5TLQjTum7wgDk9UmTGkvUvZp3Rz8tl46wYlxgT6q4RXCdcGJISFy3w9
86nl4+MT6OfW48q6wura139bbXbG/Iu6hoYXf/3zj91trOJ5UiltWv6wubq8bHeD35C0uIGRwWnJ
Saf31Iqqss3lpjaN4Fi5L6fjLH8DAAAANyDgQGcTGxIo3G54UlxQ+wZxdAvUCjfy9fEZ37uH8B4x
wcFRQUE+LlstxR7+Sg+MHLFiV0HJf//YYGlfZZADpRVPfL/soLMrcUYHt23aeVPd2p15u5sCxvVL
nJSgNleULMkoK2njE/xzzwEBAACAroQaHOhsgvzbO1ukDWQy32n9e85fv0O0VWSQWwMOybieSQu3
7bE0e8FJ7nCtNlTj7tfnn/wUStHBbM8r/Hjl5qvHD21D9KM3mn7euvvPPdlmZx8CUnzm1+YwyNxQ
s2prTbvr9m46eKjKqUs8AgAAoOMj4EBno1J45qge2zNR6i4aTI3CcXJf3zCtWrhXkNovNSp8b1GZ
6NiC/P2jgoJFB+CnUEg5QnMHi4TWHThUWqe/cuzg6GB7xy6Zmswr9xxYuH2v3mQSLuDx2U9mi+Xb
jbsEAAAAuhimqKCzUco9E3BI+52SliLaxM3zU45Ji40UHZtW5RcX2pZqDi7iJ+uIofCBssrHv1/6
9YYdDY1N1lvW1jcsydg/a/6vX2/c6aJ0Q6JReXioy7LM7EqGbwAAAHQ9jOBAZ+PBKg0T+yQv2r63
0fGaCCFuH75xRJ+YbkJkiI5KKZPFh4aKDsWjRUCssDQ3L83I2llUltotLD4osHtYULDa/8iwIGNj
U15F9d7isoz8EqfX2jgprUcDDoPR9Ms2py0HAwAAAC9CwIHOxinrSrSNdOJ6YHzMppx84SCth6pX
xoUFB/ip6hqMouPx8fGJDwv39e1Yo8wszR47uuzRaLbsKa5YvdvDxTV9fDz5W/tp6+6GxrbMFAMA
AIC3Y4oKOhtjY5uWlHSSEanxwnEKhceixr6x3USH1C0w0E/RsVYtkZg7dsDRQRibPJYvlNTqljt1
vVsAAAB4EUZwoLOpa2gQbeSrSkqKGR7usyfj4HZd2ypJ9o3pJnXLHT2BLGvDvAelX1CfhIh+kdoQ
hTDW63MPFa8trKtzuPstPeD12Xmig/FXKMI6wLIpJ2hubm4yE3DYpmtwVXUPmz78c6MAAABAV0XA
gc6mom3FBZXq4NF94voFyaSf5dGa3ft1beqjyXx9UqPCdh4qduhWDQ6POvHVDu+fNMiv4UBxweYa
S0hExMCeSSGqA99lO/qwkyNDRMcTExzi0/5qF5qgXoNT03qJQ3/u3LrP2CTaq97ksX67dymr0zc0
Nvm5fVzSl2u3HSyrEgAAAOiqCDjQ2ZTX6Y2NTY4uFuujDgyNl+vXbCs1xyWNCg+NzdUdbGNvtk9M
pKMBh7HJ0d63xXTw0KG8yso80+GRJuX1wi9lYHhQRK6uwLG7Cg/USklCh1r5NFSj8Ve2t0qlPLbP
jY/MSD8y/+bsYRte+er9ZZXtzDio7GC/4uraxAi3FojdmlPwxx4PFx8BAACAZ1GDA51QQVWNcFBz
dXHulxsPbKnUHyjSGf0D+gQrZaJt+sY4XNXC5uqe/2QqKK44mm5ILOYq6WeLpaktEyi6BQaIDsNH
iIiAQNFesujB6b2Ueb8//98Hrvrv27829Lt++ik92/ob/UvHrMbaMRXV1Ak3qjI0vP/nJgEAAICu
jYADnVB+Za1wnNnUkg4011VW5tUrYmODQtr47ogKDlDJHetLtyHg+Du5X6xaVFXWVbUl4IgM0ogO
I0SjUcjanETIogYPvfbhy+6bPXVCf1X5lrW/rqysqK7cumDVLn3koP5B7RmxZrZY6oxtmv3UJe0p
LBPuUmNo+HxzRqPZk9WFAQAA0BEQcKATasMIjuM06faU1ssCQ1PVbe5ndw8Ncqh9bX2bC6O28AmP
ioiX1+8p0rdpVk2Qv7/oMNoxfEPV4/yLZz8ydUwPVaMI6tGvW3T3buGHoxt195ioELlCI2/Poiy1
9aQbDtick9/Y5I7EQW80zfttdU09g2sAAABADQ50RgWV7Qk4hLm4qLIkJrpHrHr73jqDaIOY4MDs
0kr721foDNL55zaOXJD5hQyP8zeU5uw3tK2Shp+8o3wOBPv7t3n4hjypz/nnx9QsXfDUm/uLG0Vg
vwl3PTLxrtmaX/f6DZrSP14ULNxS0+aIorm5uayuLcOCuqwms2VzbsHI5Lasmmy/hsaml379s6zO
EK3uQCEdAAAAPIURxYnmPgAAEABJREFUHOiEDpZXmZraMenDbKjdXd0cEB4a28ZSl9HBDg9DKKvV
ibbwVaUmR8daqtYebFsWI/FTdpSAQ6PyE22lDukWKGr2rswrPlwJtHbvzjV7awzKmGGDQ+u3/PH2
7Pk/7mr7Sf6a+noTMyAc9Odu15b8lN7jry5eVVBF8AQAAICjGMGBTshssew4VDQ0KU60lamgqNYQ
ETQ4uXuSUhshKhbvLCt3oLxFGwKOkhpdTIhjE1skPsHhMaPCzQcySg8vnuKj9lPKTMY6xypxdJwR
HFq/tgcchpLCisY+PfqF+W8prJc+2kLC4kJkNUt/eX5BexdPaf5/9u4Hrqn70P//RyXBkmggQE1o
Dd0l3gmMCnoVvhN6r9gVdVrttaUPq99pvZfNlbt23rqvqxtdVzedK7tWe3V27NHqflq/w/pVq1Xp
itxbcNfIFVDGn17DWkI1USGQEhAS/vxOAipQVEA0Hn09H2yNITnnfM6fkM/7fP50dtY67+iQmfeG
v16yH/+fz6b/7dfEbXDZ5dqWe0JahQAAAACuIODAvan48/NDDzhG+T3wUJBylBgZqg8Sl+ynqh2D
HLwzUDXoinp1bUPcIw8N6i3ezikRGv9mR3uw/slwVYhG6S/a//qXT3MuugbT2kCpuCs+Bx5QKm9h
eFHRdu5/PvggJn3ht5eLwr+Ih745MyZCYfm/RY5bTDeEZ/KUy0wQOzR7TpbGjNePfWDouVW/LHUN
v839r/omRkUBAABALwQcuDeV1ljb2tr9/IZQYfZT/68pf/MNv8t/NX9++rzjQtsQBrYYM9pfDFKF
9eICET2ot0gBR0DoA9JFPOZrIy/XOr/8i7X53JdNNqdrkH0pOjqGNnbHMPMfdYvTuLb+de/e37lS
nl0063+rhaj/6+HMD//js1vtV9LR0WF13NKQLvezFnfb/z1x+rsz4sXwySuver+wtL1jKBMGAQAA
4N5GwIF7k6u94y/nL8QawsSgtTWdPFX+X223MgXEaMWg5+uorq1vdrkDlIN5o+tL24d/vtjc4hrS
5CnXFtN2660choFiGHrKtH568IPXj+bqHvZr/sLx5XC0urA6Gph/9FYUfX5uj+nM09NiRowYIW5N
i9v9zn8WnqmxCQAAAKA/BBy4ZxV/fm5IAYfovOUav9+ooQzfW3n+4uTB9VLpaGu4pfllu0jBirgL
KEcN08eRu8n2mRgWzpaW+uahjt2KK3LLzfXNl//p76eOGjnEYa2lKzK/8rOjZ/6nsZXpYAEAAHBd
BBy4Z/33Z+cWTPlGkMoH80d2DKn9/KfWS5MHOwzHcLA33RV1eIXfLXZRGWbu9vYv6hnDcngUfX6u
saU17R/ixz4w6N5buX85m1P66Zctt9ZOCQAAAPcBAg7cs9o7Ov70l/9JjZ8k7rjL7qE0Aak4f1H4
gq3hrpgiRDHq7vo4Oldf38ZAD8PnrK32J9lHpv9t+KyYiYHqm8eONXUN//1ZzX+dtXzZQqsNAAAA
DAgBB+5lBZ9+NnvS18eMHuZJHG6qZUgBx8UvnZa6BkNwoLizvqi/KwbR7Lib0gQp3XC2DkP3H/Tk
7uj4j8rPpJ+ECMPEhx4MCxzb52yvb7pc29hUce6C6a81dU46BwH9aazY+Pz6g73GolGotBpDXPLS
FU9M0yvFnXbp6Ms//rUpICXzV6sTVGLQmkreyPjXA47IF9duTA2781t/D3AW70z7wUcXohZvfyvF
MOhGcvJy75wtzuJ3036QZ49btiMzWXfrR631/AerMt4s1sx7a+3KuCFchgNdS8GefXsPV5ZbHJ6+
zVGp29+aK6NTbpj3Oe5iBBy4l7naOz7+i/mpv/uGuLMczUOcwDK3zPz8Y38n7iC7s7n97phF5bLL
9YDyrvi6YnM01Dc3Cdw2J6os0k/X44eCxj6gUNQ3XybRAAZFodMb1AopOXTarBfstRW52T/OP7Xo
rVVp0betenMrrCdWP7+1UDn59Xd/mBgsANxereff/8GPt5aHDF/k0VSybdOre6xCBETEJ8YaAoIm
TNQOd0zgPPG7pasKnHddBuEq35TxL3usESvWblkSTg579yPgwD3uPyv/+kTM36r87+jH0cUvnWJI
Cv9as3DqN8Y+cOeanFxw3BX9U4SnX89dMcjCxS+/rHUO8fBhCM7VfykADJomedWrV1tMOKtPZP0s
66C5avcbh6a/9WzUGAHgbqbUTVm4WOEKj1APSzXeXxM1+6lFUYpJukHP4jdQjdbjJindCLm9jURu
p2He57iLEXDgHtfibtt/qmzxN+PEHXTRMcQackdnp5TIzIuLEnfK2Qt14u7QchfMVmtvcl5svOvq
234jRox5IMDfT+E3aqRi5Eg/Pz/p/zs9c4u0u9vb3O3tLW6X4/Jl6eQRAO5L6vCEtBUVJ1flXTAX
HbfMjbo7G3EAuEKpf/Tp7z8qho3KOGeuUdxOrmandB9KGRKhvW0Zym023Pscdy8CDtz78j/97FGD
PuZhnbhTzjcMvZL8SeVncyZNHPKEmoNV/Pk5cXdocbs7OztHjBghfEFa9cXGxotfOny1AX1I2/OA
0n+s/2j1A6MfUCj63aoHlCMfEN3fM/SaDkfL5TbR6e5kYFTgfqQONxqUeRdczfY+zfIaz588knMw
v7K8zFqvDImMmxiblDBv5qM9m3/bz544dvhUYXGV2VJbL9Vh1Jpxhoh5yxc/nRDat/Vj66WTBw7t
PVxUYnYoDRGx8cmLlkTcbNNcluz1yzZXeR8XvTr/O91Pa/t0V3E7q08dfScnp7iqxu5W6QzTlixb
ucCo7ru0JvMneQePnCops9TYFeOl4sRPSZkdHxV803aaDeX79+3YX1puqW1yCYU2xBAeETszaeHs
K7tCKlruseP5lSVnrTZbs1soVLqQqPi5aSuSjD1bxFjzVy7OOq1N/NVbTynz9+0+XFlurnXpIhJT
n0qb711UY/Wxnfv25pZW2KRSRCQuX5Y+J7xvKQZwUK7HefbE7p3HCkyVNS5NRNzEGc88Neur7xps
Wd5OVXvKUlpSXtuk1IyPi09blZr4lfFcXHXmY9k5ecVV5Z6XBYwzGKLikxam9tr59rL8vftPlBRX
ScUPMkbExk2ZMSc+ccJNBhezf7Jl6RqTSErLelF/cue+HJPn7eOiJk6bM3fp7Mj++kHc7GzpeZhM
h6SiebZZN+Pf3n0+dkyT5RNTTr7nFLJYHE3CezJET1664qnE8N7JYGP10XeyD+ZbzDZH1z40Tpg4
fXbKrMfCeh7QoRX5K+NBXB1e5NW18bUDuBB66z0Gh7NsZ/r3Pqrx/KL24A++f7D7RVcbX7hsJz7a
sSu/5GztBadbSEfcoJcOZUpqfGy/11F3b5euf1S+ufif3/Q80Fwbdqf1/MkD3eezUxlijIuZ8ZW9
5OW5ePdKF29x1QWXZnx0xLSZydcuQM9oPhm/Nnk7qxZvf27m9q5nFV27SFS/972M35v1i95+JaUu
Z8eeohJpXWp9VNzkeUvmJk/oceCuf+iN5r5jcFw78VYZyrP37c2vrLA0K9QhUTOfWrkiydB1sdSd
2fB8Zo53Vr2qbRmztnWv52p3FVf1qR3vHCoottbYpY0PCJJ2ZvSUGamJyRPu9Jh6uIqAA/eFP3xy
6ucLvxVwRzqqtLW1l5+7IIaqsaX1WHnVt74xQdx+dmez9a7poiJV6RtbLo99IEDcce0dHV/U2xtb
Wu6KdKNTaAIeCB0zdrRiEDdJRo4cGRTg+QPvam93jmp2tfu+OQyAO8kl3V/1/DdA3aMG66rO3/By
Vp53RFKpFjfO5ajIL5B+PshdvPG1lCt13Yby7F1bj7jHGUK0BoPaWVtjc1woL/r9qtJCqa6V2qNy
3lj9/mvrt0o1ELVh6swYrag1H8laaZo87SZ/WpXq6ORF8xVHD1TWi5Cp8ycbvK9X6iMN1xbtdhYf
ynjHVOEUKm1IkLK23mbJy1xvc76yYYmx5wZ8sC7zzXzvwNhSCqN11xQXST8H95/56W/Skm/UNb6h
4I31rx6wSrthXFTMtHCNcNZazhbt3VwrRSRPet/oshTtyPzQrNYbpOqusdkuZT02a+GBrEJTxetv
fTdR33t5TmtO5vo8U613MxQXbFV5mzPLy17YsFzsfmVrjuVqKapy1q13ilcz5lwbEXNgB6V/9k/e
Xbkmr8ZTiskp4QpnddWOVesLZ+r79PAcdFnWve4pi1IqS0CT3VFj+ujVHzhefyu9xyubyrO3Zmwu
rff+QypdhDZAuKwFu7JFdEzUY12FayrZmZmxrco7hFVAkC7Aaa7Mk372HJu37pWVj928sueyntr4
cmmhUz81bnJKdG25qfRgZmmBadnG15J7j2Q5sLOl+zBJRXN4imbQ6/QBng1ttB7ctn2vTarVa3TG
AKe99oK9tir/o1dNlQt/syo97sp2NlZkvZy5u9xT/4+Im2zUKaRXWorzsqwBsXHPXjlMt1rkrxhw
0W7I2xejOedAQYVTMT4pcVpXvxVl6FTPA5fl8NaV64qkQ6kyREyP16uFw1ZtObZrl3NCTOzj/V1E
/pqoBd9eOMF68kiRFKtNmh3v2RRl6KRwz2KdZTlrX9lV6K3/S9usdtVW5OdJP7vjU9e+Nvdad7m6
iqzXNu0u9uYX0lWjbu66ePfunPzD9WlPehKKAOPsufOU+QfzrUI7MWVm98dDULS3R0n3dGrN5p2b
Psi3aONips00SOf/8dwPT+eXVqxblZ7Qe2/3e+ivw2U9s+Xl7cfNboVnw8QFZ+3pA1npNveWdd4T
Tx0yfckTrsN5eWa3Kip+VrTGuzMVEXEapSdwzFn7g12F0oevVj8pKUandturreVHss1Kw7QfBQ78
kGF4EXDgvtDY2vr+qfLvfDNW3H4V1ouu9lu6i36ouGLa3zws1XLFbXbyrzXibnKxsXHM6AfucMrg
amv7vK7WdRd0kPFGGwGhY8YMKtroQzlqlPHBB20Oh51xUoH7iMtWfMosVXN1EVN1V25mtla//8vt
eTZF5DNpK5cndFXJpDpk1s+27jXt2nggYuMSo/dLf0BU6qr3VoX3aD4g3eLet+G1j06/k12Q9NKs
7jv5LvOR7VmmZoXxibW/WTKtq+VFnVQx2LTX7L7xxmmjk9K0CnNuZaHSMG/5kn4HGa3JN41LWvzv
a1K8NaLu6nRF9qGTM3+Y3F3Nbip5Z6uUbqjivr161dzum+2N1cc2b/3FEdPGzZHGdcnXm9DBdbZg
9xGr0CX+6u3vTuuxdmd1tVPbXfFR6mJWvvtbY497+K4689HNW9/MLcjanxz7/T4156q8sohFma8s
9TZysRf/MePlDytypbhHiAnflm4dT/PcCW8o+e2m1buqju88Zk5a0l3TG+hB6U/dqazNUrqhmb5q
VcaCrjjHZd6/aXVmd+5w1RDKsnDdK2mPecoibcyWVzYdNJt25KZMu7Ix9k92edONgMhnlq1enmAY
c3Wx522i+7aE9JoNUlVfN8yP+rMAABAASURBVPmFnyx+Mq6r7U9T+f6stZlFBzN3TY1Ov+ngsm5z
UUnUt//trWdjg7t3i3R2HczfteXIxLULes2ZMoCzpedhenVpr7ZI+nk//83SCaHXdkLrpZI9WRnb
Kj/4rWnelZlobPmH3i93ByWlbXktqeelYTvruJoh3nqRv2qgRbshZXDkk8s1ruKCinJNbGpqes8h
MxorDu6U0g3Dordf6Tkgcc9D+RWqqDnPRsWfcZqKauz6GUtSn7waJjaad/zSk24ExadmrHmiqwGI
vThnw892FZqyN2yL2PKjSO9+bijYttWTbugm//DnaU961yvFCjvWSU8WbXkjL+o3c41jVMbH56ap
zxfkW53hCUtX9DvIqKMwX8xYs3Z1d2LYZM7etHJz5d7N+6ZPeD62597u79Bfr/e422w6aUj86a7F
yd5LpvtyNh3aWxy/MkEl/MMSU1O11tI8s1X32Ny0XoOMNpTsPFToVEx68dUNqT2eb22w2ARjkfrQ
HWoGD/hc2fmLp2uG3rBi4Iqrz4tb09rWtrfwL+L2K7nlTR1eLW53Y8sQJ6AZGmdrS9Wli3dDuqH2
Hz1h3LjxWu2tpBtdRo4cGRYUND5IKwDcB5x11Sf3b9+wrdItQmYsn3v1W74tf9/ecrcqfvHqFQlX
2wUo9VPSfvRUpFJUHM4v727Ap9ROCO9dl1AZHnsqfb5eqiQcL7syj3hj1cHsKmkVT7701LWMIPjR
pSsSx4nhYHgio7tS59mAqNlPzTJKVQ3L6erurNZVbdohhRTa+NVrnr3WlWBMePKLyxYaRJPpWIHl
uiNVu5yX7C6h0Bt1ve+oqsPDdVfvMI8JM/buoaAMNj654qmpaqnOecrSt7FjwPRVL6RdqTtp41KW
zpTu67rrlTHpa56d1t3OPzA2dW6i9Elsqyq3d2/bgA9KP4Ww5OccswlV/FPps69WpZTG2YuXxn/l
r8Zgy/LiC+mPdZdF2pilSyZLb7aYLLbu2+YNJUc8N/yDZqetfelauuFdbJihq7CN5qPvFFwQIQt/
kvZ03NUqpSpqwbJ0ac/Yiw6aLomb0z/90rUT2LMlKxKDhLsw+5i5zzbf7Gy5VrQeh+kKlaFnuiHx
D419ZtnSKIXbfKLE1nWkXE67ZyZUrUHfu4OMSjfhSs+L4SnyVwy0aEPlarZ7mhuERGj7nCFXDuVg
OM35BRbpQopJW/XE1e4t0uWw8kXPKVRjyi/vGuetrsrTmEJoUl5c9uSVVEWpf3TpqqcmKYW7PD/P
MtDSqZJS02ZeTbtUxvmLpQMnnax7++7tfg/9dSgj0tYvS75yyWjj5i6dHSJEbXmx9Saj37e67Z5u
KRqDIaTXivwDDeGBBBw+RAsO3EcOnK7UjFY8EnobK36dnZ2nq63ilp38a81jX/+aURcibpvz9Y7P
a+vFXeaONeJwt7fbHA7HZd9PTTpyxAi9JjBINcyDAmoCAi67XcwIA9yjHDmrvp/T8wmlYVHmqrRr
7bQbynMr64ViUtLEPjdClboIo1ZU2CwWuyt2zJUv4a1NFnOVubrWbr9UX+d2CbfdE2002842ux73
3Ip0Wk6V2KTa1+QZxl4fVurohGmGvIMWcYvGx0/pWXMWY0Ii9AHCLFXGpE9p76gBxSfKnVL1ZkpU
n/vYY/SREwKEpbaiullM6L9OodYZjeq848W71mY2L5ozeVpc2PWajrvqqsvLrDZ7bY21weXy3GW2
eT5ErfY+FR21YXp0aI9/B2jDpYDDoZrQe/PUITrpG4fd4RnpwLMXB3lQenGUmyxuoYidGdPrvf5h
02ZGKEyV7lspS1xor43R66Wtrmm85BlU0t9TOz1eJh2FkOQ5E6/3/cllO5VnFkI3caqxz9+yAEOc
XpFbaSmzOueE3qTFviFmuqHX27XS2aUryLFUSrlDVI/dcrOzpUfReh2mHhovmcssFlutzXrJM+6M
aDbb3MLlqLK7hSc+UmqNhiBhqdqTtUHMTZHOmXDVbSnyVwy0aEOm1keGK/KKi7ase9f5TNK0eOMt
zMbqspVVSXcOVXFJsb1HbNHFJU3TFuXZqk7bmqYFq5yWM+V26dmYGdG9OpIoPc8oThfXlpQ5XNGq
ASQCAbEze187/vppjxuyyqvKTVX2OT2+39/g0H+VcUqsrufKFboJGoWoddqbXeKGDTH8A4xRIaLY
ejBzq3JJckpSjDGYWOOuQMCB+4i7veOtP/35p/OTg1S3a6CH/zJbmlzDM93p//fnop8t+NbIkber
qr/vVJm4+7S43RZ7nUEbfPsyDimEkqr9Fxu/7LwLph0JUCgf1gYr/UaJ22DcWM1ll7vJ1SoA3HMU
Or1BrZCqZBaL51azdIN/9+Z9kyY83928otVhs3oC3NOZP56V2e8C3M4rf6zsxYc2/Cy7qxd9Hy6X
u+srvqvOIf1eERym7fMFXqmJCJbuoIpbLI1ar+m7YKl0ovnKX1S3vbpWKqY7f+vTiVv7XYLTKdVG
rnPXVB+/dMUpc2ZR1ZHsXxzJlup4k+JjZsxMSowPv3Z/vvX8scxNG45Y++lv47q2r65sXEif/aBU
B0ibq9ZqeldoFUFdPUm63j6Yg9JXa7Pd894Qnb7vFxi1J4+o7NVC9RbLogxUew75lXd33fNX6yN0
161gO621ntPHVvDj2QX9v8BbV7wxlT5c22cIEnVIhKcJjKOmzt0jvbrp2XL1WY22nxOiybw/KyOz
qL82vW5na3eptXFPpc+ukvZh3q6svF3S5RaRmJQw/fHJidHdjQKGpchfMeCiDZl/2KwVTxW+kl1Y
nPdmcZ70NSQifvK0mQkpSY8aBj29tNvpPZ+1upC+yZdS4432usc8djV6RwjShvdpQiX8NTqDRhTX
OusGeLcpQBfc5/xXqg0halFVb3U4W8W1y7n/Q98/VbCm98SxSqXSM2aHlPPebK+rolIXLyzeure8
dG+m9COComISH0uYMXNyrJ6prHzpfg84Ro0c9TeGh4UvjBo58pGHw3xSwfK0YB+t9EnlTrpZLa02
OMgHAwuP8NaYx6hVe8+Y//ffRfkrhv/kd7V1nLLWffWMklYsrXwIZ9rH/1P9xMRHxG1wrqGxaYTf
7T75pZP8a+MfEoPn6hDKTnE7Eo52aeGjRqgCx3wtcNB/yQdIyqTGqFShwUE3eV2nUHR2+nWI2xfl
SEsODw1tuS3hyVfXNcSTfBhW7f1M89UnuVRuH/4RMYTpfPRHZIQqIOB2R4QNXzbaGxwC/dMkr3r1
yhQGDeb8fRvW5VVZ8ra8MyXqR492VyK83+/HJ83oHmKwN2VwWFRXDcB6YqMn3dBMmp+SEh9hDNfr
dIFqf5d55/rvbqsSd42u2orCOHlWXEg/NRdlYES05vo1GqVxwQ+zok8d+7iiwlJ5Mt9yOtd6Ovej
LVHf3vibZ7sHO3hn6y+OWBWGyYtSEyZN0Bt0ep10M7bu1NrnN+U53f1vzfW28mbFuPlBuSXDVJY+
L3G5b/46dUTK7Ij+2iwoxsUZfDDgorKfnWw/ke1JN6RNXZI8Pdq7c/QqpWcKjx//2uSp1HbzD03+
yVrjzIICU3VFWenJ8qq8PdLPrvHzX9r4oyk9WgrcZUUeAHX03A3vTjyWe6rirOVkfmmVqUD62a2e
+MO3XnpywiCr5VdOHteAzqMBnELDRXmn5rINfjT9rbXTc02FZdXlxUWny0sPSj/bNDPWvLJ6ThjN
OXzlfg842jvaP6s5L3zhkYf1NecvtHf4YE7HsHGh9Q1fXm71wX3dkKBAd1ubo9EHzeY1Y9RKP79L
9Q2fCXGptu6lJ6YP+6QqH5ZUlP+1+qvPPzDaP2js2PMXB90b87Oac6Pa22ZGD//U5js+Kayx3/aa
g5RuVH9xvmNItaDRCkWYJvAB5bAdo8aWljqn8w40Z3gwOOhyS2tj041uR0hJ3yPBIQqpdLe5L85I
IS5evNTUOly3fq5LFfDAGFWA7VKduOMUCj99aLDl/J0YYeerIgwPS9ep8IXxet2F2lqX2wcjyOhC
g51Nzc7m2ztizt3Qxkoe/AONjy/OcFrTMitrjuw7umDi09K9bunWqOdWp1sXn5K24Ebfs23F+SV2
oUpanPGjhB63YaV7s73+RiiDNZ5uC3Xn7S7Rq4m4y1FVdwfqLQp1eIhC1KrDk5a+NGVoHU3VE6Y8
Kf0IbyQk1ei2ZeeVf7jxwJQtS4zKRmtevkUIw9M/Ses18qLLYR/GLywDPij9vTdAK73X7G0DEter
Fuq0Wns1vhn2skg3wz3NKGqrbE3iOvellcGee/j1akPK8iWxQ7190GSttjcm6Xq+3Vlb5SlbgHbM
cNVXG8pziy4IxaQVaSt7HoLWZns/p7HSkJD8XIL3YeP5k7mHsjYXVB3YtePxiSvjVMNSZJ8JNian
GpOFSPd0Myk6+M6u3abKLdtMsdcfqbc/Cq3e05XDbqt1it4j17ocFs+B04wP9hy4rk+PJvt5m1P0
Wn6rw2ZxeJczwIbVzba6Pl11XE6LtPavtsK4g/xDY+fMjZ3jeeisrijYn71FysK2Zc+I/+EQRpnF
sGCQUc9XKJ/w5ao778dSd62+67/VtfW/PvxJ67BWDOqczX8q+5/rr7pzaN4/eeZMzTAM6tHTf39W
Y6lr6Lz9pHV1dA7RZZer6uLF8w31txgCShtgb2r6nwu26rpaZ2tL5x3gOc1udLxHjRj5N6Ghw5jd
3Jg2QN15RwhfXd0d1y7tO0+KqDp9xHN6D/kCu2V3YM0Cg6A0zExdKoXhrqrd2aXe6m6AMd6gEO6S
w0WWG80G7nI6PVMuqbW9p1FstBwvru35hFoXaZTqKJaiPHOv4QCdZSdODqR/irK7FcBQW9orddGP
GqT6pOnYyepbTmylSMgzG0KMwpPveNOBrsq/MmCcumdF+srcNMNmgAelXxpjXIgUjpTnltp6BvWt
UsW7qlfVfNjLEmyYOkGqf9YeO1xpv85L1IZHo3TS3izKKW4QQ2YpPd57sEm7dHbZPHMDTdIN119M
t9MzKqRCre51wrs8q77h+8aETVuQujRJI+0H89la13AV+XZS+ksngPtmt3WkKyth6YqUSOmlZyts
g4vAlNroCGkfNEkhae/hOLtiU6EzGL0HTq17NMqTkZXmlfXaVy7PM9LJGxI1oXezrNbr9Q1pLsmt
7H3+W09+7BmbxnCb28t0fWVzNd4kzFWHR85anjpL+qiyW0/bmMzOZwg4cJ+yNXy58Wi+s2V47uc3
u9y//fjPUmVDDDdpib/PM312cdhujF/40rn7v04LWRghpGzi7IULdY2Nrrb2Qb1VShikg3u+vv5T
q1VKSe6KWWC9lH5+EaGh/n53qvGk9K1s9Gi/kXekmwoAHxpjnLXcM6FJfe6ho2c9DcYNSXOl79nu
8n0bd1b0qZfaz5744LDZW5dRqrUa6X7ohdycgivBgct6JmvNpr196nvBE+fN1Eu1u71v7Dp2ZUIH
Z3X+ls15A2o9pdRo1V035If4pV8dOmo/AAAQAElEQVQ5IX7RTI1wlkpr7DOnhmcO1P0nzNePDJxl
+e9/bLb3+oPfYC72DFGh1YWovZvnGR3AVXlw/9U6fJP5cFZGZumw1lEGeFCu996UqWrRZMreuOfK
e1sbSvZszzL1rnQNf1kCp6UmRkin1pHtG7N77UZX3XlLnfe0GROxcEmMSjhyMrcf7ZNAtV46efja
2XVD1vc9Z1f3K51nj23ZXFAvRMTM5KhhuxMeoNVKYU3zyQMFVyessRfnrH0lu6LXBjaZP845Wnyp
13N11tPVnqlAdDpvZ6jhKfJt499dUpvF0bsUFR/sP9X7YnHZzpo9l7s2XDvIkEBtTJ4Xp5CuyqzN
BZYrJ4arOj9rW5F0skUuSOlu2xIcMW+2wTM08rbsgqtRSGP1B5v3nXYJVXxKypXJkZXBYVrviDvX
i1qa8ndtPHD1/L908p3tO8rdQhuzMCnktt41Unvaqgi7pXdrqdZLBfulyLV35muzmG3ewYnUd+6b
HvpgkFHcvz6vrX9t35+WTJ8cawgTt6DF1bbpaP4X9V+K28PV3vGbo/nPJ/3dlK/dalf/Ly+3vHk0
/w50WBhGbR3t1i8d0s9oP78xox9QjfZXjvKTYoI+L+vo6HB3dLS1tTW7XY0tLcHBQRcbG1pdd7DD
5wCMVii+FhI6auQdTZZHjBihVQVcbBz07UIA8qKNn7so3vSmqWrvzqJZP0/QBj+a9pNvm1/+sGLX
+kW5EdPiIrz1XoelrLTQ3KyIT5s2x9OqXBefMstYtNdc+uvFLx9MmqhzWgo8NX/NpLiQ070acahi
l7/wgmX9VlPBLxabsuJijMJysrjWrTZM0llO2262cWMMM5L0B/dYd/8goyR+YpQuQKmPTJk/ZTDt
4UOTX0w7Xb3poGnXd+fnTEqKMWo9N6jt5sqTxdYmbfzrSQnX68/ptJ7Y8VrpVrV+avxEg9ZTAykv
rqqRalCGxKVLvAMojDGkLJl8dF1R1Z7MpaaJsRMU9uJSqRalME6MsFVWDePfzIEdlH4pw5NWrjGv
XpNXuG3909mGqdEae1lplV2MizOI4h4tH25DWdRxT61cUbVyW9Xxza8f36aJjI8x6oS9rPJkuTtx
3dqMxzzTjhhmL1tZvP4XuUW/Xvzi7viYWIOUArilXV1iqrrgCln4VmJi+E1qoArDRIPNc3btiIsx
tFpOlnuGlQ1KWpax3Dh8N+dVUalzJ+XvOl2c/S/PnJgarxfVnj0vtBGTDJbTPUI9u+nQr4/s2miY
mBhn0Cqbbeaq8mKrZ67cpKeWxncNJDcMRb6dAqNmTgzKNZ3e/HpafkysUaNUhk5dMCPWZcnZvOvN
TE2EdBkaNMJuNZdVVtjcUmkWrkg0DraXh3/YrBdTj/9g1+n87WmL86fF6dXO2nJTZY1LKKJS0+eH
X5s9N3XxQlPmXnPBq89XTZJOe6V0znvXq41JezHx6ueAZ16VqH1V5QU/ft4yPV66OhRB0UlPPh5+
5QTQREYpCjevf3qn9/wvLq3yNFbSL1yzLFl/W3e1UhuXEKuuLMzPSlt2Ylq0XqtWRDyWMsvgqMje
vjtz17iomNjoELXnQq4sMTvcImDSilSfHv37HQEH7mvOFte23BNx4WH/+HcxoWOHOOLxv//peHXd
7W2g2NbekfUfJ6trGxZMiRo51Opxi9v95tGC+qbb223+9mlpa2txNl5ydlfU/UaMUIzyEyNHtre3
ub0t9Xu++C7s9qgYNeqR4JA7nG50CVBK3x0IOIB7nX9Y8pIZe00f1eQfOno25rkJKnX0sxvfNr7/
zqGD+VXHj3SNGKoIMkbMeCZhXmq8rutdYyLT31ob+U72jtzKinxThZAqzDOWrphrLNv63d69VMSY
8KfXrTUcOLT3cFFJcdFxoYiYmZq2PMa++fWbBxxSPrIk7Yf2rDdzrRX5BdJahLY2cuagAg5POrDy
rVcn7dy3+0jR6dy8rraICp0hdva3ZyxImXb9z32tVD9/UX/cVFmSn1foqeEHBBkips9OXro8ydg9
eoLSMOeFLfq8rN/mnCyv9PRWUOtnrEhdmiR2/2BYAw7PEI8DOCjXoXvs+S3vRu7emVNgqirMlwo2
ceGa1Hna/NU9A47bUhZV1JJVWYZDWe8UHDc7uo6gyjAxeXHSvOgroyf4hyb//FVd/L4dO02FJlON
qau0IZHxifNmpzwZd/OvWFKCk7E+RbrJ/35+UY1QSJXGaXPmLp0dqR3WsRXUE1I2vB2yY9u+oyZL
Ya60dwIiZy9OWxJjk07jawGHypi67AXtqcLiyoID3il4lZpxxph5C3pvzy0X+bbSxi9evaJ547bS
mmJTTbH0RIgrIXFa1OS0Ve4805mSYtNBzwYrVLqQSTMnz1s+Nzl8KBss7c+1b2t2bJb255XzWRky
af5T6SuuXlxewdLnzCvjt2XvPlJ5Ot/qvXgDxic9kbbiqV5BwJjwJ3+07MIvtx80W44f8RwPhTks
OelqwBEQ+/2X0q2Htmwr8Jz/ar1ny5fMTZ5w23e1Mjxx5ZrzG9Z9dNpcmmculZ6JGJOQHK1PeXGZ
yJd2ZmXOHs/Iawp1iCEufsbi1KcTQok3fGhEk803o6MNTXLid8Tw8YzzNz7srxbf7IGvjQ+znLP5
ZJDRh8Y9aG9w+GSQ0VBtkMvt9tkgowrFJXt9v78dNUJM//rX5sZGjn1gtBiwv16s+0NBkc1xk6qj
Z5BRzdjzFwY9yOhXRT88Lu0f4kcPfgqYc3bHtrwTl768ox0C/8Y7/qJP+tKP14+7WGf3SQuOB0O0
ly+3Njb12tUjRowwhj7or/BNe8X29vYK2zCP5NKHKuCBsWqV9WKtuOMUfn76cSHSx6nwBeMj482f
1whfMITprRcvudt8M8hoY1NzU7PM0tJjBX8QAO4+9k+2LF1jEklpWeuTdAL4itbq976X8XuzftHb
r/YcOhfoFy04AI/2TvFJ5WcnzJbHoyc88Y2/Ha28yaXR7HLv+++/5H/6mbizyr648LO9H82Z9PXp
f/s1v1EDagvQ2dGZ85dPPyiuuB1DhGBAOkV4SLCv0g3JqFGjRo4QHH8AAADc2wg4gGtcbe2HT1f+
6S9nv64LiXpo3DfG6x4c27fjZ8W5i385ZyussnzZ4puRLByXW3afOJ1TenZuXGR8hMFTc72OhubL
UmTzV0fTGfPnAr7zUFCQ2n8QLYNuh5EjR3a0+6C9GAAAAHDHEHAAfbnb2/9y7oL0k33yjEqp1AeN
GTliRFOrq/Fy65ctPujX0y97U/MfCk7tPVk6MSz00fFhuiD12NGjg1QPSL9qbnWdtdUdP/vZmRqb
dOt+vH6cgO+MfUA6Lr5vTjlyxEghCDgAAABwLyPgAG6kyeUyXxi2KVqHnbR5pz4/J/0I3JVGihFh
miBxF+jsIN0AANyNtI+lHyxIF8D1+Ic/t/0PzwlgQAg4AOB20Ws0fqNGibsAA3AAAADgnkfAAQC3
RYBSGaRWi7tAR0dHeyctOAAAAHCPG9AsDACAQRkhxEOBWjF0o4In/90/zgobOxxTr7T4YiZRAAAA
4A4j4ACA4ResHuOvuKUmcgrVuLh/Tk1fZLj1jOOy624ZHBcAAAC4fQg4AGCYdYrO4FvtnNJuyz+6
ZevZgCf/MX3prWYcTh9NaQwAAADcSQQcADDM1Ap/xTCMLdpuO+bJODSz/vGHS78WPNSMo7Oz09na
IgAAAIB7HQEHAAyzsaNHi+HhyTh+t+NiyJML0/95iBnHZberUzCHCgAAAO59zKICAMNJMWKkcpim
hn3gaxNmL0z8h8fGKb74n0//4mh2iyFwttB8AwAAAPcFAg4AGE6jhyHdGBX8jZjZi/7X9BiN+6/l
//HGgSP59stiKDo7OxuamwUAAABwHyDgAIDhpBxxC5+rCv/xCXFPLkyI+5vRzX8t/+CX7/2HyTG0
aKNLY0uLq71dAAAAAPcBAg4AGDaj/fxGjRwhhkCliU5OmPNkzNfH+Tk+Lf2/rxX8R5GjTdyqWmej
AAAAAO4PBBwAMGzU/kMcXtRPofn6ZMPYi6X/36aC439puvVoQ9LicjW7mCAWAAAA9wsCDgAYNuqh
zp/S1mD5fz/P+n9iONF8AwAAAPcVpokFgGGjHrYJYm9Vi8vVcPlWhu8AcF9zFu9clPid5O/mWFrF
UFjzVyZ/J/np352sE750l2zGbdRk/viPGd/913lSMaXjlbzuqLXfl7nMv10tvSDtt9W06xuo1ur3
lkl7dXVWWZO4nW71WgPQGwEHAAwPxTDNDnvrOjo7v2ioFwBwe7nKN3mrzTupNvuG/ZPtq1/78Hh5
rdI4ed4zTyxanmxUD/CtHDsA9ya6qADA8FCOuls+Ueuczha3WwAA7mUN5vxKKcyOWPHqliVG5Y1e
qdQmpCwSl8YlaJQCAO5lBBwAMDxGjbor2sS529oufukQAIB7nNvplLLsAJ0u5KaxhTYuOS1OAMA9
j4ADAIbHXdLl71yDvVMAuFc1WT4x5eSfKimzWCyOJiEU2hBD9OSlK55KDFdde1Vr9Xvfy/i9Wb/o
7VfmNZp27Mk/WWypdymCjDELVyx7OiGwT33YefbE7p3HCkyVNS5NRNzEGc88Ncv/ZhtSd2bD85k5
ds/Dqm0Zs7Z1Px2xYu2WJeE9lt9Qvn/f7sOlJeW1TUrN+Lj4tFWpifq+9XGXteJo9rHjxVXl5lqX
zhAbN3H6zOTkhLCb9bdw2U58tGNXfsnZ2gtSVV9avkEfFZ+UkhofG9xnFTfbjNZLJ3OPHc+vLDlr
tdma3UKh0oVExc9NW5FkHNNjMdb8lYuzTmsTf/XWUyJ/315pgWaH0hAxLT554ZKkqGAxTOXysJfl
791/4mRxVZXNPc4YIZVrYWp8VHe5XOWbMv5lT/d4G8dfezH5Nc+D8c+8mvVSv005XObfZnx3lzVi
8dot3w9X3uzYuapP7XjnUEGxtcbeLAUoQdJejZ4yIzUxeULg9bbWWbYz/Xsf1RhTf/f2XGOPk8dZ
/G7aD/Lscct2ZCbrvM/bP9mydI1JJKVlvag/uXNfjqmqQipg1MRpc+YunR2pvfbeppI3Mv71gCPy
xVfXxll2v3NMOodrXAERcTEpz8x9MiHsK8VsMn+Sd/CI59KosSvGx02MjZ+SMvvqHuuzQOvencc8
+9YuJq1au2FB2A0TIrflkz/u2FNUUmZ1qvVRcZPnLZmbPEHVdxd7j3VecWW5dEroDFHSdqb287Kb
XWsuS3Zm2uZKpbR/1ifpeq/Bsj8zLbNSGZ+WtS5Jd9MrFLhfEXAAwPDoEL7ndLc6W+lPDdy7Gq0H
t23fa5Nq8hqdMcBpr71gr63K/+hVU+XC36xKj+tT/2w2Z29Nz62sF4ognUZhc9Sbi36/ylr/1qvp
cdfqXfZP3l25Jq9GKMZFTU4JVzirq3asWl84U3+TjxJ1yPQlT7gO5+WZ3aqo+FnRGs+TSkVEXI9O
EE5rzrrX80y1UvQwThvQZHfUmD569QeOb3LEYAAAEABJREFU199KT9RfW5Ltk3czXsur8qzPEyuo
7ZbCI9JPXs7iVRu+H3n9LMBlObx15bqieiFUhojp8Xq1cNiqLcd27XJOiIl9vEeNdQCb4bIU7cj8
0KzWG6TAyNhst9TW26yFB7IKTRWvv/XdnlvbtcCD614/XqaIjJ+YPMFtKyvN25OVl3/m9bfSeoYm
Qy2XJ20p2Lxp7QGLp6uhMmCcLsBursyTfvYcmrfmpfTHpdq4UvdYyiJhNucXFNrEuPjEREOAtJbx
j4UMqAfKDY+d82zO2h/sKnQKodVPSorRqd32amv5kWyz0jDtR4EDHeLjZlzWUxtfLi106qfGTU6J
ri03lR7MLC0wLdv4WrKhV9Xd7TTtW72tyKabOC0p3mi3lJgKtppMx1e8snZJj/FGGqs/WJf5Zr63
9aJaOsrumuIi6efg/jM//U1acs/ATVpgsWeB0nFR6fTjDQqtUnHDLW0279z0Qb5FGxczbaZBujqO
5354Or+0Yt2q9ISrl5t0KmatXme64HksXWshrivHeu8zL6x96VHtldcN4FpTGpKSp71Tedx0rKA6
/umeW95qLThc6RaaxPkxpBvADRBwAMDw6OjwccuJljb3ly4GYQfuaWP0837+m6UTQq9V7VovlezJ
ythW+cFvTfPeSuldOXQU5rqnrnhl9ZJITxWr8fzRzMxf51o/eMc0L/NKNbLuVNZmqcalmb5qVcaC
ruqUy7x/0+rM0puMVOwflpiaqrWW5pmtusfmpvVqtXGFsyqvLGLhulfSHgtVeuu0W17ZdNBs2pGb
Mu3KmBGu6vyN66QUQJ+yJi1tptF7A99lL/5ow8+yC3dlZSWsXRmn6n8DGqsO7pTSDcOit19Ji772
GlfdeZsIGOxmKHUxK9/9rTG853LMRzdvfTO3IGt/cuz3e4/d6aw6fnbiC2+/9HTX/fnW80fXrf91
rmnjtilRP0/Q3mK5pGQkd/sGKd1Q6lNWvZA+J1ztXcWxzVulJw9mbo+YsOrJcKW3y0nMMVuRFHAY
Z6emP37dthX9uNGxayjZeajQqZj04qsbUns839pgsYlhHL/DbS4qifr2v731bKy32YvnoLy86WD+
ri1HJq7t3Z6ixlQ0fv5LWS9O6W4AUvzHjJc/PP3O9g/iXnmu+7g3lbyzVUo3VHHfXr1qbndTpsZq
aY/94ohp4+ZI47peoUlNftG4mct+tyq5V9uc63IU5osZa9auntO1VU3m7E0rN1fu3bxv+oTnuzf+
bN6GTCndUEQ+80LGiq7tbDLv356RaarYk7Ulbm3GY96jM8BrTT9xXlLI8SNVOYcts3qceM7yYznl
Qugmz4sbzLEG7j/MogIAw8Pd3iZ8p9XlqrvcPGLECAHgXqYy9Ew3JP6hsc8sWxqlcJtPlNj6troY
N/uF7nRDMiYsefncSUrhPnvG7Ox6ymXJzzlmE6r4p9JnX63NKo2zFy+NV4hhEDD9xRfSvbGCZ7n6
KUuXTJZqnxaTxdYdxjaVZO+TqtORK15YOcd4pXuCVHt/YuWKGIWoLdhfab/esl3Ndk8rg5AIba+k
QBkcZujbP+Wmm+HZOT3TDe9yjE+ueGqqWqoPn7I09lm3InL54iev9j7wD0tekSq9sl7amWddt1ou
KbHKrWwSYvz8Zd3pRvcqlj1t9IY1ptrb2E6v1W33dEvRGAy9G4P4BxrCA4d1gFL90y/Njb3Sqcdz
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
a5YlX5lIR6mfnLZicvm6otPbXl/6SUxsuEbYqjyrlvKaZ5YtutIhZdDXmr836sovuCDtmfhrw4u6
7OaC/NILSvf05XMFgK8g4ACAYTVCXHI2jVOrlXj/QTwAABAASURBVLdhOpUvL1/+or6+g4YbwP1K
PSFlw9shO7btO2qyFOZKkUZA5OzFaUtibJtfPz3EXipC99jzW96N3L0zp8BUVZgvVa8nLlyTOk+b
v/rmAYdUZ0tcueb8hnUfnTaX5plLpWcixiQkRwcOpomB0rjgpS3heTveySkoLs3xLkQq1/i4yfOW
JC+cfd0qtXR/O22VO890pqTYdNAkPaFQ6UImzZw8b/nc5PDBzvehNMx5YYs+L+u3OSfLKz39fdT6
GStSlyaJ3T/oP+BYuD5t3v5dWXsqj5uFShcxPSl50ZKk3k0Phlgur8DEVa/+24RdWTuLKkymKu9T
QcbJC1csfjohdLiGIL3OsdOnvLhM5Et7tTJnj2dGGIU6xBAXP2Nx6k1XrX1s2cZ1mo2bPyq0Ndfb
hEIXs+jF1HnKnJUmi72ftSdlrE/J2Zb9fn5RjVBIecq0OXOXzo7U9k2mFNrHl63+fuWOTfvy8os8
rUjiY1KemftkQu9mLMGPrnzr1Uk79+0+UnQ6N+901zt1htjZ356xIOXWIqGA2O+/lG49tGVbgefq
UOs959iSuck9R7HtOn/U+7a8k3e8vDSvvGvtESlLUtMWRPYcFmSw15p2wpQobcEFe0ji7JjbMLwI
cG8a0WQ7J+QjOfE7YviMHDHikfFhf7X4Zg98bXyY5Zyt3Rf95x8a96C9wXG51Qd3gEO1QS6329F4
yz1tB08zRq1UKC7Z68Ud98Bo/yDN2PMXLok7btSoUeP14z7/4rzwhb8xPPxZzbnOzk5xx0mlvlhn
b3XdnsHbb+jBEO3ly62ulta/efDBUSOHrRtgW0eHzeFoaL5RdSNIM2bkyJF19Q5xx6kCHhirVlkv
1oo7TuHnpx8XIn2cCl8wPjLe/HmN8AVDmN568ZK7zQcT6OhCgxubmpuaLwtZOVbwBwHcImv+ysVZ
p7WJv3r7u8PUkuK+Y/9ky9I1JpGUlrU+6YZzgjSVvJHxrwcckS+u3ZgaNlyxjrxI+yptjane+O1/
f+vZKAbgAAbmfm/BIVUGpIqQ8AWp5hmme1D4ou4n1fOlOliHL7IVPz8/qborVYTEHSft8BEjRoz2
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
BklEQVQDAB7xJLCIKwAPAAAAAElFTkSuQmCC
```

## File: `reference/1440x900-scene.png`
SHA-256: `110b296b0d4bf642b44a54d102e697e0fa22f7413b99c6c6adab9964d5cc2bec`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdCVzUdf7H8S8wBwwz
XMN9CHiACprhkaKJmqalVnaX27GtW5sdW9uW5Wb/NtuuXbfaNncrt6y2cysrszI1jxTMgzwgBVRA
bmS4hmsO4P9DyhAQmWGA3+Dr+ZiHMr/5zcxvfvP7zczv/ft+P1/FBUMvEgAAAAAAAM7MVQAAAAAA
ADg5Ag4AAAAAAOD0CDgAAAAAAIDTI+AAAAAAAABOj4ADAAAAAAA4PQIOAAAAAADg9Ag4AAAAAACA
0yPgAAAAAAAATo+AAwAAAAAAOD0CDgAAAAAA4PQIOAAAAAAAgNMj4AAAAAAAAE6PgAMAAAAAADg9
Ag4AAAAAAOD0CDgAAAAAAIDTI+AAAAAAAABOj4ADAAAAAAA4PQIOAAAAAADg9Ag4AAAAAACA0yPg
AAAAAAAATo+AAwAAAAAAOD0CDgAAAAAA4PQIOAAAAAAAgNMj4AAAAAAAAE6PgAMAAAAAADg9Ag4A
AAAAAOD0CDgAAAAAAIDTI+AAAAAAAABOj4ADAAAAAAA4PQIOAAAAAADg9Ag4AAAAAACA0yPgAAAA
AAAATo+AAwAAAAAAOD0CDgAAAAAA4PQIOAAAAAAAgNMj4AAAAAAAAE6PgAMAAAAAADg9Ag4AAAAA
AOD0CDgAAAAAAIDTI+AAAAAAAABOj4ADAAAAAAA4PQIOAAAAAADg9Ag4AAAAAACA0yPgAAAAAAAA
To+AAwAAAAAAOD0CDgAAAAAA4PQIOAAAAAAAgNMj4AAAAAAAAE6PgAMAAAAAADg9Ag4AAAAAAOD0
CDgAAAAAAIDTI+AAAAAAAABOj4ADAAAAAAA4PQIOAAAAAADg9Ag4AAAAAACA0yPgAAAAAAAATo+A
AwAAAAAAOD0CDgAAAAAA4PQIOAAAAAAAgNMj4AAAAAAAAE6PgAMAAAAAADg9Ag4AAAAAAOD0CDgA
AAAAAIDTI+AAAAAAAABOj4ADAAAAAAA4PQIOAAAAAADg9Ag4AAAAAACA0yPgAAAAAAAATo+AAwAA
AAAAOD0CDgAAAAAA4PQIOAAAAAAAgNMj4AAAAAAAAE6PgAMAAAAAADg9Ag4AAAAAAOD0CDgAAAAA
AIDTI+AAAAAAAABOj4ADAAAAAAA4PQIOAAAAAADg9Ag4AAAAAACA0yPgAAAAAAAATo+AAwAAAAAA
OD0CDgAAAAAA4PQIOAAAEAAAAHB2BBwAAAAAAMDpEXAAAAAAAACnR8ABAAAAAACcHgEHAAAAAABw
egQcAAAAAADA6RFwAAAAAAAAp0fAAQAAAAAAnB4BBwAAAAAAcHoEHAAAAAAAwOkRcAAAAAAAAKdH
wAEAAAAAAJweAQcAAAAAAHB6BBwAAAAAAMDpEXAAAAAAAACnR8ABAAAAAACcHgEHAAAAAABwegQc
AAAAAADA6RFwAAAAAAAAp0fAAQAAAAAAnB4BBwAAAAAAcHoEHAAAAAAAwOkRcAAAAAAAAKdHwAEA
AAAAAJweAQcAAAAAAHB6BBwAAAAAAMDpEXAAAAAAAACnR8ABAAAAAACcHgEHAAAAAABwegQcAAAA
AADA6RFwAAAAAAAAp0fAAQAAAAAAnB4BBwAAAAAAcHoEHAAAAAAAwOkRcAAAAAAAAKdHwAEAAAAA
AJweAQcAAAAAAHB6BBwAAAAAAMDpEXAAAAAAAACnR8ABAAAAAACcHgEHAAAAAABwegQcAAAAAADA
6RFwAAAAAAAAp0fAAQAAAAAAnB4BBwAAAAAAcHoEHAAAAAAAwOkRcAAAAAAAAKdHwAEAAAAAAJwe
AQcAAAAAAHB6BBwAAAAAAMDpEXAAAAAAAACnR8ABAAAAAACcHgEHAAAAAABwegQcAAAAAADA6RFw
AAAAAAAAp0fAAQAAAAAAnB4BBwAAAAAAcHoEHAAAAAAAwOkRcAAAAAAAAKdHwAEAAAAAAJweAQcA
AAAAAHB6BBwAAAAAAMDpEXAAAAAAAACnR8ABAAAAAACcHgEHAAAAAABwegQcAAAAAADA6RFwAAAA
AAAAp0fAAQAAAAAAnB4BBwAAAAAAcHoEHAAAAAAAwOkRcAAAAAAAAKdHwAEAAAAAAJweAQcAAAAA
AHB6BBwAAAAAAMDpEXAAAAAAAACnR8ABAAAAAACcHgEHAAAAAABwegQcAAAAAADA6RFwAAAAAAAA
p0fAAQAAAAAAnB4BBwAAAAAAcHoEHAAAAAAAwOkRcAAAAAAAAKdHwAEAAAAAAJweAQcAAAAAAHB6
BBwAAAAAAMDpEXAAAAAAAACnR8ABAAAAAACcHgEHAAAAAABwegQcAAAAAADA6RFwAAAAAAAAp0fA
AQAAAAAAnB4BBwAAAAAAcHoEHAAAAAAAwOkRcAAAAAAAAKdHwAEAAAAAAJweAQcAAAAAAHB6BBwA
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
sz8uuaHtxEmJcZ2O/CqFLM89/VNOZKo3r379q0vnXhAYdFrI4qZwm33JBaJ7pChkxbPvO6rOZauC
/LLL5z4shUfz5k1qV/ZFEh4eKF268zhSGLfypTXSRitk5oP3vi0sLJNCjYiIX16IFHWddRCf6qra
jz/a+spKxzeWmXR6+VL6pwCArFx75YhfXT/K1ns1NTU98/eUHcl5wqGUbq5SuuGt6Va/UYcYEqgf
Myhk33EHd7EBgHPEwAw4Tvn6y13SxctbO33GmPEXjJg0aaTnmStUV1XWZBzOO3DgyPovd+Xl9bTs
dn7+iSV//NeEiSPv+N38uG6M21qYf+KzNdvfXP21sMu+1Kx7Fr/wu8WXSy+zi9kO7D/6ztvfbN28
Tzitjz7cYjJb7v391TqvM76VZrNl/Zffr3pt3amyKVLm9e+XP5UuU6eNSZo2ZtTowe0GrOmCyWTZ
l5r5wfubpdxK9ILKipr/vPqFdLkwaXTi5FFjx8V2f9nEyWjjv6u/+XTNd0Kuvtt6QLosvPniS+dO
HDL07GP0Zh4+/vVX35+pG0sPjUkYFhoecOpqXW0D/VMAQD4unx9z603n2Xov6eTNihe/d3i6Ibls
zMhwP2/Rt66ZMPpAXnET1a8BwHYuFwy9SJxLQkL1oaF6/wDf4GA/nc6jtrahurq2qrI293hJVobj
vxdPkY5d46WD6ogg6dx1aKi/u4e6sOBESUl5fl5ZRsbx3d8fclTRBOn4beKkuLi4qIBAHx8frY+v
rqigrLCoPDu7UDrmP3igVwY37XueWo8rr5oaM3xQYKCPv97b10/X3Nx07Fjx0az87Oyi7d8dKMgv
6/oRfH11548dNnhIaEREYEiov6+vVqfTSBez2Wo01lZU1EjvzrGjRRkZeSk70vq4C0N4eMDoMUMj
o4PCwgKCg329vVuWTXorpahF2mJra+trjHW5OSWHfsxJT8tJO+hM72lcfPT8yyePHBkpvSKNp7u3
j7a6qraoyCBt/3nHS9LTc3Z9f8ixHVLaefDhG9p2ttq+7cAf739ZoHeEBgU0mMzllVVCZqLCQ8sq
KmtqHdkaq+dcXFyGRkXk5heZLRYhJ2qValBYcFb2cSEzOk9PPx+v3ALZnejW+3qrlMqi0jIhMyGB
/tIJAIP8dsnIsBDpg8JYWzd3ztC77hgnbCSlGy+8vGvDpmzhaInxsTeP793ComfyXsq+rYc7/36X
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
nRPV8ud1b6dcJ0zHXr59xdtpVm3MuMUPLJg1qmVRjdnHNrz6zspvSn7+GaWInDb/vrsnJUSffOSD
+97624dr0uqFNvqh1Q9f2VLcfeEHKQul/4zJqxc9kJLbITRRhcRcd8+CKxMjQnRKU2Fe6t5tb7+0
LfXnVirqqHH3PTBnVmKE1ly8c/U7z76bWW7+ae0tumpcwtiIKH+NyViWe3DPWyvWbvzpFXlMffzR
5yblv7y6KunG8fFSXmM87b4ta+OqhctuHx/jbyk6mP7Juym6W++8zvzJotu/bc10WhbpgWuvHxeh
1wlTWd621auffS+/9fVqo+IW3D7vysTBITqLsbA4bW/yB69s21lkdcQm0a33qCO/ixe9/Xj0zqVP
Lt/SstrvW/3AXMOmVZnhC+bHRumURgc9CwCglVJ+Y5e6urpeOiZ29Xd7hSMEyqkDjmTC4EEDKeAI
0OmcIt0QLRVenC/gkJyorv3zmg2XnR83OSbKzdWeNhEmi/XbH4+sP5jZYOm7H0g6D1kPzdvY1PTR
7oMCgL3cwv0GCyfRWFedm6eIS4yq/+6DZ//57dffpHz7fV6x2XviFUljhw6ePEqb+92WNdsrfMZM
mDMzqHRL6uHKli5wfmMXvPDSlRNUeRs/Xr9mU7FqaMI1141227d79+mHyqLRYjh69Jg5eOIo9YE3
Vj//3x3rvztSLCLmXDF6ROxgbc6m55a8+cb6Q+k5NZFX3fvSn8bqCw9+vnrDugxL+NTpC6doM787
mNtyXK6Iu6GLW39hNp44llasGjU6vCx5xXNrPl+7e09mpTl03OMrf3uJT/G2j7/8aFNx49DR865L
CMnZv+NofaMQIdOuf2nFzPDSnx95bOKVl4UbklMPF9Xn5xkCx4wOaX2or77f+N2RrCJTu/JGqpC4
JS/dv3CUKW3Tpnff/T61RhkeG1i/90C6wS1y2tRZ50clTIhwOfb9R58eqgmKmzV/TODR73cclR5E
ETh20qyRTVnJOz7/6lBRo3dk4sS5Y90ObJGeVnpU5cn7RowIqd78r9WPv7DtmG7Edb++IPTontb7
Rs679aXHJmqOfv/R29t2VwbOuHXO1EHuojT987XZ5Y0/L9JIy+FNX7/18QGDbvCs66aPMaZvTas2
62Pue+n+W6JKN3y6/qMPt23YlVvvozVnZh+rbOrxJtHd96iFm/a8K5ISGg+1LrDHkIQrp/nmb9rW
klOofFueJS40ynhw9XNvvvBuuhg19earI+15FmCA0mk9rY2N9Q2y+9Xu46Wra/h/9u4Fyu66MPT9
f/Zz3nnMkEweJAEhQAlHRFSgFjmmCj1UW9FVe/Bey3X12FWqPXq9ty69q3fZdXqtPW1PvWqxerle
iregXtBWpCAaLw8hUUgIJBEygWTymkcye96zZ/Zr5uxJAEEFksyemf8vfD5rloZMZuY/e+//3vv/
/f/+v99ksVSK4qSurm7p4kXDI2PVd7dRnKSSyUWtzQNDw9G8a2tuemv8li9dubj10b2HxosvO/ay
saE+mUyOncAMBddcdN7iphiNUmnIpH/y7P58cb53jeouWX2iqO0u2d7c3LFocRSI6anp4YkTHTtc
fXRVb7EF2SV/WbFc2XGo97F9h5Y2NZzUjDmVqelH9nT946bNTx7sLc/xk15DfX0qlRx9fpc854y2
i2OwPPPL2bTrmW1dh6MFtai1ZbJQKBTj9SpZ1VZ9lRwbq9RkGd7aSSYTx3bJkYh4COoSlbHczp2H
Boql5q59W+7f99xx4vHRncWDN3/iC9/snGkWD+wu3/R3l7/j8ra7u/qKzcvf8eGN64s7//qjX/7O
sc/efV/nJ2/54/fccPHdO35hjEN5oLNz847cWKG1Z+euB49dopJZf+wz3Zv/61/96NhIh5HMuks/
dsN5mR3fvvEj3981swWbf7B55KYvbvzg1Zu23NIXrbv4gy//2eJLf5dtj+y97MOlaHTftvt3HduS
hss++q7LWp4bylH97+/ctT331U+854YrNzzynW3R6t+84Yql+zZ98qPf2jKzJZvvvu/g57/6/g9e
f94Dn9m1f8fe/aOly37+rX5Zw4br3/ObK3u/8YnPfX7zsVfQ723+5nOfOr5eWn7bF7/w59+bGX1w
9yO9mVtuvOSd69vuf6ynWN7/vds+/r3nv82dP1p61R/835+99Nr1927b/MIr8fCDX/rnm+6f2avv
/up3Lnzjn77t+NdmOq69/uLm3fd+/CPf2Xb81tj6ezd9aeOKF2/SWcM/+NRf/5f7jg2oueuJXZ/9
5J9dv/GS+/5pS1vH+vbSzlu+9flbDj33C90X1eQhcRL30YkY7bz57+66e2ZcRu7WL2667KvXzMlP
AXhNSiXjOBV6IpG4+t+d+/WHH49mbVlrUxQz569YdnS0KwrcksamgOpGdKxZRCE7MjL25R9tOX91
xxXrz3pd26K25pddF6br6MCe3v49ff2dvbnJBarMLQ3xXZd3vFC8e/tTETALp8kcHIWuXdueH/w/
1lU92r9y/bpFmagvrmfM5QAAEABJREFUWnne2y5K5+5/cMvzny3m9j6wdfg3L7/w3LbN+3tO6Jv3
bN3e+fx1HG3r33RJe37XVx/b8/x5+LHdj27r2njt5eetuK2v+Iqf3f/Kx7XNbZdc1Jbt3v7CLxKN
HXxwa+7333vhhevu2lk8+/L16YH7dr2wJcWuXZu7Sn+y4cJ1bbsGXvX8aHPbZW/syHZv+sGOlzk/
MHpwy87nrq0o5np3duWvXNm2NBP1FKNM2+prb3jXe65av3Zl4/ND+vIrVjZmoonnfqHR3m1dzzfL
0dz+XKl5ZVtzJsqsPPuSdemeu3Z1Pn9rDHRu39a98doXb9K+B7+z9fnLhYq5bffvK15x9mXrGx7s
7O3sj6674Yb/0vbg3Xc9uqVz4mSjwMs9JFpmcx/9ip+yu7P7hYdWb89oei5+CsBrU2xnXXzT2Wd+
c8sTxcqsTjsnE3WN2dgtn3HBymUPdXZFIcukUisWh1Q3opmH+umwXsahwZEfde7/2qHulYtb21sb
mzPZxmy6PjNzIm10otA7NLL36GApBufeG+vju2zNXdt2zefVOnBaOj0CR6lYePEBcGnmz9lji25l
GpqzUdvVN37n6pd+RSHXcqLX35VGR18YZZrKtDVkosZLPv3ZBz/90n+1u/r3qeiVPvtqso1tM1Nj
5MaKL97MfCHbuKIlnRltaK5uSX/+RZ8sj42WohWtM0vDvmrg+FXf/CUKE6M//yblmX+VOVbfM23v
+NSffvKKic33Pbjltt791e1Z+aY/+fDF1bcPL/7aF183evxrqxuVyVR/69JYz4u2uZCf2ebnN6m5
JR2t3HjTfRtfuinDLdW/z3V+/qNf6Pno733w+g+87foP5HZv/8Gdm75zV+cJp4GXe0i88j14sqo/
pfziLZqbnwLwGlWZitc45BdUD6EvXN3x+P7uaBaas3GcCOD8lcuikNVF0ZqlbYm4rgj7cspxfaif
mu6hke4YD9cvx+wChxf0DY/OwxK5cNo7zVdRKY5NjI1GuR3f/vs7D73k0LgwvOdk3pY8/7XlYm5k
LMrvue2fb936kqEQxdHenmK55ZU++2o/o5AfHY2ybR1tmej5w/h0y4rWbKH6K5SKxerhenpFe+PP
D48zDSva0lExP3Yix/yFfG60lG1re9E3PyGZleuvvXRRz103//lfPTcOY+lVF0cn9pbs+DY3r5jZ
5ud+5vGokXtuk2ZiR/f2v//i5pfeOKWeHTMvisWezq9/+i+//unU2svfdO27rnzPp/94feZzH7t9
ltd3vPI9GNXI/PwUgNPcRPyuAH/BJetWzTJwZFJxvACnMZtZ176kq38wCtOy1kX16XQUmnL5tAoc
MTc4Pucr0Z6ab2zZHgGzFlzgyBeqx9gnfM6j2L37gd35G9d1RLs3PdhTgxFfuR3bd/a/acO6dM8X
H/vltV2Lr/jZV9vWkZ1dw9HVF155XsO240fFbWdeeUV7lHtkZ0+5GPV2dkcb3njphrZdDx4LBM3r
LrxsXXp0676e0WhmmEn1x2VTLzs6YCy3ZWvv+9974ZUXvXjujBNRKhRKP59kKNO64ar1K6LoRC7u
KXbv3dZVev9FF65v7jw2B0e0dP3Fl6yMngscY70PPNL7/us7Vozu/eYrbVJ5/+bNN/dE515xw7rz
2pujvoFf/Acn95DIzeY+OmHz81MATm+jk7V6Ak1kVrW3nd+WOLCve89kTS4GeP2aFclEYjYzwibq
ahA4ku3tyy45s/WMVFQoTvQeHX76yEh/eZa/4AUrlwUaOBozmfbmGK28e+JKMZta+PQ2lH/1CYDn
36ade57qPhoBsxZY4Cj25/b3R5dcvvHad1ZP+5dyu/fuGn3lL+i7+4v3vuNL1/3l7We+465HtuzI
jbZ0XH7VxeeObvrzzzx2ClMhFHu23/zV7Z//9A0333bp3d97Ylf3cLTyvCuvWp/5/i2fvP3Qq3z2
Vb71yJbb7t12xfvf86kP9Hy1+ts1rP3td127cnjz3957bH7Tvd+85dHL/+KKj3+qt+V7h0YzbW+7
4V3ri7tvvWX7zG+RmdjfNZy96or3vCu3JVcu9h/ctvMX1sGd2Hnbd354+R///mf+OPrqpm2j6RUX
XXjZRektn73lm52vuFHdB7d0lT5+1TXvuOuWu3OtV97wgY+/q736QhydiLHeu2/bfu1fbPyzTw/f
fN/MhK/X3nD5ip9/urzn9m/dfcWf/v6X/mLD9zf/4JG9ueKi9Ve9/rKVuZs/ddu2lVf/109cPLrj
0Qe39o1GDRveec0lLcPbHuv95RVITvYhMav76IS92k85trzuOydu/ejnbtrqSkuAX228UItn5Uzj
0isuWLVhUTKKppaMD+4/kK/Jd02lNqxa/sTBE5vN61eZ5WQEdS2tS9/4uo4NS9JRVBkZryxpW9rR
tnTDmf3ff/zwvuJsGsd5K86458ndUWgSdXVnLm2rC+3ilONKFW8G5s/g2Emd6psPXUcH73xsZwTU
QmgjOMb23fpX32r76NV/+FdvaolKO7/4uRvveLWv2Pn9j304d+Mn3vW2977/bdfPXJzSuXX73fft
O9UrBcp77vy/bsy962MfvvwdH91wXXRsis37H/n21uMzdL7yZ191U3/0Zx8eufET7/nDz7ypJVsa
3bf37k/ddNN9fceO6sv7v3fLx8ZyH/vIxj/7u0XZKN+z49G//si3vrPz2HN0NY585bZbm99z7Sdu
vC4bjT5yyx9+4hfWiKkecu/6649+oesTH/jDT9/4+9Xt6u/t6dzeM1p+fhWVl1EtRH91y4pPXHfj
7Z//ZPXG27f9m3+76bKPXh6d2G01s83ZD/z5h6/7y6urP2V42x33Pph912WjE8c7RXFmoo3P7fno
733wqo0fv/qaYxen7Np812N7clEx29uVS19yxTUfe9+ilkK+p3PXNz917633/6qb8aQfErO6j07Y
/PwUgNNc9+DwyiWLolOWaV727jes7EhXjuZGsotbO1Ys7ejOH6jNweQb1q2cTeAozO6qhETj4vbz
l0SHD3Y99OxQ/1T1Lxpef9E5v9HW/uYzhw4/OzaLF5uVS1qjAC1vaU3PwVokqVVnvfsPrrrqkrbS
vqe++0/3P7xzfC5SxGTMVq0+vQ3m4xU48oXiP/5o89RpMdEsxEHdW87ZGMG8aN7w9s9/6brMHZ+7
8UuHxiLgNLdy+RmTheLA0HAUM+tWr+wfHBobj9co5eqZ53PWnbn/UE8xZoc62UxmzaqOPfsORAvh
Q1de+ubXrYlOWTKz6PILllb2H/7pSN35F63/922Vzic7N/XXZMaDiWLxf7n93375KpW2JYsy6XTP
kf5X/vJkIvEPf/C70SlrbF68KjG2d+Tnv0vj0jXvu3hp4/DhOx4/2j+rSx4+8k//Up7HiybWrlpR
faIYncUuWb0xz+tYUfO5RVOrLvjQZ37nzcurf5wcHkstap7c+U/f/tqd3bWdP7NUqezuPYlSVn10
rV294pl9B+J2QNzc1Ni+ZHHXoVnNTTMXli5eVJ/NdPf9/AKQL/yP786k4nKW9wv3Pfyzw31RnKxZ
tWJoeGRkbDyKmXPXrTnQ01soxOt0YTqdqr6veKbr4OmxHNJp4DSfZJSFlVl34fvfu3xgR9/MFCHN
y99x/XUbot1/fV+vugHAiTg8OLtAVikO//iJ49+i7sDhsfG2RWtXtLYMDAzV4Oi9oZp+2hbtO3qK
01VUy0j1nO2pH5Pnx4b2vPRvCpOThUrUWINfbeXilgMDsUuTr6C9uXkOVk5Jrtl46RuWlw/c869f
vXVPbzF74R9c/5E/+J33Hrr16z+p5TiOkYk4TglxenumN/drq5dHMfDIMwfiVjcgdAIHc6kQtV10
zZ9c/9zo4tzuR//hU9+6u9OFpgCckEO5mp0snx4dGjgwseiCpW1n1w9uy9fkRNvKxa2nHDiqJgrF
pvqaLRZbt2Rxa2syGhyZGJlt41jWGlLgqKaNtuaWqFbS2TMvueBN59WP7Ovuz6RKhx7/5u17emfO
ZBd23bHpp2+5/g3XnH3Pth29tRtoNTIZ00U9TmOPdR2OQ+B4urf/np3PREBNCRzMoWLPrs/f8Gef
jwDgVByq5SVO5bGnj0xesLbp3BVNO2c1S8ULVi2dxfwgM0e2hdoFjkTDuasas6Wxp3vGZ/2rLWtt
isLR3txSq+EbrRsu/dB//s0Nzx/5lsbK0dCBn0+tXirnS1Hj8mWLMlGtAsfU1FS+UIiYX9v3H/4f
rnhDIrGQU9LuPNj77R2dLmmAmovjGuwAAFXD+cnxyZod/lWO9g30VqIzli1dVZsTPKtnFziODNfs
ks269o6ODS3R0f3dT9VgcEprY30UiGPDN2qzNGxq8VnvvrFaN8o9W+7/2qe//D9/8Gtf/0kuWn3R
de9d2TDz+eSZb3/rm1dHpfHhfO1mABjK5x3izr98sfR095Fo4TzVfeTLMxOLRkDNGcEBAMTXwYHh
81cui2qimB9+amh5R1vLBUszB44UZz3V6KrFs1pw5MhojebwS2YWXbK2NTl69MfdtVoENwpEa0Nj
MlGb03WLLrqo2i+Gt9z9D3/z1PEBGo/cfHfHWR/8D+/74H/bmBsuNrUvr4+Kffff8VRPjYZvTE9P
Hx0bjVgIW7sOLdRVKnt6+//hh49U5A2YG0ZwAADxtbvnaFQzU8WZqUaj9KpVLUtq8BaoqT67eBaD
HY6M1GYER7LjzOVnNxT3PNvXW5tZrrKp2q+3OkdaajeJSTpdzTqTvdu6+1/oF+PDu3YPD+/dcf+W
vtz48IEdO77xmW99o3YzjA7l86VKLVb04eRt399TKC3ArHB7j+S+cN/D5cr8rVIErzVGcAAA8bV1
3+HfeeOFUY08P9Voa/v57ZXRRUvPXxrt2bV/29gpH2WuWrxoKH+Kk0TWJnBkmtsuX9mQ79n304Fy
jQ6WQwoc2ZpdTdO/70DP2Pq285Y2bhoeOd440vUdq5saM5Pbb930zVqvmDkzfGO0tgvOchLGi8U7
fvrkB379kmge7ent/9IPHla1YE4ZwQEAxNeR0bGDuaGoZsoTe4eKUbLh4g3rfuPMplS+MDqrU6lL
WxqjU3WoBiuVJBovOHd5x9TwT/eNjEbJluaW81euuOrCs65alp1Fo8ikwzgB1pTJJhI1eytb3rfj
uw/lFm289kPXHJt0I9104X+89r0X1ecPdffXbtKNFwxPTBQd6C6ohzq7qsUhmhfVnnXPk7v//t6H
CmV3OswtIzgAgFjbuu/wmW2Lo9lKZNas7HjzmYs7GhJRYbyzN/fEwcG+4iyvg2/JZqJTNV4oVtvN
bH61uvaVK9+8JFmeyLz+9b92VdMLXaLSO5nOHinko1MUyOQALQ21nQy1sOvmO7/e9P4P/acP/rf3
5YajRe1LUtFg59dv78zVblHY4wzfiIlbHnrsL657Zyo5t2d8q3v61x54dNfhvgiYewIHABBrP917
8Hcvnf1VKlNRtqUhmR96aE7LJ8EAABAASURBVHffUwOFGp2Tb8iko1l4uufobAJHIplIJqvv5jKZ
bH7iQM9Q7/B4/0i+d6w4u98ulOkPG1KzuvF/hdLAI//n13p3vvW9733DeUsmD2zZcc/tP350X+1P
uefGxgvlBZgAgl+QG8vf9fjP3nPphmjO7Ds68JUfbTnlC9mAkyVwAACxNjCe358bXNu2JJqd4p6n
du+JaiuVnNV0FU93H3nHhnOjU1Xp7+76xpHy6GRtr3UoVMI49k7NxVwhpcLeezf9zb2bojlTKJX6
Rmp41RWz8v0dnUubG992/tlRrU1PT/9w555/2bqzYr0UmEcCBwAQd4/tPTT7wDEX0qlZDW5/pq+/
MjV16gudVsqFodrHiIlirS/JmBuZZHjvY6empw8M5Bzwxsrtm7cfGR5735svqquri2rkqcN9335s
18EBJQvmm8ABAMTdw51d177+/PpMrS9JWGiFcmXfkYFzOtqjOBnOT0Sxl6irq+Hh6LzpHR5ycUoM
bfrZM4P5if/pykvTydkOC9p7ZODOR3c8eyQXAQtB4AAA4i5fLN3/9N5r/t15UcxMFGd7sPp079G4
BY6eoVqsXzvHUslg1rJ9wdjk5MB4rdebpUa2dR0+MjL222+44OI1K6NT8mxf7p4nnt5pMlFYUAIH
ABCAH+7a8/Zfe10mFa+3LrM/G/+TZw789sUXRHHSOzwaxV4ytOEbpUrl0OBARIwdGhj+x01bzmhp
eudF6y87Z82JjOaoTE0/e6T/8a7ubfsPD5tJFGJA4AAAAjA2Wfzx7q63X3hOFCeTs56u4ujo+J7e
/nPjNIijZyiAFUynpkOayKJcqXT1Hy1PTUXEXnWX/OdHHv//fvLEmvYlZ7UvPXvZ0uof2pobX/gH
ubH8kZGx/tGxA/1D2/Z3j9dqTSagFgQOACAM39/ZeeV5Z83J2hmnqiarPz7w9N74BI6hsYliufYL
o9ZcoVyenp4OYhqOytTUvv5+U2+EpViZeqYvV/2Ids38Z1M2s3JJ6+hksTeE/AevZbOa+hsAYN4M
5yc3P7s/ipMjtbiaY1vX4bHJQhQPPSMBXJ9y3GQpgNVepqanu2bqRhgL0/ByxgvFPb396gbEn8AB
AATjrm1PTRZjdCa8uxaBo3oM/OPOrigeeoeCCRwTpbhfGlC9Z/fn+uO/na8sk0w1ZzOLGhqWNjW1
N7csbmxqymYbUulUwnEEEDsuUQEAgjEyWbjz0Sc/8OuXRDEwOD5RrtRmVoUHnt579UXr43DBxZ6+
/igQMxOgNEWxNT09fSCXGy/EZWzOSakmjEX1DU2ZTDaTeeV/OZTPD+fzowXzawKxIHAAACF5qLPr
snPXvm5ZW7TQDg0MRTVSbSW7Dh/ZsHp5tKCK5cqOgz1RIOJ8iUp5aupArj9fDGnsRrWuNWfrWxsa
WxuyycSJznSzuLGx+lH9fSdKpcAWtgFOR4aWAQCBufWhreXKwk+E+cT+WraAux7fNb3QK4PsPNhb
qgSz0ke+VCzEsnFMFIvP9PUGVDfq0+lVS5ZcsGLl2vb2JU2NJ143XpBKJFqy2abpxBktrRHAwhE4
AIDA9I2M/fCpvdGCqsaIx/d3R7Wzv3/o4T1d0YLa1nU4CkrvcOwmfRwYG3v26JEgVoStPoZbsvXr
2tvPWbZ8SWNTohZzaixvbT2rvT0Vwuo2wGlJ4AAAwvP/P7U3NzYRLZxn+3LjtT5Ff+ejO/OFBTvt
X5maeuJgLZPNPBgtTORjM8nF1PT0wYFc93DNLlyaO3VR3dKmpvUdK9a2tzdn66OaasrWn7O8o+nV
Ju8AmAsCBwAQnqnp6Ls790QLp7bDN46bKJb+ZduuaIE8caAnoOtTXtAzMhzFwHih8OyRvuGJhYxu
J6haNNZ3dKxcvCSbmqvJ+FLJ5Nq29rn7/gAvR+AAAILUOzJ+06ZHphboWoC5CBxVDz6979DAwhyx
/3BBg9EpmygWe4cXsnGUK5VDgwN7jx4plGO0gPGvlEzUrV6ydF17ezp50rNsnKxEIrGmrS3hUhVg
fgkcAEConjzQ+/8+sj2ad9u6Dg+M56O58fWHt0bzbsfBnr1HB6Iw9Y+NHhldgMk4pqenB8bGOvt6
h/L5OCzx+8oW1Tecu6xjcWNjNF+yqfTqJQu/2hHwmlL3lnM2RgBQa2tWrUjU1ZXjd0qzPpstlavn
XBd+DY6XqKtrqM9OForTMZubsHoaNpvNTExMRjGTTCbTqdTksfkXrlq/9q2vOzOaL9VHzz88uHVk
8ldPlpFJpeoSdYXirFb3+I2zV1913rpovlQP1G96cOtAfmHu5YZju+Tsl8VprEtmE3M+MOEF5emp
/FR1o+d74ZtEoq4+k52YnDyJHzwdNSSS9fN447xYfqpcmF7Ip7XqE0X1eawQv0Vtspl0ddcrluL4
KlmuxS5Zc4319dX7sXJir5LzVhyrT/jVW2xishAtxDJYU9PTvUdzUyHMajxvXBoHwJyovvMvlCsj
Y2NRzHSc0T46nq8eHkRxUhfVrepYNjwyWopZEsqk0sval+aGYjHNwYtV3+m2tjQd37A7f/pkfaLu
0rNWR/Ni08+e7eo9+nKfXdTSnEqmBmZ3i/3rtuGGdPItZ89TtfnJvoPPdPdFC6TjjLaxfD4/64g2
EEXLmltaaj1l5i+bKBaHJifGi4UFGbVRPVyvb88ODI1Mn1hbqW7i8pbW+tTC1I2q+rpk7+DgAi6A
3NrcnEnPdpecC0sXL6qm9uHR2L1KLm9vq75IjsdvQpnGjvrqzVWM2eLQ1Sf8jjOqu+TwQq3zrW78
AoEDgDlRPatQPVafOacRM8fOmJXitmEzR0p10WT15FTM3rpNZaarGxbD+7H6nnJqavqFDfvaA4/W
p9MbVi+P5thQfuKux39WfvnJOBsb6qv35uxvsVsefLQ1m7lg1Zz/RqVy5c6f7FjAu7h6P1Yf9zXZ
gK6JyaVNzR2trck5mGOi+tQxPDHRPzY6uaA7aSU9dWyXPKERHMlE3dq29sZMNlo4ibq6bCI5mJ+r
S7peVUN9fTKZiOGTWGVqqlyuxHDDpmL5KnncZLFYKMRrME46XTn+KrlQgYNfYA4OACB41XfkX960
ecsz+6M59o3N28vzstRI9a3yl3+0ZR4mHL314a2jsTySOQXVtDSYH9/d1zcwPlbDg43KVOXo6Oju
vp5DgwOTMUuQryCTTL3ujOULWzeOW9LYFAHMi8BGcGzZ+pUIXurPP31zRC384PuPRgDBqp4OveWh
rc/25d7/lten5mZA/p0/3bH9QE80X4rlyhfve/iTv33V0ua5mhjy3554+tG9h6LTy9T0VPfQ0OD4
eFtzS3N9fSpxiufzpmYG7IwPj+fzxUJwZ2br0+mz2s9IJmJxLrMxm82kUsXYrzIDnAaM4AAATh8P
dXb93b0PDeVrf/X43Y8/9YNd872Q6vDE5P/x3R91HR2M5sC2rsPf3faz6DQ1USodGhx4uqd779Ej
R0dGJ05g2tdypVJtGbmxsf25/p8dPlzKJHLjY+MB1o3mbPasM5bFpG4ct2QeV28BXsvMwQEAnFb2
HR347L9u+k///rJzO9qjGvnBzj13bX8qWgjjheLf/Nv9H3zrG9/yujVR7ezvH/zaA6+JgXv5YrH6
0Tc6c7FPOplMJRKpZCKZSKUTieljUaM081Euxm/NiFPTmMmsXdoet2VrG9KZCGDuBRY4LnvjH0UA
AK9oZLL4d/c8+BvnnXXdpRc2ZGZ7ZPXQ7n13ProjWjiVqen/58HHDg+MXPemDVEtHMwNfeG+h8uv
vbn3j7WMSjQzmOM0mXbkF2SSqbVtbXWJeNWNaCZwpCOAuWcEBwBweqqGiScP9PzuGy+8/Ny10Sk5
PDj8r1t3PXmwN4qB+3Z2HsgN/tHbL2vInPqx4tTU1A92PvOvj++amjLh/+kmUVe3rr09mViwFWFf
QXJm7EyyPHWaDJMBYkvgAABOW8MTk//0463/snXXr61adtWvvW5t25IT/MK+4dG7Hn/qsX3xmoDz
6Z6j//sd9139+vVXnndWJnXS7+Kqt8ZXNm3Ze3Qg4nS0tq39FB4V8yadTAgcwFwTOACA01z1wH7z
MweqH+val5y7vH1N+5LqH85o/RVLV/YMjWw/0LPjQE9sK8BooXDHT3d8/4nOk80cTx7u+5dtT3X3
qxunp9WLlzRlF35F2FeQqLO4ATDnBA4A4LWiq3+w+nH8z5lUcsXi1jNamtqaG4fHJ/pGx3uGRidL
r77WRhwczxz3Pbn70rPPvGj1igtWLXu5f/nskdyOA73bug4nG+qLZefPT0/tzS2Lm5qieIvToi7A
aUvgAABei6pH+/v7B/f3z8kKrPNjZLL4o589W/2oxpqz2pe0NGSbs5nGbDaRqCuXp3qGRp45khsv
FI//4xUN9RGno/p0enlraxR701Oxm/oUOP0IHAAAYavGmt29/RGvPdPT06sWL43borC/0lT0mlu1
B5h/AgcAAASpral5NqvqzKdyxRVSwJxzMRwAAIQnmahb3rooCkSxUo4A5pjAAQAA4eloXZJM1vDN
fLJjw7K2uRkOUpoZvmEODmDOCRwAABCYhkx2SVNjVDttb7nmY5/90P/6ny/omIPGUQxkfSIgdAIH
AAAEZnlLS1RTuZ2P/nDrWPuVv/OxOWgcY8VCBDD3BA4AAAhJJplsrq/1ur/jR374t7d9fcvwXDSO
8YLAAcwHgQMAAEJyRktrNBfGBx74m9u+sim3qKaNozI1lS8UI4C5J3AAAEA4pqcXNdZy9o2XKA0/
etNtX/nu4Ro2jpnhGyYYBeaFwAEAAMFIVqK6ujkLBuns2Zdd9OsbZlZTab/y6t/fuCgVzdZYYTIC
mBezf8oCAADmSbIyFc1F4GhadOHbL/sP777ovOUzBwjDu3f88I7N9/9kuBzNlgk4gHkjcAAAQBia
s9maD99ILV725ne/9beuWb+iufpfkz1bH73n9sd+2jk++7Qx8+1KpUK5Jt8J4NUJHAAAEIbGTCaq
nYZVa379fW/9rY1rFs381/Czmx797h2P7zpciWrnyOhwBDBfBA4AAAhDUyYb1UCydf363/qPb73q
jTNzbURjfY/fu+We7z61dyiqrWK5PJKfNMMoMG8EDgAACEAmmUwnk9GsNay/6I8+c815zVGp78D9
d/74nk0HcqVoLhwdGVE3gPkkcAAAQACa6uujWpjo3P6l/238Dctyj28bmJibtFFVrlQGJ/IRwDwS
OAAAIADN2ZpcnzJjYt+eR/ZFc+ro6GgEML8SEQAAEHs1moBjPhRKpdy4wAHMNyM4AAAg7uqqb9xr
MQHH/Dg0OBCZfgOYdwIHAADEXTadjgKRGxubKM3Z3B4AL0/gAACAuEvVhTF8o1yp9I3Uer1ZgBMj
cAAAQNwlApk67/DQ4NR0BLAgBA4AAIi7uroACsfIxMTo5GQEsEAEDgAAiLvp6ako3qai6WNziwIs
GIEDAADirhLvCz+mpqcm6qr/6+o5GE2TAAAMtklEQVQUYCEFcjEfAAC8hlViPIJjenr6yPjYtGVh
gYUmcAAAQNyVypUornqGhyfL5QhgoQkcAAAQd5XpqVIsI8Lg+PjA+FgEEAMCBwAABGCiVIpiZnRy
8vDQYAQQDwIHAAAEIG4rsA5P5Pf390cAsSFwAABAAIby+cpUXKYaPTo6enBgIDKxKBAnAgcAAARg
OpoeLcRiEMfhocG+keEIIGYEDgAACMNwfiJaUFPT0wcG+gfHxyOA+ElFAABACAqV8tTCnaIslMoH
BwcmS8UIIJYEDgAACEY5VZcuTtUl5nv2i4Hx8Z6hoeloOgKIK5eoAABAMKYTdd3DQ9E8Klcq+3NH
u4cG1Q0g5ozgAACAkAzlxxszmSVNTdHcG5ucPDgwUJmOy+otAK9A4AAAgMAcHhrMpFJN2Ww0Z0qV
ypHREfOJAgGpe8s5GyMAqLV1q1em0zI6wFyZnp5OVaof1Xf0UW1NR9PlZN1Uoi6qm++ZPoATNz01
ve/Q4UrFAKuf89YTgDlRKpUnJgsjY2NRzHSc0T48OjYxORnFSfUwYlXHsr7+XKlcjuIkk0ova196
qLcvipnG+vrWlqbeo7koZha1NKeSqdzQvE6RcCLaliyu7pWx3CXbRsbG8xPx2iWrVncs7+sfKJVL
UZykU6nl7W2He4+8MB1GfSq9vLkllUxGtVCqVIYm8iOFk747Gurrqw/+3qP9Ucy0Njdn0qn+wdjt
kksXL6pUKtXXoyhmqg+w6h45PrHACxL/suoueSQ3UCzFa5esPuFXn8QO9x2pBsdo3k1NTasbv0Dg
AGBOVN98V4/Vq40jipnqW5Dq26O4bVhd9TRpXTRZKMbtrdtUZrq6YTG8H6vvKatv7GK4YY0N9dV7
M4YbVj2UKsdyl6zej9XHfQw3rPrILxQLhWK8dslKeurYLjn5wrHURFQYHh9fvWRpa0NDNAuFcuno
6OjQeP7UxoMkk8nqs2sM78dqeUkmE3HcJaemyuVKHHfJWL5KHjdZnNknozhJpyvHXyUXJHDwywQO
AAAIWPWI9MBALptOL25oaK1vzJ7w5YHFcjlfLIwXi/lCYbJUOl5aAcIlcAAAQPAKpVJf9WNkpD6d
bqmvz6bSmWSqPp1KJBLVz5anpipTlXKlUqxUCqVy9R9PlkulSuWFL68z3QYQPoEDAABOH5PVeBGz
i90A5kciAgAAAAicwAEAAAAET+AAAAAAgidwAAAAAMETOAAAAIDgCRwAAABA8AQOAAAAIHgCBwAA
ABA8gQMAAAAInsABAAAABE/gAAAAAIIncAAAAADBEzgAAACA4AkcAAAAQPAEDgAAACB4AgcAAAAQ
PIEDAAAACJ7AAQAAAARP4AAAAACCJ3AAAAAAwRM4AAAAgOAJHAAAAEDwBA4AAAAgeAIHAAAAEDyB
AwAAAAiewAEAAAAET+AAAAAAgidwAAAAAMETOAAAAIDgCRwAAABA8AQOAAAAIHgCBwAAABA8gQMA
AAAInsABAAAABE/gAAAAAIIncAAAAADBEzgAAACA4AkcAAAAQPAEDgAAACB4AgcAAAAQPIEDAAAA
CJ7AAQAAAARP4AAAAACCJ3AAAAAAwUtFADAH6qK6dCrVUJ+NYqauri6TTsdtw6o3VzQd1WczyWS8
zj1kUunqhsXwfsykU4lEXQw3rPqwTyaSMdywZDKZSk3HcMOq92Mmk26oxG7Dqo/8bCabSMRrl6w+
wI7tkvXT1f+Lk+rzavXZNa67ZCKOu2T1oZWK43NFIpavksfVZzLVzYviJJU8vktmp6cXYJes/tDJ
QjHiRerecs7GCABq7awzV6ZSMjoAwFzZd+BwuVKJeJ63ngDMiUKxNDw6PjA0HMXMutUr+weHxsbz
UZxUz3yes+7M/Yd6iqVSFCfZTGbNqo49+w5EMdPS1LR0cev+wz1RzLQtWVQ9+dlzpD+KmRXL2ovF
Ui5+u+TaVSuqTxSjMdslq849a82Bwz3Vp7IoTqqPrrWrVzyz70C8xm9EUXNTY/uSxV2HuqOYWbp4
UX020913NIqZjmXt5VK5+noUxcyaVSuGhkdGxsajmDl33ZoDPb2FmA1YSKdT1fcVz3QdXJARHPwy
c3AAAAAAwRM4AAAAgOAJHAAAAEDwBA4AAAAgeAIHAAAAEDyrqAAwN2I8m3gcpzp/bpNieKvF9o6M
6YbFeR59U/yfLI/+kxDjh35sl7eI7bNYTG+wuiiOPLHGTN1bztkYAUCtpVOpqenpSvzWZs9m0sVS
OYZv3+qzmcmYrX53XDw3LJFIpJLJuK2qW5VMJhN1daVyOYqZ2O6SmXS6XC5P2SVPWDw3rK6uLpNO
xW1V3cguefJmdslKZWpqKoqZGO+S2clCISIeBA4AAAAgeObgAAAAAIIncAAAAADBEzgAAACA4Akc
AAAAQPAEDgAAACB4AgcAAAAQPIEDAAAACJ7AAQAAAARP4AAAAACCJ3AAAAAAwRM4AAAAgOAJHAAA
AEDwBA4AAAAgeAIHAAAAEDyBAwAAAAiewAEAAAAET+AAAAAAgidwAAAAAMETOAAAAIDgCRwAAABA
8AQOAAAAIHgCBwAAABA8gQMAAAAInsABAAAABE/gAAAAAIIncAAAAADBEzgAAACA4AkcAAAAQPAE
DgAAACB4AgcAAAAQPIEDAAAACJ7AAQAAAARP4AAAAACCJ3AAAAAAwRM4AAAAgOAJHAAAAEDwBA4A
AAAgeAIHAAAAEDyBAwAAAAiewAEAAAAET+AAAAAAgidwAAAAAMETOAAAAIDgCRwAAABA8AQOAAAA
IHgCBwAAABA8gQMAAAAInsABAAAABE/gAAAAAIIncAAAAADBEzgAAACA4AkcAAAAQPAEDgAAACB4
AgcAAAAQPIEDAAAACJ7AAQAAAARP4AAAAACCJ3AAAAAAwRM4AAAAgOAJHAAAAEDwBA4AAAAgeAIH
AAAAEDyBAwAAAAiewAEAAAAET+AAAAAAgidwAAAAAMETOAAAAIDgCRwAAABA8AQOAAAAIHgCBwAA
ABA8gQMAAAAInsABAAAABE/gAAAAAIIncAAAAADBEzgAAACA4AkcAAAAQPAEDgAAACB4AgcAAAAQ
PIEDAAAACJ7AAQAAAARP4AAAAACCJ3AAAAAAwRM4AAAAgOAJHAAAAEDwBA4AAAAgeAIHAAAAEDyB
AwAAAAiewAEAAAAET+AAAAAAgidwAAAAAMETOAAAAIDgCRwAAABA8AQOAAAAIHgCBwAAABA8gQMA
AAAInsABAAAABE/gAAAAAIIncAAAAADBEzgAAACA4AkcAAAAQPAEDgAAACB4AgcAAAAQPIEDAAAA
CJ7AAQAAAARP4AAAAACCJ3AAAAAAwRM4AAAAgOAJHAAAAEDwBA4AAAAgeAIHAAAAEDyBAwAAAAie
wAEAAAAET+AAAAAAgidwAAAAAMETOAAAAIDgCRwAAABA8AQOAAAAIHgCBwAAABA8gQMAAAAInsAB
AAAABE/gAAAAAIIncAAAAADBEzgAAACA4AkcAAAAQPAEDgAAACB4AgcAAAAQPIEDAAAACJ7AAQAA
AARP4AAAAACCJ3AAAAAAwRM4AAAAgOAJHAAAAEDwBA4AAAAgeAIHAAAAEDyBAwAAAAiewAEAAAAE
T+AAAAAAgidwAAAAAMETOAAAAIDgCRwAAABA8AQOAAAAIHgCBwAAABA8gQMAAAAInsABAAAABE/g
AAAAAIIncAAAAADBEzgAAACA4AkcAAAAQPAEDgAAACB4AgcAAAAQPIEDAAAACJ7AAQAAAARP4AAA
AACCJ3AAAAAAwRM4AAAAgOAJHAAAAEDwBA4AAAAgeAIHAAAAEDyBAwAAAAiewAEAAAAET+AAAAAA
gidwAAAAAMETOAAAAIDgCRwAAABA8AQOAAAAIHgCBwAAABA8gQMAAAAInsABAAAABE/gAAAAAIIn
cAAAAADBEzgAAACA4AkcAAAAQPAEDgAAACB4AgcAAAAQPIEDAAAACJ7AAQAAAARP4AAAAACCJ3AA
AAAAwRM4AAAAgOAJHAAAAEDwBA4AAAAgeAIHAAAAEDyBAwAAAAiewAEAAAAET+AAAAAAgidwAAAA
AMETOAAAAIDgCRwAAABA8AQOAAAAIHgCBwAAABA8gQMAAAAInsABAAAABE/gAAAAAIIncAAAAADB
EzgAAACA4AkcAAAAQPAEDgAAACB4AgcAAAAQPIEDAAAACJ7AAQAAAARP4AAAAACCJ3AAAAAAwRM4
AAAAgOAJHAAAAEDwBA4AAAAgeAIHAAAAEDyBAwAAAAiewAEAAAAET+AAAAAAgidwAAAAAMETOAAA
AIDgCRwAAABA8AQOAAAAIHgCBwAAABA8gQMAAAAI3n8HAAD//3uguYwAAAAGSURBVAMAOoeGEyTp
AL0AAAAASUVORK5CYII=
```

## File: `reference/390x844-demo.png`
SHA-256: `50a6224aacfee4842c2cfc602bd54948f4204ef2a021fa3715676519aad3313d`

```base64
iVBORw0KGgoAAAANSUhEUgAAAYYAAANMCAIAAADXDp1JAAAQAElEQVR4nOydDVwTR/rHB8gukAQC
4S0gBilBeVERREEFe6JX0PrWs7W1arX2OD09ba32rLZYK/1rvWJttXp4tFarFqu19bWKp3AVrIAv
iAqoQIGIEAQCSBJkA/ifTcJ7AkkAXe3z/Xi9sG8zOzvz25lnZp+HJZfcQwAAAMzAFAEAADAGkCQA
ABgESBIAAAwCJAkAAAYBkgQAAIMASQIAgEGAJAEAwCBAkgAAYBAgSQAAMAiQJAAAGARIEgAADAIk
CQAABgGSBAAAgwBJAgCAQYAkAQDAIFg1YhkCAABgBtBLAgCAQYAkAQDAIECSAABgECBJAAAwCJAk
AAAYBEgSAAAMAiQJAAAGAZIEAACDAEkCAIBBgCQBAMAgQJIAAGAQIEkAADAIkCQAABgESBIAAAwC
JAkAAAYBkgQAAIMASQIAgEGAJAEAwCBAkgAAYBAgSQAAMAiQJAAAGARIEgAADAIkCQAABgGSBAAA
gwBJAgCAQYAkAQDAIECSAABgECBJAAAwCJAkAAAYBEgSAAAMAiQJAAAGAZIEAACDAEkCAIBBgCQB
AMAgQJIAAGAQLGQ4DQ8KLu1PuPW7AjkMGPHqpMFuFurNldcuXr14u/T3B41WDq4ho4JDRVaE3hdV
SnP2HMy0mjD1VRFbd8r3f9l7LKmq7Saz58a//Fc/KyS9+fXe1N8b6U0W1nw314F//hOdMfqyey/c
tvb9x6xR+M8HeYlfHPudNWjCP14cYK0zmfpbp3/8Jruu5W8Lj3HvTfOwRvX5p3+MbbMdY+Ux7h16
FwAAvYLZisilyDBq8uIPX76jtH7Oyexe8e8F9c4Bz6mkp670wtUyU2dndxtW7b3izFul5ABPdys9
u2H1xZd/S1G4Th71nE0XKmlqYmpqYmVjzVFIy+vNXAYN8hMOGPycUz8Oq6nu/tXrxVWWzoGediyp
JK+kWGLuFtCPTVhy2LKCjKLyeofnvG1kV86k35DZjps4wovTVcZMEYswN6Mqamof8XyHikY8J3S3
tzDDO8xYhCXXniUvedBgIXgu2NPFRyR056t2AQDQCxjcS2qQFv+eX282aPyf5w2i/ht/LKnwTpHc
2YuDEMdt6kwPVbeo4V76sa9San6X1oU5W+l1VXlp6u06lwBvF4uuj2N7+I30wL0YRXHWA3JQQPAk
53Y3wOJ7/nnCQFYh3RWqlSrqkB2BTwkY/FxWatalnNtIlixptBrkF+jY9W2z+KLBkwY4KguLShoc
g0NGeVk0b3cfPMkdSbNkN4tLHb0CJgXY6N8NBABADwy2JTXW3q9+iCytWNVZhQpbHonk1VX1Dapd
rOb2SdVK6xqQpYM1qd81G6R5t24j5+BBvdLC62ultXXIzNHZylL1N8F/btwgbkP59f0Jv1chfkiA
K4yzAICpGNxLaqxTUAiRytKsX+6Sg3h4A1VV3/aA+qL0/+7PrrMdNC7U2VyvSzZIr12/b+XxZw8O
6iENxec3bsX/byYcOnaqb4vAqTpKt2lLk5WH3zAH/XIFAMATwOBekhlhTvd9rAZNWPPmmEHYiGJG
WrW28QbprQv7U8qRYOjs8R58/fTuwd2cy3K7YD8HS9Rj2A6+rlwWarz/oLFt4oSj26gBONtc36Gu
fGMs+gAAPB4MlyQrviUL1ZVL65QPZWIphVhsW3N1K8fjrwtf//J7w4DgRX8Z6Wah3/Uaqm9nFDf0
9/LtDalg8b2nTo2Y6mr2sDAzubRt5420YNHyaQmWaABgNAZLEst2gIfQrPH2//779U+JeD7eyvU5
oWrApZTe+uFkbjniurCrL1+8eDQp/VI7UdCOUnontZTEnZdes++wbIaNeM4W1Vy+WiRtQEaBtfXm
L//L/F2OkOJ+asrF5FvVSgQAwGPA8KWSBN9zxgRPobnsd0mdravvzD+5qdWkob62ll4WJLudfSsl
Iwv/Sy2t664lK/Kv/l5l6x3o3Hv2HRay7D84VGD2MP9mann3mqiNxvt5mUnXi0ro26nJup515nZl
HQIA4DFgUpJ+Gz0plDV39sdfQn+aOt9Lv7UCAAA84zxRW29DvZnHyOBBA0CPAABQ80R7SQAAAO2B
z24BAGAQIEkAADAIkCQAABgESBIAAAwCJAkAAAYBkgQAAIMASQIAgEGAJAEAwCBAkgAAYBAgSQAA
MAiQJAAAGARIEgAADAIkCQAABgGSBAAAgwBJAgCAQfSeCze55OrlzIyc3DtFkvvlD6oVDbQbbHs7
Rwf8jz/A2y/Ib6BruzhtipvfbIg6J22bGf+FH6193g4BQPcoCn79MfbA5WIbn9cWvDHFk42AZ4Je
kSRcOY7E7k25o2jeQFg6OFsjRV11Rdkd/C8HpZxP2YeQjWh4WETY5EB3WzruEsFxcx/oxqaQsrqk
DPztP20oiy8nJ2VXUoS1e2BoWO8qAlV59XxyRomStBH4jw0erDXiaHXB8QOpd2oQqrl+4Fhm0IpR
jgh4FuixJMnvJu7aue2iqrNj7xk+NSw80Me9bR3CvadzR3YduH4P16K8Kz99deUn3vD3N74VZEO4
T3hr0wR8RGXy5g2fXwGH+08XioKLJ3+6iJ8aa6CNX4gnW8/IxnqhrEw/diahAv9yQt7DtUsSQZDN
m0mSgEDozww9kyT5nb2bvvopj45N1G/sgrULAh07V0yOIGDqokFDk7d+Hp9eodqirKOgTwT0EM7A
VxdNkx++cp/t+eprfrYIeEbogSRRksTYXWo9Yg+d9b5WPWqGMyB02VLF+k+O3gExAnoJW5/wFT7h
CHi2MHrGTVl8Pj72ygP6J+H52mvBrt113Dmeoa+O5SMAAADdGCtJ8oKEU7nqHo/NqLCQAfqM5dmD
xvr1QwAAADoxcuAmz7ucVqr+ae0/aoCeI3mOS+C44QXpSifbrhVMfjf5GDad5hZW1BE8p4EiT//n
QyMC+3O0HkzV3L5+JenXyzeLpFU1DxRYJtnW/Vyc+rm4+48KDvUTtD9L98oDgxKlqbl59kzC5dyC
Ism9mgaCze8ncg8YFRo+aqCjMit29faEijbHEp5LY5aHOXS4x6SUvOJ7JfTpiLB2cOG7urj6juo6
0XZUXf7mH59fUbTZYjNq4edL/WxxmVw8+cOx6zdLHyjZ/AFuroMDQ6eM9XXs6rp42vTM8csF90rK
iksfKBCLbW/n6uLk7jdq8ni/tl3gTok23Nm7/tW9bW92wIKNy6e4qJ+x8n5uZvL51PRsyf0a9dIQ
Swc3J/pOhwaG4rJq17nu/HTKfvpo5U9tD3Ee9+ky171r92a1tQA4h0Svf30wx/ibQtTdwx9t3FfU
9lzXORvemzGAkJdknj6ckJBZWK5g2Ti7DvQcGDJ+XKgnDwF9g3GSpCjOzC1X/2Q7DXbR+/Fw3Ges
+OeMro5Qyksux366K6W5PStryrKu4H8pCaPmfrJwVAdzlTz3yIefnClsqZ2EpYO9pVIhvZf34F5e
bvr5M3tFIcuWvhLk0LUEGpaoKuG7p2O371SPW9WnKKSF1/G/Kz8dHrrwrUCqeTvb3smRQ5C8dkuy
qnITYz//Mb1Gk2cbe2tC8aC8CP8rzLiY8oNo3Iql07vLs2465A1nLAf/u37ifEjUqtcDbLSdUn3n
cOyufdebTyGsbYgHmgUc168nnh2+aOmssAGaaX58L4NFZfeVbZZu8PgDbNosAmC7OqrzXp21de32
pFZpZtnY8wklfZvqO913wHPO0gUzfFrqT/O6EEpxr1SqbFOALZfguAk4bGt3b1c5Lj15JX5/IF0Y
clM6UFZlHlr/eUpzBWuoLi1Mx//OJycteOf9Cf17c5IRaMao0JJtXyn4rbX+lUF6vta107IIgOU7
Zbrj5SNJCoG/n8/Ioa4cRWXW5eSE6+rXpuXIhWtWt19IKc/87h+bUqtxT+21uQvGtlmKKa+8eTlh
r3qplNu46FWvDG5uivLygoJyJVI+SDv83QnaNq810aQETVXWkigetB7+/Kt9OarGQPBHjg8PG+U5
0IWozrtz9XzSTxeLFWy+jVKqaq6aN22bk5X3L8ev/zz1Hv7J85mzdO4UH56mZuN+04G9284V0+fZ
B78f9UaQA+oGueR20QN8M/fP/7jtfBneYDN82l/I5F2XGwYOHToycKAjqrufc/Gn84XqTo3D2IWb
FnWcnKJKLm77dK9KjlkDx78yd+rwwQ50Q6Wq72acP/nNgev0u4dw/cuqJXN92r57apK3rf9cvQhg
7proiQIt7bP68saVu9IVyGHUy8tmBA90aVkogF9pqT98dySltIHuUn38jykdpEF+J3b1F+pFAH/5
+L25OhY94RfSqo/O0CXZqZdk+E0pqwoL7ikQpSg4EXs0gy4v18kLPO8cSCrmeQYE+vm7WaOagrSz
yeml9HyOKtvLpwyAtQe9j1G9JEXZHU0fCb/X7Di99lwask4fuT901ralo1o61aFjA313fvb5RSwQ
dRnnM4tHhXW2o7OHv7x0qm+7lsaxG/z86yuIB8u/uq4oSt57MTh6ouadxnFwH0w39cqqszjfDYYn
qrh5+LtmPRow58N/zGhuMLZ+o/CIIGzsofWbkgp13KG8MHHrNpUesT0XrloY0bZOc/qHvrWEgz6L
xiOXitTY73zcl3Y1iak6RTDIR0BPNRRZ4gthLau+cnKvc+D7X74R1NIbej44QPTVh7tycSsrv5x8
s9wvtN348c7ebeqmiwZM+cfaWQNb2jVp0z9o6lvu9t+t+upKtbL4p8/39lu/MMzF8IdtH7JsQVj7
URXb1S9s6QpUtfrHLGXhgcOZQUtHOfZil8OYmyJsBwykq1C1MgU/T1qSihP2Vg58bfV/JraMowPD
RvnERm9PwCYLZWHixeKwAe49ehcD2jDGvE0p6uQtYyU20ZvdV2Lga7MC24kOaRcQMVxtFFcWZd+p
aX+4y/C/TJn21lQfrcYsR59RAfQrsOHOxex7FOqVRKnyzJ9U/RFMv/HTIzq9wG39XnhtrLXWdBBV
mXb4jNoI4jDqhVAt71je4IlhA1Wbq6+cSS5SIINhB82aFtRudEa4B4YFqbsCiuKMorYliKdNTyao
e7v2wXMnDuzUwAjHwBdf9Va9txTZB45lVyFDIFxDZryw4LVQrQ2XtPcLEdFXVuSk3qzpxbUhvXdT
bi+8Nb69Xc9mYPgEzWMrzLlT1UWlAozFqBk3StFqvSEse1GTCJHfYPuODZXjMNBd06IqC6rbtVLS
wXfKrHCdXzMQLM2q3pLc4hrUG4kq72em3tT85RQ0ylVbW+MNHjVU65CLqshMvK62fVgP9tN6LrbU
uA+2V/8sTrlcZnCd5w0IEXUy7bFdB7qou8MP7pU/aL2mvDjpfPO0qY+fu1YzE2k3eJS7unRwJyuj
HBkARxA6cfqU0Tqs9SSLw1ZdWFF2s6T3JKn3bqpfoE+/jnWbcHRz1VyyvPi+Ea8MoDuMGriRrQ1Y
qaxT4jreS6rUDz/vzpfChkmsObSm1Mm1VgJKUVxUUFBSdKyyqwAAEABJREFUVphXUFxSeV/R0LL9
nma9uKJaiWsp0eNEFffyyjSth+fq66BdCjku7q7slPJOWa0uvFOgPpngY8MK0n6ydT8HFlIZLO7l
FVdT7gaNaAiXgf06X5hk2eKs5tDWMXl1Q8tmqqb4don6J6ufyEnHGISwdXGyQarZDEXxzaKaMAdD
J5uUVSXFBYXFBUV3C4vK7tfUNWsiNpCrBVopr8Y/eucrud67KWt3Nzst9YItwPPF2BqJlHVyBPQ+
xkgSSU9eqEwXGIWy93qvLI6DpZbNBMtGZ7NUFP/64+ZdqYVdv2WVDRTVG4lSdfdLmpXGxtVWVyMi
2Nrsa0p5UZnmZGXhD5s/S9B+U7ihNjT/klQpkWGSxLbmaDme4BDND7pNQSnLC+5r/iRsbSx1pUPY
NDdCTSeLp3+O5LnJW7c1f0ikE6Vc2Wvvtd67KUtbtrZ3WNvv6eBThD7AqF4S286Vh9JVzUspl+Cp
JddeqU2qx23IlRS3T+1cvzdXlRHWgLHTXxvr6e4icGydd+u0PqiniSoppUYvCLbuTz0JlnZJah3v
ourS4mrUHW1tdvpBkgaYnymlovk9jzVL54kkYdnS12jbyeqWqmyVpV91C2zvkLkTRw12c3J0aJl3
q0nevL7XP7fuvZsidChS7/nzAbRhVPly+AMHWKNS1TR5Rdl93NJ6b9ZNf6iSK3sPaPRo4GvL1059
zNMfPbChsYe+H7MoyAY9y8gLTuxt1qOhsza9G9pb7y3g2ca4D0p4A4cP0DQoZVlG0ROx8invZ1/W
fMTLHhg+6vHoUesISKlU6BwLKhu09W4ITstrV/sBjxsSj/I0P+mhk67DqDZGE46Nvu8wqvzOVc1i
aOugCUMfmx716U0BjwEjv3Gz9QsPcVb/fHDzYqF+c8PK4l+/+3D1huWr/7X57N0eW6CU8pLKZkuz
Uz8dZp1enqUlLW1bzNLVZTonXPDYQZsk2bg5aU5WPqhigCYRNv01y6yxBbq6TldZqU1aKrDp3VpP
bZFXNI9MCb67y+Nz+dinNwU8Boz97JbjPmWqj7qiVV9OSCnUo4Hh2dnTqVlFxYVFdY7a5jIMpfUV
SBLaTSjKBmUvN3w2nsTRJFVRkFWuXZPkJQXF2vZwBvhqZp5R5Z0S3V1LecHxzf/qJeHuCpLnOshF
/bMBzyTqmD/C82VlGnFhuw5203u6jWqZ99Bh0aEa2hrXeou+vSmg7zE+HIDjqJfnDlXNVSkLDxxI
Le6m9SgKzh85rurJ24x6MbwX/KISnJY5+OrKKm0NXF6SdbsG9SqEo1/wYE2yZWkXi7XV+JqbF69r
XelCuviEq0sM1d25kqura1mVk/jTlcLCogc2LnZ9+/bmuI4b76n5HC37coFWeztVefOiZumCQ2Co
f5sFV6RmUUVDm5cDkhdePhx/aO+pzHJu8wBK+eCe1i6hojirRJexnGiWMWUbb3/K+5mJe787dPi3
u/I+uyngidODCCWkIGLRwjnedBtTXI//dNfl+zpVSVFwdheeGqMrAdtn7gy/3nCTTDiKBmjqUk1u
UnZlx/2UJPlwqkEr+/SBdPD7y1gn9e97546czu2ohfLcpAMXH+g42y5oxou+KkWrvvjjrl8lWgqs
PHNv/BXcjgjvsHBRX493CNdRL05xU1lSKq7sPXWnU1NX3r988occlXCwfV5rt0qesOFpTDBtZqyU
93MS9x1P+unsnUf2zWtNsXafL+ikv3i29GSKrhcGYdnstKChjT3owc1TJ386nXTi+gOqr24KePL0
LGiSzcAZq95bOop2zHbv/K6FK7fEns0saO/Zvyr34jfR69/dlU2/rtgD/rJ0rjHfSWmDIwqd4q1Z
lJyy86vNp9os8K8uOL7ti505BsxY6w178Iw31EKMu4f7Ptmw8ViWRoupmtu/fr9+U2K1d7C/jqEA
OSBs2aKQfoQ6z1+sj7/cpqOFewEJGz/dmVRKfwE3d27w4zAJcwa+unRWiGq9eOHxnZuPFbRpwLjp
Htq4k9ZH+gvVdzs8OLatyFUtmffz7mi+15EXp5wvxP/v4OPj6uIzpVm7y8/tXP/NxdYOC1VzNX7n
+uPFOnNFWvdzUXv7e3AnUzP4okqyE/PqELIcOFRg21c3BTx5jPIE0JGa22ePxh5ILWwbocSeXrMn
Ly9rtrdYDhw/fcGM0EFtZr6rLh/adiy3qp2bC6cBNgTJ85m7dPpgDrp/+futxwrlSsX9Iqn6MoS9
Uz8OQdoPX7AonHY/UJ31zaadJ4papIfFxukqH5TX4C18/wg/dDEpQ/UqVvu44LiNe31Y8Y+/9CxR
pA6CsGvbxbLOZcH2fmH1XM/Ez9VOOTp7AlCdXXjxm50/JhVpPi7p52aJ5HX3Kx5otNx5+NLu/WbQ
UCUXY79JKlDgmym7p3F1ghuzNUHwwxa8MWUAu+WA1gfB5g/AA17CKXzBG60f/VbfOf5N/N4rqoXp
bH4/Bzw1iK9ZSTtywhtEIYsWTQ/tbKJu4xGBwDMMNkiTDbbPUvW3rFRl8q6vPj/fWkoEm2/Drquu
qFMiVr9Rof7VqSfUHzCrHgF+Y7226HW1/wOqJHlzdLzaf4uNs5MNidTPixBN27TINfG7ozfbOSdh
OTgLcH3jeL+44o1mVweG3ZTi5rFdey8+6OwXhSN6ccVb+JqKm/G79uIOGvWgsFTTC7Zxptf923pP
W/qGL3S1eotemf7kDZrwxpaxL96+nJl+PftmkeR+ibS8tE41aLLs5+0TNCo4JHCge8c4E0p5dfHN
vOJ2faqaskK6TlurZkOUVHXZnfYHKCvKCnFTr3bSqImN71sfrxl8+uRPZzPvVNCf9StqGmzd3EMC
/cZNDQ1g34m9nKQ+UaE+EZU8EPY4UUR/tR+2dI1/ROaJ08lp2QVtXLiFTR7lbqvISkRdwRkwatlG
v9eyMxPOp17NLr5XpBYj64GjhocM9wsKHKjvim3qQUFOcWHbLdhwU4QbzIMCtULJyzoeoJAWFknp
L2MUbb6wsRk4ZcVHYSWZyWcvp2TmFhRh6zzLxl7gP9YnZGxoiI8OkxbHfcaqNYMuJidevnMzBxu/
6FsYMHTolNema7oepF3oovdch545cDw1Q3WPSkUdVp/Bo9xHjn8hTITStqVqLqV+BASrqvm7H9Il
dMVG17TzF3F+7uSV0dMnbCf/saGvzghzV16kb6rdI2woLy0upyXvQesycMNuSllVVHCnqN26TXWd
IYhKOYVsSWwR73iAer3rPd4DWMXdi/RKLwloT3XmxpU76dXtnZ1JAgDQJbBIrPehqiWaJUu45w9B
WAHAEHpm3v5DQuUeWf764je3ZeqYxcezTpn3VL9sPH37gY8vADAEkCQjqc6kI0R33k6VZ/5wTG3o
cAoZ6wlWTwAwCJAkY1Fkb9v83ensyrZrZPBUGh1WQGVaHhDx8l98YNgGAIYBtiTD4Vhz1O6ZS6/s
/OTKToI/cKh7PzzJVVRQWKFejsAaOGXh+zNgYhgADAZm3IyCqim4fiXx18sZecXqdS5qCJ6r/6jQ
8AnDA1ygfwQAxgCSBAAAgwBbEgAADAIkCQAABgGSBAAAgwBJAgCAQYAkAQDAIECSAABgECBJAAAw
CJAkAAAYBEgSAAAMAiQJAAAGAZIEAACDAEkCAIBBgCQBAMAgjJckeUnm8W9iP1zx/szXF7807/2/
rf4q9uydKgToDXX38OplszdfvI/6Cnnmd3+b92FstgIBfUzVb7Fvzvt4b25vFDUlOb522ezo5Pt9
Gn+dqRjnwq3mZvyujcdzlc5Dwye8GO5gKS/JzriYmbBrl9xm9YpAiLAOAICRGCNJVZkntx7PJYfP
2rQo1FXj7j4wYqryfubl2zyIHQoAgPEYLklUZcapK+WE58JZwa7twm8Qjn6jHFuOKs/c+82RlJyy
aiXLxnlg2KxZrwaqg/kpbn6zYX2m+9JFfoXnEhMvFyOXgSFTXn4t0LL44skfTl+/WaSw8Q59a9H0
IAda3aiS5PVrDynHvjK4PDnxejG+moN38Ny3XgnVxE1WFv+WeOJi5tWc4nJFA9vedXDgC3NfC1SH
rm45d2RN8olMfO6ABRuXT3FBxZeP7Iq/crP0gZKw7Dc0dNFbLw620aakeGD10Wc/2b+yeoIy8Vhi
Wl6drffwv8yYHuJSmXbs5ImL2Xdq2APHTlv62ihNOVTfOX0sOT0n92YRvrJ1P5Hn5NdejvBU9xnV
d+06d6p12qkrd0rrbMYu2bLAukPBJu/6attFFLb0HwsC7VD5nYTDJxMuF9xTILaz62C/UX+Z2i5W
sIauEu2E/G7igR8PXMwtV9AOMIOmvrxg4kC1N1487nh3Z1nQgjB0PiE5R6ogrNvdGlJFzT4dv/dU
dmFNA2Lzfce+suw1P71CYFKVV88lJF3OvZmnrgzuON25z/fn6Jlu2yvlHln1SbLjwrWrR2tuEI9M
//H5nZBVa97yYWueFy9srkvxiYt37tU0sJ19It6Y+6ofj2x5mrr2qq9WeHHv3pPJeVIFzqeb36sL
ZkV4sltrAu/Ft9xyfzqPzyVG/mPN6tF2WnJYU5D4XdLx89mFSuuBo15cNDfUvflGdLcIpKrGh2IP
pGZVEP28/SZPDW69oLoOT30vemr/5oMVt+O/iDpnuWD9PyK0RA9X3r98MvZwqro+DPD2CZn44hQ/
O1KeFbt651W/f2x5a6AmR+WX16/+Tt56ZaW+7aKPMVsRudSgE1Bt9oEDl+4/Fzb3BZG1mY5jyi9/
Ef31WanL8zNenDbKDRVfP3UyvdZteKCLBV1kGclns8SZmWUW3mMmjXU3K7py5nRGcdnNsxlo8Pjn
wwZb3Luc8t/fbYNGuuHrN9aKfz1z/dadWw88p6x4543XxzpIzp+OPy91H+Xnii+G6sUZv2bWu4SO
/9O4QKG1ojQj+df0hwOeVzUWzbkF+Q/cwt9ZOvuVcb7u9uzKpJ2rdlyqFfj/5ZUXnh9kXnox6YeL
9YODfB0tOt1F44Oc/52/kpefkdsgCsEZs6zMSDl6objy9m/na1zCXgj151df/m9yBscrbJAtLglK
eichrcTab2T4n4L9HdD92xmn/ldoExgosjJrvuvC23fNg+csXDH3+dGDBPYWdTn/+y2HPSRidH+O
/O7pHV/tvM6d8t4/3vKzNZMXfL9p6/cljs9PfeEvE8eE+fXn1NeRLq7OnI4l3mWiSFmWmXCx0jkk
NBDrOyU5/eXnO64oB4178fUIP/cGceLJxMuUR+gQumE8vHv5eOrv+Xky9xdfXf7WtDC3B7/9dPpi
o1foEFtVe65M3rl50+lim4CwV6c/H2hVffn06USpU0igiyXqjoeVl89dq3TyG/fCmNGDrJukuUmn
L9139h/dn27t3aTb4YFIb509L+YEPh/aX/O08A3+crFSGBIagG9Q/bzu5OegQfOXLlwydYhN8YV9
h681DRru1+1erEe5CevXH0xvdA17SVVpi1J/PJ5N+Pv72LSee88n4kgAABAASURBVKfJc+7StyKn
Bnv3t7Um2z0L9Y3cybxdaeMz6cXRg23kmeeSkkr4owP70w+tqxaBqi7vj/ryt2q3ka/PCPOzKT97
+ORvxZTSYcikEDdrGxsiNy3hZv3gkCGaF4D8zo+7z90XTX8rvH+nwlcW/7pzzVep1S7+f5n6woRA
V0tZcUGtywj8iJXll89dKRWMjAho1kFFya/nMpWDxoQN4pnhE8/q3S76GIN7SZSiTq5EHAc7js43
pOL22TNpigFYxaeoVDw00Kffps9+OJYaPjTcXXMWMXjuQvV7JsSHfX9lfHruwKj1bwTQvYDAgUTl
qgMXb1YEu7a8BNzCls4dNQjLu8OoRUsf3Pvo5E8Xx/lPxOrOHjx10eDmhEOfDws79tmqs6k3p/oG
tXQoXELxy4o+F/FQdeauw9lK75c3rQpT9aQCQ7ztoj46c+By6NoJAh035PrqioWq19Eof4e6dz+/
kkHM3bR0lKp++NjUbNx2MbNgvDu+PukyatmKUZqTRgdGTPTZvPq7pExJmEvL+81y8GtvzA2k75ru
m1CVms3VBcdjd+4tcp27asEU9WtZIbldTvi+9vLc5lwN9tOeOT0S1VCVc+anHDRy4XLN63308EG8
z6LOnUx73j2suZz7TXxlwfOqRzR6+tzr2Z9evlgw1X0wB8nzEn64KB0w5b1PZqne+qP9BrvtXLXr
TGKE34wB3b1IOf2nLP1H8x+BYeNDfTd9tvf8nfujW/vUutI1BsJz7iJ1J5oXseCNe4VfnT6WGS5q
TkvnXkny4TN32EPfjXor1EFdad05a786cTw7bGmgJqwD4f6q5lykK9CDzai5a9/yVRVRoL/LzlV7
zxwv8nvLE3XVItDdlGOXq0XTNq1St47AIO8jH3505p7mkrzBE3xsPr+emPPiYJWVtiozNa2G7z9B
Wzyu6uwfDmSjUQs2LQxU6xduEUgf8IkGt4u+og8ilFCVN3MkyOFFf/vmysoRBHjb7TudebMizN1F
tYXtHuKp6feSBN+Rh+55+rhrRISwdcCifqewWolamoq3T0tPnnQYONjl5OnMwurx/XG5UyVZx4+d
ScosaHXLT7DuK5TIpuVcv5Zzq/Iu36yx9J/r59pczKSLz0i3kz9lFlRPEDhquxvCzW9w842QPDsO
wbLxc7fRnM52tLdE2ZJqTTy3mtu/nvnpXObNItzz15xuU0QHjG8+3D3Is1NvvyZ776Yf0yifRVFv
tEgDYgsGOSh/OvxdrCI0bJTfYIcuggt0l6gGxb3MO+WE62utGWC7B3o6nL6SVvggzEW9kT/Izan5
LMLRzRpdllbhGSSOovhy7j1iwILnWwqScPQZPoiIT8+pnDKg2yqrvJ+d+tOx5Kt5eHDdvM25uEqO
HDWX05UuMgLCzWdwa8Vz9fexPnE5u0AxSh12WOdeZUF6Xp1DoKq31bw3yM86Ae+tDrTVnNtaExCl
lCs1xU1w2M2Ztx7k17aI/NzRoZs5lZQb6qJF9COKM0oaHMcP7Nd8FY6Lz2DnFklCtqLQUJfLp3/N
vj+Uls6089ly++BwkZaxubp6Dx7l6WigihjRLvoOgyWJZFvjJ3SnvFJOIVutd65sqJY3EA7WZJu9
+E8CPaiWNz9FtjWn5eVKECRiEWzL1sMJFoEaKGXrnxwby9Z3MWGJq41SoaBnSKuzdm3emYgGho2d
PtnNzpHDqs48GnuugaLanOvQeq5SXkehuvSvol76ql2WCVEdfYqW22ERPMuWGyEIfClcA1uzSqru
V5Ua7vruXb+rwHVs8F/GujraWHNQWcI3P95R7eU033WnsXmDIi8zBaGBr4UFtbULcNxfXbXc4cCh
Hw7sTTqw10E0PHR82ORR7p0KvPtEW29d0YCINsVO3w6bQyjlNUp1aZEEwekofepmp6xW1OEx0q6V
b+9qv7tfdR3qDnlu4uZNR6u8g0NnhPZz4NsQdVnH4n+qVrY8Xt3pGgGuSG0rHr4yrit1zfVO515K
Tv+3/Pz2OefbX4/9oPXclpqAh8CbNuzM0bwC+0W89/kb7qrrsWzYreVLsi05REN1dQO+ma5aBIGT
ZtnYtBmEEda4JrdeiOM6brz76QPJaRWB4VRmUo7S/bVgd216rarelm3zoCeGt4s+xPBeEtvV380y
JQcLfKiri7abxw+Gw1LUlMlbb0YpL8HvbUsbukEYXtmUDfLqutbXvrKuHD9HHv1qkhddSStlh6ya
u8hP/dJQFhR1dSXCBquJ5aDX3pgssmxbzgTbybGH5Y77hhfvKEUvLl0QrnnVVDckdX8aiz30lWV+
mbEHvtpM/GPFxNaaRtq4Ryz6Z8Qi5f3czLTziQd2flWM1qx+3s7YRHHzYyHFg6o2/Ue54kG1knBk
E3RJoi4gbNiWuJ1MXjgtqL2mchxcu+0iFV9OvUP4LH3rjTAHTZ7vHzNWcAjLDslRHbWrQal4QLWt
ePh+CctmIda5l+TQ/7UZ+vKiiR3mbKz7de6OkHZBby1312gVQdq4agpQWVetaM0PVY2Ll0XYsAh8
5S5ahCoDVW1vBF9H2aBs8xJ29QsdfPi7xF/vOCpTCwj3RX7ae6YEB5dPuzy03UnQF2yTPVTX+uLu
u3ZhOIYvlSTt/CcOd1Dm/hCfWty+IlPld26WKPAB7i7WqCT7akt8anlZSmYZ4rm6G7tE4F5Odkta
qlSQq98AevSE+1MEiySaLysvvnpZ0sUb1tYt0N8ey5bSVTRwsE/rv0EDeD0ueUL11Fv68Oh+Nu4M
63Mey338grVz3Qv2frXxWEEnaSAcPQOnzAgbzKsrKKqUG58o21HkysbDk9bwvDV3LmZXI7uBbtao
G9iu2PaBKu8prAf6tCs3d4fuHyjJwTlktfTOqIrs9KIGZBSkjZ0NW3m/Qtp8C4r7ucXV7R+3sij7
ZkVLxStOz37AFvm4s7vbyxsY4m0pL5EQLu1ucLCnQNtQgLB1cR/kOVD1z71NIdTdvFjYvFpYeT/n
coHSbrC3HdlliyB5rv4u+MEVtiyMpMoLbpe0T9DBJ9zPuvBc/Dfnyjh+of4u2ovdVhSI68nNi7la
Ft9ibbUh5CXSquZU5CUF9xWaB9GX7cJgjLEl2fq9uCgiN/p0/Ltrs16dOsrdRnm/6E7G5eyMvIaQ
d1cPduENnho+MjP+h53xtjOGOxINxRePJJRahywMG2icwRJTkhy71xpPDRPKspT4k3d4ge+Pos23
pIvvYF5q2rEr4W7BjoqC5APf/ZDXgLpoJjY+r73ml/HVruUll8PG+g12sabKs9MvFqCxbyx9vmdm
PNJ6UKCT8kDi8Zyhc73RvetnYnddqcYJ6nUu233CgrXKXeuxKqF/rJ7qThQmbt6VSXoHhvjwOaiu
4PzJjBrrIJEdpweJOvqF/8U7d9+B7/YSLwY5YPNB8t7zD/qNnxU2oHtZ4fi8sGBsdvSuz969HBw+
yrefDbaHZqbkPPBfsGDKADbC04W74lOIsGULAju9VAlHkaejIvX4+TuDI9yposs/7DqUoaBnGozB
xjPMj/3psSM/uMyaLEIFF0/uOl2GTVHtjlEW/BB7iJzh54gaCs4eSqgQ/OUt1fwr1eVeZBcy48WU
T36MXl08buwof08+hyrLuHi5gBO2YlGg/lGL5ZmHYo8pw0WWqDzzh8OFnOFzp7jRcthli+gfMjXw
+OeHNu9lLZvhxynPPBB7JEvZoRazB40PHHD+TCHih4/10ZkfG59XZ/hc3fXdRqLutVF8LHx3rmcX
815YNmsgh7QLGOu+d+fJveec3hrlJM9L2vvd5fIWO3037UJx89iuvdlO2LofoFeF7hHGmbd5AW+8
96nbkb3HruzbeV29yUYUvODDaWE+dF0jXUJXrLfe+82RvdtS1aswprzbdhWGgRCsgWOnDy5P+HST
FGfYwTv43bde0Uyo2fjNXTQdHUhYFRmvxLuGhy16reCbw10YOAjH0W98znHddTg58cD1E/ilxXMd
GRgc7mnX816S+/g3lpb/+MO21ScUdMci/LVZ7qcOpel7Ott94oL30U6VKi1cPdbJlae8evnk1uMP
FIRlP5Hf3FUvhPnZ9ShRjvuMd9+xPfDjgb3bT6jXJc19p2VdUnfwAt5651O3o7uOXdm7MwUXG9vZ
M+j5UI3dXfngTm7hHYc6rd8/cHxeXLFA+c3hnXMO4Odi7RvxykKXk7sKkVHwgl5buEAZ/9O29T/h
Aaj3uLlzh+7dW9zmADwQfvFVFzxjsL2azqTPX96d+6oPW5+95ICw99fb/RB/MvFcfNJxulsxcOjw
cWPd9X+NkoRT6GvB8lPfRR+gzXYDR81aO1c9M9tNi7ANnLX2H6zYA/HvntuLFdZ/yiuTcw4ltr84
x8UvwPlMIRk4TtTFXAfhOmHhJpsjsd/Ff3qevgUHF6eACGuVuhGOo+auqNm76/AXC3Ei9j5/mfEi
tfdkc7et63ZRV5VbcCePJUePA6ZHu9UsFZuxJnqi4PH3IQF9oFcwbrrsvui9ZU/2WyLN0tZZW1aM
cjR0L+ORFyZ8+NFJzmtr1j7+hqBaZnkz8B+b3jB+nKM/fbAIAPhjgYftBXK30ClD4dvGPoEqv3un
pDjt8MlCXmDUqCfwYpaX5BYQA/8y0f0x6BECSQJ6DB4sLP/PBAT0DcqCs7uijpfZuA1fsHTaYzDl
dIbjOX3TZvTYYPrADQCAPxTgwg0AAAYBkgQAAIMASQIAgEGAJAEAwCBAkgAAYBAgSQAAMAiQJAAA
GARIEgAADAIkCQAABvGkJanLKHpUSebxY8lXy9v4nSpJ/vCvy1adkvRp0L3eiMiovB3/8cy/x6ZV
IwAA9IfRvSR5yeWfDidklBvrhPCJwnFxHSgSPImoMwDwFAOf3fYRhOvzb33yPAIAwCCMkSR54cWf
Tl+5ml1QWFFHsPnufqGvvhamCe3QGoSvgA6wpwrg95e35s7wafFcoTOKXgeqfov9x1fX8djpxCcr
T9AbnP7y8ZpX1f4RlA/unE386dSVjFLkMDT4rbc0cShVGTAkAiJVc/Nc/DencvGNILaTr59f+IwX
Ql06u8hS3D4bv+tY9h36MP7AwPA2IQMVBb+dOXA8NaPogZJtPUDkEzLhhSmBApIeuG2IOu+0YuOi
IBs9AihW3zn+TfyB62VKtqv/2BemuGVv3nknaNWaRT6dMtN9iERlVXZi7N4kOkvIsp/38Fffmt5y
U1W5F386fEYV4NDSQeQeMGrcq+N91b5cdQZWBIDHiOGhJXHzyUv9Ndds0OjQiWN93S3kdy6nJOSY
B44U0TVbE4RPfM/Kd3bkggVTvSxup+w7U9wvKNBN1fy6iKLXIWyiJd/VnVNy+WaD/9z5i6aGho0d
6fecrYVCFS0yL/Om1HbUxAnPu9TfSU07+zt31Ch3Os6lQREQqcq0XZujj5c5+oW+PP355wexa4sK
pA5+gS4W7SIyYj069lXU3lzS+0+vz3g+kC/L+t+5X25bBoxytzVD93/p0a0QAAAQAElEQVT7ZtVX
GaTfhL9M+dOkcf4+fLMHSpvnaI/FTZU3k5OKuKMnBLpadBdAUX73cMwXe+6w/SOmvjLWrSnnzPf/
za+uNxeNVWegPd2FSKzK/Clq42mxw+BXXpn4vI95ZWbKz0kSxyA/d44ZVZL46UcHsmz8/zJ9wuQJ
IwM97ShFk+NzLrjougqsCACPEWN6SY6Br6wObP5jdGjEqO+Xf56aWBL6VstLlef56hu450L/mvLG
C+lrTyZlV4Y+b4ff8F1G0WsPR+DuYk0SlY5unoObOwtqqzbh8sJqfAVa4/wG2mx590BqWkmo6wDC
oAiI8rzEvRfrfBe81xw8LzBUq9Of8uyfThXajF0SvciX9gk7OjDI85t3Pz/z0/XhKwKJ+3nFSnu/
uXPDm+Mg+gYhnegKoFiVk3SiiB2y9J0VKq+MoaN9Bmze8PkV1BW6QySmHUu+7/ZC9KrpqmiagSF+
/T9dG//TsYKgtwZSJQX3kGvYa69M8dSURoCmWPUIrAgAjwWjzNvyu8nx36xa8f7M1xe/9PriOZ+k
lCse3C9v8XjNIlx83ZsHaiTbqR9beb/kAUWPk1RR9Lw7RNFDhtIPX0EjAYStm6sjenCvBpvANREQ
wzpGQJSk51R2mqHDB2ffI1zD/Lrxul1VlHmnxnpQoGtLy7QV+Q1kP7h9uViO2I5urpyKy7Hbvj99
+W5VN7OAnQIo1qgCKCLFvew71YTryNZggXaDAt27HjJ1DpGoKMouwFerKUgvarBpG4nT3nOkG+te
dibOLsfevR9RfHrXN3vPZrWLLlOjCqzo1zGwojw3uwBmDIHHixG9pMrkXds/z7QOGTsuZKqdo40l
UX5l197MtqGKCDaLbN/QKQW9n5B3F0VPHwgW2e4KdONVqpI3JAKiKlwi4cohuklcFXWvXchARFja
stFNfC+4w/j8W9Gck3vjE3d+nrKT7eQ/KnTyxOAALdaorgI30kEf2dZtvYjScbW6ylfXIRJZtm0j
cZKW9N5yei85IGz1h5YH9p78adf2n3ZZDhgeHD4xLMzHDnUfWBEAHhOGS1J1QUrmg35jFy56Q2Ph
lWdnUnpGJ+V0G0WvJxgUAVF1sPKBKoxyV8lrCdeHu4QKOhihOvCDa+D01YHTkVxy9XJqwrEjn2ZX
Rq9/ZZABboo1QR/b9lqU1XVUVyXadYjEhuLyNpE4qbrqmtbwipwBo96KGvUWVVNw/Xri2YSdmwqU
Hy+fYlBgRQDoS4wYuBEkoYrhqflTcftidrl+Z+oVRa/t8Wy62esdjNmgCIj4YM9+yuLEzMqux1sc
FzzYaRsyEOf/ym0Fq1+HqGocQcDzL74WaKesKb5n2BJLdj8fdxtlcXpeS0zIytuXC7q+hs4QiWyB
uwMqz7zcEqOSKslOwUO5Ae6ObbNL8twDQ1+bONBBKb1ToTAwsCIA9CHGBeAm0s6eSQt8I4hXefPc
j9vOSfW9DqlPFL1WCJv+jkTK1fOpaQiPsCwdRf279obeTQTEDgeLwl8dlf353q+2KaePc7GUl+dm
XC4gJyxY1D7yD+ky/C/jUz89Hb/NTTlZZI2v+NOBbKXohdfoWBE1ad/s/KnaNYROi0Ubws+XES5+
7gZOndt6vzDZLXPfN7scqRf8bfCU2Zm91/FI07KrzpuuEImka/iU4OSvUmJ3CeaOxV2eypTDR+4Q
ngum+Ngi5f1fv9t8XjlwVKC/izVSlKUfu1zOdv8LHmaSRJeBFRU3v9sQdY495+P3ZgzonQ4tAOjC
cEki7ULeWlD13dFdq9/+XInYbsNfWzguZVeqnmfrE0WvNSmX4EULJLsOn9l88YGy7boknXQZAbHT
jYQueI/jsjf2wC58KMHm93NxD7cntFzzjXeiXeJ3HYuPPqBelzRrk2ZdEuEoEhCnc4/vTS2vaWDb
uw4eNTd6aqDBwWU4/We8+w/ym/gDX23/CedZFPxaBDpwuq6dAasdXYRIJBxHz9pk4xS798zmTep1
ScHvrtesS8I9PkeUmnEsPqGiTolvxC/s3QUvqKbteiGwIgD0ChChhIEorn6z4dNM9/fXv6UlSM5T
HiIRALoGPihhAsqC3xJvKgX9HLApXVmVmbT33IN+U8IGPYmgXQDwZAFJYgSEsixx79FCtU2b7eQf
8caCGTBoAv6IwMANAAAGAS7cAABgECBJAAAwCJAkAAAYBEgSAAAMAiQJAAAGAZIEAACDAEkCAIBB
gCQBAMAgQJIAAGAQIEkAADAIkCQAABgESBIAAAwCJAkAAAYBkgQAAIMASQIAgEGAJAEAwCBAkgAA
YBAgSQAAMAiQJAAAGITB4QDulBYgAAAA/Rjo7G7Q8cZEKBkRNAQBAAB0x6W0G8hAYOAGAACDAEkC
AIBBgCQBAMAgQJIAAGAQIEkAADAIkCQAABgESBIAAAwCJAkAAAYBkgQAAGIOIEkAADAIkCQAABgE
SBIAAAwCJAkAAAYBkgQAAIMASQIAgEEY4y9JX0qTl8+Oy6Sa/yTZtnw2381j3MTwiFAR3xw9nVDi
gxsjt+YrEeG3MnrTdBcSAQDQa/SlJHWAUlRJ8L+K/LS0r4VB//x4foQnBwEAALThsUgSKZyxZuYI
VCHOzUk6lZYjRUic9q8VSrRzcYTzU9fJIAXj52/xVFCI4ArtoYsEAL3L45Eknrf/0JF2aOSEsKnT
h29ZuiNBgpD0avzB/JC3vbmoOv3fcXGnbuRL1UcTtkKhT2h45JxgoRX9tyzrhyULT95FiBM6e7l/
3uGDV3MkSo7AK2JZZORYh2ZRoCSpZ+J2JV7Lq6iiEEfgMSwoeMaCccPsVPtr847FHjycnH9XqsTj
RyfRkFl/nz3V30ZLVmvz4pauj89DiB/w4c53wpxVly5KjFq4+5IMET4zt297gTy3e3nHgRslOf/z
9l1p18QVcqxVfOdh419askCV/5YLCkI+/fZvI60o8ZGYyJhbSmQ/Y2f0El8OlXti+cKDORSyHf92
3MfD+QgA/tA8bvM26RwwY6YHofp9NyNfUo9QfU1emkqPuDwnPt6jrBLnX9i/Y3lMKr23DfLk/Z9s
TcN6RP+W3Dq8bsexXLWlSp53MCZy5cGkbFqPVHvzLxxNvKA6kipNjX5z/RdHb6n1iKAUZdlpXyxd
v+l8uZb8WQnHTVJlT3orKUt9ACXJSL0mwz8In0kBQi0mMHn2vo3z1py8kEfrEYdESmnppUM7Itec
yKvFF3T287Wnj5LkZ4px5hTijFI6W6giO6sC/y3NzaE3I0IUJAQ9AoDHP+NGCjyb256sRIqburn9
yLdX7z71XeLpbfHHvjm2f3G4kN5ZlXwiRUy1P9d+3MrV35/691eLVKpB5SekleIjqNyULbG35PQB
vBGL3v7P0X//uH/1h8vC/Lj4qOr0XfuTJPSucWs+PZYYe/zQ21Po61ckxOxPLNWSPWFQqA/d81Fc
O3eLPq++4tq5fFpEuF5TgrQYs3Hq23fRBxA+L35+9Ovjif/+zzIvbCRTZhzcdDQPa5TIX6iymVXk
5VZQtaWZuTXqE7E2yeqrxRliuSrZEZ48BAB/eB6jeVsnHJGIl5584nBGnkRSIa1VytQjOKomp1SB
PNuIgE/4vIneAnPE9cWill9GdzEqZMhZmpaco9Iu24nzV81RjX3svMPcvOlNlTeS0tQSoMjet2P5
QfxDKZOoNkjzLxXJw5w7mthJtyHhQezMZIUcd45Kg8KoGwlZtCLZBoUNc+6ceUrcnLpSkrZ9hSoe
A1Wh0kdsMcuXvCISeA4VkVczKWVeRqnUtyIbpy708pDeys+9nie11yiUwMNHAIYpAHgCkkRJcsUa
qxHXhc9FqDR1k9q61BEl1b6TxLHjkepxE0momy9FKWmJwcpFQwh9nbkdEqNq6I6Y6mplYnFZ++vL
ZPjEzrN+DiMnDrFNTquS3UpKKxVSqXl0NuxDJnpoG1i1pI41rqLZHNa8r7JcRuFuoccIIcrMQ1W5
17MzKnDPr39QaHhe/o4McWbWrWwxfaST71C14QwA/uA8bkmiSq8ePqgaByHU399DYE7lnTuh1qP+
0xZHLQgQ2SnS/y/q/VM1Wk/X1pEguM5s1Q+lOKtUNt2lrXCQJI+Lz6FU1uWdf8Mmdn3g+4aOFKQl
SJTXfkngUqrcCgPCfbWZw1tTJ7yXRW+ZqXWZkr2Pvz3Kq0DiG8fPKuSIFxLk5WPnjDJK04+mSmi9
Y4uCOoopAPwxeSy2JDwEy7h+LfXK6X3/Wb6wuUPED5g13YOLu0KVaoEiBL4eIjxBVnorIa3GkKuT
+MT+ql9Vp3Zv2nclr5KiaotSjiSkFFGIKxzjqzKmS9Lidmns5VRpXsqRfdEf/XCtVscl7TzCQ+lB
mjI7JSmP3uAxKVhk1XXqypx9+49lVdM/6+XijNTvP/ti0y8lqn4eR+jvYUv/qMjMVuAs+bnxhCIP
J6TM1xiSnMGQBABqHksviRIfXhdzuO0W9VJJN5K2644d0v9Q6V2kvLQhatY+HpKWlsmQQXD9X1ry
ijjqEO7O1FyK/fJSrHqz84ydISHmDiGLZl/I3X1Bqsw/uuP1o7ttuYoq9fX5QeGUrktyRBMCPA6d
zFf/RWKFEpJdpZ4fdUislN7YsXBZHB/fQo1aZb3dXlIfw8fmJG7aJXW6Qm8Rn+QibxE3SXOnQi8f
PhiSAIDmMc64kWxbgbNHUMhf16398dslLUu3cZOOWvfCCCEe/ijKxArBxMh/TrQ37MrIBs/Z7YmZ
Oc7H3ra5adv6ePnRSwoQ1zMsen/0P6d59eezCaTSI66z3/hxi5eFi3SP47ii4HAf9VoFxPEPDenK
9oxTX9uSupLWI8LJZ0j47PnzQptXgvKxOUlzNSdPPFzFW4R+LVt8vQVgSAIAFSYl6bcNOuFOacGI
oCEIAACgOy6l3Rjo7G7QKeAJAAAABgGSBAAAgwBJAgCAQYAkAQDAIECSAABgECBJAAAwCJAkAAAY
BEgSAAAMAiQJAAAGAZIEAACDAEkCAIBBgCQBAMAgQJIAAGAQve8v6VLaDQT0MZ2dMYSFvIGAXiIx
5TsEPCH6xIUbeC/pU3SJ/s/f70BAj3np9cUIeHLAwA0AAAYBkgQAAIMASQIAgEGAJAEAwCBAkgAA
YBAgSQAAMAiQJAAAGARIEgAADAIkCQAABgGSBAAAgwBJAgCAQYAkAQDAIPrks9u+ofz0iqh/pSna
bSO9/rl/TYQzMhppRuLpXF7ItOFCc2QsVPa/o5afco769p0Qu+6OrS1KPHWD8g2J8LVBTweViZ9u
2Ha9rt02wnNpzPIwh65Ok2d+t/zzOwGr1izyYSNKcvqTDXuJV7asCnUkOx5Z9VvsuzvLwj58b64n
G/UU5e34DVHnnVZsXBT0tBQw0J4nJkkyuTz50pW790os2WyFQuHW3zUkMIDL7q5Scr3+umayjxWh
+ZNkC/moB8gl50/sOechHN8TSUJcN6GPrz2f1ONQmThh18+yOUPCfG30ObzX7PEnowAAEABJREFU
UdQqbiZfKS0otuSy62QKgUf/oSHDLbmW3ZzG9pyz6IVB7OZiJyz78RAA9AVPRpJuFxadOHN22rRp
o0LHuri4lJSUlJeXx+79ftrEcE9h/67O5NqLfIcO67Yz8lghhZOWbJmEmM+9vLvnDyVELH01aPYL
AlF/Sd7dyrv3f/5y359en+ji7trVmWw7d5HvYOh3AH3PE5CkO4XiG7dzo6KiWra4qPDz8/vuu+/Q
I+Tp1t/gi9YWnY7dv+fcrTIZIvjCkDmzl8z0buk/UaVX4mIOJmaUVlGErdArYtH8eWMdSCRP/yzq
/aMVCFWsnZZGHycI+fTbv4nSvojcUBqyKFR2NjE9u0JO8rzHv7R8WZjISnWposRVC/dTE2ePkSYe
ThNXUR6Lv13p88v6loGb5oBp88dJEuKT8QGEU9C4JStnhjiT9K43d2dSCMVGRcTiixF+K6M3TXeR
ZSXH7zqhyh7bycdj5ITwedOG8nvQa9PKvfy7v2flvfvTv2rLqwuv3clPy7J25A/wH7jiyGcHP/w3
MjFxGdDPkOvVJG/euK0ieNPH093V/T1KcvyTDQfYs7a8P8oRGQxVU5D4XdLx89mFSuuBo15cNDfU
ndO8T3438cCPBy7mlisQwXMNmvrygokDbVt2FiZ/s+tkSp6C4zYwJOIFf2XzBUuS1689pJz6XvTU
/s0dUsXt+C+izlkuWP+PCBcCAYzkcUuSTKE4fua/bfWoLW+88cbHH3+8eN5cjqUF0p/6kmPrNn6R
wR4xbXakLyFJTozfGiOuXLnl795cvLc0ddPSHUmU15RFk/24NZeOJMSv2SjbsHb5WBufmZGLpTt2
ZDjPWjl5hB2BSHusO1gxKKr0+NbEMcsi4zY6U1knNm3YvUpGbF8XKlDLBKXMOXqQGj8z+tsAPqUg
BYSkQ37oA37mTpwZvd+LL70a99H+TRschDHhQkHAkjUlmzackY2fv3ySM4kIrtAeFSVEL90v9h03
a+VLQj42u9TkSRQyhHo0Hu1Enbzu/MEErEc3z6Yf/9feBkrTcFnmxNRV82Z+8veYaStmrJhnYVCx
9x6Usiwhdq+7X/CUBcPleVeOn45fL2dtWjqKNjxhO9S2L3bmWPqPf3muiLh/JfmnvV8VV//jk1kD
ObTuXNy8KT6D8Jk8d/hAoiz99K7NJQ+UbCd8TdJlaLj3yW2/Jt8Z//pgtbrJC5IuFnO8FwSBHjGY
xy1J2H6Ex2tdHID3Xrhy9YWQ0dp3S1Len5bS8pfTtNVx73lTGSfiM9CYNaujJ6gsrhOCfPjr3z36
c8okjwg3ZfaREykyj8U7V77sRr8sw0KH9F+xfs++lClBk0XYBiQgCNwP8m8dDEo1V56/aqZK0cbO
XCUtXbL1xOG8gCW+zS9u4Tjcb/Kh+002dKPplE3Cd/KSRcG0fco5LHLR9fQNySnica972oh83fgk
Qbp5DPN3U7+6pVl5YiSMWDT7ZV/Nu3wk6n1unr8SsXRmXY385Ob9LXqEaahXnv7ygGfw4Ihlr95I
uTLiz2O0n1+RGr04teUvh/HvbHnLCfUqNqPmrn1LVb6jA/1ddq7ae+Z4kd9bnuyqnDM/5aCRC5ev
Hq16QqOHD+J9FnXuZNrz7mEuyjtnz9xU+iyNWhimUpnQQM+ta7cnae6PN3iCj83n1xNzXhwcSJu+
qjJT02r4/hM8bRHAXB63JN29d29USGgXBzg4OPz6vySdu9ubt7kCIRfJr6XdKiOF83xbZoA4orFe
TofSLuTWRAgU1zJKkeClkYLmzruV80h/+68PXbkmeUHkpisZnk+QkKv5TQr8h4vQ/msZFVSzJPX3
Hy60Ql0gFAkFzSMvrrM9H+XfrVQiTy0Wba6zSEimHftsB5oeFj5+aNeXNZqS3++OfP3P93+/R9XV
d9ilqJGV3hbb9Rdc2Hca/VnH+e3N2xwHVw5Sot7EepCfa7PeE44+fu7o0M2cSsoT3cu8U064vubZ
Yj5kuwd6Opy+klb4IMxecTunErmEDrRv7vXYuAZ5Widla/6yFYWGulw+/Wv2/aF4LClJO58ttw8O
F4FlntE8bknC82vYbNTFAf369bOw0D0BpMW8XS2TKRHJ47Zp7yTJ5pJKmVRJUcoqmZJ05pFtTDP4
TwLV4O06UyEJvlVr357k0leTVirxmI5U7eU6s7uaL8P9ILu2U4f0pShKe3KkZ3j0NvaerT/Hx8TE
x7A9QkOmzAyP8Hfo3fk4thUH27OvHD2vdW+1pNJv4igLru7pTi3m7RrUixAsG3abAmdbcoiG6uoG
JVLKFQ2IsOa0GWkRBJtDKOU1SkrZUE0hwt6abC0swobXpkpzXMeNdz99IDmtIjCcykzKUbq/Ftxq
ogIYyeNeKlmnUOD5tS4OuHfv3sOHdcgACC6XQLIaqYxq2SSrrZFS9HaSJGy5hLyyRNbaOVDKimqU
iI2367wkpZTWtioIJVPIKKwyRB9N23M9Q5ds+zzx3Nb/bJg5jLr6xYodx3Ip1KsoauV4fs1eKNC6
10ZgV3pH/FCmQIagEYLWclJSRveclHXVijYFXv2gWskibFgEIjhsFlI8qGqzV67Ae/F2gsRChntr
ijrUprTk7W6CcPULHUwUJ/56J+N8agHhHu4neCJrLwD9edySNKB/fzzf38UBeK+bq0EzbhyBr5BD
5V/AAyvNlursczeqkL23Jw+Z24vceEh8I13cvLO2NCmtFPGFInodEdYsNt2WOl6zJjtNLNP8piQZ
V/KQ/TB/+16ozbgDRSKqVtsucxvR2LB5r3g5URU5pYapQ7e4eAqlxfcdn+tHsjsasC15HOdBQund
MmeRQcXOdrS3xv2r4hatqCm+U96AjKTu5sXCKs1v5f2cywVKu8HediROReTKVhakZ1c2P6OaOxez
q5HdQDdrRNoNEtmhkqzbLT02eXFGkbTdhR18wv2sC8/Ff3OujOMX6g+GbcbzuCVp9PCAo0ePdnHA
kSNHQkYEIEMQBE2e5U9cio2L++X6tYzrift2bz9V03/aSxG07YYzbM7kMVzxnv/bffr89WupV45t
jTsm5o1bEK4yTpN8T3uuND/hVGp6Rs61rPJmGULSc7s37cMbr6f/sn9T7A0yaPIMUW/0+Elnbz4S
pyUkpuKs5uVVyiW/bF+y9IvtR+gMpJ9PjNuVVsZ19nPr+TrmdgwJGX7qiwNYfSYtfx3PsrVsZ5HE
pHdexzr1yxfxQ8cGGnBFRPQbNdxdkf3D3uTb5TX3cy9/E3s0vQdCKs88FHvs8tXsrKu/Htp2uJAz
/IUpqkJw9Av/izeRceC7vb9m3czOSj4W/835B/3Gvxg2AN8Fe+CEF/zR9dhth9JKaqrK7xyP/e5E
UYcLsweNDxygkJYr+UFjfcCwzXwety2Jy7acPjH8u+++w/P9nffu2bPn5Skvsi0MnIq2Er2+YTU/
dv+erTGH1euSlq1uWZdEuoVF7eTFxRyMW5eiXpf08gb1uiQafujsVYv2xx2Me1+q1KxLoockzmGL
QmV4YyxtpfIeP3/TslBBrywUsnKb+sH8sq0/b1+ZIletS4ryFAlQcvq+3cckCiXX3jvohQ/fmxzm
1svDCwu2xbjZkw5++G883+82zLPoWu6D+1L1uiQre5sfPtgxYf5UcwvD7pAcELZi6YOt3x16/+14
RDiFvDbtL4r408gYSMIp9LVg+anvog/QlqOBo2atnTtK8+kJx33Gu+/YHvjxwN7tJ9Trkua+07Iu
iXQZtWxVwze7Tm5eiefZWP1GvbhwbOquzHYX57j4BTifKSQDx4l6WeiBvsCkJP22QSfcKS3oOnLk
pbQb3YaWzBXfPfLL6alTpzo6OmJ7NrYf4fEa7h+9PGXyc64u6IkiPUsvlYzYtjbSl6GGUK0lHBby
RrehJUuLShL3Ho9Y+qqdUOA8UIjtR3i8hvtHf35zmlP/HnwoyGzkhQkffnSS89qatRP1MiS99Ppi
iHbbW+C6OtDZ3aBTnswHJZ7C/kvefCPlcsb5X3+1sLB4+PChm7D/0gXzLc3B+NiHOLu5vLJqwfWU
y799n2DOtqhXPHQZ5DZz9Vsk8WxaWKjyu3dKitMOnyzkBUaNAsP208ET++yWbW7+wphghP8BjxGs
PoHjRiH879lHWXB2V9TxMhu34QuWTguAD/SeEp4i5ySPCf6Edw5PQMDTDzFo1kc/z0LA0wW4cAMA
gEGAJAEAwCBAkgAAYBAgSQAAMAiQJAAAGARIEgAADAIkCQAABgGSBAAAgwBJAgCAQYAkAQDAIECS
AABgECBJAAAwCJAkAAAYRJ94AriUdgMBj52XXl+MAOApp/clqVuXkkBfAI4QgWcDGLgBAMAgQJIA
AGAQIEkAADAIkCQAABgESBIAAAyi92fcYAUA84FZUYCx9Mm6JKjxTAbeGQCTgYEbAAAMAiQJAAAG
AZIEAACDAEkCAIBBgCQBAMAgQJIAAGAQIEkAADAIkCQAABgESBIAAAwCJAkAAAYBkgQAAIMASQIA
gEGAJAEAwCD6xBNAX0JJUlMOn0q9lpWfL1ESXHuhp0f47JlTgx1IRGX/O2r5Keeob98JsUNGUpka
NTtOMmft9jluJAIA4HHzxCRJJpcnX7py916JJZutUCjc+ruGBAZw2eyuzqnN+3HDlzuSa5yCxk2Z
EzqPi8QZVy4kp+1YV8P9dmWEM+oFSJ7Q34MrIBAAAE+CJyNJtwuLTpw5O23atFGhY11cXEpKSsrL
y2P3fj9tYrinsL+Ok+TZ+3bvSFb4LVobPUfEVW+bEPr6surs5FuIxH0aCvUcK+/Ijd4IAIAnxBOQ
pDuF4hu3c6Oiolq2uKjw8/P77rvv0CPk6aZNlSpvHT4lRqIXI6c165EacxufCcHaU6otOh27f8+5
W2UyRPCFIXNmL5npzdfsKkk5+nP8kRs5EgXBd/bxD5gyZ3KYJ6f9wE1+7bOoVWkeSxbwLuxLuSZW
IHyRBfOXT2/JACU+u39LbEqmhOjvHzBjdii1K2aP+ey4mDCBece8SM9+EbmhNGRRqOxsYnp2hZzk
eY9/afmyMJFVD3KrzsP5g9tj066Ja5Qku3/QuOUrXxpmB4NO4GnlcUuSTKE4fua/bfWoLW+88cbH
H3+8eN5cjqVFxxNzr2RLkcfE4a1tuGvqS46t2/hFBnvEtNmRvoQkOTF+a4y4cuWWv3tzUXX61pi1
54hxr8yc4WvPJ5FULJZRSq2XUUqu7jkYMGvZ2lWeKPtg3KatO+IEa5cH2+Bd0vO7V61LofxDFi8Y
ypVeT4j5Mk+ipPx15oiiSo9vTRyzLDJuozOVdWLTht2rZMT2daG0fhmZW0p85MslMTdIn5B5a4by
ZTkJ+06+u1T5+bY5w4y2pgHAE+VxSxK2H+HxWhcH4L0Xrlx9IWR0h+2UTCFDbKEbT88OgDTjRHwG
GrNmdfQEB/rvCUE+/PXvHv05ZZJHhKAmL7fGNihyyd+DNd2Q4KG6r8QLWTT/5WC6S27S1qQAABAA
SURBVIJ7LjlpG0+fyp8XPJxfX5S4L03qM3N7zGQR3ScKDvH/YfnCk+Iuc+U0bf6qmd50J2vszFXS
0iVbTxzOC1jiyzEyt5U39uy6QfnP3h4TLlTlIczfYfnCE3uSw3ymu0BPCXgaedyLAO7eu2dvb9/F
AQ4ODkV37+rYqUT6Ihen3SojhWN8HZq3cERjvZxk4gu5NcicJ/LkVSXvj/7sRGJWeTcmKK7QTzNE
wpYmXn87QlZaIatHlFR8SawU+HsJzVsOHD5M2PW1eD5BwuZBHynwHy5CFdcyKihjcyvNSr0mZY+c
FtCSB1I4ZIxImZeWL0UA8FTyuHtJeH4Nm426OKBfv34WFpadt5N29lyklBbVUMhBj/e/UiZT4ukz
bptDSZLNJZUyqRJfYeTK1Z96HozbdfCTowcJgVfY9LAZ04K1DgkJLrut6UplRlfSuoB7bRTBt2sz
RUiynbhEV3kjCb5V61weyaXzI63EVzMyt7jnSCHFhXUrwta1z7OPgqrHVjYEAE8dj1uS6hQKPL/W
hSrdu3fv4cO6ztu5Qm8f/pmktCt5c0Q+3ZuTCC6XQLIaqYxCzbZeWW2NlCIEatUwdxg5cwn+JyvN
STmXeHjfjqgiYvsHw/lIb1SCIqlUtG6hFGUyJdWFEFBKaW1rR49SiRpph/NjZG5JPptEbJ9FkTN8
2W2lkOQ6C0CPgKeTxz1wG9C/P57v7+IAvNfNVduMm53XjIlClHcm7mierN0OSpp1Pa+yw9Ecga+Q
Q+VfoIdFaqqzz92oQvbenry2x3GdvSNeeWmKJyHNLcXDMf0h+cIRQkKScUtcq9kiE1+51rUlCdVk
p4mbM09JMq7kIfth/vaksbnlewaPFCjzcpVCH+9h/q3/fDxtwJAEPKU87l7S6OEBsXv34/l+XQcc
OXLkH2++oW0Px2fO/L9mb/w6dn1kxgvzpg3lo5q8jCuX0m5lSj3++a2XqP3RgqDJs/xvfR0bF0e+
NMYZm10S407V9J82P8KTRLU5cesO5vGHjwsVCqzoXfEZSsE0IR/3LGRIX8zdwuYEHF7z86at7Hnj
nUmqNGlXEq1IXYqB9NzuTc4zp/iyUemVPbE3yKDIGSKO8bk1HzJvUUD6uh2RRakRk4b7CXmU5PqF
c/loYuSqSWDeBp5KHrckcdmW0yeGf/fdd3i+v/PePXv2vDzlRbaFhfaTrUSvb4gW7Nu/5+iZf6Wd
UW1ie4yf/OmiF0Y6d1oqSR+8mh+7f8/WmMPqlT7LVmtW+pA8DyH7WkZi3LmKKoqwFXmFrFw9a6I3
FxkGf2zkpnX7t8TuX3sKD8fsR8x+KYw6mM5lkzoGTSTpHLYoVHYw7v1Y2nLkPX7+pmWhmhGWkbkl
BRMi47hu23clno69ehgXAF84JjR0iq896BHwlGJSkn7boBPulBZ0Hcz2UtqNbqPd5orvHvnl9NSp
Ux0dHbE9G9uP8HgN949enjL5OVcX9HRCFSWuWrifWrB2y0wt38epl0pGbFsb6ctBTxR9HhAA9Aq4
sg10djfolCfzQYmnsP+SN99IuZxx/tdfLSwsHj586Cbsv3TBfEvzp+rtXnn92KkKrsieb05QtaUX
9h3MJId8GOoMPRQAMJon9tkt29z8hTHBaEwweoohyjJ+/iK2Rv3b1idg8cezw0CRAKAHPHXOSZiE
nXfk5m2R+h3Ln/DO4QkIAICuARduAAAwCJAkAAAYBEgSAAAMAiQJAAAGAZIEAACDAEkCAIBBgCQB
AMAgQJIAAGAQIEkAADAIkCQAABgESBIAAAwCJAkAAAbRJ5/dXkq7gQAAAAyn9yUJ3IMBAGA0MHAD
AIBBgCQBAMAgQJIAAGAQIEkAADAIkCQAABgESBIAAAwCJAkAAAYBkgQAAIMASQIAgEGAJAEAwCBA
kgAAYBAgSQAAMAiQJAAAGETvewIYHzrv0aNHCACAZ50d/1nn5fMc6lWglwQAAIMASQIAgEGAJAEA
wCBAkgAAYBAgSQAAMAiQJAAAGARIEgAADAIkCQAABgGSBAAAgwBJAgCAQYAkAQDAIPokAHe3ECwW
/tf4qAkZDmFm1tDYaMRHdKYmNI1NxiTKMjNrNCpRE2RiZmaKM4wMh2Vq1oRBBidrgpCZqpSQ4ZiZ
mj569KjJiK8UHyGCYCkbGpDhmJngLJv8UeqDqWlDE9PrQ2NDo3H1p+c8IUkiaElqopTIcCwszOWK
h8jwNsMyY7FYZnUP65HhmJNkPUU1NhpcfbEe4XMb6x4iwyFJArfwRw0G1wxTUxMLc1xKdchwSILA
1Z5SGqwsWFUszc0bGoypxwRB4P/2oD7UGd5O1fXBtO4hhQzHwpx8+LC+scmISmhKGlsfzEmCemz1
wQQ9KZ6MJDWqav3DeuPUgcAnGuFsoLGpkWhiGZcoFlBVFTRCknAPwMS4RLGcYR00opHj9z9+jRuX
qKrj0EgZpQ7muKEalegj9Ah3H4yvDw/rjeiw4DrY2GRkKZEEq66eajK8PuDngoytD/QzpeqNqQ+m
pkbXh8cP2JIAAGAQIEkAADAIkCQAABgESBIAAAwCJAkAAAYBkgQAAIMASQIAgEGAJAEAwCBAkgAA
YBBPZvW2TuxcX/3nm68NseaaS75758sfSvr/NXr+nwegysvHoz+5XDn0pX8tqtsTlXLNOvDDT30v
bL42ZsN850Mx7+yvez56fuDVi02Tx/vaWTv3I2QFNZUF5zd9cslqzuy/jhZwzZHs8sEPttyubbfa
luU5++0vFtjV1iqpkotfRJ2+WtkxO6TLwL9+OBtnoDo7af2H5wuM+QwAAAADYJQkWQYvePXPtT8t
np5VaWVnRyHPl6d4Xto9950Hz384/41xd7ZXajnHOWzwwGOX8I+m+xnRc38jB43d9KHgh3cOplYi
ctD4TYMKtvz131m1iLRiPaIQ0fF2FXeO/RT1ZYFMa3ZI6+DZ47lHt76aUGnO4SiM+RYKAADDYNLA
zUoQPAhdPX27lEJUZWVpPW/gULa0UCKjagoLlM5D7YhOZ1CVv1+tcA8eZKn1eiRJmLsMDBhkTeIj
a7V+R8oeODVyx9eR70x155OddprbBQxiW42ZErVp/luTXLgIAIA+h0mSRLKtzJWVtS1/E1wrpP5U
kKJwN4fdWTRQfd3NCw/cwvpztexDstu/fr1PEvDh+v8mfxz9sqCTpjQUHdvx6sS173yWQb7y6huB
nXTNimdnb0dePr7py0vcSZOnD2HYIBcAnkWY1MwoRW09YWfV8rdSVovMzXHfSElixanFI6c23hWa
v2qW3b5WGjY2gCS0DL6ouqs/Hrz6409u46a8syBiWPq+tPL2+2vr6NHY7azUggkvevrOnzbCz6q5
K1b/4OrxK7W1ktLbNbIKlFNJiOheGgzeAKBvYZIk1UpSb6O/Rgxyvp5VilgkUhQVKscOsMY9IGcv
dumFSnmtoh4J6A6RJe4xKWQqfaiv/f387SnRL1umdr4gyeKiBhnVUFogoerZnfUEG5jwgI506R/g
oiw9nbV7z+X2u+1enMIOHsQjSyz7Wykllcb46wAAwCAYNRipS931g9s/39xxZCa2Ev0UteOH05eo
TYv3voJQ5aVNFx7IarNOFo5eunPVPx5Rd/Z9m1VtPw7RXaE7idcqXx7beehG2g9evH5KgD3LnER3
9sddq2x/u6T12A/fXjIEj9fq7hz6YdPlTg6uqMqrx+7OXb/+5Ns1VRlnVt02xl8iAAAGYVKSftug
E+6UFowIGtLFAeND53XrX83cnDTaZRfPivtAJjfChZvalaXCKId+VnjGra7OOBdulhbmMrkCGQ6H
bWm0Czcuh41LCRmOpYWF0S7cbKytqh/UGn5ej+tDrcwIF24krhAsM+PqgzWXI1PUGefCzcLY+sBl
s4124cZlWxpXH7pmx3/Wefk818UBl9JuDHR2R4bwhBzdqh6MOUkYcS5u4SYmJkZIEq5/ZqamuBoi
w7EwJ/HpRlRBOkWChf+LDMecJGknuY3GODbFJ5qYGOOslHZ0+6ipwdxwf7Um9KMx4rkg1dsCqfxD
6n+KubmpwIlbJH7wZOqDhTk+uclwR7f4LFoIjasP+KGSLCO8LRtRH+qNdfrac56MJDU0Nsrx6+mh
kZ5Y6V6S4epAkrgysBRGeaR+9Aj3kh4aoQ44Ray9MrkxLygOh03h7orhbrDptyLnEe47IMOxtLTA
lR6niwzFxMTUxNS4RM3Nsawg/evDP970m/J8fzMTVK1oWLnx8v0KmRGS1LP68Ehe97Dp8dYHbhPu
JVENRtQHMzMu27D6YMyLpZd4MpL0SPU/4277kRpkME3GnqhKFBmfKDI60UdNRiX6qId3alyGe5Ko
yvu2Pudi5Vr01+HTxrqYNtChOmwtzGa95LHxywqjSgkZnWGEjDz3UY/qQw8S7cGdPmZgrQ3w1GDJ
Jj58b4z/UEfTB629jBE+dgh4hgBJAp4O7O0s/2/duP6u1vh3E4uOjafe/r9LZQh4hgBJAp4CvAfZ
fbRmrLW1ufrPBktzM2xSaWy6dku656BhU8YAwwFJAphOyOj+770TTBBmLVuazMwaTEy+3p155Pht
nhV8ffhMAZIEMJp5s4e++rJPh40P6xs+/ey39CslCHjmAEkCGApBmL6/YvSoINcO2ysqFWujfy0s
qkHAswhIEsBEeDzzT9b+yeM52w7bCwqrP1iXVF3zdMSSBowAJAlgHG5C3icf/cmO39FdTNrle3i8
Vk8ZvrIceHoASQIeN2wLs/7O3MLi2nqlliX4gQHOa/45xsK8Y808fPTWN7uvIeBZByQJeHyMD3Z5
beJzz/W3NjExaWx8dLuw6tsjuVduVrQc8MpLXvPn+nX4GquxsWnLV+mJ/ytEwB8AkCTgceBkZ7Fi
3tDAIQ4tW8zMTHw8+J+tCDrzW/Guw3myukY80z/u+QEdTpTLqehPU67fvI+APwYgScDjYOo4t7Z6
1JYXRrveKaoNCfPwGtTx05D75fIPPvrfvVJjHJ4ATykgSUCf4+zAfm2Sh669TaYmb0UON2GZddh+
607luk9+fVALzoX/WIAkAX3O0IG2upz1NJmZUVzLznt/TS7avDWtocFgFzTA0w5IEtDn+HjYat3e
QLIaLC1QJz3a/8PN/QduIuAPCUgS0OdIKju7SXuExajBvKPDdKWyEXeOzqeIEfBH5clIkqkJNh2Y
NTYZk7qZmRlJsJqM8L3Non1vE4QxibJYZgRBmDYZ7kXQzAz/MzrRR02EEf5qTU1MVRk2JlHaK2+T
MX5jTVSPRmuihffaOVHEl1Zy2E2djpTJqI83pNzJkxqUc7o+kIRx9YHFMjWulNSVsNEo39s9qQ9E
E8uI+mBmampmYKJNjU1G3F2v8GQkCRerunyR4ZiZ4fbGemRUFaQfDMvIRNVtFRmIGV0ZjEyUZWr2
iPUIGe5BG0sSTtfYOzUzzpW1idrRuLZEs/JqCopr3V3pEH2PTEyw8eiRWUdjdqlEFv3pb/cVf/vL
AAAQAElEQVTvKwzNttH1QVUdcCkZsxZcnaipUZLUs0pojCSZqiXJkESV9GqwP5Ik4bute0gZ529c
HWXkMUcowS2c9r1tVISSR+iRcYniymd0hBJTUxPjEsXlanSEEtyR1JXo//0n4z/rQvDDozhsnL8O
e3NuVfzfpovSamM8UhMq/9mPOUIJVhZ8opERSh4ZWR/wm8boCCW4ShiX6OOHSQG4gWeX3+/W7jz2
ez1Xix5dvHj3w4/PK+ogTB5AA+Zt4HEwd9bgWTMHd9j4qOnRrr2Zh4/cUsVxAwAakCSgb9Hl9oii
Gjf86wK4YQM6AJIE9CG63B5VVT/8KPrXvN+rEAC0ByQJ6CtEz9msXfO8vV1Ht0e/F1R99H/nKyuN
iekIPPOAJAF9gqcH/9PoMEvLjhUs/fK9jTG/1deDGzZAOyBJQJ+weOHwznp09PjtnbsyEADoBiQJ
6H3++uawQZ4dPY18FXvpl4R8BABdApIE9DKB/oK/TPVqu0WhUP7fZykZ1yAsLdA9IElAb8LnW65a
MbrDxs1fpIIeAXoCkgT0GiYmaPWK0RxOu+/7j528c/HSPQQA+gGSBPQaM6YP9PVp5802v6Dqawgr
AhgCSBLQO/h42780TdR2y8P6huiNKeAZEjAIkCSgF7C2Ite8N6aD34wvvkq/X27Mx/3AHxmQJKAX
eH/laL5tu1XaZ87mg3NIwAhAkoCe8spLXsOGCtpuuVdSu/0/VxAAGA5IEtAjBor4b8we2nYLRTVG
f5qsVIIJCTCGJyNJtG89c9I4D8QW5uaPkBFOJdU+RmmPn8hwLM3NTc1MmpoMTtXM1JQkjHFOirEg
6SJqbDS4bZuamODiNcLRIsacIJqampQkqc/BbDYranUoLtW2G3fvvVlV1WjF5SC9UflvRcbXB2Oq
Q4/qA04UP1MjHH7TvoB7UB9YLDMjXJvi+mBuYH2gKGU99WQi6D0hR7eNTQ+NdXRL+xhVGOfolnZs
Wmekj1GTuocPjVAHXOObmkiFwsiv3nHNaGgw2N2iCc6uiYlxiTZZPGrS29Hte++E2vHbmZAuphUf
/+U2MhCVCzcT4+tD3WOvD6amRjq6ZRlfH7CMGen4mPZza1h9aHpk3ButF3gykoS7OVjsjfM33qQ6
0YgqaNrUaNpkYmyijxqNi9mgepf24E6N8cpu+sikqWfFq8+5kyeKAoc7t91SXq6I+SLViHTxKViS
jM9wY6MRDQhrQ5Ox9eGRqoiMkCSTxp7UByNbzaPmx4qeBsCWBBiDsL915Jv+bbcolY2fb71S9xBc
aAM9AiQJMBhbG4uPVo8liHZWmF17M4vEDxAA9AyIUAIYBtajf/1fmLMzt+3GtEv3jh6/gwCgx0Av
CTAAa2vzzzaMd3G2artRWlWHTUgIAHoD6CUB+sLjmX/2SVgHPaqvb/jk0wtyhTGhKAGgM9BLAvSC
yyX/9cn4/q7WbTc+rG/48OP/3bpTgQCglwBJArpHpUdhHfSIohqxHmXngB4BvQlIEtANbDaB9WiA
m03bjXjKf+0nv3atR6YmJv3tbDwc+Z5O9hwLsrJWkXKnIP++FAGAbkCSgK7AevTp+nEd9KixsWn9
xuTrN+53ceJAgf28kOF2Vm0+KxGgUZ5ud0rL96RcqZQpEABoA8zbgE4sLFhYj0Qe/LYbsR59sinl
SoZE11kky2xWsN/yiNB2etTMQGeHqGnjXWysEQBoAyQJ0A7Wow0fa9ejtEslXZy4ZMLo5709uviy
1IIk3okItTI3RwDQCZAkQAvmpBnWI6+B7WKxNTU9+nTzb13rUfiQgYOcHVB3WFuavzB0IAKAToAk
AR0hSbNPPvpTBz169OhRzJepFy4Wd3Giq6311ABfpB/Pe7lzzPVygQL8oQBJAtpBEKbrPgjpEGgE
qRxp/+98UVcnmpnNDhpqZqqvJyCSxRrsKkAA0B6QJKAVrEcf/HOUj5d9h+1fxV7+b2JB1+eO9XK3
5VgiQ/AU2CMAaA8sAgA0YD1a/+HzQwZ37B9hPfolIa/b0wMHuCID8XSyQwDQnicjSaYmJmamZiyj
fIyamZriE41w4aZybGpsomamLJaZSaPB/klVzlRNjUuUZWbaaMZChnsnMzU1Vd+pOcvMnssxNTWp
qJXXKbvyZMRimaz7YOzQIY4dtsd9e+3M2YJu82/LtnR35CMDceJZ8dgW8nql6vomxtcHFsvI+mBs
JTSlEzVrMrw+4LOMrg90JcQnGlUfTM0MS7TpUZMRbp17hSckSaamJEkgYxwQIxbBUrvfRgailiSj
3DTTzqGbSNI4X8skQTRaGOPQjyBwEZngSowMBCv+4H6OIwf0a9sNKa1+8L/bhVeKtMyXmZmZrHo3
qLMeHfzx1n/PiS0sup+tDx7ohozCt7/L9WKJyve2cQ6p1fWBNNr39iNkzFoEAifaRBrre5uwMLI+
0K0V10RkILg+kCxCn+fYAqVU6unsuNd5MpLU0NjYWPfQOF/L+KHKFAqjfC3j2stSGOVr2QSZKOrq
jHAVimu9pUWTTG7MYmV8j8b5Wn7Rz2tKgE+Hjc421rOChoocbHefv9TWLyzuQ+H+0TC/Tnp0OHv3
/utIP4b0c0JGQZggXDg98b1N1we5wghJIlW+txXG+mKXKeqM8b1tZmZhbH3Ab+GHVL1xvrfxf41M
9LED5u1njblj/DvrUQsjnuu/MGwU2dzzwnr04aqQwADnDocdOX579z599YhnaSG0s9G1l3QXuv1J
YKmjq1f70BgZAp5hQJKeKYI9hGMGund9zFCh83TV6iG1HgWP7NfhgFNn8v+zKwPpjY3uiTZWPxcH
NyszM51vdjlIEtAemHF7duBz2LPH+OtzZJiv6HJh8WvzvDvr0bn/Fe385hoyBDY2C2qD1c9VIKSq
JQ125g+VOjRJVv9kgoUBjAUk6dnhpcDBhN6zKmveG+Mi6vhZbNKvhTt2GqZHSKcksUgbc2TOcRhs
w5KUE2aI0qZKcpAkoD0gSc8IfI5loHs/PQ+2CzDjuHb8mAPrUcyXqRbmFshAdEhSgyIrX2FmYTfe
wrLsYaM2PaqjqAd1MHAD2gGS9Iww1us5PWfRVXrUsTOV8ttdrEfGhThlmxM69zVStVdv11Q91Dpu
yxSXPsGoqgAzAUl6FsCG6jGeA/Q5kj9Mix6lpt/7dPNvRotD7cMuBl9NVIXOWfYrhfcQALQHJOlZ
wM3O1sqy+4VwDgEmXIfGR8pHTSwz1Nyluny19JNNKT1ZqptfVokM5yGlzLpXhgCgPbAI4FlAwON2
ewxvwCNb7kOirp6U1xHNFpyCOzXrNyb38NOBsgeyWsNNQtfEJU/qkwWAyYAkPQtYW+q0SZtYWZiz
6afMa/PJh6nqe7eH5U0pR0saGoz5uKEDvxvu5P8qjNoAbcDA7VmAp12STEl3V8FzHJa1BXUzp1FR
h9osaXxY2XQ/rYFN9I632d/LK/zcnPU/Pv9+5Y27EgQAnYBe0rOAlXZJaqIKxOJzt+/lPCSdLKR5
Jo+a7UdUE6sitQE1IR67dyTpamGJ/l8d1ige/vvcRRizAVoBSXoWYJvr6u2y2L4eLt5k/T3Fwyok
vm5eWWFRVmpRlGzapJqW53PYqDcor5VfyC3S58impqbYxFTZQ1ghCWgHJOlZoLK2TseeBkVWbmFy
OcvNhjBD9VWPKrMf1eS2dlDuSWtQL/HTpRu4+9PtYT9fziooh+iSgE5Akp4FFJTWToepudCl358G
CUc5oXKZ1vXTvRjiUUEpv0vNbGhs6uKAf59L/W9WLgIA3YB5+1lAh7I01YtL7om7OrFCJke9x72q
B58eT5wbOtzNzrbDrt/vV8YlpVcp6hAAdAlI0rNAsbHjr0pZL2tEcdWDjceS+tlaezk7DrC3NTU1
yZWU55VV4u3osRDkIfR2cXDl2zhac0uqHpRU1aT/Xnyr9D4CnhKejCSxTM3MScLMzJhhozlJcthN
xvhaZtGOlo1zp2phTuLzjPEqqXLpa5x3XUtzcxbtaqh7L4JVDylsNlY7DzQIRUMDh93O2xEuXnwp
gmVwxTChzyXUV6uuV6YW3ktts/KoQyodIAn6Kznj6wOHjUs4RCQM8/bgsVsnHwc42OJ/owcOuFpU
cvDSDWX7QSXtUxJLplH1ASf6SGWqRwaCkyQII+sDroS4iPSpDx0wNTE1Nyc5huRWqWyglH8kR7f4
WVINDfWUMdMuuDZQlLLpkcG14VET8Yj1yLhEcfWtp3CVNrg20CJoamJcovhcXC2UDQ3dHlmPUH65
1NPJsBhE92tk4vLKxvatA1dffJtGVEcTZIIfjXF3Sp9uYmJ0fWhQKv/6/IguosIFuLlYsMz+ndTu
u+JHTY+wKBmXKNZQiqKMeEXR8R2Q8fUBV8KGxu7rQwdUERMMu9MnuLD+CUkSevQIF63hXoQRHZa+
EbdSI94z9PvQBBmbaFMDPtPwKoizyWI1GZdog+pO9Tz3tzuFhkoStjTXd3Kt1sDC92rso2ky8k7N
zBrxszHuXJNHj/4eFtxt1G+ffk7jvUSnb9xu2YLFtwf1AT+aRiN6SYiuD2bGV8LGBiPObTJ9hDNs
XKKPH5hxe0a4/Htx+QMDbNXVirq0PL1WEjEZC4L1t7GB3eqRmknDBllbQMhvpgOS9IygbGr6JTNH
/+OTsvOpxl74uu3JMivY383eRs+DSRZrxHNCBDAbkKRnh7T8u3crq/U5UlFPnb/1O3rKwTN6QaL+
Bp0yzM0FAcwGJOnZAU9DfpGQUtVduK46itr8y/mug98+FcwerVfsg7b05+vbpQKeFCBJzxTyeuqL
0ylS3Wuy65UNsedS71U/plVCfUeQh7C/ncH6YkHCQjymA5L0rFH2QIY7QVoXT1bgXafO35ZUoKcc
wszsL4G+yChIwwOaA48TeGk8g1Qp6raeS3XkWPgJXey5bDzbXSmT55Tezyouezbc74/xFPK6XHvZ
BViSKAOnw4V2NiOe6y9ytHPkcVmmdGHerapNys4tLK9CQG8DkvTMkldWmWeUV2zm4+2iY1UkybUb
6Wx2716lWKFrkbMFQejvGgWL0axgP3dHu7YbXWx5+F/Qc67JtwviL16DICu9C0gS8PTh5aJ9IRJL
4MRFNTVsZ0evsvtZss6i1NjU9KCuew8qGHOW2atBfqMHDujimNBB7gTLbPf5ywjoPcCWBDxluDvw
zQmtr1JT0tbCzNaJ21gq0aZHmMKKKn1GbXhiLmra+K71SE2wh9DL2REBvQdIEvCU4a1zrXaTIjOr
4H9lps85c3Qs0r5dWo66w9XWevnEUHvr7oO+qHlxmBcCeg+QJOApw6uftl6JGYvr5chmm5qySZN6
uS5DUreS5GjNfSciVEdIce14CuxtjbW1A50BSXrq4bEtsBXW1CgnG08j2sOxNDbUVSDbED/34abS
9Pt12iQJG5K6joJJmJkt+fNoroXBIRIGOPIR0EuAeftxMEhgP8DB1pVvY2ZiWlRZhS0a+owguoZl
4SFobwAAEABJREFUZjrGc8CfvJ5ztrXGf1INDb/fl16/W5qUnY+eafB8mRNPy/bGivv3znTlqi2n
pLyhy2/33wwNdNJ7vNYWnkXvBHoBEEhSX+NgxZk72t/DqXUWOcC9H6J9FdWevn7nN2O/xRc52c0L
CXSw5rRsIVksLxdH/M/frd+uXy89HX4ojEJeb6RLpiNXbnax19vFUf1ojIBrCZLUa8DArQ/BJoYV
EaFt9agFR57VG6HDP5w2nmNusLsMrEdvh4e01aO2YNPGmmlhHg7P7FBCbpT/s4t5RV27A57i742M
pUYOPsV7jSfTS8JmD1NTEyMcs9Lnqk40woWbaTPIcNS5NTTJtyNCrLp8f7ryee+9+PyXZ1JqFPVa
EjUxNTM1bWqfLJawJRNGY6tHF5e1sjCfPyaguLLKiAAk+E4fPTKylMxMTDjmFpYkYcEiLAj6n7Kh
UdnU+FCplNfX19brXBCE7xSbwvRMVG54DDg8qj16JbvD9elnaqK5U08nu+cc7ZCxlD2Q65l5Oj2T
HtV8w6shor35Gpjoo0dPbAXok5EkMzMzC5VjaWQ4tNtj2tWywQVmpsI4M7A57XvbxCAvgn8a6C7g
WXV7GD7mny/+KTbpUufoHThRFsussf3s0cQhnpZ6zAeZE2YLw4K+OpdqqMNSkiSamh6RhGEVA4sR
z8KSS5qj9qYYgmVGIDM2SfI5HKqxoVIhV2orQ4JOzkTP+nC3phYZyP9uFzaZmnLbz4uxzFi05JvS
9WGKv4+OU03N3V0cnuOYNsqrrpTU1mqvAA/qlVz9Jt1wBSRYBkzntcVc1WQaDfe9jdXI3EAH8PVK
ZX39kwn/+WQkqaGxUa6oe1hfb8S5WBoeyORGSBKu9wSLpdBv8W4HcGqKujqDHN2OHeSm55F4fLck
bOTnp5Il7Rsbp6mpnqLa+iclWWZjRPpe1tWWN9bT7djVbGQIlhYWtO9tSl/f2yxTUwdra74lx8S0
G60nzViOHKvfy+/Xd/ImTis+MtGzPlzOU8wNHsbSO3ZAVrHkyKUbnV/6JEEHBMD1wd2BL3LS3kUi
3T36D24qT86VsWx4tqRJ7cPO1a724UNJlV5uqpDKf7aFhblMbkz4PG7To4dUvRH+aumeFdvyQa8G
yOo7wJbUJzznwDdoLtna0mLx+FHd9t88HPkGfcg+ceggbFpCfQPOrTOP5+XsYsfhdqtHanCnRGhn
/PhITWPTo6QcfWcVsR7tOHex60FIwAAdVm2SazPYWnlPzvL24Js/kIofar1KaZXBvTagC0CS+gQP
J4MbniOPO7y7GR9PgV5OplvAPcqpOockPQIbszwcney43Y9MO2DOImwt2ahnnMjIrtLDopxTcn/b
f39r7G7sqmvi38Tcgqy9J8m8X1dPsm1IXaJ7pU1sKKDngCT1CZakMfaCqf7d+AAyNAYJUk3PGTGp
1zWWBCFydLQgjLSJ8Dg9laT6hsZtZy487DKy062S+9vP/ob0wMlGu7A+UjyorbdzCfd1EdRKCxRa
hU0qU6TcKURA7wGS1CdYsIwx0uGOks5BBO6YmJo+Z/jUPu4odXFNIzBnsQbYO5iZGu8IzZLoBYks
qX7w2clfiyq1eCxS1FM/pGZ+kZDSoEe8AzzdYc/VvpwCNVI1F7MKfrmR94u4Vofx58S1W0aE0gK6
AJZK9gl4wgsZRfjQgVd1DAQ4FqRx8WAD3Pol3y5AvQFuwG52WI969Cbr4ekt3FMF+x7j9dxQF0dL
c+Ih1fDg4cPyB/JfbxU81Ds0poMVx8zUyG9x7j+Q/ZZbiIBeBSSpT+hqUGPGYpk3NSi0v1rd7Gyt
Lc0f1GmZe+rCq4YJm82xNaXKZVpXEQ50dsBjN3lvzOm62vJ77ii2oVe7FTfv3f/t1u9Gr6ExImxy
Cz9duoGA3gYGbn1CjUL7UgMTG0fXSX7uIfak7nbt7aLd/069DkkyseI7BNhbOjn3myDkahsS4V6A
R298F8oxN7e27Gr1DcvGccSU4OcDOF2/6OqfULB5rVQau/D6t9yia+JSBPQ2IEl9Qm6Zdpf7j2or
Ss/lVCM7K1udJT9Ih0swXTaLR7XS+yni8sy7NQpLkq39slzzXvgIy8naWvdOMzt3x8HjRwxCcnZo
yJiBXfWk5EatR+sjmpoelVTVGHpWea0Cm6sQ0AeAJPUJd3RFAWlsalQ8fCBGXCFbV6v17eekYw/C
5hJdu8xsbdgNlTIdy4uxqQX1DA5pziZ16BrBGfbXGQtmjRgTwFFWl1XIOf1tLbq4VO1DZn0RduNu
mUHHV9TK485fUoJVu28ASeoTsOGmVGestCbqXvkjgbONJ5+tbTacx7bANletZ1K6PiYws7DyJGsz
pZSO/Wyip5LUZUQQFpso++/Xp/ceq3QOHfFc8eVTV3UuFK5RKOqYNHDD/Hrrd/1jlmDzecypX6sV
xnwDAOgDSFJfkVemK1yaqYXQgWSzLcmGBh0jGBuO9vZfrCO+Nil0cxLa8UcNcg2w0Wp9Nm6dVFus
LXRLkrLmZrLc/40XF0Rwbv54+ofT4kodmtP06FHpA4NHSX2NVK5IuHFbnyMvF9z95OjZajnoUR8C
M259xa2S8tBBz2nb0/QwN7fgVkMXn08qdMyOXS285+OqZVinvFdQeLyhXqFzKNHDgZuZiWnX38Q+
uHn525uoW8prHzQ0MtGV08lrt7C5bZyPh64D8GDtp8s3r8JC7b4HJKmvuFp07/4DmaO2jxUedTdO
0DW5llFUMmu0f+d1NI8oqusp/pqeDTRMTXvBi66yoaGilrmfg/2QlplTWjbOy8O7vS2vWFqTcqfw
f3p/VQf0EJCkvuLRI/Rj+vXFE0Yjw6nT8SG+nKLulJZ79zM4Sk8P/er2fIEy1dBQWFnB8BiM18US
/I9Dkp4CO0drK6lcfreypuyBDAGPEZCkPuT6XUmupMKIb/EVuvs8uPNlqCQ1Njbl6jRs6QW2ASkb
GwgzI2tLHUVhPeq5rlkQhLW5JcEyU7sNetjQ8LAPLOVY91ULjmDN0ZMBzNt9y4G0TENdO0llii5O
SM0tum/ge7ugXKrP115dY/TQr6au7vfy+z3RI5apmQPXytPBUeTo5MiztuVwrCwsbDgcAY83wN7e
Cf/V4/lEgDmAJPUtkhpZemGxQaek/363i73KpqZvz18ySOayS+6jHlMpe2DoKU1NTZKamrvSSqPH
a9iE1d+W7+Xs7MTjmZPaP9YlVW5SbNkcBDwTPCFHt6amJEGYGOVzFp/ItrAwwjMw7vBjjPMoTKr8
hBrxqjczMz11M8+Ry3HX7yN+PCF18fdiSwt6qSFuhKYmpg2sjqZuSW3d2ez8P/uK9LkgNuKk/X5P
fUF9sDAnsZRo/dC/Ui634+jV8nFZPXhYV1VX1/jokT5JqyoD6lAfWKYmzlY8Uj+fCv1sbR+ZmnT2
V9kFPaoPBGFpgcvJ4JNZZnTNb9T7cbRLlKSbTOf60C14dgKfa2lIog0NDUpDCrMXeTKShKssfp6N
TcbMBzc9ampoajQmHEAT7RTdyERVuTVCkkzoT7oat569+FZo4GBXp26PT8wpqGr2gtqcqJYM/5KZ
4+3s4MrndXvB/97M68IPf2fwPep6NJUK2SP0yJ7TTaSzaoWiUiFvNORzVqyBuKTaJkqasfrxbFiG
uEDhW7KLa6r0P75H9UFTgQ2vDyb0uT2rhAaf++iRKVZPg07sydfIPeTJSBJ+KpSyQX8Hz21pMKc9
QxshSY9UGJeoOUHiE42ogo1mTaZmpnUP67f/98IbocNHdek5O6+s4uiVGy1eEAkWi1Iqdfla/vp/
6csjQnlsi64veDIzx6CXOe4fdeF7W0JVS2Uye64Vl8TvXY0FB1uvsZm5TqlkEayKmmrDuw50/wh3
kloS5ZpbCG1sDQ3jwSZJ3OyU+q97eoSMrg8NZEM9pWwyvD404fpgampcoiSL6KI+dIEpPShhGZfo
4wdm3B4TuJ3uSb5SVC6d4u/D0eaWO7u47D//S2/Uu0FLamo//vm/80IC/dyctR6A9WjH2YtGDC66
Bo8ES6q1d0ZsrK16npolQbjZ2Rk3qLcgWEpGLsUE9Ack6bHyv1sFqfl3I4YO8u3nhDs41qrw9rmS
isTsvIyiEmQgCkr578SLf/J67uURQ1htPiQpq6lNzi06e+MOetowNTER2tkbp0eI9giOO24McjMA
GAFI0uPmobLhyJUs/A/1Ev+79ftvuYX9+DbYtESYmf5+XyqurOb22L/1E6E/344w64mLOIYvxgS6
ByTpWYBqbCool+J/6j9NTXrh+4/HDzacWxk1FdWCshEchjz1wLokgBHgiujA62IC0XzQlOcnPFX+
KgHjAEkCGAHXwsKsq85d/e3T1yoGB/9Ztyo9pCiq8ckspQF6EZAkgBFYm3c5ZCM4g8YPG+nKsbbh
sHV8PVJdZ0xUa4BpgC0JePKQZma6vlNj2fD9p44aM8i8NDn1wGclD3SPzKoVzPKfCxgHSBLw5OGZ
63ZZyeGi25d2xd9/0KWZSF7/sKEJViQ9C4AkAU8eju4AKg33xJf0cOUoqWGc/1zAOECSgCcPq2fx
byU11UwLMQAYDUgS8IQxVX/iZiwPG5SVMnD8+OwAM27AE0b19auRq64bGhsrYaLt2QIkCXjCPOoi
Pl2XNDY2FVVWNj2Cj0ieKUCSgCePzPCQ3PVKZX55WZ2SQsCzBUgS8OSpfljXaIhbkxqFIu/+fQr8
kDyLPDFJMt6gaeyJtCfVHpxsXI5NjM+v+lyjzjYx3mCsKqPH/dUutiVVyPQK8YaPLKupuVslfdTy
0b+J8ZWpJ/f5BD5tNvbRPF0fYT+ZGTeCxbI0N9fl4L1rLC3MTU1MjTCI0p6WTU0JwphbxnklWGZG
uEMzxSmyaCfPyHBIkiBJsskYb6omuGyNUyWCIB41NVlamBtxrqWx3/GzVA62cV/J2txClxsD3I1S
NFByqr7BlPYV1yZRXB9MjDAoNdcHY6KbWJiTKr/dRtYHllH1AddBkiCMrQ+EQV466ymq7uGT8Tz1
ZCRJ2YBpfFhvzD3TruZlciNqAxYjXBsUdcYE/7HicBR1dUaFAzDDbUYmN2ZWiMO2xDXDGMemJiZc
DhuXEjIcLCtdOLrtluoHxsSzxYqP3//l9fUsUzNnHo9tbt7Wa1IdpZTKa6sV2mNJ0fWhVmaEiRs3
b6wNxtUHay5HpqgzQh2wGFkYWx+4bPZDrMhGObrlsi2Nqw+PH1iXBDCIhqZGPChDKlW1YBF4yEE1
NjSAF6Q/EiBJABPBU/sKmE37QwIzbgAAMAiQJAAAGARIEgAADAIkCQAABgGSBAAAgwBJAgCAQYAk
AQDAIECSAABgECBJAAAwCJAkAAAYBEgSAAAMAiQJAAAGAZIEAACDAEkCAIBBgCQBAMAgnoy/JDMT
tcNZY8Ld4BMtzEkjvEqyaMyM8ASoSbSJNM6rJKnKMDIckiBMTFCDmTFeJQmjEyWJpiYzU2Oc5JoQ
rJ7cqdArYUYAABAASURBVInx9cHC3BgvoyoHxMbXB3NjfBDT9cHYUsKJPkKPWGbGeJU0tD40NDYa
4b6yV3hCLtyeLgflAAA8Lp6MJOHuRhOlfFhvjNtAc5LEJxrzVsSJNrGMS5RgEfhE43pJ+P1vXKL4
XKN9b+MOoXGJmpiYGu17G7+HjUv0kSr6hvH14WG9Ef2rpqZHLFaTcYnibh0+0Tjf20bXB5YZy8j6
YGqK0zUu0ccP2JIAAGAQT6aXZHQADEytXGFcCHklHRfFyOGxvE5hRMQkRAeJblQo6pBR1NU9NC66
ND5LZmyidNgYY0Na1xobA6On9QEZA6WkawQyCuPCkyCVjcbo+qCoqzOyPjQ1GV0fHj9PRpIe9SCO
u3FVoYfpGqdHmnONTvRJlFJPHk3jk0j0CdUH4xN9uurD4wcGbgAAMAiQJAAAGARIEgAADAIkCQAA
BgGSBAAAgwBJAgCAQYAkAQDAIECSAABgECBJAAAwCJAkAAAYRO9/UCJ0c2lqejKeVgAAeJyQFgTq
bXpfkr7dtxEBAAAYBQzcAABgECBJAAAwCJAkAAAYBEgSAAAMAiQJAAAGAZIEAACDAEkCAIBBgCQB
AMAgQJIAAGAQIEkAADAIkCQAABgESBIAAAwCJAkAAAYBkgQAAIMASQIAgEH0vr8kmtLk5bPjMqlO
20mPxTtXv+xJdnd+eeLqqE+SFQg5z9oZHelLyrJ+WLLw5F2EOKGL92wM5nc6odsDjKG+/NjK97/I
UCIk/Ou3a1/vPtsAAPQU6CUBAMAg+qaX1AIpnLFm5hi7Zm+YJFsohL4GAAA66WtJ4nn7Dx1m126b
LPU/81amVCHkNG1l3HtDue22rI57z5uLekLNtX3b4w9ezZcqCYFH2ILI5ZNcWlRQlpscF3siJau0
SoYQl9ffN2DWopkRnpzm/fK8I7s37VKfKwybObl/m+tKfvkscsMNOUIei6K3z3FTXbM6/f+i3j9V
g5D9lG3Ry/05CACAntHHkkTV5GRc57f0krjOPp42qC+RJx/8JFmp/q2U5CdsWC9Da6NUqiRN/Xb5
yqS7LYfKau6mJf0r7VZ+zOolwThXlPjIl8tjbsk154oTtu5o6+tcEBQeIriRIEH5vyRmT3tzmBVC
lfkJaTX0PlFQuAj0CAB6gT62JVHiw+ti3l26UfPv/1LE9W139354A3xNv9krdx/99NPZXiqRUFzY
l5Bdi1BtTvxWtR6x/RbhAzZ/ukh9QOnhrSfoAypvxe9T6xF7xKKV3x/9dP0rHu0ubOcxZbyQ/iG+
ejyjGv+/NCv1mpRO0XtSsMgKAQDQc54587ZoXOScoUI7l5FzZk5VCQgS37oklsvyUlPEqj99Ji95
BR/gMPKV2bN81AdcTciTy8RXrknUV5gc+cpQgZ1LyIKZEYK2l+aIJoWNoEeVNelHb0jqq6+du4UH
m4jrER7kDBYyAOgV+njgxh3y4f73wjrYklp/akZYFKVEvQTHzoWv7rBY8fo7E0iMr6yUUYiqrZFp
DrDnm6t+mfMEdmzcjcL/ZLVKCinUixY4zvZc9QEkzwNfQdKaN9ItYErQz5fO1cgzEhPTUI5q1Mbx
DxvpBooEAL3Dk+glmRPqFkxpFi5RMkmFDPUO8soSaa3qV23N3VK1mhBcEpFWPK7mgAqpevBYXyOp
VKh+sblWBGnF1uRKpqA0o0tlWW0HrbQZNjOItnlT+fFbD16gM80LmeglQAAA9A5PQJJIvgtf1fqr
sq7nqYw4x3/J77VuUl5S3L7r4sqS9H0Hj6lHakKvEUIOVzjUR72AMvvE9kP4gPL0Q/vjs1Vb+B6q
A4YPU0mLMiPxeDY2FVGStITEvI6X54rCpvjTJjC5RGXYFgSE+/etwR4A/lD08cBNG6RgSLg/OydN
gcRn3p14BvUyysz9MfP3t/zJHjMn3Iceyg2Ztygoe0NaGVJkxsbMj205wH7copdG0kNLrxlzvFLo
GTfx4aXLTnMJuUybTpq7hEwbsifjqnpirv/4UDBsA0Av8kQGbi4Raxb/NdRZNeFF9A+d+eGaIFvU
O3Dw1RYFOKl6YYTAY8oazQoAetXmpCVx30ZOCXK2VQ/huLz+QeP++W10ywGi6W9vWRnkwVd1gij7
ccsW/9Vfy5ygICg8TG04J4XhE4Q9W0UFAEA7TErSbxt0wp3SghFBQ9Afmdqc7Qs3HhYjImh+3IYw
oTkCAEArl9JuDHR2N+iUJzBwe3qhipK3xCRcyxWX0YZt+4hXAkCPAKB3AUkyBFlJXoa4jP5lP27l
25HBYNgGgF4GJMkASN9X41JeRQAA9BngnAQAAAYBkgQAAIMASQIAgEGAJAEAwCBAkgAAYBAgSQAA
MAiQJAAAGARIEgAADAIkCQAABtHrkiS/9tm7YSFv6Pi3KOpsufTsFzPCVsVlydEzTH3R9/PfmrI6
WYJ6g8rUqIi3IvcVUeiponcLoWdQRVd+3JeYXkq12ZK4POKtJQdLeqFUa4sSD544nVWNHhudU+xR
acuzfznx/dmi3vKk2BN6/YMSjmjO4s8nqD0NKSW/7P/XKcWYZfNneLJVWwi+kIcyEAA8ZmRFqfG7
8sN8g0b2hZ90mThh18+yOUPCfG0ek8/j3k2xvib7yM/xVrywCW5P3NlO73/jxnUWDXNW/6TEuWzi
lFLg6TWsTYwzKQIAANDOE/vslqoVJ/47If7UjXwZ23vizFWLQoUt7hkr845t3R+fll8mo92wRSyY
HzlJq3hT4iMxS2JR5M6VUzUO+ansL6OWnxNGfbskxI7uma9auJ+aOHuYJPF0mriKIpz8QyJXzg5T
Hdz1Xs31zx/cHpt2TVyjJNn9g8YtX/nSMLt2546RJh6mz/VY/O3ql7UEBVBKzp+I25eYkl1BCodM
XRY5L7jlnUZJM85s+TIhPa9Gidj9/YPmrZwZ5tYs3PXl6bt2bz964y5l7x0aNms6u2VwITn7xZIN
4pDNbSJZ1pf8uDIqrvaF7dte1eLisr762tHd2w/eypco8OvCLyhgyoLJYW5E10WnPjH90O64gzfy
pUrEtfebOHvVouEC7c5Y5HlnT+zZl0LfC5fn4Ttk3LTJL49tieiplKYm7NmfkJJRg4Res96LfL3V
NbA8+8ju7ftu5NB5w3c6efmyMNUtUHn71i85aL9q5zth9Out/PSKqH+lEeM2REeNtenw3KVZyfG7
TiRmlFZRbCcfj5ETwudNG8pvn09sK5i3jnYEenjp3w/TG5xn7Yyep65SFO4gJMQfTLskRk5BIUtW
zgxp6UbpVwJ0ZXhzdyZ+QrFREbS3UsJvZfSm8RXb3/wyPWhla6jU0tRVb8bJ5qzdQsclxfaNqFVp
wsg5vAsH07LFCv7Elf8KSnxnQ2nIynB0Ct9OhZzkdWwXXac4sevSpsRnzxw+dyU9Q1wmU3IEwmGh
kyMXBdPedWrz4pauj6d9Ose9HhKHaD+Ii/dsDOajJ8OTkSSKKj29bse1oJApy4bL0hL2HI2L5jpv
+buIfniV17cvjTkssR8zbfY8X+LuuYQfN2yUoLXRbYLWGpKSMufQftnE+dH7AwSyq3Ef7f5khZLc
+TdNq+tqLx1pcknMDdInZN6aoXxZTsK+k+8uVX6+bc6wlnOPHqTGz4z+NoBPKUiBFj2Spx2MLhKG
TH9p1fSSCweT4tfEoM2rI1VSIk09uHzlGalP0Lw1w/HFkw4mfbK0htq5OIJuD/JrsTHvH6rBNfKf
QTxZRnLcR+K7MqU6qpzAPyyE/2XKkVvz/IerK40sLzkhC/ks01J3sbSlxGxce0rhPX7cO4vcuLKi
S8n5mUVKLEmoa+rLEzds/ORcjcf4F94JdUO42R/6crls8fYPtNRUydm45etuCSdOXjLHWWBHUKWl
YpkStxeyuRCicoUhM19aPr4oYd+Zrz/aLdAIjTx7X8zyWLEg9AWcN5SbevjQ7uUS5ZaYcJE5KfD1
wE/kUlF1mLMNqhRn5tKBG/IySmVjbbhIkZcmpgSTfQQkVZQQvXS/2HfcrJUvCflsrC95EgU2iHTI
JD9oZtQiRXRs6TCNDYEtEJFIonqI+77cJBwyZc78cXhkd+hM9AaHuJhwuqHqXQKkIGDJmpJNG87I
xs9fPgk/P4IrtCdRBeoOpeTqnn1eU5etjfJFMorHyUqk20VscsSiyLh1zrKMnzdt2N3aLrpPsbTL
0lZKJXlSrseMZeF8VJGTnJp4aEcUYm9/eyjXSjjlvUjpR3GJ3HHLFwVjzSX5wielR+gJ9pL4Exdv
eVv1Agn14sui/pWcnDdHNMyKyjt18JjYfkrM2uVqb0QTArw/iorelZAdqgowawSiF1YtC1W53w5d
/nGNeOHP8efCR85063ovWXljz64blP/s7eoKioLD/B2WLzyxJznMZ7qL5lzhOPxWV52ry3GScN5G
TTckLHQof2HMsX1Xp/iEClBJyv4kiejFLZtfVZ0eHBbkFrVwd/y+/JD3vMnSq/GnKvq/snKTunwm
BI10i4ncektzSTuP8PHOp49iS+0QtX7l/ZKWz/X6MEiLZMuyE+LOKfxWrt00Xb03OGy6ek83Jl1Z
9ok95yo8Zq/VtIcJAcM8sUCfOD0z4HXPDunIJVlYIAIil03WPCD/oe32kx6Rm9+OoAshdKQnWrI0
JSGjPMzZAZXeiD+Yj3sHWz4YSjeACcEhvtsj15yITwvCXSGucKiIm5KdViHD1UCck005j/BXZmfl
S+q9RTLxpVylIMgDNx5ZUZ4YCSMWzX7ZV5OrkVrvx8pFJOSRZEVbG4K6CAjh5OjNk1VdswAfu42R
sckp4nH4Hg0oAXMbka8bnyRIN49h/s1d5VqkB+xhiyIjxzoglYZKs+hNwpmzl0wS0ReZMDMy7UaU
pl2g7lOs77K0EWfYnHeGNV8gbNIL4bgfeiT52pyhIXakQOThwSdSrETDgr2feLidJ7UIwH5YULPX
anOeyNeekFZI8dutvvTa+VKlMCDct6WR2/iM9+JK6fCQyCj6+w9t6T6QAq9hQiROy5fWd7NXFcmW
PXJaq99IPPIaI1Lm4b2tVx7efC5F1cpl6n/1ra2dEA0d1tJ7shKO8OfJc6/n4duU5l/IVfLbJz3G
k7ibcUVci2T0MWyflvLBO/2HisiWfg1HNCnUB906nqyaParEPyqcgsKa7XdtkYvP37hLCsOD7A3s
YOITb90lPcIntc1DsA9ZeiGjopOYcQSeQq4kbcu6b4+dL5LWd9hLEJ5DfZoLgSvwFnGVkqIafBFp
7pVsKc8ntPWFzPcd7sOtyU4W0/M+XOEIT0KSdUtaT9H/FQyZMtGDK7meLaFk+L9StijImasyXApJ
8bHPdsQduS7WSwU6IvT3an4KJN9TKEA1dyuVBpaAsXA9xvg6tN9k7yNqGTcSAk8eUrcLfdFZ2oge
7l3//v82zJv6lmru+69/ixUrpRUSGeNmcZ9ML4kkCa5Vuz9xx5IuG0qJB7pIfOYfHSOX8KRGVTiE
E7JjtzZIku3eNLmfAAAQAElEQVREYjOWJopkV3tl+L+KC+tWhK1rdz3CpznKGz7XWXOuLGN/5NKk
MvUR3CEffvteGN3OCNKKR7aaHggul0CUgo5zKcP/JfhtkzZn03tLNXspks1vWz5cHpdsnRagI1z6
n9j0S3LeRGd+WmK6zDlikpe2nrZSKlNgKeWShg55VSdSpTtm/3VH+x39NZHv2iGYtHgL9+e42DNf
rEn6gus8YnzYjJkhI5vtYiSX3bYQcF4o1bCOvk08A2vVZgiJ75qLZDJ65MXFL6ogZ7QrJ1sSQGXU
cHFL81eI0P7M3Aofab6EdJ6lmsMlPcOjt7H3bP05PiYmPobtERoyZWZ4hL+DvjeMOxp27LYZQM2B
Tg0qAeMguDx++4x2aBcqlAZphq7SJrE9ZPWXp5FXxMSZMzztBVxCmnZwy1Elxbx1JQzzKolFAbdM
YdA/l4W2tyMSfBGn89EqLWtbRXARK9uFOqKUskpFs10D/6kooxDZogW695J8/F+2z6LIGb7sttWG
5Dp3NnByRZOjdwY3P1ye0Fndi1bKK0tk+IfmeIVUigWCTce55OL/KsWlbZKuV0jxy7l5L6mK0Nt6
E5SifdVxGDZtCH/N1eNpQ/sfuUWJXgr36Vw4qkLj0uYVGdWajn5FpzqR5M1YM3OMXTurE1cg1Nba
SeHYV6PHvopqS9KTk4/vOxiVUb5l5xyfLoVBdZsKadvgnbIaiUy9nd4v8PQQUGmX0m5QRUiExZev
HOGmjE+7lS4tRcLJoubWzPUMXbItdEl9dV7a1YSjJ75YkU/tXP2yZw9nxg0tAS1XUL0IWu+uJZzy
E0GWm5oiZofFRGrsIXgCIQ8xE4ZJkrn9sAlCIlZ810oY4cvp9nCusz2XupFfqkTqAXV9TZ64psMx
dzNwl95bZbJBlOTWNWx7mOTRMiOjay/pGTxScDU9Vyl8xVvLJEuHv60cRB174CrEN9LFL4nUzaNS
fCGjhuM7lLZMUM4iAbqUlppX6602E1DiG0l5SttQkcAKtzE8TLual1Uq81fbNSlpVk4epWw7yOf7
hoUJ037cupuUomErdUUl4AjHevU/mpaQVhE2vaOlqcuiwycO6X80RSzjRU4wJLi4lcvISS/xi65e
OCrGoy+fLm2kXDc85kq7di5fOlZjp5dkpGbLCDyK1wS1oqOBnkk5kohkzpF4CGOOfHzsZacSjssU
gmkeHR8KNq+MDROQeSlpN3JKFaiTJKmjGVP1SD8MLAFS1R9p25Enef3tCJmYDq2sjueOzV4SmbLX
zMadU+wac3w8QZo3y2utOB1bSKjW0T7uW9Hdw9Y36BODab63SdHE2S+f3Ri/MCp7Wli4v5BP1uSl
pV4QO0dumNPZvM0VBYcIUo7FHvSze2kYWZqyb/+eDGXH6RZx0patNvPGC0mqNCn25xx+0PrxdCWj
utyL7IbMWxSQvm5HZFFqxKThfkIeJbl+4Vw+mhi5apKLvndDlR7+bD9/wXABUuYd3Z8gFc6aGUC3
JXPhlDkhieuStsS4RE7E1oqKpF0Hc0ivxXOG0Hl3Dpg18cSq2B1buJGRofTMy5atVzsa0qyE4dM9
foy5JecHhAfpnIvk+kyeN/7GJ1tjNlEzw4VsmSQHz7iR0xYvx/bjLouO6z95ycQb78esj0wOmTJ+
KLb3SDOuJGXUjHhv8cueHV4V1SmffRkvFY7Dh+EORen1+FOlhDBA1N2SO9ItaNa05KhDuzd5Kmf4
8vBMa3zsDcrnxXnjm2/HztnPk52QXIpEAWr7iCDYg7sfD5B54f7OarGW/BIXfUrpMz54hBsP1ZZe
2JdWxvWY5cbWkhzfTUAmpZ9KSUFCrjlb4OPWtToYUgL46s7efJSelpDoj2es2FyhUGRnP3KiR9yG
n+OOOi8Z7yzLSojbmlbWaSrQeDqn2GWBY30fxk9J2Zc2RRQikOUnxsbtyVa2dp3NeQIhT3ku+fA5
+zHOBJ5x83HrvkPQRzAvHICVKHLz2v6x++OTf/7XUdzvJZz8A8ImBgu1TrdZec/7eL7ss4Ob3kxS
Inp905JpJ7YktzmAJPDGYZITa1dWqC4V8uHK2ZoVAN3sJQUTIuO4btt3JZ6OvXoYCxhfOCY0dIqv
PdntfJUGghP00jzh9biVMVX0a3fIrA2R8zTTPfji87fbuWz58kT0SvW6pJAPd7asS+IMW7Q6mozb
Hrvx9RicrteMRTPJ2J/bWzmxtXW4iLwlDQob6aw7C+YOYSvXct3itsTuSMKWG669UOgxxZnQo+hs
Rr63+ivPg9v3pcVtwAfg/HuFTAobJuhcUwmBrzN58NbhrSllUtWCl/GRW+YE0XNY3XRJbEa+vXqL
2+7t+3a/H6telzR/u2Zdkhqej78zkZzP9x2q7hOp+k1JZZTQz1M9+iBxV0uAktP37T4mUSjxFYJe
+PC9yWHaujWkW8jylSXbd52IPocLvM26pC6yp28J4MJ0m/rB/LKtP29fmSJXrxKa7iIYHxkljdu+
a+PrW7GaDpm14CVq68+9NnbrnOLELo+3Gx75wUz07xNLJu5W4qoe+sLyRfnbd7WM3DkjF0Qulh08
vDXmsOwJr0t6lkNLahY0LojeMlNLP6LrvYxHtVxwa83UbWsjfZ/YCw0AugZCS/4RoKS5+XlF1w/v
uoWCIqeIQI+AZwqQpKeN+orEz2J2ZBP9Q1+MWhkkgHC7wLPFszxwAwDgyWLEwA1cuAEAwCBAkgAA
YBAgSQAAMAiQJAAAGARIEgAADAIkCQAABgGSBAAAgwBJAgCAQfSVJFFFqdtXfzgrjA7ftqQnAch6
JUKWIXHQOgf8eorpQen9IcLtAcyjjySpOn3X/sMZxMhFiz/dtnr5xB6EzlLFqzqeUdMjhSB5Qn8P
kaA7H/jqBOmAXycuSZToGaBXSg8AHiN9841bvUJSquD4hs6aFsyIj7CsvCM3eiMAABhP73/jRuWe
WPLmwfyWv0mPd75dPdUNdRW2TEc8r9Z4VRrUnmh42Z9FrUrWxMDKVIUnG7MgctVMtRMrLRGy4hYp
Ns2Ok8xZu701hJbHkgW8C/tSrokViC8MWTB/+XT69JaAX83QjnUifZVdxilrhyw3NW7rzylZpXRg
OJHXyOmT50335ncRRavFTcq0+eMkCfHJqohyQeNaA4rVF32/cH283UtLRHmHT9ExxWjXS3pEQ9NR
eh2zTZXmHMM9qeT8uzLEEQqHBYXOmhPmY0cXReSG0rAN870zdITbqy06Hbt/z7lbdLg9XIZzZi+Z
6U072am8Ev3mDvHE1dv/TkfakGXtW7LwzF2fmf/ZNllERw27vunNL68FvR333tAnHlgV6GsY4ZyE
FAatiuEd3hqXSKrCQlmxhQJSmrqvi7BlOuN5aY9XRQ+plNKrO/Z5/XXN2ihPlHdq96atG6PQ2k0z
Nc67OkTI4qIbHTJJH3AwYNaytas8UfbBuE1bd8QJ6DBNWgN+Sc7u0B2nrB2yrBNRKw5mc4dELJrs
x0fSrCuX0sTSid58c91RtNRn0lHhfuZOnBm934svvRr30f5NGxyEmnhNSBWf60Q8OS5y83wfrvh0
TJxe0dC0l157avP2rI6Jl3nNWDA/UogLSiHOa/XV3VW4vfqSY+s2fpHBHjFtdqQvIUlOjN8aI65c
ueXv3lxVcJGUjHxJvUhoTkmz8uko9eLredIXRM6kTJyTJ20bfwUA2tEHAzdzB5G/0oPbJiwUrr66
w5Zxu4znpSVelcbFOnvMssjXg2mP1yPnLF6eG7X24In08c2RWttHyEKVnXPJC1k0/+VgupuGX+85
aRtPn8qfFzycryXgl/xa13HKWqgvSdl1IpM/7tNtb45UZ2NC6MuafV1E0dJsJHwnL1H3m5zDIhdd
T9+gCSim2c33mrfs1RBag2xeXjb5wsKf9YmGpq302iMrzZYQfotmRzb3noYFt9uvI9we7vOeiM9A
Y9asjp6gcjo+IciHv/7doz+nTPKIcOOJ/O3RvuvZ0nChc012WgXXZwhfLL6Uq4hwxjJ9S0w6q+Qe
ALTwWBYBdBm2rJt4XrrgCtvEwLLxCfXgSPIzW2K9aYmQ1fF0vxYPylYqz+2lFTLtjlm7jlPW7jaT
shRO/sE+dlp2dhtFSygSttjduM72fE1AMTUE4TZU1FxAJNdZqGc0tG7hOvsIlJm74rbsS75W2nly
TUe4PSQXp90qI9s+Ao5orJeTTHwht4Z+vL5eAkqcmVtNVYovFSHRpLBxQmVeWqmsviY7oxQJh4r4
T6EjT+Cx8DhcuHUftqyLeF66LkrSoc1a/1IFGpLW0766kbYIWR0guOy2V6bj21A6A2Z1Haes4206
s7Wk3G0UrQ4BxVR3oQ4o1nyDBGneITk9oqGh7rASzdu82gmbhGLjEmKRk09Q2PTwGeNF6gguOsPt
IaVMpuz4COiIT0qZlD6AK/QWcZOw+kjJ63mU/RRfD59S+/i062KJKDNXKQj1AM9zgC4ehyTpEbas
i3heOqDDk7X5S90yzfWa5jccHXHK2kco0HKbzfRdFC0jS6/tFexEUz/4aOoHlCTrasovCXs2xIhR
dPSkLvuY6jCZshopfgZ2mnRktTVSisBqq4rvojYnXbmG8qX8IT4CG6G/kHsq/1qGgg5Uq4kvAgBa
eCwDNy4dtqyMDlum2aAJW+apCltGx/NS0PG8mg9Xx/MSquN56YpXhccIWeXNf1RnJ+fLBR4jhL3g
iLqrgF+qOGXzQu2VUrGWcRHfY5wvuwxnvrPpSnsULdRzjCw9LeDRVvDLC8KH8RV5uRXdDfo4Al8h
h8pvE426OvvcjSpk7+3JU/3J8wlyRuKrh5NLub7eQnVwOiQ+fvDqXRKrlQ0CAB08Ft/bVl2GLes6
npeWCFnqiyrSY+Pi0OQReLo69cT2cwo/bH62Qz2nU8AvXt5W/eKUmbuELJh8fMXB6HXEktlD+VSN
OOPKJYl35LpwUddRtHqSW4NLr12qVG5C9GdXSP/gcf5YwhR5p35Ol/JCVHIm7TJdQdDkWf63vsaP
gHxpDG20Tow7VdN/2vwIjT2e5Pt6CKgz+RL2OH+VNYrrMcJNeSFDQfh4q0JOyq99GfXuUfZfd659
3bM3CgJ4Vng84QC6DlvWZTwvLRGy6PcwgafAZrKTYvAENt0LG7Ns9aqZbr1StTsF/Fo9Tlecsk5w
fSdv2saL+2z/v1aewXm0FTqLglS9lW6iaPUEQ0uv3bokku8stFOmJ/+8aX+NnGT39w2IjJkcEezQ
fbJWotc3rOZjI5Qq8he9LmnZas26JHVRCOhYtXdluE+kspGZq/pNGWJs+eaDIQnQzdMYDkC91tEr
euffRvZGtwgAgD4CwgEAAPB0A5IEAACDeBpDS3KGvfd5AgIA4BkEekkAADAIkCQAABgESBIAAAwC
JAkAAAYBkgQAAIMASQIAgEGAJAEAwCBAkgAAYBAgSQAAMAiQJAAAGARIEgAADAIkCQAABgGSBAAA
gwBJAgCAQYAkAQDA54eQYQAAEABJREFUIIzxl3Qp7QYCAADoAwyWJEM96QIAAOgPDNwAAGAQIEkA
ADAIkCQAABgESBIAAAwCJAkAAAYBkgQAAIMASQIAgEGAJAEAwCBAkgAAYBAgSQAAMAiQJAAAGARI
EgAADAIkCQAABgGSBAAAgwBJAgCAQYAkAQDAIECSAABgECBJAAAwCJAkAAAYBEgSAAAMAiQJAAAG
AZIEAACDAEkCAIBBgCQBAMAgQJIAAGAQIEkAADAIkCQAABgESBIAAAwCJAkAAAYBkgQAAIMASQIA
gEGweEIuAgAAYAbQSwIAgEGAJAEAwCBAkgAAYBAgSQAAMAiQJAAAGARIEgAADAIkCQAABgGSBAAA
gwBJAgCAQYAkAQDAIECSAABgECBJAAAwCJAkAAAYBEgSAAAMAiQJAAAGAZIEAACDAEkCAIBBgCQB
AMAgQJIAAGAQIEkAADAIkCQAABgESBIAAAwCJAkAAAYBkgQAAIMASQIAgEGAJAEAwCBAkgAAYBAg
SQAAMAiQJAAAGARIEgAADAIkCQAABgGSBAAAgwBJAgCAQYAkAQDAIECSAABgECxkOA3VeclfHs3M
liMXj9DFM4Z7Wqg311w4efjrzCoFQmye87Dho+YFu9vofX2qIjNmT7rNi68v9uLoPkp+6fC3MVn1
qt/mDv1EL4f/6U+uquQf3t298+CpmtZDeb7T/jVDZIMeZp3cu/4KmvDG3MgB9Rd+2Lv1tvW8v70+
ScBCDSXf74w/WtlyhpnPC2+sDuaTDwvidv50tsZ22oLXX3dF1w5/u7Gw/8qFk0dwUfWtI/88mE8n
Ys52EbhPGv+nP6tT11lUHZJQpTLpzdWBPFSduXH72VzXCZ/P9uNIkj7edbVak2F0/9oP7x4rVrae
4jDrb69PF3RRlPILP3y79baqWMzZbgN8Xxk/eoS96viG+0e+2Rtf7bFsyfQx3E6nFdPpFiHrCa/P
jRRZdJ1hUmcJ01fKTU3afSEvT44c+g0YPXz0tGGOXTxFANCNEZJUfSvu8NXsBluffo3Z+f/bcc7x
kxf7q+qfvLyi0abfgGE26H5h4W+Jpwn7N7rUl7Y8LMrMLOSK3hugz/HmIt9BA1D5paysfx9GNm9F
DGttbLaBw90dVDfl6MZnd30ZFs8vaARVVPxrVqmC4/r8YGcfVzbZurvqt8zSaa7O2tJn8xoUJUVZ
X++XEwun/akL3VUlgSoV925lXa4xc/P19eHyPF3NcSoU6gZev0GjXenSIFl8X64+zwkXi8jxYcm1
25diJPVrF/7Z16Lr4xuqi0tLkBkbC0q+VC5y4XSZ4WY6l3DD/WunN5wpVPJcR/uaV0tK/5d1fwJI
EmAkBktSw/3C29n1Zn6Tpq8c/PDHb+KP5mXlyvrTosBymf5W5HT6mIdZ5w5uvPBA3tCg71Vlxf+9
KR8Q5OdmocfBZvwxz4+bZF8/rOHbmNv3C2UNw1paLMdl0vhxvvpcRHW0b+BYzwHpuVmlJQK/18O9
bNrvLr91O/d5x86nuY2Z8UmweebR72Oy7v6WJx+NexBdJuGLHl6TFVyuMR8WNO51Vz1L3Kyf7+jX
cZcN6Y/1mDETJtk/+N/+7/5dVF5U3eAr6DKtBlqJCCff5y1u/1pcWt3gwmHpkWEtJdxQfk+qQNYT
p02bP4DeQT1sMCTbANAWwyWppgzXP44NS3opDznYmKNCafnDBqQRBfUo6QEeuvkFRczz4ul5zfu3
Mq+h/pGD9W6BDUguKbgkqUccfr+2PQh5yS/nki7hDSzrYcP9hrX2X+S5acm7bzeWSOr1TIHtNMCl
uuDXwoDRWnezeJ6+zrys/JJ7UmVXktQNyopbPyZIiYd3yxEi2u1pvJf12/c1dFfDxmnQn4e56Nnp
oGT3s6sbkZk5u1tdfliaKWmwGSwawSk9e6EwVza8nw3qHi0lzHLox2dfKTz1w8GawIBJQV6eXINr
FQA0Y3DlaZTLcKs2V967El9o7ocrcePD8oetl3MYFDDx4e3LWaWZ1zIz/Qb8WaBHAg33f7tSauM1
zYeL9KKxdM9/vtxD/2IHThrt1+6sqstXqlQ/2Ao3rzaS1Fh0+3oRMgRu/zE293/JLPTRcQcEy4Ie
fzU0KlEPkBf/eqVY/bODftfcu33qniqhftYjBqu7MF1T3lwsiDdokE93uiCvKMyV40Tl1cicqL+f
KZH/yUYf3etcwizHwRErH/53z7n83y4k/Hbh4uhJ0/4aCAM3wDgMliQzwsIcqUybX73YeOmHb8+a
Wdi0vpBZjqLh80XDX/E7ver7rF+ulI7WmJm6orrw+q8yh0nDnfWuxLbPTxo72qLmUtrFs+f++6vr
jFbh4/iuXRKhbeBm3ca8jfSCxfbxc//v0ZuX7Bu17lc2PMT2II6FOYGMh3BrY95ut6fZ1q7/tVQm
NtxDsbEbMHqYu2M3T7ahJL+kHDWWpyVsVf1diM1JXpzuH4HWEmZxfIOn/ytQXnjrt7iT1387lxwo
mjFGnz4XAHTEYEnCNZ5DoPslFQpK8DC3oh43XQcL9eROgxzXTdVPgsvGhk9FQ0P3PYgG6bW0AuWA
cZoZIn0wsxgwYMAwe5YLKvztp8L/FT54XsDvA+MFi+3q68fNorsq5p33ygtvl9Yg8wH9rBnTHcC2
pHGTBPoVY8OD3MIHiOfx13A/F9aDXxPO/lZcUN7Qn2NwfaCRV0sRl89hcQYMHj0963bM7Rp6LI9g
+AYYgeGS5CAa5HmuNDPhyMbMxuxKPEbAtgN6B1V9dcM3V5QC5wH2Fvh1WYTMA7ud86Ln/m/+t9g8
8NUBBrxTG6UXfk26b1FfdKtQgcxtuGatetRi6aDng/wmeHUtVfKsy1cuFRWXYPWUZH6fcN/Hd+Sf
2kzqkxYOY7xsT12o6nBaeVbyl7ell+9hk9qgP4v0tJcZSqstCc+4jQjy89RzVKuV+vJfz/03V/Xm
sOnn++fBjhxZybWKRt4ArxFe7jZIrsz67debxbnVDQO6fTFoKeGHhRcOx9wy9xE5OyDp5dv1yNxZ
85YCAIMxvOaQ9r5/fbF8x7lb2feQg1vAX8PVK1NwA+Z72jeeKsovKkJsnuuESaGvDOvW7ivPTrtd
bh8Q6arvJJmK+rys63n0DzM3vz+93s6I3mLpQDxZ/9FdS1JDTWbapVPqNTjYppNWWs4bPNrVovUU
loWb72DRheS89ucpygovIzOHfr7Twv80oidK0SUttiSEHNi+vj2zGT/IzLyeqfrF9nAYPdhRKSks
rEe0WZreZu7Qj0dkSq8Vy/9s363Cdi5hi35+I5+vvvLbzeuXkbmLx9C/jw+FURtgLCZyyT30pKCq
b375TTIKf/29wX3U1wAA4OniifavlQ9ZvmPG+YlAjwAAUPNEe0kAAADtgc9uAQBgECBJAAAwCJAk
AAAYBEgSAAAMAiQJAAAGAZIEAACDAEkCAIBBgCQBAMAgQJIAAGAQIEkAADAIkCQAABgESBIAAAwC
JAkAAAYBkgQAAIMASQIAgEEY48JN8suGeRtutff0zxu3bu2qCQ66/cqWn17x/r/StIUHEIR8uvNv
I+3QHw9KkpESfzDxWm6FVKqQ0/FvCVuBPd/ZXiQaOmZSSIgnBB4C/nAYI0kkXzjMRyHFTYiqyRer
g8TXJMXs9vN8e6qbLlEi+EIv78oaCikpaeldKb4Kr7+Q9s1NOrtxexxfRJabeuxsXhVFOPkGR0xw
6zOH2L1HfXV67JdRh/KbRZrtJGDLpBVVklL8Lz/jRsKhg97L1m6Z6QaBY4E/FMZIEj94zqZg+gdV
lLjqzd2Z6vD2shvb/++MaPNkHyutJ9mMfPu9kaqTxAc3Rm7N54bO3/LxcD7qFShpVuKe/XTHjSNx
CXkKJEmevSvm/UNi+ifXY8aayMixLmrpkeVeiY/dHZ+GhV4pq+xR1EoAeBrpTVuSMvvgpl3XpQjo
Bqr06p6jKj1CzrM2rlzSrEcYrufwyDWLpwgRAPwx6WXz9t1DcdvPliOgS6RZV7Jlql+igHE+nQxG
dsLwIGcEAH9IekOSuEMWLwtw0vxRk7R19+kiCgE6oSiZormAtBqwOT5vb0pM+W7P30VgSAL+aPSG
JJGEIHT+8leaX+zSG1tizuTVIkAHJB9Pq6l/iq9kS0C+AaCVXorjRtqMXLB4cd76HRm0RVaZcXDT
Po8tf/c21swsz/vlxOHkfHFRqVhcI0cER2AvdHMWBYXOmDZcaN7mwNLk5bPjMts0anly3OshcW2O
YI9ZFx09waHNlursX04cTxbn5ZaKJTVKPO8udKYv7h86ZeJQoVbbfH15+tETh3+5kSepqZIp6dkx
kVDkKfQLDQ4LEvHNkaFwPYNHClKOS3CHKX/Prqsj1wQLDL+I3sjF55PiDyVfK6qRShXq+xW5CUVB
w8eFDhHZae+HUaXXj+1LvkQXUWmZVIm4vP4CZ6GncMz0yRG+bSPZVqf8X9TaUzVttjjP2rk20pfT
esBHUWvPtTmA9Prn/jUR6vdXp8eHhOM+3/nmMCskzU09vOtEYkZpmazZxi968T87XxWZt8nhweRL
eaW4kuAcElx7IX6Ons5+QcEj/UUC7XMsT/7RA93Se6ElrdymrpyfuTTugsq+nb8/Ls537fKxhgdi
rsz5fsOOr9OaKzHJsyVr8Lx4Dv6XdvX0kaDlH8+PaFmwQ/JE/kI8M6VZWIBa1xa0HCDkEi1/UZXX
96zbEZ+hUP1FKx2fUkjF4kz8Lznt8D6vv368+HX/dnmWZSVEr95/qdloT/Dt+aRCmnfrAv536swO
xO4fOm75yleHGbSuys5r1qKQ9HUpZQhVndu93d85anrfTPZXXo9b/WV8dnOrJnlOfCQTiy/hf8kp
8THIVhQ07735U33bjh8p8S+7o2JS7raMLfk8SlpzNw//w7eckjB7cdSCoc2tkeC7eXiLKihKIRZX
aJsgJPieHt5F+ICW9SLdQZWn/3tH9P58ue4jxGd3R29IyW/JocCelNXkZ1fkZ99IOnoGJ+rkH7Jk
zewQ59ZCZcqjB7qjN6Pdkm6hy9fkiVcm3aX/qjhOr1RaHOZsQFujipI3rYhLwt0HRHhPmx05J2iY
M91aqMqi9FM/b4+9WiZO+9fC0rubV0aqa4/d0CWbh9J19EhMZIxqEUDQzE0bQwU6Lh69Iu4CfXH7
cSsXL58uau7EybOP7I6OSSuT3vp6RUzV5pVLWqpmaeoWdaUUBv3zg5khvg4tp0hSU+K2HkwSK+6m
3cqTUcPsDJGU2orsDLFM84fiQkxMNLkyalJvq1J9ybENO2g9IoUz1syfEdTad5AVXTkWu//r5Iqq
vBuXShVtJKn62r+/XLVftVpKMOSvy2ZGBLmp1Ecuyboa/+X+49mKzP0xkeL5W9aFqbqrHJ8572yf
g+8oZ8ubG+l+X0eaD6hMjZq944Ks/U7+kOXbVksppSw3ccvWq1V4C6XI3vUlno7kirxC/If7+bJl
GcnxR29VtZ4jv/bvGG05VNiZWaIAABAASURBVPVoDu3eFHujCinLMm5kSpQtksSgRw90Ry8H4OYH
z1y1SLw8VlVjpFe3xCSJNoQL9ezf1ubEfaTWI+Qxe+WmNuM+0s4tZM5ikSBuybq0Kkocvzqu/863
IwxqwpX0xVWVkjdu3er2C805PtMjt3CVS9ZdxRc//H8HR2hWk1PitMQU+iVJjJjzUoRv29EfRxAc
vsqZkC3cfclQW1Bt3vdrYr7Gr2vSeUwQkZ4sVqKaCxtiotHqqEkuHW5JlvFD9L9vSDsmwRbNmb98
gkvX90+Jk4+n0Z0C29CXZk0QtV0CxnUb/voae7Qi6uvs9mf8sjta3dr5Af/ctjii9XXCEfiGLt/s
7LRi49fZyqrk3dGx9lveHtrT9V/mNkJfGyG+TTIHX4rWHUna16fsw9dtXt7ygCYEhfh+GbnhhqrT
REl+idORQ3w1h5Fz3t5ExizZ2v7TAuY8ekAPev0bN47PK5FLgtjqP+RpBzftypPpdSIlPvXzsTzV
T0FI5MzOdihSEPrSPH/VKEx2Y8++G4YsgKLyzh3UXFwUMiuo84cvpCBocph6NZAkLT65RFXZlNJc
9WCEIEmi80VJgdcIIYEMor7k9IYvaT3CzWPl21HrVkZNU5tVaFXa9EtJh0pOVZZmZ4vz8zr8u5Un
6X4Vpay0Qt1rwZnXIl5WzsP82y81qLwVv0vVVcFd1DkvaeneWokiFoSop1bzj/58OrdPWqTT+NmR
7VQDP5rwiCAPP08XrrS7HCJSND48pN0CXMY8ekA/+uCzW3OXqSsjwzVjJ2UONiqlVnd/Vq044RfN
y83Wf7hI6/jc3H7YeA91RShLTkwvRfpSK076RfPpRn//odptn1bOI3x56jxnn7shqW+7T5F97lb7
LZr8hH2w+vNt88MEevbXqLyju7ck0yYV29CZkeNdSHObkGVv/zNUnW5F0oaYLWfL2zZ0/oR3jqd8
l5jy9X+WeeA/naatPEb/+V3cHAO6iGUZqdmVnTeTopmLv9qGh8Dq1JEkIzFFo2HCcf7ax9t83+Ej
1U+Wyj/+i1i/l41B2I8c79VxTT89PP9oywehKCsxsbscIjvhCE92659MefSAvvSNJwDn4Us+eMFD
87BKj8fsTyzt5o1KScXZ6vXMiBD6OusYEZB8N2dNfZWJM3P1UDrNxfOvaS7O1n1xbIi1V/9S5uao
WhtHGORhq9pSlRy3ZOUPKUXyTvkRDfN103PmhSpN27NLLbvCGQuCNLNs5i4Ra97+q7r3hyoS1sVs
P1/eqbAUktyKLktGC1w3bx/10ZKU9xd+8WNqx8vi4bCPv0ioMYXIxRlize3xnYW6Whrp7O2m6R1I
sm5J61Evw3X2c9P1sbFcnKZHDpFDxObYxJTPl/irrJDMePSA/vSyLakFrr/KqLT1Fv0kJWlbYrxF
G8K6MCpRpXnNC3QIPp+tq7qRfBc+icroI2vwPC6FbPR5SVGlRc3mGEV67MbIfVq73PS0XfMJNRIZ
hexIftBL84JufKGyyFRlnFw7+yTdZkIDwsfjmWZDqyO27SRq7LuiIcPatigr0evr3i5bGnOcbjyl
x9fFkBtWLwluM/tTW5qZhftWQj9Pnt7J4dmGoHnTEq/tF9MiKLm6Y+XVHSTPw3/IuPGhIaHeHee8
62skLTNifBed7d2cjZ8OLnz8UykpksiQsHfbJJfH1SW6OIcSPXLYHmY8esAA+kqS6HHBtMjlWes/
Ua1Jkaft33RIuGmOSFd9w7PIzaMAgkvqHKWTJLvlCvp/ldrm4rghleZ3f4JCtQiFpAeh61aTW3ds
OVWqSUxWmnnqJP6H+wsjJoZNmRQ00lcvWcQtKi9N8762deu0cAaPTTZGStVLKKjSw2tiyJZZRZxm
3pV0fKooeKTQoGECx+fvK7fY7Y7eerVMc181+Wkp+N/XiO0RGjJlYmjY2JZPlJWyWs0tEubsLpLh
tiyqwKXa69YkrWYvDfrmsC2MePSAIfSdJNEzIGHLIjNz1S9/ZU5s3B7f1Uv82ehJYj9lW/Ryf0P8
EFm5RXywKWTO9ZTk1KRfrl4SKzTbqdJLR/dfOnrQu/3koE6omrvNGsrl87QYZt1CV22sWbX0YA7t
9UUcv+JLRKsSB89tp+xLuYsNupOGGN4lsfGZ+c6e8UXpOPPn0lIyWpYOKfKTz3yRfCYuaPaWdeEi
K/QH4Mk9esAQ+tirpN3QyA9mejcblfAka0qp9q4NacVrfV1TOrs/bV96XDt9pzza9K2UVL0xHj+4
bkMj5vxt0/exx/avfGfakP6t1RDb77/sPFOmLRNES2ugdNwg13dy9Lpx/TUH5cev/vL7rGpJ2s97
8PCBHzBrvJELl+glFNNfjdr2ecKp6PXLQvwEreWGe69RW6+o5i4JrpVmu7Je0cXtyFqWU+NS1T9D
lLLHPSp9c9gWRjx6wBD63NEt1/eFVSuHaFqjJGXL1jSxtmeIrYXN1gGlVKqzwlHSkmbTAE8o4OnZ
IkhnUfPFFVKJoid1CFfQqe+9t+f019/HvNgstYoLB5PF3X7Th60wdpoeokxSoWuuij92dvSaAFvN
cbe+Xhq1hF7kTfjNmdwLjjet3EJm/m3Lj98c29/q/6TsXEJKEYXMeQJhs6FKWqLzw7t6BX466p+E
wE3QtofQ/PgobedSPR/l6ZnD9jDi0QOG8Bh8b5PCSZGrJmpmNKqSd285oqWnRPKFPppGohRnlepo
sZS0qFSzHImLbb36fq3S7uK5FbrrZXX6vz9bMv/D5Z+lquZ9KfH5hLh9ide0zaALgl+KapVasbj7
ys7zaXY5Is9KvaZzCpIuruhFmrUOeLhXRdFL0pdPM7iLJMtN/f7fJ05nafkwg+sWvOTj5t4rVZpD
PxCOyF+ouR1pqVhXi8cHF2mensDXq42Vl2juMSll2jojbczMRqNfDpE8+5cTcV/u+/5skYwpjx4w
gMcTDsAmZFnkLJGmlVVJFFoOsRKGT/dSH1GVkZpXqe0y9RXXzmnWmDiFho1sXehHtq5na1s/avNO
79sX9++EdJlzy8XL0q7o8lJAFd04fPRGTp6YcnZWNTaF+NyJ+NifE7SvNiD5nt6a1VekPtZWUhAU
7KfxHXljz64ulnpyfOa83byEUpWxWqURXQxZbuKe/Qfjz2rXd1LgIdLknuCqlIXvHxamWXMkTsrQ
LpnSrCvpmpVBHlMmCVs7SVa8/ppxtEIs7twZkeel3SpDPUWfHNLu8bYejD905oJE1W9rU6+e3KMH
DOBxRSix8p73wewRXVkCSeH4l15Wy5YkLe5gTqeGREmSf96j8jSAuEPmzRnSdkEdydWYDOS1Cqp5
sYxMnBofeyb+UKqYItpcPGlL7BUtC2rqSxJjD17CqXIDZoxvuwyvJv3oDYm2BTgy/OZX/SDcvIV6
GDlJt5AlC5qXep6Ki96Xo1OVKiskbYRbmX0wWmPxMZi7yVpf9YiSVUjUV+QLvQWqV76d16wF6jGj
Mmffz4mdnV5hid+VolYWj2kvRXi2bYw8kWYtuDIvuePaQqr0xuFzFajndMihFlGSZx9JoB8i6RUe
qn6IJBMePaA/jy9oEukZsnxlkG0XR2DZ+nj+ONXbJ3//l9H72n6JQknO74/akEZ/TEAKZ22M7PCB
G9dNpJkfF1/P1owQqrN/uUp/ACz08uGTbS9+9+iXS9adSG9ToWVFqXFrNv6LXlfNG7dsZkj7hcFV
yfs3He34WQx9ylZNfl5eFKTfXBhH9MriKM0YVpEZuzFyxYlrle3bVW1J+pH/RM5evyOtBnGdPZpN
0VjCNh00yjMett/FJHa0d9QWnd6qaoSIPWLBSyGaDhkpmBQZNVslmtKr/1q9u12br837cd2XX6uc
CjiFRkYt6vCBGykMDVX3AZUZB7ccaqO2lTk/xvwsCx3n1wtNt30OV7TPIX7iB+Oi94vpm1o2u7WG
MOLRA/piIpfcQwYiTd23adetNhFKaL8zfDrYiH3425Ev+3Yxz1qd/uXG9w/Ry9Jsx78dpzUcAF2D
d8clq+xNXPv+AtwxVlLSirtSegPHZ9zyD2aGaVngi68cE3VItSyQtO8vZJOyiny6o8EL3xC9qsVH
SmXejzFxmovT2bbnI6VEUiFXV1FSOGXd4jaesOV5R3ZExdzQjDj49h785hUMmosjQhiw5IPIqb4G
RTfCb/I4eq1Qq28NoY+nkM9VSHPF1/Iq1LcwZsHsyGnDhdT1LZollBie38Qg9couPIk2blpo15P3
sowfoj46mdnZZwulkIgraAsTVxi+LHLJpA7REyjx2f2btiapREVVRHhQ3HIKsh+zaP7yV4ZqWytI
Sc7uXrUu5a76L669h4CtOrGGP23xppnK7Qs1ngBshUJcW2i/EYu8smN3H8fGqebypP2KCJ1psxTJ
HrZgcbv1ol3nsCXyDbIPX7NyeacPmJnx6IHuMUaStMVxU8MLj/l0VXCXD6m26Mc1tKc3nZKkQlZ0
JfFIalLarTyVCzdbgbPIf8i4SWFh/l2EipOLU9MSzl1Jz7iVT3+VSjj5DAmbM3Pe2E6f1xddTzyS
nJSRn5enbmaEk39Q2PjhY0KH+HR2NFFZlJKcnHTuxrWs0ipN9WU7CYUiX48xE7rOD+q6HFJOJV/I
EIuLKsQtDQM3V5HXyKCwGTODW77yox1rNHuhaoX0eufblVO7NXnXV2cnp+AyuZYlVmu6qjWqnZCF
RoTqdkJWX56dnHb8VOq13GYXbp4eI0NDw8fr9PqmBj+40wfxfeVni2uUWAd9vUImhs8YL+LLOjkn
EYz7fFtw0lKtLk3ofI5Y8+mmSQ46U2qfQ4LvjJ+Ij7/3mNCgYbr94TDi0QNdYowkAQAA9BEQgBsA
AAYBkgQAAIMASQIAgEGAJAEAwCBAkgAAYBAgSQAAMAiQJAAAGARIEgAADAIkCQAABgGSBAAAgwBJ
AgCAQYAkAQDAIECSAABgECBJAAAwCJAkAAAYBEgSAAAMAiQJAAAGAZIEAACDAEkCAIBBGCZJVFHi
8rA3wkJ0/Ht9X3Zl0ffz35qyOlmC+hoq+9+rwqd+kVKpx6FFV37cl5he+myHJTWgQFB9yY9/e2vK
0kStQcp6LdF2qbQ/sjI1KuKtyH1FPXoktUWJB0+czqpGPUCakfj9wSvituXQK3ljDLLU/8wIe3dL
htyYk2uLTn+2IXLqW7h1h694DI2ahmXQ0aQgYMk2Z3XkVao2//CGg9cE45YvChaoA11w7UVcxTXE
OGRFqfG78sN8g0Y6P8tBJbhuQh9fe74+t2jOFnh6+JA8sk9jkPV1KjJxwq6fZXOGhPnaGPtc5ZLz
J/ac8xCOH94ajo3kCf09uM0R9P7ISJIPbj9a6vPK7HlBznxnZz56HBgmScjcRuTbEhNNmcRFpJ1o
WHBzMGJMfRECngykcNKSLZP0PNgm5L01IaiveTyp9DZW3pEbvRGAKGlRBcX3mDInLMQOPTYMlCR9
UUpTE/bsT0jJqEFCr1nvRb7u3xrzheXQAAAQAElEQVQjUJabHLf158SsCjlF2IoC5r03X3t8vvqi
7xeuj7d7IVIoPnzu1l2pkiMcMnVZ5Lxgba/E+vL0oycSkm+pQm4RtkKPkDmzI1VBE6Vnv5i37iru
th5e+vfD9KHOs3ZGR/qSqL46/dDuuIM38uk4ZfZ+E2evWjRc092rLUk5+nP8kRs5EgXBd/bxD5gy
Z3KYZ+dMUuKzZw7TkePEZTIlRyAcFjo5clGw+n2LB7mrFu6nJs4eI008nCauojwWf7v6ZTckPn9w
e2zaNTrMGbt/0LjlK18apjMymjz7yO7t++hs4Bx6h05evixMHU5S28VX+vyyfvkp56hv39FUIFWQ
zj1ppRRXOHLi5Bme16M33ArZHL3cn0MPqZZG7TGfHRcThm8ZF1HkhtKQleHo1InEjAo5yfOeOHPV
olChleY6x/YlXsi4dS1PE5ptxqLZU31tULe0T0U31YmrozaVhmzf+arIvM2JVvPjNocK6PjdOcd2
/Xw8Of+uDHGEwmFBobPmhIlkiave3J2JO+yxURGx+BzCb2X0ponKH+k689ISUU78KVxniDHroqP9
K3TkX57+WdT7RysQqlg7LY1OVxDy6bd/G0mlRs2Ok8xZu32OOk5ed09h2vxxkoT4ZPwUCKegcUtW
tobMlWYlx+/CRYrrJNvJx2PkhPB507RE5VSXf9iG+R5pJ3BVFyPnkJkvRb4yBGUn7dmVmJJVigRD
2jSirmqdtufeITVKrxpYm7PlTXWIvdK1095AiD1m3afRE2yo0itxMQdVd4RbmVfEovnzxqrj2cmv
fRa1Kk0YOYd34WBatljBn7gy7oOhRkQ47gtJUsrTDkblCnGxLh9flLDvzNcf7RbsfCdMFeVZlnVi
1dKDOXyvKYte8uPWXDpy4oulMbKdK1/35Oi41Mm42nHLN28eyS1NjI37Yk0M2rw60r/TwZRCnFWB
RKHzptmT0rxLyWnHN8TIyLVRExz4QTOjFimiY0uHLZs/w5ONC1cgwnpUnrhh4yfnajzGv/BOqBvC
VefQl8tli7d/EMxH1elbY9aeI8a9MnOGahwkFYtllFJr9qSSPCnXY8aycD6qyElOTTy0Iwqxt7/d
/CQoZc7Rg9T4mdHfBvApBSlA4iNfLom5QfqEzFszlC/LSdh38t2lys+3zRmm5S0kz94XszxWLAh9
4Z1Fbig39fCh3cslyi0x4Zp22/HiRLuhfm3R96tjvs6zH/PK/HGeKP/cz9FHK6ooHtIBRZWejk2O
WBQZt85ZlvHzpg27o7nOW/5Ox9alZBU5EqVgwuTlc3hU7vWkc2lfrKhBO/UIbNkr1ObtWR0TL/Oa
sWB+pJDHRQpxXo2MomgbwpqSTRvOyMbPXz4JawDBFdqTqFRVZ36Oqw1ZsvnTYVyljMujpLd05J/j
MzNysXTHjgznWSsnj7AjEGlPa007u5g+T+Fn7sSZ0fu9+NKrcR/t37TBQRgTjgWCKkqIXrpf7Dtu
1sqXhHw2omryJAoZQnxd5b9hh9A/ZMai4dK0xD2xO8S5Q8jcGsGk8OUTyy8cpBuRcOc7qlDpXda6
9s89p+Nzp/StgVbCWR+v9NgX94WmcNh8kQ0qTd20dEcShRvvZFXjTYhfs1G2Ye3y5mjSSsnVPfu8
pi5bG+WLZBTPuIjrfdNLIj0iN7+tCsoeOtITLVmakpBRHubsgN9+ibtO5HADPty2OEz1JgkL9eAu
jDm870bEx8HaR6qkV+QHs8PoS9lMXRl5Nzfm2L6rU3xCO751rdxe/vi95j+CI6aF+a1cH3fqlmSC
g8DKRSTkkWSFwNNrWLOWyTKwBaHCY/ZadatDEwKGeeJHdeL0zIDXhTV5uTW2QZFL/t6cpeChOu6T
M2zOO8Oa/wib9EL4vvVLjiRfmzO0taMrHIdfqj70S9UGVV7ZvusG5T97u6rK4uuG+TssX3hiT3KY
z/ROAaNLb8QfzMevmi0fDKWzMSE4xHd75JoT8WlBUS3xxNteHFFtJUmakXA4jz1u3Wr1wWEThnis
jvokGXWBcObsJZNEdDYmzIxMuxGVnJw3RzTMio6UvWpjqOagCcFTZw6NfjMuIa00wu2xaJKsNFtC
+C2aHdlcRMOC1TtIka8bnyRIN49h/s05UVupSY95mjqjav9WOvNPW98EBIF7hf5Dh2kdm+jxFAjf
yUvUnRTnsMhF19M3JKeIx73uScqK8sRIGLFo9su+mtyNRF3BDY3c9J5KVsZ7oKKor89VzNq5OlI1
gAjx5IgXnkjIKg/BjajLWtfxuYcO8V7X5rlX3tijbw3kCHy9RAJ2m8LB6nwiReaxeOfKl93UjXdI
/xXr9+xLmRI0WSPQiD1sUWTkWAekQ3n1oS8kiSA8h/oINDfIFXiLuEl5RTUUciCl+ReyFE6hYa1m
ZivhmCDeseTreZXBI7XVCUI0dJig9eAR/rzD+GBZJ0nCDTIjJR5Pq2Xh3mzzNmGRtDZUYNX5qnLx
+Vt3SY/Fk4TNQk4K/IN9yN0XMipe9uSJPHlVp/ZHf1YxZVJQiG9XcZapous/7juRkJbfHN4aX4mQ
YPt/c0+4v/9wYXMGpFmp16TskcsCWvrYpHDIGNHP8Wn50ukugvZXluZeyZbyhoUKWx4t33e4Dzct
O1ksG6sZura9eMcbzLhVRQrHtA6vHHxCPTjJpUgn9j6ilqdCCDx5KLlCikuSvn519i8n4o9cvZbX
JlB4Ln6g6HFIEtfZR6CM3xW3RRYWPj5gmDOn2zMI0fDWOkNjfP71eQpCkbClNnKd7fko/26lEnmS
XGeRkEw79tkONB3nfKiOJ9UCTsVDUxvNeQJnNpJ5jBBqbpbk2gtIpUSiUOdZd61Tap67Z/NzN2/3
3A2qgR2pr7iWgYeQL41sbY/OI/3tvz505ZrkBZGb+v49xvg6oJ7RJ70kkstuM8lCkCTu/CvpyiBT
4HIrOxUz9VT7E7g1Mu0zrgRp1Xa+huByCTxG63ywLOtM9IqDUv+QsAVh/QV4tKXI3L87vlKpYx5X
KZUpsIlix+y/7mi/o3+lAiGXkStXf+p5MG7XwU+OHiQEXmHTw2ZMCxZ1rlKV17ev/vI08oqYOHOG
p72AS0jTDm45qqRaUiUJrjO7pd5TMlylFBfWrQhb1/4mfRQUfr23F1nVwQTfqs28D8nmc5FM1tz5
b3/xDjcok2EDWbueM8lnk7qbIImv1vEG1aWHu/pxq2LyhRNDZk1yE/DxNUuPx+zPppSPaY7cSjRv
82qn2P17YuMSYpGTT1DY9PAZ40V8ncYpgrRrW/16lH99ngJOrm3q9FmqYT7pGR69jb1n68/xMTHx
MWyP0JApM8Mj/LW/4Uh82bblTxIEl936+Ej6H1WrEqCual3zc2+TBt0Yyba3o28N7FQWyiqZknRu
N3+K/yRQDd6uuQ6Xx+/xa6qPzNvawaWDC8s2aPbymcJ240w87aq9n6ekamvaFJaqxEk2t+NtY4td
cg455J8r/xahslhhU5FkvxLphOBz2TjRGWtmjrFrN9fLFQjpa5s7jJy5BP+TleaknEs8vG9HVBGx
/YPhHfIoy01NEbPDYiKXB2vsjnl5qAtoUUBsn0WRM3zbSQl+n3a2/tI1CSmktW3uQlYjkam3d4tK
u2U1sjabKKmCMkJF8Lvx3C3K56VVKydrXq2VygTUy2jaDNX6oNtmFc/qTv3go6kfUJKsqym/JOzZ
ECNG0dGT9Hsb9yz/PXsKiOsZumRb6JL66ry0qwlHT3yxIp/aufplzx612i5rnead3fY5Y31sKUyD
amBHSMKWS8grS2Rt22NRjRKx8Xb8G/USj1WSEN9rnD/7WlEJKQwfpt+0ojLvOu4WCtW2glrxhYwa
ju9QUSe7GWmFLQJEi1RRkhsXcpUtw1nSin4AVOtyOI5w7JD+R1PEMl7khK4MIlxn74hXeFTa1e25
pfhJdHwzm+MOIEGaN4tarTj9fKmSctZ1Nb5n8EjB1fRcpfAV725rANeN7vZfO5cvHauRQklGaraM
EPna62E15Aj9PWyP3rqQVR2mMXmUZyfnyxEbGQxB9zvMW2swzsY1KepV2AIBD2WUiikkUm+QirFB
GnWsIaTAN/hlAcpM3pGXWyFDDlxS1QGvRT3IP74Cu7k/qIWePYVmzG1EY8MEZF5K2o2cUgXqmSR1
WevUzz3/Um51iJ36uWM1FLeskjSoBnZK117kxkPnbqSLXxKpb6G2NCmtFPHHieiu0VMqSeYOYQte
Slq6//03xeETQ0fg50qVXjqXmscNj/pAh3mbyt/zf/vJBcMFWJ2O7j8ucZ71XkCn0sSV1UsgSzl8
KmfYKx5UXtqez/ZfajO3QfLdBGRS+qmUFCTkmrMFPm4C/8lLJt54P2Z9ZHLIFDzO52O74JWkjJoR
7y1+WSCOW3cwjz98XKgQ26GkWYnxGUrBNGHnkQJXOHQYPyVlX9oUUYhAlo8nBPdkK7uyT9gNmbco
IH3djsii1IhJw/2EPEpy/cK5fDQxctWkjuZt0i1o1rTkqEO7N3kqZ/jycHc9PvYG5fPivPH0kd12
d/j+k2eIrn4ds0NA4ekSJE09EZeGx6Rsg1uDOc8n1JmKTTicERDpj8RpJ7bEpP0/e3cU0kaawAF8
7iFT0IhlmsX40MlDImhCOXWpBjQHWqladL2y24J1oW4hrNfuuts7u63tpZWGU7rNnnvepU2ZIgmY
C6QnqSJrU5ocnApNy53SckFQH5plq4KbrhiFJi87k1HX1GiTGLIfu//fSylJmhky+Wdmvq/f/xV/
L4ZKI5qt0aruuWx9XnlbKROcHrQ4J/jx/uhj4Rm38eZ/6RJtVQmfAmuzo64nwdxKMRHo/CKGeuJz
e0u08n1ZUpbd/lv1tu2nmQKZ1D7nHn0s1fBjIDKV5p2Yq93UP4XwwjeccTSiPqI9zH+TV+YnBnyL
UmWzIoVfhRi7H3X8596suX6rm8u73FJXQM06rb2jS/yNwvWHkzkCt+FvqzdU+Ky2v1iZM1r+3lbA
4xwO5FZdrlXnUGmU2UgSL7DvyGwW14Mhq9suXLIVlZfXHlPu8JsjyS4/fpp9xnWYXgk/AYeau/Wn
S+Lc4JSWHDd0RMz9f3vPwn/xcn97ouVzhcs8s/GmisrzHS/N/SNGD3+eKc5L2l92ofMfBU7zgI/r
/ndE+McLK49VF8uz+U1SsllTk17OsyRMvlAVVnZ0NtcXxdnCA+/qr5ykbo+cq7dGKEme7uj5tjlz
/9ouey+v0XNShbnf+8Dyv0H+iGbYCp2uUSOLdzTsL/uss1dhNQ9YL1nEGTGt5o0ZMW+XozjV00Gb
rLYuk4PfO37Q90Sh7d5a9Bw7KbSqSX9x3m7rah8MCV+IxrZWldM+TqUTXXDU0PXDjT77JyesfNBU
tZ1sXrEOiw8x+eyByJMx1w378iqddVBTqjc11GnfEffxvSuti30uc8f46vq8pKS3n9G1XGyzc07u
En+rWJyXFPPylD8Fmj/DklNjTwaswwtrHUB9ygAABXtJREFUEf6F5Uf/fKGheu+jlLsfdfzQc1cn
ZeJsHZfuip97e6nDEtjcqmSOwG27pKg23MnlTE6ua1ycl/RB9+a8pLT5zerCdxSZxKmS+a1cj05O
wR4J0wINPqXxzrmyDM7EBUhWps+SIFPCs48eToXzWWFUTphMzw0tsy21auQRkA2R9ItFh1+6+5xz
4qibNP/wCf25M6rUJtQCZAzBF24A8OuDJdwAgCCIJAAgCCIJAAiCSAIAgiCSAIAgiCQAIAgiCQAI
gkgCAIIgkgCAIKlE0vY2vuCjr9+vvsj9f4f6ukx09cU0F8bW6a36vxn556MXoR2eDADkSCGSom18
A48DoYRfEe3qU2Wyq++AQq1RKsWFOF4v+++7HKMx2xttYcxn0ruqAgDsWUb+223Gu/qkwrLHtTs/
nlQLIwBkTrKRFL+NT1yfNLwS8N52O0afz4WyYrsJY7r6Euzbi75wdrjP7vDNLYYoiVxZd6ZVbIsU
hWa85psur39NqiqsPtlweMtlIX/hdvpytEZRNc99et0hLE7Mnark+D+ydWdtPaULtw0xLYwrLx5Y
7DbPtPBGDFv5Ycu5k0XimpRvqV0EgLRKNpLit/GFxW68rltT5ZWN7e+GfG7bELfZTbhVEn173z8z
f2oaXJBVNLWc1ki+9bj/1d2zQF01RlfkDL8YM/7J+pQ+9H67toh+OeG8ZQwsR6Tb1r3OYRsv6IPX
OK+06nybVr6PohmheSCmhfH1y+Gunq8nsw43teg1koUxr6PPFPi+o/cP6ytJ7lK7CADplfSFW9w2
PnF5dab+bO9n0a+xrpAJGb7c6CbcKuG+vfDsqHM4IGs0XV1vYqgpLbpmMPa7/bqPinNW/fdHpsKH
vvi7WGBJVeuKbnxscse5f07LVUolIxnPURVrizZWp4x5XnByxDFJVVzuNNZEl0+tKVcz1/845Bo/
pqzbWJZ0p9pFAEivNE4CkBWXs5vdeCqNTBKMdhPGivbtBYZv3uLuPwvs0i3xen7qP/MRtrT2p3LE
/eojhdLg9NPAKvV6yT+5RLE/FVhSB9gKTS6VitWAb3pRaGHcLOHJVv2uMC8UmJhZ3ty1N2sX4+0a
AOxd2m5vv9FNyP81bhdNon174chiKEIFHn5S/zD2gdzgSrTlLkzFttxJGCa1ET2xGy62jU+oiouE
guvbv3PtIgCk2c+w0G1CfXt0Vh4/hM+Wf9H+Rte2hFFlR1vuhOpOaktFZyjF05b1Fsbgltbs0Mpy
MCyRSyWYJACQYSlE0lva+BK1e9/ePllxDSuxBL7NYes021uSZGqNjPI88wer5eId7ZXA0xl+HJCN
+1b8yZTQiRy/YjhbrmGz7z2fmFyqU4hVVj/4Pc9fUbKigtSuBAEgdSlEUpw2voRfm3jfHq2qb/ng
UY/jY4O/qbq2hGXo5Vnf44lAvr77w+KcbPXvG8o8XO+1AfpKg5qe9/Zxg7Nxx+2EG1tyNjfiGRv0
yCryJfyIm1oRc4knL29oLpm+a+E4+nhFvtAlyY0uH2xqrUuklVRodjLcDVf99c5HuNsNsHepXLht
b+NTJfrSZPr2clT6r64etNgdY64vhyL82VleSWl1vVacEEQrdBe/iphvuowtDyOU5OCR45/Xj5l9
cd80u+yM/mzIOdhnGgytz0t6441OdXcyFrst+gRhXlJ75+a8JADIJDSUAABBsBIAABAEkQQABEEk
AQBBEEkAQBBEEgAQBJEEAARBJAEAQRBJAEAQRBIAEASRBAAEQSQBAEEQSQBAEEQSABAEkQQABEEk
AQBBEEkAQBBEEgAQBJEEAARBJAEAQRBJAEAQRBIAEASRBAAEQSQBAEEQSQBAEEQSABAEkQQABEEk
AQBBEEkAQJAfAQAA//+CedfXAAAABklEQVQDABigOt/JclhCAAAAAElFTkSuQmCC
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
