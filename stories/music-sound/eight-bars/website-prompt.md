# Eight Bars — Website rebuild prompt

**Scroll / Studies · Vol. 04.01 · Music & Sound**

Rebuild this finished editorial site in an empty directory. Build up an eight-bar loop and hear what each track contributes.

## Scroll direction

Desktop: a pinned four-plate scene begins at the top of the scroll rail. Each quarter introduces a new plate; the final portion of each interval crossfades to its successor. Scrolling upward reverses the sequence. At widths below 960 px, heights below 680 px, or with reduced motion, the same illustrated steps open in normal document flow. The interactive activity works in both layouts.

1. **Count the grid** — This eight-bar loop runs at 120 beats per minute, with four beats per bar.
2. **Set the pulse** — A kick marks the foundation while the other percussion fills the spaces between beats.
3. **Anchor the harmony** — Bass changes the sense of weight without needing to play on every subdivision.
4. **Leave room for a hook** — The melody lands between bass hits. Compare the full mix with one track in isolation.

## Interactive activity: Mix the loop

Press Play to start synthesized audio. Mute or solo any track while it runs. The radio controls compare the illustrated layers. The controls expose Drums, Drums + bass, All three. Keep the accompanying text readout in sync with the illustration.

## Rebuild and verify

1. Use `python3 tools/rebuild.py stories/music-sound/eight-bars/website-prompt.md ./rebuilds/eight-bars` from the collection root, or create the files from the fenced blocks below. Copy the text exactly; decode `base64` blocks into raw bytes. Every block carries a SHA-256. No runtime asset download is required.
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
SHA-256: `daa83fcf9b8d9b28849fe6df19303c074930c1e67eb2ca8730ad13c31aa18b79`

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
  --paper: #192134;
  --ink: #f0f2fd;
  --accent: #93e6cf;
  --wash: #27354c;
  --mat: #18202f;
  --light: #fff2e1;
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
SHA-256: `f6077e084e353610686dff82f6d51e4ad4b23e52004ea7f56c098029156c6fa7`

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
  "title": "Eight Bars",
  "deck": "Build up an eight-bar loop and hear what each track contributes.",
  "layout": "poster",
  "visual": "Listen to the arrangement assemble",
  "cover": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#18202f\" stroke=\"none\" stroke-width=\"1\"/><text x=\"28\" y=\"155\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">DRUMS</text><rect x=\"110\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"145\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"180\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"215\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"250\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"285\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"320\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"355\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"390\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"425\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"460\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"495\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"530\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"565\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"600\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"635\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><text x=\"28\" y=\"240\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">BASS</text><rect x=\"110\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#62d1b5\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"145\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"180\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#62d1b5\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"215\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"250\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#62d1b5\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"285\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"320\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"355\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"390\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#62d1b5\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"425\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"460\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#62d1b5\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"495\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"530\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#62d1b5\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"565\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"600\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"635\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><text x=\"28\" y=\"325\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">MELODY</text><rect x=\"110\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"145\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#f3c76b\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"180\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"215\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#f3c76b\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"250\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"285\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#f3c76b\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"320\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"355\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#f3c76b\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"390\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"425\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#f3c76b\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"460\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"495\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#f3c76b\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"530\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"565\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#f3c76b\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"600\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"635\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#f3c76b\" stroke=\"none\" stroke-width=\"1\"/><text x=\"120\" y=\"91\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">BEAT 1</text><text x=\"260\" y=\"91\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">BEAT 2</text><text x=\"400\" y=\"91\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">BEAT 3</text><text x=\"540\" y=\"91\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">BEAT 4</text><text x=\"28\" y=\"401\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">ONE BAR OF AN EIGHT-BAR ARRANGEMENT</text></g>",
  "frames": [
    {
      "title": "Count the grid",
      "note": "This eight-bar loop runs at 120 beats per minute, with four beats per bar.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#18202f\" stroke=\"none\" stroke-width=\"1\"/><text x=\"28\" y=\"155\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">DRUMS</text><rect x=\"110\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"145\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"180\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"215\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"250\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"285\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"320\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"355\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"390\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"425\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"460\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"495\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"530\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"565\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"600\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"635\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><text x=\"28\" y=\"240\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">BASS</text><rect x=\"110\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"145\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"180\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"215\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"250\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"285\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"320\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"355\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"390\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"425\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"460\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"495\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"530\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"565\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"600\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"635\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><text x=\"28\" y=\"325\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">MELODY</text><rect x=\"110\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"145\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"180\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"215\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"250\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"285\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"320\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"355\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"390\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"425\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"460\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"495\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"530\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"565\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"600\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"635\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><text x=\"120\" y=\"91\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">BEAT 1</text><text x=\"260\" y=\"91\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">BEAT 2</text><text x=\"400\" y=\"91\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">BEAT 3</text><text x=\"540\" y=\"91\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">BEAT 4</text><text x=\"28\" y=\"401\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">ONE BAR OF AN EIGHT-BAR ARRANGEMENT</text></g>"
    },
    {
      "title": "Set the pulse",
      "note": "A kick marks the foundation while the other percussion fills the spaces between beats.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#18202f\" stroke=\"none\" stroke-width=\"1\"/><text x=\"28\" y=\"155\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">DRUMS</text><rect x=\"110\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"145\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"180\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"215\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"250\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"285\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"320\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"355\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"390\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"425\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"460\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"495\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"530\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"565\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"600\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"635\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><text x=\"28\" y=\"240\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">BASS</text><rect x=\"110\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"145\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"180\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"215\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"250\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"285\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"320\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"355\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"390\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"425\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"460\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"495\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"530\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"565\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"600\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"635\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><text x=\"28\" y=\"325\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">MELODY</text><rect x=\"110\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"145\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"180\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"215\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"250\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"285\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"320\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"355\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"390\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"425\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"460\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"495\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"530\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"565\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"600\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"635\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><text x=\"120\" y=\"91\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">BEAT 1</text><text x=\"260\" y=\"91\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">BEAT 2</text><text x=\"400\" y=\"91\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">BEAT 3</text><text x=\"540\" y=\"91\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">BEAT 4</text><text x=\"28\" y=\"401\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">ONE BAR OF AN EIGHT-BAR ARRANGEMENT</text></g>"
    },
    {
      "title": "Anchor the harmony",
      "note": "Bass changes the sense of weight without needing to play on every subdivision.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#18202f\" stroke=\"none\" stroke-width=\"1\"/><text x=\"28\" y=\"155\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">DRUMS</text><rect x=\"110\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"145\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"180\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"215\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"250\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"285\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"320\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"355\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"390\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"425\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"460\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"495\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"530\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"565\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"600\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"635\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><text x=\"28\" y=\"240\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">BASS</text><rect x=\"110\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#62d1b5\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"145\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"180\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#62d1b5\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"215\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"250\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#62d1b5\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"285\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"320\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"355\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"390\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#62d1b5\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"425\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"460\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#62d1b5\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"495\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"530\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#62d1b5\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"565\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"600\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"635\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><text x=\"28\" y=\"325\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">MELODY</text><rect x=\"110\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"145\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"180\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"215\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"250\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"285\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"320\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"355\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"390\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"425\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"460\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"495\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"530\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"565\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"600\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"635\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><text x=\"120\" y=\"91\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">BEAT 1</text><text x=\"260\" y=\"91\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">BEAT 2</text><text x=\"400\" y=\"91\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">BEAT 3</text><text x=\"540\" y=\"91\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">BEAT 4</text><text x=\"28\" y=\"401\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">ONE BAR OF AN EIGHT-BAR ARRANGEMENT</text></g>"
    },
    {
      "title": "Leave room for a hook",
      "note": "The melody lands between bass hits. Compare the full mix with one track in isolation.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#18202f\" stroke=\"none\" stroke-width=\"1\"/><text x=\"28\" y=\"155\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">DRUMS</text><rect x=\"110\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"145\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"180\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"215\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"250\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"285\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"320\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"355\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"390\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"425\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"460\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"495\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"530\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"565\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"600\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"635\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><text x=\"28\" y=\"240\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">BASS</text><rect x=\"110\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#62d1b5\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"145\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"180\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#62d1b5\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"215\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"250\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#62d1b5\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"285\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"320\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"355\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"390\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#62d1b5\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"425\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"460\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#62d1b5\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"495\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"530\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#62d1b5\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"565\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"600\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"635\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><text x=\"28\" y=\"325\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">MELODY</text><rect x=\"110\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"145\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#f3c76b\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"180\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"215\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#f3c76b\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"250\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"285\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#f3c76b\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"320\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"355\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#f3c76b\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"390\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"425\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#f3c76b\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"460\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"495\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#f3c76b\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"530\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"565\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#f3c76b\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"600\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"635\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#f3c76b\" stroke=\"none\" stroke-width=\"1\"/><text x=\"120\" y=\"91\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">BEAT 1</text><text x=\"260\" y=\"91\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">BEAT 2</text><text x=\"400\" y=\"91\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">BEAT 3</text><text x=\"540\" y=\"91\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">BEAT 4</text><text x=\"28\" y=\"401\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">ONE BAR OF AN EIGHT-BAR ARRANGEMENT</text></g>"
    }
  ],
  "demoTitle": "Mix the loop",
  "demoIntro": "Press Play to start synthesized audio. Mute or solo any track while it runs. The radio controls compare the illustrated layers.",
  "control": "Arrangement diagram",
  "options": [
    {
      "title": "Drums",
      "note": "Percussion grid only.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#18202f\" stroke=\"none\" stroke-width=\"1\"/><text x=\"28\" y=\"155\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">DRUMS</text><rect x=\"110\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"145\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"180\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"215\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"250\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"285\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"320\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"355\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"390\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"425\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"460\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"495\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"530\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"565\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"600\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"635\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><text x=\"28\" y=\"240\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">BASS</text><rect x=\"110\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"145\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"180\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"215\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"250\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"285\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"320\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"355\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"390\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"425\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"460\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"495\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"530\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"565\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"600\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"635\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><text x=\"28\" y=\"325\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">MELODY</text><rect x=\"110\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"145\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"180\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"215\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"250\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"285\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"320\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"355\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"390\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"425\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"460\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"495\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"530\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"565\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"600\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"635\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><text x=\"120\" y=\"91\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">BEAT 1</text><text x=\"260\" y=\"91\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">BEAT 2</text><text x=\"400\" y=\"91\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">BEAT 3</text><text x=\"540\" y=\"91\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">BEAT 4</text><text x=\"28\" y=\"401\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">ONE BAR OF AN EIGHT-BAR ARRANGEMENT</text></g>"
    },
    {
      "title": "Drums + bass",
      "note": "The bass adds a second rhythmic line.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#18202f\" stroke=\"none\" stroke-width=\"1\"/><text x=\"28\" y=\"155\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">DRUMS</text><rect x=\"110\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"145\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"180\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"215\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"250\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"285\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"320\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"355\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"390\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"425\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"460\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"495\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"530\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"565\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"600\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"635\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><text x=\"28\" y=\"240\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">BASS</text><rect x=\"110\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#62d1b5\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"145\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"180\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#62d1b5\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"215\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"250\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#62d1b5\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"285\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"320\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"355\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"390\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#62d1b5\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"425\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"460\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#62d1b5\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"495\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"530\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#62d1b5\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"565\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"600\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"635\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><text x=\"28\" y=\"325\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">MELODY</text><rect x=\"110\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"145\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"180\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"215\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"250\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"285\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"320\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"355\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"390\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"425\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"460\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"495\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"530\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"565\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"600\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"635\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><text x=\"120\" y=\"91\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">BEAT 1</text><text x=\"260\" y=\"91\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">BEAT 2</text><text x=\"400\" y=\"91\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">BEAT 3</text><text x=\"540\" y=\"91\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">BEAT 4</text><text x=\"28\" y=\"401\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">ONE BAR OF AN EIGHT-BAR ARRANGEMENT</text></g>"
    },
    {
      "title": "All three",
      "note": "Melody completes the illustrated arrangement.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#18202f\" stroke=\"none\" stroke-width=\"1\"/><text x=\"28\" y=\"155\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">DRUMS</text><rect x=\"110\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"145\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"180\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"215\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"250\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"285\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"320\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"355\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"390\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"425\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"460\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"495\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"530\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"565\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"600\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"635\" y=\"130\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#ff8368\" stroke=\"none\" stroke-width=\"1\"/><text x=\"28\" y=\"240\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">BASS</text><rect x=\"110\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#62d1b5\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"145\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"180\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#62d1b5\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"215\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"250\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#62d1b5\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"285\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"320\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"355\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"390\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#62d1b5\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"425\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"460\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#62d1b5\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"495\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"530\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#62d1b5\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"565\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"600\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"635\" y=\"215\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><text x=\"28\" y=\"325\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">MELODY</text><rect x=\"110\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"145\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#f3c76b\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"180\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"215\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#f3c76b\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"250\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"285\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#f3c76b\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"320\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"355\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#f3c76b\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"390\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"425\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#f3c76b\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"460\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"495\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#f3c76b\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"530\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"565\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#f3c76b\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"600\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#344154\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"635\" y=\"300\" width=\"28\" height=\"50\" rx=\"4\" fill=\"#f3c76b\" stroke=\"none\" stroke-width=\"1\"/><text x=\"120\" y=\"91\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">BEAT 1</text><text x=\"260\" y=\"91\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">BEAT 2</text><text x=\"400\" y=\"91\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">BEAT 3</text><text x=\"540\" y=\"91\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">BEAT 4</text><text x=\"28\" y=\"401\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"start\">ONE BAR OF AN EIGHT-BAR ARRANGEMENT</text></g>"
    }
  ],
  "sources": [],
  "method": "Original, locally synthesized audio; playback requires a button press and stops after eight bars.",
  "audio": {
    "kind": "beat",
    "voices": [
      "Drums",
      "Bass",
      "Melody"
    ]
  },
  "table": null,
  "lab": null,
  "category": "Music & Sound",
  "volume": "04",
  "issue": "01"
};
```

## File: `tests/behavior.json`
SHA-256: `7a7c4d3d8e702cd279be1c33a0cdf6d9ef67cd5b735fcb40c4e3a0133e0c4aa4`

```json
{
  "frames": [
    "Count the grid",
    "Set the pulse",
    "Anchor the harmony",
    "Leave room for a hook"
  ],
  "options": [
    "Drums",
    "Drums + bass",
    "All three"
  ]
}
```

## File: `index.html`
SHA-256: `a5700c4545bf56130d750693eb9faea279ba35415ddf58814b5b3ac9c1750fa0`

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#192134" />
  <meta name="description" content="Build up an eight-bar loop and hear what each track contributes." />
  <title>Eight Bars — Scroll / Studies</title>
</head>
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>
</html>
```

## File: `package.json`
SHA-256: `b0d1237a2ab83129160b42d4eafda37f630313e96aa71dc1f8549aa30624c08b`

