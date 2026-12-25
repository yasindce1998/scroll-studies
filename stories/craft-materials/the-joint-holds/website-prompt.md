# The Joint Holds — Website rebuild prompt

**Scroll / Studies · Vol. 09.03 · Craft & Materials**

Rebuild this finished editorial site in an empty directory. Look down on the joint to see why a widening tail resists being pulled straight out.

## Scroll direction

Desktop: a pinned four-plate scene begins at the top of the scroll rail. Each quarter introduces a new plate; the final portion of each interval crossfades to its successor. Scrolling upward reverses the sequence. At widths below 960 px, heights below 680 px, or with reduced motion, the same illustrated steps open in normal document flow. The interactive activity works in both layouts.

1. **Mark the tails** — Wide heads and narrow necks define the tails. Mark reference faces so layout stays consistent.
2. **Transfer the profile** — The cut in the other board is complementary. The mating faces determine whether the pieces seat.
3. **Bring the shoulders together** — A dovetail assembles along one permitted direction. This plan view opens it sideways to expose its geometry.
4. **Read the lock** — The splayed shape resists separation across the joint after seating. A joint can still move in its assembly direction unless restrained.

## Interactive activity: Open the joint

Change the separation in the schematic plan view. The controls expose Exploded, Close, Seated. Keep the accompanying text readout in sync with the illustration.

## Rebuild and verify

