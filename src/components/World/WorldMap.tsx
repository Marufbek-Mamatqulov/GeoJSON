import { useEffect, useMemo, useRef, useState } from 'react';
import { MapContainer, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useGameStore } from '../../store/gameStore';
import { useSettingsStore } from '../../store/settingsStore';
import { useGame } from '../../hooks/useGame';
import { REVEAL_FILL } from '../Map/FeatureLayer';
import { BasemapTiles, MapFrame } from '../Map/Basemap';
import { countriesInScope, isCustomScope } from '../../utils/gameLogic';
import type { WorldData, WorldCountry } from '../../types';

type Reveal = 'found_1' | 'found_2' | 'found_3' | 'missed';

interface CountryProps { id: string; quiz: boolean }
export type WorldGeo = GeoJSON.FeatureCollection<GeoJSON.Geometry, CountryProps>;

// world.geojson is ~0.5 MB — fetched once per session.
let geoCache: Promise<WorldGeo> | null = null;
export const loadWorldGeo = (): Promise<WorldGeo> => (geoCache ??= fetch('data/world.geojson').then(r => r.json()));

export const CONTINENT_VIEWS: Record<string, { center: [number, number]; zoom: number }> = {
  '':  { center: [25, 15],   zoom: 2 },
  AS: { center: [32, 88],    zoom: 3 },
  EU: { center: [52, 15],    zoom: 4 },
  AF: { center: [3, 18],     zoom: 3 },
  NA: { center: [30, -90],   zoom: 3 },
  SA: { center: [-20, -62],  zoom: 3 },
  OC: { center: [-18, 155],  zoom: 4 },
};

const NEUTRAL = { fill: '#f1f5f9', border: '#64748b' };
const OUT_OF_SCOPE = { fill: '#334155', border: '#1e293b' };
// Land that is not a quiz country (Greenland, Western Sahara, Falklands…):
// drawn as plain grey land, never clickable.
const TERRITORY: L.PathOptions = { fillColor: '#cbd5e1', color: '#94a3b8', weight: 0.6, fillOpacity: 1, dashArray: '2 2' };
// A country gets a round click marker only while its shape is smaller than
// this on screen (so Luxembourg has one at world zoom, but not zoomed in).
const MARKER_BELOW_PX = 5.5;

/** Rough area in square degrees (outer rings only) — enough to size markers. */
function areaDeg2(g: GeoJSON.Geometry | null): number {
  if (!g) return 0;
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
  let sum = 0;
  for (const p of polys) {
    const r = p[0];
    let a = 0;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]);
    sum += Math.abs(a / 2);
  }
  return sum;
}
// WorldGeo style: a soft colour per country. No greens, blues, yellows or reds,
// so they never look like the "found" / "missed" colours.
const WORLD_PALETTE = ['#c4b5fd', '#f9a8d4', '#ddd6fe', '#fbcfe8', '#cbd5e1', '#e9d5ff', '#fed7aa', '#d8b4fe'];
const paletteFor = (id: string) => WORLD_PALETTE[(parseInt(id, 10) * 7) % WORLD_PALETTE.length];

interface Props { world: WorldData }

function nameOf(c: WorldCountry, lang: 'uz' | 'ru' | 'en') {
  return lang === 'ru' ? c.nameRu : lang === 'en' ? c.nameEn : c.nameUz;
}

