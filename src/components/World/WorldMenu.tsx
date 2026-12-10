import { useMemo, useState } from 'react';
import { Globe2 } from 'lucide-react';
import { useSettingsStore } from '../../store/settingsStore';
import { ModeCard } from '../Menu/ModeCard';
import { GameOptions } from '../Menu/GameOptions';
import type { CountOption } from '../Menu/GameOptions';
import { t } from '../../i18n';
import { MODES, WORLD_MODES } from '../../config/modes';
import { countriesInScope } from '../../utils/gameLogic';
import type { GameConfig, WorldData, WorldMode } from '../../types';

interface Props {
  world: WorldData;
  onStart: (c: GameConfig) => void;
  onBackToLanding: () => void;
}

export const CONTINENT_ORDER = ['AS', 'EU', 'AF', 'NA', 'SA', 'OC'] as const;

export function WorldMenu({ world, onStart, onBackToLanding }: Props) {
  const { language } = useSettingsStore();
  const [mode, setMode] = useState<WorldMode>('world_countries');
  const [continent, setContinent] = useState('');
  const [count, setCount] = useState<CountOption>(15);

  const total = useMemo(() => countriesInScope(world.countries, continent).length, [world, continent]);

  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center pt-16 px-4 md:px-8 pb-10 md:pb-16 overflow-hidden">
      <div className="absolute inset-0 dot-grid opacity-40 pointer-events-none" />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[380px] bg-sky-600/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-72 h-72 bg-indigo-600/10 rounded-full blur-3xl pointer-events-none" />

      <div className="relative text-center mb-7 md:mb-9 animate-fade-in">
        <div className="w-16 h-16 md:w-20 md:h-20 rounded-2xl bg-gradient-to-br from-sky-500/20 to-indigo-500/10
          border border-sky-500/25 flex items-center justify-center mx-auto mb-4 animate-float">
          <Globe2 className="w-[30px] h-[30px] md:w-9 md:h-9 text-sky-400" strokeWidth={1.5} />
        </div>
        <h1 className="text-3xl md:text-5xl font-black tracking-tight mb-1.5 leading-none text-slate-100">
          {t(language, 'worldTitle')}
        </h1>
        <p className="text-slate-500 text-sm md:text-base font-medium">{t(language, 'worldTagline')}</p>
      </div>

      <div className="relative w-full max-w-md md:max-w-xl lg:max-w-2xl space-y-4 md:space-y-5 animate-slide-up">
        <section>
          <p className="section-label md:text-sm mb-3">{t(language, 'chooseMode')}</p>
          <div className="grid grid-cols-3 gap-2 md:gap-3">
            {WORLD_MODES.map(id => (
              <ModeCard
                key={id}
                mode={id}
                Icon={MODES[id].Icon}
                title={t(language, `mode_${id}` as 'mode_world_countries')}
                active={mode === id}
                onClick={() => setMode(id)}
              />
            ))}
          </div>
        </section>

        <GameOptions
          mode={mode}
          modeTitle={t(language, `mode_${mode}` as 'mode_world_countries')}
          scope={{
            label: t(language, 'continentLabel'),
            allLabel: `${t(language, 'continentAll')} (${world.countries.length})`,
            value: continent,
            options: CONTINENT_ORDER.map(c => ({
              value: c,
              label: `${world.continents[language][c]} (${countriesInScope(world.countries, c).length})`,
            })),
            onChange: setContinent,
          }}
          count={count}
          onCountChange={setCount}
          totalAvailable={total}
          onStart={onStart}
          onBack={onBackToLanding}
          backLabel={t(language, 'backHome')}
        />
      </div>
    </div>
  );
}
