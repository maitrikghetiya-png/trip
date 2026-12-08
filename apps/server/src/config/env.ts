import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));

/**
 * Find the monorepo root: the nearest ancestor directory whose package.json
 * declares npm `workspaces`. That directory owns the single root `.env` shared
 * by every workspace. Returns null when no such directory exists (e.g. a
 * standalone checkout of just this package).
 */
export function findRepoRoot(startDir: string = MODULE_DIR): string | null {
  let dir = path.resolve(startDir);
  while (true) {
    const pkgPath = path.join(dir, 'package.json');
    if (fs.existsSync(pkgPath)) {
      try {
        const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8')) as { workspaces?: unknown };
        if (Array.isArray(pkg.workspaces) && pkg.workspaces.length > 0) return dir;
      } catch {
        // Ignore a malformed package.json and keep walking up.
      }
    }
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

function parseEnvFile(filePath: string): Record<string, string> {
  if (!fs.existsSync(filePath)) return {};
  // dotenv.parse resolves duplicate keys to the LAST occurrence, which is the
  // behavior we rely on so a stray repeated DATABASE_URL cannot win by accident.
  return dotenv.parse(fs.readFileSync(filePath));
}

function applyEnvValues(values: Record<string, string>): void {
  for (const [key, value] of Object.entries(values)) {
    const current = process.env[key];
    // Never clobber a value already sourced from the real environment or from an
    // earlier (higher-precedence) file. Empty values are treated as "unset" so a
    // blank placeholder can still be filled by the next source.
    if (current !== undefined && current !== '') continue;
    process.env[key] = value;
  }
}

export interface LoadEnvOptions {
  /** Working directory whose package-local `.env` should be considered. */
  cwd?: string;
  /** Explicit monorepo root; defaults to auto-detection from this module. */
  rootDir?: string | null;
}

/**
 * Load environment configuration for the server with deterministic precedence
 * (highest first):
 *
 *   1. The real process environment (shell / orchestrator / test harness).
 *   2. The monorepo root `.env` — the single source of truth for all workspaces.
 *   3. A package-local `.env` in the current working directory — fills ONLY the
 *      keys the sources above left unset or empty, so `apps/server` still works
 *      when run standalone.
 *
 * Loading the root file before the package-local file is deliberate: it stops a
 * stale placeholder in `apps/server/.env` (e.g. `postgres:postgres@…`) from
 * shadowing the real credentials in the root `.env`.
 */
export function loadEnv(options: LoadEnvOptions = {}): void {
  const cwd = path.resolve(options.cwd ?? process.cwd());
  const rootDir = options.rootDir !== undefined ? options.rootDir : findRepoRoot();
  const localEnvPath = path.join(cwd, '.env');
  const rootEnvPath = rootDir ? path.join(rootDir, '.env') : null;

  if (rootEnvPath && path.resolve(rootEnvPath) !== localEnvPath) {
    applyEnvValues(parseEnvFile(rootEnvPath));
  }
  applyEnvValues(parseEnvFile(localEnvPath));
}
