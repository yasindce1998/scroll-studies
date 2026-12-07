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
SHA-256: `6748ce5c0462a44345abfcc7cfdb41fa7448bd228124143d4a60eb1b58383d08`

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
SHA-256: `d2577bbe459bc228e417854deeac5259f2d682a1d44a2545bfb7e32555d5de7b`

```json
{
  "name": "scroll-studies-inside-the-jacket",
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
SHA-256: `61360c02272d91a11300ee63c31c9444b76e0bce41d6e28065ac35902934f537`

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
SHA-256: `c2b38e740d0766173c3c217a50849d9bf17c648449a857e5ed083c652083ff68`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdBXxTV98H8NN4m6RO
vaVKvTjDobgzNtiYMzYmsL0bE5jxTJgxY8aM+ZgwYLi7uxcpVeoebxpp+p40pWOlTS1229/3uR+e
7ObGb25zfvec/+HoJPkEAAAAAAAAAIDJWAQAAAAAAAAAgOEQcAAAAAAAAAAA4yHgAAAAAAAAAADG
Q8ABAAAAAAAAAIyHgAMAAAAAAAAAGA8BBwAAAAAAAAAwHgIOAAAAAAAAAGA8BBwAAAAAAAAAwHgI
OAAAAAAAAACA8RBwAAAAAAAAAADjIeAAAAAAAAAAAMZDwAEAAAAAAAAAjIeAAwAAAAAAAAAYDwEH
AAAAAAAAADAeAg4AAAAAAAAAYDwEHAAAAAAAAADAeAg4AAAAAAAAAIDxEHAAAAAAAAAAAOMh4AAA
AAAAAAAAxkPAAQAAAAAAAACMh4ADAAAAAAAAABgPAQcAAAAAAAAAMB4CDgAAAAAAAABgPAQcAAAA
AAAAAMB4CDgAAAAAAAAAgPEQcAAAAAAAAAAA4yHgAAAAAAAAADCvYseCO8c/u62AgOPiEIZRpqxf
vvz3PWdSVSQgolfy5Adnj+vtzfv3ek3R0d+XLVt1Iq1AJ4ruO3H2nDnjIsV0vfzc+w88tza7dhue
0D+6x+j75zw4LkRcf0P55X8+XLp8b0aFRujfZ9z81+YMC7xxt5qcv+bOWnrKd9r3y1/qK2r4jMxf
22Ka/G0LHlhafv/SH2bH8Vu0/Ym/Pvtl7ZErhRph16R+w2bc86DplZKiHc/OWbRX9d/Nhf3fWv7Z
VD+iSf/lkce+uhj84G/L5iWJSNmeF+96+wAZtPjvxWO86WYV+xfNWbBBYryF2KNrdL+Zz8y7I6n+
Rd107Y27Hbr0lw9HeBovyk+8/8BLde/wjWtHL/3lbdO1RFt+csOyb9bsv1Cs5PvGDxx8x/33TEry
JAAAAAAAwEzGJsk3f24+fPl6uU4UEJHQp8eAKXdO6+vHp02SBfOWknk/fDAigNhJXcOn0euC7/5t
2XNJrW278bxi4hLknrWNNW32qoWPrPB7+7eFA1xJ2zT97kHbMSvg0BasX/LM/w4r6c4V4Csqyzj2
+3Je0uDe4+rbyRX7P5i/YHUxMe59HiT15OZtyTPrmv11RKHBYkVu4cXDvy7M0Xgte64ukija8fai
Jdtp050r4qkKj6xZsJD3w1dzEtq6s7bhpaVtX3OG9Fg4NrJFO7T83LL5L61MrQ1rvMn1U3t/VfiN
To4UG2/MEyfFxZdVaBVFadk05qBpjp+I59nt5hioWV6+ntri66e2L3kkvfCHpfPqvvw8r7C4+MSc
wtTcCi39CIK7BvgliBverWdohJfpHef7Rd14UM3VDS/O/+qSgt6zhyepuLR9TYW477CkfmICAAAA
AAAMlL9n8dy39/OTZz45PyHAU8Qj5ann08q1xEHwQ0a/9kmCwnhRW7532aKN2ikL5o/zM7ZP+CL/
6DacmRb1nr24N7EQB3/3GItZAYfy+qnLSsLt/9byD6aG8OmOevVyofjfXVNzddvyDTTd8Bj61tK3
6QaaopQL2v80oXmxc5YsnRmjrO2JkHvscI6mr7G7hCbr0F97JUTcfeFvS+4Qn3v/kZfWXtz2z8U7
EwbZqotB2bl/1ud4Jd/UbcQsTXl6ShYhoZO/+m1+b5rCyItSUpX+ddGI54DZSwbMJpoLyx954M+0
6Clvf9/apIbb65kln47jHTOmRRn//Hho2pJxAcY7FyXMXvzj7IodCx5atJ30f2bJh+P8Gt6UF/vQ
p0tnhjV8FeXZ568riOfYt1Z8MNjLmFampyg8W5O4AAAAAACAAynPPnm6wHfiV/Pn1Xdj79tvjPH/
KvYvmrfIePL47Wnb3ybG5tsvn03105SdW/vZ8r/2XilUcD0T+818ct7MQcbeCooLyx559kTC7MGK
bduOXVR2feL/uu/95uTAxT8826OuKVd24q1HFl+buuTr2XGtOT/KC4jpUdd/JL/oV/E2TUxcr74h
fOO9zc8e9FBCwcbNh3O1feY857Hhy+I7v/5qere69pSx+8kSxUM/fDol9D8nn2k7aM5S7ZwfPh1H
1i964O3zWnL+2SHb6RWeU95asdjYzLHEu1fr5nEJobHD7p83b0ac8f6Nowfm/RW9+LcFpjfn5o4k
2uwV8x9Z5ffgVLJ/1aFLZZ7Tvlr+UnTRjh+Xf7/93HXj+Ibuw6bcM29GPy/6ouTpm75Z/uu2c8bO
I6HdRz85b56pW4Cm4uiqZb9uOJeSKqFZCy9x7KIl88cEMqndxqwaHDyesb+A7treE2ll2to+Qj0S
/n27tTT0uk5XJ945Z1yIcVfk+yX0DWn8O6CpvTvXutsqs67QG/KiB/UK4BHvuGF9PAiRXEut0BDb
0GYfXrO/PHLajB4t/cbyRHz6Cgsu7zyVYwwlXekrjbRwbwi+X/8Zk6N4RHnhZJqCtBOfZ3yrK1L3
Hr2qNP5nYGTvGE90vgIAAAAAYCie2NOLVKRcTC9veI3nsMXLFo/18Bz72trze46f324cKS8/t2zu
wmWpIY9+9ceWLcvmJ1X8+uz8JXsq6m5Rnrv598uhs5esO7Hxh9mjp47zK9+7PaWs7sqCUxuPKiIn
JVuuvaNVXVq1prDPvB92b9v16Z2jpvXzytq+M1VpulKTdWLtKdJrar/QppsrAVMX//Zad1Ho2E8P
0he4Z2sr0w1i7t0jxoTo7fnP/ljR65lla3f/8cHskJTP5j/z6bmWtMm02Xt/PSyaufTPA4d+mR+W
s2wuTZrIxBeXrT24+rfXJifwtcY7kV9eNnf+slS/B5cs37L7j8+ejCv8etFr63No47f81PIlPxZF
PbFk5cENW9Z9+faM7l5Ma7MxK+AQJUy5p38Aqdj71SMjx42/f/Ffh4tuziCU5RU03/AMC2nyY9Be
Wb5w3v1TH1pAA8WAQTOTQ0wDqDQKpTEvEYt4piEetb1ClPkVNuohJE/fvOocb+Cdo2Namo3xA/s9
OCWCp81YO3/WqMH3PPPBtmtyYnF8+q2jb4i2olzR4ndCe2Xp7eNu6z7CuExdevTGs/Lqc+eDfYQk
e+/iu6cMGT/vrVXnym2VHgEAAAAAgMWJk+6c92Rc+WfPTeh75133z3tm8R87LjR5hrj84sadWZ4T
X5w3KcnPKzByzBPz7oiu2L/hRF3BTh63133zHx0R6cXn8fm8rsmTuylO/HOqyHiVJufY+nMkaezQ
AEv2IxANemj+jH6hrsaHE0ePHRZQtH/9ZdNwlut7t18T95vUx49Yk5l3T5N/4p/DFVGzjb0qArz9
ek+dN3+s5/Xt/yY+5vCC73hmzhh6LpnPU6Zu3JRK3/OFD42IDHD1DEgacceMwTS1MX4WBSEPvTZv
Ut8QL2+/hHEPzZsqSll16LqGaMoqNGK/3kl0e5FXWNywqf+td8kEDJtFhR8z5bN1f/yw5NGJA4O1
F/cunXtT7NcyyuwMY2UKceyDSxZOCnOIT6v81JpN2X6jZ/RrTQEezwELlm9Z99b8+wbFi4uP/f7B
I/NXWyPjaAPP0IioROMSHx38b5DpGvfQD3+u/P7ZB6d09yq7svnt5575+ly7+4UAAAAAAIC9eA6Y
vXTridUrf5j/4IgQkrpm0QPTH1h8qLETmVpFVpFSHNIr4MZwDFe/hDCRtiC3wtSE4ftFJf3bv5sf
1m9aH3Jm/YlsjbE/xaZUXu8p/QIs2JWAJ+zaJ/Lfk+KukROnRpYf2X6mzNi7YdO2HK9BY3t5Eytr
8t3TlmcUakXdokNuPEFR16QQniLnegvOOvO8IxPq3mT6nucY3/PoBlUXjOsLy286Ld193AOfZSjL
c8sV9LR0coJ274K77rn/ycWfrNqTks+8miAMnCaWT0Ome//39S+/LU32JMU7f9+TfeMrJPIylnWo
yMppsncAL3b+bz9/el8EUVz5Z8WNvJDw+GIRz/hRK7XGG2oVCmP3JFGgTYpEaHL2rzqhjZ58R6ur
+BJx2OCZCxb/uPK7uX242lN//nWxJVnPjaqfN/5PqzUOIGn0cKFRVBjfSZ6nl7jF74SxBseyFSuW
0+XHD6Z3+0/tD1Fo3ynzFi9d+feC/l4kbfWf+/MJAAAAAAAwGN8zNGnwpNkLP1vxy1f3BV/fvmZ/
QetbxTzaHrm5xeHXe2o/cer2Y1kVadu2XxcPntbHwrUR+fybH47nP3BsL3Lun8M5BRe3Hyjwmzgl
0kaTIbT73dNq/rs9T8Srf2V8XuOtOLreq++iLcbBNf8uWxcO8Cb8wHFv//bdB09O7hWgTflxySO3
z3n/cOv6E9gdswIO5bU9245m1Q2OMu2UWkWxsq6xzvOK7t6Vrrv459LfTxRojKVZUk7mNOwmwPMb
MPuhiQFEuffPtRfq7koUFktvqE09fIbuT2WX95+SEOLRLdoWRSIUFzb+dZE34L4Roa15ME3ZuR17
LtflOHxiGmhTXtaCLwOf5x8gJKQo5QJ9Z7QFqSev0zdI7Od1676vKTq2amOasTRJ967t/n6XX9iz
42RR3WdheiyNUqlgXiIIAAAAAACN4XmFefI0ykLjj/zaE6ja+l/7PHFYiEiRc6agrv1lnCQhS8kL
CPZsYjIEr8SxQ71z/vn9z1/2Fvknj+1m5dkt+YH9JvXhpaxa89eKE4rEscPCWnDumVcbH1isQfPv
uyf2ivDnKa+l1ldjUF6/kKP1CulKzzrzeSIxT1NWX0tBWZhapGzqDkNDxPQ9T624db2XIn3/xaJG
b8b3jhw2497nFi3+cd2yB6OLju1JZ1a/e4ZNE1u4d/mC+R8YJygVk8LUXKVxQESs/43dnR8zbs6U
jQtWF5/57KVpP3p4Eom2z4Lfbq0z6t1v5n2xOz+8Uj8/CD9g8MzkPxdtP7/k9snLeDpjQY7EcXck
NogJi3e+PS+lri+DqNfshc+N8GvxtU2pOLpqT2HAiP+1NpIsu/zrwu8XaY1TwBp7KxXoCO/W3keN
8ksY0c9z+95LHz416hsuUejoqqhxg7r+55ChO/PZwts/LK5QGAdxTbx/8I3wRUljvE/25BSmquh/
HPts4f2r/EY/seihvjd9/7VXfnl23qYb08SOfmbhQ7U9UzRZ2xf/722t2LdrAE9bkFtI7zk0MirA
Fl1kAAAAAADA4hQX/liynvQfEelvbOlrlQUn//rxvDZgcq9Q+vtf6xXjqd12pbBsXEDtWA+vPnfO
TNrz/YfLEl57aICX8vTvy/7JDpn4zOAAej+N3rtr3KRxIWs/W3NdHDt/qg36U3j2mjLY69E1K4lw
6JLBLTj3zPMK8OMr0q8VKAd4t2HGWbPvnuvgB8f9+eyKpcsC5j/UR1R4+Jel25UJT9xZO2rGs1uS
n3LFxp1X+82MEZWfXPPLYQlp4tmKk+58cNCepR8u6UrmjKbtzexzx1J59GWGJt356KBDiz9Y8gmZ
M3NgXAC/6PTePcc0PR6cGqnYs3ptecjo5H7dvHmK1HMpHIwlYwAAEABJREFUBcRzBMPmvmRWwCFK
mDHnbs2andsz0uh/eUUMvf+hedNvrljrOWzB0k8Dly75+mShQlJBhL2SGp1Fhddt3D3Dfv/fzr1/
/nVh8HO0fc73G/PaYiVZsnR7Lk03RH3u/N9bD906taoyOzet7iJXXG4czsJv8bWN0lzd89cRbcIz
k6NaGUnSRGbOM7l/rdpzJjWDPpz/wMkPzn5oYstqlAaMm/d2GVm26sSlbBXPKzhh3EML77tlvqXy
4gqxR9c+/WY+M++msTPa8qzLly5K6v6jIDetoML/ll4YFdkZN0LCotAbnUroEW3edPLP9pPXU+nb
7xE/5Z45T0zpbeUgFgAAAAAArEQc0GNo4PbNP25PuWBsQxlbZ+MWfDV7RO2PfF7U2HsGrH977siN
N6aJjZy5ZAn/s+Xfz713ce00sQ8umTezr5logNc1eWzCj1eu9Zk81CanRcVJYycmrvmqvKXlRcVJ
k2cmLVz6wJSv2jRNrNl3T9T7mSUfeC9b9tm8laZpYp9ZMm9GZG3rktdt+vyFZcu+f3TKUgXxT77n
wSmx1/c28Rj8kDveWir6Zvn3b8/7qpye2OZGTV/Yf4px/aS3lopXL1/+2cKVC2mT0Nc/wC9hRj9j
vxu+JGXFL7++rau9vTBq+vy374tk1jwqTjoJCiHYi/L0B/Oe3Rv39m8Lh1m9hg0AAAAAAABjaLJW
P/vIn16vLX97hIULcDROfvmTuQuPJS3+YUEPGxXgACtgVg+OjkWj1IaNnTdoRH+kGwAAAAAAAPU0
Rft/XJPiPeLTPjZJN4g2e/svO7NDHnotDukGo6EHBwAAAAAAADiKgvULH/jfSV6fsXP+M17eWjRX
Vz/5wFdpAd2nPTl/zrgQBByMhoADAAAAAAAAWmH/3sMLnl1EbGvd1j/8A1pUIMPk9vH3FhYUEesL
DQteue6Xlm+fnZV79+0PEYZ45fUXpt4xgTAEAg4AAAAAAAAAYDwWAQAAAAAAAABgOAQcAAAAAAAA
AMB4CDgAAAAAAAAAgPEQcAAAAAAAAAAA4yHgAAAAAAAAAADGQ8ABAAAAAAAAAIyHgAMAAAAAAAAA
GA8BBwAAAAAAAAAwHgIOAAAAAAAAAGA8BBwAAAAAAAAAwHgIOAAAAAAAAACA8RBwAAAAAAAAAADj
IeAAAAAAAAAAAMZDwAEAAAAAAAAAjIeAAwAAAAAAAAAYDwEHAAAAAAAAADAeAg4AAAAAAAAAYDwE
HAAAAAAAAADAeAg4AAAAAAAAAIDxEHAAAAAAAAAAAOMh4AAAAAAAAAAAxkPAAQAAAAAAAACMh4AD
AAAAAAAAABiPQxjl2OGTBAAAAAAAAACsr/+gvoQ5nHSSfAIAAAAAAAAAwGQYogIAAAAAAAAAjIeA
AwAAAAAAAAAYDwEHAAAAAAAAADAeAg4AAAAAAAAAYDwEHAAAAAAAAADAeAg4AAAAAAAAAIDxEHAA
AAAAAAAAAOMh4AAAAAAAAAAAxkPAAQAAAAAAAACMh4ADAAAAAAAAABgPAQcAAAAAAAAAMB4CDgAA
AAAAAABgPAQcAAAAAAAAAMB4CDgAAAAAAAAAgPEQcAAAAAAAAAAA4yHgAAAAIAAAAADAdAg4AAAA
AAAAAIDxEHAAAAAAAAAAAOMh4AAAAAAAAAAAxkPAAQAAAAAAAACMh4ADAAAAAAAAABgPAQcAAAAA
AAAAMB4CDgAAAAAAAABgPAQcAAAAAAAAAMB4CDgAAAAAAAAAgPEQcAAAAAAAAAAA4yHgAAAAAAAA
AADGQ8ABAAAAAAAAAIyHgAMAAAAAAAAAGA8BBwAAAAAAAAAwHgIOAAAAAAAAAGA8BBwAAAAAAAAA
wHgIOAAAAAAAAACA8RBwAAAAAAAAAADjIeAAAAAAAAAAAMZDwAEAAAAAAAAAjIeAAwAAAAAAAAAY
DwEHAAAAAAAAADAeAg4AAAAAAAAAYDwEHAAAAAAAAADAeAg4AAAAAAAAAIDxEHAAAAAAAAAAAOMh
4AAAAAAAAAAAxkPAAQAAAAAAAACMh4ADAAAAAAAAABgPAQcAAAAAAAAAMB4CDgAAAAAAAABgPAQc
AAAAAAAAAMB4CDgAAAAAAAAAgPEQcAAAAAAAAAAA4yHgAAAAAAAAAADGQ8ABAAAAAAAAAIyHgAMA
AAAAAAAAGA8BBwAAAAAAAAAwHgIOAAAAAAAAAGA8BBwAAAAAAAAAwHgIOAAAAAAAAACA8RBwAAAA
AAAAAADjIeAAAAAAAAAAAMZDwAEAAAAAAAAAjIeAAwAAAAAAAAAYDwEHAAAAAAAAADAeAg4AAAAA
AAAAYDwEHAAAAAAAAADAeAg4AAAAAAAAAIDxEHAAAAAAAAAAAOMh4AAAAAAAAAAAxkPAAQAAAAAA
AACMh4ADAAAAAAAAABgPAQcAAAAAAAAAMB4CDgAAAAAAAABgPAQcAAAAAAAAAMB4CDgAAAAAAAAA
gPEQcAAAAAAAAAAA4yHgAAAAAAAAAADGQ8ABAAAAAAAAAIyHgAMAAAAAAAAAGA8BBwAAAAAAAAAw
HgIOAAAAAAAAAGA8BBwAAAAAAAAAwHgIOAAAAAAAAACA8RBwAAAAAAAAAADjIeAAAAAAAAAAAMZD
wAEAAAAAAAAAjIeAAwAAAAAAAAAYDwEHAAAAAAAAADAeAg4AAAAAAAAAYDwEHAAAAAAAAADAeAg4
AAAAAAAAAIDxEHAAAAAAAAAAAOMh4AAAAAAAAAAAxkPAAQAAAAAAAACMh4ADAAAAAAAAABgPAQcA
AAAAAAAAMB4CDgAAAAAAAABgPAQcAAAAAAAAAMB4CDgAAAAAAAAAgPEQcAAAAAAAAAAA4yHgAAAA
AAAAAADGQ8ABAAAAAAAAAIyHgAMAAAAAAAAAGA8BBwAAAAAAAAAwHgIOAAAAAAAAAGA8BBwAAAAA
AAAAwHgIOAAAAAAAAACA8RBwAAAAAAAAAADjIeAAAAAAAAAAAMZDwAEAAAAAAAAAjIeAAwAAAAAA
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
0UOAAwAAAAAAAACMHgIcAAAAAAAAAGD0EOAAAAAAAAAAAKOHAAcAAAAAAAAAGD0EOAAAAAAAAADA
6CHAAQAAAAAAAABGDwEOAAAAAAAAADB6CHAAAAAAAAAAgNFDgAMAAAAAAAAAjB4CHAAAAAAAAABg
9BDgGurlIQAADV1JREFUAAAAAAAAAACjhwAHAAAAAAAAABg9BDgAAAAAAAAAwOghwAEAAAAAAAAA
Rg8BDgAAAAAAAAAweghwAAAAAAAAAIDRQ4ADAAAAAAAAAIweAhwAAAAAAAAAYPQQ4AAAAAAAAAAA
o4cABwAAAAAAAAAYPQQ4AAAAAAAAAMDoIcABAAAAAAAAAEYPAQ4AAAAAAAAAMHoIcAAAAAAAAACA
0UOAAwAAAAAAAACMHgIcAAAAAAAAAGD0EOAAAAAAAAAAAKOHAAcAAAAAAAAAGD0EOAAAAAAAAADA
6CHAAQAAAAAAAABGDwEOAAAAAAAAADB6CHAAAAAAAAAAgNFDgAMAAAAAAAAAjB4CHAAAAAAAAABg
9BDgAAAAAAAAAACjhwAHAAAAAAAAABg9BDgAAAAAAAAAwOghwAEAAAAAAAAARg8BDgAAAAAAAAAw
eghwAAAAAAAAAIDRQ4ADAAAAAAAAAIweAhwAAAAAAAAAYPQQ4AAAAAAAAAAAo4cABwAAAAAAAAAY
PQQ4AAAAAAAAAMDoIcABAAAAAAAAAEYPAQ4AAAAAAAAAMHoIcAAAAAAAAACA0UOAAwAAAAAAAACM
HgIcAAAAAAAAAGD0EOAAAAAAAAAAAKOHAAcAAAAAAAAAGD0EOAAAAAAAAADA6CHAAQAAAAAAAABG
DwEOAAAAAAAAADB6CHAAAAAAAAAAgNFDgAMAAAAAAAAAjB4CHAAAAAAAAABg9BDgAAAAAAAAAACj
hwAHAAAAAAAAABg9BDgAAAAAAAAAwOghwAEAAAAAAAAARg8BDgAAAAAAAAAweghwAAAAAAAAAIDR
Q4ADAAAAAAAAAIweAhwAAAAAAAAAYPQQ4AAAAAAAAAAAo4cABwAAAAAAAAAYPQQ4AAAAAAAAAMDo
IcABAAAAAAAAAEYPAQ4AAAAAAAAAMHoIcAAAAAAAAACA0UOAAwAAAAAAAACMHgIcAAAAAAAAAGD0
EOAAAAAAAAAAAKOHAAcAAAAAAAAAGD0EOAAAAAAAAADA6CHAAQAAAAAAAABGDwEOAAAAAAAAADB6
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
```

