import './style.css';

type NoteState = 'synced' | 'pending' | 'syncing' | 'conflict';
type JobState = 'queued' | 'sending' | 'conflict' | 'done';

interface Note { id: number; text: string; base: string; serverText: string; state: NoteState; }
interface Job { id: number; noteId: number; kind: 'new' | 'edit'; text: string; base: string; state: JobState; retries: number; }

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SEND_MS = reduce ? 0 : 520;
const LEAVE_MS = reduce ? 0 : 360;
const RETRY_MS = 2400;
const TRIP_BASE = 'Trip plan: Lisbon, 3 nights';
const TRIP_SERVER = 'Trip plan: Lisbon, 4 nights';

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const page = $<HTMLElement>('.page');
const stage = $<HTMLElement>('#stage');
const rig = $<HTMLElement>('.rig');
const phone = $<HTMLElement>('#phone');
const ping = $<HTMLElement>('#ping');
const notesEl = $<HTMLUListElement>('#notes');
const queueEl = $<HTMLOListElement>('#queue');
const form = $<HTMLFormElement>('#compose');
const draft = $<HTMLInputElement>('#draft');
const addBtn = $<HTMLButtonElement>('#add');
const editHint = $<HTMLElement>('#edit-hint');
const badge = $<HTMLElement>('#badge');
const badgeText = $<HTMLElement>('#badge-text');
const banner = $<HTMLElement>('#banner');
const bannerText = $<HTMLElement>('#banner-text');
const airplane = $<HTMLButtonElement>('#airplane');
const swSub = $<HTMLElement>('#sw-sub');
const syncBtn = $<HTMLButtonElement>('#sync');
const statusEl = $<HTMLElement>('#status');
const obCount = $<HTMLElement>('#ob-count');
const syncedN = $<HTMLElement>('#synced-n');
const empty = $<HTMLElement>('#empty');
const sheet = $<HTMLElement>('#sheet');
const mineEl = $<HTMLElement>('#mine');
const theirsEl = $<HTMLElement>('#theirs');
const mergeBtn = $<HTMLButtonElement>('#merge');
const keepBtn = $<HTMLButtonElement>('#keep-mine');

let nextId = 1;
function seed(text: string): Note {
  return { id: nextId++, text, base: text, serverText: text, state: 'synced' };
}
const notes: Note[] = [
  seed('Pack charger and passport'),
  { id: nextId++, text: TRIP_BASE, base: TRIP_BASE, serverText: TRIP_SERVER, state: 'synced' },
  seed('Ask Mira about the sync spec'),
];

let online = true;
let jobs: Job[] = [];
let conflict: Job | null = null;
let editingId: number | null = null;
let syncedCount = 0;
let retryTotal = 0;
let retryTimer: number | undefined;
const noteEls = new Map<number, HTMLLIElement>();
const jobEls = new Map<number, HTMLLIElement>();

function noteOf(id: number) {
  return notes.find(note => note.id === id)!;
}

function inFlight() {
  return jobs.some(job => job.state === 'sending');
}

function pendingCount() {
  return jobs.filter(job => job.state !== 'done').length;
}

function noteLabel(note: Note) {
  if (note.state === 'synced') return 'synced';
  if (note.state === 'syncing') return 'sending';
  if (note.state === 'conflict') return 'conflict';
  const job = jobs.find(item => item.noteId === note.id && item.state !== 'done');
  return job && job.retries ? `retry ${job.retries}` : 'queued';
}

function jobLabel(job: Job) {
  if (job.state === 'done') return 'sent';
  if (job.state === 'sending') return 'sending';
  if (job.state === 'conflict') return 'conflict';
  return job.retries ? `retry ${job.retries}` : 'queued';
}

function buildNote(id: number) {
  const li = document.createElement('li');
  const text = document.createElement('button');
  text.type = 'button';
  text.className = 'note-text';
  text.addEventListener('click', () => startEdit(id));
  const chip = document.createElement('span');
  chip.className = 'chip';
  li.append(text, chip);
  noteEls.set(id, li);
  return li;
}

function syncNotes() {
  notes.forEach((note, index) => {
    let li = noteEls.get(note.id);
    if (!li) {
      li = buildNote(note.id);
      notesEl.insertBefore(li, noteEls.get(notes[index + 1]?.id ?? -1) ?? null);
    }
    li.dataset.state = note.state;
    const text = li.querySelector<HTMLButtonElement>('.note-text')!;
    text.textContent = note.text;
    text.setAttribute('aria-label', `Edit note: ${note.text}`);
    li.querySelector('.chip')!.textContent = noteLabel(note);
  });
}

