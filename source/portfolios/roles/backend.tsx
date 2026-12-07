import { useState } from 'react';
import { Artboard, Caption, Stats, ramp } from './kit';

type State = { order: { id: string; key: string; quantity: number } | null; outbox: string | null; processed: string[]; outcome: string };
const empty: State = { order: null, outbox: null, processed: [], outcome: 'Ready' };
type Action = 'same' | 'changed' | 'deliver';
function reduce(state: State, action: Action): State {
  if (action === 'deliver') {
    if (!state.outbox) return state;
    if (state.processed.includes(state.outbox)) return { ...state, outcome: 'Duplicate EVT-1042 suppressed' };
    return { ...state, processed: [...state.processed, state.outbox], outcome: 'Confirmation recorded' };
  }
  const quantity = action === 'same' ? 1 : 2;
  if (!state.order) return { ...state, order: { id: 'ORD-1042', key: 'DEMO-7', quantity }, outbox: 'EVT-1042', outcome: 'Committed ORD-1042' };
  return { ...state, outcome: quantity === state.order.quantity ? `Returned ${state.order.id}` : 'Conflict · same key, different payload' };
}
const committed = reduce(empty, 'same');
const delivered = reduce(committed, 'deliver');
const counters = (state: State) => [['Orders', Number(!!state.order)], ['Outbox records', Number(!!state.outbox)], ['Confirmations', state.processed.length]] as const;

export function Art() {
  return <Artboard><path className="hairline" d="M44 99h392m-392 55h392m-392 55h392m-392 55h392m-392 55h392"/>
    <g transform="rotate(-9 240 195)"><rect className="sheet" x="82" y="96" width="316" height="198"/><path className="hairline" strokeDasharray="3 4" d="M329 96v198"/><text x="108" y="134">ORDER / NOTEBOOK × 1</text><text className="big" x="108" y="198">ORD-1042</text><text x="108" y="249">KEY / DEMO-7</text><path className="mark" d="M344 245h36m-36 7h33m-33 7h33"/></g>
  </Artboard>;
}
export function Scene({ p }: { p: number }) {
  const state = p < .44 ? empty : p < .74 ? committed : p < .86 ? reduce(committed, 'same') : p < .91 ? delivered : reduce(delivered, 'deliver');
  const x = p < .44 ? 65 + 310 * ramp(p, 0, .44) : p < .59 ? 375 : p < .74 ? 375 - 310 * ramp(p, .59, .74) : p < .80 ? 65 : 375 + 157 * ramp(p, .80, .86);
  const y = p >= .80 ? 187 : p >= .59 && p < .74 ? 229 : 152;
  return <div className="plate"><svg className="diagram" viewBox="0 0 600 315"><path className="hairline" d="M65 152h470M65 102v158m154-158v158m156-158v158m157-158v158"/>
    {['Client', 'API', 'Database', 'Worker'].map((label, i) => <text textAnchor="middle" x={65 + i * 156} y="75" key={label}>{label}</text>)}
    <path className="mark" d="M65 152h310" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - ramp(p, 0, .44)}/>
    {p >= .44 && <><path className="mark" d="M375 229H65m9-7-9 7 9 7" strokeDasharray="5 7"/><text x="70" y="254">{p < .59 ? 'Response lost' : 'Same key · DEMO-7'}</text></>}
    {p >= .80 && <path className="mark" d="M375 187h157m-9-7 9 7-9 7"/>}
    <rect className="sheet" x={x - 20} y={y - 13} width="40" height="26"/><path className="mark" d={`M${x - 10} ${y}h20`}/></svg>
    <Caption label={p >= .74 ? 'Receipt / ORD-1042' : 'Transaction / Note'} title={p < .44 ? p < .20 ? 'Validate the ticket' : 'Transaction pending' : p < .59 ? 'Response lost' : state.outcome}>
      <div data-counts>{counters(state).map(([, value]) => value).join(' / ')}</div><Stats values={counters(state)}/>{p >= .86 && <b className="stamp">1 ORDER / 1 CONFIRMATION</b>}
    </Caption></div>;
}
export function Demo() {
  const [state, setState] = useState(delivered);
  const [log, setLog] = useState<string[]>([]);
  function apply(action: Action) { const next = reduce(state, action); setState(next); setLog([...log, next.outcome]); }
  return <><Stats values={counters(state)}/><div className="actions"><button onClick={() => apply('same')}>Retry same order</button><button onClick={() => apply('changed')}>Retry changed order</button><button onClick={() => apply('deliver')}>Redeliver event</button></div>
    <p role="status">{state.outcome}</p>{log.length > 0 && <ol>{log.map((line, i) => <li key={i}>{line}</li>)}</ol>}
    <p className="small">The outbox avoids a separate database-and-publish write. Delivery can repeat. Key retention, concurrency and external side effects are outside this simulation.</p>
  </>;
}
