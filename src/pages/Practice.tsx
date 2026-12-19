import { useMemo, useState } from 'react';
import { Icon } from '../components/Icon';
import { Meter } from '../components/Charts';
import { GROUPS, topicById, topics } from '../lib/bank';
import { fmtDuration, mockPaper, pct, POOLS, poolFor, shuffle, startSession, topicStats, type Pool } from '../lib/session';
import { useStore, type Mode } from '../lib/store';

const SIZES = [10, 20, 40, 60, 100];

export function Practice() {
  const s = useStore((x) => x);
  const st = useMemo(() => topicStats(s), [s]);
  const [sel, setSel] = useState<Set<string>>(() => new Set(topics.map((t) => t.id)));
  const [pool, setPool] = useState<Pool>('unseen');
  const [size, setSize] = useState(20);
  const [mode, setMode] = useState<Mode>('tutor');

  const ids = [...sel];
  const counts = useMemo(() => Object.fromEntries(POOLS.map((p) => [p.id, poolFor(ids, p.id, s).length])) as Record<Pool, number>, [s, sel]);
  const available = counts[pool];
  const n = Math.min(size, available);

  const toggle = (id: string) => setSel((prev) => { const x = new Set(prev); x.has(id) ? x.delete(id) : x.add(id); return x; });
  const setGroup = (g: string, on: boolean) => setSel((prev) => {
    const x = new Set(prev);
    topics.filter((t) => t.group === g).forEach((t) => (on ? x.add(t.id) : x.delete(t.id)));
    return x;
  });

  const start = () => {
    const qs = shuffle(poolFor(ids, pool, s)).slice(0, n);
    const name = ids.length === 1 ? topicById.get(ids[0])!.name : ids.length === topics.length ? 'All topics' : `${ids.length} topics`;
    startSession({ title: `${name} · ${POOLS.find((p) => p.id === pool)!.label.toLowerCase()}`, mode, qs });
  };

  return (
    <div className="page practice">
      <header className="page-head">
        <p className="eyebrow">Practice</p>
        <h1>Build a session</h1>
        <p className="lede">Mixing topics makes practice feel harder, but it transfers better to the exam than doing one topic at a time.</p>
      </header>

      <div className="presets">
        <button type="button" className="preset" onClick={() => startSession({ title: 'Mock paper · 100 questions', mode: 'exam', qs: mockPaper(100, s) })}>
          <Icon name="clock" /><div><strong>Full mock paper</strong><span>100 Qs · blueprint-weighted · 3 h timer</span></div>
        </button>
        <button type="button" className="preset" onClick={() => startSession({ title: 'Half mock · 50 questions', mode: 'exam', qs: mockPaper(50, s) })}>
          <Icon name="clock" /><div><strong>Half mock</strong><span>50 Qs · 90 min timer</span></div>
        </button>
      </div>

      <div className="builder">
        <section className="builder-topics">
          {GROUPS.map((g) => {
            const list = topics.filter((t) => t.group === g.id);
            const allOn = list.every((t) => sel.has(t.id));
            return (
              <div key={g.id} className="topic-group">
                <div className="topic-group-head">
                  <div>
                    <h2>{g.label}</h2>
                    <p className="muted tiny">{g.blurb}</p>
                  </div>
                  <button type="button" className="link" onClick={() => setGroup(g.id, !allOn)}>{allOn ? 'Clear' : 'Select all'}</button>
                </div>
                <div className="topic-grid">
                  {list.map((t) => {
                    const ts = st.get(t.id)!;
                    const on = sel.has(t.id);
                    return (
                      <label key={t.id} className={`topic-chip${on ? ' on' : ''}`}>
                        <input type="checkbox" checked={on} onChange={() => toggle(t.id)} />
                        <span className="check" aria-hidden="true"><Icon name="check" size={13} /></span>
                        <span className="topic-body">
                          <span className="topic-name">{t.name}</span>
                          <span className="topic-meta">
                            {ts.seen}/{t.count} done{ts.acc != null && <> · <b className={ts.acc >= 0.7 ? 'good-t' : ts.acc < 0.5 ? 'bad-t' : ''}>{pct(ts.acc)}</b></>}
                          </span>
                          <Meter value={ts.seen / t.count} label={`${t.name} coverage`} />
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </section>

        <aside className="builder-panel card">
          <h3>Question pool</h3>
          <div className="pool-list" role="radiogroup" aria-label="Question pool">
            {POOLS.map((p) => (
              <button key={p.id} type="button" role="radio" aria-checked={pool === p.id} className={`pool${pool === p.id ? ' on' : ''}`} onClick={() => setPool(p.id)} title={p.hint}>
                <span>{p.label}</span>
                <em>{counts[p.id].toLocaleString()}</em>
              </button>
            ))}
          </div>

          <h3>Number of questions</h3>
          <div className="seg">
            {SIZES.map((x) => (
              <button key={x} type="button" className={size === x ? 'on' : ''} onClick={() => setSize(x)}>{x}</button>
            ))}
          </div>

          <h3>Mode</h3>
          <div className="mode-list">
            <button type="button" className={`mode${mode === 'tutor' ? ' on' : ''}`} onClick={() => setMode('tutor')}>
              <strong>Tutor</strong>
              <span>See the answer and explanation after each question.</span>
            </button>
            <button type="button" className={`mode${mode === 'exam' ? ' on' : ''}`} onClick={() => setMode('exam')}>
              <strong>Timed exam</strong>
              <span>{Math.round(s.settings.secPerQ)} s per question, marked at the end, like the real paper.</span>
            </button>
          </div>

          <div className="start-summary">
            <p>
              <strong>{n}</strong> question{n === 1 ? '' : 's'} from {sel.size} topic{sel.size === 1 ? '' : 's'}
              {mode === 'exam' && <> · {fmtDuration(n * s.settings.secPerQ)} limit</>}
            </p>
            {available < size && available > 0 && <p className="tiny muted">Only {available} match this pool.</p>}
          </div>
          <button type="button" className="btn primary block" disabled={!n} onClick={start}>
            Start session <Icon name="arrow" size={16} />
          </button>
          {!n && <p className="tiny muted center">{sel.size ? 'No questions match. Try another pool.' : 'Select at least one topic.'}</p>}
        </aside>
      </div>
    </div>
  );
}
