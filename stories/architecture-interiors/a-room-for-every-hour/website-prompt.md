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
SHA-256: `d7f4dbb516afba216c5efe0b1afb321b0aee292b1ca0579c1bd15a18f8c61acb`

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
SHA-256: `3ee9ad26c6ec7f0af8f218af4345d6fbabae231dd36a4027c267754bc726daba`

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

let pending = 0;
function schedule() {
  if (pending) return;
  pending = requestAnimationFrame(() => {
    pending = 0;
    apply();
  });
}

const root = document.getElementById('root')!;
new MutationObserver(schedule).observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-progress'] });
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
SHA-256: `078503e9746efc5b91dc156f36f76ea63a967b12ccc659bd5df2ed5f5eda7d53`

```json
{
  "name": "scroll-studies-a-room-for-every-hour",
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
SHA-256: `e838c352eeca7abf5f67a4a176a947a5f783f77aa4b436e7c17e3da92e6c3b67`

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
SHA-256: `948178b7930919f9c2db0f688b6c26dd6acce69b582feb31e28d28750715d5cb`

```base64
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
72b6rWrvLS0tnTF14aw5k2vRj4MGbSuXrX8ge6CqAL26WrL881rkblbWHWfODl69YqOqAhdi4+fP
WTZn3ic1Xb/jwYOHa77ZePZMLEOZ/00eU9Pp+qDpwMnZOMyYOp+8XOK7tVwrUXN8MxP3Ht3ob2bm
Yj6+XhxuK1I/WnFaLVs579NPvigullZbgKYSM6Ys+HDs0FFj3ie1svfnX3eomPWJtq8s/Xoe83zA
uo7+Se0/8F21y9VR/Qf6a2UZYAAAaPh0ZplYej20cnk1az1W276najytEc9o8dLZpB7QyxdVqxg+
fapoYCHqtGnDM29vVnW7nb2tJnNSai40JOL3syqrDSWP5H+rmxBE7XBlD093GkwQLdm1Y7/aiTba
tjV9w7SNqnvf9e8d0L9P+c80g1g0f8Vff15heDa/vj4zPvtfi5Yada2nV6hbN+06evgEQxnbN61W
rP7CiGdIauv8uT+Wf7mWYawTffKFX87UfEBy8tW/l335rarxBaTswpHWXfup69NLryxV9RC+k5P7
T57KWRjeMGnT1rz6mbHGjBvh7OKotLHkUcnns5ZUW/7+fSnDJJT0c6THv9q73u7pOmzEoKrb13yz
Kft2TtXtar/L9o5vNlfRo2HOvGltzbW8rDjN9b6tsjz2C7U+/hVV/O6o0mBPzguxcb8eCK32rqKi
YoZlLGjN0OZNNb36+wb4NJAkve6/0hsIbS0T+8LF2LgFny9nLrNz9wbLThakPmVlZs/5dHEu45Q0
HToKZs+dSv/cE43Rr8n36368/nd6tfey9dir137JcDzr41f3C59M/7iTtSV5Ke7dkwwdNO4p/e2s
WrNmzQ6H7dLiQjkAANCQ6Uy0/6ikhLmvckWqSpry3yD148njJ5rvXrXoH2l6q7q9ZcuWRKvu5Ijr
uKtqH97BUpvXi0FD+x/aH/rw4SOGMnfu5NKbqnu7Ojm8+Jk2qX2z9ssVX62L+u28qvKnTkb9cSHO
u4+nX1/vN1XPjZKRkRUR/ht9ngJJIVHNzd1l6ddz2Xp1mgbK6523TTZ/PefTJcXFxdUWoPvw2bRF
jl06v9vX29vHg77NaovRmOBsdOxvkedECVcYrgj1WrCXrVjQzdWJqEOv3Wt3OtELaFXX0EUFRVU3
Pvn339q90KOHKn91qOr1k3b9hiar81RFqxxE5W4wncC1Q5+z1t9lhuNfUcXvjioN9uSkr1u74/NQ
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
ZE5eZaK/JQAAAABJRU5ErkJggg==
```

## File: `reference/1440x900-scene.png`
SHA-256: `3360d6ec841259f56635acbaa2d8d4083e6149750427e59a60c79f20c9f93fb0`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdC2BT5cH/8aeXnLZp
ektbmnJJuQSw5VZFKo6iszip28AN8GXy4kRfwU3wfQU30D+iTsY22Ku4d+JeYJu6IcwNnYLOsleL
ShlYBEqVFiFcGqBNaZs2bXo76eV/0kItaWnTUkpP+v0sq8mTJ+ecnJzSnN95Lv63JU4WAAAAAAAA
auYrAAAAAAAAVI6AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoR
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
gAMAAAAAAKgeAQcAAAIAAABqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQc
AAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAA
AAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAA
AFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADV
I+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4
AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAA
AAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAA
AKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACq
R8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFw
AAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAA
AAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAA
AFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABU
j4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPg
AAAAAAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAA
AAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAA
AKB6BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACo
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
AElFTkSuQmCC
```

