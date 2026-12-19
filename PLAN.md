# Lumen: MRCP Part 1 practice app (plan)

## 0. Ground rules
- **The question files are read-only.** The build script only *reads* `Question Formatter/*.json`
  and writes a derived bundle inside `mrcp-practice-app/`. It never writes anywhere else.
  A checksum of all 127 original files is taken before the build and verified afterwards.
- Static site, no backend, no login. All progress lives in the browser (localStorage) and can be
  exported and imported as a backup file.
- Past papers are left out (they have no answers or explanations).

## 1. What the data looks like (from my audit)
| | |
|---|---|
| Topic banks | 23 specialties, 5,288 questions (Question Formatter = cleaned copies) |
| Per question | stem, 5 options (1 has 4), correct answer, explanation |
| Tables | ~1,800 markdown lab tables inside stems |
| Images | ~970 questions, **always placed after the lead-in**. Many are explanation figures, and their filenames reveal the answer |
| Quirks | `× 109/l` (lost superscript), `kg/m2`, 30 explanations with flattened tab tables + "Full Screen", 9 duplicate stems |

## 2. How the evidence says students should practise
1. **Retrieval practice:** answer first, then read the explanation. Students should never see the answer before committing.
2. **Spaced repetition:** missed questions come back after growing intervals (1 → 3 → 7 → 16 → 35 days).
   Questions answered *confidently but wrongly* are prioritised, because those are the dangerous misconceptions.
3. **Confidence rating:** a one-tap "Guess / Unsure / Sure" before submitting builds metacognition
   and powers a calibration chart.
4. **Interleaving:** mixed-topic sessions and a blueprint-weighted mock beat block practice for exam transfer.
5. **Exam realism:** MRCP Part 1 = 2 × 100 best-of-five questions in 3 h each (≈ 108 s per question),
   no negative marking. The timed mode mirrors this.
6. **Error-driven review:** a mistakes notebook, flags and personal notes turn every miss into a study item.

## 3. Features
**Home / Today**
- Greeting, study streak, questions today against a daily goal, "Due for review" count with a one-tap start
- Continue an unfinished session
- Weakest 3 topics (lowest accuracy with at least 5 answered), each with a one-tap drill

**Practice builder**
- Choose topics (grouped as Clinical sciences / Clinical specialties), select all or none
- Pool: Unseen, Incorrect, Flagged, Due for review, All
- Count (10/20/40/100/custom), random order
- Mode: **Tutor** (instant feedback) or **Timed exam** (108 s per question, review at the end)
- Presets: "Quick 10", "Mock paper (100, blueprint-weighted)", "Review mistakes"

**Question player** (the core experience)
- Clean reading column, stem with styled lab tables (abnormal-looking values stay as written)
- Options A–E: click or press `A–E`/`1–5`, right-click or `X` to strike out (elimination)
- Confidence chips (optional, toggled in settings)
- Submit → correct/incorrect state, explanation, "figures & tables" revealed after answering
- Images that the stem actually refers to are shown up front; the rest wait until after answering (spoiler-safe)
- Flag (`F`), personal note (`N`), question navigator grid, previous/next (`←`/`→`), `Enter` to submit or go on
- Timer in exam mode; pause; end session
- Text size control, light/dark theme

**Results**
- Score, time per question, per-topic breakdown, confidence breakdown
- Review list (all / incorrect / flagged) that reopens any question in review mode

**Progress**
- Coverage and accuracy per topic (bars), accuracy over time (last 30 days),
  confidence calibration (how often "Sure" is actually right), review-queue forecast (next 7 days)

**Library**
- Full-text search across stems, options and explanations; filter by topic and status
- Saved lists: Flagged, Notes, Mistakes

**Settings**
- Theme, text size, daily goal, confidence prompt on/off, timer per question
- Export/import progress (JSON), reset progress

## 4. Design direction
Calm and clinical, built for long reading sessions. No gradients, no emoji or glassmorphism.
- Warm paper background (`#F7F5F0`) with deep ink text, one accent (deep teal), plus semantic green and red for feedback only
- Inter for the UI, Source Serif 4 for question stems (long-form readability), bundled offline
- Max reading width ~72ch, generous line height, keyboard-first, visible focus states, AA contrast
- Dark mode is a true warm dark, not an inverted grey

## 5. Architecture
```
mrcp-practice-app/
  scripts/build-data.mjs    read-only: Question Formatter/*.json → public/data/bank.js
  src/
    data/      types, topic metadata (groups, blueprint weights), bank loader
    lib/       markdown-lite renderer, spaced repetition, storage, stats, session builder
    state/     store (React context + localStorage persistence)
    components/ Sidebar, QuestionView, Options, Explanation, charts…
    pages/     Home, Practice, Session, Results, Progress, Library, Settings
```
- Vite + React + TypeScript, no UI kit (hand-written CSS with design tokens)
- Build produces `dist/` with a single inlined JS/CSS `index.html` + `data/bank.js` (classic script),
  so it **opens by double-click** (file://) and also deploys to any static host
- Data transformation at build time (derived bundle only): stable IDs (hash of stem), dedupe,
  split stem / lead-in / trailing media, superscripts, rebuild tab tables, strip "Full Screen"

## 6. Spaced repetition rule (Leitner-style)
| Outcome | Next box | Interval |
|---|---|---|
| Wrong (any confidence) | box 0 | 1 day (sure-but-wrong sorted first) |
| Right + Guess | stays | same interval |
| Right + Unsure/none | +1 | 1, 3, 7, 16, 35 days |
| Right + Sure | +2 | |
Only questions seen at least once enter the queue. Box ≥ 5 = "mastered".

## 7. Execution order
1. Scaffold project, install deps
2. Build-data script + verification stats
3. Core libs (render, SRS, storage, session)
4. Pages and components
5. Type-check, production build, smoke test in a headless browser
6. Re-verify checksums of the original files
