// Builds public/data/bank.js from the cleaned question files.
// READ-ONLY with respect to the question files: this script never writes outside this app folder.
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = resolve(APP, '..', 'Question Formatter');
const OUT = join(APP, 'public', 'data');

// file name -> topic metadata. weight = approximate questions per 200 (MRCP Part 1 blueprint, approximate)
const TOPICS = [
  ['pastest_mrcp_cardiology.json', 'cardio', 'Cardiology', 'specialty', 14],
  ['pastest_mrcp_Clinical Pharmacology and Therapeutics.json', 'pharm', 'Clinical Pharmacology & Therapeutics', 'specialty', 15],
  ['pastest_mrcp_dermatology.json', 'derm', 'Dermatology', 'specialty', 8],
  ['pastest_mrcp_Endocrinology, Diabetes and Metabolic Medicine.json', 'endo', 'Endocrinology & Diabetes', 'specialty', 14],
  ['Gastroenterology and hepatology.json', 'gastro', 'Gastroenterology & Hepatology', 'specialty', 14],
  ['Geriatric Medicine.json', 'geri', 'Geriatric Medicine', 'specialty', 8],
  ['Haematology.json', 'haem', 'Haematology', 'specialty', 12],
  ['Infectious Diseases.json', 'id', 'Infectious Diseases', 'specialty', 14],
  ['Medical Ophthalmology.json', 'ophth', 'Medical Ophthalmology', 'specialty', 4],
  ['Neurology.json', 'neuro', 'Neurology', 'specialty', 14],
  ['Oncology.json', 'onc', 'Oncology', 'specialty', 5],
  ['palliative medicine.json', 'pall', 'Palliative Medicine', 'specialty', 3],
  ['psychiatry.json', 'psych', 'Psychiatry', 'specialty', 8],
  ['Renal Medicine.json', 'renal', 'Renal Medicine', 'specialty', 14],
  ['Respiratory Medicine.json', 'resp', 'Respiratory Medicine', 'specialty', 14],
  ['Rheumatology.json', 'rheum', 'Rheumatology', 'specialty', 14],
  ['pastest_mrcp_cell:molecular and membrane biology.json', 'cell', 'Cell, Molecular & Membrane Biology', 'science', 2],
  ['pastest_mrcp_Clinical Anatomy.json', 'anat', 'Clinical Anatomy', 'science', 3],
  ['pastest_mrcp_clinical biochemistry and metabolism.json', 'biochem', 'Clinical Biochemistry & Metabolism', 'science', 4],
  ['pastest_mrcp_clinical physiology.json', 'phys', 'Clinical Physiology', 'science', 4],
  ['Genetics.json', 'gen', 'Genetics', 'science', 3],
  ['Immunology.json', 'immuno', 'Immunology', 'science', 4],
  ['Statistics, Epidemiology and Evidence-Based Medicine .json', 'stats', 'Statistics & Evidence-Based Medicine', 'science', 5],
];

// ---------- text clean-up (display only) ----------
const SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };
const sup = (s) => s.split('').map((c) => SUP[c] ?? c).join('');
function tidy(s) {
  return s
    .replace(/ /g, ' ')
    // × 109/l, x10 9/L, ×1012/l -> ×10⁹/l
    .replace(/([x×]\s?)10\s?(9|12|6|3)(\s?\/\s?[lLμu]|\s?cells|\s?\/mm)/g, (_, a, e, b) => `${a}10${sup(e)}${b}`)
    .replace(/\b(k?g\/m|cm|mm|\/m|m)(2|3)\b(?![\d.])/g, (_, u, e) => u + sup(e))
    .replace(/\bmin\s?-1\b/g, 'min⁻¹')
    .replace(/[ \t]+$/gm, '')
    .trim();
}

// ---------- markdown-lite -> blocks ----------
// block kinds: p (paragraph), t (table), i (image), l (list)
function splitRow(line) {
  let s = line.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|')) s = s.slice(0, -1);
  return s.split('|').map((c) => tidy(c.trim()));
}

