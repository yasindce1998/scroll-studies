import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Artboard, Caption, ramp } from './kit';

const noteId = 'N-01';
const original = 'North trail';
const edited = 'North trail — bridge closed';
const connectionModes = ['Online', 'Offline'] as const;
type Connection = typeof connectionModes[number];

type Notebook = {
  connection: Connection;
  local: string;
  pending: { id: string; text: string; failNext: boolean } | null;
  remote: { text: string; revision: number; lastAppliedId: string | null };
};

const initial: Notebook = {
  connection: 'Online',
  local: original,
  pending: null,
  remote: { text: original, revision: 1, lastAppliedId: null },
};

const contours = [
  'M-20 132C45 106 85 110 124 149S191 166 206 117 279 68 331 94 403 104 500 28',
  'M-20 152C43 131 81 130 117 169S200 188 224 131 279 93 325 112 409 132 500 59',
  'M-20 174C35 153 78 153 109 188S208 213 242 155 284 120 325 131 418 151 500 84',
  'M-20 201C28 173 69 177 103 209S215 240 254 178 286 149 324 152 420 176 500 114',
  'M-20 228C30 199 62 198 99 231S218 263 266 202 290 176 328 177 423 200 500 149',
  'M-20 256C22 228 53 221 93 255S214 288 273 229 298 202 334 205 429 219 500 182',
  'M-20 283C20 254 52 249 89 277S212 311 282 254 306 226 345 234 434 242 500 212',
  'M-20 312C17 277 49 277 86 301S202 342 289 281 319 255 355 263 442 268 500 244',
  'M-20 347C13 309 52 304 83 325S192 372 297 309 330 283 369 292 447 303 500 274',
  'M-20 376C12 342 52 331 80 349S182 397 303 336 345 313 381 320 456 334 500 304',
];

function Contours() {
  return <g fill="none" stroke="currentColor" strokeWidth="1">{contours.map(d => <path key={d} d={d} />)}</g>;
}

const receiptShape = 'M259 93h146v182l-9-6-9 6-9-6-9 6-9-6-9 6-9-6-9 6-9-6-9 6-9-6-9 6-9-6-9 6-9-6-11 6z';

export function Art() {
  return <Artboard>
    <defs><clipPath id="trail-screen"><rect x="111" y="57" width="136" height="254" rx="15" /></clipPath></defs>
    <g color="#8F9D78" opacity=".58"><Contours /></g>
    <path d="M26 269c57-11 58 50 125 52s94-54 149-42 94 43 155-13" fill="none" stroke="#884811" strokeWidth="1.4" strokeDasharray="3 5" />
    <g fill="none" stroke="#203830"><circle cx="431" cy="70" r="15" /><path d="m431 57 4 15-4-3-4 3z" fill="#203830"/><circle cx="443" cy="274" r="4" fill="#F4EBD8" /></g>
    <text x="425" y="47" style={{ fontSize: 9 }}>N</text>
    <rect x="100" y="50" width="159" height="279" rx="28" fill="#203830" opacity=".17" />
    <rect x="96" y="43" width="159" height="279" rx="28" fill="#203830" />
    <rect x="101" y="48" width="149" height="269" rx="23" fill="none" stroke="#597064" />
    <rect x="111" y="57" width="136" height="254" rx="15" fill="#C5D4B1" />
    <g clipPath="url(#trail-screen)">
      <g transform="translate(108 170) scale(.42)" color="#85966F"><Contours /></g>
      <path d="M124 276c30-2 15-36 43-38s43 22 66-7" fill="none" stroke="#884811" strokeWidth="1.5" strokeDasharray="3 4" />
      <circle cx="167" cy="238" r="4" fill="#F4EBD8" stroke="#884811" />
      <path d="M128 112h102v100H128z" fill="#F4EBD8" stroke="#203830" />
      <path d="M128 135h102m-102 57h102" stroke="#203830" strokeOpacity=".3" />
      <text x="136" y="127" style={{ fontSize: 8 }}>N-01 / FIELD NOTE</text>
      <text x="136" y="157" style={{ font: '700 16px Georgia, serif', letterSpacing: '-.01em' }}>North trail</text>
      <text x="136" y="175" style={{ font: 'italic 12px Georgia, serif', letterSpacing: 0 }}>Bridge closed</text>
      <text x="136" y="204" style={{ fontSize: 8 }}>DEVICE COPY</text>
    </g>
    <rect x="157" y="62" width="44" height="7" rx="3.5" fill="#203830" />
    <path d="M192 81h38m-9 7h9" stroke="#203830" />
    <text x="122" y="87" style={{ fontSize: 8 }}>OFFLINE</text>
    <path d="M157 302h44" stroke="#203830" strokeWidth="2" strokeLinecap="round" />
    <g transform="rotate(5 331 180)">
      <path d={receiptShape} transform="translate(4 6)" fill="#203830" opacity=".15" />
      <path d={receiptShape} fill="#F4EBD8" stroke="#203830" />
      <path d="M260 124h144v-30H260z" fill="#203830" />
      <text x="274" y="113" className="reverse" style={{ fontSize: 9 }}>STORAGE RECEIPT</text>
      <text x="274" y="144" style={{ fontSize: 9 }}>01 / THIS DEVICE</text>
      <rect x="275" y="151" width="84" height="22" fill="#C5D4B1" stroke="#203830" />
      <text x="284" y="166" style={{ fontSize: 9 }}>SAVED  ✓</text>
      <path d="M273 187h118" stroke="#203830" strokeDasharray="2 3" />
      <text x="274" y="206" style={{ fontSize: 9 }}>02 / DEMO SERVER</text>
      <rect x="275" y="213" width="105" height="22" fill="none" stroke="#884811" />
      <text x="284" y="228" style={{ fontSize: 9, fill: '#884811' }}>REV. 01 / OLD</text>
      <text x="274" y="255" style={{ fontSize: 8 }}>QUEUE 01 / NOTE N-01</text>
    </g>
    <path d="M61 349h59m-59-4v8m29-8v8m30-8v8" stroke="#203830" />
    <text x="131" y="353" style={{ fontSize: 8 }}>TRAIL NOTEBOOK / WEB PROTOTYPE</text>
  </Artboard>;
}

