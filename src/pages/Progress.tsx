import { useMemo, useState } from 'react';
import { Columns, Meter } from '../components/Charts';
import { questions, topicById, topics } from '../lib/bank';
import { pct, sessionScore, topicStats, type TopicStat } from '../lib/session';
import { dayIndex, dayKey, useStore } from '../lib/store';

type Sort = 'name' | 'acc' | 'coverage';

export function Progress() {
  const s = useStore((x) => x);
  const [sort, setSort] = useState<Sort>('acc');
  const [showTable, setShowTable] = useState(false);
  const st = useMemo(() => topicStats(s), [s]);
  const attempts = Object.values(s.attempts);
  const seen = attempts.length;
  const correct = attempts.filter((a) => a.last).length;
  const mastered = attempts.filter((a) => a.box >= 4).length;
  const totalMs = Object.values(s.daily).reduce((n, d) => n + d.ms, 0);
  const totalAnswers = Object.values(s.daily).reduce((n, d) => n + d.n, 0);

  const days = useMemo(() => {
    const out = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const v = s.daily[dayKey(d)] ?? { n: 0, c: 0, ms: 0 };
      out.push({
        label: d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }),
        value: v.n,
        tip: v.n ? `${v.n} answered · ${pct(v.c / v.n)} correct` : 'No practice',
      });
    }
    return out;
  }, [s.daily]);

  const forecast = useMemo(() => {
    const today = dayIndex();
    const out = [];
    for (let i = 0; i < 7; i++) {
      const n = attempts.filter((a) => (i === 0 ? a.due <= today : a.due === today + i)).length;
      const d = new Date();
      d.setDate(d.getDate() + i);
      out.push({ label: i === 0 ? 'Today' : d.toLocaleDateString(undefined, { weekday: 'short' }), value: n, tip: `${n} question${n === 1 ? '' : 's'} due` });
    }
    return out;
  }, [attempts]);

  const rows = [...st.values()].sort((a: TopicStat, b: TopicStat) => {
    if (sort === 'name') return topicById.get(a.id)!.name.localeCompare(topicById.get(b.id)!.name);
    if (sort === 'coverage') return a.seen / a.total - b.seen / b.total;
    return (a.acc ?? 2) - (b.acc ?? 2);
  });

  const calib = (['guess', 'unsure', 'sure'] as const).map((c) => ({
    label: c === 'guess' ? 'Guessing' : c === 'unsure' ? 'Unsure' : 'Sure',
    value: s.calib[c].n ? (s.calib[c].c / s.calib[c].n) * 100 : 0,
    tip: s.calib[c].n ? `${s.calib[c].c}/${s.calib[c].n} correct` : 'No answers yet',
  }));
  const hasCalib = (['guess', 'unsure', 'sure'] as const).some((c) => s.calib[c].n > 0);

  return (
    <div className="page progress">
      <header className="page-head">
        <p className="eyebrow">Progress</p>
        <h1>How you're doing</h1>
        <p className="lede">Accuracy is based on your latest attempt at each question, so fixing a mistake counts.</p>
      </header>

      <section className="kpis">
        <div className="kpi"><span>Questions done</span><strong>{seen.toLocaleString()}</strong><small>of {questions.length.toLocaleString()}</small></div>
        <div className="kpi"><span>Current accuracy</span><strong>{pct(seen ? correct / seen : null)}</strong><small>{correct.toLocaleString()} correct</small></div>
        <div className="kpi"><span>Mastered</span><strong>{mastered.toLocaleString()}</strong><small>right across spaced reviews</small></div>
        <div className="kpi"><span>Study time</span><strong>{Math.floor(totalMs / 3600000)}<small className="unit">h </small>{Math.floor((totalMs % 3600000) / 60000)}<small className="unit">m</small></strong><small>{totalAnswers.toLocaleString()} answers in total</small></div>
      </section>

      <section className="two-col charts">
        <div className="card">
          <h3>Questions answered · last 30 days</h3>
          <Columns data={days} every={7} ariaLabel="Questions answered per day over the last 30 days" />
        </div>
        <div className="card">
          <h3>Review forecast · next 7 days</h3>
          <Columns data={forecast} ariaLabel="Questions coming due for review over the next 7 days" />
        </div>
      </section>

      <section className="card calib">
        <div>
          <h3>Confidence calibration</h3>
          <p className="muted small">
            When you say <b>Sure</b>, you should be right nearly every time. If "Sure" accuracy is low, you have confident misconceptions,
            and those cost the most marks on exam day.
          </p>
        </div>
        {hasCalib ? (
          <Columns data={calib} max={100} height={120} ariaLabel="Accuracy by confidence level, in percent" />
        ) : (
          <p className="empty-note">Rate your confidence while answering to build this chart.</p>
        )}
      </section>

      <section>
        <div className="review-head">
          <h2 className="section-title">Topics</h2>
          <div className="tabs">
            {(['acc', 'coverage', 'name'] as Sort[]).map((x) => (
              <button key={x} type="button" className={sort === x ? 'on' : ''} onClick={() => setSort(x)}>
                {x === 'acc' ? 'Weakest first' : x === 'coverage' ? 'Least covered' : 'A–Z'}
              </button>
            ))}
            <button type="button" className={showTable ? 'on' : ''} onClick={() => setShowTable((v) => !v)}>Table</button>
          </div>
        </div>
        {showTable ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Topic</th><th className="num">Done</th><th className="num">Total</th><th className="num">Accuracy</th><th className="num">Mastered</th><th className="num">Due</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}><td>{topicById.get(r.id)?.name}</td><td className="num">{r.seen}</td><td className="num">{r.total}</td><td className="num">{pct(r.acc)}</td><td className="num">{r.mastered}</td><td className="num">{r.due}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <ul className="topic-progress">
            {rows.map((r) => (
              <li key={r.id}>
                <div className="tp-name">
                  <strong>{topicById.get(r.id)?.name}</strong>
                  <span className="muted tiny">{topics.find((t) => t.id === r.id)?.group === 'science' ? 'Clinical science' : 'Specialty'}</span>
                </div>
                <div className="tp-bar">
                  <span className="tiny muted">Covered {r.seen}/{r.total}</span>
                  <Meter value={r.seen / r.total} label="Coverage" />
                </div>
                <div className={`tp-acc ${r.acc == null ? '' : r.acc >= 0.7 ? 'good-t' : r.acc < 0.5 ? 'bad-t' : 'warn-t'}`}>{pct(r.acc)}</div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="section-title">Session history</h2>
        {s.history.length ? (
          <ul className="history">
            {s.history.map((h) => {
              const sc = sessionScore(h);
              return (
                <li key={h.id}>
                  <a href={`#/results/${h.id}`}>
                    <span>
                      <strong>{h.title}</strong>
                      <small className="muted">{new Date(h.finishedAt ?? h.startedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })} · {h.mode === 'exam' ? 'Timed' : 'Tutor'}</small>
                    </span>
                    <span className="score-pill">{sc.correct}/{sc.answered} · {pct(sc.answered ? sc.correct / sc.answered : null)}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="empty-note">No finished sessions yet.</p>
        )}
      </section>
    </div>
  );
}
