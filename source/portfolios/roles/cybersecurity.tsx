import { useState } from 'react';
import { Artboard, Caption, Options, ramp } from './kit';

const evidence = [
  ['E01', '09:12', 'A flag is not a finding.', 'Monitoring flags an unusual successful sign-in on the demo account.', .12],
  ['E02', '09:14', 'Supports finding', 'An identity record links the flagged sign-in to demo session S-44.', .30],
  ['E03', '09:19', 'Supports finding', 'The owner confirms they did not initiate S-44.', .43],
  ['E04', '09:21', 'Unrelated', 'A failed sign-in belongs to a different demo account.', .52],
  ['E05', '09:24', 'Response record', 'The response team records session revocation and secures the account.', .65],
  ['E06', '09:46', 'Recovery record', 'The owner regained access; S-44 stayed inactive from 09:26–09:46 UTC.', .85],
] as const;
const filters = ['All records', 'Supports finding'] as const;

export function Art() {
  return <Artboard><defs><radialGradient id="lamp"><stop stopColor="#FFC574" stopOpacity=".25"/><stop offset="1" stopColor="#FFC574" stopOpacity="0"/></radialGradient></defs><circle cx="240" cy="194" r="189" fill="url(#lamp)"/>
    <g transform="rotate(-8 240 195)"><path fill="#F6F1E6" d="M97 82h108l18 18h160v208H97z"/><g style={{ '--ink': '#19222B' } as React.CSSProperties}><text x="124" y="137">FIELD CASE / SIMULATION</text><text x="124" y="200" className="big">CASE-014</text><text x="124" y="241">ACCOUNT REVIEW</text></g></g>
    <path className="mark" d="M70 310h80l24-20"/>
  </Artboard>;
}
export function Scene({ p }: { p: number }) {
  const revealed = evidence.filter(record => p >= record[4]);
  const active = revealed.at(-1);
  const finding = p >= .85 ? 'Recovery verified' : p >= .65 ? 'Contained' : p >= .43 ? 'Corroborated finding' : 'Unconfirmed finding';
  return <div className="plate"><div className="split"><ol className="plain-list">{evidence.map(([id, time]) => <li key={id} style={{ visibility: revealed.some(record => record[0] === id) ? 'visible' : 'hidden' }} className={active?.[0] === id ? 'hot' : ''}>{time} UTC / {id}{p >= .43 && ['E02','E03'].includes(id) && ' ↗'}{p >= .52 && id === 'E04' && ' · Unrelated'}</li>)}</ol>
    <div className="sheet-ui evidence-slip" style={{ background: '#F6F1E6', color: '#19222B', transform: `translateY(${active ? 16 * (1 - ramp(p, active[4], active[4] + .03)) : 0}px)` }}><strong>{active ? `${active[0]} / ${active[1]} UTC` : 'CASE-014 / SIMULATION'}</strong><h3>{active?.[2] ?? 'Account review'}</h3><p>{active?.[3] ?? 'No evidence recorded.'}</p></div></div>
    <Caption label={active ? `Last record ${active[1]} UTC` : 'Case cover'} title={finding}>{p >= .43 && <p>Supporting records: E02 + E03</p>}{p >= .85 && <p>Review subsequent sign-in alerts for this account.</p>}</Caption>
  </div>;
}
export function Demo() {
  const [filter, setFilter] = useState<(typeof filters)[number]>('All records');
  return <><Options label="Evidence filter" values={filters} value={filter} onChange={setFilter}/>
    <ul className="plain-list" aria-label="Evidence records">{evidence.filter(record => filter === 'All records' || record[2] === filter).map(([id, time, label, text]) => <li key={id}><b>{id} / {time} UTC</b><p>{label} · {text}</p></li>)}</ul>
  </>;
}
