# One Scene, Three Settings — Website rebuild prompt

**Scroll / Studies · Vol. 06.02 · Photography & Film**

Rebuild this finished editorial site in an empty directory. A fixed landscape makes three very different camera controls easier to compare.

## Scroll direction

Desktop: a pinned four-plate scene begins at the top of the scroll rail. Each quarter introduces a new plate; the final portion of each interval crossfades to its successor. Scrolling upward reverses the sequence. At widths below 960 px, heights below 680 px, or with reduced motion, the same illustrated steps open in normal document flow. The interactive activity works in both layouts.

1. **Set a baseline** — Start at f/8, 1/125 second, ISO 100, using one illustrative scene.
2. **Change the aperture** — A larger opening admits more light and can reduce depth of field, depending on focal length and subject distance.
3. **Change the shutter time** — Longer exposure admits more light but also records more motion during the interval.
4. **Change ISO** — An ISO setting affects image brightness and noise handling. It does not cause more photons to reach the sensor.

## Interactive activity: Try an exposure

Compare the illustrated tradeoffs or adjust the three controls to calculate relative brightness. The controls expose Wide aperture, Slow shutter, High ISO. Keep the accompanying text readout in sync with the illustration.

## Rebuild and verify

1. Use `python3 tools/rebuild.py stories/photography-film/one-scene-three-settings/website-prompt.md ./rebuilds/one-scene-three-settings` from the collection root, or create the files from the fenced blocks below. Copy the text exactly; decode `base64` blocks into raw bytes. Every block carries a SHA-256. No runtime asset download is required.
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
SHA-256: `f4fa28c0290467cb2bfdd8f761e2ae1a2e50ae5f199ba4d7aee1d7878d889f67`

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
  --paper: #e4edec;
  --ink: #21333d;
  --accent: #755028;
  --wash: #cbdeda;
  --mat: #21333d;
  --light: #fff0d7;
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
SHA-256: `7f647767135df3467a4f68b48ec8a43abc260b31ee2571d4bd6bccff50d60e8e`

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
  "title": "One Scene, Three Settings",
  "deck": "A fixed landscape makes three very different camera controls easier to compare.",
  "layout": "split",
  "visual": "Aperture, time, and gain",
  "cover": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#21333d\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"translate(125 56) scale(1)\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"470\" height=\"284\" rx=\"0\" fill=\"#a8b7a7\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"337\" cy=\"75\" r=\"39\" fill=\"#f1d197\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M0 212L114 112L205 195L295 127L470 201L470 284L0 284Z\" fill=\"#456659\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M0 227Q90 180 204 239Q330 260 470 205V284H0Z\" fill=\"#203c41\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M150 255Q265 218 360 257\" fill=\"none\" stroke=\"#f1d197\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><rect x=\"80\" y=\"361\" width=\"560\" height=\"46\" rx=\"4\" fill=\"#344e54\" stroke=\"none\" stroke-width=\"1\"/><text x=\"360\" y=\"390\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"middle\">F/8  ·  1/125 S  ·  ISO 100</text></g>",
  "frames": [
    {
      "title": "Set a baseline",
      "note": "Start at f/8, 1/125 second, ISO 100, using one illustrative scene.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#21333d\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"translate(125 56) scale(1)\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"470\" height=\"284\" rx=\"0\" fill=\"#a8b7a7\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"337\" cy=\"75\" r=\"39\" fill=\"#f1d197\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M0 212L114 112L205 195L295 127L470 201L470 284L0 284Z\" fill=\"#456659\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M0 227Q90 180 204 239Q330 260 470 205V284H0Z\" fill=\"#203c41\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M150 255Q265 218 360 257\" fill=\"none\" stroke=\"#f1d197\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><rect x=\"80\" y=\"361\" width=\"560\" height=\"46\" rx=\"4\" fill=\"#344e54\" stroke=\"none\" stroke-width=\"1\"/><text x=\"360\" y=\"390\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"middle\">F/8  ·  1/125 S  ·  ISO 100</text></g>"
    },
    {
      "title": "Change the aperture",
      "note": "A larger opening admits more light and can reduce depth of field, depending on focal length and subject distance.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#21333d\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"translate(125 56) scale(1)\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"470\" height=\"284\" rx=\"0\" fill=\"#d2cbb1\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"337\" cy=\"75\" r=\"39\" fill=\"#fff4ce\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M0 212L114 112L205 195L295 127L470 201L470 284L0 284Z\" fill=\"#849889\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M0 227Q90 180 204 239Q330 260 470 205V284H0Z\" fill=\"#244e4b\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M150 255Q265 218 360 257\" fill=\"none\" stroke=\"#fff4ce\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><ellipse cx=\"360\" cy=\"288\" rx=\"43\" ry=\"19\" fill=\"#1d3442\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"80\" y=\"361\" width=\"560\" height=\"46\" rx=\"4\" fill=\"#344e54\" stroke=\"none\" stroke-width=\"1\"/><text x=\"360\" y=\"390\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"middle\">WIDE APERTURE  /  SHALLOW FOCUS</text></g>"
    },
    {
      "title": "Change the shutter time",
      "note": "Longer exposure admits more light but also records more motion during the interval.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#21333d\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"translate(125 56) scale(1)\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"470\" height=\"284\" rx=\"0\" fill=\"#9fbdc2\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"337\" cy=\"75\" r=\"39\" fill=\"#f3daad\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M0 212L114 112L205 195L295 127L470 201L470 284L0 284Z\" fill=\"#4c7272\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M0 227Q90 180 204 239Q330 260 470 205V284H0Z\" fill=\"#214148\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M150 255Q265 218 360 257\" fill=\"none\" stroke=\"#f3daad\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"\" opacity=\"1\"><path d=\"M183 285L219 285\" fill=\"none\" stroke=\"#d9cdb2\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M217 285L253 285\" fill=\"none\" stroke=\"#d9cdb2\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M251 285L287 285\" fill=\"none\" stroke=\"#d9cdb2\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M285 285L321 285\" fill=\"none\" stroke=\"#d9cdb2\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M319 285L355 285\" fill=\"none\" stroke=\"#d9cdb2\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M353 285L389 285\" fill=\"none\" stroke=\"#d9cdb2\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M387 285L423 285\" fill=\"none\" stroke=\"#d9cdb2\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><rect x=\"80\" y=\"361\" width=\"560\" height=\"46\" rx=\"4\" fill=\"#344e54\" stroke=\"none\" stroke-width=\"1\"/><text x=\"360\" y=\"390\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"middle\">SLOW SHUTTER  /  MOTION TRAILS</text></g>"
    },
    {
      "title": "Change ISO",
      "note": "An ISO setting affects image brightness and noise handling. It does not cause more photons to reach the sensor.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#21333d\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"translate(125 56) scale(1)\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"470\" height=\"284\" rx=\"0\" fill=\"#afad9f\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"337\" cy=\"75\" r=\"39\" fill=\"#f6dfbc\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M0 212L114 112L205 195L295 127L470 201L470 284L0 284Z\" fill=\"#5f765d\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M0 227Q90 180 204 239Q330 260 470 205V284H0Z\" fill=\"#294c48\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M150 255Q265 218 360 257\" fill=\"none\" stroke=\"#f6dfbc\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"\" opacity=\"0.55\"><circle cx=\"135\" cy=\"62\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"272\" cy=\"133\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"409\" cy=\"204\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"546\" cy=\"275\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"238\" cy=\"82\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"375\" cy=\"153\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"512\" cy=\"224\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"204\" cy=\"295\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"341\" cy=\"102\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"478\" cy=\"173\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"170\" cy=\"244\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"307\" cy=\"315\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"444\" cy=\"122\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"136\" cy=\"193\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"273\" cy=\"264\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"410\" cy=\"71\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"547\" cy=\"142\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"239\" cy=\"213\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"376\" cy=\"284\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"513\" cy=\"91\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"205\" cy=\"162\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"342\" cy=\"233\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"479\" cy=\"304\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"171\" cy=\"111\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"308\" cy=\"182\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"445\" cy=\"253\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"137\" cy=\"324\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"274\" cy=\"131\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"411\" cy=\"202\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"548\" cy=\"273\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"240\" cy=\"80\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"377\" cy=\"151\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"514\" cy=\"222\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"206\" cy=\"293\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"343\" cy=\"100\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"480\" cy=\"171\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"172\" cy=\"242\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"309\" cy=\"313\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"446\" cy=\"120\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"138\" cy=\"191\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"275\" cy=\"262\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"412\" cy=\"69\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"549\" cy=\"140\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"241\" cy=\"211\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"378\" cy=\"282\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"515\" cy=\"89\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"207\" cy=\"160\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"344\" cy=\"231\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"481\" cy=\"302\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"173\" cy=\"109\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"310\" cy=\"180\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"447\" cy=\"251\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"139\" cy=\"322\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"276\" cy=\"129\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"413\" cy=\"200\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"550\" cy=\"271\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"242\" cy=\"78\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"379\" cy=\"149\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"516\" cy=\"220\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"208\" cy=\"291\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"345\" cy=\"98\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"482\" cy=\"169\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"174\" cy=\"240\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"311\" cy=\"311\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"448\" cy=\"118\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"140\" cy=\"189\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"277\" cy=\"260\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"414\" cy=\"67\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"551\" cy=\"138\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"243\" cy=\"209\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"380\" cy=\"280\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"517\" cy=\"87\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"209\" cy=\"158\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"346\" cy=\"229\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"483\" cy=\"300\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"175\" cy=\"107\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"312\" cy=\"178\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"449\" cy=\"249\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"141\" cy=\"320\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"278\" cy=\"127\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"415\" cy=\"198\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"552\" cy=\"269\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"244\" cy=\"76\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"381\" cy=\"147\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"518\" cy=\"218\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"210\" cy=\"289\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"347\" cy=\"96\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"484\" cy=\"167\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"176\" cy=\"238\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"313\" cy=\"309\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"450\" cy=\"116\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"142\" cy=\"187\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"279\" cy=\"258\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"416\" cy=\"65\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"553\" cy=\"136\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"245\" cy=\"207\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"382\" cy=\"278\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"519\" cy=\"85\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"211\" cy=\"156\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"348\" cy=\"227\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"485\" cy=\"298\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"177\" cy=\"105\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"314\" cy=\"176\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"451\" cy=\"247\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"143\" cy=\"318\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"280\" cy=\"125\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"417\" cy=\"196\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/></g><rect x=\"80\" y=\"361\" width=\"560\" height=\"46\" rx=\"4\" fill=\"#344e54\" stroke=\"none\" stroke-width=\"1\"/><text x=\"360\" y=\"390\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"middle\">HIGH GAIN  /  MORE VISIBLE NOISE</text></g>"
    }
  ],
  "demoTitle": "Try an exposure",
  "demoIntro": "Compare the illustrated tradeoffs or adjust the three controls to calculate relative brightness.",
  "control": "Visual comparison",
  "options": [
    {
      "title": "Wide aperture",
      "note": "The foreground is drawn with weaker separation.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#21333d\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"translate(125 56) scale(1)\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"470\" height=\"284\" rx=\"0\" fill=\"#d2cbb1\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"337\" cy=\"75\" r=\"39\" fill=\"#fff4ce\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M0 212L114 112L205 195L295 127L470 201L470 284L0 284Z\" fill=\"#849889\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M0 227Q90 180 204 239Q330 260 470 205V284H0Z\" fill=\"#244e4b\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M150 255Q265 218 360 257\" fill=\"none\" stroke=\"#fff4ce\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><ellipse cx=\"360\" cy=\"288\" rx=\"43\" ry=\"19\" fill=\"#1d3442\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"80\" y=\"361\" width=\"560\" height=\"46\" rx=\"4\" fill=\"#344e54\" stroke=\"none\" stroke-width=\"1\"/><text x=\"360\" y=\"390\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"middle\">WIDE APERTURE  /  SHALLOW FOCUS</text></g>"
    },
    {
      "title": "Slow shutter",
      "note": "A moving element leaves longer marks.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#21333d\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"translate(125 56) scale(1)\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"470\" height=\"284\" rx=\"0\" fill=\"#9fbdc2\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"337\" cy=\"75\" r=\"39\" fill=\"#f3daad\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M0 212L114 112L205 195L295 127L470 201L470 284L0 284Z\" fill=\"#4c7272\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M0 227Q90 180 204 239Q330 260 470 205V284H0Z\" fill=\"#214148\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M150 255Q265 218 360 257\" fill=\"none\" stroke=\"#f3daad\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"\" opacity=\"1\"><path d=\"M183 285L219 285\" fill=\"none\" stroke=\"#d9cdb2\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M217 285L253 285\" fill=\"none\" stroke=\"#d9cdb2\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M251 285L287 285\" fill=\"none\" stroke=\"#d9cdb2\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M285 285L321 285\" fill=\"none\" stroke=\"#d9cdb2\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M319 285L355 285\" fill=\"none\" stroke=\"#d9cdb2\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M353 285L389 285\" fill=\"none\" stroke=\"#d9cdb2\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M387 285L423 285\" fill=\"none\" stroke=\"#d9cdb2\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><rect x=\"80\" y=\"361\" width=\"560\" height=\"46\" rx=\"4\" fill=\"#344e54\" stroke=\"none\" stroke-width=\"1\"/><text x=\"360\" y=\"390\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"middle\">SLOW SHUTTER  /  MOTION TRAILS</text></g>"
    },
    {
      "title": "High ISO",
      "note": "The drawn texture emphasizes visible noise.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#21333d\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"translate(125 56) scale(1)\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"470\" height=\"284\" rx=\"0\" fill=\"#afad9f\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"337\" cy=\"75\" r=\"39\" fill=\"#f6dfbc\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M0 212L114 112L205 195L295 127L470 201L470 284L0 284Z\" fill=\"#5f765d\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M0 227Q90 180 204 239Q330 260 470 205V284H0Z\" fill=\"#294c48\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M150 255Q265 218 360 257\" fill=\"none\" stroke=\"#f6dfbc\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"\" opacity=\"0.55\"><circle cx=\"135\" cy=\"62\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"272\" cy=\"133\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"409\" cy=\"204\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"546\" cy=\"275\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"238\" cy=\"82\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"375\" cy=\"153\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"512\" cy=\"224\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"204\" cy=\"295\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"341\" cy=\"102\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"478\" cy=\"173\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"170\" cy=\"244\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"307\" cy=\"315\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"444\" cy=\"122\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"136\" cy=\"193\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"273\" cy=\"264\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"410\" cy=\"71\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"547\" cy=\"142\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"239\" cy=\"213\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"376\" cy=\"284\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"513\" cy=\"91\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"205\" cy=\"162\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"342\" cy=\"233\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"479\" cy=\"304\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"171\" cy=\"111\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"308\" cy=\"182\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"445\" cy=\"253\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"137\" cy=\"324\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"274\" cy=\"131\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"411\" cy=\"202\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"548\" cy=\"273\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"240\" cy=\"80\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"377\" cy=\"151\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"514\" cy=\"222\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"206\" cy=\"293\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"343\" cy=\"100\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"480\" cy=\"171\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"172\" cy=\"242\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"309\" cy=\"313\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"446\" cy=\"120\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"138\" cy=\"191\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"275\" cy=\"262\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"412\" cy=\"69\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"549\" cy=\"140\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"241\" cy=\"211\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"378\" cy=\"282\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"515\" cy=\"89\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"207\" cy=\"160\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"344\" cy=\"231\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"481\" cy=\"302\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"173\" cy=\"109\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"310\" cy=\"180\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"447\" cy=\"251\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"139\" cy=\"322\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"276\" cy=\"129\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"413\" cy=\"200\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"550\" cy=\"271\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"242\" cy=\"78\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"379\" cy=\"149\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"516\" cy=\"220\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"208\" cy=\"291\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"345\" cy=\"98\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"482\" cy=\"169\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"174\" cy=\"240\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"311\" cy=\"311\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"448\" cy=\"118\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"140\" cy=\"189\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"277\" cy=\"260\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"414\" cy=\"67\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"551\" cy=\"138\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"243\" cy=\"209\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"380\" cy=\"280\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"517\" cy=\"87\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"209\" cy=\"158\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"346\" cy=\"229\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"483\" cy=\"300\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"175\" cy=\"107\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"312\" cy=\"178\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"449\" cy=\"249\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"141\" cy=\"320\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"278\" cy=\"127\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"415\" cy=\"198\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"552\" cy=\"269\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"244\" cy=\"76\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"381\" cy=\"147\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"518\" cy=\"218\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"210\" cy=\"289\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"347\" cy=\"96\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"484\" cy=\"167\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"176\" cy=\"238\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"313\" cy=\"309\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"450\" cy=\"116\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"142\" cy=\"187\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"279\" cy=\"258\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"416\" cy=\"65\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"553\" cy=\"136\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"245\" cy=\"207\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"382\" cy=\"278\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"519\" cy=\"85\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"211\" cy=\"156\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"348\" cy=\"227\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"485\" cy=\"298\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"177\" cy=\"105\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"314\" cy=\"176\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"451\" cy=\"247\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"143\" cy=\"318\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"280\" cy=\"125\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"417\" cy=\"196\" r=\"1.6\" fill=\"#fce4b5\" stroke=\"none\" stroke-width=\"1\"/></g><rect x=\"80\" y=\"361\" width=\"560\" height=\"46\" rx=\"4\" fill=\"#344e54\" stroke=\"none\" stroke-width=\"1\"/><text x=\"360\" y=\"390\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"middle\">HIGH GAIN  /  MORE VISIBLE NOISE</text></g>"
    }
  ],
  "sources": [],
  "method": "Relative exposure is idealized; the illustration is not a physically accurate lens or sensor model.",
  "audio": null,
  "table": null,
  "lab": {
    "kind": "exposure",
    "dials": [
      {
        "label": "Aperture f-number",
        "min": 2,
        "max": 16,
        "step": 1,
        "start": 8,
        "unit": ""
      },
      {
        "label": "Shutter denominator",
        "min": 25,
        "max": 500,
        "step": 25,
        "start": 125,
        "unit": "1/"
      },
      {
        "label": "ISO",
        "min": 100,
        "max": 1600,
        "step": 100,
        "start": 100,
        "unit": ""
      }
    ]
  },
  "category": "Photography & Film",
  "volume": "06",
  "issue": "02"
};
```

## File: `tests/behavior.json`
SHA-256: `08d2da0f20001256bd33fbec8d18502d0bb6b839ef0e550465cbaef4e9d28b57`

```json
{
  "frames": [
    "Set a baseline",
    "Change the aperture",
    "Change the shutter time",
    "Change ISO"
  ],
  "options": [
    "Wide aperture",
    "Slow shutter",
    "High ISO"
  ]
}
```

## File: `index.html`
SHA-256: `358c96c8033cc720be746946f2ea0f0e86d34bfd3f953a7848237567efd99b45`

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#e4edec" />
  <meta name="description" content="A fixed landscape makes three very different camera controls easier to compare." />
  <title>One Scene, Three Settings — Scroll / Studies</title>
</head>
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>
</html>
```

