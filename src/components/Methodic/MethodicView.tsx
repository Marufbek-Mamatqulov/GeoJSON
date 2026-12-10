import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ComponentType } from 'react';
import { Puzzle, Play, Pencil, Share2, ChevronLeft, RotateCcw, Timer, Users, Sparkles, Info } from 'lucide-react';
import { useSettingsStore } from '../../store/settingsStore';
import { ShareModal } from '../UI/ShareModal';
import { formatClock } from '../../utils/gameLogic';
import { buildMethodicLink, decodeMethodic, clearMethodicLinkFromUrl } from '../../utils/methodicShare';
import { METHODIC_GAMES, GAME_BY_ID, mt } from './catalog';
import type { MethodicId } from './catalog';
import { FORMATS } from './formats';
import type { Data } from './formats';
import { Btn, FinishScreen } from './shell';
import type { GameProps, GameResult } from './shell';
import { QuizGame, TrueFalseGame, AlphabetGame, Around80Game } from './games/QuizGames';
import { MatchupGame, MemoryGame, MatrixGame, GroupsGame } from './games/PairGames';
import { RankOrderGame, TimelineGame, UnjumbleGame } from './games/OrderGames';
import { HangmanGame, WordSearchGame, CrosswordGame, FillTableGame } from './games/WordGames';
import { FlashcardsGame, DiagramGame, WheelGame } from './games/CardGames';
import { JeopardyGame, GeoDuelGame, ZakovatGame } from './games/TeamGames';

const COMPONENTS: Record<MethodicId, ComponentType<GameProps<Data>>> = {
  quiz: QuizGame, truefalse: TrueFalseGame, alphabet: AlphabetGame, around80: Around80Game,
  matchup: MatchupGame, memory: MemoryGame, matrix: MatrixGame, groups: GroupsGame,
  rankorder: RankOrderGame, timeline: TimelineGame, unjumble: UnjumbleGame,
  hangman: HangmanGame, wordsearch: WordSearchGame, crossword: CrosswordGame, filltable: FillTableGame,
  flashcards: FlashcardsGame, diagram: DiagramGame, wheel: WheelGame,
  jeopardy: JeopardyGame, geoduel: GeoDuelGame, zakovat: ZakovatGame,
};

const CUSTOM_KEY = 'methodic-custom';
const loadCustom = (): Partial<Record<MethodicId, Data>> => {
  try { return JSON.parse(localStorage.getItem(CUSTOM_KEY) || '{}'); } catch { return {}; }
};
const saveCustom = (c: Partial<Record<MethodicId, Data>>) => {
  try { localStorage.setItem(CUSTOM_KEY, JSON.stringify(c)); } catch { /* quota */ }
};

interface Active { id: MethodicId; data: Data; shared: boolean; custom: boolean }

interface Props { initialShared: string | null }

