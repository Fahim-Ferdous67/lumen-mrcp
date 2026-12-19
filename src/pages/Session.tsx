import { useCallback, useEffect, useRef, useState } from 'react';
import { Icon } from '../components/Icon';
import { CONFS, QuestionCard } from '../components/QuestionCard';
import { byId, LETTERS } from '../lib/bank';
import { addTime, finishSession, fmtDuration, goTo, pick, setConf, strike, submit, tickElapsed } from '../lib/session';
import { toggleFlag, useStore } from '../lib/store';

export function SessionPage() {
  const a = useStore((s) => s.active)!;
  const flags = useStore((s) => s.flags);
  const askConf = useStore((s) => s.settings.askConfidence);
  const [navOpen, setNavOpen] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [paused, setPaused] = useState(false);
  const [showKeys, setShowKeys] = useState(false);
  const [elapsed, setElapsed] = useState(a.elapsedSec);
  const elapsedRef = useRef(a.elapsedSec);
  const committed = useRef(a.elapsedSec);

  const qid = a.qids[a.cur];
  const q = byId.get(qid)!;
  const ans = a.answers[qid] ?? {};
  const exam = a.mode === 'exam';
  const revealed = !exam && !!ans.done;
  const answeredCount = a.qids.filter((id) => a.answers[id]?.p != null).length;
  const remaining = a.limitSec != null ? a.limitSec - elapsed : null;

  // ---- per-question time tracking ----
  const qStart = useRef(Date.now());
  useEffect(() => {
    qStart.current = Date.now();
    return () => { if (!paused) addTime(qid, Date.now() - qStart.current); };
  }, [qid, paused]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- session clock (committed to the store every 10 s) ----
  useEffect(() => {
    if (paused) return;
    const t = window.setInterval(() => {
      if (document.hidden) return;
      elapsedRef.current += 1;
      setElapsed(elapsedRef.current);
      if (elapsedRef.current - committed.current >= 10) {
        tickElapsed(elapsedRef.current - committed.current);
        committed.current = elapsedRef.current;
      }
    }, 1000);
    return () => window.clearInterval(t);
  }, [paused]);
  const flushClock = useCallback(() => {
    if (elapsedRef.current > committed.current) {
      tickElapsed(elapsedRef.current - committed.current);
      committed.current = elapsedRef.current;
    }
  }, []);
  useEffect(() => flushClock, [flushClock]);

  const end = useCallback(() => {
    addTime(qid, Date.now() - qStart.current);
    qStart.current = Date.now();
    flushClock();
    const id = finishSession();
    location.hash = id ? `#/results/${id}` : '#/';
  }, [qid, flushClock]);

  // time up in exam mode
  useEffect(() => {
    if (remaining != null && remaining <= 0) end();
  }, [remaining, end]);

  const primary = useCallback(() => {
    if (!exam && ans.p != null && !ans.done) {
      addTime(qid, Date.now() - qStart.current);
      qStart.current = Date.now();
      submit(qid);
      return;
    }
    if (a.cur < a.qids.length - 1) goTo(a.cur + 1);
    else setConfirmEnd(true);
  }, [exam, ans.p, ans.done, qid, a.cur, a.qids.length]);

  // ---- keyboard ----
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (confirmEnd || paused) { if (e.key === 'Escape') { setConfirmEnd(false); setPaused(false); } return; }
      const k = e.key.toLowerCase();
      const letter = LETTERS.slice(0, q.o.length).map((l) => l.toLowerCase()).indexOf(k);
      const num = /^[1-6]$/.test(k) ? Number(k) - 1 : -1;
      const idx = letter >= 0 ? letter : num < q.o.length ? num : -1;
      if (idx >= 0 && !revealed) {
        e.preventDefault();
        if (e.shiftKey) strike(qid, idx);
        else pick(qid, idx);
        return;
      }
      if (k === 'enter') { e.preventDefault(); primary(); }
      else if (k === 'arrowright') goTo(a.cur + 1);
      else if (k === 'arrowleft') goTo(a.cur - 1);
      else if (k === 'f') toggleFlag(qid);
      else if (k === 'g' || k === 'u' || k === 's') {
        if (!revealed && askConf) { const c = CONFS.find((x) => x.key.toLowerCase() === k)!.id; setConf(qid, ans.conf === c ? undefined : c); }
      } else if (k === 'm') setNavOpen((v) => !v);
      else if (k === '?') setShowKeys((v) => !v);
      else if (k === 'escape') { setNavOpen(false); setShowKeys(false); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [q, qid, revealed, primary, a.cur, askConf, ans.conf, confirmEnd, paused]);

  useEffect(() => { window.scrollTo(0, 0); }, [a.cur]);

  const primaryLabel = !exam && ans.p != null && !ans.done ? 'Submit' : a.cur < a.qids.length - 1 ? 'Next' : 'Finish';
  const unanswered = a.qids.length - answeredCount;
  const flaggedInSession = a.qids.filter((id) => flags[id]).length;
  const tutorCorrect = a.qids.filter((id) => a.answers[id]?.done && a.answers[id]?.p === byId.get(id)?.a).length;
  const tutorDone = a.qids.filter((id) => a.answers[id]?.done).length;

  return (
    <div className="session">
      <header className="session-bar">
        <a className="icon-btn" href="#/" title="Leave (progress is kept)" aria-label="Leave session" onClick={() => { addTime(qid, Date.now() - qStart.current); flushClock(); }}>
          <Icon name="left" />
        </a>
        <div className="session-title">
          <strong>{a.title}</strong>
          <span className="muted">{exam ? 'Timed exam' : 'Tutor'} · {answeredCount}/{a.qids.length} answered{!exam && tutorDone ? ` · ${tutorCorrect}/${tutorDone} correct` : ''}</span>
        </div>
        <div className="session-progress" aria-hidden="true">
          <div style={{ width: `${(answeredCount / a.qids.length) * 100}%` }} />
        </div>
        <div className={`timer${remaining != null && remaining < 300 ? ' low' : ''}`} title={exam ? 'Time remaining' : 'Time elapsed'}>
          <Icon name="clock" size={16} />
          <span>{fmtDuration(remaining ?? elapsed)}</span>
        </div>
        <button type="button" className="icon-btn" onClick={() => setPaused(true)} title="Pause" aria-label="Pause"><Icon name="pause" /></button>
        <button type="button" className={`icon-btn${navOpen ? ' on' : ''}`} onClick={() => setNavOpen((v) => !v)} title="Question map (M)" aria-label="Question map"><Icon name="grid" /></button>
        <button type="button" className="btn small" onClick={() => setConfirmEnd(true)}>End</button>
      </header>

      <div className={`session-body${navOpen ? ' with-nav' : ''}`}>
        <div className="session-main">
          <QuestionCard
            q={q}
            index={a.cur}
            total={a.qids.length}
            picked={ans.p}
            struck={ans.struck}
            revealed={revealed}
            conf={ans.conf}
            askConf={askConf}
            onPick={(i) => pick(qid, i)}
            onStrike={(i) => strike(qid, i)}
            onConf={(c) => setConf(qid, c)}
          />
        </div>

        {navOpen && (
          <aside className="navigator" aria-label="Question map">
            <div className="nav-head">
              <strong>Question map</strong>
              <button type="button" className="icon-btn" onClick={() => setNavOpen(false)} aria-label="Close map"><Icon name="x" size={16} /></button>
            </div>
            <div className="nav-grid">
              {a.qids.map((id, i) => {
                const x = a.answers[id];
                const qq = byId.get(id)!;
                let cls = '';
                if (x?.done && !exam) cls = x.p === qq.a ? 'good' : 'bad';
                else if (x?.p != null) cls = 'answered';
                return (
                  <button key={id} type="button" className={`nav-cell ${cls}${i === a.cur ? ' cur' : ''}`} onClick={() => goTo(i)} aria-label={`Question ${i + 1}`}>
                    {i + 1}
                    {flags[id] && <span className="nav-flag" />}
                  </button>
                );
              })}
            </div>
            <ul className="nav-legend tiny">
              <li><span className="nav-cell answered" /> Answered</li>
              {!exam && <li><span className="nav-cell good" /> Correct</li>}
              {!exam && <li><span className="nav-cell bad" /> Incorrect</li>}
              <li><span className="nav-cell"><span className="nav-flag" /></span> Flagged</li>
            </ul>
          </aside>
        )}
      </div>

      <footer className="session-foot">
        <div className="foot-inner">
          <button type="button" className="btn ghost" disabled={a.cur === 0} onClick={() => goTo(a.cur - 1)}>
            <Icon name="left" size={16} /> <span className="hide-sm">Previous</span>
          </button>
          <button type="button" className={`btn ghost${flags[qid] ? ' on' : ''}`} onClick={() => toggleFlag(qid)} title="Flag (F)">
            <Icon name="flag" size={16} /> <span className="hide-sm">{flags[qid] ? 'Flagged' : 'Flag'}</span>
          </button>
          <button type="button" className="btn ghost hide-sm" onClick={() => setShowKeys(true)} title="Keyboard shortcuts (?)">
            <Icon name="keyboard" size={16} />
          </button>
          <div className="spacer" />
          {exam && ans.p == null && <span className="tiny muted hide-sm">Pick an answer or move on</span>}
          <button
            type="button"
            className="btn primary wide"
            disabled={!exam && ans.p == null && !ans.done}
            onClick={primary}
          >
            {primaryLabel} <kbd>↵</kbd>
          </button>
        </div>
      </footer>

      {confirmEnd && (
        <div className="modal-back" onClick={() => setConfirmEnd(false)}>
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="end-title" onClick={(e) => e.stopPropagation()}>
            <h2 id="end-title">{exam ? 'Submit paper?' : 'End session?'}</h2>
            <p>
              {unanswered > 0 ? <>{unanswered} question{unanswered === 1 ? ' is' : 's are'} unanswered and won't be marked.</> : 'All questions answered.'}
              {flaggedInSession > 0 && <> You flagged {flaggedInSession}.</>}
              {!exam && a.qids.some((id) => a.answers[id]?.p != null && !a.answers[id]?.done) && <> Picked-but-unsubmitted answers will be marked now.</>}
            </p>
            <div className="modal-actions">
              <button type="button" className="btn ghost" onClick={() => setConfirmEnd(false)}>Keep going</button>
              <button type="button" className="btn primary" onClick={end} autoFocus>{exam ? 'Submit and see results' : 'End and see results'}</button>
            </div>
          </div>
        </div>
      )}

      {paused && (
        <div className="pause-screen" role="dialog" aria-modal="true">
          <div>
            <p className="eyebrow">Paused</p>
            <h2>{fmtDuration(remaining ?? elapsed)} {exam ? 'left' : 'elapsed'}</h2>
            <p className="muted">The clock is stopped and the question is hidden.</p>
            <button type="button" className="btn primary" onClick={() => setPaused(false)} autoFocus><Icon name="play" size={16} /> Resume</button>
          </div>
        </div>
      )}

      {showKeys && (
        <div className="modal-back" onClick={() => setShowKeys(false)}>
          <div className="modal keys" role="dialog" aria-modal="true" aria-label="Keyboard shortcuts" onClick={(e) => e.stopPropagation()}>
            <h2>Keyboard shortcuts</h2>
            <dl>
              <div><dt><kbd>A</kbd>–<kbd>E</kbd> or <kbd>1</kbd>–<kbd>5</kbd></dt><dd>Choose an option</dd></div>
              <div><dt><kbd>Shift</kbd> + letter</dt><dd>Cross out an option (or right-click it)</dd></div>
              <div><dt><kbd>G</kbd> <kbd>U</kbd> <kbd>S</kbd></dt><dd>Confidence: guessing, unsure, sure</dd></div>
              <div><dt><kbd>Enter</kbd></dt><dd>Submit, then next</dd></div>
              <div><dt><kbd>←</kbd> <kbd>→</kbd></dt><dd>Previous / next question</dd></div>
              <div><dt><kbd>F</kbd></dt><dd>Flag for later</dd></div>
              <div><dt><kbd>M</kbd></dt><dd>Question map</dd></div>
            </dl>
            <button type="button" className="btn primary block" onClick={() => setShowKeys(false)}>Got it</button>
          </div>
        </div>
      )}
    </div>
  );
}
