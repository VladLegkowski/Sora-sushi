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

const TOWN_SEARCH_QUALIFIERS: Record<DeliveryTownId, string> = {
  'la-linea': 'La Línea',
  gibraltar: 'Gibraltar',
  'san-roque': 'San Roque',
  alcaidesa: 'Alcaidesa',
  sotogrande: 'Sotogrande',
};

async function fetchNominatim(query: string): Promise<NominatimResult[]> {
  const response = await fetch(`${NOMINATIM_URL}${encodeURIComponent(query)}`, {
    headers: { 'Accept-Language': 'en,es' },
  });
  if (!response.ok) return [];
  const data = (await response.json()) as NominatimResult[];
  return Array.isArray(data) ? data : [];
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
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

export async function searchLocalAddresses(
  query: string
): Promise<AddressSuggestion[]> {
  const trimmed = query.trim();
  if (trimmed.length < 3) return [];
  try {
    let raw = await fetchNominatim(trimmed);
    const houseMatch = trimmed.match(TRAILING_HOUSE_NUMBER_RE);
    const stripped = houseMatch
      ? trimmed.replace(TRAILING_HOUSE_NUMBER_RE, '')
      : '';
    const hasAllowedIn = (results: NominatimResult[]) =>
      results.some((r) => {
        const pc = (r.address?.postcode ?? '').toString().trim();
        return isAllowedPostcode(pc) || r.address?.country_code === 'gi';
      });

    // Free-text + house number often matches only the wrong-town twin street
    // (e.g. "Avenida del Estrecho 118" hits Algeciras, not La Línea). Retry
    // with the number stripped and merge both result sets.
    if (raw.length < 3 && houseMatch && stripped.length >= 3) {
      await sleep(300);
      raw = mergeRaw(raw, await fetchNominatim(stripped));
    }
    // Nominatim usually needs the town name to surface streets in other
    // towns of the same comarca — retry with one appended if nothing
    // deliverable was found yet. Defaults to La Línea (Zone 1).
    if (!hasAllowedIn(raw)) {
      const base = stripped.length >= 3 ? stripped : trimmed;
      const qualifier =
        TOWN_SEARCH_QUALIFIERS[detectTownFromAddress(trimmed) ?? 'la-linea'];
      if (!base.toLowerCase().includes(qualifier.toLowerCase())) {
        await sleep(300);
        try {
          raw = mergeRaw(raw, await fetchNominatim(`${base} ${qualifier}`));
        } catch {
          // Swallow: first two result sets are still usable.
        }
      }
    }
    const typedHouseNumber = houseMatch?.[1];
    const suggestions: AddressSuggestion[] = [];
    for (const result of raw) {
      const lat = Number.parseFloat(result.lat ?? '');
      const lon = Number.parseFloat(result.lon ?? '');
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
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
      suggestions.push({
        displayLabel,
        postcode,
        townId,
        isAllowed: isAllowedPostcode(postcode) || townId === 'gibraltar',
        lat,
        lon,
      });
    }
    // Out-of-area results are returned too (rendered disabled in the
    // dropdown) so customers see their street exists but isn't deliverable.
    return suggestions;
  } catch {
    // Network/offline: never block typing — just no suggestions.
    return [];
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
