import { test, expect } from '@playwright/test';
import { getTxStatus } from '../src/api/transactions';
import {
  FIXTURE_BLOCK_HASH,
  FIXTURE_BLOCK_HEIGHT,
  FIXTURE_CONFIDENTIAL_TXID,
} from '../src/fixtures/liquidFixtures';

test('GET /tx/{txid}/status shows the transaction is confirmed in the fixture block', async ({ request }) => {
  const status = await getTxStatus(request, FIXTURE_CONFIDENTIAL_TXID);

  expect(status.confirmed).toBe(true);
  expect(status.block_height).toBe(FIXTURE_BLOCK_HEIGHT);
  expect(status.block_hash).toBe(FIXTURE_BLOCK_HASH);
});
