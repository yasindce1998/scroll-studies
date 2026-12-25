# Inside the Jacket — Website rebuild prompt

**Scroll / Studies · Vol. 01.02 · Fashion & Textiles**

Rebuild this finished editorial site in an empty directory. Open up a tailored jacket and see what gives the shoulders, lapels, and front their shape.

## Scroll direction

Desktop: a pinned four-plate scene begins at the top of the scroll rail. Each quarter introduces a new plate; the final portion of each interval crossfades to its successor. Scrolling upward reverses the sequence. At widths below 960 px, heights below 680 px, or with reduced motion, the same illustrated steps open in normal document flow. The interactive activity works in both layouts.

1. **Cut before joining** — The front pieces, sleeves, and body begin flat. Match grain and balance marks before assembly.
2. **Build the shell** — Join the outer cloth and press the seams. Turn the lapels to see where the cloth rolls.
3. **Support the front** — Canvas or interfacing supplies structure. The front support is distinct from the lining.
4. **Close with the lining** — The lining covers inner seams and has enough ease for reach. The jacket should still move when worn.

## Interactive activity: Lift the layers

Inspect three cutaway views of the same garment. The controls expose Outer shell, Front support, Lining. Keep the accompanying text readout in sync with the illustration.

## Rebuild and verify

1. Use `python3 tools/rebuild.py stories/fashion-textiles/inside-the-jacket/website-prompt.md ./rebuilds/inside-the-jacket` from the collection root, or create the files from the fenced blocks below. Copy the text exactly; decode `base64` blocks into raw bytes. Every block carries a SHA-256. No runtime asset download is required.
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
SHA-256: `ce8454a5995ee7a9052e303f5bd4622042a7bea4ece81eee969540469f329017`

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
  --paper: #fbefe5;
  --ink: #321e27;
  --accent: #883b51;
  --wash: #e9cace;
  --mat: #321e27;
  --light: #ffe6d9;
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
SHA-256: `e0136223bb440ed822baaa7cbc4389be6f10379693060f6cc3aa51eba2c42b0c`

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
  "title": "Inside the Jacket",
  "deck": "Open up a tailored jacket and see what gives the shoulders, lapels, and front their shape.",
  "layout": "feature",
  "visual": "An exploded garment",
  "cover": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#321e27\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M64 28L64 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M100 28L100 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M136 28L136 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M172 28L172 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M208 28L208 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M244 28L244 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M280 28L280 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M316 28L316 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M352 28L352 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M388 28L388 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M424 28L424 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M460 28L460 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M496 28L496 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M532 28L532 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M568 28L568 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M604 28L604 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 28L640 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M676 28L676 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 64L692 64\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 100L692 100\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 136L692 136\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 172L692 172\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 208L692 208\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 244L692 244\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 280L692 280\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 316L692 316\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 352L692 352\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 388L692 388\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(139 209) scale(0.76)\" opacity=\"1\"><path d=\"M-38 -129L-103 -105L-138 66L-83 77L-72 25L-74 146L74 146L72 25L83 77L138 66L103 -105L38 -129Q0 -97 -38 -129Z\" fill=\"#bd6651\" stroke=\"#ffebd7\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M-38 -129L-57 -72L-25 -41L0 26L25 -41L57 -72L38 -129M0 26V144M-56 62H-14M14 62H56\" fill=\"none\" stroke=\"#56352f\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"0\" y=\"188\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">SHELL</text></g><g transform=\"translate(360 209) scale(0.76)\" opacity=\"1\"><path d=\"M-38 -129L-103 -105L-138 66L-83 77L-72 25L-74 146L74 146L72 25L83 77L138 66L103 -105L38 -129Q0 -97 -38 -129Z\" fill=\"#b17748\" stroke=\"#ffebd7\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><g transform=\"\" opacity=\"1\"><path d=\"M-57 -115L-76 -73L-60 48L-14 24L-17 -44ZM57 -115L76 -73L60 48L14 24L17 -44Z\" fill=\"#d59452\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M-70 -63L70 -63\" fill=\"none\" stroke=\"#945731\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 5\"/><path d=\"M-70 -51L70 -51\" fill=\"none\" stroke=\"#945731\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 5\"/><path d=\"M-70 -39L70 -39\" fill=\"none\" stroke=\"#945731\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 5\"/><path d=\"M-70 -27L70 -27\" fill=\"none\" stroke=\"#945731\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 5\"/><path d=\"M-70 -15L70 -15\" fill=\"none\" stroke=\"#945731\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 5\"/><path d=\"M-70 -3L70 -3\" fill=\"none\" stroke=\"#945731\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 5\"/><path d=\"M-70 9L70 9\" fill=\"none\" stroke=\"#945731\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 5\"/><path d=\"M-70 21L70 21\" fill=\"none\" stroke=\"#945731\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 5\"/><path d=\"M-70 33L70 33\" fill=\"none\" stroke=\"#945731\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 5\"/></g><text x=\"0\" y=\"188\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">SUPPORT</text></g><g transform=\"translate(581 209) scale(0.76)\" opacity=\"1\"><path d=\"M-38 -129L-103 -105L-138 66L-83 77L-72 25L-74 146L74 146L72 25L83 77L138 66L103 -105L38 -129Q0 -97 -38 -129Z\" fill=\"#844454\" stroke=\"#ffebd7\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M0 -98V145M-48 -61Q-21 -41 0 -46Q24 -38 48 -61M-60 117H60\" fill=\"none\" stroke=\"#f3bdbc\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"5 5\"/><text x=\"0\" y=\"188\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">LINING</text></g></g>",
  "frames": [
    {
      "title": "Cut before joining",
      "note": "The front pieces, sleeves, and body begin flat. Match grain and balance marks before assembly.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#321e27\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M64 28L64 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M100 28L100 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M136 28L136 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M172 28L172 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M208 28L208 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M244 28L244 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M280 28L280 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M316 28L316 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M352 28L352 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M388 28L388 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M424 28L424 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M460 28L460 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M496 28L496 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M532 28L532 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M568 28L568 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M604 28L604 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 28L640 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M676 28L676 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 64L692 64\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 100L692 100\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 136L692 136\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 172L692 172\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 208L692 208\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 244L692 244\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 280L692 280\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 316L692 316\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 352L692 352\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 388L692 388\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(139 209) scale(0.76)\" opacity=\"1\"><path d=\"M-38 -129L-103 -105L-138 66L-83 77L-72 25L-74 146L74 146L72 25L83 77L138 66L103 -105L38 -129Q0 -97 -38 -129Z\" fill=\"#bd6651\" stroke=\"#ffebd7\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M-38 -129L-57 -72L-25 -41L0 26L25 -41L57 -72L38 -129M0 26V144M-56 62H-14M14 62H56\" fill=\"none\" stroke=\"#56352f\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"0\" y=\"188\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">SHELL</text></g><g transform=\"translate(360 209) scale(0.76)\" opacity=\"1\"><path d=\"M-38 -129L-103 -105L-138 66L-83 77L-72 25L-74 146L74 146L72 25L83 77L138 66L103 -105L38 -129Q0 -97 -38 -129Z\" fill=\"#b17748\" stroke=\"#ffebd7\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><g transform=\"\" opacity=\"1\"><path d=\"M-57 -115L-76 -73L-60 48L-14 24L-17 -44ZM57 -115L76 -73L60 48L14 24L17 -44Z\" fill=\"#d59452\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M-70 -63L70 -63\" fill=\"none\" stroke=\"#945731\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 5\"/><path d=\"M-70 -51L70 -51\" fill=\"none\" stroke=\"#945731\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 5\"/><path d=\"M-70 -39L70 -39\" fill=\"none\" stroke=\"#945731\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 5\"/><path d=\"M-70 -27L70 -27\" fill=\"none\" stroke=\"#945731\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 5\"/><path d=\"M-70 -15L70 -15\" fill=\"none\" stroke=\"#945731\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 5\"/><path d=\"M-70 -3L70 -3\" fill=\"none\" stroke=\"#945731\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 5\"/><path d=\"M-70 9L70 9\" fill=\"none\" stroke=\"#945731\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 5\"/><path d=\"M-70 21L70 21\" fill=\"none\" stroke=\"#945731\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 5\"/><path d=\"M-70 33L70 33\" fill=\"none\" stroke=\"#945731\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 5\"/></g><text x=\"0\" y=\"188\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">SUPPORT</text></g><g transform=\"translate(581 209) scale(0.76)\" opacity=\"1\"><path d=\"M-38 -129L-103 -105L-138 66L-83 77L-72 25L-74 146L74 146L72 25L83 77L138 66L103 -105L38 -129Q0 -97 -38 -129Z\" fill=\"#844454\" stroke=\"#ffebd7\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M0 -98V145M-48 -61Q-21 -41 0 -46Q24 -38 48 -61M-60 117H60\" fill=\"none\" stroke=\"#f3bdbc\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"5 5\"/><text x=\"0\" y=\"188\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">LINING</text></g></g>"
    },
    {
      "title": "Build the shell",
      "note": "Join the outer cloth and press the seams. Turn the lapels to see where the cloth rolls.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#321e27\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M64 28L64 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M100 28L100 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M136 28L136 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M172 28L172 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M208 28L208 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M244 28L244 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M280 28L280 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M316 28L316 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M352 28L352 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M388 28L388 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M424 28L424 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M460 28L460 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M496 28L496 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M532 28L532 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M568 28L568 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M604 28L604 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 28L640 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M676 28L676 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 64L692 64\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 100L692 100\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 136L692 136\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 172L692 172\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 208L692 208\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 244L692 244\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 280L692 280\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 316L692 316\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 352L692 352\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 388L692 388\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(360 209) scale(1)\" opacity=\"1\"><path d=\"M-38 -129L-103 -105L-138 66L-83 77L-72 25L-74 146L74 146L72 25L83 77L138 66L103 -105L38 -129Q0 -97 -38 -129Z\" fill=\"#bd6651\" stroke=\"#ffebd7\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M-38 -129L-57 -72L-25 -41L0 26L25 -41L57 -72L38 -129M0 26V144M-56 62H-14M14 62H56\" fill=\"none\" stroke=\"#56352f\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"0\" y=\"188\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">SHELL</text></g><text x=\"48\" y=\"67\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"22\" text-anchor=\"start\">LAYER 01</text></g>"
    },
    {
      "title": "Support the front",
      "note": "Canvas or interfacing supplies structure. The front support is distinct from the lining.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#321e27\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M64 28L64 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M100 28L100 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M136 28L136 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M172 28L172 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M208 28L208 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M244 28L244 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M280 28L280 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M316 28L316 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M352 28L352 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M388 28L388 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M424 28L424 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M460 28L460 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M496 28L496 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M532 28L532 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M568 28L568 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M604 28L604 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 28L640 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M676 28L676 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 64L692 64\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 100L692 100\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 136L692 136\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 172L692 172\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 208L692 208\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 244L692 244\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 280L692 280\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 316L692 316\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 352L692 352\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 388L692 388\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(360 209) scale(1)\" opacity=\"1\"><path d=\"M-38 -129L-103 -105L-138 66L-83 77L-72 25L-74 146L74 146L72 25L83 77L138 66L103 -105L38 -129Q0 -97 -38 -129Z\" fill=\"#b17748\" stroke=\"#ffebd7\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><g transform=\"\" opacity=\"1\"><path d=\"M-57 -115L-76 -73L-60 48L-14 24L-17 -44ZM57 -115L76 -73L60 48L14 24L17 -44Z\" fill=\"#d59452\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M-70 -63L70 -63\" fill=\"none\" stroke=\"#945731\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 5\"/><path d=\"M-70 -51L70 -51\" fill=\"none\" stroke=\"#945731\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 5\"/><path d=\"M-70 -39L70 -39\" fill=\"none\" stroke=\"#945731\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 5\"/><path d=\"M-70 -27L70 -27\" fill=\"none\" stroke=\"#945731\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 5\"/><path d=\"M-70 -15L70 -15\" fill=\"none\" stroke=\"#945731\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 5\"/><path d=\"M-70 -3L70 -3\" fill=\"none\" stroke=\"#945731\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 5\"/><path d=\"M-70 9L70 9\" fill=\"none\" stroke=\"#945731\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 5\"/><path d=\"M-70 21L70 21\" fill=\"none\" stroke=\"#945731\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 5\"/><path d=\"M-70 33L70 33\" fill=\"none\" stroke=\"#945731\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 5\"/></g><text x=\"0\" y=\"188\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">SUPPORT</text></g><text x=\"48\" y=\"67\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"22\" text-anchor=\"start\">LAYER 02</text></g>"
    },
    {
      "title": "Close with the lining",
      "note": "The lining covers inner seams and has enough ease for reach. The jacket should still move when worn.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#321e27\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M64 28L64 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M100 28L100 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M136 28L136 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M172 28L172 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M208 28L208 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M244 28L244 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M280 28L280 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M316 28L316 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M352 28L352 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M388 28L388 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M424 28L424 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M460 28L460 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M496 28L496 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M532 28L532 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M568 28L568 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M604 28L604 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 28L640 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M676 28L676 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 64L692 64\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 100L692 100\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 136L692 136\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 172L692 172\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 208L692 208\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 244L692 244\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 280L692 280\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 316L692 316\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 352L692 352\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 388L692 388\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(360 209) scale(1)\" opacity=\"1\"><path d=\"M-38 -129L-103 -105L-138 66L-83 77L-72 25L-74 146L74 146L72 25L83 77L138 66L103 -105L38 -129Q0 -97 -38 -129Z\" fill=\"#844454\" stroke=\"#ffebd7\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M0 -98V145M-48 -61Q-21 -41 0 -46Q24 -38 48 -61M-60 117H60\" fill=\"none\" stroke=\"#f3bdbc\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"5 5\"/><text x=\"0\" y=\"188\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">LINING</text></g><text x=\"48\" y=\"67\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"22\" text-anchor=\"start\">LAYER 03</text></g>"
    }
  ],
  "demoTitle": "Lift the layers",
  "demoIntro": "Inspect three cutaway views of the same garment.",
  "control": "Visible jacket layer",
  "options": [
    {
      "title": "Outer shell",
      "note": "The lapel and pocket positions belong to the outer shell.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#321e27\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M64 28L64 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M100 28L100 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M136 28L136 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M172 28L172 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M208 28L208 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M244 28L244 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M280 28L280 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M316 28L316 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M352 28L352 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M388 28L388 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M424 28L424 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M460 28L460 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M496 28L496 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M532 28L532 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M568 28L568 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M604 28L604 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 28L640 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M676 28L676 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 64L692 64\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 100L692 100\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 136L692 136\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 172L692 172\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 208L692 208\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 244L692 244\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 280L692 280\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 316L692 316\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 352L692 352\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 388L692 388\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(360 209) scale(1)\" opacity=\"1\"><path d=\"M-38 -129L-103 -105L-138 66L-83 77L-72 25L-74 146L74 146L72 25L83 77L138 66L103 -105L38 -129Q0 -97 -38 -129Z\" fill=\"#bd6651\" stroke=\"#ffebd7\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M-38 -129L-57 -72L-25 -41L0 26L25 -41L57 -72L38 -129M0 26V144M-56 62H-14M14 62H56\" fill=\"none\" stroke=\"#56352f\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"0\" y=\"188\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">SHELL</text></g><text x=\"48\" y=\"67\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"22\" text-anchor=\"start\">LAYER 01</text></g>"
    },
    {
      "title": "Front support",
      "note": "The canvas reinforces the front and can help shape the roll.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#321e27\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M64 28L64 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M100 28L100 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M136 28L136 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M172 28L172 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M208 28L208 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M244 28L244 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M280 28L280 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M316 28L316 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M352 28L352 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M388 28L388 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M424 28L424 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M460 28L460 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M496 28L496 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M532 28L532 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M568 28L568 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M604 28L604 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 28L640 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M676 28L676 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 64L692 64\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 100L692 100\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 136L692 136\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 172L692 172\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 208L692 208\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 244L692 244\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 280L692 280\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 316L692 316\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 352L692 352\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 388L692 388\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(360 209) scale(1)\" opacity=\"1\"><path d=\"M-38 -129L-103 -105L-138 66L-83 77L-72 25L-74 146L74 146L72 25L83 77L138 66L103 -105L38 -129Q0 -97 -38 -129Z\" fill=\"#b17748\" stroke=\"#ffebd7\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><g transform=\"\" opacity=\"1\"><path d=\"M-57 -115L-76 -73L-60 48L-14 24L-17 -44ZM57 -115L76 -73L60 48L14 24L17 -44Z\" fill=\"#d59452\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M-70 -63L70 -63\" fill=\"none\" stroke=\"#945731\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 5\"/><path d=\"M-70 -51L70 -51\" fill=\"none\" stroke=\"#945731\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 5\"/><path d=\"M-70 -39L70 -39\" fill=\"none\" stroke=\"#945731\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 5\"/><path d=\"M-70 -27L70 -27\" fill=\"none\" stroke=\"#945731\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 5\"/><path d=\"M-70 -15L70 -15\" fill=\"none\" stroke=\"#945731\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 5\"/><path d=\"M-70 -3L70 -3\" fill=\"none\" stroke=\"#945731\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 5\"/><path d=\"M-70 9L70 9\" fill=\"none\" stroke=\"#945731\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 5\"/><path d=\"M-70 21L70 21\" fill=\"none\" stroke=\"#945731\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 5\"/><path d=\"M-70 33L70 33\" fill=\"none\" stroke=\"#945731\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"4 5\"/></g><text x=\"0\" y=\"188\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">SUPPORT</text></g><text x=\"48\" y=\"67\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"22\" text-anchor=\"start\">LAYER 02</text></g>"
    },
    {
      "title": "Lining",
      "note": "An inner pleat leaves room for movement.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#321e27\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M64 28L64 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M100 28L100 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M136 28L136 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M172 28L172 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M208 28L208 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M244 28L244 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M280 28L280 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M316 28L316 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M352 28L352 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M388 28L388 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M424 28L424 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M460 28L460 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M496 28L496 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M532 28L532 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M568 28L568 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M604 28L604 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 28L640 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M676 28L676 412\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 64L692 64\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 100L692 100\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 136L692 136\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 172L692 172\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 208L692 208\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 244L692 244\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 280L692 280\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 316L692 316\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 352L692 352\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 388L692 388\" fill=\"none\" stroke=\"#b98177\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(360 209) scale(1)\" opacity=\"1\"><path d=\"M-38 -129L-103 -105L-138 66L-83 77L-72 25L-74 146L74 146L72 25L83 77L138 66L103 -105L38 -129Q0 -97 -38 -129Z\" fill=\"#844454\" stroke=\"#ffebd7\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M0 -98V145M-48 -61Q-21 -41 0 -46Q24 -38 48 -61M-60 117H60\" fill=\"none\" stroke=\"#f3bdbc\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"5 5\"/><text x=\"0\" y=\"188\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">LINING</text></g><text x=\"48\" y=\"67\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"22\" text-anchor=\"start\">LAYER 03</text></g>"
    }
  ],
  "sources": [],
  "method": "This is one schematic of a tailored jacket. Construction varies between fused, half-canvas, and full-canvas garments.",
  "audio": null,
  "table": null,
  "lab": null,
  "category": "Fashion & Textiles",
  "volume": "01",
  "issue": "02"
};
```

## File: `tests/behavior.json`
SHA-256: `6634bd9e4170528a52849336bd8c31add8928d52aa05825bb0213196a9a0fe2e`

```json
{
  "frames": [
    "Cut before joining",
    "Build the shell",
    "Support the front",
    "Close with the lining"
  ],
  "options": [
    "Outer shell",
    "Front support",
    "Lining"
  ]
}
```

## File: `index.html`
SHA-256: `5c9a4d1b3ba776a23df9342346d4dc0fa94dfb2902044fc163e48d6d3b4952fd`

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#fbefe5" />
  <meta name="description" content="Open up a tailored jacket and see what gives the shoulders, lapels, and front their shape." />
  <title>Inside the Jacket — Scroll / Studies</title>
</head>
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>
</html>
```

