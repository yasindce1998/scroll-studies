import { sha256 } from './sha256';

export type Severity = 'low' | 'med' | 'high' | 'crit';

export interface IncidentEvent {
  id: string;
  date: string;
  time: string;
  source: string;
  severity: Severity;
  title: string;
  detail: string;
  hash: string;
  seconds: number;
}

const raw: Array<Omit<IncidentEvent, 'id' | 'hash' | 'seconds' | 'date'>> = [
  { time: '02:14:07Z', source: 'idp-auth', severity: 'low', title: 'Credential stuffing', detail: '41 failed logins against svc-backup from 203.0.113.58 in three minutes.' },
  { time: '02:19:33Z', source: 'idp-auth', severity: 'med', title: 'Account takeover', detail: 'svc-backup signs in from 203.0.113.58 after a lockout reset. Legacy auth, so MFA never ran.' },
  { time: '02:26:48Z', source: 'edr-agent', severity: 'med', title: 'Encoded PowerShell', detail: 'powershell -enc spawned by outlook.exe on FIN-WS-014. Payload staged in the temp folder.' },
  { time: '02:41:15Z', source: 'dc-01', severity: 'high', title: 'Kerberoasting', detail: 'Service tickets requested for six accounts in 40 seconds, all from FIN-WS-014.' },
  { time: '03:02:09Z', source: 'file-srv', severity: 'high', title: 'Bulk file read', detail: '12,904 files read from the finance share in nine minutes, all by svc-backup.' },
  { time: '03:17:36Z', source: 'fw-egress', severity: 'crit', title: 'Data exfiltration', detail: '4.1 GB sent to 203.0.113.58:443 over TLS. The egress alert threshold was 500 MB.' },
  { time: '03:22:50Z', source: 'backup-01', severity: 'crit', title: 'Backups destroyed', detail: 'Backup catalog deleted and shadow copies purged. Recovery points before 03:22Z are gone.' },
  { time: '03:29:04Z', source: 'soc-pager', severity: 'low', title: 'Containment', detail: 'FIN-WS-014 isolated, svc-backup disabled, credentials rotated. Evidence preserved.' },
];

export const DATE = '2026-03-14';

export const canonical = (event: Omit<IncidentEvent, 'hash' | 'seconds'>) =>
  [event.id, `${event.date}T${event.time}`, event.source, event.severity, event.title, event.detail].join('|');

export const events: IncidentEvent[] = raw.map((entry, index) => {
  const id = `EVT-${String(index + 1).padStart(4, '0')}`;
  const base = { ...entry, id, date: DATE };
  const [h, m, s] = entry.time.slice(0, 8).split(':').map(Number);
  return { ...base, hash: sha256(canonical(base)), seconds: h * 3600 + m * 60 + s };
});

export const severityLabel: Record<Severity, string> = { low: 'LOW', med: 'MED', high: 'HIGH', crit: 'CRIT' };
