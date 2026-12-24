import { useEffect, useRef, useCallback, useMemo } from 'react';
import { MapContainer, GeoJSON, Marker, Circle, Tooltip, Pane, useMap } from 'react-leaflet';
import L from 'leaflet';
import type { Layer, PathOptions, LeafletMouseEvent } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useGameStore } from '../../store/gameStore';
import { useSettingsStore } from '../../store/settingsStore';
import { useGame } from '../../hooks/useGame';
import { isCityUnit } from '../../utils/geo';
import { basemapUrl } from '../../utils/basemap';
import { BasemapTiles, MapFrame } from './Basemap';
import { MODES } from '../../config/modes';
import { FeatureLayer } from './FeatureLayer';
import type {
  GeoDistrictCollection, GeoDistrictFeature,
  GeoProvinceCollection, GeoProvinceFeature,
  Province, City, MapFeature,
} from '../../types';

delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl:       'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl:     'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

const TARGET_ICON = L.divIcon({
  className: '',
  html: `<div style="animation:bounce 1s ease-in-out infinite alternate;filter:drop-shadow(0 2px 8px rgba(99,102,241,.7))">
    <svg viewBox="0 0 24 24" width="32" height="32" xmlns="http://www.w3.org/2000/svg">
      <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" fill="#6366f1" stroke="#fff" stroke-width="1.2"/>
      <circle cx="12" cy="9" r="2.8" fill="#fff"/>
    </svg>
  </div>`,
  iconSize: [32, 40],
  iconAnchor: [16, 40],
});

// Seterra reveal colors: 1st try green, 2nd blue, 3rd yellow, gave up red.
const REVEAL_FILL: Record<'found_1' | 'found_2' | 'found_3' | 'missed', string> = {
  found_1: '#22c55e',
  found_2: '#3b82f6',
  found_3: '#eab308',
  missed:  '#ef4444',
};

const DISTRICT_BORDER = '#475569';
// Darker, slightly heavier outline on colored (found/missed) districts — the
// muted gray above disappears against green/blue/yellow/red fills.
const REVEALED_DISTRICT_BORDER = '#1e293b';
// Province outlines are drawn over district outlines, noticeably heavier, so
// a learner can tell where one viloyat ends and the next begins.
const PROVINCE_BORDER = '#0f172a';
const PROVINCE_BORDER_WEIGHT = 3;

function isCityDistrictFeature(feature: GeoDistrictFeature): boolean {
  return isCityUnit(feature.properties.kind);
}

interface Props {
  geoData: GeoDistrictCollection;
  provinceGeoData: GeoProvinceCollection;
  provinces: Province[];
  cities: City[];
  /** Objects of the current map-feature mode (group filter already applied) */
  features: MapFeature[];
}

function MapInit() {
  const map = useMap();
  useEffect(() => { map.setView([41.0, 64.0], 6); }, [map]);
  return null;
}

interface ClickHandlerProps {
  active: boolean;
  onLocationClick: (lat: number, lng: number) => void;
  feedbackActive: boolean;
  playing: boolean;
}
function LocationClickHandler({ active, onLocationClick, feedbackActive, playing }: ClickHandlerProps) {
  const map = useMap();
  useEffect(() => {
    if (!active) return;
    const handler = (e: L.LeafletMouseEvent) => {
      if (feedbackActive || !playing) return;
      onLocationClick(e.latlng.lat, e.latlng.lng);
    };
    map.on('click', handler);
    return () => { map.off('click', handler); };
  }, [map, active, feedbackActive, playing, onLocationClick]);
  return null;
}

// ── Province-mode layer (dissolved province polygons) ────────────────────────

interface ProvLayerProps {
  data: GeoProvinceCollection;
  provColors: Record<string, string>;
  provMap: Record<string, Province>;
  revealedMap: Record<string, 'found_1' | 'found_2' | 'found_3' | 'missed'>;
  highlightCorrectId: string | null;
  highlightWrongId: string | null;
  questionAttempts: number;
  feedback: string | null;
  status: string;
  gameStrategy: string;
  onProvinceClick: (f: GeoDistrictFeature) => void;
}

