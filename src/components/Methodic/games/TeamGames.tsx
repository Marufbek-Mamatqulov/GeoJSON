import { useEffect, useMemo, useState } from 'react';
import { Eye, Ship, Timer, Disc3, Users, Check, X } from 'lucide-react';
import { Btn, Panel, Progress, shuffle } from '../shell';
import type { GameProps } from '../shell';
import { mt } from '../catalog';
import type { JeopardyTile } from '../formats';

const TEAM_COLORS = ['bg-sky-600', 'bg-rose-600', 'bg-emerald-600', 'bg-amber-600'];

function useCountdown(seconds: number, running: boolean, key: unknown) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => { setLeft(seconds); }, [seconds, key]);
  useEffect(() => {
    if (!running || left <= 0) return;
    const t = setTimeout(() => setLeft(l => l - 1), 1000);
    return () => clearTimeout(t);
  }, [running, left]);
  return left;
}

function TeamPicker({ lang, onPick }: { lang: 'uz' | 'ru' | 'en'; onPick: (n: number) => void }) {
  return (
    <Panel className="max-w-md mx-auto text-center space-y-4">
      <Users size={32} className="mx-auto text-indigo-300" />
      <p className="font-black text-white text-lg">{mt(lang, 'teamCount')}</p>
      <div className="grid grid-cols-3 gap-2">
        {[2, 3, 4].map(n => <Btn key={n} variant="soft" className="py-4 text-lg" onClick={() => onPick(n)}>{n}</Btn>)}
      </div>
    </Panel>
  );
}

const teamName = (lang: 'uz' | 'ru' | 'en', i: number) =>
  lang === 'ru' ? `Команда ${i + 1}` : lang === 'en' ? `Team ${i + 1}` : `${i + 1}-jamoa`;

function winnerNote(lang: 'uz' | 'ru' | 'en', scores: number[], names: string[]) {
  const max = Math.max(...scores);
  const win = scores.map((s, i) => (s === max ? i : -1)).filter(i => i >= 0);
  if (win.length > 1) return `${mt(lang, 'draw')}: ${win.map(i => `${names[i]} (${scores[i]})`).join(', ')}`;
  return `🏆 ${mt(lang, 'winner')}: ${names[win[0]]} — ${scores[win[0]]} ${mt(lang, 'points')}`;
}

// ── GeoJeopardy ────────────────────────────────────────────────────────────
interface JData { activeSetId: string; sets: { id: string; name: string; categories: { name: string; tiles: JeopardyTile[] }[] }[] }

