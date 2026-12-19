import { useMemo, useState } from 'react';
import { Icon } from '../components/Icon';
import { Meter, Ring } from '../components/Charts';
import { QuestionCard } from '../components/QuestionCard';
import { byId, LETTERS, preview, topicById, type Question } from '../lib/bank';
import { fmtDuration, pct, sessionScore, startSession } from '../lib/session';
import { useStore } from '../lib/store';

type Filter = 'all' | 'wrong' | 'right' | 'skipped' | 'flagged';

export function Results({ id }: { id: string }) {
  const sess = useStore((s) => s.history.find((h) => h.id === id));
  const flags = useStore((s) => s.flags);
  const targetPct = useStore((s) => s.settings.target);
  const [filter, setFilter] = useState<Filter>('all');
  const [open, setOpen] = useState<string | null>(null);

  const data = useMemo(() => {
    if (!sess) return null;
    const score = sessionScore(sess);
    const byTopic = new Map<string, { n: number; c: number }>();
    const byConf = { guess: { n: 0, c: 0 }, unsure: { n: 0, c: 0 }, sure: { n: 0, c: 0 } };
    for (const qid of sess.qids) {
      const q = byId.get(qid);
      const a = sess.answers[qid];
      if (!q || a?.p == null) continue;
      const t = byTopic.get(q.t) ?? { n: 0, c: 0 };
      t.n++;
      if (a.p === q.a) t.c++;
      byTopic.set(q.t, t);
      if (a.conf) { byConf[a.conf].n++; if (a.p === q.a) byConf[a.conf].c++; }
    }
    return { score, byTopic: [...byTopic.entries()].sort((x, y) => x[1].c / x[1].n - y[1].c / y[1].n), byConf };
  }, [sess]);

  if (!sess || !data)
    return (
      <div className="page">
        <h1>Session not found</h1>
        <p><a href="#/">Back to Today</a></p>
      </div>
    );

  const { score } = data;
  const acc = score.answered ? score.correct / score.answered : 0;
  const qs = sess.qids.map((qid) => byId.get(qid)).filter(Boolean) as Question[];
  const status = (q: Question) => {
    const a = sess.answers[q.id];
    return a?.p == null ? 'skipped' : a.p === q.a ? 'right' : 'wrong';
  };
  const list = qs.filter((q) => filter === 'all' || (filter === 'flagged' ? flags[q.id] : status(q) === filter));
  const wrong = qs.filter((q) => status(q) !== 'right');
  const counts = { all: qs.length, wrong: qs.filter((q) => status(q) === 'wrong').length, right: score.correct, skipped: qs.filter((q) => status(q) === 'skipped').length, flagged: qs.filter((q) => flags[q.id]).length };

  const target = targetPct / 100;
  const verdict = acc >= target + 0.05 ? `Comfortably above your ${targetPct}% target.` : acc >= target ? `Just over your ${targetPct}% target. Keep going.` : `Below your ${targetPct}% target for now. The misses below are where the marks are.`;

  return (
    <div className="page results">
      <header className="page-head">
        <p className="eyebrow">{sess.mode === 'exam' ? 'Timed exam' : 'Tutor session'} · {new Date(sess.finishedAt ?? sess.startedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</p>
        <h1>{sess.title}</h1>
      </header>

      <section className="result-hero card">
        <Ring value={acc} size={132} stroke={10}>
          <strong>{pct(acc)}</strong>
          <small>{score.correct} / {score.answered}</small>
        </Ring>
        <div className="result-facts">
          <p className="verdict-line">{score.answered ? verdict : 'No questions were answered.'}</p>
          <dl className="kv">
            <div><dt>Answered</dt><dd>{score.answered}<small> / {score.total}</small></dd></div>
            <div><dt>Time</dt><dd>{fmtDuration(sess.elapsedSec)}</dd></div>
            <div><dt>Per question</dt><dd>{score.answered ? `${Math.round(score.ms / 1000 / score.answered)} s` : '—'}</dd></div>
          </dl>
          <div className="row-gap">
            {wrong.length > 0 && (
              <button type="button" className="btn primary" onClick={() => startSession({ title: `Retry · ${sess.title}`, mode: 'tutor', qs: wrong })}>
                <Icon name="review" size={16} /> Retry {counts.wrong ? `${counts.wrong} incorrect` : ''}{counts.wrong && counts.skipped ? ' + ' : ''}{counts.skipped ? `${counts.skipped} unanswered` : ''}
              </button>
            )}
            <a className="btn ghost" href="#/">Back to Today</a>
          </div>
        </div>
      </section>

      <section className="two-col">
        <div>
          <h2 className="section-title">By topic</h2>
          <ul className="topic-results">
            {data.byTopic.map(([t, v]) => (
              <li key={t}>
                <div className="tr-head"><span>{topicById.get(t)?.name}</span><span className="num">{v.c}/{v.n}</span></div>
                <Meter value={v.c / v.n} tone={v.c / v.n >= 0.7 ? 'good' : v.c / v.n < 0.5 ? 'bad' : 'warn'} label={`${topicById.get(t)?.name} accuracy`} />
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="section-title">Confidence vs. result</h2>
          {Object.values(data.byConf).some((x) => x.n) ? (
            <ul className="conf-results">
              {(['sure', 'unsure', 'guess'] as const).map((c) => {
                const v = data.byConf[c];
                return (
                  <li key={c}>
                    <span className="conf-name">{c === 'sure' ? 'Sure' : c === 'unsure' ? 'Unsure' : 'Guessing'}</span>
                    <span className="num">{v.n ? `${v.c}/${v.n} correct (${pct(v.c / v.n)})` : '—'}</span>
                  </li>
                );
              })}
              {data.byConf.sure.n > data.byConf.sure.c && (
                <li className="callout">
                  {data.byConf.sure.n - data.byConf.sure.c} answer{data.byConf.sure.n - data.byConf.sure.c === 1 ? ' was' : 's were'} wrong despite feeling sure. These are misconceptions, not gaps, and they come back first in review.
                </li>
              )}
            </ul>
          ) : (
            <p className="empty-note">Rate your confidence before answering to see how well-calibrated you are.</p>
          )}
        </div>
      </section>

      <section>
        <div className="review-head">
          <h2 className="section-title">Review answers</h2>
          <div className="tabs" role="tablist">
            {(['all', 'wrong', 'right', 'skipped', 'flagged'] as Filter[]).map((f) => (
              <button key={f} type="button" role="tab" aria-selected={filter === f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)} disabled={!counts[f] && f !== 'all'}>
                {f === 'all' ? 'All' : f === 'wrong' ? 'Incorrect' : f === 'right' ? 'Correct' : f === 'skipped' ? 'Unanswered' : 'Flagged'} <em>{counts[f]}</em>
              </button>
            ))}
          </div>
        </div>
        <ol className="review-list">
          {list.map((q) => {
            const i = sess.qids.indexOf(q.id);
            const a = sess.answers[q.id];
            const st = status(q);
            const isOpen = open === q.id;
            return (
              <li key={q.id} className={`review-item ${st}${isOpen ? ' open' : ''}`}>
                <button type="button" className="review-row" onClick={() => setOpen(isOpen ? null : q.id)} aria-expanded={isOpen}>
                  <span className={`dot ${st}`} aria-label={st}>{st === 'right' ? <Icon name="check" size={13} /> : st === 'wrong' ? <Icon name="x" size={13} /> : '–'}</span>
                  <span className="rnum">{i + 1}</span>
                  <span className="rtext">
                    <span>{preview(q, 120)}</span>
                    <small className="muted">
                      {topicById.get(q.t)?.name} · Answer {LETTERS[q.a]}{a?.p != null && a.p !== q.a ? ` · you chose ${LETTERS[a.p]}` : ''}
                    </small>
                  </span>
                  {flags[q.id] && <Icon name="flag" size={14} className="flag-ic" />}
                  <Icon name={isOpen ? 'left' : 'right'} size={16} className={`chev${isOpen ? ' rot' : ''}`} />
                </button>
                {isOpen && (
                  <div className="review-body">
                    <QuestionCard q={q} picked={a?.p} conf={a?.conf} revealed examMode={sess.mode === 'exam'} />
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