1. Use `python3 tools/rebuild.py stories/craft-materials/the-joint-holds/website-prompt.md ./rebuilds/the-joint-holds` from the collection root, or create the files from the fenced blocks below. Copy the text exactly; decode `base64` blocks into raw bytes. Every block carries a SHA-256. No runtime asset download is required.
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
SHA-256: `e36499166157e4d271ac76133e033a1d63e0f63a7bbeeb589f375eba437e3458`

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
  --paper: #ede1c9;
  --ink: #4f3730;
  --accent: #844a32;
  --wash: #ddc29d;
  --mat: #ead6b7;
  --light: #4f3730;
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
SHA-256: `0a17ff7f96bd06912c0c380898d8aa3994ab7c161e762d7a0e47d79f039f3f0f`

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
  "title": "The Joint Holds",
  "deck": "Look down on the joint to see why a widening tail resists being pulled straight out.",
  "layout": "feature",
  "visual": "Two boards with complementary cuts",
  "cover": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#ead6b7\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M62 28L62 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M96 28L96 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M130 28L130 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M164 28L164 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M198 28L198 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M232 28L232 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M266 28L266 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 28L300 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M334 28L334 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M368 28L368 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M402 28L402 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M436 28L436 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M470 28L470 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M504 28L504 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M538 28L538 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M606 28L606 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 28L640 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M674 28L674 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 62L692 62\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 96L692 96\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 130L692 130\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 164L692 164\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 198L692 198\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 232L692 232\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 266L692 266\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 300L692 300\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 334L692 334\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 368L692 368\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 402L692 402\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(-54 0)\" opacity=\"1\"><path d=\"M77 107H349V141L402 122V191L349 176V239L402 221V290L349 272V325H77Z\" fill=\"#d69b63\" stroke=\"#4f3730\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 133L309 133\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 154L309 154\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 175L309 175\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 196L309 196\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 217L309 217\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 238L309 238\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 259L309 259\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 280L309 280\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 301L309 301\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(54 0)\" opacity=\"1\"><path d=\"M349 107H640V325H349V272L402 290V221L349 239V176L402 191V122L349 141Z\" fill=\"#a36a4c\" stroke=\"#4f3730\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 133L616 133\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 154L616 154\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 175L616 175\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 196L616 196\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 217L616 217\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 238L616 238\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 259L616 259\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 280L616 280\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 301L616 301\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"360\" y=\"389\" fill=\"#4f3730\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">TAILS + PINS / PLAN SECTION</text></g>",
  "frames": [
    {
      "title": "Mark the tails",
      "note": "Wide heads and narrow necks define the tails. Mark reference faces so layout stays consistent.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#ead6b7\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M62 28L62 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M96 28L96 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M130 28L130 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M164 28L164 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M198 28L198 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M232 28L232 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M266 28L266 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 28L300 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M334 28L334 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M368 28L368 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M402 28L402 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M436 28L436 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M470 28L470 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M504 28L504 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M538 28L538 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M606 28L606 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 28L640 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M674 28L674 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 62L692 62\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 96L692 96\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 130L692 130\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 164L692 164\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 198L692 198\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 232L692 232\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 266L692 266\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 300L692 300\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 334L692 334\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 368L692 368\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 402L692 402\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(-65 0)\" opacity=\"1\"><path d=\"M77 107H349V141L402 122V191L349 176V239L402 221V290L349 272V325H77Z\" fill=\"#d69b63\" stroke=\"#4f3730\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 133L309 133\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 154L309 154\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 175L309 175\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 196L309 196\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 217L309 217\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 238L309 238\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 259L309 259\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 280L309 280\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 301L309 301\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(65 0)\" opacity=\"1\"><path d=\"M349 107H640V325H349V272L402 290V221L349 239V176L402 191V122L349 141Z\" fill=\"#a36a4c\" stroke=\"#4f3730\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 133L616 133\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 154L616 154\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 175L616 175\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 196L616 196\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 217L616 217\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 238L616 238\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 259L616 259\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 280L616 280\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 301L616 301\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"360\" y=\"389\" fill=\"#4f3730\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">TAILS + PINS / PLAN SECTION</text></g>"
    },
    {
      "title": "Transfer the profile",
      "note": "The cut in the other board is complementary. The mating faces determine whether the pieces seat.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#ead6b7\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M62 28L62 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M96 28L96 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M130 28L130 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M164 28L164 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M198 28L198 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M232 28L232 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M266 28L266 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 28L300 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M334 28L334 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M368 28L368 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M402 28L402 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M436 28L436 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M470 28L470 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M504 28L504 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M538 28L538 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M606 28L606 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 28L640 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M674 28L674 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 62L692 62\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 96L692 96\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 130L692 130\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 164L692 164\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 198L692 198\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 232L692 232\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 266L692 266\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 300L692 300\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 334L692 334\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 368L692 368\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 402L692 402\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(-48 0)\" opacity=\"1\"><path d=\"M77 107H349V141L402 122V191L349 176V239L402 221V290L349 272V325H77Z\" fill=\"#d69b63\" stroke=\"#4f3730\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 133L309 133\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 154L309 154\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 175L309 175\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 196L309 196\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 217L309 217\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 238L309 238\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 259L309 259\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 280L309 280\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 301L309 301\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(48 0)\" opacity=\"1\"><path d=\"M349 107H640V325H349V272L402 290V221L349 239V176L402 191V122L349 141Z\" fill=\"#a36a4c\" stroke=\"#4f3730\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 133L616 133\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 154L616 154\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 175L616 175\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 196L616 196\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 217L616 217\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 238L616 238\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 259L616 259\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 280L616 280\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 301L616 301\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"360\" y=\"389\" fill=\"#4f3730\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">TAILS + PINS / PLAN SECTION</text></g>"
    },
    {
      "title": "Bring the shoulders together",
      "note": "A dovetail assembles along one permitted direction. This plan view opens it sideways to expose its geometry.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#ead6b7\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M62 28L62 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M96 28L96 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M130 28L130 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M164 28L164 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M198 28L198 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M232 28L232 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M266 28L266 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 28L300 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M334 28L334 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M368 28L368 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M402 28L402 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M436 28L436 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M470 28L470 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M504 28L504 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M538 28L538 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M606 28L606 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 28L640 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M674 28L674 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 62L692 62\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 96L692 96\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 130L692 130\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 164L692 164\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 198L692 198\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 232L692 232\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 266L692 266\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 300L692 300\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 334L692 334\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 368L692 368\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 402L692 402\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(-27 0)\" opacity=\"1\"><path d=\"M77 107H349V141L402 122V191L349 176V239L402 221V290L349 272V325H77Z\" fill=\"#d69b63\" stroke=\"#4f3730\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 133L309 133\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 154L309 154\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 175L309 175\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 196L309 196\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 217L309 217\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 238L309 238\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 259L309 259\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 280L309 280\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 301L309 301\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(27 0)\" opacity=\"1\"><path d=\"M349 107H640V325H349V272L402 290V221L349 239V176L402 191V122L349 141Z\" fill=\"#a36a4c\" stroke=\"#4f3730\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 133L616 133\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 154L616 154\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 175L616 175\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 196L616 196\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 217L616 217\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 238L616 238\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 259L616 259\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 280L616 280\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 301L616 301\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"360\" y=\"389\" fill=\"#4f3730\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">TAILS + PINS / PLAN SECTION</text></g>"
    },
    {
      "title": "Read the lock",
      "note": "The splayed shape resists separation across the joint after seating. A joint can still move in its assembly direction unless restrained.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#ead6b7\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M62 28L62 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M96 28L96 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M130 28L130 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M164 28L164 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M198 28L198 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M232 28L232 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M266 28L266 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 28L300 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M334 28L334 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M368 28L368 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M402 28L402 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M436 28L436 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M470 28L470 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M504 28L504 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M538 28L538 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M606 28L606 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 28L640 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M674 28L674 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 62L692 62\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 96L692 96\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 130L692 130\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 164L692 164\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 198L692 198\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 232L692 232\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 266L692 266\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 300L692 300\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 334L692 334\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 368L692 368\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 402L692 402\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(0 0)\" opacity=\"1\"><path d=\"M77 107H349V141L402 122V191L349 176V239L402 221V290L349 272V325H77Z\" fill=\"#d69b63\" stroke=\"#4f3730\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 133L309 133\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 154L309 154\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 175L309 175\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 196L309 196\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 217L309 217\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 238L309 238\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 259L309 259\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 280L309 280\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 301L309 301\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(0 0)\" opacity=\"1\"><path d=\"M349 107H640V325H349V272L402 290V221L349 239V176L402 191V122L349 141Z\" fill=\"#a36a4c\" stroke=\"#4f3730\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 133L616 133\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 154L616 154\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 175L616 175\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 196L616 196\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 217L616 217\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 238L616 238\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 259L616 259\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 280L616 280\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 301L616 301\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"360\" y=\"389\" fill=\"#4f3730\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">TAILS + PINS / PLAN SECTION</text></g>"
    }
  ],
  "demoTitle": "Open the joint",
  "demoIntro": "Change the separation in the schematic plan view.",
  "control": "Joint view",
  "options": [
    {
      "title": "Exploded",
      "note": "Identify the taper and the two mating profiles.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#ead6b7\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M62 28L62 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M96 28L96 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M130 28L130 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M164 28L164 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M198 28L198 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M232 28L232 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M266 28L266 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 28L300 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M334 28L334 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M368 28L368 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M402 28L402 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M436 28L436 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M470 28L470 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M504 28L504 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M538 28L538 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M606 28L606 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 28L640 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M674 28L674 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 62L692 62\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 96L692 96\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 130L692 130\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 164L692 164\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 198L692 198\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 232L692 232\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 266L692 266\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 300L692 300\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 334L692 334\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 368L692 368\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 402L692 402\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(-65 0)\" opacity=\"1\"><path d=\"M77 107H349V141L402 122V191L349 176V239L402 221V290L349 272V325H77Z\" fill=\"#d69b63\" stroke=\"#4f3730\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 133L309 133\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 154L309 154\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 175L309 175\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 196L309 196\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 217L309 217\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 238L309 238\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 259L309 259\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 280L309 280\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 301L309 301\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(65 0)\" opacity=\"1\"><path d=\"M349 107H640V325H349V272L402 290V221L349 239V176L402 191V122L349 141Z\" fill=\"#a36a4c\" stroke=\"#4f3730\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 133L616 133\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 154L616 154\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 175L616 175\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 196L616 196\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 217L616 217\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 238L616 238\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 259L616 259\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 280L616 280\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 301L616 301\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"360\" y=\"389\" fill=\"#4f3730\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">TAILS + PINS / PLAN SECTION</text></g>"
    },
    {
      "title": "Close",
      "note": "The two silhouettes align as their shoulders approach.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#ead6b7\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M62 28L62 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M96 28L96 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M130 28L130 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M164 28L164 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M198 28L198 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M232 28L232 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M266 28L266 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 28L300 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M334 28L334 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M368 28L368 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M402 28L402 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M436 28L436 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M470 28L470 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M504 28L504 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M538 28L538 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M606 28L606 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 28L640 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M674 28L674 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 62L692 62\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 96L692 96\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 130L692 130\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 164L692 164\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 198L692 198\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 232L692 232\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 266L692 266\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 300L692 300\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 334L692 334\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 368L692 368\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 402L692 402\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(-27 0)\" opacity=\"1\"><path d=\"M77 107H349V141L402 122V191L349 176V239L402 221V290L349 272V325H77Z\" fill=\"#d69b63\" stroke=\"#4f3730\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 133L309 133\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 154L309 154\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 175L309 175\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 196L309 196\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 217L309 217\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 238L309 238\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 259L309 259\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 280L309 280\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 301L309 301\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(27 0)\" opacity=\"1\"><path d=\"M349 107H640V325H349V272L402 290V221L349 239V176L402 191V122L349 141Z\" fill=\"#a36a4c\" stroke=\"#4f3730\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 133L616 133\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 154L616 154\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 175L616 175\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 196L616 196\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 217L616 217\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 238L616 238\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 259L616 259\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 280L616 280\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 301L616 301\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"360\" y=\"389\" fill=\"#4f3730\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">TAILS + PINS / PLAN SECTION</text></g>"
    },
    {
      "title": "Seated",
      "note": "The profiles meet and the taper becomes visible as a dividing line.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#ead6b7\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M62 28L62 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M96 28L96 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M130 28L130 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M164 28L164 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M198 28L198 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M232 28L232 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M266 28L266 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 28L300 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M334 28L334 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M368 28L368 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M402 28L402 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M436 28L436 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M470 28L470 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M504 28L504 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M538 28L538 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M606 28L606 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 28L640 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M674 28L674 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 62L692 62\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 96L692 96\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 130L692 130\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 164L692 164\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 198L692 198\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 232L692 232\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 266L692 266\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 300L692 300\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 334L692 334\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 368L692 368\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 402L692 402\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(0 0)\" opacity=\"1\"><path d=\"M77 107H349V141L402 122V191L349 176V239L402 221V290L349 272V325H77Z\" fill=\"#d69b63\" stroke=\"#4f3730\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 133L309 133\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 154L309 154\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 175L309 175\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 196L309 196\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 217L309 217\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 238L309 238\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 259L309 259\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 280L309 280\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 301L309 301\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(0 0)\" opacity=\"1\"><path d=\"M349 107H640V325H349V272L402 290V221L349 239V176L402 191V122L349 141Z\" fill=\"#a36a4c\" stroke=\"#4f3730\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 133L616 133\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 154L616 154\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 175L616 175\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 196L616 196\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 217L616 217\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 238L616 238\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 259L616 259\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 280L616 280\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 301L616 301\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"360\" y=\"389\" fill=\"#4f3730\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">TAILS + PINS / PLAN SECTION</text></g>"
    }
  ],
  "sources": [],
  "method": "The plates are original illustrations made for this edition.",
  "audio": null,
  "table": null,
  "lab": null,
  "category": "Craft & Materials",
  "volume": "09",
  "issue": "03"
};
```

## File: `tests/behavior.json`
SHA-256: `cf3df415b575facb7b81249d7a2f1f83826cf6a2f343c56423817b98e6b9581c`

```json
{
  "frames": [
    "Mark the tails",
    "Transfer the profile",
    "Bring the shoulders together",
    "Read the lock"
  ],
  "options": [
    "Exploded",
    "Close",
    "Seated"
  ]
}
```

## File: `index.html`
SHA-256: `cac7a2e2839b17f2c0754053134ba91d104f178daacc2837c7c77f8f0d716c90`

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#ede1c9" />
  <meta name="description" content="Look down on the joint to see why a widening tail resists being pulled straight out." />
  <title>The Joint Holds — Scroll / Studies</title>
</head>
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>
</html>
```

