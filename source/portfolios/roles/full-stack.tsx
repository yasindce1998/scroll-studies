import { useEffect, useId, useState, type CSSProperties } from 'react';
import { Artboard, Caption, ramp } from './kit';

const slot = { id: 'SLOT-1000', time: '10:00 UTC' } as const;
const amber = '#95530E';
const conflictMessage = 'This time was just booked. Refresh to see availability.';

export function Art() {
  return <Artboard>
    <rect className="sheet" x="42" y="49" width="396" height="284"/>
    <path className="hairline" d="M42 94h396M42 126h396M42 204h396M42 282h396M122 94v188m79-188v188m78-188v188m79-188v188"/>
    <text x="61" y="78">SHARED CALENDAR</text>
    <text x="416" y="78" textAnchor="end">UTC</text>
    <g textAnchor="middle">
      <text x="82" y="116">MON</text><text x="160" y="116">TUE</text><text x="240" y="116">WED</text>
      <text x="318" y="116">THU</text><text x="397" y="116">FRI</text>
    </g>
    <rect x="95" y="151" width="312" height="128" fill="var(--ink)" opacity=".17"/>
    <rect className="fill" x="84" y="140" width="312" height="128"/>
    <text className="reverse" x="105" y="171">WORKSHOP / {slot.id}</text>
    <text className="reverse big" x="105" y="222">{slot.time}</text>
    <circle cx="108" cy="245" r="4" fill="var(--paper)"/>
    <text className="reverse" x="122" y="250">OPEN · 01 SEAT</text>
    <path className="mark" d="M67 300h16m-8 8v-16"/>
    <text x="94" y="307">TWO READS / ONE WRITE</text>
    <path d="M277 348h125l18-16" stroke={amber} strokeWidth="2" strokeDasharray="5 4" fill="none"/>
    <circle cx="422" cy="331" r="4" fill={amber}/>
  </Artboard>;
}

const traceSteps = [
  { at: 0, api: '200 · Separate reads', title: 'Two clients read the same slot', detail: 'Each calendar holds its own GET result. “Open” is a snapshot, not a reservation.' },
  { at: .22, api: 'POST · Browser A', title: 'A requests the slot', detail: 'The UI marks A pending. The API validates the slot ID before attempting an insert.' },
  { at: .44, api: 'Insert committed', title: 'One row commits', detail: 'The atomic insert satisfies the unique slot constraint. The response is still on its way back.' },
  { at: .52, api: '201 · Created', title: 'A receives 201', detail: 'A shows Confirmed only after the API acknowledges its booking. B still shows its earlier read.' },
  { at: .63, api: 'POST · Browser B', title: 'B books from an older view', detail: 'B submits the same slot ID. The server asks SQLite to insert; the old read cannot authorize a second write.' },
  { at: .73, api: '409 · Conflict', title: 'B receives 409', detail: conflictMessage },
  { at: .86, api: '200 · Refetched', title: 'B checks again', detail: 'A fresh GET says Booked. One row remains, and B never receives a confirmation.' },
];

function TracePacket({ p }: { p: number }) {
  const writeA = p >= .22 && p < .44;
  const replyA = p >= .44 && p < .52;
  const writeB = p >= .63 && p < .73;
  const lineA = 'M30 45H642';
  const lineB = 'M30 76H642';

  return <svg className="diagram" viewBox="0 0 672 108" role="presentation">
    <defs>
      <marker id="booking-arrow-a" viewBox="0 0 10 10" markerWidth="5" markerHeight="5" refX="5" refY="5" orient="auto-start-reverse">
        <path className="fill" d="M0 0 10 5 0 10Z"/>
      </marker>
      <marker id="booking-arrow-b" viewBox="0 0 10 10" markerWidth="5" markerHeight="5" refX="5" refY="5" orient="auto-start-reverse">
        <path fill={amber} d="M0 0 10 5 0 10Z"/>
      </marker>
    </defs>
    <text x="17" y="20">01 CLIENT</text><text x="336" y="20" textAnchor="middle">02 API</text>
    <text x="654" y="20" textAnchor="end">03 DATABASE</text>
    <path className="hairline" strokeDasharray="2 4" d="M30 28V88m306-60v60m306-60v60"/>
    <path className="hairline" d={lineA}/><path className="hairline" d={lineB}/>
    {p >= .22 && <path className="series" d={p < .44 ? lineA : 'M642 45H30'} markerEnd={p < .44 ? undefined : 'url(#booking-arrow-a)'}/>}
    {p >= .63 && <path d={p < .73 ? lineB : 'M642 76H30'} fill="none" stroke={amber} strokeWidth="3" strokeDasharray="7 6" markerEnd={p < .73 ? undefined : 'url(#booking-arrow-b)'}/>}
    <text x="48" y="41">A</text><text x="48" y="72">B</text>
    {[30, 336, 642].map(x => <g key={x}><circle className="sheet" cx={x} cy="45" r="4"/><circle className="sheet" cx={x} cy="76" r="4"/></g>)}
    {writeA && <rect className="fill" x={24 + 612 * ramp(p, .22, .44)} y="39" width="12" height="12"/>}
    {replyA && <rect className="fill" x={636 - 612 * ramp(p, .44, .52)} y="39" width="12" height="12"/>}
    {writeB && <rect fill={amber} x={24 + 612 * ramp(p, .63, .73)} y="70" width="12" height="12"/>}
    {p >= .73 && <path d="m637 71 10 10m0-10-10 10" fill="none" stroke={amber} strokeWidth="2"/>}
    <text x="17" y="103">PACKET TRACE</text><text x="654" y="103" textAnchor="end">SLOT-1000</text>
  </svg>;
}

