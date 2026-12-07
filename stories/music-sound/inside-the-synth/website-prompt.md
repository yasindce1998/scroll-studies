# Inside the Synth — Website rebuild prompt

**Scroll / Studies · Vol. 04.02 · Music & Sound**

Rebuild this finished editorial site in an empty directory. Follow one signal through a simple subtractive synthesizer.

## Scroll direction

Desktop: a pinned four-plate scene begins at the top of the scroll rail. Each quarter introduces a new plate; the final portion of each interval crossfades to its successor. Scrolling upward reverses the sequence. At widths below 960 px, heights below 680 px, or with reduced motion, the same illustrated steps open in normal document flow. The interactive activity works in both layouts.

1. **Give it a source** — An oscillator produces a periodic waveform. A sawtooth starts with strong upper harmonics.
2. **Follow the signal** — The signal travels from the oscillator through shaping stages before reaching the speaker.
3. **Close the filter** — A low-pass filter reduces higher frequencies. The pitch remains while the timbre changes.
4. **Shorten the note** — A shorter gain envelope turns the same notes into a pluck-like phrase.

## Interactive activity: Audition three settings

Select a setting, then press Play to hear the same notes transformed. The controls expose Open saw, Low-pass, Short pluck. Keep the accompanying text readout in sync with the illustration.

## Rebuild and verify