function buildJob() {
  const li = document.createElement('li');
  li.className = 'job';
  li.innerHTML = '<span class="dot" aria-hidden="true"></span><span class="what"><b></b><span class="txt"></span></span><span class="chip"></span>';
  return li;
}

function syncQueue() {
  jobs.forEach(job => {
    let li = jobEls.get(job.id);
    if (!li) {
      li = buildJob();
      jobEls.set(job.id, li);
      queueEl.append(li);
    }
    li.dataset.state = job.state;
    if (job.state === 'done') li.dataset.leaving = '';
    li.querySelector('.what b')!.textContent = job.kind === 'new' ? 'New' : 'Edit';
    li.querySelector('.txt')!.textContent = job.text;
    li.querySelector('.chip')!.textContent = jobLabel(job);
  });
}

function render() {
  const queued = pendingCount();
  const sending = inFlight();
  const mode = conflict ? 'conflict' : sending ? 'syncing' : !online ? 'offline' : queued ? 'pending' : 'synced';

  page.dataset.online = String(online);
  page.dataset.queued = String(queued);
  page.dataset.synced = String(syncedCount);
  page.dataset.retries = String(retryTotal);
  page.dataset.sync = conflict ? 'conflict' : sending ? 'syncing' : 'idle';

  badge.dataset.state = mode;
  badgeText.textContent = conflict
    ? 'Needs a choice'
    : sending
      ? `Syncing ${queued}`
      : !online
        ? queued ? `Offline · ${queued} waiting` : 'Offline'
        : queued ? `${queued} waiting` : 'All synced';

  banner.dataset.show = String(!online);
  bannerText.textContent = queued
    ? `Offline. ${queued} change${queued === 1 ? '' : 's'} will sync once signal returns.`
    : 'Offline. New notes save on this phone.';

  swSub.textContent = online ? 'Signal on' : 'Signal off · queueing';
  statusEl.textContent = conflict
    ? 'Conflict on a note · pick a version'
    : sending
      ? `Sending ${queued}, one at a time`
      : !online
        ? queued ? `No signal · ${queued} waiting · ${retryTotal} retries` : 'No signal · notes save on this phone'
        : queued ? `Sending ${queued}…` : 'Online · all changes synced';

  obCount.textContent = String(queued);
  obCount.dataset.state = queued ? 'busy' : 'empty';
  syncedN.textContent = String(syncedCount);
  empty.hidden = queued > 0;
  sheet.hidden = !conflict;

  syncNotes();
  syncQueue();
}

function pump() {
  if (!online || conflict || inFlight()) return render();
  const job = jobs.find(item => item.state === 'queued');
  if (!job) return render();
  job.state = 'sending';
  noteOf(job.noteId).state = 'syncing';
  render();
  window.setTimeout(() => finish(job.id), SEND_MS);
}

function finish(id: number) {
  const job = jobs.find(item => item.id === id);
  if (!job) return;
  const note = noteOf(job.noteId);
  if (job.kind === 'edit' && note.serverText !== job.base) {
    job.state = 'conflict';
    note.state = 'conflict';
    conflict = job;
    render();
    mineEl.textContent = job.text;
    theirsEl.textContent = note.serverText;
    mergeBtn.focus();
    return;
  }
  complete(job, job.text);
  pump();
}

function complete(job: Job, text: string) {
  const note = noteOf(job.noteId);
  const moreQueued = jobs.some(other => other !== job && other.noteId === note.id && other.state !== 'done');
  note.base = text;
  note.serverText = text;
  if (!moreQueued) {
    note.text = text;
    note.state = 'synced';
  }
  jobs.forEach(other => {
    if (other !== job && other.noteId === note.id && other.state === 'queued') other.base = text;
  });
  job.state = 'done';
  syncedCount++;
  ping.classList.remove('go');
  void ping.offsetWidth;
  ping.classList.add('go');
  render();
  window.setTimeout(() => {
    jobs = jobs.filter(item => item !== job);
    jobEls.get(job.id)?.remove();
    jobEls.delete(job.id);
    render();
  }, LEAVE_MS);
}

function mergeText(job: Job, server: string) {
  return job.text.startsWith(job.base)
    ? server + job.text.slice(job.base.length)
    : `${server} · ${job.text}`;
}

function resolve(keepMine: boolean) {
  const job = conflict;
  if (!job) return;
  const note = noteOf(job.noteId);
  const text = keepMine ? job.text : mergeText(job, note.serverText);
  conflict = null;
  complete(job, text);
  draft.focus();
  pump();
}

function addNote(text: string) {
  const note: Note = { id: nextId++, text, base: '', serverText: '', state: 'pending' };
  notes.unshift(note);
  jobs.push({ id: nextId++, noteId: note.id, kind: 'new', text, base: '', state: 'queued', retries: 0 });
  pump();
}

