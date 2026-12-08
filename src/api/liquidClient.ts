import { APIRequestContext, APIResponse } from '@playwright/test';
import { logResponse } from '../support/logger';

export class ApiTransportError extends Error {
  constructor(
    public readonly method: string,
    public readonly url: string,
    public readonly cause: unknown
  ) {
    super(`Transport error on ${method} ${url}: ${cause}`);
    this.name = 'ApiTransportError';
  }
}

const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 500;

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export async function liquidGet(
  request: APIRequestContext,
  path: string
): Promise<APIResponse> {
  let lastError: unknown;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const start = Date.now();
    try {
      // Strip leading slash so Playwright resolves relative to the full baseURL path
      const response = await request.get(path.replace(/^\//, ''));
      const body = await response.text();

      logResponse({
        method: 'GET',
        url: path,
        status: response.status(),
        durationMs: Date.now() - start,
        bodyPreview: body.slice(0, 300),
      });

      // Only retry on 5xx — 4xx is a deterministic client error
      if (response.status() >= 500 && attempt < MAX_RETRIES) {
        await sleep(RETRY_DELAY_MS * (attempt + 1));
        continue;
      }

      return response;
    } catch (err) {
      lastError = err;
      if (attempt < MAX_RETRIES) await sleep(RETRY_DELAY_MS * (attempt + 1));
    }
  }

  throw new ApiTransportError('GET', path, lastError);
}
