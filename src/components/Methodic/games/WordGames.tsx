import { useMemo, useRef, useState } from 'react';
import { Btn, Panel, Progress, Feedback, shuffle, sameAnswer } from '../shell';
import type { GameProps } from '../shell';
import { mt } from '../catalog';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const isLetter = (c: string) => /[A-ZА-ЯЁЎҚҒҲ]/.test(c);

// ── Global isish (Hangman) ─────────────────────────────────────────────────
// Every wrong letter warms the planet one degree: the bear's ice floe melts.
const LIVES = 6;

function IceFloe({ wrong }: { wrong: number }) {
  const left = LIVES - wrong;
  const w = 40 + (left / LIVES) * 140;
  const temp = 14 + wrong * 1.2;
  return (
    <svg viewBox="0 0 240 150" className="w-full max-w-xs mx-auto">
      <rect x="0" y="0" width="240" height="150" rx="16" fill={wrong >= LIVES ? '#7f1d1d' : '#0c4a6e'} opacity=".35" />
      <path d={`M0 115 Q 30 ${105 - wrong} 60 115 T 120 115 T 180 115 T 240 115 V150 H0Z`} fill="#0ea5e9" opacity=".55" />
      <polygon points={`${120 - w / 2},110 ${120 + w / 2},110 ${120 + w / 2 - 12},128 ${120 - w / 2 + 12},128`} fill="#e0f2fe" stroke="#7dd3fc" strokeWidth="2" />
      {left > 0 ? (
        <g transform="translate(100 62)">
          <ellipse cx="20" cy="30" rx="22" ry="16" fill="#f8fafc" />
          <circle cx="38" cy="16" r="11" fill="#f8fafc" />
          <circle cx="44" cy="8" r="3.5" fill="#f8fafc" />
          <circle cx="42" cy="15" r="1.6" fill="#0f172a" />
          <circle cx="49" cy="18" r="1.8" fill="#0f172a" />
          <rect x="4" y="40" width="7" height="8" rx="3" fill="#f8fafc" />
          <rect x="28" y="40" width="7" height="8" rx="3" fill="#f8fafc" />
        </g>
      ) : (
        <text x="120" y="80" textAnchor="middle" fontSize="40">🌊</text>
      )}
      <g transform="translate(205 18)">
        <rect x="0" y="0" width="12" height="80" rx="6" fill="#1e293b" stroke="#475569" />
        <rect x="2" y={78 - (wrong / LIVES) * 74} width="8" height={(wrong / LIVES) * 74 + 2} rx="4" fill="#ef4444" />
        <circle cx="6" cy="88" r="9" fill="#ef4444" />
      </g>
      <text x="16" y="26" fill="#fca5a5" fontSize="14" fontWeight="800">+{temp.toFixed(1)}°C</text>
    </svg>
  );
}

