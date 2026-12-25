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
SHA-256: `0416dfb14efa3dd2a4d5c7ace27104af38af1dbb070cb7aae6bbe30475e13804`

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
SHA-256: `0816db279b1cb5955365d1d8ab9a29025d965b32e4db33cd3bde8e1fc1c37243`

```json
{
  "name": "scroll-studies-the-cut-changes-everything",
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
SHA-256: `aff137dd6630296f641dcd1d3f8223edf3a8c7f6a8dbd254d50e2ee9ccc93306`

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
SHA-256: `6ffaa35b81cedbf5506dcf9a69a055bd0b78632884790f9ed79175ab540f2467`

```base64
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
YMqE4TQU0NbWIvVFIzDvEQP6uTstW77xNU5CpPvg5zveuG09vw88R9/ndPPxHrRlx36asPz3339E
SaZPHj1jyhiOjjZpMKM23MoIjMjmu6WcjLhYjzBIPWkYOvaTdbCzU/Yny84VJ52KS/cebung4W4R
8TRiqFF+2p71acddZjq5mptlp+wIqbrwSmHqjlUjglKqDsHo1McnaPFge2+fIaeD9jy9Wz23GRXp
huRe+Ppfl4WlPBuzoMG14nGyKzt+eh4zZtJAoSj5cGBIWHhKIW3CMrAa5T9/qadDwMLBSfPCbtbp
u5tUwX2rkZbd5El+jtoSYcSCeRsjKtIHloXbkh/mj+bRH6vc0KCb30JZbEF3e3HQzghZd52en/cJ
WjLGyXHMkhlpE5fHyZ6sgs2eMXN0yDy3c9ryw4qPcaj3EzdzdcmL2TktsOKxWHo9xs9b7WdrPcy7
/35BZfrAMnb286fpRklUSODC3Wnip8cnYL2frSLnGSTZ0cEfHklKK3z+/DgWNuP8581zdfcdHxG1
/IrcEjBsnoO7MGrZjI17Ukplx63PpNXLhls7Dp/kGLcksvK0ZXlWTOh076CkFzmRhqmNh3/gLC9X
b1/XuMWnXxocIf8OWbxRfpNoupF56uePgs5Wxn9cl2mrg4fby0bEMOxseVbskZD75dZ9bA2lwgPr
Nr5cZJRGRdOW0nRDlLhl+bYtkZmyg8lq4zZ+VpCfw+iF0y6locBNY3ubQDMybFDvTau/qne68Zxt
l447f/2ukxWPKJtRG4MfvvHfvvHbhqcbz2lqsiePH3Fk99oPp46lpz1Jk+Fo11lumwtxVwmA8rz1
1lsOXeW88e4/EGEhJ+oL/+nffOlX73TjuVHDPLau/UZXV4fUl2YrNr2TNcsD4s7s+nbJJ33cuisr
3ahqQD+XbWu/8Z3iTV63Lz+b8dknU+uRbjynqdWKdoyXf+Ov+LgbRbzTzmTbL8sWzJ3WkHTjOX19
3VXfLwiY29ixHan4I/7H5h+WfenX8HTjOZog0DMTB/5c7SVvBpwibDp32L1t+Ty/yUpJN6qhIS99
j108teP7r+f2dLYnzRvLyE12VplkJkQk3ZddIE6LChdIaW9vyEBefX/HyoUpVTrSRNa7vnk6NORo
DuFY9rcxevrxZGwzqo8RvS5+/aoFu1Oq9OTLRWlplTfnWHn4DjUnotjlQTuPpzztDEtpthKycX82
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
wX83Zkyd6OzMCHIAriPug6fMm9gQFpdnbFq75u3X33ryvx+Luf2ZZz45YFSCCl3YvE/+vX5BZEPH
Ek30s+8k/fhFyo+fvnGLl84n8qnOSQXNAAAQAElEQVS33ozf/sW+jR9s//7fm96aHmErVJmwKv6Y
6dKfYfGLe3bh+g3vf/bWf//0pb8mfTir4SJf6Cc+t8m2ty82X9p8Q+F7y/O7tiy8v3FKq76T3t9g
K5byia3dxMW99o1d9OH769+aFd3w4op3bE9uuFOTu3X52w2dbkLvWbBp+392bX9n8W22XzBt1V/e
Tmymz3VZXuqxfNtvF7PgnV0bP9j87X9Stry/4q0npoVoWnwZlsMfvb0xy7bUJeZJ26/2/pPDG5qP
5K54e82hy35978i5r70Zv+Gdj+fHhQ+d9MAI2z3F4sQtO/OUbKYibcfBhv0ETZ4e3vIQG9qw25/4
+JVJoeczDltSYz577PDhY3kWAaBtCDh6ldVrNtsvcM+dk6/swVFZWfXlVx0zrcY//7XefoFbbxkr
Os1PZt7W7PIdu/b3plEnvvl2p/2mOrdOGtsvsM+dU26+bLkhrzD+hw4eA6WiqsrOWkdHtWizyRPH
XPkYOCBYoFerqqr+Nj7RfpmH7p0qOtTDD84QAHBd0fW755U3P342Ntq7ycLy3Pj3//zK1tP2mnLo
+0UHWPeu+XjhosWPPvbSs8sOGhqvtfNyMy9trOFz56MvPzQizMd/yMioML3oIC5xT815IMo/bMSU
uyMbZoUrP5tbbBHmwoSNqY0JQ3Hi6mcf/5/7Hn/ro/2NuUZR8v7cK38jnU+Qr22UdmvSJ8sXv21r
w7I3T4SNGNEwwGrzyjIStjU0uxCRs1580ParTXhwzrzIhiXZe9ZlNI1RXGKf+uVzt4T5+vQbPS7M
V99v8oNjbPfcylM/+z63rDjzm+9zbaUGT7p7sP3pabRBtz/xwWtTGjKOpc9+kp6bnbD46d+/sCqr
TABoE8bg6FXyC4rjf9gTd/OYlgoMixw8TFw+h8s33yYo1xiiI2zfuTf9RLadkTjGjx2uXLJe45Qx
zerb11e5K3vlciXa+Nfqax1epKdZuzH+5z+7z06BN5c87+V1+R2CDm++oaiqtlcp0ji29S/MmFHD
rhx8V/HO+ys742xBj/LvLzbdM2OynQIDwoJnPzB95eqNoiMoSSjBGYDrkc5r9EPPr3zoeXNx5t7E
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
```

## File: `reference/1440x900-scene.png`
SHA-256: `1d4d31e6c6a1986c3197c3a1adbbdac814998938f930f43a0bc8907526aa06c6`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdCVzT9+H/8Q9HEgQi
aIJKVA5FECt4QFvBetV6dFW7Oa219phdW91f51pbO537tbWbnZvOdq5utnbSQ1ut1rbqWtHVswJW
sAoogiCHmngkFQygCYj/b0ARAyIJHnzh9XykFj75fvP95ptvSD7v7+dw790tVgAAAAAAAMiZqwAA
AAAAAJA5Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAA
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
AAAgewQcAAAIAAAAyB0BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAA
ANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2
CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIO
AAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAA
AAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAA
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
AAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAA
ACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADI
HgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfA
AQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAA
AAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAA
AED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQ
PQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+A
AwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAA
AAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAA
AIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAg
ewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyJ67
AACgyQgLDO7To0e7thoXF5eGr3W+uDgz91jCwR+Fs+7p2q1XWJhfW41Da50rKso4lrPvUJpwVu+w
7j27hWp82zi0lqnw3OGc7P0Zh4Wz7r0nIrxL1zY+Pg6tdfYnU1pWVlp2lnDW/ZG9pJfYoe1evnz5
zE+mg0cyMnKPCWc90De6e3AXr1atGr5KRUXF6Z9MPx4+dLQgXzhrUPS9IQGB3p5eDV/Ftl2TMeVQ
es6J48Iprq6ug++9v0unzo4+X8PZsz+kpRac0gunKNzdpe0Gdezk6eHR8LUuXarQnz2dePCA4ewZ
4RSVQvng/f06d9C18lA1fK3yS+X6M6f3/PijdHYJp0hPc8i993f216mUyoavVVZWfvK0Yff+lJ/O
FwmntPb2ls6rTu06KB3ZrtVqPX761K6UfdJfS+GUtq19HoiKlrarUDhQfbBI2zXodybvK75QKpwi
fRz079NH1669u5sD271w0SKdyTv37b1gsQin+Pu16xcZ6eh2Sy9ezDt5Yse+vWXl5cIpndr73x8R
4e/X3s3NgevQJRcuHDtxXNqu9EYWTpHeudE9evr7+Ul/QBq+VnFpibTd7T/sFc4K6RzQ956e7dtq
HN1udkG+dF4JZ4UHd+nVPfzOf9mICAmNCA298182WhRacAAAmpD7Inu112gd+sIhKr/xR/eM8Grl
KZzVr1dvR79wSKSKulRjVyoUwinS97l+vfo4mm5IpFVie/d16OtgTUp3d2m3HU03JNIh6t83SjhL
qm/fH+HwdqWTQTolYns7v902rVtH9bjHodq+qHx1/LV+0gsknNVB49e7ew+H0o0r2/VrF9UzQjir
c/sOEd1CnXi+Hdu3l+JF4ayADv49uoY4lG5IpFpc5w7+vcK6C2cF6jqGBgU7lG5IpFprgH/Hnt26
CWd17RQQEhjkULohkdKBoE6dw7t2Fc4KDQjq0ilA6eB2peW7dg6Q1hXOkvY5uGMnh9INiXR8pKPU
LSBQOEt6jaRXyqGUQSKdD2FBwdIOC2dJ56QT25XOf+ldIL0XhLOi7rmnUwd/h9INUfnXVXrXS+99
4az7IiKlvwCOfqxIf98iQ7tLf+uEs2J695X+0jqxXemvq/S3XThL+tt+V75sSJ+hd/7LRktDwAEA
aCqkLyttHa91V5G+pnRx9rus9OXM29PJ7ytubm5BOie3K30ZdbR2VHO7Tn+XDerYWVpdOEXaYae/
y3bp2NnRb5PVvL08/dq0FU6RKqLCWdIJ2drLsYSiWlDHjsJZHTRap7/LNma70knl9HYDG7HdTo2o
mHXp3Fk4K9Df+X3uEuD8edWlEedko7Z7l/Y5oBHnRmNeowDd3TknnX4vSOlzY0IKp9/7Uj4i/c0R
znJ6u9JfV6c/9G3bdfbckL5sSFGFcEojv2w05kPf6S8bLQ1dVAAATYXTtd8rq7s2anXnt+vsbl++
LBrDzdXJkOLyZSfbMF/ZrpuTV0cqGrddaceFUy5VNG67LnfhvJJOKjdXp4+z8yeW9B26/JKTTesb
8/5tzJXJxmzX6YNs265wfrt350+V7cKm81u+LJw/r1wb8Rq5ujj/Grk1YrsKZ1Ng0YjzquzSJbdG
bNdp5ZcuNerz9y6d0E5/6Dv96Vmlwtn3gqtbo9oWNOY92KLQggMAAAAAAMgeAQcAAAAAAJA9Ag4A
AAAAACB7BBwAAAAAAED2CDgAAE3FT0VFefqTwilWqzXjWI5wyinTWYPxrHBK6YULRwtyhVMKTuml
pyycUmg+f+zkceGUowX5JaWlwilnfzKdPHNaOCUj95ilrEw45cTpU2fPnRNOSc85eunSJeGUnOMF
54uLhVNSs45cdna8z8M52RcsFuGUtKxMp7ebdjSzosLJdVMzM4WzDmZmCGelZR4RzjpwpBHbzXJ+
uz9mHBbOOpDh/D6nNmKfDzZmu414jRpzbhxsxHZTjzp/seVAkwAAEABJREFUPh844uR2pXdumrPb
ldb90dnz2WK1ZuY5+UF26VLFQWef7/mSksZ86KcdzRJOMRaekz5ThFMqv2xkC6foz5yWPkOFU2xf
NvLzBBrApXe3WAEAQNOgUih7dOka1KmTQ6PunzKZpC+FTldEJa1UqvAu3YI66hwak11/9qy03WJn
wwKJp4dHz5DQzh0cmxfw+KlT6dlZpRcvCmd5e3pGdAvT+Tkw4atU683X6w/nHHW64l213V5h4R00
moavUnH5cu7Jkxk52ZYyq3BWa2/v2N59vVq1avgq0rf23JPHDx/LKXM2lJH4tm7dKzRM69um4auU
V1Rk5+dnFeQ1ZrsaX99eYd3bqFs3fJXy8vLM/LzsgrzyS85POtOurSYyNMzHkfkXq7ablZ9X0YjJ
bvz9/KTzWe3IZM/W8rIjx47lnChwOtCRdGzfoWe3bt4eDpxXFmuZVDs6dvLE5UZMdhPor+sR0s1T
pWr4KqUWi5Sa5TtbmRSVs9UE6zr16BqiUjow5U3JhYuHcrKkP1nCWa6uLl07BXTv0kXp7sB2zaWl
Uu3XcPaMcJarq2u3gKDuQUHu7g5MOllUXJyalXnG2Ups1Xa7B0mfRkHujkzFcs58XkpzTIWFwlnu
bq6hgQ5vV0oK0rOPNma7CoVCer4hAZ0dmi5H+tA/lHO08Px54SznvmxIH/rSduX4ZaNFIeAAAAAA
AACyRxcVAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAA
ZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj
4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgA
AAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPXchJ56D
X5v/9mg/24+Wwtz0lE/fX79hf5FV+lXp/8SS+bN6Fix5dn5cVpndat49R32w7PEwVcmeeXNnbjJW
LT952fwZEcqai+V+9vrTi3OKvQN+u+ytZ8OulVtSVjw+Y1uetd5d8/YfN2f6jOGBarN++/vvvra6
oNhWqgga9cLi2THBKiHMZzNTkpa9u35Hfplo8PONmjn37Zjs2VPjEkxObP0qpf+4hW/MjfW68gQF
AAAAAADNjRxbcFhzExK3pxdpo4bOnT95RKDiZssrtKHhOpXVIrzCYgLVVzKNotRN8Wu/2LWnMrfQ
J+xa+8XmdYnGGiFGYfKW79Z+Id02r9qSb77ZJiJ+OeWV4YEiLyPTohsyfcrkvp5V5ZpQP5UpO3lH
crJeETZ49NzpUf5K0UBK//Bxg7S5O75LNTm39Sv3Bg2fMCXWSwAAAAAA0HzJqwVHlaLk1XFvpShG
z//bm4MDI3SKjfW3iVB6SrmGUp+ywRA+JjQ8TJ1iaw1hLU1ZvyZFeMbODu8fpEjdtOatrUXXrWXO
3/B+3MZ80SDe/oOHBajMyfNfWZoc+sLHb8UMGRwYtz+jWJSmLH7jkcW2RTQxTy5fOFKrVKhEAymC
Yh6MVma/t8lQ7OTWK599YOSU5yNFpt4cphMAAAAAADRTcgw4bJSawIggLyGMZvPNenyoA2NDPc1Z
KTvSfUc+Hx7lr0gwNaCTiDpwzAuTI2wtN0rTNm3cmF5az7JKtV+wRilMRhHRL1oY9RYRHKjVKkVx
ZYMQzaAXVi8aqJX2NW3z/KVJN+nqUs07YMTYEGvi0u0369JS39aVPkOeebK/NWnhajH1dQIOAAAA
AECzJceAw2/8kvfHV/5kSUvckXeT+r93YHiERmm2empEiUXVNbKnVpluaEDI4Bs9fGi07YeS4Kzv
4tNL61tF6aNWC1HsE/v4hDBDqi1YUHtW90Qx56Vs2OjZPyY6LGLAuJhde7IKGjIKhiZq6EidcfPi
bNNNF73x1jUxY6cMFnv+sj7ZOloAAAAAANB8yTHgsOYmJCUbSq2G7PhNSWk3SQsUwRHhOpVQDX/2
zeG231VRgZr1hpsnHOaDr01e2NAuKtZSs+0BjZ9OnZ6pG7E8RlitZdVbsOan/PPNlPf8I+cue3XM
2KGRm242YqhEqR0yNlKZtqb+liM32brtQfoFC2NezOipmnCNVNJ35PiYlasSixrYiAQAAAAAALmQ
6RgcK99KbEDNX9haN4T19VeZM1Ys3pxm8RzyzOQxoZFh6iTDzdtFOMBqLTJKD6jxD9IojIEhUp5i
1hsrQweFt0ZYTba4wWousZV4e6obMMiod8+h4yLKEualNqQ/yw23Lm1IZetrM2R04JVFw2JG9N28
loADAAAAANDsyHUMjrqp/Ac//6R/ZXhhzUuKW59h1gTGhnpZ8pLjt6RkWT2tUaPH/DIkOtBzh+lm
+ci1MTjKzFmJn27KMdWTCpjyd6Tox/8yetaiV/Xe4VpxdsPOfNteePtP/sfc8SpDapbe7B0yJEiY
UzIyb56t+ESPitLpkxamFImGuNHWrcZ1U6esq1xEM2jyx4uGWj57/bmlTBMLAAAAAGiGmlfAIbwi
Bw+NrPox8+yG9RkiKDJMK0yJBZXxRKk+XW/+ZWR0jFa5v+BmrRiqx+AQlhT9RingqG/h0uTlcUs0
kycPDg8z6/d8uHJZYmU2YS3KyjKK0SH9g0KE+Wzqlk/ee3f3TRtlKAMjx8V4pi7fldbQKOIGWwcA
mWjr46t0dxOAPJ0y3dJ2oTfT2d+3W3A7AcjT4exTp86cF3eKu5tbeGAnAciTufRC3qkzAo5w6d0t
VqAJUURMm7t0uP61qe/vMAgAaAl6du3m7eUpAHnam5p6WVwWd8qwB7qPe6SvAOTpw7WJiftzxZ3i
5aF6euSDApCn/FNnvklKEXBEM2vBIX9KT6UhI+7dXcmkGwAAAAAANBgBRxNjLUpZv4aYDgAAAAAA
h7gKAAAAAAAAmSPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsE
HAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcA
AAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAA
AABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9twFAABonG4dXHsHKQQcdMJ0
KfFouQAAALgVCDhwh0x4bNjsWc/Uv8zsuUvjtyQKAJCbVkoXv9ZuAg46X3pZAAAA3CJ0UQEAAAAA
ALIn1xYcm75a3LFjO9E4VqvVbL5gNpf+9NP51PSs/Qcyd+8+IAAAAAAAgNy06C4qSqVSo5FuPkFB
/n37hv3q6dEXSi/u3nPgm80JO3ftF7ilMrPyV332bc2SgQP6du7UXgAAAAAA0GiMwXGdVp4ew4f1
k24HDmT+4bV/GQwmgVvkwIEs6VazJChQR8ABAAAAALgl5BpwfLVxp6+Pd82SIYOidTq/miXFxaVf
b9xZ5+oKd0VQkH9QoH+7dm3rXKB377BVH//pj68tS0hMFU1Mmzatfz15dM2SYvOFZcvXizuid+/Q
hx68t2ZJVtbxDZt2CQAAAAAA7h65Bhwf/Odru5LQbgF2AYfZXLpo8ar6H6d1a6+ovuHPPPmzXr1C
7e5q49v673978cWX/773h0OiKfHx8Zo08eGaJWfPnLtjAUdYaKDd1v+3bR8BBwAAAADg7mrps6ic
P1+yfUfyr5578w//9y+9/qzdvR4eykULZnQPCxIAAAAAAKAJY5rYK77dnPDkM69LeYddubfa649z
nhUAAAAAAKAJI+C45lzh+X+//0Xt8nvu6fKLRwcLAAAAAADQVBFwXGf1mi2HM47VLn9s/EMCAAAA
AAA0VQQc9jbHJ9YuDAsN7NBBIwAAAAAAQJNEwGHvWK6+dqGLi8uwofcJAAAAAADQJMl1mtjbJ/1Q
Tp3lISGdBAAAAJqdMmtZWVm5tay8vKzc1dVFpVJ5ebcSAAC5IeCwV1RUfK7wfBvf1nbl3l6eAgAA
AHJWXl5+9vS5s2fOFZeUlpZcKC25WFp6sc4l3d3dVB4qDw+Fh4eUeCg9vTzaddC0a9dWAACaKgKO
Opw5c652wNGqlYfAHRccrHt09KCuXTrq/LVdunQqNpf8VGg+e7bwSGbujweyvtu2T9wKAwb0Hjww
qkd4cGu1l1rtqVZ7Sd94iqVbcenpM+cSk1L/++2en346LwAAgDxJQcbJk2f0J8+cOWW6dKmiIauU
l18qLy4tKa5RlJqt8lB2DujQuXP7du3burjS1xsAmhYCjjq0bdO6dqHZXCL9+0NCnEKhqGfdRX//
ZNXq+Bvd+7OH+89/8zf1rF5QYHj0l7PsCseNHTp3zuR61vJr1+bHfStFvR4e/btTp0zCcW/96TcP
j+xfzwIPPXhv/Vuv80ndVO/eob9+ZvQDD/SpWeit9pJuAZ07RPXtPmniw9nZx5f8a83u3QeEU7y9
W73w3Ngxowb4+Hjb3eXp1Uq6SVdppFQlpl/EzBcn7Us+tGz5+v37MwUAAJCJ8rJyKdfIO6Y/ZTh7
+bJoPMtFa3ZWgXSrTjr82mtcXV0EAKAJIOCw18rTw8+vTe1yLuDfSSNHxMx77XmlUln/YiEhnd9e
+NKbf/7Phk27hIOefvJnv3pmVO2mOjdyb/Q90m337h8XL/k0L88gAABAE1ZSfCHj8LG8YyfKyxvU
XsNR1UmHUuke3KVjj54hUuQhAAB3FQGHvbDQgDrLj+YcF7gjnnh8xKyXn2rgwm5ubvNef6HofPHO
XftFg/3pjamjHnnArrDg+Knk5Iz8AoPhlEmj8fHvoO0VEdKrV2jNZQYM6BMREfLqnHf3JR8SAACg
6bFFG4dyjuWcrKi4LdGGHau1PPNIfk72idCwgLDwLsQcAHAXEXDYCw7U1S68fPnyjp0p0g+frt7i
7n6tv2XM/RFdujgwu0purn7VZ99W/+rt7fno6EE3XetodkHNtTw9W/3i0cE1FygpufDVhh31P0hJ
yUXhlO8TUn86d631SpdgW5eNmgtITyoh6WA9j3DunFk0WL/7I6rTjbNnz+1LPnws9+RJ/VlfX3Xn
Tu0DOrXr26e7p5f9wOZ/+P2v9v+YWdWN6KbeXvTS4EFRNUtMpqK/Lvxo63c/1F7Y31/zh1d/VbOn
jLQn/3znldfmvbdla5IAAABNxh2ONmoqL790+FBuVmYBMQcA3EUEHPZG/WxA7cKsowVVXVTeWfJZ
zfK/vjXdoYAj40iudKv+tWvXzg0JOA6mHpVu1b8GBfnbBRylJRcXLV4lbo9vvt0j3ap/nfDYMLuA
Iyf3pHNbv1xXX9jZs56W/rVYypav+Oo/K76uvUDv3qFLFr+sVshyPhQAABAASURBVHvVLGzXru3j
jw1b/p+vxM3Me/15u3SjoMAwZdqCGw1QYjCYfvvS36c+P3bKC2OrC1UqxbzXXsjPN2Rm5QsAAHC3
SYnG0cyCQ2nZVmuZuHuqYo6cnJORvUK7dO3IKKQAcIfxZ/c6vxz7YN++YbXL13+1XeBWc3GxH5Fr
7M8HBwb6X7xoffHlxXWmG5IDB7Je+M1fzhXaD4ny4JBocTNjRg0cM+q6REl6nBf+34KbDr+6bPn6
1Wu21Czx8FDOe/0FAQAA7raiouIt3yb8mJJxd9ONapaL1n1707/b+kNpyQUBALiDCDiu8fHxnvab
cbXLszLzP1/7P4Hb775775H+/evCj5L2ptWz2JHMvM9Wb7Er7B4W1LZtfSOGBgR0mPXyk3aFy977
4vTpBk0us+Rfn587V1SzJCw08PEJwwUAALh7so7kbflmT6Ej/WHvDOPZc9/+9/sTx08LAMCdQsBx
xX339vjkw3m159Qwm0vm/N+/BO4UKbz4asPOmy72+bo6Iqfe1w8IaufF3z7u7e1Zs+T4idOfr/tO
NMyF0oufrdlqVzhh3DABAADuhosXLbu2J+9Pzrh06U6PuNFAZdby73fu35eUXlZWLgAAtx8Bh/D2
bvXaH5/797uzO3dqb3fXxYvWma+8cyz3pMCdUrtpRp2KiorT0rPtCnuEd7nR8n7t2gwc0Meu8Kuv
dwhHfPHltrKy69q+BgX5Dxt6nwAAAHfW+aLird8m6k+eFU1eTvbxrZsTis2lAgBwmzXnQUbVas9X
Zk6q8y5XF9f27dtqtb7t27Vt315T5zIGvfHNtz5I3p8hcKcUF5fGb01s4MJHjx6P6BlSs0Tnr7nR
wk9OfNjNzc2ucOM33wtH/PTT+cOHc+0mjp04YXid068AAIDb5JTB+P2u/eVll4RMnC8q2bI5YcCg
vn7t2goAwG3TnAMOb2/PSRMfFk5Z8/nWBQs/ErizDh0+ZrE0dHiw02d+sivx8vK80cIDH7BvvpGf
bzh75pxwUGZWgV3A0adPd7Xaq4Ez1AIAgEbKzipI2XeorqnYmjSrpWz7/364t19EcJeOAgBwezBN
7HWKi0s3/ff7Dz/5bwMHnsStlZ9/quELF9aaSMXL06POJdv4tg4IsO9/dDTnhHBcQYGhdmGvXt2+
//6AAAAAt5mUbiT/cEjIU0XF5b0JqUqFe8fO7QUA4DZo0QGH1Wo1my+YzaUmU2H64WM/HsjcuWu/
wN1z5uxPDV+49ILFrsSjlarOJe+77x7XWhPRHz/uQJhS7aypqHZheFgQAQcAALfbyRNn5JtuVNuz
+8CgB6Pbd9AIAMCt1pwDDoPB+LMxLwrIh7nYgfG3LtYKOFxc6l4yKNC/dmFBgTMBR50RTMeOfgIA
ANxOZ06b9uz6UchfRUXF7h0pD42M8fVVCwDALUUXFTQhZkcGGK/dguNGfFp71S58/f+el27iVvBp
7S0AAMBtU1JcunvHfikaEM1Cefml3dtTRjzSX6lUCADArcM0sWhCKiocGDHscoOHF/Pxub0BhK8P
AQcAALeL9Im/Z/eBsrJy0YyUlFzYm5gmAAC3FAEHmr/WdbXguIV8fGhiCgDA7ZKelv1TXWNgyd3J
46czM/IEAODWoYsKmr/LdTUM+d+2fadPG8WtUGy+IAAAwG1w+pTpUGq2aKYO/nhE6+er0foKAMCt
QMCB5q+4pI6hPb7b9sPm+EQBAACaqkuXKpISUkXzZZs4NjF15CMDXF1dBACg0eiicjcp3N0Ebr+i
opLahZ6tPAQAAGjCDh/KuVB6UTRr54tKjmUXCADArUDAcYu5KxwYDbt1a0+B26/ofHHtwlatVAIA
ADRVpSUXMtJzRAuQdvDoxYtWAQBoNAKORqk9kYdS6UCvHy/PVgK3X16+oXahn18bAQAAmiqp2u/Q
9GryZbGUZR7OFQCARiPgaBSL1T5uV6mUosF0/lqB2y8xKa2iosKuMDhIJwAAQJN04cLFvFy9aDGy
swusljIBAGgcBhltlAul9gFHG18HZgwNDQsQuP2Kioqzjx4PDQusWRjQuYNw1ojhMRE9u1T/+sWX
23Nb0pcwAABut4xDx2q3k23GyqzlmZl5EZHdBACgEQg4GqX0gv3AVzqdA40y7u17j8AdsW1nil3A
0blzu44d2508eUY47uXfPeHX7koPF4ul7J9LPxcAAOAWuXDhYs7R46KFyTqSF96jizsj0ANAI9BF
pVFOnTbZlXQPCxINExnRzV/nTBcVi8W+2Yi78s59FkpXGOxKlAoZxGSfro63G4bdzc3t4ZExwnGD
BvatTjcke39It9CmFACAWyfj0LFLlypECyN9xWqBsQ4A3FoEHI2SkZFnV+Lrq5aSC9EAv548Rjjl
/PlSuxLPVjccrPT9f8/5cd/KqtvHcW+IRiupNVubl+cN51tN+j6ueusvvzRJ3D1mc8l/N++xKxw/
dqi74+nMmFEDav66/qvtAgAA3CKXL18+edyZ9pXNQH4ePV4BoFEIOBolLT279tX7sb8YfNMVf/Ho
4IED+ginlJRcsBsyU6VSuLnV3Yijfbu21T9n55wQjVZSesGupJVn3fOtduigkXas+tfMrHxxV73/
wVdnz56rWdKuXdtnnxktHBHTL2LQwL7Vv0pPaueu/QIAANwiZ86ck77qiBbpJ1ORdElGAACcRcDR
WD8eOGJXMnJ47EMP3lvPKqMeeeC1Pz4n/ZCQmCqcojectSvRan3rXLJ9+2u9YLKOFohGy862bzx5
o8luAzq3r/nrocPHxF0lpRtvzv+PXeFTkx7u1eABvTp3aj//T7+pmSX9ddHHAgAA3DoFLXvc7hY1
dwwA3HIEHI21YdNuuxKVSrHwr7+b+sLY2gt37Nhu3uvP/+mNqdLPRmPhsvfXC6ccrjVZ+r3R4bUX
Gzb0vpptKDKO5IlGO3XKZDAYa5ZIT6pDB03tJYcMiq7+WboU0xTmGfl+z4FPVn1bs8Tb2/Mfi1/u
2bPrTdf18fFe8Na0Nr6tq0s+XvnNjz9mCgAAcOucqnUVp0U5efy0AAA4S66zqDz360d9fbxrlnTU
tbNbRq32fGVmHeM+xG/Zm5aeLW6RbzcnTJo48p4eXezKpzw/9ulJPys4cVqvP3v2bGG7dm0COrfv
0qVT9QKL3l5VesFit5aPj9punxOT0vckHLRbLH5r0vBh/WqWSPuwc9ePNZs1SqHD1Cm/rP710OFj
Bw9miVth+86UJx4fUf2ru7vbb6aMfX3e8prL9O0b9oufD6n+9asNO6R/7Z5aQID9RK0jh/WrOf2q
3XPv3Tu0ZtMYP20bu9WlErtN/Pu99XbNXBe/s6pVK+W4sUOrS6Tk4pO4ef9atm75f74SNzD9N+Mn
PDZMSkOqSw4dOvb2Pz4VAADg1jlfVFxSclG0YIXnzBaLVaVSCgCA4+QacPx89KCOHdvVv4xUHZ00
8eHa5Tk5J29hwCF5/c3lH//nNU8v+54arTw9wkIDpVvtVd57f338lsSuXTvblUuVbbt9Li211A44
tm1PTk/PqdnuoHtYUNzyP8Zv3XvixGlpux11fr/4+eDq5gYWS9mb8z8Qt8jHK78ZM2pAzdr+mFGD
NG19f9h36NTpnzQany7BupoJQkGBYdHiVV5erep8OWoaPDiq5q92z106kvU/gp9fG7sFPvz4v7X7
8c7/S9yJE2dfnPF4zcL/N3WcFBJJMdCRzDyjqch49ly7dm2lw9ipY7uePbu0aeNTc2Fpsf83468C
AADcUga9UbR4Z8/81KlzBwEAcJxcA44mJSfn+G9nLvrn4ldqZxy1Xb58efE7n6789FvROH/524f/
ef//PDyuBfxSXPL/aiUmVZb/58usrFswAEeV06dN7/577exZz9Qs7B/bS7rVXvjiRetbf/1QNDEf
fbIp7dDRl1+c1CP8WoMRKV2KjYmUbvWvu+m/3y9c/Mn584wBBgDALXbmtEm0eGdOE3AAgJMYg+PW
2L8/c8r0BXt/SK9/sYMHs15+9R+NTzckhzNyp/y/vxQcP1X/YolJaU9PfuM/cRvELbXm863z/rS8
/oG+rVbrVxt2/mL8rL0/HBJNj/SSTXr6NSknysszNHCVH/Yden7qW//3xjLSDQAAbjnpIpBUtxct
nuEkzVgAwEkuvbvFCtw6ffuGxd4f2bNn13Z+bX3beLfxba3Xn9Ubzh47pv9m856DqUfFrTZm1MDo
vt3bd9D4adtoND4qlTI376RUac/N00vpxq3tjGPH27vVuLEPdQ8LaN+urdbPt61v64rLl3OOnczO
Pn4s9+Su3QdOnJTHQFlt2rTud3/Pnj26dOrUvkN7TaeOftWNcc6dK8rNPXUkM/eLr3YcO3YL5tkF
UFvPrt28vTyFnEUGuD3QXSXgoJxT5fGpViFze1NTL4vL4k4Z9kD3cY/0Fc1RcXHppq92Cggx9rGh
SmXzHIbjw7WJiftzxZ3i5aF6euSDApCn/FNnvklKEXAEXVRusf37M6WbuIM2bNol3cTdUFx84cOP
Nwr5O3fu/LebE6SbAAAAd4m5iAaSV5QUX1S2ZZxRAHAYXVQAAABw99EDtFpJSakAADiOgAMAAAB3
H7X6audpzAIATqGLCgAAAO6+ixcsApUuXuRQAIAzCDgAAABw9126VCFQ6VI5hwIAnEHAAQAAgLuP
gKNaWVmZAAA4joADAAAAd5/VSq3+CrIeAHAOAQcAAADuvjJruUAlAg6gisJdeHi4KpW2fz1UQqFw
OZJFEor6EHAAAADg7lMo+V56hZJDgRbA1UWKLVykm0plu3lU3lTX/+vu7mK3lkrpcjDdKoAb4K8n
AAAA7j6lUiFQyaOVSgDNjvQW9/Z29fZy8fZy8/Z2sf3g7erZykXS8AcJD1PkF5QXnqeVE+pGwAEA
AIC7z83NVaCSl5enAOTP29OlTRvXNr5ubXxdpR9aedyC97iUhsTc5xG/raSiwoFYBC0HAQcAAADu
PgKOah4etOCA/Li4iNZqF1uWYUs0bKGGUnlbMghfX9eIHio6qqBOBBwAAAC4+2i2UM3Dk4AD8qBw
F5q2bn4aN43GVatxUyjuUKuK8DDFSUO50URHFdgj4AAAAMDdp/bxEqjUykMpgKbKy9PFT+Oq0bj5
ad18fVwdGkHjVpE22u9ej81bS8svCaAmAg4AAADcfV7etOC4wqMVAQeaFlfXy+393HUd3Pw7uKnV
bqIJUHu79uml2rffIoAaWlzAMWbUwHmvv1D/MrN+/4//bdsn0IQ9PCImomdIWGiQ1s+nja9arfY6
c+anM2fOGY2FhlPGw0dy9yVnnD5tEgAAQCZ81LTgsFEo3JVKAg40CV6eLv7t3XX+bu3budWesfWu
C+miOHGy3HCaVhy4hhYckJknHh/xq6dH+fm1sStv166tdKtZotefTT+U8/s/vOvi4hLaLUDt7Zl2
KNtiKRMAAKDp8fBUeXl5lJRcFC2bujVBD+4mVxfhp3WTQg1dB/fWrZt7YWp5AAAQAElEQVT60L/3
R3t8s7XUar0sgEoEHJANKdT46/xpffp0b+DyOp2fdFv/1fbX5j4n/SCVmM0li9/59KsNOwUAAGh6
2rXX5B47KVq2Tp3bC+BuaNvWNTjAPbCzu0olmymNWrVyie6jStjb0oNRVGtxAUdO7olVn31bs2Tw
wKiOHdsJNHlL/zGrW7eAmiVnz547cDDrWO7JY7l6X1/v9u3ajv7ZAL921zXuWDB/uq+vuupntdrr
j394Vlo4Ne2oAAAATYxf+7YEHAQcuMM8PERwoLJLoAzaa9RJSmROnnTLP0FHFdi0uIDj0KFj0q1m
SdcunQk4mr7/m/tru3Tj28173vrrh8XFF2oWrvhw4//94dkRw2OqS6rTjSpubm4Txj9EwAEAQBOk
1fqKls3Ly6O1j7cAbj83N9FZ5xYUqOjQ3u2uzIRyC0X19ThjLL1wkY4qoIsK5KBLcMdHRw+sWZK0
N/0P//fv2kuWlFx4bd77PXp06dzphlc/dP5a0Ry98NwvWre+bvz5Dz/+r9FYKAAAkAmpbq9We5nN
JaKl6uDvJ4DbTKVyCQtRhHSRU1eU+qmULvdHq3Z8T0cVEHBADqY8/ws3t+vmo6pnHA2rtezrjbum
/2b8jRYwnDKK5ujnYwb5X5/dfPn1LgIOAIC8dOrcPuPwMdFS0T8Ft5W3t0t4qDI40N3NTd5NNmrz
7+AuRTbZx8oFWrZmEtqheRs0MKrmr2fPnNuyName5XNzr3XfPXnyTM27Ll6wrFodLwAAQJMUEOQv
WipXV5d2HTQCuA00bV0HxKhGjfAM6aJofulGlT6RKrU31duWjhYcaOq6hwWpVIqaJYeP5F6+XF8X
u33JGTNfebvq5/SMY6+8OCmqb3grD+WhjGNv/2N1xpFcAQAAmqQ2bVu32F4q7dpr3NyonuEW82nt
2reXqkN7N9Hcubu79ItWbd1xQaAFI+BAUxcYaH8l5+JFS/2rSN+Ktu9Mqf719394VwAAAJlosb1U
OnVm2HvcSl6eLhE9lEGB7nIfQ7ThtFo3Oqq0cAQcaOpaqz3tSi5arAIAADRTod0DszLzLl2qEC2J
QuEe1KWTAG4FpdKlZ7iiW1eFq2tLiTaq9YlUnT5TYS5uWX9AUI1WcGjq1LUCDsvFMgEAAJqpVp4e
QcEdRQsTGh7k7t78OxHgdnN1vRweqhg10jOsm7IFphviakcV6TgItEgEHGjqXGt3Rm2Jf6sBAGhB
wnoEt5xG9RI3N9ew7kECaBxNG9eHh3n1jlSplC3667JW6xbRQyXQItFFBQAAAE1L69ZenQPaF+Sf
Ei1D126dlUqFAJzl6iIieyq7d1O6NKXr1xcullkslywXyy3W8ovSD5Zyq+XSRUu5VFIhhIfKvZWH
u0q6qdw9VG6tVLafpR8UyltQRQ0PU5w0lBtNdFRpcQg4AAAA0OT0jOx24vjpiorm385cijbuiQgR
gLN8fVz63evRxvcudHEqs5YXFlkKiy6eP28pKrpYZL5YVGQ5b7YUFl40Fzs/ap6np0JKOjw8FFIC
0qZNKz+Np0brqdV4+mm9lMoGPU0XF9sx2by1tPySQIvSDAOOsNDAR0cP7N07tI2v2qe1t6ub26lT
xlOnTcdPnE7Zf2RzfKK4baSNDh4YFdWne2sfL7Xas41va4ulrLi4VLr99FPRD/sOfxOfUFBwy65F
3OHN1dYjPPiRh/sHdG7fvr2mo87Pzd39fFFx0fli009Fx46dTPnxyHfb9onmbuLjIyLu6eLfQevv
r5WOw/nzJdIROHfuvMFgzDpasH1nSm6uvvZaKpVi4AN9wsODu4V09u+g8fFR+/p4W61lhUW2o3fi
5BlpraPZx/fuO3Sh9KIAAKDlae3jHd6z66HUbNHcRfbuplIpBeA4VxfRo7vinnCV651quCFljif1
5/OPFxUUFOYXFP507rZ8Uy0tLZNuQlQ+eO65mnepvZUajS3s0EqRR9tWWq2X9IOqrkYfam/XPr1U
+/ZbBFoSl97dYkVz0e/+njOmTwjvHlzPMqUlF75POPiPf67WG4xVJf9+d7a0Ys1lZv3+H/9zsGb+
wnO/+MWjgzp00N50yezs45+t2bL+q+2iEW755r7Z8I5UP69ngazM/AlPzq3+dcyogb8cOyQyopuo
15J3V8d9tEk4IijI/8u1C0UjJCalxfSLqH+ZBwY/X1Jy3RTZEx4bNnvWM/WvNXvu0vgtVwKyTh3b
T35m1LCH7lOrvepZ5Vzh+QeH/b+aJV27dn7h148O6N+7laeHuJny8ktHswt+/DHz6027srIKat4l
7cDGr/4uGufNP3/w5dc7BHC39ezazdvLU8hZZIDbA93p7uuwnFPl8amynxhrb2rqZXHnWhkMe6D7
uEf6ipbh0qWKzf/93ny+RDRfbdq2HjYytuUMBvnh2sTE/bniTvHyUD098kHRTCmVLoNiPbTa295w
o7TUmpt7ruDE+bz8woITReXlTa7fh5eXskM7rxEPhQQHt7G7a8fuC4bTcm3FkX/qzDdJKQKOaCYt
OFq39pr96jMPj7h5WOPp1Wr4sH5RfcNf/cOS/fszRaP9fMygqS+MlS7dN3D5kJDO/zf3148/NmzJ
0s+/33NAOOgOb642Nze3P8+bOnJEjGjBevcOXbzwxTa+rYWDnvv1o88/+6hS2dCrNO7ublJgJ92e
mDgyNe3op6u3VCcsAAA0e25urv1iI7dubraffVVPsGVOdYFGaq12GfRAK2+v29hy4/Tp4vSMM2np
p0/qzQ1fq62vh69vK5/WKt82Hq08FFXja9j+9XBXKq8MtCH9Kv1cUmK5cNE2MMfFi+UXL5RdtFy6
UPVz5cgdUskFyyUpWzlzpsRivUlCUVJizcm1fvBRyvw3HrK76/5oj2+2llqtTKrSUjSHgMPLq9U/
33nlRq0JiotLz54tLC8v9++g8b56sV2j8fnPe/9X84K8c159+amJj4+ovcXt25PzCgx6g1GpUHTo
oAkLDXigf6+a1dpu3QKkff7roo9Xr9kiGuwOb642tdrrnUUz+/YNEy2YFJC9+foUlcrhkcBmz3pm
wmPDapZYLGXbdyTn5xuKzCWFhWYpzugSrOvYsX1Yt84BAf52q0tnuKuLKwEHAKBF0Wh974kMaa4d
VfpEdffxVQvAQR393frd56FU3JZorOBE0aHDtlzjrLG0/iU76tRBQW20bT19fT1siYaPh1rtQGNG
Ly+Vl1eDliwutpp+kup0JUZTqbRXRmOJ8Scps7BvSFJnR5VWrVyi+6gS9tLpu6VoDgHH24terJ1u
XLxg+XZL4prPt2Zm5VcX6vy1Awf2HfvoYKnCL/36xzmTM44430buL3+eZteQ4fz5kg9WfPXJqm9r
Lyxd7X/m6Z8989SomoW/f+VpXx/vZe+vF3d7c19t2Nm69bX24b4+rR/5Wf/ai7352gs10w2pZn78
xGnDKaOHUtmufdteEd08WjW2hXZRUcmqz657Rt1Dg6KiwmuWHM449uOBG7a+OWkwHss9UbNk3NiH
bppHSOeJ3XYHDujbuVN7u8V69uz617emV/8qJRQZGcdOn/np3Dlzu3ZtgoM6Bgfr6nz8X08eY5du
/GfF16s+iz9XeL7O5R8eGfurJx8JDQsUN2Autj9Qj44e5O19XSP/rzfulPIvcWPZOScEAABNW8+I
EMPJsz+ZikTz0rFz+5DQQAE46J5wRWQPlbjV4cax3J/SDp1NP3y6sPCGWYBS6RrUuU1gkG9woG9g
gG8Dx/tsPG9vpXSTtlizsOj8RZOUd5wtNf104fSZYumADB1U90gFgZ3dT550yz/BcKMtguwDDumq
+L3R99gVpuw/8ue//Ccvz2BXrjcYV6/ZIt1+O+2xZ381RqoNzp/3m5LSC8Jxc37/K7u4QartPzd1
vtFYWOfyUj32nSWrv92c+MF7c2vWQqc8P7awqPimDStu9+be/+DLmr/2iuxWO+AYNvS+wYOjqn7+
8usdK+I2njh5uuYCUt3+9T8+L60rGuHcufOLFq+qWfLcrx+1CzjSDx2zW6Z+Y0YNvGnAceBAlnSr
WRIUqLMLOFxcxB9+/6uqn/X6s//81+e1x6x9atLD037zmN3mOnVs/9zkR2uWrPz023f/vVbc2Leb
E6TbksUvDxjQp84FioqK7Q7Cg4PvtQs4Plm1OSfnuAAAQM5cXFxiB/SO/2ZPmbVcNBdeXq3uj4kQ
gCPc3UR0lEdwwK2swV24WJaYdDwh8XiRue7BON3dXbuFaMK6aYICfTvqHO6gffv4tPaQbl2C2zZk
4ai+HmeMpRcu0lGl+ZN3wBEd1cPuqriw1VQzn5vy5/pX/OfSz6Uq6KSJD0sX5IXjhj10/2Pjruvf
VVJyYeasd24UN1TLzMr/4+vLFi980bXGSMcv/naiVLU+kpnXRDZXJ6VKOWvmU1Wbnj13aZ3DeeTm
6l96+e3PP3tLq/UVzdGjowdVDWG7Y2fKS6+8Xecyn6z61suz1ZQXxtYsfOLx4TXbthw/cfrvbzco
oJn7+rKVH80L6NxBAMDdU36pouBM8bFTZnUrRXAHdTvfVgK4s6QE/4GBfXduS66oaHKjGzrB3d1N
imyUSoe7u6Ilc3MT/ft56PxvWfXtrLHk+4T85P362n09hK1nurJHd78e4X6hIVop4xAyp1K6RPdR
7k5kRpXmT94Bxx/nTLYrOX++5OXf/6MBqwrp6nef3mE9wrsIBwUEdHht7q/tCj/65L/Hck82ZPWd
u/Zv2bq3ZnMMKWr561vTnnj6Nbt5Pe7K5m4kKOjKkBAvvfLOvuRDN1rsXOH51Z9vmf7/HhPNUdVs
O3sSDt4o3aiybPn6xx57qOYQpA89eF/NBTIyGtoxymwuWf351ldffkoAwF2SmHHm853Hii9eu3Ie
0lH9q4dC27ch5sAd1b6Dpv+A3rt37hcyJ112GjgkStNMrwbhNnFxufxAv1a3Kt04mm3anVCQceRs
7bt0/uqqXKNzJx/RvHTqqAjsVE5HlWZPxmncY+MfCgy0H4hRql3/9NN50TCL3nagm0O1306bYNcR
wGgs/Hjlf0WDLf/PV+Vl17WxDAjwf+apR5rC5uq39ov/1ZNuVEk/lCOarwulF//8lxU3XSynxtgW
Wq2vX7vrJqzKyzeIBpPyFAEAd4Px/MW316etiM+qmW5Isk+a56388Zsfjpdfag7X0iEjHTu3j7q3
h5C5/gP7tGvwdHiAjcvlmPtuTbqRm3/uH0uT3l+RYpduKJWuMfd3/v1L/V/6bcyIYSHNL92oEtXX
o5UHkxY1czJuwfHIw/aDRFy6dGn1mq2iwX78MfNIZl73sKCGryLVVAcN6G1XuHlLosVSJhrsWO7J
fSkZMf2u63j58zGD/v3eF5cvX76Lm7upfy+7+Xioe384VD345aHDx0Tz8uXXO06dMt10sbVfbKsa
3ba01KLz97O7t6OunWiwgoJTp0+b2vNNCMAdZzCVHi6oe1jHsksV2w8aHuzt5vd/SwAAEABJREFU
7+4m+3bLkJduYYFlZeWp1w+bJSPR993TsZMDXwMAKd24t49HYOfG1tpOny7etDnrSKbRrlzT1jO2
X6f7ojt5eDSH2Sfqp1K63B+t2vE9M6o0Z3I9j7t06RTRM8Su8MDBozeak+JGduzc71DA8cSE4QqF
fYfJnY63lvx+zwG7xMHPr83PHo797zd77uLm6rdt+74GHl6HRgCVl6827mzIYlu2Jkm3qp9DQwPs
7u15Txc3NzcpjxMN8/u5S9tWziFXZC4WAHCnrN1dX3+6whLrztRTI6I7CeDO6tGzq5d3q6Q9qY5e
p7m73Nxc+w/sq+voJwBHSOlGSJdGDddSdP7i5i3ZKT/q7d4xoV01/WM7h3f3c3FpQY0a/Du4h3Rx
zz7WfEYshh25XngZMqhv7bfirt0O1/z37kt3aPmBD9hPaXHuXFHy/gzhoM1bEmt/Kg8ZFHV3N1e/
Hbtk3+u1kY7lnjx61OFJSbKyCsrKrmtxExjo/7vfPi4a7ODBrO07U6Tb/v2ZAgDuCGvZpVM/3WSo
pvwzpK64OwKDdA8M6itdLRAyoVIphg7vR7oBR4WFKBqTbpSWlm36JnPBou+T91+XbkjRxswZMc//
OqpHeLsWlW5U6ROpUnvT/LDZkmsLjrC6pg3/0fH2iplZBdKF9AZ+QHp5tQoK0tkVHs7IE4776afz
J/VnOnW8bhZSuxFP7/Dmbqp5D67RENnZTk65evzEmS7BHWuWPPnESJ2/5h//XHP8xGkBAE3PCWPJ
TS+OHztlFsBd0rFTu2EjY77ftb/YXCqatjZtW8cO6KNWewrAEW19XXtHqoRTysoufZ9QsH1n7oXr
B1HS+at/Prp7cFAb0YK5u7v0i1Zt3VkqLjMeRzMk1+wqtFtA7cLsYyeEgy6UXjx3rqHfz2Lu71lz
vtUqhlNG4ZTTp36yK/H313booLlbm6tfefml3Fy9aNlO6s8Kp2yOT7QrkcLyoQ/et3b1grf+9Jsh
g6NldA0KQAvRUet10+99XTqoBXD3+LZRj/hZ/+AuHUUTFhIaMGxEDOkGHKVUiAdiPFydqqsdP1G0
6J2Eb+KP1kw3/Pw8n5oY+dJvY1p4ulFFq3XrEaYUaI7k2oKjQwetXcm5wvNSWiEcV1x8QduwmbqC
gnW1Cw0GJxMHvcFYu4tI97Cg6jEs7/Dm6ldURDtkUVjo5LXKuI83PfJw/9qT/qhUiodH9pdu0tm7
c9ePO3amfL/nYMPH5gCA20elcGvn63G6sL4P1k5+XgK4qxQK9/tjI9u1b5v8w6FLTWxaH3d3t379
e3Xq3F4Ajut3r8rLy+F4o+JSxZbvcrbtyrtcca0Rnk9rj+EPdYnu29HVlQYL10T0UOr1lwrPMx1Y
cyPLgMOjlUqqGdoVni8qEU453+CBG9v41HGpquGz0topOl/Hdtv4qu/W5m6yehHtkMVP55w8+OVl
5QsWfvT3v/7O06tVnQu08W398zGDpJvZXPJ9wsHdu3/ctiPZoblyAOCWG9zLf83OG44zqlK4xnRn
Mgg0CcFdO/m1s2Ucp5y9DnTLBQbrevUJ9fRsJQDHhYUoOuocHnrjrLFk5WepesO1L+2enooHBwb3
jw1wd2fICXtS3BNzn0f8tpKKCnKfZkWWAYembR0zM1utTtYGS0stDVzSp67EwWKxCqfUWX1t00Z9
tzZXv/IymhXYejMKZyXtTX9q8huLF75Yux1HTWq118MjYqVbsblk89akz9ZsPeZ4xysAuCWG9PLf
n206erLubPfnsYFt1E52DgduOW+15+Ch9xr0Z6WYo6T4grh7fH3V9/brqWlY62CgNrXatVeEw39d
v0/I/2bz0bLya+0Rwrv7TRzfs1WrRs3A0rz5+rpG9FAdTHeyeoWmSZZhXt0BR9ltn+zHx6eOtrgX
nb3MXlbXDvv6tr5bm8Ptdiz35MSn/2/tF/8rLr75cGjeaq9xY4d+sWbBB8vmDht6nwCAO87N1XX6
mB4DI9oLcd14o94e7s+OCB3aWyeAJsZf5/fI6IH39evprb4LTSdat/a6PzZy+M/6k26gMaJ6KR0a
nO282fLef5K/3pRZnW54qNwn/PKeZ5/uQ7pxU+FhCq2G5i3NilzH4KjtTnQqq2u6dXc3J98SFRV1
9Phyq/lod3hzuP0ulF58a8GHf3971SM/e2D0zx7o1Sv0plNzRUWFS7et/9s7f0EcI6EAuMM8Ve5P
De02IKLD4fzCvNNmL5Ui2F/dp6tGzZdmNFWubq5dQjoHdelUkKc/dCjH7GwXZof4tlH3uKdr54D2
Lq58s0KjdNK5+3dwoIJ2LO/cR58cKL1w7QpoYIDPpAmRbdrQPapBpK/i/e712Ly1tJzW6s2FLAOO
wsI6mst6qG57Q1lzXRfePVo5ud1Wda1YswZ7hzeHO8ZiKVv/5XbpFhys+9mI/kMG9+3atXP9qwx7
6P7IiJDZf1x6wPG5kAGgkYLaqaWbAORDuu4V1KVjYLDup5/O60+cOXnidOG5Wz+aWFuNj66TX8eO
7du0pUksbgEpH+vb24GpPXbuzvtv/NHq8UTd3FyGD+06ZGAQQZtD1N6ufXqp9u1v6KgFaOJkGXCc
K6yjWu6hcnKmHw9VQy9DFdV1EaCVh5PbbeVRR+JQM7u5w5vDnZebq1+6bK10C+8ePOqRB4Y9eJ9f
uxtO3NW+vWbBn6f94rHfOzdbEAAALY10bVaj8ZFuEb26lZZc1J88ffLEmdOnTBUVl51+TDc31w4d
tFKuoevUvlUrhqHBrdSju9LLs0HZRHl5xeq1aQfTTleXqNXKZ5/u26kjWZszQroocvPLjCZmVGkO
ZBlwmM0lFRUVrtdnk1o/H+EUz1YeDVyyzolI2rZxcrtt6wr7C2uEGnd4c7iLMo7kSreFf//kgf69
f/Zw7MAH+njVNd+KlHG8OP3xv/ztQwEAABzh6eUREhoo3crLyvUnz+pPnpFuVmtDR3DzaKXq2FEK
Ndq176Bxd28+XbzRdHi2cukR1qALmefOXYj75EfDqWs1hY469XOTo7y9nLwOCmGbl5eOKs2EXP9A
nzhxOiDgutkoFAqFzl+rd3x6sFZeDQ048vINtQs7dnRykryOujpWTE/PvlubQ1Pw/Z4D0k2t9nr2
V6PGjR3q7e1pt8AjP+tPwAEAgNPcFe4BQf7STdgug1+6dEm6anbpUrn0XxVb6w43Nzd3N1fpJv3f
1d1FqaTeiNvunvAGjS2anWP6aNXBixevZXN9e/uPH3sPE8E2Eh1Vmg25vhMOZ+TVLuzSpZNwXDu/
tg1cMjEprfZQnZ06+gmn+Ptr7EpOnTLWDGju8ObQdJjNJf/455qxj/2+9hyxXl6t7rmniwAAAI3m
7u6mUilatfLwVnv6+Krbanz92rVt166tRuMj/eql9vLwVJFu4A5QKkRQ4M0vPEvpxnv/SamZbvxi
TPeJj0WQbtwSIV0U/u0dmcAGTZJc3wx1Nj3o6XjFr0d4sMqBMTiKs48etysMCel804kwapPihra1
JrtNTcu+i5tDU3P27LlX/7DUUmti4N4R3QQAAACai5CuCne3m3/D37Err/rnVq3cf/N8dGy/AIFb
5/5oD6Xy9k/NidtJrgHHdzuSy2v1kbr/3nuEg2L6RTi0/PadKXYl3t6e99/XUzho6JD7ahdu/d/e
u7s53A797u/5Sdy8qpujjS9yco4fycyzK3SupRIAAACaIBeXy926NuiCa7euV1pk+3fwnjkjtktw
Q9uho4FatXKJ7sPgwfIm1zE4Tp0yJSWlPvBAn5qFEREhrVt7nT/vwMCZgwb2FY5YtTr+6Sd/1srz
umE7YmMik/amCUfcf28Pu5KTJ8/8b9u+u7s53A4+PuqePbtW/RzVp/uhQ8ccWVvkF+h7RV7XZKO4
5EKdS5aV24+UplIyChoAoOWyWMpKSq2lpRaL9VK5tdxadkm6PCb9e6miQqVwVyrdFEp36QePVkpv
L5Va3dBB2YBbK6Cju2erBl11HjQw6KKl/KLl0qOjwgRuj8DO7idPuuWfYLhRuZJx/efrjbvsAg43
N7fHHxv+/gdfNvAR+vYNi+gZIhxhNpd8uyVx7M+H1Cx8eETM0n9/XrsrwY107NjuvvvsG5t8vu5/
d31zuN3CQgOFg9zd7N+kRuO5Ope8WGo/KpKU99W55P+bOu75X/+86mfpq94Dg59r+OkEAEDTVFJq
OX78p5Mnz505e95cbCktsZRfcmzSRy8p5vD2cBGXpUDEYi23WMqlT0mlws1d4aZQuCmlj2QpE3GX
khFXd3d3hbuUj7hJKYla3Uqr8ZZuDe/1DNQU1s2BcV5GDHOs8gInRPX1OGMsvXDR+fmkcRfJOOD4
37Z90sVwuzb/Tzw+Ys3arUVFxQ15hN/PfFo4btn764cMjmrje23WVa3W95mnRjU8WJn+m/F2A1Yd
yz25+vOtTWFzuK26hXQWDgoLte9auSex7vY7Fy7aBxzedc01K+nQ/tqIswUFBtINAIBMSR9hx3LP
SrlGwXFTYdEF0TglJRbpZldoLbM1+mjI6lI+omnrrdV6a9p4abRS5KH28CDywE14ebpoNAxs2bSo
lC73R6t2fH9RQIbkPeLuW3+Nsyvx8fF+e+GLDVhVvDJzUmiYw5fTReXQj/P+9IHd/CaTnx7VwIvz
gwb2HT7s/pol0mfzq3PetVrLmsLmcFuFhHQe9cgDDV9euhYUHNyxZsmRzLzaU6tUOak/a1dSe5bZ
Kh06XOuxmZ1T96MBANBkFRWW/pB8bM26H/75r+/++21qavqJxqcbjSeFI1LOsv/H/K3bDq/+/Id3
//3dv97btm79vuT9uUZTg669oQXy70C60RT5d3AP6UJfb1mSd8BxOCP345Xf2BX26dP93+/OvlHj
/Cq/nfbYpIkPSz8cOnxs7w/pwkE7d+1fvWZLzRKPVqqFf53h165N/StKqcSf3pji6nrdYV/8zsqc
nONNZ3O4fVxcXP4459cN7Bjl5dXqnb+/XPPlk3Kuf/xz9Y2WT601tVBkZB3zrbRt2zqi57VyAg4A
gFyUl186dOjkqk8Tlsft2rU76/jxn0TTVlpqzcs37diZ+eHH3y//z87/fXcoJ+dMWRl9+3FNJx21
6CaqT6RK7c38u/Ij+3fU2//4tEuQv91gHP3u77nq4zeXvb/+v9/sqVmu89cOHNh37KODu3WzNfu/
eMHy2rz3Z8180u4xHx4Z27t3aPWvZWXl//jnGrtlFi5e2crT4xePDq4u6dyp/RerF3yw4uvamYuk
jW/rXz0z6uknf2ZX/q9l6z5f9524mdu9uYcevLfmU/b1aW23gEbr+8rMSXaFx3L167/cLm6pNm1a
/3ry6Jol3UOD7JbpeU+X2jsj+fSzeL3BOOqRB7pf3zan9gz206aOq7h8rVFMTs7JL7/eYfeYAQEd
7NYaOaxfRM8udW5UNJhKpXj/X3PWfblt+X++utGAuD4+3r94dMjYXwyWXuWa5XEfbT0GKZQAABAA
SURBVErae8M87rtt+16c/rgUflWXDBt636rP4u3yrNmv/srD48oBKS4u3fTNbgEAQNN2/vyFg6kF
qeknL1ywCnkqOn/hQOpx6ebm5tKpo6ZLsDY4yK9tWy+BFkzhLtq3owVHE+Xu7tIvWrV1Z6m4zMSx
cuLSu1uskL9/vv2yXcZRxWgsPHXKJCprlf4dNN7q6z5F3loQt/aL7/797mwpEKnnwS9etMYMeLbO
u5779aPTpo63KywpubBt2768AoNU71UqFB06aMJCAx7o38uumm2xlP3prQ/sIpj63b7Nzfn9rx4b
95Bw0J6Eg9N/t1DcUkFB/l+udfIxf/XreQdTj/71renDh/VzaMVdu3/8w//96/sdy4XjqjZazwIj
hscsmD+tdnlRUfG3mxPOFZrNxaVmc4nVWh4Q0F7n7xfQuUPPe7rWHqjs640733jzJnv48kuTnnzi
4Zol0iNLkdbJk2esZWUdde2GDo6u2TNr/l/i1q2/eb4G3G49u3bz9vIUchYZ4PZAdyaWc1jOqfL4
VLnWV6vtTU29LO7cWHTDHug+7hHH5oCTtXPnShL35hw5Yqi43AwH/OvQwefevkHdQjq4urWUGtSH
axMT9+eKO8XLQ/X0yAdFUxXYyS22XyuBJuxguuXwkbvWtT//1JlvklIEHNFM2kS9+Mo7U58f+/RT
D9vV6rVaX+lWe3npwvWSd9dI6YZonA/+8/XBg9mvvvxkSI3BI728Wo0ePbD+Fff+kL74H59mZRWI
Jrw53BKpaVnrv9o+Ylg/r+uH/PTx8X58wvCGPEJZWdlHH3+zdNnamy7597dXDR7Ut1PHa+0+1Gqv
X08eU+fCu3f/SLoBAGiyigpLE/ZmZ2Q0z2ijyqlTRRu/Odi6dVZUn8CIezopVfRWaFk6dmQY2qYu
oodSr79UeN6xKZlwFzWTP6OXLl2Sqn/bdya/+srTveoad6CmHTtT3l7yWUHBKXEr7Es+NH7iHKmm
+vj4YYGB/jddPiszf/mKr/63bZ9wyh3eHBrPYDD9af5/Fi5e+ejogf3u63lPjy5+fm0auO758yW7
vz/wnw+/zs3VN3CVyc/96U9vTK2/UdKxYyc+WPH1t/GJAgCApqe8/FJCUk5ySm5FRYuYpvH8+Qvb
dx5JSMyOjOzct0+g2ttDoAVwdb3MCKNNn6urS8x9HvHbSioq6KgiD82ki0pNYaGBUk2yV69ubdu0
9mnt3crTo7DQXFJyoeh88b7kw5+v/Z9DIyY4pG3b1jH9Iu4J79K5U7v27TWdO7UvKy8/qT97ymDK
P34qPT17777DZnOJuEXu8OZwqwR0bh8Z2a1rl44BnTtIL5yvj3fr1l6enh4XSi8WnS8pLCwuOHEq
59jJQ4dsI+BeduqyVd++YSOHx/h30Ephilbjq9H4SBFJfoGh8mFztu+kqRuaFrqotFh0UXFCs++i
kn/ctGVrelETmBXlrpBqU2GhHe6LDvbzay2aI7qoVGvj6zryIXl/9rUcaYet6YfvwqcVXVSc0Awb
wmVm5f/t75+Iu+Gnn87/95s9Dg2rIaPN4VYpOH5auonbaf/+TOkmAACQj9JS645dRw5nNLTRYrNU
UXE544hBut3TQ/fgoHCVB10Ymq3W3rQIkI17uitOnCino4osMPMNAAAA7rKT+nMffry7hacbNR06
rP/Ph7uPHTsj0Ez5+tI/RTaqOqq4uraITnNyR8ABAACAu2lfcu7qtXtLL9y1qQqaptIL1vVf79+w
6UBpqex7cqG2Nr5UxOTE19c1ogd9UWWAsZoBAABwd1it5d9sPpidc1bgBrKOniooMA4ZHH5Pj44C
zUgbH1pwyEx4mOKkodxooqNKk0ZwCAAAgLugpNTy2eok0o2bumgp/zY+be0XycXFFwWaBaVCeLRi
DA6ZcXFx6XevhzvBVNNGwAEAAIA77fz5C6s+SzprKhZomPwC44ef7DEYCgXkz8PD1Wi69NO5S+fP
VxSXVFy4cNlivVxezhAPTZ3a27VPLzqqNGl0UQEAAMAdZfqp+PN1+0pKLAKOuHixbM3aH34+pm9Q
kFZAzs6bK7Zur3suZFdX4e5mG9XSTfrXzcXN9bKb9K/tJtxcbb+6ukv/Vv7s5uLqftndVli5pFvV
ui6ubtceQVqs8lcX6S63yn/RSCFdFCdOlhtOXxJokgg4AAAAcOcYDIXrvky2WMoFHFd+qeKLr5N/
NqJXeHd/geaookJYbYM8VLXmqPnvLeDiIq6kIVIU4i7lHZdtCYi7qE5M3Nwq8xTXynzEvarQ9rO7
uy09qfr1ygJVmcvVDMWtMlsRLaPbzf3RHt9sLbVaaXHTFBFwAAAA4A45fabo8y9+KCtjlD7nXa4Q
//324MWL1j69AwXgiMuXpYxMiEu3JT0RtuYnl69rM1IViFQGJa5XIpWrjUrcKzMUV3FdYnK1uYpt
Adu6l12v3lXVJkU0Da1auUT3USXsZUycpoiAAwAAAHfC+fMX1n6RTLpxS3y3PcNsvjhwQJgAmoyK
CpcK6f1dLiy3IT2RuLvZNz+p6rxTVViz+YmUQbi6Xu3p41rdbuVKg5QrhZUNT6RfFQqHo5PAzu7H
T7gfP0lLtCaHgAMAAAC33YUL1s/X/XDxYpnALfJDcm5JqWX4sJ5ujKyAluG2Nj+pzjukH1yuti6x
9b5xudIHx3avu8uVX92Ehwfz4DRFBBwAAAC4vazW8rVf7CssuiBwSx06rHdzcxv+0D0CQONcumS7
idvT9gR3DHEvAAAAbq9N3xw4c9YscBukph1PSz8hAAAEHAAAALitkvfnHss1Ctw2W787pDecEwDQ
4hFwAAAA4HaRKt67dmUJ3E4VFZe/+vpHczFzOgBo6Qg4AAAAcFtcuGCVKt4Vl+nNftuV2g71/nLb
GIwA0HIRcAAAAODWq6io+Hrjj1LFW+COOH3mfPzWdAEALRgBBwAAAG695P15J04yMMQdlXHEkPJj
ngCAloqAAwAAALdY0fkLCQnZAnfczl2Z586VCABokQg4AAAAcIt9821q+aUKgTuuouLy/7YfFgDQ
IhFwAAAA4FY6eLDgpJ7OKXdNfr4pO+e0AICWh4ADAAAAt4zZfHHn7kyBu2rb9gxmVAHQAhFwAAAA
4JbZueuItYyq9V123nxxX3KeAIAWhoADAAAAt8bpM0VHsk4JNAFJP2QXF18UANCSEHAAAADg1vjf
Noa3bCouXbq8bUeGAICWhIADAAAAt0BmpsFgKBJoMrKOnj6We0YAQItBwAEAAIBbgLFFm6Dv9xwV
ANBiEHAAAACgsQ4cLDhvZsSHJufMWfPRo0wZC6ClIOAAAABAo1yqqEjcmyPQJP2wj5cGQEtBwAEA
AIBGOXz4ZEmJRaBJMpw+f/oMY6MAaBEIOAAAAOC8ioqKxCTaCDRpKfvzBQC0AAQcAAAAcF5GpoHR
N5q4jEz9hQtWAQDNncwCDqV/1OJvV/64b+X6meHe10q1o//x3o/fThvhL24XTddx0yY8EeOjrC7x
7vrK2hW7lj0YpBS3nDJwwPJtK9bP7OotbjvNsGlbv3973iBPcct4Rs3+W9K2F0ffvpfj7mzLxju0
329njhgcqGjg8kGjZu36/m9/iKn78F73Qiv9J69ckbRiRGi9Z5QydMRH369YPS3glpx3t+HVBwC0
LJcvX05KpPlGU3e5QhxMLRAA0NzJtQVH8KhRIxtcyWw8pXfgiF+OGNNXexvSjLvMYsrPzMrPMws0
hDqw3/ixI4cE3Y5zr8yYlZOWV8RLAQCQkWPHzp4rKhVo8vYfKKioqBAA0Ky5Cxmy6PVWXa8nJoZs
X5BhEmiU4v2bpj8rcPdZjRvfnL9RAAAgJwdoFyATpaXW/HxTcLCfAIDmS5YBhzVvV1zeyBnDx45Y
/7dPs8rqWEITMG7ms5NjQnRqYTHqkzetnL881WAVysB+i5e9oNu58OkFGcXSUjGTP14yVJe58emp
a9Kk3/2j/rJiWmTiO0+/mVozN1H2HPHxsqfCVEL8at7uX9m2n/ruG89/UXWnQjdo1IyJQ2Mj/Kz6
g2sXx72301jdwVHT98FXpo/uH+qnVlmNeamfLo5blVhUd/dHpXbEzCkzhofrlIWZibtXbSq8/m5F
0KCxr0wfEB3kqxIl+rSUuMUr16VfvVqi9Imd+OSMx6PCtEphKczcuXHh4viUyiegDB2xfMUE1aY1
yf4DR0QFakX+iqlv/DP9uiOmGTZt9eshCXPnvr5TekCFf8yAqc+MHNJTp1aVGDOzExK3xS1Pyau1
08rAyEkTHxwcFRIm7ZKlRJ+Vum75yjqfXd37kOUzePrkGcPCg6V9Np9N3bJm/rtJWcWVK3j7j3hm
9OiokMhQXeVxy0n4YvWS9Tkma/VRHTF35ujYMF9rXsb2LzYmXHsm4X9YNmukec1zU+Ozri7sP2za
x29FZv5l7sz1xtr7duMXqO7jIEbN+nhOL7UQYxa9P8a2mH7VlDcWZfnUv8OVTyrkiddGjxscHmx7
fTfOXxCfVjuZU/pPXjF/inXN01X7Lx2HFyZMHhQepvOymPWZKakbP1u/bn/1JTLf2MdHTpoYFa1T
6NN2L1mwMv7aG0EROurJWc9HRegqz5aUbQv/sn5HftnVjYRPmT15fJROac5P3rl5XZYAAMBp589f
yM0zCsjEkaxTBBwAmjd5tuCwGvd8tnvEktGTHg+PX5BqX1X0Dpg8f+6MqNLkjavj0suCYoaO+9WL
S9ULn1+QYTLkJxjKZvTsGuydkVas0PUN0UnLB4VE6BRpWWXeQeFh6rLc/Xq7PgLWvJSFC3RzZw9V
JX6yZJPBIspMWVJaEiDVFtU9xy7wN+zZsnHRzsARjw999vXJhsnvrKusTGr6Tli6ZHSYOWPDZxvT
TH6xox6csfBV7xnz/7m/VjNOpc/g2a8uGO2TuWPjwsSzmp4xU18P0KmVuVfv9x/05NJFQ9WZiev+
npqnCR89auDcJT5i6jvrbHVaz6jpry6e6K9P2LZkeb4I7Tdu1FNL/RXPz9iUVnzl0cNGjVUmrn99
UpJe7WPJK6vnwHr3HLFg4ePBWbvWvrsxy1Ak1NrQQIVSKR2CWrss3RWkyEvcvPGzInVo5OCYqBnz
fS0z/vZpep2Pf/0+nPQZPf+NNwd75lbtc8+BT/xy+lKNeH5uki1JUXnqgnykYx63aaPZPyQ2JmrM
yy+pi9+YvcmWUHiHPrhg0VPRlowN765Ps+hif/nCXH9flVVv24gpe+OmgjHPDxzRc3dW1UFWavuP
itTqU+cn1plu3PAFutFxyEtcM/8zr3kT/dM+jFslBUzWkrysUqHyr2eHbVS6MXNeyEtJWvduovTi
jhn91FJl2XOztmXVM9SX0mfEnFcXDCrbs2n9unSj0Sy0QSFqlUJZfTx/OW2uPjX+s5Xbdf0mjR06
b/ZZ/ZVXXBHx+KtLXw4X1WfLL0e/vcjzpRlxOwy2gWOmLJz1bJBxz6ZPdmSJ0EGj3xyuVas4wD72
AAAQAElEQVSYNw4A4KQfD9J8Q06ysk+PeKinq5uLAIBmSpYBh8SctTlu54AFw8eOWZ8Rd/1VaP+Y
kU9EiT1/mX/lov2mpOTZb7x9pbmHMTPdKEb1CtPEp1m1ERFac+ZBoy4wOtRnXVZRsJR3WAukH+wr
nsXGtLR8k9WqzsveszPnSm5QNf6ntWDZrCutSLZnlS1fOGBEjHZDvsFqu/w+Isx6cP7vqmIIsWFr
xtwVL45/Jmpj+m67BhHKoKhJg3X6jX+bVtVyZP3uHflzl08PuXK3d8DIZwZo8jbP/N3KBNvduzds
zV+67KnJj4dvfzPVHBg1eVSgecvb0+alGGwPu3t7+ovLXx85eXCSVMG+8giG3fMXVLXpuElVVh0U
Eiz0G95dWZ3CxN9gyeL0bXOmbrv62+5VgQMWL5s8ZpD/hvSC4jpXqLEPmkEvTB3sm/vF/Oerehit
T9qT9eoH08eO65m6SNquKSdu1sLqR1730ebJS96YPCpSt2VbntUzcuzICJGx8HdXjvmGnRnzVrw0
UlW1cFnmju+Sn5k8clTIp/ttR1I6sKMjFLlbtqUZau1PvS+Q5UbHobggNa3QOtZHn566Y+fVoKq4
nh2+UmpKjHup6gVavzve9mRHj4tKeivxxj2WldqIUB9zStyixVfPlp0pV+6p/Nei3zZ76poU27FO
SrPMXT4xZnBofNr+MqV0PjwTrkxbfTXh2r05seiDJSMmD9+c8JFBEzNyTFjp9nl/uxK+bErJWjh/
bqwAAMAJ5eWX0tKOC8hHmbU8r+Bsl+B2AgCaKdlOE2st2vPZ5lQRMm5ipP91I396BseEay0FCelX
cwprUdrODKM6YEhPH6Uoy0vJNin9Y0M9lf6B0YFlmVt3J+gVYX11am+fsAh/oc/O1Jc1fC8seQeT
r7aJMOdl55kVuiBfaXeUuvAhPZXGxG17rt5rNWVvTylShkaGaewfRCMVqgtTE/OvNkUpy03LyLNc
+UWpC4kNVZrSUjOv3m3NS03Is+oiIoM0QhMRFakuSUvMru4QoU9LyTT7RsQEaq4eFn1KSmbDhiqR
nkKu0I2bM+0Pj0dFaOodR1PpE/v45HdXvr3re9ukNnvXTemvVWp0fuobjMJaYx88wwaF6yz5Gzdl
Vz/fvP2JuVZtdEzVGK6KoEEj/rLsb1u32R75x+0LZ0R4qf0DdWpbKhEbpRX6a8dcOqoJ6de681gN
qRsTizQxA6Jtk6p4RowaGKY0bL+2oRq7X+8L5MBxqH+HryjJ3JFtsF59sunJucInOsa/vilyrMa0
rCJ17IR5r08YF6OtvaQ+PTnzSpJUpk+XzhwfncY2E4omtF+0tiRtU9LVe0VxVmJynpDeFDqlZ1hM
iNacn5BmrH5rpCYWWAQAAM44knXqoqVcQFYys04LAGi+5NqCQ9hqbrvjtgx9e/jocV+8l1ddqlSo
1QphLjGZr+UUFnOp2aJQ+9tqgOasjEzzgLCYwCBrZJjKuC4lI9O/aExUZJDOMzZQYUrMyCtu+C5Y
rdbSGq0xyiyVO2BrT6D0VKuEdvhL3wy/fg2LsVYEoFB7ewlLqbn42g5bTWfNVmtVEqKUHkpYzaaS
GhXRMrP07Px9tEqF2dtLKUrNpjLrtX2SnqxQeXuqrhaYzSWiYYrTN82cUTpj+tjxL780/uWS3ISk
des3b9hpqHVIFBETpy+YHqDfkbRha36mvsis8h837fEw5Y2ygBr7UPUCqQJnxMXNuH4hvVp6LkLd
d+yC+aM1WYnbv/guL9+ot3hGT3xykqayd4ZKqVYqrfoaTWysZTVfaKnGnrwpRT9owOgY7Z6dujGD
Aq3pK+LrGqVFWe8L1ODjYKOpZ4evPOZ1L64wl1qtSpV3vRPyWIvi/zJf6J+cMnH03OGjX9FnbN+y
a936pBRD1eNYreZrr7jFKhUqVCqhlP7VSMfQK3rOO3vnXP+AmZ5K6cyUjry0M9cOX5l0XlmFVgAA
4Lj09BMCckMvFQDNm4wDDqkSmLB6c/Lgp8Y8E7XhWmFl5V/tq5Pqcldqg0Kt8VGryvIqf7Wa8pPz
y2IjoqJFiNqUmmooykvJNw8PGRLjGaYuzdyff0sm6bRKkYpZGNNWL1p//RVya2GmfXeJMnNxiVBp
VTUqvEq1p1p55XcpsLAIpU7jJQUWV0fV8PTXKIQUZFht61pFgEbjKcUcVfVWpdJHq5IqvaU1t1vP
aA92TPu3vf7stteVPlHD+40ZNXrW/BBNrXFJhVIbPayrMjN+/rw1VSN9KP37jVMJVb2PfLXVgFSp
LhOW/LWL1yeYrntYc15+sfAMGx4VZs2YP+/9qqFMpIfWTbyam1ikoMQqHZxrh0qKS1TXpSqmtF0b
swZMGdVPen1jdYXJy1Pz6nryN32BGnQcbDyD6tnhKirP614gtY9aabUU3+w1KTbGL30nfqmtgc+Q
UQOemDhlQVDZ03OT6m2LU2YxFZpFSeZncXEppdc/X72+uEwnvTVUnsoaZ5ot8gAAwHFm84UTJ88J
yE2ZtfyE/lxA57YCAJojOQccUrUta/eqHUPfHj1yiLG6nlamT9ebR4cP7qtdlVXZLUDpEzk8XCuK
4vMqr/xbjWlpRjExapy3p3l/Rp5ZmLNScy2TR4z111oLVmWV3qDeacsLNCrRQFZDxvaskhlBOpEV
v8Nwkz4vpqzUTHNkWFSg986MyrhAoesZrlOJqiE0rCaDVOWOjOoXoUndUVm79Q6K7B+kNKdk682V
nSks0ZHDQjRbjJXPVhEUExWmtuam600NTzXqeAJFKZvi88yBsYuigoM8lem1xiWxtRootFwpVehi
+kWqG/jQpZk7U/Wj+gWrzy5ZX3vADim4KbMIq0VcOWjeoZEjQpWiqlpfbEjIMo6LCQ/z35ZVlSao
dVGhvtc9QLGtT8rkOaNn+Xtp9bs21DW8qGj4C1T7ONiSI4VSXDvf6tvhK7zCBl17gYIHRQepijYk
2tqD1NuK4wrp9Fj37ll1z6gpQYFaZf0BhzClp6QZYyICFfp3U2sPYpq5P9s4PCQ61Cc+v6jqrSGd
dWrhQJ8sAACqHD5iEJCnggIjAQeA5kreAYdUW65sxPFstFZcyQNEWd7OTRtGhUx6Ycor1o0JJqHu
+eCMwb76LdXzqpbp92ebfjU0WFWyJzHfbJXqutkpBtE/wktkZqfdYAAOq+lsnklEx4wcM2y33lpm
yspOq7+lh9Ww4d2NI5Y8vmBV4IhNuxLSjGa1f+yg6LDizbPnJdm1KbDmpazaMvLtidMWmJYu2nJW
EzN61nTbXKRXnpAp+9OPEvu/PnDWbL16U4FZqR3yzNgwa8aKjypnb7X10xm4YPSTb05XrEspEprI
J17opczcHLfFVptuSP25BkXo2GlvjhKpO1NS8oosav8hj/fTWnLS8mqFPtai1BQpJBo6aVDKwsSy
4MFj506Plna4gY1fTCnrl+yMXDD9jTUxSZt3pGaZbCOJjOjrm7z47X/uL7UNkjJ2wKRfRia/m6Hq
OWDKnAmR13Kl0uTVm9MGPzt3/pNiwfpka+C4aS+MD7LbcJk+cdseY6+RWpH72e7kG+UB9b1AKcpR
NzwOFlO+XgyMHDtgtCgwW0vy0nLq3eErtDET5la+QCr/qMkTQ6wJK9allNZ3jDThf1j4ZLAhdXui
LcbSRj34RITStDFbf7PQympIWbY8eemcKR+v6rdhU0qavkjowocMCldueW/m6gLDjs0bHp/77Jzp
RuuKdVmKyInPzh0uxUNnBQAADjqSoReQp/zjpgcEADRPcg84hDUrKW7LyOhf6q4VmTIWzZqfN/PZ
ydNfGq8WFqM++cO/zV+eenWUR2HOS800DtWpCxKyrrTpSE03iIhAfXqq/kYDcBTnxP1lpWb66Klv
xaiFNfXdN57/QtSvOH3TtKnGGTPHDhn71JCJUs24MDMlZcOWuuqo1qIdi/82W0yZ8czcL6dL+5e9
YflGyzMjrjaJKMvb9P40s/GV6SPnLvJViRJ9WtL8GVfzGmndBfNn5j854/HJCyYqbVvZ+cm0xVXz
lTiqzGzIlmrv/R8PH6P1UpnPZqZse23xxvg6+mWUpnz03nz1U1PnvLPbFmzkb/7ok9yxE6IbuB1r
Ufy8N8xZT84YGzXp5YFSGmDWZ+zZ+d2OfNszMiWuee1dxYyJL34jPR1RmLpxzRL96ClBV1fN2jb7
FcXcmaPnxg1VCas+IX7Jln5TYq5/eFP2jv2FIwcZN27JrmdAlRu/QGWaGx+H4vTdixbrZkwcPXeR
l0roV015Y1G9O2xjObt5eZJq1OS3q16gxE+mLah3jljbKoVZeaWREf0mDxqtVVmNeTkJ7/4t7otU
k/WmoVVZ1vqlz5vGvvL8gJHTe40XtoObvGPXuv2VLVmKc96btVDMnjx+0cJnpXsyE9d+WDJmok4A
AOAIk9F81uTAoGVoUk6dKrJaypUq2dcCAKA2l97dmCUSzYrSP3LusleH5K14eta2vMb00wFwp/Ts
2s3by1PIWWSA2wPdG9yPEVflnCqPT5X9X+q9qamXxWVxpwx7oPu4R/qKu2r395l79+UKyNbPx/QJ
6dpe3A0frk1M3H/nTh4vD9XTIx8UgDzlnzrzTVKKgCPIbtF8KDX+ET0DI0eNHaHRb1iQRLoBAMDt
cDT7jICcnTp1/m4FHABwWxFwoPmwTTH7VozamL/93RXvJZYKAABwqxUWlf50rqEz0KNpOn3mvACA
5oiAA82HaevSYVuXCgAAcNscPXpaQOZOnykSANAcuQoAAACgYbJzCDhkr7TUai6+KACg2SHgAAAA
QINYLGUn9YUC8nfmNL1UADRDBBwAAABokGyGF20uzpwl4ADQDDEGBwAAABok+xgBRzNxihYcAJoj
Ag4AAADc3KXyitzcswLNAi04ADRLdFEBAADAzeUfN5ZfqhBoFszmixcvlgkAaF4IOAAAAHBzOcdo
vtGsGE4xXiyA5oaAAwAAADeXncMAHM3K6TNmAQDNi8wCDmXoiI++X7F6WoBSOMM7dMAfls3f+v3K
H/etXD2tq7e4jbxD+/125ojBgYrqkkbufPOgDBywfNuK9TNv78EXd+D4a7o+MX/u+m9XSOdS0rIH
g+7Ai+rd9ZW1K3bdmW0BAHA9k9FcUmIRaEYKz5UIAGheWtIgo0qfIc9PGB9atGH5ewl5Rca8gmJx
G6kD+40fG6hN2b0jn/6NNViLcrNyjHmlVnF73ebjrwgd9viM4f5pX6yJSzGYDPn62/18AAC4q04Y
6M7Q3JiLSawANDctahYVT62/pyVv46rPdmdRHb1LrIbUt6amCtlTqIN8hDl7w0fxGw0CAIBm7+TJ
cwLNS0nJRQEAzYtMAw6/Ic+MfmJsZKROYUxLWrIgbmNW9VV6ReioJ2c9HxWh81WJEn3KtoV/WS9d
w/fuO+Hj90YH2xZ4as2ep4Qle8nU+XHpZd6h/WbMnDCyp59aZTXn5Wx+f8WSrYbKlh2eg1+b/3ZM
VRM7UQAAEABJREFU/pLVpYPHRoXpvMxb3n56XopJEz5p5pNPRAVq1cJizN/+0XvzV9fREiRo7KyP
5/RSCzFm0ftjbAX6VVPeWHJlOd/Yx0dOmhgVrVPo03YvWbAyvnrnldrB0yfPGBYerFUK89nULWvm
v5uUdaN2JjdYWOkfNW/ZS0Osm2dOXZlgsh2QoFEvLH89yvTh/OeW5lhDRyxfMUG1aU2y/9AxUTrp
WV93AL27vhI3d4wpfllewLjh4cHqsuS/zJ223qju++Ar00f3D7UdJWNe6qeL41YlFlVmRAr/mAFT
nxk5pKf0UCXGzOyExG1xy1PyrMI7MHL8C2PHxYTo1Faz3pCasuvT5dsSDGXKwAFL4yZrNs1/enFO
5TNTBA0a+8r0AdFBla9XWkrc4pXr0kuv25msgHGjpJ1RmvUH1y6Oe2+n8abxlJPH/wYnj/2jayLn
rXh1jE76SffmhpVvipI9f5k7O0U3fuKDg6NCwqQnYinRZ6WuW77y6lGqXKnngBkzxw65cgxzEjZt
XPZZqqHybs0ND2+dFEHDJ8x4fEBsmK/QZ6x7970lW68dkHofSnp2E2Y90y/CtoeFuVkZ2z9bH1d1
tmsCxs18drLtxZLOan3yppXzl1/ZN2XVCfPZO8uK+02W3gia0szE7+LejU9WRU19fuQQaRWrfvtH
cfM/yzBZb7oPNzxbAABNn15PwNHcFBcTcABobtw6aDoL+XDThIx5tO89EZG91ae3f731f1kVAbEP
jB/UPi/xQE5RhVSDinj81ffm3KfV//jlR99IlfbOA4Y/M0Cd+f2BLMPp7HS9smefzqZdf/3bmi//
m7g365zVv9/8pdMf8TVsX//Vmu8M5V17PzrhPl1eyu5jpZdsFe+hI/t0692ldMc/3n3z35t3pJ84
7RY+e8mcp8PLDn+3MW79j0Z1yMgJw/qYU7en21dHSwtPHBeBAyJUBz58f+HKHfGbEhMyzpjVlTsf
1jva37h3/db4fI/IB2J+Fn5x73dZZ6y2wGL0/Df+OlpXeGDbJyu/21vqF/vzRx4J0u/eeaLwUq0D
ceOFTUWGAwbPIY8+GKvJ3ZV42tp18LzXxgTnrJ21YO8Ja/UBDNfmrJ89+4O474y6oT97/mHdlQOo
bBv784eiewRHuuV8MG/JgtVJyTnGS6Hjly55vJ+yIH79xnXfGVRd73v8sT5uB5J+MJR59/zZ20ue
6lP449rPNq9ZvzvhaFEr34q89BMmdfgrS+Y8G3h689cb13y+Lf6H3Att1NasHGkTbr6Bj/y8j2fW
7i8Tz0lP2n/QM+8tGhlw+urrFTVw/OgAU+K+w6bqnekUbD7wwcL3F65OFRFDn/1l8Jkd+w5Xvtah
z8z57wdP9jDs3p5ludT443/jkyfPLmO6ZNZnZBs04fe3O7Fq/kdxm3bvPmgo9A3/xfBOpoNJX23a
c8Ak2oVGjXm4W2FKUtoZ23R6mr4Tli59IloU/O/rjeu+TdWLtj26Xjq8M0sKEWx33eDw1nrRKw9I
15D+4W6ZO7d+9d0JEXbvmFF9fDN+2H3CcmUrN3wo6dm9+N6cB9THf9y48pt135+4pAnq7nliR+Lp
C94Bk/86d9YAt8wttrNar+ry0M8fHOib9b/vjReuveN6R6qNu77ekXhGHT30oZFR7SOGD+x85sCX
63/Qtwp76JdR2oykHfk32Ycbni0EHBCiXVuNUqkQctbexzVA26IaRd4a54orck5fEjJ38vRpcQd1
DdD2CPUXd9aFC9bde44KNC/llyruv6+Lq6uLuIMOHD5xJ7s7Kd3de4UEC0CeiopLjp6gubhj5Plt
zLB79qyVKbbmCbs3JBo/WDJi8qiAPUtzrIFRk58JV6atfn7GpjRbpXT35sQi273DNyd8ZEhJzI41
W0VxdvLO1MqLxp6x08fGqq805ZB+X7cp2bRs7rhnhq5LXJNypU5bkry8+gq5Z9TMCSOCCjf/4Y3X
t1YmGptS0ua/MXfiyOit7+8wXbeDVkNBalqhdayPPj11x87SqsKqoSEt+m2zp1Y9flKaZe7yiTGD
Q+PT9pdpYsZOHeyb+8X85xdk2B5sfdKerFc/mD52XM/URftL7Q5A/Qubdq6f/1nI0omTZ6SvzBo+
ob8qY+Hi+LSatfS8ba8t2GY7gPnb5v/FL/jqAbyyiKUgbkHcuspjYvD2f+L1EWHWg/N/9866ypYO
G7ZmzF3x4vhnojam77YESZ8Y+g3vrvzn1T2Mr3qmOv8wjTX1o08WfVRQVXvdsbWu19E7YOQzAzR5
m2f+rqqxye4NW/OXLntq8uPh299MvXJEzRnLFq/faGtGYYx7d3P/ZaNHxGg35BvqrxQ7cfyV9Z48
123OWpq1P0M7vEyYCzNTUnZU/c0xbJszddvVJXavChyweNnkMYP8N6QXFCv9R7zwYJhp1+yp78dX
Lbz+6pLe0l03PLw3aNpgiJv7t6oztnLhV0c+E/VpyrY8ZX0PpfeXnl0vS8J7z8+68rAb12+qejj/
mJFPRIk9f5k/c33leb4pKXn2G28PHzti/d8+rW7bYtj92pV3XFKucv7bo6PU774x7aPKtks7DaoV
L8YOD9Ekppjq3YcbnS0AgKbv+ImfBJqjYvNFH19PAQDNhSynidWnpeRdDRSKs5JTDcqgqBCdUmhC
+0VrS9I2JWUWV9+bmJwngmPCdbUnnvDWRvXUqgwZyXlXa3HFBdv3G1VBkZFBVy8kmgt2pFxtneGt
je3rr8pLWrf/aonVmLwz26oJiQ114INBn558dffK9On5JuGj00ire4YNCtdZ8jduyr76zMry9ifm
WrXRMdpa+37ThUtTPlrxXrrnyDkvzZDqru+vqEorbnoAq1jykquPiVIXPqSn0pi4bc/VEqspe3tK
kTI0MkwjzHnZuUI3bs60PzweFaG5dvXVajJkmkTkM1MWzHxwcKjnjSb9UOqkQ6c0paVmXt0Za15q
Qp5VFxEZpKnemYxMQ/WmDXqzQhfkW/mAZVkfze9375SZm4ocagFwg+Pv4MlTx5PxiX188rsr395V
OUfP3nVT+muVGp2fWimUQeFDQr30KUnJhtpHoL7DW7e8a2es1ZSfkF6oDoyM0NzkoTShUdKzy9ya
WmswVE/pCWotBQnVrZCsRWk7M4zqgCE9faqftz4l5eprVGbKL7JYjGlpxivHyXzWaBZqf63G2bMF
AND06fWMMNo8mRmGA0DzIscWHFazyXpt0GdrqcFiFUpflVJh1XgphVf0nHf2zrl+jcy66tgqL61a
aTGcNdeo8llNpRaVp7/6au3LUmi2llUvr5Zqq7qRH2weef0DFaq9G15bs1rNZdUbtNgeXKFSCaVS
oZY2qgqcERc34/oV9GrpSYnrqqUNWbjYsGdHwZSocFXe7rhNdu0dbnQAr+5hcWn1MVEqPdUqoR3+
0jfDr9+SxSgdjOL0TTNnlM6YPnb8yy+Nf7kkNyFp3frNG3Yaik0Zi2YsNEx/cvLEZ4dMfNaYmRy/
Pn7dpgy7Jgm2B7ftTM1J58rM5jLh72PLaSyVO2Mtq7mSpfLpq6TnJ5xzg+Mv/evQyWNPETFx+oLp
AfodSRu25mfqi8wq/3HTHg+rbHJve5pKu6d5Rf2Ht879txTXPGPLjOZSofaSTv56H0qh1kipUKnJ
XGafb1SdS+YS6a5ra5hLzRaF2r86trOazSXXDpqQliw1Wa8tX2zrYKUQTp8tAgDQ1J08SQuO5qmE
iVQANC9yDDiUGo3XtSqu2tdfqjyZCqXKqsVUaBYlmZ/FxaVc16fDatbbLlzb1RgtJWazUGl0GqW4
WvGWKnU+KkuprY4tamUWtuWt0rXshe/uvv4yeJk+vUg0krXMbCoTlvy1i9cnmK5rbWHOyy92fGHv
ng/OeiFcZS6xBA2Y+stdL31UcyRUpVqjvHYAlZ7+UrZhlg5grUNkO3TS0RDGtNWL1hdc9wFoLcys
bI9g2r/t9We3va70iRreb8yo0bPmh2imvvHP9DKrISNu7ty4uYqgmH6jRw0dP+fFMOUb01Zf14bB
ai21SFf9a76a0s5I1/atpeY7PS7DzU6e+im10cO6KjPj589bU9UVSOnfb5xKqKoeQXo6dk/z2oPf
5PDW3pJK43ftjFUqtBpPYdVLJ3+9D1UmTFJCEaBRS2HN9RP0WisTJbWvToo5rraUUWt81KqyPIPD
0+s6fbYIAEATVlZ+6dTZ8wLNUXEJAQeAZkWWY3Boo/pFaFKrhr3QhPbrr7PmbcmQaqHW9JQ0Y0xE
oEL/burNJ4K1FqXlF4rhkUNCPVOqBgXQBA6O8ROmXWmGugKOYsOORMOkiTpdcfaniaU33cnK2rtC
KRrYuKM0c2eqflS/YPXZJesLihu5sHfXyTMnRFsOzp+10jzx1QXPT5mcNv+fNQby0EVEBWkyTJUH
0Ds0OtLfmrcjQ19nwGHI2J5VMiNIJ7Lid9RT47UWpWyKzzMHxi6KCg7yVF4bdbUsL3H3e3oRFjMl
ONRPLQzmmiuZDFK9N7LGq+kdFNk/SGlOydab69gZhzh4/IXJoZOnju1JB6cyJLJR6GL6Raqv3pOX
sT29ZJb0NP1Td1wfWzT08NYUFBkburHqjFVqQkb09DVnpaaZhFXU91DKrKRkY3TEsHDdFruhPaR4
Tm8eHT64r3ZVVmVLH6VP5PBwrSiKzyuyOvgiNPpsAQA0RacMRZcrBJqlEgIOAM2LPAcZ1UTNmD1K
vanArPYf8/wAnT5l9qbKhu6GlGXLk5fOmfLxqn4bNqWk6YuELnzIoHDllvdmri6wr0RZi/Z8tjE5
5qlxcybr39+tt3oGjxo7Rle45+8bk011brUsc/XKDTGzJi35W8SW3fGJ2SaLT+jgqP7+xmVz43bU
ut5uMeXrxcDIsQNGiwKztSQvLUdf73MypaxfsjNywfQ31sQkbd6RmmUSmoioEX19kxe//c9ag4zW
u7CIfeHZSRFFm+fFbUg3infj1oa+OGnOhLQZNXbSf8Dc2YVxVw7giDDT1QNYm9Ww4d2NI5Y8vmBV
4IhNuxLSjNIqsYOiw4o3z56Xohw17c1RInVnSkpekUXtP+TxflpLTlpeqbLvqKUzo83pidtTpETD
M2L46Gh1YfJ+vdn+aWR/+lFi/9cHzpqtt72aSu2QZ8aGWTNWfFQ5dehN6taKoGFPzntGm7Z06aK6
8iZHj7/VoZPHfuWi1BSjmDh00qCUhYllwYPHzp0eLeUb5qsPHf/+tjFLRr85v2zZZ6kmlU9o38ho
TfaSuZtSius5vEk3GGTUf/zMJ00fJUlnbMTYJ4eo9WurDpeo96HyU+JWZyydPnnx655xW4xWjX9U
TK9gw8bZi1Pzdm7aMCpk0gtTXrFuTDAJdc8HZwz21W+5OlmvQ5w6W0g3AKCJO2lggthmixYcAJoZ
WY7BkblpfXLQyDcX+dnG+UxLem1BXHx+1eXisqz1S583jX3l+QEjp/caLxWY9ck7dq3bb6yzElWc
Hv/S1HezkSoAABAASURBVKIZMydMfT1GrbKa83I2/OHtJVtvOCiA1ZSx6HdvZE17avLgEbOGj5YK
9GmpezYlZZrqfPDdixbrZkwcPXeRl0roV015Y0n9DTOsRfHz3jBnPTljbNSklweqbPuesWfndzvy
Sx1a2H/Q5FfGBuo3/m3JlspnbUh97y/xkUtGz5qekTcvSX+TA1jnE9k0bapxxsyxQ8Y+NWSibVyS
zJSUDVuy9dYyjSFbChH6Px4+RuulMp/NTNn22uKN8ellItCQa1JEx4ye9UtftaVEn5W66g8b43Ya
a6UWZXmb3p9mNr4yfeTcRb4qUaJPS5o/o6FVa3VoYFiYVn+DqSUdPv4OnjzXK0356L356qemznln
ty3YyN/80Se5YydEX73btH/NtBlnX5k5YdZbQ23HXG/IS0mqmh71xoe3zg1ZzWnxcXnhU996VW2b
ESZj7bz3FiUWXX3K9TxUWdpHf3vO9OTcaU+9OdzW30pvMKSmFNq+1Ehn9az5eTOfnTz9pfFqYTHq
kz/82/zlqQanggdnzhYAQNN28iQjjDZbxYzBAaB5cendLVagxVCGjli+YoLqszeeXlog7yvnSu24
hW+8otk9bWr1nL4A5Ern56dSqIScBbdX9QxkqkWH6U3WlJwSIXN5+pOXxWVxp4SHtO/bM1DcQQb9
uUvld+4J4k5SKN3ad/ARd1BCSk7ucZO4U1Tu7v3uCROAPJnOm9NzCwQcIc8uKoAmMEpXtv2j79JI
NwD50589K2QuVy+2/SiAOyAj+7R0EwAawFJevvPgIQGgxSDggDwZUuaMTxEAAAAAAFSiiwoAAAAA
AJA9VwEAAAAAACBzBBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABk
j4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQct4B3aL/fzhwxOFBRXaIMHLB824r1M7t6CwAA
AAAAcNsRcNwC6sB+48eOHBJ0LeAQ1qLcrJzMvFKrAAAAAAAAt527wG1gNaS+NTVVAAAAAACAO8Kl
d7dYISPe/iOeGT06KiQyVKdWWY15OQlfrF6yPsdUV0sJZeiI5SsmqDatSfYfOCIqUCvyV0x945/p
InTUk7Oej4rQ+apEiT5l28K/rN+RX9aQB1f6h0+aPmFcTIBOrbTo85NTvotbus00aNbHc3qpr21W
v2rKG0tMUUvjJms2zX96cU6xrVARNGjsK9MHRAdVbjQtJW7xynXppZUb7fpK3NwxpvhlWQHjRoUH
q5Vm/cG1i+Pe22mk9QcAAAAAAA3k1kHTWciIuv3AUX20Z47Ef73jfznFKv/QkaNjOp/4YXtW6aVa
y7ppQsY82vee0BB1/ua3Zr//wdb0tLzi4LGvvjfnPq3+xy8/+mZjVlnnAcOfGaDO/P5AXvFNHlzp
Hzl3yZyne15M/W7zJ6v3JBcrOoe2v7D/wN6c/OMicECE6sCH7y9cuSN+U2JCxhmzZ+AjP+/jmbX7
y8RzUk7hP+iZ9xaNDDh9daNRA8ePDjAl7jtsqhDKtrE/fyi6R6dg84EPFr6/cHWqiBj67C+Dz+zY
d7ioQgAAAAAAgAaQWxcVU07crIVXf9m97qPNk5e8MXlUpG7LtrwbNXgw7J6/ID7FJP1UpAzsN+uZ
cGXa6udnbEqztazYvTmx6IMlIyYP35zwkcFa34N7RkycMMJfv2rWG4sSS6sW+PTKkgWpaYXWsT76
9NQdO6vuEkpNjR3wDhj5zABN3uaZv1uZYNuN3Ru25i9d9tTkx8O3v5lqqlrGnLFs8fqNtoYkxrh3
N/dfNnpEjHZDvoFGHAAAAAAANITsxuBQBA16cMrEodGhOm11txB9oE4t8kx1r6BPScm8epcmtF+0
tiRteVJm8ZWS4qzE5LwRY2LCdZ8Z8qw3fnCLNravv8oQH59WKhyk1IXEhipNW1Krd8Oal5qQZ50R
ERmkSTVZbCWWvIxMQ9mVe00GvVkRFuSrFAQcAAAAAAA0iMwCDk3fsQvmj9ZkJW7/4ru8fKPe4hk9
8clJGoXyhmtYzeaSqz8rVBovpfCKnvPO3jnXL5Xpqaz/wVVeWrXSYjhrdjxyUCo91dJumEos18rK
zOYy4e+jlR7aVmq1WstqPrCtTKlQSfmLAAAAAAAANyevgMMzaHhUmDVj/rz311UNC6r0101U3HS1
q9lBmcVUaBYlmZ/FxaVc1xDDatbrrZ5h9Ty4pcRotqo0fhqlyHMw47BaSy1CqdN4XQsslJ7+GoWw
lpppoQEAAAAAwK0gr4CjTFjLLMJqEVd6c3iHRo4IVQpTQ9c3paekGWMiAhX6d1Oz7MMFRX0PXmxM
2G+YNDZySMTGlET7XiqVEYZCKeqOWqwmQ6ZBREb1i9Ck7qh8NO+gyP5BSnNKtt4shR0CAAAAAAA0
kswCjryUbNPYAZN+GZn8boaq54ApcyZEqhxY32pIWbY8eemcKR+v6rdhU0qavkjowocMCldueW/m
6oJ6H7w07bM18TEvTnrtJbF8c7JZoYuIjO2pSFjw/qdZZRZTvl4MjBw7YLQoMFtL8tJy9DW3asr+
9KPE/q8PnDVbr95UYFZqhzwzNsyaseKjFFtjkJsEHJ6DX5v/9vDSFTPe+Of+MgEAAAAAAOoiszE4
TIlrXntXMWPii99MlIKBwtSNa5boR08JavgDlGWtX/q8aewrzw8YOb3XeKnArE/esWvdfqP1Zg9u
NaTOn7Ewb+bkKXNemiStZ9Trs1L0ZlvoUJy+e9Fi3YyJo+cu8lIJ/aopbyy5rlFJWd6m96eZja9M
Hzl3ka9KlOjTkubPWLku3eHxSgEAAAAAQJ1ceneLFQAAAAAAAHLmKgAAAAAAAGROZl1UAABoCZRh
I5Z//OTVoaCsZr0hN1efmbx/Y3xKmr7WkExKn9jxo8YNCY+ICNSKwtzMgrTt361atz/L7OBiSv/J
n/x5RljN0aFsm07dvmnJsiT7RwOaFHXXVz5+Y1Jw3XcaN7/9+Oz9NTsQe8dO+vhfI22LZ258+rnP
025wensHRYx/duTgiICwYFsvY6PekJmcsnHVtvhMW0djpa7vvI9fGqmte139hvkTXjtSLICmxnPw
m39+e4yfefvSCb9PMlybeMEz9s0/L5XK97z/9Eu7r5s4Uqkd9/af5/b3EqJw++//ODu+qOad/iNe
XPPXKLUQ5j1xT7+0rXpFzZDnV789UKvf9dJTy3eYHPxcA5xFwAEAQNNl1uvNwlOtCYzUBUb2jxn/
bMaSl96JS64xipNSO+LNPywY6Sf9aDEXGoVncGSkdBvSf+VzL8XXCC8attiVrZ7NNUpfNxVanZ9a
F9h/0rT+QyJm/78P4/P4Doom78rZW1OZXl9kua7EM6x/+JUwJCg8OkiRllbHua2JfWzp26PDqupj
le8arS5EOyZAa0zdnllQs4JnMdreqHYbzctltDU0E0pdyOBIr8offSOGdFVv32+y1rGYOnrAkLDd
cWk3+aS4+eca0AgEHAAANFn5a1+b989k25dF76C+U/84eVJ0+Iw3f6X/f8urswb/Ib94xRZb6Ne+
9Nai7baraproUYuXToiM/sWsManTVl25ONfAxapkrn3nuSUFlVeeFUEjHpv35shI3cBXfpeWet21
PqAJsqaueOf5uIKbnKdqbWx0oPR/s1mo1QGDI7Wr0uxPbWXQgHlv2tIN456Ni5Zs2p5ZaltA7T9i
8i9i7a82F25f+Nac+CIBNFOasL5hainJK7GovLSRURHq/TtMdS2nChk9MmBtWk69DZdu/rkGNAZj
cAAAIAPFefsXvfTOqkyr0MVMGR/gXVWq1PYfE6UVwrj9y7g9V9oMm5K3vbdBL4RX9JgBtq+kDV+s
DmV58Z8vWZUv/aSNHhCtE0Az4G1rtSHFG6lrN2RYhDJsSLhOef0SSp8hU3/RXyvMyXHTXvo8vird
kJgN8Uv+9fo6gj60JEqfyCHh0idIbvym7dKHhi48NsyzjsXM+blmETzkwWhNAx/3Bp9rQOMQcAAA
IBPmgvg9Bun/wbH9qiIJpTYgKsxLiJLM7dk1GgyXZiZkSN9CRVBIhE7R8MVuoEyfqTfaHsVTq1YI
QPYUusioMJUwZ6bs2J6aaRGqsCi7t4BSFzm6v58QhXvWpmQRZqCFUwfERvoKcTZ5e8qO1EIh/KL7
1xVGGPO379ELXeSY/lplwx+81uca0EgEHAAAyEWZPi3fljXoAoM1lfUxjZ/O9o2wKE9fWrMWZtYX
GC1CqLRBDi12A1dWsZaaGWcUzYBSGz0kQCWsuXsycjMz0vS2AUqHRPrUrJJpwiJsdS1zTkIaHU/Q
0mnComzN9/QZCanGzIQc6XMgODoyuI4wojRlQ0qmxTd6TKTOgYSj1uca0DgEHAAAyIbFaDDZIgmf
0MoLzmq1v1YllZbqzdd3XTaXmmxhhKdOq1A2eLEb8AwK02mltXNTU010kIbsKXUhsWFewmJITjYW
mw0JybaOWhGxAZpr7wGFtvKcF8azekI9tHSeQUPCpXzDmJmWaS7Tp6ZmSm+KoMjBQXWEEZa83RvS
StQRA0aHORBV2H2uAY3EIKMAAMiG1VpWORmEp7pqZgeVZ2WlrMxquS56sApr5WIKldJTiKKGLmZP
oQnrOmTM6CmTAi2Zu+bP38ZMsWjylJG/m7/3d9eXGRNnP/2veP2V3zSRUZHSxefcjATbiIZlmQnZ
xvE6bWRUmHq/4cq4iQplVW8sa5HZ0pCN+o7867sj/2pXeHbDS398fTsTQ6DpUg+Z9s0P0262kP+Q
SJ2th+MeWw9Hqz4jIdcaHekfHa1V1hqaV5iNCRuOmKOjhozpGpd2RDSM/eca0DgEHAAAyFHDrnQ1
8Pvi9YuFPTt/97PVv1kz1779/ML9eYxEAFmoNU2staorVhWlT2RsVynf0Kel5lUGdubMtDTjwCG6
8CFhnjsSnMwj6pgm1mrIMwqgSbMU6vWlNUM8tU6nvf7j4MqIvJaChLTKAaqtxtRkg4gMDOsfHrTK
UGuEmrK85O+266PG9B8QrctJE46iBQduAQIOAABkQ6lUVH75LDNfaYtRNaaGQqmSvhdeq9QphbJq
MYvZocWuqqoiqnyCdV7SUmHjX5inf2taXEGxAJq4m00Tqw4YHO0rRGHqnoKq5hpWY3ZCXskQrV/E
kADvhCOVJ3mZteodoay8pHzzaI9pYiFL5oRVz103+bdn7Jt/XjrGr8YiCl10VJBKWDJT067MjixF
GBn6ZwN1YVGRut1ZtSd21eds2KMfMz5qTPSXmQ1r9Ffrcw1oFAIOAABkQ6X119hG0zDmVQ6HYTEa
bU3oVZ469XXJha1iZhsBrtRktkUbDVysWubad55bYoszlLqu42ZNmzXEL3Lqk2OSF36axrdPyJut
f4ptdA3f/r/7w/qpVwpVtiDPNm5imPpIiq1KVmbMM5pFoFqr09qGGhVAC6XURvcPsKUPQSMWfDzg
SlsP6aNE2IbCvDE8AAAQAElEQVTmHRzpsyHPWCsALM3csDtzzITYMVG6tQ3aiN3nGtBIDDIKAIBc
eAZFB9pqZ/r8zMqLaVZTVcN4H53uulFC1boAXeX3RYcWq82qz/n0z++vzZW+gYZPmhTh78DA+EAT
5BkWaxsuUVQ2xQ8OvnLTVbXJ10XGXh030ZybrbdUVuHCfATQUil1IUPCKv/uq3x1V98vwTrfyju9
woaEaOr6UCjOTFqXVqKKGDCiQUON2n+uAY1EwAEAgExouo4ZEij9Pzchparpr9VYkJBZYpsDYkh4
jS+anmGVg96LvOyqRsUNXKxupiNxy3bppdrfkNHjwuggDTlT+8fapru0pv7j1ft7P9Wn+jbgjVWZ
UhXOPzr6SohXnJmyIa3E1tBjXFQQuR5aKp1t8F0petj10tAa75feT/3sNVtTJ21E3zBtXatZjXs2
pBpVgUOGBN58GKhan2tAIxFwAAAgA95BfV/56wtjpNqZPvG9tTlXhsOo+h4pfdEc8tis8d1tlTOl
Z8SYx2bYlitJ3rD7yvfFBi52A4aE+HWpVqEKGfNsFI04IF/eYVHRwaJqgtjr2tWbDQmpettwM0PC
r8QZVkP8it25UiTS/7G5U7tfO+3V/iNmPD9vHO8DtABKn4ghthF5jZn20YMptbJEGzIkzLPOVQ17
difohTZYp653C3V/rgGNwxgcAAA0WYHj3/zzEItQqX10WtswAbbpWl/7ML7GuG6G7avmr/JbMClk
yKy5Q2aVmC1eVTPt5W74cP7aa4PHNXCxupkLNscljXt7oC521LjI1H8mM/Ml5EgRHBseJP1fn5pg
PzJiaWZCtn68ThccFanbVjVuoinhy/n/CHz7d+HRz879ZlLVZBMKbbCfWlgzV8Rfv7rvkFnXRvS4
qsyctun1Pycx/RBkSqntGhvha5sgdnuB6frT2KrP3m6bLNYvOjZAs72u6WBNORu254+ZFFjXA9/8
cw1oDAIOAACaLrVOugJmNeuNqcmpmdu3xa09Yp9GWIt2LFz4fOYvJo+LjAjTaUWJPjNnz4b10tWw
676SNnCxGzAkb1qX3G9GdOCYSZHrUpMM1NkgO0ptdLRtuER98pUJYmsyS9eojQN12oDB0dXjJpam
xC2ckNZv8uRRI/tL2Ydt3AGLMX9PQtLGePuBFVVaXXCttvoWsw8NPSBf6rCoaK0t4N6RWWT/J99q
TEsusESG2OZYUR/R17F2adqG3anjAiPr6qNy8881oBFceneLFQAAAAAAAHLGGBwAAAAAAED2CDgA
AAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAA
AAAgewQcAID/z96d9eZx3QccPqQocRMXURspkRRFWpEdw4CT2HWgJE4UoEWLoN+g36JAP0evCwS9
aFGgqNu0aFG0aOECadK6tWV5kbVwEzeJWriJIkVS4pJj0RfOHedMEOgfPc+FoJuD874z886c+ZEv
BwAAwhM4AAAAgPAEDgAAACA8gQMAAAAIT+AAAAAAwmtKoVz98K/T75Zvvf0nyfuq50//7M/Tb8v7
//VR/vfHl99Kv1v23xcAAEBcfoMDAAAACE/gAAAAAMITOAAAAIDwGt68cCkBAAAAROY3OAAAAIDw
BA4AAAAgPIEDAAAACE/gAAAAAMITOAAAAIDwBA4AAAAgPIEDAAAACE/gAAAAAMITOAAAAIDwBA4A
AAAgPIEDAAAACE/gAAAAAMITOAAAAIDwBA4AAAAgPIEDAAAACE/gAAAAAMITOAAAAIDwmhIAvDBO
Huu5eH74VE9PQ0PDwUetrq2NzUxP3ZlLpU4fP/7q+eET3cdSlXmXH62OzUzN3ptPpc6cOn3x3FBP
d3elUYsrK6PTU3cf3E+lBnr7LgwOHevqrDBmb29hZfnm7cn7i4up1LkzZ0f6ByvNu7e392Bp6dbt
yYfLS6nUSP/AhaHz7a2tBx+yt7t3f2nhxuTk0qOVVOqVgcGRwcGjbe0HH5Lnvbe4cHNyYmn1USp1
8dz58wMDld7v7u7u/MLDGxMTj9Yep1LfHB45d7a/raXl4EN2d3fu3H9wY3Li8ZP1VKSxsfH1kQuD
vb0tVebd3tm5e//+9cnx9Y2NVKTp0KHXX7mQP0rNR44cfNT2s2dzD+5fnxjf2NpKRY4cPpzfb39v
b/7PwUc9ffZs9t696xNj+T+pSGtz82vDFwZOn2qqMu/W06f5DPnF+Fje4KlIPoy/OfzKmdOn8wY/
+KjNzc2Z+fkvJsfzgZ2KdLS154tC1XmfbG5O35nL58ndvb1UpPPo0dfOj5w5dbKxscK8+TC+PTd7
a+p2KnWsszNffPtO5Hkr/Px77cn65Oxsvv6mUj1d3a8ND5/uOdHQWOHim+cdn5mZmJ1JpV62xcZL
ReAA4AVy+Z3v5gVWqup0ujh0/i/e+9vitfsfXPpBT1dXqqj/dO83hobyvMVr6D/6/rtH29pSRXne
nAl++rO/S0Xy+vUn7/6o0l3ZV/P29g32nf2rf/7HVORIU9Mf//DyoSp3C/vyPWS+ff2bf/2XVCTf
IP3kh5crrWK/mrevr/fEyb//j39PRTrb2/O8qbo878menn96/z9TkXyj8oc/eDdVN9h3pruj899+
8fNUpPf4yd+/9P1UXT6ojra3vf9/H6QiA6d7f/zOd1N1Q2fOHjly+JdXP05FhvsHf/T2O6m6of6B
htTw0fVrqUiuV+++9Xaqbrh/YGd7+/Px0VQkV5Xvffs7qbqRgcGNza3R6cJ77zdffe2t199I1b1y
bmh1fW16/m4q8vYbb7xx4WKq7ht53rW1udIAfenNb+fLWaouj1p69Kg4BH/vW9/JeypV9+r5kb/8
2Xur64WB8vLvvZOvaKm6i0PDP/2H99Y3nqQiL9ti46XiKyoAvCjyjWjv8ROpSL5tHjrTn4rkG8KC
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
hCdwAAAAAOEJHAAAAEB4AgcAAAAQnsABAAAAhCdwAAAAAOEJHAAAAEB4AgcAAAAQnsABAAAAhCdw
AAAAAOEJHAAAAEB4+E/kowAABEVJREFUAgcAAAAQnsABAAAAhCdwAAAAAOEJHAAAAEB4AgcAAAAQ
nsABAAAAhCdwAAAAAOEJHAAAAEB4AgcAAAAQnsABAAAAhCdwAAAAAOEJHAAAAEB4AgcAAAAQnsAB
AAAAhCdwAAAAAOEJHAAAAEB4AgcAAAAQnsABAAAAhCdwAAAAAOEJHAAAAEB4AgcAAAAQnsABAAAA
hCdwAAAAAOEJHAAAAEB4AgcAAAAQnsABAAAAhCdwAAAAAOEJHAAAAEB4AgcAAAAQnsABAAAAhCdw
AAAAAOEJHAAAAEB4AgcAAAAQnsABAAAAhCdwAAAAAOEJHAAAAEB4AgcAAAAQnsABAAAAhCdwAAAA
AOEJHAAAAEB4AgcAAAAQnsABAAAAhCdwAAAAAOEJHAAAAEB4AgcAAAAQnsABAAAAhCdwAAAAAOEJ
HAAAAEB4AgcAAAAQnsABAAAAhCdwAAAAAOEJHAAAAEB4AgcAAAAQnsABAAAAhCdwAAAAAOEJHAAA
AEB4AgcAAAAQnsABAAAAhCdwAAAAAOEJHAAAAEB4AgcAAAAQnsABAAAAhCdwAAAAAOEJHAAAAEB4
AgcAAAAQnsABAAAAhCdwAAAAAOEJHAAAAEB4AgcAAAAQnsABAAAAhCdwAAAAAOEJHAAAAEB4AgcA
AAAQnsABAAAAhCdwAAAAAOEJHAAAAEB4AgcAAAAQnsABAAAAhCdwAAAAAOEJHAAAAEB4AgcAAAAQ
nsABAAAAhCdwAAAAAOEJHAAAAEB4AgcAAAAQnsABAAAAhCdwAAAAAOEJHAAAAEB4AgcAAAAQnsAB
AAAAhCdwAAAAAOEJHAAAAEB4AgcAAAAQnsABAAAAhCdwAAAAAOEJHAAAAEB4AgcAAAAQnsABAAAA
hCdwAAAAAOEJHAAAAEB4AgcAAAAQnsABAAAAhCdwAAAAAOEJHAAAAEB4AgcAAAAQnsABAAAAhCdw
AAAAAOEJHAAAAEB4AgcAAAAQnsABAAAAhCdwAAAAAOEJHAAAAEB4AgcAAAAQnsABAAAAhCdwAAAA
AOEJHAAAAEB4AgcAAAAQnsABAAAAhCdwAAAAAOEJHAAAAEB4AgcAAAAQnsABAAAAhCdwAAAAAOEJ
HAAAAEB4AgcAAAAQnsABAAAAhCdwAAAAAOEJHAAAAEB4AgcAAAAQnsABAAAAhCdwAAAAAOEJHAAA
AEB4AgcAAAAQnsABAAAAhCdwAAAAAOEJHAAAAEB4AgcAAAAQnsABAAAAhCdwAAAAAOEJHAAAAEB4
AgcAAAAQnsABAAAAhCdwAAAAAOEJHAAAAEB4AgcAAAAQnsABAAAAhCdwAAAAAOEJHAAAAEB4AgcA
AAAQnsABAAAAhCdwAAAAAOEJHAAAAEB4AgcAAAAQnsABAAAAhCdwAAAAAOEJHAAAAEB4AgcAAAAQ
nsABAAAAhCdwAAAAAOEJHAAAAEB4AgcAAAAQ3q8AAAD//5dnj/oAAAAGSURBVAMAoT4W/ivdt1gA
AAAASUVORK5CYII=
```

## File: `reference/390x844-demo.png`
SHA-256: `84f3361261f62f78f7d22570c77363356437051b8bc25d7e821b1c37c7a7d079`

```base64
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
AABJRU5ErkJggg==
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
