import { useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Options, ramp, usd } from './kit';

const products = [
  { name: 'Notebook', price: 3000, icon: 'notebook' },
  { name: 'Pen set', price: 1800, icon: 'pens' },
] as const;
const variants = ['Before', 'After'] as const;
const deliveries = ['Standard', 'Express'] as const;
type Delivery = typeof deliveries[number];
type Variant = typeof variants[number];
type Step = 'Cart' | 'Review';
type ProofKind = 'cart' | 'review' | 'wire' | 'polished';

const tax = 400;
const deliveryCost: Record<Delivery, number> = { Standard: 600, Express: 1200 };
const subtotal = products.reduce((sum, product) => sum + product.price, 0);
const totalFor = (delivery: Delivery) => subtotal + tax + deliveryCost[delivery];
const estimate = `${usd(totalFor('Standard'))}–${usd(totalFor('Express'))}`;

const proofTitles: Record<ProofKind, string> = {
  cart: 'Cart', review: 'Review', wire: 'Persistent summary', polished: 'Your cart',
};
const quote = '“I didn’t know the total until the last step.”';
const task = 'Find what you’ll pay before reviewing the order.';
const measures = 'Record the correct total and where it was first found.';

function Stationery({ icon }: { icon: typeof products[number]['icon'] }) {
  return <svg className="ux-icon" aria-hidden="true" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
    {icon === 'notebook' ? <>
      <path d="M13 8h23v30H15a4 4 0 0 1-4-4V12c0-2 1-4 2-4Zm2 0v25m-4 1c0-1.7 1.7-3 4-3h21M16 35h17" />
      <path d="M21 15h10v7H21zM23 18.5h6M9 14h4m-4 6h4m-4 6h4" />
    </> : <>
      <path d="m12 31 19-19 5 5-19 19-7 2 2-7Zm3-3 5 5m8-18 5 5m1-10 2-2 5 5-2 2M12 31l5 5" />
      <path d="m9 23-2-2 12-12 5 5-10 10-5 1v-2Zm8-12 5 5M8 19l4 4" />
    </>}
  </svg>;
}

function ProductRows() {
  return <ul className="ux-products" aria-label="Items in the stationery kit">
    {products.map(({ name, price, icon }) => <li key={name} data-fit>
      <Stationery icon={icon} /><span><strong>{name}</strong><small>Qty 1</small></span><span className="ux-price">{usd(price)}</span>
    </li>)}
  </ul>;
}

function Amounts({ kind, delivery, announce = false }: { kind: ProofKind; delivery?: Delivery; announce?: boolean }) {
  if (kind === 'wire') {
    return <div className="ux-amounts" data-fit>
      <div className="ux-wire-rules" aria-hidden="true"><i /><i /><i /></div>
      <p className="ux-total">Estimate placed here</p>
      <p className="ux-explainer">Delivery and tax in view.</p>
    </div>;
  }
  const cart = kind === 'cart';
  const selected = kind === 'review' ? 'Standard' : delivery;
  const amount = cart ? usd(subtotal) : selected ? usd(totalFor(selected)) : estimate;
  return <div className="ux-amounts" data-fit>
    {!cart && <dl className="ux-fees">
      <div><dt>Subtotal</dt><dd>{usd(subtotal)}</dd></div>
      <div><dt>Tax</dt><dd>{usd(tax)}</dd></div>
      <div><dt>{selected ? `${selected} shipping` : 'Shipping'}</dt><dd>{selected ? usd(deliveryCost[selected]) : `${usd(deliveryCost.Standard)}–${usd(deliveryCost.Express)}`}</dd></div>
    </dl>}
    <p className="ux-total" data-ux-total role={announce ? 'status' : undefined} aria-atomic={announce || undefined}>
      <span>{cart ? 'Subtotal' : selected ? 'Total' : 'Estimated total'}</span><strong>{amount}</strong>
    </p>
    {!cart && !selected && <p className="ux-explainer">Includes tax. Shipping is {usd(deliveryCost.Standard)} Standard or {usd(deliveryCost.Express)} Express.</p>}
    {kind === 'polished' && selected && <p className="ux-explainer">{selected} delivery selected. Shipping and tax are included.</p>}
  </div>;
}

