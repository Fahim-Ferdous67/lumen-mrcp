import { useEffect, useRef, useState } from 'react';
import { Icon } from '../components/Icon';
import { QuestionCard } from '../components/QuestionCard';
import { byId, LETTERS } from '../lib/bank';
import { recordAnswer, setState, useStore, type Conf } from '../lib/store';

/** One question on its own (from the Library). Answering here counts towards progress. */
export function QuestionPage({ id }: { id: string }) {
  const q = byId.get(id);
  const prev = useStore((s) => s.attempts[id]);
  const askConf = useStore((s) => s.settings.askConfidence);
  const [picked, setPicked] = useState<number | undefined>();
  const [struck, setStruck] = useState<number[]>([]);
  const [conf, setConf] = useState<Conf | undefined>();
  const [revealed, setRevealed] = useState(false);
  const started = useRef(Date.now());

  useEffect(() => { setPicked(undefined); setStruck([]); setConf(undefined); setRevealed(false); started.current = Date.now(); }, [id]);

  const submit = () => {
    if (!q || picked == null || revealed) return;
    setState((s) => recordAnswer(s, q.id, picked, picked === q.a, conf, Date.now() - started.current));
    setRevealed(true);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!q || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey) return;
      const k = e.key.toLowerCase();
      const i = LETTERS.slice(0, q.o.length).map((l) => l.toLowerCase()).indexOf(k);
      if (i >= 0 && !revealed) { e.preventDefault(); if (e.shiftKey) setStruck((x) => (x.includes(i) ? x.filter((y) => y !== i) : [...x, i])); else setPicked(i); }
      else if (k === 'enter') submit();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!q) return <div className="page"><h1>Question not found</h1><a href="#/library">Back to Library</a></div>;

  return (
    <div className="page single">
      <div className="single-head">
        <a href="#/library" className="btn ghost small"><Icon name="left" size={14} /> Library</a>
        {prev && !revealed && (
          <span className="muted tiny">
            You've answered this {prev.n}× · last time {prev.last ? 'correct' : 'incorrect'}
          </span>
        )}
      </div>
      <QuestionCard
        q={q}
        picked={picked}
        struck={struck}
        revealed={revealed}
        conf={conf}
        askConf={askConf}
        onPick={setPicked}
        onStrike={(i) => setStruck((x) => (x.includes(i) ? x.filter((y) => y !== i) : [...x, i]))}
        onConf={setConf}
      />
      <div className="single-actions">
        {!revealed ? (
          <>
            <button type="button" className="btn ghost" onClick={() => setRevealed(true)}>Just show the answer</button>
            <button type="button" className="btn primary" disabled={picked == null} onClick={submit}>Submit <kbd>↵</kbd></button>
          </>
        ) : (
          <>
            <button type="button" className="btn ghost" onClick={() => { setPicked(undefined); setStruck([]); setConf(undefined); setRevealed(false); started.current = Date.now(); }}>
              <Icon name="review" size={16} /> Try again
            </button>
            <a className="btn primary" href="#/library">Back to Library</a>
          </>
        )}
      </div>
    </div>
  );
}
