import { Caption } from './kit';

const ink = '#152A35';
const paper = '#F4F0E6';
const rule = '#C9CDC7';
const alertColor = '#A43F18';
const recoveryColor = '#126A62';
const maximum = 1000;
const alertThreshold = 500;
const recoveryThreshold = 300;

const samples = [
  { time: '10:00', ms: 230, p: .08, note: 'Baseline recorded.' },
  { time: '10:05', ms: 610, p: .20, note: 'First sample above the alert threshold. No alert yet.' },
  { time: '10:10', ms: 920, p: .34, note: 'Second sample above 500 ms triggers the alert.' },
  { time: '10:15', ms: 780, p: .51, note: 'The incident owner limits the expensive preview feature.' },
  { time: '10:20', ms: 410, p: .65, note: 'Latency falls. Recovery is not verified.' },
  { time: '10:25', ms: 280, p: .77, note: 'First sample below 300 ms after mitigation.' },
  { time: '10:30', ms: 240, p: .89, note: 'Second consecutive sample below 300 ms verifies recovery.' },
];
const alertIndex = samples.findIndex((sample, i) => i > 0 && sample.ms > alertThreshold && samples[i - 1].ms > alertThreshold);
const mitigationIndex = 3;
const recoveryIndex = samples.findIndex((sample, i) => i > mitigationIndex + 1 && sample.ms < recoveryThreshold && samples[i - 1].ms < recoveryThreshold);
const alertSample = samples[alertIndex];
const mitigationSample = samples[mitigationIndex];
const recoverySample = samples[recoveryIndex];
const milestones = [
  { index: alertIndex, name: 'Alert', color: alertColor },
  { index: mitigationIndex, name: 'Mitigation', color: alertColor },
  { index: recoveryIndex, name: 'Verified', color: recoveryColor },
];

const styles = `
  .hero:has(.outage-print) h1{max-width:11ch}
  .hero:has(.outage-print) .hero-art{background:#e9e3d6}
  .hero:has(.outage-print) .hero-art figcaption{border-top-color:#b5bcb4}
  .outage-print{display:block;width:100%;height:auto}
  .outage-print text{font:600 12px ui-monospace,monospace;letter-spacing:.08em}
  .outage-print .print-title{font:500 31px Georgia,serif;letter-spacing:-.035em}
  .outage-plate,.outage-log{--outage-alert:#A43F18;--outage-recovery:#126A62;--outage-rule:#C9CDC7}
  .outage-paper{border:1px solid #A8B3A9;background:var(--paper);padding:clamp(.85rem,2vw,1.65rem);display:grid;gap:clamp(.7rem,1.7vh,1.1rem)}
  .outage-paper-head{display:flex;align-items:center;justify-content:space-between;gap:.5rem 1rem;flex-wrap:wrap}
  .outage-paper-head h3{font:500 clamp(1.6rem,2.7vw,2.4rem)/1 var(--display);letter-spacing:-.045em}
  .outage-paper-head .label{border:1px solid currentColor;padding:.4em .55em}
  .outage-plot{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:.5rem .75rem;min-width:0}
  .outage-axis,.outage-svg,.outage-times{position:relative;min-width:0}
  .outage-axis{width:2.9rem}
  .outage-axis span,.outage-times span{position:absolute;font:600 clamp(.63rem,1vw,.79rem)/1 ui-monospace,monospace;white-space:nowrap;color:var(--muted)}
  .outage-axis span{right:0;transform:translateY(-50%)}
  .outage-axis span.alert-guide{color:var(--outage-alert)}
  .outage-axis span.recovery-guide{color:var(--outage-recovery)}
  .outage-svg svg{width:100%;height:clamp(184px,32vh,314px);display:block}
  .outage-times{grid-column:2;min-height:.9rem}
  .outage-times span{transform:translateX(-50%)}
  .outage-times span.current{color:var(--ink);font-weight:800;text-decoration:underline;text-underline-offset:.22em}
  .outage-pins{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.65rem;border-top:1px solid var(--outage-rule);padding-top:.7rem}
  .outage-pin{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;column-gap:.45rem;font-size:.82rem}
  .outage-pin .pin-number{grid-row:span 2;width:1.55rem;aspect-ratio:1;display:grid;place-items:center;border:1px solid currentColor;border-radius:50%;font:700 .72rem/1 ui-monospace,monospace;color:var(--outage-alert)}
  .outage-pin.verified .pin-number{color:var(--outage-recovery)}
  .outage-pin time{font:700 .72rem/1 ui-monospace,monospace;color:var(--muted)}
  .outage-caption{display:grid;gap:.7rem}
  .outage-reading{border-block:1px solid var(--rule);padding:.6rem 0;display:grid;gap:.3rem}
  .outage-reading b{font:700 clamp(1.65rem,3.4vw,3.6rem)/1 ui-monospace,monospace;letter-spacing:-.06em}
  .outage-reading b small{font-size:.48em;letter-spacing:0}
  .outage-guide{color:var(--muted);font-size:.78rem;display:flex;gap:.4rem 1rem;flex-wrap:wrap}
  .outage-guide span{display:inline-flex;gap:.4rem;align-items:center}
  .outage-guide i{width:1.25rem;border-top:2px dashed var(--outage-alert)}
  .outage-guide .recovery-rule i{border-top:2px dotted var(--outage-recovery)}
  .outage-log>section{display:grid;gap:.4rem}
  .outage-log .log-header{border-bottom:1px solid var(--rule);padding-bottom:.65rem}
  .outage-log details{padding:0}
  .outage-log summary{min-height:44px;align-content:center;padding:.35rem .2rem}
  .outage-log summary::marker{color:var(--outage-recovery)}
  .outage-log details p{font-size:.9rem;padding:.1rem .2rem .75rem}
  .outage-log .postmortem{margin-block:.65rem;padding:.7rem .85rem;background:var(--board);border-left:3px solid var(--outage-recovery)}
  .outage-log .postmortem p + p{margin-top:.35rem;font-size:.9rem}
  .outage-table{width:100%;table-layout:fixed;border-collapse:collapse;font-size:.82rem;text-align:left}
  .outage-table caption{text-align:left;margin-bottom:.45rem}
  .outage-table th,.outage-table td{border-top:1px solid var(--outage-rule);padding:.38rem .2rem;vertical-align:top}
  .outage-table thead th{font-size:.73rem}
  .outage-table thead th:nth-child(1){width:19%}
  .outage-table thead th:nth-child(2){width:22%}
  .outage-table tbody th,.outage-table tbody td:nth-child(2){font-family:ui-monospace,monospace}
  .outage-table [data-milestone]{background:var(--board)}
`;