export function HangmanGame({ data, lang, onFinish }: GameProps<{ word: string; hint: string }[]>) {
  const words = useMemo(() => shuffle(data).map(w => ({ ...w, word: w.word.toUpperCase() })), [data]);
  const [wi, setWi] = useState(0);
  const [guessed, setGuessed] = useState<Set<string>>(new Set());
  const [score, setScore] = useState(0);
  const [mist, setMist] = useState(0);
  const cur = words[wi];
  const wrong = [...guessed].filter(l => !cur.word.includes(l)).length;
  const solved = cur.word.split('').every(c => !isLetter(c) || guessed.has(c));
  const lost = wrong >= LIVES;

  const guess = (l: string) => {
    if (guessed.has(l) || solved || lost) return;
    const g = new Set(guessed).add(l);
    setGuessed(g);
    if (!cur.word.includes(l)) setMist(m => m + 1);
    const nowSolved = cur.word.split('').every(c => !isLetter(c) || g.has(c));
    if (nowSolved) setScore(s => s + 1);
  };
  const next = () => {
    if (wi + 1 >= words.length) { onFinish({ correct: score, total: words.length, mistakes: mist }); return; }
    setWi(wi + 1); setGuessed(new Set());
  };

  return (
    <Panel className="max-w-3xl mx-auto space-y-4">
      <Progress value={wi + (solved || lost ? 1 : 0)} total={words.length} label={cur.hint} />
      <IceFloe wrong={wrong} />
      <div className="flex flex-wrap justify-center gap-1.5">
        {cur.word.split('').map((c, i) => (
          <span key={i} className={`w-8 h-10 md:w-10 md:h-12 rounded-lg flex items-center justify-center text-lg md:text-xl font-black ${
            !isLetter(c) ? 'text-slate-400' : guessed.has(c) ? 'bg-indigo-500/20 text-white border-2 border-indigo-400' : lost ? 'bg-rose-500/15 text-rose-300 border-2 border-rose-500/50' : 'bg-slate-800 border-2 border-slate-600 text-transparent'}`}>
            {!isLetter(c) || guessed.has(c) || lost ? c : '_'}
          </span>
        ))}
      </div>
      {!(solved || lost) ? (
        <div className="flex flex-wrap justify-center gap-1.5">
          {LETTERS.map(l => (
            <button key={l} onClick={() => guess(l)} disabled={guessed.has(l)}
              className={`w-9 h-10 rounded-lg font-black text-sm transition ${guessed.has(l)
                ? cur.word.includes(l) ? 'bg-emerald-600/40 text-emerald-200' : 'bg-rose-600/30 text-rose-300 line-through'
                : 'bg-slate-800 border border-slate-600 text-slate-100 hover:bg-indigo-600 hover:border-indigo-400'}`}>
              {l}
            </button>
          ))}
        </div>
      ) : (
        <div className="space-y-2">
          <Feedback ok={solved} text={solved ? mt(lang, 'correct') : `${mt(lang, 'answer')}: ${cur.word}`} />
          <Btn className="w-full" onClick={next}>{wi + 1 >= words.length ? mt(lang, 'finish') : mt(lang, 'next')}</Btn>
        </div>
      )}
    </Panel>
  );
}

// ── Geokashfiyotlar (Wordsearch) ───────────────────────────────────────────
const DIRS: [number, number][] = [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [1, -1]];

function buildGrid(size: number, words: string[]) {
  const grid: string[][] = Array.from({ length: size }, () => Array(size).fill(''));
  const placed: { word: string; cells: [number, number][] }[] = [];
  for (const word of [...words].sort((a, b) => b.length - a.length)) {
    let ok = false;
    for (let attempt = 0; attempt < 400 && !ok; attempt++) {
      const [dr, dc] = DIRS[Math.floor(Math.random() * (attempt < 200 ? 3 : DIRS.length))];
      const r0 = Math.floor(Math.random() * size), c0 = Math.floor(Math.random() * size);
      const cells: [number, number][] = [];
      for (let k = 0; k < word.length; k++) {
        const r = r0 + dr * k, c = c0 + dc * k;
        if (r < 0 || c < 0 || r >= size || c >= size) break;
        if (grid[r][c] && grid[r][c] !== word[k]) break;
        cells.push([r, c]);
      }
      if (cells.length === word.length) {
        cells.forEach(([r, c], k) => { grid[r][c] = word[k]; });
        placed.push({ word, cells });
        ok = true;
      }
    }
  }
  const pool = words.join('') + 'ABDEGHIKLMNORSTUXYZ';
  for (const row of grid) for (let c = 0; c < size; c++) if (!row[c]) row[c] = pool[Math.floor(Math.random() * pool.length)];
  return { grid, placed };
}