function ProvinceLayer({
  data, provColors, provMap, revealedMap,
  highlightCorrectId, highlightWrongId, questionAttempts,
  feedback, status, gameStrategy, onProvinceClick,
}: ProvLayerProps) {
  const geoRef = useRef<L.GeoJSON | null>(null);
  const { language: lang, showLabels: labels, showFoundNames } = useSettingsStore();

  const styleFeature = useCallback((f?: GeoProvinceFeature): PathOptions => {
    if (!f) return {};
    const { provinceId } = f.properties;

    const revealed = revealedMap[provinceId];
    if (revealed === 'found_1')
      return { fillColor: '#22c55e', color: '#16a34a', weight: 3, fillOpacity: 0.85, opacity: 1 };
    if (revealed === 'found_2')
      return { fillColor: '#3b82f6', color: '#2563eb', weight: 3, fillOpacity: 0.85, opacity: 1 };
    if (revealed === 'found_3')
      return { fillColor: '#eab308', color: '#ca8a04', weight: 3, fillOpacity: 0.85, opacity: 1 };
    if (revealed === 'missed')
      return { fillColor: '#ef4444', color: '#dc2626', weight: 3, fillOpacity: 0.80, opacity: 1 };

    if (highlightCorrectId && provinceId === highlightCorrectId)
      return { fillColor: '#22c55e', color: '#16a34a', weight: 2, fillOpacity: 0.88, opacity: 1 };
    if (highlightWrongId && provinceId === highlightWrongId) {
      const isRed = questionAttempts >= 2;
      return isRed
        ? { fillColor: '#ef4444', color: '#dc2626', weight: 2, fillOpacity: 0.72, opacity: 1 }
        : { fillColor: '#eab308', color: '#ca8a04', weight: 2, fillOpacity: 0.72, opacity: 1 };
    }

    if (gameStrategy === 'seterra') {
      return { fillColor: '#f8fafc', color: '#475569', weight: 2.5, fillOpacity: 0.92, opacity: 1 };
    }
    const base = provColors[provinceId] ?? '#94a3b8';
    return { fillColor: base, color: '#ffffff', weight: 1.5, fillOpacity: 0.80, opacity: 1 };
  }, [revealedMap, highlightCorrectId, highlightWrongId, questionAttempts, provColors, gameStrategy]);

  useEffect(() => {
    if (!geoRef.current) return;
    const nameKey = `name${lang[0].toUpperCase()}${lang.slice(1)}` as 'nameUz';
    geoRef.current.eachLayer(layer => {
      const f = (layer as L.GeoJSON & { feature?: GeoProvinceFeature }).feature;
      if (!f || !('setStyle' in layer)) return;
      (layer as L.Path).setStyle(styleFeature(f as GeoProvinceFeature));

      const path = layer as L.Path & { getTooltip: () => L.Tooltip | undefined };
      const { provinceId } = (f as GeoProvinceFeature).properties;
      const revealed = revealedMap[provinceId];
      if (revealed && showFoundNames) {
        if (!path.getTooltip()) {
          const displayName = provMap[provinceId]?.[nameKey] ?? provinceId;
          path.bindTooltip(
            `<span style="font-size:13px;font-weight:800">${displayName}</span>`,
            { permanent: true, direction: 'center', className: 'geo-tooltip-permanent' }
          ).openTooltip();
        }
      } else if (path.getTooltip()) {
        path.unbindTooltip();
      }
    });
  }, [styleFeature, revealedMap, showFoundNames, lang, provMap]);

  const onEach = useCallback((feature: GeoProvinceFeature, layer: Layer) => {
    const path = layer as L.Path;
    path.on({
      mouseover: () => {
        // Once a region is found (or missed), it keeps its permanent color and
        // name label — hovering it must not steal that back to a transient tint.
        // This also guards against a real Leaflet quirk: revealing a region
        // replaces its DOM path, and since the player's cursor is by definition
        // still sitting right on top of what they just clicked, the browser
        // re-fires mouseover on the new element even though nothing moved.
        if (feedback || revealedMap[feature.properties.provinceId]) return;
        const nameKey = `name${lang[0].toUpperCase()}${lang.slice(1)}` as 'nameUz';
        const displayName = provMap[feature.properties.provinceId]?.[nameKey] ?? feature.properties.provinceId;
        if (labels) {
          path.bindTooltip(
            `<span style="font-size:13px;font-weight:600">${displayName}</span>`,
            { permanent: false, sticky: true, className: 'geo-tooltip' }
          ).openTooltip();
        }
        const { gameStrategy: gs } = useSettingsStore.getState();
        path.setStyle(
          gs === 'seterra'
            ? { fillOpacity: 0.68, fillColor: '#e2e8f0', color: '#1e293b', weight: 2 }
            : { fillOpacity: 0.95, weight: 2 }
        );
      },
      mouseout: () => {
        if (revealedMap[feature.properties.provinceId]) return; // permanent tooltip/style stays untouched
        path.closeTooltip();
        path.setStyle(styleFeature(feature));
      },
      click: (e: LeafletMouseEvent) => {
        if (feedback || status !== 'playing') return;
        L.DomEvent.stopPropagation(e);
        // Adapt province feature to the shape handleProvinceClick expects
        onProvinceClick(feature as unknown as GeoDistrictFeature);
      },
    });
  }, [feedback, status, lang, labels, provMap, styleFeature, onProvinceClick, revealedMap]);

  return (
    <GeoJSON
      key={`prov-${highlightCorrectId ?? ''}-${highlightWrongId ?? ''}-${gameStrategy}`}
      data={data as GeoJSON.GeoJsonObject}
      style={f => styleFeature(f as GeoProvinceFeature)}
      onEachFeature={(f, l) => onEach(f as GeoProvinceFeature, l)}
      ref={geoRef}
    />
  );
}

