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