export function WordSearchGame({ data, lang, onFinish }: GameProps<{ size: number; words: string[] }>) {
  const { grid, placed } = useMemo(() => buildGrid(data.size, data.words.map(w => w.toUpperCase())), [data]);
  const [start, setStart] = useState<[number, number] | null>(null);
  const [found, setFound] = useState<Set<string>>(new Set());
  const [mist, setMist] = useState(0);
  const [flash, setFlash] = useState(false);

  const keyOf = (r: number, c: number) => `${r},${c}`;
  const foundCells = new Set(placed.filter(p => found.has(p.word)).flatMap(p => p.cells.map(([r, c]) => keyOf(r, c))));

  const pick = (r: number, c: number) => {
    if (!start) { setStart([r, c]); return; }
    const [r0, c0] = start;
    setStart(null);
    const hit = placed.find(p => {
      const a = p.cells[0], b = p.cells[p.cells.length - 1];
      return (a[0] === r0 && a[1] === c0 && b[0] === r && b[1] === c) || (b[0] === r0 && b[1] === c0 && a[0] === r && a[1] === c);
    });
    if (hit && !found.has(hit.word)) {
      const f = new Set(found).add(hit.word);
      setFound(f);
      if (f.size === placed.length) setTimeout(() => onFinish({ correct: f.size, total: placed.length, mistakes: mist }), 500);
    } else if (!(r === r0 && c === c0)) {
      setMist(m => m + 1); setFlash(true); setTimeout(() => setFlash(false), 400);
    }
  };

  return (
    <div className="max-w-5xl mx-auto grid lg:grid-cols-[1fr_240px] gap-4 items-start">
      <Panel className={`${flash ? 'animate-shake' : ''}`}>
        <div className="grid gap-1 mx-auto select-none" style={{ gridTemplateColumns: `repeat(${grid.length}, minmax(0, 1fr))`, maxWidth: grid.length * 46 }}>
          {grid.map((row, r) => row.map((ch, c) => {
            const k = keyOf(r, c);
            const isStart = start && start[0] === r && start[1] === c;
            return (
              <button key={k} onClick={() => pick(r, c)}
                className={`aspect-square rounded-lg text-sm md:text-lg font-black transition ${
                  isStart ? 'bg-amber-500 text-slate-900 scale-110' : foundCells.has(k) ? 'bg-emerald-500/30 text-emerald-100' : 'bg-slate-800/70 text-slate-200 hover:bg-indigo-500/30'}`}>
                {ch}
              </button>
            );
          }))}
        </div>
        <p className="text-xs text-slate-500 font-bold mt-3 text-center">So'zning birinchi va oxirgi harfini bosing</p>
      </Panel>
      <Panel className="space-y-2">
        <Progress value={found.size} total={placed.length} />
        {placed.map(p => (
          <p key={p.word} className={`font-black tracking-wider ${found.has(p.word) ? 'text-emerald-400 line-through' : 'text-slate-300'}`}>{p.word}</p>
        ))}
        <Btn variant="ghost" className="w-full mt-2" onClick={() => onFinish({ correct: found.size, total: placed.length, mistakes: mist })}>{mt(lang, 'finish')}</Btn>
      </Panel>
    </div>
  );
}

// ── Geokrossvord ───────────────────────────────────────────────────────────
interface CwEntry { num: number; dir: 'across' | 'down'; row: number; col: number; answer: string; clue: string }

