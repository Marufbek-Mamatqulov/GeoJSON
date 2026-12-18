import { useEffect, useMemo, useRef, useState } from 'react';
import { MapContainer, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ChevronLeft, Play, X, Landmark, Search } from 'lucide-react';
import { useSettingsStore } from '../../store/settingsStore';
import { BasemapTiles, MapFrame } from '../Map/Basemap';
import { loadWorldGeo, CONTINENT_VIEWS } from './WorldMap';
import type { WorldGeo } from './WorldMap';
import { capitalName, countryName, flagUrl, isCustomScope } from '../../utils/gameLogic';
import { wt } from './worldText';
import type { WorldCountry, WorldData } from '../../types';

interface Props {
  world: WorldData;
  pool: WorldCountry[];   // countries chosen in step 1
  scope: string;
  onBack: () => void;
  /** Present when opened from "Xaritadan topish": start that game from here. */
  onStartGame?: () => void;
}

const IN = { fillColor: '#f8fafc', color: '#475569', weight: 0.8, fillOpacity: 1 };
const OUT = { fillColor: '#334155', color: '#1e293b', weight: 0.6, fillOpacity: 1 };
const HOVER = { fillColor: '#bae6fd', color: '#0284c7', weight: 1.5, fillOpacity: 1 };
const PICKED = { fillColor: '#38bdf8', color: '#0c4a6e', weight: 1.8, fillOpacity: 1 };

function ExploreLayer({ world, geo, poolIds, scope, picked, onPick }: {
  world: WorldData; geo: WorldGeo; poolIds: Set<string>; scope: string;
  picked: string | null; onPick: (id: string) => void;
}) {
  const map = useMap();
  const { language } = useSettingsStore();
  const layers = useRef(new Map<string, L.Path[]>());
  const pickRef = useRef(onPick);
  pickRef.current = onPick;
  const pickedRef = useRef(picked);
  pickedRef.current = picked;
  const byId = useMemo(() => new Map(world.countries.map(c => [c.id, c])), [world]);

  const styleFor = (id: string) => (!poolIds.has(id) ? OUT : id === pickedRef.current ? PICKED : IN);

  useEffect(() => {
    const group = L.layerGroup().addTo(map);
    const add = (id: string, p: L.Path) => layers.current.set(id, [...(layers.current.get(id) ?? []), p]);
    L.geoJSON(geo as GeoJSON.GeoJsonObject, {
      style: f => styleFor((f?.properties as { id: string }).id),
      onEachFeature: (f, layer) => {
        const id = (f.properties as { id: string }).id;
        const p = layer as L.Path;
        if (!poolIds.has(id)) { p.options.interactive = false; return; }
        add(id, p);
        p.on('mouseover', () => { if (id !== pickedRef.current) p.setStyle(HOVER); });
        p.on('mouseout', () => p.setStyle(styleFor(id)));
        p.on('click', e => { L.DomEvent.stopPropagation(e); pickRef.current(id); });
      },
    }).addTo(group);
    // Small countries: a round marker so they can be found and clicked.
    for (const c of world.countries) {
      if (!c.small || !poolIds.has(c.id)) continue;
      const m = L.circleMarker(c.center, { radius: 5, ...styleFor(c.id), weight: 1.5 }).addTo(group);
      m.on('click', e => { L.DomEvent.stopPropagation(e); pickRef.current(c.id); });
      add(c.id, m);
    }
    return () => { group.remove(); layers.current.clear(); };
  }, [map, geo, world, poolIds]); // eslint-disable-line react-hooks/exhaustive-deps

  // Every chosen country carries its name, in the current language. Names that
  // would overlap an already placed one are hidden until the map is zoomed in.
  useEffect(() => {
    const labels = L.layerGroup().addTo(map);
    const tips: L.Tooltip[] = [];
    // Big countries first, so they keep their label when space is short.
    const order = world.countries.filter(c => poolIds.has(c.id)).sort((a, b) => Number(a.small) - Number(b.small));
    for (const c of order) {
      const tip = L.tooltip({ permanent: true, direction: 'center', className: 'geo-tooltip-permanent', interactive: false })
        .setLatLng(c.center).setContent(countryName(c, language));
      tip.addTo(labels);
      tips.push(tip);
    }
    const declutter = () => {
      const placed: DOMRect[] = [];
      for (const tip of tips) {
        const el = tip.getElement();
        if (!el) continue;
        el.style.visibility = 'visible';
        const r = el.getBoundingClientRect();
        const hit = placed.some(p => !(r.right < p.left || r.left > p.right || r.bottom < p.top || r.top > p.bottom));
        if (hit) el.style.visibility = 'hidden'; else placed.push(r);
      }
    };
    requestAnimationFrame(declutter);
    map.on('zoomend moveend', declutter);
    return () => { map.off('zoomend moveend', declutter); labels.remove(); };
  }, [map, world, poolIds, language]);

  useEffect(() => {
    layers.current.forEach((paths, id) => paths.forEach(p => p.setStyle(styleFor(id))));
    const c = picked ? byId.get(picked) : null;
    if (c) map.setView(c.center, Math.max(map.getZoom(), c.small ? 5 : 4), { animate: true });
  }, [picked]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (isCustomScope(scope)) {
      const pts = world.countries.filter(c => poolIds.has(c.id)).map(c => c.center);
      if (pts.length) { map.fitBounds(L.latLngBounds(pts).pad(0.25), { maxZoom: 5 }); return; }
    }
    const v = CONTINENT_VIEWS[scope] ?? CONTINENT_VIEWS[''];
    map.setView(v.center, v.zoom);
  }, [map, scope, world, poolIds]);

  return null;
}

