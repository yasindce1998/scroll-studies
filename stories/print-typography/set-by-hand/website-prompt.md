# Set by Hand — Website rebuild prompt

**Scroll / Studies · Vol. 05.02 · Print & Typography**

Rebuild this finished editorial site in an empty directory. A line of type is a physical assembly before it becomes an impression.

## Scroll direction

Desktop: a pinned four-plate scene begins at the top of the scroll rail. Each quarter introduces a new plate; the final portion of each interval crossfades to its successor. Scrolling upward reverses the sequence. At widths below 960 px, heights below 680 px, or with reduced motion, the same illustrated steps open in normal document flow. The interactive activity works in both layouts.

1. **Pick the sorts** — Each individual metal letter is a sort. Its face reads in reverse so the impression reads forward.
2. **Lock the forme** — Spaces and furniture fill the gaps, and the assembly is tightened so the pieces cannot shift.
3. **Roll a thin ink film** — Ink goes on the raised image areas. Too much hides detail around the strokes.
4. **Pull a proof** — Check impression, spacing, and inking before repeating the run.

## Interactive activity: Inspect the type bed

Switch between individual pieces, a locked line, and the proof. The controls expose Loose sorts, Locked forme, Proof. Keep the accompanying text readout in sync with the illustration.

## Rebuild and verify

