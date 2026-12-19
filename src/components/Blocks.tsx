// Renders question/explanation content blocks (paragraphs, tables, images, lists).
import { useState } from 'react';
import type { Block } from '../lib/bank';

function Paragraph({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <p>
      {lines.map((l, i) => (
        <span key={i}>
          {i > 0 && <br />}
          {l}
        </span>
      ))}
    </p>
  );
}

function Img({ src, onZoom }: { src: string; onZoom: (s: string) => void }) {
  const [failed, setFailed] = useState(false);
  if (failed)
    return (
      <div className="img-missing">
        <span>Image couldn't load</span>
        <small>It is hosted online. Check your connection.</small>
      </div>
    );
  return (
    <button type="button" className="figure" onClick={() => onZoom(src)} aria-label="Enlarge image">
      <img src={src} alt="Question figure" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
    </button>
  );
}

export function Lightbox({ src, onClose }: { src: string | null; onClose: () => void }) {
  if (!src) return null;
  return (
    <div className="lightbox" role="dialog" aria-modal="true" onClick={onClose}>
      <img src={src} alt="Enlarged figure" referrerPolicy="no-referrer" />
      <button type="button" className="lightbox-close" onClick={onClose} aria-label="Close">Close · Esc</button>
    </div>
  );
}

export function Blocks({ blocks, onZoom }: { blocks: Block[]; onZoom?: (s: string) => void }) {
  const zoom = onZoom ?? (() => {});
  const imgs: string[] = [];
  const out: JSX.Element[] = [];
  const flushImgs = (key: string) => {
    if (!imgs.length) return;
    out.push(
      <div key={key} className={`figures n${Math.min(imgs.length, 3)}`}>
        {imgs.splice(0).map((u, j) => <Img key={u + j} src={u} onZoom={zoom} />)}
      </div>,
    );
  };
  blocks.forEach((b, i) => {
    if (b.k === 'i') { imgs.push(b.u); return; }
    flushImgs('f' + i);
    if (b.k === 'p') out.push(<Paragraph key={i} text={b.x} />);
    else if (b.k === 'l') {
      const L = b.o ? 'ol' : 'ul';
      out.push(<L key={i}>{b.x.map((x, j) => <li key={j}>{x}</li>)}</L>);
    } else if (b.k === 't') {
      const hasHead = b.h.some((h) => h.trim());
      out.push(
        <div key={i} className="table-wrap">
          <table>
            {b.c && <caption>{b.c}</caption>}
            {hasHead && (
              <thead>
                <tr>{b.h.map((h, j) => <th key={j}>{h}</th>)}</tr>
              </thead>
            )}
            <tbody>
              {b.r.map((r, j) => (
                <tr key={j}>{r.map((c, k) => <td key={k}>{c}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
    }
  });
  flushImgs('end');
  return <>{out}</>;
}
