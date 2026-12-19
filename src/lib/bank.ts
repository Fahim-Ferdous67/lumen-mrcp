// Question bank types + loader. The bank is produced by scripts/build-data.mjs.

export type Block =
  | { k: 'p'; x: string }
  | { k: 't'; h: string[]; r: string[][]; c?: string }
  | { k: 'i'; u: string }
  | { k: 'l'; o: boolean; x: string[] };

export interface Question {
  id: string;
  t: string; // topic id
  s: Block[]; // stem, ends with the lead-in
  o: string[]; // options
  a: number; // index of the correct option
  e: Block[]; // explanation
  m?: Block[]; // figures/tables that followed the lead-in
  f?: 1; // show m before answering (stem refers to it)
}

export interface Topic {
  id: string;
  name: string;
  group: 'science' | 'specialty';
  weight: number; // approx. questions per 200 in the real exam
  count: number;
}

interface BankFile { v: number; builtAt: string; topics: Topic[]; questions: Question[] }

declare global { interface Window { __BANK__?: BankFile } }

const raw: BankFile = window.__BANK__ ?? { v: 0, builtAt: '', topics: [], questions: [] };

export const bankLoaded = raw.questions.length > 0;
export const topics: Topic[] = [...raw.topics].sort((a, b) => a.name.localeCompare(b.name));
export const questions: Question[] = raw.questions;
export const byId = new Map(questions.map((q) => [q.id, q]));
export const topicById = new Map(topics.map((t) => [t.id, t]));
export const byTopic = new Map<string, Question[]>();
for (const q of questions) {
  if (!byTopic.has(q.t)) byTopic.set(q.t, []);
  byTopic.get(q.t)!.push(q);
}

export const GROUPS: { id: Topic['group']; label: string; blurb: string }[] = [
  { id: 'specialty', label: 'Clinical specialties', blurb: 'Diagnosis and management across medicine' },
  { id: 'science', label: 'Clinical sciences', blurb: 'Basic science, statistics and mechanisms' },
];

export const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

/** Plain text of a question for search and previews. */
export function blocksText(blocks: Block[]): string {
  return blocks
    .map((b) => (b.k === 'p' ? b.x : b.k === 'l' ? b.x.join(' ') : b.k === 't' ? [...b.h, ...b.r.flat()].join(' ') : ''))
    .join(' ');
}

export function leadIn(q: Question): string {
  for (let i = q.s.length - 1; i >= 0; i--) {
    const b = q.s[i];
    if (b.k === 'p') return b.x.split('\n').pop() ?? b.x;
  }
  return '';
}

export function preview(q: Question, n = 140): string {
  const s = q.s.filter((b) => b.k === 'p').map((b) => (b.k === 'p' ? b.x : '')).join(' ').replace(/\s+/g, ' ');
  return s.length > n ? s.slice(0, n).replace(/\s\S*$/, '') + '…' : s;
}