function startEdit(id: number) {
  if (conflict) return;
  editingId = id;
  draft.value = noteOf(id).text;
  draft.setAttribute('aria-label', 'Edit note');
  addBtn.setAttribute('aria-label', 'Save edit');
  editHint.hidden = false;
  draft.focus();
  draft.setSelectionRange(draft.value.length, draft.value.length);
}

function endEdit() {
  editingId = null;
  draft.value = '';
  draft.setAttribute('aria-label', 'New note');
  addBtn.setAttribute('aria-label', 'Add note');
  editHint.hidden = true;
}

function saveEdit(id: number, text: string) {
  const note = noteOf(id);
  if (text === note.text) return render();
  const queued = jobs.find(job => job.noteId === id && job.state === 'queued');
  if (queued) {
    queued.text = text;
  } else {
    jobs.push({ id: nextId++, noteId: id, kind: 'edit', text, base: note.base, state: 'queued', retries: 0 });
  }
  note.text = text;
  if (note.state === 'synced') note.state = 'pending';
  pump();
}

function setOnline(next: boolean) {
  online = next;
  airplane.setAttribute('aria-checked', String(!online));
  if (online) {
    window.clearInterval(retryTimer);
    retryTimer = undefined;
    pump();
  } else if (retryTimer === undefined) {
    retryTimer = window.setInterval(retryTick, RETRY_MS);
  }
  render();
}

function retryTick() {
  const queued = jobs.filter(job => job.state === 'queued');
  if (!queued.length) return render();
  queued.forEach(job => job.retries++);
  retryTotal += queued.length;
  render();
}

function clamp(min: number, value: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function fit() {
  let scale: number;
  if (innerHeight < 520) {
    stage.style.top = '';
    stage.style.bottom = '';
    scale = clamp(0.5, (innerHeight - 56) / 640, 0.8);
  } else if (innerWidth < 900) {
    const top = $<HTMLElement>('.intro').getBoundingClientRect().bottom + 8;
    const bottom = $<HTMLElement>('.side').getBoundingClientRect().top - 8;
    stage.style.top = `${top}px`;
    stage.style.bottom = `${innerHeight - bottom}px`;
    scale = clamp(0.3, Math.min((innerWidth - 40) / 340, (bottom - top) / 650), 1);
  } else {
    stage.style.top = '';
    stage.style.bottom = '';
    const side = clamp(250, innerWidth * 0.22, 300);
    const intro = Math.min(340, innerWidth * 0.26);
    const room = innerWidth - 2 * (64 + Math.max(side, intro) + 16);
    scale = clamp(0.6, Math.min(1.08, (innerHeight * 0.9) / 640, room / 300), 1.08);
  }
  stage.style.setProperty('--s', scale.toFixed(3));
}

let tx = 0;
let ty = 0;
let px = 0;
let py = 0;
addEventListener('pointermove', event => {
  if (reduce) return;
  tx = (event.clientX / innerWidth) * 2 - 1;
  ty = (event.clientY / innerHeight) * 2 - 1;
});
document.documentElement.addEventListener('pointerleave', () => { tx = 0; ty = 0; });

let last = performance.now();
function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!reduce) {
    px += (tx - px) * (1 - Math.exp(-dt * 5));
    py += (ty - py) * (1 - Math.exp(-dt * 5));
  }
  phone.style.setProperty('--px', px.toFixed(4));
  phone.style.setProperty('--py', py.toFixed(4));
  phone.dataset.tiltX = px.toFixed(2);
  phone.dataset.tiltY = py.toFixed(2);
  requestAnimationFrame(frame);
}

form.addEventListener('submit', event => {
  event.preventDefault();
  const text = draft.value.trim();
  if (!text) {
    draft.classList.remove('shake');
    void draft.offsetWidth;
    draft.classList.add('shake');
    return;
  }
  const id = editingId;
  endEdit();
  if (id !== null) saveEdit(id, text);
  else addNote(text);
});

draft.addEventListener('keydown', event => {
  if (event.key === 'Escape' && editingId !== null) endEdit();
});

airplane.addEventListener('click', () => setOnline(!online));

syncBtn.addEventListener('click', () => {
  syncBtn.classList.remove('nudge');
  void syncBtn.offsetWidth;
  syncBtn.classList.add('nudge');
  if (online) pump();
  else retryTick();
});

mergeBtn.addEventListener('click', () => resolve(false));
keepBtn.addEventListener('click', () => resolve(true));

addEventListener('resize', fit);
fit();
document.fonts.ready.then(fit);
render();
requestAnimationFrame(frame);
window.setTimeout(() => { page.dataset.phase = 'ready'; }, reduce ? 0 : 350);
