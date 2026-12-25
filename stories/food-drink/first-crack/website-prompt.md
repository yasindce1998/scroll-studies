# First Crack — Website rebuild prompt

**Scroll / Studies · Vol. 03.02 · Food & Drink**

Rebuild this finished editorial site in an empty directory. Color, sound, and aroma are clues to what is changing inside a roasting coffee bean.

## Scroll direction

Desktop: a pinned four-plate scene begins at the top of the scroll rail. Each quarter introduces a new plate; the final portion of each interval crossfades to its successor. Scrolling upward reverses the sequence. At widths below 960 px, heights below 680 px, or with reduced motion, the same illustrated steps open in normal document flow. The interactive activity works in both layouts.

1. **Green coffee** — Unroasted beans are pale and dense. Color is only one piece of the starting condition.
2. **Yellowing** — As water leaves the bean, its color and smell change. Roasters track the pace of these changes.
3. **First crack** — Pressure inside the bean helps produce audible pops. This is an event, not one universal temperature.
4. **Decide where to stop** — More time and heat change roast character. Cool the beans promptly at the chosen endpoint.

## Motion layer

Lines drawn without a fill draw themselves. On load, the cover's strokes draw in over about 1.4 seconds, staggered. In the pinned scene, each plate's strokes draw as you scroll through the first half of its quarter and stay drawn, and each plate settles in from a 3.5% zoom. Scrolling upward undraws them in reverse. With reduced motion, below 960 px or below 680 px height, the strokes are simply drawn, with no zoom and no animation. Dashed lines are left alone. All of it lives in `src/motion.ts` and `src/motion.css`, loaded by a second script tag in `index.html`.

## Interactive activity: Compare endpoints

Inspect two stylized endings to the same profile. The controls expose Lighter endpoint, Darker endpoint. Keep the accompanying text readout in sync with the illustration.

## Rebuild and verify

