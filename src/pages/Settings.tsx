import { useRef, useState } from 'react';
import { Icon } from '../components/Icon';
import { dayKey, getState, replaceState, resetAll, updateSettings, useStore } from '../lib/store';

export function SettingsPage() {
  const st = useStore((s) => s.settings);
  const answered = useStore((s) => Object.keys(s.attempts).length);
  const [msg, setMsg] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  const exportData = () => {
    const blob = new Blob([JSON.stringify(getState(), null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `lumen-progress-${dayKey()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    setMsg('Backup downloaded.');
  };
  const importData = async (f: File) => {
    try {
      replaceState(JSON.parse(await f.text()));
      setMsg('Progress restored from backup.');
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Could not read that file.');
    }
  };

  return (
    <div className="page settings">
      <header className="page-head">
        <p className="eyebrow">Settings</p>
        <h1>Make it yours</h1>
      </header>

      <section className="card setting-group">
        <h3>Appearance</h3>
        <div className="setting">
          <div><strong>Theme</strong><p className="muted tiny">Dark mode is easier on the eyes for late sessions.</p></div>
          <div className="seg">
            {(['system', 'light', 'dark'] as const).map((t) => (
              <button key={t} type="button" className={st.theme === t ? 'on' : ''} onClick={() => updateSettings({ theme: t })}>{t[0].toUpperCase() + t.slice(1)}</button>
            ))}
          </div>
        </div>
        <div className="setting">
          <div><strong>Question text size</strong><p className="muted tiny">Applies to stems, options and explanations.</p></div>
          <div className="seg">
            {['S', 'M', 'L', 'XL'].map((l, i) => (
              <button key={l} type="button" className={st.textSize === i ? 'on' : ''} onClick={() => updateSettings({ textSize: i })}>{l}</button>
            ))}
          </div>
        </div>
      </section>

      <section className="card setting-group">
        <h3>Studying</h3>
        <div className="setting">
          <div><strong>Daily goal</strong><p className="muted tiny">Questions per day. 40–60 a day covers the bank in about four months.</p></div>
          <div className="seg">
            {[20, 40, 60, 100].map((n) => (
              <button key={n} type="button" className={st.dailyGoal === n ? 'on' : ''} onClick={() => updateSettings({ dailyGoal: n })}>{n}</button>
            ))}
          </div>
        </div>
        <div className="setting">
          <div><strong>Target score</strong><p className="muted tiny">Results are compared against this. Pick something a little above the pass mark.</p></div>
          <div className="seg">
            {[55, 60, 65, 70, 75].map((n) => (
              <button key={n} type="button" className={st.target === n ? 'on' : ''} onClick={() => updateSettings({ target: n })}>{n}%</button>
            ))}
          </div>
        </div>
        <div className="setting">
          <div><strong>Ask for confidence</strong><p className="muted tiny">Rate Guessing / Unsure / Sure before submitting. Sure-but-wrong answers are reviewed first.</p></div>
          <label className="switch">
            <input type="checkbox" checked={st.askConfidence} onChange={(e) => updateSettings({ askConfidence: e.target.checked })} />
            <span aria-hidden="true" />
            <span className="sr-only">Ask for confidence</span>
          </label>
        </div>
        <div className="setting">
          <div><strong>Time per question in exam mode</strong><p className="muted tiny">The real paper allows 108 s (100 questions in 3 hours).</p></div>
          <div className="seg">
            {[72, 90, 108, 130].map((n) => (
              <button key={n} type="button" className={st.secPerQ === n ? 'on' : ''} onClick={() => updateSettings({ secPerQ: n })}>{n}s</button>
            ))}
          </div>
        </div>
      </section>

      <section className="card setting-group">
        <h3>Your data</h3>
        <p className="muted small">Progress is saved in this browser only ({answered.toLocaleString()} questions answered). Export a backup to move it to another device or browser.</p>
        <div className="row-gap">
          <button type="button" className="btn" onClick={exportData}><Icon name="download" size={16} /> Export backup</button>
          <button type="button" className="btn" onClick={() => file.current?.click()}><Icon name="upload" size={16} /> Import backup</button>
          <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) importData(f); e.target.value = ''; }} />
          <button type="button" className="btn danger-ghost" onClick={() => setConfirmReset(true)}>Reset all progress</button>
        </div>
        {msg && <p className="toast-inline" role="status">{msg}</p>}
      </section>

      <section className="card setting-group">
        <h3>About</h3>
        <p className="muted small">
          Lumen uses retrieval practice (answer before you see the explanation), spaced repetition (missed questions return after 1, 3, 7, 16 and 35 days)
          and confidence rating to make every question count. The question files on disk are only read, never modified.
        </p>
      </section>

      {confirmReset && (
        <div className="modal-back" onClick={() => setConfirmReset(false)}>
          <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <h2>Reset all progress?</h2>
            <p>This erases answers, flags, notes, history and the review schedule in this browser. Export a backup first if you might want it back.</p>
            <div className="modal-actions">
              <button type="button" className="btn ghost" onClick={() => setConfirmReset(false)}>Cancel</button>
              <button type="button" className="btn danger" onClick={() => { resetAll(); setConfirmReset(false); setMsg('Progress reset.'); }}>Erase progress</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
