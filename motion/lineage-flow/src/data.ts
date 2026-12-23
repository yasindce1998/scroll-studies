export type Kind = 'source' | 'stage' | 'model' | 'metric';

export interface NodeDef {
  id: string;
  label: string;
  col: number;
  kind: Kind;
  color: string;
  note: string;
  checks: string[];
  synced?: string;
}

export interface LinkDef {
  id: string;
  from: string;
  to: string;
  rows: number;
  origin: string;
  lookup?: boolean;
  drop?: { rows: number; check: string };
}

export const COLORS = {
  mint: '#4fe3b5',
  gold: '#f2c46d',
  rose: '#f29aab',
  slate: '#8fb4e8',
  paper: '#e8edf7',
  alert: '#ff7a57',
};

export const TOTAL = 1284300;
export const DOLLARS: Record<string, number> = {
  stripe_charges: 902300,
  partner_invoices: 118100,
  app_store_sales: 263900,
};
export const STALE_SOURCE = 'app_store_sales';
export const STALE_AGE_HOURS = 52;
export const SLA_HOURS = 24;
export const COLUMN_NAMES = ['Raw', 'Cleaned', 'Joined', 'Reported'];
export const KIND_LABEL: Record<Kind, string> = {
  source: 'Raw source',
  stage: 'Cleaned table',
  model: 'Joined model',
  metric: 'Reported metric',
};

export const NODES: NodeDef[] = [
  { id: 'stripe_charges', label: 'stripe_charges', col: 0, kind: 'source', color: COLORS.mint, synced: '14 min ago',
    note: 'Card charges exactly as the payment processor sent them.', checks: ['Schema unchanged since last run'] },
  { id: 'partner_invoices', label: 'partner_invoices', col: 0, kind: 'source', color: COLORS.rose, synced: '5 h ago',
    note: 'Invoices raised by hand for partner accounts.', checks: ['Row count within 10% of last month'] },
  { id: 'fx_rates', label: 'fx_rates', col: 0, kind: 'source', color: COLORS.slate, synced: '1 h ago',
    note: 'Daily exchange rates. They price every row that is not in dollars.', checks: ['A rate for every active currency'] },
  { id: 'app_store_sales', label: 'app_store_sales', col: 0, kind: 'source', color: COLORS.gold, synced: '2 h ago',
    note: 'Daily sales reports from the app stores.', checks: ['Schema unchanged since last run'] },

  { id: 'stg_charges', label: 'stg_charges', col: 1, kind: 'stage', color: COLORS.mint,
    note: 'One clean row per card charge.', checks: ['Amounts are whole cents'] },
  { id: 'stg_invoices', label: 'stg_invoices', col: 1, kind: 'stage', color: COLORS.rose,
    note: 'One clean row per issued invoice.', checks: ['Amounts are positive'] },
  { id: 'stg_fx', label: 'stg_fx', col: 1, kind: 'stage', color: COLORS.slate,
    note: 'One rate per currency per day, with no gaps.', checks: ['No gaps in the month'] },
  { id: 'stg_store', label: 'stg_store', col: 1, kind: 'stage', color: COLORS.gold,
    note: 'One clean row per store transaction.', checks: ['Transaction ids are unique'] },

  { id: 'fct_web', label: 'fct_web', col: 2, kind: 'model', color: COLORS.mint,
    note: 'Web charges and invoices priced in dollars with each day\u2019s rate.', checks: ['One output row per input row'] },
  { id: 'fct_apps', label: 'fct_apps', col: 2, kind: 'model', color: COLORS.gold,
    note: 'Store sales priced in dollars with each day\u2019s rate.', checks: ['One output row per input row'] },

  { id: 'monthly_revenue', label: 'monthly_revenue', col: 3, kind: 'metric', color: COLORS.paper,
    note: 'Every surviving row, summed into one number.', checks: ['Ties to the finance close within $50'] },
];

