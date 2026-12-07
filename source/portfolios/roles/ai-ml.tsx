import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Artboard, Caption, Stats, ramp } from './kit';

const samples = [
  { id: 'A', bike: true, score: 92, scene: 'Ridgeline', paper: '#E8DFEA' },
  { id: 'B', bike: true, score: 76, scene: 'Brick lane', paper: '#DBE5E6' },
  { id: 'C', bike: false, score: 72, scene: 'Bus stop', paper: '#F3DDB9' },
  { id: 'D', bike: true, score: 55, scene: 'Canal towpath', paper: '#EADBE3' },
  { id: 'E', bike: false, score: 48, scene: 'Garden gate', paper: '#DCE6D7' },
  { id: 'F', bike: false, score: 38, scene: 'Station steps', paper: '#E9E4D7' },
  { id: 'G', bike: true, score: 21, scene: 'Night crossing', paper: '#D6DBEA' },
  { id: 'H', bike: false, score: 18, scene: 'Empty road', paper: '#F0DCC7' },
] as const;

type Sample = typeof samples[number];
type Outcome = 'TP' | 'FP' | 'TN' | 'FN';
const outcomes = [
  { key: 'TP', label: 'True positive', sub: 'Flagged · bicycle', mistake: false },
  { key: 'FP', label: 'False positive', sub: 'Flagged · no bicycle', mistake: true },
  { key: 'FN', label: 'False negative', sub: 'Not flagged · bicycle', mistake: true },
  { key: 'TN', label: 'True negative', sub: 'Not flagged · no bicycle', mistake: false },
] as const;

const decimal = (value: number) => (value / 100).toFixed(2);
const rate = (numerator: number, denominator: number) => denominator === 0
  ? 'Not defined'
  : `${Math.round(numerator / denominator * 1000) / 10}%`;

// Scores and thresholds are integer hundredths, so the inclusive comparison is exact.
function evaluate(threshold: number) {
  const cells: Record<Outcome, Sample[]> = { TP: [], FP: [], TN: [], FN: [] };
  for (const sample of samples) {
    const flagged = sample.score >= threshold;
    const outcome = sample.bike ? (flagged ? 'TP' : 'FN') : (flagged ? 'FP' : 'TN');
    cells[outcome].push(sample);
  }
  const reviewed = cells.TP.length + cells.FP.length;
  const positives = cells.TP.length + cells.FN.length;
  return {
    cells,
    reviewed,
    precision: rate(cells.TP.length, reviewed),
    recall: rate(cells.TP.length, positives),
  };
}

type Evaluation = ReturnType<typeof evaluate>;

function Illustration({ sample }: { sample: Sample }) {
  return <>
    <rect width="90" height="56" fill={sample.paper} />
    <g stroke="#15213B" fill="none" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round">
      {sample.id === 'A' && <path d="M0 29 20 9l16 17 9-8 14 13 14-18 17 14M14 15l5 3 4-4m45 7 5 3 5-3M0 43c37 6 61-8 90-1" />}
      {sample.id === 'B' && <path d="M0 32V8h26v24m-26-9h26M7 14h7v5H7zm15 0h4m38 17V9h26M65 17h25m-15-8v8m6 0v9M0 44h90" />}
      {sample.id === 'C' && <><path d="M0 45h90M10 44V12h55v32M7 13h61m-48 4v16h36V17m14 27V18h10v11H70m5 15V29m-48 10h24" /><path fill="#AD6208" fillOpacity=".33" d="M24 20h28v10H24z" /></>}
      {sample.id === 'D' && <path d="M0 24c20-11 33-12 47-4s23 6 43-1M0 48c25 2 48-7 90-5M9 25l2 7m-6-4 6 4 5-6m62-2 1 9m-5-5 5 5 5-6" />}
      {sample.id === 'E' && <><path d="M0 45h90M13 45V16m65 29V16M14 23h64m0 17H14m6-4V22m8 14V22m8 14V22m8 14V22m8 14V22m8 14V22m8 14V22m5 0 4 16-62-15" /><circle cx="13" cy="13" r="3" /><circle cx="78" cy="13" r="3" /></>}
      {sample.id === 'F' && <><path d="M0 45h25v-7h14v-7h14v-7h14v-7h23M2 37h15L58 13h32m-68 23v8m16-18v11m16-21v12m18-15v4M0 49h90" /><path d="M8 17h23M8 21h12" /></>}
      {sample.id === 'G' && <><path d="M0 47h90M5 47l12-7m2 7 12-7m2 7 12-7m2 7 12-7m2 7 12-7m2 7 12-7m-6-5V9h-9" /><circle cx="17" cy="13" r="4" fill="#FBF8ED" /><path d="m71 9-4 7h8z" fill="#AD6208" /></>}
      {sample.id === 'H' && <><path d="M0 25c18-2 27-10 45-10s26 7 45 9M39 28 5 56m47-28 34 28m-40-23v4m0 4v6m0 4v5M13 35v9m65-10v10" /><circle cx="69" cy="13" r="5" fill="#AD6208" fillOpacity=".35" /></>}
    </g>
    {sample.bike && <g transform={sample.id === 'G' ? 'translate(12 6) scale(.78)' : 'translate(0 0)'} fill="none" stroke="#683A79" strokeWidth="1.9" strokeLinejoin="round" strokeLinecap="round">
      <circle cx="29" cy="34" r="8" /><circle cx="60" cy="34" r="8" />
      <path d="m29 34 10-12h15L44 34H29l8-15m1 3 6 12m16 0-8-16 4-3h5m-27 4h7" />
      <circle cx="44" cy="34" r="2" fill="#683A79" />
    </g>}
  </>;
}