export function Art() {
  const heroX = (index: number) => 70 + index * 58;
  const heroY = (ms: number) => 291 - ms / maximum * 165;
  return <div>
    <style>{styles}</style>
    <svg className="outage-print" viewBox="0 0 510 425" role="presentation">
      <defs><pattern id="outage-grain" width="4" height="4" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".55" fill="#9A9B8F" opacity=".23"/></pattern></defs>
      <rect width="510" height="425" fill="url(#outage-grain)"/>
      <path d="M22 17h465v389H22z" fill={paper} stroke="#A8B3A9"/>
      <path d="M38 18v388m433-388v388M22 52h465m-465 288h465m-465 45h465" fill="none" stroke={rule}/>
      <g fill="#e9e3d6" stroke="#b9bfb6">{[35, 71, 107, 143, 179, 215, 251, 287, 323, 359, 395].flatMap(y =>
        [30, 479].map(x => <circle key={`${x}-${y}`} cx={x} cy={y} r="2.4"/>))}</g>
      <text x="54" y="39" fill={ink}>INCIDENT 011 / SAMPLE</text>
      <text x="456" y="39" textAnchor="end" fill={recoveryColor}>30 MIN / UTC</text>
      <text x="54" y="92" className="print-title" fill={ink}>Search latency</text>
      <text x="54" y="114" fill={ink}>P95 / MILLISECONDS</text>
      <path d="M58 126h378M58 167.25h378M58 250h378M58 291h378" stroke={rule} fill="none"/>
      <path d={`M58 ${heroY(alertThreshold)}h378`} stroke={alertColor} strokeDasharray="5 5"/>
      <path d={`M58 ${heroY(recoveryThreshold)}h378`} stroke={recoveryColor} strokeDasharray="1 4"/>
      {samples.map(({ time }, index) => <path key={time} d={`M${heroX(index)} 126V291`} stroke={rule} strokeDasharray="2 4"/>)}
      <polyline points={samples.map((sample, index) => `${heroX(index)},${heroY(sample.ms)}`).join(' ')} stroke={ink} strokeWidth="2" fill="none"/>
      {samples.map(({ time, ms }, index) => <circle key={time} cx={heroX(index)} cy={heroY(ms)} r="3" stroke={ink} fill={paper}/>)}
      <g strokeWidth="1.5" textAnchor="middle">
        <path d={`M186 ${heroY(alertSample.ms)}L213 114`} stroke={alertColor}/><circle cx="213" cy="114" r="12" fill={alertColor}/><text x="213" y="118.5" fill={paper}>1</text>
        <path d={`M244 ${heroY(mitigationSample.ms)}v32`} stroke={alertColor}/><circle cx="244" cy="197" r="12" fill={paper} stroke={alertColor}/><text x="244" y="201.5" fill={alertColor}>2</text>
        <path d={`M418 ${heroY(recoverySample.ms)}v-24`} stroke={recoveryColor}/><circle cx="418" cy="226" r="12" fill={recoveryColor}/><text x="418" y="230.5" fill={paper}>3</text>
      </g>
      <g fill={ink}><text x="57" y="316">10:00</text><text x="435" y="316" textAnchor="end">10:30 UTC</text></g>
      <text x="54" y="367" fill={alertColor}>1 / ALERT</text><text x="175" y="367" fill={alertColor}>2 / MITIGATION</text><text x="456" y="367" textAnchor="end" fill={recoveryColor}>3 / VERIFIED</text>
      <text x="54" y="400" fill={ink}>THE OUTAGE CLOCK</text><text x="456" y="400" textAnchor="end" fill={ink}>STRIP / 011</text>
    </svg>
  </div>;
}

