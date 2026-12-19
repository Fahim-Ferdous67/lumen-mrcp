import { useEffect, useRef, useState } from 'react';
import { Blocks, Lightbox } from './Blocks';
import { Icon } from './Icon';
import { LETTERS, topicById, type Question } from '../lib/bank';
import { setNote, toggleFlag, useStore, type Conf } from '../lib/store';

export const CONFS: { id: Conf; label: string; key: string }[] = [
  { id: 'guess', label: 'Guessing', key: 'G' },
  { id: 'unsure', label: 'Unsure', key: 'U' },
  { id: 'sure', label: 'Sure', key: 'S' },
];

interface Props {
  q: Question;
  index?: number;
  total?: number;
  picked?: number;
  struck?: number[];
  revealed: boolean;
  conf?: Conf;
  askConf?: boolean;
  onPick?: (i: number) => void;
  onStrike?: (i: number) => void;
  onConf?: (c: Conf | undefined) => void;
  examMode?: boolean;
}

export function QuestionCard({ q, index, total, picked, struck = [], revealed, conf, askConf, onPick, onStrike, onConf, examMode }: Props) {
  const [zoom, setZoom] = useState<string | null>(null);
  const flagged = useStore((s) => !!s.flags[q.id]);
  const topic = topicById.get(q.t);
  const correct = picked === q.a;
  const expRef = useRef<HTMLDivElement>(null);
  const prevRevealed = useRef(revealed);

  useEffect(() => {
    if (revealed && !prevRevealed.current && expRef.current) {
      // bring the verdict into view without jumping past the options
      const r = expRef.current.getBoundingClientRect();
      if (r.top > window.innerHeight * 0.8) window.scrollBy({ top: r.top - window.innerHeight * 0.45, behavior: 'smooth' });
    }
    prevRevealed.current = revealed;
  }, [revealed]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setZoom(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <article className="qcard" aria-label={`Question ${index != null ? index + 1 : ''}`}>
      <div className="qmeta">
        {index != null && total != null && <span className="qnum">Question {index + 1} <span className="muted">of {total}</span></span>}
        <span className="topic-tag">{topic?.name}</span>
        {flagged && <span className="flag-tag"><Icon name="flag" size={13} /> Flagged</span>}
      </div>

      <div className="stem">
        <Blocks blocks={q.s} onZoom={setZoom} />
        {q.m && q.f && (
          <div className="stem-media">
            <Blocks blocks={q.m} onZoom={setZoom} />
          </div>
        )}
      </div>

      <ol className={`options${revealed ? ' revealed' : ''}`} role="radiogroup" aria-label="Answer options">
        {q.o.map((o, i) => {
          const isPicked = picked === i;
          const isStruck = struck.includes(i);
          let state = '';
          if (revealed) {
            if (i === q.a) state = 'correct';
            else if (isPicked) state = 'wrong';
            else state = 'dim';
          } else if (isPicked) state = 'picked';
          return (
            <li key={i} className={`option ${state}${isStruck && !revealed ? ' struck' : ''}`}>
              <button
                type="button"
                role="radio"
                aria-checked={isPicked}
                disabled={revealed || !onPick}
                onClick={() => onPick?.(i)}
                onContextMenu={(e) => { if (onStrike && !revealed) { e.preventDefault(); onStrike(i); } }}
              >
                <span className="letter">{LETTERS[i]}</span>
                <span className="otext">{o}</span>
                {revealed && i === q.a && <span className="verdict-icon good"><Icon name="check" size={16} /></span>}
                {revealed && isPicked && i !== q.a && <span className="verdict-icon bad"><Icon name="x" size={16} /></span>}
              </button>
              {onStrike && !revealed && (
                <button type="button" className="strike-btn" onClick={() => onStrike(i)} title={isStruck ? 'Restore option' : 'Cross out option (Shift + letter)'} aria-label={isStruck ? `Restore option ${LETTERS[i]}` : `Cross out option ${LETTERS[i]}`}>
                  <Icon name={isStruck ? 'review' : 'x'} size={14} />
                </button>
              )}
            </li>
          );
        })}
      </ol>

      {askConf && !revealed && onConf && (
        <div className="confidence" role="radiogroup" aria-label="How confident are you?">
          <span className="muted tiny">How sure are you?</span>
          {CONFS.map((c) => (
            <button key={c.id} type="button" role="radio" aria-checked={conf === c.id} className={`chip${conf === c.id ? ' on' : ''} c-${c.id}`} onClick={() => onConf(conf === c.id ? undefined : c.id)}>
              {c.label} <kbd>{c.key}</kbd>
            </button>
          ))}
        </div>
      )}

      {revealed && (
        <div className="explain" ref={expRef}>
          {picked != null ? (
            <div className={`verdict ${correct ? 'good' : 'bad'}`}>
              <Icon name={correct ? 'check' : 'x'} size={20} />
              <div>
                <strong>{correct ? 'Correct' : 'Not quite'}</strong>
                <span>
                  {correct ? `${LETTERS[q.a]}. ${q.o[q.a]}` : <>You chose {LETTERS[picked]}. The answer is <b>{LETTERS[q.a]}. {q.o[q.a]}</b></>}
                  {conf === 'sure' && !correct && <em className="sure-wrong"> · You were sure. This one is prioritised for review.</em>}
                  {conf === 'guess' && correct && <em className="muted"> · Lucky guess? It stays in review until you know it.</em>}
                </span>
              </div>
            </div>
          ) : (
            <div className="verdict neutral">
              <Icon name="eye" size={20} />
              <div>
                <strong>{examMode ? 'Not answered' : 'Answer'}</strong>
                <span>{LETTERS[q.a]}. {q.o[q.a]}</span>
              </div>
            </div>
          )}
          <div className="explain-body">
            <h4>Explanation</h4>
            <Blocks blocks={q.e} onZoom={setZoom} />
            {q.m && !q.f && (
              <div className="explain-media">
                <h4>Figures &amp; tables</h4>
                <Blocks blocks={q.m} onZoom={setZoom} />
              </div>
            )}
          </div>
          <NoteBox qid={q.id} flagged={flagged} />
        </div>
      )}
      <Lightbox src={zoom} onClose={() => setZoom(null)} />
    </article>
  );
}

export function NoteBox({ qid, flagged, autoFocus }: { qid: string; flagged: boolean; autoFocus?: boolean }) {
  const saved = useStore((s) => s.notes[qid] ?? '');
  const [open, setOpen] = useState(!!saved || !!autoFocus);
  const [text, setText] = useState(saved);
  useEffect(() => { setText(saved); setOpen(!!saved || !!autoFocus); }, [qid]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="notebox">
      <div className="notebox-actions">
        <button type="button" className={`btn small ghost${flagged ? ' on' : ''}`} onClick={() => toggleFlag(qid)}>
          <Icon name="flag" size={15} /> {flagged ? 'Flagged' : 'Flag'}
        </button>
        {!open && (
          <button type="button" className="btn small ghost" onClick={() => setOpen(true)}>
            <Icon name="note" size={15} /> Add a note
          </button>
        )}
      </div>
      {open && (
        <label className="note-field">
          <span className="tiny muted">Your note. Write the one thing to remember next time.</span>
          <textarea
            value={text}
            autoFocus={autoFocus}
            rows={3}
            placeholder="e.g. Teardrop cells + massive spleen + normal WCC = myelofibrosis, not CML"
            onChange={(e) => setText(e.target.value)}
            onBlur={() => setNote(qid, text)}
            onKeyDown={(e) => e.stopPropagation()}
          />
          <span className="tiny muted">{text !== saved ? 'Saves when you click away' : saved ? 'Saved' : ''}</span>
        </label>
      )}
    </div>
  );
}
