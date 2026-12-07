# Across the Span — Website rebuild prompt

**Scroll / Studies · Vol. 10.03 · Cities & Infrastructure**

Rebuild this finished editorial site in an empty directory. Build an illustrated span, then move a point load and compare the two support reactions.

## Scroll direction

Desktop: a pinned four-plate scene begins at the top of the scroll rail. Each quarter introduces a new plate; the final portion of each interval crossfades to its successor. Scrolling upward reverses the sequence. At widths below 960 px, heights below 680 px, or with reduced motion, the same illustrated steps open in normal document flow. The interactive activity works in both layouts.

1. **Place the supports** — The supports give the bridge places to transfer weight to its foundation.
2. **Add the deck** — The deck carries the traffic surface. Its load needs a path into the supporting structure.
3. **Show the truss** — Connected triangles allow loads to travel through members in tension or compression.
4. **Move a load** — A point load nearer one end produces a larger vertical reaction at that end in a simple static model.

## Interactive activity: Slide the load

Inspect the assembly, then use the static reaction calculator. The controls expose Supports, Truss, Loaded span. Keep the accompanying text readout in sync with the illustration.

## Rebuild and verify

1. Use `python3 tools/rebuild.py stories/cities-infrastructure/across-the-span/website-prompt.md ./rebuilds/across-the-span` from the collection root, or create the files from the fenced blocks below. Copy the text exactly; decode `base64` blocks into raw bytes. Every block carries a SHA-256. No runtime asset download is required.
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
SHA-256: `4bf84f3c600d5d6e3cb80f93eda437aaaa5b6223b62be30d0702603a72e870ef`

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
  --paper: #e8ebdf;
  --ink: #233b47;
  --accent: #81462e;
  --wash: #ccdad4;
  --mat: #233b47;
  --light: #fff0cf;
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
SHA-256: `36420aa260588c9cbed3f79c275fdd2e7028a48013dea3b986cd4735dbd8eb19`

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
  "title": "Across the Span",
  "deck": "Build an illustrated span, then move a point load and compare the two support reactions.",
  "layout": "feature",
  "visual": "Follow a bridge from support to load",
  "cover": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#233b47\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M61 28L61 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M94 28L94 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M127 28L127 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M160 28L160 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M193 28L193 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M226 28L226 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M259 28L259 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M292 28L292 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M325 28L325 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M358 28L358 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M391 28L391 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M424 28L424 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M457 28L457 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M490 28L490 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M523 28L523 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M556 28L556 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M589 28L589 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M622 28L622 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M655 28L655 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M688 28L688 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 61L692 61\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 94L692 94\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 127L692 127\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 160L692 160\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 193L692 193\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 226L692 226\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 259L692 259\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 292L692 292\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 325L692 325\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 358L692 358\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 391L692 391\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M0 327H720V440H0Z\" fill=\"#34636a\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"92\" y=\"241\" width=\"50\" height=\"122\" rx=\"0\" fill=\"#898479\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"581\" y=\"241\" width=\"50\" height=\"122\" rx=\"0\" fill=\"#898479\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M111 243L605 243\" fill=\"none\" stroke=\"#f0d4a6\" stroke-width=\"13\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M113 245L185 137H533L604 245M113 245L185 137L251 245L323 137L394 245L465 137L534 245L604 245\" fill=\"none\" stroke=\"#d49161\" stroke-width=\"7\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M313 52V111M298 98L313 111L328 98\" fill=\"none\" stroke=\"#fff2a6\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"313\" y=\"39\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"middle\">LOAD</text><path d=\"M118 298V253M605 298V253\" fill=\"none\" stroke=\"#fff2a6\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"5 4\"/><text x=\"40\" y=\"410\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"start\">LOAD + REACTIONS</text></g>",
  "frames": [
    {
      "title": "Place the supports",
      "note": "The supports give the bridge places to transfer weight to its foundation.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#233b47\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M61 28L61 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M94 28L94 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M127 28L127 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M160 28L160 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M193 28L193 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M226 28L226 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M259 28L259 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M292 28L292 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M325 28L325 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M358 28L358 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M391 28L391 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M424 28L424 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M457 28L457 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M490 28L490 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M523 28L523 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M556 28L556 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M589 28L589 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M622 28L622 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M655 28L655 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M688 28L688 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 61L692 61\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 94L692 94\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 127L692 127\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 160L692 160\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 193L692 193\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 226L692 226\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 259L692 259\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 292L692 292\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 325L692 325\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 358L692 358\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 391L692 391\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M0 327H720V440H0Z\" fill=\"#34636a\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"92\" y=\"241\" width=\"50\" height=\"122\" rx=\"0\" fill=\"#898479\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"581\" y=\"241\" width=\"50\" height=\"122\" rx=\"0\" fill=\"#898479\" stroke=\"none\" stroke-width=\"1\"/><text x=\"40\" y=\"410\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"start\">SUPPORTS</text></g>"
    },
    {
      "title": "Add the deck",
      "note": "The deck carries the traffic surface. Its load needs a path into the supporting structure.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#233b47\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M61 28L61 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M94 28L94 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M127 28L127 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M160 28L160 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M193 28L193 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M226 28L226 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M259 28L259 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M292 28L292 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M325 28L325 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M358 28L358 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M391 28L391 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M424 28L424 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M457 28L457 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M490 28L490 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M523 28L523 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M556 28L556 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M589 28L589 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M622 28L622 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M655 28L655 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M688 28L688 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 61L692 61\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 94L692 94\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 127L692 127\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 160L692 160\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 193L692 193\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 226L692 226\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 259L692 259\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 292L692 292\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 325L692 325\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 358L692 358\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 391L692 391\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M0 327H720V440H0Z\" fill=\"#34636a\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"92\" y=\"241\" width=\"50\" height=\"122\" rx=\"0\" fill=\"#898479\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"581\" y=\"241\" width=\"50\" height=\"122\" rx=\"0\" fill=\"#898479\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M111 243L605 243\" fill=\"none\" stroke=\"#f0d4a6\" stroke-width=\"13\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"40\" y=\"410\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"start\">DECK</text></g>"
    },
    {
      "title": "Show the truss",
      "note": "Connected triangles allow loads to travel through members in tension or compression.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#233b47\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M61 28L61 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M94 28L94 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M127 28L127 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M160 28L160 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M193 28L193 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M226 28L226 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M259 28L259 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M292 28L292 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M325 28L325 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M358 28L358 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M391 28L391 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M424 28L424 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M457 28L457 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M490 28L490 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M523 28L523 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M556 28L556 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M589 28L589 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M622 28L622 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M655 28L655 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M688 28L688 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 61L692 61\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 94L692 94\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 127L692 127\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 160L692 160\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 193L692 193\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 226L692 226\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 259L692 259\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 292L692 292\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 325L692 325\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 358L692 358\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 391L692 391\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M0 327H720V440H0Z\" fill=\"#34636a\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"92\" y=\"241\" width=\"50\" height=\"122\" rx=\"0\" fill=\"#898479\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"581\" y=\"241\" width=\"50\" height=\"122\" rx=\"0\" fill=\"#898479\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M111 243L605 243\" fill=\"none\" stroke=\"#f0d4a6\" stroke-width=\"13\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M113 245L185 137H533L604 245M113 245L185 137L251 245L323 137L394 245L465 137L534 245L604 245\" fill=\"none\" stroke=\"#d49161\" stroke-width=\"7\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"40\" y=\"410\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"start\">TRUSS</text></g>"
    },
    {
      "title": "Move a load",
      "note": "A point load nearer one end produces a larger vertical reaction at that end in a simple static model.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#233b47\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M61 28L61 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M94 28L94 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M127 28L127 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M160 28L160 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M193 28L193 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M226 28L226 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M259 28L259 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M292 28L292 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M325 28L325 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M358 28L358 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M391 28L391 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M424 28L424 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M457 28L457 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M490 28L490 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M523 28L523 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M556 28L556 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M589 28L589 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M622 28L622 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M655 28L655 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M688 28L688 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 61L692 61\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 94L692 94\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 127L692 127\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 160L692 160\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 193L692 193\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 226L692 226\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 259L692 259\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 292L692 292\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 325L692 325\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 358L692 358\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 391L692 391\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M0 327H720V440H0Z\" fill=\"#34636a\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"92\" y=\"241\" width=\"50\" height=\"122\" rx=\"0\" fill=\"#898479\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"581\" y=\"241\" width=\"50\" height=\"122\" rx=\"0\" fill=\"#898479\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M111 243L605 243\" fill=\"none\" stroke=\"#f0d4a6\" stroke-width=\"13\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M113 245L185 137H533L604 245M113 245L185 137L251 245L323 137L394 245L465 137L534 245L604 245\" fill=\"none\" stroke=\"#d49161\" stroke-width=\"7\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M313 52V111M298 98L313 111L328 98\" fill=\"none\" stroke=\"#fff2a6\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"313\" y=\"39\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"middle\">LOAD</text><path d=\"M118 298V253M605 298V253\" fill=\"none\" stroke=\"#fff2a6\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"5 4\"/><text x=\"40\" y=\"410\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"start\">LOAD + REACTIONS</text></g>"
    }
  ],
  "demoTitle": "Slide the load",
  "demoIntro": "Inspect the assembly, then use the static reaction calculator.",
  "control": "Assembly view",
  "options": [
    {
      "title": "Supports",
      "note": "Two supports at the span ends.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#233b47\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M61 28L61 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M94 28L94 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M127 28L127 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M160 28L160 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M193 28L193 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M226 28L226 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M259 28L259 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M292 28L292 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M325 28L325 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M358 28L358 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M391 28L391 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M424 28L424 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M457 28L457 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M490 28L490 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M523 28L523 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M556 28L556 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M589 28L589 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M622 28L622 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M655 28L655 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M688 28L688 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 61L692 61\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 94L692 94\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 127L692 127\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 160L692 160\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 193L692 193\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 226L692 226\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 259L692 259\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 292L692 292\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 325L692 325\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 358L692 358\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 391L692 391\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M0 327H720V440H0Z\" fill=\"#34636a\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"92\" y=\"241\" width=\"50\" height=\"122\" rx=\"0\" fill=\"#898479\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"581\" y=\"241\" width=\"50\" height=\"122\" rx=\"0\" fill=\"#898479\" stroke=\"none\" stroke-width=\"1\"/><text x=\"40\" y=\"410\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"start\">SUPPORTS</text></g>"
    },
    {
      "title": "Truss",
      "note": "Triangular members connect the deck to the supports.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#233b47\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M61 28L61 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M94 28L94 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M127 28L127 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M160 28L160 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M193 28L193 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M226 28L226 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M259 28L259 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M292 28L292 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M325 28L325 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M358 28L358 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M391 28L391 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M424 28L424 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M457 28L457 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M490 28L490 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M523 28L523 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M556 28L556 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M589 28L589 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M622 28L622 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M655 28L655 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M688 28L688 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 61L692 61\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 94L692 94\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 127L692 127\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 160L692 160\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 193L692 193\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 226L692 226\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 259L692 259\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 292L692 292\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 325L692 325\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 358L692 358\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 391L692 391\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M0 327H720V440H0Z\" fill=\"#34636a\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"92\" y=\"241\" width=\"50\" height=\"122\" rx=\"0\" fill=\"#898479\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"581\" y=\"241\" width=\"50\" height=\"122\" rx=\"0\" fill=\"#898479\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M111 243L605 243\" fill=\"none\" stroke=\"#f0d4a6\" stroke-width=\"13\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M113 245L185 137H533L604 245M113 245L185 137L251 245L323 137L394 245L465 137L534 245L604 245\" fill=\"none\" stroke=\"#d49161\" stroke-width=\"7\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"40\" y=\"410\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"start\">TRUSS</text></g>"
    },
    {
      "title": "Loaded span",
      "note": "The arrows distinguish an applied load and support reactions.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#233b47\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"\" opacity=\"0.23\"><path d=\"M28 28L28 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M61 28L61 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M94 28L94 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M127 28L127 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M160 28L160 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M193 28L193 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M226 28L226 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M259 28L259 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M292 28L292 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M325 28L325 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M358 28L358 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M391 28L391 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M424 28L424 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M457 28L457 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M490 28L490 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M523 28L523 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M556 28L556 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M589 28L589 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M622 28L622 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M655 28L655 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M688 28L688 412\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 28L692 28\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 61L692 61\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 94L692 94\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 127L692 127\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 160L692 160\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 193L692 193\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 226L692 226\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 259L692 259\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 292L692 292\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 325L692 325\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 358L692 358\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M28 391L692 391\" fill=\"none\" stroke=\"#8da9aa\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M0 327H720V440H0Z\" fill=\"#34636a\" stroke=\"none\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><rect x=\"92\" y=\"241\" width=\"50\" height=\"122\" rx=\"0\" fill=\"#898479\" stroke=\"none\" stroke-width=\"1\"/><rect x=\"581\" y=\"241\" width=\"50\" height=\"122\" rx=\"0\" fill=\"#898479\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M111 243L605 243\" fill=\"none\" stroke=\"#f0d4a6\" stroke-width=\"13\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M113 245L185 137H533L604 245M113 245L185 137L251 245L323 137L394 245L465 137L534 245L604 245\" fill=\"none\" stroke=\"#d49161\" stroke-width=\"7\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M313 52V111M298 98L313 111L328 98\" fill=\"none\" stroke=\"#fff2a6\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><text x=\"313\" y=\"39\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"17\" text-anchor=\"middle\">LOAD</text><path d=\"M118 298V253M605 298V253\" fill=\"none\" stroke=\"#fff2a6\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"5 4\"/><text x=\"40\" y=\"410\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"18\" text-anchor=\"start\">LOAD + REACTIONS</text></g>"
    }
  ],
  "sources": [],
  "method": "Conceptual two-support reaction model, independent of the stylized truss. No individual member forces, sizing, or design approval.",
  "audio": null,
  "table": null,
  "lab": {
    "kind": "beam",
    "dials": [
      {
        "label": "Load position",
        "min": 0,
        "max": 100,
        "step": 5,
        "start": 35,
        "unit": "%"
      },
      {
        "label": "Point load",
        "min": 10,
        "max": 100,
        "step": 5,
        "start": 40,
        "unit": " kN"
      }
    ]
  },
  "category": "Cities & Infrastructure",
  "volume": "10",
  "issue": "03"
};
```

## File: `tests/behavior.json`
SHA-256: `de77d81f5661504fcb2b4cb1c916d4a39a301f32dad32201d11725293edfcdd9`

```json
{
  "frames": [
    "Place the supports",
    "Add the deck",
    "Show the truss",
    "Move a load"
  ],
  "options": [
    "Supports",
    "Truss",
    "Loaded span"
  ]
}
```

## File: `index.html`
SHA-256: `a8b5516dd4fc5d1b49832d5a62f410e93f4af6b9de04fc7cbe4a07977cb9513e`

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#e8ebdf" />
  <meta name="description" content="Build an illustrated span, then move a point load and compare the two support reactions." />
  <title>Across the Span — Scroll / Studies</title>
</head>
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>
</html>
```

