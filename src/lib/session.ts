// Building sessions, answering, grading, and derived statistics.
import { byId, byTopic, questions, topics, type Question } from './bank';
import { dayIndex, getState, recordAnswer, setState, type Conf, type Mode, type Session, type State } from './store';

export type Pool = 'unseen' | 'incorrect' | 'flagged' | 'due' | 'all';

export const POOLS: { id: Pool; label: string; hint: string }[] = [
  { id: 'unseen', label: 'Unseen', hint: 'Questions you have never answered' },
  { id: 'incorrect', label: 'Incorrect', hint: 'Last answer was wrong' },
  { id: 'due', label: 'Due for review', hint: 'Spaced-repetition queue for today' },
  { id: 'flagged', label: 'Flagged', hint: 'Questions you marked' },
  { id: 'all', label: 'All', hint: 'Everything in the selected topics' },
];

export function inPool(q: Question, pool: Pool, s: State, today = dayIndex()): boolean {
  const a = s.attempts[q.id];
  switch (pool) {
    case 'unseen': return !a;
    case 'incorrect': return !!a && !a.last;
    case 'flagged': return !!s.flags[q.id];
    case 'due': return !!a && a.due <= today;
    default: return true;
  }
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function poolFor(topicIds: string[], pool: Pool, s: State): Question[] {
  const today = dayIndex();
  return topicIds.flatMap((t) => byTopic.get(t) ?? []).filter((q) => inPool(q, pool, s, today));
}

/** Review queue: sure-but-wrong first, then most overdue, then lowest box. */
export function dueQueue(s: State): Question[] {
  const today = dayIndex();
  return questions
    .filter((q) => { const a = s.attempts[q.id]; return a && a.due <= today; })
    .sort((x, y) => {
      const a = s.attempts[x.id], b = s.attempts[y.id];
      const sx = a.conf === 'sure' && !a.last ? 0 : 1, sy = b.conf === 'sure' && !b.last ? 0 : 1;
      return sx - sy || a.due - b.due || a.box - b.box;
    });
}

/** Blueprint-weighted mock paper, preferring unseen questions. */
export function mockPaper(size: number, s: State): Question[] {
  const totalW = topics.reduce((n, t) => n + t.weight, 0);
  // largest-remainder allocation
  const raw = topics.map((t) => ({ t, x: (t.weight / totalW) * size }));
  const alloc = raw.map((r) => ({ t: r.t, n: Math.floor(r.x), rem: r.x - Math.floor(r.x) }));
  let left = size - alloc.reduce((n, a) => n + a.n, 0);
  [...alloc].sort((a, b) => b.rem - a.rem).forEach((a) => { if (left > 0) { a.n++; left--; } });
  const picked: Question[] = [];
  for (const { t, n } of alloc) {
    const all = byTopic.get(t.id) ?? [];
    const unseen = shuffle(all.filter((q) => !s.attempts[q.id]));
    const seen = shuffle(all.filter((q) => s.attempts[q.id]));
    picked.push(...[...unseen, ...seen].slice(0, n));
  }
  return shuffle(picked);
}

export function startSession(opts: { title: string; mode: Mode; qs: Question[]; timed?: boolean }) {
  const { settings } = getState();
  const session: Session = {
    id: Math.random().toString(36).slice(2, 10),
    title: opts.title,
    mode: opts.mode,
    qids: opts.qs.map((q) => q.id),
    cur: 0,
    answers: {},
    startedAt: Date.now(),
    elapsedSec: 0,
    limitSec: opts.mode === 'exam' ? Math.round(opts.qs.length * settings.secPerQ) : undefined,
  };
  setState((s) => ({ ...s, active: session }));
  location.hash = '#/session';
}

function patchActive(fn: (a: Session) => Session) {
  setState((s) => (s.active ? { ...s, active: fn(s.active) } : s));
}

export function goTo(i: number) {
  patchActive((a) => ({ ...a, cur: Math.max(0, Math.min(a.qids.length - 1, i)) }));
}

export function pick(qid: string, p: number) {
  patchActive((a) => {
    const cur = a.answers[qid] ?? {};
    if (cur.done) return a;
    return { ...a, answers: { ...a.answers, [qid]: { ...cur, p } } };
  });
}

export function setConf(qid: string, conf: Conf | undefined) {
  patchActive((a) => {
    const cur = a.answers[qid] ?? {};
    if (cur.done) return a;
    return { ...a, answers: { ...a.answers, [qid]: { ...cur, conf } } };
  });
}

export function strike(qid: string, i: number) {
  patchActive((a) => {
    const cur = a.answers[qid] ?? {};
    const st = new Set(cur.struck ?? []);
    st.has(i) ? st.delete(i) : st.add(i);
    return { ...a, answers: { ...a.answers, [qid]: { ...cur, struck: [...st] } } };
  });
}

export function addTime(qid: string, ms: number) {
  if (ms <= 0) return;
  patchActive((a) => {
    const cur = a.answers[qid] ?? {};
    return { ...a, answers: { ...a.answers, [qid]: { ...cur, ms: (cur.ms ?? 0) + ms } } };
  });
}

export function tickElapsed(sec: number) {
  patchActive((a) => ({ ...a, elapsedSec: a.elapsedSec + sec }));
}

/** Tutor mode: grade one question immediately. */
export function submit(qid: string) {
  setState((s) => {
    const a = s.active;
    if (!a) return s;
    const ans = a.answers[qid];
    const q = byId.get(qid);
    if (!q || !ans || ans.p == null || ans.done) return s;
    const next = recordAnswer(s, qid, ans.p, ans.p === q.a, ans.conf, ans.ms ?? 0);
    return { ...next, active: { ...a, answers: { ...a.answers, [qid]: { ...ans, done: true } } } };
  });
}

/** Finish a session: grade any pending answers and move it to history. */
export function finishSession(): string | null {
  let id: string | null = null;
  setState((s) => {
    const a = s.active;
    if (!a) return s;
    id = a.id;
    let next: State = s;
    const answers = { ...a.answers };
    for (const qid of a.qids) {
      const ans = answers[qid];
      const q = byId.get(qid);
      if (q && ans && ans.p != null && !ans.done) {
        next = recordAnswer(next, qid, ans.p, ans.p === q.a, ans.conf, ans.ms ?? 0);
        answers[qid] = { ...ans, done: true };
      }
    }
    const done: Session = { ...a, answers, finishedAt: Date.now() };
    const answeredAny = Object.values(answers).some((x) => x.done);
    return { ...next, active: null, history: answeredAny ? [done, ...s.history].slice(0, 60) : s.history };
  });
  return id;
}

export function discardSession() {
  setState((s) => ({ ...s, active: null }));
}

// ---------- derived stats ----------
export interface TopicStat { id: string; total: number; seen: number; correct: number; answered: number; acc: number | null; mastered: number; due: number }

export function topicStats(s: State): Map<string, TopicStat> {
  const today = dayIndex();
  const out = new Map<string, TopicStat>();
  for (const t of topics) {
    const st: TopicStat = { id: t.id, total: 0, seen: 0, correct: 0, answered: 0, acc: null, mastered: 0, due: 0 };
    for (const q of byTopic.get(t.id) ?? []) {
      st.total++;
      const a = s.attempts[q.id];
      if (!a) continue;
      st.seen++;
      st.answered++;
      if (a.last) st.correct++;
      if (a.box >= 4) st.mastered++;
      if (a.due <= today) st.due++;
    }
    st.acc = st.seen ? st.correct / st.seen : null;
    out.set(t.id, st);
  }
  return out;
}

export function sessionScore(sess: Session) {
  let correct = 0, answered = 0, ms = 0;
  for (const qid of sess.qids) {
    const ans = sess.answers[qid];
    const q = byId.get(qid);
    if (!ans || ans.p == null || !q) continue;
    answered++;
    ms += ans.ms ?? 0;
    if (ans.p === q.a) correct++;
  }
  return { correct, answered, total: sess.qids.length, ms };
}

export function fmtDuration(sec: number) {
  sec = Math.max(0, Math.round(sec));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}

export function pct(x: number | null | undefined, digits = 0) {
  return x == null || Number.isNaN(x) ? '—' : `${(x * 100).toFixed(digits)}%`;
}
