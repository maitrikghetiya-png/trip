import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  parseCsvTrainCatalog,
  type TrainCatalogDataset,
  type TrainCatalogEntry,
} from '../catalog/TrainCatalogService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_PATH = path.resolve(__dirname, '../../data/passenger-trains.json');

function decodeHtml(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

export function extractTrainsFromHtml(
  html: string,
  sourceUrl: string,
  collectedAt: string
): TrainCatalogEntry[] {
  const results: TrainCatalogEntry[] = [];
  const rowRegex =
    /<tr[^>]*>\s*<td[^>]*><a[^>]*>([^<]+)<\/a><\/td>\s*<td[^>]*><a[^>]*>([^<]+)<\/a>[\s\S]*?<\/td>\s*<td[^>]*>([^<]+)<\/td>\s*<td[^>]*>([^<]+)<\/td>\s*<\/tr>/gi;

  let match: RegExpExecArray | null;
  while ((match = rowRegex.exec(html)) !== null) {
    const trainNumber = decodeHtml(match[1]);
    const trainName = decodeHtml(match[2]);
    const startingStation = decodeHtml(match[3]);
    const destinationStation = decodeHtml(match[4]);
    if (trainNumber && trainName && /^\d{4,5}$/.test(trainNumber)) {
      results.push({
        trainNumber,
        trainName,
        startingStation,
        destinationStation,
        sourceUrl,
        collectedAt,
      });
    }
  }
  return results;
}

async function fetchPage(page: number, collectedAt: string): Promise<TrainCatalogEntry[]> {
  const url =
    page === 1
      ? 'https://etrain.info/list/PASS-TRAINS'
      : `https://etrain.info/list/PASS-TRAINS?page=${page}`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'TripPivot-Catalog-Importer/1.0' },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} on page ${page}`);
  }
  const html = await res.text();
  if (/captcha|cloudflare|access denied/i.test(html) && !html.includes('List of All Passenger Trains')) {
    throw new Error(`Blocked or CAPTCHA encountered on page ${page}`);
  }
  return extractTrainsFromHtml(html, url, collectedAt);
}

async function main() {
  const args = process.argv.slice(2);
  const csvFlagIdx = args.indexOf('--csv');
  const collectedAt = new Date().toISOString().slice(0, 10);

  let trains: TrainCatalogEntry[] = [];
  let source = 'https://etrain.info/list/PASS-TRAINS';

  if (csvFlagIdx !== -1 && args[csvFlagIdx + 1]) {
    const csvPath = path.resolve(args[csvFlagIdx + 1]);
    const csvText = fs.readFileSync(csvPath, 'utf-8');
    trains = parseCsvTrainCatalog(csvText, csvPath);
    source = `CSV Import (${path.basename(csvPath)})`;
  } else {
    const totalPages = Number(process.env.TRAIN_IMPORT_PAGES ?? 183);
    const seen = new Map<string, TrainCatalogEntry>();
    const batchSize = 6;

    for (let start = 1; start <= totalPages; start += batchSize) {
      const batch: number[] = [];
      for (let p = start; p < start + batchSize && p <= totalPages; p++) {
        batch.push(p);
      }
      const pagesData = await Promise.all(batch.map((p) => fetchPage(p, collectedAt)));
      for (const rows of pagesData) {
        for (const r of rows) {
          if (!seen.has(r.trainNumber)) {
            seen.set(r.trainNumber, r);
          }
        }
      }
      if (start % 30 === 1 || start + batchSize > totalPages) {
        console.log(`Fetched pages ${start}-${Math.min(start + batchSize - 1, totalPages)} / ${totalPages} (records so far: ${seen.size})`);
      }
      await new Promise((r) => setTimeout(r, 80));
    }
    trains = Array.from(seen.values());
  }

  const dataset: TrainCatalogDataset = {
    source,
    notice:
      'REFERENCE CATALOG ONLY: Imported passenger train directory (train number, name, origin, destination). Not live running status, schedules, fares, or seat availability.',
    collectedAt,
    totalRecords: trains.length,
    trains,
  };

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(dataset, null, 2));
  console.log(`Saved ${dataset.totalRecords} passenger train records to ${OUT_PATH}`);
}

main().catch((err) => {
  console.error('Train catalog import failed:', err);
  process.exit(1);
});
