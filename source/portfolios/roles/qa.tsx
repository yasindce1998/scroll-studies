import { useState } from 'react';
import { Artboard, Caption, Options, ramp, usd } from './kit';

const variants = ['Buggy', 'Fixed'] as const;
type Variant = typeof variants[number];
const subtotal = 4000;
const initial = { coupon: true, total: subtotal - 1000 };
const remove = (variant: Variant) => ({ coupon: false, total: variant === 'Buggy' ? initial.total : subtotal });

export function Art() {
  return <Artboard>
    <g transform="rotate(-8 162 180)">
      <rect className="sheet" x="50" y="68" width="232" height="218"/>
      <text x="68" y="105">01 / OBSERVED</text>
      <text className="big" x="68" y="163">$30.00</text>
      <path className="hairline" d="M68 190h136m-136 17h112"/>
    </g>
    <g transform="rotate(8 333 224)">
      <rect className="sheet" x="227" y="153" width="209" height="180"/>
      <text x="247" y="185">02 / EXPECTED</text>
      <text className="big" x="247" y="240">$40.00</text>
      <path className="mark" d="m251 277 16 16 43-42"/>
    </g>
  </Artboard>;
}

function Checkout({ variant, removed, onRemove, stamp }: { variant: Variant; removed: boolean; onRemove?: () => void; stamp?: string }) {
  const state = removed ? remove(variant) : initial;
  return <div className="sheet-ui" data-fit><p className="label">{variant} checkout</p><p className="row"><span>Subtotal</span><b>$40.00</b></p>
    <div className="row" style={{ minHeight: 56 }}>{state.coupon ? <><span className="stamp">Coupon −$10</span>{onRemove ? <button onClick={onRemove}>Remove</button> : <span>Remove</span>}</> : <span>Coupon absent</span>}</div>
    <p className="row"><span>Total</span><strong data-qa-total={variant}>{usd(state.total)}</strong></p>
    {stamp && <p><b className={`stamp ${stamp === 'FAIL' ? 'warn' : ''}`}>{stamp}</b> <small>Expected $40.00</small></p>}
  </div>;
}

export function Scene({ p }: { p: number }) {
  const pointer = ramp(p, .20, .32);
  const fixedPointer = ramp(p, .73, .82);
  const title = p >= .82 ? 'Same assertion, now passing' : p >= .59 ? 'Replay against the fix' : p >= .43 ? 'The total is stale' : 'Remove the coupon';
  return <div className="plate"><div className="split">
    <div style={{ position: 'relative' }}><Checkout variant="Buggy" removed={p >= .32} stamp={p >= .43 ? 'FAIL' : undefined}/>{p >= .20 && p < .32 && <span style={{ position: 'absolute', right: `${10 + 25 * (1 - pointer)}%`, top: `${72 - 27 * pointer}%` }}>↖</span>}</div>
    <div style={{ position: 'relative', visibility: p >= .59 ? 'visible' : 'hidden' }}><Checkout variant="Fixed" removed={p >= .82} stamp={p >= .82 ? 'PASS' : undefined}/>{p >= .73 && p < .82 && <span style={{ position: 'absolute', right: `${10 + 25 * (1 - fixedPointer)}%`, top: `${72 - 27 * fixedPointer}%` }}>↖</span>}</div>
  </div><Caption label="Regression / Checkout" title={title}>A disappearing badge doesn’t prove the price changed. Check both.</Caption></div>;
}

export function Demo() {
  const [variant, setVariant] = useState<Variant>('Buggy');
  const [removed, setRemoved] = useState(false);
  const [report, setReport] = useState(false);
  function reset() { setReport(false); setRemoved(false); }
  const observed = remove(variant);
  return <>
    <Options label="Checkout version" values={variants} value={variant} onChange={next => { setVariant(next); reset(); }}/>
    <Checkout variant={variant} removed={removed} onRemove={() => setRemoved(true)}/>
    <div className="actions"><button onClick={() => { setRemoved(true); setReport(true); }}>Run check</button><button onClick={reset}>Reset</button></div>
    {report && <div role="status"><p>Badge assertion: {observed.coupon ? 'FAIL' : 'PASS'}</p><p>Total assertion: {observed.total === subtotal ? 'PASS' : 'FAIL'} · Observed {usd(observed.total)}</p></div>}
  </>;
}
