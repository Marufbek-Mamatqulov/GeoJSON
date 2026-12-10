import { useMemo, useState } from 'react';
import { ArrowUp, ArrowDown, GripVertical, RotateCcw } from 'lucide-react';
import { Btn, Panel, Progress, Feedback, shuffle } from '../shell';
import type { GameProps } from '../shell';
import { mt } from '../catalog';

// Shared ordering board: click two items to swap them, or use the arrows.
function OrderBoard({ items, reveal, lang, onDone, title }: {
  items: { key: number; text: string; sub?: string }[];
  reveal: boolean;
  lang: 'uz' | 'ru' | 'en';
  title: string;
  onDone: (correct: number) => void;
}) {
  // Shuffle until at least one item is out of place (a pre-solved board is no game)
  const initial = useMemo(() => {
    let s = shuffle(items);
    for (let k = 0; k < 5 && items.length > 1 && s.every((x, i) => x.key === i); k++) s = shuffle(items);
    return s;
  }, [items]);
  const [order, setOrder] = useState(initial);
  const [sel, setSel] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);

  const swap = (a: number, b: number) => {
    if (b < 0 || b >= order.length) return;
    const o = [...order];
    [o[a], o[b]] = [o[b], o[a]];
    setOrder(o);
  };
  const click = (i: number) => {
    if (checked) return;
    if (sel === null) setSel(i);
    else { swap(sel, i); setSel(null); }
  };
  const correct = order.filter((x, i) => x.key === i).length;

  return (
    <Panel className="max-w-2xl mx-auto space-y-4">
      <h3 className="text-lg font-black text-white">{title}</h3>
      <p className="text-xs text-slate-500 font-bold">{mt(lang, 'dragHint')}</p>
      <ol className="space-y-2">
        {order.map((x, i) => {
          const st = !checked ? '' : x.key === i ? 'good' : 'bad';
          return (
            <li key={x.key} className={`flex items-center gap-2 rounded-2xl border-2 px-2 py-2 transition ${
              st === 'good' ? 'border-emerald-500 bg-emerald-500/10' : st === 'bad' ? 'border-rose-500 bg-rose-500/10'
                : sel === i ? 'border-indigo-400 bg-indigo-500/20' : 'border-slate-700/60 bg-slate-800/50'}`}>
              <span className="w-7 h-7 shrink-0 rounded-lg bg-slate-900 text-slate-400 text-xs font-black flex items-center justify-center">{i + 1}</span>
              <button onClick={() => click(i)} className="flex-1 text-left font-bold text-slate-100 flex items-center gap-2">
                <GripVertical size={14} className="text-slate-600 shrink-0" />
                <span>{x.text}</span>
                {reveal && checked && x.sub && <span className="ml-auto text-xs font-black text-amber-300">{x.sub}</span>}
              </button>
              {!checked && (
                <div className="flex flex-col">
                  <button onClick={() => swap(i, i - 1)} className="p-1 text-slate-500 hover:text-white"><ArrowUp size={14} /></button>
                  <button onClick={() => swap(i, i + 1)} className="p-1 text-slate-500 hover:text-white"><ArrowDown size={14} /></button>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {!checked ? (
        <Btn className="w-full" onClick={() => { setChecked(true); setSel(null); }}>{mt(lang, 'check')}</Btn>
      ) : (
        <div className="space-y-2">
          <Feedback ok={correct === order.length} text={`${correct} / ${order.length}`} />
          <Btn className="w-full" onClick={() => onDone(correct)}>{mt(lang, 'finish')}</Btn>
        </div>
      )}
    </Panel>
  );
}

// ── Georeyting ─────────────────────────────────────────────────────────────
export function RankOrderGame({ data, lang, onFinish }: GameProps<{ prompt: string; items: string[] }>) {
  const items = useMemo(() => data.items.map((text, key) => ({ key, text })), [data]);
  return (
    <OrderBoard items={items} reveal={false} lang={lang} title={data.prompt}
      onDone={c => onFinish({ correct: c, total: items.length, mistakes: items.length - c })} />
  );
}

// ── Geoxronologiya ─────────────────────────────────────────────────────────
export function TimelineGame({ data, lang, onFinish }: GameProps<{ title: string; events: { year: string; label: string }[] }>) {
  // Correct order = by year (numeric when possible), whatever order the teacher typed.
  const items = useMemo(() => {
    const sorted = [...data.events].sort((a, b) => (parseFloat(a.year) || 0) - (parseFloat(b.year) || 0));
    return sorted.map((e, key) => ({ key, text: e.label, sub: e.year }));
  }, [data]);
  return (
    <OrderBoard items={items} reveal lang={lang} title={data.title}
      onDone={c => onFinish({ correct: c, total: items.length, mistakes: items.length - c })} />
  );
}

// ── Pangeya (Unjumble) ─────────────────────────────────────────────────────
export function UnjumbleGame({ data, lang, onFinish }: GameProps<{ words: { hint: string; correct: string[] }[] }>) {
  const rounds = data.words;
  const [ri, setRi] = useState(0);
  const [score, setScore] = useState(0);
  const cur = rounds[ri];
  const tiles = useMemo(() => {
    let s = shuffle(cur.correct.map((t, i) => ({ t, i })));
    for (let k = 0; k < 5 && s.every((x, i) => x.i === i); k++) s = shuffle(s);
    return s;
  }, [cur]);
  const [built, setBuilt] = useState<number[]>([]);
  const [res, setRes] = useState<null | boolean>(null);

  const check = () => {
    const ok = built.map(i => tiles[i].t).join(' ') === cur.correct.join(' ');
    setRes(ok);
    if (ok) setScore(s => s + 1);
  };
  const next = () => {
    if (ri + 1 >= rounds.length) { onFinish({ correct: score, total: rounds.length, mistakes: rounds.length - score }); return; }
    setRi(ri + 1); setBuilt([]); setRes(null);
  };

  return (
    <Panel className="max-w-3xl mx-auto space-y-5">
      <Progress value={ri + (res !== null ? 1 : 0)} total={rounds.length} label={cur.hint} />
      <div className="min-h-[64px] rounded-2xl border-2 border-dashed border-indigo-500/40 bg-indigo-500/5 p-3 flex flex-wrap gap-2">
        {built.map((ti, k) => (
          <button key={k} disabled={res !== null} onClick={() => setBuilt(b => b.filter((_, j) => j !== k))}
            className="px-3 py-2 rounded-xl bg-indigo-600 text-white font-bold text-sm hover:bg-indigo-500">{tiles[ti].t}</button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {tiles.map((x, k) => !built.includes(k) && (
          <button key={k} disabled={res !== null} onClick={() => setBuilt(b => [...b, k])}
            className="px-3 py-2 rounded-xl border-2 border-slate-600 bg-slate-800 text-slate-100 font-bold text-sm hover:border-indigo-400">{x.t}</button>
        ))}
      </div>
      {res === null ? (
        <div className="flex gap-2">
          <Btn className="flex-1" disabled={built.length !== tiles.length} onClick={check}>{mt(lang, 'check')}</Btn>
          <Btn variant="ghost" onClick={() => setBuilt([])}><RotateCcw size={15} /></Btn>
        </div>
      ) : (
        <div className="space-y-2">
          <Feedback ok={res} text={res ? mt(lang, 'correct') : mt(lang, 'wrong')} extra={!res ? cur.correct.join(' ') : undefined} />
          <Btn className="w-full" onClick={next}>{ri + 1 >= rounds.length ? mt(lang, 'finish') : mt(lang, 'next')}</Btn>
        </div>
      )}
    </Panel>
  );
}
