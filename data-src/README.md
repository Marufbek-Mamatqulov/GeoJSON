# data-src

Source data for the administrative-boundary build.

## `osm-uz-admin.json.gz`

Gzip of the raw Overpass API response used to build
`public/data/districts.geojson` and `public/data/provinces-geo.geojson`.

- **Source:** OpenStreetMap via Overpass API (`overpass-api.de`)
- **Licence:** ODbL 1.0 — © OpenStreetMap contributors (https://www.openstreetmap.org/copyright)
- **Query:** relations with `boundary=administrative` and `admin_level` 3 (Karakalpakstan),
  4 (12 regions + Tashkent city), 6 (districts + cities of regional significance)
  inside the Uzbekistan national boundary, `out geom`.
- **Captured:** 2026-09

## Rebuilding

```
npm run build-geo         # rebuild from the committed cache
npm run build-geo:fetch   # refresh the cache from Overpass, then rebuild
```

District / city names (uz / ru / en) are inherited from the previous
`public/data/districts.geojson` by spatial match, so hand-tuned spellings are
preserved. Units with no predecessor are listed in `NEW_UNITS` in
`scripts/buildGeoFromOSM.cjs`.

The uncompressed `osm-uz-admin.json` and `_*.geojson` scratch files are
git-ignored; the `.gz` is the committed source of truth.
