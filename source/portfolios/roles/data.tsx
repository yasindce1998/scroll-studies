import { useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Options, ramp } from './kit';

const stations = ['North', 'South'] as const;
type Station = typeof stations[number];
type Reading = Readonly<{ id: string; event: string; station: string; count: number }>;
type ValidReading = Reading & { station: Station };

const readings: readonly Reading[] = [
  { id: 'R1', event: 'E-17', station: 'North', count: 3 },
  { id: 'R2', event: 'E-18', station: 'South', count: 2 },
  { id: 'R3', event: 'E-17', station: 'North', count: 3 },
  { id: 'R4', event: 'E-19', station: 'North', count: -1 },
  { id: 'R5', event: 'E-20', station: 'North', count: 4 },
  { id: 'R6', event: 'E-21', station: 'South', count: 5 },
];

function isStation(station: string): station is Station {
  return stations.some(known => known === station);
}

function runPipeline(source: readonly Reading[]) {
  const valid: ValidReading[] = [];
  const quarantine: { row: Reading; reason: string }[] = [];
  for (const row of source) {
    if (!isStation(row.station)) {
      quarantine.push({ row, reason: `${row.station} is not an allowed station. Use North or South.` });
    } else if (!Number.isInteger(row.count) || row.count < 0) {
      quarantine.push({ row, reason: `Count ${row.count} is invalid. Bicycle counts must be nonnegative integers.` });
    } else {
      valid.push({ ...row, station: row.station });
    }
  }

  const firstByEvent = new Map<string, ValidReading>();
  const duplicates: { row: ValidReading; first: ValidReading }[] = [];
  const report: Record<Station, { total: number; rows: ValidReading[] }> = {
    North: { total: 0, rows: [] }, South: { total: 0, rows: [] },
  };
  for (const row of valid) {
    const first = firstByEvent.get(row.event);
    if (first) {
      duplicates.push({ row, first });
    } else {
      firstByEvent.set(row.event, row);
      report[row.station].rows.push(row);
      report[row.station].total += row.count;
    }
  }
  const retained = [...firstByEvent.values()];
  const total = stations.reduce((sum, station) => sum + report[station].total, 0);
  return { valid, quarantine, duplicates, retained, report, total };
}

const batch = runPipeline(readings);
const lanes = ['Raw', 'Accepted', 'Duplicate', 'Quarantine'] as const;
type Lane = typeof lanes[number];

