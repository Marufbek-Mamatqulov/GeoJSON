import type {
  Province, District, City, Question, GameMode, GeoFeature, MapFeature,
  WorldCountry, AnswerResult, Language,
} from '../types';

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

// ── Per-answer points (shown as "+N" right after a correct answer) ────────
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

// ── Final score ───────────────────────────────────────────────────────────
// One number (0–1000) that takes EVERY parameter into account, as the client
// asked: right/wrong answers, number of attempts (clicks) and time spent.
//
//   accuracy  = correct answers / all clicks         → 60 %
//   attempts  = questions / all clicks (1 = all first try) → 25 %
//   speed     = 1 at ≤ 4 s per question, 0 at ≥ 30 s  → 15 %
//
// Accuracy is the familiar Seterra percentage: every click is an answer, so
// a question found on the 2nd try counts one wrong + one right answer.
export const SCORE_MAX = 1000;
const FAST_SEC = 4;
const SLOW_SEC = 30;

export interface ScoreBreakdown {
  score: number;
  correct: number;
  wrong: number;          // questions not found (Seterra gave up)
  wrongClicks: number;    // every wrong click, incl. those later corrected
  clicks: number;
  accuracyPct: number;
  attemptPct: number;
  speedPct: number;
  avgSec: number;
}

export function computeFinalScore(
  answers: AnswerResult[],
  elapsedSeconds: number,
  totalQuestions: number,
): ScoreBreakdown {
  const answered = answers.length;
  const correct = answers.filter(a => a.correct).length;
  const clicks = answers.reduce((s, a) => s + Math.max(1, a.attempts ?? 1), 0);
  const wrongClicks = clicks - correct;
  if (answered === 0) {
    return { score: 0, correct: 0, wrong: 0, wrongClicks: 0, clicks: 0, accuracyPct: 0, attemptPct: 0, speedPct: 0, avgSec: 0 };
  }
  const accuracy = correct / clicks;
  const attemptEff = answered / clicks;
  const avgSec = elapsedSeconds / answered;
  const speed = Math.min(1, Math.max(0, (SLOW_SEC - avgSec) / (SLOW_SEC - FAST_SEC)));
  const quality = 0.6 * accuracy + 0.25 * attemptEff + 0.15 * speed;
  // While the game is running the score grows with progress, so the live
  // number in the side panel ends exactly on the final one.
  const progress = totalQuestions > 0 ? Math.min(1, answered / totalQuestions) : 1;
  return {
    score: Math.round(SCORE_MAX * quality * progress),
    correct,
    wrong: answered - correct,
    wrongClicks,
    clicks,
    accuracyPct: Math.round(accuracy * 100),
    attemptPct: Math.round(attemptEff * 100),
    speedPct: Math.round(speed * 100),
    avgSec: Math.round(avgSec * 10) / 10,
  };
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

// ── Seeded shuffle ────────────────────────────────────────────────────────
// A shared game link carries a seed, so the friend who opens it gets the very
// same questions in the very same order.
export function newSeed(): number {
  return Math.floor(Math.random() * 2 ** 31);
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(arr: T[], seed?: number): T[] {
  const rand = seed === undefined ? Math.random : mulberry32(seed);
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ── Question generation ───────────────────────────────────────────────────
export const DEFAULT_COUNT = 15;

function pickCount(total: number, countLimit?: number | null): number {
  if (countLimit === null) return total; // "Hammasi" — no cap
  if (countLimit !== undefined) return Math.min(countLimit, total);
  return Math.min(DEFAULT_COUNT, total);
}

export interface BuildOpts {
  scope?: string | null;
  count?: number | null;
  seed?: number;
}

export function buildProvinceQuestions(provinces: Province[], o: BuildOpts = {}): Question[] {
  return shuffle(provinces, o.seed).slice(0, pickCount(provinces.length, o.count)).map((p, i) => ({
    id: `q-${i}`,
    type: 'provinces' as GameMode,
    targetId: p.id,
    targetNameUz: p.nameUz,
    targetNameRu: p.nameRu,
    targetNameEn: p.nameEn,
    correctProvinceId: p.id,
  }));
}

// Districts mode asks only the rural districts. The 25 cities of regional
// significance (Nukus, Kogon, Xonobod, Quvasoy…) are cities, not districts —
// the client asked for them to be left out of this game.
export function buildDistrictQuestions(
  districts: District[],
  o: BuildOpts = {},
): Question[] {
  const filtered = districts.filter(d => d.kind !== 'city' && (!o.scope || d.provinceId === o.scope));
  // Province-scoped games always ask every unit of that province.
  const count = o.scope ? null : o.count;
  return shuffle(filtered, o.seed).slice(0, pickCount(filtered.length, count)).map((d, i) => ({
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
  }));
}

export function buildCapitalQuestions(provinces: Province[], o: BuildOpts = {}): Question[] {
  return shuffle(provinces, o.seed).slice(0, pickCount(provinces.length, o.count)).map((p, i) => ({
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

export function buildCityQuestions(cities: City[], o: BuildOpts = {}): Question[] {
  const filtered = o.scope ? cities.filter(c => c.province === o.scope) : cities;
  const count = o.scope ? null : o.count;
  return shuffle(filtered, o.seed).slice(0, pickCount(filtered.length, count)).map((c, i) => ({
    id: `q-${i}`,
    type: 'cities' as GameMode,
    targetId: c.id,
    targetNameUz: c.nameUz,
    targetNameRu: c.nameRu,
    targetNameEn: c.nameEn,
    coords: c.coords,
  }));
}

// Province-click modes kept from before: historical places, attractions.
export function buildGeoFeatureQuestions(features: GeoFeature[], mode: GameMode, o: BuildOpts = {}): Question[] {
  return shuffle(features, o.seed).slice(0, pickCount(features.length, o.count)).map((f, i) => ({
    id: `q-${i}`,
    type: mode,
    targetId: f.id,
    targetNameUz: f.nameUz,
    targetNameRu: f.nameRu,
    targetNameEn: f.nameEn,
    correctProvinceId: f.provinceId,
  }));
}

/** The objects a feature-mode game actually uses (group filter applied). */
export function featuresInScope(features: MapFeature[], scope?: string | null): MapFeature[] {
  return scope ? features.filter(f => f.group === scope) : features;
}

// Map-feature modes: the player clicks the object itself.
export function buildMapFeatureQuestions(features: MapFeature[], mode: GameMode, o: BuildOpts = {}): Question[] {
  const pool = featuresInScope(features, o.scope);
  return shuffle(pool, o.seed).slice(0, pickCount(pool.length, o.count)).map((f, i) => ({
    id: `q-${i}`,
    type: mode,
    targetId: f.id,
    targetNameUz: f.nameUz,
    targetNameRu: f.nameUz,
    targetNameEn: f.nameUz,
    provinceId: f.provinceId ?? undefined,
    subtitle: f.group ?? undefined,
  }));
}

// World scope: '' / null = whole world, a continent code ('AS'), or a hand-picked
// list of countries 'c:860.398.417' (from the region & country picker).
export const CUSTOM_SCOPE_PREFIX = 'c:';
export const customScope = (ids: Iterable<string>) => CUSTOM_SCOPE_PREFIX + [...ids].join('.');
export const isCustomScope = (scope?: string | null) => !!scope && scope.startsWith(CUSTOM_SCOPE_PREFIX);

export function countriesInScope(countries: WorldCountry[], scope?: string | null): WorldCountry[] {
  if (!scope) return countries;
  if (isCustomScope(scope)) {
    const ids = new Set(scope.slice(CUSTOM_SCOPE_PREFIX.length).split('.'));
    return countries.filter(c => ids.has(c.id));
  }
  return countries.filter(c => c.continent === scope);
}

export const countryName = (c: WorldCountry, lang: Language) =>
  lang === 'ru' ? c.nameRu : lang === 'en' ? c.nameEn : c.nameUz;
export const capitalName = (c: WorldCountry, lang: Language) =>
  lang === 'ru' ? c.capitalRu : lang === 'en' ? c.capitalEn : c.capitalUz;
export const flagUrl = (c: WorldCountry, w = 320) => `https://flagcdn.com/w${w}/${c.iso2}.png`;

// Typed answers: case, apostrophes (O'zbekiston / Oʻzbekiston), hyphens, dots and
// spaces are ignored, ё = е. A name with alternatives — "Everest (Jomolungma)",
// "Kongo DR / ..." — accepts each part on its own as well as the whole.
const normAnswer = (s: string) =>
  s.toLowerCase().replace(/ё/g, 'е').replace(/[’‘`ʻʼ'\-\s.]/g, '');

export function answerMatches(typed: string, expected: string): boolean {
  const t = normAnswer(typed);
  if (!t) return false;
  const parts = [expected, ...expected.split(/[(),/]/)];
  if (parts.map(normAnswer).filter(Boolean).includes(t)) return true;
  // Abbreviated data ("Markaziy Afrika Res.", "Kongo Res.") also accepts the full
  // word: "Markaziy Afrika Respublikasi".
  return parts.some(p => /\.\s*$/.test(p.trim()) && normAnswer(p) && t.startsWith(normAnswer(p)));
}

export function buildWorldQuestions(countries: WorldCountry[], mode: GameMode, o: BuildOpts = {}): Question[] {
  const pool = countriesInScope(countries, o.scope);
  return shuffle(pool, o.seed).slice(0, pickCount(pool.length, o.count)).map((c, i) => {
    const base = { id: `q-${i}`, type: mode, targetId: c.id };
    if (mode === 'world_capitals') {
      return { ...base, targetNameUz: c.capitalUz, targetNameRu: c.capitalRu, targetNameEn: c.capitalEn };
    }
    if (mode === 'world_flags') {
      return {
        ...base,
        targetNameUz: c.nameUz, targetNameRu: c.nameRu, targetNameEn: c.nameEn,
        imageUrl: flagUrl(c),
      };
    }
    return { ...base, targetNameUz: c.nameUz, targetNameRu: c.nameRu, targetNameEn: c.nameEn, iconUrl: flagUrl(c, 80) };
  });
}

// ── Time formatting ───────────────────────────────────────────────────────
/** Stopwatch style, always m:ss — "0:45", "1:15", "12:03". */
export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

/** Spelled out — "1 daqiqa 15 soniya" / "1 мин 15 сек" / "1 min 15 sec". */
export function formatDuration(seconds: number, lang: Language): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  const U = {
    uz: ['daqiqa', 'soniya'],
    ru: ['мин', 'сек'],
    en: ['min', 'sec'],
  }[lang];
  if (m === 0) return `${r} ${U[1]}`;
  if (r === 0) return `${m} ${U[0]}`;
  return `${m} ${U[0]} ${r} ${U[1]}`;
}

/** @deprecated kept for older callers — same as formatClock. */
export function formatTime(seconds: number, _lang?: string): string {
  return formatClock(seconds);
}