const trace = [
  { at: 0, title: 'Both copies agree.', text: 'Device and demo server hold the same note. There’s nothing waiting to upload.', signal: 'Online', preview: original, local: original, remote: original, revision: 1, pending: 0, stamp: 'Up to date' },
  { at: .19, title: 'The signal drops.', text: 'The new text exists only in the editor. Closing the page now would lose the draft.', signal: 'Offline', preview: edited, local: original, remote: original, revision: 1, pending: 0, stamp: 'Unsaved draft' },
  { at: .42, title: 'The edit is saved here.', text: 'One IndexedDB transaction writes the note and queues the edit. The server still holds revision 1.', signal: 'Offline', preview: edited, local: edited, remote: original, revision: 1, pending: 1, stamp: 'Saved on device' },
  { at: .66, title: 'Back online. Still pending.', text: 'The first simulated upload fails before the server writes. The local copy and its operation ID stay intact.', signal: 'Online', preview: edited, local: edited, remote: original, revision: 1, pending: 1, stamp: 'Upload failed' },
  { at: .84, title: 'The retry is acknowledged.', text: 'The same operation ID is acknowledged at revision 2. Only then does the device clear the pending edit.', signal: 'Online', preview: edited, local: edited, remote: edited, revision: 2, pending: 0, stamp: 'Synced' },
] as const;

type Frame = typeof trace[number];

function Phone({ frame, index }: { frame: Frame; index: number }) {
  return <div className="trail-phone">
    <svg className="trail-topo" viewBox="0 98 480 282" preserveAspectRatio="none" aria-hidden="true"><Contours /><path d="M17 277c173 5 154-102 252-92s72 92 195 28" fill="none" stroke="#884811" strokeDasharray="6 8" strokeWidth="3" /><circle cx="269" cy="185" r="6" fill="#F4EBD8" stroke="#884811" strokeWidth="2" /></svg>
    <div className="trail-screen-head label"><span>Trail notebook</span><b>{frame.signal}</b></div>
    <div className="trail-paper">
      <p className="label">{noteId} / Field note</p>
      <p className="trail-preview" data-trail-preview>{frame.preview}</p>
      <p className="small">{index === 1 ? 'Draft · not saved' : 'On-device notebook'}</p>
    </div>
    <p className="trail-plate-number label">Field log / 0{index + 1}</p>
  </div>;
}