export function CrosswordGame({ data, lang, onFinish }: GameProps<{ size: number; entries: CwEntry[] }>) {
  const { cells, rows, cols, entries } = useMemo(() => {
    const cells = new Map<string, { ch: string; num?: number }>();
    const entries = [...data.entries].sort((a, b) => a.row - b.row || a.col - b.col);
    let rows = data.size, cols = data.size;
    // Renumber clues in reading order like a printed crossword
    const starts = new Map<string, number>();
    let n = 0;
    for (const e of entries) {
      const k = `${e.row},${e.col}`;
      if (!starts.has(k)) starts.set(k, ++n);
    }
    const numbered = entries.map(e => ({ ...e, num: starts.get(`${e.row},${e.col}`)! }));
    for (const e of numbered) {
      e.answer.split('').forEach((ch, i) => {
        const r = e.row + (e.dir === 'down' ? i : 0), c = e.col + (e.dir === 'across' ? i : 0);
        rows = Math.max(rows, r); cols = Math.max(cols, c);
        const k = `${r},${c}`;
        if (!cells.has(k)) cells.set(k, { ch });
      });
      cells.get(`${e.row},${e.col}`)!.num = e.num;
    }
    return { cells, rows, cols, entries: numbered };
  }, [data]);

  const [vals, setVals] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState(false);
  const [dir, setDir] = useState<'across' | 'down'>('across');
  const refs = useRef<Record<string, HTMLInputElement | null>>({});

  const type = (r: number, c: number, v: string) => {
    const ch = v.slice(-1).toUpperCase();
    setVals(s => ({ ...s, [`${r},${c}`]: ch }));
    if (ch) {
      const nk = dir === 'across' ? `${r},${c + 1}` : `${r + 1},${c}`;
      refs.current[nk]?.focus();
    }
  };
  const wordOk = (e: CwEntry) => e.answer.split('').every((ch, i) => {
    const r = e.row + (e.dir === 'down' ? i : 0), c = e.col + (e.dir === 'across' ? i : 0);
    return (vals[`${r},${c}`] ?? '') === ch;
  });
  const correctWords = entries.filter(wordOk).length;

  return (
    <div className="max-w-5xl mx-auto grid lg:grid-cols-[auto_1fr] gap-4 items-start">
      <Panel>
        <div className="grid gap-0.5 mx-auto" style={{ gridTemplateColumns: `repeat(${cols}, 2.4rem)` }}>
          {Array.from({ length: rows }, (_, ri) => Array.from({ length: cols }, (_, ci) => {
            const r = ri + 1, c = ci + 1, k = `${r},${c}`;
            const cell = cells.get(k);
            if (!cell) return <div key={k} className="w-[2.4rem] h-[2.4rem]" />;
            const v = vals[k] ?? '';
            const st = !checked ? '' : v === cell.ch ? 'good' : 'bad';
            return (
              <div key={k} className="relative w-[2.4rem] h-[2.4rem]">
                {cell.num && <span className="absolute top-0 left-0.5 text-[9px] font-black text-indigo-300 z-10">{cell.num}</span>}
                <input
                  ref={el => { refs.current[k] = el; }}
                  value={v}
                  disabled={checked}
                  onChange={e => type(r, c, e.target.value)}
                  onKeyDown={e => { if (e.key === ' ') { e.preventDefault(); setDir(d => (d === 'across' ? 'down' : 'across')); } }}
                  className={`w-full h-full text-center uppercase font-black text-lg rounded-md outline-none border-2 ${
                    st === 'good' ? 'bg-emerald-500/20 border-emerald-500 text-emerald-100'
                      : st === 'bad' ? 'bg-rose-500/20 border-rose-500 text-rose-100'
                        : 'bg-slate-100 border-slate-300 text-slate-900 focus:border-indigo-500'}`}
                />
              </div>
            );
          }))}
        </div>
        <p className="text-[11px] text-slate-500 mt-2 text-center">Yo'nalish: {dir === 'across' ? '→' : '↓'} (Probel — almashtirish)</p>
      </Panel>
      <Panel className="space-y-3">
        {(['across', 'down'] as const).map(d => (
          <div key={d}>
            <p className="text-xs font-black text-indigo-300 uppercase tracking-widest mb-1.5">{d === 'across' ? '→ Gorizontal' : '↓ Vertikal'}</p>
            {entries.filter(e => e.dir === d).map(e => (
              <p key={`${d}${e.num}`} className={`text-sm mb-1 ${checked ? (wordOk(e) ? 'text-emerald-300' : 'text-rose-300') : 'text-slate-300'}`}>
                <b>{e.num}.</b> {e.clue} {checked && !wordOk(e) && <span className="font-black">— {e.answer}</span>}
              </p>
            ))}
          </div>
        ))}
        {!checked ? (
          <Btn className="w-full" onClick={() => setChecked(true)}>{mt(lang, 'check')}</Btn>
        ) : (
          <Btn className="w-full" onClick={() => onFinish({ correct: correctWords, total: entries.length, mistakes: entries.length - correctWords })}>{mt(lang, 'finish')}</Btn>
        )}
      </Panel>
    </div>
  );
}

