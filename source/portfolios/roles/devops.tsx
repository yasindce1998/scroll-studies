import { useState } from 'react';
import { Caption, Options, ramp } from './kit';

const midnight = '#111C2C';
const ivory = '#F5F0E6';
const green = '#78D8A4';
const amber = '#FFC26B';
const ARTIFACT = 'A-240';
const STABLE = 'v2.3.1';
const CANDIDATE = 'v2.4.0';
const limit = 2;
const scenarios = ['Rollback scenario', 'Healthy scenario'] as const;
type Scenario = typeof scenarios[number];
type Sample = { p: number; stable: number | null; candidate: number | null; share: number };

const rollback: Sample[] = [
  { p: .58, stable: .3, candidate: .4, share: 10 },
  { p: .63, stable: .3, candidate: .9, share: 10 },
  { p: .69, stable: .3, candidate: 3.1, share: 10 },
  { p: .79, stable: .3, candidate: null, share: 0 },
  { p: .88, stable: .2, candidate: null, share: 0 },
];
const healthy: Sample[] = [
  rollback[0],
  { p: .63, stable: .3, candidate: .5, share: 10 },
  { p: .69, stable: .3, candidate: .6, share: 10 },
  { p: .79, stable: .3, candidate: .7, share: 50 },
  { p: .88, stable: null, candidate: .6, share: 100 },
];
const held = rollback.find(sample => sample.candidate !== null && sample.candidate > limit)!;
const restored = rollback[3];
const verified = rollback[4];
const error = (value: number | null) => value === null ? 'No traffic' : `${value.toFixed(1)}%`;
const checkpoint = (sample: Sample) => sample.p.toFixed(2);

const styles = `
  .hero:has(.release-preview){grid-template-columns:minmax(0,1fr);gap:clamp(1.3rem,3.5vh,2.5rem)}
  .hero:has(.release-preview) .hero-art{max-width:none;background:#152235}
  .hero:has(.release-preview) .hero-copy{border-top:3px solid #78D8A4;padding-top:1rem}
  .hero:has(.release-preview) h1{max-width:21ch;font-size:clamp(2.5rem,6.2vw,6.35rem)}
  .release-preview svg{display:block;width:100%;height:auto}
  .release-preview svg text,.release-rail svg text{font:600 15px ui-monospace,monospace;letter-spacing:.09em}
  .release-preview .release-narrow{display:none}
  @media(min-width:960px){
    .hero:has(.release-preview) .hero-copy{grid-template-columns:minmax(0,2.25fr) minmax(0,1fr);gap:.7rem 2rem}
    .hero:has(.release-preview) .hero-copy>.label{grid-column:1/-1}
    .hero:has(.release-preview) h1{grid-row:2/4}
    .hero:has(.release-preview) .lead{align-self:end}
    .hero:has(.release-preview) .actions{align-self:start}
  }
  @media(max-width:759px){
    .hero:has(.release-preview) .hero-art{width:min(100%,500px)}
    .release-preview .release-wide{display:none}
    .release-preview .release-narrow{display:block}
  }
  .release-plate,.release-demo{--release-green:#78D8A4;--release-amber:#FFC26B;--release-deck:#111C2C}
  .release-board{border:1px solid var(--rule);background:var(--release-deck);padding:clamp(.85rem,1.6vw,1.5rem);display:grid;gap:clamp(.65rem,1.7vh,1.1rem)}
  .release-board-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.3rem 1rem}
  .release-board-head strong{font:700 clamp(1rem,1.9vw,1.5rem)/1.15 var(--display)}
  .release-board-head .label{color:var(--release-green)}
  .release-plot{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:.45rem .55rem;min-width:0}
  .release-scale,.release-traces,.release-ticks{position:relative;min-width:0}
  .release-traces svg{display:block;width:100%;height:clamp(172px,28vh,278px)}
  .release-scale span,.release-ticks span{position:absolute;font:600 clamp(.60rem,1vw,.76rem)/1 ui-monospace,monospace;white-space:nowrap}
  .release-scale{width:3.5em;font-size:.75rem}
  .release-scale span{right:0;transform:translateY(-50%);color:#C9D5D8}
  .release-scale .release-threshold{color:var(--release-amber)}
  .release-ticks{grid-column:2;min-height:.85rem;color:#C9D5D8}
  .release-ticks span{transform:translateX(-50%)}
  .release-legend{display:flex;flex-wrap:wrap;align-items:center;gap:.35rem 1rem;color:#C9D5D8;font-size:.76rem}
  .release-legend span{display:inline-flex;align-items:center;gap:.4rem}
  .release-legend i{width:1.55rem;border-top:2px solid var(--release-green)}
  .release-legend .candidate i{border-top:2px dashed var(--release-amber)}
  .release-rail{position:relative;min-width:0;border-top:1px solid var(--rule);margin-top:.25rem}
  .release-rail svg{width:100%;height:clamp(96px,15vh,142px);display:block}
  .release-rail span{position:absolute;transform:translateX(-50%);font:700 clamp(.62rem,1vw,.78rem)/1 ui-monospace,monospace;text-transform:uppercase;letter-spacing:.075em;white-space:nowrap}
  .release-rail .release-siding{color:var(--release-amber)}
  .release-caption{display:grid;gap:.8rem}
  .release-caption .stamp{justify-self:start}
  .release-caption .release-readout{display:grid;gap:.4rem;margin:0}
  .release-readout>div{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:.2rem .6rem;border-top:1px solid var(--rule);padding:.5rem 0}
  .release-readout dt{color:var(--muted);font-size:.8rem}
  .release-readout dt b{display:block;color:var(--ink);font-size:1rem}
  .release-readout dd{text-align:right;font:600 clamp(.76rem,1.2vw,1rem)/1.35 ui-monospace,monospace}
  .release-readout dd small{display:block;color:var(--muted);font-size:.72rem}
  .release-demo .release-panel{display:grid;gap:1rem;margin-top:.45rem}
  .release-demo .release-traces svg{height:clamp(150px,24vh,228px)}
  .release-demo .options label{font-size:.86rem}
  .release-demo .release-decision{border-left:3px solid var(--release-green);padding:.45rem .7rem;background:var(--board)}
  .release-demo .release-decision[data-outcome="Rolled back"]{border-color:var(--release-amber)}
  .release-demo .release-decision p{font-size:.88rem;margin-top:.3rem}
  .release-table{width:100%;table-layout:fixed;border-collapse:collapse;text-align:left;font-size:.83rem}
  .release-table caption{text-align:left;padding:.35rem 0}
  .release-table th,.release-table td{border-top:1px solid var(--rule);padding:.42rem .17rem;vertical-align:top}
  .release-table thead th:first-child{width:22%}
  .release-table thead th{font-size:.72rem}
  .release-table th small,.release-table td small{display:block;color:var(--muted);font-size:.68rem}
  .release-table .release-breach{color:var(--release-amber)}
  .release-table .release-final{background:var(--board)}
  @media(max-width:400px){.release-legend{column-gap:.65rem;font-size:.71rem}}
`;

