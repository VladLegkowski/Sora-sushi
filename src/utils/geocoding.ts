import type { DeliveryTownId } from '../types';
import { DELIVERY_TOWNS } from '../data/menuData';

/** Postcodes are normalized: whitespace stripped and uppercased — so
 * 'gx111aa', 'gx11 1aa' and 'GX11 1AA' all resolve to Gibraltar. */
export function normalizePostcode(postcode: string): string {
  return postcode.trim().replace(/\s+/g, '').toUpperCase();
}

// Derived from DELIVERY_TOWNS — the single source of truth. Adding or
// removing a postcode in menuData.ts updates validation everywhere.
export const POSTCODE_TO_TOWN: Readonly<Record<string, DeliveryTownId>> =
  Object.fromEntries(
    DELIVERY_TOWNS.flatMap((town) =>
      town.postcodes.map((pc) => [normalizePostcode(pc), town.id as DeliveryTownId])
    )
  );

export const ALLOWED_POSTCODES: readonly string[] = [
  ...new Set(DELIVERY_TOWNS.flatMap((town) => [...town.postcodes])),
];

const ALLOWED_POSTCODE_SET: ReadonlySet<string> = new Set(
  DELIVERY_TOWNS.flatMap((town) => town.postcodes.map(normalizePostcode))
);

const NOMINATIM_URL =
  'https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=5&viewbox=-5.48,36.32,-5.24,36.10&bounded=1&q=';

export interface AddressSuggestion {
  displayLabel: string;
  postcode: string;
  townId: DeliveryTownId | null;
  isAllowed: boolean;
  lat: number;
  lon: number;
}

interface NominatimAddress {
  road?: string;
  house_number?: string;
  postcode?: string;
  city?: string;
  town?: string;
  village?: string;
  county?: string;
  country_code?: string;
  [key: string]: unknown;
}

interface NominatimResult {
  lat?: string;
  lon?: string;
  display_name?: string;
  address?: NominatimAddress;
  [key: string]: unknown;
}

export function postcodeToTown(postcode: string): DeliveryTownId | null {
  return POSTCODE_TO_TOWN[normalizePostcode(postcode)] ?? null;
}

function isAllowedPostcode(postcode: string): boolean {
  return ALLOWED_POSTCODE_SET.has(normalizePostcode(postcode));
}

/** True when the postcode's town is currently paused for deliveries. */
export function isPostcodePaused(
  postcode: string,
  pausedTowns: DeliveryTownId[]
): boolean {
  const townId = postcodeToTown(postcode);
  return townId !== null && pausedTowns.includes(townId);
}

const GIBRALTAR_POSTCODE_RE = /gx\s*11\s*1\s*aa/i;

const SPANISH_POSTCODE_RE = /\b(113\d{2})\b/;

// Town-level detection for granular pausing. Returns null when the customer
// has not typed a specific town keyword yet — callers default to Zone 1.
// Postcodes are checked first so a typed "Calle Real 42, 11300" maps to its
// town even without any town keyword.
export function detectTownFromAddress(address: string): DeliveryTownId | null {
  const postcodeMatch = address.match(SPANISH_POSTCODE_RE);
  if (postcodeMatch) {
    const town = postcodeToTown(postcodeMatch[1]);
    if (town) return town;
  }
  if (GIBRALTAR_POSTCODE_RE.test(address)) return 'gibraltar';
  const lower = address.toLowerCase();
  if (lower.includes('sotogrande')) return 'sotogrande';
  if (lower.includes('alcaidesa') || lower.includes('san roque club')) return 'alcaidesa';
  if (lower.includes('san roque') || lower.includes('campamento')) return 'san-roque';
  if (
    lower.includes('gibraltar') ||
    lower.includes('main st') ||
    lower.includes('europa') ||
    lower.includes('ocean village')
  ) {
    return 'gibraltar';
  }
  if (lower.includes('la linea') || lower.includes('la línea')) return 'la-linea';
  return null;
}