export function JeopardyGame({ data, lang, onFinish }: GameProps<JData>) {
  const set = data.sets.find(s => s.id === data.activeSetId) ?? data.sets[0];
  const [teams, setTeams] = useState(0);
  const [scores, setScores] = useState<number[]>([]);
  const [used, setUsed] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<{ ci: number; ti: number } | null>(null);
  const [reveal, setReveal] = useState(false);
  const names = Array.from({ length: teams }, (_, i) => teamName(lang, i));
  const total = set.categories.reduce((s, c) => s + c.tiles.length, 0);

  if (!teams) return <TeamPicker lang={lang} onPick={n => { setTeams(n); setScores(Array(n).fill(0)); }} />;

  const tile = open ? set.categories[open.ci].tiles[open.ti] : null;
  const award = (team: number | null) => {
    if (!open || !tile) return;
    const s = [...scores];
    if (team !== null) s[team] += tile.points;
    const u = new Set(used).add(`${open.ci}-${open.ti}`);
    setScores(s); setUsed(u); setOpen(null); setReveal(false);
    if (u.size === total) onFinish({ correct: u.size, total, mistakes: 0, note: winnerNote(lang, s, names) });
  };
  const answerText = tile ? (tile.type === 'mcq' ? tile.options![tile.correct!] : tile.type === 'tf' ? (tile.isTrue ? mt(lang, 'true_') : mt(lang, 'false_')) : tile.a) : '';

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      <div className="flex flex-wrap gap-2 justify-center">
        {names.map((n, i) => (
          <div key={i} className={`${TEAM_COLORS[i]} rounded-2xl px-4 py-2 text-white font-black shadow-lg`}>{n}: <span className="tabular-nums">{scores[i]}</span></div>
        ))}
        <Btn variant="ghost" onClick={() => onFinish({ correct: used.size, total, mistakes: 0, note: winnerNote(lang, scores, names) })}>{mt(lang, 'finish')}</Btn>
      </div>
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${set.categories.length}, minmax(0, 1fr))` }}>
        {set.categories.map((c, ci) => (
          <div key={ci} className="space-y-2">
            <div className="rounded-xl bg-indigo-700 text-white text-center text-[11px] md:text-sm font-black p-2 min-h-[52px] flex items-center justify-center">{c.name}</div>
            {c.tiles.map((t, ti) => {
              const u = used.has(`${ci}-${ti}`);
              return (
                <button key={ti} disabled={u} onClick={() => setOpen({ ci, ti })}
                  className={`w-full rounded-xl py-4 md:py-6 text-lg md:text-2xl font-black transition ${u ? 'bg-slate-900 text-slate-700' : 'bg-gradient-to-br from-amber-400 to-yellow-600 text-slate-900 hover:scale-105 shadow-lg'}`}>
                  {u ? '—' : t.points}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {tile && (
        <div className="fixed inset-0 z-[1000] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <Panel className="w-full max-w-2xl space-y-4 bg-[#0b1024]">
            <p className="text-amber-300 font-black">{set.categories[open!.ci].name} · {tile.points}</p>
            <p className="text-2xl font-black text-white leading-snug">{tile.q}</p>
            {tile.type === 'mcq' && (
              <div className="grid sm:grid-cols-2 gap-2">
                {tile.options!.map((o, k) => (
                  <div key={k} className={`px-4 py-3 rounded-xl border-2 font-bold ${reveal && k === tile.correct ? 'border-emerald-500 bg-emerald-500/15 text-emerald-200' : 'border-slate-700 text-slate-200'}`}>{'ABCD'[k]}. {o}</div>
                ))}
              </div>
            )}
            {!reveal ? (
              <Btn variant="soft" className="w-full" onClick={() => setReveal(true)}><Eye size={16} /> {mt(lang, 'showAnswer')}</Btn>
            ) : (
              <>
                <p className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-3 text-emerald-200 font-bold">{answerText}{tile.explanation && <span className="block text-sm text-slate-300 font-normal mt-1">{tile.explanation}</span>}</p>
                <p className="text-xs text-slate-500 font-bold">{mt(lang, 'correctTeam')}:</p>
                <div className="flex flex-wrap gap-2">
                  {names.map((n, i) => <button key={i} onClick={() => award(i)} className={`${TEAM_COLORS[i]} px-4 py-2.5 rounded-xl text-white font-black`}>{n}</button>)}
                  <Btn variant="ghost" onClick={() => award(null)}>{mt(lang, 'nobody')}</Btn>
                </div>
              </>
            )}
          </Panel>
        </div>
      )}
    </div>
  );
}

// ── Geograflar dueli (tug of war) ──────────────────────────────────────────
interface DuelPack { id: string; name: string; questions: { q: string; options: string[] }[] }
const WIN_AT = 4;

export function GeoDuelGame({ data, lang, onFinish }: GameProps<{ packs: DuelPack[] }>) {
  const [pack, setPack] = useState<DuelPack | null>(data.packs.length === 1 ? data.packs[0] : null);
  const qs = useMemo(() => (pack ? shuffle(pack.questions).map(q => ({ q: q.q, answer: q.options[0], options: shuffle(q.options) })) : []), [pack]);
  const [qi, setQi] = useState(0);
  const [rope, setRope] = useState(0); // −WIN_AT … +WIN_AT (negative = team 1 side)
  const [locked, setLocked] = useState<[boolean, boolean]>([false, false]);
  const [winnerQ, setWinnerQ] = useState<number | null>(null);
  const names = [teamName(lang, 0), teamName(lang, 1)];

  if (!pack) {
    return (
      <Panel className="max-w-md mx-auto space-y-3">
        <p className="font-black text-white">{mt(lang, 'pack')}</p>
        {data.packs.map(p => <Btn key={p.id} variant="soft" className="w-full justify-between" onClick={() => setPack(p)}>{p.name}<span className="text-xs opacity-70">{p.questions.length}</span></Btn>)}
      </Panel>
    );
  }

  const cur = qs[qi];
  const end = (r: number) => onFinish({
    correct: qi + 1, total: qs.length, mistakes: 0,
    note: r === 0 ? mt(lang, 'draw') : `🏆 ${mt(lang, 'winner')}: ${r < 0 ? names[0] : names[1]}`,
  });
  const answer = (team: 0 | 1, opt: string) => {
    if (winnerQ !== null || locked[team]) return;
    if (opt === cur.answer) {
      const r = rope + (team === 0 ? -1 : 1);
      setRope(r); setWinnerQ(team);
      if (Math.abs(r) >= WIN_AT) setTimeout(() => end(r), 900);
    } else {
      const l: [boolean, boolean] = [...locked] as [boolean, boolean];
      l[team] = true;
      setLocked(l);
      if (l[0] && l[1]) setWinnerQ(-1);
    }
  };
  const next = () => {
    if (qi + 1 >= qs.length) { end(rope); return; }
    setQi(qi + 1); setLocked([false, false]); setWinnerQ(null);
  };

  const side = (team: 0 | 1) => (
    <div className={`rounded-3xl p-3 md:p-4 space-y-2 border-2 ${team === 0 ? 'border-sky-500/40 bg-sky-500/5' : 'border-rose-500/40 bg-rose-500/5'} ${locked[team] ? 'opacity-40' : ''}`}>
      <p className={`font-black ${team === 0 ? 'text-sky-300' : 'text-rose-300'}`}>{names[team]}</p>
      {cur.options.map(o => (
        <button key={o} disabled={winnerQ !== null || locked[team]} onClick={() => answer(team, o)}
          className={`w-full text-left px-3 py-3 rounded-xl border-2 font-bold text-sm transition ${
            winnerQ !== null && o === cur.answer ? 'border-emerald-500 bg-emerald-500/15 text-emerald-200' : 'border-slate-700 bg-slate-800/60 text-slate-100 hover:border-white/40'}`}>
          {o}
        </button>
      ))}
    </div>
  );

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      {/* Rope */}
      <Panel>
        <div className="relative h-16">
          <div className="absolute top-1/2 left-0 right-0 h-1.5 -translate-y-1/2 rounded-full bg-amber-700" />
          <div className="absolute top-0 bottom-0 left-1/2 w-0.5 bg-white/30" />
          <Ship size={30} className="absolute left-0 top-1/2 -translate-y-1/2 text-sky-400" />
          <Ship size={30} className="absolute right-0 top-1/2 -translate-y-1/2 text-rose-400 -scale-x-100" />
          <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-amber-300 border-2 border-white shadow-lg transition-all duration-500"
            style={{ left: `${50 + (rope / WIN_AT) * 42}%` }} />
        </div>
        <Progress value={qi + (winnerQ !== null ? 1 : 0)} total={qs.length} label={pack.name} />
      </Panel>
      <p className="text-xl md:text-2xl font-black text-white text-center">{cur.q}</p>
      <div className="grid grid-cols-2 gap-3">{side(0)}{side(1)}</div>
      {winnerQ !== null && Math.abs(rope) < WIN_AT && (
        <Btn className="w-full" onClick={next}>{mt(lang, 'next')}</Btn>
      )}
    </div>
  );
}

// ── Zakovat: Geografik Arena ───────────────────────────────────────────────
// Experts vs viewers, first to 6 points. The drum picks the next envelope.
interface ZRound { type: 'classic' | 'blitz'; q: string; a: string; fact?: string; blitz?: { q: string; a: string }[] }
interface ZPack { id: string; name: string; rounds: ZRound[] }
const ZAK_WIN = 6;

export function ZakovatGame({ data, lang, onFinish }: GameProps<{ packs: ZPack[] }>) {
  const [pack, setPack] = useState<ZPack | null>(data.packs.length === 1 ? data.packs[0] : null);
  const [played, setPlayed] = useState<Set<number>>(new Set());
  const [cur, setCur] = useState<number | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [phase, setPhase] = useState<'think' | 'answer'>('think');
  const [score, setScore] = useState<[number, number]>([0, 0]);
  const [bi, setBi] = useState(0);
  const round = pack && cur !== null ? pack.rounds[cur] : null;
  const seconds = round?.type === 'blitz' ? 20 : 60;
  const left = useCountdown(seconds, !!round && phase === 'think', `${cur}-${bi}`);
  const T = lang === 'ru' ? ['Знатоки', 'Телезрители'] : lang === 'en' ? ['Experts', 'Viewers'] : ['Bilimdonlar', 'Tomoshabinlar'];

  if (!pack) {
    return (
      <Panel className="max-w-md mx-auto space-y-3">
        <p className="font-black text-white">{mt(lang, 'pack')}</p>
        {data.packs.map(p => <Btn key={p.id} variant="soft" className="w-full justify-between" onClick={() => setPack(p)}>{p.name}<span className="text-xs opacity-70">{p.rounds.length}</span></Btn>)}
      </Panel>
    );
  }

  const spin = () => {
    const left_ = pack.rounds.map((_, i) => i).filter(i => !played.has(i));
    if (!left_.length) return;
    setSpinning(true);
    setTimeout(() => {
      setCur(left_[Math.floor(Math.random() * left_.length)]);
      setSpinning(false); setPhase('think'); setBi(0);
    }, 1600);
  };
  const judge = (expertsWin: boolean) => {
    if (cur === null) return;
    const s: [number, number] = [score[0] + (expertsWin ? 1 : 0), score[1] + (expertsWin ? 0 : 1)];
    const p = new Set(played).add(cur);
    setScore(s); setPlayed(p); setCur(null);
    if (s[0] >= ZAK_WIN || s[1] >= ZAK_WIN || p.size === pack.rounds.length) {
      onFinish({
        correct: s[0], total: s[0] + s[1], mistakes: s[1],
        note: `${s[0] > s[1] ? `🏆 ${T[0]}` : s[1] > s[0] ? `🏆 ${T[1]}` : mt(lang, 'draw')} — ${s[0]} : ${s[1]}`,
      });
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <div className="flex items-center justify-center gap-4">
        <div className="rounded-2xl bg-indigo-600 px-5 py-2 text-white font-black">{T[0]}: {score[0]}</div>
        <span className="text-slate-500 font-black">{ZAK_WIN}</span>
        <div className="rounded-2xl bg-rose-600 px-5 py-2 text-white font-black">{T[1]}: {score[1]}</div>
      </div>

      {!round ? (
        <Panel className="text-center space-y-5">
          <div className="relative w-64 h-64 mx-auto">
            <div className={`absolute inset-0 ${spinning ? 'animate-spin' : ''}`} style={{ animationDuration: '0.6s' }}>
              {pack.rounds.map((r, i) => {
                const a = (i / pack.rounds.length) * 2 * Math.PI - Math.PI / 2;
                return (
                  <div key={i} style={{ left: `${50 + 42 * Math.cos(a)}%`, top: `${50 + 42 * Math.sin(a)}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 w-10 h-7 rounded-md text-[10px] font-black flex items-center justify-center border ${
                      played.has(i) ? 'bg-slate-800 border-slate-700 text-slate-600' : r.type === 'blitz' ? 'bg-amber-500 border-amber-300 text-slate-900' : 'bg-indigo-500 border-indigo-300 text-white'}`}>
                    {i + 1}
                  </div>
                );
              })}
            </div>
            <div className="absolute inset-[30%] rounded-full bg-slate-900 border-4 border-amber-400 flex items-center justify-center">
              <Disc3 size={36} className="text-amber-300" />
            </div>
          </div>
          <Btn className="px-8 py-4 text-lg" disabled={spinning} onClick={spin}>{mt(lang, 'spin')}</Btn>
        </Panel>
      ) : (
        <Panel className="space-y-4">
          <div className="flex items-center justify-between">
            <span className={`px-3 py-1 rounded-full text-xs font-black ${round.type === 'blitz' ? 'bg-amber-500 text-slate-900' : 'bg-indigo-500 text-white'}`}>
              №{cur! + 1} · {round.type === 'blitz' ? 'BLITZ' : 'KLASSIK'}
            </span>
            <span className={`flex items-center gap-1.5 font-black tabular-nums text-lg ${left <= 10 ? 'text-rose-400' : 'text-cyan-300'}`}><Timer size={18} /> {left}s</span>
          </div>
          {round.type === 'blitz' && round.blitz ? (
            <>
              <p className="text-slate-400 font-bold">{round.q}</p>
              <p className="text-2xl font-black text-white">{round.blitz[bi].q}</p>
              {phase === 'answer' && <p className="text-emerald-300 font-black">{round.blitz[bi].a}</p>}
              <div className="flex gap-2">
                {phase === 'think'
                  ? <Btn variant="soft" onClick={() => setPhase('answer')}><Eye size={16} /> {mt(lang, 'showAnswer')}</Btn>
                  : bi + 1 < round.blitz.length
                    ? <Btn onClick={() => { setBi(bi + 1); setPhase('think'); }}>{mt(lang, 'next')}</Btn>
                    : null}
              </div>
            </>
          ) : (
            <>
              <p className="text-xl md:text-2xl font-black text-white leading-snug">{round.q}</p>
              {phase === 'think' && <Btn variant="soft" className="w-full" onClick={() => setPhase('answer')}><Eye size={16} /> {mt(lang, 'showAnswer')}</Btn>}
            </>
          )}
          {phase === 'answer' && (round.type !== 'blitz' || !round.blitz || bi + 1 >= round.blitz.length) && (
            <>
              <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-3">
                <p className="text-emerald-200 font-black">{round.a}</p>
                {round.fact && <p className="text-sm text-slate-300 mt-1">💡 {round.fact}</p>}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Btn variant="good" onClick={() => judge(true)}><Check size={16} /> {T[0]}</Btn>
                <Btn variant="bad" onClick={() => judge(false)}><X size={16} /> {T[1]}</Btn>
              </div>
            </>
          )}
        </Panel>
      )}
    </div>
  );
}
