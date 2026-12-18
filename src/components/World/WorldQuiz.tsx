import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, X, Eye, ArrowRight, RotateCcw, Trophy, Menu, Clock, Landmark, Flag } from 'lucide-react';
import { useSettingsStore } from '../../store/settingsStore';
import { answerMatches, capitalName, countryName, flagUrl, formatClock } from '../../utils/gameLogic';
import { playCorrectSound, playWrongSound } from '../../utils/sound';
import { wt } from './worldText';
import type { WorldCountry, WorldData } from '../../types';

export type QuizKind = 'capitals' | 'flags';
export type QuizSub = 'test' | 'memory' | 'typing';

interface Props {
  world: WorldData;
  pool: WorldCountry[];        // the countries chosen in step 1
  kind: QuizKind;
  sub: QuizSub;
  count: number | null;        // null = all
  onMenu: () => void;
}

const shuffled = <T,>(a: T[]) => {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
};

// Wrong options come from the same continent as the asked country (client's
// rule: Kazakhstan's capital never gets Paris or Washington as options),
// preferring countries inside the chosen selection.
function optionsFor(target: WorldCountry, all: WorldCountry[], pool: Set<string>): WorldCountry[] {
  const sameCont = all.filter(c => c.continent === target.continent && c.id !== target.id);
  const inPool = sameCont.filter(c => pool.has(c.id));
  const from = inPool.length >= 3 ? inPool : sameCont;
  return shuffled([target, ...shuffled(from).slice(0, 3)]);
}