## File: `reference/1440x900-scene.png`
SHA-256: `54e343c9f2918dbc533ebb70bb0bd8ebbe72510147f4e3e771f234b7ddc86fa0`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdB2Ab5d3H8Udb1rK8
d+I4w7EdJ5BFwgiBsEMoFEqB9gXaUtrSAYUOWlpGaaGUQmmhUEZboEDZUPYmzEBCIGTvZTvetmzL
trbek5XYkuzII45Pp3w/vQbp/Gj4JFl3v3ue/6OdOa5UAAAAAAAAKJlaAAAAAAAAKBwBBwAAAAAA
UDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSP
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
gOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAQAAACU
joADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPg
AAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAA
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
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
3Dpr3hkCAABgVBVPKDQaDdKF1voECjgCQREIBNVKKxIh0evVNpOuvcsnEpK0QTNSlTejbVhiza0T
DDrqq9Pyi6kzCmBQyg44nM6umFlUxhXlC+xjNqd8ZcmJJRPGWSwmm9ViNOg7nF1t7R11dQ2vvP7e
zp3V4uA46YSjDz9sWqrNYrGYLeYUl9vjcLQ3tzo++mjlJ8u/EKPBZrOecPyRRx05u7Agxyo9jsVk
NpucHZ0dTmdHR9e2Hbs++PCz1998XxxMi44/av4RhxcW5OblZmVnZXp93vb2Dkdbe31Dy/btuz5Z
/uXKz9eIQ0+qzfrVM08uL5uUn5czfny+dLqytbWtpbV9y9ada9dteu5/b4jRcMzRc4495oiy0ok2
m8VqMVttlq6uLqez29nZWd/Q9Mmnq155bWlLi0MAQCKp2Hf+OaGGqIieo1mDPhRw+H3+9k5P73pV
UNjtKVEtvX5nV0QDIeypUQ3cbl+Xq+/8k1qlSrUZIxt0d3tdnr5IQqtWW62GyAadXdIJLH/vVb1W
YzZHjfLocLp9+4bVaFTSqX2fRquNfg6eYMThuVaj0eo0UQ1cnsjDd12oRXSDbk8wIvDR66Wn2dcR
IxAIeDxRqYrBoFWpYhtYTZqOTrcIbSWVPTVqI0g/7ezu20r9G7hcvm53XwONWm2L3kpd3R63J3Ir
qc3mqAZOpzty8JFBrzGlRG3G9g63P9DXIMWgMxr7NmOiza3jqNstBRzUGQUwKGUHHLV19cXFUV02
cnIyv3b2qU8986o4OOYfMfOuv14fv825F/x42/Zd+/vpNVf/UDr8i3Pzl15557rf3RGz8uyzTv31
L38g4rrxpjuff+HN8OWiovwLv3HmyScukA77B2z8nW99ff2GLU8+/cqLL7+9vzuUDt3/98x9Iq7I
ZyvlKd88/0wpUpFehQEbX/D1M6Rs5YWX3j6Q6XjLpk76waXfOOrIWf1/ZLGapSUvT0yZMuHUkxde
e82P31m67B/3P1pTUx/nDovHFzzzxD0irqeeeeWPt/6j9+ol3z73K6efmJ+fE9lGb9BJWzsvL6ds
qli44IhvX3xu/Pt88rE74zeIfEGHZdB3S1ZWxspPXhBxLf7Kd+rqG8Vw5OZmX/rtr5904tEpKVE7
u3l5RmmzVJRPPvOMEy/73jcfeuTZRx57XoyIlGR999vnLVl8fGqqLeZHph7ZIkNK9KTP6U9/8u0V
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
/Must9aaCg7Xy9b48elpCfbCnI2lDselKocYnz4z42nluMsN58oHEmnduInnPi34ZGrejMzcLINy
IIQ1bUHmeKlib8Entd+9/s/NZ1ddv9PL9uKt+cWbVi8v2DZpX9FnZXaniEudMjnFePjdlbsq1ajD
4Snbuff0k1nZazPFts+Uiytl1sIpSsIVHOxWSOOe3ZqflVD85vy1J+yq1DEBgPsITVTQXWcTFfrg
AKBFgyjgUCKJQ6+tclVkZv/0iQUrphqV4pK97OSxA0erbqsGh1JGPbNvZVZT9oqFS9c+aTHKym/y
+/7115s+qXUPaN4jb22Mz547O+cNs1HUbM9a1WMkF7nZUXFJfix5etakn1skX3BweMvKjz4NDM7i
Lt2R+4YpJ/P5zbsWC++lP+7asducmdF96Y7i7UXyxKxX5lh8/Tie3Jabl99tvA/vpYP5J6QZWRvm
ScLrLC/+zbL1/jFiFY22DS+/UrUia5F/Xq+jpsQ3b2mfZUgl5cl//7fmhRnLX5ljFK5TGxd1jDnS
28T9bdQNqorezZaaczMzt+7KEsJ5+j8+3J3yfMYtLrPqWH7euF8smebfUsfxlZlvlYmBa7Z9lLuk
UUmCFr86zddao85eW1bq9IUs7oqCN/KtWbOXvv6kRchl761a8tGtpwBy09H1OSurMrPnZa0LHIjj
v8l+JzDGynd189m1ydX/HM0Ve95c6pi/p41BfQAAEABJREFUMnPq9F+OnyP83X8e/7SwtF6t9MB9
7kDOasOa5XOyX3/OKOS6U3u3n5q6IMHj/t4b8ADAfU+np4kKunQ2UdHrBlMxAcD9IiRtdLLA/cM0
Ze3GDenlazK7BoXtLmHGrwpejj24etW64tuMdQAVRKWs2ZI7vTF/0fIDVVTZ0I6YCIu3ueWK55pQ
iV4XOjI64kK9s629Xagk0jxUFxrScFXNt9zRMVEXnVfkZtUaIFjCjOYwo73xqlDPCGu4cip6rqv2
DjJE0g8Pt1y4rOaAUMPDzc0trU03XZIHD/x/0cOjKooPnf3THwQGvZBQXcaLbyl3Xn/9vT17Dou7
Iy4q3HXtuvuaaj9cGA362MhhX9ffiV+Wbld0uLm1tdXpVu1TUvl4ih8eWXO5qVW9fDPCFGbQ6y5f
UadVdMCo4ZGXr7iuyy1CJaYhUrgprM5xReBOIJoFcO8xj/zJwqmW6nK7q1lIESnT5mQkOI/mF9eR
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
AAAAADSPgAMAAAAAAGgeAQcAAAAAANA8Ag4AAAAAAKB5BBwAAAAAAEDzCDgAAAAAAIDmEXAAAAAA
AADNI+AAAAAAAACaR8ABAAAAAAA0j4ADAAAAAABoHgEHAAAAAADQPAIOAAAAAACgeQQcAAAAAABA
8wg4AAAAAACA5hFwAAAAAAAAzSPgAAAAAAAAmkfAAQAAAAAANI+AAwAAAAAAaB4BBwAAAAAA0DwC
DgAAAAAAoHkEHAAAAAAAQPMIOAAAAAAAgOYRcAAAAAAAAM0j4AAAAAAAAJpHwAEAAAAAADSPgAMA
AAAAAGgeAQcAAAAAANA8Ag4AAAAAAKB5BBwAAAAAAEDzCDgAAAAAAIDmEXAAAAAAAADNI+AAAAAA
AACaR8ABAAAAAAA0j4ADAAAAAABoHgEHAAAAAADQPAIOAAAAAACgeQQcAAAAAABA8wg4AAAAAACA
5hFwAAAAAAAAzSPgAAAAAAAAmkfAAQAAAAAANI+AAwAAAAAAaB4BBwAAAAAA0DwCDgAAAAAAoHkE
HAAAAAAAQPMIOAAAAAAAgOYRcAAAAAAAAM0j4AAAAAAAAJpHwAEAAAAAADSPgAMAAAAAAGgeAQcA
AAAAANA8Ag4AAAAAAKB5BBwAAAAAAEDzCDgAAAAAAIDmEXAAAAAAAADNI+AAAAAAAACaR8ABAAAA
AAA0j4ADAAAAAABoHgEHAAAAAADQPAIOAAAAAACgeQQcAAAAAABA8wg4AAAAAACA5hFwAAAAAAAA
zSPgAAAAAAAAmkfAAQAAAAAANI+AAwAAAAAAaB4BBwAAAAAA0DwCDgAAAAAAoHkEHAAAAAAAQPMI
OAAAAAAAgOYRcAAAAAAAAM0j4AAAAAAAAJpHwAEAAAAAADSPgAMAAAAAAGgeAQcAAAAAANA8Ag4A
AAAAAKB5BBwAAAAAAEDzCDgAAAAAAIDmEXAAAAAAAADNI+AAAAAAAACaR8ABAAAAAAA0j4ADAAAA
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
AABA8wg4AAAAAACA5hFwAAAAAAAAzSPgAAAAAAAAmkcYCsybAAAAmElEQVTAAQAAAAAANI+AAwAA
AAAAaB4BBwAAAAAA0DwCDgAAAAAAoHkEHAAAAAAAQPMIOAAAAAAAgOYRcAAAAAAAAM0j4AAAAAAA
AJpHwAEAAAAAADSPgAMAAAAAAGgeAQcAAAAAANA8Ag4AAAAAAKB5BBwAAAAAAEDzCDgAAAAAAIDm
EXAAAAAAAADNI+AAAAAAAACa978BAAD//7sx128AAAAGSURBVAMAXOA5NLFrctsAAAAASUVORK5C
YII=
```

## File: `reference/390x844-demo.png`
SHA-256: `1e8c829369e27e26b5df907dcefed1a0e66281f62e49c61fbf7fd9d4d1b9c7d8`

```base64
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
8Brt49f25+nGeOKS0G709AXzXxvFrcx+IO/N0unH8z4JNq6OsgdSyxEOhHFny9RoiNDGbURlYZG1
kyPqM4TlcMkQlJ9ytajloiulFzOkyNJhhGnv7ZcgjLkdblcPu5qOeGHiguneVuryrGqsRMZ0B1D6
sFVOq6VZ5eqOaR5lpRYotNtk6d20+2pLrzYLq7tf+dbOEn5tbsqtRy0Zq85Kvl7FtXSzG9Jd5rCW
kWo10tH2+2PzrK2koLFj/rPzAB7v726HEydOvPf2oq5+EfgsDf9zeuR3H4cvy5w9L2Skdqrk0TsK
yeTNb/trrRKL0dN9RWv3x+90jZjniu6e3hN39B52m2qPIbTxFKMrF3485xpsS+ARNycXC//lK8en
RG58Q5o4bUawj1igkl6/eCEDTYmMnqGDm7nmdnxk/F1xYGiIky0ebrvx4950te0cJ/Ne+5BPeN5+
wnPC2B8+/gqP90/6+1unY7c1tFiUHIKY9P6bWKfOfbLj9X+Eo77D95o+OyBj+/6v9ppR403KwsRD
J4uGTAh/xU2H+UyEqcSa+0v62aTLSCKgRtwk1h10jCy9tH3TOeQW6OuDBUgpTTmZUsZ1mmtljJPa
j54w4vih/QeSrOZ6i6pvnziwN6UadTpnVfLeT+1en+poisrSD+zOJPzfninh9/qr9Qthcz1u7z7w
xW7ujAAzVJV3flfyo6EvLZvo2I3IElgfjdXJSSdSLQOw0WjqMNIOJnN1y7OWJIGx0evTJ+/duxeP
9z/+6549e/48c5qxYTdDziaj39sW77I1fueZg7Ea7wdh5hy2KmJ1WLvpPKKgD6IjUNyeNX/dSyLR
uNfDVwfGb36g/ZHn9FpURPHWg3FrfsR2uGZeknhK5H7zkXFbj53cnPwdbpLiEROCJ7/ma6OTLvBE
zo6Cq+ln4s/slMm5ItfRQWs/XRQ2WodJm8QTnbefMDQ2nLDote8/3ITH+4eN9niQcUteWqGZlySw
EB1btyl42VzC8Im6I4Rd0LqPjHfvPrR78y+aeUkz165rnZfUW9oJ774j/fJwwqZ/4r7e4/OSCL6V
kxW6mP7T1yeltWpTC7fRE9f9NSyIHvYiHCeue6fik/1731tVi4zFE+bOn0N+fap9Yq44aOHLirPb
o79RI2rm0dsxS4JaJa+nX/nOc9duMDv89f5vNp3QzEtaEN06L6kr+L4zV76pPHjiq00namFeUi/o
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
