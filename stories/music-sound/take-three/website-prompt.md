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
SHA-256: `d2669da8c1e7373a0820d247d8ae7621f13a1a5dd6277ce45ac9ad9f90e764d2`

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
SHA-256: `c9e76e2d0bc078f8957329b2f3a3febc07c6c97ca88c179c2d38149818cba407`

```json
{
  "name": "scroll-studies-take-three",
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
SHA-256: `2dc44f1fd6c5a3817d1cce511d596f9c088b640e5769a670b0d85bbdcdf6fa44`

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
SHA-256: `3c924cd5c3776eff28faf9e620faeade26d33c887651d9f868e9885c71ffda88`

```base64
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
CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIO
AAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAA
AAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAA
ALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDs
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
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
QKhxx/o1y57duKPhCuNLQGMYogKt6vz4E/kmVBVuPfBR4b8KVZ04HFS9DF92dX20TuUyRIc7/X9C
bRcOdzoV7dbxVXap+N+7PxZq+8+Pr84MJlfivU9b5Ju6y6bUtLXLN6GqvR2BvfRcvn4YbPm59qrX
PJ5tP/vJzgmOJNGyq9bXJUwZ9uRGT8slnyoFvSWbizdsSbRl2W0JRinY7K3z+DojIs7+6IyLLgwx
YHrrtEVL65evLK999dkfl6RMsMUHvbt9QZFoSxHeJumSw2eMmblPLti7fMPu0pWPVaXd67CPMSr9
EDp87hpvUNgeLXQ5+hl+o0seZ/WXvzivYqs9K1lqdHsPyq090+T5K+aeHW2ht7oeW+R55sXKmrXz
5hVPyLJHF8cN+Rs97rr2yMj8wimDrYQE54KFnpY1pbWvPfa3pfbsrDRlwggp4Ktze9rCpuznsqek
xw7Tnv/ko3WLX62vfnl5dVG8zZGVZtEFvLvc3kj2c4VPZ+uji+NOsRt211avmz//PYdtjNkYnzbZ
6crse5Cj3pI11bbd561YPr9tsiPFYjSYbFPynKkWR64rrabEt3vtvMdKJ49LDDdVedoiYqTdbvB4
LpV1mh3zVq/SrXz2rR5jVQZ6dFfEPL5gyWzf8m3e4md/UpHhsGcoo42kcLNXPr07dROecLh6zQxi
sU+Ta6m6Zbd8jUtnc17wwl2bMuvlzT7m9q2r9JWunFdqSB7nsKcaQ61e9+5my+yNG/PT9fIrMrGg
YKJ3bY3n1eWPVN9rTzaJ9ka3p0kOGNLy5808N6jEYM+fMaHil7Xetxb/+C2DaaQIHQxH5Lf3vckN
uy/9Pr7oG82eITz1vZIMqcNTVVMbjDO6ZuelfxVT2wJDBAEHvlKnh9CSJWobAkuWnD45BJYs6V4e
QtWhRtHxFNfotfB90lj5bvUf3uuni83QWLJE+ToUliw5dUr9sS0sWRJ1eih8WKInY3re6o0JW4u2
l7mbapXpFeNsOfMLZo7zb1rWT8BhHJOzYL6o2uXx7C0vUXpV6AwjrXbn1JkzpjsSrjTeiLJkP1b4
SkZJcXmFu762Wg4YxuUumZ2rL13+YpMw6C45a6c+PW/ZRmvF1q0lVZ7d5b5Yv8i4ZPvE3JmufFdq
v8XTJztXPJdbXrTtzeqaFqFLtE105OTOdY03916z1vn0mkTHW1uL36utrWqJTa1jGGlzOHNduXn2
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
SUVORK5CYII=
```

## File: `reference/1440x900-scene.png`
SHA-256: `009295cb64646d503b06011f93239eeca4247c1255290e513504892dd4473673`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdC0BUZf7/8QeQGW6D
3AQdQMHbaMl4aUwFzbCLtG5Yq3ZZy8qsv+bm5VdqpdlmumXWmraplWlbsVtpm1HtQhfJC6RJaqDJ
WAoKjIIgyAAyw+1/BpQQYUQb9Rx4v3Z2Gg5nLpwzZ5znc57n+3To36OXAAAAAAAAUDJnAQAAAAAA
oHAEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACge
AQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8AB
AAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAA
AAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAA
QPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8
Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4AD
AAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAA
AAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAA
gOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4
BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEH
AAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAA
AAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAA
AMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDx
CDgAABAAAABQOgIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfA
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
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
AIA8gQMAAADIEzgAAACAPIEDAAAAyBM4AAAAgDyBAwAAAMgTOAAAAIA8gQMAAADIEzgAAACAPIED
AAAAyBM4AAAAgDyBAwAAAMgTOAAAAIA8gQMAAADIEzgAAACAPIEDAAAAyBM4AAAAgDyBAwAAAMgT
OAAAAIA8gQMAAADIEzgAAACAPIEDAAAAyBM4AAAAgDyBAwAAAMgTOAAAAIA8gQMAAADIEzgAAACA
PIEDAAAAyBM4AAAAgDyBAwAAAMgTOAAAAIA8gQMAAADIEzgAAACAPIEDAAAAyBM4AAAAgDyBAwAA
AMgTOAAAAIA8gQMAAADIEzgAAACAPIEDAAAAyBM4AAAAgDyBAwAAAMgTOAAAAIA8gQMAAADIEzgA
AACAPIEDAAAAyBM4AAAAgDyBAwAAAMgTOAAAAIA8gQMAAADIEzgAAACAPIEDAAAAyBM4AAAAgDyB
AwAAAMgTOAAAAIA8gQMAAADIEzgAAACAPIEDAAAAyBM4AAAAgDyBAwAAAMgTOAAAAIA8gQMAAADI
EzgAAACAPIEDAAAAyBM4AAAAgDyBAwAAAMgTOAAAAIA8gQMAAADIEzgAAACAPIEDAAAAyBM4AAAA
gDyBAwAAAMgTOAAAAIA8gQMAAADIEzgAAACAPIEDAAAAyBM4AAAAgDyBAwAAAMgTOAAAAIA8gQMA
AADIEzgAAACAPIEDAAAAyBM4AAAAgDyBAwAAAMgTOAAAAIA8gQMAAADIEzgAAACAPIEDAAAAyBM4
AAAAgDyBAwAAAMgTOAAAAIA8gQMAAADIEzgAAACAPIEDAAAAyBM4AAAAgDyBAwAAAMgTOAAAAIA8
gQMAAADIEzgAAACAPIEDAAAAyBM4AAAAgDyBAwAAAMgTOAAAAIA8gQMAAADIEzgAAACAPIEDAAAA
yBM4AAAAgDyBAwAAAMgTOAAAAIA8gQMAAADIEzgAAACAPIEDAAAAyBM4AAAAgDyBAwAAAMgTOAAA
AIA8gQMAAADIEzgAAACAPIEDAAAAyBM4AAAAgDyBAwAAAMgTOAAAAIA8gQMAAADIEzgAAACAPIED
AAAAyBM4AAAAgDyBAwAAAMgTOAAAAIA8gQMAAADIEzgAAACAPIEDAAAAyBM4AAAAgDyBAwAAAMgT
OAAAAIA8gQMAAADIEzgAAACAPIEDAAAAyBM4AAAAgDyBAwAAAMgTOAAAAIA8gQMAAADIEzgAAACA
PIEDAAAAyBM4AAAAgDyBAwAAAMgTOAAAAIA8gQMAAADIEzgAAACAPIEDAAAAyBM4AAAAgDyBAwAA
AMgTOAAAAIA8gQMAAADIEzgAAACAPIEDAAAAyBM4AAAAgDyBAwAAAMgTOAAAAIA8gQMAAADIEzgA
AACAPIEDAAAAyBM4AAAAgDyBAwAAAMgTOAAAAIA8gQMAAADIEzgAAACAPIEDAAAAyBM4AAAAgDyB
AwAAAMgTOAAAAIA8gQMAAADIEzgAAACAPIEDAAAAyBM4AAAAgDyBAwAAAMgTOAAAAIA8gQMAAADI
EzgAAACAPIEDAAAAyBM4AAAAgDyBAwAAAMgTOAAAAIA8gQMAAADI+xcAAP//0MDwEgAAAAZJREFU
AwCDkCAQPK7+jQAAAABJRU5ErkJggg==
```

## File: `reference/390x844-demo.png`
SHA-256: `bd7b43536971bb0eecc07216196ca70cf3a11b7ef8f5474863b0874189a48bd4`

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