function WorldLayer({ world, geo }: Props & { geo: WorldGeo }) {
  const map = useMap();
  const { questions, currentIndex, revealedMap, highlightWrongId, highlightCorrectId, feedback, status, config } = useGameStore();
  const { language, showLabels, showFoundNames, gameStrategy } = useSettingsStore();
  const { handleFeatureClick, handleTypedAnswer } = useGame([], []);
  const scope = config?.scope ?? '';
  const typing = !!config?.typing;

  const byId = useMemo(() => new Map(world.countries.map(c => [c.id, c])), [world]);
  const inScope = useMemo(
    () => new Set(countriesInScope(world.countries, scope).map(c => c.id)),
    [world, scope],
  );

  // The side panel's answer box checks typed answers through this map's game hook.
  // Registered once through a ref: the hook's callback changes on every store update.
  const typedRef = useRef(handleTypedAnswer);
  typedRef.current = handleTypedAnswer;
  const setTypedAnswerHandler = useGameStore(s => s.setTypedAnswerHandler);
  useEffect(() => {
    setTypedAnswerHandler((text: string) => typedRef.current(text));
    return () => setTypedAnswerHandler(null);
  }, [setTypedAnswerHandler]);

  const layersRef = useRef(new Map<string, L.Path[]>());
  const handlerRef = useRef(handleFeatureClick);
  const typingRef = useRef(typing);
  typingRef.current = typing;
  handlerRef.current = handleFeatureClick;
  // Typing: hovering must not give the answer away.
  const stateRef = useRef({ feedback, status, revealedMap, showLabels: showLabels && !typing, language });
  stateRef.current = { feedback, status, revealedMap, showLabels: showLabels && !typing, language };

  const target = questions[currentIndex]?.targetId ?? null;
  const revealTarget = feedback === 'wrong' && highlightCorrectId !== null;

  const styleFor = (id: string): L.PathOptions => {
    // Non-quiz land: grey on the whole-world map, dark with the rest when a continent is chosen.
    if (!byId.has(id)) return scope ? { ...TERRITORY, fillColor: OUT_OF_SCOPE.fill, color: OUT_OF_SCOPE.border } : TERRITORY;
    if (!inScope.has(id)) return { fillColor: OUT_OF_SCOPE.fill, color: OUT_OF_SCOPE.border, weight: 0.6, fillOpacity: 1 };
    const r = revealedMap[id] as Reveal | undefined;
    if (highlightWrongId === id) return { fillColor: '#ef4444', color: '#7f1d1d', weight: 1.4, fillOpacity: 0.9 };
    if (revealTarget && target === id) return { fillColor: '#ef4444', color: '#ffffff', weight: 2.5, fillOpacity: 1 };
    if (r) return { fillColor: REVEAL_FILL[r], color: '#0f172a', weight: 1, fillOpacity: 0.95 };
    // Typing: the country to name is the pink one.
    if (typing && target === id) return { fillColor: '#ec4899', color: '#ffffff', weight: 2.2, fillOpacity: 1 };
    return gameStrategy === 'seterra' || typing
      ? { fillColor: NEUTRAL.fill, color: NEUTRAL.border, weight: 0.8, fillOpacity: 1 }
      : { fillColor: paletteFor(id), color: '#334155', weight: 0.8, fillOpacity: 0.95 };
  };

  // Build the layers once
  useEffect(() => {
    const layers = layersRef.current;
    const group = L.layerGroup().addTo(map);

    const bind = (id: string, path: L.Path) => {
      const c = byId.get(id);
      // The hover label is bound once and only closed when it must not show.
      // (Binding / unbinding it on every hover crashed Leaflet — "_source of
      // null" — and that is what lost the found countries' names.)
      if (c) path.bindTooltip(() => nameOf(c, stateRef.current.language), { sticky: true, className: 'geo-tooltip' });
      path.on('mouseover', () => {
        const st = stateRef.current;
        const hide = !inScope.has(id) || !!st.feedback || !!st.revealedMap[id] || typingRef.current || !st.showLabels;
        if (hide) path.closeTooltip();
        if (!inScope.has(id) || st.feedback || st.revealedMap[id] || typingRef.current) return;
        path.setStyle({ fillColor: '#cbd5e1', weight: 1.4 });
      });
      path.on('mouseout', () => {
        if (stateRef.current.revealedMap[id]) return;
        path.setStyle(styleFor(id));
      });
      path.on('click', (e: L.LeafletMouseEvent) => {
        L.DomEvent.stopPropagation(e);
        const st = stateRef.current;
        if (!inScope.has(id) || st.feedback || st.status !== 'playing' || typingRef.current) return;
        handlerRef.current(id);
      });
      const arr = layers.get(id) ?? [];
      arr.push(path);
      layers.set(id, arr);
    };

    L.geoJSON(geo as GeoJSON.GeoJsonObject, {
      style: f => styleFor((f?.properties as CountryProps).id),
      onEachFeature: (f, layer) => {
        const id = (f.properties as CountryProps).id;
        if (byId.has(id)) bind(id, layer as L.Path);
        else (layer as L.Path).options.interactive = false;
      },
    }).addTo(group);

    // Countries too small to hit (Singapore, Malta, Pacific islands…) get a
    // round marker, in their own pane so a live background never blends them.
    // Whether a marker is needed depends on the zoom.
    if (!map.getPane('world-markers')) map.createPane('world-markers').style.zIndex = '460';
    // Several shapes can share an id (Australia + Ashmore Is.): add them up.
    const area = new Map<string, number>();
    for (const f of geo.features) area.set(f.properties.id, (area.get(f.properties.id) ?? 0) + areaDeg2(f.geometry));
    const markers: { m: L.CircleMarker; side: number }[] = [];
    for (const c of world.countries) {
      const a = area.get(c.id) ?? 0;
      // On screen (Mercator) a degree of latitude is 1/cos(lat) taller.
      const side = Math.sqrt(a / Math.cos((c.center[0] * Math.PI) / 180));
      const m = L.circleMarker(c.center, { pane: 'world-markers', radius: 5, ...styleFor(c.id), weight: 1.5 });
      bind(c.id, m);
      markers.push({ m, side });
    }
    const markerGroup = L.layerGroup().addTo(map);
    const syncMarkers = () => {
      const pxPerDeg = (256 * 2 ** map.getZoom()) / 360;
      for (const { m, side } of markers) {
        const need = side * pxPerDeg < MARKER_BELOW_PX;
        if (need && !markerGroup.hasLayer(m)) markerGroup.addLayer(m);
        else if (!need && markerGroup.hasLayer(m)) markerGroup.removeLayer(m);
      }
    };
    syncMarkers();
    map.on('zoomend', syncMarkers);

    return () => { map.off('zoomend', syncMarkers); group.remove(); markerGroup.remove(); layers.clear(); };
  }, [map, geo, world]); // eslint-disable-line react-hooks/exhaustive-deps

  // Restyle on every state change
  useEffect(() => {
    layersRef.current.forEach((paths, id) => paths.forEach(p => {
      p.setStyle(styleFor(id));
      if (revealedMap[id]) p.closeTooltip();
    }));
  }); // eslint-disable-line react-hooks/exhaustive-deps

  // Found countries keep their name on the map: one label per country at its
  // centre, in its own layer (independent of the hover labels).
  const labelLayer = useRef<L.LayerGroup | null>(null);
  useEffect(() => {
    const g = L.layerGroup().addTo(map);
    labelLayer.current = g;
    return () => { g.remove(); labelLayer.current = null; };
  }, [map]);
  useEffect(() => {
    const g = labelLayer.current;
    if (!g) return;
    g.clearLayers();
    if (!showFoundNames) return;
    for (const id of Object.keys(revealedMap)) {
      const c = byId.get(id);
      if (!c) continue;
      L.tooltip({ permanent: true, direction: 'center', className: 'geo-tooltip-permanent', interactive: false })
        .setLatLng(c.center).setContent(nameOf(c, language)).addTo(g);
    }
  }, [revealedMap, showFoundNames, language, byId]);

  // Fit to the chosen continent / hand-picked countries
  useEffect(() => {
    if (isCustomScope(scope)) {
      const pts = world.countries.filter(c => inScope.has(c.id)).map(c => c.center);
      if (pts.length) { map.fitBounds(L.latLngBounds(pts).pad(0.25), { maxZoom: 5 }); return; }
    }
    const v = CONTINENT_VIEWS[scope] ?? CONTINENT_VIEWS[''];
    map.setView(v.center, v.zoom);
  }, [map, scope, world, inScope]);

  // Typing: bring each highlighted country into view
  useEffect(() => {
    if (!typing || !target) return;
    const c = byId.get(target);
    if (c) map.setView(c.center, c.small ? 5 : 4, { animate: true });
  }, [typing, target, byId, map]);

  // Seterra gave up → bring the answer into view
  useEffect(() => {
    if (!revealTarget || !target) return;
    const c = byId.get(target);
    if (!c) return;
    const ll = L.latLng(c.center);
    if (!map.getBounds().pad(-0.1).contains(ll)) map.panTo(ll, { animate: true });
  }, [revealTarget, target, byId, map]);

  return null;
}

export default function WorldMap({ world }: Props) {
  const [geo, setGeo] = useState<WorldGeo | null>(null);
  const { theme } = useSettingsStore();
  useEffect(() => { loadWorldGeo().then(setGeo).catch(() => {}); }, []);

  return (
    <MapFrame className={theme === 'dark' ? 'bg-[#0c2440]' : 'bg-[#bfdbfe]'}>
      <MapContainer
        center={[25, 15]}
        zoom={2}
        minZoom={2}
        maxZoom={10}
        worldCopyJump={false}
        maxBounds={[[-75, -200], [85, 200]]}
        className="w-full h-full"
      >
        <BasemapTiles plainUrl={null} />
        {geo && <WorldLayer world={world} geo={geo} />}
      </MapContainer>
    </MapFrame>
  );
}
