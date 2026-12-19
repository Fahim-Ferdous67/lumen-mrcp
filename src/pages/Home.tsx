import { Icon } from '../components/Icon';
import { Meter, Ring } from '../components/Charts';
import { questions, topicById, topics } from '../lib/bank';
import { dueQueue, mockPaper, pct, poolFor, sessionScore, shuffle, startSession, topicStats } from '../lib/session';
import { dayKey, streak, useStore } from '../lib/store';

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'Late night revision' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

export function Home() {
  const s = useStore((x) => x);
  const today = s.daily[dayKey()] ?? { n: 0, c: 0, ms: 0 };
  const goal = s.settings.dailyGoal;
  const due = dueQueue(s);
  const st = topicStats(s);
  const seen = Object.keys(s.attempts).length;
  const correct = Object.values(s.attempts).filter((a) => a.last).length;
  const run = streak(s.daily);
  const sureWrong = due.filter((q) => { const a = s.attempts[q.id]; return a.conf === 'sure' && !a.last; }).length;
  const allTopicIds = topics.map((t) => t.id);

  const weak = [...st.values()]
    .filter((t) => t.seen >= 5 && t.acc != null)
    .sort((a, b) => (a.acc! - b.acc!) || b.seen - a.seen)
    .slice(0, 3);
  const untouched = [...st.values()].filter((t) => t.seen === 0);
  const unseenLeft = questions.length - seen;
  const mistakes = poolFor(allTopicIds, 'incorrect', s);

  const quick = () => startSession({ title: 'Quick 10 · mixed', mode: 'tutor', qs: shuffle(poolFor(allTopicIds, unseenLeft ? 'unseen' : 'all', s)).slice(0, 10) });
  const review = () => startSession({ title: 'Spaced review', mode: 'tutor', qs: due.slice(0, 50) });
  const mock = () => startSession({ title: 'Mock paper · 100 questions', mode: 'exam', qs: mockPaper(100, s) });
  const drill = (id: string) => {
    const pool = poolFor([id], 'incorrect', s);
    const fresh = shuffle(poolFor([id], 'unseen', s));
    const qs = shuffle([...pool, ...fresh]).slice(0, 20);
    startSession({ title: `${topicById.get(id)?.name} · focused drill`, mode: 'tutor', qs: qs.length ? qs : shuffle(poolFor([id], 'all', s)).slice(0, 20) });
  };
  const last = s.history[0];
  const lastScore = last ? sessionScore(last) : null;

  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">{new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <h1>{greeting()}.</h1>
        <p className="lede">
          {seen === 0
            ? `${questions.length.toLocaleString()} best-of-five questions across ${topics.length} topics. Start with ten and see where you stand.`
            : due.length
              ? `You have ${due.length} question${due.length === 1 ? '' : 's'} due for review. Clear them first: spaced recall is where retention is built.`
              : `Review queue clear. A good time for new material.`}
        </p>
      </header>

      {s.active && (
        <a className="resume-banner" href="#/session">
          <div>
            <span className="eyebrow">Unfinished session</span>
            <strong>{s.active.title}</strong>
            <span className="muted">
              {Object.values(s.active.answers).filter((a) => a.p != null).length} of {s.active.qids.length} answered · {s.active.mode === 'exam' ? 'Timed exam' : 'Tutor'}
            </span>
          </div>
          <span className="btn primary">Resume <Icon name="arrow" size={16} /></span>
        </a>
      )}

      <section className="today-grid">
        <div className="card today-goal">
          <Ring value={today.n / goal} size={104}>
            <strong>{today.n}</strong>
            <small>of {goal}</small>
          </Ring>
          <div>
            <h3>Today</h3>
            <p className="muted">{today.n ? `${pct(today.c / today.n)} correct so far` : 'No questions yet today'}</p>
            <p className="streak"><Icon name="flame" size={16} /> {run} day{run === 1 ? '' : 's'} streak</p>
          </div>
        </div>

        <div className={`card due-card${due.length ? ' has-due' : ''}`}>
          <div>
            <h3>Due for review</h3>
            <p className="big-num">{due.length}</p>
            <p className="muted">
              {due.length ? (sureWrong ? `${sureWrong} of them you got wrong while feeling sure. Those come first.` : 'Missed questions plus ones due to be refreshed.') : 'Nothing due. Missed questions return here automatically.'}
            </p>
          </div>
          <button type="button" className="btn primary" disabled={!due.length} onClick={review}>
            <Icon name="review" size={16} /> Start review{due.length > 50 ? ' (50)' : ''}
          </button>
        </div>

        <div className="card overall">
          <h3>Overall</h3>
          <dl className="kv">
            <div><dt>Answered</dt><dd>{seen.toLocaleString()}<small> / {questions.length.toLocaleString()}</small></dd></div>
            <div><dt>Accuracy</dt><dd>{pct(seen ? correct / seen : null)}</dd></div>
            <div><dt>Mistakes to fix</dt><dd>{mistakes.length}</dd></div>
          </dl>
          <Meter value={seen / questions.length} label="Bank coverage" />
          <p className="tiny muted">{pct(seen / questions.length, 1)} of the bank covered</p>
        </div>
      </section>

      <section>
        <h2 className="section-title">Start studying</h2>
        <div className="actions-grid">
          <button type="button" className="action" onClick={quick}>
            <span className="action-icon"><Icon name="play" /></span>
            <strong>Quick 10</strong>
            <span>Ten mixed {unseenLeft ? 'unseen ' : ''}questions with instant feedback.</span>
          </button>
          <button type="button" className="action" onClick={mock}>
            <span className="action-icon"><Icon name="clock" /></span>
            <strong>Mock paper</strong>
            <span>100 questions weighted like the real exam. 3 hours, marked at the end.</span>
          </button>
          <button type="button" className="action" disabled={!mistakes.length} onClick={() => startSession({ title: 'Mistakes', mode: 'tutor', qs: shuffle(mistakes).slice(0, 30) })}>
            <span className="action-icon"><Icon name="target" /></span>
            <strong>Fix mistakes</strong>
            <span>{mistakes.length ? `Retry up to 30 of your ${mistakes.length} missed questions.` : 'Questions you get wrong collect here.'}</span>
          </button>
          <a className="action" href="#/practice">
            <span className="action-icon"><Icon name="practice" /></span>
            <strong>Custom session</strong>
            <span>Choose topics, pool, size and mode.</span>
          </a>
        </div>
      </section>

      <section className="two-col">
        <div>
          <h2 className="section-title">Needs attention</h2>
          {weak.length ? (
            <ul className="weak-list">
              {weak.map((t) => (
                <li key={t.id}>
                  <div>
                    <strong>{topicById.get(t.id)?.name}</strong>
                    <span className="muted">{pct(t.acc)} correct over {t.seen} answered</span>
                  </div>
                  <button type="button" className="btn small" onClick={() => drill(t.id)}>Drill 20</button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty-note">Answer at least 5 questions in a topic and your weakest areas will appear here.</p>
          )}
          {untouched.length > 0 && seen > 0 && (
            <p className="tiny muted" style={{ marginTop: 12 }}>
              Not started yet: {untouched.slice(0, 4).map((t) => topicById.get(t.id)?.name).join(', ')}{untouched.length > 4 ? ` and ${untouched.length - 4} more` : ''}.
            </p>
          )}
        </div>
        <div>
          <h2 className="section-title">Last session</h2>
          {last && lastScore ? (
            <a className="card last-session" href={`#/results/${last.id}`}>
              <div>
                <strong>{last.title}</strong>
                <span className="muted">{new Date(last.finishedAt ?? last.startedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</span>
              </div>
              <div className="score-pill">{lastScore.correct}/{lastScore.answered}</div>
            </a>
          ) : (
            <p className="empty-note">Finished sessions appear here with a full review.</p>
          )}
        </div>
      </section>
    </div>
  );
}
