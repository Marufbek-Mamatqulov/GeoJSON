// Shared geo helpers used across the game map, demographics map, and question builders.

// A "<City> shahri" / "<City> city" entry is a city-level sub-district that
// duplicates (and largely overlaps) its parent rural district's polygon.
// Word-boundary check, not a bare substring match: "Shahrisabz" and
// "Shahrixon" both legitimately contain "shahri" without being a
// "<City> shahri" city-district entry, and were wrongly hidden by a naive check.
export function isCityDistrictName(nameEn: string, nameUz: string, nameRu: string): boolean {
  return nameEn.toLowerCase().endsWith(' city')
    || nameUz.toLowerCase().endsWith(' shahri')
    || nameRu.toLowerCase().startsWith('г.');
}