1. Use `python3 tools/rebuild.py stories/print-typography/set-by-hand/website-prompt.md ./rebuilds/set-by-hand` from the collection root, or create the files from the fenced blocks below. Copy the text exactly; decode `base64` blocks into raw bytes. Every block carries a SHA-256. No runtime asset download is required.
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
SHA-256: `ce2ebedb88acac219b3692e7883a4e600bc971214474a94178a936bd85aaa453`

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
  --paper: #faebd9;
  --ink: #392c30;
  --accent: #8e4c3c;
  --wash: #e4c8a3;
  --mat: #392c30;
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
SHA-256: `7b362f8085c8a5eff3aea661eb792c40fd6d1f84c224d2068abc89dcc7db9173`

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
  "title": "Set by Hand",
  "deck": "A line of type is a physical assembly before it becomes an impression.",
  "layout": "feature",
  "visual": "From individual sorts to proof",
  "cover": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#392c30\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"94\" y=\"78\" width=\"532\" height=\"284\" rx=\"8\" fill=\"#a07b57\" stroke=\"#f6dab1\" stroke-width=\"3\"/><rect x=\"112\" y=\"105\" width=\"496\" height=\"204\" rx=\"0\" fill=\"#50352c\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"148\" y=\"127\" width=\"424\" height=\"163\" rx=\"0\" fill=\"#ffedcc\" stroke=\"none\" stroke-width=\"1\"/><text x=\"360\" y=\"237\" fill=\"#40283d\" font-family=\"Georgia,serif\" font-size=\"105\" text-anchor=\"middle\">TYPE</text><text x=\"360\" y=\"399\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"23\" text-anchor=\"middle\">PROOF IMPRESSION</text></g>",
  "frames": [
    {
      "title": "Pick the sorts",
      "note": "Each individual metal letter is a sort. Its face reads in reverse so the impression reads forward.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#392c30\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"94\" y=\"78\" width=\"532\" height=\"284\" rx=\"8\" fill=\"#a07b57\" stroke=\"#f6dab1\" stroke-width=\"3\"/><rect x=\"112\" y=\"105\" width=\"496\" height=\"204\" rx=\"0\" fill=\"#50352c\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"rotate(-18 213 204)\" opacity=\"1\"><rect x=\"176\" y=\"151\" width=\"75\" height=\"107\" rx=\"2\" fill=\"#a18265\" stroke=\"#eec598\" stroke-width=\"2\"/><text x=\"213\" y=\"223\" fill=\"#40283d\" font-family=\"Georgia,serif\" font-size=\"51\" text-anchor=\"middle\">T</text></g><g transform=\"rotate(-6 335 204)\" opacity=\"1\"><rect x=\"298\" y=\"151\" width=\"75\" height=\"107\" rx=\"2\" fill=\"#a18265\" stroke=\"#eec598\" stroke-width=\"2\"/><text x=\"335\" y=\"223\" fill=\"#40283d\" font-family=\"Georgia,serif\" font-size=\"51\" text-anchor=\"middle\">Y</text></g><g transform=\"rotate(6 457 204)\" opacity=\"1\"><rect x=\"420\" y=\"151\" width=\"75\" height=\"107\" rx=\"2\" fill=\"#a18265\" stroke=\"#eec598\" stroke-width=\"2\"/><text x=\"457\" y=\"223\" fill=\"#40283d\" font-family=\"Georgia,serif\" font-size=\"51\" text-anchor=\"middle\">P</text></g><g transform=\"rotate(18 579 204)\" opacity=\"1\"><rect x=\"542\" y=\"151\" width=\"75\" height=\"107\" rx=\"2\" fill=\"#a18265\" stroke=\"#eec598\" stroke-width=\"2\"/><text x=\"579\" y=\"223\" fill=\"#40283d\" font-family=\"Georgia,serif\" font-size=\"51\" text-anchor=\"middle\">E</text></g><text x=\"360\" y=\"399\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"23\" text-anchor=\"middle\">LOOSE SORTS</text></g>"
    },
    {
      "title": "Lock the forme",
      "note": "Spaces and furniture fill the gaps, and the assembly is tightened so the pieces cannot shift.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#392c30\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"94\" y=\"78\" width=\"532\" height=\"284\" rx=\"8\" fill=\"#a07b57\" stroke=\"#f6dab1\" stroke-width=\"3\"/><rect x=\"112\" y=\"105\" width=\"496\" height=\"204\" rx=\"0\" fill=\"#50352c\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"148\" y=\"127\" width=\"424\" height=\"163\" rx=\"0\" fill=\"#b69878\" stroke=\"none\" stroke-width=\"1\"/><text x=\"360\" y=\"237\" fill=\"#40283d\" font-family=\"Georgia,serif\" font-size=\"105\" text-anchor=\"middle\">TYPE</text><text x=\"360\" y=\"399\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"23\" text-anchor=\"middle\">LOCKED FORME</text></g>"
    },
    {
      "title": "Roll a thin ink film",
      "note": "Ink goes on the raised image areas. Too much hides detail around the strokes.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#392c30\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"94\" y=\"78\" width=\"532\" height=\"284\" rx=\"8\" fill=\"#a07b57\" stroke=\"#f6dab1\" stroke-width=\"3\"/><rect x=\"112\" y=\"105\" width=\"496\" height=\"204\" rx=\"0\" fill=\"#50352c\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"148\" y=\"127\" width=\"424\" height=\"163\" rx=\"0\" fill=\"#b69878\" stroke=\"none\" stroke-width=\"1\"/><text x=\"360\" y=\"237\" fill=\"#40283d\" font-family=\"Georgia,serif\" font-size=\"105\" text-anchor=\"middle\">TYPE</text><path d=\"M180 265L540 265\" fill=\"none\" stroke=\"#cc6355\" stroke-width=\"10\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"360\" y=\"399\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"23\" text-anchor=\"middle\">INKED SURFACE</text></g>"
    },
    {
      "title": "Pull a proof",
      "note": "Check impression, spacing, and inking before repeating the run.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#392c30\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"94\" y=\"78\" width=\"532\" height=\"284\" rx=\"8\" fill=\"#a07b57\" stroke=\"#f6dab1\" stroke-width=\"3\"/><rect x=\"112\" y=\"105\" width=\"496\" height=\"204\" rx=\"0\" fill=\"#50352c\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"148\" y=\"127\" width=\"424\" height=\"163\" rx=\"0\" fill=\"#ffedcc\" stroke=\"none\" stroke-width=\"1\"/><text x=\"360\" y=\"237\" fill=\"#40283d\" font-family=\"Georgia,serif\" font-size=\"105\" text-anchor=\"middle\">TYPE</text><text x=\"360\" y=\"399\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"23\" text-anchor=\"middle\">PROOF IMPRESSION</text></g>"
    }
  ],
  "demoTitle": "Inspect the type bed",
  "demoIntro": "Switch between individual pieces, a locked line, and the proof.",
  "control": "Press view",
  "options": [
    {
      "title": "Loose sorts",
      "note": "Individual pieces before spacing and lockup.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#392c30\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"94\" y=\"78\" width=\"532\" height=\"284\" rx=\"8\" fill=\"#a07b57\" stroke=\"#f6dab1\" stroke-width=\"3\"/><rect x=\"112\" y=\"105\" width=\"496\" height=\"204\" rx=\"0\" fill=\"#50352c\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"rotate(-18 213 204)\" opacity=\"1\"><rect x=\"176\" y=\"151\" width=\"75\" height=\"107\" rx=\"2\" fill=\"#a18265\" stroke=\"#eec598\" stroke-width=\"2\"/><text x=\"213\" y=\"223\" fill=\"#40283d\" font-family=\"Georgia,serif\" font-size=\"51\" text-anchor=\"middle\">T</text></g><g transform=\"rotate(-6 335 204)\" opacity=\"1\"><rect x=\"298\" y=\"151\" width=\"75\" height=\"107\" rx=\"2\" fill=\"#a18265\" stroke=\"#eec598\" stroke-width=\"2\"/><text x=\"335\" y=\"223\" fill=\"#40283d\" font-family=\"Georgia,serif\" font-size=\"51\" text-anchor=\"middle\">Y</text></g><g transform=\"rotate(6 457 204)\" opacity=\"1\"><rect x=\"420\" y=\"151\" width=\"75\" height=\"107\" rx=\"2\" fill=\"#a18265\" stroke=\"#eec598\" stroke-width=\"2\"/><text x=\"457\" y=\"223\" fill=\"#40283d\" font-family=\"Georgia,serif\" font-size=\"51\" text-anchor=\"middle\">P</text></g><g transform=\"rotate(18 579 204)\" opacity=\"1\"><rect x=\"542\" y=\"151\" width=\"75\" height=\"107\" rx=\"2\" fill=\"#a18265\" stroke=\"#eec598\" stroke-width=\"2\"/><text x=\"579\" y=\"223\" fill=\"#40283d\" font-family=\"Georgia,serif\" font-size=\"51\" text-anchor=\"middle\">E</text></g><text x=\"360\" y=\"399\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"23\" text-anchor=\"middle\">LOOSE SORTS</text></g>"
    },
    {
      "title": "Locked forme",
      "note": "A single unit ready for ink.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#392c30\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"94\" y=\"78\" width=\"532\" height=\"284\" rx=\"8\" fill=\"#a07b57\" stroke=\"#f6dab1\" stroke-width=\"3\"/><rect x=\"112\" y=\"105\" width=\"496\" height=\"204\" rx=\"0\" fill=\"#50352c\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"148\" y=\"127\" width=\"424\" height=\"163\" rx=\"0\" fill=\"#b69878\" stroke=\"none\" stroke-width=\"1\"/><text x=\"360\" y=\"237\" fill=\"#40283d\" font-family=\"Georgia,serif\" font-size=\"105\" text-anchor=\"middle\">TYPE</text><text x=\"360\" y=\"399\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"23\" text-anchor=\"middle\">LOCKED FORME</text></g>"
    },
    {
      "title": "Proof",
      "note": "The resulting reading side is shown face-up.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#392c30\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"94\" y=\"78\" width=\"532\" height=\"284\" rx=\"8\" fill=\"#a07b57\" stroke=\"#f6dab1\" stroke-width=\"3\"/><rect x=\"112\" y=\"105\" width=\"496\" height=\"204\" rx=\"0\" fill=\"#50352c\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"148\" y=\"127\" width=\"424\" height=\"163\" rx=\"0\" fill=\"#ffedcc\" stroke=\"none\" stroke-width=\"1\"/><text x=\"360\" y=\"237\" fill=\"#40283d\" font-family=\"Georgia,serif\" font-size=\"105\" text-anchor=\"middle\">TYPE</text><text x=\"360\" y=\"399\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"23\" text-anchor=\"middle\">PROOF IMPRESSION</text></g>"
    }
  ],
  "sources": [],
  "method": "Diagrams show letter shapes in reading order for clarity. Physical type faces are reversed.",
  "audio": null,
  "table": null,
  "lab": null,
  "category": "Print & Typography",
  "volume": "05",
  "issue": "02"
};
```

## File: `tests/behavior.json`
SHA-256: `1d9d80fbe540d88b2d6589967f92b4f5adb41366f7c202d6b8533af1ef819781`

```json
{
  "frames": [
    "Pick the sorts",
    "Lock the forme",
    "Roll a thin ink film",
    "Pull a proof"
  ],
  "options": [
    "Loose sorts",
    "Locked forme",
    "Proof"
  ]
}
```

## File: `index.html`
SHA-256: `d5964cb9e54beee344cd3803eec91e91ada933c015bb1ba259908667f38777b6`

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#faebd9" />
  <meta name="description" content="A line of type is a physical assembly before it becomes an impression." />
  <title>Set by Hand — Scroll / Studies</title>
</head>
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>
</html>
```

