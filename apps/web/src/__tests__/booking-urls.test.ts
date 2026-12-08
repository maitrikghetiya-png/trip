import { describe, it, expect } from 'vitest';
import { buildExternalBookingUrl } from '@trippivot/shared';

describe('buildExternalBookingUrl', () => {
  it('builds a direct Skyscanner one-way and return URL using verified IATA codes', () => {
    const oneWay = buildExternalBookingUrl({
      transportType: 'flight',
      originCity: 'Bengaluru BLR',
      destinationCity: 'Goa GOI',
      travelDate: '2026-12-15',
      journeyType: 'one-way',
    });
    expect(oneWay.providerName).toBe('Skyscanner');
    expect(oneWay.isDirectSearch).toBe(true);
    expect(oneWay.searchUrl).toBe('https://www.skyscanner.com/transport/flights/blr/goi/261215/?rtn=0');

    const roundTrip = buildExternalBookingUrl({
      transportType: 'flight',
      originCity: 'Paris CDG',
      destinationCity: 'Amsterdam AMS',
      travelDate: '2026-12-11',
      journeyType: 'return',
      returnDate: '2026-12-14',
    });
    expect(roundTrip.isDirectSearch).toBe(true);
    expect(roundTrip.searchUrl).toBe('https://www.skyscanner.com/transport/flights/cdg/ams/261211/261214/');
  });

  it('falls back to Skyscanner landing page without inventing airport codes for unknown cities', () => {
    const unknown = buildExternalBookingUrl({
      transportType: 'flight',
      originCity: 'Smallville',
      destinationCity: 'Metropolis',
      travelDate: '2026-12-15',
    });
    expect(unknown.providerName).toBe('Skyscanner');
    expect(unknown.isDirectSearch).toBe(false);
    expect(unknown.searchUrl).toBe('https://www.skyscanner.com/flights');
    expect(unknown.missingInfo.length).toBeGreaterThan(0);
  });

  it('opens official IRCTC train search page without inventing station codes', () => {
    const train = buildExternalBookingUrl({
      transportType: 'train',
      originCity: 'Bengaluru',
      destinationCity: 'Goa',
      travelDate: '2026-12-15',
    });
    expect(train.providerName).toBe('IRCTC');
    expect(train.isDirectSearch).toBe(false);
    expect(train.searchUrl).toBe('https://www.irctc.co.in/nget/train-search');
  });

  it('builds redBus route URL without inventing numeric city IDs and validates dates', () => {
    const bus = buildExternalBookingUrl({
      transportType: 'bus',
      originCity: 'Bengaluru',
      destinationCity: 'Goa',
      travelDate: '2026-12-15',
    });
    expect(bus.providerName).toBe('redBus');
    expect(bus.isDirectSearch).toBe(true);
    expect(bus.searchUrl).toBe('https://www.redbus.in/bus-tickets/bengaluru-to-goa');

    const invalidDate = buildExternalBookingUrl({
      transportType: 'bus',
      originCity: 'Bengaluru',
      destinationCity: 'Goa',
      travelDate: 'invalid-date',
    });
    expect(invalidDate.isDirectSearch).toBe(false);
    expect(invalidDate.searchUrl).toBe('https://www.redbus.in/');
    expect(invalidDate.missingInfo.some((m) => m.includes('Valid travel date'))).toBe(true);
  });
});
