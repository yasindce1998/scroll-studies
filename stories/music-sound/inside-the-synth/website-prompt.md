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
SHA-256: `eb83acca47a446d82af7072ed5911de263f74dd42157ee80c15d370f8cf1538c`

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
SHA-256: `d413556880a37643e43235b4d2eadf76cda52e918794d902a95d654f3e7c4505`

```json
{
  "name": "scroll-studies-inside-the-synth",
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
SHA-256: `5f692eb7d7c810350889e1439072fac6c8143549056d9507efe69a224be2ac0a`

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
SHA-256: `40e6e47dccc4eeeed7931707772f345ea548498c4934a8b774d4d805106852d0`

```base64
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
PQIOAAAAAADg9Ag4AAAAAACA0yPgAAAAAAAATo+AAwAAAAAAOD0CDgAAAAAA4PQIOAAAAAAAgNMj
4AAAAAAAAE6PgAMAAAAAADg9Ag4AAAAAAOD0CDgAAAAAAIDTI+AAAAAAAABOj4ADAAAAAAA4PQIO
AAAAAADg9Ag4AAAAAACA0yPgAAAAAAAATo+AAwAAAAAAOD0CDgAAAAAA4PQIOAAAAAAAgNMj4AAA
AAAAAE6PgAMAAAAAADg9Ag4AAAAAAOD0CDgAAAAAAIDTI+AAAAAAAABOj4ADAAAAAAA4PQIOAAAA
AADg9Ag4AAAAAACA0yPgAAAAAAAATo+AAwAAAAAAOD0CDgAAAAAA4PQIOAAAAAAAgNMj4AAAAAAA
AE6PgAMAAAAAADg9Ag4AAAAAAOD0CDgAAAAAAIDTI+AAAAAAAABOj4ADAAAAAAA4PQIOAAAAAADg
9Ag4AAAAAACA0yPgAAAAAAAATo+AAwAAAAAAOD0CDgAAAAAA4PQIOAAAAAAAgNMj4AAAAAAAAE6P
gAMAAAAAADg9Ag4AAAAAAOD0CDgAAAAAAIDTI+AAAAAAAABOj4ADAAAAAAA4PQIOAAAAAADg9Ag4
AAAAAACA0yPgAAAAAAAATo+AAwAAAAAAOD0CDgAAAAAA4PQIOAAAAAAAgNMj4AAAAAAAAE6PgAMA
AAAAADg9Ag4AAAAAAOD0CDgAAAAAAIDTI+AAAAAAAABOj4ADAAAAAAA4PQIOAAAAAADg9Ag4AAAA
AACA0yPgAAAAAAAATo+AAwAAAAAAOD0CDgAAAAAA4PQIOAAAAAAAgNMj4AAAAAAAAE6PgAMAAAAA
ADg9Ag4AAAAAAOD0CDgAAAAAAIDTI+AAAAAAAABOj4ADAAAAAAA4PQIOAAAAAADg9Ag4AAAAAACA
0yPgAAAAAAAATo+AAwAAAAAAOD0CDgAAAAAA4PQIOAAAAAAAgNMj4AAAAAAAAE6PgAMAAAAAADg9
Ag4AAAAAAOD0CDgAAAAAAIDTI+AAAAAAAABOj4ADAAAAAAA4PQIOAAAAAADg9Ag4AAAAAACA0yPg
AAAAAAAATo+AAwAAAAAAOD0CDgAAAAAA4PQIOAAAAAAAgNMj4AAAAAAAAE6PgAMAAAAAADg9Ag4A
AAAAAOD0CDgAAAAAAIDTI+AAAAAAAABOj4ADAAAAAAA4PQIOAAAAAADg9Ag4AAAAAACA01MJ51Gb
ve2tu1Zl95t497+TfEVd9vdfP/NpxeB7rrhqhNeR76Z+/+qqjfuqREDYhBvOmTnYq/lW1buWPfPQ
TnHWrLvnRnkIe1WnbvrohY17CoVvv/4X3z6+r/GY76599aHN2erIK186b4ix3QctTf3o/lXVl1xw
4yTfE17HUrLioU+/3yfCLv/L7dPd1j70xff76gPPv/juK4LFgbUv3r25Ysy5d9/Ry1CZ+dVd89eq
+9/+5KTopgaoyV628vuv9qUVCn10WNLZQ2eeHe5x9GhNR2g5fPOh1Ee+ri3Yv+jtdWu3lVYL4Ttm
ys3/6OurESdjqUhZuHbR4szMQosqeuCNj4yP8xInV1uQueKDtSu2FZnU+rjB8RMuGZEU1vxSrKvY
uvbjt3c23eHefS+5Y1xSoLy8Ln/x/Gfezov7xxU3TjLUtn28lsIF93+xNMNzxD1/uWyENuODT15c
Zrjs2QtHBB593kvkIdWegdFhY64YPaGfQQAAAAAAeihnGsGh9gmOChDV2Xn5lXKvKntXhVAHxIVp
m75nKVzx6pK1+6rq1G51hdlLX1iypaBOKK408/sX1u0p84zrZ6jYtf2zD1Mr2n63Mm/NB9uya0UH
1eWv2ZkmIicM8m3PtfO35ZUU5qdk17fnyhVbV7732p404Z80JipMFCUvy6uwHPmGxivq7EETJobp
5deeQSOmD50wWK/+41Es+u9PS5vSDY1vqF4UlFac6hHVZuz8/tN92erw0dP7j+hnPHWKZClc+9rC
H3+vMPTrPbifZ8mu1OTsmqOHyk757IXtaYX1KnW9ad/Oj17bmW8R7VCVsiy74rjXVHvqRVXBvn3f
P7ZoxQEHvCQAAAAAAN2DM43gEF766HhPsaaooKCub2BFRrZFBASH+TQ9hOqMlI376vXDz7n7jljT
4u9e+DB77baKpLN91UJJFftSUgpF2OVT507XrH38i++37ksriB8S2PzNuuxlK5dmG6ICSjMrO3LQ
yry1ywsNY0ZHn3rEh5tQaz0KDu7Z5Vag8fSoqjrV9etMGUUlwnPwNdOPDnKprFMfHYuhjZ40Orpf
Sv7G7LSw+MmXDwr6Y4xGxa7NGzOEfviUO+5oGrhRW1pZd6rhGDJE8FALj5jeU6+Jb9cYicrStAP1
InrEZfcMC2v6uTXVFm3zHS7ZmpJW5RZ3w1/mTlRtfeHzz37fuTGj/8z4Ux/StCtlT1lU4J8u9514
zt3XGDM+/f6thfkbt5WOjglQ9iUBAAAAAOgmnKsGhzasn1FVW5GWXVVdVpRdJvTxQUFN3e+66uzS
EuHm28/ooVH5xgQbRH1+qknp8/V1puxSk9D4elUmbyz1CNCKqtLsspahBzu//8EUdckZQwLdOnJM
GSjsTC4LGD3Jv13TZwL8w9R5a37MFmH+7QhvVPowo15UbX3h+/c+SE4rqFN7nTLPqinYWigfY/Sk
yOZpKWqj1ynvmNrHGOYjTGs2LtravmjHyxgV5iYy1r35+K8rNhZWC62H5o+fvk8+a4aoaC+1xjOs
KS2pzC44ZY4jVKFhUZo8mV8c/xnXeEWPCPMVoiS1adINAAAAAKBHcq6AQ6WPDg5SW/L3VVRk55XU
uoX1C2jufleXVcnOrYeXm+z1qzxV8sK6sirFe7O1TXGGqvbAzh8/3Z5RKYOMGlNzj95SsvWDzdlh
A2dOMnaszIelJHlxtug38I8KFKeg0hjiwkRBTo1vb6NHO4YiGEZMuu6GPlHq0uSFy1+96aM3v886
VZvUVVfVN7WzV7uH9lhK1ry2aKM6sk9oxcYPNqYUVCS/Ne+9k/8gTcCEO86ZPEhfvWvP9//94j93
/frHfKL66soaoXbzUDeFRCovrUpeUlZz6kk/XsEjBnnlL0s/0XwWlVrb9LzU1jNHBQAAAAB6Kidb
RUUdGBbmI0oy8rJ3FZnUxrhoz+bLPXxkZ1hUV9bLznBdVV11U/dYo/j0G7WPVh7eY/CUB9+YPsRH
XqD1ODJ9ozZjz4pdVR7q0o1fbd6YXS+qSjcuTG1P8YjqjD1rMzwHTw9vb/VLtT5sRGxcv9jBVnNB
NOLYsKNlFIk2+uyz7vj4hvseGBrnU7Xnq7Ubs0/ex1d5eLo1jVWpbG8UUN302OujZ4y7bG5/38Kd
33+6M3lXdn7ZKW6lDuw1899XP/nOxZdNNIqMPT9+lXmkmombh5dWxhDVtU0VRuoqa46EVlr54I4T
5qjbXKjxDJsUachO3Zpz/NIkdbU1R14Sbk41IwsAAAAA0AHOtkyslzEuTFOXnb5xV4Xw8Q8LbO6x
qjx89AZRX7KvolrUVWQXyd6yIdrQnsEU1dl5Gal5+e3qz6s8Ajw9hKUgu6rWUpmdU9W0PIdXU5RQ
J3vQtaJk254VC/ekNfXtTXuW7ys49XSNyrSFqRXR/UdEa0W7+Y6ZdPMjU8e0uYnay0uvFtVlpmoZ
qVRWlVTKnryheXxHdUHJkdKb2qDBQ6cO14taU37ZyauTuvnGG6VlyMIAABAASURBVFTCkrEm+2j9
VMupWqaysk5GEgUWde+hF4zRF6zZvDHHLaj3SRvfUplf0DS1R20MHnzBwGi1qCg01R25n/oA+bgq
srNrakVVflMJV0/fQHmJSuUjW77eJFtePqjCioqmSMtqkIlHdN/BYVVpu6rEccZ71ORvzC6RTdfb
aP8yOgAAAACA7snpTml7hvUzqLbl7ykTHoPCg/6of+kRnzS6974f1yx5qyygNjW7zjNywghj29P+
Fbu2Lfggs+kStWfc2YOSjiYjlSmfzPv4d9HnH3NunHTqURS+8fFRngf3fLXwrW2qjF31qn6xcQGq
Iz99/P3fjG/+ORsf+uSzA2FXPjM96VRFQ2uz09fsEnE3xAZphF18/PuGue3ZterVh9J9y7Izq0TY
iOAjFTTqStb88ur39VEjwoJERcoak1AHBfk0D+6oyVi2eeuuvOwqUZeduvTTqqgRA8f0k62p8h00
dERo9to1vzxTsK9vYGVGQfhl/x4dfeI6ox7RshH2bPxh4XtlsYGVqqY1XT2DB8d7nuwOV2Yvun9J
ZkBUn3jP6tT0tFrhG2A8UoZDFTZpYNzi5Xvenv/WcpG9y6LqPXRM76YoxxAdFe25L/mHeS/ua3p+
TUKfNNjq+ZVhSdIY/0X78o/JYyp2bf7sIVPKrlLhGTnmmJsAAAAAAHoQZxvBIXvg8cHNUYRvP399
y8VewVP+feHFE43VBwpFv4FXPjl1hHVVi7qcg2sXbl8htx+2J7dvjdXjCOx9yc0D43yq0nZVePTu
f9kN/e3IJmqyl+3M9Imd0O+Ui5SciiZgxDXjRvTWmPZlZxZqwsaMu3hi8JGefFNaMbqfW8GanSuW
59XF97n439MnNDeLpTJz8bYVy2VSIERV/saFm1dsNR0d+mCMuuCRCy6bHmsoTN+4Jr8u0Gg4eSpg
7DXjjokjertlLN+59vdK31BPUXVw6eKik9Xg8Aoec35v38qsjQt3Jhd6Jp1/ztxroprHVqjDkq57
ZMqEfnXZB+rCzpp4x7+bl1lpavkZN/SP87Fk78oukOnG5ZOm9j5m2IvKd3DfuD/lKvJ5T95VKlOY
Gf+aNCKMGSoAAAAA0GO5lJRReLErlGZ+dv+ikukXz53hy7ACAAAAAADsxDntrlFbWxc2ffzoSaQb
AACFjRw0VQAAANjNz9/405LPhfMg4Oga6sBeE2YIAAAAAACgCKerwQEAAAAAAHAsAg4AAAAAAOD0
CDgAAAAAAIDTI+AAAAAAAABOj4ADAAAAAAA4PQIOAAAAAADg9Ag4AAAAAACA0yPgAAAAAAAATo+A
AwAAAAAAOD0CDgAAAAAA4PQIOAAAAAAAgNMj4AAAAAAAAE6PgAMAAAAAADg9Ag4AAAAAAOD0VAJw
Wi89+843XywQNvnpt8/0Bp3ortat3nTP7f8nbHLDP/7612suFgAAAABwOmEEBwAAAAAAcHoEHAAA
AAAAwOn1nCkqqXv3X3f5HcJW3j6GH5d8IgAAAAAAgBNiBAcAAAAAAHB6BBwAAAAAAMDpEXAAAAAA
AACnR8ABAAAAAACcHgEHAAAAAABwegQcAAAAAADA6RFwAAAAAAAAp6cSAAAAJxYV2cvFxaWxsVEo
x0W4uKlUdXW1QlGurm4uLqK+vl4oSqVS19fXKd4CKpWqVvkWcJVPFi2gfAu4qeob6pVtAUmtUjtV
CzQ0NjYIRdECarWmttYiFHWkBVzle1Yoys1N1dggm4AW6NYtYDJXlJQUitMYAQcAADiFouICi6VG
KEd2mIMCQ3PzsoSivA0+MuMoLSsWigoJDi8uKVS6BVTBQWGKt4BB76NycytxQAuUlBbV1BwWypFd
BXlYxVtAr/OWvYWSUoU/3wcHhZaVlR6uqRbKka/VsNBIB7SAQaPRFivdw5Fv2IqK0urDiraAi2t4
WLTiLaDTGbQa9+KSAqGooMCQiory6sNVQjkyiIkIj1G8Bby89B7unkXF+UJRgQHBZrOpqrpSKMdF
iMjIXsq3gKfO09OrsEjhFgjwD66qMldWmYWioiPjFGwBxaM9p0PAAQAATkaetZYnl5Tt3jc2nQht
VPaYUl19nZsDDuuIFmhwTAvIM5YuLkLxw8p7q3gLuLnVO+Y1UOvm5uaAFmisrVO4BWTAIRzRAnV1
MjxyzGugVukWcG0UjmiBWrVK7ZAWqFO4BWTAIRqVf8PKfKdBU+8ULdBM8WPKjE/eWwe0QL3i74Jm
jjjmaYsaHAAAAAAAwOkRcAAAAAAAAKfHFBU4sdvu+pvcBAAAAADgtMcIDgAAAAAA4PQIOAAAAAAA
gNMj4AAAAAAAAE6PgAMAAAAAADg9Ag4AAAAAAOD0WEWlOyosKN65Y09ebn5uTkFuTn5utvwiX6vV
+gX4+vsb/fx9AwL9+w/oM3TEAHd3reh0B9IPZqQfSt2TfiA9o7S0ouZwzeHqGkn+azZXyit4enm4
u7t7eLh7eLp7ennqDV4+3gYfXx+jr8HHx9s/wC8sLDg4NFD0XOVlFSUlZeYKs3zKQsOCRc9SVlqx
cd2W9PSDFeUms6nSLP+pMJtM5oqKpi+8dJ4Gg97bW2/w0ev1Om9vg1+AcciwpP4D+goAAAAAcBgC
jo6RHfulv64SNpl81rjo2IiTXEHmGsuWrFmxbN2Orbv+/F2LpVb2ITPSD7a9cMQZg+U25ewJfv5G
4Uh7UtKWL127ecM2+cUpr1xVWS23k1/Hw0MbHRMZHhUaFR0eHRuZNKCPr59jH4JDpexKXfLL6p3J
KYUFRYX5xcd8NygkMDQ0MCg4IDI6fMKZoyOjwoSzqa46vOX3HVs27di8acf+fRknuWaluUpuMpI7
5nKDt37EKPlyHTJqzFCj0VsAAAAAgKIIODomI+PQh+98IWzSq3f0iQKOX39e8f23Pydv2y06aOO6
rXJ7+9X/XXjJjCuunu3tYxCKkv32xT+vWLViQ35ugVBUdXVNyu59cmu5JCo2YsjQpCHDBgwdPkBv
0LXnIC89+843XywQNvnpt8/a+VNOQnbjf1m4bMkvKzMzsk5yNdl6LQ349mv/i+kVNXHy6CnnjHeK
pEM+uvnfLdq6eaewT0W5SR5KbvLrxKSESy8778yzxgoAAAAAUAgBRxcrKSn77+OvrlmxUdjBYqn9
4pPv53+/6JLLzrv08vN1Ok9htwP7M996/X923rEOyUw/JLfvv/5Jft07IfaCi6bNvOAc0V1Vmqtf
e+n9Bd//IjpOtq3cPnj787j42Nvvun7gkP6i+5EJlHx03375Y052nlDa7uS9D93334/f/+qq6y6V
WY+Li4sAAAAAAPsQcHQleTb7xWfeLi+rEEqoqqz+8J0vflm47LV3nwoI9BO2KsgrfOWF95YvXSu6
zr696RvXbe22AceyJWtefu6dosISYZ+01PRb5j4w568X/O3vV6jU3eXNKB/XN18smP/dLyaTWTjS
/n0ZD977dFx8jIw5Jpx5BjEHAAAAAHsQcHQNGWo8+ejLjhgfkZuTf+vcB1577ylfXx/RcRnph26/
6d/FRaUCx1NYUPzME6+tW71JKKSxsfGzj79bv3bzw0/cHRMbKbqazG4ef+iFmhqL6CxpqQf+86+n
Rpwx+JEn/6XI4CMAAAAApyeWie0CJcWlN1x1l+Nmf2Qdyrlt7gOnLPP5Z7uS9/792ntIN07kYGb2
tZffpmC60SI9LfO6K26XSUdDQ4PoIvJHv/Hyhw/e+3RnphstNq7bev0Vt8uXrgAAAAAAmxBwdDZT
hfm2v//HEXUN2so4cOiNVz7syC2axib885YHm9d5xZ9lZ+XdOvf+slJl5hP9Wa2lTuYLLz3zjugK
8mV5x03/kQmL6Dqyha/76x3r12wWAAAAANBxBBydqrq65s6bHzpmqVcH+eGbn7dv6cDKF4/+57kq
c4cHfZwmZPoj041OGNvy3dcLbStcag8Zh113xR1bNiWLriZfgXff9sjH738lAAAAAKCDCDg6xp46
iPV19f+6/ZG2C6M62qMPvXj4cE17rinTEPvXAe2pykorbrnh/oL8ItEp/vv4a5s2bhedpbS0/J83
P5ibky+6jXde/2TBvMUCAAAAADqCgKNjGhsbha1ee+n9Tg4R8nML5n338ymvlpdT8PpL7wucwHNP
v5GdlSs60QP3PJGXWyBs1f4UzmKpvefWRwrzi0U38/yTb+xJSRMAAAAA0G4EHJ2nS7qR87459XyH
Lz79obq6XQM9TkPLlqxZvmSN6FxV5urnn35T2Kr9Kdyj/36ue+YIdXX19/3zsZJi6t0CAAAAaC8C
jh7u0MHsLZtPUVth7arfBY6nvKzimSdeEz3U+29/vvy3taK7Kiosue+uJ+rru2xZGQAAAADORSXQ
083/dtGQoUkn+m7GgUP21F9wd9dOmjJmwqTRvv4+Hp4enp6eXl6eXjqPSnN1VVVVdfXh6urqqsrq
A/sP7t6ZKjcZuAjn8fzTb5oqzKInSt27/4O3Pxd2GzZiYN9+8X369Q4OCfD1NfoH+BbkFxcXl+zb
s3/pL6tOGa6d3O7kva++8N5td/1NAAAAAMCpEHB0IwZvva+vj96gKykuLSwotlhqhRKWLl71z3/d
KA9+3O+uW23j8A2j0XvuLVdNPnuczDj+/F2ZccitZXfw0KQLL5kuv6goN+3csWdX8t4Na7fs3dOt
iyysXfX7b7+uFj3UW69+LOwz/byzLr/qwojIsGMuDwzyk1vfxN6zLpyanZX30btf/Pzjb8JW33yx
YOqMSQl94gQAAAAAnBQBR9eTnbdzz5t81tQJer2u7eWrlm/45KNv5ElsYbeN67ZOmTr+uN9K3Zsu
Oi4qNuK5Vx4JCvIXHSRzltHjhsvtbzddUVJStmbVxo1rtmzcuLUbrlD78nPvCoUkDew7bdbk3vGx
vkbvwOAAU4VZPnYZY61dtemnBUtk6CM6V/K23fIlIWzl5ub6wMN3nDVtwimvGRYefP/Dt5997qT7
/vlYOxf0+bPPPvrukSfvEQAAAABwUgQcXcnHaLj7gZvHTxx13O+OmzhSbgvnL3n5uXeqKu3q/+9P
y5xygm9VlHd4CoZWq3nr/WfbDtCwja+vz8zzzpab/HrD2i3Llqz+7ddV3aTc6bbNOxVZOWXSlLHX
3jAnOjai7YV6g05uUdHhg4cm/eP2axYtXPbOG58U5BWKzmJndvP4Mw+MGT+8/dcfNmLgf1968K5b
HrZtUNJvv66+8ZarQkKDBAAAAACcGAFHlxk+ctCDj90lM46TX236rCn9B/SZe/VdleYqYasD6Rkn
+lZFWYXooIGDE+1PN44xcvQQud3xrxtXLF27eNHyTRu2iS41/4dTrz5zcvKZ/b+n/jX4xNVPWkyd
Pklub7768acffiMcb+niVTavnOLi4vLwk3d3KN1oJtvhptuuefGZt4VNPvv4uzvv/bsA0EXke1+l
Ujc0KFn0V61Su7gItVojFOXmpnJzdVP8sLIF1CqNsi2gamoBFwe0gJsbPn6TAAAQAElEQVSrA1rA
9chrQK2uF8pRuakc0QLysK6urg5rASUPK1+rwhGvAZVD3gWyVRVvAXlMF+E0rwEXF1d1UxMo2gIu
rsIBvwlVKke1gOKvAfkCkP86oAXUDvk90PQuUCl+WKFoCzQ01EviNEbA0TUGDun/5PP/1mrb9VKW
p/ofeeKeu259WNgqbV/mib5V0fEimoOHnbrTbhvZIGefO1FuxUWl+9MyRRcxm6uWL7VraVidzuul
Nx6PjYtq/01uvPnKxoYG2ZMXDvbO6/8Ttrr6b385c8pYYZPZl85Yu3rTxnVbRMf9NH/JtXMvMxq9
BYCuID/OBQYEN7Z/Dep2kB9q5WHDQiOFopp7jB4enkJR8hN9QECQ4i0g4xinaQGVOsDfES3gpngL
yHxHhhHu7gqfiZEt4O8nW0Dhtb1kHOWgFtC6uwtFyRZQ+QUq3gLyzjqqBbQKt0Bz396oeAs45DUg
yTeXVihKtoBWqzX6+ApFyaDTYS2g8GGPtIC7j9ItIH8bKnhXK0zlJSWdNzC8GyLg6AK9ekc/89JD
7Uw3mo0cPWTshJGrV2wQNsnPLag0Vx932EVlZYcHhhQVlgoH8/M3yk10kZ8XLK211Ak7PPX8Ax1K
N5r9/dar83ILHFrZdMO6rdlZecImPkbDFVdfJOxw061X2xZwWCy1y5asvvDi6QJAV6itteQX5NTU
HBbKkZ2lsLDojEyFq00bjX6yh19UXCAUFRkRq3gLyA/KEeEOaAEfP3mCsbDI9vXRjisiPKawKO/w
YSULZsl8Rzas4i3g7W3UatwLChWYZ9pWeFh0cUlBdbXtw2n/THbAYqLilG8Bg1H2wRRvgbDQqNLS
oqrqSqEc2QeNiY5XvAUMBh8Pd0/5nhWKkl3Q0rKSqiol19eTffteMX0UbwG9ztvLS5eXr/DahaEh
EeUVZZWVCheP6x2XqHgL6HQGvc6Qm5clFBUSHG4yVZgrOzz+/eTi4/op3gKnM1eBTnfXfX/38Ohw
pHqBfb27/Lzjf9rT6Tp8kmfHtt2iR1u9Yr2wwznnTho4pL+wyW1333DcVWmUYs/cnxtu+qtGoxZ2
kNGezOmETbb+bteKswAAAAB6PEZwdDbZ++0/oK/ouCFD+8uU1+bRoScaqeHt493RU/r79qZ/9/XC
nno6vaGhYeeOPcJWMp6Ye/OVwla+vj5XXX/JW6/aPovk5DZt3C5s4unlce6ss4Tdzpo6wbaBSJs3
7ZBPjTzVIwA4Bb37mLnxV073jQxvGq9oKTQfTDelbCtY9nne9iPnFNV9Qu//MraXxv/zyze8u7F1
yLc6NvSp+UmDtOZvL1/3euvlrr2mRMyeE9y3rz4yQJTsL9+9MffHD3N+T//jChqvv3x9xt8S3drc
g3pzVuXuJfvffblg/9HTja7D/2/sU3NOMXOh5NetN99ekG8R7aEO8/vX18MmBYhjfm7aqgPvvpyX
UtRyoevAB854/mqdZcOuG67NOnSCgxunJL76RkRwRdHTF29e3LrEmWuvG4a+erevZnfqzVccSGl7
6lTvdfatMeeM8I7spfPVCrNs5G1FGxZU/PZ7U7Oo+4Y//3W/RG3FMS0sb3Xhi8P/MV5r2X/o6Zt2
L7dlLTUAALopAo7Ods0Nc4RNVGpVbFzU/n0ZwiYnWofF20cvOu6Fp9/Kzy2cdeHUsPBg0bOk7Ttg
22IfzSafMz4g0E/Y4aK/zPrwnS9ratr34bojTCZzWqqNn2THTxzl5qZAuGBzARdThXnvnv19E3sL
AN2eOsz4j9eHzmyOG2pqSwobNAG6uJFy8zWmFG3P7ugcQNdeVw1+/t/+TUup19SUFLrqevmOldsU
36ev2Lk43Xo+vKkmu7ixvr7RN9xDF24YcfXgEeMOPfpHN968vyxtf33LBFFdeFMuII+Zl1X7x+/c
hrz0WkvHfwHLBCevacyyW/PPHTRn4KvjAp++7k93TznGgeG3v9hvbHjznmxkoQvQJZ6li/Lan7zd
dMKh+XqvGU8PlemGyMp+4aY9pBsAgB6GgKNT9e0Xb08iEB0TYXvAUXX8gMNgsCXgEEcWtpCbfETj
J43sn9S3b//4DlUV6bbsGb4hTT57nLCPu7v2jLHDli9dK5S2btUmYathIwcJJRiN3jqdl9lsywze
zRu3EXAATkCjGnFLYlO6UZj/zoO7v11yNDM29g2cc0uo6PhS4Oq+wdffKtON+t1v/f7gs+WlR8ZN
/OO9YTN7hfztrrzt1qMtDnyX9n9vWA421eBwjZje656nYxN7RfzjlqKUf8mrNaR8tGPuRy3XVQ1/
avRTsz3MG/bc+/e8Q3alyjVrHt/w2MLm4MY1YsqRnxse8o8HClLsPfLxNbVAc7qRlfvO46kLlhxu
+q2qUfW9sNdfBjWeMKTXuJ/9f0PvOMtDFOa+cNNux4UvAAB0FQKOTnXOuROFHXz9fIStTjRFJS4+
+pefhM1SdqXKrfnrhD5x/QYkyBQmPDI0MjI0KCRQOCF7Ag69XjdsxEBht0lTxjoi4LB5forUf0Af
oRA/f6NtAceW35OvuPpiAaB7Uwd4nz1eJ0T1sgd3frGkdbBGaUrB6zfZUPvTNW56xCCD7MnnfPxh
eXON69rs4s/fzh3zdIjv+IgxvYq+SzluR73h0ML97w7yf/5qg+/I4L4BBUqX2zuRhkNL9r/+ls/z
d/vqBgX3Dc87pPwoCdfEOfGTZLpRmPvodTtaR2FY6lK+2PvioqYio8e5kcZ94v8N/dcMmW4Uvfb3
nT+mkG4AAHogAo5ONXL0EGEH2X8WtqquOn7t9xGjhrwmPhBK2LsnTW4tu1qtJiwiJCIiVP4bHhES
FhkaHh4aGGTX9I1OsDt5r7DVsJGDXFxchN2GDh8gHODAfhtX3vX2MYSFhwiFyJwuM8OWotZduHIw
gA7QanWGI/M+CpXoQms0vQZ5aYQo2Zaf1lrSQpRsKEirCBlh0A+MVS1IOdHEwoa8bZVmYdAZPIIN
riK707r0DXkpFSXCN9jgEal3lbtCWf7ek6bLJhYHF2b+3s70RKMZ8+/B/5qtExUl79y+/bvtpBsA
gJ6JgKPzyA5/eESosIO7h+3razQ01h/38ti4qMDggII85VdLrqmxpKdlplt3Sn2MhiHDBgwbMXD4
yMHBod1uiEdjY6PNq6hKsb2UWcJaBgoBgX6FBcVCUSUlZcIm5WUV44bNEl2tpNjh6xMDUEBNTWmF
EAH6gWfpjSnlpXZO0NBq4/zVQtTnpRxuuzZjbUXloUIxwqAN7qvVLDxZ5aSmn19TV1LTqV16jUF7
pGJIg5LrSf7BK8zQt6msaXXKhsr2DIfTCM3wuwf+e45BU1P27e1bv91o1zroAAB0ZwQcnSexf7yw
j7u7u3CAc2dO/vCdL0SnKCut+O3X1XKTX4eEBg0bOWjSlDHDFarvYL+yMrvWtY7tHS0UIoMn5QMO
5w8IKspNBm8bq8YA6By12eW/LKmYNMeQOHfUh+Pyf/nu0LIlpSm2jp5QG7TGpsEKDeYi6xCjpjbP
JIN7N52/SiPECfr5rsGDvHyFMKfk71c+xj8xjabvFN+mgKPQdMgBw0Y0AV7NtVEPtuvg6l5zB88c
b9CI+m3P7HxnVZ3tZbQBAOj2CDg6T++EXsI+ao1aOMAlc2Z9+ekPJ5rD4ji5OfkLvv9FbmHhwdPP
O2v6rCm+fkbRpcrtCzjiFAw4ekVvWLtFKMdUYa6rqxdOrqSkjIAD6Pbqtr28+52wgX8b76FLDJot
t3/LeLJi9ef7v/iwoM3Kqc0Mcz4962Sri2ldNU2DFxssNQ3H9MwtTYMy3DQGteY4Fa5djX29x8yJ
vWqOwbL70AsP5uw3ic6gcQ2SP3d23JwZTXc6bUn2tiKhOI1WdeQR15nbNSzFY9D45pVx3QbNCR+0
cO/vDrhLAAB0EwQcnScw2F/Y5/hlw+ymN+guvey8D9/9UnSR7Ky8t1/7n9zOPnfiP26/1tfX9lqq
dpIpgLBDsHJ1VRUvVlLcI+Z3lJeWi5gIAaB7qy0q/+K6lb8MDJ5zdcTwkd6RAW7CYBg7d/DYq8u+
/fvmYwYRmLPMJW2XVtGqI8Ot5mN2aIGumKv6fXBVy1592udb//lYgSPWMbGmnfTi5EkvWl1UsnLX
iy+X21JRWXnVG986JC6MH9Er+qZbC/75WGmpwxsEAICuQcDReTw97J1golK5Cce45LLzvvxsXucP
4jjG4p+Wr135+w3/+Ov5F01TpFpnR9kzgkM+O66urkIhWnfb660cV6mtBTi6ldJSu4bYAOhMpdvz
Xr+jqaqROkw/6eqY2ReGxBl8Zj8Qs+bifdtbx1NULPjXhnc3to5EUMeGPjU/aVDLr8CjZSxcNVpX
tYxO2hxfXnLkAPUWS5sUxFSTXdxYr3KLDJdXd4ub0//2rN8ffNvk6KDBUmjOO/r7qcGcXb7mu8wF
Cys7/EPbt4aupaJOtolOqI60wCkHcdRue2brY2+bfNP1cU+HRM5JvGrlhheXUIYDANAzKdYfwylp
tfZ2WV3dHPV86Q26x/57v+gGzObK559+8/Yb/y26QoUdIziUrZDioXS9lZLinhBwlJWWCwDOpjbb
tPjxHf/8e+pBuRPu2ze2A3/LamtqjwSbrjq99SRNrTpY3xT6m02WtsMRDnyX9u+/pFwz6bepE9e/
9mu1DEwGzY0/p6+jP+3UrHl8wzVT1xzZ1t1y3e4vbEg3mpx8ImGD5UgCYi6qaBrz0lR+tT2Pqzpl
W9OdOfRj6kcr5c10M+/qNdzeEaUAAHRTBBydR+thd8Dh4sDna8SoQa+89YSHh8IDB2yzZXPyvXc+
1tDQ2evYme04yeeuaNO5K/1EmE3dY6C0feysAgugC1myKw8Wyr+FKt8O/XqrqE7LrhXCzbevpu1K
6WqDR1BT8dGagyk1x51vUZtd/t2DyQv2C2Hwn32DMahDE126iKWmofmx/OnONv31t1iOxh+1hZVH
aqZ69B3v5SXazXL4l2dTN8pfok0TVYxGZ2gQAAA6ioCj8zQ2NorubdDQ/u99+mJi/wTRDaxZsfG/
j70qOpfGjjKuNTVKzmmurVV4/LCnp4dwfvX1Tl8nFTgNuHodrxawxt8r2HBkxdYO1fu0WPZvq5S/
XoNHhsS1GXfgOzI4MUAezbQ95cTLghSVfv5Kdp687Vlxk/o6wQceS1HlkaEZmmB923vr6hveVFXU
nGU5OsiwqHzZwqa0N3J6xPAw0X61KXnvvlwkD9I0UWU8k5QBAD0QAYdTcXxViojIsDfef/rmf17r
7t71QzkWzl8iYw7RifQGnbCVskMkqqqqhaK8jd4CADqBv/6q98948oHgvm3yiKARoXe8GB+nFZb9
BSlZHRqd15C28NA22Z0PD73+ruZjusqj3XRLiG9TIc9Da/af7Gj5Kw8s2FYvtD6zr/bv/oM4arNK
1myrFVrDzLsjBv7RekFTYq6/UP5tqtm9qqzkaJDesPvz1GVZQgSE/eP/wlvbO5gGwQAAEABJREFU
WaPqe2Hv2/9pCDjhI23Y/92ezzfUNk9UGcNEFQBAj0N+j2O5urpeetn5Z50zYcEPi+d/90tBflcu
KPfhu1+MmTBCdBa9wfYlSBsbG2stdWqNMu+pqkqFAw4fI6urAugkGn/DiKsHyu3ICiluvuEeuubM
vLDoo8cPbe/giq21KXmvP+gT/GJE3OyBr87ub65w0zVNThGW3ekvPl6Qf/LBc6bKZW/lzHwjIvis
mJkfFr27vbNnPh5DMzLuqflRzXfZxcVFpVLX1gaKGsv2t7e/ttBSazn8y8v7x7zRZ9DIPs8vj8nL
qrX8saZMya+pH/9qaRmrUptd/NqD6RFvxMaN7/fquvi8/U1jCHXhOl+tqFy7/7uT3ANT5YJn9o/5
tE9ir+jrby3a/VgxK6oAAHoSRnDg+Hz9jFddd+m3C99//Nn7R5wxWHSRPSlpmzZuF51Fb+jAdOY/
q6ysEgpR8FDNfLwNAgA6QVH5R7dv/fzb/N37azThusheHpoK8+6V2d8+tumGWZu/2GjD/LuGQwt3
//Py5AUry/IqhM5QX7K/ZPWH2/95xb412ae+cf6GzAUbmgZxnDO3Owzi0Ab3km3StEXEeoVEapq+
TvSO+KNcaOXGzHtnbXzn1wqz9sg1w7WWwrJf/rP2httz9lsHQ6Wr9v1z1sbXvi3Kq1E3H9NXVO/+
NeOrLyoLT5pZVG4/9PqHTWNBIuf0+dt4O2ZmAgDQ/TCCA6cwfuIouVVVVq9ft3n96k3r12wu7dyV
LH5Z+NuwEQNFpzDYMUVFKigo9DEqkyMoPnCGKSoAOk3p9oJ3txec/Dq1e3KeOFeTkbnv2MvTc+7s
n3OcY27MeXFjzgkPZ6n84rwlXwhhNPq5uVovqW6q/OKKpm/9Sd3v966cfK+wR2128WOjf3ns1Fds
2P74msmPW12kUqkjwqMPZPypBbJLv7hp3Rfi1CrTS7+7d/N31g/B6OOnUjV9uqtNybqlf9Zx70zK
s79Pe1YAANDzEHCgXTy9PM6cMlZu8utdyXv37zuQeSDrQPrBjAOHCguKhSNt/n2H6Cx6vV0BR1pq
RnxCL6GE9LRMoSitVuPhoa2urhEdN2Ro0lV/+4voBoJDAgQAAAAAHA8BBzqsX1KC3Fp2K83VBw5k
FheVVpSbTBXm4sKSfanpsqtvMpmFEmSAkp2VGxYeIhxPp/dycXGxeb0bBVMJGSEJpem9DdXVhaLj
yitMQ4YlCQAAAADoxgg4YC8vnUf/pD5/vry8rKIgvyh5R8pXn86XCYWww+aN2zsn4HB1dQ2PCD10
sB2zuo9n+5adQgkpu1IPH7ZlqMXJ9YqLKsizJeCQwU1DQ4NsHAEAAAAA3RU9FjiKt4+hd0LshRdP
/+KHt15847Ho2Ehhq8wMGxMHGwwY1FfYak9KmiITdlYsWy8cYPhIG4vFNjY2bt2sTHYDAAAAAA5C
wIHOMHT4gOdefsjXzyhsYlZotkt79B9oe8AhLVuyRtjt10UrhAPYsxrO0sWrBAAAAAB0YwQc6CSB
wQG33nm9sElV9WHRWQYN6SfssOCHxTaX8Gi2aeN22yaSnFJUdLh8FoRNli9dU1/fIAAAAACguyLg
QOcZMnyAsIm5ovNGcIRHhBq89cJWGekHf/t1tbDDO298Ihxm5BlDhE1MFeaf5v8qukJ11eGdyXsE
AAAAAJwUAQc6j9Ho7WM0iI6rr68XncjOFUM+fPdLmwdxbNmcvDt5r3CYEaNsn6XyxssfVZSbRCeS
qcr7b38+e8a1P81fKgAAAADgpFhFBeK1Fz+46NLpQSGBwsHycwvKSitExxl9fUQnmjRl7PKla4Wt
MtIPfvXZvEsvP190UHV1zavPvyccacy4EX7+xuKiUtFxJpP53Tc//ee/bhSOV1JS9vnH38//flFV
ZbUA0NXc3NwMep86z1qhHDdXlZubq9HoJxTl6eHl4qL8YVVuKoPBp65O2RZwc3V1U/yuerh7yeMq
3wIqlXwNeHh4CuW4urg54q56uHu6uakUP6xapdbrvd3dPYRyXF3kfw5pAZUjWkDd1AJad3ehHPlu
dXVxUfyuums91GqNA1pAo9cZtFqtUI6LbAMXofhd1Wo8NBpHtYA8slCObAEhHNEC7hqNVvHDymPq
dHq1Ri2UpuBdrak5XFVVKU5jBBwQX3zy/Zef/jBm/IgLLp4+YtQg4TAb128VNpF9ctGJJk4e7evr
I/vYwlavvvC+0ehz9rkT23+TWkvdv25/ZN/edOFIao3qymsveeG/bwmbfP/1T2ERwZde1uHspv0K
8go/+ejbhfN+tViU7EgAsJOr7Is3ugnlyN69/FwrO/lCUU39JVflDyuPK4/Z6KpkKSLZoi4uyt/V
pscvD618wza1rLKHlccTjmgBmRq4OOQ1cCSRUfKwTYc8EnUJRbm4OM1rQB5SOOhd4OLiJC3g4qAW
kC8Cx/yCVfywLo74W+CgX7COeA0cOa6Svwea3lanNwIONGlsbFy9YoPcomMizr9o2rkzp3h4KpnQ
SznZeR+8+4WwiZ9fpwYc8jfXxZfNfOvV/wk7PPrg88XFJXP+emF7rlyQX/zkIy92zlKsF14y/dOP
vi3ILxI2efX59w9m5Nzyz+vc3ZU8g1FaWv7b4lUrf1u3ZXOyANDN1NfXl5WXyJNCQjnyfLinh66o
uEAoSp4Ekx8TFT+sp6eutKxY2RZQqdReXg5oAR8/lUql+GE9PLzka+DwYSVH1bm5qby89IrfVW9v
ozx5q/hh3d09yytKqqurhHJkR8mg91a+BQxGrVb5FtBqPcrLS6uqlTwzLD9xGQw+it9VeUwPd08H
tIB7eUVZVZWSheFkh9nb4Kv4XdXrvB3x60Wj0coWqKxUeMKy/L2t+F3V6Qx6nUHxw6rVGpOpwlxp
y4D0k/A1Bih+V09n1OCAlYwDh1585u2ZZ11x580Pfv6/79IUGlAg042bb7ivML9Y2MS3cwMOadYF
UzV2Dz97/aUP//G3+1L37j/JdaqraxbMW3zVpTdv2rhddJarrrtE2GH+d4uuuPgfm3/fIexWUlz6
7Zc/3jr3/vPOvlK+8Eg3AAAAANiMERw4jpoay8b12+Qmv/b2MQwdPqD/gL5RMRFRMeFBQf4dOlRm
RtbSxavmfbtIdmWFrQYMtmvpVhsYvPVnTZu4cJ6964bs2Lrrusvv8A/wHT1uRERkiLePt5+/b1VV
VXlphWyQnTtSmhu5k50766yP3v/ansVo83MLbv/7v/sm9p4ydcJZ0yYYjd7tvGFZacXelDQZ+uzb
eyB1z/7srFwBAAAAAEog4MAplJdV/Pbr6palTz11HlFREdEx4aFhwT5Gb4OPvmltFB+DzEF8/YyF
BcXFxaUlRaXFRSX5eUVrVv2elmrvGJA+fePCwoNFp7vmhjlLFq2QWY+wW1FhyfzvFoluQ6Vyu/aG
OU/938vCPim798ntleff7Z0QmzSw74BBicEhgQZvnV6v9zEacnPyZYaSk1NQWFCUl1OQn190ID3T
5lE8AAAAAHByBBzomCpzdcquVLmJznLm2WNFVwgK8r/hH1fK3rvoic6dOXnlsnVrV/0ulLBvb7rc
vvtqoQAAAACALkINDnR355w7SXSRi+fMTOyfIHoiFxeXR568p0/fOAEAAAAAPQIBB7q1mRec0/kV
RlvIFODeB28RXSGwg7VObODurv3vyw8FhwQKAAAAAHB+BBzovoJCAm+54zrRpWJiI6+5YY7oXH0T
e99+91xhKxeX9l7TaPR+7tVH9HqdAAAAAAAnR8CB7uvB/7vDw9NddLWrrrt04uTRorNERIbJ0EGl
chO2amzswJUjo8L++9J/DN56AQAAAADOjIAD3ZGrq+sDj9zR+avDHpebm+vDT9wzZsII4Xj+Ab4v
vvGY3tCpQyr6D+j78ZevDhmaJAAAAADAaRFwoNtxd9c+8/LDU6d3WW3RP5MZx2NP3+fojEOn85Lp
RmCQn+h0fv7GF998bO7Nf5WPVAAAAACAE6Izg+7F18/42ntPjRg1SHQzKpWbQzOOhD5x7/zvuajo
cNFFXFxcrrj64tffezqo+5UdlfmLAAAAAICTUgmge1BrVBdcNP2v11zsYzSIbklmHE88c//XX8x/
783PqqsOC+X85YoL5t58pT11N5SS2D/hk69f+2nBkq8+nZedlSe6VL+kPpOmjJ40ZVyXjGoBAAAA
4FwIOCDu+c/NW37fsXVTcnFRqegi02aced3cy7rh2IFjuLq6XnrZ+ZPOHPPsU2+sW71J2M3X1+fB
x+8aOnyA6Dbc3bUXXjz9/NnTli9d+8UnP6TsShWdq/+AvhOnnDFpMrkGAAAAgA4g4ICYed7ZcpNf
ZBw41Jx0bN60w1RhFg7m4uKSNChxwqQzzjxrrH+Ar3AegcEB/33xwSW/rHzp2bfLSiuETTw83aec
Pf5v//ir0egtuh8Z5cjnRW5bNyd//r/vFUlzTkS+Enr1jhk0pN+AQYlDhiV5+3TTITwAAAAAurOe
E3DEJ/RatWm+cLCJZ47uhJ/SVT89OiZCbhdeMl1+nZdTkJWVm3ng0MHM7KxDOZkZ2fm5BUIJOp1X
n8S40eNGTJw8OiDQrlP0I0YN1um9hE00Wo2wz5Rzxstt+dK1K5evW7Vs/eHDNe284aCh/afNmCyz
A3d37YmuEx4ZcvXf/iJsMmBgX6GcwUOT5CZznOTtKbuS9+zeuXdX8l6LpVbYR6YYkdHhif3iBw/p
P2hokpfOQwAAAACAHRjBgeMLDg2U27ARA9teKJOOgvzi3Jz8grzC/PyiwoIis6mquvpwjfyvaTtc
VVktr+bp5eGu1coEQeuhdddoPb3cQ8OCY+IiY3tFywDFzlCjrTPGDpOb6FIyppGb/GLZkjV7U9IK
CorKSsqLi0tLi8tKS8tlN95o9Pbx9fbxMcivg4IDZCYSEhp0ysNGRIZdN/cy0W34GA3jJo6UW/Nu
yu59u5P35uYUmM2VleZKs6nSVFFpNpsrKszNY3+8dJ7aJhqNu8ZDq3X3dJfPe0REaFh4SERUaGRU
BIkGAAEAAKAoAg50QHhEqNyESBL4k0lTxshNnB76JvaWmwAAAACAboNlYgEAAAAAgNMj4AAAAAAA
AE6PgAMAAAAAADg9Ag4AAAAAAOD0CDgAAAAAAIDTI+AAAAAAAABOj4ADAAAAAAA4PQIOAAAAAADg
9Ag4AAAAAACA03MpKasTAACgpxg5aKpQVK+YhLr6+sbGBqEcFxcXjUZbU3NYKErlppKHrqurFYrS
arS1tbUNp3ELyLta5yQt4OamcnVxqXVEC9TVNjQo2QKSu9bjcE21UJSbm5uri6vyLaDW1tU7UQu4
1dZZhKKOtEBdQ0O9UJSjWsDVrbZW8RbQ1EuKt4C7x+HDSreAq/xP+RZQqzUN3b4FTOaK0tIioRw/
f+NPSz4XzkMlAAAATkx+pi8pLbJYaoRyVCp1YEBIfkGOUJTB4OPq6lpWViIUFRIUVhwYsFgAABAA
SURBVKx8C6iCAkOVbwG9t+zhl5YVC0UFB4XJYyobRsgsJigoTPEW0OsMshNSoujne0k+WeXlpcp2
RGUPLCQkwjEtoC0pLRSKCgoIKTeVKdsRle/WsJAoxVtA56XXat2LSxRuAfkry2Qqrz5cJZQjo6iw
MOVbwMtT5+HhWVRcIBQV4B9cWWmqqq4UynERIiIi1mlawC+ostpcVaVkC0hRiraATGDE6Y2AAwAA
nExjY6Ps2yvbuW1oGhLSqPjZe3mOXXYaFT9sgwNaoL5e7ZAW8PCS/yrfAg0NirdAnZvKES0gz4W6
OuI1IFugVuEWkPdTOKIFtA5pgfqGhtqmF4GyLeDaKJRvAZluyAjVAa+Bekutwi3g4uIiGpV/w2rU
Wo2m3ilaoJnix5Qpp3wZOOBdUF/b9ItA8RZwcUSrnraowQEAAAAAAJweAQcAAAAAAHB6BBwAAAAA
AMDpUYNDect/W/ufe54SNnn0v/dOPHO0AAAAAAAAHcEIDgAAAAAA4PQIOAAAAAAAgNMj4AAAAAAA
AE6PgAMAAAAAADg9Ag4AAAAAAOD0etQqKls2Jd924wPCJv/6zy0zzjtLAAAAAAAAJ8QIDgAAAAAA
4PQIOAAAAAAAgNMj4AAAAAAAAE6PgAMAAAAAADg9Ag4AAAAAAOD0CDgAAAAAAIDTI+AAAAAAAABO
j4ADAAAAAAA4PQIOAAAAAADg9Ag4AAAAAACA0yPgAAAAAAAATo+AAwAAAAAAOD0CDgAAAAAA4PQI
OAAAAAAAgNMj4AAAAAAAAE5PJeC0yssqcnLyc7Pzc3Pyc7Lz83IL3LUavwBfXz+jX4AxMDCgX1KC
TucpuofDh2u2bkrevStV3m1ThdlkklulWX5RYS4tLXd31xq89U2bQWfwMej1Ol9fn7794oeOGCC/
JQAAXcfFxUXlpqpXqYVyVCq1i0vTv0JRbq5urq5uih+2qQVUqvp6ZVtA5SJcFL+rrg5rATd5VGVf
A24qh70GXJ2iBeQdFQ54Dbi5OaQFXB3QAvJ+ugjHvAZcHPEacFW5Kfzmkq0qHPEucHPQu0C2gMKv
AZcj/zqgBVQuLo54F7i6uSn/C1Yo2gINTerFaYyAw/mkpR5Y8dva5UvXZhw4dPJryl9uSYMSR54x
eNToYXHxMaLT1dc37E7es2nj9i2bk3fu2FNXW3eia8r4Q24F+UXHXK7RqAcNTRrR9BCGRkWHCwBA
p5MfvIKCQhsbG4VymruLEeHRQlGyby8/Lnt56YSimlogUOEWkG0gPyY7pAVcXDw9vYSijrRAiPIt
4OaoFvDwUPgEj2yBwADZAg1CSfI14OY0LeCmCtBolW4BIfuLDmoBdw8PoSjZAhpHtICrq/It4CL/
U/6wsgXcte6+vv5CUfLJcpYWkL+y3N09FG8BGfMoeFcrKsqLSwrEacylpKxOOI+6uvpJoy4Q3cz0
WVPuffDWlt3lv639zz1PCZs8+t97J545+rjfys3J//GHX2W0kZmRJTqud0LsdXMvHzN+uOgUKbtS
v/jkh3Wrf6+urhEKCQ0LPv+iqRdcPJ0xHQBwEiMHTRWKioyIzS/Iqak5LJSjVqnDwqIzMvcJRRmN
fvLkbVGxwp/tHNECssMsP9EeyFC6BXz85AnWwqJ8oaiI8JjCorzDh6uFcmRXQTbsgYxUoShvb6NW
415QmCsUFR4WLfsM1dVVQjmyHx4TFbf/wF6hKG+DUatVvgXCQqNKS4uqqiuFcmTfPiY6fn/6HqEo
g8HHw91TvmeFosJCI0vLSqqqzEI5sm/fK6ZPWnqKUJRe5y1z3rz8bKGo0JCI8oqyykqTUFTvuMR9
abuFonQ6g15nyM2zpdN0EiHB4SZThbmyQigqPq5fatou0V35+Rt/WvK5cB6M4HAC8oTJN1/8+M7r
H9sTFuzbm37vPx9NTEq45Y5r+w/oKxxD3tUVv6376rN5ydsV/k0t5WTnvf7Sh1/874c5V15w/kXn
EnMAAAAAAFoQcHR3slf/2IMvKJUX7E7e+/dr/3XNDXOuvWGOUNThwzU/zV/y1Wfzs7MUPmNwjJKS
stde/ODzj7+/7KoLz5s9jZgDAAAAACAIOLq5b7/88a1XP1JwlkezD97+vKS49M57/+7i4iKUkJ6W
ec8dj+bndt50LxlzvPrC+99//dNTL/wnOiZCAAAAAABObywT2309/eirLz7ztuLpRrN53y56/KEX
hRKWLVlzw1V3dma60SI7K++GK/+5fs1mAQAAAAA4vRFwdFMvPP3Wj/MWC0f65adl3321UNihoaHh
jZc/fPDep2tqLKKLyADo7tseef9tZ6p8AwAAAABQHAFHd/TqC+9/97Vd0UM7vfnqR7k5NhZar6qs
vvPmhz77+DvRDXzw9uf3/vPRw4cdMtoFAAAAAND9EXAoz57CFvK277/9+Zef/iA6RXXV4UcffEF0
XENDw7/veXLTxu2i21iz8venH31FAAAAAABOSwQcymtsbBS2+v6rhR907myL5G27N6zbKjro5efe
/X3DNtHNLPll5ZefzRMAABwREevZZ4DB21ctTj9h0U2P3eDTc8rJx/bRRfbyEgAAnBirqHQvm3/f
ITrdD9/8NPKMwe2//oJ5i7/98kfRLb3+4gfxCbGDhyYJAMDpSvbtL78x5pzZ4S2X7E0uf+qe5INp
laKn8zaqLr4hbPzUfp66o7HOnh3lX76dvvKXLqgFrpQJ5wbf9ECCf6C7/Do3q+q1x/asW1ooAAD4
E0ZwQKxZubGosKSdV96yOfnZx18X3VVDQ8MDdz9ZkF8sAACnpX5DdW/+cEbbdENKSPL+4Oex/3ws
0dPLTfRcoVGeT37Ud+pFAS3phtRngPdDrw6+7ZG+wjmNOzvowZcGNqcbUki452NvDpEXCgAA/oQR
HGiaU/PdVwtv+MdfT3nNmhrLI/c/K0MEYZ+4+JiBg/sl9OkVGR3u52cMDg0sK60oKiw+mJm9bMnq
das32bMsi6nC/MBdj7/zv+cFAOA0M3i09wMv9j7Rd6dfGhES6Xn3lZtETxQY6v7KlyN8/LTH/e6s
yyJ9A7QP3dTtppeenH+w9t5n+//58vueTzp4njlzf88fkgMA6BBGcKDJvO8W1dXVn/JqX302r6S4
VNhhyNCkl958/IPPXrr97humzZzcLylBphvych+jQaYeZ5419tGn7/3hl4+vm3uZXq8TttqTktZp
hVoBAN1EVC+vO5/sdfLrDDnD7/7nBogeR61xfeS1QSdKN8QRY88K+veLA1xdbS+F3vnm/ivB3eM4
Z+O0Wre7n+4vAACwxggOpyE7/1POmRAaFmT09fb1MxbkFRYUFm9av+2Xn5ZnHcoR9qkoN+1O3jNg
cL+TXMdsrvrko2+EHWacd/Y9//7HKVeZ0ek8r/7bX86dOfnWG/+dnZUrbPLlp/NmXzpTperJQ5EB
AC3cPdwee3uIu8exZ27ys6uDwjzaXjJ5Vkh2ZuVHL+8XPcgN/4qP7+99zIWFudUBIVaPfdL0kIxU
8yevpwtnENtHd+aMkBN9t+9An+mXhi/8MksAAPAHJws4ZH911ab5J/rulk3Jt934gLDJv/5zy4zz
zhLd0kV/mXn19Zd6+xjaXhgYHCC3/kl9ZBbw47xfX3727erqGmGHfakHTh5wfPTul1XmamGrv15z
cXtmwbSQj+7Vd568+W/3ZmfliY4rLCj+9efl02ZOFgCA08A//t0nNNKz7SXLFua+9+y+3KzqYeP8
b3skMTSitat/5S1xm1YX79pSJnqEfoN9Lrwyqu0lyZtLXnwwRWYZM+ZEXHdnnMFb0/Kta+7ovXJx
vlPUW73oaqsHtWReTn194zkXhrVccuWtvRb/kF1bY/vqdQCAHoYpKt1aYJD/K289cdtdfzsm3TiG
jGbe+d8LXjpPYYe9KSc7l5WfX/TNF/OFrWZdOLVD6UYz/wDfx/57n5ubja/STz78xp4lewEAzmLU
mQHnXmJVVXTtkvzHbt8h0w359aZVRfdeu6m0yKq60z8f6yd6BLXa5V//tZqsUZBTc/91W2S6Ib/+
8fND/75ha22tVfGsB55zgokqRn/N5PNC217y2Rvpr/5fSnHh4ZZL/APdj0l2AACnOQKO7svP3/j6
u08NGtquKaZR0eGPPHGPsMO+1JMNWH3/zU/bU6TjuIYMTbr7/puETeLiY/729yuETQ5mZq9ZuVEA
AHq62x+2WiIkbXfFo7dbLbuenVF173VWtUWje+tmzIkQzk8+irBor7aXPH/fgarK1j/Zu7aUvfCf
XW2vEJdomHpRqOjeJk4PVqlaP6bu2FiSub9SPq73ntvX9moXXRstAAD4AwFHN+XtY3jl7SeCQgLb
f5ORo4eMnTBS2Cot9cCJvlVddXjRwmXCVrffc4OwwyWXne8f4CtssvjnFQIA0KPN+Ev4MZUm/nvv
TkvNsQt+pe02ffthZttLrrszTmdw7mJkbm7iLzfEtL1kwaf5GamHj7naL9/mrFtW2PaSa+7ordZ2
60Ec48+xWgh28Q9Hy40t+SGnpKh1Tq6vv3bsWR34sAQA6NkIOLqpf9x2TURkWEdvdcHF04UdcrKP
X+1iy6Zkm5eGnTJ1fEwvu4aPqjWqv/z1fGGTTRudbD08AECHyB7+ZTfGtr1k3dLS/Smm41753WdT
C3Nbi0kZvDXX3XnCNWWdwqSZof5B7i27dXUN8z89/p/yt57a0/ZPucwFuvPkDr23OmmYsWW3sbFx
5aL85q/r68VPX1kVFp12SYc/LwEAeioCju6ob2Jv26pjDh7S/5RrlJyE2Xz8kmObf7c9Jrhkzixh
t7OnTRI2MVWYU/f2qDr5AIC2Jpwb0naRlIaGxq/fOeHyW5aahg9eSmt7yYy/hBv9NcJpnX+F1Syb
pfNzSwtrj3vNQ+lVv3xrtebaX+bGqNXddBDHiAl+bT/P7NxSWmmqa9ld9HV22ysPHxcgAxEBAAAB
R/f012svETZRa1ThEbbPqq00Vx338t83bBc2CQzy79svXtjNaPS2YTxLs80bbbzzAIDub9blVrVF
V/9Skp1xsjXFlvyQk5fdOojD1dX1/L9GCucUHuPZd6BPy25jY+Nnb56snNZ7z++rqWmtzWHw1ky9
KFx0SwNHWE1N3bCsqO1ublb1jt9LWnbd3FwmnBssAAAg4OiGfH19xk20vZRGTKztJdOOG3CUlJRl
pB8UNhkxaohQSHSMjR/CNm3cIQAAPVFknFfS0NaecH194xdv55z8JvX14nPrFGDWZZFqjVN+HJL3
vO3u+mWFWQeqTnL90iLLtx9YVSG55G8xLt1yDMfgUVYBx9Z1xcdcYekCq5k4E88NEgAAEHB0Q+dM
P1PYwdffKGxlMh1nisr6NZuFrRKTFBi+0czoZ+Pj2rY52eb1XwAA3dlM62VQZA+/ILvmlLf65dvs
ooLWMpwGH/WkGU55/v+sC0La7v74ZdYpb/LN+xltl4wNjfAYMd5fdDPeRnVoVOu6MDU19fsBX2Nu
AAAQAElEQVR2VRxznZU/57ZdCX7QSF8vvXPXiwUAKIKAo9sZPXaYsIOP0VvYqrqq+s8XpqdlClv1
T0oQCvGzNbixWGqzDuUIAEDP4uIizjrfalbm4u+y23PD2trGHz62GpnYncttnsjAkb4G79bqIVXm
2k0ri055q/LS2tWL89tecu6l3W6WSr+hVn/x92wvr//TeYqKsrqdW0pbdl1cXIaP9xMAgNMeaXf3
Iv9C9+lnV0V3d63txdJq645Tmay0tEzY6spLbxHdQHlpuYixfeYOAKAbGjkpQG9oLS1pqqhdv6xQ
r2/XsuI/fZV11W1xavXR0zy9+xkSB3nv3lYunMcxkzJW/1pQV9fYnhv+9GXWpOmtQz9GTw7wNqpl
8CG6jb4DrU7V7N52/M8h634rajtBacT4gOUL8wUA4PTGCI7uJTo20t1dK+zg7uEuFFVWYnvA0U2U
llYIAEDPctZ5VhM0ls7PaWcPXxwZyLB2SUHbSy64yskGcUycbjWtZsXPee284ZZ1JceUWZ12Sfca
xNHHOuBI3XH84GnzaqsRKyMndLu5NgCAzkfA0b306Rsn7KPRKLxSWkmJM53ROq6yUqd/CACAttw9
3CaeaxVwLP6uY7MRF3x2qO3umTNCDD5OM6y1/1Bj2/kpZlPt+mWnnp/SYr71Y58228Z1yhwkvr+h
7W7KjuOfpUjbbSopai254uOnjUvUCwDA6Y0pKt1LSGigsI9KpfBzWlLs9CM4CDgAwB5urm4GvXed
h5dQjqubm5urq9HHxroJIydZlWnIOlBdcEgtj+bh4eXq0q7DZuwRuQcPh0S2DnucdmHc4u8Kj3tl
NzeVQe9T56HkPA5XV9kAbra1wIRzrCKJzSvKW47T1AKnatiNS6pvuLt1NzzGa9gZEftTTrYCi/x0
odd7e7h7CuW4HnHMXfULVOv0radqzOV1ddVeRp/jv/Z2bDBNnN467nXs5MjinDx5J91UKptfWiei
Vqn1Om93rYdQjotkx7vgRNzdPVQqtfItoFbrdAatVsmRwk0N4OLiiBZQO6IFVBq9bAGNXUOtj9H0
GnARit9V+TRpNFoHvAY0Oi+9Rm37dPgTcUgLqDWKH1a2qk7+hlIrfDpZKNoCNTWHq6orxWmMgKN7
8dTZ+4dT2YCjsbGxpLhUOLmyMqaoAIAdXFxkD18oSvbt5ed6m/9mjZpkVWvj9xXlzYeSmYHsMbXz
sCt/Lrl0bmuZ0vHn+v02//h/8lyaWsBN/lUUyrGnBYaMtprEsX2jueU4zanByQ9rrmjctLJ82PjW
g0w4NyBz38lKtMpWlTmXUCnZAi5NT9axLRCboGu7m5FWfZLHsmtz5cTprTNTBowwLPy8qCk4cnVV
/HxP82ugsVHJwzb17h1wasrtSBM4oAVcHdACLsKO3wMn0vTmckQLuDa9BpQ+rENaoClAdlG+BVyb
XgPyqAqvTiibQPm76uaY14A8qKvir4GmJlDwmLW1buL0RsDRvXh62BtwuKmUfE2X9oixD6XOX0YE
ALpQfX1daVmxPCkklCPPr3p4eBUW2VIVUvaLh4zt1/aSX+cfKCxqyrKNRj/ZuysqLmjPcb7/tLxt
wNFnoE6oywtzj/Mw5V1VvAXkOXZPT1tawNuojk5oHUkhT0Us+XF/pamueVeeBpQflE952J++dRk2
fmDL7qgphuf+s+Uk13d39ywrLzl8uFooR/aUvDz1x9xVY4jVIJHUXSUneSzLF5X+48HW4il9BnuV
lObrdEatxt22l9ZJaLUesgWqq6uEcmRPSa8zKH5XvQ1Gefpa8cNqNO7l5aXKnhmWnUW93kfxu2ow
+Hi4ezqgBbRlsgWqzEI5MuKRz5fid1Wv8/by0il+WLVaU15RVllpEory8fFT/K7qdAZHvLnk722T
qcJcqfCpU6OPv+J39XRGDY7uxcPT7qGPLkJB8i0snF9FucK/iAEAXWjQSKNXm1kMxYWH9ybb8nFT
Zhkp260S8InTgkS3N3y8VTXNPTvKW9KN9lu3tKDmcOtpWF9/7YARNi7HrqyY3tYjOFJP9he8pNCS
k9na39Zq3foM8BEAgNMYAUf3olLbO6bGRdGEw8tLydm2XaWuXuGhdACALjRiYkDb3dWL2zVe47iW
zs9tuzv2HCcIOAaNtJqes3Flseg4S03DykVWJwzHnd0tHntkL6tyGwf2nuJEy5Z1VrOKkrpHTAMA
6CoEHD3NkemcivH140wIAKB7GTbGqhjbhmWFwlYrfrbq5Pcb7NP911IZaB1wbFljS8AhrVhktbLs
+O4xeiUi1jrgSD1FwJG8qaTtbv+hBBwAcFoj4MDJuLq6eul6wiAOAEDP4O2rjkloXQ20vr5xy7oS
YauSwpq2s1RcXFzGTwsR3ZiPnyY0svXvck1Nfco2G2uBb1pZ1HaWin+g+zHrs3Y+3wCNp1drwFRe
aqmuOsUYzJ2brR7+gGGcmAGA0xoBB07Bx6eLP+4AANBipPX8lO0bS2otDcIOq6xnuIw/29712h1q
2DirAhy7tpTZPAuztrZx3W9Wj31cV8/QCYuyOqeSnXnqip55WYeL8lqLv3rp1eGxSq7kCgBwLgQc
OAWDNwEHAKC7GDzKaoLGplVFwj4rfrIqwzHoDD93j+67xl6S9RSMHRttH70irf7VKuAYfWaA6FKh
UVbzU7IOtGvBjp2brSrF9hngJQAApyuWicUp+BhtDDj0et1jz9wnugGdnlk2ANBDDB9n1QnfbGsF
ihZ5WYcz9pmj/1i8w83NZfg4/1WLu+mKff0Ge7fd3b7RxvkpzTYsL6q11Ks1RwOd6Hi9f7C2KK9G
dJGQcKvBF7mH2rUq7c4tpROnB7fs9u6nW/VTT1gDDgBgAwIOnILBoBc2MZnMveKivJnhAgBQSEik
h9Ff07JbUVabtluBhcDXLSuIbrM66fDxft0z4PD0covq3To8oba2YfeWMmGHKnPd9g0lw9pkRmMm
B8779JDoIsHWAUdO+wKO3VutGiEhSScAAKcrpqjgFGLjooSt9u/PFAAAKOSYFVK32zdBo8XGFVbz
XMZM6aZlOPoO8nF1bf3klr7HVFfXKOyzfrnVYx85qStnqQRHuLfdzWtfwLE/xSSznpbd8Fh3tVbJ
FeUAAE6kZwUc/DlzgBGjBgtbbf19hwAAQCEDRzgk4Ni5qaztah0+ftpefW0cvehQidbzU9qu/2Kz
9cutFtkdfIafWtNlHw5Dwq2mlOYeOnWRUUmmPPt2VbTsygwoIYmpqQBwmupRAYe7ViNsVV5aLnA8
cfExRqO3sMmSX1YJAAAUkjTcqsRm8u92VaBo0dDQuGm11UCGYWP9RPeTMMBqDdSU7RXCbrkHq9vW
8tRoXIec4Su6gquri39Q6wiO+vrG4oL2VgPZY5319Eok4ACA01SPCjg8vWz/e5aXVyhwAqPGDBU2
yTqUk7Y3XQAAYDeDjyo4rLVGQ1Vl3f4UBQpwNPt9pVXAMWSMv+h++iRZj+DYpsAIDmnjSquPQEPH
ds1jD4m0LsCR2a7hG81StlmdpopLZCEVADhN9aiAQ6ez/e9ZQb6968z1YMNH2j5L5dP/fSe6yKaN
2wUAoKcYNMpqVMWO30sa7S1A0WrzGquPAQOGG7twpsZx+QVq2xZYNZtqszM6EAGcxEbrcGfo6K4Z
wREUYlWAoyDvsGi3PclWg1li+rgLAMBpqUcFHF52BBxbN+0oK1VgqGePZPMIDmnJopVbNyeLTlRX
V//jvF8vn/33F55+UwAAeop+Q6wnaGxVcm5pXtbh7AyrmRpJQ31Ed9K7v9WqZG2rTthp2/rSurrW
Ip3R8XofP9vn/NosINRqBEdhTgcCjpzMKlNFbcuuX6CmbRgEADh99KiAw8ND6+JiY6HR6uqa/33w
jcDx6A26iWeOFrZ67uk36+sbhONZLLXffvnjXy6Y+/SjrxzMzBYAgB7kmIBj1xZlJmi02LreqmTp
kG5WhiO+v9X8FAUDjlpLQ/Imq2omw8d3wSyVwBBt292C3HYtodIibbdVg/ROZJV6ADgd9bRlYkPD
goWtvvrsh13JewWO59q5c4StMtMP/fueJ2X6IBymuurwpx9+c/HM61985u383AIBAOhZ3NxE736t
XdaGhoadW5WpMNpi85ritrtDzuhmAUc/q4Vd9u1UctjpFuvHPnR0Fzz2wBCrERwFuR0YwSGl7rQq
yBKfRMABAKejnhZwJPTtJexw4zV333vnY+++8enG9dsE2ojpFXXmWWOFrVav2HD7Tf8pULqSa02N
5bdfVz/ywLOzzv7rm69+XFKs8IddAEA3kZDkrVK1fmhJ32uurVGuAscRW9eVyNykZbd3P72nl5vo
NuKsV67dt1vJgOPYcGdMF5ThCDimBkeHAw6rET1xjOAAgNOSSvQsvRNiZI9X2GHNio1ya+eVfX19
5i3+WJwerv/75cuWrGm0taRb8rbdV1zyjxtu+uvsS2fYPJOoWXV1zZqVG1YsW7d+9abDh9u7hhwA
wHklDDhmARHlF3c3ldfuTzG3jBNxdXUdMMK4flm3qEGuM6gC2gxwqK1tOJSuTIXRZnuTK0wVtXqD
unnXL8A9ItZT2R9xSn4BVlNUCvM6FnCk7bYawRGXqBcAgNNPTws44vv0FnCMiMiwKVPH//rzCmGr
6qrDLz37zhefzjvrnAlTZ0yKig5v7w2ra9L27k/dm566R/57ICM9s66uXgAAThvxDiux2da2DSVt
J8IMGOHXTQKOY4ZvpO1W/uFvW18y7uyglt2BI3w7O+AIsgo4Sgo6dgIj60DV4eo6d4+jn2xDwj21
7q41hzujBBgAoPvoaQFH38Q4AYe55m9/sSfgaJafW/DJh1/LLSgksH9SwoBBib3jY3QGncGg9/M3
FheV5ucV5OUWyn/z84ry8woPHcrJTD8kAACnsWNGcOxNVn4Eh7R9Y8nF10a37A4cYRTdQ0wfq4Bj
f4pZKG37BquAY9Ao3x+/yBKdxc1NeBtb1z2pq2swV9SJDkpLMfUf0vqU9RnoIx+UAACcTnpawKE3
6AYN7b9t804BB4iIDLv5n9e++vz7Qgky6ZDb0sWrBAAAJ6bRukb10rXs1tY27E8xCQfYbr2QSnz/
pjIcVZVdP2Ywro/VAJb0PcqP4JDhTtvdoWM6dSGVYwtwZHdsCZVmabsr2gYcvfrqCTgA4HTT04qM
Shf9ZaaAw1x62fnnzZ4qAADoLImDjl0htVHhAqNHySyjbXTi6uqaOKRbDOKISdC13U3fq3y+k77H
XF5qadk1+Kgj47xEZ/ELsAo4igpsKbB1TOx1zLweAMDpoAcGHOMnjrJnsVic0j//dePoccMFAACd
Ir6/VcCxZ4dD5qc027HJ6px/0jAf0Q3EWgccqTsdUoIkeZPVYmQDhnfeWirHFOAotingOLbOaF8W
UgGA004PDDhcXFxuu+tvAg4jz2g98uQ9ffpS7gQA0Bl6HbNCqmMqjDbb8btVJ7//0K4fwRES6aHW
EsHMrAAAEABJREFUtC5YW5BT7aDamdusJ3QkDe28cMfX37rCaKFFdFz6HlPbhX5jErzsW7QNAOB8
emDAIY0eN3zajMkCDuPurv3vyw8l9CHjAAA4XFyi1al4BxXgaHZMGY6+A727vJMcFWc1fCNzf6Vw
jJ3WIzj6D+u8cMcYoGm7W1xoywiOurrGg/tbV36R52OieusEAOB00jMDDumOe+YGhQQKOIzR6P3m
B/+95LLzBQAADqNSuUT28mzZra1tkCfqhcOUl9bmHGqtcKl1d2u7cGyXiOplVQsjY5/yS6g0S9tt
qjncWlE1OMzD33rmiOMY/awCjtIiWwIO6UCq1WsjNp6AAwBOLz1tFZUWHp7uTz57/313PZGfWyDg
GCq16pZ/Xjti1KBHH3y+vMyBA4YBAF1IrVIHB4W1HfxvPxcXF7VaHREec8prxvbRylPxLbvZByzh
YSe8lUqldnERHh52VcfM2FMbGuHRsjv2zF6rFh52RAvIe9ueFkgcENR211TsfpJbHWkBF3d3T2GT
fbtq+g9tve3EcxI2/NYUGWi17kGBoQ5oAVXzYwmNtBotohLGiHBbspWSPHXb3YHDIvZt8xBK0Grc
gwJC6xuUXFJHtoCbm1t7XgMdIlvV1cVVPmVCUbIF1AEhyreAqwNawE0lf2lolD6sVqNV+2sUboEj
Q40c0wLKN6xGo5Wbr1HJJZZcjrwMFL+rbm4qR7y55MPXaj2MRj+hLBeh4F01mytKy4rFaazHBhxS
74TYj7945alHX1m2ZLWAw4wcPeTDz19+9N/PbdmcLLoTP/9uUfoeAJxdfX19aWmRpdaWsggnIj9/
BwSEFBblnfKaQ4OtCoen7iw9ya0Mem/5sb6s3K7FQbdtcB19Vuuojch4UftDrfy8aLHYOKzguOTn
76DAdrVAYHhI291d23ILi044hkWv85Yf621uge0btf2HRrXshsc1/PhV0z2U6YYDWsAtKDCsuQW8
9FaPMSM9v7DIlpk4u7fXzhatva+A8Mb2tHB7BAaElFeU1tQcFsqRPduQ4Ail7mELnZdedsNKSouE
ogIDgisqyg/X2LKC74m4uLiGhUQq3gJennrZDVW8BQL8g03m8sOHlW0Bl7DQKMVbwNNT5+HuUVxS
KBTl7xdUWWWqrq4SipJ9e+VbwMNLbkUlCp/n9vcLrKqqrKpWeJ5gpKItUFdXJ05vPTngkDy9PP7v
qXt27pj53dc/LVuypq72dH++HcQ/wPfFNx9bs3Lj55/8sGPrLtGlwsJDJk4ePXHKGMqgAoAiGhob
aiw1ynbt1Cp1Y2Nje7oK0fFWJ6L3Jped5FYeHp5urg129kC2/y4/E7f+Bek70NDQWC4fvrItoGp3
C0TEWg3H2JNcfPjwCc8hezSN3Wi0uQW2byi8/O+tAUffQfrmQzU0NMh0Q9munYx4WlrA22j1iTQv
u+LwYVsCtb07rc5bRsV5KnWfHdECMowTjY3KHlMcGWohj6z4YevrHdECro1C+RaQ+Y5KpVL8sA0N
9RaLRfGAQzQKxe+qWqXRqDVO0QLNFD+m/AWr1bo74F3goBZwcUSrnrZ6eMDRrP+AvnK7+fZr53+/
eNmS1elpmQJKk7+gx04YKbeUXamfffTdimXr5KcW0YnCI0InTB49acpoSp8CQE8Sk2C1hEqaIyuM
Ntuf0lSKQut+dOES/2B330BVfhdNeA0IcZehTctuUZ78GKzkCPljJG8qlT35ljlBsQk6jdbVUuOQ
RVva8g1snZAiPz/YtoqKlHuoWraPu8fRFgsOa4q8qqsc2GIAgG7ltAg4mvn6Ga++/lK5mc1Vu3em
7tyRsmf3vrKS8urqw1VV1dVVh00mR1XtOq307Rf/6H/vzc7K/fx/3y/68beaGiWHNB8jJDRo4ODE
AYP7DR7aXwYcAgDQ48Qdu0ZsuXAwmc/v2lo25IzWWda9+rin7BRdIiLGavhGhsOWUGkms4z0vea4
vkdn6Miko99gn63r7Zryc0qeXm5qdWuZlfISuz45HEqv7t2vtbZodLwuZZvDXzMAgG7iNAo4Wuh0
niNGDZKbcIzo6Iir//YXYRN5W2Efe356v/4JQiFh4SF33XfTzXdct3tX6s7tKfLfHVt3myrsjZC0
Wk1UdETvPrFDhw0YPCzJP8BXAAB6rqAwd3eP1s8qednVNYcdPppA2rO9vG3AEd1X4XqN7RcRY1Uw
NTvDsQGHlLKtrCXgkBIdH3B4+1otoVJWUivscDDNOuDoTcABAKeR0zHgcLTo2Ijr5l4mukjX/vRj
uLtrhwxNklvz7qGD2Tu378nMzJZJh9lkNpsrzeYqc4VZ7paWNn348PCUt9Bq3LXuTUWaNe4e7n6+
PuGRYaHhQeERIeERoQGBSlctBgB0YzHWy3we2Ovw+SnN9uwoa7vbq+sCjvBYq4Dj0AGHBxy7tpbP
nNO623eQt3AwH+uAo7zUzhEcVhUQZcAhAACnDQIOdJ6IyDC5CQAA2icm3mp+yoHUTppMumuL1Tn/
mASti4voEpHWU1SyHB9w7N5qFe4MGO7wJcm8/axHcBTbGXBY1YKNjrNrzWAAgHNxFQAAAN1SbELX
jOCQfeyCnNaa9hqta3R81wwECI+1+rlZBxReoPHPsjOqKk2tk0S89OrQKE/hSD6+6ra7do7gOLj/
mBEcegEAOG0wggMAAHRTx4zgSE/tvHLgKdvLA0M9WnYTkvR7dhSJzqXWugSHebS9JPdQZywluGNT
2RmTAlp2Ewd5790sHMfbV9t2184RHMUFtdVV9S1Lz/gHu3t6uVVV2rWQijxCdLy2j8HfL9DV26jx
0qvkJR5eKi+dyrN583Lz8Wt6FBXllipzfZWprqqqrspcV2Wqr6qsk5uprDY/93DeoSr5DBbl1wgo
TUaQkbFe4dGe8okw+nrofbRqbZhOr/IyqHQGtd6glrGduaJObvILU9MXtfKLsuLaQxmVh9IrD+xl
qQGghyDgAAAA3ZGLi4jq3Tq/oKGhIXNf53VC9mwvnzAtuGU3LrELRnCERlovoZLaSQNYdm8pbRtw
9G0KOBzYJz92BId9RUZF0yCOwwlJra+c6N663R2pMzpguDEs2lM2fkiER3C4R1iUl8FH3c7bGrw1
hnYULcncb849VJWXVWMxewZuCziw15SXdVig3foO9I5J0EXEekXE6qJiPUOjTj0RyUuvllvQiadK
Z2dUHtxfKZ+ag+mVabtN+1M66e0GQFkEHAAAoDsKj/F0dW2dS3swrbKxUXSaPclWXeKEpC6Y6XBM
wJF9sDOGb4imGqtWj73PAB8h8oXDeButi4yW2bvAfM6BGquAI/4UAYeHp1v/YT4DhvsmDffpk+St
1rgJB4vqpZNb89eXiKYC6oW51cmby3ZuKt25pSx9j6kzX+rOwttXPWpSwPBx/kPH+Lc/cmq/sGgv
uZ0xObB5Vz4j65cXbVxZtHl1Uecs3gRAEQQcAACgO4rsZXVWNnO/w+trtrVn+zF1Rr1UKpe6uk7t
d4ZGWM1PyTno8AIczfYmV7Td7dVX7+ZWIBzmmM5qRZm9IzhyMq1GQ0T2Os7oG51BNXCksSnUGGaM
SzS4uXVRFdk/BIR4nDlDbiHy60pTrUxkdm4ulXmH/MJSc/r2rt3chHyCho33l7lG29WLO4F8RmbO
iZCbxdKwY0OxDDsO7FKXlgkA3RwBBwAA6I6irPulh9I7NeCQvcrM/eaW++Dq6tq7nyFlewdmOtgv
5JgRHBmdFHBUmuoOppsj/6hvqla7RvXW5DlsDIfBegRHRam9AUd2ptWEmrZJmaeX24RzgyfPChk4
wth2fFC34qVXy/683OTXsnf9+8qiZQtz1y0tPFxtVyUR5xIR6znrsogp54U5YrBGh2g0rsPGBchN
NGV/Qd99nLHip7xaC2M6gG6KgAMAAHRHx5x47+QRHFJqckXbkKXzA47gcKuAo9NGcEgp28oj2yzg
EpPgvmG1cBC9t9XH0Qq7p6hkZ1gFHBFHHsgZkwOmzAydOD1Y2KSkoLkapbkwt7rS3FQ3tLKiqYxo
5ZFNfmGuqJOhmLdR7alvLT6qaypHqpKX+PhqwmO8QiM8ouI6VsxF9q7HTAmUW01N/ZrF+St+zl/9
qwNH03Q5jdb1zJnB514S0W+wT4duaKqozUwzZ6RW5mdX1daoLYfdsg4VmMuP1BMtt1SU1ekMKr23
+ujmo9IZNHqDSr7FYhJ00XFeMlRqz09JSNLf90zSP/6dsPDLrHmfHCrMpXIK0O0QcAAAgO7omCkq
sm8pOtfe5PKzzg9t2Y3v36kj5EVTDQ7rKSqZnRdw7N1Rfs6FrfUYY/u6C4cxeFv1LU12T1EpyLGK
SGSs8MPmM/WG9g4EkOHFnh3lsrWzM6oOHqjMPVSVua8yPCy6uKSguvoUT0F5aW35qUagBIS4h0Z6
hkV5hEXp4voE+Ic0Rvc+deqh1bqdOTNUbvLurf4lf9nCvI0rO3tZH4eSQcN5l0dOnhUiI6H2XH/3
trL0PeaMNFNmqlmmn8UFramWweDj4e6ZX1Dc9vrNS6icaB0i+aRE9/aKjdfL56JXX0OvvieruWPw
1sy5IVZu65YWfP+/g5vXFAsA3QYBBwAA6I5iE6x6fRmpnR1wpFqXokhIasfyGIo6ZpJOblYnFRkV
f6oz6tCAo3mB1RZ2LunaLC2lom3JhlOmGwU51Tu3lO3eUrZzS+m+XY5dPkOe9pfb9g3C1dUtJkrs
P7BXZ1D1G+yTOMSn3xCfPgN8Wta4PS7Z/z/7wjC5VZRbVv5csOLn3C1rS4TTcvdwmXVZxNkXhvYd
eOohG5n7zZtXF29eW7x9fUl1lZITdpqflN9XHo0qfPw0Iyc2zRIaMtrvmCK4bZ0xObClKKl9IoVD
9BdOI0I4RD/R1XZtLfvynfQ1vxYKdBYCDgAA0O0Ehrq3XcwiP7u6trazF5bYt7uioaGhpVJDdLyX
RuvaaRUf5SnltrvZGZ06Q2d/iqm2tkGtPvrYQyK1Xjq3ww4Yjy/79m13S4vsnZ/SLCu96uQ1Kevr
Gw/sNck4Y9fmsu0bS9ue/+985oq6DSuK5Caaqr24xPbRJQ5qCjsShxiPKTTblsFbM+Mv4XIrK65Z
tTh/+cI8+UCcZfkVFxcxdKz/1AvDxpwdqNGcrBhKceHhLWtKtqwr3rSqqKRQmZfHKZUVW375Nkdu
4sjQLZl0DBvrJ58OlaqLi9HC6cjs8sqb4wg4OhMBBwAA6HaCw636dRlpnT18QxypM5qRWhnb5+hg
9aY6o4kGeTpOdIoQ6xbI6sT5KVJdXWPa7oq2J9V7JxmKlyn/LBwTcNhfgKNZ5olL0spn8Nfvc5b/
lGcqt3cujCM0NMiWN8lt/meH5G5IhMek6cHjpwb37nfCvMbHTztzTqTcKsotG5YV7dhQlbLlsOiu
/Sn5wp56cdg5F4QGhHic/Jq//Zj705dZW9d38fiU1J0Vcvv0jfQ+idGjz3Gfdkmwr79WAO0Wl2jQ
uruy2BJ5jFYAABAASURBVHCnIeAAAADdTtquilpLfcsgjvW/dU13TXZsWgIOKX5A5wUcYdFWFUbz
OnF+SrOUbeVtA44+Sbr1y4TiDD7WS6iUKxNwrF6cd9UtvdpekplmXjo/d8n8nPxsZyoMmXuo+rM3
D8gtONx94vSQCVOD4vufcKqUwVtz1vmhZ53fND5l99awDcsLN6woTN/TBeHgMdw93AaOMA4b5z/k
DN/oeP3Jr5yfXf3T11k/fZXVaeM12slU1vDFW1nvv7BnyvmhF10ddZLICWgreXMJ6UZnIuAAAADd
TlVl/RN3Jl99e1xQqPvqxQXNZ7M7354d5VMvaq21GZ/YeV2aEOu5CYcOdPYiMnt2yCgnqmXXQd05
vfUioOUlyoyqkL3695/fN+vyCLXa9Zfvs39bkOvoyhqOlpd1+Iu3DsitPWM63NxckoYZ5Xb9XfFV
lXUyp9u3qyJle/n+lIqsA503FChxkPeQMX5DR/sNGOHbnuvLOGbe/w42T9Xpzpb8kCO3AcONF14d
Ne7sIAGc2JJ5OZ+/fUCgExFwAACA7mjlony5iS6Vttuqzmh8J9YZDY+2WkTmRKs/OI7sFbfd7TNQ
LxzAx9cq4DCX1wmFfPpGutxEj3PMmI6J04JPnj15eqkGjfSVW/Ou2VQrw47UnaZ9u8r3JlcotTSP
i4sIjfKMitNF9fJq+jfOK7KXl7tHuzoamfvNv3yX8+v32d1tyMbJ7fi9VG7CPi4uLr1i+qSlpwhF
6XXeXl66vPxsoajQkIjyirLKSoWzwt5xifvSdgtF6XQGvc6Qm5clFBUSHG4yVZgrKwS6MQIOAACA
45NdwbZ1RiN7eXbaVOrQSKspKrmdW4NDNK3LWyU7wzr90QDCx0/jH6Qtyle4GOcxU1TKS52pi9u1
WsZ0yKRjkkw6zg2Oa8cII/mEDh7lJ7eWS4oLD5tKa8vLmha4LS+xyKfAVNa0W1FiqSirLTuya66o
0xlctTp3N7Wrp06tN6i85KZv+iI8xiuql+7k66oeV6WpdtnC/J3r3X5duEMAgEIIOIAe5aVn3/nm
iwXCJj/99pneoBMAgD/U1TWm7zW3rMchkw7Zh9y1pTPKcET1tvqFfOhAZwcc4sggjiFntPaEEwYY
ipReC+CYNThlv1qgg2TS8flbB+QWEOI+cmLAmDNDkkYYTr7WbFt+Ae5yE51FJoZb15Ys+i5n1S/5
9XUiJjpeAIByCDgAAABOaN/OirYLjsb374yAw8dP03btzPzs6oaGLlj/c29yeduAo88AH8UXOzQY
raaomMoYwWG7wtzDP35+aNVCs6enR3D04eHj/UeM949JcMjcoo46mG7esbF089pimW60rF/TMjYK
AJRCwNEkI/1Qyq7Ug5k55WXlJpPZVGEuLzdVyC8rTNXVNR4eWo1Wq3WX/2nkF3JXnuX2D/ALCPD1
C/QNDPAPDPLzD/TT6zn1DQBAT7M3uWLaxa27nbN0QmhEV64R22LPtvK2uwn9lX/sem/rIqNMUVFC
fX3j1vUlcnv7v6nuHm6xCbq4RENcol7+K/OOttmZQxXmVm9dV7J1Q8nm1cXFBQpPbgKA4zpNAw6Z
Yvy+Ydvu5NR9e/an7E6VKcZJriy/e/IrNJMBR1x8dHRsZGyvqNhekb16x3rpPAQAAHBm+3ZZdfL7
DOiMOqPhsVYVRnO6KODYa11nNGGg8o/dx896ikqJYkVG0exwdf3ubeW7/8iq3NxEZFxT3tH7SOTR
q6++pcyKnSrKLZn7KjP2mTPTzJn7zBlplSWFhBoAOttpF3CsWbFx8aLlv/26WihNhiZbN++UW8sl
AUF+veNjkwb2SRrQd+CQ/gIAADibtN2murpGlcqleTcqTuelV1WaHNsPD4+2qjCandHZa8Q2K8w9
XFpkMfofzSBkTziql1fmfiXvjNHXKuAoK6FL7Fj19eLAXrPcfv0+p/kS+Xo2GNU+vhpvo9rbV+tj
VOt91EY/rbdv0xe+fhqDr0Y+9ZWmerOptrKi1lxRW1VVV2Wqq6qsl18XFdQcTGvKNRijAaA7OF0C
jgPpB3/8YcmSX1aUFNu7nlP7FeYXy23tqt/l12qNqk9ifNKAPkkDZdjRj/ksAABn4eLi4tZEyc8M
bjIwcBHKHlNydXFzdVX4rjY2iqz9NdEJrVUY+w4wbl1v78eJI3fS5UR3NSLG6nNC9sGadj4oV1dX
FxdXBVsgZVv56CkBLbuJg32zMpTpx6qOvAZ8/LVtLzSVNth5591c3Y68YhV+aTUd01Wl8LvAze0k
rwGbuR7R/sMerpJbbUH2Kcq7hgSHl5WXVFefcDCRDQ+kuQaH4i1w5DXg6oDXgKub0r9eXF0c0gLy
bjqmBZT/W9CcHCv/GnBz0O8BV8VbQGpUtAUaGxskcRrr+QFHVWX180+/+ctPy0SXqrXUJW/bLTf5
dWL/hLc+fEagZ9myKfm2Gx8QNvnXf26Zcd5ZAgC6JZVKHRwU3tioZJHL5g/KkRGxQlEy3pCH9vJS
uKpixr7atgHHyPHRxdlGYZ/mfOdELRAbb3X8xhrfyIh21b9QvAVyM60W4xg+NmLPJmVm4MoWULmp
fXxb50fU1TX6+kT6+gh7HIl4XDw9FT6TJOOYoMCQBoXfBTLpU/5d0NwCHh5eQlGyBbQarfIt4Oa4
FvAUimpqAa1W2XK/sgVkauKIFpBN4O6u8GFlwufu7unnq3DnWT5ZDmoBxQ8rW0C+rnx9A4Si5MtA
wbtqMpUVFReI01gPDzhkoPDIf57Pzz2tn2MAAOxRW2vJL8ipqTkslKNWqcPCojMy9wlFGY1+8hSr
4p/t9u30mDijNTIIiqw7kJEq7CNjo4jw6AMZx2+BwPColq/r6xs3rElpZ7fK6OMnu2GFRflCIWuW
+c6+zrdlNyy20f7H3kzmO4n942TfpuWSsqIa+w/u7W3UatwLCnOFosLDootLCk4yfsEGrq5uMVFx
SrVnC2+DUatVvgXCQqNKS4uqqpWcoCQ7oTHR8Yq3gMHg4+HuKX9rCUWFhUaWlpVUVZmFcuTrv1dM
H8VbQK/z9vLS5eVnC0WFhkSUV5RVVpqEonrHJSreAjqdQa8z5OZlCUWFBIebTBXmygqhqPi4foq3
wOmsJwcc77/9+Qdvfy4AAADscGCP1aSMxEH2jTE4laAw97brXOQerOqSNWKbpWwra2hoaFnOMzZB
p9G6WmqUOYWr97EaHlJWwhIqAAC79NjVp0k3AACAInIPWsym1goFRn9NYKi7cJjwaKvJBYcyumYJ
lWYyyziwt/WkvUw6+ii3lorhmICjmCqVAAC79MyA45svFpBuAAAApaTutBqX3teRgzgirdeI7aol
VFqkbLdaKDdxsGKP3WC0+iBaWlwrAACwQw8MOH5esPSlZ98RAAAACtm7w2rSdf8hio1i+LOo3lYB
x8H9Ss75t8HubVZLxvQfomDAYTVXuqSIKSoAALv0tBocGemHnnr0FQEAAKCclK1WAUfiYHtXUTmJ
qF5WK4BkpnXlFBVp15aytrsDhiv22H18raaolBYqWcgWAHAa6mkjOP77+Kun+cK/AABAcbu3Wk3T
6NVXr9E66kNUZC+rERxpuxWu2N9RWQeqTGX1LbteenVErDILcBqMVgFHcSEjOAAAdulRAceyJWuS
t6cIAAAARVVV1memtU4VUatdE5IMwgH03mofP23LbklRzeHqetHV9u2sbrvbT6FZKoZjR3BQZBQA
YJeeE3BYLLWvvvCeAAAAcIBjZmokDnHILJWYeKv5KQf3d3GF0WZpu6wDDoVm6HgfM4KjiIADAGCX
nhNwLFuyuiC/SAAAADjArq1WtTaThjpkIZXIuGMKcHRxhdFmqdYjOPoPU+axe/tZBRwlBQQcAAC7
9Jwio6tXbhQKCQ4JjOkV6eNj8PUz6vSeBoNeZ9BJFeUVZaXl5eWm4qLSirKKwsKS3Tv3CgAAcBo4
pgzHwBEOGcERbb2EyoG93SLgOJBSU1fboFIfPTEWGasz+KgqyuqEfQw+rQFHXV2DucLeAwIATnM9
J+DYsGaTsI+MMy76y4wx40bExkW1/1ZpqQf2pKTt25su/92feqCmhvpYAAD0QAf3V5aXWryNmuZd
T506to8ufY/CAUSvPvq2uwdSu0XAUV/fuHenqd/g1sVxB47wW7U4X9ghIETr4uLSsluQXS0AALBP
Dwk4Vi5fX11t+7BGjUZ94y1XXzxnpui4uPgYubXsbli3de2qjSuXrSsqLBEAAKAH2fF76bizg1p2
k4YaFQ844vtb1S7dt6tcdA+7Npe3DTgGjPCxN+AI0rbdLcpnfgoAwF49pAbH6uXrha0CgwPe/ug5
29KNPxt5xuA77pn7/c8fvvO/56++/tLeCbECAAD0CDLgaLs7YLivUFRgqLu7R+vJp/zs6prD3WXx
+52brKKW/kPtnaHjF+zedrcwj4ADAGCvnjCCo76+YcWydcImGo36qece6NU7WiitT984uV134+WH
DmYv+nHZooW/UQMVAACnlvy71fDMwaMVDjhiE6wqjKZ3j/kpzXZvrWhoaHB1PXpuLC5R7+nlVlVp
+xK2fxrBcVgAAGCfnhBw5OXmV1XaOG/zsisvdPQgi4jIsL/ddIXcNq7f9vOPS1b+ZmMWg/aorq7Z
tjk5JzsvL7cwNzsvJyc/Nzu/vr7O18/XP9DPz8/H3983LiF21JihRqO3gB0K8ovzc/OzsvJyc/Lz
cvKLi0p0ep1sXr8AX18/Y0hIwMAh/QUA9Cxpu01V5lpPnbp519uoCY3yzMmsEgqJTbAqwJGRahLd
RnVVvXz48f2P/vWUSUfiEOOmVbafvPG3DjgKCTgAAHbrCQGHyWT7EvEzzz9bdJYRowbJrdJcnbx9
93GvUFdXP/vca0pKykTHjRk//Knn/yMcIC+n4OJZ1wubXHPDnGtvmNP8dU2N5ZMPvxE2SewXf8bY
YSe5gsw1Vi9fv+K3tevWbLJYav98heysXLm1vaRvYu8RZww586yxHaope5qT5+62bEpetmTNqmXr
SktPMS3c08tj2PCBMksaNWZYQKCfAADn19gokjeXjZwQ0HLJoJFGBQOOXn2tAo70Pd0o4JCSN5W1
BBziyGO3J+AICLGaolKcR8ABALBXTwg4zLYGHKFhwYHBAaJzeek8ZJfvuN9SqdwuuGT6e29+Kjpu
7apNhQXFjuhGLv11lbDVjPNa8yNLjeXDd74QNrnoLzNPFHDs3ZP28btfrV+7+bi5xkmk7N4nt4/e
+3LSlLHXzp0THRNxypvIBGrSqAuEAzz96CtyEzaZPmvKvQ/eKhxsZ/KeH3/4ddXy9RXl7f20XVVZ
vXL5+pVH6uOMnzjq+puuiImNFADg5LavL2kbcAw+w++nr7KFQtrGB9L+lO4VcGzbUDL76tazAvKx
C7FP2Co43KPtbkEuAQcAwF49ocioqcLGGaoBQf6im7ngomlqjS2pU2Nj448/LBYOsHzJGmGTYSMG
BgY58Lx9XW1duY9sAAAQAElEQVTdu298Ovequ2QXuqPpRlvLlqy+8pKbH3vwheysPIE/qa46/MwT
r//9mnsWzvu1/enGMeRzdNWlt8hGzsspEADgzLassyrDMWysYp8lvPSq0EjPlt2aw/WZ+20fo+oI
W9cWNzS0Fj2N76/38HQTtgoKsxrBkZvFMrEAAHv1hIDDbLbxz39VpWJjSpXi7WOYfNY4YZOFC5bK
mEMoSnZH96SkCZtMmzFZOMy+venXXH77R+99WV+vQHl52W6//LTsykv+sXVzskAbWzYlX3HxTfO/
WyTs1tzI8mhrV/0uAMBppe2uqChrTdUNPuoY68qgNovvZ7VA7N4d3WWB2BbVVfX7drUm3a6uroNH
23gmQ6N19fHVtOxaLA3lJbafqwAAoFlPCDhqDtu4rpjsJNfUWEQ3c/Fls4RN8nMLNqzdIhS1ZPEK
YRMvneeEyaOFA9TV1b/31mc3XHVnRvpBoSiLpfae2/5v544UASEOH6559snXb7vxAWVX/5HvuPvv
enzpYtvnPQFA15KnErZvtF5L5Qxlhiv2tg44UndViO5n67ritruDR9m4jkyI9fyUnIzuNVYFAOCk
ekLA4aXzErZK3bNfdDPxCb36JfURNlk471ehqGW/rhU2OWvqBK1WIxzggbuf+PCdL2TMIRxA9ur/
+Y8H0/ami9Ob2Vz1j+vunfetAgM3/qy+vuHh+59Z8P0vAgCc09a1Vp38oWOUWSw2IcmqAMfe5G4Z
cKwvbbs7xNYRHCERnm13c7MpwAEAUEBPCDi8vfXCVm+88lGtpU50M7MvmS5ssnrlhlOubdF+eTkF
qXttDIDOnTVFKK2xsVF2jB09waG6uubh/zznoADFKcgWuPOWh2x+6tvpuafeOLA/UwCAE9q23moE
x5DR/mqNAh+o+gw6JuDodlNUpO0bi+vqWieHRvfW+fjZcj4jJMpqBEfuoW43axgA4Ix6RMDhYxC2
St62+z/3PdW2YlZ3MOmssb6+PqLjZLd84TzFSo0uXrRc2CQyKqxvYm+htGeffKNzpjZkph/6+P2v
xGmppsZy922P7E7eKxysvr7h//7zwukcJAFwXpn7KwtzWytiajSuA4YbhX28jergsNY+f6WpNjuj
O/b5a2sad22xWs9+5ERbFqQLi7IawaHgUrsAgNNZzwg4bB/BIa1ZsfHWG/+dm5Mvug2Vyu38i6YJ
m/zwrWIj/5ctsXF+yqzZU49zqYuwmYuLePu1/ylS6rKdPn7vSycdX+BiRzvX1tXde8ej27fsFJ0i
LTX9kw++FgDghDassJqlMny8vWup9BtqFZHs2lomuqtNq6xqMw0ba8ssFQIOAIAj9ISAIzwi1M5y
D7JHd8msvz1033/Xr9ksuocLL5nu5mbLs5OfW7Bp43Zht4OZ2bL/KTpOpjPnzjze+il2LPCyYtn6
/3VuT7i+vuHt1z8RTsiehXT+74FnFXnxtN8nH35j8zLPANCFfl9Z2HZ3+Dh7A46+A63mp6Rs744F
OJptWq1AuBMWaRVwZB8k4AAAKKAnBBzSwCH9hN1++3X13bc9cs6ES/9z79MLflicnZUnuk7TerHn
jBc2UaR8o2wNYZOxE0bq9cosmNeiIK9QdLo1KzcWFhSL08nm33eIzlVTY/npxyUCAJyN7OTX17cm
ytG9dX6BWmGHPtYBx55t3XcER+rOClNF65KueoM6Ialjk4VdXV2CI44ZwVEtAACwm0r0CIOH9t+4
bqtQQlVl9fIla+Qmvw4KCezXPz6+T6/eCb369O1l8LZrLkxHXXr5eYt/Wi46buWydSaT2c6UYfnS
NcIm02ZMFj1CY2OjzLmuvWGOgCN9/9XPl152vgDQjbm5uel13h7unkI5bm4qN1dXH29l1h9p4eHu
JTvPih9W3lu9/tgW2LPN1G9oa8f+nPNjf/qyA9NdZau6uro131U3N9FviNUUlaw0Gx+Fh4dny2EV
pFKp9DqDu/ZolZDt6yrGntM6M2XitMj8gzntP1polLubW+uMyvzsGoPe3iImLWQLyHvriBbQ6Qxa
jbtQjqt8sTriXdDUAmrFD6tWq2ULaDR2BXnHcGlqAhcH/B7wVKkd0AIqjc5Lr1EruUqgSxOh+F11
d/eQz5QDXgNNLaBWqYXSFL+rWq27vLeKH1Y++15eOvnbQChNwbtaY6mprj6tF97uIQHHoKFJwgHy
cwvk1jKWITgkMKFPr7iE2N7xsX37xfn6KfbH+LjiE3ol9k/YvbPD5R7r6up/mr/k0stt7zQezMze
vy9DdJx/gO+oMUNFTzH/u0VXX3+p/OMr4DDZWbkb128bMWqQANB9ucjPcy721Pj5kyP9Ghe1WuEF
xWVq4IjDyvsqP9O7WFeT2rrW3DbgGDHR+Ot3pe0+pFULxCV6arWtf2uyDhyutbip1W6i4460gKvi
LSCPqWrq1Rxtge0bKtsGHEPHGr97v6j9R4vubXUOJudgjYJ3WKZRMuJR/jXg6qpyUwtFe3Yurk1v
Kke8C+S9dcxrQNVoz1TY4xxTvqtcHNMCyr8G5PPlPC2gcsRrQAZybvIXQYPSDSuUbwH5TDmkBZoa
QNWgdAvIJlDwrtbVd7sVQjtZDwk4+vVPiIgMO3QwWzhSXm6B3FYsW9e8GxQSOGBQ34GD+g0YnBgT
Gykc4MJLzrUh4JB++GaRPQHH0l9WCptMnT65S+IAT52HUSaffsYKk7mooLjSrMxU3uKi0nWrNo2Z
MELAkeZ98xMBB9Cd1dfXlZYV19QcFsqReYGHh1dhkcKzQY1GPzdXt6LiAqEoeUq8pLTomBZY9F35
FbeEtuwmDtFV1RRVmtr7yVJ2Ezw9j7bAmX1i2n5ry7oCm1vG6OMnP38XFilcOl2eEJavgcOHj04k
+eWHopv+E9GSefXq62lpKC4vqW3n0XyDrMbCpO4qUfCV4O1t1GrcFX9pyRPCZeXF1dVK1gqRnSW9
l0Hxu+ptMMp7q/hhNRptWVlJlaJnhuWHRr3eW/G7ajD4eLh7OqAFNGXlpVVVStYOk28ig95H8buq
13l7eekUP6xarS6vKKusNAlF+fj4Kn5XdTqDXqf8m0v+djWZKsyVCtdIkr+3Fb+rp7MeEnDI3w6X
XXXh04++IjpRfm7Br3L7eYVomoCqk2HHkGEDp06fpOBMlslnj3/9xQ9KSjo8ETfrUM72LTsHDukv
bLJsqY3rp8y84CzRiQKD/KfNmDz9vCkhoUFtL09LPfC/D75etmSN/Sn72jUEHMJL5ynbedykUX5+
RqPRW77C5QssP69o1fL1vy5aUVFu79+59Wu7S3FfAGi/3KzqzDRzVNzRwQhubi7Dx/stX2hLsjBw
hNWY0O0bS0T3JnOcnZvLkoa13u3RkwN//rq955mi4rza7mamKdxfAgCctnpIwCGaxg6c+d6bnxYV
ds1nApnlrVn5u9zeePmD0WOHnzPjTPmvSmXL4NK25BHOu2jaB29/LjpuwQ+/2hZwHMzMtm2FVPnj
QsOCRadQqVVXXnPxX6+95LiNHBcf88iT91x6+d5HHnguJ9uuQDQ9rbUp5M9atWn+ia65ZVPybTc+
IGzyr//cMuO8Ts2G2sndXfv3266+8OLpx1weHhEqt6HDB9x+9w2vvvD+l5/+IOxgsdTKdo6NixIA
4FTWLi1oCTiksWcF2RBwuLq6HBNwbF7d3QMOad1vBVYBx5kB7Q84YuKtTgVlpLKcFgBAGT2nuIDs
fP7lrxeIrlZXV79y+foH7npi1ll/fe3FD+xfhuO8C6fatl7sb0tWmUy2fGJYYuv8lGkzzhSdIjgk
8N2Pn7/mhjknj5AS+yd88NlLCX3ihB32px0Qp6sBg/t9/NWrf043jnHzHdc+9Nhdwj57UtIEADib
NUus5sKMnhyoVne4UolMN9w9Wk84Zewzm8rbO9ejC63/zXqh3PH+Gm27Pq6oVC5RvVtHcDQ0NBwg
4AAAKKRHVU+cffH0xKQE0T3IcOGLT77/y/k3vPzcOyXFHag6dgw/f+Oks8aKjqu11P2ycJnouOZJ
Nx3l4aGdYuu6th0iG+TFNx7r1Tu6PVf29PJ4/Ln7dTovYavqqsN2jgFxUgOH9H/xtUePmftzIlOm
jren5ou0b2+6AABnk7KtvCCndX1Trbvb8AkBooOOucmWtc6xQnnm/srcrNaCFGqN26iJ/u25YXS8
rm25rkPpVZaaBgEAgBJ6VMChUquefPZ+/wCFFwSyh8VS+/XnCy4974bXXvygtLRc2GT2pTOETRb8
sFh0UHpaZtahDqz01uLMs8drtUqXFP4T+SNefuuJsPAOTIQJCvK/+oZLhR3SbFpQxqn1S+rzzEsP
qTUdmMJ28x3XevsYhK3S9p2+I2UAOLVlC61C8PHntCsXbmvEOL+2u5vXdGA5kq617Eerxz7mrHY9
9l59rf5YpO2mAAcAQDE9bf1LXz/jk8//u0Mds05w+HDNF598f9kFN27auF10XP+kPnHxsaLjZFqx
K7lji7AsW7Ja2GT6rCnC8a66/tLIqDDRQTNmnaPR2L6wW2G+03zWVMp/Hr3Dw6PDC93PuuAcYavc
HIWXPACAzvHbj7ltd0dPDnD36EAFroAQ95gEq4IU2zfYPuqzk61cZBVwnHFmgFp76hk6cX2t1ojd
t8vG0z8AAPxZTws4pD594156/TEFlzJRitlceefND8mkQ3TcJZfNEjbp6CCOJb+sEh0nQ4ekgX2F
g4WGBc+5wpYyK146jz794oWtKiuVXBOu+5vz1wvDwkNExw0c3E/YymxiAjYAp5S225S5v/U3mJde
PWlGB4YZjj8nsO3ujt9LqqvqhZPYt8uUn906Q0c+9nHtGMTRd5BP2939KYzgAAAopgcGHFLSoMT3
P3mhnWUaOlNDQ8NrL37w38dfEx101tQJeoNOdNxvi1dWVx1u55XTUg/YNj/l3JmThePN+esFKrWN
Y3N6x8cIW1W1uwF7AJXK7a/XXiRsYs8yKFWV1QIAnNMv31qtHjL90nDRbpNmWAXK65cVCqfy6w9W
HxumnB968uurtS69+7VOUWloaNyzgxEcAADF9MyAQwoKCXzj/WfGThgpup8F3//y3dcLO3QT2e2c
fcl00XHV1TWLf17ezisvW7JGdJyLi8u5nbLE6eSzxwlbxcRGCltVV51Gfe+xE0fp9bZEaVJAoJ+n
zkPYpLGxkYwDgJNa9G22PIHRstt3oE94jGd7bugboJJXbnvJMRU9ur9F1uHOsLH+Pn4nK8glH69K
1frhMyvdUlXpNCNWAADdX48NOMSRdT2efO6BR568JyKyw1UbHO2lZ97ZvmVnh25y/kXn2rZe7I/t
nqXy26+2FOAYPW6Y0egtHGzi5NG2jWFp5uNr+z2sOp2mqEybbtdavwGB7Sqhf1zMUgHgpMpLatf9
ZlWt6bzL25WqDx1vtcjXvl0VBTlONmYw91B1yvayll03N5fJM082Q2fQSKtK8Pt21QgAAJTTkwOO
ZmeeNfbjr169676bKNkbVAAAEABJREFU/PyNotuQp3r+78EX6uo6cNZC3v+Jk8eIjtuTkpaWeuol
KvbtTbdtfsrUGZ0xP2XEqMHCDt4G22uyVJ9OU1RGjxsu7GBP1HW61ToB0JP89HVW292zLwxVa079
EWv4RKuAY9Uv+cIJLfnBqszqWeef7KzSkNFWS8ak7TqN/sICADpBzw84xJH5HefNnvrV/Hfvf+i2
xKQE0T0U5BUu+P6XDt3E5vVif/j251Ne57dfbZmf4u1jGD9xlHC8+L69hB20HV8TpEV9m4HHPVti
f3vfHfYsFVxbVycAwDltWFaYc6h1np1Orz7nwlNUo4js5Rnbx71lt7Gx8dd5tpxm6HKLf8ixWFr/
UPbuZ4hLPP5JBXcPt76DWnNw+ZBTtjA5EQCgpNMi4Gim0ainzZz81gfPfPDZSzPOO9vDjh6vUj56
78taSwc6dUkD+9q2Xuzin5ZZLLWnuM6i5aLjzjn3TFdXh7+KZETVq1e0sIOHu7vAqfTpGyfs4+FB
OwM4HTU2iu8+yGh7yZwbY91Oulzs+X+NaLu7eW2J081PaVZlrvv1e6tKHJf+7fiFvYeP829bgGNv
coW5/HQ5hQAA6BynUcDRIi4+5l//uXnh0s9ff+/pm++4dtKUsYHBAaIrFBeVfvdNx6qNXjxnpui4
U5Ya3bsnrSDPlsrtMy/ojPKisb2ibV4/pZlGqxY4lYREewMOtYZ2BnCaWvhVVkW5pWU3OMxj6kUn
nKzh6eU2eZZVrYqfvz4knNY3H2a23R0/Ncg/+DinkcadY7WI7IZlRQIAAEWdjgFHM7VGlTSw76WX
n/9/T93z7Y/vzVv88aNP33vJnFlxdqwnaoOfFyzt0PXPnjbRtlqbP/7w60m++9tiW8qLJvZPiI6J
EI4XFGx76cpmbiq78pHTRGhokLCPmnYGcLqy1DR8855VP/+yv/c60SCOmXMi3D1av1eUf3jVIqcs
wNHsYFrl5tWtaYVK5XrBX48ts6pWu5xxptVf86ULnGzJGABA93f6BhzH8PX1mTh59C13Xv/BZy/9
vPyLJ559QGYffRN7O3r+xf59GeVlFe2/vkrldsFF54qO25W852Bm9om+u2TxKtFx587sjPKiwr4K
Gs3UKjeBU7F5kdcWBEkATmfffphZXmo1iOOc2ccZxOHiIi640qr//9W7B+qdfLHUT15Pb7s767II
rbvVJ6hxU4M9da2j/PYml+dlUWEU+H/27gUuqjrx//+Hy8wIzCgwyD0uiuAFdgVKFENN/JKUlza1
XbVval9L8+ulXXUfX2m/3+i3/3C/q7ap/Updf5l9U/ebWXkpjQ3TMBELZANNEOWyIJe46QwgM1j/
MwMqGCCXwTz4ej5mt/HMmTPnfM6Zw3ze5/P5HAAWRsDRBrXaPmpCxNLfPrvt3Q1Hjv/vuo0vL3h+
9qgxoWq1g+gFaV9/26X5n3zq8e7dL/ajvZ+2Of27sznd6J+iVCpiYieIu6LnI2hYWxNw3Jm9fU8D
DluCJAD3sWv119/ddLHllIUrA13cbs/on/o3v4Eet863uqvGQ38rEjL37dfV/zhddfOfUpbx9L+3
Gh185gLflv+U6YiqAIB7HAHHHdjZqUaPDX/2+dkbNr/yydFdr7/1/z02NdpBbS8sJ/2brgUcWhen
8RMjRdcdPpTU5lCj3bt/yoRJY+3s79KIkv163ILD2tpK4E56HnBYCcoZwH3t4J7C/BzdzX8OcFb+
n7dCW3ZUCRiueXblkJZvee+Niw3X+sJYm1v/lN3yn79+zv/m7VQiJ7kGhdy6f0rDtet//4iAAwBg
eQQcXWBtbR3+0C/WvLzi4yM7V6x6zqPHAxY0yc/r8nWbGU89LrquVl939O9tjLVx9PPuDMDx+LS7
Mbxokx9/FLgLFIoeDxFKvgHg/nb9uvjT7zNbTpEq9ovjhjY9j53ltf5/Hmp5J5F/Xqr9YEeB6BOy
M68e+eBWZ1gbG6tVCcHCNM639b/9rlWmc2D3P/VXuTU4AMDyCDi6o18/1czfTN29762FL8xVKHs6
6MCV6iuii34ROqJ794v95MDtQ42ezczuRv8Udw/XsAdDhHxYWVHzvhvuwj2DAeAed+Gsbs/WVgNS
PPmM7wcpj7zz2cNShV/Tv1WUvPHlc6IP2bYuu672VnIxZET/j76e+D+fR/kNaTU++gdv5wsAAHoB
tZHus1XYzvu3X//XH1eJnqmqqhFdN+PX3WnEkZGWddtQo93rn/L4tEkCAAC05Z3Xc79tMSCFxMlF
+cCg20fy+uyDmjOnqkQfcqXK+OffZ7Wc0t9R4eLeqkPr/7xxsaKsQQAA0AsIOHpqQnTkjF9PET1w
9Yrux673wej2/WIPfpTY8p/HjnYn4HjsLvZPAQBAXhobf3xp0ZmL3+k6mOfLI+V7t/apdKNJcmLZ
zs0X23v1u3/UvLMxVwAA0DsIOCzg31c8270OIzdVd70Rh1KpmP5krOi6w4eSGo3NzUezvv2uG/1T
Ro0JdXXTCgAA0I46feO/z0r55H//2earRw+V/GlVluij3t2Uu++dNgYWuVxY94dFZwQAAL2GgMMC
FErb6U8+Knrg2rXutNWc+Zsp3Rha4krN1eNfpDQ9/6Jb/VNip0QLAADQIWPDj6/94dzvF3xz+Z/1
NydeLqh97Q9Zr/722+vXRR/25qvn163JLL98a8MTPyx+cfbpmkqDAACg1/R0gEw0cXQeIHpgwIDu
vN10v9joyGOfdzmk+GT/36NjoqQnn3/2pegiB7X9hG7dpBYAgPtQ2onKf534patnP62rqqz4WtX3
98vwE0c+uCw9PLzt+jspCi/W1tf16UQHAHBvIOCwDBcXJ9EDDmo70S0zZj3ejYDj69SMkstlFeWV
3Rjf9NHHHrFVcNgAANAF5ZevSQ9x/ykpqpceAgCAu6KP1FQ/fP+T0PBg/8G+4mdSW9v9Xy0DezCe
xcjwYD//B/Lz/tnVNx78KLG+vjvrPHU6w4u2gxvRAuijbG0V7q6eP3R9POwOWFlZKWwVD3j7C4uy
tbWVlmxn5yAsSqlUubt5/fDDD8JypPW07bUS6NfPXliUStXPTToGLFwCprW1fAnY2FpZW0srLCxK
peznOtDDwiUghI2NjXxKQGU70N2yJSCxse6VErC2tlZaerGmEnBR/vCDhdsiSatq8RKQjqveKFjp
TKhUqJydXIRFSaes3ikB294oAelU4ORk6bEIrYQFV1Wvv1pdUynuY30k4Pgq+fRf/rx17PhR8559
atiIQHHXlZeWi+7qXv+Um556evqf//iG6KJPDnwunfxFFwUNDQgI6tFwqn1YP5VSdNeV6isCAO5V
P1y/Xn2lymCw5OgJUs12oIv79xVlwqL6awZItYWaK9XCotzdPKXfi5YuARupwtwLJdDfxsa2usbC
92dxc/WouVLV0GDJ/jVSBUQKTSxeAhq1xlahrK628O9714HuV67WNDRYshmOjbW1u7u3xUtA7aCW
qmFVli8Bt6tXr1yzaAlYW1t5evj0Tgn0q6quEBY10MVNqjrWX7NkiyRrKytPT8uXgL29g10/u8oq
C5eAi9a1rk5fV18nLEeK+by9/XqjBOzt7Csqu3wvhY71RglIfCxaAtcbjeL+1qf6Gnx1/LT0CAsP
mbtg1qjRI8VddPpU90cFd3LqL3rg0dhH3tr4ju6qvkvvqqrszo+/yVMeEWiHdCIV3VVaauHzLwBY
0A8//iDV6yxbtVPYKn788cdr1yz8M9HOzk66bmnxxUpXrS1eAra9VAL97HpjsU0lcM2iVTspiOmN
VVWpVFZW1r1RAgbDNcsu1traRvRGCShV1r3wLbh+XSqBBkuXgHVvHANKpVI6unrhGLjeYOkSMN0u
4Edh8VWVTrBKhVIWJdDE4suUMnTpi9AL34JGg+lEYPESsOqNUr1v9cG7qKSnZa5c+l8L5rzYjRE0
uyf/0j+PJZ0U3TXAsUcBh1KpmParHt3DpZOka02PPk7A0S61uvstosvLLByxAwAAAMD9ps/eJjY3
59IrL62f8fizb/zl7fPf5YpeU1/f8IffrxU9EDDET/TMk7Me68b9YrsqasIYjUYt0A6HHgQcZ775
tqb6qgAAAAAAdFefDTiaSBfG/3fXx8/96+9m/2rx9rd25V0qFBZVX3dt5dL/KsgvEj0w5uGHRM+4
ug8c/8gY0csemxot0D47O1W3YyYpJvufHR8IAAAAAEB39fGA46aif17e+f/+95mnlj7z62Vvb9uT
cuIbna5rg1b8VG5O3tLn1mT+4zvRAwNdtYMCLHDzl1/9+nHRm1wGOkdEhgl0yNPLXXTX+7s/PpuZ
LQAAAAAA3dKnBhntjLyLBdKj6blUHR06PGDYiCHDhg8ZOiJQ1bm7YEgX20999c1nh7/46vhp0WOR
UT1tvtEkLDyke/eL7aTHpk66C71g5C5o2ODiohLRXYsXrB47flRAgP8vQkfc5VFyAQAAAEDu7ruA
o6XLxaXS4+jfTzT909nZ0c3D1dnFceBA7UBXrYv5/21sbJpeLblcln/pnxeyL6Z9/a2wnDGRDwoL
eWrOtD+/+n9F73h8+iSBOxkS5H/zcOqepjsBdXJm6Yjdn/iuAAAAAADc5wHHbaqqaqSHuIvcPVxH
P2yxgOPRxye+sfHtOr0lb+HWJDQ8uCedL+4fgUOHCAAAAADAz+F+GYPj3rTo35+xsbHYLlAqFdN/
FSt6QewUhhftlGHDAwQAAAAA4OdAwPGzCQwaPGnyOGFRM3/9uMVHyrCzU02MiRLoBE1/9cjwYAEA
AAAAuOsIOH42L65+Tliaq/vAqPERwqImPTq+k8OvQjLzN1MFAAAAAOCuI+D4eYweGx4ycrjoBU/+
eoqwqMcYXrQrxk0YzXglAAAAAHD3EXD8DDw83X7/0lLRO8If+oWf/wPCQnx8vYJDhgp0mpWV1YpV
lm+bAwAAAADoGAHH3aZ1cdq89dWBrlrRayzYS2LKE/8i0EWRUQ8xLCsAAAAA3GUEHHeVo1P/TVsT
3DxcRW+KnRptr7YTPWZlZTWZinq3/Pb3i3p7LwMAAAAAWiLguHs8PN3+8n//6OPrJXqZUqmYOv1R
0WMPjxvl5DRAoOvs7PutXR9HxgEAAAAAd00fCThm/+uT/xI73s5OJe5VT8+f9f6BvwYE+ou74qnZ
U3t+v9jYqQwv2n1Dgga9+7fNj0x6WAAAAAAAep+t6BMeHPVL6WE0NJ5OST/+xckTX57WXdWLe0NA
4KCX4lfctWijiav7wLHjRp04niq6a4Bj/7HjHhLoAXsHu//zp99nfTv1w72ffvH5V43GRgEAAAAA
6B19JOBoolDajh0/Snpcv/7DN6f/cfzoyRPHTlVXXxE/B1tbm4fHR0yZHjNqTGjPG1N0w5NPPd6T
gOOxqZOsrenBZAHBvxgmPZa++OyBjxK/+PzEpdwCAQAAAACwtD4VcNxkY2MdMSZUeqyOW1KQV/Td
2Zzz3+WeP5d7Ieei0dDrV909W+oAABAASURBVNEf8PF6fPqkx6ZN+nkHsHgoYqSf/wP5ef8U3fLY
NIYXtSRnrdP8hb+WHnp93bmsnKxvvzt/7kJN1ZX6+mt1dfX1ddd0unulzREAAAAAyFHfDDhusrKy
8hv0gPSIndpcXf/u3IXzZy9I1f7SkvLLxWVlJWX19Q2ixwIC/YN/MXTYiMCQXw6VAg5xb3jyqcdf
++8touuCfzFMCkeERWn6q5O/OSB+Jj/vp7ekVtuPGj1SeojeMWp0qFrjILpFqVKKnunJpzs7OwkA
AAAA6K4+HnD81LDhQ6RHyylVVTUlxWXSo7S0rLpKp9fpavV1uqb/6mp1V/V6fa00m73arp9SpVBJ
dUCF9D/p4ejYX0o0RoQEjQgOsnewwG1ZLW7ylOgt/3dnnb5edNFjUycKyNOYhx+UHuJn8vN+OgAA
AID72X0XcPyUs7Oj9JByCtHn9OuntLXp8i5WKhWTHh0vAAAAAACQDwKOvuzbM2evXtGJLoqOibKz
7ycAAAAAAJAPAo6+7OMPj4iuuzleCQAAAAAAckHA0Wd9X175+ZEvRRd5eXuEhocIAAAAAABkhYCj
z/rw/U9F18349RQBAEALVlZW1tY2EmE51ja2VqbbultymabFWtk0rauwNBsbC5eAeWlWFl9VafOl
3WX5xfbCMWBrY2Nl1QvHgLW0WCtZlIC0wN44BqzlcwyYS6A3zgPWvXQM2Fi6BKRCFb1RAja9UgKi
F0pAWqjohRKw6a3zgHTM9tafGGEhP/zw448//iDuY1ZVNY0CfU5u9qXFz/6+ocHQpXf166c68Pf3
7OxUAgAgWxEjJwuLGjxoqBDSDyZhQU3pRuP168KiTFU7Ia7/YOHfdtKq/mD+zSgsx1wCto3XLfwz
TGYlYGvb2EgJWLwEpODIShYlILHtjRKwMqEEeqMEfjQXgbCo3ioBa6vr1+/HErh6taaiskxYjtbF
6dPP9wj5oAVHH1Re+v3K5a90Nd2QPD79X0g3AAC3MRoNZeWXGxquCctR2Cq8vPzyCy4Ii3Jy0kpX
1yoqy4VF+TwwyOIlYGureMDbLy/f0iXgqJV+K39fYclft5IHvP2/ryi9dq3LN57vgJTvSAWbl58j
LGrAACeVsl/59yXCory9/Cqryuvr64TlSNeC/X0DLuVlC4sa0N9JpbJ8CXh5+lZXV9TV1wrLkdIo
f79Ai5dA//6Odv3spe+ssCgvT5/qmqq6Or2wHKkaPth/qMVLQKMe4OCgLi0rFhbl6fHAlas1tbVd
voNBx4YEDLd4CajV/TXq/iWlRcKiPNy9dbqr+tqrwqICA0ZYvATuZwQcfc23Z85u+O8tVZXVoutm
/ob+KQAAAAAAWSLgkLf6+ga9Tl9bW1err8vP++cHfzuUm3NJdMukR8d5P+ApAAAAAACQIQIO2Uj/
JnPF4pdE77C1tXluydMCAAAAAAB5IuCAyRMzH/P0chcAAAAAAMgTAQeEnZ1q/sJfCwAAAAAAZIuA
A2LZ7xYOcOwvAAAAAACQLQKO+924CaOn/upRAQAAAACAnBFw3NcGumnj4n8rAAAAAACQOQKO+5eD
2n7D5lcc1HYCAAAAAACZI+C4T/Xrp/rLm3/0H+QjAAAAAACQPwKO+5GtwvbPG/9r2PAhAgAAAACA
PsFa4D4TGDT47ff+EhoeIgAAAAAA6CtowXEfcXIa8OyiOU/MjBUAAAAAAPQtBBx9n7W19agxoY9N
nRQ1YbStrY0AAAAAAKDPIeDoaxyd+qvVao3Gwc19YOCwwcNGBA4bHsitUgAAAAAAfRsBh2yEPRiS
/M0BAQAAAAAAfoJBRgEAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPQUYBAIBlWFlZ
hf5ytEKhvOOcNtY2zs4D3Vw9hUU5OKitrax1+qvColy0rj7eg4yNRmE5UglotQNdB1q6BOzVNjY2
V3VXbk65XFL4z6I80Qt+GfJQv372orusra1dtG6uAz2ERdnbOyhsFVeu1giL0joP1OmvGAwGYTlW
VtauA91dXNyFhVRWlede/E70guFDf+nrE1Bbq2swNAjLkc4Y0gEgHQbCouzs7JUK1ZWr1cKinJ1c
amv1DYZrwnKshHBz9dJqXUUXSUfjue8yRC8YPCjIRdv2MenkqK2rr21osGQJSDzcvZ2dBgqL6tfP
zq6fnc8Dg4VFOTk619fXX2uoFxYllYCTk0t7r167Vv+PzNMCnWZVVdMoAABAXxExcrKwKJ8HBpWV
X+74R630++zXM58NGznmi2OHBwxwEndiZSXVb22uX78uLMraWqovWP3www/CoqTIQFrmjz/+KCzn
rpWAh4eX9EEnTibtP7S7Cwtq7QFv/+8rSqXf2dJzR0fn2bOeeyh87MlTx9QOGtFd0opa2/RCCUgl
a9ULx4C1zQ8/WvgYkNja2DRargSkSp2n5wMZ/0g9nPhRSek/RY9JC5T29agHHz53PlNpq+idErBt
vG7hyoiUm0iHwXXZHAPdKQEpbw0JDv36m692v7+tvr7utlc16gFS2ltaVtzp5ZlOR9I5fPRD477/
vkxfq2tznnuqBDpmPgasr/9g4dPLz1ICUpgVNXbS19+c2LN3e1V1hbjrtC5On36+R8gHAQcAAH3K
3Q847O0c/vjyG58e/vAfmd8I3HvcXD0mxzxxKT/nowPviW5pGXBs+NOOL45/lpZ+0mi0ZJMWWITj
AOfoiY/b2dm9/sYrosfifv/nf/4z/8sTn9e2U+PFz8jeXj028pEhAcP+T8Jvb3upGwHHwvm/VSr7
fZ506GepQqNjUgISGhox+V+mr1j9r+Kuk13AwRgcAACgR8aMfiT3Yjbpxj2rrLzkw493/cvEqaLH
QoLDq6oqTqUeJ924N9Vcqdr30f+EjAhTqfqJnnFz9Rzo4nb4s49IN+5NdXX6v39+0MFeLeWPomes
rW2ixv7L+x+8Q7pxb2q83vj1N19dLikKD40UuBMCDgAA0CMRD477x7dfC9zDdPqrUswxNOgXomdG
jxr/j29Jsu51Gd9+HfFglOiZUabvNfv6Xiede0ePGid6ZtSDURn/4Bx+rzN9rx/q6b6+HxBwAACA
7rOysnJ21hb885LAvS334nk/n54Ouec20CO/4KLAvS0/L9e7x1f1vTx98vLZ1/e6/PxcTw8f0TPe
Xn75BTkC9zZpX1t8VOY+ibuoAACAjthY26gd+vdT2bU3Q3+NozWXTO55KqXK3t5hQP87DwH7U7Y2
tmoHjUrZz8FBY2NjI3Bvs7G1cbBXd29f3+Rg52DLvr7nWdu0sa/79bNTKpSdPwAcHNR1tbUC9zbp
3KtWa+64Ww2GhvprdeI+RsABAAA6ZGWlVKo6rNZaCciBra2ie0MzWFlbS8eAtbWNlRX7Wh6kem8P
h+GQdrqAHEh76rZ9rVAorW1sO38A2NhQJZQH6Qx8x91q8XtIyQ5HMwAA6Mj1641V1d93cBeVH4WF
75mH3iDtJL3+avn3JaLrpJ/UVdUV167VW/yurugl0s7q3r6+SboOLCAHRqPxtn3ddBeVzh8A9XU0
35CHH3643sPv9f2AaBYAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDs
EXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQc
AAAAAABA9gg4AAAAAACA7NkKmTEU7It/dm2Woa3X1GNWvL052kN0kuHC5hXP7iwOmPf6lmWDVG1P
QcfupRKr+HLNzPUnRMTLH7w0yUV0nf5MwovLP6we/ruNm+Z4y2zvN1x6b8GLW3O85u5YtzhELe4p
Pd0v3adLe/PZRUeqwl94b1OsB99nQF5sXYaOm/fkxKFudkrj1cuZR3e+n3y+vumlfoNDJz4xKXSw
t7OD9FL+xczTRz85fflK8/tcI6ZOfyJssGd/heFq2cXvUj45mJypEwOG/ub/vPCQY8tPKEta++dP
zzfaekQ+93+etPti86bdBY23rUP7LzWvSchTy1eNdatJ3/HHnVkV0gS7wfN+u2SiWxuzFhzY8Kek
y3V2no/8auYTIb6O9qK2Mjf1o7/tzqw2CmHvO/0/fzfOs2lWY/33xedTP0/8JLO8TqBtCucHl6+e
/Qv7ltOMuR++9qfj5fbt7mupnB/7j2WRxg83/elkubHF69KO/s9fD3X46cdcPfPmnz+oizXt5Z9M
fy+1MeiFuOdH92/+9JqygvNfJX781cWSNg8WdEjaoStXzx7Waoc2fWvKXaKX/3GaV+13e/60/ZtC
qWw1QS/8fsHgzL/+8aDtrNULwso/+OOWb0qa36EJm7N8xbDiv/75nfN+T//nwtBWh4GoSt68YXvu
tfYOA7N2zzwuIS0WaPqS5qYf+/TjM9KXtPk80GoxTUeITqCrFK7Bc56aHjHE2UHU1+Rnffz+x18U
X/vp2VjhOmblb6cPOPnm2vSAVb993Ffx0yWZdvfOquAWx5Wxtuzy+dTP9h7PLmnUPPxvv3vOK2vj
un3pTfs3dP5/zvXK3L7hE+d/bf9swD6VCdkFHDc5+AS6KltPcg50VAqgQ5e/XDln/WlVRMKul6Lu
bn0bANA59l5jXlj4uE/VmS/+93yFW3DM2CeW29b/cec3UtXRJXTm8rlDr2Se/Ph4YcVVo8J5cIib
s70wBxy2rjELl88dZsxN/XLXd4UVUngR4DnAzlboGusKjr711hn7/kMff2qcR+4nu48VX6kvL+xh
RdTOKyzAruDb3AG+IwdrsiqkH771xYm73syUPlEoXCKmzw0zJv/vp+lVUh2qsa5cqghpIn61YH6E
7XdfffxxkWJoxMSJ8xaILW/uzL1mXpzx8lcffPztNYWz6+BfjJky72n7Wy+hbTXfmXbljTpq45Vi
U1l3Y19XZH7yVtWXpipS/8GPPxXtkf/J7s+LTelSY/XFeuEjPTEWH33/k8yrN95gni7MdSpDftLO
zy8a7Zx9Ah565MkFLrZvbpCSLIHuqPn2491f3Qwdmr41zRwCxj3slbW7oMU3or4gPVcXMWyoj+ab
kqZqp51riJ+mNj/jYnMttP67zz9IvFB/8w0lxXf4QnVw5rm1wPzGAa5BEWMfenS+l339pp3nzevb
5hGCrrIbPGvh0xM1l08dOHq+0TNiUuT8fxN1f/lbB7FCY9mZnVuKB5hOupqwqTOjbM+//1FKiWmf
mHe3nWke03F1ulyhGRwS8dDoaQtc7N/ccLC6vQV2fDaAPMg24AienbB1mi9XZX9mSufIaXNFuXuk
E7sCbdMMeuz5Gb7Cf4hGAECn9Bs8dkyAKHh/+98+KZcqFlmFjc4rx0c+7Jaxt9huaNhg+6qTb73/
6Y0GHdmpN97mEhLz+DDx3f++teHmhdnMjKb/GuvLz5+XfuDaPWw0DqgqyDx/8YroqQFewUPtyk98
9fXgpx6N8NOkZ+qM4lpJwUXzxWQQ5MygAAAQAElEQVTbwUNiDMb6ktzz6eXNdSOFa9AjIc41qdve
ej9b+vQT56vsV/9r2NiAT3KzzLW4xiv5F9PPmxp0pObW+/x+ZkiY14BcC6xn32U0lpl25W1pQjf2
tVF3OfO8+ZlG8XC9GFBVnHk++8a7+kn/Mxh1hbnZ6VWt32YOOOqqCjMzTTOnZhYrvJY8EjbU4/jl
izTi6A5jnWl/FbbeoaaaisFYVVKlCRvrm1iQXXHrpWsXMy9eCRsc4tUv9bwpubB3DRrsXH/x8wJp
ngGmGerN36nOX3Pv4MzTtEfNC8yUFph14nz5f/z2iZAwT/vzBaK9IwRd5BIwJsKt8dtd/7P9tOlM
mF6m+M8Xgh8JcUo/2UHCUX0x15xW2Dq5jG809C+/+F32+RtfQIUp4DAfV5nScZV94kzWld8ueTQk
2ONwcnvL6/BsAJlgDA70iDY8dvGyeU+EOwmgTSrvqDnzFs8ZRxwJoJNs+/t4OYuqgou6pl+p10ry
L9cpXH28NAphvKJrVGp8Bzv3+8nb+vkM83U0FqfnVhnFXdDPJyxoQFXW+YKLmeW2PmG+A+70Bnu3
AA97KfJovihtvHr5fLnR0Wuwi93tSx48LNhD2lSJgFzYuvgGD3VTiEZ2Wi8wVmV+dVEMGxfi3OrK
7JX8rItX7QYPcTV3QbB18fN1MV5Oz9V1cx90dOb56SoJWFo/lwBPR2P5+fzmPVhXnltSZ+fh52ov
gK6QbxeVO2koSt134OPjmecyi/VK14DwsOip02IneHfrKrL+wrEjew+eOpOWU2pw9AkJioiZPGtK
+M1e/bqTbz67/EhV+MK3N91oVNJQ9umqJWtTjMJ36pZ3nhvR/Kn61PgXVx2qHrVmY8KMDkd5uPPK
3xwwYl1CZPnhbQcOp2UXVhrVHv4R85esnBF0+2bqilIPNi+wSuk6PDw4dELU9JjwOw9MoLv06bZ3
9x+7lFtSYxAKtYdrQGBI1K2VaWcMjoay1H173j+UnpFTo/QIHDkh+ul5IQWvrFib4hC76c24SPMg
EbeGjUiYrkvesScpNS2vyqBwDgybtXTJrFZNQvQFx5IPH0s9k3mpsKBGL4RS6+oTHPHsstlRfl0a
b8JQsDvu6ddyzItMjZs8rXmy9rbuKgZ9/qm9HRRpizWP1SXt2pN8JjOvVO+/aNe6p4OUdzxabq6G
+5Ovvh0X0mJP9aAwbzGWnDzQYWG2RfqIxCPJxzLP5BSXltQ27ejhY2YuXhbdiWYXBtMn7kw6k11e
qjcKpaOPn/eIMdGxs6NCXcw9xn46BsflpGUzN2ZoJ67fOlt5bM97h7LO5ZQbPAKjZs9eNMNcULpL
n7+zZ29i+rkSqfwDo55fsmzqoFsr0uLt4tiNkvENjIiMnTUvekQnuh01XM48vOdIclq2+XP9R4YH
R8XERkd608QEuEco+g2wE4Z63c36vbG+3ihs7e2kWkb1+c/3J/s+/dTvX328LDcz8+svvso4X9VU
G7Gz728n6nVX6u/K1XNT/5T+FZkFJdJ6flduP/5GL5X22dv1k1KLupur12h+7mx347e73bC5f9g+
98bcZV/v/YqeDh1TDJyw5K0JN/7Vmz3klfZD57+8Yf6NfxoufPzHLcmF5ueOYQs2hd14wVh89POs
QppvdJPCc8KKWztUVCW/tWF787X4xiu5Kemjnn5krGf6sRbv0BWkF9SHBAR42BZeFJrBw1xFwSfn
r97cAc6jF8aPvjlzXeZf171zooNGFh2deVqzdX04dlyA4mrad81f0raPEI6ErlGYitpYXXej3IzG
a9JzRX87CwUc/QaPevRhN8X3X2WbejsK9F19M+DQZR6IX7X9dKXpuVrrqm4oP3f8iPTYNeaZhISZ
I7pUj6nI3PJSwq60WvOyHN01tYVpqdJj7zsRK9eveCLIVL3UBAYHaI+cyE6/UDnNt2mMMF1eco75
9FiQdeayYUSQuaanKz6TWS6Ef2iwq8oyK2/Up+2L25Z8Tm+a01lZXlWSl7Q2rkSXsH7+rQp5Q37S
2mUbk8xtZqVowL2h+tzxo9Jjf+LCTQnTOqrB6jK3LIvflWWqtQaERwzxUOoqywrTjmwtcQgNn6dp
7426S++vemmzVGJa/1ExYVpRcyHxreUnw0a1PXfthT3rFidmVQmFs4ejsqSmKid16/Kiqq3rloff
qLrrivdvfmtviVRzdnIPdNBXlpdWlucePxiXkjVrc/zyLjQeUapDYuc+qTz8ofRxrqOejGhKo5Qe
IT6arhVp85q/8+r+4zl64eDs6+Xj6WTax504WrrG4oXZlob81LfX7svVePlIyZGmtipf2uri0x9u
PJ2SmbD1xSjPDt5qKDi4bvkrqdLPBbVv4MOmjKCmJP9S0s7tusCw0Ec7HBJHV3R47UtJKeWmgtIq
Sktykl575WzWqvXPi10r1x8uuFn+OYdfeUkn1sVPbZ0J6oo+fmX1iUzl8DEh0YGGksz0pD0bk46l
J2xdEeXZ0eeWHHszLu5IrmmYYlOOo67MO31Iehw5PC9+/bIQMg7gnmesytq+7j/2OvsMHhocETZx
+fjHS77621sftWy4fjeY+qdorp7/rrxONJbkZpVMHnejl0rXNf8UM4/B8V3jAL/giACR+v7HX5RT
PbqDVmNw9GoP+dYjLBh1lysaW47BUSicB4eFedYd27fXPGosuqf1GBz1FaYRN27UVIzFJ766HDEh
cmh6Vot36C5+W2B8cvBg5y8L671CvETh4cKKW9+b1mNwSEfIVdEzLROT+gLpC2v6yvdrWr02jhD0
VNOx0MPaaqvgrOZC0u7PC64IO4E+rC8GHLrsHfGmgMB5zDPxL09ruoxcmXYgIW776ZR3EzYHbYnr
fDWmOvmNdab6qkfEyoQVT5jvT9FwOW3HK+t3paVuXntkxOaZpoBAExQRqDiRcul0fvUkT1N9W0qU
cyul+rTCoC9KzSqfFWSqmzVczj4jpQy+QSM6qIB1ceULjye7j1+4JX6aOfjQn929Pu619HN7PkiN
eWlSU7204dLe+DeTShTDZ69Y9fy4pjij4fKprXHr9qZsX78vaNP8oPbSlhLpD3WW0Xn8ii0J0S0a
IOhLsmvU7Zag4cLBN7em1SoDpyZsei6iKR6tSNu0PGFvTpt/8mtOJxpHLX01bn6I1rT5RZ+ujV+b
WLx/W/L0TbHNzWE0XtMT/rogyK1FG4qyM3s2xr2RtX9z8vSuDMWiDYlerFVcSMw6rfJ/4vnn2hxk
9M5FenPNj4tRv3s1bo55zU2qk+M7cbR0QS8UZltUnmGrdu8e0qI5TENF9uHX1m1IPLplX+zIZUHt
rrUue/87UrrhP3fHqy3v3tJQUVQqHETH9DlJmYFzN726INJNZTrId8Yt23cucePyk0IEzVi/dXaE
6eCvPrP51VU7c068czh3wnOt0j19zons4GU74p5qio0aij59JW5tYvL6NyKGJ4zTtvOZUti3Pl5K
N7xiX35xUUyQ1lQmBvP3693TOzdujXx9Vfg9dg8a4L5kvHalXijtNAqpAmmuJCjspOt6jXX1t858
V6oK009Kj089Quf/x9zpMembdhfUX6mqFwGaplFFRe/q5xMS5Gnv5rns1Yk3JtWE+Q7IzOogZ6mr
v2Y0XaK88cvL1vy8vv7G5UrzGBxS9Tgz62L0kpXzHq/YvC+dEfs70vYYHL2hgxEWzGNwZF0RWZnF
0//j337zRNW2VgNhogvaHIPjhsbGksyU85OmPzK0uOUMVwqyLorHQ7w06fXBPqL8i1Y91Lo4Bsed
zzw3EpPG+pLiwpIWgRpjcFiC0VTUCjv7G+dIhUIjPTde1Ul73L6t3l/Guk6d6m8EZ41XygsuNrf4
E8Y23mo0Ekv1DbIdgyNr+9Njp0U92OIxIf5z8+8KXU5ScoF0QTls0ZrmgECYhoqYtup3EVLdpTAl
6VznL/NUZCel1AjhGLtyyRM36m8qz/AFa2aPVApDVlJSvt48yWlEuLf0/TmbUmQ+ixoKT2aWCsdR
8ycHKI25Jy+ZZxJVOemFBuEcFObTfi23yyvvOzW+uSouUY+YOjs2UKos5mU0rZgppNgjhRTqMQvj
lo67WbtWeY5etGb2cKU4dzDpXLvnfYO+slq6zu3s5+3cqm6s9gjy7qjGuyfHIFynr5wdcTM+cAlf
sDLap513uE9Z1Vwhl2i8o5+fYSrb7PQLt1ZM7dsy3TBtgFvo7CULghWGnC/PlBiEZd2pSFus+YoW
6Uanj5bO65XCbIvGe0jrzj4ql6Anls4epRaFx04VdvDehtoqaZu0rgHa297u7etyxzsaOTy8ZvVi
c7ohzAf5szGOpmuzqrBlL8+LaH67U+jsmVHS9pRkn628bUcrhj+/cPrNRjEq7+il86QVrjp2ICm7
vUNCn7F7z2m9YvjS1SunNqUbwtSqSfp+LQ1TivLkfVmVAsDPr/FqYXGVcPYcrGn6ndvPw8/T3lhe
WNxG+4g6nTTRzqW/VCW5Vvjtxe8VXmEBzgrRy+xcw4Y511745K/bt218S3rseP/bKvuAkYM7DLHr
ygpK6uxcApr7kyv6ew51VdQUX6y4vd1BY2HmyYt2oU+M8qHnuYxcyf/6RLnrw7GhPn23+/fPy6jL
/eJMvc/YUI8WJWy8WpCeLzx+MXjwME9FWVZmVQ9qqHc+8zQlJtnpua3SDVjItYr8yzUK16E3Bj2x
dzWPW5RfXSelG6buQnb2iuZ9r5ByEIWUPdV3osFUU3CWnX7+4sVbh4cUptQbboUptjfCLBKOPqHv
3CZWqfVvuh5bmpldKlVMwyeGtm4o4REeHaFNTSrJPlOij3Dp1HVaXUH6WanG4xEWHdyqH4RKmhKi
yEgrP5NZ0xCiVgmle0iwu8grlD66IUQjys+mlQt1SNSY0bkHD+7NSc+tGKd1qc5NkZIOxagx/tp2
P7DLK+8TObpVXKKRTgUOIqe2UlcrLUa6AH7W3GFh5IQQ99YX8FWeQUO04lzJpYJKQ6imzbqo0jnQ
31nk5e55fa2YGTs1IqITA17o8k+ZW6lERAe2mlkTGBXhe6Sw4KfvcBwxYVDLAlFpXT20IqOyWq83
iJaVZF3Zhcy8gpLy0stlVaYKbO2FEqMw1ORK9V4/S94d+E5F2u6ad/po6axeLMy2NFRcOpdVVFJZ
Xni52iCVcENxqSmQKapqkD6ynfdovIf7KZLSUje/8qZ+dnTEmCCPzm+e2j8qpOVd4x2c/aRyq1EH
jh7RsqWMxtVd2qTKmlKdtE4tNkHpHx3ZqtOKyjM4Ntzh9PG85Kzy6UFtjXGjy0tOKRfCKzT8tj5i
pkPdR6Tn5mdX6UZr6aYC/OyuXfwqJXfUEzFPjrvyVbHRbmhMpJfxuz0nyqSfnv2GRj/xiH1uer65
n7wUNEwKHWgsSCwz/cy9kns08bvguU8+PU+RmF4mXQnUDB0VUHHwg8TyRoWd62BfJ/v+vgMUCntn
35Chtlfqyy8WVDdfClbYufgNDbO7+VO5tImtQAAAEABJREFU8UpxQfOdJtt6qcQtdKhz/cXDZ1Jv
9EcYIIIfGTY4rMNeKsbyrC8yJy4Je3xWvkK60usRETNUUfzFV7kVpouTt8+ZmDlx+YSJYWfeO1HF
D+6uucO+Frb2fj5hVU43d5OxquB8+bWOq0lKhcYnICjs1k1AdYX5l2+/XNZ4OfXY+Zi5E2MCsnae
7+44l/e1pv1168sm1Usvtuqode1iakph5Mxh9uL7m9Maqy9mFovJDz3SqKlIvdi6Y4jdAL/BYcab
UUTT97ppjrYPg/bPPHfQ9hHCd7eLKs6npJYFPzr18RjxdUmjc9jkkQMrM/ZmmnotXSk+X2gMjfjV
E4VHzlQITcikib6i/FBBt79o10q+K7wy9qEnniwwppYb7bweiQ1wqPryPOfbvqHv3SbWoL9sGgHB
2dPN+bZXVE7mmlJtVafbqhl0taYqnnaQ+211HpWjh6+TSCvXV9Y2TdD4hozQHizNSb9QMs1HmZ2a
b1QGhY3w89aGOO49lJ0qpRKqojPZNUIZGBHSwZgRXV15hdrD6bZqq8qUetYamq5hN1SXlpgWmLF2
yaS1bX6iUd8g2qMNn71sSvbaQ8VJOzcm7RRKj8CoCeMejomQ6qXtVWMNlTVV0mnexdv5ttVSOvm4
KEQbdXIHd+1tl9rUavN7DbdWTH9h38a4tamloo0P1DdY9jfEnYr0Fgfn1mve+aOlk3qnMNvSUPT5
2lelHd1GyweDUddBExmVd+zS2amr3j2ddmRD2hHTberHRETERMVOCPe9Y0ygctW23i6lxkFpGnfG
sXWQpmza/NvLX+Pmob6tXBw8PB2kPVV1uZ1y1pWXmFpoFO9aMGdX2zPUdrGNDYBeUlec8tZ2zcK5
jz+3UPqX8ftvP960+5sS0y/PxjqdcUDYxFmjnAf2l054Vwu+PfnX3UdTm2pBjeWJ2zfVPTlj1pML
oqTTRl1VRXHWx42ml+x9J77wwkOOTUsf9vhzw4QoS1r7509v3E3QOfzJBeG3Pt/43a7/3nBa185L
rx/yCnIxln/RokVJXXFWYf3IoXfopaJL/WiHveI3c35tWj1RV3B05//szW2zO8O181+lFIY+/vh4
38yPuFNs19xhXysUnhGzl0Tcmr82fceanVl3KGSF18S5z9/sjiSMBe//+c1PfvJzsuL8l6llSx6J
feiL3KPcKbYbHH/xxJJf3PpnTfq2/9p5seUMppTwfMywsP4tJ1bkZ1fYzRymKDh0vrx19xa7YZP+
ddikm/+s/27Xhg2nzbcUbe8waPfMcydtHiEMo9NV9Rc/3v6eYu5vnpofKv3LUPT1O//v46aRg43l
32zfopg1deKshQ9JP/9q8s+8v/2TxOLul3BF5sdv7ap/YtLjS16Q/pTUX/426c2DiZk0zOkb+mIz
uhuVb8Otpz3UiU4QLv6jAh2SUvJOZ1eHqtJz9cInOMhd5aQeE6Q+lHo2rbxSpJ8pMA/Aoe3wQrrF
V978aT7jJ0d4ttFkV6n17mh9VG6T4jcOiUlKTsk7m5l+OisnaY/02O7zZNymuNFacZdUnnzXlG6o
A2Pnx0aFePt4eLl7qlWi7NNlS9amdGrn9JJ2Cu7nW6Fu0p/dtu6VQ8VK34i5c6JCA6US9vZwUYqK
U/FzE5J0d9gcTcjMDbtCPk88dS4nL/VYem7KUemxa0Pwyq1xdxhUVdnF6Z13h1V2HDUlqs38RekX
5m7JxkAAeqCx4vynf/rPT386vfD0vj+d7uB95Sfef+vE+7dPvnL+bytW/K3NN5ScfOu5k20uS7T/
0p+f+6jVv426rE3/+R8tF3vx4GvPHfzJ++ovf7HztS923j65rmD/mhX7Wy2wOPmPa5IF2mGs+mbD
mm/afKn9fS2V86f/teJT0QHTflzZetK1zPf/PO/9NufOfuu2mesLd6/7j90CXSbt0D+1t0OTXnsu
6ea/dKk7X0lt/Q0ylqf8aU3Kbe+qyHxvxYr32lygsaPDoL0zT9MC23xLB0cIuqyuPGvnX/6ws62X
rhSkbH8jZXt772ysTnzjD4mtp3VwXJkaBJ3ev+H0/vaW19bZADLR9wIOpen+EaK86nKZXrQeHLGh
usB0/dbJR9vZSoxS6+gs1f8qi0p1olVrkYaakgIpAVY4e94cSdFpxBgvZUrO2ZTss8rsKuEaFell
ekdQWIAy9VxK1jmRWSiEe0hHA3BYduVNTO0+pDU0uEdOW9TxjWnbXyXfyFjfSPNTXVFq4gdbNhzN
/XD7jkeD2xyOsanECiuKqgyiVW8FQ3VhRfeaWlSfSzxVKhQjl724suUmNNRWVd5b7T+7cLSolEpT
k4TbGiUY9K0b2vVCYbZFV5x0LE8I/1nxK1oNFGqoruxkWyeXoElzgsxXSAwlmaf2b9u+KyVr8xvJ
oetjfS0UMbZBV1Zye7+b2hJT2w2Fs18745tqHLWm4TycQmfPezqIJAMAAADoa2Q7yGi7lM4hQe5S
PTPt6JnLreqPJWlJGaYhEvyHeHa2bqPxCBthqhGlJ2VVt5zeIE3JlGqYriMCb3bmlz43RPrc0rQj
h1PKhTYowtdUV1R5BEX4CUN20seJeQZTA35vzd1aeTOHIZH+SmHMONjhUJGdpPGOmDHv2QmOQpRf
yC5vs9ODxiNkiFRiBalJOa0a++tyklMLRLcYdKaeHUq12qFVaJCfnpwvukNpbiLQYGywdEuLTh8t
pm1Rmu5GU9yqf5CuPDWrvPUCLV6YbWmoNg0UqnRwbzUUi6E0LTW3y0Wk9AgZt2DptOHS+3OySnt1
9H9DXvLJopbl13A567DpBr1SOTu2natoBkWFSEdv3uFD2dyYAAAAAOh7+mAXFU1g7PTwI5vT0rdu
SBqR0HwNuSE/aesbqVI9bviMaSM7P4igS9D0Kf6Hd+Yd3rwzKnBJVFO4oLu0f8OeDINQj5kWG3ir
TqjxCx7hsa+wJOu0kF4KC2i67YXKdUS4q8jJO51jGhYxIsjp7q28idJ3/IzY3Vn7s/asfycoYVlI
y34lldlfJue4RU9t7yag+gufHb3gEhEd3mLEjYqiM/mmG4V4eDq1XYd0CZ4e45W0p3hvwvbhG5ZM
Mg//qcv/cnPCkULRPQ5aUyOUmtMfJp2NnNl0c5PKtAPr4989172EQuVkGkWypCy3Uj/J06L3BO30
0aI2t+vJSDuwIzF45dRBGtMAn5l7127clXPbAi1emG1ROblLxVCZtX9fZtTKcPMRor9w8K34tel3
HpCiIvPj47UjYka3uP2toTQn27R6Wn/n3h2t05ix7c0dfqub7jIrrcn+tTtP64UyPDY2sL3d6jRy
9rThx949t2fj1vBXl01oOZSMvuBY8hll2BORbgLAT9jaKlwHevzwww/tzWBlZSVwz7MSVgP6O3l5
+oquUylVrgPdr1//wdaWm4TIg4O9unv7+qZ+/foJyIFSqbptX0vfUxsb284fAGq1pqamWuCe15nd
Wlurq7lyX9+zuE+OweEd+7t5yYu2Zxx/69mZSaPCvTW68rMpWYUGoQx+ZvmMQV1pNa8eMXvhrJT4
vTlH4+ZkjwwP8lDVFGRmnisxCm3YopXRrVrgawaNCnQ4bB7U02eM/41RQtU+4UHOe8pNR5lfyIg7
djCx5MqbuYQvip9xYdm+cztfeioxcJS0Cab6dE1BVvrpnFrlmBUR7QYcoirlg7WHtm/wDY4K93dW
1ZbkZJ9LK5Y2xHn87AVj2ktq1KHPr16W89LmtKOvzEzeGh4WIPJOp5Ub1P4jPfIySkTXqYfPnjny
2PaMtHcXT00eFekt8k1rLrSBI33zMrrRkEHjHz3Ba/+e4l2LXjwzJniEp4PSIyR2xmhLdKbo7NGi
8ot6dsaB5XuKk155MWmto7umttTU3cZ1ZLBjRlZNywVaujDbovGPnR9x+JXU3D2vPH0yeGSQsiot
/VylUAYGB1zO6rgRR4M+7/CG7RvWOgaMCRnh5ygqiy80ba/Sf9bS6CG91z9FmG7CMlKbt2v5c/sD
g0dqa8+l5Jm+Yh5Ra16e3MGu1IRMW7Uya9Xa9P2rnksODIsI91Kb2ggVX0gxbfLwpa/HRopeXWtA
pn64fv3q1Rqjsd0zwo8//iggAz/W1ddWV1d0452KgR5Xr14xGBquX78uIAcNDde6t69vMhq4F4w8
NDYab9vXdvYOdiq7zh8A1xoYXlMefvjh+h13q3Q8iPtb34zhNUHTEt5x3LFhz+GUnBOHzJfFla4j
n5y9fFn0kK5eVXYJWb41wWfzzl2HsjKOF2eYJjn4jJ+2eNnsqNvvTmruD3I8yyC8RoTcug+lNjAs
QJ0sXVt2Dw5278SnW3LlmxYYMm/TO0F7t32w/9iNBQqFc2BQ9Oyo6bOjPNp9nzpg9pJl2lOpaVnJ
H2aZftUqHd0Dw6bPmLFgSoi2g1qgZtBTm1733bfn/UPpGWmpJ4TCZ/wzy58PubB2dUaJg7rrmyAV
yPp3XHdslgok73RinlTOw6csXDw/rGTD6u4EHFJqMO/FlZWvb0gsPnf86DlpgrZ8RMxoy4wW0dmj
RR26NGGT9s3121ILDTWllcI5fPKy383wSIxf3CrgsHxhtkXpO3X1Fs8jWzcfSM3KOiEVqdoreum8
BRPErkV3CDhUHhGL1xiSUtLPpCXvN43vpVB7uI6MGT39+RmT/CzaOuanNP5PbVgxfd/2rXuyTkir
7BH48ITYp+dFj3Dp+G3KITPitvgd2bHtQHJa+uGcdPNEB5/wiOnzJs+aOoh0A2jTDz/+IP38lepL
AnImpVBSSiVlHKLrrv9wXToGrl2rJ8ySi8brjd3b1zdJO11ADn744Yfb9rV0nV9hq+j8AdBo5I4v
8iCdgXv4vb4fWFXVcECj1zXkH46b/9ZpEfHyBy9NchHoifu9MC8nLZu5MUM7cf2OFyM4loC2RIyc
LCzK54FBZeWXOwg4tr6x7/9L+H39tTqBe9jUx58qKy/69LN9ouse8Pb/vqJUCjhejX/z/Q92Fl+2
ZF9JWNzDkRMHODrtfO8N0QPLX/jD2XP/+EfmNwL3sKFBwZFjHvnza3EtJ2rUAxwc1KVlxZ1cyOxZ
zzU2Nn5x/IjAPcx1oPuCef++Om6huLu0Lk6ffr5HyEffG2QUPzuD7rZ7izYUJW3eY2rDMiE6lBpp
11CYAAAAANApjBQFS9Nlbp3zymGD/8gxQb5KQ1VJ0YXMnEK9EL6TVy0drRXoCgoTAAAAADqHgAOW
pnQbOSHsQlpZYUry6cpaoXYdHhI1a0xUbMzoIbQ46CoKEwAAAAA6h4ADlqbynrQyfpKAJVCYP+UZ
vflktAAAAACA1hiDAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYYZBQAAPRIYeGl
6z9eF7i36WqvGgwG0TNlZSXXG9nX97prDdds9DrRMzVXqgzGBoF7m9HYWFX1veiZ2nr9j40/Ctzb
Gq9fLykpErgTWnAAAIAeuXKlKmR4qMC9bfRDUXTbq9AAABAASURBVOfOZ4ieKSsvDglhX9/rwkaO
zr14TvRMfuHFkb94SODeNvIXDxYWXRI9k5t7LjQsQuDe9ovgsPKKUoE7IeAAAAA9kvpN8i9/SUXo
nubh4d3Y2Hi55J+iZ059ffyXVHrvbUqlavCgwH9kfi165vQ3X7Kv730jf/nQqdPHRc+cO/8PT3dv
Bwe1wD1M2tepPd7X9wMCDgAA0CNfp52w62f31Ix5QwKGCdxjNOr+D4+NnvPrhXv2bhc9VlB4saS0
aN7TL4wY/kuBe4xCoRz10MMvPL/6k8MfiB67dq0+6din0tLCRkZYWVFluOeE/nLUooW/O/X1l1ev
1ogee3/fjuf/7bejR41TqfoJ3GOGD/3Fv85ZVFNTdeHidwJ3YlVV0ygAAEBfETFysrAonwcGlZVf
bmi41sE80kXjCVGTH3rw4cZGo59PgLgjKyFVmX784QdhUVZWVtL///ijhTuTW1lb//jjD8KyS71b
JSA9/yb95FcpSdkXskR3PeDt/31FqVTjlZ5bW1lHjY0Z9VCUSqny8vQRPWAq2Pv5GJAK09r6B8uV
QF29Pvdi9j8yv869+F359yXCEkY9GDV61HgPd28nJ62pVO/tEmhmPgh64RiwMi3S0ovtXglUVX1f
XlF2+pvklNQvfvqqRj3AwUFdWlYsuuIXIQ+NGTVhaGBwv352bc4glatp4++NEriDXjoGfo4S+Gdx
/vXGRmlff/lV4vXrP8MQSFoXp08/3yPkg4ADAIA+5WcJOG5ycNBYm2uYHbO1VXh4PPDPf/a06/ht
Bjg621hbV1VVCIvy8vL7/vtSg6FTJdBJNrYKL88HCgstXQIDnG1tbCpbDDqo018VPdYy4LhJpbJT
KhSiu6xtbL29fAsLLwqL0vR3VClUFZVlwqI8PHyqq7+/rQR6yMraxtfbP78wV1iIvlYn1egG9HeS
LsJbKuBoIlXAAgYNq6mprL9WJyxHio18HxicX3BBWJRGM6Cfyu57S49WIKU8NVeq6+trheVIFWY/
nyF5BTmii+rqazuo63Yv4Gjx9v5tTnd387qqu1JXpxcWNcg/6FJetrAo6S+R2kEj/eUSFuXm6qnX
62rrejqC720G+w+9mHe+vVeNjY3XLPq96yrZBRzcRQUAAFhMbW2nfvkpbBV1dbUWqXu3ZKtQ2Fjb
WHyx0g96fe3VTkY8nWTbSyVgq7C1tbX4YtvU0FAvPUR32djY9kYJWNvYNCqNFl/sANMxoKuvt2Q1
w9raRqqm3p2d1UPS5eVacwnUWbR6L+UmvVECUm4iVf4tvtj+TSVg0eq9FHDcg8dAe+sjJUdSCXTy
JN95vVECP5rL1uKLVav7SyUg/TkQFiWX84Bc0KEOAAAAAADI3v0ccOjPJCyMenDGot1Fcr3Hd0PR
x4tmRD24cH2ahZuKyUPDpffmTIt68IUtmXdt8w0XNr8Q9eC0BZsvcV94AAAAALin0IKjExqK3p8/
7WfMEXQnX5/+4LToRYdL7sta9X2++QAAAACAzmAMDjlTOY6YMntusDLUQylwNyidI6fNFeXukU4q
AQAAAAC4hxBwyJp6yNSZQwTuHm147OJwAQAAAAC418gx4Kg+u2/P2/vSz+WX6w1CqXX18QsKjZk4
a0q4h+mquqFgd9zTr+W4P/nq23EhmlvvMlzYvOLZncUB817fsmxQ68vvBn120tZth1PT8goNDgHh
YbGzZ06P9G6aR5f518ULDhaanpbvXzRnf/NbXKdvfX1VuLry2LqnVyWL8SveXuN9ZucH+09m5xbU
qGNWvZ0wTn05MykxOTklOze/qLTSKJQOzh5eEXPmLZoSov3J1f+GiuykPQeS0rLPZZXrlQ7ufv4j
xkTPmh01wqX602Uvrk0xD1id9tZTY99qml8Z/sJ7m2I9RNHHy1dsSHNqWhlRcSphbsLhSv+5O15d
HKJu9QG6zE3zX9pb0LzaNyYWpR488PHxzHOZxVVK1+HhwaEToqbHNBVjRxryT+3Y9kFyWnFhpbRi
Ds6+XsNDRkfPjp4U5CQq0hIWvHK4xGvujnU/XYf1c17aX+I6a+vry6V1uJy0bObGDO3E9TvmqY/v
ee9geoZp2x19wqMWr5kX5dnUJqWsw82/yVhy8sCOPUnSHqwyKJwDw2YtXTLrp40sOrO9ukufbnt3
/7FLuSU1BqFQe7gGBIZETZ0WO8HbfCzdfhRVfvbq0y+ltt1zyUPatBcjXG4U2uXMw3uOJEu7OKfc
4OE/Mjw4KiY2OtL71iF6s0C2zlam7JMKxHQweEzetHtJqEYAAAAAADomu4CjOjkhLu7DYiEU7sFh
EX6OQldekHNq74Yyn/CQJ/y60VPDqE/Zs+qN1FKP4IgJUUMq886kHN2ckpy8NCFhfpBUr1R6jJ41
r/bwvqPn9Aqf8dERnub7vSvdIlr0CjGUnNq0KPVEgSltcff1UqtNL1Wl7dv8RrrSw8tZ6x2gri4t
qKkqyDm89qXUkys2JUT73qpU68/uXh/3WnqV+R9qrWuA1kE0FCXv3ClCwkZMcBgyZcZ0ZdL+48VC
Gxwb49+UGTgHB6mlJdw2JoVLcPR418Mf5iUn5s0NaRnuSNlCUnKBEL4RsYHNoUNDftLaZRuTzLdI
N612Q/W540elx/7EhZsSpg1pv0atyz4Qv2j7aalOr/UaOT7MQ2OozC86d+jdXKV/RFy4xiVoeozX
4Z3FSfuyZ4WEa1u8sTLtSHKJUAZPjg1uEXzoig6/sjoppVwoHd21DvrKmsKUg3GLahK2ro7ylF7u
zObXXtizbnFiVpVQOHs4KktqqnJSty4vqtq6bnn4rQ/q1PbqMrcsi9+VJaVRjgHhEUM8lLrKssK0
I1tLHELD52naKhNlUNSCea6lhpbTjFVpyUk5UiijVN7YyyXH3oyLO5Jrms0Umqgr804fkh5HDs+L
X7+s1Z4yFchaqUBqTAXi6+Xu6UDvIwAAAADoDJkFHA3ZSe8dKr7t2rhEl39Jr+1mTbAwJdXnybi3
V45uupJfmbYzbtm+jG1v7g9/9ekQtcol5InnnQxpR89lOYXOeaZlnfkmQ07q6cCJL3+wcJJfixp1
+DNbjsT5utxcK0Nl9qmtcesPH9+5Ky0sLtKpaWrlse3mdMNh+OwX4p4f53ujsttQUVQqHKRK8pBH
Zy7SFCUfL9b7RS1YGtth8wr18EcjfD48WHgsOff5kBaX/aszEtNLhQiYMC6gaWLDpb3xbyaVKIbP
XrHq+XFN1fuGy9Lqrdubsn39vqBN84Pa+ZzqjJ0fnNYrRv5u3fo5LRrCNFQXSOGFeR0CpsaO3LM9
49iRM5fDJ3nenKEsdZ+0mYpRU0f7tFy0PicpM3DW+lcXTXBTmddh86qE/TnJbydOG2VaB3UnNr/m
dKJx1NJX4+aHmPIUXdGna+PXJhbv35Y8fVNsc5DUue0tObZvb5bRefyKLQnRLT5IX5Jdo24n8dH4
jXtq2biWU3SZH6zaJ6UbrtFLZwxv+qD8pPXxUrrhFfvyi4tigsztdwyVaQcS4t49vXPj1sgWbWpu
FMjcTesWRLoxzAcAAAAAdJ7M7qJi0JdXGYTSM8i9dYVT4zfIo9vN+D0mLn9+9M0KrTZ8xvIZXsKQ
t3dfVmUnl6AMXJSwpGW6IVF5DmqRbphm0gaNW7QsylnUnEm8pGueWH3mYGqVEM5TViSsvJVumN7u
4t367Z2iCRwXFSjV1E8dzqy+NbUi81NTi4DA2Bj/pq0sObZHqsmrxyyMWzruZmMNlefoRWtmD1eK
cweTzuna+YAGQ6WpW4qTr59rq+q3SprS3CVE5RcxfYyD0KfvT7l1/92G/OT9abVCGxY7xrt1vd3h
4ZWrl09orsxL67BgXoTalDpdKu30PVPcp6xqTjdMReAd/fyMkUphyE6/cGMrOre9Bn1ltUHaF37e
zq1WUe0R5N3Jg6vh8pcb4t49Z1AMX7p65aNNG6XP2L1HioRMU6YG3eidpNSGT1u1NEwpypNvP8wc
Hl6zejHpBgAAAAB0kcxacGg8ggLUR06kbY9fWzt36uiIcO9uxxo3OYdHDXdpOUHtEzPaZ8++wrT0
Qt1obWc+IHB0RNv3MTFU5mfnZpeXVBaVVhoMBunfRabxGkrK9Q1CI1VhK7JPZJmv9k8N1gpL0PhH
x/jvyslLPZRdGTm6aZklKUczKoUyfFxEcxee6rPmDh0jJ4S4t65GqzyDhmjFuZJLBZWGUE1bW6Ry
GBLsKtKK969dr5w/OXZ82JA2Uhi30BkR7sePZuxLKoyZZw4U9OcOJZ0zCPfxkyM8W8+r9o8Kd2s5
Qenp7SxSC3WmAVZEp2r5jiMmDGpZeiqtq4dWZFRW66VFmFavs9vrHOjvLPJy97y+VsyMnRoR4acW
XaLL3htn6gXjHrMifnZQ84Gjy0tOKRfCKzS8dSQkTB/nI9Jz87OrWh5mUoGEuAkAuJdYWQlrK2uJ
sBxpaVbm/xcWZWVlbWXpVW1ibW35EhC9UgImll+suWxlcQxIx6ronRLojW+BtGDZHANNC7VsCVj1
yrdAWqxVLxSsaWdZumCteqcEpLXsjWPAXAK9dYIVFmU+BnrlBGttbXWPl8CPZuI+JrcxODyjnl12
Kndtau6hd1859K5Qe42MDIuOiY4aM0jb3Uve7n5Ot9XRNVpvd6WQ6tiV0oX9TgQcao2T8qfjhpp6
QGzcm1XbxhsaapsHbTDUmj5C7R3g0cW6dLuUPhOih2/bfu5k0pnLo009RBqKUhMz9UIxakpYc/W+
obq0xLRWGWuXTFrb5kKM+nZbT6hHzF44K2393qz0vWulh3AODouaEBUdExHqeWsTtCGx0YFHd+Uk
78+ZYR79NOtwYrFUyY+eGnR7capcb+tapFQ6mcYwaTCIznJw1ypuW0nzKCjC0NC17dWGz142JXvt
oeKknRuTdgqlR2DUhHEPx0RIicOdD66Gss/XrtuaZVQGPxO/ZtytHi46Kd6S/lO8a8GcXW2+UVfb
aoxSlZOWUTcA3GMUtkovT98fhSV/MJl/etr4+wUKi5J+1EvL7t/fUViUjbW1l4ecSkCj6Y0S8JFN
CVhZadT9hUVJ1Q+Pfg9YttpgKgGb3ioBdS+UQL9+djIqAQe1hQdpl0rAzs6+F0rA2uIl0BRy2dtb
qn7RTCoBe3sHi1eepVXtpRLw75USUA+0eHxgJSxYAlevVn9fUSbuY7IbZFQ5ZMZLbwefSkrMPJef
lXo8LyOxOCPx4ObgGZs2zxthwfNYlyqZP525oejwK+v2Zhndx0ydOyVsiJ+3u6ebdJVel/bXxYua
7snS4q2Gzlfm70zlERYbojiXln44rWySp1tDSXpSmlGow2LDW/QNMa+wj6k9heKnS1BqvUd0UMl2
CV++9fWoxOTUzLyzaacystL3S483HKNfTlgz9cZHaPxjpwTufS0neV/6gvBxhpQjyZVCGRx7c4hT
0XpNel0nt1flNil+45CYpOSUvLOZ6aezcpL2SI/tPk//JkiFAAAQAElEQVTGbYob3WETG/3ZPevW
JpYLj6g1CdPaOg4dR02J8m1zmFK/MPdWPZkUAgDuMQajoaz8ckPDNWE5CluFl5dffsEFYVFOTlob
a5uKynJhUT4PDLJ4CdjaKh7w9svLt3QJOGptbW0t/uv2AW//7ytKr12rF5ZjY2MrFWxefo6wqAED
nFTKfuXflwiL8vbyq6wqr6+vE5Zjynd8Ay7mZQuLGtDfSaWyfAlIKWd1dUVdfa2wHKm6KNXrLl46
LyxKijjt+tlL31lhUV6ePtU1VXV1emE5UiV8sP9Qi5eARj3AwUFdWlYsLMrT44ErV2tqa3XCooYE
DLd4CUgBn5RylpQWCYvycPfW6a7qa68KiwoMGGHxErifyfE2sUITNPoJ6SFMF+cvpCTt2vxuUta+
9ftGb2kaGlOlVJpCg9tiA4NeZ2xzaaX51bd1htBVFpVK5y4PR013E5OG/PTDmUbhMXFVwnMRLe9V
qyuvajmf0lGrNfVYyS3RC08LRYwq74gpIeq09IxD6QUx0YZjSRkG4TxhcujNviEqJ3etg7Qu7pHT
Fs3w7k7DF5Vb6NSZoVNNT3X5mcn7dm6WgoA3dkaPeSmqubOP0ndC7KhtOSdOHknNdtPvy9QLh4dn
RPj+LANLdG17lb6Rsb6R5qe6otTED7ZsOJr74fYdjwavCm9vBxlKPnsr/o0cg2kolhcmebbObDRN
u9gpdPa8p4NomwEAAAAAvUVmg4zeTuU0ZMLMRfPDpIpjaVqROTtQqtWmO2vqS4pb9bPQladmtX09
pyot+VxFywn6wsRThVLyFxjicyObUKoUpsyk08NeGgxlpiEkNE7Oraq01eeO5bVKfV0GjQqU6t7l
SQc7MaBpg7GTLT08wieO1ApDZlJqVnZSYp4QjhFTglo0QHAYEumvFMaMg6cKe5zAavxCHnt+Xqyv
EJVFZ0pabJxn2BMTXIU+a9cbO/dmGYU27LExPRtaotOb/xPd3V6Nd8SMec9OcJR20IXs8vZ2vi7z
QPwryaXCNfbl1bNCfhKCaAZFhUhLyDt8KNvCcTcAAAAAoAWZBRy6zKT3P8uubFXXrM5NKzLd/MLD
talyqQ4KC1AKQ9qBHTduVtJQkflefMKu9ppAlhxd/9rhG3fcMBR89u76fcVCuEbNCPNomqZy0Jqa
ANSW5Nd0MuJQatxMw0DkJO89Vtb8Fl3R5wnx8YduC1mcIuZMDJBClkNvrt/darsaKooKKppr9Eqt
t7NpwNJLpZ2sInuGPDbGURhy9m7bc1jaao/RsSFOLdfOd/wMKZIwZO1Z/07mbcFKZfaXHx9svyre
UJa873BqfquURnc570KJtFSngFbjkjoNnxHhY7ofSlapED4xk0e6iO7p8ub/ZAGd2179hc8OfJpW
1moXVxSdya+REiIPT6c2m360vG3KskfbHKrDaeTsacOVonDPxq3HWi9c6AuOHf74ZMetiPVndq9b
s/LVTZ8VdTpeAwAAAID7kcy6qOgvJ+94KX2z2mtUZIivVvrnpbNpOYVSddt34oL5zQNYqvyinp1x
YPme4qRXXkxa6+iuqS2tNEqBxchgx4ysmp8u0z040JD41rPH9g0f46/MT88okGZWjJTqq5E3QwGn
4TEhzonJGa+tfvZ4WGigo1LpFjFjcoRnuz0OpHV4OuZA3KHywy8tOfNh2Ah19dmUnFKDwic8UJ+W
07KXiiZ89qql2cvfyDnx2uoTbzgOHxM2xFNUZmadzjJErd8YP8H0ESrPsOjgPblZR1fNzXt4TJCH
RuEcHD390UHtd6BxGhkT5n7oaGlalvQPnwlRAbfN6hK+KH7GhWX7zu186anEwFHhQaab7DbUFGSl
n86pVY5ZEfHT0UCbGGrO7n5r19rt7sFhoSGuatNbMjNyagzCYeTSeVF+rQpEExg7PfzI5jSpPP1j
pwR1e4CUrm/+T3Rue6tSPlh7aPsG3+CocH9nVW1JTva5tGLTTXzHz14wxqmt5eoz3nk3qcQ0TKzH
5S93bPiy5WtKj5DpM0y3H9aETFu1MmvV2vT9q55LDgyLCPdSmzorFV9IST9XKYYvfT02soPbxdSW
pJw6kWJ095y24FHvn6WLDwAAAADIgswCDufw2St/53UiJevMsSOnTe0bHJx9Ax+eGvvs89FDbtV3
1aFLEzZp31y/LbXQUFNaKb1r8rLfzfBIjF/cRsChcI5ZErcsa8eGPUnHU4XSMWBMWOzsmdMjW1Um
tWMWxi2tXf9GemFacmGaNMHVEDmxg4BDihii4tdtCdm5ZXfqubTUJFMrgrC5zz8z3SVp1aJWAYfp
viTz49/227dlW9KJnJpzx4+ekyb5BkfPi54e7NA8i2bQ9DVLSl95c39O3olDedIEZbh39ISOavia
kOgo36N7C6Sn/lEx/po2Zpi36Z2gvds+2H8s58ShnOaiCAyKnh01fXaUR7vL9Ypd+YI4ln4mLevw
HtMoU0q1q094VPS8Z2ZF/qT9gso1dIy3SMtThk++Lfvomq5vfhvLuPP2qgNmL1mmPZWalpX8YZbp
4FI6ugeGTZ8xY8GUkHbv0dM00os+L+nDvNtf8qgNjRltvp2KcsiMuC1+R3ZsO5Ccln44J938soNP
eMT0eZNnTR1EbAEAAAAAPWdVVdMogN7QcOm9Rau3ZikffvX1tY/2bAAOAECnRYycLCzK1dWzurrC
aLTkPb9sbGwHurhZfJB/jXqAtbX1lavVwqJcB3pU11RaugRspMVafJB/tbq/tOQrVyxfAjU1VQaj
JbtL2ljbuLpavgQcHDQKW0XNlSphUQNd3K/qaix7Jx0ra2sPN6/LJf8UFuXgoFYolNL+EhYlfWGv
6q5YuASsrDzcH7hcUigsysFerVSqpO+ssCgXrZtOb/kS8PR4oPiyhUvA3s6hXz+7quoKYVFaZ9fa
Ov21a5a8l5Aw3aLIt6i4QFiUnZ2DnZ19VdX3wqKcnQfW19da9m5KwnyTpqLifHGv0ro4ffr5HiEf
BBzoLSXHXl++6mip7+RN7ywJtfCdyAEA7bJ4wAEAAO5Psgs4ZHmbWNzTdJc+3ZeUkZaenFKsFw6j
5k8bTroBAAAAAOhlBBywsIbK7MPbDmaYR0gZOW9V3FSGxgQAAAAA9DoCDliYyi9288lYAQAAAADA
XWQtAAAAAAAAZI6AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwR
cAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwA
AAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAA
AACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2bOqqmkUAAAAAAAAckYLDgAA
AAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGTPVshK1IPT
BNC+5G8OCAAAAADA/YcWHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAA
AGRPZndRAQAAHUtNOSMAAAAsIWJMqJAPAg4AAPoUef0QAQAAsBS6qAAAAAAAANkj4AAAAAAAALJH
wAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAA
AAAAAADZsxV9nMJ9zLRFz0eH+nlrNUI0VJfkF+XmFxUcP7IrMU8vva72j54xeaSnEJez9u9LztWL
nnEYPmVGbIiDaChP3XfgRIGxvbVyDo+eG+OvFMbCxAP708oN5qlKj6g1O1ZPchGi4ss1C9afKBG9
rO3VAAAAAABAdvp2wKFwH79w/YZY35sTVE4eQdIjZLgqa/+xPL1Uode4Pjw71pwpOGQknsrVG0VP
KB2HxEx+IlItRJlIOdJ+wCHcg6OnzwhSCcMF3ZdSsiB+JvfCaih9g4eLvIyCWgEAAAAAQHf16YBD
6R01P9qcbugvfHY0Ke1SlXDwCQoaEjzIWScsTql2EPdvEwiFWq006Gu7WgBK36iVG1Y8ps7ctGr9
3iwyDgCwCMOFd1Y/+0berQnK4DUfJDzmaW4hOHP9iVvNFV2nb319Vbi66V0FB7cnbEs+V2JwDgyL
fX7hggluKtE9+gv73orfnFxocBw+ZUn8ytEeTQuqyPx42779xzNzK5U+4VFzf/fMY0FqAQDoNF3a
X59ddLD01gTH6PUb4yc4tTy9K7Vew8Ojn/3dzFCXpnn0Z3evT9iWXqh3CJiyMH5NtK/pnGw4u2HF
4j3FyjEvvLc+qmrb6sU7i5XhL7y3Kdajw1N/Q/6Xm+O3H86qER7Bs9asXhzp1Dz9ctreDe/uTcmr
UnqNjBz91POzo/yUN95T9PmGN7cmZpXqhTJwcsKmJREuponvL1qxOevW9eCAea9vWTZIdWMbxZOv
vh0Xomn14WWfLluyNi1o5e74J24u/NaKHVg1Z3uGweHhV99c+6hT0+d+vHzFhrRWl5wDlr6+Zb7p
U4Tu0sdrN25NzNOrvR5+/sW4OUHmzzJc2Lzi2Z3F5nkd3IODomY8s2DqIE0HJXL7H1bR8m9re8XV
gcqTf41feySjRDgHR69KWBjladrShuwPFs99t2pK3Nvxo7W6zPVzXtqvnLrlnedGKNvdRpF/eNWc
tzLM1TO1R2DEjNmLZoebdm7Lt2uqP49b8soxr2U7Ep4KEi22vVlnDol7Td8OOBx8NOZDvyJr1xs7
k0qadvzBGy8r3Keslg6R5uPVZVz8wXHx0pP8A4vmby8Mmhr3u5mjgpya9maDrro0P/PwNulLa+7H
ofSavnmd+agt+3TDEWXM5IgQN015ToFjoG/zd83tic17njC9M3vTgri9OS2OOXXgsnfWP+XXvIpD
5q9Pmi890SfHv/hq2q1V9xizcP2ciSP91Cpd2ZmD29e/kVp4IzxwDp68aNm0iGBvrcrU6aYgLXnH
hj1J7bWAUDqOnDLz6RkRw/3cNCqD7nJRbk7ehZNJu44Z5m5rezXiD0nbKJ3+nlk+f3SAh5NGJW1+
WWHakS0bDpw2l2GLrjSnNu2sjpodNdxTXZueemVEhL80c+bOxcv2mTv7KHyejN9iPjFd2B23/LWs
NjoAGQyGBiH8wpevXyXIOADAotzHTIzycxCmH7tBQ5r+2qkGRT8/VZuWvv94sTIwavqYoAiP5r9b
lcfeXPXK0VLzL2N1Q17qyaK53Q04dJn7EtYmF2oDR3oWZ3y4bn3IxoSp3qY/WZXZyQWKETGTR1zO
Tj5+ZO3yWs2u1VEuAgDQJUrfiNhIV9PpW+kWaj7PN1MHRse4Vaadykh8d702aMtK0+/wymNvxb2W
XiUUSlGbe2hjvNZ707KgmzV2Q056bklQSSebcjdc2hu/cb+Uz0ErLQAAEABJREFUSigVoiRrV9yb
AbtfmuRpihL2v5KwNU0ZMCYqQll9Ni05OX/ajYCjOnVD/Csflpt6x/u6KnVFJXqDcFEKleOIGbNn
+aUnHcqqUgfGTg0ZHunUk3p0VWZ6rkGhVtbmpl3SPRpu2kDpI6bMnhtYXpqWlJRj9Bk/OcLPISC8
6VP0Z7at25BYLG2IUl984rV1m/3WxbVIH3zGTByhzEs9nr433xAQHv+Yp7LdD9YMeuz5GR4l1WcP
Hj2ndxw1JcpX69b8t7W94uqggC8nJcQdzJCSIKWoyjoS/4r325um+XZQLu1vY0PTDNrg2DFOJZmn
kt5IKBHrNjWFO21TOkdOmyuK9Pk3fiSEOzoHB6lllW6IPh5wGKoLKw1C+mq5jF4Uv2JkdnlhTtaZ
FOnC0R37oSicPcJGmtINg66iVunipNI4+YaMW7x+kPOquM0pNS3mdHts5TxhcdIKx4nmY0njFjpn
9aqS1av25BlMnW6WrN/Q1CxFNDQYVCon38hp8SH+zssS2koHHIY//9L6+UFNX+PKCqPac1Co56Dh
mkv7j2W3//GOo34XnzDn1tGv0rgNmTBvQ3DQ+kXr9rfsd+MyevnK5qd6fdbfz4x4frRaFRIVG3Rk
c1qtUHpHPGo+ezZkJzWNePIThpLUzasSDAlxT4WYMg7D8vX7c8g4AMAipKh63vJHW18s0nhPmvNc
hN/ryceL1WOmLVoW1HyqbyhK3pNcKrxmbUpYbvqFJ/35M2hE9+gLE0/lStevEuKXeaTHz1l/+lBm
aYy39PtMFTQtYavS/InVEXEr4hKzz5Too1xoxAEAXeMcPm3RypA2ztJ+oxesnOmc89fFCw5WXa42
Xx4tSz0opRv+i3a8+rRHdsKCVw4nHs6dHxTa/GYHd1GUnJZVWengrKy542iEupykw1lG55hVb788
Wr8v/tnX0venFEXN8Fbpis7kG0Xw7Pj1M821cb2uofnc3pB/6v3EcuE7ef1Wc8MNXXWlsiksUI+Y
OnNEuGvBsawMv3Fzl3ZYjb+zainXMPhGSYnJ3qz0Ql34CNMGqodMnTnE1FYlMymndsSMZ5ZH3viL
U5F9+Fix8Ji8aceSgJKdyxfsS96XWRk5Ttv8suOQGfPiJhg+Xfbi2hRzjbKDgEPlHTVnXlRD0fuZ
R8/lD4pd+twklzsVV7vLMpQeO5yhV4xaszFhiiIp7sW1x5MO50xeHNL+p3ewjU0vB0YviI92NjcA
KUzLq5o/yKP9ZWnDYxeHC93Jn/xIkJU+fRcVQ3ny7qQC81OP8HFPzJm5PD5+x2f7Pt6xalawoxDG
0kMJj0199fMK8xwVX8ZPnRH14LSomdvP6Y1VmQcTFr0Q++DMxybPmxS5cM072aYMTOUdPSPE/bYD
TJf9fvyquTNWrfnvd1bFvLD+ZNOZoezjZbNNSxu7ulXzDYk+Z/PMGYs2mxdoakW8Klqa7cE5cYfK
W85nSPtgzZwV0ueaO9Moh8eE+Uifqw1ZsNKcbugytyx65rGxs2etPHxBWpAmZNHKyQE//YmodBwS
6KUyb92aqfOekLblwRmz5r+6dnd2VVW7q6EMn7Z4hjndaLj0qWnT4recrDbN5TJ6wbLRt22+lF2s
X/TC3Dnx6/d+89WB9ErTtEFRU4KdpQ/3C44ONs2ty/oyuf3YwlCSvnVVwnuZeuESvmrTiumBDqaA
KTB41JhA9w6+ywCAO5Cu1O3ctOGv0uO9zy7doWtm5aXUbKPwDYsOaQpElJru5w61Bfk1Qunqo8tK
zhEensJwObu0uRGi8kaeUltSWSvU3gFaTvQA0GVVaQe2mk/vW3afKmi47UVDVX5xlRDuId6m87iu
Jje/Vnj4D/FQCxfvkX4OorLoQuWNluFK1wA/45ndh3OVgwI87vy5etOSFe7Bg9QqpXOIv7tUn8os
My1L4xrqoRBZ7y5f/vr7x6S/OGqN6uZbsnL1wj08anhTtV/jpO2NSrOUsGTWOoeERUUOUl7OPlt5
h37zDZXFBZVS5T/I3UVoPIJ8tdJ6Zpe2/kvZUFGee7lWaL1HeHTzD2K7xdWu2sKccoNwHRLoKF3G
HhLuJUR5weVq0UMNhtKcLFMLTY3D/fBHt28PMmosPf7W8vl5i5bNiA6/1c5WGzJueXxtyaLtJ9pv
yqEvyC50iZi7ZvYQPzdnrYNS6dj0dq2Hv7MyufTWgWk4s+3NrYfypAmFBaauK8IiGi7t2rzvRE6t
suHwuRlBERqh0no7a4RzcFREU6Mmpff0NQmxpmcKd/OaqfyCR2gP3D5IqsH8C1JIp7PRi9cYI/Kr
C7OyzmZmJWd1MFiGQ8D40UPMyyxJ3LP1UI50ftz7xgcR4c+FqqRUb2Ko9lTSrZkv7V27fb+p5Uhx
ofQv9ZGk7HFPBQmPMdGhHlkFY8YFmBPcjIPppR1+lQ2VpoxDJMQ9HT561Xoh4nbqZ6+On1C0aU78
3oKeDfsKAPex0pSje1NMT5RjBkU/2lEX4gZDrXngbTd1Q/aW+at3SX/RpOtau5eEdqMVR4NRr6sV
SlGYuGdvZVCoNEVXqzNl8TdnKPt87aub08TIpbOjPAk4AKDLDAWp+5uu4mprRsSMvtX2Ievdp8e+
a+onPmVFXPMFy+oq6fKrWmkOmJVKjamCUKWTzvjm06/SwTfY4fTOLPX4aN+SzIw7faxepzctTKMw
L8xJWkSVztTuQ6MaND1hddWG7XuPH92cdnRr4MQ165dMMp/hDTpTvcPZs3er1g2Xs8+UCHW4saRB
odYXp2ZWP+Xn1sH8BkOZ9FdPqTKvlcpBrTQVi/7Wn6qapFXzTFUebfDclxeO6mZXyvaLq/236KT6
qVKpNjdyUaqk/xiqKo0Novv0KRufGrvR/NR1+pQgrej7+vxtYk2dl9YuOrJW6RgQHhYREz19aogp
nfQbHR2+50RiTTtvchz5u/j1c9rqoaRStv5yVhfkV1t+aFFdeWlT7mgwGpq+aUqFUnpoHJs/XeXk
4de61bHSSW0acOS2OKAm453tH/uteCJE7RsZ7RspTZkpzEPXxMUdPNd2KzSFWtPUkU9Kf8ubZjHo
yiulRFNlGklVLa3MzXRTyjVb5qP67MOHMqcHhahcgqfHhJ2d4G9uPJKe1Jkb0FZmbY1L0CfELTZl
HA7JJQoBAOiRFgOt3YlK6WD686Yr04uIiDmTL7xz5LToNunviEIYxPClG1dpL7234IjQOLT4Mac/
u2fd2kPF7lNWxc0O6m4vGAC4r7m3MQCnmTrw4ZDa0ynFpfnVTQmGVHt3Vt8Y9k5jMOhMoYbzrQqN
0j08IjpLKCd4O++706dKNQGNKQrQ60xVboPBVAm62ShA5Tl68YbRCyqyk954fcOho1u3RYXGh2tN
M5h+1esvm2KOXuvvYCjNSi+U6k0fbnyl6d8peZVT3TqozCuluEEKDxrMF30bzBG/2qHlYBPuYyLc
c1IzKouqDMrurnZHxdXeWzSmP6AGvcE0r6FB+o+yKR8xZRzdi4i0wbEx/mql0/AJ0VHNjTSF8qeL
kmNflHb06S4q0m8s7Y1jyFCTm3J019qNO441NfJx0KrNL7VV81b6hj09tWlw3cz3Vq6YHjktdv4H
F9qOzowGQ3eaGNypwi+dgoxtfJaupumNurQ350ZOM3WBufkY++KutkbolPLdDQvmTZ8Ttyburx8f
yy4xb4U2MjY2xKGd1TBfeTNROvu5NrXHUmpctU1nUINe39DBehoLjx05beryow6d/8x0c2+xkpTk
MyWdK6LKrF0r4zedrBYuIVEhdMkGgLtI4zbEU4iCrDMlDqEzZscGOtz2uu7ypbOZ2QWduQeZykGr
dRKG8twSfUNl0dnLpoE/nJt/husv7F6/6o08n9kvb4kfJ69R2QFABvxGL06IXxPjaMg6sDfFXOtR
Ovm4KERlXoF0VVJXfi6/Vjrhe7ToHqj2i43bmrAqxrsz1We11tVZGEuzivTSpdCcvFIhmusLDdUF
l00XRlUuQdHPTxuuFFUl5QZzrUHtEeSjFKVpybnNf0EMPWmP0I7qCyfzDNqwRetf3rRp1axgRVVm
emGHf7BUWld3jdDnX6rSmQbALqgUSk9v51tF4DhixpKE9TMClDVJ7yRd6O4at1tc7XJw95AyiPIL
+bUNorYgq1ya4utp+ous0jhJq6cvqTbVxXTlJTqhdHFTd2KfmcbgWPnc8mUzJ4XcGMNV6SRtu9Cb
FmJq4HNZSlGcnNXdi0/uRX38NrFz178aq8w7k5WekVZU2SA0flFzxzQFV6a+G02JnanVlovpt527
9FVvroorm2MtXdGZrLwqg+OomOZeG3dgqK3UNS3BwcPDVSny2gsyDJV6c4qpVHu4OStzSjvXCESf
n3muIjrKRWjCZyyecWn9vpwqg4N7eFjU+IgITfqmtUcLb1+Ow/Ann4lWpe7dl34iJ+tEYvKoNQkb
ZnhL002X16R4sI3VqC1Myy6Z4+0hhEfM7EVp1bsy1VFLZ4aaN78hP+uCVETtx6GGksyPj5vGzpHK
0/xrtij5UFaV6BRl4MQ1a2YO0dJ2AwB6ja7o84OHM9Kyq0zNVg9sFUERMyZHeCqFxj92dsThV1K3
Llt9JtypNKW29am+OvWNl15JFA+/+vraR93u9BnqgJhg90NH98bFX9AWZ+hFQEyIj/mPSOXJd+Ne
S9er/X0b0ndtSBdKt+ZPBwBYinRqnR0dkLgvaU/y3DHTfFXeEU+Odk5L3rwqPlVbdLpEBMyePLK7
t6/ShEyeHpy0NXHjKp2/IS3LoA6bFWMeMlOXvWPRurPasIgQJ33mqQyDcPdwVTf3o4+aNeHAK4lH
Vs0pigp3KMkxxibEmW/yqj978EhSWnquVPvP/3LXG9XDJ0x7IvxWq0PzOCOnmu8UM2PyrS6NhqKk
d3YWmmsazoHjpk8N0lQUnc6qVfpFRI8J91AZlGl79u7MTM03hHYwNqdL2FPjvU58eDBuWbFPZXqu
cI2dMfq22F0TMm3uhCRpzfemRcdFdqo5ZGeLq11Kn6mTR+176/Ta+FWJytyUGmX4M7HB5khEGxQR
pDid9tbyRak+lZnS39bhY4Ldu3edQOU4ItxL7ExduyjusHRIZBnVY8KG9KEWlX29i4pSrQ0KmSQ9
ZrSarDv5wd40c/8UQ/m57Grh5yRUQYvf2bNY+vl18NVnN2QnZ+lDw9XCM3bDB2EFOik562SDgtrS
tCLdo04aoY6I25gUZ7rp7LL52zNu7wxirMrPK20I16iEx6Or9z66WjRkb1kQt/dOV8YMBalvb/sy
IG6ch3CLWrk+aqn+5hA+DWlt3hVF4RwS9tTU2KeWVpeU1BqUjs0boruUkV3b3mrsSvlgx8GglVO9
VapBj8Wvf+zmwioyd7yRlGvouHlUzbmDSWenzBvRtFbZp5KyO3tXFKXS2zfE2/fGP3U52RcqGYAD
ACyq4VLStoMnzH+VDDnJe3OyDZETzRGD0nfqS2/7Hd6x7UDS8Sy9NhJpzCgAABAASURBVHD60mnD
u/tzRxs5L25pzfp30jPyHQOmvBA3o3kYdoPO3PNRn5f0YZ55gqM+fCIBBwBYliZw8qzxR9YeP7A3
LWpVpJPHoyu2qFw3bUvKqHSN/d3qRXNCul+Z1Qx6enOCevPOXYl5yvCpL6+c3TTQhtAETZ8fVbk7
/fCeGqH1f3jeksXzw5s/ReU26eV12vB97+1LTjpUqwyc7NHUWKCh5uy+PXuzzL/29TmH9+RcUEbF
ht+6U+ytcUbMfyxajNlUk3HoYPNwIcFuUTFBoiD9bKVwj/E2RypK90BvtUg/m1neENJBmqAOXZmw
yW/7lp3phdqIRWsWzmojwnBqjop2Js8N79ZNXtorrvap/GLjtzrseGPP4czagCdXLF8W3XyVXeUd
+7uFuWvfPZyVXiUcAmLmLZ8yqLvtINUjZi9ZVvLmjsQsKfByDp68aGmUbx9qU2lVVdMo5CPqwWld
md0hYPzE2AlhI0IGBfiZvy0N+srK4nPHDry9LTn3Ruig9I1YtHLh9MjmUUhNAccrqXrfiAXLZseO
GaRViYbLaXvfKQ5dOc1UaW8KLAxe0zevWyUlIKLo/UWrTbdEvUntH7ts4aIpIc3jA7cdcAhz24qF
q56PHtIUoDYHHKPX7FhturFQxZdrFqw/USKUHlHxO1ZHtZhi+oTgiYuWzYwKdNWaBt2QVu9SRmZW
8qHDh1OKf9IQRBEwZeHy2SHOGgdnTyfTWUZXdubkkf07jyQ139akjdXYZbrti0PAlGeWzx8d4OEk
xR8NurLCtCNbNhw4bW7hIq3VbevZitIrdv26ONMNigxnNjTd3fbuSf7mgAAAAAAA3H/6dsCBn4MU
cCQkxE1wErq0hPkJh+/ubVAIOAAAAADg/tT376KCu0cbvOjlhVGB3r4upqYlBYkHU7nJKwAAAADg
riDggOUoHdwDB/maersYCj7bHr85vZPDiwIAAAAA0EN0UUGfQhcVAAAAALg/WQsAAAAAAACZI+AA
AAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAA
AACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAA
IHsEHAAAAAAAQPasqmoaBQAAAAAAgJzRggMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAA
AED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQ
PQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+A
AwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAA
AAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAA
AIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAg
ewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4B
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
OAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4A
AAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAA
AADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2bMVspKackYA
AAAAAIDeFzEmVMiHVVVNowAAAAAAAJAzuqgAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAA
AADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAA
skfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwR
cAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwA
AAAAAED2CDgAAAAAAIDs2QqZaShO/Hzne5fKjfa+E6LmLQh0VjZNr/3uvc8PHSssrhG2I6JWvzTS
TdmFhdaf+eIv//f7US89Ocm//QIxVH316t/2nr3ecprX3N+8+KuBiuqc/7fis0zX8NUJka7fZ7yx
Krl8xKTVfxjmLBryd+x5/RPdrTc4Dvq3dY+HOImOGKrSdyUf+aJQ2kbXET5jH48YH9pfmnz19JF1
f77QYlma8a/M/tUIlXnrv/9q22eHvqqut3cKeWrSnCnuduap6f/93rsZ/X+VMGu8vyhLPLBuW2nA
vz+9+JH+ovy7N1Z8nmv8yYYYvj8Y97ekfPtRv//NnFGq/B3vvf5F/znrnxzl2jSXVPhf7H7/UnHN
daFwif7Dk1NNn96tbQQAAAAAwKJkFnDU56Tt3nap3NElwPVq7t8/f9/f5d9inBXSC4aGqnydGOii
qamoF1119bvES/VDIsO8OiwNpYPfhJHj/Rqunv3uTP5114eGDnN1cA20V4g7c30oeJirjfTEdqCX
q0PH8zbkv//pu59Ua/x8Qr1EVc6lrzKGjQrtb3fjZTu/QaEjNKYPVfQfOtCm6S2573+296tqobCx
ravOfOeTj7x+MyfU4c6r5eg2amxTFGLrNaLlhtR990Xx1ZGDWs/dWHXi8y3bLulMW+EkZTfl1Q1C
qLq1jQAAAAAAWJi8Ao6Gsq8uFQtN5G+f/NXAgndXffbdV4VVE5xNjTWUzmP/8PRYc0uK70TXGPMu
Hb9gE/LvPs53aPSh8nok8leiMX9HgRRw+MWM+1WoSnSKfUBMZGdnNjQUX7gqFF5Tf//4KFdp7zTW
1wq7Fq9rRob/6mn3VqlKdelpKd0YOHRRwiN+35/8S9w/MhOLr4YG9r/TR9l6BUbPbbupi+7sd+dr
fF1brVh1+seXdC0ablyttenmNgIAAAAAYGkyCzjKi6XKv4tbbUFmrXB2FI3l31cZRZd6o/x0mQXH
ssoHBj41osetDsoLPt/R2L+utNx42wt1uYknP8owxQHOI4IjRzl31OhDqXLz6y/OFr//8oH8X/1y
/NjBbq3XS5eR9pHR1ILD1st3/ATf/kphrPm+TApBRni7OdnaCS8vx3+cKS6tqg3sf6cNaizOSdp1
1ZSeOA4MjRnmd2N+W08vr7rS0xnVk1vMbPy+9HyxEF6+YUOaUgxV6+V3ZRsBAAAAALA0WQUchsb6
2utCIcq+Ov15udswKdeoqas3CNGTaKK64KvTDb5PDfXqUUpiVldx5u8VTU/tWr9S/nVWufmJptZr
1B0q/6qApx59RiR/9EnxyW3FJ99zi/7t41Nb9Depz790Mt/8zFOEjDUFHI11dTqjsHWwMe1Lpa2d
tPS6zhVLTdnpT8pMTxRuzqOG+DncOBgc3EcF1h354lKZX4uZDQ1SbmProLFrZ2Fd2UYAAAAAACxM
Xi04bG2VNsJo6zf3yaccqw/GnRdKlZ3oicayr7JyFT5zRjqLnvNrMchoqxfsI196+qnOd99wGBi2
4MmwuVdzE5N3v3MpaUdaSOC4m80rXJ+Ytbp1FxVbe3sp1JCin0ZhzoCkHEJhozDnNQrlbfu3ZaeS
9kdjVdp7PeLT/79zzihbjKiqVEkf2lira2eIky5uIwAAAAAAFiWr28QqbZwHqoTxav7314011eVS
iuDYv39Pmm/Ulp5M/N75kZCAe+iWH41Xi6+a+rgo+wfEjIr0E6JGV2Xo6A0Kx/7OUsBRXlpVK4zf
l5XXCFtXd/MwpLYaRykPaiiraRDien1xXaOw7e/YqQzCzm9YqFdd7tk6Ybz5KU6uA4UoLviuuLFp
PY0GAQAAAADAPUJeLTgcvMb6aI6dP/mXD8sdr+bWCa+Rg1ybGiAYrn6XmHU+v7S4rnloCdchw8Y+
PLDj9h1Xz2Rl1rlPHuXSy/0pbo1PYTvQa1TM4I4GDTHUZW7bc6h84NCRTnY1pWfyhfDUtBz99OYY
HKa7qMQED3O1FU6+kWOdMv+etfP/q3auKS4WyqETfM0foXIe6eX8yfmTf/6oPFAUn60WjoNC/G4F
HLfG4BC2XmN/OSqwRVakcAoZ63LkQlnjzSkO7mOneJ3ZVnwo7m+5o1xEcYXdE9PmPdy/O9sIAAAA
AIClyew2sf1DI+fMrfvoo8LcYnuvsZFzfnWjs4ax+swnaae/Nz83Dy1hN3JgWMcBh6Eq8+/FYuSE
oV69Xgg3x6cQjjq/sR1W/pX2AY+HD/0o6/zfi+vtNb5jx0yeO9KvRfJwawwOoRGhw0wBh1ANWzBt
kdfJQ+9fKKgTtkPCp45tzh36j4j41RN1H31SmHtWiIFe4xeMGdqyrcrNMThya8i/AAABWElEQVSE
8HIcEhro0CLosXUOHRbwftn5WwOm2nrFPP6iY2bSJ1mZX12oV7hEO6m6uY0AAAAAAFiaVVVNo7gv
1ed8+cafi4f+/smpgX1m5IiG3Pc+3PJxXciLs1q0rQAAAAAAoO+7bwOOxqtnvztd7DQqxrtPJQGG
2uILOs0Q9/40oAAAAAAA3E/u3xYcAAAAAACgz5DVXVQAAAAAAADaQsABAAAAAABkj4ADAAAAAADI
HgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfA
AQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAA
AAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7/z8AAAD/
/xxvA7sAAAAGSURBVAMAG8/rjPINj6EAAAAASUVORK5CYII=
```

## File: `reference/1440x900-scene.png`
SHA-256: `1777fd18aca05fa66040645a6bc5dac0464b4af12781d528a55f98e0a91031f1`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdB3wT9f/H8W+bJmnT
Jt2lm9ICpeyNTEFBQBAEHCBuUdx7i/hz/X7i+IsTQURRFBRFARFRXCDIpsxSoKV0073bdP6vrWJ7
KW2AJuTS1/ORh5brJZfkkut93/f9fr5OncJGCwAAAAAAACVzFAAAAAAAAApHwAEAAAAAABSPgAMA
AAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAA
AACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA
4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgE
HAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcA
AAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAA
AAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAA
xSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEI
OAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4A
AAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAA
AAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAA
ikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIR
cAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwA
AAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAABAAAApSPgAAAA
AAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAA
gOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4
BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEH
AAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAA
AAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAA
AMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDx
CDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIO
AAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAA
AAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAA
AIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDi
EXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQc
AAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAA
AAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAA
ABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADF
I+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4
AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAA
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
UD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSP
gAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AA
AAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAA
AACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAA
oHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKge
AQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8AB
AAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAA
AAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAA
QPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9
Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAADVR+F6AAAFf0lEQVQAAADVI+AAAAAAAACq
R8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFw
AAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAA
AAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAA
AFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABU
j4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPg
AAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAA
AAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAA
AKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACo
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
6hFwAAAAAAAA1SPgAAAAAAAAqvf/AwAA//+byU0xAAAABklEQVQDAFrGcYRbAWHUAAAAAElFTkSu
QmCC
```

## File: `reference/390x844-demo.png`
SHA-256: `8f7c4bdb807f6f250d19d2d53f187da579c038c51d76063f5fdade7ca91f2853`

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