export function Scene({ p }: { p: number }) {
  const nextIndex = traceSteps.findIndex(({ at }) => p < at);
  const index = nextIndex === -1 ? traceSteps.length - 1 : nextIndex - 1;
  const step = traceSteps[index];
  const a = p >= .52 ? 'Confirmed' : p >= .22 ? 'Pending' : 'Open';
  const b = p >= .86 ? 'Booked' : p >= .73 ? 'Conflict' : p >= .63 ? 'Pending' : 'Open';
  const committed = p >= .44;
  return <div className="plate" style={{ '--signal': amber } as CSSProperties}>
    <div className="sheet-ui" style={{ gap: '1rem' }} data-fit>
      <div className="row"><span className="label">Workshop / Booking trace</span><b>{slot.time}</b></div>
      <div className="split" style={{ gridTemplateColumns: 'repeat(2,minmax(0,1fr))' }}>
        <div className="sheet-ui" data-fit>
          <p className="label">01 / Calendar UI</p>
          <div className="row"><span>Browser A</span><b className="stamp" data-trace-a>{a}</b></div>
          <div className="row"><span>Browser B</span><b className={`stamp${b === 'Conflict' ? ' warn' : ''}`} data-trace-b>{b}</b></div>
        </div>
        <div className="sheet-ui" data-fit>
          <p className="label">02 / API + SQLite</p>
          <div className="row"><span>HTTP</span><b className={p >= .73 && p < .86 ? 'stamp warn' : 'stamp'} data-trace-api>{step.api}</b></div>
          <div className="row"><span>Database</span><b className="stamp" data-trace-db>{committed ? '1 committed row' : '0 rows'}</b></div>
        </div>
      </div>
      <TracePacket p={p}/>
    </div>
    <Caption label={`Fixed replay / Frame ${String(index + 1).padStart(2, '0')}`} title={step.title}>{step.detail}</Caption>
  </div>;
}

type SlotStatus = 'Loading' | 'Open' | 'Pending' | 'Booked' | 'Conflict' | 'Unavailable' | 'Confirmed';

async function readAvailability(signal?: AbortSignal): Promise<'Open' | 'Booked'> {
  const response = await fetch('/api/slots', { signal, cache: 'no-store' });
  if (!response.ok) throw new Error('Availability request failed.');
  const data = await response.json();
  const current = data.slots?.find((entry: { id: string }) => entry.id === slot.id);
  if (typeof current?.available !== 'boolean') throw new Error('Missing availability.');
  return current.available ? 'Open' : 'Booked';
}

function BrowserPanel({ name }: { name: string }) {
  const headingId = useId();
  const statusId = useId();
  const [status, setStatus] = useState<SlotStatus>('Loading');
  useEffect(() => {
    const controller = new AbortController();
    readAvailability(controller.signal).then(setStatus).catch(() => {
      if (!controller.signal.aborted) setStatus('Unavailable');
    });
    return () => controller.abort();
  }, []);

  async function book() {
    setStatus('Pending');
    try {
      const response = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slotId: slot.id }),
      });
      if (response.status === 409) {
        setStatus('Conflict');
        return;
      }
      if (response.status !== 201) throw new Error('Booking was not confirmed.');
      const data = await response.json();
      if (typeof data.bookingId !== 'string' || !data.bookingId) throw new Error('Missing booking ID.');
      setStatus('Confirmed');
    } catch {
      setStatus('Unavailable');
    }
  }

  async function refresh() {
    setStatus('Loading');
    try {
      setStatus(await readAvailability());
    } catch {
      setStatus('Unavailable');
    }
  }

  const canBook = status === 'Open';
  const needsRefresh = status === 'Conflict' || status === 'Unavailable';
  return <section className="sheet-ui" aria-labelledby={headingId} data-fit>
    <h3 id={headingId}>{name}</h3>
    <div className="row" data-booking-calendar data-fit><strong>{slot.time}</strong><span className="small">{slot.id}</span></div>
    <div role="status" aria-labelledby={statusId} style={{ '--signal': amber } as CSSProperties} data-fit>
      <p><span id={statusId} className="label">{name} status</span>{' '}
        <strong className={`stamp${needsRefresh ? ' warn' : ''}`} data-booking-status>{status}</strong></p>
      {status === 'Conflict' && <p data-booking-error>{conflictMessage}</p>}
      {status === 'Unavailable' && <p data-booking-error>Couldn’t verify the booking status. Refresh availability to check the slot.</p>}
    </div>
    {(canBook || needsRefresh || status === 'Pending' || status === 'Loading') &&
      <button className={canBook ? 'primary' : undefined} type="button" aria-disabled={!canBook && !needsRefresh}
        onClick={() => { if (canBook) void book(); else if (needsRefresh) void refresh(); }}>
        {canBook ? `Book ${slot.time}` : status === 'Pending' ? 'Booking…' : status === 'Loading' ? 'Checking availability…' : 'Refresh availability'}
      </button>}
    {canBook && <button type="button" onClick={refresh}>Refresh availability</button>}
  </section>;
}

export function Demo() {
  return <>
    <p className="label">Portfolio demo / One workshop seat</p>
    <div className="split" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,15rem),1fr))' }}>
      <BrowserPanel name="Browser A"/>
      <BrowserPanel name="Browser B"/>
    </div>
  </>;
}
