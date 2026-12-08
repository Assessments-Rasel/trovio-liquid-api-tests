import { test, expect } from '@playwright/test';
import { getBlock, getBlockTxids } from '../src/api/blocks';
import {
  FIXTURE_BLOCK_HASH,
  FIXTURE_CONFIDENTIAL_TXID,
  HEX64_REGEX,
} from '../src/fixtures/liquidFixtures';

test('GET /block/{hash}/txids returns unique hex-64 IDs matching tx_count', async ({ request }) => {
  const [block, txids] = await Promise.all([
    getBlock(request, FIXTURE_BLOCK_HASH),
    getBlockTxids(request, FIXTURE_BLOCK_HASH),
  ]);

  expect(txids).toHaveLength(block.tx_count);

  for (const txid of txids) {
    expect(txid).toMatch(HEX64_REGEX);
  }

  expect(new Set(txids).size).toBe(txids.length);
  expect(txids).toContain(FIXTURE_CONFIDENTIAL_TXID);
});