export function Scene({ p }: { p: number }) {
  let index = 0;
  while (index + 1 < trace.length && p >= trace[index + 1].at) index++;
  const frame = trace[index];
  const stampSettle = index === 0 ? 1 : ramp(p, frame.at, frame.at + .04);
  return <div className="plate trail-scene">
    <div className="trail-spread">
      <Phone frame={frame} index={index} />
      <div className="trail-receipt">
        <p className="trail-receipt-head label">{noteId} / Storage receipt</p>
        <div className="trail-receipt-body">
          <p className="label">01 / This device</p><p data-trail-local>{frame.local}</p>
          <p className="label">02 / Demo server</p><p data-trail-remote>{frame.remote} · rev. {frame.revision}</p>
          <p className="trail-queue label" data-trail-pending>{frame.pending} pending</p>
          <p className={`stamp trail-stamp ${index === 3 ? 'warn' : ''}`} data-trail-stamp style={{ transform: `rotate(${(1 - stampSettle) * -8}deg)`, opacity: .7 + .3 * stampSettle }}>{frame.stamp}</p>
        </div>
      </div>
    </div>
    <Caption label={`Notebook trace / 0${index + 1} of 05`} title={frame.title}><p>{frame.text}</p></Caption>
  </div>;
}

function PhoneTrace({ target }: { target: HTMLElement | null }) {
  if (!target) return null;
  return createPortal(<ol className="trail-fallback">{trace.map((frame, index) => <li key={frame.at}>
    <Phone frame={frame} index={index} />
    <div><strong>{frame.title}</strong><p>{frame.text}</p><p className="small">This device: {frame.local}<br />Demo server: {frame.remote} · rev. {frame.revision}<br />{frame.pending} pending</p></div>
  </li>)}</ol>, target);
}

function openNotebook() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('offline-first-notebook', 1);
    request.onupgradeneeded = () => { request.result.createObjectStore('notes'); };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

// A single record makes the local text, queue replacement, and connection setting atomic.
async function commit(update: (current: Notebook) => Notebook = current => current): Promise<Notebook> {
  const db = await openNotebook();
  try {
    return await new Promise<Notebook>((resolve, reject) => {
      const transaction = db.transaction('notes', 'readwrite');
      const notes = transaction.objectStore('notes');
      const read = notes.get(noteId);
      let next: Notebook;
      let updateError: unknown;
      read.onsuccess = () => {
        try {
          const current: Notebook = read.result ?? initial;
          next = update(current);
          if (next !== read.result) notes.put(next, noteId);
        } catch (error) {
          updateError = error;
          transaction.abort();
        }
      };
      transaction.oncomplete = () => resolve(next);
      transaction.onabort = () => reject(updateError ?? transaction.error ?? new Error('Notebook transaction aborted'));
    });
  } finally {
    db.close();
  }
}

async function upload(pending: NonNullable<Notebook['pending']>) {
  const result: { outcome: 'changed' | 'offline' | 'failed' | 'acknowledged' } = { outcome: 'changed' };
  const snapshot = await commit(current => {
    if (current.connection === 'Offline') { result.outcome = 'offline'; return current; }
    if (current.pending?.id !== pending.id) return current;
    if (current.remote.lastAppliedId === pending.id) { result.outcome = 'acknowledged'; return current; }
    if (current.pending.failNext) {
      result.outcome = 'failed';
      return { ...current, pending: { ...current.pending, failNext: false } };
    }
    result.outcome = 'acknowledged';
    return { ...current, remote: { text: pending.text, revision: current.remote.revision + 1, lastAppliedId: pending.id } };
  });
  return { snapshot, outcome: result.outcome };
}

