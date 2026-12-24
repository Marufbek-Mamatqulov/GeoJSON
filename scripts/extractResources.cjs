#!/usr/bin/env node
/*
 * Builds the Uzbekistan nature / economy map-feature datasets from the
 * client-supplied resource pages in "Yangi ozgarishlar uchun kerakli malumotlar/".
 *
 * Those pages are self-contained demo apps; only their DATA arrays are used
 * here (names, coordinates, facts, links). Everything else — the game
 * mechanics, styling and UI — stays ours.
 *
 *   node scripts/extractResources.cjs
 *
 * Output (public/data/):
 *   mountains.json   — tog' tizmalari (line) + cho'qqilar (point)
 *   rivers.json      — daryolar (line)
 *   reservoirs.json  — suv omborlari (point)
 *   lakes.json       — ko'llar (point)
 *   protected.json   — qo'riqxonalar, biosfera rezervati, milliy bog'lar (point)
 *   ies.json         — issiqlik elektr stansiyalari (point)
 *   ges.json         — gidroelektr stansiyalari (point)
 *   world.json       — dunyo davlatlari (Dunyo geografiyasi bo'limi uchun)
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, "Yangi ozgarishlar uchun kerakli malumotlar");
const OUT = path.join(ROOT, 'public', 'data');

const read = (f) => fs.readFileSync(path.join(SRC, f), 'utf8');

function sliceBetween(text, startMarker, endMarker) {
  const s = text.indexOf(startMarker);
  const e = text.indexOf(endMarker, s);
  if (s < 0 || e < 0) throw new Error(`Marker not found: ${startMarker} / ${endMarker}`);
  return text.slice(s, e);
}

function evalBlock(code, names) {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(`${code}\n;globalThis.__out = { ${names.join(', ')} };`, ctx);
  return ctx.__out;
}

// ── Province lookup (point-in-polygon against our own province shapes) ──────
const provGeo = JSON.parse(fs.readFileSync(path.join(OUT, 'provinces-geo.geojson'), 'utf8'));

function pointInRing(lng, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if ((yi > lat) !== (yj > lat) && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function pointInPolygon(lng, lat, poly) {
  if (!pointInRing(lng, lat, poly[0])) return false;
  for (let k = 1; k < poly.length; k++) if (pointInRing(lng, lat, poly[k])) return false;
  return true;
}
function provinceAt(lat, lng) {
  for (const f of provGeo.features) {
    const g = f.geometry;
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    if (polys.some((p) => pointInPolygon(lng, lat, p))) return f.properties.provinceId;
  }
  return null;
}
// For lines: the province most of the line's vertices fall in (null if none
// of it is inside Uzbekistan, e.g. Talas range).
function provinceOfLine(coords) {
  const counts = {};
  for (const [lat, lng] of coords) {
    const p = provinceAt(lat, lng);
    if (p) counts[p] = (counts[p] || 0) + 1;
  }
  const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return best ? best[0] : null;
}

const round = (n) => Math.round(n * 10000) / 10000;
const clean = (s) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim() : s);

// ── 1. Tog'lar va daryolar ──────────────────────────────────────────────────
{
  const html = read("Tog'lar va daryolar.html");
  const block = sliceBetween(html, 'const mkRiver = (', 'const ALL_ITEMS');
  const { RIVERS_DATA, MOUNTAIN_RANGES, PEAKS_DATA } = evalBlock(block, ['RIVERS_DATA', 'MOUNTAIN_RANGES', 'PEAKS_DATA']);

  const BASIN = { sirdaryo: 'Sirdaryo havzasi', amu: 'Amudaryo havzasi', other: 'Zarafshon va boshqa havzalar' };
  const QASHQA_BASIN = new Set(['qashqadaryo', 'guzordaryo', 'katta_oradaryo', 'tanxozdaryo', 'yakkabog', 'oqdaryo', 'jinnidaryo']);

  const rivers = RIVERS_DATA.map((r) => ({
    id: `river-${r.id}`,
    nameUz: clean(r.name),
    shortUz: clean(r.shortName),
    kind: 'line',
    coords: r.coords.map(([a, b]) => [round(a), round(b)]),
    labelPos: r.labelPos,
    provinceId: provinceOfLine(r.coords),
    // Client: Qashqadaryo and the rivers that feed it form their own basin group.
    group: QASHQA_BASIN.has(r.id) ? 'Qashqadaryo havzasi' : BASIN[r.basin] || r.basin,
    tier: r.tier,
    parentId: r.parentId ? `river-${r.parentId}` : null,
    info: [
      ['Turi', r.typeLabel],
      ['Uzunligi', r.metric],
      ['Mamlakatlar', r.countries],
      ['Boshlanishi', r.source],
      ['Quyilishi', r.mouth],
    ].filter(([, v]) => v),
    descUz: clean(r.fact),
    url: r.url,
    aliases: r.aliases,
  }));

  const ranges = MOUNTAIN_RANGES.map((r) => ({
    id: `range-${r.id}`,
    nameUz: clean(r.name),
    shortUz: clean(r.shortName),
    kind: 'line',
    coords: r.coords.map(([a, b]) => [round(a), round(b)]),
    labelPos: r.labelPos,
    provinceId: provinceOfLine(r.coords),
    group: "Tog' tizmalari",
    info: [
      ['Turi', r.typeLabel],
      ["Tog' tizimi", r.system],
      ['Uzunligi', r.metric],
      ['Eng baland nuqtasi', r.source],
      ['Hudud', r.countries],
    ].filter(([, v]) => v),
    descUz: clean(r.fact),
    url: r.url,
    aliases: r.aliases,
  }));

  const peaks = PEAKS_DATA.map((p) => ({
    id: `peak-${p.id}`,
    nameUz: clean(p.name),
    shortUz: clean(p.shortName),
    kind: 'peak',
    coords: [round(p.coords[0]), round(p.coords[1])],
    provinceId: provinceAt(p.coords[0], p.coords[1]),
    group: "Cho'qqilar",
    info: [
      ['Turi', p.typeLabel],
      ['Tizma', p.system],
      ['Balandligi', p.metric],
      ['Izoh', p.source],
      ['Hudud', p.countries],
    ].filter(([, v]) => v),
    descUz: clean(p.fact),
    url: p.url,
    aliases: p.aliases,
  }));

  fs.writeFileSync(path.join(OUT, 'rivers.json'), JSON.stringify(rivers, null, 1));
  fs.writeFileSync(path.join(OUT, 'mountains.json'), JSON.stringify([...ranges, ...peaks], null, 1));
  console.log(`rivers: ${rivers.length}, ranges: ${ranges.length}, peaks: ${peaks.length}`);
}

// ── 2. Suv omborlari, qo'riqxonalar, IES/GES, ko'llar ───────────────────────
{
  const html = read("Suv_omborlari,_qo'riqxonalar,_IES_va_GES_stansiyalar,_ko'llar.html");
  const block = sliceBetween(html, 'const POWER_STATIONS = [', 'const ALL_OBJECTS');
  const { POWER_STATIONS, PROTECTED_AREAS, RESERVOIRS, LAKES } = evalBlock(
    block, ['POWER_STATIONS', 'PROTECTED_AREAS', 'RESERVOIRS', 'LAKES'],
  );

  const GROUP = {
    state: "Davlat tizimidagi IES va IEMlar",
    dxsh: "Davlat-xususiy sheriklikdagi yangi IESlar",
    chirchiq_bozsuv: "Chirchiq–Bo'zsuv kaskadi",
    regional_ges: 'Boshqa hududiy GESlar',
    reserve: "Davlat qo'riqxonalari",
    biosphere: "Davlat qo'riqxonalari", // client: the single biosphere reserve joins the reserves
    park: "Milliy tabiat bog'lari",
  };

  const LABELS = {
    reservoir: { volume: 'Hajmi', area: 'Maydoni', river: 'Suv manbai', year: 'Qurilgan' },
    lake: { volume: 'Turi', area: 'Maydoni', river: 'Suv manbai', year: 'Paydo bo‘lishi' },
    reserve: { volume: 'Maqomi', area: 'Maydoni', river: 'Muhofaza obyektlari', year: 'Tashkil etilgan' },
    ies: { volume: 'Quvvati', area: 'Turi', river: 'Yoqilg‘i / texnologiya', year: 'Ishga tushgan' },
    ges: { volume: 'Quvvati', area: 'Kaskad / guruh', river: 'Suv havzasi', year: 'Ishga tushgan' },
  };

  const toFeature = (o, labelKind, prefix) => {
    const L = LABELS[labelKind];
    return {
      id: `${prefix}-${o.id}`,
      nameUz: clean(o.name),
      shortUz: clean(o.shortName),
      kind: 'point',
      coords: [round(o.lat), round(o.lng)],
      provinceId: provinceAt(o.lat, o.lng),
      group: GROUP[o.thermalGroup] || GROUP[o.cascade] || GROUP[o.category] || null,
      info: [
        ['Turi', o.typeLabel],
        ['Hudud', o.region],
        [L.volume, o.volume],
        [L.area, o.area],
        [L.river, o.river],
        [L.year, o.year],
      ].filter(([, v], i, arr) => v && arr.findIndex(([, w]) => w === v) === i),
      descUz: clean(o.description),
      url: o.wikiUrl,
      aliases: o.aliases,
    };
  };

  const ies = POWER_STATIONS.filter((p) => p.category === 'ies' || p.category === 'iem').map((p) => toFeature(p, 'ies', 'ies'));
  const ges = POWER_STATIONS.filter((p) => p.category === 'ges').map((p) => toFeature(p, 'ges', 'ges'));
  const protectedAreas = PROTECTED_AREAS.map((p) => toFeature(p, 'reserve', 'pa'));
  const reservoirs = RESERVOIRS.map((p) => toFeature(p, 'reservoir', 'res'));
  const lakes = LAKES.map((p) => toFeature(p, 'lake', 'lake'));

  // GES group key in the source is `cascade`/`group` depending on the row
  for (const [g, src] of [[ges, POWER_STATIONS.filter((p) => p.category === 'ges')]]) {
    g.forEach((f, i) => {
      const s = src[i];
      const key = s.cascadeGroup || s.group || s.cascade || s.gesGroup;
      if (key && GROUP[key]) f.group = GROUP[key];
    });
  }
  // Client: Quyi Chotqol GES belongs to the Chirchiq–Bo'zsuv cascade (21 + 14).
  for (const f of ges) if (f.id === 'ges-quyi_chotqol_ges') f.group = GROUP.chirchiq_bozsuv;

  const write = (name, arr) => fs.writeFileSync(path.join(OUT, name), JSON.stringify(arr, null, 1));
  write('ies.json', ies);
  write('ges.json', ges);
  write('protected.json', protectedAreas);
  write('reservoirs.json', reservoirs);
  write('lakes.json', lakes);
  console.log(`ies: ${ies.length}, ges: ${ges.length}, protected: ${protectedAreas.length}, reservoirs: ${reservoirs.length}, lakes: ${lakes.length}`);
  const noProv = [...ies, ...ges, ...protectedAreas, ...reservoirs, ...lakes].filter((f) => !f.provinceId).map((f) => f.nameUz);
  if (noProv.length) console.log('  outside our province shapes:', noProv.join('; '));
}

// ── 3. Dunyo davlatlari ─────────────────────────────────────────────────────
{
  const html = read("Dunyo xaritasi, poytaxtlari va bayroqlarni o'rganish.html");
  const block = sliceBetween(html, 'const RAW_DATA = [', 'const MARKER_WITH_DASHED_IDS');
  const { RAW_DATA, DICT_COUNTRIES, DICT_CAPITALS, DICT_REGIONS, DICT_CONTINENTS } = evalBlock(
    block, ['RAW_DATA', 'DICT_COUNTRIES', 'DICT_CAPITALS', 'DICT_REGIONS', 'DICT_CONTINENTS'],
  );
  const countries = RAW_DATA.map((d) => ({
    id: d[0],
    iso2: d[1],
    continent: d[2],
    region: d[3],
    center: [d[4], d[5]],
    small: d[6] !== undefined,
    nameUz: DICT_COUNTRIES.uz[d[0]], nameRu: DICT_COUNTRIES.ru[d[0]], nameEn: DICT_COUNTRIES.en[d[0]],
    capitalUz: DICT_CAPITALS.uz[d[0]], capitalRu: DICT_CAPITALS.ru[d[0]], capitalEn: DICT_CAPITALS.en[d[0]],
  }));
  const missing = countries.filter((c) => !c.nameUz || !c.capitalUz);
  if (missing.length) console.log('  world: missing names for', missing.map((c) => c.id).join(','));
  fs.writeFileSync(path.join(OUT, 'world.json'), JSON.stringify({
    countries,
    regions: DICT_REGIONS,
    continents: DICT_CONTINENTS,
  }));
  console.log(`world countries: ${countries.length}`);
}

// ── 4. Dunyo xaritasi geometriyasi (world-atlas 50m TopoJSON → GeoJSON) ────
// Simplified by mapshaper straight from the TopoJSON so shared borders stay
// shared (simplifying a GeoJSON copy would open slivers between neighbours).
{
  const { execFileSync } = require('child_process');
  const world = JSON.parse(fs.readFileSync(path.join(OUT, 'world.json'), 'utf8'));
  const quizIds = world.countries.map((c) => c.id);
  const mapshaper = path.join(ROOT, 'node_modules', 'mapshaper', 'bin', 'mapshaper');
  // Copy each geometry's TopoJSON id into its properties (some have none).
  const os = require('os');
  const topo = JSON.parse(fs.readFileSync(require.resolve('world-atlas/countries-50m.json'), 'utf8'));
  const ids = new Set(quizIds);
  topo.objects.countries.geometries = topo.objects.countries.geometries
    .filter((g) => g.id !== undefined && String(g.id) !== '010') // drop Antarctica + unnamed
    .map((g) => {
      const id = String(g.id).padStart(3, '0');
      return { ...g, properties: { id, quiz: ids.has(id) } };
    });
  delete topo.objects.land;
  const tmp = path.join(os.tmpdir(), `world-topo-${process.pid}.json`);
  fs.writeFileSync(tmp, JSON.stringify(topo));
  execFileSync(process.execPath, [
    mapshaper, '-i', tmp, 'string-fields=id',
    '-simplify', '30%', 'keep-shapes',
    '-o', 'format=geojson', 'precision=0.001', path.join(OUT, 'world.geojson'), 'force',
  ], { stdio: 'inherit' });
  fs.unlinkSync(tmp);
  const out = JSON.parse(fs.readFileSync(path.join(OUT, 'world.geojson'), 'utf8'));

  // Rings that cross the ±180° meridian (Russia's Chukotka, Fiji) jump from
  // +180 to -180 between two vertices, and Leaflet draws that jump as a band
  // across the whole map. Make each such ring continuous (east of 180°), so it
  // is drawn in one piece at the map's right edge.
  let fixed = 0;
  const unwrap = (ring) => {
    if (!ring.some((p, i) => i && Math.abs(p[0] - ring[i - 1][0]) > 180)) return ring;
    fixed++;
    const res = [ring[0].slice()];
    for (let i = 1; i < ring.length; i++) {
      let lon = ring[i][0];
      const prev = res[i - 1][0];
      while (lon - prev > 180) lon -= 360;
      while (prev - lon > 180) lon += 360;
      res.push([lon, ring[i][1]]);
    }
    const shift = Math.min(...res.map((p) => p[0])) < -180 ? 360 : 0;
    return res.map(([x, y]) => [+(x + shift).toFixed(3), y]);
  };
  for (const f of out.features) {
    const g = f.geometry;
    if (g.type === 'Polygon') g.coordinates = g.coordinates.map(unwrap);
    else if (g.type === 'MultiPolygon') g.coordinates = g.coordinates.map((p) => p.map(unwrap));
  }
  fs.writeFileSync(path.join(OUT, 'world.geojson'), JSON.stringify(out));
  console.log(`world.geojson: ${fixed} antimeridian rings unwrapped`);
  const have = new Set(out.features.map((f) => f.properties.id));
  const noShape = world.countries.filter((c) => !have.has(c.id)).map((c) => c.nameEn);
  console.log(`world.geojson: ${out.features.length} shapes; quiz countries without a shape (marker only): ${noShape.join(', ') || 'none'}`);
}

// ── 5. Geografik metodik o'yinlar — standart kontent ─────────────────────────
// The EduGame page carries its default teacher content as one JSON blob, plus
// built-in question packs for the duel and Zakovat games.
{
  const html = read("Geografiya metodik o'yinlar.html");
  const line = html.split('\n').find((l) => l.includes('window.__EDUGAME_EMBEDDED__ = '));
  const json = line.trim().replace(/^window\.__EDUGAME_EMBEDDED__ = /, '').replace(/;\s*$/, '');
  const data = JSON.parse(json).data;

  // Bracket-match every `const BUILTIN_PACKS = [ … ];` literal.
  const packs = [];
  let from = 0;
  for (;;) {
    const s = html.indexOf('const BUILTIN_PACKS = [', from);
    if (s < 0) break;
    let i = html.indexOf('[', s), depth = 0, inStr = null;
    for (; i < html.length; i++) {
      const ch = html[i];
      if (inStr) {
        if (ch === '\\') { i++; continue; }
        if (ch === inStr) inStr = null;
        continue;
      }
      if (ch === '"' || ch === "'" || ch === '`') { inStr = ch; continue; }
      if (ch === '[') depth++;
      else if (ch === ']' && --depth === 0) break;
    }
    const literal = html.slice(html.indexOf('[', s), i + 1);
    packs.push(vm.runInNewContext(`(${literal})`));
    from = i;
  }
  const duelPacks = packs.find((p) => p[0]?.questions);
  const zakovatPacks = packs.find((p) => p[0]?.rounds);
  data.geoduel = { packs: duelPacks || [] };
  data.zakovat = { packs: zakovatPacks || [] };
  fs.writeFileSync(path.join(OUT, 'methodic.json'), JSON.stringify(data));
  console.log(`methodic: ${Object.keys(data).length} games; duel packs ${data.geoduel.packs.length}, zakovat packs ${data.zakovat.packs.length}`);
}
