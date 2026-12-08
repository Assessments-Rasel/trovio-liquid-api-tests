import { test, expect } from '@playwright/test';
import { liquidGet } from '../src/api/liquidClient';

// Status codes confirmed by manual probing — see INVESTIGATION.md §Malformed-*
// Esplora validates input format before touching the chain index (fast-fail with 400).

test('GET /block/not-a-valid-hash returns 400 Bad Request', async ({ request }) => {
  const response = await liquidGet(request, '/block/not-a-valid-hash');
  expect(response.status()).toBe(400);
});

test('GET /tx/not-a-valid-txid returns 400 Bad Request', async ({ request }) => {
  const response = await liquidGet(request, '/tx/not-a-valid-txid');
  expect(response.status()).toBe(400);
});

test('GET /block-height/abc returns 400 Bad Request', async ({ request }) => {
  const response = await liquidGet(request, '/block-height/abc');
  expect(response.status()).toBe(400);
});
