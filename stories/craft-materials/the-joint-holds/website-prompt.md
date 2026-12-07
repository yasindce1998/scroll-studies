# The Joint Holds — Website rebuild prompt

**Scroll / Studies · Vol. 09.03 · Craft & Materials**

Rebuild this finished editorial site in an empty directory. Look down on the joint to see why a widening tail resists being pulled straight out.

## Scroll direction

Desktop: a pinned four-plate scene begins at the top of the scroll rail. Each quarter introduces a new plate; the final portion of each interval crossfades to its successor. Scrolling upward reverses the sequence. At widths below 960 px, heights below 680 px, or with reduced motion, the same illustrated steps open in normal document flow. The interactive activity works in both layouts.

1. **Mark the tails** — Wide heads and narrow necks define the tails. Mark reference faces so layout stays consistent.
2. **Transfer the profile** — The cut in the other board is complementary. The mating faces determine whether the pieces seat.
3. **Bring the shoulders together** — A dovetail assembles along one permitted direction. This plan view opens it sideways to expose its geometry.
4. **Read the lock** — The splayed shape resists separation across the joint after seating. A joint can still move in its assembly direction unless restrained.

## Interactive activity: Open the joint

Change the separation in the schematic plan view. The controls expose Exploded, Close, Seated. Keep the accompanying text readout in sync with the illustration.

## Rebuild and verify

