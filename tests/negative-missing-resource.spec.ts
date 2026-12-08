import { test, expect } from '@playwright/test';
import { liquidGet } from '../src/api/liquidClient';
import { NONEXISTENT_TXID, HEX64_REGEX } from '../src/fixtures/liquidFixtures';

test('GET /tx/{valid-hex-nonexistent-txid} returns 404 Not Found', async ({ request }) => {
  // This ID is 64 valid hex chars — passes format validation, reaches the index,
  // and returns 404 because no such txid exists on Liquid mainnet.
  // Contrast with negative-malformed-inputs: those fail at the validation layer (400).
  // See INVESTIGATION.md §Missing-resource for ID construction rationale.
  expect(NONEXISTENT_TXID).toMatch(HEX64_REGEX);

  const response = await liquidGet(request, `/tx/${NONEXISTENT_TXID}`);
  expect(response.status()).toBe(404);
});
