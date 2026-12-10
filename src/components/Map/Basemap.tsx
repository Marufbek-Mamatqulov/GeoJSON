import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { TileLayer, Pane } from 'react-leaflet';
import { Layers, Lock, Check } from 'lucide-react';
import { useSettingsStore } from '../../store/settingsStore';
import { t } from '../../i18n';
import type { TranslationKey } from '../../i18n';
import type { Basemap } from '../../types';
import { LIVE_BASEMAPS, BASEMAP_ORDER, BASEMAP_ATTR, usableBasemap } from '../../utils/basemap';

/** The background the user picked, after the "no labels in a quiz" rule. */
export function useBasemap(): Basemap {
  const { basemap, showLabels } = useSettingsStore();
  return usableBasemap(basemap, showLabels);
}

/**
 * Tile layers for the chosen background. Goes inside <MapContainer>.
 * `plainUrl` is what "Oddiy" shows (null = no tiles, just the sea colour).
 */
export function BasemapTiles({ plainUrl }: { plainUrl: string | null }) {
  const b = useBasemap();
  if (b === 'plain') {
    return plainUrl ? <TileLayer key={plainUrl} url={plainUrl} attribution={BASEMAP_ATTR} maxNativeZoom={16} maxZoom={19} /> : null;
  }
  const cfg = LIVE_BASEMAPS[b];
  return (
    <>
      <TileLayer key={cfg.base.url} url={cfg.base.url} maxNativeZoom={cfg.base.maxNativeZoom} maxZoom={19} attribution={cfg.base.attribution} />
      {cfg.labels && (
        // Own pane above the game shapes so names stay readable.
        <Pane name="basemap-labels" style={{ zIndex: 450, pointerEvents: 'none' }}>
          <TileLayer key={cfg.labels.url} url={cfg.labels.url} maxNativeZoom={cfg.labels.maxNativeZoom} maxZoom={19} />
        </Pane>
      )}
    </>
  );
}

/**
 * Wraps a map. On a live background the game shapes are blended (multiply)
 * onto the tiles: white areas let the terrain/satellite show through, colours
 * (found, missed, provinces) tint it.
 */
export function MapFrame({ children, className = '' }: { children: ReactNode; className?: string }) {
  const b = useBasemap();
  return (
    <div className={`relative isolate w-full h-full ${b !== 'plain' ? 'map-live' : ''} ${className}`}>
      {children}
      <BasemapSwitcher />
    </div>
  );
}

const SWATCH_PLAIN = 'bg-[linear-gradient(135deg,#f1f5f9_0%,#f1f5f9_48%,#94a3b8_50%,#1e293b_52%,#1e293b_100%)]';

function BasemapSwitcher() {
  const { basemap, setBasemap, showLabels, language } = useSettingsStore();
  const active = usableBasemap(basemap, showLabels);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const label = (b: Basemap) => t(language, `basemap_${b}` as TranslationKey);
  const anyLocked = !showLabels;

  return (
    <div ref={ref} className="absolute top-3 right-3 z-[1000] flex flex-col items-end gap-2">
      <button
        onClick={() => setOpen(o => !o)}
        title={t(language, 'basemap')}
        className="flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-xl bg-slate-900/85 hover:bg-slate-800/95 border border-slate-600/60 text-slate-100 text-xs font-bold shadow-lg backdrop-blur-md transition-colors"
      >
        <span className={`w-7 h-7 rounded-lg overflow-hidden border border-white/20 shrink-0 ${active === 'plain' ? SWATCH_PLAIN : ''}`}>
          {active !== 'plain' && <img src={LIVE_BASEMAPS[active].thumb} alt="" className="w-full h-full object-cover" />}
        </span>
        <Layers size={14} className="text-indigo-300" />
        <span className="hidden sm:inline">{label(active)}</span>
      </button>

      {open && (
        <div className="w-64 rounded-2xl bg-slate-900/95 border border-slate-700/70 shadow-2xl backdrop-blur-md p-2 animate-scale-in">
          <p className="px-2 pt-1 pb-2 text-[10px] font-black uppercase tracking-widest text-slate-500">{t(language, 'basemap')}</p>
          <div className="grid grid-cols-3 gap-1.5">
            {BASEMAP_ORDER.map(b => {
              const locked = b !== 'plain' && LIVE_BASEMAPS[b].labelled && !showLabels;
              const on = active === b;
              return (
                <button
                  key={b}
                  disabled={locked}
                  onClick={() => { setBasemap(b); setOpen(false); }}
                  title={locked ? t(language, 'basemapLabelsHint') : label(b)}
                  className={`group flex flex-col items-center gap-1 p-1 rounded-xl border transition-all ${
                    on ? 'border-indigo-400 bg-indigo-500/15' : 'border-transparent hover:bg-slate-800'
                  } ${locked ? 'opacity-40 cursor-not-allowed' : ''}`}
                >
                  <span className={`relative w-full aspect-square rounded-lg overflow-hidden border border-white/10 ${b === 'plain' ? SWATCH_PLAIN : ''}`}>
                    {b !== 'plain' && <img src={LIVE_BASEMAPS[b].thumb} alt="" loading="lazy" className="w-full h-full object-cover" />}
                    {b === 'hybrid' && <span className="absolute left-1 bottom-1 text-[8px] font-black text-white drop-shadow">Aa</span>}
                    {on && <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-indigo-500 flex items-center justify-center"><Check size={10} className="text-white" strokeWidth={3} /></span>}
                    {locked && <span className="absolute inset-0 flex items-center justify-center bg-black/40"><Lock size={14} className="text-white" /></span>}
                  </span>
                  <span className={`text-[10px] font-bold leading-tight text-center ${on ? 'text-indigo-200' : 'text-slate-300'}`}>{label(b)}</span>
                </button>
              );
            })}
          </div>
          {anyLocked && (
            <p className="mt-2 px-2 pb-1 text-[10px] leading-snug text-slate-500 flex gap-1.5">
              <Lock size={10} className="shrink-0 mt-0.5" /> {t(language, 'basemapLabelsHint')}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
