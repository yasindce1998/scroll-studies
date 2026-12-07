# Cut on the Bias — Website rebuild prompt

**Scroll / Studies · Vol. 01.01 · Fashion & Textiles**

Rebuild this finished editorial site in an empty directory. The angle of a paper pattern can change how a woven cloth falls.

## Scroll direction

Desktop: a pinned four-plate scene begins at the top of the scroll rail. Each quarter introduces a new plate; the final portion of each interval crossfades to its successor. Scrolling upward reverses the sequence. At widths below 960 px, heights below 680 px, or with reduced motion, the same illustrated steps open in normal document flow. The interactive activity works in both layouts.

1. **Along the warp** — The lengthwise yarns set the 0° reference. Align the pattern arrow parallel to the selvage.
2. **Across the weft** — Turn the same pattern 90°. The crosswise direction is a second straight grain.
3. **On the true bias** — At 45°, yarns can shift against each other. Many wovens yield more in this direction.
4. **Let it hang** — On a bias panel the hem can lengthen as the cloth settles. Check it while hanging before leveling.

## Interactive activity: Turn the pattern

Compare three placements on the same square weave, then pick an angle. The controls expose Warp, Weft, True bias. Keep the accompanying text readout in sync with the illustration.

## Rebuild and verify

1. Use `python3 tools/rebuild.py stories/fashion-textiles/cut-on-the-bias/website-prompt.md ./rebuilds/cut-on-the-bias` from the collection root, or create the files from the fenced blocks below. Copy the text exactly; decode `base64` blocks into raw bytes. Every block carries a SHA-256. No runtime asset download is required.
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
SHA-256: `c13c61941a98d870b12515f07c1db6ced8d0aac805f98d2e6f9b0c173cb1b698`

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
  --paper: #f8e9db;
  --ink: #30211e;
  --accent: #833e31;
  --wash: #ecd2bd;
  --mat: #302623;
  --light: #fff0de;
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
SHA-256: `30b3a48f653c39b7fdd50c8762c46e0430fd70f6b4de083025cf1efb7176a381`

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
  "title": "Cut on the Bias",
  "deck": "The angle of a paper pattern can change how a woven cloth falls.",
  "layout": "split",
  "visual": "A diagonal through the weave",
  "cover": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#302623\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"32\" y=\"32\" width=\"360\" height=\"368\" rx=\"0\" fill=\"#e6b186\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M48 48L48 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M66 48L66 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M84 48L84 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M102 48L102 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M120 48L120 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M138 48L138 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M156 48L156 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M174 48L174 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M192 48L192 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M210 48L210 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M228 48L228 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M246 48L246 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M264 48L264 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M282 48L282 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 48L300 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M318 48L318 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M336 48L336 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M354 48L354 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M372 48L372 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 48L378 48\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 66L378 66\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 84L378 84\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 102L378 102\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 120L378 120\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 138L378 138\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 156L378 156\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 174L378 174\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 192L378 192\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 210L378 210\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 228L378 228\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 246L378 246\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 264L378 264\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 282L378 282\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 300L378 300\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 318L378 318\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 336L378 336\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 354L378 354\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 372L378 372\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 390L378 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"rotate(45 211 201)\" opacity=\"1\"><path d=\"M156 103Q213 83 267 117L283 286Q210 311 139 282Z\" fill=\"#f9dcc3\" stroke=\"#62352d\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M211 132L211 268\" fill=\"none\" stroke=\"#62352d\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M203 144L211 130L219 144M203 254L211 268L219 254\" fill=\"none\" stroke=\"#62352d\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M464 102Q533 78 603 102L642 333Q599 283 565 346Q533 389 489 343L437 331Z\" fill=\"#c47764\" stroke=\"#f3c398\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M479 111Q436 209 493 339\" fill=\"none\" stroke=\"#743b36\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M512 111Q469 209 526 321\" fill=\"none\" stroke=\"#743b36\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M545 111Q502 209 559 327\" fill=\"none\" stroke=\"#743b36\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M578 111Q535 209 592 333\" fill=\"none\" stroke=\"#743b36\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"47\" y=\"386\" fill=\"#62352d\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">45° / PATTERN PLACEMENT</text><text x=\"540\" y=\"398\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">DRAPE STUDY</text></g>",
  "frames": [
    {
      "title": "Along the warp",
      "note": "The lengthwise yarns set the 0° reference. Align the pattern arrow parallel to the selvage.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#302623\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"32\" y=\"32\" width=\"360\" height=\"368\" rx=\"0\" fill=\"#e6b186\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M48 48L48 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M66 48L66 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M84 48L84 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M102 48L102 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M120 48L120 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M138 48L138 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M156 48L156 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M174 48L174 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M192 48L192 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M210 48L210 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M228 48L228 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M246 48L246 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M264 48L264 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M282 48L282 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 48L300 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M318 48L318 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M336 48L336 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M354 48L354 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M372 48L372 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 48L378 48\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 66L378 66\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 84L378 84\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 102L378 102\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 120L378 120\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 138L378 138\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 156L378 156\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 174L378 174\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 192L378 192\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 210L378 210\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 228L378 228\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 246L378 246\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 264L378 264\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 282L378 282\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 300L378 300\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 318L378 318\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 336L378 336\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 354L378 354\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 372L378 372\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 390L378 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"rotate(0 211 201)\" opacity=\"1\"><path d=\"M156 103Q213 83 267 117L283 286Q210 311 139 282Z\" fill=\"#f9dcc3\" stroke=\"#62352d\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M211 132L211 268\" fill=\"none\" stroke=\"#62352d\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M203 144L211 130L219 144M203 254L211 268L219 254\" fill=\"none\" stroke=\"#62352d\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M464 102Q533 78 603 102L642 333Q599 321 565 346Q533 351 489 343L437 331Z\" fill=\"#c47764\" stroke=\"#f3c398\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M479 111Q474 209 493 339\" fill=\"none\" stroke=\"#743b36\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M512 111Q507 209 526 321\" fill=\"none\" stroke=\"#743b36\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M545 111Q540 209 559 327\" fill=\"none\" stroke=\"#743b36\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M578 111Q573 209 592 333\" fill=\"none\" stroke=\"#743b36\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"47\" y=\"386\" fill=\"#62352d\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">00° / PATTERN PLACEMENT</text><text x=\"540\" y=\"398\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">DRAPE STUDY</text></g>"
    },
    {
      "title": "Across the weft",
      "note": "Turn the same pattern 90°. The crosswise direction is a second straight grain.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#302623\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"32\" y=\"32\" width=\"360\" height=\"368\" rx=\"0\" fill=\"#e6b186\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M48 48L48 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M66 48L66 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M84 48L84 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M102 48L102 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M120 48L120 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M138 48L138 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M156 48L156 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M174 48L174 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M192 48L192 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M210 48L210 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M228 48L228 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M246 48L246 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M264 48L264 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M282 48L282 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 48L300 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M318 48L318 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M336 48L336 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M354 48L354 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M372 48L372 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 48L378 48\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 66L378 66\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 84L378 84\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 102L378 102\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 120L378 120\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 138L378 138\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 156L378 156\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 174L378 174\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 192L378 192\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 210L378 210\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 228L378 228\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 246L378 246\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 264L378 264\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 282L378 282\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 300L378 300\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 318L378 318\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 336L378 336\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 354L378 354\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 372L378 372\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 390L378 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"rotate(90 211 201)\" opacity=\"1\"><path d=\"M156 103Q213 83 267 117L283 286Q210 311 139 282Z\" fill=\"#f9dcc3\" stroke=\"#62352d\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M211 132L211 268\" fill=\"none\" stroke=\"#62352d\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M203 144L211 130L219 144M203 254L211 268L219 254\" fill=\"none\" stroke=\"#62352d\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M464 102Q533 78 603 102L642 333Q599 312 565 346Q533 360 489 343L437 331Z\" fill=\"#c47764\" stroke=\"#f3c398\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M479 111Q465 209 493 339\" fill=\"none\" stroke=\"#743b36\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M512 111Q498 209 526 321\" fill=\"none\" stroke=\"#743b36\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M545 111Q531 209 559 327\" fill=\"none\" stroke=\"#743b36\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M578 111Q564 209 592 333\" fill=\"none\" stroke=\"#743b36\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"47\" y=\"386\" fill=\"#62352d\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">90° / PATTERN PLACEMENT</text><text x=\"540\" y=\"398\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">DRAPE STUDY</text></g>"
    },
    {
      "title": "On the true bias",
      "note": "At 45°, yarns can shift against each other. Many wovens yield more in this direction.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#302623\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"32\" y=\"32\" width=\"360\" height=\"368\" rx=\"0\" fill=\"#e6b186\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M48 48L48 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M66 48L66 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M84 48L84 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M102 48L102 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M120 48L120 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M138 48L138 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M156 48L156 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M174 48L174 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M192 48L192 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M210 48L210 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M228 48L228 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M246 48L246 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M264 48L264 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M282 48L282 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 48L300 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M318 48L318 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M336 48L336 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M354 48L354 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M372 48L372 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 48L378 48\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 66L378 66\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 84L378 84\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 102L378 102\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 120L378 120\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 138L378 138\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 156L378 156\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 174L378 174\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 192L378 192\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 210L378 210\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 228L378 228\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 246L378 246\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 264L378 264\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 282L378 282\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 300L378 300\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 318L378 318\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 336L378 336\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 354L378 354\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 372L378 372\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 390L378 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"rotate(45 211 201)\" opacity=\"1\"><path d=\"M156 103Q213 83 267 117L283 286Q210 311 139 282Z\" fill=\"#f9dcc3\" stroke=\"#62352d\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M211 132L211 268\" fill=\"none\" stroke=\"#62352d\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M203 144L211 130L219 144M203 254L211 268L219 254\" fill=\"none\" stroke=\"#62352d\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M464 102Q533 78 603 102L642 333Q599 283 565 346Q533 389 489 343L437 331Z\" fill=\"#c47764\" stroke=\"#f3c398\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M479 111Q436 209 493 339\" fill=\"none\" stroke=\"#743b36\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M512 111Q469 209 526 321\" fill=\"none\" stroke=\"#743b36\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M545 111Q502 209 559 327\" fill=\"none\" stroke=\"#743b36\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M578 111Q535 209 592 333\" fill=\"none\" stroke=\"#743b36\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"47\" y=\"386\" fill=\"#62352d\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">45° / PATTERN PLACEMENT</text><text x=\"540\" y=\"398\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">DRAPE STUDY</text></g>"
    },
    {
      "title": "Let it hang",
      "note": "On a bias panel the hem can lengthen as the cloth settles. Check it while hanging before leveling.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#302623\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"32\" y=\"32\" width=\"360\" height=\"368\" rx=\"0\" fill=\"#e6b186\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M48 48L48 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M66 48L66 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M84 48L84 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M102 48L102 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M120 48L120 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M138 48L138 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M156 48L156 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M174 48L174 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M192 48L192 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M210 48L210 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M228 48L228 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M246 48L246 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M264 48L264 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M282 48L282 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 48L300 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M318 48L318 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M336 48L336 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M354 48L354 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M372 48L372 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 48L378 48\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 66L378 66\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 84L378 84\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 102L378 102\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 120L378 120\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 138L378 138\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 156L378 156\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 174L378 174\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 192L378 192\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 210L378 210\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 228L378 228\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 246L378 246\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 264L378 264\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 282L378 282\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 300L378 300\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 318L378 318\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 336L378 336\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 354L378 354\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 372L378 372\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 390L378 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"rotate(45 211 201)\" opacity=\"1\"><path d=\"M156 103Q213 83 267 117L283 286Q210 311 139 282Z\" fill=\"#f9dcc3\" stroke=\"#62352d\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M211 132L211 268\" fill=\"none\" stroke=\"#62352d\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M203 144L211 130L219 144M203 254L211 268L219 254\" fill=\"none\" stroke=\"#62352d\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M464 102Q533 78 603 102L642 333Q599 283 565 346Q533 389 489 343L437 331Z\" fill=\"#c47764\" stroke=\"#f3c398\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M479 111Q436 209 493 339\" fill=\"none\" stroke=\"#743b36\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M512 111Q469 209 526 321\" fill=\"none\" stroke=\"#743b36\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M545 111Q502 209 559 327\" fill=\"none\" stroke=\"#743b36\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M578 111Q535 209 592 333\" fill=\"none\" stroke=\"#743b36\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"47\" y=\"386\" fill=\"#62352d\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">45° / PATTERN PLACEMENT</text><text x=\"540\" y=\"398\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">DRAPE STUDY</text></g>"
    }
  ],
  "demoTitle": "Turn the pattern",
  "demoIntro": "Compare three placements on the same square weave, then pick an angle.",
  "control": "Grain direction",
  "options": [
    {
      "title": "Warp",
      "note": "Lengthwise placement. The model shows a firmer hang.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#302623\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"32\" y=\"32\" width=\"360\" height=\"368\" rx=\"0\" fill=\"#e6b186\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M48 48L48 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M66 48L66 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M84 48L84 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M102 48L102 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M120 48L120 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M138 48L138 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M156 48L156 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M174 48L174 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M192 48L192 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M210 48L210 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M228 48L228 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M246 48L246 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M264 48L264 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M282 48L282 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 48L300 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M318 48L318 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M336 48L336 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M354 48L354 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M372 48L372 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 48L378 48\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 66L378 66\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 84L378 84\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 102L378 102\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 120L378 120\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 138L378 138\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 156L378 156\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 174L378 174\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 192L378 192\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 210L378 210\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 228L378 228\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 246L378 246\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 264L378 264\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 282L378 282\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 300L378 300\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 318L378 318\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 336L378 336\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 354L378 354\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 372L378 372\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 390L378 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"rotate(0 211 201)\" opacity=\"1\"><path d=\"M156 103Q213 83 267 117L283 286Q210 311 139 282Z\" fill=\"#f9dcc3\" stroke=\"#62352d\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M211 132L211 268\" fill=\"none\" stroke=\"#62352d\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M203 144L211 130L219 144M203 254L211 268L219 254\" fill=\"none\" stroke=\"#62352d\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M464 102Q533 78 603 102L642 333Q599 321 565 346Q533 351 489 343L437 331Z\" fill=\"#c47764\" stroke=\"#f3c398\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M479 111Q474 209 493 339\" fill=\"none\" stroke=\"#743b36\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M512 111Q507 209 526 321\" fill=\"none\" stroke=\"#743b36\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M545 111Q540 209 559 327\" fill=\"none\" stroke=\"#743b36\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M578 111Q573 209 592 333\" fill=\"none\" stroke=\"#743b36\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"47\" y=\"386\" fill=\"#62352d\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">00° / PATTERN PLACEMENT</text><text x=\"540\" y=\"398\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">DRAPE STUDY</text></g>"
    },
    {
      "title": "Weft",
      "note": "Crosswise placement. The texture and stiffness depend on the textile.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#302623\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"32\" y=\"32\" width=\"360\" height=\"368\" rx=\"0\" fill=\"#e6b186\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M48 48L48 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M66 48L66 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M84 48L84 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M102 48L102 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M120 48L120 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M138 48L138 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M156 48L156 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M174 48L174 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M192 48L192 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M210 48L210 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M228 48L228 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M246 48L246 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M264 48L264 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M282 48L282 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 48L300 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M318 48L318 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M336 48L336 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M354 48L354 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M372 48L372 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 48L378 48\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 66L378 66\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 84L378 84\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 102L378 102\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 120L378 120\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 138L378 138\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 156L378 156\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 174L378 174\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 192L378 192\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 210L378 210\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 228L378 228\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 246L378 246\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 264L378 264\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 282L378 282\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 300L378 300\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 318L378 318\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 336L378 336\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 354L378 354\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 372L378 372\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 390L378 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"rotate(90 211 201)\" opacity=\"1\"><path d=\"M156 103Q213 83 267 117L283 286Q210 311 139 282Z\" fill=\"#f9dcc3\" stroke=\"#62352d\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M211 132L211 268\" fill=\"none\" stroke=\"#62352d\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M203 144L211 130L219 144M203 254L211 268L219 254\" fill=\"none\" stroke=\"#62352d\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M464 102Q533 78 603 102L642 333Q599 312 565 346Q533 360 489 343L437 331Z\" fill=\"#c47764\" stroke=\"#f3c398\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M479 111Q465 209 493 339\" fill=\"none\" stroke=\"#743b36\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M512 111Q498 209 526 321\" fill=\"none\" stroke=\"#743b36\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M545 111Q531 209 559 327\" fill=\"none\" stroke=\"#743b36\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M578 111Q564 209 592 333\" fill=\"none\" stroke=\"#743b36\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"47\" y=\"386\" fill=\"#62352d\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">90° / PATTERN PLACEMENT</text><text x=\"540\" y=\"398\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">DRAPE STUDY</text></g>"
    },
    {
      "title": "True bias",
      "note": "45° placement. The diagram exaggerates the deeper folds.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#302623\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"32\" y=\"32\" width=\"360\" height=\"368\" rx=\"0\" fill=\"#e6b186\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M48 48L48 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M66 48L66 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M84 48L84 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M102 48L102 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M120 48L120 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M138 48L138 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M156 48L156 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M174 48L174 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M192 48L192 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M210 48L210 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M228 48L228 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M246 48L246 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M264 48L264 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M282 48L282 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 48L300 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M318 48L318 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M336 48L336 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M354 48L354 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M372 48L372 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 48L378 48\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 66L378 66\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 84L378 84\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 102L378 102\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 120L378 120\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 138L378 138\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 156L378 156\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 174L378 174\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 192L378 192\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 210L378 210\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 228L378 228\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 246L378 246\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 264L378 264\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 282L378 282\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 300L378 300\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 318L378 318\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 336L378 336\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 354L378 354\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 372L378 372\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M48 390L378 390\" fill=\"none\" stroke=\"#70483c\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"rotate(45 211 201)\" opacity=\"1\"><path d=\"M156 103Q213 83 267 117L283 286Q210 311 139 282Z\" fill=\"#f9dcc3\" stroke=\"#62352d\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M211 132L211 268\" fill=\"none\" stroke=\"#62352d\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M203 144L211 130L219 144M203 254L211 268L219 254\" fill=\"none\" stroke=\"#62352d\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M464 102Q533 78 603 102L642 333Q599 283 565 346Q533 389 489 343L437 331Z\" fill=\"#c47764\" stroke=\"#f3c398\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M479 111Q436 209 493 339\" fill=\"none\" stroke=\"#743b36\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M512 111Q469 209 526 321\" fill=\"none\" stroke=\"#743b36\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M545 111Q502 209 559 327\" fill=\"none\" stroke=\"#743b36\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M578 111Q535 209 592 333\" fill=\"none\" stroke=\"#743b36\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"47\" y=\"386\" fill=\"#62352d\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">45° / PATTERN PLACEMENT</text><text x=\"540\" y=\"398\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">DRAPE STUDY</text></g>"
    }
  ],
  "sources": [],
  "method": "Original schematic, not a printable cutting pattern. Fiber, weave structure, finish, and garment weight all affect drape.",
  "audio": null,
  "table": null,
  "lab": {
    "kind": "bias",
    "dials": [
      {
        "label": "Pattern angle",
        "min": 0,
        "max": 90,
        "step": 1,
        "start": 0,
        "unit": "°"
      }
    ]
  },
  "category": "Fashion & Textiles",
  "volume": "01",
  "issue": "01"
};
```

## File: `tests/behavior.json`
SHA-256: `37b1180eb39f6c1119a40335f6b18cb63b52be6c080b023118bdd4a0e289436e`

```json
{
  "frames": [
    "Along the warp",
    "Across the weft",
    "On the true bias",
    "Let it hang"
  ],
  "options": [
    "Warp",
    "Weft",
    "True bias"
  ]
}
```

## File: `index.html`
SHA-256: `fd8ae6992ca96b949e710bcb01c5e2e337d967c98632fe21e7261c07dd067504`

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#f8e9db" />
  <meta name="description" content="The angle of a paper pattern can change how a woven cloth falls." />
  <title>Cut on the Bias — Scroll / Studies</title>
</head>
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>
</html>
```

## File: `package.json`
SHA-256: `20d3665cc479a273a8b4879c385ce2ecc555370b76a31ae68574ee3dde3414c9`