```json
{
  "name": "scroll-studies-eight-bars",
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
SHA-256: `3104d9e6764cd714d96af0cba51648e9e66c1b39c972bd62eae691e5da2eba1a`

```json
{
  "name": "scroll-studies-eight-bars",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "scroll-studies-eight-bars",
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
SHA-256: `e5c0c7dc14b74fc82411c7dc9610ab4932f3f7af0b686fa6d07b1f6a08e12001`

```base64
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
AElFTkSuQmCC
```

## File: `reference/1440x900-scene.png`
SHA-256: `264fd5f405b1faa565d11c8af5cda4bb3cad6d5192879b8dbc2a0ba66115b5ac`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdCVxU5cLH8QeRGWBY
ZVFZSszEAjVxx6XQFjATy9QsszSt7NbVMrWraaVXb9ry6s2ysiyXLLcSs6RF6CbigmIiFCg5Jos6
gKyjzCD6ngEXVGYBZsRDv++HT8mcZ+bsh3n+53me07xVm84CAAAAAABAzpoJAAAAAAAAmSPgAAAA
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
AAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAgAAA
AIDcEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAg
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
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
/dUvv700ce0H+/Y+tvHbe89FEzD9P25+7pdV86Po1L9+c9NT9Vc29fJh6a/72doH9zSnBqdm3va9
X764saBty9c2PXt8YDwFZC/71p6ff+X2Eeac3fXYo99Jb21G4fon92wqmnbNEld/iYMnzIY1RUsL
8vOyU90dHc31NVte3v/b9waizNyHf/7CE8V9uzZu/M7By3sxa93//cJP7s46/NyjX9+V9fQvntuw
YNTtjHoa/v7rz+xoiz5Jxh3/8Ny/359/ZUKyr7Oj7fCu6u9vbz6VGr7sjNsefuW5J4ozo66D3/ra
1n3vDVnJXz/9q0cWTxuykvbBlfzg2pWMQ3xdvP6LjRXZUXftlrUba1pTEykoc+76LS/+c3nW5UX6
e862tzXve237CwdPJ8df0MXD0lm9cdN3D148CeeueeS//6A8eeCF//TYocv7lb24dMOGitVLFhUu
mD0teba95cTe6uoXdp/sGWljrmxVy/a1X/t165xLV2vLznu/+caR3uG7kGzb8s34zIyu3uvLehr+
8evPbG/75NvLqZVP7nmqZGY0qne2bVp76YMA/PkTcAAwmTJnrd709Otx1bqn7XBtbfeM3LKVX/lh
edHSx555/OCwKnrRyoqy107sOzPWyjo7TnUPq4r1tbb1JaMJOXv0zbrm3igxJ/eO4kVF5V/54ZL8
nP/83Nb6ofHE9KLyRXG60Z3MLFxZtHD7yebUyCvJzr1t6bLFS1fOX1q+aOGDzzxbP/6MI2Phuo2/
eLY8LzrbVFt7NDmrcFn5xh/EGdAzX3/pqtpUqrOjc9hep0639kywcjxjfsWy+XGltz8xv2LF/Bfq
R6iwTSutWFd8sLl+ojHNVfra3z3bHw3b2vauC1s70N3Vdqxl1tzMaNqc+Xlx3TV59p2Ovqu+xMSt
hY9u2bSxOCvqajt8vLYpmlu0bHFZZf7cnhPjq2emWtvefie6WHMeXlBasutUz0Rqq/3vvrW7/lwy
kZWXv+iO4qLKR+LY5YWvP3FoSJ0/DomKVhdk9vekps2Jf5i+773zI64kildSUFhWUFT1SFHZNSsZ
j7wlpXfEoUNPNLOg9I7cmta26FMU1F53sKZtIDEjp7C4sKi4/PYthUXPbf7W9o7kRAqKopyKysL5
tYdGiWkyCtdtfD19eqfaG5trDpyYmb+orHj53+RHzfXP73hvyAZ3nWof9nUM9LR0DruiC0pWF+w8
MnhaJnJLKpeMkIlEyc53OoZtR/wtX5XZjHZ7iTeguWVufE6mxcctd3Ycl3R3nLq0EX2t7030DgPA
jSTgAGASZRevfbRyftT11t9/88UdbQODFftHfvXs8vv+rqK6/tfHeocsmlt6X/nOmt2nR61OJJu2
PvjMq23jalAwqp6T1T96ZfvFCtv0O//hyV/cX/TA+pJdjUOqarfmr16W09/yb9s6yjcuKy3L39/8
9vBCkx27f/Szi1ty66LvbXl6Y/HiDetLtjUeGu9j+VsLH/67uPp3qnrj5jjoiXc5e8na11/5dtl9
VevefG770OI6ah//2taxc59PlF1QWpYbtR/YebR4/erS0oUzTgw78hflV1YuerX+96ejz6Bl/0Pf
fGOklaed2vv6V/e+frm5wem9W776xPDiMmdVPPJgnG70N+78+sY3jpy5OPHOqrUVPeOrZ/aefPU/
/5dXL/6SUfjXT+55pKjn2oLG7XT9ns2XWpck8u/68c8fXXP3vfdtrxvSsCVjYWlpYeJszfbavPVf
KSvPn3uw+aqyTh+/vJJLwdbd967f0fDUhOKkzFl3rFw0s6fpX3dFVRsWrS6YtbvtXHLCBfU17Xjj
8QvNf9Lh45OvV+VXrL+n4s0h59g4CorllK9ak1/36tsjXI/Ziyue3pQO7/Z+b9N3Ll3R2YtLH67M
aR8eUNY8t3nEtkgX2y31nGqPci9FchkLy5fHx/mdrtm3zxi2cPveLWuf+KRmXKPcXk4dfP2rB1+/
+Mutf/Fff7m5as7bWzdu3vr2Z7vPAHCD6IMDgMkzvXBFaVEiaq/dX3MxmBhojX/uiKYVlK8uyEhP
GKxw9L/bcLRndlllycLMaAqdb21MvxKSPWf20DbqcwvK03FAXd2+2hPd2fkVxbMSY6zjzIlt2xu6
oyh+Rp2XiMZpbnF5RW4UvVtXXX+x6tjT8lb18b4ou7CyNGfcqxmnuGZYsjDReXhv3e76zmn5hWX5
GVcv0vN2zbupvPJVFfnRDRQ/ot+wYn4UtW17aeeRy/Xt1Lkj2994dnfHDX+Qnuw4eSzdUmBW3pwh
BzCOA1bkT+s5se9A3eGOKG9Z6cJbx1jHQOvBnbta4h9ybp+XNaEvOjFn0eri2f1tdbsP1rUmZy9d
sSg787MVlDpXU73/cHxY5+QuHLJH4ymova6pM7Hovrvzs0dY7/TCyrVl6ddb3nh275VAoeftumef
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
EDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQ
PAEHAAAAEDwBBwAAABA8AQcAAAC2L+gGAAAERUlEQVQQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEH
AAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcA
AAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAA
ABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAA
EDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQ
PAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8
AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwB
BwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEH
AAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcA
AAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAA
ABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAA
EDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQ
PAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8
AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwB
BwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEH
AAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcA
AAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAA
ABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAA
EDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABA8AQcAAAAQ
PAEHAAAAEDwBBwAAABA8AQcAAAAQPAEHAAAAEDwBBwAAABC8/wkAAP//gmCyfQAAAAZJREFUAwAT
VI1H+e4nRgAAAABJRU5ErkJggg==
```

## File: `reference/390x844-demo.png`
SHA-256: `f8e49d830c839d2457edb3396542221039582fb4dfbd42857e16e7b21948dcbd`

```base64
iVBORw0KGgoAAAANSUhEUgAAAYYAAANMCAIAAADXDp1JAAAQAElEQVR4nOzdCUATZ94/8LGaiZqE
AgkoiQpYuTQFjXIJyCJFUPEAthW3Fv6rsLuKW8VW0RatVVpFW9Fd0d2C7gu2K7ZVvFCQIouAXIqi
UU4JqAHFBCgJaiYe/ycJR0ASgoKO+vu8vtscM5NnJjPfPM8zwzxDTMynYAAAQA7vYAAAQBoQSQAA
EoFIAgCQCEQSAIBEIJIAACQCkQQAIBGIJAAAiUAkAQBIBCIJAEAiEEkAABKBSAIAkAhEEgCARCCS
AAAkApEEACARiCQAAIkM0WONxAAAgByglgQAIBGIJAAAiUAkAQBIBCIJAEAiEEkAABKBSAIAkAhE
EgCARCCSAAAkApEEACARiCQAAIlAJAEASAQiCQBAIhBJAAASgUgCAJAIRBIAgEQgkgAAJAKRBAAg
EYgkAACJQCQBAEgEIgkAQCIQSQAAEoFIAgCQCEQSAIBEIJIAACQCkQQAIBGIJAAAiUAkAQBIBCIJ
AEAiEEkAABKBSAIAkAhEEgCARCCSAAAkApEEACARiCQAAIlAJAEASGQI1neDOdbOK+ZyrRjY3cq8
vT+XXHqofHkoy9vDwdOGY2UwuOnezewz2UllkladF0pjTVi3eHLr6V+/u3pfrmmiISOWLPtwrpH6
S4/KT/30ZZ4EY9l9s8zNiqJ4iZDcKxeUHT5dckmqWOxXyzysmi9v/CEHlZPz/oxvPrLErqR8+YtA
qLEsuOuHH6+2pXU8l1amrUmsFGK4o9/HX/Bo6pNKS9PC/1vZgAEA+sVgFseyTzNgFH2rFUFT38d/
L697bGpuaUMXZpdJUChR6Jy5U9mEUFh+7zFztOnkiRxKZdmllqe6LRXnurvPfvdmYvoN4SPNU73z
FMeetDb9/mC40Yhhj26XXj9fWV1cWS9oeYwNH+lpb8q6L8wvFz02GGU9xnTMk+qc6vut91tbDN9z
GzdST1R5XqQ3d64L713xqaN5OVoLNvjJY+zR46EsA73BTcXF5Reu11xqeKgMyseDH0rqCZqpAS69
VZFdfutaRU1J21sAgBfX51rS4FEWFpbDUN0k5etL1KC/fOhjYW1FFxZIMXlz9a79lXJFoAy29Prj
9mkG5ibDKbcluhyuKM48bYYL8/gVD7VO9+h+QV5egaIWM+Z9A4J/PntvzeO2JSj/lxCVJiaXycfN
2PaxpYH+cFSfacXu8/NKyt934zlzHTHG9NFDmkqLM+481voxjwVlJXtr7iw1HztqyJ2M9Jwcadvr
QvR6GcaZxHA0pzaUFu7NboYwAqBf9bkvabD+SAM6dr/hkYGjxfC7zTJsqAGHPlj51mN5WwWHaqw/
HEPTNMl0O2IHj7LhcocIU0ubdW/oaYYbj9ajYY8abreoltZ6p/L41RbMZPKKOZYG2L3s87XaKmIA
gFepz7WkIbShVAyT0UZNDDKXFTej+gl1RJeF4JO8Zi21pTVdSTtcQ+i0yKGs6fYjW0tPKZb2YnDz
D/Z8hf77qLo4Y29RR8Ddv6SsKKGeJmllcept3UoFAHgF+lxLeiR/KEP/abqa8v92/I+P2llyWWtn
pWOw+aQ/rJg2Er91cdfpSh0rI8ZmXEd9UUbRnRdOJAyT3CkWtKDcNDYYrP5y653qjBpU7JYCqCIB
QGp9jqTHTc33CWz4KKPhtKEMKxYV9e/cfqjqmhnMef8Pn/tbUgTZXyfmXZLqtrwh+o4OY/AafoHo
MfbCCBE/8b/HEwSP6OaTfcxwtXdkrQ8eKZuW/fApAIAB0/dIElZW3pYPsfKa/VWQt48RJq2pLFem
D20kd4WfzSisRSAxcPNyXTrHeY4ZTultcbSRNtNHEcWF/VZ5IR4155yrvIsZuE4dy3meSxwwRV3P
2m7pzMlcOoYxRnp6uQa9r0/DAAAvQd8vlWy9U7r3dGn1Q4bV6OF3BZf3nqpWpQllKENfkUB679ty
fRwm+jjYTR89vLeFDZ9kb2Es4qfW9Gf/TkNNSc6tR3QLO59R+PPMr6ju8Xx4Y0cpVseAx5voPclI
HwMAvASDrOx9sVeFom/9xV+csfRfv70kgbPpAIDnu3q739CGPhbk5eSXQh4BAFReaS0JAAC6gj+7
BQCQCEQSAIBEIJIAACQCkQQAIBGIJAAAiUAkAQBIBCIJAEAiEEkAABKBSAIAkAhEEgCARCCSAAAk
ApEEACARiCQAAIlAJAEASOSV3i9JM0OXT/dt8mSrvSK7HP/J2hO1pLqzEoWzYOvOVRPVb1159+SG
NZtz+2Fgg/5iaP/pvq2k35IAtHvOSMJHuEbtXu1u+Ow70ryYNWtOCgnNM67fvXpG32cEALwN+r2W
ROd5O1pkHrnW8yCRFBN7H2dDjNQoHL9N29Y60NVeajqzeeX6/5Go7gPAm6r/+5Ko4z1njNcwoAfN
fPYcKwYGAAA9G4i+pFHTvCclXM5pfKa3wnC8p/s4nQYNIRpvV1bdJjqnJcS3mqBNB8Abb0C6t9n2
nu4jC5Jvdc0kivFkb0cz3ZYgLT2y5q9HMADAW2ZgLgKgc31duo+hho+cNNveAAMAAM0G6CIAnOs9
nXtiX3FnJzfNwtuHR9d1fo0XAWDGXuFRUd4j1CcW5+xZGpXW9ay2vtPKb3bNGaX+kux6wtK1mvrd
FbN4Re6M8ugxNA1mrE+YsV79FWlWdHhkpqZFYbiBpbu3z2wPruWYEUyckNy5XXFTwM88m5TJb9R2
9p1iYufo5eLEszO3HGnMpKNUR/M21FbxL+Zmp+Tya1uxAUQx5rk4urvyuO+Zm440YCg+XCpubKip
qsjPzc/KvdTrp6O1dvJwcrfncscYm4w0oKKXpE11jQ2Vpfy83Oz0QoH02XXXfCEFPoI7e46Pl70l
2oaoMJI71RWll1JOpKaXNEAT/g3Wj5HUVHGTZjmmfd8a4zh74uHijit0DCx9XcZSO6Yl7lY0GliO
7PtgtPKGrIR9R2y+8B/T+RrTdWGYBz/yTOcFBIb2AeHeXfIIk16N3Zl2bUAP6Ta4iUvQ+pUBkztP
LOKMkWMno38Onr4e8aujTvRUDIqpy8LwEG/nMd1iG807iov+ufoEE7ezEuJjDl+q7/dLiijG04KX
hM1xMuv+4XTmSPRv7GRXnzDibt6JxNiEnMqetiFuwPULWxLqMbb7uQu6ARv9G2Pl7h2wtrH8SFx8
bGaFtPfy0yxmLNwQ5mOpVp62begxJygzPjImrfJlfJXgFei/hhvRxE8rqOt8PsLdl2dKUT1GP/6e
7mohIrmcU3znOX/qiLsFcXuOV3SZ28A9NMhrNKX92aTgEB+zLnHXlBW3N/nGS9iLcYZd4LZI9Tzq
gukQsiF0kiGl66sUjteanQc2BTyTR92WPco9dOOBrUG8fm3+4iMcI3bHbl/4TB49M51zwOp9uz/t
3M7tDO2Ddv7fN6uezaPu01n5R2w/EOltQdM+Hc1sxopdEV3ySL0cZh7Ldq3xNqVg4I3Un31J9Tcy
zt3sfMqY6OM0RrnjUIydvCcxO9+5m5VWXIc9v8aipJjD5TL1lwydwoIdTRSfpu+0MCiw63m9usz4
mLSXcxGmgXuAp6XWyp+Zd4DXGPXjicYLWLHeexQV0wljYsD6MFeT/jogaeZ+Kz/1H6drdZU6xnP9
moUT1DIFHz19LaoS6twkZ7sui3o2lLugc12tmFoXwnQNCvc273sdG7wG+rUvSSo4mVbuF2rVdnTh
Vr7eVil7+Ng4R9+JavtsVUFKSZPpHOwFtBYfjI+3+SpMbbFMj6BlOYI9rT5hc8Z2mfZmRkxcgQ6N
ndaLB79bnUnDKPrOC0O6HqUE//DehBL1ShZRf72JwIw1LUvWWM2/LhRj+mbj37fsVmPCrdztRiXf
EKgikm7jHRZs1TWPiJqc1KQz2cXXhRK6+WTvgGULeerdamyPoJDMiujcF+9SoVh4Lwl16B4nspv5
qN+Kf7MVNzTnuUyfMb7LBNTxc1YtzF8RXyFVLMDYKyTIfWS3BRB1hdnpReW1UoyuaLJ5dqszms0J
Cc39MrpI+6Wn0orMs+mXBWKMZjqO5+XNY3dJILpzcKB70Xfpd+HvYt40/du9La/NTS1eaOXcvg9b
ukznHb5NeHty1a4wuph2li/FTLEX01qRtCeRt3WZ2rXgI2aEfc4mxnappBC30WTndNpx5Y03+Odu
KJpRTG90sKsvpbXuevG5Z/9yTcNPPepuX7GtrbMDHzEpfNMXXQMONxvPYZ4QKFKSYuweOJfb5WAj
Kg5+vSKe36h61sRPjy/nVy3ds169s3+EV6Br0uUjL9qfYsALDHi/W2tLXBi/IupEx5KTD6fmR3y1
wUP9fAI6dxHgfEIRB/Txc4JcuzUjCf7Br1d3lB9LSz5REL7p865bYJRXoFvSZS1/Z0fw475ekaRM
PYXU5Msr9qx3U89lzJDn5zIq64gAurrfMP17EQBB3Co+knu384WRjv4ebv4uaj3NjcUpRbf7ZTci
bpyNicsXq79kOJbb5RdbUbuJK3q5fwjSmB8bf7bjkCbu8pNOdG1jop/4Ecaq0MYNLd3Hdz2kpfwj
aeWNXV6S1xelpld1eYk6zok38kUbb4bjHHndKjhEeVLi2S5JJxemJxzOk3ab02qaDSo2zdSea9Zt
oTfPxh7mq5cf9f0lHiwQd52KofhozeWvSo09UaH2mfL63IOJhd0KgVu6WJpAj9Ibp98vAmguTiuo
8Z5r1vYUVbCD1CscdUVn827Jsf7Zk+S1mftiJpp3uyagg+TywR0H+VLspWpbwU5ySVMDKoN604yK
03G0TeQYPuZ9i27NOrpl0Kadgd2XSmGM6foCzpk82uDQjQbs+aFzDubdu2xull+82b3qRdypyKsi
nLucpzewHG9Mz22ytOnedK0rLa5p6v5J4tJivtTNXb39Rx/FG0NLvtXzr0VNSUFFt1LIG4pzKyQO
PPU6HWOklSk9rbYJA2+S/r9UUnr97JHLatUgXH1Xrk5P4zdi/Ud1TcDNHstRHLvn5Zz17/KptZdv
dwtBgpBLuk2Ft0UyTqM906tNZ48ZZdb934hnuntxuiHtxfp3cSq9+6dL7ggan63Bypvq73bfjgzF
p+MMerd+KKKxquHZ3wBC2lDf/VunMGiayi+tvf7sQuTiW4JuVS2MbsCgQzXpTTMAV2/Lb+enFUt6
ekd2+Wz69X4OCeJueV7p3Wdfl1QV82++/GtX5OLW1u4HNaGpnUqh4s8fKwzDFzwaKXS8+4cT8h6L
KieeWQWcQqPSaMxnSi/rcWWJVtkzC8DpmlZdLumpGIRUKiW6FwJOur15BuIPSuS1RWez7jz7ehOK
qv6+cxjFxAWdD+6h4caYGBg+x1znc9P9pU+9ZHLZs/n18silPQRNj8c4BX82vFpbUeHFzyyBive0
BJxGfWYBhFTjquM9hW0PGaYhQcFrbWD+oKSJn5Jb7RvQ9WT8neIjRf18cRA+2nHZsi5/d6KGPjl0
qX/p14ml5L3OlyBaUXWyS6Os6vDiVYkvpb1JyKStsq6dmTjYeAAAEABJREFUXIyRowxxrPsFExQD
kxHdr26USFGYEhJpt1OTuOE41HMv6NZKw+nGJt2vHZVLNMYxjT3SGMeau73LGGHcvVImbZJI4SKA
N80A3Xu7lZ929mLXfaoi8yy/f3siKRyvkJAZIzVPgFuFrAzs+7XOz/72UqjYgDQRiDuKi3e6GMOd
PIaGvQzy+lJB9y6bnj4dH2n5zC1lpLVVDYS8ufZG9/5ptg3PrPsGpzBteNzunU63+Xc05S5u4eHG
7VYKCofnMalbh5rk2a0HXn8DNRwAcbMgpVAtgaRXT2aW9+v+Q7HwDgnvelGM7HrGkcIusUcdNzci
eFJfb2NJtHb77cWZ4/QHog1I3OFnXe6a07hVUND0CZpDSfHXZCvXbQuZ9OL35my8XpDXrX2NWwUG
Te/yBx8o94OfuTi7kZ9e0kRgrRW5xTXdFjpmelgAV71s+Ahe0ELHbmkiu15QfFNjBYc6zic8VP0K
ddqEOSFhrt1Trbaooh4qSW+cARsOQN6Qvudb8RkD1c8rIb3Nv9Gfuw/dZk54aJdTwoo/rN2zL1nK
Z45boX5TcLM5S8OKIvtwrbO8te4Oign1sMO5c5aGY6n5pc2qK4wUq1Mi7IeElTfkHcmuce24ZkKB
4RCydzc36WBqehG/skm50Sj6FhN5zi6OTnZWk8coClaXdhZ7cU3FSYevuod1uVqS6RCybwc36UQ2
v0lOpXGc5sz1Hf/MxZCHD+cprz6VXj+RmOO2wbXrtlr41b73UhPT+GI5am3xZgf4TO5ek72dkpRd
qW13wC3nrD5k55meW8yXGju7uHW/ekvx2eUn++kCN0AqAzhCCXG3Iv8uNiBo3KBlC7v+dEsvJuxL
KUXdE9kxsTyLLlf6jvBdFpR/c1f6LR0zsRW1aOqwsV26qOhjfRcu8+14qurx6Y8DovH6idgTvO1d
76NCHeMUHOEUjA00eWXavjj7qFVd/6aEOs4pONxJ0zwyRYHbr2NEPzzxie7oN6BL6OBsh7lrHeZq
WkLNifi4y71fv0odw/NF/3p+k+CfSEq/AXWkN9DrOI6bvlPwksDxXXo3JIVJMWmqnhF5fW7inrSu
WTjSLTxkuu5/O954/ey5m9hLIm84F/tt5IlqCfYqtAqSd/7jSJWu4Sq7mbF520G122BhxK2zW3ce
vqhzjbEuZ09k3CWtN41qyjuRXYNpI86J3/rSL4IFL8frF0mGLgvDA8Z2ucZPWhwbn9r5ZxDK6ydP
ds0Uxd+Oz9H5b8eb+And738ykOTC9J1rPlmbkHVTt4+UVvN7uJjwORF3C6KXh60+2Ou9GZr4J7Yv
Wf6PZyubjUWJK//fl7E5t2XaFyCtPhmz+pOoXm91RIiLEiM3p1b0vIZETWbnnxCCNw9Jh5bUBB/h
GrbMx6zLa9K8uMSUrnV4dJihkOJuUp+S7hy8NFDnawIai/atWCUIDprjNXEs82VckCevLzqy5i9n
eR5zZ7uYm400NjTUZxrSUfLKpE31dxrEjQ31d5tqbwrqb5TnXRf287lvVFOL/7o4bdLsAE/n0cbM
keicfcddJZvFdxrqb11NP5GWrvmGU0QTP/Grlel20wO9eRZoCYYGaneVbGq801Bzo+DI4exrTTqW
m6j8394lpdlwV8m30CAre18MgFfldRgxGLxMr2NfEgDgjQWRBAAgEYgkAACJQCQBAEgEIgkAQCIQ
SQAAEoGLAAAAJAK1JAAAiUAkAQBIBCIJAEAiEEkAABKBSAIAkAhEEgCARCCSAAAkApEEACARiCQA
AIlAJAEASAQiCQBAIhBJAAASgUgCAJDIc0QSbUJITEHGsfZ/v/z2U8y2EEfdR0nrX4b2S5M7C3Ps
3C8/7Iv0dxqhLA3FPOjfv5z75xyL/i0bxdjJf8kyX65hf68y/b3py5b5Txv9AssdsLJp/1RTF//w
EPWRuymmM7767fQPEfY0rB+1faH+/fuFGv7h81Onf1jvoo8NsC4f1F/rQuEs+P4Xxc7/06dOXYYE
1p+25gfF66ej/HTZo17NntOD56wlybCmvIPbV2/4dlNsajExyn3hF9vC+mGU+udWlxkfueHbyOj4
lCqM6xG8LXLhhH49FrrA9XnePoEe5gysnzFGO/rP8XEf8wJFH7Cyaf9UExefQG9HS/pA786E+IaA
f6vhjRhUsr/XZSTXa3xnquIjuF72I3Sf+xXtOT147nHciPqSS+eKWjGsID2Xv37HFzNcfJwP8lPu
vpIxkQnpnfKsXMVYkOmZxRWbtq11cPWfePxaIQbeKHJhyrY1KdgboT/XhcCkt/nSUc4eXJPCnHrF
IUhh2rlNpt/lV9G4Y7DXSz8MLUk0CvKrpDMcjE0NaaZ2K/aFc/IScjCP6c7jDBg3U1es2psv5UwL
DQnz4JoZ4pj0Lj8zaWvc2bbRSikomxcGBTjyxhhQiaaa6/z8tMNxZwRSjGJi7xMS6OM+fhQDl4qr
BHlFJxITCmp7TTx5A79IIHOwMjGgdRsREh/tGBgw3d3OykLxWdK6Kn5y4r6kogYCtTJ8v9gXxsmK
Uhs+jGYZtPWbEHrqyuX71MebxmjciN3f+Cu+5pCfU0Mwxdjfe5ZsSKuVo8ZLUHiIm2JFMGnd9YLE
PfuSex7GssdVK8a8v9gXzkO/Ub6bEpR31budtGpNTJWx18I5s+243HEjGDghvinIO5EYe4KvHMAa
NY6+6LK1bxXmvuPgwnm2bF0/n2buFRwY5MK1HEmXSe9WXr508sjB5JujInZ85SU9uHTVkcr26U3+
8Pm+9ZMqYtasOdnqtGbbdntB7MFm9wBXrmLG2/kH9249jEqi7xW5M8oDtRlGbPjvrxvQbI3Zq5fv
qm3fjH4r5wairx5vrcg9uDUm7VrHJqFo3it6LGFJs6Kxs3tbCHFwCSok3XH97i98R3ZdNWnxpuXf
ptySa1u4ogYxKWRliP/EUbj0dnHu8SNVmit3qCQatz9Gt1uyb+v0erR9zghVo10a/mHdjxHmee07
krYPUl8X1dLemx62LNBrvOKDJDfL0xP2xf5PoGsdSirMKsKCXNx4IwuUq2/M87DCqwqyGh07I2mE
4+Ydn3NLvluyraBRtR1Ge+/cHcI48eXSg3hYz3s1Zmg3JzxkjnPb6vOT9uxVHjIDqF9Gu6XR0ReP
ycWEsqj4CPeFrsUn9i7dcBszxOplnNmR32xwpdUUno3NrcbGuwXOWbHLAFsadVZxGHuv2BbOrc9J
jT1cXt8kpxpYcXFFlNBt5kRtCjatyjgSd7jybitGM7YYQ8MVH9JrYXCGYpxVQkqgSbuEEk7XtxiN
1xQdP3m4lTHufXd7x7BImmztlkOlrfVFqXmNXzjP4JkUnq1X7R/j3GaPwyoTsiu6pUqrIGlPPHNl
iBOREZNQIJYrErleTjFxWbpzkyejKj85trjG0MrX23PtVgNs1bfJN7qXWMOqyWuLDkYfpq0P4PAP
7ktCWUa01la1YjjNZLQxcasgMU0gGWnlbO/oG/Y5Q/plZPsx0HVrDxvy7pVHf+9Wtq4fTzH2Cv8q
yoXISzu89XqDuBVjjrZi4DjeVH4yTTA72M1rfFpliXKdKRwn70nMO5eOKHZBmmJjGvKC5hQfifs6
shTjLVwaEfp5+J01m//XdPHg3ljap2EThUkxhy+iWaUN/EaMoSzb7PAVvOsFKXGJdHvUKFi2Qdqw
dOelRuXCNe4VmIYSKioDaqTlSdu+zaK3PaMa8ILCfExvCmoa5doWLlf8qIRs+iJ4TFNeWkJWFWbp
MneDhzED1zCQb6/bX4u+fBA+evqGrSvcsfIzh08UNxrwvL3916+jY5Gb/6fj8U/U52bXesz1sjNO
vyVUNOLGUSoO59ePc9Rp7p73apRHS3ZtnWspLT95GMWwsbO3T9imdfS1X+8pGcCBP180kuijJ80O
Dgobj8uq+Pw7cuw9xYviosTohALFwXAXM3T5NMTVoObExrZ98eTZvKqv9oYG+I8viCmhmI7n4HcK
4nbuO9ekWl5BuuJ/KSajrUyx2ynx+/aUtH2F6ToUBjcwd/IODA8YhUmv5pU2KQ+kTtLStPWfpbU/
S0saPX3bjqW+LpyU0gr0O5pSdNvdY/q0MdmHFCGC6m6OZkT51txnf6Zaa6+X10gJJ6mgOLe91kaz
9Ap0Y95MXbN2b75iRdJSMgU7d4QEBfCy2n+R2lEYmlattYJ/vYmYo19fWnyuo7LWyk/8KrJ93rPJ
B1ODtkYFefNMMoUddR/1rY3R3uletu7bSJ/7Hk1y+WBMbEftKUf1n8rcjOKFIV7elkklim8KH+Po
Ox6vyczgdzbGm7JQsXMb0KOUhESu3RfuHlxm7tn6G/yKplZM2lRRUnyubWKKqkuiPnPv0tgCRZ0i
rbh+67a19m6WBpfQJjJ0CNC4V1RpLGEX8ubKkoJKrG37B21yNW3Mj952ENXCDF00L7yEMLGf4zuu
NSv667ZYSStQtvSxnjX1vv01oPTlg2i8gAAnennsqrYB4pPTiht3fOW3cE5yUddKumayO5fOVAWE
unBN0hpwezcuLogtEsp0bbX1uFebewX5WBLFW9e2/bKmZPIjdn/uH8hLuX629/bK83rOSKJiI/y3
/te//ankemr0tsNobzBVPGuqzKlo/3HWt3Thsonq2LSK9iNTXltSUEsE8ew5eImg/rqQ8HYMj/zU
LO1seia/fS655JawFnPyW/k5fiLjZGZBb2PJ45YLt2cvbH/WeDVh2z+U1deuU6FzCnMCAr0ncZVj
zKuIRxozKBVSeSs/LaPSe6Gvh3nKjQpiNM/XfoT4cmL+HZ02PD7SymkcLs7Mr2gLVoy4yc+/SYTZ
8MwMChqb1Kft66qh9uCcEH/PyeNGMdtrBNidUSZ0rLZtsepbWwdEM/9GU6DHwg0RI06mZaQXCTsy
l7hzKaWoab29z+QR/PS7ONfbzQK/ndT5xSlaB8U321dG2lDTSMweOYqureraVFFUrmrjoASpLW2Q
jTM2QV3gTTRte8V1jSXUsIWMvcJWhIwTJm3Yq/jSe9nlGiwczJnS23ml7bWPtpb+KE1L7237a0Lr
wwfRODwbY+qdExdvtsdPqyCrpCFwDpc7hlZcqlsmoaZ0ZkVoqJvTOAHVw5y4nlh8hzDFnh8+kus+
HhfnZuTfbPuCiabyrJImL3tHS8Ps2gHrNX7OSEJn3IoPxh8plRPShtqbt+vbjitlBhCEuLW9sknB
Gagdho8I2/3fsK5LqKOjqri88uR3K4igsODpYRGeYeF3L2bmJJ84nl7aLC09uHrt3bCQhf5hq/3D
pDWFOUdOpqbkamxaozNuezIbZERr/U1B7d3Wnuq6tAkBn0aFmtfn5KRk3q640yDBrfxDAywpbeEk
rSo4eTkg3MWTe1gotp/Oo99NP8nX8VDHcQMGaio2qn8uIZES2EgaE6d0O2T7tGqGdkFRkXOZVdlZ
JzJqbjbUE/jkgCWBhpTOFqn61taFvCE95mvsTlBIQMBaj4BwdF/YhpQAABAASURBVFogMzX5RHYx
2sPkDRfTLtW7uM62N87LNZ7tMpa4Hp9e1XE8EKgtSaivoWLNKbiWzyJUzee2JzLF/yobYNr3Ci0l
7IHia43woOTH7IpXtSa0L5yCU9G7RLO0c0Xkyi+u523Y+/bXpE8fhNOYdFx2p0ltYkLW2CrD9U3o
mM7k9SXZfGKJb8BcbIycH3upvq2K8JwUezWOMT1WH/VY3eUNooHe+/o/vxc/49aj9r1HTkhQ+4mo
PhJ7OK9rdUB6U3UQtl47s3fZmb24gaW7h+fsgDlRNjQJ6hFvkjeWpG3+e9pmRUed62zvuasiLZmr
Ivf0/IvRecZNI4rxZEWH34mt2xJVPaz4CJo/rtbbJG/IT7skjXCcbV/c6G2F30xNv65rg5kg0Eri
JoYGnUtDfRCof41olRDPHki6rxrNzINnSVzdum1X8i3lcijmJgHP7g59/L1qFabHb0mPpxi+x3P3
nh4YsCJqNLEkSnGmpvF6RkrV9BBvTx7GcR7ZVJxQPCD18173Ck0l7L4giskflmwINq89sWVrR+eO
9oXLKTIUC7iyX7J9IbjiCOvxIOt1+8uVudy5KCrevmA50YcPIlqlUoxqaMzEsfYNjrpE9alo/+nL
NQLEHX76dfkGDzd0hiGxpHvHBdpNUWmp6p+P41TN4UJI76JPF19PiDkplHV5o6nyzkBVkbB+6t7W
orki91Kdt6spvSH2ZIWWzUs0VaQfEYpHcp3nmJsaUvI7diZ5Q/GZIzWtY50nTjIbTcNLW5+/t18x
p7T9dx419d24XX6C0I9MRtYdx9mhSwhDrDLuLF9T3hJyxa+ZWgUB9QVW3MG4do5cgwJVpxh9jJPz
GFxyubxeyzo/s2oyOdrFcbxrmWWq/V6JPm7SjHE41qh5mc+UTcvHN94oSI5rYNjwQsaMNcSVJ49R
eyGNHxTuHT6SzryTcbJIqOPWJqRyGY5juv546rhXPFPCrqWh2/isD3fDC/duiuM36rpwSuVlgdjD
nPeeQfotZZOKYmA5UfPFOFq3P9F4W0zgJmPQT5FqQ9FMxxu39wm09uGDUGv6VhPmwXMfl1Ss6mFE
v9D2I7DGDP4d3VptKvKGvJPZF0dyiaKMi89WKqXNtY2Y1wgOk4Y1KpZKQecNTHBc3FaGZ/bqOxVZ
VVLumLFY1YlzL/HinoGOJKzx8uE9uZOiQr85YJ+dnsuvbMQMxzvOsKNd3LNlz3WaV/jnQSNu52UW
89HpthG8QO9RspvHK+9gFr7rNnjj/Nz84lvNMhrHPcCRSQj4t14gj1BLvuQ2FuAZ6FIQUyQ3dQlY
G6o44y5Rn6apQnHWKdSKIS0+kntb82c11dxqorq4+Xs3oN9hlEfFpeVJB/OdIjzDVzYzzpRLKMbu
C+dYEuUJSc/WMigWvp9rWjWisboec+P6zp2NlUvQGbfr/JoSvnjOdNSnUBxXgY93DVm5kNvLYf9s
2bqesjGYFLEpyPQuP6uQX99KYdp5BqL+grTy9qNdXl+UkdfIm2GI1Rw+W9xLd0kHQlzVQARYzp7j
JkFHFDrjdv229hm07RU3LbWWsA1u4Bi2Jmgy2si5raYOjm0tFKKJf7lC28JLWutzT5wM+Co4/FOx
fF9yFYUbEBKhuIKhx1Vt1b79FbWSy60bvIPCrscn3sC43guXeY9SnmVQbkndPwhFyeHDF+1D/FYu
rUvIrpfTzGYEzh7ZlBd7QvkV6E9bs227hzxh7ZqOUyIaN2zRvmVFGt6TowOtPChsbvhCYcyJ2ww7
n5BQNybqTm17+9k9R5ASf3jG1uCoHzheadl51xuk9LFOLpMsW09ERpOve7sPUNdAdKSkKihsjmNg
mCcVpcCd8rzc1KybBGpwKHZlGyuvULdg1JZuvF2cGb/mYCo6xWByV1iPOToFBM02pFOldysup27a
czi9tC+/GN21Fh/8RzR9SUj4ngxUOZJWnzkYXzMnaHLXaWpL8msJK2ZRRrGWqqm8OT9hbwItyBd1
BuHtV3Cc+W5la1B4yPSITQHK65Kyt67t+bokqeZVQ+cEd8SOCAvwVi5EeV1S4cHNcZSwgC+OKtoL
Tfy0xNg7ASFaTqP0WDb1VSGaK261cm0cg13mMhVXmpTnxX2beKKgsX0aorHiXEnTDJcGdNJQ50aD
vDY3PvpwSIjH0u2onOrXJWmcQ/NeoaWE6ucrRnK4I1G97P3giPc7X2y7LknzwjHFScz4Dd9iK0P8
N+0MRm9VZR852OobwOmxmI3atz9aiz27mMtCgtZv91ec5MmISygODW5fVF8+SFp6Ys2q1rBlgaER
bqrrklI29+W6JJ3IK0/s3TRyaficL35cqDgLlHTwMDV4TntLs6c9p/TIilXNYcsC3OcEuwco2zKX
i09mltcPZJ0JRrtVR7EI/GZfMC1lw5fRRQN45QWZ4SMcI3Z84X6zp2ssARh4A19Lej3QTGwsue/x
AhdaodNMRy6/jXmEG5hzx3O4M4K8DG+n7CyAPAKvBESSEsXYa+UXYeOIusvHo3emVr6VRyPdLiBq
vRu9sTorbl/c21pJBK8cNNwAACQCt3ADAJAIRBIAgEQgkgAAJAKRBAAgEYgkAACJQCQBAEgEIgkA
QCIQSQAAEoFIAgCQyGsTSfho7z3Hfjm0jNuH2+y9ZAaWfiFLFtgbD8gt92jc8P/88tv33v03hGcv
oz923eA03sofzh37avaIPn981/EUyTJ+oVb609b8n9rgqd3+/bLH13TcQAyc+by6fFMDM/rmywR/
49ZvcLqV1xwfBpadMsCjyrwkRHNtlUB8s/UF14VoaqiootVKlX83qBq/UNqQksZvxEirlX/4u9W5
qrihmHgErfKgXVQNG6NAiKvuye0wslKOWIm9xqNvQiSBnhF3C6I/K8BemLQkceXfsdeKvPEG/9wN
1WPKBJsAGYZ1GTYGVTAxsnr9R998vkjSPIwial/s/mp2Y2rcLXN/DyszOnExZs3Kk13vl6pxOEnF
W04BS8MCeJaKG1c3VeQej1HcWE/etzI8M6WhnU/oHEeenZWZIS6T3q1VTJyYrrqbcluBT8TdMPf3
5prRccmdq0f2/CM+t4GgGHtFREXZCTetUo5WqIQqydt2LzMt+nZJdOdtzxSv2/jv2xFsidpsC7dn
KMZKIfhxXy49gYc9szXWlIzy73mEyzaGNt6Km2a1DeZXnpd2Iv5wQffbTtPM/cLXhbtgWTFbNp8R
qG9eXDkYlEnut0t2XkKb1NB+6b6tPuyqw4tXKW86PsJx8+7PuUXfLdlW3L6onkd/VI07yEz7eske
/rM/ufiISYHLggInjmXSMVljddbBvdFHer5lLWq4/RhhqRht8fIoDaNyqk+uvIOivTD2cJP7HEeL
kXRp5vYl/ydfFq1hTMT4CqmWb1A5MX20o39wgJ+9FZtOSO7c5pecTUpIze+XO7dqHjhT5+3zzPig
itFYEyX2gWix3PFj2YrZb/NzD8eoDY2JUTheYUuXebzPxpsqCrOTzjSoLa9fR6x8FZ4jknodRhFn
TPQJpWfHbtibL6XRpd1aMRqHk1R0WIR+tS1gVL1qRMBxTn7ewTtH0JeuTbzW2tcydMEYYW5Cay5O
S0y6g5lNdHRymbs+EhOv3dd+I1dUYO9A4mz8hvhi6Si/ZZ8Gr1lav/zb5FsNeWkFNS7TZ9uPSr+l
OuwpFi6ePPx2chq/sevnEDdzYmJGRYR74oUJe84IZYrqPQpi82e3BmbI1TTCJaYcEmPX1gDTxqvp
h0/w72Am43mT7axMTnSNJJrlgsgvVo1vOhK1JSa3eyORuCPIu0OE2bxvSrt0rZVmYmfJRq+O4XJH
Uq7dkNPH8CzpRO3l22in7GX0R80Ut3nb+oXvyLsXMxPirsstXebMDvuKiUWuOaJ1X9cwfuGzi8cM
eSEB5cmxX29CBcabxHIrrBeavkE5ZjApbNMX/vSrR07E86saJBjNTDHIMNYPNG+6Pm+f7qOx0njj
RjGJivSE1HpsBNd+kvucFdvw1iUxqltr6k8L/yLKW78i5/iOotvM8W4ha3zYdLymxwW/6IiVr0Df
I4lm3vswioQgcaemOgtNw3CSaPO5BnmPRb+KK6NV45qfzbr++d6I6cEuGZFnhH0uQyd57Zl/rDzT
/uzkCUOXT/dFOs4ed7i4465A0or4PYnKqpAwMf6w844AL/tRKbcE0uvZKVU+Id5uFmkCRSzSrGZ4
m2NVJ85cf2bVWhv4pQIxQTBu8fNy238PaT1tjbuaR7ikmHsFeVs2Zkeu2pWu+hk/eQJTXxTaSoaT
lq35PHiMIHbDd4k9Djoqb6gsbcC8LS0NKdcIfa6NsaTqqnjkqMnvGSTfaDW1szQhhEdudO6RmkZ/
1IzGDQj0GtN0ZnP7np1WzI/8JiIggJf53TltM/Y0fmHPpMUJu2L/1165HoH1TsM3iBmOsjQk+Af3
xSS11SXP/Q/rLxo23fNsny7jg6JC7vn6XPtbyUcOpyzbttNj+mTDYrRX4GPcAl1G1aV9u0K1q5/M
yQr8am9oj6ndDyNWvnx9PuPWNoxiafdhFNmKYRTbXpHd5HcOktddq2I4yZGK4SSDZnBNOs8LUJg2
PC5dyi+sELcPMFlfWlAhNeA6mDMpfS5Dl+nRubBl6w789NM55UmT05s82biByQhax4+l7ObVivab
bRONDfVS3GSMvuJd5YgdxBhX3/GKE0aGE6dPG0nwM7Mr+/J1dt8airNOS3f++4ffTisKk/1/K5wN
caZihEsMH8N1H0evK8m+qKFZgdN5oVs/DxzJ37phS6LGQZBba0oEYnyU83sGaENNHoNVZKbm36FY
TDSn0/QtbYyxO+Vqg948M/ojXTn6oxY0jpPdKOrNguSSzkETi3PLCUNL53H6WL+QKgZW7NPPuKZv
kGi8XdGIcRd+GrVszrT39Pv1ZKiGTfc826f7+KD091yXfb3t0C+/KM/x/XdvwCgq3dhCMcw9hfke
15LexC8sb//pba0t5df2uLHaRqzkdxuxkjpGMWIlRlZ9riX1Moyi4lWCkN6VatyhNA0n2Uqno4xo
lTR1Dl9IKMZBw3AaDe9TGbqNa4Ya3iu/WOvQmpd5Nu/w7drGZmLk9GXBPLXRiQj0QerllWFtYyC2
j9ixwt2bm3i9gjeDx5by92gbvORZ3baGthEulYP5ofVq0rB8nDqO545hFYdTs6q0haK0qrhS6mbh
YG4q51rgwuSSioqRzbPtuGYjKc5jcHERv6ZVrXQ9jv6oBU5j0HFspM/eX326vtFE75/9XDGGpbRv
7QrN32DTpZi139aHBgUFhLgHhIir8tNPpB5Ju9QPt/HVtOmeY/t0HR8UtfvCN632wq6mZ55IUYzb
StBdFoZ7tI1JhQ4TxfZp7VwBorFJQhDMZxfbPyNWvmx9jqQ+DqPYox6Hk4yvlaKvhcY0QAHUrNqG
OK7PxLFue1tfy4CP5M6eaFCXtitS2d2LGLo46jziGDrxdAmd1EflnDYjGQpqAAAQAElEQVTR2B0t
J/fsxRfpGdU6wiVaL0m39epaFsnlgzGlvLCFn28nvludcKlRQ0FQH83Fm4STDY+HWTEa+fw7TTWX
BRIPK3d7Awu6YnyxF+rdVIx3SGB3CnbEZXftCSLqr/dXY6BbR13fxkTsBn2DiVHoH83U3nG2t49/
+OcWeOTKI4KB6kx5zu3TOSndxs15ZFP+5n+gdp/yBRrPbiG1/V2ptBXDR+F4Z00Wp1MY+ACOWPmS
9bnhphpGkakYRrHtlbZhFG9qHUaxx0UphpNMTMxtwEaamxpiklvltQSd62HV3kyjmKLGOZ2oLxWK
5S9SBjmh0L4IijHXhcvGdNfKT8uoxHmhywIm47fPabugRhGdvdUxlCNcEj2PcIman1nXpWw7N67G
KxJb+Qe/i4wTmKJUCp6k8YJDeTMfdSeNdPS3N5bcKK6RyqU3imsJc685k9jE7Ys3ml7oaGwVZhXd
lhly2K3l53IL1P5dqmzqLaz7MPKlGuWYiHTlmIhKbWMiYn3TWlt0Nj4hlS+lm4zTH8BawotsHxU5
ISMISceIlgbm7naj2n9E5eIbfHSW0dJuVPsqUExs3jfpcWOoRqwcw3Mf1149axuxUtC3EStfrr53
bzdpHUax1/0EnVnveThJtLPmJGR6RnkHrQ+lJKOOEgNeYPD7eFVqQqaioYTrXoauFGegbhKrXOZ4
pQlSGtGUS8K9R2BYH45KaVXBycsBax3osuuHT2puMaEuDHTk8Ox9Zv+BVi9HZ9wqrj2bj9pHuJQL
0hPP+m6duyGSiDtc0IgbW0zkTTYQxEYlFnd+THNx0ndr6J9vQ6mEf7c6rse6Umt9SYV4oY+ZoTSv
8LZUrtgIxXcw5/F0rKqC/6KjJ7dWHk5Msf8icOtObmb2GdSpQdAsXN2cRwjjovaeu6t93t5GvuxR
L2MiakO3C9q2jCstzc+6LESn27gegTy6tPiy4kpC/L05e3eHmBbu+iTqbL8OTPYi20dBepNfKfV0
95+ecv1EBZ3rv2xp4LjOd4mb2UmZPtsDPo9q3BWTKWTaB4Yrd6EetkYvI1aS1HNcBCDXfRjFnuZu
1TScJIY1nIv5cs3NpWEBIVEBquuSElb2fF1SX8ogF6Ts3MtetjDsh/+uVfSD5ifFpjqHumK6U3RP
CiQO5vy0glota9lanrAz0TBkTuh6N0bbdUk9TKR9hMvGksQVaxvClwWuWu+puBL3TkNNSba4eyQ3
Fyd8twZDqfTFLuy7NXEFzx5R0ptXKxvRuWFhnurkGopCVG8aP6qu9Gr9C/9AEooOmi8rQkOCXHxW
ecxFL9RdL85Py6/s9YrsXke+1DCbtjERtRe1sbq2cRLPfm74HAOG8iqwpM1JiblCAsP6WsvS3fNv
H9Xst7JjtumHh8zd+WswFc17OXXHYfPQOe01HXnzudhvI7GlyxZu/DkUfdPlJxOOEwt9eqz3vZQR
K/sZjFCiAwpnduQ3G8bzI5e3n5sHAAwM+IMSrSjGEyaam9n5hLnSKg4ez4M8AmCAQSRpg4+cFBa5
bDJ+l58Wv/Vgxev7p4wAvC6g4QYAIBG4hRsAgEQgkgAAJAKRBAAgEYgkAACJQCQBAEgEIgkAQCIQ
SQAAEoFIAgCQCGkiqR9G+Hr+scbebPT3pi9b5j9ttNoddt7z33f6lwMhli/+p6dahnvrl6H3ni18
31FMXfzDQ6ZbPPcd5rQOjtZloDrwwkgTSaoRvjzMGRjoZ4zRjv5zfNwH6N6myuHeKl54uDdN+qPw
uImLT6C3oyUdfqteA/A3buCF9NdwbwCoPGck9TzWmFzbQGyosbB390I8LTHPYLqvw1gmTtRdP7tn
Z2L6jVaMxu1phK8C0/BnhvSKzpGM0W1cKi2jxfXj6hz+Lk7qFjxnkoVha2VhTkL84WJ8UmjQ3GkO
VmzidtbBvVsPq4ZXahueLCGtdbLHJO5IOia9nXciPjrhkupWR/hox0CNg7v1NLRZdI7YUJeRwiim
vl/sC1fc4st3U4LyrxlvJ61aE9s2nYGT/6eBAY6TR+Kd30XbfJxpoSFhHlwztOLSu/zMpK3q44ip
0T7cW6cRjpt3aB6LrefR1jLq7Vf3VHhv1Y5UPMLHa+IoJladsCoyXsrVsAH1vSJ3RnkYoBJs+O+v
G9AyGrNXL//u3F3tQ63RLHyXbAh2szREe+ml5MPZOrc9aRNmaBiCzYAbseMrL+nBpe0jrCEmf/h8
3/pJFTFr1ijHOjS0mxMeMse5bT/kJ+3Zq20f2ME3ma7rHv4aeZ5I0jjWmLzXgdhwS+85RNrhyL9c
Eo90DVsZvH7l3bq1R65pGOHL9JkhvSQjdRyXSstocf26OgGfhlddSj+cmDUGvRuwYSSHj5szbuQk
xeabufjMDv007Fbk5lzVHZQV6xI8pzwp5uvIUjk3YEnEwi+isK9XxCuOZJyur2Vwt2eHNpMY6jhS
mLy+6GD0Ydr6AA5fNYQ00Vpb1YqNVBZ+zqdr7/AVhR/pFDjHp/27aL8/lCutRrXi490C56zYZYAt
jTpbO0B3Z+l5tDV5sZbCewfihUmb/lJQT9cnbrbiYzRuwIsH98bSPg2bKEyKOXwRrZ20gd+ofag1
iumMT3eFO+HXsxMOXhWPfN837FNTFM3XdVgRCo2paQi2pvKTaYLZwW5e49MqS5RfK4Xj5D2JeefS
EWXuGNot2bV1rqW0/CTaDxuNnb19wjato6/9ek/bUDTd9gEpbbque/jrpe+RpHmsMV0GYpNVpW6N
S1P8aNw6EXvwfV6Ym/u4tGslPY7wpeovVB/Si+a0UsdxqTSOFte/q4Pdydm8Ya/ytqEFNfi27d48
RtyXK5KUP7a5Qnz3584eloaFDe33opXmxbWtS33cXnzENxu85zifKEefKy3VPLhb24tdtgNvma4j
hRF3K/jXm4g5+upDSKt2XNmdtMhVicrtlsMnovYGtH0Xhg4BIa4GNSc2to0xefJsXtVXe0MD/McX
xJQMyD2bcY2jrWksPNry0TtVN2xVJr7mDdh4g1/R1IpJmypKis+13fGKxtMy1BphPjuAR686vnKt
aqdKSy9aunerjwmmA3mDliHYKnMziheGeHlbJpUoR6Ac4+g7Hq/JzOCjUtHQfuhjSRRvXds2PGpK
Jj9i9+f+gbyU6x2/BOr7gP60AN328NdN38dx0zjWmE4DsdWXVrTfaFUuuYt+Dw1MDLT2XKoP6dWH
cak0jRbXz6tTV9Ixllyr+GazjGjglwrbQkTaIJZi9BEGnaPZEMK80s6xvfhFAomhuZPqVu2aB3fr
cTv0y0hq6DivaG3fXKUCcdt3oW/pwmUT1SlpFe33ZZXXlhTUEsY8e84A/Qg/x2hralteqdcNqE7r
BlQOfoeL0Xfdvpc1VuWj6rOONA/BhhF3LqUUNTHtfSYrzkjSuN5uFvjtLOV2xkdy3cfj4qKM/Jvt
o9E1lWeVNOHjHC07TkJ3Gd5O1z38tfNc47hpGGtMh4HYlGOFdLyr+B8KVTlkkIbzNV2H9OrDuFSa
Rotr7t/VkUpbu65Oq7hzckw1GkfnEqVNjZ3NKrlEOUgUQzFah7bB3XrcDv0xkhrROU6K4om87bug
4Ay0fviIsN3/Des6Qx0dx/s0joLu+jzammLLqz3tdQN2pXUD4lID1HEovaP2RRKtYt0GltM+BBsK
votpl+pdXGfbG+flGs92GUtcj09XDjCh3A8xpsfqox6ru65oA71tJboNb6frHv7aeZ5x3DSNNSbV
eSC2vlDbK/s2LlWPo8Xt7Ta09EtdHbqBIb1thGV0/DNUkScntA/u1uN2GMCR1OQESmGMqD4Seziv
60AM0psv0HXa21hsmkZb07bIjkc6bUD1ObVtQMJQ8ftEN1TPX1wxUJoO37r2IdiQxusZKVXTQ7w9
eRgHTVmc0DamDiG9i/Zh8fWEmJNCWZcSNakNTdwtoXXaw187fY8k5VhjqxRjjXW0zFXkyoHYnBQD
sWUKld9020Bstc8MxNbTcnUY4Us1LpUHz31cUrGqU6NtXKoM5bhUPdcQlKPFCcUjuc5zzE0NKfld
D7OBWp0e4RxnG+PkG8q+AIox196c0Vier/iRNFDu7j0P7tYD5UhhgQGKkcIOFfX+qyiTo9jTfdiz
5orcS3Xerqb0htiT/XdvX+VYbF7KsdgaFV9d21hszwz1oxxt7Q5mab/CVDnamq6F17oBCalchqtF
lPYNSJRfvIn521ia0viqgKOP43FRn3oV1rueh2C7rbZ+iiHdg8K9w0fSmXcyThapOoZQm64iq0rK
HTMWqzpxro+3eNe+h792+t69rWWssSqdB2LrwbMjfD3zq6T7uFSaR4t7WavTIzoveEU4djyvCWPa
zw1zpfEPnlAOMaB1cLce9G2kMKKxuh5z4/rOnY2VS9BJq+v8eq2lbLx8eE/upKjQbw7YZ6fn8isb
McPxjjPsaBf3bNnz3N3bWsdi0zbami6F1z46HkYoxukKsJw9x02Cyo/OuF0XaN2AgpTDxb4RCzeE
t0YnoFPDjmEr51jimEyHtdQ+BJuqrMoh3XkzDLGaw2c791u5ICX+8IytwVE/cLzSsvOuN0jpY51c
Jlm2noiM7ulEp7Y9XHnFgIc8Ye2aPQNzOmJAPc9FABrHGpPrPhDbM3oY4auHC/B0HZdK22hxL2V1
ekBgjcVJaa3Ooav9FSO43c47+G10gupanl4Gd+thWX0ZKQydztsROyIswFs55p36dUkayBvSoyMl
VUFhcxwDwzxRu0NypzwvNzXr5ov0I2kbi03LaGuEToXXvgHltbnx0YdDQjyWbkffY9t1SVo2oLz2
zD9W4Es2BIfs/T9UwKaLJw4esVk4W4eV7GUItraVrThX0jTDpSEls8t+Ky09smJVs+L6uDnB7gHK
ys/l4pOZ5T0Pe9mXPfz1AsMBvByqS90qYCQ4oLgkascX7jd1HFbzrQN/UALAS4IbmHPHc7gzgrwM
b6fsLIA86hFEEgAvCd0uIGq9G72xOituX1zRa3+2foBAww0AQCJwCzcAAIlAJAEASAQiCQBAIhBJ
AAASgUgCAJAIRBIAACMPiCQAAIlAJAEASAQiCQBAIhBJAAASgUgCAJAIRBIAgEQgkgAAJAKRBAAg
EYgkAACJQCQBAEgEIgkAQCIQSQAAEoFIAgCQCEQSAIBE+jxCia2FKQYAALq5Ulnbp+mfZ9CknLwC
DAAAeuPq7Ij1ETTcAAAkApEEACARiCQAAIlAJAEASAQiCQBAIhBJAAASgUgCAJAIRBIAgEQgkgAA
JAKRBAAgEYgkAACJQCQBAEgEIgkAQCIQSQAAEnkJkYSz524rKCkoVf4riPczxzHQdzhrit/ayIiv
IsODppj0ZRPS7VcfUm78cwkfW+CK78Pr+wzl15Gx2ZONAUAqAx9JuImbD0+v/Zmera8bZNJz4bzv
G/ihf+CHfvNdDDEA3lDPcwu3PsHZvFnvMzqfUy1mTjVNKq8kNM/BYOAyiZTQh2QsbgAAEABJREFU
9XXQN4ToYlzE6lPoO5HUl4iwgYLTGZhUAt8W6KOBjiR8rIuXnbKO1FJWIbO2NMKoNj5eNr9WlkiU
b7O9thyImsXCMFHWlv1iz4+97DiMlrORn+zEPt3f4+uSgIiw+VMsjajKxcskwrqKwl/id/xSLFLs
/bjdin0Jiy2pmKz0x5hTLN/AqVyOnuxeWVZsVMyhq41thWJYLFi9NsyHa0SV3RMUn/qxeOyKMDdU
SOHJ5Z9szhCrCsYLXBEWNMWCw6IqPkVQnLQrJvF8vfJDTIP2HFhnj0pQk7QmRuASFOTBZUj4GT+h
YtRw5oaGLXJ3MKe3dPtQjG7tHbpqqZcdm6mHFimqKclM3LErRbUdGFMjkvf6c9BWKordcpUbNNfJ
hkWVCfnJ/9q643ilhDFh7YH9weaq5VBtFu8vWYweSH5b/8lnx+ufzW721JCNa/zdzBlYS93lzKSj
XafAWZNDo1Xb9szyT9Zn1NGt/xj+1WKviRzVNsVaRHXVV84l7oo7XSNtn8fQ/sO1Gxc7jUWlElVk
/3hEOD082FaxBeKWLNlxgVDf7Dls//ku6IuuiFuyNI46+9vVwW7WzLavq0UsrLmYvHfPi21J8CYb
4EhimLr6cJW7Y13GT4myxVGB5hjV2tnTKrHkgrTLlCz3dWt6WkK31xmW9so8Qjt3C5VpRGVwzCf7
reGa40v/8p9rks7pqDaL1tq0PzaynrExWir8JDpHrDgMFmzatXE6s+0tc+fg9c7dPhM3m/39vg0f
sJRPZDIMfYq1+2d7uTbrl647Xqt2gJv5bd5FVR1teopi2PnUc2zNVC8oP5QQfrJZ8aGYoevqXbsX
WVI7Fskyc/hwQ4KVaejKPUXiziXq2YdtsW8vN4cbGLlBIli6owbTHWtqWNzOwLFtpWJPnLdqYi9z
4BxbZ2UeSe6JMCMWQ4/Fnjg9cKKVIRay+XQdWl263cdRu1dOVrW+qSzLD1au1bAo9c2OUFhsZwdF
HslaRFIqi0nVY461nfHZTkvWyqVbz6tHjO5bErzhBrYviWHmNctKuV8Ji0/lXjyVW6N82dLTw5Lx
zMSyspMbl3w066MVX/9SIZVreL0+Lz5iqaer40S3WdMcPP3WHKmWoUmoEz/0t2N2XVzLxYQ1i92m
L/6+SDEFxnGfZavogmFNCQxV5ZGsJnn94lkfRSZckXSZETeZtSJMmUfi37YtdnCd5jBv0ykhesqc
tTp8llmXjjBq3Zl1SxYv/7FC+RnUsbYmwmObAhdFJpWpPtTZT/mhjCmBqz5U5JGs7MjyeW4TXWcG
7eejKai2wRsX87puCnH2ztV+02cG/VihXKSlp48lQ3Jt63y3wJ185UJlpfsX29k52th98Pdnq0i4
qefi2ao8upcbGzrvo6DNZ4SYdtLq41tDP5ppZ/fBNM8P7GYu/T5XrNpigR6myu5w56BFqjySXP4x
0m/e4nXHVOvbI3H2/tV+6HNXxmXUtYquJH2x5CMHu2mOnrMm2s9frlxrjGo268PJ7K49ijpuSfDG
G9BaEt16urONKpEupJeJG2WZ+dWLzMZimKI1t7+4649eRaKico6qTrUCxWFg2ePrSKHAadbi9Q5W
JmwmagHhLNUvKctkLANXX6AwLTE2DdWb6CXl9Zi9GSoMh83EMcLchcdRTZAau+P4NRF2LXYX121f
4Nj2GXEWb9YUVbyh2sGGpA8VrzFUNSY9Szcr+tG6jg+RZO+PP3WhlirLq/7QUrGmovy4f6WX1OHY
+dpAa7QKdLbyQ6093FXbgcp2WrXzwCrFItvaMhxbLgcv7kyNspOxv54rk2CsCxX3FqHmD8ZimzBw
TMdOGZzF9bRSRpyMH78rKaeGwOr27J7uvMWFoXkmQnClUs/Dd91iLodtwmLgegy68nUqxwoVspJq
5WSnWn1Byo5/paOyle2Kc5iy3Y/Tw7LunY3ZuPecompVoxyXQsyvZrmHRoZYm7FZLDq1fa2N2BZG
1PQ6WV+3ZCP0Tb3xBjKSGIrakPKRRChh2nlMwxhioQgbi/ZvcydUZ8nJVKu6i+pLxT3tb11ex9ke
EXE7fcf2MB0Vp6o/lbUIJaodniDaZsdxxe8ylYG3TSAWt6geiWpELdjYjpOCDDqjbVFUI46ZUZdP
obMYDLVfd4lQpMwKQtx2cEnqharwaCEUlSBFM0dRz9BjtCeCHrvzg1SfwTBhqMVFi7i+RbUsWXu5
u62Zdji9rfkjqbunqvwRqLsNPdIcSYwJQTG71tn3MAGOKT4ax9sK2II2lKxtNaslPS9MVFOnlp6G
9qt3xbU3V7ugUrtWknTckuDNN4CRxHrf64O2HlmGw6INDovU32Q7+HBZuedaOl+REViPP4Fqr+Om
sxZ7KfMINak27UgtFmC8rw7sCuzp51pTy0LWdsSgbg0mCgeRYl83Y6nHhEwqUR0EoqxVn0QqO1O6
wjtGsiM6cqND23M99eOHaJGgI1hR80JtruBd1549nLXUYTrLpcM0GCGVqQqPM9oPehSI2jKNNcU/
RJlHqFG5Liox56qY9cedyesnd8xDEIrSoy2khzYUFROgNWSgOmnPZZS1dJYTN3MOnavMo5aLcRti
EnMrZVbLEvYF2/RQHB23JHjzDVxfkqGdjxNH89ucKV72ff3do+J6bTUGseAKXyDG2FO83Dh9WoRU
kNvWSuL4hIbNnWBu5RW2YrZ6tYuoq8gpVx5WLKflf/OyVhx7OMOMN/PPEf+MCfdkP8cRIhVc4Ks+
1OaPYaFTlRc64iZ2Hn6rond+r7x8URcysareR9VjszVtOULEzyhXJp4eb8E8LpqM8b5X0FSmlsWi
SpDqQUtdMWrkShgWnvO46qHRUp7fdq2A+exVf5tmbTZh/orQWTptdry9ylZbeKVSRKBdwt2mD1U+
8DYasFoSkztriurS4LqkpUu+7ji9wpiwKn5/qDU64J1Rl032hT4sEu3Z2ecrgqzRD69l6L6fZ9XJ
GOZsPaxvRBeS4s66K864US0DN+8P7Pqu4pgnKk/9K97VPMyNRR07b0PyvPCWFoae6mNEWaew5yHK
Tfz+GHfLPDOq3uTQvUeDWiRYe9WltC5Ot4OUEAkqhDJnPSoK06gMnyjUW/T9J0vjy7tWLojajP0p
QbbojBt14uK92X+UyLTXkVDZyrNKRO6oO99oelTy0RAJ1YTD6jIHUZeX+ONFV8UZN8bERduTF2E6
IsT8jCsSB1QF4/jHHXWqljDGcnSpDoK32gDVknBUf7FX/ZAKzp1Sv6JEUpuRqjpzxHDw4bEpWF9I
i/Zv2vhjXjVq71GZHCaRs3NrsgDrG6L20IYVG4/x76kaGKKLCduSStu6naQy5QEuupC4/KOlW45d
rBYpemEUedRSdzn3ZNyupBLRc3WwErWnNyzxW5OQXVaHuoqoipiQ3Su7eOqXHbGptRLdliG5mvj1
tpOlvV3cKDofG7oyIVugqith1amxG4/VaJmeqEnfsj721BVFX7MexwwXJG/cmdfSZRJpyU+Ry7dl
lap6kmR1v+3f0bbZZVKRlo53SWVS1Ka4sxWKTa3H5mD8uM1Jl3Vqf4K31yAre98+zWBrYfqaD8CN
s953ssMqs6+qrtYzdF3RdsVQ9S8rgqPyB+565tcXzua5mUlKLlSqrkc1946I2+bLUXQ/JQSH7CnR
MVPB28fV2fFKZW2fZhnwPyghH9zcJ2z3IjPFWR6hGOtopwjP7P6xGPKoR3pWs7/a6WukOI9ZL8IY
HI7qXH5N8r+SII9A/3oLI4kQXSm+LDSZyEGHlrJro6Wm8HxW4t7EjBq46qVnsjp+UZnzLGsmatkp
etVk4uoreYf2xyedhz/yAP3sLWy4AQBekudouMEt3AAAJAKRBAAgEYgkAACJQCQBAEgEIgkAQCIQ
SQAAEoFIAgCQCEQSAIBEIJIAACQCkQQAIBGIJAAAifT/n926OjtiAIC3Q7//xeuA3AkA/i4XgLfB
QNQ/oOEGACARiCQAAIlAJAEASAQiCQBAIhBJAAASgUgCAJAIRBIAgEQgkgAAJAKRBAAgEYgkAACJ
QCQBAEgEIgkAQCKvzwDcuGnQngPr7Kntz2UtIrGorjLjx7i4tEoYmB6AN8MriyQ9xnDv6Y4M+jAG
nS6RSiXSh6kZ+RLp/V5ma+EnbE8oklAZTMOx5lx7nxmh25xc7Tcv35ZeR2AAgNfdq4kkLw8n89Es
f38/FovFZrPr6uru3btn8O4wwS1xema+5vkIjKgruZCf0RY/h/D9ycujt4V+GLFFUBP6UyWEEgCv
u1fQlzTzAxdPd/uNG7+ytbVFeYReQf9rZ2e3ceNG9LqPl4vuiyLExXG7Ei/LGA5zfe0Y6AVDz03J
pRk7Q/68/uCp3y6XFJyL9mKbTvv+1LnfNk1jtc+Fm/klZJ87smKCYg4Gb+3RcwXxC1y9l/3zQPLl
wt9+O7A5aIoJzpywIHLnkYxzpYW/HYn2Uy5cNbOh/R8jfjh6Ci28tPBUSvzmtXMtGBgAoH+87FqS
MctgDMcgKCiox3fR6zeqq41YBvdETZhuJOV5GeUhE60sxjLxIkWXEhVjOS9fxE/atuKLckKPKhbJ
ub0tg6pnG/o9uyIjLWnHBcuZc33XRTPtBSY2WHHS3pgcW9/588K/FdUGbi+WYLj53A271/OEZ5N3
/MgXimU4k2uHM1D/FnRmAdAvXnYkzZju4Ofnp2UCv/nzH8qeHDh0GtOVWFgnxawYHAbe/oqkcO+m
HWm1be04ti4LqY2LWBN/VYpqQdkCRtJmd4fyrYErkwVoEcfzq1kHNrp4Wf+ruEhCH2trShVmxUbF
ZIhVM57TvaAAgF697IbbMCoF9R9pmcDIyGgoPhjTHepf6vZKS0XGhfo+9SvJBBdzaqSqxYnQiTyZ
rLqIL1QtgpAI6yQYw0QZeVLhlVoZx31d9PqQuTw2jgEA+tfLjiR9/XdV/UeacDgcvXf1MN3hDA6T
jmpGQokqQmQYIW3pW0e3TCapl8nanxGEIockaouQERiOUxUBRJT9GvmX9SlCttdnm/dm5CQnbFo2
831DDADQT152JDU3/47Or2mZQCgUtvzegukMZ/M8raiYoLJa3BEisi5TyAj0HKeqvULFuzztG2nJ
8ejgWdPspi9etStfNiVwx+ZQVyYGAOgXLzuSHhKP0fl+LROgdx/IHmG6wZm8oDWhDnqSwuMnSzT1
MEvE1WJMj23GajsxhrPMuBzq82eSCiG+dvqn2LjMeoxtOZYFTTgA+sfL7t5OyygYRh2MTvlrmiA5
OTn1N02XJuGoUmQ3xYmQUFlmPAcXnr29mREmK/1l87pfNF+URNTmpPJD1wSuW1yz5ZdaxhT/5Stm
GGGYCOs73GRmZFQouyYnNb8EnW5jOwfNNZMJkkrhMk0A+snLjqQGUeOt+ubExMQerwNISEi4Vf+7
qLFZ4/x63ODN24MVf05SJ6ypLfolq/Bs+qnz2v+ghCj7JfoLdsS6P25PXoyi6GLC/lkLhckAABAA
SURBVAT8b4HPU00iJKLyOpktd9YKr1A9qkxUU5i2Y/n+5CK4BACAfjLIyt63TzPYWphqHznS1dmx
16El58x0Zxsz5s6da2xsjPqzUf8Raq+h+tFd0f3jp/+HAQBeB70e7GiCK5W1WF+8mj8oOXE6672x
o4dQhj16JBs2bNiDBw8GD6GmZV66ebseAwC8xV7Zn93eqL4VW30LAwAANXC/JAAAiUAkAQBIBCIJ
AEAiEEkAABKBSAIAkAhEEgCARCCSAAAkApEEACARiCQAAIlAJAEASAQiCQBAIhBJAAASgUgCAJAI
RBIAgEQG5OYkrs6OGAAA9F3/R1Kvt5QEAABNoOEGACARiCQAAIlAJAEASAQiCQBAIhBJAAASgUgC
AJBI/18EUFoCFwEA8LawsevnixAH5FJJR895GADgTVeQcQzrb9BwAwCQCEQSAIBEIJIAACQCkQQA
IBGIJAAAiUAkAQBIBCIJAEAiEEkAABKBSAIAkAhEEgCARCCSAAAkApEEACCRAfmz2wFB4SzYunPV
RLz9OSFpbBLfEWQdTkr8n0CKvRkopjO+2BfOSd8QHl3UigHw9nllkTRMn+b40TQTG1PiwX182PC6
a4KCn889bHnQy2zS8qTYwxdbKQwDA9MxVpM93ILX85wn7loTm1MvxwAAr7tXE0njnCzc/zaveP8v
t/+X1Vwj1DfjMExGfLz77//75+EbRTc0z0dgRAO/pPjcXVX8nMAPpoZErgues3T9TeHKIwICIylD
l0/3rTFP3xC5pwTqPgBo8woiycLJYvx022N/+XKY4bvGEyxNJo6/L25uuFZxLGSd6+oQbNCgG4VV
Oi6KaOInxh+evCN4svd0btq+4lb9aWu2bbcXxh5ucp/jaDGSLs3cvuT/5MuiP+eWfLdkW0Gjci58
tPfO3SGME18uja+Q0rjhu7+a3ZgYecLAP8DVaRxNXHUpKT4x+ab+7OCF/i5cSzpRkZu4NSbtmipM
KPo874VBAY68MQZUoqnmOj8/7XDcmf5uOdK4C9bM8Xd53wyXVhQmbd154lqT6nVzr4VzZttxueNG
MHBCfFOQdyIx9gS/Ud7+bnBgECrzSLpMerfy8qWTRw4mlzS/pDID0B9ediTRDGjT/jYP5ZGp6xT7
v/1pCLWtb+iRTFaw56ec7fHz922tW7brgeShjguUVl3KqlrIHWduakgpVqQGjhnyQgLKk2O/3nRD
TsebxHKr3paBM8YHRo0UZGWeiC0xn+HtuSpSf/JNYwuMn5wQnzfe09c7ZEOjcMkevhT19Xiv2BbO
rc9JjT1cXt8kpxpYcXEajvUrfMTs8KW1l7OPxGUzx7uhT9+FY0s3nKhEuYPTTEYbE7cKEtMEkpFW
zvaOvmGfM6RfRp4REhRjr/CvolyIvLTDW683iFsx5mgrBo7jGMXkJZQZgH7ysiPJ/iM31F7D6bQp
fwnsyCNFOajUyUs+unPpOnrXccG0/8Wf0XmRTfV3W7FxNBN6x9KkxQm7Yv8nbGvHjdBlIcLEqC2J
pSjSKPk3afsinHhVe5ZsSKtFKZB2qdYgJsLezZLGL26lmY7n4HcK4nbuO6eqtmAF6Vj/ExfFr4lW
9o6dPJte9dXe0Dn+E7Oji5oxVCv8KrJ9qrPJB1ODtkYFefNMMoW1uD73PZrk8sGYWGWxFXKU/6v/
csoMQL942ZFkYm12O/OcvimbMmxot7eG6tENxo6W1DVYzv0A050ck3V7RSrIKmnoU7+S7CY/76aq
YSYXNzWLCUJaUtHWXy5vVUaesQmdgrW21l8XEt6O4ZGfmqWdTc/ka+5TR03Indu9DdRfCt7x3+D2
xzWHv1RWu3okrcxp/3RMXltaXIst5NmPohc1K6ppLnNC/D0njxvFpLdPfmeUCR2rlTbzbzQFeizc
EDHiZFpGepGwfeG6lxmAV+9lR5L8wX3Unz1uhmuP7w43Mqz5X8GjB7q22hQoNBMDGobdrpeiFKIo
u8BbpX3r6EYJdJcgOp8prjBQXwQhx3AKrqiEyStPfreCCAoLnh4W4RkWfvdiZk7yiePppc3PLLOV
f/i71bk01ROGzZzwAOPihMSTt1R5QEhvau7KIVolrWqfLm2VEbghCkTUTW4XFBU5l1mVnXUio+Zm
Qz2BTw5YEmhIURatIT3ma+xOUEhAwFqPgPA75VmZqcknsovv6l5mAF69lx1JlGHD0fm1FuHdHt+9
f6/RwHz0kGcqUFrgI7nu43DspqC2sePXv2s1gFBkDFW97wTHqc/fldJ67czeZWf24gaW7h6eswPm
RNnQJKv25jd1m0zeeIN/rv3koSHmGELQakovndPljBtOYxqgvp5mVSzhdEVPNiFFK0Uz8+BZEle3
btuVrIo2irlJgNqatArT47ekx1MM3+O5e08PDFgRNZpYEoUagDqWGYBX72VfvV1/XYDO9zfX1hH3
u1+C9LBF0lR9i25iVH9NoOPScANu4LKFk+nSi2ln+ZoOdmlzbSNGH8FhtlVZKKjf1wR/0e5doqki
/UhiYm4DNlLRs471J7qlixWzbZE0U5dJpnhTcdFtRa2KQK1UeUcNij5u0oxxz64ISsOC5LiklCqC
PmasIf5yygxA/3jZtaTCn8/96Z9/Pxqy7mL8z/Z/RT3cVNXrj2TExX2/yB88nBKy4MDSGA1z4xhu
zLXjyVpRrLzPs+dOnjiKiREVJ3ZtPqH5oiT57bzM8qCwueELhTEnbjPsfEJC3ZioCxnrO8VZrc+D
RqAFFvPRqasRvEDvUbKbxyvv9HP3DNMhMCIUO1LSSh3hGBQwliiMP3JZ0c6qKeGL50wPnMMtjqvA
x7uGrFzI7Ugcg0kRm4JM7/KzCvn1aPvYeQaOx8Vp5fVPjb3WvIwyA9AvXnYk3f/9QeY/D7t8HpL7
XXzD9Urj8RbDmfqq65IeNP7uuvovGTGHHkpkGuenWwVGfBGIOqSld+tvCi+eKCjOzU4v0n6Jjbzy
xN5NI5eGz/nix4UY1ng16eBhavCc56kmyVvFVQ2EjZVXqFswHZc13i7OjF9zMLW4f69/JO6eScih
ei/djhplhLSiMH7FTuUVAKjshQc3x1HCAr44qmivNfHTEmPvBISMUc3VXHGrlWvjGOwyl6m4ZKk8
L+7bxBMFjfdpL6PMAPSTQVb2vn2awdbCNCdP23i2pSUFvQ4t+Z7Dex5/Dyje/ys6v9YkuIX6jxhs
48lLPkJ5VH1R11YbAODVKsg4pn20W1dnxyuVtVhfvJo/KLlReKN+2S7HwGlWcz8gHjzEhw1F/UcH
/rbjoZS0fxMCAHgZXtmf3d6XyDLj4JI9AEAXcL8kAACJQCQBAEgEIgkAQCIQSQAAEoFIAgCQCEQS
AIBEIJIAACQCkQQAIBGIJAAAiUAkAQBIBCIJAEAiEEkAABKBSAIAkAhEEgCARAbk5iQFGccwAADo
u/6PJO13mQMAAC2g4QYAIBGIJAAAiUAkAQBIBCIJAEAiEEkAABKBSAIAkEj/XwTg6gwXAQDwttA+
0OxzGJBLJfu9lAAAEhqI+gc03AAAJAKRBAAgEYgkAACJQCQBAEgEIgkAQCIQSQAAEoFIAgCQCEQS
AIBEIJIAACQCkQQAIBGIJAAAiUAkAQBIBCIJAEAir2EkMad9e6qgtOS3H/5oiqu/jluEHDp3+cAC
a+WrLO/N5wqTv/Uw7GEJuInrx+Gr/shjdc5v6LkpuTRj80w2jgEAXp0BuTmJLvQYw72nOzLowxh0
ukQqlUgfpmbkS6T3e52RPcXLlYP+y3DwcRp7vLaMwPqMaugw1y9IUpd8vFiEAQBI5NVEkpeHk/lo
lr+/H4vFYrPZdXV19+7dM3h3mOCWOD0zX9ucuImDz2QjWd3lOsZE2xmu5sll5c+RSQAAknoFDbeZ
H7h4uttv3PiVra0tyiP0CvpfOzu7jRs3otd9vFy0zIuznWZNYcquJMfuL75HtZjlY8HA+ojB++rA
/lBrKtV+1aki1AAsKNjjZ97WXKNSzbzWxhw4V1hwOfvQP//c0bJTNet2hvx5/cFTv10uKTgX7YVa
eKgwIWjibMVCLmcc+P7jCYyuRdXyLgCgRy+7lmTMMhjDMQgKCurxXfT6jepqI5bBPVFTT+/jY128
HPQkJalZJRdqioTuszxmWO+/ViTB+kBSkbhtBytylRtxcsveLBGByUSVQgIbi1ExltO6zRZlucmx
29Lt5gX5rYwi6pasS6tXVsPQu87LF/GTtq34opzQo4pbWNM27tnux64rTI2NvSKznh7ot2YXC1u6
/KdKiSKPtL0LANDkZUfSjOkOfn5+Wibwmz//oezJgUOne3iPYerqw6W2FJ+6UC+pk5y6UDdr3rRZ
7ycUnW/E+kAquMoXSGRukorCzHOCtmafqhdcWrhr5WfHa9FryefrqQei7H14rMyUurZpJIV7N+1I
q1U+o9uvDp1lLj61ZllbZh3PL4neu/HjIIfU9Rliut3HWt7FAACavOyG2zAqBfUfaZnAyMhoKD64
x7cYZl6zrKgtF9KzFSHRWJKaL8TYbj5cbYvrk5aKnCuqOhFGiGpKBBI9tqkRtfPdjAtt76JwdJti
ShVkJXW8QtQXZvJlLK6rlWEv7wIANHvZtSR9/XdV/UeacDgcvXf1enqHbu3jbkMV/5ZaLFIe6KKr
6dkC/0AXL3t2/um6F+/klmGEpKVzMYQMU3Quqb0r7XwXZzAYVIzjn3jWv+tCxHqM3t4FAGj2siOp
ufl3dH5NSyoJhcKW31t6eIPJneVihv77wbajJdvU35iMOrwzjtcP/Ik3WedDQiKRyDBh1pZd6cIu
H0wIr0h7eRcAoNnLjqSHxGN0vl9LJKF3H8gePfs6y9bLzRy7dzZ2y/GazsoK0z10ja+DjxMnNVmA
6UxGKOo71M4qUJ9JajPO1wZ9bMaW8BN76MnS/i4AQKOXHUlpGQXDqIPRKX9NEyQnJ6f+9sylSbiJ
vY8zB6tJ+OnI6QtqFQ28Vm+6+8b3UVqlCPqQSWKBQEz18Fowtz5HLENn3AqvyrC+kZb+GJs8dVvw
3h/tUtNP5/Lvyeg2071c2bWxEdEZddrfxQAAmrzsSGoQNd6qb05MTOzxOoCEhIRb9b+LGpu7vY6z
eYrLkcpOni7v2vAh6rNTi++5OM2capqkeyQRjdn/io5jhM1fExVIxVpytwauzML6iBDnb1m2tGzF
qlAPv3U+gajqJbySn30sq1TU+7sAAE0GWdn79mkGWwtT7YPZujo79jra7ZyZ7mxjxty5c42NjVF/
Nuo/Qu01VD+6K7p//PT/MADA66DXgx1NcKWyFuuLV/MHJSdOZ703dvQQyrBHj2TDhg178ODB4CHU
tMxLN2/XYwCAt9gr+7PbG9W3YqtvYQAAoAbulwQAIBGIJAAAiUAkAQBIBCIJAEAiEEkAABKBSAIA
kAhEEgCARCCSAAAkApEEACARiCQAAIlAJAEASAQiCQBAIhBJAAASGZA7Abg6O2IAANB3/R/NCclW
AAAQAElEQVRJvd6/DQAANIGGGwCARCCSAAAkApEEACARiCQAAIlAJAEASAQiCQBAIhBJAAASgUgC
AJAIRBIAgEQgkgAAJAKRBAAgEYgkAACJQCQBAEik/+8E8OQJMWjQIAwA8OYbPGhQP1droJYEACAR
iCQAAIlAJAEASAQiCQBAIhBJAAASgUgCAJAIRBIAgEQgkgAAJAKRBAAgEYgkAACJQCQBAEgEIgkA
QCIQSQAAEoFIAgCQCEQSAIBEIJIAACQCkQQAIBGIJAAAiUAkAQBIBCIJAEAiEEkAABKBSAIAkAhE
EgCARCCSAAAkApEEACARiCQAAIlAJAEASAQiCQBAIhBJAAASgUgCAJAIRBIAgEQgkgAAJAKRBAAg
EYgkAACJQCQBAEgEIumtpsfmjGNSsNcaQ38cezgVA2+IwSyOZZ9mGMHUv3lbqGWCp08fDxo0CCM5
nBO6Z+OX7pY+f3SdcPd6vevKQ587Traz5o24X1Ypprn/9dh3zi05hY3mHiv/6h/x5cIA25HGj4Ul
gvuP2xcwyn7Gl1+FLB1xI/VSswx7JSi88I2Jf54wdYa3L+vmZcz1//Ys8LCzmWY3tP7arRaOS9y+
ZTxhXt5jy8XL/JevCv3M08zMoLWq7F5L2zpQRk2f9/kCh/kBs9wIfmZV56q9TEYuf/452tvNyfVj
Z6ykQm/FP1f9xWGcg73JkDrBLQPn3lYBo1q5bAjz9prlvWBCw7nce/exV4DKdtn9f6EB9pMWzLFu
vSn/ZFvnKlQ9Ngn95zdfjihNvUbx+H8Llv9t8aY/204wx38vq7n9QH0ZFN4nqxPDaHlnbjS+kq/h
+b2j/WAfM3rU3cbfsb54WyNpsN4E15Ele/Yfw6b4sgQF980tBL9+vufc/66J7z8e7jB/CvM+bigp
Tckvy86rN+QxC7/74T9Xuhy0LXU3yh6Pm8p4hZE02GSCHTMn4Zsimo/rYH7FMBu90m++ST6Se+se
gZk4fzB18EOa0b3M9LK83NIGc0v6mX9/eayupXMdnrQIyn47W1ggsfThiX/LvfdK1oI2ZtLUQZlf
xgu4M7gtl4XGNoOPbv9PfHpFVfMTHVYBeyy+9b+zhdk3KR/8gXUlpwKt+Ms3hGHiYd0ct/VUw2TX
CaKbj9lPO1aBaj7lTxZPZAaDy/Ov5uVfvnh/jB1xOuK7ize65BGmZ+XsazeUhkuyz0IkvcUNt6F6
5gvC//alK1Zc1kxQaeNmLoje8OcvZnL0mOZTWcLUDIGxvZkRRm56+rwFizeFcFtKhPfkmLHd9C+/
+uvXSyaOo+tPtqcVZxQ2sCdMYGhdAtMyaD6t+LSgBXtljO19N62dM1pUUSXFqKwJf1n11+iIGc6m
uq7CKBffTWGuqIrVIMFeEQp1rMPytYvnM4TF9Q87V4FNGW1tiZXkZMoseWzNrWMGx8eVxs+peUU/
bKQzBHtbPWwRHNrz71SWb/T0cQVlrVWnkyN+FqLdQs/eY7K5+eiZxGiO/gTm5f+9sh1dBy3NxYf2
byjhfLF2kvVNeUPJ2W+25t4mUFPCYbk1R4/qMHSsscz8ZN4VDbMzOJ+E+WJH98ddeSUtnjYNRScj
YoUeaxd5jMmWia79sOPH/4kVqxCtyypg2O3ckyuvVHyxwWECswLN+CrIZdWFuzelYTP/GjpRv7F9
FTDc6BNPs9EYxYNhTnUw/rm857aFHttysrUl1dp4srXcxy5nd9Gr/C7I4O2NJFRLmr/srx56Bi1H
81sZylqSdevvggv5xsZV8f+MOEv4RPxtqvXw/xX1PLuRrcff50/gMmhBgv1xZ19R201RS1oUPd/A
WHgk4b65spbEbRFVpFWb6RX9uDLmmvG8v35mz9G70tDTzBTeR3/9u13reczvM0bm7mM1r6qipKgl
fYWNZlz75s6jecoqxkxZA1/A1GEVUJPHIWj+hHGcUaMlZ39+pbWkz9aaDWVjp/8lHfdB2yoU5jRO
luVu2HSyij1jZ5DlaFzYYwOmpTwzYnUm1dxj5zJKasnbnkfIICt73z7NYGthmpNXoGWCJ0+I16Av
CQDQDwYPGqSt88fV2fFKZS3WF3ARAACARCCSAAAkApEEACARiCQAAIlAJAEASAQiCQBAIhBJAAAS
gUgCAJAIRBIAgEQgkgAAJAKRBAAgEYgkAACJQCQBAEgEIgkAQCIQSQAAEoFIAgCQCEQSAIBE3qIb
3Q4eNGj6qHftjOiaJmiWPTpV01jX2jnMxRAKZehw+jsabpL59Cn28MF9OfGw45V3Bg8eNpw+ePBg
TR8hJ2QP7rd2PKUOHjTL1PA9/WGapm+4T5wUNDbKHnW84jCC7mry7jvv9Fykh4+eoFWoblEv0pDh
NPo772j87ZHJHjy8f7/zRqCDBqHphwzRePv6R4/k91ulipVXTY5hfxj17mRjjbfslxKPU2rEt6Sd
W3Ws3tBZZoZDh/RcpCdPnmbXtRSp3dwfFX4YDW1VjfuqXE48uI+K1PnKsOE0Cq5xbLfHjx+j6Z88
7hwMZJIRzZ2tP2Rwz1uVePQk7VZTeVPnuCJsGo5WQZ+qsUgl96Rnb//+uH0roc2EdgwKBddcpEf3
pZKn7dOjB9Rhw4YOHa5p+idPnqAd6fEjeccraKv6mBoMp/S876EF59W3nL/zu/IbI7W36Ea3y23Z
X9qbap+mhZBbHShSfW0oj0aOMsN6c7fuplymuPU22o1MxphrOZjbPqK5saWp7bb10S5jg6xHaJ++
6vcHbr9eVj32GPXuf73Ha58eFWPSwYt3H7TtrOwxY9/RHJEqTaK7rZK2W28zR7DR8ax9enQwiO/W
qR4HWRtHu7ynfXp0SI87UCB/onhsPIxyeeHkXveQP6Vdz7zddq/qEaNMtRzMKtKW35vFbffn1jNg
6ukbap8eBWv9TYGqGDxjesqc97HeuP16qep3RdZT3sGu/cmeQe3l5/ybotrdV9q2kqHRyOF07WPF
KH4b7tXdVj1GEcw0NtE+Pfqi625WP32i2Kx0yuBrf5qCD+ml0fO3zIpj1f07ZALc6PYFzDQ17HUa
PZzCa//BH9rbkamCfv1UD/ChQ3vNI0y5t3U8RrW2Xqcf9+6w0fS2H3wfU2av06PDzNvUQPUY/dL2
mkeYYk3pHfNSNf8yd0DTDGqvdulSJHSouLLfbZ/eQJdfrI7Foh+GXvMIU6xCZ01TfQtrgr4pCnWo
6rEuO4aySG2ToXXpNY+6LRZ9Eb1Oj+ND33mn7cvq2Km0QJtx6LC2L8tztH6veYTpvKav1lvUcHuq
22RD2w+2QbrmdfsB9kSnqTsq58gQ3aqTHa20QU91Wgl8cPsqDOrbKqCyaWoSdinPO4NUP86KWXTb
rkPbD7Yh7+i0yh05+vSJjt+b2mJ120odM+i4jfD2ksse67j8QWqPe/+Q52hbdMxCeadvOxKZQfc2
AIBEIJIAACTymkWSHttoXO99FwCA19Wr6ksa/ocN67/kNN/DWjPj959mLf7PJ7QqEf6uMC0ymbY6
lPL9lzlGYX+bfeMyO9Tr1tYdqQ5/jzbP/UftxP9nKa8SNZ0/9OPPV+QYAOCN8+q6t2X3MhP/tZvw
3jl/Umm+/FbGoYjT+l+u5b5HUx86Xd5S12zsMMmD1Xq7lWLBbj20498HyiGMAHhjveKGm0zULGMY
4BhltOcn//ruk9ElhZeau00gbDB3HdcibHjQlH2iZupX3xceXv6Ree/n2gEAr6NXHElUlj5V0kRg
qJZ0YMXWtId2lu/RCBl6vfPKW+Gx2H9/e1qAXrxz/uTSP306O7Z5qitHDwMAvIFeXcONauQRstaD
Jc/c+n2NHhe9ICsr/Fn0V3/TU9cw1+VrLamMppTzjxxkQ1oEwlscM+wdPc/PV31GI6gsWlVicwsG
AHgDvapIuv+/Tev+1/n034uV/0ndFJ2K/pNyteONw6q/XRHkRmxE/zmNAQDeaHBdEgCARCCSAAAk
ApEEACARiCQAAIlAJAEASAQiCQBAIhBJAAASgUgCAJAIRBIAgETeoki68fuDXqd5+vRpVftkjx4R
mA4et0/26LH8iQ53ZX38qHO4EYHaUCKaSGSP6lplqsc3pTJMBx1r+kiu4yp03lxBrsMs6tPoslWR
yt/vqx7osspIjaRtssePHz1+8rjX6eUEoVa83u8Vgb6pjo1TK9GpSDfaS36j+cFTHe6le1PauVj5
o96/uEeP5GhlOx5jOuj4Iqp126q1Ep32n1frLbr39n+u38HfeWfEcI13EZA9flp4V9LQPrbHwwf3
pb83DcGpmu6JjHbLR3L5g1Zp29MnT1qaRNRhw7XcvhodX9KWznsd/KNE2Ew80sc1fgv3Hz1Ov9ks
b7+r9+Gqe++9O3QMY6imD3j8FCttas2paxvbAxWvpVlMUdxnXmORHskfqRfp9yYxjab3zmCN0z95
/KS1tXNEo/+WNxhSKWyaxjv2E4+fXBHfV43tgZyvb4nn11sbDtf0CehYvyl5iNa045UWsWgojaZl
3KfHj9FW/b3jKfrW0HczeIjGcRBQHske3O+IlZOCRlsm3UxvqKaNhH5oKprvp99sUj29+0C+vfi2
wwgGVfNWuntf/m9+XecqNDXSGe++M1jjKjx5/PTBfUnHvbRbJS3vDB5CoWjcMZ4+eYryiHj4UDVL
cYMEfZyNwXAtN+G+JZH9VNaAkd5bNGgSAKC/waBJAIA3GkQSAIBEIJIAACQCkQQAIBGIJAAAiUAk
AQBIBCIJAEAiEEkAABKBSAIAkAhEEgCARCCSAAAkApEEACARiCQAAIlAJAEASAQiCQBAIm/RLdze
tRo94a9z9d/jaJqAkD64/dvFsv+cans+aJAha8TQ4XRN9z97+vTpwwf3m+7defKk7R5rFgs9x8xy
ourRNH2EpPbutX8fa7xWo3pKHTZM39CIglM1Tf/48SNJc1PHLdaGMvVsV/yRafuepjtSPZY/unOe
f+Ufvz591FYkfabRcMUt2TT+9sgePmgSNXTcYnE4ja5nwBpC0XijO8Vt4ZpE99tvXDeEghsYGVOp
wzRN/+Txk/utLc3itluyDRryju2nfxw5lTtYw/3J0FYVlVRd/cfhh+IW1St0PX2GvsHgwRr3VTkh
a268J3vQdn9LwwlmE/46j2E6QtP0spbWm6fyKw9mqJ6+8847BkYjhw4brmmrPnny9OF9aaPoLtZ+
1zfrP88a9cFknK5xrZtvCK/9+/jv5bdUT4eh78CAqf2LbmkUt0rbVnnwEIoByxgVSdP0aJd7gIrU
cEdVZrTRDI1GDKMxtNzoTrGvihoe63a/ylfoLaolmc9x0ZJHCNrDzOe5UA31VE/RbjScztByP0a0
N6BphtHoqqeDh1PHBrhrySMEHSdjZjp1PEVHv5bdVLHMwUMYBoYdT9l/mMiyG6flDnnoOOe4T0SZ
pXqKkgUdz1ryCKEORXuyXmcJDZha8ki1TDQN1rkK+lryCEGfjqbpWCYqGyrhYM33S0RrZzTRAq1p
tVvTTAAAEABJREFUxyt6+oZa8ghB2xBtyY6naAtrySMEfUfomxpCG6p6ir5B9D1q2apoH0B7AppG
9RQ3YKD9REseIWhPM/Vx6HhK19fpi+640SX6RrTkkbJI76DfDnxo2yqgBzTGu1ryCEELVP+iSest
iqRhxvq9ToP2SxqbpXo8ZAiO6WBw+2S0EUwtR1oHhvnIjscUvPePGPwO2l3bFjvM2ADTAY1jpHqA
qjC6TD+E0nm0UHSYRX2ajrL18hEdW8mEqcv0w0e2TYZWHm2AXqdX35La86htsZQhw0catpeNgumg
I1Xpo1i63DeVzjHueEwZQu11elSMjuTVsUgdXwRFt+kH6zbZqwV9SQAAEoFIAgCQCEQSAIBEyBlJ
FCNzI6P2zgE9ttE4nfofAACvvVd1EQCFF74+2rqhSmaAFR2IOFBDnf7X/4ZRdv999zGJWeg3i32w
hluiikOxOVjQ37+0lleJms4f+vHnK2Q/fwkAeEGv7rqklubiQz9+J/GIns8xxhtG2VGuleE8a/1U
AWcCVvjNlyeLJejcJieU3Xpox78PlEMYAfBWeHUNNz193oLFm0K4LSXCBob5VJYwNUNgbG+mJ7iU
mMP58r//OvePGROowtNHa6Z+9X3h4eUfmb8G5y8BAC/o1UWSopa0f+UXR363n2TPnTTZnDtvpuVo
u0kTmPeLf/53wJxVESWW82yH3849ufRPn86ObZ7qynkNLvMCALyYV9dwU9SSFkXPNzAWnsrnuVfF
/zPiLOET8Tc3h8lTp7sbE5gxq+lQtv68iL/56BFUFq0qsbkFAwC84V5VJMmLYzZ4dT69eFr5n9To
HanoP6cvdr4TveMYBgB4W8B1SQAAEoFIAgCQCEQSAIBEIJIAACQCkQQAIBGIJAAAiUAkAQBIBCIJ
AEAiEEkAABJ5iyLpbsH1XqeRtz5sKqtRPX7woBXTwYP7EtWD3wV1D8W/9zp9Q0Fpx+OH9+/3Or1c
Tjx+9Ej1WJdVePr0aX3OVdVj2cMHT5487XWWh+2rgClWp/e1Vp/m4X1pr9OjMsgetq1pQ1E5poM7
eXzVg8ePH8nbR0/RQn1LNhSV9T59Y8vvN+pUj+/rsArIg/ZBWZpKa+WtD3qd/k7Btc6P02FfksnQ
l/W47bN0KJJigJz2tX7w4H7HUAJaPNRtTV+tQVb2vn2awdbCNCevQMsET54Qutws/eV7qrhDO4tq
yNA0wRPiseTmnccPOg+Ad955ZwgF17Q6aCd49Ej+5PHjzumpFIbpiMFUjTctIH5vld661zH2zlPl
fewHv6PxdvdPnjx5RBBPsc69bajRu8NHGGIaNvDTx08ktXcftT7sfGnQIAqFqmWclUeIvMtXRsGp
Wsa6ePL4iVwu6/zEp0/RJhqieVAAlEePHhFP28eVQobQhqKtNEjTuClPsft3Gx/e6wz3QdigITiu
pUiPnzyWE0TnCgwaRB9thL+rcaiYxzI52kpPZJ13vHlnMFqDIdq+aDnxRG0VBg/DGWNGvoNr/OJk
jRKpUKS+OMW3oHmoGLRwxVZVSxVUJIrmoWJQkeSETD2GBr3zDkXzvoopftvQvvoI62eDBw3SVq1x
dXa8UlmL9cVbFEkAgP7W/5EEfUkAABKBSAIAkAhEEgCARCCSAAAkApEEACARiCQAAIlAJAEASAQi
CQBAIhBJAAASgUgCAJAIRBIAgEQgkgAAJAKRBAAgEYgkAACJvKoBuF+NQYMG4dShmt59/OTxI6L7
3cIo+FBNNxt6+vQpIXvY7cUhQ/DBQzTeRocgZOp3DsIUt2QaTMFxTdM/fvzokVze5aVBGI4P1XT7
lydPnxAPH3Z7V/v9j2RoFbre/Ut57yCNd+pB5Xnc7bY7gwZRNW9VxZ2ACJn6K2i74UOHvqPhphaK
rUo8xLrej2wIhTJ4sMZ9VU4QHTc/ayvRO+/gOFXT9D1sVQxDO4bGrfrkqZx45ovWeqMrtGN0u6fa
O4MHUygav+hHjx49ftT9i6ZSh2maHm1V9BHqBVZsVepQrV/0A6z3u7y9em9RJA2n0fVZI7XczAxT
7kl3hTdV3/TgwYON2WMGD9G2iR4/fnyv7taj9p3JaCSHOmy4lulRHjWJ792Xtqie0vX03zVkab+9
1INWqbihXvUYhQv6CLRza5ke7dx3hbUdwTeCM4ai+eDElDt34707D9tvFInKw3jXANNK8nvT740i
1eOhw2mGRiO1HAmYIjJkaKuqHqMINuaMGaJ1qz5BW/WOsCPImMYmw2h0LdOjoxGVR9rSrHo6nK5n
wDQapLVIDx/cF90Rqh6j/DVijx6sdauiEGuou/lYebs+9HEjRo1BPwxapkcp1iy6c7/9RpQMfUM9
fUPtX3Qr2qyiBtVjFNmsERztWxWl6h1hbdvPySDMZJT5EM23fFMW6YnorhD9YmHk9hY13Oj6Btrz
CFP+VA5tzxQa413teYQpY4um967q8RCcqj2PMOWvN/3ddzueonl7vd0dOuY7Kgh0vXe155GiGEOG
oGOyY17teYQp75yJ1rS9fFjnY81o9Hex9mIz3tXXfuRgyiRFJVE9HkZnDOltq6J17CjGO4OHdMyr
CdqGHd8CgrbwoN6KhL7lIe1bBs07uLetivaEjiKhebXnkaLY7wyivavf8ZTGYPT6RQ+j6XUUG4Vq
r1sVBdDw9qQeTmNozyNlkd6hM/Qx0nuLIunpE52qrR3V7ae61XI7Jhuka61Y/Y6svd9+UzHNoI7P
0vEz+lpB7/gArNcjAVPExDsdq/3kiY6bqeNB38o2SPet1DmLTjc1VW/z6DL90z5u1UFPOz/hnUG9
N0dQiql/01if6LoKrwHo3gYAkAhEEgCARMgfSRQjc844JgUDALwFXtEZN5wT+u8In5wdEQLvvWGU
PbE1i8ImNZQ1tIj4iUlCj1Xet2L+fUwxyhaF98mqnfP1Zfj9Y98c1Pvr0slEg6ylInF3NjU4aMLp
f30vmrRpmcHRTSfzJBgA4A3wyi4CeCi69/vYSR4syj2R4vRzQ8nZb7bm3ibQKRwzj46JGJyp9vLd
n28otv3rJnfORVFFXMz+W65//2xa4cpDl6YGTf+oxez3oz9CHgHwxnh1DTeioUrGnccSViqv0TG2
m/7lV3/9esnEcepNNJxmhDW1tMh/F7U+pLSdOm4QtQ5l62PlOYeqJwWxLiUWNWMAgDfFK7xUkrh2
aP8xgjY1xAXrWktSm6T1HkbT06NQ9XBM3jYKtTGL9rCuWYbJbwkabmHClt4HZwYAvDZe5dXbMonw
mogzVflYWUvitogqDh0R6LEsF4T/daqklX869UIRbfN3m0Kx+8e2Z+j9de7ybzbpUWu+/7xBhgEA
3kCvKJII4YEv/6N8JIxTPkg+e7LjzeI/f9Y5ZVG014H2x/mfqS/j3tl/L8YAAG8UuC4JAEAiEEkA
ABKBSAIAkAhEEgCARCCSAAAkApEEACARiCQAAIlAJAEASAQiCQBAIm9RJD2S9/7ncE+fPu2Y7NEj
nf587nH7ZI8ey3W56+vjR4/UHst7nf7J48cdszzSYXpMbU11WeVuxZDrMIv6NDp+RMfG1HGrdkyG
Vv5x19FHei6S2tAycrkOW/WJ+het41aVd3yWLnccVl+s/FHvfwGFpu8Y+kXHInV8EXLdpn+s22Sv
1lsUSVLJ7zKZtuEZ0LEvaWnuGH7n4YP796USLSmD9ssH91sftI9C8fTJE+nvjd0HFOpKTsgkvzd2
PG1pbu42oNAzRXrU0tw5PSrPw/utWo6HJ0+ftEpbZA8eqJ6io0iK1ujxEy0fIZM96BjbA5E0iR9p
PaTRu2iajqetkhbZwwdapkefjpbfsUw0MSohKqem6dHaPbyv2PJqRep9q0pbmjqeose9blX0TXVs
RlSgB9q36pOnqDwP2gdxQXsI2k9Uo5VogvY0iXqRmpt02KqNHXcQR1sV7X5apn/yRPFFdww3gh60
Sn5/8kTbF40WiBaLkd4gK3vfPs1ga2Gak1egZYInTwhd7t8OAHj9DR40SFu1xtXZ8UplLdYX0JcE
ACARiCQAAIlAJAEASAQiCQBAIhBJAAASgUgCAJAIRBIAgEQgkgAAJAKRBAAgEYgkAACJQCQBAEgE
IgkAQCIQSQAAEoFIAgCQCEQSAIBEIJIAACQCkQQAIJHBLI5ln2YYwdS/eVuoZYKnTx/rdldJyjgX
9z/9wfiRUFg/3OyjP03Su1nTMnLivAkPG4ZPXhk2y9d9ihdvaP21W/fUbtZsZD8jImTa1DFYo/DO
vQcYhuv/IeADu0eCcvHgUdNnffaJC1df3lh3r7Hb/Z1xfWffD2ZaYw0CcctwzrxP/rh4jqOX+xjD
OzevibvcfpTKtPzTn2yH3Kypf6xYssOj21UEx9fTuPGm+P5jtZJPnxfxibuXu63DiPtljcyA0Lkf
z3D04uk1XqupJ4ZPmO4R+pGtieTmLf1J86yJqltycxfnqaaG7gtnLfBEnzvFy4nZWnbjdsftYRnK
Is0wNyTEVXWKz9Gzcgn11KurvNeCtkyYX5CzMe2+uObuw+63VtW0+tTuc3UuUL/Lpq669dDQ1uHj
P3lMHS6ubjEJ+HTux6iETiZDfpdNmONocvdmPct28ZwxT36nef2t/a17jaM8p7dvGbaRjWtYoLti
pdxtrYffK6uS9H6XafDmeEf7wT5m9Ki7jb9jfVoi9oqMmr7oC0+ML+QsXztjoon5gqBFf/fkGJs7
+jgYs8ZOmswQns8pyCysaeiyg1OMrSdxMeEt3HXTt37ODIzKmRS0YEbofEs9jDLa3sFCVvO7te/O
b2ZMwNXnGu4ctjhIT1Cp57vpE0sWg+PhanCrpCAzp+KaqPvtkI0cZgTN9w2y08cw/anz/T4P4Y5m
c3ymmxl3mYoyynWSkYSfmXPpfFlDi7jhWpl8tJ3+72WCBhmF98nfv3RtTT1dIWMZoBWZ72pAxShG
rtM/eFd6MedaFZUzgSo4n1NxSz00GUYersa/C1onhPw9eqYRFRvOm+/90QLvqRwKlWXuY0urEuIe
4as2TR/erbSaVh9tz65zqS1Qr8um5tgv2hVmeetUThXVyNjUzMMa5xcVZBZV3Hk6at583794mvOm
zwn9yOG9MZ1v3ZLQ1bbMKExQkVnSOtpa//eSSxermyCPwAt6VZE0fJz9qJacS3lFl6r0uOMNsN+r
Kx7aTRrH6DLRQ6Lnu7q3SFplGA3DsdG2lrLCzCqO5QTFjPKGK5d+/jnnFtVYj6o2NcN4sjmGUiCv
kI/ZWY6itL8ua/2d6BpJuD7XFi8+WqFnb2ak+BQhnzrJmUPDNJPJCIxoLi7h3xI1nC+suU3lTLWX
nz5UWHzl2rGzQglG0eNYekyfNJlDwR6Ii3NRhDXfKrmWmltzW9JtSXJUnnstcrRSGGPUVJbw50Js
qq0+Wg+ZpOb86bOHrsj1GDRq13k0rj7eda6uC1Tb1ENtpps3HD2ZWV6TevryjdaOtcIIubylruZ3
W48F1q2OUjwAABAASURBVE38OnnntyDD0Bqrb5mmimupOcrVz7mcV34fIgm8oFdWSxpKVez5Mpm8
RYZRKYNlkopMEfopVh7/OK7HmeDh6uhhyzHuNht6y5zr42pObWmWYfoTHGjXzhael5hPNqdgVH2P
td+X/HeB7NDJ4i4HPK5HRdEmR8eZjEqhooNSz4jn4Ojhajka77pwBseZ05CZU3CPw53ARIdfc3ER
MdmeQ6U+W3zKaOtJHq6TPMYadHkTpxlRW1sImvMnf93/jYf5EFSRQSsyiddDrqF2q8tH8xx4TOUz
PSOuq+NUluKA17OeME5RBRPo2ZmzKNi71n7/Pfnvf9leijt7r8sBj2tc/cutXeaidl1g56YePISh
h/3ego2e7rf3H3/2MsaG6nGmos3uasZC5W0RnJdwRosqqloUNbqOt4zo2rcMAC9kCPZqyBskhPIH
XB8dwzWtqLtDXpVT4bHW17gQwwjiXtHJDTEVPYzwQrRWnT608igx76tP3OzE5ub61Pm+E1hG79qb
XJU1Z27d/I3IY9cnrhOK1FJJ1npLRjNmUKiYPgoy1NUhE16L2/Fjnrj7so1Qq5DBeTdIX49l7GF+
4R5GNJQU6rku5mH3nilHc/Gh/RFnnxnWRtJ8W6Y/mtGamnGpxd6YPkR+rzB5Q/TtCRGfLXhmEQ8l
rS3UtgoIKtIPW38sHrto58xxk+9yjTlNQbPwd82NxxtU/F6W/OevC8at+tsC+5xrZ5s7UonKsvTQ
sPo2P7SqzZWfbN5lgWqb+qFIRBhzKLeOFp6fucCIcuehMGf312euERiV7eCPyYu3bjhANVu+gaMo
bftbGG42WduWAeCFvLJIqsq4Rg3/205PyrvVR35oMpiNfpWrL2WK/IMwRVXIyN5v04Zm9Ht+KDGz
WD07cNq46Qui7Smj9SriGdZ2JYcioq+1WM3YGzKOoxw1615J5qGZf1/gmnPtdPvRSzQU57RuCvs7
D9NvOfXP23JzDUUaPs6Bc+vnf0ecbh49b/kXU0coAlEiSC0jFtg/O7E+b8HiaFf5Q0HO7t/kPiFz
nM31jUI8WvZknj7dsC387+NEtNGSs9JHHC1b4PaVy7dVD9mKytRfVi1/yDZuOXnZ3Kn10I5/Hyin
+Wz4q6e5oiInk9xLPXTJJ6RL1KLKlJ6G1f8jr3hwx1x/8Z75qPsC2zf1o8unCn3X/m2nfasxq+k/
8sdDOa7LvzJvkTUUnr3Trbgdb50/chXTtmUAeCEwjhsA4LnBOG4AgDcaRBIAgEQgkgAAJAKRBAAg
EYgkAACJQCQBAEgEIgkAQCIQSQAAEoFIAgCQCEQSAIBEIJIAACQCkQQAIBGIJAAAiUAkAQBIBCIJ
AEAiEEkAABLp/7tKvvMOjgEAwHOBWhIAgEQgkgAAJAKRBAAgEYgkAACJQCQBAEgEIgkAQCIQSQAA
EoFIAgCQCEQSAIBEIJIAACQCkQQAIBGIJAAAiUAkAQBIBCIJAEAiEEkAABKBSAIAkEj/38INwa0W
JBxYNZHa/lwmaZFIRHWV2ceSEtOK6yTYmwpne205EDWLhWGiM8s/WZ9RhwEA+uSl1JKoDD0We6yt
e/D6vRmHtgVNMcQAAKAnAxxJsoqkzZGrNu+I+yWrtEX5Csd9XcyGICtNN8PFGQw6yW6US7dffai0
5NzBP0+AO/gCMNAGpOHWSSYpu5B1uoY4jR3a/ePs7/dt+AA1avScgz52OrXhXEtnMydry36x58de
dhxGy9nIpb957f/WXQ/D7qVG+kekizCM5b0tZZvylWOr/TecE+GmQXsOrLNHLcOapDUxApegIA8u
Q8LP+Cl+xy81nLmhYYvcHczpLWVZsVExh642KouCm0/1C13k6/q+pZEeJmupq77KLynPP7Q/pWxA
GpJUztSIhEVeduYMqqzucmr8F9tTBMoPYkxZ8O3qYDdrpqpdK2sRC2suJu/dk3i+nlC+wrCatuDj
QD8X7lgWFZOJq8srysqLT/2YlFFDYLih/dzg0A+n2Zmz9aiyFmFtWXlFaW5K/PFiEYEB8AYY4EhS
Q9RkxR+v+GCxJXrMsZ1szjhX0vEey33dmh5nkvWyUMzMb/Muqurg1pvst4Zr51PPsTVTvWBkPWNj
NCH8ZHOOGGNNDd+913+s8vUWkRhjsG1c2DbvU0t+SS+TDMDRjNZofftjKnvivA1xVCJofXodgbPY
zg6KPJK1iKRUFpOqxxxrO+OznZaslUu3nm9EvVEb9yhjWplWLRh9rK3zWFtTWe5JFEl2S7fHLeYq
105yT0TocSwdOJZ2jIpDKJIwAN4ELy+SMEwqvFJxD7M0Qg8ZJixGl2aQrOzklu2JhRKTscx6KcML
0xm17sy6qCSJx9rvF1lSMepYW5PqY5u++IWYH7k+0JqKcZz9bA1zMqUcK0uOYvKahCVLtl6QKopg
xnO1og9IHindK0r4enuKyCro20jfsaggPkGBv+TtuCAVXUn6YklM4YVaRZ0JN/FcGvU9Shmq2awP
JydeSJewedaKPJJd3rk0+D/XUOFwpqnDFEusXIomtrYyVeSRou98c0ad4k32+052LDFUkcAb42VG
khYViYoWFkqKWoGimdb+cq+VJEySvT/+1IVaqiyv+kNLG3S8ivLj/pVeUodj52sDrVGNjM5mM3FM
ek8sRgujolrV6g16V+tFZfzsq/yczHoNiWTouenH3fOY6i9NXLm/ZGXb4+oflwZuL9bW4JPxE3cl
ZqAcEcTvdnHe4YMWZWr/vil+4Zqkhl/Ncg+NDLE2Y7NYdCre1oIzYlsYUdNFkhqRDBtLpU5ctGqL
ecU9QUURamBmpitDRyIUoc9koCrYqkjCVSAWXCkuuVqccVUKiQTeGC8zkugcW2UVCZHUi1AYMNrf
EdWXins6rNovI9Dcr6w4ShVzEmJZ+5KFqphpIZQZhFFZaG6iLjNuyzGTjfMs9azd/awV74ei/xdm
rVsWebTm2Y8mWgQVpQIT1edT2WYc9Ah1P7UVUlpdJ+klLSVioWpiQlJXJ8YwFElUPRZqYhrard4V
p6jQPbuyVEVBy1N27Jr8/Qp3Dos7ax4XvRyM/l9WkxSxcktmfeH+mCTzDYG2jLEuvmNd2t68l7vj
7xGHSt7cSyvAW+XlRRJu5h4y11L1WHjlokD5e99ORmBquUB0HPBUXHGY4kZsJrXnpRIyonugtD3X
65pjksqjGz45tcvCztbSzsVrlgfPBnUec5wWeFicUraPupIW/Wel/39Uj9EZt32Ji0wu748M7mFK
DRhMDqqcobYVzkDVNNU6tohkT82cQ+cq86jlYtyGmMTcSpnVsoR9wTadqyct+WnNB8dN7N63sLZ3
n+Xh7GDOxBTNOqfE3GRBzbmvP5kVa8W1M7Nw9Znh5sJFWWnk4j///ZSS81IMgNffAF8EQGVYT3H3
9PAKWr0t6YDydBvSkpf4U76W7liZSCxSZpLR+042LBxnOy2Yx6ViL4Q1Jeir1X42WG1RZkp81Jrl
27LuKctnxKG+4JJ7RuUGrQjytDK18wlZ7qGKpNqiq7Uooto+T1JbeKVSRBja+bir5RHqHJq2KnLZ
TLak5Py5Q7s2h66MK1RePEFlMqgY3e6PEWs/5uGC4oy0Q1+Hr954vEY5E0OPAdcngDfEANeSqJaB
66MC1V8RZm3ZsDWxXFttQ1KTfvRKoA06x8/x3X3aF+sHKNe4sxa5By4KvydE/UcMjrmq2iUuKarv
vcPquRjZB+/+ObjjqTA1MemKlKDyM65IHOwZGMc/7qhTtYQxlsPoMhvDRHmaP3ijqA51HKEqlpGy
oMKrFSICt7N1Cp7nH7xCLEQtR5zZNm9LRWE5VJHAG+KlXL0tk7SI6qqLshI2L/VcsCbxQmMv00sq
k6IiE4rqlPUDmTA3ad22vBbsRRASwcWcoopqgRhjmY1V5JGkOvfklpVLN6bVD0jfsChry7Yjl1VV
QVnd5V82hSquAFCt2qa4sxX3UBDqsTkYP25z0mX1UBTVFuXySwV1EpQ45oo8uleWl7R5aeg2VK+U
Ci/kF5bVVIswhrmZIo9a6gpTY1eFRB6qgQ5u8IYYZGXft2qIrYVpTl4BBgAAvXF1drxSWdunWeBO
AAAAEoFIAgCQCEQSAIBEIJIAACQCkQQAIBGIJAAAiUAkAQBIBCIJAEAiEEkAABKBSAIAkAhEEgCA
RPo9kgw9N50qLSnQ8O9cwh/HWc7dWVCY/NVUOvaicPN+W9SAw838ErLPpazmMXp+2yLk0LnLB4Ks
39K7jNDtI5MvZ++cz9Zt/Rm8tUfPFcT7mT/H5mJOWLAiPGiqCd4vS3tGL1+0xtlUO8AC1Q7A8t58
rjD5W4+3cXixfr85ibTkp8jlmaqMoHJ8lq3zYRTuj0m8orrpISEqvyOfggHwquAM7qw/+jGwM8nn
B+YmEIS4urxSJJC8yE1vZOL6snJGteRtvMFDv0cSCp3ijHLVY9zONkimuIdkXkZmxw1JcHMMgDcW
UXfu65Bz2IuRXNjzl0+wt9Or60ticBdE7kzJPldaeOpItJ+dWjUXZzuFxBw4l61o613OOPD9xxN6
qQMzeEGb9qSg6Qt/OxKzwK7jLv4Mi5kr1v9wILmgUNFmPHd037cf81i42rurtx059ZviU7KTD8ZE
LFANw4sb2v8x4oejpy6jlmbhqZT4zWvnWvRUAJw1ZcFX0XtSMs6plnBkT/hMM7WqP246M3LPb4pS
nToSEz6re6uAbv3H9UcU8/7224HNIR4meuorZDYtJHqfYt6ScwWnDvywaYFrjy0a7SvYvbxa1otu
PTci4dRvirdQeeLDPbuuiOeKnSkZig1VqtpQ77e1lBlWs7+Kb/v0gqN7vvLuWGBbm/rbj4O+P9T2
id2+ZbT1/ql8C82oKDamEW4VdLDw3JHIBWv3HDqHPqvwwKrxw1TvcDyW/fNAsmIhp/as8lC1xXDz
Pyo/Wr3Vw5gQcuDc5aPhUx2Dkn5e5aBHtVm8v1DZk6A2YmiPS+to1i1w9Va+W6j4voKmmOCoARi5
U/ENor1ObdWebbix3vf7tvM72vPtn6f12jzt0nBrK8CyoNXK46Vb8Xr9+l43r2iEEirbL3KD8GpW
8q5YPRf/IJ+130rqg6MUd7/F2dM27tnux1bcnCz2isx6eqDfml0sbOnynyolGhe1tvpC+qFd6Sxb
r/nzVv1AxYJXHipTDCnE4JiZyATn4o5VSDhc16nufmuiGJKlnx2vJXCTmZG7dnjIso8nbrxSL5Jg
LDMuA6fiaL+cu2H3ep7wbPKOH/lCsQxncu1wBhX9cD3zyQy2JYchLjwemyjEzO3d3TwCt0RjomUx
RWLF8e8ZuW3HPGbp2aTE3BpUsOWb/Dh61Oq2WdERu+GH9e7UK2fi9heL2Lz5azYoBpK8onyT6bRq
5/ZAxsWkX3eUlNVLMIa5rWnPd7LVsoLPTGqucb3odh9v+2HNZKwsK2lbnoDFnf/HwN076cuXRSvG
ZcJN50fv3TLm8NG3AAAQAElEQVQdLz2b/n0uX8KwdHCxsDNnJl+VYmazv92z4QOMf+qnpEIR02Gu
f+C2bXrYsnUdd8Wjsmct9srYvzUwvJYxNWTjmvCOb5lhteD7mFUOxMXknXElhJnrh2s3splUmZYb
61Bt5oZSc+O++OickGEoE1GDMKqebej37NqctKQtZ81mLfIP3RQh/GTNoRpCeP5Ijmi761xndm5K
nbIoDKsZflZY6d4zV683boky3RjpS82N/f54DaGo1KNtZYlpXprq05XvVmSkJe24YDlzru+6aKa9
wMQGK07aG5Nj6zt/Xvi3otoeB61hTVn2w57gsaKLaCuVCDGOrbO9PZfz67m6vrXJqHr2/kFEyu7w
mEKJaeDqDWrF0/r1vYZe2aBJwrStwdvOKcYCOp4v3LNv41Qva2Z+jhht39BZ5uJTa9r37OP5JdF7
N34c5JC6PkPc86JE52OWq+7Z+GvKqfKdCSsCF0xJ//p8IyYujg9f1j5VyqH9R0L27A2d68RJrRVQ
De2s6C0X4rZsSxa0fXHpyv81HGtrShUqhslt/7hzp3v+WEJwfPNfjrc/+/VQvMf6pOhpflYJRecb
cXOvIA8z4bHVf9lwTnFryV/TM/68K2Elt21ihoXfx056ZUmhKL8Ue3HyqdyIhL3+ypHmUO3L1Jop
u7w/Zst/KtuKltZzCbStYPe9ka5pvRTDNCyeTL2SELxsT0lbYaQJe/xCvJOy/1Op5xK03IV+eefS
v/znmkT1Ke2jJLguCnJj8L9fsiJeMdoVduh4/r34nYGLA+3Oq1ZKQZgas/En5YF6fM9u+8lb2r5l
Q7sPA+2wi1uWrVTd8jg5k68Y91j7T3td+saoQ4q4x+pRxUHxiqwiNrxtCaivIGHn7Fkupsk1lURd
cfL5Gk/v2R+YpyvfNXSYO22sjL8xs1IiIUquVIhkMkbNxZzMa23FVNVnNC2t7eNr4yLWKNcUzxYw
kja7O5RvDVyp3HmO51ezDmx08bL+V3FRt0zCLWb9zd9GdGZVyObTqoD49RD2fFr4u7fFKkfTqY3b
lei6L0hVPEzr1/c6ZtKrariJy3L5bQMiou7Aq/UyhgkH1QQYpm5TTKmCrKQL7b+0RH1hJl/G4rpa
aTr7ICk9y2//PSCqr+RXY0wHFzPlboabewR9H39I1QYszfnxM1uGHttMccdqWWNJuVjPJfTbzcsW
TDVVa09IhVdqZRz3ddHrQ+bytFewFVV3ZdNPWWEuyN7py6EyOWy0GjjLarK1nrgErWP7YquvXqxu
7/DE2Vx7c6roalbH2N+i8iz0E9q2DqLaMjE2cfGG71cv8LQy1F4EjSvYnab1QkV1d2BJSo6llLYX
RlJ+plCAjXXhcnBDaw8eB6s8ff6ZKirD1OF9E2rdxaKa9tt+SyoyLtRTzXl2Zh0nQMVlF2raZlQN
HtX2LZu4TmFidfzC9uAkRPzsK2JMK+GFrLKuk8hq8juW0FLDr5Zg7bdUlypWh8qd76NoSOJmzvNd
2PcuJGdrrTVoXpryXcHFnLY1JUSK4Spk1UV8YdsOLBHWSdpWrSvcnOdpxRBeSC964QqLrKa4rH0h
qPNbKMGVxdP+9WGvo1dUS5LJWmQdX5Jq2COqYugOnMFAjQmOf+JZ/64ziPU09SfJJBL1kxvod1BG
pSp3DtaUsO+jA1nlZzJ+TREI6oUy3H5ReDATV+xnRP3pqJVYXdjyj4M3+gSvE/Iz0o4k/aLYdcp+
jfwLEbbqb7M/2+z7WSRqP6Yn/ZJ0+uoz9wvHTWdFbt/oIslOTcn5qaZaJJaxfT9b6oQpRmPD9Bh0
xR3H1c6YyERiiUzWNjAcrhyAWyjrLDchEXWshTh/y7I1whVhoYtWfbBo1b2yrFO/HEF1kGcqPlpX
sDtN6yWlsuhUjOGw/ueS9V3nKDOh4lTF1yERtzzbIMEZLAZVViduUVsHQiSVUQ07A7Hrt6xaddW3
rIejeet7Xv2eyVok3Qohk8nU51HuRTiuamJLyrOOXgha5+Fr92OtyGW2A6Pu1C8XtSeSlqUp3pXU
d35bijcJifrpMLSaOE59JgLQF402UotY/MJDTnQrHtZRPG1fH/ZaIslot+0IZb4Is7bsShd22YEI
4RUNg3BQGSzFYN6Nbbs8wwTtBDLF7kI393GykV3cuH5zW48AbsFZpLbXSGpP71pzehf6nXHynOsb
9PGG782IwAjUAJSWHI8OPh6NKkGePr5+HwfusGVIlkTndP2Jxtk8vylM4fFNn0Xlq44Vlod7x1iY
LRIpRjWjqu2kVAb6v7a3ZcqBMJUjTXYMX6d8t/0JUZcfH4H+0c1R99A8/wXro2yoS0N/6lYP720F
u+t5vapF0hZMIvwxJv5Cl2NeJqkVSmUs9HUwmD38HhAocNHxwEY9YO1ZiXq2DKkyqaTXQS4V88qU
adcOxxk6DF7VhwObqM8+lhe22d3PJe/eXC5VkHzqam+DUAwA9EWjjcRhMnvsi+wPhEzL1/d6XkJA
skiS1Gacrw362Iwt4See13EfYlh7cFmptcrfQPrY6c5jqeLkXGV7QYb+j+jYjxlWzjOtqFj3AeRQ
B+e5Q7vqGbZOy80VQ2B3/JYS4munf6pFfc9uH1qOZeE53cfjJWQE+u1qfxE3sVO0cTBh2zIvlrU4
WU8xY2Q2KvcUnGPL47R/OFHHLxJgC2y5YxnFqlFqGVZOdmwMK+9WNqngfMruOsx66oaxVkw9rLJ7
2XVawe66rVfh1fQSkbudOS7cda7smZ24LLNY6OM1c6pFcvm1rrt8Y0mNGPNx8rSiF11Q/lowuZ5T
2ZjoZEmdVNv4xJhiROKccnGgC8+anVSmClPUa27FxPoTUXchJaPO3W9FuIyFle48qTYasBRtMRb+
MuoQhKA444pk3RQvO3b+AHU2i7R+fa8jkkUSJi39MTZ56rbgvT/apaafzuXfk9Ftpnu5smtjI9AZ
hJ7nMXIJ2bgCO3RBgrPdQz+2lOXuOKQcl0lwoVj04eygD3mFu/hUdM4rMmRix37IdPpqZ9jYuuKM
3ItCCZU1ZXaQLVV0jC98ajJzU1QouyYnNb8EnZZiOwfNNZMJkkqf2Z+IuoocAbHOI3DW8YpkkYnn
4vB189gdP+SEID0xzX/3oqjvRZu2pNWypoasW+GMTvO3xYWkMvmn/PmbQ76NlGzcmy9SDCcZaENt
m5kxZdnu1ZNbrmZlFKFgZdj5hDjoSQov1D8zbJRU2wp2ozjD2PN6EZKs2L15P6xfm/Sze/KxLEWg
sHme07nU1E3oLKcoN3F3rvOWpVHf68UnXyH0zLjojJvsePTG47U5PyYUTl0VGBlRtxdVaRnmc0P8
OOLsbUmFvXQKIY2F6PSTx6qN0eFYVGIhYRG4Ym2gOapbYv1JzD96rNJvJVevJe9QZucpSEJcXy3G
HFz8/K7QhaitWc4fwLHLicpT/0qZvyfw22gi9sese1QTmynO9qyKHRF7ivrpQ4k6bV8fofhrin27
fYi4ZUt2XHg9BvsjWyShPQb1pCwtW7Eq1MNvnU+gYhy3K/nZx7JKNf34y+pO7U3H50XsXoSOaUlp
7o6/RB1S/VyIcuPW7cJXfbwtA72FiS8fi/2+Lni5WdvHlAkkdrbTQjwCjaiyewJ+zs7Vcb+eE0np
ovI6mS131gqvUD2qTFRTmLZj+f7kHnYgojI5Kpq9JmTVzxkbFd2fWYnbjriu8Gp/tzFj25pVWMRn
i3edWqk4XZK8N0m22K/94iN0tm7TX/Dwb5eGJx5TlK3wl/ik90P8VCskqqwWOztMDXT4kKknkwjL
ixPXxMVlPnteX+sKdi+tRPN6oW6mNcHikHV/85210lkxDmhLTWFm+xkGovZoxFLZiojPPt6wYzF6
S1xdx0+uUzSMiauHlodIV60OCds8Ay2yRcBPXhOzI61Sl2ONKD/0WTj21ergjT/6U5VD9X2f6rV8
KtavpNUXsqplXNb5lEL1XxQJPz4q1mhFYNi2GXqYDJ1MDP4VGziiC7F/WVa3bnXoum2+6Lu9J6wX
XEgX9edwplq/vtcQjOMG3lS49Z/3Ji2lJ69c+vX5V9CRBLDnGseNdLUkAF4Ynf0+187KOWgxV3al
rRUPXhcQSeCNg5vMitz2mTUhLEraGJX8ZnT6vj0gksAbh6iMXzAtHgOvJbiFGwCARCCSAAAkApEE
ACARiCQAAIlAJAEASAQiCQBAIhBJAAASgUgCAJAIRBIAgEQgkgAAJAKRBAAgEYgkAACJQCQBAEgE
IgkAQCIQSQAAEoFIAgCQCEQSAIBEIJIAACQCkQQAIBGIJAAAifT/cACuzo4YAODt0O+jOvZ/JMHA
kwCA5wYNNwAAiUAkAQBIBCIJAEAiEEkAABKBSAIAkAhEEgCARCCSAAAkApEEACARiCQAAIlAJAEA
SAQiCQBAIv3/N26lJfA3bv3Gxg7+hhm8XaCWBAAgEYgkAACJQCQBAEgEIgkAQCIQSQAAEoFIAgCQ
CEQSAIBEIJIAACQCkQQAIBGIJAAAiUAkAQBIBCIJAEAiEEkAABKBSAIAkMgrjqSWKzv87Bxt2v85
TP8odP2RyyLle7KapEVuDkuOCGUYabXkbvK0n7+lSKJ48joUGACS6//7JT0H67nrV801wSS1hceT
Eo9Hl9QRSXsCx2KvGyqDZcVzoDJxKgYAeD5kiCScYcV1sDejYpPdpjvZrFnyWdqRQ1dmr7PFXjfM
D9bv+gADADw/svUlse1cLBmYWFgn6f6O6GLStsjQj2Y6oCae/Uy/JZuSrohV7whTV7vZf9TWelJB
baglbnYfxZa2PPsRsurUhI0rF89ydVM0FWcuWr7tTHV7U0t2JdbPfuaqVHHH1MqmmdrCRfyElYvc
7B3tpi9atfNMmXoxn2m4yYRZ3y/9CE1sY+fmOW9F3Nk6aNIBoB0pGm5qZC1isQzVmxio8UN0eUNS
X1YnG+sT6reY3lKWn5GW/vUyMfXANj9zKmeKvydrzW+/FIfYuxupJi5POXoFc1gze6zesx9BiOr4
IgZ3wepADtZYlHnm1E/rP8MYCWuc9XotXUtFwsqlW8tNZn4c8YE1Vpoav+7X+jqC2fPEwqyNIWuO
ynhBK4LsGOLCX5J2hC8TxuzbOJ2JAQA0IFMktdQVpu3ZsquSYExzs0LHbZeKEtXcd+NO37YnPjMC
Fzmt+ig6Obd2lrkllcWd722a/OuRHKGTHwdlmaTkWHopw2nLVLOeenUYDou3O7Q/+WCe3/z9S4J/
SSlZ7OzGwrS7dyEpsZw+P3rvFmWszPJwson45LPMHqeVXP4l7pSE99WBnYHmVOXEzpxlS+L2n1zg
EmwDnU0AaECGSCKKti+YuL3tCc6etjZ67SwOqup0m0x8+VhC4i/nisrrRe31J3Y5qlJhVIxhM8/f
4deY5MzaWYssqaLi5Mx6lku4Pafnz5MJ8pL2Jx7NrSgTS9s/FRdKZBhLe1RIBBeKRVSuMi6VqGw7
Dy4js7anzxCXXKjF3kySoAAAEABJREFU2CEO7PZl6pm6TjHd/VNWSV2gjTlkEgA9I9EZNyqVwWGb
cnrOBVn1L5v+HlVhPtcrZJ4lh8nUw2qTomJKZIQquKjmTn5T6BuPp5fONTXKPZIjMZ0/l2fU44eJ
Lu5YuSYJcwqcGxpkbcJi4JLc2I2/ELLeu3kIGYotBkO9gKiFycB7LK9UJCGobCZVbWIqBzVHxUIJ
oUhRAEBPSHXGTTNZfWFqccv7YRsjA8eqphMRSV2mYLt+6M5amX70PI/zS7HMKmSWLaPHJbWUp/xW
Q5+1Z+06F1VlR1ZarlYhw5nUbn1YMqL9OU5lMFCfVpcec6Lz7S6oOAo7mVjcIsM4bStGtAjEEozO
6jnDAAAKr8vV2zgV/aN2XvFz70J6ibjLFHrv+3qai5O3RSdexezmuY/VlHA4jhajh7fnQkttztna
jlihsgzZDKKuTtweUhLhlZqWtrcZ5lO4LEltUXnHB4vLcitFPX4K1WSsOZMQpOcIZB0flJFbi7Es
bZhQRQJAo9ckkqhMaw9T7MqRxAtimUxcfTb2s6j0um7T6Fn4fcjFxPUiptOCqRrrXHrmznYs8W/7
00tbZDIhPykqcvdVAuuouLAmz3Jhlu6PSTxbc09Uk/1j9Nc/VXZUg4ymBAbZ1ieu35SQW9OC3t0Z
+cXxeg2fgzrRQzwZlXEbYpLPXizMzUravimxxnDm3wLtej+xB8Db63WpJVFtPtzw7YfMwohZEx1m
zd5wceyKiAVm3VpAVM4UdzscM3fxd+BoXhLLfdWmcAdJYrDbtImzliYS7htXOLE6M4n5wYqodVMl
SRELpnku2JhpGLRmGrujSqVnGRy9d62tOH7ZAkfPBV9cMAlbjd7VUGJz3+8PbFvALN4RsSx4WWTc
FZPlMfu2zDODOhIAWgyysvft0wy2FqY5edqG2H51A3CjLvA1gdvEC/bt/UxDR9JrBwbgBq81V2fH
K5W1fZqFbJdKPh/ZvbJKQU1W3N58qsv6QKs3JI8AeAu9EZEkq8+IWvr1VdzaI+jbSC8ONI0AeG29
EZFENQv8MTsQAwC89uAWbgAAEoFIAgCQCEQSAIBEIJIAACQCkQQAIBGIJAAAiUAkAQBIBCIJAEAi
EEkAABKBSAIAkAhEEgCARCCSAAAkApEEACCR/r8TANx1DADw3KCWBAAgEYgkAACJQCQBAEgEIgkA
QCIQSQAAEoFIAgCQCEQSAIBEIJIAACQCkQQAIBGIJAAAiUAkAQBIBCIJAEAiEEkAABKBSAIAkMjA
RhJjyrIjJQWlhftC3qdjL4DlvflcYfK3HoaKJ7hFyKFzlw8EWePYC2JNjfgNFa/93+Xs5CMx4fPf
N8QGQJdVAABo0P/3S1JDt/Nxt0H/pXJnTTc9dPWaBOsXhKi8sgSrb8H6hzB1x/ep9RjDxMEn0G96
4BZbE2xJ5NEaAgMAvHQDGUlM7qypZpiIX4pxbTxmWO+/VtQvmUTUHt2w5CjWX2QtdfyMzGsogU6n
5pdE790ynedpyzxVUw+ZBMDLN4ANN7btbFeOrDQ1IS6zBjOfNquzQYTb/XnfZdSas+poetFdI5NL
M7bNZ7e9grOdVu05VFBYcDnj0A+RfnYMaudyuzfccHOP8B+OnrqsaHz99tuB9Queu5FI1JddqJFh
uB7eWTDruREJp35rW3h8uKdZ+1sMi5kr1v9wIBkVsrTk3Lmj+779mMdSa0tqXAUm76uj5wq6NjzZ
qFlX8tsPfzR94cYoAK+3AYsk3MRu7mQjWW1OanFRan41xnbz4bJ0nJfBWx6zLXQKXnI8dsveFCE7
8NsVTkZUao8fw/aIiNsZaCfjJ23bunF/1j2278Y9UQvawg63RtlX8ts/55rodqjjDDZKDnF1nURZ
RaLbfbwtYbO/taS4beFWgbt3RniqchNncMxMZIJzcds2bdyfUiIz8VsT9ZVPe6ZoWQUx/+ixSqqV
1yzb9ujETd3mORsJ8w6dh6oZeNsNVMMNZ/P8pjBl5UmnaqQiLCu7LDDYxcuenX+6juh91qmB862l
v61f+dnxWsXUx7PKdu7b6NLTtAyLWYu9WIIjy5dF54jR8+Tk1Iq4+FWhHztlbDgnwvoAZ5g6/DFs
44eW985uPXShUfGKmXvI4snUKwnBy/aUKJqcyadypQl7/EK8k7L/U0mIi+PDl7XPnXJo/5GQPXtD
5zpxUmsFhPZVIEozTxYuDp81l5t4IV+kqOa5z38fr05LKamDRAJvuwGqJeGcKbPt9GQlqXnV6GCW
VJw+XyFjOc+aoktthW7jYmHUUpNzpb3KQNSX5FbIevwYNtfNiiq6klUmbnuFEBRn18g4ts7mTMWz
sv8smWj3wd+Pa6l9UG0W7y8pKSjJ+TlupTtLkPRFVHKZYmqcZeXuwJKUHEspbe8Ck5SfKRRgY124
HMVqoAZj0Pfxh85lK0/Y5fz4mS1Dj23GYfS+CkRdfvJ5McvF315R4aLbzfWyodZmHOP3KUMBeCMN
TC0JN/Wcx9Vr4WdcUNYRMGn12fTSj8McfHjKSoT2eak4ajwR4pbOyYgWkVSG9RBKVJzJQP3TYona
e4QEtbrYdBYVHe06VTo6zrjZufj6+QSuW3oxOEpRw6Ky6FSM4bD+55L1XWcoM0ENMNaUsO+jA1nl
ZzJ+TREI6oUy3H5ReDATp+qyCkR90bF8oYeX31STnEwTPw9L2ZUdp8qlGABvvQGJJAbqKLGiYtTJ
637OXqf+xhQvN/MUQTkmI2QyjIp1VplwasdjQkaghEHHtPq7DPSkh74kGSFGy+Ewmei9tqoMlc5h
4phMKpHp2AhSP+N2rgTbs2NuWNhZ/tfnG2UiaQsmEf4YE3+hy5lCmaRWSNCtfZxsZBc3rt98SHW5
AG7BWYTrvgqiqyeTy2cvnzfbATNz5YgL/5VfDY02AAYmktDh6mxDlRTuj0m80nkwM6YEr1vEnTnV
NKm8UlSHooQ7loX6dxuV75nYKRpalcoJpaUXKu/5WDhYtZ+Jx5nW9pZ6PX0SIaosq8MmTnG3Y57L
ULbdGGburubUlgt84XNccEDU5+xPujx1FeqfOnThUPXV9BKRu505Ltx1rqx7XtAxRZ2H6KidMayc
Z6IUbmt66bAKksqMY8Wh6/3XsRlGwpNHc2shkQDABqQvicmd5WKJCbMSf0zJyDzX8e/UT0k5IqqN
j5cNAxNdSckRsWetCFswxZRtNS0kcsMC245KE1GXmXRUwPSLXL/cw4LNnjBzRdRGH2bPnyXmJ+7P
EnJ810Uum+8xzdN7wbrIQBsZ/9D+PGXzsK9n3DCJID0+s07PPnDBFEOiLit2bx7msjbp551f/dlv
vrfX/D9H/PPAgR8+tsAxqeBCsYjKC/qQx8bp5lP8Nm4OmdhZB9JlFQjhebQRGBwWVp2ZUijGAADY
QEQSyxa1zrDq8+klXQ8zou7iqdw6qrn7TCs6Js7fEbEjQ+a8bt/PGT9vmIWlxKbWdfb8SIp3h6+J
u8pcsPPHjNP7N06pQxFzT9ZjBzchOB4ZujKp2tx3487tu7eFOhDpG5et2KE8ZfY8iMbCn5Iut7Bn
LXI3x4myX9cEr0wolFnOWrl2y7aoLYt5eoK85AuKio8oN27drnSZx7aMooxT+0LZV2K/zxV3FlGH
VSBE/N8uiDEZH50l7Kfr2gF47Q2ysvft0wy2FqY5eQUYeGE4e9rG+O2eNVsDVyYLoNkG3kSuzo5X
Kmv7NMuA/o0b6BnOtLCzNbObu2wWqyY5KgvyCIAOEEmvgN6UoO+3zdATVWTsiok9/7xtTADeRBBJ
r4Aobf20tPUYAOAZcAs3AACJQCQBAEgEIgkAQCIQSQAAEoFIAgCQCEQSAIBEIJIAACQCkQQAIBGI
JAAAiUAkAQBIBCIJAEAiEEkAABKBSAIAkAhEEgCARCCSAAAkApEEACARiCQAAIlAJAEASGQAb3SL
Wy1IOLCqbXSzlosbQ1YeKm+78T3j/WUJ+4Jt2t7KW7dgzdE6Xe6JT7ebGzTfloHJ6nN+Scqoee7b
6PfXcnrHmBqRvNefg9YyF0YiAaB3L+ve23rcBT4Wp8qvKQcsM7Sb525D7ftCcKa1j3+gCwPD6rDc
I88fJf21HABAf3tpDTeqjYevnXLAV5w92c/DDHst4HQGQ8eBcgEA/eDl1JJkMoxKNXf3m5KYkybm
TJ3tymp/sXMaumvkgbgP2Rgmyd68ZPmvtYT6K+uXrCp3iutoBmLswL0ZgYpl8Ld8sjSxnMDZvMAV
YUFTLDgsKiaTCAXFSbtiEs/XP1v/6dKc7LqcZGZ4WyOrKGFHuWWQD28sCyvchj6at3F1sJs1UzWT
rEUsrLmYvHeP+vIZVrNXrQjyfN/ESI+KtdRdvpB/+pfEpPP13T+eYRG0ade66YpsFp7dunxDcjU+
Ydai4AXeXBsOWr7knqC25Aq/KDUpqafCA/DGeym1JGFxxhXUYmO6znMyZ1p4zuPpKQ77rBIR1i9w
s9nfH9i7zoerzCMUdAyOtftne/dtmWv6fDUcPfvgjYucx7JUEURhsp0dFHkkaxEphtim6jHH2s74
bOfOVVMNVZ/P9ohIOrAh0MVMkUeK+dkTp/vPtzfs3jZlWCzomkdlMlO/zbu2LHafiPJIJr4nwozM
uR/MC+xhXgDeDi+nliTOPlZsb+tuNMXXz6fC0xYdbnUZx4upK2b0PHlP1QOi/NBC1/wFO/dtVPYB
JS395OvzUsUbuMn86LAPFNUu8W/bVn/xyzWMPXvjng2zOMxZq8Ozr6w52rWrSONyFF3RnZMJz+7Y
+K9zIoYFR3KzXpb0xZKYwgu1EuXHeS6N+n4xl0o1m/Xh5MQL6XUMXugK/7HKCBHmJmzZm1wiMbRz
cTevkyryq2OJuNmCzUHBLmp5hBbHNnWwQsVQ6/zGDa2nTDYn6mUYAG+jlxNJhOjCkQyBe6A5N3QF
V/FCWXpyuTQQ6wc4izdrirKPCp1H+3hD0oeK1xgs5Qt6lm5W9KM1fR9OVnhyY9ShHDF6VF+meM6v
ZrmHRoZYm7FZLDoVb2vBGbEtjKjphK2Xm7lqriMb1+9RzZVRc021pI5I0rMPDFZN1ZFHiEQsRFVF
lmL8242bLavr6kuuXCy5knVaDI028JZ6WWfcJPyjmRV+5pbK3iNZ4fH0MolJ73Pp0u5i0Bltxz3V
iGNm1OU9OkvRO93Y1+NbVlchlHQ8M7RfvStukWUPLSkqFcdwnMFkKJ+11KjPpUlN9i9ZZR2TSSoT
dyXYbQ52YLEdfPwdMEwZ07LL+1f+fVdxP7VrAXidvLQzbtLS1CMlLcqHovzk3NpnGyYymSo6cKoq
iXAmh8XofcEyqUS1LFHWqpluNnaOav+mBSu6yftMRnTOhJs5h85V5lHLxbiVi9zsHR0WJZR2lp4g
JGLVMz0zS46W8orq7in+YxYYvX3VFMOO2UXn9wR7es5atGLV5qRTV2qUW4g6ca6fPRvO9IG30cu7
epsQZCUev1gqqMg+fiSnhsc6BWUAAANbSURBVHgmKQiRQHVsU81duBwcZ9nOXjCl6yFOSEQS1XwM
DttEdcgSdRU55cr5WE7L/+ZlrZgDZ5jxZv454p8x4Z49Htg9LUczvO28oKS28EqliDC08+lyUVWL
oLitn57jv3HzMs/3DRkME/u5QSEeXTrXW8qTvlh/UogpLtEKjYkKmUJXLtt0/uqIEA+m8Gr+6V9j
Plu26VCZcl1wph4kEngrvayGG0I0ZmxflrFd49vCCynZosmoo9po+oZTRRt6mkYqLKpp8WHqYQy3
9T+WrMcwQVLQJzGn/hXvah7mxqKOnbcheV54SwtDT085uSjrVM+f1fNyynoslpiPThc62DNQ4sQd
daqWMMZ2rQsRNVmxe8/YrJ/BQaHkErzbRdVlhJXuv3gos+sKpsYsx5k/rHc20pv8WXQUsTIysYZu
7eIfvMj/s5a6ajFBZZpxlCWX1eSXQXcSeCuR6G/ciJr0LetjfxOoOlrEl3/ZuvFYXbdJytJitvxy
8V7XVp/oQuLyj5ZuOXaxWoTmVeZRS93l3JNxu5JKRD0e2D0vp2eSyqSoTXFnKxQT67E5GD9uc9Ll
LjNKy35d7/fRpqTcmnst7W+I+CVljc8sHk0Z+dn+i4rWGct53c4NC0wfluTmXRbUCAkGx1yRRzIh
/7f9m4JXJpX03i0FwBtokJW9b59msLUwzckrwAAAoDeuzo5XKmv7NAvcCQAAQCIQSQAAEoFIAgCQ
CEQSAIBEIJIAACQCkQQAIBGIJAAAiUAkAQBIBCIJAEAiEEkAABKBSAIAkAhEEgCARCCSAAAk0v/3
S3J1dsQAAG+Hfr8vyIDcwg3uXgLA22Ag6h/QcAMAkAhEEgCARCCSAAAkApEEACARiCQAAIlAJAEA
SAQiCQBAIhBJAAASgUgCAJAIRBIAgEQgkgAAJAKRBAAgEYgkAACJDMidAAYEbhq058A6e2r7c1mL
SCyqq8z4MS4urVKCAQDeBC87koyNmPNmudJpw0T3Gp59l2VkLG19cOxUTsM9cc/zt/ATticUSagM
puFYc669z4zQbU6u9puXb0uvIzAAwOvuZUfS/Fmuk3l2c+bM0TTBiRMnBmHYDwnHenqTwIi6kgv5
GW3xcwjfn7w8elvohxFbBDWhP1VCKAHwuvv/AAAA//8WX1NdAAAABklEQVQDAL3zNpp3PtuPAAAA
AElFTkSuQmCC
```

## File: `reference/README.md`
SHA-256: `9617a1a8d17b2d69fd2b763cae7c14c757a4278e6a792f43f1bdda94ef92e843`

```markdown
# Eight Bars — screenshot references

Headless Chromium 159.0.8154.6 on Linux; device scale 1, en-US, light color scheme.

- `1440x900-hero.png`: desktop opening.
- `1440x900-scene.png`: desktop plate 03 at 62% progress.
- `390x844-demo.png`: mobile activity with its second comparison selected.
```
