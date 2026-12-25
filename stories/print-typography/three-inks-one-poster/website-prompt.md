# Three Inks, One Poster — Website rebuild prompt

**Scroll / Studies · Vol. 05.01 · Print & Typography**

Rebuild this finished editorial site in an empty directory. A registration error can make the third color look like an entirely new shape.

## Scroll direction

Desktop: a pinned four-plate scene begins at the top of the scroll rail. Each quarter introduces a new plate; the final portion of each interval crossfades to its successor. Scrolling upward reverses the sequence. At widths below 960 px, heights below 680 px, or with reduced motion, the same illustrated steps open in normal document flow. The interactive activity works in both layouts.

1. **Start with registration** — Crosses outside the artwork give every screen the same plate position.
2. **Print the yellow** — The circular base sets the largest uninterrupted color area.
3. **Add the red** — A red triangle gives the poster its second silhouette.
4. **Overprint the blue** — The blue diagonal must meet the triangle at its intended edge; a shift leaves the mismatch visible.

## Interactive activity: Move the last pass

Compare what happens when only the blue pass moves. The controls expose Aligned, Shifted blue, Blue removed. Keep the accompanying text readout in sync with the illustration.

## Rebuild and verify

1. Use `python3 tools/rebuild.py stories/print-typography/three-inks-one-poster/website-prompt.md ./rebuilds/three-inks-one-poster` from the collection root, or create the files from the fenced blocks below. Copy the text exactly; decode `base64` blocks into raw bytes. Every block carries a SHA-256. No runtime asset download is required.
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
SHA-256: `cdfcde47eda857d753dee6b869cc57d469593a0a925d487a16a624dbb17bf6c9`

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
  --paper: #f5e5c6;
  --ink: #40283d;
  --accent: #924139;
  --wash: #eaca90;
  --mat: #f4dfb4;
  --light: #40283d;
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
SHA-256: `6c0f80be47f905f75244b5e127ffdc30dfe3c2bd4682ec43440e39d062220f3d`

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
  "title": "Three Inks, One Poster",
  "deck": "A registration error can make the third color look like an entirely new shape.",
  "layout": "poster",
  "visual": "Build the print in three passes",
  "cover": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#f4dfb4\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M49 52H67M58 43V61\" fill=\"none\" stroke=\"#40283d\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M49 388H67M58 379V397\" fill=\"none\" stroke=\"#40283d\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M653 52H671M662 43V61\" fill=\"none\" stroke=\"#40283d\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M653 388H671M662 379V397\" fill=\"none\" stroke=\"#40283d\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><g transform=\"\" opacity=\"1\"><circle cx=\"316\" cy=\"192\" r=\"120\" fill=\"#e4a139\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M205 315L391 75L486 315Z\" fill=\"#ac4357\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><g transform=\"translate(0 0)\" opacity=\"1\"><path d=\"M270 315L435 102L469 102L302 315Z\" fill=\"#36596d\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M235 313L492 313\" fill=\"none\" stroke=\"#36596d\" stroke-width=\"12\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g></g><text x=\"84\" y=\"88\" fill=\"#40283d\" font-family=\"monospace\" font-size=\"26\" text-anchor=\"start\">FORM / 03</text><text x=\"84\" y=\"398\" fill=\"#40283d\" font-family=\"monospace\" font-size=\"24\" text-anchor=\"start\">3 INK PASSES</text><text x=\"639\" y=\"398\" fill=\"#40283d\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"end\">+0 UNITS</text></g>",
  "frames": [
    {
      "title": "Start with registration",
      "note": "Crosses outside the artwork give every screen the same plate position.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#f4dfb4\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M49 52H67M58 43V61\" fill=\"none\" stroke=\"#40283d\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M49 388H67M58 379V397\" fill=\"none\" stroke=\"#40283d\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M653 52H671M662 43V61\" fill=\"none\" stroke=\"#40283d\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M653 388H671M662 379V397\" fill=\"none\" stroke=\"#40283d\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><g transform=\"\" opacity=\"1\"></g><text x=\"84\" y=\"88\" fill=\"#40283d\" font-family=\"monospace\" font-size=\"26\" text-anchor=\"start\">FORM / 03</text><text x=\"84\" y=\"398\" fill=\"#40283d\" font-family=\"monospace\" font-size=\"24\" text-anchor=\"start\">0 INK PASSES</text><text x=\"639\" y=\"398\" fill=\"#40283d\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"end\">+0 UNITS</text></g>"
    },
    {
      "title": "Print the yellow",
      "note": "The circular base sets the largest uninterrupted color area.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#f4dfb4\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M49 52H67M58 43V61\" fill=\"none\" stroke=\"#40283d\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M49 388H67M58 379V397\" fill=\"none\" stroke=\"#40283d\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M653 52H671M662 43V61\" fill=\"none\" stroke=\"#40283d\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M653 388H671M662 379V397\" fill=\"none\" stroke=\"#40283d\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><g transform=\"\" opacity=\"1\"><circle cx=\"316\" cy=\"192\" r=\"120\" fill=\"#e4a139\" stroke=\"none\" stroke-width=\"1\"/></g><text x=\"84\" y=\"88\" fill=\"#40283d\" font-family=\"monospace\" font-size=\"26\" text-anchor=\"start\">FORM / 03</text><text x=\"84\" y=\"398\" fill=\"#40283d\" font-family=\"monospace\" font-size=\"24\" text-anchor=\"start\">1 INK PASSES</text><text x=\"639\" y=\"398\" fill=\"#40283d\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"end\">+0 UNITS</text></g>"
    },
    {
      "title": "Add the red",
      "note": "A red triangle gives the poster its second silhouette.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#f4dfb4\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M49 52H67M58 43V61\" fill=\"none\" stroke=\"#40283d\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M49 388H67M58 379V397\" fill=\"none\" stroke=\"#40283d\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M653 52H671M662 43V61\" fill=\"none\" stroke=\"#40283d\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M653 388H671M662 379V397\" fill=\"none\" stroke=\"#40283d\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><g transform=\"\" opacity=\"1\"><circle cx=\"316\" cy=\"192\" r=\"120\" fill=\"#e4a139\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M205 315L391 75L486 315Z\" fill=\"#ac4357\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"84\" y=\"88\" fill=\"#40283d\" font-family=\"monospace\" font-size=\"26\" text-anchor=\"start\">FORM / 03</text><text x=\"84\" y=\"398\" fill=\"#40283d\" font-family=\"monospace\" font-size=\"24\" text-anchor=\"start\">2 INK PASSES</text><text x=\"639\" y=\"398\" fill=\"#40283d\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"end\">+0 UNITS</text></g>"
    },
    {
      "title": "Overprint the blue",
      "note": "The blue diagonal must meet the triangle at its intended edge; a shift leaves the mismatch visible.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#f4dfb4\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M49 52H67M58 43V61\" fill=\"none\" stroke=\"#40283d\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M49 388H67M58 379V397\" fill=\"none\" stroke=\"#40283d\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M653 52H671M662 43V61\" fill=\"none\" stroke=\"#40283d\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M653 388H671M662 379V397\" fill=\"none\" stroke=\"#40283d\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><g transform=\"\" opacity=\"1\"><circle cx=\"316\" cy=\"192\" r=\"120\" fill=\"#e4a139\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M205 315L391 75L486 315Z\" fill=\"#ac4357\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><g transform=\"translate(0 0)\" opacity=\"1\"><path d=\"M270 315L435 102L469 102L302 315Z\" fill=\"#36596d\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M235 313L492 313\" fill=\"none\" stroke=\"#36596d\" stroke-width=\"12\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g></g><text x=\"84\" y=\"88\" fill=\"#40283d\" font-family=\"monospace\" font-size=\"26\" text-anchor=\"start\">FORM / 03</text><text x=\"84\" y=\"398\" fill=\"#40283d\" font-family=\"monospace\" font-size=\"24\" text-anchor=\"start\">3 INK PASSES</text><text x=\"639\" y=\"398\" fill=\"#40283d\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"end\">+0 UNITS</text></g>"
    }
  ],
  "demoTitle": "Move the last pass",
  "demoIntro": "Compare what happens when only the blue pass moves.",
  "control": "Registration",
  "options": [
    {
      "title": "Aligned",
      "note": "Three passes share one plate origin.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#f4dfb4\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M49 52H67M58 43V61\" fill=\"none\" stroke=\"#40283d\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M49 388H67M58 379V397\" fill=\"none\" stroke=\"#40283d\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M653 52H671M662 43V61\" fill=\"none\" stroke=\"#40283d\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M653 388H671M662 379V397\" fill=\"none\" stroke=\"#40283d\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><g transform=\"\" opacity=\"1\"><circle cx=\"316\" cy=\"192\" r=\"120\" fill=\"#e4a139\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M205 315L391 75L486 315Z\" fill=\"#ac4357\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><g transform=\"translate(0 0)\" opacity=\"1\"><path d=\"M270 315L435 102L469 102L302 315Z\" fill=\"#36596d\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M235 313L492 313\" fill=\"none\" stroke=\"#36596d\" stroke-width=\"12\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g></g><text x=\"84\" y=\"88\" fill=\"#40283d\" font-family=\"monospace\" font-size=\"26\" text-anchor=\"start\">FORM / 03</text><text x=\"84\" y=\"398\" fill=\"#40283d\" font-family=\"monospace\" font-size=\"24\" text-anchor=\"start\">3 INK PASSES</text><text x=\"639\" y=\"398\" fill=\"#40283d\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"end\">+0 UNITS</text></g>"
    },
    {
      "title": "Shifted blue",
      "note": "The blue mark is 19 diagram units to the right.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#f4dfb4\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M49 52H67M58 43V61\" fill=\"none\" stroke=\"#40283d\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M49 388H67M58 379V397\" fill=\"none\" stroke=\"#40283d\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M653 52H671M662 43V61\" fill=\"none\" stroke=\"#40283d\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M653 388H671M662 379V397\" fill=\"none\" stroke=\"#40283d\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><g transform=\"\" opacity=\"1\"><circle cx=\"316\" cy=\"192\" r=\"120\" fill=\"#e4a139\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M205 315L391 75L486 315Z\" fill=\"#ac4357\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><g transform=\"translate(19 0)\" opacity=\"1\"><path d=\"M270 315L435 102L469 102L302 315Z\" fill=\"#36596d\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M235 313L492 313\" fill=\"none\" stroke=\"#36596d\" stroke-width=\"12\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g></g><text x=\"84\" y=\"88\" fill=\"#40283d\" font-family=\"monospace\" font-size=\"26\" text-anchor=\"start\">FORM / 03</text><text x=\"84\" y=\"398\" fill=\"#40283d\" font-family=\"monospace\" font-size=\"24\" text-anchor=\"start\">3 INK PASSES</text><text x=\"639\" y=\"398\" fill=\"#40283d\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"end\">+19 UNITS</text></g>"
    },
    {
      "title": "Blue removed",
      "note": "Inspect the two lower passes without the edge overlay.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#f4dfb4\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M49 52H67M58 43V61\" fill=\"none\" stroke=\"#40283d\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M49 388H67M58 379V397\" fill=\"none\" stroke=\"#40283d\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M653 52H671M662 43V61\" fill=\"none\" stroke=\"#40283d\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M653 388H671M662 379V397\" fill=\"none\" stroke=\"#40283d\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><g transform=\"\" opacity=\"1\"><circle cx=\"316\" cy=\"192\" r=\"120\" fill=\"#e4a139\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M205 315L391 75L486 315Z\" fill=\"#ac4357\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"84\" y=\"88\" fill=\"#40283d\" font-family=\"monospace\" font-size=\"26\" text-anchor=\"start\">FORM / 03</text><text x=\"84\" y=\"398\" fill=\"#40283d\" font-family=\"monospace\" font-size=\"24\" text-anchor=\"start\">2 INK PASSES</text><text x=\"639\" y=\"398\" fill=\"#40283d\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"end\">+0 UNITS</text></g>"
    }
  ],
  "sources": [],
  "method": "Flat-color SVG approximations; actual overprint colors depend on the ink, paper, and transparency.",
  "audio": null,
  "table": null,
  "lab": null,
  "category": "Print & Typography",
  "volume": "05",
  "issue": "01"
};
```

## File: `tests/behavior.json`
SHA-256: `f3bbfee8d974dc5fe9ce49ee7c3c21ea21cd12d9b18d4dd31e2cbbfafcb84130`

```json
{
  "frames": [
    "Start with registration",
    "Print the yellow",
    "Add the red",
    "Overprint the blue"
  ],
  "options": [
    "Aligned",
    "Shifted blue",
    "Blue removed"
  ]
}
```

## File: `index.html`
SHA-256: `7d0f0f4054620dceea0ed5eddf6797e641b8c924795b38073b7351b25e071713`

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#f5e5c6" />
  <meta name="description" content="A registration error can make the third color look like an entirely new shape." />
  <title>Three Inks, One Poster — Scroll / Studies</title>
</head>
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>
</html>
```

