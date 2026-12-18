import { useState } from 'react';
import {
  MapPin, CheckCircle2, XCircle, X, Timer, SkipForward, Swords, Layers, Keyboard,
} from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { useSettingsStore } from '../../store/settingsStore';
import { GameTimer } from './GameTimer';
import { MODES } from '../../config/modes';
import { formatClock } from '../../utils/gameLogic';
import { t } from '../../i18n';
import { wt } from '../World/worldText';
import type { Province, Question, Language } from '../../types';

interface Props { provinces: Province[] }

// World map "typing" quiz: the country is highlighted on the map and its name
// (or its capital's) is typed here. 3 tries, then the answer is shown.
function TypingBox({ q, lang }: { q: Question; lang: Language }) {
  const { mode, questionAttempts, typedAnswerHandler } = useGameStore();
  const [text, setText] = useState('');
  const submit = () => {
    if (!text.trim() || !typedAnswerHandler) return;
    if (!typedAnswerHandler(text)) setText('');
  };
  const left = 3 - questionAttempts;
  return (
    <div className="space-y-3 animate-fade-in">
      <p className="text-[11px] text-pink-300 font-bold flex items-center gap-1.5">
        <Keyboard size={13} strokeWidth={2.2} />
        {wt(lang, mode === 'world_capitals' ? 'mapTypeCapital' : 'mapTypeCountry')}
      </p>
      {q.imageUrl && (
        <img src={q.imageUrl} alt="?" className="w-full max-h-28 object-contain rounded-lg border border-white/10 bg-slate-900/40" />
      )}
      <form onSubmit={e => { e.preventDefault(); submit(); }} className="flex gap-2">
        <input
          autoFocus
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder={wt(lang, mode === 'world_capitals' ? 'typeCapital' : 'typeCountry')}
          className="flex-1 min-w-0 rounded-xl border-2 border-slate-700 focus:border-pink-500 bg-slate-950 px-3 py-2 text-sm font-bold text-white outline-none"
        />
        <button type="submit" className="px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black">
          {wt(lang, 'check')}
        </button>
      </form>
      {questionAttempts > 0 && left > 0 && (
        <p className="text-xs font-bold text-rose-400 text-center">{wt(lang, 'attemptsLeft').replace('{n}', String(left))}</p>
      )}
    </div>
  );
}

function LivesIndicator() {
  return (
    <span className="inline-flex items-center justify-center min-w-12 px-3 py-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 text-emerald-300 text-sm font-black">
      ∞
    </span>
  );
}

