import { Fragment, useEffect, useMemo } from 'react';
import { GeoJSON, Polyline, CircleMarker, Marker, Tooltip, Pane, useMap } from 'react-leaflet';
import L from 'leaflet';
import { useSettingsStore } from '../../store/settingsStore';
import type { GeoProvinceCollection, MapFeature, Province, GameMode } from '../../types';

type Reveal = 'found_1' | 'found_2' | 'found_3' | 'missed';

// Same reveal palette as every other mode: 1st try green, 2nd blue, 3rd
// yellow, gave up red.
export const REVEAL_FILL: Record<Reveal, string> = {
  found_1: '#22c55e',
  found_2: '#3b82f6',
  found_3: '#eab308',
  missed:  '#ef4444',
};

const WRONG_FLASH = '#ef4444';

interface Props {
  mode: GameMode;
  features: MapFeature[];
  provinceGeoData: GeoProvinceCollection;
  provinces: Province[];
  categoryHex: string;
  revealedMap: Record<string, Reveal>;
  highlightWrongId: string | null;
  targetId: string | null;
  /** Seterra gave up on the current question: make the answer blink */
  revealTarget: boolean;
  interactive: boolean;
  onFeatureClick: (id: string) => void;
}

// Unanswered lines get a calm, category-typical color; points start white so
// the player has to know which one it is (Seterra convention).
function baseLineColor(f: MapFeature, mode: GameMode): string {
  if (mode === 'rivers') return f.tier === 1 ? '#0ea5e9' : f.tier === 2 ? '#38bdf8' : '#7dd3fc';
  return '#b45309'; // mountain ranges — brown
}
function lineWeight(f: MapFeature, mode: GameMode): number {
  if (mode === 'rivers') return f.tier === 1 ? 5 : f.tier === 2 ? 4 : 3;
  return 6;
}

function peakIcon(fill: string, stroke: string, pulse: boolean) {
  return L.divIcon({
    className: '',
    html: `<div class="${pulse ? 'feature-pulse' : ''}" style="width:22px;height:20px;filter:drop-shadow(0 1px 3px rgba(0,0,0,.6))">
      <svg viewBox="0 0 24 22" width="22" height="20"><path d="M12 1 L23 21 H1 Z" fill="${fill}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/></svg>
    </div>`,
    iconSize: [22, 20],
    iconAnchor: [11, 17],
  });
}