## File: `reference/390x844-demo.png`
SHA-256: `7e9d33f95f52bd922dbaa84b8805ff4c99a333a1368996be83bcc989ff59d86d`

```base64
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
BHrBq3KTjn6XlH6tXIGoHK6vf+jsOWFscd9y2Havd38617ktQ4qCqE3vJlKXRW+JcMJkeaknj51J
E5fKcaqtl7dfaNj8aXwmLKlunKGr35jXpwNkzXftHexM2/fu7fy0JGGzR3iYvg3cVJIen3ql+P9+
Lx0+LuKVUB+sNO1scg7ihzw7Qr1TXe6hZRuOFVj4Tp0ze+az9rfzkmKTr9kJnnMbNrTbCbRJ5Qmr
7Gct375xXoSXMiP2xOki1nNBzjRCbJtq/pcorHV4NmzG88+NZdytLTx3Kk3q9K/nnGmWI7muNMn/
/sD9lq9cNScsLDzomTEjaHerM/ZsWPethC2YPHf+i8+Ptb1dfK3W7tl/Oln2kueul138a4IwLz87
57bt85Fh/7RT/nn2zE/5ddfOpZU6Toic6m+PF6R8l3HbK+SfmtUuZVlfv/vuf0vt/jV38YznecNq
hclxZyrZwQJXa9pwrCLtZ7HCbcJzzpbaxKUXv42+qApc9v+eI4q0p7KSi/Zsev+HOz5TZ86d9WJE
MJ+DNSqYTh4sS80yxEsWbPuDPblNuzvAhjtwmTXZv8tcZ21cunDG82ETn/VwpN3t+fJbqtN2bPjg
v5XMf02eP//Ff9Jv/e/Uf1NquCHjHSw7p2642HGjt0mvMP/IVTiEREY8z6NK0s8lnK9zJfqVVsQt
lqQlCBVjn39xHIOoHoq8hLVvRWfedQp77dVXJrqh4rTY2Gws4F8+Nt3uUsO1o6s2H5PYPT9nxuyZ
L4b5u9Ka7mBOXFdn1z7lcCjdBiMq+R/3fCfzdRLckHdiX6LUa96ySOehZUmb3jycYyOYPX965LTn
/+nFwBVD2WMchj8xy5RVVkqZFn272odWNszw1Z+u0KzfGuTNVKzcdSm9eI6HrzVenByTJGFN/WTH
Kn/NAv4TBZ6b3912NKkg6C1fI2s/2k5buv4VTVLj562vq3jrYEJ8kWAZ8Wy0do7c9n7bXkFh08J8
31sbnZwnnWjLtnZwdaJjmFy/U6nIPhOdqhy3evfu6bqFcUOmzzAhz0aukB2yeedrnuqtAo5i5crE
dMXyT3e/okk5yF4xf6vofKHCn09rqciITZO6vvzpJ9qdg0L8uZsWHzwZey1wjQ/NKyiQnZZyPls6
MVS9vnhLdc75PJwdEqY2dnosK0xeXCRnCFYsWxqkW7rbn49MgObE9bSjUvLpnjx++4Llsh4vX5F/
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