## File: `package.json`
SHA-256: `eba16bc80269884096889409c05c2fcf3771895e884d484a1a2aa1ae6d679171`

```json
{
  "name": "scroll-studies-the-joint-holds",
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
SHA-256: `668157a8d70a4e2b6d824e1defda6b44b6d87de5c88c1be2ea80c3baf04a3cee`

```json
{
  "name": "scroll-studies-the-joint-holds",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "scroll-studies-the-joint-holds",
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
SHA-256: `2582f04a31b915cf8786ce71bb4be8be54554443043504ab5f21a4dd4cc4debe`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdCUBc1aH/8cMyAwww
wxp2whKWsASSQFaN0ZioURtjo63xVX1aW2urdXna/tX3rO+pz9buWpfnUrVVW5eaWE010ZjE7JAE
whICCSQsCQQGmAFmYGaA/xnIRswCMwxw4fvpKU5mhpl7zyzc87tn8dQf3iEAAAAAAACUzF0AAAAA
AAAoHAEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAA
ikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIR
cAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwA
AAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAA
AABQPAIOAAAAAADOz7Dj9w/d99TWJoGxy1MojOngho8+WJV38IhZ6KJTZy1Yumxe6iTVqdstTUXv
v/fuhpJ6g80nMn32dctXLIzRyOs79r/18G83NPbfySc4KXnG0uuXzQ/XnPzFjsq1r7y9Jq/WaPUJ
Tpt7093Xzzj5sJb6tU88/reK4IWPP3ZLuubMLTr/rYNmPbb1uUffNlz94GPXJagGdf/ite98si6v
qm+D02cvvnLp/L49FU2bn33y9TzzwLv7ZNz92AMLQ4Sl5oNHn1xzOGzpkz9fkawRrXm/ve/VYpH1
w9/fPTtA3s2w+09PPr/RaP8NjTY8Ln3xyhsvTT65U4bdv3/y+a3G0x92+k+fuGe+zn6xo/i1h5/b
0jjgSWf9xxN3zdL1b6+hZNMH73+5u1Rv1gQnpGctXHblRck6AQAAAECZrHXFa1d9vqWg0t74Co2O
TUqevnDRpdkhKnuT5JcfiBsfeyg3RIyS4w2fs94WtvjJn9+UPNS2m0oXF5/Yoe1rrFmPfvrHJ9cE
3/XUbZkBwjHnrj04TlkBh7Vpwxu/faFQtt09dcEqU23xuo9Uadmpk062kw27X/nt8xv1wn4HrThS
smNLztL+gOMEn9AwTUeDvqJw3R/qRcDPbzoeSTTteOXFv9mb7p4+KrO+dP3zz6oe/cX1ib5ipFir
t35ZJlJumRczqDd0x/4Pnn5u3RF5yUerE/rS/DUdwdOzY/o2WKWLTIiZbLCa9PWNZnuaExms8dVF
BAzlk6IJ1lr19aXb/vJEjf7xB1cc//CrNHHxCXX1TUcajFZZw2ERk0K++bA+kdHHP5Tq4JgTt1oP
bXru6fcqrfbcRCsMlXnrDQHpM5J1jgdCAAAAAEbRsbzXnn51tyZnyXU3x0TJRoloqiuv77CJMUId
vvDHD2R02C9aG/PffWWTmHfrTQuD+9onmpAoBxoimtTr7k4Vw2SM155iKSvgMFWXVJmFZ8r3//OB
JeEqYTUcqmzSnHprWg9tW71Vphva6Xc/eNfCcJWl6WCFbcA7VxW/7KEHl8SZ+noiNBQV1K9It3eX
sNYVrsszClXyd5+6d0nA/tcefW7L4W3rShYlzhqpLgat+zesq9fNWj5j0qBiCGtr7cFGIUIXPPyr
m1NlqNHRdPCQOeJ4HKPLvPnezJuFtfwfjz/2eX3kgrueGmpS45my8t4HFnoW2dOi2q/eL1j40LwQ
tej/SD92nWHHs4+/nCdSb7v3gfnfCGT7azjqzL0wHNp/1Cq08370xH3ZOnv3k5qDJi3ZJAAAAKBQ
hiMlZa3Bs++8eUX2iSZXdkb/Lbt//8vXZfNKvPrwja/aGxd3P/GzhSHW1v1fvfHRmoIqo8lTOzl9
8c03LunrrWAq//uTT5ck3pBt2rCt6LApYulN8QUflGf/6LHbUo4/bmvxa4++Wj3v3p/dnDCUWEIV
EpdyvLlyTL9GtdUal5CaHq5qLX7p0d805V6bWLdxc2mDNWn5d7Sb/qFf9LPHF8Wq++9t737ybsc1
jz1ySYR6wB7v+P2T73Ysf+zReWLDi4+/WS7TiN/9YJu84WQzZzhqr4+lafea91Z/WlJjsHmGxs9Y
duNNSxLsj2+p//SJZzbE/eiJO/sr5/SOJNbqT3/zyzXBSxeLnesKahp18x957I4k/Y73P1q9ZX/f
+IbkGYuvWLE4Qyd3qqNm8/sfrem/PjR59sobV/SPBrAYita8t2ZD+cEjRrl3npPn3vHQzbMnKand
pqyAQ6VRy8q1HS0sqZ4VnBig0sWlnPY2sjaVl8tWtJi8aFluuP1FUIckpp/9gaz9DyeOv1Smukr5
i55J2ZmRKqFOmJWm3bLRWF1htM7SjciLaT26c/3ujpili1MG+4lV+dg3rLVyZ0l97Kxwje8599Rx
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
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
AAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4nkKRenuaBYA
AABD5OEbJAAAwLhGDw4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACK
R8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFw
AAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAA
AAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIrnKQAAADDWmarffOrT7aq0+x++JFkjDAX/
evrlQ9rrbnj4ihCV/da6z9/66vPCNrNP8MwbLrt1bt+V4ht3c4rNULL9tXdKK5pFWNacW26ZlqA5
foOhcu/7H+wurDILbXDWkktWLgrTDP5RrQ2f/+6TbfFXPnxD1IV+y1T+5cb319bUGruFNmbFT65c
FOMpf/2jX/1jbW3f7T7+0ckxl109Z26M14nf6Ku0ZhG95PqHl4cdrwFr0+e/e39V1anH9Uy79Bf3
pAaf/lDHeSTd9N17FmjPV3XWloJPtq/Nr6lq7vZMmv3wPTNizlvR1vrdv3tiR5UIvu6R6y9Tlf7u
qS1VtoAlj9ywPMbzXBtsyP/kiddqzKc/SlDa/Y/a3wb6bat/8dYR26kb7A97RYznab/ioQ0LTpqb
e8MVsTr7P7tK3nz3+e2nHswn6/LH70rSHf+XMf+l918rtHgmLXj0nvTw4zvSVf7++79bLy6+/4aV
yV4D98ZUvmnLqs+rqppFUHxM9sW5V88NGcJLDwDDj4ADAABg7NMEpMeot5e01httyZpufVWrUfhn
xfv3NUJNBe+vW1VoFp4ewqzf9da64LDrlyd4ieFlOPDuW0UVpoCkpO6Kwi1vfRp8PJIw1a19a8su
vX/SzDhb1aFdqzbHpy9bFD7YQ0xDeck2fcDFt1wwE7HVb1r30gdHZNPcJyjAR7Q1GC2nHcj6p82J
VDVUFRaWvmMNSb4rPbi/Xuqrq4zCx1PUVzXorWHhA6IH/7SLY8JVHvKSNj7ER/5H5Z9+8XRbg6m+
ZH9pg0f0zJTkYP/4eK/zB0Omqj3vrz1kjp9ycbZaePoPOkVqLalqzVJV19sGPtrZNlgTnXLFkgCj
sWHb9mPmoMg52cHasNjg055JmzQlJ8an71JgkvZUzfvET8kKMpUXHtm1apMmvj+e8AjPmbFEU1e6
6VCtLSDr4pj4tNMiCYO+pMbi6eNhq62qNaaHB59/F2z6/PUvvVtjDYucOUdtrGrIz2+6jIADwCgj
4AAAAFAATViSv2dhS5XesiC4q7a2TfjEJIf1pRj66q9luhE9/aH7c4KrNv3q+f352xuuSIgd1qam
TV96oNzokXTTlffkWD753T/WFuyvujoqXSOs+pryBhF22aV33RBltXcYqdlV0rYgPHBwTX1j6dfV
1vj52RcMRExH1q8/YvaJXHH/lYtivIS1y2D1OHWrNuzi6y7LtpU999RXpfoWg1X0tf9t+qojelXk
gpyuTfnVtcZpA1rsPsFzr74kR3f6c2iSF8xJFl0lpurSBq+0y+YvTxjEgbKn2v5U0WnXXbgHyslf
EZ4atb70SLlnq0qrNhtP3nD2DVaFJ12xPMlav7tq+7H6GPlESQO2WniE5eRct+AsFR48c/rKRf41
7//j2fUmo7FLCPlu8QxOn7Y8OcxWcqjWLCvtovTTNtqkl/GKT/plUTXr60rqTTnB59+hbn15q1n4
X3bLlTf0pWlWk00lAGB0MQcHAACAAngGx4cFC3Ntrclkbauq7/YMj4rua4GaDA16s9BGRwZrPHXh
YeE+wljbarSKYdWtr5WtWU2wprWw3BQcrBbGlnpjX/cDlVrlKYz18hm79A1tJtFtaDAN8smtNQe+
rvJKvyw2+IL31B+pahCe0VPSw/syHZWXTnNG+mAz6PvrIexEw7ytqrRNhMdkZYUFW5tki33A3c36
bZ9ufP/9ze9/tDu/pks4SqULCdeK5m1bvq4cwoMEx4eoqkrWV4iw+NN347wbfE7dDfn5q+SOvL/5
820NZ/6O1VRrfxz/+AsPG7LpKxr0qpC0rLh4jaWqtOVCT+8RHG/vSrP++dWvfl5WabCpNJw4BTDq
JvoXUU9Pj+gVAABgTHFzF25unIYZSBMcGa4tLS9vMqaZao0iODu4f3IIq9lilsd0Gg/7vzzVKpWw
mYz2jGE4z6d3W032LgDm8r0flavTZSBhs/RnKKrg+IvT97xVuOmJezf139Vmsgwu4Ogq/3q/Pjjl
pvgLj6axWrvsO6RR+5x1p4wHXv75Aflfn6TpdyyPP97BwdBUWmtRRQuj2UMjzPYWe7rmtFZ+W+nX
paX2Cx5J4VNyYhwa0WNqWP/apnJtTJJnzScf7En64ZSGVVtK4uffuuD8M554qIJDgqtqCq2RWWG2
Wk+LGNQGn5Ox4oDMSiTPeG1WTpjmxHPXfvD+vR/IawNm3nLZxY0iXzQAABAASURBVDEXOuiXqVlJ
q83H39psUfl06+1jZKI059sNz+C5l91l2vjOp4d2rfpq16r8mbdcuZIhKgBG2YQOOGS60VBT5+bu
2uOn3p5eNzc34SZcp7fXHtLYn8WVZHW5U1eDeg7R0+vyurK/HPbDf+E61NXgjUxdyWdxc1f+x5y6
GjT5lWivKZfux8jUVXePu8eQ68rX398/QCswgCYkKcyjsP5IVZVJb1OnJQX2NyZVKrWnPVbotscK
NovVKpueGtUwjxbwUGnsEYA258qnVnbnv/ru157q43NvqgLn3nVTdEFVaUN3cLDx8zeLTP1RywXp
q74u6YpfPiVmEPdWqexzYVhNFrNV6M5yf/+kLJ+GwmNGfZvV8/jRram2psYozKU7XuuLMUT5wBa7
T9wdj181cIjKkJmqSjZVqdN+uGC52PHbl/e++6kIK29qDr/wL6q0kVlZDSbrlPjgA18Ly6A2+Jw8
km664Z6zDVHxiY+Jtx4prW1rNg0i7DLJeKVbmA998Noh+z89a6qM02KCz99U0CQvuuoXC0w1JXnv
vlW66/3t6cnXzL1gbxwAcKGJ3YNDHjq6u4fHRAlX0jc0+un8vby9hct0tLXbrFZdUKBwmW6bTV/f
OCk6QrhSU/0xbaBO7TXc06Kdpt3QJpsl8lmEy8jXovmYflLUII5vnNB4pD4gJFilduFo17ZWg2xa
+elc2MCwWiyt+pbQiDDhSsfqjgaFhXp6uvDrztjS6u7h4af1Fy7T1dnV3moIDp8kXKmh9khI+CQP
V9aVQd8izy/7+vsJl+k0m01tHUGTQoQr1VfXTYqKcGnG0drUrPb20vj5CpfpNJlN7S6vq6OHa139
p3bCUGni4/2FfTbHLrNnQHy4+vjV2kDZDq1qaDJaY1X6hnqz0AQFagfxB8JqaKrRd6t0wRdqx4q+
xTh8PIW+vt5kjbbUNFiERhPsc/K3NDHZ6THCVvPl6nqbR3z0YObatNUUlFSp4m9JG9SfGZU2LEwr
amuryvUp4fYJO+RfW89TIY427LKbFmjjV/9uVdXa/Kb0RSEq0VVf3tDsGXDxyvk5wd016zd+UFJT
pZ8WEz6cX3BWs8ksLEZjt3bu7Guyqt/6ek+t8JkTPYhQwtM/Z+WyufIwcduBE1cN/wYHz5xzR3bL
W7/6onDtnpKcxdnnPfgxyHjF7BG/5NKr073MVXveWdVUWmVZcN43hknfIoIDNSr56ucuyT/w8q62
epNNBE/0/uEARhVfQQAAAMrgFZwcol17oLRCiLAp8SfWy1CFxy3I2l2xa8dLz9VoGo40i4DLFkSe
3pjVF+5539g3tsNTm3VZWrKu/xdt9dvXP7tKH9a3IumFRhZ4BicnxXgeq3j/s+fyuytqhXbmlBND
QUwlH23cZtao9EfyS1ttPjFz0wcRcJiOfP11a/Bc+1qng6KLvOyy4MJVNe/+6h+FWYGitiX4umtW
nj5DpvBKmDM9ff0Xhev3ludclq5pq6poE9opOVmx8imCjSWfFjaU1poWhA9nbK+JnxLvU1P67qcv
1cZo+yc9DYrNiXZolIbV4Q3um4Oj4fgqKjPnpCec9tqrgmOX2Outav3x3MemLyndVFpXrpevf8PX
qzbXpqVflh0o8yB9aYN85+TkxKfHeFq1res/OVJT3mTKOTlVral8/fb3C+376BkUtWBBfLCqq/bz
T18qVCenyeiptWSXRfiExTANB4BRxrcQAACAQmjCI8M8DxhtQhsdddoaF9qcW5d5Bm9Ztb3BGDxl
xR3zFyUP6AxprjrwdVX/RX+RJQMO4QBVeMpNK5veXXWgokIEpWWuPDnVhWybGxt2bTfLC55hMUtu
WJBz4XP4Nn1pSYk57JqcgEH3RPRKuGLZw8F7Pl9/oHD7AZs2ZoVWfeZddLFL5gQUrj3weeH0+PSG
0vpun/jI/lrShoUEi5qaklZDjnYYO3Gqgqfccpfp/ff3Fn5dahPqsDB1Q4P92ZMXBA61h6WsQ4c3
+OQcHEIEa9NSEnSn179XTM60rM+/Op776Lrr83ev7XuxhGgt/Lq13Bg2JztQZ22rqGqV8Up/aqbS
BkRrRVV5db0pNuH426y7obC0of+i1pw8VwYcXmFzpucY9xbmlxrlvqel3XLdnBzGpwAYZW76wzuE
cnR3NIvh09Pdc+zIUYaoDAZDVAaPISqDxxCVwWOIyuCN3BCVaIaoDMrRw7URk6PFaPPwDRIYK6xN
Xz63+uvwxfevjHXhH2QAwIRDDw4AAACMJGu3Jiv3huxI0g0AwLAi4AAAAMBI0oTNXeTaznsAgAmJ
FeYBAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIO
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
y7bkEdqyGsvK3X2W1t5Y7Lz2gKP/6y9HJSVoCUers7C2T4+mqvaMFtkIW8KI7t5YJTncqD1QWg8r
nb2m6/BU1nouXHxwDh3XdM8MAOAfjRYcQJDasuvFH21qvOSNxrdmPPrYv445M/aKt/a3P/5tkUeY
Mr/2o0ccvXs2U+rfe2Fp4QVDRxqSHnzsifFd4xSozX/88aubW+K+9h//Z2L0JVoTK0eKN73/59Im
l/t4QNxqsUfHp4zKnvT5kdEhHEzhfF7nb37035XnhvI0GC2R9pQx/zI7K7n7J7C39r9+9NuSC37B
ni0TZd/aH75U6hODMx7+9r9m9RRd257f/ccbVdZZj/779GHdG3+s4W/vrfp/NfWtHn/AYIq0J8SN
zroze0ys+Zo7heveO/LEf39qanx/7klXj+74xUv/XXNu3xtMEdGxSZNnTs1J6Clw757f/fCNKjl3
4Y/uv/wsjxa+8sqKshPCkvn9/7g3udcIjA1rX/2/+a3CGPe1H57d7/7K5S+9XGiY/OS3v5rSzz17
omHXe/+zxdnQ0q6VlrZH4lOSRo/Pyk65rWuOatOm13+87iKDcZpyvvajb/Y6UL3NxVsKi6obGhra
/cbB9oSkjEkTvzAmStvMpW9UXXK4aUPcA//3X3OsRwt/8cqKygumsuV8/4f3nNtkb3Phph079tU2
uoUlPj590sQvjo/tWQHf/3vjxXer/cLSqzy7P4CulFk/fvzO0I6pA+haZ1vpdqfkyEjrNcKr0tpY
36pVy6228K4zQZjRHKG9qrQc8qnp/epfUwq3aadcz4G9+SUTHsyxBt/S4d6zasVbO650e0qYdUxe
+saKvQ1rV64b9s1Zmd3vdW1btubiQ6j0x1Wtf0R8bu7wwo0Hi1etHz1iflZU1+TaCqxY36AK46gJ
OSN6ZiCPcMRKFTVVWzcWORbk2rQFqO01W5a9nX/g/FnKkWaDOOht9nhFfN/TkVK9aU1+lWLNvm9u
ju2av6MAACFFwAF0kW6zJ0QHeq5++dtc7dplK5Mtuqearb1qPvdhUVqcNR5hNApffZXL6zD3Sjgk
OXp4km2ALyCUdrf2v8YIm9UoSYN7v/0K1OY/v7LsDzUnhCEibvSYaPlEW0trZcF7brM9ebrxk/5F
Zbg9ffz/p13/8rc11+xrrC3c9PP61kVP3Tta22TpVnuC3d0WUNVjbvdxEQxibpOFwRI7pO9KHq/c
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
AHSPgAMAAAAAAOgeAQcAAAAAANA9Ag4AAAAAAKB7BBwAAAAAAED3CDgAAAAAAIDuEXAAAAAAAADd
I+AAAAAAAAC6R8ABAAAAAAB0j4ADAAAAAADoHgEHAAAAAADQPQIOAAAAAACgewQcAAAAAABA9wg4
AAAAAACA7hFwAAAAAAAA3SPgAAAAAAAAukfAAQAAAAAAdI+AAwAAAAAA6B4BBwAAAAAA0D0CDgAA
AAAAoHsEHAAAAAAAQPcIOAAAAAAAgO4RcAAAAAAAAN0j4AAAAAAAALpHwAEAAAAAAHSPgAMAAAAA
AOgeAQcAAAAAANA9Ag4AAAAAAKB7BBwAAAAAAED3CDgAAAAAAIDuEXAAAAAAAADdI+AAAAAAAAC6
R8ABAAAAAAB0j4ADAAAAAADoHgEHAAAAAADQPQIOAAAAAACgewQcAAAAAABA9wg4AAAAAACA7hFw
AAAAAAAA3SPgAAAAAAAAukfAAQAAAAAAdI+AAwAAAAAA6B4BBwAAAAAA0D0CDgAAAAAAoHsEHAAA
AAAAQPcIOAAAAAAAgO4RcAAAAAAAAN0j4AAAAAAAALpHwAEAAAAAAHSPgAMAAAAAAOgeAQcAAAAA
ANA9Ag4AAAAAAKB7BBwAAAAAAED3CDgAAAAAAIDuEXAAAAAAAADdI+AAAAAAAAC6R8ABAAAAAAB0
j4ADAAAAAADoHgEHAAAAAADQPQIOAAAAAACgewQcAAAAAABA9wg4AAAAAACA7hFwAAAAAAAA3SPg
AAAAAAAAukfAAQAAAAAAdI+AAwAAAAAA6B4BBwAAAAAA0D0CDgAAAAAAoHsEHAAAAAAAQPcIOAAA
AAAAgO4RcAAAAAAAAN0j4AAAAAAAALpHwAEAAAAAAHSPgAMAAAAAAOgeAQcAAAAAANA9Ag4AAAAA
AKB7BBwAAAAAAED3CDgAAAAAAIDuEXAAAAAAAADdI+AAAAAAAAC6R8ABAAAAAAB0j4ADAAAAAADo
HgEHAAAAAADQPQIOAAAAAACgewQcAAAAAABA9wg4AAAAAACA7hFwAAAAAAAA3SPgAAAAAAAAukfA
AQAAAAAAdI+AAwAAAAAA6B4BBwAAAAAA0D0CDgAAAAAAoHsEHAAAAAAAQPcIOAAAAAAAgO4RcAAA
AAAAAN0j4AAAAAAAALpHwAEAAAAAAHSPgAMAAAAAAOgeAQcAAAAAANA9Ag4AAAAAAKB7BBwAAAAA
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
AAAGSURBVAMATf/NU+2ydi4AAAAASUVORK5CYII=
```

## File: `reference/1440x900-scene.png`
SHA-256: `405c8ec9d429c60951e3d593534dc0eeca2208e77b042bf8dffa93d299099531`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdB3xb1cH//2PLsi3Z
srxXbCfejneWTQYkIWGE0DBTCqWltNBFH7r/T9un60fbp+3TllLaAoXSlELZ0DACISQkgQzibNvx
jJ3YTrz30LBk638chwzHluStG3/enFeQpSNd6Wrce7733HM8GoveFQAAAAAAAErmLgAAAAAAABSO
gAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AA
AAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAA
AACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAA
oHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACge
AQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8AB
AAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAA
AAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAA
QPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8
Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4AD
AAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAA
AAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAA
gOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4
BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEH
AAACAAAASkfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAA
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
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
AABoHgEHAAAAAADQPAIOAAAAAACgeQQcAAAAAABA8wg4AAAAAACA5hFwAAAAAAAAzSPgAAAAAAAA
mkfAAQAAAAAANI+AAwAAAAAAaB4BBwAAAAAA0DwCDgAAAAAAoHkEHAAAAAAAQPMIOAAAAAAAgOYR
cAAAAAAAAM0j4AAAAAAAAJpHwAEAAAAAADSPgAMAAAAAAGgeAQcAAAAAANA8Ag4AAAAAAKB5BBwA
AAAAAEDzCDgAAAAAAIDmEXAAAAAAAADNI+AAAAAAAACaR8ABAAAAAAA0j4ADAAAAAABoHgEHAAAA
AADQPAIOAAAAAACgeQQcAAAAAABA8wg4AAAAAACA5hFwAAAAAAAAzSPgAAAAAAAAmkfAAQAAAAAA
NI+AAwAAAAAAaB4BBwAAAAAA0DwCDgAAAAAAoHkEHAAAAAAAQPMIOAAAAAAAgOYRcAAAAAAAAM0j
4AAAAAAAAJpHwAEAAAAAADSPgAMAAAAAAGgeAQcAAAAAANA8Ag4AAAAAAKB5BBwAAAAAAEDzCDgA
AAAAAIDmEXAAAAAAAADNI+AAAAAAAACaR8ABAAAAAAA0j4ADAAAAAABoHgEHAAAAAADQPAIOAAAA
AACgeQQcAAAAAABA8wg4AAAAAACA5hFwAAAAAAAAzSPgAAAAAAAAmkfAAQAAAAAANI+AAwAAAAAA
aB4BBwAAAAAA0DwCDgAAAAAAoHkEHAAAAAAAQPMIOAAAAAAAgOYRcAAAAAAAAM0j4AAAAAAAAJpH
wAEAAAAAADSPgAMAAAAAAGgeAQcAAAAAANA8Ag4AAAAAAKB5BBwAAAAAAEDzCDgAAAAAAIDmEXAA
AAAAAADNI+AAAAAAAACaR8ABAAAAAAA0j4ADAAAAAABoHgEHAAAAAADQPAIOAAAAAACgeQQcAAAA
AABA8wg4AAAAAACA5hFwAAAAAAAAzSPgAAAAAAAAmkfAAQAAAAAANI+AAwAAAAAAaB4BBwAAAAAA
0DwCDgAAAAAAoHkEHAAAAAAAQPMIOAAAAAAAgOYRcAAAAAAAAM0j4AAAAAAAAJpHwAEAAAAAADSP
gAMAAAAAAGgeAQcAAAAAANA8Ag4AAAAAAKB5BBwAAAAAAEDzCDgAAAAAAIDmEXAAAAAAAADNI+AA
AAAAAACaR8ABAAAAAAA0j4ADAAAAAABoHgEHAAAAAADQPAIOAAAAAACgeQQcAAAAAABA8wg4AAAA
AACA5hFwAAAAAAAAzSPgAAAAAAAAmkfAAQAAAAAANI+AAwAAAAAAaB4BBwAAAAAA0DwCDgAAAAAA
oHkEHAAAAAAAQPMIOAAAAAAAgOYRcAAAAAAAAIMkBPgAAAFQSURBVM0j4AAAAAAAAJpHwAEAAAAA
ADSPgAMAAAAAAGgeAQcAAAAAANA8Ag4AAAAAAKB5BBwAAAAAAEDzCDgAAAAAAIDmEXAAAAAAAADN
I+AAAAAAAACaR8ABAAAAAAA0j4ADAAAAAABoHgEHAAAAAADQPAIOAAAAAACgeQQcAAAAAABA8wg4
AAAAAACA5hFwAAAAAAAAzSPgAAAAAAAAmkfAAQAAAAAANI+AAwAAAAAAaB4BBwAAAAAA0DwCDgAA
AAAAoHkEHAAAAAAAQPMIOAAAAAAAgOYRcAAAAAAAAM0j4AAAAAAAAJpHwAEAAAAAADSPgAMAAAAA
AGgeAQcAAAAAANA8Ag4AAAAAAKB5BBwAAAAAAEDzCDgAAAAAAIDmEXAAAAAAAADNI+AAAAAAAACa
R8ABAAAAAAA0j4ADAAAAAABoHgEHAAAAAADQvP8NAAD//w/iJAUAAAAGSURBVAMAncee35QGugMA
AAAASUVORK5CYII=
```

## File: `reference/390x844-demo.png`
SHA-256: `19c0993458c2bb514a4ef82f88e87e292e5a12ad07ebf37e3d3f8bb50a6db17b`

```base64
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
AG4tqL4XCZaHAAAAAElFTkSuQmCC
```

## File: `reference/README.md`
SHA-256: `79607becd3927225d942a37a9cec6e6dc7fc0af38f73620d5ee331541c75d212`

```markdown
# The Joint Holds — screenshot references

Headless Chromium 159.0.8154.6 on Linux; device scale 1, en-US, light color scheme.

- `1440x900-hero.png`: desktop opening.
- `1440x900-scene.png`: desktop plate 03 at 62% progress.
- `390x844-demo.png`: mobile activity with its second comparison selected.
```