export function WorldQuiz({ world, pool, kind, sub, count, onMenu }: Props) {
  const { language: lang } = useSettingsStore();
  const poolIds = useMemo(() => new Set(pool.map(c => c.id)), [pool]);

  const makeQueue = (list: WorldCountry[]) => {
    const q = shuffled(list);
    return count ? q.slice(0, count) : q;
  };
  const [queue, setQueue] = useState(() => makeQueue(pool));
  const [idx, setIdx] = useState(0);
  const [right, setRight] = useState(0);
  const [mistakes, setMistakes] = useState<WorldCountry[]>([]);
  const [answered, setAnswered] = useState<null | { ok: boolean; pickedId?: string }>(null);
  const [revealed, setRevealed] = useState(false); // memory mode
  const [typed, setTyped] = useState('');
  const [seconds, setSeconds] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const done = idx >= queue.length;
  const cur = queue[idx];

  const options = useMemo(
    () => (cur && sub === 'test' ? optionsFor(cur, world.countries, poolIds) : []),
    [cur, sub, world, poolIds],
  );

  useEffect(() => {
    if (done) return;
    const id = setInterval(() => setSeconds(s => s + 1), 1000);
    return () => clearInterval(id);
  }, [done]);

  useEffect(() => {
    if (sub === 'typing' && !answered) inputRef.current?.focus();
  }, [idx, sub, answered]);

  const answerOf = (c: WorldCountry) => (kind === 'capitals' ? capitalName(c, lang) : countryName(c, lang));

  const record = (ok: boolean) => {
    if (ok) { setRight(r => r + 1); playCorrectSound(); }
    else { setMistakes(m => [...m, cur]); playWrongSound(); }
  };

  const next = () => {
    setAnswered(null);
    setRevealed(false);
    setTyped('');
    setIdx(i => i + 1);
  };

  const restart = (list: WorldCountry[]) => {
    setQueue(makeQueue(list));
    setIdx(0); setRight(0); setMistakes([]); setAnswered(null); setRevealed(false); setTyped(''); setSeconds(0);
  };

  const pick = (c: WorldCountry) => {
    if (answered) return;
    const ok = c.id === cur.id;
    setAnswered({ ok, pickedId: c.id });
    record(ok);
  };

  const checkTyped = () => {
    if (answered) { next(); return; }
    if (!typed.trim()) return;
    const ok = answerMatches(typed, answerOf(cur));
    setAnswered({ ok });
    record(ok);
  };

  const judgeMemory = (ok: boolean) => { record(ok); next(); };

  const KindIcon = kind === 'capitals' ? Landmark : Flag;
  const subLabel = wt(lang, sub === 'test' ? 'sub_test' : sub === 'memory' ? 'sub_memory' : 'sub_typing');

  if (done) {
    return (
      <div className="min-h-screen pt-20 pb-10 px-4 flex items-center justify-center">
        <div className="w-full max-w-sm rounded-3xl border border-slate-700 bg-slate-900/90 p-6 text-center shadow-2xl animate-bounce-in">
          <Trophy className="mx-auto mb-3 text-amber-400" size={40} />
          <h2 className="text-2xl font-black text-white mb-4">{wt(lang, 'finished')}</h2>
          <div className="grid grid-cols-3 gap-2 mb-4 text-xs">
            <div className="rounded-xl bg-slate-800 p-2"><span className="text-slate-400">{wt(lang, 'time')}</span><b className="block text-lg text-sky-400">{formatClock(seconds)}</b></div>
            <div className="rounded-xl bg-emerald-900/40 p-2"><span className="text-slate-400">{wt(lang, 'rightCount')}</span><b className="block text-lg text-emerald-400">{right}</b></div>
            <div className="rounded-xl bg-rose-900/40 p-2"><span className="text-slate-400">{wt(lang, 'wrongCount')}</span><b className="block text-lg text-rose-400">{mistakes.length}</b></div>
          </div>
          {mistakes.length > 0 && (
            <button onClick={() => restart(mistakes)} className="w-full mb-2 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-sm flex items-center justify-center gap-2">
              <RotateCcw size={15} /> {wt(lang, 'retryMistakes')} ({mistakes.length})
            </button>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => restart(pool)} className="py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-sm">{wt(lang, 'restart')}</button>
            <button onClick={onMenu} className="py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-slate-200 font-bold text-sm">{wt(lang, 'menu')}</button>
          </div>
        </div>
      </div>
    );
  }

  const optCls = (c: WorldCountry) => {
    const base = 'w-full py-3.5 px-4 rounded-xl border-2 font-bold text-left transition';
    if (!answered) return `${base} bg-slate-900 border-slate-700 text-white hover:bg-slate-800 hover:border-sky-500/60`;
    if (c.id === cur.id) return `${base} bg-emerald-500/20 border-emerald-500 text-emerald-300`;
    if (c.id === answered.pickedId) return `${base} bg-rose-500/20 border-rose-500 text-rose-300`;
    return `${base} bg-slate-900 border-slate-800 text-slate-500`;
  };

  return (
    <div className="min-h-screen pt-20 pb-10 px-3 sm:px-4 flex items-start sm:items-center justify-center">
      <div className="w-full max-w-xl rounded-3xl border border-slate-700 bg-slate-900/90 p-4 sm:p-6 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3 text-xs sm:text-sm">
          <span className="flex items-center gap-1.5 font-bold text-sky-400 bg-sky-500/10 px-3 py-1 rounded-full">
            <KindIcon size={13} /> {wt(lang, kind === 'capitals' ? 'card_capitals' : 'card_flags')} ({world.regions[lang][cur.region] ?? ''})
          </span>
          <span className="font-bold text-amber-300 bg-amber-500/10 border border-amber-500/30 px-3 py-1 rounded-full">{subLabel}</span>
        </div>
        <div className="flex items-center justify-between text-[11px] text-slate-500 font-bold mb-4">
          <span>{idx + 1} / {queue.length}</span>
          <span className="flex items-center gap-3">
            <span className="text-emerald-400">✓ {right}</span>
            <span className="text-rose-400">✗ {mistakes.length}</span>
            <span className="flex items-center gap-1 text-sky-300"><Clock size={12} /> {formatClock(seconds)}</span>
          </span>
        </div>

        <div className="text-center mb-5">
          <img src={flagUrl(cur)} alt="" className="h-24 sm:h-28 mx-auto object-contain rounded-lg shadow-lg mb-3 border border-slate-600" />
          <p className="text-slate-400 text-xs sm:text-sm font-medium">{wt(lang, kind === 'capitals' ? 'capQ' : 'flagQ')}</p>
          {kind === 'capitals' && <h2 className="text-2xl sm:text-3xl font-black text-white mt-1">{countryName(cur, lang)}</h2>}
        </div>

        {sub === 'test' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-4">
            {options.map(o => (
              <button key={o.id} disabled={!!answered} onClick={() => pick(o)} className={optCls(o)}>
                {answerOf(o)}
              </button>
            ))}
          </div>
        )}

        {sub === 'memory' && (
          <div className="mb-4 text-center">
            {revealed ? (
              <>
                <div className="mb-3 p-4 rounded-2xl bg-slate-950 border-2 border-sky-500/60">
                  <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold mb-1">{wt(lang, 'correctAnswer')}</div>
                  <div className="text-2xl font-black text-emerald-400">{answerOf(cur)}</div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <button onClick={() => judgeMemory(true)} className="py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center justify-center gap-1.5">
                    <Check size={16} /> {wt(lang, 'knew')}
                  </button>
                  <button onClick={() => judgeMemory(false)} className="py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold flex items-center justify-center gap-1.5">
                    <X size={16} /> {wt(lang, 'missed')}
                  </button>
                </div>
              </>
            ) : (
              <button onClick={() => setRevealed(true)} className="w-full py-3.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold flex items-center justify-center gap-2">
                <Eye size={16} /> {wt(lang, 'showAnswer')}
              </button>
            )}
          </div>
        )}

        {sub === 'typing' && (
          <div className="mb-4">
            <form onSubmit={e => { e.preventDefault(); checkTyped(); }} className="flex gap-2">
              <input
                ref={inputRef}
                value={typed}
                onChange={e => setTyped(e.target.value)}
                readOnly={!!answered}
                placeholder={wt(lang, kind === 'capitals' ? 'typeCapital' : 'typeCountry')}
                className={`flex-1 min-w-0 rounded-xl border-2 px-4 py-3 font-bold outline-none ${
                  !answered ? 'bg-slate-950 border-slate-700 focus:border-sky-500 text-white'
                    : answered.ok ? 'bg-emerald-900/40 border-emerald-500 text-emerald-300'
                    : 'bg-rose-900/40 border-rose-500 text-rose-300'
                }`}
              />
              {!answered && (
                <button type="submit" className="px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold shrink-0">{wt(lang, 'check')}</button>
              )}
            </form>
            <p className="text-[10px] text-slate-500 text-center mt-2">{wt(lang, 'typeWarn')}</p>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-800 min-h-[50px]">
          <div className="text-sm font-bold">
            {answered && (answered.ok
              ? <span className="text-emerald-400">{wt(lang, 'correct')}</span>
              : <span className="text-rose-400">{wt(lang, 'wrongAnswer')} {answerOf(cur)}</span>)}
          </div>
          {answered && sub !== 'memory' && (
            <button onClick={next} autoFocus className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold flex items-center gap-1 shrink-0">
              {wt(lang, 'next')} <ArrowRight size={15} />
            </button>
          )}
        </div>

        <button onClick={onMenu} className="mt-3 w-full flex items-center justify-center gap-1.5 text-xs text-slate-500 hover:text-slate-300 py-1">
          <Menu size={13} /> {wt(lang, 'menu')}
        </button>
      </div>
    </div>
  );
}