const styles = `
  .ux-mount{position:relative;padding:clamp(.85rem,4vw,3rem);background:repeating-linear-gradient(0deg,transparent 0 23px,#a3413910 23px 24px),#ede2e5;display:grid;gap:.75rem}
  .ux-mount-top,.ux-mount-bottom{display:flex;flex-wrap:wrap;justify-content:space-between;gap:.35rem 1rem;align-items:center}
  .ux-mount-top b,.ux-mount-bottom b{color:var(--accent)}
  .ux-mount-bottom{padding-top:.55rem;border-top:1px solid #cbbdc7}
  .ux-hero-paper{position:relative;border:1px solid var(--ink);background:var(--paper);box-shadow:clamp(4px,1vw,9px) clamp(4px,1vw,9px) 0 #30233b1a;padding:clamp(.75rem,2.5vw,2rem);display:grid;gap:.55rem}
  .ux-hero-paper::before,.ux-hero-paper::after,.ux-mat::before,.ux-mat::after{content:'+';font:1rem/1 monospace;color:var(--accent);position:absolute}
  .ux-hero-paper::before,.ux-mat::before{top:3px;right:5px}.ux-hero-paper::after,.ux-mat::after{bottom:3px;left:5px}
  .ux-collection{font:500 clamp(1.35rem,3.5vw,2.6rem)/1 var(--display);letter-spacing:-.04em;overflow-wrap:break-word}
  .ux-hero-paper .ux-amounts{margin-top:.25rem}.ux-hero-paper .ux-fees{display:none}
  .ux-products{margin:0;padding:0;list-style:none;display:grid}
  .ux-products li{display:grid;grid-template-columns:2.25rem minmax(0,1fr) auto;align-items:center;gap:.55rem;min-height:3rem;padding:.25rem 0;border-bottom:1px solid #cbbdc7;font-size:.84rem}
  .ux-products li:first-child{border-top:1px solid #cbbdc7}.ux-products small{display:block;color:var(--muted);font-size:.68rem}
  .ux-icon{display:block;width:2.25rem;height:2.25rem;background:#eee5e9;color:var(--ink)}
  .ux-price,.ux-total strong,.ux-fees dd{font-variant-numeric:tabular-nums;white-space:nowrap}
  .ux-amounts{padding:.65rem .75rem;border:1px solid var(--accent);background:#f5e9e5;min-width:0}
  .ux-fees{display:grid;gap:.12rem;font-size:.73rem;margin-bottom:.45rem;padding-bottom:.45rem;border-bottom:1px solid #cbbdc7}
  .ux-fees>div{display:flex;justify-content:space-between;gap:.35rem;align-items:baseline}
  .ux-total{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:0 .6rem;font-size:.76rem;font-weight:700;color:var(--accent)}
  .ux-total strong{font-size:clamp(1.08rem,2vw,1.65rem);letter-spacing:-.04em}
  .ux-explainer{margin-top:.3rem;font-size:.72rem;line-height:1.35;color:var(--ink)}
  .ux-plate{grid-template-columns:minmax(0,58fr) minmax(0,42fr);gap:clamp(1rem,3.3vw,3rem)}
  .ux-mat{position:relative;padding:1rem;border:1px solid #cbbdc7;background:repeating-linear-gradient(90deg,transparent 0 23px,#a3413912 23px 24px),#eadde2;display:grid;gap:.55rem}
  .ux-proof-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(96px,27%);gap:clamp(.55rem,1.25vw,1rem);align-items:start;min-height:21.5rem}
  .ux-stack{display:grid;isolation:isolate}.ux-stack>div{grid-area:1/1;min-width:0}
  .ux-proof{display:grid;align-content:start;grid-template-rows:auto auto minmax(8.2rem,auto);gap:.6rem;background:var(--paper);border:1px solid var(--ink);padding:clamp(.7rem,1.5vw,1.25rem);min-width:0}
  .ux-proof-head{display:grid;align-content:start;gap:.16rem;min-height:3.6rem}
  .ux-proof-head h3,.ux-demo-heading{font-family:var(--display);font-size:clamp(1.25rem,2.4vw,2.2rem);font-weight:500;letter-spacing:-.045em;line-height:1.04}
  .ux-proof--wire{background:#faf5ee;border-style:dashed}.ux-proof--wire .ux-amounts{background:transparent;border-style:dashed;border-color:#7c6d7c}.ux-proof--wire .ux-total{color:var(--ink)}
  .ux-wire-rules{display:grid;gap:.4rem;margin-bottom:.45rem;padding:.25rem 0 .65rem;border-bottom:1px solid #cbbdc7}
  .ux-wire-rules i{height:.35rem;width:56%;background:#d8cbd6}.ux-wire-rules i:nth-child(2){width:41%}.ux-wire-rules i:nth-child(3){width:48%}
  .ux-side{position:relative;min-width:0;display:grid;gap:.55rem;font-size:.75rem;line-height:1.42}
  .ux-disclosure{margin-top:5.8rem;padding:.7rem;border:1px dashed #7c6d7c;background:#faf5ee}
  .ux-disclosure strong{display:block;padding-bottom:.4rem;margin-bottom:.4rem;border-bottom:1px solid #cbbdc7}
  .ux-selection{margin-top:9.25rem;color:var(--accent)}
  .ux-leader{width:100%;height:1.4rem;display:block;overflow:visible}
  .ux-notes{display:grid;gap:clamp(.65rem,2vh,1.4rem)}
  .ux-note-index{display:flex;gap:.45rem;border-bottom:1px solid #cbbdc7;padding-bottom:.7rem;list-style:none;margin:0;padding-left:0}
  .ux-note-index li{padding:.22rem .4rem;border:1px solid #cbbdc7}
  .ux-note-index .ux-active{background:var(--accent);border-color:var(--accent);color:var(--paper)}
  .ux-note-text{min-height:13.5rem;display:grid;align-content:start;gap:.7rem}
  .ux-note-text h3{font:500 clamp(1.5rem,3vw,3rem)/1.04 var(--display);letter-spacing:-.04em;text-decoration:underline;text-decoration-color:#a3413970;text-decoration-thickness:1px;text-underline-offset:.18em}
  .ux-note-text .ux-quote{border-left:2px solid var(--accent);padding-left:.65rem}
  .ux-demo-checkout{border:1px solid #cbbdc7;padding:clamp(.7rem,2.15vw,1.55rem);min-width:0;gap:.85rem!important}
  .ux-demo-checkout .ux-demo-heading{font-size:clamp(1.5rem,2.8vw,2.35rem)}
  .ux-demo-checkout .options label{min-height:38px}
  .ux-delivery-rate{font-size:.78rem;color:var(--muted)}
  .ux-static{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,265px),1fr));gap:1.25rem;margin-top:2rem}
  .ux-static>div{display:grid;gap:.5rem;align-content:start;min-width:0}
  .ux-static .ux-disclosure{margin:0}
  .ux-transcript-detail{display:none;margin-top:1.5rem;max-width:65ch}
  @media(min-width:960px) and (min-height:680px) and (prefers-reduced-motion:no-preference){.ux-static{display:none}.ux-transcript-detail{display:block}}
`;

