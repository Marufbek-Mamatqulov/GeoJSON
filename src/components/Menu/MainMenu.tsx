import { useMemo, useState } from 'react';
import { Globe } from 'lucide-react';
import { useSettingsStore } from '../../store/settingsStore';
import { ModeCard } from './ModeCard';
import { GameOptions } from './GameOptions';
import type { CountOption } from './GameOptions';
import { t } from '../../i18n';
import { MODES, MENU_CATEGORIES, isFeatureMode } from '../../config/modes';
import type { GameMode, Province, GameConfig, FeatureMode, MapFeature } from '../../types';

interface Props {
  provinces: Province[];
  features: Record<FeatureMode, MapFeature[]>;
  districtCount: number;
  cityCount: number;
  onStart: (c: GameConfig) => void;
  onBackToLanding: () => void;
}

export function MainMenu({ provinces, features, districtCount, cityCount, onStart, onBackToLanding }: Props) {
  const { language } = useSettingsStore();
  const [selectedMode, setSelectedMode] = useState<GameMode>('provinces');
  // Remembered per mode, so switching modes back and forth keeps the choice.
  const [scopes, setScopes] = useState<Partial<Record<GameMode, string>>>({});
  const [countLimit, setCountLimit] = useState<CountOption>(15);

  const provinceLabel = (p: Province) => (language === 'ru' ? p.nameRu : language === 'en' ? p.nameEn : p.nameUz);
  const scopeValue = scopes[selectedMode] ?? '';
  const setScope = (v: string) => setScopes(s => ({ ...s, [selectedMode]: v }));

  // Scope options: provinces for districts/cities; the object groups (river
  // basins, GES cascades, reserve / national park …) for feature modes.
  const scope = useMemo(() => {
    if (selectedMode === 'districts' || selectedMode === 'cities') {
      return {
        label: t(language, 'scopeLabel'),
        allLabel: t(language, 'scopeAll'),
        value: scopeValue,
        options: provinces.slice().sort((a, b) => a.order - b.order).map(p => ({ value: p.id, label: provinceLabel(p) })),
        onChange: setScope,
        scopedPlaysAll: true,
      };
    }
    if (isFeatureMode(selectedMode)) {
      const groups = [...new Set(features[selectedMode].map(f => f.group).filter((g): g is string => !!g))];
      if (groups.length < 2) return undefined;
      return {
        label: t(language, 'groupLabel'),
        allLabel: `${t(language, 'groupAll')} (${features[selectedMode].length})`,
        value: scopeValue,
        options: groups.map(g => ({ value: g, label: `${g} (${features[selectedMode].filter(f => f.group === g).length})` })),
        onChange: setScope,
      };
    }
    return undefined;
  }, [selectedMode, scopeValue, provinces, features, language]); // eslint-disable-line react-hooks/exhaustive-deps

  const totalAvailable = useMemo(() => {
    if (isFeatureMode(selectedMode)) {
      const all = features[selectedMode];
      return scopeValue ? all.filter(f => f.group === scopeValue).length : all.length;
    }
    if (selectedMode === 'provinces' || selectedMode === 'capitals') return provinces.length;
    if (selectedMode === 'districts') return districtCount;
    if (selectedMode === 'cities') return cityCount;
    return 15;
  }, [selectedMode, scopeValue, features, provinces, districtCount, cityCount]);

  const modeTitle = t(language, `mode_${selectedMode}` as 'mode_provinces');

  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center pt-16 px-4 md:px-8 pb-10 md:pb-16 overflow-hidden">
      <div className="absolute inset-0 dot-grid opacity-40 pointer-events-none" />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[380px] bg-indigo-600/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-72 h-72 bg-violet-600/10 rounded-full blur-3xl pointer-events-none" />

      <div className="relative text-center mb-7 md:mb-9 animate-fade-in">
        <div className="w-16 h-16 md:w-20 md:h-20 rounded-2xl bg-gradient-to-br from-indigo-500/20 to-violet-500/10
          border border-indigo-500/25 flex items-center justify-center mx-auto mb-4 animate-float">
          <Globe className="w-[30px] h-[30px] md:w-9 md:h-9 text-indigo-400" strokeWidth={1.5} />
        </div>
        <h1 className="text-3xl md:text-5xl lg:text-6xl font-black tracking-tight mb-1.5 leading-none">
          <span className="gradient-text">GeoO</span>
          <span className="text-slate-200">'yin</span>
        </h1>
        <p className="text-slate-500 text-sm md:text-base font-medium">{t(language, 'tagline')}</p>
      </div>

      <div className="relative w-full max-w-md md:max-w-xl lg:max-w-2xl space-y-4 md:space-y-5 animate-slide-up">
        <section>
          <p className="section-label md:text-sm mb-3">{t(language, 'chooseMode')}</p>
          <div className="space-y-4 md:space-y-5">
            {MENU_CATEGORIES.map(cat => (
              <div key={cat.labelKey}>
                <p className={`text-[9px] md:text-[11px] font-black uppercase tracking-[0.18em] mb-2 md:mb-3 px-0.5 ${cat.color}`}>
                  — {t(language, cat.labelKey)} —
                </p>
                <div className="grid grid-cols-3 gap-2 md:gap-3">
                  {cat.modes.map(id => (
                    <ModeCard
                      key={id}
                      mode={id}
                      Icon={MODES[id].Icon}
                      title={t(language, `mode_${id}` as 'mode_provinces')}
                      active={selectedMode === id}
                      onClick={() => setSelectedMode(id)}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        <GameOptions
          mode={selectedMode}
          modeTitle={modeTitle}
          scope={scope}
          count={countLimit}
          onCountChange={setCountLimit}
          totalAvailable={totalAvailable}
          onStart={onStart}
          onBack={onBackToLanding}
          backLabel={t(language, 'backHome')}
        />
      </div>
    </div>
  );
}
