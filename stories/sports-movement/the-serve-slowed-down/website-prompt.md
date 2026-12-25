# The Serve, Slowed Down — Website rebuild prompt

**Scroll / Studies · Vol. 08.03 · Sports & Movement**

Rebuild this finished editorial site in an empty directory. Freeze the swing at its most revealing moment: contact.

## Scroll direction

Desktop: a pinned four-plate scene begins at the top of the scroll rail. Each quarter introduces a new plate; the final portion of each interval crossfades to its successor. Scrolling upward reverses the sequence. At widths below 960 px, heights below 680 px, or with reduced motion, the same illustrated steps open in normal document flow. The interactive activity works in both layouts.

1. **Toss** — The toss places the ball in the intended hitting area. Its position matters more than the drawn parabola.
2. **Load** — Legs and torso organize before the upward swing; the exact stance varies among players.
3. **Contact** — The racket meets the toss. Contact a little in front of the body is common on a first serve.
4. **Follow-through** — The arm and body continue after the ball has left. This motion is a result of the swing, not an extra hit.

## Interactive activity: Compare contact points

See how the pose changes as the illustrated contact point moves. The controls expose Contact ahead, Contact behind, Follow-through. Keep the accompanying text readout in sync with the illustration.

## Rebuild and verify

1. Use `python3 tools/rebuild.py stories/sports-movement/the-serve-slowed-down/website-prompt.md ./rebuilds/the-serve-slowed-down` from the collection root, or create the files from the fenced blocks below. Copy the text exactly; decode `base64` blocks into raw bytes. Every block carries a SHA-256. No runtime asset download is required.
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
SHA-256: `a41bb5feb7ea53017bc43e5bd1657669fe041c3ac6b99aa8e22d24f4d42b960b`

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
  --paper: #ecedd9;
  --ink: #29453b;
  --accent: #8b432d;
  --wash: #d8e0bf;
  --mat: #29453b;
  --light: #fff3d5;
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
SHA-256: `3920cee443e54ff2a183a6e0797b47ed2e7ff9e667b63055b8d4372c91095de7`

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
  "title": "The Serve, Slowed Down",
  "deck": "Freeze the swing at its most revealing moment: contact.",
  "layout": "split",
  "visual": "Track the ball and the body",
  "cover": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#29453b\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M0 440L720 440L590 305L125 305Z\" fill=\"#7f9b76\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M65 378L660 378\" fill=\"none\" stroke=\"#efead5\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M362 378L362 437\" fill=\"none\" stroke=\"#efead5\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><g transform=\"\" opacity=\"1\"><circle cx=\"339\" cy=\"147\" r=\"13\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M320 169L292 250L280 324M320 169L383 104\" fill=\"none\" stroke=\"#edab84\" stroke-width=\"11\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"383\" cy=\"104\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"280\" cy=\"324\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/></g><circle cx=\"401\" cy=\"63\" r=\"11\" fill=\"#edf17e\" stroke=\"none\" stroke-width=\"1\"/><ellipse cx=\"393\" cy=\"82\" rx=\"16\" ry=\"26\" fill=\"none\" stroke=\"#f2ebbd\" stroke-width=\"4\"/><text x=\"38\" y=\"63\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"start\">CONTACT</text></g>",
  "frames": [
    {
      "title": "Toss",
      "note": "The toss places the ball in the intended hitting area. Its position matters more than the drawn parabola.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#29453b\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M0 440L720 440L590 305L125 305Z\" fill=\"#7f9b76\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M65 378L660 378\" fill=\"none\" stroke=\"#efead5\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M362 378L362 437\" fill=\"none\" stroke=\"#efead5\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><g transform=\"\" opacity=\"1\"><circle cx=\"280\" cy=\"165\" r=\"13\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M290 189L308 250L283 325M290 189L344 127\" fill=\"none\" stroke=\"#edab84\" stroke-width=\"11\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"344\" cy=\"127\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"283\" cy=\"325\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/></g><circle cx=\"392\" cy=\"96\" r=\"11\" fill=\"#edf17e\" stroke=\"none\" stroke-width=\"1\"/><ellipse cx=\"354\" cy=\"105\" rx=\"16\" ry=\"26\" fill=\"none\" stroke=\"#f2ebbd\" stroke-width=\"4\"/><text x=\"38\" y=\"63\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"start\">TOSS</text></g>"
    },
    {
      "title": "Load",
      "note": "Legs and torso organize before the upward swing; the exact stance varies among players.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#29453b\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M0 440L720 440L590 305L125 305Z\" fill=\"#7f9b76\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M65 378L660 378\" fill=\"none\" stroke=\"#efead5\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M362 378L362 437\" fill=\"none\" stroke=\"#efead5\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><g transform=\"\" opacity=\"1\"><circle cx=\"280\" cy=\"155\" r=\"13\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M278 183L297 252L290 325M278 183L242 126\" fill=\"none\" stroke=\"#edab84\" stroke-width=\"11\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"242\" cy=\"126\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"290\" cy=\"325\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/></g><circle cx=\"367\" cy=\"55\" r=\"11\" fill=\"#edf17e\" stroke=\"none\" stroke-width=\"1\"/><ellipse cx=\"252\" cy=\"104\" rx=\"16\" ry=\"26\" fill=\"none\" stroke=\"#f2ebbd\" stroke-width=\"4\"/><text x=\"38\" y=\"63\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"start\">LOAD</text></g>"
    },
    {
      "title": "Contact",
      "note": "The racket meets the toss. Contact a little in front of the body is common on a first serve.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#29453b\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M0 440L720 440L590 305L125 305Z\" fill=\"#7f9b76\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M65 378L660 378\" fill=\"none\" stroke=\"#efead5\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M362 378L362 437\" fill=\"none\" stroke=\"#efead5\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><g transform=\"\" opacity=\"1\"><circle cx=\"339\" cy=\"147\" r=\"13\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M320 169L292 250L280 324M320 169L383 104\" fill=\"none\" stroke=\"#edab84\" stroke-width=\"11\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"383\" cy=\"104\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"280\" cy=\"324\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/></g><circle cx=\"401\" cy=\"63\" r=\"11\" fill=\"#edf17e\" stroke=\"none\" stroke-width=\"1\"/><ellipse cx=\"393\" cy=\"82\" rx=\"16\" ry=\"26\" fill=\"none\" stroke=\"#f2ebbd\" stroke-width=\"4\"/><text x=\"38\" y=\"63\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"start\">CONTACT</text></g>"
    },
    {
      "title": "Follow-through",
      "note": "The arm and body continue after the ball has left. This motion is a result of the swing, not an extra hit.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#29453b\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M0 440L720 440L590 305L125 305Z\" fill=\"#7f9b76\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M65 378L660 378\" fill=\"none\" stroke=\"#efead5\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M362 378L362 437\" fill=\"none\" stroke=\"#efead5\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><g transform=\"\" opacity=\"1\"><circle cx=\"352\" cy=\"171\" r=\"13\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M331 189L302 251L309 323M331 189L220 220\" fill=\"none\" stroke=\"#edab84\" stroke-width=\"11\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"220\" cy=\"220\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"309\" cy=\"323\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/></g><circle cx=\"546\" cy=\"140\" r=\"11\" fill=\"#edf17e\" stroke=\"none\" stroke-width=\"1\"/><ellipse cx=\"230\" cy=\"198\" rx=\"16\" ry=\"26\" fill=\"none\" stroke=\"#f2ebbd\" stroke-width=\"4\"/><text x=\"38\" y=\"63\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"start\">FOLLOW THROUGH</text></g>"
    }
  ],
  "demoTitle": "Compare contact points",
  "demoIntro": "See how the pose changes as the illustrated contact point moves.",
  "control": "Serve view",
  "options": [
    {
      "title": "Contact ahead",
      "note": "The hitting arm reaches toward an in-front toss.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#29453b\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M0 440L720 440L590 305L125 305Z\" fill=\"#7f9b76\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M65 378L660 378\" fill=\"none\" stroke=\"#efead5\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M362 378L362 437\" fill=\"none\" stroke=\"#efead5\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><g transform=\"\" opacity=\"1\"><circle cx=\"339\" cy=\"147\" r=\"13\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M320 169L292 250L280 324M320 169L383 104\" fill=\"none\" stroke=\"#edab84\" stroke-width=\"11\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"383\" cy=\"104\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"280\" cy=\"324\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/></g><circle cx=\"401\" cy=\"63\" r=\"11\" fill=\"#edf17e\" stroke=\"none\" stroke-width=\"1\"/><ellipse cx=\"393\" cy=\"82\" rx=\"16\" ry=\"26\" fill=\"none\" stroke=\"#f2ebbd\" stroke-width=\"4\"/><text x=\"38\" y=\"63\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"start\">CONTACT</text></g>"
    },
    {
      "title": "Contact behind",
      "note": "A ball behind the body changes the reach and posture.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#29453b\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M0 440L720 440L590 305L125 305Z\" fill=\"#7f9b76\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M65 378L660 378\" fill=\"none\" stroke=\"#efead5\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M362 378L362 437\" fill=\"none\" stroke=\"#efead5\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><g transform=\"\" opacity=\"1\"><circle cx=\"311\" cy=\"154\" r=\"13\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M304 177L293 249L279 324M304 177L279 93\" fill=\"none\" stroke=\"#edab84\" stroke-width=\"11\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"279\" cy=\"93\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"279\" cy=\"324\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/></g><circle cx=\"262\" cy=\"55\" r=\"11\" fill=\"#edf17e\" stroke=\"none\" stroke-width=\"1\"/><ellipse cx=\"289\" cy=\"71\" rx=\"16\" ry=\"26\" fill=\"none\" stroke=\"#f2ebbd\" stroke-width=\"4\"/><text x=\"38\" y=\"63\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"start\">CONTACT BEHIND</text></g>"
    },
    {
      "title": "Follow-through",
      "note": "Freeze after the ball has already left the strings.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#29453b\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M0 440L720 440L590 305L125 305Z\" fill=\"#7f9b76\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M65 378L660 378\" fill=\"none\" stroke=\"#efead5\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M362 378L362 437\" fill=\"none\" stroke=\"#efead5\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><g transform=\"\" opacity=\"1\"><circle cx=\"352\" cy=\"171\" r=\"13\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M331 189L302 251L309 323M331 189L220 220\" fill=\"none\" stroke=\"#edab84\" stroke-width=\"11\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"220\" cy=\"220\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"309\" cy=\"323\" r=\"5\" fill=\"#f5c38e\" stroke=\"none\" stroke-width=\"1\"/></g><circle cx=\"546\" cy=\"140\" r=\"11\" fill=\"#edf17e\" stroke=\"none\" stroke-width=\"1\"/><ellipse cx=\"230\" cy=\"198\" rx=\"16\" ry=\"26\" fill=\"none\" stroke=\"#f2ebbd\" stroke-width=\"4\"/><text x=\"38\" y=\"63\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"start\">FOLLOW THROUGH</text></g>"
    }
  ],
  "sources": [],
  "method": "A 2D timing illustration; actual toss and contact vary with player, serve type, and camera angle.",
  "audio": null,
  "table": null,
  "lab": null,
  "category": "Sports & Movement",
  "volume": "08",
  "issue": "03"
};
```

## File: `tests/behavior.json`
SHA-256: `0c5db48df710e4c7fad1f0b1b9a97084a528e8c2b6393f8a466f0f5d76bc2669`

```json
{
  "frames": [
    "Toss",
    "Load",
    "Contact",
    "Follow-through"
  ],
  "options": [
    "Contact ahead",
    "Contact behind",
    "Follow-through"
  ]
}
```

## File: `index.html`
SHA-256: `e55970d2edf21ac29e13440f9fd7e5d07497b6d5ca1b86c02c9a4a3e11233522`

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#ecedd9" />
  <meta name="description" content="Freeze the swing at its most revealing moment: contact." />
  <title>The Serve, Slowed Down — Scroll / Studies</title>
</head>
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>
</html>
```

## File: `package.json`
SHA-256: `9384e185d8453343efae37cf45f68cdf3ee21209f5fb83bc8bc353f3b65e8de9`

