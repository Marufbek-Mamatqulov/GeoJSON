import { useMemo, useState } from 'react';
import { Dices, Plane, MapPin, SkipForward, Lightbulb } from 'lucide-react';
import { Btn, Panel, Progress, Feedback, shuffle, sameAnswer } from '../shell';
import type { GameProps } from '../shell';
import { mt } from '../catalog';

// ── GeoViktorina ───────────────────────────────────────────────────────────
interface QuizQ { q: string; options: string[]; correct: number }

export function QuizGame({ data, lang, onFinish }: GameProps<QuizQ[]>) {
  const qs = useMemo(() => shuffle(data).map(q => {
    const order = shuffle(q.options.map((_, i) => i));
    return { q: q.q, options: order.map(i => q.options[i]), correct: order.indexOf(q.correct) };
  }), [data]);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const cur = qs[i];

  const pick = (k: number) => {
    if (picked !== null) return;
    setPicked(k);
    if (k === cur.correct) setScore(s => s + 1);
  };
  const next = () => {
    if (i + 1 >= qs.length) { onFinish({ correct: score, total: qs.length, mistakes: qs.length - score }); return; }
    setI(i + 1); setPicked(null);
  };

  return (
    <Panel className="max-w-2xl mx-auto space-y-5">
      <Progress value={i + (picked !== null ? 1 : 0)} total={qs.length} />
      <h3 className="text-xl md:text-2xl font-black text-white leading-snug">{cur.q}</h3>
      <div className="grid sm:grid-cols-2 gap-2.5">
        {cur.options.map((o, k) => {
          const state = picked === null ? '' : k === cur.correct ? 'good' : k === picked ? 'bad' : 'dim';
          return (
            <button
              key={k}
              onClick={() => pick(k)}
              className={`text-left px-4 py-3.5 rounded-2xl border-2 font-bold transition-all duration-200 ${
                state === 'good' ? 'border-emerald-500 bg-emerald-500/15 text-emerald-200'
                  : state === 'bad' ? 'border-rose-500 bg-rose-500/15 text-rose-200'
                    : state === 'dim' ? 'border-slate-800 bg-slate-900/40 text-slate-600'
                      : 'border-slate-700/60 bg-slate-800/50 text-slate-200 hover:border-indigo-500/50 hover:bg-indigo-500/10'
              }`}
            >
              <span className="text-indigo-400 mr-2">{'ABCD'[k] ?? k + 1}.</span>{o}
            </button>
          );
        })}
      </div>
      {picked !== null && (
        <div className="flex items-center justify-between gap-3">
          <Feedback ok={picked === cur.correct} text={picked === cur.correct ? mt(lang, 'correct') : `${mt(lang, 'answer')}: ${cur.options[cur.correct]}`} />
          <Btn onClick={next}>{i + 1 >= qs.length ? mt(lang, 'finish') : mt(lang, 'next')}</Btn>
        </div>
      )}
    </Panel>
  );
}

// ── Geodetektor (To'g'ri / Noto'g'ri) ─────────────────────────────────────
interface TfQ { statement: string; isTrue: boolean; explanation?: string }

export function TrueFalseGame({ data, lang, onFinish }: GameProps<TfQ[]>) {
  const qs = useMemo(() => shuffle(data), [data]);
  const [i, setI] = useState(0);
  const [ans, setAns] = useState<boolean | null>(null);
  const [score, setScore] = useState(0);
  const cur = qs[i];
  const answer = (v: boolean) => {
    if (ans !== null) return;
    setAns(v);
    if (v === cur.isTrue) setScore(s => s + 1);
  };
  const next = () => {
    if (i + 1 >= qs.length) { onFinish({ correct: score, total: qs.length, mistakes: qs.length - score }); return; }
    setI(i + 1); setAns(null);
  };
  return (
    <Panel className="max-w-2xl mx-auto space-y-5">
      <Progress value={i + (ans !== null ? 1 : 0)} total={qs.length} />
      <p className="text-xl md:text-2xl font-black text-white leading-snug text-center py-4">“{cur.statement}”</p>
      <div className="grid grid-cols-2 gap-3">
        <Btn variant="good" className="py-5 text-lg" disabled={ans !== null} onClick={() => answer(true)}>{mt(lang, 'true_')}</Btn>
        <Btn variant="bad" className="py-5 text-lg" disabled={ans !== null} onClick={() => answer(false)}>{mt(lang, 'false_')}</Btn>
      </div>
      {ans !== null && (
        <div className="space-y-3">
          <Feedback
            ok={ans === cur.isTrue}
            text={ans === cur.isTrue ? mt(lang, 'correct') : `${mt(lang, 'wrong')} — ${cur.isTrue ? mt(lang, 'true_') : mt(lang, 'false_')}`}
            extra={cur.explanation ? <><b>{mt(lang, 'why')}</b> {cur.explanation}</> : undefined}
          />
          <Btn className="w-full" onClick={next}>{i + 1 >= qs.length ? mt(lang, 'finish') : mt(lang, 'next')}</Btn>
        </div>
      )}
    </Panel>
  );
}

