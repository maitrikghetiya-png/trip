import { describe, it, expect } from 'vitest';
import {
  TrainCatalogService,
  parseCsvTrainCatalog,
} from '../catalog/TrainCatalogService.js';

describe('TrainCatalogService (etrain.info & CSV Import)', () => {
  it('loads the imported passenger train catalog and searches without inventing live status', () => {
    const svc = new TrainCatalogService();
    const dataset = svc.loadCatalog();
    expect(dataset.totalRecords).toBeGreaterThan(4000);

    const byNumber = svc.searchCatalog({ trainNumber: '02545' });
    expect(byNumber.isLiveStatus).toBe(false);
    expect(byNumber.notice).toContain('Not live running status');
    expect(byNumber.matches.length).toBeGreaterThanOrEqual(1);
    expect(byNumber.matches[0].trainName).toBe('DJ GHUM JOYRIDE');
    expect(byNumber.matches[0].startingStation).toBe('DARJEELING');
    expect(byNumber.matches[0].destinationStation).toBe('GHUM');
  });

  it('imports permitted CSV train catalog files cleanly', () => {
    const csv = [
      'trainNumber,trainName,startingStation,destinationStation',
      '12051,JAN SHATABDI EXP,DADAR,MADGAON',
      '10103,MANDOVI EXPRESS,MUMBAI CSMT,MADGAON',
    ].join('\n');

    const entries = parseCsvTrainCatalog(csv, 'permitted-trains.csv');
    expect(entries.length).toBe(2);
    expect(entries[0].trainNumber).toBe('12051');
    expect(entries[0].startingStation).toBe('DADAR');
    expect(entries[1].destinationStation).toBe('MADGAON');
  });
});