export const LINKS: LinkDef[] = [
  { id: 'charges-raw', from: 'stripe_charges', to: 'stg_charges', rows: 52400, origin: 'stripe_charges', drop: { rows: 1100, check: 'charge_id is unique' } },
  { id: 'invoices-raw', from: 'partner_invoices', to: 'stg_invoices', rows: 4300, origin: 'partner_invoices', drop: { rows: 300, check: 'Not a draft invoice' } },
  { id: 'fx-raw', from: 'fx_rates', to: 'stg_fx', rows: 3100, origin: 'fx_rates' },
  { id: 'store-raw', from: 'app_store_sales', to: 'stg_store', rows: 18200, origin: 'app_store_sales', drop: { rows: 700, check: 'Currency is present' } },

  { id: 'charges-web', from: 'stg_charges', to: 'fct_web', rows: 51300, origin: 'stripe_charges', drop: { rows: 200, check: 'A rate exists for the currency' } },
  { id: 'invoices-web', from: 'stg_invoices', to: 'fct_web', rows: 4000, origin: 'partner_invoices', drop: { rows: 100, check: 'A rate exists for the currency' } },
  { id: 'fx-web', from: 'stg_fx', to: 'fct_web', rows: 2000, origin: 'fx_rates', lookup: true },
  { id: 'fx-apps', from: 'stg_fx', to: 'fct_apps', rows: 1100, origin: 'fx_rates', lookup: true },
  { id: 'store-apps', from: 'stg_store', to: 'fct_apps', rows: 17500, origin: 'app_store_sales' },

  { id: 'charges-total', from: 'fct_web', to: 'monthly_revenue', rows: 51100, origin: 'stripe_charges', drop: { rows: 600, check: 'Not a test-card charge' } },
  { id: 'invoices-total', from: 'fct_web', to: 'monthly_revenue', rows: 3900, origin: 'partner_invoices' },
  { id: 'store-total', from: 'fct_apps', to: 'monthly_revenue', rows: 17500, origin: 'app_store_sales', drop: { rows: 200, check: 'Not refunded within 14 days' } },
];

export const nodeById = new Map(NODES.map(node => [node.id, node]));
export const linkById = new Map(LINKS.map(link => [link.id, link]));

function reach(start: string, step: (id: string) => string[]) {
  const seen = new Set<string>([start]);
  const queue = [start];
  while (queue.length) {
    for (const next of step(queue.pop()!)) {
      if (!seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return seen;
}

export const ancestors = (id: string) => reach(id, node => LINKS.filter(link => link.to === node).map(link => link.from));
export const descendants = (id: string) => reach(id, node => LINKS.filter(link => link.from === node).map(link => link.to));

export function nodeLineage(id: string) {
  const up = ancestors(id);
  const down = descendants(id);
  return new Set(LINKS.filter(link => up.has(link.to) || down.has(link.from)).map(link => link.id));
}

export function bandLineage(id: string) {
  const link = linkById.get(id)!;
  const set = new Set<string>([id]);
  const walkOrigin = (start: string, dir: 'up' | 'down') => {
    const queue = [start];
    const seen = new Set<string>([start]);
    while (queue.length) {
      const node = queue.pop()!;
      for (const next of LINKS) {
        if (next.origin !== link.origin || next.lookup) continue;
        if (dir === 'up' ? next.to !== node : next.from !== node) continue;
        set.add(next.id);
        const far = dir === 'up' ? next.from : next.to;
        if (!seen.has(far)) {
          seen.add(far);
          queue.push(far);
        }
      }
    }
  };
  walkOrigin(link.from, 'up');
  walkOrigin(link.to, 'down');
  return set;
}

export function endpoints(linkIds: Iterable<string>) {
  const set = new Set<string>();
  for (const id of linkIds) {
    const link = linkById.get(id)!;
    set.add(link.from);
    set.add(link.to);
  }
  return set;
}

export function originsOf(id: string) {
  return [...ancestors(id), id].filter(node => nodeById.get(node)!.kind === 'source');
}

export function dollarsOf(id: string) {
  return originsOf(id).reduce((sum, source) => sum + (DOLLARS[source] ?? 0), 0);
}

export const arrival = (link: LinkDef) => link.rows - (link.drop?.rows ?? 0);

export function nodeRows(id: string): { rowsIn: number | null; dropped: number; rowsOut: number } {
  const node = nodeById.get(id)!;
  if (node.kind === 'source') {
    const rowsOut = LINKS.filter(link => link.from === id).reduce((sum, link) => sum + link.rows, 0);
    return { rowsIn: null, dropped: 0, rowsOut };
  }
  const incoming = LINKS.filter(link => link.to === id && !link.lookup);
  const rowsIn = incoming.reduce((sum, link) => sum + link.rows, 0);
  const dropped = incoming.reduce((sum, link) => sum + (link.drop?.rows ?? 0), 0);
  return { rowsIn, dropped, rowsOut: rowsIn - dropped };
}

export function gatesOf(id: string) {
  return LINKS.filter(link => link.to === id && link.drop).map(link => ({ check: link.drop!.check, rows: link.drop!.rows }));
}

export const fmt = (value: number) => Math.round(value).toLocaleString('en-US');
export const money = (value: number) => `$${fmt(value)}`;
export const percent = (value: number) => `${(value * 100).toFixed(1)}%`;
