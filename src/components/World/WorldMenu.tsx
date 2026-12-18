import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Globe2, SlidersHorizontal, MapPinned, Landmark, Flag, Compass, Hand, Keyboard,
  ListChecks, Brain, Play, ChevronLeft,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useSettingsStore } from '../../store/settingsStore';
import { GameOptions } from '../Menu/GameOptions';
import type { CountOption } from '../Menu/GameOptions';
import { t } from '../../i18n';
import { countriesInScope, customScope, isCustomScope } from '../../utils/gameLogic';
import { RegionPicker, CONTINENT_ORDER } from './RegionPicker';
import { wt } from './worldText';
import type { WorldTextKey } from './worldText';
import type { QuizKind, QuizSub } from './WorldQuiz';
import type { GameConfig, WorldData, WorldMode } from '../../types';

export { CONTINENT_ORDER };

export type WorldSection = 'map' | 'capitals' | 'flags' | 'explore';
type MapTarget = 'country' | 'capital' | 'flag';

const TARGET_MODE: Record<MapTarget, WorldMode> = {
  country: 'world_countries', capital: 'world_capitals', flag: 'world_flags',
};

// The menu remembers its choices while the page is open (coming back from a
// game shows the same selection).
const remembered = {
  scope: '',
  section: 'map' as WorldSection,
  target: 'country' as MapTarget,
  typing: false,
  sub: 'test' as QuizSub,
  count: 15 as CountOption,
};

interface Props {
  world: WorldData;
  onStart: (c: GameConfig) => void;
  onQuiz: (o: { kind: QuizKind; sub: QuizSub; count: number | null; scope: string }) => void;
  onExplore: (o: { scope: string; then?: GameConfig }) => void;
  onBackToLanding: () => void;
}

function Step({ n, title, right, children }: { n: number; title: string; right?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-3xl border border-slate-700/60 bg-slate-800/50 backdrop-blur p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h2 className="text-xs md:text-sm font-black text-sky-400 uppercase tracking-wider flex items-center gap-2">
          <span className="w-6 h-6 rounded-full bg-sky-500/20 text-sky-300 flex items-center justify-center text-[11px]">{n}</span>
          {title}
        </h2>
        {right}
      </div>
      {children}
    </section>
  );
}

function Choice({ active, onClick, Icon, label, tone = 'sky' }: {
  active: boolean; onClick: () => void; Icon: LucideIcon; label: string; tone?: 'sky' | 'amber';
}) {
  const on = tone === 'amber' ? 'bg-amber-500 text-slate-950 border-amber-400' : 'bg-sky-600 text-white border-sky-500';
  return (
    <button
      onClick={onClick}
      className={`py-3 px-3 rounded-xl border font-bold text-xs md:text-sm flex items-center justify-center gap-2 transition ${
        active ? `${on} shadow` : 'bg-slate-900/70 border-slate-700/60 text-slate-300 hover:bg-slate-800'
      }`}
    >
      <Icon size={15} /> {label}
    </button>
  );
}

const SECTIONS: { id: WorldSection; Icon: LucideIcon; title: WorldTextKey; desc: WorldTextKey; tint: string }[] = [
  { id: 'map',      Icon: MapPinned, title: 'card_map',      desc: 'card_map_desc',      tint: 'bg-sky-500/20 text-sky-300' },
  { id: 'capitals', Icon: Landmark,  title: 'card_capitals', desc: 'card_capitals_desc', tint: 'bg-amber-500/20 text-amber-300' },
  { id: 'flags',    Icon: Flag,      title: 'card_flags',    desc: 'card_flags_desc',    tint: 'bg-emerald-500/20 text-emerald-300' },
  { id: 'explore',  Icon: Compass,   title: 'card_explore',  desc: 'card_explore_desc',  tint: 'bg-violet-500/20 text-violet-300' },
];

const COUNTS: CountOption[] = [10, 15, 20, null];