function buildDisplayLabel(
  address: NominatimAddress,
  displayName: string,
  typedHouseNumber?: string
): string {
  const road = (address.road ?? '').toString().trim();
  // Nominatim street segments carry no house number; if the customer typed
  // one, splice it onto the label so the delivery address keeps it.
  const houseNumber =
    (address.house_number ?? '').toString().trim() ||
    (typedHouseNumber && !/\d/.test(road) ? typedHouseNumber : '');
  const street = [road, houseNumber]
    .filter((part) => part.length > 0)
    .join(' ')
    .trim();
  const town = (
    address.city ??
    address.town ??
    address.village ??
    address.county ??
    ''
  )
    .toString()
    .trim();
  const postcode = (address.postcode ?? '').toString().trim();
  return [street, town, postcode]
    .filter((part) => part.length > 0)
    .join(', ')
    .trim() || displayName;
}

// Trailing house number in a typed query, e.g. "Avenida del Estrecho 118".
const TRAILING_HOUSE_NUMBER_RE = /\s+(\d{1,4}[a-zA-Z]?)\s*$/;

// House number at the end of the street part when town/postcode follow,
// e.g. "Avenida del Estrecho 118, La Línea de la Concepción, 11315" → "118".
// A 5-digit Spanish postcode can never match: \d{1,4} cannot consume all
// five digits and the number must sit at the end of the first segment.
const SEGMENT_TRAILING_HOUSE_NUMBER_RE =
  /^[^,\n]*?\s(\d{1,4}[a-zA-Z]?(?:\s*[-–/]\s*\d{1,4}[a-zA-Z]?)?)(?=\s*,|\s*$)/;

/** Pulls the door number a customer typed out of the query and returns the
 * query with that number removed (for the retry search). Handles both a
 * bare trailing number ("Calle Real 42") and one followed by town/postcode
 * ("Avenida del Estrecho 118, La Línea de la Concepción, 11315"). */
function extractTypedHouseNumber(query: string): {
  houseNumber: string;
  stripped: string;
} | null {
  const trailing = query.match(TRAILING_HOUSE_NUMBER_RE);
  if (trailing && trailing.index !== undefined) {
    return {
      houseNumber: trailing[1],
      stripped: query.slice(0, trailing.index).trim(),
    };
  }
  const inSegment = query.match(SEGMENT_TRAILING_HOUSE_NUMBER_RE);
  if (inSegment && inSegment.index !== undefined) {
    // The anchored match spans the whole first segment; the number sits at
    // its end, so the street part is everything before it inside the match.
    const streetPart = inSegment[0]
      .slice(0, inSegment[0].length - inSegment[1].length)
      .trim();
    return {
      houseNumber: inSegment[1],
      stripped: `${streetPart}${query.slice(inSegment.index + inSegment[0].length)}`
        .replace(/\s+/g, ' ')
        .trim(),
    };
  }
  return null;
}

const TOWN_SEARCH_QUALIFIERS: Record<DeliveryTownId, string> = {
  'la-linea': 'La Línea',
  gibraltar: 'Gibraltar',
  'san-roque': 'San Roque',
  alcaidesa: 'Alcaidesa',
  sotogrande: 'Sotogrande',
};

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

// Nominatim's usage policy allows ~1 request per second per client; bursts
// get the client IP blocked (HTTP 629/429/403), which silently kills both
// autocomplete and reverse geocoding. Every lookup therefore goes through
// this shared queue, which spaces requests out and dedupes concurrent work.
const MIN_REQUEST_INTERVAL_MS = 1100;
let lastRequestAt = 0;
let queueTail: Promise<unknown> = Promise.resolve();