function Tile({ sample }: { sample: Sample }) {
  return <svg className="ai-tile" viewBox="0 0 90 56" aria-hidden="true"><Illustration sample={sample} /></svg>;
}

export function Art() {
  return <Artboard>
    <path d="M52 337h370M52 337V60" stroke="#15213B" strokeOpacity=".35" fill="none" />
    <text x="53" y="45" style={{ fontSize: 10 }}>ILLUSTRATIVE SCORE</text>
    {[1, .75, .5, .25, 0].map(value => <g key={value} transform={`translate(0 ${65 + 267 * (1 - value)})`}>
      <path d="M90 0h322" stroke="#15213B" strokeOpacity=".24" strokeDasharray="2 5" />
      <text x="57" y="4" style={{ fontSize: 10 }}>{value.toFixed(2)}</text>
      <path d="M90 0h12" stroke="#15213B" />
    </g>)}
    <path d="M98 65v267" stroke="#15213B" strokeWidth="2" />
    <path d="M92 145h319" stroke="#AD6208" strokeDasharray="4 4" />
    <path d="M88 145l10-5v10z" fill="#AD6208" />
    <rect x="112" y="132" width="67" height="25" fill="#FBF8ED" stroke="#AD6208" />
    <text x="121" y="148" style={{ fill: '#86500B', fontSize: 10 }}>CUT 0.70</text>
    <g transform="translate(192 77) rotate(-6 113 108)">
      <rect x="4" y="7" width="224" height="234" fill="#15213B" opacity=".15" />
      <rect width="224" height="234" className="sheet" />
      <text x="13" y="23" style={{ fontSize: 10 }}>SPECIMEN A / RIDGELINE</text>
      <svg x="13" y="36" width="198" height="123.2" viewBox="0 0 90 56"><Illustration sample={samples[0]} /></svg>
      <path d="M13 171h198" stroke="#15213B" strokeOpacity=".45" />
      <text x="14" y="188" style={{ fontSize: 10 }}>BICYCLE PRESENT</text>
      <text className="big" x="14" y="222">0.92</text>
      <rect x="132" y="199" width="78" height="23" fill="#683A79" />
      <text x="144" y="214" className="reverse" style={{ fontSize: 9 }}>FLAGGED</text>
    </g>
    <text x="53" y="356" style={{ fontSize: 10 }}>FIXED LABELS / EDITORIAL REVIEW</text>
    <text x="355" y="356" style={{ fontSize: 10 }}>N = 08</text>
  </Artboard>;
}

function Matrix({ result, compact = false, crossing = [] }: { result: Evaluation; compact?: boolean; crossing?: readonly Sample[] }) {
  return <div className={`ai-matrix ${compact ? 'ai-compact' : ''}`}>
    {outcomes.map(({ key, label, sub, mistake }) => <div className={`ai-cell${mistake ? ' ai-mistake' : ''}`} key={key} data-ai-cell={key}>
      <div className="ai-cell-head"><div><p className="ai-cell-name">{label}</p><p className="ai-cell-sub">{sub}</p></div><strong data-ai-count={key}>{result.cells[key].length}</strong></div>
      <ul className="ai-members" aria-label={`${label} examples`}>
        {result.cells[key].map(sample => <li key={sample.id} data-ai-example={sample.id} className={crossing.includes(sample) ? 'ai-crossing' : undefined}>
          <Tile sample={sample} /><span>{sample.id}{!compact && <small> · {decimal(sample.score)}</small>}</span>
        </li>)}
        {!result.cells[key].length && <li className="ai-empty">None</li>}
      </ul>
    </div>)}
  </div>;
}

