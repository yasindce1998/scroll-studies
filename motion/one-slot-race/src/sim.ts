export type Id = 'a' | 'b';
export type Mode = 'optimistic' | 'server';
export type Outcome = 'ok' | 'conflict';

export interface Req {
  id: number;
  client: Id;
  mode: Mode;
  latency: number;
  tSend: number;
  tArrive: number;
  tReply: number;
  tDeliver: number;
  outcome: Outcome | null;
}

export const LOCK_MS = 450;

interface Task {
  t: number;
  seq: number;
  run: () => void;
}

export class Sim {
  now = 0;
  winner: Id | null = null;
  holder: Req | null = null;
  reqs: Req[] = [];
  log: { text: string; at: number }[] = [];
  private origin = -1;
  private waiting: Req[] = [];
  private tasks: Task[] = [];
  private seq = 0;

  send(client: Id, latency: number, mode: Mode): Req {
    if (this.origin < 0) this.origin = this.now;
    const req: Req = {
      id: this.reqs.length + 1, client, mode, latency,
      tSend: this.now, tArrive: this.now + latency, tReply: -1, tDeliver: -1, outcome: null,
    };
    this.reqs.push(req);
    this.at(req.tArrive, () => this.arrive(req));
    return req;
  }

  advance(to: number) {
    while (this.tasks.length && this.tasks[0].t <= to) this.step();
    this.now = Math.max(this.now, to);
  }

  drain() {
    while (this.tasks.length) this.step();
  }

  private step() {
    const task = this.tasks.shift()!;
    this.now = Math.max(this.now, task.t);
    task.run();
  }

  private at(t: number, run: () => void) {
    this.tasks.push({ t, seq: this.seq++, run });
    this.tasks.sort((p, q) => p.t - q.t || p.seq - q.seq);
  }

  private stamp(text: string) {
    this.log.push({ text, at: this.now - Math.max(this.origin, 0) });
  }

  private arrive(req: Req) {
    const who = req.client.toUpperCase();
    this.stamp(`${who} → POST /book`);
    if (this.winner) {
      this.reply(req, 'conflict');
      return;
    }
    if (this.holder) {
      this.waiting.push(req);
      this.stamp(`${who} waits on lock`);
      return;
    }
    this.holder = req;
    this.stamp(`LOCK · ${who}`);
    this.at(this.now + LOCK_MS, () => this.commit(req));
  }

  private commit(req: Req) {
    this.holder = null;
    this.winner = req.client;
    this.stamp(`COMMIT · ${req.client.toUpperCase()}`);
    this.reply(req, 'ok');
    for (const other of this.waiting.splice(0)) this.reply(other, 'conflict');
  }

  private reply(req: Req, outcome: Outcome) {
    req.outcome = outcome;
    req.tReply = this.now;
    req.tDeliver = this.now + req.latency;
    this.stamp(`${outcome === 'ok' ? '200' : '409'} → ${req.client.toUpperCase()}`);
  }
}
