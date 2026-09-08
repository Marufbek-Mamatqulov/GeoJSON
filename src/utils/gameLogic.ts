import type { Province, District, City, Question, GameMode, GeoFeature } from '../types';
import { isCityDistrictName } from './geo';

// ── Distance ──────────────────────────────────────────────────────────────
export function haversineKm(
  lat1: number, lon1: number,
  lat2: number, lon2: number,
): number {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ── Scoring ───────────────────────────────────────────────────────────────
// No difficulty/time-limit axis anymore — play is untimed. Points instead
// reward being fast (relative to how long the question has been on screen)
// and getting it in as few attempts as possible, so the same formula works
// as both the running score and the qualifying "final score" for both the
// Seterra and WorldGeo strategies.
const BASE_POINTS = 100;

export function calcPolygonScore(
  correct: boolean,
  timeUsedSec: number,
  attempts: number,
): number {
  if (!correct) return 0;
  const speedBonus = Math.max(0, 20 - Math.floor(timeUsedSec));
  const attemptPenalty = (attempts - 1) * 15;
  return Math.max(10, BASE_POINTS + speedBonus - attemptPenalty);
}

export function calcProximityScore(
  distanceKm: number,
  timeUsedSec: number,
  attempts: number,
): number {
  const speedBonus = Math.max(0, 20 - Math.floor(timeUsedSec));
  const attemptPenalty = (attempts - 1) * 15;
  let factor = 0;
  if (distanceKm < 15)  factor = 1.0;
  else if (distanceKm < 40)  factor = 0.8;
  else if (distanceKm < 80)  factor = 0.5;
  else if (distanceKm < 150) factor = 0.25;
  if (factor === 0) return 0;
  return Math.max(10, Math.round((BASE_POINTS + speedBonus - attemptPenalty) * factor));
}

const PROXIMITY_THRESHOLD_KM = 50;

export function isProximityCorrect(distanceKm: number): boolean {
  return distanceKm < PROXIMITY_THRESHOLD_KM;
}

// Finds which candidate (city or capital) a click actually lands closest to.
// Used so a click near a real but WRONG city isn't accepted just because it
// also happens to fall within the target's proximity radius.
export function findNearestCandidate(
  lat: number, lng: number,
  candidates: { id: string; lat: number; lng: number }[],
): { id: string | undefined; dist: number } {
  let nearestId: string | undefined;
  let nearestDist = Infinity;
  for (const c of candidates) {
    const d = haversineKm(lat, lng, c.lat, c.lng);
    if (d < nearestDist) { nearestDist = d; nearestId = c.id; }
  }
  return { id: nearestId, dist: nearestDist };
}

// ── Question generation ───────────────────────────────────────────────────
function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const DEFAULT_COUNT = 15;

function isCityDistrict(district: District): boolean {
  return isCityDistrictName(district.nameEn, district.nameUz, district.nameRu);
}

function pickCount(total: number, scopeProvinceId?: string | null, countLimit?: number | null): number {
  if (scopeProvinceId) return total; // All districts/cities for a specific province
  if (countLimit === null) return total; // "Hammasi" — no cap
  if (countLimit !== undefined) return Math.min(countLimit, total);
  return Math.min(DEFAULT_COUNT, total);
}

export function buildProvinceQuestions(provinces: Province[]): Question[] {
  return shuffle(provinces).slice(0, Math.min(DEFAULT_COUNT, provinces.length)).map((p, i) => ({
    id: `q-${i}`,
    type: 'provinces' as GameMode,
    targetId: p.id,
    targetNameUz: p.nameUz,
    targetNameRu: p.nameRu,
    targetNameEn: p.nameEn,
    correctProvinceId: p.id,
  }));
}

export function buildDistrictQuestions(
  districts: District[],
  provinces: Province[],
  scopeProvinceId?: string | null,
  countLimit?: number | null,
): Question[] {
  const provMap = Object.fromEntries(provinces.map(p => [p.id, p]));
  const filtered = districts.filter(d => !isCityDistrict(d) && (!scopeProvinceId || d.provinceId === scopeProvinceId));
  return shuffle(filtered).slice(0, pickCount(filtered.length, scopeProvinceId, countLimit)).map((d, i) => ({
    id: `q-${i}`,
    type: 'districts' as GameMode,
    targetId: d.id,
    targetNameUz: d.nameUz,
    targetNameRu: d.nameRu,
    targetNameEn: d.nameEn,
    provinceId: d.provinceId,
    coords: d.center,
    correctDistrictId: d.id,
    correctProvinceId: d.provinceId,
    ...(provMap[d.provinceId] && {
      _provinceNameUz: provMap[d.provinceId].nameUz,
      _provinceNameRu: provMap[d.provinceId].nameRu,
      _provinceNameEn: provMap[d.provinceId].nameEn,
    }),
  }));
}

export function buildCapitalQuestions(provinces: Province[]): Question[] {
  return shuffle(provinces).slice(0, Math.min(DEFAULT_COUNT, provinces.length)).map((p, i) => ({
    id: `q-${i}`,
    type: 'capitals' as GameMode,
    targetId: p.id,
    targetNameUz: p.nameUz,
    targetNameRu: p.nameRu,
    targetNameEn: p.nameEn,
    coords: p.capitalCoords,
    correctProvinceId: p.id,
  }));
}

export function buildCityQuestions(cities: City[], scopeProvinceId?: string | null, countLimit?: number | null): Question[] {
  const filtered = scopeProvinceId ? cities.filter(c => c.province === scopeProvinceId) : cities;
  return shuffle(filtered).slice(0, pickCount(filtered.length, scopeProvinceId, countLimit)).map((c, i) => ({
    id: `q-${i}`,
    type: 'cities' as GameMode,
    targetId: c.id,
    targetNameUz: c.nameUz,
    targetNameRu: c.nameRu,
    targetNameEn: c.nameEn,
    coords: c.coords,
  }));
}

// Unified builder for province-click geo-feature modes:
// mountains, rivers, historical, attractions, reservoirs, forests
export function buildGeoFeatureQuestions(features: GeoFeature[], mode: GameMode): Question[] {
  return shuffle(features).slice(0, DEFAULT_COUNT).map((f, i) => ({
    id: `q-${i}`,
    type: mode,
    targetId: f.id,
    targetNameUz: f.nameUz,
    targetNameRu: f.nameRu,
    targetNameEn: f.nameEn,
    correctProvinceId: f.provinceId,
  }));
}

export function formatTime(seconds: number, lang: string): string {
  if (seconds < 60) return `${seconds} ${lang === 'en' ? 'sec' : lang === 'ru' ? 'сек' : 'son'}`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