const ties = Array.from({ length: 51 }, (_, i) => 49 + 22 * i);

export function Art() {
  return <div className="release-preview">
    <style>{styles}</style>
    <svg className="release-wide" viewBox="0 0 1240 214" role="presentation">
      <path d="M26 38h1188M26 184h1188" stroke="#526479" strokeWidth="1"/>
      <text x="28" y="26" fill={ivory}>ROUTE 03 / PRODUCTION</text>
      <text x="1212" y="26" textAnchor="end" fill={green}>SIMULATION · RELEASE TIMETABLE</text>
      <g stroke="#526479" strokeWidth="2">{ties.map(x => <path key={x} d={`M${x} 97v22`}/>)}</g>
      <path d="M48 103h1138m-1138 10h1138" fill="none" stroke={green} strokeWidth="2"/>
      <path d="M637 108c46 0 64 48 117 48h201" fill="none" stroke={midnight} strokeWidth="13"/>
      <path d="M637 108c46 0 64 48 117 48h201" fill="none" stroke={amber} strokeWidth="4" strokeDasharray="8 5"/>
      <path d="M957 146v20m8-20v20" stroke={amber} strokeWidth="2"/>
      <g fill={midnight} stroke={green} strokeWidth="2">
        <rect x="138" y="96" width="24" height="24"/>
        <rect x="399" y="96" width="24" height="24"/>
        <circle cx="637" cy="108" r="8"/>
        <circle cx="1082" cy="108" r="12"/>
      </g>
      <path d="M146 103h8v10h-8m259-5h12m-6-6v12m665-6h12" fill="none" stroke={green} strokeWidth="2"/>
      <g fill={ivory} textAnchor="middle">
        <text x="150" y="77">01 / BUILD</text><text x="411" y="77">02 / STAGE</text>
        <text x="1082" y="77">04 / DECISION</text>
      </g>
      <rect x="752" y="133" width="182" height="44" fill={amber}/>
      <text x="843" y="161" textAnchor="middle" fill={midnight}>03 / 10% CANARY</text>
      <text x="28" y="202" fill={green}>ARTIFACT {ARTIFACT}</text>
      <text x="1212" y="202" textAnchor="end" fill={ivory}>STABLE {STABLE} / CANDIDATE {CANDIDATE}</text>
    </svg>
    <svg className="release-narrow" viewBox="0 0 350 247" role="presentation">
      <path d="M16 33h318M16 221h318" stroke="#526479"/>
      <text x="16" y="22" fill={green}>ROUTE 03 / SIMULATION</text>
      <g stroke="#526479">{Array.from({ length: 11 }, (_, i) => <path key={i} d={`M40 ${49 + 15 * i}h22`}/>)}</g>
      <path d="M47 48v155m8-155v155" stroke={green} fill="none" strokeWidth="2"/>
      <path d="M51 110c0 22 48 17 48 50v5" stroke={amber} fill="none" strokeWidth="3" strokeDasharray="6 4"/>
      <path d="M91 164h16" stroke={amber} strokeWidth="2"/>
      <g fill={midnight} stroke={green} strokeWidth="2">
        <rect x="44" y="53" width="14" height="14"/><rect x="44" y="89" width="14" height="14"/>
        <circle cx="51" cy="195" r="8"/>
      </g>
      <g fill={ivory}><text x="73" y="65">01 / BUILD</text><text x="73" y="101">02 / STAGE</text><text x="73" y="200">04 / DECISION</text></g>
      <rect x="112" y="132" width="175" height="34" fill={amber}/>
      <text x="122" y="154" fill={midnight}>03 / 10% CANARY</text>
      <text x="16" y="238" fill={green}>ARTIFACT {ARTIFACT}</text>
    </svg>
  </div>;
}

