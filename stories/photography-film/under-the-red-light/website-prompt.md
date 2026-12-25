# Under the Red Light — Website rebuild prompt

**Scroll / Studies · Vol. 06.01 · Photography & Film**

Rebuild this finished editorial site in an empty directory. One negative yields different prints as light and development change.

## Scroll direction

Desktop: a pinned four-plate scene begins at the top of the scroll rail. Each quarter introduces a new plate; the final portion of each interval crossfades to its successor. Scrolling upward reverses the sequence. At widths below 960 px, heights below 680 px, or with reduced motion, the same illustrated steps open in normal document flow. The interactive activity works in both layouts.

1. **Read the negative** — The source reverses light and dark. In a conventional enlarger, dense parts pass less light to the paper.
2. **Expose a test** — Short exposure tends to print lighter when development is held constant.
3. **Give it more light** — A longer exposure makes more of the print dark. Compare shadow detail, not just the average tone.
4. **Judge the proof** — The final decision uses the finished print, with its brightest and darkest areas in balance.

## Interactive activity: Compare one negative

Three simulated print treatments share the exact same composition. The controls expose Short exposure, Long exposure, Balanced proof. Keep the accompanying text readout in sync with the illustration.

## Rebuild and verify

1. Use `python3 tools/rebuild.py stories/photography-film/under-the-red-light/website-prompt.md ./rebuilds/under-the-red-light` from the collection root, or create the files from the fenced blocks below. Copy the text exactly; decode `base64` blocks into raw bytes. Every block carries a SHA-256. No runtime asset download is required.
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
SHA-256: `aac97885c3a7363a18104e0211f268dbe8fe5ff16b68a95246c14e376975c870`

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
  --paper: #f4e2da;
  --ink: #3e242e;
  --accent: #933c4f;
  --wash: #e5bfba;
  --mat: #451e28;
  --light: #ffe6d5;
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
SHA-256: `1adf3618a371a8dd34bfb00c45a201ec6f3ee1305c323bd5023d18253214f6f3`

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
  "title": "Under the Red Light",
  "deck": "One negative yields different prints as light and development change.",
  "layout": "feature",
  "visual": "The image appears in stages",
  "cover": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#451e28\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"86\" y=\"50\" width=\"547\" height=\"344\" rx=\"7\" fill=\"#af6c65\" stroke=\"#e0a18b\" stroke-width=\"4\"/><g transform=\"translate(125 74) scale(1)\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"470\" height=\"284\" rx=\"0\" fill=\"#baaca0\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"337\" cy=\"75\" r=\"39\" fill=\"#f1dbb2\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M0 212L114 112L205 195L295 127L470 201L470 284L0 284Z\" fill=\"#78696a\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M0 227Q90 180 204 239Q330 260 470 205V284H0Z\" fill=\"#382c36\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M150 255Q265 218 360 257\" fill=\"none\" stroke=\"#f1dbb2\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"360\" y=\"383\" fill=\"#25191d\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">BALANCED PRINT</text></g>",
  "frames": [
    {
      "title": "Read the negative",
      "note": "The source reverses light and dark. In a conventional enlarger, dense parts pass less light to the paper.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#451e28\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"86\" y=\"50\" width=\"547\" height=\"344\" rx=\"7\" fill=\"#af6c65\" stroke=\"#e0a18b\" stroke-width=\"4\"/><g transform=\"translate(125 74) scale(1)\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"470\" height=\"284\" rx=\"0\" fill=\"#34272d\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"337\" cy=\"75\" r=\"39\" fill=\"#564151\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M0 212L114 112L205 195L295 127L470 201L470 284L0 284Z\" fill=\"#e6bfa4\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M0 227Q90 180 204 239Q330 260 470 205V284H0Z\" fill=\"#dda685\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M150 255Q265 218 360 257\" fill=\"none\" stroke=\"#564151\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"360\" y=\"383\" fill=\"#25191d\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">NEGATIVE</text></g>"
    },
    {
      "title": "Expose a test",
      "note": "Short exposure tends to print lighter when development is held constant.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#451e28\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"86\" y=\"50\" width=\"547\" height=\"344\" rx=\"7\" fill=\"#af6c65\" stroke=\"#e0a18b\" stroke-width=\"4\"/><g transform=\"translate(125 74) scale(1)\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"470\" height=\"284\" rx=\"0\" fill=\"#eee2cb\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"337\" cy=\"75\" r=\"39\" fill=\"#fff3d2\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M0 212L114 112L205 195L295 127L470 201L470 284L0 284Z\" fill=\"#b59d88\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M0 227Q90 180 204 239Q330 260 470 205V284H0Z\" fill=\"#847673\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M150 255Q265 218 360 257\" fill=\"none\" stroke=\"#fff3d2\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"360\" y=\"383\" fill=\"#25191d\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">LIGHT PROOF</text></g>"
    },
    {
      "title": "Give it more light",
      "note": "A longer exposure makes more of the print dark. Compare shadow detail, not just the average tone.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#451e28\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"86\" y=\"50\" width=\"547\" height=\"344\" rx=\"7\" fill=\"#af6c65\" stroke=\"#e0a18b\" stroke-width=\"4\"/><g transform=\"translate(125 74) scale(1)\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"470\" height=\"284\" rx=\"0\" fill=\"#6b5651\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"337\" cy=\"75\" r=\"39\" fill=\"#be9378\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M0 212L114 112L205 195L295 127L470 201L470 284L0 284Z\" fill=\"#4e3a42\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M0 227Q90 180 204 239Q330 260 470 205V284H0Z\" fill=\"#281f26\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M150 255Q265 218 360 257\" fill=\"none\" stroke=\"#be9378\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"360\" y=\"383\" fill=\"#25191d\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">DARK PROOF</text></g>"
    },
    {
      "title": "Judge the proof",
      "note": "The final decision uses the finished print, with its brightest and darkest areas in balance.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#451e28\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"86\" y=\"50\" width=\"547\" height=\"344\" rx=\"7\" fill=\"#af6c65\" stroke=\"#e0a18b\" stroke-width=\"4\"/><g transform=\"translate(125 74) scale(1)\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"470\" height=\"284\" rx=\"0\" fill=\"#baaca0\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"337\" cy=\"75\" r=\"39\" fill=\"#f1dbb2\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M0 212L114 112L205 195L295 127L470 201L470 284L0 284Z\" fill=\"#78696a\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M0 227Q90 180 204 239Q330 260 470 205V284H0Z\" fill=\"#382c36\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M150 255Q265 218 360 257\" fill=\"none\" stroke=\"#f1dbb2\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"360\" y=\"383\" fill=\"#25191d\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">BALANCED PRINT</text></g>"
    }
  ],
  "demoTitle": "Compare one negative",
  "demoIntro": "Three simulated print treatments share the exact same composition.",
  "control": "Print treatment",
  "options": [
    {
      "title": "Short exposure",
      "note": "The proof is light, with fewer deep shadows.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#451e28\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"86\" y=\"50\" width=\"547\" height=\"344\" rx=\"7\" fill=\"#af6c65\" stroke=\"#e0a18b\" stroke-width=\"4\"/><g transform=\"translate(125 74) scale(1)\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"470\" height=\"284\" rx=\"0\" fill=\"#eee2cb\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"337\" cy=\"75\" r=\"39\" fill=\"#fff3d2\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M0 212L114 112L205 195L295 127L470 201L470 284L0 284Z\" fill=\"#b59d88\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M0 227Q90 180 204 239Q330 260 470 205V284H0Z\" fill=\"#847673\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M150 255Q265 218 360 257\" fill=\"none\" stroke=\"#fff3d2\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"360\" y=\"383\" fill=\"#25191d\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">LIGHT PROOF</text></g>"
    },
    {
      "title": "Long exposure",
      "note": "The proof is darker, with less separation in the shadows.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#451e28\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"86\" y=\"50\" width=\"547\" height=\"344\" rx=\"7\" fill=\"#af6c65\" stroke=\"#e0a18b\" stroke-width=\"4\"/><g transform=\"translate(125 74) scale(1)\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"470\" height=\"284\" rx=\"0\" fill=\"#6b5651\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"337\" cy=\"75\" r=\"39\" fill=\"#be9378\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M0 212L114 112L205 195L295 127L470 201L470 284L0 284Z\" fill=\"#4e3a42\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M0 227Q90 180 204 239Q330 260 470 205V284H0Z\" fill=\"#281f26\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M150 255Q265 218 360 257\" fill=\"none\" stroke=\"#be9378\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"360\" y=\"383\" fill=\"#25191d\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">DARK PROOF</text></g>"
    },
    {
      "title": "Balanced proof",
      "note": "The lights and darks remain distinct.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#451e28\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"86\" y=\"50\" width=\"547\" height=\"344\" rx=\"7\" fill=\"#af6c65\" stroke=\"#e0a18b\" stroke-width=\"4\"/><g transform=\"translate(125 74) scale(1)\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"470\" height=\"284\" rx=\"0\" fill=\"#baaca0\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"337\" cy=\"75\" r=\"39\" fill=\"#f1dbb2\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M0 212L114 112L205 195L295 127L470 201L470 284L0 284Z\" fill=\"#78696a\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M0 227Q90 180 204 239Q330 260 470 205V284H0Z\" fill=\"#382c36\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M150 255Q265 218 360 257\" fill=\"none\" stroke=\"#f1dbb2\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"360\" y=\"383\" fill=\"#25191d\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">BALANCED PRINT</text></g>"
    }
  ],
  "sources": [],
  "method": "Tone simulation, not a chemical processing recipe.",
  "audio": null,
  "table": null,
  "lab": null,
  "category": "Photography & Film",
  "volume": "06",
  "issue": "01"
};
```

## File: `tests/behavior.json`
SHA-256: `37237119253ad7813ce227e105e87b10d442217dd2b3036f332e8741ef41a1a0`

```json
{
  "frames": [
    "Read the negative",
    "Expose a test",
    "Give it more light",
    "Judge the proof"
  ],
  "options": [
    "Short exposure",
    "Long exposure",
    "Balanced proof"
  ]
}
```

## File: `index.html`
SHA-256: `d009afe956240d6155082f84e57eaa05e23e59cb55d99807e8a037c7b38a0d20`

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#f4e2da" />
  <meta name="description" content="One negative yields different prints as light and development change." />
  <title>Under the Red Light — Scroll / Studies</title>
</head>
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>
</html>
```