## File: `package.json`
SHA-256: `a1a1c5eb37294fd3e1369911fe08818c284cd250ce5f5f00ebff2aecda8e5f12`

```json
{
  "name": "scroll-studies-inside-the-jacket",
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
SHA-256: `9e7048814d1519b4f8479e709c739b2c4e9e92621772802cb3b4e107cfdcf944`

```json
{
  "name": "scroll-studies-inside-the-jacket",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "scroll-studies-inside-the-jacket",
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
SHA-256: `dba6bfc866e93ff6d68d32c7c74e90dddf99c2467452ff6a473583eb06057d17`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdBXxTV98H8NNo2yR1
6i1V2qYCFBkOxZ0x2MaUGRPY3o0ZM54JM2bMmDEfEwYMd3f3IqVK3eNNI03fk6Z0rLSpxW77+z73
w5Pd3PjNbc7vnvM/HJ2kgAAAAAAAAAAAMBmLAAAAAAAAAAAwHAIOAAAAAAAAAGA8BBwAAAAAAAAA
wHgIOAAAAAAAAACA8RBwAAAAAAAAAADjIeAAAAAAAAAAAMZDwAEAAAAAAAAAjIeAAwAAAAAAAAAY
DwEHAAAAAAAAADAeAg4AAAAAAAAAYDwEHAAAAAAAAADAeAg4AAAAAAAAAIDxEHAAAAAAAAAAAOMh
4AAAAAAAAAAAxkPAAQAAAAAAAACMh4ADAAAAAAAAABgPAQcAAAAAAAAAMB4CDgAAAAAAAABgPAQc
AAAAAAAAAMB4CDgAAAAAAAAAgPEQcAAAAAAAAAAA4yHgAAAAAAAAAADGQ8ABAAAAAAAAAIyHgAMA
AAAAAAAAGA8BBwAAAAAAAAAwHgIOAAAAAAAAAGA8BBwAAAAAAAAA5lVuf3HGhGe2FhJwXBzCMMrU
dcuW/b77dJqKBEYmp0y5/6HxfXx4/16vKT7y+9KlK4+nF+qEMf0mPTRnzvgoEV0vP/v+fc+uyanb
hicIiOk15t45948PFTXcUH7pnw+XLNuTWakRBPQdP/+1OcODrt+tJvevuQ8sOek3/ftlL/UTNn5G
5q9tNU3B1hfvW1Jx75IfHhLzW7X98b8++2XN4ctFGkH3pP7Db7/rftMrJcXbn5mzcI/qv5sLBry1
7LNp/kST8cvDj351IeT+35bOSxKS8t0v3PH2fjJ40d+LxvrQzSr3LZzz4nqJ8RYiz+4x/Wc9Pe+2
pIYXdcO11+922JJfPhzpZbwoP/7+fS/Vv8PXrx2z5Je3TdcSbcWJ9Uu/Wb3vfImS7xc/aMht9941
OcmLAAAAAAAAMxmbJN/8uenQpWsVOmFgZELfXgOnzpjez59PmyQvzltC5v3wwchAYif1DZ8mrwu5
87elzya1te3G844VJ8i96hpr2pyVCx5e7v/2bwsGupH2af7dg/ZjVsChLVy3+On/HVLSnSvQT1ie
efT3ZbykIX3GN7STK/d9MP/FVSXEuPd5krQTm7amzKpv9tcThoWIFHlFFw79uiBX47302fpIonj7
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
AAAAAACA8RBwAAAAAAAAAADjIeAAAAAAAAAAAMZDwAEAAAAAAAAAjIeAAwAAAAAAAAAYDwEHAAAA
AAAAADAeAg4AAAAAAAAAYDwEHAAAAAAAAADAeAg4AAAAAAAAAIDxEHAAAAAAAAAAAOMh4AAAAAAA
AAAAxkPAAQAAAAAAAACMh4ADAAAAAAAAABgPAQcAAAAAAAAAMB4CDgAAAAAAAABgPAQcAAAAAAAA
AMB4CDgAAAAAAAAAgPEQcAAAAAAAAAAA4yHgAAAAAAAAAADGQ8ABAAAAAAAAAIyHgAMAAAAAAAAA
GA8BBwAAAAAAAAAwHgIOAAAAAAAAAGA8BBwAAAAAAAAAwHgIOAAAAAAAAACA8RBwAAAAAAAAAADj
IeAAAAAAAAAAAMZDwAEAAAAAAAAAjIeAAwAAAAAAAAAYDwEHAAAAAAAAADAeAg4AAAAAAAAAYDwE
HAAAAAAAAADAeAg4AAAAAAAAAIDxEHAAAAAAAAAAAOMh4AAAAAAAAAAAxkPAAQAAAAAAAACMh4AD
AAAAAAAAABgPAQcAAAAAAAAAMB4CDgAAAAAAAABgPAQcAAAAAAAAAMB4CDgAAAAAAAAAgPEQcAAA
AAAAAAAA4yHgAAAAAAAAAADGQ8ABAAAAAAAAAIyHgAMAAAAAAAAAGA8BBwAAAAAAAAAwHgIOAAAA
AAAAAGA8BBwAAAAAAAAAwHgIOAAAAAAAAACA8RBwAAAAAAAAAADjIeAAAAAAAAAAAMZDwAEAAAAA
AAAAjIeAAwAAAAAAAAAYDwEHAAAAAAAAADAeAg4AAAAAAAAAYDwEHAAAAAAAAADAeAg4AAAAAAAA
AIDxEHAAAAAAAAAAAOMh4AAAAAAAAAAAxkPAAQAAAAAAAACMh4ADAAAAAAAAABgPAQcAAAAAAAAA
MB4CDgAAAAAAAABgPAQcAAAAAAAAAMB4CDgAAAAAAAAAgPEQcAAAAAAAAAAA4yHgAAAAAAAAAADG
Q8ABAAAAAAAAAIyHgAMAAAAAAAAAGA8BBwAAAAAAAAAwHgIOAAAAAAAAAGA8BBwAAAAAAAAAwHgI
OAAAAAAAAACA8RBwAAAAAAAAAADjIeAAAAAAAAAAAMZDwAEAAAAAAAAAjIeAAwAAAAAAAAAYDwEH
AAAAAAAAADAeAg4AAAAAAAAAYDwEHAAAAAAAAADAeAg4AAAAAAAAAIDxEHAAAAAAAAAAAOMh4AAA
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
AAAAAAAAACYPAQ4AAAAAAAAAMHkIcAAAAAAAAACAyUOAAwAAAAAAAABMHgIcAAAAAAAAAGDyEOAA
AAAAAAAAAJOHAAcAAAAAAAAAmDwEOAAAAAAAAADA5CHAAQAAAAAAAAAmDwEOAAAAAAAAADB5CHAA
AAAAH3yqDAAADL5JREFUAAAAgMlDgAMAAAAAAAAATB4CHAAAAAAAAABg8hDgAAAAAAAAAACThwAH
AAAAAAAAAJg8BDgAAAAAAAAAwOQhwAEAAAAAAAAAJg8BDgAAAAAAAAAweQhwAAAAAAAAAIDJQ4AD
AAAAAAAAAEweAhwAAAAAAAAAYPIQ4AAAAAAAAAAAk4cABwAAAAAAAACYPAQ4AAAAAAAAAMDkIcAB
AAAAAAAAACYPAQ4AAAAAAAAAMHkIcAAAAAAAAACAyUOAAwAAAAAAAABMHgIcAAAAAAAAAGDyEOAA
AAAAAAAAAJOHAAcAAAAAAAAAmDwEOAAAAAAAAADA5CHAAQAAAAAAAAAmDwEOAAAAAAAAADB5CHAA
AAAAAAAAgMlDgAMAAAAAAAAATB4CHAAAAAAAAABg8hDgAAAAAAAAAACThwAHAAAAAAAAAJg8BDgA
AAAAAAAAwOQhwAEAAAAAAAAAJg8BDgAAAAAAAAAweQhwAAAAAAAAAIDJQ4ADAAAAAAAAAEweAhwA
AAAAAAAAYPIQ4AAAAAAAAAAAk4cABwAAAAAAAACYPAQ4AAAAAAAAAMDkIcABAAAAAAAAACYPAQ4A
AAAAAAAAMHkIcAAAAAAAAACAyUOAAwAAAAAAAABMHgIcAAAAAAAAAGDyEOAAAAAAAAAAAJOHAAcA
AAAAAAAAmDwEOAAAAAAAAADA5CHAAQAAAAAAAAAmDwEOAAAAAAAAADB5CHAAAAAAAAAAgMlDgAMA
AAAAAAAATB4CHAAAAAAAAABg8hDgAAAAAAAAAACThwAHAAAAAAAAAJg8BDgAAAAAAAAAwOQhwAEA
AAAAAAAAJg8BDgAAAAAAAAAweQhwAAAAAAAAAIDJQ4ADAAAAAAAAAEweAhwAAAAAAAAAYPIQ4AAA
AAAAAAAAk4cABwAAAAAAAACYPAQ4AAAAAAAAAMDkIcABAAAAAAAAACYPAQ4AAAAAAAAAMHkIcAAA
AAAAAACAyUOAAwAAAAAAAABMHgIcAAAAAAAAAGDyEOAAAAAAAAAAAJOHAAcAAAAAAAAAmDwEOAAA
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
RK5CYII=
```

## File: `reference/1440x900-scene.png`
SHA-256: `5ca3d6c7375025c67a23c2a906ee3b8b2f9d50f31e95d2b38060e5b5bd17411d`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdB2Ccdf3H8d/ty61c
9m7TdKRJmrZ00QGlUPYSBFn6B1REQREFFBUFFAURQRRFZSh7LxllQ5mFltLSvVeSZieX5DJu/5/L
tcndJb2Mpnnuub5fPpa7J78bee4u9zyf5/f7/rQzxhQLAAAAAAAAJVMLAAAAAAAAhSPgAAAAAAAA
ikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIR
cAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwA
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
UDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAgAAAAIDS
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
j4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPg
AAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAA
AAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAA
AKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAo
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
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
oHkEHAAAAAAAQPMIOAAAAAAAgOYRcAAAAAAAAM0j4AAAAAAAAJpHwAEAAAAAADSPgAMAAAAAAGge
AQcAAAAAANA8Ag4AAAAAAKB5BBwAAAAAAEDzCDgAAAAAAIDmEXAAAAAAAADNI+AAAAAAAACaR8AB
AAAAAAA0j4ADAAAAAABoHgEHAAAAAADQPAIOAAAAAACgeQQcAAAAAABA8wg4AAAAAACA5hFwAAAA
AAAAzSPgAAAAAAAAmkfAAQAAAAAANI+AAwAAAAAAaB4BBwAAAAAA0DwCDgAAAAAAoHkEHAAAAAAA
QPMIOAAAAAAAgOYRcAAAAAAAAM0j4AAAAAAAAJpHwAEAAAAAADSPgAMAAAAAAGgeAQcAAAAAANA8
Ag4AAAAAAKB5BBwAAAAAAEDzCDgAAAAAAIDmEXAAAAAAAADNI+AAAAAAAACaR8ABAAAAAAA0j4AD
AAAAAABoHgEHAAAAAADQPAIOAAAAAACgeQQcAAAAAABA8wg4AAAAAACA5hFwAAAAAAAAzSPgAAAA
AAAAmkfAAQAAAAAANI+AAwAAAAAAaB4BBwAAAAAA0DwCDgAAAAAAoHkEHAAAAAAAQPMIOAAAAAAA
gOYRcAAAAAAAAM0j4AAAAAAAAJpHwAEAAAAAADSPgAMAAAAAAGgeAQcAAAAAANA8Ag4AAAAAAKB5
BBwAAAAAAEDzCDgAAAAAAIDmEXAAAAAAAADNI+AAAAAE8PwlAAAA3UlEQVQAAACaR8ABAAAAAAA0
j4ADAAAAAABoHgEHAAAAAADQPAIOAAAAAACgeQQcAAAAAABA8wg4AAAAAACA5hFwAAAAAAAAzSPg
AAAAAAAAmkfAAQAAAAAANI+AAwAAAAAAaB4BBwAAAAAA0DwCDgAAAAAAoHkEHAAAAAAAQPMIOAAA
AAAAgOYRcAAAAAAAAM0j4AAAAAAAAJpHwAEAAAAAADSPgAMAAAAAAGgeAQcAAAAAANA8Ag4AAAAA
AKB5BBwAAAAAAEDzCDgAAAAAAIDmEXAAAAAAAADN+/8BAAD//2mv7KIAAAAGSURBVAMA8BDxF6JW
i4IAAAAASUVORK5CYII=
```

## File: `reference/390x844-demo.png`
SHA-256: `f701c6281d6616d03fffa173f49931e53fd9b7b644d9448e6c09622fbb577254`

```base64
iVBORw0KGgoAAAANSUhEUgAAAYYAAANMCAIAAADXDp1JAAAQAElEQVR4nOydCVwT19r/DySZAEkQ
wmpQCcomCFhZKmKlWHEvaqtWr1avW1ulvUp7K/a+YP8V31uxb4veFrtotW7VulSLdbdQrIgX0CJu
ICggEvZFkgCZsPzPTMIqSwZRRvp8y6dOkjkz58zM+c1znnPOc7jqinwEAADADvQRAAAAawBJAgCA
RYAkAQDAIkCSAABgESBJAACwCJAkAABYBEgSAAAsAiQJAAAWAZIEAACLAEkCAIBFgCQBAMAiQJIA
AGARIEkAALAIkCQAAFgESBIAACyCW55ZhAAAANgBWEkAALAIkCQAAFgESBIAACwCJAkAABYBkgQA
AIsASQIAgEWAJAEAwCJAkgAAYBEgSQAAsAiQJAAAWARIEgAALAIkCQAAFgGSBAAAiwBJAgCARYAk
AQDAIkCSAABgESBJAACwCJAkAABYBEgSAAAsAiQJAAAWAZIEAACLAEkCAIBFgCQBAMAiQJIAAGAR
IEkAALAIkCQAAFgESBIAACwCJAkAABYBkgQAAIsASQIAgEWAJAEAwCJAkgAAYBEgSQAAsAiQJAAA
WARIEgAALIKLmFNXlXV1T0zGPSWydPKcH+QqNdB8XXYtPvXyrcJ7j+pFVjbjxvv424t4Oh9UXZq+
c88N0dRpf3M26vzMxb9+d/K3stZfcYZNnfW2pwiV3vr2u6R79dRXBgPEUlv7SZOojFGH/S4x3cRl
9dIX8ceq9N//73A212X8mtdtjTs9jerOL8e+S6tp/mzg5P/R3KHGSJV18lj0tZrWu4qc/P9J/QQA
QK/A+XDF24gZinv79lzNII2HSTgPs7Oza629HGnpqS68lFTMsbEeasqR5+Wn3iokHOyHCnU0w1R5
if+9qLQJ8rcz6UIl9fX09fWNTY0FteXFNRyJi+MLdkPcHKwGCbkN1SVXr+ZXGFl7DxfzHhVmPsgv
NBjiOcSIZ2QkqMq9er+EtLZzESuSf01JqzZ9ZYbn8C4zxuFyeARHVfxI3jhgxKhhPo6Dh1oacKgM
cHhGQnNutexRnYGN3ZjhElenwUPN6Z8AAOgFGFtJdeX3srNUHOep45e6kmd3nvztXlZO7cDh2FAS
Dpm5aChtFtXlJ5zcEvvoXlHNBGuRTkdVFF6+VWPj52Rj0PV+RvaeXvaUFZN/s4wY/qLP9EFtCsA1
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
```

## File: `reference/README.md`
SHA-256: `79a519b333bd7ef2168d593ed3975af4a629699f74c28ada698b65a28218ba98`

```markdown
# Inside the Jacket — screenshot references

Headless Chromium 159.0.8154.6 on Linux; device scale 1, en-US, light color scheme.

- `1440x900-hero.png`: desktop opening.
- `1440x900-scene.png`: desktop plate 03 at 62% progress.
- `390x844-demo.png`: mobile activity with its second comparison selected.
```