function throttledFetch(url: string): Promise<Response> {
  const task = queueTail.then(async () => {
    const wait = lastRequestAt + MIN_REQUEST_INTERVAL_MS - Date.now();
    if (wait > 0) await sleep(wait);
    lastRequestAt = Date.now();
    return fetch(url, { headers: { 'Accept-Language': 'en,es' } });
  });
  // Keep the queue alive regardless of individual failures.
  queueTail = task.catch(() => undefined);
  return task;
}

// Small LRU-ish caches so repeated queries (common while a customer edits a
// door number) never re-hit the API. Failures are never cached, so a blocked
// window only costs latency, not a stuck empty dropdown.
const MAX_CACHE_ENTRIES = 120;
const searchCache = new Map<string, AddressSuggestion[]>();
const reverseCache = new Map<string, AddressSuggestion | null>();

function cacheSet<K, V>(cache: Map<K, V>, key: K, value: V): void {
  if (cache.size >= MAX_CACHE_ENTRIES) {
    cache.delete(cache.keys().next().value as K);
  }
  cache.set(key, value);
}

async function fetchNominatim(query: string): Promise<NominatimResult[]> {
  const response = await throttledFetch(
    `${NOMINATIM_URL}${encodeURIComponent(query)}`
  );
  if (!response.ok) {
    // Thrown so callers never cache a throttled/failed response as empty.
    throw new Error(`Nominatim responded ${response.status}`);
  }
  const data = (await response.json()) as NominatimResult[];
  return Array.isArray(data) ? data : [];
}

// De-duplicate by place_id and by identical display label so different OSM
// ways of the same street don't render as four identical dropdown rows.
function mergeRaw(primary: NominatimResult[], extra: NominatimResult[]): NominatimResult[] {
  const seenIds = new Set(primary.map((r) => String(r.place_id)));
  const seenLabels = new Set(primary.map((r) => r.display_name ?? ''));
  return [
    ...primary,
    ...extra.filter(
      (r) =>
        !seenIds.has(String(r.place_id)) &&
        !seenLabels.has(r.display_name ?? '')
    ),
  ];
}

function toSuggestion(
  result: NominatimResult,
  typedHouseNumber?: string
): AddressSuggestion | null {
  const lat = Number.parseFloat(result.lat ?? '');
  const lon = Number.parseFloat(result.lon ?? '');
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const rawAddress = result.address ?? {};
  // Only the country code is reliable here — display_name strings in
  // Cádiz contain "Campo de Gibraltar", which must NOT read as Gibraltar.
  const isGibraltar = rawAddress.country_code === 'gi';
  const postcode = isGibraltar
    ? 'GX11 1AA'
    : (rawAddress.postcode ?? '').toString().trim();
  const displayLabel = buildDisplayLabel(
    rawAddress,
    result.display_name ?? '',
    typedHouseNumber
  );
  const townId = postcodeToTown(postcode) ?? detectTownFromAddress(displayLabel);
  return {
    displayLabel,
    postcode,
    townId,
    isAllowed: isAllowedPostcode(postcode) || townId === 'gibraltar',
    lat,
    lon,
  };
}