export function WorldMenu({ world, onStart, onQuiz, onExplore, onBackToLanding }: Props) {
  const { language: lang } = useSettingsStore();
  const [scope, setScopeRaw] = useState(remembered.scope);
  const [section, setSectionRaw] = useState(remembered.section);
  const [target, setTargetRaw] = useState(remembered.target);
  const [typing, setTypingRaw] = useState(remembered.typing);
  const [sub, setSubRaw] = useState(remembered.sub);
  const [count, setCountRaw] = useState(remembered.count);
  const [picker, setPicker] = useState(false);

  const setScope = (v: string) => { remembered.scope = v; setScopeRaw(v); };
  const setSection = (v: WorldSection) => { remembered.section = v; setSectionRaw(v); };
  const setTarget = (v: MapTarget) => { remembered.target = v; setTargetRaw(v); };
  const setTyping = (v: boolean) => { remembered.typing = v; setTypingRaw(v); };
  const setSub = (v: QuizSub) => { remembered.sub = v; setSubRaw(v); };
  const setCount = (v: CountOption) => { remembered.count = v; setCountRaw(v); };

  const pool = useMemo(() => countriesInScope(world.countries, scope), [world, scope]);
  const total = pool.length;
  const custom = isCustomScope(scope);

  const continentCount = (c: string) => world.countries.filter(x => x.continent === c).length;

  // Picker → simplest scope that means the same set (whole world / a continent / a list).
  const saveSelection = (ids: Set<string>) => {
    setPicker(false);
    if (ids.size === world.countries.length) { setScope(''); return; }
    const cont = CONTINENT_ORDER.find(c => {
      const members = world.countries.filter(x => x.continent === c);
      return members.length === ids.size && members.every(x => ids.has(x.id));
    });
    setScope(cont ?? customScope([...ids].sort()));
  };

  const mode = TARGET_MODE[target];
  const scopeTitle = !scope
    ? t(lang, 'continentAll')
    : custom ? `${wt(lang, 'customScope')} (${total})` : world.continents[lang][scope];

  const continentBtn = (code: string, label: string, n: number) => {
    const active = scope === code;
    return (
      <button
        key={code || 'world'}
        onClick={() => setScope(code)}
        className={`py-2.5 px-2 rounded-xl text-xs md:text-sm flex flex-col items-center justify-center gap-0.5 transition border ${
          active ? 'bg-amber-500 text-slate-950 font-black border-amber-400 shadow' : 'bg-slate-900/70 text-slate-200 font-semibold border-slate-700/60 hover:bg-slate-800'
        }`}
      >
        <span className="text-center leading-tight">{label}</span>
        <span className={`text-[11px] ${active ? 'opacity-80' : 'text-slate-500'}`}>({n})</span>
      </button>
    );
  };

  return (
    <div className="relative min-h-screen flex flex-col items-center pt-20 px-4 md:px-8 pb-10 md:pb-16 overflow-hidden">
      <div className="absolute inset-0 dot-grid opacity-40 pointer-events-none" />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[380px] bg-sky-600/10 rounded-full blur-3xl pointer-events-none" />

      <div className="relative text-center mb-6 animate-fade-in">
        <div className="w-14 h-14 md:w-16 md:h-16 rounded-2xl bg-gradient-to-br from-sky-500/20 to-indigo-500/10
          border border-sky-500/25 flex items-center justify-center mx-auto mb-3">
          <Globe2 className="w-7 h-7 md:w-8 md:h-8 text-sky-400" strokeWidth={1.5} />
        </div>
        <h1 className="text-3xl md:text-4xl font-black tracking-tight mb-1 text-slate-100">{t(lang, 'worldTitle')}</h1>
        <p className="text-slate-500 text-sm font-medium">{t(lang, 'worldTagline')}</p>
      </div>

      <div className="relative w-full max-w-5xl space-y-4 animate-slide-up">
        {/* 1. Region */}
        <Step
          n={1}
          title={wt(lang, 'step1')}
          right={
            <button
              onClick={() => setPicker(true)}
              className={`px-3 py-1.5 rounded-xl text-xs md:text-sm font-bold border flex items-center gap-2 transition ${
                custom ? 'bg-amber-500/20 border-amber-400/60 text-amber-200' : 'bg-sky-600/25 hover:bg-sky-600/40 border-sky-500/40 text-sky-200'
              }`}
            >
              <SlidersHorizontal size={14} /> {wt(lang, 'customFilter')}
              <span className="bg-sky-500 text-slate-950 font-black px-2 py-0.5 rounded-md text-xs">{total}</span>
            </button>
          }
        >
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
            {continentBtn('', `🌍 ${t(lang, 'continentAll')}`, world.countries.length)}
            {CONTINENT_ORDER.map(c => continentBtn(c, world.continents[lang][c], continentCount(c)))}
          </div>
          {custom && (
            <p className="mt-2 text-xs font-bold text-amber-300">{wt(lang, 'customScope')}: {total}</p>
          )}
        </Step>

        {/* 2. Section */}
        <Step n={2} title={wt(lang, 'step2')}>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {SECTIONS.map(s => {
              const active = section === s.id;
              return (
                <button
                  key={s.id}
                  onClick={() => setSection(s.id)}
                  className={`p-4 rounded-2xl border-2 text-left flex flex-col gap-2 transition ${
                    active ? 'border-sky-500 bg-sky-500/15 shadow-lg' : 'border-slate-700/60 bg-slate-900/60 hover:bg-slate-800/70'
                  }`}
                >
                  <span className={`w-10 h-10 rounded-xl flex items-center justify-center ${active ? 'bg-sky-500 text-white' : s.tint}`}>
                    <s.Icon size={19} />
                  </span>
                  <span>
                    <span className="block font-black text-white text-sm md:text-base">{wt(lang, s.title)}</span>
                    <span className="block text-[11px] text-slate-400 mt-0.5 leading-snug">{wt(lang, s.desc)}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </Step>

        {/* 3. Settings */}
        {section === 'map' && (
          <Step n={3} title={wt(lang, 'step3')}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
              <div className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-3">
                <p className="text-[11px] font-bold text-slate-400 uppercase mb-2">{wt(lang, 'targetLbl')}</p>
                <div className="grid grid-cols-3 gap-2">
                  <Choice active={target === 'country'} onClick={() => setTarget('country')} Icon={Globe2} label={wt(lang, 'target_country')} />
                  <Choice active={target === 'capital'} onClick={() => setTarget('capital')} Icon={Landmark} label={wt(lang, 'target_capital')} />
                  <Choice active={target === 'flag'} onClick={() => setTarget('flag')} Icon={Flag} label={wt(lang, 'target_flag')} />
                </div>
              </div>
              <div className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-3">
                <p className="text-[11px] font-bold text-slate-400 uppercase mb-2">{wt(lang, 'styleLbl')}</p>
                <div className="grid grid-cols-2 gap-2">
                  <Choice tone="amber" active={!typing} onClick={() => setTyping(false)} Icon={Hand} label={wt(lang, 'style_click')} />
                  <Choice tone="amber" active={typing} onClick={() => setTyping(true)} Icon={Keyboard} label={wt(lang, 'style_typing')} />
                </div>
              </div>
            </div>
            <div className="max-w-2xl mx-auto space-y-4">
              <GameOptions
                mode={mode}
                modeTitle={wt(lang, 'card_map')}
                scopeValue={scope}
                scopeTitle={scopeTitle}
                extra={{ typing }}
                hideStrategy={typing}
                secondaryAction={{
                  label: wt(lang, 'exploreFirst'),
                  onClick: () => onExplore({
                    scope,
                    then: {
                      mode, strategy: useSettingsStore.getState().gameStrategy, scope: scope || null, count,
                      labels: useSettingsStore.getState().showLabels, foundNames: useSettingsStore.getState().showFoundNames,
                      seed: Math.floor(Math.random() * 2 ** 31), typing,
                    },
                  }),
                }}
                count={count}
                onCountChange={setCount}
                totalAvailable={total}
                onStart={onStart}
                onBack={onBackToLanding}
                backLabel={t(lang, 'backHome')}
              />
            </div>
          </Step>
        )}

        {(section === 'capitals' || section === 'flags') && (
          <Step n={3} title={wt(lang, 'step3')}>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-4">
              <Choice active={sub === 'test'} onClick={() => setSub('test')} Icon={ListChecks} label={wt(lang, 'sub_test')} />
              <Choice active={sub === 'memory'} onClick={() => setSub('memory')} Icon={Brain} label={wt(lang, 'sub_memory')} />
              <Choice active={sub === 'typing'} onClick={() => setSub('typing')} Icon={Keyboard} label={wt(lang, 'sub_typing')} />
            </div>
            <p className="section-label md:text-sm mb-2">{t(lang, 'countLabel')}</p>
            <div className="grid grid-cols-4 gap-1.5 md:gap-2 mb-4">
              {COUNTS.map(c => (
                <button
                  key={String(c)}
                  onClick={() => setCount(c)}
                  disabled={c !== null && c >= total}
                  className={`py-2.5 rounded-xl text-xs md:text-sm font-bold border-2 transition disabled:opacity-30 ${
                    count === c ? 'border-indigo-500/60 bg-indigo-500/15 text-indigo-300' : 'border-slate-700/40 bg-slate-800/40 text-slate-500 hover:text-slate-300'
                  }`}
                >
                  {c === null ? `${t(lang, 'count_all')} (${total})` : t(lang, `count_${c}` as 'count_10')}
                </button>
              ))}
            </div>
            <StartButton
              label={wt(lang, 'start')}
              onClick={() => onQuiz({
                kind: section,
                sub,
                count: count !== null && count < total ? count : null,
                scope,
              })}
            />
          </Step>
        )}

        {section === 'explore' && (
          <div className="max-w-md mx-auto w-full">
            <StartButton label={wt(lang, 'card_explore')} onClick={() => onExplore({ scope })} />
          </div>
        )}

        {section !== 'map' && (
          <button
            onClick={onBackToLanding}
            className="w-full py-2 text-xs text-slate-600 hover:text-slate-400 flex items-center justify-center gap-1.5"
          >
            <ChevronLeft size={13} /> {t(lang, 'backHome')}
          </button>
        )}
      </div>

      {picker && (
        <RegionPicker
          world={world}
          lang={lang}
          initial={new Set(pool.map(c => c.id))}
          onSave={saveSelection}
          onClose={() => setPicker(false)}
        />
      )}
    </div>
  );
}

function StartButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="w-full py-4 rounded-2xl font-black text-base md:text-lg text-white flex items-center justify-center gap-2
        bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 shadow-lg active:scale-[.98] transition"
    >
      <Play size={18} className="fill-white" /> {label}
    </button>
  );
}
