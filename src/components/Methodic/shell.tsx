import type { ReactNode, ButtonHTMLAttributes } from 'react';
import { Trophy, RefreshCw, Share2, LayoutGrid, Clock, CheckCircle2, XCircle } from 'lucide-react';
import type { Language } from '../../types';
import { formatClock, formatDuration } from '../../utils/gameLogic';
import { mt } from './catalog';

export interface GameResult {
  correct: number;
  total: number;
  mistakes: number;
  /** Team games: free-text outcome ("1-jamoa g'olib") instead of a percentage */
  note?: string;
}

export interface GameProps<T> {
  data: T;
  lang: Language;
  onFinish: (r: GameResult) => void;
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Answer comparison that forgives case, apostrophe styles and extra spaces. */
export function norm(s: string): string {
  return s.toLowerCase().replace(/[ʻʼ‘’`´]/g, "'").replace(/[^\p{L}\p{N}']+/gu, ' ').trim();
}
export const sameAnswer = (a: string, b: string) => {
  const x = norm(a), y = norm(b);
  if (!x || !y) return false;
  return x === y || x.replace(/'/g, '') === y.replace(/'/g, '');
};

type Variant = 'primary' | 'ghost' | 'good' | 'bad' | 'soft';
const VARIANTS: Record<Variant, string> = {
  primary: 'text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 shadow-glow',
  ghost:   'text-slate-300 border border-slate-700/60 bg-slate-800/40 hover:bg-slate-800 hover:border-slate-600',
  good:    'text-emerald-100 bg-emerald-600 hover:bg-emerald-500',
  bad:     'text-rose-100 bg-rose-600 hover:bg-rose-500',
  soft:    'text-indigo-200 border border-indigo-500/30 bg-indigo-500/10 hover:bg-indigo-500/20',
};

export function Btn({ variant = 'primary', className = '', ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      {...p}
      className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all duration-150
        active:scale-[.98] disabled:opacity-40 disabled:cursor-not-allowed ${VARIANTS[variant]} ${className}`}
    />
  );
}

export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-3xl bg-slate-900/60 border border-slate-700/50 p-4 md:p-6 ${className}`}>{children}</div>;
}

export function Progress({ value, total, label }: { value: number; total: number; label?: string }) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-[11px] font-bold text-slate-500">
        <span>{label}</span>
        <span className="tabular-nums">{value} / {total}</span>
      </div>
      <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
        <div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-500" style={{ width: `${total ? (value / total) * 100 : 0}%` }} />
      </div>
    </div>
  );
}

export function Feedback({ ok, text, extra }: { ok: boolean; text: string; extra?: ReactNode }) {
  return (
    <div className={`rounded-2xl p-3 border animate-bounce-in ${ok ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' : 'bg-rose-500/10 border-rose-500/30 text-rose-300'}`}>
      <p className="font-black flex items-center gap-2">
        {ok ? <CheckCircle2 size={18} /> : <XCircle size={18} />} {text}
      </p>
      {extra && <div className="text-sm text-slate-300 mt-1.5">{extra}</div>}
    </div>
  );
}

interface FinishProps {
  lang: Language;
  result: GameResult;
  seconds: number;
  onReplay: () => void;
  onShare: () => void;
  onList: () => void;
}

export function FinishScreen({ lang, result, seconds, onReplay, onShare, onList }: FinishProps) {
  const pct = result.total ? Math.round((result.correct / result.total) * 100) : 0;
  return (
    <div className="max-w-md mx-auto text-center animate-bounce-in">
      <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-gradient-to-br from-amber-500/25 to-yellow-500/10 border border-amber-500/40 mb-4 animate-float">
        <Trophy size={38} className="text-amber-300" strokeWidth={1.6} />
      </div>
      <h2 className="text-2xl md:text-3xl font-black text-white mb-1">{mt(lang, 'done')}</h2>
      {result.note && <p className="text-amber-300 font-bold mb-2">{result.note}</p>}

      {!result.note && (
        <div className="rounded-3xl bg-gradient-to-br from-indigo-500/12 to-violet-500/8 border border-indigo-500/20 p-5 my-4">
          <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-1">{mt(lang, 'result')}</p>
          <p className="text-5xl font-black gradient-text tabular-nums leading-none">{pct}%</p>
          <p className="text-sm text-slate-400 mt-2 font-semibold">{result.correct} / {result.total}</p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 mb-5">
        <div className="rounded-2xl bg-slate-800/50 border border-slate-700/40 p-3">
          <Clock size={16} className="text-cyan-400 mx-auto mb-1" />
          <p className="text-lg font-black text-cyan-400 tabular-nums">{formatClock(seconds)}</p>
          <p className="text-[10px] text-slate-500 font-semibold">{formatDuration(seconds, lang)}</p>
        </div>
        <div className="rounded-2xl bg-slate-800/50 border border-slate-700/40 p-3">
          <XCircle size={16} className="text-rose-400 mx-auto mb-1" />
          <p className="text-lg font-black text-rose-400 tabular-nums">{result.mistakes}</p>
          <p className="text-[10px] text-slate-500 font-semibold">{mt(lang, 'mistakes')}</p>
        </div>
      </div>

      <div className="space-y-2">
        <Btn className="w-full py-3.5" onClick={onReplay}><RefreshCw size={16} /> {mt(lang, 'playAgain')}</Btn>
        <Btn variant="soft" className="w-full" onClick={onShare}><Share2 size={16} /> {mt(lang, 'shareResult')}</Btn>
        <Btn variant="ghost" className="w-full" onClick={onList}><LayoutGrid size={16} /> {mt(lang, 'back')}</Btn>
      </div>
    </div>
  );
}
