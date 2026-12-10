// Teacher-friendly plain-text format for every methodical game.
// One item per line, fields separated by " | ". Lines starting with "#" or
// "@" carry titles / column headers. Each game converts its data to this text
// (for the editor) and back (on save) — no JSON for teachers to break.

import type { MethodicId } from './catalog';

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Data = any;

export interface JeopardyTile { points: number; type: 'open' | 'mcq' | 'tf'; q: string; a?: string; options?: string[]; correct?: number; isTrue?: boolean; explanation?: string }

const SEP = '|';
const lines = (t: string) => t.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
const fields = (l: string) => l.split(SEP).map(s => s.trim());
const join = (...p: (string | number | undefined)[]) => p.filter(x => x !== undefined && x !== '').join(' | ');
const isYes = (s: string) => /^(ha|true|to'g'ri|tog'ri|rost|1|да|верно|yes|\+)$/i.test(s.trim());
const header = (ls: string[], mark: string) => ls.find(l => l.startsWith(mark))?.slice(mark.length).trim() ?? '';
const body = (ls: string[]) => ls.filter(l => !l.startsWith('#') && !l.startsWith('@'));

const WHEEL_COLORS = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316', '#6366f1', '#84cc16'];

// Multiple choice: "Savol | *To'g'ri | Variant | Variant"
function parseMcq(f: string[]) {
  const [q, ...opts] = f;
  let correct = opts.findIndex(o => o.startsWith('*'));
  if (correct < 0) correct = 0;
  return { q, options: opts.map(o => o.replace(/^\*/, '').trim()), correct };
}
const mcqText = (q: string, options: string[], correct: number) =>
  join(q, ...options.map((o, i) => (i === correct ? `*${o}` : o)));

interface Format {
  help: string;
  toText: (d: Data) => string;
  fromText: (t: string) => Data | null;
}

export const FORMATS: Record<MethodicId, Format> = {
  quiz: {
    help: "Savol | *To'g'ri javob | Variant | Variant | Variant\n(to'g'ri javob oldiga * qo'ying)",
    toText: d => d.map((x: Data) => mcqText(x.q, x.options, x.correct)).join('\n'),
    fromText: t => {
      const r = lines(t).map(fields).filter(f => f.length >= 3).map(parseMcq);
      return r.length ? r : null;
    },
  },
  truefalse: {
    help: "Fikr | ha (yoki yo'q) | Izoh — nega shunday",
    toText: d => d.map((x: Data) => join(x.statement, x.isTrue ? 'ha' : "yo'q", x.explanation)).join('\n'),
    fromText: t => {
      const r = lines(t).map(fields).filter(f => f.length >= 2).map(([s, v, e]) => ({ statement: s, isTrue: isYes(v), explanation: e ?? '' }));
      return r.length ? r : null;
    },
  },
  matchup: {
    help: "Chap tomon | O'ng tomon\nMasalan: O'zbekiston | Toshkent",
    toText: d => d.map((x: Data) => join(x.left, x.right)).join('\n'),
    fromText: t => {
      const r = lines(t).map(fields).filter(f => f.length >= 2).map(([left, right]) => ({ left, right }));
      return r.length >= 2 ? r : null;
    },
  },
  flashcards: {
    help: 'Kartaning old tomoni | Orqa tomoni (izoh)',
    toText: d => d.map((x: Data) => join(x.front, x.back)).join('\n'),
    fromText: t => {
      const r = lines(t).map(fields).filter(f => f.length >= 2).map(([front, back]) => ({ front, back }));
      return r.length ? r : null;
    },
  },
  memory: {
    help: 'Birinchi karta | Unga mos karta\nMasalan: Nil | Afrika',
    toText: d => d.map((x: Data) => join(x.a, x.b)).join('\n'),
    fromText: t => {
      const r = lines(t).map(fields).filter(f => f.length >= 2).map(([a, b]) => ({ a, b }));
      return r.length >= 2 ? r : null;
    },
  },
  diagram: {
    help: "# Sarlavha\nx | y | Nom   (x, y — dunyo xaritasidagi o'rni, foizda: chapdan 0–100, yuqoridan 0–100)",
    toText: d => [`# ${d.title ?? ''}`, ...d.pins.map((p: Data) => join(p.x, p.y, p.label))].join('\n'),
    fromText: t => {
      const ls = lines(t);
      const pins = body(ls).map(fields).filter(f => f.length >= 3 && !isNaN(+f[0]) && !isNaN(+f[1]))
        .map(([x, y, label], i) => ({ id: i + 1, x: +x, y: +y, label }));
      return pins.length >= 2 ? { title: header(ls, '#'), pins } : null;
    },
  },
  wordsearch: {
    help: "# 10   (jadval o'lchami, 8–14)\nHar qatorda bitta so'z (bo'sh joysiz)",
    toText: d => [`# ${d.size}`, ...d.words].join('\n'),
    fromText: t => {
      const ls = lines(t);
      const size = Math.min(14, Math.max(8, parseInt(header(ls, '#')) || 10));
      const words = body(ls).map(w => w.toUpperCase().replace(/[^A-ZА-ЯЁЎҚҒҲ'ʻʼ‘’]/g, '').replace(/['ʻʼ‘’]/g, '')).filter(w => w.length >= 2 && w.length <= size);
      return words.length ? { size, words } : null;
    },
  },
  hangman: {
    help: "SO'Z | Yordamchi izoh",
    toText: d => d.map((x: Data) => join(x.word, x.hint)).join('\n'),
    fromText: t => {
      const r = lines(t).map(fields).filter(f => f[0]).map(([word, hint]) => ({ word: word.toUpperCase(), hint: hint ?? '' }));
      return r.length ? r : null;
    },
  },
  crossword: {
    help: "# 9   (jadval o'lchami)\nqator | ustun | → yoki ↓ | JAVOB | Savol\n(qator va ustun 1 dan boshlanadi)",
    toText: d => [`# ${d.size}`, ...d.entries.map((e: Data) => join(e.row, e.col, e.dir === 'across' ? '→' : '↓', e.answer, e.clue))].join('\n'),
    fromText: t => {
      const ls = lines(t);
      const size = Math.min(15, Math.max(5, parseInt(header(ls, '#')) || 9));
      const entries = body(ls).map(fields).filter(f => f.length >= 5 && +f[0] >= 1 && +f[1] >= 1)
        .map(([row, col, dir, answer, clue], i) => ({
          num: i + 1, row: +row, col: +col,
          dir: /^(→|across|g|gor|>|right)/i.test(dir) ? 'across' : 'down',
          answer: answer.toUpperCase().replace(/\s+/g, ''), clue,
        }));
      return entries.length ? { size, entries } : null;
    },
  },
  rankorder: {
    help: "# Topshiriq matni\nElementlar — to'g'ri tartibda, har biri yangi qatorda",
    toText: d => [`# ${d.prompt}`, ...d.items].join('\n'),
    fromText: t => {
      const ls = lines(t);
      const items = body(ls);
      return items.length >= 2 ? { prompt: header(ls, '#'), items } : null;
    },
  },
  unjumble: {
    help: "Izoh | To'g'ri gap (so'zlar bo'sh joy bilan ajratiladi)",
    toText: d => d.words.map((w: Data) => join(w.hint, w.correct.join(' '))).join('\n'),
    fromText: t => {
      const words = lines(t).map(fields).filter(f => f.length >= 2).map(([hint, s]) => ({ hint, correct: s.split(/\s+/).filter(Boolean) }))
        .filter(w => w.correct.length >= 2);
      return words.length ? { words } : null;
    },
  },
  alphabet: {
    help: 'Harf | Savol | Javob',
    toText: d => d.map((x: Data) => join(x.letter, x.clue, x.answer)).join('\n'),
    fromText: t => {
      const r = lines(t).map(fields).filter(f => f.length >= 3).map(([letter, clue, answer]) => ({ letter: letter.charAt(0).toUpperCase() + letter.slice(1), clue, answer }));
      return r.length ? r : null;
    },
  },
  groups: {
    help: "# Toifa 1 | Toifa 2 | Toifa 3\nElement | Toifa nomi",
    toText: d => [`# ${d.categories.join(' | ')}`, ...d.items.map((x: Data) => join(x.text, d.categories[x.group]))].join('\n'),
    fromText: t => {
      const ls = lines(t);
      const categories = fields(header(ls, '#')).filter(Boolean);
      const items = body(ls).map(fields).filter(f => f.length >= 2)
        .map(([text, cat]) => ({ text, group: categories.findIndex(c => c.toLowerCase() === cat.toLowerCase()) }))
        .filter(x => x.group >= 0);
      return categories.length >= 2 && items.length ? { categories, items } : null;
    },
  },
  timeline: {
    help: '# Sarlavha\nYil | Voqea',
    toText: d => [`# ${d.title}`, ...d.events.map((e: Data) => join(e.year, e.label))].join('\n'),
    fromText: t => {
      const ls = lines(t);
      const events = body(ls).map(fields).filter(f => f.length >= 2).map(([year, label]) => ({ year, label }));
      return events.length >= 2 ? { title: header(ls, '#'), events } : null;
    },
  },
  matrix: {
    help: "# Sarlavha\n@ Ustun 1 | Ustun 2 | Ustun 3\nQator | Mos ustun nomi",
    toText: d => [`# ${d.title}`, `@ ${d.cols.join(' | ')}`, ...d.rows.map((r: Data) => join(r.label, d.cols[r.correctCol]))].join('\n'),
    fromText: t => {
      const ls = lines(t);
      const cols = fields(header(ls, '@')).filter(Boolean);
      const rows = body(ls).map(fields).filter(f => f.length >= 2)
        .map(([label, col]) => ({ label, correctCol: cols.findIndex(c => c.toLowerCase() === col.toLowerCase()) }))
        .filter(r => r.correctCol >= 0);
      return cols.length >= 2 && rows.length ? { title: header(ls, '#'), cols, rows } : null;
    },
  },
  filltable: {
    help: "# Sarlavha\n@ Ustun 1 | Ustun 2 | Ustun 3\nKatak | [javob] | Katak   (bo'sh katakni [ ] ichida yozing)",
    toText: d => [`# ${d.title}`, `@ ${d.headers.join(' | ')}`,
      ...d.rows.map((r: Data) => r.cells.map((c: Data) => (typeof c === 'string' ? c : `[${c.answer}]`)).join(' | '))].join('\n'),
    fromText: t => {
      const ls = lines(t);
      const headers = fields(header(ls, '@')).filter(Boolean);
      const rows = body(ls).map(fields).map(cells => ({
        cells: cells.map(c => { const m = c.match(/^\[(.+)\]$/); return m ? { blank: true, answer: m[1].trim() } : c; }),
      }));
      const blanks = rows.reduce((s, r) => s + r.cells.filter(c => typeof c !== 'string').length, 0);
      return headers.length && rows.length && blanks ? { title: header(ls, '#'), headers, rows } : null;
    },
  },
  wheel: {
    help: 'Mavzu | Savol | Javob',
    toText: d => d.map((x: Data) => join(x.label, x.question, x.answer)).join('\n'),
    fromText: t => {
      const r = lines(t).map(fields).filter(f => f.length >= 3)
        .map(([label, question, answer], i) => ({ label, question, answer, color: WHEEL_COLORS[i % WHEEL_COLORS.length] }));
      return r.length >= 2 ? r : null;
    },
  },
  jeopardy: {
    help: "## Kategoriya nomi\nBall | Savol | Javob\nBall | Savol | *To'g'ri | Variant | Variant   (test savoli)",
    toText: d => {
      const set = d.sets.find((s: Data) => s.id === d.activeSetId) ?? d.sets[0];
      return set.categories.map((c: Data) => [`## ${c.name}`, ...c.tiles.map((x: JeopardyTile) =>
        x.type === 'mcq' ? join(x.points, mcqText(x.q, x.options!, x.correct!))
          : x.type === 'tf' ? join(x.points, x.q, x.isTrue ? "To'g'ri" : "Noto'g'ri")
            : join(x.points, x.q, x.a))].join('\n')).join('\n\n');
    },
    fromText: t => {
      const cats: { name: string; tiles: JeopardyTile[] }[] = [];
      for (const l of lines(t)) {
        if (l.startsWith('##')) { cats.push({ name: l.replace(/^#+/, '').trim(), tiles: [] }); continue; }
        const f = fields(l);
        if (!cats.length || f.length < 3 || isNaN(+f[0])) continue;
        const [pts, ...rest] = f;
        if (rest.length >= 3 && rest.slice(1).some(o => o.startsWith('*'))) {
          const m = parseMcq(rest);
          cats[cats.length - 1].tiles.push({ points: +pts, type: 'mcq', q: m.q, options: m.options, correct: m.correct, a: m.options[m.correct] });
        } else {
          cats[cats.length - 1].tiles.push({ points: +pts, type: 'open', q: rest[0], a: rest[1] });
        }
      }
      const ok = cats.filter(c => c.tiles.length);
      return ok.length ? { activeSetId: 'custom', sets: [{ id: 'custom', name: 'Custom', categories: ok }] } : null;
    },
  },
  around80: {
    help: "Savol | *To'g'ri | Variant | Variant | Variant\nyoki: Fikr | ha / yo'q",
    toText: d => d.questions.map((x: Data) => (x.type === 'tf' ? join(x.q, x.isTrue ? 'ha' : "yo'q") : mcqText(x.q, x.options, x.correct))).join('\n'),
    fromText: t => {
      const questions = lines(t).map(fields).filter(f => f.length >= 2).map((f, i) => {
        const kind = i % 2 ? 'trap' : 'bonus';
        if (f.length === 2) return { kind, type: 'tf', q: f[0], options: [], correct: 0, isTrue: isYes(f[1]) };
        const m = parseMcq(f);
        return { kind, type: 'mcq', q: m.q, options: m.options, correct: m.correct, isTrue: true };
      });
      return questions.length ? { questionCount: questions.length, questions } : null;
    },
  },
  geoduel: {
    help: "Savol | To'g'ri javob | Variant | Variant | Variant\n(birinchi variant — to'g'ri javob, o'yinda aralashtiriladi)",
    toText: d => d.packs[0].questions.map((x: Data) => join(x.q, ...x.options)).join('\n'),
    fromText: t => {
      const questions = lines(t).map(fields).filter(f => f.length >= 3).map(([q, ...options]) => ({ q, options }));
      return questions.length ? { packs: [{ id: 'custom', name: 'Mening savollarim', questions }] } : null;
    },
  },
  zakovat: {
    help: 'Savol | Javob | Qiziqarli fakt (ixtiyoriy)',
    toText: d => d.packs[0].rounds.filter((r: Data) => r.type === 'classic').map((r: Data) => join(r.q, r.a, r.fact)).join('\n'),
    fromText: t => {
      const rounds = lines(t).map(fields).filter(f => f.length >= 2).map(([q, a, fact]) => ({ type: 'classic', q, a, fact: fact ?? '' }));
      return rounds.length ? { packs: [{ id: 'custom', name: 'Mening savollarim', rounds }] } : null;
    },
  },
};
