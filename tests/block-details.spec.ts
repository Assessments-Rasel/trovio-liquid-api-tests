import { test, expect } from '@playwright/test';
import { getBlock } from '../src/api/blocks';
import { FIXTURE_BLOCK_HASH, FIXTURE_BLOCK_HEIGHT } from '../src/fixtures/liquidFixtures';

test('GET /block/{hash} returns correct block metadata', async ({ request }) => {
  const block = await getBlock(request, FIXTURE_BLOCK_HASH);

  expect(block.id).toBe(FIXTURE_BLOCK_HASH);
  expect(block.height).toBe(FIXTURE_BLOCK_HEIGHT);
  expect(block.tx_count).toBe(3);

  expect(typeof block.timestamp).toBe('number');
  expect(block.timestamp).toBeGreaterThan(0);

  expect(typeof block.size).toBe('number');
  expect(block.size).toBeGreaterThan(0);

  expect(typeof block.weight).toBe('number');
  expect(block.weight).toBeGreaterThan(0);
});
