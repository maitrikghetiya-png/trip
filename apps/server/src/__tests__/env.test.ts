import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadEnv, findRepoRoot } from '../config/env.js';

/**
 * Environment loading guarantees:
 *   - the monorepo root `.env` is the single source of truth,
 *   - a stale package-local placeholder can no longer shadow it,
 *   - the real process environment always wins,
 *   - duplicate keys inside one file resolve to the last occurrence.
 */

const MANAGED_KEYS = ['DATABASE_URL', 'ONLY_ROOT', 'ONLY_LOCAL', 'KEEP_ME', 'DUP_KEY'];

let saved: Record<string, string | undefined> = {};
let tmpRoots: string[] = [];

function snapshotEnv(): void {
  saved = {};
  for (const key of MANAGED_KEYS) saved[key] = process.env[key];
}

function restoreEnv(): void {
  for (const key of MANAGED_KEYS) {
    const value = saved[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

/** Build a throwaway monorepo layout on disk: <root>/.env + <root>/apps/server/.env */
function makeTmpRepo(rootEnv: string, localEnv?: string): { rootDir: string; pkgDir: string } {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'trippivot-env-'));
  tmpRoots.push(rootDir);
  fs.writeFileSync(
    path.join(rootDir, 'package.json'),
    JSON.stringify({ name: 'tmp-root', workspaces: ['apps/*'] })
  );
  fs.writeFileSync(path.join(rootDir, '.env'), rootEnv);
  const pkgDir = path.join(rootDir, 'apps', 'server');
  fs.mkdirSync(pkgDir, { recursive: true });
  if (localEnv !== undefined) fs.writeFileSync(path.join(pkgDir, '.env'), localEnv);
  return { rootDir, pkgDir };
}

describe('environment loading precedence', () => {
  beforeEach(() => snapshotEnv());
  afterEach(() => {
    restoreEnv();
    for (const dir of tmpRoots) fs.rmSync(dir, { recursive: true, force: true });
    tmpRoots = [];
  });

  it('loads DATABASE_URL from the monorepo root .env', () => {
    const { rootDir, pkgDir } = makeTmpRepo(
      'DATABASE_URL=postgresql://real_user:real_pw@127.0.0.1:5432/trippivot\n'
    );
    loadEnv({ cwd: pkgDir, rootDir });
    expect(process.env.DATABASE_URL).toBe('postgresql://real_user:real_pw@127.0.0.1:5432/trippivot');
  });

  it('lets the root .env win over a stale package-local placeholder', () => {
    const { rootDir, pkgDir } = makeTmpRepo(
      'DATABASE_URL=postgresql://app_user:real_pw@127.0.0.1:5432/trippivot\n',
      'DATABASE_URL=postgresql://postgres:postgres@localhost:5432/trippivot\n'
    );
    loadEnv({ cwd: pkgDir, rootDir });
    expect(process.env.DATABASE_URL).toBe('postgresql://app_user:real_pw@127.0.0.1:5432/trippivot');
  });

  it('fills keys the root .env leaves undefined from the package-local .env', () => {
    const { rootDir, pkgDir } = makeTmpRepo('ONLY_ROOT=from-root\n', 'ONLY_LOCAL=from-local\n');
    loadEnv({ cwd: pkgDir, rootDir });
    expect(process.env.ONLY_ROOT).toBe('from-root');
    expect(process.env.ONLY_LOCAL).toBe('from-local');
  });

  it('lets a package-local value fill a key the root .env leaves empty', () => {
    const { rootDir, pkgDir } = makeTmpRepo('ONLY_ROOT=\n', 'ONLY_ROOT=from-local\n');
    loadEnv({ cwd: pkgDir, rootDir });
    expect(process.env.ONLY_ROOT).toBe('from-local');
  });

  it('never overrides a value already present in the real process environment', () => {
    process.env.KEEP_ME = 'from-process';
    const { rootDir, pkgDir } = makeTmpRepo('KEEP_ME=from-root\n', 'KEEP_ME=from-local\n');
    loadEnv({ cwd: pkgDir, rootDir });
    expect(process.env.KEEP_ME).toBe('from-process');
  });

  it('resolves duplicate keys in a single .env file to the last occurrence', () => {
    const { rootDir, pkgDir } = makeTmpRepo('DUP_KEY=first\nDUP_KEY=second\n');
    loadEnv({ cwd: pkgDir, rootDir });
    expect(process.env.DUP_KEY).toBe('second');
  });
});

describe('findRepoRoot', () => {
  afterEach(() => {
    for (const dir of tmpRoots) fs.rmSync(dir, { recursive: true, force: true });
    tmpRoots = [];
  });

  it('walks up to the directory that declares npm workspaces', () => {
    const { rootDir, pkgDir } = makeTmpRepo('');
    const nested = path.join(pkgDir, 'src', 'config');
    fs.mkdirSync(nested, { recursive: true });
    expect(findRepoRoot(nested)).toBe(rootDir);
  });
});

describe('repository root .env integration', () => {
  const rootDir = findRepoRoot();
  const rootEnvPath = rootDir ? path.join(rootDir, '.env') : null;
  const hasRootEnv = Boolean(rootEnvPath && fs.existsSync(rootEnvPath));

  it.skipIf(!hasRootEnv)(
    'resolves the runtime database to the main trippivot database, not the test database',
    () => {
      const prev = process.env.DATABASE_URL;
      delete process.env.DATABASE_URL;
      try {
        loadEnv();
        const url = process.env.DATABASE_URL ?? '';
        expect(url.length).toBeGreaterThan(0);
        expect(url.endsWith('/trippivot')).toBe(true);
        expect(url.includes('trippivot_test')).toBe(false);
      } finally {
        if (prev === undefined) delete process.env.DATABASE_URL;
        else process.env.DATABASE_URL = prev;
      }
    }
  );
});