const plotX = (index: number) => 28 + index * 100;
const plotY = (ms: number) => 25 + (1 - ms / maximum) * 230;
const levels = [maximum, 750, alertThreshold, recoveryThreshold, 0];

function LatencyPlot({ count }: { count: number }) {
  const visible = samples.slice(0, count);
  const current = count - 1;
  return <>
    <div className="outage-plot">
      <div className="outage-axis">{levels.map(value => <span key={value}
        className={value === alertThreshold ? 'alert-guide' : value === recoveryThreshold ? 'recovery-guide' : undefined}
        style={{ top: `${100 * plotY(value) / 278}%` }}>{value.toLocaleString('en-US')}</span>)}</div>
      <div className="outage-svg"><svg viewBox="0 0 656 278" preserveAspectRatio="none" role="presentation">
        <rect x="0" y={plotY(recoveryThreshold)} width="656" height={plotY(0) - plotY(recoveryThreshold)} fill="#E4EBE2"/>
        <rect x="0" y={plotY(maximum)} width="656" height={plotY(alertThreshold) - plotY(maximum)} fill="#F0E5D8"/>
        {levels.map(value => <line key={value} x1="0" y1={plotY(value)} x2="656" y2={plotY(value)}
          stroke={value === alertThreshold ? alertColor : value === recoveryThreshold ? recoveryColor : value === 0 ? ink : rule}
          strokeDasharray={value === alertThreshold ? '6 4' : value === recoveryThreshold ? '1 4' : undefined} vectorEffect="non-scaling-stroke"/>)}
        {samples.map((sample, i) => <line key={sample.time} x1={plotX(i)} y1={plotY(maximum)} x2={plotX(i)} y2={plotY(0) + 9}
          stroke={current === i ? recoveryColor : rule} strokeDasharray={current === i ? undefined : '2 4'} vectorEffect="non-scaling-stroke"/>)}
        {visible.length > 1 && <polyline points={visible.map((sample, i) => `${plotX(i)},${plotY(sample.ms)}`).join(' ')} fill="none" stroke={ink} strokeWidth="2.5" vectorEffect="non-scaling-stroke"/>}
        {visible.map((sample, i) => <circle key={sample.time} cx={plotX(i)} cy={plotY(sample.ms)} r={current === i ? 5 : 3.5}
          fill={current === i ? ink : paper} stroke={ink} strokeWidth="1.6" vectorEffect="non-scaling-stroke"/>)}
        {milestones.map(({ index, name, color }, i) => current >= index && <g key={name} transform={`translate(${plotX(index)} ${plotY(samples[index].ms)})`}>
          <path d={i === 0 ? 'M0-3v-19' : i === 1 ? 'M0 5v31' : 'M0-5v-27'} stroke={color} strokeWidth="1.5" vectorEffect="non-scaling-stroke"/>
          <circle cy={i === 0 ? -28 : i === 1 ? 41 : -37} r="11" stroke={color} fill={i === 1 ? paper : color} strokeWidth="1.4" vectorEffect="non-scaling-stroke"/>
          <text y={i === 0 ? -24 : i === 1 ? 45 : -33} fill={i === 1 ? color : paper} textAnchor="middle" fontFamily="monospace" fontWeight="bold" fontSize="12">{i + 1}</text>
        </g>)}
      </svg></div>
      <div className="outage-times">{samples.map((sample, i) => <span key={sample.time} className={i === current ? 'current' : undefined} style={{ left: `${100 * plotX(i) / 656}%` }}>{sample.time}</span>)}</div>
    </div>
    <div className="outage-guide"><span><i/> Alert above {alertThreshold} ms</span><span className="recovery-rule"><i/> Recovery below {recoveryThreshold} ms</span><span>5-minute samples · UTC</span></div>
    <div className="outage-pins">{milestones.map(({ index, name }, i) => current >= index
      ? <div className={`outage-pin${i === 2 ? ' verified' : ''}`} key={name} data-outage-pin={name}>
        <b className="pin-number">{i + 1}</b><strong>{name}</strong><time>{samples[index].time} UTC</time>
      </div>
      : <span key={name} style={{ minHeight: '2rem' }} aria-hidden="true"/>)}</div>
  </>;
}