// ── District-mode layer ──────────────────────────────────────────────────────

interface DistLayerProps {
  data: GeoDistrictCollection;
  provColors: Record<string, string>;
  revealedMap: Record<string, 'found_1' | 'found_2' | 'found_3' | 'missed'>;
  highlightCorrectId: string | null;
  highlightWrongId: string | null;
  feedback: string | null;
  status: string;
  onDistrictClick: (f: GeoDistrictFeature) => void;
}

function DistrictLayer({
  data, revealedMap, highlightCorrectId, highlightWrongId,
  feedback, status, onDistrictClick,
}: DistLayerProps) {
  const geoRef = useRef<L.GeoJSON | null>(null);
  const { language: lang, showLabels: labels, showFoundNames } = useSettingsStore();

  const styleFeature = useCallback((f?: GeoDistrictFeature): PathOptions => {
    if (!f) return {};
    // Cities of regional significance (Nukus, Kogon, Xonobod…) are not asked
    // in this game (client): drawn muted and not clickable.
    if (isCityDistrictFeature(f))
      return { fillColor: '#cbd5e1', color: DISTRICT_BORDER, weight: 0.8, fillOpacity: 0.45, opacity: 0.8 };
    const { id } = f.properties;
    // Found/missed districts keep the same dark outline as unfound ones, so
    // two neighbouring found districts never melt into one colored blob.
    const revealed = revealedMap[id];
    if (revealed)
      return { fillColor: REVEAL_FILL[revealed], color: REVEALED_DISTRICT_BORDER, weight: 1.5, fillOpacity: 0.85, opacity: 1 };

    if (highlightCorrectId && id === highlightCorrectId)
      return { fillColor: '#22c55e', color: REVEALED_DISTRICT_BORDER, weight: 1.5, fillOpacity: 0.85, opacity: 1 };
    if (highlightWrongId && id === highlightWrongId)
      return { fillColor: '#ef4444', color: REVEALED_DISTRICT_BORDER, weight: 1.5, fillOpacity: 0.65, opacity: 1 };

    return { fillColor: '#f8fafc', color: DISTRICT_BORDER, weight: 1, fillOpacity: 0.92, opacity: 1 };
  }, [revealedMap, highlightCorrectId, highlightWrongId]);

  useEffect(() => {
    if (!geoRef.current) return;
    const nameKey = `name${lang[0].toUpperCase()}${lang.slice(1)}` as 'nameUz';
    geoRef.current.eachLayer(layer => {
      const f = (layer as L.GeoJSON & { feature?: GeoDistrictFeature }).feature;
      if (!f || !('setStyle' in layer)) return;
      (layer as L.Path).setStyle(styleFeature(f as GeoDistrictFeature));

      const path = layer as L.Path & { getTooltip: () => L.Tooltip | undefined };
      const revealed = revealedMap[f.properties.id];
      if (revealed && showFoundNames) {
        if (!path.getTooltip()) {
          path.bindTooltip(
            `<span style="font-size:13px;font-weight:800">${f.properties[nameKey]}</span>`,
            { permanent: true, direction: 'center', className: 'geo-tooltip-permanent' }
          ).openTooltip();
        }
      } else if (path.getTooltip()) {
        path.unbindTooltip();
      }
    });
  }, [styleFeature, revealedMap, showFoundNames, lang]);

  const onEach = useCallback((feature: GeoDistrictFeature, layer: Layer) => {
    const path = layer as L.Path;
    if (isCityDistrictFeature(feature)) { path.options.interactive = false; return; }
    path.on({
      mouseover: () => {
        // See the matching guard in ProvinceLayer: once found/missed, a
        // district keeps its permanent color/label — hover must not touch it.
        if (feedback || revealedMap[feature.properties.id]) return;
        const { language: l, showLabels: lbl } = useSettingsStore.getState();
        const nameKey = `name${l[0].toUpperCase()}${l.slice(1)}` as 'nameUz';
        if (lbl) {
          path.bindTooltip(
            `<span style="font-size:13px;font-weight:600">${feature.properties[nameKey]}</span>`,
            { permanent: false, sticky: true, className: 'geo-tooltip' }
          ).openTooltip();
        }
        path.setStyle({ fillOpacity: 0.70, fillColor: '#e2e8f0', color: '#1e293b', weight: 2 });
      },
      mouseout: () => {
        if (revealedMap[feature.properties.id]) return;
        path.closeTooltip();
        path.setStyle(styleFeature(feature));
      },
      click: (e: LeafletMouseEvent) => {
        if (feedback || status !== 'playing') return;
        L.DomEvent.stopPropagation(e);
        onDistrictClick(feature);
      },
    });
  }, [feedback, status, lang, labels, styleFeature, onDistrictClick, revealedMap]);

  return (
    <GeoJSON
      key={`dist-${highlightCorrectId ?? ''}-${highlightWrongId ?? ''}`}
      data={data as GeoJSON.GeoJsonObject}
      style={f => styleFeature(f as GeoDistrictFeature)}
      onEachFeature={(f, l) => onEach(f as GeoDistrictFeature, l)}
      ref={geoRef}
    />
  );
}