```json
{
  "name": "scroll-studies-the-serve-slowed-down",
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
SHA-256: `17a27177d947f4a4686eb247f492e8a949c6607baebfb1fcbe53eb700667e524`

```json
{
  "name": "scroll-studies-the-serve-slowed-down",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "scroll-studies-the-serve-slowed-down",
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
SHA-256: `12a299d43bf2874dfbf22adada15d5bc2d10fe4366d979b2938a96ccb09c61be`

```base64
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
27pFDrZZmVdSqRRtAYeNW4j/H8mIdDZ3fsSqNzYdyRs5xbPoyNpcRdzd0V56PDlqYe0b4evSsUNb
31mTfFet2pV8VfRERfba7cUuMVfFym0dqrVO3z2L6oISjU1khNfvb4iNb4SXRUJxnlLTbcBhYeMb
6d4+SFNfVtz2nvufc7DcdnuJ6qzT0md+HN9KlfCNiI9Qf/bEg9nB/kFxI+OmjRoe6W5M81OEEa6i
cnriyaQ50lac8OFdb+zfvGrfwpiZ7eVDdu6OFqKgsqhY+nPiesFDfUXgfc/c5rf7w8Vrj69ac2R+
RHvFlMLCqW3Gh1qpUrcVcmjqVW29aOxs+qRJhLp4x9ojar/584N73OfG3n/4NdJ2Vf7yl174KHXN
ytTRWmQ9Z76g6vb/05y+oFBcMGdtqq6p1EjfdUdXW62/1p304DjNxi92yl2xU24p3PnE05/t375m
x+zw2UxUAQAAAIyXhaNfyHBpm32D6uAXLyzatHHH5dFXeIseau9F0MEtblK03Qe79hUNj9y+K992
+F0Reu6N+OenU3iOGh+76vufDhUH2+zaUe02f5JvH52IvdC7N60nO1Br/tyX1MLG4o9XpujkeFZh
YRP10CsPXuhYbMKzr/juTzhyMOt4ytr/rPxm1fxFjy4eZUxrX5oKY6LKTNi5r1DVfqW9g4ZaVVF/
5jNVuISE+Uq35a1ZuupIsbqtNUtKanHdOftQuI2eP3+Wo6hPXLMq88yu7AYHSg9U5x08WKQR1dk7
UmuFcAgJ6YsGHHVZ21ZmKkbPHu3XkzSlqTpt0+7sivaUQiHaVyqq0KbproXC091aiPZ3RlOceTRf
1RagupyfSKjL92/aliU9wjvMV/7qt2dUZO7blFp+5rNof6UaVb2SLsEAAADAwKBwaTvfrCppOypR
WErHF38ceyvsBnvZaYqTfz+Ua1skoUjVVvHdSQW6a8T4iU7Fq1atWZ5Y7jl2fHAvF6pbukfPjlCk
rtm4cu2Rev/xbQ0suqVQ6PV0+B/vnr2Tj6dClZla3nTmLlV+arHa1stPOutsobCzVaira9S/31WS
W17f2Q7b3/PcmvNvd9Hk78gsv+DDLJ18J86Ys+ju+z56+amFg8v3JebXCWNiZMvEluz+/ok9n7Ut
UGorSopKpM/SxS/w99VDhKX/hFvHbXtie0Xyz29ds8nBRVOrjrj1swivc+M3p+irZwdu/uZ4x/og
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
V9chnh5Cf8KDAr549bmpY0YJ4ydlHPf+5TrRy55ZdMfwKH32rAUAGCC/7gKOHAIOADAkAyTguH7e
ZTMmjLG2shSG6sb5c1YsfTXYz0cYAxdHh3efffSGyy8T/UT6KP/14L2L/nqDuZmZ0CsHOzu91IPE
DJXZI3ZYmB5mqYwaprfyjQ421tZL/nH3Y3fdYmVpIQyMvV3PVnu5ds7M3ss4pD8drz32j6lj4gUA
YKDz7y7gyKtWCgCAwRggCyiMjI6QNo1Gs//w0W37Duw+kFxbbyj/3oT4+zxx9+3GEm10MDM1u/uG
a2aMH/v5Dz9v358k+ooUbVw+bdL1cy9zdXYSvWNEVHj68VyhG9kBR8zQsF+37RS6GR6p5xVnO8yZ
PHF0TNTKtZt+3rS9XqUS/UehMI8fFjU5fsQl8cOl8EX0kJRx+Hl7vvHpf0vKK4T+jBoW+fQ9dzo7
2gsAwEXAv7sOo7lVdQIAYDAGSMDRTqFQjB8RJ23NLc1JR49t25e0M/FAVU3//MNjbmY2YWTcnCkT
RsdEmxjtYglSLvPCg/fkFRYv+9/PW/cktLS0iF5jY231fzOnXTd3pqN97x49joiK+PrndUIHDna2
Qb4yEyu9FF+MjtXnerfncHN2vvuGq/+6YO7Pm39buXZjaUWl6EMWCkV8TOTk+JETR8XJyDXONiZ2
2H/f+Nd/Vv60cs1G6e8EoRspcPnbdVdJuYkAAFwcTE1M/Jy6KSFkigoAGJQBFXB0MDM1k879StvD
t9+UV1R8LCsnLTs37XhOZl6+RnNK9LIhXp7zpkyYNWnigDnN6+ft9ex9f7vjmv/78n+/bNi551Sz
nruFS3nBlZdNv3rWdHvbns1EkCd2aJj0DdHliDcmXGb5hjgdH3i6u5aUyS8rCPId4mBnJ3qZFC5c
N/fSq2ZN37xr3zer12XnnxC9Rgo1IkKCYsJDpI8mOizE0kLX9YA7WFla3HPjNZdOHPvKR8vSdCjb
GRs37PZrFoQG+AkAwEXD28HGzLSr2dxFtUpNCwtiAYABMSmvSBcXk7TsnGPZObkniovLy0tKy0vK
yxsam4TOgv18okKDhgYHRocG+3h5Cr1qUmuWr1otZIkIDpKOzYT+qFQNR7Oyj6RnHs04npKZ3dDY
KGRxdXKMCg2ODA0aFhYiHTcqzAdm1jZgFBSfTM06fjQjMzUrJyMnT+jMw9UlYMjg6LDgYeGhcRG9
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
ANny9PKcm2b09R2Uuki4V8b1WmGUgAMYNpRKxbx5MSq1twC6QsAxdKTr8EpFv7qztl29er6mtrtH
S7786sP9B8WwJ7VyX/3VW1ds3YYL/agz2ocuEqUmd/pTdFpDX3pwlHxZJtySODjzp9wrOb/7/TW+
JgKQJw8Pj7TU6KCgPs8RjmFuXG8XEphCBRhWfHy8yTjQHS+BoeKtVBgNkSUmNxu67ar/VDdpwn1d
PrT1N++JgeCnVmfMTZkzIz5wnCbAzy/A36/+22+bLrZIm/7dscL8Y5+JfmtosuzL2/9oVmaXj07Q
hXwnKMiNMRQnTvfh3LpdEeOW8qrz1kuXVD4u9ZEr/dLNeh8zY43iXlD5jB3n7xcYoGlusdY1fuv6
DD49a/y26Vhx6ZwZCQIAZGXMmDEpsyePH888hSONUgjf3qZQablGkVFgePFV+0gZR37+ySuX+9Uj
GyMPAceQSoyJ7mfAUVvfdbO/oOjzr/pSgaJLvirV6sezM9Ln3HF/8Lhx0r+o8AlzkxKfXr70t/+Z
tzsnV/SPtJIHF6R3V090xrSpuQWHRR9duny5ouq8tJ+9Lnnt2rUvzlSI/rl+/XqxqczFtnqxW6+7
dH4mTwwXQ2h8UKAUbz1wf5puvLbj/dKJfffD//rdH45fv97fL3lHi08ScACQnaTkqNCw/hYLxzAU
1Gv3DToeAsOSM+OY9unvvrDZ6GOF2xiiMqTCw0JE/9TW1Xd5/1v/9h+if1Jnxu/+xYa70407+Puq
V2Yv/vWrL94XMl70w8WW1vf+83+6ezTR/VEqLnWU+OrrKikNEf1W4trctGfP/9G9Ahzu1Vt1j8LL
c9mSh/5ty+tP/n9/e0e6IZFio3U/eGrbT34cetdDfXXW/EcBALISGxseru/XXz0MW+M8e/ky/C3d
N4DhSuOvmpseo1QyYzduI+AYUuP8+jtwt9Fy8e47/+vT35+7UC36Yf7sWRueWRWocXVm6alRE3+5
7vl+tnX3/vf+potdz7Q6092A4wvXRoIUfzkwpVhdrDPqduVXt8uR9FWINuj/bXjpie8+2HNBU2PU
pLdfXzd5UoToh0oCDgCyEh0dNnXqfQIjVJAHBTgAGQsc5ydlHF6etGpxA2+FIeXv5yv65/LlK3ff
+fa+j0Q/pM6Mly7Ojxkzpk/PCgrQ/PMLa8Zp3I9sLl2+sus//rPrlY8LmDghTPTd8VMmVxb7oszN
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
```

## File: `reference/1440x900-scene.png`
SHA-256: `a30c5d4fc1fc06abf5771324de22cc8ab5946502e5bb3e4064f64d89dfaac294`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdCVxU573/8WdmmAFm
YAAZEASUxbAIUdEAkeCuMVpN1d6GfxpjkzRLb9Ikjclttb1mvY22N9qm2RObpNE0xd6orTbGRDRG
ohGMgoGIRBkXQGSRTUBmWP5ncANE5rAJBz7vF1HmzHOWOTOvOOd7fs/zOETMvEUAAAAAAAAomVoA
AAAAAAAoHAEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAA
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
AAAAUDwCDgAABAAAAJSOgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAA
AIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACg
eAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4B
BwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEA
AAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAA
AADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA
8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwC
DgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMA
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
AAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAA
AABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAA
FI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj
4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgA
AAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAA
AACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAiucgAADoJwy+sxfOnR8VEu4/
zMsg6qqL8/OOpWzbsmb3yRLrlVY6vxsX/2jW7KiQYG+DqC7OPZK9ddvGD/aVWC630Pre/cwLy6J0
QlgyPnj+pxtOXn7KNfquDc/M8rMcXvHrl5Isca/84cGJBntHlbftp7/+MK36ytbD5z310c8iHIWo
O7Luzv/+LNt6jRW1+phpcxMnhof7+QZ7GISlPD//dMaBbWs2HMiu1sb87IW/zhsm7Kje/cbyR7e1
eGkAAAC4BgIOAEC/oAuKe3HZI3O8LzyyVFYLo8ErOMwrOMhUYl6xxnwxRTBF/eClJxNjPZofVFcL
g1fEOOnnxpgPXn5qw7Gqq7Y6ZtrNY7adbBFPdJvWbXTccMfmXx39x4/23pmd317CYRh+95NPLRvn
fuFRne1Q3f2CpJ/hrvnLH91RIQAAANCjCDgAAP2Ae/iyJ5vTjbJD7/xl/dp9tpINnfvw6dPm3j/N
ra5Fs0d+bks36sw7nntj/Sc5NcJ9+Jz/d88zt42cuPiBR3KeX5lZ03bL/nHzo7al7WsnULDkpzx0
V8qVx1rf+//nhSVhuuLdf/rRqgMl1zhSnXfI9CCDLYKx6IyG4dPD3DblX1VhoXWb/fPHbemGpSD5
7x++tuPb7HLbwpiJs+5fOK65sTXtL0tH/eXKGqa4Bz5eNtHLcnT1f69Yk3OtmhAAAABcE2NwAAD6
nHb0vDvm+0uhwdHVK17/Y8rFDimW8pNbN7z+oyde2pR38YJ/WNTEaVIzUfzJ3zduyqmxNLfZ9PeN
nxTZnpw9K9ykbbXdurLyOuGVMC18mFb0FFPQ+HAp38jbl7SvWAhDeFyI6aqNm6LmPjLRy9bB5C8v
P7mhOd2QWCvSdqx/6BfLf7ObLicAAAA9jwoOAEBfcw9ZEDfSUcot9m35xHxVCYbVeqnjiT58XLgU
G4ii7OQjLSoyyo8lZxYvmOblFTY63HAgpfzKMyU5+3JDZ02Mmpbgf2C9uSfKIrRu4XG2Y8jP+Wbr
Ae38iV5eoePHeOwrKGrVJmbauGDpl7yUNftOX5VlWKuozwBwbW6u2omxXhOiPQOG6Ye46wx6h/IK
S2l53dHj577aX5KaUVpnaRIAgPYQcAAA+pir/+jRtrqM8rSUYwUdXPxr3YL93KS/K/MOm1uNqVFj
zjxdOc3L6D483EObUt5iE9WHN+27ceJtIYkJvlvNJ6tEt9n6pLhLh5qdeSzfrM2uvtnLIyQhyG1r
UYvAxeCbEGbLYXIPfp1dLgBAJnej9r7E4Ntn+DloVC2Xe3k6ST/hIW5zp/tVVlnf/9i88dM8az0x
BwC0RcABAOhjJr/hftJflpLsopqO2hncgjx00t9V5RVtiiCqqkuk8MKocwty1wrR4jlLTUbK7sPT
EiPiJoZv/jCt23GDKWh8rLeUm5zcfaSmquhkitkyMcorNtrXtK/i8pgdOo/hwbahRavz8yrqBAC0
w2hwHhM2IsB3iP9QT1+T27maWnf3xshwnaNjTZOqo/8TGl21j90T+h+z/d9cd2zH3iIBAGiBgAMA
0Le0jga9bVISa02JpcPOGzq9Y/NoF3XVNW2Cg0tLpE21HQ+jynxgU87ciKhxiWFb2h1qtDP0QePC
pSymLu/QoXKrsJZkHDlZFzXSL2p8kCG75FJRiaPBy9WWw1irymsYawNASxq1+pbo0DkTxyZEh2q1
7X0Pt4om1blG9ZlGzZlWcW1rw4bqlz8e6WVyTNp8UgiVAAA0Y5BRAEAf0xm0toDDYq3rON+QsoNr
P3sx4Lj6ierTKTuyK4VXwqzwoG4ONWowJUQNE7YBOI7l2+IMq/ngsXzpb//whCD95VaO2guHYa0j
3gDQwvhRQf9Y9dj/PvmTqbGj2k83mqmaXDQNIVrLzZqGER18V9c6qB/9aej8mf4CAHAJAQcAoI9Z
qq22eEKndewwgLBcTDHadzFTaO8p84EdyUXCaBtqVNtBRGKXq9+Nsba+NMVpB05fGM6jKu9Qhq1C
fERCtMn1UrM6q/Vi2qITACBs44bqn334R6//971+Q4fIXkmtbgh0sIxXNbp10Ojxn4WGBrsKAEAz
Ag4AQN+yXuxgotWbdB0nHDUXSjwcDW1zCket/mLAYW2vCKT82KYDBUIXMT9heDeuA7R+YaPDpcyi
7Fhq/qUe8tUnU8y2gT2Co8L9Lh17XXVxla12Q+vqrifiAOA9xLj2xf+cnTBGdJ5K6DX1Y1QN3tdq
oHVQP/vLSCEYcBQAbBiDAwDQx0ryT+aL0UadKdxbL8zXHibDWmOulpIDnau7yVUrSlpEGa4ebrbk
wlJjLmu3l0tN9o7dGdMSx0ycGG4WXaQ1xcQNt8UoHjevlIuBSgAAEABJREFUevvmVa2fdAwaH+O/
M7t5JlpL2cnccjHG2+Dn7+YoSuinAgxmnm4ubz5931DPdqowjp0606SuDBqualLVqpp0KmEQjXp1
U9sSD5VQOTRENKgaG9Ul7e5i+DDDxFiv3aklAgAGPSo4AAB9rCrv0KE86W/3mISQYR3UcFSX5DbH
H0bvESZDyyf0fqG+RmGr1Mguan8Yjyrzvo051cJ73PwovegSnXdIQpBtr3VlBbl5LX6Kypv71wxP
CHW7WK9RfTrlSLH0d3D0zeHuAsCg5aJ3evW39/h5t80svj509J7fvvWzZ97w8j3ZqMlvUp9t1BQ2
aI41aL+16vY0ak4KUd9mFXX9KFWjx7V2dMcPAgQAgAoOAEDfKz+2cd/R+f4jveLmzgnKXpPTeopE
rdZVWJvnha3JPnCseJqXl/+4+S2mRNF5h88fZxv7s/jIoezqa+zCWpLy6bfFUTdPnBjetalbTWHj
x0j5RvXhFc+/tN7cIkbR+t79zAvLogxjxoWYdpQUSM9YK9J2HMidOCvYP+H+uB0Z2063LuLQumqt
VVYBYGDTaR3++F+Lgv1b9S45V3v+V6s++uY7Wy3Z7Kk+eqerv4pbGzTmBk2egy3RuBKR2uo46iPr
tRlNqqqr9zV2lIfvUKfTZ84LABjcqOAAAPQ566HN6zflSRcEI5cse/iJhOGm5joOnbvvtIUPf/zH
x+f7X6zrKMjcscNW6+G14Gd33R1lq5jQuYck/uyuObYriIKtO7JLrh0cFGTuTikSwuDelXFGtW5j
okOMFyaIbVMkYi3JOHBSCk2MoePHXLq9WpK55bXdxdLOJv7s8VULbwwyXNzI6IQ73nr1hRcnmhib
AxjwliyePTpseMslpeVV9/73WxfSDcm4UR0MOGqt1xxqVBW3XqjRWKNEk+bq1iqVauwoCsYAgAoO
AEB/UJ69YtVrrssemeM9+oGnRj8gLJXVwmhozgEsR7e2aPbO2h0xy6YFe9+87H9uXlJd7Wi42Fkl
99MP12TWdLiLY5v2nVgwb4ToAsPwhDDbxUNuTnZ+2yIRq1laKEYGe4RPD3LbWtRcV2Kt2PrmyybD
U8vGDZu++L+mLxaVZdWOHobmbKV6twAwwI0JHb5gekzLJScKSh558f3is5WXl/h4dxi3qpoaHL4T
DaHqRt8ry4RO0xjSoMm5urmvl7MAgEGPCg4AQL9gMe976olfP/nx7t1HCoqrdc3pRnX+ka8/ePP9
TXlXiiYK9r1/z6/eTjpQUGebTqV5UIy8Qx/8+b/v+cu3JXb6fdRk7Nid0aUxP01B42NtRSLFhy5N
ENtSVd6htOYxRMbEDTddXlp9cu2KpT99Y8snmUdzy6qNzelGZd7hTz5+54/7GHkUGMh0WodnHl7Y
ckllde0jv3uvZboh5EQSKtHgkNOoblXHoW7wbXcwjiEeVIYBgFBFzLxFAAAAAOgJP/lB/ON33dZy
yRO/X7sn4/s2zXZ8NEWn1Qi7mjQO1ptUwunKAlFdr90vxR8tfZla/Js/HBIAMLhRwQEAAAD0DCdH
7T23T2q55P8+T7063ZCcLpI3JqiqocHhuyYp1ri8QBjUTV5tWhUW1woAGPQIOAAAAICekThrgpvr
lemoS8orX173abstz5bLndOpSV3VpMlruUTTENh2a2V0fQMAAg4AAACgJzg5ahffntByyXubvrRY
69ttnJVTKWRrUJ9sEg1XHjfpVY2tJqD9/niVAIBBj4ADAAAA6AF3z0tw0V8ZLONMacWm5G+u1Xh3
aomQT1XfpC5ouUBTH3i520p1Tf2BzDIBAIMeAQcAAADQXWqV6o5bb265ZM2GnfUNDddqn/V9eU5u
Z4o4NCdaFnGohLOqyfPC7//eWWCtbxIAMOgRcAAAAADdNW5UoNHlysyvZ0ortnxxsMM1VO/9n1nI
p2pobD0Sh7rRNjN1naXxw40nBACAgAMAAADovmlxUS0f/uOzrxub7FRV7E4t7lQRR6O6oNV0KlLA
0aT6x79PlpYzwigA2BBwAAAAAN018+ZWAcdnezJlrKT63WuHq2vqhUwqi1BdGUxUJRwKzzh9sPG4
AAA0I+AAAAAAumX8qKCW/VNyjheeKa2Qs+KxE+d++9K31vpGIU+juqjlw5zvnWpqGgQAoBkBBwAA
ANAt0+IiWz7cmfadkG3/obOPP3uwvFJWN5NGdau5V24eHeag0QgAQDMCDgAAAKBbxo8KbPlwZ2qW
6IxD2eU//83+Q9kypnpV1TW26KVicHYMC/IVAIBmBBwAAABA12k06hG+pssPq6przfnFopPyCmsf
/u8Dy1d9m2OuulabhsbGrw+WfLLrcMuFIf7eAgDQzEEAAAAA6CopYlCrr9w1PGwuEF21c2+R9OPj
5Tgx1tvV0OqLen5hzZ5vSquq62dPVM2dFHtl7wFDBQCgGQEHAAAA0HXBAa1qKHJPFYnuKSyu+8e/
T13r2dyTha327u8lAADN6KICAAAAdN3I1jUU358oFL3pWF5xY+OVWVdC/KngAICLCDgAAACArgv2
92n58Fi3Kzg6Vt/QcOL0lblUPD1cW85QCwCDGQEHAAAA0HVDPV1bPjxdWi56WWFJhWh1AG4CAMAY
HAAAAEB36J0cWz6sqKoRvexczfmWD/WOjgIAQMABAAAAdIfBWXf59zpLfVNTk+hlbQOOFgcAAIMZ
AQcAAADQdS0rOM5V14red66mruVDgxMVHABgQ8ABAAAAdJFKpdJqr3yjPldbJ3rfuZpWMYqzExUc
AGBDwAEAAAB0kavBqeXDqtadR3pJmxiFLioAcAEBBwAAANAzrPX1ovedP29t+dBBoxEAAAIOAAAA
oMuqqluVbBicnETvM+hbDbpRe94iAABCqAUAAACALmlqarJYr9RTGPTXo7eIS+uAo6rmeoxsCgD9
HwEHAAAA0HUt5zRxcb4eE5q4ODtd6wAAYDAj4AAAAAC6rmW+4GpwFr3PoG8dcNRej5FNAaD/I+AA
AAAAuq76/JV8Qa1WO+p6fZA7Q+s6kWoqOACgGQEHAAAA0HXVNa3G+PQe4iZ6mY+p1S7O1VDBAQA2
BBwAAABA1xWWlLd8eMOIoaKXjQy4sov6+obisioBACDgAAAAALoj58Tplg9DAno34PAf6uHkeGWu
lu9PFTY1NQkAgBC93kUQAAAAGMC+P1HY8uHIXg442gQo3x8vFACAZgQcAAAAQNcdPXmm5cNg/94O
OHxaPsw5QcABABfRRQUAAADousrq2tMthuEY7uvpoNGIXhMS4N3yYQ4VHABwCQEHAAAA0C1teqnE
3hgieodapYqNarXxbHO+AAA0I+AAAAAAumV/Vm7Lh7fG3yh6x01RwUYX58sPM4/m1VnrBQCgGQEH
AAAA0C2f781sOZXJpPHhGk2vfM2eOSGq5cMd+7IEAOASAg4AAACgW85WnMs4cvLyQ4Ozo5RxiJ4m
hSYzbm4VcHy+91sBALiEgAMAAADoru1fZ7Z8OLN1EtEjJoy5Qe/kePlh5tG8orOVAgBwCQEHAAAA
0F3J+7Ja9lKZEjvKe4hR9KjE225u+ZD+KQDQBgEHAAAA0F1nK86lZ5+4/FCjVj/04+mi54wJHd5m
/hT6pwBAGwQcAAAAQA/4+6dft3w4Z+KYYd4eooc8sXh2y4e79h+mfwoAtKHxChkuAAAAAHTP8YLi
+DE3XO6ZolKpZkWN8D1fY3TSFZ07X9fQKLoqfuwNi+YmXH7Y2Nj4q9UfVZyrFQCAFgg4AAAAgJ6R
d+bsDyZFX37obHSNGuo8Ndi0cNTwqmpLdkmF6Dyd1mHlE//Pw2i4vOSTL9P/9cUBAQBojS4qAAAA
QM+I0KlEVaueI43DhqsctUaTfum8cUun3Cg6b8ni2UF+3pcf1tc3vPGPZAEAuAoBBwAAANAD5oX7
PzJplKaksNVSB23TMFvFtNpRM39cYLTvENEZU2NHLZge03LJ/21PLWb0DQBoDwEHAAAA0F2zbhj2
q4mRDm46UVerap1xNLkYGz28pF80Bu1DcWHyt+lrcl/+0IKWS04Vlr7+9+0CANAeAg4AAACgW6YF
+/x2ymiNzkGlUkkPVSVnRM25lg2avH0b3TykZ8L9PFTytjnM2+PNp+8zODteXlJnsT616m/SnwIA
0B4CDgAAAKDrJgUOfX5GtFrKNhwufrWWIgx1/glRX3+lkUrV5Du80eTj7KQJHOJid5uRIX5//Z+f
+5jcWy586f1/H88vFgCAa3AQAAAAALrk5gCv52eMvfigqenyclVDvbrgRGNAsFBdqdhoMg0VzobI
0Fzz11nX2qCnu+sDP5oyb8p4B02rO5Hbv85k5hQA6JgqYuYtAgAAAEAn3eTn+b+33aS9lESoHFSO
JueWDRqN7k3DRly94oHD5r/+c3fOidNnK6ovLwwPGjZ3cvSPb427ur2Ubvz2z+sFAKBDBBwAAABA
p43x8Vg9J8bRQdNyoW6Io1rXakmT3tDoFyw07XcMr6mty80r8vRw9W3dG6Wl9dv2rfrrvwUAwB4C
DgAAAKBzRnm7/XlunFPrdEOi0jQXcbQeR7RJ59g4PEQ4aEUnNTU1vfrR5+u2pAgAgAwMMgoAAAB0
QrjJ7U8/iL063ZA0NTTV17Sd5URlqVMf/16cPy86o76+4Td/Xk+6AQDyMcgoAAAAIFfIENc/zY3R
a6/5Lbq+ytpwzurg4qDSatQOainyaLA2NFTX/u/6dVbPIf8xM25UsF/HuyivrP7XFwf+7/PUM6UV
AgAgG11UAAAAAFlGuBveuP1mo5NOdNLqr7I2ZJ288HvkSP9psaNCAoYG+3sP9XS7sLDmfF3uqSJz
fnF69oktXx4UAIDOI+AAAAAA7PM36t/44QQP506nG69+nf33Q+Z2n9I76gL9TGcrqgsp1gCAbqOL
CgAAAGCHr6vzq7fHdSHdWLM/51rphqSmzvJdboEAAPQEAg4AAACgI94Gp1fnxZn0TqKTPsrIff/A
MQEAuC4IOAAAAIBr8nR2lNKNoS7OopM+zjzx2r4jAgBwvRBwAAAAAO1zd9K+envcMKNedNK/Dp/6
457vBADgOiLgAAAAANrh6qh9dd7NAW4G0Umf5uT/YXemAABcXwQcAAAAQFsGrcMrc2MDPVxEJyUf
O/27Lw4JAMB1R8ABAAAAtOLsoHl5buxIT6PopC+Pn3luR3qTAAD0AQIOAAAA4ApHjfpPP4gN93IT
nbT3ZNHyzw82Em8AQB8h4AAAAAAu0mnUq+bERA51F52Ulley7LMDDU3EGwDQZwg4AAAAABsHter3
s8aP9R0iOin99Nlfb/umnuINAOhTBBwAAACA0KhUK24dF+NvEp2Udab8yU/SLA2NAgDQpwg4AAAA
MNipVeKFmdEThnuLTsourvjlv1PrSDcAoB8g4AAAAMCgphLimWljJwUOFZ10tLTy8S2ptfUNAgDQ
DxBwAAAAYFD77ZTR00N8RScdLzv36JbUamu9AAD0DwQcAAAAGP6lv1AAABAASURBVLx+NTHqtlA/
0UmnKqp/sfnrqjqrAAD0GwQcAAAAGKSeiB91e0SA6KSCyppf/Gtf+XnSDQDoXwg4AAAAMBg9Ehf2
o6gRopPOnKv9xeZ9pbV1AgDQzxBwAAAAYND5aXTInWOCRSeV1JyX0o2i6vMCAND/EHAAAABgcPl/
o4MeiAkVnVRWa/nFv/adrqoVAIB+iYADAAAAg8jCyOG/uDlcdFLlecsvNn+dV1kjAAD9FQEHAAAA
Bot54f5LbokUnXTOYn10S+qJ8moBAOjHCDgAAAAwKMy6YdivJkaJTqqx1j++JfXY2SoBAOjfCDgA
AAAw8E0L9vntlNEqlapTa52vb/jlv1OPlFQKAEC/R8ABAACAAW7iCO9npo1VdzLdqKtvePKTtO+K
KgQAQAkIOAAAADCQ3Rzg9cLMaI26c+mGtaHx19u+ySgsEwAAhSDgAAAAwIA1xsdjxa3jHNTqTq1V
39i47LMD+/NLBQBAOZQVcDhP+8XyV6eZbL9aKnJz0j9I2rwpq9IiPdT63L18+bLQU6uXvrTmeH2b
1VxDb3v/+YURuprdr7zw6M7SC+3vf375kjBty2a5m1fc+Z65Su//xAtPPxB0ZXld5rqFL3xptnZ4
aHqfO37+wJKEAGP16eSkd36zJa95HCqHoKn3vvJQTLBOiOqSw5lpr63bvCO/Xsh+vTH3PvVKdO5T
T3+YUt6FvV+i9blj6dJno/UXX6AAAAAYFEZ5u62aE6PVdC7daGhsWv75wa9PFQsAgKJ07n/3/YM1
92Back6lKWrys0vumuNnN6NxMAWG+umsdUIfHh1gvJhpVGTs3J60bc/uPFtukX9wT9K27UkHS+uu
rFWRmrIraZv0s/2DlFP2QgGH0bPuWZYQIPKOHLb4Tl907/2Rzs3LtaZAT8fy3NR9B1OLtBFxs59Z
NHaYVsik8wpLjPM0p+7KKO/a3i8+G5Sw4JFovQAAABhMwkzGP/0g1slB06m1GpuantuRvvtEkQAA
KI0Su6hUpG1e91yWdv6S51+MCxjjpd3UcU2E1pZrOBalbyoKnR8YGm5It1VDWGvTPtuYJpwTHgqd
6K/N2LHhua9aD45dfWpT0oeb8oUsep/pCQGO1Qef+/07qYH3fvRkzPTYgDVZOVWiNu29lTPfszUx
jb3j/aUzTDqto5DJITh6Uow297WdhVVd3LuNzi/qkcQoYT5dGeQrAAAAlC8uyHtcoMlkcHbT65x1
mooaS3ltXUF5zZdHTp88e+5Cm5Ahri/PjdVrO/ddt6mp6XdfHNqRWygAAAqk1DE4dO4BY/z0QpRW
1ljtNDUEJATpK80Hk3OMsxPDYrwdUspldBIxBMxPvGtMtfRbTcbOTzfl1HbQVmcwBbtrRVmpCI2J
FSUFFhHk72nSiqrmQzPF3vPx0ngvIYqPbH9ubZrZ3vFepA+YPSvYcvAdu11aOtq71jh9wR0JlrSV
W8QjjxJwAAAABfN1c74z7oZbowJMLk7tNvjlzNFHCsu3ZJz4JrfoT7NjXHSy62Yv+cPuzG3fFwgA
gDIpMeAwJT79cmLzb3VH0pLz7Fz/u/qFjnHXVln1JlFTpwseE2rS5RRahF1usQmTY22/1ASZv/wk
p7ajVXRGV4MQ1W4Jc2PCi7LqhHDU6y9XalTmp2/a4ZwQHR0RFp8YvSfleJ6cUTBMUZPneJd+8m5u
id2m1967KXreI3Ei5c3NqdbbHhEAAACKFObjdnd86MxR/hp7Y4WG+bjfYDLWjT2vahKdtfqrrM3Z
eQIAoFhKDDhsY3CkFdXUFeV+snP/oZqOGzsEhYb56YRjwqIXE2yPHSP9TdsKC+yWUVRn/mbpn+V2
UbHUNBdrlHyw/J1s7+l/jRZ1Vuvl4Tws+el/fDX9Na/IZ154fMGsyWN22hsxVKL1nDYrUpezoePK
ETt7t20kJliUmqNve8Qj1DY0a9SMxLFJH6RXysh3AAAA+oVJob4v/ijWSV5nk8b6RsvZrqQbr36d
vSHrpAAAKJlCx+BIei5dxpW/ROsWHuXjWH3knXeTMyzO0xcuWhAUFW7YX2A3YugMi7WypEwID59g
D4cSv+BhOlFVVNocOji4uou68nopULBU11RJfxn0rjKKJV1DJyWGWlNeyZLTn+Wae9c2/xgCpk8L
uNg0KGZ21PYkAg4AAKAQP5sY/vMpo1QqlZzGTQ1SulEnGkVnvfvN938/ZBYAAIVT6hgc7dP5TE9M
9GsOL+ry09Zsy6l0D5gYqK/LS9+akp5tdbZE3bZgVlCsn/OOcnv5yJUxOKyV5rS1O80lHWQN5aeS
s04nzope+uvH8w1hXqJkY+opW9cSvc/9y59K1BZmHC+sMgRN9xeVmUey7WcrxpipY/2K0lZmVgo5
rrV3a+n6p3+5vrmJKfauj5ZOrtu84p51TBMLAACU4SdxI/9zaqTMxk0NTc3pRqeLNz7KyH33m6MC
AKB8AyvgEPoxcZPHXPjVXLppW47wiwz3ECUHTzXHE7X5OYWVs6Jioj11WXn2qhguj8Eh6jILN0kB
R0eNa1OTPlztftf9cWER1ad3b1j/2sHmbMJamW0uFdOCJ/oHi+qSjJSk19busVuUofOLTIzWZyTt
zbDT+8be3gEAABQrNsj7l7eOltm4qVFKN85LGYfopI8zT7y274gAAAwIqoiZtwj0Iw6jFz31dkLh
b5a/v6NYAAAADEJ6ncM/H73Nw+Aop7Et3SjtSrrxr8On/rA7UwAABooBVsGhfFq9Y9GRNWv3ppFu
AACAwepnE8M6kW50qXbj05x80g0AGGCo4AAAAEA/MtTovPEXs3QOGrstL6Yb9Z1ON5KPnX42Ob3z
c60AAPo1KjgAAADQj/wwOlBWutHUZCmr60K68eXxM8/tIN0AgAGIgAMAAAD9yISRQ+22saUbZ+ua
rJ2eEnbvyaLlnx9sJN4AgIGIgAMAAAD9hcHRIWrYkI7bSOmGtawr6UZlff2yzw40NBFvAMDARMAB
AACA/iLYZFSpVB00uJBuNFo6nW6otGq1QVtP8QYADFwEHAAAAOgvXJy0HTxrSzfKLV1LN3RDHI0N
nV4RAKAgagEAAAD0D54u15wd1pZuVFga6xpEJ6kcVDoPR5VKpXPQ6DR8+wWAAYsKDgAAAPQXlvr2
iywuphvnu5RuDHFSqVUCADDQEXAAAACgv6g6b213eX1ll9INTat0o+q8xUIvFQAYuAg4AAAA0F+U
Vp+/eqG10tJQ26V0w7NV7UbpuToBABi46IUIAACA/sJcXHWudRGHLd2oqRed1KZ244KcwnIBABi4
CDgAAADQX1gbGvcfL778sL6qK+mGUEvphqOUcbRZ/MWRAgEAGLgIOAAAANCP7D165sIv9dXW+uou
pBuiOd1o+y23qanpq6OFAgAwcBFwAAAAoB/5NOvkufNWW7pRZe30yiop3XBSO7TzFffzrLzqus7H
JQAA5SDgAAAAQD8ixRB7sgq6mG54tp9uNDQ2vZKcKQAAAxqzqAAAAKAfmXXDsInDTKKzrl27Idl0
MPd0RY0AAAxoBBwAAADoL6YF+/x2ymiVStW51S6kG9r2042s/LMvf075BgAMfAQcAAAA6BcmjvB+
ZtpYdWfTDSF0Ho7XSjeOFVU+9revaiyMvgEAAx8BBwAAAPrezQFeL8yM1qg7n24McVTrNO0+lXGq
dMnf91TUWgQAYBAg4AAAAEAfu8nPc8Wt4xzUnR7/XutxzXRj67cnn/vn/vrGJgEAGBwIOAAAANCX
xvh4/H7WeK2mK+mGxrGddMNcUvnn7Zm7c04LAMBgQsABAACAPjPK223VnBhHB01nV9S669qkG+et
DeknS3YdKfjH/lwBABh8CDgAAADQN8JMxj/9INapk+lGY1PT3787fq6pMcjkOsTgdOJs1fGSqu/P
VHybd1YAAAYxAg4AAAD0gZAhri/PjdVrO/d1tKmp6XdfHNr2fYEAAKA1Ag4AAABcbyPcDa/MjXXR
aUUn/WF3JukGAKBdBBwAAAC4rvyN+lfn3Wx00olOWv1V1ubsPAEAQHsGV8Dh5eGeED0qImi4p7vR
w+jiZtBLv7i5GBx12rLKqura89J/+cWlR47nfXfs5IEj31dU1QgAAAD0HF9X51dvj/Nw7nS68erX
2RuyTgoAAK5BFTHzFjHQLZgWHxcVFnVDYLCfb6dWzDaf2v/d919lfLdr/yEBAACA7hlqcHr9hzcP
dXEWnfT+N0fXfPO9AADg2gZywOFj8rhn3swfTpng5moQ3VNeeW7zl/vWfZJ8qrBE4BpuGnXDjLjo
jtt8tO2LEwVFAu15JHGeq76jL3wnThd99OkXAgAAZQpw0//vbTf5u3X6i9lHh3Jf+/qIAACgQwOz
i0pYoP+9P7z19sk3ix7ibnS5e+506edfX+xd+uf3BNozKnjE4nkzOm7zxf5DBBzX8uOZE72HuHfQ
YN+32QQcAACF0mnUr827eYjeUXTSx5knSDcAAHIMwIBDug3+8x/P0ag7N6G6TDePjhAAAADopB9F
juhCuvGvwyf/uOc7AQCADAMq4HB20q164oEpMWMEAAAA+pNFY4NFJ23NyfvD7iwBAIA8Ayfg8B7i
/sZvH40IChAAAADoT24Z4e3WyUlhk4+e/t0X3woAAGQbIAGHo077xm9+QboBAADQD80I6dxMdl8e
P/PMjnQBAEBnDJCAY9WSByOChwsAAAD0MzqN+pYR3vLb7z1Z/JvPDggAADppIAQcT969cFps58bd
KDpb/vW32WmZOafOFJeWVx7LO2100Xu6Gd1dDUOMrpEjR4wKGh4RHODl4S4AAADQDRNHeOu1cr9z
puWX/PZz0g0AQFcoPuAYGx7yswW3yW9fWlH5h/f/sXnXvjbLK8/VSD8Xfk9OvVgSGRMZtnje9Mnj
b3TQ9MqcLAAAAAPe9JHDZLbMOlP+60+/sTQ0CgAAOk/xAceSuxbIb/zPnXtWvLf+cpBhV1rWEeln
xDDvn82f9R8zJgoAAAB0hkHrMClwqMzGT25NI90AAHSZsgOOGXHRN0WGymnZ0Njw4l+SPtr6hei8
EwVFT7++9sNPdv763juC/XxE58WPHRUbGTY2LGiI0ah3djI4Obq5GqTlFVXVNXXnq2vryivPZeSY
U7OO7D6QKa6jG28IlM5hsL+vn5fncF8vjVpTXnXubEXVYfOprzK+25qSJvoTF73zyOHDhvt4Bww1
ebrbTqWLXu+qd3J1kf50dnF2Nuidas6frzlfV1NbJ/1ZdLY8+3hetvnUgeyj0u+ip3m6uSaMi4oO
CwkL9Dfq9XpnR2dHndHFcL7OUlZVJZ1GKUo7W1l1prT8wOGjO9IyBAAAg8+kILnpxs5jp89Z6gUA
AF2liph5i1Csf/3pWemKV07LpS+/+69dX4tumzBm1N6M72Q2njQ+6s5ZU2KjwpydHGWuUmexpmYe
Sdq2q1PXw3955pfSgXXQoKS8YtJ9/9VyyZN3/2hW/Dj/oV4drFV5rnpW97XjAAAQAElEQVTNxm1r
Nn7a7rPSmZfOv+gFP3ryBSlhufB7RFCAFMFIf4aO8B/m7Sm6KuvY8X9+8fWmnXvP1dSK7hni5nrX
7Km3xo8L8ZdbcCua39mDR45Jb+5X6Vnffn9cWvKn/3ro1gnjRU9LTk1/dOXrAgCA/mH1nJti/b3k
tPzt5wd2mc8IAAC6SsEVHP9v1mSZ6YYUbfRIuiGRmW78eObEu+ZMla7JRSc56rQTx0VJP0dPFazd
kvyPz3eLnjY6NOh3v/ipnItzo4thyd0Lb59y85JVbx89WSD6wg8mxt43f5botsiQQOnnibsWfJz8
1csfbaquOS86LyJ4+P3zZ02PG6vTakUnSe/szTeGSz+P3fnD6Q8uPV1yVgAAMNC5O+lkphvVlvq9
J4sFAADdoBaK9cOpE+Q0yz9T8sI7fxPXi5ur/s3fPvbcf97dhXSjpZEBw6SN/OXZJ6QNip6zeO6M
v69c1qnSA+lI/vbiryeNjxLK5+zkuOgH0z555fnZCTGik342f5Z0HqQVu5BuAAAwOE0Nkdu3d/fx
M4y+AQDoJqUGHNJF5qig4XJavv6PLV27Xd8F0h3+//vDf/dgFjBhdIS0QWmzoif89PYZv773x6Lz
XPTOKx+9z3vIAJk018vD/Q+/vG9WvNzuIW4uhjVP//LJxT9y1BFtAADQCTOC5d5TSc7tm1pRAMBA
otSAY2J0pFbGhOoVVdX/+mKfuC6C/HzefeYJv6Em0aOkDf71+Sc7rgdpahJ2NIk7Z0/51U9/rFKp
RJe4G12efeguMVBo1JoVj947OjTIbkuD3un955fEjx0lAABAZ3gbnMb4eshpWVln3XeqRAAA0D1K
DThi5E2esufQ4YbGBtH73Fz1b/zmFxfmRulxLnrn15Y+7OZyzY3bTS1MHm7LH/hJl9ONC6bEjBkT
FiwGCidH3fP/eXfHbaQc5I1lvwgLDBAAAKCTpof4ymy589jpRrt3awAAsEepAcfYsBA5zdKPHBO9
T7oMfm3pI8N9vUWv8RtqemXpw9KORJ/60fT+NefO+TpLcVl5bv7pzKPHj+cXSr/XnO9Ed6TQEf4z
b47uoMEfnviZzHmIAQBAGzNkBxzbj50WAAB0m1JnUQnwkdUTZO+hw6L33T1v2riIG2Q2NucVfnvs
+HfHTtZZrGNCg6JuCBwZIKt76k2jbrjrB1M+2Jwses7RUwWebq4eRleZ7SfcGCH6lHT2vsr4Ljfv
dG5+4Xe5J9ud89XLw33BtAm33jxuVMgIuxu8Z97Mz78+2O5Tt04YN/uWm4RsZyuqDuXkZp/IKz5b
cbayytPN6DXELdB3aHig/4hhQwUAAIPJMFfnMC83OS3P1tQdPM3kYgCAHqDUgMPd1cVum/qGhusw
ualGrZEukuW0LDpb/siK17OOHb+8JOmzXdKfN94Q+McnHxrm7Wl3C/fefuuH//6i+51uPvxk596M
7/ZlHbkw/OowryFzJ8X98q4Fdlf0G2ryNQ25MMWp9OejK19v+Wz82FF33jal4y2s+uDj4wV2prg/
daZtL9ySsoqNO/ds/nKfnDe0uKz87Y+3Sj/3/HDmr35qZ1DV6IiRl19RGw/9aI6QJy3ryNotO7fv
O3CtBv5DvX5y25R5U+Kk1OPywr9s2rZ5V6sBYp5/+O6Ow6bD5lOvJ20WHSourxAAAPS1W2+QO7wo
5RsAgJ6iyIDD6KKXM5yEdEdd9L47Zk2UM71Ievaxx/73TelC/eqnvv3++B2/fvHPv/q53TKQoZ4e
/zEj4UIs0jXnamr/609/2bX/UMuFBcVnpThAyh1WP/mgWm2n11JMVNi/vtgr/SKFI8mp6S2f8vO2
X1aTdezE199mC9ly8wr/+9W/btjxlei89//5ucnNeN/8WR03u/yKWpp9y01yJq9pbGx8e8PWP//t
nx03yztT/Ie//uOVpH8+fuf8O2dPubBQet/bNFv+4E863k7lueo25xwAgP5pdqi/zJbbjzF/CgCg
ZyhyDA6ZXSrKq86J3veDhBi7baRY4WfP/7HddOMCKYt58IU/V1XXCLu7m2h/d9dSUVX9k2W/b5Nu
XPbZ3gM7r/FUS4HDenGokatJ0UbX0o0L/rLpMymD6LhNdHg7I6f+cMoEIcPbH39iN924rPa8ZeV7
6xf99g/V56/TvMUAAPSJkZ6ufka9nJZnztV+V0TtIQCgZyg04LDfP0VSVtnrAYfeyfHGkfanGv14
e4p0cdtxm5rzdRt37hH2jA4N0mm1okukpODoqY5uknz5zbfCHjmdg/qPssoqc0Fhx22GD/W6euF4
GYOqfHP46J8/+pfopG+/P155zn6SBQCAcskfXnTb95RvAAB6jCIDDrv35K+b+DGRWq2dbj7W+vp3
//m5kGHdv3darfUdt5HSjVvGjBKdV2exvvcvO4eRcyJf2NPBbLX9U1FpeccNXA1tbzElREca9E7C
nvf/+ZkAAABXmTlS9gAcRwk4AAA9RpFjcHTQ16MlV72z6GU3j7Y/h2i2+VRxWbmQIe9M8fcn8+3O
/RE3Omzn/gzRSVu+3Gf3vMk5TnfXvg84ZsSNCxzm7TfUc5jJ08Po4qrXG/SOeifpx34qcbWrPydy
IqT8MyUMhwEAwNUivd2Gusj6DpZfWZNbdj06FAMABglFBhynS8qamprsjjPq0vsBR9AwH7ttCoo7
MfNZQclZuwFHoK/9nV7tq/Tv7LY5U2o/OXLqageZ7vuPGQnTY8fG3Rju5KgTPcfo0raCI9jffmFt
alaOAAAAV5kRIrd845MjeQIAgJ6jyIBDSjeqqmuM9vpKuBp6PeCQk6EUFJcK2QqK7Dd21XelTqHw
bJndNg2NDY2NjXYnUrn+7vnhzJ/OnTHU00P0gqvHrDUa7I+LlvbdEQEAAK4yXfYAHJ/TPwUA0KMU
GXBIKs7ZDzikC1fvIe5FZ2V1D+kaOb1g8s6UCNnyiuw3djXIGpa8jfwzsnKWhn4WcHi6ub69/HE5
M7Z2mRTrtFniKqOw9kRBkQAAAK2NHzZkiN5RTsvDxRUFVbUCAICeo8hBRiXHC87IaXbL2K6Mxymf
nAqOk4WduBKW09il8xUc0jW8zHFAGhubRL8xzGvIut/9qlfTDYlGrWmzRE5u1dBvRroFAKD/mCF7
eNHkY5RvAAB6mFIDjgOHj8ppdtMo+4OAdkd9Q4PdNp2KDKz19i+bm0SnMwj5M+bW19t/RdfNisfu
HTFsqOhlV1dwyHlbdQ5KrX4CAKCXaFSqyUGyRgprampiglgAQI9T6kXa3m8PPy7m22029abRzk66
2vMW0Tsqq2t8TEM6buNj6sTIEcPsbU1SUVUjes3VV/t95Sezp8ZEhslvX1pRWVlVU1XTttg1cJh3
x72Zrq7gkM6wr8lTdMjd1UUAAIAW4gJMRkdZg5FnnC4rq+2tr2cAgEFLqQHHoRxzWWXV1cNDtuFu
dLnztqnvbtomekfFuWq7bTo1NOZQT3e7bcpl7HQAuOf2GXbbSPd/0rKO/G3rF5/tPXCtNn955pcT
Opz29epMR84ZDvDxEgAAoIXpIfRPAQD0JaV2UZGkHzkmp9n982d5urmK3iEn4PAeYj+zuExWwFE1
8GeMDwv09x9qP0H4/Xv/uOfp1R2kGxInnZ05Zdur4LD/tkb28sggAAAoi06jnhIkq2NpQ2PT9mOn
BQAAPU3BAcfmXalymrkbXZ75+SLRO3Lz7I916u3RiYBDTuPj+YVioBsTGmy3zcfbUz7Yst1us0C/
To/icSzP/reu8OAAAQAALrllhLejg0ZOy/35JVWWegEAQE9TcMDx6Z79h3NPymk5Iy56/rQJoidM
GB3R8mFq1hG7q4yPGClnshXRPCfL2LAQu832ZdrfaZ9obLI/QqpaI+sj5+tlfyyS3Qcz7bYxebjZ
7cd0dReVvRnfCXuC/XzbfBi6r9HezCya/jSDLwAALc0M8ZXZ8nPKNwAAvUPZ10vvbPhUZsvn/3Px
oh9ME90wMmDYX559YsVj97ZcuO/QkdrzdR2v6OZqWDx3upDh3ttnSo07bnO+zpKamSP6pZraOrtt
fIbIGpFETiXLoe/Ndtv8ZPYUu22u7qLyzeGjcnqpLH/gTtGjpDe34wYmd6MAAKD/cXbQxI/wltOy
vrFxV+7Ar0UFAPQJZQcctiIO8yk5LR00mt/87P/9zyM/NeidRCdJq0jr/uvlZ6++Yy/d/P/2qJzL
7KnOTnZGgpAaSM2EPQePHGtq6vQ0sdfHudpau23klGZIDM6OdtsMcbNztT/c1+ueeTNFlxzMtj8P
caCfj/TBEJ0UFuhvdNG3+1T1+fMdr+vrZWduFwAA+sTkYB8HeWWGe04U1fanOekBAAOJ4ive12zY
Kr/xwum3fPLK87NvuUlm+zGhwVImkvzmig6qP+QMBTLEzfWd5Y8PufZYp24uBqmB3fIN2+6+/Fr0
V1XV9gOO/5iRMHK4/SHWy2QMpDp6ZGDHDZ5a/B9OjnZypWv5+2dfymn2k9lTHrvzdiHbAwtnf7Ri
qcGp/ZStutZOwOGo0z61+EcCAIB+Zkawj8yWDC8KAOg9Sp0m9rKtX+2ffNPo2yffLLO9l4f7qicf
XLJoYXrOsa8PHTl1pri0vPJY3mnpprqnm9Hd1TDE6DoqeHhkyIiI4AAvGR0lNuz46qe3zxgZYOei
fVzEDet//5ufv/jK0ZNt50UL9vN547ePypl2NDf/9KYde0V/JWdszqGeHv/607PSu/b9ifyis+VX
T0OzL/PIuZraskr7AcfjP5m//7vvj55qZ5456d1c/sCdM+KihQxXj8Eh+fKbb6WN3zTqho7XVavV
P//x3OjwkR9+8sX2fdeczMVF73znbVMWTJ0Q6NfR9z/pjAh77ps/a9aE8Z/u2V9UViGdwPrWN8GK
yysO5dgvKQIAoAe56hxi/GXNnl5X35ByokgAANA7FB9wSH77yl99PN1jo8Llr+I31CT9/GBinOi2
pqamdzZs/f3jP7Pbcpi3p3Rtn3MiL+vYycPmk1Zrw+jQoMiQ4aEj/IU8b/3fJ6Ifk66388+USCfW
bsvZt9x0rTqaHz35wmHzqczvjwt73FwNH774qzUbt73ToorH5OEWExn65KKF0tkW8lw9BscFf/7b
pg/+57+EDHE3hks/BcVnt6akph/JtW1To/Z0N5rcjH7enuFBATLf4m+/Ny+YFm+3mXSGf7bgtnaf
Sk5Nf3Tl6wIAgOtoRoivRq2S03KXudDSYH9IcgAAumYgBBzSHfhfrHzjby/+Wk7fh96wede+WRNu
mhY7Rk5j6VpX+lkg7F/HtvFFWoa0I9G/fZXx3R23ThLdtiMto6q6xtWg77iZ1OCJRQukn8KSs2WV
53xMHnbnTJFv/3ff//Vfn//0drmjeAzzGnKt3EGm7anpv7n//zloZM2xBwBAPzE9RO4XMPqnAAB6
1QCZdfJcTe1D//PnjOab533iV39aczy/F4cElzb+1B/XiH7v4+QU0UM27twjXDC8mAAAEABJREFU
v7GPaUhE8PAeTDcu+P37/9h9wP5ktD2lpKwi5TruDgCA7vNw1o3xlTVFWmWddd+pEgEAQK8ZIAGH
5HTJ2UW//d+1W5L7ZJKRmvN1j/7+jarqGtELpM3+YuXrNeftT8La5779/vj2fQdFT3jjH1u6fz6/
/ObbPenfiW544qW3ck7kievltfX/bndMEAAA+qdbRw5TqeT2T2norzPBAQAGhoETcIjmvior3k2S
rkh7KWjo2LG80/c8s7rH6zhOni6SNpubr5gZ41/8y98rrxo6tAsqqmqefmNtd672M48ef+wPb9r9
0tXxLqRc6afLV3229xtxXWQdO/7hv3cKAAAUYsZI2f1TjtI/BQDQuwZUwHHBZ3sP/OCxZz78ZGdt
L5Q87Pv2SAfPHs49+R//9butKWmih2zb8420QWmzQjkKS8qW/fn9iqoeyDikl/+/738suuRUYfF/
/u4Vi9Vqt+W1Bhm9rOJc9S//961n3lhbe12KaFa+t76nqmAAAOhV3ganCC83OS3P1tR9U1AqAADo
TQMw4BDNYxn8bs1Ht/7nb97/5+c9Us1RXnlu3b93zHr4N79++S8dt5Ru+D+5+p0Hnv/Tvm+zRTfs
/+57aSNPvPTWuZpaoTQ792fc8evffbpnf03tedE9H2zZ/uSqtzu1naampn/v3nfnspWlFVVy2sss
EvnH57t/8NjT0vH0SH1Kxx77/Rsr311/PbvGAADQBbND/WS23JFL+QYAoNcNhFlUrkW6vv3DX//x
StI/40ePirsxfPyoG0JHDLN7u/4y6br3+xMFaVk5X2V8tzfjO2t9J/pKfJX+nfQzLnzkzxbcevON
Ec5OjjJXrLNYUzOP/GXTNulPoWSnCkuWvPS29MvcSXHxoyNio8Lkz9vaxtav9n9/quChH82WM62v
FAy9/fEnKQezhGzyPxKFJWVS7vDq3zf/ZPaU26fcHOznKzpDyqp2ph365669p0vO2m0sJSnST+gI
/5k3R8dFhY0ODdJptQIAgP5kTpjcqe4/P1ogAADoZaqImbeIQcPD6DppfFRk8AhPd6OH0cXNoJd+
cXMxOOq0ZZVV1bXnpf/yi0uPHM/77tjJA9lHK3roXn382FG2a9QbgjzdjHpnJ4OTo5urQdiGmaiu
qTtfXVtXXnnu0Pfmr7/N7tSV+WAz3NdrasyYiKDhQcOGmjyMQ4zGC2/cuZrzldXVaZnf/2P7bvN1
HKzE0801YVxUdFhIWKC/Ua/XOzvqnRxbTm1bWHLWXHDm6MmC70/mHzbnZR07LgAAGCiCPVw++PFE
OS3PnKv90d++EAAA9LLBFXAAAACgRzwYE7o4OkROy3Xpx95MzREAAPSygdxFBQAAAL1k1g2y5085
xgAcAIDrgYADAAAAnRPh5TbUxVlOy/zKmqOlsob9BgCgmwg4AAAA0DkzR8ot39iaw6RgAIDrhIAD
AAAAnTMjRO5UYp99z/wpAIDrhIADAAAAnRDtO2SI3lFOyyPFFQVVtQIAgOuCgAMAAACdMH2kj8yW
yQwvCgC4jgg4AAAAIJdaJaYFM38KAKA/IuAAAACAXLH+XkZHrZyWhwrPFlWfFwAAXC8EHAAAAJBL
/vCin1O+AQC4vgg4AAAAIItGpZoUNFROy4bGpu3MnwIAuL4IOAAAACBLQqC3Xivr2+OB/NIqS70A
AOA6IuAAAACALDNDZA8vmkv/FADA9UbAAQAAAPucHTQJgd5yWtY3Nu5gAA4AwHVHwAEAAAD7JgcO
dVCr5bTce7K4tr5BAABwfRFwAAAAwL7pI+XOn7L9GMOLAgD6AAEHAAAA7HDVOcT6e8lpWVffsPt4
kQAA4Loj4AAAAIAdU4N9NWqVnJa7j5+xNDQKAACuOwIOAAAA2DFDdv+UZIYXBQD0EQIOAAAAdMTD
WRftO0ROyxpr/Z6TxQIAgL5AwAEAAICOzAwZplLJ6p+y49jphqYmAQBAXyDgAAAAQEemj/SR2XL7
sUIBAEAfIeAAAADANXkbnCK9PeS0rKyzHigoEQAA9BECDgAAAFzTrTcMk9ny86P5jXRPAQD0HQIO
AAAAXNPMELnzp2xn/hQAQJ8i4AAAAED7hrk6h3ga5bQ8c67228JyAQBA3yHgAAAAQPt+EOYvs+X2
o5RvAAD6GAEHAAAA2jdjpNwBOJJzCTgAAH2MgAMAAADtCDe5+Rn1clrmV9bklFQKAAD6FAEHAAAA
2jFD9vCin31fIAAA6GsEHAAAAGiH/Alit+bkCQAA+pqCAg7nab9Y/uo00zWerUl984UXrXd98JDn
1pUrn0uvFf2GLnD6X1cu1G1Zcee6PEtnVnQNvOn+qW4Zn+3akV8v+pbWmDBreowlfe1Oc4lVdI57
0B1zxzpmJielV158+fqgpSufml+edOcLX5o7u7UePLCe5BweG3/3rLFjAoODPbR11RX5eTnJWza8
9lVpp97xtnrw1fWXEwUAUIyxvh5D9I5yWn5fUllQ1Y++egEABi0FBRy1h7a8/4tUbfPvWr+EO5Yl
6FM3rPsg58I/qNYSc4U1Sgwkrn4xibMCTFl7+kPAETN1xuLq0k3S5bHoHJ0hYM6sGa4ifdPlgKN/
HFiPcQ96YsnDD0S5FWfu2bQlbU21CA8dGxMd88CjxpL8l9ce78Z714Ovrj+cKACAokwLlts/Zfsx
+qcAAPoFJXVRKTmes+P4hV8dRofeVidEfk7WjtQrdwyCBHCdOScsuOeBKH3G5pceXZdzsTjisy+F
1jNhaqioFgAAKJFa1Yn5Uz5nglgAQP8wEMfgMATc8dBtixPCgrU1h1M3P/fml4dqLj2l9Zy26K4l
0lMeWlFdkpGy4bm1+7Nr2tnGxX4lOzekecfPjgzwEqfeeXrFWm38I7NiYiIDgj30ddUluTlpa97d
vPVKeYVD+NSFSxfEjPF3c7RU5JpzkrdsXvNVYV2bLfuNfebXDywwZK74/ftrc2p1XqGL70u8OyrA
yyDqyk4lb3zvuS15VVJYc+tjH/08yijEgqUvL7Ctd/qD5StXZtW2c5BbXn+tOuaBWWPD3WuyD375
zrrtadqxjyTOmB4d7Gc9nbzhw+e25FzulWCKnLR00W0JQSajzlqcl7n23Q8/aFFY0f6z+qBnVi5L
9JeeX/TvpEXSX5UH37tz5d4S78jExHmJ0l4M1sqiwozMPWuTdqUUtypY0IVO/+j5xAidEAuX7Vso
LbBmrF3x020X3wy/2NuWzJ2UEGaqK8pMevfD11JL7RxJmzfpGgdmtjoExc5buig+VnojRE3+kfR3
3ktaf7HSR7j6XeOw9T6zExfcHxcW4S29uaezM7M2btm8PstOwa1O2lqCr8jbvnpjTquuH9bSlM/2
Xnpw7eO52Ftn+2vmgMRpYcEGbeXlU3GNV1cVOqnDD6EwhU544t550y+eutyUnZ++tqPmgRfaPVGt
Xot0zjveMgBg8LjJz2R01MppmVlYVlR9XgAA0A9ovEKGC+VRDx0dvyDC8fuUL1t23/AIivuP+JCo
MZHB53M2fbIvU/hOiZ8Yazjy2TelthBD6zl/ydJV03zLsne9989de8+bEmbOmud3eldqQXlj2x1o
3IMXzBgdFRTsmp/8/Evvv/nV4Yy8c/qw+NkjG48cTPm/XYcLGt2Co29eEKU+kJpdYPtn3WH03If/
8vObXU9/u+lfnyXtL2jwCAh3KtiRXlxn21SEJifl40OV+sAJL/z23lkNaU///v31xyw6r8hnli+5
b6Q1a++n72w7VOoSNGfOtHHVmck5lWWV+SdFwJQwxwMb3lvxz5RPdqSlHCsut7Z3kKGjxxhKv0hO
SSl1iZ0weU6U95iE+BFnD/3ftgMFziNvnTXWdCxtR74tZjFFLnhr+Y/idac++ezTpL2FTsPH3zVn
tOZw2tfNqcQ1ny04d/J0qU/EaL+yPf/zzob/+3Lf1m+OZltH/Gr5kgf8irZu//Rvn3z5yaHjtUbX
uuO5R6tancqG2kpzoXZMdGDN/qTn1iVvTtnz2aFTBVa3hBmTY4cHTw5zMX+zM2l/mUdE7O3xPoWp
32Q1r97xcV5hrWvnwIrrhsbe+e7SGcNLv/1442cbzfUjouL/37SA4oPfZElvs3vosnYP+7zL7Eee
XDVZn7338/e2frkpJfuk1WisPJFZWNcgOuIRcetjMwPO7N3w1rWH2xjWwfFoPWynYqRfcM2ht955
f8WWLBE6+YFZI2yn4mxte6+uwRTVwYew+dQ9++NY1anPtn+atCurQHhEjWjMSsnae7KdE9X6pTkM
7XDLAIBB5Z7okTeYjHJa/u2Q+buiCgEAQD8wACs48lPev+fdLNvt9J1Z+cuXPxsdE+6ek1IuTNHz
Holzy9320j1v5diGIfgsLeX44+8vmpcYmrXyWjfqi/Y891ZyWrn0W/PU7js/fGjnpac+SzbF3vPR
kpj5gZ+mpdfq/MY+sCCq7uB791y6Mb7ps08vNNRdWsMUOumZXyeOKd/15MoNO2zX6s5j5i6c41/x
yaqVv/mquTxhZ3rGkqXPzJ0Rk/L+juK8jJyKOouxTTecdg/yN79f33yQabna5a9OG2tcu+LBjbYy
EJFaqFv5cEJCsOlgeonWZ3bijAhr5rMvvL6+eWCITSk5z6x8OHHh2E05e80dP5uTm1ttTajOTUvN
uvDqdIFjwz2sGRuSVmy8OHLqjq/aO7aa0oycUyVWq2t+bkqquerCQn3zn9ZTr628OETFDrP1/aXx
c6JNm/ILLfoOj6RVxFN79YEJvf+cBfGmvO2PvrA+xXZO9m5KOfX2C4kPzA3b8WpWpbtP+4et9xwT
6FaZtW7lu5d3kS5kcHU3OgqrOb+y7lotOjyei8NhVB957d3Nm2xRXemadckJz9924VS08+qEMF/7
Qyhsb+LkiPI9Ty5/f2vxhQZfXmzZ3qZaq+9oywCAwUSjUk0OHiqnZVNTU/Ix+qcAAPqLgRdwVGQf
PHWxs4C1wpxTWhfkM8zgIMq14bGhfpZTq3fmXhpksT43M81sTYyJ9tRltT+/SX5Wenb5lYc6d//5
C+YlxoUFe18eVbzGz1uvE7WmwOgYj5qMdVn515iiwhg0e9WsscPMmx9d/WnahW3qPROifBzzdiVl
Xep8YS1NTc2tiw6aGOi8Q/ZVZYuDtJZIV9oWa0ZO6cUoobq0pFoYvTxNUkLjHTo9VFuc+mXKpZoX
S3lucmbFnOiocPe9+YaOnjVfNZaEpbwwu0wkLrx3lfuujTulqKi2swOI1uVlpV3aV2V+rrl6crif
FBYUig6P01xsZ7M67+CEIG1JStblN86Sn5WSZ10SGhnknpV2rcO2lmYcr1icsPDFR3027vhya/ql
E9htHR9PieXCqcjJLrr4YuvKCguqtRdORbuntIMPofALnR6kz9+XlmbvLIlObrnnR4cFAPRjt4zw
1mtlfUXcX1Baxr8SAIB+Y8AFHJaaKsuVjKFO2H639SHVal0NWqEzLVn5+pLWa+QbbMD8PqYAABAA
SURBVJdz7f3jbK2sbjE+h9ZzzkOPPxtdsztlV8rxQnNZbZ13zJLEsUInbd3B6CFdkdaUVFuv8Y+8
1i9yrJ+uYuO2PRmXExOd3igdkveMv747o3XjCtuhCpkBh+0gL5cPWJpfb4n1yhmokg7IdoTCUad3
1QmvhIe3J7TegKVUWt7xs+0Mllmes+KFl/PvTrx/3qLp8xYVmw9u3ZactDNH9rSv1jprTYuqh3rb
71qt7bq64yOxx/ZCpHNS3nLj1soaq/B2M0mnofhah1259c1VouiOR+bOfjZh9rKiI8kpe5K2SUmB
nREoqoqkKERrunYeYed4LBdOhbVlAcjlU9FOyNLRh7B5X9o2+5Ktwy0DAAaV6SFy50+hfAMA0K8M
xEFG22W1VpVbheVU0rubd7ceyqIq/1QHt+svXyvqvEPnR7nl73znqbdyLrQ3xY691P+kvrJMuqoM
MBmudbvbenjbe5u8Fy559HGL9eUVqc0lG5aaymqrKEpfsXZP67oPa0FOpehpddU1VdXSBf6GldtO
tboAtlRkF4k6746eFe1d5FqKc9asfmHNaoegsTHzp01O/PnD4bqVD24p7OZ9nI6P0/7qlhqL0A5z
118JCLTOfu5aYa2psnZ42DWlW9e9sXWdMAVGTpsav3juvS/5We9cvb+gw8imMv9Idtnk6ZFjw91z
0sq7cjyd0uGH0LYvKW3xa7mvHtoyAGDw0GnUCSO85bSsb2zclVsoAADoNwZNwCFqs/dl5U+NCTKU
rP4sr0sdEKx1FtvPxUda4+jYUD8h8psflRxPSyuLHp0Q6peyt/0qBmvhplf+XPfoY88ueVy88vqK
r0otNYXJBwsXz/Xxq85d216HFIu1tk5Id/LlV3N0xFKUk2yuWeLnI8zbd1xdmNDxs6LeVglyocLi
qqfM6XtfKxbh0fcGB3oaRWFJ2wa2ggKT7DoAO8fZhrXtgdn6zhSJMVExo92zdjQnDq7+UQl+2sqs
3PxqWYddcjxr/bpSY+jYR/wCTFo7AYelOCsp9fT0WZOXLEi/Mk2sjRSgRJnyM9M6Ph5t515dxx9C
S35Ock7NMmlfXlk7iu1uqu3OOtgyAGDwmBw41NFBI6flvlPFVRYm2wIA9CODJ+AQJVmbV6dGrrp7
2YbotE9SM7PLhCk0ek6UMfXd1/+YZT9BsBTlpeRbl8XdNnvn+5vK3aYvuGvpNJMQFy8ILfnp72w5
8vbdi155VL8mpbTO3Sc2OjKo6NOn3su6XIxRV1O4/pU/i0effPbRx3Tiz899VZq9JWlT9OOLn35+
TMqeTw6aSyzG8LixCV6lr63+ULpArSs/VSDix8yKny9OVVpqzDlmc43oOilhWffpnOULV60OmLNj
z+6c0iqDT0Lc2PDq7U+9st/c8bOiJje/wjEuPnFq6e5yq6X81GFt/Kr7xlblpCVnFlYK5zEJt8Ua
KlKzCq+uPLGUlZrLRGz0jPk5e/Kt1hJz7qHq7hxnm9ZtDyw1J/eDjWkJj8Yve6jQuPNUpdZz+sJ5
EdYj72xIl9Z1jbztlXYP2z30mV8nBhVnJh80S7mDKXLS3WHakh1mW7phm8l12WLdrgeXfpjSTo1G
bUrShx+EPr543lMfBe36YGdWiTCGR0bGRkWNMeSuWJ6Zdryj47ETcFz96swdfQilU7c1adf85bNf
XGJ9bUtWia75SDzMq1d9mma9+kS1mna34483AGDwmDFSbv+U7UfpnwIA6F8GUcAhrJVbX1lZZU58
YtbYxffFS7eyK4uOpOzblZwvrz5CuvB+632/+xYsWf3ys7aBIQ9+8O72hEXxl56uP7Tx5XvKE59Z
lPhigq37SX5RYUZWRdvREGwZx8uOTz6+7NHHhC3jyFnxworDixIfiJuxLEG62LXmH8lM2Zl2YUDK
qpw9K971WTL3tmeW6h3F6Q+Wr1yZ1a1SjqqcTx9cXrLkvnnTZiVOn2fr9HE4K31TivlCB5kOn62U
LuPfMSycf9/DiTpRefC9xR8Umsu1MdG3LZ3lZpRerDnrg1Vb16S2N1VqjXnNW0mmRbc98mSMUVgz
1q746bZuHWcr1rYHdufKvead7z1YXbJ00fRnlro5ipr8I2nPvpC0Psd26urKr3HYWu3h/JrRoTH3
x8720lmL83JT1r68ZlvzXDwXM4hrRxHlOatfWJGbuPCBhMnLoiZfeM25B7c/uXbz1uZZYDo4Hjva
e3UdfgilFG/jQy+ULr1v4bInpSOxFhcVmjPTbK+i3RPV8nza+XgDAAYFV51DXICXnJZ19Q27jp8R
AAD0J6qImbcIAAAADHpzw/2XTrpRTsvkY6efSZY1pToAANfNYKrgAAAAwLUxfwoAQNEIOAAAACA8
nHU3DfOU07LGWv/VCRlzmwEAcH0RcAAAAMBWvqFSqeS03JV7pqGpSQAA0M8QcAAAAEDMCJbbP+Xz
YwUCAID+h4ADAABgsPM2OEX5eMhpWVln3Z9fIgAA6H8IOAAAAAa7mSPllm9sP1rQSPcUAEC/RMAB
AAAw2M0IGSaz5Y5c5k8BAPRTBBwAAACD2jBX5xtMRjktz9bUpZ8uEwAA9EsEHAAAAIPa7FB/mS0/
+57hRQEA/RcBBwAAwKDWiQE4jtE/BQDQfxFwAAAADF4+Lk7+bgY5LfMra7JLKgQAAP0VAQcAAMDg
FTTERWbLz+mfAgDo39RCUXR+E95f+9qWe4NcbY+cYx567uDa/5zv1fyce9AdixbcPdaou9xaa0yY
u+CJW4NM2suLWq/S9V13knQkix746M0/fbfh7e+6tHc7G2/7Mju/hQ4Or73TOO0XL373lwdm98AL
6cFNSYfqc/+q1w6umB7e2VPR5RUBAFC44W5yA47PjhFwAAD6NUVXcFir8vOyc0pKrLYHOkPAnFkz
XEX6pvRKy4XntcaYqTMWV5du2mkuEd1mqTSbc0vya+tEp7mGTn9ibowxa/uKpJz8ssJD5aIndftl
2jm8nj2N/ZS1xJybISoqBQAAg0uQu6yA48y52pPl1QIAgH5M0QFHffaWd+7cIq4PS3HWc09niS5x
dDeZREnKts1rU2tF/9PPD+96sJZuenXVJgEAwKAT6CEr4DhRfk4AANC/KTrgcI55aOnbCYXPLXnj
E4/pHz2fGKETYuGyfQulp6wZf/8gJ+FnP7bNerbo30mLpL8qD75358r0ttvQek5bdNeShLBgD62o
LslI2fDc2v3ZNe3sTOc34e2Vi0w7XrrzPXOVPmjpyqfml29/zRyQOC0s2KCtLMpMevfD11JLLVdt
f/7S5S9G66VfFyx9eYEQxSmv/+jNivsvrJ4fkCjt2mBNffOFBz+r8Iudt3RRfKy/m6OoyT+S/s57
SetzmhOHDnanD3pm5bLEti9zr9na9vhdA29act/C2aEmo85amZe7NenD1V8VVrV7eKvTr1RqtL/9
i6fR0e+mpffNnh0dYLSeTtnw4XNbckou7VfnFbr4vsS7owK8DKKu7FTyxvee25JXJa7JNWjCMz+f
MS0ywMt6eve2D59LyimwdnjkF590CL910e8SYyI8rPlHspK27Lncgcg1dPrbzy/UbXvpHun9urjM
OeGhpa9MrX3t6ZfW5NS3fpt87l+5/BHLhjufTs6W9qv3mZ244P64sAhvfV316ezMrI1bNq/Pai/9
kT4/iXcsmSp9fvS2z09m+saNmy++a+7+d9y36IHoYD/bGTidunP9c0lZF15U0NTHPnrIc+sr6w9H
TV+cEOZnKUxN2frHpPS6qBmPLJiQEObrWHQk6d33V1/4OF189zc8tU2bOHdSQpC+xJz+wboNSfme
8xPnJcaGRRhqDqdufu7NLw/V2D9jzbv2SV6X7Dh1+vQgk6Olos26bdl5FbI3JZ3ShbfNjwwaE+Qr
HVVxXm7KZxv+uM1cYhUAgL4V7Cmr9+3xMgIOAEB/p/EKGS6UQ2MMmDdjtN685+P0covQ+t2UMG/4
uV3b9meVVpoLtWOiA2v2Jz23Lnlzyp7PDppTjxX7RIz2K9vzP+9s+L8v92395mh2caPPpVVsKYZ0
eb9k6appvmXZu9775669500JM2fN8zu9K7WgvLHDXWs9EmZMjh3pF1xz6K133l+xJUuETn5g1ojC
1G+yqlqv2WgtOXn0e4tPQpjjgQ3vrfhnypb9R09Wu0ywrR44RmN+85W3/mdLWtrJUk1U4rtLZwwv
/fbjjZ9tNNePiIr/f9MCig9+kyUdSge7O1t78nTpVS+zrqH1wev8bvrDsw/OMxYmf/bvD/cWNgwf
vWDOOL+89C+OV5y5+vDK66+sbq1rb/uNw2MnzxkVGDM6QJzc97fth6s8o+ZMGzv05L4vTtl2rfOK
fGb5kvtGWrP2fvrOtkOlLkFz5kwbV52ZnFPZNgAS2qDmTY2LHFaTk5K0M+uM88jp0yaP1xz+7JD0
Fl/7yE/VNgiHoKn3/uWRmz1O7vvgX9Lb5z3vh7dN8XUSpVkf7zQXlFdqwhJuj9BkpnxrPt98Eryi
HvnJNL9jm/53y8m276/GZZx0hhsOSyuWaIyzH3ly1WR99t7P39v65aaU7JNWo7HyRGZh27Pa/Pl5
ctVM38JDe9Zu2bXtWK1xeICpNCvleG2D3v/+/3pq2U3q7BTbGSjQjZg1c/IU49HPvimVPnceQXH/
ER8SNSbCrzLn420HTuqCZk27ZYJfwPRpN9QeSkn66pQqcPyCCV4nv0nPrrr07g8PnhzmmP3Nl5tz
6vyi4v9jwogbohJmGQs2bU3JrHYbN3niRO3hzel2z9iFXQdGBLqZt67/7Zv//KTQY/rcW6dfOrC2
7L8K2ZsyeE2ZOtqrNGfr9pRtJ885eY+cMy1meOGB5OO1DQIA0Gc89Y6Lo0PktPz3kfwjJXTlBAD0
awNlFpWa0oycUyVWq2t+bkrqpTv21bm51daE6ty01KxLFQ3OLVcyRc97JM4tV7rJ/1aOrWbhs7SU
44+/v2heYmjWyiwZnTWqj7z27uZN+fVClK5Zl5zw/G1zok2b8gtbX8PXlxzPSckprbQY83Oydlzo
A6JvfsZyas1b69Y3lxIUSFeSC+JNedsffWF9im0IjL2bUk69/ULiA3PDdryaVdLh7sw5V7/MNpxj
585LMOSuvlS5sH5HeskLTyUunDTm4Ma0qw+vldr2tn/hNNakrfvzkzttVQabDhY6rnw4JiHUlLq/
wOo8Zu7COf4Vn6xa+ZuvmhONnekZS5Y+M3dGTMr7O9off8SakfTnRz8rvdz4xakzEra9s7W4wyMX
PvPnjjWatz74wsY02yX13q0H73j/6Rl+FzdZmrIjvfLRsQuiN6fstB2GX9SEBO+KlLVZ+R1XDWg9
xwS6VWatW/nu5UKY9HYbmqJveyTaLWPtigc3XihO2bt+48WnhkXPuDtK7H5z1aUXlZb60NJXE+bN
3vby2uMXi0dKDn746CvptmqIlFzht2xxnE/S8yufS7e9BVvN4qPlk2dHun2Sf7kmqHDN6peMRQTD
AAAQAElEQVSbT8KXKfnOHz0aHXN83Z0rv7Qd4c4ss8fSZ6JjwpPMaTUdnrFLwUN+StJzW3Jsx7xz
w2tRkS9K67rnpFz11sh5FTI3JcrNa37/50sP9q7fkHz/8qX3T430S/nSTBEHAPSdQHe5I4xSwQEA
6P8UNotKj3IOjw31s5zatDP3Uo+M+tzMNLPVFBPtqZOxfl1eTnbRxcu8urLCgmqtn5/RUchVl5+e
mndxdZ13cEKQtiQnK/vSlaElPyslz+oXGhnk3u3d6T1jQk2ORUcu707UnErOLHH0ixrj342Eq/rU
7pyLl9+W8sKM/Bqjt8k204reMyHKxzEvLSnrUr2GtTQ1NbfOPWhioHP7m7KcSsmpuNw44+CpSo+g
hCDnjo9cOmmxfs0n7dJ1e8nx9IyiK1styNqzo0gfM3Wsn9bWCSVhaphjXvqmrKurSFqTDuB4hTF6
4YuPLrhjbAdlu9LnJ9JPnPrkYOFVXW+cg6NDvVq9qMpDqTnFhoDpoW6XPloVGftyL3bDsVbmFteI
IvPu4xcDprrywhJrq/dX+rSkXDoJJWWlJRarOTPnYlJjrckvqhEGTz+DzPe6Ijvr0jHb1q2U1h1m
uPqTIOtVyNuUxCEodvpLzz+3a+3btsl61j2/JExv9A6wHTMAoO+MkB9wMAYHAKDfGygVHF2g1boa
tEJnWrLy9SWtn8k36KULSzuXwcJaZ7W2nFGlrnmb0opVQg5rXXVN1aV71446vat0+Vhe02KD1soa
q/B2s0UGlu7tTqc3GbR1RaVVLW6V15XX1umc/fTS1utF11hqqywtXo7teJwv7M4onVjvGX99d0br
FSpsJ1y0VxpTXVNSfeUwqqpr64TeqNV2fOSOQq+TzlJRi5NmkbbToml57sadp+Ynxs8P2rNGO2F+
qDZ3y54Mu1PYWCu3vrlKFN3xyNzZzybMXlZ0JDllT9K2tLTiNsN2NH9+qiuqqq86gRefavWibG+3
Revq7Xz5UKtaHKpFOoHSkhafuTqhddRdnrTW9mmpu9zcarUd5ZXVrbZPiE6rk1IHq4z32rajllUT
0u9ax6vnx5X5KuRsSghT5LyXlsw2mdN2bPsyN7803+IcOzdxsYdWTpIIAOg9gR6ykuaztXWVdVTc
AQD6u0EccFitVeXSleGppHc37y5v9W92Vf4peSFFj5Eubi1CO8xdfyWw0Dr7uWulu+JV3f86YbuW
Fo7uPlJWcqk7gNbobXS01NoylB5nqbFdexelr1i7p3VnEGtBzjX67hrcTNJt/4sJgoOrh9Eoaiql
y/gOj7z5pAlXd22LNKo5FrkSE9Rnp+5KXbho+tSobG1MhDV3RYq8d7amdOu6N7auE6bAyGlT4xfP
vfclP+udq/cXtLqWt9oSCoOb65Ujb/uUX4unXN3dXHXWkqKuxkky9eB73ZOvwjkoYWyE9cizr763
Pr95Xa2P31ytAAD0NZlTqNA/BQCgCAOpi4rtTn6ru8fWetst8eYyh/bUZu/LyheeQYaStNSsHS1+
0vKv92yplvLC7CLhFRUz+lKHFFf/qAQ/bWV+br7dKeftvEzbzf6M/ArhHzk96NKNd/eA6dEmUX4q
Q86Vqt3tt1FTmHywsM7dx686d0erE5uTfa3qCV3A9CjTxZv5WreY2ADHMnOKubbjI7cU5abmC1No
cJD+4pOuQcGjvVtt2FKUtelgRfDUu5YmmCpzdiXnd+7KvOR41vp1mzeZrUa/AFPb6/Ha7FTp8+Mz
J9rnqm4s1vycwspWL8o4JiHUS1Rk51fYqwzqnm6+16231XOvQsqq6uuE1XKpXMg1KHJOEAEHAPQ9
Ag4AwEAycCo4LGWl5jIRGz1jfs6efKu1xJx7qLwmN7/CMS4+cWrp7nKrpfxUak6rm9glWZtXp0au
unvZhui0T1Izs8ukq+XoOVHG1Hdf/2PW9c04ynM/2JiW8Gj8socKjTtPVWo9py+cJ93xfmdDuu0+
vJ0rwatfZuthJqyVKVs+TY1OTHxoUX6SdHKcg6fOm+9dsfvdT9Ps9tdof/sd1wLUZ29J2hT9+OKn
nx+TsueTg+YSizE8bmyCV+lrqz/cUdzuKtoxC+5aZkneXS5M0dOXRGkzNmxPsbXs+MjzNm1Jn//o
whd/bn0uKb3Ea+ySn8+L0Im61q89bUd6bsKMYFHyybacAjlFDO6hz/w6Mag4M/mgWUqXTJGT7g7T
luwwX71uycFPXzs49sXEh18ybNiUU+/qFxobHVC38/3ndpaaUz/dNDV4ceI9yyyfSi/KGDrpiTi3
/JSkpJxe/lx1971uqb7nXkW9OSu3ZFb83bdGpq474hga/8hDC8fQOwUA+pqzg2aIs6z7F8fL7N5v
AQCg7w2gLio15jVvJZkW3fbIkzFGYc1Yu+KnG/NSkj58x7Bw/n0PJ+pE5cH37lzZejoMa+XWV1ZW
mROfmDV28X3x0r/wlUVHUvZJ9/mvdwWH7Qpw53sPVpcsXTT9maVujqIm/0jasy8krZdzJSld07Z9
mXvbzExRlZP86PKKJfctfOTRGKPOWpmXu2nVG6u/KpTVX6Od7ad3vIalPGfFCysOL0p8IG7GsgSt
rRbgSGbKzrRrVnCUHfxgZ33C3Q8nGoSoPr17w8vPJV2cCqfjI5dO2kPaRb9LTPzrK4uEqEjdtiEp
dOH81tsuOZ6elicFHOmbcuRNbmepPJxfMzo05v7Y2V46a3Febsral9dsyyq5Ohyxlm5avbJu0V1L
5j64Srpcry7JLTq1qcjWcUaU56z8/Uu59y16oPlF1ZWdTrW9qKyC3u+/3K33uo2eexUlBzf8Zp12
ydyHt8/T2gZY3bFhdfFtj/gJAEAfusHTKLPlifLr3HkXAICuUEXMvEUAA5dr5IKPls+o2rLiwXV5
fDsDAOCyeeH+v550o5yWP1ybXFrbu50sAQDovkE8yCgGOle/oJjAgOkLZwRXpz+5jXQDAIBWgjxc
5TSrsdaTbgAAFIGAAwOVc/jce16d5VuZd/CdV5KSiwUAAGhphLusOWKPlXKPAACgDAQcGKhq0956
ZtRbAgAAtGuEu7wpVMqZQgUAoAwEHAAAAIOOs4PGx9VZTkvmiAUAKAUBBwAAwKAjs3xDEHAAAJSD
gAMAAGDQGeEhawAOQcABAFAOAg4AAIBBJ1BeBYe1ofFM9XkBAIASEHAAAAAMOoEesgKOo2eZQgUA
oBgEHAAAAINOoLwuKsfLCDgAAIpBwAEAADC4OKhVw1xlBRwnyqoFAAAKQcABAAAwuIxwd9GoVXJa
nihnhFEAgGIQcAAAAAwuge6yp1Ah4AAAKIfyAg7XwAlL77stIdTXSycOb37pueJ5by/SJz294o85
9Z3ajnAPumPuWMfM5KT0SosAAAAYLAI9XOU0szY05lfWCAAAFEJpAYfWOD1x4YKgyo1J76XkV5bk
n6oKLMzO0Zo73z9UZwiYM2uGq0jfRMABAAAGkxHyRhg9WX6usUkAAKAUiqvg0Ju89XV5n67dsjfb
2rwg/8N7vhIAAACQKchd1hyxx8sZYRQAoCSqiJm3CIVwjVzw0Quzg69+wnLqnQtdVPRBS1c+Nb98
+2v5AYkJYcEGa+qbLzyYop2euOD+uLAIKRmpPp2dmbVxy+ZN1viPnk+M0F3ehDVj7YqfbsxrU8rh
6heZmDgvMTrYz2CtLCrMyNyzNmlXSrGtL4zOK3TxfYl3RwV4GURd2ankje89tyXvwkRqQVMf++gh
n5SkL0XCpIQgkzFvz9tFkQ8G5T659I2txRe3rPOb8MrKe8MPvn7nK+kF1o62BgAA0IPUKrHzZ7fJ
GWT0L/u/f+/AUQEAgEIoqYKjyvzlcytLE+9bNN2yZ0VSWomtgkPrF7tgSULLVlpj1IxHDGmrVz6d
Uu1srGua/vPHVsVad+/c/GxOaUm1MPkFGbVaYU5f+ZbPMw9NdjyYtHpnYZ2wlpgL23ZUcQ9d8uvH
Ew1HkratyzCXVgrn4FCTa3MmovOKfGb54wu8S1JTNryWY42ImzT/vqdM4qVHL6cSOtP0hZNSt314
z8pC4SEaPcWC/xo7P8ozeWdp814c/CJjxhhKklNym9MNe1sDAADoIf5GA1OoAAAGJEV1UakpTTuY
m1BtFdW5aalZZlvA4RDuPb0uQd+qmeXUmrfWrW8ec7RAHzQ/0K0ya93Kd/eaL3RpEekX/srIOVVi
tbrm56akmtvNEXTuPuEe1owNSSsuVXbsuNgXxnnM3IVz/Cs+WbXyN181j9+xMz1jydJn5s6ISXl/
R/nF1UsOrn8uKUvKL0SxlJWkpRTFT58a6Zfype0wtKaEhGBjUdrWnEqZWwMAAOgRgR6y+qdIzAQc
AABFUYsBpy4/PTXv0owq1tKM4xXG6IUvPrrgjrGeskYMv8RSXphdJsYsvHfVvZOmBTpf6c6i90yI
8nHMS0vKujQ6qbU0NTW3zj1oYqDzpUYV2fts1RkXleduPXjaMSgmwc+WKLkGRc4J1eYeTMsol7k1
AACAniFzhNGGxqYTZQQcAAAlUd40sfZY66prqi4nC9bKrW+uEkV3PDJ39rMJs5cVHUlO2ZO0LS2t
WMacsuU5K154Of/uxPvnLZo+b1Gx+eDWbclJO3PMOr3RoBXeM/767ozWK1S4SstFre1XS01JtbXF
U7UZKen5U2fMifZJOl4YFBsfLgo/SDllqxyRszUAAIAeEugu645PfmU1U6gAAJRl4AUcV6kp3bru
ja3rhCkwctrU+MVz733Jz3rn6v0lMla1FOesWf3CmtUOQWNj5k+bnPjzh8N1Kx/cUVMphRdF6SvW
7slvGWIIa4Gty0n7qsxpyfkzFidEhadopZhD5G9ONl+MQrqwNQAAgK4JklfBYaZ8AwCgNIMg4Lik
5HjW+nWlxtCxj/gFmLRSwFFTJ4RJK2fVenP63teKRXj0vcGBnsaaI8kHCxfP9fGrzl2bLrvCoqYw
OeXU4sQJiQk+sX4iOykzu+bS8i5sDQAAoEuCPGRVcJxgjlgAgNIM9IDDPfSZXycGFWcmHzTnVwtT
5KS7w7QlO8wFVmEpKzWXidjoGfNz9uRbrSXm3EOt+624Rt72yn1jq3LSkjMLK4XzmITbYg0VqVnS
7/WVW5I2RT+++Onnx6Ts+eSgucRiDI8bm+BV+trqD3cUX+tQ6rMPpmUnJi6421dUH/ng4OVJW+qz
O9zasKn/ueHRqOx3X3hwy1XzvAAAAHSGr6uzViNrCLYT5UzmBgBQmIEecFgqD+fXjA6NuT92tpfO
WpyXm7L25TXbsmxTzFrNa95KMi267ZEnY4zCmrF2xU8vzZZyQV15oblcGxN929JZbkZLTb4564NV
W9ekNs/zahueY8XhRYkPxM1YlqCVtpV/JDNlZ1p2h5OeWPLTN+bMGxOlr8zZk5J/JUyxdGlrAAAA
nRUor3+K5HgZFRwAAIVRRcy8RQAAAGAQuHN00CM3h8tpOWXNp/WMMgoAUJRBNAYHAADAICezgqOw
lOtLtgAAEABJREFUqpZ0AwCgOAQcAAAAg4XMOWKZQgUAoEQEHAAAAINF0BAXOc1OEHAAABSIgAMA
AGBQ8NQ76rWyvvsdLyfgAAAoDwEHAADAoBDkIat8QxBwAACUiYADAABgUAiUHXAcK60SAAAoDQEH
AADAoDDCXVbAUVp9vra+QQAAoDQEHAAAAINCkLyAw0z/FACAMhFwAAAADAqBHgY5zU4QcAAAlImA
AwAAYOAzOmrdnR3ltDxRVi0AAFAgAg4AAICBL3iI3BFGzWVUcAAAFImAAwAAYOCTOcKooIsKAECx
CDgAAAAGvkB5AUeNtf5srUUAAKBABBwAAAADX5C8EUaPllYKAACUiYADAABg4Bvh7iqn2XEG4AAA
KBYBBwAAwADn7KDxcnGS0/I4A3AAABSLgAMAAGCAC5I9hcpx5ogFACgWAQcAAMAAFyh/ChW6qAAA
FIuAAwAAYIAL9JAVcFgbGs9UnxcAACgTAQcAAMAAJ7OC4+jZKgEAgGIRcAAAAAxwgfLmiD1eRsAB
AFAwAg4AAICBzEGtGmaUFXCcYIRRAICSEXAAAAAMZMEe8qdQYYRRAICCEXAAAAAMZIEerjJbnqgg
4AAAKBgBBwAAwEA2wl1W/xRrQ2N+ZY0AAECxCDgAAAAGsiB5XVROlp9rbBIAACgXAQcAAMBANkLe
HLHHGWEUAKBwBBwAAAADllol/N3kzRFbzgAcAABlI+AAAEB5tDqH2NiRWgeNADrkrXPQSCGHDIZh
HlOMkQIAusp8vPjE8SIB9B0CDgAAFEbjoJk0cZSnp9ypMTCYSTGYzJb1Lk7eep0AgK7yMrk1NjSc
OlUqgD6iFgAAQDnUavXEhHDSDcg0RC3ry15jU1NZY6MAgG5QqVVxcWEBAZ4C6CMKq+D4bsPbYmAZ
tfBBwevqnsd+/4a4XrbvOyj9OSMuWgwsF14XgP5PpVLFTwj19nYXgDxDNLL6MZU3MoMKgB6gbs44
6uu/O326XADXHRUcAAAoRmzcyGF+3BlDJwzRyPqyR/kGgJ4iZRzx8RG+vmTx6AMEHAAAKMOYsYEj
hnsLQDaVEB7yuqiUNRBwAOgxGo1ayji8vIwCuL4IOAAAUIDwcL+wUD8BdIabWq1RyZpC5WxjgwCA
niNlHBMTyDhwvakiZt4iAABAPxYS7DP+phABdFKwg8NcF72cln+vOldEEQeAnlZvrd/xRWZ5WbUA
rgsqOAAA6NcChpvGjQsWQOfJHIBDUkK6AaAXOGgdpkyOdPcwCOC6IOAAAKD/8vX1iIsNVall9TIA
2vCQF3BUNjDEKIDeotNppYzD1dVZAL2PgAMAgH7Kw8MQHx+uJt1AV8mcI/Ys+QaA3mTLOKZE6g2O
AuhlBBwAAPRHRqN+0qRIjYZ/qdF1JnlTqDDCKIDe5uzsSMaB64CvTQAA9DsGg9PkyZGOjloBdJWr
SiV3ChUG4ADQ+1wMzlLG4ejEP23oRQQcAAD0L05OOindcHbWCaAb5I8weraBCg4A10NzxhFFxoHe
Q8ABAEA/otU5TJ4U6eLiJIDu8ZAdcJRSwQHgenEz6qWMQ6eTNUIQ0FkEHAAA9BcaB82kiaPc3PUC
6DZPeSOMnmtstAoAuH6kjGPS5EgyDvQGAg4AAPoFlUo1MSHc09NVAD3BQ94Io2X0TwFw3Q3xcJUy
DgcG0kZP4yMFAEC/EBs30tvbXQA9xHSpgkPj7KBz1zl6Ozt6OWnddWrHVndNyxqaBABcd1LGMXHi
KDIO9Cw+TwAA9L1x40NGDPcWQA8xqIROpRIqISUaWjed2slBpVapNGqNk4POw9HBxeFyy7ONDMAB
oG94ebtJGYdazTUpegwfJgAA+tiNN44YGeIjgJ7jobFFGDp3RynRuPpZBxed1vXi8rONdFEB0Gek
jOOWW8LIONBT+CQBANCXwsP9IiL8BdCjPDQqjZOmTW+UljR6ncrB9j2QOWIB9C1f3yFSxqFSqQTQ
bQQcAAD0mYDhptGjAwXQ0zzVGo3BoaMWKuFgcLA0NdUwBAeAviZlHHFxNwig2wg4AADoG76+HnGx
oQLoBe4aldrBzhSMaq26pJ4BOAD0C8OHe40fHyKA7nEQAADguvPyMsbHh6vVVOSiV+i0GmHvw6XS
qEsb6wUA9A8hzcNRffPNMQF0FRUcAABcbx4ehoSEURrmxkOvOV1b39Rop/NJo6XhTAMVHAD6ESnj
GD16hAC6iq9WAABcV0ajftKkSK1WI4Bec7K+vslqJ7xoqm84arUKAOhPwsP9b7yRjANdRMABAMD1
YzA4TZ4c6eioFUBvOlFfX1hxvoMGTY2N31fUWRhhFED/ExHhPyoyQACdp/EKGS4AAEDv0+ocpk27
0WBwFEDvO3reGurg4OTU3oBrTaKktHZzRTX1GwD6J29vt4aGxpKSKgF0BgEHAADXg8ZBM3lSpLu7
QQDXhRReZFafH2ppMmo1Ko1KImyFG00NNQ3ZxVUbK2rqmqjfANB/DR3qXm9tKC0l40AnMIsKAAC9
Tq1WT0wI9/R0FcB1VNck/lFZ7XWudrSTzkunrWtsLLHW51jqzzQ0CADo98aMDbJYG8zmMwKQh4AD
AIDeJd05j58Q6u3tLoC+UNzYmFxzXtScFwCgNDeND5H+JOOATAwyCgBA74qNGznMz1MAAIBOUqlV
UsYREMA/o5CFgAMAgF40bnzIiOHeAgAAdImUccTFhZFxQA4CDgAAesuoyICRIT4CAAB0g7o54/D1
pbMn7CDgAACgV4QE+0RFMlUZAAA9QMo44uMjvLyMArg2Ag4AAHpewHDTuHHBAgAA9BCNRj0xgYwD
HSHgAACgh/n6esTFhqrUKgEAAHqOg9ZByjjcPQwCaA8BBwAAPUm6sxQfH64m3QAAoBdIGceUyZFk
HGgXAQcAAD3GaNQnJIzSaPjnFQCA3qLTaaWMw9XVWQCt8Q0MAICeYTA4TZ4cqdVqBAAA6E22jGMK
GQfaIuAAAKAHODnppHTD2VknAABA73N2dpQyDr3BUQCXEHAAANBdWp3D5EmRLi5OAgAAXC9kHGiD
gAMAgG7ROGgmTRzl5q4XAADg+nIxOEsZh6OTVgAEHAAAdIdarZ6YEO7p6SoAAEBfaM44osg4IAg4
AADojvgJod7e7gIAAPQdN6Neyjh0Osb5HuwIOAAA6KJx40OG+XkKAADQ16SMY9LkSAdmah/cePsB
AOiKG28cMTLERwAAgP5hiIfrxImjyDgGM957AAA6LTzcLyLCXwAAgP7Ey9tNyjhUKpXAoETAAQBA
54QE+4weHSgAAED/I2UccXE3kHEMTgQcAAB0QsBw07hxwQIAAPRXw4d7SRmHwOBDwAEAgFxeXsa4
2FCVmptCAAD0a1LGMX58iMAgo/EKGS4AAIA9Hh6GSZOiHBy4NwAAgAIMGeKi0ajPnKkQGDQIOAAA
sM9o1E+ZEqXTOQgAAKAQJpNRrVYXFZFxDBYEHAAA2GEwOE2dGuXkpBMAAEBRvLyMTUIUF1cKDAIE
HAAAdETKNaR0w2BwFAAAQIG8vd0aGhpLSqoEBjoCDgAArknjoJk25Uaj0VkAAADFGjrUvd7aUFpK
xjHAMVIaAADtU6vVExPC3dz1AgAAKNyYsUFBQUMFBjQCDgAA2qFSqeInhHp7uwsAADAg3DQ+JCDA
U2DgIuAAAKAdsXEjh/nxHQgAgIFDpVbFxYWRcQxgBBwAALQ1bnzIiOHeAgAADCzq5ozD15cKzYGJ
gAMAgFZuvHHEyBAfAQAABiIp44iPjyDjGJAIOAAAuCL0hmEREf4CAAAMXBqNWso4vLyMAgMLAQcA
ABcFDDeNGRMoAADAQCdlHBMTItw9DAIDCAEHAAA2vr4ecbGhKrVKAACAQcBB6zBlciQZx0BCwAEA
gPDyMsbHh6tJNwAAGEx0Oq2Ucbi6OgsMCAQcAIDBzsPDkJAwSqPh30QAAAYdW8YxhYxjgODLHABg
UDMYnCZNitRqNQIAAAxKzs6OUsahNzgKKBwBBwBg8HJy0k2eHOnoqBUAAGAQu5BxODrxlUDZCDgA
AIOUVucweVKki4uTAAAAg56LwXnKlCgyDkUj4AAADEYaB82kiaPc3PUCAACgmZtRL2UcOh0dV5WK
gAMAMOio1eqJCeGenq4CAACgBSnjmDQ5koxDoQg4AACDi0qlip8Q6u3tLgAAAK4yxMNVyjgcmF5N
gXjPAACDS2zcyGF+ngIAAOAapIxj4sRRajXXywrDGwYAGERuvHHEiOHeAgAAoENe3m633BJGxqEs
vFsAgMEiPNwvIsJfAAAAyODrO0TKOFQqlYBCEHAAAAaFkGCf0aMDBQAAgGxSxhEXdwMZh1IQcAAA
Br6A4aZx44IFAABAJw0f7iVlHAJKQMABABjgfH094mJDVWruvQAAgK6QMo7x40ME+j2NV8hwAQDA
AOXhYZg0KVLDTG8AAKAbhgxxkb5OnDlTIdCPEXAAAAYso1E/ZUqUVusgAAAAusdkMqrV6qIiMo7+
i4ADADAwGQxOU6dGOTnpBAAAQE/w8jI2CVFcXCnQLxFwAAAGICnXkNINg8FRAAAA9Bxvb7eGhsaS
kiqB/oc+yQCAgUarc5g8KdLFxUkAAAD0tNGjA4OChgr0P3RLBgAMKGq1etLEUW7uegEAANA7bmqe
VMVsPiPQn1DBAQAYOFQqVfyEUE9PVwEAANBrVGqVlHEEBHgK9CcEHACAgSM2buQwP75qAACAXidl
HHFxYWQc/QpdVAAAA8S48SEjhnu3Wejp6ubs6CwAAAB6gf8PfDIzT5SWnjtiPlFz/rxAnyLgAAAM
BDfeOGJkiE+bhbfHTgv2DRAAAAC95o6Jtj/rLNbf/OmNvRmZAn2HLioAAMULD/eLiPBvs9BocAny
9RcAAAC9z1Gn/eG0SQJ9ioADAKBsAcNNo0cHXr28svqc+XSeAAD5mpoEAHRJfUPD9tRUgT5FFxUA
gIL5+nrExYZe69l/pe5gDA4A8jmo1fMnzJR+2f995vGifAEAshWVl7p4qd09DOVl1QJ9hIADAKBU
Xl7G+PhwtVrVQZvSqgoh/QCADFqN5sIvZ89V5JUUCgDoDJ1OO2VyZHLyt1VVtQJ9gS4qAABF8vAw
JCSM0mj4hwwAAPQXtoxjSqSrK9WjfYPvhQAA5TEa9ZMmRWq1GgEAANCfODs7ShmH3uAocN0RcAAA
FMbJSTd5cqSjo1YAAAD0PxcyDkcnvqtcbwQcAAAl0eocJk+KdHbWCQAAgP7KxeA8ZUoUGcd1RsAB
AFAMjYNm0sRRbu56AQAA0L+5GfVSxqHT0aP2+iHgAAAog1qtnpgQ7unpKgAAAJRAyjgmTY4k47hu
CDgAAAqgUqniJ4R6e7sLAAAA5Rji4SplHA7M+3ZdcJYBAAoQGzdymJ+nAAAAUBop45g4cZRazdV3
r+MUAwD6uzFjA0cM9xYAAADK5OXtdsstYWQcvY3zCwDo18LD/cJC/QQAAICS+foOkTIOlUol0GsI
OAAA/VFnbl4AAAuPSURBVFdIsM/o0YECAABA+aSMIy7uBjKO3kPAAQDopwKGm8aNCxYAAAADxfDh
XlLGIdA7CDgAAP2Rr69HXGyoSs0tDgAAMKBIGcf48SECvYCAAwDQ73h5GePjw9WkGwAAYCAKCfEZ
PXqEQE8j4AAA9C9Goz4hYZSG6eIBAMDAFR7uf+ONZBw9jK+PAIB+xGBwmjw5UqvVCAAAgAEtIsJ/
VGSAQM8h4AAA9BdOTjop3XB21gkAAIBBICpyeHi4n0APIeAAAPQLWp3D5EmRLi5OAgAAYNAYPTow
KGioQE9wEAAA9DWNg2bSxFFu7noBAAAwyNzUPKmK2XxGoHuo4AAA9DGVSjUxIdzT01UAAAAMPiq1
Sso4AgI8BbqHgAMA0Mdi40Z6e7sLAACAwUrKOOLiwsg4uomAAwDQl8aNDxkx3FsAAAAMburmjMPX
l7s+XUfAAQDoMzfeOGJkiI8AAABAc8YRHx/h5WUU6BICDgBA3wgP94uI8BcAAAC4RKNRT0wg4+gi
Ag4AQB8ICfYZPTpQAAAAoDUHrYOUcbh7GAQ6iYADAHC9+fp6jBsXLAAAANAeKeOYMjmSjKOzCDgA
ANeVl5cxPj5cpVYJAAAAXINOp5UyDldXZwHZCDgAANePh4chIWGURsO/PgAAAHbYMo4pZBydwFdM
AMB1YjTqJ02K1Go1AgAAADI4OztKGYfe4CggAwEHAOB6MBicJk+OdHTUCgAAAMh2IeNwdOJLlH0E
HACAXqfVOUjphrOzTgAAAKCTXAzOU6ZEkXHYRcABAOhdGgfNpImjXFycBAAAALrEzaiXMg6djq6+
HSHgAAD0IrVaPTEh3NPTVQAAAKAbpIxj0uRIMo4OEHAAAHqLSqWKnxDq7e0uAAAA0G1DPFyljMOB
CemugfMCAOgtsXEjh/l5CgAAAPQQKeOYOHGUWs21fDs4KQCAXjFufMiI4d4CAAAAPcrL2+2WW8LI
OK7GGQEA9LxRkQEjQ3wEAAAAeoGv7xAp41CpVAItEHAAAHpYSLBPVORwAQD/n72762nzvOM4ftnG
xmAwcYkZJGDSOKEGx1SCKVYJmKjS3v/ZdrKpBz3aWm3qVu2ZbXejVWunbm0emvDz/fkc3LpfwqXv
/7r0B+BHUzWO+fyxxvFNAgcAb9LB6O7Z2cMCAMCPbDQaVo2j8DWBA4A3Zm9vMH961GiaJAAAvA1V
4zg/HxdeEDgAeDOGw/7FxaSpbgAAvEXj8e7p6WFB4ADgjRgMepeXJy1b2QEA3rrJZH820zgEDgBe
W6/XXSym7XarAADwLhwf759MD0q9CRwAvJZut3N9PV1dbRcAAN6dJ9PRZHK/1JjAAcCra3dWrhfT
jY1uAQDgXTs9ffD++z8pdbVSAOCVtFZai6uTrTvrBQCA2+GnL5aqfPLJr0v9uMEBwKtoNptXl5Pt
7c0CAMCt0Wg2qsZxcLBd6kfgAOBVXHx0tLNzpwAAcMtUjWM+/6CGjUPgAOClnZ2P792v41gAACBC
80Xj2Nur1zhK4ADg5cxmh4/GuwUAgFusahwXF8fDYb/UhsABwEuYTO4fH+8XAABuvVareXVZo8Yh
cADwQ40f7p6ePigAAIRYaa9UjePOoFdqQOAA4Ac5GN09O3tYAACIUjWO59fTOjQOgQOA7zcc9udP
jxrNRgEAIE2n064ax+bmWllqAgcA32Mw6F1enjTVDQCAWF81jufT9d5qWV4CBwD/T7+/vlhM2+1W
AQAg2dra6nI3DoEDgP+p1+teX09XV9sFAIB8G721qnGsdpfzdCdwAPDdut1OVTfW1joFAIBl8aJx
PFnKxiFwAPAd2p2V68V0Y6NbAABYLlv99apxdDrL9gZZ4ADgvzWbzcXVydad9QIAwDKqGsfierpk
jUPgAOBbGo3GxUdH29ubBQCA5fXeYLNqHCut5ckCAgcA3/J0/uje/e0CAMCyqxrH1dVJs7kkZUDg
AOA/zs7Hh6OdAgBAPQx3tp49+2A5GofAAcC/zWaHj8a7BQCAOtnbe69qHI1Go4QTOAD4ytHje8fH
+wUAgPqpGsd8/ji9cQgcAJSD0d0PP3xQAACoq9FoWDWOkkzgAKi7vb3B/OlRoxl/KREAgNdRNY7z
83GJJXAA1Npw2L+4mDTVDQAAShmPd09PD0smgQOgvgaD3uXlSWuJlp8DvI6/3dx8+ec/Vj+/+/KL
AlBXk8n+bBbZOFrD8agAUD/9/vrz5086nZUCwNd+/ukvf/Hpr37zxW8LQI0Nh/1/lvLZZ78vUQQO
gDrqdjsffzyrvgWAb/j7zc2f/vqXAlB7OztbNzf/+PzzP5QcjeOfPSsAAAAAyby7BgAAAOIJHAAA
AEA8gQMAAACIJ3AAAAAA8QQOAAAAIJ7AAQAAAMQTOAAAAIB4AgcAAAAQT+AAAAAA4gkcAAAAQDyB
AwAAAIgncAAAAADxBA4AAAAgnsABAAAAxBM4AAAAgHgCBwAAABBP4AAAAADiCRwAAABAPIEDAAAA
iCdwAAAAAPEEDgAAACCewAEAAADEEzgAAACAeAIHAAAAEE/gAAAAAOIJHAAAAEA8gQMAAACIJ3AA
AAAA8QQOAAAAIJ7AAQAAAMQTOAAAAIB4AgcAAAAQT+AAAAAA4gkcAAAAQDyBAwAAAIgncAAAAADx
BA4AAAAgnsABAAAAxBM4AAAAgHgCBwAAABBP4AAAAADiCRwAAABAPIEDAAAAiCdwAAAAAPEEDgAA
ACCewAEAAADEEzgAAACAeAIHAAAAEE/gAAAAAOIJHAAAAEA8gQMAAACIJ3AAAAAA8QQOAAAAIJ7A
AQAAAMQTOAAAAIB4AgcAAAAQT+AAAAAA4gkcAAAAQDyBAwAAAIgncAAAAADxBA4AAAAgnsABAAAA
xBM4AAAAgHgCBwAAABBP4AAAAADiCRwAAABAPIEDAAAAiCdwAAAAAPEEDgAAACCewAEAAADEEzgA
AACAeAIHAAAAEE/gAAAAAOIJHAAAAEA8gQMAAACIJ3AAAAAA8QQOAAAAIJ7AAQAAAMQTOAAAAIB4
AgcAAAAQT+AAAAAA4gkcAAAAQDyBAwAAAIgncAAAAADxBA4AAAAgnsABAAAAxBM4AAAAgHgCBwAA
ABBP4AAAAADiCRwAAABAPIEDAAAAiCdwAAAAAPEEDgAAACCewAEAAADEEzgAAACAeAIHAAAAEE/g
AAAAAOIJHAAAAEA8gQMAAACIJ3AAAAAA8QQOAAAAIJ7AAQAAAMQTOAAAAIB4AgcAAAAQT+AAAAAA
4gkcAAAAQDyBAwAAAIgncAAAAADxBA4AAAAgnsABAAAAxBM4AAAAgHgCBwAAABBP4AAAAADiCRwA
AABAPIEDAAAAiCdwAAAAAPEEDgAAACCewAEAAADEEzgAAACAeAIHAAAAEE/gAAAAAOIJHAAAAEA8
gQMAAACIJ3AAAAAA8QQOAAAAIJ7AAQAAAMQTOAAAAIB4AgcAAAAQT+AAAAAA4gkcAAAAQDyBAwAA
AIgncAAAAADxBA4AAAAgnsABAAAAxBM4AAAAgHgCBwAAABBP4AAAAADiCRwAAABAPIEDAAAAiCdw
AAAAAPEEDgAAACCewAEAAADEEzgAAACAeAIHAAAAEE/gAAAAAOIJHAAAAEA8gQMAAACIJ3AAAAAA
8QQOAAAAIJ7AAQAAAMQTOAAAAIB4AgcAAAAQT+AAAAAA4gkcAAAAQDyBAwAAAIgncAAAAADxBA4A
AAAgnsABAAAAxBM4AAAAgHgCBwAAABBP4AAAAADiCRwAAABAPIEDAAAAiCdwAAAAAPEEDgAAACCe
wAEAAADEEzgAAACAeAIHAAAAEE/gAAAAAOIJHAAAAEA8gQMAAACIJ3AAAAAA8QQOAAAAIJ7AAQAA
AMQTOAAAAIB4AgcAAAAQT+AAAAAA4gkcAAAAQDyBAwAAAIgncAAAAADxBA4AAAAgnsABAAAAxBM4
AAAAgHj/AgAA//9rye6BAAAABklEQVQDAKKiu3jSE72TAAAAAElFTkSuQmCC
```

## File: `reference/390x844-demo.png`
SHA-256: `e7148fe9a3c40a7800b75eff52e0a8530182511433dfbad774e1870fafde2bb8`

```base64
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
```

## File: `reference/README.md`
SHA-256: `965346cb0f128d887c819d7b3d5c20ec75405949445769bade7975d21b1255e6`

```markdown
# The Serve, Slowed Down — screenshot references

Headless Chromium 159.0.8154.6 on Linux; device scale 1, en-US, light color scheme.

- `1440x900-hero.png`: desktop opening.
- `1440x900-scene.png`: desktop plate 03 at 62% progress.
- `390x844-demo.png`: mobile activity with its second comparison selected.
```