function incidentState(current: number) {
  if (current >= recoveryIndex) return ['recovered', 'Recovery verified', `${samples[recoveryIndex - 1].ms} ms followed by ${recoverySample.ms} ms: two consecutive readings below ${recoveryThreshold} ms after mitigation.`];
  if (current === recoveryIndex - 1) return ['mitigating', 'Mitigating', `One sample below ${recoveryThreshold} ms. Wait for a second consecutive reading before verifying recovery.`];
  if (current > mitigationIndex) return ['mitigating', 'Mitigating', 'The trend improves, but recovery is not verified. Continue observing user impact.'];
  if (current === mitigationIndex) return ['mitigating', 'Mitigating', 'The incident owner limits the expensive preview feature to reduce pressure. Diagnosis stays open.'];
  if (current === alertIndex) return ['alerted', 'Alerted', `The second consecutive reading above ${alertThreshold} ms triggers the alert.`];
  if (current === 1) return ['observing', 'Observing', `First reading above ${alertThreshold} ms. No alert yet: one sample is not enough.`];
  if (current === 0) return ['observing', 'Baseline recorded', 'Search p95 is the latency at or below which about 95% of requests completed in the sample.'];
  return ['ready', 'Awaiting first sample', 'A fixed search-latency fixture, sampled every five minutes.'];
}

export function Scene({ p }: { p: number }) {
  const count = samples.filter(sample => sample.p <= p).length;
  const sample = samples[count - 1];
  const [phase, title, note] = incidentState(count - 1);
  return <div className="plate outage-plate" data-outage-phase={phase}>
    <div className="outage-paper" data-fit>
      <header className="outage-paper-head"><h3>Search latency · p95</h3><p className="label">Strip 011 / Milliseconds</p></header>
      <LatencyPlot count={count}/>
    </div>
    <Caption label="Incident 011 / Fictional replay" title={title}>
      <div className="outage-caption">
        <p className="outage-reading" data-outage-reading>
          <span className="label">{sample ? `Recorded / ${sample.time} UTC` : 'Sample pending'}</span>
          <b>{sample ? <>{sample.ms} <small>ms</small></> : '—'}</b>
        </p>
        <p>{note}</p>
        <p className="small">Thresholds are illustrative operating rules, not an availability SLO.</p>
      </div>
    </Caption>
  </div>;
}

function IncidentTable() {
  return <table className="outage-table" data-fit>
    <caption className="label">Complete timeline / Fictional replay</caption>
    <thead><tr><th scope="col">UTC</th><th scope="col">Search p95</th><th scope="col">What we knew then</th></tr></thead>
    <tbody>{samples.map((sample, index) => <tr key={sample.time} data-milestone={milestones.find(item => item.index === index)?.name}>
      <th scope="row">{sample.time}</th><td>{sample.ms} ms</td><td>{sample.note}</td>
    </tr>)}</tbody>
  </table>;
}

export function Demo() {
  return <div className="outage-log">
    <section aria-labelledby="incident-log-title">
      <header className="log-header"><p className="label">Incident 011 / Fictional replay</p><h3 id="incident-log-title">How we made the call</h3></header>
      <details>
        <summary>Why the alert fired</summary>
        <p>{samples[alertIndex - 1].time} UTC ({samples[alertIndex - 1].ms} ms) was the first exceedance. At {alertSample.time} UTC ({alertSample.ms} ms) the second consecutive sample above {alertThreshold} ms fired the alert.</p>
      </details>
      <details>
        <summary>What changed</summary>
        <p>At {mitigationSample.time} UTC the incident owner limited the expensive preview feature. That reduced pressure on search; the latency trend does not establish which factors caused the incident.</p>
      </details>
      <details>
        <summary>Why we called it recovered</summary>
        <p>{samples[recoveryIndex - 1].time} UTC ({samples[recoveryIndex - 1].ms} ms) and {recoverySample.time} UTC ({recoverySample.ms} ms) were the first two consecutive readings below {recoveryThreshold} ms after mitigation. The rules are illustrative and do not define an availability SLO.</p>
      </details>
    </section>
    <aside className="postmortem" data-fit>
      <p className="label">Postmortem / Follow-up</p>
      <p>Mitigating user impact and diagnosing contributing factors are separate jobs. Set an execution-time budget for previews and test it under a representative mix of search load. This fixture does not establish the primary cause.</p>
    </aside>
    <IncidentTable/>
  </div>;
}