function Metrics({ result }: { result: Evaluation }) {
  return <Stats values={[
    ['Flagged for review', `${result.reviewed} / ${samples.length}`],
    ['Precision', result.precision],
    ['Recall', result.recall],
  ]} />;
}

const rulerY = (score: number) => 3 + (100 - score) * .92;
// Offset the captions of near neighbors; leader lines still point to the true scores.
const cardY = [9, 22.5, 34, 45, 55, 65.5, 77, 88.5];

function Ruler({ threshold, active }: { threshold: number; active: boolean }) {
  return <div className="ai-ruler">
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <path d="M21 3v92" stroke="#15213B" vectorEffect="non-scaling-stroke" />
      {[100, 75, 50, 25, 0].map(score => <path key={score} d={`M16 ${rulerY(score)}h9`} stroke="#15213B" vectorEffect="non-scaling-stroke" />)}
      {samples.map((sample, index) => <path key={sample.id} d={`M21 ${rulerY(sample.score)}H27L36 ${cardY[index]}H41`} fill="none" stroke="#15213B" strokeOpacity=".56" vectorEffect="non-scaling-stroke" />)}
    </svg>
    {[100, 75, 50, 25, 0].map(score => <span className="ai-tick" key={score} style={{ top: `${rulerY(score)}%` }}>{decimal(score)}</span>)}
    {active && <div className="ai-cut" style={{ top: `${rulerY(threshold)}%` }}><span className="ai-cut-number">{decimal(threshold)}</span></div>}
    <ol className="ai-score-list" aria-label="Fixed score ruler">{samples.map((sample, index) => <li className={active && sample.score >= threshold ? 'ai-flagged' : ''} key={sample.id} style={{ top: `${cardY[index]}%` }}>
      <Tile sample={sample} /><div><strong>{sample.id} <span>{decimal(sample.score)}</span></strong><span>{sample.bike ? 'Bicycle' : 'No bicycle'}</span></div>
    </li>)}</ol>
  </div>;
}

function Routes({ threshold, p, crossing }: { threshold: number; p: number; crossing: readonly Sample[] }) {
  return <svg className="ai-routes" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    {p >= .18 && p < .43 && <path d="M36 38H38Q41 38 41 35V28Q41 24 44 24H47" stroke="#683A79" fill="none" strokeWidth="1.5" strokeDasharray="2 4" vectorEffect="non-scaling-stroke" />}
    {crossing.map(sample => {
      const gap = threshold - sample.score;
      const row = cardY[samples.indexOf(sample)];
      const target = sample.bike ? 48 : 76;
      return <path key={sample.id} d={`M36 ${row}C41 ${row} 39 54 44 54H${target}V58`} pathLength="1" stroke="#AD6208" fill="none" strokeWidth="2" strokeDasharray="1" strokeDashoffset={Math.max(0, 1 - gap / 3)} opacity={1 - (gap - 1) / 6} vectorEffect="non-scaling-stroke" />;
    })}
  </svg>;
}

export function Scene({ p }: { p: number }) {
  const active = p >= .18;
  const threshold = 35 + Math.round(35 * ramp(p, .43, .79));
  const result = evaluate(threshold);
  const crossing = samples.filter(sample => sample.score >= 35 && threshold > sample.score && threshold - sample.score <= 6);
  const title = p >= .79 ? 'Fewer false alarms. More misses.' : p >= .43 ? 'Move the review cutoff.' : active ? 'Six images go to review.' : 'Eight images. Fixed labels.';
  return <div className="plate ai-scene">
    <div className="ai-evaluation">
      <div className="ai-board-head label"><span>01 / Score ruler</span><span>02 / Confusion matrix</span></div>
      <div className="ai-board">
        <Ruler active={active} threshold={threshold} />
        <Routes threshold={threshold} p={p} crossing={crossing} />
        <div className="ai-board-matrix" style={{ visibility: active ? 'visible' : 'hidden' }}>
          <p className="label">Threshold <b data-ai-threshold>{decimal(threshold)}</b></p>
          <Matrix result={result} compact crossing={crossing} />
        </div>
        {!active && <div className="ai-matrix-placeholder label">Awaiting a threshold</div>}
      </div>
    </div>
    <Caption label="Evaluation / Fixture 08" title={title}>
      <div className="ai-caption-detail">
        <p>{p >= .79
          ? 'C is still a false alarm. D, a bicycle at 0.55, is now missed.'
          : p >= .43
            ? 'As the cutoff passes F, E, and D, each leaves the review queue. The ground-truth labels stay fixed.'
            : active ? 'Every image at or above 0.35 is flagged, including three without a bicycle.' : 'These hand-labeled tiles have illustrative scores. The cutoff decides which images an editor reviews.'}</p>
        {active && <Metrics result={result} />}
      </div>
    </Caption>
  </div>;
}

