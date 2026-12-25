# Across the Span — Website rebuild prompt

**Scroll / Studies · Vol. 10.03 · Cities & Infrastructure**

Rebuild this finished editorial site in an empty directory. Build an illustrated span, then move a point load and compare the two support reactions.

## Scroll direction

Desktop: a pinned four-plate scene begins at the top of the scroll rail. Each quarter introduces a new plate; the final portion of each interval crossfades to its successor. Scrolling upward reverses the sequence. At widths below 960 px, heights below 680 px, or with reduced motion, the same illustrated steps open in normal document flow. The interactive activity works in both layouts.

1. **Place the supports** — The supports give the bridge places to transfer weight to its foundation.
2. **Add the deck** — The deck carries the traffic surface. Its load needs a path into the supporting structure.
3. **Show the truss** — Connected triangles allow loads to travel through members in tension or compression.
4. **Move a load** — A point load nearer one end produces a larger vertical reaction at that end in a simple static model.

## Interactive activity: Slide the load

Inspect the assembly, then use the static reaction calculator. The controls expose Supports, Truss, Loaded span. Keep the accompanying text readout in sync with the illustration.

## Rebuild and verify

1. Use `python3 tools/rebuild.py stories/cities-infrastructure/across-the-span/website-prompt.md ./rebuilds/across-the-span` from the collection root, or create the files from the fenced blocks below. Copy the text exactly; decode `base64` blocks into raw bytes. Every block carries a SHA-256. No runtime asset download is required.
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
SHA-256: `8e5bf6f75b1f129042d8d25dabb035c06c27d3f01f34458342703d0caff19ef3`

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
  --paper: #e8ebdf;
  --ink: #233b47;
  --accent: #81462e;
  --wash: #ccdad4;
  --mat: #233b47;
  --light: #fff0cf;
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
SHA-256: `36420aa260588c9cbed3f79c275fdd2e7028a48013dea3b986cd4735dbd8eb19`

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
  "title": "Across the Span",
  "deck": "Build an illustrated span, then move a point load and compare the two support reactions.",
  "layout": "feature",
  "visual": "Follow a bridge from support to load",
  "cover": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#233b47\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M61 28L61 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M94 28L94 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M127 28L127 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M160 28L160 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M193 28L193 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M226 28L226 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M259 28L259 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M292 28L292 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M325 28L325 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M358 28L358 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M391 28L391 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M424 28L424 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M457 28L457 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M490 28L490 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M523 28L523 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M556 28L556 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M589 28L589 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M622 28L622 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M655 28L655 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M688 28L688 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 61L692 61\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 94L692 94\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 127L692 127\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 160L692 160\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 193L692 193\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 226L692 226\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 259L692 259\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 292L692 292\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 325L692 325\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 358L692 358\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 391L692 391\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M0 327H720V440H0Z\" fill=\"#34636a\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"92\" y=\"241\" width=\"50\" height=\"122\" rx=\"0\" fill=\"#898479\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"581\" y=\"241\" width=\"50\" height=\"122\" rx=\"0\" fill=\"#898479\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M111 243L605 243\" fill=\"none\" stroke=\"#f0d4a6\" stroke-width=\"13\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M113 245L185 137H533L604 245M113 245L185 137L251 245L323 137L394 245L465 137L534 245L604 245\" fill=\"none\" stroke=\"#d49161\" stroke-width=\"7\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M313 52V111M298 98L313 111L328 98\" fill=\"none\" stroke=\"#fff2a6\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"313\" y=\"39\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"middle\">LOAD</text><path d=\"M118 298V253M605 298V253\" fill=\"none\" stroke=\"#fff2a6\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"5 4\"/><text x=\"40\" y=\"410\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"start\">LOAD + REACTIONS</text></g>",
  "frames": [
    {
      "title": "Place the supports",
      "note": "The supports give the bridge places to transfer weight to its foundation.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#233b47\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M61 28L61 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M94 28L94 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M127 28L127 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M160 28L160 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M193 28L193 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M226 28L226 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M259 28L259 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M292 28L292 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M325 28L325 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M358 28L358 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M391 28L391 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M424 28L424 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M457 28L457 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M490 28L490 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M523 28L523 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M556 28L556 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M589 28L589 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M622 28L622 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M655 28L655 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M688 28L688 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 61L692 61\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 94L692 94\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 127L692 127\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 160L692 160\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 193L692 193\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 226L692 226\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 259L692 259\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 292L692 292\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 325L692 325\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 358L692 358\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 391L692 391\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M0 327H720V440H0Z\" fill=\"#34636a\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"92\" y=\"241\" width=\"50\" height=\"122\" rx=\"0\" fill=\"#898479\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"581\" y=\"241\" width=\"50\" height=\"122\" rx=\"0\" fill=\"#898479\" stroke=\"none\" stroke-width=\"1\"/><text x=\"40\" y=\"410\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"start\">SUPPORTS</text></g>"
    },
    {
      "title": "Add the deck",
      "note": "The deck carries the traffic surface. Its load needs a path into the supporting structure.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#233b47\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M61 28L61 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M94 28L94 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M127 28L127 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M160 28L160 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M193 28L193 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M226 28L226 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M259 28L259 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M292 28L292 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M325 28L325 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M358 28L358 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M391 28L391 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M424 28L424 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M457 28L457 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M490 28L490 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M523 28L523 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M556 28L556 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M589 28L589 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M622 28L622 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M655 28L655 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M688 28L688 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 61L692 61\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 94L692 94\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 127L692 127\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 160L692 160\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 193L692 193\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 226L692 226\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 259L692 259\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 292L692 292\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 325L692 325\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 358L692 358\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 391L692 391\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M0 327H720V440H0Z\" fill=\"#34636a\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"92\" y=\"241\" width=\"50\" height=\"122\" rx=\"0\" fill=\"#898479\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"581\" y=\"241\" width=\"50\" height=\"122\" rx=\"0\" fill=\"#898479\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M111 243L605 243\" fill=\"none\" stroke=\"#f0d4a6\" stroke-width=\"13\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"40\" y=\"410\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"start\">DECK</text></g>"
    },
    {
      "title": "Show the truss",
      "note": "Connected triangles allow loads to travel through members in tension or compression.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#233b47\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M61 28L61 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M94 28L94 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M127 28L127 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M160 28L160 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M193 28L193 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M226 28L226 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M259 28L259 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M292 28L292 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M325 28L325 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M358 28L358 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M391 28L391 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M424 28L424 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M457 28L457 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M490 28L490 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M523 28L523 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M556 28L556 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M589 28L589 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M622 28L622 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M655 28L655 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M688 28L688 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 61L692 61\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 94L692 94\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 127L692 127\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 160L692 160\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 193L692 193\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 226L692 226\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 259L692 259\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 292L692 292\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 325L692 325\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 358L692 358\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 391L692 391\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M0 327H720V440H0Z\" fill=\"#34636a\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"92\" y=\"241\" width=\"50\" height=\"122\" rx=\"0\" fill=\"#898479\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"581\" y=\"241\" width=\"50\" height=\"122\" rx=\"0\" fill=\"#898479\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M111 243L605 243\" fill=\"none\" stroke=\"#f0d4a6\" stroke-width=\"13\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M113 245L185 137H533L604 245M113 245L185 137L251 245L323 137L394 245L465 137L534 245L604 245\" fill=\"none\" stroke=\"#d49161\" stroke-width=\"7\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"40\" y=\"410\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"start\">TRUSS</text></g>"
    },
    {
      "title": "Move a load",
      "note": "A point load nearer one end produces a larger vertical reaction at that end in a simple static model.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#233b47\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M61 28L61 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M94 28L94 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M127 28L127 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M160 28L160 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M193 28L193 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M226 28L226 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M259 28L259 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M292 28L292 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M325 28L325 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M358 28L358 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M391 28L391 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M424 28L424 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M457 28L457 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M490 28L490 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M523 28L523 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M556 28L556 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M589 28L589 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M622 28L622 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M655 28L655 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M688 28L688 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 61L692 61\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 94L692 94\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 127L692 127\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 160L692 160\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 193L692 193\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 226L692 226\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 259L692 259\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 292L692 292\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 325L692 325\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 358L692 358\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 391L692 391\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M0 327H720V440H0Z\" fill=\"#34636a\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"92\" y=\"241\" width=\"50\" height=\"122\" rx=\"0\" fill=\"#898479\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"581\" y=\"241\" width=\"50\" height=\"122\" rx=\"0\" fill=\"#898479\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M111 243L605 243\" fill=\"none\" stroke=\"#f0d4a6\" stroke-width=\"13\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M113 245L185 137H533L604 245M113 245L185 137L251 245L323 137L394 245L465 137L534 245L604 245\" fill=\"none\" stroke=\"#d49161\" stroke-width=\"7\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M313 52V111M298 98L313 111L328 98\" fill=\"none\" stroke=\"#fff2a6\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"313\" y=\"39\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"middle\">LOAD</text><path d=\"M118 298V253M605 298V253\" fill=\"none\" stroke=\"#fff2a6\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"5 4\"/><text x=\"40\" y=\"410\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"start\">LOAD + REACTIONS</text></g>"
    }
  ],
  "demoTitle": "Slide the load",
  "demoIntro": "Inspect the assembly, then use the static reaction calculator.",
  "control": "Assembly view",
  "options": [
    {
      "title": "Supports",
      "note": "Two supports at the span ends.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#233b47\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M61 28L61 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M94 28L94 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M127 28L127 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M160 28L160 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M193 28L193 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M226 28L226 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M259 28L259 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M292 28L292 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M325 28L325 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M358 28L358 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M391 28L391 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M424 28L424 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M457 28L457 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M490 28L490 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M523 28L523 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M556 28L556 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M589 28L589 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M622 28L622 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M655 28L655 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M688 28L688 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 61L692 61\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 94L692 94\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 127L692 127\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 160L692 160\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 193L692 193\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 226L692 226\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 259L692 259\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 292L692 292\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 325L692 325\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 358L692 358\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 391L692 391\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M0 327H720V440H0Z\" fill=\"#34636a\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"92\" y=\"241\" width=\"50\" height=\"122\" rx=\"0\" fill=\"#898479\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"581\" y=\"241\" width=\"50\" height=\"122\" rx=\"0\" fill=\"#898479\" stroke=\"none\" stroke-width=\"1\"/><text x=\"40\" y=\"410\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"start\">SUPPORTS</text></g>"
    },
    {
      "title": "Truss",
      "note": "Triangular members connect the deck to the supports.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#233b47\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M61 28L61 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M94 28L94 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M127 28L127 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M160 28L160 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M193 28L193 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M226 28L226 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M259 28L259 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M292 28L292 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M325 28L325 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M358 28L358 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M391 28L391 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M424 28L424 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M457 28L457 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M490 28L490 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M523 28L523 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M556 28L556 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M589 28L589 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M622 28L622 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M655 28L655 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M688 28L688 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 61L692 61\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 94L692 94\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 127L692 127\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 160L692 160\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 193L692 193\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 226L692 226\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 259L692 259\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 292L692 292\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 325L692 325\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 358L692 358\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 391L692 391\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M0 327H720V440H0Z\" fill=\"#34636a\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"92\" y=\"241\" width=\"50\" height=\"122\" rx=\"0\" fill=\"#898479\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"581\" y=\"241\" width=\"50\" height=\"122\" rx=\"0\" fill=\"#898479\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M111 243L605 243\" fill=\"none\" stroke=\"#f0d4a6\" stroke-width=\"13\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M113 245L185 137H533L604 245M113 245L185 137L251 245L323 137L394 245L465 137L534 245L604 245\" fill=\"none\" stroke=\"#d49161\" stroke-width=\"7\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"40\" y=\"410\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"start\">TRUSS</text></g>"
    },
    {
      "title": "Loaded span",
      "note": "The arrows distinguish an applied load and support reactions.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#233b47\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M61 28L61 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M94 28L94 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M127 28L127 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M160 28L160 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M193 28L193 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M226 28L226 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M259 28L259 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M292 28L292 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M325 28L325 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M358 28L358 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M391 28L391 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M424 28L424 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M457 28L457 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M490 28L490 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M523 28L523 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M556 28L556 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M589 28L589 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M622 28L622 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M655 28L655 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M688 28L688 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 61L692 61\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 94L692 94\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 127L692 127\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 160L692 160\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 193L692 193\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 226L692 226\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 259L692 259\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 292L692 292\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 325L692 325\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 358L692 358\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 391L692 391\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M0 327H720V440H0Z\" fill=\"#34636a\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"92\" y=\"241\" width=\"50\" height=\"122\" rx=\"0\" fill=\"#898479\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"581\" y=\"241\" width=\"50\" height=\"122\" rx=\"0\" fill=\"#898479\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M111 243L605 243\" fill=\"none\" stroke=\"#f0d4a6\" stroke-width=\"13\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M113 245L185 137H533L604 245M113 245L185 137L251 245L323 137L394 245L465 137L534 245L604 245\" fill=\"none\" stroke=\"#d49161\" stroke-width=\"7\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M313 52V111M298 98L313 111L328 98\" fill=\"none\" stroke=\"#fff2a6\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"313\" y=\"39\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"middle\">LOAD</text><path d=\"M118 298V253M605 298V253\" fill=\"none\" stroke=\"#fff2a6\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"5 4\"/><text x=\"40\" y=\"410\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"start\">LOAD + REACTIONS</text></g>"
    }
  ],
  "sources": [],
  "method": "Conceptual two-support reaction model, independent of the stylized truss. No individual member forces, sizing, or design approval.",
  "audio": null,
  "table": null,
  "lab": {
    "kind": "beam",
    "dials": [
      {
        "label": "Load position",
        "min": 0,
        "max": 100,
        "step": 5,
        "start": 35,
        "unit": "%"
      },
      {
        "label": "Point load",
        "min": 10,
        "max": 100,
        "step": 5,
        "start": 40,
        "unit": " kN"
      }
    ]
  },
  "category": "Cities & Infrastructure",
  "volume": "10",
  "issue": "03"
};
```

## File: `tests/behavior.json`
SHA-256: `de77d81f5661504fcb2b4cb1c916d4a39a301f32dad32201d11725293edfcdd9`

```json
{
  "frames": [
    "Place the supports",
    "Add the deck",
    "Show the truss",
    "Move a load"
  ],
  "options": [
    "Supports",
    "Truss",
    "Loaded span"
  ]
}
```

## File: `index.html`
SHA-256: `a8b5516dd4fc5d1b49832d5a62f410e93f4af6b9de04fc7cbe4a07977cb9513e`

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#e8ebdf" />
  <meta name="description" content="Build an illustrated span, then move a point load and compare the two support reactions." />
  <title>Across the Span — Scroll / Studies</title>
</head>
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>
</html>
```