## File: `package.json`
SHA-256: `bd1a28dda9b3b5d3c6c70ffe325d7c760880a1a9f3f014a5d1292451e70acb60`

```json
{
  "name": "scroll-studies-three-inks-one-poster",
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
SHA-256: `6ac05e4199388adef0731877f877bcb7ac18b1cbc75b24e77688669123ec1de7`

```json
{
  "name": "scroll-studies-three-inks-one-poster",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "scroll-studies-three-inks-one-poster",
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
SHA-256: `a043ed6e0f096b3e0e5382cee1331abbcf6831ea306ce655fe103e0ce32bd708`

```base64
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
```

## File: `reference/1440x900-scene.png`
SHA-256: `bd378eb6bddc9a6bc61d1e3a621c7f972e421ebadcf17c38bf38bb1646080e59`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdDXyT9b3//2/bJC0k
tKSFRkuLNoi00yDQurXetG6ADtgB9IjniNuZ7hx156A7c+7o/M2bs+n+3pw53bzZlG3g2cQNOApM
y5SitIIt2EJtuOkNTaEJhYQ2aUtCm/v/1RaQm7ZJS++u9PV85AFpciXXTZMm3/f1/X6+Cmf9+wIA
AAAAAEDOogUAAAAAAIDMEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAA
AACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAA
ZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj
4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgA
AAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAA
AAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAA
yB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJH
wAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAA
AAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAA
AABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAA
kD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSP
gAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AA
AAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAA
AACA7BFwAAAAAAAA2SPgAABAAAAAQO4IOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAA
AGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZ
I+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4
AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAA
AAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAA
AMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACy
R8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFw
AAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAA
AAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAA
AJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABk
j4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPg
AAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAA
AAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAA
ACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADI
HgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfA
AQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAA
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
ydseXVs0ORjs94ToGGsatg1kPDUADDVZ9u08caKjpDT0oPfnXlge8hRxj3xe/53/9Ov29r7Opbe1
tu/aZcrJnd79Y4wi+luLs6T8QvTJ7fb94ufvfe9fb7r1H7963l1SI+oXT79bseeiig7cfLPhz/9b
LB2fvhfbvbv+Rz/836efuWPS5PPnftu186DUxpa2U4yoSy8N/YV1586D9/zL6zffcs2lKRMnJcXH
xp3zYlYoFVLqJEaTf/lu3uM//Wvfy+zaWff0z/7vO/+Sl65PFuEpLzOVfFbz2Wc1I9unaQCu/do0
6Xe0f/+RPpbx+vxPPbHuzuXXLV56rQjPcVvb9k+rpCRx396+hvxEzJsFGOOi4yb6XTaBQREQtcWT
3C4G/iA0So0CGJ1k+RlWXHTA7wv0vczEieOvCqPwZ48Uypjrb8iQzof3vdi2j/eeCTgk31xwzZo/
bw9ZJ1I6P/+H33/yzpodl18++ZJLJyYmaswNzY1HHdK/4qIpVYpFi2b/5S8lIZeUVnf3v/w2JUV7
aYr2sqmTnK6Oo40Os7m5pWVUFLYIc+4Mp9P97v/t6vGupCTNW39eIUaTWXMun3nNZZWhCmdKGYd0
yb1u+rf+YU5KSuLk5PPb1a2tJ2uqG+sOWk0mW8WeQydPyqYby4W+e0/+o/+1pu9lpAzizTc+Xr9u
5+135MycOTVlSuKF5TNMddbammN1Jmtt9dEw+0BFzJsFGONixid5B+HzE50a9iS0WZmYBmHpLjV6
xZLQnTEBYDjJMuD4JIzxKfk3fSUqauAdLG+4cUbIgKOk9KDU9DpTKFGjiVt+1/WrVxWJMEiNUunE
dd/nrgdm6T9+9e9//yLMpldjo0O6lJeFNb3LcJLyqenTL7mY0Tqj04P/+c2HHlztdIWem6Pks1rp
0n39kksSpLzmhLPDeaJDynQiabIVKclacuu1G9/7POSSdrvrzd9t7b4uvekuvVQrZYVOZ8eJE+0D
nqI1Mt4swBgXPT70nNMIh8Mc17gvQQBh6ww4Fs8UUQxoAjCKyK8Gx9GjLVUHQo/JvzEvQ1yEOXMu
12hi+17G7wsUFx04+5bb/vFa/TSdGFFSzvLAf35TyN/8W2aKiHPppROf+O9/jFH073137Fjrvn1H
Gg43S438yJtK9l//7aY5c9L79RApWKyp6eypIf01GHC6ISLozQKMZdHjCDgGgdsZU7edI4n+odQo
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
AAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAABkz2hseH9TudvtFQAAACOkuuro
pg2fu5wdAiNEIQAAkLlf/Pxdp9OtTdRcf8MMAQAAMBJefvF9s8WuUCoWLpotMBIIOAAA8hYMBqV0
Q7rSYncKAACAEdLa1i792+JwCYwQhqgAAAAAAADZowcHAADh81kPHNi8wVheZbc5XC6vEOr4dL1O
nz19QX5mhm6wPlV95vfe+cGbjX3WFImd86N7fj4/4dRPVuNj9xYYux+g/9ovn78pQ3PO0s6yD77/
xN4WIZKXfvs390/purOj/JVVTxW0SU+V85N/ezxfc+E6rJ99+NTTFRbpmjLl9mduvXumRgyMp7Xg
8ZWvG/3n3azUJqbqk/T69Lz5mVlpcX08gfPAth//aKel6/rEvFtfeexKrehzhXZradHekvLGepPV
4vALZexEbYIuLVE/U5+XP92g63FdPmvlgc1baqtNVpOpzdW5efE6XUJqasqc3MzcbJ1WFXqPzpea
/exLcw2ai1gRAAAIGwEHAADh8Vg3PrduZcm5/U5dbfVG6VK7ddXW9HlzH7rfoB9oCDBoTAe2VuVk
ZMeJi+Mo2/rMc93pRvLiJy8i3eid12GvL5cutVvXfZScm//QAzmGxB4X9FmM9ZbTP7QYD1TZr8xN
7O1ZfeYtH/7ilb2Ws/Mhr7vFZpMu1eVVm7dk//KluecFQMLesPq5TeuNrnM3r80iXarMpYUVpWfH
SRdj2FYEAMDYQ8ABAEB4nK6qqu52qTrdkKbPSDFMS1B5WqvK9m4utnmFu76w4DGH+OWThrSLPQOv
0OXf/Oy0U7PCeBymNS/urO7sLZL+3R9lZ2i6P7tjJqaqe3l4W8mW+uXZmVoxcI7KbU/+vKze25lu
LHhy2X3Zg5VuqHPuu3nBtDjpCHk8HQ6rvbq8trikUTqstpKiJ50xLz5zrf7Co+dpNpbYuh4dq3S5
vY7GUpMzN7HnTXJ89uFTv9rbvXR6XmbezGSdVuGxWo3Gxuoqs8XR02Oc1nXPvbve2FnJRZmanpeb
PmNagla4LFWNxqoGY1WbN7w96unOhHTNYK0IAACEQMABAEC4NLq0BffkL8+fcvYggrz51y6bL8UB
O6U4wFW+fVPV9BUzL7b3hCpRl3Gmh4LdtVlaXWfAodZn6A2JoR/eUrKnxDx9YdoAP+WdlaXPPN65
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
AAAAwhM4AAAAgPAEDgAAACA8gQMAAAAIT+AAAAAAwhM4AAAAgPAEDgAAACA8gQMAAAAIT+AAAAAA
whM4AAAAgPAEDgAAACA8gQMAAAAIT+AAAAAAwhM4AAAAgPAEDgAAACA8gQMAAAAIT+AAAAAAwhM4
AAAAgPAEDgAAACA8gQMAAAAIT+AAAAAAwhM4AAAAgPAEDgAAACA8gQMAAAAIT+AAAAAAwhM4AAAA
gPAEDgAAACA8gQMAAAAIT+AAAAAAwhM4AAAAgPAEDgAAACA8gQMAAAAIT+AAAAAAwhM4AAAAgPAE
DgAAACA8gQMAAAAIT+AAAAAAwhM4AAAAgPAEDgAAACA8gQMAAAAIT+AAAAAAwhM4AAAAgPAEDgAA
ACA8gQMAAAAIT+AAAAAAwhM4AAAAgPAEDgAAACA8gQMAAAAIT+AAAAAAwhM4AAAAgPAEDgAAACA8
gQMAAAAIT+AAAAAAwhM4AAAAgPAEDgAAACA8gQMAAAAIT+AAAAAAwhM4AAAAgPAEDgAAACA8gQMA
AAAIT+AAAAAAwhM4AAAAgPAEDgAAACA8gQMAAAAIT+AAAAAAwhM4AAAAgPAEDgAAACA8gQMAAAAI
T+AAAAAAwhM4AAAAgPAEDgAAACA8gQMAAAAIT+AAAAAAwhM4AAAAgPAEDgAAACA8gQMAAAAIT+AA
AAAAwhM4AAAAgPAEDgAAACA8gQMAAAAIT+AAAAAAwhM4AAAAgPAEDgAAACA8gQMAAAAIT+AAAAAA
whM4AAAAgPAEDgAAACA8gQMAAAAIT+AAAAAAwhM4AAAAgPAEDgAAACA8gQMAAAAIT+AAAAAAwhM4
AAAAgPAEDgAAACA8gQMAAAAIT+AAAAAAwhM4AAAAgPAEDgAAACA8gQMAAAAIT+AAAAAAwhM4AAAA
gPAEDgAAACA8gQMAAAAIT+AAAAAAwhM4AAAAgPAEDgAAACA8gQMAAAAIT+AAAAAAwhM4AAAAgPAE
DgAAACA8gQMAAAAIT+AAAAAAwhM4AAAAgPAEDgAAACA8gQMAAAAIT+AAAAAAwhM4AAAAgPAEDgAA
ACA8gQMAAAAIT+AAAAAAwhM4AAAAgPAEDgAAACA8gQMAAAAIT+AAAAAAwhM4AAAAgPAEDgAAACA8
gQMAAAAIT+AAAAAAwhM4AAAAgPAEDgAAACA8gQMAAAAIT+AAAAAAwhM4AAAAgPAEDgAAACA8gQMA
AAAIT+AAAAAAwhM4AAAAgPAEDgAAACA8gQMAAAAIT+AAAAAAwhM4AAAAgPAEDgAAACA8gQMAAAAI
T+AAAAAAwhM4AAAAgPAEDgAAACA8gQMAAAAIT+AAAAAAwhM4AAAAgPAEDgAAACA8gQMAAAAIT+AA
AAAAwhM4AAAAgPAEDgAAACA8gQMAAAAIT+AAAAAAwhM4AAAAgPAEDgAAACA8gQMAAAAI7z8AAAD/
/4U/F4IAAAAGSURBVAMADGwHNNOMhOAAAAAASUVORK5CYII=
```

## File: `reference/390x844-demo.png`
SHA-256: `a398e4d4a946dec55d2cdcdd55181669a31b3445bee5c26689d286616cd1c525`

```base64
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
KsTQrV4Wo1WdOdW5edJ+Yuhfl4zt6BQeE+UefujCpxY73IOSU2X5E8OoRkdcyJ/mi5WYdY9urqwu
aXRzetTCoqMamCy+Aow3NdBU/TaekSwO4JFe8yP/3HF8svAJMyd7i659/OlNs1Rqzjwln+HbY7f1
tln5owMMlVtdw0/UmphH0ki+yDHEz+pqvMu4P380PqQtcnRXvum0KVCj7G6dVmhszGitu3b9jMxi
bub40L8u69iYuHdE4J89HD7fdMW8peN2GrUxJ0fy0ePCWZHLXoth4XiX58c6sMZ6Ok8YL2B+8uNJ
szVsliluNbcdyVql1iKRRO6zJ/I71tyBj1PbYIz76JAIryTqMkil1oFpKCZ7+3EMJ7YaBoYsKqos
R/sQv0HqvY3xZn0Yuai95SVyimu4Y9b60xb7VPO1ios1brPdjXudg2DZ1jdYrM7tFTif4039+Qkn
B3L+seEXsx3vwa1CVUOsg2E7kLo6i+NhVEj8uAkdjT4sGycWw0noQC0kZuZ4qhH9FjnK9Bp18rYo
vDMdZ8S7BbR/pyycxXJAY5BDQNDY2W+31t1WNds/+Z7tg33FzcFx2nj2xY7Do6bq/DV77LLZ92Qv
mBZI7Z691Qq0Mnl+p4oJ5jh7jpvF0Y4zJsz0D798Jc/iWZZTJgAAEABJREFU/FqbJ9NNcKAKF6yA
KQL7a2ZF1mZlZlHz5Jfb2/yUyk61Nqave4ipeauh4aJl+QsxBTMmdi4vOPiKp3ncPFz56BmSKnbV
u48RDsEVq87YM5JeDHnUCMwIiRd7ZRfeMD/4mpsbTA8JXUmuyrKExAx/WdgpOnE+9RnZeefMcq1R
RW3MSP4g/OqQZdZQSzRojdfdtMr6JmWDKZTJW53OP41NNxpbJxgvWuGWVzTJGnm+zH1Mt02wOGOs
3/D9RpIf9eJsi9XAvWe+OO1yznmLCyZNeaXNM9xNe50Ny+wCtNZQOKI2QrNSrm0gjduB1Haq+5M1
DUoSGaPZhmXREnG/JLe+zlfo1N1mMJz2Oh4wMYtJqPpmaVM4n9PdfDZO7o9//hkEg94JAPd6eax7
xq+32x7ev3joF2R2QAgnigP6uDrV2iBTdW6XETkHdG0Ot+eFe4zMKzIva9y/cV1HBBkuZDp4UBFT
bXaB/wFVd1NGcUyHYh0VH51OO1Partlp65W3OpVgm+sPf55+AnVZz065STaV1JOvDkMkicbGeFjs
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
gg==
```

## File: `reference/README.md`
SHA-256: `36d56aeebe7ea00e6b4af04b381dc1049ee7553ba356136de8c72ce7473c7313`

```markdown
# Three Inks, One Poster — screenshot references

Headless Chromium 159.0.8154.6 on Linux; device scale 1, en-US, light color scheme.

- `1440x900-hero.png`: desktop opening.
- `1440x900-scene.png`: desktop plate 03 at 62% progress.
- `390x844-demo.png`: mobile activity with its second comparison selected.
```