// ── Geotizim (Fill the table) ──────────────────────────────────────────────
type FtCell = string | { blank: true; answer: string };

export function FillTableGame({ data, lang, onFinish }: GameProps<{ title: string; headers: string[]; rows: { cells: FtCell[] }[] }>) {
  const blanks = useMemo(() => data.rows.flatMap((r, ri) => r.cells.map((c, ci) => (typeof c === 'string' ? null : { k: `${ri},${ci}`, answer: c.answer })).filter(Boolean)) as { k: string; answer: string }[], [data]);
  const bank = useMemo(() => shuffle(blanks.map((b, i) => ({ id: i, text: b.answer }))), [blanks]);
  const [fill, setFill] = useState<Record<string, number>>({});
  const [sel, setSel] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const used = new Set(Object.values(fill));
  const correct = blanks.filter(b => fill[b.k] !== undefined && sameAnswer(bank.find(x => x.id === fill[b.k])!.text, b.answer)).length;

  const place = (k: string) => {
    if (checked) return;
    if (fill[k] !== undefined) { setFill(f => { const n = { ...f }; delete n[k]; return n; }); return; }
    if (sel === null) return;
    setFill(f => ({ ...f, [k]: sel })); setSel(null);
  };

  return (
    <Panel className="max-w-4xl mx-auto space-y-4">
      <h3 className="text-lg font-black text-white">{data.title}</h3>
      <div className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-1">
          <thead><tr>{data.headers.map(h => <th key={h} className="text-xs font-black text-indigo-300 bg-indigo-500/10 rounded-lg px-2 py-2">{h}</th>)}</tr></thead>
          <tbody>
            {data.rows.map((r, ri) => (
              <tr key={ri}>
                {r.cells.map((c, ci) => {
                  const k = `${ri},${ci}`;
                  if (typeof c === 'string') return <td key={k} className="px-3 py-2.5 rounded-lg bg-slate-800/60 text-sm font-semibold text-slate-200">{c}</td>;
                  const v = fill[k] !== undefined ? bank.find(x => x.id === fill[k])!.text : '';
                  const st = !checked ? '' : sameAnswer(v, c.answer) ? 'good' : 'bad';
                  return (
                    <td key={k}>
                      <button onClick={() => place(k)} className={`w-full min-h-[42px] px-3 py-2 rounded-lg border-2 border-dashed text-sm font-bold transition ${
                        st === 'good' ? 'border-emerald-500 bg-emerald-500/15 text-emerald-200' : st === 'bad' ? 'border-rose-500 bg-rose-500/15 text-rose-200'
                          : v ? 'border-indigo-400 bg-indigo-500/15 text-white' : sel !== null ? 'border-amber-400/70 bg-amber-500/5 text-slate-500' : 'border-slate-600 text-slate-600'}`}>
                        {v || '?'}{checked && st === 'bad' && <span className="block text-[11px] text-emerald-300">{c.answer}</span>}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!checked && (
        <div className="flex flex-wrap gap-2">
          {bank.map(b => !used.has(b.id) && (
            <button key={b.id} onClick={() => setSel(b.id)} className={`px-3 py-2 rounded-xl border-2 text-sm font-bold transition ${sel === b.id ? 'border-indigo-400 bg-indigo-500/25 text-white' : 'border-slate-600 bg-slate-800 text-slate-200 hover:border-indigo-400'}`}>{b.text}</button>
          ))}
        </div>
      )}
      {!checked ? (
        <Btn className="w-full" disabled={used.size < blanks.length} onClick={() => setChecked(true)}>{mt(lang, 'check')}</Btn>
      ) : (
        <Btn className="w-full" onClick={() => onFinish({ correct, total: blanks.length, mistakes: blanks.length - correct })}>{mt(lang, 'finish')}</Btn>
      )}
    </Panel>
  );
}