// ── Kompasli Alifbo ────────────────────────────────────────────────────────
interface AlphaQ { letter: string; clue: string; answer: string }

export function AlphabetGame({ data, lang, onFinish }: GameProps<AlphaQ[]>) {
  const qs = data;
  const [i, setI] = useState(0);
  const [status, setStatus] = useState<Record<number, 'ok' | 'bad' | 'skip'>>({});
  const [input, setInput] = useState('');
  const [hint, setHint] = useState(0);
  const [shown, setShown] = useState<null | boolean>(null);
  const cur = qs[i];

  const advance = (st: Record<number, 'ok' | 'bad' | 'skip'>) => {
    const nextIdx = qs.findIndex((_, k) => k > i && !st[k]);
    const wrap = nextIdx < 0 ? qs.findIndex((_, k) => !st[k]) : nextIdx;
    setInput(''); setHint(0); setShown(null);
    if (wrap < 0) {
      const correct = Object.values(st).filter(v => v === 'ok').length;
      onFinish({ correct, total: qs.length, mistakes: qs.length - correct });
    } else setI(wrap);
  };
  const check = () => {
    const ok = sameAnswer(input, cur.answer);
    setShown(ok);
    setStatus(s => ({ ...s, [i]: ok ? 'ok' : 'bad' }));
  };

  const R = 44;
  return (
    <div className="max-w-4xl mx-auto grid md:grid-cols-2 gap-5 items-center">
      {/* Compass ring */}
      <div className="relative aspect-square w-full max-w-sm mx-auto">
        <div className="absolute inset-[18%] rounded-full border-2 border-dashed border-slate-700 flex items-center justify-center">
          <div className="text-center">
            <p className="text-6xl font-black gradient-text">{cur.letter}</p>
            <p className="text-xs text-slate-500 font-bold mt-1">{Object.keys(status).length} / {qs.length}</p>
          </div>
        </div>
        {qs.map((q, k) => {
          const a = (k / qs.length) * 2 * Math.PI - Math.PI / 2;
          const st = status[k];
          return (
            <button
              key={k}
              onClick={() => { if (!st && shown === null) { setI(k); setInput(''); setHint(0); } }}
              style={{ left: `${50 + R * Math.cos(a)}%`, top: `${50 + R * Math.sin(a)}%` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 w-8 h-8 md:w-9 md:h-9 rounded-full text-xs md:text-sm font-black border-2 transition-all ${
                k === i ? 'bg-indigo-500 border-white text-white scale-125 z-10'
                  : st === 'ok' ? 'bg-emerald-600 border-emerald-400 text-white'
                    : st === 'bad' ? 'bg-rose-600 border-rose-400 text-white'
                      : 'bg-slate-800 border-slate-600 text-slate-300 hover:border-indigo-400'
              }`}
            >
              {q.letter}
            </button>
          );
        })}
      </div>

      <Panel className="space-y-4">
        <p className="text-lg font-black text-white leading-snug">{cur.clue}</p>
        {hint > 0 && (
          <p className="text-sm text-amber-300 font-mono tracking-widest">
            {cur.answer.split('').map((c, k) => (k < hint || c === ' ' ? c : '_')).join(' ')}
          </p>
        )}
        {shown === null ? (
          <>
            <input
              autoFocus
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && input.trim()) check(); }}
              placeholder={mt(lang, 'typeAnswer')}
              className="w-full rounded-xl bg-slate-800/70 border border-slate-700 px-4 py-3 text-white outline-none focus:border-indigo-500"
            />
            <div className="flex flex-wrap gap-2">
              <Btn onClick={check} disabled={!input.trim()}>{mt(lang, 'check')}</Btn>
              <Btn variant="ghost" onClick={() => setHint(h => Math.min(cur.answer.length, h + 1))}><Lightbulb size={15} /> {mt(lang, 'hint')}</Btn>
              <Btn variant="ghost" onClick={() => { const st = { ...status, [i]: 'skip' as const }; setStatus(st); advance(st); }}>
                <SkipForward size={15} /> {mt(lang, 'skip')}
              </Btn>
            </div>
          </>
        ) : (
          <>
            <Feedback ok={shown} text={shown ? mt(lang, 'correct') : `${mt(lang, 'answer')}: ${cur.answer}`} />
            <Btn className="w-full" onClick={() => advance(status)}>{mt(lang, 'next')}</Btn>
          </>
        )}
      </Panel>
    </div>
  );
}

// ── Dunyo bo'ylab 80 kun ───────────────────────────────────────────────────
// A solo board race: roll the die, answer the stop's question. Correct →
// move by the die; a wrong answer on a "trap" stop sends the plane back 2.
const CITIES = ['Toshkent', 'Istanbul', 'Qohira', 'Rim', 'Parij', 'London', 'Nyu-York', 'Rio', 'Buenos-Ayres', 'Keyptaun',
  'Nayrobi', 'Dubay', 'Mumbay', 'Bangkok', 'Pekin', 'Tokio', 'Sidney', 'Oklend', 'Lima', 'Toshkent'];

interface A80Q { kind: 'bonus' | 'trap'; type: 'mcq' | 'tf'; q: string; options: string[]; correct: number; isTrue: boolean }

export function Around80Game({ data, lang, onFinish }: GameProps<{ questions: A80Q[] }>) {
  const qs = useMemo(() => shuffle(data.questions), [data]);
  const goal = CITIES.length - 1;
  const [pos, setPos] = useState(0);
  const [qi, setQi] = useState(0);
  const [die, setDie] = useState<number | null>(null);
  const [answered, setAnswered] = useState<null | boolean>(null);
  const [score, setScore] = useState(0);
  const [log, setLog] = useState('');
  const cur = qs[qi % qs.length];

  const roll = () => { setDie(1 + Math.floor(Math.random() * 6)); setAnswered(null); setLog(''); };
  const answer = (ok: boolean) => {
    if (answered !== null || die === null) return;
    setAnswered(ok);
    let p = pos;
    if (ok) {
      setScore(s => s + 1);
      p = Math.min(goal, pos + die + (cur.kind === 'bonus' ? 1 : 0));
      setLog(cur.kind === 'bonus' ? `+${die} +1 bonus` : `+${die}`);
    } else if (cur.kind === 'trap') {
      p = Math.max(0, pos - 2);
      setLog('−2');
    } else setLog('0');
    setPos(p);
  };
  const next = () => {
    const done = pos >= goal || qi + 1 >= qs.length;
    if (done) { onFinish({ correct: score, total: qi + 1, mistakes: qi + 1 - score, note: pos >= goal ? '🌍 80 kun ichida dunyoni aylanib chiqdingiz!' : undefined }); return; }
    setQi(qi + 1); setDie(null); setAnswered(null);
  };

  const options = cur.type === 'tf' ? [mt(lang, 'true_'), mt(lang, 'false_')] : cur.options;
  const correctIdx = cur.type === 'tf' ? (cur.isTrue ? 0 : 1) : cur.correct;

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <Panel className="overflow-x-auto">
        <div className="relative flex items-end gap-1 min-w-[640px] pt-8">
          {CITIES.map((c, k) => (
            <div key={k} className="flex-1 flex flex-col items-center gap-1">
              {k === pos && <Plane size={22} className="text-sky-300 -mt-7 mb-1 animate-bounce" />}
              <div className={`w-3.5 h-3.5 rounded-full border-2 ${k < pos ? 'bg-sky-500 border-sky-300' : k === pos ? 'bg-amber-400 border-white' : 'bg-slate-800 border-slate-600'}`} />
              <span className={`text-[9px] font-bold ${k === pos ? 'text-amber-300' : 'text-slate-600'} whitespace-nowrap`}>{c}</span>
            </div>
          ))}
        </div>
      </Panel>

      <Panel className="space-y-4">
        <div className="flex items-center justify-between">
          <span className={`text-xs font-black px-2.5 py-1 rounded-full ${cur.kind === 'trap' ? 'bg-rose-500/15 text-rose-300' : 'bg-emerald-500/15 text-emerald-300'}`}>
            <MapPin size={12} className="inline mr-1" />{CITIES[pos]} · {cur.kind === 'trap' ? '⚠ tuzoq' : '★ bonus'}
          </span>
          <span className="text-xs text-slate-500 font-bold">{qi + 1} / {qs.length}</span>
        </div>
        {die === null ? (
          <Btn className="w-full py-5 text-lg" onClick={roll}><Dices size={20} /> {mt(lang, 'roll')}</Btn>
        ) : (
          <>
            <p className="text-sm text-slate-400 font-bold">🎲 {die}</p>
            <h3 className="text-xl font-black text-white">{cur.q}</h3>
            <div className="grid sm:grid-cols-2 gap-2">
              {options.map((o, k) => (
                <button key={k} disabled={answered !== null} onClick={() => answer(k === correctIdx)}
                  className={`text-left px-4 py-3 rounded-2xl border-2 font-bold transition ${
                    answered === null ? 'border-slate-700/60 bg-slate-800/50 text-slate-200 hover:border-sky-500/50'
                      : k === correctIdx ? 'border-emerald-500 bg-emerald-500/15 text-emerald-200' : 'border-slate-800 text-slate-600'}`}>
                  {o}
                </button>
              ))}
            </div>
            {answered !== null && (
              <div className="flex items-center justify-between gap-3">
                <Feedback ok={answered} text={`${answered ? mt(lang, 'correct') : mt(lang, 'wrong')} (${log})`} />
                <Btn onClick={next}>{mt(lang, 'next')}</Btn>
              </div>
            )}
          </>
        )}
      </Panel>
    </div>
  );
}