export function Art() {
  return <div className="ux-mount">
    <style>{styles}</style>
    <div className="ux-mount-top label"><span><b>01</b> Checkout concept</span><span>Study / 03 proofs</span></div>
    <div className="ux-hero-paper">
      <p className="label">Order proof / two items</p>
      <p className="ux-collection">The stationery kit</p>
      <ProductRows />
      <Amounts kind="polished" />
    </div>
    <p className="ux-mount-bottom label"><span>01 / Where the total appears</span><b>Cost summary ↑</b></p>
  </div>;
}

function Proof({ kind, delivery }: { kind: ProofKind; delivery?: Delivery }) {
  return <div className={`ux-proof ux-proof--${kind}`} data-ux-proof={kind}>
    <header className="ux-proof-head">
      <p className="label">{kind === 'wire' ? 'Layout study / A' : kind === 'polished' ? 'Revised / 01 of 02' : `Original / 0${kind === 'cart' ? 1 : 2} of 02`}</p>
      <h3>{proofTitles[kind]}</h3>
    </header>
    <ProductRows />
    <Amounts kind={kind} delivery={delivery} />
  </div>;
}

function Disclosure() {
  return <div className="ux-disclosure" data-ux-disclosure>
    <p className="label">Option B</p><strong>Cost disclosure +</strong><p>Smaller footprint; one more action to reveal the total.</p>
  </div>;
}

const notes = [
  { title: 'The total arrives late.', text: 'The original cart shows a subtotal. Tax and shipping only appear on Review.' },
  { title: 'Keep the summary in view.', text: 'Hypothesis: a persistent summary is easier to notice. It takes more space than a disclosure, which adds an action.' },
  { title: 'Show a range before a choice.', text: 'The finished cart keeps the summary in the same position. The range accounts for the two delivery rates.' },
  { title: 'Explain shipping at the total.', text: 'Selecting Standard replaces the range with an exact total. Shipping is itemized directly above the amount.' },
  { title: 'Check where people find it.', text: measures },
];