// ── Province outline overlay (districts / cities modes) ──────────────────────

function ProvinceBorderLayer({ data }: { data: GeoProvinceCollection }) {
  return (
    <Pane name="province-borders" style={{ zIndex: 450, pointerEvents: 'none' }}>
      <GeoJSON
        key="prov-borders"
        data={data as GeoJSON.GeoJsonObject}
        style={() => ({ fill: false, color: PROVINCE_BORDER, weight: PROVINCE_BORDER_WEIGHT, opacity: 0.9 })}
        interactive={false}
      />
    </Pane>
  );
}

// Pans the target into view when Seterra gives up on a location question, so
// the auto-revealed answer is actually visible.
function RevealPan({ target }: { target: { lat: number; lng: number } | null }) {
  const map = useMap();
  useEffect(() => {
    if (!target) return;
    const ll = L.latLng(target.lat, target.lng);
    if (!map.getBounds().pad(-0.1).contains(ll)) map.panTo(ll, { animate: true });
  }, [map, target]);
  return null;
}

// ── Cities background layer ──────────────────────────────────────────────────

// Client: provinces only (no district borders), in bright province colours,
// the same for both game styles.
function CitiesBackgroundLayer({ data, provColors }: { data: GeoProvinceCollection; provColors: Record<string, string> }) {
  return (
    <GeoJSON
      key="cities-bg"
      data={data as GeoJSON.GeoJsonObject}
      interactive={false}
      style={f => ({
        fillColor: provColors[(f?.properties as { provinceId?: string })?.provinceId ?? ''] ?? '#94a3b8',
        color: '#ffffff', weight: 1.5, fillOpacity: 0.85, opacity: 1,
      })}
    />
  );
}