const plotX = (index: number) => 51.2 + index * 134.4;
const plotY = (value: number) => 23 + (4 - value) * 53.5;
const levels = [4, 3, 2, 1, 0];

function ErrorPlot({ samples, count }: { samples: Sample[]; count: number }) {
  const visible = samples.slice(0, count);
  return <>
    <div className="release-plot" aria-hidden="true">
      <div className="release-scale">{levels.map(value => <span key={value} className={value === limit ? 'release-threshold' : undefined}
        style={{ top: `${100 * plotY(value) / 260}%` }}>{value === limit ? '2.0%' : `${value}%`}</span>)}</div>
      <div className="release-traces"><svg viewBox="0 0 640 260" preserveAspectRatio="none" role="presentation">
        <rect x="0" y="23" width="640" height="214" fill="#152235"/>
        {levels.map(value => <line key={value} x1="0" y1={plotY(value)} x2="640" y2={plotY(value)}
          stroke={value === limit ? amber : value === 0 ? '#99ADBA' : '#425363'}
          strokeDasharray={value === limit ? '3 4' : undefined} vectorEffect="non-scaling-stroke"/>)}
        {samples.map((sample, i) => <line key={sample.p} x1={plotX(i)} y1="23" x2={plotX(i)} y2="244"
          stroke="#425363" strokeDasharray="1 4" vectorEffect="non-scaling-stroke"/>)}
        {(['stable', 'candidate'] as const).map(cohort => {
          const points = visible.flatMap((sample, i) => sample[cohort] === null ? [] : [{ x: plotX(i), y: plotY(sample[cohort]), sample }]);
          const isCandidate = cohort === 'candidate';
          const color = isCandidate ? amber : green;
          return <g key={cohort} stroke={color} fill={midnight}>
            {points.length >= 2 && <polyline data-release-series={cohort} data-last-sample={checkpoint(points[points.length - 1].sample)}
              points={points.map(({ x, y }) => `${x},${y}`).join(' ')} fill="none" strokeWidth="2.5"
              strokeDasharray={isCandidate ? '7 5' : undefined} vectorEffect="non-scaling-stroke"/>}
            {points.map(({ x, y, sample }) => isCandidate
              ? <path key={sample.p} d={`M${x},${y - 5}l5,5 -5,5 -5,-5z`} strokeWidth="1.6" vectorEffect="non-scaling-stroke"/>
              : <circle key={sample.p} cx={x} cy={y} r="3.7" strokeWidth="1.6" vectorEffect="non-scaling-stroke"/>)}
          </g>;
        })}
      </svg></div>
      <div className="release-ticks">{samples.map((sample, i) => <span key={sample.p} style={{ left: `${100 * plotX(i) / 640}%` }}>{checkpoint(sample)}</span>)}</div>
    </div>
    <div className="release-legend"><span><i aria-hidden="true"/>Stable {STABLE}</span><span className="candidate"><i aria-hidden="true"/>Candidate {CANDIDATE}</span><span>2.0% pause rule</span></div>
  </>;
}