## File: `package.json`
SHA-256: `5d91b4cf343b8caf744dc9861dfe2a496dc69c2a7fb8d1abf8b33f7bf5704164`

```json
{
  "name": "scroll-studies-set-by-hand",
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
SHA-256: `87de5403031508973ad9e8eff0cce048e5caae0e959fc85ff7c7bd4e29ee3bc4`

```json
{
  "name": "scroll-studies-set-by-hand",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "scroll-studies-set-by-hand",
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
SHA-256: `0108966ab9f88ecf51b72644011d55c34a1aff60d550680779d8b0d83fe67710`

```base64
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
j2VanAO1wi+/VjPW5m09u7WyuW4j6LUwv7nypLkzZr6/Z+8+UVcHD6a+9/7n5svc3rvH8OGDRIMa
ETbU+pFcht876DpefAB1RMABAADQ/B07nvnk0y/G72j4eT2zs3Omvzp3/YZt5os9/vhDTk6OojYe
eig0uJ+5KVdWfvXdmrX1HYzj1Omcfz7/VlZWNWNeSKHM7Fkv2dSmWtuyZctbO3Wsaaux1HjkyFFh
yc6dezMyqpktJUCrEU3GpOfG2rX+aziM6a/NP3AgRdTer7/ufeHFd8rKzpkpo7BTTH9lomhoLi5O
/ftbNTmOME28UoucC8CNQsABAABwU8jNLXh9xvtz5316+nSuaCD/i1wb8fjzv/y613yxQYPuihhd
l9ETXn/tOV+fTmYKLFz0xbtzl9R5PI4dCbvHj3+12nRDMn36RA8Pq/rUVBYUFGBm68/bE4Ul331f
fWrTW+svrp+L5je7tXX5+2Mjr/xYerb0HxNf//Sz/9bqXixb/vUrr84tKTljvtg/J401P7hJnY2w
blaUwDtuMz8oDIAmgnZWAAAAN5ENMds2/vRz7949BofcNXDAnUqlUtTekbRjGzZs3bJlxykrspJ7
7un/2vTnRJ1Ib++Tj2e98eYHibuSaiqzcWPcL7/8NmniE8OG1WICUSnU+Pd/vvnpp+01FXhu4hMD
7rZqatgq7rtvsJT71LR17bpN99xzt6dH+5oKfL/mp2qnL7311o49e3YTDWrRh/8+fORYtZvOnz8n
LHni7w/t3vV70u8Hrqz5+pt1637Y8sD9g++/f3DHWzrUtGN2ds727YmbtsTr9cnCEulGSAcUjaN3
rx6eHurjGVnmiz3wAMOLAvJAwAEAAHBzuXDhwu7dv0vLvPmfazR+Pfy73Naze0BAt2q7kJw5c1bK
AqQgIzPjRNaJ7MzM7DTDscOpBit/133DQ6a9/Iyoh9Zt7N6b/9q8+Z+a6QVTUFD07twlX/33+8GD
+w0dEnxLzVXrs2dK/0w+smbtT1tid4iaTXz28b+Nuk/UiRRe9O7lv2fv/mq35ubkjxs3bdrL/xg0
6K4qm0pKzrw755Pt8dV3I3rqyb+JhpackrZv35+iHt5+a+oz/3j1xMm/hkQtLi6RYg5pua1nt8Cg
AEcHBydHpZOzk3TiGZknpCghLe34n38etvL448eNrvONsNKDDw1bvHilmQIqV5f+wdb2ZAFwYxFw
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
jzAo35B/EWHNzPpJQh+V6AijMVQcbfa4m9pFL404pAiDUgM+1eD2toou39XLas8O9fv5gfqvUU0/
fZYwo0Epud9om56TMeS8leHwhOTpyo9aiqZq++7Cgo2ln2xZUTxmdVZ8j/u2uytKnH5xzeT5i7JH
daroy75mr7jyNXmUmy+63HyfW735esN5br5kiFLeCF59fFp29oi+57hVGMyTMs2TAsevd5YXr99Q
WF6RX7DfembuGGnIiLQZI9LUxRZ3VVlxUf47ztKColRbYKTS7nTKe0MSDV7PCZ/oOtWrrLydhDqi
h+FfEiQB+DZhDA5tK3x3b3BhYETE/3fTSAEA+Lb67ve+e9MtycHl/99Zc+ivnwn0V/7aMvvxzsM0
tHucJY42IaIswc4m+vgUy0AhaktKqvscpSI0wRavVF3PDOHZA0OM1aJED8fLuo3E6astLa1VKrGm
000Avh6lJGZJ+B0l+92+i9lPijCnzMjJGq5chcdR01taIcsn1LE+9GFde3A0OcuqL+ps/0vaHKXO
LuNiyMftpdXyBdz8cNNwyzVK1FVe4mgSF0GKtozNzplhUU7lcnp8PR458fbsrDQlUD1V020ojTMH
MVgSjco7xbHH4enSRqjesdtxSh0ZJMH49bMxAOiCgEPb/lZdt+rV94PLP0y8fsLUSd9lwFEA+PaJ
iY1Jm36H/mr1W9LGxpbFL7wl0J/5HevXrLef6Mg4vNXFKwrtrUIaPiWtYyzJCGtmukUn3O+sLSg7
0XXEytbash1bOmbfkOJSpqcqFeBjH6zI392lri+fqO2YumKILSNZqaa6izest5+pJDcdLlxfdFSI
QcmZKbGXo/eBWhKltix/UrSisKqx63ONrn1bTic1Lc7dm0qrG7vUl5tcjuOy2pYkqrfavqSPVQdz
OLq/6Mzd8NX9acULi7dro3uvb1/hiuLTt0U+cVB59T/xi0HDM1OiznPz9ebMrOF60VyyYs0H7q49
kZTjlOz4KLjSW7WluLxr2CN7XFVq5x1DnNqERz7xUfGOg11nM2nxVLs8SsYVlaDvuSFGeML4jOE6
0VpRkL+/9vTJ2927Cwo+Vk5lyZhivehsrPVw0epfLHzh96V1lzadDYB+jy4qmvdf28uviRo4685b
leUh0ddk3HPnPxS+tn/+8ysBAOjfvvMdJdf+7ve+p5M6Khinmny/WPrHU81tAv1YWJzVUFv49KPF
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
AAZJREFUAwCoK0F7JBAldQAAAABJRU5ErkJggg==
```

## File: `reference/1440x900-scene.png`
SHA-256: `196583366ca8cdbc88db851a3165fcb6b832edc779958eac112bbdc17124659e`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdC1xUZcLH8UeBQWC4
OKCCF8YbSIEVVIIpqImWaCuWae6qbbKVVmaZWpnbxcwyy7KrtattaWuapb6bWIppogZWjCVjCqIO
XgYVRmBGcGa8vGcAEYfboIAe+H3f+ex75pnnXOacMT3/81yce4fdIgAAAAAAAOSspQAAAAAAAJA5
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
ALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDs
EXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQc
AAAIAAAAyB0BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAA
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
AABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA
2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYI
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
```

## File: `reference/390x844-demo.png`
SHA-256: `ae21e5969c2b9d21f5455c6192ff66051b412215be81ba3d25f36f6f2bf7cc7b`

```base64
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
```

## File: `reference/README.md`
SHA-256: `b1b4cbdfd75465ca68dfcd49b7e18ea5c8d45c68ab6414e9dfe147257e89f268`

```markdown
# Set by Hand — screenshot references

Headless Chromium 159.0.8154.6 on Linux; device scale 1, en-US, light color scheme.

- `1440x900-hero.png`: desktop opening.
- `1440x900-scene.png`: desktop plate 03 at 62% progress.
- `390x844-demo.png`: mobile activity with its second comparison selected.
```
