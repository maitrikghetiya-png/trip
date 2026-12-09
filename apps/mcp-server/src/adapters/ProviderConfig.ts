export interface ProviderRuntimeConfig {
  enabled: boolean;
  timeoutMs: number;
  rateLimitPerMinute: number;
  authUrl?: string;
  apiUrl?: string;
  mcpUrl?: string;
  apiKey?: string;
  clientId?: string;
  clientSecret?: string;
}

export interface AllProvidersConfig {
  flight: ProviderRuntimeConfig;
  flightFare: ProviderRuntimeConfig;
  train: ProviderRuntimeConfig;
  bus: ProviderRuntimeConfig;
}

function parseBool(val: string | undefined, defaultVal: boolean): boolean {
  if (val === undefined || val === '') return defaultVal;
  return val.toLowerCase() === 'true' || val === '1';
}

function parseNum(val: string | undefined, defaultVal: number): number {
  const n = Number(val);
  return Number.isFinite(n) && n > 0 ? n : defaultVal;
}

export function loadProvidersConfig(env: NodeJS.ProcessEnv = process.env): AllProvidersConfig {
  const timeoutMs = parseNum(env.PROVIDER_TIMEOUT_MS, 12000);
  const rateLimitPerMinute = parseNum(env.PROVIDER_RATE_LIMIT_PER_MIN, 30);

  return {
    flight: {
      enabled: parseBool(env.FLIGHT_PROVIDER_ENABLED, true),
      timeoutMs,
      rateLimitPerMinute,
      apiUrl: env.AVIATIONSTACK_API_URL || 'https://api.aviationstack.com/v1/flights',
      apiKey: env.AVIATIONSTACK_API_KEY || undefined,
    },
    flightFare: {
      enabled: parseBool(env.FLIGHT_FARE_PROVIDER_ENABLED, true),
      timeoutMs,
      rateLimitPerMinute,
      apiUrl: env.SERPAPI_API_URL || 'https://serpapi.com/search.json',
      apiKey: env.SERPAPI_API_KEY || undefined,
    },
    train: {
      enabled: parseBool(env.TRAIN_PROVIDER_ENABLED, true),
      timeoutMs,
      rateLimitPerMinute,
      apiUrl: env.RAIL_API_URL || 'https://ir.railcore.tech/v1',
      apiKey: env.RAIL_API_KEY || undefined,
    },
    bus: {
      enabled: parseBool(env.BUS_PROVIDER_ENABLED, true),
      timeoutMs,
      rateLimitPerMinute,
      mcpUrl: env.BUS_MCP_URL || undefined,
      apiUrl: env.BUS_API_URL || undefined,
      apiKey: env.BUS_API_KEY || undefined,
    },
  };
}

/**
 * TEMPORARY, SAFE DIAGNOSTIC (read-only, safe to delete).
 *
 * Logs ONLY whether each provider environment variable is present and
 * non-empty. It NEVER logs the variable's value, so no API key or secret can
 * leak into the logs. Do not extend this to print values.
 *
 * Writes to stderr (console.error) on purpose: this process is a stdio MCP
 * server whose stdout is reserved for the JSON-RPC protocol.
 */
const PROVIDER_DIAGNOSTIC_ENV_VARS = [
  'FLIGHT_PROVIDER_ENABLED',
  'FLIGHT_FARE_PROVIDER_ENABLED',
  'TRAIN_PROVIDER_ENABLED',
  'BUS_PROVIDER_ENABLED',
  'AVIATIONSTACK_API_KEY',
  'SERPAPI_API_KEY',
  'RAIL_API_KEY',
  'BUS_MCP_URL',
] as const;

export function logProviderEnvPresence(
  env: NodeJS.ProcessEnv = process.env,
  label = 'provider-config'
): void {
  const presence: Record<string, boolean> = {};
  for (const key of PROVIDER_DIAGNOSTIC_ENV_VARS) {
    const value = env[key];
    presence[key] = typeof value === 'string' && value.trim().length > 0;
  }
  console.error(
    JSON.stringify({
      level: 'info',
      timestamp: new Date().toISOString(),
      message: '[diagnostic] provider env var presence (values never logged)',
      label,
      pid: process.pid,
      presence,
    })
  );
}
