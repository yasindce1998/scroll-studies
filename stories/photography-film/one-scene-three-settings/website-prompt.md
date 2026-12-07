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
SHA-256: `58f448f2b08d9eb784385ecdd368987408aaee177641607d78f4641bebf84e1b`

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
SHA-256: `98e0f12e5c77e26f8ab6b65be0ab2dbb71ed0c6e6ddbe10373ab1f7af4945516`

```json
{
  "name": "scroll-studies-one-scene-three-settings",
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
SHA-256: `bcb0430777b4f7deac4c8751700153cf11690ce8f37a288c79677d0139c0fbc2`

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
SHA-256: `9a7173aebe80b4197e4751cc432b4b2d752ab7ced1e61576b7cdd70f9f40ce42`

```base64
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
AAAAAAAAGg8BBwAAAAAAAABoPAQcAAAAAAAAAKDxEHAAAAAAAAAAgMZDwAEAAAAAAAAAGg8BBwAA
AAAAAABoPAQcAAAAAAAAAKDxEHAAAAAAAAAAgMZDwAEAAAAAAAAAGg8BBwAAAAAAAABoPAQcAAAA
AAAAAKDxEHAAAAAAAAAAgMZDwAEAAAAAAAAAGg8BBwAAAAAAAABoPAQcAAAAAAAAAKDxEHAAAAAA
AAAAgMZDwAEAAAAAAAAAGg8BBwAAAAAAAABoPAQcAAAAAAAAAKDxEHAAAAAAAAAAgMZDwAEAAAAA
AAAAGg8BBwAAAAAAAABoPAQcAAAAAAAAAKDxEHAAAAAAAAAAgMZDwAEAAAAAAAAAGg8BBwAAAAAA
AABoPAQcAAAAAAAAAKDxEHAAAAAAAAAAgMZDwAEAAAAAAAAAGg8BBwAAAAAAAABoPAQcAAAAAAAA
AKDxEHAAAAAAAAAAgMZDwAEAAAAAAAAAGg8BBwAAAAAAAABoPAQcAAAAAAAAAKDxEHAAAAAAAAAA
gMZDwAEAAAAAAAAAGg8BBwAAAAAAAABoPAQcAAAAAAAAAKDxEHAAAAAAAAAAgMZDwAEAAAAAAAAA
Gg8BBwAAAAAAAABoPAQcAAAAAAAAAKDxEHAAAAAAAAAAgMZDwAEAAAAAAAAAGg8BBwAAAAAAAABo
PAQcAAAAAAAAAKDxEHAAAAAAAAAAgMZDwAEAAAAAAAAAGg8BBwAAAAAAAABoPAQcAAAAAAAAAKDx
EHAAAAAAAAAAgMZDwAEAAAAAAAAAGg8BBwAAAAAAAABoPAQcAAAAAAAAAKDxEHAAAAAAAAAAgMZD
wAEAAAAAAAAAGg8BBwAAAAAAAABoPAQcAAAAAAAAAKDxEHAAAAAAAAAAgMZDwAEAAAAAAAAAGg8B
BwAAAAAAAABoPAQcAAAAAAAAAKDxEHAAAAAAAAAAgMZDwAEAAAAAAAAAGg8BBwAAAAAAAABoPAQc
AAAAAAAAAKDxEHAAAAAAAAAAgMZDwAEAAAAAAAAAGg8BBwAAAAAAAABoPAQcAAAAAAAAAKDxEHAA
AAAAAAAAgMZDwAEAAAAAAAAAGg8BBwAAAAAAAABoPAQcAAAAAAAAAKDxEHAAAAAAAAAAgMZDwAEA
AAAAAAAAGg8BBwAAAAAAAABoPAQcAAAAAAAAAKDxEHAAAAAAAAAAgMabRDRKVo6AAAAAAAAAAMDj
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
RK5CYII=
```

## File: `reference/1440x900-scene.png`
SHA-256: `15dfa2ffd8214d8a08774119a3417a046cd9e64d20881fd1aa2ced697f832580`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdCWDT9f3/8U+vpPdd
WqAHbTkLQhHLLYgo4FHdAEXEKbqpDJ14MvebuA34T6fOa8pUtqnb8NiETXHKKRQpLRRoy9FCaQv0
oC290xzN/f+mFUSOJL37TZ8Pv4Y0+SRNvknbfF7fz+f98Ywfd60AAAAAAACQM3cBAAAAAAAgcwQc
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
j4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPg
AAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAA
EAAAAJA7Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAA
AABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA
2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYI
OAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4A
AAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAA
AADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAA
skfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwR
cAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwA
AAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAA
AACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAA
ZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj
4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgA
AAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAA
AAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAA
yB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJH
wAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAA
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
yBNwAAAAAJEn4AAAAAAiT8ABAAAARJ6AAwAAAIg8AQcAAAAQeQIOAAAAIPIEHAAAAEDkCTgAAACA
yBNwAAAAAJEn4AAAAAAiT8ABAAD2DbezAAADZ0lEQVQARJ6AAwAAAIg8AQcAAAAQeQIOAAAAIPIE
HAAAAEDkCTgAAACAyBNwAAAAAJEn4AAAAAAiT8ABAAAARJ6AAwAAAIg8AQcAAAAQeQIOAAAAIPIE
HAAAAEDkCTgAAACAyBNwAAAAAJEn4AAAAAAiT8ABAAAARJ6AAwAAAIg8AQcAAAAQeQIOAAAAIPIE
HAAAAEDkCTgAAACAyBNwAAAAAJEn4AAAAAAiT8ABAAAARJ6AAwAAAIg8AQcAAAAQeQIOAAAAIPIE
HAAAAEDkCTgAAACAyBNwAAAAAJEn4AAAAAAiT8ABAAAARJ6AAwAAAIg8AQcAAAAQeQIOAAAAIPIE
HAAAAEDkCTgAAACAyBNwAAAAAJEn4AAAAAAiT8ABAAAARJ6AAwAAAIg8AQcAAAAQeQIOAAAAIPIE
HAAAAEDkCTgAAACAyBNwAAAAAJEn4AAAAAAiT8ABAAAARJ6AAwAAAIg8AQcAAAAQeQIOAAAAIPIE
HAAAAEDkCTgAAACAyBNwAAAAAJEn4AAAAAAiT8ABAAAARJ6AAwAAAIg8AQcAAAAQeQIOAAAAIPIE
HAAAAEDkCTgAAACAyBNwAAAAAJEn4AAAAAAiT8ABAAAARJ6AAwAAAIg8AQcAAAAQeQIOAAAAIPIE
HAAAAEDkCTgAAACAyBNwAAAAAJEn4AAAAAAiT8ABAAAARJ6AAwAAAIg8AQcAAAAQeQIOAAAAIPIE
HAAAAEDkCTgAAACAyBNwAAAAAJEn4AAAAAAiT8ABAAAARJ6AAwAAAIg8AQcAAAAQeQIOAAAAIPIE
HAAAAEDkCTgAAACAyBNwAAAAAJEn4AAAAAAiT8ABAAAARJ6AAwAAAIg8AQcAAAAQeQIOAAAAIPIE
HAAAAEDkCTgAAACAyBNwAAAAAJEn4AAAAAAiT8ABAAAARJ6AAwAAAIg8AQcAAAAQeQIOAAAAIPIE
HAAAAEDkCTgAAACAyBNwAAAAAJEn4AAAAAAiT8ABAAAARJ6AAwAAAIg8AQcAAAAQeQIOAAAAIPIE
HAAAAEDkCTgAAACAyBNwAAAAAJEn4AAAAAAiT8ABAAAARJ6AAwAAAIg8AQcAAAAQeQIOAAAAIPIE
HAAAAEDkCTgAAACAyBNwAAAAAJEn4AAAAAAiT8ABAAAARJ6AAwAAAIi8/wMAAP//xMAa1gAAAAZJ
REFUAwD6zePa1ZsDWwAAAABJRU5ErkJggg==
```

## File: `reference/390x844-demo.png`
SHA-256: `7d7fd4540cf7d3e48c1af7ebf0c591e26d099dc08fb518b0b660e7c04af43379`

```base64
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
BklEQVQDAKMs5gGnyAb9AAAAAElFTkSuQmCC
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
