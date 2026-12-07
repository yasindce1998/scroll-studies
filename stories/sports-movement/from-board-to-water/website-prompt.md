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
SHA-256: `55886f4e82ea360fcbbea3f32d4b0a0aa7d51fdc203dc635830512a5d6a0783a`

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
SHA-256: `cbcf3b9bb621da8665e1d4b482faad1763d2d0a22e29cc93b562a08378575956`

```json
{
  "name": "scroll-studies-from-board-to-water",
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
SHA-256: `bee0263391fea97bc7dcfcd51699de9d40c41fcea5ff18e2bab78cad1e21595d`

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
SHA-256: `f6558ec76e3d08625924284e37d710585d0e64b992186b3f02cd7168e441a10f`

```base64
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
mPTaPKJT9NL9oe+2Ex2hv5nzzhTSo6Wm7ors6nULMxNTU2Pacn5qtNsQS110Dm7P5akppG947tmn
P/t4Kekt9wccpL+c+AAAAH0WenDAvWJifwp/ZZK6A307RC8G0hvpSYm/p3edbgD0pr///nvVxl2q
VKbY/c1/ddXOGff0KHojPenf//m/Dh9PTsvSMuAYyGK++uJzL058NitbWHy+rLCkLL/wPG2w2VhZ
WnHMvQT8p708HIfZkYfbudK/4hOSQ4L9iS70wm/mO/pUDY4c7WZa1Yn+ceIDAAD0WQg44F7Sxqtr
Pvny0zWLHn20rw90l1TXRX0WTQD6jIMJv9GGuipL0sX+c+CX16ZOJH3eydz8b3/ouMogbXiLL17W
vjcWi8nw8fagNwKd2LT9375eHhbmpgQ0VVVTdzq/eKTWU8Noo3+c+AAAAH0WZlGBDvySmPblvv+R
vu26XDF/edTFS1UEoG+orqnb9Pm/VV9+3adf0SYE6dtofvHu8g1dDMKP/+U3Aj2v/op0/Za9BLTz
nx9/IQ9a/zjxAQAA+iYEHNCx7V99n3g8nfRhqzfuyssvJgB9Q4O0cd6yqC7KN97v77//pk2I8gsX
SV8lu3pt7tKPu16pnXtjL1XVkF5Hw82aWp3XqOvTjib/8aB+Lat1YLfVp2ZRof7vyO8XtZgsVif6
x4kPAADQNyHggE699+GWItXmFOx933x/8P9++Z0A9A20pf3Wu6s0SNxoE2LO0o+ljVdJ30Mv3i5f
+1lRl3Mhtdiz70fSu+gWm7fs42vX5eQh8/GWvTRKI73o1q1by9Zsq5RoGAr0qRocpDlc2LIrhjxo
/ePEBwAA6IMQcECnrssVc977qLRMk7k8etSRpD82fv4NAegbaNtv2ryVZ4tKiUboKbZoxaY+2NTZ
uP1rFfsLfP9jQlp6DuktTTdu0C32cFYXpgfbohWfXrt2nfSWjdv//dOR30k/cvjXFPqPCHnQ+sGJ
DwAA0Ach4ICuXLxU9co/l/ySmEb6BnoxkF58W7jiEwLQNxxN/uPNWe+fF10gWkjLyH11+pLCkr7S
Yq+ruzJ9/of7f/hZ9acsXrVZ9JeY9IoPN+yiW4w8rP7IzH13+QYaQJOet+8//xcT1w/LTK7e9MXl
qlryoPWDEx8AAKCvQcAB3bh67fqilZ+u/eTLB97TmH4fnbFgzZ79BwhAH5BfeD589gcLPvjkYqWE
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
d+77Gg/vnALROIdzfud5/w8AAAAQeQIHAAAAEHkCBwAAABB5AgcAAAAQeQIHAAAAEHkCBwAAABB5
AgcAAAAQeQIHAAAAEHkCBwAAABB5AgcAAAAQeQIHAAAAEHkCBwAAABB5AgcAAAAQeQIHAAAAEHkC
BwAAABB5AgcAAAAQeQIHAAAAEHkCBwAAABB5AgcAAAAQeQIHAAAAEHkCBwAAABB5AgcAAAAQeQIH
AAAAEHkCBwAAABB56QFIqpaOjtADOjs7U1JSAgAAR+q5l0mZqT4/hmTyEwgAAABEnsABAAAARJ7A
AQAAAESewAEAAABEnsABAAAARJ7AAQAAAESewAEAAABEnsABAAAARJ7AAQAAAESewAEAAABEnsAB
AAAARJ7AAQAAAESewAEAAABEnsABAAAARJ7AAQAAAESewAEAAABEnsABAAAARJ7AAQAAAESewAEA
AABEnsABAAAARJ7AAQAAAESewAEAAABEnsABAAAARJ7AAQAAAESewAEAAABEnsABAAAARJ7AAQAA
AESewAEAAABEnsABAAAARJ7AAQAAAESewAEAAABEnsABAAAARJ7AAQAAAESewAEAAABEnsABAAAA
RJ7AAQAAAESewAEAAABEnsABAAAARJ7AAQAAAESewAEAAABEnsABAAAARJ7AAQAAAESewAEAAABE
nsABAAAARJ7AAQAAAESewAEAAABEnsABAAAARJ7AAQAAAESewAEAAABEnsABAAAARJ7AAQAAAESe
wAEAAABEnsABAAAARJ7AAQAAAESewAEAAABEnsABAAAARJ7AAQAAAESewAEAAABEnsABAAAARJ7A
AQAAAESewAEAAABEnsABAAAARJ7AAQAAAESewAEAAABEnsABAAAARJ7AAQAAAESewAEAAABEnsAB
AAAARJ7AAQAAAESewAEAAABEnsABAAAARJ7AAQAAAESewAEAAABEnsABAAAARF56AADiLrcgP7t/
/345OdX799VU7T/61qv+6sZ+uf2PfmBjbd09t93eUFf3iuuLBg3MyctraqhvrG+or6kNAADJJnAA
QAyNnTZlxNgxw0aPGjp6VGFJ8cvXNzc3f/Xjn25taTn8ziPGjZ06Z9bxfqvFjz+5YcXqw6/Jzsn5
9Nf/6fBrEr9tc31DInbU1dQ8eNc928s2BQCA15fAAQBxc+HVV1z81quOeVPNvgOvqBsJG1etuf8X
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
RJ7AAQAAAESewAEAAABEnsABAAAARJ7AAQAAAESewAEAAABEnsABAAAARJ7AAQAAAESewAEAAABE
nsABAAAARJ7AAQAAAESewAEAAABEnsABAAAARJ7AAQAAAESewAEAAABEnsABAAAARJ7AAQAAAESe
wAEAAABEnsABAAAARJ7AAQAAAESewAEAAABEnsABAAAARJ7AAQAAAESewAEAAABEnsABAAAARJ7A
AQAAAESewAEAAABEnsABAAAARJ7AAQAAAESewAEAAABEnsABAAAARJ7AAQAAAESewAEAAABEnsAB
AAAARJ7AAQAAAESewAEAAABEnsABAAAARJ7AAQAAAESewAEAAABEnsABAAAARJ7AAQAAAESewAEA
AABEnsABAAAARJ7AAQAAAESewAEAAABEnsABAAAARJ7AAQAAAESewAEAAABEnsABAAAARJ7AAQAA
AESewAEAAABEnsABAAAARJ7AAQAAAESewAEAAABEnsABAAAARJ7AAQAAAESewAEAAABEnsABAAAA
RJ7AAQAAAESewAEAAABEnsABAAAARJ7AAQAAAESewAEAAABEnsABAAAARJ7AAQAAAESewAEAAABE
nsABAAAARJ7AAQAAAEReegDoLhkFH/7C2z437rWfWCoWPXD5f5VnnbPg/vePzm+t+q+v3vP1svaj
f5+alY9e/u0NO1qPeGzeyFEfvmTiWSMHjCvNy88IzdW1Zbt2PfbIsu8vqq49+NjcGz79tq9Mzmou
e+ZtX1219vDHZmSed/Wlt14+OCs0PPbLP97ywL7aAAAAxITAAURI2pQLz7/13eOGv/Rda3NFQ9bA
grypia9xuTu23v/LXcd/aEbmvKsXfPtg3Wh+9o4H1Q0AAIgZgQPoPq3V3//Hn37/sCtK5l300EfG
5YcDP/nqPV9Z1/KKuw8LJ2bYGWe9VDdqylb+4x3LH1jXmIgUeaWDLrlw5ofPSHvVhx6sG7dePjQ/
UTfu/9Mt9+9VNwAAIGYEDiAiCko/fN3URN1o3rrsQ99+flH1/15du2vvXb988L67M7Naj/fIzHmX
v1Q32pbe/+Atd++tDAAAQNwIHEA0DJs88ZLSxK8ND9y/amn1K29taWhpOfbjMk+//KJbrztYN9Y8
kKgbuypbAwAAED8CBxAJmVOnlw5M/Fq96/dljS1dfFBG5ukXJurGiIN145GFH7pj+w51AwAAYso2
sUAU9M89fWR24tfmyr3bq7v4mLRxF55/6w0jElmk7MmFt/yyXN0AAIAYs4IDiIKMrPyMg89XzQ3N
NV17RNa4M779vxvWttXsaqxQNwAAINas4AAiIS0r4+Avza1dPT3lpYBbU92cOJh19VkfnpwZAACA
+BI4gChobW8+tAQjK6PrnaJtzSN/vPwfF96+K4SMwe+9Yea8ggAAAMSVwAEkz2ueNtLa/pej5prW
tsQvWf2z8kOXNJct+ewd23dUbv/WHWvKEg8cefpXri4tCQAAQDwJHEDSNIf25le/w8uBo6Fu2dbG
xK9ZJYOGd3UhRvtLAaVy5fNfe+RA4mDched87oxsZ6oAAEAsCRxA0jQ3NBycGJpx6OtwGWl5/ztS
tKXmf1d5tKxZuasi8WtB6RXjTjBStLY8dvczB09UCYXX3jD3Eqs4AAAgjgQOIGmaq6sP9YvcqSVH
NIvMgsKpB5dptG3f1fDyEo8d69Y/cDBS9L/k8tNmHbWII7N/Zl7Gcf+glurt3/rlyrLEUcnEz103
dtjx7wkAAESUwAEkTUvlnge3toWQdf67L/nKOcUlh7pDybixX/nI+ecnEkZr1eNldf9/05TqXd+/
Y832Q9M0bv3IWdf8ZR1HXsmga25YcP//vejKV12aUbluyUsnqgyfN/8f5uU6UQUAAGImPQAkS8O+
2+94/ryPzD+rYMC177/m2vc31zRk5fd/6bbmZ+9+9vay9sPvvmPJsx/6Wdat7x43fPL0r//D9K+3
Nle0Zg186f6tO1/jzzp4osqTt0++4sbS/pdcN//arQt/ubU9AAAAcWEFB5BMtetW3fylu774yM7t
B89VealuNG9ft+aLX73j5vv31r7y7u1rH1l4+Zce+K8ntyzdWlsTDtWN1oaydev/60dP3rfrNf6s
lupd/3uiSsHoz103cUr/AAAAxEZK6YwFAUielo6O0APS+ufljJocAAA4Un35uvaG2tADMlN9fgzJ
5CcQAAAAiDyBAwAAAIg8gQMAAACIPIEDAAAAiDyBAwAAAIg8gQMAAACIPIEDAAAAiDyBAwAAAIg8
gQMAAACIPIEDAAAAiDyBAwAAAIg8gQMAAACIPIEDAAAAiDyBAwAAAIg8gQMAAACIPIEDAAAAiDyB
AwAAAIg8gQMAAACIPIEDAAAAiDyBAwAAAIg8gQMAAACIPIEDAAAAiDyBAwAAAIg8gQMAAACIPIED
AAAAiDyBAwAAAIg8gQMAAACIPIEDAAAAiDyBAwAAAIg8gQMAAACIPIEDAAAAiDyBAwAAAIg8gQMA
AACIPIEDAAAAiDyBAwAAAIg8gQMAAACIPIEDAAAAiDyBAwAAAIg8gQMAAACIPIEDAAAAiDyBAwAA
AIg8gQMAAACIPIEDAAAAiDyBAwAAAIg8gQMAAACIPIEDAAAAiDyBAwAAAIg8gQMAAACIvPQAJFVm
as90xqb6phdfCAAAHCkt8ZXqg16IIT/YAAAAQOQJHAAAAEDkCRwAAABA5AkcAAAAQOQJHAAAAEDk
CRwAAABA5AkcAAAAQOQJHAAAAEDkCRwAAABA5AkcAAAAQOQJHAAAAEDkpQcgqc6Zd3oAACD6nly0
LADJk1I6Y0EAAAAAiDKnqAAAAACRJ3AAAAAAkSdwAAAAAJEncAAAAACRJ3AAAAAAkSdwAAAAAJEn
cAAAAACRJ3AAAAAAkSdwAAAAAJEncAAAAACR9/8AAAD//87qqmAAAAAGSURBVAMAWCqFMO0s07cA
AAAASUVORK5CYII=
```

## File: `reference/1440x900-scene.png`
SHA-256: `0c1a2ae99f2e8a8f7dde5b3bca78b62001ddfac9a443b5620430079fd9a5aecd`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdCVxU5cLH8QeFGQZZ
FJRF2VzGBXFBNCjU3CvMhTSXUrMsTbNoMfNmeW+W9+2aLZZpZpaGN5c0NG9Y7gsYpIAiuI0LqyzK
KMM6A+h7EDUzZQYE5ODv+5k7Pcx5zpkzZ+Yiz3+exdzBu78AAAAAAACQswYCAAAAAABA5gg4AAAA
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
7ZOeQd1sQ5Ovf5utPztf+r49QdpXu/SDEPWyl4LGd/kqNvyUoeRU2NrRYdfPaePuz3uN+3Wu7xj1
toiowgrOMCc+LctQbJuUuGPf7ScZUTo4edsXHwxZP/t6z44t2/9SIWV7yLCFx8qax2FHkz+Z9bF/
N297zU6tdIKJn89afL1W1MqQ3a988kZwoJfb9vAbX+wnb1tzrT9L2IaXrZ03TR040Sd6RpToPnpY
kIfupzkLXt5+NdEIizs4d8aC0X0Dtq/aohW3VZXTUDj4trXNiV0ze+H1vgb74oRRZR0x+nYyHH3j
9a9XXn0T12zXLFg2eeL4zqsTolLudLmsK/tcmQvnfPl52RsdviNJ9ds7XQI0ax6ZdfXShR3VOMxY
4O/baXliRJ4qYHRgP+uzc6cvvFpZrAyLy1oUPHFcz5WRP18fVFV8cPni8k/gmlid+9cj+6sTX3jp
u6sf5siIXNtfJ/n28wiPTyi5+jlRK+M3DXt929XuIVGhkbpNn/QNHrB756rM8mNJ/6eYsSQqXtqa
HD43xCsg2DdQvSs6tvBUwllNbnG/vMSIvcdO3Xb6DOsWQeP9HZN2TXh9Q9n7IqLWbE9dt2hk8Cj1
lnnH4mM1jgOKhVoXHxO3hSEqAAAAAOoq2a2iYu7Wzbe7TXH09jiN1JDLSw2NOlvkoA7qZn/bpUYc
23YJcCiI3370b9MiqtR+aid92s4E3bV4wpAbvVeTadMisKPt9UPpDu47e21Hg06TXiDSE3dorg1b
0GdnZhks3D1s/3zeJE1E0rVkRK9N3Rmvs/Po0N2+7Edl2ViYF3ZtmJ+6f9GF/YuO/sffXalyd1Ep
KzpD46RziNeK7uPHLwvu+Zha9bcroDsSmZp1/fxPJWiLrJ3drMsjLfM2vfp8veidhN/KzufC1nfn
eFvZubRwt76xb0H8jdcuSjQJhzXCNsDfydbavp+Pk2VS9MqY6/01DNqIvWf19p791XdaKqVKp2HI
jj6ps/Mftmj20Gf87G2FSZQu6sCOFpmR4Tv/fCMSw2J0SrVXJ/s7X65KPldRUtyN42dla7P0xZoY
zfXPSWGK9DmxtneTXoK1fUBHB8uMPz8V0sd1S2y2pYeXr8f1YDG37PTKr6Q+V5ucJ3KSjh68lhOV
ZGXocoSt2t5ClH1OfKXPSXRYdPz1wS86TXREklD7q92ur2mSkpCYfG1riS49W9rXzcGk9WuULi37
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
gg==
```