const styles = `
  .data-art{display:block;width:100%;height:auto;font-family:ui-monospace,monospace;background:#dce5dc}
  .data-plate{grid-template-columns:minmax(0,3.1fr) minmax(0,1fr);gap:clamp(1rem,2.8vw,2.75rem)}
  .data-table{border:1px solid var(--ink);background:#e6eae2;display:grid;min-width:0}
  .data-table-head,.data-lanes,.data-reports{display:grid;align-items:baseline}
  .data-table-head{display:flex;align-items:center;justify-content:space-between;gap:.7rem;background:var(--ink);color:var(--paper);padding:.55rem .65rem}
  .data-table-head .label{color:inherit}.data-table-head .label:last-child{color:#c4d9c9}
  .data-lanes{grid-template-columns:repeat(4,minmax(0,1fr));border-bottom:1px solid #aebab1}
  .data-lanes>div{display:flex;align-items:baseline;gap:.35rem;padding:.5rem .4rem;border-right:1px solid #aebab1}
  .data-lanes>div:last-child{border:0}.data-lanes i{font-style:normal;color:var(--accent)}
  .data-bed{--step:clamp(41px,6.35vh,59px);position:relative;height:calc(6 * var(--step) + 12px);background:repeating-linear-gradient(90deg,transparent 0 calc(25% - 1px),#aebab1 calc(25% - 1px) 25%),repeating-linear-gradient(0deg,transparent 0 14px,#2029250b 14px 15px)}
  .data-links{position:absolute;inset:6px 0 auto;width:100%;height:calc(6 * var(--step));overflow:visible;pointer-events:none}
  .data-slip{position:absolute;display:grid;align-content:center;gap:1px;width:calc(25% - .8rem);height:calc(var(--step) - 7px);padding:0 .45rem;background:var(--paper);border:1px solid #87988c;border-bottom:2px dotted #87988c;box-shadow:2px 2px 0 #20292518;font:600 clamp(.66rem,1.1vw,.85rem)/1.18 ui-monospace,monospace;white-space:nowrap}
  .data-slip[data-lane=Accepted]{background:#f4f7ee;color:#174b35;border-color:#276044}
  .data-slip[data-lane=Duplicate],.data-slip[data-lane=Quarantine]{background:#f6e9d7;color:#703e09;border-color:#8c4d0b}
  .data-slip-top,.data-slip-meta{display:flex;justify-content:space-between;gap:.35rem;align-items:baseline}
  .data-slip-top strong{font-size:1.13em}.data-slip-meta{font-size:.88em}.data-slip-count{font-weight:800}
  .data-reports{grid-template-columns:repeat(3,minmax(0,1fr));background:var(--paper);border-top:1px solid #aebab1}
  .data-report{display:grid;padding:.55rem .65rem;gap:.08rem;min-width:0;border-right:1px solid #aebab1}
  .data-report:last-child{border:0;background:#dce5dc}.data-report dt{color:var(--ink)}
  .data-report dd strong{display:block;font:750 clamp(1.35rem,3.4vw,2.8rem)/1 ui-monospace,monospace;color:var(--accent);letter-spacing:-.07em}
  .data-report dd small{display:block;font:500 clamp(.63rem,1vw,.76rem)/1.2 ui-monospace,monospace;min-height:1.2em;margin-top:.25rem}
  .data-caption{min-height:16rem;align-content:start}.data-caption h3{font-family:var(--display);font-weight:500;font-size:clamp(1.65rem,3vw,2.9rem)}
  .data-state{font-size:.88rem;line-height:1.4}.data-state strong{color:var(--accent)}
  .data-exceptions{display:grid;gap:.55rem;list-style:none;padding:0!important;margin:.6rem 0 0!important;font-size:.78rem;line-height:1.4}
  .data-exceptions li{padding-bottom:.55rem;border-bottom:1px solid #aebab1}.data-exceptions b{color:#703e09}
  .data-caption .data-state,.data-caption dd,.data-caption li{overflow-wrap:break-word}
  .data-trace{margin-top:2rem;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,245px),1fr));gap:1rem}
  .data-trace>div{display:grid;align-content:start;gap:.4rem;border:1px solid #aebab1;background:#e6eae2;padding:.75rem;min-width:0}
  .data-trace .plain-list>li{display:flex;flex-wrap:wrap;justify-content:space-between;gap:.25rem .65rem;font-size:.86rem}
  .data-inspection{padding:clamp(.75rem,2vw,1.3rem);border:1px solid #aebab1;background:#e6eae2;gap:.75rem!important}
  .data-inspection-top{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:.35rem 1rem;border-bottom:1px solid #aebab1;padding-bottom:.65rem}
  .data-inspection h3{font-family:var(--display);font-size:clamp(1.55rem,2.9vw,2.4rem);font-weight:500}
  .data-inspection-total{color:var(--accent);font-weight:700}.data-inspection-total strong{font:750 1.45rem/1 ui-monospace,monospace}
  .data-input-row{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:.6rem;align-items:center;font-size:.86rem}
  .data-input-row>b{font-family:ui-monospace,monospace;border:1px solid #87988c;padding:.12rem .3rem;background:var(--paper)}
  .data-excluded{display:grid;gap:.4rem}
  .data-excluded .plain-list li{font-size:.86rem}.data-excluded .plain-list strong{color:#703e09}
  @media(max-width:1050px){.data-lanes>div{gap:.25rem;font-size:.65rem}}
  @media(min-width:960px) and (min-height:680px) and (prefers-reduced-motion:no-preference){.data-trace{grid-template-columns:repeat(3,minmax(0,1fr))}}
`;

