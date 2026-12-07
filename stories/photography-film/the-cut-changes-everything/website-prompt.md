# The Cut Changes Everything — Website rebuild prompt

**Scroll / Studies · Vol. 06.03 · Photography & Film**

Rebuild this finished editorial site in an empty directory. A face, a door, and a hand tell different stories depending on what comes first.

## Scroll direction

Desktop: a pinned four-plate scene begins at the top of the scroll rail. Each quarter introduces a new plate; the final portion of each interval crossfades to its successor. Scrolling upward reverses the sequence. At widths below 960 px, heights below 680 px, or with reduced motion, the same illustrated steps open in normal document flow. The interactive activity works in both layouts.

1. **Isolate the face** — A held expression has no clear cause by itself.
2. **Cut to the door** — The door becomes a plausible answer to what the character is seeing.
3. **Put the door first** — Now the door is already established before the expression; the face becomes a reaction.
4. **Delay the reveal** — Move the hand earlier and save the door for the last shot. The meaning arrives after the gesture.

## Interactive activity: Change the sequence

Compare three arrangements side by side by switching the strip. The controls expose Surprise, Anticipation, Delayed reveal. Keep the accompanying text readout in sync with the illustration.

## Rebuild and verify

1. Use `python3 tools/rebuild.py stories/photography-film/the-cut-changes-everything/website-prompt.md ./rebuilds/the-cut-changes-everything` from the collection root, or create the files from the fenced blocks below. Copy the text exactly; decode `base64` blocks into raw bytes. Every block carries a SHA-256. No runtime asset download is required.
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
SHA-256: `55f32d8213e305725d1eabcbea8d9faa3e1a55f44bbcf3e35e2eb1150817167c`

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
  --paper: #2c2236;
  --ink: #ffe9e3;
  --accent: #f7b4b3;
  --wash: #483347;
  --mat: #30253a;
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
SHA-256: `8cf3e3f438e2a3c3db8d040eb69426f4d66af3a02a48300d48c205db2d4eb6e1`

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
  "title": "The Cut Changes Everything",
  "deck": "A face, a door, and a hand tell different stories depending on what comes first.",
  "layout": "poster",
  "visual": "Three shots, three meanings",
  "cover": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#30253a\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"translate(39 112)\" opacity=\"1\"><g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"194\" height=\"176\" rx=\"0\" fill=\"#c9ac94\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"97\" cy=\"71\" r=\"37\" fill=\"#71504b\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M31 176Q45 106 97 112Q159 110 163 176Z\" fill=\"#553b4c\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"97\" y=\"211\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">FACE</text></g><g transform=\"translate(264 112)\" opacity=\"1\"><g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"194\" height=\"176\" rx=\"0\" fill=\"#685369\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"54\" y=\"22\" width=\"86\" height=\"154\" rx=\"0\" fill=\"#d29973\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"117\" cy=\"100\" r=\"5\" fill=\"#372937\" stroke=\"none\" stroke-width=\"1\"/></g><text x=\"97\" y=\"211\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">DOOR</text></g><g transform=\"translate(489 112)\" opacity=\"1\"><g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"194\" height=\"176\" rx=\"0\" fill=\"#997583\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M42 124Q48 77 128 71L167 128Z\" fill=\"#f2c98f\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M58 110Q88 83 135 92\" fill=\"none\" stroke=\"#674349\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"97\" y=\"211\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">HAND</text></g><rect x=\"42\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"75\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"108\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"141\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"174\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"207\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"240\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"273\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"306\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"339\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"372\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"405\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"438\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"471\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"504\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"537\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"570\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"603\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"636\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"669\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"42\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"75\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"108\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"141\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"174\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"207\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"240\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"273\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"306\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"339\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"372\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"405\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"438\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"471\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"504\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"537\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"570\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"603\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"636\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"669\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/></g>",
  "frames": [
    {
      "title": "Isolate the face",
      "note": "A held expression has no clear cause by itself.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#30253a\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"translate(39 112)\" opacity=\"1\"><g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"194\" height=\"176\" rx=\"0\" fill=\"#c9ac94\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"97\" cy=\"71\" r=\"37\" fill=\"#71504b\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M31 176Q45 106 97 112Q159 110 163 176Z\" fill=\"#553b4c\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"97\" y=\"211\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">FACE</text></g><g transform=\"translate(264 112)\" opacity=\"1\"><g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"194\" height=\"176\" rx=\"0\" fill=\"#c9ac94\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"97\" cy=\"71\" r=\"37\" fill=\"#71504b\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M31 176Q45 106 97 112Q159 110 163 176Z\" fill=\"#553b4c\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"97\" y=\"211\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">FACE</text></g><g transform=\"translate(489 112)\" opacity=\"1\"><g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"194\" height=\"176\" rx=\"0\" fill=\"#c9ac94\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"97\" cy=\"71\" r=\"37\" fill=\"#71504b\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M31 176Q45 106 97 112Q159 110 163 176Z\" fill=\"#553b4c\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"97\" y=\"211\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">FACE</text></g><rect x=\"42\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"75\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"108\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"141\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"174\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"207\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"240\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"273\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"306\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"339\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"372\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"405\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"438\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"471\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"504\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"537\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"570\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"603\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"636\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"669\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"42\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"75\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"108\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"141\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"174\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"207\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"240\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"273\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"306\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"339\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"372\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"405\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"438\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"471\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"504\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"537\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"570\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"603\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"636\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"669\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/></g>"
    },
    {
      "title": "Cut to the door",
      "note": "The door becomes a plausible answer to what the character is seeing.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#30253a\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"translate(39 112)\" opacity=\"1\"><g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"194\" height=\"176\" rx=\"0\" fill=\"#c9ac94\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"97\" cy=\"71\" r=\"37\" fill=\"#71504b\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M31 176Q45 106 97 112Q159 110 163 176Z\" fill=\"#553b4c\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"97\" y=\"211\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">FACE</text></g><g transform=\"translate(264 112)\" opacity=\"1\"><g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"194\" height=\"176\" rx=\"0\" fill=\"#685369\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"54\" y=\"22\" width=\"86\" height=\"154\" rx=\"0\" fill=\"#d29973\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"117\" cy=\"100\" r=\"5\" fill=\"#372937\" stroke=\"none\" stroke-width=\"1\"/></g><text x=\"97\" y=\"211\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">DOOR</text></g><g transform=\"translate(489 112)\" opacity=\"1\"><g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"194\" height=\"176\" rx=\"0\" fill=\"#997583\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M42 124Q48 77 128 71L167 128Z\" fill=\"#f2c98f\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M58 110Q88 83 135 92\" fill=\"none\" stroke=\"#674349\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"97\" y=\"211\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">HAND</text></g><rect x=\"42\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"75\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"108\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"141\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"174\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"207\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"240\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"273\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"306\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"339\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"372\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"405\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"438\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"471\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"504\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"537\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"570\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"603\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"636\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"669\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"42\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"75\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"108\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"141\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"174\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"207\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"240\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"273\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"306\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"339\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"372\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"405\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"438\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"471\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"504\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"537\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"570\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"603\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"636\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"669\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/></g>"
    },
    {
      "title": "Put the door first",
      "note": "Now the door is already established before the expression; the face becomes a reaction.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#30253a\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"translate(39 112)\" opacity=\"1\"><g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"194\" height=\"176\" rx=\"0\" fill=\"#685369\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"54\" y=\"22\" width=\"86\" height=\"154\" rx=\"0\" fill=\"#d29973\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"117\" cy=\"100\" r=\"5\" fill=\"#372937\" stroke=\"none\" stroke-width=\"1\"/></g><text x=\"97\" y=\"211\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">DOOR</text></g><g transform=\"translate(264 112)\" opacity=\"1\"><g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"194\" height=\"176\" rx=\"0\" fill=\"#c9ac94\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"97\" cy=\"71\" r=\"37\" fill=\"#71504b\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M31 176Q45 106 97 112Q159 110 163 176Z\" fill=\"#553b4c\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"97\" y=\"211\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">FACE</text></g><g transform=\"translate(489 112)\" opacity=\"1\"><g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"194\" height=\"176\" rx=\"0\" fill=\"#997583\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M42 124Q48 77 128 71L167 128Z\" fill=\"#f2c98f\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M58 110Q88 83 135 92\" fill=\"none\" stroke=\"#674349\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"97\" y=\"211\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">HAND</text></g><rect x=\"42\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"75\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"108\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"141\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"174\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"207\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"240\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"273\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"306\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"339\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"372\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"405\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"438\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"471\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"504\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"537\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"570\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"603\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"636\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"669\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"42\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"75\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"108\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"141\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"174\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"207\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"240\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"273\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"306\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"339\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"372\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"405\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"438\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"471\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"504\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"537\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"570\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"603\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"636\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"669\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/></g>"
    },
    {
      "title": "Delay the reveal",
      "note": "Move the hand earlier and save the door for the last shot. The meaning arrives after the gesture.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#30253a\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"translate(39 112)\" opacity=\"1\"><g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"194\" height=\"176\" rx=\"0\" fill=\"#c9ac94\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"97\" cy=\"71\" r=\"37\" fill=\"#71504b\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M31 176Q45 106 97 112Q159 110 163 176Z\" fill=\"#553b4c\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"97\" y=\"211\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">FACE</text></g><g transform=\"translate(264 112)\" opacity=\"1\"><g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"194\" height=\"176\" rx=\"0\" fill=\"#997583\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M42 124Q48 77 128 71L167 128Z\" fill=\"#f2c98f\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M58 110Q88 83 135 92\" fill=\"none\" stroke=\"#674349\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"97\" y=\"211\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">HAND</text></g><g transform=\"translate(489 112)\" opacity=\"1\"><g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"194\" height=\"176\" rx=\"0\" fill=\"#685369\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"54\" y=\"22\" width=\"86\" height=\"154\" rx=\"0\" fill=\"#d29973\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"117\" cy=\"100\" r=\"5\" fill=\"#372937\" stroke=\"none\" stroke-width=\"1\"/></g><text x=\"97\" y=\"211\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">DOOR</text></g><rect x=\"42\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"75\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"108\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"141\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"174\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"207\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"240\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"273\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"306\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"339\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"372\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"405\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"438\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"471\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"504\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"537\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"570\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"603\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"636\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"669\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"42\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"75\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"108\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"141\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"174\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"207\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"240\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"273\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"306\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"339\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"372\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"405\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"438\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"471\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"504\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"537\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"570\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"603\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"636\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"669\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/></g>"
    }
  ],
  "demoTitle": "Change the sequence",
  "demoIntro": "Compare three arrangements side by side by switching the strip.",
  "control": "Cut order",
  "options": [
    {
      "title": "Surprise",
      "note": "Face → door → hand. The door answers the opening reaction.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#30253a\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"translate(39 112)\" opacity=\"1\"><g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"194\" height=\"176\" rx=\"0\" fill=\"#c9ac94\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"97\" cy=\"71\" r=\"37\" fill=\"#71504b\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M31 176Q45 106 97 112Q159 110 163 176Z\" fill=\"#553b4c\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"97\" y=\"211\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">FACE</text></g><g transform=\"translate(264 112)\" opacity=\"1\"><g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"194\" height=\"176\" rx=\"0\" fill=\"#685369\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"54\" y=\"22\" width=\"86\" height=\"154\" rx=\"0\" fill=\"#d29973\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"117\" cy=\"100\" r=\"5\" fill=\"#372937\" stroke=\"none\" stroke-width=\"1\"/></g><text x=\"97\" y=\"211\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">DOOR</text></g><g transform=\"translate(489 112)\" opacity=\"1\"><g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"194\" height=\"176\" rx=\"0\" fill=\"#997583\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M42 124Q48 77 128 71L167 128Z\" fill=\"#f2c98f\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M58 110Q88 83 135 92\" fill=\"none\" stroke=\"#674349\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"97\" y=\"211\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">HAND</text></g><rect x=\"42\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"75\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"108\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"141\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"174\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"207\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"240\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"273\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"306\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"339\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"372\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"405\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"438\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"471\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"504\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"537\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"570\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"603\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"636\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"669\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"42\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"75\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"108\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"141\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"174\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"207\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"240\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"273\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"306\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"339\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"372\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"405\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"438\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"471\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"504\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"537\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"570\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"603\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"636\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"669\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/></g>"
    },
    {
      "title": "Anticipation",
      "note": "Door → face → hand. The viewer knows the setting first.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#30253a\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"translate(39 112)\" opacity=\"1\"><g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"194\" height=\"176\" rx=\"0\" fill=\"#685369\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"54\" y=\"22\" width=\"86\" height=\"154\" rx=\"0\" fill=\"#d29973\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"117\" cy=\"100\" r=\"5\" fill=\"#372937\" stroke=\"none\" stroke-width=\"1\"/></g><text x=\"97\" y=\"211\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">DOOR</text></g><g transform=\"translate(264 112)\" opacity=\"1\"><g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"194\" height=\"176\" rx=\"0\" fill=\"#c9ac94\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"97\" cy=\"71\" r=\"37\" fill=\"#71504b\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M31 176Q45 106 97 112Q159 110 163 176Z\" fill=\"#553b4c\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"97\" y=\"211\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">FACE</text></g><g transform=\"translate(489 112)\" opacity=\"1\"><g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"194\" height=\"176\" rx=\"0\" fill=\"#997583\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M42 124Q48 77 128 71L167 128Z\" fill=\"#f2c98f\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M58 110Q88 83 135 92\" fill=\"none\" stroke=\"#674349\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"97\" y=\"211\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">HAND</text></g><rect x=\"42\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"75\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"108\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"141\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"174\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"207\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"240\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"273\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"306\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"339\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"372\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"405\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"438\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"471\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"504\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"537\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"570\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"603\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"636\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"669\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"42\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"75\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"108\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"141\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"174\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"207\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"240\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"273\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"306\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"339\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"372\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"405\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"438\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"471\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"504\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"537\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"570\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"603\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"636\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"669\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/></g>"
    },
    {
      "title": "Delayed reveal",
      "note": "Face → hand → door. The setting arrives last.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#30253a\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"translate(39 112)\" opacity=\"1\"><g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"194\" height=\"176\" rx=\"0\" fill=\"#c9ac94\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"97\" cy=\"71\" r=\"37\" fill=\"#71504b\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M31 176Q45 106 97 112Q159 110 163 176Z\" fill=\"#553b4c\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"97\" y=\"211\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">FACE</text></g><g transform=\"translate(264 112)\" opacity=\"1\"><g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"194\" height=\"176\" rx=\"0\" fill=\"#997583\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M42 124Q48 77 128 71L167 128Z\" fill=\"#f2c98f\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M58 110Q88 83 135 92\" fill=\"none\" stroke=\"#674349\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"97\" y=\"211\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">HAND</text></g><g transform=\"translate(489 112)\" opacity=\"1\"><g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"194\" height=\"176\" rx=\"0\" fill=\"#685369\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"54\" y=\"22\" width=\"86\" height=\"154\" rx=\"0\" fill=\"#d29973\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"117\" cy=\"100\" r=\"5\" fill=\"#372937\" stroke=\"none\" stroke-width=\"1\"/></g><text x=\"97\" y=\"211\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"middle\">DOOR</text></g><rect x=\"42\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"75\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"108\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"141\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"174\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"207\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"240\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"273\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"306\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"339\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"372\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"405\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"438\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"471\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"504\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"537\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"570\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"603\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"636\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"669\" y=\"76\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"42\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"75\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"108\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"141\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"174\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"207\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"240\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"273\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"306\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"339\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"372\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"405\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"438\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"471\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"504\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"537\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"570\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"603\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"636\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"669\" y=\"353\" width=\"17\" height=\"8\" rx=\"2\" fill=\"#9f8199\" stroke=\"none\" stroke-width=\"1\"/></g>"
    }
  ],
  "sources": [],
  "method": "The plates are original illustrations made for this edition.",
  "audio": null,
  "table": null,
  "lab": null,
  "category": "Photography & Film",
  "volume": "06",
  "issue": "03"
};
```

## File: `tests/behavior.json`
SHA-256: `9520ee5c26bc42e620287989119889a929461f5597484365fd9a394275b661d2`

```json
{
  "frames": [
    "Isolate the face",
    "Cut to the door",
    "Put the door first",
    "Delay the reveal"
  ],
  "options": [
    "Surprise",
    "Anticipation",
    "Delayed reveal"
  ]
}
```

## File: `index.html`
SHA-256: `8cadc037e1f6362e271ab9806b094ca7af17fd525bf837d0631eba4ebbe1cac5`

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#2c2236" />
  <meta name="description" content="A face, a door, and a hand tell different stories depending on what comes first." />
  <title>The Cut Changes Everything — Scroll / Studies</title>
</head>
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>
</html>
```