```json
{
  "name": "scroll-studies-cut-on-the-bias",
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
SHA-256: `1ca21aed2050a60111116a5e0fe159fbb3cab8ef5fcbe74bd26b2c113a0a1d73`

```json
{
  "name": "scroll-studies-cut-on-the-bias",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "scroll-studies-cut-on-the-bias",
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
SHA-256: `05a589f8c2f5e2da88929cd38db099a07c53c0ac50563b7b524fdcd189167227`

```base64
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
6yHgAAAAAAAAAADWQ8ABAAAAAAAAAKyHgAMAAAAAAAAAWA8BBwAAAAAAAACwHgIOAAAAAAAAAGA9
BBwAAAAAAAAAwHoIOAAAAAAAAACA9RBwAAAAAAAAAADrIeAAAAAAAAAAANZDwAEAAAAAAAAArIeA
AwAAAAAAAABYDwEHAAAAAAAAALAeAg4AAAAAAAAAYD0EHAAAAAAAAADAegg4AAAAAAAAAID1EHAA
AAAAAAAAAOsh4AAAAAAAAAAA1kPAAQAAAAAAAACsh4ADAAAAAAAAAFgPAQcAAAAAAAAAsB4CDgAA
AAAAAABgPQQcAAAAAAAAAMB6CDgAAAAAAAAAgPUQcAAAAAAAAAAA6yHgAAAAAAAAAADWQ8ABAAAA
AAAAAKyHgAMAAAAAAAAAWA8BBwAAAAAAAACwHgIOAAAAAAAAAGA9BBwAAAAAAAAAwHoIOAAAAAAA
AACA9RBwAAAAAAAAAADrIeAAAAAAAAAAANZDwAEAAAAAAAAArIeAAwAAAAAAAABYDwEHAAAAAAAA
ALAeAg4AAAAAAAAAYD0EHAAAAAAAAADAegg4AAAAAAAAAID1EHAAAAAAAAAAAOsh4AAAAAAAAAAA
1kPAAQAAAAAAAACsh4ADAAAAAAAAAFgPAQcAAAAAAAAAsB4CDgAAAAAAAABgPQQcAAAAAAAAAMB6
CDgAAAAAAAAAgPUQcAAAAAAAAAAA6yHgAAAAAAAAAADWQ8ABAAAAAAAAAKyHgAMAAAAAAAAAWA8B
BwAAAAAAAACwHgIOAAAAAAAAAGA9BBwAAAAAAAAAwHoIOAAAAAAAAACA9RBwAAAAAAAAAADrIeAA
AAAAAAAAANZDwAEAAAAAAAAArIeAAwAAAAAAAABYDwEHAAAAAAAAALAeAg4AAAAAAAAAYD0EHAAA
AAAAAADAegg4AAAAAAAAAID1EHAAAAAAAAAAAOsh4AAAAAAAAAAA1kPAAQAAAAAAAACsh4ADAAAA
AAAAAFgPAQcAAAAAAAAAsB4CDgAAAAAAAABgPQQcAAAAAAAAAMB6CDgAAAAAAAAAgPUQcAAAAAAA
AAAA6yHgAAAAAAAAAADWQ8ABAAAAAAAAAKyHgAMAAAAAAAAAWA8BBwAAAAAAAACwHgIOAAAAAAAA
AGA9BBwAAAAAAAAAwHoIOAAAAAAAAACA9RBwAAAAAAAAAADrIeAAAAAAAAAAANZDwAEAAAAAAAAA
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
PV0p040iJY4lVK73GrEj7LNUgprOdTk+be3URtlrgngazR0a2y7Qb09628gOtHZo4yLdM4BSFiE+
0dLhKCzCmi1tnT2ySPf8cmd4vtPCglo7h8qyttfizfEAABAASURBVPebBBJRr65v6zsH/lVzirgb
fW/v/uTLA581fG/p15Zk3RGVEhMUHdKqOM32jTeUw2qxmo2svx8TIRZ1aHUEpp6bfYoKk1aweShQ
oCTyJfm5+9aWttUp2k1zExwXjcuKK9QkZtnGtctHO3jC1KWr1yga1h+oKa1un58beaWn50sT4sbu
T5KUXVDw+ZH1+xUHmnRz54hcO5gTpSW1LD2YtY+OLt8omZ2/dkl1we7x69iYWqqKy5qJeNHGjY/O
H+ln0lRizZq6uv8tqd5TqcqOS7rClW3NifIjtO8Rkbtm9dLhcq186Zz8davqV25T1FeUqx5OSnW1
rpgw7pLrtPxI+bKC/EPf26asUqiXxMVd/QmFWU+tXjiyTqcwKa8gv/x72+r37ap+WO54UUSRSWPH
9/Mls5aufqqyelN1ZZVq5azUMV/lpeQX5I0cFT924eqnym2P3F3eOMc+kF6vKHmvWs9LKVi3Lnek
f8jQV2r96tplhVWHdh/NlzuPrg/JWr9u9dxIMlHx9JWVD29va+GCxYfW760u2afMecpxqK69o1zg
vlOTLS8c6qIT23dK7srcsqqdygZFiz7niqVZWPWRfbYuumzppsJHx8zi4Yvj4kY+ce09I81dN5Ru
ENtbfWH+w2WV2xSNR5X6cQIOraKsRkuDpNw1W9aOmSjBl8TGEVfPlL46CWO3EcbNf3RtXk1+yYlD
dfpcqdilJzSpKnZVdtPv4oKCe0dCE1HqkjUrK2wzPpyoK9/bVW8QZqzbWJA9crL0HVWwflVdflF9
2b76vAT5Vd4rIVlr162dHzmybf7KzPKNB1XVDeplCbbnpOlS+VHbi5ZXMJRu2B4Xm1NQ0Fj3vzuV
Rw9Ut+fG0W9PRpqaLCUNakWDxjRLxCe6xhqlLaN5NLWuqKy+plF371yRrT5xnZo+V7JcigqFtxza
QersuujaJrautstbOdYXNBqvej3gkq2s9Mq2zsU6c7TPoOnWexHX+nhWNMXovq5rU/S73hQsbQov
l5uiy9YUruFAU5gHLurGnFaYROQ7qTEdN0SE+IYV4BhBk4WRgKNdqzOyZj/GPYuPjMPXxychOvRU
W6fj08a2ThpMuCWZ8vb2nhElGXlm5bkLsREh7sq8EqaFjwQcDfUtez/5sqj0324ZtXElFw3G3+0s
L/v0+C++/2B0WMjMrFT1ybNdLZ3jbGLUGXl+zPToUAQcU9PNHnAkZo79e5qRJooZ0qbX2mpl2q9b
1pQrzUSalpF4Sd9MKJPHMgdqVHXtutzxV0JlNS1Njco2tUar1uhZln7eRnsFenWH3kREfBcORqeq
Udj6AOk5Yw9GlJidIdutGi/hYNWKijo9TQTmpF5yFV0UmZoYUqJqr1PpyRVKiuhUtfW0zydNX5g6
5gF82z0ChaJVUdduSo2dzNq7uvbGuiaVulutbtfYfrPolWozYduVWpZcPeAQyHOSx1QT4Edm5Mxi
6mvrRi4L25k0TfV1tvZvUWtp+xO2TW2rFeLYoxNmVk7GmKEWfGlarjykurKpsq49LymWr2uqrG6j
MYRcfsnJMuLEZBmpUqraNDoiGXk3CBPmp0483bC9svNlY15ZSWrmXOneMlWtQs2mipxGbUzwHTVx
7js1WUamzPn7QSROkoYQJavRj/Ong7a+somlAVPu4pSrJjQTfc+EpGQljE0oYqT0c023TseSKxWd
0TQdqusmJCYnd/ZVr2JM9ExN+hblCaWqQ6PRa2xfYzV19NupW92oNeWMmbZztSek38U1Ktsonsyx
dWEYWUZ2SlFD/eg92rryWi3hybOSLym3wZfGJ0lIvbq5RcPKReN+i9GXWD7mJWaktD0PqnTtQz+P
9E1HGg30PZOVM3YklCghJyeZ5jKNimbt8lj680YkS08R7z6gqqnXLomTEpWiQU3T0qz0LBJRVtag
ULFzUxmtslbJEnFquhTLSt966F+9UhfrUxpNZtrNDpO49nahm9Dr4UFXWFnwSmjn3N+P5+po//YL
vaEhQpf6ePTY6FZoCnK9m6KfXqSdVFMwAf6uBbLtnT2hYtd6/haLtaProstNYTTr+4x0Xy5tdVHf
T9PGIJHLTUHbwZ/Lq+c4Koyy/a4lO+4l9OdLAgM0F/scn55Wd82SSYnnJUSH0WDFMYijz2Q+e6En
JjyEuEN8dGjj2QuD9tRM32/q6NZF2oOkaxck9I+Olpw7Z69aMkjeL63yaLoxouFM+xM/f+uHy7K/
uWB2dGqsKCxIpWi2XmHEk1HXLwoLnBEVVn38DIGp5yYPOIQS8dgOIcPnC+kPaRNhHV0KvbrV9g2k
3rs2Z+9ln0E3br9taEx4/eXma5lYk4sHw2q0GttF4dhLe2eMWCbhkXEDDq2q3da1r9yUm7Hpcg8Q
6HW0d3z5KgmsTm+LH8Wxl16A5wulMjFRtOk1k1jnWd+4e+v6LQfVl93hhH5SiaWSSw6IEcki6F1a
dTd9BtskC1Nr+ZZNhWXNl3mNWPOlr5wwQnppl08otZ1zm8aeiBB9h9r2bmjemf+NneSy59Q+piGY
ELErv/GF0thL/zATRiaKeUStVdm68rbncukd5QK3nRpPKBVe+va0tSoNYq78jWJiNbYTFMYljj+X
x6X3DH17XHogjiMb50AI2621zfWITbr6OkATOlON4gPbHB/t5XZlfxzfhSdktWpboVJJUuSl34iS
iDHfCia92vaONSu2fGe4yOylO9df9UrVV15ihrE34PCGJtZgb6vIuK+0s0RKvw0b6I8Fk8l+hsLY
uUmCA9U0ENHnivV1ilYizMxIikxik4W2gsc0HhU2HqEJlyBVHovyogAAcD1F2JMg842bouIwXSoZ
CThU7d3JsZHXYZoPz9dnhlSiPDdUfKTxbKe7Ag7G11cWEdLSPvQHUNPZC24JOHwYnxlzkphYSclf
PnHcM83f73Rf/yC5HozswO92lv/7y6afPfmNkIigpK/NOlPTaDJc5i8qo73OaFw0/qiZorBMrJ0w
LTc3+bI9Hqk89oo9IVsRB1tfVJqxfEVuWpIsViq1TfTTKbbnX21Gids5uiBM4oJceeRleqaMMClV
PLlr/5OjOfK6radKG3bl4qzUeJk0kkYJ/KEVQMbvg07EUDxVV7xlY1kzI1uwYlm2PCk2ju6FdsY0
n29Y8X8H9K7sYsxjIzJyM2XCy7WiLG3MEBy+uy9oePwddeNOzc407uvu+ntmMgdp2+Za337D1BWb
belGhDzv4dyM+ETb60VDTLZxx3Mri2rJJDiOayKjHW2nwZNlLcm43IwPGpJefeGkq73E/Ku373Az
8sWJGQmkura+ulUj66hWmZmk2YliRpw4O4k52FjdoM2JqK7vIEyaPAUFOAAA4LoaHsFxI6eoENvq
pMG85vNm+0ouJvOAWtNL7yGelxAd2qzuslWwoX9f9JlMrJnvptkxidPCRwKOrouGXkN/kMC1ysGX
8OX5JMxL5gv9ggcGzPSvHPudPG9vqR//vPH65VOf1Z1Z+fM3t/zo4eTp0sR7Z7X8p1nfdelfZib7
VL44rBQ7Vd3qAYdtuAQhWlF8bv5TchfHTptUNWV1BiJ9cF3hU3OdtmV1Wg2ZDEYipgej0rTSq91j
Rp6z9Ar/+CPrGKGM5hptQll2/lqXl2B07FevbaVXhccUL6AXilX0J5dAcvXL3ZfQ1h2oUROevGDN
uqVOcyJMeo3GMOF+qW2CxtjKiqzOvnro0FgYXWt5ZQMhycs2rl/tVCLE5LhK/1X6DvWlkxccV8J5
EsfMEWGEhDaEWixf9tTKJPf38G3DhXRkzBB9fbtSS19Zodg+tMTt76hRHj61q+DbR8oobW+nKw0j
ctN75moYRzu0N6r1uS6/qy+lVlQotLZKMYXrs52+6Vi9Wksmg34Xi+3jidr1ZEyJUJOmY8y3Am1P
24gOVprxcMHSSE8Fl0yIbSfa9hbbzyPn9mc1atu3oVgaMTwkzVaGQ0ZqVXU1dantjXqeLMM2d4Yv
TU6R8RSNnyvqIu2T75Intl41AACA20yFGhyUt5dXXKRYeXZoMMUZteb6BBw0zkiMDnPUywgLEvDd
V/tD4MdIxYFq7VAtmMa2jvTb4shk+fB8ZmTMpOnGqZb2H299P2hgMEkkcHwp1t/vegYcVI+uv+DF
9/7vicWL5qbMmJOkPnn2wukO5wf0X+yn/ybEIOCYolxYy+qmJKJ/c0tpT6WqTOFyn4Rl7cUzhJFj
/2jX1lU2TGJGh+1gpMm2FQZUNeXKMU+gU1ZUX+XyPe1gpMnovqv3V7e4/BNcJE2zFd9Q1xyoG9MI
Jts9tG8ZmZLkaieKtc9qEQpFwjH9NFXtIRfGIRgU5Q1q5x9opvbq8hMsvXAtjxc6dqKz9QrHdlRZ
taKq8bJtwJ6orG4f83zq2jJFN/3JmZJk73WLYrNSIghpKCs74ZGSQaqaQ6oxr6ymruoI7fhJhyov
uvKOcqzH+dVJKwxjXx7l0i94+tSuQpiYEcsQc31ZRf0Vd++W98zVSGIzEkNoiFBedvRaMyOaO+n0
9IhFkpAxL5eu6ZBicqviMdKkeKmtDmpV3ZiDY1XVFfVjHknbM4Gh3yBlVSrPvZySWHkqbavmyvKx
7xldU3k5DRZ5cU6j22w/Q+ihK2tKyxq0JDI11f4Tgx85NzWSaBvKSm21RWw/o1CAAwAArq/QYCEZ
HGSNNzjgoKY7LWJyodegv16zZpJlkXcmTLtjhjTz9njiVgnTRnv457ou9psmWejE28d7RkaSf1BA
U1vnDze/16vvP2cyWQaHJqYIfX1DfK/3JfmBAUth8UfbSyoGyWDUrJhpt8c6f9W2kEo/y/P1vT4L
4oCrbvWAg4hmLVuRKSQdZZu3l10SDZjaj5TtOXTlvIARRtoG+yv3lFQOd5t1reWbf76xrINMjmT2
0hz6o6etZPPr5cP71bVUbNu856pdPH7S4pULI4i+auu2PY1j+zy2lVN3VzSO0xGSzMrLTSa0EYre
PqQePl9dU+m2txUsEWY8nJvo8hIqYtvF3+7q0oq64f1qFB9sXF9U78rvF33l9s2lJ4b6evTlKN5W
XG8m4szl9oUtbdEG7S+xNaUjjyH6xrKt6zdXXSFgMivoMxwZfrE0J0o3v16tJ4x8Se5QVVexfPmS
FIaoSrYVHWof+2tH33Joz+4jk7syP6J5zCvbuG/rtr30GRMXLnYUlZz4O4qR2H5Jstom9SWnymck
YrFt8IttrIQzT5/a+Ji4+cttK6Gqdm3etm/MW9GkbWlxnIN73jNXI85YvjiRNlBZ0eZdJzRODWHS
tLZoXNoTQ6MNesTq8t2Vw6+pSf359vWbSiabyIgSF+el8Ih2P/2WH24lVn3o7c3FDZfsmrZnroyw
9a9v3nFpUqNp/HS3e2KsyIy8TNuLVlpcPPr20Ct2FJcoaUNmL5vvNNBGkmBPjpqrFR1EnJw1VExX
KMtIFpMORXUzISE0lEG+AQAA11N4iK3sq9loJtenisPEWvGgAAAQAElEQVS4AvyYiODR34Rn1Nd8
qWXCZJHiGVFhxN0kgcJg4ei0FOXZTuI6L2+vGXMSA4IEre3aH/2uxMgO0DtpunG+f3QZo5gAP3Ij
7Nr/xY9f+luf0SSRhcfOjnP+Ur/ONohjejQGcUxFqMHBxOUWrFe0bjxwsHB57Y6MdLlMzNgGmTcr
qmvVbMyyouz5V1jvgx+XuTLng/VlbWUbn1CUZqYIu+ttm/Bk8jSdonZS/UWhPH/dGuVz2xR7Ny6v
KJKnJ9o6DG2skF7hb1Kox99WnLN2jUL189LqopW5e+RZaYn2QewaZW21olkvXrR5fnbSlfebujx/
WfVzJcq961c0yOXxUsbQUv95vdqWJhSsyY5zeRC8MHXZw/JDRQpFUX5eRUZGDFHVVCu7iThNLjuh
mGj3LyQlRVi97X9zdyRnpIo1iirbuBYmftnG1TmOAfOihNyVC8oKDypLfrysOl2eyGgUn9drzUxi
eqK6RvnVviptRsmJnWsfL01Ml0v0ddUNttdIumjjxsVxo0tyPrx+TcOaLVWl6x8/lJg5Vx5ja0R9
W+MR+swkpSA5d+7kS5kwsjSZ2vbKFsvTZabm6vo2eozirDWF+UOrVEz8HcWXpuekvK2s37t2RXPW
3GSpkJGkZufl0A6kODUnTXxgv2LbD1dW0jaJZJjIjKWL50oZj57a1UnmFKxb2rh+t7Jsy8qy7dKU
dPqasuqGI9VN/LwXd6ydLXLPe+bqRPJH1xc0FBTVVm7738qiiJSM9CQp0dTVVtfrsza/tmm+C0Ui
pBk0GqsqUVYVLn9id1aaVN9cqWhmSYRcHqOY3CAOUcKyjWvrCrZUVm5bmfteSkaySFVbreq2v3Nq
bW0w8qNIMrtgY37jmuL6nT/OO5CWQb9naTbGalV1tkZjMtbNzZ117WmCZO6qNbm168saStZ+T5GR
liRhNI211Uoat8UsXLsqY8xcOPsgncpu2wikpNlxw1+SJM1OEu6vtn3nJnxlpSoAAADPCrdXd7/h
BThGxEklHT1D1yBUHdpZcZE+3ty+2Jw0Lezzk62O2y0d2ttkEYxLoy28yPQ5CQKJqKtH96Pfllx0
Wqa6td84zd/PUYo1jGH43t4mq5Vcd180tP7wxV3bnv12yLRQL29v1ZenHWGZUdcfGB4UFy2pqm0m
MMUg4LCNo87Z9JJ07nvFOyqqq/erqu13CmNSMh7My12SJx/nj3Lx/I2vFqe8XlRSVac4eMDWg81c
kb9yqaRiTUHtJC+IixKWb31VVvpeSVmNQnFQTQSyrPw1+WnKzc8o1ELh+F0WyZz1Ra/Kd7y3o6xK
caBNYb+PkSbLc/Nz8hZnjF+ZQzJ7bdGrsqLinXS/lY5v1BBZ1uKCglXz4yYzbV6U9PDW4pjioh1l
1Q3VBxpsaUXumtUr0tTbfjjhzqpYvvpXa9Xvbd2+t7qSviLx8oXZeSuX5CSNvCI0nFr/hnTW9u17
qutrKlW2xywsyM/PIjsLLhdwiOKXbV6TV1pcVFJTqSRCaVpW1uKVKxdfsiRn0tINb8TtKy7+4JCi
qkxJhppCnpm3cvGy3IRriQAY2ZLCzcvLiopLKg+qiECakpmRuzQ/d7Zk9Ekn/I4SJeStX68u3Fqq
bKgss13eZ5SxOVkJIj6RZDy1scCwpahKpTiosr0JYti52XNtkZAHT20iJHNXFxXPKi56r6y6WV1/
sLSenm5yRs6q3NyhC/vueM9MhDB15Ys7ZB8UFX9Qqeyor9xbbxtpkJ6zIjsv1cUeuIh+17yWWlxc
XP55feX+eltN4qX5BQ8n1m1ZOclZKjTkWly4M6ZsxwdllTX1lQcJE5OxYk1BjqEov1bFCJyPT5T6
aFFxfEnxrtLK2soyR01Tnjhx9sJl2UuXZ7tp9Tnx/HUvFSW+vn1HRX31QeXQLhYsL3hq2dxLpq0x
0qR0GalVEp591MbIEyRnyHjV9WYiS0uVogAHAABcV5FDBThu8BIqIyLFIn8+zzGVY8BiPXehJzaC
2+W3o0KDA/zUfUbbGVmtg2fUmpkxERPffFpqrCg0qFff9/SWkq6eMcOS+63WLtYcZq+JTmOOGH9+
k6Gf3AjKts7VL+56dd2y4Cixt693yxfNg9ZBk86WxUyXYgTHVORl7FASmNpMLfvW52+pJgsKSzbm
3AoLEpmaduR/v0gZv6L4VefqoZOn3lewbItC8uDW4rVzb0QDag5tXrZ+P8nasHOLu3qecAuh758V
6/fr5Wt2bF0S5+kgCm4KGV+7n3jMgjvj1z22YIIPpn/vqjt7oiNdW5jQaDLr9MYwiWvjkOgmVqs1
KDDApa003Xp/P16Av2vfWu0XekNDhL6+PhPfhB4b3SoqAk1xnZuC9pIGJ9UUTIC/a3+BtHf2hIpF
LjWFxWLt6LoYFeFasUmj0azvM4aKXWuKi/r+wcHBIJHLTUHbgbYGcd1HR06+uruK3FCPfWPOD741
v7NZrW44R6aGU60dDa1DU4/FQv+s2YmE406f7zp2+rzjdniwcF7qjAluGBItjr1zhtViLXjx3frT
lxmpLubx5MFDq88OWK2Vmu4bMIRjWExkyKvrHhUHCQwa3enPGv1E/olfm6Vs7fjuL3eQm51EHFL2
j/cId9zyNTimHFanu6QUSOuBorer9UQ6f7Ecyy0D3NxM9tK5zneoPy0q2q8lIRm56Ug3AAAAJm54
BMcki196wnSpxGv4tlbff9FgJBwniwwJ8LMtzuLjbVspZoJb+QX6x9wRR2/8YVfFZdMNSms291ks
jtu+3t5S/o0cCtrW3v2DX7+j7TUIJKLp9ySZ+mzDghJjXRiuAtcNpqhMMboTRSufKzMlyOcmyxhW
o25T1tXaVt6QLV1XMAf5BsDNzaTcs6bgbbV0doY8RkL0alVznaJZS4h04eq1CyMJAAAATFiEZGpN
UaEYnm9UaOC5rqHVVc+ou9ISphEu8/H2mZc6o1OrmxYWTM9uQpvwfKanJ3r5eJdXn/jgE8U4j2zt
679NNDRDNybA/5zpRpZTOd/V+8Mt7xX932PBElHM7Olsn4kJ4E8LDz7b2UNgKkHAMcUwYnnWnEZF
u+rIvmqtwVYKJHXRsozM3Jx7kxBvANz0JPEZGbOq1e2K8qNavVkoTU5auHTl/OycrFkSDN8AAABw
Rbh9Io9AEjhgthi0ejI1xEVKRgKO1s7ulOlRvj7cHlMv9OMLo1z4MyV29nTGn2lq7dz81sfjP/K8
0ZQgCPC1l2IV+vqKfX21AwPkxmlr73526/uvrHs0aHhmWVxUKAKOqQYBxxTDj81Z+6sccmvjJ6zc
+a+VxH2ki4sqF5MbRzJ//YHq9QTgavjSOau3zFlNAAAA4Fo5ynmGzYigH/SGXqvr0xr6unV6rd5i
tpAbJCxYJPBjDEbbYASLdfBspzbuVqpVGZ4gDYwIvmjo/+n2UtPVXgUrIWeNxriAodoxMQF+2os3
OKg62dKx/pUPXlrziI+94M6MaWGfHm0iMJWgBgcAAAAAANxsnvvD7t/t2P/Pqrq2jm76qVAsCk+I
jEtPTF1858z5KdNujxVPk/AFN6Cywwzp6MDsZrWG3DICggKkt0XTG8//aY96eBjL+Nr6RmcYhfH5
flNgYV1FQ9svXy9z3I6Lwhj7KQcjOAAAAAAA4GZz0WD8x6Fa+kFvBwr97kiYlpoQdXtC9G1xkX4i
f/ohkdkeNmBkDd0Gg1Zn0Or7LvaRQeJpsRHi+pZ266BtT7o+k/Zin9jFtX64yMvbK1YeT2+8+/Hn
NSdUE9zKNGjtMJoi/IamwAT6+hrZG1mJw6Hii1MvvXPgmccXsuYbOWUGLgsBBwAAAAAA3Mwu6o2f
Hm1yzCbw9fW5TRaRGh91e2J0any0OEgQJGWCpLali60Dlj4adnTradhB/7VaPLIyKc/XJyYsWNXZ
7fj0THuXODCW3OwiE6P4Av65zu7XSz91acMmQ58j4NAPDHSbp8qaOKWffNlw+vzJlg4CUwwCDgAA
APCgfqNrV9vMAxar1eryVhbLoHXQ1a3onsxmS7+Xa1vRHRlZs8+AC3P4B20m1RSDaAqbSTbFgGUS
+7I3xUC/l0sbEesgMbEDZpebwuVXir5MFte/QQYm1xQW61cvUPP5PG8vF1tniqGtUdd8nn7s2v8F
/TQ6LNiedNgGd8RFSYRhgfTD9jj6fXSxT9+t7+vW6zW6AZM7r9XHSSUjAce5C713zLDw7DUdblb+
gf7hCZH0Df/L1/YODLhWAKXfaj3UpQ3w8ekdmFrDJZBuTE0IOAAAAMBT6J+zhj7X1mi0Wgdp/83V
rWj/l+7MMOja4HLLgNU4aDa7+Ne2lXZK+1kvF/t4k2wKC5rCvqMp3xT0pPr6Ta42BZnaTWHbymQ2
j60EyfB8iM9N1RU/d6GHfnx8uJ7eFvgxqQlDYUfyjMiAYIF/sIBMt9UoZQ0mfbfOYCtTqjfq+sm1
CREFiAL4OvvrSL+PVB3ahOgwcrPyIrI7ZxAvr/fL/9Nwpp24zjw4ONXSDZiyEHAAAACAp9D+Xqh9
pcaJM5rMOr3R1a3oJlarNcjFeeyabr2/Hy/A37V1mNsv9IYECXxdudxKj41uhaYg17sp6KXfwUk1
BRPg71rtyfbOHlebguYUHV0XXW4Ko1nf53JTXNT30wgmSORyU9B2oK1BbhkGI/tZ3Rn6QW97e3sl
TAt3lO2gqUekJFAs4Iun2VY8GWAHHNNYaNjR12MYtE6mbkd8VOjRpnOO22fUmps44IhMiuKL/Nu7
ev/0/iEC4GEIOAAAAAAAAMag6Vhjawf92P3Jl/TT0GDh7YnRtrAjPjopJiwoIph+0PsHLVZDr6HP
Hna4tABtXKSk/ozabC/zQYOVCz26sGDXcitOYPyZ8HgpvfHL1/eyAzdsdV64dSDgAAAAAAAAGE9X
j76i5hT9oLf5PJ9ZM6JSE2x5R0q8NFAsEjrG1AwOGvVGw1DYoWP7rlL0JCY85PTwMrG9BuNNGXBE
p8R4eXuVfXq8ruk8AfA8BBwAAAAAAAATZTJbvjzVRj8cn8ZJJY4FWWjeERMZYl+A1jbfxGw0O1af
NXTr+y+3AG3StPC2Cz3mAYvQj4mUBJKbjkAsDIwMMRhNf/wbJqfAdYKAAwAAAAAAYJJa1Br6safy
GL0dKPS7I2GavWxHVHJcZHCUmH4QW/FaS1+P3qAxGLp1fd0GxwK0fnze4rtn9hqMkiAhuRlNu11G
/33zH4d79ddalhVgghBwAAAAAAAAuMFFvfHTo030w/Hp7fZhHamJUbfHRwWHBolCgxz393Xrzzec
NWj1vr6+N2u6IY4J9RP5q9SaEvtyvADXBwIOAAAAAAAA9zvefI5+kH222zERIanxttVn0xKnzZgW
NuOexDM1TfouHbkZeft4S2dG0RsvvVNOAK4jBBwAAAAAAACe1dbRTT/+ebiO3v52zl3/u/y+6ek0
41DelBlHRKLU14+pVDQqGtoIwHXkTeDWpPl03cKvZywsLNcQyYcQKwAAEABJREFUd9Ec2rww4+sL
11WoySRp6vZtXvPDvIX3Z2R8PSPjWxsOaSe85VdOxwMnCAAAAABw7f5a/p9Xdn3i7eMdnzFTGHqz
LZ4SEBQQnmBbGvbVkgoCcH0h4AAXmVp3PUkDiCc2K/TErUwt+wrXbCmtbtCIZi3MW7psxaM5sptz
RiIAAAAA3OIcGQe9QTMOUdjNs4SKL89Hdlc8vbGzrFrddZEAXF+YogJThba+qk5PmIx1OzYvjuMT
AAAAAICbGM04WPPAj1csmp6ecKamSXeB+3GAF4lLT2AC+I2q9jc/PEwArjuM4IApgjXp9CwhEmmE
BOkGAAAAANwC/n6w9vc793t5e09PTwyJFhOOi0qOEYhFPbq+dS/vNg9YCMB1x70RHCb1iQPlFYeq
G5QtrWqtgTACsTRh7rKVBbmzx+8Y645sXbl2r0a+ZsfWJUMDBEztZeu/V1htILLlxcVPpQ5Nf9Mf
Kfzh2jJtxrrXNi+NHHpKU/uR0g9KK2vr6pr1TEyiPC0n9+Hc+bEiMvI8PyysZuXrXt26NHbsUWgP
bfjh+gPaxIJXi1cmDH9J33hoX2lZlaLuhEorlMnT5Bn35uZmpkqYkc00hzYvW7+fZG3YuT6mbtd7
uypr61XdjDAmNWfVuoLsuAnN1NO3HNpXUlZTV3dCqTUw4vjEVHrYS0YP+/LNe7Rs174Dito6pZaR
JqTKM3OXLclJGpoqoqt7PT9/l8p2s6204JulQxvF5BW9ul7uNJ1E01TuyjHrjmxetna/o96GuvTH
OY7nTSnYVfRwHJ+eRUVZZY2irkml6tATwohjZKmZ+QWr5scxxEWmlk+Li3dXKppU9J1DBGJZQmpq
eo7TCQIAAAAAXE804zAY2Q3ffSD2zhk8f35n06TL2d1gwVHisBkRFot13bYPNL0GAnAjcC/g0Cp2
bS36nJHGSiSxiSKtWtWhVdWWbfnxkep1RYXjTW0QJaUniveqG2uU2iVxUvtd+qZDjfbvPVWtQs2m
iuwdZl2roq6NkGR5qtjxZLq6PRvXbau297+F4hgh215f2VZfuXdHRsGWwodtsQg/MiM3TVh9sK6s
Rp0bO+YY1LVl1R2EScvNGA4+dE27C3++pbLD/nQRUjGrUhykH6WlCwq3rs8Z22ln1Z9uXVNTqTQw
9JFCnlrfpijdlK9mi682icOk/nTbui2lSvvZMSFSWayQYbWK3UVqsTwjVnT5bdmWsq1rC/fbf6bS
2EjMahqqy+jHe7uWbdiydo6EPpM0fdkKfVnp3no9T5a1JENqP1omcujG6DFXVSrNEz9mJi575Qqh
UlFRVt/NyBbkZkTSp5MkJdsSK11radH2ErVYJhNLE4V6DU212pSVu9ZX1y7b9uJauQvBhK5xz8aC
bdU0IxHHy7PipSJW09JWV1asZJIz1s++2Yo7AQAAAABHlFc3dPcaXvhhnvS2aEbAnD2mIoOEWwRi
YezsOHrj5ff+1dDSTgBuEO4FHGL5yuKyDXGjgx1YTWNV0cbNZZVv71Skb5x75ZFdwoSMJEFldVN1
izZHanuYTlWr1BJGKGD1rdV17cuSbBmESd2goF18WXKqo9OuO1FcaEs3xBn5mzY+LLfvV6P4oHBD
UXV1UWFRfLG9byyRZ2eIDx6or6hULYlLGu3tqxUVCj1h6Fdljjv1iuItNN0QyvM3rlsyP87eP9e1
lm/btLHs4OZtcxLHpgCs8mC17MHCXasdwYdG8d66NcX11e+VKDLXz71y397UVLphU6nSTGQL1qxf
nScXj4wcUTfqhVdIGUyNewo303RDkLJs3aaCe6W2h+kbd29fv2V/fcm2rfJXN80X8yWzl+aLWcW+
+vpI+fJVl80XJnHMfOmc5atnt+xqLq/vlsiXFKx1ihtEsXmFb+UnRY7eY2pXlGxbV1RTun1fnm2I
B5kYrWLHe9V6gXzNS1uXJ4xuZNK2qInLQ0EAAAAAANzni4bW77/wzss/eUQSE8b4My01zVaLlXCE
f1DAjDlJXt7e/6yqK604SgBuHO7V4OBLE5zSDYqRJGUXFGSLSYfiQNN4q0jzxanyWEI66qrb7Q9j
VUdq1SQiY+XiRMbQWN3sWBREq6xVsUScmC6zd6l1SppZ0HAkc/X6oXSD2OKMh9evXUA766rqijrH
KqSS2blzYwhpKCt3OgZT65Gyo3oikOemO/rhppaq4rJmIl60ceOjQ+kGsfXhc9asWSYj+uo9lXTf
zpi0gs2rR4Z10M5/fi7dS1udot105RPVKWtK68102zWF65ePphuUUOqcFIzB0nOpZwmTsmr9ULph
e3zS0tXrbHvsqC6rnehyq5M65isTxl1yzPxI+bKC/BQeq6xSqNmJPo2J1WhtgzdkssgxkQhfHBcn
RtEPAAAAALixWs535Rf+5cy5LlFoUNK9yfwAbvyJyhfwZ2TM9Pb1PnLs9Oa3PiYANxRHV1FhNS1N
jco2tUar1uhZln7epreNT+jQm4joij8KGGlqspQ0qOoa1KZZItJep2glwjnzMzIby3aXKI82arLn
SrSNR5poJJExN1Zi35GaPph2suXZcumYy/xSx5AN23AP/VwJjSqEqbnp0rI2VWWFcuUsub1HblLX
lNUZiHBBrjzScdhqRUWdngiz5qRKxx6aKDI1MaRE1V6n0pMkp0EoiZlj98tIE8UMadNrbfU4r3Ci
dC9VtkxGvni+bMJDE0xaJW0NwkvNSZeNed6h81IPtc8Enmoyx3w1uvbGuiaVulutbtfYMg29Um0m
bLtSy5IJVuLgC5NSIomiuXTLFmbFg7nzZydJMG4DAMDzBgcv6vpd2mLAYqEfrm5lMg8MWl3f14Cl
30j/de0yqdVq1RuM3t4uXCUatENTkOvcFOzAIJlcU7ADLtZHtFoHr19TDEyiKcz0X1e3Mg9Y+vpZ
s3lMUwgEfB9vLFPgKRe6df/z63c2P503e2ZsUtYs1ZenL3b0kimM8ecnZN7my/M5eqrtp9v/brFy
bWoN3HS4WGT086INm0rqL1e3xsSOP0ZAJEtPEe9WK2uU6iUyfnO1yswkpafIEsSpESVlDdU0qmBa
FUpbyYyMFEfKwOrVtoEdEmnEpVNfmEgp7e1r9drhARuixOyFst07VVXldavktrkYLA076lkizqLh
iOMhrFbVTrvnbOWm3IxNlztAgV5HI5rRAQVCiXhsXsPw+ULaLzcR9spDF1i9xn7MshihC3GCXqOh
TRohlV06nIERx9K8Qq3r1k9stMSkjnm8A2vcvXX9loOXq7bE6lwYEyJMXV6wTPHzkvqqki30gydO
mTN/fnZOTrpcigqjAAAAADAl9BnZNb/76/88Mn/5ovTp6YkXTrefbzg7NUty+In8Z9yT6Mvw6prP
Pbvt/QEsmwJTANcCDlNrWaEt3ZBmLF+Rm5Yki5VKIyUiolNszy/Yrbrq5pLYuUmCA9VNR5RaOfN5
o57IUpKlfKEoI1lYVlWnaNeQBoXKXoBj5PL+8P+vPvpAlJCTm7yzqOFQ2dH8ufdKdE3l5Q00Mpib
O2tk3IPjyZhE25iOy4wfYIRJqTdqugQ9HJ5trVYytWiOvG5LN4RpuSsXZ6XGy6SRUinNbdrL1nyv
sJq4lplIZq8temv+gYojdU31iipFfVUp/SiKWLjxpY25kZilAgDgEV5egSJ/l7YwmswWy6CrW+n0
RqvV6upW9AK1vx8vwN+1XwK0+yEU+Pn6+kx8E3pshn4TmoJc76bot1oHJ9UUTIC/ayM9+/pNrjaF
xUKbgnW5KYzmSZzURb1twMgkmoK2A20NAteXxTq4veTg0VNtP3/qwbAZkYIQ4ZkvmgZMA2QqEYhF
0+ck+Pj6nGxpf+b3fzOyU+vw4JbFsYDDpLJP+pA+uK7wqblOhRlYnXZiFSLEKRkJTHVtfXVDHdOg
JTHz59p7tolzkpiDdfROUkPzDWlqmmzoyRmx1Da9QqPu0JNZYypBsO0q2y7FstGZDowsIzuluKFe
UaFQz8lQV1QqaVaSmZs6MviDEcportEmlGXnr713IrM9JmX4mFVtetMs0QT/UOEzEqmQKPValdY0
d8zID1bbaqt0IYmQ3ICBDtq6AzVqwpMXrFnnvP6uyTHexPVft3yxPPdhea7tpq7laGXpjq0ltQe2
v56TsXG+x14PAAAAAABXVR1tfuIXb20qeChJFjlzfsr5+rPd5yZaE8/TgqQhsjtneHl7KRpan3tl
d7/JTACmBo7NoGNZeyEHYeTY+gnausoG/YSegJHYynAQtWJfWXUbEcdnyGy9dr6U3uCxjftKy5tY
IkjMiBWNfbzellmMGSxgWx5FS7OQ+ESnehN8WXpuqoBoa8oVTYpyW1ZCI4/E0VyEsUUn9HCr91e3
TGq6xkTPMV1mO+Z9h1QT34s4RR7LEHMdPewxozj0trVvaZMnzhoJfRhb0sBel8Eejuk2QqFoTOZi
UtUeuvpwnasQxc3Ozc/Ptb0ebQr1xN4+AAAAAADXi7qr9/u/fre04ktfhhd753TbfBA+j9xoYfER
cXJbuvHPw3VrX/or0g2YUjgWcDDCSFs5B+WeksrhJTl0reWbf76xrGOCzyCSpdsKfKprqtVEmDQn
yXHdnh+ZKo8k+oZqpYEwCRmJowU3RImL8+QCoq/avrWiZbhLb2qp2F50UE94KXlL5M7jOvixc3Nn
C4mheseOHeVthCTn5iaM+XrS4pULI+izbd22p3Hsii8mzYmy3RWN4y0DM1GixOzlWSGErS0qfP1Q
i3PXXa9ubL/CHhjp/CUZYsLWv72t5MTwY1j1obe3ldETicldnj40xIHPSMS0fbRqldbzEYdQbBs3
0l1dWlE3fEwaxQcb1xfVuxoQmdoP7d53ZExrEJ26Qam2DXlJEg6lVOpD721Y9/MN2z9XT7W5OgAA
AABw6xkYsLz0lwPPvPS3C1qdKCzotgUpElkouUF8GJ+4u+KjkmMGCXntg3//+o1/WlFVFKYYjk1R
4cdlrsz5YH1ZW9nGJxSlmSnC7vrqWjXLk8nTdIpa7USeQhSbkRhSpu4mhCfLSB5OMoQyebK4pM32
DDQBcR4fwo/NXbOqsqBIUbll5fJ9GfIYka6trtq2lCyTsmptXsIlU0Ck8my5sKpSVVNPO84p2VmX
rmMizlm7RqH6eWl10crcPfKstERbB57VKGurFc168aLN87OTyDXjRy5cu+aI8hcHlLvXL98tlKUP
H/ZRlXRVcfGjl523wpdmFqxeUFd4UFH0zLJDc+RxIUTdYDsqwktcVrBSPjJBRZyakyY+sF+x7Ycr
K9PliZEME5mxdPFcqSfmZwpTlz0sP1SkUBTl51VkZMQQVU21spuI0+SyEwqXBnGw2rqSLTu38KQp
mfLUSCHbrqprUCg7WCKQF6zMGlqKhdWpqg5UNpDE5JX5c6QEAAAAAODGq6lveWzDG/nfzHxk4V3T
bo8LiZK0Hj3D9ntuSPhliMICY2fH+fIZ88DA83/eW6lQEoCph3OrqNCDJzUAABAASURBVIjnb3y1
OOX1opKqOsXBA7a6F5kr8lculVSsKZhYwEGEiRkJTGUNS2JTnSp6SpLmJAn3V+uJbSnZMcU2iCjp
4c3F4uJt75VV11aW1druYmLkeavWFGQnib7y9NK03IyIygMdhAhsC6x+NUqQzFlf9Kp8x3s7yqoU
B9oU9vsYabI8Nz8nb3GGmypB8KX3bix+RV60Y2d5jVpVc0BVQ5iIlIwlBbmZ0isvoxuXu/4NYcLW
4g8q66sO1DsOLC13RX7B0lnOxyXJeGpjgWFLUZVKcVBlO4EYdm62ZwIOW+NvLY4pLtpRVt1QfaCB
kJCU3DWrV6Spt/3QtYBDRIOqdaTyc4WitqzkILGNBoqRyRflrFi1bC4qjAIAAADAlGY0mV/968F9
R0787MkH4mPCZi5I1bZe6GxuNxs9PkPE28c7OiVGHBtGb5851/XzP+1pOd9FAKYkL2MHsjcAAICb
R8bX7ices+DO+HWPLZjgg63WQXVnT3RkCHEF/SNepzeGSUQubeVYOiQoMMClrTTd+kksHdJ+oTc0
ROjq0iF0q6gINMV1bgrbKiqTagqXV1Fp7+wJFYtcXUWlo+tiVEQwcYXRaNb3Gem+XNrqor5/cHAw
SORyU0x6FZWPjpx8dXcVAQ/w9va6f27Kd7+ZGSEJtFqs2rauzia1h2IOL28vSWxYWHwk488MDFj+
8tFnb+89MmCxErhlSMQhZf94j3AH50ZwAAAAAAAA3KJobPdRVd3+6hNL5qc98WBGaFw4zSAudnRr
VF26rovETby8vMSxkvAEKWPPPatqm7aXHGzr6CYAUxsCDgAAAAAAAC4ZsFhLP/nyo38fW/p1+ePf
mBMkFdMPU59Rq+rStHZZzANkshh/RiILC5km4dkH7yhbO15650Bd03kCwAUIOAAAAAAAALjHZLa8
93HNBwcUC+9JzsmYdfcsmTR5Gv3o69brNTrdhYv034k8jw/Pxz8wwE/kHxQRLAwLdNzZ3tX75w8q
D3x+kgBwBwIOAAAAAAAArmIHLB9V1dGPsBDRNzJTs+9OSogJDwgRhifYVgU0aHRsP2umHyaW7Tdb
ByxeXl48fx7jz+f5M4w/Q3MNXz7P+Qk/VSj3fnq8qraZAHANAg4AAAAAAADOu9Ct27H3CP0IFPrJ
Z8beeVvMXbfJZFESwQS2bWrtPKPWnGpp33ekvkfXTwC4CQEHAAAAAADAzeOi3njwP430g95mfH3C
xSJxkCA8RBQWIooOD5aGBnX1GDq0F7t6dJ1a3bnOHlQPhZsGAg4AAAAAAICbEztgOdvZQz8IwC3A
mwAAAAAAAAAAcBwCDgAAAAAAAADgPExRAQAAAE8ZHBzs0k5okcIRVuvggMXi6lYWi5XuyzxgcWkr
s9lC99XXz7q0Fd1Xd6/By8vLpa0GrWiKIde3KYh5wLWthpvC5NJWdFfdvX2utcQgbQrr9WmKgQEr
sZ2ay01BGfrGNEVIUICPjw8BAJiSEHAAAACAp9DuniCA79ImtGfe3z/o6lZGI0v7sgH+rm2lNxgZ
ni/DuPbnEO31+fszPt4uDIOliYOJHUBTkOvbFP1GlgYcAf6MS1vpDEb+ZJpiIMCf5+1qU5hdbwqz
pd90vZpCb+Tzfekbw/lOL28MAAeAqQsBBwAAAHiMl5e/n2t9Ki+T2WQacHUreoGacnWrvn6Wx/Nx
dateXb8f7fP5unARmx4bvbaPpiDXuyksVuvgpJrC1+WmuNjHd7EpLBbaFK5/gxAza3a5KWhCRPOU
STQF43pTAADcQAg4AAAA4DqwXPjPv7f/U01kd69+NDHM137PZ//aXq4ZcHrQtJzc/57tP/KpTnXq
w4+ON/T4TEtLe/i+GWF+xGXGjn+8ebAhOnP1Q9NE4z9Sr3r7j4eVw4PxfQWimJmzFt03I8Zpp921
ldv3nDMGxz3xxJwEoe0e89mj299q6Lrc8/kl3b2I1H7YaL7cF4O/9sSixcFnnfc4RJL05Hfumk7O
f/D6oS97h58qKJgezANZMnsLWNT2dvOVyVc/OtPekmzjRx/vOCV57KnMWUIy6XMc6Gx69d1jA/fc
v/q+EN7lt+8/8eHH7x4zCu/42lfbU3f2dOXnZxqaO3sG/EJl0+Zlpc6Z5k8GLh7e+c+PzlnHPla0
KP8bc0nTn99UtFtEc59YlDvN1oXuV/1n+87GHh/JA099fV6w4XIbBi/KX5QV2a949+Pdp82h83K+
f1+o7e1i7N63c3+NIH31Ur9PnNptjKCElU+lJ03iLQQAANyBgAMAAAA8ztxzdv/hjoGv/uXhE5z+
UFqy0Hbdm0d8/CQCXzLcp9Wf/egjJZnztR9Fmw//U/FhfejKuwJ5ru3W0n2q4bg+MF0eLprYBn4z
0h66R+I3cFFZ23BE8dnbevL9pTPChg66v61ZY6T/79E0adgEoa1nzYtMWLZCai9sYO76rOajRl76
EnlysO10/AUhQhLy5D0WmnAM6s5+tKfRIEtbeo/E15eeKRMc6UOMTnscbhceXxBJO+H2L/mEJdw3
RyxlrA21DTWfH36DHsxDspDhRw6oTiu6EhZHulwN4bLnOKFZB8aLDSrbkelVarVxmmg0LGDVnx1+
o5ymVwlZixKCibGt+ezxRsPt0/yHwipB9AMPzAy1P37QOnhRZ0oI9SFDsZBB2XixfxrNKdj2U+pL
17Ec3tDM2uqDhIqDgkNHz7er/kzbvNAxmYVf6H1598ktxEwsxrMNH1R0hd91Z86sIPoVno+9YQEA
4KaGgAMAAAA8rV95+IQ6YkYyaVJe8hVf/5joqKTg0TuMpqGAo7+nq1s4LTclIsyPZMlPv9Pcrb8r
MIS4wth9+PMOIkufEznRMfa+wuDp8REiEpEUL5XuLt/deErRJRsKEfTdtHvvKwlmNBebWg1mmT/P
voFUJpTavszyTtGIxl8aHZE02gkPDQm1/c+q1fN9iCVYQp/c//J7vNzBCIKnxYbHS0RJMyPC3vvn
R6dOHe+alhVp/xL9z+diw7GurMhLn3By53j3BEo69Hedbev1Do7w7+noaOhgk2RDrWruUn30iXog
Ou3JR2Y5BoPckTbTPEBG0yi/wBhZhONLVqu1/UIvjWnMtrPwDpUFGpvPds0LjSEXT6jModGinnan
XQ5vaDSZdXpjmMS5nbx9e89+qUpNmuncAEzItAjHm0RnPONLfARhoUkyMQEAgFsDqgQBAACAZ/Wr
TnzS7D9vXmywKxdW/INDQ/RnK+u7LrSfrVT0+EYEColrdCqaCAhuv2dayCQu6NDkJT7Qlxh7eocW
FunvONdm4E2Xz5webO06o+0ZINePr2D6jEBiMXabhtdG8QlOnhmoP3WmTU8m7yvnOC5LV2Nnl0/I
7XNiI310Z5ovjsy90Z8712ahLRPrPJ2HN6E29xFFS6VG9bEutr9DpTSGJMv8fSf4YgVJb5eRM7Xq
bgIAADAEAQcAAAB4krG7prKVpKTeGXq5yRQm9e5X39uw6b1Nr+wv+axD55waCKc98MAM8vnBl99U
qCPSHr4rxLX5KQPdX36uHpiWOC96ciUSLd0dhgHCEwoch822N3f0+IQkysJnhPsP0LBD79o6rNfG
YjSYCV8gFYy0oY80ZYZ0QF2j6ieTd8k5jmvAcEZ1kYSGz5JNmx5KelSdXUMvFntBdXHAJ3C6y0NJ
bHyDpMkR5jMnus6c6hyIiJ0eNOEZN76CxDvCybkzyq7r+UIAAMCUhikqAAAA4DmWC/V1h/XSh+aE
+pNLanH6+AZLEu+QTJeFCge6G441HS//pK3ja08sjhh5hEg26/EfzCKTolM1fX6WSVwaGzaJP3aM
+sba2g8VBhKRfEeoPR8xGhpVOhI6Y3qwsC8m2K+xq+FcvzzY1TEll6E/dmjzsdFP/WbN+9FS2SUz
Vvrbz3xSz0am3ZNsC4mG+vM0GkiXnfqoVt09cxqZhEvOsf8qgzjMPR0n2q3BadLQ4MDEaMGRWvWZ
npkzbF+xGI0s8Q0U+l05m9A0/Pl3DaOfCmOe/J97hw7a13/6zOBPKusqiTEsKzSEtI63YVDCk0+l
Tx8aJ+Ijkk1P9jusOHXxzrsIAAAAQcABAAAAnjOg6zx4uDts3tcThUOFM52FzLzr8ZmOm7I70mZM
/+v+D+tPnbo7NGkC9SCutmN9w2cqfWjCPJlrwwqc4wZfSexDS4aKSph7OpVdJPguSbAfsUSERfLV
bad6dCnCCdYuHcclRUb9BSEj8zxMLV+8+UfHTe9p8xY8ed/YMRK+gulpUt8PzzR0hYcSF1z2HDVX
GwiiP3euy+KXGB/oTxhpvESoUNOIJzaKTMglRUb7rU71Pr2DZdOkxs+URLpU5kdUl99wqMhoeKhz
oVBfv1D5TMHbJ1RnUyYV8QAAwE0HAQcAAAB4CHu+tumM3/RVKRNY/YR212eG+J42nDNYrj3g6G9v
+lzlM/2BBFcXznDEDSI+ExwcGCIcGZJg6Tl3lnbvk23de+LrH5wg8W45d1atnya65jEc4xQZdayi
EsZYlbV1NYdr9su+/s34MRGHKHp6svCg4sTFLFcKglzhHMfX33aqy8gPTbRnLH4RUim/te2Upi8q
mB6mn5AhA6x+wEJvX2GXlxYZpc8yunyuUJqeJh0gCdO/ejCXFhm9pLmZyDtmhNYqFefCsUAKAAAQ
BBwAAADgKQPmnt5+Y8fYWQaaL15+se72R3OXxU+uNMZE9Cs/P9MVHJs7U+jisrJXiBsG+s+c6h4g
5uPv/f346L2dDRo2Sei5sxhdRWVWfCB585MvK8/Io2fFjFkVNUR+R+CXijNtEhfqUIwTqVyRXtNw
zuwomLJ75E4a+vQFzwhhwqID/RRdZ871Z4VOKu/x9Z+1aIFjJpKrFUN5wdFzIk7sr1dPv541XwEA
YKpCwAEAAACe4euXkDHnNmHA0LV6Y0/NR4oGv4Sli6bH2Ap/WvqNxH+kcMOAwRYi8EOjbQUvreQa
mNtbDzdbIrMSp7nrsr69e+8rS146T+rnS7p7DAL2/Mf72s40X+yXhU6mtKar/ELnyMO/LD9V2Rz7
eIrzDn1C4xOkhxXHz3m20KauQ33G4B0qT38gRWC/w6Kvr92t0JzWmOdEkxDZ9OkCtVLR2jZzNH+x
LRN7Hf7M9BUm3hW+/8PWMwNWEkQAAOAWh4ADAAAAPMQnQBIcHRky9JnRR+lnGz4QIwu1Ff40dnz0
5mfq6FlZKSJffc9xxSnaS4+cl5oi8THrzWTy2DMKZbuf9NsTmRczMbqOs2oTb/odCcnxtiEh7QG9
of7C5i/aalSdPQOh/tf2x9SAvudMs89IDQ6ej39oZOBXhlf4SFOSb//80PHPW9viZzrvkBcqTZf5
/PWEmQiIWxh7upQqdmQX9uPx62ru0PuEzJPLkiKHAikzX3e4VnGu7aLxjhBh8LT75oUry2vf/psh
6w5ppB975tSZs8K0x+4bTn+MF9tUHf0jNTh6+nlBIcETOpqhDR01OPR6kzAMBa/PAAAQAElEQVQi
NGxsbiWSJST6tX7Ziz9qAQAAvwsAAADghvAVTo/2azim+Kuj4KUgODn7ngfuCfWzmK8l3jD3nD1S
bwi9K2O6G1Y4cWDVpzR6fkhytP9oYuInSpYJauwriUhDJ7yy6eUYT9f+9bTT53zp0qcWyL869kQY
MW9O+PHyU4dVsVljvuA/PU0qPHFGT9xDf+KLd084fe4T/tB30y7YVpBJS3Q6U15oeGIo+ff5C11G
mVDoI71n3iqi+Edl035VE/HxC5VNmycXjA41MZz76G/nnJ6UuT0weulEEplLN/SzT24a+xi/kDkp
wV8e7iEAAHDL8zJ2KAkAAADcLDK+dj/xmAV3xq97bMEEH2y1Dqo7e0ZHcEzMcDlJ12pE0E2sVmtQ
oG/bJ/96o1bw0Hcy5cFXzx003Xp/P16Av2tFTdsv9IaGCH19Xcg1HJU1oyKuZ1MEuLTVTdoU/fRN
OKmmYAL8Xauu0t7ZEyoWudQUFou1o+tiVMSExrKMMBrN+j4j3ZdLW13U9w8ODgaJXG4K2g60NYjr
Pjpy8tXdVQQug3f7//5hx3cdQR2r62o/80XZH35X+h+N/Q7pvN/seP7+4YWRTF2txytK/vCH8uPO
Eabkjp/u+N0jUewXv/3B6nfbRlZ4liz+6a4XFwxvyurON3/x8c7f/vkLNX0EE/OdHX98euYlL2Xz
/8t/+pX/XC1SZkLmPf6Dpx+7e2ao0KRrPXXs5Bd7St7c1z79O797/enky/3IYI/94em1xxYUb19O
3n965e9O6ofP+vXHee+v/tHvjosf2/7HZ++2H4xJ36VpOz5ynMKYx7a+/Gxc7c+f+vWelqEDY+Jy
Xtrx7B2n/pi/trTRXVEuTJhEHFL2j/cId2AEBwAAANw0mJj7vvH8fQQAYGrTVvzhjxU68czb52Uv
/sH2qJDVz/y/oYyD9vrP7P3dn7/QiWLmLc576JFnX4oiTz1T3jKcZAjj7r7btkIzM3PebVHvt43c
b8ee+vDlNysMTNQdi7/1YPZ3n48iP8l/5eRQLNBV84c/lJ7RjTxW33LqqulGxOJf/vbF+5lTFfv/
cLiZHtJd89Iz50W8u6/tzMcvP3NGbEsp+DEPPf2DbKbqD78rO2OyPa/mVBt71TWkdbX/7w971aL4
2++at/i7z28XPb/6d1+o9W0f/mnvQ9uXfuex5MO/PmZvD8Hdjy3LZJrf+dN+pBswEQg4AAAAAAAA
rh+TSX/+2Bd7/mPY837p+4d/+vqLS5997GD+K6cdXXhW0/xFxWGaXOz7uKZl+x+ezly6ZObBV447
wgje9HnpUUR75rxw+sx5MyXlLWrnJ2Z1x49VHOxgyeF9Fcd+Wfz8/fc/ePe7Jw86Qg2249ThLw5r
XDhOJm7eY9niM+/8JH9oIAZ5/83/xwh5tlBFffqw2j6/Tqi9/Tskm+k4VvXFf4YzCOHVA46O4xWH
DmoOvf9Oyb6fvLz9kf/5zsEf/fqwQX+89M2KBS/ev2Lx+z99t9EsvH3R9++PPV/x/DvHDQRgAhBw
AAAAgKcMDtpmqbi4Cf2wur4VRfqMrEtbWa2DJtbcq+t3aSuLxXpBoyNeLm00NGHHpU3QFCMm1xRW
22aTboo+l7aabFNYJ9UULjcgPSn6b1//ZJqi5+KYpghzcSYOXFXLF/sPn1+wODN9+punj1/yNX3b
sePt5A5BqIQhxB5wMJF33x3DP3/w3Y8jfvLd5AV3hOxTX355ZZqSHD6jv//uiCgJj+jI5DCiCBF9
pvMG57cOe011oL+CNRzbd/jMI8szF8RLDh/TsN0Vb+6syvzR499Jr3ih4Y7H8u4gNS+8WaN27c0L
ty4EHAAAAOAR3t5ekeHBtEdGAOBm4ePtTcC9dB2nutiHom6LEpFLAw6aMIgYYupuOT/Uv2fi7pg3
nemqOvzFwZiWx9PumBcv2ffF5cdkMCEzo4RE163RTT6PYDUNLbql2f/z01/y3/jz375o8cwkEfZ8
83kduXt6jIihAQdhGw+++bcHtz++4jvHa+/IFh9759cfN7o1UoGbGgIOAAAA8BRfH/SFAADGx+p0
LBEJRXweMY35guSuBx+fJzz14R8+Hq64GXXHvJki/bHDzefPaL84Tx6//e444Rear+QOwrg7Hvr+
09+aTro+PnhsJP+IenD7gQdHH3R+/9qVvzs47owVtuXwm2/W3P5s+v1P//r+p7Wnqg5/+G7J+4c7
3DucgmUNOh3h0xZg6Cf0DvN/3t257/5fP/JsPDm/d+27J1F8AyYOAQcAAAAAAMBUIbr7R6Wf/ch+
kz31zvOr//CFxpEoMCEz58WLTM2HT2lZvf6L4+2PL06bN5P3n9GVUIR3/2znZz8b+qTri12/+MNh
+yoqjs/HFhnVdRy/+tQV8/F3n3+qZdGSBckzZ95xR+aDz2YuyP5/P137iodDB03tO+/ULn42+fg7
pS4VDQFAwAEAAAAAAHCj2Oeh6PQ601BOMWYVlceffvr4j17Y122LOCTJC24Xm1pKj5+njzSfOnyy
66F5d98Rw/zn9PCQCscqKt06XceZU+3qS4pluF5k1M7ccrjslcNltgOV3vH01l8//siK+/c8/37L
uNNGWDKSqzg/1WUfyzACkYiYzut1oyNDzDqdnrWNbcHoDXANAg4AAAAAAIAbRBJzexRj0pw8ryNE
ZLtjdBWVimay49eLv5P3YdX/+4+eSGbefUco4Yc+uePfT45sLZqXFvfO6cahaGBkFRWPYNXH3n+/
9qGf2Q54/ICDNXWbxgYcDN92t4a9zKExUclRIqI506ZDJVG4Zgg4AAAAAAAAbgheXGZOZijb8mHN
Gf1QwDFKU/v+xw2Lv/vgd+4vO/6+fua8O6JIe8Uf3vjwjH3NVH7IvO/86BGaekTtbWzxTBlOYcRd
09njx7uHkwdBVFKEyGToumoUoevQ6EhUVISIOam3jeUQhkpC+LqG811fOU4m5O6H5k0nrX872IzJ
KHDtOBZwZGR8nQBcTnX1vwgAAAAAwJTH5wuj7rh7QSiZPm/RtxanM8d2/fbd05ebjGE+9X5JxUPP
Z38r9/ZPD8+7I5ac3/v+h4eGp5nwzksWPfRs8rzbxR+2dFx9r0zEzHl3M6N1N9jzx481jhsqMFF3
P739B6Jje9/fd+y8joTenvudR2J1VS/vO3WVPIXVNHx4uD37oR/86ifC9w93i+blff9+8fkPy0cr
nooibp83j09C7lqc91Cm+Mzfnn/zCwMBuGYYwQEAAAAAAHA9ibOf/lm2qf3U8ZNVf35hz4eHjl8h
aGDVNe9+2JD93UWr8rwi4sj5fYdPjT7S3PLF4VOmtNvnxYv2TSDgCE1/+lfpTp/rK5578pl93eNs
wZ4/9uab+7+1eMHTv1rKt99jOrX/hd/tb7zqXBK2++Bvf/Zz0//8z0M/evERuln7F3974bfOFU9F
ad/9VZqpq/XU8WPv/Px37+87qcb8FHAHL2OHknAHRnDAlWAEBwCAQ8bX7ices+DO+HWPLSAAAOP6
6MjJV3dXEQDgOIk4pOwf7xHuwAgOAAAAmKgWtfad/QoCADCuxrYLBADgukPAAQAAABPV0t5NPwgA
AADA1ONNAAAAAAAAAAA4DgEHAAAAAAAAAHAeAg4AAAAAAAAA4DwEHAAAAAAAAADAeQg4AAAAAAAA
AIDzEHAAAAAAAAAAAOch4AAAAAAAAAAAzkPAAQAAAAAAAACch4ADAAAAAAAAADgPAQcAAAAAAAAA
cJ4vuZnxpBlLCvKXyGWxEhEhJq1a1dqoalMd+mDHgTY9/bowZmHeErmUIeqa0tIqpZ5cG0FK7qO5
KULCtlaX7qlUma/0OLH8wZULExiiVx34oFTRzdrvZKSZG4t/lSMhRFOxLn9TpZp42mUPAwAAAAAA
AICLbuaAQ5q1euuWJXEjn/PF0iT6MVvDHC2tbNPTDr0odv7yh+2ZglBx4JoDDkaYtHDJ0rlCQlpJ
9b4rBxw8acrivKWz+IRt1FfQZIHcGFPiMBhZcippUlw5DAIAAAAAAACYiJs34GBislYujrPd0jeW
7ylXNGmJWJaYkJiaLNG7vzvNCAXkFh4CIRTyWL3Z1QZgZJnrN2/IFR3dum5TSb2BAAAAAAAAAEzW
TRxwCGVCxnZDU7OjqPjAV2Z8SHN/uWPjvSLHJ5LsTaXZm+iNlveezC9WJS3duObhjKRIvv2LJp1W
raotK95eUm2fx8FE5G17bb3cNlKjbOseJufhjNRI0YVjLUF3xDGOp4tduu3DpbYtj27Nf65E6ZSn
CJPXFL+6PG7oEJNWvla5kt7QHyp8olDhdGwZ+VuXLZbHifm6dkVZ0eaiKtVweCBOWbR69aMZKbES
vm3STYtiX/G2tw9caQQEEyLPfXRFXmaqLFLEZ3XqVmVjc2P1nh2HyMqiyx/GxjJ6joLE3FVrV2Qn
SsUiPj39dpViT9G2D6rVtr04TaX5dOuO7vnLs1OkQoPiX70pX59OH1y3PX/NbvtYGJ4s71fF6+fQ
Fm7c9cOCbQ2XGR/DsiZ6XpI5a7dsIMg4AAAAAAAA4BrcvEVGWa1Ka+9TS7JXb9ywbs3yZblpiWLe
RDaVSNPltnSD1Wm0JkL4InFcavbqzS8WZAjGPjA2d+3qHJpuELeSZBesf3QuTTfobVGkfPm69Xkx
juREmrWm6I31uXJbumGi2QBfHDf30U3Fv1qWctnz4qXk/2rr+ofnJtF0Q6/R6Blpgnz+4ryc+HEP
WJCx5qXijQ/TeEVkD3j4osik+U9tK96QJxu7F8m9a9cukUuF9FGD+vp9R22tzU9dnJtkbyUmMiNn
lm1HphPl5U2Xnf3Dqmu2rX9uV53ennGsy0uc0KsDAAAAAAAA8FU37wgOtqNyV0We3FaDQyrPXirP
dtytqdu3Y+v2knqDuuwXOYrMwuG6nhvyN42M8hDW7Sos2KZQdNi65UxEVv66wpWz+fyEnLz0EsXB
MWNBdEd3bSsqrSMyGaNUaDMKX1tvr8Gxe80Pt1RfbjyCvmHb8vvLV7xUtNpe/GLHD/OLmoeLjDod
u+K9jVv3kZw1G1fOFhFhSk66rLRNKUzLX2svKaI7un39phKFXpL11ObCh5NEcwrWLlEMjZtwwoiT
EmNtGYVm37r8LfaqpTxpyuwUiVajbb7SYQjl+QV5CbatTE1lW7bsqBNmrdmweq6Yxhn5BZnVGw9q
nPZgaty3bdvbCl2kTNJ+TjjzkXsWS0jC/NxZOxQ1ellaTorQdrD1+yqVV5wTxKpri9b9nN3yq5Wp
967ftoGs2VSqNIsT05IkepWiWY3CpwAAAAAAADAxN3ORUXXltoInT6xevWqhfGiyCSVJXbx2I6su
2FapveKGetUJlSRz5bqnEuMiJGIhwxc6NpdIE8TMQadeN6so3lZU1kbvUKlsUQhxC9OJHdvfpqEA
w+6py5s9V0T4kliJkGhSF2c4QhAmdum6l3Ltt6SOQRay9FTJHuUltUVYvdo2hkVofQ5uAgAAEABJ
REFUGxKyjmSotKq6mrr6E5X1hivnBrykrMwk+3OqDxRvL2umjVRS9PZc+Vo5n0jk2XLJwfLRBzeV
bN5aWk932qFS0v3sKW9cvDyJSDMWy6UnVBnZibbn0SvKasbPKVgtzTieI5teXCm/d/2W9WTD67rl
GzZltW5d+VwJio8CAAAAAADAxNzcy8QSbf3+woL9hUxIojwtI2fJ0tzZtoggLjNH/nblgSutGyKQ
r3lx6/JZ/K9+hWHG3qltUWndP8hA36HW2jv2rJkdGt1BQxbCFwmGSnzwxdI48ZhNGLFQ+NUnMih2
FO2WrVmaKo6buzhuLr3nUfqf5sj2dRt3119+yRhGKHLshNW0OGb40JykW0Nv8R174ZGRDTVtjVqn
AELfVFZ2NC9pNl+SvnTh7Lr59gbU1JQrOq7eRNqGog3P6Ta9uFqevX5LyCE1QwAAAAAAAABccRMH
HDyhmLBa+9IebLey+qBSUasVvrZxPo0GhBIRQ/vQ9hKXl2Jk6Sty7Z1z3dEdhdt2VbexicuLip5K
ukzgwbKTijfYST3ApBsaeaFTbM1fs1c1gV2zqqot+VXFicmpsviMnMVzM2ZJ+UQyd0lu6r766sse
O6vXDWUqkjixkNhGcDDCEIlw6It61nzl4zSrKndXr5w9XyKUryxItAcl6up9CjWZEG3DznXPsIUv
rp1Ln4GeLQEAAAAAAACYuJu3yCgTu3LLu6U7flO4bmnewsysrMzcZU+tyHAMfNCqNfbuPavX6Ox3
CCOk4pECokK+YwCBvk1R16ZlBak52ZdLN76CPpve0eUXS6XiKw9CMLNax+MYkTRSMuHBCnrV53X2
Ahgi+aMFecn2HfCk8sxlazZs3bhAdpnn4aXkFaxZlsZXNVQe2Ltl/XOby1rt9wtFtvVlLnsY5hZF
gyORkC7MX50bL5OlLStYJbefvklV0zhuWsGqj5Yesu9C5Ci82nqo7ISWTAiTuKhw27q8OIzdAAAA
AAAAgMm4qaeoMGJJ0pwc+rF0zN26Ix/sUtjnp7DtdUotiRMT/qzVb3y4mhBN2XMrttYeqtfL5UIi
XbKtJL1FL4yTCie2P1ataNLlzBER4dz1b1WuJ6Tlg4L8IsVXJoNoWmrVpjkiPpHm/Ko0x1Z0Y3v+
MyX6qz27qqq4uCJpfbaURM5f++r8Ar2ORhWO6EFx9HJbMJLUzOW5Dy8v0KrVehNfPHQiuiaFvR7p
ZQ9jZ/XbxWXJ63Jj+fyE3I2v5Y4e9NHion1KloybQBjqyvbU5a5OdRxV477yxomu/MowYllqQtzw
pzpljVKDAhwAAAAAAAAwUTfxMrGt5cVbd5V9WteiHZruYNJr1CcO7Sos2Di84AjbXVm8ZdeR1jHz
IfRtpZs37TjUpDHZRiJIydEdm9+rm9CMCbOyvGjb7qOaqz1YX79n87Z9jRriIrOydNOKJwt3K1o1
OpbwbemGSd10pPy9bTsuW8iTBi41isbWFi0RxsXa0g1du6L89Q0Fm0rtxTsvfxhsR1nhD/MLP1C0
aHX2EzHp2hsPvb4m/7mdiqunFXplVelQosPWl1Upr5bajG5Yv2tlxtczhj9y8ncpJrwtAAAAAAAA
gJexQ0m4g3Z9CUxlTERu4au2Qie6TwvzN5Vdx2VQqqv/RQAAgP6u/Nr9BAAAAOCaScQhZf94j3DH
Tb6KClw/4uSCjWuykmLj7PU8Wsp3H8EirwAAAAAAAHC9IOAAN+GLpUkJcRJ6i20p37qxqHaC5UUB
AAAAAAAArh0CDnATddXG3K9vJAAAAAAAAAA3wM1bZBQAAAAAAAAAbhkIOAAAAAAAAACA8xBwAAAA
AAAAAADnIeAAAAAAAAAAAM5DwAEAAAAAAAAAnIeAAwAAAAAAAAA4DwEHAAAAAAAAAHAeAg4AAAAA
AAAA4DwEHAAAAAAAAADAeQg4AAAAAAAAAIDzEHAAAAAAAAAAAOch4AAAAAAAAAAAzvMlAAAAcBOp
/vfHBAAAAODWgxEcAAAAAAAAAMB5XsYOJQEAAAAAAAAA4DKM4AAAAAAAAAAAzkPAAQAAAAAAAACc
h4ADAAAAAAAAADgPAQcAAAAAAAAAcB4CDgAAAAAAAADgPAQcAAAAAAAAAMB5CDgAAAAAAAAAgPMQ
cAAAAAAAAAAA5yHgAAAAAAAAAADOQ8ABAAAAAAAAAJznSwAAAOAmUl1dQwAAAADcISMjnXCHl7FD
SQAAAAAAAAAAuAxTVAAAAAAAAACA8xBwAAAAAAAAAADnIeAAAAAAAAAAAM5DwAEAAAAAAAAAnIeA
AwAAAAAAAAA4DwEHAAAAAAAAAHAeAg4AAAAAAAAA4DwEHAAAAAAAAADAeQg4AAAAAAAAAIDzEHAA
AAAAAAAAAOch4AAAAAAAAAAAzkPAAQAAcJNhG3f8MCPj66MfWc+Vqe1f0VSsW+h0f8ZjmxX6ka1a
yrY+mfdQRsb9D6wo3H6o3UQmjW3cvXnZwvszsh57cvOn6tEn0h7ZUbjigfvprrMK9qivYQcAANxi
atlTkEV/6n5rXbn26o/WfLrhAcdP6YceWPbc5t0ndMNf0R3Z+oDzj/eFheWa0e3U5YUL7T/zd7ew
zs+nq9uzYcVjWfRnb94zG3Yd1Ywe1aebn3Tc/9z2I8MHZmrascL2C6LQdg9bt/V7GQuHf4nY6I8U
PmHb9Yr3Gkd/jDt+70zs7ByHpNia53wi9OOBwkP0yEztuwseGvq1pWvaTo/kgc1HNJdscv8Dy55Z
t93594u+btfPl9l+wX1rReG+lqH7teUbvpWR9cyuRtb2O273c1kZD60pax855sv91hs6kQ2HtLYz
3fxYRsb3ttbpxzsTzadjf7HSjyccv1t1iu30gPM2H6Uvn8b20tz/5K5Wx17qtj4x9tw3H9JceRem
9rI1D2XRBh9+H5haPngy6yHHs2kObX5g7N63jv5mv8yL5XgrLlyzT33p+dI3UMWaLOenuv/JHU2c
+13tSwAAAOBmJM14MEsmpDcYSUKi0H4XE5+Tv1yiqCmtbGYSF+VlzMqQMo4Haw5tX1u4l/65w4jj
RWxzdXX7yvmRfDIZuroPCrfsV4nT5NJWRemWzakJm3PtT2XSq+s6iDRBrG3QEwCAW4i2vqaRFQiZ
bqWiVZcjFk1ooxCxWK9V1ZRuadLwXy20/yBl4jJXrmDqqvcdULKyrCVZ8rShH+82+pbqBj0jYNim
aqV+aZzYca9JXVG4Zlsl/bErjJEx2vrKBk3ubInIFmSUFG4qrTcTRkDUNTs3bk/auTFHOvJsHUfK
Tmjkcy49KF1rdV07Edo2qVM/nBTHkElhpJnLVgjV2ubyshqtMC03N1ksTZYJJ7Bh4oLcJHPdoarK
na1M6qxN822nSX+FrdtWpSU8hnQry7ZsFMcUrZ41fiO77beeMDY3f7lUra0r21+vj8jIzZaJI0d+
t46LR19BxyOZ8c+dLxRLhKyqXTMcW7F6rZ62hFRID9jx+1SYsig31dYUDBMpH9n75V4sviQ+RUoU
qhNq3WKpSK+kD2AS5M67F6fl5iTb/3oQJsnFk/tL4AZCwAEAAHBTCknMXbU2RzzmPlFszvKnMmTa
Q5XNooyHC1YnDP3hYmo9VFKhJvHLtr64di7dhNVp2In9/f1VelV5hZLE5G361RppzcYVm6rLatQL
l8TRPfFjl255dSm92LXsF9UEAODWoW1UNLGy7GWympK6GpVudupEfsImPryt+GFR9dYn1+9XlNdq
F0ZK+YQvnbN89ew6tvaAUp+at2r1XKd+qa03q5dmLElRfVBf3aTLmWPfCavc/UGlnpdS8NK2lbY+
v0mnJ/Yv6JQVZfVm8cJf7tw4R1f63MptNaVHWrOWxo50aLWK/QrtbOnYgzKpG+o0QtqN15RVVCu1
S+MiyaTYT2QOUVeoDtUoZNkrCuy/Jmw7uMqGUvnDBWsTNIn0gE9oNXoToT3wdvqLRkuSC4pfXCk9
UZj/f2UH9ilXzpKP08hu/K3Hj52//Kn5ptZddRX1qoTcgqdyJBPcUixfvmqtfAKhDr1OIRMzh7q1
6k83rPhFddK6ojy9jgglotEYxdYsI7/Th13+xRLFylMjdpa3NWpYOWlvVHUTWVqqZPSpmLjs/IIl
Us4FG8MQcAAAANyU6FWst7fW2f5ykqRm5+UkjPenm7a5utFAZOk5qY5AhBFJJnlRzhZwqOjloFky
3dFKHU8q5bHqJjVL4jj7pxIAwLXStSrqtJLU9Pkp3aVFtM/Jpoom+DOWkaZmysX7D6joD9LF4/c5
bb1ZNSNbmTn/SEVlXa1KN8cWo5jaG+ub6M/knKyh3wJ80VCPWq9q0xCeLDVWyGeY1GQpqVXXt7ND
AQePkc1J1Z0oO9K+cuxetMoaFRubPz9dXb2nsrpVkxM50e68S9jWsuLtjYxeYRti8ZWvmvQqZTtL
ImVx9vEFOq2tly7NTJQKiSRWLhOUKey993F+7V3lt153fenbWxWMWqElZCIBxHg0dXuKttawquav
DF3UKna9vfUQ3a9QmpGdN3ec8SP08MQMq21RNai09IU7oVR3s4xYKh49ZrXig6Kt9hEcsvTlubMl
9ue6wosljJMnCMtO1KloStKsVBNxTrzUqa3YlorionahLVaJnZ+3OHWylztuFAQcAAAANyd19d4S
+0gJRhWbM27AYTKxepb+zSMWsie2L/vfnSp6MWhp0Y7V8kn8WWNidTqWMKyqfFeJNl5O79Hp9SwB
ALhl0eiBdtSFcoOa5Yn0TdX12uUTH/jACEV8W5fedJUfpKy6rkbJCrNMWpYvZNW1dWpHjMLqdWb7
k+iPFP5wbVkHIckFO15amUR09Icz7TmLGL59L/ShGp2BdsKHfvALkxfK24sP1LTInHesrTvSqhcm
sBoDETJ0j2rdHIlHOsAdirLdCsfNsSMRVSX/m1NC/x+RtWZdvmP4A6vX6OhxM3z7bA/bqdB7xv3F
c9XfeiO/QK8dqzxYqnTc5I39illVuVtlvyXWx+eOF3DQCCRCRFpVdW16cYzY1FanpL9nI5xHcOjr
95fU22/JyPwcR8BxxRdLnJgsZaqUde0acqKFFSTJY8e8htraspJa2w0mTZKVPeEwbqpAwAEAAHBT
CskqfG3LJVNUroBPL9/RP2Bsc3oj5y5bqty55xr+rrP9uUxYJnX1S+vFTTvy9xGR8FqvfwEAcBiN
HmpVrJkt3bLR/rnpSJMmd8IDH2hAYaK9dyH/Kt1MvbK6iSXdB7b84oDtU0G1Urs8KdLW4Wd4tifR
MfKsh3PVH5TVOR5Pf1bbkgAaSdOnZ+39fUYkGN0JX5iaky7ZUFFJnJICXauivoNoO4o2Vtk/p8EN
65EOMJO+seTFXGHT9oLv7xxbfZNJzMxgTlTWd6jU7NCOGaGt386y9gzIfir0HttvNfqAS4+Nsd9x
td96IQs3v7ZpPnNk8/fWlpJrJM37/Y71s9nywmVDjTYiIq/otfUTmqJCTyhSzGhVdYRJzXxetukA
ABAASURBVJSrKxSNLCtKdh50krjiz8WXTFG58ovFlyYnSUh5fYOSbdYysfLEMX8qMPI1JVs5PEUF
q6gAAADc8oQxiVJ6XaxWoWbkSx/NTbz07y2duqmurqlFN4GnstdCI2x7o1pv0rbVqc1EGClBwgEA
ty579CDOLNj8+6KtG5alCLT1taqJ/Di10zTW1GvpBfxZ0qvUzGytVnYzKcsLt/5+a2G+XGhopDEK
vZ8vltGYg22qrNOK5y9ZsTB2pFMsFEdIiFld164nrKaxWU14EpnY+ac1k5idI22vVnSMRBw6VY1C
zUvMW7e16Peb1ywQE1sNy+u8yoZUvnzjlg15MqIq212pth8ZI5ZJBETTrNKwRNdepzIQYYTU1vsX
Sui/rNZ2P814VFqW3uOI3K/2W2+q4Uvoi2VQKbUSebpcSlTKbiKMFY+bLI33Yoki5YkhbEtVuaKd
SOITpRwbozE+jOAAAAC4Zehay8v2KRTNtuXvqj8oIrMyli6eS/+yEcXmLl9QVniwaM0zCrlYXd1N
xlxb1FZvf27jAdY+JOSqw6qFSQvTpWV7Szb8XClpVeh5iTnpsqHSce1HbHXOGpT6oSm+iamLc3Ni
uTa9FwDAFZqm6rpuJi49J2O2lM8yivdKdtYeUbHy1Kv1KtVVxRtrlJW1ahKRm5fmKPZpUn9eurum
jvZLCVtX+vZ2VVpu3r1xfBpD19SpebK87Ky5CXyTWLXrbUV9TaPu3rkiYWreEnl5kWLLM/mVs0Sq
oyyb4Hh6UerivJQ9RQe2rNEnsIoaVpi5PCfW+bI9n4nNyp1VXF8zsnaHpq5BTSJzczLnyoVE2l1W
fFBR3awfrUs6WvuJkSTk5mXHeejnu2TWsmXpZVuqdu1uylo9S8SPnJuXKVbs37b+uWpxe7WaJC5b
LLf9FmOkGWnSkr2lG59RpTKN1c1EvCAjyZ5lXOW33vUxUoPDtoqK43W8IkYspUeop3FVbCIrJpUd
jCRE5PT40RocTKTc9pudjPtiiRPlsUxlbSXNzrJmX/IyjdTgsK2iMn9xbuqEhoJOHQg4AAAAbhls
c3nxrkp7oTNWub9EWcvOzbYFHISJy924UzanuPiD8soavTgtr2BJymT/MJXMXbWxoHvzjs8VKnFi
7tqNecODZtn2yp3FpWr7bfsUX6E6YT4CDgC4qdEL6XVaIs2JF9prXUiTYoSkqp5eS0+NvcokAH1D
ZSXdIC13Rf6a+UOdTHrVfcfOvVr7bVXl7p0KbVIO7RizakWDiogXyuxFN/nipKRIUtqgULFzUxlR
0sNbd8aXFu8oKa9SkpiMFStzZPZsRZSwcttLwqLineVNjHx54ZpVOZdeyWekc7PlwppqR8Jh0tZX
N7HC2alSe0YgjkmV8iqVRxs12XOH04HR0hXCzKQcjwUc9HfW/KU5O2vKyj6oXjorR0qbd+0bTOzW
4g8U2tjcNesKls927Fkif3Tdiu4tJVUKelTS9BVrnsqQDD+D+37rTdZoDQ4iXpSaM37AIZQKeUQY
SxtfYooXkwa+dMwAjtEaHCTG9ptdrB/3xaLvw3gJodkZT5Yac2mAMVKDg/BSROkLUzm2UqyXsUNJ
AAAAAAAAAAC4DDU4AAAAAAAAAIDzEHAAAAAAAAAAAOch4AAAAAAAAAAAzkPAAQAAAAAAAACch4AD
AAAAAAAAADgPAQcAAAAAAAAAcB4CDgAAAAAAAADgPAQcAAAAAAAAAMB5CDgAAAAAAAAAgPMQcAAA
AAAAAAAA5yHgAAAAAAAAAADOQ8ABAAAAAAAAAJyHgAMAAAAAAAAAOA8BBwAAAAAAAABwHgIOAAAA
AAAAAOA8BBwAAAAAAAAAwHkIOAAAAAAAAACA8xBwAAAAAAAAAADnIeAAAAAAAAAAAM5DwAEAAAAA
AAAAnIeAAwAAAAAAAAA4DwEHAAAAAAAAAHAeAg4AAAAAAAAA4DwEHAAAAAAAAADAeQg4AAAAAAAA
AIDzEHAAAAAAAAAAAOch4AAAAAAAAAAAzkPAAQAAAAAAAACch4ADAAAAAAAAADgPAQcAAAAAAAAA
cB4CDgAAAAAAAADgPAQcAAAAAAAAAMB5CDgAAAAAAAAAgPMQcAAAAAAAAAAA5yHgAAAAAAAAAADO
Q8ABAAAAAAAAAJyHgAMAAAAAAAAAOA8BBwAAAAAAAABwHgIOAAAAAAAAAOA8BBwAAAAAAAAAwHkI
OAAAAAAAAACA8xBwAAAAAAAAAADnIeAAAAAAAAAAAM5DwAEAAAAAAAAAnIeAAwAAAAAAAAA4DwEH
AAAAAAAAAHAeAg4AAAAAAAAA4DwEHAAAAAAAAADAeQg4AAAAAAAAAIDzEHAAAAAAAAAAAOch4AAA
AAAAAAAAzkPAAQAAAAAAAACch4ADAAAAAAAAADgPAQcAAAAAAAAAcB4CDgAAAAAAAADgPAQcAAAA
AAAAAMB5CDgAAAAAAAAAgPMQcAAAAAAAAAAA5yHgAAAAAAAAAADOQ8ABAAAAAAAAAJyHgAMAAAAA
AAAAOA8BBwAAAAAAAABwHgIOAAAAAAAAAOA8BBwAAAAAAAAAwHkIOAAAAAAAAACA8xBwAAAAAAAA
AADnIeAAAAAAAAAAAM5DwAEAAAAAAAAAnIeAAwAAAAAAAAA4DwEHAAAAAAAAAHAeAg4AAAAAAAAA
4DwEHAAAAAAAAADAeQg4AAAAAAAAAIDzEHAAAAAAAAAAAOch4AAAAAAAAAAAzkPAAQAAAAAAAACc
h4ADAAAAAAAAADgPAQcAAAAAAAAAcB4CDgAAAAAAAADgPAQcAAAAAAAAAMB5CDgAAAAAAAAAgPMQ
cAAAAAAAAAAA5yHgAAAAAAAAAADOQ8ABAAAAAAAAAJyHgAMAAAAAAAAAOA8BBwAAAAAAAABwHgIO
AAAAAAAAAOA8BBwAAAAAAAAAwHkIOAAAAAAAAACA8xBwAAAAAAAAAADnIeAAAAAAAAAAAM5DwAEA
AAAAAAAAnIeAAwAAAAAAAAA4DwEHAAAAAAAAAHAeAg4AAAAAAAAA4DwEHAAAAAAAAADAeQg4AAAA
AAAAAIDzEHAAAAAAAAAAAOch4AAAAAAAAAAAzkPAAQAAAAAAAACch4ADAAAAAAAAADgPAQcAAAAA
AAAAcB4CDgAAAAAAAADgPAQcAAAAAAAAAMB5CDgAAAAAAAAAgPMQcAAAAAAAAAAA5yHgAAAAAAAA
AADOQ8ABAAAAAAAAAJyHgAMAAAAAAAAAOA8BBwAAAAAAAABwHgIOAAAAAAAAAOA8BBwAAAAAAAAA
wHkIOAAAAAAAAACA8xBwAAAAAAAAAADnIeAAAAAAAAAAAM5DwAEAAAAAAAAAnIeAAwAAAAAAAAA4
DwEHAAAAAAAAAHAeAg4AAAAAAAAA4DwEHAAAAAAAAADAeQg4AAAAAAAAAIDzEHAAAAAAAAAAAOch
4AAAAAAAAAAAzkPAAQAAAAAAAACch4ADAAAAAAAAADgPAQcAAAAAAAAAcB4CDgAAAAAAAADgPAQc
AAAAAAAAAMB5CDgAAAAAAAAAgPMQcAAAAAAAAAAA5yHgAAAAAAAAAADOQ8ABAAAAAAAAAJyHgAMA
AAAAAAAAOA8BBwAAAAAAAABwHgIOAAAAAAAAAOA8BBwAAAAAAAAAwHkIOAAAAAAAAACA8xBwAAAA
AAAAAADnIeAAAAAAAAAAAM5DwAEAAAAAAAAAnIeAAwAAAAAAAAA4DwEHAAAAAAAAAHAeAg4AAAAA
AAAA4DwEHAAAAAAAAADAeQg4AAAAAAAAAIDzEHAAAAAAAAAAAOch4AAAAAAAAAAAzkPAAQAAAAAA
AACch4ADAAAAAAAAADgPAQcAAAAAAAAAcB4CDgAAAAAAAADgPAQcAAAAAAAAAMB5CDgAAAAAAAAA
gPMQcAAAAAAAAAAA5/kSTqmuriEAAAAAAAAA4HkZGemEO7yMHUoCAAAAAAAAAMBlmKICAAAAAAAA
AJyHgAMAAAAAAAAAOA8BBwAAAAAAAABwHgIOAAAAAAAAAOA8BBwAAAAAAAAAwHkIOAAAAAAAAACA
8xBwAAAAAAAAAADnIeAAAAAAAAAAAM5DwAEAAAAAAAAAnIeAAwAAAAAAAAA4DwEHAAAAAAAAAHAe
Ag4AAAAAAAAA4DwEHAAAAAAAAADAeQg4AAAAAAAAAIDzEHAAAAAAAAAAAOch4AAAAAAAAAAAzkPA
AQAAAAAAAACch4ADAAAAAAAAADgPAQcAAAAAAAAAcB4CDgAAAAAAAADgPAQcAAAAAAAAAMB5CDgA
AAAAAAAAgPMQcAAAAAAAAAAA5yHgAAAAAAAAAADO8yUcY+jc//qedw5rzUFhC57Ke2JOEOO4v+dM
6euffFSj7SE+s/JX/WyRhHHhSY31r7+zrSX1p7+4Z/qVN2M7v3hhbcUJs/N9YY9t+e+8ON/uz0vX
/a4p+LFVL/yX+ML+Xc8Wa1MKVv1sQRAxtL75s5KPzo9uEDzvv7asSQwh42HPNbzz1uGDtfQcxSmz
Ux945K47w+nrZPh82xu/PWxy2nna81sWpQjsrdJy9LXtlYdVpoCouG8XLMlN8rO3ScPWZ/fWhGe9
QM+LaPb/+u3XW2IKtuRlh/t2Hty1pqjN/JUTYVsO/Wzd5y1Bt/30t0vuDDj/5rp3DoZ947c/Sw13
PMpwfv9b+/92+EKPmQQkzvnZT+cn0b1P6hwBAAAAAAAA3IpjAYex8e97Xj+sDU6MCT/XVl70z8S4
b2XbOv+ENWiUnT5hsoAelcnlZ+1sKjtqTHzktuhxQxFGELXgkbvienpPlDe1mMXpOdOjw8QpwRNo
QZ44fcH0MJ7tZvgssWD8Bxta/7Zt70eqgMT028KIRllTdzQnzR5wOPgkzktNtO+UiRp6TrrJX7eV
Hz5PeDyfvvMtb738SdQLD9wZTK4qeNZt8+Jsh8MEjz2R3jMH6w0p6Zc8vLfq9dLXD/fRYwiLEhCD
9oKBJAkmdY4AAAAAAAAAbsatgMPQWVWjJWFpa356X9jR0mdfbjt4tDfTPliDib573W/v7q7625qX
24hrBs7UHFXyphfMDrrKoA9BVPZ/RRH2/JtHm1oM0pzH7rtzgv34YGnuY/elTOzBrEHbeJ4EpM1f
86x93ARrNBA/p68HpfzXfY/HjXnZupW1NedJWM63XnhKeuGdd372j6by+t47M4OutiufqHnzHr/8
UBfTicNnemaLxxxYy9Gyw3082Zznn3cM3DAYeGRy5wgAAAAAAADgbhwLOLTnewgvLshQrzQQSThp
uaC8aHZtNspXn/P8wYPasAWLUiYw5GF8nTWfvdPD72vRmi/5Qo+67N1PPqdxAC9wds5sp+EYl8EI
xHFh5ETt/hdeOJ+be1fmbMnY0KC3/u+fvBnsS3g+0bPvXpAiYMhAzzlND+HPniUOoVFISnjwP06e
azEYMoOuljZYzh8+/M5526OC425btCBq6PE8n6hZ4X2NdUcvzHN68EBPi7qFkOjM5DjH4wQCwWQx
HPx5AAAE1ElEQVTPEQAAAAAAAMDdONUPZc0mQx/hEU3V377oSYql9xj6jCzta5PJ667/T02P9JF5
4mtKSez6lCc/Ujpu8sd8waytKdfabwX0pSRfpfMviP32s98grx/6qLb29dradxLvWvNs1p2j80cs
ysO1jp1EkcRMe8BhvmAyEx8ezz5vhedDQ4a+HsNEmqXnxMmPTthu8BID58yLEgw3gSAlNeVCZVWV
NtrpwQaDkRCfgACfyz+XS+cIAAAAAAAA4Gbc6ofy+AIeMfOiHv/tA8Eth35WTgQBfuRasJ01H53n
zXlgtjs65HFORUbHfCEs5fktD0x8+oYgOvU7z6c+3tla/u4/3zr8n3fLbkt6fHh4BRH/15ZVY6eo
+PKC+TxiMpsHiC0DsphpOzG+V8prmNGX/IrVWHkB4ZnpgdtqThIDPfjhDXm0qS19fZbLP6+L5wgA
AAAAAADgVpxaJpYRBAUHE/P5zguGgZ5znZ22LEBwLX1qQ8vR8nOCBTkxU2jJD7b3XI8tqmDCY3P+
67Y4QjrP97LjbeAbHBYkIKZzyl6DbSKJpof4RMsCbfUxeIJgATH3aHpo5mE2nOuxEIEgYELtxY/L
TA670Hail5hH9hItplnHuZoz5xxHww6wBAAAAAAAAGCK4NYIDkH4vFkBBw/Vbvu1NvhcWx8Jmzd7
aGoJ26k8WH6mpaWzz1Fa4kJ40oK0zOjxx3f01n+k7InLzIzycCuM1KewrTCSljNnvKIhbM+Zt35W
2Rk9PSXOp6e+qYWQuCjn6qfDNTjsq6jkLJgezpCQ2bPTo5rKP9rzwrmgntoLJCBunqNgqkAyOzHg
o0P12352MYnXefQ8CZ43PW404BitwcEEi9MXzE5yqkLCi0pYkFilPDE6XkOQODs37eTrtZXPr2ud
k0haWnz/69m8zPDJnCMAAAAAAACAu3GsVILgzscfeKzvk7/XtJ0LCltQ8MCi4cka5vPKv/+j/oL9
tr20xJkLcbeNH3Cw55Tl9b6zVyeGe7ovPlqfggT3xMwbt/PPBMfk5E4vO3im/CNTQJh03qrMx3Oi
nEZdjNbgIGEDszNtAQcRTH/i+W9Fv3Xo74fVPcQn8b/mZw7NuBGkPLLov/o+KatpO0ofnnbXE48k
Oo9VGanBQb8YMDs1yXmlWCZo9oKogBNtowVTmfBFax4PPvhZWfnJg4csAYlzwgSTPEcAAAAAAAAA
d/MydijJLcnY+M47vz2a8Kxj0dObg6H1nV+///fO6WtecBpbAQAAAAAAAHDzu3UDDkP9/rrO6NTs
m6swJttzXtkTlBgnwAAKAAAAAAAAuJXcugEHAAAAAAAAANw0OLWKCgAAAAAAAADA5SDgAAAAAAAA
AADOQ8ABAAAAAAAAAJyHgAMAAAAAAAAAOA8BBwAAAAAAAABwHgIOAAAAAAAAAOA8BBwAAAAAAAAA
wHkIOAAAAAAAAACA8xBwAAAAAAAAAADnIeAAAAAAAAAAAM5DwAEAAAAAAAAAnIeAAwAAAAAAAAA4
DwEHAAAAAAAAAHAeAg4AAAAAAAAA4DwEHAAAAAAAAADAeQg4AAAAAAAAAIDzEHAAAAAAAAAAAOch
4AAAAAAAAAAAzkPAAQAAAAAAAACch4ADAAAAAAAAADgPAQcAAAAAAAAAcN7/BwAA///UvltdAAAA
BklEQVQDAGK++Dlr7WRBAAAAAElFTkSuQmCC
```

## File: `reference/1440x900-scene.png`
SHA-256: `30777787abcc88c94fd35dcda65fa9ca94ce9adc0ddb12935429b62a31329428`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdB3xT5f7H8adJmqZ7
T1bL3qAogqLgwoULwYXj+neP6956r17vdV/vve6990IcKILKkC0ge4+yWtrSmTR7/J80UJK0dCTt
aU/7eZuXr5NDmtOkOW2eb57n99MN79tLAAAAAAAAqJlGAAAAAAAAqBwBBwAAAAAAUD0CDgAAAAAA
oHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKge
AQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8AB
AAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAA
AAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAA
QPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9
Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4AD
AAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAA
AAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAA
gOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6
BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEH
AAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAA
AAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAA
ANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAQAAADUjoADAAAAAACo
HgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfA
AQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAA
AAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAA
AED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQ
PQIOAAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+A
AwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAA
AAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAA
AIDqEXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACg
egQcAAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4B
BwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEA
AAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAA
AADVI+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA
9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0C
DgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMA
AAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAA
AACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAAAACA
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
j4ADAAAAAAC4PQIOAAAAAADg9gg4AAAAAACA2yPgAAAAAAAAbo+AAwAAAAAAuD0CDgAAAAAA4PYI
OAAAAAAAgNsj4AAAAAAAAG6PgAMAAAAAALg9Ag4AAAAAAOD2CDgAAAAAAIDbI+AAAAAAAABuj4AD
AAAAAAC4PQIOAAAAAADg9gg4AAAAAACA2yPgAAAAAAAAbo+AAwAAAAAAuD0CDgAAAAAA4PYIOAAA
AAAAgNsj4AAAAAAAAG6PgAMAAAAAALg9Ag4AAAAAAOD2CDgAAAAAAIDbI+AAAAAAAABuj4ADAAAA
AAC4PQIOAAAAAADg9gg4AAAAAACA2yPgAAAAAAAAbo+AAwAAAAAAuD0CDgAAAAAA4PYIOAAAAAAA
gNsj4AAAAAAAAG6PgAMAAAAAALg9Ag4AAAAAAOD2CDgAAAAAAIDbI+AAAAAAAABuj4ADAAAAAAC4
PQIOAAAAAADg9gg4AAAAAACA2yPgAAAAAAAAbo+AAwAAAAAAuD0CDgAAAAAA4PYIOAAAAAAAgNsj
4AAAAAAAAG6PgAMAAAAAALg9Ag4AAAAAAOD2CDgAAAAAAIDbI+AAAAAAAABuj4ADAAAAAAC4PQIO
AAAAAADg9gg4AAAAAACA2yPgAAAAAAAAbo+AAwAAAAAAuD0CDgAAAAAA4PYIOAAAAAAAgNsj4AAA
AAAAAG6PgAMAAAAAALg9Ag4AAAAAAOD2CDgAAAAAAIDbI+AAAAAAAABuj4ADAAAAAAC4PQIOAAAA
AADg9gg4AAAAAACA2yPgAAAAAAAAbo+AAwAAAAAAuD0CDgAAAAAA4PYIOAAAAAAAgNsj4AAAAAAA
AG6PgAMAAAAAALg9Ag4AAAAAAOD2CDgAAAAAAIDbI+AAAAAAAABuj4ADAAAAAAC4PQIOAAAAAADg
9gg4AAAAAACA2yPgAAAAAAAAbo+AAwAAAAAAuD0CDgAAAAAA4PYIOAAAAAAAgNsj4AAAAAAAAG6P
gAMAAAAAALg9Ag4AAAAAAOD2CDgAAAAAAIDbI+AAAAAAAABuj4ADAAAAAAC4PQIOAAAAAADg9gg4
AAAAAACA2yPgAAAAAAAAbo+AAwAAAAAAuD0CDgAAAAAA4PYIOAAAAAAAgNsj4AAAAAAAAG6PgAMA
AAAAALg9Ag4AAAAAAOD2CDgAAAAAAIDbI+AAAAAAAABuj4ADAAAAAAC4PQIOAAAAAADg9gg4AAAA
AACA2yPgAAAAAAAAbo+AAwAAAAAAuD0CDgAAAAAA4PYIOAAAAAAAgNsj4AAAAAAAAG6PgAMAAAAA
ALg9Ag4AAAAAAOD2CDgAAAAAAIDbI+AAAAAAAABuj4ADAAAAAAC4PQIOAAAAAADg9gg4AAAAAACA
2yPgAAAAAAAAbo+AAwAAAAAAuD0CDgAAAAAA4PYIOAAAAAAAgNsj4AAAAAAAAG6PgAMAAAAAALg9
Ag4AAAAAAOD2CDgAAAAAAIDbI+AAAAAAAABuj4ADAAAAAAC4PQIOAAAAAADg9gg4AAAAAACA2yPg
AAAAAAAAbo+AAwAAAAAAuD0CDgAAAAAA4PYIOAAAAAAAgNsj4AAAAAAAAG6PgAMAAAAAALg9Ag4A
AAAAAOD2CDgAAAAAAIDbI+AAAAAAAABuj4ADAAAAAAC4PQIOAAAAAADg9gg4AAAAAACA2yPgAAAA
AAAAbo+AAwAAAAAAuD0CDgAAAAAA4PYIOAAAAAAAgNsj4AAAAAAAAG6PgAMAAAAAALg9Ag4AAAAA
AOD2CDgAAAAAAIDbI+AAAAAAAABuj4ADAAAAAAC4PQIOAAAAAADg9gg4AAAAAACA2yPgAAAAAAAA
bo+AAwAAAAAAuD0CDgAAAAAA4PYIOAAAAAAAgNsj4AAAAAAAAG6PgAMAAAAAALg9Ag4AAAAAAOD2
CDgAAAAAAIDbI+AAAAAAAABu7/8HAAD//3oFC6AAAAAGSURBVAMAYQ3HFzpIrBUAAAAASUVORK5C
YII=
```

## File: `reference/390x844-demo.png`
SHA-256: `333f31cb6924bac67f11be2467e12931c9206dd32bf8fc58f088bd07575612d1`

```base64
iVBORw0KGgoAAAANSUhEUgAAAYYAAANMCAIAAADXDp1JAAAQAElEQVR4nOydDUAU17n3Dx87C+ys
wC4Cq8KifCi6FrMNEYMfIRGxISZVmldMr9i+2bRXbBNsWjC9ktwE0wbaBJpGvG3WtxVvI95ETWPI
jWKCokSUdCMRRUFUQLNA3AXcWWBnF3jPzAIiOwu7CGaA51dqYD7OzDkz85/nPOeZ87h3NdciAAAA
fuCKAAAAeANIEgAAPAIkCQAAHgGSBAAAjwBJAgCAR4AkAQDAI0CSAADgESBJAADwCJAkAAB4BEgS
AAA8AiQJAAAeAZIEAACPAEkCAIBHgCQBAMAjQJIAAOAR7lRzAwIAAOAHYCUBAMAjQJIAAOARIEkA
APAIkCQAAHgESBIAADwCJAkAAB4BkgQAAI8ASQIAgEeAJAEAwCNAkgAA4BEgSQAA8AiQJAAAeARI
EgAAPAIkCQAAHgGSBAAAjwBJAgCAR4AkAQDAI0CSAADgESBJAADwCJAkAAB4BEgSAAA8AiQJAAAe
AZIEAACPAEkCAIBHgCQBAMAjQJIAAOARIEkAAPAIkCQAAHgESBIAADwCJAkAAB4BkgQAAI8ASQIA
gEeAJAEAwCNAkgAA4BEgSQAA8Ah35DyW25fK/3bgYm0rClgQ82/J35vtyS423/rX0YpTVd/Uftst
nhEU93hs3LxpAocLNbdc+Ouur6Ylrduo8LK/UfM//3yw+JvBi9zCk5JTl0xD+q/zc8pqLcwiT19p
SOi8x59iTowp9u3SasnCFzcvxX/erir+/d+vCB5c/evk2dPsHsZ0sXBf/pedA397LliZ+dPwachU
+8G+P5V3Dt5UvGjlS/8Wbr8oAACcwi198ybkHLdr9qjPVBu9w2e7N1y+ctUyI9oqPcabpaeaXGfN
CA10N9Q1as59I4ycGzrNQTPM1HD8ZIkhaO2qUN9hZMzN1Q25TvPzJjt1zR1uMxdFfj9ydtRc2axp
7j2dzRVljXrRjMXfkwpatZevNmo9Z0fP9hKISFJ/taK62TQjTOFnOPPh6XMGSfzTMfOHPTFXd3eB
yM30TZuhx+d7MeExUSGh/p5u7AqBSDzdk7qps3iGhi1VzFw4v38VAABjgNNWkkV3+UqtwS0yafXP
FtGf7DpYXHX5+qqZ87GhNG120uZwVk8sN2Yc/ONHbbXfdKya6ZgBcfubU+c6Zj26YJbn8Nt5hS+J
CcdWTGfD198K5y+LfUp+VwXcZ8x9PHme4FLx79VXbrd0YHtGgHdZ/r3wL8u+Lrl4ERlK6rrFix6I
mTl8td2l8773VGiA+dL1m10BSxOXzvcctHwe0n1l+PryNwELHnxqua/jZiAAAA7gtC+p+/Y3bZ3I
a5pH29d1HRJfAhladQa2v4Tc+59P+vY3HRbkFSAROlYmlrkLF9HMpQvG4gk3m2633O5EbgFysVVJ
BP5h8Q+KLd989bf9V/RIGrcsGPpZAMBXnLaSujs7TQgJzXVf/7OOmC/BekLrzYM3MF37/H//9mWn
5MGVccGOSZJZ96/TzdMUq+/dJWO5XPLKSyW4gxcSE5f04IDA9RlK2NMkXvDA9+UOCiUAAPcfp60k
N4En80hPe2D1axkrIrEd4k4McmJbdF+V/u2TFhT6wE+fCpc6ZvPcrrtwptVv6ZIAL3TPiP2/N1fs
jrqbW7sHH1zgH7J0LoFXRy0PliIAAHiL85Ik9vd0Rx3NLR3mTsP1Fhp5ekk8rLaWRVdVmr//inlu
7As/iZnt6WCBrRdPN5hD50f5j2bwbwjuMxYk/Vti0ly3zstflTSYBq0RejI+aDdPd/BEAwCfcVqS
3KWheKitu/qfn+b/vRiPx4tDw6zD6eaWi/9deLnZIp4lbi0/euqDovLyetOIxZlvXj7VIPzekrHz
73j6fv/RMAlqO1N6TYdGh0V36et/fqKpbUXI0Hyq6FRJVasZAQBwH3A+VFLgP3d90twQT0Mtdm/P
Xbjx8b4AH3Pn7dtd+L+G6i8vHj95/njJ16fqO0Z6kjtqT1/R+S+ICR5L/45X8PfiQt06L+ATGFkT
uehuPqcpPnn9JuO1b/u6/PwnFbc6EQAA9wGXW19/hr4rzPpLf/tzOXpy3c8egEEwAADQ6KK3xwyz
xS08LjZyHugRAABWvlMrCQAA4G7gs1sAAHgESBIAADwCJAkAAB4BkgQAAI8ASQIAgEeAJAEAwCNA
kgAA4BEgSQAA8AiQJAAAeARIEgAAPAIkCQAAHgGSBAAAjwBJAgCAR4AkAQDAI0CSAADgEc5O4Xbr
yH++/Iev7mHaV8HcF/JeXDNrsqdkbD714pbdlYPn+Z0Z/2bOM1EkAgBgGL7TWSUnNuaG8pKjVe20
wCs0Ji5h7t0pnwjvUMUcqg0h4626lttoSjNsQ/VDXT1z+GRDqxkFzF2asEwG0j1lGZ0keT74/Gtv
POZ390LzlQNv/HvBVeZXTougVbMj7c/HjWiy0FF3sqjwFJYb90hfZdxcL2LwSt+Fqf+5EP+Xuvz+
L9M/aURTmWEbqg+zvuZUwcEqbFaKWoJjQZKmMOBLAgCAR4AkAQDAI0CSAADgEc76kvwS/jM/AY0K
X+X2PX/bjgAAAOxyv0fc6KtHX0zfVz1odFy0+N//8tvFgYM2+OXWfXWDdglIyPhL6jzW39lRmZ/1
4pGmQSv7He30rYpPiwo/PX/xpq6/bFHwdGPDt4MPPufZ3G0b5gioG+cP7yv6+Ku6ZiPynRkaOXdh
3OqlcXO9kWPoy9U//X3ZIDe9pXr3bx/fPWgLwdzNeS8mcQc6mJs0pwoOlFRcbmw1TwuICI1UKNes
XhwVMExURPvFz45+fKau7tqthhZcO0/fmbLgWbJQxeInHl0Y7KAf2DYowf+R3+duiiZuVZ48c+Sk
prKmodloEfgEhs0Ojly2KvmxUAnnyV/WlHx25osqbVPbrVajBaFpAbNlQTODo5TKuGXzAu92XDvU
UJlLvsj6++ATM575r3976r8GbeT58K9fe22Z3ygaxOYEkO/SX/7lN0oJ6sCDgAUHTlVeaxpIre47
S9J6Qz/4uH23FtVQcgC758/XtXQKfILmzw198NFVa2LAAT9e3PcgAJFf6Nw5tNFMt2ob2yxcG3hH
KuYgo5lqaWx2aHjOrL96Kv/3u4+3OLax5v2Xfldc138jtt68/AX++fzokc0vvrY6mHCgCMJXFhUx
p9ls1t9o7LuhfQJDfQeNbYuCA7nlqP3igV0vFlzuP/jt5pqv8M/xw6eeff35DVyj43TrpYI/7iqs
soYRuIv8AyV0h/7m1Ur8c6bs4AHFs79WbVjogJhyBSVQNSUv7yr4YlC7mduaqr/CP2fLNM++unlp
2ODHrvV8TvpbR+9s7O7rH0jQ7c3XLuOfL08V7y4YejIONZTnNPbEBt0PAmnQLO87F0LgHSwSjGGD
0K11+/60a/dXOuQA1I0zea/+18CtZW5rrDyDf45/vPTf33xhcaAjtwvgJGOYWnKkIIC7N2749O2f
72IHfe+2kgY2uLgn6/mDzOj5ICsJUc0NdS0d+Nku26c+WIPvYM+oNYmikx98YQyMVC58WBkaiBpK
Pi354lonQuIHU57dECGkjXUH3v7gS0bd5qzbPK+64GiDz7zoxcroOV6otaHs06Nf3LQ+CXM357yY
NMfxGM72kj+8/Lp1bPvZ1958UsZ5f94JAvB/5IXVtwoK6gjFwtjFCyN9Bfqr548eKauzyu7sx9/e
8fT8u1uMvnFqx6u7WckIfGSzKm11aP/6joufvvf6rrJm5rTnrHvlxdSFXg6eNH216JdbP2CMUIE0
gNA1Gz1Dlyaue2xhVIQ3fbOu8uSpwsNfNbNbih5IefPXcXdUqfXMy1v+6wsjCliakr5hceSsgbH8
jgbNmQL1e8dxMzJt+HzSHC/nG2rE+2FUDUJpL15rN2Pj7vP3//A5cxF8F/8owVhUWIWCFAuj8VUQ
matPHj34FWN3T1/+kxdWBXgOvrXWPR1w5r2jxuAHlcpYpYw03qosP/pxn5ZNe/j5zNeGxsEAY8AE
C5UkA4KjAvB/2/Wf4nsO3+WdlYc/FCl+9PZLif3P8+K4pcr87TsOXnMh/EOi8Auz1VwiwtYBXnX1
sPrW/JTMfzw5YN0vTlg2L+8/3vr4Jn4oLh892ZAwJ3S8DPKWU/kHgpN2/FE1IB/LFifEyF76jw+Y
buy1Mx/XrJqvHPR6b72k/uMe9vGTPvLrF9OX+Q16kr3mr970psj8yz+ebTVfPfj2+9E5m6J9kXOY
dc3mIObpHTjoXGXwXGXc4qKXXmVOyfjVe384EPzmprsbxP+R9M1xd79svIKVcem/Ra1pBZXmywWF
mthfLx0X82EUDULK5i+U4ar6XvPCrxozo6sfHvBZ+MLOzQPfD8Q9poz60xuvfN7k6hmgWIjffINv
rfcDlJv+36+XDhjPcY8yG79+CqvS7YrPzzcsiwsGQ2msmfgjboLQlGdX3WVfkMGrVsdGYjeNj43J
Mztx8+q73S++855YPde6XV1VnZ5G44Yl8NGnk+82Z8i5i59QTmN/1VVrblF31pivnPzw8DXWfJsd
l/yAn82dLwh8YFXcTPbXljOFZ7SjOPEAfD7KoX0ccmGcanWQ9YTrjhytaB44YHBc8o82p6zi1GzC
f+Ejcz3xL8aqM5WtZjT2jFWDeEWnPHP390zeUavjHo6YGznHJoaTmJeSsvgu0SH8op9cbG0d87Xz
1a0IGHMmvCQJ5i6OHupIFoStVv35D89vGNqdcQ+OmWfzWhMEzg7uc+W2NDSPY3B5YNRiW2e0d+jc
PuNff0N7R5KohuOf97mcghTzAjktN1IWPVfK/tZ58eSlJqc1KTB6GacP2yt02ULrU4eM549U3Ro4
XNyTiUn24qoJAWn1+Bi1lTfHQZLGqkFE8+IUQ3tb5NxVr/1h23YbT6IgQhnlP/StRvqHhvqwv2Gv
XFsHAsaaCf+NW2BEsMRR49k7dLbt2xURIj+JADXj+93cQaFxQxQc5W/r8RGQPt7WbiXj8sdPEXt+
dFtD5Q3rBtOC5vrZ6UsKfGfjp4txbZivXWo0OtmJEMkiZ3J7oEj/eaE+nzRiXzjqbKzSUo8NPgHs
q26ou6a9cpUZ8Gpu66DvLLe6nDuoVvygOurbcpCxahDBzNBQh3u4wbNlHLeWwFuCLxjTOB3U5Pk6
ikdMdElylwR4OfwkeklEXN5rYlAJ49dxE3mRIo7FRP8pmdEd44JuadD3/XW7ouDNnx/gHsDDo1T9
O7Q3Gc3I15n5FQRedqVc5B3oa33qkL7lFkUjkt2SulyS88f3vmixDF8wPpF+aR0zxqpBCF9v0tEz
cycDuISVEPiC/2g8meiSJMA4fIcIuBXp/kyUYvc8OQ5P03fsNXNLYx0aCXNHK34CkTM1wdW2u7nA
V4BvDEZ6zEaz9Uz0599/6dVPrMETIkW8as3iqNmywDvvg/aS3738+pnxmvNgrBqEEDjeRE7dWsCY
AZOT8BzpEzteS1s4xv0gp6EaDu4+2qdHD6T8+bff4UgT2b3eqQAAEABJREFUPxoEGDd47N42j8fA
zcSAILz63SVmepyagR7cUxwCPmhf7wwbliTTbzpfYR3tQtLY1cr7r0f3o0EAfvBdSZLgTneJ+xYz
G41TWJL8B+K/zfqWjnFxcJk77EY8GNvr+oe3Jf5+2PlCtWj7PrUQ+IXO+g4slPvRIAA/+O6spH6n
stHYQdveYtg92dKOpiqET2jkLOuvnY1Xb9l/Ajsq9rz9y7SsF/PPOB0EYNRW3+Qew6ZaLtW1WX/1
DFKwo/5mc3/xdtwrtJkaz1fI/WgQgB98Z5KEB7+HiQaiW+rKrlkQvyEGvKeD+pjUVc2+Pe+rP9I0
3MsjQcpWrVZYS2/+SlNnJzaBvqE5cOSr6msNdIBM4nRnqqniZJ2eY3lH3cnzfdNgihYmsFE8hI93
X7/J3N7IKT1GPEhvd0Z2BxpKcMfxPNhqpuqOHHhfvaekwug3/g0C8ILvTpJmzesLOWvD6jPkdd1x
5bOSSr4HfQh8+8aYLdSdeGVzU9XR3Qc/Kfy0jrqnt7QgeOkPk2azgw8txXkF5zk6WbS2pOBD5ts9
kXLdUtkoHsDmkx8evDzUUKLOl6g/tSqSe2jCqmjm851BFws1ln1mK2QdFz8qOt5m7zgONRQh6vMW
DbaaqZuawoJPCg+faTDfjwYB+MB313HznZfQ93Fl08fq90pu3LlZG06+/6ev/NYsDUS8xksyN9ga
adR0ua7PJmKCjJkR6gCFw9OG2IMMTfm16hF/5tfGI2/98o9HK5oHmRg3NOrfvfmHMzrmg69nn44N
cD6QwUexStF+4NW380/2f0ZD36o4sOvn2z+o7htZe+Y3Sf1fj/jOS3q0L6K7+ciul/JPXRn4loJu
r9iz66WDV+0fyaGGImeFBlsrcfNSdZ9ydVR/pmHUcdZC5tug8W4QgB/c+0wAHRcP7Nl1EnfvB08n
4hkwU4bdooTPPNWvn7Y7JQBVt+/3b+/um2iCmfVGQpipVm2zed7mV1SR5W9aZwJAosAgfy9C4BWV
pEpGRTkH6lrvmu8iKJR9CRMzl77wQlzYnZdjR+UBtfpkO023N/RPoiTyDwrEQ0gRif+RykyaU7lH
rf6K2aDupvXzbnffmUwsuK/ih+mqhRI0Esz5v7m7iumwCHyCgn1R3wwbogd+859P0P/8n49vmgdN
BmJtE0Homk1pj8kIquHArveO3jTTrQ39k7RMC2KCy70ikzalDnxT2lp3YNce9ZlGc9/pySTYvmhp
6us8CeY88evNqTF+jlsEd2YC8H/k9y8trtw9MNHHYNyDHt306rNL71JV+lbJrrdf//xOZgOBKFAi
6tC33Dbj7Zeuim4rOcg2Rd8VEYWmPP9MbMBIDZWzOaHve6D2CvXbLx++ytRMEBg0y4voazrpqpcy
02P6v8VzpkHoG2fydh2tY2bCaWy0GnEDM5+IgpOffyZukHLpy9/jvLUG7uGm8vf+cKCOMnc0XWuy
3uYC/6BgkYDwV25+PnE+zJ80Rtx7XJK59UZd9bUhs890Nt+8ynywKfLWD+P0JEM3vPJa1MmjH5+8
xEwhdrOB9g+OWvx02pNx0bPQxfL+zYxNjdfwfzzJto5WpK2suXpXkW2Nfb5YOtR4V9SwWX8Vn9hd
z5uRjbITCNpxZwHLn/7mkA0srTevtjKPTbtDvS72/OefPHPkzPnKqst1zElOC31g8bqUHyb4N+TV
XK5r4WgTus8e7GgcusHtRuZk3ImWQZ0p39Ck376WcON8yadnjlddunLNGiXoGaBYHLds4cOLF873
vQdzwH+e6pXXHj556uM7U7gFzVcsfuJJrgntCL+4F7YFKYsKDpypuMZIvNnYjnyCo5YujV29KmEu
KvvjKVxHZkvrFREI9Ob+YMVhGurO94ne0aptf1GeOXpSU1F1qe5aE26KgIiH4pJ+mBLjPcoGoW/V
VV29K67SrGvsv1eb7vIMmKk2O7dW3z1sptu0F+/eoC9os1U2Lh8aT1XGcL4kYAJwl5WUuyka3u0A
z4B0AAAA8AiQJAAAeARIEgAAPAIkCQAAHgHu7alB6/n8P31YeVeGkr5Ajf6QCADgBTA5ydSAbmeG
w+8aq+4LSugPiUAAwAfASgIAgEeALwkAAB4BkgQAAI8ASQIAgEeAJAEAwCNAkgAA4BEgSQAA8AiQ
JAAAeARIEgAAPAIkCQAAHgGSBAAAjwBJAgCAR4AkAQDAI0CSAADgEaOXJOrG+QP5u15M/fUPnvrp
yh/9+sdpb+d9ypk9deLScfGzon0nGwalVu2ozH/pB8/tqWhFfIPS7Pnxj17KO9+BJgO2Lf9dQDWU
fFR05PKgRPB0w76055763ZkmBIwXo5Ok9so9b/x4y1vqKhS6+ofpL/37CxsWhqK6j3ftyi9vR5MG
ur360w8LP/uuH4wpCE9a3qg9Uvjhx1Xt95S3GHCS0UzhptcU5Ry8TCx+9s/PD2QfXLwm6Zkmjaba
B7KMAgAwepyXJPpWxUenmgWKF1IW351jWhCoXDyQM5tu1qh3fVhS1dhqdveduTAh5ZmUvhykuO+T
te2r0PTnlXWfHj1ypg7NWhiX9HTKYq+Gk0UFhzWV1zokirjU539ozaFM3zj1Uvp79KNPR7WcOqK5
2mr2DFAsVW1+Oq4vJaG54eTRgyfPV1TVNRuRiMlMmahKUQazR+rf95mHW0sOfnW1lZ67Oe/FpFmo
ofzD/IIzlTd1ZsG0IOWqtM2romwTNFIN6u2vFDJJEHf/21O78X9Ei//9b79daD0o1aLZpz768Zk6
vSg4dsOmtNXWlrBWLViV5P3FR2cu3rwtefRXf3lhIdlad1j9fuFXdUzuRv+5CcmbVI/J7rTc8Gvv
wBZ+Bhfu9QVupZbbSBT0cPKm9CdDuTYerlnYpmmv/PS9/MOX6thyoh5Y/MSGVX1Nav989Cd3/fxP
2rjfPhOqYQpvQMGxT/5QtWYeunyqoLCk7LIW+S9M3rxpw0LvO6dhp6n7Lk3CM4+0lBSeYS/rA3Gp
m9mLzt3yi8nmS4cLiz4+c6kR12hmaJRyaXLS0vm+HJVHlPZIwZ6CU2wVfObEJj2d+uQ8yaAqxG6O
Q58fLalqMgqkkY8+/Zuhd7L15il5Ka2g0oxQwSuPF+AF7lGbX/v9o3310mtKCg4cLau6hWY6WmVb
9JdPFe47yj4j0wIiQqOXrUpZPU9CIOrqmcLDZ5j8mi2dAlFg2ANLU1JWRfcl5nXu8bFe64rD76k/
Ol/X1olEgVFMfZWBPJ5E1C198yandkC3LxXsLWsKW61KDPV2s7NNs+b32//8v7rglRvWPL0sAjWc
+ec/v2yfHR0zywNfs+aK0v/9+rpGo/VUPPzDx+a5XTvz8WFNg/b8/36JFq1emRDl0Xim+JMr/rEP
B+Pyu283fFZ0tqr6QvvcH/5Hhuqnj8q++fzg3z9vD122KNgTH8l0/ctSTdesuNVxCYtDvY03Kz7/
7IuuiJVKRv769r1Sd3tO4rZfb/rxqgVh/l7fFu/6Ze7J27LFyT9evXK+1zcnPy442RX18MJAz7ur
QHjNmO1PVX7V4B//4gtPJ8UvXRUTETwN9Z18RYPb3KVr4hd66zRHP6mk5kbHyAaqVlfd4BH7083b
VauXRwZMN9fl/8cf/l7jFhX/w+QnH5x5+9Lhg5/V+C9aPkfMNF7rpeHW3gVb+IXLX14jn/jF5pd+
ulrpeemffy/6SrQwbi5zHWht5ccnb818ZEUMcy8O1yz4Hi3b9cZLB7WBDyz98f/BjeDdfu3SLf+F
zNUZ9nw6G748eKq6rvJS8zTlU6sXR3Rf//jw0a+02i+K6zxj4/7PstnddacPfd4S+nA0+4SbGz61
29R9l+a6Fs1PTNv6bz9eFtB45OD7Vd6xy2Z7e3K1vGvD3177w99vylYmPZn8ZFyCMpjs6hDOnDWT
tGknWns4+423zvRExv/wp08+GEpfP/rPT8/QC+IWMXP5WqtQc7kr7IfJL21+etUc6mThwZPdfWvv
ejA8JKGzuqsrrhKPPLv92VWPP7ri4fmy6QRVVVx65nJteVXH7EfjfhgT0F51suikPujh6NkjVXno
ad4oeSX975W+i5P/T2LS6odj5nrTRhQYJsPXUn/59LEat/nLVjz1mDLUg6o++/nhKmHMwxHsKTr3
+OBrXfKnN1453CB5MDHl/yyPmdZefvifR3XBcTEyT8RTnLaSaGO7kUakvx9pV2jNFz8tKjPO3Zzz
fBL74o1bPC/o1TcKDpx6QpkY1reXIEq1+bVlfsxahVfzlt1f1Mz7fc6maOalp4wkbv2y4FRly+Lg
gezMs3/4m2eXsmnXF6f9ur0x/cPCk3HRT+K3vldU0uao/gPHPRa36sAbv/z0VGXSvNiB9+esVS/0
7euNWjX5+76iFSl/fiWONRkWxyn8Xkz/sOBM3O9Xy+6ukCBwdmioj3uZKDhKOa/f+rM6j71iN79o
zVKfoPSj098u+6wuRTkwo75XVMomVQxTNQkyXznw/uGbfk+8si1Nyb5Ily2M/EPWjsKS6sXPRJHm
K58Ps5azbac9rNq0QckWnqRKu5r1yuGjFctUsUONheGahbpcpD7ZHrU5c6DKcasTrRfOkfMhF2/6
fepC5q9lwehm1u5Tt5JzXlTN9cILYmejxvSjR2raYwNwU58vsN/UfU0csSoVWyh4bcBSVcr5ij+d
KruxNHgOV8s3a6tbBFEpT6v6zzlKydk+SF91tLAKPfzCi9a7Cy1Tzvd948UjH5Y99nx/sm/34Cef
SX2MPallP1Rpzr985kxdUujQBie8wyJCfYkSYlZw1MJ++5LxKlkQEap6ZbO1tOjZ6Jf/UXKk6lZc
gN/wVR7yuFA36hrQnISUp5Pm9t3k0f2rAmOefi2m/49lS9cse+/nvz9z9GZcGNvI1pZz8PHB17rg
1K3Qddve3MRa08uUUbN3/XJX0ZE1CzfM4amPZRyCAOhblVUNyF8Z7d9fZ1IWrfAzXztf2dI/H70o
NC7Cz/orQfgF+Lr7RiwM7XuuBBJ/P4JurxuUaD1IMW/AtCb850XNMjdoGvSs15G+cX7fn9786abU
lXjg76mf/XvBVXPrrSYj9776y5rKtmnRqwduMUTMWvjwbHQFl4YcRhQaPbffUBfJomZ6US3MjPoD
a2P7q8Y0RXmDeaZyVcSAYe8duWwe2Xqp4mbHCGu5Dx18p3C8cUyoqKWu8gbHxvabpaMB932I0FUP
+A19pzh0PtKomP6uIuEd6O+F/EOjZ/Y9KoTIL4DoaG5h/MEONLV78OzQgR4EfslJUHtjmxlxV1wW
6W+u3Lcn78CZyuZhRhU7GjWXmonBreQVujg0wNhQdq39TqVmD9RdEDDbG7Xd0huRw7gLZi+M7L+3
Sf95oSJz8w0Hq3wH0j80mLh6eJda/en5oW58SluyR/1L61j2Uz/94fbiZuOtppZBtXb08WGvtSB0
1WMDT4AgUIE1S/tF1S3e+uydtpLwbecrQhdbbtlNa0F3tBqxcECZi5IAABAASURBVHgRg9YSAd4C
1N7af+EFIu87RpYAEUyxXnc2Z5aY6YGbk3AnfQV31hKCAIGANnYwbYo7Gr97+whamPDoD9fN8QsU
CfSaD/M+NdMD7U14kv53Smb3uv3FH3+z8o93nbIgooPZxbEOtkDkRQ46GaaabR30nbXed5qF7sDu
DHTzk+d//MndZUiZZ2D4tdzH9h5snLKNZtbbPsXDNYu51diBBMEkYfOSdOB8CIGXRDRoR4EA11d0
54QE+NrR7AM2QlOzGxM2ThaatiNJZGjKK9sCCt4vKPivowXuARGLcZ903bJQmzvQTGHZHdJKhB8p
MBtbzf2H9SJFQ45rdur5ZJr9rvJxZZkSnLq7iDlxr+7wKtj9fuGus4W7poUuXvrEmriEhVgr20t2
vfn6V96PPBr3SJJfoK830XImX32GHnSKDj8+7LU2N+7a8rNdd1chqJW/wSLOu7dFsujZnsersId1
6Z2O1WAIL6xZxjbWcOhvJ+pGuxkxy0cDbaHY+6nfeDY3m82ED3MNqGtnym56x72yqa+jgbse14Yr
ifDFe02LTNmUFOE1+A4RiGTj4vAjvAJE7mjm0t+oFgfe1VQC39leI6zlxDzIHOt7BgQSW9f8cM0i
8BV5seWYmZvX8bN1kjFvasI3dM0L29a8YG66fL7ss6MFb7/dgDJfe8zv7q0EjNwY2/VYmPr1jjJq
sWoHiATj7dJ1tsrknMWpry9OpduvaDRHPy3606t1dM6LSb6XSr5qD3p0c5qqzxqlzmvsCfVIsNda
4L3uhadjfe5agUc8eOvgdl6SCL/oJxcHfHW8oOBM1J0gAAa6+VK1OThqlnfYLD90UlNxY1WYtb9K
NRzXNCLf+DAmRGA0rdtYdamBCmX9QYhuOV95QxD8KPOGpAUCgv3p247SVuCuhznYXjmS2Yuj/c9U
XDUHrZnnwIOBLSABbTYjhw2ooRB+UctCBQUNjaKnE+baPtXDr+UCd0BqbiUEWJ/D9uryOqP/vOhZ
NvsO1yxewdi19+mpo1/dihvi4CCcPx/7DN/UI1klw7S8IHCuMskfVZ7ZVXetnUJ+d7uAvALmBosO
ny+rak+YZe2dtVefvNSKZJGzvZGzYDtOgFodDo5y8u4aOIp3WExcINFQ9pWmGvfOfNlrd6db0FF9
8nwztmvQKMDXeiG+1g1Gb9Uy2UTJ1DeauCSJ8odpa+peOrz75+nnU5KWhvmam65dqig/X1Fjjnsp
E0tSVFLiw5rdBW+/J0leHEjgAWnsNJU+8nxcJIlGyY2jf9rtlYKbldaWFHxY7bv0VbaJcV89yrek
7MCZJ2YvDTQ2lBSoC2osaBi3ne+8lBRlxR//6+c3NQmPKqNmedEtl8pO1qFHN6U/ZnPNCK/Amd7m
U2cOnvSL9RcIfIPnz0JOIgh79Omkk28Wpr9cnRC3amGwRNBxRXPmi5sy1UtPR5HDr+UssKOiYI8a
rYr2QXrN0fxTHVHP4jHmoRuRwzYLOXdVyrLzr6vfzqGfxj5aqqWhovwSsVqVFuPt/PnYZ9imHmFf
m5YPo8/s2KUhFIvjFmIN6rjy2YcVbd6xc/1sTyrwgVXJivO7C9RqQSLeV19Tov68PShhU8IovLkC
v0hfVPFVSclCbDYKRLOCw0Sjr/Ldd5e56bM9r39ujly2mPHEGW/hi9UsCk3GbxdRcPRsQdmnR8sW
b4r1aa888l7OkSaERjk+Ri5clfro+Zd2vfzz8rgnls0L9kX68+dLqtqjN29O4qt7e3TZbr2jVdve
nv3h7gOndr991lqOb8Ti1B1PJ7ABGsSspdtzvNS7PlT/8bg1LinppYG4JOchPCMf/WFUy9FXXmWu
TYAi7j82P903xuS7UPX8M6ig6Jc/LjAj94DFP0xLuZS/b5h+siBwmeovotD8fSVHCs4exBabz5yH
Fy9dM5fz3LyiN6g2G98/uPutg8bBcUnOQOLRmcyggvcKzxT94Ugne/7KuEeVQaQDa23P3l+pWuN1
fNdbhdi5Iwp6+NkX05/kssCHbxbCL27zNnLWnryCPx/HjhdRYPDM0Ces/lonz2dYhmvqkawkm5bf
7Bfsa64482HOQZ1RMC1orlL1yqoEJZfhQ4ZueClTUrCnYPfbB61xSc++OBCX5Bxk8JrnNzXvLsp/
9bjxrrik0VR5yJbkrOAAdKbiwJ7DLbfNosDIBxL/Y3McGxqGr45Kv/vD/LSfvW5GotmxKc8/fnzX
KTRKvKNTt7095/1dB86o3y7GZySaqYh9LC7Kn78hzXzPdtsXU5ec+eaTE8byHB+sMXLzXusb6wWA
yQnMBAAAAI8ASQIAgEfwveMGAMCUAqwkAAB4BEgSAAA8AiQJAAAeAZIEAACPAEkCAIBHgCQBAMAj
QJIAAOARIEkAAPAIkCQAAHgESBLP4XF6y9YzLz/z3M8PNIzwWf+kS8c4ubJ48g6QJH7D5/SWAu9g
xbxQ/3ud7A0ABjO6+ZIAACFynuq38xAAjCmjkSTafpI/6uqp/F0fltS0k7MXxq1ZFX3tvZdPyrbn
bY71RfTlol/+x9GAF157bVnfzFuURv3T39XFvZKZutBrHJNE0rcOv/qyGj3dl8qm9XxO2ltHzQ/8
Jvf5hAC8ur3kdy/ntKz6c441oZP91ID0rQommd+lysuNrWZP35mhsUlPq9jcD/TVoy+mf4g2bHsz
aWBCNfOVA2/88oAgNefFNcy8XE5kHLzDaNJbsthND9mXmDA12bvswKnKm7eRz5yh+w6iLxFjylLq
5NGKGh2TiHHZD194dmmYdWvccduibk7K/HN/ramrZ9S7i8rY9gmYPS96NZsr0eZylOx6O+ckSvj1
86k2s/oNl1URdwDTswp9nk6dXXfw8/N1bWbR0LSODhc1cjswU6H+iUk9JAhSKNclLab3vV1APPOX
V5ZyzWA7qosL2MF5SaLqCn7/ZqFx4bpklWqWN4k6Gq61G9m55bFw7Hh195fEA+ueXRxJ3Co7rN5x
Q2cWyZBDmFtbGvSi0HXPxklQe/WZMyWHd72CXvyzal7fXUJ3Vn/6Pr3s6Vdzn5eYOwh/xKTx2/UV
EfFIyvPzJMa6owc+ePE/2t98/ZmhE78S3pFKGf3R+brWuOAARLVcqm7DSxsqrrUnMOnGtBXXOiQP
WLP3mIcrk+5ouHwLzV6astqPaK2rOHPm47ffpojM7cu8iVkLV839MP/k+YaE4L7HlWo4/lkDEbGJ
zRxldvRUh0DKntj8rP6Pu0tE8WkpykABEvgG4ye8EZfYosn7XUPUsriUzYurP//w4127SP/+5GtM
esg3D7b4Pbz6mZS5gsaTRw+8/UYT2vZa/1yr5pYzBYcXJ6u2pc9G1R/tyVHvUg/sawNtbvx4d8nD
z6r+8lsZffnoH97e/ZJR8OdfL7Z9MqnLR195dd9F0QMJKczcu/rL5ys0Wv2jd0sSpT389pv5VX5J
r2xWcUkJ1dLQYPSOXvNMsi9qOq85euqDl1vQn19JDOuXCuNXRYXEKtUrz0SKtEd2qXf/8b3AnM1x
AWgURQ3TDvryPS/9sYxWPLI5eR7Zdunorl1XWjppBWcLjfbiAnZwXpKM9pL8dVR/erQSWx+v92Xd
i1scnJP+1lFH89GMZ5LIiNBAo6biZntcgFdTVZ3eX/GgoKGuSkvFeKOW89WtjGYxpQ6fGpAMTvrN
8/1lKhNWx0W9mqX+7HzTMvzmlEU/Oo/YdeZ4f/4/JkdIi1dkEjstvDMZB9GQM3c6vaUj6SH9YlOe
SVKyySCTnl7z1RtH7kqNOZSAhE3pT7Ivhpgf/qZN+0t10cFrC1OH5Augb5XtK6r0eeT3r/dPerls
aVLfqv5tWusO/GmX+lqw6hVVkp10AyNlVbQgn3kpzybGMhrknaRK/CL9w760jk4XZb8daG3JAY0+
4keMfrHXK5a5Xh80cJ7x6C8uwM1okiZF+psL9+3JM8YlLF0YFdB/gelbF6u0aHbcQNY95Bscq5Ae
1ThaMH3j/IEDR49q6hrbOvsWCQRNg7LfcCSJVA1J4/dhoaZBv1oWeHfJ5KyFoaKSas0tSuFdd15L
Kp5ZIyrKuVzXRIUS+F9ClswmBRqpTHPT+VOFB05V1DQw+c6szNTqKRRIokDF4iiRuuxkQ/Jc/PQy
WSUaRfNSFH7Onqqj2KS3LGHTW0qQNT3kqqHpIc8w6SGj5lq3D44aSIJEegf59KXG5M7Kh6b16TWD
IFCxMAy9V1l1i55795zfrXUlNbcDli6OtGcatJ5Xv3q+jF6Y9vqmhFn2OzUUloOig2cuXcGdoL5F
nkxWxT4dcRfMmtefQ5FJKRgk6qhm0jpyTZ0+QlF224HEJvBNc2DCnetFzpwXNdOdU5LG5eJObZyX
JHtJ/mhzKz0ko6SXr8jhHvW4Jolkcs95lWH1afGruCkIfSw0UhRKnrxU3aIkNFo0MzGUVb3hy6Su
HX391Q/1iqVxyUuD/P0khLnywJ7CVnPf7R4wL07h/fqZM9XJ86LNdSVf3fJVPB0V4PypOobd9JYO
pIe8a180NDWmzZHuyiVJiLxEBNIPTqvHwqZld5cEeNmrjbFGcxyhyJS42GH0yIGsikPSOrKHNnO1
oiMJGu20g7HDSAskg51BTIY77gs1Hhd3ijMa9zZ3kr9lAl8RolvbB12JjtbBSTUFQ3P7DU5tOr5J
IgnvUKUMFWLfuV8d7bdutrdEMC8UvY99n8S1jsBlfWmghy3TfKX8TDWx8DebNyVYPRf0raYDg3PS
eUctm+d7hslIE4TOVLR4R28OlYziVO+REdJDOh9KY+7QD8pmTjOPKyJ8h15KVqosjc0d9h5D0QNP
pyvP5xW8vUPw/PYnQ7kznrSOXVbFeymKqYu5eVD+d1boEc1VsfudrHQKcC9BAHcn+XtMNn+uzPyp
pqIlri8LLjbmq24PbE34+vmKzGzCeG/2YnU0Xdbeue7jnCQycG5oIF1y9COt3jcu0keAiNDoWWb1
pyWozTta0ZcObNgyzQQpwAwkPmZSdF3rRIOSiErmLo32PVPx+Zkg+nyr/+KE/q7TKDMO9p+5c+kt
xzQ9JMvtak0DFbOQbSJzU9X5K0iWoLDpKPnOi4uY9ocqTXXrPO4EKoRX6GrV7wn1S7vefsX8/KtJ
nKo0hlkVR18UfuNGzxSoq843UH2DFdTNS5U3LYirXvd2cQEOnJYk+mqJnSR/XpGrVz14cnfBn94n
NygDUcfFT9+vwGNbAw+tb2iC0uuVA+8VzNy0bi6qO/lh/mE8dtTX3SbHNUkkLt9/XqTok6M3OwMS
QgNZB3mk0s9YcBW/vqMH8qAOW2ZgxLxAY8nBz+ui1gTT1zQFu9770ogGSxL2nSU84Hf0yPu7kSVo
jfLOMzfSqerL38s5cCtKpdpgKyJOp7cUjGV6SBb9qfdyAp5eE+GFWjQFBV8Ryn9fZ5uPm/CL3ZD4
8av7dvwRpSZhD3F7QxV+Oc1T/ToubFBdwrAq0eqXdr/9CuJSpTHMqniIroDxAAAQAElEQVQvRRGy
uCTlwd9/+IeBbKaFRxlHEufdOPzFZQMXdtNxb+Y8M7rGn4I4LUnY2LGX5I/JKPkKyt/1Yd6rxWbk
GbT0h6qEU/lnBnb1jk3ZvJl+r/CPvy3EPmtFvEr1kFrd7zQc3ySRuHxZ1NxpR8+gfmctMwwXgK7q
Z84b5JEdrkxiYeJ/bDbvKnzzhwXY+y6NWvPMCzM/zL+rd+kV+pgy6MgnjSgodtngSJ/hT9WMh6sr
a9oDjZzn7Xx6y7FMD4n9VEFxKUupj9Qv4VozcUnP/v7ZxdwZ7ueu+v0Ob/Wu9/7wajE+qO9MWajS
2+aYXmFPql5Fu17a/SarSvPu2oAYu6yK91aUJGbT73/t9aeC91/5HDdg4IPrEuPo9yts3FgsTt6H
wEiMa4YS88U9WS9+3hcqCdihveR3WXmtq958fVUYz+5ia6hkwuuZqrlTOvCPvlHyUvr7kN/0/gAf
lHzXUNrKFq/Y5MV806MpTeulw59rydkyiQB79LVlB96vFCz8j8Vg+NwPQJK+a8h5aXmvIYBnNJ8v
+lOBjv3V3Tdi8eZfPx0XAN+I3A8gtSQAADwCJicBAIBHgCQBAMAjQJIAAOARIEkAAPAIkCQAAHgE
SBIAADwCJAkAAB4BkgQAAI8ASQIAgEeAJAEAwCNAkgAA4BEgSQAA8AiQJAAAeARIEgAAPAIkCQAA
HgGSBAAAjwBJAgCAR4AkAQDAI0CSAADgESBJAADwCKczlFRda0YAAACOoZgd4NT2o0maFBMTjQAA
AEaivLwCOQl03AAA4BEgSQAA8AiQJAAAeARIEgAAPAIkCQAAHgGSBAAAjwBJAgCAR4AkAQCA+ANI
EgAAPAIkCQAAHgGSBAAAjwBJAgCAR4AkAQDAI0CSAADgEaOZnMRJaK2m5GBR2YWaK1W1zTQSSWSB
IeFRy9euSVwSLEajhr5euC0lr5JGAmX6X3PXBQvRWKA7tX3jK8f0CMnX5au3KMX64vSfZZa2IhS6
Uf3OFgWBxgX6+onDRRo9kgYvSYxTSvuOYqh6V6UqrEeIXL59f06cFAHA5Gd8Jcl0/VReVt6hC62D
lhn12jr8oylvFO9/I1GGAISo2qJ9e1nhQ0osSQgApizjKUmGi+rMHYdqzewfovCV2CyKlJFmnbap
VlNRXjuMxUGbTIRwBLOHkMWn5kdQNCJIeeDYmEgcSJSpr+Un09hSkYXbO2FHznY0iMPXZOVHU7iq
kjCQKWCKMI6SpNMcLurTo9D1uW9sXSK5sy55AzLRJvYxvtM9iUndqrxYWFhRq0cxmX/NW64vzM4v
KK3W0+wuhK9MPn95cooqMYzt7tHa4vzUwR033dks1UtFWoRkqzJTg08UHC7H/UQydHlKasb6RVJ7
kmFqKM7Lyy+q1NICSXhscsoimh68Wq/Jf3lwx83u2SYGIpNec+jdnfsrarWtTP9UPn9Fiiq172xZ
DFeK1AWFpRfr8QZEQLgyKiYxKUVRl7E+R9N30Lq9qh/sZSobnbn/jeW6w5mpQztuhpqS/Px9J6oa
9JQZkQFyRWxK6qbECNJ6tgPdzPWZG1DxviJNHYUCwpdvyMhYo7iHTjIA3DfGT5KomtJKPfsbuXxD
8mA9siIkhqgEVf5uVnmfSYX/b9I1lrJ6REgCSKpZT7dqa8v2Z52rN72TPbznSHs0K3Og0LrS/B1I
+k4OlgxbTE3FWdsyj1lnEzfra4/nZ5YhB6t399liaTuY+aucUmsXVUTi/ml9xaGsc1U1b+RvXcSo
gfZUVtorRfX9+9PNteVHteihdQrkOLrTO1O3Hqy/cxLN9eUHs8ora4YoPqrbn7Wj//fm2mN5mcIA
deZDYGoB/Gf8RtwovY6y/iZTBFkfF8Pp3MdjHovp/9lYcMV09z7yxHT1ofcPqV9LWSARSiNVeX8p
OvFZ6SfvfVL6v4dyk9mek7F8/+Faw/CHFoSvTVcX/bMod52c+bO1HBtBJo7tDLWH1VY9IiLXZ/+t
6NCbqTEkcpjBZ6s9ps5n9Ui+9tVDJz46duJvmSsDsMzV7s/LP43bQX9CnW/VIyL8icz8fxQX/6Mg
N10VH0DKEvJL389a7ssWiW2x/y0v/6y8lMvLZrhYkGfVI19l6u8Li/6RmxrNnm7d/rwDVXe3Cbkg
Obvg/eJDr65km1574kiVDgEA/xk/K4lABJYQoxN7yNdkpiUw/QuZhH0egxfILpYe2lle1azV6g00
pbX2brSN9RQarhtCPpSckqDAJkFElJw8iDemdVd0dIJsqGWFhwIrrRaHLFGlWoGH/4LXpyYVl6tr
kZNna2o6mHPOKsC68oJ0VSFTus5qIzZWaZpMEU3Fp63aF5WauSUxghFX8ZLACOQEhtqSUuvpLtiQ
tv6hECEKWa9KOXEu/4IZ1ZcV1W5QKAe2DVih2rAC9+ZMYcoQ0TG9kbGndDSSjtOIIQCMGeMoSTIZ
foUzhoO2qpFCYULmIdz6SfmW6wdfTsmpoG12IGXzpYOERnf63bSthZzqYDLRaBjEvpK+R48grL/Q
NKddRffZcQKZvG8PoTQQn3UthUbk7rOlKEOf+FLauiHnTOn1FG3UW8uUBslHqwu0QW+tBSmV9LnG
hBKZ1NrIlMEwuE1IiZg9ihD3j/v3phEA8J/xkyRSHhMl29+oZdwuBwo0UVuVkhH2wHbVwO+mphN7
D7PPdsDKzO1bls+XoYu5ql/ur0cO0V/Q8ONghNTaTTMbdH3PqwkbYw4+uoPPFpGkWMSahLjn9dYW
hU3vT3eKxFvjknWN2FpZMipVIsQSrIFY2SidXmdCjCqZ9No+VSXFYusBAGBiM47R21Jl0kYl6/ql
q/en/uzZrH0Hi8+ePn22vLzBgUeHpq2mEBGoCA+TiZGuqr/bMmYQMmUU62xCtccOlzPdQurCocOa
UTzXQokiJpj9re5Q/uHTVoEzNFWdOJy7PbuwhkZk2AqFtSkq87N2FmmaDCZaW1VSWHSRNXwIaZ84
6uu1epOdg4jlUQusqn5hX97+s9d1Taf3qwsusC52SWiM3AkvGADwlvGMSxIGJ2Zu1aTuOIYtJdR6
oUh9ocjxfQOVK+YTFyppujJP9ZNDMkJX3+hAd8o5xOFrVCtLmBE37ccZa0tIkqYoMxoNRMTa1NTy
l/M1rZRGvTVxDykhKL21Kxe6PpnG1VmeumV5fU6pFtG1H2elfmzdjYzZviJxvhj3AhXB5CFcwdbS
zB+vwMOF4aoC9YahDm7pQ6otqy5k4XG6Vk3+S8n5AyuCVm7ZFAPDacCkYHy/cRPK4nYU/CVzfWy4
RHBnKRkUHrNqffrvc9aG2e9YERHr07M2PsLsSGPXLLkiffv6cDTW5xcYn/lG1tooGTuWR4kfSs1M
Wz46a0M8PyX/r/npTyjlASQyM3pEBLDVVK1l7RdxREKOtSlkvv2eriBlTID1aLKVqZkbY2Uj9OeI
kMSMgoLta2NCJSTbnmSAPGZdZsE7OxKDxy1YFADuKy63vv7MqR2qrjVDAm4AAByhvLxCMTvAqV1g
JgAAAHgESBIAADwCJAkAAB4BkgQAAI8ASQIAgEeAJAEAwCNAkgAA4BEgSQAA8AiQJAAAeARIEgAA
PAIkCQAAHgGSBAAAjwBJAgCAR4z9fEnl5RVoKmE7L0JMzGNoUlNe/pnNkql10ccPmGZjXKZwmzrN
au9RPPbPv6FJysqnfsq5HJ6leweUHUHHDQAAXgGSBAAAjwBJAgCAR4AkAQDAI0CSAADgESBJAADw
CJAkAAB4BEgSAAA8AiQJAAAeAZIEAACPAEkCAIBHgCQBAMAjQJIAAOARE0WS9CeynolZ+XKx9s4i
bdHLK2MeW5leMmhZU1H6j2Iezz6hQ5OO9rI//XrlM2+XNN9Z1PTZ20899dOnfnem6c6yW0d+98LK
Teqy1hGKo29o8n+X9eMf/XTlU8/98sDlrz8r2neygUI8Qlecha9vjJ2fx7POGtD4YLpSsHH13ffV
4LUNhc8+uTL1iNaEgPFgXCYncQSDsbO04nzDDa2nl1dnR4c8aObyBxWkyMPO5pIIZRhZdKX8OhUv
I9kl1HUN+wjVnruui5NJ2WW6Bk1tKxmxKEKK+I/RYKj87JT2ylWhWGwyGGThYYsejfUSk3Y29w5V
BIs+b6i42REX4MUu6Wis0hrxf69damxdHOjLLmvVVl67LZo9L9R3+IO3V+x772CV3xMpv4yd7e0b
IKj8w4eFIu+4ZcEkGkecuujSmE15+Wto6441h7PzjgsT09MTA4TsEkIWJkbfBUJSFjFfQfgSQgSM
B9+NJF269s1HR0889dRTMUsfmTFjxjfffPPtt9/u3Htw7Q8ejZAHcu4iCY+SE2drNE2mJWHMzWBo
0tRQ4StXIU2dRksvkRLMMm1llVYgXxsqQXyn4dK14+8VJjyf/lBycED43Obay7ca69/Pzn5s07/N
Cpdz7iKZPS9YcL7u/C1aGczUlrpVea0jdGksqmqobDFH+wqYZS2Xqlvcg1cHj9ACdEdTS4coYmny
amUgLovWVqJxx+mLLg5WKIOtvxqICjESkPJQpTLsu5YCyYqMN1YgYLz4DiTp0nVt5eXrmZmZA0tm
sERFRRUUFPQiNJfrBhXKQhUydOhCtd4UJhMik676gk6iSIklavMv1DSZFMFCROtq6rQoMFERKDQ1
nT50oKi0UlNVp6dFEvn8FSmq1MS+96rp+pGtqp2mxC0rdIcLy6v1dFRawfaI/b9KOxGamkKW7i/T
aFsRGbpclZaZPH88XsUNl69fqby49VCx4duW+nNfXjn7hbd/gPyB6F/987P/+e2LvcglKDzYdi/C
PzjSHx2uwTUKxjpCt9VVt3pHJimJa+9VX7tFz5URyKy/1tCE/BIi/BjNotsrDr+n/uh8XVsnEgVG
Pfr0b1IYAaKvFv1y6wd1TJG7/+3p3chd/mBA/Zc32T+f2o3/I1r873/77eKxlfXRXXQ7UJrsX6SV
h6ZulJTuL6mqb5Um/r4gjchP2VYe80ZBxqK+S6YtSduYbUh5Jz/FqmL09RN78vJLNPXNNOErj0nK
yEhSsm8yO9DaEwd2FhwuvdBIyGPXpqWplkiYcnDHLfUXauGWvbkJ+D5EunMHC46Uaio1tWyxiuj1
qc+tU/Q1nkl77pC68NCJc/UUIuXzlTEJKSkJiolgwn+H3G9JMnR0fXTk+OBbczApKSmvvvrqL3/y
I5GnzbtQHKwMJ/drztVQa/CtQOH+mjBorSKMCEeluAe3DksSVa+5QkuiYuQkopvqq5pReIJqbYBQ
V326tORQ1ssG4p0d8f0PGm28cOhdOv65nL2vSU0UISPq8TL98byC6NTMt7IiiJqivKy8bRnordzk
MX4tdxiNx/+xD+tR1bH//Tj7NQvd55NwF3o8ue2V//O7N9988tHk7b/28LTpzpCyqNleB6su1Rnj
sLJQ1y41ELInIoKJ2ajsvJZaLZPgrtz5BrPPvOhZXliPSv70xuun2kOXJr4QHk/PcgAAEABJREFU
44cunyk8/OcXjb/88wtKyaylv3nF+6B6TwkRl4ZFSuQlNDdI/rS7RBTP/ClAAt/gsdWj0V90+9Da
MvXeRWvT3spSEAaaFKMrw29+/eAOVU4ZseAJVeYiqeFiUYE6NVWfn79FaUcgqPJ3t9eHrVi7KXNd
04nCfXszXkZ5b2xRDu3XmgytF7S0LH5DRgppqjl37NiRnLRWpH5tXQiBDBfV6dv2Ug+tV2Wkyn3F
2NVQ22qgcU+UQIB97rckYVcCNt2H2QCvPfnlhdXLlDZrSLkyjDhWp6mnVkhRvaYRydaESyRIGWza
X1lvWCpFTZpaighZFIFvG2FY8o7X+ndcmrh2jXLrL/KLKrTxCbKB8uRJGWkJCuaVih9Aqp5Z5Lt8
a1rKEuZ1vSQlPaPmFxn7D5THZ6wY09fauc/KcH+ts73tkz++PqBHGIup69O87LCYpXjtuWMnY9bY
TuDtFbQwWHCqofJGR6wvajyvRf5xob7eaKGM/uhSI6WUIKYrJ5g1L1SEqMtFBaduha7b9uamUOYx
WqaMmr3rl7uKjqxZuGGOd5giNFQkKBMFRynnMbWlBRd83O/8Odbcw0UfBlKZmrZlBXO+zPUZ3tet
O6tWl9HKNHXumhBG9+JWKgNTVXvUJ9bkMi8zW8wIhamyWWVBKH55pFS17VBB2boFg+4fFmFIXGZO
XN8f8XHrkqO3b8wpKm9KDAkWUo0XtIQyVZXafwjlEgSMyP0ecWu48Y2fn98wG0yfPv164w2uNYQs
AruTmqpwN82E/9VLF4TKhIQ0IlRqqKvR0iZtdZUWyRdEsuY1rdUczk77xdqVq5kBmhU/ztG0UtoG
3aAbV66Mkg/plZFhKxQDj6REsSKS1FZjBURjira2VjoruOXqFbqzY8iqjvY27eVqv2D5N7U1XLsK
Ahl30i2mm0bfunitXRKBe3ACyexgibHhSouZbqmrbkHBEaESoqPhzKVGQeiqxwbc1YJAhTKS0H5R
dYtG95t7uOj2IecPulgjoKsq0+h9Y9ZGh/TLj1AevSIc1ZTX6bn3EBDh0UpZvzkjDotRBlI1Z2s4
7gWqqujd9Gd/snI5OxSY+MoxvVFb28Q0Mhm0QEZr1Hk5BSUaLa8GM3nN/baSPL1E2IMwzAYzZ870
8PDiXCWUR0ZIzSfK67QxSKMlI5SBQsbHFBUhLNHUNsWgyno6MJ5daKg6sD1tj16ZsFKVECILkBC0
Zm/eXh1952kkRKSMHGpAE76DFxEk/ovWjfVYr8c0b+zP/tc/P+Bc29b0TdQPnhSS3C4sYmZoqK+l
TNPQpESVLV6hCxmfEeE/L5Q4U3ntVjS61GD2i2MWmluNHcjcuGvLz3bdXUJQawe679zLRbcHIfaV
ONwBoikjjVpLM38cc3ffkVhAmfD1FXKWTwqFg//C94KZGirnuD+Yk5ZzUZ6YkJIYLJMGkKjuUPa7
VSb2ThPPV+W9JctXq/N3FOULZAviVq5bk7xyvhSG6oblfktSZ4cRD7UMc4PevHmzq8vOYyMOjgn3
Lao9d+ECqkfB8SGsx4MMVsqRWlN9AV2hyEhlCDYL6PoTJReIhzIztiZa7WxTk3avA8YB3Tr4nqMp
/Bcx5jdQ1+12PL7mFxzCudYncEZTTbWJstMPIWXRs6cdvXap+jLCHde4md7MQpEsaiYqqKqrRg1G
UWjUTPxsd/iKvJDAe90LT8f63FWAyD/4/nsy7umiOwpB3F0xE7rzBiIkIgL5xqSmrVeQg68nQQbL
7FxfSqc3mFD/WvwXhQjB0JeYqUlz7By9YFNmelKf/aWjiphOXx9C6fx1mW+ty6S1VWdPFB1UZ71c
j97JSRyPzvHk4X5LUkjwLDz0O8zdideGzJppZyUZjse/SyuLiggD40hilwkl4UqJ4VBJEWomIjZY
FxJifIPeuYFM2srSGiMa0SVEXTlR1ZQos94x+qoT1ZSMdZaPKTMi5upu1M9WPkR4iegO4+BVnt4+
srmRtadPyuaG29nbC487Cs5cOvq5gGIcSewywjt0oTf16ZmjSCeYncgu9ApevDDo01MNRm/VMpkD
GiTAzUWbzWh8fK/3dtEdg5DIpYShvlFnWiRm1YG6fhH3lqz3iDQiboms5HSNOWT9IplD7xgzqi8r
r0+KiGCbQ3elVNNMKp6LGHovMGsJ4R2Z02pKNBxdQUKmWJosQ5oTO2pr9IbEwO8momqCcL99Scu+
r/jnP/85zAYffvjh8ocW2llJSBWRMtSs0TSKI0L77y18vSPF2gqNFskWhLJGDV4SJaMq9hddNJho
XVVJXubOcof68lR5ft7O4rMazdninTnZxyjl+iTlWA/ZLno0Fruxsfo8/quX8CjbwHJ3QviDrduw
Tv1v7hvKx5bZ2VsgmRsaiHSVVU3kbCYUwLowMCKUbKmqbEGBEcHW7gy5cFXqo95f7nr55//53oHP
NBUazZE9e7b95u0DV80cpRJegTO9zdfOHDx5vvL8pYs3xrhzd28X3TGEkiWJi5BmX/6hc1qdvubE
vqycI3fCr6WLVKmx6NiOjaqs3MKSE6fPFh98d3vqr7YXNdjplwsQ3VCY/W7R6XOa06cKs/OLdJFr
k6OHyplQolgeRlcdKNToTSaq5sS727OPDyiSqeZw+rPbtu88csJaSG5BuV6yQAF6NAL320oivYRr
H3+soKAAD/3art2zZ8/Ta1Z5edh9U4tlUeGSwnq9LzaXxHcWzg8nD2qpAIWy73qLlRuyMug89bb4
fGyGBCjXb0mX78mrRcNDyGJT15PF2S/txfpFhi5PeyMzeewD8zxFno/9JOV/fvur//O7t4IXfb/h
3L/aW5qtcUliv+n/89utq1T/V+hh97Ak9hz5fNLYNi10oYy8sxCPoBU3G6WRC/36F3pHp257e877
uw6cUb9djHVINFMR+1hclL+Aq1Sv6A2qzcb3D+5+66Bx7OOS7vGiOwYhW5mWpcvLU7+4Ng8hWexG
1XN07rumgbXxGXvJ+bnqw0X5x/djY1ASuXxFwtoFgfYamozZoJJX7tz6op4Z643dmJ2mUtray0TE
2rRMrVqd+fR+5p6JXJuaHrE/9wS7TigNkEvp8tI9WXubKSZkKTY1NylxCf/DeL9jXG59/ZlTO1Rd
ax4+r2l5ecWIiU8v1zcd+uSzJ5980t/fH7s2sSsBm+74Vfn0kwlhs6aj7wBr9F1UtnrrEmfMIs7K
4pGXEbPd3rjSeOxvexJ++Rs/eUhgRCT2H+ka67F9tOpnqpmzZyAes/Kpn3Im4J6AF513ONKMEwtc
I8XsAKd2+W4+KJkrD3z+/64v/fJ86YnjHh4eXV1ds4NnvfBsspfwO/vm7j4zKyxowysvfXXs1On3
/kaQIjwkNHP+vB//52+JydsCcNEBR/jO7gZ8I66OfQDhn6mKkHCLeXwFenwKfS8FFx0YEXhBWSGV
GX8vRQAAfMfAFG4AAPAIkCQAAHgESBIAADwCJAkAAB4BkgQAAI8ASQIAgEeAJAEAwCNAkgAA4BEg
SQAA8AiQJAAAeARIEgAAPAIkCQAAHjEun92Wl1egqc3Kp36Kphhw0YExYewlaZLNQTUKbGc4m/TA
RQfGCui4AQDAI0CSAADgESBJAADwCJAkAAB4BEgSAAA8AiQJAAAeAZIEAACPAEkCAIBHgCQBAMAj
QJIAAOARIEkAAPAIkCQAAHgESBIAADxi7GcCWLL8B729vQgAgMnO//vrn+ZHzkVjClhJAADwCJAk
AAB4BEgSAAA8AiQJAAAeAZIEAACPAEkCAIBHgCQBAMAjQJIAAOARIEkAAPAIkCQAAHgESBIAADwC
JAkAAB4BkgQAAI8Y+5kAHMfFBUnEXgiYYnSYzJ0mMwIALr5LSfIhPfdmbkDAFOO94q/++6gGAQAX
0HEDAIBHgCQBAMAjQJIAAOARIEkAAPAIkCQAAHjEdzniZo/u7h7kwrXCmmTAxeHl1lXfVVHD7cKu
+A4rgsaq7sNUpJeJ8sAvPRcGBACOwTtJwnrUfrtDSHCcGG3udnd3dbW5vy09Pb09vQJ3tyHL8XNh
oi0eXEWZLd2urq5urkOL6unttVh6CIGb7S64KELgbvtwWbCA4nZ0c7U9Ok1bnKpIN65HT49tRTBd
bFEuXBVxcXXBhSGbiuBVQgHH0U1miwAfnqsi+JwFXBWx14y0pduNqxlxSd09PQRbEUIo4KwRAHDC
PyvJBeFnTyTy4FjTacKi4G5zf9NmS093r4eHYMjyXgbEWVRXF+3m5iqweWItlm5cmpen0HaXXtTl
5Um42jz8+HHFRxIKhx69h3nAkVMVMZu7Ld3dnh6E7S49vV0iL6GtudHVZXZ1cyFsKoKVvctkxrvY
FoU6TB5CgZuN9GABxULm4UxFXDtpd4GbreLgZsR18fTkqAgADA/4kgAA4BEgSQAA8AiQJAAAeARI
EgAAPAIkCQAAHgGSBAAAj+BfEEAvEziDB6pt1+Dh+e7uXldXy5DleMAbj17jfzh3MXIVxcYludDm
7iHLcUHMMXoRZ1GImePJJiqquxufszU66a569PbaO7rdivT09HT3WgfdbXfp6ES2AYt4uB2fktmm
Ir1sXBLqQBxF0Ra81rYiuBnx8u5u22bsxbsYXbia0YyP303bRkXherAXBf8uJDjCHQDAHnyM3ha4
u9mG+SD2MSME7q42ATUWCxPlJyRsd2H0hbMojJubq+2j0tPd42JGnLvgR4wJVrR5/FzNLliSBDaR
hPhse7jilYatSHe3aw/nLriGTAVtIzVdkJuLi7tNXBIWBXxWnEX1MG3FURGsL1hDCNuQSEan7FYE
Xyw3m2bs7mbikqy7uELoNuAMfAyVxDexbTA0Bts1+Md2VU+PK344OOKne3vxHpxFWVxd3LiKwg8l
5yEQ+2hhFbMNlcQqwnl0/OQ7WxFGw7iKGjg6h42GS3LjKApbTS6uwxzd1TZUsgfLob2K2CnKjQ2B
51iF5diVuyIAMDxw0wAAwCNAkgAA4BEgSQAA8AiQJAAAeARIEgAAPIKPcUl4uN0aBDQEPBDu6tIX
7XLXcgsTA0ObOQabu7vtFsWMbtks7+nutbcLXo4Htl1ce2yPjv91sdkFlz5MURaXbtuKdFt67NUd
L2eCjzgmOep27eWoOK7ecEe3dNuGceGFvYijGYepiIWdbM+2IZlD9O+Ch/bcXOHNBzgKH+OSmBnZ
ujnCBXt7rPGQHKPUdnZhxtQ5i7KGI9quYoIV7R29lzmKS6+jRfUOe3R2ujRnjs7W3XYCR3tH72ED
CuwfHY/RczQjPmfOivTYK4qZcg5xnhWzit0F5AhwCj7GJQnc3WznY0PsA2BnCjcXe1O4mS09nEXh
lfamcHNxQZy7sFGX7rZxSS60i70p3LCx4FRFzGZXfBTOXcyWbg+hgHPGWHtTuGGB4SyKjfnknMLN
xd4UbvYqwkRR2ZnCzdXsYqflAWA4+GglAQCvwJrrTXr6iD29SS9f/K/Yy4f0ZLrSlvOGoPAAABAA
SURBVO42Q2c71dlm6MD/4p/bxi4E3BsgSQCARB7EnFl+PlhrxF4zJdNkErGfNykWeYi8hF6eQjd3
N9pEm00Ws8ncQ1u6sVMP+93M3W6eAuajJMLNjXAXYEtV6O4ucDd10QZjV7uh81a7sanV0NxmYDWr
U9duvNLYgoCRAEkCpii4E7xobvBSxexFEbP8pdP037YTrq5Er4uFNnfTFkuH2dLWqaMtLViDLN2O
l4n7se5CAUG4ywnBnJn+LvJAPGDQ7ebabuwKCQk4d7lRc7mxsvbG9W90COACJAmYWsyfHbjse6Hf
nxs8W+5vaqUoHUXdaK2v/gaNBdh/Z8FyRnOMTmJ/201te4iEDPn+3H9b+X2Bh+B87c0vqq5hefrm
23YE9AOSBEx+Zs/wi4sKXbwgZHawP011dbYaKZ3hcm0Tur/0dPcYvr2NvkWGa9/ivh6WpwVxSven
llp6eytrbpyquor/vdVGoakNHyWpFyGumCFkXca9ih1x5yzMzvZ2j4KGWc65il3CtYu95cMcZVS7
9LrYLu91vqheO8v7irPTjJwtPLh5v6u8kjI/7wfmzlq2MFQRPhPhrlhbB6U31J640NvTi3gA7hu2
N7XhH/w7tpjCJWJFfLTw6UeMXXRFdT3++fJifafJjKYevJzCjZljjGMNbWZmRuKaHoSJwbFYOOYe
Y5KsIY65xyxsRkY3O3OPdXPF4DBpzno4Zz5jtqY5J1Ezc88Gh+uBV3FUhI1L4qoIbhMzZ85Z6xRu
brRtaskeXI692eBwHe1VhGM2ONRrxlcE2asIx4QtTDOyLYl/9xC6CwT3+zZbGDbz9Z+v6dIbTG0d
N87UdpsddQZ9J5i7zG3f6BH+QYjwEj7o57v48RmWp5Zu/dOBllYDmmLwMS7Jw05qyQ7nU0viZ1lM
jk1qScrodGpJfMKkMxUZJrUkohApGpvUkkbnU0t2uHBXpJOvqSVXLZ5HNdzS35h4LmS6w6RnZyL1
i5jx/fny/y2rQlMMCK0FJiEzpN7mLhpNZHq66LCZfmjqAZIETEL8JWK6c6gkddGWzi4nvDNthg7H
NzYYO80OxwpgS5zqHCGo0kR1hc+ajqYeIEnAJETiQ5pt1Kf069rS81eQY1yqbz5eeUV32+jIxlSX
6bOvaquuaZFjlF+8/rmmdvhtsCQFBUrQ1AMkCZhsTBN5sN71u0YJsJuso5N2dXV0+O92B2PFuDk2
XEix35G4OVy4oaPLbaSJyS20xd3NdRqXJ3RyA5IETDam+4q7bHJVdZlo5OLiSTj6JXAnzfT7PIQO
eeg72NF6L6FDhTOz3HT3OHImHbc7Q2RSNMUASQImG9N9SYtNr62Tjaj2IBwdYsYqg20ePDLpyMbW
ACLuoVIbjCZG7BzRr95OOnjq9d34GJeE3YSdXMMlNBvmY+tEZKYjY+f6sd3FbLFwFsWEBbHTjA1Z
zoYFdXe6cO1i6cbD6hxpi9jzsZ2PzZrc0d7R+1I/2lSEnUeJYxcLe3TEXRGXbq6KsHV34drFgivB
VZEe7ojT4a4IMxeexbYiuNtk6bEGUQnc3e5zaklsJSGbQKQ+1SAcUg18NU20ReRBOBjn2dFXuENW
UicrSZ4OSFJPl3kKDrrxMXrb1dXV3Y3jJra4dnNOUcg+RD1cu/TaKwo/w0xqSZtV3S6MunHu4soc
3c02UaI1HNF2F0Z0XHvsVKQH18OON4F7FxdXC3NwxJGilrOOuCJ4DWdRZlwRV474RkaNel04K8Im
pLNTEa5mdGGavq9NHHffjBWBErGLjSSxsabYSnJMNbqsHTFH46ocVxlMB1u4IxtjD3fY1Bt042Oo
JH70BFwGs9nCZDG0feWycyFy7IKfJfzscRbV3d3NhkraPEsWJvKYcxc32kXgzhWpzNhnvba7YKly
M1vsVMTi7u5qz3bgPrrJFZsbnFmzXd046m41nTiLos3Mod24MnH22KuIG3czYvsIF2UbKunCzGrH
XZH7QJC/r21QklMdN6vEeAgd7+XRLo7rndWkckDvuqjOWZEz0RQDfEnAZCOAOyjJUdsEsRKDHLaS
sJR30RasRw738hw1qbpxrxwh32leaCoBMwEw3NTq9a0U6SX0xP4Awp3zgxJgouDnI/72+q0hC7tM
TkhSp/MbO97Lc0ocO6lOeaCk9bYTQZsTHZAkZDB0Hiz6V/j8CMP1ltvtt2+3G0xdJrHYSyTyJEVC
kZdQ5CnA/+LOi1RCikm80OM++2sBx8Fddfxq0ZqGzljECEFvr5Bw0Epywhfe50hyeKLxfivJocJd
uszBMum5mhtoygCShC5f0X7vwUXrfrxuYAn2NBnaDVieDLcNzC9ttw3tt9t17VVXruM/DbcpLEkk
q01YqrDHwctT4DMNS5iHmMRLPLy8wMj6zpjuS3Z0cHyrgYfehdgX6FjfyhqU5OWYL6nTGasH9/Kw
7xy7tBw8E0sHHT5rag26gSShK/W34tc+PHgJ9v36SHzwj71dOjs6GcFqN7AKZWhva/+mrf12Qwsj
XrcpvFYsFmGFwrep9zRPLFiMtYUFC0uYyIPzk3pgrGC/bhsaLUGbmeluPIQOx0la+2IeDr1anIoA
MLHTvHg6fCZdeNBt5tQadONnasleC9cXjN3dvd1uPchiu9w6zRDHLj1cUTPMLszIfY+LSzdNm29+
o4uYH46cAcsM/gmQBXCuxQc1sB1A1tRira229puN7YZ27W3WyMJ9QGxkYXkSeRIiL4L9l9EsDw9C
6CEQcPUKmYp097hwVATXxMXiYhsZ1Gu/TXqtM0xxFNXLsQve0H4z9rh0c7zuLUyAVd8ubLzB/YsD
8PcV99gEcHWZrcNtjgoBFg487DviNx8DGyOHx/JM7JkIHZ5AykR1zVIEoakEH60k+2lau81m1G2T
b9YqSZyGsN00rdbMub29l+qaFA8o0JiCH0FvXx/8Y2+Drs7O9rbb1j4gI15t7c1t7e03bhnwQgNj
ZGHB8vLyYN1YhKeHO+4J4gF1H28RtrCY3wdplnUuOlt9YfSou5szAzBe7mLmCBeyhkrabs/MJ223
GXusgjVkebc1abArswvBhE7cP9cb7ri52KhnlzNxQxja0u14nLc14JYzbssWc3e34xsjJgEyo+5S
b5Gu3aEPgCcBfIxLIgRu9sa8nJ3CDT8bnEV1ufRN4dbwze0HVyxD9xcPT0/8M4yRNbhXyNhZrW23
WtsvX7+Jl1AGI1YTqyfLy4vwFLpj5fIWe5Gkh9W3ZZ39jpk30mTmrLu1C+PUFG4YzqJcEO+mcJs1
3afbxrftVFCSUxKDUN/nBIRjIx4WZza2gvtucpkUJGmqcKn6+k/TNiM+gY0sH18fn+GMrC7WacUK
VhtjZDVhU6uxhfXHG43GDjwsiL3sWBG8xVZPFvZhCUnrAOJk92TJpN5mo01QkjMjaBYLa9w5rBp9
ho+7Q708s1Xv3J2JB2QG3SSaSw1oajClJamusXXewkjXiZa13sPTA//4y/w51/YyRlafeUWxmtXe
2qa92X67ren2bbzEiHu4/cOFhJ+EXBoz77uasX88YKYB0A1NPWJmVUbgmMpYrR6Bk1aSuzOFE25O
WEnmDlPELH80ZZjSknTl2q2FyjF2JH3nuDCeLG/8Y28Dxshi7CmKajecLasoO3MZqxKaLEh8RPU2
0wBY2O8QHZzPyGrIOP41jNVKEro79Cj1m1ROSBL2cIdOpY9vp7QkVVdfe2rjejTF6DOyApkXr9BT
+Pk/i9BkYRrJMXkbYixHqyQ51rfqs5IctZ0t5m7ma2wH44wszjmqECtJwQFyNGWYut+43dS2BswI
wINYaAoTEhbSePNbNFnw55q8DbHBCsjhOQmshozAYUPGxH577ODG1sIJZ3xJWGEttAVXDU0Npq4k
YUfSQuVCNLXx8PCQ+vs1t7ShSQF2JHVzTfjf7ZyVZPVAO6Qy1pmqHPcNWdPkOWUlob5Bt6kylxtf
U0sijm8CmNSSTDgRxwQdTIxfN0csHx7Yts6LPARcUE3tjUd/+BSa8swJD716oxWPxLHNiDhCInut
AX4czYgfMDdLt8mVYw4pdjo65nEVCgWC+/VJIDt5G1dE22g6bg7GGTmhX+iOleRcg7iYmC/dKi7W
oykAP+OS3L3shLQI8cW06eTjBwPfc7az2/SyzwZnUTe+0RMenn7+UzFP1hBmh4VUnj6DW4mdtLNX
aBO8wwZQcjdjp4uZnTRy6BXBbw4mLomNFLufw3mBEixJHLmCrcGcjkqSVTUETg3POex4sozGSjIb
6blTZi43Prq38T3MOTDvyjoRbVe5uPa49iLOaRI5t8dcb9B97/vfQwCWpPDZH39w2NV1gasL8+By
NFeP3WZkLogrxyrXHmYiyvsfXTFrug9nRkmrvebm5qAH2gmVsThp9dDW4TwnrSTs4Z49ZQbdpqgv
6cr1lgWLFiAAIebrYhfX9kkxI0+gZJrt5G2ov+PmoET2+8Kd2thRS7Bv7M/Nueeui+qc6e+DpgZT
UZLabxvF3uKgkKn1NeMwzAmffbPFgCY+Ul/SzCVJ1o6bu2NC0MtOcO6gxli/LsQWoWObM9Mij6If
i4XM1EUHSqehKcBUlKTWVmMvzPA7CNx3u/FNK5rgYMUReQotNLd724nJCPpUxqEdrN87u3B9rsy9
vcNbDsHEfumGpgBT00rqkEwHx/YdZofNbmyc8NFJeLitk2t0FbHdKzeHHVuj0QxnXPij8/e7mCxT
JKfbVJSk2x1mX6kvAvqRzZK1tRtMXHniJhBYkmgu3zZiO26OZ8d20kpyUsF6e0c3Amk2muYGTYkv
3fgYl4SHkE1c5rfZ0uPCBiENWc5EK+FRIdrmUrPBSrZFtRu6Zs4FSbqLkNCQ+hvfhgT7m2yeGOu8
bnauSDeTscrminR3d1ssPa7sLu5Myrr78ebz9yV7TRbOVZaeXqHD36w51beyburqsMwwCjYqTeqi
uuYETwnTfkpaSYYusJKGMEse1N4+sQfdmDhJO7NoIiZSxBnVcFg3nDaSRvvIYV/SjKkx6MbHUEn8
XhVyzbaF370CAUc2Z3z39HRzxPjh1ztt7rZd3t5OgSQNgabN1rSdHKGS7IS5nFekp7vHzhRu+Jpw
7zJ+BE336e7i9G2zw22OSxL7r8MeH1bv0LhbSfhm7jB2zZju8823k+TrH3tMRSuprc0gAUm6G9xb
cXWZ2DeDzM+bM06yx5mgJAZnDJ8+K8kJkekdlSuJgZ4aX7pNOUm6bej09vV2mWjTto07jNt1YrfJ
dF+S071tNUoc90NbfUnOWUkuTphgo5YkF5NZPgUG3aaeJBlp6LXZgh9YF7f79HHsOCHxFnHGSVrt
o27HvT5WX5Jj2/c443hiC+9Fo83XQuNBt+DJP+g29SSJAt82NxPaSppGsjMZ9HDoiDVou6fHUUnq
GYWV5LDp08ME6Y5SkkzGrtkzJv+g2xTsuHWBI4mLXteJbCX5+07jnLzNikv/x2WOYB3R73Hm+Jm3
AAAQAElEQVTMSrKKkTPRSb2j7rnhQTfZ9Mk/6MbHmQA4U4Mh9i7B2K5iFnIt71t19/K2dmNocBgC
7qaX9aDYaV7u5cj+FekZdEVcXFzuw/wk/r4k5+RtVtzcXLt7e5BjuLFZ5yzdDm1vnZjF0uNo4bgp
nI6u7AfvZzR0BAX4NjZP+K9/hoGPoZK0xYI6OdYw+drYWS+GLGcCJXu4nxmzpbvjbv9CW5txdB23
L09/+emHn27+TarUj3cuxvw/7pLNlD2+9gdCx3JG28LEQ5rNJtrSzfUo0uZuFy43DW5evL0r5xRu
PX0Jde/PFG7s5G3d9tbiM+zudlQIrOEC3Y5ZVW5sb7en22G9w+Lo8Ma2YHeSXCYFSbq/uDDpiTnT
jXV0mpxNLYkfCvLuogyGDmY6Dme4cf3G/j3/c+XSlXmKeSQv5+oODQ/9sPDDL0q++GHyU7GPxqLR
0Ovu5uIhFHCmlsT/klxXpLOTL6kl2cnbLPbW4teYpbcbOYYba/h0dzu0vdVRhe8/5BhYwrq6R//h
jovJggfdTqHJzJTLUNLaelsiddTMoW4bPtz3zy9OnPabLv33F38e9WAU4iUJT61Sxig/KPjgv9/9
R8mR4z9+7pnZYbOdKqGXnYITTVhmTffhnCnJipurq6nXghzD3dpxc6w1rMN5FodNMGwlWSc7dR3V
uBtt7Jr0g25TS5KMxi4PT6GAGDk3fLel+/P//eyTQ5/ipxWbHo89/pibO6+9v9MD/Db/5t9rLta+
t/u9nMw/PLjk++t+vM7xLirr/HH0Vc9DAqTTzNp2e2vdXFwcd+BYJ590sKPnbt3YYTXvs6q6uwnX
0Tx62MMdEgqSNImgOkzy2bMc2fKt1966Wnutl51w69C+D/EPmjhgf/S/yjVXa66+/s7rDu8zSp8r
T/DzIVuu2p1fxdXN2hfrceQDYPc+w8chge4rucdx37lzEjYEJlWJnzea1EwtSfL0IG40aB3Zcv1P
/k/hnv+5VnMtQOb/yOo42SwZmgh0dnRgj9J5TdU0b/GPUn7k+I5mk8lLPErX+HcOdmZ52Zm8zYpr
vxA4Iklubk4Moll7ed0WJ9zbyJmOni23240hMul1rQ5NUqaWJGHfbWdnlyNbBs+Rp7/6m0tVl97b
vW//3/Y/FBu99sdrfXz5GxXS3W05/umJogOf4MGup9Y/ufLxx9wd6J8OcPHr6tiUODQxme5L2pu8
zYrVNnEwMsk62ZvDHTerleT4cJ51+9H3kc1GU7BMApI0SSAId4sZj6V0uzkWFoiH2F7LfbXkf0sO
f/DxVxXnVj+V8Pi6xxH/uHyx5h/v/uPbpm9HJ503G276+k4TEoKeidl9m+4rNnfRw2xg/aK417HQ
JGcH0ZjhPMc7buyNdy9xAMhkwVZSKapFkxRexiUxUTAckbg0zcYl2Yz14gtsjUyy3cVssXTcXRR2
b3d2dJJiEjlM3A/iopdGH/6fjw6//7HyoQcC+deJK/x/hSRJPvv6s/I5wch56i7XzZrp10WbOYNU
e5krMrQZreArxaRscxt6RZj5TLp7rN+vcsZtjC1Yknro4QbU3JwZF+uzkixOeKydkCRX53xPttBU
19ygyZzTjY9WEr7G+D62Xd7T3SsQuNlOomxxYT5v4tzFbO4estzTU9hh7HBKkjB4+w3PPoN/EC95
5Y8vo3vgyuW6eUE+2COD3fm2zYglCduV3FekpxfLjW3mj7601Owu9yGb23Qf0tU83ENuPYUe56wk
J8b1aYfnCLZm4bwXXxL2cIdETAzP5ujgY6gkdkZyvldd3SxYj2xXsd2NXtvl+AFztdne09Ojs8Mh
d9LUAVtJqx9+1MXFBbckR/P2cDSjFTcz7gJzr7KqFbovBPv70sN23Pq+EbE41BfDVh3qT2PrCAPu
IetRhqev43YvVhIeNZaQ+EHonshxZMMw5T679fTy6OrsREA/2JEkkXgLhU74wvmGzG+auWs4O8U6
4mYyO6QyHuxkmCbaUcPHGrxuNjskEH0bWxyN2+TE0N4xiedym3KS5OFBYF8SAvrBJlKIPBBNZBj3
dudwVpKAtU1ox4QAqwY2GE1mRyVJyPZPTY4V3rex+Z6iUs0dpkmcQGnKSRI2BzqMIEl3wI6kWYFi
NJHx9RYNP+JmnQXcZHbUNvEQuHeZux38ZF/ojFVFuI+BJLl2WUJmTNo0k1PPShK6dXZM7FQcY0vd
pStBgRM4s7M36dmN5WNYb7S1L0bTjgpB3/ZmJwyfLtqxjQnGXnPcBOOki+qcN3lzuk09SRK4g3t7
ACYiyYec0I4k3GszdZqG30bI2ia0wx4cq+HT5YwkOaVfjttrnJiMkzkZNx/jkvCIvpnLssVDyxZX
jmg+i6UHYzbbyisza8+QorB7kTKCldQHE5E0w9faRJZuZn5q25bH/Rfc8pxXhJnnzIUjpQeTWrJ/
Fzc3l3GNA/D3JS1dIxgd/R03h60kq3Bgw8eBqWg8xk2/7EF30L7TvLDPy/FhwQkEH+OSsL5wfvSI
pQqPfNr28PH23UxsHndawSHL3Vx6wb09wJXqmlCZ2NpErCJxNCMTP9lrr3l7OL9OZYNX+y6ii4vb
uEYm+UvEriM9mcK+jpjDHmv2WxwHbZk+k8qxjhtWZ4Gb6z36khAzbQ4z6Hal8Vs06eBjXBKWf08P
jtm/rIF8Tk3hhg2oIUVNIz06JuOFHAUdxo6rNVefeuwH1j+Z4PjeXs4p3LC+cF4RbB8NN4Wbx/2Y
wm2G1LvHNIIcYKeyq4ujhgwa6F455rEWujMtRjtTONVFM5NM3MP8v5YOZnrJSSlJUzEIoAM6bixH
/nlkWcw8NMGZ4ec9fJykFaFA4LhqONcXc2Zj1B/U7qBVZRf2Szc0GZmCkiToBEliTaR/nf7ywQec
m3yShwRIppk7RzZnCMIdD8o56HzpH9d3Io6Jpp2LY6LvLVrSxHzpNjkH3aacJPl4i3p67rUnPwn4
9J9Hlj88H018pD4jBCVZ8bAOujnmxLH2xbrGJ46JEDihd/YwTd5k3FNOkvALzVvsWVdzFU1hjJTx
q/J/ff97o5k2gFeMOHnbAH2fiTjm4fZkHWqdDn9M21e45T4OunXS00SeVmtukjHlJAkTPEtad+kK
msIc/ejoimXfQxOf6b7i4SdvG4CwDro51nFzc3PFKmPsNDlo+FjHBLq6HHOHj0VoEmIG3YyTMjpp
KkpS0AzfK1NYkigD9dUZzQPzJ8MEF/6+pCO9NjQQauSwEIg8iF7GCe2QyojYsUWjY2fiKWTOpJO+
pwBuTHcHLZ+MX7rxMVSyixmN5nj1YVsXDy3bxt11s8FKXJ7LXqbHTg1dKpVMq7v8BZqqHP2oePGD
cw3U0BbuZud25QiVRL1m2sJpLpgtFjezq+0VYSPFeqwJYz2wY0YwXrcZM3mbySGVIZzsLpEeQt3t
DqrThHtHI27cJ0kmhyTJiy2wwzH9Gg6TZfZk/NKNl6klCXeRF8fU9B2dLniV7Yzu+CnCD4AH91cR
XaSIo6hguazucl3o3FA0xWBNpH/9UhVvm0eMZh20tu4JvLADuYi4mrGzy1XgzjFfkjV025ONFBvX
7NtsnKRDs4J4ENboIUdHNrz6DR9HJnB0SmX6Sjbdq5U0WQfd+Nhxc+lPJG8Du9Z2Kfs/7q3tlBQ8
y29qerixFykmOgIhJ9oL2Wtf6y52lg9cRDSeBE33oR0TAqvUOt5dErGpeo0jfT1nxYvNe+5gxw3b
a/h90NF5r1ZSF9UZDL6kScPMAO8p6OHGJtK5M5qF82agyUKgdITJ2wawfnlrdLi7RPapjGO+JFa/
HFcZ0lPIZqW4p2khccVxh9HrvoTI30+mqiQFYndSHZpiHPnw06Uxc9Ekwn+kydsGIARuuAva4ZjV
g/FyxkpydXHxJAQdJtrBEToR29GjHD4ZexhvT8LpJSdhXIODhMyehcfdwuaFoclFt6XbcNtwu/22
od3A/NKG/0/dbmtr17cJBS6PPPmgseNenwT+4OstanXM8MFdSGxQdJjMDua8JdzdBW6uhi6HJcxD
gHuFWJVEHkIHNmatKhPtTXqie6C7kw4OlFRfa0KTiKkrSUEzfa/WXJ2IktRh7MCKc7vNQN1mRKcd
i05buwEvaWeUyGSixaSXSOTh6SmcJvYgvQixh0A2S0TOlU73m8BTtdniI/a0jDR522BEnkIsSVSX
yVvkkBDg7duozi6z2UMw8nxSuA+FR+g6mM6UA5LEDsXc+6Bbb5d5zgw/NLmYupIkmy768sKVVU+u
QjzDTJsNtwcMHAM2dvAv2MzBioM16PZtSkgIxGJGdEReBPbakl6CWb5eolkBpEhOMkrEvIGxLdBl
MnMOXE4aHJm8bTCkB/EtKwSOSpKQwJLU0emQJPWP0JmmI9LRjU337uHumhs82Qbd+BiXZLZ0cwbC
mplRambCtiHLLUwMAOerstdeUXgwOGC6d11NOfouwG5mbM5Q7cy/rPS0t7cyZg6jPrcNuOfFyI3I
EwuKyFPgIRSQIqHPdMI3PJj08vTyEg7ud9BmC5NjalDyXmt9e3p7hmlGPA5mTQB713ImsKvXdj62
3mGaEV+M3h7bLIxsUFK3Sxcz3Ib7P+5u4+KyxJLU3eXEUDq2epAzHu7+7U2SaV4jb8waR07FAdy7
lWSiOoPCJnYqB1v4aCXhbr+rmwvncjdXjlWuvcwSrl1cXO0U5drtgp/kEHngeLiTTF2mPjMHe3Ow
0LThX9put7Yzf96mDAbK00NIkp7YovHywiMmAmzszJIIRUGBQiII2zjTxBzv8I4OmnG4unBXhKOO
3XhxD3fdXZlpHm3jklx7XLDi2+7S22u/GS1sSba74Jbv6Vs+fmEA/r6kizPTKpJOCoEXG1dl7HQm
2sixjck+/brX0CSLycKayUJqEvkH+RgqaS/brcXSzeRW5Uxk2M2ZprXXzW7iXMbHyXxZcrluFJLU
5zxut3qRca+qnflhfqewBYSPa7VxPDwE3tM88Qixn8gjxE8iEs0gvTxI0qOzi+aci87M5LPmzitr
crMIBG62YT644vjJt92l25WJn7aXAViAzSpby4WdPdJ2F2yBmu00I7aPcC04pnBz6calEYLxvbtm
+Pl0m5z4UkzkjGpgpnkx7waDYzO1W6MlHeyLMbeluyvVNQY60oEH3QIlF65q0WRh6vqSMPKZvmVf
XUZPJQxZ3tXZxXapKIoVnfbWNkM707eisI2DF1JGbOPgvhWjLyLGm+PlKQyViURhvriHJfLysM6u
j59kPOSMTSEEjA8z/bzNzgQc9nXEHPbgTGOvXbtj0yJ7CvEAnYvB4UwT2FJup/AYneUehbunk5bL
pCBJk4TgoOl7/+fk0X9+yg5X3e5zJxuM2BphRQe7crDEEFhWAsTCGT6+Ut9Z2K88RGWYz+h6eyd0
ko8JSoBEbL7Z5vj2uIvpSQiwb8jBSWaxtY77elg3enp6HMlogL3megN+DdEOfRYnJLAkGVl7Gd0D
8XPt8QAAEABJREFUPV3m0JmTatBtSksS5pmk2OsN18Riz4BZIvFcP9zVwv0j72kciSkoYxf25oxr
sg3AKaQ+ZHNdi1O7kF5EZ5u5izY7ohqIMZQ8qS4aj7tJpokc2NgDS1K7scuRwknWZKM6Tb7ikX3n
w2CiusJnOfId3oRhqkvS7JAA/DPwJ3ZX0fc8kQ1wH2ByRggFFifnZhR5eHyLjNiv7KAkeYs8vtG1
3zY6JklejPl829gVKJnmwMaMJBnu2S2NJSlo7uT5QghN2Q9KgIkOM3mb888z6dkXPeTg9t5sJ73N
6ND2fZLkmDtJzJZsuOcsp1iUcQdzGjl5XJZ8jEvqYXMZ2q5hs/dwrGIW9vbYLu9Fdovq7sHj1ExW
OAcPgawZFpl5mWx3YZZwHB1v6mRF2OxndnZhi+IYccPn0+2Kx9dsi+od7uicbcKk7eSuiP2zYlO5
udgWNVB3JqTDdewDAfwlYrPzH9M7NdcaYrN7439vUw7lj7C6w287NsultePm4MbD03G7M0Qm/br2
JpoU8LHjxgTmcc0mg5czgTM293e39WHiCpa02C+qu6eHU92YGD87u+DltqLAJFDsRbaxmmwWOScr
wjzf3J9H4KLYtGIutstdXJjxftujW0+YuygXjmmMrDPhcX04ar8iZgv2/FpcOWR6oG3xiKSrK0fc
xj3i70v2Oj+jvrOhSbh/h3uI7Y7ZMnhTD8IdW0mOuM/dXF2xyYZ95/ja3WPuzV72SzeQpHHDhZmc
mPNLCJdO5GxqSawUnEV1ddFubq62sx2yviQXL0+OXXBpnO5teyNuVpFyqiLWuCTOjIy4NHxWtjd6
V5eZOy4Jm1T2PyjxwCPWNnFJw6SWxDLFWVRnp8twqSU9x3HeDGwluTifftrZAG7E9t1utRupDhPp
wNc507w8u2iDodNk7cQNj9jLA0sSNpTu0cONB93CJpGHG3xJwIRklp8P3el09DMTByAUOOVUntbn
TnIoOknsZe2OObSxVbbu3Z3EDLpNojgAkCRgQiKTeptH9Y0Y7ruZu7s7HQ6Y9GZjuB10+nj3uZMc
kjyxM+7wYeiiOmdNorwAIEnAhGQ6k5tkNN+IiZz0K/erjBOGz+0OBzdmz+SeJanb3O3Si3yn3VPv
jz+AJAETEl9v0eisJOsn++0OC4G146Y3ODHoZnDKShqLQbdOQ+ekSaAEkgRMPLA/2GK2OD5522Cs
oUkGh4UAu5+woURbuh35ShZvLPIkjHjIw4F5tfFgBekp7KItzKDtvYGHMiZNagCQJGDigXttptFm
+LB6oNudsU2soduttx0ylLxZ26edcqajd8+GkqWDDp81STzcfAyVZFKSco2J4FFqPLZtOwyPlzIB
g1yxObTZwjnVtJmZ+czVNqtXT08PMysZ19uXZqNgOOKS2KFoC1eEId7F6MJVETN3RfBCa7Qk5y7G
Do6jM/OxuXLkg2RmFLEzRo5f4XitbVQUrkivnZhPvIuLnYq4Wbppm3gCa8yXtR0Jwl3gPsZxSczk
baPNg0Z6elg/2Xfw41uMVOx1TavT3zYG+fuOuLE36fmN7narwSj1dugbFOaDlY4uRz5YGYYuqits
5iSJA+BjXBLh7m4bZITYZ4PgSi1pMbt29/QKhTZ1YSMYOYvCt6Kbq6u7YOijwoTzuFo4d2GKEgpc
bJ5kM419i30p5+86OBvOw1kUXikQcFYES1I356QC+MSYTI02j5A1NlpgU5EeJtQb2WtG7oqYXa0t
jDgq0munIsy3Zm7uNpJkYea0tO7iOg5zuE2XiF3o0Xd2fEReOoMRq9I0x2a8tXqO9Y5ZSRIxIy56
g1NBA2MQBzBLEYQmBfycVRJxxrMy0yEyE0vaPACuPa69HLtYX4PcRbFPMscu2HywswszOSw7H+OQ
5cxEs729trv0oF57FWF0hOsouBo9vS52d8EHsnm87VWEmdjRbkVcOFd1uzB2pp2K2G1GF85mdLXb
jGPCTKl3Nz36r6O9xR5YknDfzUFJwh5xgo3hdiS7iYSNe9QbjMiRM2G/TWt3bDhvGLotjIGN7TJd
u0PH5TPgSwImHjOne5vvIVusD6tETo2++7G9MN3tkR94rFnY9sFOa5MDool7ke5urq1Up4MJ4IYB
993kk8LDDZIETDwCJNPM9zCXvjVDiWEUHm6DE303R/QLsaOH2Cdw7zHcqMs8OdJMgiQBEw8JE5Q0
+rn0p4k8XBz+RqTviFaVMTioMozktTo2f4AvyXT0Wg332nczd5giZk2GBEogScAEgxC4eTg/edtg
sAdsGunZxYw8jhw9ZMWH9MR+PAc93NbPaB00qXzY+U/aHNOvYcAe7skx4y1IEjDBmO4r7rrnyRh9
Rc4FBOExBGzOYCeywQHbCg/t4+31hg5HPER9VhJ1r1YSlqSZASPHKPAfPsYl4QvP6Rq0WPDANjOr
j81yJgbGheYYbO7u7uYsipnnp5cj+tcal8S5Cz4wzSRlHPpeNVsnxnWxTX/GzGFmtyKIoyLdDL32
j26xnS8Jj7Vb869xVMT+0c2uuM1shg6ZWZx6TVwVsdcmZny6qLeHoyJMaklXdhfsvnUb09SSWJLM
95yUkZmbrbkVD7r5ODwxCHYnYZXBo/vikcbpsBWGx91utRuxB33EzLqeHgJs9+FBN85gMcfBI25m
2uzvK25pNaCJDB+DAHrZx4BjeT822zMTuHHvYq8odjFHUb32i+pFdl969orqtX90rqOw89D12j9h
7oy+9iqCeu3v0v/PkF24T7i3F9k7ei93s/SiXjRMc90bARJxr+le50f3FjFK5GBCJCvW0X3sTnLk
azJfVpJw382RZN+45Ca9Affd7j1gEnu4QZLGGhckcHP1EHIGK/bYmcLNhZnCTcgxhZvZ3M1ZFGKz
TnJO4YbYGc5s98Cr2AkSbaZww2aFnSncsLHgVEWsU7hx7oJXCQkBR7Qxm5+Wcwo3JlDTTtQlwRWo
SWML0M4UbhY7FcF2pt0p3JCdlr9nsCGAzPf6URjjG8KSZHBm0M2bkSRjp0N9xr7u2O2OkMCRB+bx
ybCS1HmPkmT90q3iYj2ayEz1DCXAhCNouo/5nlNX4y6SyFPY5oyV5CEQLI6U+5IORVdKrUEDlDPu
8Hv2cJuN9NyJP70kSBIwwQiUTjO3j8GEHj6kB/WtCburxY7FcCN23jgHt8QGtadQcLvD5FjAtzXo
qU8fu6d5TAvwmeYjwsYp9nmy0zhj5yMeimKsZMLVtafTbGkzGr69PaQc7OGePfEH3UCSgAnGdF/S
0DwG7hLsTrrxbTse6nJckpxiug/Z0NxqdkCScM/XSyigOk0W2bTwuUEnNDV7Pipr0t12Yz7YcbF+
R2X91/pdkWSa16rFkd9fPv/6tSZaRxEdfc7+Lqpztv9sNMEBSQImGFJfcYdbM7pn+gKCjJ3BaFxQ
hgeFz5zuQYzwiHmIPbtIIlDuf7Xm5uGT50t2fdTjwLBAWWUdFrJlD4QteyD8AeWc2ivfeBrpXkOX
qcuErUgsZ2jCApIETCSwpfDWPz5Ljv++3Ft0W2foNZrMhq6ONuMoRvf60kbec9j0MIiHzVPiIfYg
5dPbLJbPyi9evHA1SCDEytLjcEXMlu7PKy7jH6HAHWvTcmX4A4sieyzdcpkUJGmM6UWIc84ga642
zoxpnNExqD9vEndRnMnXEPdy67peO/na7OVxs1eUdeDcuV0QZ/xD31A791nZbxN7R0d2z6p3mLMa
/oq4cOWMGzX4if309AX8Q3oKI+fIFsyWKSNmRSwKwR2wbkOXxdCJ5cnBwG487IjHdtuNnY5PnDSG
EP7T3AO8t+78p1bXjv/0cnMN9BF0jGp6SZPZcuzsJfyDvVcPLZh99sI1NJHh5RRudm6p/pnPuFNL
cqZjNZstHVyjtkyEoYuLbSffmlqS85WLL3wv6uWawq2HSb5oczOxE8h1u3QOUxELZ0U4v3Iw0xYj
16NtrYjZrdtORRDH0dl8ba4cOTJ78ElzzUXHnLALZzOau/EJcMxzwubItEoSdvTaBlvcO9jzUnHh
Ov75O/vnXHnA/DlYnoLmK2e79PSa2juwAYXlqYsazhGO/crNbY6mXRsr8I3kFuJ3uaXtz3/558DC
ju6eE7pWdG90mszYD4UmOHyMS8Ldb5GI4xbB4uJsakn8OJFcRQ2bWtLCmVoS7+Rsakn8GJPOVGSY
1JJsRZxLLdllJ7Wk0cXkbGpJLKycFenspL+r1JJDuFzfjH8OlZzDv8v8vLE8RYXNXBQ+S+ZDUnqm
f9fZ1mHbv8N+YixJ7YbO+yZJBotlxoNz9hSV4w4XArgAXxIw2dDeasc/n529hJgUScT82bKFYTO/
HxEU9kAI1Wbspkxd7caOVqZ/F+Tv02roEDuQxnZMoEVEyPw5v3rrA3x6CLADSBIwmTF20hUX6/HP
/2P/jGD7dzHz5HO/P6ej3RjYg6bLpMZWCo0/LjN82kymX/12NwKGBSQJmELU1Dfjnw/Z/p2/RLws
KizhoXkRUfKOW5Th27b2lnY0Dp/liSSke6D3h6cvHPj8KwSMBEgSMEVp0RsOlHyFf/BA1aoH562K
nhv52MIOnfF2S9vtb9u76Xv6jM7VzVXs7+06zdMnwKemofnd9z67eE2LAAcASQKmOnig6p9l5/EP
/j124eyVD85TPhja/u1tUiiwdJrpThPdQdMdphFjC/Dgg7tQQOLRfR+RyNurvOrayfLzZ6qud9H3
+kXelAIkCQDuUHb+Gv7Bv0QE+88K8A2b4ScP8J0h85khIT0IQaexy4QH7wyd2LAisGC5oB5XrEOu
bu7uAjad18W6b75s0J755NrXtTcRMCr4GJdEW7pduebootmciG42GROZKdysAYtDSupFZoulk7Mo
s8UV/88mBoede6zHxYVjF7OluxOPuLtyTKLGhEpyTT/E7sJ59G47FemxN/UqWxEX2yAAtiIutjFZ
uBw8DI934To687bnTi1pZ+ols9luM3Yzk94NrQiTIxOfEnsEgbub+1inlrwP1DS04J/P0Z2heiHh
LvPzxj9+PiQWImOnicI/Hcy/RvaXThNYQ2MAH60kN1dXzvyo+Ill5vnh+ogRP+G2u/Sy6RI5i8JP
rCvXUfCthh9Jzl3wE46X2z7J1vnQbHfpYSdj5Cyq205FXJALfro5d6Hx2QrcXGxmlbRORWi7C9ZV
zjZBrIbaqwhWH45mZLWVuyLdPUxmSZvUklbptO7iOm7Z3O4zJtpy/Rsd/kHAeMLHUEk3VxfO96qb
mwU/xu5cD78L6nXnepbw8+DOrW7dnEUxR+np4VzuypyVK0fW7B7mUeY4K0YsLNxF2amIdVZJO0d3
xQ8/Z+y4qxtHc7l0u1hcuSuC1ciNa/JZfMI9diriZqcZ3czdbu7cq5jZ3SagcQR850A6AAAAeARI
EgAAPAIkCQAAHgGSBAAAjwBJAgCAR/AxLgmPYZktHOH83d29eBSpl2N5D/cuvWx4DldRFmteRxfO
gBruo0aWYDIAABAASURBVDMzEFl6XFw58kGiXmS7Cx5y6nGyIhYmtWSPnaOz4T82I27sDEsuZpuK
9DBTFvXYOXqPdWImm6P3WMf7hyy35si0VxTn3Gfdlp6BXfD46aSJAwDuA3yMS+rhir5DzOPX7drN
EctnYVPX2tnFXlE99g49zC5YMlx6OCaQwyfkwvkk2ymKOYqFoyKstto9On7CbYMAGHFxsQ1X6ssi
Z+/ozMRvHDPhMaGSFq6K9AzTjN3IzkuibxcXdzdQJMBxeJla0h11NWtr2zzCFwT4uiNzW/P5ui7f
0FkBwl7Cxaytu9lokS6M8hP37zF4CjczdatW5xEuJwX9maM9Pdxa666erTeKA2ZFzvXDBaKu1osX
9P4L5EFubZp/3dAa2YdN5D1b0t1QbzAxcUmEb+jscNSiqbttQW7imfIHZnaeK//G5OcfNW+mzN34
9YXW6Qvkfl3NtdS0UH/BoCncOq9VXruoc5OFzpwbJHJpbbnW5hcu9+yfFa2zsfKGYeacEFEvIXDv
pVrPX26hPPwfiBLdwns1d/a4CCWhsjmd+m+l8u/50RcrWzzn+qO6BrzK3COQKcLmdzdVW/wfCCVu
1d3q9jBfvXyrrQsbbm7E9JkPfz9APKgVrfHcnLPBYbVydgo3/MNZFFaj4aZw87h/U7gBkwYevr+6
dRf+9dFlNN39xidHbxio5qOf33D369Z8fr6+C1l033zdJfaztFy7xfmhNt104VojIu5+qrrb6m/e
Evl6tF0++NHVby3IcPPKWc2VL7+hkbtIJveXobYm5Bsul073l4YFi9pbTL5yWZDUjaq/2eYdED5X
NjvAA+m0tR0eMnfd0UOai/rWr76o/Pwy1aW7cf5m113fYlq6Gi/fcpd6dFWeef9sa9dt7Vc3jAMb
mNtavtBcPn25tQtv2N7w0dF6d/ms2T54J3avmbJ5c/xneCPthculZ7Xamw2nz16p0XVYV4WH+AV5
u7XVXf689MoNqqvxws1Wd9/Zcj/32+1dEv+ImaL7N1ErAIwnfDSpuzqQHxaC0Fk+VHO9Vkf5YIHw
jySNN/W0u7dE1qWt7RJNJ7kig6lbX+t8vjfT9uUs8AmULYyS+1lud1noW/XdM6MkXQ1tne6eslkB
QQEinwD/2bN8p0v9QoJ9vEVeMnlAkM+gQtzdsGkllEjC5s+OFNGUqcdDKnW/qb3F9WW4u7tnUKj8
gSipe3vXkNmqqeZb7hHhfjpdu6W7reGmZW54ZOC0IDlruA3sjv/v4Stzb9FcNvoE3JVgjFklFMm8
u2puduIju4mmBYX6zxQJA2ZMnx1IjkuuawC47/DQl+QmDfQ5XVZxgDRr2z1mmnAvwO3sF21iSzfT
wfLwVcbay+fZ/W3dTUtopMy2ThZj45nKTzy63RfMD0S3P6emzZ3rfbVCf6trRtAw1oWFbq3X1rYL
fENFPqhHp6n481c9Pg8t2+RrbPTwmy1tu4gtNZtjWbpaK0orqi0o/AGpyHhj0JpObb1Z9j2Zj/Hi
zdszQrq63SUCwaDdmuq1tEAom+vv6k4EzUTn66Y94MNOd8iu6nQVWLx9JMjNJ9TfUq9rtSAfBACT
ED66tz2CIjaFWLS32r7+2iidhty/ET/8qG/j0VZaOOw3U12t1TdFykdJjlXuoqDFUYlyxvDpvHGx
iWo1Vt42tXdcu0UHzbJf5uC96lylyugfKV1PfXqtNsgfe1Bkcmlt8WVqjs1OHr7Ry6Pnk4wLRj84
WwTVWnury/J1rbbNaGw0hYk8utq6zKjPzcTu9f1wYbel+3Y1QmRo9LNRdGMZI0nWVUGoixS537iK
3Em/cJ3maLvHhM9qCgBc8FGSLO3NpZdufdtmQKHKwBndQV9WfvSJwIJkcZLhJKm1vr51ZviSEXwq
3W03W30WKxNmunXWfXX0ptE8a5r982Bsq6LLAveAWQ+xQudO+j+0oPGTGoMAebn7+IcLq74wDX84
ZKi5fNRY7y6aFio1dskVT8b6ud+6+j8n9e5xwX5HKw/qxB4evg895MvaVv+qc3WdFirzGnIW7Kqa
3t7pC+bOYE4CK7YPunzboVxlgD0I34d/tPZhaev548dLzrcSEQ//9EffE2qrSz794l9aM+7phzzy
xMPoiw+ONyPpvCd/+kgEav7XEbwlNeORdc88HIC9loaa4+99dElH31XmwrhHEhai8//7lemh1Q/L
rH1/6vxnZ2h/t6+PfG0IeThOfOWSOPapB4lvvqw48sVV04wH40KaS4430tJ5CQ+iL0ruLnBK4nLr
68+c2qHqWnNMTPQwGyxZ/gMHU4/6ij3/8fIzQxbiweOuTtr5pEmdDReaBHPDZw8ykvBpUEaTmByb
pEmU0emkSR1jlzTJQHWNWdKkDqeTJtmryOiSJr1X/NV/H9Wg7xZizk/f2hxyuU78YJTp8O/+dGt9
9pONh7/0TUggP3jlj0duzfnpG79dg4q2bTt0fUbiG78J/fKjxrlPPmz6R97xh9N+ZPj4o/NGWlf3
5fnWOwJC+Cb8evPCL/Z+YAia615/1SKb871Vzzys/+AfX9w0Tn96g997Lx80xL3wvN9nB6XPJBPV
38yInqvbu22X/kcvrKr5y95bazYn1Oz+45HmiaVI/++vf5ofOXeYDcrLKxSzA5Az8DS1ZG8vR0ZA
2tLNzMXBFS7Y0+s6Y24QfkIpanBJzGNGcSUXNHezqSVNQ02NHja3Yk+3ndSSzCwoXBkZWTVBQ+vB
TpbmdEV6uy0cMVO4KMpoG37UVxGauyLdvVwpavsSW3JHXSKLMxVh4pvM3W62IU5M3ECPNRBBKByX
1JJjAN365eHdJV9sfOPH3wv8hDZ8U/3pR63Eg/9XKhYQRGSEobgERT444+PreEtD3Zclxy+HfO/H
fqKBmphMQ9SDIMS+0hm+6KMvjjA34U0tCk0Iafryi691M1Y8ffeBdV8c+uP5r3/9xiPfc/njB0ce
/s3Pn0V0xX/9bYLp0TjBu3sFv719fUScq0TIeURjlqJLhEZRlNBOUffn6GNY1H3KdHb/oQ1YCAgB
ImYn/PbQk+ib93/3q/Mo5EdR6F+Fx4nQZ74n+ehrRMx45Ke/iRQSjR990GKJIGbMjX5YTBn+1Xy5
xnhHROjmI3/cRT+56vk31huO/NfrhxtHOLBJbzARhBBpvyz+8kfPh3zwRc39SN00AeDj6+v+J2gH
piziGUHEra9bUdC1I7975R/Ez//jiYfDdcKHA8SmJ36ERDPQ92TViP7m+N9eL6ph5Ef0MNJ//cGu
3x032hZF664e+dt/lZQlvvrT74UcafxmYIXJPMj86U8q4BfkRzd9YWAseYOBMhjAQuoD0gEAUxVx
0JPP/+ZhQ90Hf6toDXkQLzBpK987vuo36x8zoC/+8vr+82jeL197IsKn+u7dJN/70ebfPkzT14//
7YOv73ijCd9Hnt+cIKaQNEj4r13fDBYhXfUXhrXPvxZqEgv+9fZN1zXk3B9vfvUWdf4fe8/r8I4I
GAzv3NvApIcX7m1gLJhs7m1Dh+nFdw4jYIrxbZsRAYAdvktJwmNV1fUtCAAAoB+YNgIAAB4BkgQA
AI8ASQIAgEeAJAEAwCNAkgAA4BEgSQAA8AiQJAAAeARIEgAAPAIkCQAAHgGSBAAAjwBJAgCAR4Ak
AQDAI0CSAADgESBJAADwCJAkAAB4BEgSAAA8YuyncAuRB3X39CAAACY7QmLsU9eMvSTt2/tXBAAA
MCqg4wYAAI8ASQIAgEeAJAEAwCNAkgAA4BEgSQAA8AiQJAAAeARIEgAAPAIkCQAAHgGSBAAAjwBJ
AgCAR4AkAQDAI0CSAADgESBJAADwCJAkAAB4BEgSAAA8YuznS0K6s1mql4q0CJGPZO3PjJcyywyn
c9dv/ViPf5M9kVuwdYmYWagtztqYeZzCy9a+WZCxSDxiwZrD+QVHNFXVWrwPEsVk/jUvpulgUUW9
DskUCYnxwSOWAAAAzxkHSZIGK+WiIq0RUXWaeipeSiJEazV1eutabV2tll4iJhCi8EJGW5BvuNIB
NTGcU2flMUqHIYPC5YFyCWHSVh/KL6zFC7RhK0CSAGDiMw6ShCRYYlB5NUJNNVVNJmWY0KSvrW3o
X9ugqdWnRAQiU1NVTROzgAhWhpMjl0o1a3XsL+GqAvWGCHaCTVMVAgBgMjEekkTIFJEyVK1F5npN
oz4lTEY1aGqMuKslkyGt1lijadAlBkr1jZp6M7O5LFQhJZhfTHrNoXd37q+o1bbSSCSRz1+RokpN
DBMjuqbgVyn51X3F16pTVqgRColfYSk+ccO6jCrdsTZmB3K4DwgAAD8ZF/e2WDbfavdQ9eeuG5BB
W1mFu23korVrF+HF+po6HV54/VwN222ThEfJsISYGg5m/iw17+gFVo9IZNTXVxzK+kVq7jkDAgBg
qjA+I26SUKVcwPzCeI4oXU0ddgEREdExyig5tofqK2t1VH2fd0kQogjGOqU9ps4vbcV/y9e+eujE
R8dO/C1zZQBC5tr9efmn6YiUd04UpitZWwotSC088Vl5+e6s7D0n1Kpwdhm5fPuhcrzws0NgIgHA
RGY8Om4ICSURikB0oZHxHFU1yDQNNNaaBaEyOVLI0IX6htO1DaYLVu9ScLhCIjQ1nS46x9pMSFde
kK4qxL/QOqtDvLFK02RaEoYAAJgCjI8kIVKuDCX3N1LIWFNeRtY2IxQQrggUi5Ei3Hd/fXPtiTLq
upHZENtTMmwkNVEGo3VPChtWd5dF6fVY0QgEAMDkZ5wkCWvSogjiuIZG+tLDpYgZVlsSwbiXwpVh
xLGK+tLD9TSzGRGyiF1MkmIRQliVQjeq39qi4BiAMyEAACY/4xW9LZSGLpBZfzUy4iOPCpdgQ4eQ
RoQyi+k+m0i+IEgiZDp6iphgdkHdofzDp3WsXBmaqk4czt2eXVhD2z0MljLWfKK0TTpwgwPAxGfc
PigRByoUAQN/ySIiZWwkkVgWpZAMLA6IUAazi4mItampSl/8G6VRb018cuXjT8bE/1iVkbf/WJ2W
titJWPjCrcJXq1bFPxYT86P0Yj0CAGDCMn7fuJFYbvodQKJwZWDfQBgZrIwQoYHfQ/o3Ec9Pyf9r
fvoTSnkAicyU3oiIgPCYVevTVWvl9gMpxfNVmWkrw30RAACTApdbX3/m1A5V15pjYqIRAADASJSX
VyhmBzi1C8wEAAAAjwBJAgCAR4AkAQDAI0CSAADgESBJAADwCJAkAAB4BEgSAAA8AiQJAAAeAZIE
AACPAEkCAIBHgCQBAMAjQJIAAOAR4zWFG4NJX3XsQGFx5QUmGaSAlAVHLIhbr0paEcKjGSKZnJcZ
lSvy3slQOpC4aYyOmJJRGXMfjzieUFVFhzVE9Nr4sBGnPDddP7I1JUdjb6YZebJavYHO/0VaeVS2
eusSKbpHdJrDRTW+y9cuDRGie8R0/eyh0mZ5fMIS2QSc3FRXkr4+W5vyjjol7J5b4n4wXpJkul6S
lZF9rF6iTFyE3EZ0AAAQAElEQVSzcWuyGDVXna4oLVVnapE6vy8LGy+QBisUVDgJ8+iOCvzWObin
QCyJd0CShLLotPw3KVaSTIbq/VlqjWxdRmqsdSItRAaGi9EFNFbQ2hMH1MWR8vgxkCSqvqRAXR2v
iJuQkjTRGB9JMjUU5eQe0wavz31j65K+GdviE5O26q6cKKd4lUFEHJGUk5+EgPsAkySif/o+HX1M
jAhpmHLJItmdLSgETHnGRZIMFw7v1xhla1NVSyR3rZCGrUhk/svY8KqdpsQtK3SHC8ur9XRUWsEb
ySF01cGduXvLLmiNiAxasGJDRlpCRJ+AUTXF+9QFJeW1zTQZEK6Ijl+7Yf2KQPz+M2nPHVIXHjpx
rp5CpHy+MiYhJSVBgU5t37ijPvEt9Zb5eBtD1bsqVWH9gtSC/CTGQDOcy0rZpol5oyBjEbq746ar
OlKgPlCsqdPTvrIF82Pi16nWLpKyr1lDTUl+3p7iqkaKFkjCY1UZW9cpOHtelCb7F2knQlNTyNL9
ZRptKyJDl6vSMpPnc2kxfb34wP7iinLNRS0+f1mYcnlyauqgFzuTbnNn7v7KWrYcZUzcWlVSvLXn
q7t4MFe9txzvaCZkUYmqtNREawpy9gTKIzMzY2sOHiwqvYjkD8WnqFTLyfpj+9SFZZpaSqpck5a5
acWddz59/cSevPwSTX0zTfjKY5IyMpKUbL7Pviu1dku89nBBKb5SIlnMmrQMdl/DlZ2pP9/LJG/I
WRuTg9jUVftz4u65y0VT2lMFuQcPlV7UkWG46TLW3THBHLsK1Onsn2091IxQY0biUWaB7Incgq1L
xHYbzVC1Ly11D5X4Wn7GQ1JrG+b+Ku0QWpv3Vooud33mcSyW+1Of2s+sCt2ofkeFDqhSD8gy/5oT
33eHG05nr8+ojs97Zyu+kUxXClS/KJA+tzW8sqDoXL2eWJ71Tk58oMO30LB3xZ3CLxYWVdTqaVL+
UEpGWoqy/1kz6U+r8/IOna2nAxcsT0hZJ6HRRGI8JInWnq6sRwFrlw9rzNPGC4fepeOfy9n7mtRE
ETJUVfByav4V2fI16alhqObU/v05qVo6P3cNFhFtcW5qZoU8cUNaSqhMStDaunqK6QEIDRfV6dv2
Ug+tV2Wkyn3FiLpe22qgaSQJWxJBlmqqtab5IUJah51Z+Ij1+PqtiZARhvrqGp1kQQx7Lw46I9P1
w5mpedcV61IyUuQSEtHNtVoKbyBlbtkDaan5F6TRa1M3KMVU+cE9OakvU+rXUiK4/UG0/nheQXRq
5ltZEURNUV5W3rYM9FZusm1nntZrr+jEkeu3rpEifdWJkuL9OzLQG+qtbDY6k/5Ezq8yiqgFKxPS
UyPFhsby0kpNfUJ8iATpzuWmbtuvDVy+dotKQTB3cNavtOit7ETrxMH4GpRlb29UJiZsyYjVHNy3
P/Nl7UpJfT32rTwXT587WFCYlR0sz05g73L6+sEdqpwyYsETqsxFUsPFogJ1aqo+P3+LUjpwpfaJ
Ezfl7I+S6ip2ZuZmZQXKc9eEiIPXZaTrM3OKyb7+FyEJu2c9Ys88vU4Zv0aVEVdVtOdQzg6x7K0M
9t3m8FUgFevT03Q5eZrAjRkpjFuKYHqFwzSaWJGUkVqZmpeXH/NW5opA3el3s/Y3yDe+pVKSYsOm
rFRjZn6DMi01mTkQKQsnUO3IFaHK9+w0JGzN+zs+VQMpceYWGvau6Ct8XwGRlJq3RSFuKMrOyd++
U7Y7M54xOClN/rat+/ULEjdlxgQaNEfyt1/Eb+twNGEYF0nSURS+CeTSkTre8iRsBymYZpYgbUl2
4UUpfk1lsq+p+LgVCmJjxr6C8tgdKwhtVR0ti9uShq+ldc9FfSVQjRe0hDJVlbqu71FULrGukIQr
A1FB5QV9UohMf6G8iVwQK62/crqGSpSRuqqKeiI42eZWoOovXkeRianPJSv6zryvMFNTsXrPBfKR
rPyMeNayiF8eSqq2FRacS9yx1M5D6Lt8a1rKkkCmkJT0jJpfZOw/UB6fsWLo1qQyJVPZ/0d84prE
gl+pDh3RpCzCWxou7Msv1ivT38ntr138ug3WFq4pUh+qD1yb2/esovhoxfZfZKoPX1i+pb+JCOXW
7fjNjH9bqSS163NKL0Tl9rmNYxcQzar8IxptXAg2uHRn1eoyWpmmxirDHCZupTIwVbVHfWINPm5f
WYqktNQ4Zq0sYUvq2fKsI6X1CSERhCw8MlwiOCEe0v+6R8gVGW9krmDqlRgTQKtePlF0UbVkqdSZ
qyAOma+QEQQRoFAu6hPWERqNiFibtlXzq6zsd5XE0tM5H+sWqLJTWMNWHBwh9yWIJlnEImX/iIQD
+XLMiFikynyONWkl+OQPOnELDXdX9BUuiVJt3bCCaXTJ+rQNJ1R7ijRN8YmBJm1FQVGDfP0beVb9
io+Nkb+ckleBJg7jFATgkBdQroyS98u+ruZslZ5csPzOa1aqiFWQzRdKrxjweykilNQeyc7cefDE
Fd3g2wH372S0Rp2XU1Ci0Q72RBAyRaSMvqKp0Zt0V07Xo4jEJ+LldG15g8Gkv6Bp6M+YchekbH4I
UX0oO3vnwbPXB5tP+srSKqNsSULMQE9HHLYiJpC6UFGj464aIsNWKAL7/5AoVkSS2mpNPYevBI/m
FGRtW//4kzExj8XE/CAlv5rWNWsNNKOQJyrrifmJSwKH2lamJs2JK7Q8NvFOZgWJIj6K1FWeHjgE
OT++/wSERIBMKpAsiI7oa1xCKgsgaH0tkx8P91XLNHrfmLXRA71FoTx6RTiqKa/rz6wgkIf3ZXNg
WykQv7rrdePWGyAjYwbqRQYr5SSlbTWYRnUVBjNiowkDE7emrhQez9q645ghKjUjKeKevJ4CIjxa
OXCqTp68/buiv/CQReH99RCKA0LElPa63sQ4OM7WUBJFzEAHhZApo8MJAZo4jIeVhO943OtpYu9a
+9pEiEjZnYEumjLSiJSKB21P4D8FGoMR3y+yxIx88kB+/r6cjIM5ZGhM/Jr16+OWhJBMOoC8t2T5
anX+jqJ8gWxB3Mp1a5JXzsfeH7E8Opw8XKVp0BOVtabAtYowhTawoLy6XktjZ4ps+Z1nbABhxJrs
fFKd9+7enON7c3zDlyesTV6TiK0tA4VvBm3RS/FFd+9ABlP2HkzCl7yrKvgvWmf7btWdy8t4uQg9
lJi4aX1EAG4PfXlB9iGazcliNTZDScKmDbGzhTKj+kJVfOHdKwL0/UpKiAedAMFcBqF40BkJ8f9o
2jTQ8q2lmT+Oyby7Bgsok/WEsbVhY/Ca6PGSJEJM3jFfhQRTe5ppZtMorsJgHGg0JJsfvyDgmLZZ
Fp+SGHGvg2uEVCLsv8ecO/nh7or+wklSePcNjBuJtl5NgpQMeo6EYuYvR0SbJ4yLJGELRY4OlmMD
Z8kiB980BCkiEKUzDGp1qlVrMBNiEdu6RMiKDTkrNiBDw+nSskMFOzM0Tfnq53CnTyidvy7zrXWZ
tLbq7Imig+qsl+vROzmJgXh0n3UnVWhQtU4apZBJ5MpQcVGFRtNUpcPdumDOExNHxG3Nj9tq0teU
lxUd2peTVk2r30hmL6okJi0jOeiuvQiJXGKnPnTr4FuNZjxfhNRGBLG/80S9JD43ra8rgTsXtQUD
pUvxs8mUY6PsBBZzAZInZKbF3S2shCScdHbcipDgFvaNSU1bryCFdx0kWManOBbhKK7CXZsN32gM
2uJ3s481kxKRtqjgUGJYisJ+4Bgx9EVBD6vRTp38sHfFCLDPET34njGZqHF7fYwL4zLiJl6wZr3y
SE5Rvnr5nSAAFqrmdINUOd/2UuPBshDiqKb4om5FX9daqympokQRCwLv2lgcvCQxUHq9pPQQ9nAj
xZ3Li3VwabIMaU7sqK3RGxIDxYhxYKP8skJKL45R4R6iOCI6HJUc2t+kJcJSIoa9i/Fw9Yo1MuJK
aXlZFe4PyiPjlb6a+gZCvkbpoP+WunKiqilRZu06YQ9lNSWLirHN/iQkGDtA2H97GxrKceeCDutr
khVR8kNHik43rez3JfXvFaiMn0/k110XP5eouNd4S2lE3BJZyekac8j6RbYaNJLThDl55mk0MZbX
+CJx7ioQBMkIxcDfIzWa6XpJbu5R7FPLzwwqTt+mzt6jyOtz8GPDDVeOHtQWQmmAlKS1WtxXkrD1
prRVjXp6jE5+uLtiBMiIRRFEWU1Vg0FpHeGl9RfO1dBo7Dx94874xCUJgxPTt5Sm5uzf+otaPFq/
PAj7oTUnysrLz2nlz6nzOSRJGBK7ce2RjP35WREIv66RrmLvzjJ6QbIqHj+N+hPZOwp0ofHx0YzL
XFuxt6iOkMfhd5up5nBmdhmhjItXBuDhtpqignK9ZLnCmjOOkDLupMJare9Kq01EhsWEoFJNM7Eg
aQGHItHaotztRbRiZVwM7hIamksLSrTk/I1YR4TEStWm4tS8rRvrEhPjYhQBJN1cXlxSK16XlWnP
vU2V5+ftROuwO1l3+mDuMUqZlmR7L+LepVJ6+ERBydrwBBl1pXhnjvqCecAkEi9IUsVXZOa9nEWr
EuUEpa3DI27E2vSMFZKIRNX64m17VT+7sBZ3LUMlhLG2HL9ag7ZkP6d01gMiXaRKjT2duWNj/anE
xKVKuYjWVp44Vo0S0zITg0fYV0jK5BK6uKTwWMAK7E6WhClCSN2J7I0ZZRGZf81LDERjiDDQmatA
SCMCyL3VRUWnSGz94RE3ReBwjUY0FOXtLEWPZKYn4DFZWeZzF1LfzcqPUrMl43rJiMPlRSUnUJAY
V3lBmEyKfXxkRkG+Wp6WrEA1xXvy9tchFDQmJz/8XTFCI8liUxIPpOXnZJPpW1bgEbd92bnHJ1a4
13hFbwtDErJ3++7fWVBYlJdxiF2EfUBrt2enMOEVXO9eyZKtb+TLd+buzdmab41LSlf3xSWRMkWQ
sLByf+4Rrd5IyiKV8en5KXHMKjpALqXLS/dk7W2mCF+5IjY1Nymx3y5jM+sW1lNhS6yWuTXNt6Ya
9yulHK90gpSHyVBJ+d68Q9pWGp9AzIasjDXWICDGzaT2VecXFh3aWbQX3x8BC2LiEhPn2zNRCFls
6nqyOPulvRRT8eVpb2Qmc4XzSx9KzdyCdu5TxefRSCBbvgkPReeq+28hYWB8+lukPC8n/5VjuONH
BsnlkWut/lHx/C1574Tk5xec2Jd1yIiQSKaMXZkYKx+NR5aQxWfsJefnqg8X5R/fTzOv9OUrEtYu
YMO+RtiXXKJKTzOo9+e+tJ/qi0tC44ZTV0G6/LnM1HfzC3O26o39cUn2Go2uKczLKycSs59LZC+3
OGJNemqlKicvWxmWlRgoDIlLz2jIU+/L3NpMs3FJWxSSFanb00z5BZk/3UsjiXLdlrRHdubVjc3J
D39XjACpTH0jm8jLy//l2hx8KaPWp6qE+XsmUHZ6SC055lgjFcfmQy0AmNBAakkAACY2IEkAAPCI
8ZycZIpCKjP+XooAGY8oZAAAEABJREFUABgNYCUBAMAjQJIAAOARIEkAAPAIkCQAAHgESBIAADwC
JAkAAB4BkgQAAI8ASQIAgEfcZ0miqor2FRRfGfQRIF2182fLH8860T/HlOn6qdz0X6xd/lhMzOpn
C66YTE0ndmY9u5adXm/9u1X8+nxw6Mnzg/t1VoYrxYX7iqr0gxZRmuyfLF+be3osDq3THC4oPHXd
gTllR8R0/WxhweHT2kGzh+hK0leu3ohvMOYPfl7HKcr9jd7mSvtFhoQqFMH90xbqy9X5+zWBa1Nf
XR4hkcqD6Qvv5u2tIBM3Za0MlUrZSd0BnkA1Fqn3GFKiVyok4zBX0jgnYiN85cpFYtkkyO452fjO
PyghQhIz8hP7/zJRWi1FKhJS1i61TiemLW82kGHr16+Jv+eJRwHgDuJFW3IWIYB/jJMkcaVdU1Jq
jrRfsdqdv0gtCsramxmj26dKUbPZaHLWrsgZXFxeyg/yEApP/cvO5XXb7KUVs2LSn96/M7+wolbP
TLqkTFRlpi7tnyzRbjK4YdK3DcFQcyQve0/xBT0Z/lB88rqYIRMJ2s2thnTFWRuzGlekJhiKD5Rf
aKaIgAXxmwYlqnNg34w1qAifZCOzb+JzmalxIWLHzmpoHRqK8vPUxeyBJJHLU1RbkxdZp1EZLmvb
3ZiuH96aksdk087/+Yp8vECgTP9r7rq+iVn5n4hti6xsuLTUw91FwPgyLpLEnXbNTtovbf9eQnlC
Zq5kf15uMbGmPy8zrS0uyC6i4zNUiTKSlAULTXV204oxE47pi7N+lXlMH75yQ/qKQFRVsnf/K6nU
q9a5Ae0lg0P207cNAT+xmWk55cLY9WlxCqLpRGFOZj1Wt/65BEfMrUbXHco7vDwtfW9OsKnqQFZW
TpqB2J3FTgXtwL5FO0sSt6TtzQo2aPZlZWVnkgH5W5jJTEc4q6F1aDiY+ascDRmzdkuqgtCeOFyQ
ty1N95a1KPZI9pt3EEJZbFpmQ1bWQSo+PT0xQMhMgIfFnU1jMCESsQ0zIdqwdxEw3oyHJFH20q6J
OdJ+DXqhCyURyshwkhi8gVZ7kCimwxcsUoZYk68yC+2lFTNc2Kc+1hS+sf8Bi49VRuxQZRcWrX8o
JYK2d1Y6e+nbbOp14dABDR2bmb/dOvdg/IrQLNVLRX3+V0dyqyHZ2rTMZDZFwopNmbpGVd6+wtro
rQrCgX0F8uTUtMQwptLxm1LLKzJKS2pT5uMHe9izGopOc2CvBi3PfMOa4g03kUL6q9RDBaWJr1l3
H6Z57yqIyaY9X0ocJuShSmWY8K6rOQESsQ0jScPeReA9GHfGY8TNftq1scFeWrH+xGeJg5NYxSqI
hhOaJpP9s7Kbvm0IpqYqJgFc9IKBXow0bPmCgIG1I+dWQ77WFLv95xYdgRo0+Nwc2leiCB9I6EbI
wiVI16yjRjqroVD15ZVaYnCOOTJ8RaSMunKiVj9S8zrMxE7ENvxdBIw749Jxs5t2bUywn1aMSXxG
1+UlM46nwciZZ9fuWdlL3zbUdUDT+MEkZIPzZ5HSgTNxJE0YcVeiOqGYye6m09GYkfOyESQptsnT
M+JZDYU2MNmb7s4xRwSSBE3p+hNw3HPWtgmeiI0e/i4Cxptxcm/bSbs2vmYvm/iMkKzPVA3Jc03K
rD0Lu8nguNO3Dbmn8aNKsg/XnQRB7BPet3bkNGF458GJ6vAjymZ3ww8tMfK+dis97FnZbM3kl6Ra
mdPo1x3K0IBFTSYmHJj8/57gVyI2+4cZ6S4CxpdxDgIYknZNMq5pv0j5imj5oSP1BsmC+GCh42c1
8HwMSd82JNebMFChCEbFZ6v0CTKro8vQUF6jH1jrQG611gvlVwwrHrIm2NJqKmpQMGOOCYnR52Ub
/qyGQsoUoeT+ilKNPjHEagbqq45V6lGwItwRVbgbQoAtINrx4FU+JWKzj8N3ETA+jIck2U27xpX2
aywNJ7EyKS2xYmvOz1JK16yNj8LvXr2moljTGpOxPTmCsnNW9tO3DYVcsDYppjgne3sgkZmkEDYU
5+btrzWjvmeZcCS3mq44P0tGr8VPlLZMnV9GxGxPZt/w95CXbfizGoosJilFWZGfn5MvTMaXQFd1
OL9IL1+bNppuDhGokKLy8sPHlNhsYVJORQwvNLxKxGb/NIe9i/CdcyR1fc715a/u3QEDcOPCeEiS
/bRrHGm/YtFYIlmS8ZY6/N3cvSX5WQdp5pUXvSLxCSXjT7V3VoTBfvq2IQhDEjLzUF72nszkQhqJ
5Cs3pSceyTvdv3qk3GoEERqfmmDYzyaqY+KS0vMG+iD3kJdthLMagnh+SvY70vw8de7L+61xSWlv
DMQlOYc4bG3mVm3evtytH1N3xSXZP1X+JGIbLv3rMHcRMO5AHrf7hDXcMTH/nS0KuLOBqQLkcQMA
YGIDkgQAAI+APG73CWl85ifxCACA4QErCQAAHgGSBAAAjwBJAgCAR4AkAQDAI0CSAADgESBJAADw
CJAkAAB4BEgSAAA8AiQJAAAeAZIEAACPAEkCAIBHgCQBAMAjQJIAAOARIEkAAPAIkCQAAHgESBIA
ADwCJAkAAB4BkgQAAI8ASQIAgEeAJAEAwCPGPh1AeXkFAgBgajDmWR3HXpIg8SQAAKMGOm4AAPAI
kCQAAHgESBIAADwCJAkAAB4BkgQAAI8ASQIAgEeAJAEAwCNAkgAA4BEgSQAA8AiQJAAAeARIEgAA
PAIkCQAAHgGSBAAAjwBJAgCAR4AkAQDAI0CSAADgEWM/hRuD7mzWxpeK9P1/kgHhitjk1E2JEeTw
+5munz1U2iyPT1giI/oWGa4UF1XQioREhQRNcAync1MyKmPy3slQkujeMTWdPrRvf1GFplZPyhcp
lyekpMRFiAfW6k/v35lfUFaPwparVFvXLpIKEQDwn3G0kogFyVm5b+bnvpqeGKwrP5iVlluspYff
haovKVAfKB+8GdVYpN5zUKM3IeAOJu2prJSfbM37uLy2mUZmfX3Fsb07Uta/XFhDsetp7bG8zPxK
Iv45VTxRnrcj+1gTNCAwIRhPSZKGKZYsUi5Zum7ra/np0YS+rLC4AR6MsUBfvjO/qN6Mf5Mlbi8o
+kfuxijGqtSX5eeVXGeamL5e1YCUmzLTklLS0lRKVKtpoBEATADGp+M2FEKmiJYTFdp6PaU7V1Rw
pFRTqcGvd8JXrohen/rcOrZTpivOWp95HL/l96c+tZ/ZK/SZrB9cynpHgx+m/J+vyMdLBMr0v+au
CxbiR+7Enrz8Ek09W0hMUkZGklLKPJWm60e2qnaaEres0B0uLK/W01Fp6uforK0F0ue2hl8sLKqo
1dOk/KGUjLQUJXdP0FBTUrC/pFxzrlZrJMig8JgE1Zakvo6k6UqB6hfDFkVfL343J/+IRkvIlbHr
N8bR6pfVwi17cxNktv0ma9+qEJdjRGSQMlGVmbpU5kj3Snel9EIz265RGzfGRuCKJyfHF1XinjJd
VabRJoSEELLwQFR85FB5ZCIqKaqhZSsDCQQAE4D7I0mIppooGolJEhmaL2hpWfyGjBTSVHPu2LEj
OWmtSP3auhBCGrMpK9WYmd+gTEtNZrxOpCxMYsj8JivrIBWfnp4YIEQEKQ9k9OjgDlVOGbHgCVXm
IqnhYlGBOjVVn5+/RSm1Hsx44dC7dPxzOXtfk5ooQkIX4f5f+b4CIik1b4tC3FCUnZO/fadsd2a8
jONUKe2VeoNvzPotKVKk1ZQVFasztEidt2HATTNMUboTuVszj5qUT6SpFomx+ObsqNEaaSVXi5j0
xVm/yjymD1+5IX1FIKoq2bv/lVTqVXXmUrYS+uLtP8ssDcvc/0aizUmadHU1WvY3aWgIK8SIDF4Q
IijSmxF9RVNPrQuRhMSnqEp35GX8HIu7JCY1Iz4YXEnAhOA+SBJ1/fSR/JyDWhSQGBMoDZmfmRPX
tyY+bl1y9PaNOUXlTYkhwUJxcITclyCaZBGLlP0OYJlivpQ4TMhDlcqwvodKd0qtLqOVaercNSHM
oriVysBU1R71iTXYgOorWZ6UkZagYEREgk0bhMxIEqXaumEF83hL1qdtOKHaU6Rpik8MtD1d2Yrn
clb0/xGfsDZ+Z0p6SVH9mgiF9ZTsF2VqKC4o0y1QqXM3RLAntpw5MXU9V6MYLuxTH2sK3/hW/pb5
zGnGxyojdqiyC4vWP5QSMYJBQ1N6q8cIkZK+ZhIiIUEw54ZXUmwXTTw/Oe+9RCyvJkl4iAT0CJgo
jKMkUaU71sbs6PuDCE3MTE9bgjs4VFXRvoKDZZraRqrfvSGpbaKRo69xHe6b6H1jtkaH9O8glEev
CN9TUF6nXxds7UHJlVFy8eCdBETIovD+3pVQHBAipqquY5d5IMdBDVhZ9hWWVtbiXmHfIpFWS6E+
SbJbFNJXl9fTsrXR8v5CxfIopVzAJUlU/YnKemJ+WmJY/2kSMmWsgth5QtO0PgI3hSR+xwfx6F4R
y8IUCAAmEuMoSXjELVMVLRUSElmwTEayzynuc+Wk5VyUJyakJAbLpAEkqjuU/W6ViXbc+UpTRhq1
lmb+OCZzyOEok9V5TohIGTnE0iBIUigcUg5zUBtJ0hdnb8ssl6xMXBOfEiiT+BLakry8ksHnZ68o
wkAZaEIqJQZvKiMRl81D6ygK0XV5yT/Iu3uFXEehkSDIQCyJTNdtwFwyof4mJKWSsYgwAIDviPGU
JHbE7S5PiKlJc+wcvWBTZnpSn42jo4qY7oYzxUpEBPKNSU1bryAHKwNBBsvuvX+iqywu18sTt2ds
nW+1XwyaMkf1UkyKCVqrG7Q1TWHriuY4K0KK3WqEZH2maoX0rhXYfzZiJYTYhSRDF7Am6equ62il
mEBUg+Y624xE8AIZOLKBCcx9cm/3wzwthPCOlGg1JRr9oNViZhU9OFKAEGAnCW24s0AaEbdEVnK6
xhyyfpGtBt1zkAE+HEFIif7HmqoqrsDPvtyBPYWSyBg5ka+pqDeEWX3hhvpKDR6ql9puS8pXRMsP
Hak3SBaMwvEsDUtcHlq0vw7RlXv3lilSI3WFhaVsM5IxCUtCQJKACcz9lSShRLE8jM4/UKiJTlUS
9eX7srOP6xkXdB+EJExGHC4vKjmBgsRCUrYA/xmokKLy8sPHlHEyIR5xC4uQLlKlxp7O3LGx/lRi
4lKlXERrK08cq0aJaZmJwegeIcOWRBClhw6ULt+6XKrXHMrPOtSIfUkO7SsMjk+J3Z+xJyuPVK0M
IujGY+oDjCOJSyLEyqS0xIqtOT9LKV2zNj5KLkF6TUWxpjUmY3sy494ebsQNn6UyOWVl6SvHtEhb
tCOlqH8xEaVSxcoQAExg7reVFLE2LVOrVmc+vR97QcjItanpEftzT/SvFobEpWc05Kn3ZW7FruXQ
jep3tijC1mZu1ebty936MdUflySLz9hLzs9VHy7KP74f95MkkctXJKxdwPiq79VKEgauzEjX5Rbk
pvwgk0Zk+CpVZnJx9hEH94raJx4AABAASURBVJau2JqbRebkv5tRZEQoKGbjhnj63dOkiOAwhCRL
Mt5Sh7+bu7ckP+sgzRhO0SsSn1A62O2SLc3MfVWaoz6kabR2FCX4VDO2rIsAEwmY2Ljc+vozp3ao
utYcExONAAcwXT+8VfWuSfVOfjKEBQFTkfLyCsXsAKd2uc9W0mRHd+5gUaM4PEgqRCZDY2nBuxoi
OmtFIOgRADgISNIYo9Xsy8lnv/ZAAsmCuLQdz8XDEBgAOAxI0pgiXbQl770tCACAUQJTuAEAwCNA
kgAA4BEgSQAA8AiQJAAAeARIEgAAPAIkCQAAHgGSBAAAjwBJAgCAR4AkAQDAI+5T9LbJ2NFSf/1W
QyP+3S84yF8eIhR5IQAAgLsZd0nqsVhO/Pc/viwqGrI8es2a5c9scHWHL1oAALjD+CqC7saNj99+
u+XaddtVFYcPN1y48OTWNJ/AQAQAAMAyjr6kbrP5cO6fOPXISvPVqx/+8a3enh4EAADAMo5W0plD
h75tqB9+m2/rr//3O+qAxcsQAAATB5GX53SpZNZ0sZfABY0p4yVJ2PY5e/hjR7Zs//rLpF9tc3GF
sT8AmDB0dHR8++23Z87XLf5emNeYqsh4CcG39fXmri5Htuxsb2u92YgAAJg4eHl5yeVymUx2o+U2
GlPGS5K+qb3i+MbNNdUIAICJxvTp01tu6dGYwosxeIsTyW4BAJjMjJck+Yc4ko2xj+mzQxEAABMN
7E7y95OgMWW8Om7Tg+XIQU+8i4sfSBIATCiwe7u+vl6r1c7yn4bGlPGykgQewu//4Af/+uR/R9zS
74GHTp+tQAAATBysQQCLF4Z6jbWEjKMvacW//Vv9+apbjcONpkmDZqX8+nk3gQABAACMa/Q2Fpo1
L7wgENrNq+guFD6ZthX0CACAAcY3QNFPHvz83/8WvWaN7aoHExNf+Pvf/IKDEAAAQD/jHgTg6u7+
SMrGJUlJMDkJAAAjcp/ikrAABc2fj38QAACAfeDLMgAAeARIEgAAPAIkCQAAHgGSBAAAjwBJAgCA
R4AkAQDAI0CSAADgESBJAADwCJAkAAB4BEgSAAA8AiQJAAAeAZIEAACPAEkCAIBHgCQBAMAjQJIA
AOARIEkAAPAIkCQAAHgESBIwBmg0lSYTpCwGxgBeJOAGJjptrW09Pd0IAO4ZsJIAAOARIEkAAPAI
6LgBY0DI7BB3d7iXgDEAbiNgDJgzR44AYCyAjhsAADwCJAkAAB4BkgQAAI8ASQIAgEeAJAFjQGtr
GwKAsQAkCRgDvtJUdnZ2IgC4Z0CSAADgESBJAADwCJAkAAB4BERvA2PAo4+tQAAwFoCVBAAAjwBJ
AgCAR4AkAQDAI0CSAADgESBJAADwCJAkYAyAdADAWAFBAMAYAOkAgLECrCQAAHgESBIAADwCOm7A
GADpAICxAm4jYAyAdADAWAEdNwAAeARIEgAAPAIkCQAAHgGSBAAAjwBJAsYASAcAjBUgScAYAOkA
gLECJAkAAB4BkgQAAI+AUElgDPDx9XF1dUMAcM+AJAFjgFIZhQBgLICOGwAAPAKsJB5x+XLtX/76
98pzXxuNHQgYfxYtWvjTn/7b4sUPIoA3gJXEI9LTM78oKwc9um+cO3f+N7/J/PbbWwjgDWAl8YW6
K9eam78lCGLfvt0zZ85AwDjT3n77Zz97ob6+QaOpTEh4DAH8AKwkvtDWxgRAy2SBoEf3B2/vaeHh
c/Aven0rAngDSBIwBkA6AGCsgI4bMAZAOgBgrAArCQAAHgGSBAAAj4COGzAGPKCM8vT0RABwz4Ak
AWOAr68PAoCxADpuAADwCJAkAAB4BEgSAAA8AiQJmHhQlBEBkxSQJGAMuHq13mw2o/vFq6++8dOf
pt68+Q0CJh0gScAYcP3adYvFgu4L2m+0Z89+WV19+Zlnnj148DACJhcgScAEQzZD9t57uxcunG8y
0Tk5eWlp29rb2xEwWQBJAiYeM2fO+Mtf/rR5s8pd4F5eXpGc/H9Pnz6LgEkBSBIwBtz/dACurq6b
Nm34+992hYQEt7a2bd36EraYYDaCSQBIEjAGKJVRQiGB7jthYXP2FvzlmWeexr9jv9KPf6y6fLkW
ARMZkCRgYiMgiOef//ddu3IDA/1v3Lj5f//vlr/97b+7u2GmlInKxP7GjTJQTc0t1t8JQhAcHDRk
g/r6xoHBaXzLkiQ5eG17++2BeZeFQmFQ0Mwhu1+7Vj9wc8+YEejl5TV4bVtb+61bOuvvnp6eM2fK
huxeV3ett7fX+jt2f3h6egxeq9e3DsxnKBJ5IRuuXLk68HtQ0KzBZsgf/vj2gQ/+iQAb8PX6y1/+
9vnnpampz06fPt3NzW32bPmQbRobb5pMJvyLwUDZlkBRVFNT300lEAjk8qE3VUNDI03331QB/qT4
rpvq9u3bLS0DNxWBL9yQ3a9fr7dY+m4qmSxwyKUffFN5eHjMmjV0itGrV6/39PRYf8e33OT72hms
JGASUltb99JLr5WWliFgojGxrST8ggq7+x01BNtX3GC8vafhn2E2sH3BDsbHxxv/DLNBaOjsYdZK
JL74Z+DPb25qh2yAHSX29v3Nr5/HPwjoBzuS/vSnfOzexpZsZmZ6XNyyYTYeMIfFXDcPNqXDwoa7
qWyN8cFMYxlmg5CQe7qp5swJQZMamJwEmNjgzldm5o7y8gr8+8KF819//RV/fz8ETFig4waMAZ9/
dqKzsxPdd7766uv163+C9Qj7jJ772U/+8pc/gR5NdMBKAiYkFrN513/9v3/8438QO3Dxu9+9Mn/+
PARMfECSgIlHY+ONbdv+Ew9o4t9/8IP43/zm+SGDocDEBSQJmGBov9E+/fQm/IuXl+dLL70YHx+H
gEkESBIwBtzPdACyGbJlyx6+dUuXnf0aeI4mHyBJwBhwn9MBvPLKNpIUIWAyApIETDxAjyYxEAQA
AACPAEkCAIBHgCQBAMAjQJKAMeA+pwMAJjEgScAYcD/TAQCTG5AkAAB4BEgSAAA8AuKSgDHg/qcD
ACYrIEl8wcWVsVgHJsadWCiVUWgCYm1tVxfoK/AIkCS+IJEw32Q0NDQWffypTBaIgHGm/fZtjeYc
/sVvuhQBvAEkiS+EhMjnzAm5evV61o4/IOB+IRaLoxYpEMAbwGTlETvfefPRR5dzZisBxhzczri/
qVa/7ScFK4lHgJXEI3wlPr/73SsIAKYwYCUBAMAjQJKAMeC7SgcATD5AkgAA4BEgSQAA8AiQJAAA
eASMuAFjwP1MBwBMbkCSgDHgPqcDACYx0HEDAIBHgCQBAMAjQJIAAOARIEkAAPAIkCRgDIB0AMBY
AZIEjAGQDgAYK0CSAADgESBJAADwCAiVBMYASAcAjBUgScAYMEHTAQA8BDpuAADwCJAkAAB4BEgS
AAA8AiQJAAAeAZIEAACPAEkCxgBIBwCMFSBJAADwCJAkAAB4BEgSAAA8AqK3gTEA0gEAYwVIEjAG
QDoAYKyAjhsAADwCJAkAAB4BkgQAAI8ASQIAgEeAJAFjAKQDAMYKkCRgDIB0AMBYAZIEAACPAEkC
AIBHQKgkMAZAOgBgrABJAsYASAcAjBXQcQMAgEeAJAEAwCNAkgAA4BEgSQAA8AiQJAAAeARIEgAA
PAIkCQAAHgGSBAAAjwBJAgCAR4AkAQDAI0CSAADgESBJAADwCJAkAAB4BEgSAAA8AiQJAAAeAZIE
AACPAEkCAIBHgCQBAMAjQJIAAOARIEkAAPAIkCQAAHgESBIAADxi/CRJX1W0b3vqz1Yuf/LxjS9n
F569brqzzqQ9uzPtJ8uXP7k27d0TWtpuGYYrRdnbNj6+OibmseVpR7QIsIXWao7kbv/V2pWrV679
1fbcI5pB7WmoOZKd+pPlMatXbswqOK2/cwVMTUXpP1mffVaHRg1VVZiduv5H+NLEPJ59Qmeztmhf
QfEVw6AlmuyfLF+be/oeDnl/MJzOfXz5T7I11Mib6krSV67eWHClr2F1p9JXPrYSbtR7Y5wkib5+
MCctS32BjN6auTVFQRXnvZSR1/8AmBqKsvPLpZvyC95QSSvzc0u0Ju5StKUFuYcapPFbs3PfzE+L
liBgKIaqA+lpOYdqA9Zuzdi6NqD+UE5a+oEqqxIYrhzKfrecTMov/Gumsrkg593yfjnQle5R14aq
Uh6SolFiqjmSm1+ilSdlZr+Zn7NBOaQgk77q4J6CojoHHuvJg8lgxPUVywJIBIye8UktqTu3d28F
Fa7Ky9ygECO0PFKq+0VmUWHx2kXJEQSimi7oAtemxSpCiPCNCcWZ52qoBJnQthRad72JlkSuTUlY
MepHZ5KjLy04UEtEp2dvXRdCIBS7gGxNydmnLo3LSww0UXXlWsnyLXGKENK0dk1E8b7yemqFlES6
s2p1tXzja8tlaNTQugYtClyRvCZRCQ9gH1T92etEtGr9fDECRs+4SJJBW1mlFSxIjQ63XhxhoDIx
WlJaVl6rT44IRGTgAmnTof1livVBtXuP1EsT5LZ3teFcdsqLhxgLuC4j8ThCvsuz/pqBdm7MalyR
toYuOnDiQiMlT1arn1OghqL8PHXxRS1lJiSRy1NUW5MXWRVMV5yFt4/PTo0oP1hYfLYehS1PTtmy
fhG6cEStPnyiqgHJHkrJSEtRcphfBs3OlLQKZfY7mUvwydE1hdtS8irl6/+s3srccIaqfamph+WZ
7+yIlxhqSgr2l5RrztVqjQQZFB6ToNqStERGMKWYrhSoflEgfW5reGVB0bl6PbE8652s8Mqtqp2m
xOeU2iNF5dV6WiRTJqSmPxcfQiBn0V3RVLWSiri+wyFCtiROSVbUnG7QJQbakQpKU1BwQromLzFY
OFLxJu2p/OyCYk2dnhZI5A8lpqaqVgQKkb54+88yj7XiDQ6lPnUIIdnaNwsyFt15Dg1Xdqb+fG8t
/i1nbUwO/g+5fPv+nGh2HU1pTxXkHjxUelFHhi1XpWWsC7uzo+7iwVz13nL2UsqiElVpqYnBnI+3
81eWqjq4M3dv2QWtEZFBC1ZsyEhLiBDfOW5hdp66vI4mI2MSk5IjhngS6Osn9uTll2jqm2nCVx6T
lJGRpJTaXizaoCOVKUkD19GkPXdIXXjoxLl6CpHy+cqYhJSUBAW8XEdiXCSJqm/UIUl4eODATY8v
iYw4Wl/VZEgMFAuDEzNU9dlqVYpeqlyTlpEQYvtwiMNSsn4fXpCXowncmJGyREpIwiWoHNF0XVH+
gRhV2t6cYJMByYiGgxm/ytGQMWu3pCoI7YnDBXnb0nRv5W/pe1Mx22flVCnXJG+J1Z0+rM5/ub4m
lqhtlSUmZSTqTxTuy9++U747c4WNvSCWRy0gD1dpGgxLcFH62vIreKG2qlprmi8W0rqqCi0RvDac
eeop7ZV6g2/M+i0pUqTVlBUVqzO0SJ23YeCOp8r37DQkbM37u1JMGUgJwr0n2nhh/04qcWvO/jdk
hor8zOzMrTSh3uqsMWjSNV6nkFSrk4CqAAAQAElEQVQeRPY3oBBrohSV19fpTA9JydAYmb6o+KJu
wSJd6ZEaYeR6OYE7ejtLicSshIgRBUl7Kiv1lWOm6LWpSfjMyw/u25uxjcp+K2OFJEb1WnZEQVZ+
gzItNTmCJGRhdwmHOHhdRro+M6eYXJeRGovtX0IShmtWz/i9yrLT65Txa1QZcVVFew7l7BDL3spY
wgqH7lxu6rb92sDla7eoFMT14gP7s36lRW9l25FOZ64sXVXwcmr+FdnyNempYajm1P79OalaOj93
DdMIhisF6dvyawOXr0+Lj0BVxfu2H2rQ04EDx7l+cIcqp4xY8IQqc5HUcLGoQJ2aqs/P3zK0r4qI
kHVbdwz8ZbioTt+2l3povSojVe4rRtT12lYDjcXO+RfPFGM8JIk2GSgaEdJB96lQSIoJpGWWs3/K
lm7NW7p1uEJImWJRhIwkiACFcpH18ls9IdL41Mxk9p0sRbrTe/Zq0PLMN3Li2XsoPlYh/VXqoYLS
xNcS+19W4hVpeRkPMduvDEX1v8g/1rxR/cYWBaMmy8NRvepAUZV+hczGUCLDlkSQpZpqHdYgquF0
PREeE6arqajVr4mQUbWaBlqWpGBtE9mK53JW9O8Vn7A2fmdKeklR/ZoIhdVMMSNikSrTagRJpIyO
sIvDN2WmJTC9Wllcepb+umpPQfGamOQwm8eP0uT+IvUQmap+KyVi6N1M03qKFpC4lQYWEaSUFCBK
z9z84rC1Gc9p8/LXrmgiwmNT0p+LIZuK1Ifp5ekpihF7W3TVwcJSQ1Sa+rVktiXjl0fJ036lLjiy
NmZDRMh8pdaXIJpkEYuUHB03QhYeGS4RnBCHKZcs6ld7q1uJXJHxRuYKprUTYwJo1csnii6qliyV
Yju0SH2oPnBtbr9CxUcrtv8iU334wvItSjsdIUevrLasoPCiNPG1/EzWdxYft0JBbMzYV1Aeu2OF
RKc5UFhLrsx6Ywd7VvHLoxWZv8gs7T8G08kto5Vp6tw17IszbqUyMFW1R31iTe66Yc1MqvGCllCm
qlL7N1MuQYAj3L8ggDF6OwQolw/01an68kotEbZCMfBOI8NXRMqoKydq9RzbCyUyGYlkkUv6O4pC
caCMoLRaPYd7XSgJVwai+soLetpQX1FrCo5fmxCBGk7XUCbdlfJaSqaM7PN/GRqKd2Y/u/6Z5Xjs
Keax+NSDWqpJqx1w7AqI8GilbGjt5cooeX81hLIopZyuL6/T23HzjxpxREJG/t9Lyz89tjczZQmp
P7ZnrzZKlTIfXS/JTf3JSjwSt/7lnSeaOA5ratJoriBZbMzAmYuDY5SBdG2FZpgR0hHBPSNFv/qT
wUo5SWlbDSb2cCeu0PLYxIG1SKKIjyJ1lafr7bnIHb2yupqzVXpywfKwAbNGqohVkM0XSvGAIFWv
qdbjWyii/7jCQMWK+QMqq6sq0+h9Y9ZGDxjyQnn0inBUgy8WGr6mQQtktEadl1NQotFOKS//vTIe
VhIhFOP3dhM1aATYZKKwgcQuv7eiCVJy551Js9aY7+BCCSKQJGhKR5vubH/XarzgzmudEGClpA3c
h5IpomR0yekavby+WieNUioiiRD6UHmDXlxZpcOCZXVz6Iuzt2WWS1YmrolPCZRJfAltSV5eCT3o
sSWkEuGQ9ykhIKXEINOGkBEErgyXIpHKrX8v32qvNSQkYaYG3/E0rWM6BxLCtqHxC7+gLlz1BraV
DmXuLCY25BRGm4ryMrPzQyK2Jw4RTdyEFG4CcvCZEzIJgfS6e3i+CDF5p/GFBHOSNGs4YxcTZUb1
har4wrv3CNAb7BTl8JWlKSONSOldG+M/BRpmgIy9hcR330KkaKD12H1bSzN/HJN599EXUKbh3x/i
+aq8t2T5anX+jqJ8gWxB3Mp1a5JXzpeO2F+e8oyLL4mUB0nR2eu1TaYlfT0Rqv7idVoUoQgci8GI
gduHYCSOatUZaNTvbqQMDfiZlIkJYX9XYdRgd1I4eaC2vFJT3ySOSJFLA9GCQHV5mYasxqZZSgR7
/+sqi8v18sTtGVv73tgGTRk9ohlBm7Fo4q367k+a1tI0ISWdvV2F0qAQEp2ob9Sb5ltNNjzKVqs1
S2JCbW596rS6QCNLyl0eKNSXaK6TSzLjlCEStG6NsmiP5jo9VJKYDiCidHpswgwMhlL1eubZHo8R
NgL3PgVInpCZFnf32Cv2Id7r8RiJwVUxDLoqVKvWYCbEeDl7C5mowVeMZhg4PN7GNyY1bb3irqtD
kMGyke4woXT+usy31mXS2qqzJ4oOqrNerkfv5CQGImBYxqXjJpbHxshRbXFFbd8rTq8prtSTi+KV
YxtahP1NoSR9sVQz0OPRVx2r1KNgRfhYHEgajN1J9ScOHKphHEliRMiXRIqxY+LYFYTVSmJ9hgX4
9UzcMXmoquIKRyLl6jWV9f3vf5O2QlNPyGMiJc5qkjRsuTKAqio53deZorWnSzRUgDI+bIjvFQ8R
qsvJ9amDRxKGNVhxvzUE91vLyuv7n07DleLyOiQNjZA6YukShJBgnmwHu6J4TDZ+PqGtu47dT9h1
eOdnfsg9v8Tw0EoI0arBbv7+JVpNSRUlClmAByVJuTJSQtWV1wyoix53ygb+kEbg0UyqpsYcsmDw
WS1SRDh+rbC5vTRZtU4poWpr7Nl8wB3GJy4JO1bXP1SUo87MolTxYQbNYfWxZvna9OWyMR5ukMUk
pSgr8vNz8oXJK2SErupwfpFevjYtMWJMDiRZEBNMMO6q6I3su5oZhiMOHtMi+fJ+RxLjBSdKDx0o
Xb51uVSvOZSfdagRIdHIZdcfyM4jVSuDCLrxWP6eC9KE7Phg5416iTJ5zYJSdV5GLpXykFR3tlBd
gRaokodIv+nKofwStHJ7X7NIQpUh1P6iCq0y1nT6SBUK3sIRf0AqN25YfjpHnbVTqoqTEfT1Y9j9
HLAyc80CRzRCSMrkErq4pPBYAL4ueMRNETL8DkREomp98ba9qp9dWLsmURkqIYy15SUn6oO2ZD+n
vDdVEobEblx7JGN/flYEwsYO0lXs3VlGL0hWsQ0uVCalKH6Vl5Ujy0xNjKBrCvOzi/AVDOrbWbpI
lRp7OnPHxvpTiYlLlXIRra08cawaJaZlDhtFYao5nJldRijj4pUBeLitpqigXC9ZPja9hEnO+EgS
HhBNTMvSopy9hVnM4IUoPDE9M3XR2F8P8fyU7Hek+Xnq3Jf3W+OS0t4YiEu6ZwipIlKGKuvlUdbB
NSxAygjRsXJSEdN/bwkDV2ak63ILclN+kIl7NeGrVJnJxdlHRipYtCBxk1J7IGMro18y5Zqs9OdG
Fw4qViRlZumzsg/mZx1FjIiuy8xMUtzV0PT1ooJDhtj05AFncHBi+hZtzp6NK7KR/KG1GakruV4V
wpCErN2i/OyCnZkfW+OS1mdb45IcgVyiSk8zqPfnvrSfGhyXNExN5m/JeyckP7/gxL6sQ0a2WWJX
JsbKx+CmkSzZ+ka+fGfu3pyt+da4pHT1QFySOCw56w2Unafe+uN8fN54sD/tkYL8uv59CVl8xl5y
fq76cFH+8f3YZMT32IqEtQtGaAehNEAupctL92TtbaYIX7kiNjU3KXEJfIAwMi63vv7MqR2qrjXH
xIx0ewH2MV0/woRKqt7JTw4GXycwuSkvr1DMDnBqF5gJAAAAHgGSBAAAjxgnXxJgF+yjyT+WgAAA
4AKsJAAAeARIEgAAPAIkCQAAHgGSBAAAjwBJAgCAR4AkAQDAI0CSAADgESBJAADwiIktSU6k3OIH
putHUlc++Wxhw1jPHwlwoyvOWsnO9sn583jWWd3wV8TU8P/ZO2OYRLIwjk/jo7ihEAqdYsEEoVAS
zSRuMBo5E4l3mXAJa+Gai1DcXDNYDFs4e4ns5RyTOyiUwp1muUIogAIsPAoPE1ayRhISsiawm+ia
iFugxWAxswWzzTGAAuaAgVuLPf0XhABv3vvmm3nz3jzm/wv+9MMMsZvvKGG3+G4P6kRf+b+3lSq9
ntfCX9jz5EH/GykNNg9jrng+ccc7Ls9rGba8jPVVHngGyCBcPGhVXgYjuiE96AUdPSENetXoqBx5
wEl1o6+7S5Lr5tzMHPSgBzWTXKVHVZW3HEjJoR5YrUHRGnaheNa6vMJI/WGEOq101O4ehR7Ule6k
S6r6b1hX7fCBLxRPs7DeaMYJ8zD3NuQNbiffsZBqiiCpJ9fmsM1RaFwmQBJbPLbKUBU0K5/eeEZu
QxbPugOFSxO3eerI6NmkULgKTUMcbgsf9e/sZ3glOm3FbTPqi4QvENxLZVl4GPvZSUyXjQqFs8gL
nIEI7+qTqoGZkNlYImIa2k8ZlR2HcHsPtGZ4CYVsZEcMOScgBjNJ2Yw3jkXFwmHoJRNMnRREZx8U
w53EZNUurnhxuB2OJo7SmdOC8I1CPWS04gRWBRZV0Ga3IXcNjePTriUyqSEWFYlQPJO7UmK/+5yP
oeM449mKZT7yQo9CO4FTjifX/JJmUVTrIma5WDiZveRB37DJ1kBG49rA9YyUGYqGY+mPYtlaUsRG
HscCXl88eXIpwH1a/ZjJsjBfNWmSyFPrSs0yUpq4EUtemd2/IdJPpaLZShO3eVfeuum1in2f1FIt
83t/dGejJOFT1rdG6ybmrfapszehELOc/4By73m9GXdMn+3vhNxuObJJjbdBocn1cxRxRHg8jGHd
aexnD1/RoXP14jreBLLKJ1+t5IZMFptj6l0sFKGXL9O6iww0YsEdpuNdX8jlRB5VDpQvG0KDWjO8
KptVj1msdtPZG18o6KT7fRUmT7EQo5859wramYVlYz+UiftDvxL8b17npHgAC3wucwlpZ3FLn4x9
f5iIb9MvOCDiLavtvQW5+7djWcgfeP2jFnKd1gNOgKFMmCSYrHLMQiyUYW1bbuIF710VncVbRlGq
a9uzM0Uui3VlwjTtJjnwJ112zi6eR5zt4Hov45id9NMqLh2gaZcT7qt8m49tEM6UGlsgrRpECYT8
aU7kSECyDnhqnatFRqSntZmkl2qX33uiu5y4IXO0qwzghsYG+FNi+4AnNzcqvmVTj3jr8+TeO25c
5HC1RKEBnYV0pJ/RrlcomDx0/8UO4y5rM8bxZwgaxF0r5YHPtAHhF6m/D8FK9VTBRpTsEh2Ln1gG
9RIvPZJDaFA7hhdQL7g8c+UxxcSw8srK7CZyswM6wGUD3r0L7eL12WuaQHVruCsYnX8sQtzkg0/X
Vq+3MYlZzKhjiYmm8qbZGzJmPeSuiWCUIO1G0ZReWbyIuLay8Lc0Q5mQCqxNA+PPg7632Nqksl0U
iIWs1mW0OdmPuCcQPBlz6GE2HW4H1+tRPyVITLwwICYbkUxRifiJdajUJ+YzpwIybScXrs1tr6c/
XfPUpKlZRhp+1B2aTXopCfm9D7q7FbcetWGkCuCGgEKtAEAEgcnqPuDYqyonqDUKTdaPOYgZ2Wva
sbbHjRDUnK5ph9IDtBM30DSgVMnBNwM1BUR17gAAAXZJREFUm31YpH2xF6xUEFknIdSrDcOrpw7i
BpQ6DQIVcmKb+Nz+UQ4MYbWxOkDQCT04309XUGtCPr3jIpcsM9+JC0bGH93pKz5/ztYs5ushd00E
D9Wwd4WjROYTMj5bB2sbNBr6+WzqmG0bRe+wQVXXzjEddJ4W2ykFrqfQ10jIANEqIPayzGIq3UvW
wPldl/NlZP8DW7dju+epSVKzjDSqOzRbB6Xa5vde6M5GSQA04HVEjgdUT2UtLWEIXIW21h6FBiFD
puG+vfwlYrK2tvoX0UM3BzsoDY4BLK+tlpSnHJ+l9kgdhNCo1gyvMtGkfrOll2I5WpbnIeHU8/R7
T+P21OXzlcuEV8itAjo7g88OIH0KIKT9Hj9b20+NkLsmMcl7FTe3rTieE6B89BdTtPFHsEqcLClb
R9FARpPJ4dKeYcXGSILrwfJbSaxGgWAUA4cZJuCmIm5YYzCZ5+enxwfgNjy1/zhMap6RBnWHZpNc
qm1+74n+AQAA//+uhm5gAAAABklEQVQDAHZ1g5BKrWZZAAAAAElFTkSuQmCC
```

## File: `reference/README.md`
SHA-256: `ed5c1d59ab07e0727fdbca65010076ced652b7b3822a89aa15fb2a13695481c5`

```markdown
# Cut on the Bias — screenshot references

Headless Chromium 159.0.8154.6 on Linux; device scale 1, en-US, light color scheme.

- `1440x900-hero.png`: desktop opening.
- `1440x900-scene.png`: desktop plate 03 at 62% progress.
- `390x844-demo.png`: mobile activity with its second comparison selected.
```
