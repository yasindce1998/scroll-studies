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
SHA-256: `1961f940a626b2ccb2de3fe79b84c415be866feafa148871026db449e02eb7a9`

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
SHA-256: `e2616ee15eac29f720559c10bbbc43c0578b1d011a7ff4ecac01e1e469476e45`

```json
{
  "name": "scroll-studies-cut-on-the-bias",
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
SHA-256: `6062e6568d60116fff380b42fef8ce7a8445726732bbc014f5f8598bb5de7ceb`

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
SHA-256: `e3c81f8afaf10a8776505444d9c944e56eb62f5ba70afa2c321da62db22eb844`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdB0DU5f8H8Id1wA3G
IVsFVFBGiijuWaHlyJGmDc3Kllpp/Zxly5Y2tH9qpZZmWZq5Mk0lza05cAEqOEBkb27v/3OcwKFy
A++LfO/er9/96Lx7vnfcl+/BPe/v83weV3lhJgEAAAAAAAAAYDNnAgAAAAAAAADAcgg4AAAAAAAA
AID1EHAAAAAAAAAAAOsh4AAAAAAAAAAA1kPAAQAAAAAAAACsh4ADAAAAAAAAAFgPAQcAAAAAAAAA
sB4CDgAAAAAAAABgPQQcAAAAAAAAAMB6CDgAAAAAAAAAgPUQcAAAAAAAAAAA6yHgAAAAAAAAAADW
Q8ABAAAAAAAAAKyHgAMAAAAAAAAAWA8BBwAAAAAAAACwHgIOAAAAAAAAAGA9BBwAAAAAAAAAwHoI
OAAAAAAAAACA9RBwAAAAAAAAAADrIeAAAAAAAAAAANZDwAEAAAAAAAAArIeAAwAAAAAAAABYDwEH
AAAAAAAAALAeAg4AAAAAAAAAYD0EHAAAAAAAAADAegg4AAAAAAAAAID1EHAAAAAAAAAAmFaW/M5T
Q6b/m0+g+XIlLCNO3fHTqrX/pmSXE2F0Qv/BEycOTgjm1N2vKDi2avnyHWczy5T8sG5DJ06cPLSd
gN4uOrtw4ltbbh2MvsGxnR4e/+zEpNaC2g1FVzYvXLLq4MUyJS84Yfj0+c/2r31YxY31U15akhY0
avnS2Qn8278j0/daTJG/e/YLy0rHf7VqYjt3i9qf2LBs7ZaDF/OVvmEJif1GPT4xqfqV0jferJfm
Hyyv35zXY/6KJUODiOLK2skvL89sO2HV0qlxHFL676xxHx0kAxZsmJ/kp9/2wIJps3cU6rfgB4ZF
JY6b8uLouNoXVXbgnWmz/yk0eljffgtWLEoS6q/W28O37n144YqP+lffS5SlKbuXr9p0ICVHzG8V
m9B79MTHh8YJCQAAAAAAsJMi68SGnzfvOHY2u0zFD46Oi43uMfTxUT2D3PVdkmmLyYs/LBoYTO6T
Wx2fu97Xdtyqr2bEWdt34/hFRceJfKt7icqs9XMmb2i1YNWMnn6kcRree9B47Ao4lPk7Fk1fcERM
Dy5hIF988fiWAk5C74Tg2n5y2YFFc2bvyCHVDUj2kR3JA8cbAo4a/OC2AtGN/LT9P8/PUfp9NeNW
JFGQvPDdRfquO4/PkeSnrJ89i79q+ZNxAtJUlJnJ21NI/Oyk1hYd0KL05dPnbsgm+rBGqMxO2fOz
qHVSj3YC/TfM4YfFxEaWKcUFmfk05uAFh7Xm84WRQg6xHD9QqCzMTvlr0ZSr+cs/m3rrza9/S8dm
8/Ozr5Yp6R5uGxYcFOd3+8MKw9r6capv5Aijau5VZGyfNX15mrL6kUlB2sH1ZX6J/eKETbeDAQAA
AADAhvIPL5jx0UF+73ETZ8SFBQroGc3scxliJWkm3Fsnzf8mrvr7UeQfWb5wuzJpxvShgdW9LX5w
WCPOTPMTJs5PIDbSzPcea7Es4MhKuSImvB6zli4cTYMAZWlGer6g7tBUZPy7KjlHP6xg/lcLhrZ2
VxSkpinrHbmcTpMXfjY+Slw9EuHq8WMFigT9cAlF1sn1BwsJJ3HWqg9H+51dOHnulsztW1IGx/Vv
qiEGpWe3bLni1/+zfsEWxRCK0oup+YQEj16+dmoCDQlEBamZ4uBbaQG/59QPe04litTfJk9elRk2
fMGqF61MangJU75aPJQc16dFF7esOjJ64eBg/W8CftzE+T9MNIwQUfaY8eGipKDbN+V0mkj3cPjt
r6Is81y2kggf/uDnj/r46X/FXEkTWZW4AAAAAABAM1KadSSlNGjorBlTe9Z0uXp2S9L/Rz/uez7t
XpGPRvX4qHYsuYJ2eRav3XD8XL6YJ4xMHD/lxXHVoxVEqSsnTz8ZN3mgaMf245llYeNe63T8+5M9
Pls1I+ZWJ6b0xILJH2U8/NnyqTHWdGs4wVExt8aP5Bf+zOEoIqMTElq76x9tTla/J+Oyd+9IuaqM
e/FNnz+XFj6+fPnjUbdONRckz3pzofjJVYuHh9c7+VyW/M60xeIXf1gykOx4d+KSc0pybsbQv+gd
td0cW+y9aoqCYxtWLl9/MrNMwg/u1H/C5CmjY/SPr589MG1D1IdrZ8dX7wrjgSSG674TR3EObDmS
li8ctXjp7LiC5FVrVyWfzdbPb4jvP2r8lFHxfvqdfmXHqlVr9bfTsCc+acqUKYbJDYoy+rw/7ziX
ml1IsxZO5LD5i6YmBbOp38ayGhzu+qEBkozj5zJLldUDCuLj6na3siz1JO1Fk8jHJ/erHgfhHhSX
0NrEe6B2S3H2WbohJzIxIYxD/GL6JQQSUpiRWqYgTUOZdWDzAVHMqFEWv2Pd+foXWHouOeWGiF4R
0FfazsajIdyDeowbHEl3TsaJDDG5Rxy+G/1alnbkePVjuQe3S4gSYvAVAAAAAABLcQSt/UhBasqV
0tvvEfb/aOmCfoHCfu9sOb73+PE/9TPlRWeXT5mzPDNw8pJ1O7Z8NSOucO3sOYsOlN3aQnx1x9pz
YZM/3HLgz1VTkh4b2rr04O7UmsfNT9l9TNRu6FDb9XcU5Wkbtuf3mLxqx9/JC0c/NKa3X/bu5Mxb
fR568ntLCkkYmhjecHcleOiHa6d34gcPW7yDvsC9O61MN4ipvUeq6wa8OWNtYcKMr7bsWLdoQmDq
kjenLz4rsuBhlfn71x7gj1+w5sCBFdMjbyyb/ub8g2To7K+2JP/x8/xhsUSsfxBR+rLpc5Zltpo4
f8WOHWuWTGmbv3zO/M03aOe3NOWnRWtzIqd8uCF524713ywYH9PY+Tf3DbsCDn7sqMd7CEnZwSWT
hz46ZMLC9ccKjDMIkVg/pkc/RaKhY195btX8aRPGvaQvJBE8YPxQw3wQpbJUos9LBEJ3/b85Ar4+
RROLm2qEEM3PtqRzEoYnRVmajbkHJ04YFc1RXt0y+7mkfpOmL96dYcnxbiV3QZAf3RNiSanI4j2h
PLdk/KM9ejykv4xafKzmu/JLeHxigi/J37Ng4oh+o95csDm9tKnSIwAAAAAAsDlB3OAp4+JLf35r
aL8x4ya8OX3Bb8kNnyEuTdmdnB80dPrUoXFBfsHtkqZMHxVWcGDHuZoKfryEiVMm92/n585xd+eE
9RscJaIpQ3X8oSg4tuMciRvc36bjCPj9np0xqlu4gOMu4AgiB/cLLji440p130WZfXB3hqDT0B5B
hEkm9p4i/+SW42WRo6ZPSWoX7BeUMHrq9KFB2UaJjymctqNmPJsURzu2HHHm7h2Z/KHTp0/s3y5Y
wA+O6zN6fB+a2pSmbv8nu/XEWS8O7dnazy8oLunZKaOEqVuOZCuIsqxcIWiVEKdv7xce039o/XqX
bMC2ERxRw5dsWbdq/uShPdoqM/csmWEU+1lGnH01M7uccDpNWDBjaHgDP62m/SGWpmzfkR2UND7R
mgI8wp4zlu5Y++n0cQNi+QXHNyyaPHsTExlHI9CAKTIyml5iY9vVBX6CmInL16xfPGvCw538Ss/t
WPTm9OVnm8f3CwAAAAAAjSDsOfWznQc2rl8+a2JSK5Kxaf7kpyYuPHy3E5lKUX6hmNM6IbxmOoZA
GBclVGZfKTV0CfhBkUbju93DE0clkJQdJ7MURJF9ZEcqJ2FUYrANh3+788LiWtU9n6D10KHtSo9v
TymtPve844Zfv8EJjA9daHDvKUtv5CuFUQm11Ub54XGtOaLCbAvOOnP82sYFG3ayUpSdI+boB87X
b0JvL8wXG52W7vHoxOUXxeKCUjERJgyMU+yZPW7ShCkLFq8/nJrPvpogLFwm1j0obuiT85es+Hnh
ICHJSV77b1bNW0jA59Nooiz7amlDXWdOp+mrVi8e15Yoz21Ze7ImL+Rw/Hgc/Y+6TKF/KPpf/fAk
fvWjMU5x48CGI8q4waNira5zI4jqNn7G/B82LJ0S66ZM2bQh1ZKsh0M4+tkiSlJ9sBr+w+Hc9ZUq
RPqjnPB5fgKL94S+BsfSn3/WX374aHhUvaE0/PCeg6d+9NX6tbN68FWZOzYfxApLAAAAAACs5i4M
j+s2dOKMJT+vWT6udfaOzQca0yvm1O+RBCUMTRSk7j6eXZa5Y3e2X+/RCbatjchxr9fV4wT3H56g
OLfl+I38lN0HS1sPTYqx8fT/htzz3ru9df0d2VAvjsPvPX+LfnJN3WWLfjkY9+CBC37+fuGUwQnB
JHXDR5PHTVto5XiC+45dAYc448C/x7JuTY4y/LSU4oKamSQcYVxiGL01c9OStSfyFfrhTKmGEhXG
OEE9J04eGkzEB3/bnHrrofhh8XRDZebJlGwlKU0/mFJISGBUXFMUiRCl7d6Qyu8xamC4NU+mKD2b
nFwzy4Nj2BXi0jIL3gzu/GD9tJMb1XtGmZ9xIlusD1D97jz2FQXHN+zOpA8fHh/W+NVvbylNPZyc
UnDrZ2F4pcoykYh9iSAAAAAAANwNRxhGYwNxfnUfq/4ZVI4gOJCvvJGSX1PbT1SWmiHmhLVrqLaA
X8Lgfn5XtqzdtPZgQXC/gZEM5w3uwZ2G9uSnbt6+fssRUdTgfpEWnN/VJwk27M7U7T2BX7tgjjgj
s7Yagzgr9YZS0CqMnnV25wgEHEVpec0Ti/NTCxqol8jxC2slUF5JySi7/faotn7K9AOpBXfdzN2v
Xf/RT86YP/+HtUsnhBUcP3iFXePu2bZMbPLK2f98pF+g1E+Zn5lDf5bCyE41q4cQ96iBk5O2z96R
k/Lz3FFb9AudKhPe+fnOOqN+8ePGdUpeoh/EMXrBwGB3fUmL8T0C5x88uWjimOUciT4xiRw+6vaY
MCd5wZuphqiPw0+YOGtGvTVWTN/bkLLjm//NDxs4v4eVkWTp1bXzl88nvsFhQRzljex8FSHtEiIt
eRBhXFIn4cH9actfS1rLI2IJIW6R/XqH1dtHkpTlb45aUlgdmLQdOqF3TfgiTl27eHFyTn52Of3H
8cXvTlgflDR11sQEo/xDeW7t7Gk7apaJTZoxa2L1ErPK7L8WLDip5LcKC+Yo86/qf7OFRUexbUIX
AAAAAAAYiFJ+W7iD9OwXbeiOibJOblh1Tuk3rLpqA98vWKg8mJ5fOjC4eq6HX8Lj4yPfXLV4Zdzs
J3v4iVPWLtmSHTR0hn6S/t37z4J2Q4e23rJ8fTan0/SkdsyPpxAmDE30m7J5g35FzkQLzj1z/IID
3UU5mfninn6NORtsau/5JU4cGjR97fLlwVNoVyv/wE9LdpTFTRlePWtGGJnQWrx2d3JG4vgofmnK
7rXHC0kDe0eQ8PiEhCNLliwJIxOTEoJI9tljqSRhVJ/w2Mcn9/h3wcJFi5WTx/eLCSYFKQePHCPR
E4e2Ex/Yvrm0VVL/+Cg/jij7XFo+ESaxbO1LdgUc/Ljxz45Tbk8+eDGT5lD86H6jxk+ZaFyxVth/
1meLhcsXbTiSLy4sI74JCYF3O9w4UUmj+60998/B39an2Ajt+AAAEABJREFUJc6g/XP3oKT5H4oW
fLTkYA5NN/ixo+d/9PidS6uK869m3rrqJigVK0i9IR6m770rRca/64+L46YMtjaSpInM5CmDNmw5
kpJ9kT5dcMKwCZOfHWpZjdLgpKkf5ZNlW06m5UtoVBTX/8lZE+8YgkX3Hj8wLC5x3JQXR8fV7kJl
acbFtMzCW/8ou5pZVhZcentsWZZ9tSYk9A2ruVeYMH7KKM6W5CPZ+n0UGDv08cmThyc00cAvAAAA
AACwMUFYYv+w7TvW7k7NzKle6yG6X9Ks5eMHVvfDOZFDH+/xz0dThm6uWSa23bhFH3IWr1o15ekF
Sv0ysRMXvjguwUQ0wAnrNzxu7cWMuMH9w5qiiy2IHDw0cvvy0kQLy4sK4oaPi3t3yeQRyxu1TKzJ
vcdPmPLhQr+Vyxe/ucGwTOz0z6aMblfdu+REjZoyO3/VqskjlihJcI/xE4Z2yj7YwHO4tx694DPB
qrWrFk5bXkbPiPMih87oqb89aOj8r/hrf1q1as6GBRIOv1VwcFDcqE7Vg1LK0n5e+fMiVfX2+vYL
xrVj19qXTvLCTAL3hzhl4bTpx6MXrJrdn3XL7wAAAAAAADBGkbFpxpRNwtlLP0qybQGOBojSF0+Z
czzuw1Wz43Eelr1YWGTUbijEisjBU6Y/2wPpBgAAAAAAQC1FwcG1m1L9eo/u0STpBlFmJa9Pzm83
alQM0g1WwwgOAAAAAAAAaC7yd7w7YcEJTuzgyTOM58szRZGxacrk5Zl+iaOmTJmc1BoBB6sh4AAA
AAAAAAAA1sMUFQAAAAAAAABgPQQcAAAAAAAAAMB6CDgAAAAAAAAAgPUQcAAAAAAAAAAA6yHgAAAA
AAAAAADWQ8ABAAAAAAAAAKyHgAMAAAAAAAAAWA8BBwAAAAAAAACwHgIOAAAAAAAAAGA9BBwAAAAA
AAAAwHoIOAAAAAAAAACA9RBwAAAAAAAAAADrIeAAAAAAAAAAANZDwAEAAAAAAAAArIeAAwAAAAAA
AABYDwEHAAAAAAAAALAeAg4AAAAAAAAAYD0EHAAAAAAAAADAegg4AAAAAAAAAID1EHAAAAAAAAAA
AOsh4AAAAAAAAAAA1kPAAQAAAAAAAACsh4ADAAAAAAAAAFgPAQcAAAAAAAAAsJ4rYZXjx08SAAAA
AAAAAGBejx6JhD2c5IWZBAAAAAAAAACAzTBFBQAAAAAAAABYDwEHAAAAAAAAALAeAg4AAAAAAAAA
YD0EHAAAAAAAAADAegg4AAAAAAAAAID1EHAAAAAAAAAAAOsh4AAAAAAAAAAA1kPAAQAAAAAAAACs
h4ADAAAAAAAAAFgPAQcAAAAAAAAAsB4CDgAAAAAAAABgPQQcAAAAAAAAAMB6CDgAAAAAAAAAgPUQ
cAAAAAAAAAAA6yHgAAAAAAAAAADWQ8ABAABAAAAAAIDtEHAAAAAAAAAAAOsh4AAAAAAAAAAA1kPA
AQAAAAAAAACsh4ADAAAAAAAAAFgPAQcAAAAAAAAAsB4CDgAAAAAAAABgPQQcAAAAAAAAAMB6CDgA
AAAAAAAAgPUQcAAAAAAAAAAA6yHgAAAAAAAAAADWQ8ABAAAAAAAAAKyHgAMAAAAAAAAAWA8BBwAA
AAAAAACwHgIOAAAAAAAAAGA9BBwAAAAAAAAAwHoIOAAAAAAAAACA9RBwAAAAAAAAAADrIeAAAAAA
AAAAANZDwAEAAAAAAAAArIeAAwAAAAAAAABYDwEHAAAAAAAAALAeAg4AAAAAAAAAYD0EHAAAAAAA
AADAegg4AAAAAAAAAID1EHAAAAAAAAAAAOsh4AAAAAAAAAAA1kPAAQAAAAAAAACsh4ADAAAAAAAA
AFgPAQcAAAAAAAAAsB4CDgAAAAAAAABgPQQcAAAAAAAAAMB6CDgAAAAAAAAAgPUQcAAAAAAAAAAA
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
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
AM5DwAEAAAAAAAAAnIeAAwAAAAAAAAA4DwEHAAAAAAAAAHAeAg4AAAAAAAAA4DwEHAAAAAAAAADA
eQg4AAAAAAAAAIDzEHAAAAAAAAAAAOch4AAAAAAAAAAAzkPAAQAAAAAAAACch4ADAAAAAAAAADgP
AQcAAAAAAAAAcB4CDgAAAAAAAADgPAQcAAAAAAAAAMB5CDgAAAAAAAAAgPMQcAAAAAAAAAAA5yHg
AAAAAAAAAADOQ8ABAAAAAAAAAJyHgAMAAAAAAAAAOA8BBwAAAAAAAABwHgIOAAAAAAAAAOA8BBwA
AAAAAAAAwHkIOAAAAAAAAACA8xBwAAAAAAAAAADnIeAAAAAAAAAAAM5DwAEAAAAAAAAAnIeAAwAA
AAAAAAA4DwEHAAAAAAAAAHAeAg4AAAAAAAAA4DwEHAAAAAAAAADAeQg4AAAAAAAAAIDzEHAAAAAA
AAAAAOch4AAAAAAAAAAAzkPAAQAAAAAAAACch4ADAAAAAAAAADgPAQcAAAAAAAAAcB4CDgAAAAAA
AADgPAQcAAAAAAAAAMB5CDgAAAAAAAAAgPMQcAAAAAAAAAAA5yHgAAAAAAAAAADOQ8ABAAAAAAAA
AJyHgAMAAAAAAAAAOA8BBwAAAAAAAABwHgIOAAAAAAAAAOA8BBwAAAAAAAAAwHkIOAAAAAAAAACA
8xBwAAAAAAAAAADnIeAAAAAAAAAAAM5DwAEAAAAAAAAAnIeAAwAAAAAAAAA4DwEHAAAAAAAAAHAe
Ag4AAAAAAAAA4DwEHAAAAAAAAADAeQg4AAAAAAAAAIDzEHAAAAAAAAAAAOch4AAAAAAAAAAAzkPA
AQAAAAAAAACch4ADAAAAAAAAADgPAQcAAAAAAAAAcB4CDgAAAAAAAADgPAQcAAAAAAAAAMB5CDgA
AAAAAAAAgPMQcAAAAAAAAAAA5yHgAAAAAAAAAADOQ8ABAAAAAAAAAJyHgAMAAAAAAAAAOA8BBwAA
AAAAAABwHgIOAAAAAAAAAOA8BBwAAAAAAAAAwHkIOAAAAAAAAACA8xBwAAAAAAAAAADnIeAAAAAA
AAAAAM5DwAEAAAAAAAAAnIeAAwAAAAAAAAA4DwEHAAAAAAAAAHAeAg4AAAAAAAAA4DwEHAAAAAAA
AADAeQg4AAAAAAAAAIDzEHAAAAAAAAAAAOch4AAAAAAAAAAAzkPAAQAAAAAAAACch4ADAAAAAAAA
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
```