1. Use `python3 tools/rebuild.py stories/craft-materials/the-joint-holds/website-prompt.md ./rebuilds/the-joint-holds` from the collection root, or create the files from the fenced blocks below. Copy the text exactly; decode `base64` blocks into raw bytes. Every block carries a SHA-256. No runtime asset download is required.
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
SHA-256: `80b1dc8f2f2c60bfca4bebaee924c36a50d336506c2103398c36c75503ad2e32`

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
  --paper: #ede1c9;
  --ink: #4f3730;
  --accent: #844a32;
  --wash: #ddc29d;
  --mat: #ead6b7;
  --light: #4f3730;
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
SHA-256: `0a17ff7f96bd06912c0c380898d8aa3994ab7c161e762d7a0e47d79f039f3f0f`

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
  "title": "The Joint Holds",
  "deck": "Look down on the joint to see why a widening tail resists being pulled straight out.",
  "layout": "feature",
  "visual": "Two boards with complementary cuts",
  "cover": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#ead6b7\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M62 28L62 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M96 28L96 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M130 28L130 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M164 28L164 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M198 28L198 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M232 28L232 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M266 28L266 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 28L300 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M334 28L334 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M368 28L368 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M402 28L402 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M436 28L436 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M470 28L470 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M504 28L504 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M538 28L538 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M606 28L606 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 28L640 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M674 28L674 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 62L692 62\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 96L692 96\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 130L692 130\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 164L692 164\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 198L692 198\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 232L692 232\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 266L692 266\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 300L692 300\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 334L692 334\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 368L692 368\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 402L692 402\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(-54 0)\" opacity=\"1\"><path d=\"M77 107H349V141L402 122V191L349 176V239L402 221V290L349 272V325H77Z\" fill=\"#d69b63\" stroke=\"#4f3730\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 133L309 133\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 154L309 154\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 175L309 175\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 196L309 196\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 217L309 217\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 238L309 238\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 259L309 259\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 280L309 280\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 301L309 301\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(54 0)\" opacity=\"1\"><path d=\"M349 107H640V325H349V272L402 290V221L349 239V176L402 191V122L349 141Z\" fill=\"#a36a4c\" stroke=\"#4f3730\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 133L616 133\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 154L616 154\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 175L616 175\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 196L616 196\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 217L616 217\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 238L616 238\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 259L616 259\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 280L616 280\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 301L616 301\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"360\" y=\"389\" fill=\"#4f3730\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">TAILS + PINS / PLAN SECTION</text></g>",
  "frames": [
    {
      "title": "Mark the tails",
      "note": "Wide heads and narrow necks define the tails. Mark reference faces so layout stays consistent.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#ead6b7\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M62 28L62 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M96 28L96 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M130 28L130 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M164 28L164 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M198 28L198 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M232 28L232 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M266 28L266 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 28L300 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M334 28L334 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M368 28L368 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M402 28L402 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M436 28L436 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M470 28L470 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M504 28L504 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M538 28L538 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M606 28L606 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 28L640 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M674 28L674 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 62L692 62\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 96L692 96\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 130L692 130\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 164L692 164\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 198L692 198\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 232L692 232\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 266L692 266\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 300L692 300\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 334L692 334\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 368L692 368\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 402L692 402\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(-65 0)\" opacity=\"1\"><path d=\"M77 107H349V141L402 122V191L349 176V239L402 221V290L349 272V325H77Z\" fill=\"#d69b63\" stroke=\"#4f3730\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 133L309 133\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 154L309 154\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 175L309 175\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 196L309 196\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 217L309 217\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 238L309 238\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 259L309 259\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 280L309 280\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 301L309 301\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(65 0)\" opacity=\"1\"><path d=\"M349 107H640V325H349V272L402 290V221L349 239V176L402 191V122L349 141Z\" fill=\"#a36a4c\" stroke=\"#4f3730\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 133L616 133\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 154L616 154\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 175L616 175\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 196L616 196\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 217L616 217\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 238L616 238\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 259L616 259\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 280L616 280\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 301L616 301\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"360\" y=\"389\" fill=\"#4f3730\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">TAILS + PINS / PLAN SECTION</text></g>"
    },
    {
      "title": "Transfer the profile",
      "note": "The cut in the other board is complementary. The mating faces determine whether the pieces seat.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#ead6b7\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M62 28L62 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M96 28L96 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M130 28L130 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M164 28L164 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M198 28L198 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M232 28L232 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M266 28L266 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 28L300 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M334 28L334 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M368 28L368 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M402 28L402 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M436 28L436 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M470 28L470 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M504 28L504 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M538 28L538 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M606 28L606 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 28L640 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M674 28L674 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 62L692 62\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 96L692 96\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 130L692 130\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 164L692 164\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 198L692 198\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 232L692 232\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 266L692 266\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 300L692 300\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 334L692 334\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 368L692 368\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 402L692 402\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(-48 0)\" opacity=\"1\"><path d=\"M77 107H349V141L402 122V191L349 176V239L402 221V290L349 272V325H77Z\" fill=\"#d69b63\" stroke=\"#4f3730\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 133L309 133\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 154L309 154\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 175L309 175\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 196L309 196\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 217L309 217\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 238L309 238\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 259L309 259\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 280L309 280\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 301L309 301\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(48 0)\" opacity=\"1\"><path d=\"M349 107H640V325H349V272L402 290V221L349 239V176L402 191V122L349 141Z\" fill=\"#a36a4c\" stroke=\"#4f3730\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 133L616 133\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 154L616 154\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 175L616 175\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 196L616 196\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 217L616 217\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 238L616 238\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 259L616 259\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 280L616 280\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 301L616 301\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"360\" y=\"389\" fill=\"#4f3730\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">TAILS + PINS / PLAN SECTION</text></g>"
    },
    {
      "title": "Bring the shoulders together",
      "note": "A dovetail assembles along one permitted direction. This plan view opens it sideways to expose its geometry.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#ead6b7\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M62 28L62 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M96 28L96 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M130 28L130 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M164 28L164 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M198 28L198 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M232 28L232 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M266 28L266 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 28L300 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M334 28L334 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M368 28L368 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M402 28L402 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M436 28L436 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M470 28L470 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M504 28L504 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M538 28L538 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M606 28L606 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 28L640 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M674 28L674 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 62L692 62\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 96L692 96\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 130L692 130\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 164L692 164\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 198L692 198\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 232L692 232\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 266L692 266\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 300L692 300\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 334L692 334\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 368L692 368\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 402L692 402\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(-27 0)\" opacity=\"1\"><path d=\"M77 107H349V141L402 122V191L349 176V239L402 221V290L349 272V325H77Z\" fill=\"#d69b63\" stroke=\"#4f3730\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 133L309 133\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 154L309 154\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 175L309 175\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 196L309 196\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 217L309 217\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 238L309 238\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 259L309 259\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 280L309 280\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 301L309 301\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(27 0)\" opacity=\"1\"><path d=\"M349 107H640V325H349V272L402 290V221L349 239V176L402 191V122L349 141Z\" fill=\"#a36a4c\" stroke=\"#4f3730\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 133L616 133\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 154L616 154\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 175L616 175\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 196L616 196\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 217L616 217\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 238L616 238\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 259L616 259\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 280L616 280\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 301L616 301\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"360\" y=\"389\" fill=\"#4f3730\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">TAILS + PINS / PLAN SECTION</text></g>"
    },
    {
      "title": "Read the lock",
      "note": "The splayed shape resists separation across the joint after seating. A joint can still move in its assembly direction unless restrained.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#ead6b7\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M62 28L62 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M96 28L96 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M130 28L130 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M164 28L164 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M198 28L198 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M232 28L232 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M266 28L266 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 28L300 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M334 28L334 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M368 28L368 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M402 28L402 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M436 28L436 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M470 28L470 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M504 28L504 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M538 28L538 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M606 28L606 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 28L640 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M674 28L674 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 62L692 62\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 96L692 96\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 130L692 130\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 164L692 164\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 198L692 198\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 232L692 232\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 266L692 266\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 300L692 300\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 334L692 334\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 368L692 368\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 402L692 402\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(0 0)\" opacity=\"1\"><path d=\"M77 107H349V141L402 122V191L349 176V239L402 221V290L349 272V325H77Z\" fill=\"#d69b63\" stroke=\"#4f3730\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 133L309 133\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 154L309 154\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 175L309 175\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 196L309 196\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 217L309 217\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 238L309 238\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 259L309 259\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 280L309 280\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 301L309 301\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(0 0)\" opacity=\"1\"><path d=\"M349 107H640V325H349V272L402 290V221L349 239V176L402 191V122L349 141Z\" fill=\"#a36a4c\" stroke=\"#4f3730\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 133L616 133\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 154L616 154\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 175L616 175\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 196L616 196\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 217L616 217\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 238L616 238\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 259L616 259\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 280L616 280\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 301L616 301\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"360\" y=\"389\" fill=\"#4f3730\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">TAILS + PINS / PLAN SECTION</text></g>"
    }
  ],
  "demoTitle": "Open the joint",
  "demoIntro": "Change the separation in the schematic plan view.",
  "control": "Joint view",
  "options": [
    {
      "title": "Exploded",
      "note": "Identify the taper and the two mating profiles.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#ead6b7\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M62 28L62 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M96 28L96 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M130 28L130 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M164 28L164 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M198 28L198 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M232 28L232 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M266 28L266 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 28L300 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M334 28L334 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M368 28L368 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M402 28L402 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M436 28L436 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M470 28L470 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M504 28L504 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M538 28L538 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M606 28L606 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 28L640 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M674 28L674 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 62L692 62\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 96L692 96\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 130L692 130\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 164L692 164\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 198L692 198\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 232L692 232\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 266L692 266\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 300L692 300\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 334L692 334\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 368L692 368\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 402L692 402\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(-65 0)\" opacity=\"1\"><path d=\"M77 107H349V141L402 122V191L349 176V239L402 221V290L349 272V325H77Z\" fill=\"#d69b63\" stroke=\"#4f3730\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 133L309 133\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 154L309 154\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 175L309 175\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 196L309 196\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 217L309 217\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 238L309 238\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 259L309 259\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 280L309 280\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 301L309 301\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(65 0)\" opacity=\"1\"><path d=\"M349 107H640V325H349V272L402 290V221L349 239V176L402 191V122L349 141Z\" fill=\"#a36a4c\" stroke=\"#4f3730\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 133L616 133\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 154L616 154\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 175L616 175\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 196L616 196\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 217L616 217\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 238L616 238\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 259L616 259\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 280L616 280\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 301L616 301\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"360\" y=\"389\" fill=\"#4f3730\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">TAILS + PINS / PLAN SECTION</text></g>"
    },
    {
      "title": "Close",
      "note": "The two silhouettes align as their shoulders approach.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#ead6b7\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M62 28L62 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M96 28L96 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M130 28L130 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M164 28L164 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M198 28L198 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M232 28L232 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M266 28L266 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 28L300 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M334 28L334 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M368 28L368 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M402 28L402 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M436 28L436 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M470 28L470 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M504 28L504 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M538 28L538 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M606 28L606 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 28L640 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M674 28L674 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 62L692 62\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 96L692 96\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 130L692 130\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 164L692 164\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 198L692 198\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 232L692 232\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 266L692 266\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 300L692 300\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 334L692 334\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 368L692 368\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 402L692 402\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(-27 0)\" opacity=\"1\"><path d=\"M77 107H349V141L402 122V191L349 176V239L402 221V290L349 272V325H77Z\" fill=\"#d69b63\" stroke=\"#4f3730\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 133L309 133\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 154L309 154\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 175L309 175\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 196L309 196\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 217L309 217\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 238L309 238\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 259L309 259\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 280L309 280\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 301L309 301\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(27 0)\" opacity=\"1\"><path d=\"M349 107H640V325H349V272L402 290V221L349 239V176L402 191V122L349 141Z\" fill=\"#a36a4c\" stroke=\"#4f3730\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 133L616 133\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 154L616 154\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 175L616 175\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 196L616 196\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 217L616 217\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 238L616 238\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 259L616 259\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 280L616 280\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 301L616 301\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"360\" y=\"389\" fill=\"#4f3730\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">TAILS + PINS / PLAN SECTION</text></g>"
    },
    {
      "title": "Seated",
      "note": "The profiles meet and the taper becomes visible as a dividing line.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#ead6b7\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M62 28L62 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M96 28L96 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M130 28L130 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M164 28L164 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M198 28L198 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M232 28L232 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M266 28L266 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M300 28L300 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M334 28L334 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M368 28L368 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M402 28L402 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M436 28L436 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M470 28L470 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M504 28L504 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M538 28L538 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M572 28L572 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M606 28L606 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M640 28L640 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M674 28L674 412\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 62L692 62\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 96L692 96\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 130L692 130\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 164L692 164\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 198L692 198\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 232L692 232\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 266L692 266\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 300L692 300\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 334L692 334\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 368L692 368\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 402L692 402\" fill=\"none\" stroke=\"#7e513d\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(0 0)\" opacity=\"1\"><path d=\"M77 107H349V141L402 122V191L349 176V239L402 221V290L349 272V325H77Z\" fill=\"#d69b63\" stroke=\"#4f3730\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 133L309 133\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 154L309 154\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 175L309 175\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 196L309 196\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 217L309 217\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 238L309 238\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 259L309 259\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 280L309 280\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M103 301L309 301\" fill=\"none\" stroke=\"#915c3b\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(0 0)\" opacity=\"1\"><path d=\"M349 107H640V325H349V272L402 290V221L349 239V176L402 191V122L349 141Z\" fill=\"#a36a4c\" stroke=\"#4f3730\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 133L616 133\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 154L616 154\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 175L616 175\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 196L616 196\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 217L616 217\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 238L616 238\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 259L616 259\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 280L616 280\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M426 301L616 301\" fill=\"none\" stroke=\"#714b3c\" stroke-width=\"2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><text x=\"360\" y=\"389\" fill=\"#4f3730\" font-family=\"monospace\" font-size=\"19\" text-anchor=\"middle\">TAILS + PINS / PLAN SECTION</text></g>"
    }
  ],
  "sources": [],
  "method": "The plates are original illustrations made for this edition.",
  "audio": null,
  "table": null,
  "lab": null,
  "category": "Craft & Materials",
  "volume": "09",
  "issue": "03"
};
```

## File: `tests/behavior.json`
SHA-256: `cf3df415b575facb7b81249d7a2f1f83826cf6a2f343c56423817b98e6b9581c`

```json
{
  "frames": [
    "Mark the tails",
    "Transfer the profile",
    "Bring the shoulders together",
    "Read the lock"
  ],
  "options": [
    "Exploded",
    "Close",
    "Seated"
  ]
}
```

## File: `index.html`
SHA-256: `cac7a2e2839b17f2c0754053134ba91d104f178daacc2837c7c77f8f0d716c90`

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#ede1c9" />
  <meta name="description" content="Look down on the joint to see why a widening tail resists being pulled straight out." />
  <title>The Joint Holds — Scroll / Studies</title>
</head>
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>
</html>
```