export function GamePanel({ provinces }: Props) {
  const {
    mode, questions, currentIndex, score, elapsedSeconds,
    feedback, answers, goToMenu, skippedIds, skipQuestion, config, highlightCorrectId,
  } = useGameStore();
  const { language } = useSettingsStore();

  const q = questions[currentIndex];
  if (!q) return null;

  const canSkip = !feedback && !skippedIds.has(q.id) && currentIndex < questions.length - 1;

  const ModeIcon  = MODES[mode].Icon;
  const { challenge } = useGameStore.getState();
  const totalQ    = questions.length;
  const answered  = answers.length;
  const correct   = answers.filter(a => a.correct).length;
  const wrong     = answered - correct;
  const provMap    = Object.fromEntries(provinces.map(p => [p.id, p]));
  const nk         = `name${language.charAt(0).toUpperCase() + language.slice(1)}` as 'nameUz';
  const provinceName = q.provinceId ? (provMap[q.provinceId]?.[nk] ?? q.provinceId) : null;
  const targetName   = q[`targetName${language.charAt(0).toUpperCase() + language.slice(1)}` as 'targetNameUz'];

  const promptKey = MODES[mode].promptKey;

  const lastAnswer = answers[answers.length - 1];

  return (
    <div className="flex flex-col h-full bg-[#080c1c] overflow-y-auto">

      {/* Top bar */}
      <div className="p-4 border-b border-slate-800/60 space-y-4">

        {/* Mode pill + progress */}
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 px-3 py-1 rounded-full
            bg-indigo-500/12 border border-indigo-500/20 text-indigo-300 text-xs font-bold">
            <ModeIcon size={12} strokeWidth={2.5} />
            <span>{t(language, `mode_${mode}` as Parameters<typeof t>[1])}</span>
          </span>
          <span className="text-xs text-slate-500 font-medium tabular-nums">
            {currentIndex + 1} / {totalQ}
          </span>
        </div>

        {/* Score + Lives */}
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[10px] text-slate-600 uppercase tracking-widest font-bold mb-0.5">
              {t(language, 'score')}
            </p>
            <p className="text-3xl font-black gradient-text tabular-nums leading-none">{score}</p>
          </div>
          <div className="text-right">
            <p className="text-[10px] text-slate-600 uppercase tracking-widest font-bold mb-1.5">
              {t(language, 'lives')}
            </p>
            <LivesIndicator />
          </div>
        </div>

        {/* Progress bar */}
        <div className="space-y-1">
          <div
            className="h-1.5 bg-slate-800 rounded-full overflow-hidden"
            role="progressbar"
            aria-valuenow={answered}
            aria-valuemin={0}
            aria-valuemax={totalQ}
            aria-label={`${answered} / ${totalQ}`}
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-500"
              style={{ width: `${(answered / totalQ) * 100}%` }}
            />
          </div>
          <div className="flex justify-between text-[10px] text-slate-600 font-medium">
            <span className="text-emerald-600">{correct} {t(language, 'correctShort')}</span>
            <span className="text-rose-700">{wrong} {t(language, 'wrongShort')}</span>
          </div>
        </div>

        {/* Timer */}
        <GameTimer elapsedSeconds={elapsedSeconds} />

        {challenge && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-300">
            <Swords size={14} strokeWidth={2.2} className="shrink-0" />
            <p className="text-[11px] font-bold leading-tight">
              {t(language, 'challengeTarget')}: {challenge.score} · {formatClock(challenge.time)}
            </p>
          </div>
        )}
      </div>

      {/* Question / Feedback */}
      <div className="p-4 flex-1" role="status" aria-live="polite" aria-atomic="true">
        {config?.typing && (!feedback || (feedback === 'wrong' && !highlightCorrectId)) ? (
          <div className="space-y-3">
            <TypingBox key={q.id} q={q} lang={language} />
            {canSkip && !feedback && (
              <button
                onClick={skipQuestion}
                className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl
                  text-xs font-bold text-slate-500 border border-slate-700/50
                  hover:text-indigo-300 hover:border-indigo-500/40 hover:bg-indigo-500/8
                  transition-all duration-200"
              >
                <SkipForward size={13} strokeWidth={2.5} />
                {t(language, 'skip')}
              </button>
            )}
          </div>
        ) : !feedback ? (
          <div className="space-y-4 animate-fade-in">
            <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold flex items-center gap-1.5">
              <Timer size={11} strokeWidth={2} />
              {t(language, promptKey)}
            </p>

            <div className="relative rounded-2xl overflow-hidden border border-indigo-500/20 bg-gradient-to-br from-indigo-500/10 to-violet-500/5">
              <div className="absolute inset-0 shimmer pointer-events-none" />
              <div className="relative p-4">
                {q.imageUrl ? (
                  <img
                    src={q.imageUrl}
                    alt="?"
                    className="w-full max-h-32 object-contain rounded-lg border border-white/10 bg-slate-900/40"
                  />
                ) : (
                  <div className="flex items-center gap-3">
                    {q.iconUrl && <img src={q.iconUrl} alt="" className="w-12 h-8 object-cover rounded shadow border border-white/15 shrink-0" />}
                    <p className="font-black text-xl text-white leading-tight">{targetName}</p>
                  </div>
                )}
                {q.subtitle && (
                  <p className="text-xs text-indigo-300/60 mt-1.5 flex items-center gap-1">
                    <Layers size={11} strokeWidth={2} />
                    <span>{q.subtitle}</span>
                  </p>
                )}
                {provinceName && mode === 'districts' && (
                  <p className="text-xs text-indigo-300/60 mt-1.5 flex items-center gap-1">
                    <MapPin size={11} strokeWidth={2} />
                    <span>{t(language, 'inProvince')} {provinceName}</span>
                  </p>
                )}
              </div>
            </div>

            <p className="text-[11px] text-slate-600 text-center">
              {t(language, 'clickMap')}
            </p>

            {canSkip && (
              <button
                onClick={skipQuestion}
                className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl
                  text-xs font-bold text-slate-500 border border-slate-700/50
                  hover:text-indigo-300 hover:border-indigo-500/40 hover:bg-indigo-500/8
                  transition-all duration-200"
              >
                <SkipForward size={13} strokeWidth={2.5} />
                {t(language, 'skip')}
              </button>
            )}
          </div>
        ) : (
          <div className={`rounded-2xl p-4 animate-bounce-in border ${
            feedback === 'correct'
              ? 'bg-emerald-500/10 border-emerald-500/25'
              : 'bg-rose-500/10 border-rose-500/25'
          }`}>
            <div className="flex items-center gap-2 mb-2">
              {feedback === 'correct'
                ? <CheckCircle2 size={20} className="text-emerald-400" strokeWidth={2} />
                : <XCircle size={20} className="text-rose-400" strokeWidth={2} />}
              <p className={`text-lg font-black ${feedback === 'correct' ? 'text-emerald-400' : 'text-rose-400'}`}>
                {feedback === 'correct' ? t(language, 'correct') : t(language, 'wrong')}
              </p>
            </div>

            {feedback === 'correct' && lastAnswer && (
              <div className="flex items-center gap-2">
                <span className="text-xs bg-emerald-500/20 border border-emerald-500/25 text-emerald-300 px-2.5 py-1 rounded-full font-bold">
                  {t(language, 'attemptNo').replace('{n}', String(lastAnswer.attempts ?? 1))}
                </span>
                {lastAnswer.distanceKm !== undefined && (
                  <span className="text-xs text-emerald-400/60">
                    {lastAnswer.distanceKm} {t(language, 'km')}
                  </span>
                )}
              </div>
            )}

            {feedback === 'wrong' && (
              <div className="mt-1 space-y-1">
                <p className="text-[10px] text-rose-400/60 uppercase tracking-widest font-bold">
                  {t(language, 'correctAnswer')}
                </p>
                <p className="font-bold text-slate-200">{targetName}</p>
                {lastAnswer?.distanceKm !== undefined && (
                  <p className="text-xs text-slate-500">
                    {lastAnswer.distanceKm} {t(language, 'km')}
                    {language === 'uz' ? ' uzoqda' : language === 'ru' ? ' от цели' : ' away'}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="p-4 border-t border-slate-800/60">
        <button
          onClick={goToMenu}
          className="w-full flex items-center justify-center gap-1.5
            text-xs text-slate-600 hover:text-rose-400 transition-colors duration-200 py-1.5 font-medium"
        >
          <X size={13} strokeWidth={2.5} />
          {t(language, 'mainMenu')}
        </button>
      </div>
    </div>
  );
}