const stops = [
  { p: .06, x: 63, y: 47 }, { p: .22, x: 150, y: 47 }, { p: .40, x: 246, y: 47 },
  { p: .49, x: 296, y: 47 }, { p: .55, x: 350, y: 98 },
  { p: .58, x: 390, y: 98 }, { p: .69, x: 478, y: 98 },
];

function RouteRail({ p }: { p: number }) {
  const canary = p >= rollback[0].p;
  const stopped = p >= held.p;
  const rolledBack = p >= restored.p;
  const to = stops.findIndex(stop => p < stop.p);
  const start = stops[to < 0 ? stops.length - 1 : Math.max(0, to - 1)];
  const end = stops[to < 0 ? stops.length - 1 : to];
  const fraction = start === end ? 0 : ramp(p, start.p, end.p);
  const markerX = rolledBack ? 500 + 77 * ramp(p, restored.p, verified.p) : start.x + (end.x - start.x) * fraction;
  const markerY = rolledBack ? 47 : start.y + (end.y - start.y) * fraction;
  const markerColor = canary && !rolledBack ? amber : green;
  return <div className="release-rail">
    <svg viewBox="0 0 640 145" preserveAspectRatio="none" role="presentation">
      <path d="M28 42H611m-583 10H611" stroke={green} fill="none" vectorEffect="non-scaling-stroke"/>
      <g stroke="#759383">{Array.from({ length: 41 }, (_, index) => <path key={index} d={`M${32 + index * 14} 38v18`} vectorEffect="non-scaling-stroke"/>)}</g>
      <path d="M296 47L350 98H522" stroke={canary ? amber : '#647387'} opacity={rolledBack ? .58 : 1} fill="none" strokeWidth="2"
        strokeDasharray="7 5" vectorEffect="non-scaling-stroke"/>
      <path d="M523 90v16m6-16v16" stroke={canary ? amber : '#647387'} fill="none" vectorEffect="non-scaling-stroke"/>
      <g fill={midnight} stroke={green} strokeWidth="1.5"><circle cx="63" cy="47" r="7"/><circle cx="246" cy="47" r="7"/><circle cx="577" cy="47" r="7"/></g>
      {p >= .06 && <g transform={`translate(${markerX} ${markerY})`}>
        <rect x="-16" y="-10" width="32" height="20" rx="2" fill={markerColor} stroke={midnight} strokeWidth="2"/>
        <path d="M-8-4v8m5-8v8m5-8v8m5-8v8" stroke={midnight} strokeWidth="1.2"/>
      </g>}
      {stopped && <g data-release-stop="" transform="translate(498 89)">
        <path d="M0-14L13 10H-13Z" fill={rolledBack ? midnight : amber} stroke={amber} strokeWidth="2"/>
        <path d="M0-6v7m0 3v2" stroke={rolledBack ? amber : midnight} strokeWidth="2"/>
      </g>}
    </svg>
    <span style={{ top: '13%', left: '10%' }}>Build</span>
    <span style={{ top: '13%', left: '38.4%' }}>Stage</span>
    <span style={{ top: '13%', left: '90%' }}>Decision</span>
    <span className="release-siding" style={{ top: '82%', left: '65%' }}>Canary / {rolledBack ? 'Closed' : canary ? '10% siding' : 'Standby'}</span>
  </div>;
}

function releaseState(p: number) {
  if (p >= verified.p) return ['verified', 'Recovery verified', `Follow-up confirms ${error(verified.stable)} on stable. Candidate remains without traffic; its spike stays on the plot.`];
  if (p >= restored.p) return ['restored', 'Stable restored', 'Rollback is complete. The immediate control sample is recorded; recovery still needs a follow-up.'];
  if (p >= held.p) return ['held', 'Promotion paused', `Candidate errors reached ${error(held.candidate)}, above ${error(limit)}. Hold traffic at 10% until rollback.`];
  if (p >= rollback[0].p) return ['canary', 'Running at 10%', 'A narrow production siding isolates candidate errors from the stable control.'];
  if (p >= .40) return ['staged', 'Staging smoke test passed', `Deploy ${ARTIFACT} unchanged. Smoke test passed; production traffic is still on stable.`];
  if (p >= .22) return ['stamped', 'Artifact stamped', `Package commit c82f91e as ${ARTIFACT}. Carry the same artifact forward without a rebuild.`];
  if (p >= .06) return ['committed', 'Commit on the line', 'Build starts at commit c82f91e. The candidate is not handling production traffic.'];
  return ['ready', 'Before dispatch', 'One marked artifact travels the release line; production begins on the stable route.'];
}

