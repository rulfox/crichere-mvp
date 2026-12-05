/**
 * Place search and "Use my location" helpers (docs/WEB-W4.md D23). The app uses Android's free
 * Geocoder; the web uses Google's Geocoding service through Maps JavaScript with the same rules:
 * India only, 5 results, the league's district and state added to the query first.
 */

/** India's bounding box (the app's GeocoderPlaceSearch). */
export const INDIA_BOUNDS = { south: 6.5, west: 68.1, north: 35.7, east: 97.4 } as const;
export const INDIA_CENTRE = { lat: 20.5937, lng: 78.9629 } as const;
export const COUNTRY_ZOOM = 4;
export const DISTRICT_ZOOM = 11;
export const GROUND_ZOOM = 16;
export const MAX_PLACES = 5;

/** Queries to try in order: "{query}, {district}, {state}", then the bare query (app searchNear). */
export function searchQueries(query: string, district: string | null, state: string | null): string[] {
  const q = query.trim();
  if (!q) return [];
  const area = [district, state].filter((x): x is string => !!x && x.trim() !== "").join(", ");
  return area ? [`${q}, ${area}`, q] : [q];
}

/** The league's area for opening the map near it ("Ernakulam, Kerala"). */
export function areaName(district: string | null, state: string | null): string | null {
  const a = [district, state].filter((x): x is string => !!x && x.trim() !== "").join(", ");
  return a || null;
}

export type AddressComponent = { long_name: string; short_name: string; types: string[] };
export type PlaceResult = { title: string; subtitle: string; lat: number; lng: number };

/** "Rajaram College, Vidyanagar, Kolhapur, Maharashtra 416004, India" → title + the rest. */
export function toPlace(formatted: string, lat: number, lng: number): PlaceResult {
  const parts = formatted.split(",").map((p) => p.trim()).filter(Boolean);
  if (parts.length > 1 && parts[parts.length - 1] === "India") parts.pop();
  return { title: parts[0] ?? formatted, subtitle: parts.slice(1).join(", "), lat, lng };
}

export function inIndia(lat: number, lng: number): boolean {
  return lat >= INDIA_BOUNDS.south && lat <= INDIA_BOUNDS.north && lng >= INDIA_BOUNDS.west && lng <= INDIA_BOUNDS.east;
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\b(district|division)\b/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

function namesOf(components: AddressComponent[], type: string): string[] {
  return components.filter((c) => c.types.includes(type)).flatMap((c) => [c.long_name, c.short_name]);
}

/**
 * The state the geocoder named (administrative_area_level_1), matched case-insensitively to our
 * list (app: adminArea against state names). Null when it isn't one of ours.
 */
export function matchState<T extends { name: string }>(components: AddressComponent[], states: T[]): T | null {
  for (const n of namesOf(components, "administrative_area_level_1")) {
    const hit = states.find((s) => norm(s.name) === norm(n));
    if (hit) return hit;
  }
  return null;
}

/**
 * The district (app: subAdminArea). Google puts Indian districts at level 3 or level 2 depending
 * on the place, so both are tried, then the locality (cities that are their own district).
 */
export function matchDistrict<T extends { name: string }>(components: AddressComponent[], districts: T[]): T | null {
  const candidates = [
    ...namesOf(components, "administrative_area_level_3"),
    ...namesOf(components, "administrative_area_level_2"),
    ...namesOf(components, "locality"),
  ];
  for (const n of candidates) {
    const hit = districts.find((d) => norm(d.name) === norm(n));
    if (hit) return hit;
  }
  return null;
}

/** Under "New ground name": where the pin is, or that it isn't placed yet. */
export function pinLine(placed: boolean, district: string | null, state: string | null): string {
  if (!placed) return "Pin not placed yet";
  const area = areaName(district, state);
  return area ? `${area} · pin placed` : "Pin placed";
}
