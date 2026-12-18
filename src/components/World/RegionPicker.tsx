import { useMemo, useState } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import { countryName, flagUrl } from '../../utils/gameLogic';
import { wt } from './worldText';
import { t } from '../../i18n';
import type { Language, WorldCountry, WorldData } from '../../types';

export const CONTINENT_ORDER = ['AS', 'EU', 'AF', 'NA', 'SA', 'OC'] as const;

// The client's list shows Oceania as one group ("Avstraliya va Okeaniya (14)").
const OCEANIA_GROUP = 'OC_ALL';
const groupOf = (c: WorldCountry) => (c.continent === 'OC' ? OCEANIA_GROUP : c.region);

interface Props {
  world: WorldData;
  lang: Language;
  initial: Set<string>;
  onSave: (ids: Set<string>) => void;
  onClose: () => void;
}

function Check({ checked, onChange, className = '' }: { checked: boolean; onChange: (v: boolean) => void; className?: string }) {
  return (
    <input
      type="checkbox"
      checked={checked}
      onChange={e => onChange(e.target.checked)}
      className={`w-4 h-4 rounded cursor-pointer shrink-0 ${className}`}
    />
  );
}

export function RegionPicker({ world, lang, initial, onSave, onClose }: Props) {
  const [ids, setIds] = useState(() => new Set(initial));
  const [tab, setTab] = useState<string>('ALL');

  const byContinent = useMemo(() => {
    const m = new Map<string, WorldCountry[]>();
    for (const c of world.countries) m.set(c.continent, [...(m.get(c.continent) ?? []), c]);
    return m;
  }, [world]);

  const groupName = (g: string) => (g === OCEANIA_GROUP ? wt(lang, 'oceania') : world.regions[lang][g] ?? g);
  const setMany = (list: WorldCountry[], on: boolean) => setIds(prev => {
    const next = new Set(prev);
    list.forEach(c => (on ? next.add(c.id) : next.delete(c.id)));
    return next;
  });
  const allIn = (list: WorldCountry[]) => list.length > 0 && list.every(c => ids.has(c.id));

  const visible = tab === 'ALL' ? [...CONTINENT_ORDER] : [tab];
  const visibleCountries = visible.flatMap(c => byContinent.get(c) ?? []);

  return (
    <div className="fixed inset-0 z-[2000] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4" onClick={onClose}>
      <div
        className="w-full max-w-4xl max-h-[90dvh] flex flex-col rounded-2xl border border-slate-700 bg-[#0b1224] shadow-2xl overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
          <h3 className="font-black text-white text-sm sm:text-base flex items-center gap-2">
            <SlidersHorizontal size={16} className="text-sky-400" /> {wt(lang, 'modalTitle')}
          </h3>
          <button onClick={onClose} className="w-8 h-8 rounded-lg bg-slate-800 text-slate-400 hover:bg-slate-700 flex items-center justify-center">
            <X size={16} />
          </button>
        </div>

        <div className="px-3 py-2.5 border-b border-slate-800 flex gap-1.5 overflow-x-auto">
          {['ALL', ...CONTINENT_ORDER].map(code => {
            const n = code === 'ALL' ? world.countries.length : byContinent.get(code)?.length ?? 0;
            const label = code === 'ALL' ? `🌍 ${t(lang, 'continentAll')}` : world.continents[lang][code];
            return (
              <button
                key={code}
                onClick={() => setTab(code)}
                className={`shrink-0 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold transition ${
                  tab === code ? 'bg-amber-500 text-slate-950 shadow' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {label} ({n})
              </button>
            );
          })}
        </div>

        <div className="px-3 py-2 border-b border-slate-800 flex gap-2">
          <button onClick={() => setMany(visibleCountries, true)} className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-900/70 text-emerald-300 hover:bg-emerald-800">
            {wt(lang, 'selectAll')}
          </button>
          <button onClick={() => setMany(visibleCountries, false)} className="px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-900/70 text-rose-300 hover:bg-rose-800">
            {wt(lang, 'clear')}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-4">
          {visible.map(cont => {
            const list = byContinent.get(cont) ?? [];
            const groups = new Map<string, WorldCountry[]>();
            for (const c of list) groups.set(groupOf(c), [...(groups.get(groupOf(c)) ?? []), c]);
            const sortedGroups = [...groups.keys()].sort((a, b) => groupName(a).localeCompare(groupName(b)));
            return (
              <div key={cont} className="rounded-xl border border-slate-800 bg-slate-900/50 p-3 sm:p-4">
                <label className="flex items-center gap-2 pb-2 mb-3 border-b border-slate-800 font-black text-sky-400 text-sm sm:text-base cursor-pointer">
                  <Check checked={allIn(list)} onChange={v => setMany(list, v)} className="accent-sky-500" />
                  {world.continents[lang][cont]} ({list.length})
                </label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {sortedGroups.map(g => {
                    const members = [...(groups.get(g) ?? [])].sort((a, b) => countryName(a, lang).localeCompare(countryName(b, lang)));
                    return (
                      <div key={g} className="rounded-xl border border-slate-800 bg-slate-800/50 p-2.5">
                        <label className="flex items-center gap-2 mb-2 font-bold text-amber-300 text-xs sm:text-sm cursor-pointer">
                          <Check checked={allIn(members)} onChange={v => setMany(members, v)} className="accent-amber-500" />
                          {groupName(g)} ({members.length})
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {members.map(c => {
                            const on = ids.has(c.id);
                            return (
                              <label key={c.id} className={`flex items-center gap-2 text-xs p-1.5 rounded-lg cursor-pointer bg-slate-900/70 hover:bg-slate-900 ${on ? 'text-white font-semibold' : 'text-slate-500'}`}>
                                <Check checked={on} onChange={v => setMany([c], v)} className="accent-sky-500 !w-3.5 !h-3.5" />
                                <img src={flagUrl(c, 40)} alt="" className="w-5 h-3.5 object-cover rounded-sm shrink-0" loading="lazy" />
                                <span className="truncate">{countryName(c, lang)}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div className="px-4 py-3 border-t border-slate-800 flex items-center justify-between">
          <span className="text-xs sm:text-sm text-slate-300">
            {wt(lang, 'selected')} <b className="text-sky-400 text-base">{ids.size}</b>
          </span>
          <button
            disabled={ids.size === 0}
            onClick={() => onSave(ids)}
            className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white text-xs sm:text-sm font-bold shadow"
          >
            {wt(lang, 'save')}
          </button>
        </div>
      </div>
    </div>
  );
}
