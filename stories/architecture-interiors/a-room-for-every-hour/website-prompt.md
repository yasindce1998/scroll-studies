# A Room for Every Hour — Website rebuild prompt

**Scroll / Studies · Vol. 02.03 · Architecture & Interiors**

Rebuild this finished editorial site in an empty directory. A window and a movable table let one room change jobs through the day.

## Scroll direction

Desktop: a pinned four-plate scene begins at the top of the scroll rail. Each quarter introduces a new plate; the final portion of each interval crossfades to its successor. Scrolling upward reverses the sequence. At widths below 960 px, heights below 680 px, or with reduced motion, the same illustrated steps open in normal document flow. The interactive activity works in both layouts.

1. **Morning studio** — A low patch of light brings the work surface close to the window.
2. **Afternoon desk** — Strong light shifts across the floor. Move reflective work surfaces away from direct glare.
3. **Dinner for four** — Turn the worktable into the social center. Light faces and plates without flooding the whole room.
4. **Late reset** — Clear the tabletop and reduce lighting so that the room can begin again the next morning.

## Motion layer

Lines drawn without a fill draw themselves. On load, the cover's strokes draw in over about 1.4 seconds, staggered. In the pinned scene, each plate's strokes draw as you scroll through the first half of its quarter and stay drawn, and each plate settles in from a 3.5% zoom. Scrolling upward undraws them in reverse. With reduced motion, below 960 px or below 680 px height, the strokes are simply drawn, with no zoom and no animation. Dashed lines are left alone. All of it lives in `src/motion.ts` and `src/motion.css`, loaded by a second script tag in `index.html`.

## Interactive activity: Change the hour

Compare the table setting and the direction of daylight. The controls expose 08:00 / Studio, 13:00 / Desk, 19:00 / Dinner. Keep the accompanying text readout in sync with the illustration.

## Rebuild and verify

1. Use `python3 tools/rebuild.py stories/architecture-interiors/a-room-for-every-hour/website-prompt.md ./rebuilds/a-room-for-every-hour` from the collection root, or create the files from the fenced blocks below. Copy the text exactly; decode `base64` blocks into raw bytes. Every block carries a SHA-256. No runtime asset download is required.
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
SHA-256: `5f907b56d6a153008bd6bc96e7f88eaf4f54ab9386820077b2d33366632585a9`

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
  --paper: #faf0e6;
  --ink: #3b2b35;
  --accent: #813f56;
  --wash: #e8c9bc;
  --mat: #3e3038;
  --light: #ffeedc;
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
SHA-256: `d8e7c23abaea0d6dcf41462b1cd98ef145b0100f1396fd50d4770c9c04594db4`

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
  "title": "A Room for Every Hour",
  "deck": "A window and a movable table let one room change jobs through the day.",
  "layout": "poster",
  "visual": "The room follows the light",
  "cover": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#3e3038\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"55\" y=\"36\" width=\"605\" height=\"342\" rx=\"0\" fill=\"#946e65\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M55 305L660 305L719 440L0 440Z\" fill=\"#aa725b\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"160\" y=\"64\" width=\"282\" height=\"197\" rx=\"0\" fill=\"#654d60\" stroke=\"#eee0bb\" stroke-width=\"4\"/><path d=\"M301 64L301 261\" fill=\"none\" stroke=\"#eee0bb\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"328\" cy=\"159\" r=\"23\" fill=\"#ffe3a4\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M190 262L384 262L601 391L349 391Z\" fill=\"#c7896d\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><ellipse cx=\"354\" cy=\"357\" rx=\"128\" ry=\"25\" fill=\"#684c53\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"227\" y=\"305\" width=\"254\" height=\"15\" rx=\"4\" fill=\"#422d32\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M253 319L243 376\" fill=\"none\" stroke=\"#422d32\" stroke-width=\"9\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M451 319L465 376\" fill=\"none\" stroke=\"#422d32\" stroke-width=\"9\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"276\" y=\"275\" width=\"21\" height=\"31\" rx=\"3\" fill=\"#b9b291\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"330\" y=\"275\" width=\"21\" height=\"31\" rx=\"3\" fill=\"#b9b291\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"382\" y=\"275\" width=\"21\" height=\"31\" rx=\"3\" fill=\"#b9b291\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"433\" y=\"275\" width=\"21\" height=\"31\" rx=\"3\" fill=\"#b9b291\" stroke=\"none\" stroke-width=\"1\"/><text x=\"501\" y=\"96\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"22\" text-anchor=\"start\">19:00</text></g>",
  "frames": [
    {
      "title": "Morning studio",
      "note": "A low patch of light brings the work surface close to the window.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#3e3038\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"55\" y=\"36\" width=\"605\" height=\"342\" rx=\"0\" fill=\"#946e65\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M55 305L660 305L719 440L0 440Z\" fill=\"#ce9966\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"160\" y=\"64\" width=\"282\" height=\"197\" rx=\"0\" fill=\"#d6c39e\" stroke=\"#eee0bb\" stroke-width=\"4\"/><path d=\"M301 64L301 261\" fill=\"none\" stroke=\"#eee0bb\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"220\" cy=\"123\" r=\"23\" fill=\"#ffe3a4\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M190 262L384 262L545 391L263 391Z\" fill=\"#fcd787\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><ellipse cx=\"354\" cy=\"357\" rx=\"128\" ry=\"25\" fill=\"#684c53\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"227\" y=\"305\" width=\"254\" height=\"15\" rx=\"4\" fill=\"#422d32\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M253 319L243 376\" fill=\"none\" stroke=\"#422d32\" stroke-width=\"9\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M451 319L465 376\" fill=\"none\" stroke=\"#422d32\" stroke-width=\"9\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"280\" y=\"275\" width=\"21\" height=\"31\" rx=\"3\" fill=\"#b9b291\" stroke=\"none\" stroke-width=\"1\"/><text x=\"501\" y=\"96\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"22\" text-anchor=\"start\">08:00</text></g>"
    },
    {
      "title": "Afternoon desk",
      "note": "Strong light shifts across the floor. Move reflective work surfaces away from direct glare.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#3e3038\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"55\" y=\"36\" width=\"605\" height=\"342\" rx=\"0\" fill=\"#946e65\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M55 305L660 305L719 440L0 440Z\" fill=\"#bc8963\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"160\" y=\"64\" width=\"282\" height=\"197\" rx=\"0\" fill=\"#b4c9c8\" stroke=\"#eee0bb\" stroke-width=\"4\"/><path d=\"M301 64L301 261\" fill=\"none\" stroke=\"#eee0bb\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"274\" cy=\"141\" r=\"23\" fill=\"#ffe3a4\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M190 262L384 262L573 391L306 391Z\" fill=\"#fcd787\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><ellipse cx=\"354\" cy=\"357\" rx=\"128\" ry=\"25\" fill=\"#684c53\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"227\" y=\"305\" width=\"254\" height=\"15\" rx=\"4\" fill=\"#422d32\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M253 319L243 376\" fill=\"none\" stroke=\"#422d32\" stroke-width=\"9\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M451 319L465 376\" fill=\"none\" stroke=\"#422d32\" stroke-width=\"9\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"276\" y=\"275\" width=\"21\" height=\"31\" rx=\"3\" fill=\"#b9b291\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"305\" y=\"275\" width=\"21\" height=\"31\" rx=\"3\" fill=\"#b9b291\" stroke=\"none\" stroke-width=\"1\"/><text x=\"501\" y=\"96\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"22\" text-anchor=\"start\">13:00</text></g>"
    },
    {
      "title": "Dinner for four",
      "note": "Turn the worktable into the social center. Light faces and plates without flooding the whole room.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#3e3038\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"55\" y=\"36\" width=\"605\" height=\"342\" rx=\"0\" fill=\"#946e65\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M55 305L660 305L719 440L0 440Z\" fill=\"#aa725b\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"160\" y=\"64\" width=\"282\" height=\"197\" rx=\"0\" fill=\"#654d60\" stroke=\"#eee0bb\" stroke-width=\"4\"/><path d=\"M301 64L301 261\" fill=\"none\" stroke=\"#eee0bb\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"328\" cy=\"159\" r=\"23\" fill=\"#ffe3a4\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M190 262L384 262L601 391L349 391Z\" fill=\"#c7896d\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><ellipse cx=\"354\" cy=\"357\" rx=\"128\" ry=\"25\" fill=\"#684c53\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"227\" y=\"305\" width=\"254\" height=\"15\" rx=\"4\" fill=\"#422d32\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M253 319L243 376\" fill=\"none\" stroke=\"#422d32\" stroke-width=\"9\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M451 319L465 376\" fill=\"none\" stroke=\"#422d32\" stroke-width=\"9\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"276\" y=\"275\" width=\"21\" height=\"31\" rx=\"3\" fill=\"#b9b291\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"330\" y=\"275\" width=\"21\" height=\"31\" rx=\"3\" fill=\"#b9b291\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"382\" y=\"275\" width=\"21\" height=\"31\" rx=\"3\" fill=\"#b9b291\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"433\" y=\"275\" width=\"21\" height=\"31\" rx=\"3\" fill=\"#b9b291\" stroke=\"none\" stroke-width=\"1\"/><text x=\"501\" y=\"96\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"22\" text-anchor=\"start\">19:00</text></g>"
    },
    {
      "title": "Late reset",
      "note": "Clear the tabletop and reduce lighting so that the room can begin again the next morning.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#3e3038\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"55\" y=\"36\" width=\"605\" height=\"342\" rx=\"0\" fill=\"#946e65\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M55 305L660 305L719 440L0 440Z\" fill=\"#7c5b57\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"160\" y=\"64\" width=\"282\" height=\"197\" rx=\"0\" fill=\"#333445\" stroke=\"#eee0bb\" stroke-width=\"4\"/><path d=\"M301 64L301 261\" fill=\"none\" stroke=\"#eee0bb\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"382\" cy=\"177\" r=\"23\" fill=\"#ffe3a4\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M190 262L384 262L629 391L392 391Z\" fill=\"#c7896d\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><ellipse cx=\"354\" cy=\"357\" rx=\"128\" ry=\"25\" fill=\"#684c53\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"227\" y=\"305\" width=\"254\" height=\"15\" rx=\"4\" fill=\"#422d32\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M253 319L243 376\" fill=\"none\" stroke=\"#422d32\" stroke-width=\"9\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M451 319L465 376\" fill=\"none\" stroke=\"#422d32\" stroke-width=\"9\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"276\" y=\"275\" width=\"21\" height=\"31\" rx=\"3\" fill=\"#b9b291\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"330\" y=\"275\" width=\"21\" height=\"31\" rx=\"3\" fill=\"#b9b291\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"382\" y=\"275\" width=\"21\" height=\"31\" rx=\"3\" fill=\"#b9b291\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"433\" y=\"275\" width=\"21\" height=\"31\" rx=\"3\" fill=\"#b9b291\" stroke=\"none\" stroke-width=\"1\"/><text x=\"501\" y=\"96\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"22\" text-anchor=\"start\">22:00</text></g>"
    }
  ],
  "demoTitle": "Change the hour",
  "demoIntro": "Compare the table setting and the direction of daylight.",
  "control": "Room arrangement",
  "options": [
    {
      "title": "08:00 / Studio",
      "note": "One work surface and a broad patch of soft light.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#3e3038\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"55\" y=\"36\" width=\"605\" height=\"342\" rx=\"0\" fill=\"#946e65\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M55 305L660 305L719 440L0 440Z\" fill=\"#ce9966\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"160\" y=\"64\" width=\"282\" height=\"197\" rx=\"0\" fill=\"#d6c39e\" stroke=\"#eee0bb\" stroke-width=\"4\"/><path d=\"M301 64L301 261\" fill=\"none\" stroke=\"#eee0bb\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"220\" cy=\"123\" r=\"23\" fill=\"#ffe3a4\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M190 262L384 262L545 391L263 391Z\" fill=\"#fcd787\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><ellipse cx=\"354\" cy=\"357\" rx=\"128\" ry=\"25\" fill=\"#684c53\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"227\" y=\"305\" width=\"254\" height=\"15\" rx=\"4\" fill=\"#422d32\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M253 319L243 376\" fill=\"none\" stroke=\"#422d32\" stroke-width=\"9\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M451 319L465 376\" fill=\"none\" stroke=\"#422d32\" stroke-width=\"9\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"280\" y=\"275\" width=\"21\" height=\"31\" rx=\"3\" fill=\"#b9b291\" stroke=\"none\" stroke-width=\"1\"/><text x=\"501\" y=\"96\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"22\" text-anchor=\"start\">08:00</text></g>"
    },
    {
      "title": "13:00 / Desk",
      "note": "The patch moves; the table stays available for two tasks.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#3e3038\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"55\" y=\"36\" width=\"605\" height=\"342\" rx=\"0\" fill=\"#946e65\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M55 305L660 305L719 440L0 440Z\" fill=\"#bc8963\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"160\" y=\"64\" width=\"282\" height=\"197\" rx=\"0\" fill=\"#b4c9c8\" stroke=\"#eee0bb\" stroke-width=\"4\"/><path d=\"M301 64L301 261\" fill=\"none\" stroke=\"#eee0bb\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"274\" cy=\"141\" r=\"23\" fill=\"#ffe3a4\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M190 262L384 262L573 391L306 391Z\" fill=\"#fcd787\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><ellipse cx=\"354\" cy=\"357\" rx=\"128\" ry=\"25\" fill=\"#684c53\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"227\" y=\"305\" width=\"254\" height=\"15\" rx=\"4\" fill=\"#422d32\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M253 319L243 376\" fill=\"none\" stroke=\"#422d32\" stroke-width=\"9\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M451 319L465 376\" fill=\"none\" stroke=\"#422d32\" stroke-width=\"9\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"276\" y=\"275\" width=\"21\" height=\"31\" rx=\"3\" fill=\"#b9b291\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"305\" y=\"275\" width=\"21\" height=\"31\" rx=\"3\" fill=\"#b9b291\" stroke=\"none\" stroke-width=\"1\"/><text x=\"501\" y=\"96\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"22\" text-anchor=\"start\">13:00</text></g>"
    },
    {
      "title": "19:00 / Dinner",
      "note": "Warm evening colors and four places at the same table.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#3e3038\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"55\" y=\"36\" width=\"605\" height=\"342\" rx=\"0\" fill=\"#946e65\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M55 305L660 305L719 440L0 440Z\" fill=\"#aa725b\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"160\" y=\"64\" width=\"282\" height=\"197\" rx=\"0\" fill=\"#654d60\" stroke=\"#eee0bb\" stroke-width=\"4\"/><path d=\"M301 64L301 261\" fill=\"none\" stroke=\"#eee0bb\" stroke-width=\"4\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"328\" cy=\"159\" r=\"23\" fill=\"#ffe3a4\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M190 262L384 262L601 391L349 391Z\" fill=\"#c7896d\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><ellipse cx=\"354\" cy=\"357\" rx=\"128\" ry=\"25\" fill=\"#684c53\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"227\" y=\"305\" width=\"254\" height=\"15\" rx=\"4\" fill=\"#422d32\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M253 319L243 376\" fill=\"none\" stroke=\"#422d32\" stroke-width=\"9\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M451 319L465 376\" fill=\"none\" stroke=\"#422d32\" stroke-width=\"9\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"276\" y=\"275\" width=\"21\" height=\"31\" rx=\"3\" fill=\"#b9b291\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"330\" y=\"275\" width=\"21\" height=\"31\" rx=\"3\" fill=\"#b9b291\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"382\" y=\"275\" width=\"21\" height=\"31\" rx=\"3\" fill=\"#b9b291\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"433\" y=\"275\" width=\"21\" height=\"31\" rx=\"3\" fill=\"#b9b291\" stroke=\"none\" stroke-width=\"1\"/><text x=\"501\" y=\"96\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"22\" text-anchor=\"start\">19:00</text></g>"
    }
  ],
  "sources": [],
  "method": "Original color and shadow study; diagrams do not simulate real solar geometry.",
  "audio": null,
  "table": null,
  "lab": null,
  "category": "Architecture & Interiors",
  "volume": "02",
  "issue": "03"
};
```

## File: `tests/behavior.json`
SHA-256: `b7a23bb80ea7b8acdc998f386652a11ba516f21bca931696c6137c64ba6826b2`

```json
{
  "frames": [
    "Morning studio",
    "Afternoon desk",
    "Dinner for four",
    "Late reset"
  ],
  "options": [
    "08:00 / Studio",
    "13:00 / Desk",
    "19:00 / Dinner"
  ]
}
```

## File: `src/motion.ts`
SHA-256: `1610ad0d6d85a7a75e602efc4c048864cc79d66d716363c3f6ee61344599cda7`

```typescript
import './motion.css';

const desktop = matchMedia('(min-width: 960px) and (min-height: 680px)');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const ease = (t: number) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };

function prepare(svg: Element | null) {
  if (!svg) return [] as SVGPathElement[];
  const paths = Array.from(svg.querySelectorAll<SVGPathElement>('path')).filter(path =>
    path.getAttribute('fill') === 'none' && path.getAttribute('stroke') !== 'none' && !path.getAttribute('stroke-dasharray'));
  paths.forEach((path, i) => {
    if (path.hasAttribute('data-draw')) return;
    path.setAttribute('pathLength', '1');
    path.setAttribute('data-draw', '');
    path.style.setProperty('--i', String(Math.min(i, 24)));
  });
  return paths;
}

function dots(svg: Element | null) {
  if (!svg) return [] as SVGCircleElement[];
  return Array.from(svg.querySelectorAll<SVGCircleElement>('circle')).map(dot => {
    dot.setAttribute('data-dot', '');
    return dot;
  });
}

function clear() {
  document.querySelectorAll<SVGPathElement>('[data-draw]').forEach(path => {
    path.removeAttribute('data-draw');
    path.removeAttribute('pathLength');
    path.style.removeProperty('--i');
    path.style.removeProperty('stroke-dashoffset');
  });
  document.querySelectorAll<SVGCircleElement>('[data-dot]').forEach(dot => {
    dot.removeAttribute('data-dot');
    dot.style.removeProperty('opacity');
  });
  document.querySelector<HTMLElement>('.scene-art')?.style.removeProperty('--settle');
}

function apply() {
  if (reduced.matches) return clear();
  prepare(document.querySelector('.hero .illustration'));
  dots(document.querySelector('.hero .illustration'));
  const stage = document.querySelector<HTMLElement>('.stage');
  if (!stage || !desktop.matches) return;
  const progress = Number(stage.dataset.progress ?? 0);
  const index = Math.min(3, Math.floor(progress * 4));
  const within = progress * 4 - index;
  const draw = index === 0 ? 1 : ease(within / .5);
  prepare(document.querySelector('.scene-art > .illustration')).forEach(path => path.style.strokeDashoffset = String(1 - draw));
  prepare(document.querySelector('.scene-art .overprint .illustration')).forEach(path => path.style.strokeDashoffset = '1');
  dots(document.querySelector('.scene-art > .illustration')).forEach(dot => dot.style.opacity = String(draw));
  dots(document.querySelector('.scene-art .overprint .illustration')).forEach(dot => dot.style.opacity = '0');
  document.querySelector<HTMLElement>('.scene-art')?.style.setProperty('--settle', String(1 - draw));
}

const root = document.getElementById('root')!;
new MutationObserver(apply).observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-progress'] });
reduced.addEventListener('change', apply);
desktop.addEventListener('change', apply);
apply();
```

## File: `src/motion.css`
SHA-256: `1f3d9d991e36c998da71567e9b75081ca441518c500146e84a8385b5bffa054a`

```css
@keyframes draw-in { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
@keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }

@media (prefers-reduced-motion: no-preference) {
  [data-draw] { stroke-dasharray: 1 2; stroke-dashoffset: 0; }
  .hero [data-draw] { animation: draw-in 1.4s cubic-bezier(.2, .7, .2, 1) both; animation-delay: calc(var(--i, 0) * 70ms); }
  .hero [data-dot] { animation: fade-in .6s ease-out 1s both; }
}

@media (min-width: 960px) and (min-height: 680px) and (prefers-reduced-motion: no-preference) {
  .scene-art { transform: scale(calc(1 + .035 * var(--settle, 0))); transform-origin: 50% 50%; }
}
```

## File: `tests/motion.spec.mjs`
SHA-256: `409f7da521f6f1417be68bead7e57a8b5c4635b77c5543e45d96d71a4d9cf7bc`

```javascript
import { expect, test } from '@playwright/test';

const drawn = page => page.evaluate(() => {
  const paths = [...document.querySelectorAll('.scene-art > .illustration [data-draw]')];
  const offsets = paths.map(path => parseFloat(getComputedStyle(path).strokeDashoffset));
  return { count: paths.length, min: Math.min(...offsets), max: Math.max(...offsets) };
});

const scale = page => page.locator('.scene-art').evaluate(el => { const t = getComputedStyle(el).transform; return t === 'none' ? 1 : parseFloat(t.slice(7)); });

async function seek(page, progress) {
  await page.locator('.rail').evaluate((rail, p) => {
    const rect = rail.getBoundingClientRect();
    scrollTo(0, rect.top + scrollY + p * (rect.height - rail.firstElementChild.offsetHeight));
  }, progress);
  await expect.poll(async () => Math.abs(Number(await page.locator('.stage').getAttribute('data-progress')) - progress)).toBeLessThan(.002);
}

test('cover lines draw in on load and finish drawn', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.locator('.hero [data-draw]').first()).toBeAttached();
  expect(await page.locator('.hero [data-draw]').count()).toBeGreaterThan(2);
  await page.evaluate(() => Promise.all(document.getAnimations().map(animation => animation.finished.catch(() => null))));
  const offsets = await page.locator('.hero [data-draw]').evaluateAll(paths => paths.map(path => parseFloat(getComputedStyle(path).strokeDashoffset)));
  expect(Math.max(...offsets)).toBeLessThan(.01);
});

test('plate lines draw through the first half of each quarter and undraw in reverse', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await seek(page, .51);
  await expect.poll(async () => (await drawn(page)).min).toBeGreaterThan(.95);
  expect((await drawn(page)).count).toBeGreaterThan(0);
  await seek(page, .56);
  const partial = await drawn(page);
  expect(partial.min).toBeLessThan(.95);
  expect(partial.max).toBeGreaterThan(.05);
  const dotOpacities = await page.locator('.scene-art > .illustration [data-dot]').evaluateAll(dots => dots.map(dot => Number(dot.style.opacity)));
  if (dotOpacities.length) expect(Math.min(...dotOpacities)).toBeLessThan(1);
  await seek(page, .62);
  await expect.poll(async () => (await drawn(page)).max).toBeLessThan(.05);
  expect(await scale(page)).toBeLessThan(1.002);
  await seek(page, .51);
  await expect.poll(async () => (await drawn(page)).min).toBeGreaterThan(.95);
  expect(await scale(page)).toBeGreaterThan(1.03);
});

test('reduced motion leaves the lines drawn and the plates still', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.locator('.hero .illustration')).toBeVisible();
  expect(await page.locator('[data-draw]').count()).toBe(0);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  expect(await page.locator('[data-dot]').count()).toBe(0);
});

test('phones draw the cover and keep the page inside the viewport', async ({ page }) => {
  for (const [width, height] of [[320, 568], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.locator('.hero [data-draw]').first()).toBeAttached();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
    await expect(page.locator('.stage')).toBeHidden();
  }
});
```

## File: `index.html`
SHA-256: `eb2a45500f452e4cc01b8a9e339795a1797974b6351d4e90a6a84b399c6a984a`

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#faf0e6" />
  <meta name="description" content="A window and a movable table let one room change jobs through the day." />
  <title>A Room for Every Hour — Scroll / Studies</title>
</head>
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script><script type="module" src="/src/motion.ts"></script></body>
</html>
```

## File: `package.json`
SHA-256: `d1ddf88b3e1edfad44b8b0c8cb833a545e162b09a6f7abcfdcfaa241cc92e628`