async function computeSearchSuggestions(query: string): Promise<AddressSuggestion[]> {
  // A failure on the primary lookup is rethrown so callers can tell
  // "no matches" apart from "address service unreachable" (throttling).
  const primary = await fetchNominatim(query);
  let raw = primary;
  const typedHouse = extractTypedHouseNumber(query);
  const stripped = typedHouse?.stripped ?? '';
  const hasAllowedIn = (results: NominatimResult[]) =>
    results.some((r) => {
      const pc = (r.address?.postcode ?? '').toString().trim();
      return isAllowedPostcode(pc) || r.address?.country_code === 'gi';
    });

  // Free-text + house number often matches only the wrong-town twin street
  // (e.g. "Avenida del Estrecho 118" hits Algeciras, not La Línea). Retry
  // with the number stripped and merge both result sets. The shared request
  // queue spaces the follow-up out, so no extra sleep is needed here.
  if (raw.length < 3 && typedHouse && stripped.length >= 3) {
    try {
      raw = mergeRaw(raw, await fetchNominatim(stripped));
    } catch {
      // Swallow: the primary result set is still usable.
    }
  }
  // Nominatim usually needs the town name to surface streets in other
  // towns of the same comarca — retry with one appended if nothing
  // deliverable was found yet. Defaults to La Línea (Zone 1).
  if (!hasAllowedIn(raw)) {
    const base = stripped.length >= 3 ? stripped : query;
    const qualifier =
      TOWN_SEARCH_QUALIFIERS[detectTownFromAddress(query) ?? 'la-linea'];
    if (!base.toLowerCase().includes(qualifier.toLowerCase())) {
      try {
        raw = mergeRaw(raw, await fetchNominatim(`${base} ${qualifier}`));
      } catch {
        // Swallow: first result sets are still usable.
      }
    }
  }
  const typedHouseNumber = typedHouse?.houseNumber;
  const suggestions: AddressSuggestion[] = [];
  // Building polygons and their entrance nodes both match a house-number
  // query and produce identical labels — dedupe so the same street/number
  // only appears once in the dropdown.
  const seenLabels = new Set<string>();
  for (const result of raw) {
    const suggestion = toSuggestion(result, typedHouseNumber);
    if (suggestion === null) continue;
    const normalized = suggestion.displayLabel
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
    if (seenLabels.has(normalized)) continue;
    seenLabels.add(normalized);
    suggestions.push(suggestion);
  }
  // Out-of-area results are returned too (rendered disabled in the
  // dropdown) so customers see their street exists but isn't deliverable.
  return suggestions;
}

/** Searches local streets, or rejects when the address service is
 * unreachable/throttled (callers can then show a "search unavailable"
 * state instead of an empty list). Cached results never re-hit the API. */
export async function searchLocalAddresses(
  query: string
): Promise<AddressSuggestion[]> {
  const trimmed = query.trim();
  if (trimmed.length < 3) return [];
  const cached = searchCache.get(trimmed);
  if (cached !== undefined) return cached;
  const suggestions = await computeSearchSuggestions(trimmed);
  cacheSet(searchCache, trimmed, suggestions);
  return suggestions;
}

const REVERSE_NOMINATIM_URL =
  'https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1';

/** Resolves GPS coordinates back to a street + postcode + exact pin, so the
 * customer can tap "Use GPS" instead of typing their address. Returns null
 * when the lookup fails — callers fall back to manual typing. */
export async function reverseGeocodeCoords(
  lat: number,
  lon: number
): Promise<AddressSuggestion | null> {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const key = `${lat.toFixed(5)},${lon.toFixed(5)}`;
  const cached = reverseCache.get(key);
  if (cached !== undefined) return cached;
  try {
    const response = await throttledFetch(
      `${REVERSE_NOMINATIM_URL}&lat=${lat}&lon=${lon}`
    );
    if (!response.ok) return null;
    const result = (await response.json()) as NominatimResult;
    const suggestion = toSuggestion(result);
    cacheSet(reverseCache, key, suggestion);
    return suggestion;
  } catch {
    // Network/throttled: no suggestion, never block the customer.
    return null;
  }
}

export function buildGoogleMapsPinUrl(lat: number, lon: number): string {
  return `https://maps.google.com/?q=${lat.toFixed(6)},${lon.toFixed(6)}`;
}

const PIN_SEPARATOR = ' · ';

export function extractAddressAndPin(address: string): {
  address: string;
  pinUrl: string | null;
} {
  const idx = address.indexOf(`${PIN_SEPARATOR}https://maps.google.com/`);
  if (idx === -1) return { address, pinUrl: null };
  const pinUrl = address.slice(idx + PIN_SEPARATOR.length).trim();
  return { address: address.slice(0, idx).trim(), pinUrl: pinUrl || null };
}