export function Art() {
  const row = readings[0];
  return <>
    <style>{styles}</style>
    <svg className="data-art" viewBox="0 0 560 480" role="presentation">
    <defs><pattern id="data-art-grid" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0H0V32" fill="none" stroke="#aebab1" strokeWidth=".65"/></pattern></defs>
    <path d="M0 0h560v480H0z" fill="url(#data-art-grid)" />
    <g fill="none" stroke="#276044" strokeWidth="1"><path d="M23 39V23h16m482 0h16v16M23 441v16h16m482 0h16v-16"/><path d="M45 71h470M45 414h470" strokeDasharray="3 5"/></g>
    <g fill="#202925" fontSize="13" fontWeight="700" letterSpacing="1.4"><text x="45" y="56">09 / FIELD SPECIMEN</text><text x="515" y="56" textAnchor="end">BATCH 01</text></g>
    <g transform="rotate(-7 280 229)">
      <path d="M53 124h466v235H53z" fill="#202925" opacity=".13" />
      <path d="M46 115h466v235H46z" fill="#f0f0e9" stroke="#202925" />
      <path d="M46 133h466M46 332h466M391 133v199" fill="none" stroke="#87988c" strokeDasharray="3 4" />
      {Array.from({ length: 22 }, (_, index) => <g key={index} fill="#dce5dc" stroke="#87988c" strokeWidth=".45"><circle cx={59 + index * 21} cy="124" r="2.6"/><circle cx={59 + index * 21} cy="341" r="2.6"/></g>)}
      <path d="M67 155h302v40H67z" fill="#276044" />
      <text x="79" y="180" fill="#f0f0e9" fontSize="14" fontWeight="700" letterSpacing="2">BICYCLE COUNT / INTAKE</text>
      <text x="68" y="244" fill="#202925" fontSize="48" fontWeight="800" letterSpacing="-3">{row.id}<tspan fill="#87988c"> / </tspan>{row.event}</text>
      <text x="69" y="274" fill="#276044" fontSize="15" fontWeight="700" letterSpacing="2">STATION / {row.station.toUpperCase()}</text>
      <path d="M70 297v18m4-18v18m5-18v18m7-18v18m3-18v18m6-18v18m4-18v18m3-18v18m8-18v18m2-18v18m6-18v18m7-18v18m3-18v18m5-18v18m3-18v18m7-18v18m4-18v18m5-18v18" fill="none" stroke="#202925" strokeWidth="2" />
      <text x="369" y="309" textAnchor="end" fill="#202925" fontSize="11" letterSpacing="1">SOURCE ORDER / 01</text>
      <g transform="translate(412 155)" fill="none" stroke="#276044" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
        <circle cx="14" cy="33" r="13"/><circle cx="66" cy="33" r="13"/><path d="m14 33 15-21 17 21H14l11-21-3-7m-6 0h12m1 7h27m-10 21L60 4h-8m8 0 6 29"/>
      </g>
      <text x="451" y="273" textAnchor="middle" fill="#276044" fontSize="84" fontWeight="700">{row.count}</text>
      <text x="451" y="306" textAnchor="middle" fill="#202925" fontSize="12" fontWeight="700" letterSpacing="2">BICYCLES</text>
    </g>
    <g fill="#202925" fontSize="12" fontWeight="700" letterSpacing="1.2"><text x="45" y="440">INPUT / ORIGINAL READING</text><text x="515" y="440" textAnchor="end">SIMULATED</text></g>
    </svg>
  </>;
}