## File: `package.json`
SHA-256: `79b47eccea47b580cf880016cbe892ba6c8d3e2e2bc23714b70ae0eada7a12b5`

```json
{
  "name": "scroll-studies-under-the-red-light",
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
SHA-256: `db69906d8e52c248f45c2a3a4662dea4aaadfeed7b242033a4bebd5fba7f9572`

```json
{
  "name": "scroll-studies-under-the-red-light",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "scroll-studies-under-the-red-light",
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
SHA-256: `27bf3bc642a75eec99c09f16d3bf75e3fdc5e498a1d241cd6efb6971bca094c3`

```base64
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
AAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAA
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
AAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAA
QPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9
Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4AD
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
xN8ic1V++nHXW2veFZZ2Oi3zwaWP/WP1Y6PHhgnri4k++fyzr1RVGitOoVQqL5px4dRpF/r6+bi5
u/r4eldXV2sqtBVqjapUdfTI8Yh9B42X7UyMT3ny4X/+6z/PuLq5COvbu/u3V196S0rHBCzk/f9+
8sPmbcKi0lJOb/zkq78tvU1Ywlebvv34vS+Mt3HzcJs9Z/qkyeM9vdzd3Fy9+nlpNTrpSNZoNfm5
BYcORB2KPGo8c9m+dafBYFjx+DKBdiHgAAAAQC+14e2PLJtuNPvi069nzJzWP8BXdMDByCPmpxvj
xo8Ze8Go/v19/fr7BQb5S9dopB5Vhba4uGT/nsjzizVWVGhWrnjmnQ9fDw6x7mKlv+zc+9pL64w0
UCoUS5beetkVlyjtlWdf79DE26ff4CEDJ04e/8D/3X3iWOwnH35hpKBjakr6ow89/dJr//T08hDW
lJSQ8p8X3+Q0uwVJh+i3X289/3onZ8fhI4a6uLpIsZeLs5MUeKkrNKUlpebX9fzmyx/mzJ0RMmiA
6Jj1b7y37YcdRhr08/Z64KGlky+acM71Lq7O0tZf+A4dFjpzzjTpmt079n7ywRelJarWftSun/dU
VVU/9ewjAm1HwAEAAAD5ufraK6Wttb3/d+/jUndXGHXqZMKP5/VYPL0TUj2PAAAQAElEQVQ8Z82Z
OvHCCzz7eri5unr29VSrK9TljVtcbMLRw8cS4pKEKQZ97Ztr3nnxtWdFe8WfSnx+1Ssmm/n197nl
jusvnDJR6kGds8vRydHH11tKByZfNPHe5X/76cfd3/7vB61Wd3abNa+se/3tl4TVfPn55k8/3GSk
wfCwIY88+X8BAf2FGcZeMHrNBS/u3f3bu29/rC5veTRHdmbOIw8+9dKa1dLf3trP+Xrrp63tOnTg
6HNPvyyMkmKjF59bc3664ejkcNHUCydNmSA9Ka5NHXJbO9vc7Lz8/KLcnNyff9zd8YKU5rjj7pul
rcVdr7341i+7Wp3rdMPN17R2Q2srKy17+433zrly+syLZsy+aOqMlhc51ukqo48c27ZlpzmzRd54
7Z21618U7VVTU/Pi6jXGk9CL5828/8G7zFzrd+78WTNmXfT1l99v/OSr1tpE7Du4auW/nn/5HwJt
RMABAACAXkdfo1/7yl9GFgQE+t+7fMmESePOaenu7iZtYkDjgo433ro4JztP6ozFHIs1/vNPHI+V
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
pY6X6ly3dkNVZbWwAlc3lyeffdhIA61W9976j4XlSImP9Oe0uOv6W65h+MYZIQNDjOwtU5UJ8xQV
lJx/pUJp18MqBA8bMeTue28z0kB6N9u9Y6+wnB3bdx+IONLirptuu07APAQcANDF7Gxt+vT07r+S
tWKBLrXisQf6efc12Uynq1z58D/Xv/5eeZm553LNYdAbvvnyh/vvejgrM7vFBp5eHo888aBAkxUr
l9spjA3rK8gvemHVKx2pZPGfF9+M/O3PBUeMLydsI9r8Bj50WOj9D95lpMEvu/Z99tGXwhKKi0r+
+dRLLe4aOHjAlVddJvCHwGB/I4dWbnZ+i0uTnu/IoRbW+JCCVOPjHeRIChwnXzTRSIM3Xv1vlIUq
j8REn/zvGx+0uGvh1QtChw4SMA8BBwB0MbuePnxDorDjnxugKzk5Oz357CM2NqZ7qnW1jYUn/3bL
sk8/+KJSVyk6Ruov/bxt9123Lf9ww2cajba1ZitXrXBzcxVoEhjkf9OtJs7Wxp1KfPrxF9Tl7cmh
3n7jvT279p/5dkz4qImTxwtLu/Lqy4z3DDd99s2PP3S0xKmqRPX4358pLCg6f5ejk8Oq1Y/bKZgg
+ac+ffoYmeag1+szT5ue/ST156WI7fzrx4wdJXqiR5980MiUKylnlNLGpA6v33zqZMI/n3qxxTqv
Uk539323C5iNT5wA0MWUvaDz3+Pn4ADd34iwoTfddq2Zjaurq7/c+K0Uc0in+n/YvK2t81ZOp2Xs
2L777Tffv/eOh9587Z2S4lIjja+76eoxY0cKnEV6pkxOVDlxPHb50sdSktKE2VKT0598ZPU5scKD
j9xr/FYN0n/tIvUMB4WGGGkgRS2vvfRWu+txHDoQ9eB9j7eYbkgefny5n7+vwF9dMCHcyN7W5kec
bet321u8fkx4z3wVS+nwqucec3Fxbq2BlEqs/PszX3ag+q9028f/vqrFdMPRkZyuzWy0WclCPq6e
tlD0PvffOOeCkQObL6ckZGvNLnHcQcqQIAXFbADr6+uhDB3gInq06uq6E0mWHPHeM1QeONKgN3dZ
vo4YMNDPq59b8+U3P9sRm2zdQpLd03cRWwQaB1S/I0UPol0GDxno7d3X3cPd09PdTfrP3c3D00Or
1ajLK9RqTZmqXK2uUJWWpSWnm7/e5IzZU59YtUK0179Xvyr99hZ3SZ35qqpWa0xI57Hd3Ft+4131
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
RNOjcfTQsbff/GDEyGFz58+67IpLBHorAg6gPXS6qhMxydXVNcIKVCr1seiE8HHDFApeoQAAuarU
mXUOwNXdrFqk5vv2qy0R+w8mxqe06VbSaXBp+/H7n6XLo8eGSaeCpX6gsDJNhfaXnXulbuqpkwlG
mjX34pITU5u/lfKXyVMnzJozfdKU8QKdKy0l/cF7HxftcvW1V9zzwJ2iw0qKVa//Z72U3Ik2yjid
JW3ff/PjZVfOu/n261zdzn3pSTnCW2veFe3yyBPLL543S1hOVVX115u++/6bbdXV1ebfKiEuSdq+
/Wrr7X+7afqsKebfsK629sp5N4p2ad8N+/Tp8+PurwQsje4T0Gbqcm1MTFI7Fkwxn0ajizoaP+6C
YQ4O9gI9kfQUx8Wlu7s5Bwb5ubqanqMOALKj0WjNaebq6iYsZP/eAx+/93nTWesOiT0RL23ffr31
tiU3XjxvppXmjR4+EPXmmnfLVG1eKl7q7+39JULanJwdb19y08JrFgj0Gj9v2/3BO5/qdO0fQaw3
GH74dtv+vZGPPvF/4yaMEd3S6bSM51a9UljQzteyFFa++NxrW78f8Y/Vj7m7W+wdBrJAwAG0TVFh
aVz86Yb6emFlUm7dlHEMd3Z2FOhZcnIKU5Oz6hsaKnVV+fkl7m4uAYG+Pj6efZiXBKAHyc3JN6dZ
8IBA0WFZGTnr39ggpRLCcoqLSta8vE6KOe6862bLjpXQVGjfXffRr7v3iY6R/hF5Z92HSUmpDz1y
v1KpEOjRSopVb77236gjx4UllKnK//H4czfddq2U4olu5tCBqFdeeL1NAzdadOpkwsPLnnzu5acD
AlimsBfhwzTQBpmZeadOpXVCutFMrzdER8Wr1WadAYMs1NbWxsamJidl1p+1XI66QhsfnxYZGZOW
llNToxcA0CMkxCWZbKNUKEaEDREds39PxLKlj1o23TgjIz3zn/94cd3aDZZa5uzIweh7lzzU8XTj
jD279q9Y9oQUxwj0XPm5hcvvfdRS6cYZmz775qMNn4vuJPK3w889/VLH041m+XmFK+5/IjMjW6DX
YAQHYBbpY01iwmnpZLvoXLW1dcePJY4ZM8Srr7uAzGk1lSdPprRWusVgqM3MyMvKzPfu5xEQ5Ovp
yYhKAPIWF5tgss2I0cNs7Tr0cfSrTd9+/N4Xxtu4ebjNnjN90uTxnl7ubm6uXv28tBqdpkKr0Wry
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
AAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAA
ANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2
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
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
```

## File: `reference/1440x900-scene.png`
SHA-256: `e302580e51f3af26c13b251aa663877f66fa62e05ea4890e44f0f7224becb45c`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdCWAU5cH/8SfHbo7d
hBwkEEMgEIlgUhAE5LAcCrGaaBtqDa1iX5RWoSrYV+X1aqlYLWgLqMWjqC1oC/6VVEuqBloOATFg
OEwEEwOBEHJvjr1nr/9sAjFsQi4CZDbfT0e682R2dmZ2czy/eQ7/WYNHCAAAAAAAACXzFQAAAAAA
AApHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDi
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
j4ADAAABAAAApSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgE
HAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcA
AAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAA
AAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAA
xSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEI
OAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4A
AAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAA
AAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAA
ikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIR
cAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwA
AAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAA
AABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAA
FI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj
4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgA
AAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAA
AACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAA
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
E0avXvv80seWdym26KQnlj08fdb1ndxYzqd+v/LJBXc/UlOlEwDQJ1mt9qoao6tXhBtnyFVQh8PV
PzLYx5f6J7rAaJJqa80uVwebWa0Oq9Xk5+ur1ao0GrWfH/1WACie8gIOfYNh04Z/tSy5MnHYqLFJ
rbd8+vePNKcbZaXlJ4+fqqyojogMk8OC2LiY1rX6KdMn3pR2w6eb/ysa78O3TDeOf3vi9KkyXU3d
gJjoK2IHDhpyReuXmzv/jpw9X37z9beiE0Zfm/Sb5x716NCx7/MDb736blHBcY+NX1/9Nzl/uWfB
nQmJQ5sL5cd/em2ZfNe99WgO8h48LtHE68e1jEiajEga/uSzv25elaySfAO/qrKmvlbfPzp8cPyg
uPhBol2/W/F/k6aOb1lSW1P75z+9ufM/n7feOHpg1EOP/mLClGubS0LDQp7945MvLHtlx9bd4vLp
/CeqfXJa9PgzD7cul6/J9q279+76svx0RVlphRxsxQ2+Qv4AXDdlnBxvDRkat+zFJ+7JeFD0qHn3
/6w53Th5vORQbr78Oamu0g0YGBUTOyAuPnbUGM8TDAvvt2jJfb955PnWeztedKLlJQoKDrr5tpkt
NzAZzZ/8a6tol9lsFgDQW5nNUrXu0k2Y0nkWq72iyhjdP9iXyic6oZ1uKefjcDrrG6z1ektwkDpU
q1ap+8oIfQC8kvJ+hNXV1r+26q8tS3427/bW1dG77v1JU5OB/ENH1qx8u3Xb+wcemX/b7Td7FP74
p7c2BRwPPfbLppLszdvWrd1YWV7VcrOo6MilK5a07vlyz/13Lnnod6IjcUNif7f8/4K1wS0L1/zp
zX++9+/zPUXOPuTl108s/MFt33UClzOL3//pyV/Ne6x5wIUm+YePysu5rzjII+Dw8REPPnomwSk/
Xfn2q++2HsH09p/d9j/3/fR87TseeeoBj3Sj9OTpxx783fnGWZCv4VP/+9zc+RlyEtRcKO/8kad+
depkaVFBsbhMOvmJat+w4UMeffoBj0Kb1bbpvX+9+ed3WxZ++80xeWm82q83fQjlvOyB/723vt7g
8XT58yB/KkRHXMLzBk1UdH/5kyw/qKnSrV7++t5d+1s/67bbf7Dw1/d6jDEmB2Ejv3dV6zFHvz78
jbw0r8ofYI+Aw2wye1xDAFCQBr21vt58iSdM6TybzVFRaYiK0vr7k3GgPfbGbik2e7eaIbl8TCab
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
```

## File: `reference/390x844-demo.png`
SHA-256: `2724c1ed752f2410db8255f9312714555b48e09bec8f20bf19d6cc6f6d789ea3`

```base64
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
QSnyQEUAAAAASUVORK5CYII=
```

## File: `reference/README.md`
SHA-256: `cdd3f7cfb81b191cc9d7f5612053d357c897f00e08b1eba892fabba64d811038`

```markdown
# Under the Red Light — screenshot references

Headless Chromium 159.0.8154.6 on Linux; device scale 1, en-US, light color scheme.

- `1440x900-hero.png`: desktop opening.
- `1440x900-scene.png`: desktop plate 03 at 62% progress.
- `390x844-demo.png`: mobile activity with its second comparison selected.
```
