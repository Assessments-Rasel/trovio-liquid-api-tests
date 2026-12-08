import { test, expect } from '@playwright/test';
import { getBlockHeight } from '../src/api/blocks';
import {
  FIXTURE_BLOCK_HASH,
  FIXTURE_BLOCK_HEIGHT,
  HEX64_REGEX,
} from '../src/fixtures/liquidFixtures';

test('GET /block-height/3000009 returns the fixture hash as plain text', async ({ request }) => {
  const hash = await getBlockHeight(request, FIXTURE_BLOCK_HEIGHT);
  expect(hash).toBe(FIXTURE_BLOCK_HASH);
  expect(hash).toMatch(HEX64_REGEX);
});
