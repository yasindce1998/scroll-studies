import { useRef, useState } from 'react';
import { Artboard, Caption, ramp } from './kit';

const titles = ['City Map', 'Route Planner', 'Trail Map', 'Color Lab', 'Focus Timer', 'Type Shelf'];
const search = (input: string) => titles.filter(title => title.toLowerCase().includes(input.trim().toLowerCase()));

export function Art() {
  return <Artboard>
    <rect className="sheet" x="45" y="65" width="285" height="246" />
    <rect className="sheet" x="66" y="89" width="241" height="44" />
    <text x="81" y="117">map_</text>
    {titles.slice(0, 3).map((title, i) => <g key={title}><path className="hairline" d={`M66 ${146 + i * 46}H307`} /><text x="81" y={174 + i * 46}>{title}</text></g>)}
    <path className="mark" d="M307 111h52v127h61m-61-61h61" />
    <circle className="fill" cx="420" cy="177" r="6"/><circle className="fill" cx="420" cy="238" r="6"/>
    <text x="348" y="284">FILTER()</text>
  </Artboard>;
}

export function Scene({ p }: { p: number }) {
  const query = p >= .24 ? 'map' : p >= .18 ? 'ma' : p >= .12 ? 'm' : '';
  const matches = search(query);
  const collapse = ramp(p, .72, .89);
  return <div className="plate"><div className="sheet-ui" style={{ minHeight: 368 }}>
    <p className="label">Specimen / Project index</p><p className="row" data-query>Search: {query || '∅'}</p>
    <ul className="plain-list">{titles.map(title => {
      const muted = p >= .51 && !matches.includes(title);
      return muted && collapse === 1 ? null : <li key={title} className={p >= .51 && !muted ? 'hot' : ''} style={muted ? { opacity: .5 * (1 - collapse), lineHeight: `${1.5 * (1 - collapse)}`, paddingBlock: `${.45 * (1 - collapse)}rem`, clipPath: `inset(0 0 ${collapse * 100}% 0)` } : {}}>{title}</li>;
    })}</ul>{p >= .89 && <strong>2 results</strong>}
  </div><Caption label="Input → State → View" title={p < .29 ? 'Start with the query' : p < .51 ? 'Normalize the input' : p < .89 ? 'Match each title' : 'Render two results'}>
    <svg className="diagram" viewBox="0 0 200 38"><path d="M2 27h52l18-18h125" className="mark" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - ramp(p, .29, .72)}/></svg>
    {p >= .29 && <p><code>query.trim().toLowerCase()</code></p>}{p >= .51 && <p><code>title.toLowerCase().includes(query)</code></p>}
  </Caption></div>;
}

export function Demo() {
  const [query, setQuery] = useState('');
  const field = useRef<HTMLInputElement>(null);
  const found = search(query);
  return <><label htmlFor="search">Search demo projects</label><input ref={field} id="search" type="search" value={query} onChange={event => setQuery(event.target.value)} />
    <div className="row"><p role="status">{found.length} {found.length === 1 ? 'result' : 'results'}</p><button onClick={() => { setQuery(''); field.current?.focus(); }}>Clear</button></div>
    {found.length ? <ul className="plain-list">{found.map(title => <li key={title}>{title}</li>)}</ul> : <p>No projects match your search.</p>}
  </>;
}