1. Use `python3 tools/rebuild.py stories/music-sound/inside-the-synth/website-prompt.md ./rebuilds/inside-the-synth` from the collection root, or create the files from the fenced blocks below. Copy the text exactly; decode `base64` blocks into raw bytes. Every block carries a SHA-256. No runtime asset download is required.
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
SHA-256: `dfbdad8cdc958bad32e5c845f8a8c0aec564cbc07afba4cfbf6a379e56b84a2d`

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
  --paper: #eef0fc;
  --ink: #2b244a;
  --accent: #5e448f;
  --wash: #dcd6ef;
  --mat: #252044;
  --light: #fff1e0;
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
SHA-256: `d93d0cf398f01d4bd8558fe505e6de5832613c93946725b75f46082ff635e0d7`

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
  "title": "Inside the Synth",
  "deck": "Follow one signal through a simple subtractive synthesizer.",
  "layout": "split",
  "visual": "From oscillator to output",
  "cover": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#252044\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M57 28L57 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M86 28L86 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M115 28L115 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M144 28L144 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M173 28L173 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M202 28L202 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M231 28L231 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M260 28L260 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M289 28L289 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M318 28L318 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M347 28L347 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M376 28L376 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M405 28L405 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M434 28L434 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M463 28L463 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M492 28L492 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M521 28L521 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M550 28L550 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M579 28L579 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M608 28L608 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M637 28L637 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M666 28L666 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 57L692 57\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 86L692 86\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 115L692 115\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 144L692 144\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 173L692 173\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 202L692 202\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 231L692 231\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 260L692 260\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 289L692 289\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 318L692 318\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 347L692 347\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 376L692 376\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 405L692 405\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M70 220Q90 92 115 220T157 220T200 220T235 220T264 220Q300 206 338 220T408 220T470 220H653\" fill=\"none\" stroke=\"#e2fb8b\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><g transform=\"\" opacity=\"1\"><rect x=\"39\" y=\"341\" width=\"143\" height=\"51\" rx=\"4\" fill=\"#39325d\" stroke=\"#cabffe\" stroke-width=\"1\"/><text x=\"110\" y=\"372\" fill=\"#cabffe\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">OSCILLATOR</text></g><g transform=\"\" opacity=\"1\"><rect x=\"205\" y=\"341\" width=\"143\" height=\"51\" rx=\"4\" fill=\"#39325d\" stroke=\"#cabffe\" stroke-width=\"1\"/><text x=\"276\" y=\"372\" fill=\"#cabffe\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">FILTER</text></g><g transform=\"\" opacity=\"1\"><rect x=\"371\" y=\"341\" width=\"143\" height=\"51\" rx=\"4\" fill=\"#39325d\" stroke=\"#cabffe\" stroke-width=\"1\"/><text x=\"442\" y=\"372\" fill=\"#cabffe\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">ENVELOPE</text></g><g transform=\"\" opacity=\"1\"><rect x=\"537\" y=\"341\" width=\"143\" height=\"51\" rx=\"4\" fill=\"#39325d\" stroke=\"#cabffe\" stroke-width=\"1\"/><text x=\"608\" y=\"372\" fill=\"#cabffe\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">OUTPUT</text></g><text x=\"42\" y=\"76\" fill=\"#e2fb8b\" font-family=\"monospace\" font-size=\"22\" text-anchor=\"start\">SHORT PLUCK</text></g>",
  "frames": [
    {
      "title": "Give it a source",
      "note": "An oscillator produces a periodic waveform. A sawtooth starts with strong upper harmonics.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#252044\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M57 28L57 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M86 28L86 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M115 28L115 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M144 28L144 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M173 28L173 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M202 28L202 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M231 28L231 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M260 28L260 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M289 28L289 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M318 28L318 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M347 28L347 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M376 28L376 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M405 28L405 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M434 28L434 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M463 28L463 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M492 28L492 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M521 28L521 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M550 28L550 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M579 28L579 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M608 28L608 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M637 28L637 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M666 28L666 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 57L692 57\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 86L692 86\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 115L692 115\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 144L692 144\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 173L692 173\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 202L692 202\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 231L692 231\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 260L692 260\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 289L692 289\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 318L692 318\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 347L692 347\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 376L692 376\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 405L692 405\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M70 220L103 161V274L154 161V274L205 161V274L256 161V274L307 161V274L358 161V274L409 161V274L460 161V274L511 161V274L562 161V274L613 161V274L647 207\" fill=\"none\" stroke=\"#e2fb8b\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><g transform=\"\" opacity=\"1\"><rect x=\"39\" y=\"341\" width=\"143\" height=\"51\" rx=\"4\" fill=\"#39325d\" stroke=\"#cabffe\" stroke-width=\"1\"/><text x=\"110\" y=\"372\" fill=\"#cabffe\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">OSCILLATOR</text></g><g transform=\"\" opacity=\"1\"><rect x=\"205\" y=\"341\" width=\"143\" height=\"51\" rx=\"4\" fill=\"#39325d\" stroke=\"#cabffe\" stroke-width=\"1\"/><text x=\"276\" y=\"372\" fill=\"#cabffe\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">FILTER</text></g><g transform=\"\" opacity=\"1\"><rect x=\"371\" y=\"341\" width=\"143\" height=\"51\" rx=\"4\" fill=\"#39325d\" stroke=\"#cabffe\" stroke-width=\"1\"/><text x=\"442\" y=\"372\" fill=\"#cabffe\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">ENVELOPE</text></g><g transform=\"\" opacity=\"1\"><rect x=\"537\" y=\"341\" width=\"143\" height=\"51\" rx=\"4\" fill=\"#39325d\" stroke=\"#cabffe\" stroke-width=\"1\"/><text x=\"608\" y=\"372\" fill=\"#cabffe\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">OUTPUT</text></g><text x=\"42\" y=\"76\" fill=\"#e2fb8b\" font-family=\"monospace\" font-size=\"22\" text-anchor=\"start\">BRIGHT SAW</text></g>"
    },
    {
      "title": "Follow the signal",
      "note": "The signal travels from the oscillator through shaping stages before reaching the speaker.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#252044\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M57 28L57 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M86 28L86 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M115 28L115 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M144 28L144 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M173 28L173 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M202 28L202 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M231 28L231 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M260 28L260 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M289 28L289 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M318 28L318 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M347 28L347 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M376 28L376 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M405 28L405 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M434 28L434 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M463 28L463 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M492 28L492 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M521 28L521 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M550 28L550 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M579 28L579 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M608 28L608 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M637 28L637 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M666 28L666 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 57L692 57\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 86L692 86\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 115L692 115\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 144L692 144\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 173L692 173\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 202L692 202\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 231L692 231\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 260L692 260\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 289L692 289\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 318L692 318\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 347L692 347\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 376L692 376\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 405L692 405\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M70 220Q99 107 128 220T186 220T244 220T302 220T360 220T418 220T476 220T534 220T592 220T650 220\" fill=\"none\" stroke=\"#e2fb8b\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><g transform=\"\" opacity=\"1\"><rect x=\"39\" y=\"341\" width=\"143\" height=\"51\" rx=\"4\" fill=\"#39325d\" stroke=\"#cabffe\" stroke-width=\"1\"/><text x=\"110\" y=\"372\" fill=\"#cabffe\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">OSCILLATOR</text></g><g transform=\"\" opacity=\"1\"><rect x=\"205\" y=\"341\" width=\"143\" height=\"51\" rx=\"4\" fill=\"#39325d\" stroke=\"#cabffe\" stroke-width=\"1\"/><text x=\"276\" y=\"372\" fill=\"#cabffe\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">FILTER</text></g><g transform=\"\" opacity=\"1\"><rect x=\"371\" y=\"341\" width=\"143\" height=\"51\" rx=\"4\" fill=\"#39325d\" stroke=\"#cabffe\" stroke-width=\"1\"/><text x=\"442\" y=\"372\" fill=\"#cabffe\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">ENVELOPE</text></g><g transform=\"\" opacity=\"1\"><rect x=\"537\" y=\"341\" width=\"143\" height=\"51\" rx=\"4\" fill=\"#39325d\" stroke=\"#cabffe\" stroke-width=\"1\"/><text x=\"608\" y=\"372\" fill=\"#cabffe\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">OUTPUT</text></g><text x=\"42\" y=\"76\" fill=\"#e2fb8b\" font-family=\"monospace\" font-size=\"22\" text-anchor=\"start\">SIGNAL PATH</text></g>"
    },
    {
      "title": "Close the filter",
      "note": "A low-pass filter reduces higher frequencies. The pitch remains while the timbre changes.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#252044\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M57 28L57 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M86 28L86 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M115 28L115 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M144 28L144 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M173 28L173 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M202 28L202 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M231 28L231 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M260 28L260 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M289 28L289 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M318 28L318 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M347 28L347 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M376 28L376 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M405 28L405 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M434 28L434 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M463 28L463 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M492 28L492 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M521 28L521 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M550 28L550 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M579 28L579 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M608 28L608 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M637 28L637 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M666 28L666 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 57L692 57\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 86L692 86\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 115L692 115\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 144L692 144\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 173L692 173\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 202L692 202\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 231L692 231\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 260L692 260\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 289L692 289\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 318L692 318\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 347L692 347\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 376L692 376\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 405L692 405\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M70 220Q99 136 128 220T186 220T244 220T302 220T360 220T418 220T476 220T534 220T592 220T650 220\" fill=\"none\" stroke=\"#e2fb8b\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><g transform=\"\" opacity=\"1\"><rect x=\"39\" y=\"341\" width=\"143\" height=\"51\" rx=\"4\" fill=\"#39325d\" stroke=\"#cabffe\" stroke-width=\"1\"/><text x=\"110\" y=\"372\" fill=\"#cabffe\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">OSCILLATOR</text></g><g transform=\"\" opacity=\"1\"><rect x=\"205\" y=\"341\" width=\"143\" height=\"51\" rx=\"4\" fill=\"#39325d\" stroke=\"#cabffe\" stroke-width=\"1\"/><text x=\"276\" y=\"372\" fill=\"#cabffe\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">FILTER</text></g><g transform=\"\" opacity=\"1\"><rect x=\"371\" y=\"341\" width=\"143\" height=\"51\" rx=\"4\" fill=\"#39325d\" stroke=\"#cabffe\" stroke-width=\"1\"/><text x=\"442\" y=\"372\" fill=\"#cabffe\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">ENVELOPE</text></g><g transform=\"\" opacity=\"1\"><rect x=\"537\" y=\"341\" width=\"143\" height=\"51\" rx=\"4\" fill=\"#39325d\" stroke=\"#cabffe\" stroke-width=\"1\"/><text x=\"608\" y=\"372\" fill=\"#cabffe\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">OUTPUT</text></g><text x=\"42\" y=\"76\" fill=\"#e2fb8b\" font-family=\"monospace\" font-size=\"22\" text-anchor=\"start\">LOW-PASS</text></g>"
    },
    {
      "title": "Shorten the note",
      "note": "A shorter gain envelope turns the same notes into a pluck-like phrase.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#252044\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M57 28L57 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M86 28L86 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M115 28L115 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M144 28L144 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M173 28L173 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M202 28L202 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M231 28L231 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M260 28L260 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M289 28L289 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M318 28L318 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M347 28L347 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M376 28L376 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M405 28L405 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M434 28L434 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M463 28L463 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M492 28L492 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M521 28L521 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M550 28L550 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M579 28L579 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M608 28L608 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M637 28L637 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M666 28L666 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 57L692 57\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 86L692 86\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 115L692 115\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 144L692 144\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 173L692 173\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 202L692 202\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 231L692 231\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 260L692 260\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 289L692 289\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 318L692 318\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 347L692 347\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 376L692 376\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 405L692 405\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M70 220Q90 92 115 220T157 220T200 220T235 220T264 220Q300 206 338 220T408 220T470 220H653\" fill=\"none\" stroke=\"#e2fb8b\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><g transform=\"\" opacity=\"1\"><rect x=\"39\" y=\"341\" width=\"143\" height=\"51\" rx=\"4\" fill=\"#39325d\" stroke=\"#cabffe\" stroke-width=\"1\"/><text x=\"110\" y=\"372\" fill=\"#cabffe\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">OSCILLATOR</text></g><g transform=\"\" opacity=\"1\"><rect x=\"205\" y=\"341\" width=\"143\" height=\"51\" rx=\"4\" fill=\"#39325d\" stroke=\"#cabffe\" stroke-width=\"1\"/><text x=\"276\" y=\"372\" fill=\"#cabffe\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">FILTER</text></g><g transform=\"\" opacity=\"1\"><rect x=\"371\" y=\"341\" width=\"143\" height=\"51\" rx=\"4\" fill=\"#39325d\" stroke=\"#cabffe\" stroke-width=\"1\"/><text x=\"442\" y=\"372\" fill=\"#cabffe\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">ENVELOPE</text></g><g transform=\"\" opacity=\"1\"><rect x=\"537\" y=\"341\" width=\"143\" height=\"51\" rx=\"4\" fill=\"#39325d\" stroke=\"#cabffe\" stroke-width=\"1\"/><text x=\"608\" y=\"372\" fill=\"#cabffe\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">OUTPUT</text></g><text x=\"42\" y=\"76\" fill=\"#e2fb8b\" font-family=\"monospace\" font-size=\"22\" text-anchor=\"start\">SHORT PLUCK</text></g>"
    }
  ],
  "demoTitle": "Audition three settings",
  "demoIntro": "Select a setting, then press Play to hear the same notes transformed.",
  "control": "Synth setting",
  "options": [
    {
      "title": "Open saw",
      "note": "Bright and harmonically rich.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#252044\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M57 28L57 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M86 28L86 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M115 28L115 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M144 28L144 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M173 28L173 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M202 28L202 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M231 28L231 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M260 28L260 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M289 28L289 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M318 28L318 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M347 28L347 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M376 28L376 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M405 28L405 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M434 28L434 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M463 28L463 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M492 28L492 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M521 28L521 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M550 28L550 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M579 28L579 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M608 28L608 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M637 28L637 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M666 28L666 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 57L692 57\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 86L692 86\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 115L692 115\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 144L692 144\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 173L692 173\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 202L692 202\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 231L692 231\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 260L692 260\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 289L692 289\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 318L692 318\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 347L692 347\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 376L692 376\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 405L692 405\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M70 220L103 161V274L154 161V274L205 161V274L256 161V274L307 161V274L358 161V274L409 161V274L460 161V274L511 161V274L562 161V274L613 161V274L647 207\" fill=\"none\" stroke=\"#e2fb8b\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><g transform=\"\" opacity=\"1\"><rect x=\"39\" y=\"341\" width=\"143\" height=\"51\" rx=\"4\" fill=\"#39325d\" stroke=\"#cabffe\" stroke-width=\"1\"/><text x=\"110\" y=\"372\" fill=\"#cabffe\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">OSCILLATOR</text></g><g transform=\"\" opacity=\"1\"><rect x=\"205\" y=\"341\" width=\"143\" height=\"51\" rx=\"4\" fill=\"#39325d\" stroke=\"#cabffe\" stroke-width=\"1\"/><text x=\"276\" y=\"372\" fill=\"#cabffe\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">FILTER</text></g><g transform=\"\" opacity=\"1\"><rect x=\"371\" y=\"341\" width=\"143\" height=\"51\" rx=\"4\" fill=\"#39325d\" stroke=\"#cabffe\" stroke-width=\"1\"/><text x=\"442\" y=\"372\" fill=\"#cabffe\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">ENVELOPE</text></g><g transform=\"\" opacity=\"1\"><rect x=\"537\" y=\"341\" width=\"143\" height=\"51\" rx=\"4\" fill=\"#39325d\" stroke=\"#cabffe\" stroke-width=\"1\"/><text x=\"608\" y=\"372\" fill=\"#cabffe\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">OUTPUT</text></g><text x=\"42\" y=\"76\" fill=\"#e2fb8b\" font-family=\"monospace\" font-size=\"22\" text-anchor=\"start\">BRIGHT SAW</text></g>"
    },
    {
      "title": "Low-pass",
      "note": "Upper harmonics are attenuated.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#252044\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M57 28L57 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M86 28L86 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M115 28L115 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M144 28L144 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M173 28L173 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M202 28L202 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M231 28L231 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M260 28L260 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M289 28L289 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M318 28L318 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M347 28L347 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M376 28L376 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M405 28L405 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M434 28L434 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M463 28L463 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M492 28L492 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M521 28L521 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M550 28L550 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M579 28L579 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M608 28L608 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M637 28L637 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M666 28L666 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 57L692 57\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 86L692 86\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 115L692 115\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 144L692 144\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 173L692 173\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 202L692 202\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 231L692 231\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 260L692 260\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 289L692 289\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 318L692 318\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 347L692 347\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 376L692 376\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 405L692 405\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M70 220Q99 136 128 220T186 220T244 220T302 220T360 220T418 220T476 220T534 220T592 220T650 220\" fill=\"none\" stroke=\"#e2fb8b\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><g transform=\"\" opacity=\"1\"><rect x=\"39\" y=\"341\" width=\"143\" height=\"51\" rx=\"4\" fill=\"#39325d\" stroke=\"#cabffe\" stroke-width=\"1\"/><text x=\"110\" y=\"372\" fill=\"#cabffe\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">OSCILLATOR</text></g><g transform=\"\" opacity=\"1\"><rect x=\"205\" y=\"341\" width=\"143\" height=\"51\" rx=\"4\" fill=\"#39325d\" stroke=\"#cabffe\" stroke-width=\"1\"/><text x=\"276\" y=\"372\" fill=\"#cabffe\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">FILTER</text></g><g transform=\"\" opacity=\"1\"><rect x=\"371\" y=\"341\" width=\"143\" height=\"51\" rx=\"4\" fill=\"#39325d\" stroke=\"#cabffe\" stroke-width=\"1\"/><text x=\"442\" y=\"372\" fill=\"#cabffe\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">ENVELOPE</text></g><g transform=\"\" opacity=\"1\"><rect x=\"537\" y=\"341\" width=\"143\" height=\"51\" rx=\"4\" fill=\"#39325d\" stroke=\"#cabffe\" stroke-width=\"1\"/><text x=\"608\" y=\"372\" fill=\"#cabffe\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">OUTPUT</text></g><text x=\"42\" y=\"76\" fill=\"#e2fb8b\" font-family=\"monospace\" font-size=\"22\" text-anchor=\"start\">LOW-PASS</text></g>"
    },
    {
      "title": "Short pluck",
      "note": "The quieter filter remains; notes now fade faster.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#252044\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M57 28L57 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M86 28L86 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M115 28L115 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M144 28L144 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M173 28L173 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M202 28L202 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M231 28L231 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M260 28L260 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M289 28L289 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M318 28L318 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M347 28L347 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M376 28L376 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M405 28L405 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M434 28L434 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M463 28L463 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M492 28L492 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M521 28L521 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M550 28L550 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M579 28L579 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M608 28L608 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M637 28L637 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M666 28L666 412\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 57L692 57\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 86L692 86\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 115L692 115\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 144L692 144\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 173L692 173\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 202L692 202\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 231L692 231\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 260L692 260\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 289L692 289\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 318L692 318\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 347L692 347\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 376L692 376\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 405L692 405\" fill=\"none\" stroke=\"#cabffe\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M70 220Q90 92 115 220T157 220T200 220T235 220T264 220Q300 206 338 220T408 220T470 220H653\" fill=\"none\" stroke=\"#e2fb8b\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><g transform=\"\" opacity=\"1\"><rect x=\"39\" y=\"341\" width=\"143\" height=\"51\" rx=\"4\" fill=\"#39325d\" stroke=\"#cabffe\" stroke-width=\"1\"/><text x=\"110\" y=\"372\" fill=\"#cabffe\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">OSCILLATOR</text></g><g transform=\"\" opacity=\"1\"><rect x=\"205\" y=\"341\" width=\"143\" height=\"51\" rx=\"4\" fill=\"#39325d\" stroke=\"#cabffe\" stroke-width=\"1\"/><text x=\"276\" y=\"372\" fill=\"#cabffe\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">FILTER</text></g><g transform=\"\" opacity=\"1\"><rect x=\"371\" y=\"341\" width=\"143\" height=\"51\" rx=\"4\" fill=\"#39325d\" stroke=\"#cabffe\" stroke-width=\"1\"/><text x=\"442\" y=\"372\" fill=\"#cabffe\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">ENVELOPE</text></g><g transform=\"\" opacity=\"1\"><rect x=\"537\" y=\"341\" width=\"143\" height=\"51\" rx=\"4\" fill=\"#39325d\" stroke=\"#cabffe\" stroke-width=\"1\"/><text x=\"608\" y=\"372\" fill=\"#cabffe\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"middle\">OUTPUT</text></g><text x=\"42\" y=\"76\" fill=\"#e2fb8b\" font-family=\"monospace\" font-size=\"22\" text-anchor=\"start\">SHORT PLUCK</text></g>"
    }
  ],
  "sources": [],
  "method": "The plates are original illustrations made for this edition.",
  "audio": {
    "kind": "synth",
    "voices": []
  },
  "table": null,
  "lab": null,
  "category": "Music & Sound",
  "volume": "04",
  "issue": "02"
};
```

## File: `tests/behavior.json`
SHA-256: `1bac76ac17920e9a5863b72fd3f627ac605b905a0db8e45c75fba9d9f8e6e508`

```json
{
  "frames": [
    "Give it a source",
    "Follow the signal",
    "Close the filter",
    "Shorten the note"
  ],
  "options": [
    "Open saw",
    "Low-pass",
    "Short pluck"
  ]
}
```

## File: `index.html`
SHA-256: `0b50a00bee8aeabd5d4bb34f7c350b6e7be349e4718a7f3ae079060af94cd971`

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#eef0fc" />
  <meta name="description" content="Follow one signal through a simple subtractive synthesizer." />
  <title>Inside the Synth — Scroll / Studies</title>
</head>
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>
</html>
```

