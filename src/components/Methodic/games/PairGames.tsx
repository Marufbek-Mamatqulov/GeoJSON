import { useMemo, useState } from 'react';
import { Check } from 'lucide-react';
import { Btn, Panel, Progress, shuffle } from '../shell';
import type { GameProps } from '../shell';
import { mt } from '../catalog';

// ── Moslashtirish (Match up) ───────────────────────────────────────────────
interface Pair { left: string; right: string }

export function MatchupGame({ data, lang, onFinish }: GameProps<Pair[]>) {
  const left = useMemo(() => shuffle(data.map((p, i) => ({ i, t: p.left }))), [data]);
  const right = useMemo(() => shuffle(data.map((p, i) => ({ i, t: p.right }))), [data]);
  const [selL, setSelL] = useState<number | null>(null);
  const [done, setDone] = useState<Set<number>>(new Set());
  const [flash, setFlash] = useState<number | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [firstTry, setFirstTry] = useState<Set<number>>(new Set(data.map((_, i) => i)));

  const pickRight = (ri: number) => {
    if (selL === null || done.has(ri)) return;
    if (ri === selL) {
      const d = new Set(done).add(ri);
      setDone(d); setSelL(null);
      if (d.size === data.length) {
        const correct = [...firstTry].length;
        setTimeout(() => onFinish({ correct, total: data.length, mistakes }), 500);
      }
    } else {
      setFlash(ri); setMistakes(m => m + 1);
      setFirstTry(s => { const n = new Set(s); n.delete(selL); return n; });
      setTimeout(() => setFlash(null), 450);
    }
  };

  const cell = 'w-full text-left px-4 py-3 rounded-2xl border-2 font-bold transition-all duration-200';
  return (
    <Panel className="max-w-3xl mx-auto space-y-4">
      <Progress value={done.size} total={data.length} label={mt(lang, 'dragHint')} />
      <div className="grid grid-cols-2 gap-3 md:gap-6">
        <div className="space-y-2">
          {left.map(({ i, t }) => (
            <button key={i} disabled={done.has(i)} onClick={() => setSelL(i)}
              className={`${cell} ${done.has(i) ? 'border-emerald-600/60 bg-emerald-500/10 text-emerald-300'
                : selL === i ? 'border-indigo-400 bg-indigo-500/20 text-white' : 'border-slate-700/60 bg-slate-800/50 text-slate-200 hover:border-indigo-500/50'}`}>
              {t}
            </button>
          ))}
        </div>
        <div className="space-y-2">
          {right.map(({ i, t }) => (
            <button key={i} disabled={done.has(i)} onClick={() => pickRight(i)}
              className={`${cell} ${done.has(i) ? 'border-emerald-600/60 bg-emerald-500/10 text-emerald-300'
                : flash === i ? 'border-rose-500 bg-rose-500/20 text-rose-200 animate-shake'
                  : 'border-slate-700/60 bg-slate-800/50 text-slate-200 hover:border-violet-500/50'}`}>
              {done.has(i) && <Check size={14} className="inline mr-1.5" />}{t}
            </button>
          ))}
        </div>
      </div>
    </Panel>
  );
}

// ── Parallel va Meridian (Memory) ──────────────────────────────────────────
interface MemPair { a: string; b: string }