export default function MethodicView({ initialShared }: Props) {
  const { language: lang } = useSettingsStore();
  const [defaults, setDefaults] = useState<Record<MethodicId, Data> | null>(null);
  const [custom, setCustom] = useState(loadCustom);
  const [active, setActive] = useState<Active | null>(null);
  const [run, setRun] = useState(0);
  const [result, setResult] = useState<GameResult | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [editing, setEditing] = useState<MethodicId | null>(null);
  const [share, setShare] = useState<{ url: string; text: string; title: string; long: boolean } | null>(null);
  const [badLink, setBadLink] = useState(false);
  const startedAt = useRef(Date.now());

  useEffect(() => {
    fetch('data/methodic.json').then(r => r.json()).then(setDefaults).catch(() => {});
  }, []);

  // A link someone sent: open that game right away.
  useEffect(() => {
    if (!initialShared || !defaults) return;
    decodeMethodic(initialShared).then(p => {
      clearMethodicLinkFromUrl();
      if (!p || !(p.g in GAME_BY_ID)) { setBadLink(true); return; }
      const id = p.g as MethodicId;
      setActive({ id, data: p.d ?? defaults[id], shared: true, custom: p.d !== undefined });
      setRun(r => r + 1);
    });
  }, [initialShared, defaults]);

  // Live stopwatch while a game is being played
  useEffect(() => {
    if (!active || result) return;
    startedAt.current = Date.now();
    setSeconds(0);
    const t = setInterval(() => setSeconds(Math.floor((Date.now() - startedAt.current) / 1000)), 1000);
    return () => clearInterval(t);
  }, [active, run, result]);

  const dataFor = useCallback((id: MethodicId) => custom[id] ?? defaults?.[id], [custom, defaults]);

  const open = (id: MethodicId) => {
    setActive({ id, data: dataFor(id), shared: false, custom: !!custom[id] });
    setResult(null); setRun(r => r + 1);
    window.scrollTo({ top: 0 });
  };
  const finish = (r: GameResult) => {
    setSeconds(Math.floor((Date.now() - startedAt.current) / 1000));
    setResult(r);
  };
  const replay = () => { setResult(null); setRun(r => r + 1); };
  const toList = () => { setActive(null); setResult(null); };

  const openShare = async (id: MethodicId, data: Data, isCustom: boolean, res?: GameResult) => {
    const url = await buildMethodicLink({ g: id, d: isCustom ? data : undefined });
    const name = GAME_BY_ID[id].name[lang];
    const text = res
      ? `${name}: ${res.note ?? `${res.correct}/${res.total}`} · ${formatClock(seconds)}`
      : `${mt(lang, 'title')}: ${name}`;
    setShare({ url, text, title: res ? mt(lang, 'shareResult') : mt(lang, 'shareTitle'), long: url.length > 1800 });
  };

  if (!defaults) {
    return <div className="min-h-screen flex items-center justify-center pt-16 text-slate-500">…</div>;
  }

  // ── Player ───────────────────────────────────────────────────────────────
  if (active) {
    const g = GAME_BY_ID[active.id];
    const Comp = COMPONENTS[active.id];
    return (
      <div className="min-h-screen pt-20 pb-10 px-3 md:px-6">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center gap-2 mb-5">
          <Btn variant="ghost" onClick={toList}><ChevronLeft size={16} /> {mt(lang, 'back')}</Btn>
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${g.color} flex items-center justify-center shrink-0`}><g.Icon size={18} className="text-white" /></div>
            <div className="min-w-0">
              <p className="font-black text-white truncate">{g.name[lang]}</p>
              {active.custom && <p className="text-[10px] text-amber-300 font-bold">{mt(lang, 'customBadge')}</p>}
            </div>
          </div>
          {!result && <span className="flex items-center gap-1.5 text-cyan-300 font-black tabular-nums"><Timer size={16} /> {formatClock(seconds)}</span>}
          <Btn variant="ghost" onClick={replay}><RotateCcw size={15} /> <span className="hidden sm:inline">{mt(lang, 'restart')}</span></Btn>
          {!active.shared && <Btn variant="soft" onClick={() => openShare(active.id, active.data, active.custom)}><Share2 size={15} /> <span className="hidden sm:inline">{mt(lang, 'share')}</span></Btn>}
        </div>

        {active.shared && !result && (
          <div className="max-w-6xl mx-auto mb-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-amber-300 text-sm font-bold px-4 py-2.5 flex items-center gap-2">
            <Sparkles size={15} /> {mt(lang, 'sharedBanner')}
          </div>
        )}

        {result ? (
          <FinishScreen
            lang={lang}
            result={result}
            seconds={seconds}
            onReplay={replay}
            onShare={() => openShare(active.id, active.data, active.custom, result)}
            onList={toList}
          />
        ) : (
          <Comp key={run} data={active.data} lang={lang} onFinish={finish} />
        )}

        {share && <ShareModal title={share.title} description={share.long ? `${mt(lang, 'shareDesc')} ${mt(lang, 'linkTooLong')}` : mt(lang, 'shareDesc')} url={share.url} text={share.text} onClose={() => setShare(null)} />}
      </div>
    );
  }

  // ── Hub ──────────────────────────────────────────────────────────────────
  return (
    <div className="relative min-h-screen pt-20 pb-16 px-4 md:px-8 overflow-hidden">
      <div className="absolute inset-0 dot-grid opacity-30 pointer-events-none" />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[640px] h-[360px] bg-fuchsia-600/10 rounded-full blur-3xl pointer-events-none" />

      <div className="relative max-w-6xl mx-auto">
        <div className="text-center mb-8 animate-fade-in">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-fuchsia-500/20 to-indigo-500/10 border border-fuchsia-500/25 flex items-center justify-center mx-auto mb-4 animate-float">
            <Puzzle className="w-8 h-8 text-fuchsia-300" strokeWidth={1.5} />
          </div>
          <h1 className="text-3xl md:text-5xl font-black tracking-tight text-slate-100 mb-2">{mt(lang, 'title')}</h1>
          <p className="text-slate-500 max-w-2xl mx-auto text-sm md:text-base">{mt(lang, 'subtitle')}</p>
        </div>

        {badLink && (
          <div className="mb-5 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-rose-300 text-sm font-bold px-4 py-3 flex items-center gap-2">
            <Info size={15} /> {lang === 'ru' ? 'Ссылка повреждена или устарела.' : lang === 'en' ? 'This link is broken or outdated.' : 'Havola buzilgan yoki eskirgan.'}
          </div>
        )}

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4">
          {METHODIC_GAMES.map(g => (
            <div key={g.id} className="group relative rounded-3xl border border-slate-700/50 bg-slate-900/50 hover:bg-slate-900/80 hover:border-slate-600 p-4 transition-all duration-200">
              <button onClick={() => open(g.id)} className="w-full text-left">
                <div className="flex items-start gap-3">
                  <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${g.color} flex items-center justify-center shrink-0 shadow-lg group-hover:scale-105 transition-transform`}>
                    <g.Icon size={22} className="text-white" strokeWidth={2} />
                  </div>
                  <div className="min-w-0">
                    <p className="font-black text-white leading-tight">{g.name[lang]}</p>
                    <p className="text-xs text-slate-500 mt-1 leading-snug">{g.desc[lang]}</p>
                    <div className="flex gap-1.5 mt-2">
                      {g.team && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-300 border border-sky-500/20 flex items-center gap-1"><Users size={10} />{mt(lang, 'teamBadge')}</span>}
                      {custom[g.id] && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/20">{mt(lang, 'customBadge')}</span>}
                    </div>
                  </div>
                </div>
              </button>
              <div className="grid grid-cols-3 gap-1.5 mt-3">
                <Btn className="py-2 text-xs" onClick={() => open(g.id)}><Play size={13} className="fill-white" /> {mt(lang, 'play')}</Btn>
                <Btn variant="ghost" className="py-2 text-xs" onClick={() => setEditing(g.id)} title={mt(lang, 'edit')}><Pencil size={13} /></Btn>
                <Btn variant="soft" className="py-2 text-xs" onClick={() => openShare(g.id, dataFor(g.id), !!custom[g.id])} title={mt(lang, 'share')}><Share2 size={13} /></Btn>
              </div>
            </div>
          ))}
        </div>
      </div>

      {editing && (
        <Editor
          id={editing}
          lang={lang}
          data={dataFor(editing)}
          isCustom={!!custom[editing]}
          onCancel={() => setEditing(null)}
          onSave={d => { const c = { ...custom, [editing]: d }; setCustom(c); saveCustom(c); setEditing(null); }}
          onReset={() => { const c = { ...custom }; delete c[editing]; setCustom(c); saveCustom(c); setEditing(null); }}
        />
      )}
      {share && <ShareModal title={share.title} description={share.long ? `${mt(lang, 'shareDesc')} ${mt(lang, 'linkTooLong')}` : mt(lang, 'shareDesc')} url={share.url} text={share.text} onClose={() => setShare(null)} />}
    </div>
  );
}