// ── Main GameMap ─────────────────────────────────────────────────────────────

export function GameMap({ geoData, provinceGeoData, provinces, cities, features }: Props) {
  const {
    mode, questions, currentIndex,
    highlightCorrectId, highlightWrongId,
    feedback, status, revealedMap, questionAttempts,
  } = useGameStore();
  const { theme, gameStrategy, showFoundNames, showLabels, language } = useSettingsStore();
  const { handleProvinceClick, handleDistrictClick, handleLocationClick, handleFeatureClick } = useGame(cities, provinces);

  const provColors = useMemo(
    () => Object.fromEntries(provinces.map(p => [p.id, p.color])),
    [provinces],
  );

  const provMap = useMemo(
    () => Object.fromEntries(provinces.map(p => [p.id, p])),
    [provinces],
  );

  const q = questions[currentIndex];

  const targetCoords = useMemo(() => {
    if (!q?.coords) return null;
    return { lat: q.coords[1], lng: q.coords[0] };
  }, [q]);

  const modeKind = MODES[mode]?.kind;
  const isProvClickMode = modeKind === 'province' || mode === 'capitals';
  const isFeatureMode = modeKind === 'feature';
  const isLocationMode = mode === 'capitals' || mode === 'cities';
  // Seterra gave up: feedback is 'wrong' but the correct answer is highlighted.
  const targetRevealed = isLocationMode && feedback === 'wrong' && highlightCorrectId !== null;
  const showTargetPin = isLocationMode && (feedback === 'correct' || targetRevealed);

  // ── City dot markers ────────────────────────────────────────────────────────
  // Every dot starts white; once answered it takes the reveal color
  // (green / blue / yellow by attempt, red when Seterra gave up).
  const cityMarkers = useMemo(() => {
    if (mode !== 'cities') return null;
    const nameKey = `name${language[0].toUpperCase()}${language.slice(1)}` as 'nameUz';
    return cities.map(city => {
      const found = revealedMap[city.id];
      const fill = found ? REVEAL_FILL[found] : '#ffffff';
      const ring = found ? '#ffffff' : '#1e293b';
      const icon = L.divIcon({
        className: '',
        html: `<div style="width:12px;height:12px;border-radius:50%;background:${fill};border:2px solid ${ring};box-shadow:0 1px 4px rgba(0,0,0,0.45)"></div>`,
        iconSize: [16, 16], iconAnchor: [8, 8],
      });
      const [lng, lat] = city.coords;
      // A click on a dot answers exactly like a click on the map at that spot.
      const playing = status === 'playing' && !feedback;
      return (
        <Marker
          key={city.id}
          position={[lat, lng]}
          icon={icon}
          eventHandlers={playing ? { click: () => handleLocationClick(lat, lng) } : {}}
        >
          {found && showFoundNames ? (
            <Tooltip key="found" permanent direction="top" offset={[0, -8]} className="geo-tooltip-permanent">
              {city[nameKey]}
            </Tooltip>
          ) : !found && showLabels ? (
            <Tooltip key="hover" direction="top" offset={[0, -8]} className="geo-tooltip">
              {city[nameKey]}
            </Tooltip>
          ) : null}
        </Marker>
      );
    });
  }, [mode, cities, revealedMap, showFoundNames, showLabels, language, status, feedback, handleLocationClick]);

  // ── Tiles ───────────────────────────────────────────────────────────────────
  const tileUrl = basemapUrl(theme);

  return (
    <MapFrame>
    <MapContainer
      center={[41.0, 64.0]}
      zoom={6}
      className="w-full h-full"
      style={{ background: theme === 'dark' ? '#050814' : '#e2e8f0' }}
    >
      <BasemapTiles plainUrl={tileUrl} />
      <MapInit />

      <LocationClickHandler
        active={mode === 'capitals' || mode === 'cities'}
        onLocationClick={handleLocationClick}
        feedbackActive={feedback !== null}
        playing={status === 'playing'}
      />

      {/* Province click modes: show dissolved province polygons (no district borders) */}
      {isProvClickMode && (
        <ProvinceLayer
          data={provinceGeoData}
          provColors={provColors}
          provMap={provMap}
          revealedMap={revealedMap}
          highlightCorrectId={highlightCorrectId}
          highlightWrongId={highlightWrongId}
          questionAttempts={questionAttempts}
          feedback={feedback}
          status={status}
          gameStrategy={gameStrategy}
          onProvinceClick={handleProvinceClick}
        />
      )}

      {/* District mode: show individual district polygons */}
      {mode === 'districts' && (
        <DistrictLayer
          data={geoData}
          provColors={provColors}
          revealedMap={revealedMap}
          highlightCorrectId={highlightCorrectId}
          highlightWrongId={highlightWrongId}
          feedback={feedback}
          status={status}
          onDistrictClick={handleDistrictClick}
        />
      )}

      {/* Cities mode: province-colored background */}
      {mode === 'cities' && (
        <CitiesBackgroundLayer data={provinceGeoData} provColors={provColors} />
      )}

      {mode === 'districts' && (
        <ProvinceBorderLayer data={provinceGeoData} />
      )}

      {/* Map-feature modes: rivers, mountains, reservoirs, lakes, protected
          areas, IES, GES — the objects themselves are clicked */}
      {isFeatureMode && (
        <FeatureLayer
          mode={mode}
          features={features}
          provinceGeoData={provinceGeoData}
          provinces={provinces}
          categoryHex={MODES[mode].style.hex}
          revealedMap={revealedMap}
          highlightWrongId={highlightWrongId}
          targetId={q?.targetId ?? null}
          revealTarget={feedback === 'wrong' && highlightCorrectId !== null}
          interactive={status === 'playing' && !feedback}
          onFeatureClick={handleFeatureClick}
        />
      )}

      {/* Target pin: only for location modes (capitals/cities), shown once the
          question is resolved — correct, or Seterra auto-revealing it after the
          3rd miss. A plain wrong click gives no hint. */}
      {showTargetPin && targetCoords && (
        <Marker position={[targetCoords.lat, targetCoords.lng]} icon={TARGET_ICON} />
      )}

      {showTargetPin && targetCoords && (
        <Circle
          center={[targetCoords.lat, targetCoords.lng]}
          radius={15000}
          pathOptions={{
            color:       targetRevealed ? '#ef4444' : '#22c55e',
            fillColor:   targetRevealed ? '#ef4444' : '#22c55e',
            fillOpacity: 0.15,
            weight: 2,
          }}
        />
      )}

      <RevealPan target={targetRevealed ? targetCoords : null} />

      {cityMarkers}
    </MapContainer>
    </MapFrame>
  );
}
