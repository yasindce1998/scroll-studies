# Take Three — Website rebuild prompt

**Scroll / Studies · Vol. 04.03 · Music & Sound**

Rebuild this finished editorial site in an empty directory. Two performances give an editor choices that a single perfect take never could.

## Scroll direction

Desktop: a pinned four-plate scene begins at the top of the scroll rail. Each quarter introduces a new plate; the final portion of each interval crossfades to its successor. Scrolling upward reverses the sequence. At widths below 960 px, heights below 680 px, or with reduced motion, the same illustrated steps open in normal document flow. The interactive activity works in both layouts.

1. **Mark the phrase** — Set the start, end, and a safe edit point. Reusing the same timing helps the takes line up.
2. **Hear take A** — Take A rises farther in its opening and finishes closer to the target ending.
3. **Hear take B** — Take B has a steadier opening and a lower landing.
4. **Build the comp** — Combine the first half of B with the second half of A. In a real vocal edit, listen for breath, room tone, and clicks at the transition.

## Interactive activity: Audition the edit

Select one of the voice-like synthesized takes and press Play. The controls expose Take A, Take B, Final comp. Keep the accompanying text readout in sync with the illustration.

## Rebuild and verify

1. Use `python3 tools/rebuild.py stories/music-sound/take-three/website-prompt.md ./rebuilds/take-three` from the collection root, or create the files from the fenced blocks below. Copy the text exactly; decode `base64` blocks into raw bytes. Every block carries a SHA-256. No runtime asset download is required.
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
SHA-256: `d69b1bc9c579e022ae473a50e73dc529d588322a26ac27ca80d83726f678c6db`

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
  --paper: #f5e4d7;
  --ink: #392829;
  --accent: #833f42;
  --wash: #e8c9b8;
  --mat: #2f2325;
  --light: #fff3d6;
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
SHA-256: `0043724c813d203c984b098a3ca39b63741c877301302a433335fe19a23ace46`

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
  "title": "Take Three",
  "deck": "Two performances give an editor choices that a single perfect take never could.",
  "layout": "feature",
  "visual": "A phrase, two takes, one comp",
  "cover": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#2f2325\" stroke=\"none\" stroke-width=\"1\"/><text x=\"35\" y=\"154\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">TAKE A</text><rect x=\"144\" y=\"122\" width=\"531\" height=\"54\" rx=\"4\" fill=\"#47342f\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M150 149L150 149\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M155 136L155 162\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M160 123L160 175\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M165 137L165 161\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M170 124L170 174\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M175 138L175 160\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M180 125L180 173\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M185 139L185 159\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M190 126L190 172\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M195 140L195 158\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M200 127L200 171\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M205 141L205 157\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M210 128L210 170\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M215 142L215 156\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 129L220 169\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M225 143L225 155\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M230 130L230 168\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M235 144L235 154\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M240 131L240 167\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M245 145L245 153\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M250 132L250 166\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M255 146L255 152\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M260 133L260 165\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M265 147L265 151\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M270 134L270 164\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M275 148L275 150\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M280 135L280 163\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M285 149L285 149\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M290 136L290 162\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M295 123L295 175\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 137L300 161\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M305 124L305 174\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M310 138L310 160\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M315 125L315 173\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M320 139L320 159\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M325 126L325 172\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M330 140L330 158\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M335 127L335 171\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M340 141L340 157\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M345 128L345 170\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M350 142L350 156\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M355 129L355 169\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M360 143L360 155\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M365 130L365 168\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M370 144L370 154\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M375 131L375 167\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 145L380 153\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M385 132L385 166\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M390 146L390 152\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M395 133L395 165\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M400 147L400 151\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M405 134L405 164\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M410 148L410 150\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M415 135L415 163\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M420 149L420 149\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M425 136L425 162\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M430 123L430 175\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M435 137L435 161\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M440 124L440 174\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M445 138L445 160\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M450 125L450 173\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M455 139L455 159\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M460 126L460 172\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M465 140L465 158\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M470 127L470 171\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M475 141L475 157\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M480 128L480 170\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M485 142L485 156\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M490 129L490 169\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M495 143L495 155\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M500 130L500 168\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M505 144L505 154\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M510 131L510 167\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M515 145L515 153\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M520 132L520 166\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M525 146L525 152\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M530 133L530 165\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M535 147L535 151\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 134L540 164\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M545 148L545 150\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M550 135L550 163\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M555 149L555 149\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M560 136L560 162\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M565 123L565 175\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M570 137L570 161\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M575 124L575 174\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M580 138L580 160\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M585 125L585 173\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M590 139L590 159\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M595 126L595 172\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M600 140L600 158\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M605 127L605 171\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M610 141L610 157\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M615 128L615 170\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M620 142L620 156\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M625 129L625 169\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M630 143L630 155\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M635 130L635 168\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 144L640 154\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M645 131L645 167\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M650 145L650 153\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M655 132L655 166\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M660 146L660 152\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M665 133L665 165\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"35\" y=\"250\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">TAKE B</text><rect x=\"144\" y=\"218\" width=\"531\" height=\"54\" rx=\"4\" fill=\"#47342f\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M150 245L150 245\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M155 228L155 262\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M160 238L160 252\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M165 221L165 269\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M170 231L170 259\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M175 241L175 249\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M180 224L180 266\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M185 234L185 256\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M190 244L190 246\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M195 227L195 263\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M200 237L200 253\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M205 220L205 270\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M210 230L210 260\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M215 240L215 250\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 223L220 267\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M225 233L225 257\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M230 243L230 247\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M235 226L235 264\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M240 236L240 254\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M245 219L245 271\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M250 229L250 261\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M255 239L255 251\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M260 222L260 268\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M265 232L265 258\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M270 242L270 248\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M275 225L275 265\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M280 235L280 255\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M285 245L285 245\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M290 228L290 262\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M295 238L295 252\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 221L300 269\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M305 231L305 259\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M310 241L310 249\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M315 224L315 266\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M320 234L320 256\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M325 244L325 246\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M330 227L330 263\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M335 237L335 253\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M340 220L340 270\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M345 230L345 260\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M350 240L350 250\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M355 223L355 267\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M360 233L360 257\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M365 243L365 247\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M370 226L370 264\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M375 236L375 254\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 219L380 271\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M385 229L385 261\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M390 239L390 251\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M395 222L395 268\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M400 232L400 258\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M405 242L405 248\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M410 225L410 265\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M415 235L415 255\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M420 245L420 245\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M425 228L425 262\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M430 238L430 252\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M435 221L435 269\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M440 231L440 259\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M445 241L445 249\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M450 224L450 266\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M455 234L455 256\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M460 244L460 246\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M465 227L465 263\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M470 237L470 253\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M475 220L475 270\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M480 230L480 260\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M485 240L485 250\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M490 223L490 267\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M495 233L495 257\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M500 243L500 247\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M505 226L505 264\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M510 236L510 254\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M515 219L515 271\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M520 229L520 261\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M525 239L525 251\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M530 222L530 268\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M535 232L535 258\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 242L540 248\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M545 225L545 265\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M550 235L550 255\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M555 245L555 245\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M560 228L560 262\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M565 238L565 252\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M570 221L570 269\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M575 231L575 259\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M580 241L580 249\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M585 224L585 266\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M590 234L590 256\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M595 244L595 246\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M600 227L600 263\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M605 237L605 253\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M610 220L610 270\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M615 230L615 260\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M620 240L620 250\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M625 223L625 267\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M630 233L630 257\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M635 243L635 247\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 226L640 264\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M645 236L645 254\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M650 219L650 271\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M655 229L655 261\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M660 239L660 251\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M665 222L665 268\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"35\" y=\"346\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">COMP</text><rect x=\"144\" y=\"314\" width=\"531\" height=\"54\" rx=\"4\" fill=\"#47342f\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M150 341L150 341\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M155 320L155 362\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M160 326L160 356\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M165 332L165 350\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M170 338L170 344\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M175 317L175 365\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M180 323L180 359\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M185 329L185 353\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M190 335L190 347\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M195 341L195 341\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M200 320L200 362\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M205 326L205 356\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M210 332L210 350\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M215 338L215 344\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 317L220 365\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M225 323L225 359\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M230 329L230 353\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M235 335L235 347\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M240 341L240 341\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M245 320L245 362\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M250 326L250 356\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M255 332L255 350\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M260 338L260 344\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M265 317L265 365\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M270 323L270 359\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M275 329L275 353\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M280 335L280 347\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M285 341L285 341\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M290 320L290 362\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M295 326L295 356\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 332L300 350\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M305 338L305 344\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M310 317L310 365\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M315 323L315 359\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M320 329L320 353\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M325 335L325 347\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M330 341L330 341\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M335 320L335 362\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M340 326L340 356\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M345 332L345 350\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M350 338L350 344\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M355 317L355 365\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M360 323L360 359\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M365 329L365 353\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M370 335L370 347\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M375 341L375 341\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 320L380 362\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M385 326L385 356\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M390 332L390 350\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M395 338L395 344\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M400 317L400 365\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M405 323L405 359\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M410 329L410 353\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M415 335L415 347\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M420 341L420 341\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M425 320L425 362\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M430 326L430 356\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M435 332L435 350\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M440 338L440 344\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M445 317L445 365\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M450 323L450 359\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M455 329L455 353\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M460 335L460 347\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M465 341L465 341\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M470 320L470 362\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M475 326L475 356\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M480 332L480 350\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M485 338L485 344\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M490 317L490 365\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M495 323L495 359\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M500 329L500 353\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M505 335L505 347\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M510 341L510 341\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M515 320L515 362\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M520 326L520 356\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M525 332L525 350\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M530 338L530 344\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M535 317L535 365\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 323L540 359\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M545 329L545 353\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M550 335L550 347\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M555 341L555 341\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M560 320L560 362\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M565 326L565 356\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M570 332L570 350\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M575 338L575 344\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M580 317L580 365\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M585 323L585 359\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M590 329L590 353\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M595 335L595 347\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M600 341L600 341\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M605 320L605 362\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M610 326L610 356\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M615 332L615 350\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M620 338L620 344\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M625 317L625 365\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M630 323L630 359\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M635 329L635 353\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 335L640 347\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M645 341L645 341\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M650 320L650 362\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M655 326L655 356\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M660 332L660 350\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M665 338L665 344\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M412 87L412 378\" fill=\"none\" stroke=\"#fff5d7\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 6\"/><text x=\"410\" y=\"72\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">EDIT POINT</text></g>",
  "frames": [
    {
      "title": "Mark the phrase",
      "note": "Set the start, end, and a safe edit point. Reusing the same timing helps the takes line up.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#2f2325\" stroke=\"none\" stroke-width=\"1\"/><text x=\"35\" y=\"154\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">TAKE A</text><rect x=\"144\" y=\"122\" width=\"531\" height=\"54\" rx=\"4\" fill=\"#47342f\" stroke=\"none\" stroke-width=\"1\"/><text x=\"35\" y=\"250\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">TAKE B</text><rect x=\"144\" y=\"218\" width=\"531\" height=\"54\" rx=\"4\" fill=\"#47342f\" stroke=\"none\" stroke-width=\"1\"/><text x=\"35\" y=\"346\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">COMP</text><rect x=\"144\" y=\"314\" width=\"531\" height=\"54\" rx=\"4\" fill=\"#47342f\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M412 87L412 378\" fill=\"none\" stroke=\"#fff5d7\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 6\"/><text x=\"410\" y=\"72\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">EDIT POINT</text></g>"
    },
    {
      "title": "Hear take A",
      "note": "Take A rises farther in its opening and finishes closer to the target ending.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#2f2325\" stroke=\"none\" stroke-width=\"1\"/><text x=\"35\" y=\"154\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">TAKE A</text><rect x=\"144\" y=\"122\" width=\"531\" height=\"54\" rx=\"4\" fill=\"#47342f\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M150 149L150 149\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M155 136L155 162\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M160 123L160 175\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M165 137L165 161\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M170 124L170 174\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M175 138L175 160\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M180 125L180 173\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M185 139L185 159\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M190 126L190 172\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M195 140L195 158\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M200 127L200 171\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M205 141L205 157\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M210 128L210 170\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M215 142L215 156\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 129L220 169\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M225 143L225 155\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M230 130L230 168\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M235 144L235 154\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M240 131L240 167\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M245 145L245 153\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M250 132L250 166\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M255 146L255 152\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M260 133L260 165\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M265 147L265 151\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M270 134L270 164\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M275 148L275 150\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M280 135L280 163\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M285 149L285 149\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M290 136L290 162\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M295 123L295 175\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 137L300 161\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M305 124L305 174\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M310 138L310 160\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M315 125L315 173\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M320 139L320 159\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M325 126L325 172\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M330 140L330 158\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M335 127L335 171\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M340 141L340 157\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M345 128L345 170\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M350 142L350 156\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M355 129L355 169\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M360 143L360 155\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M365 130L365 168\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M370 144L370 154\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M375 131L375 167\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 145L380 153\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M385 132L385 166\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M390 146L390 152\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M395 133L395 165\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M400 147L400 151\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M405 134L405 164\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M410 148L410 150\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M415 135L415 163\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M420 149L420 149\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M425 136L425 162\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M430 123L430 175\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M435 137L435 161\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M440 124L440 174\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M445 138L445 160\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M450 125L450 173\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M455 139L455 159\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M460 126L460 172\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M465 140L465 158\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M470 127L470 171\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M475 141L475 157\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M480 128L480 170\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M485 142L485 156\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M490 129L490 169\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M495 143L495 155\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M500 130L500 168\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M505 144L505 154\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M510 131L510 167\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M515 145L515 153\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M520 132L520 166\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M525 146L525 152\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M530 133L530 165\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M535 147L535 151\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 134L540 164\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M545 148L545 150\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M550 135L550 163\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M555 149L555 149\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M560 136L560 162\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M565 123L565 175\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M570 137L570 161\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M575 124L575 174\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M580 138L580 160\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M585 125L585 173\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M590 139L590 159\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M595 126L595 172\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M600 140L600 158\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M605 127L605 171\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M610 141L610 157\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M615 128L615 170\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M620 142L620 156\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M625 129L625 169\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M630 143L630 155\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M635 130L635 168\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 144L640 154\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M645 131L645 167\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M650 145L650 153\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M655 132L655 166\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M660 146L660 152\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M665 133L665 165\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"35\" y=\"250\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">TAKE B</text><rect x=\"144\" y=\"218\" width=\"531\" height=\"54\" rx=\"4\" fill=\"#47342f\" stroke=\"none\" stroke-width=\"1\"/><text x=\"35\" y=\"346\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">COMP</text><rect x=\"144\" y=\"314\" width=\"531\" height=\"54\" rx=\"4\" fill=\"#47342f\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M412 87L412 378\" fill=\"none\" stroke=\"#fff5d7\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 6\"/><text x=\"410\" y=\"72\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">EDIT POINT</text></g>"
    },
    {
      "title": "Hear take B",
      "note": "Take B has a steadier opening and a lower landing.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#2f2325\" stroke=\"none\" stroke-width=\"1\"/><text x=\"35\" y=\"154\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">TAKE A</text><rect x=\"144\" y=\"122\" width=\"531\" height=\"54\" rx=\"4\" fill=\"#47342f\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M150 149L150 149\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M155 136L155 162\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M160 123L160 175\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M165 137L165 161\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M170 124L170 174\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M175 138L175 160\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M180 125L180 173\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M185 139L185 159\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M190 126L190 172\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M195 140L195 158\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M200 127L200 171\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M205 141L205 157\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M210 128L210 170\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M215 142L215 156\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 129L220 169\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M225 143L225 155\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M230 130L230 168\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M235 144L235 154\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M240 131L240 167\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M245 145L245 153\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M250 132L250 166\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M255 146L255 152\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M260 133L260 165\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M265 147L265 151\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M270 134L270 164\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M275 148L275 150\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M280 135L280 163\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M285 149L285 149\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M290 136L290 162\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M295 123L295 175\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 137L300 161\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M305 124L305 174\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M310 138L310 160\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M315 125L315 173\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M320 139L320 159\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M325 126L325 172\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M330 140L330 158\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M335 127L335 171\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M340 141L340 157\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M345 128L345 170\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M350 142L350 156\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M355 129L355 169\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M360 143L360 155\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M365 130L365 168\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M370 144L370 154\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M375 131L375 167\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 145L380 153\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M385 132L385 166\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M390 146L390 152\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M395 133L395 165\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M400 147L400 151\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M405 134L405 164\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M410 148L410 150\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M415 135L415 163\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M420 149L420 149\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M425 136L425 162\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M430 123L430 175\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M435 137L435 161\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M440 124L440 174\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M445 138L445 160\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M450 125L450 173\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M455 139L455 159\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M460 126L460 172\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M465 140L465 158\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M470 127L470 171\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M475 141L475 157\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M480 128L480 170\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M485 142L485 156\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M490 129L490 169\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M495 143L495 155\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M500 130L500 168\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M505 144L505 154\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M510 131L510 167\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M515 145L515 153\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M520 132L520 166\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M525 146L525 152\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M530 133L530 165\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M535 147L535 151\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 134L540 164\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M545 148L545 150\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M550 135L550 163\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M555 149L555 149\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M560 136L560 162\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M565 123L565 175\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M570 137L570 161\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M575 124L575 174\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M580 138L580 160\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M585 125L585 173\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M590 139L590 159\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M595 126L595 172\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M600 140L600 158\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M605 127L605 171\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M610 141L610 157\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M615 128L615 170\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M620 142L620 156\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M625 129L625 169\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M630 143L630 155\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M635 130L635 168\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 144L640 154\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M645 131L645 167\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M650 145L650 153\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M655 132L655 166\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M660 146L660 152\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M665 133L665 165\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"35\" y=\"250\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">TAKE B</text><rect x=\"144\" y=\"218\" width=\"531\" height=\"54\" rx=\"4\" fill=\"#47342f\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M150 245L150 245\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M155 228L155 262\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M160 238L160 252\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M165 221L165 269\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M170 231L170 259\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M175 241L175 249\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M180 224L180 266\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M185 234L185 256\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M190 244L190 246\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M195 227L195 263\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M200 237L200 253\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M205 220L205 270\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M210 230L210 260\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M215 240L215 250\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 223L220 267\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M225 233L225 257\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M230 243L230 247\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M235 226L235 264\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M240 236L240 254\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M245 219L245 271\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M250 229L250 261\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M255 239L255 251\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M260 222L260 268\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M265 232L265 258\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M270 242L270 248\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M275 225L275 265\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M280 235L280 255\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M285 245L285 245\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M290 228L290 262\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M295 238L295 252\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 221L300 269\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M305 231L305 259\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M310 241L310 249\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M315 224L315 266\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M320 234L320 256\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M325 244L325 246\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M330 227L330 263\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M335 237L335 253\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M340 220L340 270\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M345 230L345 260\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M350 240L350 250\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M355 223L355 267\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M360 233L360 257\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M365 243L365 247\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M370 226L370 264\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M375 236L375 254\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 219L380 271\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M385 229L385 261\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M390 239L390 251\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M395 222L395 268\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M400 232L400 258\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M405 242L405 248\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M410 225L410 265\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M415 235L415 255\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M420 245L420 245\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M425 228L425 262\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M430 238L430 252\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M435 221L435 269\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M440 231L440 259\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M445 241L445 249\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M450 224L450 266\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M455 234L455 256\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M460 244L460 246\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M465 227L465 263\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M470 237L470 253\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M475 220L475 270\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M480 230L480 260\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M485 240L485 250\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M490 223L490 267\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M495 233L495 257\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M500 243L500 247\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M505 226L505 264\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M510 236L510 254\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M515 219L515 271\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M520 229L520 261\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M525 239L525 251\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M530 222L530 268\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M535 232L535 258\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 242L540 248\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M545 225L545 265\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M550 235L550 255\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M555 245L555 245\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M560 228L560 262\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M565 238L565 252\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M570 221L570 269\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M575 231L575 259\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M580 241L580 249\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M585 224L585 266\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M590 234L590 256\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M595 244L595 246\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M600 227L600 263\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M605 237L605 253\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M610 220L610 270\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M615 230L615 260\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M620 240L620 250\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M625 223L625 267\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M630 233L630 257\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M635 243L635 247\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 226L640 264\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M645 236L645 254\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M650 219L650 271\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M655 229L655 261\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M660 239L660 251\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M665 222L665 268\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"35\" y=\"346\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">COMP</text><rect x=\"144\" y=\"314\" width=\"531\" height=\"54\" rx=\"4\" fill=\"#47342f\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M412 87L412 378\" fill=\"none\" stroke=\"#fff5d7\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 6\"/><text x=\"410\" y=\"72\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">EDIT POINT</text></g>"
    },
    {
      "title": "Build the comp",
      "note": "Combine the first half of B with the second half of A. In a real vocal edit, listen for breath, room tone, and clicks at the transition.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#2f2325\" stroke=\"none\" stroke-width=\"1\"/><text x=\"35\" y=\"154\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">TAKE A</text><rect x=\"144\" y=\"122\" width=\"531\" height=\"54\" rx=\"4\" fill=\"#47342f\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M150 149L150 149\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M155 136L155 162\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M160 123L160 175\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M165 137L165 161\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M170 124L170 174\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M175 138L175 160\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M180 125L180 173\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M185 139L185 159\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M190 126L190 172\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M195 140L195 158\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M200 127L200 171\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M205 141L205 157\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M210 128L210 170\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M215 142L215 156\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 129L220 169\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M225 143L225 155\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M230 130L230 168\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M235 144L235 154\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M240 131L240 167\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M245 145L245 153\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M250 132L250 166\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M255 146L255 152\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M260 133L260 165\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M265 147L265 151\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M270 134L270 164\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M275 148L275 150\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M280 135L280 163\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M285 149L285 149\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M290 136L290 162\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M295 123L295 175\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 137L300 161\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M305 124L305 174\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M310 138L310 160\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M315 125L315 173\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M320 139L320 159\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M325 126L325 172\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M330 140L330 158\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M335 127L335 171\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M340 141L340 157\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M345 128L345 170\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M350 142L350 156\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M355 129L355 169\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M360 143L360 155\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M365 130L365 168\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M370 144L370 154\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M375 131L375 167\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 145L380 153\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M385 132L385 166\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M390 146L390 152\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M395 133L395 165\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M400 147L400 151\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M405 134L405 164\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M410 148L410 150\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M415 135L415 163\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M420 149L420 149\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M425 136L425 162\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M430 123L430 175\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M435 137L435 161\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M440 124L440 174\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M445 138L445 160\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M450 125L450 173\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M455 139L455 159\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M460 126L460 172\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M465 140L465 158\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M470 127L470 171\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M475 141L475 157\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M480 128L480 170\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M485 142L485 156\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M490 129L490 169\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M495 143L495 155\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M500 130L500 168\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M505 144L505 154\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M510 131L510 167\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M515 145L515 153\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M520 132L520 166\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M525 146L525 152\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M530 133L530 165\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M535 147L535 151\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 134L540 164\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M545 148L545 150\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M550 135L550 163\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M555 149L555 149\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M560 136L560 162\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M565 123L565 175\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M570 137L570 161\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M575 124L575 174\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M580 138L580 160\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M585 125L585 173\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M590 139L590 159\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M595 126L595 172\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M600 140L600 158\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M605 127L605 171\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M610 141L610 157\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M615 128L615 170\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M620 142L620 156\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M625 129L625 169\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M630 143L630 155\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M635 130L635 168\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 144L640 154\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M645 131L645 167\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M650 145L650 153\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M655 132L655 166\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M660 146L660 152\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M665 133L665 165\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"35\" y=\"250\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">TAKE B</text><rect x=\"144\" y=\"218\" width=\"531\" height=\"54\" rx=\"4\" fill=\"#47342f\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M150 245L150 245\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M155 228L155 262\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M160 238L160 252\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M165 221L165 269\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M170 231L170 259\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M175 241L175 249\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M180 224L180 266\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M185 234L185 256\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M190 244L190 246\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M195 227L195 263\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M200 237L200 253\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M205 220L205 270\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M210 230L210 260\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M215 240L215 250\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 223L220 267\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M225 233L225 257\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M230 243L230 247\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M235 226L235 264\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M240 236L240 254\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M245 219L245 271\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M250 229L250 261\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M255 239L255 251\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M260 222L260 268\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M265 232L265 258\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M270 242L270 248\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M275 225L275 265\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M280 235L280 255\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M285 245L285 245\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M290 228L290 262\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M295 238L295 252\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 221L300 269\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M305 231L305 259\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M310 241L310 249\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M315 224L315 266\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M320 234L320 256\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M325 244L325 246\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M330 227L330 263\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M335 237L335 253\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M340 220L340 270\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M345 230L345 260\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M350 240L350 250\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M355 223L355 267\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M360 233L360 257\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M365 243L365 247\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M370 226L370 264\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M375 236L375 254\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 219L380 271\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M385 229L385 261\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M390 239L390 251\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M395 222L395 268\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M400 232L400 258\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M405 242L405 248\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M410 225L410 265\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M415 235L415 255\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M420 245L420 245\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M425 228L425 262\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M430 238L430 252\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M435 221L435 269\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M440 231L440 259\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M445 241L445 249\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M450 224L450 266\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M455 234L455 256\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M460 244L460 246\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M465 227L465 263\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M470 237L470 253\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M475 220L475 270\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M480 230L480 260\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M485 240L485 250\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M490 223L490 267\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M495 233L495 257\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M500 243L500 247\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M505 226L505 264\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M510 236L510 254\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M515 219L515 271\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M520 229L520 261\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M525 239L525 251\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M530 222L530 268\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M535 232L535 258\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 242L540 248\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M545 225L545 265\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M550 235L550 255\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M555 245L555 245\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M560 228L560 262\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M565 238L565 252\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M570 221L570 269\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M575 231L575 259\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M580 241L580 249\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M585 224L585 266\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M590 234L590 256\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M595 244L595 246\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M600 227L600 263\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M605 237L605 253\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M610 220L610 270\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M615 230L615 260\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M620 240L620 250\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M625 223L625 267\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M630 233L630 257\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M635 243L635 247\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 226L640 264\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M645 236L645 254\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M650 219L650 271\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M655 229L655 261\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M660 239L660 251\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M665 222L665 268\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"35\" y=\"346\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">COMP</text><rect x=\"144\" y=\"314\" width=\"531\" height=\"54\" rx=\"4\" fill=\"#47342f\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M150 341L150 341\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M155 320L155 362\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M160 326L160 356\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M165 332L165 350\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M170 338L170 344\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M175 317L175 365\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M180 323L180 359\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M185 329L185 353\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M190 335L190 347\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M195 341L195 341\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M200 320L200 362\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M205 326L205 356\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M210 332L210 350\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M215 338L215 344\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 317L220 365\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M225 323L225 359\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M230 329L230 353\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M235 335L235 347\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M240 341L240 341\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M245 320L245 362\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M250 326L250 356\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M255 332L255 350\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M260 338L260 344\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M265 317L265 365\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M270 323L270 359\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M275 329L275 353\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M280 335L280 347\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M285 341L285 341\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M290 320L290 362\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M295 326L295 356\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 332L300 350\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M305 338L305 344\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M310 317L310 365\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M315 323L315 359\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M320 329L320 353\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M325 335L325 347\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M330 341L330 341\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M335 320L335 362\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M340 326L340 356\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M345 332L345 350\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M350 338L350 344\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M355 317L355 365\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M360 323L360 359\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M365 329L365 353\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M370 335L370 347\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M375 341L375 341\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 320L380 362\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M385 326L385 356\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M390 332L390 350\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M395 338L395 344\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M400 317L400 365\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M405 323L405 359\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M410 329L410 353\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M415 335L415 347\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M420 341L420 341\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M425 320L425 362\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M430 326L430 356\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M435 332L435 350\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M440 338L440 344\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M445 317L445 365\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M450 323L450 359\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M455 329L455 353\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M460 335L460 347\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M465 341L465 341\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M470 320L470 362\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M475 326L475 356\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M480 332L480 350\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M485 338L485 344\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M490 317L490 365\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M495 323L495 359\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M500 329L500 353\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M505 335L505 347\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M510 341L510 341\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M515 320L515 362\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M520 326L520 356\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M525 332L525 350\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M530 338L530 344\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M535 317L535 365\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 323L540 359\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M545 329L545 353\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M550 335L550 347\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M555 341L555 341\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M560 320L560 362\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M565 326L565 356\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M570 332L570 350\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M575 338L575 344\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M580 317L580 365\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M585 323L585 359\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M590 329L590 353\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M595 335L595 347\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M600 341L600 341\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M605 320L605 362\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M610 326L610 356\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M615 332L615 350\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M620 338L620 344\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M625 317L625 365\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M630 323L630 359\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M635 329L635 353\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 335L640 347\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M645 341L645 341\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M650 320L650 362\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M655 326L655 356\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M660 332L660 350\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M665 338L665 344\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M412 87L412 378\" fill=\"none\" stroke=\"#fff5d7\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 6\"/><text x=\"410\" y=\"72\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">EDIT POINT</text></g>"
    }
  ],
  "demoTitle": "Audition the edit",
  "demoIntro": "Select one of the voice-like synthesized takes and press Play.",
  "control": "Session playback",
  "options": [
    {
      "title": "Take A",
      "note": "Higher opening; the end comes from this take in the comp.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#2f2325\" stroke=\"none\" stroke-width=\"1\"/><text x=\"35\" y=\"154\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">TAKE A</text><rect x=\"144\" y=\"122\" width=\"531\" height=\"54\" rx=\"4\" fill=\"#47342f\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M150 149L150 149\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M155 136L155 162\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M160 123L160 175\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M165 137L165 161\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M170 124L170 174\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M175 138L175 160\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M180 125L180 173\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M185 139L185 159\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M190 126L190 172\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M195 140L195 158\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M200 127L200 171\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M205 141L205 157\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M210 128L210 170\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M215 142L215 156\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 129L220 169\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M225 143L225 155\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M230 130L230 168\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M235 144L235 154\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M240 131L240 167\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M245 145L245 153\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M250 132L250 166\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M255 146L255 152\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M260 133L260 165\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M265 147L265 151\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M270 134L270 164\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M275 148L275 150\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M280 135L280 163\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M285 149L285 149\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M290 136L290 162\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M295 123L295 175\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 137L300 161\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M305 124L305 174\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M310 138L310 160\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M315 125L315 173\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M320 139L320 159\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M325 126L325 172\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M330 140L330 158\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M335 127L335 171\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M340 141L340 157\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M345 128L345 170\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M350 142L350 156\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M355 129L355 169\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M360 143L360 155\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M365 130L365 168\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M370 144L370 154\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M375 131L375 167\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 145L380 153\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M385 132L385 166\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M390 146L390 152\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M395 133L395 165\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M400 147L400 151\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M405 134L405 164\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M410 148L410 150\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M415 135L415 163\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M420 149L420 149\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M425 136L425 162\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M430 123L430 175\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M435 137L435 161\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M440 124L440 174\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M445 138L445 160\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M450 125L450 173\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M455 139L455 159\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M460 126L460 172\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M465 140L465 158\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M470 127L470 171\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M475 141L475 157\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M480 128L480 170\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M485 142L485 156\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M490 129L490 169\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M495 143L495 155\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M500 130L500 168\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M505 144L505 154\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M510 131L510 167\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M515 145L515 153\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M520 132L520 166\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M525 146L525 152\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M530 133L530 165\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M535 147L535 151\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 134L540 164\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M545 148L545 150\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M550 135L550 163\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M555 149L555 149\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M560 136L560 162\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M565 123L565 175\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M570 137L570 161\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M575 124L575 174\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M580 138L580 160\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M585 125L585 173\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M590 139L590 159\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M595 126L595 172\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M600 140L600 158\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M605 127L605 171\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M610 141L610 157\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M615 128L615 170\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M620 142L620 156\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M625 129L625 169\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M630 143L630 155\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M635 130L635 168\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 144L640 154\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M645 131L645 167\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M650 145L650 153\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M655 132L655 166\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M660 146L660 152\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M665 133L665 165\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"35\" y=\"250\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">TAKE B</text><rect x=\"144\" y=\"218\" width=\"531\" height=\"54\" rx=\"4\" fill=\"#47342f\" stroke=\"none\" stroke-width=\"1\"/><text x=\"35\" y=\"346\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">COMP</text><rect x=\"144\" y=\"314\" width=\"531\" height=\"54\" rx=\"4\" fill=\"#47342f\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M412 87L412 378\" fill=\"none\" stroke=\"#fff5d7\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 6\"/><text x=\"410\" y=\"72\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">EDIT POINT</text></g>"
    },
    {
      "title": "Take B",
      "note": "Steadier opening with a lower finish.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#2f2325\" stroke=\"none\" stroke-width=\"1\"/><text x=\"35\" y=\"154\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">TAKE A</text><rect x=\"144\" y=\"122\" width=\"531\" height=\"54\" rx=\"4\" fill=\"#47342f\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M150 149L150 149\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M155 136L155 162\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M160 123L160 175\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M165 137L165 161\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M170 124L170 174\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M175 138L175 160\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M180 125L180 173\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M185 139L185 159\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M190 126L190 172\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M195 140L195 158\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M200 127L200 171\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M205 141L205 157\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M210 128L210 170\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M215 142L215 156\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 129L220 169\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M225 143L225 155\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M230 130L230 168\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M235 144L235 154\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M240 131L240 167\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M245 145L245 153\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M250 132L250 166\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M255 146L255 152\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M260 133L260 165\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M265 147L265 151\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M270 134L270 164\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M275 148L275 150\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M280 135L280 163\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M285 149L285 149\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M290 136L290 162\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M295 123L295 175\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 137L300 161\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M305 124L305 174\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M310 138L310 160\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M315 125L315 173\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M320 139L320 159\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M325 126L325 172\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M330 140L330 158\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M335 127L335 171\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M340 141L340 157\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M345 128L345 170\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M350 142L350 156\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M355 129L355 169\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M360 143L360 155\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M365 130L365 168\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M370 144L370 154\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M375 131L375 167\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 145L380 153\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M385 132L385 166\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M390 146L390 152\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M395 133L395 165\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M400 147L400 151\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M405 134L405 164\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M410 148L410 150\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M415 135L415 163\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M420 149L420 149\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M425 136L425 162\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M430 123L430 175\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M435 137L435 161\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M440 124L440 174\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M445 138L445 160\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M450 125L450 173\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M455 139L455 159\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M460 126L460 172\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M465 140L465 158\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M470 127L470 171\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M475 141L475 157\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M480 128L480 170\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M485 142L485 156\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M490 129L490 169\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M495 143L495 155\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M500 130L500 168\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M505 144L505 154\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M510 131L510 167\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M515 145L515 153\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M520 132L520 166\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M525 146L525 152\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M530 133L530 165\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M535 147L535 151\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 134L540 164\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M545 148L545 150\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M550 135L550 163\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M555 149L555 149\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M560 136L560 162\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M565 123L565 175\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M570 137L570 161\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M575 124L575 174\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M580 138L580 160\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M585 125L585 173\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M590 139L590 159\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M595 126L595 172\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M600 140L600 158\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M605 127L605 171\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M610 141L610 157\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M615 128L615 170\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M620 142L620 156\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M625 129L625 169\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M630 143L630 155\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M635 130L635 168\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 144L640 154\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M645 131L645 167\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M650 145L650 153\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M655 132L655 166\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M660 146L660 152\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M665 133L665 165\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"35\" y=\"250\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">TAKE B</text><rect x=\"144\" y=\"218\" width=\"531\" height=\"54\" rx=\"4\" fill=\"#47342f\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M150 245L150 245\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M155 228L155 262\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M160 238L160 252\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M165 221L165 269\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M170 231L170 259\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M175 241L175 249\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M180 224L180 266\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M185 234L185 256\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M190 244L190 246\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M195 227L195 263\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M200 237L200 253\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M205 220L205 270\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M210 230L210 260\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M215 240L215 250\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 223L220 267\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M225 233L225 257\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M230 243L230 247\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M235 226L235 264\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M240 236L240 254\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M245 219L245 271\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M250 229L250 261\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M255 239L255 251\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M260 222L260 268\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M265 232L265 258\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M270 242L270 248\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M275 225L275 265\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M280 235L280 255\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M285 245L285 245\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M290 228L290 262\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M295 238L295 252\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 221L300 269\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M305 231L305 259\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M310 241L310 249\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M315 224L315 266\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M320 234L320 256\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M325 244L325 246\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M330 227L330 263\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M335 237L335 253\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M340 220L340 270\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M345 230L345 260\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M350 240L350 250\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M355 223L355 267\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M360 233L360 257\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M365 243L365 247\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M370 226L370 264\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M375 236L375 254\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 219L380 271\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M385 229L385 261\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M390 239L390 251\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M395 222L395 268\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M400 232L400 258\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M405 242L405 248\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M410 225L410 265\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M415 235L415 255\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M420 245L420 245\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M425 228L425 262\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M430 238L430 252\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M435 221L435 269\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M440 231L440 259\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M445 241L445 249\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M450 224L450 266\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M455 234L455 256\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M460 244L460 246\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M465 227L465 263\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M470 237L470 253\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M475 220L475 270\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M480 230L480 260\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M485 240L485 250\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M490 223L490 267\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M495 233L495 257\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M500 243L500 247\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M505 226L505 264\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M510 236L510 254\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M515 219L515 271\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M520 229L520 261\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M525 239L525 251\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M530 222L530 268\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M535 232L535 258\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 242L540 248\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M545 225L545 265\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M550 235L550 255\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M555 245L555 245\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M560 228L560 262\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M565 238L565 252\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M570 221L570 269\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M575 231L575 259\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M580 241L580 249\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M585 224L585 266\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M590 234L590 256\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M595 244L595 246\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M600 227L600 263\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M605 237L605 253\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M610 220L610 270\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M615 230L615 260\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M620 240L620 250\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M625 223L625 267\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M630 233L630 257\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M635 243L635 247\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 226L640 264\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M645 236L645 254\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M650 219L650 271\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M655 229L655 261\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M660 239L660 251\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M665 222L665 268\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"35\" y=\"346\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">COMP</text><rect x=\"144\" y=\"314\" width=\"531\" height=\"54\" rx=\"4\" fill=\"#47342f\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M412 87L412 378\" fill=\"none\" stroke=\"#fff5d7\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 6\"/><text x=\"410\" y=\"72\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">EDIT POINT</text></g>"
    },
    {
      "title": "Final comp",
      "note": "First three notes from B, last three from A.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#2f2325\" stroke=\"none\" stroke-width=\"1\"/><text x=\"35\" y=\"154\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">TAKE A</text><rect x=\"144\" y=\"122\" width=\"531\" height=\"54\" rx=\"4\" fill=\"#47342f\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M150 149L150 149\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M155 136L155 162\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M160 123L160 175\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M165 137L165 161\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M170 124L170 174\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M175 138L175 160\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M180 125L180 173\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M185 139L185 159\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M190 126L190 172\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M195 140L195 158\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M200 127L200 171\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M205 141L205 157\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M210 128L210 170\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M215 142L215 156\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 129L220 169\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M225 143L225 155\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M230 130L230 168\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M235 144L235 154\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M240 131L240 167\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M245 145L245 153\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M250 132L250 166\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M255 146L255 152\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M260 133L260 165\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M265 147L265 151\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M270 134L270 164\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M275 148L275 150\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M280 135L280 163\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M285 149L285 149\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M290 136L290 162\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M295 123L295 175\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 137L300 161\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M305 124L305 174\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M310 138L310 160\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M315 125L315 173\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M320 139L320 159\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M325 126L325 172\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M330 140L330 158\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M335 127L335 171\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M340 141L340 157\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M345 128L345 170\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M350 142L350 156\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M355 129L355 169\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M360 143L360 155\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M365 130L365 168\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M370 144L370 154\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M375 131L375 167\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 145L380 153\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M385 132L385 166\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M390 146L390 152\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M395 133L395 165\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M400 147L400 151\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M405 134L405 164\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M410 148L410 150\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M415 135L415 163\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M420 149L420 149\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M425 136L425 162\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M430 123L430 175\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M435 137L435 161\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M440 124L440 174\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M445 138L445 160\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M450 125L450 173\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M455 139L455 159\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M460 126L460 172\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M465 140L465 158\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M470 127L470 171\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M475 141L475 157\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M480 128L480 170\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M485 142L485 156\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M490 129L490 169\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M495 143L495 155\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M500 130L500 168\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M505 144L505 154\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M510 131L510 167\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M515 145L515 153\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M520 132L520 166\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M525 146L525 152\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M530 133L530 165\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M535 147L535 151\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 134L540 164\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M545 148L545 150\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M550 135L550 163\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M555 149L555 149\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M560 136L560 162\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M565 123L565 175\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M570 137L570 161\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M575 124L575 174\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M580 138L580 160\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M585 125L585 173\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M590 139L590 159\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M595 126L595 172\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M600 140L600 158\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M605 127L605 171\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M610 141L610 157\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M615 128L615 170\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M620 142L620 156\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M625 129L625 169\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M630 143L630 155\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M635 130L635 168\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 144L640 154\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M645 131L645 167\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M650 145L650 153\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M655 132L655 166\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M660 146L660 152\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M665 133L665 165\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"35\" y=\"250\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">TAKE B</text><rect x=\"144\" y=\"218\" width=\"531\" height=\"54\" rx=\"4\" fill=\"#47342f\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M150 245L150 245\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M155 228L155 262\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M160 238L160 252\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M165 221L165 269\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M170 231L170 259\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M175 241L175 249\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M180 224L180 266\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M185 234L185 256\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M190 244L190 246\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M195 227L195 263\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M200 237L200 253\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M205 220L205 270\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M210 230L210 260\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M215 240L215 250\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 223L220 267\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M225 233L225 257\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M230 243L230 247\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M235 226L235 264\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M240 236L240 254\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M245 219L245 271\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M250 229L250 261\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M255 239L255 251\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M260 222L260 268\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M265 232L265 258\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M270 242L270 248\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M275 225L275 265\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M280 235L280 255\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M285 245L285 245\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M290 228L290 262\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M295 238L295 252\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 221L300 269\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M305 231L305 259\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M310 241L310 249\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M315 224L315 266\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M320 234L320 256\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M325 244L325 246\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M330 227L330 263\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M335 237L335 253\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M340 220L340 270\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M345 230L345 260\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M350 240L350 250\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M355 223L355 267\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M360 233L360 257\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M365 243L365 247\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M370 226L370 264\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M375 236L375 254\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 219L380 271\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M385 229L385 261\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M390 239L390 251\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M395 222L395 268\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M400 232L400 258\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M405 242L405 248\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M410 225L410 265\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M415 235L415 255\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M420 245L420 245\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M425 228L425 262\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M430 238L430 252\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M435 221L435 269\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M440 231L440 259\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M445 241L445 249\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M450 224L450 266\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M455 234L455 256\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M460 244L460 246\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M465 227L465 263\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M470 237L470 253\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M475 220L475 270\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M480 230L480 260\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M485 240L485 250\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M490 223L490 267\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M495 233L495 257\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M500 243L500 247\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M505 226L505 264\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M510 236L510 254\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M515 219L515 271\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M520 229L520 261\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M525 239L525 251\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M530 222L530 268\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M535 232L535 258\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 242L540 248\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M545 225L545 265\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M550 235L550 255\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M555 245L555 245\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M560 228L560 262\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M565 238L565 252\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M570 221L570 269\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M575 231L575 259\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M580 241L580 249\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M585 224L585 266\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M590 234L590 256\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M595 244L595 246\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M600 227L600 263\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M605 237L605 253\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M610 220L610 270\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M615 230L615 260\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M620 240L620 250\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M625 223L625 267\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M630 233L630 257\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M635 243L635 247\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 226L640 264\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M645 236L645 254\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M650 219L650 271\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M655 229L655 261\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M660 239L660 251\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M665 222L665 268\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"35\" y=\"346\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">COMP</text><rect x=\"144\" y=\"314\" width=\"531\" height=\"54\" rx=\"4\" fill=\"#47342f\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M150 341L150 341\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M155 320L155 362\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M160 326L160 356\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M165 332L165 350\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M170 338L170 344\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M175 317L175 365\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M180 323L180 359\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M185 329L185 353\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M190 335L190 347\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M195 341L195 341\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M200 320L200 362\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M205 326L205 356\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M210 332L210 350\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M215 338L215 344\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M220 317L220 365\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M225 323L225 359\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M230 329L230 353\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M235 335L235 347\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M240 341L240 341\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M245 320L245 362\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M250 326L250 356\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M255 332L255 350\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M260 338L260 344\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M265 317L265 365\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M270 323L270 359\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M275 329L275 353\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M280 335L280 347\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M285 341L285 341\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M290 320L290 362\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M295 326L295 356\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 332L300 350\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M305 338L305 344\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M310 317L310 365\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M315 323L315 359\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M320 329L320 353\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M325 335L325 347\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M330 341L330 341\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M335 320L335 362\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M340 326L340 356\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M345 332L345 350\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M350 338L350 344\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M355 317L355 365\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M360 323L360 359\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M365 329L365 353\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M370 335L370 347\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M375 341L375 341\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M380 320L380 362\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M385 326L385 356\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M390 332L390 350\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M395 338L395 344\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M400 317L400 365\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M405 323L405 359\" fill=\"none\" stroke=\"#8bdfcf\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M410 329L410 353\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M415 335L415 347\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M420 341L420 341\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M425 320L425 362\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M430 326L430 356\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M435 332L435 350\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M440 338L440 344\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M445 317L445 365\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M450 323L450 359\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M455 329L455 353\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M460 335L460 347\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M465 341L465 341\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M470 320L470 362\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M475 326L475 356\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M480 332L480 350\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M485 338L485 344\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M490 317L490 365\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M495 323L495 359\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M500 329L500 353\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M505 335L505 347\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M510 341L510 341\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M515 320L515 362\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M520 326L520 356\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M525 332L525 350\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M530 338L530 344\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M535 317L535 365\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M540 323L540 359\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M545 329L545 353\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M550 335L550 347\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M555 341L555 341\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M560 320L560 362\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M565 326L565 356\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M570 332L570 350\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M575 338L575 344\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M580 317L580 365\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M585 323L585 359\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M590 329L590 353\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M595 335L595 347\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M600 341L600 341\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M605 320L605 362\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M610 326L610 356\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M615 332L615 350\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M620 338L620 344\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M625 317L625 365\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M630 323L630 359\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M635 329L635 353\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 335L640 347\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M645 341L645 341\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M650 320L650 362\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M655 326L655 356\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M660 332L660 350\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M665 338L665 344\" fill=\"none\" stroke=\"#ff927f\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M412 87L412 378\" fill=\"none\" stroke=\"#fff5d7\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 6\"/><text x=\"410\" y=\"72\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">EDIT POINT</text></g>"
    }
  ],
  "sources": [],
  "method": "A synthesized teaching example, with no microphone input and no recording attributed to a vocalist.",
  "audio": {
    "kind": "comp",
    "voices": []
  },
  "table": null,
  "lab": null,
  "category": "Music & Sound",
  "volume": "04",
  "issue": "03"
};
```

## File: `tests/behavior.json`
SHA-256: `74b7bb7d02bb9721a044713cce30c2ddb73684b04ad2a67613df3d00a580b3b2`

```json
{
  "frames": [
    "Mark the phrase",
    "Hear take A",
    "Hear take B",
    "Build the comp"
  ],
  "options": [
    "Take A",
    "Take B",
    "Final comp"
  ]
}
```

## File: `index.html`
SHA-256: `884a86260701a7378cfd62dcc89cb89562f52758ce9d9ca8c62fb59a25d06b02`

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#f5e4d7" />
  <meta name="description" content="Two performances give an editor choices that a single perfect take never could." />
  <title>Take Three — Scroll / Studies</title>
</head>
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>
</html>
```

