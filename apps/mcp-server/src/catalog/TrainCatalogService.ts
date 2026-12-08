import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import 'reflect-metadata';
import { Injectable } from '@nitrostack/core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export interface TrainCatalogEntry {
  trainNumber: string;
  trainName: string;
  startingStation: string;
  destinationStation: string;
  sourceUrl: string;
  collectedAt: string;
}

export interface TrainCatalogDataset {
  source: string;
  notice: string;
  collectedAt: string;
  totalRecords: number;
  trains: TrainCatalogEntry[];
}

export function parseCsvTrainCatalog(csvText: string, sourceLabel = 'CSV Import'): TrainCatalogEntry[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const collectedAt = new Date().toISOString().slice(0, 10);
  const startIdx = lines[0].toLowerCase().includes('train') ? 1 : 0;
  const entries: TrainCatalogEntry[] = [];

  for (let i = startIdx; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.replace(/^"|"$/g, '').trim());
    if (cols.length < 4 || !cols[0]) continue;
    entries.push({
      trainNumber: cols[0],
      trainName: cols[1] || 'Unknown',
      startingStation: cols[2] || 'Unknown',
      destinationStation: cols[3] || 'Unknown',
      sourceUrl: cols[4] || sourceLabel,
      collectedAt: cols[5] || collectedAt,
    });
  }
  return entries;
}

@Injectable()
export class TrainCatalogService {
  private dataset: TrainCatalogDataset | null = null;

  private getCatalogPath(): string {
    return (
      process.env.TRAIN_CATALOG_PATH ||
      path.resolve(__dirname, '../../data/passenger-trains.json')
    );
  }

  loadCatalog(): TrainCatalogDataset {
    if (this.dataset) return this.dataset;
    const filePath = this.getCatalogPath();
    if (!fs.existsSync(filePath)) {
      return {
        source: 'etrain.info Passenger Trains Catalog (Not Imported)',
        notice:
          'CATALOG DATA ONLY (Not live running status or seat availability). Run train catalog import to populate.',
        collectedAt: '',
        totalRecords: 0,
        trains: [],
      };
    }
    const raw = fs.readFileSync(filePath, 'utf-8');
    this.dataset = JSON.parse(raw) as TrainCatalogDataset;
    return this.dataset;
  }

  searchCatalog(query: {
    origin?: string;
    destination?: string;
    trainNumber?: string;
    limit?: number;
  }): {
    source: string;
    notice: string;
    collectedAt: string;
    isLiveStatus: false;
    totalCatalogRecords: number;
    matches: TrainCatalogEntry[];
  } {
    const cat = this.loadCatalog();
    const oNorm = query.origin?.trim().toLowerCase() ?? '';
    const dNorm = query.destination?.trim().toLowerCase() ?? '';
    const numNorm = query.trainNumber?.trim().toLowerCase() ?? '';

    const matches = cat.trains
      .filter((t) => {
        if (numNorm && !t.trainNumber.toLowerCase().includes(numNorm)) return false;
        if (oNorm && !t.startingStation.toLowerCase().includes(oNorm)) return false;
        if (dNorm && !t.destinationStation.toLowerCase().includes(dNorm)) return false;
        return true;
      })
      .slice(0, query.limit ?? 25);

    return {
      source: cat.source,
      notice:
        'CATALOG REFERENCE ONLY — Not live running status, schedules, fares, or seat availability.',
      collectedAt: cat.collectedAt,
      isLiveStatus: false,
      totalCatalogRecords: cat.totalRecords,
      matches,
    };
  }
}