export function MemoryGame({ data, lang, onFinish }: GameProps<MemPair[]>) {
  const cards = useMemo(() => shuffle(data.flatMap((p, i) => [{ k: `${i}a`, pair: i, t: p.a }, { k: `${i}b`, pair: i, t: p.b }])), [data]);
  const [open, setOpen] = useState<number[]>([]);
  const [matched, setMatched] = useState<Set<number>>(new Set());
  const [mistakes, setMistakes] = useState(0);

  const flip = (idx: number) => {
    if (open.length === 2 || open.includes(idx) || matched.has(cards[idx].pair)) return;
    const o = [...open, idx];
    setOpen(o);
    if (o.length === 2) {
      const [x, y] = o;
      if (cards[x].pair === cards[y].pair) {
        const m = new Set(matched).add(cards[x].pair);
        setTimeout(() => {
          setMatched(m); setOpen([]);
          if (m.size === data.length) onFinish({ correct: data.length, total: data.length + mistakes, mistakes });
        }, 450);
      } else {
        setMistakes(v => v + 1);
        setTimeout(() => setOpen([]), 950);
      }
    }
  };

  const cols = cards.length <= 12 ? 'grid-cols-3 sm:grid-cols-4' : 'grid-cols-4 sm:grid-cols-6';
  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <Progress value={matched.size} total={data.length} label={`${mt(lang, 'mistakes')}: ${mistakes}`} />
      <div className={`grid ${cols} gap-2.5 md:gap-3`}>
        {cards.map((c, i) => {
          const isOpen = open.includes(i) || matched.has(c.pair);
          return (
            <button key={c.k} onClick={() => flip(i)} className="relative aspect-[4/3] [perspective:800px]">
              <div className={`absolute inset-0 transition-transform duration-500 [transform-style:preserve-3d] ${isOpen ? '[transform:rotateY(180deg)]' : ''}`}>
                <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-700 border-2 border-violet-400/40 flex items-center justify-center [backface-visibility:hidden]">
                  <span className="text-3xl">🌐</span>
                </div>
                <div className={`absolute inset-0 rounded-2xl border-2 p-2 flex items-center justify-center text-center text-xs sm:text-sm font-bold [backface-visibility:hidden] [transform:rotateY(180deg)] ${
                  matched.has(c.pair) ? 'bg-emerald-500/15 border-emerald-500 text-emerald-200' : 'bg-slate-800 border-slate-500 text-white'}`}>
                  {c.t}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── Moslik matritsasi ──────────────────────────────────────────────────────
interface MatrixData { title: string; cols: string[]; rows: { label: string; correctCol: number }[] }

export function MatrixGame({ data, lang, onFinish }: GameProps<MatrixData>) {
  const rows = useMemo(() => shuffle(data.rows), [data]);
  const [sel, setSel] = useState<Record<number, number>>({});
  const [checked, setChecked] = useState(false);
  const correct = rows.filter((r, i) => sel[i] === r.correctCol).length;

  return (
    <Panel className="max-w-3xl mx-auto space-y-4">
      <h3 className="text-lg font-black text-white">{data.title}</h3>
      <div className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-1.5">
          <thead>
            <tr>
              <th />
              {data.cols.map(c => <th key={c} className="text-xs md:text-sm font-black text-indigo-300 px-2 py-2 rounded-xl bg-indigo-500/10">{c}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.label}>
                <td className="text-sm font-bold text-slate-200 pr-2 whitespace-nowrap">{r.label}</td>
                {data.cols.map((_, c) => {
                  const on = sel[i] === c;
                  const st = !checked ? '' : c === r.correctCol ? 'good' : on ? 'bad' : '';
                  return (
                    <td key={c} className="text-center">
                      <button
                        disabled={checked}
                        onClick={() => setSel(s => ({ ...s, [i]: c }))}
                        className={`w-full h-11 rounded-xl border-2 transition ${
                          st === 'good' ? 'border-emerald-500 bg-emerald-500/20'
                            : st === 'bad' ? 'border-rose-500 bg-rose-500/20'
                              : on ? 'border-indigo-400 bg-indigo-500/25' : 'border-slate-700 bg-slate-800/50 hover:border-slate-500'}`}
                      >
                        {(on || st === 'good') && <Check size={16} className={`mx-auto ${st === 'good' ? 'text-emerald-300' : 'text-indigo-200'}`} />}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!checked ? (
        <Btn className="w-full" disabled={Object.keys(sel).length < rows.length} onClick={() => setChecked(true)}>{mt(lang, 'check')}</Btn>
      ) : (
        <Btn className="w-full" onClick={() => onFinish({ correct, total: rows.length, mistakes: rows.length - correct })}>{mt(lang, 'finish')}</Btn>
      )}
    </Panel>
  );
}

// ── Geoklassifikatsiya (Group sort) ───────────────────────────────────────
interface GroupsData { categories: string[]; items: { text: string; group: number }[] }

export function GroupsGame({ data, lang, onFinish }: GameProps<GroupsData>) {
  const items = useMemo(() => shuffle(data.items.map((x, i) => ({ ...x, i }))), [data]);
  const [sel, setSel] = useState<number | null>(null);
  const [placed, setPlaced] = useState<Record<number, number>>({});
  const [missed, setMissed] = useState<Set<number>>(new Set());
  const [shake, setShake] = useState<number | null>(null);

  const drop = (cat: number) => {
    if (sel === null) return;
    const it = items.find(x => x.i === sel)!;
    if (it.group === cat) {
      const p = { ...placed, [sel]: cat };
      setPlaced(p); setSel(null);
      if (Object.keys(p).length === items.length) {
        setTimeout(() => onFinish({ correct: items.length - missed.size, total: items.length, mistakes: missed.size }), 400);
      }
    } else {
      setMissed(m => new Set(m).add(sel));
      setShake(cat); setTimeout(() => setShake(null), 450);
    }
  };

  const pool = items.filter(x => placed[x.i] === undefined);
  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <Panel>
        <p className="text-xs text-slate-500 font-bold mb-2">{mt(lang, 'dragHint')} · {pool.length} {mt(lang, 'remaining')}</p>
        <div className="flex flex-wrap gap-2 min-h-[48px]">
          {pool.map(x => (
            <button key={x.i} onClick={() => setSel(x.i)}
              className={`px-3.5 py-2 rounded-xl border-2 text-sm font-bold transition ${sel === x.i ? 'border-indigo-400 bg-indigo-500/25 text-white scale-105' : 'border-slate-700 bg-slate-800/60 text-slate-200 hover:border-indigo-500/50'}`}>
              {x.text}
            </button>
          ))}
        </div>
      </Panel>
      <div className={`grid gap-3 ${data.categories.length > 3 ? 'sm:grid-cols-3 lg:grid-cols-5' : 'sm:grid-cols-3'}`}>
        {data.categories.map((c, ci) => (
          <button key={c} onClick={() => drop(ci)}
            className={`text-left rounded-3xl border-2 p-3 min-h-[140px] transition ${shake === ci ? 'border-rose-500 bg-rose-500/10 animate-shake'
              : sel !== null ? 'border-indigo-500/50 bg-indigo-500/5 hover:bg-indigo-500/10' : 'border-slate-700/60 bg-slate-900/50'}`}>
            <p className="text-sm font-black text-indigo-300 mb-2">{c}</p>
            <div className="flex flex-wrap gap-1.5">
              {items.filter(x => placed[x.i] === ci).map(x => (
                <span key={x.i} className={`px-2.5 py-1 rounded-lg text-xs font-bold ${missed.has(x.i) ? 'bg-amber-500/15 text-amber-200' : 'bg-emerald-500/15 text-emerald-200'}`}>{x.text}</span>
              ))}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
