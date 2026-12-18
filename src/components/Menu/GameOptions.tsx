import { useState } from 'react';
import { Play, BarChart3, ChevronLeft, Target, Layers, Tag, Eye, Share2 } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { useSettingsStore } from '../../store/settingsStore';
import { StatsModal } from '../Stats/StatsModal';
import { ShareModal } from '../UI/ShareModal';
import { t } from '../../i18n';
import { newSeed } from '../../utils/gameLogic';
import { buildGameLink } from '../../utils/share';
import type { GameConfig, GameMode, GameStrategy } from '../../types';

export type CountOption = 10 | 15 | 20 | null;
const COUNTS: CountOption[] = [10, 15, 20, null];

const STRATEGIES: { id: GameStrategy; Icon: LucideIcon; color: string; ring: string; bg: string }[] = [
  { id: 'seterra',  Icon: Target, color: 'text-indigo-400', ring: 'border-indigo-500/50 shadow-[0_0_14px_rgba(99,102,241,.25)]', bg: 'from-indigo-600/20 to-violet-600/10' },
  { id: 'worldgeo', Icon: Layers, color: 'text-cyan-400',   ring: 'border-cyan-500/50   shadow-[0_0_14px_rgba(6,182,212,.25)]',   bg: 'from-cyan-600/20   to-teal-600/10' },
];

interface Props {
  mode: GameMode;
  modeTitle: string;
  /** Optional scope selector (province / group / continent) */
  scope?: {
    label: string;
    allLabel: string;
    value: string;
    options: { value: string; label: string }[];
    onChange: (v: string) => void;
    /** When true a chosen scope plays every item (no count selector) */
    scopedPlaysAll?: boolean;
  };
  /** Scope chosen elsewhere (world section's step 1) — used when `scope` is absent */
  scopeValue?: string;
  scopeTitle?: string;
  /** Extra settings carried into the game config (e.g. world typing quiz) */
  extra?: Partial<GameConfig>;
  /** Hide the Seterra / WorldGeo choice (world typing quiz plays by fixed rules) */
  hideStrategy?: boolean;
  /** Extra button under "Start" */
  secondaryAction?: { label: string; onClick: () => void };
  count: CountOption;
  onCountChange: (c: CountOption) => void;
  /** Number of items available — used to show "Hammasi (N)" */
  totalAvailable: number;
  onStart: (c: GameConfig) => void;
  onBack: () => void;
  backLabel: string;
}

function Toggle({ on, color }: { on: boolean; color: string }) {
  return (
    <div className={`shrink-0 w-10 h-5 md:w-12 md:h-6 rounded-full relative transition-colors duration-200 ${on ? color : 'bg-slate-700'}`}>
      <div className={`absolute top-0.5 w-4 h-4 md:w-5 md:h-5 rounded-full bg-white shadow transition-transform duration-200 ${
        on ? 'translate-x-5 md:translate-x-6' : 'translate-x-0.5'
      }`} />
    </div>
  );
}

