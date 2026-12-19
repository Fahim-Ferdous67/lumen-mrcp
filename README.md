# Lumen: MRCP Part 1 practice

## Open it
Double-click **`dist/index.html`**. It runs straight from disk; no server or internet needed
(only the question images are loaded from the web).

To share with your group, upload the whole **`dist/`** folder (`index.html` + `data/bank.js`)
to any static host: Netlify Drop, Vercel, GitHub Pages, Hostinger, or a shared drive.

## What's inside
- 5,250 questions from 23 topics, read from `../Question Formatter/*.json`
  (9 duplicate stems and 24 broken scrapes, whose "question" was only Pastest's answer-review panel, are skipped)
- Tutor mode, timed exam mode (108 s per question), blueprint-weighted mock papers
- Spaced repetition (1 → 3 → 7 → 16 → 35 days), confidence rating, sure-but-wrong prioritised
- Flags, notes, strike-through, keyboard shortcuts (`?` in a session), search across the whole bank
- Progress: coverage and accuracy per topic, 30-day activity, calibration, review forecast
- Light and dark themes, 4 text sizes, mobile layout
- Progress is stored in the browser; use Settings → Export backup to move it

## Website (GitHub Pages)
Every push to `main` builds and publishes the site with `.github/workflows/deploy.yml`.
One-time setup in the repo: **Settings → Pages → Source: GitHub Actions**.
The site asks search engines not to index it (`noindex` + `robots.txt`), but anyone with the link can open it.

## Rebuild (only needed if the question files change)
```bash
npm install
npm run build      # regenerates data/bank.js from the question files, then builds dist/
npm run dev        # live development server
```
`scripts/build-data.mjs` only **reads** the question files and writes inside this folder.
It never modifies, moves or deletes anything in the question folders.

## Notes
- Images that follow the question's final line are shown **after** answering, because many are
  explanation figures whose filenames give the answer away. The 4 questions whose stem points
  at them ("listed in the table below") show them up front.
- Topic weights for mock papers are approximate (based on published MRCP Part 1 guides) and
  live in `TOPICS` in `scripts/build-data.mjs`.
