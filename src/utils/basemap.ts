// Label-free basemap (a quiz map must not print the answers). CARTO's free
// basemaps now answer every request with an "API KEY REQUIRED" tile, so Esri's
// keyless gray canvas is used instead.
export const BASEMAP_LIGHT = 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}';
export const BASEMAP_DARK  = 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}';
export const BASEMAP_ATTR  = 'Tiles &copy; <a href="https://www.esri.com">Esri</a> &mdash; Esri, HERE, Garmin, &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

export const basemapUrl = (theme: string) => (theme === 'dark' ? BASEMAP_DARK : BASEMAP_LIGHT);