## File: `package.json`
SHA-256: `97655e93aa184f1a65ae7f019729eededdf8d5a0419bdcb532d7cc9ea5d2820f`

```json
{
  "name": "scroll-studies-the-joint-holds",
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
SHA-256: `85874f7b3195cae76772766dd4aeeb7da274c92039bb27685d94661c24b22339`

```json
{
  "name": "scroll-studies-the-joint-holds",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "scroll-studies-the-joint-holds",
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
SHA-256: `1ad1684ce9a56ed9cbeb54c3b02b575a573455593367f20ba481921cc6a3cca6`

```base64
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
AAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAA
AKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAo
HgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfA
AQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAA
AAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAA
AEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQ
PAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+A
AwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAA
AAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAA
AIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACg
eAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4B
BwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEA
AAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAA
AADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA
8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwC
DgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMA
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
```

## File: `reference/1440x900-scene.png`
SHA-256: `f90e99e4a6cd6c31ff5a29c294a8cca6f85c557588cd76d93947f0b7b1b5742d`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdB3xb1cH//2PLsi3Z
srxXbCfejneWTQYkIWGE0DBTCqWltNBFH7r/T9un60fbp+3TllLaAoXSlELZ0DACISQkgQzibNvx
jJ3YTrz30LBk638chwzHluStG3/enFeQpSNd6Wrce7733HM8GoveFQAAAAAAAErmLgAAAAAAABSO
gAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AA
AAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAA
AACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAA
oHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACge
AQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8AB
AAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAA
AAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAA
QPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8
Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4AD
AAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAA
AAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAA
gOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4
BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEH
AAACAAAASkfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAA
AAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAA
AKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAo
HgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfA
AQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAA
AAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAA
AEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQ
PAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+A
AwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAA
AAAAAIpHwAEAAAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAA
AIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACg
eAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4B
BwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEA
AAAAABSPgAMAAAAAACgeAQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAA
AADFI+AAAAAAAACKR8ABAAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA
8Qg4AAAAAACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwC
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
6/u7Rztkxqsvv2u/gkymBDDJmlu7STcwc1j7+hsaxzIdGOA8m83W0k26AYXps4m2Hk6OVjbFp1NH
DhcdOTPio2x7p6Ynxs6JmhMXFRjoP1L9w4eKZIPKYDDaf9jYWMeDTU4xNze3dTet/uufn3VYs6mx
5Uf/3+9mz5kVFx89e3aUh4eqoqJKJg4nT5wSzrnp5tXDXp+WliicIJu4//uLv8qURKv1Npt7Ozq6
2tumfyq1q5bnvPXGNofnO8jt8SsvvSNrzooOCwkJklFXXV1TU31LbV2jGDdfX581a1e88Z/37Ver
rW18/C/PyY/09Tcsl/+GXdJNSa7V6qraqqrTVSdPHy87OS1n/VyqrrbxpefffkmIwEB9RlZKXFzM
nLhZdiYAqqysfmvjNocfS2dGfgXGKTjQNz0lwmhkXxwzggz9I8LIjjG55I5rYphvp9FiE8zMAsVQ
ubsF+zieOBKu7PLpfiPbe7IMXtbpfMIjQi+dT/1UTb3DaGNQVnaqcD3Z81NzcrPy9h11prJs+o7t
ZIpFORkjnaMRERkqo58TzgUlp2rqhCvR+mg+te7q1159z5nKJpO5orza4alMY3DjuqsLjpY4M1ex
/Dw/+fgLg5f1/n7BIf69JmtPj6HHYDS79ribra0dO7fvk0WcGa02OjpSpXK/tE7zcP2MLjVvQZqA
MlktFrPR1NU+Aflma8OkT6YTEaYXAKZPT2dX7UnHG0fJyWqToX64wdRNzu1bzkA+Xh6yCABnNJ6u
s/UO3YfvlQeDW9vFWMkkMXRWuMqDL9p5l+e66Orq6eo6IcZqblqi1lVP+//Cl26rPV1/6lSDmByz
ZoXde996OxWWLF1wwumeIK7m2uuvzMvLdziMyGR74MHP/+qhv8gWvvN36Wjv7Gif/l4wY9BrtlQc
rxJj5empdrLfEFyQ3Nx6eXtpfCfgPH9dk0t0UwIwebx9NEHhIfbr9JrMPV3dASFBYspZLdaOlrbA
sOBLh2D3dDTPHQBI/sGBQ37l5K+Kl7e39/ganqQbQ7A6hvLwUN12+3XCVanV6ge+ec8vf/7nnp6J
P1zg46P5r2/dIxdhp86SK+e/s2l72zhOOQkI8Fv/mbXn+iaMaBL6M7qrVF+8b/3//uIxi2VcJ9tf
e/1V9scKtc9P7/vgd+799S8eM5vpD+/Abeuv91DzM6VUshlwJuPwFuOm9qT9AFzmVCrHPxf9ff3y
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
tV88vlN/3R0xJzbvKqvvtGrCB97NC16XXNDbG17JP9EiwpPlk1lg2bjhXfWNP/1ubvBwy7I0H3vt
mff2lJz5YITHLll/y7r5AWcqGkufefSRgpjP3KzL23Swst4k/CLm3Xzz3SvPB3QjfKgudeahDsXc
ttb78Jb8soFPb0j2zbffe+0FWV9H9dbn395aUNNiFB5B0Tk333zHskjtBU/jtrW6w1sGnoZ+6b3f
ytj3v6N4r89/YuNKnv3JE0VGIbb99qFtAzdFXPPVhcf//tYJqxCv/vnrr8prPJI+/1/fWhkqP4Z1
h9576ZWjpfXyK+AdnrH8jnuWpus/WYMOvqcAgMuda0xxqtV6X3nVIlm6uw0HDxTu33e0tKTy4ipu
1Y09smz6+NScMB+ztf/cM3edASyCdF6yZEf7N3WZGjpNNa3Gnt6Lko7W1vYt7+2SJSjI38vrfEzD
GBwAlE6JAUdX6b6iFo+I1fOj4wzzo7e/d2RX3br4uBH6cBhLX3n2T++3RS+97lMZOmPJ0Zcel+09
6ydhtbFy04bfvVoXPG/p3esjRHX+1i0bf99s+d53l8VoI3Lmh+zcfvBYc+bysy3mrsp9ZS3apDtS
zqQbFTse+c17J/SxV61fnqztOrJ950u/2WD5yb1rYjRx166/o+OFl0pCrr9nRbreQ6gDorWybddW
2WwNz129ZK23tbosb1/+S3/oUv/kc8sjRteF39BcV2/QpV174/V60VJydM++9/7aLH743RUxA4vY
9dffbGqJz1l9z/JovU62GGuaLQYh9IbqNx/dsNkQu+rmm2+NkC1tY0t1m8FikcfhZZ28vz/5VJ4p
Oif37vkRloqDW99/7veGu394X9rZpMXatPPvr0Sn5C5fn9pcsHvrqy+2VKeK6rbwZcvvWNZ1bMvO
1x9/O+gnd+YEn61tLNj8ZF109srV967sOrJl5+ZHN4jv3n9byiVNdHvL7Sp8fsNj+9TZ115/f3yA
Vi0MdbXGiwcA+4S1s7mmQxuz+q6lfvJTcSh///svPiY0P7wr6dIPQ0fBe79/eHdH3Px1X0ryM9Ts
2bL7qd90W37ymaVnIwqrsXDbZvXyW797c5y2ac8zL7z++Magn3xu8HV1HNr4pycOWZJz7rg5TtNR
tueZZytbrGKk04Sbj234zXP7LWc/GMe279785yc7/+vr984/22K3thS9uSV1zV1f+3KMqNzy6obn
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
7lQ2FC+yGe62HMTNl3JDEZza/va+OumJp56baze2nSn9dLurK2i82ivM5/z4zR1fe+PTC5b9OEk0
V1Yc+8MOn1j7ct6MUHF663a+ufukMrTCdaUVh9/f3vHKS8XZQ61zg63ndm/zpOQ5frpaaSw9fvz3
u1tzIt0ew7yCJfOUxrKDFTt3xVtedQwUqZoobd9R1W3NcazKlpULp459ufst/6r1L6SbMp8ufiaw
fV9LynPLCm0GSQ2M1H3pVd8SbCo9EHQseXlTcrQSkMyG2NTSneXVzoKElMEAxu8uq/QYU5+dQ7oB
AAAAAI8YTXVRkaJsSbJB0gnZmpJ69aK9t/7QUbcpt/j1F5JDlXnH7DlJn256v+xwzewXs2/oE+tr
/GPJN0rK4o3r8gaqwLNzUmO3bC77ojon1BLElL5ida7z7eO7D8b/VJTtP6+f97dLcoePAaFLXP7C
0zmhd0blry5yuXaWHazPT5prFpdPHjzlteb/at1Cu3Fgtpnyu5v3HT7ozlptVzzuViHPL1qyKGlo
VhmD/ymXT5aUNRnT1rzxbM7AUnKybYbNO48dbJy/drbpLsvBd+EmSxkt4CwtO688seqN5wfbOORk
JuzcvPOEMrROrvLDJ5pj5v9yTXHmQOk50uzbtm4vqXBm/yTFqL73+Gl/4ooNxYWD781Otry97YuD
p57KfPJqnKRLWfn8y45Ql+CcVIN3/b4zF6y/2FCUEdqeNLvUtmXv2TpvtixL/gsVn1e1W/9q7etF
A61tHGnpto+37Dp+bEHyctsMuxxl1HVZbPaM1KGsZ2gFZceqlXMHCjm0eikFaaatZ8sa8lMG9rWv
5lStLyajwD4JnTUBAAAAAJNK87eJ9bnqnR2R9mz5Wp3WlJRmN3Sdr/b4b5z4wrnzHfqUgvRrF/gl
OXmeLeiucfsGfjWmPlW8TPb8afd7f1JDkyUrHCPG7tLZkpOv5R1GOSs1MuBqdKuL8blPu7pNqcmW
qx05JLM9x6Zrbmhs9guj2WqRPGW7Pttf2jhindR3XeiOznRkDJtnTmas/0Lj0NrcjZsuZRSlzdnQ
Jmzp1zfEJM9Jjbz2al21J2iZnX/95ixRdofd6Gs67QkIpfN8Q4swDy+E+PTU+KCrvtE7lD8Ig31e
0lChSVKU2SSik5KtQ/tGMpljJaXN4wuqOYu7urFVZ52fJ18vs9TZVqnlfEObcvPVt6SmWYZ1PjIl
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
I+AAAAAAAACaR8ABAAAAAAA0j4ADAAAAAABoHgEHAAAAAADQPAIOAAAAAACgeQQcAAAAAABA8wg4
AAAAAACA5hFwAAAAAAAAzSPgAAAAAAAAmkfAAQAAAAAANI+AAwAAAAAAaB4BBwAAAAAA0DwCDgAA
AAAAoHkEHAAAAAAAQPMIOAAAAAAAgOYRcAAAAAAAAM0j4AAAAAAAAJpHwAEAAAAAADSPgAMAAAAA
AGgeAQcAAAAAANA8Ag4AAAAAAKB5BBwAAAAAAEDzCDgAAAAAAIDmEXAAAAAAAADNI+AAAAAAAACa
R8ABAAAAAAA0j4ADAAAAAABoHgEHAAAAAADQPAIOAAAAAACgeQQcAAAAAABA8wg4AAAAAACA5hFw
AAAAAAAAzSPgAAAAAAAAmkfAAQAAAAAANI+AAwAAAAAAaB4BBwAAAAAA0DwCDgAAAAAAoHkEHAAA
AAAAQPMIOAAAAAAAgOYRcAAAAAAAAM0j4AAAAAAAAJpHwAEAAAAAADSPgAMAAAAAAGgeAQcAAAAA
ANA8Ag4AAAAAAKB5BBwAAAAAAEDzCDgAAAAAAIDmEXAAAAAAAADNI+AAAAAAAACaR8ABAAAAAAA0
j4ADAAAAAABoHgEHAAAAAADQPAIOAAAAAACgeQQcAAAAAABA8wg4AAAAAACA5hFwAAAAAAAAzSPg
AAAAAAAAmkfAAQAAAAAANI+AAwAAAAAAaB4BBwAAAAAA0DwCDgAAAAAAoHkEHAAAAAAAQPMIOAAA
AAAAgOYRcAAAAAAAAM0j4AAAAAAAAJpHwAEAAAAAADSPgAMAAAAAAGgeAQcAAAAAANA8Ag4AAAAA
AKB5BBwAAAAAAEDzCDgAAAAAAIDmEXAAAAAAAADNI+AAAAAAAACaR8ABAAAAAAA0j4ADAAAAAABo
HgEHAAAAAADQPAIOAAAAAACgeQQcAAAAAABA8wg4AAAAAACA5hFwAAAAAAAAzSPgAAAAAAAAmkfA
AQAAAAAANI+AAwAAAAAAaB4BBwAAAAAA0DwCDgAAAAAAoHkEHAAAAAAAQPMIOAAAAAAAgOYRcAAA
AAAAAM0j4AAAAAAAAJpHwAEAAAAAADSPgAMAAAAAAGgeAQcAAAAAANA8Ag4AAAAAAKB5BBwAAAAA
AEDzCDgAAAAAAIDmEXAAAAAAAADNI+AAAAAAAACaR8ABAAAAAAA0j4ADAAAAAABoHgEHAAAAAADQ
PAIOAAAAAACgeQQcAAAAAABA8wg4AAAAAACA5hFwAAAAAAAAzSPgAAAAAAAAmkfAAQAAAAAANI+A
AwAAAAAAaB4BBwAAAAAA0DwCDgAAAAAAoHkEHDbFfs4AAAFfSURBVAAAAAAAQPMIOAAAAAAAgOYR
cAAAAAAAAM0j4AAAAAAAAJpHwAEAAAAAADSPgAMAAAAAAGgeAQcAAAAAANA8Ag4AAAAAAKB5BBwA
AAAAAEDzCDgAAAAAAIDmEXAAAAAAAADNI+AAAAAAAACaR8ABAAAAAAA0j4ADAAAAAABoHgEHAAAA
AADQPAIOAAAAAACgeQQcAAAAAABA8wg4AAAAAACA5hFwAAAAAAAAzSPgAAAAAAAAmkfAAQAAAAAA
NI+AAwAAAAAAaB4BBwAAAAAA0DwCDgAAAAAAoHkEHAAAAAAAQPMIOAAAAAAAgOYRcAAAAAAAAM0j
4AAAAAAAAJpHwAEAAAAAADSPgAMAAAAAAGgeAQcAAAAAANA8Ag4AAAAAAKB5BBwAAAAAAEDzCDgA
AAAAAIDmEXAAAAAAAADNI+AAAAAAAACaR8ABAAAAAAA0j4ADAAAAAABo3v8PAAD//8mzec8AAAAG
SURBVAMAb4ihprKoTXYAAAAASUVORK5CYII=
```

## File: `reference/390x844-demo.png`
SHA-256: `050706c1d2672b878db8a319b2115acac502898656674a748cbacf2d2603c55d`

```base64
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
```

## File: `reference/README.md`
SHA-256: `79607becd3927225d942a37a9cec6e6dc7fc0af38f73620d5ee331541c75d212`

```markdown
# The Joint Holds — screenshot references

Headless Chromium 159.0.8154.6 on Linux; device scale 1, en-US, light color scheme.

- `1440x900-hero.png`: desktop opening.
- `1440x900-scene.png`: desktop plate 03 at 62% progress.
- `390x844-demo.png`: mobile activity with its second comparison selected.
```