function Comparison({ target }: { target: HTMLElement | null }) {
  if (!target) return null;
  return createPortal(<ol className="ai-fallback">{[35, 70].map(threshold => {
    const result = evaluate(threshold);
    return <li key={threshold}>
      <p className="label">Comparison / {decimal(threshold)}</p>
      <strong>{threshold === 35 ? 'More bicycles found, more images to review' : 'Fewer false alarms, more bicycles missed'}</strong>
      <Matrix result={result} compact />
      <Metrics result={result} />
      <p>{threshold === 35 ? 'All six images at or above the cutoff are flagged.' : 'C remains a false alarm; D is now a missed positive.'}</p>
    </li>;
  })}</ol>, target);
}

export function Demo() {
  const [threshold, setThreshold] = useState(35);
  const [comparisonTarget, setComparisonTarget] = useState<HTMLElement | null>(null);
  useEffect(() => { setComparisonTarget(document.getElementById('story-notes')); }, []);
  const result = evaluate(threshold);
  return <>
    <style>{aiStyles}</style>
    <Comparison target={comparisonTarget} />
    <div className="ai-controls">
      <div className="ai-control-head"><label className="label" htmlFor="ai-threshold">Review threshold</label><span className="ai-readout" data-ai-threshold>{decimal(threshold)}</span></div>
      <input id="ai-threshold" type="range" min="0" max="1" step=".01" value={decimal(threshold)} aria-valuetext={decimal(threshold)} onChange={event => setThreshold(Math.round(event.target.valueAsNumber * 100))} />
      <div className="ai-range-labels small" aria-hidden="true"><span>0.00</span><span>1.00</span></div>
      <div className="ai-presets"><button type="button" aria-pressed={threshold === 35} onClick={() => setThreshold(35)}>Set 0.35</button><button type="button" aria-pressed={threshold === 70} onClick={() => setThreshold(70)}>Set 0.70</button></div>
    </div>
    <Matrix result={result} />
    <Metrics result={result} />
    <p className="small">Scores at or above the threshold are flagged. Precision asks how many flags were right. Recall asks how many of the four bicycles were flagged.</p>
  </>;
}

