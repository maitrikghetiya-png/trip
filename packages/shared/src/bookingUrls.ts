import type { TransportMode, TransportOption } from './schemas.js';

export type JourneyType = 'one-way' | 'return';

export interface BookingUrlRequest {
  transportType: TransportMode;
  originCity: string;
  destinationCity: string;
  travelDate: string;
  selectedOption?: Pick<TransportOption, 'mode' | 'origin' | 'destination' | 'legs'>;
  journeyType?: JourneyType;
  returnDate?: string;
}

export interface BookingUrlResult {
  providerName: 'Skyscanner' | 'IRCTC' | 'redBus';
  searchUrl: string;
  isDirectSearch: boolean;
  linkType: 'direct_search' | 'provider_landing';
  missingInfo: string[];
  notice: string;
}

const VERIFIED_AIRPORT_CODES: Record<string, string> = {
  bengaluru: 'blr',
  bangalore: 'blr',
  blr: 'blr',
  goa: 'goi',
  goi: 'goi',
  mumbai: 'bom',
  bom: 'bom',
  delhi: 'del',
  'new delhi': 'del',
  del: 'del',
  chennai: 'maa',
  maa: 'maa',
  hyderabad: 'hyd',
  hyd: 'hyd',
  kolkata: 'ccu',
  ccu: 'ccu',
  pune: 'pnq',
  pnq: 'pnq',
  london: 'lhr',
  lhr: 'lhr',
  paris: 'cdg',
  cdg: 'cdg',
  amsterdam: 'ams',
  ams: 'ams',
  berlin: 'ber',
  ber: 'ber',
  'san francisco': 'sfo',
  sfo: 'sfo',
  'los angeles': 'lax',
  lax: 'lax',
  'san diego': 'san',
  san: 'san',
  'new york': 'jfk',
  jfk: 'jfk',
  boston: 'bos',
  bos: 'bos',
};

function isValidIsoDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const d = new Date(`${dateStr}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === dateStr;
}

function toSkyscannerDate(dateStr: string): string {
  // YYYY-MM-DD -> YYMMDD
  return `${dateStr.slice(2, 4)}${dateStr.slice(5, 7)}${dateStr.slice(8, 10)}`;
}

function extractVerifiedIata(input: string): string | null {
  const cleaned = input.trim().toLowerCase();
  if (VERIFIED_AIRPORT_CODES[cleaned]) {
    return VERIFIED_AIRPORT_CODES[cleaned];
  }
  // Check if a known 3-letter code appears as a standalone uppercase token in original input
  const tokenMatch = input.match(/\b([A-Z]{3})\b/);
  if (tokenMatch) {
    const code = tokenMatch[1].toLowerCase();
    if (Object.values(VERIFIED_AIRPORT_CODES).includes(code)) {
      return code;
    }
  }
  // Strip common suffixes like "Airport", "Central", "BLR", etc.
  const firstWord = cleaned.replace(/\s+(airport|central|station|terminal).*$/, '').trim();
  return VERIFIED_AIRPORT_CODES[firstWord] ?? null;
}

function toCitySlug(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/\b(airport|central|station|terminal|coach|bus|stand|goi|blr|bom|cdg|ams|lhr|sfo|lax)\b/gi, '')
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function assertValidHttpsUrl(rawUrl: string): string {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:') {
    throw new Error(`Invalid booking URL protocol: ${parsed.protocol}`);
  }
  return parsed.toString();
}

export function buildExternalBookingUrl(req: BookingUrlRequest): BookingUrlResult {
  const notice = 'Prices and availability must be confirmed on the booking website.';
  const journeyType: JourneyType = req.journeyType ?? 'one-way';
  const missingInfo: string[] = [];

  const effectiveMode =
    req.transportType === 'mixed'
      ? req.selectedOption?.legs?.[0]?.mode ?? 'train'
      : req.transportType;

  const origin = (req.selectedOption?.origin || req.originCity || '').trim();
  const destination = (req.selectedOption?.destination || req.destinationCity || '').trim();
  const dateValid = isValidIsoDate(req.travelDate);

  if (!origin) missingInfo.push('Origin city is missing.');
  if (!destination) missingInfo.push('Destination city is missing.');
  if (!dateValid) missingInfo.push('Valid travel date (YYYY-MM-DD) is required.');

  // 1. Flights -> Skyscanner
  if (effectiveMode === 'flight') {
    const origIata = extractVerifiedIata(origin) || extractVerifiedIata(req.originCity);
    const destIata = extractVerifiedIata(destination) || extractVerifiedIata(req.destinationCity);

    if (!origIata) missingInfo.push(`Verified airport IATA code unavailable for "${origin || 'origin'}".`);
    if (!destIata) missingInfo.push(`Verified airport IATA code unavailable for "${destination || 'destination'}".`);

    if (origIata && destIata && dateValid) {
      const outPart = toSkyscannerDate(req.travelDate);
      if (journeyType === 'return' && req.returnDate && isValidIsoDate(req.returnDate)) {
        const retPart = toSkyscannerDate(req.returnDate);
        return {
          providerName: 'Skyscanner',
          searchUrl: assertValidHttpsUrl(
            `https://www.skyscanner.com/transport/flights/${origIata}/${destIata}/${outPart}/${retPart}/`
          ),
          isDirectSearch: true,
          linkType: 'direct_search',
          missingInfo,
          notice,
        };
      }
      return {
        providerName: 'Skyscanner',
        searchUrl: assertValidHttpsUrl(
          `https://www.skyscanner.com/transport/flights/${origIata}/${destIata}/${outPart}/?rtn=0`
        ),
        isDirectSearch: true,
        linkType: 'direct_search',
        missingInfo,
        notice,
      };
    }

    return {
      providerName: 'Skyscanner',
      searchUrl: assertValidHttpsUrl('https://www.skyscanner.com/flights'),
      isDirectSearch: false,
      linkType: 'provider_landing',
      missingInfo,
      notice,
    };
  }

  // 2. Trains -> Official IRCTC
  if (effectiveMode === 'train' || effectiveMode === 'ferry') {
    missingInfo.push(
      'IRCTC does not support unauthenticated route query deep-linking; select stations and date on the official IRCTC page.'
    );
    return {
      providerName: 'IRCTC',
      searchUrl: assertValidHttpsUrl('https://www.irctc.co.in/nget/train-search'),
      isDirectSearch: false,
      linkType: 'provider_landing',
      missingInfo,
      notice,
    };
  }

  // 3. Buses -> redBus
  const origSlug = toCitySlug(req.originCity || origin);
  const destSlug = toCitySlug(req.destinationCity || destination);

  if (origSlug && destSlug && dateValid) {
    return {
      providerName: 'redBus',
      searchUrl: assertValidHttpsUrl(
        `https://www.redbus.in/bus-tickets/${encodeURIComponent(origSlug)}-to-${encodeURIComponent(destSlug)}`
      ),
      isDirectSearch: true,
      linkType: 'direct_search',
      missingInfo,
      notice,
    };
  }

  return {
    providerName: 'redBus',
    searchUrl: assertValidHttpsUrl('https://www.redbus.in/'),
    isDirectSearch: false,
    linkType: 'provider_landing',
    missingInfo,
    notice,
  };
}