export function Scene({ p }: { p: number }) {
  const act = p >= .90 ? 4 : p >= .77 ? 3 : p >= .48 ? 2 : p >= .21 ? 1 : 0;
  const review = ramp(p, .12, .20);
  const finish = ramp(p, .48, .58);
  const leader = ramp(p, .53, .72);
  return <div className="plate ux-plate">
    <div className="ux-mat">
      <div className="ux-mount-top label"><span>Checkout / mounted proof</span><span>01 · 02 · 03</span></div>
      <div className="ux-proof-grid">
        <div className="ux-stack">
          {act === 0 ? <>
            <div aria-hidden={review >= .5} style={{ visibility: review === 1 ? 'hidden' : 'visible' }}><Proof kind="cart" /></div>
            {review > 0 && <div aria-hidden={review < .5} style={{ opacity: review, transform: `translateX(${16 * (1 - review)}px)` }}><Proof kind="review" /></div>}
          </> : <>
            {finish < 1 && <div aria-hidden={finish >= .5} style={{ opacity: 1 - finish }}><Proof kind="wire" /></div>}
            {act >= 2 && <div aria-hidden={finish < .5} style={{ opacity: finish, visibility: finish === 0 ? 'hidden' : 'visible' }}><Proof kind="polished" delivery={act >= 3 ? 'Standard' : undefined} /></div>}
          </>}
        </div>
        <div className="ux-side">
          {act === 1 && <Disclosure />}
          {act >= 2 && <div className="ux-selection" style={{ opacity: leader }}>
            <svg className="ux-leader" aria-hidden="true" viewBox="0 0 100 24" preserveAspectRatio="none"><path d="M0 21h40L61 3h39" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - leader} fill="none" stroke="currentColor"/><circle cx="2" cy="21" r="2" fill="currentColor"/></svg>
            <p className="label">{act >= 3 ? 'Shipping, explained' : 'Same summary position'}</p>
          </div>}
        </div>
      </div>
      <p className="ux-mount-bottom label"><span>Registration / aligned rows</span><b>Stationery studies</b></p>
    </div>
    <aside className="ux-notes">
      <p className="label">Margin notes / design decisions</p>
      <ol className="ux-note-index label">{notes.map((note, i) => <li key={note.title} className={i === act ? 'ux-active' : undefined}>0{i + 1}</li>)}</ol>
      <div className="ux-note-text">
        <h3>{notes[act].title}</h3><p>{notes[act].text}</p>
        {act === 0 && review > 0 && <p className="ux-quote" style={{ opacity: review }}>{quote} <span className="small">Illustrative quote</span></p>}
        {act === 4 && <p className="ux-quote" data-ux-task><strong>Proposed task:</strong> {task}</p>}
      </div>
    </aside>
  </div>;
}

function StaticProofs() {
  return <div className="ux-static" aria-label="Checkout proof sheets">
    <div><p className="label">Original / 01</p><Proof kind="cart" /><p>{notes[0].text}</p></div>
    <div><p className="label">Original / 02</p><Proof kind="review" /><p>{quote} <span className="small">Illustrative quote</span></p></div>
    <div><p className="label">Wireframe / 02</p><Proof kind="wire" /><Disclosure /><p>{notes[1].text}</p></div>
    <div><p className="label">Polished / 03</p><Proof kind="polished" /><p>{notes[2].text}</p></div>
    <div><p className="label">Delivery selected</p><Proof kind="polished" delivery="Standard" /><p><strong>Proposed task:</strong> {task} {measures}</p></div>
  </div>;
}

export function Demo() {
  const [variant, setVariant] = useState<Variant>('Before');
  const [step, setStep] = useState<Step>('Cart');
  const [delivery, setDelivery] = useState<Delivery>();
  const [transcript, setTranscript] = useState<HTMLElement | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const focusStep = useRef(false);
  const radioGroup = useId();

  useLayoutEffect(() => { setTranscript(document.getElementById('story-notes')); }, []);
  useLayoutEffect(() => {
    if (focusStep.current) {
      heading.current?.focus();
      focusStep.current = false;
    }
  }, [step]);

  function goTo(next: Step) {
    focusStep.current = true;
    setStep(next);
  }

  return <>
    <Options label="Checkout version" values={variants} value={variant} onChange={setVariant} />
    {variant === 'Before' ? <div className="ux-demo-checkout">
      <p className="label">Before / Step {step === 'Cart' ? '01' : '02'} of 02</p>
      <h3 className="ux-demo-heading" ref={heading} tabIndex={-1}>{step}</h3>
      <ProductRows />
      <Amounts kind={step === 'Cart' ? 'cart' : 'review'} />
      <div className="actions">{step === 'Cart' ? <button className="primary" onClick={() => goTo('Review')}>Next</button> : <button onClick={() => goTo('Cart')}>Back</button>}</div>
    </div> : <div className="ux-demo-checkout">
      <p className="label">After / Revised cart</p>
      <h3 className="ux-demo-heading">Your cart</h3>
      <ProductRows />
      <Amounts kind="polished" delivery={delivery} announce />
      <fieldset className="options"><legend>Delivery option</legend>{deliveries.map(option => <label key={option}>
        <input type="radio" name={radioGroup} value={option} checked={delivery === option} onChange={() => setDelivery(option)} />
        {option} <span className="ux-delivery-rate">{usd(deliveryCost[option])}</span>
      </label>)}</fieldset>
    </div>}
    <p className="small">Concept prototype · fixed tax for the demo address · no orders placed</p>
    {transcript && createPortal(<>
      <StaticProofs />
      <p className="ux-transcript-detail"><strong>Proposed task:</strong> {task} {measures} With Standard delivery selected, the cart shows {usd(totalFor('Standard'))}, including tax and shipping.</p>
    </>, transcript)}
  </>;
}