## File: `package.json`
SHA-256: `b9d142ff183c9269a3f8619e90aecfe9e0d5667b2313bc6aaac9c62d88f738d2`

```json
{
  "name": "scroll-studies-the-cut-changes-everything",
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
SHA-256: `c899be6adb6cf3aa287b2f7809bc19ccbc446a3475c550be0dae738664666e29`

```json
{
  "name": "scroll-studies-the-cut-changes-everything",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "scroll-studies-the-cut-changes-everything",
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
SHA-256: `20ff76b0e0dabcdc5d5bc5c688dc4d7e229ab62d8f635545a8665b676b0058aa`

```base64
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
Ze3f+R1DX/GTz78/clKh0o+K8J8zZb6fb0PXXr5y7e35y4kCOhnqH//zR4b5Djm5+aOnvK+Kmppj
vQd9teL95y8vKro3ctL8FziCo4Y133LXT18yHBna5/F7/3PBTSFpQUH/e4/hi/4/t3PHTwto1Iu1
Omgxc6W38W8GNHPxjoO/hXZVoPvnMy2gaQVNr15gmss9ZNw7Cg5B2rLuc5fnJvPTV3mg99ukBb0+
fthnH7/L0OBa+q3ZCz6naQhpKWw26/ct3zB8uB2N+Ovjz0JJY3TsqBNzgmkumPvIt+7dU9r5lJ/W
rWA4hU4z3O837ma4+buzJ7/3zlSGBlXSKreRb1cyrrvcKD99v7y/cx+GBktWfHfiVFPKMKvj36le
1t32bF/F3Oabtdt2hx0lyjBp3FC5a3xQ8Zeu0j8BRDHDBw9Y8+WHDA1OnI5dsvw7ogJffOI/cdyQ
5y8/fzFpXkDw85c//8sSG3fl3UVBRNmWL53LsJRb2P6TQat/IgDQCBqmoxbtXe5CEjdPWxQhfElK
SujYLP1x5Qx+8fHAj5ZGt71gtO1DDQ5QPnq2n3nFDVMTozkzfIgK+E2fUO/lf+w/8cLTDSpdkLni
q40PHz5sqIGeHmfT2v+91qUlCuDXGDvSk/k05up1vzY2isq4JafQ7MSxg0kzvDl5VFdln9yuo7KC
qVepp6tocYTO9RXSyxepan5WQ/48eGrPfqZJKLSzt2HNJyxWy63EvnzJXIYuMT3+a+SVrVF352Iv
MzfQYGnQXjFREnPTzsqqcNk20FDv9Nk45jbz3n7dQF856268O2syUbaIyPPCf3IYGowYMsBOSQvT
1mZsbDh6hPvzl//3338//hxGFOPSr7e+vjJHGNQw5DJVTrl6XbUruAGAGtLgGD+76hBLz23GdF/6
2SmMP5iKdEMtIeAAlfjx5z1385lqUr71xjil19ScNX1Ct6719HtLS8W/7D5IWodjEX/RyIChQSdD
g59ClxtyW6LgKP36+9nH8xga7D905mxMoydTxMpbXnHS2KEdm7qaQ+9eVu/PfYOoWIGIaUqOocJv
XZN6A478lg44qODVPzPPjXe07/X9N4EtU6MhcOGs8aO9GrqWdpNWrtqs+KwoNXX9xt+FIjnPcbrv
KGUt7Pre3KksVhursNhcwat+Zq5JSXvga7/+iDRbwPzpNBQgKvDl6p8fPGgwMae/zh8vmk2U7YuP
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
gWXdW5uOmOxDbppZ8/aG0+fp1k3PL5j+vHQn/urfrfj52LObJ5i//OuiX2yxtv1wcuO9Cze67gxf
suLVM32NHfbSnc//650Ve0qsrr4R79GgAAAQAElEQVQzNzz+6Pxxxm9W2iq/Xrn0heUHc066Ot1E
JY2Yd+sdD55+Yh2wle758I2P3tmel3uyXoSEpw4fkT52/LxrMkfmvdjJ07h2pMHVc+eFl1auP1hi
qRXSVsljptx13y1Xj2jrwnOmK03CLY9dYVuzcu2ecmvSxT8bkf3sZ+VCxFz/j788MbG1pDXvmXt+
+VaxEJEz//bGw/M6GuHaoA82Sm/+8mce0D/2t/vGRgsAHqIFh095Z+W6rgtcffm883tw1Nc39FTo
8J//ruq6wMUXTRVec92iSzpcvmnrbl8adeKTzzZ33VTn4rlTB8UPvPyy2e2Wm0rLNnzVw2Og1DU0
dLFWq9UIt50/+G6PjL+Lfq6hofGzDdu7LnPTtfNFj7r1xoUCAPyGPq5t1ihH9msvPvbMW6+t3Lw5
r9KdhgY2S+H61nRDHxnT2pGlynRk71tPPfHoysJzN5fOzF/888dHTLWiR5W888Tzr+8osdpdD537
+T8feGHH6eDEduKdJx65829bslvTDSkasBQfXPHUI3e+cKCmw99k2fPkfU89+cFeKd2QXku8qMvd
s3PFmyu3lDq6eHjz9teXfO/FFTta0w1JbVXRjk8f/94vn9le2e55vvXUP1fsaUuRAoYtnJXqulO+
fuWBtmdbc2Tz5mLXnfg5mRkdz9+lT7niR6/8fm689E6++dQDLx2gHQfgMVpw+JSTpywbvtqZOXtK
ZwXSxgxPE8PbLfzksy3SOYboCRs3f51XUNzFSBwzpo6XTlkLjh4XPS02Nlq6Knv+cina+O87Fzq8
SH/zwZoN3799cRcFnnvq4YiI9tcwerz5hqShsasDJJ3W3W+YKZPSzh98V/K3l5d5Y29Bv/K/99Ze
fe40T+0MSUlccsMVy95ZI3qClIQSnAHwK6HDL7trzhbXGBy1R9Z+cOT0nHkhCZm33vHEjROiDSl3
vfG/eSufWvzn1jE4Hnju9TOtPKxj7nv+uZQxKdGun+0l29964Odrcu31W5ZvyLkk5dvGFK6VMZkP
/OChSxNsxWWG4WMfufmtJfe0jcHx0IpnZiV09KyiL3p466eZv7/tqdbBL+a+/K8fzzp98l92Zgpx
e+zMx5+8ZXLtp4/9fGW2XVg2bcy2TJ0XJUo+X/pCa6eb5KsffeXBqQnixAdP/ebxz6tyl7/4wrS/
PDGt/SCpNaUHc6RHEbqMR5975ZrWV2ct23ewRCTpoqM6eRrWA8+8sKbIdS8o496Hn7gioWTN/z36
8l6rFGe8sHLBq3ee8/Ijx9z56B23jtUVHnGkjNLdMOGjJ/c4LNs/3Vw64eo4R+6mva2/J2HeFSM6
H2JDn3LpD14X4odPbHRlHOKxl+8bG2qrzDlSIqJGjIzz/kirgK+gBYevefdD2Sexb7/v+eyw51va
5WQl0iX9R3/yPeEF99x2rVbXwen09q/3ZR+80OFF+psVH3za3NzcRYExo4a1W+KwOzzYN7pVV9dV
Cw73h1xJiIvpcHnpyXIBX3cop+Dzjd004vjB7YsjI8JET/jhHdcLAPArhkFX//651x+YmR551sLa
kg0v//X3n5/o6kqFcVB6nOPrla8/9viTd9z9ywde2mtq66tSWlJ4bmONqMvveOKmCSlRA0ZOHJti
FD0kKPO+W24YOyBlwmVXjdG1PufKEotd2Mq2rDnY1qnEsv2dB+756eJ7nn9td9tUgOXZu0vOf0WG
qIToEOn/jqw3lj75gqsNy9elImXChNYBVjtWc2TL+tZmF2LMNT+/0fXSZt14y11jWpcU7/zwyNkz
DwbNvO9HD12UEh01aPK0lGjjoHk3TnGFJLUHV3xZUmMp/OTLElep4XOvGt719DT6hEt/8MrTlyW7
2nE888AbeSXFW568/zc/W15UIwC4i4DD12zasstUWuZ++b37c3PyCkXP+Wjdpm1f7+uiwIypEzJn
TxY9atzYEdeeN3Jqmxf/uVz4nJOnLJu27pK1yRebdlZUVouedqqsq84yEeHujgUeF9txwFEiZ2eG
cj3151crK7s6fouICH3+T4+IC/bgvbfExtK1GYD/MURMvunhZWvey/rouZcfW3LVmLYrEPVb1uw1
dZ5wuPpoXPvLR/+25sPP92YdLMo9UnJ6rArpuonNfnbJhOEJPRZrfCsiIa41ETCItmHypcc1ux62
zlp7umuJ9aT0rFy3oopvlljqOgg44mY++ODMZCnNOLn3w+UrX/jz83d+796Zl/30md2VnT223VrX
9mKNUQOi2xq0GMLjo9retzqr9eyXH5GSdE5yET3xsu+4WjM7sj/YkLV7w5a2xiOXT0npfvQnfcJF
P1j6/BWp+vqsl5989M2DNXYBQBYCDh8kqyfCSi8M+fnz37zQ9VQdD//otlDjBU+x/o3g4KCnf/tg
h803tvli8402cptjvLX8I+EFuflFXayNdDvgiB3YQZ9Uh91xKPeogB+wVFY99+J/ui4zcdzo3/zi
h+IC3Hz95Xfddo0AAH9jqzsTIRuiUmZdce3jj96Y3tp2wV5R1ukptK1s/Ruf5rruxSx47E9rP31v
/6d/uqXjXsg6vYcDN+u6XqvvuECwMaRtecKdr76xf9t7Z9/WPT6ho4MP/cgrHl796b9WvfrYnx+4
bObw1sm57EUfLj9o7uRp6I3BbZGN1VJmbotMbFUmS/3pJ2DUd/U8jSOuunq4q0Txp8+8tMUk3QkZ
c9VFA9x8k6Kn3fnKM66MI/vznUUCgDwEHD5IOvWVzgzdKVljrf1o3SbR06QrsT//zfNNTZ32oUge
HP/yXx8LDOiBWQykX/Lis78clDDw/FUN9Y1/fmGp8FGbtuwqPl7qZuG8guILnwa4Q4dzC5scnU6k
Eh8Xo9G4Nc7o9Ixx5y88mFNgd29Phg9Y9fFGaa/uusziqy79/a/v6zDN7Nbll83+5cN3nfmxsdH+
5vLVXZT3oYGJAfi7mj2vX3/FT+54/PU31+zYvPvA19s3v/WSa0gLiT4yIdp1Iq43hgS3HpY5zMXl
3zTT+KaVhj48fXhyglGYD2443WujWyExbQmAtbTIbO28mF5KClrvVJSbLG63VTCEp09Lbr1XsuKl
lZvbNrSW7fvyo2ce/+ubeXUdbGI58OZLH20uDU4ZO+E7N/3glWfuyHT1WBE2S5XV1vHTCE0af7pH
z8GVzyzfU2gp27z8rdcOti6JHDErqZvOJiMvWjiztVOM6aTrSCZqWuYsd8fRqNv3xjMPvLTXyrAb
gEcYZNQHVVRWf/HljgWXzuq25OpPNnnpBHL3vsMvvbr8J/fe3FmB9LEj/t+ff/mDh57seiyJrun1
upf++lhnE9M+9ZdX8316fMoPPlr/wL1L3Cq5eoPwDunjk3KWzoZsNBgMaWOG783O6fqXzL94Roe9
BvZ0tyF8zJPP/t+KMX8JD++qmfM1Cy9OGZzw0K+eM1sqhXsGxEQ+dP+t7QYhfv6lN/VdBiUq5jgG
4ENsFSVZn0u3c0dr1iffcPeUhNZgw5g0JkW/U0o9TB88lfmBtGrM4/95dPKcZP3BI3b7kT/f85N3
4oTl2+yjG4aolJFxIktKQ46svOWyla7RNH7/979fGnFeufDJw2NeP1Iu7Aef/N53nzw9m+yA7n69
fuQ1dz64/ckX9tRb96y8d+FHxkidtaKtbUXCLTd2tIW9fP3ypVlvLjXGJsQbhbW4pG0wkZSJI6Jc
L7/DpzHhvvtmZj+1xSTqs15+atHLZ35XzIL7bpgZ1d1zjJtwwyUxGz5oG0osfNYVY9zuHmm3FOdl
H6n65seEyRNi3G0QC4CA48F7l9x927WiF4UEBwrve+udNd0GHE6n8613vNJtoc2rb7w3MjX5snkz
OiswdXLa/157+sk//3P/oSNCvlGpQ5789f2pw5M7XLvyoy+kC8LCp72zct0P71wshQhdF6uvb3h3
1WfCa3buPtDFnBSXZk7rNuC48Zr5nf1mAX9y8pTlRz/74yvPP9718LTj00cuX/rMq/95/9P127oe
WUaKNm66dv6SG64ICjrni3fztj3/XfHx7TcvEgDgB0LHLHzigYj1ew7s232kqHVwUH1kTMrwCbfc
fcPVY0+HDoYRmY8/WvLMS59mVZzZTj/yxoefrV360po9uRXlRZbkqx690bjyxbfcOWozjrj3se+b
//zW2iP1XZaLmHzfjx6s/edLm0rkjTVhHHHXS39PX/nWS8v35hZXWSscQh+eOmHM5Itm3tBh24qQ
hHmXjLEfqTJbynKPSNf2dFFjplx148Jb57RNa9Lh09CnXPHwiuETXnhp5fqDrTPFhoQnj5ly1323
XD3CnX7WwZOvuSz1g2WuPj5JM68aEyHcFTHv8df2Py4AeEY1dsgUoVgzp42//+6buiggXT0WSvDv
ZR/+5cU3RI96762/djFdq2R7VvY9P/6d8LJfPHTXkhsu77rMsnc+fvr514TbIiJCpVjqtpuu7KzA
1h17fvDgU52tTUqM+9NvHuhwlVqtOn/+kbMdPJzvdHbVcj0vv/i3T78sesuffvtAh5Pjnk3Kep74
w0vCa6TdTNrZOltbWVlz949/m1fQaZNW6aPssB3KCVNZZSfnrh5/TKWnyn/66790uMmV35n73esW
dLgqaXBcqDFEdEI6Jy83V3S4quiYKXlwfGcbDhsyODCw03BK2tZqretwVVl5hV6vCw8z9uyv/fHP
nrZUVp2/fEhK4lO/vr/DTaKjwjsbHVZSW1tfWFzS4aqDOQV/eO7VzjacMG7UP577pTHErWF69uw7
nLX30ImSU8dNp3KPFKlUIjIiPCLMGDswev7F0+fNmXr+JtLndd1tP5X2TCng+OmPO53UaWfW/rt+
/FsBAP3S/m3vCfRvNXnv33vPsmy7SL33uWW3pfRAx2y3pU2/TgD+StktOCLCQpUSYfS+Dz9a/7MH
7uiiwMrV64X3SclF6cmyR35yexdlpATkqsvnbtyS9clnm7vuhD9x3KjLL5t15YKL2l2PPduW7Xt/
+NBTXfySwMAAj3ebrs+rRWuXDdGL3n73k24Djv+u+ER4kxRe7N2fOz4ttcO1Uhr11j//+PQLr79/
3nC2YWEhz/7+oelTxne44Qdr1v/onq7iyy509jGFhnaaUwyIifBsr4gdGNXhCKkSu8Ph8Z7WRTIi
ncxLEUZUZLjo0V+rM3T85yAo0ODZqwgJCepsw4aGxi42lDKL+x/508t/+VVwcPfTDEtpiHQTbjOV
lt3/yB+7nrEFAIALUfLl64+9trfwSIlryP3IKXdd2qvpBuDnGIPDZ6348PP777mpsyCgrNwipQmi
V/znf6tPlVc89dj9XXSmkM6FpBN16SY9sWPHT9bVN1jr6quraw0GXVhoSHioMSoyTLqS3N1Dudpu
dJ1u+Jh9B/IO5RSMHjm0iwI9Ow1wh/7xz7df/X+/6WxtYFDA7351309/dOtx6TJ7yamamlrpNDs+
LmZQQmxnm3y2YduXm7M8DjigdFLGccv3wHy+3AAAEABJREFUf/X0bx/srA+ax7/2wV8+6435kgEA
+IbdXlGUfaS1t0vk+Aef/P534gSAXkPA4bOka6Sfrt929cJ5Ha5d/cmmll6cJGDt51vyCo795Ac3
X3xRN12iBsRESTfhkf+u+PhPf5XR1cU3fLBmQxcBxwcf9UY7ne1Z2e+8v+6Ga+d3USY01DhGunXX
BEa4ZmY5+svf/T0lKUHAj+UfPX7jHY/+4I7Fd916tV7fA0PJf7hmw2/+9HIvt7ECAPgffco1v9/F
pORAH2GaWF+2bMXHHS6XDvHfft+73RbOd7Tw+IO/eOb2ex/LPVIketqBQ/k33fmoH6YbkvdWfV5j
re1wlbR81ScbRa948tl/bt62R1ywrN0Hf/SzP9ls8sYag0+Svqle+tfyJff8Ki+/SFyA+vqGv7z4
xmNPvdg+3WCiFAAAAN9CCw5flpNX+OI//xcW1n7cgdJSy8lTFtEXdu09vPi2n169MPPeO2+Ij+t2
GrBuSKcrO7Ky335v3Yavvhb+ym53rP1sS4etJ7w3DXCH7n34qZ89cHsXg792TYpjXnnt3TeXrxbA
WaTvscW3PZI5e/Lll82eM31iYFCA+9tK0efqtV9KMV9tbQfD+AcFdvWrGknZAAAAlEbZs6hAuTQa
zfQp6XNmTJo2Od2DzgjS6conn29+c/mawqITwu8NSUn8YNnzqnMvRzudzmtuefho4XHRu9LHjLh9
yaLMWZO1Onfz07Jyy4oPPnvrnTUdnoUCZwQHB33nkpnzL5kxKG5ARHjo+aOQNjTYqmtqq6prsg/m
vfvh54dzj3bx2x75yfe+991OZ4qVkpFf/e7vAgD6JWZRQReYRQX+jBYc6BvNzc2bt+1p69SQlBh3
2bwZiQkDw8JCwsOMYUajdCc6yjVhuHRVXzpjaWi01dXVmy1VhcdMR4tO5Bcc23/InUnY/UWHDe2/
3nWw99MNiXRi+fCvnkscFHvxnCljRg0bOSKl3cwd0mcqBRm19Q0lplP7D+Tv2ndo977DAnCD9D3w
7oefSbczS0YMTRowINJms7u+HzqZlbYzgQFdjWpfU10rAAAAoCgEHOh7xcdLX/0PFyI8d/1Vl6nO
Czne/+gL0XeOnzj57/+uEoCX5RUUSzfhkZCgrqahramtEwAAAFAUAg5A2TQazXcumdluYW9OAwwo
VHBwYBdrq2usAgAAAIpCwAEo2+WXzoqMDGu3cNUnX/bmNMCAEg2IiexibVUVAQcAAIDCEHAAyrbo
irntljQ3Ny9/f60A0DmNRjMkuavhjY8UHBMAAABQFAIOQMESB8VOmTi23cLN2/b01TTAgFKMGTnU
YOh0kNGqKqvHQ3sAAACgrxBwAAp2/VWXqtXqdgvf/fBzAaBLo0cO6WLt13sOCAAAACgNAQegVCqV
6or5s9stNJWWbdz8tQAU6NEHbz/7xzXrvjp4uEB4x7SM9C7W7tp7SAAAAEBpCDgApbo0c/qAmKh2
C99bRfMNKNWtN1559o9OZ4uXAo7g4KDZMyZ0UWDDV1kCAAAASkPAASjVVZfPbbfEZrMtX7lOAD5h
3JgRwjsWfecivV7f2doDh/JNpWUCAAAASqMWABRo6JDEWdPbX4LesOnr6upaAfiEtDHDYwdGiZ6m
UqluueGKLgr8+78fCgAAACgQLTiAPrPg0pm3ndUmv8xc+eAvnnFz27tvu/b84UX/9x6zw8J3aDSa
mxdf/td/vCl61O1LrhqcGNfZ2vyCY+u+2CoAoH9Lm36dAACch4AD6DPRkRHSNeqzl4SEBNXW1ne7
YeKg2IXz57RbeCinYPe+wwLwIVdfMe9vr/y3ublZ9JCIiNC7brmmiwJLab4BAACgWHRRAfqRcWPd
GnTgzluuPn/h/977RAC+RcojHvjhzaLn/PLBO8PCQjpbW3y8dNXHGwUAAACUiYAD6EcWLrio2zLp
Y0ZIl7XbLTxVZvlwzUYB+Jw7brn6istmi57w5989+J3Of5Xdbv/9M/8nAAAAoFgEHEA/8p1LZo4Y
mtRFgVBj8LNPPqTVatotf/U/77W0tAjAF/3hiR/fdN0CcQH0et0rzz/eRbrhdDof/8NLO3ftFwAA
AFAsAg6gH9FoNI///AdREeEdrpWW/+WPj8THDWi3/Eh+8fL3mR0WPkuqF79+5J6/PfNoXGyMkMlg
0N9+86JV//vbzGnjuyj2f0vf/fjTrwQAAACUjEFGgf5lfFrqB/994eXX39myfU/x8dK2hUNSEufO
mnTXrdeEGjsYPuAv/3hDAL5u3pypUyamfb5x++bte7qd6CQkJGjOjEnTJ6dL/0ZGhnVd+F9vvP/S
v5YLAAAAKJxq7JApAkBfuOXGhT9/8I4uCtTV1ZeUliXGxwYGBXRWZuVHXzzxh5cEoHz7t73nfuEj
+cXFJ0pLT5W3/ahqUUmhRnBwoPRvaEjwmFHD3PkltbX1j/3hxS827hAAAABQPlpwAP1XcHDQiGHJ
XRSQzvGeevZVAfiEqipreLjRzcLDhyVJN3EB8gqKH/7ls2faSQEAAEDpCDgApSo4evy+R/5gtzsE
4BMyF919yUVTF1wya8aUcYGBBuE1J0pOvfXOR8tXftrkaBIAAADwFQQcgCJt+GrnY0/9o6amVgC+
Qoob1n6+RbqFhARdueCi2dMnTho/KigoUPSc4ydK//O/1QzKCwAA4JMYgwPoMylJCYuvvjRj/OjR
I4e6uYnNZtu8fd//3v14RxbzWcL36fW6mVPHz5o2Yerk9KTEOOGR5ubmnLzCHVkHNm3N2rX3sAAA
AICPIuAA+l5wcNC4sSNGDEuKj40ZEBMVGW6MiAiT/g0NNVZW1lTVWMvKKvKOFh06fHTD5qy6unoB
+J+IiNDUocmJg2IHxQ9MiB8QOzA6KMAQGBgQEKAPMBhCQoKkMg31jY02e6MUBNod0r1TZZZN23Zt
2PR1ublSAAAAwNcRcAAAAAAAAMVTCwAAAAAAAIUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACge
AQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8AB
AAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4mkFgD6l
1XilGra0CJVKAAAAoB3vHSY1NTcJAH2HFhwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAA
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
AAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAA
AABQPAIOAAAAAACgeAQcAAAAAABA8bQCALxsYHR04sBYrcatLxxHU9OxUlN5ZYWQT61WD46LHxgZ
pVKp3CnfaGssOHHcWlcn5DPo9cnxgyJCQ90sX11be/TEMZvdLuQLDgocOigpKCDAzfJlFZZjpSVN
zU4hX0xEpPQe6rRufVjNTueJUydLy8uEfNJnFD9gYELMAOlTc6e89NYdPXG8utYq5NNqtSnxCVHh
EW6Wr2toyD9e3NDYKOQLDAgYOigxJCjYzfLmyoqiUlNTU5OQLyzEOGRQorQrulPY6XSetJRLn5fT
2SLki4sZMGhgrMa9D6s3a3F9o1SLi+vqG4R80ls3ZNDgsJAQN8tfSC02BgenJCS6WYtbWlpOWczH
TpZKn5qQr9dqsVqtGjQgLjY6uh/W4tr6uoLjxxpsNiGfVIuHJSYFBwa6Wf5CanFkWNjguIQAt2tx
SXmZqeyUtIcI+XqtFms16qS4hJjIKDfLX0gtBoB2VGOHTBEA+o6bp/1ySQc/7p0deN3oIUMvnTFL
yPTRxvVS9CBkunT6zNFDh8naRDpMfPW9dzw4lb358oXuH721qaypeWPVSiFToCHgrmuv12jkNbjL
LSpcu3mTkCkpLv7qiy8VMm36euee3MNCpmnp46emjxMy/XfNag8OuK+7dL50WC9rE5vD8c8V/5Ob
BUjne9KHFRTg7nlRG+n08r3P1gmZpJPYm6+4UsiUdXD/lj27hUxpw0bMmzZdyNRrtbi52fnayhUe
1OLbr7o2zGiUtUlFdfWbqz8QMnlWiw8V5H+2bYuQScrXFs6dJ2Rav33b/vw8IdPMCRMzxqQJmXqt
FktJ5esrV8itxVKS8v3rbtDpdLK2KjKVfLj+cyGTZ7V4R/a+7dl7hUwTUkfNmSz7mP+DLz4rLjUJ
mRbMmpOanCJrE49rsce8d5jU1OxJ1AWgp9BFBYB3jZJ5rnIhWyXFJwiZpKvEI5PkHYeJ1qNSuemG
JCI0NDYqRsg0MjlF7nmRJDlhkNwDdMmIZNlvhWR4ikdbJSUL+UYPHSpkks4tEwYMFDIZdLqU+EFC
JmkTuemGRHp6gW43zznDg7dCMmTQYCHfCM8+Yo92Jw9qsVRBPKjFUmWUm26I1uvtUvUXMnlWiz14
K4SnX56efcQe7k7JyUKm0JAQD2pxcGCgB7V4SEKiB1+eiQPjeq0We/blOcqjx/Lgj4KUEA1JkP22
SxVkmEe7EwC0QxcVAN7V4lF7eOHRRgadW61821GpNUI2j56fFCrLP8lpbvGkjbp0fu5Be2m1uvea
/Xj2WB60y5au0ak8uk7nZqv7s7V49EDS09PIf56LyF0AABAASURBVKxmjzovaLUe7O1C3YvtwQIN
BtG/ebDrerZjePZWeNarRaolQj69rpcOI6W/I6p+0iixE64Ay8M/C7J58NUkXDuGJ8/Pg7fd6Wz2
ICFqezABABeMFhwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AA4F1VtTVCvkprtZCvsqZKyGep
kj2ef3VtbXNzs5CppaWl2ir73ai2ejKlYkV1tQfzCFoqPXkDa2prhXxVHr2uymrZO0Z9Y6Nn83qa
qyqFTJXVnryB0tOrlz93QHWNhzuGkM/i0euy1vXejlFRI/t1VdRUeVBHpIrvwU7o2Y7h2Vvh2SSs
FR59eZqrPPrGsMreMeoaGzyrxR7sGJU1ntSR2vr6BpvsWlxR5cljVVk9+ata5dmOIf8jdjpbPPue
qfHoGQJAOwQcALzr8NGCypoa98e9a252SsdGuUWFQr6DBQW19XXul3c0NZ2ymI+fOilksjsch44W
2Gw29zeRjs5zCo/WNTQImaSnZyorc8gZMbS2rn5/Xo6Q72jJcenNlz4CN8tLH6t0qH24IF/Id/BI
npSMuH+GKZ1YlldU5J84JuTbfyS3Xs47b7fbi0pOSPutkEnapLDkhF3OmVh9Y4P09DwYGFJ6K6Q3
xP2gTXqrpTf8UP4RIV9eUbH0QfdOLc7Oy5Vbi6UK4lktlqqkrNNmqcofLiywyx++V3p6p8xmubVY
eiuEfNLbLrcWS/vt4aNHhXw5Rwtq6nqjFktP0oNaXHD8mAe1uLyy4lhpicMh48Oqq68/WOBJzSo0
nfCgFktfnkI+6YtaZi1ulpLNI8eKhXyHCo5I74n75T2uxQBwPtXYIbLnxAbQg7Qar4xC770J3gEA
ABTNe4dJTc2yM1AAPYgWHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAA
ABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADF
I+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4
AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAA
AAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABRPKwDAC266
cpJKpRJAL/rq6/wTpVXCm6S9OikuXgC962R5eaPDLrwpQK+fPHKYAHpXVk5+g927+zYAv0LAAcAr
5k4fQcCBXpZTcNLbAYdGrY6NjhZA77JUV3o74DDodWOHJAmgdx0oLCbgANCD6KICAAAAAAAUj4AD
AAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAA
AAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAA
gOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4
BBwAAAAAAEDxCDgAAAAAAIDiaQUAAPBRo+I1w+P4W9/eyarmnQVNAgAA+BYOegAA8FlhQepBURqB
czU1twgAAOBz6KICAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4
AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDytAAD0
kfq6RklDg63RdbM3NNoaGhqdzc6AQENggF76L1C6E2gICDBIS3Q6vrEBAACATnG4DAC9ylpTV3L8
VMmJMrO5qqWlxf0NjaFBCQkD4wfFRMdEqtUqAQAAAOAsBBwA4HXOZmd5eaWppEy6WWvqhUekDXNq
CnMOF+r12rj4AVLSERsXYzDoBAAAAAACDgDwqoaGxoP7C4oKS5oczaKH2O1NxUUm6Sbdj4uPHj12
aMyASAEAAAD4NwIOAPAKu91+6MDRI7nFzc1O4TWlJrN0i0+ISZ+QGh5uFAAAAIC/IuAAgB7W1NSU
l1N8+NBRh71J9ApTSXmpqXxwcnzauOEhIUECAAAA8D8EHADQY5xO59H8Ewf35zc02ETvamkRxYWm
48Unhw1PHD12aECgQQAAAAD+hIADAHqGzWb/asNus7lS9B0pYcnLLS4qMs2ZOyk6JkIAAAAAfkMt
AAAXrKa6dt0nW/s23TjDbnOs/2xn0dESAQAAAPgNWnAAwIU6WWrevGl3D86TcuGcTuf2rdnV1bXp
40eoVCoBAAAA+DoCDgC4IPl5xbu+PtzS0iL6n8MHj9ZU106fNV6r1QgAAADAp9FFBQA85HS2ZO04
kLXzUP9MN9qUnCj7Yt22+voGAQAAAPg0Ag4A8NCunQfzjxwX/V5lpXX9ZzvIOAAAAODbCDgAwBO5
h4sK8hWQbrSptTZ8uX6XzWYXAAAAgI8i4AAA2UpN5Xt3HxaKUl1l3bQ+y+FoEgAAAIAvIuAAAHms
NXVbvtrTj4fd6JTFUr1r50EBAAAA+CICDgCQwWF3bNqY1a9mhJWlqNB00lQuAAAAAJ9DwAEA7mpx
Ord8tddaUy+UbPu2/TabQwAAAAC+hYADANxVkH/8ZKlZKFxjg23XzgMCAAAA8C0EHADglqam5gPZ
+cInHCs+ebTghAAAAAB8CAEHALglL6eosdF3plnds+uw3c6ssQAAAPAdBBwA0L3GRtuhgwXChzjs
Tbk5xQIAAADwFQQcANC9QwcKlDtzSmfycopoxAEAAACfQcABAN2ora0vOHJc+ByHvSk/zwdfFwAA
APwTAQcAdONgdn5zs1P4orzc4qamJgEAAAAoHwEHAHTFYXcUF5UKH9XYYDtWfFIAAAAAykfAAQBd
MZWYnU7fbL7R5qSpXAAAAADKR8ABAF0pOeHjDRxKTWanj3bAAQAAgF8h4ACATkln/iZfb+DgcDSd
OmkRAAAAgMIRcABAp6Qzf9+bHfZ8J46fEgAAAIDCEXAAQKf85MzfVFLW0tIiAAAAACUj4ACAjknn
/CUlZcIPNDTYqiqtAgAAAFAyAg4A6Jh0zt/YYBP+oZS5VAAAAKBwWgEA6EhlZY3wGxZzlQAAAACU
jIADADrmP803RGsvFQEAAAAoGQEHAHTMYW8SfsOvXiwAAAB8EgEHAHSssdGPGjX41YsFAACAT2KQ
UQDomF/12nA4mpqamgUAAACgWAQcANAxu90h/EkTvVQAAACgZAQcANAxm5/12miglwoAAACUjDE4
AKBj/jaxiF/NGgMA/V9QoCowQGUIcP3rbBGFRbSzA4BuEHAAQMeCg4Os1jrhNwICDQIA0Iu0WhES
pA4OUQcHqVxxhkEdEKgKcCUawmBo387aZmswlTJYEgB0hYADADoWGGTwq4AjOCRAAAC8QKsRQVKQ
EawKCVYFu+603g9SnZ9idGHKxICPP6u321sEAKATBBwA0LGAAL3wG2q1Sq/3o9cLAF6lUrWEharD
wzQR4eqIcE14mLwso0OBgaqMCYatOxoFAKATBBwA0DG/6rIRSP8UALgAOq1ojTNU4eGaiDB1WJhG
oxE9LilRW1KiKT5BRxUA6BgBBwB0LCDAj875Df70YgGgR0gRRmSEJiZKExOtjo7S6PUq4X2TJgaU
mesbGumoAgAdIOAAgI7RggMA0I5eJwbEaKVEQ8o1IiI06gvtdyKbQa+ammHYuJmOKgDQAQIOAOhY
oD81avCr5ioAIJcxRJ0QrxkUp42OVqtUvdFSowtxsdphQ7T5R5k1FgDaI+AAgI5Fx4QLvxERaRQA
gHNFRqgT4rSDEjThYV4YUeMCTEg3nCpzWmudAgBwFgIOAOiYTq+LjAqrsFQLP5CQOFAAAFoFBIiU
JP2QJG1oaK93QXGPVqualmH47Mt60dLHzUkAoF8h4ACATg1KHOgPAYeU4wQGBggA8G8ajUiM1yQn
6WIHavq8H0q3oqM1o1P1h3IcAgDwDQIOAOiUFHBk780Tvm4QzTcA+LeYKE1KsjZxkFavU1KDiLTR
epOpuaqGjioAcBoBBwB0KjQsJDg4oK7Oxwerj4uPEQDgf9QqIeUaI0foQ439tCtK19Rq1fQpAevW
1zmddFQBABcCDgDoSmxcTEH+ceG7AgIN4RGMMArAv2g1YthQXepwXVCgIqONM8LD1WmjDfsO2AUA
gIADALo2KHGgbwccCQkD+n9XcwDoKQaDavgw7YghOoNB2dHGGaNSdSWlTWYLHVUAgIADALo0MDZK
p9M6HE3CRzEABwA/oVa3jBxuGD1Sp1PUQBvdkkLqaZMD1n5W39QsAMDP+Uh0DQBeotaoR4xKFj4q
PMIYl8AAHAB83+BB2ivmB49L0/tYutHGGKKeMM4gAMDvEXAAQDdGjkw2BOiFLxqbPkwAgE+LjFBf
dnHgzGkBIcG+fNw7bIgubqBGAIB/I+AAgG7o9LrRY4YKnxMeYRyUGCsAwEdpNGLSeMP8eUFREX5x
5j81I0CvZ0wlAH6NMTgAoHtDhyfm5RTV1TUIH0LzDQA+LCpCPW1KQC/P/2qzN5WV1ZWb683muvLy
uppau8PR7GhyNjU5m5ucDoezudnZ9qNUODBAq9dpdHqNXq8xGDQ6jUZncN3X69Q6nTbAoA4NCxgQ
HTxwQHBIiFvdTwIDVRkTDFt3+PjU5gDQBQIOAOieVqsZkz5s57b9wlfQfAOAr9JoRNpo/cjhepX3
w41jx6qOnaguPVlrNteXldfV1smYrrWhsUm6uVMyMFA7IMaVdAyICZHuxMQER0cFdVgyKVFbUqIp
PsFwowD8FAEHALglOSUh71BhVXWtUD6VSmRMHSsAwOeEh6lmTgv0XsONioqG4uNVJ0pqCouqjp+o
Fr2ioaGp+Fi1dDt7YWxsyMCY4MRBYRfNTj57+aSJAWXm+obGFgEA/oeAAwDcolarxo4fvvnLPUL5
RqcNi44OFwDgW5IGa6dlGKSva9GjGhodh3PMBw+V5R+tqK93dFs+IjwgMiIwPDwwItyg02q0OrVW
K900Wq1Kq1HrdK5+KI4mp8PebJdujia73dl6p9luc/3rcDTbWleVm+us1k6bhJw8WSvd9u0/JRVb
fM2YM8sNetXUDMPGzXRUAeCPCDgAwF2DEmOHDkssyD8ulCwyKmzsWB8cMxWAn0sfox8zqidnvKqo
bDhw8NShnPKCo5WdlQkI0CQlhg9ODIuMlOIM1026I3pOY2PTqbLa1luddCsrq62sap9cVFXb2i2J
i9UOG6LNP+pW/xcA8CUEHAAgw6TJo6urrebyKqFMKrVq5qxxKjVTaAHwHVqNmD7FMChBJ3pC8bGq
Q4fLpVzj5KmO+yQOiAmWEg0p10hKCouLNQpvCgjQJg0xTQDLAAAQAElEQVQOl25nltjtzVLeUSaF
HeY66Rk6nS2XZA45f8MJ6YZTZU5rrVMAgD8h4AAAGdQa9aw5E7/4bLu1pl4o0PgJI4ONwQIAfEVg
oGrOjIDIC54I1mFv2pFl2ry12FLRwYRZAQbtmDExY0cPTEkKDw7uyXYicun1msRBYdKt62JarWpa
huGzL+tFCxPHAvAjBBwAIE9AoGHO3Ix1n2xpcihsmPphwxNTRyULQGmka9THymrzS2siQgzDE0JD
g/ry9BL9SmCA6pK5gSHBF9QqrbbWLuUaW3ccb2ho36cjJFg/ZnTM2DEDRwyNlAJuoSjR0ZrRqfpD
Od0PGgIAPoOAAwBkM4YGz5w9YdOGrBbljFI/ODlu0uTRAlCaXUfM735VaK45M8pAy9TUAdfNSo4w
GgT8m14n5s25oHSj3Fy3cVPh7r0nm5rO6coRER4wZvTAtLExKUkRKpWCW0CkjdaXlTebLXRUAeAv
CDgAwBNx8THjJ47as+uwUIL4hJhpM9IZegOKs3Ff6bINBecuU+3ILc89Uf3k9yYF6C+0VwKUS0o3
MmcHhoZ6+LVWXdP48doju/eWtls+YmjU7NmDR46IET5BrVZNmxzw8ad1TicdVQD4BQIOAPBQ6qjk
4JDAbZv3NTf3674qQ4YOypg6tsfnTQS8raKmccXmwg5XVdXZV2wqvPWSYQJ+Sat1pRuRkZ4kXI2N
jvVfFn615djZrTY0GtWEcXFz5yQPHBAifIsxRJ022rDvgF0AgB8g4AAAzw1KHHjJ/KlfbdpTX9sg
+h+1Wj1p8uihwxMFoEDZhZV2R6dN6/cetSxxDiW5808zpwZ4kG44m53bdp74bP3Rurpvz/aDgnTT
pwyaNSMpJMRnx3YZlaorKW2iowoAf0DAAQAXJCIybP53Zny1YbfZXCn6E71Bd9HcSVExEQJQpuPm
2i7W1tQ7TlU1xEUGCfiZ1GG6+DjZR7AHD55as+5IufnbCbB0Os1FswbPvSjFoPfx42GVytVRZe1n
9U0KGxobAGQj4ACAC2Uw6OddOmXHtv3FRSbRP4RHGGfPnRQcHCgAxQrq8rRTJUQU44z6n5hozfh0
eZ97Xb19+bsHD+eUn71w0oT4KxYMN/rNLmQMUU8YZ/h6t00AgE8j4ACAHqDWqKfPGhcVHbZnV05L
X8+tEp8QM2P2eK2Wb3goW2KXoyEMCA/Q6xhk1L8YDGLWNIOs4ZJz8sxvrzhwdp+U5MHh1109KjbW
KPzMsCG6EyVNpadoxQHAl3H4CwA9ZsTI5IGxUfv25JpKykVfCDEGpaWPGJwcq+h5DYE26SkRUopR
VtXY4dpLJiQI+BO1Sko3AgMC3I037PbmDz86vDPr24Z1QYG6RVekTpoYL/zV1IyAjz+rt9uVM8M5
AMhEwAEAPSks3DgnM8NSXrlvb17ZqQrRW4KDA8akD09OiVczFyx8RYBee/ulI/68Ivv8VcPijHPH
xQn4k+FDdQNi3G2zc/xE9Vv/y66o/Hb459QRUTdeN9Z/+qR0KDBQlTHBsHVHowAAH0XAAQA9Lyom
Yt6lU0+dqtibdaiy0iq8yWDQjR47dPiIJLWGaAO+ZnhC6GPfHf/6p7kmy+kzVeky/oLJg66cOljA
nwQFqtLGuDvLyeatx1Z9nNvibPlmW39vuHG2pERtSYmm+AQdVQD4JgIOAPCWgQMj518xq7jIVHS0
pNRkFj0tPMKYmBQ3IjVJp+PLHD4raWDIb2+ZWFVnr7TaAnTa6DADQ2/4ofHpBp2u+553TmfLivcP
Zu3+tlsKDTfON2liQJm5vqGRjioAfBDHxADgXUnJ8dKtydF08qS55HiZqaTMZnMIT6nVqoGxUfEJ
AxIGDQwKDhCAH1CpVBEhBukm4JcGxqiTErs/ZG1sbFr6xp6jRadn7KbhRmcMetXUDMPGzXRUAeCD
CDgAoDdoddpBibHSrcXprLBUnzhRZjpRVl1d6+bmBoMuftCA+PgBcfHRWtprAPAbKpXImNh9mFtR
2fDP17IsFae7MkVHBX3/rkkR4UyV3bG4WG1KsrawqEkAgG/hKBkAepVKrY6KiZBu4yakNjU1220O
u4vDbmty/d/mcLa06PVavUGv1+tcN4POoNfp9DoBAP5ncIIm1NjNAENFxVWv/2d3Q+Pp0/XEQWH3
3DkxMICvza5MSDecPNlMRxUAPoaAAwD6jFarkW70NAGAzqQO72Zs0YMHT/172b4zP45PG7jku+ME
ukNHFQA+iSH3AQAA0B9FRaqjoroZU3bl6twz9y+em0K64b64WO2wIVzsBOBTCDgAAADQH3XbfEOS
NnZg253rrx294LLhAnJMSDcYQzgdAOA7SG0BwFustY3V1fXVVQ011kab3dHkaHY0NTscToejqanZ
qddpDXqN3qALCNC23tfqDdJNp9N+e7lSrRYajUarUUn/aTVqrVYt/U8qKQDA1xmN6sSE7qcEvmph
6oABQdFRwcOHRgrIpNWqpmUYPvuyXrR0PwsvAPR/HCUDQI+pq7XlHy0rPmYxm60VlXXCa/R6TUR4
cGhoYHhYYFh4UHhYUFhYoLREAICvGDlcp1a7ddY9fUqigKeiozWjU/WHcjyfvxwA+g8CDgC4UEVF
5qNF5cePWcot7k77eoHs9uZTZTXSrd3y2NiwuNgw6d/YmNCoaKMAAMVKiOMwtZekjdabTM1VNU4B
AArHXw4A8FBRsTnvyMmc3FIpbhD9w8mT1dKt7X5AgDYuNjw+LiIlJSZ2YKgAAOWIilQHBtJpopeo
1arpUwLWra9zOnnPASgbAQcAyFNdVZ+1p+hwjqmxsUn0Y9LTKywyS7ct246EhBhGDI8dkhKTnBQt
AKDfGxTPMWqvCg9Xp4027DtgFwCgZPzxAAB31dY2bt9RsDf7uFCa2lrb7j3F0k2n144cHpsxMYkO
LAD6s0EJHKP2tlGpupLSJrOFjioAFIw/HgDQvYYG+46vj+7de6ypWdlHfg570/6DJ6Rb4qDICeMH
DxsyUK2hQTKA/iU4SBVqZO7S3qZSqaZNDvj4UzqqAFAwAg4A6MaBgyc2bsrp5x1S5Dp+okK6hRoD
xo8bnJ6WGBCgEwDQP8TFdj87LLzBGEJHFQDKRsABAJ2yWhs+Xrf/+PEK4aNqrI2bNudt3ZY/amQ8
/VYA9BMDYjhA7TN0VAGgaPz9AIAOtLS07NlbvHnLEbujv8yQ4j1Nzc62fivpYwfNnTNSb+BPA4C+
FBFO/5Q+09ZRZe1n9U2+/9cPgA/i7wcAtGezOd5bmbV+Y44/pBtnyz5w4t9vbi4xVQoA6CNajTCG
MAZEXzKGqCeMMwgAUCACDgA4R2VV3ZvLthYVW4RfqrE2vv3Ojo1f5jQ30T4ZQB8IC1OrVAQcfWzY
EF3cQEZCAaA8BBwA8K3ConIp3aiqbhB+rKVFZO0u+s+yLafKqgUA9C76p/QTUzMC9HqSJgAKw58Q
ADht+86j73+wy26n27FLRUXdW//btm17frOTphwAeo9aJcwVzVXVzVars77BabM5m5paBHpdYKAq
YwIdVQAoDCPJAYDLFxsO7dl7TOAsLU6xZVv+CVPlNYsmarW0VQbQG/IKmqTb+cul4EOjEWqN0GpU
ao1Ko27RSP+6bkKjdo3cIS1sXSVal7iWq13LWwtopfJtm6u0bas0rZuoXZuouN7XiaREbUmJpvgE
uT8AxSDgAACxcVMO6UZniost763cde3VE3U6/mQA6DPOFuGUco8mYRMtQrS16eiZlh1EJ12YNDGg
zFzf0EgjGgDKwNEqAH+3dVt+1q4igc4dP1Gx4r2sxddkMIMsAN/jvehEpWppC01aI49v8hHt6ejk
dIaiab2jPn3fFZ1ov91EezpSkW4tp3OWtjxF3UujYxj0qqkZho2bGwUAKAGHqgD82s6so1u35wt0
x1Ra9c57X19/XYbBoBMAADe0tKgcruikxXbWMtFDdNpvW52cSUPUrW1PtOpv05DAQOnf05HKNyVb
45KzFrb9q9d1HJrExWqHpmgLCpsEAPR7BBwA/FdObummr/IE3HPyVPXyd3Zef/2UwAAyDgDoY472
rU56xunU45ueOBq1Sq3t2UcAAC9iVCUAfupUWfUn67IF5CgzW99+Z0d9vV0AAHxRc7OwO0SjraWu
vsVa21JV46yocFZUMp0WAGUg4ADgj+rrbe9/sLu5mWtSslkstSs/yGLuWAAAAPQ3BBwA/E5zs3Pl
B7vq6mwCHik9VbN5yxEBAAAA9CcEHAD8ztZtR6RTdIEL8HVWYXGxRQAAAAD9BgEHAP9y8mT1zqxC
gQv20Sf76mppBQMAAID+goADgB9xNDV/9PHeFkbe6AkNDfZVa/Y6GYwDAAAA/QMBBwA/svHLnKrq
BoEeUmKq3L7jqAAAAAD6AQIOAP7i2PGKfdnHBXrUth35J0oqBQAAANDXCDgA+AWbzbHmk30CPa2l
RXyyLtvJhLsAAADoawQcAPzCV5vzmBfWS6qrG/YfOiEAAACAPkXAAcD3VVbWZe/nDNyLtm494mhq
FgAAAEDfIeAA4Ps2fJnjZOoUb6qrt+/de0wAAAAAfYeAA4CPO3684mhhuYCX7fj6qN3eJAAAAIA+
QsABwMd9vv6ggPc1Njp2ZjFlLAAAAPoMAQcAX5aXd9JSUSfQK3btLmposAsAAACgLxBwAPBlW7bn
C/QWh8O5bUeBAAAAAPoCAQcAn1VYWG6x1Ar0on37jtfUNAgAAACg1xFwAPBZ23fSmqC3NTud+7KZ
TgUAAAB9gIADgG8qMVWWmKoEet2hnFIBAAAA9DoCDgC+aTuDQfQRq7VRSpcEAAAA0LsIOAD4ILOl
trDILNBHcnJpxAEAAIDeRsABwAd9nVUo0HcO55iczS0CAAAA6EUEHAB8jcPRnJNrEug7jY1Nx05Y
BAAAANCLCDgA+JpDh0qaaT7Q13IYahQAAAC9i4ADgK/JPnhCoK/l5p9qbnYKAAAAoLcQcADwKWZL
7alTNQJ9zWFvOnq0XAAAAAC9hYADgE/Zl31MoH84zEgoAAAA6EVaAQC+wtnccjiHk+r+oriYcUYB
AADQe2jBAcB3HDthaWxsEugfbPYmi9kqAAAAgF5BwAHAd+TlnRToT0wnqwUAAADQKwg4APgIZ3NL
Xj4BR/9SWlolAAAAgF7BGBwAfAT9U/ohWnAAAACg19CCA4CPoH9KP2SxWB0OUicAAAD0BgIOAL6A
/in9U0sLjTgAAADQSwg4APgC+qf0WycZhgMAAAC9gjE4APiCo0fLBfolUyktOAAAANAbCDgA+IKi
YrNAv8REKgAAAOgddFEBoHj19baKyjqBfqm+wV5d0yAAAAAALyPgAKB4BfRP6d9oxAEAAIBeQBcV
AIpH/5R+zlJB+xoAAAB4HQEHAMUrKiLg6NfqahsFAAAA4GUEHACU7VRZtc3OBLH9Wm0dAQcAAAC8
joADgLIVFVsE+rfaWpsAAAAAvIyAA4CynThRKdC/1dYRcAAADTQnbAAAEABJREFUAMDrmEUFgLKV
mCoE+rf6entLS4sAAAAAvImAA4CCVVTW2e3NAv1eLeOMAgAAwMsIOAAoWOnJKgElsDIMBwAAALyM
MTgAKFhpabWAEtQRcAAAAMDLCDgAKFhpKS04lMHKOKMAAADwMgIOAErlcDSVldcIKEEdY3AAAADA
ywg4ACjVqbIapuZQijpacAAAAMDLVGOHTBEA+o5W45WcUTrzV6lEH0pOjPL247teo5OEQyGk3dH7
o1qfMlvrG+zCm1RCFRwYKJQjIlgXFqITOFd9Y1NZtXd3lZ5Vb2t0Op3CmzRqdXRYqAB6l7m6ptnL
+3aHvHeY1NTcJAD0HQIOoI/5asABAADQPxFwAL6KaWIBAAAAAIDiEXAAAAAAAADFI+AAAAAAAACK
R8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFw
AAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAA
AAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAA
AFA8rQAA9Bx96rxX37gj3XD+GnvWs4/dv6zUfqZk8rS/vnn/TKOwZS297b71efbzf1dQWua8xYsm
paUOTonWW82m3Kxdq5Z9tHp/vbQyJOOGN/51ZUoHT6Fuy1OPPfyu2S6AHhOVec/bz8+JbvvBWl5Y
WJq7f9fqFV9tLXKcW1AXN2P2HUtmz0wfHK+vL9x/eOuqj5auPWY5e3eUduwFC+9YLO3Y8Ua7tFdn
r1720aqs6tNF4if+6Y2HFkR/W9xqLjflZr/7yjvvtu75QM9q27eNuctvu/WjM9/D+uTZ/1j+/Qz7
ridufGG16ZzCbzw/J16I3Nd/e/ffC2rPrNBH3/zSUz/LCBbW7D/c+sK7p+uFLu0nv3njzqTc1399
99+P2eOn/XW56zvfxVZnKjpWmJu/btW6dWd2fgDABSPgAABvsJtNZqvt7AXVheZzTs+i0iemSumG
VRhSJ6XHf5XX7kTRGLf49z/7dWaMdDKZnb1rbZbeGB+Xmjn/DsuuDfvPOqoWdabCats5j1xdZHEI
wBusxRs2FNuiwuPjhy5Ykr5g8bwVT7zw3LozaZouef7t/3hGOv2rksK4tdbw1IzpS34/KSP12fuf
zbG0FdGHzf3Zz56+PslgNWVt3WY1xqdlLvh15qS0n//uD+vOPs2ry96wPdcsjNHxqRmjUmde/OuM
YckP/fG5rWQc6ENBqZmj4oXdatMnzxyVsrRgv/W8IsaRV2bGrVp6rPPMoip7bbbJEB4dH5e+aNTM
RfMWv/7Cw6/kWAg5AKAnEHAAgBeYdz1390vrTJ0X0IelzxgVbT28bJVj0ZKhczPCVhWd3eZCl7b4
+49I6YZp0y/u/vc60+nAQh81eEZK/TmHwYVfPXHbsl1WAfQCm2n7K0+1XeXWjVh8z/OPTb/+sTvy
il54N7d1F40aescDUrpRvvbnv/tNa1oRkjrv6X/dMXPxjTev/eP/2+8qE5I+/4eLpHQj+w93t20l
ZSL3vPrM9EU/vGZd1r+3Ws48UunGV5Ytbfu1xsF3PP+rn2QkLbpz2rtZ64s4D0RfiRo8Ny3GlvvF
ClP6nTMmZSSv27///DRZn75odtqqZbssnfwS67HVr7z6blHr78uY/7unb5l55/2P5EpVhmZ3ANAD
GIMDAPqCcfDc9HBbYfaGtbtyrcHpmcOi9GetjRq5+PphBlG14W8rN5i+PYC2W45tzOIgGP2BI2/V
sr+vrRLG9MWLBoe0LopKn50RL4Vuu97derotRm3hrtVbqoRh2MzMtjLSBfD0VIMwb/liQ2Hbju0o
ylq/oVCIlPT56UEdP5T1mHS2aJYqTfzQZKMA+kpIyqSMFGHK3r5uQ77ZMHhuRrS+fZGq7CyTLWXa
4owwd36hJWv9c69kW0V45pJJyXoBALhwBBwA0Aei0ielxwvT/sO5RflbC+3G1GkZZw06EJKa7jpR
NGev2k+cgf7KXp294bCUOyRnjEpx5Q66+LQk126be7joTJMie31u1jGbVCY9yXUuqA9LTY0Tok5a
aD2zZ1tLd+VWCRGTmhYd0s1DOqgO6Du61MxRKaJ8/9bSouz9uVZ96sxR56USDtOG9VnW8JmL0t0L
LBymLCnjFoaU9PR4nQAAXDC6qACAF0QPu/Int086q+eIvWj70hVnelkHpc4YFS/KV20prbU6sveX
ivShM9LC1pnarnvrouPjo4SwFRUUmbt7oJTZv38j/ZyxPqyHlz6xbF0Rw3DA66ymYxbb9OiowfFG
sd8WFB/vumpttZw9KIzDaq2T6kF0VFyUQRTpw5LjpdO+eqvlrKjC7jBb64UIj4qPNohjtec/jDFu
/uJ0KQA0ZWcX0hsL3mFIXfj88tnf7rqGoBSDtHOeVcIYNyMjTpj3b82ttptdwfTMjoZPspuyV28p
n5k5LzN1+9L93T+u3WqS9uqM+LgRUsDB9zYAXDACDgDwhpiZCy4++2dbrnnVim/GWTTGzc2IF+Zt
W4tcIyYWbck3Lbk4I3Oocd3utgJGo6utvtVab+v+gYLjU4LPWWCrjjIIoBfY7a27qDHcqJcuPuv0
Rp1rme3cdhbW1lFjDDqD64K2rnXfrLfazj6Rc9itrh8NBr3+zEVvQ9zcHy6JMwtDdHxa2qiUaKkG
ffHs3/eX0oQD3nLed+m5QpJHZSTrrft35Zpdo0jvzyq1pZ8/fJKkPmvVrsLMBVcuGroit0B0y15v
dcV2umgjLTgAoAcQcACAF5i3/eK2TgcZDUl1deS2btmd3dpAw1K0K9t88YL0SWlRuzdahDyFa+9m
kFH4oOD0zIvTv/nBtGHpL55Yv5/9HF5j63Ca2G/X6+IzJqUa7LlSHu0q4yjceth054L0mcOiVpnP
zd0clv1frc6d95OZ8zKWHnN7nyXdAICeQcABAL1MlzojPUW6sB098Yc/G+m6AG4Iipf+jR81IzVo
o2sWTIe19aK30RhEUwz0Z3p96y5qr7fZHd80xAjWG3T6s5v2G4NczTJsDpu0SO9obZQUZDScfTrX
1vRD2Gx2+5nNbPl/v+2PS3NF8oxpN995w/WZd/z1acf9D32VRwsO9Al9dMbModLebsxY+Eh8a4Mj
Y4zrx7Rp6dHbS9tl2dbSDaty7ngsffGM6KXdfonrg4yuIWzqrXb6pwBADyDgAIDeZYybMTPO9f/U
6YtSz14Rk5E5OGRrTq0Q5iKTWaSnxLuGNiiS26YD6C3G+MGu/lBFJteoovZ6s6laiHBDazB3ZigN
oyFY+tFmKbXYXP2niqTL3/E66Yzu7BCkrU+WxWQ+r0+Wo2jrV3/MrRL/evT6mdcsmZn9mw3VAuh1
+vhRmamupC5l5pyUs1dED53bOnzSucUdpq1fbDGlZy6atjG3u98cHZ/iGnLJnGsi4ACAHsAsKgDQ
q6QD5Yxkvas59OxbJ4w/fZt649Jsm0jJmJTaOgtmbWH2fumSYPykKzPCmDoQ/ZQ+LD1zVLQQuVm7
Wsf+dBTtL5Z226jUpPhvJ3MNis+Ik34qyi52DVRgr87NLXUNdpAW920RY3RaihRwlOfuN9d2+ECW
/f9dussqYuYvmTaCaWLRF+Jbv5xNK/4we/y339uXPyHtluHpmUOjzitvN+Ws3mIypE+bnxLU5S/W
xadNSjUIW+6urEICDgDoAQQcANCbdMmujtzClJ1/9nwQdlN+VpF0cVC6SNh6NGzJWbU23ybCFzx2
/w9mfJtxhKRNXJwZTeSBfiAobdGSnywIF9bsd1ednvrEkv1VlkkYUufd/M1OG5I67ebMGGHL37Kh
rUx97obsXCnLW3BlZmpbLxVd8oyFi6Rr44XZ67LrO3uwog2rV+UKQ8b8JRlhAuhl+rC0mUONoio7
q/TsDM6S69qZ413DJ52/TX32qq+ybTEZGTFd/OKojHm//mG69Js3LNtVRPcrAOgJdFEBgF6kj87I
HGoQVbnnHigLq3lXdvmdqUkZM+JCsgpqhWPX0n8+l/KzX2eOuvOlFxcVHt6/v9wWlTRzZpJ52W/X
bjhr0P74UUt+dvv8c1r2O0q3rlu2wczRMnqcIX7aDx+Ls0WFx8cPTU8JFrbiFU8tXZX7zZVnS8HS
V7Zl/H76gmd+E52ZbbKHJ8+YlG605y5b/t/9p8vUZq97ZVX609en//ofv5qxtdhqjM9wNQMpX/XK
R1ld9MayHnt3xa5Fj02af8e0ZVnr8hhtFL1IHz0qMy1YyvJ25Z6TwUnBdHaRPSO1dfikrPZb1eZu
X521MH3meTOzGAdf+cN7JhnCo+PjUlNjjKIue9k/nuMbGwB6CAEHAPQeffwwV0dua067A2Xpcl9h
Vr75+pjkjFEpxgLXbBHW0nd//ljugoU/uGPezJRRmSmjhK08e+3qd9eem4wYkjIXJbV7FJPYtYLD
ZXiDsXV/s1YVFhasXbZr9YqvthadM+Fr0apX7zbn3LFk9syZF2cYhTDnr3rqrb+vKvg2u7BXb3z2
j/fnXrNkUXrGooulItbcbc/+bdm7W6u73GMdRRvWrl0y6fr0+XfM2P6bddXs3ug1UWkT06KFLTs7
23JuLxJXMG2+MzXeNXxSlrn9ZnbzllW7zDPnRLdfEZ6+YE66qDMVHstetX3dqnXrstifAaDHqMYO
mSIA9B2txis5Y0uLUKkEAAAA2vHeYVJTc5MA0HcYgwMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4
BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEH
AAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAA
AAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAA
AMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDx
CDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKpxUA4GVqtWpgZLRG7Vai6nA2l1ksLS0twiN6rTYm
MkrlXuFGh91cWSk8FRwYFGE0ulm4urbWWl8nPBUZFh5kMLhZuLyq0ma3C4+oVKoBUVE6tcadws0t
zlMWi9PpFB7RatQDomLcDNptDkd5ZYXwVKDBEBUW7mbh2oaGKmuN8FRoSEhoULCbhS3VVQ02m/BU
TESkQadzp2SLaDlVUdHU1CQ8olarB0ZFaVT9rhbX22wV1VXCU8ag4LCQEDcL91otlt648gqL3dMP
q1drsVY7MDJSJdz6uHqzFtfU19XU1gpPhRtDQwID3Szca7VY+pDKLDeyCPIAAAmdSURBVOVNzR5+
WL1Ziw16fUx4hJuFL7AWA8DZCDgAeNeggXELL5orHeu4v0mjzfbB+s+kY24h0/iRo2dNmKTRyGib
Jh0Bv7VmlcPhEDLNnzU7NSlFOpFwf5Mjx4o/3rRRyCTFQ0uuuCoyLMz9TaRzla8P7N+evVfIFB0R
cd0l8wPcTlIk0lu35qsvi00lQqbU5CEXT5uu08r4M1RbV7983Zra+noh0+xJGeNTR6nVMnaMUxbz
25+sEfJdd+n8QQNj3S8vfVh7cw9/tStLyBQYEHDzd64MCQ5yf5Pm5uYNO3ccLDgiZEqKT7hi9kU6
987B2ki1+L3P13kQIE4aPXb6uAmyanFFdfXba9d4UIsvnzN3+OAkWZt4VoulFGDJ5QvDQ2XU4uZm
5+Y9u/bmHBIy9WYtHjN0eOaUqRqNW0lKG6kW//eT1Q2NjUKmuZOnpg0fIasWHys1rfziMyHfdy9f
OCAyyv3yHtfikKCgm76zMNjtJEXiaGr6bOtmaT8UMvVmLZ6WPn7y2DRZH5ZUi5et+dDp9DBPAYAz
6KICwLvGDh8uK92QSIfmY4YNF/JJh7+yzotE68X24YmDhUzSVnLTDcmwxMFhIe62+DgjJX6QrHRD
tF6mGzt8hJBvzNBhss6LJNLhcppHjzVu5EhZ6YZEOpkfmTxEyCSdW6YNk3deJBkYFT1owEAhk7SJ
rHRDtH5YY4aNkHXW0WZkUoqsdEMinYiOGe5hzZL7DF21eOgwIV/6iFS5tViqIFI1ETJJtXiY/Lrv
WS0eMThJVrohXB+WOq0Xa/GoIUOFfONSU2WlG6KtFielCJmkWjxWfi0eHBcfGxUjZJJqsax0Q1xA
LZZelKx0QyJ9baanjhTyeVaLU5Nlf1hSKJ82QvaH5VktBoDzEXAA8K4gQ4CQL8gg75ivTWiwu03N
zxYg/7EMOp3cdEO0thsPDpJ3RirxYBPXVoGBHjxDuedFbYICPfmwAnvrsfRarQcnHqK1iYSQSe/R
i5J2J4P8Zxgc7OGOIeTz7MMKDPDksUI82+Hlf1jSl4xntTjAIC+xlej1nryB4UbZSYpo7Ton5Avx
aCsP6ogkKEj2jhGoN8iNvdoEB8rfMTx6K6QqrFXLy3pcW+k9+WoKcbsH3DlbBXr2jeHJVkEe1X3P
3nkAaIeAAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAB414F82XNSSvYfyRXy
HS7MFzK1tLTkFhUImcorK8srZM9iW1FdbSo7JWTKKTza3NwsZJLeQOmlCZlyjh4V8h3Ol/22Sw4e
6aUdo76xsUj+/Jc2u73gxHEh09Hjx6QNhUzS0/Ng7tuDntWsXE9qloc7RoFHO4b8WWylCuLBVict
5VKVFDJJm3gwg/WhgiMe1EcPXpTwdMfIzvNoxyj0ZMc4JH/HsNbXeVCLpWrlQS3OP17sWS1usMme
+/ZQgey/PsL15Zkn5PNwx5D/jeF0Sn9VC4VMUi3OLfTk3QCAdlRjh0wRAPqOViNvpkw3ScfS8ucH
8JaQwKBQo9HNPLW5paWm1lrX0CDkU6lUYSEh7o8V73A2V1ZV2ZuahHxqtToqLNz9yS9sDoelusrp
dAr5dFptZHi4zu0h+msbGqT30Cn/hEq0zrIRGmLUuLf3tAjpw6qTzj2ER0JDQoxBwW7up81Op3Ru
aXPIPvEQrdMWhoeEBrk944O0S1RUVzXJz5WEq0arI8Mi9G7PgFtvs1VZq6VTAiGfQaePDAvTuDcd
Y0vrWWJNba3wiPRJhYZIH5ZbH1cv1+KKqiqHL9bi6lpri/drsfRiaqzW2gbZEVubsBBjSFBQf63F
lU3NnnxYWo0mSvqw3P7rXNfo+rB8rRY7nVW11oZG2amNRC3VYqMx2O25VC6kFnvMe4dJTc29+kIA
tEPAAfQxfwg4AAAA+g8CDsBX0UUFAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4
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
AQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPG0AkCfampuEgAAAACA
C0MLDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSP
gAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiaQWAPjVj6ngBAAAA
5du6Y68A0HdUY4dMEQAAAAAAAEpGFxUAAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADF
I+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8f4/
AAAA//9fA5TvAAAABklEQVQDAFV9zM2UAkmyAAAAAElFTkSuQmCC
```

## File: `reference/1440x900-scene.png`
SHA-256: `c7f1a0d6680a24286224201bbed816df5558e007a44feb949530269ca11d0064`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdCVzUdeL/8Q/HzCAw
gs6gMiqHIogJHlCJ5pV5tCu2a5aZHWu7lru6brnZv3K3st9alq61ru5a7mqHVqa5pW6Jbp4JVuAB
KEIghzqjMqPgADrD4f87oIgDAjOg8oXX8zHZ8OH7nc93vvMdZr7v7+dw799rsAAAAAAAAJAzVwEA
AAAAACBzBBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAA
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
AAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAA
AABA9gg4AAAQAAAAkDsCDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAA
ALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDs
EXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQc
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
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
4SxXV9deAUG9g4Lc3R2YdLKwqCg5I/2ssyexVfX2DpI+jYLcHZmK5bz5gpTmmAoKhLPc3VxDAx2u
V0oKUjN/akq9CoVCer4hAd0dmi5H+tA/kvVTwYULwlnOfdmQPvSleuX4ZaNNIeAAAAAAAACyRxcV
AAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAA
AAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAA
ALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDs
EXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAge+5C
TjxHvLLgnVg/211LQXZq0ifvb9x0oNAq/aj0f3Tpgrl985Y+tWB1Rqndat59x/9rxSNhquJ98+fN
2WKsWn7aigWzI5Q1F8v+9NUnlmQVeQf8fsUbT4VdK7ckrXpk9o4ca72b5u0/6aVZs8cEqs36ne8v
e+WzvCJbqSJo/NNLXowJVglhzk9P2r9i2cZduaWi0c83as68d2IyX5yxOt7kRO1XKf0nLXpt3mCv
K09QAAAAAADQ2sixBYc1Oz5hZ2qhNmrUvAXTxgYqGlpeoQ0N16msFuEVFhOovpJpFCZviVv/xZ59
lbmFPn7P+i+2bkgw1ggxChK3fbv+C+m2de22XHNDVUQ8+MzzYwJFTlq6RTdy1jPTBnpWlWtC/VSm
zMRdiYl6RdiI2HmzovyVopGU/uGThmuzd32bbHKu9iu/DRoz+ZnBXgIAAAAAgNZLXi04qhQmfrb6
jSRF7IK3Xx8RGKFTbK6/TYTSU8o1lPqkTYbwCaHhYeokW2sIa0nSxnVJwnPwi+FDghTJW9a9sb3w
urXMuZveX705VzSKt/+I0QEqc+KC55cnhj790RsxI0cErj6QViRKkpa89vMltkU0MY+tXDROq1So
RCMpgmLujVZmvrfFUORk7ZXPPjDymemRIl1vDtMJAAAAAABaKTkGHDZKTWBEkJcQRrO5oR4f6sDB
oZ7mjKRdqb7jpodH+SviTY3oJKIOnPD0tAhby42SlC2bN6eW1LOsUu0XrFEKk1FEDIoWRr1FBAdq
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
0uO74+Prm09SqW8PDl253NvS1HT8IQcH+w8WH92dGH/ydCsVqa+vf3PoWn93d1OVeff29+cXF4cn
xra2t1ORhhMn3nztWj6VGk+dOv6ovefP5x4tDo+Pbe/upiKnTp7M37e3uzv/4/ijnj1/Pvvw4fD4
aP5HKtLc2PjG4LW+ixcaqsy7++xZvkJ+MTaaN3gqkg/jbw++dunixbzBjz9qZ2dnZmHhi4mxfGCn
Im0trfmmUHXepzs70w/m8nXy4PAwFWk/ffqNq0OXLpyvr68wbz6MJ+dm709NplJn2tvzzbfnXJ63
ws+/N59uTczO5vtvKtXV0fnG4ODFrnN19RVuvnnesZmZ8dmZVOpVW2y8UgQOAF4i77/7/bzASlVd
TNcHrv7lB39XvHb/oxs/6uroSBX1Xuz+1sBAnrd4Df0nP3zvdEtLqijPmzPBz37+96lIXr/+9L2f
VHoq+2re7p7+nst//S//lIqcamj40x+/f6LK08KR/AyZH1//9t/+NRXJD0g//fH7lVaxX83b09N9
7vw//PsvU5H21tY8b6ouz3u+q+uff/UfqUh+UPnjH72XquvvudTZ1v6L3/w6Fek+e/4Pb/wwVZcP
qtOtLb/6n5upSN/F7j949/upuoFLl0+dOvnb2x+nIoO9/T95591U3UBvX12q+2j4TiqS69V733sn
VTfY27e/t/f52EgqkqvKD77z3VTdUF//9s7uyHThs/fbr7/xvTffStW9dmVgY2tzemE+FXnnrbfe
unY9VfetPO/m5lxpgL7x9nfy7SxVl0etrK8Xh+Af/N53855K1b1+deivfv7BxlZhoHz/99/Nd7RU
3fWBwZ/94wdb209TkVdtsfFK8ScqALws8oNo99lzqUh+bB641JuK5AfCggXHkZwJ+ooWZ+nFA2FB
3TiSHwjz8FQkf+CCunEkb6i8uVKR3CkK6saRc2e6WpsLt9WVnksFdeNIXgFX+jn57857OZXK+6jS
z1G/LsevVCo/86dSQ/19qVQt22qov/z7DtawrQb7yr/vYC2fOeLYWrZVDfuolmOjlmPyyuXysbWc
g/lal4rkq01v6Y0s1bCtcvUuqQwv5Kv6lZ6eVKTGxUbxTb/Gxcal0m31qhE4AHhZ5Pt38YNo1tRY
+NDeeLIx1aCpscIvxn9d8ZPzkUp/CPCNzlvhDx++rqmxfDvnA6OlqXB446nyefNatvhjt5bWq6N5
G0t3U3Nz4YGRXpyD9fWF52At+7e5qZbPXD5vYw3nQlMN8zadLLxYpRf7KJVqruEz13LdaK7h2DjV
UMO8teyjGrZz8cU5X+hq2b+tLYUX55MNDTXN21p4rcsXjeLqnWq45jQ3NtW02Cjdv82ld8+vhjfX
NPzVIXAAAAAA4QkcAAAAQHgCBwAAABCewAEAAACEJ3AA8LL48hV3K8upyP7+wej0dCrycPnx2sZ6
KvLs2bOJuZlUZO7Rw62nha+4y/NOLcylIlML87ulr7h7ur39oPT1hyMz0/v7+6nIi9cfrqYi96cm
Dg8PU5GFpccbm5upSJ43lZqaf7C9u5uKjE4VngjZ+OzMwUHhthqbLp93dHoqlRqfKTwBv5x3ZiqV
Gqlh/47U8H1HJwvft5rdnyz/zLXs35rmnZ1KpUZrODbGZsvHjkxNpSL5SnV/qpb9O5WK7OYbyvyD
VKp4/25sbeVrbCqSt9XdicJ5l9ZW8z0lFcmLjYnZ2VRk/tFiTTf9B4U3/VfNie6z5e9tAoBv1qOV
5eamps62tkr/w/nDpaXf3r61uLyUSi2trjQ3NVedNy9W/vPjW8tra6lIXp8tra6dbm7paGurNHD2
4cKvP/pw7cmTVOTg4GBlfa2tpaWt9fTxR+VPOz3/IM+bl6SpyJfzbqy3t56u9HLcPGpibvY3t25t
bheuC5/v7eVt1XP+QqXXQLxYxU7n4+rpzk4qsrO7m9ey+fu2VPmv7/f290amJ29+9sl26bx5Q23v
7Hacbqv0apLnz/fuTY7f/PzTndKw8mRr89nzZ/lgrvRqg6N5//fOZ/kRKxXJO3dvfz/PW+k1ELnx
fTE+9tEXn+cPkIqsbmwcHB50trVXOq52d3fvjI18PDycd3Qqkk+ifJXqbO842dBw/FH5MP70/t1P
7t/bPzhIRfKFrq6+rqu9o6HKvPkUuH1v+PPRkYPSyJifRRvqT3R2dDRUed3GxtbmreE7w+NjhzXM
m7fwmbaOEycq/Dx47cnGh3c+G5maLJz1xc0oH8ln2tsrvSg6P67f/OzT8bnyKPN4ZSUfyVXnXVpd
zfNOL8ynUnnexpMnO9s6Kr2/Kd/0//vT28VxJHu0nBcbjQU3/f/65HYti40X8zb9Py82XjV1b1+7
kQAAAAAi8ycqAAAAQHgCBwAAABCewAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAAABCewAEAAACEJ3AA
AAAA4QkcAAAAQHgCBwAAABCewAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAAABCewAEAAACEJ3AAAAAA
4QkcAAAAQHgCBwAAABCewAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAAABCewAEAAACEJ3AAAAAA4Qkc
AAAAQHgCBwAAABCewAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAAABCewAEAAACEJ3AAAAAA4QkcAAAA
QHgCBwAAABCewAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAAABCewAEAAACEJ3AAAAAA4QkcAAAAQHgC
BwAAABCewAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAAABCewAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAA
ABCewAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAAABCewAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAAABCe
wAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAAABCewAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAAABCewAEA
AACEJ3AAAAAA4QkcAAAAQHgCBwAAABCewAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAAABCewAEAAACE
J3AAAAAA4QkcAAAAQHgCBwAAABCewAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAAABCewAEAAACEJ3AA
AAAA4QkcAAAAQHgCBwAAABCewAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAAABCewAEAAACEJ3AAAAAA
4QkcAAAAQHgCBwAAABCewAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAAABCewAEAAACEJ3AAAAAA4Qkc
AAAAQHgCBwAAABCewAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAAABCewAEAAACEJ3AAAAAA4QkcAAAA
QHgCBwAAABCewAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAAABCewAEAAACEJ3AAAAAA4QkcAAAAQHgC
BwAAABCewAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAAABCewAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAA
ABCewAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAAABCewAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAAABCe
wAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAAABCewAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAAABCewAEA
AACEJ3AAAAAA4QkcAAAAQHgCBwAAABCewAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAAABCewAEAAACE
J3AAAAAA4QkcAAAA6rE9kAAAA1RJREFUQHgCBwAAABCewAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAA
ABCewAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAAABCewAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAAABCe
wAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAAABCewAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAAABCewAEA
AACEJ3AAAAAA4QkcAAAAQHgCBwAAABCewAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAAABCewAEAAACE
J3AAAAAA4QkcAAAAQHgCBwAAABCewAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAAABCewAEAAACEJ3AA
AAAA4QkcAAAAQHgCBwAAABCewAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAAABCewAEAAACEJ3AAAAAA
4QkcAAAAQHgCBwAAABCewAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAAABCewAEAAACEJ3AAAAAA4Qkc
AAAAQHgCBwAAABCewAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAAABCewAEAAACEJ3AAAAAA4QkcAAAA
QHgCBwAAABCewAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAAABCewAEAAACEJ3AAAAAA4QkcAAAAQHgC
BwAAABCewAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAAABCewAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAA
ABCewAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAAABCewAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAAABCe
wAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAAABCewAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAAABCewAEA
AACEJ3AAAAAA4QkcAAAAQHgCBwAAABCewAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAAABCewAEAAACE
J3AAAAAA4QkcAAAAQHgCBwAAABCewAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAAABCewAEAAACEJ3AA
AAAA4QkcAAAAQHgCBwAAABCewAEAAACEJ3AAAAAA4QkcAAAAQHgCBwAAABCewAEAAACEJ3AAAAAA
4QkcAAAAQHgCBwAAABDe/wEAAP//+woNKgAAAAZJREFUAwA12CDXfz5koAAAAABJRU5ErkJggg==
```

## File: `reference/390x844-demo.png`
SHA-256: `d64a956fa35972dec1f183329a0a4714fc508bc0033e01d14bcbf675d3905681`

```base64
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
6ZQBzvdXifambb9NfcaibNeNv1xuYeVuv7C54vtCzqCBk+cm72Xmzr/8pS4v/x//bBIzHdZ7uaE/
Xpc13SmzZYGulfsmbwtrvFQvXzp+4ruiDvaaIH/PxdySim7BQE8HYrzaflF9Rtrpb0qLCm5VN/F1
10V9/I7L43+VfptVkFtQU99NZS/sb/ix99GEDGY6RCW8F2r6oOhqwT/+8c/i221Di1lYcwNezbTN
XQM8mZ0l/yxrl0yXD3ibD01I2OZC6SzKvZZb0oOau2391WsL62tu90gmFulItrjavNJcdv1qSQ9i
5bLB31G3qbqic2ho4JGF99oV+rySsjZ53aTZb9i33aI7+9K3twXjq4eW6UZ1z0gxdF+73lxUkVvR
LH5Cs/L7z4Sdbmjr9a/zCjiPzQMCtjrraz/uKZOdxfXI78MPPvI3Gqgv/eabf9Y80nfb5L/ejF9R
1jbwBHlmzLyXRFvMRBGRgK/eQZm2c9BmN/q987EplxqIF2xuQX3fkejAHX721aPqLuVc+PxwHv42
QPLvDBgc3+lm1fxx7PliQshLa8Ws5F2rXE1vNDeMvJ/bSv9youAObtFpL/rsxFLThLUhfsuq/6dZ
LO0tO5NSNnLj3Ow8pz2/T/TxcmLWFY96cO6u+Ex+LdKLa2XUDjuUkxsb963shVxUVD2YlLB2h29B
1aW28cU81M5pbhdJ3cRttWW3RzaHlxs4B2v/J+VIgSzx1Xz0eJSTrx2z7PsR/0iDtRdSZS86Iiuc
8K6i2cOiI8f+Uix7TxbUcT784J2gzc7FZ8oE2vZBU5ydkKvD7QWpcQUj3/IKLnlEJH/o4m+Vd6d6
1GiifGstUyviH0H1N59duE2krYf4Om12Yc1FJ1KLiBdje35qhp1z1CpPqxucO0MUM/cgT6Pu/BNx
ybeJpOVVlLVHJ0Uo9hynmLrsmD5jOzOOnJBVCa2qdp3kAy7OzXjHU7bxfkFdG/MP77iusqI13BFr
lC3dxRc/y5b1zgq+SXe2e9/V3YpZX93TzOEMYNjibk5dmaJzoetpvxTtrrlw4uLItbeLERVQmEZW
TOndS1+fHk2wqnBT5wNCM/PdtdYaq/ss/kSuzMtxfnHDO8ejAnY45nO+V+NiYDRb5IH3++5wz6ot
aO9pyK/u9PTxWmNWIXOYrOvs52KGNX9Wdn9Sr0XHTKNn1LUP8LNHGk7HJ8s9MOeXNb9/PMp3ZANy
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
```

## File: `reference/README.md`
SHA-256: `0f94aee25033e611a4db1f10114f168a749b71ce97371d344d236cc6b05be667`

```markdown
# The Cut Changes Everything — screenshot references

Headless Chromium 159.0.8154.6 on Linux; device scale 1, en-US, light color scheme.

- `1440x900-hero.png`: desktop opening.
- `1440x900-scene.png`: desktop plate 03 at 62% progress.
- `390x844-demo.png`: mobile activity with its second comparison selected.
```
