// Shared geo helpers used across the game map, demographics map, and question builders.

// districts.geojson carries both rural districts (kind: 'district') and cities of
// regional significance (kind: 'city') as separate, non-overlapping polygons.
// City units are drawn as context but are not quizzed in districts mode.
export function isCityUnit(kind?: string): boolean {
  return kind === 'city';
}