```json
{
  "name": "scroll-studies-a-room-for-every-hour",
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
SHA-256: `1763af22ad2193499a1d17a1a663a4bd2134d1b103689c74f15c590b48889359`

```json
{
  "name": "scroll-studies-a-room-for-every-hour",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "scroll-studies-a-room-for-every-hour",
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
SHA-256: `167556571690459d39df295f8ddc1b6587b0955c1edbe8791bc8ec1da574d09e`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdDVzM9wMH8K9xl7or
dVld4hI9UKFrU5kKFSWE1RgzzNOEsRnGPI0xhhnmaQ1/w9hMpEhGGcW6WBcq64F0pKvpKt2hy8P/
dxXr6X531UVXn/frXv9/fvf9Pd7vWt/P7/vQRl54jwAAAAAAAAAAaLM3CAAAAAAAAACAlkPAAQAA
AAAAAABaDwEHAAAAAAAAAGg9BBwAAAAAAAAAoPUQcAAAAAAAAACA1kPAAQAAAAAAAABaDwEHAAAA
AAAAAGg9BBwAAAAAAAAAoPUQcAAAAAAAAACA1kPAAQAAAAAAAABaDwEHAAAAAAAAAGg9BBwAAAAA
AAAAoPUQcAAAAAAAAACA1kPAAQAAAAAAAABaDwEHAAAAAAAAAGg9BBwAAAAAAAAAoPUQcAAAAAAA
AACA1kPAAQAAAAAAAABaDwEHAAAAAAAAAGg9BBwAAAAAAAAAoPUQcAAAAAAAAACA1kPAAQAAAAAA
AABaDwEHAAAAAAAAAGg9BBwAAAAAAAAAoPUQcAAAAAAAAACA1kPAAQAAAAAAAABaDwEHAAAAAAAA
AL2C6GUT3p0bJSbQdLUhWkaaErFv7/7YRJGMcCwdPXzHjvN0NGP+935Jbvye3cERCTclpSwe3/fD
8RP9urCp5cXXN05cEl5xM7JM7R08R40f692R/XLF4tSw9Tv2xmQWyFmmfM9Zi8e7vdxsyd0jn8zc
lmwy7Ifv5zqxqx8R/btqk+dELZm2QzJq9fYPbZlqlU84suNQWExarpzVic93GxEw1rvsTElu9MLP
vo6RVS3O6r34+3V+pqTk1sFpn/2UYT7mx3XTHNgkP2bJ2A0XicvSg196GlPFCmJXfbr0VKFiDbZh
J2unwOmT/R1enlRB7LJPl0YVVt5s3xXbVnkbKX4sTtg4cUV4la87a8Cabcs8jMqPV5IQGbwnPFaY
J2ObdOe7+I8L8HUwIgAAAAAAoJ3kWQlH9odEClLvUJUvrqWdvYOz3zB/V1OmokqyYCuZsn2tO5e8
JhUVn1rfMw/4cd0sh7rW3Rgca1s7qVFZZU0u+m3FjMMmy4LnOBuT+lF+9aD+tCvgkIsjtixYLZAp
bi4TtjTzcug+Jt+lUsBRELt+ydJTeURRwJCIhJFn3QPLA44XWFxztjQ7N1lwaPldOWfdrIpIIjd6
/TffK6ruDBZTlisMX7qQsW3rBDt98qrIM86GJxKHud6Wat3QxdeD564IERFFWMMhd4Sxh4pNPF26
WCkOmMm2sOmeUyiX5t0UyxQFeCZsfUMrTl2+KWwTI3neHWH0959kin9YNa3iy6/4SnfPuisWZRfI
qX+Y88xM7DiMaqsa8SwrdqVjYvXiXXl65JLPd9+QK3ITI1JwIyZcYuzk5mBU/0AIAAAAAABeo5yY
tXM3xLLdAscF2Vko/rCXZF3PkJaSJkKno+eSVXbFih/l4pjg9aflXrNn+ZmU1VRYXIt6VETYjh9+
6Ug0pIlfPa2lXQGHTJSQKiOM3vM2rRrZkUnkkvRUMZv18m15evTeKCrdMOy7ePUyv47MktyU5NIq
dy7TZuLa1YHWsrKWCNnxgmy5k6K5hDxLcCSmkDAdPgte7s9J2jhtRXhGdJjQ387jVTUxyE8KC73L
8ajUbISWXJKZIiaE6/P93hmOVKhRnJuSLuNWxDFGzkFfOQcRedLPMz4+epPnsyy4rkkNo9f05ev8
GPGKtCgzbI/Af40XV4dazrb78MvtHxZEL5z5dQxxnrN8lbdp9VWZNmOpK2xR/Swk6UkiOTHyWrRr
pStH0fzkVkpF9gkAAAAAANpHkpWQKDHxnR80zfVFlcvVyVPxfwWxyxZ8TVWvyIYxfTdQlYvei7et
8zOV518P27zviCAtV8owsnIKDJocWNZaQZq0a8bnCXaTXKQR0fEZMt6oaT3i9v7tumj7nB4V281P
WDttQ4b38k1BtnWJJZhc6x4V7Udy8g4yo+XWto5OHZmKrS0RebxvlxUZKcyW20/4xPDUj3nDNv3g
b6VTXlrR/GSjdMz273x5OpU3WBC97NOt0vHbN3qRiG+mbEmi0ogv/KOpN15WczRx9cqU5MYf3h18
uKxfAtfGbdyUaSNtFdtX9B5YcMR60a755RenckMS6ufF1M9jR5DYUMENsdGw776fa58XvWff3rNJ
ikYiPAe3EQHTRjhxqJMqvhW5Z9/B8uVcB8+gydPKewOUFMQf3nUwIilFVEidHcPKc+HaIE8zbaq3
adcYHAymDnVxSzMECRn5cuqW5Vj3sPvvcsslSdepWjSx8p/o3lGxVMfUzqkjzXeASSraF0izUqkV
GdYujjwmMbZx4xsSUpiRXCAnr4ZcdCEsVmrpP0LtZlJMluIEJWnRwrtS6gd96ky7aLg1hI6p82jf
rlSqlJ6QISUNxGQrLnVBckx8umJbTLMujtYIOAAAAAAAtBWTbcghBSnCTEn1d4zcVq5b6m5o5D7v
0MXj5y4eUfSUL74ePGtFcHrHid8FhxxZN8uh4OCiJRsvFFSsIc0+fSCNN3n5r9EHt0/vP8TPRHIh
OiW/4k2xMDJeaunrZ6mx+o5cduNwuNhlyvaw30+sGTrgXT4nKzo6vaLOI88ShgmJox+/arpRBdfv
y12zHVhcz2/DqBM8frSO6Qahu3pEkRCtXvLFgQLHOesOhQWvGtcxZcviBZuvq1Mnk4tjD8awAlf8
dDp62yzr7ODPF3x9gfjOX3cocu+uxb52RK7YSHFq8OdLgtNNxi7eFBIWvC7IRrxjzcpjd6nKr0S4
b+OBPKug5fsifwk5uG7ZaIe6ntdrp10BB9tuREBv6kaI2T3T/713J6w/EpdbOYOQShU5k5GFOUdZ
gwV52t5lC6aMmakYSILrEujXsbwDlTxfpshL2Cym4iZmsvVZ5Vt7RQFHcWZkaBKT7+9prW6Vn2nm
NHaEJUOeGb5o5rABUxdsjsooJhqn+NZRv0WkhRKp2ldCnrZt7HsD+g5XvAK2x784Kg7ffyyfRcSx
3078YFDA/LXHrktKCAAAAAAAaCm2g/+0UbaSA0sCBkwYP2H+glUh0UlKnxBLhJHRYiPfOZN9HUw5
Zl08p0/x5xXERiS8GMGP0Wtc0ESPLhwdJvVIm+fhayVNCBPmKt4puRsfkUTsPd24mnw8ynJ/f9YI
J54+k6nPZFt7uXHzYk+llSUI1LPnqAy2k6+LKWlMNFdPnpMQJijoOmLKNO8uXGNTx5GTZ/kZiSol
PnSY5v6zx3s6GFGXUZoeGZlu5DNnzliPLlx9I66Du/9oVyq1kSRHRmeZj50/xde1I8fY1M57zLQR
rJRQgaiEyCUFcraJoz1Vns2xsHXz83LUquYbROtmUWFa+647Erxt8XgfF3N5Ruy2zyvFfuqRiTJv
imSEaTNmxWxfCyWf1qv9ECXCsEiRiecofl0G4DFynrPp6N5FM0e5dGfnXT68ZcaisMbIOOrBiGfZ
1Urx6m7f8b/AT9927Nbgn78LGuPlwJGknd6wZMHO6w1uFwIAAAAAAK+LkXPQ6qPRe3/+IWisd0eS
Hvb1xxOnrI+r7UGmXJqTJ2WaO74c+ULfxM6aJc+6KymvwrBNrKwNX1bCmBZ8fz5JjBAqqtyihMhk
huMIJ64O0Rgmi2dvyXm5QX1F8xBJXFRivqJ1Q2RENsfD07G+Q4eqTenVk+dniuUsK775iwvC5tmb
M6V3RWo8dWZyLO3Myi+yXJp1V3HNrauNuqBYniut9Fi673tTd2bKpHclUuqxtLudPHbp2KlTZq3f
+ltMSs6r6tKgOVo3i0pZxxO/AOolvrB+xqLY6AMxY138y5sPsdmGDEIKsrKp70ntjTiYNjN/mMOL
2vDF4bSwA0L/ikF9mUxjRY8PuVQmp76NOnJpvqx8a68i6Ci5G3tYKLd/39++zk2u2NaugXNcAyfd
Ovj5gp+EIUeS3Re6qhw0hEnKrlXFrSov+4HJqPVM5Yq2G4RwDDlsta+EkjE4yo+X5+o7zdV3YlbU
kmlbLkeExI7q4WtGAAAAAABAW+kY8RxcqZfvh9LEzQs+Cw2PHeXkb0HqiEmp9E9TRz8n9uqoeJGL
XUS0iOMyja/hsRGZVSo4TC6VaBzYFya4a8WOjpWY+HtZarj7vzK1XT3PumxATqpmEExWpQvJVPY8
n8Hmz937VW11Ma9ley3jLwgTk1NTDm8O2WkybMXquR7aNPeldrXgkGZciIrPqnjwzyxraFFanPci
yWJyHHrwqGUZIVsPJIhLFEOzpCTcrd5MQMfEedz7PlwiiwkJS6p4k21hS61Ymi5IFMlJflqssJAQ
Qyv7VzFIhDQ58kgyw3mEO68ukaQ8/3r02dSKcLT8QpBSiUSNgE2HweWwCMlLEWZLiVycniCSKhLT
WqZYKcmN/y3yJiEMix68Bn+/JUkx0Qm5Lz+5snOQSaXalwgCAAAAAEBtmByeEYPIxMXyssCCkP/q
3ky2WUe2PDsx50XlrDgvJV3GtOiobGwBDt/TjZMdtj/k4IU8roeXVSPPbsk0c/J1YaaEhh0JTZBa
e7pZq1H/UfKQuN6H8PLqsY0tuUxZRnrei8snFSVny9kdeVQoo8Ngsxny/JdjKcjEyXkyZRu0MFdc
8/SC6sutzTnyzNjk3NpXM+7iNjJg1pIvt+9dN4aXF38hU7va3WtXC45S8dl9S6O2KCYo5RBxRjb1
WRpZ276YPYQwrT0nekUuPZV39cCKMaGGRvJCOX/2rprjjBo7BY6yid6SFnZA4L9CMT8Ik+sS6BLy
dUzS9xPHBjNLFQNyWHn6V48J86JXL0gpj/p0WI7jZs/yMFX7XWUK4kNjxDz3hS51TMUkaQeX7/u6
bApYpvzuHXEpIR1rtD6qlamdN98oJvbGzgXDDjBI2UREXT1ceVV+ZZRe3bni/S15ZZ3AzH3HubwI
X6Qp+7dsPXtXLFJ8ieI3r5hy2MRz+ryxTpUusDzt4MIFkS+mifWcPXts2cCpclHU2tUbStkmnbgM
uThbEXXwLK24ryBBAgAAAAAAzZMmhGyMIM4ellzFfAKl0qyEI3uSSjk+joouEnKOmZH8Qqo434tb
1teDwx8WaB2zd/Nuu/nvOxvLEg/sChN19J3jwqW2U+vW9W19/czDdobfYdrM9H4F7SmMHP1cOJ+E
hxBW38Uuajx7ZnLMTJjSzIwcqbNxfY6O7uoZu4z1C1lwYEewWdBYPkt84detETK76cPKes0YWfFN
pAcio9P5gdZsSULYQUEhUbJ/tmIYxNitmzfzyHhPqm6blRSv6OzjyrP3n+gi+Hb9lq3y8YHutlyS
mxgTG08cxvpZSi+Eh+Wbe3o4WRkzpVlJKWLC8TbUrjqbdgUcLLtR4wPk4dExmTcl1Cdm2XfE+9PG
VR6x1sht/qpvjXdsPCzMlRYWEFYvfq2zqDCtvAPcDqw5FxNyJNllFlU/1zH1XPyldPXmrTHZVLrB
sh+2cMWYmlOrysTZNyt+ZLDzS+VVB+ugf7dW8vSYI4JS9RZpbgAAEABJREFUu+m+dY0kqURm4vS7
R0Jjrooyqd2Z8n3GThrjq94YpVzvKctySHCo8IZYRkVFdh5j5o6rMd+SNK+AbdjJ3ilw+mT//6Z2
KZWkp97IKHzxj+ybkkKupPpczQWizBchYR7vxbscvv+0ESTsrPBOBvUvw+6DAyZO9nVs5CAWAAAA
AAAaCdvCwc0iKvJAVEq6og5FOJZ9vWd/P8q9rB7OtPILcD674TP/0y+mie0SuGY5c/O+vZ9M+1au
mCZ27JrJgU50M17yPLzsDqRl2Pu68V5FFZtt7elrFf6ThK/m8KJse99A+xXbPv7gp3pNE0t79diO
05ev4uwO3rwgpHya2NnLp43sUnYVmFYjguaKd++d9sE2OTF1eXesn43ogpJ96HT0X7GKvWff3vUL
flLUyxhdB89xLlvuu3g1+8C+vbtXhKyWMdgmXK6J3Qh+WbubgpQDhw5tKK/EsboODlo2qot2BRyt
5IX3CLwe0sT1CxbE2S4LnuPW6GPYAAAAAAAAaA15etiCWSGc+ZuWeb+SMSCKU7fOWhHvsGj7/B6v
aAAOaARaNotKs1Iik1t5TZvzvjPSDQAAAAAAgJdKcmP3h6dw3P1dXs0Il3LR2UPRYnP/EbZIN7Qa
WnAAAAAAAABAUyGO+GrKaiHT3nPi7Mr95RuLPD3s02m7MzgO/kFBE707IuDQagg4AAAAAAAAAEDr
oYsKAAAAAAAAAGg9BBwAAAAAAAAAoPUQcAAAAAAAAACA1kPAAQAAAAAAAABaDwEHAAAAAAAAAGg9
BBwAAAAAAAAAoPUQcAAAAAAAAACA1kPAAQAAAAAAAABaDwEHAAAAAAAAAGg9BBwAAAAAAAAAoPUQ
cAAAAAAAAACA1kPAAQAAAAAAAABaDwEHAAAAAAAAAGg9BBwAAAAAAAAAoPUQcAAAAAAAAACA1kPA
AQAAAAAAAABaDwEHAAAAAAAAAGg9BBwAAAAAAAAAoPUQcAAAAAAAAACA1kPAAQAAAAAAAABaDwEH
AAAAAAAAAGg9BBwAAAAAAAAAoPUQcAAAAAAAAACA1kPAAQAAAAAAAABarw3RKvECIQEAAAAAAACA
xufswifao5W88B4BAAAAAAAAANBm6KICAAAAAAAAAFoPAQcAAAAAAAAAaD0EHAAAAAAAAACg9RBw
AAAAAAAAAIDWQ8ABAAAAAAAAAFoPAQcAAAAAAAAAaD0EHAAAAAAAAACg9RBwAAAAAAAAAIDWQ8AB
AAAAAAAAAFoPAQcAAAAAAAAAaD0EHAAAAAAAAACg9RBwAAAAAAAAAIDWQ8ABAAAAAAAAAFoPAQcA
AAAAAAAAaD0EHAAAAAAAAACg9RBwAAAAEAAAAADQdgg4AAAAAAAAAEDrIeAAAAAAAAAAAK2HgAMA
AAAAAAAAtB4CDgAAAAAAAADQegg4AAAAAAAAAEDrIeAAAAAAAAAAAK2HgAMAAAAAAAAAtB4CDgAA
AAAAAADQegg4AAAAAAAAAEDrIeAAAAAAAAAAAK2HgAMAAAAAAAAAtB4CDgAAAAAAAADQegg4AAAA
AAAAAEDrIeAAAAAAAAAAAK2HgAMAAAAAAAAAtB4CDgAAAAAAAADQegg4AAAAAAAAAEDrIeAAAAAA
AAAAAK2HgAMAAAAAAAAAtB4CDgAAAAAAAADQegg4AAAAAAAAAEDrIeAAAAAAAAAAAK2HgAMAAAAA
AAAAtB4CDgAAAAAAAADQegg4AAAAAAAAAEDrIeAAAAAAAAAAAK2HgAMAAAAAAAAAtF4boj2e3L34
y6e/5zqMnfaVsyEpzQ3ZtGffg+6L5o9wNSh7NyFy87GUtGJiYtU7aPwAJ4PytR5fP7ZnyXniM2vS
DKu2pKEep549viHyVh5hOfQbMm9YV6OypXJJWnjk5ajrouxSHXOrHmNGurub1mFfBdePLDj89P3P
Arw4Kj4P6e0zSzZdySTtfD6eNKN7xS4KEn6bue+WTPFja0MTUwdntyneFQemOLbca7t+j43NKJKR
1pbvjFg+ysaobI+f7k43GjppnbdxnuKq5juMnVR2VbN/Xr/vaN7LHbZ2eG/y8r7GzOrLy9+atryv
IfNR1q71B8Ml/71hyA/YNMHGSOneH18/HLzkkqzytgx7DN802c7oQcr6NccFJv3XzerTheRH/rh7
x22L2V9Sl+XJf6u0YZmbd3Dx9h7Tw5BJ/ZN278rIH9wMPxYb9c+97EfEst/YVSMt2PTlcy8vXn82
7cnLBZx350+eYN6GPLq5ff3h0xLOu59OmNCZJBwMXnGDp7ghdetxuR4rO0ele1coTDh2csdFEXVD
2jh7zxtpZ8pQLKW7JR5lR4Wf/VV4L6+UZWll4+vr5tuZ/uwBAAAAAAC0gjYFHG0MzTuYkHvZt/Ol
zobs4txUCWGY8zrqKt6TZ1/efPA6VQlktCF5GXEbfjf+fnJPU6JhBTfObjhxq4DTwaFNblLUyV2d
J83voagcyiVZ1yU6Ds5829xswT9XNvz41HC+bw9d9TZami84L2J0H+7EUflhPCnMuneXtGYRaVpG
vrS7eeWKKcuiuxtHlnRdFHvitFHnSVPK05wHN3f9ePK0pKzOzGkjyyuSlRIjhvI9MNo59XMtzRJF
x9+T6fM8nTo4dGYxXywnebLsG9cFea0t+T0dDNrZdm7LfLliG46LcxeTsi2bWBmzyhfWvvc2Jj36
vMvIL8xOi86QUYft2ZllYmXKIiq1tuxhZ1lKXeH0o4fb2FqUB1vK9678MmaeP7tPWGTZgz+MQxgm
qqMopkEHX9+3O/5zo+KArXhO+pU/LElsfHZAZ/P/FtTvcik5R+V7f5Ibf3rDeREVHjGILO3SiS2m
xsv7mb7cS223hDThWMiWeJmJhbUnpyQzIyUqg+/Zmc0kAAAAAAAA2k6bAg7C5ljY6l+Jyc4rLO1K
JPfuPiIdLUwNFbXEx5nx19KesNzGj5/ToyTyx5933xAKc+18TTV7etJU4a08YjJ+8gfD2ghXrD+b
FC/K7WFHxShsqwFfzap4oh61M3jLP9mZkic9zNXauzQ7ITK7nctQcyN1DuBGPtOipycjJTrjXmGp
ObtSVGHeo88U73aZx35ecF6W9+AxIW0VrVqux8VKiPk7AavLGm5IH0iZDPpdsHv0HWBr9Vdq/L1s
c/74kXZGlZb3II8THt0S5Onw+3lP6Fz17AzMhw0bWDXTUbb3Nqbde0/oTnITigQZWeZO7uP7GatX
wWY7eHlPMS8K27pnd3ZR4aMnxKCN8r3TYRm0ZZASc77bFCf1Gi/omnt5mztwJMoOOO+fG2kPKudp
9bhcys9R2d6paOxilqwNL2j+aOqW2LD+pCA+JfMdU9sXH3Ett0SpLDNbRvS7T55c0e5JWkqQbgAA
AAAAQLOgXWNwGJg4mLcuzcu+++hxYW5uHmFZWrUrq6E+vptbRNq0szVnMxmK/yVPilIlj4lmlcry
cmVEtx1LkkbVWk0MCHUMhY/K33tRfX1UdLf4KdE3NtFXM1uRJp1PL7Dge5mr0aXlwb2E7CeGna1d
urWT591KLa7lCO9SR0ja2ZqW19sf382g/t3OwYlXnlOwDao8q8+7/te+Y2dD4vNLSYM9yA4PP7Pr
2Jld4ZcTJE/U2Xv9yB/lZ0qoO8HU3KAN7d5ptGGZGJsQWWxkbMID0nAs8y42pbeiMmRy9dehPeDa
z7GmR0WZkqeEY2Jp0Iapb+pgQogkL6/aXVHtlmCwzE1YpPjGlq1Hfo7Pyi1tw2ZoVcYJAAAAAACg
lJbVbtiWVsaMf/JT82Qko6hU19ShfKiL0hLZo6eKimtZAwGGvg5Vu5YVq6zo1tVjRe2xzdNb8X8K
S7vYUAseyaqMJFGaG3nw+NFsHZf33J0M1NqiPDctMoM4jbLpyFBdWJp3K62YGBJZIWnLfJSbkC31
4vzXACHtxJ73Tij6PniOHepT0XjkiewRdRFam+rW/jHLsm6EZ5X/qEMa6IlEcKl8YAmWzKq7k+LA
VOy97orCN30fTv0/p8vk8W5Vmj/Usnel5LkJm/elkG5dzDOEuyKtl3uXhBxOMfUdGtC5vkO06PPc
Obnh8bfUb0Ki/ICVn2MtG5EWPCEMRnlG0YbJaE1KHxeUPnn5ra7tlmC7jgqYzYjcHZ9+9GD60fAu
kycP9+/c8LFpAAAAAAAAXjstCzjamJibGpGUtNvZpdkyBvXsuryhBKMNS7e1okataIrwpLS4RBF2
6Gr83NoaURXOR62d3psxg3Fz+3oh0dWpNHqCNOFY6I7rjy3fCQjqq2afi8eZ8cJMg+5jrNTpKPEk
+0Z2Hnmad/7khrJ/Z97Il/Zgv1yTZdHF5lGWMK/o7oOXnQ6oxIe6CE9zHz2p9ZO2rDTIKGkgTo9V
84dWrZCr2HvtqhVkUOdCLSrPqlpbdrNgZN1KkxTmPWmjau/KUNf8chIxnzJyiPmlX1acP/0rh5eZ
lc9sSBrGYDk4d4k8eC3ORO2tKD1g5edYU5u2rDaktFRalmk8kZc+JYy2rEotMmq7Jcq624yd7DUy
P+Fi5OYTt/Ydu+40q7c6+RoAAAAAAEDTpm3TxLJNeZa6T+/+cyNJQozMeSYVFTOWEaesW0re47JR
BqTUko4cdZ5LP87Nzkq9nS9Voyhh6JhwdMijouziJ/IHkuwHhGFgzKqoTkqvh/+24VKRg9foVaO6
qjGaRpkHokihzPKdnpbq1MxLi1IzigjHOmjyqFUf+3iakLysW3mV+paY9+g/b/pQN/2naef/etHz
oq2JRTsGKUpKyK04wVKNt2qhUfe9M1hGDFJanF/4RNE84e6Dp1RIwvrv4rAdfId/Ob6HOZFEn03L
rW+/GtmjktJHj3MftbH1GuDJKYo+cT2TGNpyGtKKoQ3LooeTvkSYVUIaqi7nqNvOxIAQieQuFSE9
yk+VlC2pdC/Vdks8zs2VKrrS6Bo79XVz4VBXO7fgVd4UAAAAAAAAjUXrOuCXjTUgyLhVSHRcrIxf
tF9oa9O3u018XOzB32TmJUkZT1nderuZVD43adL5P3ddb039xOBY+L5jUz6bJnlwa9/W47Gky7z5
o905KvfNtuGbs67fOrT7l4Q2uUlPWjvwLcoSlie5CZEbovJk+h1MHqX9eiyN0cbYqZ9TDxW9VJ7c
vX45gfCCeqjX3KM4OyHvqaGVnUsPKkCRlgpjoxNEaZInXSoNpMrkdPF3NomNSgsX5jopZtNo09Gp
t8v5k7GXfvssr4uDriyz1G7eZPrH9dLrFy8LskTZVBCQLdx3LNfBuY9644MoBpUQVEwL4uSrOKm6
752qdVuxwuOvb/i+yIaRK8wjhvwu1dIfI6s+/lYpO/75KzLbZsLLvhW17F2ZtpbdeSaXbhzdHVLY
o52sDXVLPGVZdbeh//QfZUddTEn6J1dGnmYnxOx7wHOp+vkyDUzde3DCoyRETbQHXP0cle2dYer1
Du/077d27Pwthrpcxa0dhvJtq16u6rdEaVHsvl9CSs1drNoxJLLYvmYAABAASURBVFnREsKwMDXC
KBwAAAAAANAcaFsLDsJoZ2neruynssFEX2CbD1g+y8fHvCQtu7VDv+HrJvQ0rVKRfpp9XRh+/gr1
Ono2Jbuej6zbmPbwmd2PZ/TgXpKkrcM7Q4OcK+qlpcVlg3EU34u+VLaLKDWGunyUG3Up16gH30G9
0ToKsm9lPiImFuVTipY1jniSn5BdrelJW8u+vV10nyadv5xU9sSeyek557NRQe9YsLLTo6/nEk47
Fn1nhNKihPNx4fH3yk5HFH3+cvRt9cbOVAwqcaX8Cock5JcPTVLnvSvaL/i+qxhCVSTMLjGxejvI
16Z6cxiGsYuXnQmRREfdyqXduzJGPbznvdfdhpEdfem6oJhtrk9k1y/H3qYbklb+4F5k5JXoDMWG
FQOXUJ9v9RFe2lo69bRRPymgP+Cq56h872069g1YNZ7vQHLTHpn6jP1gkbdpjWSn6i3BaMf36uGg
myu4JDyd9dTW2Xv1ZD76pwAAAAAAQLPQSl54j8CrV3DjxOKDRf6zRmt6LlsAAAAAAACAFgiV69fj
iZyY+g7juyHdAAAAAAAAANAAtOAAAAAAAAAAAK2ndWNwAAAAAAAAAABUh4ADAAAAAAAAALQeAg4A
AAAAAAAA0HoIOAAAAAAAAABA6yHgAAAAAAAAAACth4ADAAAAAAAAALQeAg4AAAAAAAAA0HoIOAAA
AAAAAABA6yHgAAAAAAAAAACth4ADAAAAAAAAALQeAg4AAAAAAAAA0HoIOAAAAAAAAABA6yHgAAAA
AAAAAACt14YAAECL9/hRiVQmeyh7+PDho5LHcjZbl22gb2Cgr6vblgAAAAAAaAMEHAAALdTN9FuJ
wuTEhOuJwiSpVKasmBHHUF+f1a6dgWUXCyubLrbdrGxsuxIAAAAAgCamlbzwHgEAgBbj4cNHJ8P/
CD1y8t69XFIveiy9vu7Onl7uvZ35rdu0JgAAAAAATQACDgCAFmTHD/87EXaayjiIJujrs389uktP
T5cAAAAAALxu6KJSC3lJyfAhHz5+VFLru0P8B837YibRWtu37Pn9t+Pk9WGzWW112+rp6ui0bauv
r9/dzqoXv0ePnnZtdXUIADSa3Nx/ly1ak5Z6k2hOcbH06dMnBAAAAACgCUDAUYvoqFhl6QYl6sz5
2Z9OYeqgNl5PUqmscm//hL+v/rI/hPrBoWc3p7d6+Q0daMp9kwCARiVdu7Fk4eqiomICAAAAANBM
IeCoRWREFM27VPZxLirWx8+LgEYlXfuHeu3fe7hP397Dhvu49HmrVatWBAAa7F62eNH8r2mGEWWx
9fq809vOwdbGpqsRx7CDOff+fYn4Xi61oijrzrGjpx7KHhIAAAAAgKYNAUd19+7lXhUm05eJjIhG
wNFInj9/fik2nnp16GD66byg3i58AgANQGWyi79YTZNu+A31njp9vKFRu8oL27fnUC+Hnt2pn0cE
DNn83Y+xMQICAAAAANCEvUGgqojwP1SWSRQm1Xv2AVATdYUXzP1qy8Yf5SUlBADq69s1W25nipS9
+8GHAfMXfVIt3aim/ZvGX6/98uMZEwgAAAAAQBOGgKOK58+fn46IVqfkqRNnCDS+YyERUyd+ejM9
kwBA3QkTrv0ZFavs3bedHadMH0/U8/4H79o5dCMAAAAAAE0VpomtIu7SlUXzv1anZPv2nMOhe5rf
IBF37mSPf38GfZlzF+s8CUt+foG0WCYtlt7LFqekpF6/+s/NjFvqr66vr//DzrUWnTsSAKiLr5as
O3/uorJ3f9r7vZV1F6I2kSh70rhPnj59WnlhWOQB6htKAAAAAABeN4zBUUWkes03KPfvSwR//e36
ztsE1GBsbES9qB/se3Qb6Nuf+qFAUngs5GTYsVPqTOtQXFw8b87SnXs2lm8EANRB/ZqiSTd6OtrX
Kd2g8HjmfCeHK5evEgAAAACApgddVP5TXCyNjYlTv7z6aQjUZMQxnDT1g9CIAx9NGatOeaqqNv+z
5ZjKAUB9l2iHBe3Ttzepu048cwIAAAAA0CQh4PjP6YhzT588Vb88lYZQmQiBhhn/0eg9+7Z0tuSp
LJl5M2vH1v8RAFDP9Ws3aN716P8OqTueRScCAAAAANAkoYvKf05FnK1TeSoNoTKRwNHDCDSMZVeL
DZtXTp34aYGkkL5kxImz749719zcjACAKknKAw42m9WhgympO6fevahQsvISHSaTAAAAAAA0AQg4
KqT+k3Er4zapIyoTQcChEcbGRitXL/x01uJq4xdW8+zZs10/Hli+cj4BAFr370vE4jxl77Y3MSb1
wuOZq9mtDAAAAADgFUMXlQqnTkaRuqMyESoZIaAJDj27ew/qr7LYn1GxGel1mIEFoGW6nSmiedfU
9E0CAAAAANC8IOCoEH3mQrUlRhxDU67qOkD9khGo1egPRqhTLPz4HwQAaBXTzk+kr88mAAAAAADN
CwIOhagzF2oOF+rr5+kz2FPlumf/+FNeUkJAEywteW+93VNlscSEawQAaNEPgcxkMggAAAAAQPOC
gEMh8mQtw4sOHe471H+QqlWJTPrwwp91mFwW6Ln366OyjCgr+/59CQEA5YqLZTTvMnUwMigAAAAA
NDcIOMi/efevXL5abWGPnt07dDB906S9Og0KIus4/QrQsOlmpU6xhBofGQBUJqVtwcFogxYcAAAA
ANDcIOBQzDxac6HvEK+KH/y8iSp/X7lGpSQENMHapkvrNq1VFsu6fYcAgHJPnz4jAAAAAAAtSUsP
OJ4/fx5ZY5TQtro63gM9yn/u79WXxdZTuZ2T4WcIaEKbNm3ebK96AsvCwiICAAAAAAAA8EJLDziE
CdfE4rxqCz293Jk6OuU/U/XtgT79VW7nZNgfVFZCQBNYbNXzOxQVPSAAAAAAQIg8J2qBz/ABfYcP
mBaS0ahj35fkhs0KHNB36sYEKdEQacKu9xVHHiZq9qP258etHDZ8gM9X0TkE/lNy6+AE6u6dEZyk
6qbKj1lC3ec+30Tnk6ZAcmH90L7Dhy6MEasoKM/Y8Sn19Zyy45acQKNr6QHHqRO1TPLqN3Rg5X8O
HqK6l8r9+5K/MSqEhujrq24yg4ADAAAAoIxcHBedWF43TI6KTtdY9ADQnOXEKGLBYetjm0ZcAprS
ogOOR48eX/jzr2oLebwO9j26VV5iY9u1i1VnokrESfRS0Qw2m6WyTFFBMQEAAACAkruxp1JLK/6R
HXsqsxETDh2Wnd+YMeOGuZlhNi4AaIrakBbsTOQ5ubx6Q6HBw2qZGnbI0IE/bPqJ0Lp4Ib64WKqv
r7p7BdB7o7Xq3O3Jkyek8eXnFxQVFBUWFRVKioqKHhQXy6jwpZ2hgaFRO8N2Bu2M2rVvzyFNzMOH
jwqpYy4sKigoKjv0B8+eEyNDA+qwjYzaUcdsZNhOj6VHtAf1tbqTdfeO6F5e3n09Pd127QwMOe06
mJt16GBKNOpWxm1qF5L8goLCB+T5cxZLj3rpsfV4FuadOpkTaLDmd3NSHjx4cPvWnXxJQXFRcVFR
8RtvvKGn17atbltdPV3q18Wbb7a36NyRAAA0Jml6THRyKWHzp05iHdkSeycuOiW/h7PqAc3qh23l
F6DWjHcAAK9Diw44TtUYXrR1m9a+gz1rlhzo23/71j1PnzwlylFZydk/zo8MGEKgYaTFD1WWMWin
TxpHRvqteIHw7/ir16+llJaW0hembpgePbq/7czv7cK3tunSqlUr8jo8lD2MjxdeiU/8Oz6x5pgy
NZmYGr/1tmNvZ/7bLvwmG8lFRkRFhJ+5nXm3uLj21jo6bZldu1r6DB7gP3IwqS8qt6J+D8T8+VdK
cipNMStrS4/+7wz06c81MyFQF83y5pSXlESdjTkffTEt7VaBpFBl+e52NvY9uvV0tH/rrZ5al+AA
QJMnzYgS3CTEyMXL09tQfDg2XJwQmVzg7GFEu5Y8Y8eCqQcyu45btz3ItqIxRn7cyolrzkmI0eBF
u5a4VjzDKU4NnrXgUIbl1L3rxlozFWNwfD7ze6HRsB++n+tU9lu65NbBaZ/9lGE+5sfV/tKYvYej
44WZBXKGkZVTYFBQoKtRtZYeVBxzcH9krCDpjtywK9/Jc9T7vkragkiSYo6ERsUL026K5aZWDnau
7oGj3O2MX5TOj1kydsNF4rJ075eeZi9Oav/iqTvTCNNmZvDqQOuKkuKz30xZLmB6Ldq10lXZgyl5
Tmr02ahYQVpG1t1cSSlhsoy4ls6j3p/m14OjU+mQLqwfvyiWuM/bNd885fCvRy4k3RDJGGwTO+/3
50734lX941Senxp9ICSMKiMmplY2ziMCxroS9UhFF2IjL8QlJmeKRIUyQhgcE56928SgADcLVf9l
zIn6dOyWqxzPb7e+z7wQcjBCmJKRJ+fauI0aM22EE5c6l+Jb0Qd+PXI24Ya4lEUtnxw0y68Lu/rV
uB55ODI6ISklo5DJtbHju/qO9vG0flEqP27txDWnJZZjflw1zaHqqsXXt05bEiIyeXF71PVESkUX
QvYejkpMzpayze34Lv4fBvy3XxrFd+MjwsJi0lKSMwuYJt35Do4env5ePbg6ylaQi35bPGFLWtnP
sUv9YysWc9y+3jvfzVjd++Hl1khOatiBkMg46rOWm9o7OQ8eNrH2ktVJkqKOhMYkCtOoFY2sbB2d
XDz93N2sjQg0QMsNOLJu3/3nRnq1he+805t6OF+zMPV3tnu/Pn9GxRJakSejEHA0nLIKbWUaDzjS
026GHD4Zdymeegar/lpU5pUoTKJeu37c366dvlPvXiNG+lHVGPJKULWsI7+fuBgTn5L0T51WzMvN
p2r15QFft+7Wfd1dAkYN09VtS+qIumjTPppL6uW90cNnzJ5U61vhx08f2h+Sk5NLv4WSx3IqlaBe
P+/5LXD0sHcDh+q0VeO/JC8UF0t3btsbod78RxnpmdRrz0+/9BvQd9qMCRpvPFI/Dbn+v/92nHqp
X57H6/DzoR3ql3/tNydlqM8YmVR1WlqTjW3XH/dsrPWtm+mZoUcjzp45//hRHYbCu5GSRr2O/BbW
19151drFBABAg/LToi9kE2Lo7O3ANWb4epiHH86Oj0gSe7hz6VZjcl1sTA9kipJTxSW2vLL/fkqz
ElIkih8KkpNExa6csj+15JLURBH1nwEbOy59nxRZxuENM6KSCghVFTRkiAsLMgQ/fX5X8sO6WU7/
VVAlF7Z/uuj0HcIwtXfx4bGkoqS9ny+I9+pYvUF1SW7sljUrQzMVD5qYLFMuS5IhPEe9DocMW7x8
lrep4lDYNs7WjIvC1PisAk+zsgphSUGKILPsoDPj0wsCrcv/Yy0VxWXKCMPO1ZKm2a1EeGjrTiGT
a8nhdGSzZWJRXoEo6fSGJfGC2ZtWePGq/n0hz4nbOldwMaOUijZM2bJcad7V0C0zckq3r/F9WVKe
FbN27oZzYsLiOQwYbEIkd2O3rIiPceGoM8hkcXbYjh0hYpNOPCOuFUsJ1sloAAAQAElEQVQqycuV
5N2MObpUIAz4bvksJzVqv9K8yPVLzgnyCNvQlMPIFaed27IiJXneusnk4MINp0WExTExYuYViNNO
r14iJd8v8zN98enKRRGbF6yOLfsjjGHENZFL0i6fol4hR0bNWzXHSXENjR08PUxOh2bGRmWPdbCt
HD9Ik2NiFXeLi295KlG3E5FlHPhmRkwmh+/k7GUpFaVdjDp6NUaYsmb5LFe6U355qUlZgGIqL7gR
E029ws5O3rTC36r2GgOTbe87ZgQrMlRYQEx6j3DhlZ0/k+vAKzvwOt4Pgo1zd1yWduzNd/Gxp25C
QfgGQawgaNMKXx7dX6bSxP1rluxMkil+pr41LGlG0jnqdThy2JrVcz2QcdRfyw04ToSdrrnQZ4iX
svJDhg5UGXCkpd6kchM0SG4gabFMZRl9A4092v037/7O7Xujz8SQhqGSkXNnY6lXv/7vfDxroplZ
I9aBnz9//sep6N0/HaQOnjQMFfNRr2NHTk6aOtZv2MDX1Qil3IU///ph00/3/63bWE8SSUHwjn2H
D4WO/2j0yMCh6qxy/s9Lm9bvKCys81C1589dpF6jx4yYMHlM/WrdzV5zvTnzcu+v+fp7Ks0kAABN
iYSqUlJVO66LL19RI7Ly8+p6eN9NYVRilouvBV0kwbZwsuOcPpeelCHx5ylaQMjFgrRcxWR2RCZK
ShHLHfWZZdtPEMmJkbUTT8WjpcLLUaT39FULP+yhqAMX341cv+LbqOywPbH+9i+qefkJwZupdMOw
77zVy0Z2LDs4ecaxDQs2CAqqbksctXstlW4wzX3mfznLr6Pib76Su9FbNlALw9fvsLL+0p86NR0j
O5eORJiZIsyTuhopykjT4rMUD9sZcllGXJrEz7TsSLLjk/Oo7NqR9qk4hz9+e9iXvJfNQ6hgJ10Q
vGzD6Zh9B4VOC6tWsEszYuN5nksPTvYsa4YgSQhZ8vm+G4KQI0K3ua7lrVpyo3fsoKrcpoPnbZrv
Xt6OQJqkKHZVSl16ooK+uf/K4InWpv8VLMlNPLxjyU5h2M4Y/x/8eSof6EiTziU7jPlu1URXRXJR
cYRRmz8VEGL97rdbxzgrzrQgccc3Cw6kXdwfnuE+xa48z0qPXLueSjcY3UfNWzbdtezIpRnHdizZ
EHvj8Oat/E3LFBVvtp2XS6fQ8DsXojIm2Tr+d2MUJJ4VULdQVw/3ilihbidSeDmGDFi8aaFf+b0h
zfhtw6dbhCGbD7lZz3BU1uWq5NaR1ZvPiakDnjN3UsV+qQQqePmGEMHujaEOmz7sUuvXgOPgNc2Y
mXFWeJlp4z9pilvV7dfxfhAk2r/7/dYJ5QdZln+tCY/ZtzXCYVXFfV4LyYXda6l0g+syc/Fkf6fy
gEmacmzHyg2x4et3OdvPd2usXmbNXwsdZPTJkydnIs9VW9i+PafPO28rW+Wt3r3UGXAhLPQUgQag
HvzmqVEvsrDoRBrs0aPHu37cP+79oIanG5VRlecJY2bu3Pq/h7L6PD1WiXokPnXi3LWrtzS8AvkS
lRFs+Hbb1I8+EyZcJ6/JybA/li9eW9d04yUqrdjy/U9fLlhF/2j96dOnWzfv+mrxt/VIN1767VDo
J9MXqdM3oaVprjcntespEz5FugEATU9BYoQiHej0okrJpB6e2zOo+m1kXJ6KtgJsS2drqmRqfHpZ
vFCSl5J8l7D5/iP4LHI3Pql89YKMhEwZYVnRNn8oZzp4TkW6QdHv6Dk5oBeTlKYnZFQMeSoXXQiL
FhOWy/hZfi9rfUwrv/ETXRhVNkTVgc8qHmt3GhFUkW5QdDp6Tg8KtFJU3aMrTo3JtXegniaJhamS
sv/yS9OvZ0hIJ68ATx4pSE7IKGuSKxenplABEM/WkbYFCtOsS6XarGIBx9p9WpCnESlMPFtj0Fam
zbS1QZ4vOllwnHwm+plQSTgVtcgrTjX2SIyMcNxmBbm/7CXBdhg2a5wlUQubVzkUUJy+qeOoKRPt
GaXpMYlidRqBsPrOnz3NtaJdBsfJc6KXIVUTL2A6zVo8wbniTI0cRwW4UR8YdYkkLw48LuaGnDDs
x8ytSDcUB2M1MmjuYOoEC+MjkiTli6zd3ajPQiyITK6UTeUnRQoKqYvj623JrNeJsNzHT/N6eW+w
rUaMp0oS6mIKlLbqFceEHEkuZblMWTjd/WVjDaaZ67T5Y7ozyY2I6JR6TUtQt/uBmAfODngZwVB7
n6goKbt8ODJD2d6Lb0Xujs4l5gGLZwc6vWw+w7YbOWUW9UlJBGECFQ2ZgUYLDTguxtbSE2GQ74A3
3lB6QaiHh0P8BxFVTp+KfjXjXzZXyclpVBVUZTFHvgNpmJyc3CkT5vyy74i8RPMzUpeWllJ14Enj
Z9+9e49o1L7//Tbz4y9uZtwijeBmeubcT5ZQoQ955Y7+foKqxJIG++vi5VnTF9JES/M//SrkcDhp
MOojCJryuUiUTeCF5npzUpHlvDnL1Ok6BwDwislzEiKFVBRg6eZl+SIIMHEebMsgpVejBCL6vnQ6
RlZ8qr5dmCK8q6iwSTLj00sZFk6e7k48JvVMOlNRlS3OS0ymqqzmzqoHBTC086gSgjA5Jlzq33KZ
VFr+h1ZBiiCtlDDsvB2qjIyg09HZ26FKwiGljoQ6KfP/TqqcvqWnt6XieTmVaJQtYFs42HFIqaJn
jVzRFUWYlKs4DBc3e0Oq0p6YVXZaVMIiJ0b2DlzVnZvlkqzU+LNRYb+FBO/YRT0O2VtWlZWI86TV
rqS1a9W4hMm1MqFOQZpfWHaqcnFCnIjKD/judlUewjN5ru5didqKczPi4qKPhR3c8TN1MFt3hsTm
lBJ5YUa+Gn+4sm3c7Cs3JWZxLBSDiLGsXezMKher+IzExWXbLCnIEGYS6jPycqnatoJt58enNiej
Lmb5cyjFZ2FTFnlUfBZEEXfEJEqocMTLmces14mwHGveG17UzSxLiUuTkFoVpJwVFhCGlbtDteE2
mFwbK0V2kymS1PvvfLXvB55LtSFFOPbuzlxCREnK0ii5WBidQQjX1rn6CCMsHr8j9f0VJWdjtud6
a6FdVE5HRNdcOGS4D/1aQ4YN/HnPr/RlZNKHMX/+NcDbnUC9XL+aorIMk8m0d+hGGiD1RvoXn69Q
OdyGqWn7d9xdOlvyzMxMzcxNO3bscC9bfO+eOOderuj2ndgLAvpBE3PF/86YMn/1t4t79LIjmrB+
zQ8RJ86qLNbbhd+L36ODmYmZOdesgykV21GHnUO9cnKvXU1JuHKt5uRBlVGhD3WOy1bMJ6/K3t2H
VH6z1EdVsNeu2rxyzaKaby1fvFaYcI1oSG7u/UWfr/jfL1upG5K0eM315jz7x/k1X2969uwZAQBo
cuTiuOhEKVWl9Kw0ECOT6+rpyE66nBwVne5j5UDTHYLJtbftRNLuJKSJS3pwqJhASnh8W64FceSS
G8kJonx3jiSpbAAOW1UDcFBYXA6j2hK2YqUXv9dLZJIcKrYw4XJZ1dZkc02oqujLB9ZyuUyi6Mdh
wjOudvBMjpkJi2TKJDI5VcPUKW+EwjonUAQivhxZijCPsJ2crU2s5LasUwlUNCN3KM2IyywlLDsn
FS1Qyjo1bAlJrq2XdI3/MrE4huwq1WkmU4fBVAw1WV5SLhEXllK1XGuTGidgwmWTm0Slil4htT3E
l0vlpao3wDTiVP3EmGwm9fGwOUbsakekOJHSF2cok+RTGzfkWrCqfd5M4y7ULZArLahIq6iwxsO9
+560G4LoxBxXxSCvJbnxZxNkhNHbj18pa6jTiRhyOdXuDSbbwpA64AJxAZUp1DJmZ4lMrLipyNUN
M302kNrIpPXKN+p2P5h15FSLz9gmVsbktLhARIU41rV8d6Q5txSRjTj6C99a6qSKAvkyzT+AbTFa
YsBRWFAUd+lKtYW9+PYqBw5806T92717Xbl8lb5YZEQ0Ao56iz57QWUZhx7dW7dpTerrYmz8ymXr
6RtujP9odL/+73Sx6lxteQdzLvUq/3nmnCm3b9+5cO7SL/uVNgMpLpbOnrFo+aoF/Qf0JQ3w+FHJ
V0vWCuISaMrY2dsGvu/v2uftmmND2Hazol7UD2PGBZQ8LhEIEkIOh19LTFa2qXNnYwslRavWfvkK
ZnygKpAaTDfKxVyICz9+eljVyHJ38IELf/5FNOrevdwDP/8+aeoHpAVrxjfnjZS0b1Z+//z5cwIA
0ASV3I09laqoI2aFr5wWXakWJRcrHv5mx57KHOvQgybhKBuGI/yOKCFF7MkTpBYQEze+OVufODqZ
HApVDN7JzUpQtESwd+I21uR1tWCWvdSiY2TlYk4EaSmCuxKLvPisUoa1kxWHyaH+lynIEKRKvE3i
FS1QbBztaVuglNyNXL0hJLnU1GXYWD8nKwtzLteUqrJKE3bN+CT8Tu3HSKv8r8L6PoKXxO1ThAJs
G59xvm72HXmKZwJUWJQbOfezbwUvNk5P2QGqNxq7WnvgOvna77shTIoU5nqamcrFgmhhKWG7+PJf
drjQxImovNRlZ9TJ3cfZrJaSTE5HO07dn0LV+X6oL+rK+NnW9g1lcPmWTXQmOW3QEgOOkyfO1vyD
1dfPS511fYd4qww44gUJ/+bdp9IQAnUkTLiedfuuymK+fp6kvk6G/fHduu00NRaLzh2Xr/rC0pJH
1NC5c6fOH43u7+X29bL1GemZyoqtXLr+/if5gaP9Sb0USArnf7aCpuU/9Rh83IT3qFCmdWvVuY9O
Wx2Pfn3c3F0O/XLsf7t+UTb5MfVZzPz4i7XfLTM1fVPZpqxtup67qHQmju1b9qicp6Oo6MG2zbuq
LeRyTXz8PN96u1c7QwPFq50B9YUqKCjKyrxz6eJlwV9XHj16TFTZ8cMej/59qHXL//n3latUElGt
DFVD9h7o4ebh2r49x8DQwNjYiEo/qastFufF/fX3xQtx+fkFKne0f+9hr4H9XsvQwg25/jSz2NRJ
k705KSdOH1L21sUYwZKF3xBaxcXFK5auq/m7Qk9P162fa5++vc3MTPUN9A3b6VOndvdOdva93Dui
eyePn1Y5ARAAgEZI02Oik8uegUvz7mTUUuBOXHRKfg9nmqEKjc0d7VmnYzLjk1PFydmE41LeYN6K
b8kKFSQKUnlZZc0fXM1Vj0Knkg6LY8wiGQVisazaMJtScV6VDghMIw71viRPlC8lZpVLyiU5edTK
RlyjFw0oXjRCSUpIsc/LkBKeiw1XR9E9wY5HrqYnJCYbJSoG4HCgr+XKRQmR1JXk+sxdMcW5UpQj
lxZISD0w2TxDQvKoo5WSLpwqJ5AnVj3IaEGKYqhORq/pc+ZWHqKyRCbJp87ekDQe6jMyoz4jmSRL
Jq86v688/5aiswXHhPPy4HU6Ovs5sYSCxAihyMtTfiHmqpwYuXs6mtX7RArFkmr3hlyaRV1DwuIY
sXVqP+CyRh9yrkvAtJGmmmpPW9f7QZZzV1JMqoSA0ryyvjzUnVz7QTE5ilZLWD1ZfAAAEABJREFU
BWxL30lTHF9hethCtMQxOE6ERlZb0lZXx9PLTY1VSb8B77DYqh8bls9xCHV17PcTKsvwLMy9BnmQ
ejn/56UN326jSTe8Bnrs/WWbmunGf4fEM/9p7ya/od7KClB73LZlt5ozkta0cN5Kmgokdfdu3vbN
R1PGqlOBfImqdn7wYcC2H9fR3M+3M0ULPltep+kw62rzxh8rD/bZuQvvuy0rD4X8NHHymB697HgW
HcsTCioutLHtOtC3//Kv5x8N3zdl+nh9fRV/HVAhyO+/VlTvSx6XbFiztfK7bDZr/sJZJ/849Nn8
oN4ufMuuFlS6QS03NGpH/UzVXT+bN/1I2N5lK+Z16mROVDl04ChpqZrxzblz28+54n8rL2nXTn/x
srknz/y6aMmn/Qf0te1m1aGDKRWTUblMV+suVDRDHfbBI8Efz5yIGXYAoPFJM6IENxXjMs4+dPH4
uWqvyFXDuISIE6qMAVkLIzu+OYPIEkMj49OJovlD2X9d2dYuVkwiuhCpGOCDae5orZEZK42s+CaE
lKacTRJX/uVdcjf+bFKVvgplsYuiBUpU1dEcizOjzypGiOBVerjNNnOyo840QxAWkVRATOzsTRQV
Sh0TZwcTIkmKDE2gnreb2vegnwJGXpKn6MjAZlWNQQpSLqSpntivFkyutaUptb4wJqXKyOmKITzV
6J8il0pKFSmJfpV+InJRkmIG1sZVfj+UpkQlVB3ARZoSIVTMsGNd5Upy+e6OHFKaHEUFZNFn0xRz
FfvZcup/IrLEmvdGVGpp1U+8KpaViw11wImnYkX1GCmLWdY+RF5arc9Jne8HkSA2q8qtKkmOiVfM
bWTpaFZ7wKFoPMUtG6VVqPpZGtRViws4rl9LqTlugvfAfkwdtdpstWnTZpBPf5XFTqnRFx2qoZ6p
xlyIU1nso6kf0IwFS+Pevdx1q7fQFLC26bJwyRxSX3Pnz7CjHRlk88bgeoxJuWXjj2mpdP81XPLV
PIee3Um9UDW0pbTDGYiysr//bgdpHLEXBOfO/jf1MhVb/G//D05v9aJfi6ozU9XIPQd+6NixA33J
sGMVUeahX45W/tb3G9B3/287/YYNJKoM8Hbf9+v2t97uSV/swp8XqQyFtDxafHPSzjjbqlWrm+m3
qiWSA7zdfj603dunH1Hl/bEj1238igAANKr8tOgL2RXjMtZ8V9/S08O8fNoLMd1WmBx7B+qpjixZ
eFNOqLpi+TAHTK6lM4+UioQ3qFob16E+jfxr2xfPY1hvNpEJdm88fL3iSXhJQeLhHcGCamMxmDqP
cKECgjuhu/fGvaz+FSQe2HUkgxCOS6BHpeYAxophOKg05LKwkHBsXoz1yOa52BiRwqsCxSWycjWn
fyrC1O+oeNCeEXskJreiqlt8N3r9NytP5ZF6YVv7+tsziCR26/qX82jIxRf2rd2TqcbaLI6iVYIs
PvS/GUAkCWErF+6+0eijMjC5Hv7Oiszi162HU19U2RVHvlVxKcx9R/GrtOUxc/B1MSTytCN7fo3M
KJuruEpXoDqfiCxm38bQl/dGbvyeHXuTSwnHKdDDRMktSN1UAb7UvZp8aOOB69WaV0jSY8IiUun6
CTENFQ1SpHcz8quUqvv9kH1k/b7orIqy0vSorZujqRu3q7evnbL2U/q2geP4LFJ4ev2OyKyql4M6
8YjI2CwMwVF/La6LSq3Rw2Dlz95rGjJs4LGQCPoyVG1KmHCd79SDgHr+uZG+cvkGlcU8B7rXbzCL
J0+eLPtyzcOHj5QVoJ4Vr/xmERVgkfpq3ab1ym8WTp34qbLZQ+Vy+fIv1/64e4OaaRrlwvm/6G+2
wNH+fd2cSQO4uDpNmPQ+zSgYf5w619uZ7z1Idb2uTqRS6aYN/9VO5y+cpU7i8FL79pwfdq6d+tFn
NNPKFhdLr1xOtLLu8uvB/1pYUNXUug5RuWL1opkfL8i6rbTT5aNHjy/8+ddA3/6kJWnGNydl/bfb
K/9z3hcz1ZlF6yUq1qHu53o32gIAUIl6RBxLRRccvi+/1iHk2FZeLp0OH70jjErMcvG1UJpQsC16
WHGP3lSkIOYVzR+IogWEo5M5yVA8lTF1UtH8QX1MC6+5i1MXLDp9eeeSgMOWve0NJVSwIiGmfBsi
rPJsnOM6ftbg1KWnMkM+/zTRxcGKQ1VWky5nUH9fmQyYM75qpxvqGb4lI0bRBoRl7cR78ZZiGA52
7GWq3sq0VDkFDNPCZaxXyNJTeaeXz0wMdbJjKyZ8yZUzOvFtpMK0+jxh1+8SuDgoY+6WczE7pvoe
6u5uy85KuiySMXgOXcVJqhpxsO1GD+sVs/uqcN/MwJjeLuYkS3g5Q0bFN714mVcbuREH08xlWpBL
ymrB1Z0LxsfwHXlGRJwZL8ykPp2uo6aMdaqWFBk5eruYnjqdWzaNeicPLyv9hpyIYXd75uUtSwIO
lN0bQuHNso8vYHGQp5nyiM24x7TF4zM+33fjwJL3z9o4820VXUXkMlFSAnXDMFxmO9c+yEWZshww
/HD2oU8+o24zOzMWk+vgO8KVV8f7gfpYeeLTX4+N3st34skz45PzqLvRyD1o2STlu6aiGb+gucIl
X0cJvh078aAL39FC0SdImpOZKEjKlZsE/ODmZoEx7OupZbXgkJeUnIuOrbaQx+tgZ29L1NbVugv1
qF9lsYgT+NNWXX9dvDzv02Uqp2u1c+i2aMmnpF5+3Lb3Zjpdar7gy9lcMxPSMMbGRktXfE5T4Ham
aPPGYKKenJzctV9voilgY9t15uzJpMEmTh7T09GepsD6tVtFWarHRqmTUyejXo5wMf6j0XVKN8oZ
GrWbOOl9+jLnoy/+eiCk5HHFrUVljvWYgIMKv2Z9OoW+zJk//iQtidbfnLTjhqb+k5F6I/3lP5et
mFendKPc9JkTjDiN2VMaAFq0gsQIQUEtE5H+h23h7mZFVZiSIuPy6P7A0i9vAUFFArbO/w14weby
bctSAZaVRgc75HrM2L533hgvh07yzMsxwpvEIWDxunXjatYDjdzmr/5+tlt3juymIPb0qViqsmpk
5Tb1u1ULvasNtcDkWtuUdS1m8Fwq9Y+gTseibFYXno0aU8AYuS1Zt22eTy8eUyIUnItJk3D5Y1as
W0dXQVWBSnMWBq/7bJRLd67sRozgspjVe9yi7WuH8dTYItvaf13wojHulkbUVYqizp10Hxz0/dY5
vmavoMZLVbznbV8zvq8VqyBZeO5U9Dlhppxr4zNv3bo5TjWHYmHbu7tVdOy2dPOq3lKmjifCcpy+
fNtin+6k/N4w7+X17tLgVbNcVeRTbIeATcGLpnrZcCRpF0+FhxwODwmNySAdB4wKWjffnUu7quO4
OZ95mRN53o2YaGrFQwdiRIrGHHW7H5gWnssUp2kiFgouJhdw7F2GzVu1a4Uvj/6Bpo6p58p12xYP
680jdwSx4YcVR35amMdx8Zy6ZtFEJ4wxWn+t5IX3SItBhQ7rq3bFp8yYPem90cNJXRwLOblFVTWV
yWSGRuzXup7Yd+5kj39/Bn0ZmnEN62HXzn2/7A9RWYxKN75Zt/jlmJF1EnfpyqL5X9MU6Nbdescu
1e1H1LTw8xX0M0osXj5X5TPnp0+ezpz+ReVaVk3rNn7V24VPNCEt9ebHk+bSFOhsyatT2xOi3iCj
pKwm/OOejaS+JoydIcpS2vGnXTv9R49KXs7n9XvonvZvGpN6mfvJEmHCdZoCmv1eNFzjDTLaDG5O
dQYZLffxjAnvf/AuqZfvN+wMO3aq8pK+7s6r1i4mAAAAANA4WlYLjsiI6lMNt27TWs35UyqjaqdU
fkFfhqpTnTn9JwElCiSFu4MPjPAbp0664e3Tb8u2b+qXbjx79mzjehUd9Sd/PI5ozqRpKra2ZeNP
NabQru5URBR9BZIKZTRVgSRlKYNLn7doCtzOFB2vMTqvRsz+bBppgMFD6PqXFRUVv7zUH4wPrHe6
QVH5DD89TY2Bw5qFlnNzdu7Ce+/9usXflakzQi0AAAAAaFALCjju3cu9fjWl2kI3NxeV0zHURK3i
1s9FZbFIzKXyQn5+Qdbtu8nX/zkT+Sf1VHPqxE/fHTbhwM+/U/VP+hVNuW+u+Gbh4mVzqSiK1MuF
c5f+zbtPU4CqjL3d25FoDlUfc33nbZoCxcXFUWcuEFpHVLV9mBr0IdGoSVM/oC9AHdJz2ob99UBd
KPse3UgDvNW7lzrFqO/suPGjSAM4uzrRF0hPu0VahhZyc1IWfjm7TvO/VNOJ14EAAAAAwCvUggYZ
PXn8dM2FvkPq3HyjHPXcOPpMDH2ZGylpVK3eonNH0rwM6Fv/R5rqYzKZo8eOGDc+sE4tz2s6ekTF
1LMB7w0jmjZk2KC4S1doChz9/QRN04MrlxOpO4dmdS7XROVsI3VF5TLWNl1oaul5ufmxMQJ3D1ei
Oe8GDiUNY23TlcFglJaW0hcbMmxgW90G3UhUROLQs1vStX+UFbiZcZu0AC3n5nzr7Z623a1JA1CH
Pf6j0ZWXdOKhTQcAAABAI2opAcezZ8/+iDxXbWH79hz6ls803nq7F/V3fM0ZZ6s5GfZHvTu6t1id
LXn9Brzj4+dpZmZKGiY97eb1azdoCrzxxht9+vYmmubSx6lNmzZPnjxRViAjPfOqMLkXv/bRE48d
OUloefR/hzSCd9yc6ZshHPv9pAbrkHosPSdVM7Cqo5OF+S1V4cI77g2azqNct27WtAGHOnO/ab0W
cnNSBni5k4Yx4hh+NGUsAQAAAIBXpaV0UaEep9+/X212ZEXzjVatWpF6oVakauAqi/0RGU1Ty4WX
LDp36u/pNuXjD/f/tuN/B36YOHlMw9MNyu+/hdEX6OVoz2LrEU1jMBgqezQc/T281uXZ2TmXYuNp
VyWNEcqos1lhwrXbtzQ2QRkVAzWk/f9LPAsVjaQMDPQdenQnDdbBnG4o7n9z6XpCNQ8t5+Zs3ab1
AO+GBhwAAAAA8Iq1lIDj9KnomgsHD63zzJSVDVFjYsuiouKLquoDLRzfqcfeX7bt/WXr8q/nfzA+
sGNHjfVaf/bs2fnoS/RlXPu+TRoH/TAcFOrGkJeU1Fz+p6pj1mPpKWv60UC23azat+fQl4k6q2L0
EPX16qWZs7BQFXA4OjnUO8qsjEsbuj189Jg0dy3n5rSzt9XT0yUAAAAAoFVaRMBRXCytmTJQ9eoO
HRrURuBNk/ZvO6senPJ0RDQB5YQJ1yd+MHPB3K8uC4REo9JTb6qcrKRHTzvSOBx6qmgy8PTp0+Tk
tJrLk6/foF+xR8/uGqmu18pB1QVJuqbi8NTXpWtnogkcYxUTpFt2sSCNv6PHj5t/wNFybk5rmy4E
AAAAALRNiwg4IiOinj55Wm1hPWaHrWmwGhuJu3SlsKCIAC0q3aAyjhVL1xdIComGXFejttPZkkca
B49n/sYbKr5fNaf1oVwVJtGv1blzJ9JoVI6Jm5KcVvPbVD/WNl2JJjCZDPoCnbto5v6smLsAABAA
SURBVFPWpX2k//hRCWnuWs7NaYOAAwAAAEALtYhBRk+ERlZbwmLr9ffUwEh4HgPeYW3YIZM+pCnz
/PnzkyfOfvBhAGkuzl08rk6x7Oyc+3mSf/+9n59fcP1q8sUY1V11/oyO/fty4twvZvQf0Jc0mMrH
uabcN3V125LG0bp1a55Fx9uZdIMCJNV4Hp55M+vhw0eEFq8x5+VRWUGVy+X/3Ehv4NyuFFPT9g2c
1uQlJkNFwKGppiJ6qu4WKuPQ1Ek1QS3n5iSKHjENmj8FAAAAAF6L5t+Cg/p7VyS6V22hl7dHAycf
LdemTZtBvgNUFquZsLQE5uZmvfj23oP6jR4zYtXaxb+G7PpgfKARx5B+reJi6cql6y/GCEiDCROu
0xdo1KfNpGzkVPoCydf/efbsWeUl16+/zlYnam782tVk0mBvmrYnGsLQYdIX4GpoXyoHZWjevVRa
zs1JMWtYB0YAAAAAeC2af8Bx6sTZmgv9hnoTDRmixqbE4rxaOyO0KKbcN6d8/OGB33aqfL76/Pnz
lcs3UMkUaYDs7JwHD4rpy/AsGjvgUPE0m3oeXm3my+vXVN8nmhpRoladLFT3rEm6/g9pMJaexiav
YbRR0RJNI2kmKRtBk7RgLefmbNWqlU7bZtsSBwAAAKAZa+YBh7ykpOa4+l2sOtt211jz467WXWxs
VQ8lcDL8LIGyZ+DfbVrZQ9UAnPIS+RdzV9y9e4/Ul+j2XZVl3jQ1Jo3pTRPVDQfuiLIr//OuSMUp
s9h6jdethpT1rFE5Zuddkeprq5Ku3isKC/T19YmGaGp8By3Vcm5OAwM2AQAAAAAt1MwDjgt/xtUc
IGOwn8aab1RscIjqDZ7/M/ZRC5hFUh3Uo9Gv135pqqrXwIMHxWtWbiL1RT8wSjmqNkYak54alT2Z
VFb1nyoOm8Vq9KkrVe6iWI1rq5LuqxqrQo/ViFXuFqXl3JwsNosAAAAAgBZq5gFHZET1dhOt27T2
8VM9akadeA3yYDJVjALw+FFJ9JkLBMq0a2ew+tslOm1VXLSU5NSzp8+TeimWSlWWUTmkQgPpqrF9
adX6WHGxim41urqN3vBBV1Xuo5FZgVivqruHBvuVUL89SAuGmxMAAAAAmrjmHHD8m3f/7yvXqi10
79dHX1/DzY+pDbr3c1VZLPJUFIEXulpbTpw8VmWxH7fvlcvlpO6KH6gRcDRyNYatxnNgadUgprDw
AX35V1D1UvmQ/Pnz5/KShk6J2qrVK/rlo3LUBvW18C4qLenmbEUAAAAAQAs154DjZPiZmgt9/bxI
I/AbprqXStK1f+7dyyXwwvtjR3Yw59KXuX9fcviQWrPSVqNWF5VGblGvp6e6c4S0+L8uKup0YlJn
mw2kp8boGA+KZQRaEtycAAAAAND0tSHN16mTtQQcB/cfOXTgCNG058/VKnbieOS0oAkEXpgy/cOV
S9fTl/nt4LF33xta1+4kKpvTE41O5FErXZYaLThk/wUxKqd9Ia9kIg9dljo9a2Tt23MItBi4OQEA
AACg6Wu2AceVy4l5ufk1l19LTCavT0T4mSkff6jBNvParv+Avvssf7udKaIpQ1VXjv5+YtyE90hd
PHmqujdBG0bj3v86OkyVZUordcBRpwfEKxgGQodZt8OGlgA3JwBAk5Mfs2TshovEZenBLz0bd144
eFVKbh2c9tlPGeZjflw3zaEZTuklTdg+5ZPTEn7Qvu98uXUabj4n6tOxW65yPL8NnuP8Ku92rf5E
XtdFe92abU371MmmOC1rUVHxpdjLBF5o1arV+ImjVBY78tvxksd161evzvgXjx83tK++qu2rbtVf
eb4Gtr7qB+DyRj5myiO1DhvzaLYsuDkBAJqPkrtHpg0f0HfqxgTVA5YBtATSuM3v9h0+aFakuNH/
loFG1zwDjuJiaex5AWmSTkdgqNEq+nu5dbbk0ZehgqHjoadIXRgY6Kss87iRJ+59/PCRyjKVj5PN
Zqsc3fDRo0Z/Ol3ySPWvdsN2qi8vNCe4OQEAAKCBmGaugePenehnw65T8w2AumieAUfUHxfkTbWV
8sXYeI1MZNhsqNmI4+C+I6WlpURt6syV86iRA45HalTGKh/nG2+8wVb18FmdViENpM5Dcj3Mo9nC
4OYEAACABmKaOQUGTRjr1wWNLaHxNM8xOCKbcCuJ58+fR56Kfn/sSAIv9Pdy2x38S3Z2Dk2ZoqLi
E2F/jAwYQtSjTguOR48bO+BQvf12VZ82U/+kHx710SuoQ6o6bCOOIYGWBzcnAIB2KL4bHxEWFpOW
kpxZwDTpzndw9PD09+pRPuSBNGnXjI/D7yh+zAv/5IPwinVMhv3w/VwnmlqnNOPC6SMRcYnCtFy5
YSd7W2evYYF+PSoPoyC5sH78oljiPm/XfPOUw78euZB0QyRjsE3svN+fO92LV+PvMklS1JHQGGqD
N8RyIytbRycXTz93N2sjQuvFXmbvmt8x8UBIWFxqhqiQ7TVv10p3DiHynOuRhyOjE5JSMgqZXBs7
vqvvaB9P6xrnVZIbHxoSFpOUkpwtZZpb8R08/fx9PTpWKidNXP/ZZ6EF3WevW+WUfWR/ZKww9Y6E
2cnFc2zQ+76KDcrFCdEH94RFC7NlTMNOLv6z5gxzNlM9UBS1ZdGF6CMRgpTk1JuSUgbH3Mq+5t4p
peK4sL2Ho+OFmQVyhpEVlQsEBboaMatsJzbyQlxicqZIVCgjhMEx4dm7TQwKcLOotKX/hpBY7S+N
od1g+TZPHwyNocpI2eZ2fBf/D/15cd9M3ZnWadS6XXNsKxeu38enbAwOSVLMkdCoeGHaTbHc1MrB
ztU9cJS7nXFt11OeG//br0cikhIz8pg8G2dX38BxXnZVBpgoSDl2aG+oMEWUJ5OXXRYLG0cvr0A/
JyWjfuRGzv3sW0HZFGzCHWM8d5QvZZQf5H/FVH0iLwe82Po+My7k4ClhSnKejOvz/d4Zjvrq3HLl
h0EGrNm2zKPSZSzJDft85vdCo2rfUHn+9cgD4ZHUt0xMTK1snP0CxnrIgqetOSfnL937ladZtXNU
XBPqkBKpQ6JuV777tPnj3dS6XbVSMww4sm7fTf0no9rCUe+PCPrkI9L4Vq/YePaP8/RlToX/gYCj
slatWk2cPGb1yo30xX75+Xf/4b5qDmSob6A6Gi559PoDjmpBjMrDbuxjJmoMTaJOeATND25OAICm
T54Vs3buhnNixc9U1c5UXnAjJpp6hZ2dvGmFv5U+9QjdJXCcLDI0+oaU0cnds6JOzuxIVznPvx68
fM0hYVkNkG1oypbdEQqoV8gBl8/WzvavGh/Ic+K2zhVczCilog2qZK4072rolhk5pdvX+PL+q15K
E/evWbIzqWyLLCMuS5qRdI56HY4ctmb1XA8j1aeZI9g6a8tFkeIcuTxLtj6DWiaK2LxgdWxu2akb
cU3kkrTLp6hXyJFR81bNcXo5vZY0KWzlot2XJWX75piw5dk3YqjX6YMu41etCLCr8p+RUqkwZMme
WOpaUQfJIoV3BOHfClMl381zTN6ygDp+pqEphyWTFN6J2fdFTsH3W6c46tMfdszWhZvDM8qaJFPr
8ozYTLlEeDo4x9TRpaPVf9dHlnF4w4yopALFxTFkiAsLMgQ/fX5X8sO6WS+ruMXZYTt2hIhNOvGM
uFYsqSQvV5J3M+boUoEw4Lvls5yqXUM1Nkh9KDtWLDiQVkoMu7u78dhEnHz661nCvvY1J19v6MdX
RUlu7JY1K0MzFReFyTLlsiQZwnPU63DIsMXLZ3mbVrkvpXfDVi+4mMzs7mLjaW0pTk44d3jLuQtJ
X28NelFdL4hdv3hpaDZ1D5ja8515RkSaJ0oXhGwp5Dk5+FvUepOzrPwChjGjwmOyCcfBx9uy7Iow
OPZl/WhK1L+AFUcYuX7JOUFe2edrzjVjMet2y6lFnhW1krr/JYTFcxgw2ITaaezOFfECJ06tHRik
eZGrF1QcUvntKghfOqvg663z3cxIs9QMA47w45E1Fw4e5k1eCR8/T5UBh0h0LyXpHzuHbgRe8Bzo
vnf3IfpGHPn5BZERUUP8BxE1GKjRD18iKSSNSZJfoLKMgaFBlX+qqkP++6+ENLL8+yp2YYAxDlok
3JwAAE1dya0jqzefEzO6j5ozd5K7VdlvRCpxCF6+IUSwe2Oow6YPuzCNe/hPMpILo28kGzmOGj/L
SeUDoYLYHVsU6QbX5bMVs/3LJpKQ5yTsXb3hkFCwdf1pu+8CrCr96i3NiI3neS49ONmzrB2BJCFk
yef7bghCjgjd5rpW7EtyYfdaqnrMdZm5eLK/U3kNVppybMfKDbHh63c52893UzXjQ2mGIN7KZ+nB
8Z4vWivI08OWrKfSDerc5y2b7lr2rF6acWzHkg2xNw5v3srfVPFUvDh172pFVdPIZfyyxcMcy9oI
SBLC1i7ffVmwb+1Om+3ze1S+IndiYk29Zv8030txjiV3I1ev+DYq7adFC1iE5bb4+1llXS2o2uba
uVvOZUQfjBnm6GdKlH86YcvL0g2ey8z5Qf5OLx/+S8XpsqpjUhRejiK9p69a+GEPRS5TTNWZqf1m
h+2J9bd/kRPpm/uvDJ5obfrf0ZbkJh7esWSnMGxnjP8P/rw6blCa8OtGKt1gO8z8blFg+XQhJbnR
61d8fSqv2nk0/OOrTBy1ey2VbjDNfeZ/OcuvrEVDyd3oLRuoheHrd1hZf1kllZCmXUznzwyeF1ge
q1V8ItEbdzjZlTfhSY85GJFNuNXnDZFm3ZJylEV4bCvvgGnsu7Ex2VIL94nTa53eRY1P5MURnku2
GfPdqomuL6KZ4tStdbnlVKM+lx27qXSj0+B56+a7v2iZFbbk891XpdTZ1CgvTaIOKWDNqmkeikNS
RJAL14RnxO496+/8oW2zbMXR3MbgePLkSc3+KbbdrDp37kReibfe7tW+PUdlsYiTGGq0ijfeeOPD
iaongt2/97dnz54RNXS25KkcE/GOKJs0pjt3VG/fouqd2cmiI3350tLS3Nx/SaN5+PCRyjFieKoO
Epol3JwAAE2cOCbkSHIpy2XKwunuL0MHppnrtPljujPJjYjolOK6bzQ/NZp69ksMfeYE+b+YJpNp
5jRx/vheTFKaHBWdVXUqFqbNtLVBL3MHjpPPRD8TQvJShHkVT5eLb0Xujs4l5gGLZwc6vXw+z7Yb
OWWWlyGRCMIEuaqPiukwbeUUz//6YshFcTE35IRhP2ZuRbqh2KbVyKC51PNtUhgfkVQekEvTY2JF
1Dv8afMrqpplB+k/d44Li/rLLS46Jb/qjqzeXVaeblB0OnpOHtZd8US+kDtizqwXA0kwLdzHjrBR
PORPyKaJ4aldhyWXUtdn5sp5gU6V+4awuZVzijKmg+dU1KUp+tR+AxRXOz0h47+LzeZVW0vH1HHU
lIn2jNL0mERx9Uf5qjZYEB8ac4eQ7uMmv/yUqQ16Bo0fUK1ao5GP7yUqlDmraAnSaURQRbqgiQWp
AAAQAElEQVRByq7z9KBAK0XNPDour+qZMLpPGv9foyGqZND7vdmkICYsOl1RUF58V0LdBma23KoX
lG3RhduwJyBqfCLlWH3nz5vm+l/DkzrfcqrIRbFHYmSE4zYtyP1lFsN28J01zkbJGqy+c+bN8qg4
JOoXwsQPFbsWCTKb65QxzS3giLkQJ5M+rLbQZ/AA8qpQlWrfIV4qi0WdOS8vwTREVQz0HWBq2p6+
TG7u/bOnVTSQKaenp2tlbUlf5u7dHNKYsu/coy/QsWOHanFYL0cHospdVZttiNuZIpVlevWyJ9Dy
4OYEAGjaClLOCgsIw8rdodojaCbXxor6c0OcKZLUeQx+aVZCClVr5zp52htV3Sbf055BJReJyYVV
Nmrt6shlViloZUKVk+ZXFJOLhdEZ1AZtnasPjcHi8TsySKkoOVv17LXWTs6V91JSkCHMpGq/dl4u
VVsusO38+KZU9kBVRPPLdp6cRNW/WXwvx6pdcqizcVZcotTEnCo77+TkVHn0ECbbpKzmbO7obl7p
6JkcMyOqxiiXFCi/vtR5J91R7NrXjafyqbmhnYdl5T8QmRwTrqJ9gkwqrbqH4tyMuLjoY2EHd/y8
dfOurTtDYnNKibwwI19etw3mZ8YLCwmx8XTtWOXgjG09+YbVTkMDH99L0sz4dCrfMHfzsqyyOX1L
T29LRUsdYWqVzIhpWe0ImWYOvnwWkWfGJimiELaZrRWblAp3rVwfEp2Qq7lpkNX+RNg2bvaVW/HU
+ZZTRS5OiKP+HjLiu1cdeYTJc3XtXusa1CHxqzQsYnLNqT2XFudKm+icHA3V3LqonI6IrrakdZvW
3j79yCs0eIj3gZ9/py/z+FFJdFSsr5/qKKTlKGvEMXrDt9voi+37328DffurbJ1B6cV3SE+7RVOg
UStjRNGCQ8X2e/KrV8ac3u5Jndrz589p1roryn7r7V6kcdzJUt3qhP92TwItD25OAIAmrUQmzlGM
inB1w0yfDbWWkNWjPiOXyhTVL2PLao/EiQ6La2FEhHlSSZUxGlgcw6q9LZhMHYaiYTypmOBQmnNL
UWUVR3/hG13rHqX5MpWHyWIbMqvsRSbJL6VqoVwLVrXwgGnchUpCcqUFZecul4oVR8sxM6ne3JpZ
Vl+VyCRVKpsMNrfqMJxMJpupGCqCp191MbtsqAV5qWLIhtpHspRLy3pGcyw6qjFDKovLYVRbotgv
qTxLZEUHnNxa9yUvrdsG5QViRe8GI271fhwsrhkVbP3Xp1sjH99/Byovu+BsE55xtduLyoxMWCRT
JpHJK19SRcBU8wipCCZbUvbJEjP3idMTMjbE3jy17+tT+wjbvJeLk6e3p5tLF06DJqZV5xMpP3Cj
qpewrrecSnKJuJD6dDnWJjUumTmn1r4u1Q+JMHWMFAcvr8P0lNqlWQUc/+bdj49LqLbQzd1VX/+V
9sruYM7t0cvu+tUU+mKREVEIOKqhLsj+vb/l5t6nKZOdnfPnuYsDPN2IKo58hyO/hdEUKJAUyqQP
WexGmVTy6dOn97LF9GVqPm3W09O1tumSlnqTZq07jZnL3L2rYuPm5mbqdMKC5gc3JwBAU1dWhevk
7lPriKFMTkc7zivoca/eLtg2Pn62tVXHGFy+peohCZi170V11Zr5X8kGXIvXP3CBJG6fIt2gLuM4
Xzf7jjwzc64ZVWmtmImDNPaT+QZ+fC8wNXgpK06ZaTVy/i4H9+izSSlZSfExmVejsq9GhW+1f3fT
dxPsXkGNkKl0iVxTJ1uRFKpdvlkOs0GrWQUcf0T+WfPp4iDf/uSV8/EdoDLguCpMvncvt0MHUwIv
tG7Teuz4975fv4O+2M+7f1Un4OC/pfqB8/VrKa7vvE0aQUpSqsoyTr1redbdy9GBvg6pzpbr7Uay
io334qMLQMuFmxMAoOnSoR4yK/pJcF0Cpo001VSlhslRPHmW5WdST/ir9P4okYmzChSTTXBZpC7K
N1jAtvSdpGLOkTrQYXHMWCRDJsmSyatOfSrPv6UYj4LaKbts51xDBsmT5ORJSdX6uTxPpGiZYMQz
bqTqILVrE8Wus+5KS2zZDWpNQMq6IwlyCaPX9DlzR1bqslEik+TLCKn7jOnUQ37qckgKxBI5qXIF
ZOKcKkPma/jjq9hvnihfSswqfyBy6jOizsSIa1TlWknzxNKaR1iouA95/92HbGtXf+pFyvouCaIP
7th3LvnoxlD37R92eeWVffVvOWZ5aiev3s5KJi2u3NSCyeZRn2/5BrtUfqojl2RLah1ktOVpVmNw
nDh+utoSQ0ODRqq+0vMc6MFkqv4GRYT/QaCqIUMHGhurmF8q6/adizECokr5A2f6MoK4v0njiLt0
hb5AB3NurU+bVVbSbqSkFTTO/C+PH5UIE5Loy/TEGActGG5OAIAmjGXlYsMgpYmnYkWqBhNlMhm1
tK6vDdush51ipICE6OQqFV3FWAzJVL2ro521SZ0qjWwLJzsutUFBpFD1ZHNqM7Ljm1PnnhKVIKoy
xp00JUKoGAHBukfZUBpMjr0DtXOZMCoxp8rJU2eTqBhqxMaK22gBh70NT7HryFhRw9tXyKWSUkVd
V79Klxy5KClW9XBVtWGbO1pTt0RadNzdKgeXnxotrPKfdQ1/fMbmjvZUMJEdG5VZpUVCcWb0WcWg
Krxq7UHkmbFVj1CekxSpmMDYxM7asJZPTsfIyiNg2od8huIjzqSdia2sB4pa34k6Uf+WY7CNWYq8
Jquw8qWQi9Piq3ymTK61JfV4vEAYU3V0UrkoLu4GAYXmE3BcS0wWi6vPY+Qz2PONN17DOerqtvUY
0EdlsdMR0fTtC1qg1m1afzBB9XQqe3cfImpQOfzKxZh40jgEggT6At6Daj82Z1cnw6pzx9ay8cbJ
ZeIFCfST1FA3tnt/1Tc2NFe4OQEAmjAmzyPAl0dKkw9tPHC9Wl1Okh4TFpFaUXHSYXE4FVUp1dU5
Yxt/P0tCCk/v2Bf7soZWfCts876rcsJy8fW1rmMioG8bOI7Poja4fkdkVtX9l+TGR0TGZtWjjsnk
evg7c6hz/3Xr4RenSdUNL+zbqpjl1Nx3FL/8mRLb2sufqu1KhcGbY15GIfKsqOAdAqqW3H2Er2Oj
9WJgW/sGurOIPC141b7YKlPPSMXpdR0Os+ITjA/9b2YcSULYyoW7b9Svgq5j6jbChXrAeGPPjuAL
uS/nuwlbv/tctTtJwx+fqfMIF6q6fid09964l4lJQeKBXUcyCOG4BHpUHfSUlF7ds2Nv3IsjzE8N
W7/vspQw+NR9qEhCpElRR86mSqqEXAUZCdmlZaNg0DRuYBqbKsbdLGuppFlq33JsK74N9aHeDD0U
mVRxENKkyLULd12tNoypta+/PYNIYreuj8yo+PQVt/rGPWkEyjSfLioRJ2qZeNV3qDd5TQYP8VI5
38f9+xLqOX+fvr0JVDLUf9AvP/+en08XDGekZ16JT3zb2ZHQ8h/uu/9/h4uLlf6u+jfv/u1bos5d
eESjqM3eTM+kKcDUYQaOHlbrWwwGI3D08F0/7qdZPe7S340xgIvgLxWtToa/O1hPT5dAS4WbEwCg
STPuMW3x+IzP9904sOT9szbOfFvF1JhymSgp4XJGIcNltnPFuAlGdt4ORlGxV7csmBLDd7Q2YjI7
Oo/wrHXkDsVEJKMmB8StCMmIXjoxtRe1TaZMlJxwQ1xKOPxpczx5de5tweT5Bc0VLvk6SvDt2IkH
XfiOFopOJdKczERBUq7cJOAHNzeLOjejYJq5TAtySVktuLpzwXjqpHhGRJwZL8yk6pBdR00Z6/Tf
xKK+c8bHztp9NWbLlLGRzvyObGleiiDpjmKK2fGzRjRmFwYdU885QfHpG85lhC8dG87iOTg7WbKL
76YIhCLu+O3BAVZ1uJJsu9HDesXsvircNzMwpreLOckSXs6QEY5NL17m1Xo14uB4TFk2Lm/BgbSQ
RdMiedSHIkuJSSsght3tDW8kF1Yax0HDHx/HdfyswalLT2WGfP5poouDFYcK45Ko25UQkwFzxjsb
Vztvy16czEOfTwuz4jsay1IEaYraAtdt4WLf8vtQKhbsXb5lG9u8t4sDz1hxVCnCtDtUPYDnOXGc
LV3AoZgV6NDN5OgvJt7t62LJ1Wdx7N39vbtooMOH2rccxyVgrL3gp2Thto8/COaYsOV5BdSRcxx6
cZOuVh7WT79L4OKglFlbLsbsmOof0t3Fkp2VdFkkY/AcOomT7lAfVcsbdKOaZhJwPHr0+PyfsdUW
dutu3blzJ/Ka8J16tm/PoSIM+mKnI6IRcFRDVaLe/yBg25Zd9MX2/3xYZcCh01ZnZOCQff/7jabM
X5cuazzgiPtLxUNsKsShGft2ZIDfwf1HHj58pKzAlcvCp0+ftm7dmmgUfcefNm3ajB4zkkDLhpsT
AKApYzsEbAo2P7I7JCwm7eKp8ie6DCMr2wGjxviPcue+KMZxmbJwumzjTuEdYewdIbXARO7ipiTg
UOQms7au5u3cdzAi6WpM9lXFIlYn92HTgsbUI4lQoKr6K9dxXUP27o++LIi9U/4Lnm3S3cXT32+Y
v1P9KpVUxXvednb41t0hF5OF55IVixhcG59xU6aNtK3cJZht7b8q2Gjv5kORgheXiGnSa8T7s6Z7
WTXyIJRMM/eFwSaOO/YdjErKFSWdEyVRu+7u4jPNz4Vbx5yIOot1wSZ7d/waKci8HEU9VGN1Hxw0
7UMH8eYF9Qs4qNjLMWj5LvvTew9HxQuFF0WEZe/52fQAbsw3XyQXsjmVRlrR8Mdn5DZ/9ffWu4IP
CG4IYssH+jKycgsMGh/oWmMoGbZl4NrZ/qH7gg8LL2YQFtemr4fv2HFeLydM5fAD5s42iRUkJcac
vqxo+MAy4tn09fOdOEnVh6vfxX9+kHjVjvCMiruCwTf1dO+ikREt1L3l9LuM/W41e/2O4KhMmSSv
QPGZjp812SZj9YKrVectYFp4LdtrEnkgPPJCwo2YPGprvccFTfOWB09LusNkYRSOVvLCe0T7nQz7
o+b0onPmfjwiwI+8Pv/bdZC+ak3KemQcO7FPX7+p3Ip37mSPf38GfZlzF4+TRlbyuGT0u5OLilR0
If1hx1qHnt3pyzx48OC9EZPlJUrby3XoYLrv1x2arY9NGj8782aWsnepff0a8lP7N41ptvDj9r2/
/nKMpsDCxbN9NPqcPPaCYOmib2gKUKHM51/MJGrbvmXP778pvVXeGz18xuxJRBPiLl1ZNP9rZe92
tbbctXcT0YSnT55693uXpgD1XTY0akeahsa7/s3g5qTikiULlW7Qxrbrj3s2EgAAgBau5NbBTz77
Kdlk2Hffz3XVQG1FcmH9+EWxxGX2ro1eXAKaRF3bKYtipfygXd/58ho6iq12ayZjcESeqt4/hQoO
vAa5k9fKZ7CnyjJUlel0RDSBqnTa6rw/LkBlsZ//96vKMgYGBlTlh6bAvXu5kSejiOb8ee4iTbpB
OwWX5QAAEABJREFU8RrkQZ9uUEa9P4J6KE1TYM+uX6jn5ERzqA3SvNuqVaux4wMJAG5OAACA5kia
X20CD2lK6O6DyYTwXHztNfIsVi5OzpYpRq41QSuDBimRSqo+BZbnxAXviC0gLGc/fgtPN0jz6KJC
VVCTrv1TbaG7Rx+aLgCvRgdzbk9H+2uJyfTFwkNPBY72J1DVyHf9fj0QQt+I40p8YlrqTepxK6E1
cfL7F/786/6/+coK7Nv766DBAxgMBmmwZ8+e/S/4AE0BAwP9aUETiCpGHMPJH4/7cdteZQXycvNP
hv3hP3Iw0YSoMxfoQ5kPxgeamWFKY1DAzQkAANDsFMSv//RrAbO7i4OdGUOakydKT1KMtMK0mbr4
fbuGVqrkoguRYYKk+IhMQszdvCwRcDSEPD1kwSdHxVy+s1NHDikQZ2WmCLMLCDH1Cprlhb+ImkUL
DiogqLnQZ/AA0gSocxgi0b3UG+kEqtJpq/OeGp3qf96juhEHFXWt/GYhTQGqPrZ/72GiCUd/P0F9
oDQFln09X+U8uOXeHzuyrxvd+Cz/230oL/c+aTCZ9OHuH+lCGUe+w+Rp4wjAC7g5AQAAmhcGz8Wp
lzVLmp4Qdvj0aUGm1NjJZ1zQt3uXj3VoeBwhy4j4NSRUIOY4DFvx5TQn5BsNY9zD2cWGy8xLPBsZ
EhqbmMPkeQ2buWLd9sXu3BbffIM0gxYc1APzUyfOVltoaGjg7OpEmoABXu6bvwtWOadyxMko2+7W
BKoaGaBoxCGVymjKXIqNV2calO52NjNnT962ZbeyAlTAYWnJG+DdoG5NwoTrO7b+j6bAhxNHvfV2
L6K2L5bMmTZxbs35j8sVFhR9uWD1th/XUmEQqa+nT58uXrgqJydXWQEDA/0lK+YRgKpwcwIAADQj
bKuRczY11oDdRp5rD6ruug/qYZo5TVvrNI1A7bS+BcdfFy/X7MXgO8TrjTeaxKnp6rbt79VXZbGo
M+flJSUEqtLT033v/eEqi+1VoxEHJXC0f193Z5oCa1ZtTk+7SepLJMpesvAbKnFTVsDOodvEyWNI
Xejr63+9dlHrNkoHQL2Zcevr5etJA6xfs+2qkK4X1VerF6jZ5ARaFNycAAAAANDUaH3AUesInZod
wL+BfP1U55Uy6cPz5/4iUAOVSrDZLPoy589dvHMnm6jhy6WfdbHqrOzd0tLST2ctOXc2htQdFbR9
8vEXD2UPlRUwNW2/YvUX9cjdrKy7zJ0fRFPgYuzlLxesoh6Ykzp6+PDRyuXrT5+iG2D14xkT+E49
CUBtcHMCAAAAQJOiNdPEinPy1q6uZa7HWp/v9eLb17oRI47R8pXzSSMoLpYqm8Xw+XOicpxRSvv2
HPNOZjWX29nbqjMmpfpCQyL+PBer7N2Sx/J/VA0IouzyvuTm7qrBYVP37j6kcqCNDh1M3zRtr+zd
Qb4D/IYOLP+ZyiCWfbnm7yvXaLbmM9jr088/bqurVtN6uVy+c9veY0dO0pSx7Wa1Zv1SI44hqa8L
5/9a/dVGmr5O1MaXfDXX6S11+78kX/9n1VffKetfQKGyGKruOoR2AhrKvv/9lvD31Vrfuped+2+e
0lEY3jRp38G89mGQJkwaw3fqUW1hyeOSL+atqLX8gwdSmkEoqc+Ruv61vtWnr/PoMSNqLt/w7ba7
tUVmKr/L9j26tVHSomHBotkdzDU8IRqV631XY3rsl+p9/Sur/N1RpsnenBdj43//NbTWt4qKim/f
EilbUVe3rU03FUMXD/bzalJJOgAAAAAQLRqD43FJCX1b5cqUlTTlvkkax9MnT9U/vFrdvy+hXjWX
6+rqEo26ly1u4KGqXL2zpQXRnIBRQw8fCn306DFNmXv3cqmXsnd7OTq8/FmPpfftxq/WfL0p6swF
ZeWp58Z/XYz3HOjuM9izm/KxUTIzRRHhZ6jtFEgKiXIurk4rv1nI1GnQmD8e/fqYbP9mwWcriotr
n1aGOobPZy/r0bP7oMGenl5u1GnWWoyKCc5Fx56JPC9MuPacqq8rodOWuWrN4redHYkqoqy79bud
qLq3sup3UW0P/J8+e1a/HT1+pPRXR6dO5rUuT0+9mZZan85KVM2cKD0Muhu4fqht1vu7THP9K6v8
3VGmyd6c1H7rd30eqXFh1c9rAAAAAOCVaQ7TxELzpq+v/+57Q3/Zd4RoSOvWrZd89Tn1OJ1m5pQH
D4pDQyKoF1UHNu9kxmaz9PVZLDZLJntYXCyVSR9Sj5fpp64sN9R/0OdfzCSaQEUtW4O/XfDpslzl
k1Ncv3aDelFP9flOPQwM9Fn6LAN9dqs3Wj14IJUWy4ofSJOTb5Q8VjHkbbt2+uu+X6Fy8l2Al3Bz
AgAAAEBTgIADtMDosSOO/n7ikUafgU+a+kFvZ/7GDTtoWqqTsl4Aag7wUQ2P12FK0AR3D1eiOTye
+Z79P1BZz5HD4fRT8wgTrpO6o6KfIf6DPpoy1tDQgADUBW5OAAAAAHjttH6QUWgJ9PX1h787mGha
j152e/ZtWbh49psm7YnmUA+ZP/l06p79WzWbbpTTY+lNDRq/79B2z4ENmtG2pj59e+/Zv+WzedNR
gYT6wc0JAAAAAK8XAg7QDqPHjGTqMImmtWrVysfP68Cv26knw7q6bUnDMBiM0WNGHPw9+N33htJM
n9lwptw3l341L/h/G7vb2ZAG69yFt2X7mm/WLeFZdCQADYObEwAAAABeF62ZRQWgsT169DhekBB3
8Yog7m/6cUOr0dfXd3blu/Z52+Wdt/T12eTVyryZdenSFcGly8lJqc+ePVN/Rdvu1q593urzztu2
ygdSBWgI3JwAAAAA8Coh4ACoRUpy6t+Xr97/N7+o8EFR0YOCgsLCgqKiomIDA31DIwMjjmE7AwOD
dvpvmrR35Dv0dLQnTcCDBw8uxsRn3hQVUkdc+KC4WJafLyksLHr+nBgZGrQzbGdIHbWhPvW/1MNw
N3eXhkxbC1AnuDkBAAAA4BVAwAEAAAAAAAAAWg9jcAAAAAAAAACA1kPAAQAAAADQbEgT108d0Ddw
xm935eSVy49bOWz4AJ+vonMIAMCrh4ADAAAAAEDb5MQs8Bk+YNj62HwCAADlEHAAAAAAAAAAgNZD
wAEAAAAAAAAAWq8NAQAAAAAArSEX/bZ4wpa0sp9jl/rHVizmuH29d76b8X/lpFlxkbvDI4WpdySl
LK6N87gpc0fasqtvTZpx4XRYRFxicuYdCbMT38HRxcXXz93OmElUHkd+avSBkLALSTfExNTKxnlE
wFjXmqWkoguxkRcU2xeJCmWEMDgmPHu3iUEBbhYvjiU/Ye20FafF5mN+XDfNoeoBFl/fOHFJuNg8
4Id1s5zYBACAVuulCz8nAAAAAACgHVo/Ja1bt5Fn/yN+TEx6j/Ds09PWzt7W8Z3eb/Xs2K6NXHzp
9Ol/inWZD2J/Ong6Ne+pbnv2U9mDovzbl/5MZL7dr5fRf9FF8a2w5Qu+3CNIE+U/aG1gyn52LzMz
7Yog4lwOz7W3pWFrmoOQZ8WsnbXigCD7EcfW7R3bN1vlxx8PPXPr6VOx6D4x6zeiv6V++S4y9y9f
c/j6M12OQTsOi0keP5AUF4hunAsXSnu6OJvpKsro6XMkwohron+f9vD0KF9UQSLYt/W46Kn9yDkT
HDl4MgsAquD3BAAAAACANuE4eE0zZmacFV5m2vhPmlK51cZLd2JiTd2Dti32tVMEDdKU3zYs2SK8
cfjXeO8vPc3Ki0gT92z4PqaQxX934fwX7SmK70Zv/ubrU7EbN/ewWuPL01FyBCW50Tt2nBMT08Hz
Ns1355YVkyaFLPl831UpIZVbWuib+68Mnmhtyq60buLhHUt2CsN2xvj/4F+2C7aVn2evw7uvxkQm
5ji9ODxFyfhQYQFh9B7sovRIAAAqwRgcAAAAAADNDu/dZRXpBoVt5zfe14oQSWZilrR8kTwrdm9E
NuG4LVw84b/eIvodPecEBfCITBAVK1I6z6xcFHskRkatOyuoIt1Q7MNh2KxxljXKsnmV0w2Kjqnj
qCkT7Rml6TGJ4opdMC1c/F1YRJoQFvff7LbUXsKE1F6cfF07qu4wAwCAFhwAAAAAAM1PJ1cnnn6l
f+sbWZmxSIZMIpWVNbGQixNiUqSE5e5qZ1Z1Tf2OdtaGIaLslCwZsa41WKDWjRMRYsR3t6vSeITJ
c3XvujPzZs01inMzkjNFOXlicYFEXkqILCOnlMgLM/LlxKJ8F6aOI1xMY6KvhkaJvCdYlbc6iYi6
ISemHr7OZgQAQB0IOAAAAAAAmhkGm2tULZxgshmElMorGkjIJaI8KmkojdkQ0HdDrVuQFsvkxKi2
hEMuERdS63KsTaoN+8nkmHDZpGrAIc04tmPJhtjc2rYjVYQdFTj2vp5W0YcyYsPSA+Y6sUl+UuTZ
bEIsPQfbYHBRAFATAg4AAAAAgBanPLlgWLn5OtWWYjCNrBwMlXYMKU9JpEQlSdw+RbrBtvEZ5+tm
35FnZs41YzNJbuTcz74VvNhOOX1LXz+HI1uSYkOTJjq5ygXRsRLCsPf0tUa+AQDqQsABAAAAANDS
MNk8EwbJY1u4T5zjyqnTqop1DQnJk+TkSUmXyuvKJXniKoOMFqScFeQSRq/pc+aOrDSORolMki8j
xLDaZnkevs57ki4KIuPTTaShCTLC6jsCw4sCQB1gkFEAAAAAAG3DLGuCIX/Z5aTO63MdnHhUAkGl
CVl13QSTa21pSq0rjEnJr7xcLoqLqdo/RS6VlCoCEX0Ws0q5pFhRbRs2c/B3NyFS4cEd+44klxIO
39fFlAAAqA0BBwAAAACAtmEactiESO9m5KvRUaTWDVi7jfUypNKErZsjM4qrvCXPT408FlNtYWVs
a19/ewaRxG5d/3JdufjCvrV7MqsWZHE4LEJk8aHRKS+2JkkIW7lw943aQxUjuxFunQi5IxDmEtLJ
29exYhBTaeJvm5cs/Gbr2bv1zHMAoGVAFxUAAAAAAG2jb+npYR5+OPvQJ58lujjYmbGYXAffEa51
6dBh6jlnTmLWN+GC3VP9w3u5862MmYpeJulJ8cJsGcftaw93K6V77xK4OChj7pZzMTum+h7q7m7L
zkq6LJIxeA5dxUmVGnGw7UYP6xWz+6pw38zAmN4u5iRLeDlDRjg2vXiZV2trxMG29vLnh28TlhJi
6etn+6Kzi0wsiLkoKDU1GzbRG1PGAoBSCDgAAAAAALQO23HcnM/yN38flX0jJvoGtYBTYOftWrcR
K4yd5m5d53jg14MRgqtRp6+WLWNwLR0Hv+s5wt/ZmG5VpoXXwuCOjgdCIi8k3IgREKZJ73Gzp/mR
g7OSblZqZcG29l8XbLJ3x6+RgszLUZmEsLoPDpr2oYN484JaAw6iY+LoYkmEaQy+rxsPUQYA1E0r
eeE9AgAAAAAA8NqV3Dr4yYKfkpl9V3y/yhsDcABA3WAMDgAAAAAAaBLEgvCw5FLC8wzE8KIAUHfa
3UXlYsBhjB8AABAASURBVIxgycJviJYbPMRrwZezCUBL9fGkuWmpN0mj2f3z5i5WnUl9JV//Z9b0
L0ij6cW337RV63+PAQAANEjxrcjQ6ERhQqwgW0ZYvT/0tdMnAAB1hTE4AAAAAADgdZJL0iL3hF9V
DN7B6jVu3kI/jCQKAPWBgAMAAAAAAF4npoXvpnO+BACgYTAGBwAAAAAAAABoPQQcAAAAAAAAAKD1
EHAAAAAAAAAAgNZrJS+8R5qv90ZMuv9vPk2BrtaWbLYeeVXkJaU3UtKqLcQsKgA0ToT98d2322gK
vPZZSFTOArN85fz+Xm4EAAAAAAAaU0sfZHTm7El8p57kVbl3L/eD96YRAAAAAAAAANAodFEBAAAA
AAAAAK2HgAMAAAAAAAAAtB4CDgAAAAAAAADQegg4AAAAAAAAAEDrIeAAAAAAAAAAAK2HgAMAAAAA
AAAAtB4CDgAAAAAAAADQegg4AAAAAAAAAEDrIeAAAAAAAAAAAK2HgAMAAAAAAAAAtF4bAq9Qe2PD
jT98XW0hh8MhAAAAAAAAANAACDheKaaODt+pJwEAAAAAAAAAjUIXFQAAAAAAAADQegg4AAAAAAAA
AEDroYsKNBX/5t0vLCwqLHhQIKH+v6jksbydoYFBO30jQ0MDQ+p/2xkatSPao+RxSWam6N9/8x8U
Pih6UPyk9Imenp6uro6ubltdPV0jjmG37tYEoHHk5xcUFRRR36NCSVERdf8Vy9hsFvWFor5Ehu0M
2hm1a98eQ/+8BtTvhDzxv4UFhdRn8ujhY129trqUttTvhLYGBvpdunZmsfUIAAAAANQXAo4m5KNx
n9zOFBENeeONN6JijqlZ+Ep84vzPlpMGGDR4wKIln9ZplefPn6el3hT89feVeGFyUuqzZ8/oy+u0
ZTo6OrztzH/bhd+5cyfSJF25nHj2j/PXE5Pv3ctVWdiyq0W3blY9He3fervXmybtCUADZKTfihcI
/46/ev1aSmlpKX3h1m1a9+jRnfo29XbhW9t0adWqFYHGIcq6e+rE2cuXE2+mZ6osbGJqbGtr3dPR
ge/k0NXakgAAAABAXSDg0LChPmNk0oeVl1B/pO7au4lAJVRN7Mjh8LiLl4uKitVfq+SxXBCXQL2o
n42Njfr07T0yYEgXq86kjpYsXH0xJp7Uy8kzv+rp6dZcfv++5MTx06dOnsnLzVexieeEvKhLZt7M
ol6nTkaRBvhoytjxH41Ws/AnQV8kXfuHNMAvvwd36GBKoMlIT7sZcvhk3KX4On2bnj55mihMol67
ftzfrp2+U+9eI0b6UVkbqaPPZy9L+PsqqbsPxgdO+fhDUkde7iNVJqE1mXLf/DVkF02B3387vn3L
HlIvq9Z+2dfdpebyksclf5z+82T4mdQb6URt1C8Q6hVzIY76Ofh/G61tuhIAAAAAUBsCDnilCguK
gnf8HBkR/fz5c9IA+fkFJ8L+oF7eg/pR1SSqAkNenw3fbjsZ9gcBeLX+zbu/c/ve6DMxpGGoZOTc
2Vjq1a//Ox/PmmhmhgCroY78Fv6/Xb88fPiIAAAAAMArhIADXhHqifHvh8MO/Hy4WguXBjr7x/k/
oy+OeHfwBxNGGRoakFdLnJP35RerMm9mEYBX6NGjx7/s+/3338LkJXKiOef/vHTp4uV3A4eM/2i0
HguDQdRHyeOSNV9voq4kAQAAAIBXDrOowKtQXCydPfPLH7ft1Wy6Ue7JkydHDod/NG7W7VsaG8FE
HVm3706fPBfpBrxiOTm5UybM+WXfEc2mG+VKS0t/OxQ6afzsu3fvEaijhw8fzZm1GOkGAAAAwOuC
FhzQ6HJz//1i7ldUHEBfjO/U03Oge1erzgbt9A0M9PX12ffvS6QPpIWFDxKF16k6A31+UVhQNHvG
l+s3fWXbzYo0PirX+OyTxXUa9QCg4VJvpH/x+QqVN56paft33F06W/LMzEzNzE07duxwL1t87544
516u6Pad2AsCsTiPZvVc8b8zpsxf/e3iHr3sCKiHSm8//3RZnUbcAAAAAADNQsDRhPzvwA/Vljx+
VBIwfOJDmdJWD1Q15lDIrobPgPC2s+O5i8drfevTWV9eFSZX2+nBIz+98YZazX8y0m99MXelRFJA
U2b4u34fThxlbGxUbXn79pzyySwdnRwmTh4jyrp7YN/vZyL/VLad4uLiuZ8sWbthWWPXyqgdUTUZ
pBvwil2MjV+5bD19w43xH43u1/+dmoPvdjDnUq/yn2fOmXL79p0L5y79sl9pMxBFq6sZi5avWtB/
QF8Cali66BukGwAAAACvFwKOJq2trs4g3/6hIRHKCuTm3hf89bfrO2+TxnHnTna1dIPiN2yQmunG
ZYHwqyXf0oy0R+UXXyyeQ8UrRA08i45fLv3s3cCh3327LUPJhIvUvubPXb5qzWKaba5au1jZW9Tq
Qwa+T1RZ8/XmAklhzeW9XfgeVN2yq4W+AdvAQL9dOwORKDsnW5x9Nyf2Qpww4bqiUG1hFIPRprT0
ifIdkvmLZvkNHUga7Icd39a6XJhwbe4nS6st/PyLmUP9BxFoGk6G/fHduu00o/NadO64fNUXlpY8
oobOnTt1/mh0fy+3r5etz1A+fenKpevvf5IfONpfWYHvtqxU9taaVZv+OHWOaJSyqa+Tr/8za/oX
pL7eGz2ceil79+NJc9NSbxJav/92vOILXpW1TRf3fn0c+Q5sA3a7dvocjlGu+N979xS/E5Ku/XP6
VINmUAIAAACAahBwNHXvvjeUJuCgnAg73XgBR81dt27d2n/kYDVWJbdviZYs/EYuV/q02czMdFvw
OiOOIamLbt2tqVr653OWpiSn1lqg5LF8+ZJvf/5la/s3jUkjOBP5518XL1db+NGUsSMDh+jrs6st
5/HMqRcp+xwv/PnXzq3/y8nJrbnNNgzGs2fPnz59SpQICz2tkYBDmeNHI6st0WPpUeEagabh/J+X
Nny7jaaA10CPJV99TuqIujl/2rtp/ZofIk6crbUAlads27JbT0/Xb1gj3n7a7l62uOYsswO83aZO
H19zShpT7pvUi+/Ug0oP3xs9jLq8tSYjAAAAAFAPGGS0qevUyZy+w8Wl2Mv370tII6CyiciI6GoL
3Txc1Zms5PGjEvp0w8TU+Putq+uabpRrq6uzftMKG9uuygo8lD1cvWIjqTuVnX1KHpf8uH1v5SXU
YezZt2X8R6NrphvVePTv8+P/vjMw0K/51htvtKIe89Ksm3ojPfWfDNI4qPsn9kJctYU+vv2ZTCaB
JuDevdx1q7fQFLC26bJwyRxSX3Pnz7Bz6EZTYPPGYJEom7RUKn4ttGq1/YfdlRdQv9ZWrlm0bMV8
lRPudrW23PjDKke+AwEAAAAATUDAoQX8h/vSvEs9Yg0PjSSN4Ozp8zWH//Af6aPOups3/pidnUNT
YMPmr6nHmKS+qEfKq9ct0dVtq6xAojDp6O8niKb9sv9Ifv5/44n0G9D3xz0bLbtaqLm6vr7+rDlT
an1L5YWlb8jTECfD/qjZeGTke0MJNAFPnjxZ9uUamn5eLLbeym8WtWlT/+Z4rdu0XvnNQpq0kUoq
l3+5Vl5SQqCGlOv/XIyJf/nPzpa83T9vdvdwVX8L8xd9wmAwCAAAAAA0WEvvorJtyx42W49oTmNM
gzrAy+2HTT89eKB0SMsTx/+YMOl9NcfFUF/48dPVlpibmzm91UvlitFnLkRG0PUtn/Lxh506mZOG
ad+eM3X6h1u+/0lZgR+3/+zUu1fnzp2I2mgGOCgXcjj85c/vvjf0k0+nkjoa6Nv/j8joK5evVlvO
d+pJXV6aVCjqzAUqHGFp9HalPHv2LOxY9YCsF9++4R/QK5ORnvnprC/J63OnMVs3/Lht703lY2RQ
Fnw5m2tmQhrG2Nho6YrPa47D8tLtTNHmjcFUVZy0PPS/Fg4eCHn5c4+e3desX1bXL2kHcy71C3zX
j/sJAAAAADRMSw846GsOTQT1fNVvmPevvxxTVkAiKYi5ENev/ztEczJvZv1TY0aA4QGqR99QNKdf
+wNNAeoJ5/sfjCSaMCJgyOlT55T13aAeO+/auY9mSNGG6O3Cr0e6Uc5v6MCaAQdlZOCQrZt3KVur
tLQ04uQZmqEQ6yf2gqDmHDfDaBsNNTVUqlhzKNzmIe7SlSOVMrWaunW39qDt3KQ+KmJzcXUSxCUo
KxBx4iz/rZ7eg/oRqA2HY7T2u+V6erqk7vyGeiPgAAAAAGg4dFHRDsNH+tEXOFGjtUUDhRyp3r+D
wWD4DVE90OCP2/5X8phuGstJ0z5o3bo10YRWrVqN/TCQpsCl2Mu54n+JpjF1mJ9/MZPUF8+i9sYR
vn5e9C3Vj4ecIpoWHlp9mwYG+pgZtCl49uzZxvU76MtM/ngc0ZxJ01RsbcvGn2gG1mnhZs6eVL90
g5QN26HH0nDjLAAAAIAWCAGHduCamTi7ONEUuBKfKM7JIxry+FHJ2T/+rLbQc6C7yqbXubn/xpyP
oylA/R3f182ZaM47br1pRvd8/vz5kcNhRNPGf/S+qWn9BxDpZNGx1uXU5R3oQ/d4PDs758rlRKI5
d+5k12xLMtR/UOs2mkmgoCEunLv0b959mgLdulu/3VutKZbVZGPblX5KpuLi4qgzFwjU4Mh38Bzo
QRqgTp3pAAAAAKBWmCZWawwd4RMvSKApEBpycvqsj4gmnIo4W7MVhv8I1d0Wjh+NoO+vPuJdP82O
FdKmTRvvQR7HlA/AGXHi7OSp49rq6hANoR7SvjeqQQNwMpnMaUHjHz8uqbyk/IfAUf7KJuwsF34s
UoN12pqjb1CGjdCm/inN2NEjKkbJDXhvGNG0IcMGxV26QlPg6O8nBg/xJlDVpKkfkIYJHDXs9u0q
X20jjhEBAAAAgLpAwKE1+ro5czhGNYdLeOnUyaip08dr5Nl7zXpvZ0uenb0t/VpyufzE8TM0BVq3
bj38XdWjeNSVS5+3aQKOh7KHVF4zMmAI0ZB33J2ZOg2NS8aMC6h1uWVXC+qxfM3RT16KuRB3/76k
fXsOaTDq86oZplAP8Bs+YiU0XHrazevXbtAUoILCPn17E01z6eNEhYZPnjxRViAjPfOqMLkX357A
C2+atKefzFsdA7zdCQAAAAA0DLqoaA2qPuM/ku7R+oMHxdFnY0iDXb+WcjtTVG3hu2pMGnom8s/i
4mKaAj16dm/XzoBomp2DiuTlyG9hKqdHUZ+nV+PWQ4aNoJsvVoOzAp/9o5ZpgIcOV2saYGhsv/+m
omtVL0d7jU+pQ8qG2nF2daIvc/T3cAKVeCGbAAAAAGgaWnoLjo0/fM136kk0Z6jPmMaYKbbcEP9B
P+/5laauHn48cqBvf9IwNZtv6LRlDhzUX+WKF/78i76AQ8/upBHo67N5vA4i0T1lBe5li7My73Tu
wiMN1qpVq94ufNKYvAf127ZlT83o4SVNzQocHlp9YFpT0/bvNEKjgMbWi2+/aes35PX5eNLctNSb
RHOePXt2PvqefI5EAAAQAElEQVQSfRnXvm+TxuH6ztuXYuNpClyMjZeXlDS8HVOz8XYj/04AAAAA
ADWhBYc2ad+e497PlabA9Ws37tzJJg1ApTPnz1WvWfn6eascw4Kqkl2/lkJfxt6hG2kc3VR1n0lJ
SSWa0MWqc5s2jRsLMplMv6F0YxxIJAXn/1RR+1Up9Z+Mmh1hhvj7UAkOgdctPfWmyslKevRsaJ8I
ZVQGkU+fPk1OTiPwgo1tVwIAAAAATQACDi0zbLiKASCP/q5iYEJ64WGnS0tLqy0crsaokzczMh89
ekxTgKo59+zVWFUyHq8jfYHUfzTzgN3augtpfPR9kYhiqNGGzgocWmPUktatW2N40SaCfvSNcp0t
NdAiqVY8nrnK9kHXr6pIM1uODh1MaSZyAgAAAIBXCQGHlnmrdy9zczOaAn9E/qny2S+NEzW6LfTo
2d2yq4XKFa8lqqjwcLkmeizNDxlQzsioHX2BVOXDdtaJTbdX8ai2Uyfzt96m6zklTLjWkKY6MunD
mpN9uvfvY2io+RFSoB6SVAUcptw3dXXbksZBRV08CxWJYdJ11RFMC2Fta0UAAAAAoGlAwKFlWrVq
NZR2EMqHsodUxkHq5Up8YnZ2TrWFQ/3VGnVS5TNnrpkpaTRGHEP6AhkZmTQTQ6iPimnIKzFUVWOK
UOUTx6gUcfJMzXY6/iMwvGhTIUy4Tl+gc+dOpDFZqNp+8vV/nj17RoAQM8w6BAAAANBkYJpY7TPM
32dP8C81K6gvhRwOH+o/iNRd+PHqw4saGOh7DfRQY1WScOUafQGu2Zuk0Rirmjb16ZOnaak3Vc50
qxJbn0VeCY9+fehnBY6MiP54xgQmk0nq7njIqWpLzM3NNDvaLtQbFTI+eFBMX4Zn0dgBh4oWHA8f
PkpPu2XbDY0XSOM1TAMAoDGg73ACQOvcxeMEoOVBCw7tw2Lr9fN8h6bA7UzRP3XvkXH/viTmfFy1
hYOHeLVu01rlug9lD+kniCWN3YJDVRcVyl3l06yoj816RQHHG2+8MXQ4XUpV76Y6Vy7X0k5nRMAQ
Ak2D6PZdlWXeNDUmjelNk/Yqy9wRNWg842aDzUbAAQAAANBUoAWHVho+YvDZ0+dpCoQdO9WtuzWp
i4jwMzUnoFWz3itVY2Zc6oAT/r5KGsezZ89VlnnwQEoaTO8VVmaGjfDdv/cwzazA9WuqEx5avZ0O
g8GgkiwCTYM680zr6eqSxqSnxgAfMqmMAHWt9BBwAAAAADQVCDi0kkPP7p0tebczRcoKnP3jwszZ
U1hq18afPXt2/Gj1bgtvOzty1eteXqyqRT3lzp3sBk5h20BFRUWkwfTZr6gFBymfFdjD9cL5v5QV
oG6AlOTUOvW7qbWdjtdADxaeQjcZxVLVSZyeXuMGHLpqbF+dWLMlYL3C3wkAAAAAQA9dVLTViHcH
07xbWloaGRFF1HYp9nLN4R5UTkn7klZUdYoKH5CGa9WKvEIq520Nq9Ecg96J46draadDey/BK1as
RlOjxh73ga1GpV0q1UCTqGbg1f5KAAAAAAA6aMGhYd98u+Tps6eVl+g2TmNyn8FeO7b9r+Sx0hlh
jx05GTBqGFHPibDqs8NyOEZuHi5EPcXFWlDVeVCkuplJU1M+K3DNITNeij4T88mcqWq2v3j27Fl4
jWmAbbtZ2daxNxM0KrW6qLAauYuKnuouKtJidFEBAAAAgKYFLTg0rKejPd+pZ+VXt8apPbbV1Rnk
M4CmAFUrvipMJmoQ5+QJ/vq72sJhI3zeeEPd20OmDc9yi4o00YLj1WrVqtWwkXSNOEpLS8NrhFPK
nP/zUm3tdDA7bNOicrxeCquRx33QVWMwXakMXVQAAAAAoGlBwKHFRqoaAfR4aARRQ81RJ6l69dC6
1HufPn1GmryiB9rXgoMydNggBoNBU+BE6GmagUirlvyj2hI9lt5A3/4EmpInT5+qLNOG0biN73R0
VE8/XCqXEwAAAACApgRdVLSYZVcLO4duKUn/KCtw4dxfhZ89MDQ0oNnI0ydPT4RVr/e6ubu0b88h
amMbsFWWmbtgBhoL1AOLrTfA2+2PU+eUFcjOzokXCF1cnei3c+dOds1ZbHwGD2AyVVdl4VVSZ/yL
x49LSGN6/PixyjIYXBMAAAAAmhq04NBu/sPpZgl9+vRpxIkzhNb5cxcf1GjaoHJsy2raGRioLKNO
lQlqNVzVx3FCjaFGa86SQxkZqNY0wPAqGRjoqyzz+FHjfpseP3yksow6xwkAAAAA8Coh4NBuA7zd
6edTCDsaQd9/oWbzDVPT9m87O5K6MFCjBcejhwg46snOoVtnSx5NgYux8ffvS2gKyOXyUyerz6rj
yHfo1MmcQBOjr6/Gt6mRA45Hj1S3EFHnOF+ZZ8+0oJccAAAAADQ2BBzajclkDhk6kKZAbu79+LgE
Ze/euZMtTLhebeGIgCGt6jjzoX471c9yHz1S/UwYlKGfEIfKsMKOnaIpcCbyz4c1hoREj6GmSZ2W
EY8eN3bAoXr77do1oRYcDx/i1wsAAAAAIODQfsNGqqimnjiudJaNmt0WWrdu7TvEm9QRh2Oosow6
z4RBGe+B/eib6pwMO/P0idLBKY/XiD+oWnS/AX0JND36arSHKnn0+gOOBnZReVL6hGjOQ0zpAgAA
AAAIOJqBTp3M33q7J00BZf0Xau22MMDLjX5Q0lq98cYbenq69GXQgqMh2urq+NBOdyKRFFz481Kt
b91ISUtPu1Vt4bDhg1q3aU2g6TFQo2WERFJIGpMkv0BlGYO6/6KoTK7RSVjQggMAAAAACAKO5mEI
bV+D58+f19qII+rMhZqPPf3rOLzoSzyLjvQF7udJCDTAyPeG0hcIUzLU6PHaeq8MHV7PDxoaW2dL
nso+YndE2aQx3bmjevsWnTuRBiiRlxLNaexBSQAAAABAKyDgaA769X+HwzGiKRAeerrmIHwnjlcf
XpSqWfXoZUfqpZejPX2B25kiAg3QqZN5Lz7dRU4UJtWsl8qkD6PPxFRb2Kdvb66ZCYEmSU9P18ra
kr7M3bs5pDFl37lHX6Bjxw4qZ5Ju05quiVBpqSYDjn/z8gkAAAAAtHhtCGi/N954Y4j/wP17Dysr
IJEUxF4QePTv83JJ5s2slOTUasX8R9b/qX5PR/vfDoXSFKCOobDwgWHDmrW3cMOG+14VJtMUOPb7
idlzP6685ET4HzVrkkP86WYXhteuF9+hZq+iyu6qCiAa6I6q7ffkqwg0Kbq03dbkjzXZReXWzUwC
AAD02JY+08cHutrwzNhMIpfm54nSM0VZqdGHIy+LqT8VGEZ8z7FeXai3RFHhYcK8BubQDJ6L/wgn
HpNIk6MOnkqTKT+qASN8HbmEiK+HhcbelJYtZJoP+27dXCc29V+8I7MWbBPKSGOr9TAAQAuhBcer
VlxcLEy4Vu2Vk5NLGsZ/5GD6Zu0nwqr0Ujl65ES1AjptmYP96jy86EuOfAeV7epv30IjjgbpP6Av
/ciOpyP/fFxpMNfnz5+HH6veb8XUtP07fXsTaMKobxN9gQJJoUzaWMNqPn369F62mL5Mr16qAw76
cXmKih4Qzbl5M4sAAAANtk3AmlULRzpZKdINCpNt3NHO1d13tKejMbO8CNfei3rWRb18XVQPHq8S
09jBf7Ria/5+lhym8nJsE7dRZcVGufLYDPK6NIXDYBp25dsYMQkANARacLxqGemZcz9ZWm3hR1PG
jv9oNGmA9u057/R9+2LsZWUFLguE4py88o4JVB34zB9/VivgPah/W10dUl96LD2bblapN9JpytzO
FDk6qai5NdDt23fOnY2pudzY2IjKgIiWa92m9bDhg37ZH6KswEPZQ+qTfTn/65X4xOzs6n0Zhg73
res0wPCK8d/qSX1GVD5FU+b6tRTXd94mjSAlKVVlGafevVSW0dVtS/Nuw1Pdl6jUuKCRR10FANB2
RnzfQKeyWbpyEsLOJqRkydjGllb2tnYWcs03VmCyWKTx21w0VQw2i0hldW//wuo+at66IFvxsQ1L
tghyNdnMEaBlQcDRfFAVV5qAgygGm4z4eMZE6ofTp6JKarQPDwhUMYalSj172tEHHFcTk0cE+JHG
FBF25vffjtdcPjJwCGkWqE/54IGjNFXfo7+feBlwhB2rZRrgocNVzCsMr52enq61TZe01Js0ZQRx
fzdSwBF36Qp9gQ7mXJUDcBBVLThyxf8+ffJUI1P5CP5KIAAAQIfBNjYqn4Q84+yh4J01OoywbWYG
rw+0KP8H0+rD9X98SP0gjV312Rqh+Qfzx/vyu3DKn4KVSMXizMTQX4NDkwoUf0syuk9ft+lDRceW
jN92xZv5+rp04ZCsC3/rebzzZsW2nWbsOzeD+kEc8c2M1YJK03QxTAfP27XEtWJ2dGP3ZSHuy6gf
ssJmzPyv/Snbwu2zSQGeTqZsIhVdCNm6ObysQ035kZr3nTR+ordDRaebnMz4w/u2VhxYLVhWLv6j
h/m62PKMmaSkQJSemZF+PfpwZIb9nNoPY9ruG1JFz51p0/2drTsqrkBJgTg94cjOfWHCwlJSuStN
buTmSKaXr7ODKTvn4i/pdh94GCkWLlzwbUxZBM/hfxb8lb8ZlconrJ32zWlRbQGIVCanLv7IeasI
Mg6A+kMXlebDpc9bpqbtaQpEhJ+lahTUD6FHq9d7u9vZWHa1IA3j6+dJX+DSxfiSxyWkMcWc/6vW
5R793iHNAtfMpA9tB5PbmaLk6/9QP9y/L7kYG1/tXff+fTAMilbw9ulHX+BiTDxpHAKBirzAe5CK
Yyunq6ti6mhxbh7RhPPRFwkAANAplebklbfUsBoRtHBx0MxxPn355ix1VmVbOpalG/LiAgn1R5wO
m2vRw3fO8lWjbKquzrQaPWOsR1kOUv8GwTV19Jw/w1+RbigOhecxYeEcF9PyThxsmzHfrVv1oWtZ
pxs5FQ2wzWw956zeNPtFgaoYXLe5G7+c5teDSjcU5yJn8RycPEf6ulnQXAaGqVfQ9q0zfB06VuQ7
OkZcB69ZW9fN9TKp2o/F1HfOBE+H8uN8fDNKUNYr29TZz6n8YIys3Z3NFD9IBFGJ4lqbd8huhG5Z
sD5OXJ5xKDkLAFAJAUfz0apVq2Ej6dpHPHhQfC4qNunajZoTmgwboYGn+l2sOju7ONEUkJfI/7p4
mTSaWxm3xeJaqkz6+vq91BgTUVsMVTVEaOixCFLWfKNmQ496TwMMr5j/cF99fTZNgX/z7jfGoDbU
Zm+m0w3YydRhBo4eRtSgcqae9H9ukgZ7KHv4119XCAAA0CpIjjwSVxZx6Hdx8/MNDJqxauv2E5Hb
vp3t0omqSEvTto0NnLEjtazRgDxj//xBfYcP6PvB0lN5pRLhweWL3/cZ7uM7McBz7JRlkSLFsyqm
3Qhfu+qN+Qri938zZcyMTxf+8uuaoKGzwsr/KyVN2D5+ALW14WOqNN+glOaeWjMs4Jvo8omw8mNW
BgRSxQaM3X2jUgsT5gZtJAAAEABJREFUZk7c1rmfUvvNKHtGxuF7OXKpbIHR1W/8xLJON+KIzVN8
3vPxmb81TrF53sjJE11q+Q8Q06yHlbHi7FJ2zB9KnYvve4OGzViwbF90eqHSw2A6TAzy4padRMpv
66eM+XTlb6llF9HUNyjAsdrpF6ceWTV//Jj5SzZHp/wdGZmkuJYcF083HnW0hnbeDmXbyY2NSFLe
NEN2M3TLklUxFRnH9LKMg23e3YXfi6dWGAUABAFHMzNk2ED6AifCT4cdrz7qpB5Lz2ugB9GEMeMC
6Auc//Mv0miqDaT6Ur8BfZrTqBN9+vamb6pz9vT5/PyCk2Fnqi03NzfjO/UgoA102uqo7Ff11yXN
x4Vxf/1NX4DK16jEkKjBxtaKvsCVK1dJg4X8fqK8YRoAANCRZoYs+mzJ/riMytNq63d0Hj177ghL
mkE1SyWZiVkM53Gzl363atvedcsm8yvaMnBMqg3GKbmwa+MewU1R9tUYwQ2JpuYCl8cf2BcmyLwZ
ExmdXhYM6BsqOpgwOzp62Va05OAHLAve9nPwnEDr8hTA1M7FpGYeIC++KymPZkZNKW/D4mzBzIiJ
vSxWeqhG9hXNLkh69NY9sTdFmef27Ios741txve0rzwUqzxxz47gU2l3RGkXY5JyC+7GhiYoohCd
Hr7eliyurRvfVFEqSxCdTD9olOzmqc0LVkUpMo7R85ZN53ey9pq75quFH9og4QBQEwKOZsXQ0MBz
oDtNgavC5DORf1Zb6DfUm8nUTDM4RycH2250tZqYC39pcHDBygoLisKP/1HrWwHvqfXAWYsMf1fF
UCYrlq6TSAqqLXz3vYYOswKvUsCooUwdui/mieOnnz7VcN3+WMhJmndbt2495oN3iXra6up0MOfS
FLgiaOjYGQWSwl/2/04AAEAd8ryLO9dM9Q8cOmb+kvVhsenlfVbYdn58ntImgwxT99nbD30190Mv
T9cedtYdeRamL8pW/+NRkpUn1fywEQXinPIBO+Vy+Yv9Kv6HxdWv2D3bjDoqxYv7YjoYtr4hu8Z/
P0szooN3xompjMPY1rOiDcumo5HbPnM3UZLvMNjsiilNpPl3K05NLhPll183FofNrLRigSiroFJS
UnpHEBlbNs67lbevm2t5UCJPiYjJUD2ma+mdUzsWLIsSlTDtRn+5bJwlW5NdfgCaPwQczY3/8DrP
FeI/UpPdFj6cOIrmXepZ644te0gj+PWXo0+ePKm53M3dpXMXHmleBg8dSFU1aQpcv5pSbQmDwfAZ
rGKQFGhSDAwM6Lsj3buXG3kyimjOn+cuZtLOt+o1yKP9m8ZEbVbWljTv5ubeT0xIIg0QvGNfzfGS
AQCgFmxDVkWdv1QmSrsYunvt5tMZZf9msk3Lp3Gt5fcps6PnOPeyv6IKYjd/NX5Y4IBhX4Xl1LoD
uVxK6vMbWcU6pXJ5bS0s5DJJcfmauWFzJyh6lFR6BSyPra0biOzG4TVj/KfOmPvNxv1RiVllz4F0
OnqO4HOZtR5GqVRaMVwp27hjRWLCZPGMyxOeUom08pHVOE5JWtjZW4rVzdynTXJRdGcpSY2Oy1Rv
dpnSO1E7lqyOpDIOK1cnLgGAOkDA0dz04tubm5upX57v1LNTJ3OiOX3dXfq6O9MUiLkQJ0y4TjSK
qpWF/H6i1rcmTxtHmh1DQ4N+nnUbNtV7kAeLrUdAq0yc/D59oLBv76+lpZppBvzs2bP/BR+gKWBg
oD8taAKpi7feVjGb7C/7DpP6Onv6fGSEJvMdAIBmzMhlyq6w4G1rZk8d5TmA+lPNy2fiJM/yNrfy
/FyJtPwHWVl9nsk2M+FU1OcZ7Iq2hAWi5LQ7EmLKf9FrQxV5cYG0bNQMtnEXLs2gUlRUUdGUxORl
Eww1tp6Xkny37CdT36AxfRXjXBAGx7L34PFfrFk0lV9Lfw4G12XqvPEDuLIbAkH4zi0LFh5KLFYs
ZxqXJT+1HYY0KymjrAyx9pw1ya0rz3LApCm+1mVLijMTs+jDCllGRGTZLpicsg1KhdHxIjX/k23Y
e/qXyyY7sAkA1BkCjmaoTj0R/EdoftLQL5d+ZmZmSlNgy/fBjx9pbDoVeUnJV0vW1tp8g4paml/z
jXLDR9Stqc57o4cT0Db6+vorv1lIUyAvN3//3vpnBJUd/f2ESHSPpsCyr+cbGxuRuvAY0Je+wJXL
V6PPXCB1F3fpyuqVG1/+c/SYEQQAAOgw2Pqmdh5eY+fMWbb2y1UrZwQ6lf1KL7kbeSBWpAg2SiWi
THHZX2dc7/m/njt+LnrdGG5ufFxZMwTSZewP2w4d3LZrpZeaDQpKJZkZ4rKfLHzXhR8/d/GXbweb
19IZhIoq0ssbU9hOCz547uLxkMUuavzHRpZyeN+RJEUmwbT2XXXoYHjk73+Eb1q3JMDXw7JK35GX
2CaOfgHLfj4YHhb888HgX/fOcCwbUUqclCmR134YbJFA0aulbGW70fN3Hdq0bLRtWeiQG7tzX6yq
tKJULIwUvOyXXRAfkSRWs4kLk8m2sLSyeDF1C8lNSchDe0UANSHgaIZ8BnsyGAx1SlKPZN379SGa
psfSW7lmYes2SvtQ3L4lWjR/pUaePFMbWbpoba0VMz093Rmzp5BmqqejfWdLdbMb2+7WDZ8GGF6L
7nY2M2dPpilABRznzsaQhhEmXN+x9X80BT6cOEplc4yaDA0Nervw6cusWbW5fGJjNVFR5t7dh5Yu
WvNyCd+ph0d/ut9jrUjzGWMYAKB+pMnhW3dERifcEhdXLJEX54oSorYuWrE1Jq/8DzJZcsjGLVFV
RiElD68e2LLxtwRRcdkMqZzS+B3bI7PU26Uk6eDmn2OzVI05Ic+L3b3jSFxuXSvwVHyw7ZPPFuyI
SckpUMwRq88kJQWihLiwHb9GptfWtkJyN1GQmpGVK2Ua8SxMqexAkp4Qtn7xgi3CAqWHIbsZumHG
rO2RSeUDlFJ5UIE4KWrrrAUrQ9XobCLPiw8VVEx4lpMQLcxT9w9fed65RRMrdbqZ9vWpbE2N2grQ
7LUh0Oyw2HoDffpFnDirsqT/SF+aGKIhrKy7ULWyLRuDlRVIFCYtX/ztqrVfvvFG/VO2p0+eLvni
m3glQxV+sWROhw6mpPkaPnLw5o0/qlPSf7jm2+nAKxM42j9ReP1iTLyyAlRG0JHXwdqmK6kXkSh7
ycJvnj17pqyAnUO3iZPHkHrp79n3skBIU4AKLGZN/2LCpPfV2YUw4dqW73+qNj/u5wtnFkqKaNZ6
Tp4TAICWrVScdPoA9aIvJbsRumVq6JaqCzNPb1lxuvKyA6e/rfSvGzs/89lZ69ZKcwVHl449SlQe
m0iw7XPBtqoLwz/5ILzyv+XZIZ+8F1JtTXne5QMbLqs4qRd7kQh/WiT8idTtMKjFBcLT335c+zx9
1FFVP86aRahkRIeILkQnSggAvAItPeDYtmUP+9UOTCCVPiSNL3CUv8qAo1WrVion42iIkQFDUv/J
OB0RrazAXxcvfxK0aN7CmZaW9elFQtXK1n696UZKWq3vvvveUI9GaJzSpPj6ee3c/j+VgyzqsfS8
ffoR0GZfLv3skxmLbmXcrvXd0tLST2ctmbdgxgBvd1JH1Ndw7arND2VKfy+ZmrZfsfqLegeR3gM9
fvn593v3VMyd9POeX6nfFQO83Vz7vN3T0b7yW9SxZaRnCv76+1xUbM05mKhkxNzcjD7gAAAAeLUY
nQYHLfzQoWLSmeKEI6Gp6g0vCgAN1UpeeI9oraRrN3YF76cpcFWYTLTBR1PGjv9oNNGo6VPmpd5I
pynwjpvz6m8Xk0a268f9v+w7Ql9m3IT36jQUKFXhOfzrcapGpKyAu4fryjWLlL2bl3v/m6831vrW
s6fPrl+7QZTr0bP7G63panrUU3T6DgWatXHd9vDjp+nLUFnPJ59OJU3Yhm+33b2Trexdyf3CO8rf
JWVNluhn61iwaDb9fKX0bt8Sbdq4k6ZA2j83Hz16TFPAonMnQyMDZe92tbJU5wOibvtlX675+8o1
mjI+g70+/fzjtrpqTSgnl8t3btt77AjdvLC23azWrF9qxDEkDUBlEwvnrazTKtQe2xka6OnpZd/J
LioqVlbMzMz04BFFM7Hk6//Mmv4FzQZ78e2VvTUycGi//u98tfjbwqLaUxL6z7dzF167dvpEuTda
td74w9cEAECjBvTF0FpNGaP7uNWbgmwVg4vmXz+yfktwTN6r72Ny7uJxAtDyaHcLjqKiB9oSYbx6
w/wH0QccQ4YNJI1vyscfcs1Mv/t2G02ZAz//fvzoqf6efb0H9av28LaajPRbUWcuhIWepnng7NGv
zwracRlL5CX1vm3o4w9K6zde6XdqZMAQlQHHiIBGbKejEempN9NSb5L6kkkf0n+gj2nTB9Xblz1s
4O+ZrNt3sm6TBtJj6X278as1X2+KUj4q5+lTUX9djPcc6O4z2LNbd2tlxTIzRRHhZ6jtFEgKiXIu
rk4rv1nI1FErLqHbTp+3+g3oe/7cRfVXoQ6M/tgoxsZG336/nKiH5hP06KeYkCg5OfX+v/mk7qr1
l6mpIb3wAABAO5XeOLDAR72+MwCgWRiDo9ka6Nt/+9b/KQsCTE3b9+nbm7wSQ/0Hvfmm8bLFa+Ul
SjtTFBdLqYo69TLlvtm5cyddlp4+m0U9wi15LC968KCo8MH9fwtuZtxStStF2w36dKOZsexqYd+j
G80YjXynHpqdBhheo9atWy/56vMO5lyamVMePCgODYmgXtTnbt7JjM1m6euzWGwWFdNQ3zIqDBKL
8zJvqh4gjvrafv7FTKIhM2dPun41RSIpIBpCnd36TSuoXxcEAAAAAOAFBBzNFpPJ9Bk8QFn786HD
fVu1enUzC1CPcH/+Zdvu4ANn/zhPXzJX/C/1IvXywYcBU6aPJy3MMH8fmoCDqqYSaF4mTf2gtzN/
44Yd9G0H7tzJpu/aowyP12FK0AQqKySa86ZJ++0/rf989tLs7BzSYFSut3HLKkNDAwIAAAAAUAma
zjZnIwOH1Lqceg489JVPq8E1M1m8fG7w/zZ2t7MhmtbT0X7vL9taYLpB8R7Uz8Cg9iEAqOX9BvQl
0Oz06GW3Z9+WhYtnU8EB0Zx27fQ/+XTqnv1bNZtulDPlvrk1eB39aCnq4Dv12LpjLdINAAAAAKgJ
LTias06dzGfNmfLgQfUh+kxN33xd1QNrm67Ug9zzf176afu+hj/LfeONN/q6OY98byhV5yEtVes2
rf2Gev968FjNt4aN8GmkaYDhtWvVqpWPn9cAL7dfD4b++svRRw0bZ4TBYLwbOGT8R6P1WI04qxT1
a4f6+v/+W9jB/UdkdZ9PimdhPmnauH793yEAAAAAALXR7llUQHs9e/YsOemfuItX4uL+Vjb5JQ02
m+U3dOC77w1FJ3yKOCdvTGD1aTioCvDB34O5ZiYEmjsq3YgXJFDfJkHc3yrH5qxMX1/f2ZXv2udt
l3fe0tdnk1elsKBod/CB85Gcm+kAABAASURBVOcuFRdL1Snfp2/vof6D3nFzJgAAUAazqIBKmEUF
WiYEHPD65eXevxgTl50tpqo9RUUPyv63+N+8+6Ssk4Wenm5bvbb6bJbxm8adO3fide7Y2ZJnackj
8EJOTu7YwGnVFlJ1wm/WLSHQwqQkp/59+er9f/OLCh9Q36aCgsLyLxT1VTI0MlBMv2pgYNBO/02T
9o58B/pJi16B1H8yEoVJ1xOT/v1X8lD2SPbwoUz2UF4ib/+msaGhAfVNd3F9q7crv107dEgBAKgC
AQeohIADWiZ0UYHXz8S0/cjAoQTqKyL8TM2FGF60ZbKzt6VeREvYdrOiXqPHjCAAAAAAAA2GgANA
uz179uzUibPVFr7KaYABAAAAAACaAgQcANrtUuzl/PyCaguHjRj8KqcBBgAAAAAAeO0QcABot1Mn
qzffaN269RD0TwEAAAAAgBYGAQeAFrv/b/5fFy9XW+jev8/rmgYYAAAAAADgdUHAAaDFIk6cff78
ebWFw0cMJgAAAAAAAC0MAg4AbUVFGxEnqs+fYm5u5ujkQAAAAAAAAFoYBBwA2upKfGKu+N9qC999
DxPuAgAAAABAS4SAA0BbnQyv3nyDqcP0HeJFAAAAAAAAWh4EHABaKScn98Kfl6ot9B7ooaenSwAA
AKBZO3fxOAEAgBoQcAC8NnGXrvx68OjLf775ZvvFy+eque6h/SE1hxcdGTiEAAAAAAAAtEgIOABe
G4mk4KowufKSeV/M1Gmro3LF+//mhx8/XW2hfY9uVtZdCAAAAAAAQIv0BgGAJiM97ZY6xQ4fqqVh
6nvvDycAAAAAAAAtFQIOgCbkj8hzKsvcviU6GnKi2kIu18SjXx8CAAAAAADQUiHgAGhCToafuZct
pinw+FHJkoXfPH3ytNrySVM/aNWqFQEAAAAAAGipEHAANCHPnj3bsHZbcbG01nep5V9/tSE7O6fa
chvbrgN9+xMAAAAAAIAWDAEHQNMiTLg2fsyM0xFRebn3Xy4U5+SFHTs1btT0S7HxNVf55NOpBAAA
AAAAoGXDLCoATU5hQdHa1VuoH1hsvU6dzEVZdx8+fKSs8LvvDXXo2Z0AAAAAAAC0bAg4AJoumfTh
PzfSaQrY2HadMWsSAQAAAAAAaPEQcABoKytry283ftW6TWsCAAAAAADQ4iHgANBKngPd530xS1e3
LQEAAAAAAABCWskL7xEAeB1yc/89deLslcuJydf/UXMVpg7To1+fgFHDunW3JgAAAAAAAPACAg6A
109eUpKelnnrVpb4Xm5e3v3CgsL7+QUF+QVFRcUcjpEhp52p6ZvWNl1sbLv2dnZk6ugQAAAAAAAA
qAoBBwAAAAAAAABovTcIAAAAAAAAAICWQ8ABAAAAAAAAAFoPAQcAAAAAAAAAaD0EHAAAAAAAAACg
9RBwAAAAAAAAAIDWQ8ABAAAAAAAAAFoPAQcAAAAAAAAAaD0EHAAAAAAAAACg9RBwAAAAAAAAAIDW
Q8ABAAAAAAAAAFoPAQcAAAAAAAAAaD0EHAAAAAAAAACg9RBwAAAAAAAAAIDWQ8ABAAAAAAAAAFoP
AQcAAAAAAAAAaD0EHAAAAAAAAACg9RBwAAAAAAAAAIDWa0MA4LXy6jeSAAAAAID2izp/jADA64OA
A+D1a9WqFWkWnj9/3mzOBQAAAF6B5vTHA3UuBABeK3RRAQAAAAAAAACth4ADAAAAAAAAALQeAg4A
AAAAAAAA0HoIOAAAAAAAAABA6yHgAAAAAPg/e/cCpsdd34d+3vtl372vdld3yZItrItlm2A5wSbB
psShxYcEDkl4COVJCA1JG9KkySENJzlpS3NtCTRASkielMNDUgopB5pgUnAIhmBzsQxYFrYky5Il
675a7f29n9ldI8tYK+2u9vLOu58Pw3h23nkvWo3emfnO///7AwCRJ+AAAAAAIk/AAQAAAESegAMA
AACIPAEHAAAAEHkCDgAAACDyBBwAAABA5Ak4AAAAgMgTcAAAAACRJ+AAAAAAIk/AAQAAAESegAMA
AACIPAEHAAAAEHkCDgAAACDyBBwAAABA5Ak4AAAAgMgTcAAAAACRJ+AAAAAAIk/AAQAAAESegAMA
AACIPAEHAAAAEHkCDgAAACDyBBwAAABA5Ak4AAAAgMgTcAAAAACRJ+AAAAAAIk/AAQAAAESegAMA
AACIPAEHAAAAEHkCDgAAACDykgHAypBMxO/afV0AAE3tHx87OjJRCgBWHgEHsFLEglhHIRcAQFNL
JGIBwIqkiwoAAAAQeQIOAAAAIPIEHAAAAEDkCTgAAACAyBNwAAAAAJEn4AAAAAAiT8ABAAAARJ6A
AwAAAIg8AQcAAAAQeQIOAAAAIPIEHAAAAEDkCTgAAACAyBNwAAAAAJEn4AAAAAAiT8ABAAAARJ6A
AwAAAIg8AQcAAAAQeQIOAAAAIPIEHAAAAEDkCTgAAACAyBNwAAAAAJEn4AAAAAAiT8ABAAAARF4y
AIAXaO9u713bE9CoCu2FXCF74dyF0kQ5oFE9+dhT1Uo1AACWhIADgMsI042XvOLFAXANnj50TMAB
AEtGFxUAAAAg8gQcAAAAQOTpogLAVTx54NShA6cDGsb2m9auXdc1vbz360+dPT0c0DBuv+P61rZs
AAAsOQEHAFcRphuf+8y3AhpGR2f+YsDxyNcPf2ffMwENY+fudQIOAFgWuqgAAAAAkSfgAAAAACJP
wAEAAABEnoADAAAAiDwBBwAAABB5Ag4AAAAg8gQcAAAAQOQJOAAAAIDIE3AAAAAAkSfgAAAAACJP
wAEAAABEnoADAAAAiLxkAADAirdu66ZN27asWtPXs6Y3nc3Wa7X3/8bvX3bL215xx/U3bW9pL5SL
pXMnz3xn76NP7N0XzNd1O27YcdvuVatX1+rVM8+c+uaXv37s4FPz3gyAlUzAAQBAcMudL9lww5ar
bvbyH7tn+0tuDheGBgbD+frrN4dTS2th7xcfCubuxhffFL5gLB6fGB1LJ9ObXrR13ZaN//u/f/rJ
fU/MYzMAVjgBBwAAwZlnTp8/c/7UsWfGhkde85Y3XHabNZvXh+nG6NDw33z442eOnwrXbN5+/St/
4t4f+JGXP33gqbMnTgVzkSvkf/A1rwxji4f/4cGvfu6BcOEH7nn5ru+/9a7XvurIE09Wy5U5bQYA
anAAABA8+Nl/+NL/+tyBRx4bHx2baZvdL31JON//9W9Npxuhw48d2P+1b4UL21+yO5ijG2+9KZFM
Hjv41Ffu+0K1Uq2Uyl/81N+dPnYik8vesHv7XDcDAAEHAACz0tHTGUy29XheS43D+w+G8zWb1r1w
+1Q6vXn79eHU3d/7wke33bIjnD/9/FIa0z++6Nadc90MAHRRAQBgVjK5bDgvTkxcunJsZDSct7QV
Xrh9S3vrq37qteHCow8+/A//399d+lAsHu/qXxUunHr6mUvXT//Y0983p80AIBBwAAAwS8ODQy1t
rW0dHceDoxdXTjfryLbk09lMaaI4y5fK5DLTC+OjY21dHXf807uqlWoYgkx3kEmmk3PaDAACXVQA
AJilkcGhcH7dzhsuXTndhSTUuao7mLV05tnkYmJsYvONWzdvv2HrTTduvvH68MdwZTyRCKfZbwYA
gRYcAADM0mNf++bWXS/a9KKt3/8jP/Tog3sTicSOl+wOQ4fSeDGdy8Tise/ZfvDMuff9+u9e9qXK
pdL0Qr1ee/KxAze+eHe5VDz8nQPTvWDqtVq9Xp/9ZgAQCDgAAJilpw8+9YVP3vfSV91168tuD6fp
lfseemTd1o1hwHHh3PnZv9T4yFitWo0nErmW/MCps3/13j+bXt/R0xXOi+MTYXgx+80AIBBwAAAw
e/u++s2nDx7ZdvOO/o1rw/Rh/8PfOn7o6Ft/+5fLpVL445xeamJsPN9amG6LcVEYZARTFTfmuhkA
CDgAAJiDoYHBr93/5Ys/rr9+cyqdPvb8YVxn4+yJUxtaC6vW9J146tjFlT2rJweUvXQk2lluBgCK
jAIAMH+33HlbOH/sG9964UNh8LF5+/Xh1N3f+8JHDz16IJxvetHWS1du3LYlnB/89nfmuhkACDgA
AJitrTfdmG8tTC939fXc+9M/vv76zWPDIwe+uf+FG7e0t77qp14bTjv33PzCRw9+e3+1XAmffv3N
26fX7Lhtd9/6NROjY4f3H5zrZgCgiwoAAMGLXrxr555bwoVEcnLg1Vg8/rqff9P0Q1/6m8+fPHJ8
evnWl932yh9/9dkTpzO5TFtXZ7hmbHj07/77p4K5j2ZSmih+4ZOfveu1P/LK1796z913xBOJ1s72
MMv4+/9536WvNsvNAEDAAQBAUGhr7Vu/5tI1F3/MZJ8r8Hns0NEwVWhpK4QrTx87cfbEqa99/ssj
F4aDefnOw98uFYs7btu9avXqWr361HcOfuvLX3/6BeU8ZrkZACucgAMAgODrf/+P4XTVzf7xM38f
zNrgmXPv+/XfvfI2T+57IpyCq5nlZgCsZGpwAAAAAJEn4AAAAAAiT8ABAAAARJ6AAwAAAIg8AQcA
AAAQeQIOAAAAIPIEHAAAAEDkCTgAAACAyBNwAAAAAJEn4AAAAAAiT8ABAAAARJ6AAwAAAIg8AQcA
AAAQeQIOAAAAIPIEHAAAAEDkCTgAAACAyBNwAAAAAJEn4AAAAAAiT8ABAAAARJ6AAwAAAIg8AQcA
AAAQeQIOAAAAIPIEHAAAAEDkCTgAAACAyBNwAAAAAJEn4AAAAAAiT8ABAAAARJ6AAwAAAIg8AQcA
AAAQeQIOAAAAIPIEHAAAAEDkCTgAAACAyBNwAAAAAJEn4AAAAAAiT8ABAAAARJ6AAwAAAIg8AQcA
AAAQeckAAFh5kolYIhmPx2JT/w/CWb1er9WD8P+1er1arVcq4X8DAICoEHAAwMpRTyTiiXgsm0tu
3ty+eUPbqp5cR2emoyPb2ZGZmKicHywOnp8YGCweOzb8xMHBcLlcCcMOSQcAEAECDgBYERKJWHtb
dvv27l07urdt68znUt+zQaGQDqf161ovrjl6dGjf/nN7Hzlz8uRosVQVcwAAjUzAAQBNLow2WlpS
e27r/6E713X35OKx2CyfuGFDWzjd/fIND+89ff8Xjj5zYrRcqkk5AIDGJOAAgCZWz+XT33dL790v
X9fX15JIzKe4eDqduH3P6t27Vj341RP/8KVjp06NVatSDgCg4Qg4AKA5xWL1rq7c6197w47tPen0
tY6blssnX/5D63fu6P4ff31g//5zxVItAABoJIaJBYAmlIjHrtvc8ZY377xp1wKkGxetWpV/0xu3
/8APrG0tpAIAgEaiBQcANJtYLPi+7+t79T+9blVPLjbrihuzVGhJvf7Hbujrzf3d/z4ycL4YAAA0
Bi04AKDZXHdd+yvv3rCqO7/g6ca0RDL2g3eue/Gtvfm8dhwAQKMQcABAU1nVk/3RV29ds6YQW8yD
fCIR/2c/smXHjV3plHMJAKAhOCnVl5piAAAQAElEQVQBgOaRyyV+9P+4ftPmtvkNmDK398onX3Pv
lk2b2mLOJgCABuCUBACaRv2l379m65aOdCoRLIlVq/J3vnRtd2cuAABYbgIOAGgSrW2Zm3f3trWn
gyV0802r1qxpSSQWpdgHAMDsCTgAoDnU93xfX++qfDy2pFlDJpt8yYv7OjuyAQDAshJwAEAzaG1N
L33zjWk337Rq9ep8Iq4RBwCwnAQcANAMdmzv7urKLHHzjWmZbHL7jd2trYaMBQCWk4ADAJrBpo3t
LbllaL4xbeuWjkJh2d4dACAQcABAE8hmE2vXtGSzyWCZrFvT2tmZieulAgAsHwEHAETe5k3tba3p
2PId1RPJ2MYNrfn8siUsAAACDgCIvNX9+WVsvjFtVU8+k0kEAADLxJ0WAIi8trZMKrXMNy3aw8+Q
FHAAAMtGwAEAkdfSkkoklzngaG2AkAUAWMkEHAAQeS35ZDKxzOFCS0symVRkFABYNgIOAIi8fD6V
TCxzuJDPJRPLHbIAACuZExEAiLyJiWq1Fiyv0dHK8n8IAGAFE3AAQOSNjZUryx0ujI6VKhUBBwCw
bAQcABB5o6PlZQ8XRkcrlUo9AABYJmpwAEDkjYyUq+VlDzi04AAAlpMWHAAQec+cHBkvVur1ZWtA
Eb71MydGxycqAQDAMhFwAEDkHXpyaGioFATLNpBKpVw/dPjC2KiAAwBYNgIOAIi8sbHysePDE+PL
li8cPTZ0YbBYq6vBAQAsGwEHADSDAwcHh0eKy9JLJXzP8N1HRsoBAMDyEXAAQDN4bP+5k6fGqtVl
CDiGh0v7HjsbxisBAMDyEXAAQDMYH69+9Wunzp+fWOJGHPVa8NDXToTZSr2+bBVAAAACAQcANI29
3zp99OnhSmVJA47zg+MP7z1z4UIpAABYVgIOAGgS5VLtwa+eOHt2bMnacFSrtX988MTpM6MBAMBy
E3AAQPP45rfOfmPv6eGR0hJ0VKnV6995/PxXv3ZyeFh5UQBg+Qk4AKCpfOazh7/97TMTxeqiZhz1
WnDixMinPn3o5KmxAACgAQg4AKCplMv1T3760HceHyhXaouUcYQve35w/ON/ffDosaEAAKAxCDgA
oNlcuFD6n588dPjJwUqlvuAZR61WHx2rfOKTBw8cOF+tBgAADULAAQBN6OSp0Q/86bf/8SvHR0fL
9VqwUKqV2pEjQ+/7wDe/8Y1TpfLCvS4AwDVLBgBAMxobq/zV/3jizNmJH3zZuq7ObDwexGKxYL7q
tXq5Uv/mN09/6m8OnTo9FgTzfykAgMUg4ACAplWt1v/uc0cOHDx/zz/ZdP0NnflcMow45hpz1Ov1
SqV+5uzY5z5/9Bt7T4+PV6QbAEADEnAAQJM7/NTQf/2zb9+8u+ef3LVpzZqWVDqeiMdnk3JUa7Va
pT46Vv7HB0984YFjg+eLAQBAoxJwAEDzq9XqD+89s/87Aze+qPumnT3bbugqtCRjiViYc0y26ZiO
O+qxWjD5v3o9qNXr1Wr9yNGhx/af27v39Jmz47VFHHMWAGABCDgAYKUYH68+vPd0OKVS8U2b2jZt
aOvpyXV2ZDras+3t6YmJyuBgcfBC8fz54rHjIwcODQ4NFetyDQAgIgQcALDilMu1AwcGwykAAGgW
hokFAAAAIk/AAQAAAESegAMAAACIPAEHAAAAEHkCDgAAACDyBBwAAABA5Ak4AAAAgMgTcAAAAACR
J+AAAAAAIk/AAQAAAESegAMAAACIPAEHAAAAEHkCDgAAACDyBBwAAABA5Ak4AAAAgMgTcAAAAACR
J+AAAAAAIk/AAQAAAESegAMAAACIPAEHAAAAEHkCDgAAACDyBBwAAABA5Ak4AAAAgMgTcAAAAACR
J+AAAAAAIk/AAQAAAESegAMAAACIPAEHAAAAEHkCDgAAACDyBBwAAABA5Ak4AAAAgMgTcAAAAACR
J+AAAAAAIk/AAQAAAESegAMAAACIPAEHAAAAEHkCDgAAACDyBBwAAABA5Ak4AAAAgMgTcAAAAACR
J+AAAAAAIk/AAQAAAESegAMAAACIPAEHAAAAEHkCDgAAACDyBBwAAABA5Ak4AAAAgMgTcAAAAACR
J+AAAAAAIk/AAQAAAESegAMAAACIPAEHAAAAEHkCDgAAACDyBBwAAABA5Ak4AAAAgMgTcAAAAACR
J+AAAAAAIk/AAQAAAESegAMAAACIPAEHAAAAEHkCDgAAACDyBBwAAABA5Ak4AAAAgMgTcAAAAACR
J+AAAAAAIk/AAQAAAESegAMAAACIPAEHAAAAEHkCDgAAACDyBBwAAABA5Ak4AAAAgMgTcAAAAACR
J+AAAAAAIk/AAQAAAEReMgCAK7rj5dte8v3XBTSMXEvm4vL/+cbvr5SrAQ2jtTUXAADLQcABwFXk
culwCmhIhUI2AABAFxUAAACgCWjBAcAyOPvo4+f2PR7AXCSzmZ6btrdvXhcEsQAA4PkEHABcxoFv
P3no0cPBYmrPxDZ1puIuVJm1ykTx5Ff3HnzgG8eGquOVetDwarVaAAAsFQEHAJdTr9fqi3sBeX48
mKjUtnSlMkn9JZmDQia+rSd+dqzyzIVKFFIOAGCJOKcEYNmMl+v7z5SGJgwCwtzEYsGqluSOvnRP
PhEAAEwRcACwnKq14MC58tnRSgBzlEzEN3amblyVLqT1dAIABBwANIAjg5Wnzpfqdf0NmLN8Or6t
J72pM5lyUgMAK5tzAQAawrmx2uNnSuWqjIO5i8W688kdfZnegh4rALByCTgAaBSj5fr+08WRkoEn
mI9EPLa+PbW9N92acXoDACuRMwAAGki5FjxxpjQwpiQH85RLxW/oSW/uTKY15gCAFUbAAUBjqQfB
4fOVpy+UleRg3rryyR29mf5CQvVRAFg5BBwANKLTI9UD58qVqu4qzFM8Hlvbntrel9FjBQBWCId8
ABrUcLG2/0x5rFQNYL6yyZgeKwCwQiQDAGhUpWr9O2dK13WnO7JNdXlaD4JaJlOfff+JepAolmK1
JWrPUo/Haul0OJ/l9rFaPR5+vMXvUlRPxCc/2Kx/bbFKNV4qx6Z6rIS70InhyqmRhR+nJ5lOpvKZ
IDbbF65MlMvj5QAAWGgCDgAaWj2IHTpXWl1IrWlLBLFmqKhQacmNr+2rJ+Z6CK6nBwazp84Fi6zU
1T7R2zPXX3WsWsucOpO+MBwsmvH+VeXO9mCOYuVK/vjJxPjEdI+V7pbkscHyheICRUWx2NpbNua7
CsEcFUcmnnnkSJh0BADAwtFFBYDGFzsxUjl4rlytNUPZ0fHVvXNPN0KxUldnNZsJFlM9kZhHujH1
xHixr2fx/noq+fw80o1QPZWc6O2++GM2Gdvak97SncosRJOgjnVd80g3QplCtvu63gAAWFACDgCi
Ibzr/p3TpWIl2mVH6/F4PZUK5quWSQeLaTJAmW8zmTAcqaXn/0e7smpu/n/w8Jf2PclLRzaxvS+7
pi1xjadBmdZsMF/X8lwA4LIEHABExkS1vv9MaWgiymVH49fUy6aeWNwDd5i/BNcivmgfLzb/Vw6T
lxeGNuHfw+rW1I6+dGd2/q8cu4a/zVhC1VMAWGACDgCipFoLDp4rnRyuBHDN0sn4dd3p67tTWUXJ
ACD6BBwAREw9iB0fqjw5UK7Vm6EkB8uuLZu4sTezri0Zb4YitgCwcgk4AIik8+PV75wplasyDhZA
PBbra03u7Et35eJTw/gCANEj4AAgqsbL9f2niyOlaJcdpXGkEvHNXeltPZlcUlsOAIgeAQcAEVau
BU+cKZ0dVZKDBVPIxG/szWzoSEo5ACBaBBwARFs9CI4MVp46X6orycECicWCVS3JHX3pnryxTgAg
MgQcADSDc2O1x8+UKlXdVVgwyUR8Y2fqxlXpQlpbDgCIAAEHAE1itFzff6Y8VqoGsHDy6fi2nvSm
Tj1WAKDRCTgAaB6lav07Z0oDY0pysKBise68HisA0OgEHAA0lXoQO3y+8vSFspIcLCw9VgCgwQk4
AGhCp0eqB86VqzUZBwvsYo+VlHMoAGgwDs4ANKfhYu07p0sTFWVHWWjP9ljJZJXlAIBGIuAAoGlN
VOv7TxcHJ5QdZeEl4rF82nkUADQQB2YAmlmtHjt0rnRyWNlRAIAmJ+AAoOnFjg9Vnhwo15QdBQBo
XgIOAFaE8+PV75wpFZXkAABoUgIOAFaK8XJ9/5nSkJIcAADNSMABwApSrQUHzpXPjirJAQDQbAQc
AKw4RwYrT50v1ZXkAABoIgIOAFaic2O1x8+UylUZBwBAkxBwALBCjZbr+08XR0rKjgIANAMBBwAr
V7kWPHGmNDCmJAcAQOQJOABY0epBcPh85ekLZSU5AAAiTcABAMHpkeqBc+VKdfG7q1SqwTUkKbHy
4o5xG6teU2OWWGXRPl5t/n81sWo1WKTw6hp2mFStGo8FAMACEnAAwKThYm3/mfJEZXEzjvCSNjFe
DOanXk+MTwSLKTFRnHeUECuW4pXF6uyTHB0L5isxOh4sjmv5VJmJ8Z196a5cPAg0HQKAhZEMAFaG
9Z3Z3uT8r0aItKfODD9y+Oy5kVK5uvwlRTu7W3/onhdvuG51Npue5VOq1drpEwNf+cK3Dux/Olhk
6zcd+MFX3tq3piuZmu1JQqlYfubp01/4u72njp8LFs2O3dfd9rIdPas64onZ3p4ZG5048uSJ+z/z
9ZELi/Vv/wd+aNf2m6/rXtUx+6cMXxh74rGjX/y7b5RK15oHxeOx9nxqS1/b9123KoDvur635euH
5xukAkRZrDT4TAAsn7t/8EdjsSZpplyv1xv5z/JPd/VvXtUSsPIcPTPyt48sei4Ay2jX+s6Xvqg/
gCmDY+WPfOVIEJGziwY/eZiT8M/y+X/4nwGwfHRRAVaEQia5sTsfsCI98tQiNiuARvDtp883Qusk
GkRHPrXBIQ9YkQQcwIqwfU1rXEG/ler8qKbaNL8L9nMusXt9ewCw8gg4gOYXJhs39rcGrFSLXTcU
GkHRfs4lNnTlO/OpAGCFEXAAzW9jT7415zwPgJUiFotpxAGsQAIOoPntXNMWAMBKsq2/NZN0qg+s
LL71gCZXyCQ3dKm1BsDKkkrEd8j3gRVGwAE0uV3r2ppm/DkAmL2b1rUH9XoAsGIIOIBmFo8F21e7
f8UCqE9eJNQvCmDuJvec+rOzABZfIZs0Xiywogg4gGa2ZVVLLp0I4NqEl6NT7YBiF7k+ZW6mcrHJ
vSj27CxMOQJYfEqNAiuKgANoZjvXOrEjKGSuMeSqv7CX0+QKIQezVp+Kxy5dE6YcwYJmHK1ZY0Vx
GcaLBVYUAQfQtLryqTUd2YAVr7v1mnaD8L775der7cLsfLcF0AvFFiomyyYTbfl0AC9gvFhgRRFw
AE1rx1rlRZl029beZHz+e8KMO5EGHFyzhdqJ7ryxL4AZGC8WWDmSAUAzCs/lbuhrDSAIugqZH3/p
dY8dHRwYnShVanN6brlaPzs8cdmHMql44lS4jAAAEABJREFUdyEzvZyIx5NJ1V64vJHx0kx7USGX
XtWWC+YrmYh3t2Zv2tizsbdteGxiaGRc7MYLTY8X+/DRwQCg2Qk4gOa0ta9VeVEuas2m99zQG8zd
wZNDn/v28cs+tLW/7WU3rr74Yy6d6movxOMaDfG9zgyN/dGn9l72ofDK82dfuStYCG0tuXw2fWF4
fKxYCuD5blrX/sjTgzUBGNDsNFcDmtPONUaHZQEMjEzM9NDF5hvTxkvlUwMXypVqAM+3qi2fS1/+
ltLgaHF4fMHyiGQi0d1RWNVRSCac4PE8hWxyy6qWAKDZOf4BTainkO5vV16UBXBupDjTQ13PDzhC
lWotzDjG3T/nBbasnrHK48ETC9xxIJtJ93e3dxRyihBxqd3rOwKAZifgAJrQzrWab7AwBmYOOHpa
L1M6oV4Pzg4OD42OB3CJTatmDDieOj0ULLQw2mhtya3uactn08rhMi3M/fvaMgFAUxNwAM0mGZ+s
GB/ANStXasPj5cs+1JJJpmYclSB2YWT87OBIve7Ckmdt7psxdT186kKwOBLxRHd7obezLaUCLlNu
1ogDaHYCDqDZbOtvS+l/zkK4QgGOF/ZP+R7jxdKpgaFKVUkOJvV3tsxUhuPc8MQCluF4oUw61dfV
3tmaj+uxsuJtWdVSUH4baGquAYBms3Od/iksjCv0T+luvXpL73Kleurc0ISSHEzZ1DvjV9OTJxer
Ece0MNko5LOru9tbcnoorGjxeGzX+vYAoHkJOICm0teWWVVwBs/CmFOF0cuq1etnBkdGxyYCVrzN
fVcow7G4Ace0eCLe1dbS19WWSbmHv3LtWN2WdPoPNC/fcEBT2bnWvSkWzJVacBTmMEzPwPDYwAUl
OVa6K7TgWIw6ozNJp5K9nW1h0pGI67GyEmXTiW392jkCTUvAATSPbDK+tbclgAVyduYaHB0tc2so
NDpROj0wVK3WAlaq1V0t6RlunZ++MD5WLAdLJhZryWX6uzsKee3dVqLd69oDeSvQpAQcQPPYvkZ5
URZMeMFZKl8+j+hsSc/j7nepUj01cKFUrgSsSPFYbHPvjE3MFrsMxwvF47HOVj1WVqKuQnpDdz4A
aEbJAKA51Ou71mp2y4IZuFIBjjn0T7lUtVY/NTDU3d6SzzbunfNKtVarBbWgXq3X6+F/auFs8pPX
6pMlRcKHwlu/tclNwnlQnVxZm1wzubL+7DyoB/VYLD55FyW8ig6zoET4U3h9H5usdjm9HK6cXDG5
HEwvh5nR9PbhNtMbNF9eubmv/fFnzl/2ocOnLuzc2BMsuekeK6MTpQsjY+HfcsDKsHt9+9GB8QCg
6Qg4gCYR3o9qzaUCWCDXXmF0xle+MFosVzoK+diiDds5XqoWK7XS5FQP58VKvVyplav1MLyoVINK
PZzXq9X65Jra1DT9Y0Ne34bBRzIeJBPx6XkYeoTBRzIRrpycEolYOhFPJWPpZCyTjKeTifTkcrgQ
a8B8ZHNfQ5Th+F5TPVZymfSF0bGRsWLACrChK9+ZT50fW8KOUQBLQsABNImdmm+woK5YYfRa21+E
l5HlSrWnrRCf40V4qVorFqvj5Vo4TZTC+eTyRLE6MZVlTIcaTVboo1qrh3+iYhjMTP00l6cG2VSY
eiSms49sKpHNxHKpRC4Vz6Yn57l0IpNa0hBkTXchDGUqlwuSTg6G+0R1GXuLTPdYKeSy54dHiyUd
qZpcmK7uXt/+hcfPBgDNRcABNINCJrmpW3lRFtLiteCYFl5DnhoY6ulsTSWfu6YtTSYX1YlyfTK5
KIURRrgcLtQnpoKM8ZIqpXMT/iYnrlj0JBYLcmH2kYlfEnzEwvl3E5B4mIwsYEOb8LU29bYfPDl4
2UefPDl44/ruYFmFe2NvZ9vYRHFwZKxa1WOlmW3rb/3KoYEwFQ0AmoiAA2gG29e0xg15yIIaGL78
ECrJRKwtnw4WQqVWO/TMYCyVKpZjI8Xq6ERlpFgbLVakGEumXg/GyrWxyWqyl8lBWjLxMDxtySQK
2URrLtGeS3Xkk6nkNTX62Nw3Y8Bx+NSFZQ84puWzmVw6dWF0YmRsQsjRrFKJ+I41bQ8fHQwAmoiA
A4i8MNm4sb81gIUzOFqcqR7F/CqM1uv1UiUYK4XX0vXRUj1cGC/Vx5+9plb1oEGNTuZNpe9ZmU3G
2/KJtlyyPZ9qz00utIarZh2wbu6b8cvq8OnhoGHE4vGO1nxLPnNhaGy8pFJDc7ppXfsjTw+qLQs0
EwEHEHkbe5QXZYENXFv/lDDOmJgMMmqjpfAieXqh7iqiOUxUahNDtdND4TX/s4NQxGJBGHN05JPt
uVRnOG9Jhj/ONJDwup62mcpwnAh3u2Utw/FCqUSip7N1vFgaHBqt2IObTiGb3LKq5cDp0QCgWQg4
gMjbuUZ5URbYXCuMhtd+wxP1oYnaaDiV6yOlMOIIWCHCv+sLY5VwCtOPiyvbsokw8uhoSfe0pnpa
07n0sx1bwuBjw6q2J09duMzrBMGR0xduWNsVNJhcJp3tSQ2PTQyNjNuvm8zu9R0CDqCZCDiAaCtk
khu68gEsqHMjEzM9NN2CIwwwRoqTicbQZK5RHS0FcKlwrwinowPPJmUtmcRk0lGYDDs2zhBwBJO9
VIYaMOAIpgbdaGvJ5bPpC8PjY0W7e/Pob8/2tWVODekoBzQJAQcQbbvWtS3gGAcw7QotOIaKiVNH
S0PFaq1ux2O2RovVcDpydjI4G5uYsaTF4VNDQQNLJhLdHYWWYun88JhauE3j5vUdn913KgBoCks6
/DvAworHgu2r9U9hgYXRxYWxy1+CJuKJE8PB4ERNusG8ZTMzlnE5fm643PDBQTaT7u9u7yjkhMvN
YcuqlkK6gSq/AFwLAQcQYeFpWc5pGQttYOb+Ken0wgwQy0oWj8VzmcuPxVOrB195/PR4qRo0tjDa
aG3Jre5py2fTU8VDiLB4PLZrfXsA0BQEHECE7VzrnIyFVK/Xz4/VHjs+Y8m9TMp4PSyA3MyNOL52
6Oxff/3UF/cPHDkz3uDdQBLxRHd7obezLZlwPhltO1a3Jf0dAk1BDQ4gqrryqTUd2QAWQrFcf2ao
8sxgtVgNTl+YsQBHNi3gYAHkstlg6PJ1RscnipVqcPjsRDglE8F1vfnr+/I9rY3bdCiTTvV3t4+M
TVwYnTB6UERl04lt/W37nmnoEjAAsyHgAKJqx1rlRblW4fXYudHa8QvVcH5xZak04yAR6VQmgGs2
GXDMYLw4UavX4rHJ++lh0vHEibFw6i6ktq3OX7cqn0g04pfedI+VfC49ODw+NhHmg76Zo2f3uvZ9
xy8EjqpAxAk4gEhKxoMb+loDmK9SpX7iQvWZC5Xxyvc+VCzPOMhFRg0OFkKYX2TTmYnS5dsKTRSL
+Wzu0jXnRsr/eODC1w8PbZls0JHrLDTifjjdY6WQy5wfHitXGr2MCN+jq5De0J0/OjAeAESZ/nZA
JG3ta1VelPmp1+vPDFa+dqR46Nxl0o1qqHb5a7NUMqnREAsll52xNdDYxOXL3Iap3P5nRv/mm+ce
PjxUatTyHJl0qq+rvbM1H/ePJWp2KzUKRJ8WHEAk7VxjdFjm49xI9eDZymhpxkoBxfKM/VMyKc03
WDC5bO780OVLHoxPTFzhidVa/dvHRg6cGr1pQ9sN/flEvOFyhDDZKOSz+Ux6cHR8dLwYEBEbuvKd
+dT5sXIAEFlacADR01NI97crL8rchJeF+0+WvvlM+QrpRqg4cwEO/VNYQPnMjF9iE8XiVat1TpTr
Xz104W8eOTMyUQkaUjwR72pr6etqy6S0touGWCymEQcQdQIOIHp2rtV8g7mZKNe+frR0Yujqrfqv
UIAjrQUHCycej88UmdWDephxBLNwfrTyv/aeOTHYuK0k0qlkb2dbmHQ0YEsTXmhbf2vGgLFAlPkK
AyImPPUKz8ACmLVKtf6Np6/ScOOiKw2hogUHCyo3cyOOseJsaz0WK/X//ei5s8OloGHFYi25TH93
RyFvEKJGl0rEd+gBCkSZgAOImG39beEZWACztu9EObwInOXGV6zBkQpg4VxpsNiJOTTKqNeDL+w/
X6o0aNnRafF4rLO1pb+7PZNWAK6h3bSuXWsbILpcJAARs3Odm0vMwYXx2rmx2V74lcrlmWofqDDK
gmt5/liwlxovTly1DMelRovVx58ZDRpeKpno7Wzrbm9JJFxDN6hCNrllVUsAEE0CDiBK+toyqwoa
OTMHZ0aqs9+4pMIoS2iyDEdyhjIc9XqxOLfKGkfPTQQRkc9mVne1t+azQo7GtHt9RwAQTQIOIEp2
rlXgnbmZffON4MoVRgUcLIJsdsbEdqw4t8Di7Ei5wXupXCoWj3e05vt62nNpPb8aTn97NrydEABE
kIADiIxsMr61V7tZFpECHCyx/BV6qUzMuUVGqRyZgGNaKpHo6Wzt6SgkVX1oMDdrxAFEk4ADiIxt
q1uVF2WuOnNz2GdKpRk7BajBwWLIZ68wkMrcynC055KFXCTrd+Yy6f6ejvZCTsjROLasaimkEwFA
1LhUACKiXt++2uiwzNn6jsQs7w2HF5OlSuWyD8Xj8WTS0A8svEQikZ5h15osw1Gaw+CvN66NcAO3
WCzW1pLTY6VxxOOxXev1CQWiR8ABRMPazny38qLMXS4d37pqVpdMpZkLcGQ032DR5GbupTL7Mhwb
e7LbVke+B58eKw1lx+q2pAsFIGp8bwHRsHOt0WGZp3Udie781Y93xSv1T3FXmcWSy8zYS2VidmU4
cqn4929tnooJeqw0iGw6sa3fkReIGAEHEAGFTHLLKuVFmb9da1PrO67Sn/xKFUYNocKiyeeuVIYj
uJq+9vSrb12VSTXVGd10j5X+nvZ8xj+95bR7XXswl0IwAMtOwAFEwPY1rXEtlrkG8Vjs+t7UztWp
K+xHxdLMY8TqosKiSSaSqcTl07darVYsFq/w3BvXtLxyV3euSYtBJhOJ7o7Cqo5CUnnpZdJVSG/o
zgcA0aFkGtDowivSG/uVF2UB9LYmWjOxwwOVk0OXGU2zVNKCg+WRy+bKoyOXfWisWMxkLlN+qKc1
ddt17avamn/PzGbS/enUyNjEhdG5DSvDgti9vv3owHgAEBECDqDRbezJt+ZUQGBh5NLx7f3pDZ21
Q2cr50afiznCW+WVWvWyT0klk/G4G8gsonw2OzRDwDE+MdHZ9rw6CB355K2bWtd354IVIxaLtbbk
8rn04PD42EQxXBGwVDZ05TvzqfNj5QAgCgQcQKPbuUaRMxZYIRPfvTY9OF47dKZ8YWLynvDEzBVG
0yqMssjyuSsMpPLczfOWTPyWjW3XrcrFVmSXvUQ80d1eKOQy54fHypVqwJII06Xd69u/8PjZACAK
BBxAQytkkuHtowAWQUcu/uINmVK1duJC7VtHZu6fogAHi2y6DEe5epmL9lqtVq+Vt6/r2LY6356X
tQWZdKqvq310fOLCyHhNj5Ulsa2/9SuHBoqVWgQhD30AABAASURBVADQ8LS5BRrarnVt4e2jABZN
OhHf2JVsz8547p5WgIPFl83OOJbKi/rTt21pl25cFB4TCvns6u72llwmYPGlEvEdmlICESHgABpX
PBZsX+2kiqUwMDJjFxUtOFgC+cyMvVSOnh0OeIF4It7V1tLX1ZZJNecgMg3lpnXthjIDIkHAATSu
LatamnX4QxrN2eGJy66Px2K5jO6cLLr8zC04Dp0YDJhBOpXs7WwLk46E6+/FVMgmwyNyANDwnLQB
jWvn2vYAFt/IRLlSvXxn/o6W9A9dnx8v1s6N1QbGaufHq9Wa6ygWRiwW9BRSqzuyazvTPW3p3/vE
qXBXfOFm4cqB4fGu1hU0bMrcxGItuUwuk74wOjYyVgxYHLvXdxw4PRoANDYBB9CguvKpNR3ZABbf
FfqndBcmd8JcJr4unDqDer0+OF47P1Y/N1odLipwyHwUsom1HZnVXZnVbZl06rm2tNf1t3/rqcuP
VXH49JCA48ri8Vhna0shlz0/NFIsG2Nl4fW3Z/vaMqeGREhAQxNwAA1qx1rlRVki54ZnPGXvKjyv
imG4T3bmE5354LqeyQPoaKk2NFEfHq9Ozkt1QzpwOfW2XKqnNbWqNZynO1tSM3Wm2NQ7c8Bx6sKL
t/QFXE0qmejtbBudKF0YGavW/INcYDev7/jsvlMBQAMTcACNKBkPbuhrDWBJnB+9QguOKw3T0JKO
t6SD1W3PVooZGq+OlOqjU9NYsTZRCViB0sl4Rz7RkU925FPhvLstnU7MquTZ5r4Zayo/fUad0VnT
Y2XRbFnVUkgnRkoayACNS8ABNKKtfa3Ki7JkKtUZx4jtap3DOJRtuUTbJd0IKrUw5qiPlmujxfpY
mHoUa+Mij6aTTcbbW5IduWRHS6p9MtRIzvu7q7c9n0snx0uX2UtGi3aduXmux8rwaLHkt7cwwt/q
rvXtXzk0EAA0KgEH0Ih2rjE6LEtnpmEmW7PJQjYVzFcyHmvLhdNzd+9rtfp4OYw8wryjNl6aTD3C
qVwLiIREPGjPJdvyybZsmGUkJpdzyVRyIQek27a285HDZ164vuUa9sOVbLrHythEcXBkrFrVY2UB
7Fjd9rXDAxXfWkCjEnAADaenkO5vV16UpbNzfef+45cZiXPHuq5gQYX3P1sy4RQuPheplKv10WJ9
olIvluvjlWcXJio1w7Uso9ZsopBJtIRTNpwnC5l4ay5VyC56s7KX3rjmsgHHS7YqwDF/+Wwml05d
GJ0YGZsQclyjbDqxrb9t3zNDAUBDEnAADWfnWs03WFLdrdnbr+998MDpS1du6WvbvWmBA47LSiVi
HfnLZBlh8HEx8iiV6uPV+kR5allz+wWSTsafTTEy8UI2mQ/nYZaRTWRT8eWqcLymq/DPXnLd//ra
k5eu3La28wduXBNwDWLxeEdrviWfuTA0Nl4qB1yD3eva9x2/EKgCDjQkAQfQWJLxYFu/8qIstZs3
dXe1ZA6eujAyXukopDf1tG5YVQiWVRh8hNNMH6IcJh1hAlKtTy2EachkIFKu1SvVeqUWVKqTFUBW
ZinAMLZIJ2OZxOQ8nQrn8Uw4peLZVCyXngwvcqlEPtO4JX6+f9vqzpbMg0+cKFdqyXj81i29uzev
ClgIqUSip7N1vFgaHBqtGGNlvroK6Q3d+aMD4wFA4xFwAI1lW39bKrGQfdphlsJEY9lDjdlLJWPh
1HK1zWrVeqlen8w7qkG1Vq/W67Uw/qjHalPL1VowtRCEU7g+3CC86KsFQb0WhBd/4XJ9UlCfvFMb
m3ziIlwThv/c47Hw/noQD6bm4XJssi/P9MpELJaIx5KJWDI+OSWmQp9kIh6uTE3+GF6yxsP1k1lG
MpGZ/J00w7fHi9Z1vWjdUrQeWplymXS2JzU8NjE0Mi7kmJ/d69sFHEBjEnAAjWXnOv1TYMHEE7Fs
ELv2o30unepqL4S5w/SP1WoYhdSnw5HJTKQ++WMYi0wtBFMxSD0W+25aEYYUsWAqsQhTjPhUbBEk
5Zgsn1gs1taSy2fTF4bHx4qlgDna0JXvzKfOj+nsAzQcAQfQQPraMqsKcxiVE1ga46XyqYELPR2t
qeRk545EIpYI9MAn2pKJRHdHoaVYOj88doWxonmhMCHavb79C4+fDQAajPsnQAPZubY9ABpSeAUY
ZhwTbnfTXLKZdH93e0chF1M1cy629bdmmqJHGNBkfDEBjSKbjG/tvWpJAWDZ1OvB2cHhoVF972kq
YbTR2pJb3dOWz6aDQF2OWUkl4jvW6FIKNBwBB9Aotq1uVV4UGlw9iF0YGT87ODJZfRSaSCKe6G4v
9Ha2TffD4qpuWtce1+oFaDCuJYDGUK9vX210WIiG8WLp1MBQpboix6GlqWXSqb6u9s7WvB4rV1XI
Jres0u4SaCwCDqAhrO3MdysvCtFRrlRPnRsqlisBNJcw2Sjks3qszMbu9R0BQCMRcAANYedaXXkh
Ymr1+umBodGxiQCajh4rs9Hfnu1rc3MCaCACDmD5ZZNxzVwhogaGxwYuKMlBc7rYYyWux8oMbtaI
A2gkyQBguW1f0xZXqQwia3SiFE4BsPKE9ycK6cRISUUeoCFowQEst3p9l/4pABBB4f2JXevbA4DG
IOAAltmG7nxrLhUAABG0Y3Vb0iUF0Bh8GwHLTHlRAIiubDqxrd+hHGgIAg5gORUyyU3dyosCQITt
XtceqDQMNAABB7Ccdq1TXhQAoq2rkN7QnQ8AlpuAA1g2YbKxfbVGrQAQebuVGgUagIADWDZbVrXk
0okAAIi4DV35zryS4cAyE3AAy2bnWnd7AKAZxGIxjTiAZSfgAJZHVz61piMbAABNYVt/a8aAscCy
8h0ELI8da9vCuz0BANAUUon4jjVKawHLScABLIN4LLihrzUAAJrITevajY0GLCMBB7AMlBcFgOZT
yCbDQ3wAsEwEHMAy2L2+IwAAmo5DPLCMBBzAUusppPvblRcFgCYUHuL72jIBwHIQcABLbedaFcgA
oGndrBEHsEwEHMCSSsYnh5ELAIAmtWVVS0GlLWA5CDiAJbWtvy2V8M0DAE0rHo/tWt8eACw5lxnA
ktq5Tv8UAGhyO1a3JV1nAEvOFw+wdPraMqsKCo8BQJPLphPb+t3SAJaagANYOjvXarAKACvC7nXt
Qb0eACwhAQewRLLJ+NbelgAAWAG6CukN3fkAYAkJOIAlsm11q/KiALBy7FZqFFhaLjaAJVGvb19t
dFgAWEE2dOU786kAYKkIOIClsLYz3628KACsJLFYTCMOYCkJOIClsHOtUuoAsOJs62/NGDAWWCq+
boBFl03Gt6xSXhQAVpxUIr5jjZscwBIRcACLbvuatng8FgAAK89N69qdBQBLQ8ABLLJ6fZf+KQCw
UhWySQ05gaUh4AAW14bufGtOBXUAWLl2r+8IABafgANYXMqLAsAK19+e7WszmBqw6AQcwCIqZJKb
urVKBYCV7maNOIDFJ+AAFtH2Na3KiwIAW1a1FNKJAGAxCTiAxRImGzf2twYAwIoX3vDYtb49AFhM
Ag5gsWzsUV4UAHjWjtVtSRcfwGLyHQMslp1rlBcFAJ6VTSe29Ts3ABaRgANYFIVMckNXPgAA+K7d
69qDej0AWBwCDmBR7FrXFospLwoAPKerkN7Q7f4HsFgEHMDCS8aD7au1QQUAvtfOtc4QgMUi4AAW
3ta+1pyh4ACAF9jUbbxYYLEIOICFp7woAHBZxosFFo+AA1hgPYV0f3s2AAC4HOPFAovEVwuwwPSt
BQCuwHixwCIRcAALKbwhs62/NQAAmJnxYoHFIOAAFlJ4QyaV8MUCAFyJ8WKBxeA6BFhIO9dpcQoA
XN1upUaBhSbgABZMX1tmVSETAABczYaufGc+FQAsHAEHsGB2rnUrBgCYlVgsphEHsLCSAbDc6s1S
ZOvz+0+HUwAAMGtNcyIELLtYafCZAAAAACDKdFEBAAAAIk/AAQAAAESegAMAAACIPAEHAAAAEHkC
DgAAACDyBBwAAABA5Ak4AAAAgMgTcAAAAACRJ+AAAAAAIk/AAQAAAESegAMAAACIPAEHAAAAEHnJ
AFhWX31obwAAQPTdtueWAFg+sdLgMwEAAABAlOmiAgAAAESegAMAAACIPAEHAAAAEHkCDgAAACDy
BBwAAABA5Ak4AAAAgMgTcAAAAACRJ+AAAAAAIk/AAQAAAESegAMAAACIPAEHAAAAEHnJAFhe5x78
d2/+nb8feG7F+tf//vvfvq0QlB77wC/9wkeOX1yfuuVtH/5P9/Rnpp/17Y/+wZ99/KHD59O9u1/x
2rf+3D3bW4N5OvfwH//WBz6193R6w543/8Yvvm5nYXr1yc+9/51/8NlDI0FQWLt7z91vePurb+tO
BwDQQEoHP/BrP/uRw5euevZwOTJ1eO16059+8LUbTt73a2/+wMFbfvFD//nu/iAY+OIfvOXXv3T+
uWf0vva/vPtf3lqY3bu09O3YecdrfuLNr7pu+gmlIw/88bs+dN++waD/ltf96tvfenvnd5818th/
f+/v/vlDT4+0bPmRn/nNX717w+QRvPTYe37pFz52PLXnFz/8O3sG/vzXwgP9847vlzPy8Ife8q8+
feq5FR0v/50/+s2XTb3R8JOf+oP3fvDzh0cLa1/6029/x49vK1zylOA1/+FDv7rr+X+wU/f98i/8
3t5t//ovfuvejd9zWL/cB546S3nsZb/1oV999hd08m//41v+4Ni9/+X337qzUDrx8Mff8+Gps5HJ
U4XX/cyr79h4pVOFkYff/5Z/9dlTl67quuPf/8Wv3lE49alf+YV379v2f330XfcUnvzgv/zXfzlw
1+/9xdtv6w6CE5//tTe892ul555x48+9+49+6rorvc255/7qt176Wy0e+/i/+qX37StfXLHlje9+
/9u++1KXPbM6N8NedO6Bd77hD788cum79r76v7z7l6+0FwFLQcABjaFww8tfsa1r8hib2nBn79Th
Md2/596fLD3+yN/ev3+k9yU/sufmW28oTB+ni09+/Ld++0/3lidPs/pTJx9+8ODAXdtb55c+nL//
D97zib2j62/ZWdr70Pve9VdbP/iWmyezktLAieMjXTe8dE9vcPLRL3/+w0fTaz/0ztu7AgBoHOmu
Pff8ZHBs5MjDn37geGrrHffe2tu1Y+pwOXKVZ7bsuOOeHZMZQTq97ubVszqGrt9z1/b0sa8+8NAn
jpS23vJv7wmfFR6R3/WeT4fXzOlUcHLvX/7WB7b+xb+9a/XkxgNf/LN3vveh80EqFYwe+sx7/133
uj9627aLl7/lAw8fPLn55N7TwaylNuy55/beyQ+a7r15Y8vUupFH/vwP3/354+G7p0aOf/m9f/jH
G3//Hc8lLHNz+Q+c7uzvSn313PnJ+x2TW5VKw+dL4crwrKN47FPv+o9/uje9Zc8dt6UHH9t735eO
3HXlgCO9+vbXvTF98tyx+z+z93xh5w+/anNX/84Ns8lEMEjTAAALUUlEQVQEunb+8Cs2T26Y7tx6
S+c877dkOra/5idfu+Hb3333G7bv+e5LzfXMqrD5np/+sf6Tg4999yRtQ/e621a7DwTLT8ABjaH/
9jf84vPvM4RH81vveeuOnR/fd//+I5vvedtb7up+dv3I3vs+vrfccucvvv+3p+6uFMPTjvkeU088
fN/ewZY9b/v937lj4M/f+Qsfeej+fT9x8+3hKUR6+0+9669+aurtHv5vv/Qrf31ypBwAQIOZPFbe
Gow8+J4vPXC8cPu9b33btlkeEftvee1b33bdXA6fHVtf86Z3vKx03y//69976PTRc6VgdXrkwAP3
7St33v1vPvQbe0Y++dtvee/Dn3rw2B0/ui4dnPrq34Zhweaf/a//4Q2rn/jdt/72Zz/3+YNv3Hbz
s80tW/qCw196+NGBcy2d6cGrRTEX/6Svfuvbn98c49wT933xeND/w+/+4M9vPfHffulf/PWXPvno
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
AAAASUVORK5CYII=
```

## File: `reference/1440x900-scene.png`
SHA-256: `61488c98c785e45d687fdbbe66b0302d3922fe157d41eb5940457053a6daba4e`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdC2CT5aH/8aeXvG2T
9Ja2NOWScilgi5Q6pOIobpZt1E1wAxzKcF6O4JngOYIbuD+iTsY5g52J50zcATwqm8N5RKfgtrKj
dUoRLCKlSosQwAZpA23Tpk0veZM2/zctYGlLm5be3vT7WVaTJ0+SN2/e0jy/97kE35Q2XQAAAAAA
AKhZoAAAAAAAAFA5Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACq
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
PQIOAAAAAACgegQcAAAIAAAAqB0BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoR
cAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwA
AAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAA
AABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAA
VI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj
4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgA
AAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAA
AACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAA
qB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpH
wAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAA
AAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAA
AABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAA
UD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSP
gAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AA
AAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAA
AACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAA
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
pgoAAAYHNQUcV6SJnbtu/XLj3lXLXs5vOTmvMS3d/OQCx8v3r86xuLQZq9av4nQ0twAAEABJREFU
Ty/e8npdxpypSUadI2fTv74W+/P/XChlv5xnmJWVnhgjyaWFe7duejnnpKvNc0vJs5/bdNd4SYhF
v/jLIqVAPrrtyYdfKb9wr2n68mVzMtMT9XJJ3isvPr2zyHbxCQxTMpcvmZOeFBcuyRWWgp2bX9zZ
UQcQw4ylz61NLdyw5qn37N7g5v4nf7cosTR744MbC5Rz4/opi5/bMNO6ac1je8pl7yCLecuXzEwz
RYWI2tLCQzs2v7yrpQOLbtzyzWuybHtespjmZiYn6l2HN61ZU3j5Gxk1deW6ZbfoC377b/9n+pef
32ZSyu77w577lP/U5G15cO1eR0rmPXNuTEszJRp0TkeZpfDAjs1v5JxpvUM0psyFS+fPTE+KUrKl
Xdu2bH2vvMMuLVJ88oJlixekJcbohdNWnPvKlqdf77gvguHmZc+vTspbt+ZXSlB16V2YTXOzlHch
1ViP7Nr84kv7ymXduJWbf9F+my0uoR83femyhZkp3v1cYzmZs/2Fre+VtnutyMzH1j+RGSVE3M9f
efnnSoFt/5plmy0td+oT5z586wJlv0l1J3LfeHpTTmHtV4dWxpJ7lyp3GSThKDua8+rT267QAUSX
kHn3wkUZyeONyt4rMecXZL/+xq4jzZ+OJjJ9weKl86eOV55ErjqRu/vZzXvyK1u9xN2Llyrv16Dz
vkT+oexX3lA+1sv2jNCmzJ6z4ObUlJTEBO8uLSlUnmTbXh+7ohiSZy5dNi/jwqF4Mm/P7pd2Fli9
H6wmafbi5XdPTTE2H1H5Oc9ueiO35RPv0Wdx5WO+g9/BBzccsroEAEBtAjq9CQDAQPKLgMMXhuvv
mV+0a/P6X5ldesluEzOVZvj4rDly9htPLSmwGacvXXHXoyvKrKvfLry80ShbDj27afjKFbOkvD9s
3VMqe8fCKD+bR8oYpi5fnWjO++ClzfuV9uctS5bJ1jW/es/bojNMWbhxw5zxjqK/7dxdWBmXPjvz
gXWr9KvXbz3Str+Jw1xgdkxPmjJc/57doYlMSYlVChOSko26AlutxpSSZJQtu5pH3xhnLN64bpbe
vH/X5gJLdHJW1k2PbIgUK57ZdSGUkcLTZt+jP7B17ao8h1bvsLtaTcmgHzdz5bp7M+QD/776xeyT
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
Kdt50P7MhtmLMrPzXinVm5JMoiR728tbL/Yfyen43bose15ctefird17DDOWPrd2elbS7vyDl7bf
nrvtxa377Mq17O2vpqT9LKPlzUrtdtTB9juqrdKcFy90Gdjz8q/0w59ZMmdu2oGnD9b5vlWWQrPF
Iae33oE6ZS/NHi8f+c3qZ3Y1n8bPzilaufnhuXdOzS7cK/u4K1zl5sJykTUlybCnUI5NSYmtMR+x
GRPTkiJ3nbSbpiQZZcsus/3yDKKjjREt40GucIS4tGnz56XrvT13djQHWLuyP7ZtWjP3zlkpea/m
d5pw2E6azTalkV9lzj/UuuPGVzo4ujRJre43pmctSBMfbVr/2O7mMCX7QP6KJ9dnzsvcvXHnSU1n
G1arTZmTlSKKfqvkbi17OLfo0c0rZnUy85ej6KXNb2R7E43yHduy0zfNyUyPzT5TKvv0+9XZW255
Tac156kVLc9woFBe88yCGzOS9hQecRnS592TEVW8a31LaiN2H8g7ueqZJfPmphS07ksFAFepsr6p
weWdkiOEKTngdy6NWCmpbpQbmQUDwFDhn3/RJWNSmkmyFhZc6tNuMx/Kt15eyVGcV3jhfLtsKym0
1OqNsYYeT/PsXYnj3o1bN73dvPLF/21/4AaDZDDG6TVCMiVnJOlK8w/kt2vQGpKmpxlqC/d81ffe
Yd6fbxGmaclGjXBYzBYxfO6KZSvnT02J7mwuaynaNPfBh5/fseXvzStu/HndTQmS1mjUfvVuHCX5
FvvF62UWm0t5s3rpwo6yXb6jCq2iU7XmfeaLAyJclsKPLSIybVqCvgdb1bqyMTkjRarIy8m7mDHI
lebcfLuUlJpk8H1XuCxHzDYpIT1JKym5hsllfm9vnlWTNGW4XheZlJIgrOZLm961Kx0huti0lNgQ
a1H+pe4EtZbc/PIQU2qKqa9nmNcqx0aMbMkrvBjTuOyF+4oq9KaMlEip8w3TJaSnxQrrkUv3yjZz
XmFVJy/mtBRd2l2yrdTq0BhHRUk+/n75wFr48cVncFmLim0i0mhQoiVt0ozkBLk4e4/5Yu8WlyV/
v0WOTZsWyzzsAHpXvdtz7Lxc3UBnfvij5hErk+JDhkcEkeEBGCL8sweHJCmtaNlxrvars+lyrcNx
+bl1ua5Vgct7VerxWuWalAXLH19isuYeyH6v2Gy1O6SEuUvuSJI0LRujl2SHrbbdqX2NZNBJQnfd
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
AwAAAAhP4AAAAADCEzgAAACA8AQOAAAAIDyBAwAAAAhP4AAAAADCEzgAAACA8AQOAAAAIDyBAwAA
AAhP4AAAAADCEzgAAACA8AQOAAAAIDyBAwAAAAhP4AAAAADCEzgAAACA8AQOAAAAIDyBAwAAAAhP
4AAAAADCEzgAAACA8AQOAAAAIDyBAwAAAAhP4AAAAADCEzgAAACA8AQOAAAAIDyBAwAAAAhP4AAA
AADCEzgAAACA8AQOAAAAIDyBAwAAAAhP4AAAAADCEzgAAACA8AQOAAAAIDyBAwAAAAhP4AAAAADC
EzgAAACA8AQOAAAAIDyBAwAAAAhP4AAAAADCEzgAAACA8AQOAAAAIDyBAwAAAAhP4AAAAADCEzgA
AACA8AQOAAAAIDyBAwAAAAhP4AAAAADCEzgAAACA8AQOAAAAIDyBAwAAAAhP4AAAAADCEzgAAACA
8AQOAAAAIDyBAwAAAAhP4AAAAADCEzgAAACA8AQOAAAAIDyBAwAAAAhP4AAAAADCEzgAAACA8AQO
AAAAIDyBAwAAAAhP4AAAAADCEzgAAACA8AQOAAAAIDyBAwAAAAhP4AAAAADCEzgAAACA8AQOAAAA
IDyBAwAAAAhP4AAAAADCEzgAAACA8AQOAAAAIDyBAwAAAAhP4AAAAADCEzgAAACA8AQOAAAAIDyB
AwAAAAhP4AAAAADCEzgAAACA8AQOAAAAIDyBAwAAAAhP4AAAAADCEzgAAACA8AQOAAAAIDyBAwAA
AAhP4AAAAADCEzgAAACA8AQOAAAAIDyBAwAAAAhP4AAAAADCEzgAAACA8AQOAAAAIDyBAwAAAAhP
4AAAAADCEzgAAACA8AQOAAAAIDyBAwAAAAhP4AAAAADCEzgAAACA8AQOAAAAIDyBAwAAAAhP4AAA
AADCEzgAAACA8AQOAAAAIDyBAwAAAAhP4AAAAADCEzgAAACA8AQOAAAAIDyBAwAAAAhP4AAAAADC
EzgAAACA8AQOAAAAIDyBAwAAAAhP4AAAAADCEzgAAACA8AQOAAAAIDyBAwAAAAhP4AAAAADCEzgA
AACA8AQOAAAAIDyBAwAAAAhP4AAAAADCEzgAAACA8AQOAAAAIDyBAwAAAAhP4AAAAADCEzgAAACA
8AQOAAAAIDyBAwAAAAhP4AAAAADCEzgAAACA8AQOAAAAIDyBAwAAAAhP4AAAAADCEzgAAACA8AQO
AAAAIDyBAwAAAAhP4AAAAADCEzgAAACA8AQOAAAAIDyBAwAAAAhP4AAAAADCEzgAAACA8AQOAAAA
IDyBAwAAAAhP4AAAAADCEzgAAACA8AQOAAAAIDyBAwAAAAhP4AAAAADCEzgAAACA8AQOAAAAIDyB
AwAAAAjv/wEAAP//hUS5AgAAAAZJREFUAwB5TYds6NG5FAAAAABJRU5ErkJggg==
```

## File: `reference/390x844-demo.png`
SHA-256: `acfd2d81d50e9308bad46b2d1f5a8ae8246ed68c18ea5bdfbc39aa336e8f15a9`

```base64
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
cNFHuz/+BJ8Z6YqpK4rFadnYxEVLRjFQ/2HLi54RlrruzI5tznN17hh56sHDxDP5nRn85pyyBWEB
2O6E7cWIxjdxdXVaVuh67Lr9hcygsFE8Ng0pcpOPSbRsQzVG6qwju2MlrFmr5wSaqbqEkeVEU+Qk
J6XRfAlHL8vDz7HzM6AJJi+IylyxffmctMjosX6ESaKQiFIlysBlS2Pa2bbmir2zy2RElrpnl/Os
sU4YXp6691QpM/Sj9vJn6Rg2e2bqgr0rZhVHRIUH+rJoeJn4nKiQNmFtO9sQLzi5YZsI44eG8Z1o
SFOYFCdW0EP0Udrx3uSQ5jMxxP3Xn24g1oQov6Y1uCxp14Yk5BMeFOhKR+ry9KPplTSvaa5UBHQM
+Xojbb3nfrqVu+/AsYtxWxKJFhnFkS8MiwrtyDWIYU5h8yLVx3et2KeL5jg8fOHWReEGO4ImeHXt
MnzPgc0T9hFODfrIKXMWu8btKWja0TVsybKyPQcSNryv0hrHJTmGLdtKc927Y9/m8zii0HQBL6M5
FNS/YOyx879kOu/YZcgJ1YUf9mHszDCTmOCYq+75/0eahsoPDzAdUtxJWTXQPVypWZkpsSn6oTQe
fiFLN06LMoSo1Chyc67m+nXknWOGzlw570AsUaQKrem4pI4h/FabvvA4vOdoauymU0Q+qFx+SFRk
ANuM7Wam2Du9TPp9KMOjZgZUJHz4vlx/jmEfLpsTYs4OwjwjN8bSD+39Pjlx75mjxG/WcKEwMspM
6FCM6cxlpokvJnxyVDeczcVXMPfTyZFBjr3Moa6nMiiQ+9MNLCSyJVwzRuN6s1Gq+OjekzKNlkZk
JuLDZZM7GlEFGHi8Q0sahkpGfk6oCYSD7TY12Ttmrc8ate7LRRBEt89QFyS8NzeONq9pnAegB0JL
Al2jLsksxATTpniDHvUJeEVRXklx+sGEG8zQLWNBjx4UkKQnDprfa1/GIaCPwAsTty8+Ws7wCHln
/czAHrjVAfM83g03AADITC8abjCFGwAAJAIkCQAAEgGSBAAAiQBJAgCARIAkAQBAIkCSAAAgESBJ
AACQCJAkAABIxGMlSa2CduF5e98eN2FbenXX+3Uehkx9aderY97ckdmrIGU1Rcnb/m/OhJgxwS+N
W5IiQw+IOi8p4di5ov4OF9c+Ulvv6CLIGgD0nMfqhRKMzuV70zgkmttBlnZ4T2Kxz5Q5s4ROTI7z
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
```

## File: `reference/README.md`
SHA-256: `1e049fc4977872b144dfc6b9eaf6d497cc700ab66e9fb0ea94a064b2c8cbe3f6`

```markdown
# A Room for Every Hour — screenshot references

Headless Chromium 159.0.8154.6 on Linux; device scale 1, en-US, light color scheme.

- `1440x900-hero.png`: desktop opening.
- `1440x900-scene.png`: desktop plate 03 at 62% progress.
- `390x844-demo.png`: mobile activity with its second comparison selected.
```
