export class ProviderTimeoutError extends Error {
  constructor(providerName: string, timeoutMs: number) {
    super(`Provider "${providerName}" timed out after ${timeoutMs}ms.`);
    this.name = 'ProviderTimeoutError';
  }
}

export class ProviderRateLimitError extends Error {
  constructor(providerName: string, limitPerMin: number) {
    super(`Provider "${providerName}" rate limit exceeded (${limitPerMin} req/min).`);
    this.name = 'ProviderRateLimitError';
  }
}

export class SlidingWindowRateLimiter {
  private timestamps: number[] = [];

  constructor(private readonly maxPerMinute: number) {}

  consume(providerName: string): void {
    const now = Date.now();
    const cutoff = now - 60_000;
    this.timestamps = this.timestamps.filter((t) => t > cutoff);
    if (this.timestamps.length >= this.maxPerMinute) {
      throw new ProviderRateLimitError(providerName, this.maxPerMinute);
    }
    this.timestamps.push(now);
  }
}

export async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  providerName: string
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ProviderTimeoutError(providerName, timeoutMs);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
