import { test, expect } from '@playwright/test';
import { getTx } from '../src/api/transactions';
import { getBlockTxids } from '../src/api/blocks';
import {
  FIXTURE_BLOCK_HASH,
  FIXTURE_CONFIDENTIAL_TXID,
  HEX64_REGEX,
} from '../src/fixtures/liquidFixtures';

test('GET /tx/{txid} returns transaction matching the requested ID', async ({ request }) => {
  const [tx, txids] = await Promise.all([
    getTx(request, FIXTURE_CONFIDENTIAL_TXID),
    getBlockTxids(request, FIXTURE_BLOCK_HASH),
  ]);

  expect(tx.txid).toBe(FIXTURE_CONFIDENTIAL_TXID);
  expect(tx.txid).toMatch(HEX64_REGEX);
  expect(txids).toContain(tx.txid);

  expect(Array.isArray(tx.vin)).toBe(true);
  expect(Array.isArray(tx.vout)).toBe(true);
  expect(tx.vout.length).toBeGreaterThan(0);

  expect(typeof tx.version).toBe('number');
  expect(typeof tx.locktime).toBe('number');
  expect(typeof tx.size).toBe('number');
  expect(tx.size).toBeGreaterThan(0);
});
