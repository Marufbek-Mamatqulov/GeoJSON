import type { Basemap } from '../types';

// Label-free basemap (a quiz map must not print the answers). CARTO's free
// basemaps now answer every request with an "API KEY REQUIRED" tile, so Esri's
// keyless gray canvas is used instead.
export const BASEMAP_LIGHT = 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}';
export const BASEMAP_DARK  = 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}';
export const BASEMAP_ATTR  = 'Tiles &copy; <a href="https://www.esri.com">Esri</a> &mdash; Esri, HERE, Garmin, &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

export const basemapUrl = (theme: string) => (theme === 'dark' ? BASEMAP_DARK : BASEMAP_LIGHT);

// ── "Live" map backgrounds (like Google Maps), all keyless Esri services ─────

const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services';

export interface LiveTiles { url: string; maxNativeZoom: number; attribution: string }
export interface LiveBasemap {
  base: LiveTiles;
  labels?: LiveTiles;
  /** Prints place names, so it would give quiz answers away. */
  labelled: boolean;
  /** Small preview tile (Central Asia) for the switcher. */
  thumb: string;
}

const IMAGERY: LiveTiles = {
  url: `${ESRI}/World_Imagery/MapServer/tile/{z}/{y}/{x}`,
  maxNativeZoom: 18,
  attribution: 'Tiles &copy; Esri &mdash; Esri, Maxar, Earthstar Geographics, GIS User Community',
};

export const LIVE_BASEMAPS: Record<Exclude<Basemap, 'plain'>, LiveBasemap> = {
  relief: {
    // Coloured physical map; Esri has no tiles past zoom 8, Leaflet scales them up.
    base: { url: `${ESRI}/World_Physical_Map/MapServer/tile/{z}/{y}/{x}`, maxNativeZoom: 8, attribution: 'Tiles &copy; Esri &mdash; US National Park Service' },
    labelled: false,
    thumb: `${ESRI}/World_Physical_Map/MapServer/tile/4/6/11`,
  },
  satellite: { base: IMAGERY, labelled: false, thumb: `${ESRI}/World_Imagery/MapServer/tile/4/6/11` },
  hybrid: {
    base: IMAGERY,
    labels: { url: `${ESRI}/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}`, maxNativeZoom: 13, attribution: '' },
    labelled: true,
    thumb: `${ESRI}/World_Imagery/MapServer/tile/4/6/11`,
  },
  street: {
    base: { url: `${ESRI}/World_Street_Map/MapServer/tile/{z}/{y}/{x}`, maxNativeZoom: 18, attribution: 'Tiles &copy; Esri &mdash; Esri, HERE, Garmin, USGS, &copy; OpenStreetMap contributors' },
    labelled: true,
    thumb: `${ESRI}/World_Street_Map/MapServer/tile/4/6/11`,
  },
};

export const BASEMAP_ORDER: Basemap[] = ['plain', 'relief', 'satellite', 'hybrid', 'street'];

/** The background actually drawn: labelled maps fall back while names are hidden. */
export function usableBasemap(b: Basemap, showLabels: boolean): Basemap {
  if (b === 'plain' || showLabels || !LIVE_BASEMAPS[b].labelled) return b;
  return b === 'hybrid' ? 'satellite' : 'plain';
}
