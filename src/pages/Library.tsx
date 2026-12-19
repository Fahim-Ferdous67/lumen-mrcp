import { useDeferredValue, useMemo, useState } from 'react';
import { Icon } from '../components/Icon';
import { blocksText, LETTERS, preview, questions, topicById, topics, type Question } from '../lib/bank';
import { shuffle, startSession } from '../lib/session';
import { useStore } from '../lib/store';

type Status = 'all' | 'unseen' | 'incorrect' | 'correct' | 'flagged' | 'notes';

let index: string[] | null = null;
function searchIndex() {
  if (!index) index = questions.map((q) => `${blocksText(q.s)} ${q.o.join(' ')} ${blocksText(q.e)}`.toLowerCase());
  return index;
}

// remember filters while navigating to a question and back
const memo = { query: '', topic: 'all', status: 'all' as Status, limit: 40 };

export function Library() {
  const s = useStore((x) => x);
  const [query, setQuery] = useState(memo.query);
  const [topic, setTopic] = useState(memo.topic);
  const [status, setStatus] = useState<Status>(memo.status);
  const [limit, setLimit] = useState(memo.limit);
  const dq = useDeferredValue(query);
  Object.assign(memo, { query, topic, status, limit });

  const results = useMemo(() => {
    const terms = dq.toLowerCase().split(/\s+/).filter(Boolean);
    const idx = terms.length ? searchIndex() : null;
    const out: Question[] = [];
    questions.forEach((q, i) => {
      if (topic !== 'all' && q.t !== topic) return;
      const a = s.attempts[q.id];
      if (status === 'unseen' && a) return;
      if (status === 'incorrect' && (!a || a.last)) return;
      if (status === 'correct' && (!a || !a.last)) return;
      if (status === 'flagged' && !s.flags[q.id]) return;
      if (status === 'notes' && !s.notes[q.id]) return;
      if (idx && !terms.every((t) => idx[i].includes(t))) return;
      out.push(q);
    });
    return out;
  }, [dq, topic, status, s.attempts, s.flags, s.notes]);

  const statuses: { id: Status; label: string; n?: number }[] = [
    { id: 'all', label: 'All' },
    { id: 'unseen', label: 'Unseen' },
    { id: 'incorrect', label: 'Incorrect' },
    { id: 'correct', label: 'Correct' },
    { id: 'flagged', label: 'Flagged', n: Object.keys(s.flags).length },
    { id: 'notes', label: 'With notes', n: Object.keys(s.notes).length },
  ];

  return (
    <div className="page library">
      <header className="page-head">
        <p className="eyebrow">Library</p>
        <h1>Find any question</h1>
        <p className="lede">Search stems, options and explanations. Try a drug, a sign or a syndrome, e.g. <button type="button" className="link" onClick={() => setQuery('teardrop')}>teardrop</button>, <button type="button" className="link" onClick={() => setQuery('lithium')}>lithium</button>, <button type="button" className="link" onClick={() => setQuery('HLA-B27')}>HLA-B27</button>.</p>
      </header>

      <div className="search-bar">
        <Icon name="library" />
        <input
          type="search"
          value={query}
          placeholder="Search 5,000+ questions…"
          onChange={(e) => { setQuery(e.target.value); setLimit(40); }}
          aria-label="Search questions"
          autoFocus
        />
        <select value={topic} onChange={(e) => { setTopic(e.target.value); setLimit(40); }} aria-label="Topic">
          <option value="all">All topics</option>
          {topics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </div>
      <div className="tabs wrap">
        {statuses.map((x) => (
          <button key={x.id} type="button" className={status === x.id ? 'on' : ''} onClick={() => { setStatus(x.id); setLimit(40); }}>
            {x.label}{x.n != null && <em>{x.n}</em>}
          </button>
        ))}
      </div>

      <div className="lib-summary">
        <span className="muted">{results.length.toLocaleString()} question{results.length === 1 ? '' : 's'}</span>
        {results.length > 0 && (
          <button type="button" className="btn small" onClick={() => startSession({ title: query ? `Search: “${query}”` : 'Library selection', mode: 'tutor', qs: shuffle(results).slice(0, 40) })}>
            <Icon name="play" size={14} /> Practise {Math.min(40, results.length)} of these
          </button>
        )}
      </div>

      <ul className="lib-list">
        {results.slice(0, limit).map((q) => {
          const a = s.attempts[q.id];
          return (
            <li key={q.id}>
              <a href={`#/q/${q.id}`}>
                <span className={`dot ${!a ? 'unseen' : a.last ? 'right' : 'wrong'}`} aria-label={!a ? 'Unseen' : a.last ? 'Correct' : 'Incorrect'}>
                  {a ? <Icon name={a.last ? 'check' : 'x'} size={12} /> : null}
                </span>
                <span className="rtext">
                  <span>{preview(q, 170)}</span>
                  <small className="muted">
                    {topicById.get(q.t)?.name}
                    {a && <> · answered {a.n}× · last pick {LETTERS[a.pick]}</>}
                    {s.notes[q.id] && <> · <Icon name="note" size={12} /> note</>}
                  </small>
                </span>
                {s.flags[q.id] && <Icon name="flag" size={14} className="flag-ic" />}
              </a>
            </li>
          );
        })}
      </ul>
      {results.length > limit && (
        <button type="button" className="btn ghost block" onClick={() => setLimit((l) => l + 60)}>Show more</button>
      )}
      {!results.length && <p className="empty-note">Nothing matches. Try fewer words or another filter.</p>}
    </div>
  );
}