## File: `package.json`
SHA-256: `2f9921800e32b8507aabf8acbf397a37a0895b6efd86e33381c2815e82b316ff`

```json
{
  "name": "scroll-studies-one-scene-three-settings",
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
SHA-256: `d0b8b8e46ea9030b57cb76e833546a6db34f6d03c20f3873d240b745178c8844`

```json
{
  "name": "scroll-studies-one-scene-three-settings",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "scroll-studies-one-scene-three-settings",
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
SHA-256: `d595ce2d93a75c693073c707c0fe21ee2a4220d560cf952a4cfb4522d78868a4`

```base64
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
ALWHgAMAAAAAAAAA1B4CDgAAAAAAAABQewg4AAAAAAAAAEDtIeAAAAAAAAAAALWHgAMAAAAAAAAA
1B4CDgAAAAAAAABQewg4AAAAAAAAAEDtIeAAAAAAAAAAALWHgAMAAAAAAAAA1B4CDgAAAAAAAABQ
ewg4AAAAAAAAAEDtIeAAAAAAAAAAALWHgAMAAAAAAAAA1B4CDgAAAAAAAABQewg4AAAAAAAAAEDt
IeAAAAAAAAAAALWHgAMAAAAAAAAA1B4CDgAAAAAAAABQewg4AAAAAAAAAEDtIeAAAAAAAAAAALWH
gAMAAAAAAAAA1B4CDgAAAAAAAABQewg4AAAAAAAAAEDtIeAAAAAAAAAAALWHgAMAAAAAAAAA1B4C
DgAAAAAAAABQewg4AAAAAAAAAEDtIeAAAAAAAAAAALWHgAMAAAAAAAAA1B4CDgAAAAAAAABQewg4
AAAAAAAAAEDtIeAAAAAAAAAAALWHgAMAAAAAAAAA1B4CDgAAAAAAAABQewg4AAAAAAAAAEDtIeAA
AAAAAAAAALWHgAMAAAAAAAAA1B4CDgAAAAAAAABQewg4AAAAAAAAAEDtIeAAAAAAAAAAALWHgAMA
AAAAAAAA1B4CDgAAAAAAAABQewg4AAAAAAAAAEDtIeAAAAAAAAAAALWHgAMAAAAAAAAA1B4CDgAA
AAAAAABQewg4AAAAAAAAAEDtIeAAAAAAAAAAALWHgAMAAAAAAAAA1B4CDgAAAAAAAABQewg4AAAA
AAAAAEDtIeAAAAAAAAAAALWHgAMAAAAAAAAA1B4CDgAAAAAAAABQewg4AAAAAAAAAEDtIeAAAAAA
AAAAALWHgAMAAAAAAAAA1B4CDgAAAAAAAABQewg4AAAAAAAAAEDtIeAAAAAAAAAAALWHgAMAAAAA
AAAA1B4CDgAAAAAAAABQewg4AAAAAAAAAEDtIeAAAAAAAAAAALWHgAMAAAAAAAAA1B4CDgAAAAAA
AABQewg4AAAAAAAAAEDtIeAAAAAAAAAAALWHgAMAAAAAAAAA1B4CDgAAAAAAAABQewg4AAAAAAAA
AEDtIeAAAAAAAAAAALWHgAMAAAAAAAAA1B4CDgAAAAAAAABQewg4AAAAAAAAAEDtIeAAAAAAAAAA
ALWHgAMAAAAAAAAA1B4CDgAAAAAAAABQe1OIWsnMFhIAAAAAAAAAGH8CZyeiPp6rb71FAAAAAAAA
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
```

## File: `reference/1440x900-scene.png`
SHA-256: `4254574e054bdfd4f5704650772d3edda39cb8b7c11b3a462f2bdfd93f8e1bcc`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdCWDT9f3/8U+vpHfp
RQv0oC1nQShiAUFBRA43uwOYiDhF58FwE90UdT9xG/CfTjevKUPZpm7DYwO2iQenUKC0UKAtRwul
B/Sg95E0SZv7/00LiBxJetJv+nzsu5omn6TJN9+WfF7fz+f98Ywbf6sAAAAAAACQM3cBAAAAAAAg
cwQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4B
BwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEA
AAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAA
AADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA
9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0C
DgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMA
AAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAA
AACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA
7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsE
HAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcA
AAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAA
AABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA
2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYI
OAAAEAAAAJA7Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8AB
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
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
HaCIGPbQ0gUPJkWH+wt9fem2j99/YVNZ6yO3je2PTP1wj5g+ddqQsMCS1MW/WL+n4bKn5jly1oIV
DySNiwxSCl1ZduqqNzZvL5X+xfVMumfZB49EZr3+x8c+r7Sd/Q6Oe+blp38akv3ML97fWB9tm3eg
2bG2NP7eKfFR/l76ylPr133wyu66C+fJPeOnpKx4ePKkmNaHzc1eu+bTj/Laphh4DkqevOyeGbMS
BwQqdDUFRamZe9Z+mF1klH7i0x8/IN782R/WFrb9k+8z9ckVH0wpfeZnthd79ZejCZ35yKLl04cn
hHgJTW3Wrk0vrDuUd9V/TP0i71o4Z97YuHFDpJ9rrCkpSt286ZXNxdfcz5fcVZEw4+O35yo3rnlT
k7wkJSkxRJd7cM/av+zIUCQtu/+OWRPiowwV2755176ZwbE5ZMam1xYkKoRY+HzOQukmY9a6lxZ+
Uhl+9T1w2TNuOzaKn3kla+TcO1OSIpWVpzZv3PTmLnXi7LlLUkaNi/FV5+5/5Y1PNxZe+ITkFTh1
3oLl86Rn6CUMqty0Lave2Xmg4ZKXsHVTRsTkFOloEaV//sVLr+aJa7z79l0+RUU6CJc9uWhR0gCl
pjQjbcdHBaNXPx6XunrV8rSLk0q8oqbMWT5v6rTEMH3l8fVr1r+ZVmfwi1v19vOLYqRb79ux5T7p
P+qD7899Mf3qM7z84h9cPufeKcMTFKrcg1teeGNntu112TtmrrHzy749lMMnadacB6ePHpcYHWX7
DarIknbauvSrHkIB0aMWPZByb7J0wBvVlZVZOfvf/zB1T1Xrzw2Ouvfx+5bYbrI9SMbWf73w4Yly
ZrUAgNz4eytGxoa2jtEIHREdEh/ZT+HVjk+kZoulvE5ztrLxTJXqbLVK+nqmsrG6UXdlS3cPd09P
Ty8v2/+9FK1fpcsShe1iX5jjUKsxSNupto/DrZSe7lLYMdAWdvi0pR6Rgd6e1y7/EeSrmBAfJm2i
dVJPUY02v0IthR3SpjN8awiMxWwxGo0m6X9Gk430VfreYPuv2WgiywDQM1wn4FBE3/Tqy4/OEkWb
N245UB86cfa0RSueCBR/fOZiHBAyeknK8fXr/vBEnpi08L7VjyxeUfnyM7ttg+oDEqa+tXLBJM2p
Des2Zxsip85evFqKDAyV5x85YtTql5fNj6zN2LXpzVzjyClT5z/+dLj4w2MXMg6hCJu1cGrG5vUL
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
JXAAAOTktgj5+rcfrJ5x2Zyp54wrG5VMlI0/9ytfP3dRzX1fvaeh6biNfPJ6NtFsbYuKR5YVjsyW
l0Z7X6hv6KqYVF02euTwwvh9+K6mbS1HszlI8+rHLr/6ueo5sz55fmVVxYj8qGjCeRd+/7wZT/z0
3m/9tt/+IG3pnvVN99u/z+uf2aHbxHaltvW9fyEaMuGbP/inb+7/U9srq667/bHad7ydZ6Kket6k
sqjt8ZX1W47lZc3ubVy9ufnjM2aNj1Ir1zV1Roe7peK4j8/fxv6X8eDtYN4mzmV2pR5/PrXo45Pm
j19Rl4reVfnjL/zF/Rfu/1N2Q8191/X/C5XbILYsEWW21jX1zHfZ1VzbtGfW1JLDbBZ7XHSml932
g5pxUy+78EPV48srhifySyYsunrC/HlPfe0Hj9TaJhZCJnAAALylu7H2iW/UPpGbSP9XVYs/Pn3u
1LKKmQsWP7P51pcGvChGNjd0yx8yuN9aHom8kQW5XWEznbmlDdvTceBIFA0vqkiMLspue3ljKpPq
nlsWj7WiomScIdJH/U5ytrX20V/XPprbSfSc6hmL5507q2LErIvmPF6/tM9WoNse/+kdfZ9I6fmX
/uLqScd3MYijN4BtYqNoe3pbeyZv5Okj4qMtGj/75kubr/qX+ndWnQrHVS2eODh6fdXD+3Ybeefa
U+vq0jMqSnbU1afil6xv4L+/T6gAABAASURBVMj0zqRIDOq/pEte0ZBBBz57HPU+YDJvZG5uSJ8H
H9J7ANlDnunextr6DXPmnXP+maUPRu+yPanX2zLJwaW5HYISE2Z+4utNd3310ea3XvKR4yqnDIm6
tjSu7V2lNdu2tiHVNfXMQzeLPY5aNtbfdlt97qePmTh/3vSF1RPKKmZcM2fNyw++etR7BgPvGQIH
AMChupteeu7W9Y1rv3jNN6eNqJpaUvjSAIc93W0964MmCwbl9/t4Xn7iwGfbduVmUlSUjJ48vCja
ublxZ1tmS2s0rnRy2d6RUTaVHugesYeRbX/hycdeqN988y2fWxC/MV4xaMX2gd6FkTnCSDIeP/8Z
Z+93bLjj1nuXp3ryzZyF37l00qhpH7ts6qYlq49+KJoorJ5zbkWUrftt3dqjmSZzeLu23nf7XbUF
expzt7r0+//qfYu/JgYX9Zsik5cs6LmDaWfPorbHUcfe3KyfZF7hkH4fLiwYnLsOO9rbDnmy7U3r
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
```

## File: `reference/390x844-demo.png`
SHA-256: `2c2c22c28f64a0e94bdeca98e4f06a4600d62b247bffd2e3c35a57b675664845`

```base64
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
sUWHAAAAAElFTkSuQmCC
```

## File: `reference/README.md`
SHA-256: `dcd63a281a69d180d3b677f4f8ff2d5cfc920a816bb387f5f4d9f26e4d617271`

```markdown
# One Scene, Three Settings — screenshot references

Headless Chromium 159.0.8154.6 on Linux; device scale 1, en-US, light color scheme.

- `1440x900-hero.png`: desktop opening.
- `1440x900-scene.png`: desktop plate 03 at 62% progress.
- `390x844-demo.png`: mobile activity with its second comparison selected.
```
