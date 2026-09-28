'use strict';
/**
 * Rebuilds public/data/districts.geojson and public/data/provinces-geo.geojson
 * from OpenStreetMap administrative boundaries (Overpass API).
 *
 *   node scripts/buildGeoFromOSM.cjs           # use cached data-src/osm-uz-admin.json(.gz)
 *   node scripts/buildGeoFromOSM.cjs --fetch   # refresh the cache from Overpass first
 *
 * OSM data © OpenStreetMap contributors, ODbL. See data-src/README.md.
 *
 * adm3  = Republic of Karakalpakstan
 * adm4  = 12 regions + Tashkent city
 * adm6  = districts (tuman) + cities of regional significance
 *
 * District/city names (uz/ru/en) are inherited from the previous
 * public/data/districts.geojson by spatial match, so the hand-tuned spellings
 * are preserved. Units with no predecessor are listed in NEW_UNITS.
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const https = require('https');
const osmtogeojson = require('osmtogeojson');
const mapshaper = require('mapshaper');

const ROOT = path.join(__dirname, '..');
const SRC_JSON = path.join(ROOT, 'data-src', 'osm-uz-admin.json');
const SRC_GZ = SRC_JSON + '.gz';
const OUT_DIR = path.join(ROOT, 'public', 'data');
const DONOR_FILE = path.join(OUT_DIR, 'districts.geojson');

const FETCH = process.argv.includes('--fetch');

const OVERPASS_QUERY = `[out:json][timeout:300];
area["ISO3166-1"="UZ"][admin_level=2]->.a;
(
  relation[type=boundary]["boundary"="administrative"]["admin_level"="3"](area.a);
  relation[type=boundary]["boundary"="administrative"]["admin_level"="4"](area.a);
  relation[type=boundary]["boundary"="administrative"]["admin_level"="6"](area.a);
);
out geom;`;

const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];

// ── OSM region relation id → our provinceId ─────────────────────────────────
const REGION_ID = {
  196241: 'karakalpakstan',
  196242: 'khorezm',
  1670973: 'bukhara',
  196246: 'navoi',
  196249: 'samarkand',
  1670974: 'kashkadarya',
  196248: 'surkhandarya',
  196254: 'jizzakh',
  196253: 'syrdarya',
  196251: 'tashkent',
  2216724: 'tashkent-city',
  178017: 'namangan',
  178018: 'fergana',
  178016: 'andijan',
};

// ── adm6 relations that are cities of regional significance, not tumans ──────
// (OSM place=* tags are inconsistent, so this is an explicit list.)
const CITY_RELS = new Set([
  7163853,   // Yangiyoʻl
  7284021,   // Nukus
  7723809,   // Chirchiq
  7726940,   // Bekobod
  7726941,   // Olmaliq
  7774377,   // Angren
  8310445,   // Guliston
  11086479,  // Yangiyer
  13070474,  // Buxoro
  15534184,  // Xonobod
  15534510,  // Andijon
  15537298,  // Qoʻqon
  15537982,  // Fargʻona
  15537983,  // Quvasoy
  15540055,  // Margʻilon
  15589846,  // Samarqand
  15596345,  // Kattaqoʻrgʻon
  15602076,  // Shahrisabz
  15606915,  // Qarshi
  15613446,  // Navoiy
  15614705,  // Gʻozgʻon
  15623085,  // Zarafshon
  15624670,  // Kogon
  18507147,  // Ohangaron
  18507227,  // Nurafshon
]);

// ── adm6 units with no predecessor in the old districts.geojson ─────────────
// keyed by OSM relation id. Names follow the project convention (no "tumani"
// suffix; Uzbek Latin).
const NEW_UNITS = {
  7505068:  { nameUz: 'Taxiatosh',      nameRu: 'Тахиаташ',        nameEn: 'Takhiatash',     provinceId: 'karakalpakstan' },
  10041797: { nameUz: "Bo'zatov",       nameRu: 'Бозатау',         nameEn: 'Bozatau',        provinceId: 'karakalpakstan' },
  11992833: { nameUz: "Tuproqqal'a",    nameRu: 'Тупроккала',      nameEn: 'Tuprokkala',     provinceId: 'khorezm' },
  14348867: { nameUz: 'Davlatobod',     nameRu: 'Давлатабад',      nameEn: 'Davlatabad',     provinceId: 'namangan' },
  14354025: { nameUz: 'Yangi Namangan', nameRu: 'Янги Наманган',   nameEn: 'Yangi Namangan', provinceId: 'namangan' },
  17389398: { nameUz: 'Yangi Toshkent', nameRu: 'Янги Ташкент',    nameEn: 'Yangi Toshkent', provinceId: 'tashkent-city' },
  7284021:  { nameUz: 'Nukus shahri',    nameRu: 'г. Нукус',       nameEn: 'Nukus city',     provinceId: 'karakalpakstan' },
  15614705: { nameUz: "G'ozg'on shahri", nameRu: 'г. Газган',      nameEn: 'Gazgan city',    provinceId: 'navoi' },
};

// ── Name corrections applied after spatial inheritance (relation id → patch) ─
// The old donor file had Tashkent city's districts (and Qamashi/Yakkabog')
// attached to the wrong polygons, so spatial inheritance carried the mix-up
// over. Names here follow the OSM relation's own name, spelled per the
// official Uzbek Latin forms. nameEn is kept as before so feature ids (and the
// demographics.json keys built from them) stay stable.
const NAME_FIX = {
  2447634: { nameUz: 'Mirobod',         nameRu: 'Мирабад',       nameEn: 'Mirabad' },
  5620904: { nameUz: "Mirzo Ulug'bek",  nameRu: 'Мирзо Улугбек', nameEn: 'Mirzo Ulugbek' },
  2441651: { nameUz: 'Olmazor',         nameRu: 'Алмазар',       nameEn: 'Almazar' },
  2447546: { nameUz: 'Sergeli',         nameRu: 'Сергели',       nameEn: 'Sergeli' },
  2439529: { nameUz: 'Shayxontohur',    nameRu: 'Шайхантахур',   nameEn: 'Shaykhantokhur' },
  2434059: { nameUz: 'Uchtepa',         nameRu: 'Учтепа',        nameEn: 'Uchtepa' },
  2443769: { nameUz: 'Yakkasaroy',      nameRu: 'Яккасарай',     nameEn: 'Yakkasaray' },
  1751444: { nameUz: 'Yashnobod',       nameRu: 'Яшнабад',       nameEn: 'Yashnobod' },
  2448072: { nameUz: 'Yunusobod',       nameRu: 'Юнусабад',      nameEn: 'Yunusabad' },
  9037690: { nameUz: 'Qamashi',         nameRu: 'Камаши',        nameEn: 'Kamashi' },
  8827580: { nameUz: "Yakkabog'",       nameRu: 'Яккабаг',       nameEn: 'Yakkabag' },
  2097814: { nameUz: 'Hazorasp',        nameRu: 'Хазарасп',      nameEn: 'Khazarasp' },
};

// ── Relations whose raw OSM MultiPolygon includes a stray, far-away sliver ──
// (bad upstream tagging, not a real exclave — unlike Soʻx/Shohimardon, which
// legitimately are far-flung parts of their district and are left untouched).
// Any part whose bbox-center sits farther than this from the largest part is
// dropped for these relation ids only.
const OUTLIER_DIST_DEG = 0.3;
const TRIM_OUTLIER_RELS = new Set([
  7284021, // "Nókis qalası hákimiyatı" (Nukus city) — includes an unrelated
           // ~70km-away sliver near Taxtakoʻpir in the raw OSM relation.
]);

// ── Fetch ──────────────────────────────────────────────────────────────────
function httpPost(url, body) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const req = https.request(
      { method: 'POST', hostname: u.hostname, path: u.pathname + u.search,
        headers: { 'Content-Type': 'application/x-www-form-urlencoded',
          'Content-Length': Buffer.byteLength(body), 'User-Agent': 'uz-geo-game/1.0' } },
      res => {
        if (res.statusCode !== 200) { res.resume(); return reject(new Error(`HTTP ${res.statusCode} from ${url}`)); }
        const chunks = [];
        res.on('data', c => chunks.push(c));
        res.on('end', () => resolve(Buffer.concat(chunks)));
      });
    req.on('error', reject);
    req.setTimeout(300_000, () => { req.destroy(); reject(new Error(`Timeout: ${url}`)); });
    req.write(body);
    req.end();
  });
}

async function fetchOverpass() {
  const body = 'data=' + encodeURIComponent(OVERPASS_QUERY);
  for (const ep of ENDPOINTS) {
    try {
      process.stdout.write(`  ↓ ${ep} … `);
      const buf = await httpPost(ep, body);
      JSON.parse(buf.toString('utf8')); // validate
      console.log(`ok (${(buf.length / 1e6).toFixed(1)} MB)`);
      fs.mkdirSync(path.dirname(SRC_JSON), { recursive: true });
      fs.writeFileSync(SRC_JSON, buf);
      fs.writeFileSync(SRC_GZ, zlib.gzipSync(buf, { level: 9 }));
      return;
    } catch (e) {
      console.log(`failed (${e.message})`);
    }
  }
  throw new Error('all Overpass endpoints failed');
}

function loadRaw() {
  if (fs.existsSync(SRC_JSON)) return JSON.parse(fs.readFileSync(SRC_JSON, 'utf8'));
  if (fs.existsSync(SRC_GZ)) return JSON.parse(zlib.gunzipSync(fs.readFileSync(SRC_GZ)).toString('utf8'));
  throw new Error('no cached OSM data — run with --fetch');
}

// ── Geometry helpers ───────────────────────────────────────────────────────
function* eachRingSet(geom) {
  const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
  for (const poly of polys) yield poly;
}
function* eachCoord(geom) {
  for (const poly of eachRingSet(geom)) for (const ring of poly) for (const c of ring) yield c;
}
function ringContains(ring, x, y) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
    if (((yi > y) !== (yj > y)) && (x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)) inside = !inside;
  }
  return inside;
}
function polyContains(geom, x, y) {
  for (const poly of eachRingSet(geom)) {
    if (ringContains(poly[0], x, y)) {
      let hole = false;
      for (let k = 1; k < poly.length; k++) if (ringContains(poly[k], x, y)) hole = true;
      if (!hole) return true;
    }
  }
  return false;
}
function bbox(geom) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of eachCoord(geom)) {
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  return [minX, minY, maxX, maxY];
}
function vertexMean(geom) {
  let sx = 0, sy = 0, n = 0;
  for (const [x, y] of eachCoord(geom)) { sx += x; sy += y; n++; }
  return [sx / n, sy / n];
}
// A point guaranteed to sit inside the polygon (for map labels / province tests).
function pointInside(geom) {
  const m = vertexMean(geom);
  if (polyContains(geom, m[0], m[1])) return m;
  const [minX, minY, maxX, maxY] = bbox(geom);
  for (let gy = 1; gy < 20; gy++) {
    const y = minY + ((maxY - minY) * gy) / 20;
    let hits = [];
    for (let gx = 1; gx < 60; gx++) {
      const x = minX + ((maxX - minX) * gx) / 60;
      if (polyContains(geom, x, y)) hits.push(x);
    }
    if (hits.length) return [hits[Math.floor(hits.length / 2)], y];
  }
  return m;
}
// Drop MultiPolygon parts far from the largest part (see TRIM_OUTLIER_RELS).
function trimOutlierParts(geom) {
  if (geom.type !== 'MultiPolygon' || geom.coordinates.length < 2) return geom;
  const parts = geom.coordinates.map(poly => ({ poly, bb: bbox({ type: 'Polygon', coordinates: poly }) }));
  const center = b => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
  let main = parts[0];
  for (const p of parts) {
    const a = (p.bb[2] - p.bb[0]) * (p.bb[3] - p.bb[1]);
    const am = (main.bb[2] - main.bb[0]) * (main.bb[3] - main.bb[1]);
    if (a > am) main = p;
  }
  const mc = center(main.bb);
  const kept = parts.filter(p => Math.hypot(...center(p.bb).map((v, i) => v - mc[i])) <= OUTLIER_DIST_DEG || p === main);
  if (kept.length === parts.length) return geom;
  console.warn(`  ⚠ dropped ${parts.length - kept.length} outlier part(s) from a trimmed relation`);
  return kept.length === 1
    ? { type: 'Polygon', coordinates: kept[0].poly }
    : { type: 'MultiPolygon', coordinates: kept.map(p => p.poly) };
}

function samplePoints(geom, n = 80) {
  const all = [...eachCoord(geom)];
  const step = Math.max(1, Math.floor(all.length / n));
  return all.filter((_, i) => i % step === 0);
}

// ── Province assignment (vertex vote against region polygons) ───────────────
function assignProvince(feature, regionByProv) {
  const pts = samplePoints(feature.geometry);
  const votes = {};
  for (const [x, y] of pts) {
    for (const [pid, rgeom] of Object.entries(regionByProv)) {
      if (polyContains(rgeom, x, y)) votes[pid] = (votes[pid] || 0) + 1;
    }
  }
  if ((votes['tashkent-city'] || 0) / pts.length > 0.5) return 'tashkent-city';
  let best = null, bestN = -1;
  for (const [pid, n] of Object.entries(votes)) {
    if (pid === 'tashkent-city') continue;
    if (n > bestN) { bestN = n; best = pid; }
  }
  return best;
}

// ── City vs district classification ────────────────────────────────────────
function classifyKind(feature) {
  return CITY_RELS.has(Number(feature.id.split('/')[1])) ? 'city' : 'district';
}

// Does a donor (old districts.geojson) feature describe a city sub-district?
// Mirrors src/utils/geo.ts isCityDistrictName.
function donorIsCity(d) {
  return d.nameEn.toLowerCase().endsWith(' city')
    || d.nameUz.toLowerCase().endsWith(' shahri')
    || d.nameRu.toLowerCase().startsWith('г.');
}

// ── Slug ───────────────────────────────────────────────────────────────────
function slugify(s) {
  return s.toLowerCase()
    .replace(/['’ʼ`]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

// ── Main ───────────────────────────────────────────────────────────────────
async function main() {
  console.log('\n━━ Rebuild districts/provinces geo from OSM ━━\n');

  if (FETCH) { console.log('Fetching Overpass:'); await fetchOverpass(); }
  const raw = loadRaw();
  const gj = osmtogeojson(raw);

  const polys = gj.features.filter(f => f.geometry && ['Polygon', 'MultiPolygon'].includes(f.geometry.type));
  const regions = polys.filter(f => ['3', '4'].includes(f.properties.admin_level));
  const adm6 = polys.filter(f => f.properties.admin_level === '6');
  console.log(`  OSM: ${regions.length} regions, ${adm6.length} adm6 units`);
  for (const f of adm6) {
    if (TRIM_OUTLIER_RELS.has(Number(f.id.split('/')[1]))) f.geometry = trimOutlierParts(f.geometry);
  }

  const regionByProv = {};
  for (const f of regions) {
    const pid = REGION_ID[Number(f.id.split('/')[1])];
    if (pid) regionByProv[pid] = f.geometry;
    else console.warn(`  ⚠ unmapped region relation ${f.id} (${f.properties.name})`);
  }
  if (Object.keys(regionByProv).length !== 14) throw new Error(`expected 14 regions, got ${Object.keys(regionByProv).length}`);

  // Name donor: previous districts.geojson
  const donorRaw = JSON.parse(fs.readFileSync(DONOR_FILE, 'utf8'));
  const donors = donorRaw.features.map(f => {
    const d = {
      nameEn: f.properties.nameEn, nameUz: f.properties.nameUz, nameRu: f.properties.nameRu,
      provinceId: f.properties.provinceId,
      pt: pointInside(f.geometry), geom: f.geometry, claimedBy: null,
    };
    d.isCity = donorIsCity(d);
    return d;
  });

  function haversine2(a, b) {
    const dx = (a[0] - b[0]) * Math.cos(((a[1] + b[1]) / 2) * Math.PI / 180);
    const dy = a[1] - b[1];
    return dx * dx + dy * dy;
  }

  // Build match candidates for every adm6, then assign greedily by score.
  const units = adm6.map(f => {
    const relId = Number(f.id.split('/')[1]);
    const provinceId = assignProvince(f, regionByProv);
    const kind = classifyKind(f);
    const rep = pointInside(f.geometry);
    return { f, relId, provinceId, kind, rep, names: null, source: null };
  });

  // Greedy spatial inheritance
  const scored = [];
  for (const u of units) {
    if (NEW_UNITS[u.relId]) continue;
    const wantCity = u.kind === 'city';
    for (const d of donors) {
      if (d.provinceId !== u.provinceId) continue;
      if (d.isCity !== wantCity) continue;
      const contains = polyContains(d.geom, u.rep[0], u.rep[1]) || polyContains(u.f.geometry, d.pt[0], d.pt[1]);
      const dist2 = haversine2(u.rep, d.pt);
      const score = (contains ? 1000 : 0) - dist2;
      scored.push({ u, d, score });
    }
  }
  scored.sort((a, b) => b.score - a.score);
  for (const { u, d, score } of scored) {
    if (u.names || d.claimedBy) continue;
    if (score < -0.5) continue; // ~0.7deg apart and no containment → not a match
    u.names = { nameEn: d.nameEn, nameUz: d.nameUz, nameRu: d.nameRu };
    u.source = 'donor';
    d.claimedBy = u;
  }

  // NEW_UNITS + fallbacks
  for (const u of units) {
    if (u.names) continue;
    if (NEW_UNITS[u.relId]) {
      const n = NEW_UNITS[u.relId];
      u.names = { nameEn: n.nameEn, nameUz: n.nameUz, nameRu: n.nameRu };
      if (n.provinceId) u.provinceId = n.provinceId;
      u.source = 'new-units';
    } else {
      const p = u.f.properties;
      const en = (p['name:en'] || p.name || '').replace(/\s+(District|district|Tumani|tumani|rayonı|City)$/,'').trim();
      u.names = { nameEn: en, nameUz: p['name:uz'] || en, nameRu: p['name:ru'] || en };
      u.source = 'osm-fallback';
      console.warn(`  ⚠ no donor match: rel ${u.relId} "${p.name}" → "${en}" [${u.provinceId}/${u.kind}]`);
    }
  }

  // Name fixes
  for (const u of units) {
    const fix = NAME_FIX[u.relId];
    if (fix) Object.assign(u.names, fix);
  }

  // Stable ids (unique)
  const idSeen = new Set();
  for (const u of units) {
    const prefix = u.kind === 'city' ? 'c' : 'd';
    let base = `${prefix}-${slugify(u.names.nameEn)}`;
    let id = base, n = 2;
    while (idSeen.has(id)) id = `${base}-${n++}`;
    idSeen.add(id);
    u.id = id;
  }

  // Raw (unsimplified) FeatureCollection
  const rawFC = {
    type: 'FeatureCollection',
    features: units.map(u => ({
      type: 'Feature',
      id: u.id,
      properties: {
        id: u.id,
        nameEn: u.names.nameEn, nameUz: u.names.nameUz, nameRu: u.names.nameRu,
        provinceId: u.provinceId, kind: u.kind,
      },
      geometry: u.f.geometry,
    })),
  };

  // ── Simplify with mapshaper (topology-aware, keeps shared borders) ────────
  console.log('\n  Simplifying (mapshaper) …');
  // NOTE: no `snap` here — on a country-wide file it welds coincidentally-close
  // vertices from unrelated, far-apart features, which corrupted at least one
  // district (Sergeli) into a bogus MultiPolygon with a detached sliver. The
  // input already shares exact border vertices (OSM adjacent boundaries share
  // nodes), so `-simplify keep-shapes` alone preserves shared edges correctly.
  const simplified = await mapshaper.applyCommands(
    '-i in.geojson -simplify 12% keep-shapes -clean -o out.geojson format=geojson precision=0.00001',
    { 'in.geojson': Buffer.from(JSON.stringify(rawFC)) },
  );
  const distFC = JSON.parse(simplified['out.geojson'].toString('utf8'));

  // Recompute label point from the simplified geometry
  for (const f of distFC.features) {
    f.properties.center = pointInside(f.geometry).map(v => Math.round(v * 1e6) / 1e6);
  }

  fs.writeFileSync(path.join(OUT_DIR, 'districts.geojson'), JSON.stringify(distFC));
  const distKB = Math.round(fs.statSync(path.join(OUT_DIR, 'districts.geojson')).size / 1024);

  // ── Province polygons: dissolve districts by provinceId ──────────────────
  console.log('  Dissolving province polygons …');
  const dissolved = await mapshaper.applyCommands(
    '-i in.geojson -dissolve2 provinceId -o out.geojson format=geojson precision=0.00001',
    { 'in.geojson': Buffer.from(JSON.stringify(distFC)) },
  );
  const provFC = JSON.parse(dissolved['out.geojson'].toString('utf8'));
  provFC.features = provFC.features.map(f => ({
    type: 'Feature',
    properties: { id: f.properties.provinceId, provinceId: f.properties.provinceId },
    geometry: f.geometry,
  }));
  fs.writeFileSync(path.join(OUT_DIR, 'provinces-geo.geojson'), JSON.stringify(provFC));
  const provKB = Math.round(fs.statSync(path.join(OUT_DIR, 'provinces-geo.geojson')).size / 1024);

  // ── Report ──────────────────────────────────────────────────────────────
  const byProv = {};
  for (const f of distFC.features) {
    const p = f.properties.provinceId;
    byProv[p] = byProv[p] || { district: 0, city: 0 };
    byProv[p][f.properties.kind]++;
  }
  console.log('\n  ── Units per province ──');
  let td = 0, tc = 0;
  for (const [p, c] of Object.entries(byProv).sort()) {
    console.log(`    ${p.padEnd(16)} ${String(c.district).padStart(2)} tuman + ${c.city} shahar`);
    td += c.district; tc += c.city;
  }
  console.log(`    ${'TOTAL'.padEnd(16)} ${td} tuman + ${tc} shahar = ${td + tc}`);
  const unclaimed = donors.filter(d => !d.claimedBy).map(d => d.nameEn);
  if (unclaimed.length) console.log(`\n  Donor entries with no successor (expected: old city sub-districts merged away):\n    ${unclaimed.join(', ')}`);
  console.log(`\n  ✓ districts.geojson  ${distFC.features.length} features, ${distKB} KB`);
  console.log(`  ✓ provinces-geo.geojson  ${provFC.features.length} features, ${provKB} KB\n`);
}

main().catch(e => { console.error('\n✗', e.stack || e.message); process.exit(1); });