## File: `reference/390x844-demo.png`
SHA-256: `8b8885cace624a14e3498255563e1e55916ec7353edd3ce7ff44d764db3e56ea`

```base64
iVBORw0KGgoAAAANSUhEUgAAAYYAAANMCAIAAADXDp1JAAAQAElEQVR4nOzdC0ATV7oA4NNKJkoI
8gjUAIqhAiJRBCugBeyCCoWyFe290IfYFrX1Uaviamm1xdaV6i3qWl+rsq3QB3RXsEulokAVqAIK
iIYGghKjhNgQHhICZoLtnSQ8kgAhQdBR/+9yuzGZmcycOfPPOWcm85swp81DAABADk8jAAAgDQhJ
AAASgZAEACARCEkAABKBkAQAIBEISQAAEoGQBAAgEQhJAAASgZAEACARCEkAABKBkAQAIBEISQAA
EoGQBAAgEQhJAAASgZAEACARE9qz7ggAAMgBWkkAABKBkAQAIBEISQAAEoGQBAAgEQhJAAASgZAE
ACARCEkAABKBkAQAIBEISQAAEoGQBAAgEQhJAAASgZAEACARCEkAABKBkAQAIBEISQAAEoGQBAAg
EQhJAAASgZAEACARCEkAABKBkAQAIBEISQAAEoGQBAAgEQhJAAASgZAEACARCEkAABKBkAQAIBEI
SQAAEoGQBAAgEQhJAAASgZAEACARCEkAABKBkAQAIBEISQAAEoGQBAAgEQhJAAASMUHGM7F0mv/6
X7wdaahJkJf2c34trnobG/ecT5DvsyxHc5PWpppL50+eqW3pNGKhs5cunC3NP/RtTduAE40a/9dX
3/W30nxLIcjfd+iyBFnOfvfVMEfV5nTIGuqFJafzz9e2qxb7atizrb8e/CGLWE9L58jVL05DvG/2
neI2D/g1o91D1r7pQu/5d4cgdfePV5vRaNe5a5dOoWtO2nE9dffJqwMvCgBglFFWbr5GzYBM6B6v
LgiZRGkS/N7JdGA/a3qroraJCEompqw50x07xXxBc6fFOJcpk52eFly51mZgUBo9cWaYvxnvp/OV
zfcGnurpP9BTf8hbm2RjmAyqQnj9UqWAX3mzpq6t8+kx45+b6mLRUXv5hugP84kspovdH79dvtWG
323uGMuePmH8mOYrlc0WPn95kU0X/5p7+mrbH/pW5w/0Ryc+xtKG9nRz1W9l3GvXa5qUW/I06vxD
3tysGDvOnNohunLpxjUuv5rf1G545AUA6GV0K8nE0nGaI1VxPf+bo7+NCf3fd/0dp00wralsR51S
blr61U5lQDGZMPvd955jODJGm9y+a9Dhasqa9axF/eWSm7jeye61VV8+XY3M3EPcJpu31V7O+q9Q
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
QVQDAHyfs8FCT4TaAAAAAElFTkSuQmCC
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