## File: `package.json`
SHA-256: `833252433d6bf117ced2203b950be5ae12b580047e7203bbd31e057092d4822f`

```json
{
  "name": "scroll-studies-take-three",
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
SHA-256: `a9ecc1568cfb251aae3676c77ff54da806002266eb6487d2fa3a4451f42004ee`

```json
{
  "name": "scroll-studies-take-three",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "scroll-studies-take-three",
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
SHA-256: `9d2c180b98f5f8c02c34625e238be43a51e65fcfdef4e58ee0b8ae54fa3e60a5`

```base64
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
q2jTcucvdD69qab25RULXjYkT7Cmm/VBj2uPy5eydOuzJrkzVpx94SJX87qSmlcW/I8Sa1ZmqpxY
haQDd7pag4asZ7KmpMmjNhrKtryyaVNs6oRMi1knfC0ed627LSy/NPn2fprJxqx5q2YeXl5UV7x6
QWnSvdakTneVdCzSqxzrdncMZtIFk3WaVbe3SgrUpBPBYr9oyYxBlb/v2rn6Fd6nQZZQZ5375GNN
T71YU/78vN2F1sxU0eB0HQ7rkq3xja4BQg6DxT7OUFHpenH5/KpMa6pBq02w5dhtJl1G3rw857PF
nvLV8+us1vR4bbDZvUd+4Qz35i+0m4eY2A3mvBr8xob6oaGVKnaB07OhwlOyel6JLmmczZqiD7S4
nXubTLM3b86LnJaDqvxAW/X256tf1CVMsI0zG0XA2+h21cnrqyTZ585Mv/SHidZonSKdnDVVG+bP
f9dmSTTqY1Mn2x0Zg16zTJ+SPXNi6fpqT/GzjzjHWVN1fle12y80qeNSvbWeUI9H2rMSSopbi5Y8
6bKNt5h02vhx2bmTzNc0c0UEAQeUFB1WcOwTj/MfnhUKYWGX81jYJSq6sMuXh49crYVdfvjj733k
cl/WKJVZ3xr7o/SUEydD7zV+dWNbehkOC7tMS0laOMl6Bwu7sLALBk+fbEuNKWvrFIZ024VpKXQm
a7qhuNUvYlIvGrWhT8t9ZrNh+5adpTV1VWV18l2a0dacGY/lT0sbVOqgs+b/6jFvyYuFZTVVQl7O
YOrEnJl59p7TWOoz8go2J7y+/Y2SynN7ERpDavrUvBm5eVOuYAyVIWvxmoLUbYVF1e6ayuiVCkNq
Vl7+nOm2uGvflDBkLVv3z5adLxfvPuCqrpAOKenemXPn5BjLVywZantbm5i7Zp1p16vbpSPyN9ZU
NNYITbx1Yl7eNOv5vMaYubhgnbVoZ1FptauizBW5TxOfbM1+2J6TE411tKZJ+YvD5c49Lld5ifzp
pdHFx8kvzdw8u7n/eRwM1vyntlpKtxeXO11STiF0FvsT+Q+bKn+9wt2hNwxiDgjTOIcttqpCnjMi
Izuzj/EKgyj/pcp29Su8T4MsoT5l+poN5l3Fr5dVu1zVbVI7d+rs/LmZvi3LBwo4pGxu3rJHgxtf
3tvsqmyWdzA6ZJsiz8JrHL+wYE1S4Y6i0lpXVfRvgJikyTn5+TOyrqRxPJjzatCG/KGhNU1Ztnm0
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
UMj71xfWVrhPdb9v9IwVs36cOLLD9eY//C/PqJ/MfibbeORPv/uHIr9lzuxf3T9KdDa/uvbf3/Jd
eMKo+378j/PSYkV/Qt6Pd/7+z++7pWM0WDLG/eBH37beLr1OwZpt//ufPjx54XHGe1au+F5GjPxt
sMW1bfvuv7SejIlPzpvzw79JuTlSJx9vXvOfH8ZPeUY6LuF7+19efaUhaf7TP37o9pGH//K7pa+2
hC86kFDLn1avdTbdOnbZP/zIesvnr6597f3bHP+4eNzo6KM6P3/7928Xf3j42CkRk2xb9osHvynt
fUjHCAAAAADAVaWygOPLT8r++MqH/lHJiXe0tbyzrTRtRd5DJvkYQp3++qMjRyfEHGs9edlbPep5
y3Uy7adjx2j6e5T2tjEP/SjzrqPHD/zF03TKcN+U5DtvMVpuG0QNjjTcd3/y6MjG7/imMab/B3c2
F2/7z7daY9LuGXtH2Fe/r3bfg/dEAo6oEWn3jUu7bYT0nSa+a5uRp7zzlzahGTmis61xx7aKO5f+
wHqbGNCob459IFEujmZkzwM50fh+XdBi7fXwY39+9c1X9nVKZbgjXie+8B35QnwzZkjHCAAAAADA
VaaugKPz8F/2+YXxnsd/MXX0gT/8wyvN739y/H6T3FlDa/r2k//w7Y6a4qWvNIvLc+ozl6s+Jnl+
xqgBOn3EjHkoe4wIf/7qJ56mzjHf/YndOsh2/G1jfvATe8bgHhz6wlffJmK++eDj8yP9JsJfBsXN
3bdlyZ46M7HHy9bRuK+mTdwx5eFnZo05/B+v/T//7Xmn7ph1wqiBdjXizvsemNF3V5eT7r80Hssw
9ihYy7639nVqEmwrF0c7bgSDmiEeIwAAAAAAV5u6Ao4vfIeOC03ibZ2f1H8mDHeIxsMNx8KXNxrl
Ip2fv7/bP/r+71kG0eWhf0dczp3Hbwo2+MO9fnD887feLP9QigNGjrqnR3eMPmhvMd51u3B/8vav
f/P5D6Z9+4EMo67nttxlFa/KPThGjrnn2w+l67Ti1DGv75i46Z4UY6wUhaTEjRIHDzV2BieM0on+
nT704Z93tsmZxKjEu797/5iux48cMeaboztbal1tD3R78KljDZ9/JsSYjLF3RVOMGJ1uqMcIAAAA
AMDVpqp2aCh8svMLoRG+P//xr8dSkqR7Or84GRZXpOOTv9Z0jpl+35WlJBGdjQffaox+e1OPH5zy
f7jbH/kuJpg+doDGf0xS3v/fIYr+9JZ73yvufTuTMx+f/6D1wviR0/Uf7quPfDdGpD0QCThCPqkS
RmhukR+juWWEFDJ0dgYHUy3HPjn41ifyN5rkURPuG6M71yNDBx+ytwAABC9JREFUlzguw7f7Ly7f
nd22IlW1ECN0lyr8ZR0jAAAAAABXmbraoZqbYkaKsBgz8x9+MKrlT6t3i5hbbhJXItxeU/65JsNx
z9VokJu7TTLa4wfGjJUrfjD44Rs607g5i8fNONr8zu9Ld+zbU1R2d9rPznWvEIbcFXN6DlEZqb3t
Jo04Gf5Cnv40/MVpKZTQaEZ0hRW9Dksj/e/CdB6Xmo1Vc1vc/ffc9pt9B0W3gEMjV/Xp4NFTok+X
eYwAAAAAAFxVqlomVnvLbaNuE+Gjhw93njrmPXxEiBiT7kra1MGGfe+06B6aljSMlvwIHzt0XA4R
tLcnffdHY81CHDl6rN/uGCNHGW+LEScPtRwPygNJfMfEiDsTR8kBx0hdrEaEj/s6pOeHg58fPy1G
xsTcIgamuemuCWNHH21xnzgfcYwcFW+8Q4jPP2n8PHpX+FRIAAAAAAAwTKirB0dM3APfjPnTB/t+
8y++UW0tnWL0A9/s6oAQOlr//p8am1raO6NTSxwdnTbhngcSb+53c8fcu+uPJT/wQPw1roXz81PI
K4xYv2vtbzhM6Hjjq2t3H05Mzkgc0VHnaRLCHD+q22ye5+fgkFdR+e79KaM1IjbjngnxnnfK//iC
97YO92FxS/IDGbfJu4gx3vPNmLc+OPCb//d42sjD+9rEqPuS77oQCF2Yg0Mz0njfNOs3u81CoolP
ezDlz/WfnD5/jy7lnh9YDr7i3v3c2pb7ksVnjSN+/IufPHD7UI4RAAAAAICrTWVTJeisP3XMOF6x
y93y+a2jH5zp+G5K1wGE2+p3/feBI5HvI1NLNN5nGtt/wBHyet6pG3nPrLTRGnFtXZifQow6nvRA
v41/7W1J381OfutPje98cjLGaLr/Jw/MtI/pNp3nhTk4hPH0PffJAYeISZm9+OExv9+960PvMTEi
LXvK/V0jbnSWH30v93jFW+6WfXLukDnnh2nd+6qcn4NDiNExE8Z9s/tKsZrbrPePifmk5ULnEU3c
9+bNit1d/dZfDv7pg9MxybY7bhniMQIAAAAAcLXdEGxxi6+lLz/5j9f+6UDa/4wuenp96Gwu2li8
63jy40u79a0AAAAAAOD69/UNOIIH/lR7JH7cQ+kDraaqKqHjn9cfvS0tRUcHCgAAAADA18nXN+AA
AAAAAADXDVWtogIAAAAAANAXAg4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AA
AAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAA
AACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAA
oHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANX7/wAAAP//5FcHawAAAAZJREFUAwDSzU18vywT
MAAAAABJRU5ErkJggg==
```

## File: `reference/1440x900-scene.png`
SHA-256: `fc26021f3fe31c17e2e2543fb5972d2477e082c6586701c430f0c02cbcadd2fa`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdC0BUZd7H8QeQGW6D
3AQdQMHbaMl42TEVtMIu0rphrdplaa3MejU3L1tqpdlmumXWmraplWlbsVtpm1HtwlaSF0iT1ECT
sXRQYBQEQQaQGQTeM6CGCCMayDnw/ezsNBzOXDhnzjjP7zzP/+k0sFcfAQAAAAAAoGTOAgAAAAAA
QOEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8
Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4AD
AAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAA
AAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAA
gOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4
BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEH
AAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAA
AAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAA
AMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDx
CDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIO
AAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAA
AAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAA
AIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDi
EXAAACAAAACgdAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+A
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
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
J4GWo+CAw1aQK2UQesMovf+e5NpxHZqwwVFhKkva2YEblqzdRkuMYWKMUOevMxbZLGUZGflTY2Ni
VF6FSRl169jM+5KNpTPCQ4Txs2TzReNQLjPgsPfPsErxwrnH8Q+PNoQIdbP+7SywFw0ZYi+Dmryv
9qW5avURWrUoEJerzJh2sCB2QJQ+MCGrdpSKytcQGa4WzJ8CAGiosqraTeAXJT8fli5CNo5vTZWu
y3KZj7CFnSkrz/7vV0I2rMXFxnf+6erpcXLvPoEWVbD7ByEnRz/9b6npqNwmN2kHKk4UZH/xPyEb
J/cdOLxh05nTFY47uZypqhJoUUouMlpojF+/LWrRTXMW5GgSTBZVYPTke3W2jHXrd2bV9pmwFZhS
skqjDUHCtDPDXkTDPrWKJe4mrShKTjGdzRttuQkrPh6z6v6lH4bHJGxOSc+3aIKjoofrLAnzFm7P
EpfHYpJCipui40Yb0hONGt2EOTPidM29r820Mz4xdnncEy8WvLwsKT8gcvycGUM04goCDmFOTkgw
Dps8Z8ZM1WdphcI/8vapBi/xS8DhGb1o+fIxZeumz12Z1tzaIgCAdslaWaVxF7/esa2pmrAecmtI
tAPlx/MPf7RJyEblKYvp48/cuwYW7GFftzBZtc0k2f/90snZKTtRXpObtAPFmT9JFyEbJ380HtuS
IkVsp6mm0aJqKiub8+l92kbA0cIUPU1sZVbCikct+XNmxM5f7qsWpeb0bYsffXtjxrmWvK3ImJ4v
DF7mjN11eUZdABGgykkx/lK5w5Lx7+lT8mfMuTd6wpToOHutM2PazoSkg2bbZffgsGXtXLbwH3Nm
jn/96ylqYTOnJS6LD586wbN5d7bPwDJPzJg5ecmmmdLLMias+dg6+XaNuHyWg2tmPyfmT5u44Ok4
+yNt27AxY+IEXwsV3AAAFzpTVVNSbvP2+LUDGSvyC9Jffk3IxhlLacEP+7x6hBQbZdSQaB8OffCx
kJPCvel++mvz0/YKtKii/Zmy6mVw6ieTdCa86vRpuY1rUzqpHb7/728JOTmRtld748iT6e1/biBb
ZVXp6UonJ4aotCSngb36CLRvKp8xi15aZDi4cNLLSXRxBQBcxNXFWePuqnKVwQD+9qt33MSwO8bm
fJmc+eY/BNovla/PqDeWV5+p2jblsTPlp8VVcfOY6594+tEfdu+fN/t5gatl0PzHAwZFZL75jqwm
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
AECewAEAAADkCRwAAABAnsABAAAA5AkcAAAAQJ7AAQAAAOQJHAAAAECewAEAAADkCRwAAABAnsAB
AAAA5AkcAAAAQJ7AAQAAAOQJHAAAAECewAEAAADkCRwAAABAnsABAAAA5AkcAAAAQJ7AAQAAAOQJ
HAAAAECewAEAAADkCRwAAABAnsABAAAA5AkcAAAAQJ7AAQAAAOQJHAAAAECewAEAAADkCRwAAABA
nsABAAAA5AkcAAAAQJ7AAQAAAOQJHAAAAECewAEAAADkCRwAAABAnsABAAAA5AkcAAAAQJ7AAQAA
AOQJHAAAAECewAEAAADkCRwAAABAnsABAAAA5AkcAAAAQJ7AAQAAAOQJHAAAAECewAEAAADkCRwA
AABAnsABAAAA5AkcAAAAQJ7AAQAAAOQJHAAAAECewAEAAADkCRwAAABAnsABAAAA5AkcAAAAQJ7A
AQAAAOQJHAAAAECewAEAAADkCRwAAABAnsABAAAA5AkcAAAAQJ7AAQAAAOQJHAAAAECewAEAAADk
CRwAAABAnsABAAAA5AkcAAAAQJ7AAQAAAOQJHAAAAECewAEAAADkCRwAAABAnsABAAAA5AkcAAAA
QJ7AAQAAAOQJHAAAAECewAEAAADkCRwAAABAnsABAAAA5AkcAAAAQJ7AAQAAAOQJHAAAAECewAEA
AADkCRwAAABAnsABAAAA5AkcAAAAQJ7AAQAAAOQJHAAAAECewAEAAADkCRwAAABAnsABAAAA5Akc
AAAAQJ7AAQAAAOQJHAAAAECewAEAAADkCRwAAABAnsABAAAA5AkcAAAAQJ7AAQAAAOQJHAAAAECe
wAEAAADkCRwAAABAnsABAAAA5AkcAAAAQJ7AAQAAAOQJHAAAAECewAEAAADkCRwAAABAnsABAAAA
5AkcAAAAQJ7AAQAAAOQJHAAAAECewAEAAADkCRwAAABAnsABAAAA5AkcAAAAQJ7AAQAAAOQJHAAA
AECewAEAAADkCRwAAABAnsABAAAA5AkcAAAAQJ7AAQAAAOQJHAAAAECewAEAAADkCRwAAABAnsAB
AAAA5AkcAAAAQJ7AAQAAAOQJHAAAAECewAEAAADkCRwAAABAnsABAAAA5AkcAAAAQJ7AAQAAAOQJ
HAAAAECewAEAAADkCRwAAABAnsABAAAA5AkcAAAAQJ7AAQAAAOQJHAAAAECewAEAAADkCRwAAABA
nsABAAAA5AkcAAAAQJ7AAQAAAOQJHAAAAECewAEAAADkCRwAAABAnsABAAAA5AkcAAAAQJ7AAQAA
AOQJHAAAAECewAEAAADkCRwAAABAnsABAAAA5AkcAAAAQJ7AAQAAAOQJHAAAAECewAEAAADkCRwA
AABAnsABAAAA5AkcAAAAQJ7AAQAAAOQJHAAAAECewAEAAADkCRwAAABAnsABAAAA5AkcAAAAQJ7A
AQAAAOQJHAAAAECewAEAAADkCRwAAABAnsABAAAA5AkcAAAAQJ7AAQAAAOQJHAAAAECewAEAAADk
CRwAAABAnsABAAAA5AkcAAAAQJ7AAQAAAOQJHAAAAECewAEAAADkCRwAAABAnsABAAAA5AkcAAAA
QJ7AAQAAAOQJHAAAAECewAEAAADkCRwAAABAnsABAAAA5AkcAAAAQJ7AAQAAAOQJHAAAAECewAEA
AADkCRwAAABAnsABAAAA5AkcAAAAQJ7AAQAAAOQJHAAAAECewAEAAADkCRwAAABAnsABAAAA5Akc
AAAAQJ7AAQAAAOQJHAAAAECewAEAAADkCRwAAABAnsABAAAA5AkcAAAAQJ7AAQAAAOQJHAAAAECe
wAEAAADkCRwAAABAnsABAAAA5AkcAAAAQJ7AAQAAAOQJHAAAAEDevwAAAP//Xr4E1AAAAAZJREFU
AwBAyhSQb+9k1AAAAABJRU5ErkJggg==
```

## File: `reference/390x844-demo.png`
SHA-256: `607101e1957a903fc170016239e4c7cd381dd1d66ee32e7c24142a58a431d1c5`

```base64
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
```

## File: `reference/README.md`
SHA-256: `aa3f527f97226b19df20d15c8fc7d4584d5e04b47211f71856e53310951ace69`

```markdown
# Take Three — screenshot references

Headless Chromium 159.0.8154.6 on Linux; device scale 1, en-US, light color scheme.

- `1440x900-hero.png`: desktop opening.
- `1440x900-scene.png`: desktop plate 03 at 62% progress.
- `390x844-demo.png`: mobile activity with its second comparison selected.
```