function positionFor(row: Reading, p: number) {
  const index = readings.indexOf(row);
  const quarantined = batch.quarantine.some(exception => exception.row.id === row.id);
  const duplicate = batch.duplicates.some(exception => exception.row.id === row.id);
  let lane: Lane = 'Raw';
  let laneIndex = 0;
  let slot = index;
  if (quarantined && p >= .21) {
    lane = 'Quarantine';
    laneIndex = 3 * ramp(p, .21, .31);
  } else if (!quarantined && p >= .47) {
    lane = duplicate ? 'Duplicate' : 'Accepted';
    laneIndex = (duplicate ? 2 : 1) * ramp(p, .47, .58);
    if (!duplicate && p >= .71 && isStation(row.station)) {
      const stationIndex = batch.report[row.station].rows.findIndex(input => input.id === row.id);
      const target = (row.station === 'North' ? 0 : 3) + stationIndex;
      if (target < index) {
        // Lift the northbound strip out of the column so it never crosses another strip.
        laneIndex = 1 - ramp(p, .71, .735) + ramp(p, .795, .82);
        slot = index + (target - index) * ramp(p, .735, .795);
      } else {
        slot = index + (target - index) * ramp(p, .735, .795);
      }
    }
  }
  return { lane, laneIndex, slot };
}

function DuplicateLinks({ p }: { p: number }) {
  const visible = ramp(p, .55, .64);
  if (visible <= 0) return null;
  return <svg className="data-links" aria-hidden="true" viewBox="0 0 400 600" preserveAspectRatio="none">
    {batch.duplicates.map(({ row, first }) => {
      const original = readings.find(reading => reading.id === first.id)!;
      const duplicate = readings.find(reading => reading.id === row.id)!;
      const start = positionFor(original, p);
      const end = positionFor(duplicate, p);
      const x1 = start.laneIndex * 100 + 98;
      const x2 = end.laneIndex * 100 + 2;
      const y1 = start.slot * 100 + 45;
      const y2 = end.slot * 100 + 45;
      const mid = x2 - 2;
      return <path key={row.id} d={`M${x1} ${y1}H${mid}V${y2}H${x2}`} vectorEffect="non-scaling-stroke" fill="none" stroke="#8c4d0b" strokeDasharray="3 3" strokeWidth="1.5" opacity={visible}/>;
    })}
  </svg>;
}

function Report({ visible }: { visible: boolean }) {
  const allIds = batch.retained.map(row => row.id).join(', ');
  return <dl className="data-reports" data-data-report>
    {stations.map(station => <div className="data-report" key={station}>
      <dt className="label">{station}</dt><dd><strong>{visible ? batch.report[station].total : '—'}</strong><small>{visible ? batch.report[station].rows.map(row => row.id).join(', ') : 'Awaiting rollup'}</small></dd>
    </div>)}
    <div className="data-report"><dt className="label">Batch total</dt><dd><strong>{visible ? batch.total : '—'}</strong><small>{visible ? allIds : 'Awaiting rollup'}</small></dd></div>
  </dl>;
}

function Exceptions({ showDuplicate = true, showQuarantine = true }: { showDuplicate?: boolean; showQuarantine?: boolean }) {
  return <ul className="data-exceptions" aria-label="Excluded records">
    {showDuplicate && batch.duplicates.map(({ row, first }) => <li key={row.id} data-data-duplicate><b>{row.id} / Duplicate of {first.id}</b><br/>{row.event} first passed validation on {first.id}.</li>)}
    {showQuarantine && batch.quarantine.map(({ row, reason }) => <li key={row.id} data-data-quarantine><b>{row.id} / Quarantined</b><br/>{reason}</li>)}
  </ul>;
}