const aiStyles = `
  .ai-scene{grid-template-columns:minmax(0,2.65fr) minmax(0,1fr)}
  .ai-evaluation{border:1px solid #15213B;background:#FBF8ED;box-shadow:6px 7px 0 #15213B16}
  .ai-board-head{display:grid;grid-template-columns:41% 59%;padding:.75rem .9rem;background:#15213B;color:#FBF8ED}
  .ai-board{height:min(59vh,525px);display:grid;grid-template-columns:38% 1fr;gap:6%;position:relative;padding-right:1rem}
  .ai-ruler{position:relative;min-width:0}
  .ai-ruler>svg,.ai-routes{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
  .ai-tick{position:absolute;left:2%;width:14%;font:600 clamp(.52rem,.75vw,.72rem)/1 ui-monospace,monospace;text-align:right;transform:translateY(-50%)}
  .ai-score-list{margin:0;padding:0;list-style:none}
  .ai-score-list li{position:absolute;left:40%;right:0;min-width:0;padding:.27rem .36rem;border:1px solid var(--rule);background:#FBF8ED;display:flex;align-items:center;gap:.38rem;transform:translateY(-50%);font:600 clamp(.59rem,.8vw,.76rem)/1.12 ui-monospace,monospace}
  .ai-score-list li.ai-flagged{border-color:#683A79;background:#E8DFEA}
  .ai-score-list li>div,.ai-score-list li>div>span{display:block;min-width:0}
  .ai-score-list li>div>span{color:var(--muted)}
  .ai-score-list .ai-tile{width:clamp(22px,3.7vw,49px);flex:none}
  .ai-cut{position:absolute;left:20%;right:0;height:0;border-top:2px dashed #AD6208}
  .ai-cut-number{position:absolute;top:0;left:0;transform:translate(-52%,-55%);background:#F3DDB9;border:1px solid #AD6208;padding:.17rem .24rem;font:700 clamp(.58rem,.8vw,.72rem)/1 ui-monospace,monospace;color:#78450C}
  .ai-board-matrix{position:relative;min-width:0;align-self:center;height:68%;display:grid;grid-template-rows:auto minmax(0,1fr);gap:.65rem}
  .ai-board-matrix .ai-matrix{grid-template-rows:repeat(2,minmax(0,1fr))}
  .ai-matrix-placeholder{position:absolute;inset:16% 1rem 16% 43%;border:1px dashed var(--rule);display:grid;place-items:center;padding:1rem;text-align:center}
  .ai-matrix{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.5rem}
  .ai-cell{min-width:0;border:1px solid var(--rule);border-top:3px solid #683A79;background:#683A7909;padding:.55rem;display:grid;grid-template-rows:auto 1fr;gap:.45rem}
  .ai-cell.ai-mistake{border-top-color:#AD6208;background:#AD62080C}
  .ai-cell-head{display:flex;justify-content:space-between;align-items:start;gap:.25rem}
  .ai-cell-head>div{min-width:0}
  .ai-cell-name{font-weight:700;font-size:.87rem;line-height:1.13}
  .ai-cell-sub{font-size:.67rem;line-height:1.26;color:var(--muted);margin-top:.2rem}
  .ai-cell-head>strong{font:700 clamp(1rem,1.95vw,1.65rem)/1 ui-monospace,monospace}
  .ai-members{margin:0;padding:0;list-style:none;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,2.55rem),1fr));gap:.28rem;align-content:start}
  .ai-members li{min-width:0;display:grid;gap:.12rem;align-content:start;font:700 .69rem/1.05 ui-monospace,monospace;overflow-wrap:anywhere}
  .ai-members small{font-size:inherit;font-weight:500;color:var(--muted)}
  .ai-members .ai-crossing .ai-tile{outline:2px solid #AD6208;outline-offset:-1px}
  .ai-members .ai-empty{font-weight:500;color:var(--muted);padding:.3rem 0}
  .ai-tile{display:block;width:100%;border:1px solid var(--rule)}
  .ai-compact .ai-members{grid-template-columns:repeat(4,minmax(0,1fr));min-height:clamp(1.55rem,4.8vw,3.4rem)}
  .ai-compact .ai-members>li.ai-empty{grid-column:1/-1}
  .ai-board .ai-cell{min-height:clamp(6.15rem,11vh,8rem)}
  .ai-caption-detail{display:grid;gap:.85rem}
  .ai-caption-detail .stats{grid-template-columns:repeat(2,minmax(0,1fr))}
  .ai-caption-detail .stats>div:first-child{grid-column:1/-1}
  .ai-control-head,.ai-range-labels{display:flex;align-items:center;justify-content:space-between;gap:.5rem}
  .ai-readout{font:700 1.45rem/1 ui-monospace,monospace;color:#683A79}
  .ai-controls input{margin:0;min-height:28px;cursor:pointer}
  .ai-range-labels{margin-top:-.55rem}
  .ai-presets{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.45rem}
  .ai-presets button[aria-pressed=true]{background:#683A79;border-color:#683A79;color:#FBF8ED}
  #story-notes .ai-fallback{list-style:none;padding:0;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))}
  .ai-fallback>li{display:grid;gap:.7rem;min-width:0}
  #story-notes:has(.ai-fallback)>ol:not(.ai-fallback){display:block;list-style:none;padding-left:0}
  #story-notes:has(.ai-fallback)>ol:not(.ai-fallback)>li:not(:first-child){display:none}
  @media(min-width:960px) and (min-height:680px) and (prefers-reduced-motion:no-preference){
    #story-notes .ai-fallback{display:none}
    #story-notes:has(.ai-fallback)>ol:not(.ai-fallback){display:grid;list-style:decimal-leading-zero;padding-left:2rem}
    #story-notes:has(.ai-fallback)>ol:not(.ai-fallback)>li:not(:first-child){display:list-item}
  }
`;