export default function WorldExplore({ world, pool, scope, onBack, onStartGame }: Props) {
  const { language: lang, theme } = useSettingsStore();
  const [geo, setGeo] = useState<WorldGeo | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  useEffect(() => { loadWorldGeo().then(setGeo).catch(() => {}); }, []);

  const poolIds = useMemo(() => new Set(pool.map(c => c.id)), [pool]);
  const pickedC = picked ? world.countries.find(c => c.id === picked) : null;
  const q = query.trim().toLowerCase();
  const list = pool
    .filter(c => !q || countryName(c, lang).toLowerCase().includes(q) || capitalName(c, lang).toLowerCase().includes(q))
    .sort((a, b) => countryName(a, lang).localeCompare(countryName(b, lang)));

  return (
    <div className="flex flex-col md:flex-row h-screen pt-16">
      <main className="flex-1 relative min-h-[50vh]">
        <MapFrame className={theme === 'dark' ? 'bg-[#0c2440]' : 'bg-[#bfdbfe]'}>
          <MapContainer center={[25, 15]} zoom={2} minZoom={2} maxZoom={10} worldCopyJump={false}
            maxBounds={[[-75, -200], [85, 200]]} className="w-full h-full">
            <BasemapTiles plainUrl={null} />
            {geo && <ExploreLayer world={world} geo={geo} poolIds={poolIds} scope={scope} picked={picked} onPick={setPicked} />}
          </MapContainer>
        </MapFrame>

        {pickedC && (
          <div className="absolute bottom-4 right-4 left-4 sm:left-auto sm:w-72 z-[1000] rounded-2xl border border-slate-700 bg-slate-900/95 p-4 shadow-2xl">
            <button onClick={() => setPicked(null)} className="absolute top-3 right-3 w-7 h-7 rounded-lg bg-slate-800 text-slate-400 hover:bg-slate-700 flex items-center justify-center">
              <X size={14} />
            </button>
            <div className="flex items-center gap-3 mb-2.5 pr-6">
              <img src={flagUrl(pickedC)} alt="" className="w-14 h-9 object-cover rounded border border-slate-600 shrink-0" />
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300">{world.regions[lang][pickedC.region]}</span>
                <h3 className="text-base font-black text-white mt-0.5 truncate">{countryName(pickedC, lang)}</h3>
              </div>
            </div>
            <div className="text-xs bg-slate-800/70 p-2.5 rounded-lg flex justify-between items-center">
              <span className="text-slate-400 flex items-center gap-1"><Landmark size={12} className="text-amber-400" />{wt(lang, 'capitalLbl')}</span>
              <span className="font-bold text-slate-100">{capitalName(pickedC, lang)}</span>
            </div>
          </div>
        )}
      </main>

      <aside className="w-full md:w-80 h-[40vh] md:h-full flex flex-col border-t md:border-t-0 md:border-l border-slate-800 bg-[#080c1c]">
        <div className="p-3 border-b border-slate-800 space-y-2">
          <p className="text-[11px] text-slate-500">{wt(lang, 'exploreHint')}</p>
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input value={query} onChange={e => setQuery(e.target.value)} placeholder={wt(lang, 'search')}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 pl-9 pr-3 py-2 text-sm text-white outline-none focus:border-sky-500" />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {list.map(c => (
            <button key={c.id} onClick={() => setPicked(c.id)}
              className={`w-full flex items-center gap-2 p-2 rounded-lg text-left ${picked === c.id ? 'bg-sky-500/15' : 'hover:bg-slate-800'}`}>
              <img src={flagUrl(c, 40)} alt="" className="w-6 h-4 object-cover rounded-sm shrink-0" loading="lazy" />
              <span className="text-xs min-w-0">
                <b className="block text-slate-100 truncate">{countryName(c, lang)}</b>
                <span className="text-[10px] text-slate-400">{capitalName(c, lang)}</span>
              </span>
            </button>
          ))}
        </div>
        <div className="p-3 border-t border-slate-800 space-y-2">
          {onStartGame && (
            <button onClick={onStartGame} className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-black text-sm flex items-center justify-center gap-2">
              <Play size={15} className="fill-white" /> {wt(lang, 'startMapGame')}
            </button>
          )}
          <button onClick={onBack} className="w-full py-2 rounded-xl text-xs font-bold text-slate-400 hover:text-white border border-slate-700 flex items-center justify-center gap-1">
            <ChevronLeft size={13} /> {wt(lang, 'back')}
          </button>
        </div>
      </aside>
    </div>
  );
}