export function Scene({ p }: { p: number }) {
  const validating = p >= .21;
  const deduplicating = p >= .47;
  const grouped = p >= .71;
  const reported = p >= .84;
  const title = reported ? 'A total you can trace.' : grouped ? 'Group by station.' : deduplicating ? 'Keep the first valid event.' : validating ? 'Validate the count.' : 'Read in source order.';
  return <div className="plate data-plate">
    <div className="data-table">
      <header className="data-table-head"><span className="label">Sorting table / batch 01</span><span className="label">Simulated bicycle counts</span></header>
      <div className="data-lanes label">{lanes.map((lane, index) => <div key={lane}><i>0{index + 1}</i><b>{lane}</b></div>)}</div>
      <div className="data-bed">
        <DuplicateLinks p={p} />
        {readings.map(row => {
          const { lane, laneIndex, slot } = positionFor(row, p);
          return <div className="data-slip" key={row.id} data-id={row.id} data-lane={lane}
            style={{ top: `calc(${slot} * var(--step) + 6px)`, left: `calc(${laneIndex * 25}% + .4rem)` }}>
            <div className="data-slip-top"><strong>{row.id}</strong><span>{row.event}</span></div>
            <div className="data-slip-meta"><span>{row.station}</span><span className="data-slip-count">{row.count}</span></div>
          </div>;
        })}
      </div>
      <Report visible={reported} />
    </div>
    <aside className="caption data-caption">
      <p className="label">{reported ? '04 / Report' : grouped ? '04 / Group' : deduplicating ? '03 / Deduplicate' : validating ? '02 / Validate' : '01 / Intake'}</p>
      <h3>{title}</h3>
      <p className="data-state" data-data-state>
        {!validating ? <><strong>{readings.length} raw</strong> strips in arrival order.</> : !deduplicating ? <><strong>{batch.valid.length} valid</strong> · {batch.quarantine.length} quarantined</> : <><strong>{batch.retained.length} retained</strong> · {batch.duplicates.length} duplicate · {batch.quarantine.length} quarantined</>}
      </p>
      {validating && <Exceptions showDuplicate={deduplicating} />}
      {reported && <p className="small">Each report total points back to its accepted source rows.</p>}
    </aside>
  </div>;
}

function TextTrace() {
  return <div className="data-trace">
    <div><h3>01 / Raw fixture</h3><ul className="plain-list">{readings.map(row => <li key={row.id} data-fit><strong>{row.id} / {row.event}</strong><span>{row.station} / {row.count}</span></li>)}</ul></div>
    <div><h3>02 / Exceptions</h3><p className="small">Allow only North or South and nonnegative integer counts. Keep the first valid row per event ID in source order.</p><Exceptions /></div>
    <div><h3>03 / Report</h3><ul className="plain-list">{stations.map(station => <li key={station}><strong>{station} {batch.report[station].total}</strong><span>{batch.report[station].rows.map(row => row.id).join(', ')}</span></li>)}<li><strong>Batch total {batch.total}</strong></li></ul><p className="small">This batch has a fixed source order and size. A production stream would need an explicit ordering and a policy for late arrivals and how long to remember event IDs.</p></div>
  </div>;
}

export function Demo() {
  const [station, setStation] = useState<Station>('North');
  const [transcript, setTranscript] = useState<HTMLElement | null>(null);
  const summary = batch.report[station];
  useLayoutEffect(() => { setTranscript(document.getElementById('story-notes')); }, []);
  return <>
    <Options label="Inspect a station" values={stations} value={station} onChange={setStation} />
    <div className="data-inspection">
      <header className="data-inspection-top"><h3>{station} station</h3><p className="data-inspection-total" data-data-total><strong>{summary.total}</strong> bicycles</p></header>
      <p className="label">Contributing source rows</p>
      <ul className="plain-list" data-data-lineage>
        {summary.rows.map(row => <li className="data-input-row" data-fit key={row.id}><b>{row.id}</b><span>{row.event}</span><strong>{row.count}</strong></li>)}
      </ul>
    </div>
    <div className="data-excluded"><p className="label">Excluded from the report</p><ul className="plain-list">
      {batch.duplicates.map(({ row, first }) => <li key={row.id}><strong>{row.id} / Duplicate</strong><p>{row.event} already appears on {first.id}; the first valid row is kept.</p></li>)}
      {batch.quarantine.map(({ row, reason }) => <li key={row.id}><strong>{row.id} / Quarantine</strong><p>{reason}</p></li>)}
    </ul></div>
    <p className="small">Fixed demo dataset · not a traffic measurement</p>
    {transcript && createPortal(<TextTrace />, transcript)}
  </>;
}