1. Use `python3 tools/rebuild.py stories/food-drink/first-crack/website-prompt.md ./rebuilds/first-crack` from the collection root, or create the files from the fenced blocks below. Copy the text exactly; decode `base64` blocks into raw bytes. Every block carries a SHA-256. No runtime asset download is required.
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
SHA-256: `09e5eb48bc8ccd65ed834ba53a622da01261f9fa4f194d016674a64bf9103fb3`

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
  --paper: #f4e5cd;
  --ink: #33251f;
  --accent: #8d4626;
  --wash: #e2c49e;
  --mat: #33251f;
  --light: #fff0d2;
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
SHA-256: `841b257e2174df91a3453eb4f6b5a8e221a5c5f5ebf44d3655380427789f4bbf`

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
  "title": "First Crack",
  "deck": "Color, sound, and aroma are clues to what is changing inside a roasting coffee bean.",
  "layout": "feature",
  "visual": "A roast profile in four cues",
  "cover": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#33251f\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"translate(172 126) rotate(-27)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#a6ae69\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(299 126) rotate(-10)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#d1ac70\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(426 126) rotate(7)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#b88151\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(553 126) rotate(24)\" opacity=\"1\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#80523e\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M85 352L655 352\" fill=\"none\" stroke=\"#c6aa89\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M85 337.52L196 293.32L307 269.4L418 249.64L529 241.84L640 234.56\" fill=\"none\" stroke=\"#edab67\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"85\" cy=\"337.52\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"196\" cy=\"293.32\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"307\" cy=\"269.4\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"418\" cy=\"249.64\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"529\" cy=\"241.84\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"640\" cy=\"234.56\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><text x=\"84\" y=\"389\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">EARLY</text><text x=\"660\" y=\"389\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">LATE</text><text x=\"360\" y=\"424\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">ILLUSTRATIVE ROAST PROGRESSION</text></g>",
  "frames": [
    {
      "title": "Green coffee",
      "note": "Unroasted beans are pale and dense. Color is only one piece of the starting condition.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#33251f\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"translate(172 126) rotate(-27)\" opacity=\"1\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#a6ae69\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(299 126) rotate(-10)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#d1ac70\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(426 126) rotate(7)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#b88151\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(553 126) rotate(24)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#80523e\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M85 352L655 352\" fill=\"none\" stroke=\"#c6aa89\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M85 337.52L196 293.32L307 269.4\" fill=\"none\" stroke=\"#edab67\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"85\" cy=\"337.52\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"196\" cy=\"293.32\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"307\" cy=\"269.4\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><text x=\"84\" y=\"389\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">EARLY</text><text x=\"660\" y=\"389\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">LATE</text><text x=\"360\" y=\"424\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">ILLUSTRATIVE ROAST PROGRESSION</text></g>"
    },
    {
      "title": "Yellowing",
      "note": "As water leaves the bean, its color and smell change. Roasters track the pace of these changes.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#33251f\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"translate(172 126) rotate(-27)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#a6ae69\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(299 126) rotate(-10)\" opacity=\"1\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#d1ac70\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(426 126) rotate(7)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#b88151\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(553 126) rotate(24)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#80523e\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M85 352L655 352\" fill=\"none\" stroke=\"#c6aa89\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M85 337.52L196 293.32L307 269.4L418 249.64\" fill=\"none\" stroke=\"#edab67\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"85\" cy=\"337.52\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"196\" cy=\"293.32\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"307\" cy=\"269.4\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"418\" cy=\"249.64\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><text x=\"84\" y=\"389\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">EARLY</text><text x=\"660\" y=\"389\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">LATE</text><text x=\"360\" y=\"424\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">ILLUSTRATIVE ROAST PROGRESSION</text></g>"
    },
    {
      "title": "First crack",
      "note": "Pressure inside the bean helps produce audible pops. This is an event, not one universal temperature.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#33251f\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"translate(172 126) rotate(-27)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#a6ae69\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(299 126) rotate(-10)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#d1ac70\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(426 126) rotate(7)\" opacity=\"1\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#b88151\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(553 126) rotate(24)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#80523e\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M85 352L655 352\" fill=\"none\" stroke=\"#c6aa89\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M85 337.52L196 293.32L307 269.4L418 249.64L529 241.84\" fill=\"none\" stroke=\"#edab67\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"85\" cy=\"337.52\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"196\" cy=\"293.32\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"307\" cy=\"269.4\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"418\" cy=\"249.64\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"529\" cy=\"241.84\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><text x=\"84\" y=\"389\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">EARLY</text><text x=\"660\" y=\"389\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">LATE</text><text x=\"360\" y=\"424\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">ILLUSTRATIVE ROAST PROGRESSION</text></g>"
    },
    {
      "title": "Decide where to stop",
      "note": "More time and heat change roast character. Cool the beans promptly at the chosen endpoint.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#33251f\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"translate(172 126) rotate(-27)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#a6ae69\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(299 126) rotate(-10)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#d1ac70\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(426 126) rotate(7)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#b88151\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(553 126) rotate(24)\" opacity=\"1\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#80523e\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M85 352L655 352\" fill=\"none\" stroke=\"#c6aa89\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M85 337.52L196 293.32L307 269.4L418 249.64L529 241.84L640 234.56\" fill=\"none\" stroke=\"#edab67\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"85\" cy=\"337.52\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"196\" cy=\"293.32\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"307\" cy=\"269.4\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"418\" cy=\"249.64\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"529\" cy=\"241.84\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"640\" cy=\"234.56\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><text x=\"84\" y=\"389\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">EARLY</text><text x=\"660\" y=\"389\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">LATE</text><text x=\"360\" y=\"424\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">ILLUSTRATIVE ROAST PROGRESSION</text></g>"
    }
  ],
  "demoTitle": "Compare endpoints",
  "demoIntro": "Inspect two stylized endings to the same profile.",
  "control": "Roast endpoint",
  "options": [
    {
      "title": "Lighter endpoint",
      "note": "Stops earlier, leaving the bean lighter and the developed roast flavors less dominant.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#33251f\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"translate(172 126) rotate(-27)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#a6ae69\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(299 126) rotate(-10)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#d1ac70\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(426 126) rotate(7)\" opacity=\"1\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#b88151\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(553 126) rotate(24)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#80523e\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M85 352L655 352\" fill=\"none\" stroke=\"#c6aa89\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M85 337.52L196 293.32L307 269.4L418 249.64L529 241.84\" fill=\"none\" stroke=\"#edab67\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"85\" cy=\"337.52\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"196\" cy=\"293.32\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"307\" cy=\"269.4\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"418\" cy=\"249.64\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"529\" cy=\"241.84\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><text x=\"84\" y=\"389\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">EARLY</text><text x=\"660\" y=\"389\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">LATE</text><text x=\"360\" y=\"424\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">ILLUSTRATIVE ROAST PROGRESSION</text></g>"
    },
    {
      "title": "Darker endpoint",
      "note": "Continues longer, with a darker surface and more prominent roast character.",
      "art": "<g transform=\"\" opacity=\"1\"><rect x=\"0\" y=\"0\" width=\"720\" height=\"440\" rx=\"0\" fill=\"#33251f\" stroke=\"none\" stroke-width=\"1\"/><g transform=\"translate(172 126) rotate(-27)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#a6ae69\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(299 126) rotate(-10)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#d1ac70\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(426 126) rotate(7)\" opacity=\"0.5\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#b88151\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><g transform=\"translate(553 126) rotate(24)\" opacity=\"1\"><ellipse cx=\"0\" cy=\"0\" rx=\"38\" ry=\"53\" fill=\"#80523e\" stroke=\"#f3e4bf\" stroke-width=\"2\"/><path d=\"M-4 -45Q23 -17 0 0T-4 44\" fill=\"none\" stroke=\"#442a23\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/></g><path d=\"M85 352L655 352\" fill=\"none\" stroke=\"#c6aa89\" stroke-width=\"1\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><path d=\"M85 337.52L196 293.32L307 269.4L418 249.64L529 241.84L640 234.56\" fill=\"none\" stroke=\"#edab67\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-dasharray=\"\"/><circle cx=\"85\" cy=\"337.52\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"196\" cy=\"293.32\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"307\" cy=\"269.4\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"418\" cy=\"249.64\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"529\" cy=\"241.84\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><circle cx=\"640\" cy=\"234.56\" r=\"5\" fill=\"#fae2ad\" stroke=\"none\" stroke-width=\"1\"/><text x=\"84\" y=\"389\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"start\">EARLY</text><text x=\"660\" y=\"389\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"15\" text-anchor=\"end\">LATE</text><text x=\"360\" y=\"424\" fill=\"#fff5dd\" font-family=\"monospace\" font-size=\"16\" text-anchor=\"middle\">ILLUSTRATIVE ROAST PROGRESSION</text></g>"
    }
  ],
  "sources": [],
  "method": "The curve shows relative progression only; it is not a roast recipe. Probe placement, batch size, and machine affect readings.",
  "audio": null,
  "table": null,
  "lab": null,
  "category": "Food & Drink",
  "volume": "03",
  "issue": "02"
};
```

## File: `tests/behavior.json`
SHA-256: `b7b494636b53539f70923a7aca8c6a75a925a4b9eabf30e148bc1a0b2cac9f54`

```json
{
  "frames": [
    "Green coffee",
    "Yellowing",
    "First crack",
    "Decide where to stop"
  ],
  "options": [
    "Lighter endpoint",
    "Darker endpoint"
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
SHA-256: `d08a7f528d090620aedae9c5a424af077b3e9678aa3992f2a37789503415958a`

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#f4e5cd" />
  <meta name="description" content="Color, sound, and aroma are clues to what is changing inside a roasting coffee bean." />
  <title>First Crack — Scroll / Studies</title>
</head>
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script><script type="module" src="/src/motion.ts"></script></body>
</html>
```

## File: `package.json`
SHA-256: `05aea0f88b870259519f4d820947ad54eefb1813bd1bbee38a6267142cd64d36`

```json
{
  "name": "scroll-studies-first-crack",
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
SHA-256: `439c3900537f629bd314efc87dfd495ed91998a6b2ec85b33efcaa01fb21c9ef`

```json
{
  "name": "scroll-studies-first-crack",
  "version": "1.0.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "scroll-studies-first-crack",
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
SHA-256: `8d562e637e0961c3dd39eea312823136d9fe686f8b053b94589e73c957961195`

```base64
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
7hWLStf8raJia4VrcW6slVeH35k5Wj/SXr5xY8Xki0pNupyShGWfAAAAAIac1pxvE+vLtx1smzu5
79o+bcHd99/t77tFxbXzsVtWrBbzb33gprk297ZV/2/l8hU1d9/7w54zyq6qNausS29dduvcfOnM
bI1t7eur3yxfOr5n90fDtnUbXSVL+xbmx8XfWf7sa7Ybr3n07kk50Vr6jn8tf3NdxeKx3XXr0snv
1dvE9BtnFB1/XZ974bLHXXFtUTn+oye6+wbctXxj2hW3rrhvuqlx/TMrH7n7jpq7Hrpx8kkfAX/j
e6vWX3Lr3Q/PLzVJKcb/u2PFqvbJ1926YvH0LFGzc2O52yVEumvv/7vjF2u0869bds3cUm3jtlef
fGzFva677ltS4Nr2zMpV9fOXLVs2PUvbXldeXj90WxoSRF5NRk1lSy6ZaxPt6//fDZd/9bJrH/7X
xmZfr1e7XB5/dItEie14Xwf/rifvXfbNq26LNpLIOfOKC3v2g/j97e5oQGVO695aoTF3V4W4XO4h
qhByHVyzep92+gWLS/ubjelyZkhpiNZftXr5zZecf9Ptj6zb7xIJpzNnRR9Jl7u9/7VS/l2PXPXV
hWdfHj2++ocNn3xU6dMvWTrdKhrfvP/aK8/76l0/X723jfIrAAAAQLYsZYuuu2JS+6q7Lz//miuv
vev2+59fW97hO86d27a9ua4x68Ibr7moLCs9p+Sc6761pLB5/ZpdnzTsNE5fes3V80vStVqdVls4
f1GpS0oZOqKv8TdvXLNLlC2an9A6AvP8r9y4ZEaRWaszay2l0juXPpiDzu5/r2b9mxXmyRfOzRKD
6QSPnq9x6+qNnaVLvnXd4pJcW9aMJdfceGGW9FGVt/fj/WqLl9z4lXPK0qSH0VXx5poK04U3fuvr
80tyzabcsnmfv2KelNq0lb+2riZ/6a3/c9HcgnRb1qTFX7luSVr56o3SKX9/e6ffnD+9LHr/9MLx
Cy5cPENW5RtCdhUcutILfvmPGbvWrV+9bv36jW8+cse+ivs+if36x1VTFW00o5209O7rLyo8zldr
aL+IbdteW1OTtfjGGQNpwJM278b7n79w65o169at27jx2Ue2Vbgfve/SsUmQsB3pwaGVkqYjt5rH
f/2hh+dv3LBmzZvr1u9as/Luiv5lkAAAAACSUtq86+7+99Ud1RVV5ds2rFv30r03PFO45NaHbpyX
fvR6yu9qbHZp86cf6XxhtpaVWp8tP9jumh9dwZizSks/rZ3XFc5YMv35lWu2Vs9fnFOzYU25Zvqy
GbkJXKNpjYVl+Z/2EjTnX3hhyepnX93WPnmB9uCaNXW2+f8zPb4C9n447qOnba9v9FvLph/pNmqS
PlrtuuYal3/eyZZ7WltJWU7Pg+x31dS7tCXTS49aLEu3Nze6oqelH+l9c05xu0sUTp9f5l+5/Kp9
paXF0+fPXzx/xiQCjkGnzZp04eXS0bD+4RuWv7lu1fqlcy/tKR8ym43S/7fXSN8nM9KP+bXXTrrx
oW8Vrlt5x7O7Vq/auuRwxZRWa4vu+PC7OvzRQo6Aq93d/d5MQ/HF9Netf3aDv+wrSwbcxVdYSmd8
6cYZX7r64NN3LHts20vPls//4dyTZj0aoY3uFvGLQDTIkVI6cXjnz2f5XM3Ss1zYTDZzvx+J4/Tg
6GYqmrv4W3MXX12zbvkNj2xc89L6KyZflCMAAAAAyJU2rahMOmZctPTKrY/cdctq6Y/8GZ8vFAMk
LUh6j0TImn7hDPP9b26smVG25s0a27zrpie2N6K2Zwf9kRdz5l8wfdUTqzfWlZrfXN9esGTxuCE6
EXusR2/xQN7B0WXxWk3vpd3xVnFa89xbH192rLXY/Lsfz9+4fuu28oPlz6589rH8JXffddt8Oc2+
lNcWFff+9es31Lh7Xuj5avldLZ/sn9DaymZEV9YVLz2yamuDP1rOtGtbnfOo96HNmrf0ygtzhGv9
86vLD78rc+Fk6Q39FVu31fhF+77121qEyCwtsw5BAw5n+ZvPlpvmLplfNJA0xde+c+26T3Z5aHse
Cnd7e+Dkb6k15dikJKW+PPrI+Bsqtta4ogGq7bP/ur9547NvVkQLMSYXxl0Y0la+Ye225sNfi8Nf
uU4XXYIBAACAEUJjK5TOELsbu3ep9z2DqjXnZJn99dsaD6+/hKuzvMKtPX5vgfTpi+bbDq5e9dKq
9c05888sHeRCdV3OpAvnmspXv/bs6o2u0kXz+9M6QIoSRD/WX/316aNnsZXkaN0VFUe6Mbhryuv9
5vxC6ayzlMyYtdGNJJ+8qrG8+Ti9CrS2wnyz/+C2io6jby8tsfn3rS9vPuab6WwlC5ZcftOy237/
+P1LC5s3rq9yCjmR2ZjYxnV/Xb5uZXRAqS3QWFEfLS8onfTJ9BChK51/9eLXlq+p37ZqxVdXRwed
+qff+vj0gqPjN9ukK66YtO6R7iKOu+fnaqMtLa6Ym3nv+m0rr73mMa0nuu4uvWDJ0TFh/br77yrv
qWXQGqcvvemmPlHWiV97PB0bV69vLJy/bO4AU7H2g6vu/fO9wppTmKX119U0St9aJdNLrf14y7Sy
xZNs698rf+yHl6wyCpdH+l4qnT+3b4Th2fbYXV99pKU9+n1TfOHSuZ+EL+5dq/7wyLr6xppO6YWN
j9z/zWezFl9309en96o98e9atXzZmk/GxC6+8aavd1em+Gtevf/+bdFvyxyNv7Eq+lOvcFyp3Oqd
AAAAAPRwbnt+5Roxd/64nuWYq2brs0/u8tvOn979R74tJ82/fl9j+/yeYQXp0y+5ovSuJx/5a9mt
l/c0GV1dk3Vh9yb9Y6+fzSUXXliw+rF/12gn3bi4ZPDrKdKmXzjDdstLz0Yncs7ox7lnrS0nS+uq
r2h0z7PFMHH2hI+ebcbSC7PuWPXEYznXLO1uMvrImo6y6y7o3jVjLZ2e71q1bl3FjC+Vmtq2vblq
Y4s4TvpjibZB3PjII/+vUHzlkyajYvqSeUVll1w9d/39Kx9+2P8/V8wfnyuat67fsFGMW3phiWv9
q6vbCxbPnzTWpnXW7CxvFLbFMpt9Ka+Aw1R2xVeu8L+25fqLdgAAEABJREFUbv2+inbpST9u/pLL
rlvaex5P2oJb73rA9sTKZzc2ulrahXX69Mxjfbm1YxdfMn/VrnXrn3+2fMZN0vpcm3XOsmWu+1c+
sr5eSjfMZZcsu/uSz45WdTV29++I0pjb3T7RZ8bKiV97TL6K9c9udJddt2igkaSUyFx9XdWzqzds
q9kn/XM5089fevVXLuxfj9Lcxdfc3SgeW721vNEjRUVl8y+/deln5i1Jj545s7AsOr3p85/unfG3
V+wrr2j55IWqivbOnGgK0udbur2m6pP2N9bCT15rm375dUu0q9dtrIk+RpllF15y9dUXzJBdT14A
AAAA3SyFM+YXvrpm1ZvlFdE1lLCNm7/4xoeumD8jug7Xll54ydx1K2+5/KVPxsSWXHHfMu0jf3vy
luvv90fHxC6978orpp8gGtAWzj+/bNW+irJF8wuHYoltKV10Yemrj7XP6Gd7UUvZBVeU3f/IDVc+
FtOY2BM+eqYZ1y27z/bXxx6569meMbE33nXdkpLu1aV27JJrbm3865M3XPmIX+TMvWzphZNq1h/n
39AWfP7uu8xPPvPkymWPRYv9jaUXXj83envWRcvuNa965sknVzx7v0drzs/JySxbMrl7o1Bn+aq/
rVrZU5kSvf/dV5QMyVzRhFG46j8SGB7urSuX3bFx3N2P3rRg0HvYAAAAAIBs+CpevOOWl2y33n/P
4iHpAeHa+/AtKzaWLXv0ViYhyJi8enCMLH63v3TRdTd+ZS7pBgAAAAAc4W9ev+qlctu8JXOHpsOl
v3rdv9c1lixZMo50Q9ao4AAAAAAAJIuGNfdfe/9Wbdmiq2/svV9+sPgqXrzlhj9X2KYvue6aqxcX
EHDIGgEHAAAAAGAA3l2/YfnyX4ih9cw//pCT068GGT2+8tXrGxubxeArKsz/y18e7v/9q2vqrrrq
ZiETt99+wyUXnytkgoADAAAAAADIHj04AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAA
ZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj
4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgA
AAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAA
AAAge2ohKxs3bhMAAAAAAGDwzZ07XciHwlX/kQAAAAAAAJAztqgAAAAAAADZI+AAAAAAAACyR8AB
AAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAA
AAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAA
QPYIOAAAEAAAAJA7Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACy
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
ewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4B
BwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEA
AAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAA
AADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA
9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZE8tZGXh2ZcLAACAAXr7recFAAAY
0ajgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYI
OAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4A
AAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAA
AADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAA
skfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwR
cAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwA
AAAAAED2CDgAAAAAAIDsqQUAAACSnbv28WUvv6ed+IN7z5pgEvZNr969sir1q1+86/MZmuhrD/33
D2/+d7PLa0yfe9XZ1y7svlF85m5xCdq3b/z94+V7W0XO7LnXXj91jKnndueGx19+fG1nUAhDXtaU
s2YvvWhUqrbf79Xf9N8VL68fe8FdV+UZT3C3lvL7b3t3b+DTG0Zd+cW7PtfzSTl3/P3Np15paBOG
0Wed8e2rSjMO/+vBhvffffwvByrtIn3qlP/99rwp1uitgZbyX/e8K402PS9r5pJ5Xzgjw3iyD9O+
/+N/Pbt7y8edXmE+89bLrp1zkreQHvkfrqzySteMhpyiUed/7YxFY3U9n++/7v7Py9XddzKaR5WN
Ov+L8+YXR19lf/+/P3y4znvkXWSMu/X+RVNMIlC1YcUPt9Wmjrnp/nNnGptW/fA/6zPOvveH4zOk
R/7Xz/5hu+VrP//C+fneLb9f/fA7/snf/MLN56bF/bUGAJmiggMAACD5maxTirWipbMhmiT4Wis6
HcI8Zqyleynr2fKXN56V0g2NSnjaNv5h7X/2+0TCdR546vc79tot4ycaGjd/8Phzhzw9t/s9NYeC
GaUFc08vyHA3b/zHm//a7un/e7XvLl/fYl10TtZJI4ao1KwzL5pynnQsmX7+WGP35x5sePud369u
aAuo1AFv5dq3Hn+jtScGCVTtePwP+yrtIbUm1Pbxtt//SUpmetOmaPxt1XWvP/zyqk0n+4D9HVv+
vvG9j4Njzpl43kWjCk2iv4wGQ8DbuHvfX+5/Y31LsNcrzJPPGjcjz1+7efdTfz/Q6o/epCkaf/GS
cZPzpKuqUadP/NxFpbm9gwp77fpyT+CY/0rAX/PGm4+/48o55+xrSTcAnNIIOAAAAGTAkDvRog50
RlfDUqZQ5RTGjAl53UUBLbVvbvaKounLf3/1Q8vGpYvODW83DyBj6Jdg6/aKPXbV+KvOv+22cz9X
JBo37T3g7n6NNvtLd3/95ysu/vbN5y5dmK4WIU8g1O9369zxRm1g7JSZ+f0qKlbnjb/4q2csveqM
pV+bN39sdyTi79zxRoNXk3vVr65+9LdnzzCG9r5zoCaaF/hqPthXGTDMuGnpo49/8WsTVd7t5Tvq
P40Y1BPn3fX7b/7s+gKD8O74oMl+4n9Yq9aYVMJomXmR9K+fdX5Zv9IYyagln/vN40uvP8sgPA3r
y72fxhOp2Yu+tujmm8+YbJQe2U579yuM+aUXf+2M80sNQlimXHTGlz43KqNPIYx/zwe19mMlHK0V
mx//S0OgdO61XytJFQBwKiPgAAAAkAF1xtisDOGtqfJ4Aq4Dh0LqvNzC7oW2p7Op1SNSivIyTOrU
vOxco7BXd9j9IqFCrdWdXmHIMHZuKfdkZGqFvaeWpIdvz+NPf+NrT/5itWfMkrOXzrb0850Gqire
3K+bctGojP7dP3ho73//8f6qv7y/6oXyA53dN3mcB1pCIjOj0KrWpKaPyZPintbWaFzhb5AyII1l
QpFBo7UUFhtEwHm4UuIIrTqjrKRQIxyHmltP8nBpc0stak/Df56rahUDpLVMmJ2dIj2A+zv7phNB
e0vPFy4r46QlIRpVztQszf69O1o+Ex4F2l7/0+7agPX8q8rG9L+0BABGJgIOAAAAOTBm5uWmitby
NntLa41dZIzN6Gl1EfD4PdIS2KSK7k3QaDUaEfS4jrOZIWahgDuaAXjKd/zrH/uiJRIBf69qAlXG
nCnnnZ6VIrx73yjf0Wcvxgn49ryxrzVz3KJSnegne/N7r+x4XTr+Ub6nJ14JeKXPVK0xaKKfvMqo
UUU/MH9Q+H12Tyh6i7b79lTpnwjZO49OBzQabXSjSyAkTvRwBfJBdD4AABAASURBVFs3vfv753xj
ZqcHPnj/X+87W8vf/+2v39/RKfpJY9JG/5FA8NN/xH7g4W//6ZYVu+0Tp1/7teL+lF0Yy8ZPMbWt
/6DzOB9p55YP2hJdtgMAskPAAQAAIAvG9Al5Ku+hQwcqDrUGtIUTrT07JaRVenT97A5Fl74Bf0Ba
8Bt7FvwJpJJW6dL/pZ5xwa9+vWCCKZqkpH76T6gzpk1devNlP79rXLqn7rW1/dsg01L15nbfmItK
C/vdkVQ9ccHPnvrWn/8uHVdcXNy9q6U7oQgGvIHoJ9+9O0a6RasWWlWqURW9xd99u90XjTmit/QR
CPijSZDmhA+X37nllSp7XumXvnn2Fyb6N/7lnTc3N+3ZP4AEScqGuhMoXa9/xDx+tpQHCW+LM6Dp
1/YcjSl9/mxLw+aKBvdRr1GNOmvKjAzR+PbWLfX9jJYAYKQi4AAAAJAFrXHMWIuwN294v82rsY7J
OxwMaFKtGRrhOdRq9wtPS1ODRxgzrf2ZYxLobD2wv6mmXwUXqtQ8o1p4Gw55Am5nzSG/MBozTD0r
86Dnk/0dGqPReCRqOYlgzabyA9riRdP6u5/l2IyWDKsQnR0NnqDwdB5o6b4lGvwYUzO7t6UcirYs
aYjOMzEWZvZ9UPxBe/nBmoBIKTrxw+W3e0JBt8cjrPO/VjbKXvfyK82BvKzc/jbi8BzY3OQV2twi
y6dvkZp9/jc/d/NX09WtVf99v7V/WYm28PQxuS0Ne+19y0001vkXzfrS53MNnrr/vNJAEQeAUxtj
YgEAAORBl1GWnrL6wM7dQuSVjrEe/jNOk1+yaPa2vR9s/O39tcZDDW3Cet65eb13PbRu3rbK3j1z
RGOeeVHZhMNvGGx4+637/tGWs+QLd30t+2SrdXXGxDGFmua9f3nt1+8H91aLlNPHjOmZulq/49cr
dnjysqXAxVNxoFZoJ5dZT772dze8ubYz46zuYpB4aNPnn5v75p/qnrr/5fWatr121egre1pR6Mac
Wzr6nW0b//Cyvch3YHfIMHvKzLxP//ANHtq76uHyA5vbvFJssTDvRJtEtNYp06wvr973+1+H5hWF
hPS5eVRjZh/VAfTYWjdv+P32zq27vSJ1zGeiHN2YhdOnvLJ26ys79pyxaIpVeOor3nyndk+FlMX4
d7zyvthfsujcPv+KJq94XulHlbs/04ZDo8o9fcb8Vxpef2fr+otyz8/n73sApywqOAAAAGTCmJfX
Mzo0pSi3V2dKy7zrL71pSYHmUJs9c8zX7rp0aVmfrhbeigNv9bSuWL1jS4uIjSZ//P9+c9xoo3Pv
bm/61ClHOkdoTNYxmaHG3VXvrd23J5B19jc/d+1Cy8n2xwRbt5fvcGctOsMa904ade65Fyy7aeIE
0VbjTj/7+ktv+1xGz/s0Fs+77a4FZxb5aqrVEy46567rx+f2jiTszVs3t3nycs++6ZwvlJ24CYhu
wpJzvnlRrvHQgbfWVjUYrema0F4plehHDw5vRZ2UbqRPHHfVbQtmWj/zauuoixdaReuB/27uCEhR
UfXe/67et/OQ9IpQ7Qe7X36louGo0g6tZcrCLMMx/yVT7qIlBYZAw2ura08yEQYARjKFq/4jIR8L
z75cAAAADNDbbz0vkCz8ra/d/+Kbeecuu3YUY00BAIlDCRsAAACGUiBknD1r6Zxc0g0AQEIRcAAA
AGAombLnfy5bAACQYPTgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAA
IHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMge
AQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED21AIAAABIJtd889YDB6rEwI0ZU/zEn1YKAMApiQoO
AAAAAAAgewQcAAAAAABA9tiiAgAAIHs/+tH969/bKOTg/p//6PTTZwkAABKNgAMAkohWqzGZDBq1
2ucP+P1+r9cnAAAAAPQDAQdwKkpJMefkZOTmZpjNRo1ErVKr1Tq9NhgMuV0el3S4PW63V7pitzvb
2uwCg8NiMRUX56ekmKRQI3oYDWrN0T+WPW5va1tnW/fR0NASCoUFAAAAgM8g4ABOIVmZtpKSglGF
OVKucdSrIqFQKOAT4bDFYky1Wnq/Sko6qqrqq6sONbe0CySCVqspLs4rLS3KyrId9apIOBT0+aUL
lVqjVKulw2gyFEpHYa70WimBqqttPFBZW1vbKDAIpK9LTnaGwag3Gg1mk0Gj1bS2djQ2tDY1t0np
kgAA9PLEE39/6i//EjH5+6rf5+VlCwBIKAIODCmtRp2ZlS6trk3S+qH7fLWx+8S1Wq3q8vr8gYDf
H5DOVzc3t0traelSIEHS061z5kzKycnseVHKMoI+T8jvC4X80oo6Gm30pVRpVBqdWqtXaaW1nm7S
pFLpkG5vamwt332gurpBICZSTjF9+gSbLbXnxUCX1+92dTns0mXQf9zdKFqTRWcyaU1mfYq1uCRf
OqQb9+2r2rptj9fTJRCf9Azr3DlTZs0qmzljos1mPcE9pZijrrbpww+3v/7GB52dDgEAAIBkQsCB
oaBUKgsKsouK8kaNypHOXR/zPnqDTjqi1zLSCovyRPfJ6saGFulMdW1do4dVXKzSrCkzZk7sOf8v
RRl+d7vP1RkOh078VuFQQDoCXa6eF1Vqnd5s05pTs3MypMPp9Hz88d79+6sF+q24OG/G9Ik91THS
Q+torPd0tIeDgf68rd/tlI6e68a0dFNGlt6SMm5csXTs3FkhfS2kZFBggFJTzYsXz7vg/PkTJpQc
udHj8rTUHfJ3+bu8Xr8Uunb5DGaTydIdxKaYrSnm7FnpUhTyne98bdu23WvXbXj7rU0Op1sAAAAg
CRBwYHClpJilxcPYsUWaTzoLdPk9/mAgEPQFQ8FAyB8IBYNBv1BIIYhKqVCplUpttBeEwaA1aTW6
glE50nG6EO3t9tqaht17DnZ10XOxvywW04zpE0aPGSWiO1CCXnurz9MpYhIK+tydDR5Hs85k1ZnT
LBbjmWfOGFtauH79FlZ3J2U06s9aMCsnN1o+E/L7HU2HXK3NIhIRMfF0tEmHWqtLyc03pmVMnlwq
fX/t2LF39+5K2nP009kL51x00YJ586YeuaV2f2XVnsrqPRVNtSepTkpNTyubM3XinGnTp0+Ujttu
vfqDD7f/9S+ry3cfEAAAABhWBBwYLCkW09y5U6R4oufFQDDg8HTYPZ2B0LFONUdEOBQUQoo6hMfv
Fd3rcJVSZdKZjDqz2ZBis6VKx7TpE6RV3I4d+yjoOKnRJQULFsxSKBXhUMjnapeOSKwr6iMi4VCX
s0069GabPiUjKzv9C1845+OP9328Y184zNL62MaPL5kzZ7JarYpGG4310WjjhALBcCAUNupO8sM5
6Pe1V1faD9Wl5hWY0jNnz548Zkzh66+/z7fGCSiVivPOPf2qqz6fnx/d9R3wB6p379+3rfzAzr1+
n7+f78Te1vHBmrelI7cov2zO9PGzJp1+2jTp2LDh4yf+/PzevVUCAAAAw4SAA4knreWmT5swecpY
6bq07nV4Ox2eTq8UWwxQKBxyeB3SIToPGTQGKeawmmwTJ46Wjn17q3bs3O+kduA4Zs6cOHXqeOmK
3+P0dDZGTrYhZaC6XO1+r8NozdYYLNNnTBhVmLtu3Ydu94C/xCOb9I2wcOGcUd0Zn7O5sbO+5qRV
G/vr7M2d0YQiO81Qmp8iTiYU8Esxh6e91VZcmpaWsuTSRa++9l5HB70hjuHcc077xjcu64k26g9U
b31nQ+XOfYFA7Ft7GqrrpePtF16dcda8ueedNW/eVOn497/X/ua3fxUAAAAYDgQcSLDs7PSzF84x
GPWRcKTd1dLuag3HXTgg8Qa80iG9N5s5Pc2UMW58sXTs2V350ZbyQCAo8AmVUrnw7DmFhbnhUKjL
3uTzHGOte6CqzeHsyko35+eliliFQ0FXW71GZzLactPTUz//+cVvv72pvr5ZoJvJZDj//DNSUy3S
F6L9YIXXcfLNQQ3tnp50Q9LU4TXp1bnpRtEPXU5HY/n2zNKJepPp4osXvvXWxrq6JoFPlJYW/ujO
60pKCqTrrYea3l39emX5fpEgwUBw09r3drz/0bwLFs5efMZll50jxYv3/PiRqqpDAgAAAEOLgAOJ
NHlS6ew5k6UrDo+9xdEYDCU4egiFQy2O5nZXW7olM82cPmHi6OLi/E2bdh6orBUQQq/Xnn/embb0
1HAw6GypCYeOUXW/t6KlqqZDutLc4q5rsM+YnK/VqUSsAj63o7HSnF6g1RvPO/eMjRt30IlAkpWd
fu7i07Q6jd/jbj2wLxTo1/YHRd8XqxqdaRadXtuvr44UozTt25VePMaYln7OOaetfePDunoyDqFQ
KL721c9d843L1Bq1vbXj/ZfXlW/+WMTE6fVVtTjcXf6MFGNpTtpRr+3ydr39n1d3bdj6uf+9oqgo
77H/95Mf/vBBKX4VAAAAGEJKASSCRqNevHielG5EwpGG9rqGjrqEpxtHSDFHs73xYNM+j8+tN+gW
nDXrc59bIJ0qF6c2lUp50UVnSemGtJx2tlQdM90QEXGo8dOajk571/ubqhyOuLo2RCJhZ2uN322X
Fuhz50057bRp4tRWkJ990QXzpXTD29nRtHdXP9MNic2i7/1iOBLdsSL6LxJpO1jRWV+rEIpFi+am
22IvzxkZMjKsD//2zuuu+5JKrdr69od//tnDMacbgWBoR22b3eMPhkVjp6ehw3XMu7U2NP/tl3/Y
+Pq7arXygQe+f+45pwkAAAAMIQIOJIBapbroogWFhblSqFHbetDhHciqLFb+YKC2taqhvVb6R7Oy
0r/w+cU9rRzFqWrhwjmpqeagv8vZUh0+XrqkECajtvcNPn9ow5aaxianiI+7o8Frj+5PmTChRIq6
lMpT9GdLbm6m9OkrlApPR1tr5b4BjUrRapSFWabetzg8gfrWgTWacTYdaq+tlJb0559/psViEqeq
8849/cknfzZ58liXw/ns755a99wroWDsnWj8wVA4/OmXsrHzuF+UcCj87otvvPjEP6XAafny65cu
vUQAAABgqLBFBfFSKBTnnneazZYaDAZrWiuPPSRl0Di8DleXKyMlK81kmzSptKgw7421H3R2xrtc
l50pU8ZJAVMo4He11EQiJxpoMmVCzvubqoO95omGw2L7roZOu3fCuCwRhy5neygQMKXnSR/J4kVz
31j7oTjFZGaknXvO6UqV0tPe2lYVy1adgkxTm8Pn7vo0n6puctlSdAbtAH5Wu1tbokNkc/IvuODM
F198y9fv+SAjg9GoX/aDa886a7Z0/cDOva/89XmfN97JMgatpveLbl/QFwjqNMf9olR8vOf5P/zt
suu+ft3/XeHr8j33/OsCwAA98aeVAgCAAaKCA/E67bSpOTmZoe7ajd6i2xh2AAAQAElEQVTphnQm
s63e0dnsCocGd4BoOBJutjdWN1f6/F6zxXjJJWeP+mQ27SkiLy9z1qyySDjsbqs7cbohMRg1p80u
NBo0R91eXde58aPagD+ueSuBLqeruUb6SApG5cyePUmcSlJSzOdfcKZKrXQ1N8aWbojuuHDcqFRF
r24ckYjYV2sf6Ihf+6E6d1uL2Ww877zTVapT6Of81Knjnnry51K6IcUKrz79n/88tir+dEN0z5dN
M+l639LmOsm7rdlb+dKf/yl94b7zna/NnDFRAAAAYPARcCAuo0sKxo8vCYaCNa0H/b2bPkQi+z6q
r9nTcnBH08711bV7WrpcPjGYuoJdVS2VHc5WtVp1zuLTpk+fIE4N0iL27LPniohwtdWFgv06V28y
aU+fXZRhO3pCR4fd+/6mapcrrhP+wYDX1VonfTyTJ48dP75YnBrUKulZN0+jUTubGzvqqkUcjDp1
Uba59y0ub3CgG1Uk7dWVfo87IyNtzpwp4tRw7jmnPfTgsszMtPrKmqd+/rudG7aKxEk3G3q/2OY8
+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
2B3Ozg673e6Uru/be8DhdIkRJDc322IxxfzAtrV1/vJXj9634gf9vP/KBx974YU1YvCdvfD0ceNG
x9/qVfrq/+a3jz/73EvXfnPpaafNMhoN/XkrKYyToo1XX30rnh6fCVRWNu7+n9952+0rQqGQiFVj
Y/NN313+8G/uI+MAhh4BBwAMupzstC99/ozRo3NUysN7KxQKhVqtys9L/+aXz1w6LyOcTPNNP8sX
CB1OKzwBR3frCoenu6VFd52F8/D1QHfxRUD65MSg8Xh95burKw82mEx6tUoVCAbdbt8wnu4DklBm
ZvoPf3jznXf+XAwO6Ttu69Yd4pQ0a9a0t956X8Tq3Xc3XH7FN7/+tcsvvfQ8rfa4+wTXrn33j4+v
amiId+hv/133f1///u0rRCLU1zf+5N6V0pWiooKJE8eOHl2Ym5Odm5eVl5cTDIRamltbWtubmlua
Glt27twdZ/uPQTJj5tS7lt8ifRbxdMCVHgcp4/jdIz9LS4trQjCAgSLgAIDE06qVxTnm0dkpJTnm
4mzL+HEFmVMmKJWfbdWpEBqdymge+oBD+rvNE62zCPYUWRyOJzw9e0MOV164PD03BnwD6BUy6Ftj
pL83vV1+6RAAjuPMM+bccsv/PfTQHwUSau7c6fEEHJK21o7fPvynp1c9J2UlpaXF48aOHjtudCgY
bu/obGxo3rR56/r1m5qaWsTQmjNnxrRpZYnd2VRdXScdQp4WLTrT4/U+8MCjIg5SxvHd797124d/
ak1NEQCGCgEHACRAQYaxMMtcmptSkm0uybXkpZt6v1Zl0iu1xy7WVapUSp1JJEKXv7vOwuO3R1OJ
aG2F45OQIlpw4fZ3N7kI6LUqKbywuwMCwMh12RcuCvgDv3v0SYHEOf20WSIR2to6X3vtbekQSWPZ
D2769rfv6LQ7Bbpd/LlzPW7vI7/7s4hDdU399753929/81OLJTG/6AGcFAEHAAyYxaAekydlGZbR
uebi7JSiLLOUGpzoDSKRcNCv1OqP8apwOBzoOsGben3Bw3tDPD2bRPw95RWHXzy8bcTvcA+4pQWA
ke3LX14iJai/ffgJgQSx2dLmnzl3/XsbxYiTl5d9//3Lv/vdu3yyHXOTcF/60qUdHZ1Pr/q3iENl
Zc2tt979m9/c18+mJADiRMABACc3riClOMtSnG0enWMpybWkmXUDevNIKBD2OI8ZcHi8vp27ayv3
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
4AAAAAAAAJpHwAEAAAAAADSPgAMAAAAAAGgeAQcAAAAAANA8Ag4AAAAAAKB5BBwAAAAAAEDzCDgA
AAAAAIDmEXAAAAAAAADNI+AAAAAAAACaR8ABAAAAAAA0j4ADAAAAAABoHgEHAAAAAADQPAIOAAAA
AACgeQQcAAAAAABA8wg4AAAAAACA5hFwAAAAAAAAzSPgAAAAAAAAmkfAAQAAAAAANI+AAwAAAAAA
aB4BBwAAAAAA0DwCDgAAAAAAoHkEHAAAAAAAQPMIOAAAAAAAgOYRcAAAAAAAAM0j4AAAAAAAAJpH
wAEAAAAAADSPgAMAAAAAAGgeAQcAAAAAANA8Ag4AAAAAAKB5BBwAAAAAAEDzCDgAAAAAAIDmEXAA
AAAAAADNI+AAAAAAAACaR8ABAAAAAAA0j4ADAAAAAABoHgEHAAAAAADQPAIOAAAAAACgeQQcAAAA
AABA8wg4AAAAAACA5hFwAAAAAAAAzSPgAAAAAAAAmkfAAQAAAAAANI+AAwAAAAAAaB4BBwAAAAAA
0DwCDgAAAAAAoHkEHAAAAAAAQPMIOAAAAAAAgOYRcAAAAAAAAM0j4AAAAAAAAJpHwAEAAAAAADSP
gAMAAAAAAGgeAQcAAAAAANA8Ag4AAAAAAKB5BBwAAAAAAEDzCDgAAAAAAIDmEXAAAAAAAADNI+AA
AAAAAACaR8ABAAAAAAA0j4ADAAAAAABoHgEHAAAAAADQPAIOAAAAAACgeQQcAAAAAABA8wg4AAAA
AACA5hFwAAAAAAAAzSPgAAAAAAAAmkfAAQAAAAAANI+AAwAAAAAAaB4BBwAAAAAA0DwCDgAAAAAA
oHkEHAAAAAAAQPMIOAAAAAAAgOYRcAAAAAAAAM0j4AAAAAAAAJpHwAEAAAAAADSPgAMAAAAAAGge
AQcAAAAAANA8Ag4AAAAAAKB5BBwAAAAAAEDzCDgAAAAAAIDmEXAAAAAAAADNI+AAAAAAAACaR8AB
AAAAAAA0j4ADAAAAAABoHgEHAAAAAADQPAIOAAAAAACgeQQcAAAAAABA8wg4AAAAAACA5hFwAAAA
AAAAzSPgAAAAAAAAmkfAAQAAAAAANI+AAwAAAAAAaB4BBwAAAAAA0DwCDgAAAAAAoHkEHAAAAAAA
QPMIOAAAAAAAgOYRcAAAAAAAAM0j4AAAAAAAAJpHwAEAAAAAADSPgAMAAAAAAGgeAQcAAAAAANA8
Ag4AAAAAAKB5BBwAAAAAAEDzCDgAAAAAAIDmEXAAAAAAAADNI+AAAAAAAACaR8ABAAAAAAA0j4AD
AAAAAABoHgEHAAAAAADQPAIOAAAAAACgeQQcAAAAAABA8wg4AAAAAACA5hFwAAAAAAAAzSPgAAAA
AAAAmkfAAQAAAAAANI+AAwAAAAAAaB4BBwAAAAAA0DwCDgAAAAAAoHkEHAAAAAAAQPMIOAAAAAAA
gOYRcAAAAAAAAM0j4AAAAAAAAJpHwAEAAAAAADSPgAMAAAAAAGgeAQcAAAAAANA8Ag4AAAAAAKB5
BBwAAAAAAEDzCDgAAAAAAIDmjRM0RZJ8AgAAAAAA+OzZbFZBO66ItO0TAAAAAAAAtIwuKgAAAAAA
QPMIOAAAAAAAgOYRcAAAAAAAAM0j4AAAAAAAAJpHwAEAAAAAADSPgAMAAAAAAGgeAQcAAAAAANA8
Ag4AAAAAAKB5BBwAAAAAAEDzCDgAAAAAAIDmEXAAAAAAAADNI+AAAAAAAACaR8ABAAAAAAA0j4AD
AAAAAABoHgEHAAAAAADQPAIOAAAAAACgeQQcAAAAAABA8wg4AAAAAACA5hFwAAAAAAAAzSPgAAAA
AAAAmkfAAQAAAAAANI+AAwAAAAAAaB4BBwAAAAAA0DwCDgAAAAAAoHnjBI3pOVH/L6+88HpX34Rk
+9/mFc5O0MWmdx1+4V92efd2vS9cNf1vb1v5rSTdBSy0d//j//b4oayVa3JM4jln6jv+5iMrXz/Y
N3BacsGv/vo7GePe27PjoarWiX9z25rvJp74j23l/9J17X0FK29KEHqO1pZv+/ejZ17w1RsWVPx9
5gRhOH1tgRee2ud9U1nHxGu/kbWgYObMFGU/nfzv3z6/8XX5zHwTv/5g5V9dG68+PNnqf/LR3dIh
+eq0yX9937cWTIuLbpPAb8te2Z9iW6Osl9BZX/niU4cm/W1lnj1l3InXXA89euzDT61IX+vutQ/5
Dk+4ZkXlt745/t3ah/7NO3F+xUPTJ8bm6nm3/qk//dvrHe/3CePM1pVlc9R3H9U6AgAAAABwUWks
4Oh9x/XKU693fdU8aeLRY68+Wm/K+HauWvkX+no6g8evmjj16vcPyRe81OOt9W/0XlNgniQON5du
/Nfst800vdf9P//RergvMefmKRNTEq9JHMEW1CXm/NWUidGFT/x64vjhZ+45+m8bX/n3Q1dPmXXN
JKHrnb3N+79liQYcMVdNuSHr2uib6tKmTNSdfsmfpKPCON1VHxw98txvd01amzszUTivr379mjkZ
0eIoScrAFXnvsNd/cuass2bv3v0vO556/QOlDMlpVwsnu947KQjxo1pHAAAAAAAuMm0FHD0du/d2
KRXovyubO/GNHeUbj+1+o9sebayhS79uZeV17+36w0MbjwkX5sPgHv874pRl30g4T6OP+K/Zv/s1
QX639o3Wwz2puXfMnRkvjMiEC5i572TXO0pUcd2cv18ZbTch954U4gY8nzAzf+7tGYN223sB/+6j
QvLN316zLPXEc/+2ztVa7++eOTfhfG911aS5198+dFMX+X9eP/zeNwZlJH2t/j+8/sG4qdaVa2IN
N06e1I1yHQEAAAAAuNi0FXCc7DrWJYybmnDS3xoUkiYIR068Hem7sN4on9LT7v3Prol/deO1I2jy
MLwTe32174knW7s+POuJ99rrn9u1X1RiGP2137J8M2W4ja4bn2hKEQ6++afKX737nW/PnPONpMGt
Ibr3u3b1JY4TdFdN+sZMu2W8Tvjwvbauk4J4rSVxghKFWJK/6uo6dujkybkJ52tG8dGxXfteOKrO
NWHqNbk3fa1/ft1Vxq8nn3z74P7jA5twfHji0LtKdDTphmuuiaUY8ePHj3YdAQAAAAC42DRVD+2T
e0+eFHRC1+4X958wpym5xnsne/uEMXnPv/+/u1L/em7imFKSqA8C77waiD0c3Nelr6vxla7oo6tP
WsznqfzHp/116XzhX3b/+5tvPfXmWy+YZ/7dStvMM/1HPjr8+luHo4+MQsYcNeD46OSJ3g+Fq8br
rlIm6nRX6dQg6ORINsv7b73z72+pD8aZ9d+84WvjT5V6vGX6NSd2e1/vMg1ciR5ZUN4l/qqhl3VB
6wgAAAAAwEWmrXqoGKfTCX26r91emTuhdffaVwTd+DhhLOQTu19+Vzcrd+bFqJBPGTDI6KAnJmaV
VuaOvPvG+PTpheXTbz9+tP65+ude31/78jVr7jjVvEJI/PavbhvcReWq8RPixgndJ/s+Uv7R1/dR
nxpzjIvlNUOlNmeG8zjXaKy6+GT7rITf7g3oepTCn5ooKvnHRyd7PhKGdIHrCAAAAADARaWp28Tq
xidMnCB8ePTEiZ4P31P+XxAmpF09lvEsTx7y1x8db//WpEvolh9y97FoHxddSlpuvnmKILx3tHvY
5hjjJqQk6JSoJtB9UvjwRKt6H5mJGXo1ttCNnxAvfNjV9Z7y+r4Pjr33kTB+/IQRbS/RdMM1k44f
O/ie0Hf6XdISlazj2N7Dx2KjuMofjrHtDAAAAAAAF4+2WnDEJ8+xXN3wn2/9v8quCUePfSAkz/xG
f9eSvuMt9f9xONja8UFsaInjydf8lWVO+vDtO7r3v9x6cuqsb6Z9xlvh9PgU6h1Gvp47e7hBQ/re
O/zkmt0n0qbMzLjqPX/rYUEwpg0c/fTUGBzRu6jkRm9cMuEbljlpra++/B+PtCW892aHMH6yPTZg
anziTPPV//6fzb8t775G13HwqPDVG6aYzjSyODMGhzAhcc5NlmsGjEKiS8uYY973v2+daa8x3mxZ
cN07T70prX3o6DfNwrFD476zMm9OymjWEQAAAACAi01jQyWMn3lHbsHJXX/Ye+zYhGTbffO/c6qz
Rt/R1p2u5o7o4+jQEoePTTUPH3D0tbXU+6+a+XcZw98d9iI4Mz6F8NWuSXNmJw3TYEQ3YdKCW6b8
4T8Pv/qyfPXEVNvds27/1tcGtLo4MwaHMPHDmTdE78waP6VwzbcnPbX7315v/0C46i/y58zp73Ez
/tqCG799ctfOvccOCkLydTMLb8sY+Nanx+BQnpzwjaxBt7wVE2belPpvbx0700xDnJj793894TXf
zlfekf7zo3Fm66DGIBeyjgAAAAAAXGxXRNr2CV9Kve8892+/fSPj79fMueayGTmi5+gLlX/84/Ep
960d0LYCAAAAAIDL35c34Dj5P/9x8Fja9FzLWAbxuOT0db37TlfCNRnj6SECAAAAAPgy+fIGHAAA
AAAA4LKhqbuoAAAAAAAADIWAAwAAAAAAaB4BBwAAAAAA0DwCDgAAAAAAoHkEHAAAAAAAQPMIOAAA
AAAAgOYRcAAAAAAAAM0j4AAAAAAAAJpHwAEAAAAAADSPgAMAAAAAAGgeAQcAAAAAANA8Ag4AAAAA
AKB5BBwAAAAAAEDzCDgAAAAAAIDmEXAAAAAAAADNI+AAAAAAAACaR8ABAAAAAAA0j4ADAAAAAABo
HgEHAAAAAADQPAIOAAAAAACgeQQcAAAAAABA8/4/AAAA//+2dKarAAAABklEQVQDAFBe7G5DjJfJ
AAAAAElFTkSuQmCC
```

## File: `reference/1440x900-scene.png`
SHA-256: `19898388d2df50d1954fd36364e51f5e630b5ee5f4c925c2d07729d4723bef57`

```base64
iVBORw0KGgoAAAANSUhEUgAABaAAAAOECAIAAADYLwGFAAAQAElEQVR4nOzdCWCU9Z3/8d/cd67J
nZCEAAlCIko8AEWoKGqLuhW7W+yB7a6269G6Hq1HW7Vbj12Pf6u2W7VbdbcVtxValVZFbTlU8Aii
CUcC5IDcyeSaI3PP/5kZQEhCDjJJ5kner52dPk6emcyVYX6f5/v7/tRlc/IFAAAAAACAnCkFAAAA
AACAzBFwAAAAAAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAA
IHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMge
AQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8AB
AAAAAABkj4ADAAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAA
AAAA2SPgAAAAAAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAA
QPYIOAAAAAAAgOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9
Ag4AAAAAACB7BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4AD
AAAAAADIHgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAA
AAAAskfAAQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAA
gOwRcAAAAAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7
BBwAAAAAAED2CDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADIHgEH
AAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfAAQAA
AAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAAAAAA
ANkj4AAAQAAAAEDuCDgAAAAAAIDsEXAAAAAAAADZI+AAAAAAAACyR8ABAAAAAABkj4ADAAAAAADI
HgEHAAAAAACQPQIOAAAAAAAgewQcAAAAAABA9gg4AAAAAACA7BFwAAAAAAAA2SPgAAAAAAAAskfA
AQAAAAAAZI+AAwAAAAAAyB4BBwAAAAAAkD0CDgAAAAAAIHsEHAAAAAAAQPYIOAAAAAAAgOwRcAAA
AAAAANkj4AAAAAAAALJHwAEAAAAAAGSPgAMAAAAAAMgeAQcAAAAAAJA9Ag4AAAAAACB7BBwAAAAA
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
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
dkGpUOg0er3GED7XGqI9RI9pa7Pt3n2Q1Q3HyOns+9vfP8zIsC5edEZSsiXclSM93+eyu3ragoHY
98JQaw3GpAyV9shLKR3Q3rL1YykKFxgxKRJ65JHn3nv3kzvu+JZ07CFt9tykGfnNez5tqfzM5x2X
7jPWmXPyyxYZEsNlWX6f/7fP/3ndur9QbnNqvF5f+c49u/ccPP30ornFM6VIwpKcKJ0K5s1xdPdK
MUdHc5unb3Svo8liTkpNTkxNSUhJOractsftPVhzeN++2t5ehwCmGQKOuKbWqG+/9V9Wr/7i0JnZ
8T+8+OKl9917i0436rHo1LNo0cL7fvL91LQUMdn+4cqLb7/9O3r9MFNhxykZ1Rv0X/3q5RetOO/x
n//3pk1bR3Xdb37jqu9852vx/HYaYbqxZ8/+G278sWP857sCOMZud336WZV0sqYkFszMKSycYTIZ
oj/Sa43SKfG47ofBYEBKOgLBgEr6hi5RhM8H3qb0rb22rmH//nqbjbAyZlpbbX9+5Z2iooKyhfN0
eq3GaEk0WHwep6+v19fnCI65WaxCodQaE3SmpGPRRk+3fecne+rrmwVOyfvbd6299u47bvvW0gvO
0ugMeWcuyi09q7WqsnlfZV93bGanqrXa9DnzMueWGJKOfI+S0qjfPPvy4YYWgbFxuz0fflixu/LA
rNkz8vOzrdbwQThzUoJ0yp87y+/1uV1uT3jicZ+7z+2Rtl19fa4+lUqlVKuOUKv0RkNyujXRmqzW
ao6/8ZbmdinXoK4N0xkBR1z7yY++98UvfmHY3Y4NjC+8cPFDD/5ATHvSE3Ljjd/8xte/LP0TICbb
FZdf/KMffW9Eu45n5ZcU9Pz7T28NBgJvv/PeSPZPTLQ88MAdi849U8SxEaYb5eUVt9z60z4WVgAm
ia2zRzqVl+9JS0vJzExNT0/JSLdqdSd8KVcqVVrlST+x29s7m5vbDx9ulTYExkd1dV1tbcMZZ8yd
P3+29O+RRm8KL26SLPxup7fP7uuzjzbpUKrUaq1BuhGtIVEoj/wL53K6d326T/pdAmPT2+v88b1P
nXnGad/85uVnnjlPqVZnzT9DOjlt7W3797Yd2Of3nOK/eikFs1LzZ6XNnnvskl279v766T9Iw2aB
2HG6+j77rFo6mc3GgoLsgvyc1LRwmYwUWJilU6TwbeSkLzn7D9RXVdU5naxog+mOgGNyjKC0L3T1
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
zZNctHzR4qy2Z+75VXnW6sduXWSv3La5vMEuTKUrry6zdJXvbLBbS+565LqC5p2bt+9rsgtr2WVr
SrW21/aFh6netu2bqq697erb1jY8tqEhvGDKjRekSoP5k/1+b+NrT7288olrH/x94cqN77xf0eqw
5C5etqjI8erd92879f6L2qSVd96zNrth+6YdFTafLmvRmlW5nrod1U39juo7y196pXL5jXc9cJ14
+MVyb+HqG29ZXXBsQCts5S8+tWXhgzc9+uLirZs276y2CWvpopULk8sff2Dg+hdeW5sU7pQtvuLy
i99p8npt1VWV9qHuo7d5xzPP7njirlue+/3SjRt3VDR1iezS5ctKtZt+fvtLtSd56Lmrb/0X2wvb
mrym0quuW25pWP/CjsizNNTT2Fy3s9p+0fI1KzZWvl5lLl596y3XFItxMfSrOdg1spddd9dN5vXl
XdJrtPamUlH+y/XlziFfvsHoCq+98wbv0aflcmvD+od3DP7m8Xa/v+7l8sXXrb7rhuZnpJfJVLDq
mlXZXe8/9nJkMdfa117aseretffd5X3omR0d2YtuvvOaYp04VnZhq9y23XbRypvWVtjXbXfkrly7
dnWp9ui7xVmx7oVNi++55if3iGdfKbdrs0sXLi7Rbn/45+uqx+dNDgAAMCVcdeV5x6cbxyiVyq9e
vezjT/a//8FeASBGpnbAIQ3LKx/7/u1VN1537fIrblt5tXRBU8XO7Ru3SoN5r7ahzqYtW3z1bauT
LR5HU/XOdXe//PyWNq9WU1XnLCldunbZ1ak6b0dd1fan7n1+/c7ImqO+6g0/vy/7httW3//itUJ0
VLz4wsva668YotWAo3L9zd9tu/nWa5ZJI/Y14Y4JVeU7Nm461nvy1B6Vz1bd5i2du/KmC661aD0d
NeWbfnn7C++UDyjD8Fa/cfft2rtuvfqu5y7TSY/9/Vef3LT0+sXHfty96f7b7dXX3XTVojW3XaST
oo+mive3vL65frBqF0fVCw89a73p6usfvMAivBVP3f6d9UPfS+m5+s/v2K657boVK28qWy1dYG8o
3/z2+p1tJ3noXnvFq8/XlVz/4P0W6Xlqqlh//88fO7oY6hBPo7d+x2M/ff62G69+4o3rwo+x/PXH
1hVef5VJjIOhXs2BbwJP65vPbtOtuuGxNdrwntufvfnhNyLFLCN9+YZ9Wga7h6/e9t2um29de/29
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
sxx706666O4nksV3H9hwJC8b6vk8+RMo55Y0AACMhl6jLIjMN5l5tEAj0aQV48Dt9de1OiKJRrhG
42Bzr3245Ug6Ou0/ZPEkswAAEABJREFUffhFaWNmfobX62ts7hQAMD3ILeCwVb1wx31H/+OdDS+8
svaJR69dtTBr0xvDlipkLb5iVbFz8/33HklDNu6oeuQXdy8Z8rdt/+XtkeP2YsM7m6rvf/qmq1eX
bevXdlSbv+jataXaiuePxhDvbNre/fQTV1y78pXtLzQOfqc8+555+NmNldJYsW3dT39e8Nv7V65d
9GL5G81Zi9auKrRv+tnN0V8q3tlcec/T91557fJt0n0+ct261+9/+I3wqL7+jYceyih44grpKu//
sspSMLdANLz21G+ODTI3iVhxlv/yyJO2cXuD9rc/KltZat2yrd+Y+ZTugLagJFfbtPWZh1/YciSn
+OAk1/LVb/zV947NINrw6gvLvv/cA0tXFb1cfuzlsFc+8/iLG8Mj8Lbnn3pl8a+vvmRx+sb6AS+B
OWfl9VcUe8sf/P6RwfzGtyru+u09q9cueq3ynfrKbdubLlp+7B2lTV+ystjStG1TZTh+Kl2zdmVB
15t3334k39m4o+KBR+9ac0XZW784ev+7Nj/1y6e2dId/+OwLpWX3L4s+V821FRXd3quSmyp3bhlV
Y9qTPCiRP9Rbpb6iqs7uXeyoKt+yc/C/C/PMlWtXWOteuf37v9kevufvbHyr9slfX3ftV0u3/HSn
bejnc+gnkCoOAMBUpIiub5JhnpmVUJAR7gmalTwu802CwVBTp6tOyjJae2taHHUt9kab9M3hFH9R
bX2rAIDpRHY9ODT5yy67fs1lZUW5qZajlzUVZltE/TDdFE1Fi4tT7TXvVxyt9fB2VW6v9SxJP/lV
HNWbq44O4311lTvqxNqyxbnm7VXH72QtuqAs1VH57LZqx7GrbS2vu+LyxaVZ6xoHH+/VVZbXHaks
kI6ub6/sunxhWan1DW/polKLo3z75ytfNFfsqLYvKlk807qpLfr4mip21NmO/aIdlc1XryorztZW
NdXtqxOLVt91h27966+9tbPSFrtOlsc9aV5bQ2W9Y3lWulUr+gUc9lO5A97mygbv5Rfc9oCvYOM7
mzZVNZ98eKy1zly19prVy0oKssMlHhGO5izpWIkzeiVPXUV187FntaHZri0qSNaK/gGHNrt0eYm2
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
74PkrnFKXbZ+judI4fI3C5cL+tgRY9PGT876zZtG6fFXdhpSR5sk26KFH7QNAiLeZci61ja/t9kt
ZyrObYuXfens0qCXasuPCkKIcNVEnT74XPQjag0aUXA3SdKVzkDHw3PvdKflIZNoz31r4Vp/lxZB
jBQzNcJlLo3k9UlCcJdLebET016r4nPL18Z7MOf9z0pc5w2nUskwowAAleofIv7UGOqfw7Vf7F39
+mi64YPZmTNnDx3x7FMSDWUojarv5b+TqhkcDgCA66GygENy1bgk0aB0OWmbGMUYF6W7xoRDcJVv
tTY8kJj283RNnM65rbC964erfFt5wwNxg8TaZV9XXGVtgKti54Zl9bq40TOMd+vFbYJSTiJJ7V1C
tLGW1FhRCKhziiR5fF5NpwjAU7O5tCYrKyrSY88u7Z5RJwzm0UZ9ucvVum+j4yIlx2abHGFIlz0D
4iX2VxCa2qtFgiMTHjDrLn0sgs9VW+8VzEZ9SNsQHto7zcZQQagULq65YstOZ9rPjbojH24g0QAA
qJWmV49Yf5zh737S745+fYTu4Dp+yl+jocx4Yq85esp3ttOTpBsAgNuF2gKOWmuhtXlB2pOzbSvW
VAjmtMmz0qIEoV64JlJteWFp/YT0adMEwZn3dbmrY/m2lau2LZ33m9Xrfp6fv83mbJKTgOSxZrHw
gxf+dLHhHvRx896dbqzdubl0v9Mt6C0PZ5lFV97+WsknWO2uR8dnZY6wLrOJceNnzJtqDjSO8TVU
1Ei6uPTM8W5rkzLzSPnhij+tyk9YOHnp/zIXfllYut/lDY1NHp0QeWTlKx2Tm1ylyPHzXm5ak1/p
1kWlT88wubbNz69R4oPLnoGLvI90tNx6RMh6OGvstsWlkjF58rxZo+V8w33pY3GVf13qejB11lSb
O7vUE5U6dWqmWex4wYVc1s+WbRmxaNZ7nyVsLdy8s8Il6M2jU0eEWt9/c9nO1hmC35ssbpz9xIrS
qx3cBACAG6gl+g6tEmdEK7nG4AG6nj17CNftlHTmgPP4/uqj8s++6mPfHzslAABw21NbFxXpaOH7
v9c/P3PaoqWZcvvZtnHlKuuM6VHCNWou/+tOZ/rDBqGm9K+dR8z0VWz4/VOuyXOnj0+dZZE3JLhr
rJv/lrPzEnO7epvsjuY488+njp0UrpEaHPbSZa+tydmpdHgpXbtwWfCsrFfylJ4pTba8tR86J80w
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
AAAAqkfAAQAAAAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAA
gOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6
BBwAAAAAAED1CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEH
AAAAAABQPQIOAAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAA
AAAAVI+AAwAAAAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAA
ANUj4AAAAAAAAKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1
CDgAAAAAAIDqEXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIO
AAAAAACgegQcAAAAAABA9Qg4AAAAAACA6hFwAAAAAAAA1SPgAAAAAAAAqkfAAQAAAAAAVI+AAwAA
AAAAqB4BBwAAAAAAUD0CDgAAAAAAoHoEHAAAAAAAQPUIOAAAAAAAgOoRcAAAAAAAANUj4AAAAAAA
AKpHwAEAAAAAAFSPgAMAAAAAAKgeAQcAAAAAAFA9Ag4AAAAAAKB6BBwAAAAAAED1CDgAAAAAAIDq
EXAAAAAAAADVI+AAAAAAAACqR8ABAAAAAABUj4ADAAAAAACoHgEHAAAAAABQPQIOAAAAAACgegQc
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
AAAAgOoRcAAAAAAAANUj4AAAAAAAAKpHwAEAAAAAAFTv/wcAAP//71pfFwAAAAZJREFUAwBTW2yC
xc3M1AAAAABJRU5ErkJggg==
```

## File: `reference/390x844-demo.png`
SHA-256: `647992638e73d852179c7fac9c428f3d4e2d18b2868eedc55d3ead6d5850cce3`

```base64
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
YII=
```

## File: `reference/README.md`
SHA-256: `715c4781394307da29a30722aa703ab7e9068c744dcf6031084abdad0b5d86c8`

```markdown
# First Crack — screenshot references

Headless Chromium 159.0.8154.6 on Linux; device scale 1, en-US, light color scheme.

- `1440x900-hero.png`: desktop opening.
- `1440x900-scene.png`: desktop plate 03 at 62% progress.
- `390x844-demo.png`: mobile activity with its second comparison selected.
```