## File: `package.json`
SHA-256: `fcebee152d75be3a31fae46b2c39f60241990a7ce2047db03635d7deb1e6f9bb`

```json
{
  "name": "scroll-studies-across-the-span",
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
SHA-256: `311d12ba4fb0f83a9627381719983acbf961f8522f680aa185152ba2564de769`

```json
{
  "name": "scroll-studies-across-the-span",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "scroll-studies-across-the-span",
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
SHA-256: `4b63e1a8a22792fb7ca1bf2533d5376359b6b5d7051d186346f776a111d9a2f5`

```base64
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
AAAAAADwHgIOAAAAAAAAAOA9BBwAAAAAAAAAwHsIOAAAAAAAAACA9xBwAAAAAAAAAADvIeAAAAAA
AAAAAN5DwAEAAAAAAAAAvIeAAwAAAAAAAAB4DwEHAAAAAAAAAPAeAg4AAAAAAAAA4D0EHAAAAAAA
AADAewg4AAAAAAAAAID3EHAAAAAAAAAAAO8h4AAAAAAAAAAA3kPAAQAAAAAAAAC8h4ADAAAAAAAA
AHgPAQcAAAAAAAAA8B4CDgAAAAAAAADgPQQcAAAAAAAAAMB7CDgAAAAAAAAAgPcQcAAAAAAAAAAA
7yHgAAAAAAAAAADeQ8ABAAAAAAAAALyHgAMAAAAAAAAAeA8BBwAAAAAAAADwHgIOAAAAAAAAAOA9
BBwAAAAAAAAAwHsIOAAAAAAAAACA9xBwAAAAAAAAAADvIeAAAAAAAAAAAN5DwAEAAAAAAAAAvIeA
AwAAAAAAAAB4DwEHAAAAAAAAAPAeAg4AAAAAAAAA4D0EHAAAAAAAAADAewg4AAAAAAAAAID3EHAA
AAAAAAAAAO8h4AAAAAAAAAAA3kPAAQAAAAAAAAC8h4ADAAAAAAAAAHgPAQcAAAAAAAAA8B4CDgAA
AAAAAADgPQQcAAAAAAAAAMB7CDgAAAAAAAAAgPcQcAAAAAAAAAAA7yHgAAAAAAAAAADeQ8ABAAAA
AAAAALyHgAMAAAAAAAAAeA8BBwAAAAAAAADwHgIOAAAAAAAAAOA9BBwAAAAAAAAAwHsIOAAAAAAA
AACA9xBwAAAAAAAAAADvIeAAAAAAAAAAAN5DwAEAAAAAAAAAvIeAAwAAAAAAAAB4DwEHAAAAAAAA
APAeAg4AAAAAAAAA4D0EHAAAAAAAAADAewg4AAAAAAAAAID3EHAAAAAAAAAAAO8h4AAAAAAAAAAA
3kPAAQAAAAAAAAC8h4ADAAAAAAAAAHgPAQcAAAAAAAAA8B4CDgAAAAAAAADgPQQcAAAAAAAAAMB7
CDgAAAAAAAAAgPcQcAAAAAAAAAAA7yHgAAAAAAAAAADeQ8ABAAAAAAAAALyHgAMAAAAAAAAAeA8B
BwAAAAAAAADwHgIOAAAAAAAAAOA9BBwAAAAAAAAAwHsIOAAAAAAAAACA9xBwAAAAAAAAAADvIeAA
AAAAAAAAAN5DwAEAAAAAAAAAvIeAAwAAAAAAAAB4DwEHAAAAAAAAAPAeAg4AAAAAAAAA4D0EHAAA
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
33ehjIxf+IO0H05LMsWphH8Vuz+QVjHue/ff9/9uVl1k05r3/OuOZ0+of/rIffcnDvhT18fvvbnq
9409awkJT7/tu/eYp96SGNpaX1v+ycevHvzLaX8BKhPStq3+/k2Kvq8PTf/Jsi1m8d7WHb/8rNO/
bTf+8I6M5TcnTVaHiHb3qZqqsvKj/26pru0SAAAAAABZIOAYHZqpGS/nfSdF4T5eeep33nBT8i1r
p+tNb7z3y/Le+r8IUd9yc2yo92yn4sb0yardNS39I4Dmjz+ucoVFxWvil/xo6pLbHb9+47+2n+gU
35TO+hO/rXSLMLVhclLK9FvWJ8Yqt/7H7gspjBCt1Sd+d8rdZ5s7bdV9E5xQw7SkeHG21asy3RQf
+clfXH3SAaU2ZX3ewh9qxJfVjrKPO4U61jB5xo/NJ35bUHu6/OP3WqL8rxoXP+3b39WIU8f+/HGD
f71dzR/Xdwmvu9zyp8hToUr1jbffPCGypeq3nzW0ejvtNeczlBD1wvtz198c1en6/ONP2kPjEn/4
g5z0ySWrXvvI1hsShZjMJsOfSm1fi42UsZNX5y1ZEic6Xc6PP2loDVHFJ0798R0h9s+q9zYIAACu
ErflrBTARfyhcJsAgOseAcdoCFF/b+7NUrrx251vP/MnX2yhmXb7trxbfjg3ZfdnvXVsZVxSujbk
VPkf7VO/mzYtXmNp6ddAoKX2vT0H/ttXox436Tvzt9377f/1I2PZ1vJhteNQhsWYJqvaqmvtrefE
MLkqP95cUN3mexianrt0yxz9j83a3+6ubTv/gs8/+9PmPb2/DhSmTp8aK04dfa/92z+ePNUU9pff
X2jqIgUQd37/h5qzH/9nweMHv+hZQli4IfKcR5yzl3/0y/Lup8J/sFz/XU3Xp3/43S8/7ZvstJf9
vrRMiIhJtxqmTZhc/+dX3/nkdJ+ii5ictlxKN06VrNr6UblUXCExdz5499rpt/x4WsUz5e3nX9UV
mjh14eQ/2T4bkBlJqUraD+PEqUPvrCyodl14MiFWfFMtaAAAAAAAl48xOEaBMjb+e5PHC5fjt5/1
NMpwnar4XbUIjfv297Tjzr9qXPzkqQaF+9NPTv2upvMGKQJQX2x5505/+qddp7pCJ89YmBAqhiNy
8i3rH/zb/zUtVCkuR6f9s8+/lGKahFhNwAlYhDbpFikmOHXi9585Peqk9MTeLY+YPOPOZFVn9Se/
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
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
AABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAA
kD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSP
gAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AA
AAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAA
AACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAA
IHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMge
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
```

## File: `reference/1440x900-scene.png`
SHA-256: `ec376709a68e81bcf8ec8ff3e819ae6b3c518cab5f96f7e5833a85c05f9c2e6d`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdCXxU1d3/8TP7TGYm
yWQlELawbwGMGBAFl1BFsaJIq2gVbEVbFa2t1aeP+n8etU+tViygVtEq2iJtUdSKK3EBF4gQCFvY
wxYIWchkmcmsmfnfgGCEuTNJSCa5w+f9Sm3I3Jkzy52Ze773/M7R9ht/mQAAAAAAAFAytQAAAAAA
AFA4Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8ABAAAAAAAU
j4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAAAAAAxSPg
AAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAA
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
eAQcAAAIAAAAKB0BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj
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
AACA4hFwAAAAAAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAA
oHgEHAAAAAAAQPEIOAAAAAAAgOIRcAAAAAAAAMUj4AAAAAAAAIpHwAEAAAAAABSPgAMAAAAAACge
AQcAAAAAAFA8Ag4AAAAAAKB4BBwAAAAAAEDxCDgAAAAAAIDiEXAAAAAAAADFI+AAAAAAAACKR8AB
AAAAAAAUj4ADAAAAAAAoHgEHAAAAAABQPAIOAAAAAACgeAQcAAAAAABA8Qg4AAAAAACA4hFwAAAA
AAAAxSPgAAAAAAAAikfAAQAAAAAAFI+AAwAAAAAAKB4BBwAAAAAAUDwCDgAAAAAAoHgEHAAAAAAA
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
t9Y7vKK96a25eeNnOezL8g9WhdvOX1lysEjU1wnEjvieI2dc0T11c2F+qV+03hleHYhIq9UYDAaL
1SKiTq/Xx8e3exQpy2QyCaVRazTdMtLFmUlKtonOkJySLDpDalqK6Axp6amiM6R3O9M9pG3OfM+k
XdrtOu2aTJ1zLicuLk50AL2hzWdsO41Or+ugV1+XoItPiBdRl5CYIP0c/z0YDFZWVAUCAYETlBZw
mDNmzJ4yKb3irT+9+vAq+/G8YNm7K/VpPafkWCsFZPjsy55ZuEwAQPT4/Y2uBrfDEe3gWep1u92e
BmeDiBZXqnT82iGHkh0n0Nh4pKxcnIH09FS7vdbrbf/oPrxuGWlHq6p9vqgmsyqVKr1bmnQQ2djY
KKJIrVZL6UZFeWWUD141Wk1qakr5kfJgUESTTqdLTrEdKasQ0SX12RITE6TnWUSX0Wiwxlul/UpE
l5TJms2mqqpqEV1mc5zBaKg+ahfRZbGYpS6uvbpGRJc13qJWa2prakV0JSTEB0WwrrZedABvz3hh
MQhF8Xl9Z/h9F1JySpKrwdXQ4BLRlZKa7HQ4XS63gAyFBRwpI3JvGKwrXfnR/NX25odU3oqDyz48
8Y+mqo2r7p86dKhNJ7z1xau/+MPCrwuOfabp+45fPPdyQ/7yVbbcaTndU/W+0u2FTz27/P29x46T
zD3/++nZ0+xfzy/JuCEvq59FV1e+442F78xfc7It7ZBLpzx047BR6VaDcJVuKnj8ufxmZ7+lSy9/
aPrIUT2tBm/9npKSFe/mv1o+8NUnrhoqZZ3T79wwXdrGt+HV5298s8wb9qb0aVlz7po6Y0SawXm4
YPXXb5TIPB3mno8+feeMntJv13zyzjXS/9UVLr3usa1Zd93zQs7hp95x510xdGi6qW7l69c9Wznl
T3PmeD+67sGvt/mEPnPgrKtz80b0Gtp0V12lJTuXLH7v1e8GmBjzfn3s6kvr864eOTrd5HFUrFr6
zsPvllT5TjzMydf86cbsoTZ/6fadS94ttE7/2awTt3wa+Yeps+TmXXT71SNzjz9d20tW5efP/7Sy
PtSLPmfyyNzsjH426c7Y9+zY+OLC/PdbMuhAbk/Qpd7+xK/miC9ufGRlkVN6tofOm3vzJHPJ4/e9
skjaE3S2Gx6e81Ba4a2/WR5pQJA2a2zeQzNzmh6C9Oi2F7+48L0lO45/3BhHXXrRzIkDRw3qnmkR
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
nu2sS6WrpK1Y9JUh74JJWTaDt/4Hr4XOkpt30e1Xj8ztaZUu2rO9ZFV+/vxPK+t1qbfPnTPH+9F1
D3697djdsPaV2VVac/+Pi3xTP9xLD8ncDgAAAADgdEoKOLylxX94NvXRu8YaCt97Kr/SI/xVJZVe
kSH1VuMH581Lr1y16ovHV2dMmTr2jl9PPfSbvy8pPdFdtw2bM7XkjYULHyjxx+vqa9Ozn3psxiRx
YPm7XxTYbbl5uTMeuDVeLPzdquOZSDjWvrnzHroq11ny1qv5Rb7UCXnTH8uUesiV32+hT5t25w2l
OzYuW1RszcmdNfGaPzkrb3yupCr07emGXn3DQyU7pTAiP3PoDXmTn0zvXqTrZS3ZuGjhxqxxF0yb
Nf3+0uceWOM4dsMDH3v01mnp9oJVH87f7h8yLnfa7NmpYuEd32Uc0sMc+tB9GUWrC+YXWpse1F03
Z+bUZ2W6pK77CkvWtZPHPnZX5bZHvt7mPNn0dKnpt95d/r5t4LWTc558WOt5ZOn7TU+adtTVt74y
O0uUbHxj4c4Sm3Tdi154yHjHI+/kV5y4bl6eoTD/d3e/cshs9ZQbr7zz1nnjfFJDD2+3VzpFamav
eJ1WSqIiPp/CNvD2yTvfWLTw3u0id/o1j82a/lDFc79b5TjliqWFHz38junJqalFS99+dbtbeF0l
JU3pxrUP/OrJccY9hQVPrS4Tg3NmXjHjFZu48U+bjkdRQm+bMj1nxdK3r1tdGZ+T9+jsKSdeC21W
3vS/3pVVuvrrp949XGr3G2ypo/RGgxD1P2xXn5n9ZPhdpWX3v2U39YO9tJJ0AwAAAABaQ1ElKk77
hh1lVV6ftfTAqjUHv+uLmo/911s2/7FXFh0bgLCixL/44ZwpOba3SitP9DNdBYuXPvVdT9J44Z15
E8wHnnpw4Ys7mrZfkr+18onZM6bnji78qCBCj9w46orxo0TJ4yfaemt1yZNP3DzF/IONSlctvXHh
zqbT+Pk7Dz0657Gc7CGJJV/WyNxkeeEDjy0vaLp04x79PS/kDbW++vytbx7LLFZXGub+bMKEXimF
xVU+4+irL5/Ss375n070n/OLix741WNXX5C7cmn+dzfuL1r86h0fNj3MtzbV95h71YSsA/c8uOT9
plSisMBhffPGkRMyC7bt8J9s+t7vmi58q9C++NHxt+dlrFp00JM59PbpWYbtH974yMpj4x0KlxfW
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
nJqKXf9276LVv9yf+brh2ZfeXPrNW+Z/rnrt4zuOtpuoc+2yn3z75YH4suqZf5l85byZ06orNmza
bRIHAAAAHw5hXUWl4BNTJ46N9qxpaO34g0XVNdUVqT112zqO5ol058YNja3Fo2ZeVpI4uk7Hxpd3
Hn3Pn+psbOmOmnfVNR450CPqTba2pWJjxhbnH99kU2P90dkcUWr/m5ktl46bMLns2NLOPWs3Hxur
qOzTkyryd72yYtOxSRPpZP2Gnb1l46ZVF6SSrVuT0SfnzPnuF6bM+FhB4vj2U8mNjZ2lNTc+8uUb
77i6rOQd7nOi8uJp1fHW7Tu27j92u6YddU3psRMnjB9+fGda6puOTS3pSjYm+0qrBieJAAAAwIdD
UDM44rHSoljU1dHe1fcOi7pbT1jU29XdnoqVVBUc/TrV3d55wtKorzfV3XHCHIfeKJ6fOH5d1nR7
Z7L97WM8+tq6uqOiwvzEsUcs3dGeOra1eGFpUTyquv6ZZ64/ebc6Sotj0f7Gh76+dPfcWfM/d9vM
z93W2vjq6p+tX1Hb2JjuXPPEkqhl1oJbpz94w/QHmhvX1jWs+Nkr9S0n3bv8REFJZmeS3b1v/13f
wCNQVVJ+PGGke3pTJ96RgV3KjwAAAODDIqjAkR58Y19UMtAyor5TLhp7wqLSspLSRF9jc190JuKl
xYOTII4WkFh5UWGUau0diIJrvb8AABAASURBVBp/8KClu9u70lHzloeWNTSddN6Lvt3bBiZWpFoa
n/rW4qe+Fau++qrbZ0y5874/vzzx5LznW1NdyTXLfrhmWVT+sQkzZ9TMvXXOP4xNf/6RTbtP2ERv
qidTXsaWDQSLo/NWEgVjymIDvcY5NgAAAGBQWIeo9GzdsL0pqvhsTcUfHNCRSQkt7YlRMyaVHZ3W
EC+ePK26IurY0tRxhh1gbPWUsUdbRmL46GmXlbQ37tiYPNWaXa21Da29ZRVjOnfWvrzjhF+Nx48r
ObKTjb9qWLy8fmNn4ZjqstITFrT9bseKZbWrGtOlY0dXnHxoycARLs1RxZVXTT52QErJ2AnTxsbb
m3bt7ooAAACAKLiTjLY1vLS44Ypv3fUX3y1+8dltfaWZBlEzurd25aJfJBs3vPTsjIvn3TnngdS6
umRUetmUhVNLml56YcW2nujMJEbNv++23pWvNKUKJt98y+yyluXfe7Xx1Kft7Nvy3Opna+bNe/Bv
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
qPco3wAAAABJRU5ErkJggg==
```

## File: `reference/390x844-demo.png`
SHA-256: `572d33902a7c5ea6999f4e6433e22c7178bd08857eed3be3ae70c114f4ad0df5`

```base64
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
IOoAAAAASUVORK5CYII=
```

## File: `reference/README.md`
SHA-256: `bde9da9e557616dff03f1b3af7da898fb5515469a9a0b1f0044aea3e298d9777`

```markdown
# Across the Span — screenshot references

Headless Chromium 159.0.8154.6 on Linux; device scale 1, en-US, light color scheme.

- `1440x900-hero.png`: desktop opening.
- `1440x900-scene.png`: desktop plate 03 at 62% progress.
- `390x844-demo.png`: mobile activity with its second comparison selected.
```