export function Demo() {
  const [record, setRecord] = useState(initial);
  const [draft, setDraft] = useState(original);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(true);
  const [traceTarget, setTraceTarget] = useState<HTMLElement | null>(null);
  const locked = useRef(true);

  useEffect(() => {
    setTraceTarget(document.getElementById('story-notes'));
    let active = true;
    async function load() {
      try {
        const saved = await commit();
        if (!active) return;
        setRecord(saved);
        setDraft(saved.local);
      } catch {
        if (active) setStatus('Device storage is unavailable. You can still edit and copy the text.');
      } finally {
        if (active) { locked.current = false; setBusy(false); }
      }
    }
    void load();
    return () => { active = false; };
  }, []);

  async function run(action: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    try {
      await action();
    } catch {
      setStatus('Device storage did not confirm this action. Your editor text is still available.');
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  async function sync(current: Notebook) {
    if (!current.pending) { setStatus('Nothing pending.'); return; }
    if (current.connection === 'Offline') { setStatus('Offline · 1 pending. Go online to sync.'); return; }
    const operation = current.pending;
    const { snapshot, outcome } = await upload(operation);
    setRecord(snapshot);
    if (outcome === 'failed') { setStatus('Simulated upload failed · 1 pending. Retry sync.'); return; }
    if (outcome === 'offline') { setStatus('Offline · go online to sync.'); return; }
    if (outcome === 'changed') { setStatus('The queue changed. Check the receipt before retrying.'); return; }

    const acknowledged = await commit(latest => latest.pending?.id === operation.id && latest.remote.lastAppliedId === operation.id
      ? { ...latest, pending: null }
      : latest);
    setRecord(acknowledged);
    setStatus(acknowledged.remote.lastAppliedId === operation.id && !acknowledged.pending
      ? `Synced · revision ${acknowledged.remote.revision} · 0 pending`
      : 'The queue changed. Check the receipt before retrying.');
  }

  async function save() {
    const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
    const saved = await commit(current => ({
      ...current,
      local: draft,
      pending: { id, text: draft, failNext: current.connection === 'Offline' },
    }));
    setRecord(saved);
    setStatus('Saved on device · 1 pending');
    if (saved.connection === 'Online') await sync(saved);
  }

  async function changeConnection(connection: Connection) {
    const saved = await commit(current => ({ ...current, connection }));
    setRecord(saved);
    if (connection === 'Online' && saved.pending) await sync(saved);
    else setStatus(`Simulated connection: ${connection}.`);
  }

  async function reset() {
    const saved = await commit(() => initial);
    setRecord(saved);
    setDraft(saved.local);
    setStatus('Demo reset · revision 1 · 0 pending');
  }

  return <>
    <style>{trailStyles}</style>
    <PhoneTrace target={traceTarget} />
    <div className="trail-editor">
      <div className="trail-editor-head"><label className="label" htmlFor="trail-draft">Field note / {noteId}</label><span className="label">{draft !== record.local ? 'Unsaved draft' : 'Device copy'}</span></div>
      <textarea id="trail-draft" rows={2} value={draft} readOnly={busy} onChange={event => setDraft(event.target.value)} />
      <fieldset className="options" disabled={busy}><legend>Simulated connection</legend>
        {connectionModes.map(mode => <label key={mode}><input type="radio" name="trail-connection" checked={record.connection === mode} onChange={() => void run(() => changeConnection(mode))} /> {mode}</label>)}
      </fieldset>
      <div className="trail-buttons"><button className="primary" disabled={busy} onClick={() => void run(save)}>Save note</button><button disabled={busy} onClick={() => void run(async () => sync(await commit()))}>Retry sync</button><button disabled={busy} onClick={() => void run(reset)}>Reset demo</button></div>
      <p className="trail-status" role="status">{status}</p>
    </div>
    <div className="trail-demo-receipt">
      <p className="trail-receipt-head label">{noteId} / Storage receipt</p>
      <div className="trail-copies">
        <div><p className="label">This device</p><p data-trail-local>{record.local}</p></div>
        <div><p className="label">Demo server · <span data-trail-revision>revision {record.remote.revision}</span></p><p data-trail-remote>{record.remote.text}</p></div>
      </div>
      <p className="trail-queue label" data-trail-pending>{record.pending ? '1 pending' : '0 pending'}</p>
    </div>
    <p className="small">The note and sync queue live in this browser. Reconnect and upload are simulated; an offline cold launch is outside the demo.</p>
  </>;
}

const trailStyles = `
  .trail-spread{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,.82fr);gap:clamp(1rem,2.8vw,3rem);align-items:center;padding-inline:clamp(.25rem,3vw,3rem)}
  .trail-phone{min-width:0;isolation:isolate;position:relative;display:grid;grid-template-rows:auto 1fr auto;gap:clamp(1rem,3.2vh,2.5rem);min-height:min(57vh,470px);padding:2.15rem clamp(.85rem,2vw,1.9rem) 1rem;border:clamp(6px,.85vw,11px) solid #203830;border-radius:1.65rem;background:#C5D4B1;color:#203830;box-shadow:0 0 0 1px #576B5D,7px 10px 0 #20383026;overflow:hidden}
  .trail-phone::before{content:'';position:absolute;top:.55rem;left:39%;width:22%;height:.35rem;background:#203830;border-radius:1rem}
  .trail-topo{position:absolute;inset:auto 0 0;width:100%;height:70%;z-index:-1;color:#85966F;opacity:.85}
  .trail-screen-head{display:flex;align-items:center;justify-content:space-between;gap:.5rem;flex-wrap:wrap;color:#203830}
  .trail-screen-head b{margin:0;padding:.2em .45em;background:#203830;color:#F4EBD8}
  .trail-paper{align-self:start;padding:clamp(.7rem,1.5vw,1.4rem);background:#F4EBD8;border:1px solid #203830;box-shadow:3px 4px 0 #20383022;display:grid;gap:.65rem}
  .trail-preview{min-height:2.3em;font:600 clamp(1.35rem,2.4vw,2.65rem)/1.08 Georgia,serif;letter-spacing:-.03em}
  .trail-plate-number{justify-self:start;background:#C5D4B1;color:#203830;padding:.2rem .35rem;border:1px solid #85966F}
  .trail-receipt{position:relative;min-width:0;background:#F4EBD8;border:1px solid #203830;box-shadow:5px 7px 0 #20383020}
  .trail-receipt::after{content:'';display:block;position:absolute;bottom:-6px;left:-1px;right:-1px;height:7px;background:linear-gradient(135deg,#F4EBD8 50%,transparent 0) 0 0/12px 7px,linear-gradient(225deg,#F4EBD8 50%,transparent 0) 0 0/12px 7px;filter:drop-shadow(0 1px 0 #203830)}
  .trail-receipt-head{background:#203830;color:#F4EBD8;padding:.65rem .8rem}
  .trail-receipt-body{display:grid;gap:.3rem;padding:.85rem;overflow-wrap:anywhere}
  .trail-receipt-body p:nth-child(2),.trail-receipt-body p:nth-child(4){min-height:3em}
  .trail-queue{border-top:1px dashed var(--rule);padding-top:.45rem}
  .trail-stamp{justify-self:start;margin-top:.2rem;transform-origin:left center}
  .trail-editor-head,.trail-buttons{display:flex;flex-wrap:wrap;justify-content:space-between;gap:.45rem}
  .trail-editor textarea{scroll-margin-block:6rem;line-height:1.35}
  .trail-buttons{justify-content:start}
  .trail-status{min-height:1.5em;color:#884811;font-weight:700;font-size:.9rem}
  .demo-panel>.trail-demo-receipt{gap:0;border:1px solid #203830}
  .trail-copies{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.6rem;padding:.65rem .8rem}
  .trail-demo-receipt .trail-queue{padding:.5rem .8rem;background:#C5D4B1;color:#203830}
  #story-notes .trail-fallback{display:grid;grid-template-columns:1fr;gap:1.35rem;padding:0;list-style:none}
  #story-notes .trail-fallback li{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.12fr);gap:1rem;align-items:center}
  .trail-fallback .trail-phone{min-height:0;padding:1.45rem .55rem .55rem;gap:.65rem;border-radius:1rem}
  .trail-fallback .trail-screen-head,.trail-fallback .trail-paper .label,.trail-fallback .trail-plate-number{font-size:.57rem}
  .trail-fallback .trail-paper{padding:.5rem;gap:.25rem}
  .trail-fallback .trail-preview{font-size:clamp(1rem,4vw,1.5rem)}
  #story-notes:has(.trail-fallback)>ol:not(.trail-fallback){display:block;list-style:none;padding-left:0}
  #story-notes:has(.trail-fallback)>ol:not(.trail-fallback)>li:not(:first-child){display:none}
  @media(min-width:960px) and (min-height:680px) and (prefers-reduced-motion:no-preference){
    #story-notes .trail-fallback{display:none}
    #story-notes:has(.trail-fallback)>ol:not(.trail-fallback){display:grid;list-style:decimal-leading-zero;padding-left:2rem}
    #story-notes:has(.trail-fallback)>ol:not(.trail-fallback)>li:not(:first-child){display:list-item}
  }
  @media(max-width:600px){.trail-buttons{display:grid;grid-template-columns:minmax(0,1fr)}.trail-buttons button{justify-content:start}}
`;