function parseTabTable(text) {
  // flattened "Full Screen" tables: cells separated by \n\n\t\n\n, rows by 4+ newlines
  const body = text.replace(/\n*Full Scree?n?\s*$/i, '');
  const rows = body.split(/\n{4,}/).map((r) => r.split(/\n*\t\n*/).map((c) => tidy(c)).filter((c, i, a) => c !== '' || (i > 0 && i < a.length - 1)));
  const good = rows.filter((r) => r.length >= 2);
  if (good.length < 2) return null;
  const width = Math.max(...good.map((r) => r.length));
  const norm = good.map((r) => (r.length < width ? Array(width - r.length).fill('').concat(r) : r));
  return { k: 't', h: norm[0], r: norm.slice(1) };
}

function toBlocks(md) {
  const blocks = [];
  let text = md.replace(/\r/g, '');
  // explanation tab tables: find a "\t" region ending with Full Screen
  const tabMatch = /\n\n\t\n\n[\s\S]*?Full Scree?n?/i.exec(text);
  if (tabMatch) {
    const startPara = text.lastIndexOf('\n\n', tabMatch.index - 1);
    const before = text.slice(0, startPara < 0 ? tabMatch.index : startPara);
    const tableText = text.slice(startPara < 0 ? tabMatch.index : startPara + 2, tabMatch.index + tabMatch[0].length);
    const after = text.slice(tabMatch.index + tabMatch[0].length);
    const t = parseTabTable(tableText.replace(/^([^\n]+)\n\n\t\n\n/, '$1\n\n\t\n\n'));
    const leading = before.trim() ? toBlocks(before) : [];
    if (t) {
      // first cell of header row may actually be the leading paragraph glued on – keep as is
      return [...leading, t, ...(after.trim() ? toBlocks(after) : [])];
    }
    text = text.replace(/\t/g, ' ').replace(/Full Scree?n?/gi, '');
  }
  text = text.replace(/^\s*Full Scree?n?\s*$/gim, '');
  const lines = text.split('\n');
  let para = [];
  const flush = () => {
    const p = tidy(para.join('\n'));
    if (p) blocks.push({ k: 'p', x: p.replace(/\t+/g, ' ') });
    para = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    const img = /^!\[[^\]]*\]\(([^)\s]+)\)\s*$/.exec(trimmed);
    if (img) { flush(); blocks.push({ k: 'i', u: img[1] }); continue; }
    if (trimmed.startsWith('|') && i + 1 < lines.length && /^\|?\s*:?-{2,}/.test(lines[i + 1].trim())) {
      flush();
      const head = splitRow(trimmed);
      const rows = [];
      i += 2;
      while (i < lines.length && lines[i].trim().startsWith('|')) { rows.push(splitRow(lines[i])); i++; }
      i--;
      const w = Math.max(head.length, ...rows.map((r) => r.length));
      const pad = (r) => (r.length < w ? r.concat(Array(w - r.length).fill('')) : r);
      const tbl = { k: 't', h: pad(head), r: rows.map(pad) };
      // optional caption "Table: ..." right after
      let j = i + 1;
      while (j < lines.length && !lines[j].trim()) j++;
      if (j < lines.length && /^Table:\s*/.test(lines[j].trim())) { tbl.c = tidy(lines[j].trim().replace(/^Table:\s*/, '')); i = j; }
      blocks.push(tbl);
      continue;
    }
    if (/^\s*([-•*]|\d+[.)])\s+/.test(line) && !para.length) {
      const items = [];
      while (i < lines.length && /^\s*([-•*]|\d+[.)])\s+/.test(lines[i])) { items.push(tidy(lines[i].replace(/^\s*([-•*]|\d+[.)])\s+/, ''))); i++; }
      i--;
      blocks.push({ k: 'l', o: /^\s*\d/.test(line), x: items });
      continue;
    }
    if (line.includes('\t') && trimmed && !para.length) {
      // simple tab-separated rows (one row per line)
      const rows = [];
      while (i < lines.length && lines[i].includes('\t') && lines[i].trim()) {
        const cells = lines[i].replace(/\s+$/, '').split('\t').map((c) => tidy(c));
        rows.push(cells);
        i++;
      }
      i--;
      if (rows.length >= 2) {
        const w = Math.max(...rows.map((r) => r.length));
        blocks.push({ k: 't', h: [], r: rows.map((r) => r.concat(Array(w - r.length).fill(''))) });
        continue;
      }
      para.push(rows[0].join(' '));
      continue;
    }
    if (!trimmed) { flush(); continue; }
    para.push(trimmed);
  }
  flush();
  return blocks;
}