export function GameOptions({
  mode, modeTitle, scope, scopeValue, scopeTitle, extra, hideStrategy, secondaryAction,
  count, onCountChange, totalAvailable, onStart, onBack, backLabel,
}: Props) {
  const { setShowStats, showStats } = useGameStore();
  const { language, gameStrategy, setGameStrategy, showLabels, setShowLabels, showFoundNames, setShowFoundNames } = useSettingsStore();
  const [shareConfig, setShareConfig] = useState<GameConfig | null>(null);

  const isScoped = !!scope?.value;
  const showCount = !(isScoped && scope?.scopedPlaysAll);

  const makeConfig = (): GameConfig => ({
    mode,
    strategy: gameStrategy,
    scope: scope?.value || scopeValue || null,
    count: showCount ? count : null,
    labels: showLabels,
    foundNames: showFoundNames,
    seed: newSeed(),
    ...extra,
  });

  const scopeName = scope?.value ? scope.options.find(o => o.value === scope.value)?.label : scopeTitle ?? null;

  return (
    <>
      {scope && (
        <section className="space-y-2">
          <p className="section-label md:text-sm mb-2">{scope.label}</p>
          <select
            value={scope.value}
            onChange={e => scope.onChange(e.target.value)}
            className="w-full rounded-2xl border border-slate-700/50 bg-slate-800/60 px-4 py-3 md:py-4 text-sm md:text-base text-slate-100 outline-none focus:border-indigo-500/50"
          >
            <option value="">{scope.allLabel}</option>
            {scope.options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </section>
      )}

      {showCount && (
        <section>
          <p className="section-label md:text-sm mb-2">{t(language, 'countLabel')}</p>
          <div className="grid grid-cols-4 gap-1.5 md:gap-2">
            {COUNTS.map(c => {
              const label = c === null
                ? `${t(language, 'count_all')} (${totalAvailable})`
                : t(language, `count_${c}` as 'count_10');
              const disabled = c !== null && c >= totalAvailable;
              return (
                <button
                  key={String(c)}
                  onClick={() => onCountChange(c)}
                  disabled={disabled}
                  className={`py-2.5 md:py-3.5 rounded-xl text-xs md:text-sm font-bold border-2 transition-all duration-200 disabled:opacity-30 disabled:cursor-not-allowed ${
                    count === c
                      ? 'border-indigo-500/60 bg-indigo-500/15 text-indigo-300'
                      : 'border-slate-700/40 bg-slate-800/40 text-slate-500 hover:text-slate-300 hover:border-slate-600/60'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {!hideStrategy && <section>
        <p className="section-label md:text-sm mb-2">{t(language, 'strategyLabel')}</p>
        <div className="grid grid-cols-2 gap-2 md:gap-3">
          {STRATEGIES.map(({ id, Icon, color, ring, bg }) => {
            const active = gameStrategy === id;
            return (
              <button
                key={id}
                onClick={() => setGameStrategy(id)}
                className={`relative p-3.5 md:p-5 rounded-2xl border-2 text-left transition-all duration-300 overflow-hidden group ${
                  active
                    ? `bg-gradient-to-br ${bg} ${ring}`
                    : 'border-slate-700/40 bg-slate-800/40 hover:border-slate-600/60 hover:bg-slate-800/60'
                }`}
              >
                {active && <div className="absolute inset-0 shimmer pointer-events-none" />}
                <div className="flex items-center gap-1.5 md:gap-2 mb-1.5 md:mb-2">
                  <Icon className={`w-[15px] h-[15px] md:w-4 md:h-4 ${active ? color : 'text-slate-500 group-hover:text-slate-300'}`} strokeWidth={2} />
                  <span className={`font-black text-xs md:text-sm ${active ? color : 'text-slate-400 group-hover:text-slate-200'}`}>
                    {t(language, `strategy_${id}` as 'strategy_seterra')}
                  </span>
                </div>
                <p className="text-[10px] md:text-xs text-slate-600 leading-tight">{t(language, `strategy_${id}_desc` as 'strategy_seterra_desc')}</p>
              </button>
            );
          })}
        </div>
      </section>}

      <section className="space-y-2">
        <button
          onClick={() => setShowLabels(!showLabels)}
          className={`w-full flex items-center justify-between px-4 py-3 md:py-4 rounded-2xl border-2 transition-all duration-200 ${
            showLabels ? 'border-indigo-500/50 bg-indigo-500/10 text-indigo-300' : 'border-slate-700/40 bg-slate-800/40 text-slate-500'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Tag className="w-4 h-4 md:w-5 md:h-5" strokeWidth={2} />
            <span className="text-sm md:text-base font-bold">{t(language, 'optShowLabels')}</span>
          </div>
          <Toggle on={showLabels} color="bg-indigo-500" />
        </button>

        <button
          onClick={() => setShowFoundNames(!showFoundNames)}
          className={`w-full flex items-center justify-between px-4 py-3 md:py-4 rounded-2xl border-2 transition-all duration-200 ${
            showFoundNames ? 'border-cyan-500/50 bg-cyan-500/10 text-cyan-300' : 'border-slate-700/40 bg-slate-800/40 text-slate-500'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Eye className="w-4 h-4 md:w-5 md:h-5" strokeWidth={2} />
            <div className="text-left">
              <span className="text-sm md:text-base font-bold block">{t(language, 'optShowFound')}</span>
              <span className="text-[10px] md:text-xs text-slate-600 leading-tight">{t(language, 'optShowFoundDesc')}</span>
            </div>
          </div>
          <Toggle on={showFoundNames} color="bg-cyan-500" />
        </button>
      </section>

      <div className="space-y-2.5 md:space-y-3 pt-1">
        <button
          onClick={() => onStart(makeConfig())}
          className="w-full py-4 md:py-5 rounded-2xl font-black text-base md:text-lg text-white relative overflow-hidden group
            bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500
            shadow-glow hover:shadow-glow-lg active:scale-[.98] transition-all duration-200"
        >
          <span className="relative z-10 flex items-center justify-center gap-2">
            <Play className="w-[18px] h-[18px] md:w-5 md:h-5 fill-white" strokeWidth={2.5} />
            <span>{t(language, 'start')}</span>
          </span>
          <div className="absolute inset-0 bg-white/10 -translate-x-full group-hover:translate-x-full transition-transform duration-700 skew-x-12" />
        </button>

        {secondaryAction && (
          <button
            onClick={secondaryAction.onClick}
            className="w-full py-3 md:py-3.5 rounded-2xl font-bold text-sm md:text-base text-violet-300 border border-violet-500/30 bg-violet-500/8
              hover:bg-violet-500/15 hover:border-violet-500/50 transition-all duration-200"
          >
            {secondaryAction.label}
          </button>
        )}

        <div className="grid grid-cols-2 gap-2.5 md:gap-3">
          <button
            onClick={() => setShareConfig(makeConfig())}
            className="py-3 md:py-4 rounded-2xl font-bold text-sm md:text-base text-amber-300 border border-amber-500/30 bg-amber-500/8
              hover:bg-amber-500/15 hover:border-amber-500/50 transition-all duration-200 flex items-center justify-center gap-2"
          >
            <Share2 className="w-4 h-4 md:w-5 md:h-5" strokeWidth={2} />
            <span>{t(language, 'shareGame')}</span>
          </button>
          <button
            onClick={() => setShowStats(true)}
            className="py-3 md:py-4 rounded-2xl font-bold text-sm md:text-base text-slate-400 hover:text-slate-200
              border border-slate-700/50 hover:border-indigo-500/30 hover:bg-indigo-500/8 transition-all duration-200
              flex items-center justify-center gap-2"
          >
            <BarChart3 className="w-4 h-4 md:w-5 md:h-5" strokeWidth={2} />
            <span>{t(language, 'stats')}</span>
          </button>
        </div>

        <button
          onClick={onBack}
          className="w-full py-2 rounded-2xl font-medium text-xs text-slate-600 hover:text-slate-400 flex items-center justify-center gap-1.5 transition-colors duration-200"
        >
          <ChevronLeft size={13} strokeWidth={2.5} />
          {backLabel}
        </button>
      </div>

      {showStats && <StatsModal onClose={() => setShowStats(false)} />}
      {shareConfig && (
        <ShareModal
          title={t(language, 'shareGameTitle')}
          description={t(language, 'shareGameDesc')}
          url={buildGameLink(shareConfig)}
          text={`${t(language, 'shareGameText')}: ${modeTitle}${scopeName ? ` — ${scopeName}` : ''}`}
          onClose={() => setShareConfig(null)}
        />
      )}
    </>
  );
}