## File: `reference/1440x900-scene.png`
SHA-256: `9cd95a4d68f144ce26e3171cabb3e96fc4848f3172ece824f59f77d040802c7c`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdB3zTdf7H8W+TNF3p
3i2jZW9QFEFRQAUXLsSB6/SvnntvvdM771zneXduPc+9F+JAERQB2bL33lDa0pm9/980UJK0lDZp
f+2vfT3Jg8cvvyb5Nb/ml+T7/n2/n69uSK/uAgAAAAAAQM00AgAAAAAAQOUIOAAAAAAAgOoRcAAA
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
AAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAACAAAACgdgQcAAAA
AABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAA
UD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSP
gAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AA
AAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAA
AACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAA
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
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
fpnz9D9e9D/9EBMuOOf2W64NTEPOHDcmJyvz9nseNZksQilDhvSvTTdWrlz77dTpc+YuPHCgvPYG
xx4z8JKJ550xdnTIHeUam832l789H7K+kX/lJvl55m+fff7NkmUr6/3psOOH3HrTtTJoqF2TnZ31
3LN//sP/3XXUfhzXXTMpJN14652PP/rk6yPd8awzT73mykt60csdUJXkpPh+vTuv3bB77i9zz504
PjaeGSXDQboRnl+n/bp4nu87Up+e+aeNGiiAFpBTU4PD2eiAQ7mgIaq1hopEtcp2Na20XSXZjAfb
Kb26ZK3avFcAagw4fvjxF3mpvSobhCEBx9ZtO//579eP+jgrVqyVl8A1BV07hzR9o6KiHnnwdv/y
vn37X3r17WnTfw15nKsun3jrzdfW9u+wWG2BWz919MgmBRwzfp4tL7VXr7jswjACju7dC/717OOB
nR3kqcIXXvrfex9+fqS7TJ4ydcnS5a+99GxeXk7tyiFDBjx03+1/+suzQhExev3f//Kgf/mf/37t
o08m173NsuWr5eXDj7967JG7e/bsFvgjmSVt3LT1k8+CRtY05q/cJHLTz/+noVfX4t9XLP79zpDa
H3KLf33s3jvu+XMDd+yUn3f9tZeHbOvl195p4C4/TpspLy/+628njxwuAKjHScP7yIDD4XDMmj7r
zAvOFGgi0o3wbFy78YsPfKF/akrCJRNOjAp7ilSgQUftwREyREWxIRt6fVDDx+FwCUWE1MLwuFun
qKqnfQ5ROXhiuDAvg4ADfh16mu6jOv+8M/v26SUXZs2ef84FV9VNN6QPPv7y3fc/FW3JM397JGQo
x/sfftFAuuG3a/e+P97ygMkUVF70nLNPr9tdooWMGzs6Py9XHDndqLVm7Yabbn9w1+7Qd7FbbrxG
xgSixcydt6jhdKPWZ19888uvvwWukRnECccf08BdLr/swti4wydyd+/Z28htPfr4s3V3BYC2rEun
jC41FdGmfzfDFtBrD41BuhGeAyWlrz//htfjiY+LGX/mcfpoBimjpWSl+qYQbnwPDsUa3vHB480t
DodQRLQuOFhxKRastP8hKh63x2HxTdZTSJ1RHELA0RB/74l58xffff/jDdzs9Tc/aFIVyRb12KP3
9OhRGLhm776iV994tzH3lbd894PQHOTuO25Q8iTP7DkLGk43/MrLK+9/+ImQlQZDwqMP3SFazNvv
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
ZDLf88Bffl+yQkRGpjATJ91w+y3/J1vUgS3h3r16yEvD9y0tPfDMcy83Y+mNRpWJrrnJi6+8ZbXZ
rrtmkv7QZFopKcnycqQ7mc3m1/77/kefTBYtY8bPs+9yOB598I7MzND3Svkb9uhR2KNOTVC73fHm
2x+99c7HR93PtVatWTd5yg9njB0VEt8kJydddskFjXkEp9Px3gdfvPL6uwJA+3LaqIGr1u00mWyf
vPNpvyH99Hq9aKs2rDlYgEOGF90OZfGkG81i0W+LZv00Wy706JYz4vjeAmhj8rIOjt51NKVwZkJc
zIFqc+1Vo8WhYMAR0plCiaxBp9UYYvWmQz1HbA6Xw+lSoJJOUnxHKcPhnyk2WqfLy0jed6BKoENS
fQ0Ov8+++Oavf39enuVu4DYOh0MGDRdecu2iOoUVFPDJZ1Me+fPT9XbKCDR9xqzrb7ov8nSj1kuv
vn3xpD/+PPM3S+NmwKqoqHz73U/GnTOpeQuLNqrDYc1NZBTy3/99eN2N9zZmnMWChUsuv/qWlks3
/GbPWXDx5Td+8PGXMns66o137Nh93Y33yHRDNEVRUcnfnvr36WdfJnOlWbPnl5aWNf6+1dXGqT/8
fOkVN5NuAO1STEz0OeOOlQvVldXffPqtaKssZvPObQeLW/Ub3Nf/th+SbhT0KCDdCMOWjVs/eOND
uZCRlnjphSdGaZg2BW1O7cSczqbMQhoywYfZqlwZjtTEoFNKik2kkhQ6Q60STzkxeKPG9juRit14
8O/IKJWOrP0U35bhxc8z50yccG6f3j2yMzMyMtPSUlI8Xu/WbTu2bN2xbfvOOb8t2rP38FAOeeb/
mGFNmKsictOm/yovY08fNWRQ/359eqZnpKampBgMCVu2bC/aX7x5y/bJU37cu68o8C4fffq1vIjI
yFTl/oeeEDWDPo4dMqB7YUFeXnZebnbgNLSbN2/bsXP3kuWrPv+iRb49yz3fpL29Zu2Gm297sFth
10smnjtkcP9Eg5SQlJQo/2pVVcbyikqZUn37/U9HqidSSyZf8iIiVlVV/a//vPHf/31w2piTB/Tv
06NbgXyBpSQny9+qorLSWG06UFaxes16GcosXLS09l4bN21p0rO2WW21v3CXznmDBvXvXti1S5f8
7KzMlBT57BPj4+OsFmuV0VhZWb1r996t23auXbdx0eJlysyjDqC1DOzXdeHvm3buPvDrtF+PP+m4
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
3B4BBwAAAAAAcHsEHAAAAAAAwO0RcAAAAAAAALdHwAEAAAAAANweAQcAAAAAAHB7BBwAAAAAAMDt
EXAAAAAAAAC3R8ABAAAAAADcHgEHAAAAAABwewQcAAAAAADA7RFwAAAAAAAAt0fAAQAAAAAA3B4B
BwAAAAAAcHsEHAAAAAAAwO0RcAAAAAAAALdHwAEAAAAAANweAQcAAAAAAHB7BBwAAAAAAMDtEXAA
AAAAAAC3R8ABAAAAAADcHgEHAAAAAABwewQcAAAAAADA7RFwAAAAAAAAt0fAAQAAAAAA3B4BBwAA
AAAAcHsEHAAAAAAAwO0RcAAAAAAAALdHwAEAAAAAANweAQcAAAAAAHB7BBwAAAAAAMDtEXAAAAAA
AAC3R8ABAAAAAADcHgEHAAAAAABwewQcAAAAAADA7RFwAAAAAAAAt0fAAQAAAAAA3B4BBwAAAAAA
cHsEHAAAAAAAwO0RcAAAAAAAALdHwAEAAAAAANweAQcAAAAAAHB7BBwAAAAAAMDtEXAAAAAAAAC3
R8ABAAAAAADcHgEHAAAAAABwewQcAAAAAADA7RFwAAAAAAAAt0fAAQAAAAAA3B4BBwAAAAAAcHsE
HAAAAAAAwO0RcAAAAAAAALdHwAEAAAAAANweAQcAAAAAAHB7BBwAAAAAAMDtEXAAAAAAAAC3R8AB
AAAAAADcHgEHAAAAAABwewQcAAAAAADA7RFwAAAAAAAAt0fAAQAAAAAA3B4BBwAAAAAAcHsEHAAA
AAAAwO0RcAAAAAAAALdHwAEAAAAAANweAQcAAAAAAHB7BBwAAAAAAMDtEXAAAAAAAAC3R8ABAAAA
AADcHgEHAAAAAABwewQcAAAAAADA7RFwAAAAAAAAt0fAAQAAAAAA3B4BBwAAAAAAcHsEHAAAAAAA
wO0RcAAAAAAAALdHwAEAAAAAANweAQcAAAAAAHB7BBwAAAAAAMDtEXAAAAAAAAC3R8ABAAAAAADc
HgEHAAAAAABwewQcAAAAAADA7RFwAAAAAAAAt0fAAQAAAAAA3B4BBwAAAAAAcHsEHAAAAAAAwO0R
cAAAAAAAALdHwAEAAAAAANweAQcAAAAAAHB7BBwAAAAAAMDtEXAAAAAAAAC3R8ABAAAAAADcHgEH
AAAAAABwewQcAAAAAADA7RFwAAAAAAAAt0fAAQAAAAAA3B4BBwAAAAAAcHsEHAAAAAAAwO0RcAAA
AAAAALdHwAEAAAAAANweAQcAAAAAAHB7BBwAAAAAAMDtEXAAAAAAAAC3R8ABAAAAAADcHgEHAAAA
AABwewQcAAAAAADA7RFwAAAAAAAAt0fAAQAAAAAA3B4BBwAAAAAAcHsEHAAAAAAAwO0RcAAAAAAA
ALdHwAEAAAAAANweAQcAAAAAAHB7BBwAAAAAAMDtEXAAAAAAAAC3R8ABAAAAAADcHgEHAAAAAABw
ewQcAAAAAADA7RFwAAAAAAAAt0fAAQAAAAAA3B4BBwAAAAAAcHsEHAAAAAAAwO0RcAAAAAAAALdH
wAEAAAAAANweAQcAAAAAAHB7BBwAAAAAAMDtEXAAAAAAAAC3R8ABAAAAAADcHgEHAAAAAABwewQc
AAAAAADA7RFwAAAAAAAAt0fAAQAAAAAA3B4BBwAAAAAAcHsEHAAAAAAAwO0RcAAAAAAAALdHwAEA
AAAAANweAQcAAAAAAHB7BBwAAAAAAMDtEXAAAAAAAAC3R8ABAAAAAADcHgEHAAAAAABwewQcAAAA
AADA7RFwAAAAAAAAt0fAAQAAAAAA3B4BBwAAAAAAcHsEHAAAAAAAwO0RcAAAAAAAALdHwAEAAAAA
ANweAQcAAAAAAHB7/z8AAAD//9CXaNsAAAAGSURBVAMAylTa6BEhpL8AAAAASUVORK5CYII=
```

## File: `reference/390x844-demo.png`
SHA-256: `48c6f6efe1229ff0b1dc74479dd43019fb5123382389c871279ac7c3aa2d0ed1`

```base64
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
TkSuQmCC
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
