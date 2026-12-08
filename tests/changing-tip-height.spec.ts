import { test, expect } from '@playwright/test';
import { getTipHeight } from '../src/api/tip';

test('GET /blocks/tip/height returns a positive integer (not hardcoded)', async ({ request }) => {
  const height = await getTipHeight(request);

  // Don't assert an exact value — the tip grows with every new Liquid block
  expect(Number.isInteger(height)).toBe(true);
  expect(height).toBeGreaterThan(0);
});
