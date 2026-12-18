export type Language = 'uz' | 'ru' | 'en';
export type Theme = 'light' | 'dark';
export type GameStrategy = 'seterra' | 'worldgeo';
/** Map background: plain quiz canvas, or a "live" map like Google Maps. */
export type Basemap = 'plain' | 'relief' | 'satellite' | 'hybrid' | 'street';
// Map-feature modes: the map shows every object of the category (lines for
// rivers / mountain ranges, markers for the rest) and the player clicks the
// named one directly.
export type FeatureMode =
  | 'mountains' | 'rivers' | 'reservoirs' | 'protected' | 'lakes' | 'ies' | 'ges';
// "Dunyo geografiyasi" — clicked on the world map.
export type WorldMode = 'world_countries' | 'world_capitals' | 'world_flags';
export type GameMode =
  | 'provinces' | 'districts' | 'capitals' | 'cities'
  | FeatureMode
  | 'historical' | 'attractions'
  | WorldMode;
export type GameStatus = 'menu' | 'playing' | 'results';
export type AnswerFeedback = 'correct' | 'wrong' | null;

export interface Province {
  id: string;
  nameUz: string;
  nameRu: string;
  nameEn: string;
  capitalUz: string;
  capitalRu: string;
  capitalEn: string;
  capitalCoords: [number, number]; // [lng, lat]
  color: string;
  order: number;
  // Enriched (optional) — populated from provinces.json
  area?: number;
  population?: number;
  founded?: number;
  districts?: number;
  funFactUz?: string;
  funFactRu?: string;
  funFactEn?: string;
  majorCitiesUz?: string[];
  majorCitiesRu?: string[];
  majorCitiesEn?: string[];
}

// Province guaranteed to carry enrichment fields.
export interface ProvinceEnriched extends Province {
  area: number;
  population: number;
  founded: number;
  districts: number;
  funFactUz: string;
  majorCitiesUz: string[];
}

export interface District {
  id: string;
  nameUz: string;
  nameRu: string;
  nameEn: string;
  provinceId: string;
  kind: 'district' | 'city';
  center: [number, number]; // [lng, lat]
}

export interface City {
  id: string;
  nameUz: string;
  nameRu: string;
  nameEn: string;
  province: string;
  coords: [number, number]; // [lng, lat]
  isCapital: boolean;
  isCountryCapital: boolean;
  pop: number;
}

// Generic geographic feature (mountains, rivers, historical places, etc.)
export interface GeoFeature {
  id: string;
  nameUz: string;
  nameRu: string;
  nameEn: string;
  provinceId: string;
  lat: number;
  lng: number;
  descUz?: string;
  lengthKm?: number;
  wikiUrl?: string;
}

// One object of a map-feature mode, as built by scripts/extractResources.cjs.
export interface MapFeature {
  id: string;
  nameUz: string;
  shortUz: string;
  kind: 'line' | 'point' | 'peak';
  /** point/peak: [lat, lng]; line: [lat, lng][] */
  coords: [number, number] | [number, number][];
  labelPos?: [number, number];
  provinceId: string | null;
  group: string | null;
  tier?: number;
  info: [string, string][];
  descUz?: string;
  url?: string;
}

export interface WorldCountry {
  id: string;          // ISO 3166-1 numeric, matches world.geojson
  iso2: string;
  continent: string;   // AS EU AF NA SA OC
  region: string;
  center: [number, number]; // [lat, lng]
  small: boolean;
  nameUz: string; nameRu: string; nameEn: string;
  capitalUz: string; capitalRu: string; capitalEn: string;
}

export interface WorldData {
  countries: WorldCountry[];
  regions: Record<Language, Record<string, string>>;
  continents: Record<Language, Record<string, string>>;
}

export interface Question {
  id: string;
  type: GameMode;
  targetId: string;
  targetNameUz: string;
  targetNameRu: string;
  targetNameEn: string;
  provinceId?: string;
  coords?: [number, number]; // [lng, lat]
  correctDistrictId?: string;
  correctProvinceId?: string;
  /** Flag quiz: picture shown instead of the name */
  imageUrl?: string;
  /** Small picture shown next to the name (world countries: the flag) */
  iconUrl?: string;
  /** Short hint under the name (e.g. "Chirchiq–Bo'zsuv kaskadi") */
  subtitle?: string;
}

/** Everything needed to reproduce a game exactly — encoded in share links. */
export interface GameConfig {
  mode: GameMode;
  strategy: GameStrategy;
  scope: string | null;      // province id (districts/cities), group (feature modes), continent (world)
  count: number | null;      // null = all
  labels: boolean;
  foundNames: boolean;
  seed: number;              // same seed + config = same questions in the same order
  /** World map quiz: the country is highlighted and its name is typed (3 tries, like Seterra). */
  typing?: boolean;
}

export interface AnswerResult {
  questionId: string;
  correct: boolean;
  timeUsed: number;
  pointsEarned: number;
  distanceKm?: number;
  attempts?: number;
}

export interface GameStats {
  gamesPlayed: number;
  totalCorrect: number;
  totalWrong: number;
  highScores: Partial<Record<GameMode, number>>;
  totalTimePlayed: number;
  lastPlayed: string;
  streak: number;
  bestStreak: number;
}

export interface GeoDistrictFeature {
  type: 'Feature';
  id: string;
  properties: {
    id: string;
    nameEn: string;
    nameUz: string;
    nameRu: string;
    provinceId: string;
    kind: 'district' | 'city';
    center: [number, number];
  };
  geometry: GeoJSON.Geometry;
}

export interface GeoDistrictCollection {
  type: 'FeatureCollection';
  features: GeoDistrictFeature[];
}

// Dissolved province-level polygon features (one per province)
export interface GeoProvinceFeature {
  type: 'Feature';
  properties: {
    id: string;        // same as provinceId
    provinceId: string;
  };
  geometry: GeoJSON.Geometry;
}

export interface GeoProvinceCollection {
  type: 'FeatureCollection';
  features: GeoProvinceFeature[];
}