## File: `package.json`
SHA-256: `139abeced835d7090174e526a387e8186b5aa7e7e73a5e782c0677bd968278d4`

```json
{
  "name": "scroll-studies-across-the-span",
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
SHA-256: `3f42e1d1a8c8827045c01b0750b5653a97f8de5e69edd65bb32ef0839d789ced`

```json
{
  "name": "scroll-studies-across-the-span",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "scroll-studies-across-the-span",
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
SHA-256: `d17db4cdfcd8d47bc0e094a527bc85d137d24e76bda90410fc38fcc0cc78f4f2`

```base64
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
AACA9xBwAAAAAAAAAADvIeAAAAAAAAAAAN5DwAEAAAAAAAAAvIeAAwAAAAAAAAB4DwEHAAAAAAAA
APAeAg4AAAAAAAAA4D0EHAAAAAAAAADAewg4AAAAAAAAAID3EHAAAAAAAAAAAO8h4AAAAAAAAAAA
3kPAAQAAAAAAAAC8h4ADAAAAAAAAAHgPAQcAAAAAAAAA8B4CDgAAAAAAAADgPQQcAAAAAAAAAMB7
CDgAAAAAAAAAgPcQcAAAAAAAAAAA7yHgAAAAAAAAAADeQ8ABAAAAAAAAALyHgAMAAAAAAAAAeA8B
BwAAAAAAAADwHgIOAAAAAAAAAOA9BBwAAAAAAAAAwHsIOAAAAAAAAACA9xBwAAAAAAAAAADvIeAA
AAAAAAAAAN5DwAEAAAAAAAAAvIeAAwAAAAAAAAB4DwEHAAAAAAAAAPAeAg4AAAAAAAAA4D0EHAAA
AAAAAADAewg4AAAAAAAAAID3EHAAAAAAAAAAAO8h4AAAAAAAAAAA3kPAAQAAAAAAAAC8h4ADAAAA
AAAAAHgPAQcAAAAAAAAA8B4CDgAAAAAAAADgPQQcAAAAAAAAAMB7CDgAAAAAAAAAgPcQcAAAAAAA
AAAA7yHgAAAAAAAAAADeQ8ABAAAAAAAAALyHgAMAAAAAAAAAeA8BBwAAAAAAAADwHgIOAAAAAAAA
AOA9BBwAAAAAAAAAwHsIOAAAAAAAAACA9xBwAAAAAAAAAADvIeAAAAAAAAAAAN5DwAEAAAAAAAAA
vIeAAwAAAAAAAAB4DwEHAAAAAAAAAPAeAg4AAAAAAAAA4D0EHAAAAAAAAADAewg4AAAAAAAAAID3
EHAAAAAAAAAAAO8h4AAAAAAAAAAA3kPAAQAAAAAAAAC8h4ADAAAAAAAAAHgPAQcAAAAAAAAA8B4C
DgAAAAAAAADgPQQcAAAAAAAAAMB7CDgAAAAAAAAAgPcQcAAAAAAAAAAA7yHgAAAAAAAAAADeQ8AB
AAAAAAAAALyHgAMAAAAAAAAAeA8BBwAAAAAAAADwHgIOAAAAAAAAAOA9BBwAAAAAAAAAwHsIOAAA
AAAAAACA9xBwAAAAAAAAAADvIeAAAAAAAAAAAN5DwAEAAAAAAAAAvIeAAwAAAAAAAAB4DwEHAAAA
AAAAAPAeAg4AAAAAAAAA4D0EHAAAAAAAAADAewg4AAAAAAAAAID3EHAAAAAAAAAAAO8h4AAAAAAA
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
dY/gmRtcqzVfKpDbHyusvIELxGl+dUHOmgVbS2sFrlf+X9MgewQcAAAAMqPUxkzTJXh/4tVKT0ed
3Va4L+/+p/LLRplxYAy0lu1aEqD0xF339mNSmLXpOevVD5LkijLE6HDmyE2QAAAAgJyos9c8/kRa
aM9v7uayw7s2551ssBXvMWenZWnEyCii07LvFc7YNHWwkDGldlbuMoU7QRemFADQz3VylYM/CDgA
AADkTBmRtuBHa8s2b7F0VZ6qa83ShIuR0Rgz1xqF3AVrDXffZxAA8BXXx1UO/iDgAAAAkDllSKw2
Qgin2+Pp7R7hqdy/bUWePXbB+tfX6vtFHp6KN565f1/9tGWbXrkvMXjoZy7B7fzg8KH8ohMWe4sy
XpealnnvMp3wS3ul+dhB83HLqerKmpY2aXsjNZNTZq5euTgzIbTf8qt2P75lpz3m3mfX57iO5e0v
NVurGzxB0TpD7soVuWkRl7/12mp98/4nShqMK956MjPO30Yc/peSpNl66MBrh0+WVzvbPL5dSNCl
zUvPzTLEKZ0Hn3pmi6XD+yrrW3+X+1b3G5TdGyP69muRq3T3/mMWW3WdK2HNi4+v1HmGLZnWU/kP
PV50zvvQWfDE+oKejdHkPLNpg7HnNZ0O28H9xSVWe7nd6dYmpBr1GfMy56fFDoq6Wu0f7nm3pNhi
O+dWTzPq5y9ZvMjvgqotK8zbV2qxO+tcXUKhnpwQa0hNX7RkTlqUwvt3R+nD/7DLEpX+wjOLhflA
flF590liSsvMXZZujOq3JOksOlpcYraV2evqHB1uERSm1RhSF669Lz1Z1fcqp/nVFVuPCdOq19ck
lO8/kG+2ldd0KFUaw7zFG+5LT1KJEfGnDL0aq474sS7nqdL8wx9apNJ2eKJ1U1ONM+dnzcnURYzN
xg/4FJTm7TtmPlXdoNSkmhasWZnpK8lma9Hh16SzyN4ipGVm5WxYeVvSoOPorvvgcGGBtN5T9W1K
TbJxRnZW9iJT7/ngdh7cKp2untQ1T7ywMHbgx6q5+PktG4+2TFv52CvLp/b+qb3CXFxQdKLsVNW5
JsVkoz4tddadWXOM3Yf+0qTTsrDkw2KLvaK6rq5JOm1CorWxpiVL12bpNcOceO1lO7Y8crjZsPrx
rcbqPXuLP7BWnXOHTjMaFi1ZkJMWO/hScPn99frqJ7rfKlKdB/cWHbSeOdfUFaZNMC1bsWHh1O73
+nvm4FpCwAEAACBz7o46R7P03+hITZgIDFfV289v2y7V4VUJpnmGaOGsKNr1SNlMkz81ZFddwRtv
5TukWrE6VhfS1uisa3KeNhdtLLPlbn7kUWPEwFd3VOzPe+iorUEERWvVSkdLg/3EzqfrGp55/NGr
WaNoLt6xbePheunLc6x+hikhQriclfbj+XlOqb63NCEkOWtBjrK0wFwvIvV3ZiR0146i9b7+Mu7e
/dq38yGzvU2ERMfHTJZ2TfhVMr6uNx3vHy4tdwVNNqXP1fpqlQqNSdtTvaw1v/nz50tOe6SH3rAg
rLHaXCT9FL+/bN0L9/WlNk7zmw9vLTnn3f6ZdyYo2qrtrz29zTwv1o8BQzyVRa8+vP1EgxBh8bqM
1Ngw0VxXU124L79NNyMto9/hk3Zn+7MlpxSGNH22zlN3qrxw/65Cc/nWZ1Zl9m5tZ83x13YcrlDF
TI7STNZ1NFQ7Gxz15sO7zBab72UDVux2lL/09Jsl9i6lSh2r6qhzOS2Hdz3k8LyyMTNpJB2Rhi1D
37qO+7Gu9rJ3X964WzqIEqm6HtpmtxVKP/uLczau32CKGLuNv/gpCImODBFNTkvRWz8+VfXCxsza
3S8/b5aiDXW0SjRIy9yft96leGXdrIs901pPFW7e+o65yfs4TLogeJzl5hLpZ09qztafLTRK8YpS
Y8rSh1lOlBcdr8taOGBjpKTM0iIUukVpvbmeq+q97b41SqQdifScs56QfgoOlz/15Kr5CZfLOBqs
h17afVKpjYmOip2maqmraWmosb+/c5vZsurXP033oxC6WssOrH/jRJ1WbzLdltxYZbGUbrd8WLJy
/dblU8P939/Lr8J6eOPeY+Uu73ujFdLZWF24c1uda/0LvlX4c+bgWkPAAQAAIFvu5kq77eC+gj2W
LqHS52TFBqaHuaei6K2dlg6lLmvrk7lzu2/IN0r1tx359q7h362KzfnZlgd0/frOuJ1l+3dt3G0r
eONYzjPZA6s6LeajHtPK9ZuW6711NlfdwR0vbzlaX7D3WM6TI6vWjqFOe+meonqhTX/h2VVz+7VH
aK2uavPex1YkZyxco6ovNte3JcxZvXLIJiQtZrMwrV6/aYm+3ygpw5dMcJR+6T1qt7W03BaRtmTp
oJSns7r0ue1SuhFz57pVa+dN9d0Y9zithVueLzDv27Uzrfc+c+PxHXlSuqHOWPPIUwt7W+4c2rF+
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
y8/q8vceLjD37pEIitZNzV4yJ2fJnLjLvTU0bdmqnzXuev5ofbm5VFq7iHQa5o2w3htl2PDM46nv
HtgtnT9HSyy+55TahNSsBfMXZF2+VunLs+q2bC+y2E8W2k9Kz0xTzclO6R5pwtf7xmxzixiDvq93
iUZnSFYdM7ukBEEfO+h4RUmFuX7yGwV7imwWc73vqZDJpuy1KxdnJlyu51G0cfGG1bHFZdK7Ssze
VgYh0fG6jKzM1ff0PyVC01aufznyref2njjnaalrkt6V8ejqhbEl2388RMDhx6HvEZJ639p1jsPb
3yj1nu2qmNR5s3KWL5g/YNpm/z7ylzMWB9q3JckL176SUJy3t6jEevJ93yHzFrJxZs7yzNysnnzQ
/8tCsPa2Tc9GpO4+sKfEVldjK6yxSWVlSMtYkzXr4rTHmtS7Nq1sf273yXPWY+es3ifcaelzh+5K
FpG55rGXde/slD7+lmOnfU9F62bmrszNTdOMNLv076zANWFc3edjNnT21+BvHv/VuHHjBHwWxIep
lRPEteRwdWuL568CAG5gt90UMiV8rIdvvzJ/+ry9si0wQ9XLx4FfbhDA1dFetmPLI4ebDaufeHlJ
LIMR3kj8PvTuqt2Pb9lpj7n32cfXpvjRCgPAJdCCQ8ac5y90dF1baYLnr18KALixtbgv1LdfW2lC
xwUuzgAA4PpHwCFjx5wdAgBwjTnV4j7VMuwI7wAAABhjzKICAAAAAABkjzE4AADA9Y8xOAAAuO7R
ggMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AA
AAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAA
AACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAA
IHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMge
AQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZCxLwgzL6G5vX53zf
c2LdtiOlrUO/Jiz+G6vunP39aXGThOvU2dP7jpQeON3pHvCSCcb5uTt/MCnYU/XCtnf31lzoeTo8
4efr716u8T1ubz5V87n1U+u+P/zF1iG+HnFpf/vm/dPCe3/tbG8+e/b03v2lB2o6u59J+tayf7tX
Fz74fef/+PbuDX9oubiPYdPv+Le1s6cI1+9ef2NTWfvAfRfK8LjF30v7/vREY4xK+Fax731pFRO+
c/99/3yr6hKb1rz//+5++rT6Hx657/6EQX/q+ujdN9b9vrFnLUGh6bd/+x7TtNkJwa31tWUff/TK
kb9U+gpQGZ+2c/13b1H0f31w+o9WbjeJd3fs/uWnnb5tu/n7d2asujVxijpItLvO1lSVlp34d3N1
bZcAAOAacXvOGgFc1h8KdgoAuIERcIwNzbSMl9Z+K0XhOlVx9neeUGPy7I0zdMbX3/1lWV/9XwSp
Z98aHew536m4OX2Kal9Ny8AIoPmjj6qcIRFxmrjlP5i2/A77r1//r12nO8XXpbP+9G8rXCJErZ+S
mDJj9uaEaOWO/9h3MYURorX69O/Ouvptc6e1un+CE6yfnhgnzrd6VMZb4sI//ouzXzqg1KZsXrv4
+xrxRbW99KNOoY7WT5n5Q9Pp3+bXVpZ99G5LhO9VE+Kmf/PbGnH25J8/avCtt6v5o/ou4XGVmf8U
fjZYqb75jlsnhbdU/fbThlZPp62mN0MJUi++P3fzrRGdzs8++rg9OCbh+9/LSZ9SvO7VD619IVGQ
0WTU/6nE+pXYSBk9Zf3a5ctjRKfT8dHHDa1BqriEaT+8M8j2afWBBgEAAAAAkAUCjrEQpP7O/Ful
dOO3e9566k/e2EIz/Y6da2d/f37Kvk/76tjKmMR0bdDZsj/apn07bXqcxtwyoIFAS+27+w//t7dG
PSHpWwt33vvN//UDQ+mOshG141CGRBmnqNqqa22tF8QIOSs+2pZf3eZ9GJyeu2L7PN0PTdrf7qtt
633BZ5/+adv+vl8HC1GnT4sWZ0+82/7NH06ZZgz5y+8vNnWRAohl3/2+5vxH/5n/syOf9ywhJFQf
fsEtLtjKPvxlWfdTod9bpfu2puuTP/zul5/0T3baS39fUipEWNJt+umTptT/+ZW3P67sV3RhU9JW
SenG2eJ1Oz4sk4orKGrZg3dvnDH7h9PLnypr731VV3DCtMVT/mT9dFBmJKUqad+PEWePvr0mv9p5
8cn4aPF1taABAAAAAFw5xuAYA8rouO9MmSic9t9+2tMow3m2/HfVIjjmm9/RTuh91YS4KdP0Ctcn
H5/9XU3nTVIEoL7U8i5UfvKnvWe7gqfMXBwfLEYifMrszQ/+7f+aHqwUV6LT9ulnX0gxTXy0xu8E
LEybOFuKCc6e/v2nDrc6MT2hb8vDpsxclqzqrP7413/4vC8ffpTWVgAAEABJREFU6Wi3OQZ14Rmd
YP2tuimiy/bR6Z4sqaux9E9VXwhV2i1xF7e/9ezpP7ao07+VEDd4j4ImTYkOFw0fffK5s+/JC7U1
n9cScAAAAACAfBBwjAGlOm5SqOhs7Vcl9rhsDS6hUE3R9Nbzg4Jvma4N76gtrWmwfepoVSfeER96
ySV2NHxytkUItTE+9MqiilEKC5kobXdnx/n+AUR4TFz6LVO+c/Fn+s1xIRf/OGGSL76xfvr5WYmI
mH3LzWEX/xQfN0Uhzn56+mwgIoOg4ClaqSRdZxv6Rv1odTqcHnFTTLRG0ftUe9V/f9yiSZ6ZHj1h
4Pu7Wls6vUU97WaNAAAAAADIFV1UxkBwSLBUmXe3d/Z1fui60NbRJf1FGRIkJRRuXwjynSmq1uqz
tpYLtVIE4NEZb9VqPjnrvMQy25yuThEdrpnY/favjTJEPTvtW/+wZFq4cJWW1fYfR2PSrd/951v7
vdTz2a+35++q9PWFCVIZb705uOXsR/WdbR211oauZVN0U0KqfU0qgsJiVMHivLPBFZgdmRAeKp3G
7W390hN3l69tiEKl7DvBL9jKrLa0by2+VX3gSHu/t1+wmf/0u7TFd3zv7j3T7aWnT5d+dLq0sr1N
AAAAAADkhIBjLCi8xdjZ1dW/At/pueBtXRDU014gPH6aUd119vRntV3C3VD1UX3X/VOm6cPPXmpO
Fmlp0v8qgyaIYQWFGpO13X0xwqeolYogzRRdeofL+3tX59mztZX+tZuYNO/u/5nX+0u744///T+/
/njATCifffw/vzY39D3T5bI5ekb6UEYnfid+YuvZs9YW6fmG0rOuH6ZN+Y72j1Zf/BGu8O6F2xOo
KUnCgoK8u9p/+Z4Lbo9UMkH9e/h01pw6cPZb69OMRvOf+r/d7Ti1aVvL4h9krErTLUnQLbnje9Lu
//b9I9t+X+sUAAAAAAB5IOAYC76qdXBQUP/uJMHeWn1XZ1d3BBBsvDXxJk/DgQrfIB0dLWVnW+6f
l5geE1zaOvQ8KcHeSrtwdw0/VqgyWvfwgwtnK/qeuWnewud7ogrH69vf+tfTfg04+sXJ4m1/aAiO
0S2+3TBbLWrPNjgHJhKt9bWlnww9yKhmyrRbQrtsn37me0vn2U9rvzBNm52sVlZ6p2Vt9fi2UxGo
k63NGwYFBXuX37uniglKqUBapfLve5nb01L6p7OtP5r2/SnW0oFLcLfW7nszf9+bE+KSEtNvNSy7
/ZvfX76ws+Htpz9pFwAAAAAAOSDgGAOdHd4eDeGhwX3tBYImhIV469ttLb5mHeE3p0+JEApx/0//
8f5+b0ybHh12eujIIEyjChZdTuf5Ybt1uBvsv3713d4WHGn/8L3E2qNHdn3a24Kjxt/pVNwNUn5R
3fbJX377cdWWdYuX/+Dbvz975FINTAYICjVOjwsXQbOXP/CH5X1Ph09PnPK7RltXV1t9S6dI1ESr
lKIlAL1ULjjbpRhDKvC+p5RB3mFWOzta2jwDXlpbUV7aMu07pknWoVu1XKitPLuv8uzvT3e+tnZm
elpc3Kd/qQ1UuxMAAAAAwFgi4BgD7hbHZ+1iSrh30E1bdyKgUOmjVcJT9UmDt4FGWIxudoz44uP/
2Xaxi0fIzT9clmlMTpgSUmv96hJDom+ZohaixVbTPnwi0NVu/fRs90NN17T/dUeX86y99JP2UUcJ
bsfpX79vn313yqq0jz76fePwywnR3jFFJeqtW98/5ewOFBSq9DvmL4+fZowutzkufFZTe9aTOGX6
tClHaq1jPs5ol+szR7uYoZ4SE6r8pGdalvAY7SSFcNYPboQiWmsPfNLw/W/dmn7W26vlUotsdTpq
PcKoVl2VEV4BAAAAAKPALCpjwN1Q+/uz54Um8TvJPZOehMV/Mz1GdNbYrQ0XhJgwZfqUKcJVVvbn
//7k7O+7f8pO/fbs+WBvBPDVUTYmJN3yrXumBHWePXGgplNcBRcqP/7T75wTZ98xOz18+FdrEqYZ
NeJsRflvyy7u3Z8PfOzoDPWOqyoVSNvZE/sqXMEJtz58+8WpVbztPvTa4LFIEC7YPrafFUH6W3X6
7kYcQerZtyaGC5f1U8dXGqB0Ws3lNjHpO8mqvu2Pjxt4FCbETUlMUojar+YjAAAAAIBrFS04RkKd
eM8P5n+nf6+HLsdv//vjstaW3/++/IczZi/J/dvw6Z87RfCUad9MUbh+d/SUrcPbHOM7ydGiveqj
6n5pRZfLerqhc4b2jmnqfWXdC49bvmT+7K7guPjEbyeoRPtnr/9nuS0Q86r6o7V2X9ln3/+e4Ydp
H5X+vrH7uUnTv7U+pP9MKF21n5b9+yed+lsSJwnXb0839Otrc+Hs2dpaMUl/a5ymrKW2q+XAvv9J
j1l8xw9WvDn99Ef1nUIdfcu0OFH27t/nVw/fQiQoNP322d+JCVaqb56kEMEx33zobm2rp9NW9qd9
p71FKgUo/37SsHFGxpZVN5c2XFCq475/q6qz+k/vfuptxjIoQ3HXnz5wNn3jjIm9T0yIm37Hzh9M
aq2vsp5tcHqEMjrujhna8Hb7rj/UMpcKAAAAAMgFAcdIKKK/bYoe8Izns1pzeVnrBeenJZv2BP38
BzPvME3yPt/u+O27R7aVeYecUEYnzo4P6qyvsrX2Hw7jwmfdEcD0SXEfN/ueiZg9e+Zs74PzZys+
2vWfpQcqR9x8w/npkb/96RExBi7YzB9/dPvCb98xO73syFnfU+EJ05YkDHjRZ+L0u6cvpHvjG/uA
+EYKHerP2lpmf3/KNL36VG1D70wl30tbPD3x+8mqYOE6dfLEPvPnfvWjUajSTN9afnHV6sTvmxKl
eOWjeuuB074+KV2NB/L/Iy73ez+cYfSNAdL1WcVHv377j2VDxkNd3qFGv5jxzZt69/Tsp6X/N9rw
neQpd3gXK3GdPfnRtv2lB/wevgQAAAAAcNWNq/vcLuTjbx7/1bhx4wQAAMBIHPjlBiFzt+esEcBl
/aFgpwCAGxhjcAAAAAAAANkj4AAAAAAAALLHGBwAAADXKVXMnStz705LmKyNCBae1kZnpb3qXI3t
yP5Ss8M7VVi0MePeeYlK0X7uaFGBtWXUc8x3U8bPyFk4a7LC02Yr3VNU3XbprcpekJmqVQhHecHh
E6ddvicVmpzNmzYYQ4Woe/uJZ7dbAz/Q+pCbAQCQMwIOAACA65EqIXfj+ke9kUE3RXhUrFH6SYt1
lkgBh/RMUJw+PWfhVCn7qHAdkwIOcWWUUYacJZlJQrQm1B0sqW7zXGrDYjOXZM+PEqIxxHL06iUL
18JmKEKmpWgaTlU3eAQA4MoRcAAAAFyHoo3Zud3phqP8vZLj5TVd4ZExySlTDfGesZ8HXRESJq7W
5PZXn1IVIlwdI2//EmJYsvaF+3R1h179ed6JOjIOALhiBBwAAADXobBIdZjvQUXJezt3f6XDiEq3
7tnH7+6ZhV2RvPyJ//HOtd5evP0Xz1hjV665a5ExUaP0/dHdXuuothx+b8chu6+hQZBh5fqXl/va
fezP/0CbuSg1USOqf/dxyB1zNN2LCzf+6N/f+ZH0oLZo+0PbTzb0W21s1prX180K7/4l6ranX7nt
aelB9aGHnii5+Jrw+Fk/u2fxfKMmXLRXmg+/lHfY196ke0s1GffctTpDP1kb6u1046gy73/npZ4N
G6oQdDNzlmQvSk1IigoV7uZKe3WF3XZkf2FFyoNDb8bjBeUub8+dtSuzTbpYbwm4m2vtJ/N35xdY
fRFGv640B/OKlfOyTSmacEfpG/YZ95kihHAe3PrsFrOvLUyk/me/Wr9UK4Tr+DOPvfp+TddXts4j
XO1uqfAXPvhLsePneSfJOADgCjHIKAAAwHWozeHsDjWSF67atO6udcvSM4yaMH/eqUpI9aUbna5m
p1SnV4bGJegXrV6/dUnCwLcrkpf8aKXJl4MoxdiJzV67aqk33ZCEJpmWblo9J1bRs2H3bt70y+Wz
kn3pRqdQhGunzl/9+K9Xz+h5wUBK7cwNT65dm6WX0g3vvnhCk1IM8xdmZiYoLrf6eateeeZHi1Ji
e/IdZURcSvqjzzy+YZ564F7GLlqdOz+lezs9fzl6rNL7QGPK0ndvTLRuzlyt94GzrNTi6BpqVV3l
h19dv+PDWm/GsfaXl9gLAID/aMEBAABwHWqwFeaXzXk0LVSoEjOzEqVn7pb+31X3QdF7L71x4pzL
vv3hhwuXrX/5Pl9bjHeffWh3dXcnC2Wkbc8Lz1ZY7XXeYSmCps3LfXpdZpJSYVyYaSh6y9zUfyXN
H7z71o6i6vCEGPepk1sT7nrlmWzvGBzWNx96quTcUO0R6op2LrTOfOrZtb7BLz588vG8wu7WGQpN
cu9rgh3HX9rxXpkq84l12clKoTGmp2qPvV8TNC0r9wFfp5vaold/nnfstEjI/ekjj6ZFJC380WpL
b7uJfpRafbK0FuGxvvHsI/u8e6eMjEk1xgq7p85xic2InLHpvvQ476N26/5dzx2qkxa+YYk+XIoz
7lt8xPqWuf9QHS7b23n5BadEUoKi4s+eg6cy16YoNKlSgHI8364wZBh8y3EWF9ku3TSj6/ThXT/3
iF+uu82bcXh2/PyNk3VKjUEfo3TYLTU3bq8fABgdAg4AAIDrkas+f+uW2nvuWp01y1fP91HFzl2y
Sul49qf76y81ZoS7qdpSrZ+/bEWqLjY2KiRcERrd3XQhMjZJFdQ/4HCa33lur2/wiBqn9GtYghgL
7R+8+06BxelWFB+xZyanKIRKnRQVJByatHm6YN8rwoyLn352sfAOftE9hKrGkBobZm4Z1A3H7apz
uoU3mlmSuymhylldbbGdKTefuMyIntEpt5l8zS6EvXj7Xu/Io6f3vmcwPn63TgitYX5KiLns4ms9
ZXvf3FnkLcZzNd7fiw+X35syK1ypXzQv8aArJNPo67BT/WGh7fI5Rdfpol3rRde2denJS9Y+JV7e
YtZt2Lg07Oi2+7fbxn60FAC4rhFwAAAAXKc8zpLdO0t2i7B4Xapx5qKFmZk6KREINWTNmlx0+FLz
hsSaVmzb6J0M5SuClAM7aTRU17WN/bARHbWOdl/40uXuWbhCKRRCGRqr6unCEa6NDR/4njBVSJhC
DNoYt/3Yzt2Gp1bOiovSz8/Si+42LO66917Ytt089Jy40nK6d7G1sb61+xXulnON7cJbbiHRqtB+
BdBSWT1gIefKikscsxZpRXJGeoYjxBeUeKxFxyqGn5+l61zRm+vdnl+uyzQueeTpeFvYWHb5AYAb
CAEHAADA9Uiq87s7uuv8bTX2khq7pUbEPbMwWYhglUajEKeF6PzquxQx85el+9KN5uK8vB0ltnOi
d7DMwTydLjHyqUOkyODyoYin39+lR73jUrjbG1zdv9a999Szz1v86b7RUb5/598VqQ16XbJxVrZp
RlpChFDGzl9gyC8rPTfUZrT1ToYSHhUTrvStX6meHNXdTsTT4B0TNNdIOuYAABAASURBVHSo7fRp
shWUVGUvTwzWpq+9R3jbb7jthZY6/1phdJ07mv9zIaSMIznNIP1eKwAAI8YgowAAANeh6NQVr7++
5TcbV6xZMkeq22fMS3/gnvTucS46G+uc3mYFXe6m7vq8Ikyrie5OEpSKMGX3o5bKU2fONYlYY/pc
rV9rdLuc3a0ewiNj41SXfp2nw9ndqEGliYsMEX7yOMttdb5H3uEwMuK9d+mUkTGmrAWbNq5ZYxxi
OUrtjDVrFmRrPeWWEwW7d/10a0GZb73KKN9woUNtRlt1eU+DC13muntmTouPyb5n6SKd7xmXvaz6
8tFMV0VRkcX7doUmyluGrdbSD6q7hF9CTCvXPn2P3q9RYAEAl0ALDgAAgOtTmFR1N2UaTZkDnnXX
Hdx3rHsE0IZqW53bEK4UcRlr382Q/nRmx+M7zGVVubrEYJG48pkt8x1dYQmacP9W526srnAIY4IQ
CdnbXs/2jqaxfcvGIufgVh5uZ7m9WXgbU0xd+6sX1wrhLNp+/4764RbfVb7/nbf1a+5OCQ3WZf/y
XzNbXZ7wnjE4nO8dGuodKk1q1tKVC5duaKxrcIkwbc/EKHWnuqeVHWozth/f8cbxpLWz4kSoccna
XUsuLstZ/MaBkpoucdmJTtyO8oNlzrkZ3dPlNpuLyv2d+VWhCEtISJY2pnd15VbnaFrHAMCNjYAD
AADgOtRmK3rpjZa5aXqDLrG7PUWny1lntxW8+16BpWfwiDZb8XN5sRvuSe8bhVR0WPa9+pwyd2WW
IUkVERdVdeSNQ+6sHy3yZwDRJtuevHzN6sWZCaGXe5mnpWTvrrdVuTlpscFiBNwO2/YnfmFectcD
C/XJ2ohwlUK4mytt9rKyY+/bh+qx0lhvsZwJjg8Ni9Ik+ZpUOO3Hiw8V7SmyNVxyM7pOH975UE3G
2pXZJp0vEHE319pP5u/OL7B2DJ84eFrMhz+szFjo7ePjOHHE2uJvSOFpKdz6eKEAAFyRcXWf24V8
/M3jvxo3bpwAAAAYiQO/3CBk7vacNQLXvDBjzq+fXJisFJX7n30oz/41T4Pyh4KdAgBuYLTgAAAA
AK5Q0OSs3E3LDEndPXpc5fmHqpjkFQC+ZgQcAAAAwJUKj0xITtB4e7s02t7euetgjZ/DiwIAxgwB
BwAAAHCFusr3/SprnwAAXEVMEwsAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwA
AAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIXpCQlf96
9jEBAAAAAAAwEC04AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZG9c3ed2AQAAAAAA
IGe04AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2
CDgAAAAAAIDsBQlZMZedFAAAACNkSpshAADAdW1c3ed2AQAAAAAAIGd0UQEAAAAAALJHwAEAAAAA
AGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZ
I+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIXpCQE0/Fu8/ev7u67wmFftO/rl+kFaLxw58/nFfi
uvgHTc4zmzYYQ7t/aT1V/NzOAyX2FqHVZSxZ+ugSvUaMUuupQ5tfOGB2iFhj9qafLk2L6n66+YO8
nZv329uECNPqUuctePSeWXFKAQCi8fiTP9lZ2NT3xOQlj72yemq49MhV9d6OXTuPVrepYjLuWbVp
ie/Ji2+JWvD6s0uTB1xJuq+Bzoyf/uKXGREDV9Nu3f/qlr0nz7lCpmXlPr0mPUnZs5xy0yOvrzV0
L7m2aPv9O5w5zzy+NiX0ctvsOrPjiV/tsYvYBX3vvbR2a96WH+93+h4Hxepn5d53191G3+b1uzIr
I2MMxvQHVi/0XTY91jee+fG++ouLUBpXvPVkpnTZbLW+ef8TJXXSUwr15BR9zj29i/IZ8mLuNL96
/9ZjDX3bo8l9ZtOjxsvtYKs1//4niur6nlBnb9z0tCmib+0iKDo+0WDqfzEfqoSlHcl75sf765Wp
K97aOMe591lppy7uy2VKrKLovZf2HrM4PLE6/dwFi9cs9B76Tvuhh35S0JC15vV1szQu23M/2Vag
yPrNr3KNKuEs2bHihRNt3veGSG+Zf8/SB0yxwdJbqot/+pO3LB7vH6R/fUwLFq9dYrjsBotL7WO/
53tFztz64trMqMsU4+Xe4izL37yz2OIQ0fr0DT/LzdQqxGV1HxSxYP3ra/WDTrnO6g+3b3/noE06
7vrcNavXpvWdErUlO+6XSkah/9mLjyxN6F5F31cFZaQmOWXOvasXD7t2AABwfZBlC47Y1PTcJVnS
z733ZCSrfE8pE+ffk5VjivE+1M3JXZaV0fttptNRuuXptwrtLW6VJlbRUm4ub3CJUWos3/lCgbkx
ItWoabAe3px3vPsbvXB31Fa3ROtnZGfNTBb2kn27XjrqFABwkSohe0GW78K1INek8dXf2sv2vvq8
lG4ogpSu+pK8vJfKmsVoOc1vbcyTqrJBStFxumjXk3vPtErPKtVxUUFtTS1tPa/yuF0dbmVErGqY
yl5no91SLZQq0WCzVfp7wQyaNi8jZ95UYT+2/fm3jjj6/UWly14wx6ByWo4WPLfP5t0woYhLy753
SbrBewFXm7KyHsjShfVPBBTqaNFyznps+1M737Z7erbqshfzMP2cnn8Xli0w+VebVcbPzPG9JXfZ
gvnxfYGIUjczJ0sf3SRdzN/aYek5KEOXcC+3vbzC4Sy3+nXld5a98/PtJRYRm5E1K0lUFxfZGtz+
vM+7j3fO04U5TuzZ+vJOa3vfHyL1d2bNSVZUFe7esXl/VacfG/zVfVRqZ0n/dOZKTwrvIbtTKsnl
6Umqy23PZd7iPVgvFFkcXUpFV4OtZPP24kr/9nEI7qr87bsKbC1uRZDbYdvzQv+zq7nSYm9ThCg9
VWYp9hq0eZFqZZOz3Hx449b3rKP+dx8AAMiKvFpwdAtJzsp5dNDdS1Xs/CW5pvhdxeb6sNSsNfdN
De75Q3vFocISV5Bh5foXlvtukbnahUqMjtN2rNghpq1c88ISxcGnn3neWmpxzJqvlb5GxS7dvGVp
9+r273w470yb2yN9xQwWAOCjNaxcPbA5RqP9oLleaDNefvZHyY73Hn78cMlhmzPttlG1L3Oai8ob
RMKaZ9ev1Nqfefzl94+WVCyfmqaQsgzhbmx2lr358NOlmpXr10gXQEWiZriAo8FWXqnULcpSHCmy
lTd6jCp/8gLN3CVL16aIsh1bHjlcXe5on6/tjQziZ65evTDanv/Q40UNjubueq7GmLlWr3/7VGl5
TcKilbnzBzYTiM168PXVMRW7tz2y315YVpejSwwe7mIea1yw5r7EEV11o43Za1brv9o+xbuo1YkN
+7fdn1fV0NjRKSKCL1XCPRsQEivqiq22hqbQaMXFOOlSPA32qjqhzl695mmT9x+yTpcn2K8Wf0FJ
GQs2LIltKHp5xfYz5faWzt5WKmG69NXr0qN9DUAqrdUNyxPjhtngofZRa7j7PoNwfFhptlni56xc
mZ003FZd+i2eOnOxxRVkWvPE1ixF4QvPbDGXHrRnrk0ZTTOKVnvpQVtX9LzVr6+b1Xb45fvzygvK
6jIWehuwCJfTfKo9Ni3TUF1cbqlrzdD0O5ohGWs3bTI685/attN2otC+2HjZRj0AAOD6IMcWHB0V
RQUv5eVLP7tLqlov/1p3S4WtTvpCn21K7P7eE6wKHW3u4Glw1DWIkDiV02yuC9ZGiKa6isaL99A8
Fe8+c3vOeunLYtKCVRsyYkk3APRxlO/2XbV2vFH8gcPbJKGzqe5co1Q1nRoXJcK1uqRI0VZtrx3d
fWZXc0V1h9AmJkuZQlRsWnyIaJSuTh6hDImTrlQu5zl7fYPoqrVV1zV1CZU6epiKa3NFWbU7Updh
mpHkrjPbWvzfkNZqW6GtWahikge3ofA01EjXTxGrjw3zc1nKiGSTPlaIWludNzIY7mJeZz28s7uE
D9mc/jUWaLAW9rxl//HB7Qvc7ZV2aTERSQlqX0X6EiXcTaFJTuiy7C+uUCQka4ddrSI6ITZatBRu
3/bzN0rLHJ5g1Uiq/VI5WL37F6ZSDPhXxu2ps0sFJJSqEOWwGzzkPo6l7iVrknXqYKU62SgdRmel
YwQnUn9t3jMnKC4lMUypiNYnxHrP5J4j3OmwlTsUSaY5mbrQhlPlX21tFKxKnGuK9Z7S1S2dAgAA
XP/k2IJD1FlK8y3eB8rUxPkZiZftH+5pc3VJ3/LDle0fbN/y0yLpC1bCmhcfX6kbzX2kTu/3M4Xb
XrrD4knTS090tPV9nVJEGzPvzTp2pMRWXlRUnGVYmcLNIgC9XNWFh7vHD9K40+bM1SrcbmerFEEo
fNVRZWi49B9PR5tUbxtFEzN3i1O6FqmClN5lBSmlJXjaG1web81bqtmW1Zfbm8O0ardUG1S1K6Ni
NZe//rnqvaGGFLhI+Yuyo6Ksypml8aNdSf2ex9fv8T4ISV25OKN/wGErWJFbIG3Y5KxVTywcQSML
pSpUSkPq3F2+2uwwF/M227F8m+9RvMjI0Gv8aBPhrjlRUON7FNlimDfrYoOFc/t/tXC/9F9NxurV
D3Tf9r90Cfs2NDRJH2reZwszpSc5bJbh1qsxrdi6TrE9r7Rk366Sfe+ZVq956uLwK5fTVZ63JSuv
e4NnLjKqL/6hzbLr73J3dS87J0unGXaDh9zHsdTVJoUpCrUUSUi/KBUKpZRwNY2uYaN03DvaLgY6
SrW0Qw0ubzOZcOGpO3WywhOa4Xa6lSHe09vhMX7lH3fpLFJ68x+PAAAANwBZdlEZaoC9S1EoFUHC
3dHqUqSasu50FL1/SoxacGSIdGMqLG3Fv69VlO3YUiBCwvpVRTQpmWtTMu9d8t7DPzmcf9i2KGXW
qIcyBXC90Q0eMVQpVdUUUr2rw1t7d7e3eqONkLDRDU6sDNV4a7Bdbu9CutxSzVYRGu2tWyrCotRK
V73VLpJNM9vMNqvLo9SrlZddS2d1udUh3I6izS/4frdLN8ZnaYaPXdQZq1fkaFvMhw7k731rj3F9
3zimKl2Gvt1sqa+rbhYjaqzgam+72CRhuIv5tGWbXhlhF5XYocazFN7xKWaYFPYSm7PS0dVTVJcs
4W5BscZZ2TYRbIqNPiT8EGrMWvVK1l2VZcUvbS8wv/HOwdT1d3cPkHnZ8gnTz1mUolZGxpoy0tP6
R0iR+jszEsIVaoMpPSMlwo8NHmofx1KQlEcIj6fN7Y1UpHDBLZ2Kg5qc+Et6o/cEaHN58xG3u8Xd
d0q0V1iq3KKjcGdeoW+lZnvL3brB//BKZ5GvwUsozSoBALgRXO/TxCrVSboCjjgJAAAQAElEQVQI
4akqOdUSbcpeOS920De5VkeV9dQZ/0bRU4RpNWGio7K6pdPdUlkjfVOPSOppWuxp7W3erFRowqVK
i4ubRQAuJzhSE6cSbdVV0p32ziZ7ZZNQaodrW3EpCvXkqCDRWFXZ5BEuZ3lNh1Bp4iK9ywqLjAjz
OE87QpKN+smi/rSjK0yrvmwnEU+dzXZOaLLXrHn5mUc2ZcUIh73c4c8FLSRJr59rynxgiSHaU11s
ruvrERA/c+3P1m2ap3bbit62+D+Qantlma3O2zdB493g4S7mYyjWuHjTxgdz4sW5okMl3ft+6RLu
Fp6Q+cQz6zf4t1WtjjpfF4vQpLTMe00a4Wk51+RdS7AqQqMUbY4Wb0Mel7PWJZRR3n9QennH4Fiz
Onft8sy0gT2AvGNwrM599L6F81Mieqrxw23wEPs4lkLjtGohnBU1HZ3ScTzl9O6sNkSMSlikJlp0
1Z6qa/MOX1JdJ0R0vO+UaKz+wN6h1Gc99eT6F36ak6rqqig7M3iUV3ddmUV6hyYpfpRrBwAA8iLL
LipDcNUdKSq2WM80eBvrFu0UdtPCzLner4ChhoVZqUffsex89iGzLrzG5vYk9Htbs/mNbZuPioyf
PvHLjOHbW8SlzElVnSjZu/OnlqBya5fSOMfQ/S3TcWzzY/m1CXpDvNptP2bxBKUa/e5nDuDGFGXI
NcWUHC7a+FRdUtPJ00Jz58KZA+YW9Q7b4fF1tVBMNmUt7Zst1TcOkc1bYVNG6hYtvC1JFTt3waxo
67HtW182R9aZHWLaksxU37CdyqgY6dJWp9IYdIlt8UHvO4RGe/n+CC3lZXXuSP1806y0KNHqnhpd
9KH5lDNXN+y4Qs4P9r/nPtpVWfZhg1QVH7QWhca0JH3a0cOF+4+tTPUORem0Fueb7ZYab+edg7vz
a43pOVl9/Q0brIeee8pZYqkXqhk5pu5VX/5i3j0Gh7fXhlIRm7owfe4VTgsapc9doj+48+Tbh6oy
7psarrxkCY+cp67k1Yf3eQwmfZLC+UGRUyh007qjh0idSRdktr718BPHk5psFpcwpOpHGeT4s8GD
9lGMIcXkrEzT4bfMO7b/tERRYWlRGnMW6f3qCOMbGOW476zXpC7MzNQqwlMyc/SlO4/uWu9KdFtt
btWMu32jXLU6yssdYvKC9Iy0xGC3unL/AYvtZIXrtt7WRh3lh95av9dmtncp9emLdHQaBQDghnC9
BBzuqiN7i0p8DTGkiCHfbnen9XzBDddlv/BibMHew/kl3iqEadni+fGj/eKrnfXouqy2PClJkW5/
Zaxdk97TZ1sVk6pTmC0nzllFmFZ35+rFaxck0hoWwGWFpq1e/3LCOzvfLa+MmrnmydzctIE97/qG
7RCTxcxFxoiLV5WL4xBJ9f/kDCngEHEZq15Ral7aW2pp0ty5+sG1S/S9I3FqoqX6nncQU3WrTiMs
LdFRIZe7OjVWee+KS6/31RK9DxSlFZaqhoWxceLyuk4fLTntfRA0eV7uo18ZaDlcl3m3qXiLuSjf
OmdDWmhtWeGe/fW+v7SYi4osjtj58xLDeyvz7pqThTUiWj/n3vvuWtQbVVz+Yt43BkfvKCfiiiiS
TAuy99neLzpsXrh2vvaSJTyKJcemLcixFR0xl5hdIZON6T9bmbO0u3+KMnbR6tyKHe+9bzvZIEKm
zVu6Lmv0/5T4scGD93EMBSdkPvVMyGtvHDho60hesOrR+9KT/Utq+gZGEepWY7oUcAhV4srN68Pe
KNhztEppzHpq9eL53oPrqbPazwl1dvcIqUp1si5CHD5jqW6f2ztXS53lRJ1UjKYFq1dnJweuwQ8A
ALiWjKv73C4AAAAAAADk7HofgwMAAAAAANwACDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8AB
AAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAA
AAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAA
QPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9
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
AAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAA
AAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAA
AGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZ
I+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4
AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAA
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
RU5ErkJggg==
```

## File: `reference/1440x900-scene.png`
SHA-256: `88053dc010812c855255556319020a4fc74b737170a35e9348a52850cbe31675`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdCXwU9f3/8W/23uxu
ks1JIOEI931EDIoCaqgXVhSxBS+wFW1FtLRW26q/30/tv7ZWLKBW0SrVAm1R1HprtIIHRAw3IVwB
QiDkIJtjN3sm+5+AYICd3U1INpnl9XzkoSEzu7O7M7s73/d8P9+vpu/4ywUAAAAAAICSqQQAAAAA
AIDCEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACg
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
xSPgAABAAAAAQOkIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACge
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
CDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIO
AAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAA
AAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAA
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
4ZbSvBX3Plt8vIWfPG6oCD1BVagjwWvbtNMmrux5cbY1S2tbUWwrdewq9l6Rc8EAkampLCguDTUA
x/GXIqM5xDkxbojO0MOqaU4uPCJuRPaEtPo1f1z5wJrjSZwmZ/gVeuE7+diEznrqLjZYdNqT/6za
mv/AL/Mf0JpzJoy8PnfSQw/0TH7wuT/vDNWVw3ssYTFZMpoPmO9WjrNa4nS+4nLqUwAAAABEOZVQ
FKnht6LImzHxinkXWE9p5EpNwXFZWdpj3fs9xlETM1O+ay1q+mYPGWz2lhZVVp7dRBKVRds32YwZ
mdpDBbvy1n3/88VWm9S+rSzenG8zDp6YlaE986bNLWq9Nsy7cu3YUlKpS83JMutOPLXBw7vLzrDs
8TVXIzT3MWkNj0946k/00dBkZI8cZQ7vdhUl+aXejEEDhpi++0ty1pAcmYmlg79i399nTdl7b+e9
sNYm0lL7Ws+Mcrxur9ftObHztOZRF2RliNBCHQm+0ubXOXPKVVkptpJNpT5PeUl+uWbUhHGjrNIu
OFwX6v49tsod5SJl+MhRCd/9xZIxYEKGtq704CFH8yvs9vi+70STkJ47IvVkLlNZvGuHvXm3nhgZ
RZMxKCvjzNTGa8//9Ksn395VqbP2zTCcufxYyNLcvejEH3yHiirqdNK2rCcPnlETslJEfWFpPfUp
AAAAAKKbwsYVDKmNAAAQAElEQVTgEI6y5Us+nPDoNdMe+HlW9pcrCirdppSc7IEThmelVHx+09bi
4uKCF9ZkL8y95k+ztMu31gvrgFkzB+qLv3xhTaVHhHHhX56nonDRsu0vz53++uIRb+QVbqqoF6lZ
ky/I0q9ZedfbZZ7SwhfeKn559tS//sLwwhqb29r8qPqWf37vi7uqbLa9NpGTfdG0nQWlHl9Vccmm
oHd1aN2Xb0ydc9fdMys9b64o1oy69rrHJkoNYbk5w517S+36cdkzcm1rbD637XB+6Ov89Zu22sS1
ObMuKHy8wNt3XO6js4ZKAUrIJn0zR+WqtwqnzR//6N31i9Y0v/jTpmdntOEVe79+8txb70ytXLNG
CkF8+rQhs3JT3aWFO84oDPGUl6056HvogklT8la+YbNMnn7dQ7nW0ycUCaQ+6JEgmhOQXTsc4yan
NQ8pcmzCFNumovq4qanCU7ym2BU6DqgpWbpy84T52Q/NrYjLK6vTWSdPzx3iKX5+5fZir9CV7tzh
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
```

## File: `reference/390x844-demo.png`
SHA-256: `f08b4d634242f6e5166e4cd1a47c3d9773f5712cfa6239b7a13c83d58e5a773e`

```base64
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
```

## File: `reference/README.md`
SHA-256: `bde9da9e557616dff03f1b3af7da898fb5515469a9a0b1f0044aea3e298d9777`

```markdown
# Across the Span — screenshot references

Headless Chromium 159.0.8154.6 on Linux; device scale 1, en-US, light color scheme.

- `1440x900-hero.png`: desktop opening.
- `1440x900-scene.png`: desktop plate 03 at 62% progress.
- `390x844-demo.png`: mobile activity with its second comparison selected.
```