## File: `package.json`
SHA-256: `73d730542552e10906408d05aabd0dcb9e09973f468c11979b138d0a4ee7349a`

```json
{
  "name": "scroll-studies-inside-the-synth",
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
SHA-256: `d74150cf37eeb482d3f9375a6410d9b87605b533ade0077c1dca491c9a834fad`

```json
{
  "name": "scroll-studies-inside-the-synth",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "scroll-studies-inside-the-synth",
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
SHA-256: `7f88388c8483582ed2e51f4c01ebdc8e98690c26333f48f2191057145fe530a5`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdB1yT1/7H8QNkMJJA
2BtEBBfuVbfVtlqrHXbZ9na3tr3d63aPf/ft3nve7q3W1lqte1ZcqCgigrI3hCFh/U/EArEOSJ4A
wc+7z8vyhOQhOUkg5/uc8zuq4tI6AQAAAAAA4MxcBQAAAAAAgJMj4AAAAAAAAE6PgAMAAAAAADg9
Ag4AAAAAAOD0CDgAAAAAAIDTI+AAAAAAAABOj4ADAAAAAAA4PQIOAAAAAADg9Ag4AAAAAACA0yPg
AAAAAAAATo+AAwAAAAAAOD0CDgAAAAAA4PQIOAAAAAAAgNMj4AAAAAAAAE6PgAMAAAAAADg9Ag4A
AAAAAOD0CDgAAAAAAIDTI+AAAAAAAABOj4ADAAAAAAA4PQIOAAAAAADg9Ag4AAAAAACA0yPgAAAA
AAAATo+AAwAAAAAAOD0CDgAAAAAA4PQIOAAAAAAAgNMj4AAAAAAAAE6PgAMAAAAAgOMrWfzA5Wff
siRHoOtSCSdTsWP+Zx99snJLRqXw6zFowuTLrpw6OFTT8v2avPXvvf3OL0mpRbW6qCHTrrz8qhkx
enm5KemFSx6ce/jF6BXcv//k2bMvPePQt5qYdv/8zFsfL9tXbPYKHnrqrY9eMa75sDWZ38656fXt
gWe/+8rdQ3VH3qPjf7fNarKXPHDVW8Wzn37nynhtm66/7rs3vpq7bF+u2Sty6JBx5836++HkLb7r
9seXV1pfXT3i0bdenBEkatI+v+r2d1PCLv34+RsSdKJwxf3nv7BKjHz0+wen+Murlax87LYHfim1
3ELnExk/5IKbrz0noflBlax84LYHFpW2OqzX2KfeeuYMo+VLU+ILlzw+1+rt7jX5hbcem3jou8Jc
lLjw3ffmrUzMr9AF9h068uwrzz8zwSgAAAAAOKea9HXffTLvt7W798vOV0iPvgn9R5418+zRQVpL
l+Se18UV77w4OUR0ksMdn6N+L+yCj5+/NaG9fTe1X1x8X5PPoV6iOePLB274Kvyxj28f6S9sc+zW
g+2cK+Aw58x/4e7HN1UIofHz0Zn2bfjxK83Qca0CjpKVzzz4wC/54tAVRMam3xaNu2BGqxRDdttD
wnSmrNzt6794MNPs//ythyOJvMXPPPWipeuu1mkqcxPnP3C35p13r+inFx3FnLpo3haRcNfpPdr0
gjYlvXvL099lCEtY4yf2J678whQ4eXSM3nKHNfro+L45JWZTfmpOpeUKUYE6vbGXn0a0nc7H11y6
P/HPF+fsy333qRsOv/nVvvItnZ6Zm55VbJYtHBYZEtTPX33ETX2jwny1h36Wxhjrd/i7NbvnPXDL
ZzvNh44sSnYun1/sN2RcwtCOa2AAAAAACspe8cwtL6zUj7zgipv6RfvoRG1RelKqqVZ0EdrwyY8+
1a/C8qU5e+U7zyw0n37jrTPCD3VUvIKjbTgzrRt85YODhUK6eOs5LecKOCr3J6ZVCPWI+199ela4
VpiLdu/O1Xs1f7tm95KPFsl0w2fso08/NiNcW5O3Y3ul1StXE3fVC09fGF95aCRC1vo1WTVDLcMl
atLXf7esVGj63/XxY+f4Jb1w1eNzU5bMTZzZb2JHDTEoTJr7Q6bvhMvHhbYphqgp2rcjR4iQqa99
edNgGRKY8nakVAYfTguMI295bOQtoibp0xuu+iE16tTHPrmunUmNetAtT79wlnqDJS3aN/e99We/
MDnEkrvo+l354LtXliy+66bHl4sRdz72zBlBR95UE3fpi09fGH3koyhO2b7fLHxPv/ujp8f7WYaf
7N5pCmxP4gIAAACgCylKX7+5KHDa/bfdMPrvLtfoUVMs/ytZ+cA9jy+XJ49fvXDYq81jyWtkl+el
T79bk5JbIc+bWoaKX3BotIIp6f0bbtnU7/pRpl+WbEipjJw9Z8CajzeOfuCduxIOd2IKE5++6uk9
pz/92i3x7enWaELiEw6PHwnJ/1yzxByXMGhouPbQ0TImzu6X/ttviVnmhCtu9Zn7Tt7M1949v9fh
U82W4ScvVpz/zmszo6xOPpcsfuC2101XvPP6ZDH/satfSjGLlLun/im/4Xv6Ax89PcpPtMOxW++Q
mrz1X33wzlebLPMSQuLGXXnFnFkJluNbZg/c813cAx890NQ4rQeSNH1tvHSWZuUP63bmGM9+7ZW7
E/IXv/fZx4uSLINEovqPmzVrzqyhfpZGT/v1vQ++WNQ0eKT/5JuvndM0G6CmRP7cz+cn7cwoNVv6
dqfe/8JNU0Kdqd/mXDU41BqNbNza1DWbUgstDe4Xn9CvpbnNxds3yV60iJt89cRwy0tRG9RvaMxx
3gMacXh8QUV6kryhJm7UYNkz948fN9RHiNI9Sfk1omOYM5b/sNLU4+xZCW19x2rUloddlLQkMdMk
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
AADA6RFwAAAAAAAAp0fAAQAAAAAAnB4BBwAAAAAAcHoEHAAAAAAAwOkRcAAAAAAAAKdHwAEAAAAA
AJweAQcAAAAAAHB6BBwAAAAAAMDpEXAAAAAAAACnR8ABAAAAAACcHgEHAAAAAABwegQcAAAAAADA
6RFwAAAAAAAAp0fAAQAAAAAAnB4BBwAAAAAAcHoEHAAAAAAAwOkRcAAAAAAAAKdHwAEAAAAAAJwe
AQcAAAAAAHB6BBwAAAAAAMDpEXAAAAAAAACnR8ABAAAAAACcHgEHAAAAAABwegQcAAAAAADA6RFw
AAAAAAAAp0fAAQAAAAAAnB4BBwAAAAAAcHoEHAAAAAAAwOkRcAAAAAAAAKdHwAEAAAAAAJweAQcA
AAAAAHB6BBwAAAAAAMDpEXAAAAAAAACnR8ABAAAAAACcHgEHAAAAAABwegQcAAAAAADA6RFwAAAA
AAAAp0fAAQAAAAAAnB4BBwAAAAAAcHoEHAAAAAAAwOkRcAAAAAAAAKdHwAEAAAAAAJweAQcAAAAA
AHB6BBwAAAAAAMDpEXAAAAAAAACnR8ABAAAAAACcHgEHAAAAAABwegQcAAAAAADA6RFwAAAAAAAA
p0fAAQAAAAAAnB4BBwAAAAAAcHoEHAAAAAAAwOkRcAAAAAAAAKdHwAEAAAAAAJweAQcAAAAAAHB6
BBwAAAAAAMDpEXAAAAAAAACnR8ABAAAAAACcHgEHAAAAAABwegQcAAAAAADA6RFwAAAAAAAAp0fA
AQAAAAAAnB4BBwAAAAAAcHoEHAAAAAAAwOkRcAAAAAAAAKdHwAEAAAAAAJweAQcAAAAAAHB6BBwA
AAAAAMDpEXAAAAAAAACnR8ABAAAAAACcHgEHAAAAAABwegQcAAAAAADA6RFwAAAAAAAAp0fAAQAA
AAAAnB4BBwAAAAAAcHoEHAAAAAAAwOkRcAAAAAAAAKdHwAEAAAAAAJweAQcAAAAAAHB6BBwAAAAA
AMDpEXAAAAAAAACnR8ABAAAAAACcHgEHAAAAAABwegQcAAAAAADA6RFwAAAAAAAAp0fAAQAAAAAA
nB4BBwAAAAAAcHoEHAAAAAAAwOkRcAAAAAAAAKdHwAEAAAAAAJweAQcAAAAAAHB6BBwAAAAAAMDp
EXAAAAAAAACnR8ABAAAAAACcHgEHAAAAAABwegQcAAAAAADA6RFwAAAAAAAAp0fAAQAAAAAAnB4B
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
e/+t/wlbXXndxadOGStsMuuis9as2rhh7SbRfr/OW3z1nEuMRm8BoDPU1prz8rNrag4K5cjOUlhY
dHqGwsWYjEY/2cMvLMoXioqMiFG8BeQH5YhwB7SAj588wVhQaHv58KOKCO9RUJh78KCS80llviMb
VvEW8PY2ajXu+QUKDMNsLTwsuqg4v7ra9rNN/yQ7YD2iYpVvAYNR9sEUb4Gw0KiSksKq6kqhHNkH
7REdp3gLGAw+Hu6e8j0rFCW7oCWlxVVVSpafl337nj16K94Cep23l5cuN0/h0v6hIRFl5aWVlQrP
re4V21fxFtDpDHqdISc3UygqJDjcZCqvqGz36eHji4vtp3gLnMxYJrYT9OwV/fyrj7Yx3WgycvSQ
sRNGClvl5eRXHqPIRWVlu/9UFxaUCAfz8zeOGDVIdJLf5i+pNdcJOzz70oPtSjea3HjrlaeeZmN8
0Ebr127OyswVNvExGi678nxhh5tuvVLYxGyuXbq42xZ8BQAAAKAIRnB0grvvv9HDo91jxs69YPqq
5euFrfJy84/a5dbpPMvaOUtl25adoltbtXydsMMZZ04aOKS/sMlt91y/ZuVfNtfjPCF75v5cf9O/
NBq1sIOM9mROZ9vLePNfSeddMF0AcBZ69zFz4i6f7hsZbonzzQUV+9NMyVvyl36Vu/XQOUV179AH
vonpqfH/6tL1H2xoGfKtjgl9dl7CIG3FD5eufavlcteeUyJmzQ7u00cfGSCK95bt3JDzyyfZf6X9
fQWN18XfnXJdX7dW96C+IrNy5+K9H7yWv/fw6UbX4f839tnZJ5i5UPzH5ptvz88zi7ZQh/n957th
kwLEET83deW+D17LTS5svtB14IOnvHSlzrx+x/VXZx44xsGNU/q+8XZEcHnhcxckLmqpAO7a8/qh
b9zjq9mZcvNl+5JbnzrVe51+a48zRnhH9tT5akWFbOQthevnl//5l6VZ1H3CX/quX19t+REtLG91
3ivD/z1ea9574Lmbdi6zpdQ4AABdFAFHR5O93/4D+oj2GzK0v4uLi83TX481UsPbx7u9p/T37E77
8bsF3bW32dDQsH3bLmErd3ftnJsvF7by9fW54toL333D9lkkx7dxw1ZhE08vjzNnnibsdtrUCbYF
HIkbt8mnxtWVQWeAE1CHGf/91tAZTXFDTW1xQYMmQBc7Um6+xuTCrVntHSLn2vOKwS895G9Zaaym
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
3vrzkQr7dre1VM5P/NviSONn6/58rMLY4nlpQ//7b4c4/Hw2l0++95dP62NNW/lnj3+c1hj0UvwL
o/o2z722vPDsd0lffHe+tM2dBR2SNuiyFXFDW23Qpk9NhWv0kj9N9ao7s+PPm38okspWE/TSH+YP
yvrrn/bazlwxP6zi0z9t+KG0+R2asNlLlg4t+etfPjzr98y/LwhttRuI6pT1azfnXWlvNzBr98jj
GtJigqYPaV7G4a++OCl9SJuPA60m07SHaAW6SuEWPHvWtIjBzg6iobYg+4tPvvim5MrPj8YKt9HL
fj+t37H3VmUELP/9k76Kn0/JtLm3Vge32K+MdeUXz6Z9vfNITmmj5tF/efV5r+x3Vu/KaNq+ofP+
fY5X1ua1Xzr/c/tHA7apTMgu4DAU7kp4blW2oa3n1KOXfrA+2kN0kuHc+qXPbS0JmPv2hsUDVW0/
go7dSyVW+e3KGWuOiojXP31toqvoOt3JxFeWfFYz7NV31s32ltnW11/4eP4rG3O95mxZ/WKIWtxT
erpduk+b/t5zCw9Uh7/08bpYDz7PgJzYe41+acGTPtUnv/mfs5UDgmPGPLXEtuFPW3+Qqo6uoTOW
zBlyKevYF0eKKi8bFc6DQgY42wtzwGHrFrNgyZyhxry0b7edKaqUwosAz352tkLbWF946P33T9r3
HfLkrLEeeV9uP1xyqaGiqIcVUTuvsAC7wh/z+vmOGKTJrpR++DaUJG17L0uao1C4RkybE2ZM+Z+v
MqqlOlRjfYVUEdJE/Gb+vAjbM9998UWxYkjEhAlz54sN723Nu2KenPHid59+8eMVhbPboF+Nnjz3
GftbT6FttWdMm/JGHbXxUomprLuxrSuzvny/+ltTFanvoCdnRXsUfLn9YIkpXWqsOd8gfKQ7xpJD
n3yZdfnGG8yPC3OdylCQvPXgeaOds0/AI489Pd/V9r21UpIl0B21P36x/buboUPTp6aZQ8DYR72y
txe2+EQ0FGbkaSOGDvHR/FDaVO20cwvx09QVZJ5vroU2nDn4adK5hptvKC25wweqgyPPrQkWNPZz
C4oY88jj87zsG9ZtPWte3jb3EHSV3aCZC56ZoLl4fM+hs42eERMj5/2LqP+vv3UQKzSWn9y6oaSf
6aCrCZsyI8r27Cefp5aatol5c9uZXmPar05UKDSDQiIeGTV1vqv9e2v31rQ3wY6PBpAH+bbgcPAJ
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
```

## File: `reference/1440x900-scene.png`
SHA-256: `4072fafffe970a5580c2d3c45d2a1c59a4bc1525f7b57ab2c4ba28061074c78a`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdCVxUVf/H8QPDzMDA
DDuyi6Ai7ru5pqWpaVpappnZYpvt+2b2b3ue1icryzSzzdIyLS0zy7Q0LfddRAWRXfYdhvV/gTK4
gzAgM3KHz/s1r8LDhTvr5Z7vPed3HDqFjBYAAAAAAABKZi8AAAAAAAAUjoADAAAAAAAoHgEHAAAA
AABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAA
FI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj
4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgA
AAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAA
AACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAA
KB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpH
wAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAA
AAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAA
AABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAA
UDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSP
gAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AA
AAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAA
AACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAgAAAEpHwAEAAAAA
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
HgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfA
AQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAA
AAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAA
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
i1m3oP+62t8u2vbSk51fqvsjeTFvXj/nTdE0JRlRSx56dolJ64/zX/hxvmgKp4jJQ3obo57ckWz+
RJL6915L+pbazwMAAAAAALbGxkZwKJ9GrU2MWvL27p1J5tU3BYDWSmWvctI5ewqL0zo6ikrh6eEt
LEzn5KxyUFthR1pHJwer7Eij0drb21thR9LDkf5rhR1JD0f6r4e7V0VFubA8V1d35zIXYWHSgzLo
XR21jsLCpJfJxdnFQaUSFqbRaFQq6ZWy+PvBUetkZ2dnhTeek5OzWm2lg4NK5WCFHanVWnurPHUq
h6rOiKenj6isFJZkV31wcHf3rCi3+MHBTti5GtyddRY/OKjs7fUurlqNVliYg1rtrNNLf9aFhUl/
lazzDndy1NnGwaGisjIrq/FVN9sUAo5WpiR31zdrdgkAUDx7lYNKOn1wEpbmoKrqPEvpg7AwB7VG
6mpaYUdSjGKdHUmvkfQSWWFHNV0La+zIzk5Unbk6VZp0lizRedJqHdVqjbAw6UHVnPQLC5PedVK3
1s7OXliYquqNZ+9khYNDVefZzsnybzypA2MvRbpWOAo5OEgvkxV2pJJyLjtrPHX2fx8cdBbON/49
OFRUWHhPVTurSt7V5ZY/ONjba6sODhbPHaS3t0atqXkOLeqfg0MLvPEavq/SR0nKoaxy5qCWgiGL
7ig3N7u8nEvj/yLgAABYRGmpsbi4KCMzTVhYOx9/6XQ1NTVJWJh0BcbR0SkxKU5YmKuru3T1Lz4x
VliYs7NeevassCMpCGgfHGaFHUknx2Gh4YnJ8VY42+vcqVtqanKx0YwF3S9MaIfw9IzUggKLVwkP
DgrNyc3OyckUFubvF2w0FmdkpgoL8/Hxk/owZy1/cPDw8JYuCCcmnREWJh0Z3Nw8EqxwcNC5+PoG
WmFHUv+8ffuO8QmxwsKkFCAstEtSckJZWamwsE4du1YdHIotfnDoENI5PTM1P9/i1feCAzvk5udk
Z1vh4BBUUmKUjnjCwry9faXcIeVsorAwD3cvnc7FCh8lnGPxkB4AAAAAAMDSCDgAAAAAAIDiEXAA
AAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAA
AABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAA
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
mUN0zqplsbKqvVLnedQEX9FqTJsTImtJP1u85Yc2NKg+7lTB/r/kw1Vm3BUqWo3eg9xNQ6i21nM2
Hfl1yUiv9p2cResgpZbTbusga9y9LT05rmmLZKGVIOAAAMCmlJZUrP8qXtY4eWawi6FVzIDQaO2n
3S4/lZQuldv8whwy33x8pqKizuBnVw/NxBmtZQbEjDtD1BpV7ZbC/NIfV7WhEEpUV+2VOjmyxtn3
dxStg3973aXj5WnL10tPl7etT1I9nefufd17DnQXrcOs++RvmFPHcg/vyRZtybafzsqq9trZ2d04
N0y0DsPHtfPydZQ1frkoRkCZCDgAALA1qz+Rd551zg7X3RYiWoFrbgrWG+qMBJYukq/6KFa0MWnJ
xX9ulneep9/ZoTUM4nB1V5sWm9jwTVucjm56pT2wg/OI8e1EK3Dz/R1NF+b4fkXbCqEkO+pb8mbW
va2i8xzR27X3IHk15dVtb+JDZaX47gt57D7yynYBITrRCsy8Wz7k58i+rEO7swSUiYADAABbk5Ve
8su38vIBU2a3v+iDODRa++vnyIdvbPs5NTm+LY4EXrFYfoXQy8exNawBMeOuUK1jneEbpSXlK5e0
xeuZu7dmnDyaK2uc3Qo6z/7tdaMmynOWtV/ElxjbYk3EL0wutvcd7Nmtz8VfPeqWhzrJWqQsZtN3
bXFhjnXL4/Jy68ydtLe3n3XPxf8oDb7cu2OEfA7Rl+8zfEPBCDgAALBBn7wTXVYmH8Qx9WJX4pg8
M8jVQ17u9OO3Too2KfJAzp9b5DU7Z94TqlKJi8jVXT3pBvnwjR++SshMKxFt0idvy9+fIZ31w6+4
yIM4Zs0NlS1pKYVQq5bFijZpw6qEs4nykHT2/Re58xzR27XfEE9Z42cLoysq2kw55VqKCstXLY2V
NV4+yfeiD+K4+QH5HKLYE3k7f08XUCwCDgAAbFBqUvGGVfIyltfeGuKku2i9Z43Wfsad8pHAm39I
josuEG3VJwvknWcvH8dx117MQRzT5oTIhm8YjeVteTr6X1vSTQdx3PzAxew8+/g7jr5aXgJ209rk
nMxS0SaVl4tP342WNfYb5tWpm15cPKblWpLiCjeuThJt1ZpPz+Rk1slJpZDOdHqINQ0Z7WM6fOPT
hdECSkbAAQCAbfrygxjpom7tlqpBHLdctEEcE6YHyoZvVFRULPtfGx2+UePUsbxtP5+VNd5w90Ub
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
pGu8Igb4iYztB5LO9+5RG3qOuU+zff5Dy3al+054/NZHX7xHm/f6c9Wxi8E/KECfs2vd6k8TReiA
PsNHjXn1VZE+96tdGULfY8xbC6aGRm1f8faGyKRCofeK6KDTSEdafbdHF9w7Qx+14puVB46n5wld
aE9fvUmCmRf1+3MPZsx4bProku0vL9pf3XlWB4ya9Og403tYuGvZ52/ob320f/InL22oig/yMqSn
TOPf+4X3753in77zp9XvHiqNuGz0lMcf9BKvz/0ivvrsRi28ut93Y/SK1xY8GVWq1+bUN0tXbRgw
8j79rjce+nxbnk6fl27of/1H74+JyIte88WmA+mewyeNfHTBPfq5C97ckys0htHz7lkw2TVy8y8v
b0/x6jnwvhdGSpFQtDCLV/8pH71/ZWh61HrpNydKOVf3QQNCA76pCji8zr/T8z7J9Z6Rar2mzLs1
4fD+b98+oh966c3jZr2Slz7rpaMmp+qNPpCqp+6ZF4Mit//+7mu7e08eP+XBO0qS/vPExqoUo4F7
K8x92gEFqKyskPowRUUFwsLK9K7S6aUVdqRz0kn9ZyvsSIoDnCp0VtiRdMYvXfw5t6PffixIiM1+
5aP+7l7NqVyVm1My7/b9R/fX02utqKjqS1vhEalUVSc2UhZgnRM+Y3FxsdHi9eqk18hoLK559ooS
xb3X7Xh2Qe+ho5s5NmrNp2fef/l4vZ1J6WUqscpnVoqfqgNQi+9IrzfYCTsr7MjJSefg4HBuRx+/
fTzqaOa8BT2bFxdmpBU/PWffqWP1JE1Sxlqhq7DGwcHOrlJUWmFHFeVVEUNhoRUODlWvRVFxYVlZ
1VyS44cL7pi045WP+nXq1rTViGqUl1e++czRBoooS0eG4mKrHBxKjNZ4maoODkarHBw8/j1zKBL/
d+++mXeH3vJQx+bFhds3pb793LGM1HqSJhcXvcreGn/QpaxQrdZYYUc4R3kBh8Y/fEp/V2PUpvWx
ReniwLbjY24eOnCg/5Efkxo7ldEHT7h1oPfp3+bOXb6tKsr/fc1P8R8tnX7HzO6b5h/IjYqKzBvY
a4Cv18YMEdI9QpO+85A6Ijw8VH8gVx80KFydtj2qoVIfxuh3X1r5bdWgiYxPnv089PN7pX19umdT
TElZzLqP56z7Z7NvNnmNuuXrV/tMCd+wa0ehoUNoqEhe8/bKN/f8fQT8seYxhvtFeJYeWLby5Y/j
/+7b1jvrJC9l13b18LtKRV78ri01QxIcuviPNI4zLZNZli49wPRCkZcbuefIpr+fK6eBMydN6JCz
/vHXazreYt2RA68+Gpuf8wAAEABJREFU9sLM8YN+WrLp76sdhTsXffzPaJTzPfa4JS/VDISRnuSg
2XeNjDAemT9Xio2q9iLlUC98fueMW7t/e2hHQoeBs0f5JaxdeNv86kDqm12bbnlw+YNhwhyaoAnS
b07f9eCcZX+/1t9s+vtb+upv1b/TXcbzPMnnk7Dx81mvHahKi9YdSXz/6ReGDIzwPLqt7rUfjVkP
pHDn2wseWlf11K3Zka79/M6B48K9t+xI1DZwb3f8M67EjKcdACxA6lPNvmLb1FtCpswO1hvUZv5U
YUHZ2i/ivloSm5fDLHSLKzVWzr97/yWjvG66r2MDZVBM7dme8cmCk5EHcgQsb8em1JtGb5t1T9jY
Kf5qjbkxh5QSrv74zJpP4wrzuSRrcdkZJXdd/eeV0wKkl8nH38n8H9y4OuHLxacTTlt83AQkXyyK
2fl72sy5YSPGtjP/p/LzSl984NCebaw91BYpbhUVh8D+Q3sbSg/8dKQqbsiLW78jzujVfUL/xi82
afxDh0s5xaH9kf90VktOR22LLQ3s2T3UU5Skx+86XerdIzxA7xQ6NMiQEbVmbYzRPzTC38kQEt5L
Xxq5J77q8rrGQa93Onf7d6eno3bG/t1/LsmI2Xo4x9Chey+vqvxI4xk6/bF71v74zuGDVQud7Fgw
NFDrGuCv04iy3NPJMcJvxrw7n585oFetKbUl6cnSnex96y1vPTZ6dLjBUivA6P2G9/fTnt6/Ys8/
80dK0ndtiTF6SU/UP2F2bvymPekNd7ONtR67FD+N7qlO27F92+m//zBLz8amPTna8D5dvBy9w8Mj
DDkHt8f8c7ApijkcFWPe8D1Nh/DR4bqEPbt2mSRZDe5UnO9JPo+c49Ldq3nAJTkxh9ONeq8Aedlz
h78fyJZaD2SPyQPJjd926J/flJ5y4HShwd/XS9vwvXU497ONPu0AYCEFeWWfvXPqhhG/f7zgpNTd
amzj0i8WRc8Y8fvS10+SbljTX1vS50756+k5eyMPNj7RY8+2tLuv+fOJm/eQblhTeorxrWeP3TBy
mxT/lTS2EG9ebumn75yaOXLb8vdiSDes6cevE2eO2vb6U4eTzjRyjb28vPLnNYk3jtr62pNHSTes
SUren7/3wC3j/9j6U0plY3OZMtONS16Nun7o76QbbZbSRnBo/EZPDjXkSh3C5OpzrqKYzbsjZ04d
NC488KeUmAZPw7Qag0GU5mUU1eqHlubmlQp/nZfWQWSkHzicLq4N6x3ip+3plRu14eBhXWTJpOHh
XpEdQr2N8Z9GVZ3leQ29de2CgX9PBTNGzZ/21sqMmt+Tm/fv7y1Nl36tXq3VVFVqmDDvnheGFm79
afvWL1Ji0nOM/kMfvbu70FZdFss7vG7u3IxHH5g04/E7ZzxeGL1918pVv6/ZEp+XcfTluQsTH5h6
x43Tx9w4Pe34/vWrflu57mhMy3Z5NU4GvVoEjFy+eWTdb+QY/l7vr1SUFOY2stNSY17Gucde9SRr
hfe4O7eMu7POVsYMKafR63XCWJhbayESY3purrHUnBpB1b9ZevlyjfV/67w7Pe+TXO9ujKXS/fn3
oVX910FrMj3z7wdirPVAqu5Z7Qcie+qqf1X1i97wva3vZwHgIigsKJc6Wl8tOd2xm6FbH7fqJTnc
PL2r1rDMSi85diD76L6so/tyog7nlDbWc4Pl7Pw9Xbr5Bjp27ePevZ+b9Ep1CNerVHalJeWnIvOO
7ss+ujfryL5sFoK9iDLTjO/8X+SHr52I6OXatXrNlK593Fz0/w6Pki41r/nkzKplZ8g1LpaKisqf
vkmSbu07OXfv6151uOvjFtjBWVQPTzt+KOeY9FGSbvuzC1iI8OKJO1Xw/H0HDW4OXfv+fbgL71ln
aZvUpKKvl8b+8HX8/7N3N3BRlQn//y9gzgwzNEPAgAIKChqwqamr2Eqa+qdN113bNMtWvTNrdfNX
W91p9cseXtvTr7L+6W23tm1Z/rTNzbTNXVcrbi0Nu0USErphSkZ5VhhQZnSGeQB+ZwAVTPGJM3bk
845XL2HOzHUerrnOub7nnOt43TzAq0dTWcBhTBk5OUUSupTFH765uOMLI9LH9M+2WrpqdNweuW8s
xUfJvUvR3rnVGeKjJLmn6nDLb/RV7imvnTlozIihIs5r/aS8okrKqZJmjB80xmwWVV+0DcBh37fp
4fuy2zu8HnuR/Ef/L5LJaDKeGtZBMsv7LbfX7Wm/oaZi06qHn/+urVDz+GHiVIfZZ8v98vHZXz6u
jUqfmD51Subil5PMreODeqq+e+sx+UefNHrYrbfceOdT89N0S+55v7w7j1A8Ln/WUJn3wrKczmNY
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
AAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHrqCziMKaP/9PZz2Tlvf//t
2588mGQUqqftd+OanSu3LEpRZFmMKU/83b+uzvyT8/Qjg2Myn33p+/+a96s4jVCY+eZ52TkvvTTe
5P8lKmnGg3fcNTpKez7v9C/Fyty3b0w6r6kvJ2W3ZtdFp0z6MGel/KXQnnvG9OlPvlSw86FbL2Kj
/3jDqWfrAAAAALiCKd6n7WbaqMw/TLszpWHjyjU7DtpsB6odQv08DVZLme2A0y0U4Chb9/zrOUbJ
/29t+Ji5M+7sX/be81ty2lac22492JgkAsRdZyuyGKwOr39ejEmTbxtnEns27qrziCuIolvzUnTT
jF2xGw4AAACAyqkt4BCG6DiD++CW997/svhK6V15qvKfuTdfKMVlzf3O2vZPbW/zdK9w2ItyC7Oq
fCcmMAUs4HDkbrx3triyKbw1L95PdsYAAAAAoFuoKeAwjrjjw3duSvb/c8amPTOEu+zVe17J6v+H
D5/svXNljpiYMSY13HTgi3vuWbvT0TvzwRmPTExJNkvCbsv/dNPTy3YVn7jYwzwi80+LJo1NDXcf
sGSt/3xH/xkv33zo6Tve+LjK5y9iRUbl8y8u2HSoLT8x3/y/Pnmu787HXnx8u93/u/asn6xNmbR2
zRTdpg07okZPzUiI1nkr9sLMR2sAABAASURBVGW/+vyGf1lc7QXL771vxiNTkpLNBv97cws3rtqw
rsCl7XfjO2tmmDctvX2JpfWT9KlTpi3+Q/rQeINOOCv2ZL/4/Iasg215hCZ+9LgH5t6YOSTWpHPW
Fpfv3PX5Wyvzrd2Q9Ui6fulPLMqcnJFgclfvWLX2mfctNs+pNbb4wcwxKWaTzlt7wLL6lTXvnfns
vSnz2SdWZBz68ybnqJsHyfMv7NU7Plr3zMrvKj1tK3PeJ88lySvzaVvG+nempemEmPvEN3PlV7z5
S5fMete/HObBNy58dFJme1nWnZ98vvz9/MoTMxk/fuojs9LHDjG7Ky0fLFm1fHtXs/Hq2obM6cPS
4g32rX++/ak9teZr5yyadteIhGiTcNvKslatffp9q+PU9OWPPZWXNitz8ohYXZV189oNyz9tSJsy
Zd70YUP7S/bWTflx26Y09v3V3MypI1KGts9k2c71G19d3766Om1NY8oTax6aavt8uSVhxpSUZJNk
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
AAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAA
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
AAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAA
ANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1
CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIO
AAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAA
AAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAA
AKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDq
EXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQc
AAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAA
AAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAA
AFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADV
I+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4
AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAA
AAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAA
AKgeAQcAAAAAAFC9/wcAAP//8kwxMAAAAAZJREFUAwBK6EzAIpKQlgAAAABJRU5ErkJggg==
```

## File: `reference/390x844-demo.png`
SHA-256: `0ab9da8585264c50bbd664c7f8290fddfd4477407e1c726a05c88dafb5a4bfe0`

```base64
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
```

## File: `reference/README.md`
SHA-256: `44e9ee9e848f85b4a22c3f826d5a3f5a51fcb54000072a34e40646896298b764`

```markdown
# Inside the Synth — screenshot references

Headless Chromium 159.0.8154.6 on Linux; device scale 1, en-US, light color scheme.

- `1440x900-hero.png`: desktop opening.
- `1440x900-scene.png`: desktop plate 03 at 62% progress.
- `390x844-demo.png`: mobile activity with its second comparison selected.
```