// split stem into: shown-before-answer vs revealed-after-answer
const VISUAL_REF = /\b(shown|seen|illustrated|depicted|demonstrated|displayed|pictured|listed|given)\s+(below|above|here|in the (image|figure|photo(graph)?|picture|table))\b|\b(this|the|the following|the accompanying|the attached)\s+(image|picture|photo(graph)?|figure|ECG trace|tracing|radiograph|graph|chart|diagram)\s+(below|above|shown|showing|demonstrates|shows)\b|\b(image|picture|photo(graph)?|figure|graph|diagram|table|ECG|radiograph|X-?ray)\s+(below|above)\b/i;

function splitStem(blocks) {
  // lead-in = last paragraph block
  let last = -1;
  blocks.forEach((b, i) => { if (b.k === 'p' || b.k === 'l') last = i; });
  if (last === -1) return { stem: blocks, after: [] };
  return { stem: blocks.slice(0, last + 1), after: blocks.slice(last + 1) };
}

// ---------- main ----------
const seen = new Set();
const topics = [];
const questions = [];
const stats = { total: 0, dupes: 0, mediaUpFront: 0, mediaAfter: 0, tabTables: 0, missingAnswer: 0, brokenStem: 0, tabFail: 0 };

const available = new Set(readdirSync(SRC));
for (const [file, id, name, group, weight] of TOPICS) {
  if (!available.has(file)) throw new Error(`Missing source file: ${file}`);
  const raw = JSON.parse(readFileSync(join(SRC, file), 'utf8'));
  let count = 0;
  for (const q of raw) {
    if (/^\s*Answer Choices\s*\n\s*Review of answer choices/.test(q.question)) { stats.brokenStem++; continue; }
    const opts = (q.options || []).map((o) => tidy(String(o)));
    const a = (q.options || []).indexOf(q.correctAnswer);
    if (a < 0 || opts.length < 2) { stats.missingAnswer++; continue; }
    const key = q.question.replace(/\W+/g, '').toLowerCase();
    if (seen.has(key)) { stats.dupes++; continue; }
    seen.add(key);
    const qid = createHash('sha1').update(q.question).digest('hex').slice(0, 10);
    const { stem, after } = splitStem(toBlocks(q.question));
    const stemText = stem.filter((b) => b.k === 'p').map((b) => b.x).join(' ');
    const upFront = after.length > 0 && VISUAL_REF.test(stemText);
    if (after.length) upFront ? stats.mediaUpFront++ : stats.mediaAfter++;
    const exp = toBlocks(q.explanation || '');
    if (/\t/.test(q.explanation)) { exp.some((b) => b.k === 't') ? stats.tabTables++ : stats.tabFail++; }
    const out = { id: qid, t: id, s: stem, o: opts, a, e: exp };
    if (after.length) { out.m = after; if (upFront) out.f = 1; }
    questions.push(out);
    count++;
  }
  topics.push({ id, name, group, weight, count });
  stats.total += count;
}

mkdirSync(OUT, { recursive: true });
const payload = JSON.stringify({ v: 1, builtAt: new Date().toISOString().slice(0, 10), topics, questions });
writeFileSync(join(OUT, 'bank.js'), `window.__BANK__=${payload};\n`);
console.log(`Bank built: ${stats.total} questions in ${topics.length} topics (${(payload.length / 1e6).toFixed(1)} MB)`);
console.log(stats);