// ── Teacher editor ─────────────────────────────────────────────────────────
function Editor({ id, lang, data, isCustom, onCancel, onSave, onReset }: {
  id: MethodicId; lang: 'uz' | 'ru' | 'en'; data: Data; isCustom: boolean;
  onCancel: () => void; onSave: (d: Data) => void; onReset: () => void;
}) {
  const f = FORMATS[id];
  const initial = useMemo(() => f.toText(data), [f, data]);
  const [text, setText] = useState(initial);
  const [err, setErr] = useState(false);
  const g = GAME_BY_ID[id];

  const save = () => {
    const d = f.fromText(text);
    if (!d) { setErr(true); return; }
    onSave(d);
  };

  return (
    <div className="fixed inset-0 z-[1000] bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 md:p-6" onClick={onCancel}>
      <div className="w-full max-w-3xl max-h-full overflow-y-auto rounded-3xl bg-[#0b1024] border border-slate-700/60 p-4 md:p-6 space-y-3" onClick={e => e.stopPropagation()}>
        <div className="flex items-center gap-2.5">
          <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${g.color} flex items-center justify-center`}><g.Icon size={18} className="text-white" /></div>
          <div>
            <p className="font-black text-white">{g.name[lang]}</p>
            <p className="text-xs text-slate-500">{mt(lang, 'edit')}</p>
          </div>
        </div>
        <div className="rounded-2xl bg-indigo-500/8 border border-indigo-500/20 p-3">
          <p className="text-[11px] font-black text-indigo-300 uppercase tracking-widest mb-1">{mt(lang, 'format')}</p>
          <pre className="text-xs text-slate-300 whitespace-pre-wrap font-mono leading-relaxed">{f.help}</pre>
        </div>
        <textarea
          value={text}
          onChange={e => { setText(e.target.value); setErr(false); }}
          spellCheck={false}
          className="w-full h-[45vh] rounded-2xl bg-slate-950 border border-slate-700 focus:border-indigo-500 outline-none p-3 font-mono text-sm text-slate-100 leading-relaxed"
        />
        {err && <p className="text-sm text-rose-400 font-bold">{mt(lang, 'editError')}</p>}
        <div className="flex flex-wrap gap-2 justify-end">
          {isCustom && <Btn variant="ghost" className="mr-auto" onClick={onReset}><RotateCcw size={14} /> {mt(lang, 'reset')}</Btn>}
          <Btn variant="ghost" onClick={onCancel}>{mt(lang, 'cancel')}</Btn>
          <Btn onClick={save}>{mt(lang, 'save')}</Btn>
        </div>
      </div>
    </div>
  );
}
