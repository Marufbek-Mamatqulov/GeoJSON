import { useMemo, useState } from 'react';
import {
  Trophy, Award, Star, ThumbsUp, TrendingUp, RefreshCw, Home, CheckCircle2, XCircle,
  Sparkles, AlertTriangle, Lightbulb, RotateCcw, MousePointerClick, Clock, Target,
  Share2, Swords, Info,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { useSettingsStore } from '../../store/settingsStore';
import { loadStats } from '../../utils/storage';
import { computeFinalScore, formatClock, formatDuration, SCORE_MAX } from '../../utils/gameLogic';
import { buildGameLink, renderResultCard } from '../../utils/share';
import { ShareModal } from '../UI/ShareModal';
import { t } from '../../i18n';
import type { TranslationKey } from '../../i18n';
import type { MapFeature, Province } from '../../types';

interface Props {
  onPlayAgain: () => void;
  onGoToMenu?: () => void;
  onRetryWrong?: () => void;
  provinces: Province[];
  /** Objects of the feature mode just played (for the "learn more" notes) */
  features?: MapFeature[];
}

type Grade = 'S' | 'A' | 'B' | 'C' | 'D';

const GRADE_CONFIG: Record<Grade, {
  Icon: LucideIcon; labelKey: TranslationKey; iconColor: string; bg: string; border: string; textGradient: string;
}> = {
  S: { Icon: Trophy,     labelKey: 'grade_S', iconColor: 'text-amber-300',  bg: 'from-amber-500/25  to-yellow-500/10',  border: 'border-amber-500/40',  textGradient: 'from-yellow-300 via-amber-400 to-orange-400' },
  A: { Icon: Award,      labelKey: 'grade_A', iconColor: 'text-indigo-300', bg: 'from-indigo-500/25 to-violet-500/10',  border: 'border-indigo-500/40', textGradient: 'from-indigo-300 via-violet-400 to-purple-400' },
  B: { Icon: Star,       labelKey: 'grade_B', iconColor: 'text-cyan-300',   bg: 'from-cyan-500/20   to-blue-500/10',    border: 'border-cyan-500/35',   textGradient: 'from-cyan-300   via-blue-400  to-indigo-400' },
  C: { Icon: ThumbsUp,   labelKey: 'grade_C', iconColor: 'text-slate-300',  bg: 'from-slate-600/20  to-slate-700/10',   border: 'border-slate-500/35',  textGradient: 'from-slate-300  via-slate-400 to-slate-500' },
  D: { Icon: TrendingUp, labelKey: 'grade_D', iconColor: 'text-rose-300',   bg: 'from-rose-500/20   to-red-500/10',     border: 'border-rose-500/35',   textGradient: 'from-rose-300   via-red-400   to-orange-400' },
};

function getGrade(score: number): Grade {
  const pct = (score / SCORE_MAX) * 100;
  if (pct >= 90) return 'S';
  if (pct >= 75) return 'A';
  if (pct >= 60) return 'B';
  if (pct >= 40) return 'C';
  return 'D';
}

function StatTile({ Icon, value, label, color, wide }: { Icon: LucideIcon; value: string | number; label: string; color: string; wide?: boolean }) {
  return (
    <div className={`rounded-2xl bg-slate-800/50 border border-slate-700/40 p-3 text-center ${wide ? 'col-span-2' : ''}`}>
      <Icon size={18} className={`${color} mx-auto mb-1`} strokeWidth={2} />
      <p className={`text-xl font-black ${color} tabular-nums`}>{value}</p>
      <p className="text-[9px] text-slate-600 mt-0.5 uppercase tracking-wide font-bold">{label}</p>
    </div>
  );
}

export function ResultModal({ onPlayAgain, onGoToMenu, onRetryWrong, provinces, features = [] }: Props) {
  const { answers, questions, mode, elapsedSeconds, goToMenu, config, challenge } = useGameStore();
  const handleMenu = () => { if (onGoToMenu) onGoToMenu(); else goToMenu(); };
  const { language } = useSettingsStore();
  const [sharing, setSharing] = useState(false);
  const stats = useMemo(loadStats, []);

  const b = computeFinalScore(answers, elapsedSeconds, questions.length);
  const score = b.score;
  const grade = getGrade(score);
  const cfg = GRADE_CONFIG[grade];
  const { Icon } = cfg;
  const clock = formatClock(elapsedSeconds);
  const spelled = formatDuration(elapsedSeconds, language);
  const modeTitle = t(language, `mode_${mode}` as 'mode_provinces');

  // Stats were saved before this screen opened, so "best" already includes
  // this game: it's a record when this score equals the stored best.
  const isHighScore = score > 0 && score >= (stats.highScores[mode] ?? 0);

  // ── Mistakes with a short "learn more" note ──
  const cap = language.charAt(0).toUpperCase() + language.slice(1);
  const provMap = new Map<string, Province>(provinces.map(p => [p.id, p]));
  const featMap = new Map(features.map(f => [f.id, f]));
  const qMap = new Map(questions.map(q => [q.id, q]));
  const mistakes = answers
    .filter(a => !a.correct || (a.attempts ?? 1) > 1)
    .map(a => ({ a, q: qMap.get(a.questionId) }))
    .filter((x): x is { a: typeof x.a; q: NonNullable<typeof x.q> } => !!x.q)
    .map(({ a, q }) => {
      const name = q[`targetName${cap}` as 'targetNameUz'];
      const feat = featMap.get(q.targetId);
      const prov = q.correctProvinceId ? provMap.get(q.correctProvinceId) : undefined;
      const fact = feat?.descUz
        ?? (prov ? ((prov[`funFact${cap}` as 'funFactUz'] ?? prov.funFactUz) as string | undefined) : undefined);
      return { id: q.id, name, fact, missed: !a.correct, attempts: a.attempts ?? 1 };
    });
  const missedCount = mistakes.filter(m => m.missed).length;

  const beat = challenge ? score - challenge.score : 0;

  const shareText = t(language, 'shareResultText')
    .replace('{mode}', modeTitle)
    .replace('{score}', String(score))
    .replace('{correct}', `${b.correct}/${questions.length}`)
    .replace('{time}', clock);

  const shareUrl = config
    ? buildGameLink(config, { score, time: elapsedSeconds, correct: b.correct, total: questions.length })
    : window.location.origin;

  const makeImage = () => renderResultCard({
    title: modeTitle,
    subtitle: [config?.scope ? (provMap.get(config.scope)?.[`name${cap}` as 'nameUz'] ?? config.scope) : null, t(language, `strategy_${config?.strategy ?? 'seterra'}` as 'strategy_seterra')].filter(Boolean).join(' · '),
    score,
    scoreLabel: `${t(language, 'finalScore')} / ${SCORE_MAX}`,
    rows: [
      [t(language, 'correctAnswers'), `${b.correct}/${questions.length}`],
      [t(language, 'accuracy'), `${b.accuracyPct}%`],
      [t(language, 'wrongAnswers'), String(b.wrongClicks)],
      [t(language, 'totalAttempts'), String(b.clicks)],
      [t(language, 'totalTime'), clock],
      [t(language, 'avgPerQuestion'), `${b.avgSec} s`],
    ],
    footer: window.location.host || "GeoO'yin",
  });

  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center px-4 py-12 pt-24 overflow-hidden bg-[#050814]">
      <div className="absolute inset-0 dot-grid opacity-30 pointer-events-none" />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[500px] h-[300px] bg-indigo-600/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 right-1/4 w-56 h-56 bg-violet-600/8 rounded-full blur-3xl pointer-events-none" />

      <div className="relative w-full max-w-md animate-bounce-in">
        <div className="text-center mb-6">
          <div className={`inline-flex items-center justify-center w-24 h-24 rounded-3xl bg-gradient-to-br ${cfg.bg} border ${cfg.border} shadow-2xl mb-4 animate-float`}>
            <Icon size={42} className={cfg.iconColor} strokeWidth={1.5} />
          </div>
          <div className={`text-3xl font-black tracking-tight mb-1 bg-gradient-to-r ${cfg.textGradient} bg-clip-text text-transparent`}>
            {t(language, cfg.labelKey)}
          </div>
          <p className="text-xs text-slate-500 font-semibold mb-2">{modeTitle}</p>
          {isHighScore && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/12 border border-amber-500/25 text-amber-300 text-xs font-bold">
              <Sparkles size={12} strokeWidth={2} />
              {t(language, 'newHighScore')}
            </div>
          )}
        </div>

        {/* Final score */}
        <div className="rounded-3xl bg-gradient-to-br from-indigo-500/12 to-violet-500/8 border border-indigo-500/20 p-6 mb-3 text-center relative overflow-hidden">
          <div className="absolute inset-0 shimmer pointer-events-none" />
          <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-1">{t(language, 'finalScore')}</p>
          <p className="text-6xl font-black gradient-text tabular-nums leading-none">{score}</p>
          <p className="text-xs text-slate-600 mt-2 font-medium">/ {SCORE_MAX}</p>

          {/* How the score was built */}
          <div className="relative mt-4 grid grid-cols-3 gap-1.5 text-left">
            {[
              { label: t(language, 'accuracy'), pct: b.accuracyPct, w: '60%', color: 'bg-emerald-500' },
              { label: t(language, 'totalAttempts'), pct: b.attemptPct, w: '25%', color: 'bg-amber-500' },
              { label: t(language, 'speed'), pct: b.speedPct, w: '15%', color: 'bg-cyan-500' },
            ].map(x => (
              <div key={x.label} className="rounded-xl bg-slate-900/50 border border-slate-700/40 p-2">
                <p className="text-[9px] text-slate-500 font-bold uppercase tracking-wide truncate">{x.label} · {x.w}</p>
                <p className="text-sm font-black text-slate-200 tabular-nums">{x.pct}%</p>
                <div className="h-1 rounded-full bg-slate-800 mt-1 overflow-hidden">
                  <div className={`h-full ${x.color}`} style={{ width: `${x.pct}%` }} />
                </div>
              </div>
            ))}
          </div>
          <p className="relative mt-2 text-[10px] text-slate-600 flex items-center justify-center gap-1">
            <Info size={10} /> {t(language, 'scoreExplain')}
          </p>
        </div>

        {challenge && (
          <div className={`rounded-2xl p-3 mb-3 flex items-center gap-3 border ${
            beat >= 0 ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300' : 'bg-rose-500/10 border-rose-500/25 text-rose-300'
          }`}>
            <Swords size={20} className="shrink-0" />
            <div className="text-xs font-bold leading-snug">
              <p>{t(language, 'challengeFriend')}: {challenge.score} · {formatClock(challenge.time)} · {challenge.correct}/{challenge.total}</p>
              <p className="opacity-80">{beat >= 0 ? t(language, 'challengeWon') : t(language, 'challengeLost')}</p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 mb-6">
          <StatTile Icon={CheckCircle2} value={`${b.correct}/${questions.length}`} label={t(language, 'correctAnswers')} color="text-emerald-400" />
          <StatTile Icon={XCircle} value={b.wrongClicks} label={t(language, 'wrongAnswers')} color="text-rose-400" />
          <StatTile Icon={Target} value={`${b.accuracyPct}%`} label={t(language, 'accuracy')} color="text-indigo-400" />
          <StatTile Icon={MousePointerClick} value={b.clicks} label={t(language, 'totalAttempts')} color="text-amber-400" />
          <div className="rounded-2xl bg-slate-800/50 border border-slate-700/40 p-3 text-center col-span-2">
            <Clock size={18} className="text-cyan-400 mx-auto mb-1" strokeWidth={2} />
            <p className="text-2xl font-black text-cyan-400 tabular-nums">{clock}</p>
            <p className="text-[11px] text-slate-400 font-semibold">{spelled}</p>
            <p className="text-[9px] text-slate-600 mt-0.5 uppercase tracking-wide font-bold">
              {t(language, 'totalTime')} · {t(language, 'avgPerQuestion')}: {b.avgSec} s
            </p>
          </div>
        </div>

        {mistakes.length > 0 && (
          <div className="mb-5">
            <p className="text-[10px] uppercase tracking-widest font-bold text-rose-400/80 flex items-center gap-1.5 mb-2.5">
              <AlertTriangle size={12} strokeWidth={2.5} />
              {t(language, 'mistakesTitle')}
            </p>
            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {mistakes.map(m => (
                <div key={m.id} className={`rounded-2xl bg-slate-800/50 border p-3 ${m.missed ? 'border-rose-500/20' : 'border-amber-500/15'}`}>
                  <p className="text-sm font-bold text-slate-200 flex items-center gap-1.5">
                    <XCircle size={13} className={`${m.missed ? 'text-rose-400' : 'text-amber-400'} shrink-0`} strokeWidth={2} />
                    <span className="flex-1">{m.name}</span>
                    <span className="text-[10px] font-bold text-slate-500">
                      {m.missed ? t(language, 'notFound') : t(language, 'attemptNo').replace('{n}', String(m.attempts))}
                    </span>
                  </p>
                  {m.fact && (
                    <p className="text-[11px] text-slate-500 leading-relaxed mt-1.5 flex items-start gap-1.5">
                      <Lightbulb size={11} className="text-amber-400/70 shrink-0 mt-0.5" strokeWidth={2} />
                      <span>{m.fact}</span>
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-2">
          <button
            onClick={onPlayAgain}
            className="w-full py-4 rounded-2xl font-black text-base text-white relative overflow-hidden group
              bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500
              shadow-glow hover:shadow-glow-lg active:scale-[.98] transition-all duration-200"
          >
            <span className="relative z-10 flex items-center justify-center gap-2">
              <RefreshCw size={17} strokeWidth={2.5} />
              <span>{t(language, 'playAgain')}</span>
            </span>
            <div className="absolute inset-0 bg-white/10 -translate-x-full group-hover:translate-x-full transition-transform duration-700 skew-x-12" />
          </button>

          <button
            onClick={() => setSharing(true)}
            className="w-full py-3.5 rounded-2xl font-bold text-sm text-amber-300 border border-amber-500/35 bg-amber-500/8
              hover:bg-amber-500/15 hover:border-amber-500/50 active:scale-[.98] transition-all duration-200 flex items-center justify-center gap-2"
          >
            <Share2 size={15} strokeWidth={2.5} />
            <span>{t(language, 'shareResult')}</span>
          </button>

          {missedCount > 0 && onRetryWrong && (
            <button
              onClick={onRetryWrong}
              className="w-full py-3.5 rounded-2xl font-bold text-sm text-rose-300 border border-rose-500/35 bg-rose-500/8
                hover:bg-rose-500/15 hover:border-rose-500/50 active:scale-[.98] transition-all duration-200 flex items-center justify-center gap-2"
            >
              <RotateCcw size={15} strokeWidth={2.5} />
              <span>{t(language, 'retryWrong')}</span>
              <span className="ml-1 px-1.5 py-0.5 rounded-full bg-rose-500/20 text-[11px] font-black text-rose-400">{missedCount}</span>
            </button>
          )}

          <button
            onClick={handleMenu}
            className="w-full py-3 rounded-2xl font-bold text-sm text-slate-400 hover:text-slate-200 border border-slate-700/50
              hover:border-indigo-500/30 hover:bg-indigo-500/8 transition-all duration-200 flex items-center justify-center gap-2"
          >
            <Home size={15} strokeWidth={2} />
            <span>{t(language, 'mainMenu')}</span>
          </button>
        </div>
      </div>

      {sharing && (
        <ShareModal
          title={t(language, 'shareResultTitle')}
          description={t(language, 'shareResultDesc')}
          url={shareUrl}
          text={shareText}
          makeImage={makeImage}
          imageName={`geooyin-${mode}-${score}.png`}
          onClose={() => setSharing(false)}
        />
      )}
    </div>
  );
}