function FitToFeatures({ features }: { features: MapFeature[] }) {
  const map = useMap();
  const key = features.map(f => f.id).join('|');
  useEffect(() => {
    if (!features.length) return;
    const pts: L.LatLngExpression[] = [];
    for (const f of features) {
      if (f.kind === 'line') (f.coords as [number, number][]).forEach(c => pts.push(c));
      else pts.push(f.coords as [number, number]);
    }
    const b = L.latLngBounds(pts);
    // Whole-country categories keep the familiar country view; compact ones
    // (e.g. the Chirchiq–Bo'zsuv GES cascade) are zoomed in on.
    const country = L.latLngBounds([37.1, 55.9], [45.6, 73.2]);
    const target = b.getNorthEast().distanceTo(b.getSouthWest()) < 400_000 ? b : country.extend(b);
    map.fitBounds(target, { padding: [30, 30], maxZoom: 11 });
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

function PanToTarget({ feature }: { feature: MapFeature | null }) {
  const map = useMap();
  useEffect(() => {
    if (!feature) return;
    const ll = feature.kind === 'line'
      ? L.latLng((feature.labelPos ?? (feature.coords as [number, number][])[0]) as [number, number])
      : L.latLng(feature.coords as [number, number]);
    if (!map.getBounds().pad(-0.1).contains(ll)) map.panTo(ll, { animate: true });
  }, [map, feature]);
  return null;
}

export function FeatureLayer({
  mode, features, provinceGeoData, provinces, categoryHex,
  revealedMap, highlightWrongId, targetId, revealTarget, interactive, onFeatureClick,
}: Props) {
  const { showLabels, showFoundNames } = useSettingsStore();
  const provColors = useMemo(() => Object.fromEntries(provinces.map(p => [p.id, p.color])), [provinces]);

  const target = revealTarget ? features.find(f => f.id === targetId) ?? null : null;

  // Lines are drawn first (under the markers), thinner tiers last so the main
  // rivers don't swallow the clicks of the tributaries that join them.
  const ordered = useMemo(() => {
    const lines = features.filter(f => f.kind === 'line').sort((a, b) => (a.tier ?? 1) - (b.tier ?? 1));
    const points = features.filter(f => f.kind !== 'line');
    return { lines, points };
  }, [features]);

  // The keys make React build a new tooltip when the hover one turns into the
  // permanent "found" one — Leaflet can't switch an existing tooltip to
  // permanent, which is why found names never appeared.
  const nameTooltip = (f: MapFeature, revealed: boolean) => {
    if (revealed && showFoundNames) {
      return (
        <Tooltip key="found" permanent direction="top" offset={[0, -6]} className="geo-tooltip-permanent">
          {f.shortUz}
        </Tooltip>
      );
    }
    if (!revealed && showLabels) {
      return <Tooltip key="hover" sticky className="geo-tooltip">{f.shortUz}</Tooltip>;
    }
    return null;
  };

  return (
    <>
      {/* Province background — context only, not clickable. Client: the
          bright province colours for both game styles. */}
      <GeoJSON
        key="feat-bg"
        data={provinceGeoData as GeoJSON.GeoJsonObject}
        interactive={false}
        style={(f) => {
          const pid = (f?.properties as { provinceId?: string })?.provinceId ?? '';
          return { fillColor: provColors[pid] ?? '#94a3b8', color: '#ffffff', weight: 1.5, fillOpacity: 0.8, opacity: 1 };
        }}
      />

      <FitToFeatures features={features} />
      <PanToTarget feature={target} />

      <Pane name="feature-lines" style={{ zIndex: 620 }}>
        {ordered.lines.map(f => {
          const revealed = revealedMap[f.id];
          const isWrong = highlightWrongId === f.id;
          const isTarget = revealTarget && targetId === f.id;
          const color = isWrong ? WRONG_FLASH : revealed ? REVEAL_FILL[revealed] : baseLineColor(f, mode);
          const weight = lineWeight(f, mode) + (revealed || isWrong || isTarget ? 1.5 : 0);
          const positions = f.coords as [number, number][];
          const handlers = interactive ? { click: () => onFeatureClick(f.id) } : {};
          return (
            <Fragment key={f.id}>
              {/* White casing keeps colored lines readable on any background */}
              <Polyline
                positions={positions}
                interactive={false}
                pathOptions={{ color: '#0f172a', weight: weight + 3, opacity: 0.55, lineCap: 'round', lineJoin: 'round' }}
              />
              <Polyline
                positions={positions}
                interactive={false}
                className={isTarget ? 'feature-pulse-line' : undefined}
                pathOptions={{
                  color, weight, opacity: 1, lineCap: 'round', lineJoin: 'round',
                  dashArray: mode === 'mountains' && !revealed ? '1 9' : undefined,
                }}
              />
              {/* Wide invisible hit area: thin lines are hard to click */}
              <Polyline
                positions={positions}
                pathOptions={{ color: '#000', weight: 18, opacity: 0, lineCap: 'round' }}
                eventHandlers={handlers}
              >
                {nameTooltip(f, !!revealed)}
              </Polyline>
            </Fragment>
          );
        })}
      </Pane>

      <Pane name="feature-points" style={{ zIndex: 640 }}>
        {ordered.points.map(f => {
          const revealed = revealedMap[f.id];
          const isWrong = highlightWrongId === f.id;
          const isTarget = revealTarget && targetId === f.id;
          const fill = isWrong ? WRONG_FLASH : revealed ? REVEAL_FILL[revealed] : '#ffffff';
          const stroke = revealed || isWrong ? '#0f172a' : categoryHex;
          const handlers = interactive ? { click: () => onFeatureClick(f.id) } : {};
          const pos = f.coords as [number, number];
          if (f.kind === 'peak') {
            return (
              <Marker key={f.id} position={pos} icon={peakIcon(fill, stroke, isTarget)} eventHandlers={handlers}>
                {nameTooltip(f, !!revealed)}
              </Marker>
            );
          }
          return (
            <CircleMarker
              key={f.id}
              center={pos}
              radius={isTarget ? 10 : 7}
              className={isTarget ? 'feature-pulse-dot' : undefined}
              pathOptions={{ fillColor: fill, fillOpacity: 1, color: stroke, weight: 2.5 }}
              eventHandlers={handlers}
            >
              {nameTooltip(f, !!revealed)}
            </CircleMarker>
          );
        })}
      </Pane>
    </>
  );
}
