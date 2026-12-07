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
SHA-256: `a33822ebbc2f5d5c7347ad48e188cc538d86dd14868d879f993083fb76eef3c4`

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
SHA-256: `7e68050b35ac84e62186e25db34bdc17c5769059371cfa5805df474165409cb0`

```json
{
  "name": "scroll-studies-eight-bars",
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
SHA-256: `edc73e6fe9c998443cd4c2caa627592a03443aa739ec1902340fcca5e9ecd6a8`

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
SHA-256: `51dfb2520caefa9710095c550369b42d4e6f77f24bb9c47bf0406281c425d9f1`

```base64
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
oJhLcoqa/jA5PXnL+Wd27dZD5Xk7+jvIqK22uKCw85qIwvXr8xf88bEH77w5u2iJc9RG/dD0lKHC
vGFP589/WA+VFJuvn5mWELv6zMCNLYe2LXmxxBoRNzNz6rR44zB1zftUqkMRagcuTDacqbnaw5Tl
rklntFgqd2/f24/O3rAxY9WOdHFB5+AmzqEiTC1pcelJYetruo+X6agu3JZnfjgjM3FNrrhA/d3s
SpPa6LJ0MsexVmy7//bK2ClZS8/6IdCzFi5Hh8y5wGIM0ZFn7mqxNhysPzuA8KzRD29//YncWkNS
albm5HExUUGi778RG5Y4OS5KqX6+tPO3hC2mfDWDGDM22bit/PRPzCj7X310424RlT792jlpQ2Mj
pLOHsTiWv/r1NRUiNm1qdmZirDGs+/vEg0bvytqkk9vM3pC/YtnNuTFzFt8y7azS3TT66U1tb9iz
vaQuc6qhtGCX2RF1bvXdvFzqed0AAAAuNgIOABdMsR47/6YMWQpRe4xWy9mDGtgbduUW1j09PivJ
LHzHZt61r7oldejEmLBV++rkmISJaqdbnr3h09ln5lHGjoveXHz6jL3FtHt74UF74aYtJY+++vDt
i26ZuW/FelPvPV6r2Tn+4ul+vlPXDTuW2sa+XaPREyksYUrcQBGS/uQrVU+eedo5XubWvd1/0ETU
V+buMM/JnDqxqFZcFIqttk4RiRHGSFk4ymyP+wAAEABJREFUgxtb3e6ddXURU5WzAg7PSMbslc88
GH+y39xS+PI1P3f/SzQX3uiNprL8HVXWHYWbtlf99ZVbHrhn6q5fbS7vS6uFGzOSooQctXRDztIz
z8aljwlbbzp1mY6trrioMK9G5G0t2PXIspczb7lve+XdO04nFI7DhSV5O5vF1sK80kXvPDJj6fzC
nyzvvLrEk0a3O29OEWJQlHPsm2bFOeZreV6NY4JViAsc/aSuIOeO2wuEqbLaLqLEhbvoOyQAAMD5
CDgAXDh7Q7nZnhlvTIjQbarp7D1KYbEjBwlRW1bTcM5p3rqi/K3m9KzMRN/fnK/rvLBCF5uSGit3
njAv7UpbJEPKjKXZMSd/CPMc9eXPv5A/bWX6gjlxecvLexuRwdFYU2cVo4fFR0VKVV2/HiJHjBhq
EI1FpsP9vBalm4i4jKRBLRXblqz+7GS/WY6aec8dmV3jZZ7VFXeUb88vn5M1J00EiYtBMVflm+zp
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
AAZJREFUAwA9WWEud34JBAAAAABJRU5ErkJggg==
```

## File: `reference/1440x900-scene.png`
SHA-256: `07681774a2e24f6b52862d1da689fb35889dbdeb177a94cd3f312638394c7b3b`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdCVyU1cLH8aPIDDKs
sqgsJUZigZq441JoC5iJZeq1zNK0sreutmlX00qvlrZcvVlWluWS5VZilrQI3VRcUEyEAiXHZFFZ
ZFdmEHnPiAsqswAz6kO/74fbxXnOzLM/zPk/55ynWas2nQQAAAAAAICSNRUAAAAAAAAKR8ABAAAA
AAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAA
xSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEI
OAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4A
AAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAA
AAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAA
ikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIR
cAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwA
AAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAA
AABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAA
FI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj
4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgA
AAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAA
AACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAQAA
AKUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDx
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
AAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAA
ACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACK
R8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFw
AAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAA
AAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAA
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
p+qvbOrlw9Jf9/O1D+5pTg1OzbztB796aWNB25ZvbHr2+MB4Cshe9p09v/ja7SPMObvrsUe/l97a
jML1T+7ZVDTtmiWu/hIHT5gNa4qWFuTnZae6Ozqa62u2vLL/d+8PRJm5D//ixSeK+3Zt3Pi9g5f3
Yta6/+PFn96ddfi5R7+5K+vpXz63YcGo2xn1NPzDN5/Z0RZ9mow7/vG5/7g//8qEZF9nR9vhXdU/
3N58KjV82Rm3Pfzqc08UZ0ZdB7/zja373h+ykv/69K8fWTxtyEraB1fywrUrGYf4unjjlxsrsqPu
2i1rN9a0piZSUObc9Vte+pfyrMuL9PecbW9r3vf69hcPnk6Ov6CLh6WzeuOm7x+8eBLOXfPI//tC
efLAi//lsUOX9yt7cemGDRWrlywqXDB7WvJse8uJvdXVL+4+2TPSxlzZqpbta7/xm9Y5l67Wlp33
fvvNI73DdyHZtuXb8ZkZXb3Xl/U0/NM3n9ne9um3l1Mrn9zzVMnMaFTvbtu09tIHAfjLJ+AAYDJl
zlq96ek34qp1T9vh2truGbllK7/2o/KipY898/jBYVX0opUVZa+f2HdmrJV1dpzqHlYV62tt60tG
E3L26Ft1zb1RYk7uHcWLisq/9qMl+Tn/7bmt9UPjielF5YvidKM7mVm4smjh9pPNqZFXkp1729Jl
i5eunL+0fNHCB595tn78GUfGwnUbf/lseV50tqm29mhyVuGy8o0vxBnQM998+araVKqzo3PYXqdO
t/ZMsHI8Y37Fsvlxpbc/Mb9ixfwX60eosE0rrVhXfLC5fqIxzVX62t872x8N29r2rgtbO9Dd1Xas
ZdbczGjanPl5cd01efbdjr6rvsTErYWPbtm0sTgr6mo7fLy2KZpbtGxxWWX+3J4T46tnplrb3nk3
ulhzHl5QWrLrVM9Eaqv97729u/5cMpGVl7/ojuKiykfi2OXFbz5xaEidPw6JilYXZPb3pKbNiX+Y
vu/98yOuJIpXUlBYVlBU9UhR2TUrGY+8JaV3xKFDTzSzoPSO3JrWtugzFNRed7CmbSAxI6ewuLCo
uPz2LYVFz23+zvaO5EQKiqKcisrC+bWHRolpMgrXbXwjfXqn2hubaw6cmJm/qKx4+d/mR831z+94
f8gGd51qH/Z1DPS0dA67ogtKVhfsPDJ4WiZySyqXjJCJRMnOdzuGbUf8LV+V2Yx2e4k3oLllbnxO
psXHLXd2HJd0d5y6tBF9re9P9A4DwI0k4ABgEmUXr320cn7U9fY/fPulHW0DgxX7R3797PL7/r6i
uv43x3qHLJpbel/5zprdp0etTiSbtj74zGtt42pQMKqek9U/fnX7xQrb9Dv/8clf3l/0wPqSXY1D
qmq35q9eltPf8u/bOso3Listy9/f/M7wQpMdu3/884tbcuuiH2x5emPx4g3rS7Y1HhrvY/lbCx/+
+7j6d6p64+Y46Il3OXvJ2jde/W7ZfVXr3npu+9DiOmof/8bWsXOfT5VdUFqWG7Uf2Hm0eP3q0tKF
M04MO/IX5VdWLnqt/g+no8+hZf9D335zpJWnndr7xtf3vnG5ucHpvVu+/sTw4jJnVTzyYJxu9Dfu
/ObGN4+cuTjxzqq1FT3jq2f2nnztv/331y7+klH4X5/c80hRz7UFjdvp+j2bL7UuSeTf9ZNfPLrm
7nvv2143pGFLxsLS0sLE2ZrttXnrv1ZWnj/3YPNVZZ0+fnkll4Ktu+9dv6PhqQnFSZmz7li5aGZP
07/tiqo2LFpdMGt327nkhAvqa9rx5uMXmv+kw8cn36jKr1h/T8VbQ86xcRQUyylftSa/7rV3Rrge
sxdXPL0pHd7t/cGm7126orMXlz5cmdM+PKCseW7ziG2RLrZb6jnVHuVeiuQyFpYvj4/zu12zb58x
bOH2vVvWPvFpzbhGub2cOvjG1w++cfGXW//qf/xqc9Wcd7Zu3Lz1nc93nwHgBtEHBwCTZ3rhitKi
RNReu7/mYjAx0Br/3BFNKyhfXZCRnjBY4eh/r+Foz+yyypKFmdEUOt/amH4lJHvO7KFt1OcWlKfj
gLq6fbUnurPzK4pnJcZYx5kT27Y3dEdR/Iw6LxGN09zi8orcKHqvrrr+YtWxp+Xt6uN9UXZhZWnO
uFczTnHNsGRhovPw3rrd9Z3T8gvL8jOuXqTnnZr3UnnlqyryoxsofkS/YcX8KGrb9vLOI5fr26lz
R7a/+ezujhv+ID3ZcfJYuqXArLw5Qw5gHAesyJ/Wc2LfgbrDHVHestKFt46xjoHWgzt3tcQ/5Nw+
L2tCX3RizqLVxbP72+p2H6xrTc5eumJRdubnKyh1rqZ6/+H4sM7JXThkj8ZTUHtdU2di0X1352eP
sN7phZVry9Kvt7z57N4rgULPO3XPPr/nyISiut6TNcf78uL8KE40MnPKViyK2uqOdU2k3cuNvL0A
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
BE/AAQAAAARPwAEAAAAET8ABAAAABE/AAQAAAARPwAEAAAAET8ABAAAABE/AAQAAAARPwAEAAAAE
T8ABAAAABE/AAQAAAARPwAEAAACLe+duAAAEIklEQVQET8ABAAAABE/AAQAAAARPwAEAAAAET8AB
AAAABE/AAQAAAARPwAEAAAAET8ABAAAABE/AAQAAAARPwAEAAAAET8ABAAAABE/AAQAAAARPwAEA
AAAET8ABAAAABE/AAQAAAARPwAEAAAAET8ABAAAABE/AAQAAAARPwAEAAAAET8ABAAAABE/AAQAA
AARPwAEAAAAET8ABAAAABE/AAQAAAARPwAEAAAAET8ABAAAABE/AAQAAAARPwAEAAAAET8ABAAAA
BE/AAQAAAARPwAEAAAAET8ABAAAABE/AAQAAAARPwAEAAAAET8ABAAAABE/AAQAAAARPwAEAAAAE
T8ABAAAABE/AAQAAAARPwAEAAAAET8ABAAAABE/AAQAAAARPwAEAAAAET8ABAAAABE/AAQAAAARP
wAEAAAAET8ABAAAABE/AAQAAAARPwAEAAAAET8ABAAAABE/AAQAAAARPwAEAAAAET8ABAAAABE/A
AQAAAARPwAEAAAAET8ABAAAABE/AAQAAAARPwAEAAAAET8ABAAAABE/AAQAAAARPwAEAAAAET8AB
AAAABE/AAQAAAARPwAEAAAAET8ABAAAABE/AAQAAAARPwAEAAAAET8ABAAAABE/AAQAAAARPwAEA
AAAET8ABAAAABE/AAQAAAARPwAEAAAAET8ABAAAABE/AAQAAAARPwAEAAAAET8ABAAAABE/AAQAA
AARPwAEAAAAET8ABAAAABE/AAQAAAARPwAEAAAAET8ABAAAABE/AAQAAAARPwAEAAAAET8ABAAAA
BE/AAQAAAARPwAEAAAAET8ABAAAABE/AAQAAAARPwAEAAAAET8ABAAAABE/AAQAAAARPwAEAAAAE
T8ABAAAABE/AAQAAAARPwAEAAAAET8ABAAAABE/AAQAAAARPwAEAAAAET8ABAAAABE/AAQAAAARP
wAEAAAAET8ABAAAABE/AAQAAAARPwAEAAAAET8ABAAAABE/AAQAAAARPwAEAAAAET8ABAAAABE/A
AQAAAARPwAEAAAAET8ABAAAABE/AAQAAAARPwAEAAAAET8ABAAAABE/AAQAAAARPwAEAAAAET8AB
AAAABE/AAQAAAARPwAEAAAAET8ABAAAABE/AAQAAAARPwAEAAAAET8ABAAAABE/AAQAAAARPwAEA
AAAET8ABAAAABE/AAQAAAARPwAEAAAAET8ABAAAABE/AAQAAAARPwAEAAAAET8ABAAAABE/AAQAA
AARPwAEAAAAET8ABAAAABE/AAQAAAARPwAEAAAAET8ABAAAABE/AAQAAAARPwAEAAAAET8ABAAAA
BE/AAQAAAARPwAEAAAAET8ABAAAABE/AAQAAAARPwAEAAAAET8ABAAAABE/AAQAAAARPwAEAAAAE
7/8DAAD//3U9ckEAAAAGSURBVAMA2S1sf9RZAMgAAAAASUVORK5CYII=
```

## File: `reference/390x844-demo.png`
SHA-256: `b71d3b77a373b8cc9073ab56d60fe7a387514c79a4a14e4d77e8aa984737fa1c`

```base64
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
a+gFpSZ/OVYAAAAASUVORK5CYII=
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