export function Scene({ p }: { p: number }) {
  const count = rollback.filter(sample => p >= sample.p).length;
  const last = rollback[count - 1];
  const [phase, title, detail] = releaseState(p);
  return <div className="plate release-plate" data-release-phase={phase}>
    <div className="release-board" data-fit>
      <header className="release-board-head"><strong>Production error rate</strong><span className="label">Recorded samples / 0–4%</span></header>
      <ErrorPlot samples={rollback} count={count}/>
      <RouteRail p={p}/>
    </div>
    <Caption label="Route 03 / Fixed simulation" title={title}>
      <div className="release-caption">
        <p>{detail}</p>
        <span className={`stamp${phase === 'held' ? ' warn' : ''}`} style={phase === 'held' ? { color: amber } : undefined}>
          {p >= .22 ? `Artifact ${ARTIFACT}` : p >= .06 ? 'Commit c82f91e' : 'Awaiting build'}
        </span>
        <dl className="release-readout">
          <div><dt><b>Stable</b>{STABLE}</dt><dd data-release-stable>{100 - (last?.share ?? 0)}% traffic<small>{last ? error(last.stable) + ' errors' : 'No sample yet'}</small></dd></div>
          <div><dt><b>Candidate</b>{CANDIDATE}</dt><dd data-release-candidate>{last?.share ?? 0}% traffic<small>{last?.candidate != null ? error(last.candidate) + ' errors' : 'No traffic'}</small></dd></div>
        </dl>
        {last && <p className="label">Sample / p = {checkpoint(last)}</p>}
      </div>
    </Caption>
  </div>;
}

function MetricsTable({ samples }: { samples: Sample[] }) {
  return <table className="release-table" data-fit>
    <caption className="label">Recorded values / Fixed simulation</caption>
    <thead><tr><th scope="col">Sample p</th><th scope="col">Stable <small>{STABLE}</small></th><th scope="col">Candidate <small>{CANDIDATE}</small></th></tr></thead>
    <tbody>{samples.map((sample, index) => <tr key={sample.p} className={index === samples.length - 1 ? 'release-final' : undefined} data-release-sample={checkpoint(sample)}>
      <th scope="row">{checkpoint(sample)}</th>
      <td data-cohort="stable">{error(sample.stable)}{sample.stable !== null && ' errors'}<small>{100 - sample.share}% traffic</small></td>
      <td data-cohort="candidate" className={sample.candidate !== null && sample.candidate > limit ? 'release-breach' : undefined}>
        {error(sample.candidate)}{sample.candidate !== null && ' errors'}<small>{sample.share}% traffic</small></td>
    </tr>)}</tbody>
  </table>;
}

export function Demo() {
  const [scenario, setScenario] = useState<Scenario>('Rollback scenario');
  const promotes = scenario === 'Healthy scenario';
  const samples = promotes ? healthy : rollback;
  const last = samples[samples.length - 1];
  const outcome = promotes ? 'Promoted' : 'Rolled back';
  return <div className="release-demo">
    <Options label="Release scenario" values={scenarios} value={scenario} onChange={setScenario}/>
    <div className="release-panel">
      <div className="release-decision" role="status" data-outcome={outcome} data-fit>
        <h3>{outcome}</h3>
        <p>{promotes ? `Candidate ${CANDIDATE} serves ${last.share}% of traffic at ${error(last.candidate)} errors. Stable has no traffic.`
          : `Stable serves ${100 - last.share}% of traffic. Recovery verified on the follow-up at ${error(last.stable)} errors; candidate has no traffic.`}</p>
      </div>
      <ErrorPlot samples={samples} count={samples.length}/>
      <MetricsTable samples={samples}/>
      <p>A smaller initial rollout limits exposure, but needs representative traffic and a useful comparison window. The 2.0% threshold is an illustrative rule for this simulation.</p>
    </div>
  </div>;
}
