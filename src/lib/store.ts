// Persistent progress store (localStorage). Small external store + React hook.
import { useSyncExternalStore } from 'react';

export type Conf = 'guess' | 'unsure' | 'sure';
export type Mode = 'tutor' | 'exam';

export interface Attempt {
  n: number; // times answered
  c: number; // times correct
  last: boolean; // last answer correct
  pick: number; // last option picked
  conf?: Conf;
  at: number; // timestamp of last answer
  box: number; // spaced-repetition box (0..5)
  due: number; // day index when due again
  sw?: number; // times answered "sure" but wrong
}

export interface SessionAnswer {
  p?: number; // picked option
  conf?: Conf;
  struck?: number[];
  ms?: number; // time spent
  done?: boolean; // submitted (tutor) / graded (exam)
}

export interface Session {
  id: string;
  title: string;
  mode: Mode;
  qids: string[];
  cur: number;
  answers: Record<string, SessionAnswer>;
  startedAt: number;
  finishedAt?: number;
  limitSec?: number; // exam mode time limit
  elapsedSec: number;
}

export interface Settings {
  theme: 'system' | 'light' | 'dark';
  textSize: number; // 0..3
  dailyGoal: number;
  askConfidence: boolean;
  secPerQ: number;
  target: number; // target score %
}

export interface Day { n: number; c: number; ms: number }

export interface State {
  attempts: Record<string, Attempt>;
  flags: Record<string, 1>;
  notes: Record<string, string>;
  daily: Record<string, Day>;
  calib: Record<Conf, { n: number; c: number }>;
  active: Session | null;
  history: Session[];
  settings: Settings;
}

const KEY = 'lumen.v1';

export const defaultSettings: Settings = { theme: 'system', textSize: 1, dailyGoal: 40, askConfidence: true, secPerQ: 108, target: 65 };

const empty = (): State => ({
  attempts: {},
  flags: {},
  notes: {},
  daily: {},
  calib: { guess: { n: 0, c: 0 }, unsure: { n: 0, c: 0 }, sure: { n: 0, c: 0 } },
  active: null,
  history: [],
  settings: { ...defaultSettings },
});

function load(): State {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s && typeof s === 'object') {
      const base = empty();
      return { ...base, ...s, settings: { ...base.settings, ...(s.settings || {}) }, calib: { ...base.calib, ...(s.calib || {}) } };
    }
  } catch {
    /* fall through */
  }
  return empty();
}

let state: State = load();
const listeners = new Set<() => void>();
let saveTimer: number | undefined;

function persist() {
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('Could not save progress', e);
    }
  }, 150);
}
window.addEventListener('beforeunload', () => {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ }
});

export function getState() { return state; }

export function setState(fn: (s: State) => State) {
  state = fn(state);
  persist();
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore(subscribe, () => sel(state));
}

export function replaceState(next: unknown) {
  const base = empty();
  const s = next as Partial<State>;
  if (!s || typeof s !== 'object' || typeof s.attempts !== 'object') throw new Error('This file is not a Lumen backup.');
  setState(() => ({ ...base, ...s, settings: { ...base.settings, ...(s.settings || {}) } } as State));
}

export function resetAll() {
  setState((s) => ({ ...empty(), settings: s.settings }));
}

// ---------- date helpers ----------
export function dayKey(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export function dayIndex(d = new Date()) {
  return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000);
}

// ---------- spaced repetition (Leitner-style) ----------
const INTERVALS = [1, 3, 7, 16, 35, 75];

export function schedule(prev: Attempt | undefined, correct: boolean, conf: Conf | undefined, today = dayIndex()) {
  let box = prev?.box ?? 0;
  if (!correct) box = 0;
  else if (conf === 'guess') box = Math.max(0, prev ? box : 0);
  else if (conf === 'sure') box = Math.min(5, (prev ? box + 2 : 2));
  else box = Math.min(5, prev ? box + 1 : 1);
  const days = !correct ? 1 : INTERVALS[box] ?? 75;
  return { box, due: today + days };
}

/** Record a graded answer into attempts, daily totals and calibration. */
export function recordAnswer(s: State, qid: string, pick: number, correct: boolean, conf: Conf | undefined, ms: number): State {
  const prev = s.attempts[qid];
  const { box, due } = schedule(prev, correct, conf);
  const attempt: Attempt = {
    n: (prev?.n ?? 0) + 1,
    c: (prev?.c ?? 0) + (correct ? 1 : 0),
    last: correct,
    pick,
    conf,
    at: Date.now(),
    box,
    due,
    sw: (prev?.sw ?? 0) + (conf === 'sure' && !correct ? 1 : 0),
  };
  const k = dayKey();
  const d = s.daily[k] ?? { n: 0, c: 0, ms: 0 };
  const calib = conf ? { ...s.calib, [conf]: { n: s.calib[conf].n + 1, c: s.calib[conf].c + (correct ? 1 : 0) } } : s.calib;
  return {
    ...s,
    attempts: { ...s.attempts, [qid]: attempt },
    daily: { ...s.daily, [k]: { n: d.n + 1, c: d.c + (correct ? 1 : 0), ms: d.ms + Math.min(ms, 15 * 60000) } },
    calib,
  };
}

export function toggleFlag(qid: string) {
  setState((s) => {
    const flags = { ...s.flags };
    if (flags[qid]) delete flags[qid];
    else flags[qid] = 1;
    return { ...s, flags };
  });
}

export function setNote(qid: string, text: string) {
  setState((s) => {
    const notes = { ...s.notes };
    if (text.trim()) notes[qid] = text;
    else delete notes[qid];
    return { ...s, notes };
  });
}

export function updateSettings(patch: Partial<Settings>) {
  setState((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
}

export function streak(daily: Record<string, Day>): number {
  let n = 0;
  const d = new Date();
  if (!daily[dayKey(d)]) d.setDate(d.getDate() - 1); // today not started yet doesn't break the streak
  while (daily[dayKey(d)]?.n) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}
