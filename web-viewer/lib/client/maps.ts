import { inIndia, MAX_PLACES, toPlace, type AddressComponent, type PlaceResult } from "@/lib/geo";

/**
 * Google Maps JavaScript + Geocoding in the browser (docs/WEB-W4.md D23). The key is public by
 * nature and locked to crichere.com in Google's console. Without a key the map, "Register a new
 * ground" and "Use my location" stay hidden; ground search (our own API) still works. A page
 * that already has `window.google.maps` (the e2e tests inject a stand-in) uses it as is.
 */

type LatLngLiteral = { lat: number; lng: number };
type LatLng = { lat(): number; lng(): number };
type Listener = { remove(): void };

export type GMap = {
  getCenter(): LatLng | undefined;
  setCenter(p: LatLngLiteral): void;
  setZoom(z: number): void;
  panTo(p: LatLngLiteral): void;
  addListener(event: string, fn: () => void): Listener;
};

type GeocodeResult = { formatted_address: string; geometry: { location: LatLng }; address_components: AddressComponent[] };
type GeocoderRequest =
  | { address: string; componentRestrictions?: { country: string }; bounds?: unknown; region?: string }
  | { location: LatLngLiteral };
type Geocoder = { geocode(req: GeocoderRequest): Promise<{ results: GeocodeResult[] }> };

type MapsNs = {
  importLibrary(name: "maps"): Promise<{ Map: new (el: HTMLElement, opts: Record<string, unknown>) => GMap }>;
  importLibrary(name: "geocoding"): Promise<{ Geocoder: new () => Geocoder }>;
};

declare global {
  interface Window {
    google?: { maps?: MapsNs };
    __crichereMapsReady?: () => void;
  }
}

const KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY ?? "";

/** Whether the map and geocoder can be offered at all. */
export function mapsAvailable(): boolean {
  if (typeof window === "undefined") return false;
  return KEY !== "" || Boolean(window.google?.maps);
}

let loading: Promise<MapsNs> | null = null;

export function loadMaps(): Promise<MapsNs> {
  if (window.google?.maps) return Promise.resolve(window.google.maps);
  if (!KEY) return Promise.reject(new Error("no maps key"));
  if (loading) return loading;
  loading = new Promise<MapsNs>((resolve, reject) => {
    window.__crichereMapsReady = () => (window.google?.maps ? resolve(window.google.maps) : reject(new Error("maps")));
    const s = document.createElement("script");
    const q = new URLSearchParams({ key: KEY, v: "weekly", loading: "async", region: "IN", language: "en", callback: "__crichereMapsReady" });
    s.src = `https://maps.googleapis.com/maps/api/js?${q}`;
    s.async = true;
    s.onerror = () => {
      loading = null;
      reject(new Error("maps"));
    };
    document.head.appendChild(s);
  });
  return loading;
}

async function geocoder(): Promise<Geocoder> {
  const { Geocoder } = await (await loadMaps()).importLibrary("geocoding");
  return new Geocoder();
}

/** Google's promise rejects on ZERO_RESULTS; that's an empty list here. */
async function geocode(req: GeocoderRequest): Promise<GeocodeResult[]> {
  try {
    return (await (await geocoder()).geocode(req)).results ?? [];
  } catch {
    return [];
  }
}

/** Place search on Enter (app: Geocoder, India only, 5 results), first query with results wins. */
export async function searchPlaces(queries: string[]): Promise<PlaceResult[]> {
  for (const address of queries) {
    const found = (await geocode({ address, componentRestrictions: { country: "IN" }, region: "in" }))
      .map((r) => toPlace(r.formatted_address, r.geometry.location.lat(), r.geometry.location.lng()))
      .filter((p) => inIndia(p.lat, p.lng))
      .slice(0, MAX_PLACES);
    if (found.length) return found;
  }
  return [];
}

/** The address parts for a point (every result's, most specific first), for state/district matching. */
export async function reverseGeocode(lat: number, lng: number): Promise<AddressComponent[]> {
  return (await geocode({ location: { lat, lng } })).flatMap((r) => r.address_components);
}

/** The device position, asked only on a tap. Rejects when refused or unavailable. */
export function currentPosition(): Promise<LatLngLiteral> {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) return reject(new Error("no geolocation"));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      reject,
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 60000 },
    );
  });
}
